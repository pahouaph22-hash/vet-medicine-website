'use strict';
{
/* ========== ຕົວຊ່ວຍ ========== */
const LOW = 20, SOON = 90;
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => Number(n || 0).toLocaleString('en-US');
const has = (cell, q) => String(cell).toLowerCase().includes(String(q || '').trim().toLowerCase());
const when = (t, full) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Vientiane', dateStyle: 'short', ...(full && { timeStyle: 'short' }) }).format(new Date(t));
const sb = window.supabase.createClient(window.APP_CONFIG.url, window.APP_CONFIG.key);

let user = null, info = { name: 'ລະບົບຄຸ້ມຄອງຂໍ້ມູນຢາ ແລະ ການປິ່ນປົວສັດ', about: '', phone: '', email: '', address: '' };
let db = null, posts = [], goods = [], tab = 'dash', filters = {}, onSave = null, toastTimer = 0, busy = 0, charts = [], dashData = null;

function toast(msg) { $('toast').textContent = msg; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3500); }
function explain(e) {
  const m = String(e?.message || e), c = e?.code;
  if (c === '23503') return /delete|still referenced/.test(m + (e.details || '')) ? 'ລົບບໍ່ໄດ້ ເພາະຍັງຖືກໃຊ້ຢູ່ໃນຂໍ້ມູນອື່ນ' : 'ຂໍ້ມູນທີ່ເລືອກບໍ່ຖືກຕ້ອງ';
  if (c === '23505') return 'ມີຊື່ນີ້ຢູ່ແລ້ວ';
  if (c === '23514') return /mfg_date|medicines_check/.test(m) ? 'ວັນໝົດອາຍຸຢູ່ກ່ອນວັນຜະລິດ' : 'ຂໍ້ມູນບໍ່ຖືກຕ້ອງ. ກະລຸນາກວດຄືນ.';
  if (/Invalid login/i.test(m)) return 'ອີເມວ ຫຼື ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ';
  if (/already registered/i.test(m)) return 'ອີເມວນີ້ລົງທະບຽນແລ້ວ. ກະລຸນາເຂົ້າລະບົບ.';
  if (/not confirmed/i.test(m)) return 'ອີເມວຍັງບໍ່ໄດ້ຢືນຢັນ. ກະລຸນາເປີດອີເມວແລ້ວກົດລິ້ງຢືນຢັນ.';
  if (/rate limit|not authorized/i.test(m)) return 'ລະບົບຍັງສົ່ງອີເມວຢືນຢັນບໍ່ໄດ້. ກະລຸນາແຈ້ງຜູ້ດູແລເວັບ.';
  if (/password/i.test(m)) return 'ລະຫັດຜ່ານບໍ່ຜ່ານເງື່ອນໄຂ: ໃຊ້ຢ່າງໜ້ອຍ 8 ຕົວ ແລະ ຕ່າງຈາກອັນເກົ່າ';
  if (/fetch|network/i.test(m)) return 'ເຊື່ອມຕໍ່ບໍ່ໄດ້. ກະລຸນາກວດອິນເຕີເນັດ.';
  return m;
}
async function run(query) {
  busy++; $('busy').hidden = false;
  try { const r = await query; if (r.error) throw r.error; return r.data; }
  catch (e) { throw new Error(explain(e)); }
  finally { if (!--busy) $('busy').hidden = true; }
}
const loadShop = async () => { db = await run(sb.rpc('load_shop')); };
const change = async query => { await run(query); await loadShop(); draw(); };

