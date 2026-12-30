// Haber, yatırım ve ihale akışı. Yalnız başlık, kaynak, tarih ve bağlantı saklanır.
import { bekle, bolgeBul, coz, indir, kucuk, metneCevir, oku, yaz } from "./ortak.js";

export function sinif(baslik) {
  const b = kucuk(baslik);
  if (/(?<!\p{L})ihale/u.test(b)) return "ihale";
  if (/yatırım|fabrika|tesis (aç|kur)|temel at|kapasite art/u.test(b)) return "yatirim";
  return "haber";
}
export function rssOku(xml) {
  const al = (p, e) => coz((p.match(new RegExp(`<${e}[^>]*>([\\s\\S]*?)</${e}>`))?.[1] ?? "").replace(/^<!\[CDATA\[|\]\]>$/g, "")).trim();
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, p]) => {
    const kaynak = al(p, "source");
    let baslik = al(p, "title");
    if (kaynak && baslik.endsWith(` - ${kaynak}`)) baslik = baslik.slice(0, -kaynak.length - 3);
    const t = new Date(al(p, "pubDate"));
    return { baslik, kaynak, url: al(p, "link"), tarih: isNaN(t) ? null : t.toISOString().slice(0, 10) };
  }).filter((x) => x.baslik && x.tarih && /^https:\/\//.test(x.url));
}
const adres = (q) => `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=tr&gl=TR&ceid=TR:tr`;

export async function haberler({ bolgeler, dosya, ara = 1500, indirici = indir }) {
  const kayit = oku(dosya, []);
  const iz = (h) => `${h.bolge}|${kucuk(h.baslik).replace(/[^\p{L}\d]+/gu, " ").trim()}`;
  const var_ = new Set(kayit.map(iz));
  const isler = [
    ...bolgeler.flatMap((b) => [
      { id: b.id, q: `"${b.ad} Serbest Bölgesi"` },
      { id: b.id, q: `"${b.ad} Serbest Bölgesi" (ihale OR yatırım)` },
    ]),
    { id: "genel", q: '"serbest bölgeler" Ticaret Bakanlığı ihracat' },
  ];
  let yeni = 0, hata = 0, denenen = 0;
  for (const is of isler) {
    if (denenen === 3 && hata === 3) throw new Error("Haber kaynağına ulaşılamadı.");
    denenen++;
    try {
      for (const h of rssOku(metneCevir(await indirici(adres(is.q))))) {
        const gecen = bolgeBul(h.baslik, bolgeler);
        // Başlık başka bir bölgeyi anıyorsa o bölgeye yaz; hiçbirini anmıyorsa "dolaylı".
        const hedef = gecen.length ? gecen : [is.id];
        for (const bolge of hedef) {
          const k = { ...h, bolge, tur: sinif(h.baslik), dolayli: !gecen.length && is.id !== "genel" };
          if (var_.has(iz(k))) continue;
          var_.add(iz(k)); kayit.push(k); yeni++;
        }
      }
    } catch { hata++; }
    await bekle(ara);
  }
  if (hata === isler.length) throw new Error("Haber kaynağına ulaşılamadı.");
  kayit.sort((a, b) => b.tarih.localeCompare(a.tarih));
  const say = {};
  yaz(dosya, kayit.filter((h) => { const s = `${h.bolge}|${h.tur}`; return (say[s] = (say[s] ?? 0) + 1) <= 60; }));
  return `${yeni} yeni haber${hata ? `; ${hata} arama başarısız` : ""}`;
}
