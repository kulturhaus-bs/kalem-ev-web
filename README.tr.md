# KALEM e.V. – Geliştirici el kitabı

## Supabase etkinlik yönetimi

Etkinlikleri ve görselleri yönetmek için `/admin/` adresini aç. Genel kaydı kapat, veritabanı geçişlerini sırayla uygula, iki Edge Function dağıt ve ilk yöneticiyi Supabase içinde oluştur. Aktarımdan önce `node scripts/import-events.mjs` ile deneme yap. Kayıtları doğruladıktan sonra `KALEM_CMS_PRIMARY` ayarını aç. Komutlar, izinler, yedekleme ve geri yükleme adımları [kurulum kılavuzunda](docs/SUPABASE.md) yer alır.

[Deutsch](README.md) · [English](README.en.md) · [Türkçe](README.tr.md)

## 1. İlk klonlamadan yerel önizlemeye

Site statik HTML sayfalarından oluşur. Metinleri ve görselleri depoda düzenlersin. Node.js bunlardan `dist` adlı klasörü oluşturur. Yerel sunucu bu klasörü gösterir. Git ile birlikte Node.js 22 (en az 22.12) ve npm kur. PowerShell veya terminal açıp komutları sırayla çalıştır.

```sh
git clone https://github.com/kulturhaus-bs/kalem-ev-web.git
cd kalem-ev-web
git status
node --version
npm ci
npm run build
npm start
```

Tarayıcıda http://127.0.0.1:8080/ adresini aç. Önizlemeyi Ctrl+C ile durdurabilirsin. Depoyu daha önce indirdiysen ilgili klasörde `git status` ile başla. `npm ci` kilit dosyasındaki sürümleri yükler. CSS dahil her değişiklikten sonra yeniden derle. Sunucu açıkken ikinci bir terminalde derleme yapabilirsin.

## 2. Doğru kaynak dosyayı bul
| Değişiklik | Başlangıç noktası |
| --- | --- |
| Adres, telefon, e-posta, WhatsApp, Instagram, harita bağlantısı, ana menü, alan adı | `src/data/site.json` |
| Dernek geçmişi, faaliyetler, projeler, ortaklar | `src/data/{about,activities,projects,partners}.json` |
| Bağış hesabı, PayPal | `src/data/donations.json` |
| Ana sayfa, sayfa yapısı, etkinlik ayrıntıları, site haritası | `scripts/build.mjs` |
| Üst ve alt bilgi, sosyal medya önizlemesi, sayfa başlıkları | `scripts/layout.mjs` |
| Renk, yazı tipi, boşluklar, mobil görünüm, baskı | `src/assets/site.css` |
| Menü, arama, filtre, fotoğraf görüntüleyici, paylaşım | `src/assets/site.mjs` |
| Tüzük, yasal bilgiler, gizlilik bildirimi | `src/content/` |

## 3. Etkinlik ekle, güncelle veya arşivle

1. `docs/templates/veranstaltung.json` dosyasını `src/data/events/` içine kopyala. Kopyaya örneğin `kulturabend-2027.json` adını ver. Metin düzenleyicide aç. JSON çift tırnak kullanır ve son alandan sonra virgül gelmez.

2. Benzersiz bir `id`, kalıcı bir `slug`, `title`, `description`, `startDate` (YYYY-AA-GG) ve `category` gir. Kabul edilen kategori ve durum değerleri `scripts/events.mjs` dosyasında bulunur. Yıl ve slug herkese açık adresi oluşturur. Güncellemeleri mevcut dosyada yap. Adres değişirse eski adres için yönlendirme ekle.

3. Gerekirse saat (SS:DD), yer, görsel, kayıt bağlantısı ve son kayıt tarihini ekle. Etkinlik sonrası için `report` ve `gallery` alanlarını doldur. Derleme etkinlikleri Berlin saatine göre gruplar. Listeyi, ayrıntı sayfasını, arşivi ve varsa takvim dosyasını kontrol et. `directLink` ayarlı davetiyelere doğrudan git. Bunlar menü, liste ve site haritasının dışında kalır.

## 4. Görseller, galeriler ve ortaklar

