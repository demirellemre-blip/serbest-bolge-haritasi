// Firma listesi: noktalı virgülle ayrılmış CSV. Excel'den "CSV" olarak kaydedilebilir.
export const basliklar = ["bolge", "firma", "sektor", "ihracat_usd", "yil", "kaynak", "url"];
export function firmaOku(metin, bolgeIdleri) {
  const satir = metin.replace(/^\uFEFF/, "").split(/\r?\n/).filter((s) => s.trim());
  const bas = (satir.shift() ?? "").split(";").map((s) => s.trim());
  if (basliklar.some((b, i) => bas[i] !== b)) throw new Error(`İlk satır şu olmalı: ${basliklar.join(";")}`);
  return satir.map((s, i) => {
    const h = s.split(";").map((x) => x.trim().replace(/^"(.*)"$/, "$1"));
    const [bolge, firma, sektor, tutar, yil, kaynak, url] = h;
    const hata = (m) => { throw new Error(`${i + 2}. satır: ${m}`); };
    if (h.length !== 7) hata("7 sütun olmalı");
    if (!bolgeIdleri.includes(bolge)) hata(`bölge kodu tanınmadı (${bolge})`);
    if (!firma) hata("firma adı boş");
    if (tutar && !/^\d+$/.test(tutar)) hata("ihracat yalnız rakam olmalı (örnek: 139682447)");
    if (yil && !/^20\d\d$/.test(yil)) hata("yıl 4 haneli olmalı");
    if (tutar && !kaynak) hata("ihracat tutarının kaynağı yazılmalı");
    if (url && !/^https?:\/\//.test(url)) hata("bağlantı http ile başlamalı");
    return { bolge, firma, sektor, ihracat: tutar ? Number(tutar) : null, yil: yil || null, kaynak, url: url || null };
  });
}
