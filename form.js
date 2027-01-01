'use strict';
/* ໜ້າຂອງລູກຄ້າ, ລິ້ງດຽວຕໍ່ຮ້ານ: form.html?s=<ລະຫັດຂອງຮ້ານ>. ມີສອງເມນູ: ແບບຟອມລົງທະບຽນສັດ (ໄຟລ໌ນີ້, ບໍ່ຕ້ອງ login) ແລະ #history ເບິ່ງປະຫວັດ (pet.js).
   ຊື່ຊ່ອງຕ້ອງກົງກັບ send_intake ໃນ 013_intake_forms.sql */
{
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* ແຍກຈາກ login ຂອງຮ້ານ ທີ່ອາດເປີດຢູ່ໃນ browser ດຽວກັນ */
const sb = window.supabase.createClient(window.APP_CONFIG.url, window.APP_CONFIG.key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'intake' } });
const code = new URLSearchParams(location.search).get('s') || '';
const SPECIES = ['ໝາ', 'ແມວ', 'ງົວ', 'ຄວາຍ', 'ໝູ', 'ແບ້', 'ໄກ່', 'ເປັດ', 'ກະຕ່າຍ', 'ນົກ'], OTHER = 'ອື່ນໆ';
const SIGNS = ['ຮາກ', 'ຖ່າຍເຫຼວ', 'ຖ່າຍມີເລືອດ', 'ໄຂ້ / ຕົວຮ້ອນ', 'ຊຶມ / ນອນຫຼາຍ', 'ໄອ / ຈາມ', 'ນ້ຳມູກ', 'ຫາຍໃຈຍາກ', 'ຄັນ / ຂົນຫຼົ່ນ', 'ມີບາດແຜ', 'ຂາເຈັບ / ຍ່າງບໍ່ປົກກະຕິ', 'ຍ່ຽວຜິດປົກກະຕິ', 'ຊັກ'];
let shop = null, key = crypto.randomUUID();

const icon = n => `<svg class="ic" viewBox="${window.ICONS[n][0]}" aria-hidden="true"><path d="${window.ICONS[n][1]}"/></svg>`;
const star = on => on ? ' <i class="must" aria-hidden="true">*</i>' : '';
const field = (name, label, attr = '', cls = '') => `<label class="${cls}"><span>${label}${star(/required/.test(attr))}</span><input name="${name}" ${attr}></label>`;
const area = (name, label, max, attr = '') => `<label class="full"><span>${label}${star(/required/.test(attr))}</span><textarea name="${name}" rows="2" maxlength="${max}" ${attr}></textarea></label>`;
const options = (list, first) => `<option value="">${first}</option>` + list.map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');
const chips = (type, name, label, list, need) => `<fieldset class="full chips"><legend>${label}${star(need)}</legend>${list.map(x => { const [v, t] = Array.isArray(x) ? x : [x, x]; return `<label><input type="${type}" name="${name}" value="${esc(v)}"${need ? ' required' : ''}><span>${esc(t)}</span></label>`; }).join('')}</fieldset>`;
const more = (name, label, on, attr) => `<div class="full" data-when="${on}" hidden>${field(name, label, attr)}</div>`;
const part = (n, ic, title, html) => `<section class="block"><h2><i>${icon(ic)}</i><span><small>ພາກທີ ${n}</small>${title}</span></h2><div class="grid">${html}</div></section>`;
const call = () => shop?.phone ? `<a href="tel:${esc(shop.phone.replace(/[^\d+]/g, ''))}">${esc(shop.phone)}</a>` : '';

