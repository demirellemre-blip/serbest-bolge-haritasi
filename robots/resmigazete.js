// Resmî Gazete'yi gün gün tarar; serbest bölgeyi ilgilendiren her belgeyi ekler.
// Yalnız başlığa bakmaz: torba kanunların içindeki maddeler için tam metni okur.
import { bekle, bolgeBul, coz, duzMetin, indir, kucuk, metneCevir, oku, pdfMetni, yaz } from "./ortak.js";

const kok = "https://www.resmigazete.gov.tr/eskiler/";
const anahtar = /serbest bölge|3218 sayılı/u;
export const gunAdresi = (gun, ek = "") => `${kok}${gun.slice(0, 4)}/${gun.slice(5, 7)}/${gun.replaceAll("-", "")}${ek}.htm`;
export const sonraki = (gun) => new Date(Date.parse(gun + "T12:00:00Z") + 86_400_000).toISOString().slice(0, 10);

/** Fihristteki belge bağlantıları (htm ve pdf), başlıklarıyla. */
export function fihrist(html, taban) {
  const gorulen = new Map();
  for (const m of html.matchAll(/<a\b[^>]*?href\s*=\s*["']?([^"'\s>]+)[^>]*>([\s\S]*?)<\/a>/gi)) {
    let u;
    try { u = new URL(coz(m[1]), taban); } catch { continue; }
    if (u.hostname !== "www.resmigazete.gov.tr" || !/\/\d{8}(M\d+)?-[\d-]+\.(html?|pdf)$/i.test(u.pathname)) continue;
    u.protocol = "https:"; u.hash = "";
    const baslik = duzMetin(m[2]).replace(/^[–—\-\s]+/, "");
    const eski = gorulen.get(u.href);
    if (!eski) gorulen.set(u.href, { url: u.href, baslik });
    else if (!eski.baslik.includes(baslik)) eski.baslik = `${eski.baslik} ${baslik}`.trim();
  }
  const sayi = duzMetin(html).match(/say[ıi]\s*:?\s*(\d{5})|(\d{5})\s*say[ıi]l[ıi]/iu);
  return { sayi: sayi?.[1] ?? sayi?.[2] ?? null, belgeler: [...gorulen.values()] };
}
export function turu(baslik, url) {
  if (/ilan/i.test(new URL(url).pathname)) return "İlan";
  const b = kucuk(baslik);
  if (/yönetmeli/.test(b)) return "Yönetmelik";
  if (/tebliğ/.test(b)) return "Tebliğ";
  if (/genelge/.test(b)) return "Genelge";
  if (/karar/.test(b)) return "Karar";
  if (/kanun/.test(b)) return "Kanun";
  return "Diğer";
}
export function incele(metin, baslik, bolgeler) {
  const tam = `${baslik} ${metin}`.replace(/\s+/g, " ");
  const m = kucuk(tam);
  const yer = m.search(anahtar);
  if (yer < 0) return null;
  const alinti = tam.slice(Math.max(0, yer - 110), yer + 190).trim();
  return { dogrudan: anahtar.test(kucuk(baslik)), alinti: `… ${alinti} …`, bolgeler: bolgeBul(tam, bolgeler) };
}

export async function resmiGazete({ bolgeler, dosya, bugun, enCokGun = 30, ara = 700, indirici = indir }) {
  const kayit = oku(dosya, { sonGun: null, eksik: {}, okunamayan: [], maddeler: [] });
  const ekli = new Set(kayit.maddeler.map((x) => x.url));
  const gunler = Object.keys(kayit.eksik);
  let g = kayit.sonGun ? sonraki(kayit.sonGun) : new Date(Date.parse(bugun + "T12:00:00Z") - 29 * 86_400_000).toISOString().slice(0, 10);
  for (let i = 0; g <= bugun && i < enCokGun; i++, g = sonraki(g)) gunler.push(g);
  let yeni = 0, belge = 0, gunSayisi = 0, bosGun = 0;
  for (const gun of gunler) {
    let sayfa = false, hata = 0;
    for (const ek of ["", "M1", "M2"]) {
      const taban = gunAdresi(gun, ek);
      let liste;
      try { liste = fihrist(metneCevir(await indirici(taban)), taban); }
      catch (e) { if (e.durum === 404) { if (ek) break; continue; } hata++; break; }
      sayfa = true;
      // Sayfa geldi ama hiç belge çıkmadıysa sitenin yapısı değişmiş olabilir: sessizce geçme.
      if (!liste.belgeler.length) { hata++; continue; }
      for (const b of liste.belgeler) {
        belge++;
        await bekle(ara);
        try {
          const d = await indirici(b.url);
          const pdf = /\.pdf$/i.test(b.url);
          const metin = pdf ? await pdfMetni(d.veri) : duzMetin(metneCevir(d));
          if (pdf && metin.length < 40) kayit.okunamayan.push({ gun, ...b });
          const s = incele(metin, b.baslik, bolgeler);
          if (s && !ekli.has(b.url)) {
            ekli.add(b.url);
            kayit.maddeler.push({ tarih: gun, sayi: liste.sayi, tur: turu(b.baslik, b.url), baslik: b.baslik || "Başlıksız belge", ozet: s.alinti, url: b.url, bolgeler: s.bolgeler, dogrudan: s.dogrudan, robot: true });
            yeni++;
          }
        } catch { hata++; }
      }
    }
    gunSayisi++;
    // Bugünün gazetesi henüz çıkmadıysa günü taranmış sayma.
    if (!sayfa && !hata && gun === bugun) continue;
    // Siteye hiç ulaşılamıyorsa dur ve hiçbir günü taranmış sayma; sonraki çalışmada baştan dener.
    if (!belge && hata && ++bosGun >= 3) throw new Error("Resmî Gazete sayfaları okunamadı; bağlantı engeli ya da site değişikliği olabilir.");
    if (hata) {
      const n = (kayit.eksik[gun] ?? 0) + 1;
      if (n < 8) kayit.eksik[gun] = n;
      else { delete kayit.eksik[gun]; kayit.vazgecilen = [...(kayit.vazgecilen ?? []), gun]; }
    }
    else delete kayit.eksik[gun];
    if (!kayit.sonGun || gun > kayit.sonGun) kayit.sonGun = gun;
    kayit.okunamayan = kayit.okunamayan.slice(-200);
    if (belge) yaz(dosya, kayit);
  }
  if (gunSayisi && !belge && Object.keys(kayit.eksik).length) throw new Error("Resmî Gazete sayfaları okunamadı; bağlantı engeli ya da site değişikliği olabilir.");
  yaz(dosya, kayit);
  const eksik = Object.keys(kayit.eksik).length;
  return `${gunSayisi} gün, ${belge} belge tarandı; ${yeni} yeni madde${eksik ? `; ${eksik} gün yeniden denenecek` : ""}${kayit.vazgecilen?.length ? `; tam okunamayan günler: ${kayit.vazgecilen.join(", ")}` : ""}`;
}
