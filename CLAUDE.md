# Bilgi Notu Yazım Denetleyicisi: Claude için proje notları

Bu dosya, projede çalışacak Claude oturumları için bağlam ve kurallardır. Kullanıcı Türkçe konuşur; yanıtlar ve sitedeki/belgelerdeki bütün metinler Türkçedir.

## Proje

- Bilgi notlarını TDK kuralları, biçim ve birim tercihlerine göre denetleyen statik site. Denetim tamamen tarayıcıda yapılır; not dosyası hiçbir yere gönderilmez.
- Site: https://emkdgm-mpd.github.io/yazim-denetleyici/ (GitHub Pages, `main` dalı, kök klasör)
- Depo: `emkdgm-mpd/yazim-denetleyici` (**herkese açık**). Depo sahibi ve onaylayan: kullanıcının kendisi (`emkdgm-mpd`).

## Dosyalar

| Dosya | Görevi |
|---|---|
| `index.html` | Arayüz: dosya/metin girişi, bulgular, kural listesi, kural öneri penceresi |
| `motor.js` | Kural motoru: `kelime()`, `kural()`, `belgeKurali()`, `birimListesiOku()`, .docx okuma (başlık biçimi tanıma dahil) ve izlenen değişiklikle yazma |
| `tdkkuralları.js` | Kod gerektiren kurallar (TDK, Biçim, Birim) ve yardımcılar (ünlü uyumu, kısaltma eki, başlık tanıma, yüklem uyumu, sayı yazımı) |
| `birim-kurallari.js` | `BIRIM_KURALLARI`: `yanlış => doğru` satır listesi (siteden öneriyle değişir); `BIRIM_AYARLARI`: ayarlar ve `oneriAdresi` (Apps Script URL'si) |
| `.github/workflows/kural-onay.yml` + `.github/scripts/kural-onay.js` | `onaylandı` etiketi eklenince öneriyi `birim-kurallari.js`'e işler, kaydı kapatır |
| `.github/workflows/kural-bildirim.yml` | Yeni öneride depo sahibini anar ve kaydı ona atar (sahibinin anahtarıyla açılan kayıt için GitHub kendiliğinden bildirim göndermez) |
| `kurulum/apps-script.gs` | Google Apps Script aracısı: formdan gelen öneriyi denetleyip GitHub Issue açar |
| `kurulum/KURULUM.md` | Öneri sisteminin kurulum rehberi |
| `Isleyis_ve_Kurulum.docx` | Kullanıcılar ve yönetici için işleyiş belgesi (Word) |

## Kural ekleme / değiştirme

- **Basit sözcük düzeltmesi** → `birim-kurallari.js` listesine satır: `yanlış => doğru   # açıklama`. `*` ek almış hâlleri yakalar, başta `?` = Kontrol seviyesi. Büyük/küçük harf otomatik yönetilir; `X => X` biçimi yalnızca harf durumunu düzeltir (Reel Kesim Güven Endeksi).
  - Liste kuralları tamamı büyük harfli yazımı (FED) yakalamaz, çünkü büyük harfli başlıkları korur; böyle durumlar için kodla kural yazılır (bkz. `fed` kuralı).
- **Kalıp gerektiren kural** → `tdkkuralları.js` içinde uygun diziye (`TDK_SOZCUK`, `TDK_KURAL`, `BICIM`, `BIRIM`) `kural({ id, kategori, seviye, aciklama, ornek, desen, kosul, oneri })`. Desenlere `gu` bayrakları otomatik eklenir. `kosul(m, paragrafMetni, paragrafNesnesi)`.
- Kural değişince `tdkkuralları.js` sonundaki `KURAL_SURUMU`'nu güncelle (sitede alt bilgide görünür, yayının güncellendiğini doğrulamaya yarar).
- **Seviye seçimi:** Öneri güvenilirse `hata` (otomatik seçilir); bağlama göre doğru olabilecekse `kontrol` (seçilmez, kullanıcı bakar). Yanlış alarmı azaltmak, her şeyi yakalamaktan önceliklidir.
- README.md "Neleri denetler?" bölümünü ve `Isleyis_ve_Kurulum.docx` belgesini güncel tut.

## Kullanıcının verdiği kural kararları

- Kısaltmaya gelen ek açık yazılışa taşınır: Gelişmiş ülke (GÜ)'lerde → Gelişmiş ülkelerde (GÜ).
- Harfleri okunan kısaltmalarda ek ince ünlüyle (BDFK'nin, BDDK'ye); H ile bitenler kalın (GSYH'nın).
- Başlıklar her sözcüğü büyük harfle (Hane Halkı Gelişmeleri); metin içi cümlelere dokunulmaz.
- Ay adı belli bir aya atıf yapıyorsa büyük (Mart ayında yükselmiştir); "her yıl mart ayında" gibi genel kullanımlarda küçük.
- Yüklem uyumu paragraf düzeyinde: çoğunluk "-mıştır" ise "-dı, -mış" → "-mıştır" (hata); "-maktadır, -yor" işaretlenir (kontrol).
- gözlenmiştir → görülmüştür; mevduatlar → mevduat; FED → Fed; dahil → dâhil; tarihî (yalnızca sıfat olduğu belli kalıplarda); "Ancak"tan sonra virgül yok; binlik ayracı nokta (1.290; yıllar, "sayılı" kanun numaraları hariç); sıfat-fiilden sonra virgül yok (kontrol).
- Word'de değişiklik yazarı varsayılanı: **"Bilgi Notu Yazım Denetleyicisi"**.

## Kural öneri sistemi

Akış: site formu → Apps Script (`oneriAdresi`) → GitHub Issue (`kural-önerisi` etiketi) → bildirim iş akışı sahibini anar → sahibi `onaylandı` etiketini ekler → `kural-onay.js` dosyayı günceller, kaydı kapatır → Pages yeniden yayımlar.

- İşlemler: `ekle`, `cikar`, `degistir` (liste kuralı), `kod` (kod içindeki kural; otomatik uygulanmaz, onaylanınca `elle-düzenlenecek` etiketi alır ve açık kalır; bunları Claude elle uygular).
- Issue gövdesindeki makine bloğu biçimi üç yerde aynı olmalı: `index.html` (gönderilen alanlar), `kurulum/apps-script.gs` (blok üretimi), `.github/scripts/kural-onay.js` (ayrıştırma):
  ```
  ```kural
  islem: ekle|cikar|degistir
  eski: <yalnızca degistir'de>
  satir: <kural satırı>
  ```
  ```
  Kod kuralı için ` ```kural-kod ` bloğu.
- Kural satırını bozabilecek işaretler (`` ` `` `\` `#` `=>` `${` ve satır sonu) formda, Apps Script'te ve iş akışında reddedilir. Biri değişirse üçünü birlikte değiştir.
- **`apps-script.gs` değişirse** kullanıcı kodu script.google.com'a yapıştırıp **Dağıt → Dağıtımları yönet → Yeni sürüm** yapmalıdır (adres değişmez). Yeni kodun yayında olduğu, kayıt açmayan bir POST ile doğrulanabilir: `{"islem":"degistir","eski":"","yanlis":"x","dogru":"y","sure":5000}` → yeni kod "Düzeltilecek kural okunamadı." döner.
- Apps Script'in GitHub anahtarı Script Properties'te `GITHUB_TOKEN` olarak durur (yalnızca bu depo, yalnızca Issues izni). Süresi dolarsa sitede "GitHub: 401" görünür.

## Git ve yayın

- `kural-onay.js` iş akışı da `main`'e commit atar: **push etmeden önce her zaman `git fetch` / `git pull --ff-only`**.
- Yerel ayarlar: `core.autocrlf false`; commit e-postası depo sahibinin GitHub hesabına bağlı adres (önceki commit'lerde `git log --format=%ae` ile görülür).
- Bu Windows makinesinde Git `%LOCALAPPDATA%\Programs\Git\cmd` altında ve PATH'te değil; komutlardan önce PATH'e ekle. GitHub girişi Windows Credential Manager'da. Oturum etkileşimsiz olduğu için giriş penceresi gerekirse ayrı bir PowerShell penceresinde betik dosyasıyla çalıştırılır.
- Yeni bir makinede ilk iş: Git kur, depoyu klonla, `.git/info/exclude` dosyasına aşağıdaki gizli dosyaları ekle.

## Asla yapılmayacaklar

- Proje klasöründeki **"gerekli anahtar.docx"** ve **"gerek olabilecekler script google için.docx"** GitHub anahtarı içerir. Depo herkese açık: **bunlar asla commit'lenmez** (`.git/info/exclude` içinde; `git add -A` / `git add .` kullanma, dosyaları tek tek ekle).
- GitHub anahtarı ya da başka bir gizli bilgi hiçbir dosyaya, commit mesajına ya da Issue'ya yazılmaz.
- Kullanıcının GitHub'da doğrudan yaptığı değişikliklerin üzerine yazma; farklılık görürsen önce `git diff origin/main` ile bak.

## Deneme

Bu makinede Node.js yok. JavaScript denemeleri Edge'in ekransız modunda yapılır: geçici bir HTML sayfası `motor.js`, `birim-kurallari.js`, `tdkkuralları.js` dosyalarını yükler, `Denetleyici.denetle([...], KURALLAR)` ile örnek cümleleri dener, sonucu `<pre>`'ye yazar:

```
msedge --headless=new --disable-gpu --allow-file-access-from-files --user-data-dir=<geçici> --virtual-time-budget=5000 --dump-dom file:///<test.html>
```

Ekran görüntüsü için `--window-size=1900,1000 --screenshot=<yol>.png`. Her yeni kuralı hem yakalaması gereken hem dokunmaması gereken örneklerle dene. Gerçek Apps Script adresine deneme önerisi gönderme (sayfa testinde `fetch`'i sahtele).