function page() {
  const kinds = [...(shop.animals.length ? shop.animals : SPECIES), OTHER];
  return `<h1>ແບບຟອມລົງທະບຽນສັດ</h1><p class="hint">ຕື່ມກ່ອນພົບໝໍ ເພື່ອໃຫ້ກວດໄດ້ໄວຂຶ້ນ. ຊ່ອງທີ່ມີ <i class="must">*</i> ຕ້ອງຕື່ມ, ຊ່ອງອື່ນຖ້າບໍ່ຮູ້ໃຫ້ຂ້າມໄດ້.</p>
    <div class="urgent"><i>${icon('triangle-exclamation')}</i><p>ຖ້າສັດຫາຍໃຈຍາກ, ຊັກ ຫຼື ເລືອດອອກຫຼາຍ ຢ່າລໍຕື່ມຟອມ: ໃຫ້${call() ? `ໂທຫາຮ້ານ ${call()}` : 'ຕິດຕໍ່ຮ້ານ'} ຫຼື ພາມາທັນທີ.</p></div>
    <form novalidate>
    ${part(1, 'user', 'ເຈົ້າຂອງສັດ', field('owner_name', 'ຊື່ ແລະ ນາມສະກຸນ', 'required maxlength="200" autocomplete="name"') + field('phone', 'ເບີໂທລະສັບ', 'required type="tel" maxlength="40" autocomplete="tel" placeholder="020 ..."') +
      `<label><span>ແຂວງ${star(1)}</span><select name="province" required>${options(shop.provinces, '-- ເລືອກແຂວງ --')}</select></label><label><span>ເມືອງ${star(1)}</span><select name="district_id" required>${options([], '-- ເລືອກແຂວງກ່ອນ --')}</select></label>` + field('village', 'ບ້ານ', 'required maxlength="200"'))}
    ${part(2, 'paw', 'ສັດຂອງທ່ານ', field('name', 'ຊື່ສັດ', 'required maxlength="120" placeholder="ຊື່ ຫຼື ເລກໝາຍຫູ"', 'full') + chips('radio', 'species', 'ຊະນິດສັດ', kinds, 1) + more('species_other', 'ແມ່ນສັດຫຍັງ?', 'species=' + OTHER, 'required maxlength="120"') +
      field('breed', 'ສາຍພັນ', 'maxlength="120" placeholder="ເຊັ່ນ ປອມ, ພັນພື້ນເມືອງ"') + field('color', 'ສີ', 'maxlength="120"') +
      `<div class="pair">${field('age_y', 'ອາຍຸ (ປີ)', 'type="number" inputmode="numeric" min="0" max="150"')}${field('age_m', 'ເດືອນ', 'type="number" inputmode="numeric" min="0" max="11"')}</div>` +
      chips('radio', 'sex', 'ເພດ', [['male', 'ຜູ້'], ['female', 'ແມ່'], ['', 'ບໍ່ຮູ້']]) + chips('radio', 'neutered', 'ເຮັດໝັນແລ້ວບໍ?', [['yes', 'ເຮັດແລ້ວ'], ['no', 'ຍັງ'], ['', 'ບໍ່ຮູ້']]))}
    ${part(3, 'stethoscope', 'ອາການຄັ້ງນີ້', area('symptoms', 'ພາມາຍ້ອນຫຍັງ? ມີອາການແນວໃດ?', 900, 'required placeholder="ເຊັ່ນ ຮາກ 3 ຄັ້ງແຕ່ມື້ວານ, ບໍ່ກິນເຂົ້າ"') + field('duration', 'ເປັນມາແລ້ວດົນປານໃດ?', 'maxlength="200" placeholder="ເຊັ່ນ 2 ມື້"', 'full') +
      chips('checkbox', 'signs', 'ມີອາການເຫຼົ່ານີ້ບໍ? (ເລືອກໄດ້ຫຼາຍອັນ)', SIGNS) + chips('radio', 'appetite', 'ການກິນອາຫານ', ['ປົກກະຕິ', 'ກິນໜ້ອຍລົງ', 'ບໍ່ກິນເລີຍ']) + chips('radio', 'water', 'ການກິນນ້ຳ', ['ປົກກະຕິ', 'ກິນຫຼາຍກວ່າເກົ່າ', 'ກິນໜ້ອຍລົງ', 'ບໍ່ກິນເລີຍ']))}
    ${part(4, 'notes-medical', 'ປະຫວັດສຸຂະພາບ', chips('radio', 'allergic', 'ເຄີຍແພ້ຢາບໍ?', ['ບໍ່ເຄີຍ', 'ເຄີຍ', 'ບໍ່ຮູ້'], 1) + more('allergies', 'ແພ້ຢາຫຍັງ? ມີອາການແນວໃດ?', 'allergic=ເຄີຍ', 'required maxlength="500"') +
      area('current_meds', 'ຢາທີ່ກຳລັງໃຊ້ຢູ່ ຫຼື ໃຫ້ກ່ອນມາ', 1000, 'placeholder="ຊື່ຢາ, ໃຫ້ເທົ່າໃດ, ໃຫ້ຫຼ້າສຸດເມື່ອໃດ"') + area('history', 'ພະຍາດທີ່ເຄີຍເປັນ ຫຼື ເຄີຍຜ່າຕັດ', 1500) +
      chips('radio', 'vaccinated', 'ເຄີຍສັກວັກຊີນບໍ?', ['ເຄີຍ', 'ບໍ່ເຄີຍ', 'ບໍ່ຮູ້']) + more('vaccine', 'ວັກຊີນຫຍັງ? ຫຼ້າສຸດເມື່ອໃດ?', 'vaccinated=ເຄີຍ', 'maxlength="100"') +
      chips('radio', 'dewormed', 'ເຄີຍຖ່າຍພະຍາດບໍ?', ['ເຄີຍ', 'ບໍ່ເຄີຍ', 'ບໍ່ຮູ້']) + more('deworm', 'ຫຼ້າສຸດເມື່ອໃດ?', 'dewormed=ເຄີຍ', 'maxlength="100"') +
      field('food', 'ກິນອາຫານຫຍັງເປັນປະຈຳ?', 'maxlength="120" placeholder="ເຊັ່ນ ອາຫານເມັດ, ເຂົ້າ"') + field('contact', 'ມີສັດໂຕອື່ນຢູ່ນຳກັນ ຫຼື ປ່ວຍຄືກັນບໍ?', 'maxlength="120"'))}
    <div class="err" role="alert" hidden></div><button class="main">ສົ່ງໃຫ້ຮ້ານ</button><p class="hint">ຂໍ້ມູນນີ້ສົ່ງໃຫ້ ${esc(shop.name)} ເພື່ອໃຊ້ໃນການປິ່ນປົວສັດຂອງທ່ານ.</p></form>`;
}
const whens = form => form.querySelectorAll('[data-when]').forEach(box => {
  const [name, v] = box.dataset.when.split('='), on = form.elements[name].value === v;
  box.hidden = !on; box.querySelector('input').disabled = !on;
});
const districts = form => { const f = form.elements; f.district_id.innerHTML = options(shop.districts.filter(d => String(d.province_id) === f.province.value), f.province.value ? '-- ເລືອກເມືອງ --' : '-- ເລືອກແຂວງກ່ອນ --'); };
/* keep: ຂໍ້ມູນເຈົ້າຂອງຈາກຟອມກ່ອນ ເມື່ອຕື່ມໃຫ້ສັດອີກໂຕ */
function open(keep) {
  $('form').innerHTML = page(); const form = $('form').querySelector('form'), f = form.elements;
  if (keep) { ['owner_name', 'phone', 'village', 'province'].forEach(k => { f[k].value = keep[k]; }); districts(form); f.district_id.value = keep.district_id; }
  whens(form);
}
function read(form) {
  const fd = new FormData(form), d = Object.fromEntries(fd), ever = (did, when) => did === 'ເຄີຍ' && when?.trim() ? `ເຄີຍ (${when.trim()})` : did || '';
  if (d.species === OTHER) d.species = d.species_other;
  d.signs = fd.getAll('signs').join(', ');
  d.allergies = d.allergic === 'ເຄີຍ' ? d.allergies : d.allergic === 'ບໍ່ເຄີຍ' ? 'ບໍ່ມີ' : ''; // ບໍ່ຮູ້: ປະຫວ່າງ, ໃຫ້ໝໍຖາມຄືນ
  d.vaccine = ever(d.vaccinated, d.vaccine); d.deworm = ever(d.dewormed, d.deworm);
  return d;
}
function wrong(form) {
  form.querySelectorAll('.bad').forEach(x => x.classList.remove('bad'));
  const bad = [...form.elements].filter(x => x.name && !x.disabled && (!x.checkValidity() || (x.required && x.type !== 'radio' && !x.value.trim())));
  if (form.elements.phone.value.replace(/\D/g, '').length < 7 && !bad.includes(form.elements.phone)) bad.push(form.elements.phone);
  bad.forEach(x => (x.closest('fieldset') || x.closest('label')).classList.add('bad'));
  const first = [...form.elements].find(x => bad.includes(x));
  if (first) { first.focus({ preventScroll: true }); (first.closest('fieldset') || first.closest('label')).scrollIntoView({ block: 'center' }); }
  return bad.length > 0;
}
document.addEventListener('change', e => {
  const form = e.target.form; if (!form) return; // ເຫດການຈາກ #history ບໍ່ມີ form
  if (e.target.name === 'province') districts(form);
  whens(form); (e.target.closest('fieldset') || e.target.closest('label'))?.classList.remove('bad');
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target, box = form.querySelector('.err'), go = form.querySelector('button.main'); if (go.disabled) return;
  box.hidden = true;
  if (wrong(form)) { box.textContent = 'ຍັງຕື່ມບໍ່ຄົບ ຫຼື ບໍ່ຖືກຕ້ອງ. ກະລຸນາກວດຊ່ອງສີແດງ.'; box.hidden = false; return; }
  go.disabled = true; go.textContent = 'ກຳລັງສົ່ງ...';
  try {
    const d = read(form), { error } = await sb.rpc('send_intake', { p_code: code, p_key: key, p: d }); if (error) throw error;
    key = crypto.randomUUID();
    $('form').innerHTML = `<div class="sent" role="status"><i>${icon('circle-check')}</i><h1>ສົ່ງສຳເລັດແລ້ວ</h1><p>${esc(shop.name)} ໄດ້ຮັບປະຫວັດຂອງ <b>${esc(d.name)}</b> ແລ້ວ. ເມື່ອຮອດຮ້ານ ໃຫ້ບອກຊື່ ຫຼື ເບີໂທຂອງທ່ານ.</p>${call() ? `<p>ຕິດຕໍ່ຮ້ານ: ${call()}</p>` : ''}<button type="button" id="again">ຕື່ມໃຫ້ສັດອີກໂຕ</button></div>`;
    $('again').onclick = () => { open(d); scrollTo(0, 0); }; scrollTo(0, 0);
  } catch (x) {
    box.textContent = /fetch|network/i.test(x.message) ? 'ສົ່ງບໍ່ໄດ້. ກະລຸນາກວດອິນເຕີເນັດ ແລ້ວກົດສົ່ງອີກ, ຂໍ້ມູນທີ່ຕື່ມຍັງຢູ່.' : x.message; box.hidden = false;
    go.disabled = false; go.textContent = 'ສົ່ງໃຫ້ຮ້ານ';
  }
});
/* ສອງເມນູຢູ່ໃນໜ້າດຽວ: ສະຫຼັບໄປມາແລ້ວ ສິ່ງທີ່ຕື່ມໄວ້ຍັງຢູ່ */
const MENUS = [['form', 'file-medical', 'ແບບຟອມລົງທະບຽນສັດ', 'ຕື່ມຂໍ້ມູນກ່ອນພົບໝໍ', '#register'], ['history', 'paw', 'ການກວດປະຫວັດສັດລ້ຽງຂອງທ່ານ', 'ເບິ່ງການປິ່ນປົວ, ວັກຊີນ ແລະ ວັນນັດ', '#history']];
let started = false;
function menu() {
  const on = location.hash === '#history' ? 'history' : 'form';
  MENUS.forEach(([id]) => { $(id).hidden = id !== on; $('to-' + id).setAttribute('aria-current', id === on ? 'page' : 'false'); });
  document.body.dataset.menu = on;
  document.title = MENUS.find(m => m[0] === on)[2] + ' · ' + shop.name;
  if (on === 'history' && !started) { started = true; window.petHistory($('history'), { sb, code, shop }); }
}
(async () => {
  const say = (title, text) => { $('main').innerHTML = `<div class="sent"><h1>${title}</h1><p>${text}</p></div>`; };
  try {
    const { data, error } = await sb.rpc('intake_form', { p_code: code }); if (error) throw error;
    if (!data) return say('ລິ້ງນີ້ໃຊ້ບໍ່ໄດ້', 'ລິ້ງອາດຖືກປິດ ຫຼື ປ່ຽນແລ້ວ. ກະລຸນາຂໍລິ້ງໃໝ່ຈາກຮ້ານ.');
    shop = data;
    $('top').innerHTML = `<div class="hail"><i>${icon('staff-snake')}</i><div><b>${esc(shop.name)}</b><p>ລົງທະບຽນສັດກ່ອນມາຮ້ານ ແລະ ເບິ່ງປະຫວັດການປິ່ນປົວໄດ້ທີ່ນີ້.</p></div></div>${call().replace('">', `">${icon('phone')}`)}`;
    $('main').innerHTML = `<nav class="menus" aria-label="ເມນູ">${MENUS.map(([id, ic, name, about, to]) => `<a id="to-${id}" href="${to}"><i>${icon(ic)}</i><span><b>${name}</b><small>${about}</small></span></a>`).join('')}</nav><div id="form"></div><div id="history" hidden></div>
      <p class="credit">ຮູບ: <a href="https://www.flickr.com/photos/38435269@N07/9087682406" target="_blank" rel="noopener">Pantouf, sarahcstanley</a> (<a href="https://creativecommons.org/licenses/by/2.0/" target="_blank" rel="noopener">CC BY 2.0</a>), ດັດແປງ</p>`;
    open(); menu(); addEventListener('hashchange', () => { menu(); scrollTo(0, 0); });
  } catch { say('ໂຫຼດແບບຟອມບໍ່ໄດ້', 'ກະລຸນາກວດອິນເຕີເນັດ ແລ້ວໂຫຼດໜ້ານີ້ຄືນໃໝ່.'); }
})();
}
