import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { firmaOku } from "../firma.js";
import { haberler, rssOku, sinif } from "../robots/haber.js";
import { hacimSec, istatistik, istihdamSec, pdfTablo } from "../robots/istatistik.js";
import { bolgeBul, IndirmeHatasi, metneCevir, oku, robotsKurali } from "../robots/ortak.js";
import { fihrist, resmiGazete } from "../robots/resmigazete.js";
import { kur, veriTopla } from "../kur.js";

const kok = new URL("..", import.meta.url).pathname;
const { bolgeler } = oku(kok + "data/bolgeler.json");
const gecici = (ad) => join(mkdtempSync(join(tmpdir(), "sbh-")), ad);
const html = (s) => ({ veri: Buffer.from(s), tip: "text/html; charset=utf-8" });

test("veri: 19 bölge, her künye bilgisinin kaynağı ve tarihi var", () => {
  assert.equal(bolgeler.length, 19);
  const iller = new Set(oku(kok + "public/harita.json").map((i) => i.id));
  for (const b of bolgeler) {
    assert.ok(iller.has(b.il), b.id);
    for (const x of Object.values(b.kunye)) assert.ok(x.kaynak && x.tarih && /^https:/.test(x.url), b.id);
  }
  for (const m of Object.values(oku(kok + "data/istatistik.json").olcut)) for (const id of Object.keys(m.deger)) assert.ok(bolgeler.some((b) => b.id === id));
  assert.equal(veriTopla().bolgeler.length, 19);
});
test("bölge adı eşleşmesi: DESBAŞ içinde ESBAŞ bulunmaz, büyük harf ve ek sorun olmaz", () => {
  assert.deepEqual(bolgeBul("DESBAŞ genel kurulu", bolgeler), ["ist-endustri"]);
  assert.deepEqual(bolgeBul("ADANA YUMURTALIK SERBEST BÖLGESİNİN SINIRLARI", bolgeler), ["adana"]);
  assert.deepEqual(bolgeBul("İZMİR SERBEST BÖLGESİ ve ESBAŞ’ın", bolgeler).sort(), ["ege", "izmir"]);
});
test("Resmî Gazete: başlık, torba kanun metni, windows-1254, ilgisiz belge ve tekrar", async () => {
  const k = "https://www.resmigazete.gov.tr/eskiler/2026/04/";
  const sayfa = {
    [k + "20260417.htm"]: html(`17 Nisan 2026 Sayı : 33222 <a href="20260417-1.htm">–– Serbest Bölgeler Uygulama Yönetmeliğinde Değişiklik Yapılmasına Dair Yönetmelik</a><a href="20260417-2.htm">7577 Bazı Kanunlarda Değişiklik Yapılmasına Dair Kanun</a><a href="20260417-3.htm">Balıkçılık Tebliği</a><a href="https://baska.com/20260417-9.htm">x</a>`),
    [k + "20260417-1.htm"]: html("<p>Bakanlık</p>"),
    [k + "20260417-2.htm"]: { veri: Buffer.from([...`<meta charset=windows-1254>MADDE 9- Adana Yumurtal\xFDk Serbest B\xF6lgesi i\xE7in 3218 say\xFDl\xFD Kanun`].map((c) => c.charCodeAt(0))), tip: "text/html" },
    [k + "20260417-3.htm"]: html("balık"),
  };
  const indirici = async (u) => { if (sayfa[u]) return sayfa[u]; throw new IndirmeHatasi(404, u); };
  const dosya = gecici("m.json");
  const ayar = { bolgeler, dosya, bugun: "2026-04-18", ara: 0, indirici };
  await resmiGazete(ayar);
  let r = oku(dosya);
  assert.equal(r.maddeler.length, 2);
  assert.deepEqual(r.maddeler.map((m) => [m.tur, m.dogrudan, m.sayi]), [["Yönetmelik", true, "33222"], ["Kanun", false, "33222"]]);
  assert.deepEqual(r.maddeler[1].bolgeler, ["adana"]);
  assert.equal(r.sonGun, "2026-04-17", "bugünün gazetesi çıkmadıysa gün taranmış sayılmaz");
  await resmiGazete(ayar);
  assert.equal(oku(dosya).maddeler.length, 2);
});
test("Resmî Gazete: erişim yoksa açık hata verir ve hiçbir günü taranmış saymaz", async () => {
  const dosya = gecici("m.json");
  await assert.rejects(resmiGazete({ bolgeler, dosya, bugun: "2026-04-18", enCokGun: 2, ara: 0, indirici: async (u) => { throw new IndirmeHatasi(503, u); } }), /okunamadı/);
  assert.equal(oku(dosya, null), null);
  assert.equal(fihrist("<a href='20260417-1.htm'>A</a><a href='20260417-1.htm'>B</a>", "https://www.resmigazete.gov.tr/eskiler/2026/04/20260417.htm").belgeler[0].baslik, "A B");
});
test("haber: RSS okunur, sınıflanır, doğru bölgeye yazılır, tekrar eklenmez", async () => {
  const x = (b) => `<item><title>${b} - Gazete</title><link>https://news.google.com/a</link><pubDate>Mon, 21 Dec 2026 08:00:00 GMT</pubDate><source url="https://g">Gazete</source></item>`;
  const xml = x("Bursa Serbest Bölgesi &amp; yeni fabrika") + x("Mersin Serbest Bölgesi yol ihalesi") + x("Kentte ekonomi");
  assert.equal(rssOku(xml)[0].baslik, "Bursa Serbest Bölgesi & yeni fabrika");
  assert.deepEqual(["yol ihalesi", "yeni yatırım", "genel kurul"].map(sinif), ["ihale", "yatirim", "haber"]);
  const dosya = gecici("h.json");
  const ayar = { bolgeler: bolgeler.filter((b) => ["bursa", "mersin"].includes(b.id)), dosya, ara: 0, indirici: async () => html(xml) };
  await haberler(ayar); await haberler(ayar);
  const h = oku(dosya);
  assert.equal(h.filter((y) => /fabrika/.test(y.baslik)).length, 1);
  assert.equal(h.find((y) => /ihalesi/.test(y.baslik)).bolge, "mersin");
  assert.ok(h.filter((y) => y.baslik === "Kentte ekonomi" && y.bolge !== "genel").every((y) => y.dolayli));
});
test("Bakanlık PDF'leri: gerçek düzende bütün yıllar doğru okunur, toplamı tutmayan sayfa alınmaz", async () => {
  const pdf = (a) => readFileSync(kok + "test/" + a);
  const g = oku(kok + "data/istatistik.json").gecmis;
  assert.deepEqual(await pdfTablo(pdf("tablo2.pdf"), hacimSec), g.hacim.yillar);
  assert.deepEqual(await pdfTablo(pdf("tablo6.pdf"), istihdamSec), g.istihdam.yillar);
  assert.deepEqual(Object.keys(await pdfTablo(pdf("tablo2-bozuk.pdf"), hacimSec)), ["2020", "2021", "2022"]);
  const dosya = gecici("i.json");
  const sayfa = html('<a href="/data/tablo_2_x.pdf">2</a><a href="/data/tablo_6_y.pdf">6</a>');
  await istatistik({ dosya, indirici: async (u) => (u.endsWith("2_x.pdf") ? { veri: pdf("tablo2.pdf") } : u.endsWith("6_y.pdf") ? { veri: pdf("tablo6.pdf") } : sayfa) });
  assert.deepEqual(oku(dosya).gecmis.hacim.yillar, g.hacim.yillar);
});
test("resmi toplamlar: 19 bölgenin toplamı Bakanlığın toplamını tutar", () => {
  const s = oku(kok + "data/istatistik.json"), top = (x) => Object.values(x).reduce((a, b) => a + (b.v ?? b), 0);
  const yakin = (a, b) => assert.ok(Math.abs(a - b) <= 5000, `${a} / ${b}`);
  for (const [y, t] of Object.entries({ 2020: 22058066, 2021: 24618099, 2022: 32822887, 2023: 30687832, 2024: 27691433, 2025: 28553322 })) yakin(top(s.gecmis.hacim.yillar[y]), t * 1000);
  for (const [y, t] of Object.entries({ 2023: 99023, 2024: 96436, 2025: 92386 })) assert.equal(top(s.gecmis.istihdam.yillar[y]), t);
  yakin(top(s.olcut.ihracat2023.deger), 12654597000);
  assert.equal(top(s.olcut.firma2023.deger), 2108); assert.equal(top(s.olcut.yabanci2023.deger), 545);
  for (const y of Object.values(s.gecmis).flatMap((g) => Object.values(g.yillar))) assert.equal(Object.keys(y).length, 19);
});
test("mevzuat: bütün bağlantılar resmi sitede, tekrar yok", () => {
  const m = oku(kok + "data/mevzuat.json");
  for (const x of m) assert.match(x.url, /^https:\/\/(www\.)?(ticaret|mevzuat|resmigazete)\.gov\.tr\//);
  assert.equal(new Set(m.map((x) => x.tarih + x.baslik)).size, m.length);
});
test("firma listesi hatalı satırı söyler", () => {
  const b = "bolge;firma;sektor;ihracat_usd;yil;kaynak;url\n";
  assert.equal(firmaOku("\uFEFF" + b + "ege;A;x;100;2025;TİM;https://a.com\r\n", ["ege"])[0].ihracat, 100);
  for (const [s, re] of [["yok;A;;;;;", /bölge kodu/], ["ege;A;;1.000;2025;K;", /rakam/], ["ege;A;;1000;2025;;", /kaynağı/], ["ege;A;;1000;2025;K;javascript:x", /http/]]) assert.throws(() => firmaOku(b + s, ["ege"]), re);
});
test("robots.txt ve karakter seti", () => {
  assert.deepEqual(robotsKurali("User-agent: X\nDisallow: /\n\nUser-agent: *\nDisallow: /ozel/\n"), ["/ozel/"]);
  assert.equal(metneCevir({ veri: Buffer.from([0xfe, 0xfd]), tip: "text/html; charset=windows-1254" }), "şı");
});
test("yayın klasörü tam kurulur", () => {
  const hedef = gecici("site");
  kur(hedef);
  assert.equal(oku(`${hedef}/veri.json`).bolgeler.length, 19);
  assert.match(readFileSync(`${hedef}/index.html`, "utf8"), /uygulama\.js/);
});
