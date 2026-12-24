'use strict';
{
/* ========== ຕົວຊ່ວຍ ========== */
const LOW = 25, SOON = 90;
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => Number(n || 0).toLocaleString('en-US');
const has = (cell, q) => String(cell).toLowerCase().includes(String(q || '').trim().toLowerCase());
const when = (t, full) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Vientiane', dateStyle: 'short', ...(full && { timeStyle: 'short' }) }).format(new Date(t));
const sb = window.supabase.createClient(window.APP_CONFIG.url, window.APP_CONFIG.key);

let user = null, info = { name: 'ລະບົບຄຸ້ມຄອງຂໍ້ມູນຢາ ແລະ ການປິ່ນປົວສັດ', about: '', phone: '', email: '', address: '' };
let db = null, posts = [], goods = [], tab = 'dash', filters = {}, sec = 'find', openId = '', onSave = null, toastTimer = 0, busy = 0, charts = [], dashData = null, cashWeek = [];

function toast(msg, ms = 3500) { $('toast').textContent = msg; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, ms); }
function explain(e) {
  const m = String(e?.message || e), c = e?.code;
  if (c === '23503') return /delete|still referenced/.test(m + (e.details || '')) ? 'ລົບບໍ່ໄດ້ ເພາະຍັງຖືກໃຊ້ຢູ່ໃນຂໍ້ມູນອື່ນ' : 'ຂໍ້ມູນທີ່ເລືອກບໍ່ຖືກຕ້ອງ';
  if (c === '23505' && /microchip/.test(m)) return 'ເລກ Microchip ນີ້ມີຢູ່ກັບສັດໂຕອື່ນແລ້ວ';
  if (c === '23514' && /preventions_check/.test(m)) return 'ວັນນັດຄັ້ງຕໍ່ໄປ ຕ້ອງຢູ່ຫຼັງວັນທີໃຫ້';
  if (c === '23514' && /bill_items_check/.test(m)) return 'ວັນຢຸດຢາ ຢູ່ກ່ອນວັນເລີ່ມຢາ';
  if (c === '23505' && /medicines_same_name/.test(m)) return 'ມີຢາຊື່ນີ້ຢູ່ໃນຮ້ານແລ້ວ, ເປັນຢາຊະນິດດຽວກັນ. ເພີ່ມຊ້ຳບໍ່ໄດ້.';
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
const printBtn = b => iconBtn('print-bill', b.id, 'print', 'ພິມໃບບິນໃຫ້ລູກຄ້າ', 'success');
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


/* ---------- ຮູບຢາ ---------- */
const photos = sb.storage.from('medicine-photos');
const photoUrl = path => photos.getPublicUrl(path).data.publicUrl;
/* ຫຍໍ້ຮູບກ່ອນສົ່ງ ເພື່ອໃຫ້ໂຫຼດໄວ ແລະ ບໍ່ເປືອງບ່ອນເກັບ */
async function shrink(file) {
  let img; try { img = await createImageBitmap(file); } catch { throw new Error('ເປີດຮູບນີ້ບໍ່ໄດ້. ກະລຸນາໃຊ້ຮູບ JPG ຫຼື PNG.'); }
  const k = Math.min(1, 900 / Math.max(img.width, img.height)), c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); img.close();
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('ເປີດຮູບນີ້ບໍ່ໄດ້. ກະລຸນາໃຊ້ຮູບ JPG ຫຼື PNG.')), 'image/jpeg', .82));
}
async function uploadPhoto(file) {
  const path = `${db.shop.id}/${crypto.randomUUID()}.jpg`;
  await run(photos.upload(path, await shrink(file), { contentType: 'image/jpeg', cacheControl: '31536000' }));
  return path;
}
/* ລົບໄຟລ໌ທີ່ບໍ່ໃຊ້ແລ້ວ. ຖ້າລົບບໍ່ໄດ້ ບໍ່ກະທົບການບັນທຶກ. */
const dropPhoto = path => path ? photos.remove([path]).catch(() => {}) : null;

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
const goodsHtml = list => list.length ? `<div class="goods">${list.map(g => `<article>${g.photo ? `<img src="${esc(photoUrl(g.photo))}" alt="${esc(g.name)}" loading="lazy">` : ''}<h3>${esc(g.name)}</h3><small>${esc(g.category)} / ${esc(g.type)}</small><b>${money(g.price)} ກີບ</b><span>${g.in_stock ? tag('g', 'ມີສິນຄ້າ') : tag('r', 'ສິນຄ້າໝົດ')}</span><small>${esc(g.shop)}${g.phone ? ' · ໂທ ' + esc(g.phone) : ''}${g.address ? '<br>' + esc(g.address) : ''}</small></article>`).join('')}</div>` : '<p class="none">ຍັງບໍ່ມີສິນຄ້າທີ່ເປີດສະແດງ</p>';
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
  manage: () => `<div id="app"><aside id="side"><nav id="nav" aria-label="ລະບົບຈັດການ">${TABS.map(t => `<button type="button" data-tab="${t[0]}"${t[0] === tab ? ' aria-current="page"' : ''}>${icon(t[2])}${t[1]}${t[0] === 'med' && lowMeds().length ? ` <span class="badge danger" title="ຢາທີ່ເຫຼືອ ${LOW} ລົງມາ">${lowMeds().length}</span>` : ''}</button>`).join('')}</nav></aside><main class="work">${VIEWS[tab]()}</main></div>`
};
function authPage(reg) {
  return `<div class="page"><div class="auth"><div class="seg"><a href="#login"${reg ? '' : ' aria-current="page"'}>ເຂົ້າລະບົບ</a><a href="#register"${reg ? ' aria-current="page"' : ''}>ລົງທະບຽນ</a></div><form data-form="${reg ? 'register' : 'login'}">${reg ? field('shop_name', 'ຊື່ຮ້ານ', '', 'required maxlength="120" autocomplete="organization"') : ''}
    ${field('email', 'ອີເມວ', '', 'type="email" required autocomplete="email"')}${field('password', reg ? 'ລະຫັດຜ່ານ (ຢ່າງໜ້ອຍ 8 ຕົວ)' : 'ລະຫັດຜ່ານ', '', `type="password" required ${reg ? 'minlength="8" autocomplete="new-password"' : 'autocomplete="current-password"'}`)}${err}<button class="main">${reg ? 'ລົງທະບຽນ' : 'ເຂົ້າລະບົບ'}</button></form></div></div>`;
}

/* ========== ລະບົບຈັດການ (DBMS) ========== */
/* 6 ເມນູ ແລະ ຂໍ້ຄວາມຕ່າງໆ ຕາມບົດຮຽນ, ບວກເມນູ ລາຍຮັບ-ລາຍຈ່າຍ */
const TABS = [['dash', 'Dashboard ສະຫຼຸບ', 'chart-line'], ['bill', 'ຈັດການຂໍ້ມູນການປິ່ນປົວ', 'notes-medical'], ['med', 'ຈັດການຂໍ້ມູນຢາ', 'pills'], ['cash', 'ລາຍຮັບ-ລາຍຈ່າຍ', 'wallet'], ['animal', 'ຈັດການຂໍ້ມູນສັດ', 'hippo'], ['dist', 'ຈັດການແຂວງ/ເມືອງ', 'map-location-dot'], ['option', 'ການຕັ້ງຄ່າ', 'gears']];
/* ສ່ວນທີ່ເວັບນີ້ເພີ່ມເອງ, ເປີດຈາກໜ້າບັນຊີຮ້ານ */
const TOOLS = [['data', 'ຖານຂໍ້ມູນ ແລະ ດາວໂຫຼດ CSV', 'database'], ['site', 'ເນື້ອຫາເວັບ', 'globe']];
const KINDS = [['category', 'ໝວດໝູ່ຢາ', 'ຊື່ໝວດໝູ່'], ['medtype', 'ປະເພດຢາ', 'ຊື່ປະເພດ'], ['animaltype', 'ປະເພດສັດ', 'ຊື່ປະເພດ'], ['status', 'ສະຖານະການປິ່ນປົວ', 'ຊື່ສະຖານະ']];
const opts = k => db.options.filter(o => o.kind === k);
const by = (list, id) => list.find(r => String(r.id) === String(id));
const nm = (list, id) => by(list, id)?.name ?? '-';
const level = m => m.qty <= 0 ? 'r' : m.qty <= LOW ? 'a' : 'g';
const LEVEL = { g: 'ຢາຍັງພຽງພໍ', a: 'ຢາໃກ້ຈະໝົດແລ້ວ', r: 'ຢາໝົດແລ້ວ' }, TONE = { g: 'success', a: 'warning', r: 'danger' };
const STATUS_COLOR = { 'ຫາຍດີ': '#00b887', 'ດີຂຶ້ນ': '#0095ff', 'ຍັງຢູ່ໃນການຮັກສາ': '#f59e0b', 'ເສຍຊີວິດ': '#f64e60', 'ສັດຕາຍ': '#f64e60' }, MORE_COLOR = ['#884dff', '#14b8a6', '#ec4899', '#64748b'];
/* ຢາທີ່ຕ້ອງແຈ້ງເຕືອນ: ໃຊ້ງານຢູ່ ແລະ ເຫຼືອ LOW ລົງມາ. ຢາໃກ້ໝົດຢູ່ກ່ອນ, ຢາທີ່ໝົດແລ້ວຢູ່ທ້າຍ. */
const lowMeds = () => db.medicines.filter(m => m.active && level(m) !== 'g').sort((a, b) => (a.qty <= 0) - (b.qty <= 0) || a.qty - b.qty || a.name.localeCompare(b.name));
function lowAlert() {
  const list = lowMeds(), out = list.filter(m => m.qty <= 0).length; if (!list.length) return '';
  return `<section class="lowbox" aria-labelledby="lowhead"><h3 id="lowhead">${icon('triangle-exclamation')}ແຈ້ງເຕືອນ: ຢາເຫຼືອ ${LOW} ລົງມາ ${list.length} ລາຍການ (ໃກ້ໝົດ ${list.length - out}, ໝົດແລ້ວ ${out})</h3><ul tabindex="0" aria-labelledby="lowhead">${list.map(m => `<li><span>${esc(medName(m))}<small>${esc(m.code)}</small></span>${tag(level(m), m.qty <= 0 ? 'ໝົດແລ້ວ' : `ເຫຼືອ ${m.qty}`)}${btn('open-same', m.id, 'ປັບຈຳນວນ', 'line')}</li>`).join('')}</ul></section>`;
}
const STOCK = { g: '#00b887', a: '#f59e0b', r: '#f64e60' }, HUES = ['violet', 'blue', 'green', 'orange', 'pink'], MONTHS = ['ມ.ກ', 'ກ.ພ', 'ມີ.ນ', 'ມ.ສ', 'ພ.ພ', 'ມິ.ຖ', 'ກ.ລ', 'ສ.ຫ', 'ກ.ຍ', 'ຕ.ລ', 'ພ.ຈ', 'ທ.ວ'];
const statusColor = (s, i) => STATUS_COLOR[s.name] || MORE_COLOR[i % MORE_COLOR.length];
function expiry(m) {
  if (!m.exp_date) return ['', 'ບໍ່ມີວັນໝົດອາຍຸ', 'none'];
  const left = Math.round((Date.parse(m.exp_date) - Date.parse(db.today)) / 864e5);
  return left < 0 ? ['r', 'ໝົດອາຍຸແລ້ວ', 'expired'] : left <= SOON ? ['a', `ໝົດອາຍຸໃນ ${left} ມື້`, 'soon'] : ['', '', 'ok'];
}
const medName = m => m ? [m.name, m.strength].filter(Boolean).join(' ') + (m.trade_name ? ` (${m.trade_name})` : '') : '-';
/* ຊື່ດຽວກັນ ເຖິງຕົວພິມໃຫຍ່/ນ້ອຍ ຫຼື ຍະຫວ່າງຕ່າງກັນ. ຕ້ອງກົງກັບ index medicines_same_name ໃນ 008_medicine_photo.sql */
const plain = s => s.normalize('NFKC').replace(/\s+/g, '').toLowerCase();
const sameName = (name, id) => plain(name) && db.medicines.find(m => String(m.id) !== String(id || '') && plain(m.name) === plain(name));
const place = b => { const d = by(db.districts, b.district_id); return `${b.village}, ${d?.name ?? '-'}, ${nm(db.provinces, d?.province_id)}`; };
const TABLES = [['medicines', 'ຢາ'], ['owners', 'ເຈົ້າຂອງສັດ'], ['patients', 'ສັດແຕ່ລະໂຕ'], ['bills', 'ບັດປິ່ນປົວ'], ['preventions', 'ວັກຊີນ ແລະ ຖ່າຍພະຍາດ'], ['items', 'ລາຍການຢາໃນບິນ'], ['cash', 'ລາຍຮັບ-ລາຍຈ່າຍ'], ['animals', 'ຊະນິດສັດ'], ['provinces', 'ແຂວງ'], ['districts', 'ເມືອງ'], ['options', 'ຕົວເລືອກ'], ['movements', 'ປະຫວັດສະຕັອກ (200 ຫຼ້າສຸດ)']];
const eq = (f, v) => !f || String(v) === String(f);