Kullanım izni olan asıl görseli `images/` içine koy. Büyük ve küçük harfler dahil yolu aynen kullan. Derleme, açılıştaki bina fotoğrafını `buildingPhoto` ile seçer. Logo `images/logo.png`, site simgesi `images/favicon.png` dosyasındadır. Sharp kaynaklardan web sürümleri üretir. Ana konunun telefonda seçilebildiğini kontrol et.

Proje listesine ekleme yaparken `docs/templates/projekt.json` örneğini kullan. Galerinin sırasını `images` belirler. Etkinliklerde `galleryAlt` ve `galleryCaptions` sırasını `gallery` ile eşleştir. Ortak logosunu ve web adresini ortak kaydında güncelle. Yalnızca davetiyede görünen ortaklarda `eventOnly` ve ilgili etkinlik kimliklerini koru.

## 5. Bağış ve üyelik başvurusu

Bağış hesabını güncellerken `donations.json` içindeki alıcı, IBAN, BIC, banka ve PayPal adresini doğrula. Ana sayfa ve bağış sayfası `scripts/membership.mjs` içindeki aynı bileşeni kullanır. Derlemeden sonra her iki sayfadaki hesap bilgilerini onaylı bilgilerle tek tek karşılaştır ve ödeme öncesi PayPal alıcısını kontrol et.

Yazdırılabilir form `scripts/membership.mjs` içinde üretilir. Asıl Word belgesi `src/downloads/` altındadır. Çevrimiçi form ayrı bir Google Apps Script uygulamasıdır. `services/mitgliedschaft/Code.gs` ve `Form.html` içeriğini derneğin betik projesine aktar. Güncellemek için dağıtımları yönetme ekranında aynı uygulamanın yeni sürümünü dağıt. `/exec` ile biten açık adresi `site.json` içinde `membershipEndpoint` alanına yaz. Alanı boş bırakırsan çevrimiçi başvuru düğmesi gizlenir.

Kontrol ettiğin ikinci bir e-posta adresiyle dene. Google oturumu kapalıyken bağlantıyı aç, kodu doğrula, başvuruyu gönder ve iki posta kutusundaki PDF dosyasını kontrol et. Yazılan ad basit elektronik imzayı kaydeder. SEPA seçeneği bir otomatik ödeme yetki belgesi talep eder. Gönderim izinlerini dernek hesabında yönet. Ayrıntılar için [form hizmeti](services/mitgliedschaft/README.md).

## 6. Çeviriler ve yeni sayfalar

Almanca mevcut adresleri kullanır. İngilizce `/en/`, Türkçe `/tr/` ile başlar. Dil seçici, bulunduğun sayfayı seçilen dilde açar. Görseller, indirilen belgeler, ödeme adresleri ve harici hizmetler ortaktır. Yeni içerik için önce Almanca kaynağı düzenle ve derle. Eksik çeviri varsa tam anahtarlar `dist/missing-translations.json` içinde listelenir. Her anahtar için `src/data/translations.json` dosyasına iki dilde karşılığını ekle ve yeniden derle.

```json
"Mitglied werden": {
  "en": "Become a member",
  "tr": "Üye olun"
}
```

Örnek, mevcut JSON nesnesine eklenecek tek bir kayıttır. Adları ve banka bilgilerini aynen koru. Yeni sayfa türü için `scripts/build.mjs` içine `page(...)` çağrısı ekle, başlık ve açıklama belirle ve ilgili sayfadan bağlantı ver. `site.mjs` içindeki etkileşimli denetimleri üç dilde dene. Tüzük değiştiğinde madde kimliklerini ve çapraz bağlantıları kontrol et. Uzmanlık gerektiren çevirileri yayından önce incelet.

## 7. Test et, yayımla ve değişikliği geri al

```sh
npm run lint
npm run build
npm test
npx playwright install chromium
npm run test:browser
```

Lint, JavaScript sözdizimini denetler. Statik testler son derlemeyi okur. Playwright gerçek tarayıcı açarak mobil menüyü, filtreleri ve erişilebilirliği sınar. Değişen ekranı üç dilde klavyeyle de dene. Tarihe bağlı bir örnek için PowerShell'de derlemeden önce `$env:KALEM_BUILD_DATE='2027-02-20T12:00:00+01:00'` ayarla. Sonra `Remove-Item Env:KALEM_BUILD_DATE` ile kaldır.

