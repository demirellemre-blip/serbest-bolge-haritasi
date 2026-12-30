const cografi = { marmara: "Marmara", ege: "Ege", akdeniz: "Akdeniz", "ic-anadolu": "İç Anadolu", karadeniz: "Karadeniz", "guneydogu-anadolu": "Güneydoğu Anadolu" };
const kok = document.getElementById("uygulama"), ipucu = document.getElementById("ipucu");
const d = { sayfa: "harita", bolge: null, sekme: "kunye", olcut: "ihracat2023", tur: "Hepsi", grup: "hepsi", veri: null, harita: null };
const k = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const guvenli = (u) => (/^https?:\/\//.test(u ?? "") ? k(u) : null);
const bag = (u, m) => (guvenli(u) ? `<a href="${guvenli(u)}" target="_blank" rel="noopener noreferrer">${k(m)}</a>` : k(m));
const tarih = (t) => (/^\d{4}-\d\d-\d\d$/.test(t ?? "") ? t.split("-").reverse().join(".") : /^\d{4}-\d\d$/.test(t ?? "") ? `${t.slice(5)}.${t.slice(0, 4)}` : (t ?? "tarih yok"));
const sayi = (n, b = 0) => n.toLocaleString("tr-TR", { maximumFractionDigits: b });
const bicim = (v, birim) => birim === "$" ? (Math.abs(v) >= 1e9 ? `${sayi(v / 1e9, 2)} milyar $` : Math.abs(v) >= 1e6 ? `${sayi(v / 1e6, 1)} milyon $` : `${sayi(v)} $`) : birim === "%" ? `%${sayi(v, 1)}` : `${sayi(v)} ${birim}`;
/** Çok küçük bir yıldan sonra gelen sıçrama yüzde yerine "kat" yazılır. */
const yuzde = (p) => (p >= 1000 ? `${sayi(p / 100 + 1)} katı` : `${p < 0 ? "-" : p > 0 ? "+" : ""}%${sayi(Math.abs(p), 1)}`);
const yon = (v) => (v < 0 ? "azalis" : v > 0 ? "artis" : "");
const bolge = (id) => d.veri.bolgeler.find((b) => b.id === id);
const no = (id) => d.veri.bolgeler.findIndex((b) => b.id === id) + 1;

/** Kıyaslama ölçütleri: Bakanlık tabloları + yalnız aynı yılın resmi rakamlarından hesaplananlar. */
function olcutler() {
  const { olcut, gecmis: g } = d.veri, o = {};
  const oran = (ust, alt, bilgi) => {
    const deger = {};
    for (const b of Object.keys(ust)) if (ust[b]?.v !== undefined && alt[b]?.v > 0) deger[b] = { v: ust[b].v / alt[b].v, kaynak: "Bakanlık tablolarından hesaplandı", url: alt[b].url, tarih: alt[b].tarih };
    return { ...bilgi, deger };
  };
  const tablo = (ad, yil) => Object.fromEntries(Object.entries(g[ad].yillar[yil]).map(([b, v]) => [b, { v, kaynak: g[ad].kaynak, url: g[ad].url, tarih: yil }]));
  const hy = Object.keys(g.hacim.yillar).sort(), iy = Object.keys(g.istihdam.yillar).sort(), h = hy.at(-1), i = iy.at(-1), once = hy.at(-2);
  o.ihracat2023 = olcut.ihracat2023;
  o.hacim = { ad: `Ticaret hacmi (${h})`, birim: "$", aciklama: "Bölgenin yurt dışı ve Türkiye ile dört yöndeki toplam ticareti.", deger: tablo("hacim", h) };
  o.degisim = { ad: `Ticaret hacmindeki değişim (${h} / ${once})`, birim: "$", isaretli: true, aciklama: "Bir önceki yıla göre artış ya da azalış.", deger: Object.fromEntries(Object.entries(g.hacim.yillar[h]).map(([b, v]) => { const e = g.hacim.yillar[once][b]; return [b, { v: v - e, kaynak: g.hacim.kaynak, url: g.hacim.url, tarih: h, ...(e > 0 ? { not: `Oran: ${yuzde((v / e - 1) * 100)}` } : {}) }]; })) };
  o.istihdam = { ad: `İstihdam (${i})`, birim: "kişi", aciklama: "İşçi, büro personeli ve diğer çalışanların toplamı.", deger: tablo("istihdam", i) };
  const ortak = iy.filter((y) => hy.includes(y)).at(-1);
  if (ortak) o.verim = oran(tablo("hacim", ortak), tablo("istihdam", ortak), { ad: `Çalışan başına ticaret hacmi (${ortak})`, birim: "$", aciklama: "Ticaret hacmi ÷ istihdam.", kapsamNotu: "Çalışanı olmayan bölge hesaplanmaz." });
  o.firma2023 = olcut.firma2023;
  o.yabanci2023 = olcut.yabanci2023;
  o.firmaIhracat = oran(olcut.ihracat2023.deger, olcut.firma2023.deger, { ad: "Firma başına ihracat (2023)", birim: "$", aciklama: "İhracat ÷ firma sayısı.", kapsamNotu: olcut.ihracat2023.kapsamNotu });
  return o;
}
const siraliDeger = (o, ids) => Object.entries(o.deger).filter(([b]) => !ids || ids.includes(b)).sort((a, b) => b[1].v - a[1].v);
const ayniBolge = (b) => d.veri.bolgeler.filter((x) => x.cografi === b.cografi).map((x) => x.id);

function haritaCiz() {
  const renkli = new Map(d.veri.bolgeler.map((b) => [b.il, b.cografi]));
  const mobil = matchMedia("(max-width:600px)").matches, r = mobil ? 15 : 9;
  const iller = d.harita.map((i) => `<path class="il${renkli.has(i.id) ? " var" : ""}" d="${i.d}"${renkli.has(i.id) ? ` data-il="${i.id}" style="fill:var(--${renkli.get(i.id)})"` : ""}><title>${k(i.ad)}</title></path>`).join("");
  let ad = "", nokta = "";
  for (const il of renkli.keys()) {
    const i = d.harita.find((x) => x.id === il), bb = d.veri.bolgeler.filter((b) => b.il === il);
    const ust = ["istanbul", "tekirdag", "kocaeli"].includes(il);
    ad += `<text class="il-ad" x="${i.x}" y="${i.y + (ust ? -16 : 22)}">${k(i.ad)}</text>`;
    bb.forEach((b, j) => {
      const x = i.x + (j - (bb.length - 1) / 2) * (r * 2 + 2);
      nokta += `<g class="nokta${d.bolge === b.id ? " secili" : ""}" data-bolge="${b.id}" tabindex="0" role="button" aria-label="${k(b.ad)} Serbest Bölgesi"><circle cx="${x}" cy="${i.y}" r="${r}"/><text x="${x}" y="${i.y}">${no(b.id)}</text></g>`;
    });
  }
  return `<svg class="harita" viewBox="14 138 1022 456" role="group" aria-label="Türkiye haritası, 19 serbest bölge">${iller}${ad}${nokta}</svg>`;
}
const maddeCiz = (m) => `<li class="madde"><span class="rozet">${k(m.tur)}</span>${m.robot ? '<span class="rozet yeni">Robot ekledi</span>' : ""}${m.robot && !m.dogrudan ? '<span class="rozet zayif">Metin içinde geçiyor</span>' : ""}${m.bolgeler.map((b) => `<span class="rozet">${k(bolge(b)?.ad)}</span>`).join("")}<div>${bag(m.url, m.baslik)}</div>${m.ozet ? `<p>${k(m.ozet)}</p>` : ""}${/^\d{4}-/.test(m.tarih ?? "") ? `<p>${m.yururluk ? "Yürürlük" : "Resmî Gazete"}: ${tarih(m.tarih)}${m.sayi ? ` · ${k(m.sayi)}` : ""}</p>` : ""}</li>`;
const haberCiz = (h) => `<li class="madde"><span class="rozet">${{ haber: "Haber", yatirim: "Yatırım", ihale: "İhale" }[h.tur]}</span>${h.dolayli ? '<span class="rozet zayif">Dolaylı</span>' : ""}${bag(h.url, h.baslik)}<p>${tarih(h.tarih)} · ${k(h.kaynak)}</p></li>`;
const liste = (l) => `<ul>${l.join("")}</ul>`;

function cubuklar(satir, birim, vurgu, ortak = 0, isaretli = false) {
  const enb = ortak || Math.max(...satir.map(([, x]) => Math.abs(x.v)), 0) || 1;
  return `<div class="cubuklar">${satir.map(([id, x]) => `<div class="cubuk${!vurgu || vurgu === id ? " vurgu" : ""}${isaretli ? (x.v < 0 ? " eksi" : " arti") : ""}" data-ipucu="${k(`${bolge(id).ad}: ${bicim(x.v, birim)}\nKaynak: ${x.kaynak}, ${tarih(x.tarih)}${x.not ? `\n${x.not}` : ""}`)}"><span class="ad">${k(bolge(id).ad)}</span><span class="yol">${x.v ? `<span class="dolu" style="width:${(Math.abs(x.v) / enb) * 62}%"></span>` : ""}<span class="deger">${isaretli && x.v > 0 ? "+" : ""}${bicim(x.v, birim)}</span></span></div>`).join("")}</div>`;
}

const alanlar = [["isletici", "Kurucu / işletici şirket"], ["sahip", "Ortaklık"], ["yonetimKurulu", "Yönetim kurulu"], ["ykBaskani", "Yönetim kurulu başkanı"], ["yonetici", "Yönetici"], ["mudur", "Serbest Bölge Müdürü (Bakanlık)"], ["kurulus", "Kuruluş"], ["faaliyet", "Faaliyete geçiş"], ["alan", "Alan"], ["sektor", "Öne çıkan faaliyet"], ["adres", "Adres"], ["telefon", "Telefon"], ["web", "Web sitesi"]];
/** Kaynağı olmayan alan hiç gösterilmez. */
function kunyeCiz(b) {
  const o = olcutler();
  const kutu = (ad, x, deger) => `<div><dt>${ad}</dt><dd>${deger}</dd><small>Kaynak: ${bag(x.url, x.kaynak)} · ${tarih(x.tarih)}${x.not ? `<br>${k(x.not)}` : ""}</small></div>`;
  const s = alanlar.filter(([a]) => b.kunye[a]).map(([a, ad]) => { const x = b.kunye[a]; return kutu(ad, x, a === "alan" ? `${sayi(x.v)} m²` : a === "web" ? bag(`https://${x.v}`, x.v) : k(x.v)); });
  const r = Object.values(o).filter((m) => m.deger[b.id]).map((m) => { const x = m.deger[b.id]; return kutu(k(m.ad), x, (m.isaretli ? `<span class="${yon(x.v)}">${x.v > 0 ? "+" : ""}${bicim(x.v, m.birim)}</span>` : bicim(x.v, m.birim))); });
  const son = b.kunye.sonIhracat;
  return `<h3>Kimlik</h3><dl class="kunye">${s.join("")}</dl><h3>Rakamlar</h3><dl class="kunye">${son ? kutu(`Son açıklanan ihracat (${k(son.tarih)})`, son, bicim(son.v, "$")) : ""}${r.join("")}</dl>${gecmisCiz(b)}`;
}
/** Yalnız iki yılı da belli olan satırlar yazılır; boş hücre kalmaz. */
function gecmisCiz(b) {
  const tablo = (baslik, l, birim) => {
    const satir = Object.keys(l.yillar).sort().reverse().filter((y) => l.yillar[y - 1] && l.yillar[y][b.id]).map((y) => {
      const v = l.yillar[y][b.id], e = l.yillar[y - 1][b.id], p = e ? (v / e - 1) * 100 : null;
      return `<tr><td>${y}</td><td class="sag">${bicim(v, birim)}</td><td class="sag">${p === null ? "İlk yıl" : `<span class="${yon(p)}">${yuzde(p)}</span>`}</td></tr>`;
    });
    return satir.length ? `<div><h3>${baslik}</h3><div class="kaydir"><table><thead><tr><th>Yıl</th><th class="sag">Değer</th><th class="sag">Önceki yıla göre</th></tr></thead><tbody>${satir.join("")}</tbody></table></div><p class="not">Kaynak: ${bag(l.url, l.kaynak)}</p></div>` : "";
  };
  const { hacim, istihdam } = d.veri.gecmis;
  return `<div class="yillar">${tablo("Yıllara göre ticaret hacmi", hacim, "$")}${tablo("Yıllara göre istihdam", istihdam, "kişi")}</div>`;
}
function firmaTablo(l, bolgeli) {
  const s = [...l].sort((a, b) => (b.ihracat ?? -1) - (a.ihracat ?? -1) || a.firma.localeCompare(b.firma, "tr"));
  let n = 0;
  return `<div class="kaydir"><table><thead><tr><th>Sıra</th><th>Firma</th>${bolgeli ? "<th>Bölge</th>" : ""}<th>Sektör</th><th class="sag">İhracat</th><th>Yıl</th><th>Kaynak</th></tr></thead><tbody>${s.map((f) => `<tr><td>${f.ihracat && f.yil ? ++n : "–"}</td><td><b>${k(f.firma)}</b></td>${bolgeli ? `<td>${k(bolge(f.bolge).ad)}</td>` : ""}<td>${k(f.sektor)}</td><td class="sag">${f.ihracat ? bicim(f.ihracat, "$") : "Açıklanmamış"}</td><td>${f.yil ?? (f.ihracat ? "Belirsiz" : "–")}</td><td>${bag(f.url, f.kaynak || "–")}</td></tr>`).join("")}</tbody></table></div><p class="not" style="margin-top:8px">Tutar, firmanın toplam ihracatı olabilir; yalnız serbest bölgedeki kısmı olmayabilir. Yılı belirsiz tutarlara sıra verilmez.</p>`;
}
function konumCiz(b) {
  const o = olcutler(), ids = ayniBolge(b);
  const kart = Object.values(o).filter((m) => m.deger[b.id]).map((m) => {
    const tr = siraliDeger(m), cb = siraliDeger(m, ids);
    const yer = (l) => l.findIndex(([x]) => x === b.id) + 1;
    return `<div class="kart"><h3>${k(m.ad)}</h3><div class="sira"><div><b>${yer(cb)}. / ${cb.length}</b><span>${cografi[b.cografi]} Bölgesi${ids.length === 1 ? " (tek serbest bölge)" : ""}</span></div><div><b>${yer(tr)}. / ${tr.length}</b><span>Türkiye</span></div></div>${cubuklar(ids.length > 1 ? cb : tr, m.birim, b.id, 0, m.isaretli)}</div>`;
  });
  return `<div class="konum">${kart.join("")}</div><p class="not" style="margin-top:12px">18 bölgelik sıralamalar: Batı Anadolu 2024’te faaliyete geçtiği için 2023 rakamlarında, Rize çalışanı olmadığı için çalışan başına hacimde yer almaz.</p>`;
}
function bolgeCiz() {
  const b = bolge(d.bolge);
  if (!b) return "";
  const h = d.veri.haberler.filter((x) => x.bolge === b.id);
  const f = d.veri.firmalar.filter((x) => x.bolge === b.id), y = h.filter((x) => x.tur !== "haber"), n = h.filter((x) => x.tur === "haber"), m = d.veri.mevzuat.filter((x) => x.bolgeler.includes(b.id));
  // İçeriği olmayan sekme hiç açılmaz.
  const sekme = [["kunye", "Künye", () => kunyeCiz(b)], ["konum", "Sıralamadaki yeri", () => konumCiz(b)], f.length && ["firmalar", "Firmalar", () => firmaTablo(f)], y.length && ["yatirim", "Yatırım ve ihale", () => liste(y.map(haberCiz))], n.length && ["haber", "Haberler", () => liste(n.map(haberCiz))], m.length && ["mevzuat", "Bölgeye özel mevzuat", () => liste(m.map(maddeCiz))]].filter(Boolean);
  const acik = sekme.find(([a]) => a === d.sekme) ?? sekme[0];
  return `<section class="kart" id="bolge" aria-labelledby="bolge-ad"><div class="bolge-bas"><div><h2 id="bolge-ad" tabindex="-1">${k(b.ad)} Serbest Bölgesi</h2><p class="not">${k(d.harita.find((i) => i.id === b.il).ad)} · ${cografi[b.cografi]} Bölgesi</p></div><button class="dugme" data-kapat>Kapat</button></div><div class="sekme">${sekme.map(([a, t]) => `<button data-sekme="${a}" aria-pressed="${acik[0] === a}">${t}</button>`).join("")}</div>${acik[2]()}</section>`;
}
function haritaSayfa() {
  const t = d.veri.turkiye;
  const kutu = [[bicim(t.ihracat, "$"), "İhracat"], [bicim(t.hacim, "$"), "Ticaret hacmi"], [sayi(t.istihdam), "Doğrudan istihdam"], [sayi(t.firma), `Firma (${sayi(t.yabanci)} yabancı)`], [d.veri.bolgeler.length, "Faal serbest bölge"]];
  const genel = d.veri.haberler.filter((x) => x.bolge === "genel").slice(0, 8);
  const turler = [...new Set(["Kanun", "Yönetmelik", "Karar", "Tebliğ", "Genelge", "Diğer"].concat(d.veri.mevzuat.map((x) => x.tur)))].filter((t2) => d.veri.mevzuat.some((x) => x.tur === t2));
  const tur = turler.includes(d.tur) ? d.tur : "Hepsi";
  return `<section><div class="sayilar">${kutu.map(([v, a]) => `<div class="kart"><b>${v}</b><span>${a}</span></div>`).join("")}</div><p class="not" style="margin-top:8px">${k(t.donem)} · Kaynak: ${bag(t.url, t.kaynak)}</p></section>
<div class="ana-izgara"><section class="kart harita-kart"><h2>Serbest bölgeler</h2><p class="not">Bir numaraya ya da renkli ile tıkla; künyesi haritanın altında açılır.</p>${haritaCiz()}<div class="lejant">${Object.entries(cografi).map(([a, t2]) => `<span><i style="background:var(--${a})"></i>${t2}</span>`).join("")}</div><ul class="bolge-liste">${d.veri.bolgeler.map((b) => `<li><button data-bolge="${b.id}" aria-pressed="${d.bolge === b.id}"><i>${no(b.id)}</i>${k(b.ad)}</button></li>`).join("")}</ul></section>
<section class="kart mevzuat"><h2>Serbest bölge mevzuatı</h2><p class="not">${d.veri.mevzuat.length} düzenleme${d.veri.taramaSonGun ? ` · Resmî Gazete ${tarih(d.veri.taramaSonGun)} gününe kadar tarandı` : ""}${d.veri.okunamayan ? ` · ${d.veri.okunamayan} taranmış PDF okunamadı` : ""}</p><div class="sekme kucuk">${["Hepsi", ...turler].map((t2) => `<button data-tur="${t2}" aria-pressed="${tur === t2}">${t2} ${t2 === "Hepsi" ? d.veri.mevzuat.length : d.veri.mevzuat.filter((x) => x.tur === t2).length}</button>`).join("")}</div>${liste(d.veri.mevzuat.filter((x) => tur === "Hepsi" || x.tur === tur).map(maddeCiz))}</section></div>
${bolgeCiz()}${genel.length ? `<section class="kart"><h2>Genel haberler</h2>${liste(genel.map(haberCiz))}</section>` : ""}`;
}
function kiyasSayfa() {
  const o = olcutler(), m = o[d.olcut] ?? Object.values(o)[0], s = siraliDeger(m);
  const enb = Math.max(...s.map(([, x]) => Math.abs(x.v)));
  const govde = d.grup === "hepsi" ? cubuklar(s, m.birim, null, 0, m.isaretli) : Object.entries(cografi).map(([c, ad]) => { const l = siraliDeger(m, d.veri.bolgeler.filter((b) => b.cografi === c).map((b) => b.id)); return l.length ? `<div class="grup"><h3>${ad}</h3>${cubuklar(l, m.birim, null, enb, m.isaretli)}</div>` : ""; }).join("");
  const x0 = s[0][1];
  // Tek serbest bölgesi olan coğrafi bölgelerde yarış yoktur; sütun açılmaz.
  const cok = Object.keys(cografi).filter((a) => d.veri.bolgeler.filter((b) => b.cografi === a).length > 1);
  const birinci = Object.values(o).map((x) => { const [id, v] = siraliDeger(x)[0]; return `<tr><td>${k(x.ad)}</td><td><b>${k(bolge(id).ad)}</b></td><td class="sag">${x.isaretli && v.v > 0 ? "+" : ""}${bicim(v.v, x.birim)}</td>${cok.map((a) => `<td>${k(bolge(siraliDeger(x, d.veri.bolgeler.filter((b) => b.cografi === a).map((b) => b.id))[0][0]).ad)}</td>`).join("")}</tr>`; });
  return `<section class="kart"><h2>Bölgeler arası kıyaslama</h2><div class="secim"><label>Ölçüt<select data-olcut>${Object.entries(o).map(([id, x]) => `<option value="${id}"${x === m ? " selected" : ""}>${k(x.ad)}</option>`).join("")}</select></label><label>Görünüm<select data-grup><option value="hepsi"${d.grup === "hepsi" ? " selected" : ""}>Türkiye sıralaması</option><option value="cografi"${d.grup === "cografi" ? " selected" : ""}>Coğrafi bölgelere göre</option></select></label></div><p class="not" style="margin-top:12px">${k(m.aciklama)}${s.length < 19 && m.kapsamNotu ? ` ${k(m.kapsamNotu)}` : ""} Kaynak: ${bag(x0.url, x0.kaynak)}, ${tarih(x0.tarih)}.</p>${govde}</section>
<section class="kart"><h2>Birinciler</h2><div class="kaydir"><table><thead><tr><th>Ölçüt</th><th>Türkiye birincisi</th><th class="sag">Değer</th>${cok.map((a) => `<th>${cografi[a]} birincisi</th>`).join("")}</tr></thead><tbody>${birinci.join("")}</tbody></table></div></section>`;
}
const firmaSayfa = () => `<section class="kart"><h2>Firmalar</h2><p class="not">İhracat tutarına göre büyükten küçüğe. Yalnız kaynağı belli tutarlar yazılır.</p>${firmaTablo(d.veri.firmalar, true)}</section>`;
function robotSayfa() {
  const ad = { istatistik: "Bakanlık istatistikleri", haber: "Haber, yatırım ve ihale", mevzuat: "Resmî Gazete mevzuat taraması" };
  const z = (t) => (t ? new Date(t).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "short", timeStyle: "short" }) : "Yok");
  return `<section class="kart"><h2>Robotların durumu</h2><p class="not">Her pazartesi sabahı kendiliğinden çalışır ve son taramadan sonraki bütün günleri okur.</p><div class="kaydir"><table><thead><tr><th>Robot</th><th>Son çalışma</th><th>Son başarılı</th><th>Sonuç</th></tr></thead><tbody>${Object.entries(ad).map(([a, t]) => { const x = d.veri.durum[a]; return `<tr><td>${t}</td><td>${z(x?.zaman)}</td><td>${z(x?.sonBasari)}</td><td>${x ? `<b style="color:var(--${x.tamam ? "yesil" : "kirmizi"})">${x.tamam ? "✓ Tamam" : "✕ Hata"}</b><br>${k(x.mesaj)}` : "–"}</td></tr>`; }).join("")}</tbody></table></div></section>`;
}
function ciz() {
  const v = d.veri, son = Object.values(v.durum).map((x) => x.sonBasari).filter(Boolean).sort().at(-1);
  const sayfalar = { harita: ["Harita", haritaSayfa], kiyas: ["Kıyaslama", kiyasSayfa], firma: ["Firmalar", firmaSayfa], robot: ["Veri ve robotlar", robotSayfa] };
  // İlk taramadan önce gösterilecek bir şey yok.
  if (!Object.keys(v.durum).length) delete sayfalar.robot;
  if (!v.firmalar.length) { delete sayfalar.firma; if (d.sayfa === "firma") d.sayfa = "harita"; }
  kok.innerHTML = `<header class="ust"><h1>Türkiye Serbest Bölgeler Haritası</h1><small>${son ? `Son güncelleme: ${new Date(son).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "short", timeStyle: "short" })}` : `Hazır veri: ${tarih(v.guncelleme)}`}</small></header><nav class="menu" aria-label="Sayfalar">${Object.entries(sayfalar).map(([a, [t]]) => `<button data-sayfa="${a}"${d.sayfa === a ? ' aria-current="page"' : ""}>${t}</button>`).join("")}</nav><main>${sayfalar[d.sayfa][1]()}</main>`;
}
function bolgeAc(id) {
  d.bolge = id; d.sekme = "kunye"; ciz();
  const h = document.getElementById("bolge-ad"); h.focus({ preventScroll: true });
  document.getElementById("bolge").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
}
kok.addEventListener("click", (e) => {
  const t = e.target.closest("[data-bolge],[data-il],[data-sekme],[data-tur],[data-sayfa],[data-kapat]");
  if (!t) return;
  const s = t.dataset;
  if (s.bolge) bolgeAc(s.bolge);
  else if (s.il) bolgeAc(d.veri.bolgeler.find((b) => b.il === s.il).id);
  else if (s.sekme) { const y = scrollY; d.sekme = s.sekme; ciz(); scrollTo(0, y); kok.querySelector(`[data-sekme="${s.sekme}"]`).focus({ preventScroll: true }); }
  else if (s.tur) { const y = scrollY; d.tur = s.tur; ciz(); scrollTo(0, y); kok.querySelector(`[data-tur="${s.tur}"]`).focus({ preventScroll: true }); }
  else if (s.sayfa) { d.sayfa = s.sayfa; ciz(); scrollTo(0, 0); }
  else { d.bolge = null; ciz(); }
});
kok.addEventListener("keydown", (e) => { const g = e.target.closest?.("g[data-bolge]"); if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); bolgeAc(g.dataset.bolge); } });
kok.addEventListener("change", (e) => { if ("olcut" in e.target.dataset) d.olcut = e.target.value; else if ("grup" in e.target.dataset) d.grup = e.target.value; else return; const s = "olcut" in e.target.dataset ? "[data-olcut]" : "[data-grup]"; ciz(); kok.querySelector(s).focus(); });
kok.addEventListener("pointermove", (e) => {
  const g = e.target.closest?.("g[data-bolge]"), c = e.target.closest?.("[data-ipucu]");
  const m = g ? `${bolge(g.dataset.bolge).ad} Serbest Bölgesi` : c?.dataset.ipucu;
  ipucu.hidden = !m; if (!m) return;
  ipucu.textContent = m;
  ipucu.style.left = `${Math.min(e.clientX + 14, innerWidth - ipucu.offsetWidth - 8)}px`; ipucu.style.top = `${Math.min(e.clientY + 14, innerHeight - ipucu.offsetHeight - 8)}px`;
});
kok.addEventListener("pointerleave", () => { ipucu.hidden = true; });
async function al(yol) {
  const r = await fetch(yol, { cache: "no-cache" });
  if (!r.ok) throw new Error(`${yol} okunamadı (${r.status}).`);
  return r.json();
}
async function basla() { [d.harita, d.veri] = await Promise.all([al("harita.json"), al("veri.json")]); ciz(); }
basla().catch((h) => { kok.innerHTML = `<p class="bos">Sayfa açılamadı: ${k(h.message)}</p>`; });
