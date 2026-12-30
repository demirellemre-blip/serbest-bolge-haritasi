// Bakanlığın bölge bazındaki PDF tablolarını okur: Tablo 2 (ticaret hacmi), Tablo 6 (istihdam).
// Bir tablo ancak 19 bölgenin toplamı tablodaki TOPLAM satırını tutarsa kabul edilir.
import { coz, indir, kucuk, metneCevir, oku, pdfAc, yaz } from "./ortak.js";

const sayfa = "https://ticaret.gov.tr/serbest-bolgeler/serbest-bolgeler-istatistikleri";
const adlar = [
  ["adana", /adana|yumurtalık/], ["antalya", /antalya/], ["avrupa", /avrupa/], ["bati-anadolu", /batı anadolu/],
  ["bursa", /bursa/], ["denizli", /denizli/], ["ege", /(^|\s)ege(\s|$)/], ["gaziantep", /gaziantep/],
  ["ist-endustri", /endüstri/], ["ist-ihtisas", /ihtisas|ahl/], ["ist-trakya", /trakya/], ["izmir", /izmir/],
  ["kayseri", /kayseri/], ["kocaeli", /kocaeli/], ["mersin", /mersin/], ["rize", /rize/], ["samsun", /samsun/],
  ["trabzon", /trabzon/], ["tubitak", /tübitak/],
];
const tamsayi = (s) => (/^\d{1,3}(\.\d{3})*$|^\d+$/.test(s) ? Number(s.replaceAll(".", "")) : null);
const sayiMi = (s) => /^[-−]?\d[\d.]*(,\d+)?$/.test(s);
const kimlik = (ad) => adlar.find(([, re]) => re.test(ad))?.[0];

/** Metin parçalarını aynı hizadakiler bir satır olacak biçimde toplar. */
async function satirlar(pdfSayfa) {
  const { items } = await pdfSayfa.getTextContent();
  const p = items.filter((i) => i.str.trim()).map((i) => ({ s: i.str.trim(), x: i.transform[4], sag: i.transform[4] + i.width, y: i.transform[5] }));
  p.sort((a, b) => b.y - a.y || a.x - b.x);
  const r = [];
  for (const o of p) {
    const son = r.at(-1);
    if (son && Math.abs(son.y - o.y) < 3) son.o.push(o); else r.push({ y: o.y, o: [o] });
  }
  for (const s of r) s.o.sort((a, b) => a.x - b.x);
  return r;
}
/**
 * Bakanlık tablolarında bölge adı ile rakamlar farklı yükseklikte olabilir ve yıl sütunlarının arasında
 * pay (%) sütunları bulunur. Adlar rakam satırlarına sırayla, rakamlar TOPLAM satırının sütunlarına hizayla bağlanır.
 */
