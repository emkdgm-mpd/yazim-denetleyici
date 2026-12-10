/*
 * KURAL LİSTESİ
 * =============
 * Denetleyicinin uyguladığı tüm kurallar bu dosyadadır.
 * Yeni kural eklemek için ilgili bölümün sonuna bir satır eklemeniz yeterlidir.
 *
 * EN KOLAY YOL: kelime('yanlış yazım', 'doğru yazım', 'açıklama', { seçenekler })
 *
 *   kelime('itibariyle', 'itibarıyla', 'TDK yazımı budur.'),
 *   kelime('yurtdışı', 'yurt dışı', 'Ayrı yazılır.', { ekli: true }),
 *   kelime('akabinde', 'ardından', 'Birim tercihi.', { kategori: 'Birim' }),
 *
 *   Seçenekler (hepsi isteğe bağlı):
 *     kategori: 'TDK' | 'Biçim' | 'Birim'   (varsayılan: 'TDK')
 *     seviye:   'hata' | 'kontrol'           (varsayılan: 'hata')
 *               'kontrol' = kesin hata değil, bakılması gereken yer
 *     ekli:     true  -> ek almış hallerini de yakalar (yurtdışından, yurtdışında...)
 *
 *   Büyük/küçük harf farkı otomatik yönetilir: 'itibariyle' kuralı
 *   'İtibariyle' ve 'İTİBARİYLE' yazımlarını da yakalar.
 *
 * İLERİ DÜZEY: kural({ ... desen: /düzenli ifade/ ... })  (örnekler aşağıda)
 *
 * Her satırın sonundaki virgülü unutmayın. Dosyayı kaydettikten sonra
 * sayfayı yenileyin; kural sayısı sayfanın altında görünür.
 */
