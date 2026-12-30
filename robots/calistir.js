import { fileURLToPath } from "node:url";
import { haberler } from "./haber.js";
import { istatistik } from "./istatistik.js";
import { oku, yaz } from "./ortak.js";
import { resmiGazete } from "./resmigazete.js";

const kok = fileURLToPath(new URL("..", import.meta.url));
export const yollar = { canli: `${kok}data/canli/`, veri: `${kok}data/` };
export const bugun = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(new Date());
let calisan = null;
/** Aynı anda tek tarama; biri bozulursa ötekiler sürer ve eski veri kalır. */
export function calistir() {
  return (calisan ??= (async () => {
    const { bolgeler } = oku(`${yollar.veri}bolgeler.json`);
    const durum = oku(`${yollar.canli}durum.json`, {});
    for (const [ad, is] of [
      ["istatistik", () => istatistik({ dosya: `${yollar.canli}istatistik.json` })],
      ["haber", () => haberler({ bolgeler, dosya: `${yollar.canli}haberler.json` })],
      ["mevzuat", () => resmiGazete({ bolgeler, dosya: `${yollar.canli}mevzuat.json`, bugun: bugun() })],
    ]) {
      const zaman = new Date().toISOString();
      try { durum[ad] = { zaman, tamam: true, mesaj: await is(), sonBasari: zaman }; }
      catch (e) { durum[ad] = { zaman, tamam: false, mesaj: e.message, sonBasari: durum[ad]?.sonBasari ?? null }; }
      console.log(`[robot] ${ad}: ${durum[ad].tamam ? "tamam" : "HATA"} – ${durum[ad].mesaj}`);
      yaz(`${yollar.canli}durum.json`, durum);
    }
    return durum;
  })().finally(() => { calisan = null; }));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await calistir();
