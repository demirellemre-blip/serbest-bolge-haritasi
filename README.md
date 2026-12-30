# Türkiye Serbest Bölgeler Haritası

GitHub Pages üzerinde yayınlanır; sunucu ve şifre yoktur. Bu depo ve harita herkese açıktır: **yalnız açık kaynaktaki bilgiler konur.**

## Güncelleme
- **Haftalık:** Robotlar her pazartesi sabahı çalışır, bulduklarını `data/canli/` klasörüne yazar ve haritayı yeniden yayınlar.
- **Hemen:** Actions → Haritayı güncelle ve yayınla → Run workflow.
- **Elle:** `data/` içindeki bir dosya GitHub'da değiştirilince harita birkaç dakikada yenilenir.
- **Firmalar:** `data/firmalar.csv` dosyasına satır eklenince Firmalar menüsü açılır. Örnek: `ege;Firma Adı;Sektör;139682447;2025;Kaynak;https://...`

## Robotlar (`robots/`)
- `resmigazete.js`: her belgenin tam metninde "serbest bölge" ve "3218 sayılı" arar; son taramadan sonraki bütün günleri okur (ilk taramada son 30 gün).
- `haber.js`: her bölge için haber, yatırım ve ihale araması; yalnız başlık ve bağlantı saklar.
- `istatistik.js`: Bakanlığın hacim ve istihdam PDF'leri; toplamı tutmayan tabloyu almaz.

## Bilinen sınırlar
- Bakanlığın 19 bölgeyi birlikte veren en yeni ihracat ve firma tablosu 2023 yılına ait (2023 Faaliyet Raporu, s. 50-51). Yenisi çıkınca `data/istatistik.json` güncellenir.
- Taranmış (resim) PDF'lerin metni okunamaz; sayısı mevzuat bölümünde gösterilir.
- Mevzuat listesi 30.12.2026 günü resmi metinlerle karşılaştırıldı: 3218 sayılı Kanunun değişiklik tablosu, Uygulama Yönetmeliğindeki değişiklik işaretleri ve Bakanlığın genelge sayfası. Bölgelerin eski kuruluş ve sınır kararları listede yok.
- Robotlar gerçek sitelerde henüz denenmedi; ilk sonuç "Veri ve robotlar" sayfasında görünür.

Harita çizimi: turkey-map-react, MIT (`public/HARITA-LISANS.txt`). Test: `npm test`

