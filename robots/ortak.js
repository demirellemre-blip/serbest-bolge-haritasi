// Robotların ortak parçaları: indirme, dosya, Türkçe metin.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
export const kucuk = (s) => s.toLocaleLowerCase("tr").replace(/\s+/g, " ");
export const oku = (yol, yoksa) => {
  try { return JSON.parse(readFileSync(yol, "utf8")); } catch (e) { if (yoksa !== undefined) return yoksa; throw e; }
};
/** Yarım kalan yazma dosyayı bozmasın diye önce yanına yazar. */
export function yaz(yol, veri) {
  mkdirSync(dirname(yol), { recursive: true });
  writeFileSync(yol + ".yeni", typeof veri === "string" ? veri : JSON.stringify(veri, null, 1));
  renameSync(yol + ".yeni", yol);
}
export class IndirmeHatasi extends Error {
  constructor(durum, url) { super(`${durum || "bağlantı"} hatası: ${url}`); this.durum = durum; }
}
const kurallar = new Map();
/** Sitenin robots.txt kuralına uyar ("*" bölümü). */
async function izinli(url) {
  const { origin, pathname } = new URL(url);
  if (!kurallar.has(origin)) {
    let yasak = [];
    try {
      const r = await fetch(origin + "/robots.txt", { signal: AbortSignal.timeout(15_000) });
      if (r.ok && !(r.headers.get("content-type") ?? "").includes("html")) yasak = robotsKurali(await r.text());
    } catch { /* okunamadı: asıl istek kendi hatasını verir */ }
    kurallar.set(origin, yasak);
  }
  return !kurallar.get(origin).some((k) => pathname.startsWith(k));
}
export function robotsKurali(metin) {
  const yasak = [];
  let bizim = false, onceki = "";
  for (const satir of metin.split(/\r?\n/)) {
    const m = satir.replace(/#.*/, "").match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/);
    if (!m) continue;
    const ad = m[1].toLowerCase();
    if (ad === "user-agent") bizim = (onceki === "user-agent" && bizim) || m[2] === "*";
    else if (ad === "disallow" && bizim && m[2]) yasak.push(m[2].replace(/\*.*$/, ""));
    onceki = ad;
  }
  return yasak.filter(Boolean);
}
export async function indir(url, { deneme = 3 } = {}) {
  if (!(await izinli(url))) throw new IndirmeHatasi("robots.txt izni yok", url);
  for (let i = 1; ; i++) {
    let durum = 0;
    try {
      const r = await fetch(url, {
        headers: { "user-agent": "SerbestBolgeHaritasi/1.0", "accept-language": "tr" },
        signal: AbortSignal.timeout(45_000),
      });
      if (r.ok) return { veri: Buffer.from(await r.arrayBuffer()), tip: r.headers.get("content-type") ?? "" };
      durum = r.status;
    } catch { /* ağ hatası: yeniden dene */ }
    if (durum === 404 || i >= deneme) throw new IndirmeHatasi(durum, url);
    await bekle(2000 * i);
  }
}
/** Eski sayfalar windows-1254, yeniler utf-8. */
export function metneCevir({ veri, tip }) {
  const bas = veri.subarray(0, 3000).toString("latin1");
  const k = (tip.match(/charset=["']?([\w-]+)/i) ?? bas.match(/charset=["']?([\w-]+)/i))?.[1]?.toLowerCase();
  if (k && k !== "utf-8" && k !== "utf8") return new TextDecoder(/1254|8859-9/.test(k) ? "windows-1254" : k).decode(veri);
  const u = new TextDecoder("utf-8").decode(veri);
  return u.includes("\uFFFD") && !k ? new TextDecoder("windows-1254").decode(veri) : u;
}
const varlik = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", uuml: "ü", Uuml: "Ü", ouml: "ö", Ouml: "Ö", ccedil: "ç", Ccedil: "Ç", acirc: "â", icirc: "î", ucirc: "û" };
export const coz = (s) => s
  .replace(/&#x([\da-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&(\w+);/g, (t, a) => varlik[a] ?? t);
export const duzMetin = (html) => coz(html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

export async function pdfAc(veri) {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  return getDocument({ data: new Uint8Array(veri), verbosity: 0, useSystemFonts: true }).promise;
}
export async function pdfMetni(veri) {
  const d = await pdfAc(veri);
  const s = [];
  for (let i = 1; i <= d.numPages; i++) s.push((await (await d.getPage(i)).getTextContent()).items.map((x) => x.str).join(" "));
  await d.destroy();
  return s.join(" ").replace(/\s+/g, " ").trim();
}
/** Metinde adı geçen bölgeler. "ESBAŞ" araması "DESBAŞ" içinde eşleşmez. */
export function bolgeBul(metin, bolgeler) {
  const m = kucuk(metin);
  return bolgeler.filter((b) => b.arama.some((a) => new RegExp(`(?<![\\p{L}\\d])${a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "u").test(m))).map((b) => b.id);
}
