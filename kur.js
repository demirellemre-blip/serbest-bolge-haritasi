// Yayınlanacak sayfayı "site" klasörüne kurar: public/ + bütün verinin tek dosyası.
import { cpSync, readFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { firmaOku } from "./firma.js";
import { yollar } from "./robots/calistir.js";
import { oku, yaz } from "./robots/ortak.js";

/** Elle hazırlanan veri + robotların bulduğu veri. */
export function veriTopla() {
  const b = oku(`${yollar.veri}bolgeler.json`);
  const s = oku(`${yollar.veri}istatistik.json`);
  const canliG = oku(`${yollar.canli}istatistik.json`, {}).gecmis ?? {};
  const gecmis = Object.fromEntries(["hacim", "istihdam"].map((a) => [a, { ...s.gecmis[a], ...canliG[a], yillar: { ...s.gecmis[a].yillar, ...canliG[a]?.yillar } }]));
  const m = oku(`${yollar.veri}mevzuat.json`);
  const rm = oku(`${yollar.canli}mevzuat.json`, { maddeler: [], okunamayan: [], sonGun: null });
  const urller = new Set(m.map((x) => x.url));
  const h = oku(`${yollar.veri}haberler.json`);
  const robotH = oku(`${yollar.canli}haberler.json`, []);
  const ilanlar = rm.maddeler.filter((x) => x.tur === "İlan").flatMap((x) => (x.bolgeler.length ? x.bolgeler : ["genel"]).map((bolge) => ({ tarih: x.tarih, bolge, tur: "ihale", baslik: x.baslik, kaynak: "Resmî Gazete ilanı", url: x.url })));
  return {
    ...b,
    turkiye: s.turkiye,
    olcut: s.olcut,
    gecmis,
    mevzuat: [...m, ...rm.maddeler.filter((x) => x.tur !== "İlan" && !urller.has(x.url))].sort((x, y) => (y.tarih ?? "").localeCompare(x.tarih ?? "")),
    haberler: [...h, ...robotH, ...ilanlar].sort((x, y) => y.tarih.localeCompare(x.tarih)),
    firmalar: firmaOku(readFileSync(`${yollar.veri}firmalar.csv`, "utf8"), b.bolgeler.map((x) => x.id)),
    durum: oku(`${yollar.canli}durum.json`, {}),
    taramaSonGun: rm.sonGun,
    okunamayan: rm.okunamayan.length,
  };
}

export function kur(hedef) {
  rmSync(hedef, { recursive: true, force: true });
  cpSync(fileURLToPath(new URL("public", import.meta.url)), hedef, { recursive: true });
  yaz(`${hedef}/veri.json`, JSON.stringify(veriTopla()));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) kur(fileURLToPath(new URL("site", import.meta.url)));
