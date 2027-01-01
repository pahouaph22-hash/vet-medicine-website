'use strict';
/* ໜ້າຂອງລູກຄ້າ: ເບິ່ງປະຫວັດສັດຂອງຕົນ. ລິ້ງ: pet.html#<ລະຫັດຂອງເຈົ້າຂອງສັດ>. ບໍ່ຕ້ອງ login, ອ່ານຢ່າງດຽວ.
   ຕ້ອງໃສ່ຊື່ເຈົ້າຂອງ ແລະ ລະຫັດສັດກ່ອນ. ຖານຂໍ້ມູນເປັນຜູ້ກວດ: ເບິ່ງ pet_login ໃນ 018_owner_login.sql */
{
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* ແຍກຈາກ login ຂອງຮ້ານ ທີ່ອາດເປີດຢູ່ໃນ browser ດຽວກັນ */
const sb = window.supabase.createClient(window.APP_CONFIG.url, window.APP_CONFIG.key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'pet' } });
const icon = n => `<svg class="ic" viewBox="${window.ICONS[n][0]}" aria-hidden="true"><path d="${window.ICONS[n][1]}"/></svg>`;
const { shotName } = window.VACCINES;
const SEX = { male: 'ຜູ້', female: 'ແມ່' }, NEUTER = { yes: 'ຕອນແລ້ວ', no: 'ຍັງບໍ່ຕອນ' }, PREVENT = { vaccine: 'ວັກຊີນ', deworm: 'ຖ່າຍພະຍາດ' }, DEAD = ['ເສຍຊີວິດ', 'ສັດຕາຍ'];
const TONE = { 'ຫາຍດີ': 'good', 'ດີຂຶ້ນ': 'good', 'ຍັງຢູ່ໃນການຮັກສາ': 'warm' };
const NO_ALLERGY = /^(ບໍ່ມີ|ບໍ່ແພ້|ບໍ່|none|no|-)\.?$/i;
let data = null, now = 0, tab = '';