export function tabloKur(r) {
  const sayiSatir = r.map(({ y, o }) => ({ y, h: o.filter((x) => sayiMi(x.s)).map((x) => ({ ...x, v: tamsayi(x.s), orta: (x.x + x.sag) / 2 })) }));
  const enCok = Math.max(0, ...sayiSatir.map((s) => s.h.length));
  if (enCok < 2) return null;
  const ad = [], yilBas = [];
  for (const { y, o } of r) {
    const m = kucuk(o.filter((x) => /\p{L}/u.test(x.s)).map((x) => x.s).join(" "));
    const id = /toplam/.test(m) ? "TOPLAM" : kimlik(m);
    if (id && !ad.some((a) => a.id === id)) ad.push({ id, y });
    if (!kimlik(m)) for (const x of o) { const t = x.s.match(/^(20\d\d)(?!\d|[./]\d)/); if (t) yilBas.push({ yil: Number(t[1]), orta: (x.x + x.sag) / 2, y }); }
  }
  // Başlıktaki "TOPLAM" sütun adı satır sanılmasın: bölge adlarının altındaki geçerlidir.
  const enAlt = Math.min(...ad.filter((a) => a.id !== "TOPLAM").map((a) => a.y));
  const alt = r.filter(({ y, o }) => y < enAlt && /toplam|total/.test(kucuk(o.map((x) => x.s).join(" "))))[0];
  const adSatir = ad.filter((a) => a.id !== "TOPLAM");
  if (!alt || adSatir.length < 18) return null;
  adSatir.push({ id: "TOPLAM", y: alt.y });
  adSatir.sort((a, b) => b.y - a.y);
  const aralik = (adSatir[0].y - adSatir.at(-1).y) / (adSatir.length - 1);
  const veri = sayiSatir.filter((s) => s.h.length >= 2 && s.y < adSatir[0].y + aralik * 0.7 && s.y > adSatir.at(-1).y - aralik * 0.9 && !s.h.every((x) => x.v >= 2000 && x.v < 2100));
  if (veri.length !== adSatir.length) return null;
  if (adSatir.some((a, i) => Math.abs(a.y - veri[i].y) > aralik * 0.9)) return null;
  const sutun = veri.at(-1).h;
  const uzak = (c, n) => Math.min(Math.abs(c.orta - n.orta), Math.abs(c.sag - n.sag));
  const deger = {};
  adSatir.forEach((a, i) => {
    if (a.id === "TOPLAM") return;
    // Her sütuna kendisine en yakın rakam girer; TOPLAM'da karşılığı olmayan ek sütunlar ezemez.
    const h = Array(sutun.length).fill(null), mesafe = Array(sutun.length).fill(Infinity);
    for (const n of veri[i].h) {
      let k = 0;
      sutun.forEach((c, j) => { if (uzak(c, n) < uzak(sutun[k], n)) k = j; });
      if (uzak(sutun[k], n) < mesafe[k]) { h[k] = n.v; mesafe[k] = uzak(sutun[k], n); }
    }
    deger[a.id] = h;
  });
  const toplam = sutun.map((c) => c.v);
  const tutar = toplam.map((t, j) => t > 0 && Math.abs(Object.values(deger).reduce((x, h) => x + (h[j] ?? 0), 0) - t) <= 20);
  return { deger, toplam, tutar, orta: sutun.map((c) => c.orta), yilBas: yilBas.filter((b) => b.y > veri[0].y) };
}
/** Verilen sütun merkezlerine başlıktaki en yakın yılı bağlar; yıllar artmıyorsa tabloyu reddeder. */
function yilBul(t, merkez) {
  if (!t.yilBas.length) return null;
  const y = merkez.map((m) => t.yilBas.reduce((a, b) => (Math.abs(b.orta - m) < Math.abs(a.orta - m) ? b : a)).yil);
  return y.every((v, i) => !i || v > y[i - 1]) ? y : null;
}
const seri = (t, sutunlar, yillar, kat) => Object.fromEntries(yillar.map((y, i) => [y, Object.fromEntries(adlar.map(([id]) => [id, (t.deger[id]?.[sutunlar[i]] ?? 0) * kat]))]));
/** Yalnız büyük tutar sütunları alınır; 100 yazan pay sütunları ve yüzdeler dışarıda kalır. */
export function hacimSec(t) {
  const s = t.toplam.flatMap((v, j) => (v > 100_000 ? [j] : []));
  const y = s.length && s.every((j) => t.tutar[j]) && yilBul(t, s.map((j) => t.orta[j]));
  return y ? seri(t, s, y, 1000) : null;
}
/** işçi + büro + diğer = toplam olan her dörtlü bir yıldır. */
export function istihdamSec(t) {
  const s = [];
  for (let j = 3; j < t.toplam.length; j++)
    if (t.toplam[j] > 1000 && t.toplam[j - 3] + t.toplam[j - 2] + t.toplam[j - 1] === t.toplam[j] && t.tutar[j]) s.push(j);
  const y = s.length && yilBul(t, s.map((j) => (t.orta[j - 3] + t.orta[j]) / 2));
  return y ? seri(t, s, y, 1) : null;
}
/** Bütün sayfalardaki yılları birleştirir; hiçbir sayfa kabul edilmezse null. */
export async function pdfTablo(veri, sec) {
  const d = await pdfAc(veri);
  try {
    let hepsi = null;
    for (let i = 1; i <= d.numPages; i++) {
      const t = tabloKur(await satirlar(await d.getPage(i)));
      const s = t && sec(t);
      if (s) hepsi = { ...s, ...hepsi };
    }
    return hepsi;
  } finally { await d.destroy(); }
}
export async function istatistik({ dosya, indirici = indir }) {
  const html = metneCevir(await indirici(sayfa));
  const bag = [...html.matchAll(/href\s*=\s*["']([^"']+\.pdf)["']/gi)].map((m) => new URL(coz(m[1]), sayfa).href);
  const gecmis = oku(dosya, { gecmis: {} }).gecmis ?? {}, sonuc = [], hata = [];
  for (const [re, id, ad, no, sec] of [[/tablo_?2/i, "hacim", "ticaret hacmi", 2, hacimSec], [/tablo_?6/i, "istihdam", "istihdam", 6, istihdamSec]]) {
    const url = bag.find((u) => re.test(decodeURIComponent(u)));
    try {
      if (!url) throw new Error("bağlantı bulunamadı");
      const yillar = await pdfTablo((await indirici(url)).veri, sec);
      if (!yillar) throw new Error("toplam tutmadı, tablo kabul edilmedi");
      gecmis[id] = { kaynak: `Ticaret Bakanlığı, Tablo ${no}`, url, yillar };
      sonuc.push(`${ad} ${Object.keys(yillar).join(", ")} alındı`);
    } catch (e) { hata.push(`${ad}: ${e.message}`); }
  }
  if (sonuc.length) yaz(dosya, { gecmis });
  if (hata.length) throw new Error([...sonuc, ...hata].join("; "));
  return sonuc.join("; ");
}