(function (kok) {
  'use strict';

  var D = (typeof module !== 'undefined' && module.exports) ? require('./motor.js') : kok.Denetleyici;
  var kelime = D.kelime;
  var kural = D.kural;

  var KESME = "['’]"; // Word düz kesme işaretini ’ işaretine çevirdiği için ikisi de aranır.
  var AYLAR = ['ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran', 'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık'];
  function buyukIlk(s) { return s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1); }

  // Belgede eğik kesme (’) kullanılıyorsa öneride de o kullanılır.
  function kesmeSec(paragraf) { return paragraf.indexOf('’') >= 0 ? '’' : "'"; }

  // Harfleri tek tek okunan kısaltmanın ekini son harfin okunuşuna uydurur.
  // H "ha" okunur (kalın ünlü); diğer ünsüzler "be, ce, de, ke..." (ince ünlü).
  function kisaltmaEki(kisaltma, ek) {
    var kalin = kisaltma.slice(-1) === 'H';
    var donustur = kalin
      ? { e: 'a', i: 'ı', ü: 'ı', u: 'ı', ö: 'a', o: 'a' }
      : { a: 'e', ı: 'i', u: 'i', ü: 'i', o: 'e', ö: 'e' };
    var uydur = function (s) { return s.replace(/[aeıioöuü]/g, function (c) { return donustur[c] || c; }); };
    var ki = '';
    if (/.ki$/.test(ek)) { ki = 'ki'; ek = ek.slice(0, -2); } // "-ki" eki uyuma girmez: GSYH'daki
    var g = kalin ? ['nın', 'yı', 'ya'] : ['nin', 'yi', 'ye'];
    var sonuc;
    if (/^[ıiuü]n/.test(ek)) sonuc = g[0] + uydur(ek.slice(2));
    else if (/^[ıiuü]/.test(ek)) sonuc = g[1] + uydur(ek.slice(1));
    else if (/^[ae]/.test(ek)) sonuc = g[2] + uydur(ek.slice(1));
    else sonuc = uydur(ek);
    return sonuc + ki;
  }

  // --- Sıfat-fiil ---------------------------------------------------------
  // Denetleyici dil bilgisi çözümlemesi yapmaz; sıfat-fiil "-(y)an/-(y)en" ekinden tanınır.
  // Yanlış alarmı azaltmak için yalnızca şunlar sıfat-fiil sayılır:
  //   * -lan/-len, -nan/-nen, -yan/-yen ile bitenler (yapılan, edilen, açıklanan, gerileyen)
  //   * ettirgen -tıran/-diren... (artıran, düşüren, gerektiren, oluşturan)
  //   * aşağıdaki listede olanlar (eden, veren, artan...)
  var SIFAT_FIIL = ['eden', 'giden', 'veren', 'süren', 'giren', 'duran', 'düşen', 'geçen', 'içeren', 'artan',
    'yatan', 'çıkan', 'çeken', 'aşan', 'ulaşan', 'gösteren', 'getiren', 'yaratan', 'doğuran', 'bekleyen',
    'karşılaşan', 'taşan', 'kaçan', 'seçen', 'biten', 'yiten', 'öten', 'güden', 'izleyen', 'yükselen'];
  // Bu kalıplara uyan ama sıfat-fiil olmayan (ya da çoğunlukla ad olarak kullanılan) sözcükler.
  var SIFAT_FIIL_DEGIL = ['plan', 'alan', 'ilan', 'yalan', 'yılan', 'kaplan', 'talan', 'halen', 'hâlen',
    'beyan', 'isyan', 'ziyan', 'cereyan', 'hezeyan', 'seyran', 'bülten'];
  // Virgülden sonra gelince virgülün yerinde olduğunu gösteren bağlaçlar.
  var BAGLACLAR = ['ve', 'veya', 'ya', 'yahut', 'ile', 'ama', 'ancak', 'fakat', 'lakin', 'ki', 'yani', 'hem', 'ne', 'de', 'da'];

  function sifatFiilMi(sozcuk) {
    var w = sozcuk.toLocaleLowerCase('tr-TR');
    if (w.length < 4 || SIFAT_FIIL_DEGIL.indexOf(w) >= 0) return false;
    if (SIFAT_FIIL.indexOf(w) >= 0) return true;
    return /[lny][ae]n$/.test(w) || /[td][ıiuü]r[ae]n$/.test(w);
  }

  // --- Ünlü uyumu yardımcıları --------------------------------------------
  function sonUnlu(s) { var m = s.toLocaleLowerCase('tr-TR').match(/[aeıioöuü](?=[^aeıioöuü]*$)/); return m ? m[0] : 'e'; }
  function ikili(s) { return /[aıou]/.test(sonUnlu(s)) ? 'a' : 'e'; }
  function dortlu4(s) { return { a: 'ı', ı: 'ı', o: 'u', u: 'u', e: 'i', i: 'i', ö: 'ü', ü: 'ü' }[sonUnlu(s)]; }
  var SERT = 'çfhkpsşt';

  // --- Kısaltmaya gelen ekin açık yazılışa taşınması ----------------------
  // "Gelişmiş ülke (GÜ)'lerde" → "Gelişmiş ülkelerde (GÜ)"
  // Ek, kısaltmanın okunuşuna göre yazıldığından önce soyut biçime çevrilir
  // (A: a/e, I: ı/i/u/ü, D: d/t), sonra sözcüğe göre yeniden uyumlanır.
  // Tamlamanın ikinci sözcüğü iyelik ekliyse (Bankası, Endeksi, Fonu) hâl ekleri
  // "n" kaynaştırmasıyla gelir: Bankasının, Bankasına, Endeksinde.
  var IYELIKSIZ = ['kredi', 'enerji', 'sanayi', 'ekonomi', 'strateji', 'teknoloji', 'kategori', 'parti', 'seri',
    'demokrasi', 'politika', 'ortalama', 'bölge', 'ülke'];
  function iyelikliMi(sozcuk, oncekiVar) {
    var w = sozcuk.toLocaleLowerCase('tr-TR');
    return oncekiVar && /[ıiuü]$/.test(w) && IYELIKSIZ.indexOf(w) < 0;
  }
  function ekiSozcugeUydur(sozcuk, ek, iyelikli) {
    var e = ek.toLocaleLowerCase('tr-TR'), ki = '';
    if (e.length > 2 && /ki$/.test(e)) { ki = 'ki'; e = e.slice(0, -2); }   // -deki: "ki" uyuma girmez
    var genitif = false;
    if (/^n[ıiuü]n/.test(e)) { genitif = true; e = e.slice(1); }           // 'nin → in
    else if (/^n[dtae]/.test(e)) { iyelikli = true; e = e.slice(1); }      // 'nde, 'ne → de, e
    else if (/^y[aeıiuü]/.test(e)) e = e.slice(1);                          // 'ye → e
    else if (/^[ıiuü]n$|^[ıiuü]n[ıiuü]/.test(e)) genitif = true;
    // Sözcük zaten çoğulsa çoğul eki yinelenmez: işletmeler (KOBİ)'lere → işletmelere
    if (/l[ae]r$/i.test(sozcuk) && /^l[ae]r/.test(e)) e = e.slice(3);
    var soyut = e.replace(/[ae]/g, 'A').replace(/[ıiuü]/g, 'I').replace(/[dt]/g, 'D');
    var sonuc = sozcuk;
    var unluyleBiter = /[aeıioöuü]$/i.test(sozcuk);
    if (unluyleBiter && /^[AI]/.test(soyut)) sonuc += (genitif || iyelikli) ? 'n' : 'y';
    else if (unluyleBiter && iyelikli && /^D/.test(soyut)) sonuc += 'n';
    for (var i = 0; i < soyut.length; i++) {
      var c = soyut[i];
      if (c === 'A') sonuc += ikili(sonuc);
      else if (c === 'I') sonuc += dortlu4(sonuc);
      else if (c === 'D') sonuc += SERT.indexOf(sonuc.slice(-1).toLocaleLowerCase('tr-TR')) >= 0 ? 't' : 'd';
      else sonuc += c;
    }
    return sonuc + ki;
  }

  // --- Başlık tanıma ------------------------------------------------------
  // Word'de başlık stili ya da tamamen kalın biçim (motor.js) veya künyeden sonraki ilk
  // paragraf başlıktır. Biçim bilgisi yoksa (yapıştırılan metin): kısa, noktalamasız,
  // büyük harfle başlayan ve içinde başka büyük harfli sözcük de olan satır.
  var BASLIK_KUCUK = ['ve', 'ile', 'veya', 'ya', 'yahut', 'da', 'de', 'ki', 'mı', 'mi', 'mu', 'mü', 'vb.', 'vs.'];
  function baslikMi(paragraf, metin) {
    if (!paragraf || paragraf.tablo || paragraf.dipnot || paragraf.kunye) return false;
    var t = metin.trim();
    var sozcukler = t.split(/\s+/);
    if (sozcukler.length < 2 || sozcukler.length > 12) return false;
    if (/[.;:!?,]$/.test(t) || t.indexOf(':') >= 0) return false;
    if (!/^[\p{Lu}\d]/u.test(t)) return false;
    if (paragraf.baslik) return true;
    return sozcukler.slice(1).some(function (s) { return /^\p{Lu}\p{Ll}/u.test(s); });
  }

  // Başlıklarda her sözcük büyük yazıldığından ("Türk Lirası Mevduatı") bu kurallar başlıkları atlar.
  function baslikDisi(k) {
    k.kosul = function (m, p, paragraf) { return !baslikMi(paragraf, p); };
    return k;
  }

  // ======================================================================
  // 1) TDK — SÖZCÜK YAZIMI
  // ======================================================================
  var TDK_SOZCUK = [
    kelime('itibariyle', 'itibarıyla', '"İtibarıyla" biçiminde yazılır.'),
    kelime('işbirli', 'iş birli', '"İş birliği" ayrı yazılır.', { ekli: true }),
    kelime('yurtdış', 'yurt dış', '"Yurt dışı" ayrı yazılır.', { ekli: true }),
    kelime('yurtiç', 'yurt iç', '"Yurt içi" ayrı yazılır.', { ekli: true }),
    kelime('alt yapı', 'altyapı', '"Altyapı" bitişik yazılır.', { ekli: true }),
    kelime('üst yapı', 'üstyapı', '"Üstyapı" bitişik yazılır.', { ekli: true }),
    kelime('kamu oyu', 'kamuoyu', '"Kamuoyu" bitişik yazılır.', { ekli: true }),
    kelime('hiç bir', 'hiçbir', '"Hiçbir" bitişik yazılır.'),
    kelime('hiçkimse', 'hiç kimse', '"Hiç kimse" ayrı yazılır.'),
    kelime('bir çok', 'birçok', '"Birçok" bitişik yazılır.'),
    kelime('bir kaç', 'birkaç', '"Birkaç" bitişik yazılır.'),
    kelime('her hangi', 'herhangi', '"Herhangi" bitişik yazılır.'),
    kelime('herhangibir', 'herhangi bir', '"Herhangi bir" ayrı yazılır.'),
    kelime('birşey', 'bir şey', '"Bir şey" ayrı yazılır.', { ekli: true }),
    kelime('herşey', 'her şey', '"Her şey" ayrı yazılır.', { ekli: true }),
    kelime('herbir', 'her bir', '"Her bir" ayrı yazılır.'),
    kelime('herzaman', 'her zaman', '"Her zaman" ayrı yazılır.'),
    kelime('hergün', 'her gün', '"Her gün" ayrı yazılır.'),
    kelime('birkez', 'bir kez', '"Bir kez" ayrı yazılır.'),
    kelime('birden bire', 'birdenbire', '"Birdenbire" bitişik yazılır.'),
    kelime('pekçok', 'pek çok', '"Pek çok" ayrı yazılır.'),
    kelime('sözkonusu', 'söz konusu', '"Söz konusu" ayrı yazılır.'),
    kelime('yanısıra', 'yanı sıra', '"Yanı sıra" ayrı yazılır.'),
    kelime('ardarda', 'art arda', '"Art arda" biçiminde yazılır.'),
    kelime('şuanda', 'şu anda', '"Şu anda" ayrı yazılır.'),
    kelime('şuan', 'şu an', '"Şu an" ayrı yazılır.'),
    kelime('yada', 'ya da', '"Ya da" bağlacı ayrı yazılır.'),
    kelime('tabi ki', 'tabii ki', '"Elbette" anlamındaki sözcük "tabii" biçiminde yazılır.'),
    kelime('yanlız', 'yalnız'),
    kelime('yalnış', 'yanlış', null, { ekli: true }),
    kelime('herkez', 'herkes', null, { ekli: true }),
    kelime('malesef', 'maalesef'),
    kelime('orjinal', 'orijinal', null, { ekli: true }),
    kelime('döküman', 'doküman', null, { ekli: true }),
    kelime('tesbit', 'tespit', null, { ekli: true }),
    kelime('klavuz', 'kılavuz', null, { ekli: true }),
    kelime('dolaysıyla', 'dolayısıyla'),
    kelime('mütevazi', 'mütevazı'),
    kelime('laboratuar', 'laboratuvar', null, { ekli: true }),
    kelime('konsensus', 'konsensüs', null, { ekli: true }),
    kelime('süpriz', 'sürpriz', null, { ekli: true }),
    kelime('dahil', 'dâhil', '"Dâhil" düzeltme işaretiyle yazılır (dâhilinde, dâhil olmak üzere).', { ekli: true }),
    kural({
      id: 'tarihî',
      aciklama: '"Tarihe ait, tarihte iz bırakan" anlamındaki sıfat "tarihî" biçiminde yazılır. "Toplantı tarihi" gibi iyelik ekli kullanım şapkasızdır; bu yüzden yalnızca sıfat olduğu belli olan kalıplar denetlenir.',
      ornek: 'tarihi zirve → tarihî zirve',
      desen: /(?<![\p{L}])([tT]arih)i(?=\s+(?:zirve|yüksek|düşük|rekor|seviye|ortalama|eser|olay|dönüm|karar|başarı|fırsat|kriz|miras|yapı|bina|kent|şehir|önem|bir\s|en\s+(?:yüksek|düşük)|an[ıi]?(?![\p{L}])|gün))/,
      kosul: function (m, p) { return !/[nN][ıiuü]n\s+$/.test(p.slice(0, m.index)); },   // "toplantının tarihi" atlanır
      oneri: function (m) { return m[1] + 'î'; }
    }),
    kelime('ana para', 'anapara',
      '"Anapara" (borcun faizsiz tutarı) bitişik yazılır. "Ana para birimi" gibi kullanımlarda sorun yoktur.',
      { ekli: true, seviye: 'kontrol' }),
    kelime('bu gün', 'bugün',
      '"Bugün" bitişik yazılır. "Bu gün" yalnızca "o gün"e karşıt "bu gün" anlamında ayrı yazılır.',
      { ekli: true, seviye: 'kontrol' }),
    kural({
      id: 'öngörü',
      aciklama: '"Öngörü" bitişik yazılır ("ön görüşme" ayrıdır).',
      ornek: 'ön görü → öngörü',
      desen: /(?<![\p{L}\p{N}])([öÖ]n)\s+(görü)(?!ş)(\p{L}*)/,
      oneri: function (m) { return m[1] + m[2] + m[3]; }
    }),

    // --- Bitişik / ayrı yazılan sözcükler ---
    kelime('hiç biri', 'hiçbiri', '"Hiçbiri" bitişik yazılır.'),
    kelime('hiç birin', 'hiçbirin', '"Hiçbiri" bitişik yazılır.', { ekli: true }),
    kelime('bir çoğ', 'birçoğ', '"Birçoğu" bitişik yazılır.', { ekli: true }),
    kelime('bir birin', 'birbirin', '"Birbiri" bitişik yazılır.', { ekli: true }),
    kelime('bir birler', 'birbirler', '"Birbiri" bitişik yazılır.', { ekli: true }),
    kelime('biraray', 'bir aray', '"Bir araya" ayrı yazılır.', { ekli: true }),
    kelime('birarada', 'bir arada', '"Bir arada" ayrı yazılır.'),
    kelime('arasıra', 'ara sıra', '"Ara sıra" ayrı yazılır.'),
    kelime('öteyandan', 'öte yandan', '"Öte yandan" ayrı yazılır.'),
    kelime('olağan üstü', 'olağanüstü', '"Olağanüstü" bitişik yazılır.', { ekli: true }),
    kelime('satınal', 'satın al', '"Satın almak" ayrı yazılır (satın alma, satın alınan).', { ekli: true }),
    kelime('işyer', 'iş yer', '"İş yeri" ayrı yazılır.', { ekli: true }),
    kelime('işadam', 'iş adam', '"İş adamı" ayrı yazılır.', { ekli: true }),
    kelime('işkolu', 'iş kolu', '"İş kolu" ayrı yazılır.', { ekli: true }),
    kelime('iş veren', 'işveren', '"İşveren" bitişik yazılır.', { ekli: true }),
    kelime('hanehalk', 'hane halk', '"Hane halkı" ayrı yazılır.', { ekli: true }),
    kelime('makro ekonomi', 'makroekonomi', '"Makroekonomi, makroekonomik" bitişik yazılır.', { ekli: true }),
    kelime('mikro ekonomi', 'mikroekonomi', '"Mikroekonomi, mikroekonomik" bitişik yazılır.', { ekli: true }),
    kelime('sosyo ekonomik', 'sosyoekonomik', '"Sosyoekonomik" bitişik yazılır.', { ekli: true }),
    kelime('sosyo-ekonomik', 'sosyoekonomik', '"Sosyoekonomik" bitişik yazılır.', { ekli: true }),
    kelime('işgüc', 'iş güc', 'TDK\'ye göre "iş gücü" ayrı yazılır. Kurum ya da yayın adında geçiyorsa (TÜİK İşgücü İstatistikleri) olduğu gibi bırakın.',
      { ekli: true, seviye: 'kontrol' }),
    kelime('özkaynak', 'öz kaynak', 'TDK\'ye göre "öz kaynak" ayrı yazılır. Mevzuat terimi olarak geçiyorsa olduğu gibi bırakın.',
      { ekli: true, seviye: 'kontrol' }),
    kelime('özsermaye', 'öz sermaye', 'TDK\'ye göre "öz sermaye" ayrı yazılır.', { ekli: true, seviye: 'kontrol' }),
    kelime('bir takım', 'birtakım', '"Bazı" anlamındaki "birtakım" bitişik yazılır. "Bir takım" (bir ekip) anlamındaysa doğrudur.',
      { seviye: 'kontrol' }),

    // --- "de/da" ve "ki" bağlaçları ---
    kelime('yinede', 'yine de', 'Bağlaç olan "de" ayrı yazılır.'),
    kelime('dahada', 'daha da', 'Bağlaç olan "da" ayrı yazılır.'),
    kelime('hemde', 'hem de', 'Bağlaç olan "de" ayrı yazılır.'),
    kelime('çokda', 'çok da', 'Bağlaç olan "da" ayrı yazılır.'),
    kelime('pekde', 'pek de', 'Bağlaç olan "de" ayrı yazılır.'),
    kelime('hiçde', 'hiç de', 'Bağlaç olan "de" ayrı yazılır.'),
    kelime('belkide', 'belki de', 'Bağlaç olan "de" ayrı yazılır.'),
    kelime('öylede', 'öyle de', 'Bağlaç olan "de" ayrı yazılır.'),
    kelime('halbuki', 'hâlbuki', '"Hâlbuki" bitişik ve düzeltme işaretiyle yazılır.'),
    kelime('halbu ki', 'hâlbuki', '"Hâlbuki" bitişik ve düzeltme işaretiyle yazılır.'),
    kelime('oysa ki', 'oysaki', '"Oysaki" bitişik yazılır.'),
    kelime('madem ki', 'mademki', '"Mademki" bitişik yazılır.'),
    kelime('çünki', 'çünkü'),

    // --- Düzeltme işareti (şapka) ---
    kelime('halihazır', 'hâlihazır', '"Hâlihazırda" düzeltme işaretiyle yazılır.', { ekli: true }),
    kelime('halde', 'hâlde', '"Hâl" sözcüğü düzeltme işaretiyle yazılır (olduğu hâlde, bu hâlde).', { ekli: true }),
    kelime('hali', 'hâli', '"Hâl" sözcüğü düzeltme işaretiyle yazılır (durgunluk hâli).'),
    kelime('halleri', 'hâlleri', '"Hâl" sözcüğü düzeltme işaretiyle yazılır.'),
    kelime('hala', 'hâlâ', '"Henüz, şimdi de" anlamındaki sözcük "hâlâ" yazılır. Akrabalık adı "hala" ise doğrudur.', { seviye: 'kontrol' }),
    kelime('hakim', 'hâkim', '"Hâkim" düzeltme işaretiyle yazılır (hâkimiyet, hâkim olmak).', { ekli: true }),
    kelime('kağıt', 'kâğıt', '"Kâğıt" düzeltme işaretiyle yazılır.', { ekli: true }),
    kelime('kağıd', 'kâğıd', '"Kâğıt" düzeltme işaretiyle yazılır.', { ekli: true }),
    kelime('dükkan', 'dükkân', null, { ekli: true }),
    kelime('rüzgar', 'rüzgâr', null, { ekli: true }),
    kelime('hikaye', 'hikâye', null, { ekli: true }),
    kelime('ilâve', 'ilave', '"İlave" düzeltme işaretsiz yazılır.', { ekli: true }),
    kelime('lâzım', 'lazım', '"Lazım" düzeltme işaretsiz yazılır.', { ekli: true }),
    kelime('milli', 'millî', 'Nispet eki almış "millî" düzeltme işaretiyle yazılır (millî gelir).'),
    kelime('Resmi Gazete', 'Resmî Gazete', '"Resmî Gazete" düzeltme işaretiyle yazılır.', { ekli: true }),
    kural({
      id: 'resmî',
      seviye: 'kontrol',
      aciklama: '"Devlete ait" anlamındaki sıfat düzeltme işaretiyle yazılır (resmî rezerv, resmî istatistik). "Onun resmi (fotoğrafı)" anlamındaysa doğrudur.',
      ornek: 'resmi rezervler → resmî rezervler',
      desen: /(?<![\p{L}\p{N}])([rR]esm)i(?![\p{L}\p{N}])(?!\s+[gG]azete)/,
      oneri: function (m) { return m[1] + 'î'; }
    }),
    kural({
      id: 'kâr',
      aciklama: '"Kazanç" anlamındaki "kâr" düzeltme işaretiyle yazılır.',
      ornek: 'net kar → net kâr, dönem karı → dönem kârı',
      desen: /(?<![\p{L}])(net|brüt|dönem|faaliyet|öncesi|sonrası)(\s+)([kK])ar(ı|ın|ına|ını|ında|ından|ıyla|a|da|dan|la|lar|ları|ların|larını|larında)?(?![\p{L}])/,
      oneri: function (m) { return m[1] + m[2] + m[3] + 'âr' + (m[4] || ''); }
    }),
    kelime('kar marj', 'kâr marj', '"Kâr" (kazanç) düzeltme işaretiyle yazılır.', { ekli: true }),
    kelime('kar pay', 'kâr pay', '"Kâr" (kazanç) düzeltme işaretiyle yazılır.', { ekli: true }),
    kelime('kar zarar', 'kâr zarar', '"Kâr" (kazanç) düzeltme işaretiyle yazılır.', { ekli: true }),
    kelime('karlılı', 'kârlılı', '"Kârlılık" düzeltme işaretiyle yazılır.', { ekli: true }),

    // --- Sık yanlış yazılan sözcükler ---
    kelime('ünvan', 'unvan', null, { ekli: true }),
    kelime('yönetmenlik', 'yönetmelik', null, { ekli: true }),
    kelime('yönetmenliğ', 'yönetmeliğ', '"Yönetmelik" biçiminde yazılır.', { ekli: true }),
    kelime('prosüdür', 'prosedür', null, { ekli: true }),
    kelime('metod', 'metot', '"Metot" biçiminde yazılır (ek alınca: metodu).'),
    kelime('metodlar', 'metotlar', null, { ekli: true }),
    kelime('makina', 'makine'),
    kelime('makinalar', 'makineler', null, { ekli: true }),
    kelime('antreman', 'antrenman', null, { ekli: true }),
    kelime('enfilasyon', 'enflasyon', null, { ekli: true }),
    kelime('resesiyon', 'resesyon', null, { ekli: true }),
    kelime('konjöktür', 'konjonktür', null, { ekli: true }),
    kelime('konjoktür', 'konjonktür', null, { ekli: true }),
    kelime('subvansiyon', 'sübvansiyon', null, { ekli: true }),
    kelime('likitide', 'likidite', null, { ekli: true }),
    kelime('istihtam', 'istihdam', null, { ekli: true }),

    // --- Para birimleri (TDK: birim adı küçük harfle) ---
    baslikDisi(kelime('Türk Lirası', 'Türk lirası', 'Para birimi adı küçük harfle yazılır: Türk lirası.', { ekli: true })),
    baslikDisi(kelime('ABD Doları', 'ABD doları', 'Para birimi adı küçük harfle yazılır: ABD doları.', { ekli: true })),
    baslikDisi(kelime('Japon Yeni', 'Japon yeni', 'Para birimi adı küçük harfle yazılır.', { ekli: true })),
    baslikDisi(kelime('Çin Yuanı', 'Çin yuanı', 'Para birimi adı küçük harfle yazılır.', { ekli: true })),
    baslikDisi(kelime('İngiliz Sterlini', 'İngiliz sterlini', 'Para birimi adı küçük harfle yazılır.', { ekli: true })),
    kelime('euro', 'avro', 'TDK\'ye göre Avrupa para birimi "avro" biçiminde yazılır.', { seviye: 'kontrol' }),

    // --- Yabancı sözcükler (Türkçe karşılığı) ---
    kelime('online', 'çevrim içi', null, { seviye: 'kontrol' }),
    kelime('e-mail', 'e-posta', null, { ekli: true }),
    kelime('email', 'e-posta', null, { ekli: true }),
    kelime('feedback', 'geri bildirim', null, { seviye: 'kontrol' }),
    kelime('deadline', 'son tarih', null, { seviye: 'kontrol' }),

    // --- Kurum ve kuruluş adları (her sözcük büyük harfle) ---
    kelime('Türkiye Cumhuriyet Merkez Bankası', 'Türkiye Cumhuriyet Merkez Bankası', 'Kurum adı her sözcüğü büyük harfle yazılır.', { ekli: true }),
    kelime('Avrupa Merkez Bankası', 'Avrupa Merkez Bankası', 'Kurum adı her sözcüğü büyük harfle yazılır.', { ekli: true }),
    kelime('Bankacılık Düzenleme ve Denetleme Kurumu', 'Bankacılık Düzenleme ve Denetleme Kurumu', 'Kurum adı her sözcüğü büyük harfle yazılır ("ve" küçük).', { ekli: true }),
    kelime('Türkiye İstatistik Kurumu', 'Türkiye İstatistik Kurumu', 'Kurum adı her sözcüğü büyük harfle yazılır.', { ekli: true }),
    kelime('Hazine ve Maliye Bakanlığı', 'Hazine ve Maliye Bakanlığı', 'Kurum adı her sözcüğü büyük harfle yazılır ("ve" küçük).', { ekli: true }),
    kelime('Sermaye Piyasası Kurulu', 'Sermaye Piyasası Kurulu', 'Kurum adı her sözcüğü büyük harfle yazılır.', { ekli: true }),
    kelime('Uluslararası Para Fonu', 'Uluslararası Para Fonu', 'Kurum adı her sözcüğü büyük harfle yazılır.', { ekli: true }),
    kelime('Dünya Bankası', 'Dünya Bankası', 'Kurum adı her sözcüğü büyük harfle yazılır.', { ekli: true }),
    kelime('Türkiye Bankalar Birliği', 'Türkiye Bankalar Birliği', 'Kurum adı her sözcüğü büyük harfle yazılır.', { ekli: true }),
    kelime('Para Politikası Kurulu', 'Para Politikası Kurulu', 'Kurul adı her sözcüğü büyük harfle yazılır.', { ekli: true }),
    kelime('Kredi Garanti Fonu', 'Kredi Garanti Fonu', 'Kurum adı her sözcüğü büyük harfle yazılır.', { ekli: true }),
    kelime('Avrupa Birliği', 'Avrupa Birliği', 'Kuruluş adı her sözcüğü büyük harfle yazılır.', { ekli: true }),
    kelime('Borsa İstanbul', 'Borsa İstanbul', 'Kurum adı her sözcüğü büyük harfle yazılır.', { ekli: true })
  ];

  // Rakamla yazılan sıra sayısının eki, sayının son okunan sözcüğüne göre:
  // 1'inci, 2'nci, 3'üncü, 6'ncı, 9'uncu, 10'uncu, 40'ıncı, 100'üncü, 1000'inci
  var OKUNUS_BIR = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
  var OKUNUS_ON = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];
  function sonOkunus(rakam) {
    var s = rakam.replace(/^0+/, '');
    if (!s) return 'sıfır';
    var n3 = parseInt(s.slice(-3), 10);
    if (n3 % 10) return OKUNUS_BIR[n3 % 10];
    if (Math.floor(n3 / 10) % 10) return OKUNUS_ON[Math.floor(n3 / 10) % 10];
    if (n3) return 'yüz';
    var grup = Math.floor((s.length - 1) / 3);            // sondaki sıfır grupları
    var kalan = s.slice(0, s.length - 3);
    if (grup === 1 || parseInt(kalan.slice(-3) || '0', 10)) return 'bin';
    return s.length <= 9 ? 'milyon' : 'milyar';
  }
  function siraEki(rakam) {
    var w = sonOkunus(rakam);
    var u = dortlu4(w);
    return /[aeıioöuü]$/.test(w) ? 'nc' + u : u + 'nc' + u;
  }

  // Aynı anlamı taşıyan sözcük öbekleri → yeterli olan biçim
  var GEREKSIZ = {
    'en optimum': 'optimum', 'en maksimum': 'maksimum', 'en minimum': 'minimum',
    'geri iade': 'iade', 'ilk önce': 'önce', 'bütün herkes': 'herkes',
    'karşılıklı istişare': 'istişare', 'sadece yalnızca': 'yalnızca', 'tekrar yeniden': 'yeniden',
    'birbirleriyle karşılıklı': 'birbirleriyle', 'artış yönünde yükseliş': 'yükseliş'
  };

  // ======================================================================
  // 2) TDK — EKLER, KESME İŞARETİ, BÜYÜK HARF, SORU EKİ
  // ======================================================================
  var TDK_KURAL = [
    kural({
      id: 'kurum-adi-kesme',
      aciklama: 'Kurum, kuruluş ve kurul adlarına gelen ekler kesme işaretiyle ayrılmaz.',
      ornek: "Merkez Bankası'nın → Merkez Bankasının",
      desen: new RegExp('(?<=\\p{Lu}\\p{Ll}*\\s)(Bankası|Kurumu|Kurulu|Bakanlığı|Başkanlığı|Müdürlüğü|Ajansı|Borsası|Odası|Birliği|Fonu|Meclisi|Üniversitesi|Teşkilatı|Konseyi|Komitesi|Komisyonu|Vakfı|Derneği|Sandığı)' + KESME + '(\\p{L}+)'),
      oneri: function (m) { return m[1] + m[2]; }
    }),
    kural({
      id: 'dil-adi-kesme',
      aciklama: 'Dil adlarına (Türkçe, İngilizce vb.) gelen ekler kesme işaretiyle ayrılmaz.',
      ornek: "Türkçe'nin → Türkçenin",
      desen: new RegExp('(?<![\\p{L}])(Türkçe|İngilizce|Almanca|Fransızca|Arapça|Rusça|Çince|Farsça|İspanyolca|İtalyanca|Japonca|Yunanca|Kürtçe)' + KESME + '(\\p{L}+)'),
      oneri: function (m) { return m[1] + m[2]; }
    }),
    kural({
      id: 'kisaltma-ek-uyumu',
      aciklama: 'Kısaltmalara gelen ekler, son harfin okunuşuna uyar. Harfleri tek tek okunan kısaltmalarda son harf "be, de, ke, me..." gibi ince okunur (TCMB\'nin, BDDK\'ye); birimde "H" harfi "ha" okunduğundan H ile bitenler kalın ek alır (GSYH\'nın, GSYH\'ya).',
      ornek: "TCMB'nın → TCMB'nin, BDDK'ya → BDDK'ye, GSYH'nin → GSYH'nın",
      desen: new RegExp('(?<![\\p{L}\\p{N}])([BCÇDFGĞHJKLMNPRSŞTVYZ]{2,})(' + KESME + ')(\\p{L}+)'),
      kosul: function (m) {
        var ek = m[3];
        if (ek !== ek.toLocaleLowerCase('tr-TR')) return false; // BÜYÜK HARFLİ başlıklar atlanır
        return kisaltmaEki(m[1], ek) !== ek;
      },
      oneri: function (m) { return m[1] + m[2] + kisaltmaEki(m[1], m[3]); }
    }),
    kural({
      id: 'rakam-ek-kesme',
      seviye: 'kontrol',
      aciklama: 'Rakamlara getirilen ekler kesme işaretiyle ayrılır.',
      ornek: "2026da → 2026'da, 1inci → 1'inci",
      desen: /(?<![\p{L}\p{N}.,])(\d+)([a-zçğıöşü]{1,6})(?![\p{L}])/,
      kosul: function (m) {
        var birimler = ['m', 'cm', 'mm', 'km', 'kg', 'g', 'gr', 'mg', 'ml', 'l', 'lt', 'gb', 'mb', 'kb', 'tb',
          'kw', 'kwh', 'mw', 'mwh', 'bp', 'bps', 'mn', 'mlr', 'x', 'sn', 'dk', 's', 'h', 'px', 'pt'];
        if (/^(bin|milyon|milyar)$/.test(m[2])) return false;     // 5milyar: sayi-birim-bosluk kuralı
        if (/^[ıiuü]?nc[ıiuü]$/.test(m[2])) return false;         // 2nci: sira-sayisi kuralı
        return birimler.indexOf(m[2]) < 0;
      },
      oneri: function (m, p) { return m[1] + kesmeSec(p) + m[2]; }
    }),
    kural({
      id: 'tarih-ay-buyuk',
      aciklama: 'Belli bir tarih bildiren ay adları büyük harfle başlar.',
      ornek: '14 ekim 2026 → 14 Ekim 2026',
      desen: new RegExp('(?<!\\d)(\\d{1,2})(\\s+)(' + AYLAR.join('|') + ')(?![\\p{L}])'),
      oneri: function (m) { return m[1] + m[2] + buyukIlk(m[3]); }
    }),
    kural({
      id: 'ay-adi-buyuk',
      aciklama: 'Notta belli bir aya atıf yapan ay adları büyük harfle başlar (Mart ayında, Ocak-Mart döneminde, Ekim 2025). "Her yıl mart ayında" gibi genel, yinelenen dönemlerden söz ediliyorsa küçük yazılır; bu kullanımlar atlanır.',
      ornek: 'mart ayında yükselmiştir → Mart ayında yükselmiştir',
      desen: new RegExp('(?<![\\p{L}])(' + AYLAR.join('|') + ')(?=\\s+ay|\\s+\\d{4}|\\s+dönem|\\s*[-–]\\s*(?:' + AYLAR.join('|') + '|' +
        AYLAR.map(buyukIlk).join('|') + '))'),
      kosul: function (m, p) {
        var once = p.slice(0, m.index);
        if (/\d\s+$/.test(once)) return false;                              // "14 ekim": tarih-ay-buyuk kuralı
        if (m[1] === 'ekim' && /^\s+dönem/.test(p.slice(m.index + 4))) return false;   // ekim (tarım) dönemi
        var cumle = once.split(/[.!?]\s/).pop();
        return !/(?<![\p{L}])(her|genellikle|genelde|çoğunlukla|olağan|tipik|mevsim|mevsimsel|bahar|kış|yaz|sonbahar)(?![\p{L}])[^.]*$/iu.test(cumle);
      },
      oneri: function (m) { return buyukIlk(m[1]); }
    }),
    kural({
      id: 'kisaltma-eki-tasima',
      aciklama: 'Kısaltması ayraç içinde verilen ifadede ek kısaltmaya değil, açık yazılışa getirilir.',
      ornek: "Gelişmiş ülke (GÜ)'lerde → Gelişmiş ülkelerde (GÜ), Merkez Bankası (TCMB)'nin → Merkez Bankasının (TCMB)",
      desen: new RegExp('(?<![\\p{L}\\p{N}])(\\p{L}+)(\\s+)\\((\\p{Lu}[\\p{L}\\p{N}&.\\-]{0,14})\\)' + KESME + '(\\p{Ll}+)'),
      oneri: function (m, p) {
        var oncekiVar = /\p{L}[  ]+$/u.test(p.slice(0, m.index));
        return ekiSozcugeUydur(m[1], m[4], iyelikliMi(m[1], oncekiVar)) + m[2] + '(' + m[3] + ')';
      }
    }),
    kural({
      id: 'baslik-buyuk-harf',
      aciklama: 'Başlıklarda her sözcük büyük harfle başlar ("ve, ile, veya, de, ki, mı" bağlaç ve ekleri hariç). Metin içindeki cümleler denetlenmez.',
      ornek: 'Hane halkı Gelişmeleri → Hane Halkı Gelişmeleri',
      desen: /(?<![\p{L}\p{N}'’])(\p{Ll}\p{L}*\.?)/,
      kosul: function (m, p, paragraf) {
        if (BASLIK_KUCUK.indexOf(m[1]) >= 0 || BASLIK_KUCUK.indexOf(m[1].replace(/\.$/, '')) >= 0) return false;
        if (paragraf && paragraf._baslik === undefined) paragraf._baslik = baslikMi(paragraf, p);
        return paragraf ? paragraf._baslik : false;
      },
      oneri: function (m) { return buyukIlk(m[1]); }
    }),
    kural({
      id: 'ancak-virgul',
      aciklama: '"Ancak" bağlacından sonra virgül konmaz.',
      ornek: 'Ancak, enflasyon yükselmiştir. → Ancak enflasyon yükselmiştir.',
      desen: /(?<![\p{L}])([Aa]ncak),(?=[  ])/,
      oneri: function (m) { return m[1]; }
    }),
    kural({
      id: 'soru-eki',
      aciklama: 'Soru eki "mı, mi, mu, mü" ayrı yazılır.',
      ornek: 'değilmi → değil mi',
      desen: /(?<![\p{L}])(var|yok|değil|olur|olmaz|mümkün|doğru|gerekli|yeterli)(mı|mi|mu|mü)(?![\p{L}])/,
      oneri: function (m) { return m[1] + ' ' + m[2]; }
    }),
    kural({
      id: 'ki-sifat',
      seviye: 'kontrol',
      aciklama: 'Sıfat yapan "-ki" eki bitişik yazılır (bağlaç olan "ki" ayrı yazılır).',
      ornek: 'aşağıda ki tablo → aşağıdaki tablo',
      desen: /(?<![\p{L}])(\p{L}{2,}[dt][ae])\s+ki(?![\p{L}])/,
      oneri: function (m) { return m[1] + 'ki'; }
    }),
    kural({
      id: 'sifat-fiil-virgul',
      seviye: 'kontrol',
      aciklama: 'Sıfat-fiil ile nitelediği ad arasına virgül konmaz. Art arda sıralanan sıfat-fiiller ("artan, azalan fiyatlar") arasındaki virgül ise doğrudur; bu durum atlanır.',
      ornek: 'açıklanan, enflasyon verileri → açıklanan enflasyon verileri',
      // -an/-en ile biten sözcük + virgül. Büyük harfle başlayanlar yalnızca cümle başındaysa
      // denetlenir; cümle içindekiler (Başkan, Sinan gibi özel adlar) atlanır.
      desen: /(?<![\p{L}\p{N}])(\p{L}+[ae]n),[  ]+(?=\p{L})/,
      kosul: function (m, p) {
        var ilk = m[1].charAt(0);
        if (ilk !== ilk.toLocaleLowerCase('tr-TR') && !/(^|[.!?…]\s+)$/.test(p.slice(0, m.index))) return false;
        if (!sifatFiilMi(m[1])) return false;
        // Virgülden sonraki sözcükler (bir sonraki noktalama işaretine kadar, en çok 3 sözcük)
        var sonrasi = p.slice(m.index + m[0].length).split(/[.,;:!?()"“”]/)[0];
        var sozcukler = sonrasi.split(/\s+/).filter(Boolean).slice(0, 3);
        if (!sozcukler.length) return false;
        if (BAGLACLAR.indexOf(sozcukler[0].toLocaleLowerCase('tr-TR')) >= 0) return false;
        // Ardından başka bir sıfat-fiil geliyorsa sıralama vardır: "artan, ihraç eden firmalar"
        return !sozcukler.some(function (s) { return sifatFiilMi(s.replace(/[^\p{L}]/gu, '')); });
      },
      oneri: function (m) { return m[1] + ' '; }
    }),
    kural({
      id: 'vb-kisaltma',
      aciklama: '"ve benzeri" kısaltması "vb." biçiminde yazılır.',
      ornek: 'v.b. → vb.',
      desen: /(?<![\p{L}])[vV]\.\s?[bB]\./,
      oneri: 'vb.'
    }),
    kural({
      id: 'kisaltma-nokta',
      aciklama: '"vb." ve "vs." kısaltmaları noktayla yazılır.',
      ornek: 'vb → vb.',
      desen: /(?<![\p{L}])(vb|vs)(?![\p{L}.])/,
      oneri: function (m) { return m[1] + '.'; }
    }),
    kural({
      id: 'sozcuk-tekrari',
      aciklama: 'Aynı sözcük art arda iki kez yazılmış.',
      ornek: 've ve → ve',
      desen: /(?<![\p{L}])(ve|ile|için|veya|ancak|ise|olarak|da|de|bu|ki|olan)\s+\1(?![\p{L}])/,
      oneri: function (m) { return m[1]; }
    }),
    kural({
      id: 've-oncesi-virgul',
      aciklama: '"ve" bağlacından önce virgül konmaz.',
      ornek: 'kredi, ve mevduat → kredi ve mevduat',
      desen: /,(?=[  ]+ve(?![\p{L}]))/,
      oneri: ''
    }),
    kural({
      id: 'veya-oncesi-virgul',
      seviye: 'kontrol',
      aciklama: '"veya, ya da" bağlaçlarından önce genellikle virgül konmaz.',
      ornek: 'faiz, veya kur → faiz veya kur',
      desen: /,(?=[  ]+(?:veya|ya[  ]+da)(?![\p{L}]))/,
      oneri: ''
    }),
    kural({
      id: 'ozel-ad-yapim-eki',
      aciklama: 'Özel adlara getirilen yapım ekleri (-li, -lik, -ci, -leş) kesme işaretiyle ayrılmaz.',
      ornek: "Türkiye'li → Türkiyeli, Avrupa'lı → Avrupalı, Türk'lük → Türklük",
      desen: new RegExp('(?<![\\p{L}\\p{N}])(\\p{Lu}\\p{Ll}+)' + KESME + '(l[ıiuü](?:k|ğ)?|l[ae]ş|[cç][ıiuü])(\\p{L}*)'),
      oneri: function (m) { return m[1] + m[2] + m[3]; }
    }),
    kural({
      id: 'sira-sayisi',
      aciklama: 'Rakamla yazılan sıra sayılarında ek kesme işaretiyle ayrılır ve sayının okunuşuna uyar: 1\'inci, 2\'nci, 3\'üncü, 6\'ncı, 9\'uncu, 10\'uncu. (Yalnızca "2." biçimi de doğrudur.)',
      ornek: "2'inci → 2'nci, 3ncü → 3'üncü, 10.uncu → 10'uncu",
      desen: /(?<![\p{L}\p{N}.,])(\d+)(['’.]?)[  ]?([ıiuü]?nc[ıiuü])(?![\p{L}])/,
      kosul: function (m) {
        var kesmeVar = m[2] === "'" || m[2] === '’';
        return !kesmeVar || m[0].indexOf(' ') >= 0 || siraEki(m[1]) !== m[3];
      },
      oneri: function (m, p) { return m[1] + (m[2] === '’' ? '’' : kesmeSec(p)) + siraEki(m[1]); }
    }),
    kural({
      id: 'gun-adi-buyuk',
      aciklama: 'Belli bir tarih bildiren gün adları büyük harfle başlar.',
      ornek: '14 Ekim 2026 çarşamba → 14 Ekim 2026 Çarşamba',
      desen: /(?<=\d{1,2}\s+\p{L}+\s+\d{4}\s+)(pazartesi|salı|çarşamba|perşembe|cumartesi|cuma|pazar)(?![\p{L}])/,
      oneri: function (m) { return buyukIlk(m[1]); }
    }),
    kural({
      id: 'gereksiz-sozcuk',
      seviye: 'kontrol',
      aciklama: 'Aynı anlamı taşıyan sözcükler bir arada kullanılmış (anlatım bozukluğu).',
      ornek: 'en optimum → optimum, geri iade → iade, ilk önce → önce',
      desen: new RegExp('(?<![\\p{L}])(' + Object.keys(GEREKSIZ).map(D.ifadeDeseni).join('|') + ')(?![\\p{L}])', 'u'),
      oneri: function (m) {
        var anahtar = m[1].toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ');
        return D.harfDurumunuKoru(m[1], GEREKSIZ[anahtar]);
      }
    }),
    kural({
      id: 'yaklasik-civarinda',
      seviye: 'kontrol',
      aciklama: '"Yaklaşık" ile "civarında, dolayında" aynı anlamı taşır; biri yeterlidir.',
      ornek: 'yaklaşık 5 milyar TL civarında → yaklaşık 5 milyar TL',
      desen: /(?<![\p{L}])([yY]aklaşık)(\s[^.;:!?]{1,40}?)\s(civarında|dolayında)(?![\p{L}])/,
      oneri: function (m) { return m[1] + m[2]; }
    })
  ];

  // Noktadan sonra küçük harfle devam edilebilen kısaltmalar (cumle-basi-buyuk kuralı atlar)
  var KISALTMALAR = ['bkz', 'örn', 'krş', 'çev', 'haz', 'yay', 'mlr', 'mah', 'cad', 'sok', 'apt', 'şti', 'tic', 'san',
    'bşk', 'müd', 'yrd', 'doç', 'prof', 'ins', 'tel', 'faks', 'vd', 'vb', 'vs', 'sf', 'sy', 'no'];

  // ======================================================================
  // 3) BİÇİM — SAYI, SAAT, BOŞLUK, NOKTALAMA
  // ======================================================================
  var BICIM = [
    kural({
      id: 'saat-iki-nokta',
      kategori: 'Biçim',
      aciklama: 'Saat ile dakika arasına nokta konur.',
      ornek: "13:00'te → 13.00'te",
      desen: /(?<![\d.,:])([01]?\d|2[0-3]):([0-5]\d)(?![\d:])/,
      oneri: function (m) { return m[1] + '.' + m[2]; }
    }),
    kural({
      id: 'ondalik-nokta',
      kategori: 'Biçim',
      seviye: 'kontrol',
      aciklama: 'Türkçede ondalık ayırıcı virgüldür (3,5). Bu bir saat (14.30) ya da bölüm numarasıysa sorun yoktur.',
      ornek: 'yüzde 3.5 → yüzde 3,5',
      desen: /(?<![\d.,])(\d+)\.(\d{1,2})(?![\d.])/,
      kosul: function (m, p) {
        // Paragraf başındaki bölüm numaraları (2.1 Kredi Büyümesi) atlanır.
        if (p.slice(0, m.index).trim() === '') return false;
        // Ekli saat (14.30'da) atlanır.
        var tamsayi = parseInt(m[1], 10);
        var sonrasi = p.slice(m.index + m[0].length);
        if (m[2].length === 2 && tamsayi <= 23 && /^['’]/.test(sonrasi)) return false;
        if (/saat\s*$/i.test(p.slice(0, m.index))) return false;
        return true;
      },
      oneri: function (m) { return m[1] + ',' + m[2]; }
    }),
    kural({
      id: 'binlik-ayraci',
      kategori: 'Biçim',
      aciklama: 'Dört ve daha çok basamaklı sayılarda binlik ayracı olarak nokta kullanılır. Yıllar (2025), kanun numaraları (5411 sayılı) ve kodlar atlanır.',
      ornek: '1290 → 1.290, 125000 → 125.000',
      desen: /(?<![\p{L}\p{N}.,\/\-–:_#№])(\d{4,})(?=(?:,\d+)?(?![\p{L}\p{N}.\/\-–_]|\.\d))/,
      kosul: function (m, p) {
        var once = p.slice(0, m.index), sonra = p.slice(m.index + m[0].length);
        if (/^[  ]*sayılı/.test(sonra)) return false;                        // 5411 sayılı Kanun
        if (/(?:no|nr|sayı|madde|ISO|kod|tel|faks|hesap)\.?[  ]*:?[  ]*$/i.test(once)) return false;
        var n = parseInt(m[1], 10);
        if (m[1].length === 4 && n >= 1900 && n <= 2100) {
          // Yıl gibi duran sayı ancak ardından birim/miktar sözcüğü geliyorsa tutardır.
          return /^(?:,\d+)?[  ]+(?:milyon|milyar|bin|trilyon|TL|ABD|dolar|avro|euro|adet|kişi|baz|puan|ton|kg|km|m2|m²|şube|firma|banka|lira|USD|EUR)(?![\p{L}])/u.test(sonra);
        }
        return true;
      },
      oneri: function (m) { return m[1].replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
    }),
    kural({
      id: 'cift-bosluk',
      kategori: 'Biçim',
      aciklama: 'Sözcükler arasında birden fazla boşluk var.',
      ornek: 'iki  boşluk → tek boşluk',
      desen: /(?<=\S)[  ]{2,}(?=\S)/,
      oneri: ' '
    }),
    kural({
      id: 'noktalama-oncesi-bosluk',
      kategori: 'Biçim',
      aciklama: 'Nokta, virgül, noktalı virgül, iki nokta, soru ve ünlem işaretinden önce boşluk bırakılmaz.',
      ornek: 'artmıştır . → artmıştır.',
      desen: /(?<=[\p{L}\p{N})\]"”’'])[  ]+([,;:!?]|\.(?!\.))/,
      oneri: function (m) { return m[1]; }
    }),
    kural({
      id: 'virgul-sonrasi-bosluk',
      kategori: 'Biçim',
      aciklama: 'Virgülden sonra bir boşluk bırakılır.',
      ornek: 'kredi,mevduat → kredi, mevduat',
      desen: /,(\p{L})/,
      oneri: function (m) { return ', ' + m[1]; }
    }),
    kural({
      id: 'noktalama-sonrasi-bosluk',
      kategori: 'Biçim',
      aciklama: 'Nokta, noktalı virgül, iki nokta, soru ve ünlem işaretinden sonra bir boşluk bırakılır.',
      ornek: 'artmıştır.Bu → artmıştır. Bu, Not:Veriler → Not: Veriler',
      // Nokta yalnızca ardından büyük harfle başlayan sözcük gelince denetlenir (www.tcmb.gov.tr atlanır).
      desen: /(?<=\p{Ll}{2})(\.(?=\p{Lu}\p{Ll})|[;!?:](?=\p{L}))/,
      oneri: function (m) { return m[1] + ' '; }
    }),
    kural({
      id: 'ust-uste-nokta',
      kategori: 'Biçim',
      aciklama: 'Yanlışlıkla iki nokta art arda konmuş (üç nokta değil).',
      ornek: 'artmıştır.. → artmıştır.',
      desen: /(?<!\.)\.\.(?!\.)/,
      oneri: '.'
    }),
    kural({
      id: 'parantez-bosluk',
      kategori: 'Biçim',
      aciklama: 'Ayraç açıldıktan sonra ve kapanmadan önce boşluk bırakılmaz.',
      ornek: '( TCMB ) → (TCMB)',
      desen: /(\()[  ]+|[  ]+(\))/,
      oneri: function (m) { return m[1] || m[2]; }
    }),
    kural({
      id: 'aralik-cizgi',
      kategori: 'Biçim',
      aciklama: 'Aralık bildiren yıl ve ay adları arasındaki kısa çizginin önüne ve arkasına boşluk konmaz.',
      ornek: '2020 - 2025 → 2020-2025, Ocak - Mart → Ocak-Mart',
      desen: new RegExp('(?<![\\p{L}\\p{N}])(\\d{4}|' + AYLAR.map(D.ifadeDeseni).join('|') + ')' +
        '([  ]+[-–][  ]*|[  ]*[-–][  ]+)(?=(?:\\d{4}|' + AYLAR.map(D.ifadeDeseni).join('|') + ')(?![\\p{L}\\p{N}]))'),
      oneri: function (m) { return m[1] + '-'; }
    }),
    kural({
      id: 'sayi-birim-bosluk',
      kategori: 'Biçim',
      aciklama: 'Sayı ile birim ya da büyüklük sözcüğü arasında bir boşluk bırakılır.',
      ornek: '5milyar TL → 5 milyar TL, 100TL → 100 TL',
      desen: /(?<![\p{L}\p{N}.,])(\d+(?:[.,]\d+)*)(TL|USD|EUR|milyon|milyar|trilyon|bin)(?![\p{L}])/,
      oneri: function (m) { return m[1] + ' ' + m[2]; }
    }),
    kural({
      id: 'cumle-basi-buyuk',
      kategori: 'Biçim',
      aciklama: 'Nokta, soru ya da ünlem işaretiyle biten cümleden sonra gelen cümle büyük harfle başlar.',
      ornek: 'artmıştır. bu artış → artmıştır. Bu artış',
      desen: /(?<=(?<![\p{L}\p{N}])(\p{Ll}{3,})[.!?][  ]+)(\p{Ll})/,
      kosul: function (m) { return KISALTMALAR.indexOf(m[1]) < 0; },
      oneri: function (m) { return m[2].toLocaleUpperCase('tr-TR'); }
    }),
    kural({
      id: 'paragraf-basi-bosluk',
      kategori: 'Biçim',
      seviye: 'kontrol',
      aciklama: 'Paragraf boşlukla başlıyor. Girinti gerekiyorsa Word\'ün paragraf girintisi kullanılmalıdır.',
      ornek: '"   Kredi büyümesi..." → "Kredi büyümesi..."',
      desen: /^[  ]+(?=\S)/,
      oneri: ''
    }),
    kural({
      id: 'paragraf-sonu-bosluk',
      kategori: 'Biçim',
      seviye: 'kontrol',
      aciklama: 'Paragrafın sonunda gereksiz boşluk var.',
      ornek: '"artmıştır.   " → "artmıştır."',
      desen: /(?<=\S)[  ]+$/,
      oneri: ''
    }),
    kural({
      id: 'sekme-sozcuk-arasi',
      kategori: 'Biçim',
      seviye: 'kontrol',
      aciklama: 'Cümle içinde sözcükler arasında sekme (Tab) var; boşluk olması gerekir. Hizalama için konmuşsa sorun yoktur.',
      ornek: 'kredi[Tab]büyümesi → kredi büyümesi',
      desen: /(?<=\p{L}[,]?)\t+(?=\p{Ll})/,
      kosul: function (m, p, paragraf) { return !(paragraf && (paragraf.tablo || paragraf.kunye)); },
      oneri: null
    })
  ];


  // ======================================================================
  // 4) BİRİM KURALLARI
  // ======================================================================
  // Sözcük düzeltmeleri ve ayarlar birim-kurallari.js dosyasındadır;
  // yeni düzeltmeleri oraya ekleyin. Aşağıdakiler kod gerektiren birim kurallarıdır.
  var BIRIM_KAYNAK = (typeof module !== 'undefined' && module.exports)
    ? require('./birim-kurallari.js')
    : { BIRIM_KURALLARI: kok.BIRIM_KURALLARI, BIRIM_AYARLARI: kok.BIRIM_AYARLARI };
  var AYAR = BIRIM_KAYNAK.BIRIM_AYARLARI || {};
  var birimListesi = D.birimListesiOku(BIRIM_KAYNAK.BIRIM_KURALLARI || '');

  // --- Yüklem tutarlılığı -------------------------------------------------
  // Dört yönlü ünlü uyumu: kökün son ünlüsüne göre ı, i, u, ü.
  function dortlu(kok) {
    var m = kok.toLocaleLowerCase('tr-TR').match(/[aeıioöuü](?=[^aeıioöuü]*$)/);
    return { a: 'ı', ı: 'ı', o: 'u', u: 'u', e: 'i', i: 'i', ö: 'ü', ü: 'ü' }[m ? m[0] : 'e'];
  }
  function mistir(kok) { var h = dortlu(kok); return kok + 'm' + h + 'şt' + h + 'r'; }

  // Cümle sonundaki yüklemin biçimi ve "-mıştır" önerisi.
  var YUKLEM_TURLERI = [
    { tur: 'yor', ad: '-yor', desen: /yor(du|dı|lar|dular|dılar)?$/, oneri: null },
    { tur: 'mistir', ad: '-mıştır', desen: /m[ıiuü]şt[ıiuü]r(lar|ler)?$/ },
    { tur: 'misti', ad: '-mıştı', desen: /m[ıiuü]şt[ıiuü]$/, oneri: function (w) { return w + 'r'; } },
    { tur: 'maktadir', ad: '-maktadır', desen: /m[ae]kt[ae]d[ıi]r(lar|ler)?$/,
      oneri: function (w) {
        if (/(lar|ler)$/.test(w)) return null;
        return mistir(w.replace(/m[ae]kt[ae]d[ıi]r$/, ''));
      } },
    { tur: 'mis', ad: '-mış', desen: /m[ıiuü]ş$/, oneri: function (w) { return w + 't' + dortlu(w) + 'r'; } },
    { tur: 'di', ad: '-dı', desen: /[dt][ıiuü](lar|ler)?$/,
      oneri: function (w) { return /(lar|ler)$/.test(w) ? null : mistir(w.slice(0, -2)); } }
  ];
  // Cümle sonunda geçebilen, "-dı" ile biten ama fiil olmayan sözcükler.
  var DI_ISTISNA = ['kredi', 'yedi', 'kadı', 'ordu', 'hindi', 'kendi', 'şimdi', 'toplantı', 'kesinti', 'sıkıntı', 'bağlantı',
    'uzantı', 'belirti', 'birikinti', 'çalkantı', 'kalıntı', 'parti'];

  function yuklemTuru(sozcuk) {
    var w = sozcuk.toLocaleLowerCase('tr-TR');
    if (w.length < 4) return null;
    for (var i = 0; i < YUKLEM_TURLERI.length; i++) {
      var t = YUKLEM_TURLERI[i];
      if (t.desen.test(w)) {
        if (t.tur === 'di' && DI_ISTISNA.indexOf(w) >= 0) return null;
        return t;
      }
    }
    return null;
  }

  // Uyumsuz yüklemler iki düzeyde aranır:
  //   * Paragraf: paragrafta en az iki yüklem varsa ve "-mıştır" olanlar en az yarısıysa
  //     (görülmüştür, yükselmiştir, azalmıştır...) paragrafın diğer yüklemleri de öyle olmalı.
  //   * Not geneli: yüklemlerin çoğunluğu "-mıştır" ise (ayar: yuklemCogunlukOrani).
  // "-dı, -mış, -mıştı" anlam değiştirmeden "-mıştır"a çevrilir (hata); "-maktadır, -yor"
  // şimdiki zamanı anlatabildiği için yalnızca işaretlenir (kontrol).
  function uyumsuzYuklemler(paragraflar) {
    var adaylar = [];
    paragraflar.forEach(function (p, pi) {
      var metin = typeof p === 'string' ? p : p.metin;
      if (!metin || p.tablo) return;
      // Cümle sonu: sözcük + (kapanış tırnak/parantez) + . ! ? ve ardından boşluk ya da paragraf sonu
      var r = /(\p{L}+)["”’')\]]*[.!?…](?=\s|$)/gu;
      var m;
      while ((m = r.exec(metin)) !== null) {
        var t = yuklemTuru(m[1]);
        if (t) adaylar.push({ paragraf: pi, bas: m.index, son: m.index + m[1].length, sozcuk: m[1], tur: t });
      }
    });
    var mistirMi = function (a) { return a.tur.tur === 'mistir'; };
    var toplam = adaylar.length;
    var mistirSayisi = adaylar.filter(mistirMi).length;
    var oran = AYAR.yuklemCogunlukOrani == null ? 0.5 : AYAR.yuklemCogunlukOrani;
    var enAz = AYAR.yuklemEnAzSayi == null ? 3 : AYAR.yuklemEnAzSayi;
    var belgeGeneli = toplam >= enAz && mistirSayisi / toplam > oran;

    var paragrafta = {};
    adaylar.forEach(function (a) { (paragrafta[a.paragraf] = paragrafta[a.paragraf] || []).push(a); });
    var sonuc = [];
    Object.keys(paragrafta).forEach(function (pi) {
      var liste = paragrafta[pi];
      var pm = liste.filter(mistirMi).length;
      var paragrafUyumu = liste.length >= 2 && pm >= 1 && pm * 2 >= liste.length;
      if (!paragrafUyumu && !belgeGeneli) return;
      liste.filter(function (a) { return !mistirMi(a); }).forEach(function (a) {
        var oneri = a.tur.oneri ? a.tur.oneri(a.sozcuk) : null;
        sonuc.push({
          paragraf: a.paragraf, bas: a.bas, son: a.son, oneri: oneri, tur: a.tur.tur,
          aciklama: (paragrafUyumu
            ? 'Bu paragraftaki ' + liste.length + ' yüklemin ' + pm + ' tanesi "-mıştır" biçiminde'
            : 'Notta ' + toplam + ' fiil yüklemin ' + mistirSayisi + ' tanesi "-mıştır" biçiminde') +
            '; bu yüklem "' + a.tur.ad + '" biçiminde.' + (oneri ? '' : ' Otomatik öneri üretilemedi, elle düzeltin.')
        });
      });
    });
    return sonuc;
  }
  var SIMDIKI = ['maktadir', 'yor'];

  var yuklemKurali = D.belgeKurali({
    id: 'yuklem-tutarliligi',
    kategori: 'Birim',
    seviye: 'hata',
    aciklama: 'Paragraftaki (ya da notun genelindeki) yüklemlerin çoğu "-mıştır" biçimindeyse (görülmüştür, yükselmiştir, azalmıştır) "-dı, -mış, -mıştı" ile biten yüklemler de "-mıştır" yapılır.',
    ornek: 'arttı → artmıştır, yükselmiş → yükselmiştir',
    belge: function (paragraflar) {
      return uyumsuzYuklemler(paragraflar).filter(function (b) { return SIMDIKI.indexOf(b.tur) < 0; });
    }
  });
  var yuklemZamanKurali = D.belgeKurali({
    id: 'yuklem-tutarliligi-zaman',
    kategori: 'Birim',
    seviye: 'kontrol',
    aciklama: 'Yüklemlerin çoğu "-mıştır" biçimindeyken "-maktadır, -yor" ile biten yüklem. Şimdiki durumu anlatıyorsa doğru olabilir; bakıp karar verin.',
    ornek: 'görülmektedir → görülmüştür',
    belge: function (paragraflar) {
      return uyumsuzYuklemler(paragraflar).filter(function (b) { return SIMDIKI.indexOf(b.tur) >= 0; });
    }
  });

  var BIRIM = birimListesi.kurallar.concat([
    kural({
      id: 'gsyh',
      kategori: 'Birim',
      aciklama: '"GSYİH" yerine "GSYH" yazılır; ekler H\'nin "ha" okunuşuna göre kalın ünlüyle gelir.',
      ornek: "GSYİH'nin → GSYH'nın",
      desen: new RegExp('(?<![\\p{L}\\p{N}])GSY[İI]H(?:(' + KESME + ')(\\p{L}+))?(?![\\p{L}\\p{N}])'),
      oneri: function (m) { return 'GSYH' + (m[1] ? m[1] + kisaltmaEki('GSYH', m[2]) : ''); }
    }),
    kural({
      id: 'fed',
      kategori: 'Birim',
      aciklama: 'ABD Merkez Bankası "Fed" biçiminde yazılır (FED değil).',
      ornek: "FED'in → Fed'in",
      desen: /(?<![\p{L}\p{N}])FED(?![\p{L}\p{N}])/,
      kosul: function (m, p) {
        // Tamamı büyük harfle yazılmış başlıklarda (ABD FED KARARI) dokunulmaz.
        var harfler = p.replace(/[^\p{L}]/gu, '');
        return harfler !== harfler.toLocaleUpperCase('tr-TR');
      },
      oneri: 'Fed'
    }),
    kural({
      id: 'mevduat-cogul',
      kategori: 'Birim',
      aciklama: '"Mevduat" sözcüğü zaten çoğul anlamlıdır; "-lar" eki almaz.',
      ornek: 'mevduatlar → mevduat, mevduatlarda → mevduatta',
      desen: /(?<![\p{L}])([mM]evduat)(?:lar)(\p{L}*)/,
      // "mevduat" t ile bittiği için -da/-dan ekleri -ta/-tan olur.
      oneri: function (m) { return m[1] + m[2].replace(/^d/, 't'); }
    }),
    kural({
      id: 'gozlen-gorul',
      kategori: 'Birim',
      aciklama: 'Notlarda "gözlenmek" yerine "görülmek" tercih edilir.',
      ornek: 'gözlenmiştir → görülmüştür, gözlenmektedir → görülmektedir',
      desen: /(?<![\p{L}])([gG])özlen(\p{L}*)/,
      oneri: function (m) {
        // "görül" yuvarlak ünlüyle bittiği için ilk "e/a"ya kadar gelen i'ler ü olur:
        // gözlenmiştir → görülmüştür, gözlendiği → görüldüğü, gözlenmektedir → görülmektedir.
        var yuvarlak = true;
        var ek = m[2].replace(/[aeıi]/g, function (c) {
          if (c === 'a' || c === 'e') { yuvarlak = false; return c; }
          return yuvarlak ? 'ü' : c;
        });
        return m[1] + 'örül' + ek;
      }
    }),
    kural({
      id: 'yuzde-isareti',
      kategori: 'Birim',
      aciklama: 'Notlarda yüzde işareti yerine "yüzde" sözcüğü yazılır. (TDK\'ye göre işaret kullanılırsa sayıdan önce gelir: %25.)',
      ornek: "%25 → yüzde 25, 25% → yüzde 25",
      desen: /%[  ]?(\d+(?:[.,]\d+)*)|(?<![\d.,])(\d+(?:[.,]\d+)*)[  ]?%/,
      oneri: function (m) { return 'yüzde ' + (m[1] || m[2]); }
    })
  ]);
  if (AYAR.yuklemTutarliligi !== false) BIRIM.push(yuklemKurali, yuklemZamanKurali);

  // --- Sayı yazımı: sınıra kadar rakamla, üstü yazıyla -------------------
  var BIRLER = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
  var ONLAR = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];
  function sayiYazi(n) {
    var s = [];
    var bin = Math.floor(n / 1000), yuz = Math.floor((n % 1000) / 100), on = Math.floor((n % 100) / 10), bir = n % 10;
    if (bin) { if (bin > 1) s.push(sayiYazi(bin)); s.push('bin'); }
    if (yuz) { if (yuz > 1) s.push(BIRLER[yuz]); s.push('yüz'); }
    if (on) s.push(ONLAR[on]);
    if (bir) s.push(BIRLER[bir]);
    return s.join(' ');
  }
  var SAYI = AYAR.sayiYazimi || {};
  if (SAYI.etkin !== false) {
    // enBuyukYazi'ya kadar olan sayılar yazıyla, daha büyükleri rakamla.
    var esik = SAYI.enBuyukYazi == null ? 9 : SAYI.enBuyukYazi;
    var birimDeseni = (SAYI.birimler || ['ay', 'hafta', 'gün', 'yıl']).map(D.ifadeDeseni).join('|');
    var istisnalar = (SAYI.istisnalar || []).map(function (s) { return new RegExp('^' + D.ifadeDeseni(s.trim()), 'u'); });
    var istisnaMi = function (p, bas) {
      var kalan = p.slice(bas);
      return istisnalar.some(function (r) { return r.test(kalan); });
    };
    var BIRIM_ONU = '(?=\\s+(?:' + birimDeseni + '))';

    // Küçük sayılar yazıya: ilk 4 ay → ilk dört ay
    BIRIM.push(kural({
      id: 'sayi-yaziyla',
      kategori: 'Birim',
      aciklama: (esik + 1) + '\'dan küçük sayılar (süre ve sayım ifadelerinde) yazıyla yazılır.',
      ornek: 'ilk 4 ayda → ilk dört ayda',
      desen: new RegExp('(?<![\\p{L}\\p{N}.,])(\\d{1,3})' + BIRIM_ONU),
      kosul: function (m, p, paragraf) {
        if (paragraf && paragraf.tablo) return false; // tablolar denetlenmez
        var n = parseInt(m[1], 10);
        return n >= 1 && n <= esik && !istisnaMi(p, m.index);
      },
      oneri: function (m, p) {
        var yazi = sayiYazi(parseInt(m[1], 10));
        // Cümle başındaysa büyük harfle başlar.
        return /(^|[.!?]\s+)$/.test(p.slice(0, m.index)) ? buyukIlk(yazi) : yazi;
      }
    }));

    // Büyük sayılar rakamla: ilk on bir ay → ilk 11 ay
    var buyukler = [];
    for (var n = esik + 1; n <= 999; n++) buyukler.push({ yazi: sayiYazi(n), sayi: n });
    buyukler.sort(function (a, b) { return b.yazi.length - a.yazi.length; });
    var yaziToSayi = {};
    buyukler.forEach(function (k) { yaziToSayi[k.yazi] = k.sayi; });
    BIRIM.push(kural({
      id: 'sayi-rakamla',
      kategori: 'Birim',
      aciklama: (esik + 1) + ' ve daha büyük sayılar (süre ve sayım ifadelerinde) rakamla yazılır.',
      ornek: 'ilk on bir ay → ilk 11 ay',
      desen: new RegExp('(?<![\\p{L}])(' +
        buyukler.map(function (k) { return D.ifadeDeseni(k.yazi); }).join('|') + ')' + BIRIM_ONU),
      kosul: function (m, p, paragraf) { return !(paragraf && paragraf.tablo) && !istisnaMi(p, m.index); },
      oneri: function (m) {
        return String(yaziToSayi[m[1].toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ')]);
      }
    }));
  }

  // --- Baz puan -----------------------------------------------------------
  // "puan" kalın ünlülü ve ünsüzle biten bir sözcük: bp'nin → baz puanın, bp'ye → baz puana
  function puanEki(ek) {
    var e = ek.toLocaleLowerCase('tr-TR');
    if (/^n[ıiuü]n/.test(e)) e = e.slice(1);               // nin → ın
    else if (/^y[aeıiuü]/.test(e)) e = e.slice(1);          // ye/yi → e/i
    e = e.replace(/^t/, 'd');                               // te/ten → da/dan
    return e.replace(/[eiüö]/g, function (c) { return { e: 'a', i: 'ı', ü: 'ı', ö: 'a' }[c]; })
      .replace(/u/g, 'ı');
  }
  if (AYAR.bazPuan !== false) {
    BIRIM.push(kural({
      id: 'baz-puan',
      kategori: 'Birim',
      aciklama: '"bp" kısaltması kullanılmaz; "baz puan" yazılır. (Büyük harfli "BP" şirket adı olabileceği için denetlenmez.)',
      ornek: "50 bp → 50 baz puan, 25 bp'lik → 25 baz puanlık",
      desen: new RegExp('(?<![\\p{L}])([bB]ps?)(?:' + KESME + '(\\p{L}+))?(?![\\p{L}\\p{N}])'),
      oneri: function (m, p) {
        var bitisik = m.index > 0 && /\d/.test(p.charAt(m.index - 1)); // 25bp → 25 baz puan
        return (bitisik ? ' ' : '') + 'baz puan' + (m[2] ? puanEki(m[2]) : '');
      }
    }));
  }

  var KURALLAR = [].concat(TDK_SOZCUK, TDK_KURAL, BICIM, BIRIM);
  var KURAL_SURUMU = '2026-12-10';

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { KURALLAR: KURALLAR, KURAL_SURUMU: KURAL_SURUMU, AYAR: AYAR, KURAL_HATALARI: birimListesi.hatalar };
  } else {
    kok.KURALLAR = KURALLAR;
    kok.KURAL_SURUMU = KURAL_SURUMU;
    kok.BIRIM_AYAR = AYAR;
    kok.KURAL_HATALARI = birimListesi.hatalar;
  }
})(typeof window !== 'undefined' ? window : this);
