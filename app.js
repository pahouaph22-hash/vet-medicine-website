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

let user = null, info = { name: 'ລະບົບຈັດການຢາສັດ', about: '', phone: '', email: '', address: '' };
let db = null, posts = [], goods = [], tab = 'dash', filters = {}, onSave = null, toastTimer = 0, busy = 0;

function toast(msg) { $('toast').textContent = msg; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3500); }
function explain(e) {
  const m = String(e?.message || e), c = e?.code;
  if (c === '23503') return /delete|still referenced/.test(m + (e.details || '')) ? 'ລຶບບໍ່ໄດ້ ເພາະຍັງຖືກໃຊ້ຢູ່ໃນຂໍ້ມູນອື່ນ' : 'ຂໍ້ມູນທີ່ເລືອກບໍ່ຖືກຕ້ອງ';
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
const editDel = (what, id, kind) => btn('edit-' + what, id, 'ແກ້ໄຂ', '', kind) + btn('del-' + what, id, 'ລຶບ', 'bad', kind);
const top = (title, act, text) => `<div class="top"><h2>${esc(title)}</h2>${act ? btn(act, '', text, 'main') : ''}</div>`;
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
const bars = rows => { const max = Math.max(1, ...rows.map(r => r[1])); return rows.map(r => `<div class="bar"><span>${esc(r[0])}</span><span><i style="width:${r[1] / max * 100}%;${r[2] ? 'background:' + r[2] : ''}"></i></span><b>${r[1]}</b></div>`).join(''); };

/* ========== ໜ້າສາທາລະນະ ========== */
const SHELF = `<svg viewBox="0 0 600 400" role="img" aria-label="ຊັ້ນວາງຢາສັດ">
<rect x="20" y="24" width="580" height="376" rx="10" fill="#0d382d"/><g fill="#256b58"><rect x="20" y="178" width="580" height="12"/><rect x="20" y="352" width="580" height="12"/></g>
<g><rect x="62" y="82" width="70" height="96" rx="8" fill="#dff3b9"/><rect x="76" y="62" width="42" height="22" rx="4" fill="#fff"/><rect x="62" y="112" width="70" height="36" fill="#fff"/><path d="M97 118v24M85 130h24" stroke="#14493c" stroke-width="7"/>
<rect x="154" y="104" width="50" height="74" rx="7" fill="#f3b54a"/><rect x="164" y="88" width="30" height="18" rx="3" fill="#fff"/><rect x="154" y="126" width="50" height="26" fill="#fff"/>
<rect x="226" y="104" width="50" height="74" rx="7" fill="#f3b54a"/><rect x="236" y="88" width="30" height="18" rx="3" fill="#fff"/><rect x="226" y="126" width="50" height="26" fill="#fff"/>
<rect x="308" y="96" width="120" height="82" rx="4" fill="#fff"/><rect x="308" y="96" width="120" height="22" fill="#e4634f"/><path d="M324 134h62M324 150h88M324 164h48" stroke="#9db3ab" stroke-width="6"/>
<rect x="456" y="70" width="86" height="108" rx="10" fill="#7fc4b0"/><rect x="474" y="50" width="50" height="22" rx="4" fill="#fff"/><rect x="456" y="104" width="86" height="42" fill="#fff"/><path d="M470 118h58M470 132h38" stroke="#14493c" stroke-width="6"/></g>
<g><rect x="58" y="258" width="130" height="94" rx="4" fill="#dff3b9"/><rect x="58" y="258" width="130" height="24" fill="#8fc31f"/><path d="M74 302h70M74 320h96" stroke="#14493c" stroke-width="6"/>
<g fill="#fff"><ellipse cx="282" cy="318" rx="25" ry="21"/><ellipse cx="250" cy="286" rx="11" ry="15"/><ellipse cx="272" cy="272" rx="11" ry="16"/><ellipse cx="296" cy="273" rx="11" ry="16"/><ellipse cx="317" cy="289" rx="11" ry="15"/></g>
<rect x="362" y="244" width="62" height="108" rx="8" fill="#e4634f"/><rect x="374" y="224" width="38" height="22" rx="4" fill="#fff"/><rect x="362" y="280" width="62" height="36" fill="#fff"/><path d="M393 285v26M380 298h26" stroke="#e4634f" stroke-width="7"/>
<rect x="446" y="270" width="104" height="82" rx="4" fill="#fff"/><rect x="446" y="270" width="104" height="22" fill="#f3b54a"/><path d="M462 310h60M462 326h72" stroke="#9db3ab" stroke-width="6"/></g></svg>`;
const goodsHtml = list => list.length ? `<div class="goods">${list.map(g => `<article><h3>${esc(g.name)}</h3><small>${esc(g.category)} / ${esc(g.type)}</small><b>${money(g.price)} ກີບ</b><span>${g.in_stock ? tag('g', 'ມີສິນຄ້າ') : tag('r', 'ສິນຄ້າໝົດ')}</span><small>${esc(g.shop)}${g.phone ? ' · ໂທ ' + esc(g.phone) : ''}${g.address ? '<br>' + esc(g.address) : ''}</small></article>`).join('')}</div>` : '<p class="none">ຍັງບໍ່ມີສິນຄ້າທີ່ເປີດສະແດງ</p>';
const postHtml = list => list.map(p => `<article class="post"><h3>${esc(p.title)} ${p.published ? '' : tag('a', 'ຮ່າງ')}</h3><time>${when(p.created_at)}</time><p class="body">${esc(p.body)}</p></article>`).join('');
const live = k => posts.filter(p => p.kind === k && p.published);
const PAGES = {
  home: () => `<div class="hero"><div><h1>ຮູ້ວ່າຢາຍັງເຫຼືອເທົ່າໃດ ແລະ ໝົດອາຍຸເມື່ອໃດ</h1><p>ລະບົບຈັດການຢາ ແລະ ການປິ່ນປົວສັດ ສຳລັບຮ້ານຂາຍຢາສັດ ແລະ ຄລີນິກ.</p>${user ? '<a class="main" href="#manage">ເປີດລະບົບຈັດການ</a>' : '<a class="main" href="#register">ລົງທະບຽນຮ້ານ</a><a class="ghost" href="#login">ເຂົ້າລະບົບ</a>'}</div>${SHELF}</div>
    <div class="page"><section><h2>ສິ່ງທີ່ເຮັດໄດ້</h2><div class="feat"><div><h3>ຕັດສະຕັອກອັດຕະໂນມັດ</h3><p>ບັນທຶກບິນປິ່ນປົວ, ຈຳນວນຢາຫຼຸດໃຫ້ເອງ. ແກ້ ຫຼື ລຶບບິນ, ຢາຖືກຄືນ.</p></div><div><h3>ເຕືອນຢາໃກ້ໝົດອາຍຸ</h3><p>ເຫັນລ່ວງໜ້າ ${SOON} ມື້ ແລະ ຈ່າຍຢາທີ່ໝົດອາຍຸແລ້ວບໍ່ໄດ້.</p></div><div><h3>ຂໍ້ມູນແຍກແຕ່ລະຮ້ານ</h3><p>ແຕ່ລະບັນຊີເຫັນສະເພາະຢາ ແລະ ບິນຂອງຮ້ານຕົນ.</p></div></div></section>
    ${goods.length ? `<section><h2>ສິນຄ້າຫຼ້າສຸດ</h2>${goodsHtml(goods.slice(0, 4))}</section>` : ''}${live('news').length ? `<section><h2>ຂ່າວສານຫຼ້າສຸດ</h2>${postHtml(live('news').slice(0, 2))}</section>` : ''}</div>`,
  about: () => `<div class="page"><h1>ກ່ຽວກັບເຮົາ</h1>${info.about ? `<p class="body" style="max-width:760px">${esc(info.about)}</p>` : '<p class="none">ຍັງບໍ່ໄດ້ຕື່ມຂໍ້ມູນ</p>'}
    ${info.phone || info.email || info.address ? `<section style="margin-top:36px"><h2>ຕິດຕໍ່</h2><p class="body">${[['ໂທ', info.phone], ['ອີເມວ', info.email], ['ທີ່ຢູ່', info.address]].filter(x => x[1]).map(x => x[0] + ': ' + esc(x[1])).join('\n')}</p></section>` : ''}</div>`,
  products: () => { const q = filters.gq; return `<div class="page"><h1>ບໍລິການ ແລະ ສິນຄ້າ</h1>${live('service').length ? `<section><h2>ບໍລິການ</h2>${postHtml(live('service'))}</section>` : ''}
    <section><h2>ສິນຄ້າ</h2><div class="tools">${search('gq', 'ຄົ້ນຫາຊື່ຢາ, ໝວດ ຫຼື ຮ້ານ')}</div>${goodsHtml(goods.filter(g => !q || has(g.name + ' ' + g.category + ' ' + g.shop, q)))}<p>ກ່ອນໃຊ້ຢາ ໃຫ້ອ່ານສະຫຼາກ ແລະ ປຶກສາສັດຕະວະແພດ.</p></section></div>`; },
  news: () => `<div class="page"><h1>ຂ່າວສານ ແລະ ບົດຄວາມ</h1>${postHtml(live('news')) || '<p class="none">ຍັງບໍ່ມີຂ່າວສານ</p>'}</div>`,
  login: () => authPage(false), register: () => authPage(true),
  account: () => `<div class="page" style="max-width:720px"><h1>ບັນຊີຮ້ານ</h1><form data-form="shop" class="stackform">${field('name', 'ຊື່ຮ້ານ', db.shop.name, 'required maxlength="120"')}${field('phone', 'ເບີໂທ', db.shop.phone, 'type="tel" maxlength="40"')}${field('address', 'ທີ່ຢູ່', db.shop.address, 'maxlength="300"')}
    ${check('is_public', 'ເປີດໃຫ້ຄົນທົ່ວໄປເຫັນຊື່ຮ້ານ, ເບີໂທ, ທີ່ຢູ່ ແລະ ຢາທີ່ເລືອກສະແດງ', db.shop.is_public)}${err}<div><button class="main">ບັນທຶກ</button></div></form>
    <section style="margin-top:48px"><h2>ປ່ຽນລະຫັດຜ່ານ</h2><form data-form="password" class="stackform"><input type="hidden" autocomplete="username" value="${esc(user.email)}">${field('password', 'ລະຫັດຜ່ານໃໝ່', '', 'type="password" minlength="8" autocomplete="new-password" required')}${err}<div><button>ປ່ຽນລະຫັດຜ່ານ</button></div></form></section>
    <section style="margin-top:48px"><p>ເຂົ້າລະບົບດ້ວຍ ${esc(user.email)}</p>${btn('logout', '', 'ອອກຈາກລະບົບ', 'bad')}</section></div>`,
  manage: () => `<div id="app"><aside id="side"><h1>${esc(db.shop.name)}</h1><nav id="nav" aria-label="ລະບົບຈັດການ">${TABS.filter(t => t[0] !== 'site' || db.admin).map(t => `<button type="button" data-tab="${t[0]}"${t[0] === tab ? ' aria-current="page"' : ''}>${t[1]}</button>`).join('')}</nav></aside><main class="work">${VIEWS[tab]()}</main></div>`
};
function authPage(reg) {
  return `<div class="page"><div class="auth"><div class="seg"><a href="#login"${reg ? '' : ' aria-current="page"'}>ເຂົ້າລະບົບ</a><a href="#register"${reg ? ' aria-current="page"' : ''}>ລົງທະບຽນ</a></div><form data-form="${reg ? 'register' : 'login'}">${reg ? field('shop_name', 'ຊື່ຮ້ານ', '', 'required maxlength="120" autocomplete="organization"') : ''}
    ${field('email', 'ອີເມວ', '', 'type="email" required autocomplete="email"')}${field('password', reg ? 'ລະຫັດຜ່ານ (ຢ່າງໜ້ອຍ 8 ຕົວ)' : 'ລະຫັດຜ່ານ', '', `type="password" required ${reg ? 'minlength="8" autocomplete="new-password"' : 'autocomplete="current-password"'}`)}${err}<button class="main">${reg ? 'ລົງທະບຽນ' : 'ເຂົ້າລະບົບ'}</button></form></div></div>`;
}

/* ========== ລະບົບຈັດການ (DBMS) ========== */
const TABS = [['dash', 'Dashboard'], ['bill', 'ການປິ່ນປົວ'], ['med', 'ຢາ'], ['animal', 'ສັດ'], ['dist', 'ແຂວງ ແລະ ເມືອງ'], ['option', 'ຕົວເລືອກ'], ['data', 'ຖານຂໍ້ມູນ'], ['site', 'ເນື້ອຫາເວັບ']];
const KINDS = [['category', 'ໝວດຢາ'], ['medtype', 'ປະເພດຢາ'], ['animaltype', 'ປະເພດສັດ'], ['status', 'ສະຖານະການປິ່ນປົວ']];
const opts = k => db.options.filter(o => o.kind === k);
const by = (list, id) => list.find(r => String(r.id) === String(id));
const nm = (list, id) => by(list, id)?.name ?? '-';
const level = m => m.qty <= 0 ? 'r' : m.qty < LOW ? 'a' : 'g';
const LEVEL = { g: 'ຍັງພຽງພໍ', a: 'ໃກ້ໝົດ', r: 'ໝົດແລ້ວ' };
function expiry(m) {
  if (!m.exp_date) return ['', 'ບໍ່ມີວັນໝົດອາຍຸ', 'none'];
  const left = Math.round((Date.parse(m.exp_date) - Date.parse(db.today)) / 864e5);
  return left < 0 ? ['r', 'ໝົດອາຍຸແລ້ວ', 'expired'] : left <= SOON ? ['a', `ໝົດອາຍຸໃນ ${left} ມື້`, 'soon'] : ['', '', 'ok'];
}
const place = b => { const d = by(db.districts, b.district_id); return `${b.village}, ${d?.name ?? '-'}, ${nm(db.provinces, d?.province_id)}`; };
const TABLES = [['medicines', 'ຢາ'], ['bills', 'ບິນປິ່ນປົວ'], ['items', 'ລາຍການຢາໃນບິນ'], ['animals', 'ສັດ'], ['districts', 'ເມືອງ'], ['options', 'ຕົວເລືອກ'], ['movements', 'ປະຫວັດສະຕັອກ (200 ຫຼ້າສຸດ)']];
const EXPIRY_OPTS = [{ id: 'expired', name: 'ໝົດອາຍຸແລ້ວ' }, { id: 'soon', name: 'ໃກ້ໝົດອາຍຸ' }, { id: 'none', name: 'ບໍ່ມີວັນໝົດອາຍຸ' }];
const eq = (f, v) => !f || String(v) === String(f);

const VIEWS = {
  dash() {
    const f = filters, meds = db.medicines.filter(m => m.active && eq(f.dc, m.category_id) && eq(f.dt, m.type_id));
    const ids = new Set(meds.map(m => m.id)), hit = new Set(db.items.filter(i => ids.has(i.medicine_id)).map(i => i.bill_id));
    const bills = db.bills.filter(b => eq(f.da, by(db.animals, b.animal_id)?.type_id) && (!(f.dc || f.dt) || hit.has(b.id)));
    const lv = { g: 0, a: 0, r: 0 }, ex = { expired: 0, soon: 0 };
    meds.forEach(m => { lv[level(m)]++; const e = expiry(m)[2]; if (e in ex) ex[e]++; });
    const kpi = [['ຢາທັງໝົດ', meds.length], ['ຍັງພຽງພໍ', lv.g], ['ໃກ້ໝົດ', lv.a, 'a'], ['ໝົດແລ້ວ', lv.r, 'r'], ['ໝົດອາຍຸແລ້ວ', ex.expired, 'r'], ['ໃກ້ໝົດອາຍຸ', ex.soon, 'a']];
    const warn = meds.filter(m => level(m) !== 'g' || ['expired', 'soon'].includes(expiry(m)[2])).sort((a, b) => (a.exp_date || '9999').localeCompare(b.exp_date || '9999'));
    const st = opts('status'), used = db.animals.filter(a => bills.some(b => b.animal_id === a.id));
    return top('Dashboard') + `<div class="tools">${pick('da', opts('animaltype'), 'ທຸກປະເພດສັດ')}${pick('dc', opts('category'), 'ທຸກໝວດຢາ')}${pick('dt', opts('medtype'), 'ທຸກປະເພດຢາ')}</div>
      <div class="kpi">${kpi.map(k => `<div class="${k[1] && k[2] || ''}"><b>${k[1]}</b>${k[0]}</div>`).join('')}</div>
      <h3 class="sec">ຢາທີ່ຕ້ອງກວດ</h3>${table([['ຊື່ຢາ'], ['ຈຳນວນ', 'n'], ['ວັນໝົດອາຍຸ'], ['ສາເຫດ']], warn.map(m => [`<b>${esc(m.name)}</b>`, esc(m.qty), `<span style="white-space:nowrap">${esc(m.exp_date || "-")}</span>`, `<span>${level(m) !== 'g' ? tag(level(m), LEVEL[level(m)]) : ''}${tag(...expiry(m))}</span>`]), 'ບໍ່ມີຢາທີ່ຕ້ອງກວດ')}
      <div class="two" style="margin-top:36px"><section><h3>ຜົນການປິ່ນປົວ (${bills.length} ບິນ)</h3>${bars(st.map(s => [s.name, bills.filter(b => b.status_id === s.id).length]))}</section><section><h3>ສະຕັອກຢາ (ລາຍການ)</h3>${bars([['ຍັງພຽງພໍ', lv.g, '#1d7a50'], ['ໃກ້ໝົດ', lv.a, '#d99100'], ['ໝົດແລ້ວ', lv.r, '#b3261e']])}</section></div>
      <h3 class="sec">ການປິ່ນປົວແຍກຕາມສັດ</h3>${table([['ສັດ'], ['ທັງໝົດ', 'n'], ...st.map(s => [s.name, 'n'])], used.map(a => { const mine = bills.filter(b => b.animal_id === a.id); return [`<b>${esc(a.name)}</b>`, mine.length, ...st.map(s => mine.filter(b => b.status_id === s.id).length)]; }), 'ຍັງບໍ່ມີການປິ່ນປົວ')}`;
  },
  bill() {
    const f = filters, rows = db.bills.filter(b => { const d = by(db.districts, b.district_id); return eq(f.bs, b.status_id) && eq(f.bd, b.district_id) && eq(f.bp, d?.province_id) && (!f.bq || has(`${b.code} ${b.owner_name} ${nm(db.animals, b.animal_id)}`, f.bq)); });
    const need = [!db.animals.length && 'ສັດ', !db.districts.length && 'ເມືອງ'].filter(Boolean);
    return top('ການປິ່ນປົວ ແລະ ຈ່າຍຢາ', 'edit-bill', 'ເພີ່ມບິນໃໝ່') + (need.length ? `<p class="note">ກ່ອນເພີ່ມບິນ ໃຫ້ເພີ່ມ${need.join(' ແລະ ')}ກ່ອນ.</p>` : '') +
      `<div class="tools">${search('bq', 'ຄົ້ນຫາເຈົ້າຂອງ, ສັດ, ID')}${pick('bp', db.provinces, 'ທຸກແຂວງ')}${pick('bd', f.bp ? db.districts.filter(d => eq(f.bp, d.province_id)) : [], 'ທຸກເມືອງ')}${pick('bs', opts('status'), 'ທຸກສະຖານະ')}</div>` +
      table([['ID'], ['ສັດ'], ['ເຈົ້າຂອງ'], ['ທີ່ຢູ່'], ['ສະຖານະ'], ['ວັນທີ'], ['', 'act']], rows.map(b => [`<b>${esc(b.code)}</b>`, esc(nm(db.animals, b.animal_id)), esc(b.owner_name), esc(place(b)), tag('', nm(db.options, b.status_id)), when(b.created_at), btn('view-bill', b.id, 'ເບິ່ງ') + editDel('bill', b.id)]), 'ບໍ່ພົບບິນ');
  },
  med() {
    const f = filters, rows = db.medicines.filter(m => (!f.mq || has(m.name + ' ' + m.code, f.mq)) && eq(f.ms, level(m)) && eq(f.mc, m.category_id) && eq(f.me, expiry(m)[2]));
    return top('ຢາ', 'edit-med', 'ເພີ່ມຢາໃໝ່') + `<div class="tools">${search('mq', 'ຄົ້ນຫາຊື່ຢາ ຫຼື ID')}${pick('ms', Object.entries(LEVEL).map(([id, name]) => ({ id, name })), 'ທຸກສະຖານະສະຕັອກ')}${pick('mc', opts('category'), 'ທຸກໝວດ')}${pick('me', EXPIRY_OPTS, 'ທຸກວັນໝົດອາຍຸ')}</div>` +
      table([['ຊື່ຢາ'], ['ໝວດ / ປະເພດ'], ['ລາຄາ (ກີບ)', 'n'], ['ຈຳນວນ', 'n'], ['ວັນໝົດອາຍຸ'], ['ສະຖານະ'], ['', 'act']], rows.map(m => [`<span><b>${esc(m.name)}</b><small>${esc(m.code)}${m.is_public ? ' · ສະແດງໃນໜ້າສິນຄ້າ' : ''}</small></span>`, esc(nm(db.options, m.category_id) + ' / ' + nm(db.options, m.type_id)), money(m.price), esc(m.qty), `<span style="white-space:nowrap">${esc(m.exp_date || "-")}</span>`,
        `<span>${m.active ? '' : tag('', 'ປິດໃຊ້ງານ')}${tag(level(m), LEVEL[level(m)])}${tag(...expiry(m))}${m.instruction ? '' : tag('a', 'ວິທີໃຊ້: UNVERIFIED')}</span>`, editDel('med', m.id)]), 'ບໍ່ພົບຢາ');
  },
  animal() {
    const f = filters, rows = db.animals.filter(a => (!f.aq || has(a.name, f.aq)) && eq(f.at, a.type_id));
    return top('ສັດ', 'edit-animal', 'ເພີ່ມສັດໃໝ່') + `<div class="tools">${search('aq', 'ຄົ້ນຫາຊື່ສັດ')}${pick('at', opts('animaltype'), 'ທຸກປະເພດສັດ')}</div>` +
      table([['ຊື່ສັດ / ສາຍພັນ'], ['ປະເພດ'], ['', 'act']], rows.map(a => [`<b>${esc(a.name)}</b>`, esc(nm(db.options, a.type_id)), editDel('animal', a.id)]), 'ບໍ່ພົບສັດ');
  },
  dist() {
    const f = filters, rows = db.districts.filter(d => (!f.dq || has(d.name, f.dq)) && eq(f.dp, d.province_id));
    return top('ແຂວງ ແລະ ເມືອງ', 'edit-dist', 'ເພີ່ມເມືອງ') + `<p>ມີ 18 ແຂວງ (ລວມນະຄອນຫຼວງ) ໃຫ້ແລ້ວ. ເພີ່ມສະເພາະເມືອງທີ່ຮ້ານໃຊ້.</p><div class="tools">${search('dq', 'ຄົ້ນຫາເມືອງ')}${pick('dp', db.provinces, 'ທຸກແຂວງ')}</div>` +
      table([['ເມືອງ'], ['ແຂວງ'], ['', 'act']], rows.map(d => [`<b>${esc(d.name)}</b>`, esc(nm(db.provinces, d.province_id)), editDel('dist', d.id)]), 'ບໍ່ພົບເມືອງ');
  },
  option: () => top('ຕົວເລືອກ') + `<div class="two">${KINDS.map(k => `<section><div class="top"><h3>${k[1]}</h3>${btn('edit-option', '', 'ເພີ່ມ', 'main', k[0])}</div>${table([['ຊື່'], ['', 'act']], opts(k[0]).map(o => [`<b>${esc(o.name)}</b>`, editDel('option', o.id, k[0])]))}</section>`).join('')}</div>`,
  data: () => top('ຖານຂໍ້ມູນ') + '<p>ດາວໂຫຼດແຕ່ລະຕາຕະລາງເປັນ CSV ເພື່ອສຳຮອງ ຫຼື ເປີດໃນ Excel.</p>' + table([['ຕາຕະລາງ'], ['ຈຳນວນແຖວ', 'n'], ['', 'act']], TABLES.map(t => [`<b>${t[1]}</b>`, db[t[0]].length, btn('csv', t[0], 'ດາວໂຫຼດ CSV')])) +
    '<h3 class="sec" style="margin-top:40px">ປະຫວັດສະຕັອກຫຼ້າສຸດ</h3>' + table([['ເວລາ'], ['ຢາ'], ['ເຂົ້າ / ອອກ', 'n'], ['ເຫດຜົນ']], db.movements.slice(0, 50).map(m => [when(m.created_at, true), `<b>${esc(nm(db.medicines, m.medicine_id))}</b>`, (m.qty > 0 ? '+' : '') + esc(m.qty), esc(m.reason)])),
  site: () => top('ເນື້ອຫາເວັບ') + `<form data-form="site" class="grid" style="max-width:820px">${field('name', 'ຊື່ເວັບໄຊ', info.name, 'required maxlength="120"', 'full')}${area('about', 'ກ່ຽວກັບເຮົາ', info.about, 'rows="6"')}${field('phone', 'ເບີໂທ', info.phone)}${field('email', 'ອີເມວ', info.email, 'type="email"')}${field('address', 'ທີ່ຢູ່', info.address, '', 'full')}<div class="full">${err}<button class="main">ບັນທຶກ</button></div></form>` +
    [['service', 'ບໍລິການ'], ['news', 'ຂ່າວສານ ແລະ ບົດຄວາມ']].map(k => `<section style="margin-top:44px"><div class="top"><h3>${k[1]}</h3>${btn('edit-post', '', 'ເພີ່ມ', 'main', k[0])}</div>${table([['ຫົວຂໍ້'], ['ສະຖານະ'], ['ວັນທີ'], ['', 'act']], posts.filter(p => p.kind === k[0]).map(p => [`<b>${esc(p.title)}</b>`, p.published ? tag('g', 'ເຜີຍແຜ່ແລ້ວ') : tag('a', 'ຮ່າງ'), when(p.created_at), editDel('post', p.id, k[0])]))}</section>`).join('')
};

/* ========== ຟອມ ========== */
function openForm(title, body, save, o = {}) {
  const d = $('dlg'); d.className = o.small ? 'small' : '';
  d.innerHTML = `<form><h2>${esc(title)}</h2>${body}${err}<div class="end">${btn('close', '', save ? 'ຍົກເລີກ' : 'ປິດ')}${save ? `<button class="main ${o.bad ? 'bad' : ''}">${o.ok || 'ບັນທຶກ'}</button>` : ''}</div></form>`;
  onSave = save; if (!d.open) d.showModal();
}
const upsert = (name, id, row) => id ? sb.from(name).update(row).eq('id', id) : sb.from(name).insert(row);
let billOld = {};
function medRow(i) {
  const list = db.medicines.filter(m => m.id in billOld || (m.active && m.qty > 0 && expiry(m)[2] !== 'expired')).map(m => ({ id: m.id, name: `${m.name} (ໃຊ້ໄດ້ ${Math.round((m.qty + (billOld[m.id] || 0)) * 1000) / 1000})` }));
  return `<div class="med">${select('medicine_id', 'ຢາ', optionsOf(list, i?.medicine_id, 'ເລືອກຢາ'))}${field('qty', 'ຈຳນວນ', i?.qty ?? 1, 'type="number" min="0.001" step="any" required')}${field('dose', 'Dose', i?.dose, 'required maxlength="200" placeholder="5 mL"')}${field('times', 'ຈຳນວນຄັ້ງ', i?.times, 'required maxlength="200" placeholder="1 ຄັ້ງ/ມື້"')}${btn('rm-row', '', 'ລຶບ', 'bad')}</div>`;
}
const distOpts = (prov, val) => optionsOf(prov ? db.districts.filter(d => eq(prov, d.province_id)) : [], val, 'ເລືອກເມືອງ');
const EDIT = {
  bill(id) {
    const b = by(db.bills, id) || {}, items = db.items.filter(i => String(i.bill_id) === id), prov = by(db.districts, b.district_id)?.province_id;
    billOld = {}; items.forEach(i => { billOld[i.medicine_id] = (billOld[i.medicine_id] || 0) + i.qty; });
    openForm(id ? 'ແກ້ໄຂບິນ ' + b.code : 'ເພີ່ມບິນປິ່ນປົວ', `<div class="grid">${select('animal_id', 'ສັດ', optionsOf(db.animals, b.animal_id, 'ເລືອກສັດ'))}${select('status_id', 'ສະຖານະ', optionsOf(opts('status'), b.status_id, 'ເລືອກສະຖານະ'))}${field('owner_name', 'ເຈົ້າຂອງສັດ', b.owner_name, 'required maxlength="200"')}${field('village', 'ບ້ານ', b.village, 'required maxlength="200"')}${select('province', 'ແຂວງ', optionsOf(db.provinces, prov, 'ເລືອກແຂວງ'))}${select('district_id', 'ເມືອງ', distOpts(prov, b.district_id))}</div>
      <div class="top" style="margin:24px 0 8px"><h3>ຢາທີ່ໃຊ້</h3>${btn('add-row', '', 'ເພີ່ມລາຍການຢາ')}</div><div id="rows">${id ? items.map(medRow).join('') : medRow()}</div>`, fd => {
      const g = k => fd.getAll(k), p = Object.fromEntries(['animal_id', 'status_id', 'owner_name', 'village', 'district_id'].map(k => [k, fd.get(k)]));
      return change(sb.rpc('save_bill', { p: { ...p, id, items: g('medicine_id').map((m, i) => ({ medicine_id: m, qty: g('qty')[i], dose: g('dose')[i], times: g('times')[i] })) } }));
    });
  },
  med(id) {
    const m = by(db.medicines, id) || { active: true };
    openForm(id ? 'ແກ້ໄຂຢາ ' + m.code : 'ເພີ່ມຢາໃໝ່', `<div class="grid">${field('name', 'ຊື່ຢາ (generic name ແລະ ຄວາມແຮງ)', m.name, 'required maxlength="200"', 'full')}${select('category_id', 'ໝວດ', optionsOf(opts('category'), m.category_id, 'ເລືອກໝວດ'))}${select('type_id', 'ປະເພດ', optionsOf(opts('medtype'), m.type_id, 'ເລືອກປະເພດ'))}${field('price', 'ລາຄາ (ກີບ)', m.price, 'type="number" min="0" step="any" required')}${field('qty', 'ຈຳນວນໃນສະຕັອກ', m.qty, 'type="number" min="0" step="any" required')}${field('mfg_date', 'ວັນຜະລິດ', m.mfg_date, 'type="date"')}${field('exp_date', 'ວັນໝົດອາຍຸ', m.exp_date, 'type="date"')}${area('instruction', 'ວິທີໃຊ້ ແລະ ແຫຼ່ງອ້າງອີງ', m.instruction, 'rows="3" maxlength="2000" placeholder="ຂຽນຕາມສະຫຼາກຢາ. ບໍ່ມີແຫຼ່ງອ້າງອີງ ໃຫ້ປະຫວ່າງ."')}${check('is_public', 'ສະແດງຊື່ ແລະ ລາຄາໃນໜ້າສິນຄ້າ (ຕ້ອງເປີດຮ້ານເປັນສາທາລະນະກ່ອນ)', m.is_public)}${check('active', 'ໃຊ້ງານຢູ່', m.active)}</div>`,
      fd => change(sb.rpc('save_medicine', { p: { ...Object.fromEntries(fd), id, prev_qty: m.qty ?? 0, is_public: fd.has('is_public'), active: fd.has('active') } })));
  },
  animal(id) {
    const a = by(db.animals, id) || {};
    openForm(id ? 'ແກ້ໄຂສັດ' : 'ເພີ່ມສັດໃໝ່', `<div class="grid">${field('name', 'ຊື່ສັດ / ສາຍພັນ', a.name, 'required maxlength="120"', 'full')}${select('type_id', 'ປະເພດສັດ', optionsOf(opts('animaltype'), a.type_id, 'ເລືອກປະເພດ'), 'full')}</div>`, fd => change(upsert('animals', id, { name: fd.get('name').trim(), type_id: fd.get('type_id') })), { small: true });
  },
  dist(id) {
    const d = by(db.districts, id) || {};
    openForm(id ? 'ແກ້ໄຂເມືອງ' : 'ເພີ່ມເມືອງ', `<div class="grid">${select('province_id', 'ແຂວງ', optionsOf(db.provinces, d.province_id, 'ເລືອກແຂວງ'), 'full')}${field('name', 'ຊື່ເມືອງ', d.name, 'required maxlength="120"', 'full')}</div>`, fd => change(upsert('districts', id, { name: fd.get('name').trim(), province_id: fd.get('province_id') })), { small: true });
  },
  option(id, kind) {
    openForm((id ? 'ແກ້ໄຂ' : 'ເພີ່ມ') + KINDS.find(k => k[0] === kind)[1], field('name', 'ຊື່', by(db.options, id)?.name, 'required maxlength="120"'), fd => change(upsert('options', id, id ? { name: fd.get('name').trim() } : { kind, name: fd.get('name').trim() })), { small: true });
  },
  post(id, kind) {
    const p = by(posts, id) || {};
    openForm((id ? 'ແກ້ໄຂ' : 'ເພີ່ມ') + (kind === 'news' ? 'ຂ່າວສານ' : 'ບໍລິການ'), `<div class="grid">${field('title', 'ຫົວຂໍ້', p.title, 'required maxlength="200"', 'full')}${area('body', 'ເນື້ອໃນ', p.body, 'rows="9" maxlength="20000"')}${check('published', 'ເຜີຍແຜ່ໃຫ້ທຸກຄົນເຫັນ', p.published)}</div>`, async fd => {
      const row = { title: fd.get('title').trim(), body: fd.get('body'), published: fd.has('published') };
      await run(upsert('posts', id, id ? row : { kind, ...row })); await loadPublic(); draw();
    });
  }
};
const DEL = {
  bill: ['ລຶບບິນນີ້? ຢາໃນບິນຈະຖືກຄືນເຂົ້າສະຕັອກ.', id => change(sb.rpc('delete_bill', { p_id: Number(id) }))],
  med: ['ລຶບຢານີ້ ແລະ ປະຫວັດສະຕັອກຂອງມັນ? ຢາທີ່ມີໃນບິນແລ້ວລຶບບໍ່ໄດ້, ໃຫ້ປິດ "ໃຊ້ງານຢູ່" ແທນ.', id => change(sb.from('medicines').delete().eq('id', id))],
  animal: ['ລຶບສັດນີ້?', id => change(sb.from('animals').delete().eq('id', id))], dist: ['ລຶບເມືອງນີ້?', id => change(sb.from('districts').delete().eq('id', id))],
  option: ['ລຶບຕົວເລືອກນີ້?', id => change(sb.from('options').delete().eq('id', id))],
  post: ['ລຶບເນື້ອໃນນີ້?', async id => { await run(sb.from('posts').delete().eq('id', id)); await loadPublic(); draw(); }]
};
function viewBill(id) {
  const b = by(db.bills, id), facts = [['ສັດ', nm(db.animals, b.animal_id)], ['ສະຖານະ', nm(db.options, b.status_id)], ['ເຈົ້າຂອງ', b.owner_name], ['ທີ່ຢູ່', place(b)], ['ບັນທຶກເມື່ອ', when(b.created_at, true)], ['ແກ້ໄຂຫຼ້າສຸດ', when(b.updated_at, true)]];
  openForm('ບິນ ' + b.code, `<dl class="facts">${facts.map(f => `<div><dt>${f[0]}</dt><dd>${esc(f[1])}</dd></div>`).join('')}</dl><h3>ຢາທີ່ໃຊ້</h3>${table([['ຢາ'], ['ຈຳນວນ', 'n'], ['Dose'], ['ຈຳນວນຄັ້ງ']], db.items.filter(i => String(i.bill_id) === id).map(i => [`<b>${esc(nm(db.medicines, i.medicine_id))}</b>`, esc(i.qty), esc(i.dose), esc(i.times)]), 'ບໍ່ມີລາຍການຢາ')}`, null);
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
function draw() {
  const now = page(), link = (p, t, cls = '') => `<a href="#${p}" class="${cls}"${p === now ? ' aria-current="page"' : ''}>${t}</a>`;
  document.title = info.name;
  $('head').innerHTML = `<a class="name" href="#home">${esc(info.name)}</a><div>${link('home', 'ໜ້າຫຼັກ')}${link('about', 'ກ່ຽວກັບເຮົາ')}${link('products', 'ບໍລິການ ແລະ ສິນຄ້າ')}${link('news', 'ຂ່າວສານ')}${db ? link('manage', 'ລະບົບຈັດການ') + link('account', 'ບັນຊີຮ້ານ') : link('login', 'ເຂົ້າລະບົບ') + link('register', 'ລົງທະບຽນ', 'main')}</div>`;
  $('view').innerHTML = PAGES[now]();
  $('foot').textContent = info.name + (info.phone ? ' · ໂທ ' + info.phone : '');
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
  if (b.dataset.tab) { tab = b.dataset.tab; draw(); scrollTo(0, 0); return; }
  const { act, id, kind } = b.dataset; if (!act) return;
  const [verb, what] = act.split('-');
  if (act === 'logout') { await sb.auth.signOut(); user = db = null; tab = 'dash'; filters = {}; location.hash = 'home'; draw(); }
  else if (act === 'close') $('dlg').close();
  else if (act === 'add-row') $('rows').insertAdjacentHTML('beforeend', medRow());
  else if (act === 'rm-row') b.closest('.med').remove();
  else if (act === 'view-bill') viewBill(id);
  else if (act === 'csv') csv(id);
  else if (verb === 'edit') EDIT[what](id, kind);
  else if (verb === 'del') openForm('ຢືນຢັນການລຶບ', `<p>${DEL[what][0]}</p>`, () => DEL[what][1](id), { small: true, bad: true, ok: 'ລຶບ' });
});
function onFilter(e) {
  const k = e.target.dataset.f; if (!k) return;
  filters[k] = e.target.value; if (k === 'bp') filters.bd = '';
  const pos = e.target.type === 'search' ? e.target.selectionStart : null; draw();
  const again = document.querySelector(`[data-f="${k}"]`); again.focus(); if (pos !== null) again.setSelectionRange(pos, pos);
}
document.addEventListener('input', e => { if (e.target.type === 'search' && !e.isComposing) onFilter(e); });
document.addEventListener('compositionend', e => { if (e.target.type === 'search') onFilter(e); });
document.addEventListener('change', e => { if (e.target.tagName === 'SELECT') onFilter(e); if (e.target.name === 'province') e.target.form.elements.district_id.innerHTML = distOpts(e.target.value); });
addEventListener('hashchange', () => { if ($('dlg').open) $('dlg').close(); draw(); scrollTo(0, 0); });
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && db) { user = db = null; draw(); } });
sb.auth.getSession().then(r => enter(r.data.session)).catch(x => toast(x.message)).finally(draw);
}
