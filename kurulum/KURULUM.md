# Kural önerisi sistemi: kurulum

Sitedeki **Kural ekle** ve **Çıkar** düğmeleri öneriyi Google Apps Script'e gönderir. Apps Script öneriyi GitHub'da bir öneri kaydı (Issue) olarak açar. Kayda **onaylandı** etiketini eklediğinizde GitHub Actions kuralı `birim-kurallari.js` dosyasına işler.

```
Site (formu dolduran kişi, hesap gerekmez)
  → Google Apps Script (GitHub anahtarı burada gizli durur)
    → GitHub Issue "Kural ekle: plân → plan"      ← bildirim mobil uygulamaya gelir
      → siz "onaylandı" etiketini eklersiniz
        → GitHub Actions birim-kurallari.js dosyasını günceller, kaydı kapatır
          → GitHub Pages siteyi yeniler (1–3 dk)
```

Kurulum bir kez yapılır, yaklaşık 15 dakika sürer. Hepsi ücretsizdir.

## 1. Dosyaları GitHub'a yükleyin

Deponun ana sayfasında **Add file → Upload files** seçin. Şunları sürükleyip bırakın, ardından **Commit changes** deyin:

- `index.html`
- `birim-kurallari.js`
- `.github` klasörü (içinde `workflows/kural-onay.yml` ve `scripts/kural-onay.js` var)
- `kurulum` klasörü (isteğe bağlı)

> Windows'ta `.github` klasörü görünmüyorsa Dosya Gezgini'nde **Görünüm → Gizli öğeler**'i açın.

## 2. İki etiket oluşturun

Depoda **Issues → Labels → New label** ile iki etiket oluşturun:

- `kural-önerisi`: gelen önerileri ayırt etmek içindir.
- `onaylandı`: onay etiketidir. Adı **tam olarak** böyle olmalı.

## 3. GitHub anahtarı (token) oluşturun

1. Sağ üstte profil resmi → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. **Token name:** `kural-onerisi`. **Expiration:** en uzun süreyi seçin (süre dolunca yenilemek gerekir, bkz. Sorunlar).
3. **Resource owner:** `emkdgm-mpd`. **Repository access:** *Only select repositories* → `yazim-denetleyici`.
4. **Permissions → Repository permissions → Issues:** *Read and write*. Başka izin vermeyin.
5. **Generate token**'a basın ve `github_pat_...` ile başlayan anahtarı kopyalayın. Anahtar bir daha gösterilmez.

> Bu anahtar yalnızca öneri kaydı açabilir. Dosyaları değiştiremez ve başka depolara erişemez.

## 4. Google Apps Script

1. script.google.com adresinde **Yeni proje**'ye tıklayın. Proje adı: `Kural önerisi aracısı`.
2. Editördeki kodu silin, `kurulum/apps-script.gs` dosyasının tamamını yapıştırın ve kaydedin (Ctrl+S).
3. Sol menüde **⚙ Proje Ayarları → Komut dosyası özellikleri → Komut dosyası özelliği ekle**:
   - Özellik: `GITHUB_TOKEN`
   - Değer: 3. adımda kopyaladığınız anahtar
4. Editöre dönün. Üstteki işlev listesinden `deneme`'yi seçip **Çalıştır**'a basın. İzin istenirse hesabınızı seçin ve **Gelişmiş → ... (güvenli değil) sayfasına git → İzin ver** deyin. Bu uyarı, kodu kendiniz yazdığınız için çıkar.
   - Kayıtta `"ok":true` görünmeli ve GitHub'da "Kural ekle: denemee → deneme" kaydı açılmalı. Bu kaydı kapatın.
5. **Dağıt → Yeni dağıtım → ⚙ → Web uygulaması**:
   - Yürütme yetkisi: **Ben**
   - Erişimi olanlar: **Herkes**
   - **Dağıt**'a basın ve **Web uygulaması URL'sini** (`https://script.google.com/macros/s/.../exec`) kopyalayın.

## 5. Adresi siteye girin

GitHub'da `birim-kurallari.js` dosyasını açın, kalem simgesine tıklayın ve şu satırı bulun:

```js
oneriAdresi: '',
```

Kopyaladığınız adresi tırnakların arasına yapıştırın ve **Commit changes** deyin.

## 6. Deneyin

Siteyi açın. **Kural listesi → Kural ekle** ile bir deneme önerisi gönderin. GitHub mobil uygulamasında bildirim gelmeli. Kayda `onaylandı` etiketini ekleyin. 1–2 dakika içinde kayıt "✅ Kural eklendi" yorumuyla kapanmalı, birkaç dakika sonra da kural sitede görünmeli. Deneme kuralını aynı yoldan (**Çıkar**) kaldırabilirsiniz.

> Mobil bildirimler için GitHub uygulamasında **Profile → Settings → Notifications** açık olmalı ve depoyu izliyor (*Watch*) olmalısınız.

## Günlük kullanım (mobil uygulama)

| Ne yapmak istiyorsunuz | Nasıl |
|---|---|
| Öneriyi onaylamak | Kaydı açın → **Labels** → `onaylandı` |
| Öneriyi reddetmek | Kaydı açın → **Close issue** (isterseniz önce yorum yazın) |
| Bekleyen önerileri görmek | Depo → **Issues** (açık olanlar) |

## Sorunlar

- **Sitede "Öneri gönderilemedi (GitHub: 401)" çıkıyor:** Anahtarın süresi dolmuş. 3. adımla yeni bir anahtar alın ve Apps Script'te `GITHUB_TOKEN` değerini değiştirin. Yeniden dağıtım gerekmez.
- **"GitHub: 403/404" çıkıyor:** Anahtarda depo ya da Issues izni eksik. `emkdgm-mpd` bir kuruluş hesabıysa, kuruluş ayarlarında fine-grained token kullanımına izin verilmesi ya da anahtarın onaylanması gerekebilir.
- **Etiketi ekledim ama bir şey olmadı:** Depoda **Actions** sekmesini açın. İş akışı orada görünmüyorsa `.github/workflows/kural-onay.yml` yüklenmemiştir. Hata veriyorsa **Settings → Actions → General → Workflow permissions** bölümünü *Read and write permissions* yapın.
- **Kayıtta "⚠️ ..." yorumu var:** Kural uygulanmadı, yorumda nedeni yazar (ör. aynı kural zaten var). Etiket otomatik olarak kaldırılır. Gerekirse kaydın içeriğini düzenleyip etiketi yeniden ekleyin.
- **Apps Script kodunu değiştirdim:** Değişikliğin geçerli olması için **Dağıt → Dağıtımları yönet → ✎ → Sürüm: Yeni sürüm → Dağıt** yapın. Adres değişmez.

## Güvenlik

- Formu herkes kullanabilir, ama hiçbir kural siz onaylamadan listeye girmez.
- Onay yalnızca depoya yazma yetkisi olan hesaplardan kabul edilir.
- GitHub anahtarı sitede yer almaz, yalnızca Google'da saklanır.
- Kural dosyasını bozabilecek işaretler (`` ` `` `\` `#` `=>`) üç yerde reddedilir: formda, Apps Script'te ve GitHub Actions'ta. Actions değişikliği kaydetmeden önce dosyanın hâlâ çalıştığını denetler.
- Bot tuzağı vardır ve saatte en fazla 30 öneri kabul edilir. Sınır `apps-script.gs` içindeki `SAATLIK_SINIR` ile değiştirilebilir.