/* ---------- ປະຫວັດສັດແຕ່ລະໂຕ ---------- */
const SEX = { male: 'ຜູ້', female: 'ແມ່' }, NEUTER = { yes: 'ຕອນແລ້ວ', no: 'ຍັງບໍ່ຕອນ' }, PREVENT = { vaccine: 'ວັກຊີນ', deworm: 'ຖ່າຍພະຍາດ' };
const SECTIONS = [['find', 'ຄົ້ນຫາປະຫວັດສັດ', 'magnifying-glass'], ['list', 'ບັດປິ່ນປົວທັງໝົດ', 'notes-medical'], ['due', 'ນັດໝາຍ ແລະ ຕິດຕາມ', 'calendar-check']];
const NO_ALLERGY = /^(ບໍ່ມີ|ບໍ່ແພ້|ບໍ່|none|no|-)\.?$/i;
const visitsOf = p => db.bills.filter(b => b.patient_id === p.id);
const ownerOf = p => by(db.owners, p.owner_id);
const kindOf = p => [nm(db.animals, p.animal_id), p.breed].filter(Boolean).join(' · ');
const daysTo = d => Math.round((Date.parse(d) - Date.parse(db.today)) / 864e5);
function months(birth) { const [y, m, d] = birth.split('-'), [Y, M, D] = db.today.split('-'); return Math.max(0, (Y - y) * 12 + (M - m) - (+D < +d ? 1 : 0)); }
function age(p) {
  if (!p.birth_date) return '';
  const n = months(p.birth_date), y = Math.floor(n / 12), m = n % 12;
  return (p.birth_estimated ? 'ປະມານ ' : '') + ([y && y + ' ປີ', m && m + ' ເດືອນ'].filter(Boolean).join(' ') || 'ບໍ່ຮອດ 1 ເດືອນ') + (p.birth_estimated ? '' : ` (ເກີດ ${p.birth_date})`);
}
function allergy(p) {
  if (!p.allergies) return `<p class="note">${icon('triangle-exclamation')} ການແພ້ຢາ: ຍັງບໍ່ໄດ້ບັນທຶກ. ຖາມເຈົ້າຂອງກ່ອນຈ່າຍຢາ.</p>`;
  return NO_ALLERGY.test(p.allergies.trim()) ? '<p class="note ok">ການແພ້ຢາ: ບໍ່ມີ</p>' : `<p class="note bad">${icon('triangle-exclamation')} <b>ແພ້ຢາ: ${esc(p.allergies)}</b></p>`;
}
const factList = rows => `<dl class="facts">${rows.filter(f => f[1]).map(f => `<div><dt>${f[0]}:</dt> <dd>${f[2] ? f[1] : esc(f[1])}</dd></div>`).join('')}</dl>`;
const textList = rows => rows.filter(r => r[1]).map(r => `<div class="say"><b>${r[0]}</b><p>${esc(r[1])}</p></div>`).join('');
const vitals = b => [['ນ້ຳໜັກ', b.weight, 'kg'], ['ອຸນຫະພູມ', b.temp, '°C'], ['ຊີບພະຈອນ', b.pulse, 'ຄັ້ງ/ນາທີ'], ['ການຫາຍໃຈ', b.resp, 'ຄັ້ງ/ນາທີ']].filter(v => v[1] !== null);
function visitHtml(b) {
  const part = (title, html) => html ? `<section><h4>${title}</h4>${html}</section>` : '', vs = vitals(b), items = db.items.filter(i => i.bill_id === b.id);
  return part('ອາການ', textList([['ອາການທີ່ເຈົ້າຂອງແຈ້ງ', b.symptoms], ['ເປັນມາແລ້ວ', b.duration], ['ຢາທີ່ກຳລັງໃຊ້ (ຕອນມາກວດ)', b.current_meds]])) +
    part('ຜົນກວດ', (vs.length ? `<div class="vitals">${vs.map(v => `<div><span>${v[0]}</span><b>${esc(v[1])}</b> ${v[2]}</div>`).join('')}</div>` : '') + textList([['ຜົນກວດຮ່າງກາຍ', b.exam], ['ຜົນກວດທາງຫ້ອງທົດລອງ', b.lab]])) +
    part('ວິນິດໄສ ແລະ ປິ່ນປົວ', textList([['ການວິນິດໄສພະຍາດ', b.diagnosis], ['ວິທີປິ່ນປົວ', b.treatment], ['ຜົນການປິ່ນປົວ', b.result]])) +
    part('ຢາທີ່ຈ່າຍ', items.length ? table([['ຢາ'], ['ຂະໜາດຕໍ່ຄັ້ງ'], ['ຄວາມຖີ່'], ['ໄລຍະເວລາ'], ['ຈຳນວນຈ່າຍ']], items.map(i => [
      `<span><b>${esc(medName(by(db.medicines, i.medicine_id)))}</b>${i.lot_no || i.exp_date ? `<small>Lot ${esc(i.lot_no || '-')} · ໝົດອາຍຸ ${esc(i.exp_date || '-')}</small>` : ''}${i.advice ? `<small>ຄຳແນະນຳ: ${esc(i.advice)}</small>` : ''}</span>`,
      esc([i.dose, i.route].filter(Boolean).join(' · ')), esc(i.times), esc(i.start_date || i.end_date ? `${i.start_date || '?'} ຫາ ${i.end_date || '?'}` : '-'), esc(`${i.qty} ${i.unit}`)])) + textList([['ຜູ້ສັ່ງຢາ', b.prescriber], ['ຜູ້ຈ່າຍຢາ', b.dispenser]]) : '') +
    part('ຕິດຕາມ', textList([['ນັດກວດຄັ້ງຕໍ່ໄປ', b.next_visit], ['ຜົນຕອບສະໜອງຕໍ່ຢາ', b.drug_response], ['ອາການຂ້າງຄຽງ', b.side_effects], ['ການດູແລຢູ່ເຮືອນ', b.home_care]])) +
    part('ສັດຕະວະແພດຜູ້ຮັບຜິດຊອບ', b.vet_name ? `<p>${esc(b.vet_name)}</p>` : '');
}
/* ນັດໝາຍ: ນັບສະເພາະການກວດ ຫຼື ວັກຊີນຄັ້ງຫຼ້າສຸດ, ຖ້າມາຕາມນັດແລ້ວ ນັດເກົ່າຈະຫາຍໄປເອງ */
function dues() {
  const out = [];
  db.patients.forEach(p => {
    const last = visitsOf(p)[0], seen = new Set();
    if (last && ['ເສຍຊີວິດ', 'ສັດຕາຍ'].includes(nm(db.options, last.status_id))) return;
    if (last?.next_visit) out.push({ p, date: last.next_visit, what: 'ກວດຄືນ' + (last.diagnosis ? ': ' + last.diagnosis : '') });
    db.preventions.filter(v => v.patient_id === p.id).forEach(v => { const k = v.kind + v.name.trim().toLowerCase(); if (!seen.has(k) && v.next_on) out.push({ p, date: v.next_on, what: `${PREVENT[v.kind]}: ${v.name}` }); seen.add(k); });
  });
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
function dueTag(d) { const n = daysTo(d); return n < 0 ? tag('r', `ກາຍນັດ ${-n} ມື້`) : n === 0 ? tag('a', 'ມື້ນີ້') : tag(n <= 7 ? 'a' : 'g', `ອີກ ${n} ມື້`); }
function billRows() {
  const f = filters, rows = db.bills.filter(b => { const d = by(db.districts, b.district_id), a = by(db.animals, b.animal_id); return eq(f.bs, b.status_id) && eq(f.bd, b.district_id) && eq(f.bp, d?.province_id) && (!f.bk || has(nm(db.options, a.type_id), f.bk) || has(a.name, f.bk)); });
  return card(table([['ID'], ['ຊື່ສັດ'], ['ເຈົ້າຂອງສັດ'], ['ບ້ານ/ເມືອງ/ແຂວງ'], ['ສະຖານະປິ່ນປົວ'], ['ວັນທີກວດ'], ['ຈັດການ', 'act']], rows.map(b => { const p = by(db.patients, b.patient_id); return [`<b>${esc(b.code)}</b>`, `<span>${esc(p.name)}<small>${esc(kindOf(p))}</small></span>`, esc(b.owner_name), esc(place(b)), badge('info', nm(db.options, b.status_id)), `<small class="nw">${when(b.visit_at, true)}</small>`, iconBtn('view-bill', b.id, 'eye', 'ເບິ່ງລາຍລະອຽດ', 'info') + printBtn(b) + editDel('bill', b.id)]; }), 'ບໍ່ພົບບັດປິ່ນປົວ'), 'flush');
}
/* ຊ່ອງປະເພດສັດ: ພິມຕົວອັກສອນ ແລ້ວລາຍຊື່ທີ່ກົງກັນຂຶ້ນມາ. ອັນທີ່ຂຶ້ນຕົ້ນດ້ວຍຕົວທີ່ພິມ ຢູ່ກ່ອນ. */
function showKinds(open) {
  const box = $('kind'), list = $('kinds'), q = box.value.trim().toLowerCase(), names = [...new Set([...opts('animaltype'), ...db.animals].map(x => x.name))], exact = names.some(n => n.toLowerCase() === q);
  const hits = names.filter(n => !q || exact || has(n, q)).sort((a, b) => b.toLowerCase().startsWith(q) - a.toLowerCase().startsWith(q));
  list.innerHTML = hits.map((n, i) => `<li role="option" id="kind${i}" aria-selected="false">${esc(n)}</li>`).join('') || '<li class="hint">ບໍ່ພົບປະເພດສັດນີ້</li>';
  list.hidden = !open; box.setAttribute('aria-expanded', open); box.removeAttribute('aria-activedescendant');
}
function setKind(v, open) { filters.bk = $('kind').value = v; $('bills').innerHTML = billRows(); showKinds(open); }
const SEC = {
  find() {
    const f = filters, q = f.hq, digits = String(q || '').replace(/\D/g, ''), last = new Map();
    db.bills.forEach(b => { if (!last.has(b.patient_id)) last.set(b.patient_id, b); });
    const here = o => eq(filters.bp, by(db.districts, o.district_id)?.province_id) && eq(filters.bd, o.district_id) && (!filters.bv || has(o.village, filters.bv));
    const hit = p => { const o = ownerOf(p); return q ? has(`${p.name} ${p.code} ${p.microchip} ${kindOf(p)} ${o.name} ${o.code} ${o.phone}`, q) || (digits.length > 3 && o.phone.replace(/\D/g, '').includes(digits)) : here(o); };
    const at = p => Date.parse(last.get(p.id)?.visit_at || p.created_at), rows = db.patients.filter(hit).sort((a, b) => at(b) - at(a));
    return card(`<h3>ທີ່ຢູ່ເຈົ້າຂອງສັດ <small class="hint">ເລືອກກ່ອນກົດ "ເພີ່ມບັດປິ່ນປົວໃໝ່", ຟອມຈະບໍ່ຖາມຄືນ</small></h3><div class="cols3">${pick('bp', db.provinces, '-- ທຸກແຂວງ --')}${pick('bd', f.bp ? db.districts.filter(d => eq(f.bp, d.province_id)) : [], '-- ທຸກເມືອງ --')}${search('bv', 'ພິມຊື່ບ້ານ')}</div>`) +
      card(`<div class="find">${icon('magnifying-glass')}${search('hq', 'ພິມ ຊື່ສັດ, ຊື່ເຈົ້າຂອງ, ເບີໂທ, ລະຫັດ ຫຼື Microchip')}</div>`) +
      card(table([['ລະຫັດ'], ['ສັດ'], ['ເຈົ້າຂອງ'], ['ກວດຄັ້ງຫຼ້າສຸດ'], ['ສະຖານະ'], ['', 'act']], rows.slice(0, 50).map(p => { const o = ownerOf(p), b = last.get(p.id); return [`<b>${esc(p.code)}</b>`, `<span><b>${esc(p.name)}</b><small>${esc(kindOf(p))}</small></span>`, `<span>${esc(o.name)}<small>${esc(o.phone || 'ບໍ່ມີເບີໂທ')}</small></span>`,
        b ? `<span>${when(b.visit_at)}<small>${esc(b.diagnosis || b.symptoms)}</small></span>` : 'ຍັງບໍ່ເຄີຍກວດ', b ? badge('info', nm(db.options, b.status_id)) : '-', btn('open-patient', p.id, 'ເປີດປະຫວັດ', 'line')]; }), q ? 'ບໍ່ພົບສັດທີ່ຄົ້ນຫາ. ຖ້າມາຄັ້ງທຳອິດ ໃຫ້ກົດ "ເພີ່ມບັດປິ່ນປົວໃໝ່".' : db.patients.length ? 'ບໍ່ມີສັດຢູ່ທີ່ຢູ່ນີ້. ພິມຄົ້ນຫາເພື່ອຫາທຸກທີ່ຢູ່, ຫຼື ກົດ "ເພີ່ມບັດປິ່ນປົວໃໝ່" ເພື່ອເພີ່ມ.' : 'ຍັງບໍ່ມີປະຫວັດ. ກົດ "ເພີ່ມບັດປິ່ນປົວໃໝ່" ເພື່ອເລີ່ມ.'), 'flush') +
      (rows.length > 50 ? `<p>ສະແດງ 50 ຈາກ ${rows.length} ໂຕ. ພິມຄົ້ນຫາເພື່ອຫາໂຕອື່ນ.</p>` : '');
  },
  list() {
    const f = filters;
    return card(`<div class="cols4">${pick('bp', db.provinces, '-- ທຸກແຂວງ --')}${pick('bd', f.bp ? db.districts.filter(d => eq(f.bp, d.province_id)) : [], '-- ທຸກເມືອງ --')}${pick('bs', opts('status'), '-- ທຸກສະຖານະ --')}
      <div class="combo"><input id="kind" value="${esc(f.bk)}" placeholder="ພິມປະເພດສັດ" aria-label="ປະເພດສັດ" role="combobox" aria-expanded="false" aria-controls="kinds" aria-autocomplete="list" autocomplete="off"><ul id="kinds" role="listbox" aria-label="ປະເພດສັດ" hidden></ul></div></div>`) + `<div id="bills">${billRows()}</div>`;
  },
  due: () => card(table([['ວັນນັດ'], ['ສັດ'], ['ເຈົ້າຂອງ / ເບີໂທ'], ['ນັດເພື່ອ'], ['', 'act']], dues().map(d => { const o = ownerOf(d.p); return [`<span><span class="nw">${esc(d.date)}</span> ${dueTag(d.date)}</span>`, `<span><b>${esc(d.p.name)}</b><small>${esc(kindOf(d.p))}</small></span>`, `<span>${esc(o.name)}<small>${o.phone ? `<a href="tel:${esc(o.phone.replace(/[^\d+]/g, ''))}">${esc(o.phone)}</a>` : 'ບໍ່ມີເບີໂທ'}</small></span>`, esc(d.what), btn('open-patient', d.p.id, 'ເປີດປະຫວັດ', 'line')]; }), 'ບໍ່ມີນັດໝາຍ'), 'flush')
};
function patientPage(p) {
  const o = ownerOf(p), vs = visitsOf(p), last = vs[0], prev = db.preventions.filter(v => v.patient_id === p.id), weights = vs.filter(b => b.weight !== null), due = dues().filter(d => d.p === p);
  return `<div class="top">${btn('back', '', icon('arrow-left') + 'ກັບໄປຄົ້ນຫາ')}<div class="tools tight">${btn('edit-patient', p.id, icon('pen-to-square') + 'ແກ້ໄຂຂໍ້ມູນ')}${btn('edit-prevention', '', icon('syringe') + 'ວັກຊີນ / ຖ່າຍພະຍາດ', '', p.id)}${btn('edit-bill', '', icon('plus') + 'ກວດຄັ້ງໃໝ່', 'main primary', p.id)}</div></div>
    <div class="top"><h2>${esc(p.name)} <small class="code">${esc(p.code)}</small></h2>${last ? badge('info', nm(db.options, last.status_id)) : ''}</div>${allergy(p)}
    <div class="cols2">${card(`<h3 class="blue">${icon('paw')}ຂໍ້ມູນສັດ</h3>${factList([['ຊະນິດ / ສາຍພັນ', kindOf(p)], ['ເພດ', [SEX[p.sex], NEUTER[p.neutered]].filter(Boolean).join(', ')], ['ອາຍຸ', age(p)], ['ນ້ຳໜັກຫຼ້າສຸດ', weights[0] && `${weights[0].weight} kg (${when(weights[0].visit_at)})`], ['ສີ', p.color], ['Microchip', p.microchip]])}${textList([['ປະຫວັດພະຍາດເກົ່າ', p.history]])}`)}
    ${card(`<h3 class="blue">${icon('user')}ເຈົ້າຂອງ</h3>${factList([['ຊື່', o.name], ['ເບີໂທ', o.phone && `<a href="tel:${esc(o.phone.replace(/[^\d+]/g, ''))}">${esc(o.phone)}</a>`, 1], ['ທີ່ຢູ່', place(o)]])}${btn('edit-patient', '', icon('plus') + 'ເພີ່ມສັດອີກໂຕຂອງເຈົ້າຂອງນີ້', 'line', o.id)}${due.length ? `<h3 class="blue gap">${icon('calendar-check')}ນັດໝາຍ</h3>${due.map(d => `<p class="dueline">${esc(d.date)} ${dueTag(d.date)} ${esc(d.what)}</p>`).join('')}` : ''}`)}</div>
    ${card(`<h3 class="blue">${icon('notes-medical')}ປະຫວັດການປິ່ນປົວ (${vs.length} ຄັ້ງ)</h3>${vs.map((b, i) => `<details class="visit"${i ? '' : ' open'}><summary><b class="nw">${when(b.visit_at, true)}</b><span>${esc(b.diagnosis || b.symptoms || b.code)}</span>${badge('info', nm(db.options, b.status_id))}</summary><div class="vbody">${visitHtml(b)}<div class="vact"><small>${esc(b.code)}</small>${printBtn(b)}${editDel('bill', b.id)}</div></div></details>`).join('') || '<div class="none">ຍັງບໍ່ເຄີຍກວດ. ກົດ "ກວດຄັ້ງໃໝ່" ເພື່ອບັນທຶກຄັ້ງທຳອິດ.</div>'}`)}
    ${weights.length > 1 ? card(`<h3 class="blue">${icon('weight-scale')}ນ້ຳໜັກແຕ່ລະຄັ້ງ (kg)</h3><div class="plot low"><canvas id="chartWeight" role="img" aria-label="${esc([...weights].reverse().map(b => `${when(b.visit_at)} ${b.weight} kg`).join(', '))}"></canvas></div>`) : ''}
    ${card(`<h3 class="blue">${icon('syringe')}ວັກຊີນ ແລະ ການຖ່າຍພະຍາດ</h3>${table([['ວັນທີໃຫ້'], ['ປະເພດ'], ['ຊື່'], ['ຄັ້ງຕໍ່ໄປ'], ['Lot'], ['ຜູ້ໃຫ້'], ['ຈັດການ', 'act']], prev.map(v => [`<span class="nw">${esc(v.given_on)}</span>`, badge('secondary', PREVENT[v.kind]), `<b>${esc(v.name)}</b>`, esc(v.next_on || '-'), esc(v.lot_no || '-'), esc(v.vet_name || '-'), editDel('prevention', v.id, p.id)]), 'ຍັງບໍ່ມີບັນທຶກ')}`)}
    <p class="end">${btn('del-patient', p.id, icon('trash') + 'ລົບສັດໂຕນີ້', 'bad')}</p>`;
}

/* ---------- ການເງິນແຕ່ລະມື້ ---------- */
/* ລາຍຮັບ = ຍອດໃບບິນທີ່ບັນທຶກແລ້ວ (ນັບໃສ່ວັນທີກວດ) + ລາຍຮັບອື່ນ. ບັດທີ່ຍັງບໍ່ໄດ້ອອກໃບບິນ ຍັງບໍ່ນັບ. */
const CASH = { in: 'ລາຍຮັບອື່ນ', out: 'ລາຍຈ່າຍ' }, IN_COLOR = '#00b887', OUT_COLOR = '#f64e60';
const receiptTotal = b => receiptLines(b).reduce((t, l) => t + lineSum(l.qty, l.price), 0) + b.receipt.fees.reduce((t, f) => t + f.amount, 0) - b.receipt.discount;
const signed = n => (n > 0 ? '+' : '') + money(n);
const dmy = d => d.split('-').reverse().join('/');
function cashDays() {
  const days = {}, at = d => days[d] ||= { in: 0, out: 0, bills: [], waiting: [], cash: [] };
  db.bills.forEach(b => { const d = at(when(b.visit_at)); if (b.receipt) { const total = receiptTotal(b); d.in += total; d.bills.push([b, total]); } else d.waiting.push(b); });
  db.cash.forEach(c => { const d = at(c.day); d[c.kind] += c.amount; d.cash.push(c); });
  return days;
}
const NO_CASH = { in: 0, out: 0, bills: [], waiting: [], cash: [] }, dayName = day => day === db.today ? 'ມື້ນີ້' : dmy(day);
const cashAdd = () => btn('edit-cash', '', icon('plus') + 'ບັນທຶກລາຍຈ່າຍ', 'main danger', 'out') + btn('edit-cash', '', icon('plus') + 'ລາຍຮັບອື່ນ', 'main success', 'in');
/* ລາຍການຂອງມື້ໜຶ່ງ. kind: 'in', 'out' ຫຼື ຫວ່າງ = ທັງໝົດ */
function cashList(d, kind) {
  const billLine = (b, end) => `<li><span>${esc(b.owner_name)}<small>${esc(b.code)} · ${esc(by(db.patients, b.patient_id)?.name || nm(db.animals, b.animal_id))}</small></span>${end}</li>`;
  return [...(kind === 'out' ? [] : d.waiting).map(b => billLine(b, tag('a', 'ຍັງບໍ່ນັບ') + btn('print-bill', b.id, 'ອອກໃບບິນ', 'line'))), ...(kind === 'out' ? [] : d.bills).map(([b, total]) => billLine(b, `<b class="nw plus">${signed(total)}</b>`)),
    ...d.cash.filter(c => eq(kind, c.kind)).map(c => `<li><span>${esc(c.name)}<small>${esc(c.note || CASH[c.kind])}</small></span><b class="nw ${c.kind === 'in' ? 'plus' : 'minus'}">${signed(c.kind === 'in' ? c.amount : -c.amount)}</b><span class="nw">${editDel('cash', c.id, c.kind)}</span></li>`)];
}
/* ປຸ່ມໃສທັບກ່ອງຕົວເລກ: ກົດບ່ອນໃດຂອງກ່ອງກໍ່ໄດ້ */
const cover = (id, label) => `<button type="button" class="cover" data-act="kpi" data-id="${id}" aria-haspopup="dialog" aria-label="ເບິ່ງລາຍລະອຽດ: ${esc(label)}"></button>`;
function cashTiles(d, title) {
  const tiles = [['ລາຍຮັບ', d.in, 'success', 'arrow-trend-up', `ໃບບິນ ${d.bills.length} ໃບ, ລາຍຮັບອື່ນ ${d.cash.filter(c => c.kind === 'in').length} ລາຍການ`, 'in'], ['ລາຍຈ່າຍ', d.out, 'danger', 'arrow-trend-down', `${d.cash.filter(c => c.kind === 'out').length} ລາຍການ`, 'out'], ['ຍອດເຫຼືອ', d.in - d.out, 'primary', 'wallet', 'ລາຍຮັບ ລົບ ລາຍຈ່າຍ', 'net']];
  return `<div class="kpi three">${tiles.map(t => `<div class="${t[2]}"><i>${icon(t[3])}</i><span>${t[0]} ${title}</span><b>${money(t[1])}</b><small>${t[4]}</small>${cover(t[5], t[0])}</div>`).join('')}</div>`;
}
/* ໃນ Dashboard ສະແດງແຕ່ຍອດມື້ນີ້. ລາຍລະອຽດຢູ່ເມນູ ລາຍຮັບ-ລາຍຈ່າຍ. */
const cashToday = () => `<section class="cash" aria-labelledby="cashhead"><div class="top"><h3 id="cashhead">ການເງິນມື້ນີ້ (ກີບ)</h3><div class="tools tight">${cashAdd()}<button type="button" data-tab="cash">ເບິ່ງລາຍລະອຽດ</button></div></div>${cashTiles(cashDays()[db.today] || NO_CASH, 'ມື້ນີ້')}</section>`;
function cashPage() {
  const days = cashDays(), none = NO_CASH, day = filters.cd || db.today, d = days[day] || none, title = dayName(day);
  const week = cashWeek = [6, 5, 4, 3, 2, 1, 0].map(k => { const key = new Date(Date.parse(day) - k * 864e5).toISOString().slice(0, 10); return { name: dmy(key).slice(0, 5), in: (days[key] || none).in, out: (days[key] || none).out }; });
  const month = Object.keys(days).filter(k => k.slice(0, 7) === day.slice(0, 7)).sort().reverse(), rows = month.filter(k => days[k].bills.length || days[k].cash.length), sum = k => rows.reduce((t, x) => t + days[x][k], 0), waiting = month.reduce((t, k) => t + days[k].waiting.length, 0);
  const net = n => `<b class="nw ${n < 0 ? 'minus' : ''}">${money(n)}</b>`;
  const list = cashList(d);
  return `<div class="dash cash"><div class="top"><div><h2>ລາຍຮັບ-ລາຍຈ່າຍ</h2><p class="hint">ວັນທີ ${dmy(day)} · ໜ່ວຍເປັນກີບ</p></div>
      <div class="tools tight"><input type="date" data-f="cd" value="${esc(day)}" max="${esc(db.today)}" aria-label="ເລືອກວັນທີ">${cashAdd()}</div></div>
    ${cashTiles(d, title)}
    <div class="cols75"><section class="card"><h3>ລາຍຮັບ ແລະ ລາຍຈ່າຍ 7 ມື້</h3><p class="hint">ຮອດວັນທີ ${dmy(day)}</p><ul class="keys row"><li><i style="background:${IN_COLOR}"></i><span>ລາຍຮັບ</span><b>${money(week.reduce((t, w) => t + w.in, 0))}</b></li><li><i style="background:${OUT_COLOR}"></i><span>ລາຍຈ່າຍ</span><b>${money(week.reduce((t, w) => t + w.out, 0))}</b></li></ul>
      ${week.some(w => w.in || w.out) ? `<div class="plot"><canvas id="chartCash" role="img" aria-label="${esc(week.map(w => `${w.name}: ລາຍຮັບ ${w.in}, ລາຍຈ່າຍ ${w.out}`).join('; '))}"></canvas></div>` : '<div class="plot none">ຍັງບໍ່ມີຂໍ້ມູນ</div>'}</section>
      <section class="card"><h3>ລາຍການ ${title}</h3><p class="hint">${d.waiting.length ? `${d.waiting.length} ບັດຍັງບໍ່ໄດ້ອອກໃບບິນ` : 'ໃບບິນ ແລະ ລາຍການທີ່ບັນທຶກເອງ'}</p>${list.length ? `<ul class="feed scroll" tabindex="0" aria-label="ລາຍການ ${title}">${list.join('')}</ul>` : '<div class="none">ຍັງບໍ່ມີລາຍການ</div>'}</section></div>
    <section class="card"><h3>ແຕ່ລະມື້ໃນເດືອນ ${dmy(day).slice(3)}</h3><p class="hint">ກົດວັນທີເພື່ອເບິ່ງລາຍການຂອງມື້ນັ້ນ${waiting ? ` · ${waiting} ບັດໃນເດືອນນີ້ຍັງບໍ່ໄດ້ອອກໃບບິນ, ຍັງບໍ່ນັບເປັນລາຍຮັບ` : ''}</p>${table([['ວັນທີ'], ['ລາຍຮັບ', 'n'], ['ລາຍຈ່າຍ', 'n'], ['ຍອດເຫຼືອ', 'n']], [...rows.map(k => [btn('cash-day', k, dmy(k), 'line'), money(days[k].in), money(days[k].out), net(days[k].in - days[k].out)]), ...(rows.length ? [['<b>ລວມທັງເດືອນ</b>', `<b>${money(sum('in'))}</b>`, `<b>${money(sum('out'))}</b>`, net(sum('in') - sum('out'))]] : [])], 'ເດືອນນີ້ຍັງບໍ່ມີລາຍຮັບ-ລາຍຈ່າຍ')}</section></div>`;
}
const dashMeds = () => db.medicines.filter(m => m.active && eq(filters.dc, m.category_id) && eq(filters.dt, m.type_id));
const MED_KPI = { all: ['ຢາທັງໝົດ', 'primary', 'pills'], g: ['ຢາຍັງພຽງພໍ', 'success', 'circle-check'], a: ['ຢາໃກ້ໝົດ', 'warning', 'triangle-exclamation'], r: ['ຢາໝົດແລ້ວ', 'danger', 'circle-xmark'] };
/* ກົດກ່ອງຕົວເລກ: ສະແດງລາຍການທີ່ປະກອບເປັນຕົວເລກນັ້ນ */
function viewKpi(id) {
  if (MED_KPI[id]) {
    const [name, tone, ic] = MED_KPI[id], rows = dashMeds().filter(m => id === 'all' || level(m) === id).sort((a, b) => a.qty - b.qty || a.name.localeCompare(b.name));
    const only = [filters.dc, filters.dt].filter(Boolean).map(x => nm(db.options, x)).join(', ');
    return openForm(`${name}: ${rows.length} ລາຍການ`, (only ? `<p class="hint">ສະເພາະ: ${esc(only)}</p>` : '') + table([['ຊື່ຢາ'], ['ໝວດໝູ່'], ['ລາຄາ (ກີບ)', 'n'], ['ຈຳນວນ', 'n'], ['ສະຖານະ'], ['ວັນໝົດອາຍຸ'], ['', 'act']], rows.map(m => [`<span><b>${esc(medName(m))}</b><small>${esc(m.code)}</small></span>`, esc(nm(db.options, m.category_id)), money(m.price), `<b>${esc(m.qty)}</b>`, badge(TONE[level(m)], LEVEL[level(m)]), `<span class="nw">${esc(m.exp_date || '-')}</span>`, btn('open-same', m.id, 'ປັບຈຳນວນ', 'line')]), 'ບໍ່ມີຢາໃນກຸ່ມນີ້'), null, { size: 'xl', tone, icon: ic });
  }
  const day = (tab === 'cash' && filters.cd) || db.today, d = cashDays()[day] || NO_CASH, list = cashList(d, id === 'net' ? '' : id);
  const [name, tone, ic] = { in: ['ລາຍຮັບ', 'success', 'arrow-trend-up'], out: ['ລາຍຈ່າຍ', 'danger', 'arrow-trend-down'], net: ['ຍອດເຫຼືອ', 'primary', 'wallet'] }[id];
  const line = (text, n) => `<p class="due ${n < 0 ? 'neg' : ''}">${text} <b>${money(n)} ກີບ</b></p>`;
  openForm(`${name} ${dayName(day)}`, `${id !== 'out' && d.waiting.length ? `<p class="note">${d.waiting.length} ບັດຍັງບໍ່ໄດ້ອອກໃບບິນ, ຍັງບໍ່ນັບເປັນລາຍຮັບ.</p>` : ''}${list.length ? `<ul class="feed">${list.join('')}</ul>` : '<div class="none">ຍັງບໍ່ມີລາຍການ</div>'}${id === 'net' ? `<p class="hint end">ລາຍຮັບ ${money(d.in)} − ລາຍຈ່າຍ ${money(d.out)}</p>` : ''}${id === 'out' ? line('ລວມລາຍຈ່າຍ', -d.out) : line(id === 'in' ? 'ລວມລາຍຮັບ' : 'ຍອດເຫຼືອ', id === 'in' ? d.in : d.in - d.out)}`, null, { tone, icon: ic, size: 'md' });
}
const VIEWS = {
  dash() {
    const f = filters, meds = dashMeds();
    const ids = new Set(meds.map(m => m.id)), hit = new Set(db.items.filter(i => ids.has(i.medicine_id)).map(i => i.bill_id));
    const bills = db.bills.filter(b => eq(f.da, by(db.animals, b.animal_id)?.type_id) && (!(f.dc || f.dt) || hit.has(b.id)));
    const lv = { g: 0, a: 0, r: 0 }; meds.forEach(m => { lv[level(m)]++; });
    const kpi = Object.entries(MED_KPI).map(([k, [name, tone, ic]]) => [name, k === 'all' ? meds.length : lv[k], tone, ic, k]);
    const warn = meds.filter(m => ['expired', 'soon'].includes(expiry(m)[2])).sort((a, b) => a.exp_date.localeCompare(b.exp_date));
    const st = opts('status').map((s, i) => ({ ...s, color: statusColor(s, i), n: bills.filter(b => b.status_id === s.id).length }));
    const used = db.animals.filter(a => bills.some(b => b.animal_id === a.id));
    const total = st.reduce((n, s) => n + s.n, 0), share = (n, all) => all ? Math.round(n / all * 100) : 0;
    /* 6 ເດືອນຫຼ້າສຸດ, ນັບຈາກເດືອນປັດຈຸບັນ */
    const [y, mo] = db.today.split('-').map(Number), months = [5, 4, 3, 2, 1, 0].map(k => { const d = new Date(Date.UTC(y, mo - 1 - k, 1)); return { key: d.toISOString().slice(0, 7), name: `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`, n: 0, by: {} }; });
    bills.forEach(b => { const m = months.find(x => x.key === when(b.visit_at).slice(0, 7)); if (m) { m.n++; m.by[b.status_id] = (m.by[b.status_id] || 0) + 1; } });
    const cats = opts('category').map(c => { const mine = meds.filter(m => m.category_id === c.id), n = k => mine.filter(m => level(m) === k).length; return { name: c.name, all: mine.length, g: n('g'), a: n('a'), r: n('r') }; }).filter(c => c.all);
    dashData = { st, months, cats };
    const next = dues().filter(d => daysTo(d.date) >= 0 && eq(f.da, by(db.animals, d.p.animal_id)?.type_id)).slice(0, 5);
    const pickBox = (key, label, list, first) => `<div><span class="flabel">${icon('filter')}${label}</span>${pick(key, list, first)}</div>`;
    const plot = (id, rows, style = '') => rows.some(r => r[1]) ? `<div class="plot"${style}><canvas id="${id}" role="img" aria-label="${esc(rows.map(r => r[0] + ' ' + r[1]).join(', '))}"></canvas></div>` : '<div class="plot none">ຍັງບໍ່ມີຂໍ້ມູນ</div>';
    const panel = (title, sub, html, cls = '') => `<section class="card ${cls}"><h3>${title}</h3><p class="hint">${sub}</p>${html}</section>`;
    const key = (color, name, n, all) => `<li><i style="background:${color}"></i><span>${esc(name)}</span><b>${n}</b>${all === undefined ? '' : `<small>${share(n, all)}%</small>`}</li>`;
    const dot = (hue, ic) => `<i class="dot ${hue}">${icon(ic)}</i>`, hueOf = id => HUES[db.animals.findIndex(a => a.id === id) % HUES.length] || HUES[0];
    const feed = (rows, empty) => rows.length ? `<ul class="feed">${rows.join('')}</ul>` : `<div class="none">${empty}</div>`;
    return `<div class="dash"><div class="top"><div><h2>ສະຫຼຸບຂໍ້ມູນ ແລະ ສະຖິຕິ</h2><p class="hint">${esc(db.shop.name)} · ຂໍ້ມູນວັນທີ ${esc(db.today)}</p></div></div>` +
      lowAlert() + card(`<div class="cols3">${pickBox('da', 'ເລືອກຂໍ້ມູນ ປະເພດສັດ:', opts('animaltype'), '-- ທຸກປະເພດສັດ --')}${pickBox('dc', 'ເລືອກຂໍ້ມູນ ໝວດໝູ່ຢາ:', opts('category'), '-- ທຸກໝວດໝູ່ຢາ --')}${pickBox('dt', 'ເລືອກຂໍ້ມູນ ປະເພດຢາ:', opts('medtype'), '-- ທຸກປະເພດຢາ --')}</div>`, 'filters') +
      `<div class="kpi">${kpi.map((k, i) => `<div class="${k[2]}"><i>${icon(k[3])}</i><span>${k[0]}</span><b>${k[1]}</b><small>${i ? `${share(k[1], meds.length)}% ຂອງຢາທັງໝົດ` : `${cats.length} ໝວດໝູ່`}</small>${cover(k[4], k[0])}</div>`).join('')}</div>
      ${cashToday()}
      <div class="cols75">${panel('ການປິ່ນປົວແຕ່ລະເດືອນ', `6 ເດືອນຫຼ້າສຸດ · ເດືອນນີ້ ${months[5].n} ຄັ້ງ`, (months.some(m => m.n) ? `<ul class="keys row">${st.map(s => key(s.color, s.name, months.reduce((n, m) => n + (m.by[s.id] || 0), 0))).join('')}</ul>` : '') + plot('chartVisits', months.map(m => [m.name, m.n])))}
      ${panel('ສະຖິຕິຜົນການປິ່ນປົວສັດ', 'ຈຳນວນຄັ້ງ ແຍກຕາມສະຖານະ', total ? `<div class="ring">${plot('chartTreatment', st.map(s => [s.name, s.n]))}<p><b>${total}</b>ຄັ້ງ</p></div><ul class="keys">${st.map(s => key(s.color, s.name, s.n, total)).join('')}</ul>` : '<div class="plot none">ຍັງບໍ່ມີຂໍ້ມູນ</div>')}</div>
      <div class="cols75">${panel('ສະຖານະຄັງຢາ (Stock Level)', 'ຈຳນວນລາຍການຢາ ແຍກຕາມໝວດໝູ່', `<ul class="keys row">${key(STOCK.g, 'ຢາຍັງພຽງພໍ', lv.g)}${key(STOCK.a, 'ຢາໃກ້ໝົດ', lv.a)}${key(STOCK.r, 'ຢາໝົດແລ້ວ', lv.r)}</ul>${plot('chartStock', cats.map(c => [c.name, c.all]), ` style="height:${Math.max(120, cats.length * 44 + 36)}px"`)}`)}
      ${panel('ນັດໝາຍຕໍ່ໄປ', 'ກວດຄືນ, ວັກຊີນ ແລະ ຖ່າຍພະຍາດ', feed(next.map(d => `<li>${dot(hueOf(d.p.animal_id), 'calendar-check')}<span>${esc(d.p.name || nm(db.animals, d.p.animal_id))}<small>${esc(d.what)}</small></span>${dueTag(d.date)}</li>`), 'ຍັງບໍ່ມີນັດໝາຍ'))}</div>
      <div class="cols75">${panel(`ຢາໝົດອາຍຸ ຫຼື ໃກ້ໝົດອາຍຸ (${SOON} ມື້)`, 'ຮຽງຕາມວັນໝົດອາຍຸ', table([['ID'], ['ຊື່ຢາ'], ['ຈຳນວນ', 'c'], ['ວັນໝົດອາຍຸ'], ['ເຫດຜົນ']], warn.map(m => [esc(m.code), `<b>${esc(m.name)}</b>`, esc(m.qty), `<span class="nw">${esc(m.exp_date)}</span>`, tag(...expiry(m))]), 'ບໍ່ມີຢາໝົດອາຍຸ ຫຼື ໃກ້ໝົດອາຍຸ'))}
      ${panel('ການປິ່ນປົວຫຼ້າສຸດ', '5 ຄັ້ງຫຼ້າສຸດ', feed(bills.slice(0, 5).map(b => `<li>${dot(hueOf(b.animal_id), 'paw')}<span>${esc(by(db.patients, b.patient_id)?.name || nm(db.animals, b.animal_id))}<small>${esc(b.diagnosis || b.symptoms || b.code)}</small></span><small class="nw">${when(b.visit_at)}</small></li>`), 'ຍັງບໍ່ມີການປິ່ນປົວ'))}</div>` +
      card(`<h3>ຕາຕະລາງສະຫຼຸບທາງສະຖິຕິການປິ່ນປົວສັດ</h3>${table([['ລຳດັບ', 'c'], ['ຊື່ສັດ'], ['ສັດສ່ວນ'], ['ຈຳນວນທັງໝົດ', 'c'], ...st.map(s => [s.name, 'c'])], used.map((a, i) => { const mine = bills.filter(b => b.animal_id === a.id); return [i + 1, `<b>${esc(a.name)}</b>`, `<span class="share ${hueOf(a.id)}"><i><u style="width:${share(mine.length, bills.length)}%"></u></i><b>${share(mine.length, bills.length)}%</b></span>`, `<b>${mine.length}</b>`, ...st.map(s => `<span class="stat"><i style="background:${s.color}"></i>${mine.filter(b => b.status_id === s.id).length}</span>`)]; }), 'ບໍ່ມີຂໍ້ມູນສະຖິຕິຕາມ Filter ທີ່ເລືອກ')}`) + '</div>';
  },
  bill() {
    const p = by(db.patients, openId); if (p) return patientPage(p);
    const now = dues().filter(d => daysTo(d.date) <= 0).length;
    return top('ປະຫວັດການປິ່ນປົວ & ຈ່າຍຢາ', 'edit-patient', 'ເພີ່ມບັດປິ່ນປົວໃໝ່') + `<div class="segs">${SECTIONS.map(x => `<button type="button" data-act="sec" data-id="${x[0]}"${x[0] === sec ? ' aria-current="page"' : ''}>${icon(x[2])}${x[1]}${x[0] === 'due' && now ? ` <span class="badge danger">${now}</span>` : ''}</button>`).join('')}</div>` + SEC[sec]();
  },
  med() {
    const f = filters, rows = db.medicines.filter(m => (!f.mq || has(`${m.name} ${m.trade_name} ${m.lot_no} ${m.code}`, f.mq)) && eq(f.ms, level(m)) && eq(f.mc, m.category_id));
    return top('ຈັດການຂໍ້ມູນຢາ', 'edit-med', 'ເພີ່ມຢາໃໝ່', 'success') + lowAlert() + card(`<div class="cols3">${pick('ms', Object.entries(LEVEL).map(([id, name]) => ({ id, name })), '-- ທຸກສະຖານະ Stock --')}${pick('mc', opts('category'), '-- ທຸກໝວດໝູ່ --')}${search('mq', 'ຄົ້ນຫາຊື່ຢາ...')}</div>`) +
      card(table([['ID'], ['ຊື່ຢາ'], ['ໝວດໝູ່ / ປະເພດ'], ['ລາຄາ'], ['ຈຳນວນ'], ['ສະຖານະ'], ['ວັນຜະລິດ'], ['ວັນໝົດອາຍຸ'], ['ຈັດການ', 'act']], rows.map(m => [`<b>${esc(m.code)}</b>`,
        `<span class="withpic">${m.photo ? `<button type="button" class="pic" data-act="view-photo" data-id="${m.id}" aria-label="ເບິ່ງຮູບ ${esc(m.name)}"><img src="${esc(photoUrl(m.photo))}" alt="" loading="lazy"></button>` : `<i class="pic">${icon('pills')}</i>`}<span>${esc(medName(m))}${m.lot_no ? `<small>Lot ${esc(m.lot_no)}</small>` : ''}${m.active ? '' : tag('', 'ປິດໃຊ້ງານ')}${m.instruction ? '' : '<small>ຂໍ້ກຳກັບການໃຊ້: UNVERIFIED</small>'}</span></span>`, esc(`${nm(db.options, m.category_id)} (${nm(db.options, m.type_id)})`), `<span class="nw">${money(m.price)} ກີບ</span>`, `<b>${esc(m.qty)}</b>`, badge(TONE[level(m)], LEVEL[level(m)]),
        `<small class="nw">${esc(m.mfg_date || '-')}</small>`, `<span><small class="nw">${esc(m.exp_date || '-')}</small>${m.exp_date ? tag(...expiry(m)) : ''}</span>`, editDel('med', m.id)]), 'ບໍ່ພົບຢາ'), 'flush');
  },
  cash: () => cashPage(),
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
      table([['ID'], ['ຊື່ສະຖານະ'], ['ເງື່ອນໄຂ']], [['SS-001', 'g', `ຈຳນວນຫຼາຍກວ່າ ${LOW}`], ['SS-002', 'a', `ຈຳນວນ ${LOW} ລົງມາ`], ['SS-003', 'r', 'ຈຳນວນ 0']].map(r => [`<b>${r[0]}</b>`, badge(TONE[r[1]], LEVEL[r[1]]), r[2]])))}</div>`;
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
const ROUTES = ['ກິນ (PO)', 'ສັກກ້າມຊີ້ນ (IM)', 'ສັກໃຕ້ໜັງ (SC)', 'ສັກເສັ້ນເລືອດ (IV)', 'ທາ (Topical)', 'ຢອດຕາ', 'ຢອດຫູ', 'ວິທີອື່ນ'], UNITS = ['ເມັດ', 'mL', 'ຂວດ', 'ຊອງ', 'ຫຼອດ', 'g', 'dose', 'ອື່ນໆ'];
const pickText = (name, list, val, first) => `<select name="${name}" required>${optionsOf([...new Set(val ? [...list, val] : list)].map(x => ({ id: x, name: x })), val, first)}</select>`;
const adviceOf = m => m ? `<details class="label"><summary>ເບິ່ງຂໍ້ກຳກັບການໃຊ້ຢານີ້</summary><p>${esc(m.instruction || 'UNVERIFIED: ຍັງບໍ່ມີຂໍ້ກຳກັບທີ່ມີແຫຼ່ງອ້າງອີງ. ໃຫ້ທຽບສະຫຼາກຢາກ່ອນໃຊ້.')}</p></details>` : '';
const stockFor = id => Math.round(((by(db.medicines, id)?.qty || 0) + (billOld[id] || 0)) * 1000) / 1000;
/* ບອກກ່ອນບັນທຶກວ່າ Stock ຈະເຫຼືອເທົ່າໃດ. ຢາດຽວກັນຫຼາຍແຖວ ນັບລວມກັນ. */
function showLeft() {
  const rows = [...$('dlg').querySelectorAll('.rx')], val = (r, n) => r.querySelector(`[name=${n}]`).value, used = {};
  rows.forEach(r => { used[val(r, 'medicine_id')] = (used[val(r, 'medicine_id')] || 0) + Number(val(r, 'qty')); });
  rows.forEach(r => {
    const id = val(r, 'medicine_id'), p = r.querySelector('.left'), have = stockFor(id), rest = Math.round((have - used[id]) * 1000) / 1000;
    p.classList.toggle('over', !!id && rest < 0);
    p.textContent = !id || !used[id] ? '' : rest < 0 ? `Stock ບໍ່ພໍ: ມີ ${have}, ຕ້ອງການ ${used[id]}` : `Stock: ມີ ${have}, ບັນທຶກແລ້ວຈະເຫຼືອ ${rest}`;
  });
}
function medRow(i) {
  const list = db.medicines.filter(m => m.id in billOld || m.active).map(m => {
    const left = stockFor(m.id), why = m.id in billOld ? '' : expiry(m)[2] === 'expired' ? 'ໝົດອາຍຸ' : m.qty <= 0 ? 'Stock ໝົດ' : '';
    return { id: m.id, why, text: `${medName(m)} [${why || 'ເຫຼືອ: ' + left}]` };
  }).sort((a, b) => !!a.why - !!b.why);
  if (!list.some(m => !m.why)) return `<p class="note">${list.length ? `ຢາທັງ ${list.length} ລາຍການມີ Stock ເປັນ 0 ຫຼື ໝົດອາຍຸ, ຈຶ່ງຈ່າຍບໍ່ໄດ້` : 'ຍັງບໍ່ມີຢາໃນ Stock'}. ໃຫ້ໃສ່ຈຳນວນໃນເມນູ "ຈັດການຂໍ້ມູນຢາ" ກ່ອນ.</p>`;
  const input = (name, val, attr) => `<input name="${name}" value="${esc(val)}" ${attr}>`, cell = (label, html, cls = '') => `<label class="${cls}">${label}${html}</label>`;
  return `<fieldset class="rx"><legend class="sr">ລາຍການຢາ</legend>${cell('ຢາ', `<select name="medicine_id" required><option value="">-- ເລືອກຢາຈາກ Stock --</option>${list.map(m => `<option value="${m.id}"${m.id === i?.medicine_id ? ' selected' : ''}${m.why ? ' disabled' : ''}>${esc(m.text)}</option>`).join('')}</select>`, 'wide')}${iconBtn('rm-row', '', 'xmark', 'ລົບລາຍການຢາ', 'solid')}<div class="label full">${adviceOf(by(db.medicines, i?.medicine_id))}</div>
    ${cell('ຂະໜາດຕໍ່ຄັ້ງ', input('dose', i?.dose, 'maxlength="200" placeholder="ເຊັ່ນ 5 mL ຫຼື 250 mg" required'))}${cell('ວິທີໃຫ້ຢາ', pickText('route', ROUTES, i?.route, '-- ເລືອກ --'))}${cell('ຄວາມຖີ່', input('times', i?.times, 'maxlength="200" placeholder="ເຊັ່ນ 2 ຄັ້ງ/ມື້" list="freqs" required'))}
    ${cell('ວັນເລີ່ມ', input('start_date', i ? i.start_date : when(Date.now()), 'type="date"'))}${cell('ວັນຢຸດຢາ', input('end_date', i?.end_date, 'type="date"'))}<div class="pair">${cell('ຈຳນວນຈ່າຍ', input('qty', i?.qty, 'type="number" min="0.001" step="any" required'))}${cell('ຫົວໜ່ວຍ', pickText('unit', UNITS, i?.unit, '-'))}</div>
    <p class="full left" aria-live="polite"></p>${cell('ເລກລັອດ (Lot)', input('lot_no', i?.lot_no, 'maxlength="80"'))}${cell('ວັນໝົດອາຍຸ', input('exp_date', i?.exp_date, 'type="date"'))}${cell('ຄຳແນະນຳ ແລະ ອາການທີ່ຕ້ອງລະວັງ', input('advice', i?.advice, 'maxlength="2000" placeholder="ເຊັ່ນ ໃຫ້ຫຼັງອາຫານ, ຖ້າຮາກໃຫ້ຢຸດ ແລະ ໂທຫາ"'), 'full')}</fieldset>`;
}
const datalist = (id, list) => `<datalist id="${id}">${[...new Set(list.filter(Boolean))].map(x => `<option value="${esc(x)}">`).join('')}</datalist>`;
const people = () => datalist('people', [...db.bills.flatMap(b => [b.vet_name, b.prescriber, b.dispenser]), ...db.preventions.map(v => v.vet_name)]);
const block = (n, title, html) => `<section class="block"><h3><i>${n}</i>${title}</h3><div class="grid g3">${html}</div></section>`;
/* ທີ່ຢູ່: ໃຊ້ອັນທີ່ເລືອກໄວ້ໃນໜ້າກ່ອນ. ຟອມຖາມສະເພາະສ່ວນທີ່ຍັງຂາດ ຫຼື ເມື່ອກົດປ່ຽນ. */
function showPlace(form, all) {
  const f = form.elements, d = by(db.districts, f.district_id.value), v = f.village.value.trim(), hide = (c, on) => { form.querySelector(c).hidden = on; };
  form.querySelector('.placetext').textContent = d ? [v, d.name, nm(db.provinces, d.province_id)].filter(Boolean).join(', ') : v;
  hide('.villagebox', !all && !!v); hide('.placebox', !all && !!d); hide('.placeline', all || !(d || v));
}
function ownerBlock(o) {
  const d = o ? o.district_id : filters.bd, prov = o ? by(db.districts, d)?.province_id : filters.bp, village = o ? o.village : (filters.bv || '').trim();
  return block(1, 'ຂໍ້ມູນເຈົ້າຂອງສັດ', `<input type="hidden" name="owner_id" value="${o?.id ?? ''}">${field('owner_name', 'ຊື່-ນາມສະກຸນ', o?.name, 'required maxlength="200" autocomplete="off" list="owners" placeholder="ພິມຊື່ເຈົ້າຂອງ"')}${field('phone', 'ເບີໂທລະສັບ', o?.phone, 'type="tel" maxlength="40" autocomplete="off"')}${field('village', 'ບ້ານ', village, 'required maxlength="200" placeholder="ພິມຊື່ບ້ານ"', 'villagebox')}
    <div class="full grid placebox">${select('province', 'ແຂວງ', optionsOf(db.provinces, prov, '-- ເລືອກແຂວງ --'))}${select('district_id', 'ເມືອງ', distOpts(prov, d))}</div>
    <div class="placeline"><span class="hint">ທີ່ຢູ່</span><div><span class="placetext"></span> ${btn('edit-place', '', 'ປ່ຽນ', 'line')}</div></div>
    <div class="full oldowner" hidden></div><datalist id="owners">${db.owners.map(x => `<option value="${esc(ownerLabel(x))}">`).join('')}</datalist>`);
}
const ownerLabel = o => `${o.name} · ${o.phone || o.code}`;
/* ເຈົ້າຂອງເກົ່າ: ສະແດງສັດທີ່ມີປະຫວັດແລ້ວ ເພື່ອບໍ່ໃຫ້ສ້າງສັດໂຕດຽວກັນຊ້ຳ */
function showOwner(form) {
  const o = by(db.owners, form.elements.owner_id.value), box = form.querySelector('.oldowner'), pets = o ? db.patients.filter(p => p.owner_id === o.id) : [];
  box.hidden = !o;
  box.innerHTML = o ? `<p class="note ok">ເຈົ້າຂອງເກົ່າ ${esc(o.code)}. ${pets.length ? 'ຖ້າສັດໂຕນີ້ເຄີຍມາແລ້ວ ໃຫ້ກົດຊື່ມັນ: ' + pets.map(p => btn('edit-bill', '', esc(p.name), 'line', p.id)).join(' ') : ''} ${btn('new-owner', '', 'ບໍ່ແມ່ນຄົນນີ້', 'line')}</p>` : '';
}
function animalBlock(p) {
  /* ບັດໃໝ່: ໃຊ້ປະເພດ ຫຼື ຊະນິດສັດທີ່ເລືອກໄວ້ໃນໜ້າກ່ອນ */
  const want = p.id ? '' : filters.bk, kind = db.animals.find(a => a.name === want), type = kind ? null : opts('animaltype').find(t => t.name === want);
  const fresh = !db.animals.length || (!!type && !db.animals.some(a => a.type_id === type.id)), n = p.birth_estimated ? months(p.birth_date) : null;
  const choice = (name, label, map, val) => `<label>${label}<select name="${name}">${optionsOf(Object.entries(map).map(([k, v]) => ({ id: k, name: v })), val, 'ບໍ່ຮູ້')}</select></label>`;
  return block(2, 'ຂໍ້ມູນປະຈຳຕົວສັດ', `${field('name', 'ຊື່ສັດ', p.name, 'required maxlength="120" placeholder="ຊື່ ຫຼື ເລກໝາຍຫູ"')}<label>ຊະນິດສັດ<select name="animal_id" required>${optionsOf(type && !fresh ? db.animals.filter(a => a.type_id === type.id) : db.animals, p.animal_id ?? kind?.id, '-- ເລືອກຊະນິດ --')}<option value="new"${fresh ? ' selected' : ''}>+ ເພີ່ມຊະນິດໃໝ່</option></select></label>${field('breed', 'ສາຍພັນ', p.breed, 'maxlength="120"')}
    <div class="full grid newkind"${fresh ? '' : ' hidden'}><label>ຊື່ຊະນິດໃໝ່<input name="new_species" maxlength="120" placeholder="ເຊັ່ນ ໝາ, ແມວ, ງົວ"${fresh ? ' required' : ' disabled'}></label><label>ປະເພດສັດ<select name="type_id"${fresh ? ' required' : ' disabled'}>${optionsOf(opts('animaltype'), type?.id, '-- ເລືອກປະເພດສັດ --')}</select></label></div>
    ${choice('sex', 'ເພດ', SEX, p.sex)}${choice('neutered', 'ການຕອນ', NEUTER, p.neutered)}${field('color', 'ສີ', p.color, 'maxlength="120"')}${field('birth_date', 'ວັນເກີດ (ຖ້າຮູ້)', p.birth_estimated ? '' : p.birth_date, `type="date" max="${when(Date.now())}"`)}<div class="pair"><label>ຫຼື ອາຍຸ (ປີ)<input name="age_y" type="number" min="0" max="150" value="${n === null ? '' : Math.floor(n / 12)}"></label><label>ເດືອນ<input name="age_m" type="number" min="0" max="11" value="${n === null ? '' : n % 12}"></label></div>${field('microchip', 'ເລກ Microchip (ຖ້າມີ)', p.microchip, 'maxlength="40" autocomplete="off"')}`);
}
function readPatient(v, p) {
  let birth = v.birth_date, est = false;
  if (!birth && (v.age_y || v.age_m)) {
    est = true; const total = Number(v.age_y || 0) * 12 + Number(v.age_m || 0);
    if (p.birth_estimated && months(p.birth_date) === total) birth = p.birth_date; // ບໍ່ໄດ້ແກ້ອາຍຸ, ຮັກສາວັນເກົ່າໄວ້
    else { const [Y, M, D] = when(Date.now()).split('-').map(Number); birth = new Date(Date.UTC(Y, M - 1 - total, Math.min(D, 28))).toISOString().slice(0, 10); }
  }
  return { ...Object.fromEntries(['owner_id', 'owner_name', 'phone', 'village', 'district_id', 'name', 'breed', 'new_species', 'type_id', 'sex', 'neutered', 'color', 'microchip', 'history', 'allergies'].map(k => [k, v[k] ?? ''])),
    id: p.id ?? '', animal_id: v.animal_id === 'new' ? '' : v.animal_id, birth_date: birth, birth_estimated: est };
}
const healthFields = p => area('allergies', 'ການແພ້ຢາ (ຖ້າຖາມແລ້ວບໍ່ແພ້ ໃຫ້ພິມ "ບໍ່ມີ")', p.allergies, 'rows="1" maxlength="1000"') + area('history', 'ປະຫວັດພະຍາດເກົ່າ', p.history, 'rows="2" maxlength="4000"');
function visitBlocks(b, p, before, n, items = []) {
  const num = (name, label, attr, hint) => field(name, label, b[name], `type="number" ${attr}${hint ? ` placeholder="ຄັ້ງກ່ອນ ${esc(hint)}"` : ''}`), text = (name, label, rows = 2, attr = '') => area(name, label, b[name], `rows="${rows}" maxlength="2000" ${attr}`);
  const usual = opts('status').find(o => o.name === 'ຍັງຢູ່ໃນການຮັກສາ')?.id;
  return block(n, 'ປະຫວັດການປິ່ນປົວ: ອາການ', `${field('visit_at', 'ວັນທີ ແລະ ເວລາກວດ', when(b.visit_at || Date.now(), true).replace(' ', 'T'), 'type="datetime-local" required')}${field('duration', 'ເປັນມາແລ້ວດົນປານໃດ', b.duration, 'maxlength="200" placeholder="ເຊັ່ນ 3 ມື້"')}${field('vet_name', 'ສັດຕະວະແພດຜູ້ຮັບຜິດຊອບ', b.vet_name, 'required maxlength="200" list="people"')}${text('symptoms', 'ອາການທີ່ເຈົ້າຂອງແຈ້ງ', 2, 'required')}${healthFields(p)}${text('current_meds', 'ຢາທີ່ກຳລັງໃຊ້ຢູ່', 1)}`) +
    block(n + 1, 'ປະຫວັດການປິ່ນປົວ: ຜົນກວດ', `<div class="full grid g4">${num('weight', 'ນ້ຳໜັກ (kg)', 'min="0.001" max="100000" step="any"', before?.weight)}${num('temp', 'ອຸນຫະພູມ (°C)', 'min="0" max="60" step="any"', before?.temp)}${num('pulse', 'ຊີບພະຈອນ (ຄັ້ງ/ນາທີ)', 'min="0" max="2000"', before?.pulse)}${num('resp', 'ການຫາຍໃຈ (ຄັ້ງ/ນາທີ)', 'min="0" max="2000"', before?.resp)}</div>${text('exam', 'ຜົນກວດຮ່າງກາຍອື່ນໆ')}${text('lab', 'ຜົນກວດທາງຫ້ອງທົດລອງ')}`) +
    block(n + 2, 'ປະຫວັດການປິ່ນປົວ: ວິນິດໄສ ແລະ ປິ່ນປົວ', `${text('diagnosis', 'ການວິນິດໄສພະຍາດ', 1)}${text('treatment', 'ວິທີປິ່ນປົວ')}${select('status_id', 'ສະຖານະການປິ່ນປົວ', optionsOf(opts('status'), b.status_id ?? (p.id ? usual : filters.bs || usual), '-- ເລືອກສະຖານະ --'))}<label class="two">ຜົນການປິ່ນປົວ<input name="result" value="${esc(b.result)}" maxlength="2000"></label>`) +
    block(n + 3, 'ລາຍການຢາທີ່ໃຊ້', `<div class="full"><p class="hint">ເລືອກຢາຈາກ Stock. ເມື່ອບັນທຶກ ລະບົບຈະຕັດຈຳນວນອອກຈາກ Stock ໃຫ້ເອງ.</p><div id="rows">${items.map(i => medRow(i)).join('')}</div>${btn('add-row', '', icon('plus') + 'ເພີ່ມລາຍການຢາ', 'line green')}</div>${field('prescriber', 'ຜູ້ສັ່ງຢາ', b.prescriber, 'maxlength="200" list="people" placeholder="ປະຫວ່າງ = ສັດຕະວະແພດຂ້າງເທິງ"')}${field('dispenser', 'ຜູ້ຈ່າຍຢາ', b.dispenser, 'maxlength="200" list="people"')}`) +
    block(n + 4, 'ນັດໝາຍ ແລະ ຕິດຕາມ', `${field('next_visit', 'ນັດກວດຄັ້ງຕໍ່ໄປ', b.next_visit, 'type="date"')}<div class="two quick" role="group" aria-label="ນັດດ່ວນ">${[3, 7, 14, 30].map(d => btn('in-days', d, `ອີກ ${d} ມື້`)).join('')}</div>${text('home_care', 'ຄຳແນະນຳການດູແລຢູ່ເຮືອນ')}${text('drug_response', 'ຜົນຕອບສະໜອງຕໍ່ຢາ', 1)}${text('side_effects', 'ອາການຂ້າງຄຽງ', 1)}`) + datalist('freqs', ['1 ຄັ້ງ/ມື້', '2 ຄັ້ງ/ມື້', '3 ຄັ້ງ/ມື້', 'ທຸກ 48 ຊມ', 'ຄັ້ງດຽວ']);
}
function readVisit(fd) {
  const v = Object.fromEntries([...fd].filter(([k]) => !RX.includes(k))), cols = RX.map(k => fd.getAll(k));
  v.items = cols[0].map((_, i) => Object.fromEntries(RX.map((k, c) => [k, cols[c][i]])));
  if (v.items.length && !v.prescriber.trim()) v.prescriber = v.vet_name;
  return v;
}
const RX = ['medicine_id', 'dose', 'route', 'times', 'start_date', 'end_date', 'qty', 'unit', 'lot_no', 'exp_date', 'advice'];
const distOpts = (prov, val) => optionsOf(prov ? db.districts.filter(d => eq(prov, d.province_id)) : [], val, '-- ເລືອກເມືອງ --');
const photoBox = src => src ? `<img src="${esc(src)}" alt="ຮູບຢາ">` : icon('pills');
const photoField = m => `<div class="photo"><div class="pic big" id="shot">${photoBox(m.photo && photoUrl(m.photo))}</div><div><b>ຮູບຢາ</b> <span class="hint">(ບໍ່ໃສ່ກໍ່ໄດ້)</span><div class="quick"><label class="file">${icon('camera')}ເລືອກຮູບ<input type="file" name="file" accept="image/*"></label>${btn('rm-photo', '', 'ເອົາຮູບອອກ', 'bad')}</div><input type="hidden" name="photo" value="${esc(m.photo)}"></div></div>`;
let shotUrl = '';
function showShot(form) {
  const f = form.elements, file = f.file.files[0]; URL.revokeObjectURL(shotUrl); shotUrl = file ? URL.createObjectURL(file) : '';
  const src = shotUrl || (f.photo.value && photoUrl(f.photo.value));
  $('shot').innerHTML = photoBox(src); form.querySelector('[data-act=rm-photo]').hidden = !src;
}
function showSame(name) {
  const box = $('same'), m = sameName(name, box.dataset.self);
  box.innerHTML = m ? `<div class="note samemed">${m.photo ? `<span class="pic"><img src="${esc(photoUrl(m.photo))}" alt=""></span>` : ''}<div><b>ມີຢານີ້ຢູ່ໃນຮ້ານແລ້ວ</b><p>${esc(m.code)} ${esc(medName(m))} · ຍັງເຫຼືອ ${esc(m.qty)}${m.active ? '' : ' · ປິດໃຊ້ງານຢູ່'}</p><p>ຊື່ດຽວກັນຖືວ່າເປັນຢາຊະນິດດຽວກັນ, ເພີ່ມຊ້ຳບໍ່ໄດ້. ຖ້າຄວາມແຮງຕ່າງກັນ ໃຫ້ຂຽນຄວາມແຮງໃສ່ໃນຊື່ນຳ.</p>${btn('open-same', m.id, 'ເປີດຢານີ້ເພື່ອປັບຈຳນວນ')}</div></div>` : '';
}
const EDIT = {
  patient(id, ownerId) {
    const p = by(db.patients, id) || {}, o = by(db.owners, p.owner_id || ownerId);
    if (id) return void (openForm('ແກ້ໄຂຂໍ້ມູນສັດ ' + p.code, '<p class="hint">ແກ້ຂໍ້ມູນເຈົ້າຂອງບ່ອນນີ້ ຈະປ່ຽນກັບສັດທຸກໂຕຂອງລາວ.</p>' + ownerBlock(o) + animalBlock(p) + block(3, 'ຂໍ້ມູນສຸຂະພາບທີ່ຕ້ອງຮູ້', healthFields(p)), async fd => {
      await run(sb.rpc('save_patient', { p: readPatient(Object.fromEntries(fd), p) })); await loadShop(); draw();
    }, { size: 'xl', icon: 'paw' }), showPlace($('dlg').querySelector('form')));
    billOld = {};
    openForm('ເພີ່ມບັດປິ່ນປົວໃໝ່', ownerBlock(o) + animalBlock(p) + visitBlocks({}, p, null, 3) + people(), async fd => {
      const visit = readVisit(fd), saved = await run(sb.rpc('save_new_visit', { p: { patient: readPatient(visit, {}), visit } }));
      await loadShop(); openId = String(saved); draw(); scrollTo(0, 0);
    }, { size: 'xl', icon: 'stethoscope' });
    const form = $('dlg').querySelector('form'); showPlace(form); showOwner(form);
  },
  prevention(id, patientId) {
    const v = by(db.preventions, id) || { given_on: when(Date.now()) };
    openForm('ວັກຊີນ / ຖ່າຍພະຍາດ', `<div class="grid">${select('kind', 'ປະເພດ', optionsOf(Object.entries(PREVENT).map(([k, name]) => ({ id: k, name })), v.kind, '-- ເລືອກ --'))}${field('name', 'ຊື່ວັກຊີນ ຫຼື ຢາຖ່າຍພະຍາດ', v.name, 'required maxlength="200" list="prevs"')}${field('given_on', 'ວັນທີໃຫ້', v.given_on, `type="date" required max="${when(Date.now())}"`)}${field('next_on', 'ຄັ້ງຕໍ່ໄປ', v.next_on, 'type="date"')}${field('lot_no', 'ເລກລັອດ (Lot)', v.lot_no, 'maxlength="80"')}${field('vet_name', 'ຜູ້ໃຫ້', v.vet_name, 'maxlength="200" list="people"')}</div><p class="hint">ບ່ອນນີ້ບໍ່ຕັດ Stock. ຖ້າຕ້ອງການຕັດ Stock ໃຫ້ຈ່າຍຢາໃນ "ກວດຄັ້ງໃໝ່".</p>${people()}${datalist('prevs', db.preventions.map(x => x.name))}`, fd => {
      const row = Object.fromEntries(fd); return change(upsert('preventions', id, { ...row, name: row.name.trim(), next_on: row.next_on || null, patient_id: patientId }));
    }, { icon: 'syringe' });
  },
  bill(id, patientId) {
    const b = by(db.bills, id) || {}, p = by(db.patients, b.patient_id || patientId), items = id ? db.items.filter(i => i.bill_id === b.id) : [], before = visitsOf(p).find(x => x.id !== b.id && (!id || x.visit_at < b.visit_at));
    billOld = {}; items.forEach(i => { billOld[i.medicine_id] = (billOld[i.medicine_id] || 0) + i.qty; });
    openForm(id ? 'ແກ້ໄຂບັດປິ່ນປົວ ' + b.code : 'ກວດຄັ້ງໃໝ່', `<p class="who">${icon('paw')}<b>${esc(p.name)}</b> ${esc(p.code)} · ${esc(kindOf(p))} · ເຈົ້າຂອງ ${esc(ownerOf(p).name)}</p>${allergy(p)}` + visitBlocks(b, p, before, 1, items) + people(),
      fd => change(sb.rpc('save_bill', { p: { ...readVisit(fd), id: id || '', patient_id: p.id } })), { size: 'xl', icon: 'stethoscope' });
    showLeft();
  },
  med(id) {
    const m = by(db.medicines, id) || { active: true };
    openForm('ຈັດການຂໍ້ມູນຢາ' + (id ? ' ' + m.code : ''), `${photoField(m)}<div class="grid">${field('name', 'ຊື່ສາມັນ (Generic name)', m.name, 'required maxlength="200" autocomplete="off"', 'full')}<div id="same" class="full" role="status" data-self="${esc(id)}"></div>${field('trade_name', 'ຊື່ການຄ້າ (Trade name)', m.trade_name, 'maxlength="200"')}${field('strength', 'ຄວາມແຮງ (ຖ້າຍັງບໍ່ມີໃນຊື່)', m.strength, 'maxlength="120" placeholder="ເຊັ່ນ 250 mg ຫຼື 50 mg/mL"')}${select('category_id', 'ໝວດໝູ່', optionsOf(opts('category'), m.category_id, '-- ເລືອກໝວດໝູ່ --'))}${select('type_id', 'ປະເພດ', optionsOf(opts('medtype'), m.type_id, '-- ເລືອກປະເພດ --'))}${field('price', 'ລາຄາ (ກີບ)', m.price, 'type="number" min="0" step="any" required')}${field('qty', 'ຈຳນວນໃນ Stock', m.qty, 'type="number" min="0" step="any" required')}${area('instruction', 'ຂໍ້ກຳກັບການໃຊ້', m.instruction, 'rows="2" maxlength="2000" placeholder="ຂຽນຕາມສະຫຼາກຢາ ພ້ອມແຫຼ່ງອ້າງອີງ. ບໍ່ມີແຫຼ່ງອ້າງອີງ ໃຫ້ປະຫວ່າງ."')}${field('lot_no', 'ເລກລັອດ (Lot)', m.lot_no, 'maxlength="80"', 'full')}${field('mfg_date', 'ວັນຜະລິດ', m.mfg_date, 'type="date"')}${field('exp_date', 'ວັນໝົດອາຍຸ', m.exp_date, 'type="date"')}${check('is_public', 'ສະແດງຊື່, ຮູບ ແລະ ລາຄາໃນໜ້າສິນຄ້າ (ຕ້ອງເປີດຮ້ານເປັນສາທາລະນະກ່ອນ)', m.is_public)}${check('active', 'ໃຊ້ງານຢູ່', m.active)}</div>`,
      async fd => {
        const { file, ...row } = Object.fromEntries(fd), old = m.photo || '';
        if (sameName(row.name, id)) { showSame(row.name); throw new Error('ບັນທຶກບໍ່ໄດ້: ມີຢາຊື່ນີ້ຢູ່ແລ້ວ'); }
        const added = file.size ? await uploadPhoto(file) : '';
        if (added) row.photo = added;
        try { await run(sb.rpc('save_medicine', { p: { ...row, id, prev_qty: m.qty ?? 0, is_public: fd.has('is_public'), active: fd.has('active') } })); }
        catch (x) { dropPhoto(added); throw x; }
        if (old !== row.photo) dropPhoto(old);
        await Promise.all([loadShop(), loadPublic()]); draw();
      }, { tone: 'success' });
    showShot($('dlg').querySelector('form'));
  },
  cash(id, kind) {
    const c = by(db.cash, id) || { day: (tab === 'cash' && filters.cd) || db.today }, usual = kind === 'out' ? ['ຊື້ຢາເຂົ້າຮ້ານ', 'ຄ່າເຊົ່າ', 'ຄ່າໄຟຟ້າ', 'ຄ່ານ້ຳ', 'ເງິນເດືອນ', 'ຄ່າຂົນສົ່ງ'] : ['ຂາຍຢາໜ້າຮ້ານ', 'ຂາຍອຸປະກອນ'];
    openForm((id ? 'ແກ້ໄຂ' : 'ບັນທຶກ') + CASH[kind], `<div class="grid">${field('name', 'ລາຍການ', c.name, 'required maxlength="200" list="cashnames" autocomplete="off"', 'full')}${field('amount', 'ຈຳນວນເງິນ (ກີບ)', c.amount, 'type="number" min="1" max="1000000000000" step="any" required')}${field('day', 'ວັນທີ', c.day, `type="date" required max="${esc(db.today)}"`)}${field('note', 'ໝາຍເຫດ', c.note, 'maxlength="1000"', 'full')}</div>${kind === 'in' ? '<p class="hint">ບໍ່ຕ້ອງໃສ່ຍອດໃບບິນປິ່ນປົວບ່ອນນີ້: ລະບົບນັບໃຫ້ແລ້ວ.</p>' : ''}${datalist('cashnames', [...usual, ...db.cash.filter(x => x.kind === kind).map(x => x.name)])}`,
      fd => change(upsert('cash_entries', id, { kind, day: fd.get('day'), name: fd.get('name').trim(), amount: fd.get('amount'), note: fd.get('note').trim() })), { tone: kind === 'in' ? 'success' : 'danger', icon: 'wallet' });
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
  patient: ['ທ່ານຕ້ອງການລົບສັດໂຕນີ້ແມ່ນບໍ່? ບັນທຶກວັກຊີນ ແລະ ຖ່າຍພະຍາດຂອງມັນຈະຖືກລົບນຳ. ສັດທີ່ມີບັດປິ່ນປົວແລ້ວ ລົບບໍ່ໄດ້.', async id => {
    const p = by(db.patients, id); await run(sb.from('patients').delete().eq('id', id));
    if (!db.patients.some(x => x.owner_id === p.owner_id && x.id !== p.id)) await run(sb.from('owners').delete().eq('id', p.owner_id)); // ເຈົ້າຂອງທີ່ບໍ່ມີສັດເຫຼືອ
    openId = ''; await loadShop(); draw();
  }],
  prevention: ['ທ່ານຕ້ອງການລົບບັນທຶກນີ້ແມ່ນບໍ່?', id => change(sb.from('preventions').delete().eq('id', id))],
  med: ['ທ່ານຕ້ອງການລົບຂໍ້ມູນຢານີ້ແມ່ນບໍ່? ປະຫວັດ Stock ຂອງມັນຈະຖືກລົບນຳ. ຢາທີ່ມີໃນບັດປິ່ນປົວແລ້ວລົບບໍ່ໄດ້, ໃຫ້ປິດ "ໃຊ້ງານຢູ່" ແທນ.', async id => { const { photo } = by(db.medicines, id); await run(sb.from('medicines').delete().eq('id', id)); dropPhoto(photo); await loadShop(); draw(); }],
  prov: ['ທ່ານຕ້ອງການລົບແຂວງນີ້ແມ່ນບໍ່?', id => change(sb.from('provinces').delete().eq('id', id))],
  animal: ['ທ່ານຕ້ອງການລົບຂໍ້ມູນສັດນີ້ແມ່ນບໍ່?', id => change(sb.from('animals').delete().eq('id', id))], dist: ['ທ່ານຕ້ອງການລົບເມືອງນີ້ແມ່ນບໍ່?', id => change(sb.from('districts').delete().eq('id', id))],
  cash: ['ທ່ານຕ້ອງການລົບລາຍການເງິນນີ້ແມ່ນບໍ່?', id => change(sb.from('cash_entries').delete().eq('id', id))],
  option: ['ທ່ານຕ້ອງການລົບຂໍ້ມູນນີ້ແມ່ນບໍ່?', id => change(sb.from('options').delete().eq('id', id))],
  post: ['ທ່ານຕ້ອງການລົບເນື້ອໃນນີ້ແມ່ນບໍ່?', async id => { await run(sb.from('posts').delete().eq('id', id)); await loadPublic(); draw(); }]
};
function viewBill(id) {
  const b = by(db.bills, id), p = by(db.patients, b.patient_id);
  openForm('ບັດປິ່ນປົວ ' + b.code, factList([['ສັດ', `${p.name} (${p.code})`], ['ຊະນິດ / ສາຍພັນ', kindOf(p)], ['ເຈົ້າຂອງສັດ', b.owner_name], ['ທີ່ຢູ່', place(b)], ['ວັນທີກວດ', when(b.visit_at, true)], ['ສະຖານະ', badge('info', nm(db.options, b.status_id)), 1]]) + allergy(p) + visitHtml(b), null, { size: 'xl', tone: 'info', icon: 'file-medical' });
}

/* ========== ໃບບິນຂອງລູກຄ້າ ========== */
const PAPER = { A5: 'A5', A4: 'A4', roll: 'ເຈ້ຍມ້ວນ 80 mm' };
const feeRow = (f = {}) => `<div class="fee"><input name="fee" value="${esc(f.name)}" maxlength="120" list="feenames" placeholder="ຊື່ຄ່າບໍລິການ" aria-label="ຊື່ຄ່າບໍລິການ"><input name="amount" value="${esc(f.amount)}" type="number" min="0" step="any" placeholder="ກີບ" aria-label="ຈຳນວນເງິນ (ກີບ)">${iconBtn('rm-fee', '', 'xmark', 'ລົບຄ່າບໍລິການ', 'danger')}</div>`;
/* ລາຄາທີ່ເຄີຍບັນທຶກໃນໃບບິນມາກ່ອນ, ບໍ່ມີຈຶ່ງໃຊ້ລາຄາປັດຈຸບັນ. ຢາທີ່ຍັງບໍ່ມີລາຄາ ປະຫວ່າງໄວ້ໃຫ້ໃສ່ເອງ. ຢາດຽວກັນຫຼາຍແຖວ ຈັບຄູ່ຕາມລຳດັບ. */
function receiptLines(b) {
  const old = [...(b.receipt?.prices || [])];
  return db.items.filter(i => i.bill_id === b.id).map(i => {
    const at = old.findIndex(x => x.medicine_id === i.medicine_id), m = by(db.medicines, i.medicine_id);
    return { ...i, name: medName(m), price: at < 0 ? m?.price || '' : old.splice(at, 1)[0].price };
  });
}
const lineSum = (qty, price) => Math.round(qty * price);
function readReceipt(form, lines) {
  const fd = new FormData(form), prices = fd.getAll('price').map(Number), amounts = fd.getAll('amount');
  const fees = fd.getAll('fee').map((name, i) => ({ name: name.trim(), amount: Number(amounts[i]) })).filter(f => f.amount > 0);
  const sub = lines.reduce((t, l, i) => t + lineSum(l.qty, prices[i]), 0) + fees.reduce((t, f) => t + f.amount, 0), discount = Number(fd.get('discount'));
  return { prices, fees, sub, discount, total: sub - discount };
}
let billLines = [];
function showTotal(form) {
  form.querySelector('.err').hidden = true;
  const r = readReceipt(form, billLines);
  form.querySelectorAll('.sum').forEach((x, i) => { x.textContent = money(lineSum(billLines[i].qty, r.prices[i])); });
  form.querySelector('.grand').textContent = money(r.total) + ' ກີບ'; form.querySelector('.grand').classList.toggle('over', r.total < 0);
}
function receiptForm(id) {
  const b = by(db.bills, id), p = by(db.patients, b.patient_id), old = b.receipt, lines = billLines = receiptLines(b), s = db.shop, none = lines.filter(l => l.price === '').length;
  const names = db.bills.flatMap(x => (x.receipt?.fees || []).map(f => f.name));
  openForm('ພິມໃບບິນ ' + b.code, `<p class="who">${icon('user')}<b>${esc(b.owner_name)}</b> · ${icon('paw')}${esc(p.name)} (${esc(kindOf(p))}) · ${when(b.visit_at, true)}</p>
    ${none ? `<p class="note">ມີຢາ ${none} ລາຍການຍັງບໍ່ມີລາຄາ. ໃຫ້ໃສ່ລາຄາຂ້າງລຸ່ມ (ໃສ່ 0 ຖ້າບໍ່ຄິດເງິນ). ລາຄານີ້ໃຊ້ກັບໃບບິນນີ້ເທົ່ານັ້ນ.</p>` : ''}
    <h3>ຄ່າຢາ</h3>${table([['ຢາ'], ['ຈຳນວນ'], ['ລາຄາ/ໜ່ວຍ (ກີບ)'], ['ລວມ (ກີບ)', 'n']], lines.map(l => [esc(l.name), `<span class="nw">${esc(l.qty)} ${esc(l.unit)}</span>`, `<input name="price" type="number" min="0" step="any" required value="${esc(l.price)}" aria-label="ລາຄາ ${esc(l.name)}">`, '<span class="sum"></span>']), 'ບັດນີ້ບໍ່ມີຢາ')}
    <h3 class="gap">ຄ່າບໍລິການ</h3><div id="fees">${(old ? old.fees : [{ name: 'ຄ່າກວດ' }]).map(feeRow).join('')}</div>${btn('add-fee', '', icon('plus') + 'ເພີ່ມຄ່າບໍລິການ', 'line green')}${datalist('feenames', ['ຄ່າກວດ', 'ຄ່າສັກຢາ', 'ຄ່າຜ່າຕັດ', 'ຄ່າຝາກສັດ', 'ຄ່າເດີນທາງ', ...names])}
    <div class="grid pay">${field('discount', 'ສ່ວນຫຼຸດ (ກີບ)', old?.discount || '', 'type="number" min="0" step="any"')}<label>ຂະໜາດເຈ້ຍ<select name="paper">${optionsOf(Object.entries(PAPER).map(([k, name]) => ({ id: k, name })), localStorage.getItem('paper') || 'A5', '').replace(/<option value="">.*?<\/option>/, '')}</select></label></div>
    <p class="due">ລວມທັງໝົດ <b class="grand" aria-live="polite"></b></p>
    ${s.phone && s.address ? '' : '<p class="hint">ໃບບິນຍັງຂາດເບີໂທ ຫຼື ທີ່ຢູ່ຮ້ານ. ໃສ່ໄດ້ທີ່ <a href="#account">ບັນຊີຮ້ານ</a>.</p>'}`, async (fd, form) => {
    const r = readReceipt(form, lines);
    if (!lines.length && !r.fees.length) throw new Error('ຍັງບໍ່ມີລາຍການເກັບເງິນ. ໃຫ້ໃສ່ຄ່າບໍລິການກ່ອນ.');
    if (r.fees.some(f => !f.name)) throw new Error('ໃຫ້ໃສ່ຊື່ຄ່າບໍລິການ');
    if (r.total < 0) throw new Error('ສ່ວນຫຼຸດຫຼາຍກວ່າຍອດລວມ');
    localStorage.setItem('paper', fd.get('paper'));
    await change(sb.from('bills').update({ receipt: { prices: lines.map((l, i) => ({ medicine_id: l.medicine_id, price: r.prices[i] })), fees: r.fees, discount: r.discount } }).eq('id', b.id));
    printReceipt(b, p, lines, r, fd.get('paper'));
  }, { size: 'lg', tone: 'success', icon: 'print', ok: 'ບັນທຶກ ແລະ ພິມ' });
  showTotal($('dlg').querySelector('form'));
}
function printReceipt(b, p, lines, r, paper) {
  const s = db.shop, box = $('print'), phone = ownerOf(p).phone;
  const rows = [...lines.map((l, i) => [`${esc(l.name)}<small>${esc([l.dose, l.route, l.times].filter(Boolean).join(' · '))}</small>`, `${esc(l.qty)} ${esc(l.unit)}`, money(r.prices[i]), money(lineSum(l.qty, r.prices[i]))]), ...r.fees.map(f => [esc(f.name), '1', money(f.amount), money(f.amount)])];
  box.className = paper;
  box.innerHTML = `<style></style><header><h1>${esc(s.name)}</h1>${s.address ? `<p>${esc(s.address)}</p>` : ''}${s.phone ? `<p>ໂທ: ${esc(s.phone)}</p>` : ''}<h2>ໃບບິນ</h2></header>
    <dl>${[['ເລກທີ', b.code], ['ວັນທີກວດ', when(b.visit_at)], ['ລູກຄ້າ', b.owner_name], ['ເບີໂທ', phone], ['ສັດ', `${p.name} (${kindOf(p)})`], ['ທີ່ຢູ່', place(b)]].filter(x => x[1]).map(x => `<div><dt>${x[0]}:</dt> <dd>${esc(x[1])}</dd></div>`).join('')}</dl>
    <table><thead><tr><th>ລາຍການ</th><th>ຈຳນວນ</th><th>ລາຄາ</th><th>ລວມ</th></tr></thead><tbody>${rows.map(x => `<tr>${x.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <div class="sums">${r.discount ? `<p><span>ລວມ</span><span>${money(r.sub)}</span></p><p><span>ສ່ວນຫຼຸດ</span><span>-${money(r.discount)}</span></p>` : ''}<p class="all"><span>ລວມທັງໝົດ</span><span>${money(r.total)} ກີບ</span></p></div>
    ${b.next_visit ? `<p>ນັດກວດຄັ້ງຕໍ່ໄປ: <b>${esc(b.next_visit)}</b></p>` : ''}
    <div class="signs"><span>ລູກຄ້າ</span><span>ຜູ້ຮັບເງິນ</span></div><p class="thanks">ຂໍຂອບໃຈທີ່ໃຊ້ບໍລິການ</p>`;
  /* ເຈ້ຍມ້ວນ: ວັດຄວາມສູງຂອງໃບບິນກ່ອນ ເພື່ອບໍ່ໃຫ້ເຈ້ຍອອກຍາວເກີນ */
  const size = paper === 'roll' ? `80mm ${Math.max(90, Math.ceil(box.offsetHeight * 25.4 / 96) + 10)}mm` : paper;
  box.querySelector('style').textContent = `@page{size:${size};margin:${paper === 'roll' ? '4mm' : paper === 'A5' ? '10mm' : '15mm'}}`;
  setTimeout(() => window.print()); // ໃຫ້ຟອມປິດກ່ອນ
}
function csv(key) {
  const names = { category_id: db.options, type_id: db.options, status_id: db.options, animal_id: db.animals, owner_id: db.owners, patient_id: db.patients, medicine_id: db.medicines, district_id: db.districts, province_id: db.provinces };
  const rows = db[key]; if (!rows.length) return toast('ຕາຕະລາງນີ້ຍັງຫວ່າງ');
  const cols = Object.keys(rows[0]);
  /* ຂໍ້ຄວາມທີ່ຂຶ້ນຕົ້ນດ້ວຍ = + - @ ຖືກໃສ່ ' ເພື່ອບໍ່ໃຫ້ Excel ເຮັດວຽກເປັນສູດ */
  const cell = v => { let s = v && typeof v === 'object' ? JSON.stringify(v) : String(v ?? ''); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const text = [cols.map(c => cell(c.replace(/_id$/, names[c] ? '_name' : '_id'))), ...rows.map(r => cols.map(c => cell(names[c] ? nm(names[c], r[c]) : r[c])))].map(r => r.join(',')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv' })); a.download = `${key}-${db.today}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ========== ເສັ້ນທາງ ແລະ ເຫດການ ========== */
const page = () => { const p = location.hash.slice(1) || 'home'; if (!Object.hasOwn(PAGES, p)) return 'home'; if (['manage', 'account'].includes(p) && !db) return 'login'; if (['login', 'register'].includes(p) && db) return 'manage'; return p; };
function paintCharts(animate) {
  charts.forEach(c => c.destroy()); charts = [];
  if (page() !== 'manage' || !['dash', 'bill', 'cash'].includes(tab)) return;
  const add = (id, cfg) => { if ($(id)) charts.push(new window.Chart($(id), cfg)); };
  const still = !animate || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const base = { responsive: true, maintainAspectRatio: false, ...(still && { animation: false }) };
  window.Chart.defaults.font.family = '"Noto Sans Lao", "Phetsarath OT", sans-serif';
  if (tab === 'bill') {
    const p = by(db.patients, openId), w = p ? visitsOf(p).filter(b => b.weight !== null).reverse() : [];
    return add('chartWeight', { type: 'line', data: { labels: w.map(b => when(b.visit_at)), datasets: [{ label: 'ນ້ຳໜັກ (kg)', data: w.map(b => b.weight), borderColor: '#0d6efd', backgroundColor: '#0d6efd', tension: .2 }] }, options: { ...base, animation: false, plugins: { legend: { display: false } } } });
  }
  const noGrid = { grid: { display: false }, border: { display: false } }, whole = { beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#e8edf3' }, border: { display: false } };
  const clean = { ...base, plugins: { legend: { display: false } } };
  if (tab === 'cash') {
    const cashBar = (label, k, color) => ({ label, data: cashWeek.map(w => w[k]), backgroundColor: color, maxBarThickness: 22, borderRadius: 4 });
    return add('chartCash', { type: 'bar', data: { labels: cashWeek.map(w => w.name), datasets: [cashBar('ລາຍຮັບ', 'in', IN_COLOR), cashBar('ລາຍຈ່າຍ', 'out', OUT_COLOR)] }, options: { ...clean, interaction: { mode: 'index', intersect: false }, scales: { x: noGrid, y: { ...whole, ticks: { precision: 0, callback: v => money(v) } } } } });
  }
  const { st, months, cats } = dashData;
  add('chartVisits', { type: 'bar', data: { labels: months.map(m => m.name), datasets: st.map(s => ({ label: s.name, data: months.map(m => m.by[s.id] || 0), backgroundColor: s.color, maxBarThickness: 24, borderRadius: 4, borderColor: '#fff', borderWidth: { top: 2 }, borderSkipped: false })) }, options: { ...clean, interaction: { mode: 'index', intersect: false }, scales: { x: { ...noGrid, stacked: true }, y: { ...whole, stacked: true, suggestedMax: 4 } } } });
  add('chartTreatment', { type: 'doughnut', data: { labels: st.map(s => s.name), datasets: [{ data: st.map(s => s.n), backgroundColor: st.map(s => s.color), borderColor: '#fff', borderWidth: 2 }] }, options: { ...clean, cutout: '74%' } });
  const bar = (label, k) => ({ label, data: cats.map(c => c[k]), backgroundColor: STOCK[k], maxBarThickness: 20, borderColor: '#fff', borderWidth: { right: 2 }, borderSkipped: false });
  add('chartStock', { type: 'bar', data: { labels: cats.map(c => c.name), datasets: [bar('ຢາຍັງພຽງພໍ', 'g'), bar('ຢາໃກ້ໝົດ', 'a'), bar('ຢາໝົດແລ້ວ', 'r')] }, options: { ...clean, indexAxis: 'y', interaction: { mode: 'index', axis: 'y', intersect: false }, scales: { x: { ...whole, stacked: true }, y: { ...noGrid, stacked: true } } } });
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
  const before = inDialog && db ? new Set(lowMeds().map(m => m.id)) : null;
  try {
    await job(new FormData(form), form);
    if (inDialog) {
      $('dlg').close();
      const fresh = before && db ? lowMeds().filter(m => !before.has(m.id)) : []; // ຢາທີ່ຫາກໍ່ຫຼຸດລົງຮອດເກນ
      if (fresh.length) toast(`ບັນທຶກສຳເລັດ. ຢາໃກ້ໝົດ: ${fresh.slice(0, 3).map(m => `${m.name} ເຫຼືອ ${m.qty}`).join(', ')}${fresh.length > 3 ? ` ແລະ ອີກ ${fresh.length - 3} ລາຍການ` : ''}`, 8000);
      else toast('ບັນທຶກສຳເລັດ');
    }
  }
  catch (x) { box.textContent = x.message; box.hidden = false; }
  finally { go.disabled = false; }
});
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tab) { tab = b.dataset.tab; openId = ''; if (page() === 'manage') draw(); else location.hash = 'manage'; scrollTo(0, 0); return; }
  const { act, id, kind } = b.dataset; if (!act) return;
  const [verb, what] = act.split('-');
  if (act === 'logout') { await sb.auth.signOut(); user = db = null; tab = 'dash'; sec = 'find'; openId = ''; filters = {}; location.hash = 'home'; draw(); }
  else if (act === 'close') $('dlg').close();
  else if (act === 'sec') { sec = id; draw(); }
  else if (act === 'open-patient') { openId = id; draw(); scrollTo(0, 0); }
  else if (act === 'back') { openId = ''; draw(); scrollTo(0, 0); }
  else if (act === 'add-row') { $('rows').querySelector('.note')?.remove(); $('rows').insertAdjacentHTML('beforeend', medRow()); const row = $('rows').lastElementChild, start = row.querySelector('[name=start_date]'); if (start) { start.value = b.form.elements.visit_at.value.slice(0, 10); row.querySelector('select').focus(); } }
  else if (act === 'rm-row') { b.closest('.rx').remove(); showLeft(); }
  else if (act === 'edit-place') { showPlace(b.form, true); b.form.elements.village.focus(); }
  else if (act === 'new-owner') {
    const x = b.form, f = x.elements;
    ['owner_id', 'owner_name', 'phone'].forEach(k => { f[k].value = ''; });
    f.village.value = (filters.bv || '').trim(); f.province.value = filters.bp || ''; f.district_id.innerHTML = distOpts(filters.bp, filters.bd);
    showPlace(x); showOwner(x); f.owner_name.focus();
  }
  else if (act === 'in-days') { const f = b.form.elements; f.next_visit.value = new Date(Date.parse(f.visit_at.value.slice(0, 10)) + id * 864e5).toISOString().slice(0, 10); }
  else if (act === 'view-bill') viewBill(id);
  else if (act === 'print-bill') receiptForm(id);
  else if (act === 'add-fee') { $('fees').insertAdjacentHTML('beforeend', feeRow()); $('fees').lastElementChild.querySelector('input').focus(); }
  else if (act === 'rm-fee') { const form = b.form; b.closest('.fee').remove(); showTotal(form); }
  else if (act === 'view-photo') { const m = by(db.medicines, id); openForm(medName(m), `<img class="full-photo" src="${esc(photoUrl(m.photo))}" alt="${esc(m.name)}">`, null, { tone: 'success' }); }
  else if (act === 'rm-photo') { const f = b.form.elements; f.file.value = f.photo.value = ''; showShot(b.form); f.file.focus(); }
  else if (act === 'open-same') { EDIT.med(id); $('dlg').querySelector('[name=qty]').focus(); }
  else if (act === 'kpi') viewKpi(id);
  else if (act === 'cash-day') { filters.cd = id; draw(false); scrollTo(0, 0); }
  else if (act === 'csv') csv(id);
  else if (verb === 'edit') EDIT[what](id, kind);
  else if (verb === 'del') openForm('ຢືນຢັນການລົບ', `<p>${DEL[what][0]}</p>`, () => DEL[what][1](id), { size: 'sm', tone: 'danger', ok: 'ລົບ' });
});
document.addEventListener('input', e => { if (e.target.id === 'kind') setKind(e.target.value, true); });
document.addEventListener('focusin', e => { if (e.target.id === 'kind') showKinds(true); });
document.addEventListener('focusout', e => { if (e.target.id === 'kind' && $('kinds')) showKinds(false); });
document.addEventListener('mousedown', e => { if (e.target.closest('#kinds')) e.preventDefault(); else if (e.target.id === 'kind') showKinds(true); });
document.addEventListener('click', e => { const li = e.target.closest('#kinds [role=option]'); if (li) setKind(li.textContent, false); });
document.addEventListener('keydown', e => {
  if (e.target.id !== 'kind' || e.isComposing) return;
  const all = [...$('kinds').querySelectorAll('[role=option]')], at = all.findIndex(x => x.getAttribute('aria-selected') === 'true');
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); if ($('kinds').hidden) return showKinds(true); if (!all.length) return;
    const next = e.key === 'ArrowDown' ? (at + 1) % all.length : at < 1 ? all.length - 1 : at - 1;
    all.forEach((x, i) => x.setAttribute('aria-selected', i === next)); all[next].scrollIntoView({ block: 'nearest' }); e.target.setAttribute('aria-activedescendant', 'kind' + next);
  } else if (e.key === 'Enter' && !$('kinds').hidden && all.length) { e.preventDefault(); setKind((all[at] || all[0]).textContent, false); }
  else if (e.key === 'Escape') { if ($('kinds').hidden) setKind('', false); else showKinds(false); }
});
function onFilter(e) {
  const k = e.target.dataset.f; if (!k) return;
  filters[k] = e.target.value; if (k === 'bp') filters.bd = ''; if (k === 'bp' || k === 'bd') filters.bv = '';
  const pos = e.target.type === 'search' ? e.target.selectionStart : null; draw(false);
  const again = document.querySelector(`[data-f="${k}"]`); again.focus(); if (pos !== null) again.setSelectionRange(pos, pos);
}
document.addEventListener('input', e => { if (e.target.type === 'search' && !e.isComposing) onFilter(e); });
document.addEventListener('compositionend', e => { if (e.target.type === 'search') onFilter(e); });
function fillOwner(form, o) {
  const f = form.elements, prov = by(db.districts, o.district_id)?.province_id;
  f.owner_id.value = o.id; f.owner_name.value = o.name; f.phone.value = o.phone; f.village.value = o.village; f.province.value = prov; f.district_id.innerHTML = distOpts(prov, o.district_id);
  showPlace(form); showOwner(form);
}
const digitsOf = s => s.replace(/\D/g, '');
document.addEventListener('change', e => {
  const t = e.target, f = t.form?.elements; if (t.tagName === 'SELECT' || t.type === 'date') onFilter(e);
  if (t.name === 'province') f.district_id.innerHTML = distOpts(t.value);
  else if (t.name === 'owner_name' && !f.owner_id.value) { const o = db.owners.find(x => ownerLabel(x) === t.value); if (o) fillOwner(t.form, o); }
  else if (t.name === 'phone' && f.owner_id && f.visit_at && !f.owner_id.value && digitsOf(t.value).length > 6) {
    const same = db.owners.filter(o => digitsOf(o.phone) === digitsOf(t.value));
    if (same.length === 1 && (!f.owner_name.value.trim() || f.owner_name.value.trim() === same[0].name)) { fillOwner(t.form, same[0]); toast('ພົບເຈົ້າຂອງເກົ່າ: ' + same[0].name); }
  } else if (t.name === 'animal_id') { const on = t.value === 'new', box = t.form.querySelector('.newkind'); box.hidden = !on; box.querySelectorAll('input, select').forEach(x => { x.disabled = !on; x.required = on; }); }
  else if (t.name === 'medicine_id') {
    const m = by(db.medicines, t.value), row = t.closest('.rx'), set = (n, v) => { row.querySelector(`[name=${n}]`).value = v ?? ''; };
    set('lot_no', m?.lot_no); set('exp_date', m?.exp_date); row.querySelector('div.label').innerHTML = adviceOf(m); showLeft();
  }
});
document.addEventListener('input', e => { if (e.target.name === 'qty' && e.target.closest('.rx')) showLeft(); else if (e.target.form?.elements.paper) showTotal(e.target.form); });
document.addEventListener('input', e => { if (e.target.name === 'name' && e.target.closest('dialog') && $('same')) showSame(e.target.value); });
document.addEventListener('change', e => { if (e.target.name === 'file') showShot(e.target.form); });
/* ຟອມຍາວ: ກົດ Esc ບໍ່ໃຫ້ປິດ ເພື່ອບໍ່ໃຫ້ຂໍ້ມູນທີ່ພິມແລ້ວເສຍ */
$('dlg').addEventListener('cancel', e => { if (e.target === $('dlg') && $('dlg').className === 'xl' && onSave) { e.preventDefault(); toast('ກົດ "ຍົກເລີກ" ຖ້າຕ້ອງການປິດໂດຍບໍ່ບັນທຶກ'); } });
addEventListener('hashchange', () => { if ($('dlg').open) $('dlg').close(); draw(); scrollTo(0, 0); });
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && db) { user = db = null; draw(); } });
/* GitHub Pages ໃຫ້ browser ຈື່ index.html ໄວ້ 10 ນາທີ ແລະ ໜ້າທີ່ເປີດຄ້າງບໍ່ໂຫຼດເອງ: ຖ້າມີສະບັບໃໝ່ ໃຫ້ໂຫຼດຄືນເທື່ອດຽວ */
async function freshen() {
  const v = t => t?.match(/app\.js\?v=(\d+)/)?.[1], mine = v(document.querySelector('script[src^="app.js"]')?.getAttribute('src'));
  try {
    const r = await fetch(location.pathname, { cache: 'reload' }), latest = r.ok && v(await r.text());
    if (!mine || !latest || +latest <= +mine || $('dlg').open || ['login', 'register', 'account'].includes(page()) || sessionStorage.fresh === latest) return;
    sessionStorage.fresh = latest; location.reload();
  } catch { /* ບໍ່ມີອິນເຕີເນັດ: ໃຊ້ໜ້າເດີມຕໍ່ໄປ */ }
}
freshen(); document.addEventListener('visibilitychange', () => { if (!document.hidden) freshen(); });
sb.auth.getSession().then(r => enter(r.data.session)).catch(x => toast(x.message)).finally(() => draw());
}