const day = d => d.split('-').reverse().join('/');
const dayOf = t => day(new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Vientiane', dateStyle: 'short' }).format(new Date(t)));
const daysTo = d => Math.round((Date.parse(d) - Date.parse(data.today)) / 864e5);
const call = () => data.phone ? `<a class="call" href="tel:${esc(data.phone.replace(/[^\d+]/g, ''))}">${esc(data.phone)}</a>` : '';
function age(p) {
  if (!p.birth_date) return '';
  const [y, m, d] = p.birth_date.split('-'), [Y, M, D] = data.today.split('-'), n = Math.max(0, (Y - y) * 12 + (M - m) - (+D < +d ? 1 : 0));
  return (p.birth_estimated ? 'ປະມານ ' : '') + ([n >= 12 && Math.floor(n / 12) + ' ປີ', n % 12 && n % 12 + ' ເດືອນ'].filter(Boolean).join(' ') || 'ບໍ່ຮອດ 1 ເດືອນ');
}
const facts = rows => `<dl class="facts">${rows.filter(r => r[1]).map(r => `<div><dt>${r[0]}</dt><dd>${esc(r[1])}</dd></div>`).join('')}</dl>`;
const says = rows => rows.filter(r => r[1]).map(r => `<div class="say"><b>${r[0]}</b><p>${esc(r[1])}</p></div>`).join('');

/* ນັດ: ນັບສະເພາະການກວດຄັ້ງຫຼ້າສຸດ ແລະ ເຂັມຫຼ້າສຸດຂອງແຕ່ລະວັກຊີນ, ຄືກັບ dues ໃນ app.js */
function dues(p) {
  const last = p.visits[0], seen = new Set(), out = [];
  if (DEAD.includes(last?.status)) return out;
  if (last?.next_visit) out.push({ date: last.next_visit, what: 'ກວດຄືນ' });
  p.shots.forEach(v => { const k = v.kind + shotName(v).toLowerCase(); if (!seen.has(k) && v.next_on) out.push({ date: v.next_on, what: shotName(v).startsWith(PREVENT[v.kind]) ? shotName(v) : `${PREVENT[v.kind]}: ${shotName(v)}` }); seen.add(k); });
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
function dueLine(d) {
  const n = daysTo(d.date);
  return `<li class="${n < 0 ? 'late' : n <= 7 ? 'soon' : ''}"><b>${day(d.date)}</b><span>${esc(d.what)}</span><small>${n < 0 ? `ກາຍນັດ ${-n} ມື້` : n === 0 ? 'ມື້ນີ້' : `ອີກ ${n} ມື້`}</small></li>`;
}
function med(m) {
  const how = [[m.dose, m.route].filter(Boolean).join(' · '), m.times, m.from || m.to ? [m.from && 'ຕັ້ງແຕ່ ' + day(m.from), m.to && 'ຫາ ' + day(m.to)].filter(Boolean).join(' ') : ''].filter(Boolean);
  return `<li><div><b>${esc(m.name)}</b><small>${esc(`${m.qty} ${m.unit}`.trim())}</small></div>${how.map(x => `<p>${esc(x)}</p>`).join('')}${m.advice ? `<p class="advice">${esc(m.advice)}</p>` : ''}</li>`;
}
const visit = (b, i) => `<details class="item"${i ? '' : ' open'}><summary><span><small>${dayOf(b.at)}</small><b>${esc(b.diagnosis || b.symptoms.split('\n')[0] || 'ກວດສຸຂະພາບ')}</b></span><i class="state ${TONE[b.status] || ''}">${esc(b.status)}</i></summary>
  <div class="inside">${facts([['ນ້ຳໜັກ', b.weight !== null && `${b.weight} kg`], ['ອຸນຫະພູມ', b.temp !== null && `${b.temp} °C`]])}${says([['ອາການ', b.symptoms], ['ການວິນິດໄສ', b.diagnosis], ['ວິທີປິ່ນປົວ', b.treatment], ['ຜົນການປິ່ນປົວ', b.result]])}
  ${b.meds.length ? `<div class="say"><b>ຢາທີ່ໄດ້ຮັບ</b><ul class="meds">${b.meds.map(med).join('')}</ul></div>` : ''}${says([['ການດູແລຢູ່ເຮືອນ', b.home_care], ['ນັດກວດຄັ້ງຕໍ່ໄປ', b.next_visit && day(b.next_visit)], ['ສັດຕະວະແພດ', b.vet]])}</div></details>`;
const shot = v => `<div class="item shot"><i class="dot">${icon(v.kind === 'vaccine' ? 'syringe' : 'pills')}</i><div><small>${day(v.given_on)} · ${PREVENT[v.kind]}</small><b>${esc(shotName(v))}</b>${v.next_on ? `<p>ຄັ້ງຕໍ່ໄປ: ${day(v.next_on)}</p>` : ''}${v.vet || v.lot_no ? `<small>${esc([v.vet && 'ຜູ້ໃຫ້: ' + v.vet, v.lot_no && 'Lot ' + v.lot_no].filter(Boolean).join(' · '))}</small>` : ''}</div></div>`;

function draw() {
  const p = data.pets[now], due = dues(p), weight = p.visits.find(b => b.weight !== null), list = tab === 'shots' ? p.shots.map(shot) : p.visits.map(visit);
  const tabs = [['visits', 'notes-medical', 'ການປິ່ນປົວ', p.visits.length], ['shots', 'syringe', 'ວັກຊີນ', p.shots.length]];
  $('main').innerHTML = `<div class="hello"><p>ສະບາຍດີ, ${esc(data.owner)}</p><h1>ປະຫວັດສັດຂອງທ່ານ</h1></div>
    ${data.pets.length > 1 ? `<div class="pets" role="group" aria-label="ເລືອກສັດ">${data.pets.map((x, i) => `<button type="button" data-pet="${i}" aria-pressed="${i === now}">${esc(x.name)}</button>`).join('')}</div>` : ''}
    <section class="pet"><i class="paw">${icon('paw')}</i><div class="who"><h2>${esc(p.name)}</h2><p>${esc([p.species, p.breed].filter(Boolean).join(' · '))}</p></div>${facts([['ເພດ', [SEX[p.sex], NEUTER[p.neutered]].filter(Boolean).join(', ')], ['ອາຍຸ', age(p)], ['ນ້ຳໜັກຫຼ້າສຸດ', weight && `${weight.weight} kg`], ['ສີ', p.color], ['Microchip', p.microchip], ['ລະຫັດ', p.code]])}</section>
    ${p.allergies && !NO_ALLERGY.test(p.allergies.trim()) ? `<p class="allergy">${icon('triangle-exclamation')}<span><b>ແພ້ຢາ:</b> ${esc(p.allergies)}</span></p>` : ''}
    ${due.length ? `<section class="due"><h2>${icon('calendar-check')}ນັດໝາຍ</h2><ul>${due.map(dueLine).join('')}</ul></section>` : ''}
    <div class="tabs" role="group" aria-label="ເລືອກປະຫວັດ">${tabs.map(([k, ic, name, n]) => `<button type="button" data-tab="${k}" aria-pressed="${k === tab}">${icon(ic)}${name} <small>${n}</small></button>`).join('')}</div>
    <div class="list">${list.join('') || `<p class="empty">${tab === 'shots' ? 'ຍັງບໍ່ມີບັນທຶກວັກຊີນ' : 'ຍັງບໍ່ມີບັນທຶກການປິ່ນປົວ'}</p>`}</div>
    <p class="foot">ໜ້ານີ້ເບິ່ງໄດ້ຢ່າງດຽວ. ຖ້າຂໍ້ມູນບໍ່ຖືກຕ້ອງ ຫຼື ຢາກປ່ຽນວັນນັດ ໃຫ້ຕິດຕໍ່ <b>${esc(data.shop)}</b> ${call()}<br>ລິ້ງນີ້ເປັນຂອງທ່ານ: ຢ່າສົ່ງລິ້ງ, ຊື່ ແລະ ລະຫັດສັດ ໃຫ້ຄົນທີ່ທ່ານບໍ່ຮູ້ຈັກ.<br><button type="button" id="out">ອອກຈາກລະບົບ</button></p>`;
}
/* ເປີດແຖບທີ່ມີບັນທຶກກ່ອນ: ສັດທີ່ມາສັກວັກຊີນຢ່າງດຽວ ຈະບໍ່ເຫັນໜ້າຫວ່າງ */
function choose(i) { now = i; const p = data.pets[i]; tab = !p.visits.length && p.shots.length ? 'shots' : 'visits'; draw(); }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-pet],[data-tab]'); if (!b) return;
  const at = b.dataset.pet ? `[data-pet="${b.dataset.pet}"]` : `[data-tab="${b.dataset.tab}"]`;
  document.body.classList.toggle('still', !b.dataset.pet); // ປ່ຽນແຖບ: ບໍ່ຕ້ອງເຄື່ອນໄຫວບັດສັດຄືນ
  if (b.dataset.pet) choose(+b.dataset.pet); else { tab = b.dataset.tab; draw(); }
  document.querySelector(at).focus({ preventScroll: true });
});
/* ໂຫຼດໜ້າຄືນບໍ່ຕ້ອງໃສ່ໃໝ່. ປິດແຖບ browser ແລ້ວລືມ. */
const KEY = 'pet-login', code = () => location.hash.slice(1);
const saved = () => { try { const x = JSON.parse(sessionStorage.getItem(KEY)); return x?.code === code() ? x : null; } catch { return null; } };
const say = (title, text) => { $('top').innerHTML = ''; $('main').innerHTML = `<div class="stop"><i class="paw">${icon('paw')}</i><h1>${title}</h1><p>${text}</p></div>`; };
const DEAD_LINK = ['ລິ້ງນີ້ໃຊ້ບໍ່ໄດ້', 'ລິ້ງອາດຖືກປິດ, ປ່ຽນແລ້ວ ຫຼື ສຳເນົາມາບໍ່ຄົບ. ກະລຸນາຂໍລິ້ງໃໝ່ຈາກຮ້ານ.'];
async function rpc(name, args) { const { data: got, error } = await sb.rpc(name, args); if (error) throw error; return got; }
function topBar(x) { data = x; document.title = 'ປະຫວັດສັດຂອງທ່ານ · ' + x.shop; $('top').innerHTML = `<b>${icon('paw')}<span>${esc(x.shop)}</span></b>${call()}`; }
/* ສົ່ງຄືນຂໍ້ຄວາມຜິດພາດ, ຫຼື '' ເມື່ອເຂົ້າໄດ້ */
async function enter(name, pet) {
  const at = code(), got = await rpc('pet_login', { p_code: at, p_name: name, p_pet: pet });
  if (at !== code()) return '';
  if (!got) { say(...DEAD_LINK); return ''; }
  if (got.error) { sessionStorage.removeItem(KEY); return got.error === 'wait' ? 'ໃສ່ຜິດຫຼາຍເທື່ອ. ກະລຸນາລໍ 15 ນາທີ ແລ້ວລອງໃໝ່ ຫຼື ຕິດຕໍ່ຮ້ານ.' : 'ຊື່ ຫຼື ລະຫັດສັດບໍ່ຖືກຕ້ອງ. ກະລຸນາກວດຄືນ ຫຼື ຖາມຮ້ານ.'; }
  try { sessionStorage.setItem(KEY, JSON.stringify({ code: at, name, pet })); } catch { /* browser ບໍ່ໃຫ້ເກັບ: ໃສ່ໃໝ່ທຸກເທື່ອ */ }
  topBar(got); choose(0); return '';
}
function login(msg = '') {
  $('main').innerHTML = `<form class="login"><i class="paw">${icon('paw')}</i><h1>ເບິ່ງປະຫວັດສັດຂອງທ່ານ</h1><p>ໃສ່ຊື່ຂອງທ່ານທີ່ບອກໄວ້ກັບຮ້ານ ແລະ ລະຫັດສັດ.</p>
    <label>ຊື່ລູກຄ້າ<input name="name" required maxlength="200" autocomplete="username"></label>
    <label>ລະຫັດສັດ<input name="pet" type="password" required maxlength="20" autocomplete="current-password" placeholder="ເຊັ່ນ PT-000" aria-describedby="pethint"></label>
    <button type="button" id="eye" aria-pressed="false">ສະແດງລະຫັດ</button>
    <p class="err" role="alert"${msg ? '' : ' hidden'}>${esc(msg)}</p><button class="go">ເຂົ້າເບິ່ງ</button><p class="hint" id="pethint">ໃສ່ PT-000 ຫຼື ແຕ່ຕົວເລກກໍ່ໄດ້. ມີສັດຫຼາຍໂຕ ໃຊ້ລະຫັດໂຕໃດກໍ່ໄດ້. ບໍ່ຮູ້ລະຫັດ ໃຫ້ຖາມ ${esc(data.shop)} ${call()}</p></form>`;
}
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, go = f.querySelector('.go'), box = f.querySelector('.err'); if (go.disabled) return;
  go.disabled = true; go.textContent = 'ກຳລັງກວດ...'; box.hidden = true;
  const msg = await enter(f.elements.name.value, f.elements.pet.value).catch(() => 'ເຊື່ອມຕໍ່ບໍ່ໄດ້. ກະລຸນາກວດອິນເຕີເນັດ ແລ້ວລອງໃໝ່.');
  if (msg) { box.textContent = msg; box.hidden = false; go.disabled = false; go.textContent = 'ເຂົ້າເບິ່ງ'; } else scrollTo(0, 0);
});
document.addEventListener('click', e => {
  if (e.target.id === 'out') { sessionStorage.removeItem(KEY); login(); scrollTo(0, 0); }
  if (e.target.id === 'eye') { const box = e.target.form.elements.pet, on = box.type === 'password'; box.type = on ? 'text' : 'password'; e.target.setAttribute('aria-pressed', on); e.target.textContent = on ? 'ເຊື່ອງລະຫັດ' : 'ສະແດງລະຫັດ'; }
});
async function load() {
  const at = code();
  try {
    const shop = await rpc('pet_history', { p_code: at }); if (at !== code()) return;
    if (!shop) return say(...DEAD_LINK);
    topBar(shop); const x = saved(), msg = x ? await enter(x.name, x.pet) : null;
    if (!x || msg) login(msg || '');
  } catch { say('ໂຫຼດປະຫວັດບໍ່ໄດ້', 'ກະລຸນາກວດອິນເຕີເນັດ ແລ້ວໂຫຼດໜ້ານີ້ຄືນໃໝ່.'); }
}
addEventListener('hashchange', load); load();
}
