/*
 * Onaylanan kural önerisini birim-kurallari.js dosyasına işler.
 * .github/workflows/kural-onay.yml tarafından çalıştırılır.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ONAY_ETIKETI = 'onaylandı';
const BOLUM_BASLIGI = '# --- Siteden eklenenler ---';
const LISTE_BASI = 'var BIRIM_KURALLARI = `';
const LISTE_SONU = '\n`;';

// Satırın "yanlış yazım" kısmı (motor.js'teki birimListesiOku ile aynı kurallar).
function anahtar(satir) {
  let s = satir.trim();
  if (!s || s.startsWith('#')) return null;
  if (s.startsWith('?')) s = s.slice(1).trim();
  const d = s.indexOf('#');
  if (d >= 0) s = s.slice(0, d).trim();
  const p = s.split('=>');
  if (p.length !== 2) return null;
  let y = p[0].trim().replace(/\s+/g, ' ');
  if (y.endsWith('*')) y = y.slice(0, -1).trim();
  return y.toLocaleLowerCase('tr-TR');
}

module.exports = async ({ github, context, core, exec }) => {
  const { owner, repo } = context.repo;
  const kayit = context.payload.issue;
  const no = kayit.number;
  const yorum = (body) => github.rest.issues.createComment({ owner, repo, issue_number: no, body });
  const vazgec = async (mesaj) => {
    await yorum('⚠️ ' + mesaj + '\n\nDüzeltip yeniden onaylamak için **' + ONAY_ETIKETI + '** etiketini kaldırıp tekrar ekleyin.');
    await github.rest.issues.removeLabel({ owner, repo, issue_number: no, name: ONAY_ETIKETI }).catch(() => {});
    core.setFailed(mesaj);
  };

  // Yalnızca depoya yazma yetkisi olanların onayı geçerlidir.
  const onaylayan = context.payload.sender.login;
  const yetki = await github.rest.repos.getCollaboratorPermissionLevel({ owner, repo, username: onaylayan })
    .then((r) => r.data.permission, () => 'none');
  if (!['admin', 'maintain', 'write'].includes(yetki)) {
    return vazgec('@' + onaylayan + ' kullanıcısının onay yetkisi yok.');
  }

  const govde = (kayit.body || '').replace(/\r\n/g, '\n');

  // Kod içindeki kurallar otomatik değiştirilemez: kayıt açık kalır, elle düzenlenir.
  if (/```kural-kod\n/.test(govde)) {
    await yorum('📝 Onaylandı. Bu kural kod içinde (`tdkkuralları.js`) tanımlı olduğu için otomatik uygulanamaz; ' +
      'kayıt, kural elle düzenlenene kadar açık kalacak.');
    await github.rest.issues.addLabels({ owner, repo, issue_number: no, labels: ['elle-düzenlenecek'] }).catch(() => {});
    return;
  }

  const m = govde.match(/```kural\nislem: (ekle|cikar|degistir)\n(?:eski: ([^\n]*)\n)?satir: ([^\n]*)\n```/);
  if (!m) return vazgec('Bu kayıtta okunabilir bir kural önerisi bulunamadı.');
  const islem = m[1];
  const eski = (m[2] || '').trim();
  const satir = m[3].trim();
  const gecersiz = (s) => !s || s.length > 400 || /[`\\\r\n]|\$\{/.test(s) || !anahtar(s);
  if (gecersiz(satir)) return vazgec('Önerilen satır geçersiz: `' + satir.replace(/`/g, "'") + '`');
  if (islem === 'degistir' && gecersiz(eski)) return vazgec('Düzeltilecek eski satır okunamadı.');

  const dosya = path.join(process.env.GITHUB_WORKSPACE, 'birim-kurallari.js');
  const icerik = fs.readFileSync(dosya, 'utf8');
  const bas = icerik.indexOf(LISTE_BASI);
  const son = bas < 0 ? -1 : icerik.indexOf(LISTE_SONU, bas);
  if (bas < 0 || son < 0) return vazgec('birim-kurallari.js içinde kural listesi bulunamadı.');
  const listeBas = bas + LISTE_BASI.length;
  const satirlar = icerik.slice(listeBas, son).split('\n');
  const yeniAnahtar = anahtar(satir);
  let ozet;

  if (islem === 'ekle') {
    const var_ = satirlar.find((l) => anahtar(l) === yeniAnahtar);
    if (var_) return vazgec('Listede bu yazım için zaten bir kural var: `' + var_.trim() + '`');
    if (!satirlar.some((l) => l.trim() === BOLUM_BASLIGI)) satirlar.push('', BOLUM_BASLIGI);
    satirlar.push(satir);
    ozet = 'Kural eklendi';
  } else if (islem === 'degistir') {
    const eskiAnahtar = anahtar(eski);
    const i = satirlar.findIndex((l) => anahtar(l) === eskiAnahtar);
    if (i < 0) return vazgec('Düzeltilecek kural listede bulunamadı; değişmiş ya da çıkarılmış olabilir.');
    const cakisan = satirlar.find((l, j) => j !== i && anahtar(l) === yeniAnahtar);
    if (cakisan) return vazgec('Yeni hâli listedeki başka bir kuralla çakışıyor: `' + cakisan.trim() + '`');
    ozet = 'Kural düzeltildi';
    satirlar[i] = satir;
  } else {
    const i = satirlar.findIndex((l) => anahtar(l) === yeniAnahtar);
    if (i < 0) return vazgec('Bu kural listede bulunamadı; daha önce çıkarılmış olabilir.');
    satirlar.splice(i, 1);
    ozet = 'Kural çıkarıldı';
  }

  const yeniListe = satirlar.join('\n');
  const yeniIcerik = icerik.slice(0, listeBas) + yeniListe + icerik.slice(son);

  // Kaydetmeden önce: dosya hâlâ geçerli JavaScript mi, yeni satır anlaşılıyor mu?
  try { new vm.Script(yeniIcerik); } catch (e) { return vazgec('Değişiklik dosyayı bozuyor: ' + e.message); }
  const D = require(path.join(process.env.GITHUB_WORKSPACE, 'motor.js'));
  const eskiHata = D.birimListesiOku(icerik.slice(listeBas, son)).hatalar.length;
  const yeni = D.birimListesiOku(yeniListe);
  if (yeni.hatalar.length > eskiHata) return vazgec('Satır anlaşılamadı: ' + yeni.hatalar.join(' · '));

  fs.writeFileSync(dosya, yeniIcerik, 'utf8');
  await exec.exec('git', ['config', 'user.name', 'github-actions[bot]']);
  await exec.exec('git', ['config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com']);
  await exec.exec('git', ['add', 'birim-kurallari.js']);
  await exec.exec('git', ['commit', '-m', ozet + ': ' + satir.split('#')[0].trim() + ' (#' + no + ', onaylayan: ' + onaylayan + ')']);
  await exec.exec('git', ['push']);

  await yorum('✅ ' + ozet + ':\n\n```\n' + (islem === 'degistir' ? '- ' + eski + '\n+ ' : '') + satir + '\n```\n\nSite birkaç dakika içinde güncellenir.');
  await github.rest.issues.update({ owner, repo, issue_number: no, state: 'closed', state_reason: 'completed' });
};
