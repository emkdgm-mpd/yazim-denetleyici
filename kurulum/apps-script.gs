/*
 * KURAL ÖNERİSİ ARACISI (Google Apps Script)
 * ==========================================
 * Sitedeki "Kural ekle / Çıkar" formundan gelen öneriyi alır, denetler ve
 * GitHub deposunda bir öneri kaydı (Issue) açar. Onay GitHub'da verilir.
 *
 * GitHub anahtarı bu koda YAZILMAZ: Proje Ayarları > Script Properties
 * bölümüne GITHUB_TOKEN adıyla girilir. Kurulum: kurulum/KURULUM.md
 */

var DEPO = 'emkdgm-mpd/yazim-denetleyici';   // kullanıcı/depo
var ETIKET = 'kural-önerisi';
var SAATLIK_SINIR = 30;                         // bir saatte kabul edilen en fazla öneri
var YASAK = /[`\\#\r\n]|=>|\$\{/;               // kural dosyasını bozabilecek işaretler

function doGet() {
  return ContentService.createTextOutput('Kural önerisi aracısı çalışıyor.');
}

function doPost(e) {
  try {
    var v = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    // Bot tuzağı ve çok hızlı doldurulan formlar: sessizce "alındı" denir, kayıt açılmaz.
    if (v.site || Number(v.sure) < 3000) return yanit(true, 'Alındı.');

    var satir, baslik, aciklamaMetni;
    var ad = temizle(v.ad, 60);
    var gerekce = temizle(v.gerekce, 500);

    var eski = '', kodBlogu = false;
    if (v.islem === 'degistir') {
      eski = temizle(v.eski, 400);
      if (!eski || eski.indexOf('=>') < 0 || /[`\\\r\n]|\$\{/.test(eski)) return yanit(false, 'Düzeltilecek kural okunamadı.');
    }
    if (v.islem === 'kod') {
      // Kod içindeki kural: otomatik uygulanmaz, yönetici elle düzenler.
      var kuralId = temizle(v.kural, 80), ornek = temizle(v.ornek, 200);
      var vardi = temizle(v.yanlis, 200), olmali = temizle(v.dogru, 200);
      if (!kuralId) return yanit(false, 'Kural okunamadı.');
      if (!gerekce) return yanit(false, 'Kuralda neyin yanlış çalıştığını yazın.');
      if (/`/.test(vardi + olmali)) return yanit(false, '` işareti kullanılamaz.');
      baslik = 'Kural düzeltme (kod): ' + kuralId;
      satir = '';
      kodBlogu = true;
      aciklamaMetni = 'Kod içindeki "' + kuralId + '" kuralı (' + ornek + ') için düzeltme önerisi. Otomatik uygulanmaz; onaylanırsa kural elle düzenlenir.' +
        (vardi ? '\n**Metinde ne vardı:** ' + vardi : '') + (olmali ? '\n**Ne olmalıydı:** ' + olmali : '');
    } else if (v.islem === 'ekle' || v.islem === 'degistir') {
      // Hatalı ifade boşsa yalnızca doğru ifade dikkate alınır: "İran Savaşı => İran Savaşı"
      // kuralı, büyük/küçük harfi farklı yazılmış hâlleri yakalayıp doğru ifadeye çevirir.
      var dogru = temizle(v.dogru, 80), aciklama = temizle(v.aciklama, 200);
      var yanlis = temizle(v.yanlis, 80) || dogru;
      var yalnizHarf = yanlis === dogru;
      if (!dogru) return yanit(false, 'Doğru ifadeyi girin.');
      if (YASAK.test(yanlis + dogru + aciklama)) return yanit(false, 'Şu işaretler kullanılamaz: # => ` \\');
      if (/^\?|\*$/.test(yanlis)) return yanit(false, 'İfade ? ile başlayamaz, * ile bitemez.');
      if (yalnizHarf && dogru === dogru.toLocaleLowerCase('tr-TR')) {
        return yanit(false, 'Hatalı ifade boşken doğru ifadede en az bir büyük harf olmalı; aksi hâlde kural hiçbir şey yakalamaz.');
      }
      var ekMetni = v.ekli ? ' (ek almış hâlleriyle birlikte)' : '';
      satir = (v.kontrol ? '? ' : '') + yanlis + (v.ekli ? '*' : '') + ' => ' + dogru + (aciklama ? '   # ' + aciklama : '');
      var onEk = v.islem === 'degistir' ? 'Kural düzelt: ' : 'Kural ekle: ';
      baslik = onEk + (yalnizHarf ? dogru + ' (yazım biçimi)' : yanlis + ' → ' + dogru);
      aciklamaMetni = (v.islem === 'degistir' ? 'Mevcut kural `' + eski + '` yerine: ' : '') + (yalnizHarf
        ? 'Metinde "' + dogru + '"' + ekMetni + ' büyük/küçük harfi farklı yazılmışsa "' + dogru + '" olarak düzeltilir.'
        : '"' + yanlis + '"' + ekMetni + ' yazımı "' + dogru + '" olarak düzeltilir.') +
        ' Seviye: ' + (v.kontrol ? 'Kontrol' : 'Hata') + '.';
    } else if (v.islem === 'cikar') {
      satir = temizle(v.satir, 400);
      if (!satir || satir.indexOf('=>') < 0 || /[`\\\r\n]|\$\{/.test(satir)) return yanit(false, 'Çıkarılacak kural okunamadı.');
      if (!gerekce) return yanit(false, 'Kuralın neden çıkarılması gerektiğini yazın.');
      baslik = 'Kural çıkar: ' + satir.split('#')[0].trim();
      aciklamaMetni = 'Bu satır kural listesinden silinir.';
    } else {
      return yanit(false, 'Geçersiz işlem.');
    }

    if (!sinirIcinde()) return yanit(false, 'Şu anda çok fazla öneri geldi. Lütfen bir saat sonra yeniden deneyin.');

    var blok = kodBlogu
      ? ['```kural-kod', 'kural: ' + temizle(v.kural, 80), '```']
      : ['```kural', 'islem: ' + v.islem].concat(eski ? ['eski: ' + eski] : []).concat(['satir: ' + satir, '```']);
    var govde = blok.concat([
      '',
      '**Ne yapar:** ' + aciklamaMetni,
      '**Öneren:** ' + (ad || '(belirtilmedi)'),
      '**Gerekçe:** ' + (gerekce || '(belirtilmedi)'),
      '',
      '---',
      kodBlogu
        ? '✅ Kabul ediyorsanız **onaylandı** etiketini ekleyin; kayıt, kural elle düzenlenene kadar açık kalır.'
        : '✅ Onaylamak için bu kayda **onaylandı** etiketini ekleyin; kural listeye otomatik işlenir.',
      '❌ Reddetmek için kaydı kapatın.'
    ]).join('\n');

    var token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
    if (!token) return yanit(false, 'Aracı ayarlanmamış (GITHUB_TOKEN yok). Yöneticiye bildirin.');

    var r = UrlFetchApp.fetch('https://api.github.com/repos/' + DEPO + '/issues', {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' },
      payload: JSON.stringify({ title: baslik.slice(0, 200), body: govde, labels: [ETIKET] }),
      muteHttpExceptions: true
    });
    if (r.getResponseCode() !== 201) {
      console.error('GitHub yanıtı: ' + r.getResponseCode() + ' ' + r.getContentText());
      return yanit(false, 'Öneri kaydedilemedi (GitHub: ' + r.getResponseCode() + '). Yöneticiye bildirin.');
    }
    return yanit(true, 'Öneriniz onaya gönderildi.', JSON.parse(r.getContentText()).number);
  } catch (err) {
    console.error(err);
    return yanit(false, 'Beklenmeyen bir hata oluştu.');
  }
}

// Serbest metindeki "@kullanıcı" anmalarını ve kod bloklarını etkisizleştirir, uzunluğu sınırlar.
function temizle(s, enFazla) {
  return String(s == null ? '' : s)
    .replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/@/g, '@​')
    .replace(/```/g, "'''")
    .slice(0, enFazla);
}

function sinirIcinde() {
  var kilit = LockService.getScriptLock();
  kilit.waitLock(5000);
  try {
    var onbellek = CacheService.getScriptCache();
    var anahtar = 'oneri-' + Math.floor(Date.now() / 3600000);
    var sayi = Number(onbellek.get(anahtar) || 0);
    if (sayi >= SAATLIK_SINIR) return false;
    onbellek.put(anahtar, String(sayi + 1), 3700);
    return true;
  } finally {
    kilit.releaseLock();
  }
}

function yanit(ok, mesaj, no) {
  return ContentService.createTextOutput(JSON.stringify({ ok: ok, mesaj: mesaj, no: no || null }))
    .setMimeType(ContentService.MimeType.JSON);
}

// Kurulumdan sonra editörde bir kez çalıştırın: anahtar doğruysa GitHub'da bir deneme kaydı açılır.
function deneme() {
  var sonuc = doPost({ postData: { contents: JSON.stringify({
    islem: 'ekle', yanlis: 'denemee', dogru: 'deneme', aciklama: 'Kurulum denemesi, kapatabilirsiniz.', ad: 'Kurulum', sure: 5000
  }) } });
  console.log(sonuc.getContent());
}