/* ========== ສ່ວນປະກອບ ========== */
const tag = (c, t) => t ? `<span class="tag ${c}">${esc(t)}</span>` : '';
const btn = (act, id, text, cls = '', kind = '') => `<button type="button" data-act="${act}" data-id="${esc(id)}" data-kind="${kind}" class="${cls}">${text}</button>`;
const icon = n => `<svg class="ic" viewBox="${window.ICONS[n][0]}" aria-hidden="true"><path d="${window.ICONS[n][1]}"/></svg>`;
const iconBtn = (act, id, ic, label, cls, kind = '') => `<button type="button" data-act="${act}" data-id="${esc(id)}" data-kind="${kind}" class="act ${cls}" title="${label}" aria-label="${label}">${icon(ic)}</button>`;
const editDel = (what, id, kind) => iconBtn('edit-' + what, id, kind ? 'pen' : 'pen-to-square', 'ແກ້ໄຂ', 'warning', kind) + iconBtn('del-' + what, id, 'trash', 'ລົບ', 'danger', kind);
const top = (title, act, text, tone = 'primary') => `<div class="top"><h2>${esc(title)}</h2>${act ? btn(act, '', icon('plus') + text, 'main ' + tone) : ''}</div>`;
const cardTop = (title, act, text, kind) => `<div class="top"><h3 class="blue">${esc(title)}</h3>${btn(act, '', icon('plus') + text, 'line', kind)}</div>`;
const card = (html, cls = '') => `<div class="card ${cls}">${html}</div>`;
const badge = (tone, text) => `<span class="badge ${tone}">${esc(text)}</span>`;
const optionsOf = (list, val, first) => `<option value="">${esc(first)}</option>` + list.map(r => `<option value="${esc(r.id)}"${String(r.id) === String(val ?? '') ? ' selected' : ''}>${esc(r.name)}</option>`).join('');
const pick = (key, list, first) => `<select data-f="${key}" aria-label="${esc(first)}">${optionsOf(list, filters[key], first)}</select>`;
const search = (key, ph) => `<input type="search" data-f="${key}" value="${esc(filters[key])}" placeholder="${esc(ph)}" aria-label="${esc(ph)}">`;
const field = (name, label, val, attr = '', cls = '') => `<label class="${cls}">${esc(label)}<input name="${name}" value="${esc(val)}" ${attr}></label>`;
const area = (name, label, val, attr = '') => `<label class="full">${esc(label)}<textarea name="${name}" ${attr}>${esc(val)}</textarea></label>`;
const select = (name, label, opts, cls = '') => `<label class="${cls}">${esc(label)}<select name="${name}" required>${opts}</select></label>`;
const check = (name, label, on) => `<label class="check full"><input type="checkbox" name="${name}"${on ? ' checked' : ''}>${esc(label)}</label>`;
const err = '<div class="err" role="alert" hidden></div>';
function table(heads, rows, empty = 'ຍັງບໍ່ມີຂໍ້ມູນ') {
  if (!rows.length) return `<div class="none">${esc(empty)}</div>`;
  const cls = h => h[1] ? ` class="${h[1]}"` : '';
  return `<div class="wrap"><table class="stack"><thead><tr>${heads.map(h => `<th${cls(h)}>${esc(h[0])}</th>`).join('')}</tr></thead><tbody>${
    rows.map(r => `<tr>${r.map((c, i) => `<td${cls(heads[i])} data-l="${esc(heads[i][0])}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}


/* ========== ໜ້າສາທາລະນະ ========== */
const SHELF = `<svg viewBox="0 0 600 400" role="img" aria-label="ຊັ້ນວາງຢາສັດ">
<rect x="20" y="24" width="580" height="376" rx="10" fill="#1e293b"/><g fill="#475569"><rect x="20" y="178" width="580" height="12"/><rect x="20" y="352" width="580" height="12"/></g>
<g><rect x="62" y="82" width="70" height="96" rx="8" fill="#dff3b9"/><rect x="76" y="62" width="42" height="22" rx="4" fill="#fff"/><rect x="62" y="112" width="70" height="36" fill="#fff"/><path d="M97 118v24M85 130h24" stroke="#0f172a" stroke-width="7"/>
<rect x="154" y="104" width="50" height="74" rx="7" fill="#f3b54a"/><rect x="164" y="88" width="30" height="18" rx="3" fill="#fff"/><rect x="154" y="126" width="50" height="26" fill="#fff"/>
<rect x="226" y="104" width="50" height="74" rx="7" fill="#f3b54a"/><rect x="236" y="88" width="30" height="18" rx="3" fill="#fff"/><rect x="226" y="126" width="50" height="26" fill="#fff"/>
<rect x="308" y="96" width="120" height="82" rx="4" fill="#fff"/><rect x="308" y="96" width="120" height="22" fill="#e4634f"/><path d="M324 134h62M324 150h88M324 164h48" stroke="#9db3ab" stroke-width="6"/>
<rect x="456" y="70" width="86" height="108" rx="10" fill="#7dd3fc"/><rect x="474" y="50" width="50" height="22" rx="4" fill="#fff"/><rect x="456" y="104" width="86" height="42" fill="#fff"/><path d="M470 118h58M470 132h38" stroke="#0f172a" stroke-width="6"/></g>
<g><rect x="58" y="258" width="130" height="94" rx="4" fill="#dff3b9"/><rect x="58" y="258" width="130" height="24" fill="#8fc31f"/><path d="M74 302h70M74 320h96" stroke="#0f172a" stroke-width="6"/>
<g fill="#fff"><ellipse cx="282" cy="318" rx="25" ry="21"/><ellipse cx="250" cy="286" rx="11" ry="15"/><ellipse cx="272" cy="272" rx="11" ry="16"/><ellipse cx="296" cy="273" rx="11" ry="16"/><ellipse cx="317" cy="289" rx="11" ry="15"/></g>
<rect x="362" y="244" width="62" height="108" rx="8" fill="#e4634f"/><rect x="374" y="224" width="38" height="22" rx="4" fill="#fff"/><rect x="362" y="280" width="62" height="36" fill="#fff"/><path d="M393 285v26M380 298h26" stroke="#e4634f" stroke-width="7"/>
<rect x="446" y="270" width="104" height="82" rx="4" fill="#fff"/><rect x="446" y="270" width="104" height="22" fill="#f3b54a"/><path d="M462 310h60M462 326h72" stroke="#9db3ab" stroke-width="6"/></g></svg>`;
const goodsHtml = list => list.length ? `<div class="goods">${list.map(g => `<article><h3>${esc(g.name)}</h3><small>${esc(g.category)} / ${esc(g.type)}</small><b>${money(g.price)} ກີບ</b><span>${g.in_stock ? tag('g', 'ມີສິນຄ້າ') : tag('r', 'ສິນຄ້າໝົດ')}</span><small>${esc(g.shop)}${g.phone ? ' · ໂທ ' + esc(g.phone) : ''}${g.address ? '<br>' + esc(g.address) : ''}</small></article>`).join('')}</div>` : '<p class="none">ຍັງບໍ່ມີສິນຄ້າທີ່ເປີດສະແດງ</p>';
const postHtml = list => list.map(p => `<article class="post"><h3>${esc(p.title)} ${p.published ? '' : tag('a', 'ຮ່າງ')}</h3><time>${when(p.created_at)}</time><p class="body">${esc(p.body)}</p></article>`).join('');
const live = k => posts.filter(p => p.kind === k && p.published);
const PAGES = {
  home: () => `<div class="hero"><div><h1>ຮູ້ວ່າຢາຍັງເຫຼືອເທົ່າໃດ ແລະ ໝົດອາຍຸເມື່ອໃດ</h1><p>ລະບົບຈັດການຢາ ແລະ ການປິ່ນປົວສັດ ສຳລັບຮ້ານຂາຍຢາສັດ ແລະ ຄລີນິກ.</p>${user ? '<a class="main" href="#manage">ເປີດລະບົບຈັດການ</a>' : '<a class="main" href="#register">ລົງທະບຽນຮ້ານ</a><a class="ghost" href="#login">ເຂົ້າລະບົບ</a>'}</div>${SHELF}</div>
    <div class="page"><section><h2>ສິ່ງທີ່ເຮັດໄດ້</h2><div class="feat"><div><h3>ຕັດສະຕັອກອັດຕະໂນມັດ</h3><p>ບັນທຶກບິນປິ່ນປົວ, ຈຳນວນຢາຫຼຸດໃຫ້ເອງ. ແກ້ ຫຼື ລົບບິນ, ຢາຖືກຄືນ.</p></div><div><h3>ເຕືອນຢາໃກ້ໝົດອາຍຸ</h3><p>ເຫັນລ່ວງໜ້າ ${SOON} ມື້ ແລະ ຈ່າຍຢາທີ່ໝົດອາຍຸແລ້ວບໍ່ໄດ້.</p></div><div><h3>ຂໍ້ມູນແຍກແຕ່ລະຮ້ານ</h3><p>ແຕ່ລະບັນຊີເຫັນສະເພາະຢາ ແລະ ບິນຂອງຮ້ານຕົນ.</p></div></div></section>
    ${goods.length ? `<section><h2>ສິນຄ້າຫຼ້າສຸດ</h2>${goodsHtml(goods.slice(0, 4))}</section>` : ''}${live('news').length ? `<section><h2>ຂ່າວສານຫຼ້າສຸດ</h2>${postHtml(live('news').slice(0, 2))}</section>` : ''}</div>`,
  about: () => `<div class="page"><h1>ກ່ຽວກັບເຮົາ</h1>${info.about ? `<p class="body" style="max-width:760px">${esc(info.about)}</p>` : '<p class="none">ຍັງບໍ່ໄດ້ຕື່ມຂໍ້ມູນ</p>'}
    ${info.phone || info.email || info.address ? `<section style="margin-top:36px"><h2>ຕິດຕໍ່</h2><p class="body">${[['ໂທ', info.phone], ['ອີເມວ', info.email], ['ທີ່ຢູ່', info.address]].filter(x => x[1]).map(x => x[0] + ': ' + esc(x[1])).join('\n')}</p></section>` : ''}</div>`,
  products: () => { const q = filters.gq; return `<div class="page"><h1>ບໍລິການ ແລະ ສິນຄ້າ</h1>${live('service').length ? `<section><h2>ບໍລິການ</h2>${postHtml(live('service'))}</section>` : ''}
    <section><h2>ສິນຄ້າ</h2><div class="tools">${search('gq', 'ຄົ້ນຫາຊື່ຢາ, ໝວດ ຫຼື ຮ້ານ')}</div>${goodsHtml(goods.filter(g => !q || has(g.name + ' ' + g.category + ' ' + g.shop, q)))}<p>ກ່ອນໃຊ້ຢາ ໃຫ້ອ່ານສະຫຼາກ ແລະ ປຶກສາສັດຕະວະແພດ.</p></section></div>`; },
  news: () => `<div class="page"><h1>ຂ່າວສານ ແລະ ບົດຄວາມ</h1>${postHtml(live('news')) || '<p class="none">ຍັງບໍ່ມີຂ່າວສານ</p>'}</div>`,
  login: () => authPage(false), register: () => authPage(true),
  account: () => `<div class="page" style="max-width:720px"><h1>ບັນຊີຮ້ານ</h1><form data-form="shop" class="stackform">${field('name', 'ຊື່ຮ້ານ', db.shop.name, 'required maxlength="120"')}${field('phone', 'ເບີໂທ', db.shop.phone, 'type="tel" maxlength="40"')}${field('address', 'ທີ່ຢູ່', db.shop.address, 'maxlength="300"')}
    ${check('is_public', 'ເປີດໃຫ້ຄົນທົ່ວໄປເຫັນຊື່ຮ້ານ, ເບີໂທ, ທີ່ຢູ່ ແລະ ຢາທີ່ເລືອກສະແດງ', db.shop.is_public)}${err}<div><button class="main">ບັນທຶກ</button></div></form>
    <section style="margin-top:48px"><h2>ເຄື່ອງມືເພີ່ມເຕີມ</h2><div class="tools">${TOOLS.filter(t => t[0] !== 'site' || db.admin).map(t => `<button type="button" data-tab="${t[0]}">${icon(t[2])}${t[1]}</button>`).join('')}</div></section>
    <section style="margin-top:48px"><h2>ປ່ຽນລະຫັດຜ່ານ</h2><form data-form="password" class="stackform"><input type="hidden" autocomplete="username" value="${esc(user.email)}">${field('password', 'ລະຫັດຜ່ານໃໝ່', '', 'type="password" minlength="8" autocomplete="new-password" required')}${err}<div><button>ປ່ຽນລະຫັດຜ່ານ</button></div></form></section>
    <section style="margin-top:48px"><p>ເຂົ້າລະບົບດ້ວຍ ${esc(user.email)}</p>${btn('logout', '', 'ອອກຈາກລະບົບ', 'bad')}</section></div>`,
  manage: () => `<div id="app"><aside id="side"><nav id="nav" aria-label="ລະບົບຈັດການ">${TABS.map(t => `<button type="button" data-tab="${t[0]}"${t[0] === tab ? ' aria-current="page"' : ''}>${icon(t[2])}${t[1]}</button>`).join('')}</nav></aside><main class="work">${VIEWS[tab]()}</main></div>`
};
function authPage(reg) {
  return `<div class="page"><div class="auth"><div class="seg"><a href="#login"${reg ? '' : ' aria-current="page"'}>ເຂົ້າລະບົບ</a><a href="#register"${reg ? ' aria-current="page"' : ''}>ລົງທະບຽນ</a></div><form data-form="${reg ? 'register' : 'login'}">${reg ? field('shop_name', 'ຊື່ຮ້ານ', '', 'required maxlength="120" autocomplete="organization"') : ''}
    ${field('email', 'ອີເມວ', '', 'type="email" required autocomplete="email"')}${field('password', reg ? 'ລະຫັດຜ່ານ (ຢ່າງໜ້ອຍ 8 ຕົວ)' : 'ລະຫັດຜ່ານ', '', `type="password" required ${reg ? 'minlength="8" autocomplete="new-password"' : 'autocomplete="current-password"'}`)}${err}<button class="main">${reg ? 'ລົງທະບຽນ' : 'ເຂົ້າລະບົບ'}</button></form></div></div>`;
}

/* ========== ລະບົບຈັດການ (DBMS) ========== */
/* 6 ເມນູ ແລະ ຂໍ້ຄວາມຕ່າງໆ ຕາມບົດຮຽນ */
const TABS = [['dash', 'Dashboard ສະຫຼຸບ', 'chart-line'], ['bill', 'ຈັດການຂໍ້ມູນການປິ່ນປົວ', 'notes-medical'], ['med', 'ຈັດການຂໍ້ມູນຢາ', 'pills'], ['animal', 'ຈັດການຂໍ້ມູນສັດ', 'hippo'], ['dist', 'ຈັດການແຂວງ/ເມືອງ', 'map-location-dot'], ['option', 'ການຕັ້ງຄ່າ', 'gears']];
/* ສ່ວນທີ່ເວັບນີ້ເພີ່ມເອງ, ເປີດຈາກໜ້າບັນຊີຮ້ານ */
const TOOLS = [['data', 'ຖານຂໍ້ມູນ ແລະ ດາວໂຫຼດ CSV', 'database'], ['site', 'ເນື້ອຫາເວັບ', 'globe']];
const KINDS = [['category', 'ໝວດໝູ່ຢາ', 'ຊື່ໝວດໝູ່'], ['medtype', 'ປະເພດຢາ', 'ຊື່ປະເພດ'], ['animaltype', 'ປະເພດສັດ', 'ຊື່ປະເພດ'], ['status', 'ສະຖານະການປິ່ນປົວ', 'ຊື່ສະຖານະ']];
const opts = k => db.options.filter(o => o.kind === k);
const by = (list, id) => list.find(r => String(r.id) === String(id));
const nm = (list, id) => by(list, id)?.name ?? '-';
const level = m => m.qty <= 0 ? 'r' : m.qty < LOW ? 'a' : 'g';
const LEVEL = { g: 'ຢາຍັງພຽງພໍ', a: 'ຢາໃກ້ຈະໝົດແລ້ວ', r: 'ຢາໝົດແລ້ວ' }, TONE = { g: 'success', a: 'warning', r: 'danger' };
const STATUS_COLOR = { 'ຫາຍດີ': '#10b981', 'ດີຂຶ້ນ': '#3b82f6', 'ຍັງຢູ່ໃນການຮັກສາ': '#f59e0b', 'ເສຍຊີວິດ': '#ef4444', 'ສັດຕາຍ': '#ef4444' }, MORE_COLOR = ['#8b5cf6', '#14b8a6', '#ec4899', '#64748b'];
const statusColor = (s, i) => STATUS_COLOR[s.name] || MORE_COLOR[i % MORE_COLOR.length];
function expiry(m) {
  if (!m.exp_date) return ['', 'ບໍ່ມີວັນໝົດອາຍຸ', 'none'];
  const left = Math.round((Date.parse(m.exp_date) - Date.parse(db.today)) / 864e5);
  return left < 0 ? ['r', 'ໝົດອາຍຸແລ້ວ', 'expired'] : left <= SOON ? ['a', `ໝົດອາຍຸໃນ ${left} ມື້`, 'soon'] : ['', '', 'ok'];
}
const place = b => { const d = by(db.districts, b.district_id); return `${b.village}, ${d?.name ?? '-'}, ${nm(db.provinces, d?.province_id)}`; };
const TABLES = [['medicines', 'ຢາ'], ['bills', 'ບິນປິ່ນປົວ'], ['items', 'ລາຍການຢາໃນບິນ'], ['animals', 'ສັດ'], ['provinces', 'ແຂວງ'], ['districts', 'ເມືອງ'], ['options', 'ຕົວເລືອກ'], ['movements', 'ປະຫວັດສະຕັອກ (200 ຫຼ້າສຸດ)']];
const eq = (f, v) => !f || String(v) === String(f);

const VIEWS = {
  dash() {
    const f = filters, meds = db.medicines.filter(m => m.active && eq(f.dc, m.category_id) && eq(f.dt, m.type_id));
    const ids = new Set(meds.map(m => m.id)), hit = new Set(db.items.filter(i => ids.has(i.medicine_id)).map(i => i.bill_id));
    const bills = db.bills.filter(b => eq(f.da, by(db.animals, b.animal_id)?.type_id) && (!(f.dc || f.dt) || hit.has(b.id)));
    const lv = { g: 0, a: 0, r: 0 }; meds.forEach(m => { lv[level(m)]++; });
    const kpi = [['ຢາທັງໝົດ', meds.length, 'primary'], ['ຢາຍັງພຽງພໍ', lv.g, 'success'], ['ຢາໃກ້ໝົດ', lv.a, 'warning'], ['ຢາໝົດແລ້ວ', lv.r, 'danger']];
    const warn = meds.filter(m => ['expired', 'soon'].includes(expiry(m)[2])).sort((a, b) => a.exp_date.localeCompare(b.exp_date));
    const st = opts('status').map((s, i) => ({ ...s, color: statusColor(s, i), n: bills.filter(b => b.status_id === s.id).length }));
    const used = db.animals.filter(a => bills.some(b => b.animal_id === a.id));
    dashData = { st, lv };
    const pickBox = (key, label, list, first) => `<div><span class="flabel">${icon('filter')}${label}</span>${pick(key, list, first)}</div>`;
    const plot = (id, rows) => rows.some(r => r[1]) ? `<div class="plot"><canvas id="${id}" role="img" aria-label="${esc(rows.map(r => r[0] + ' ' + r[1]).join(', '))}"></canvas></div>` : '<div class="plot none">ຍັງບໍ່ມີຂໍ້ມູນ</div>';
    return top('ສະຫຼຸບຂໍ້ມູນ ແລະ ສະຖິຕິ') + card(`<div class="cols3">${pickBox('da', 'ເລືອກຂໍ້ມູນ ປະເພດສັດ:', opts('animaltype'), '-- ທຸກປະເພດສັດ --')}${pickBox('dc', 'ເລືອກຂໍ້ມູນ ໝວດໝູ່ຢາ:', opts('category'), '-- ທຸກໝວດໝູ່ຢາ --')}${pickBox('dt', 'ເລືອກຂໍ້ມູນ ປະເພດຢາ:', opts('medtype'), '-- ທຸກປະເພດຢາ --')}</div>`, 'soft') +
      `<div class="kpi">${kpi.map(k => `<div class="${k[2]}"><span>${k[0]}</span><b>${k[1]}</b></div>`).join('')}</div>
      <div class="cols2">${card(`<h3>ສະຖິຕິຜົນການປິ່ນປົວສັດ</h3>${plot('chartTreatment', st.map(s => [s.name, s.n]))}`)}${card(`<h3>ສະຖານະຄັງຢາ (Stock Level)</h3>${plot('chartStock', kpi.slice(1))}`)}</div>` +
      card(`<h3 class="blue">${icon('table')}ຕາຕະລາງສະຫຼຸບທາງສະຖິຕິການປິ່ນປົວສັດ</h3>${table([['ລຳດັບ', 'c'], ['ຊື່ສັດ'], ['ຈຳນວນທັງໝົດ', 'c'], ...st.map(s => [s.name, 'c'])], used.map((a, i) => { const mine = bills.filter(b => b.animal_id === a.id); return [`<b>${i + 1}</b>`, `<b>${esc(a.name)}</b>`, badge('secondary', mine.length), ...st.map(s => `<b class="stat"><i style="background:${s.color}"></i>${mine.filter(b => b.status_id === s.id).length}</b>`)]; }), 'ບໍ່ມີຂໍ້ມູນສະຖິຕິຕາມ Filter ທີ່ເລືອກ')}`) +
      card(`<h3 class="red">${icon('triangle-exclamation')}ຢາໝົດອາຍຸ ຫຼື ໃກ້ໝົດອາຍຸ (${SOON} ມື້)</h3>${table([['ID'], ['ຊື່ຢາ'], ['ຈຳນວນ', 'c'], ['ວັນໝົດອາຍຸ'], ['ເຫດຜົນ']], warn.map(m => [`<b>${esc(m.code)}</b>`, esc(m.name), esc(m.qty), `<span class="nw">${esc(m.exp_date)}</span>`, tag(...expiry(m))]), 'ບໍ່ມີຢາໝົດອາຍຸ ຫຼື ໃກ້ໝົດອາຍຸ')}`);
  },
  bill() {
    const f = filters, rows = db.bills.filter(b => { const d = by(db.districts, b.district_id); return eq(f.bs, b.status_id) && eq(f.bd, b.district_id) && eq(f.bp, d?.province_id) && (!f.bq || has(`${b.code} ${b.owner_name} ${nm(db.animals, b.animal_id)}`, f.bq)); });
    const need = [!db.animals.length && 'ສັດ', !db.districts.length && 'ເມືອງ'].filter(Boolean);
    return top('ບັນທຶກປະຫວັດການປິ່ນປົວ & ຈ່າຍຢາ', 'edit-bill', 'ເພີ່ມບັດປິ່ນປົວໃໝ່') + (need.length ? `<p class="note">ກ່ອນເພີ່ມບັດປິ່ນປົວ ໃຫ້ເພີ່ມ${need.join(' ແລະ ')}ກ່ອນ.</p>` : '') +
      card(`<div class="cols4">${pick('bp', db.provinces, '-- ທຸກແຂວງ --')}${pick('bd', f.bp ? db.districts.filter(d => eq(f.bp, d.province_id)) : [], '-- ທຸກເມືອງ --')}${pick('bs', opts('status'), '-- ທຸກສະຖານະ --')}${search('bq', 'ຄົ້ນຫາ (ເຈົ້າຂອງ, ສັດ...)')}</div>`) +
      card(table([['ID'], ['ຊື່ສັດ'], ['ເຈົ້າຂອງສັດ'], ['ບ້ານ/ເມືອງ/ແຂວງ'], ['ສະຖານະປິ່ນປົວ'], ['ວັນທີບັນທຶກ'], ['ຈັດການ', 'act']], rows.map(b => [`<b>${esc(b.code)}</b>`, esc(nm(db.animals, b.animal_id)), esc(b.owner_name), esc(place(b)), badge('info', nm(db.options, b.status_id)), `<small class="nw">${when(b.created_at, true)}</small>`, iconBtn('view-bill', b.id, 'eye', 'ເບິ່ງລາຍລະອຽດ', 'info') + editDel('bill', b.id)]), 'ບໍ່ພົບບັດປິ່ນປົວ'), 'flush');
  },
  med() {
    const f = filters, rows = db.medicines.filter(m => (!f.mq || has(m.name + ' ' + m.code, f.mq)) && eq(f.ms, level(m)) && eq(f.mc, m.category_id));
    return top('ຈັດການຂໍ້ມູນຢາ', 'edit-med', 'ເພີ່ມຢາໃໝ່', 'success') + card(`<div class="cols3">${pick('ms', Object.entries(LEVEL).map(([id, name]) => ({ id, name })), '-- ທຸກສະຖານະ Stock --')}${pick('mc', opts('category'), '-- ທຸກໝວດໝູ່ --')}${search('mq', 'ຄົ້ນຫາຊື່ຢາ...')}</div>`) +
      card(table([['ID'], ['ຊື່ຢາ'], ['ໝວດໝູ່ / ປະເພດ'], ['ລາຄາ'], ['ຈຳນວນ'], ['ສະຖານະ'], ['ວັນຜະລິດ'], ['ວັນໝົດອາຍຸ'], ['ຈັດການ', 'act']], rows.map(m => [`<b>${esc(m.code)}</b>`,
        `<span>${esc(m.name)}${m.active ? '' : tag('', 'ປິດໃຊ້ງານ')}${m.instruction ? '' : '<small>ຂໍ້ກຳກັບການໃຊ້: UNVERIFIED</small>'}</span>`, esc(`${nm(db.options, m.category_id)} (${nm(db.options, m.type_id)})`), `<span class="nw">${money(m.price)} ກີບ</span>`, `<b>${esc(m.qty)}</b>`, badge(TONE[level(m)], LEVEL[level(m)]),
        `<small class="nw">${esc(m.mfg_date || '-')}</small>`, `<span><small class="nw">${esc(m.exp_date || '-')}</small>${m.exp_date ? tag(...expiry(m)) : ''}</span>`, editDel('med', m.id)]), 'ບໍ່ພົບຢາ'), 'flush');
  },
  animal() {
    const f = filters, rows = db.animals.filter(a => (!f.aq || has(a.name, f.aq)) && eq(f.at, a.type_id));
    return top('ຈັດການຂໍ້ມູນສັດ', 'edit-animal', 'ເພີ່ມຂໍ້ມູນສັດໃໝ່', 'warning') + card(`<div class="cols2">${pick('at', opts('animaltype'), '-- ທຸກປະເພດສັດ --')}${search('aq', 'ຄົ້ນຫາຊື່ສັດ...')}</div>`) +
      card(table([['ID'], ['ຊື່ສັດ / ສາຍພັນ'], ['ປະເພດສັດ'], ['ຈັດການ', 'act']], rows.map(a => [`<b>${esc(a.code)}</b>`, esc(a.name), badge('secondary', nm(db.options, a.type_id)), editDel('animal', a.id)]), 'ບໍ່ພົບສັດ'), 'flush');
  },
  dist() {
    const f = filters, code = d => by(db.provinces, d.province_id)?.code ?? '-';
    return `<h2 class="sr">ຈັດການແຂວງ/ເມືອງ</h2><div class="cols57">${card(cardTop('ຂໍ້ມູນແຂວງ', 'edit-prov', 'ເພີ່ມແຂວງ') + search('pq', 'ຄົ້ນຫາແຂວງ...') +
      table([['ID'], ['ຊື່ແຂວງ'], ['ຈັດການ', 'act']], db.provinces.filter(p => !f.pq || has(p.name, f.pq)).map(p => [`<b>${esc(p.code)}</b>`, esc(p.name), editDel('prov', p.id)]), 'ບໍ່ພົບແຂວງ'))}${card(cardTop('ຂໍ້ມູນເມືອງ', 'edit-dist', 'ເພີ່ມເມືອງ') + search('dq', 'ຄົ້ນຫາເມືອງ...') +
      table([['ID'], ['ຊື່ເມືອງ'], ['ລະຫັດແຂວງ'], ['ຈັດການ', 'act']], db.districts.filter(d => !f.dq || has(d.name + ' ' + code(d), f.dq)).map(d => [`<b>${esc(d.code)}</b>`, esc(d.name), `<span title="${esc(nm(db.provinces, d.province_id))}">${esc(code(d))}</span>`, editDel('dist', d.id)]), 'ບໍ່ພົບເມືອງ'))}</div>`;
  },
  option() {
    const box = k => { const q = filters['s_' + k[0]]; return card(cardTop(k[1], 'edit-option', 'ເພີ່ມ', k[0]) + search('s_' + k[0], 'ຄົ້ນຫາ...') + table([['ID'], [k[2]], ['ຈັດການ', 'act']], opts(k[0]).filter(o => !q || has(o.name, q)).map(o => [`<b>${esc(o.code)}</b>`, esc(o.name), editDel('option', o.id, k[0])]), 'ບໍ່ພົບຂໍ້ມູນ')); };
    return top('ຈັດການໝວດໝູ່ຢາ, ປະເພດຢາ, ປະເພດສັດ, ສະຖານະຢາໃນ Stock ແລະ ສະຖານະການປິ່ນປົວສັດ') + `<div class="cols3">${KINDS.slice(0, 3).map(box).join('')}</div><div class="cols2">${box(KINDS[3])}${card(`<div class="top"><h3 class="blue">ສະຖານະ Stock ຢາ</h3><span class="lock">${icon('lock')}ລະບົບຕັ້ງໃຫ້ເອງ</span></div>` +
      table([['ID'], ['ຊື່ສະຖານະ'], ['ເງື່ອນໄຂ']], [['SS-001', 'g', `ຈຳນວນ ${LOW} ຂຶ້ນໄປ`], ['SS-002', 'a', `ຈຳນວນຕ່ຳກວ່າ ${LOW}`], ['SS-003', 'r', 'ຈຳນວນ 0']].map(r => [`<b>${r[0]}</b>`, badge(TONE[r[1]], LEVEL[r[1]]), r[2]])))}</div>`;
  },
  data: () => top('ຖານຂໍ້ມູນ') + '<p>ດາວໂຫຼດແຕ່ລະຕາຕະລາງເປັນ CSV ເພື່ອສຳຮອງ ຫຼື ເປີດໃນ Excel.</p>' + card(table([['ຕາຕະລາງ'], ['ຈຳນວນແຖວ', 'n'], ['', 'act']], TABLES.map(t => [`<b>${t[1]}</b>`, db[t[0]].length, btn('csv', t[0], icon('download') + 'ດາວໂຫຼດ CSV', 'line')])), 'flush') +
    card('<h3>ປະຫວັດສະຕັອກຫຼ້າສຸດ</h3>' + table([['ເວລາ'], ['ຢາ'], ['ເຂົ້າ / ອອກ', 'n'], ['ເຫດຜົນ']], db.movements.slice(0, 50).map(m => [when(m.created_at, true), `<b>${esc(nm(db.medicines, m.medicine_id))}</b>`, (m.qty > 0 ? '+' : '') + esc(m.qty), esc(m.reason)]))),
  site: () => top('ເນື້ອຫາເວັບ') + `<form data-form="site" class="card grid">${field('name', 'ຊື່ເວັບໄຊ', info.name, 'required maxlength="120"', 'full')}${area('about', 'ກ່ຽວກັບເຮົາ', info.about, 'rows="6"')}${field('phone', 'ເບີໂທ', info.phone)}${field('email', 'ອີເມວ', info.email, 'type="email"')}${field('address', 'ທີ່ຢູ່', info.address, '', 'full')}<div class="full">${err}<button class="main">ບັນທຶກ</button></div></form>` +
    [['service', 'ບໍລິການ'], ['news', 'ຂ່າວສານ ແລະ ບົດຄວາມ']].map(k => card(`${cardTop(k[1], 'edit-post', 'ເພີ່ມ', k[0])}${table([['ຫົວຂໍ້'], ['ສະຖານະ'], ['ວັນທີ'], ['', 'act']], posts.filter(p => p.kind === k[0]).map(p => [`<b>${esc(p.title)}</b>`, p.published ? tag('g', 'ເຜີຍແຜ່ແລ້ວ') : tag('a', 'ຮ່າງ'), when(p.created_at), editDel('post', p.id, k[0])]))}`)).join('')
};

/* ========== ຟອມ ========== */
function openForm(title, body, save, o = {}) {
  const d = $('dlg'), tone = o.tone || 'primary'; d.className = o.size || '';
  d.innerHTML = `<form><div class="mhead ${tone}"><h2>${o.icon ? icon(o.icon) : ''}${esc(title)}</h2><button type="button" data-act="close" class="x" aria-label="ປິດ">${icon('xmark')}</button></div><div class="mbody">${body}${err}</div>
    <div class="mfoot">${btn('close', '', save ? 'ຍົກເລີກ' : 'ອັດ', 'secondary')}${save ? `<button class="main ${tone}">${o.ok || 'ບັນທຶກ'}</button>` : ''}</div></form>`;
  onSave = save; if (!d.open) d.showModal();
}
const upsert = (name, id, row) => id ? sb.from(name).update(row).eq('id', id) : sb.from(name).insert(row);
let billOld = {};
function medRow(i) {
  const list = db.medicines.filter(m => m.id in billOld || (m.active && m.qty > 0 && expiry(m)[2] !== 'expired')).map(m => ({ id: m.id, name: `${m.name} (${m.id in billOld ? 'ໃຊ້ໄດ້' : 'ເຫຼືອ'}: ${Math.round((m.qty + (billOld[m.id] || 0)) * 1000) / 1000})` }));
  const cell = (label, html) => `<label><span>${label}</span>${html}</label>`, input = (name, val, attr) => `<input name="${name}" value="${esc(val)}" ${attr} required>`;
  return `<div class="med">${cell('ເລືອກຢາ', `<select name="medicine_id" required>${optionsOf(list, i?.medicine_id, '-- ເລືອກຢາ --')}</select>`)}${cell('ຈຳນວນທີ່ໃຊ້', input('qty', i?.qty ?? 1, 'type="number" min="0.001" step="any"'))}${cell('ປະລິມານ (Dose)', input('dose', i?.dose, 'maxlength="200" placeholder="ເຊັ່ນ: 5 mL"'))}${cell('ຈຳນວນຄັ້ງ', input('times', i?.times, 'maxlength="200" placeholder="ເຊັ່ນ: 1 ຄັ້ງ/ມື້"'))}${iconBtn('rm-row', '', 'xmark', 'ລົບລາຍການຢາ', 'solid')}</div>`;
}
const distOpts = (prov, val) => optionsOf(prov ? db.districts.filter(d => eq(prov, d.province_id)) : [], val, '-- ເລືອກເມືອງ --');
const EDIT = {
  bill(id) {
    const b = by(db.bills, id) || {}, items = db.items.filter(i => String(i.bill_id) === id), prov = by(db.districts, b.district_id)?.province_id;
    billOld = {}; items.forEach(i => { billOld[i.medicine_id] = (billOld[i.medicine_id] || 0) + i.qty; });
    openForm('ບັນທຶກການປິ່ນປົວສັດ ແລະ ຈ່າຍຢາ' + (id ? ' ' + b.code : ''), `<div class="grid g3">${select('animal_id', 'ຊື່ສັດ', optionsOf(db.animals.map(a => ({ id: a.id, name: `${a.name} (${nm(db.options, a.type_id)})` })), b.animal_id, '-- ເລືອກສັດ --'))}${field('owner_name', 'ຊື່ເຈົ້າຂອງສັດ', b.owner_name, 'required maxlength="200"')}${field('village', 'ບ້ານ', b.village, 'required maxlength="200"')}${select('province', 'ແຂວງ', optionsOf(db.provinces, prov, '-- ເລືອກແຂວງ --'))}${select('district_id', 'ເມືອງ', distOpts(prov, b.district_id))}${select('status_id', 'ສະຖານະການປິ່ນປົວ', optionsOf(opts('status'), b.status_id, '-- ເລືອກສະຖານະ --'))}</div><hr>
      <div class="top"><h3>ລາຍການຢາທີ່ໃຊ້</h3>${btn('add-row', '', icon('plus') + 'ເພີ່ມລາຍການຢາ', 'line green')}</div><div class="medhead" aria-hidden="true"><span>ເລືອກຢາ</span><span>ຈຳນວນທີ່ໃຊ້</span><span>ປະລິມານ (Dose)</span><span>ຈຳນວນຄັ້ງ</span><span>ລົບ</span></div><div id="rows">${id ? items.map(medRow).join('') : medRow()}</div>`, fd => {
      const g = k => fd.getAll(k), p = Object.fromEntries(['animal_id', 'status_id', 'owner_name', 'village', 'district_id'].map(k => [k, fd.get(k)]));
      return change(sb.rpc('save_bill', { p: { ...p, id, items: g('medicine_id').map((m, i) => ({ medicine_id: m, qty: g('qty')[i], dose: g('dose')[i], times: g('times')[i] })) } }));
    }, { size: 'lg' });
  },
  med(id) {
    const m = by(db.medicines, id) || { active: true };
    openForm('ຈັດການຂໍ້ມູນຢາ' + (id ? ' ' + m.code : ''), `<div class="grid">${field('name', 'ຊື່ຢາ', m.name, 'required maxlength="200" placeholder="generic name ແລະ ຄວາມແຮງ"', 'full')}${select('category_id', 'ໝວດໝູ່', optionsOf(opts('category'), m.category_id, '-- ເລືອກໝວດໝູ່ --'))}${select('type_id', 'ປະເພດ', optionsOf(opts('medtype'), m.type_id, '-- ເລືອກປະເພດ --'))}${field('price', 'ລາຄາ (ກີບ)', m.price, 'type="number" min="0" step="any" required')}${field('qty', 'ຈຳນວນໃນ Stock', m.qty, 'type="number" min="0" step="any" required')}${area('instruction', 'ຂໍ້ກຳກັບການໃຊ້', m.instruction, 'rows="2" maxlength="2000" placeholder="ຂຽນຕາມສະຫຼາກຢາ ພ້ອມແຫຼ່ງອ້າງອີງ. ບໍ່ມີແຫຼ່ງອ້າງອີງ ໃຫ້ປະຫວ່າງ."')}${field('mfg_date', 'ວັນຜະລິດ', m.mfg_date, 'type="date"')}${field('exp_date', 'ວັນໝົດອາຍຸ', m.exp_date, 'type="date"')}${check('is_public', 'ສະແດງຊື່ ແລະ ລາຄາໃນໜ້າສິນຄ້າ (ຕ້ອງເປີດຮ້ານເປັນສາທາລະນະກ່ອນ)', m.is_public)}${check('active', 'ໃຊ້ງານຢູ່', m.active)}</div>`,
      fd => change(sb.rpc('save_medicine', { p: { ...Object.fromEntries(fd), id, prev_qty: m.qty ?? 0, is_public: fd.has('is_public'), active: fd.has('active') } })), { tone: 'success' });
  },
  animal(id) {
    const a = by(db.animals, id) || {};
    openForm('ຈັດການຂໍ້ມູນສັດ' + (id ? ' ' + a.code : ''), `<div class="grid">${field('name', 'ຊື່ສັດ / ສາຍພັນ', a.name, 'required maxlength="120"', 'full')}${select('type_id', 'ປະເພດສັດ', optionsOf(opts('animaltype'), a.type_id, '-- ເລືອກປະເພດສັດ --'), 'full')}</div>`, fd => change(upsert('animals', id, { name: fd.get('name').trim(), type_id: fd.get('type_id') })), { tone: 'warning' });
  },
  prov(id) {
    const p = by(db.provinces, id) || {};
    openForm('ຈັດການຂໍ້ມູນແຂວງ' + (id ? ' ' + p.code : ''), field('name', 'ຊື່ແຂວງ', p.name, 'required maxlength="120"'), fd => change(upsert('provinces', id, { name: fd.get('name').trim() })), { size: 'sm', tone: 'info' });
  },
  dist(id) {
    const d = by(db.districts, id) || {};
    openForm('ຈັດການຂໍ້ມູນເມືອງ' + (id ? ' ' + d.code : ''), `<div class="grid">${select('province_id', '* ເລືອກແຂວງ', optionsOf(db.provinces, d.province_id, '-- ເລືອກແຂວງ --'), 'full must')}${field('name', 'ຊື່ເມືອງ', d.name, 'required maxlength="120"', 'full')}</div>`, fd => change(upsert('districts', id, { name: fd.get('name').trim(), province_id: fd.get('province_id') })), { size: 'sm', tone: 'info' });
  },
  option(id, kind) {
    openForm((id ? 'ແກ້ໄຂຂໍ້ມູນ ' : 'ເພີ່ມ') + KINDS.find(k => k[0] === kind)[1], field('name', 'ຊື່ຂໍ້ມູນ', by(db.options, id)?.name, 'required maxlength="120"'), fd => change(upsert('options', id, id ? { name: fd.get('name').trim() } : { kind, name: fd.get('name').trim() })), { size: 'sm' });
  },
  post(id, kind) {
    const p = by(posts, id) || {};
    openForm((id ? 'ແກ້ໄຂ' : 'ເພີ່ມ') + (kind === 'news' ? 'ຂ່າວສານ' : 'ບໍລິການ'), `<div class="grid">${field('title', 'ຫົວຂໍ້', p.title, 'required maxlength="200"', 'full')}${area('body', 'ເນື້ອໃນ', p.body, 'rows="9" maxlength="20000"')}${check('published', 'ເຜີຍແຜ່ໃຫ້ທຸກຄົນເຫັນ', p.published)}</div>`, async fd => {
      const row = { title: fd.get('title').trim(), body: fd.get('body'), published: fd.has('published') };
      await run(upsert('posts', id, id ? row : { kind, ...row })); await loadPublic(); draw();
    }, { size: 'lg' });
  }
};
const DEL = {
  bill: ['ທ່ານຕ້ອງການລົບປະຫວັດການປິ່ນປົວນີ້ແມ່ນບໍ່? ຢາໃນບັດຈະຖືກຄືນເຂົ້າ Stock.', id => change(sb.rpc('delete_bill', { p_id: Number(id) }))],
  med: ['ທ່ານຕ້ອງການລົບຂໍ້ມູນຢານີ້ແມ່ນບໍ່? ປະຫວັດ Stock ຂອງມັນຈະຖືກລົບນຳ. ຢາທີ່ມີໃນບັດປິ່ນປົວແລ້ວລົບບໍ່ໄດ້, ໃຫ້ປິດ "ໃຊ້ງານຢູ່" ແທນ.', id => change(sb.from('medicines').delete().eq('id', id))],
  prov: ['ທ່ານຕ້ອງການລົບແຂວງນີ້ແມ່ນບໍ່?', id => change(sb.from('provinces').delete().eq('id', id))],
  animal: ['ທ່ານຕ້ອງການລົບຂໍ້ມູນສັດນີ້ແມ່ນບໍ່?', id => change(sb.from('animals').delete().eq('id', id))], dist: ['ທ່ານຕ້ອງການລົບເມືອງນີ້ແມ່ນບໍ່?', id => change(sb.from('districts').delete().eq('id', id))],
  option: ['ທ່ານຕ້ອງການລົບຂໍ້ມູນນີ້ແມ່ນບໍ່?', id => change(sb.from('options').delete().eq('id', id))],
  post: ['ທ່ານຕ້ອງການລົບເນື້ອໃນນີ້ແມ່ນບໍ່?', async id => { await run(sb.from('posts').delete().eq('id', id)); await loadPublic(); draw(); }]
};
function viewBill(id) {
  const b = by(db.bills, id), facts = [['ລະຫັດບັດ', b.code], ['ຊື່ສັດ', nm(db.animals, b.animal_id)], ['ເຈົ້າຂອງສັດ', b.owner_name], ['ທີ່ຢູ່', place(b)], ['ສະຖານະການປິ່ນປົວ', nm(db.options, b.status_id), 1], ['ວັນທີບັນທຶກ', when(b.created_at, true)]];
  openForm('ລາຍລະອຽດຂໍ້ມູນການປິ່ນປົວສັດ', `<dl class="facts">${facts.map(f => `<div><dt>${f[0]}:</dt> <dd>${f[2] ? badge('info', f[1]) : esc(f[1])}</dd></div>`).join('')}</dl><h3 class="blue">ລາຍການຢາທີ່ໃຊ້:</h3>${table([['ຊື່ຢາ'], ['ຈຳນວນ'], ['Dose'], ['ຈຳນວນຄັ້ງ']], db.items.filter(i => String(i.bill_id) === id).map(i => [`<b>${esc(nm(db.medicines, i.medicine_id))}</b>`, esc(i.qty), esc(i.dose), esc(i.times)]), 'ບໍ່ມີລາຍການຢາ')}`, null, { size: 'lg', tone: 'info', icon: 'file-medical' });
}
function csv(key) {
  const names = { category_id: db.options, type_id: db.options, status_id: db.options, animal_id: db.animals, medicine_id: db.medicines, district_id: db.districts, province_id: db.provinces };
  const rows = db[key]; if (!rows.length) return toast('ຕາຕະລາງນີ້ຍັງຫວ່າງ');
  const cols = Object.keys(rows[0]);
  /* ຂໍ້ຄວາມທີ່ຂຶ້ນຕົ້ນດ້ວຍ = + - @ ຖືກໃສ່ ' ເພື່ອບໍ່ໃຫ້ Excel ເຮັດວຽກເປັນສູດ */
  const cell = v => { let s = String(v ?? ''); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const text = [cols.map(c => cell(c.replace(/_id$/, names[c] ? '_name' : '_id'))), ...rows.map(r => cols.map(c => cell(names[c] ? nm(names[c], r[c]) : r[c])))].map(r => r.join(',')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv' })); a.download = `${key}-${db.today}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ========== ເສັ້ນທາງ ແລະ ເຫດການ ========== */
const page = () => { const p = location.hash.slice(1) || 'home'; if (!Object.hasOwn(PAGES, p)) return 'home'; if (['manage', 'account'].includes(p) && !db) return 'login'; if (['login', 'register'].includes(p) && db) return 'manage'; return p; };
function paintCharts(animate) {
  charts.forEach(c => c.destroy()); charts = [];
  if (page() !== 'manage' || tab !== 'dash') return;
  const add = (id, cfg) => { if ($(id)) charts.push(new window.Chart($(id), cfg)); };
  const { st, lv } = dashData, still = !animate || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const base = { responsive: true, maintainAspectRatio: false, ...(still && { animation: false }) };
  window.Chart.defaults.font.family = '"Noto Sans Lao", "Phetsarath OT", sans-serif';
  add('chartTreatment', { type: 'doughnut', data: { labels: st.map(s => s.name), datasets: [{ data: st.map(s => s.n), backgroundColor: st.map(s => s.color) }] }, options: base });
  add('chartStock', { type: 'bar', data: { labels: ['ຢາຍັງພຽງພໍ', 'ຢາໃກ້ໝົດ', 'ຢາໝົດແລ້ວ'], datasets: [{ label: 'ຈຳນວນລາຍການຢາ', data: [lv.g, lv.a, lv.r], backgroundColor: ['#10b981', '#f59e0b', '#ef4444'] }] }, options: { ...base, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } } });
}
function draw(animate = true) {
  const now = page(), link = (p, t, cls = '') => `<a href="#${p}" class="${cls}"${p === now ? ' aria-current="page"' : ''}>${t}</a>`;
  document.title = info.name;
  $('head').innerHTML = `<a class="name" href="#home">${icon('staff-snake')}<span><b>${esc(info.name)}</b><small>Veterinary & Pharmacy Management System</small></span></a><div>${link('home', 'ໜ້າຫຼັກ')}${link('about', 'ກ່ຽວກັບເຮົາ')}${link('products', 'ບໍລິການ ແລະ ສິນຄ້າ')}${link('news', 'ຂ່າວສານ')}${db ? link('manage', 'ລະບົບຈັດການ') + link('account', 'ບັນຊີຮ້ານ') : link('login', 'ເຂົ້າລະບົບ') + link('register', 'ລົງທະບຽນ', 'main')}</div>${now === 'manage' ? `<span class="ready">${icon('circle')}ລະບົບພ້ອມໃຊ້ງານ</span>` : ''}`;
  $('view').innerHTML = PAGES[now]();
  $('foot').textContent = `${info.name} | Veterinary Management System${info.phone ? ' · ໂທ ' + info.phone : ''}`;
  paintCharts(animate);
}
async function loadPublic() {
  const [i, p, g] = await Promise.all([run(sb.from('site_info').select('name,about,phone,email,address').single()), run(sb.from('posts').select('*').order('created_at', { ascending: false })), run(sb.rpc('public_products'))]);
  info = i; posts = p; goods = g;
}
async function enter(session) { user = session?.user || null; db = null; if (user) await loadShop(); await loadPublic(); }

const FORMS = {
  async login(fd) { const r = await run(sb.auth.signInWithPassword({ email: fd.get('email').trim(), password: fd.get('password') })); await enter(r.session); location.hash = 'manage'; draw(); },
  async register(fd) {
    const r = await run(sb.auth.signUp({ email: fd.get('email').trim(), password: fd.get('password'), options: { data: { shop_name: fd.get('shop_name').trim() } } }));
    if (r.session) { await enter(r.session); location.hash = 'manage'; draw(); toast('ລົງທະບຽນສຳເລັດ'); }
    else $('view').innerHTML = '<div class="page"><h1>ກວດອີເມວຂອງທ່ານ</h1><p>ກົດລິ້ງຢືນຢັນໃນອີເມວ ແລ້ວກັບມາເຂົ້າລະບົບ.</p></div>';
  },
  async shop(fd) { await change(sb.from('shops').update({ name: fd.get('name').trim(), phone: fd.get('phone').trim(), address: fd.get('address').trim(), is_public: fd.has('is_public') }).eq('id', db.shop.id)); await loadPublic(); toast('ບັນທຶກສຳເລັດ'); },
  async password(fd, form) { await run(sb.auth.updateUser({ password: fd.get('password') })); form.reset(); toast('ປ່ຽນລະຫັດຜ່ານແລ້ວ'); },
  async site(fd) { await run(sb.from('site_info').update(Object.fromEntries(fd)).eq('id', true)); await loadPublic(); draw(); toast('ບັນທຶກສຳເລັດ'); }
};
document.addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target, inDialog = form.closest('dialog'), box = form.querySelector('.err'), go = form.querySelector('button.main, button:not([type=button])');
  const job = inDialog ? onSave : FORMS[form.dataset.form]; if (!job || go.disabled) return;
  box.hidden = true; go.disabled = true;
  try { await job(new FormData(form), form); if (inDialog) { $('dlg').close(); toast('ບັນທຶກສຳເລັດ'); } }
  catch (x) { box.textContent = x.message; box.hidden = false; }
  finally { go.disabled = false; }
});
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tab) { tab = b.dataset.tab; if (page() === 'manage') draw(); else location.hash = 'manage'; scrollTo(0, 0); return; }
  const { act, id, kind } = b.dataset; if (!act) return;
  const [verb, what] = act.split('-');
  if (act === 'logout') { await sb.auth.signOut(); user = db = null; tab = 'dash'; filters = {}; location.hash = 'home'; draw(); }
  else if (act === 'close') $('dlg').close();
  else if (act === 'add-row') $('rows').insertAdjacentHTML('beforeend', medRow());
  else if (act === 'rm-row') b.closest('.med').remove();
  else if (act === 'view-bill') viewBill(id);
  else if (act === 'csv') csv(id);
  else if (verb === 'edit') EDIT[what](id, kind);
  else if (verb === 'del') openForm('ຢືນຢັນການລົບ', `<p>${DEL[what][0]}</p>`, () => DEL[what][1](id), { size: 'sm', tone: 'danger', ok: 'ລົບ' });
});
function onFilter(e) {
  const k = e.target.dataset.f; if (!k) return;
  filters[k] = e.target.value; if (k === 'bp') filters.bd = '';
  const pos = e.target.type === 'search' ? e.target.selectionStart : null; draw(false);
  const again = document.querySelector(`[data-f="${k}"]`); again.focus(); if (pos !== null) again.setSelectionRange(pos, pos);
}
document.addEventListener('input', e => { if (e.target.type === 'search' && !e.isComposing) onFilter(e); });
document.addEventListener('compositionend', e => { if (e.target.type === 'search') onFilter(e); });
document.addEventListener('change', e => { if (e.target.tagName === 'SELECT') onFilter(e); if (e.target.name === 'province') e.target.form.elements.district_id.innerHTML = distOpts(e.target.value); });
addEventListener('hashchange', () => { if ($('dlg').open) $('dlg').close(); draw(); scrollTo(0, 0); });
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && db) { user = db = null; draw(); } });
sb.auth.getSession().then(r => enter(r.data.session)).catch(x => toast(x.message)).finally(() => draw());
}