Değişikliğe başlarken bir dal oluştur. Testten sonra değişiklikleri `git diff` ile incele. Örnek yalnızca belirtilen dosyayı hazırlar. Düzenlediğin diğer dosyaları da açıkça ekle.

```sh
git switch -c update/contact
git diff
git add src/data/site.json
git diff --staged
git commit -m "Update contact details"
git push -u origin HEAD
```

GitHub'da hedefi `main` olan bir pull request aç ve Actions ekranında kontrolleri izle. `main` dalına birleştirme yayını başlatır. Settings → Pages altında GitHub Actions seçili olmalıdır. `.github/workflows/static.yml` günlük ve elle başlatılan derlemeleri de tanımlar. Dağıtım bitince değişen canlı adresi aç. Yayımlanmış bir değişikliği geri almak için yeni dalda `git revert <commit>` çalıştır, test et ve pull request aç.

## 8. Sorun giderme ve el kitabının bakımı

- **Eski sayfa mı görünüyor?** Doğru depoda yeniden derle, yerel adresi doğrula ve sayfayı yenile. Canlı sitede son başarılı dağıtımı ve commit kimliğini kontrol et.

- **Eksik görsel veya geçersiz JSON mu?** Terminaldeki ilk hatayı oku. Yolu, harf büyüklüğünü, virgülleri ve tırnakları kontrol et. Bilmediğin alanları aynı türde mevcut bir etkinlikle karşılaştır.

- **Kayıt kapalı mı?** Başlangıç, bitiş, durum, son kayıt tarihi ve son derleme saatini kontrol et. **Üyelik formunda Google hatası mı var?** Dağıtılan sürümde `doGet` ve `Form` adlı HTML dosyası olmalı. Oturum kapalıyken dene.

- **Bakım adımları mı değişti?** Aynı pull request içinde üç README dosyasının ilgili bölümlerini güncelle. Örnekleri, komutları ve beklenen sonuçları birlikte değiştir. Yeni özellikler için testleri ve [değişiklik günlüğünü](docs/CHANGELOG.md) güncelle. Diğer belgeler: [içerik kılavuzu](docs/CONTENT-GUIDE.md), [mimari](docs/ARCHITECTURE.md), [açık konular](docs/TODO.md), [test raporu](docs/TEST-REPORT.md).

## 9. Üç sık değişikliği adım adım uygulama

**Menüye bağlantı ekle.** `src/data/site.json` dosyasını aç. `navigation` içindeki her kayıt, site içi yol ve görünen etiketten oluşur. Örneğin `["/projekte/", "Projekte"]` çiftini istediğin sıraya ekle. Hedef sayfa önceden oluşturulmuş olmalı. Gerekirse etiketi çeviri sözlüğüne ekle. Bağlantıyı masaüstü menüsünde, açık mobil menüde ve Tab tuşuyla kontrol et. Alt bilgi bağlantıları ayrıca `scripts/layout.mjs` içinde tutulur.

**Ana sayfa düzenini değiştir.** Derleme betiğinde `page('/'` ifadesini ara. Buradaki bölümlerin sırası okuma sırasını belirler. Bir bölümü düzenledikten sonra başlığını sayfa içinde kontrol et. Ortak renk ve boşluklar için `site.css` dosyasındaki `:root` değişkenlerini düzenle. Yalnızca giriş bölümünü değiştirmek için mevcut `.hero` ve `.hero-grid` sınıflarını kullan. En az 320 ve 1440 piksel genişliklerinde Türkçe metnin satırlara nasıl bölündüğünü kontrol et.

**Geçmiş bir etkinliğe galeri ekle.** Fotoğrafları `images/` altına koy. Mevcut etkinlik kaydına örneğin `"gallery": ["images/kulturabend/gruppenfoto.jpg"]` ve `"galleryAlt": ["Teilnehmende am gemeinsamen Tisch"]` ekle. Örnek yol yerine kendi görselinin yolunu yaz. Yeniden derle, bir fotoğraf aç, yön tuşlarıyla diğerine geç ve Escape ile kapat. Klavye odağı açtığın fotoğrafa dönmeli.
