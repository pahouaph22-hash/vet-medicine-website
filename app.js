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

let user = null, info = { name: 'ລະບົບຄຸ້ມຄອງຂໍ້ມູນຢາ ແລະ ການປິ່ນປົວສັດ', phone: '' };
let db = null, tab = 'dash', filters = {}, sec = 'find', openId = '', onSave = null, toastTimer = 0, busy = 0, charts = [], dashData = null, cashBars = [], logs = null, logMore = false, mine = null, pay = null;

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
  if (/Database error saving new user/i.test(m)) return 'ລະຫັດເຊີນບໍ່ຖືກຕ້ອງ, ໃຊ້ແລ້ວ ຫຼື ໝົດອາຍຸ. ໃຫ້ຂໍລະຫັດໃໝ່ຈາກເຈົ້າຂອງຮ້ານ.';
  if (/row-level security|permission denied/i.test(m)) return 'ບັນຊີຂອງທ່ານບໍ່ມີສິດເຮັດລາຍການນີ້. ກະລຸນາແຈ້ງເຈົ້າຂອງຮ້ານ.';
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
  catch (e) { throw Object.assign(new Error(explain(e)), { code: e?.code }); }
  finally { if (!--busy) $('busy').hidden = true; }
}
const newForms = () => sb.from('intakes').select('id,name,data,created_at').eq('status', 'new').order('id', { ascending: false });
const loadShop = async () => { const [shop, forms] = await Promise.all([run(sb.rpc('load_shop')), run(newForms())]); const status = await run(sb.rpc('pay_status')); db = shop; db.intakes = forms; logs = null; mine = status;
  /* mine = ການຈ່າຍເງິນຂອງບັນຊີນີ້, pay = ລາຄາ ແລະ ບັນຊີຮັບເງິນ, db.pay = ທຸກຮ້ານ (ສະເພາະຜູ້ດູແລລະບົບ). ເບິ່ງ 016_shop_payment.sql */
  if (mine.kind || db.admin) pay = await run(sb.from('pay_info').select('open_price,month_price,year_price,bank,account_name,account_no,note,qr').single());
  if (db.admin) db.pay = await run(sb.rpc('pay_admin'));
};
const change = async query => { await run(query); await loadShop(); draw(); };

/* ========== ເຈົ້າຂອງ ແລະ ພະນັກງານ ========== */
/* ສິດແທ້ບັງຄັບຢູ່ໃນຖານຂໍ້ມູນ (010_staff_accounts.sql). ບ່ອນນີ້ພຽງແຕ່ເຊື່ອງປຸ່ມທີ່ໃຊ້ບໍ່ໄດ້. */
const PERMS = [['stock', 'ເພີ່ມຢາ ແລະ ປັບ Stock'], ['med', 'ແກ້ຂໍ້ມູນຢາ (ຊື່, ລາຄາ, ຮູບ)'], ['bill', 'ການປິ່ນປົວ, ຈ່າຍຢາ ແລະ ໃບບິນ'], ['cash', 'ລາຍຮັບ-ລາຍຈ່າຍ'], ['setup', 'ສັດ, ແຂວງ/ເມືອງ ແລະ ການຕັ້ງຄ່າ'], ['del', 'ລົບຂໍ້ມູນ']];
/* ຮ້ານຕົວຢ່າງ: ເປີດເວັບແລ້ວເຫັນລະບົບທັນທີ ໂດຍບໍ່ຕ້ອງ login. ເປີດ-ປິດໃນ config.js */
const DEMO = window.APP_CONFIG.demo || { on: false }, isDemo = () => DEMO.on && !!user && user.email === DEMO.email;
const isOwner = () => db.me.role === 'owner', may = k => db.me.can[k];
const NEED = { med: 'med', bill: 'bill', patient: 'bill', prevention: 'bill', vaccination: 'bill', petphotos: 'bill', cash: 'cash', intake: 'bill', animal: 'setup', prov: 'setup', dist: 'setup', option: 'setup' };
function allowed(act, id) {
  const [verb, what] = act.split('-');
  if (act === 'open-same') return may('stock') || may('med');
  if (act === 'edit-med') return may('stock') || (id && may('med'));
  if (act === 'print-bill' || act === 'pet-link') return may('bill');
  return !['edit', 'del'].includes(verb) || !NEED[what] || (may(NEED[what]) && (verb === 'edit' || may('del')));
}
const gate = root => { if (db?.shop && !isOwner()) root.querySelectorAll('[data-act]').forEach(b => { if (!allowed(b.dataset.act, b.dataset.id)) b.remove(); }); };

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

/* ---------- ດາວໂຫຼດ Excel ---------- */
/* xls() ວາງປຸ່ມເທິງຕາຕະລາງ. rows = ແຖວດຽວກັບທີ່ຄົ້ນຫາຢູ່ (ຄົບທຸກແຖວ ເຖິງໜ້າຈໍສະແດງບໍ່ໝົດ) ຫຼື function ທີ່ໄປດຶງມາ, cols = [[ຫົວຖັນ, ແຖວ => ຄ່າ]], k = ຊ່ອງວັນທີຂອງແຖບນັ້ນ */
const sheets = new Map();
function xls(name, rows, cols, o = {}) {
  if (Array.isArray(rows) && !rows.length) return '';
  sheets.set(name, { rows, cols, ...o });
  return `<div class="xls">${btn('xls', name, `${icon('download')}ດາວໂຫຼດ Excel${Array.isArray(rows) ? ` (${rows.length})` : ''}`, 'line green')}</div>`;
}
async function saveXls(name) {
  const { rows, cols, k, days, sum } = sheets.get(name), list = Array.isArray(rows) ? rows : await rows();
  if (!list.length) return toast('ບໍ່ມີຂໍ້ມູນໃຫ້ດາວໂຫຼດ');
  const [from, to] = days || (k && ranged(k) ? [filters[k + 'f'], filters[k + 't']] : []), span = from && from === to ? from : from || to ? `${from || 'ເລີ່ມຕົ້ນ'} ຫາ ${to || db.today}` : db.today;
  const blob = window.makeXlsx(name, ['ລຳດັບ', ...cols.map(c => c[0])], list.map((r, i) => [i + 1, ...cols.map(c => c[1](r))]), sum && ['', ...sum]);
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${name} ${span}.xlsx`.replace(/[\\/:*?"<>|]/g, '-'); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  toast(`ດາວໂຫຼດແລ້ວ: ${list.length} ແຖວ`);
}
/* ດຶງຄົບທຸກແຖວຈາກຖານຂໍ້ມູນ ເທື່ອລະຊຸດ. make() ສ້າງ query ໃໝ່ແຕ່ລະຊຸດ */
async function allRows(make) {
  const out = [];
  for (;;) { let q = make(); if (out.length) q = q.lt('id', out.at(-1).id); const part = await run(q.order('id', { ascending: false }).limit(1000)); if (!part.length) return out; out.push(...part); }
}
/* ຖັນທີ່ໃຊ້ຮ່ວມກັນ. of = ແຖວ => ສັດ */
const petCols = of => [['ລະຫັດສັດ', r => of(r)?.code], ['ຊື່ສັດ', r => of(r)?.name], ['ຊະນິດສັດ', r => of(r) && nm(db.animals, of(r).animal_id)], ['ສາຍພັນ', r => of(r)?.breed]];
const ownerCols = of => [['ເຈົ້າຂອງ', r => ownerOf(of(r)).name], ['ເບີໂທ', r => ownerOf(of(r)).phone], ...placeCols(r => ownerOf(of(r)))];
const placeCols = of => [['ບ້ານ', r => of(r).village], ['ເມືອງ', r => nm(db.districts, of(r).district_id)], ['ແຂວງ', r => nm(db.provinces, by(db.districts, of(r).district_id)?.province_id)]];
const medCols = () => [['ລະຫັດ', m => m.code], ['ຊື່ຢາ', m => m.name], ['ຄວາມແຮງ', m => m.strength], ['ຊື່ການຄ້າ', m => m.trade_name], ['ໝວດໝູ່', m => nm(db.options, m.category_id)], ['ປະເພດ', m => nm(db.options, m.type_id)], ['ລາຄາ (ກີບ)', m => m.price], ['ຈຳນວນ', m => m.qty], ['ສະຖານະ', m => LEVEL[level(m)]], ['Lot', m => m.lot_no], ['ວັນຜະລິດ', m => m.mfg_date], ['ວັນໝົດອາຍຸ', m => m.exp_date], ['ໝາຍເຫດວັນໝົດອາຍຸ', m => expiry(m)[1]], ['ຂໍ້ກຳກັບການໃຊ້', m => m.instruction || 'UNVERIFIED'], ['ໃຊ້ງານຢູ່', m => m.active ? 'ໃຊ້ງານ' : 'ປິດໃຊ້ງານ']];
const billCols = () => { const pet = b => by(db.patients, b.patient_id); return [['ID', b => b.code], ['ວັນທີກວດ', b => when(b.visit_at, true)], ...petCols(pet), ['ເຈົ້າຂອງ', b => b.owner_name], ['ເບີໂທ', b => pet(b) && ownerOf(pet(b)).phone], ...placeCols(b => b), ['ສະຖານະ', b => nm(db.options, b.status_id)],
  ...['symptoms', 'duration', 'current_meds', 'weight', 'temp', 'pulse', 'resp', 'exam', 'lab', 'diagnosis', 'treatment', 'result'].map(c => [COLS[c], b => b[c]]),
  ['ຢາທີ່ຈ່າຍ', b => db.items.filter(i => i.bill_id === b.id).map(i => `${medName(by(db.medicines, i.medicine_id))}: ${i.qty} ${i.unit} (${[i.dose, i.route, i.times].filter(Boolean).join(', ')})${i.lot_no ? ` Lot ${i.lot_no}` : ''}`).join('\n')],
  ...['prescriber', 'dispenser', 'next_visit', 'drug_response', 'side_effects', 'home_care'].map(c => [COLS[c], b => b[c]]), ['ສັດຕະວະແພດ', b => b.vet_name], ['ຍອດໃບບິນ (ກີບ)', b => b.receipt ? receiptTotal(b) : '']]; };
const vacCols = () => [['ວັນທີໃຫ້', v => v.given_on], ['ປະເພດ', v => PREVENT[v.kind]], ['ຊື່ວັກຊີນ / ຢາ', v => shotName(v)], ['Lot', v => v.lot_no], ['ຄັ້ງຕໍ່ໄປ', v => v.next_on], ['ຜູ້ໃຫ້', v => v.vet_name]];
const moveCols = [['ເວລາ', m => when(m.created_at, true)], ['ຢາ', m => medName(by(db.medicines, m.medicine_id))], ['ເຂົ້າ / ອອກ', m => m.qty], ['ລາຍລະອຽດ', m => m.reason], ['ໝາຍເຫດ', m => m.note], ['ບັນຊີ', m => m.actor_name]];
const codeCols = name => [['ID', r => r.code], [name, r => r.name]];

/* ---------- ຮູບຢາ ---------- */
const photos = sb.storage.from('medicine-photos');
const photoUrl = path => photos.getPublicUrl(path).data.publicUrl;
/* ຫຍໍ້ຮູບກ່ອນສົ່ງ ເພື່ອໃຫ້ໂຫຼດໄວ ແລະ ບໍ່ເປືອງບ່ອນເກັບ */
async function shrink(file, max = 900) {
  let img; try { img = await createImageBitmap(file); } catch { throw new Error('ເປີດຮູບນີ້ບໍ່ໄດ້. ກະລຸນາໃຊ້ຮູບ JPG ຫຼື PNG.'); }
  const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); img.close();
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('ເປີດຮູບນີ້ບໍ່ໄດ້. ກະລຸນາໃຊ້ຮູບ JPG ຫຼື PNG.')), 'image/jpeg', .82));
}
const dataUrl = blob => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => no(f.error); f.readAsDataURL(blob); });
async function uploadPhoto(file) {
  const path = `${db.shop.id}/${crypto.randomUUID()}.jpg`;
  await run(photos.upload(path, await shrink(file), { contentType: 'image/jpeg', cacheControl: '31536000' }));
  return path;
}
/* ລົບໄຟລ໌ທີ່ບໍ່ໃຊ້ແລ້ວ. ຖ້າລົບບໍ່ໄດ້ ບໍ່ກະທົບການບັນທຶກ. */
const dropPhoto = path => path ? photos.remove([path]).catch(() => {}) : null;

/* ---------- ຮູບອາການໃນບັດປິ່ນປົວ ແລະ ຮູບຂອງສັດ ---------- */
/* ບ່ອນເກັບເປັນສ່ວນຕົວ: ເປີດໄດ້ດ້ວຍລິ້ງຊົ່ວຄາວ ທີ່ອອກໃຫ້ສະເພາະບັນຊີຂອງຮ້ານ */
const visitPhotos = sb.storage.from('visit-photos'), MAX_SHOTS = 6, shotLinks = new Map();
const dropShots = paths => paths?.length ? visitPhotos.remove(paths).catch(() => {}) : null;
const shotBtn = (src, n) => `<button type="button" class="pic shot" data-act="zoom" data-id="" aria-label="ເບິ່ງຮູບ ${n}"><img ${src} alt="ຮູບ ${n}" loading="lazy"></button>`;
const shotList = paths => paths?.length ? `<div class="strip">${paths.map((p, i) => shotBtn(`data-shot="${esc(p)}"`, i + 1)).join('')}</div>` : '';
async function fillShots(root) {
  const imgs = [...root.querySelectorAll('img[data-shot]:not([src])')], fresh = p => shotLinks.get(p)?.until > Date.now();
  const need = [...new Set(imgs.map(i => i.dataset.shot))].filter(p => !fresh(p));
  if (need.length) {
    const { data } = await visitPhotos.createSignedUrls(need, 43200).catch(() => ({}));
    (data || []).forEach(x => { if (x.signedUrl) shotLinks.set(x.path, { url: x.signedUrl, until: Date.now() + 216e5 }); });
  }
  imgs.forEach(i => { if (fresh(i.dataset.shot)) i.src = shotLinks.get(i.dataset.shot).url; else i.closest('.shot').classList.add('lost'); });
}
/* ຮູບໃນຟອມທີ່ເປີດຢູ່: { path } = ບັນທຶກແລ້ວ, { blob, url } = ຫາກໍ່ເລືອກ. ສົ່ງຂຶ້ນຕອນກົດບັນທຶກ. */
let shots = [], shotJob = Promise.resolve();
function shotField(b, name = 'ຮູບອາການ') {
  shots.forEach(s => s.url && URL.revokeObjectURL(s.url)); shots = (b.photos || []).map(path => ({ path })); shotJob = Promise.resolve();
  return `<div class="full shots"><b>${name}</b> <span class="hint">(ບໍ່ໃສ່ກໍ່ໄດ້, ສູງສຸດ ${MAX_SHOTS} ຮູບ)</span><div class="strip" id="shots">${shotTiles()}</div><label class="file">${icon('camera')}ເພີ່ມຮູບ<input type="file" id="shotpick" accept="image/*" multiple></label><p class="hint" id="shotsay" role="status"></p></div>`;
}
const shotTiles = () => shots.map((s, i) => `<div class="tile">${shotBtn(s.path ? `data-shot="${esc(s.path)}"` : `src="${s.url}"`, i + 1)}${iconBtn('rm-shot', i, 'xmark', `ເອົາຮູບ ${i + 1} ອອກ`, 'solid')}</div>`).join('');
function showShots(say = '') {
  $('shots').innerHTML = shotTiles(); $('shotsay').textContent = say; $('shotpick').closest('label').hidden = shots.length >= MAX_SHOTS; fillShots($('shots'));
}
async function addShots(files) {
  const mine = shots; let say = '';
  for (const file of files) {
    if (mine.length >= MAX_SHOTS) { say = `ໃສ່ໄດ້ສູງສຸດ ${MAX_SHOTS} ຮູບ. ຮູບທີ່ເກີນບໍ່ໄດ້ເພີ່ມ.`; break; }
    try { const blob = await shrink(file, 1600); if (mine !== shots) return; mine.push({ blob, url: URL.createObjectURL(blob) }); } catch (x) { say = `${file.name}: ${x.message}`; }
  }
  if (mine === shots && $('shots')) showShots(say);
}
/* ສົ່ງຮູບໃໝ່ກ່ອນ ແລ້ວຈຶ່ງບັນທຶກບັດ. ລົບໄຟລ໌ສະເພາະເມື່ອຮູ້ແນ່ວ່າບໍ່ມີບັດໃດໃຊ້ມັນ:
   ຖ້າເນັດຂາດກາງທາງ (ບໍ່ມີ code) ບັດອາດບັນທຶກແລ້ວ, ຈຶ່ງປະຮູບໄວ້. */
async function saveShots(old, save) {
  await shotJob;
  const added = [], paths = []; let saved;
  try {
    for (const s of shots) {
      const path = s.path || `${db.shop.id}/${crypto.randomUUID()}.jpg`;
      if (!s.path) { await run(visitPhotos.upload(path, s.blob, { contentType: 'image/jpeg', cacheControl: '31536000' })); added.push(path); }
      paths.push(path);
    }
  } catch (x) { dropShots(added); throw x; }
  try { saved = await save(paths); } catch (x) { if (x.code) dropShots(added); throw x; }
  dropShots((old || []).filter(p => !paths.includes(p)));
  return saved;
}
/* ຮູບຂອງສັດ (patients.photos). ບັນທຶກແລ້ວຈື່ໄວ້ໃນ pet.photos ແລະ shots: ຖ້າຂັ້ນຕໍ່ໄປຜິດພາດ ແລ້ວກົດບັນທຶກຄືນ ຈະບໍ່ອັບໂຫຼດຊ້ຳ */
async function savePetShots(pet, id) {
  await shotJob; const old = pet.photos || []; if (shots.length === old.length && shots.every((s, i) => s.path === old[i])) return;
  let paths; await saveShots(old, photos => { paths = photos; return run(sb.from('patients').update({ photos: photos.length ? photos : null }).eq('id', id)); });
  shots.forEach((s, i) => { s.path = paths[i]; }); pet.photos = paths;
}

/* ========== ໜ້າຂອງເວັບ ========== */
const PAGES = {
  login: () => authPage('login'), register: () => authPage('register'), join: () => authPage('join'),
  blocked: () => `<div class="page" style="max-width:560px"><h1>ບັນຊີນີ້ຖືກປິດຢູ່</h1><p>${mine.staff_expired ? 'ຮ້ານນີ້ຖືກລັອກ ເພາະຄ້າງຈ່າຍ. ກະລຸນາແຈ້ງເຈົ້າຂອງຮ້ານໃຫ້ຈ່າຍຄ່າບຳລຸງຮັກສາ.' : 'ເຈົ້າຂອງຮ້ານໄດ້ປິດບັນຊີພະນັກງານນີ້. ກະລຸນາຕິດຕໍ່ເຈົ້າຂອງຮ້ານເພື່ອເປີດຄືນ.'}</p>${btn('logout', '', 'ອອກຈາກລະບົບ', 'bad')}</div>`,
  pay: () => payPage(),
  account: () => isOwner() ? ownerPage() : staffPage(),
  manage: () => `<div id="app"><aside id="side"><nav id="nav" aria-label="ລະບົບຈັດການ">${myTabs().map(t => `<button type="button" data-tab="${t[0]}"${t[0] === tab ? ' aria-current="page"' : ''}>${icon(t[2])}${t[1]}${t[0] === 'med' && lowMeds().length ? ` <span class="badge danger" title="ຢາທີ່ເຫຼືອ ${LOW} ລົງມາ">${lowMeds().length}</span>` : ''}${t[0] === 'bill' ? formBadge() : ''}${t[0] === 'shops' && waiting() ? ` <span class="badge danger" title="ໃບໂອນທີ່ລໍກວດ">${waiting()}</span>` : ''}</button>`).join('')}</nav></aside><main class="work">${payAlert()}${VIEWS[tab]()}</main></div>`
};
const ownerPage = () => `<div class="page" style="max-width:720px"><h1>ບັນຊີຮ້ານ</h1><form data-form="shop" class="stackform">${field('name', 'ຊື່ຮ້ານ', db.shop.name, 'required maxlength="120"')}${field('phone', 'ເບີໂທ', db.shop.phone, 'type="tel" maxlength="40"')}${field('address', 'ທີ່ຢູ່', db.shop.address, 'maxlength="300"')}${err}<div><button class="main">ບັນທຶກ</button></div></form>
    ${mine.kind ? `<section id="fee" style="margin-top:48px"><h2>ຄ່າບຳລຸງຮັກສາ</h2>${payBox()}</section>` : ''}${staffSection()}
    <section style="margin-top:48px"><h2>ເຄື່ອງມືເພີ່ມເຕີມ</h2><div class="tools">${TOOLS.filter(t => t[0] !== 'site' || db.admin).map(t => `<button type="button" data-tab="${t[0]}">${icon(t[2])}${t[1]}</button>`).join('')}</div></section>${passwordSection()}</div>`;
const staffPage = () => `<div class="page" style="max-width:720px"><h1>ບັນຊີພະນັກງານ</h1>${card(`${factList([['ຊື່', db.me.name], ['ຮ້ານ', db.shop.name], ['ເບີໂທຮ້ານ', db.shop.phone], ['ທີ່ຢູ່ຮ້ານ', db.shop.address]])}<h3>ວຽກທີ່ເຈົ້າຂອງຮ້ານເປີດໃຫ້</h3><ul class="perms">${PERMS.map(([k, name]) => `<li>${may(k) ? tag('g', 'ເປີດ') : tag('r', 'ປິດ')} ${esc(name)}</li>`).join('')}</ul>`)}${passwordSection()}</div>`;
const passwordSection = () => `<section style="margin-top:48px"><h2>ປ່ຽນລະຫັດຜ່ານ</h2><form data-form="password" class="stackform"><input type="hidden" autocomplete="username" value="${esc(user.email)}">${field('password', 'ລະຫັດຜ່ານໃໝ່', '', 'type="password" minlength="8" autocomplete="new-password" required')}${err}<div><button>ປ່ຽນລະຫັດຜ່ານ</button></div></form></section>
    <section style="margin-top:48px"><p>ເຂົ້າລະບົບດ້ວຍ ${esc(user.email)}</p>${btn('logout', '', 'ອອກຈາກລະບົບ', 'bad')}</section>`;
/* ---------- ຈ່າຍເງິນ: ເປີດຮ້ານ ແລະ ຄ່າບຳລຸງຮັກສາ ---------- */
const slips = sb.storage.from('payment-slips');
const kip = n => `${money(n)} ກີບ`;
const PLANS = [['month', 'ລາຍເດືອນ'], ['year', 'ລາຍປີ']], planName = k => PLANS.find(p => p[0] === k)[1];
const priced = p => p.open_price !== null && p.month_price && p.year_price;
const payCall = () => info.phone ? ` ໂທ ${esc(info.phone)}` : '';
const payTotal = (kind, plan) => (kind === 'open' ? pay.open_price : 0) + pay[plan + '_price'];
const planPick = kind => `<fieldset class="plans"><legend>ເລືອກການຈ່າຍ</legend>${PLANS.map(([k, name], i) => `<label><input type="radio" name="plan" value="${k}"${i ? '' : ' checked'}><span><b>${name}: ${kip(payTotal(kind, k))}</b>${kind === 'open' ? `<small>ຄ່າເປີດ ${money(pay.open_price)} + ຄ່າບຳລຸງຮັກສາ ${money(pay[k + '_price'])}</small>` : ''}</span></label>`).join('')}</fieldset>`;
const qrImg = alt => pay.qr ? `<img class="qr${pay.qr.startsWith('data:image/png') ? ' dots' : ''}" src="${esc(pay.qr)}" alt="${alt}">` : '';
const PAID = { sent: ['warning', 'ລໍກວດ'], rejected: ['danger', 'ບໍ່ຜ່ານ'], approved: ['success', 'ຜ່ານແລ້ວ'] };
const payCols = [['ສົ່ງເມື່ອ', p => when(p.sent_at, true)], ['ສຳລັບ', p => (p.kind === 'open' ? 'ເປີດຮ້ານ + ' : '') + planName(p.plan)], ['ຈຳນວນເງິນ (ກີບ)', p => p.amount], ['ສະຖານະ', p => PAID[p.status][1]], ['ໃບໂອນ', p => p.slip ? 'ມີ' : 'ຜູ້ດູແລບັນທຶກ'], ['ເຫດຜົນທີ່ບໍ່ຜ່ານ', p => p.reason], ['ຄົບກຳນົດຕໍ່ໄປ', p => p.paid_until]];
const payFor = p => `<span>${p.kind === 'open' ? 'ເປີດຮ້ານ + ' : ''}${planName(p.plan)}<small>${kip(p.amount)}</small></span>`;
const payState = p => `<span>${badge(...PAID[p.status])}${p.reason ? `<small>${esc(p.reason)}</small>` : ''}${p.paid_until ? `<small>ຄົບກຳນົດຕໍ່ໄປ ${esc(p.paid_until)}</small>` : ''}</span>`;
const GRACE = 7, lockDay = d => new Date(Date.parse(d) + GRACE * 864e5).toISOString().slice(0, 10); // ຕ້ອງກົງກັບ shop_live ໃນຖານຂໍ້ມູນ
function payBox() {
  const last = mine.payments[0], live = mine.kind === 'renew' && db.shop, until = live ? `<p>ວັນຄົບກຳນົດຈ່າຍ: <b>${esc(mine.paid_until)}</b>.${daysTo(mine.paid_until) < 0 ? ` <b>ຄ້າງຈ່າຍ.</b> ຮ້ານຈະຖືກລັອກຫຼັງວັນທີ ${esc(lockDay(mine.paid_until))}.` : ''}</p>` : '';
  const history = live && mine.payments.length ? `<h3 class="gap">ປະຫວັດການຈ່າຍ</h3>${xls('ປະຫວັດການຈ່າຍເງິນ', mine.payments, payCols)}${table([['ສົ່ງເມື່ອ'], ['ສຳລັບ'], ['ສະຖານະ']], mine.payments.map(p => [when(p.sent_at, true), payFor(p), payState(p)]))}` : '';
  if (last?.status === 'sent') return `${until}<p class="note ok">${icon('circle-check')} ໄດ້ຮັບໃບໂອນ ${kip(last.amount)} ແລ້ວ (${when(last.sent_at, true)}). ກຳລັງລໍຖ້າຜູ້ດູແລລະບົບກວດ.${payCall()}</p>${live ? '' : btn('pay-check', '', 'ກວດສະຖານະ', 'main')}${history}`;
  if (!priced(pay) || !mine.can_send) return `${until}<p class="note">${priced(pay) ? 'ສົ່ງໃບໂອນບໍ່ຜ່ານຫຼາຍເທື່ອແລ້ວ' : 'ຍັງບໍ່ໄດ້ຕັ້ງລາຄາ'}. ກະລຸນາຕິດຕໍ່ຜູ້ດູແລລະບົບ.${payCall()}</p>${live ? '' : btn('pay-check', '', 'ກວດສະຖານະ', 'main')}${history}`;
  const bad = last?.status === 'rejected' ? `<p class="note bad"><b>ໃບໂອນຍັງບໍ່ຜ່ານ:</b> ${esc(last.reason)}. ກະລຸນາສົ່ງໃໝ່.</p>` : '';
  const form = `<form data-form="slip" class="stackform card">${planPick(mine.kind)}<div><h3>ໂອນເຂົ້າບັນຊີນີ້</h3>${factList([['ທະນາຄານ', pay.bank], ['ຊື່ບັນຊີ', pay.account_name], ['ເລກບັນຊີ', pay.account_no]])}${qrImg('QR ສຳລັບໂອນເງິນ')}${pay.note ? `<p class="hint">${esc(pay.note)}</p>` : ''}</div><label>ຮູບໃບໂອນ<input type="file" name="slip" accept="image/*" required></label>${err}<div><button class="main">ສົ່ງໃບໂອນ</button></div></form>`;
  return until + bad + (live && !bad ? `<details class="renew"${daysTo(mine.paid_until) <= 7 ? ' open' : ''}><summary>ຈ່າຍຄ່າບຳລຸງຮັກສາຮອບຕໍ່ໄປ</summary><p class="hint">ຈ່າຍກ່ອນກຳນົດ ວັນທີ່ເຫຼືອຢູ່ບໍ່ເສຍ.</p>${form}</details>` : form) + history;
}
const payPage = () => `<div class="page" style="max-width:620px"><h1>${mine.kind === 'open' ? 'ຈ່າຍເງິນເພື່ອເປີດຮ້ານ' : 'ຮ້ານຖືກລັອກ ເພາະຄ້າງຈ່າຍ'}</h1><p>${mine.kind === 'open' ? `ຮ້ານ <b>${esc(mine.shop_name)}</b> ຈະເປີດໃຊ້ໄດ້ ຫຼັງຈາກຜູ້ດູແລລະບົບກວດການຈ່າຍເງິນ ແລະ ອະນຸມັດ.` : `ຮ້ານ <b>${esc(mine.shop_name)}</b> ຄົບກຳນົດຈ່າຍວັນທີ ${esc(mine.paid_until)}. ຂໍ້ມູນຍັງຢູ່ຄົບ, ຈ່າຍຄ່າບຳລຸງຮັກສາແລ້ວຈະເປີດຄືນ.`}</p>${payBox()}<p style="margin-top:32px">ເຂົ້າລະບົບດ້ວຍ ${esc(user.email)}</p>${btn('logout', '', 'ອອກຈາກລະບົບ', 'bad')}</div>`;
/* ເຕືອນເຈົ້າຂອງຮ້ານ 7 ມື້ກ່ອນຄົບກຳນົດ ແລະ ທຸກມື້ທີ່ຄ້າງຈ່າຍ */
function payAlert() {
  const left = mine.kind === 'renew' && isOwner() ? daysTo(mine.paid_until) : 99; if (left > 7 || mine.payments[0]?.status === 'sent') return '';
  if (left < 0) return `<p class="note bad">${icon('triangle-exclamation')} ຮ້ານຄ້າງຈ່າຍຄ່າບຳລຸງຮັກສາ ${-left} ມື້ແລ້ວ. ຖ້າບໍ່ຈ່າຍ ຮ້ານຈະຖືກລັອກຫຼັງວັນທີ ${esc(lockDay(mine.paid_until))}. <a href="#account">ຈ່າຍດຽວນີ້</a></p>`;
  return `<p class="note">${icon('triangle-exclamation')} ຄ່າບຳລຸງຮັກສາຈະຄົບກຳນົດຈ່າຍ${left ? `ໃນອີກ ${left} ມື້` : 'ມື້ນີ້'} (${esc(mine.paid_until)}). <a href="#account">ຈ່າຍຄ່າບຳລຸງຮັກສາ</a></p>`;
}
const waiting = () => db.pay.payments.filter(p => p.status === 'sent').length;
const shopState = s => s.closed ? ['secondary', 'ປິດຢູ່'] : !s.opened ? ['info', 'ຍັງບໍ່ໄດ້ເປີດ'] : !s.paid_until ? ['secondary', 'ບໍ່ເກັບຄ່າ'] : lockDay(s.paid_until) < db.today ? ['danger', 'ລັອກຢູ່'] : s.paid_until < db.today ? ['danger', 'ຄ້າງຈ່າຍ'] : daysTo(s.paid_until) <= 7 ? ['warning', 'ໃກ້ຄົບກຳນົດ'] : ['success', 'ໃຊ້ງານຢູ່'];
function shopsPage() {
  const { shops, payments } = db.pay, list = [...payments].sort((a, b) => (b.status === 'sent') - (a.status === 'sent')), who = r => `<span><b>${esc(r.name)}</b><small>${esc(r.email)}</small></span>`, shopCols = [['ຮ້ານ', r => r.name], ['ອີເມວ', r => r.email]];
  const canCash = s => !s.closed && (!s.opened || s.paid_until) && !payments.some(p => p.user_id === s.user_id && p.status === 'sent');
  return top('ຮ້ານ ແລະ ການຈ່າຍເງິນ') + (priced(pay) ? '' : '<p class="note">ຍັງບໍ່ໄດ້ຕັ້ງລາຄາ. ຜູ້ເປີດຮ້ານໃໝ່ຈະສົ່ງໃບໂອນບໍ່ໄດ້ ຈົນກວ່າຈະຕື່ມຂໍ້ມູນຮັບເງິນຢູ່ລຸ່ມສຸດ.</p>') +
    card('<h3 class="blue pad">ໃບໂອນ</h3>' + xls('ການຈ່າຍເງິນຂອງຮ້ານ', list, [...shopCols, ...payCols]) + table([['ຮ້ານ'], ['ສົ່ງເມື່ອ'], ['ສຳລັບ'], ['ສະຖານະ'], ['ຈັດການ', 'act']], list.map(p => [who(p), when(p.sent_at, true), payFor(p), payState(p),
      (p.slip ? btn('pay-slip', p.id, icon('eye') + 'ເບິ່ງໃບໂອນ', 'line') : '') + (p.status === 'sent' ? ` ${btn('pay-ok', p.id, 'ອະນຸມັດ', 'line green')} ${btn('pay-no', p.id, 'ບໍ່ຜ່ານ', 'line')}` : '')]), 'ຍັງບໍ່ມີໃບໂອນ'), 'flush') +
    card('<h3 class="blue pad">ຮ້ານທັງໝົດ</h3>' + xls('ຮ້ານທັງໝົດ', shops, [...shopCols, ['ລົງທະບຽນເມື່ອ', s => when(s.created_at)], ['ສະຖານະ', s => shopState(s)[1]], ['ວັນຄົບກຳນົດ', s => s.paid_until]]) + table([['ຮ້ານ'], ['ລົງທະບຽນ'], ['ສະຖານະ'], ['ວັນຄົບກຳນົດ'], ['ຈັດການ', 'act']], shops.map(s => [who(s), when(s.created_at), badge(...shopState(s)), esc(s.paid_until || '-'), canCash(s) && priced(pay) ? btn('pay-cash', s.user_id, 'ຮັບເງິນສົດ', 'line') : ''])), 'flush') +
    `<form data-form="payinfo" class="card grid"><h3 class="blue full">ລາຄາ ແລະ ບັນຊີຮັບເງິນ</h3>${field('open_price', 'ຄ່າເປີດຮ້ານ (ກີບ)', pay.open_price, 'type="number" min="0" step="any" required')}${field('month_price', 'ຄ່າບຳລຸງຮັກສາ ລາຍເດືອນ (ກີບ)', pay.month_price, 'type="number" min="1" step="any" required')}${field('year_price', 'ຄ່າບຳລຸງຮັກສາ ລາຍປີ (ກີບ)', pay.year_price, 'type="number" min="1" step="any" required')}${field('bank', 'ທະນາຄານ', pay.bank, 'maxlength="120"')}${field('account_name', 'ຊື່ບັນຊີ', pay.account_name, 'maxlength="120"')}${field('account_no', 'ເລກບັນຊີ (ບໍ່ໃສ່ກໍ່ໄດ້ ຖ້າມີ QR)', pay.account_no, 'maxlength="60"')}${field('note', 'ໝາຍເຫດ (ບໍ່ໃສ່ກໍ່ໄດ້)', pay.note, 'maxlength="500"', 'full')}
    <label class="full">ປ່ຽນຮູບ QR (ບໍ່ໃສ່ກໍ່ໄດ້)<input type="file" name="qrfile" accept="image/*"></label>${pay.qr ? `<div class="full">${qrImg('QR ປັດຈຸບັນ')}${check('noqr', 'ເອົາຮູບ QR ນີ້ອອກ', false)}</div>` : ''}<div class="full">${err}<button class="main">ບັນທຶກ</button></div></form>`;
}
async function viewSlip(p) {
  const r = await run(slips.createSignedUrl(p.slip, 600));
  openForm('ໃບໂອນ: ' + p.name, `${factList([['ອີເມວ', p.email], ['ຈຳນວນທີ່ຕ້ອງໄດ້ຮັບ', kip(p.amount)], ['ສົ່ງເມື່ອ', when(p.sent_at, true)]])}<img class="full-photo" src="${esc(r.signedUrl)}" alt="ຮູບໃບໂອນ">`, null, { tone: 'info' });
}
/* ---------- ພະນັກງານ ---------- */
const joinLink = code => `${location.origin}${location.pathname}#join=${code}`;
function staffCard(s) {
  const live = s.invite_code && Date.parse(s.invite_expires) > Date.now();
  const invite = s.invite_code ? (live ? `<div class="invite"><p>ລະຫັດເຊີນ <b>${esc(s.invite_code)}</b><small>ໃຊ້ໄດ້ເທື່ອດຽວ, ຮອດ ${when(s.invite_expires, true)}</small></p>${btn('copy-invite', s.invite_code, icon('copy') + 'ສຳເນົາລິ້ງເຊີນ', 'line')}</div>` : '<p class="note">ລະຫັດເຊີນໝົດອາຍຸແລ້ວ. ກົດ "ອອກລະຫັດໃໝ່".</p>') : '';
  const box = (col, label, on, cls = '') => `<label class="switch ${cls}"><input type="checkbox" role="switch" data-perm="${col}" data-id="${s.id}"${on ? ' checked' : ''}><span>${esc(label)}</span></label>`;
  return `<div class="card staff"><div class="top"><div><h3>${icon('user')}${esc(s.name)}</h3><p class="hint">${s.joined_at ? `ເຂົ້າລະບົບດ້ວຍ ${esc(s.email)}` : 'ຍັງບໍ່ໄດ້ລົງທະບຽນ'}</p></div>${box('active', s.active ? 'ບັນຊີເປີດຢູ່' : 'ບັນຊີປິດຢູ່', s.active, 'master')}</div>${invite}
    <fieldset${s.active ? '' : ' disabled'}><legend>ວຽກທີ່ອະນຸຍາດໃຫ້ເຮັດ</legend>${PERMS.map(([k, name]) => box('p_' + k, name, s['p_' + k])).join('')}</fieldset>
    <div class="tools">${s.joined_at ? btn('staff-log', s.name, icon('clock-rotate-left') + 'ເບິ່ງປະຫວັດ', 'line') + btn('new-invite', s.id, 'ລືມລະຫັດຜ່ານ? ອອກລະຫັດເຊີນໃໝ່', 'line') : (live ? '' : btn('new-invite', s.id, 'ອອກລະຫັດໃໝ່', 'line')) + btn('del-staff', s.id, icon('trash') + 'ຍົກເລີກການເຊີນ', 'bad')}</div></div>`;
}
const staffSection = () => `<section id="staff" style="margin-top:48px"><h2>ບັນຊີພະນັກງານ</h2><p class="hint">ພະນັກງານແຕ່ລະຄົນມີບັນຊີຂອງຕົນ. ພິມຊື່, ແລ້ວສົ່ງລິ້ງເຊີນໃຫ້ລາວລົງທະບຽນ. ຊື່ນີ້ຈະຕິດກັບທຸກລາຍການທີ່ລາວເຮັດ ແລະ ປ່ຽນບໍ່ໄດ້ພາຍຫຼັງ.</p>
    <form data-form="staff" class="addstaff">${field('name', 'ຊື່ພະນັກງານ', '', 'required maxlength="120" autocomplete="off"')}<button class="main">${icon('user-plus')}ເພີ່ມພະນັກງານ</button>${err}</form>
    ${db.staff.map(staffCard).join('') || '<div class="card none">ຍັງບໍ່ມີພະນັກງານ</div>'}</section>`;
const AUTH = {
  login: ['ເຂົ້າລະບົບ', 'ເຈົ້າຂອງຮ້ານ ແລະ ພະນັກງານ ເຂົ້າທີ່ໜ້ານີ້ຄືກັນ.', 'ເຂົ້າລະບົບ'],
  register: ['ເປີດຮ້ານໃໝ່', 'ສຳລັບເຈົ້າຂອງຮ້ານ. ພະນັກງານໃຫ້ກົດ "ພະນັກງານໃໝ່".', 'ລົງທະບຽນ ແລະ ໄປຈ່າຍເງິນ'],
  join: ['ພະນັກງານໃໝ່', 'ສຳລັບລົງທະບຽນເທື່ອທຳອິດ. ເທື່ອຕໍ່ໄປໃຫ້ກົດ "ເຂົ້າລະບົບ".', 'ເຂົ້າຮ່ວມຮ້ານ']
};
const passField = reg => `<div><label for="pass">${reg ? 'ລະຫັດຜ່ານ (ຢ່າງໜ້ອຍ 8 ຕົວ)' : 'ລະຫັດຜ່ານ'}</label><div class="pass"><input id="pass" name="password" type="password" placeholder="ລະຫັດຜ່ານຂອງທ່ານ" required ${reg ? 'minlength="8" autocomplete="new-password"' : 'autocomplete="current-password"'}><button type="button" data-act="show-pass" aria-pressed="false" aria-label="ສະແດງລະຫັດຜ່ານ" title="ສະແດງລະຫັດຜ່ານ">${icon('eye')}</button></div></div>`;
function authPage(kind) {
  const [title, hint, go] = AUTH[kind], code = kind === 'join' ? location.hash.split('=')[1] || '' : '';
  const link = k => `<a href="#${k}"${k === kind ? ' aria-current="page"' : ''}>${AUTH[k][0]}</a>`;
  return `<div class="login"><header class="loginbar"><p class="name">${icon('paw')}<b>${esc(info.name)}</b></p><nav aria-label="ເລືອກວິທີເຂົ້າໃຊ້">${['register', 'join', 'login'].map(link).join('')}</nav></header>
    <div class="hero">${window.MOTION.floats(icon)}<main class="auth"><p class="eyebrow">Veterinary & Pharmacy</p>
    <h1>${kind === 'login' ? 'ຍິນດີຕ້ອນຮັບ!' : title}</h1><p class="hint">${hint}</p>${kind === 'register' ? `<div class="openfee"><b>ຕ້ອງຈ່າຍເງິນກ່ອນ ຈຶ່ງຈະເປີດຮ້ານໄດ້</b>${priced(info) ? `<ul><li>ຄ່າເປີດຮ້ານ: <b>${kip(info.open_price)}</b></li><li>ຄ່າບຳລຸງຮັກສາ: <b>${kip(info.month_price)}</b> ຕໍ່ເດືອນ ຫຼື <b>${kip(info.year_price)}</b> ຕໍ່ປີ</li></ul>` : ''}<p>ລົງທະບຽນ, ໂອນເງິນ ແລ້ວສົ່ງຮູບໃບໂອນ. ຮ້ານຈະເປີດຫຼັງຈາກຜູ້ດູແລລະບົບອະນຸມັດ.</p></div>` : ''}<form data-form="${kind}">${kind === 'register' ? field('shop_name', 'ຊື່ຮ້ານ', '', 'required maxlength="120" autocomplete="organization"') : ''}${kind === 'join' ? field('code', 'ລະຫັດເຊີນຈາກເຈົ້າຂອງຮ້ານ', code, 'required maxlength="12" autocomplete="off" autocapitalize="characters" class="codebox"') : ''}
    ${field('email', 'ອີເມວ', '', 'type="email" required autocomplete="email" placeholder="name@gmail.com"')}${passField(kind !== 'login')}${kind === 'login' ? '<details><summary>ລືມລະຫັດຜ່ານ?</summary><p><b>ພະນັກງານ:</b> ຂໍລະຫັດເຊີນໃໝ່ຈາກເຈົ້າຂອງຮ້ານ ແລ້ວກົດ "ພະນັກງານໃໝ່" ເພື່ອລົງທະບຽນດ້ວຍອີເມວອື່ນ.<br><b>ເຈົ້າຂອງຮ້ານ:</b> ຕິດຕໍ່ຜູ້ດູແລເວັບ.</p></details>' : ''}${err}<button class="main">${go}</button></form>
    <p class="hint">${kind === 'login' ? 'ຍັງບໍ່ມີບັນຊີ? ' : 'ມີບັນຊີແລ້ວ? '}${Object.keys(AUTH).filter(k => k !== kind).map(link).join(' · ')}</p>${DEMO.on ? '<p class="hint"><a href="#manage">ກັບໄປຮ້ານຕົວຢ່າງ (ບໍ່ຕ້ອງ login)</a></p>' : ''}</main><p class="motto">ຢາ, ການປິ່ນປົວ ແລະ ການເງິນຂອງຮ້ານ ຢູ່ບ່ອນດຽວ</p></div>
    <footer class="loginfoot"><span>${esc(info.name)}${info.phone ? ` · ໂທ ${esc(info.phone)}` : ''}</span><small>ຮູບ: <a href="https://www.flickr.com/photos/38435269@N07/9087682406" target="_blank" rel="noopener">Pantouf, sarahcstanley</a> (<a href="https://creativecommons.org/licenses/by/2.0/" target="_blank" rel="noopener">CC BY 2.0</a>), ດັດແປງ</small></footer></div>`;
}

/* ========== ລະບົບຈັດການ (DBMS) ========== */
/* 6 ເມນູ ແລະ ຂໍ້ຄວາມຕ່າງໆ ຕາມບົດຮຽນ, ບວກເມນູ ລາຍຮັບ-ລາຍຈ່າຍ */
const TABS = [['dash', 'Dashboard ສະຫຼຸບ', 'chart-line'], ['bill', 'ຈັດການຂໍ້ມູນການປິ່ນປົວ', 'notes-medical'], ['med', 'ຈັດການຂໍ້ມູນຢາ', 'pills'], ['cash', 'ລາຍຮັບ-ລາຍຈ່າຍ', 'wallet'], ['animal', 'ຈັດການຂໍ້ມູນສັດ', 'hippo'], ['dist', 'ຈັດການແຂວງ/ເມືອງ', 'map-location-dot'], ['option', 'ການຕັ້ງຄ່າ', 'gears'], ['log', 'ປະຫວັດການແກ້ໄຂ', 'clock-rotate-left']];
const TAB_NEED = { bill: 'bill', cash: 'cash', animal: 'setup', dist: 'setup', option: 'setup' }, myTabs = () => [...TABS.filter(t => !TAB_NEED[t[0]] || may(TAB_NEED[t[0]])), ...(isDemo() ? [TOOLS[0]] : []), ...(db.admin ? [['shops', 'ຮ້ານ ແລະ ການຈ່າຍເງິນ', 'user-plus']] : [])]; // ບໍ່ມີໜ້າບັນຊີຮ້ານໃນຮ້ານຕົວຢ່າງ, ຈຶ່ງເອົາໜ້າດາວໂຫຼດມາໄວ້ໃນເມນູ
/* ສ່ວນທີ່ເວັບນີ້ເພີ່ມເອງ, ເປີດຈາກໜ້າບັນຊີຮ້ານ */
const TOOLS = [['data', 'ຖານຂໍ້ມູນ ແລະ ດາວໂຫຼດ Excel', 'database'], ['site', 'ຊື່ເວັບ ແລະ ເບີໂທ', 'globe']];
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
const { vacKey, vacSame, shotName } = window.VACCINES;
const sameName = (name, id) => plain(name) && db.medicines.find(m => String(m.id) !== String(id || '') && plain(m.name) === plain(name));
const place = b => { const d = by(db.districts, b.district_id); return `${b.village}, ${d?.name ?? '-'}, ${nm(db.provinces, d?.province_id)}`; };
const TABLES = [['medicines', 'ຢາ'], ['owners', 'ເຈົ້າຂອງສັດ'], ['patients', 'ສັດແຕ່ລະໂຕ'], ['bills', 'ບັດປິ່ນປົວ'], ['preventions', 'ວັກຊີນ ແລະ ຖ່າຍພະຍາດ'], ['items', 'ລາຍການຢາໃນບິນ'], ['cash', 'ລາຍຮັບ-ລາຍຈ່າຍ'], ['animals', 'ຊະນິດສັດ'], ['provinces', 'ແຂວງ'], ['districts', 'ເມືອງ'], ['options', 'ຕົວເລືອກ'], ['movements', 'ປະຫວັດສະຕັອກ (200 ຫຼ້າສຸດ)']];
const eq = (f, v) => !f || String(v) === String(f);

/* ---------- ປະຫວັດສັດແຕ່ລະໂຕ ---------- */
const SEX = { male: 'ຜູ້', female: 'ແມ່' }, NEUTER = { yes: 'ຕອນແລ້ວ', no: 'ຍັງບໍ່ຕອນ' }, PREVENT = { vaccine: 'ວັກຊີນ', deworm: 'ຖ່າຍພະຍາດ' };
const SECTIONS = [['find', 'ຄົ້ນຫາປະຫວັດສັດ', 'magnifying-glass'], ['forms', 'ແບບຟອມຈາກລູກຄ້າ', 'file-medical'], ['list', 'ບັດປິ່ນປົວທັງໝົດ', 'notes-medical'], ['vac', 'ບັດສັກວັກຊີນ', 'syringe'], ['due', 'ນັດໝາຍ ແລະ ຕິດຕາມ', 'calendar-check']];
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
/* ຄຳຕອບຈາກແບບຟອມລູກຄ້າ ຖືກເກັບຢູ່ໃນຊ່ອງອາການ ແຖວລະຂໍ້ ("ວັກຊີນ: ເຄີຍ"). ແຍກອອກມາສະແດງເປັນຂໍ້ໆ, ແຖວອື່ນແມ່ນອາການທີ່ເຈົ້າຂອງແຈ້ງ. */
const NOTES = [['signs', 'ອາການອື່ນ'], ['appetite', 'ການກິນອາຫານ'], ['water', 'ການກິນນ້ຳ'], ['vaccine', 'ວັກຊີນ'], ['deworm', 'ຖ່າຍພະຍາດ'], ['food', 'ອາຫານປະຈຳ'], ['contact', 'ສັດໂຕອື່ນ']];
const visitNotes = d => NOTES.map(([k, label]) => [label, d[k]]).filter(x => x[1]);
function splitSymptoms(text) {
  const said = [], signs = [], notes = [];
  for (const line of (text || '').split('\n')) {
    const at = line.indexOf(': '), label = line.slice(0, at), value = line.slice(at + 2).trim();
    if (at < 0 || !value || !NOTES.some(n => n[1] === label)) said.push(line);
    else if (label === NOTES[0][1]) signs.push(...value.split(', ')); else notes.push([label, value]);
  }
  return { said: said.join('\n').trim(), signs, notes };
}
/* ຫົວຂໍ້ສັ້ນຂອງການກວດ: ພະຍາດທີ່ວິນິດໄສ, ຖ້າບໍ່ມີ ໃຊ້ອາການ */
function visitTitle(b) { const s = splitSymptoms(b.symptoms); return b.diagnosis || s.said || s.signs.join(', ') || b.symptoms; }
function statusBadge(id) {
  const list = opts('status'), i = list.findIndex(s => s.id === id);
  return `<span class="badge state"${i < 0 ? '' : ` style="--s:${statusColor(list[i], i)}"`}>${esc(nm(db.options, id))}</span>`;
}
function visitHtml(b) {
  const part = (tone, ic, title, html) => html ? `<section class="${tone}"><h4><i class="dot">${icon(ic)}</i>${title}</h4>${html}</section>` : '';
  const vs = vitals(b), items = db.items.filter(i => i.bill_id === b.id), s = splitSymptoms(b.symptoms), says = rows => { const html = textList(rows); return html && `<div class="says">${html}</div>`; };
  const symptoms = (s.said ? `<div class="quote"><b>ອາການທີ່ເຈົ້າຂອງແຈ້ງ</b><p>${esc(s.said)}</p></div>` : '') +
    (s.signs.length ? `<div class="say"><b>ອາການອື່ນ</b><ul class="signlist">${s.signs.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '') +
    says([['ເປັນມາແລ້ວ', b.duration], ['ຢາທີ່ກຳລັງໃຊ້ (ຕອນມາກວດ)', b.current_meds]]) +
    (s.notes.length ? `<dl class="notes">${s.notes.map(n => `<div><dt>${n[0]}</dt><dd>${esc(n[1])}</dd></div>`).join('')}</dl>` : '') +
    (b.photos?.length ? `<div class="say"><b>ຮູບອາການ</b>${shotList(b.photos)}</div>` : '');
  const exam = part('green', 'stethoscope', 'ຜົນກວດ', (vs.length ? `<div class="vitals">${vs.map(v => `<div><span>${v[0]}</span><b>${esc(v[1])}</b> <small>${v[2]}</small></div>`).join('')}</div>` : '') + says([['ຜົນກວດຮ່າງກາຍ', b.exam], ['ຜົນກວດທາງຫ້ອງທົດລອງ', b.lab]])) +
    part('violet', 'file-medical', 'ວິນິດໄສ ແລະ ປິ່ນປົວ', says([['ການວິນິດໄສພະຍາດ', b.diagnosis], ['ວິທີປິ່ນປົວ', b.treatment], ['ຜົນການປິ່ນປົວ', b.result]]));
  return `<div class="sheet"><div class="sides">${part('orange', 'notes-medical', 'ອາການ', symptoms)}${exam && `<div>${exam}</div>`}</div>` +
    part('blue', 'pills', 'ຢາທີ່ຈ່າຍ', items.length ? table([['ຢາ'], ['ຂະໜາດຕໍ່ຄັ້ງ'], ['ຄວາມຖີ່'], ['ໄລຍະເວລາ'], ['ຈຳນວນຈ່າຍ']], items.map(i => [
      `<span><b>${esc(medName(by(db.medicines, i.medicine_id)))}</b>${i.lot_no || i.exp_date ? `<small>Lot ${esc(i.lot_no || '-')} · ໝົດອາຍຸ ${esc(i.exp_date || '-')}</small>` : ''}${i.advice ? `<small>ຄຳແນະນຳ: ${esc(i.advice)}</small>` : ''}</span>`,
      esc([i.dose, i.route].filter(Boolean).join(' · ')), esc(i.times), esc(i.start_date || i.end_date ? `${i.start_date || '?'} ຫາ ${i.end_date || '?'}` : '-'), esc(`${i.qty} ${i.unit}`)])) + says([['ຜູ້ສັ່ງຢາ', b.prescriber], ['ຜູ້ຈ່າຍຢາ', b.dispenser]]) : '') +
    part('pink', 'calendar-check', 'ຕິດຕາມ', says([['ນັດກວດຄັ້ງຕໍ່ໄປ', b.next_visit], ['ຜົນຕອບສະໜອງຕໍ່ຢາ', b.drug_response], ['ອາການຂ້າງຄຽງ', b.side_effects], ['ການດູແລຢູ່ເຮືອນ', b.home_care]])) +
    (b.vet_name ? `<p class="vet">${icon('user')}ສັດຕະວະແພດຜູ້ຮັບຜິດຊອບ: <b>${esc(b.vet_name)}</b></p>` : '') + '</div>';
}
/* ນັດໝາຍ: ນັບສະເພາະການກວດ ຫຼື ວັກຊີນຄັ້ງຫຼ້າສຸດ, ຖ້າມາຕາມນັດແລ້ວ ນັດເກົ່າຈະຫາຍໄປເອງ */
function dues() {
  const out = [];
  db.patients.forEach(p => {
    const last = visitsOf(p)[0], seen = new Set();
    if (last && ['ເສຍຊີວິດ', 'ສັດຕາຍ'].includes(nm(db.options, last.status_id))) return;
    if (last?.next_visit) out.push({ p, date: last.next_visit, what: 'ກວດຄືນ' + (last.diagnosis ? ': ' + last.diagnosis : '') });
    db.preventions.filter(v => v.patient_id === p.id).forEach(v => { const k = v.kind + shotName(v).toLowerCase(); if (!seen.has(k) && v.next_on) out.push({ p, date: v.next_on, what: `${PREVENT[v.kind]}: ${shotName(v)}`, shot: v }); seen.add(k); });
  });
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
function dueTag(d) { const n = daysTo(d); return n < 0 ? tag('r', `ກາຍນັດ ${-n} ມື້`) : n === 0 ? tag('a', 'ມື້ນີ້') : tag(n <= 7 ? 'a' : 'g', `ອີກ ${n} ມື້`); }
function billHits() {
  const f = filters, q = (f.bq || '').trim();
  return db.bills.filter(b => { const d = by(db.districts, b.district_id), a = by(db.animals, b.animal_id); return eq(f.bs, b.status_id) && eq(f.bd, b.district_id) && eq(f.bp, d?.province_id) && (!f.bk || has(nm(db.options, a.type_id), f.bk) || has(a.name, f.bk)) && inRange('b', when(b.visit_at)) && (!q || has(`${b.code} ${b.owner_name}`, q) || findPet(by(db.patients, b.patient_id), q)); });
}
const billsFound = () => foundText('b', 'ມາກວດ', billHits().length, 'ບັດ');
function billRows() {
  return card(xls('ບັດປິ່ນປົວ', billHits(), billCols(), { k: 'b' }) + table([['ລຳດັບ', 'no'], ['ID'], ['ຊື່ສັດ'], ['ເຈົ້າຂອງສັດ'], ['ບ້ານ/ເມືອງ/ແຂວງ'], ['ສະຖານະປິ່ນປົວ'], ['ວັນທີກວດ'], ['ຈັດການ', 'act']], billHits().map((b, i) => { const p = by(db.patients, b.patient_id); return [i + 1, `<b>${esc(b.code)}</b>`, `<span>${esc(p.name)}<small>${esc(kindOf(p))}</small></span>`, esc(b.owner_name), esc(place(b)), statusBadge(b.status_id), `<small class="nw">${when(b.visit_at, true)}</small>`, iconBtn('view-bill', b.id, 'eye', 'ເບິ່ງລາຍລະອຽດ', 'info') + printBtn(b) + editDel('bill', b.id)]; }), ranged('b') ? NO_DAY : 'ບໍ່ພົບບັດປິ່ນປົວ'), 'flush');
}
/* ຊ່ອງປະເພດສັດ: ພິມຕົວອັກສອນ ແລ້ວລາຍຊື່ທີ່ກົງກັນຂຶ້ນມາ. ອັນທີ່ຂຶ້ນຕົ້ນດ້ວຍຕົວທີ່ພິມ ຢູ່ກ່ອນ. */
function showKinds(open) {
  const box = $('kind'), list = $('kinds'), q = box.value.trim().toLowerCase(), names = [...new Set([...opts('animaltype'), ...db.animals].map(x => x.name))], exact = names.some(n => n.toLowerCase() === q);
  const hits = names.filter(n => !q || exact || has(n, q)).sort((a, b) => b.toLowerCase().startsWith(q) - a.toLowerCase().startsWith(q));
  list.innerHTML = hits.map((n, i) => `<li role="option" id="kind${i}" aria-selected="false">${esc(n)}</li>`).join('') || '<li class="hint">ບໍ່ພົບປະເພດສັດນີ້</li>';
  list.hidden = !open; box.setAttribute('aria-expanded', open); box.removeAttribute('aria-activedescendant');
}
function setKind(v, open) { filters.bk = $('kind').value = v; $('bills').innerHTML = billRows(); $('billsfound').innerHTML = billsFound(); gate($('bills')); showKinds(open); }
/* ການຄົ້ນຫາຂອງແຖບໃນໜ້າປິ່ນປົວ. k ບອກແຖບ: h = ຄົ້ນຫາປະຫວັດ, b = ບັດປິ່ນປົວ, v = ວັກຊີນ, n = ນັດໝາຍ.
   filters[k + 'q'] = ຄຳຄົ້ນຫາ, [k + 'f'] ຫາ [k + 't'] = ຊ່ວງວັນທີ. ຊ່ອງຫວ່າງ = ບໍ່ຈຳກັດດ້ານນັ້ນ, ຫວ່າງທັງສອງ = ທຸກວັນ. */
const isRange = key => /^[hbvn][ft]$/.test(key), rangeMax = key => key[0] === 'n' ? '' : db.today; // ວັນນັດຢູ່ໃນອະນາຄົດໄດ້
const ranged = k => !!(filters[k + 'f'] || filters[k + 't']);
const inRange = (k, day) => (!filters[k + 'f'] || day >= filters[k + 'f']) && (!filters[k + 't'] || day <= filters[k + 't']);
const NO_DAY = 'ບໍ່ພົບລາຍການໃນວັນທີທີ່ເລືອກ. ກົດ "ທຸກວັນ" ເພື່ອຄົ້ນຫາທຸກວັນທີ.';
function foundText(k, verb, found, unit) {
  const from = filters[k + 'f'], to = filters[k + 't']; if (!from && !to) return '';
  return `<p class="hint found" role="status">${verb} ${from === to ? 'ວັນທີ ' + dmy(from) : [from && 'ຕັ້ງແຕ່ ' + dmy(from), to && 'ຫາ ' + dmy(to)].filter(Boolean).join(' ')}: ພົບ ${found} ${unit}</p>`;
}
function finder(k, ph) {
  const from = filters[k + 'f'] || '', to = filters[k + 't'] || '', day = n => addDays(db.today, n), max = rangeMax(k);
  const date = (key, name, v) => `<label>${name} <input type="date" data-f="${k + key}" value="${esc(v)}" min="2000-01-01"${max && ` max="${esc(max)}"`}></label>`;
  const quick = [['ທຸກວັນ', ''], ['ວັນນີ້', day(0)], ['ມື້ວານ', day(-1)], ...(k === 'n' ? [['ມື້ອື່ນ', day(1)]] : [])];
  return `<div class="find">${icon('magnifying-glass')}${search(k + 'q', ph)}</div><div class="range" role="group" aria-label="ຄົ້ນຫາຕາມວັນທີ"><div class="quick">${quick.map(([name, d]) => `<button type="button" data-act="find-range" data-id="${d}" data-kind="${k}" aria-pressed="${d === from && d === to}">${name}</button>`).join('')}</div>
    <div class="dates">${date('f', 'ຕັ້ງແຕ່', from)}${date('t', 'ຫາ', to)}</div></div>`;
}
/* ---------- ບັດສັກວັກຊີນ ---------- */
/* ສັດທີ່ມາສັກວັກຊີນຢ່າງດຽວ ບໍ່ຕ້ອງມີບັດປິ່ນປົວ. ບັນທຶກຜູກກັບສັດແຕ່ລະໂຕ ຈຶ່ງຂຶ້ນໃນປະຫວັດຂອງໂຕນັ້ນເອງ. */
const petText = p => { const o = ownerOf(p); return `${p.name} ${p.code} ${p.microchip} ${kindOf(p)} ${o.name} ${o.code} ${o.phone}`; };
const findPet = (p, q) => { const n = digitsOf(q); return has(petText(p), q) || (n.length > 3 && digitsOf(ownerOf(p).phone).includes(n)); };
const vacText = p => { const v = db.preventions.find(x => x.patient_id === p.id && x.kind === 'vaccine'); return v && `<span>${esc(v.given_on)}<small>ສັກວັກຊີນ: ${esc(shotName(v))}</small></span>`; };
const petCell = p => `<span><b>${esc(p.name)}</b><small>${esc(p.code)} · ${esc(kindOf(p))}</small></span>`;
const ownerCell = p => { const o = ownerOf(p); return `<span>${esc(o.name)}<small>${esc(o.phone || 'ບໍ່ມີເບີໂທ')}</small></span>`; };
function vacPage() {
  const q = (filters.vq || '').trim(), all = db.preventions.filter(v => v.kind === 'vaccine'), pets = q ? db.patients.filter(p => findPet(p, q)) : [], rows = all.filter(v => inRange('v', v.given_on) && (!q || has(v.name, q) || has(shotName(v), q) || pets.some(p => p.id === v.patient_id)));
  const latest = new Set(), newest = new Set(); all.forEach(v => { const k = v.patient_id + '|' + shotName(v).toLowerCase(); if (!latest.has(k)) newest.add(v.id); latest.add(k); }); // ເຂັມເກົ່າທີ່ສັກຕໍ່ແລ້ວ ບໍ່ຕ້ອງເຕືອນນັດ
  return card(`<h3>ສັດເຄີຍມາແລ້ວ? <small class="hint">ຄົ້ນຫາແລ້ວກົດ "ສັກວັກຊີນ", ຈະເພີ່ມໃສ່ປະຫວັດຂອງໂຕນັ້ນເລີຍ</small></h3>${finder('v', 'ພິມ ຊື່ສັດ, ຊື່ເຈົ້າຂອງ, ເບີໂທ, ລະຫັດ ຫຼື ຊື່ວັກຊີນ')}${foundText('v', 'ສັກວັກຊີນ', rows.length, 'ລາຍການ')}`) +
    (q ? card(table([['ລຳດັບ', 'no'], ['ສັດ'], ['ເຈົ້າຂອງ'], ['ວັກຊີນຫຼ້າສຸດ'], ['', 'act']], pets.slice(0, 10).map((p, i) => [i + 1, petCell(p), ownerCell(p), vacText(p) || 'ຍັງບໍ່ມີບັນທຶກ', btn('edit-vaccination', '', icon('syringe') + 'ສັກວັກຊີນ', 'main primary', p.id)]), 'ບໍ່ພົບສັດໂຕນີ້. ຖ້າມາຄັ້ງທຳອິດ ໃຫ້ກົດ "ເພີ່ມບັດສັກວັກຊີນໃໝ່".'), 'flush') + (pets.length > 10 ? `<p>ສະແດງ 10 ຈາກ ${pets.length} ໂຕ. ພິມໃຫ້ລະອຽດຂຶ້ນ.</p>` : '') : '') +
    `<h3>ບັນທຶກການສັກວັກຊີນ (${rows.length})</h3>` + card(xls('ບັດສັກວັກຊີນ', rows, [...vacCols(), ...petCols(v => by(db.patients, v.patient_id)), ...ownerCols(v => by(db.patients, v.patient_id))], { k: 'v' }) + table([['ລຳດັບ', 'no'], ['ວັນທີສັກ'], ['ສັດ'], ['ເຈົ້າຂອງ'], ['ວັກຊີນ'], ['ຄັ້ງຕໍ່ໄປ'], ['ຜູ້ສັກ'], ['ຈັດການ', 'act']], rows.slice(0, 100).map((v, i) => { const p = by(db.patients, v.patient_id); return [i + 1, `<span class="nw">${esc(v.given_on)}</span>`, petCell(p), ownerCell(p), `<span><b>${esc(shotName(v))}</b>${v.lot_no ? `<small>Lot ${esc(v.lot_no)}</small>` : ''}</span>`, v.next_on ? `<span><span class="nw">${esc(v.next_on)}</span> ${newest.has(v.id) ? dueTag(v.next_on) : ''}</span>` : '-', esc(v.vet_name || '-'),
      iconBtn('open-patient', p.id, 'eye', 'ເປີດປະຫວັດ', 'info') + editDel('prevention', v.id, p.id)]; }), ranged('v') ? NO_DAY : q ? 'ບໍ່ມີບັນທຶກວັກຊີນທີ່ກົງກັບການຄົ້ນຫາ' : 'ຍັງບໍ່ມີບັນທຶກ. ກົດ "ເພີ່ມບັດສັກວັກຊີນໃໝ່" ເພື່ອເລີ່ມ.'), 'flush') + (rows.length > 100 ? `<p>ສະແດງ 100 ຈາກ ${rows.length} ລາຍການ. ພິມຄົ້ນຫາເພື່ອຫາອັນອື່ນ.</p>` : '');
}
/* ປະຫວັດການປິ່ນປົວ: ການກວດ ແລະ ວັກຊີນ/ຖ່າຍພະຍາດ ຮຽງຕາມວັນທີ, ໃໝ່ສຸດຢູ່ເທິງ */
const prevLine = v => `<div class="visit shot-line"><b class="nw">${esc(v.given_on)}</b><span>${icon('syringe')}${PREVENT[v.kind]}: ${esc(shotName(v))}${v.vet_name ? `<small>ຜູ້ໃຫ້: ${esc(v.vet_name)}</small>` : ''}</span>${v.next_on ? `<small class="nw">ຄັ້ງຕໍ່ໄປ ${esc(v.next_on)}</small>` : ''}</div>`;
const SEC = {
  vac: () => vacPage(),
  find() {
    const f = filters, q = f.hq, digits = String(q || '').replace(/\D/g, ''), last = new Map(), dated = ranged('h'), seen = dated ? new Map() : last;
    db.bills.forEach(b => { if (!last.has(b.patient_id)) last.set(b.patient_id, b); });
    /* ເລືອກວັນທີແລ້ວ: ນັບທຸກຄັ້ງທີ່ມາກວດ ບໍ່ແມ່ນແຕ່ຄັ້ງຫຼ້າສຸດ, ແລະ ສະແດງຄັ້ງທີ່ຢູ່ໃນຊ່ວງນັ້ນ */
    if (dated) db.bills.forEach(b => { if (inRange('h', when(b.visit_at)) && !seen.has(b.patient_id)) seen.set(b.patient_id, b); });
    const here = o => eq(filters.bp, by(db.districts, o.district_id)?.province_id) && eq(filters.bd, o.district_id) && (!filters.bv || has(o.village, filters.bv));
    const hit = p => { const o = ownerOf(p); return q ? has(`${p.name} ${p.code} ${p.microchip} ${kindOf(p)} ${o.name} ${o.code} ${o.phone}`, q) || (digits.length > 3 && o.phone.replace(/\D/g, '').includes(digits)) : here(o); };
    const at = p => Date.parse(seen.get(p.id)?.visit_at || p.created_at), rows = db.patients.filter(p => (!dated || seen.has(p.id)) && hit(p)).sort((a, b) => at(b) - at(a));
    return card(`<h3>ທີ່ຢູ່ເຈົ້າຂອງສັດ <small class="hint">ເລືອກກ່ອນກົດ "ເພີ່ມບັດປິ່ນປົວໃໝ່", ຟອມຈະບໍ່ຖາມຄືນ</small></h3><div class="cols3">${pick('bp', db.provinces, '-- ທຸກແຂວງ --')}${pick('bd', f.bp ? db.districts.filter(d => eq(f.bp, d.province_id)) : [], '-- ທຸກເມືອງ --')}${search('bv', 'ພິມຊື່ບ້ານ')}</div>`) +
      card(finder('h', 'ພິມ ຊື່ສັດ, ຊື່ເຈົ້າຂອງ, ເບີໂທ, ລະຫັດ ຫຼື Microchip') + foundText('h', 'ມາກວດ', rows.length, 'ໂຕ')) +
      card(xls('ປະຫວັດສັດ', rows, [...petCols(p => p), ['ເພດ', p => SEX[p.sex]], ['ການຕອນ', p => NEUTER[p.neutered]], ['ວັນເກີດ', p => p.birth_date], ['ສີ', p => p.color], ['Microchip', p => p.microchip], ['ການແພ້ຢາ', p => p.allergies], ['ປະຫວັດພະຍາດ', p => p.history], ...ownerCols(p => p), [dated ? 'ວັນທີກວດ' : 'ກວດຄັ້ງຫຼ້າສຸດ', p => seen.has(p.id) ? when(seen.get(p.id).visit_at) : ''], ['ອາການ / ວິນິດໄສ', p => seen.has(p.id) ? visitTitle(seen.get(p.id)) : ''], ['ສະຖານະຫຼ້າສຸດ', p => last.has(p.id) ? nm(db.options, last.get(p.id).status_id) : '']], { k: 'h' }) +
        table([['ລຳດັບ', 'no'], ['ລະຫັດ'], ['ສັດ'], ['ເຈົ້າຂອງ'], [dated ? 'ວັນທີກວດ' : 'ກວດຄັ້ງຫຼ້າສຸດ'], [dated ? 'ສະຖານະຫຼ້າສຸດ' : 'ສະຖານະ'], ['', 'act']], rows.slice(0, 50).map((p, i) => { const o = ownerOf(p), b = seen.get(p.id); return [i + 1, `<b>${esc(p.code)}</b>`, `<span><b>${esc(p.name)}</b><small>${esc(kindOf(p))}</small></span>`, `<span>${esc(o.name)}<small>${esc(o.phone || 'ບໍ່ມີເບີໂທ')}</small></span>`,
        b ? `<span>${when(b.visit_at)}<small>${esc(visitTitle(b))}</small></span>` : vacText(p) || 'ຍັງບໍ່ເຄີຍກວດ', b ? statusBadge(last.get(p.id).status_id) : '-', btn('open-patient', p.id, 'ເປີດປະຫວັດ', 'line')]; }), dated ? 'ບໍ່ພົບສັດທີ່ມາກວດໃນວັນທີທີ່ເລືອກ. ກົດ "ທຸກວັນ" ເພື່ອຄົ້ນຫາທຸກວັນທີ.' : q ? 'ບໍ່ພົບສັດທີ່ຄົ້ນຫາ. ຖ້າມາຄັ້ງທຳອິດ ໃຫ້ກົດ "ເພີ່ມບັດປິ່ນປົວໃໝ່".' : db.patients.length ? 'ບໍ່ມີສັດຢູ່ທີ່ຢູ່ນີ້. ພິມຄົ້ນຫາເພື່ອຫາທຸກທີ່ຢູ່, ຫຼື ກົດ "ເພີ່ມບັດປິ່ນປົວໃໝ່" ເພື່ອເພີ່ມ.' : 'ຍັງບໍ່ມີປະຫວັດ. ກົດ "ເພີ່ມບັດປິ່ນປົວໃໝ່" ເພື່ອເລີ່ມ.'), 'flush') +
      (rows.length > 50 ? `<p>ສະແດງ 50 ຈາກ ${rows.length} ໂຕ. ພິມຄົ້ນຫາເພື່ອຫາໂຕອື່ນ.</p>` : '');
  },
  forms: () => formsPage(),
  list() {
    const f = filters;
    return card(`<div class="cols4">${pick('bp', db.provinces, '-- ທຸກແຂວງ --')}${pick('bd', f.bp ? db.districts.filter(d => eq(f.bp, d.province_id)) : [], '-- ທຸກເມືອງ --')}${pick('bs', opts('status'), '-- ທຸກສະຖານະ --')}
      <div class="combo"><input id="kind" value="${esc(f.bk)}" placeholder="ພິມປະເພດສັດ" aria-label="ປະເພດສັດ" role="combobox" aria-expanded="false" aria-controls="kinds" aria-autocomplete="list" autocomplete="off"><ul id="kinds" role="listbox" aria-label="ປະເພດສັດ" hidden></ul></div></div>`) + card(finder('b', 'ພິມ ຊື່ສັດ, ຊື່ເຈົ້າຂອງ, ເບີໂທ, ລະຫັດ ຫຼື Microchip') + `<div id="billsfound">${billsFound()}</div>`) + `<div id="bills">${billRows()}</div>`;
  },
  due() {
    const q = (filters.nq || '').trim(), rows = dues().filter(d => inRange('n', d.date) && (!q || has(d.what, q) || findPet(d.p, q)));
    return card(finder('n', 'ພິມ ຊື່ສັດ, ຊື່ເຈົ້າຂອງ, ເບີໂທ, ລະຫັດ ຫຼື ນັດເພື່ອ') + foundText('n', 'ນັດ', rows.length, 'ລາຍການ')) + card(xls('ນັດໝາຍ', rows, [['ວັນນັດ', d => d.date], ['ນັດເພື່ອ', d => d.what], ...petCols(d => d.p), ...ownerCols(d => d.p)], { k: 'n' }) + table([['ລຳດັບ', 'no'], ['ວັນນັດ'], ['ສັດ'], ['ເຈົ້າຂອງ / ເບີໂທ'], ['ນັດເພື່ອ'], ['', 'act']], rows.map((d, i) => { const o = ownerOf(d.p); return [i + 1, `<span><span class="nw">${esc(d.date)}</span> ${dueTag(d.date)}</span>`, `<span><b>${esc(d.p.name)}</b><small>${esc(kindOf(d.p))}</small></span>`, `<span>${esc(o.name)}<small>${o.phone ? `<a href="tel:${esc(o.phone.replace(/[^\d+]/g, ''))}">${esc(o.phone)}</a>` : 'ບໍ່ມີເບີໂທ'}</small></span>`, esc(d.what), btn('open-patient', d.p.id, 'ເປີດປະຫວັດ', 'line')]; }), ranged('n') ? NO_DAY : q ? 'ບໍ່ພົບນັດໝາຍທີ່ຄົ້ນຫາ' : 'ບໍ່ມີນັດໝາຍ'), 'flush');
  }
};
/* ---------- ແບບຟອມທີ່ລູກຄ້າຕື່ມຜ່ານລິ້ງ (form.html) ---------- */
/* ຄຳຕອບເຂົ້າມາລໍຖ້າຢູ່ບ່ອນນີ້. ກົດ "ເລີ່ມກວດ" ແລ້ວຟອມປິ່ນປົວຈະຕື່ມໃຫ້ກ່ອນ, ໝໍຕື່ມແຕ່ຜົນກວດ ແລະ ຢາ. */
const formLink = () => `${new URL('form.html', location.href)}?s=${db.shop.intake_code}`;
const formBadge = () => ` <span class="badge danger" data-forms title="ແບບຟອມທີ່ຍັງບໍ່ໄດ້ກວດ"${db.intakes.length ? '' : ' hidden'}>${db.intakes.length}</span>`;
const joinText = (list, max) => list.filter(Boolean).join('\n').slice(0, max);
function formAnswers(n) {
  const d = n.data, years = [d.age_y && d.age_y + ' ປີ', d.age_m && d.age_m + ' ເດືອນ'].filter(Boolean).join(' ');
  return factList([['ເຈົ້າຂອງ', d.owner_name], ['ເບີໂທ', `<a href="tel:${esc(d.phone.replace(/[^\d+]/g, ''))}">${esc(d.phone)}</a>`, 1], ['ທີ່ຢູ່', place(d)], ['ສັດ', d.name], ['ຊະນິດ / ສາຍພັນ', [d.species, d.breed].filter(Boolean).join(' · ')], ['ເພດ', [SEX[d.sex], NEUTER[d.neutered]].filter(Boolean).join(', ')], ['ອາຍຸ', years], ['ສີ', d.color]]) +
    textList([['ອາການທີ່ເຈົ້າຂອງແຈ້ງ', d.symptoms], ['ເປັນມາແລ້ວ', d.duration], ...visitNotes(d), ['ການແພ້ຢາ', d.allergies || 'ບໍ່ຮູ້'], ['ຢາທີ່ກຳລັງໃຊ້', d.current_meds], ['ປະຫວັດພະຍາດເກົ່າ', d.history]]);
}
function linkCard() {
  /* ລະຫັດຂອງຮ້ານຕົວຢ່າງເປີດເຜີຍ: ໃຜກໍ່ອ່ານຄຳຕອບຂອງລູກຄ້າໄດ້, ແລະ ແບບຟອມຂອງຮ້ານແທ້ບໍ່ຂຶ້ນຢູ່ນີ້ */
  if (user.email === DEMO.email) return '<p class="note">ທ່ານຢູ່ໃນ <b>ຮ້ານຕົວຢ່າງ</b>. ແບບຟອມຂອງລູກຄ້າແທ້ ຂຶ້ນຢູ່ໃນຮ້ານຂອງທ່ານເທົ່ານັ້ນ: ເປີດ "ບັນຊີຮ້ານ", ກົດ "ອອກຈາກລະບົບ" ແລ້ວເຂົ້າດ້ວຍບັນຊີຂອງຮ້ານ.</p>';
  if (!db.shop.intake_code) return card(`<div class="linkbox"><div><h3>ລິ້ງແບບຟອມຂອງຮ້ານ ຍັງປິດຢູ່</h3><p class="hint">${isOwner() ? 'ເປີດແລ້ວສົ່ງລິ້ງໃຫ້ລູກຄ້າຕື່ມປະຫວັດສັດເອງ. ລູກຄ້າບໍ່ຕ້ອງມີບັນຊີ.' : 'ໃຫ້ເຈົ້າຂອງຮ້ານເປັນຜູ້ເປີດລິ້ງ.'}</p></div>${isOwner() ? btn('form-on', '', 'ເປີດລິ້ງ', 'main primary') : ''}</div>`);
  return card(`<div class="linkbox"><div><h3>ລິ້ງສຳລັບສົ່ງໃຫ້ລູກຄ້າ</h3><a class="url" href="${esc(formLink())}" target="_blank" rel="noopener">${esc(formLink())}</a><p class="hint">ໃຊ້ລິ້ງດຽວນີ້ກັບລູກຄ້າທຸກຄົນ. ຄຳຕອບຈະຂຶ້ນຢູ່ລຸ່ມນີ້ເອງ.</p></div><div class="tools tight">${btn('form-copy', '', icon('copy') + 'ສຳເນົາລິ້ງ', 'main primary')}${isOwner() ? btn('form-renew', '', 'ປ່ຽນລິ້ງໃໝ່') + btn('form-off', '', 'ປິດລິ້ງ', 'bad') : ''}</div></div>`);
}
const intakeCols = () => [['ສົ່ງມາເມື່ອ', n => when(n.created_at, true)], ['ຊື່ສັດ', n => n.data.name], ['ຊະນິດສັດ', n => n.data.species], ['ສາຍພັນ', n => n.data.breed], ['ເພດ', n => SEX[n.data.sex]], ['ການຕອນ', n => NEUTER[n.data.neutered]], ['ອາຍຸ', n => [n.data.age_y && n.data.age_y + ' ປີ', n.data.age_m && n.data.age_m + ' ເດືອນ'].filter(Boolean).join(' ')], ['ສີ', n => n.data.color], ['ເຈົ້າຂອງ', n => n.data.owner_name], ['ເບີໂທ', n => n.data.phone], ...placeCols(n => n.data), ['ອາການ', n => n.data.symptoms], ['ເປັນມາແລ້ວ', n => n.data.duration], ...NOTES.map(([k, label]) => [label, n => n.data[k]]), ['ການແພ້ຢາ', n => n.data.allergies], ['ຢາທີ່ກຳລັງໃຊ້', n => n.data.current_meds], ['ປະຫວັດພະຍາດ', n => n.data.history]];
const formsPage = () => linkCard() + card(xls('ແບບຟອມຈາກລູກຄ້າ', db.intakes, intakeCols()) + table([['ສົ່ງມາເມື່ອ'], ['ສັດ'], ['ເຈົ້າຂອງ'], ['ອາການ'], ['', 'act']], db.intakes.map(n => { const d = n.data; return [`<span class="nw">${when(n.created_at, true)}</span>`, `<span><b>${esc(d.name)}</b><small>${esc([d.species, d.breed].filter(Boolean).join(' · '))}</small></span>`, `<span>${esc(d.owner_name)}<small>${esc(d.phone)}</small></span>`, esc(d.symptoms.length > 90 ? d.symptoms.slice(0, 90) + '…' : d.symptoms),
  btn('use-form', n.id, icon('stethoscope') + 'ເລີ່ມກວດ', 'main primary') + iconBtn('view-form', n.id, 'eye', 'ເບິ່ງຄຳຕອບ', 'info') + iconBtn('del-intake', n.id, 'trash', 'ລົບ', 'danger')]; }), 'ຍັງບໍ່ມີແບບຟອມໃໝ່'), 'flush');
/* "ໝ" ກັບ "ຫມ" ແລະ "ແ" ກັບ "ເເ" ເບິ່ງຄືກັນ ແຕ່ພິມຕ່າງກັນ */
const sameWord = (a, b) => plain(a).replace(/ເເ/g, 'ແ') === plain(b).replace(/ເເ/g, 'ແ');
function bothAllergies(old, said) {
  if (!said || (old && NO_ALLERGY.test(said.trim()))) return old || '';
  return !old || NO_ALLERGY.test(old.trim()) || plain(said).includes(plain(old)) ? said : plain(old).includes(plain(said)) ? old : joinText([old, said], 1000);
}
/* ຂໍ້ມູນຈາກແບບຟອມ ທີ່ຕື່ມໃສ່ຟອມປິ່ນປົວ. p = ສັດທີ່ມີປະຫວັດແລ້ວ (ຖ້າມີ) */
function fromForm(n, p) {
  const d = n.data, kind = db.animals.find(a => sameWord(a.name, d.species)), age = d.age_y || d.age_m, old = p?.history || '';
  const visit = { symptoms: joinText([d.symptoms, ...visitNotes(d).map(x => x.join(': '))], 2000), duration: d.duration, current_meds: joinText([p && medsBefore(p).text, d.current_meds], 2000), form: true };
  const health = { allergies: bothAllergies(p?.allergies, d.allergies), history: !d.history || old.includes(d.history) ? old : joinText([old, d.history], 4000) };
  return { visit, patient: p ? { ...p, ...health } : { ...health, form: true, name: d.name, animal_id: kind?.id, new_species: kind ? '' : d.species, breed: d.breed, sex: d.sex, neutered: d.neutered, color: d.color, birth_estimated: !!age, birth_date: age ? birthOf(d.age_y, d.age_m) : '' },
    owner: { name: d.owner_name, phone: d.phone, village: d.village, district_id: d.district_id } };
}
/* pid: '' = ໃຫ້ລະບົບຫາເອງຈາກເບີໂທ ແລະ ຊື່ສັດ, 'new' = ສັດໃໝ່, ຫຼື id ຂອງສັດທີ່ເລືອກ */
function useForm(id, pid) {
  const n = by(db.intakes, id), d = n.data, owners = db.owners.filter(o => digitsOf(o.phone) === digitsOf(d.phone)), mine = db.patients.filter(p => owners.some(o => o.id === p.owner_id) && sameWord(p.name, d.name));
  const p = pid === 'new' ? null : pid ? by(db.patients, pid) : mine.length === 1 ? mine[0] : null;
  if (p) EDIT.bill('', p.id, n); else EDIT.patient('', owners.length === 1 && pid !== 'new' ? owners[0].id : '', n);
}
const answersBox = n => `<details class="answers"><summary>ເບິ່ງຄຳຕອບທັງໝົດຂອງລູກຄ້າ</summary>${formAnswers(n)}</details>`;
/* ແບບຟອມໃໝ່ຂຶ້ນເອງ ໂດຍບໍ່ຕ້ອງໂຫຼດໜ້າຄືນ */
async function pullForms() {
  if (document.hidden || !db?.shop || !may('bill')) return;
  const mine = db, { data } = await newForms(); if (!data || db !== mine) return;
  const seen = new Set(db.intakes.map(n => n.id)), fresh = data.filter(n => !seen.has(n.id)), same = !fresh.length && data.length === db.intakes.length; if (same) return;
  if ($('dlg').open) data.push(...db.intakes.filter(n => !data.some(x => x.id === n.id))); // ຟອມທີ່ກຳລັງເປີດຢູ່ ຍັງຕ້ອງໃຊ້
  db.intakes = data;
  document.querySelectorAll('[data-forms]').forEach(b => { b.textContent = data.length; b.hidden = !data.length; });
  if (page() === 'manage' && tab === 'bill' && sec === 'forms' && !openId && !$('dlg').open) draw(false);
  if (fresh.length) toast(`ລູກຄ້າສົ່ງແບບຟອມໃໝ່: ${fresh.map(n => n.name).slice(0, 3).join(', ')}`, 8000);
}
setInterval(() => pullForms().catch(() => {}), 45000); document.addEventListener('visibilitychange', () => pullForms().catch(() => {}));

/* ---------- ລິ້ງໃຫ້ລູກຄ້າເບິ່ງປະຫວັດສັດຂອງຕົນ (pet.html) ---------- */
/* 1 ເຈົ້າຂອງ = 1 ລິ້ງ, ອ່ານຢ່າງດຽວ. ລະຫັດຢູ່ຫຼັງ # ຈຶ່ງບໍ່ຖືກສົ່ງໄປຫາ server ທີ່ເກັບໜ້າເວັບ. ລູກຄ້າຍັງຕ້ອງໃສ່ຊື່ ແລະ ລະຫັດສັດ. ເບິ່ງ 017_owner_links.sql ແລະ 018_owner_login.sql */
const petLink = code => `${new URL('pet.html', location.href.split('#')[0])}#${code}`;
async function linkForm(id) {
  const o = by(db.owners, id), pets = db.patients.filter(p => p.owner_id === o.id), url = petLink(await run(sb.rpc('owner_link', { p_owner: o.id })));
  openForm('ລິ້ງປະຫວັດສັດຂອງ ' + o.name, `<p>ສົ່ງລິ້ງນີ້ໃຫ້ <b>${esc(o.name)}</b> ເບິ່ງປະຫວັດການປິ່ນປົວ ແລະ ວັກຊີນດ້ວຍຕົນເອງ. ລູກຄ້າບໍ່ຕ້ອງມີບັນຊີ, ແກ້ຂໍ້ມູນບໍ່ໄດ້ ແລະ ບໍ່ເຫັນລະບົບຂອງຮ້ານ.</p>
    <div class="petlink"><a href="${esc(url)}" target="_blank" rel="noopener">${esc(url)}</a><div class="tools tight">${btn('pet-copy', url, icon('copy') + 'ສຳເນົາລິ້ງ', 'main success')}${navigator.share ? btn('pet-share', url, 'ແບ່ງປັນ...', '', o.name) : ''}</div></div>
    <p><b>ລູກຄ້າຈະເຫັນສັດ ${pets.length} ໂຕ.</b> ບັນທຶກໃໝ່ຈະຂຶ້ນໃນລິ້ງນີ້ເອງ, ບໍ່ຕ້ອງສົ່ງໃໝ່.</p>
    <div class="petpass"><b>ລູກຄ້າໃສ່ເພື່ອເຂົ້າເບິ່ງ</b>${factList([['ຊື່ລູກຄ້າ', o.name], ['ລະຫັດສັດ', pets.map(p => `${p.code} (${p.name})`).join(', ')]])}${pets.length > 1 ? '<p class="hint">ໃຊ້ລະຫັດໂຕໃດກໍ່ໄດ້.</p>' : ''}</div>
    <p class="note">ບອກລະຫັດສັດໃຫ້ລູກຄ້າທາງປາກ ຫຼື ໂທລະສັບ, ຢ່າສົ່ງພ້ອມລິ້ງ. ຖ້າສົ່ງລິ້ງຜິດຄົນ ໃຫ້ກົດ "ປ່ຽນລິ້ງໃໝ່" ຫຼື "ປິດລິ້ງ".</p>
    <div class="tools tight">${btn('pet-renew', o.id, 'ປ່ຽນລິ້ງໃໝ່')}${btn('pet-off', o.id, 'ປິດລິ້ງ', 'bad')}</div>`, null, { tone: 'success', icon: 'globe' });
}
/* ປ່ອງບັງ toast ຢູ່, ຈຶ່ງບອກຜົນໃນປຸ່ມ */
const petCopy = b => navigator.clipboard.writeText(b.dataset.id).then(() => { b.innerHTML = icon('circle-check') + 'ສຳເນົາແລ້ວ'; }).catch(() => { b.textContent = 'ສຳເນົາບໍ່ໄດ້: ກົດຄ້າງທີ່ລິ້ງແທນ'; });
function linkStop(id, renew) {
  openForm(renew ? 'ປ່ຽນລິ້ງໃໝ່' : 'ປິດລິ້ງ', `<p>ລິ້ງເກົ່າຂອງ <b>${esc(by(db.owners, id).name)}</b> ຈະໃຊ້ບໍ່ໄດ້ອີກທັນທີ. ປະຫວັດສັດຍັງຢູ່ຄົບ.</p>`, async () => {
    await run(renew ? sb.rpc('owner_link', { p_owner: Number(id), p_new: true }) : sb.rpc('owner_link_off', { p_owner: Number(id) }));
    if (renew) setTimeout(() => linkForm(id).catch(x => toast(x.message))); // ຫຼັງຈາກປ່ອງນີ້ປິດແລ້ວ
  }, { size: 'sm', tone: renew ? 'primary' : 'danger', ok: renew ? 'ປ່ຽນ' : 'ປິດ' });
}

function patientPage(p) {
  const o = ownerOf(p), vs = visitsOf(p), last = vs[0], prev = db.preventions.filter(v => v.patient_id === p.id), weights = vs.filter(b => b.weight !== null), due = dues().filter(d => d.p === p);
  return `<div class="top">${btn('back', '', icon('arrow-left') + 'ກັບໄປຄົ້ນຫາ')}<div class="tools tight">${btn('edit-patient', p.id, icon('pen-to-square') + 'ແກ້ໄຂຂໍ້ມູນ')}${btn('edit-prevention', '', icon('syringe') + 'ວັກຊີນ / ຖ່າຍພະຍາດ', '', p.id)}${btn('edit-bill', '', icon('plus') + 'ກວດຄັ້ງໃໝ່', 'main primary', p.id)}</div></div>
    <div class="top"><h2>${esc(p.name)} <small class="code">${esc(p.code)}</small></h2>${last ? statusBadge(last.status_id) : ''}</div>${allergy(p)}
    <div class="cols2">${card(`<h3 class="blue">${icon('paw')}ຂໍ້ມູນສັດ</h3>${factList([['ຊະນິດ / ສາຍພັນ', kindOf(p)], ['ເພດ', [SEX[p.sex], NEUTER[p.neutered]].filter(Boolean).join(', ')], ['ອາຍຸ', age(p)], ['ນ້ຳໜັກຫຼ້າສຸດ', weights[0] && `${weights[0].weight} kg (${when(weights[0].visit_at)})`], ['ສີ', p.color], ['Microchip', p.microchip]])}${textList([['ປະຫວັດພະຍາດເກົ່າ', p.history]])}<div class="say"><b>ຮູບຂອງສັດ</b>${shotList(p.photos) || '<p class="hint">ຍັງບໍ່ມີຮູບ</p>'}${btn('edit-petphotos', p.id, icon('camera') + (p.photos?.length ? 'ເພີ່ມ / ແກ້ຮູບ' : 'ເພີ່ມຮູບ'), 'line')}</div>`)}
    ${card(`<h3 class="blue">${icon('user')}ເຈົ້າຂອງ</h3>${factList([['ຊື່', o.name], ['ເບີໂທ', o.phone && `<a href="tel:${esc(o.phone.replace(/[^\d+]/g, ''))}">${esc(o.phone)}</a>`, 1], ['ທີ່ຢູ່', place(o)]])}<div class="tools tight">${btn('edit-patient', '', icon('plus') + 'ເພີ່ມສັດອີກໂຕຂອງເຈົ້າຂອງນີ້', 'line', o.id)}${btn('pet-link', o.id, icon('globe') + 'ລິ້ງໃຫ້ລູກຄ້າເບິ່ງປະຫວັດ', 'line green')}</div>${due.length ? `<h3 class="blue gap">${icon('calendar-check')}ນັດໝາຍ</h3>${due.map(d => `<p class="dueline">${esc(d.date)} ${dueTag(d.date)} ${esc(d.what)}</p>`).join('')}` : ''}`)}</div>
    ${card(`<h3 class="blue">${icon('notes-medical')}ປະຫວັດການປິ່ນປົວ (ກວດ ${vs.length} ຄັ້ງ${prev.length ? `, ວັກຊີນ/ຖ່າຍພະຍາດ ${prev.length} ຄັ້ງ` : ''})</h3>${[...vs.map((b, i) => [when(b.visit_at, true), `<details class="visit"${i ? '' : ' open'}><summary><b class="nw">${when(b.visit_at, true)}</b><span>${esc(visitTitle(b) || b.code)}</span>${b.photos?.length ? `<small class="nw">${icon('camera')} ${b.photos.length} ຮູບ</small>` : ''}${statusBadge(b.status_id)}</summary><div class="vbody">${visitHtml(b)}<div class="vact"><small>${esc(b.code)}</small>${printBtn(b)}${editDel('bill', b.id)}</div></div></details>`]), ...prev.map(v => [v.given_on, prevLine(v)])].sort((a, b) => b[0].localeCompare(a[0])).map(x => x[1]).join('') || '<div class="none">ຍັງບໍ່ເຄີຍກວດ. ກົດ "ກວດຄັ້ງໃໝ່" ເພື່ອບັນທຶກຄັ້ງທຳອິດ.</div>'}`)}
    ${weights.length > 1 ? card(`<h3 class="blue">${icon('weight-scale')}ນ້ຳໜັກແຕ່ລະຄັ້ງ (kg)</h3><div class="plot low"><canvas id="chartWeight" role="img" aria-label="${esc([...weights].reverse().map(b => `${when(b.visit_at)} ${b.weight} kg`).join(', '))}"></canvas></div>`) : ''}
    ${card(`<h3 class="blue">${icon('syringe')}ວັກຊີນ ແລະ ການຖ່າຍພະຍາດ</h3>${xls(`ວັກຊີນ ແລະ ຖ່າຍພະຍາດ ${p.name} ${p.code}`, prev, vacCols())}${table([['ວັນທີໃຫ້'], ['ປະເພດ'], ['ຊື່'], ['ຄັ້ງຕໍ່ໄປ'], ['Lot'], ['ຜູ້ໃຫ້'], ['ຈັດການ', 'act']], prev.map(v => [`<span class="nw">${esc(v.given_on)}</span>`, badge('secondary', PREVENT[v.kind]), `<b>${esc(shotName(v))}</b>`, esc(v.next_on || '-'), esc(v.lot_no || '-'), esc(v.vet_name || '-'), editDel('prevention', v.id, p.id)]), 'ຍັງບໍ່ມີບັນທຶກ')}`)}
    <p class="end">${btn('del-patient', p.id, icon('trash') + 'ລົບສັດໂຕນີ້', 'bad')}</p>`;
}

/* ---------- ການເງິນແຕ່ລະມື້ ---------- */
/* ລາຍຮັບ = ຍອດໃບບິນທີ່ບັນທຶກແລ້ວ (ນັບໃສ່ວັນທີກວດ) + ລາຍຮັບອື່ນ. ບັດທີ່ຍັງບໍ່ໄດ້ອອກໃບບິນ ຍັງບໍ່ນັບ. */
const CASH = { in: 'ລາຍຮັບອື່ນ', out: 'ລາຍຈ່າຍ' }, IN_COLOR = '#00b887', OUT_COLOR = '#f64e60';
const receiptTotal = b => receiptLines(b).reduce((t, l) => t + lineSum(l.qty, l.price), 0) + b.receipt.fees.reduce((t, f) => t + f.amount, 0) - b.receipt.discount;
const signed = n => (n > 0 ? '+' : '') + money(n);
const addDays = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const dmy = d => d.split('-').reverse().join('/');
function cashDays() {
  const days = {}, at = d => days[d] ||= { in: 0, out: 0, bills: [], waiting: [], cash: [] };
  db.bills.forEach(b => { const d = at(when(b.visit_at)); if (b.receipt) { const total = receiptTotal(b); d.in += total; d.bills.push([b, total]); } else d.waiting.push(b); });
  db.cash.forEach(c => { const d = at(c.day); d[c.kind] += c.amount; d.cash.push(c); });
  return days;
}
const NO_CASH = { in: 0, out: 0, bills: [], waiting: [], cash: [] }, dayName = day => day === db.today ? 'ມື້ນີ້' : day === addDays(db.today, -1) ? 'ມື້ກ່ອນ' : dmy(day);
/* ຊ່ວງວັນທີຂອງໜ້າ ລາຍຮັບ-ລາຍຈ່າຍ: filters.cf ຫາ filters.ct. ບໍ່ໄດ້ເລືອກ = ມື້ນີ້ */
function cashRange() {
  const to = (tab === 'cash' && filters.ct) || db.today, from = (tab === 'cash' && filters.cf) || to, one = from === to;
  const days = cashDays(), keys = Object.keys(days).filter(k => k >= from && k <= to).sort().reverse(), d = { in: 0, out: 0, bills: [], waiting: [], cash: [] };
  keys.forEach(k => { d.in += days[k].in; d.out += days[k].out; ['bills', 'waiting', 'cash'].forEach(x => d[x].push(...days[k][x])); });
  return { from, to, one, days, keys, d, title: one ? dayName(to) : `${dmy(from)} - ${dmy(to)}`, list: kind => keys.flatMap(k => cashList(days[k], kind, one ? '' : dmy(k) + ' · ')) };
}
const cashPresets = () => [['ມື້ນີ້', db.today, db.today], ['ມື້ກ່ອນ', addDays(db.today, -1), addDays(db.today, -1)], ['7 ມື້ຫຼ້າສຸດ', addDays(db.today, -6), db.today], ['ເດືອນນີ້', db.today.slice(0, 8) + '01', db.today]];
const cashAdd = () => btn('edit-cash', '', icon('plus') + 'ບັນທຶກລາຍຈ່າຍ', 'main danger', 'out') + btn('edit-cash', '', icon('plus') + 'ລາຍຮັບອື່ນ', 'main success', 'in');
/* ລາຍການຂອງມື້ໜຶ່ງ. kind: 'in', 'out' ຫຼື ຫວ່າງ = ທັງໝົດ. date: ວັນທີທີ່ຂຽນນຳໜ້າ ເມື່ອເບິ່ງຫຼາຍມື້ */
function cashList(d, kind, date = '') {
  const billLine = (b, end) => `<li><span>${esc(b.owner_name)}<small>${date}${esc(b.code)} · ${esc(by(db.patients, b.patient_id)?.name || nm(db.animals, b.animal_id))}</small></span>${end}</li>`;
  return [...(kind === 'out' ? [] : d.waiting).map(b => billLine(b, tag('a', 'ຍັງບໍ່ນັບ') + btn('print-bill', b.id, 'ອອກໃບບິນ', 'line'))), ...(kind === 'out' ? [] : d.bills).map(([b, total]) => billLine(b, `<b class="nw plus">${signed(total)}</b>`)),
    ...d.cash.filter(c => eq(kind, c.kind)).map(c => `<li><span>${esc(c.name)}<small>${date}${esc(c.note || CASH[c.kind])}</small></span><b class="nw ${c.kind === 'in' ? 'plus' : 'minus'}">${signed(c.kind === 'in' ? c.amount : -c.amount)}</b><span class="nw">${editDel('cash', c.id, c.kind)}</span></li>`)];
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
  const { from, to, one, days, keys, d, title, list: lines } = cashRange(), list = lines(), at = k => days[k] || NO_CASH;
  /* ກຣາຟ: ມື້ດຽວ = 7 ມື້ຮອດມື້ນັ້ນ, ບໍ່ເກີນ 31 ມື້ = ແຕ່ລະມື້, ຍາວກວ່ານັ້ນ = ແຕ່ລະເດືອນ */
  const start = one ? addDays(to, -6) : from, count = Math.round((Date.parse(to) - Date.parse(start)) / 864e5) + 1, daily = count <= 31, groups = {};
  if (daily) for (let i = 0; i < count; i++) { const k = addDays(start, i); groups[dmy(k).slice(0, 5)] = { in: at(k).in, out: at(k).out }; }
  else keys.slice().reverse().forEach(k => { const g = groups[dmy(k).slice(3)] ||= { in: 0, out: 0 }; g.in += days[k].in; g.out += days[k].out; });
  const bars = cashBars = Object.entries(groups).map(([name, g]) => ({ name, ...g }));
  /* ຕາຕະລາງ: ມື້ດຽວ = ທັງເດືອນຂອງມື້ນັ້ນ, ຊ່ວງ = ແຕ່ລະມື້ໃນຊ່ວງ */
  const span = one ? Object.keys(days).filter(k => k.slice(0, 7) === to.slice(0, 7)).sort().reverse() : keys, rows = span.filter(k => days[k].bills.length || days[k].cash.length), sum = k => rows.reduce((t, x) => t + days[x][k], 0), waiting = span.reduce((t, k) => t + days[k].waiting.length, 0);
  const petName = b => by(db.patients, b.patient_id)?.name || nm(db.animals, b.animal_id);
  const entries = keys.flatMap(k => [...days[k].waiting.map(b => [k, 'ຍັງບໍ່ໄດ້ອອກໃບບິນ (ຍັງບໍ່ນັບ)', b.owner_name, `${b.code} · ${petName(b)}`]), ...days[k].bills.map(([b, total]) => [k, 'ໃບບິນ', b.owner_name, `${b.code} · ${petName(b)}`, total]), ...days[k].cash.map(c => [k, CASH[c.kind], c.name, c.note, ...(c.kind === 'in' ? [c.amount] : ['', c.amount])])]);
  const entryCols = ['ວັນທີ', 'ປະເພດ', 'ລາຍການ', 'ລາຍລະອຽດ', 'ລາຍຮັບ (ກີບ)', 'ລາຍຈ່າຍ (ກີບ)'].map((name, i) => [name, r => r[i]]);
  const net = n => `<b class="nw ${n < 0 ? 'minus' : ''}">${money(n)}</b>`;
  return `<div class="dash cash"><div class="top"><div><h2>ລາຍຮັບ-ລາຍຈ່າຍ</h2><p class="hint">${one ? `ວັນທີ ${dmy(to)}` : `ຈາກວັນທີ ${dmy(from)} ຫາ ${dmy(to)}`} · ໜ່ວຍເປັນກີບ</p></div>
      <div class="tools tight">${cashAdd()}</div></div>
    <div class="card range"><div class="quick">${cashPresets().map(([name, f, t]) => `<button type="button" data-act="cash-range" data-id="${f}" data-kind="${t}" aria-pressed="${f === from && t === to}">${name}</button>`).join('')}</div>
      <div class="dates"><label>ຈາກວັນທີ <input type="date" data-f="cf" value="${esc(from)}" min="2000-01-01" max="${esc(db.today)}"></label><label>ຫາວັນທີ <input type="date" data-f="ct" value="${esc(to)}" min="2000-01-01" max="${esc(db.today)}"></label></div></div>
    ${cashTiles(d, title)}
    <div class="cols75"><section class="card"><h3>ລາຍຮັບ ແລະ ລາຍຈ່າຍ ${one ? '7 ມື້' : daily ? 'ແຕ່ລະມື້' : 'ແຕ່ລະເດືອນ'}</h3><p class="hint">${one ? `ຮອດວັນທີ ${dmy(to)}` : title}</p><ul class="keys row"><li><i style="background:${IN_COLOR}"></i><span>ລາຍຮັບ</span><b>${money(bars.reduce((t, w) => t + w.in, 0))}</b></li><li><i style="background:${OUT_COLOR}"></i><span>ລາຍຈ່າຍ</span><b>${money(bars.reduce((t, w) => t + w.out, 0))}</b></li></ul>
      ${bars.some(w => w.in || w.out) ? `<div class="plot"><canvas id="chartCash" role="img" aria-label="${esc(bars.map(w => `${w.name}: ລາຍຮັບ ${w.in}, ລາຍຈ່າຍ ${w.out}`).join('; '))}"></canvas></div>` : '<div class="plot none">ຍັງບໍ່ມີຂໍ້ມູນ</div>'}</section>
      <section class="card"><h3>ລາຍການ ${title}</h3><p class="hint">${d.waiting.length ? `${d.waiting.length} ບັດຍັງບໍ່ໄດ້ອອກໃບບິນ` : 'ໃບບິນ ແລະ ລາຍການທີ່ບັນທຶກເອງ'}</p>${xls('ລາຍການ ຮັບ-ຈ່າຍ', entries, entryCols, { days: [from, to], sum: ['', '', 'ລວມ', '', d.in, d.out] })}${list.length ? `<ul class="feed scroll" tabindex="0" aria-label="ລາຍການ ${title}">${list.join('')}</ul>` : '<div class="none">ຍັງບໍ່ມີລາຍການ</div>'}</section></div>
    <section class="card"><h3>${one ? `ແຕ່ລະມື້ໃນເດືອນ ${dmy(to).slice(3)}` : `ແຕ່ລະມື້ ${title}`}</h3><p class="hint">ກົດວັນທີເພື່ອເບິ່ງລາຍການຂອງມື້ນັ້ນ${waiting ? ` · ${waiting} ບັດໃນ${one ? 'ເດືອນ' : 'ຊ່ວງ'}ນີ້ຍັງບໍ່ໄດ້ອອກໃບບິນ, ຍັງບໍ່ນັບເປັນລາຍຮັບ` : ''}</p>${xls('ສະຫຼຸບ ຮັບ-ຈ່າຍ ແຕ່ລະມື້', rows, [['ວັນທີ', k => k], ['ລາຍຮັບ (ກີບ)', k => days[k].in], ['ລາຍຈ່າຍ (ກີບ)', k => days[k].out], ['ຍອດເຫຼືອ (ກີບ)', k => days[k].in - days[k].out]], { days: [span.at(-1), span[0]], sum: ['ລວມ', sum('in'), sum('out'), sum('in') - sum('out')] })}${table([['ວັນທີ'], ['ລາຍຮັບ', 'n'], ['ລາຍຈ່າຍ', 'n'], ['ຍອດເຫຼືອ', 'n']], [...rows.map(k => [btn('cash-day', k, dmy(k), 'line'), money(days[k].in), money(days[k].out), net(days[k].in - days[k].out)]), ...(rows.length ? [[`<b>ລວມທັງ${one ? 'ເດືອນ' : 'ໝົດ'}</b>`, `<b>${money(sum('in'))}</b>`, `<b>${money(sum('out'))}</b>`, net(sum('in') - sum('out'))]] : [])], `${one ? 'ເດືອນ' : 'ຊ່ວງ'}ນີ້ຍັງບໍ່ມີລາຍຮັບ-ລາຍຈ່າຍ`)}</section></div>`;
}
const dashMeds = () => db.medicines.filter(m => m.active && eq(filters.dc, m.category_id) && eq(filters.dt, m.type_id));
const MED_KPI = { all: ['ຢາທັງໝົດ', 'primary', 'pills'], g: ['ຢາຍັງພຽງພໍ', 'success', 'circle-check'], a: ['ຢາໃກ້ໝົດ', 'warning', 'triangle-exclamation'], r: ['ຢາໝົດແລ້ວ', 'danger', 'circle-xmark'] };
/* ---------- ສະຫຼຸບການສັກວັກຊີນໃນ Dashboard ---------- */
const VAC_SOON = 30, monthName = k => `${MONTHS[k.slice(5, 7) - 1]} ${k.slice(0, 4)}`;
/* ຕົວເລກ ແລະ ລາຍການໃນປ່ອງ ມາຈາກບ່ອນດຽວກັນ. ຕົວກອງ "ປະເພດສັດ" ໃຊ້ກັບສ່ວນນີ້ນຳ. */
const vacPet = p => p && eq(filters.da, by(db.animals, p.animal_id)?.type_id);
const vacShots = () => db.preventions.filter(v => v.kind === 'vaccine' && vacPet(by(db.patients, v.patient_id)));
const vacDue = () => dues().filter(d => d.shot?.kind === 'vaccine' && daysTo(d.date) <= VAC_SOON && vacPet(d.p));
function vacBoard(months) {
  const all = vacShots(), at = k => all.filter(v => v.given_on.startsWith(k)).length, due = vacDue(), late = due.filter(d => daysTo(d.date) < 0).length, now = db.today.slice(0, 7);
  const pets = new Set(all.map(v => v.patient_id)).size, every = db.patients.filter(vacPet).length;
  const tiles = [['ສັກມື້ນີ້', at(db.today), 'info', 'syringe', dmy(db.today), 'today'], ['ສັກເດືອນນີ້', at(now), 'success', 'calendar-check', monthName(now), now], ['ສັດທີ່ສັກແລ້ວ', pets, 'primary', 'paw', `ຈາກສັດທັງໝົດ ${every} ໂຕ`, 'pets'], ['ຮອດກຳນົດສັກຄືນ', due.length, 'warning', 'triangle-exclamation', `ກາຍນັດ ${late}, ໃນ ${VAC_SOON} ມື້ ${due.length - late}`, 'due']];
  /* ແກ້ວວັກຊີນ: ລະດັບນ້ຳ = ຈຳນວນຄັ້ງ ທຽບກັບເດືອນທີ່ສັກຫຼາຍສຸດ */
  const bars = months.map(m => ({ ...m, n: at(m.key) })), most = Math.max(4, ...bars.map(m => m.n)), sum = bars.reduce((t, m) => t + m.n, 0);
  const vial = (m, i) => `<button type="button" class="vial" data-act="kpi" data-id="vac:${m.key}" aria-haspopup="dialog" aria-label="${m.name}: ສັກ ${m.n} ຄັ້ງ" style="--v:${(m.n / most).toFixed(3)};--at:${i}"><b>${m.n}</b><span class="glass"><span class="liquid"${m.n ? '' : ' hidden'}><i></i><i></i><i></i><i></i></span></span><small>${m.name}</small></button>`;
  const names = new Map(); all.filter(v => v.given_on.slice(0, 7) >= months[0].key).forEach(v => { const k = plain(shotName(v)), x = names.get(k) || { name: shotName(v), n: 0 }; x.n++; names.set(k, x); });
  const ranked = [...names.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)), rest = ranked.slice(5), kinds = [...ranked.slice(0, 5), ...(rest.length ? [{ name: `ອື່ນໆ (${rest.length} ຊະນິດ)`, n: rest.reduce((t, x) => t + x.n, 0) }] : [])], top1 = Math.max(1, ...kinds.map(x => x.n));
  return `<section class="vac" aria-labelledby="vachead"><div class="top"><h3 id="vachead"><span class="coin" aria-hidden="true">${'<i></i>'.repeat(7)}<b>${icon('syringe')}</b><b>${icon('paw')}</b></span>ສະຫຼຸບການສັກວັກຊີນ</h3><div class="tools tight">${btn('edit-vaccination', '', icon('plus') + 'ເພີ່ມບັດສັກວັກຊີນ', 'main success')}${may('bill') ? '<button type="button" data-tab="bill" data-sec="vac">ເບິ່ງລາຍລະອຽດ</button>' : ''}</div></div>
    <div class="kpi">${tiles.map(t => `<div class="${t[2]}"><i>${icon(t[3])}</i><span>${t[0]}</span><b>${t[1]}</b><small>${t[4]}</small>${cover('vac:' + t[5], t[0])}</div>`).join('')}</div>
    <div class="cols75"><section class="card"><h3>ການສັກວັກຊີນແຕ່ລະເດືອນ</h3><p class="hint">6 ເດືອນຫຼ້າສຸດ · ລວມ ${sum} ຄັ້ງ · ກົດແກ້ວເພື່ອເບິ່ງລາຍການ</p><div class="rack">${bars.map(vial).join('')}</div></section>
    <section class="card"><h3>ວັກຊີນທີ່ໃຊ້ຫຼາຍສຸດ</h3><p class="hint">ຈຳນວນຄັ້ງ ໃນ 6 ເດືອນຫຼ້າສຸດ</p>${kinds.length ? `<ul class="tubes">${kinds.map((x, i) => `<li style="--v:${(x.n / top1).toFixed(3)};--at:${i}"><span>${esc(x.name)}</span><b>${x.n}</b><i><u></u></i></li>`).join('')}</ul>` : '<div class="none">ຍັງບໍ່ມີການສັກວັກຊີນ</div>'}</section></div></section>`;
}
function viewVac(k) {
  const go = p => may('bill') ? iconBtn('open-patient', p.id, 'eye', 'ເປີດປະຫວັດ', 'info') : '', who = v => by(db.patients, v.patient_id), only = filters.da ? `<p class="hint">ສະເພາະ: ${esc(nm(db.options, filters.da))}</p>` : '';
  const show = (name, unit, rows, cols, heads, line, tone, ic) => openForm(`${name}: ${rows.length} ${unit}`, only + xls(name, rows, cols) + table(heads, rows.map(line), 'ບໍ່ມີລາຍການ'), null, { size: 'xl', tone, icon: ic });
  if (k === 'due') return show('ວັກຊີນທີ່ຮອດກຳນົດສັກຄືນ', 'ລາຍການ', vacDue(), [['ວັນນັດ', d => d.date], ['ວັກຊີນ', d => shotName(d.shot)], ...petCols(d => d.p), ...ownerCols(d => d.p)], [['ວັນນັດ'], ['ສັດ'], ['ເຈົ້າຂອງ'], ['ວັກຊີນ'], ['', 'act']], d => [`<span><span class="nw">${esc(d.date)}</span> ${dueTag(d.date)}</span>`, petCell(d.p), ownerCell(d.p), `<b>${esc(shotName(d.shot))}</b>`, go(d.p)], 'warning', 'triangle-exclamation');
  const all = vacShots(), cols = [...vacCols(), ...petCols(who), ...ownerCols(who)];
  if (k === 'pets') { const seen = new Set(), last = all.filter(v => !seen.has(v.patient_id) && seen.add(v.patient_id)); return show('ສັດທີ່ສັກວັກຊີນແລ້ວ', 'ໂຕ', last, cols, [['ສັດ'], ['ເຈົ້າຂອງ'], ['ສັກຫຼ້າສຸດ'], ['ວັກຊີນ'], ['', 'act']], v => [petCell(who(v)), ownerCell(who(v)), `<span class="nw">${esc(v.given_on)}</span>`, `<b>${esc(shotName(v))}</b>`, go(who(v))], 'primary', 'paw'); }
  show('ສັກວັກຊີນ ' + (k === 'today' ? 'ມື້ນີ້' : monthName(k)), 'ຄັ້ງ', all.filter(v => v.given_on.startsWith(k === 'today' ? db.today : k)), cols, [['ວັນທີສັກ'], ['ສັດ'], ['ເຈົ້າຂອງ'], ['ວັກຊີນ'], ['ຜູ້ສັກ'], ['', 'act']], v => [`<span class="nw">${esc(v.given_on)}</span>`, petCell(who(v)), ownerCell(who(v)), `<b>${esc(shotName(v))}</b>`, esc(v.vet_name || '-'), go(who(v))], 'success', 'syringe');
}
/* ກົດກ່ອງຕົວເລກ: ສະແດງລາຍການທີ່ປະກອບເປັນຕົວເລກນັ້ນ */
function viewKpi(id) {
  if (id.startsWith('vac:')) return viewVac(id.slice(4));
  if (MED_KPI[id]) {
    const [name, tone, ic] = MED_KPI[id], rows = dashMeds().filter(m => id === 'all' || level(m) === id).sort((a, b) => a.qty - b.qty || a.name.localeCompare(b.name));
    const only = [filters.dc, filters.dt].filter(Boolean).map(x => nm(db.options, x)).join(', ');
    return openForm(`${name}: ${rows.length} ລາຍການ`, (only ? `<p class="hint">ສະເພາະ: ${esc(only)}</p>` : '') + xls(name, rows, medCols()) + table([['ຊື່ຢາ'], ['ໝວດໝູ່'], ['ລາຄາ (ກີບ)', 'n'], ['ຈຳນວນ', 'n'], ['ສະຖານະ'], ['ວັນໝົດອາຍຸ'], ['', 'act']], rows.map(m => [`<span><b>${esc(medName(m))}</b><small>${esc(m.code)}</small></span>`, esc(nm(db.options, m.category_id)), money(m.price), `<b>${esc(m.qty)}</b>`, badge(TONE[level(m)], LEVEL[level(m)]), `<span class="nw">${esc(m.exp_date || '-')}</span>`, btn('open-same', m.id, 'ປັບຈຳນວນ', 'line')]), 'ບໍ່ມີຢາໃນກຸ່ມນີ້'), null, { size: 'xl', tone, icon: ic });
  }
  const { d, title, list: lines } = cashRange(), list = lines(id === 'net' ? '' : id);
  const [name, tone, ic] = { in: ['ລາຍຮັບ', 'success', 'arrow-trend-up'], out: ['ລາຍຈ່າຍ', 'danger', 'arrow-trend-down'], net: ['ຍອດເຫຼືອ', 'primary', 'wallet'] }[id];
  const line = (text, n) => `<p class="due ${n < 0 ? 'neg' : ''}">${text} <b>${money(n)} ກີບ</b></p>`;
  openForm(`${name} ${title}`, `${id !== 'out' && d.waiting.length ? `<p class="note">${d.waiting.length} ບັດຍັງບໍ່ໄດ້ອອກໃບບິນ, ຍັງບໍ່ນັບເປັນລາຍຮັບ.</p>` : ''}${list.length ? `<ul class="feed">${list.join('')}</ul>` : '<div class="none">ຍັງບໍ່ມີລາຍການ</div>'}${id === 'net' ? `<p class="hint end">ລາຍຮັບ ${money(d.in)} − ລາຍຈ່າຍ ${money(d.out)}</p>` : ''}${id === 'out' ? line('ລວມລາຍຈ່າຍ', -d.out) : line(id === 'in' ? 'ລວມລາຍຮັບ' : 'ຍອດເຫຼືອ', id === 'in' ? d.in : d.in - d.out)}`, null, { tone, icon: ic, size: 'md' });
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
    const count = (a, s) => bills.filter(b => b.animal_id === a.id && (!s || b.status_id === s.id)).length;
    const dot = (hue, ic) => `<i class="dot ${hue}">${icon(ic)}</i>`, hueOf = id => HUES[db.animals.findIndex(a => a.id === id) % HUES.length] || HUES[0];
    const feed = (rows, empty) => rows.length ? `<ul class="feed">${rows.join('')}</ul>` : `<div class="none">${empty}</div>`;
    return `<div class="dash"><div class="top"><div><h2>ສະຫຼຸບຂໍ້ມູນ ແລະ ສະຖິຕິ</h2><p class="hint">${esc(db.shop.name)} · ຂໍ້ມູນວັນທີ ${esc(db.today)}</p></div></div>` +
      lowAlert() + card(`<div class="cols3">${pickBox('da', 'ເລືອກຂໍ້ມູນ ປະເພດສັດ:', opts('animaltype'), '-- ທຸກປະເພດສັດ --')}${pickBox('dc', 'ເລືອກຂໍ້ມູນ ໝວດໝູ່ຢາ:', opts('category'), '-- ທຸກໝວດໝູ່ຢາ --')}${pickBox('dt', 'ເລືອກຂໍ້ມູນ ປະເພດຢາ:', opts('medtype'), '-- ທຸກປະເພດຢາ --')}</div>`, 'filters') +
      `<div class="kpi">${kpi.map((k, i) => `<div class="${k[2]}"><i>${icon(k[3])}</i><span>${k[0]}</span><b>${k[1]}</b><small>${i ? `${share(k[1], meds.length)}% ຂອງຢາທັງໝົດ` : `${cats.length} ໝວດໝູ່`}</small>${cover(k[4], k[0])}</div>`).join('')}</div>
      ${may('cash') ? cashToday() : ''}
      ${vacBoard(months)}
      <div class="cols75">${panel('ການປິ່ນປົວແຕ່ລະເດືອນ', `6 ເດືອນຫຼ້າສຸດ · ເດືອນນີ້ ${months[5].n} ຄັ້ງ`, (months.some(m => m.n) ? `<ul class="keys row">${st.map(s => key(s.color, s.name, months.reduce((n, m) => n + (m.by[s.id] || 0), 0))).join('')}</ul>` : '') + plot('chartVisits', months.map(m => [m.name, m.n])))}
      ${panel('ສະຖິຕິຜົນການປິ່ນປົວສັດ', 'ຈຳນວນຄັ້ງ ແຍກຕາມສະຖານະ', total ? `<div class="ring">${plot('chartTreatment', st.map(s => [s.name, s.n]))}<p><b>${total}</b>ຄັ້ງ</p></div><ul class="keys">${st.map(s => key(s.color, s.name, s.n, total)).join('')}</ul>` : '<div class="plot none">ຍັງບໍ່ມີຂໍ້ມູນ</div>')}</div>
      <div class="cols75">${panel('ສະຖານະຄັງຢາ (Stock Level)', 'ຈຳນວນລາຍການຢາ ແຍກຕາມໝວດໝູ່', `<ul class="keys row">${key(STOCK.g, 'ຢາຍັງພຽງພໍ', lv.g)}${key(STOCK.a, 'ຢາໃກ້ໝົດ', lv.a)}${key(STOCK.r, 'ຢາໝົດແລ້ວ', lv.r)}</ul>${plot('chartStock', cats.map(c => [c.name, c.all]), ` style="height:${Math.max(120, cats.length * 44 + 36)}px"`)}`)}
      ${panel('ນັດໝາຍຕໍ່ໄປ', 'ກວດຄືນ, ວັກຊີນ ແລະ ຖ່າຍພະຍາດ', feed(next.map(d => `<li>${dot(hueOf(d.p.animal_id), 'calendar-check')}<span>${esc(d.p.name || nm(db.animals, d.p.animal_id))}<small>${esc(d.what)}</small></span>${dueTag(d.date)}</li>`), 'ຍັງບໍ່ມີນັດໝາຍ'))}</div>
      <div class="cols75">${panel(`ຢາໝົດອາຍຸ ຫຼື ໃກ້ໝົດອາຍຸ (${SOON} ມື້)`, 'ຮຽງຕາມວັນໝົດອາຍຸ', xls('ຢາໃກ້ໝົດອາຍຸ', warn, medCols()) + table([['ID'], ['ຊື່ຢາ'], ['ຈຳນວນ', 'c'], ['ວັນໝົດອາຍຸ'], ['ເຫດຜົນ']], warn.map(m => [esc(m.code), `<b>${esc(m.name)}</b>`, esc(m.qty), `<span class="nw">${esc(m.exp_date)}</span>`, tag(...expiry(m))]), 'ບໍ່ມີຢາໝົດອາຍຸ ຫຼື ໃກ້ໝົດອາຍຸ'))}
      ${panel('ການປິ່ນປົວຫຼ້າສຸດ', '5 ຄັ້ງຫຼ້າສຸດ', feed(bills.slice(0, 5).map(b => `<li>${dot(hueOf(b.animal_id), 'paw')}<span>${esc(by(db.patients, b.patient_id)?.name || nm(db.animals, b.animal_id))}<small>${esc(visitTitle(b) || b.code)}</small></span><small class="nw">${when(b.visit_at)}</small></li>`), 'ຍັງບໍ່ມີການປິ່ນປົວ'))}</div>` +
      card(`<h3>ຕາຕະລາງສະຫຼຸບທາງສະຖິຕິການປິ່ນປົວສັດ</h3>${xls('ສະຖິຕິການປິ່ນປົວສັດ', used, [['ຊື່ສັດ', a => a.name], ['ສັດສ່ວນ (%)', a => share(count(a), bills.length)], ['ຈຳນວນທັງໝົດ', a => count(a)], ...st.map(s => [s.name, a => count(a, s)])])}${table([['ລຳດັບ', 'c'], ['ຊື່ສັດ'], ['ສັດສ່ວນ'], ['ຈຳນວນທັງໝົດ', 'c'], ...st.map(s => [s.name, 'c'])], used.map((a, i) => { const mine = bills.filter(b => b.animal_id === a.id); return [i + 1, `<b>${esc(a.name)}</b>`, `<span class="share ${hueOf(a.id)}"><i><u style="width:${share(mine.length, bills.length)}%"></u></i><b>${share(mine.length, bills.length)}%</b></span>`, `<b>${mine.length}</b>`, ...st.map(s => `<span class="stat"><i style="background:${s.color}"></i>${mine.filter(b => b.status_id === s.id).length}</span>`)]; }), 'ບໍ່ມີຂໍ້ມູນສະຖິຕິຕາມ Filter ທີ່ເລືອກ')}`) + '</div>';
  },
  bill() {
    const p = by(db.patients, openId); if (p) return patientPage(p);
    const now = dues().filter(d => daysTo(d.date) <= 0).length;
    return (sec === 'vac' ? top('ບັດສັກວັກຊີນ', 'edit-vaccination', 'ເພີ່ມບັດສັກວັກຊີນໃໝ່') : top('ປະຫວັດການປິ່ນປົວ & ຈ່າຍຢາ', 'edit-patient', 'ເພີ່ມບັດປິ່ນປົວໃໝ່')) + `<div class="segs">${SECTIONS.map(x => `<button type="button" data-act="sec" data-id="${x[0]}"${x[0] === sec ? ' aria-current="page"' : ''}>${icon(x[2])}${x[1]}${x[0] === 'due' && now ? ` <span class="badge danger">${now}</span>` : ''}${x[0] === 'forms' ? formBadge() : ''}</button>`).join('')}</div>` + SEC[sec]();
  },
  med() {
    const f = filters, rows = db.medicines.filter(m => (!f.mq || has(`${m.name} ${m.trade_name} ${m.lot_no} ${m.code}`, f.mq)) && eq(f.ms, level(m)) && eq(f.mc, m.category_id));
    return top('ຈັດການຂໍ້ມູນຢາ', 'edit-med', 'ເພີ່ມຢາໃໝ່', 'success') + (may('stock') ? '' : '<p class="note">ບັນຊີພະນັກງານນີ້ເພີ່ມຢາ ຫຼື ປັບຈຳນວນ Stock ບໍ່ໄດ້. ເຈົ້າຂອງຮ້ານເປີດສິດໃຫ້ໄດ້ທີ່ໜ້າ "ບັນຊີຮ້ານ".</p>') + lowAlert() + card(`<div class="cols3">${pick('ms', Object.entries(LEVEL).map(([id, name]) => ({ id, name })), '-- ທຸກສະຖານະ Stock --')}${pick('mc', opts('category'), '-- ທຸກໝວດໝູ່ --')}${search('mq', 'ຄົ້ນຫາຊື່ຢາ...')}</div>`) +
      card(xls('ຂໍ້ມູນຢາ', rows, medCols()) + table([['ID'], ['ຊື່ຢາ'], ['ໝວດໝູ່ / ປະເພດ'], ['ລາຄາ'], ['ຈຳນວນ'], ['ສະຖານະ'], ['ວັນຜະລິດ'], ['ວັນໝົດອາຍຸ'], ['ຈັດການ', 'act']], rows.map(m => [`<b>${esc(m.code)}</b>`,
        `<span class="withpic">${m.photo ? `<button type="button" class="pic" data-act="view-photo" data-id="${m.id}" aria-label="ເບິ່ງຮູບ ${esc(m.name)}"><img src="${esc(photoUrl(m.photo))}" alt="" loading="lazy"></button>` : `<i class="pic">${icon('pills')}</i>`}<span>${esc(medName(m))}${m.lot_no ? `<small>Lot ${esc(m.lot_no)}</small>` : ''}${m.active ? '' : tag('', 'ປິດໃຊ້ງານ')}${m.instruction ? '' : '<small>ຂໍ້ກຳກັບການໃຊ້: UNVERIFIED</small>'}</span></span>`, esc(`${nm(db.options, m.category_id)} (${nm(db.options, m.type_id)})`), `<span class="nw">${money(m.price)} ກີບ</span>`, `<b>${esc(m.qty)}</b>`, badge(TONE[level(m)], LEVEL[level(m)]),
        `<small class="nw">${esc(m.mfg_date || '-')}</small>`, `<span><small class="nw">${esc(m.exp_date || '-')}</small>${m.exp_date ? tag(...expiry(m)) : ''}</span>`, iconBtn('stock-log', m.id, 'clock-rotate-left', 'ປະຫວັດ Stock', 'info') + editDel('med', m.id)]), 'ບໍ່ພົບຢາ'), 'flush');
  },
  cash: () => cashPage(),
  animal() {
    const f = filters, rows = db.animals.filter(a => (!f.aq || has(a.name, f.aq)) && eq(f.at, a.type_id));
    return top('ຈັດການຂໍ້ມູນສັດ', 'edit-animal', 'ເພີ່ມຂໍ້ມູນສັດໃໝ່', 'warning') + card(`<div class="cols2">${pick('at', opts('animaltype'), '-- ທຸກປະເພດສັດ --')}${search('aq', 'ຄົ້ນຫາຊື່ສັດ...')}</div>`) +
      card(xls('ຂໍ້ມູນສັດ', rows, [...codeCols('ຊື່ສັດ / ສາຍພັນ'), ['ປະເພດສັດ', a => nm(db.options, a.type_id)]]) + table([['ID'], ['ຊື່ສັດ / ສາຍພັນ'], ['ປະເພດສັດ'], ['ຈັດການ', 'act']], rows.map(a => [`<b>${esc(a.code)}</b>`, esc(a.name), badge('secondary', nm(db.options, a.type_id)), editDel('animal', a.id)]), 'ບໍ່ພົບສັດ'), 'flush');
  },
  dist() {
    const f = filters, code = d => by(db.provinces, d.province_id)?.code ?? '-';
    const provs = db.provinces.filter(p => !f.pq || has(p.name, f.pq)), dists = db.districts.filter(d => !f.dq || has(d.name + ' ' + code(d), f.dq));
    return `<h2 class="sr">ຈັດການແຂວງ/ເມືອງ</h2><div class="cols57">${card(cardTop('ຂໍ້ມູນແຂວງ', 'edit-prov', 'ເພີ່ມແຂວງ') + search('pq', 'ຄົ້ນຫາແຂວງ...') + xls('ແຂວງ', provs, codeCols('ຊື່ແຂວງ')) +
      table([['ID'], ['ຊື່ແຂວງ'], ['ຈັດການ', 'act']], provs.map(p => [`<b>${esc(p.code)}</b>`, esc(p.name), editDel('prov', p.id)]), 'ບໍ່ພົບແຂວງ'))}${card(cardTop('ຂໍ້ມູນເມືອງ', 'edit-dist', 'ເພີ່ມເມືອງ') + search('dq', 'ຄົ້ນຫາເມືອງ...') + xls('ເມືອງ', dists, [...codeCols('ຊື່ເມືອງ'), ['ລະຫັດແຂວງ', code], ['ແຂວງ', d => nm(db.provinces, d.province_id)]]) +
      table([['ID'], ['ຊື່ເມືອງ'], ['ລະຫັດແຂວງ'], ['ຈັດການ', 'act']], dists.map(d => [`<b>${esc(d.code)}</b>`, esc(d.name), `<span title="${esc(nm(db.provinces, d.province_id))}">${esc(code(d))}</span>`, editDel('dist', d.id)]), 'ບໍ່ພົບເມືອງ'))}</div>`;
  },
  option() {
    const box = k => { const q = filters['s_' + k[0]], rows = opts(k[0]).filter(o => !q || has(o.name, q)); return card(cardTop(k[1], 'edit-option', 'ເພີ່ມ', k[0]) + search('s_' + k[0], 'ຄົ້ນຫາ...') + xls(k[1], rows, codeCols(k[2])) + table([['ID'], [k[2]], ['ຈັດການ', 'act']], rows.map(o => [`<b>${esc(o.code)}</b>`, esc(o.name), editDel('option', o.id, k[0])]), 'ບໍ່ພົບຂໍ້ມູນ')); };
    return top('ຈັດການໝວດໝູ່ຢາ, ປະເພດຢາ, ປະເພດສັດ, ສະຖານະຢາໃນ Stock ແລະ ສະຖານະການປິ່ນປົວສັດ') + `<div class="cols3">${KINDS.slice(0, 3).map(box).join('')}</div><div class="cols2">${box(KINDS[3])}${card(`<div class="top"><h3 class="blue">ສະຖານະ Stock ຢາ</h3><span class="lock">${icon('lock')}ລະບົບຕັ້ງໃຫ້ເອງ</span></div>` +
      table([['ID'], ['ຊື່ສະຖານະ'], ['ເງື່ອນໄຂ']], [['SS-001', 'g', `ຈຳນວນຫຼາຍກວ່າ ${LOW}`], ['SS-002', 'a', `ຈຳນວນ ${LOW} ລົງມາ`], ['SS-003', 'r', 'ຈຳນວນ 0']].map(r => [`<b>${r[0]}</b>`, badge(TONE[r[1]], LEVEL[r[1]]), r[2]])))}</div>`;
  },
  data: () => top('ຖານຂໍ້ມູນ') + '<p>ດາວໂຫຼດແຕ່ລະຕາຕະລາງເປັນ Excel ເພື່ອເກັບສຳຮອງ.</p>' + card(table([['ຕາຕະລາງ'], ['ຈຳນວນແຖວ', 'n'], ['', 'act']], TABLES.map(t => [`<b>${t[1]}</b>`, db[t[0]].length, rawXls(t)])), 'flush') +
    card('<h3>ປະຫວັດສະຕັອກຫຼ້າສຸດ</h3>' + xls('ປະຫວັດສະຕັອກ', () => allRows(() => sb.from('stock_movements').select('*')), moveCols) + table([['ເວລາ'], ['ຢາ'], ['ເຂົ້າ / ອອກ', 'n'], ['ລາຍລະອຽດ'], ['ບັນຊີ']], db.movements.slice(0, 50).map(m => [when(m.created_at, true), `<b>${esc(nm(db.medicines, m.medicine_id))}</b>`, (m.qty > 0 ? '+' : '') + esc(m.qty), moveText(m), esc(m.actor_name || '-')]))),
  log: () => logPage(),
  shops: () => shopsPage(),
  site: () => top('ຊື່ເວັບ ແລະ ເບີໂທ') + `<form data-form="site" class="card grid">${field('name', 'ຊື່ເວັບໄຊ', info.name, 'required maxlength="120"', 'full')}${field('phone', 'ເບີໂທ (ສະແດງຢູ່ລຸ່ມສຸດຂອງເວັບ)', info.phone, 'type="tel"', 'full')}<div class="full">${err}<button class="main">ບັນທຶກ</button></div></form>`
};

/* ========== ປະຫວັດການແກ້ໄຂ ========== */
const moveText = m => `<span>${esc(m.reason)}${m.note ? `<small>${esc(m.note)}</small>` : ''}</span>`;
async function stockLog(id) {
  const m = by(db.medicines, id), rows = await run(sb.from('stock_movements').select('*').eq('medicine_id', id).order('id', { ascending: false }).limit(200));
  openForm('ປະຫວັດ Stock: ' + medName(m), `<p class="hint">ຍັງເຫຼືອ ${esc(m.qty)}. ສະແດງ 200 ຄັ້ງຫຼ້າສຸດ. ລາຍການກ່ອນມີບັນຊີພະນັກງານ ບໍ່ມີຊື່ຜູ້ເຮັດ.</p>` + (rows.length ? xls(`ປະຫວັດ Stock ${m.name}`, () => allRows(() => sb.from('stock_movements').select('*').eq('medicine_id', id)), moveCols) : '') + table([['ເວລາ'], ['ເຂົ້າ / ອອກ', 'n'], ['ບັນຊີ'], ['ລາຍລະອຽດ']], rows.map(x => [`<span class="nw">${when(x.created_at, true)}</span>`, `<b class="nw ${x.qty > 0 ? 'plus' : 'minus'}">${x.qty > 0 ? '+' : ''}${esc(x.qty)}</b>`, `<b>${esc(x.actor_name || '-')}</b>`, moveText(x)]), 'ຍັງບໍ່ມີການເຄື່ອນໄຫວ'), null, { size: 'lg', tone: 'info', icon: 'clock-rotate-left' });
}
const LOG_TABLES = { medicines: 'ຢາ', bills: 'ບັດປິ່ນປົວ', patients: 'ຂໍ້ມູນສັດປ່ວຍ', owners: 'ເຈົ້າຂອງສັດ', preventions: 'ວັກຊີນ / ຖ່າຍພະຍາດ', cash_entries: 'ລາຍຮັບ-ລາຍຈ່າຍ', animals: 'ຊະນິດສັດ', options: 'ຕົວເລືອກ', provinces: 'ແຂວງ', districts: 'ເມືອງ', shops: 'ຂໍ້ມູນຮ້ານ', shop_staff: 'ບັນຊີພະນັກງານ', intakes: 'ແບບຟອມຈາກລູກຄ້າ' };
const LOG_ACTS = { add: ['success', 'ເພີ່ມ'], edit: ['warning', 'ແກ້ໄຂ'], delete: ['danger', 'ລົບ'], stock: ['info', 'ປັບ Stock'] };
const COLS = { code: 'ລະຫັດ', name: 'ຊື່', trade_name: 'ຊື່ການຄ້າ', strength: 'ຄວາມແຮງ', category_id: 'ໝວດໝູ່', type_id: 'ປະເພດ', price: 'ລາຄາ', qty: 'ຈຳນວນ', instruction: 'ຂໍ້ກຳກັບການໃຊ້', lot_no: 'Lot', mfg_date: 'ວັນຜະລິດ', exp_date: 'ວັນໝົດອາຍຸ', active: 'ໃຊ້ງານຢູ່', photo: 'ຮູບ',
  visit_at: 'ວັນທີກວດ', status_id: 'ສະຖານະ', symptoms: 'ອາການ', photos: 'ຮູບ', duration: 'ເປັນມາແລ້ວ', current_meds: 'ຢາທີ່ກຳລັງໃຊ້', weight: 'ນ້ຳໜັກ (kg)', temp: 'ອຸນຫະພູມ (°C)', pulse: 'ຊີບພະຈອນ', resp: 'ການຫາຍໃຈ', exam: 'ຜົນກວດຮ່າງກາຍ', lab: 'ຜົນຫ້ອງທົດລອງ', diagnosis: 'ການວິນິດໄສ', treatment: 'ວິທີປິ່ນປົວ', result: 'ຜົນການປິ່ນປົວ', vet_name: 'ສັດຕະວະແພດ / ຜູ້ໃຫ້', prescriber: 'ຜູ້ສັ່ງຢາ', dispenser: 'ຜູ້ຈ່າຍຢາ', next_visit: 'ນັດຄັ້ງຕໍ່ໄປ', drug_response: 'ຜົນຕອບສະໜອງຕໍ່ຢາ', side_effects: 'ອາການຂ້າງຄຽງ', home_care: 'ການດູແລຢູ່ເຮືອນ', receipt: 'ໃບບິນ', rx: 'ຢາທີ່ຈ່າຍ',
  owner_name: 'ເຈົ້າຂອງ', owner_id: 'ເຈົ້າຂອງ', patient_id: 'ສັດ', animal_id: 'ຊະນິດສັດ', phone: 'ເບີໂທ', address: 'ທີ່ຢູ່', village: 'ບ້ານ', district_id: 'ເມືອງ', province_id: 'ແຂວງ', breed: 'ສາຍພັນ', sex: 'ເພດ', neutered: 'ການຕອນ', birth_date: 'ວັນເກີດ', birth_estimated: 'ອາຍຸໂດຍປະມານ', color: 'ສີ', microchip: 'Microchip', history: 'ປະຫວັດພະຍາດ', allergies: 'ການແພ້ຢາ', kind: 'ປະເພດລາຍການ', given_on: 'ວັນທີໃຫ້', next_on: 'ຄັ້ງຕໍ່ໄປ', day: 'ວັນທີ', amount: 'ຈຳນວນເງິນ', note: 'ໝາຍເຫດ', joined_at: 'ລົງທະບຽນເມື່ອ', intake_code: 'ລະຫັດລິ້ງແບບຟອມ', status: 'ແບບຟອມ', ...Object.fromEntries(PERMS.map(([k, name]) => ['p_' + k, 'ສິດ: ' + name])) };
const LOG_KINDS = { new: 'ລໍກວດ', done: 'ບັນທຶກແລ້ວ', in: 'ລາຍຮັບ', out: 'ລາຍຈ່າຍ', ...PREVENT, ...Object.fromEntries(KINDS.map(k => [k[0], k[1]])) };
function logValue(col, v) {
  if (v === null || v === undefined || v === '') return '(ຫວ່າງ)';
  if (typeof v === 'boolean') return v ? 'ເປີດ' : 'ປິດ';
  if (col === 'photo') return 'ມີຮູບ';
  if (col === 'photos') return v.length + ' ຮູບ';
  if (col === 'receipt') return [...(v.fees || []).map(f => `${f.name} ${money(f.amount)}`), ...(v.prices || []).map(p => `${nm(db.medicines, p.medicine_id)} ${money(p.price)}/ໜ່ວຍ`), v.discount ? `ສ່ວນຫຼຸດ ${money(v.discount)}` : ''].filter(Boolean).join('\n');
  if (['price', 'amount'].includes(col)) return money(v) + ' ກີບ';
  if (['visit_at', 'joined_at'].includes(col)) return when(v, true);
  return { kind: LOG_KINDS, status: LOG_KINDS, sex: SEX, neutered: NEUTER }[col]?.[v] ?? String(v);
}
function logDetail(l) {
  const keys = Object.keys(COLS).filter(k => k in l.changes), val = (k, i) => esc(logValue(k, l.changes[k][i]));
  const lines = keys.map(k => `<li><b>${COLS[k]}:</b> ${l.action === 'add' ? val(k, 1) : l.action === 'delete' ? val(k, 0) : `<del>${val(k, 0)}</del> <span aria-label="ປ່ຽນເປັນ">→</span> <ins>${val(k, 1)}</ins>`}</li>`).join('');
  const list = lines && `<ul class="diff">${lines}</ul>`;
  return (l.note ? `<p class="lognote">${esc(l.note)}</p>` : '') + (['add', 'delete'].includes(l.action) && keys.length > 3 ? `<details><summary>ເບິ່ງຂໍ້ມູນ ${keys.length} ຊ່ອງ</summary>${list}</details>` : list);
}
const LOG_PAGE = 50;
function logQuery() {
  const f = filters; let q = sb.from('activity_log').select('*');
  if (f.lw) q = q.eq('actor_name', f.lw);
  if (f.lt) q = q.eq('table_name', f.lt);
  if (f.ld) q = q.gte('at', f.ld + 'T00:00:00+07:00').lte('at', f.ld + 'T23:59:59.999+07:00');
  return q;
}
const LOG_ROLES = { owner: 'ເຈົ້າຂອງ', staff: 'ພະນັກງານ', system: 'ອັດຕະໂນມັດ' };
const logText = l => [l.note, ...Object.keys(COLS).filter(k => k in l.changes).map(k => { const v = i => logValue(k, l.changes[k][i]); return `${COLS[k]}: ${l.action === 'add' ? v(1) : l.action === 'delete' ? v(0) : `${v(0)} → ${v(1)}`}`; })].filter(Boolean).join('\n');
const logCols = [['ເວລາ', l => when(l.at, true)], ['ບັນຊີ', l => l.actor_name], ['ໜ້າທີ່', l => LOG_ROLES[l.actor_role]], ['ເຮັດຫຍັງ', l => LOG_ACTS[l.action][1]], ['ຂໍ້ມູນ', l => LOG_TABLES[l.table_name] || l.table_name], ['ລາຍການ', l => l.label], ['ລາຍລະອຽດ', logText]];
async function loadLogs(more) {
  const f = filters, was = more ? logs : [];
  let q = logQuery().order('id', { ascending: false }).limit(LOG_PAGE + 1);
  if (was.length) q = q.lt('id', was.at(-1).id);
  const key = JSON.stringify([f.lw, f.lt, f.ld]), rows = await run(q);
  if (key !== JSON.stringify([f.lw, f.lt, f.ld])) return; // ປ່ຽນຕົວກອງໃນລະຫວ່າງໂຫຼດ
  logMore = rows.length > LOG_PAGE; logs = [...was, ...rows.slice(0, LOG_PAGE)];
  if ($('logs')) { $('logs').innerHTML = logRows(); }
}
const logRows = () => !logs ? '<div class="none">ກຳລັງໂຫຼດ...</div>' : (logs.length ? xls('ປະຫວັດການແກ້ໄຂ', () => allRows(logQuery), logCols, filters.ld ? { days: [filters.ld, filters.ld] } : {}) : '') + table([['ເວລາ'], ['ບັນຊີ'], ['ເຮັດຫຍັງ'], ['ລາຍລະອຽດ']], logs.map(l => [`<span class="nw">${when(l.at, true)}</span>`, `<span><b>${esc(l.actor_name)}</b><small>${LOG_ROLES[l.actor_role]}</small></span>`,
  `<span>${badge(...LOG_ACTS[l.action])}<small>${esc(LOG_TABLES[l.table_name] || l.table_name)}</small><b>${esc(l.label)}</b></span>`, `<div class="logbox">${logDetail(l) || '-'}</div>`]), 'ຍັງບໍ່ມີປະຫວັດ') + (logMore ? `<p class="more">${btn('more-logs', '', 'ເບິ່ງເພີ່ມ', 'line')}</p>` : '');
function logPage() {
  if (!logs) loadLogs().catch(x => toast(x.message));
  const names = ['ເຈົ້າຂອງຮ້ານ', ...db.staff.map(s => s.name), 'ລະບົບ'].map(n => ({ id: n, name: n }));
  return top('ປະຫວັດການແກ້ໄຂ') + `<p class="hint gapb">${isOwner() ? 'ທຸກການເພີ່ມ, ແກ້ໄຂ ແລະ ລົບ ພ້ອມຊື່ບັນຊີທີ່ເຮັດ. ບໍ່ມີໃຜແກ້ ຫຼື ລົບປະຫວັດນີ້ໄດ້.' : 'ສິ່ງທີ່ບັນຊີຂອງທ່ານໄດ້ເຮັດ. ເຈົ້າຂອງຮ້ານກໍ່ເຫັນລາຍການນີ້.'}</p>` +
    card(`<div class="cols3">${isOwner() ? pick('lw', names, '-- ທຸກບັນຊີ --') : ''}${pick('lt', Object.entries(LOG_TABLES).map(([id, name]) => ({ id, name })), '-- ທຸກຂໍ້ມູນ --')}<input type="date" data-f="ld" value="${esc(filters.ld)}" max="${esc(db.today)}" aria-label="ວັນທີ"></div>`) + `<div id="logs" class="card flush">${logRows()}</div>`;
}

/* ========== ຟອມ ========== */
function openForm(title, body, save, o = {}) {
  const d = $('dlg'), tone = o.tone || 'primary'; d.className = o.size || '';
  d.innerHTML = `<form><div class="mhead ${tone}"><h2>${o.icon ? icon(o.icon) : ''}${esc(title)}</h2><button type="button" data-act="close" class="x" aria-label="ປິດ">${icon('xmark')}</button></div><div class="mbody">${body}${err}</div>
    <div class="mfoot">${btn('close', '', save ? 'ຍົກເລີກ' : 'ອັດ', 'secondary')}${save ? `<button class="main ${tone}">${o.ok || 'ບັນທຶກ'}</button>` : ''}</div></form>`;
  gate(d); fillShots(d); onSave = save; if (!d.open) d.showModal();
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
const medChoices = () => db.medicines.filter(m => m.id in billOld || m.active).map(m => {
  const left = stockFor(m.id), why = m.id in billOld ? '' : expiry(m)[2] === 'expired' ? 'ໝົດອາຍຸ' : m.qty <= 0 ? 'Stock ໝົດ' : '', name = medName(m);
  return { id: m.id, why, name, text: `${name} [${why || 'ເຫຼືອ: ' + left}]` };
}).sort((a, b) => !!a.why - !!b.why);
/* ຊ່ອງເລືອກຢາ: ພິມຕົວອັກສອນ ແລ້ວສະແດງສະເພາະຢາທີ່ຂຶ້ນຕົ້ນດ້ວຍຕົວນັ້ນ. ລະຫັດຢາທີ່ເລືອກແລ້ວຢູ່ໃນຊ່ອງເຊື່ອງ medicine_id. */
let medKey = 0;
const medId = box => box.closest('.rx').querySelector('[name=medicine_id]');
const medText = box => medChoices().find(m => String(m.id) === medId(box).value)?.text || '';
function showMeds(box, open) {
  const list = box.nextElementSibling, q = box.value === medText(box) ? '' : box.value.trim().toLowerCase(), was = list.hidden;
  if (open) list.innerHTML = medChoices().filter(m => m.name.toLowerCase().startsWith(q)).map(m => `<li role="option" id="${list.id}-${esc(m.id)}" data-med="${esc(m.id)}" aria-selected="false"${m.why ? ' aria-disabled="true"' : ''}>${esc(m.text)}</li>`).join('') || `<li class="hint">ບໍ່ມີຢາທີ່ຂຶ້ນຕົ້ນດ້ວຍ "${esc(box.value.trim())}"</li>`;
  list.hidden = !open; box.setAttribute('aria-expanded', open); box.removeAttribute('aria-activedescendant');
  if (open) { list.scrollTop = 0; if (was) list.scrollIntoView({ block: 'nearest' }); }
}
function setMed(box, id) {
  const el = medId(box), changed = el.value !== String(id); el.value = id; box.value = medText(box); showMeds(box, false);
  if (changed) el.dispatchEvent(new Event('change', { bubbles: true }));
}
/* ອອກຈາກຊ່ອງໂດຍບໍ່ໄດ້ເລືອກ: ຖ້າພິມຊື່ຄົບຖືວ່າເລືອກ, ບໍ່ດັ່ງນັ້ນກັບໄປເປັນຢາທີ່ເລືອກໄວ້. ຊື່ທີ່ເຫັນ ກັບ ຢາທີ່ຈະຕັດ Stock ຈຶ່ງກົງກັນສະເໝີ. */
function leaveMed(box) {
  const q = box.value.trim().toLowerCase(), m = medChoices().find(x => !x.why && x.name.toLowerCase() === q);
  setMed(box, m ? m.id : medId(box).value);
}
function medRow(i) {
  const list = medChoices(), key = 'meds' + ++medKey;
  if (!list.some(m => !m.why)) return `<p class="note">${list.length ? `ຢາທັງ ${list.length} ລາຍການມີ Stock ເປັນ 0 ຫຼື ໝົດອາຍຸ, ຈຶ່ງຈ່າຍບໍ່ໄດ້` : 'ຍັງບໍ່ມີຢາໃນ Stock'}. ໃຫ້ໃສ່ຈຳນວນໃນເມນູ "ຈັດການຂໍ້ມູນຢາ" ກ່ອນ.</p>`;
  const input = (name, val, attr) => `<input name="${name}" value="${esc(val)}" ${attr}>`, cell = (label, html, cls = '') => `<label class="${cls}">${label}${html}</label>`;
  return `<fieldset class="rx"><legend class="sr">ລາຍການຢາ</legend>${cell('ຢາ', `<span class="combo"><input class="medbox" value="${esc(list.find(m => m.id === i?.medicine_id)?.text)}" placeholder="ພິມຊື່ຢາ ຫຼື ເລືອກຈາກ Stock" aria-label="ຢາ" role="combobox" aria-expanded="false" aria-controls="${key}" aria-autocomplete="list" autocomplete="off" autocapitalize="off" spellcheck="false" required><ul id="${key}" role="listbox" aria-label="ຢາໃນ Stock" hidden></ul></span><input type="hidden" name="medicine_id" value="${esc(i?.medicine_id)}">`, 'wide')}${iconBtn('rm-row', '', 'xmark', 'ລົບລາຍການຢາ', 'solid')}<div class="label full">${adviceOf(by(db.medicines, i?.medicine_id))}</div>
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
let intake = null; // ແບບຟອມຂອງລູກຄ້າ ທີ່ກຳລັງໃຊ້ໃນຟອມທີ່ເປີດຢູ່
const ownerLabel = o => `${o.name} · ${o.phone || o.code}`;
/* ເຈົ້າຂອງເກົ່າ: ສະແດງສັດທີ່ມີປະຫວັດແລ້ວ ເພື່ອບໍ່ໃຫ້ສ້າງສັດໂຕດຽວກັນຊ້ຳ */
function showOwner(form) {
  const o = by(db.owners, form.elements.owner_id.value), box = form.querySelector('.oldowner'), pets = o ? db.patients.filter(p => p.owner_id === o.id) : [];
  box.hidden = !o;
  box.innerHTML = o ? `<p class="note ok">ເຈົ້າຂອງເກົ່າ ${esc(o.code)}. ${pets.length ? 'ຖ້າສັດໂຕນີ້ເຄີຍມາແລ້ວ ໃຫ້ກົດຊື່ມັນ: ' + pets.map(p => intake ? btn('use-form', intake.id, esc(p.name), 'line', p.id) : btn(form.elements.given_on ? 'edit-vaccination' : 'edit-bill', '', esc(p.name), 'line', p.id)).join(' ') : ''} ${btn('new-owner', '', 'ບໍ່ແມ່ນຄົນນີ້', 'line')}</p>` : '';
}
function animalBlock(p, more = '') {
  /* ບັດໃໝ່: ໃຊ້ປະເພດ ຫຼື ຊະນິດສັດທີ່ເລືອກໄວ້ໃນໜ້າກ່ອນ */
  const want = p.id || p.form ? '' : filters.bk, kind = db.animals.find(a => a.name === want), type = kind ? null : opts('animaltype').find(t => t.name === want);
  const fresh = !db.animals.length || !!p.new_species || (!!type && !db.animals.some(a => a.type_id === type.id)), n = p.birth_estimated ? months(p.birth_date) : null;
  const choice = (name, label, map, val) => `<label>${label}<select name="${name}">${optionsOf(Object.entries(map).map(([k, v]) => ({ id: k, name: v })), val, 'ບໍ່ຮູ້')}</select></label>`;
  return block(2, 'ຂໍ້ມູນປະຈຳຕົວສັດ', `${field('name', 'ຊື່ສັດ', p.name, 'required maxlength="120" placeholder="ຊື່ ຫຼື ເລກໝາຍຫູ"')}<label>ຊະນິດສັດ<select name="animal_id" required>${optionsOf(type && !fresh ? db.animals.filter(a => a.type_id === type.id) : db.animals, p.animal_id ?? kind?.id, '-- ເລືອກຊະນິດ --')}<option value="new"${fresh ? ' selected' : ''}>+ ເພີ່ມຊະນິດໃໝ່</option></select></label>${field('breed', 'ສາຍພັນ', p.breed, 'maxlength="120"')}
    <div class="full grid newkind"${fresh ? '' : ' hidden'}><label>ຊື່ຊະນິດໃໝ່<input name="new_species" value="${esc(p.new_species)}" maxlength="120" placeholder="ເຊັ່ນ ໝາ, ແມວ, ງົວ"${fresh ? ' required' : ' disabled'}></label><label>ປະເພດສັດ<select name="type_id"${fresh ? ' required' : ' disabled'}>${optionsOf(opts('animaltype'), type?.id, '-- ເລືອກປະເພດສັດ --')}</select></label></div>
    ${choice('sex', 'ເພດ', SEX, p.sex)}${choice('neutered', 'ການຕອນ', NEUTER, p.neutered)}${field('color', 'ສີ', p.color, 'maxlength="120"')}${field('birth_date', 'ວັນເກີດ (ຖ້າຮູ້)', p.birth_estimated ? '' : p.birth_date, `type="date" max="${when(Date.now())}"`)}<div class="pair"><label>ຫຼື ອາຍຸ (ປີ)<input name="age_y" type="number" min="0" max="150" value="${n === null ? '' : Math.floor(n / 12)}"></label><label>ເດືອນ<input name="age_m" type="number" min="0" max="11" value="${n === null ? '' : n % 12}"></label></div>${field('microchip', 'ເລກ Microchip (ຖ້າມີ)', p.microchip, 'maxlength="40" autocomplete="off"')}${more}`);
}
const birthOf = (y, m) => { const [Y, M, D] = when(Date.now()).split('-').map(Number); return new Date(Date.UTC(Y, M - 1 - (Number(y || 0) * 12 + Number(m || 0)), Math.min(D, 28))).toISOString().slice(0, 10); };
function readPatient(v, p) {
  let birth = v.birth_date, est = false;
  if (!birth && (v.age_y || v.age_m)) {
    est = true; const total = Number(v.age_y || 0) * 12 + Number(v.age_m || 0);
    if (p.birth_estimated && months(p.birth_date) === total) birth = p.birth_date; // ບໍ່ໄດ້ແກ້ອາຍຸ, ຮັກສາວັນເກົ່າໄວ້
    else birth = birthOf(v.age_y, v.age_m);
  }
  return { ...Object.fromEntries(['owner_id', 'owner_name', 'phone', 'village', 'district_id', 'name', 'breed', 'new_species', 'type_id', 'sex', 'neutered', 'color', 'microchip', 'history', 'allergies'].map(k => [k, v[k] ?? ''])),
    id: p.id ?? '', animal_id: v.animal_id === 'new' ? '' : v.animal_id, birth_date: birth, birth_estimated: est };
}
const healthFields = p => area('allergies', 'ການແພ້ຢາ (ຖ້າຖາມແລ້ວບໍ່ແພ້ ໃຫ້ພິມ "ບໍ່ມີ")', p.allergies, 'rows="1" maxlength="1000"') + area('history', 'ປະຫວັດພະຍາດເກົ່າ', p.history, 'rows="2" maxlength="4000"');
/* ກວດຄັ້ງໃໝ່: ຢາທີ່ຈ່າຍຄັ້ງຫຼ້າສຸດ, ຢາຄັ້ງກ່ອນໜ້າທີ່ຍັງບໍ່ຮອດວັນຢຸດ ແລະ ລາຍການທີ່ພິມໄວ້ໃນຄັ້ງກ່ອນ */
function medsBefore(p) {
  const vs = visitsOf(p), given = b => db.items.filter(i => i.bill_id === b.id), last = vs.find(b => given(b).length), seen = new Set(), names = [], lines = [];
  vs.forEach(b => {
    const now = given(b).filter(i => !seen.has(i.medicine_id) && (b === last || i.end_date >= db.today));
    now.forEach(i => {
      const name = medName(by(db.medicines, i.medicine_id)) + ':', days = i.end_date ? `${i.start_date || '?'} ຫາ ${i.end_date}` : i.start_date && 'ເລີ່ມ ' + i.start_date;
      seen.add(i.medicine_id); names.push(name); lines.push(`${name} ${[i.dose, i.route, i.times, days].filter(Boolean).join(' · ')}`);
    });
  });
  const typed = (vs[0]?.current_meds || '').split('\n').map(x => x.trim()).filter(x => x && !names.some(n => x.startsWith(n)) && !(x.match(/ ຫາ (\d{4}-\d\d-\d\d)$/)?.[1] < db.today));
  const all = [...new Set([...lines, ...typed])]; while (all.join('\n').length > 2000) all.pop();
  return { text: all.join('\n'), rows: all.length || 1, hint: !vs.length ? '' : !all.length ? 'ປະຫວັດຂອງສັດໂຕນີ້ຍັງບໍ່ມີຢາທີ່ຈ່າຍ. ພິມໃສ່ເອງໄດ້.' : `ດຶງມາຈາກປະຫວັດ${last ? ` (ຈ່າຍຢາຫຼ້າສຸດ ${when(last.visit_at)})` : ''}. ພິມເພີ່ມໄດ້, ຢາທີ່ເຊົາໃຊ້ແລ້ວໃຫ້ລຶບອອກ.` };
}
function visitBlocks(b, p, before, n, items = []) {
  const num = (name, label, attr, hint) => field(name, label, b[name], `type="number" ${attr}${hint ? ` placeholder="ຄັ້ງກ່ອນ ${esc(hint)}"` : ''}`), text = (name, label, rows = 2, attr = '') => area(name, label, b[name], `rows="${rows}" maxlength="2000" ${attr}`);
  const meds = !b.id && !b.form && p.id ? medsBefore(p) : { text: b.current_meds, rows: b.current_meds?.split('\n').length || 1, hint: '' };
  const past = visitsOf(p).find(x => x.photos?.length && x.id !== b.id && (!b.id || x.visit_at < b.visit_at));
  const usual = opts('status').find(o => o.name === 'ຍັງຢູ່ໃນການຮັກສາ')?.id;
  return block(n, 'ປະຫວັດການປິ່ນປົວ: ອາການ', `${field('visit_at', 'ວັນທີ ແລະ ເວລາກວດ', when(b.visit_at || Date.now(), true).replace(' ', 'T'), 'type="datetime-local" required')}${field('duration', 'ເປັນມາແລ້ວດົນປານໃດ', b.duration, 'maxlength="200" placeholder="ເຊັ່ນ 3 ມື້"')}${field('vet_name', 'ສັດຕະວະແພດຜູ້ຮັບຜິດຊອບ', b.vet_name, 'required maxlength="200" list="people"')}${text('symptoms', 'ອາການທີ່ເຈົ້າຂອງແຈ້ງ', 2, 'required')}${shotField(b)}${past ? `<div class="full shots"><b>ຮູບຄັ້ງກ່ອນ</b> <span class="hint">(${when(past.visit_at)}, ກົດຮູບເພື່ອທຽບ)</span>${shotList(past.photos)}</div>` : ''}${healthFields(p)}${area('current_meds', 'ຢາທີ່ກຳລັງໃຊ້ຢູ່', meds.text, `rows="${meds.rows}" maxlength="2000"${meds.hint ? ' aria-describedby="medshint"' : ''}`)}${meds.hint ? `<p class="hint full" id="medshint">${meds.hint}</p>` : ''}`) +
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
/* ຈຳນວນປ່ຽນເມື່ອໃດ ຕ້ອງຂຽນລາຍລະອຽດສະເໝີ */
function showNote(form) {
  const box = form.querySelector('.stocknote'), f = form.elements, d = Math.round((Number(f.qty.value) - Number(box.dataset.was)) * 1000) / 1000;
  box.hidden = !d; f.note.required = !!d; f.note.disabled = !d;
  box.querySelector('b').textContent = d > 0 ? `ເພີ່ມເຂົ້າ ${d}` : `ຫຼຸດອອກ ${-d}`;
}
function showSame(name) {
  const box = $('same'), m = sameName(name, box.dataset.self);
  box.innerHTML = m ? `<div class="note samemed">${m.photo ? `<span class="pic"><img src="${esc(photoUrl(m.photo))}" alt=""></span>` : ''}<div><b>ມີຢານີ້ຢູ່ໃນຮ້ານແລ້ວ</b><p>${esc(m.code)} ${esc(medName(m))} · ຍັງເຫຼືອ ${esc(m.qty)}${m.active ? '' : ' · ປິດໃຊ້ງານຢູ່'}</p><p>ຊື່ດຽວກັນຖືວ່າເປັນຢາຊະນິດດຽວກັນ, ເພີ່ມຊ້ຳບໍ່ໄດ້. ຖ້າຄວາມແຮງຕ່າງກັນ ໃຫ້ຂຽນຄວາມແຮງໃສ່ໃນຊື່ນຳ.</p>${btn('open-same', m.id, 'ເປີດຢານີ້ເພື່ອປັບຈຳນວນ')}</div></div>` : '';
}
/* ຊ່ອງຂອງບັນທຶກວັກຊີນ/ຖ່າຍພະຍາດ. kind = ລະບຸປະເພດໄວ້ແລ້ວ, ບໍ່ຕ້ອງຖາມ. ຊື່ຊ່ອງແມ່ນ prev_name ເພື່ອບໍ່ໃຫ້ຊ້ຳກັບຊື່ສັດ. */
const prevFields = (v, kind) => `${kind ? '' : select('kind', 'ປະເພດ', optionsOf(Object.entries(PREVENT).map(([k, name]) => ({ id: k, name })), v.kind, '-- ເລືອກ --'))}${field('prev_name', kind ? 'ຊື່ວັກຊີນ' : 'ຊື່ວັກຊີນ ຫຼື ຢາຖ່າຍພະຍາດ', v.name, 'required maxlength="200" list="prevs" autocomplete="off"')}${field('given_on', kind ? 'ວັນທີສັກ' : 'ວັນທີໃຫ້', v.given_on, `type="date" required max="${when(Date.now())}"`)}${field('next_on', 'ຄັ້ງຕໍ່ໄປ (ຖ້ານັດ)', v.next_on, 'type="date"')}${field('lot_no', 'ເລກລັອດ (Lot)', v.lot_no, 'maxlength="80"')}${field('vet_name', kind ? 'ຜູ້ສັກ' : 'ຜູ້ໃຫ້', v.vet_name, 'maxlength="200" list="people"')}<p class="hint full">ບ່ອນນີ້ບໍ່ຕັດ Stock. ຖ້າຕ້ອງການຕັດ Stock ໃຫ້ຈ່າຍຢາໃນ "ກວດຄັ້ງໃໝ່".</p>`;
const prevLists = () => people() + datalist('prevs', [...db.preventions.map(shotName), ...db.medicines.filter(m => m.active && sameWord(nm(db.options, m.category_id), 'ວັກຊີນ')).map(m => m.name)]);
function readPrevention(fd, kind) {
  const v = Object.fromEntries(fd);
  if (v.next_on && v.next_on <= v.given_on) throw new Error('ວັນທີຄັ້ງຕໍ່ໄປ ຕ້ອງຢູ່ຫຼັງວັນທີສັກ ຫຼື ວັນທີໃຫ້');
  return { kind: kind || v.kind, name: v.prev_name.trim(), given_on: v.given_on, next_on: v.next_on || null, lot_no: v.lot_no.trim(), vet_name: v.vet_name.trim() };
}
const EDIT = {
  patient(id, ownerId, n) {
    const got = n && fromForm(n), p = by(db.patients, id) || got?.patient || {}, o = by(db.owners, p.owner_id || ownerId) || got?.owner; intake = n || null;
    if (id) return void (openForm('ແກ້ໄຂຂໍ້ມູນສັດ ' + p.code, '<p class="hint">ແກ້ຂໍ້ມູນເຈົ້າຂອງບ່ອນນີ້ ຈະປ່ຽນກັບສັດທຸກໂຕຂອງລາວ.</p>' + ownerBlock(o) + animalBlock(p) + block(3, 'ຂໍ້ມູນສຸຂະພາບທີ່ຕ້ອງຮູ້', healthFields(p)), async fd => {
      await run(sb.rpc('save_patient', { p: readPatient(Object.fromEntries(fd), p) })); await loadShop(); draw();
    }, { size: 'xl', icon: 'paw' }), showPlace($('dlg').querySelector('form')));
    billOld = {};
    openForm(n ? 'ກວດຈາກແບບຟອມຂອງລູກຄ້າ' : 'ເພີ່ມບັດປິ່ນປົວໃໝ່', (n ? '<p class="note ok">ຕື່ມຈາກຄຳຕອບຂອງລູກຄ້າໃຫ້ແລ້ວ. ກວດຄືນ ແລ້ວຕື່ມສ່ວນທີ່ຍັງຫວ່າງ.</p>' + answersBox(n) : '') + ownerBlock(o) + animalBlock(p) + visitBlocks(got?.visit || {}, p, null, 3) + people(), async fd => {
      const visit = readVisit(fd), saved = await saveShots([], photos => { const all = { patient: readPatient(visit, {}), visit: { ...visit, photos } }; return run(n ? sb.rpc('save_intake', { p_id: n.id, p: all }) : sb.rpc('save_new_visit', { p: all })); });
      await loadShop(); openId = String(saved); draw(); scrollTo(0, 0);
    }, { size: 'xl', icon: 'stethoscope' });
    const form = $('dlg').querySelector('form'); showPlace(form); showOwner(form);
  },
  petphotos(id) {
    const p = by(db.patients, id);
    openForm('ຮູບຂອງສັດ: ' + p.name, shotField(p, 'ຮູບຂອງສັດ'), async () => {
      await savePetShots(p, id); await loadShop(); draw();
    }, { icon: 'camera' });
  },
  /* ສັກວັກຊີນໂດຍບໍ່ມີບັດປິ່ນປົວ. ມີ patientId = ສັດທີ່ເຄີຍມາແລ້ວ, ບໍ່ມີ = ສ້າງສັດໃໝ່ພ້ອມກັນ */
  vaccination(id, patientId) {
    if (patientId) return EDIT.prevention('', patientId, 'vaccine');
    let made = 0; const mine = {}; intake = null;
    openForm('ເພີ່ມບັດສັກວັກຊີນໃໝ່', ownerBlock() + animalBlock({}, shotField({}, 'ຮູບຂອງສັດ')) + block(3, 'ການສັກວັກຊີນ', prevFields({ given_on: when(Date.now()) }, 'vaccine')) + prevLists(), async fd => {
      const v = Object.fromEntries(fd), row = readPrevention(fd, 'vaccine'), kind = by(db.animals, v.animal_id);
      if (!made && v.owner_id && db.patients.some(p => String(p.owner_id) === v.owner_id && sameWord(p.name, v.name) && p.animal_id === kind?.id)) throw new Error(`ເຈົ້າຂອງນີ້ມີ ${kind.name} ຊື່ "${v.name.trim()}" ຢູ່ແລ້ວ. ກົດຊື່ມັນຢູ່ຂ້າງເທິງ ເພື່ອເພີ່ມໃສ່ປະຫວັດເກົ່າ.`);
      const pet = { ...readPatient(v, {}), history: '', allergies: '' };
      if (made) { await loadShop(); const p = by(db.patients, made); Object.assign(pet, { id: made, owner_id: p.owner_id, animal_id: pet.animal_id || p.animal_id }); } // ເນັດຂາດກາງທາງ ແລ້ວກົດບັນທຶກຄືນ: ບໍ່ສ້າງສັດຊ້ຳ
      made = await run(sb.rpc('save_patient', { p: pet }));
      await savePetShots(mine, made);
      await run(sb.from('preventions').insert({ ...row, patient_id: made }));
      filters.vq = filters.vf = filters.vt = ''; await loadShop(); draw(); scrollTo(0, 0);
    }, { size: 'xl', icon: 'syringe' });
    const form = $('dlg').querySelector('form'); showPlace(form); showOwner(form);
  },
  prevention(id, patientId, kind) {
    const v = by(db.preventions, id) || { given_on: when(Date.now()) }, p = by(db.patients, patientId);
    openForm(kind ? 'ບັນທຶກສັກວັກຊີນ' : 'ວັກຊີນ / ຖ່າຍພະຍາດ', `<p class="who">${icon('paw')}<b>${esc(p.name)}</b> ${esc(p.code)} · ${esc(kindOf(p))} · ເຈົ້າຂອງ ${esc(ownerOf(p).name)}</p><div class="grid">${prevFields(v, kind)}${kind ? shotField(p, 'ຮູບຂອງສັດ') : ''}</div>${prevLists()}`,
      async fd => { const row = readPrevention(fd, kind); if (kind) await savePetShots(p, patientId); await change(upsert('preventions', id, { ...row, patient_id: patientId })); }, { icon: 'syringe' });
  },
  bill(id, patientId, n) {
    const b = by(db.bills, id) || {}, p = by(db.patients, b.patient_id || patientId), items = id ? db.items.filter(i => i.bill_id === b.id) : [], before = visitsOf(p).find(x => x.id !== b.id && (!id || x.visit_at < b.visit_at));
    const got = n && fromForm(n, p); intake = n || null;
    billOld = {}; items.forEach(i => { billOld[i.medicine_id] = (billOld[i.medicine_id] || 0) + i.qty; });
    openForm(id ? 'ແກ້ໄຂບັດປິ່ນປົວ ' + b.code : 'ກວດຄັ້ງໃໝ່', `<p class="who">${icon('paw')}<b>${esc(p.name)}</b> ${esc(p.code)} · ${esc(kindOf(p))} · ເຈົ້າຂອງ ${esc(ownerOf(p).name)}</p>${allergy(p)}${n ? `<p class="note ok">ພົບປະຫວັດເກົ່າຂອງສັດໂຕນີ້, ຕື່ມຈາກຄຳຕອບຂອງລູກຄ້າໃຫ້ແລ້ວ. ${btn('use-form', n.id, 'ບໍ່ແມ່ນໂຕນີ້, ສ້າງໃໝ່', 'line', 'new')}</p>${answersBox(n)}` : ''}` + visitBlocks(got?.visit || b, got?.patient || p, before, 1, items) + people(),
      async fd => {
        const visit = readVisit(fd); await saveShots(b.photos, photos => run(n ? sb.rpc('save_intake', { p_id: n.id, p: { patient_id: p.id, visit: { ...visit, photos } } }) : sb.rpc('save_bill', { p: { ...visit, id: id || '', patient_id: p.id, photos } })));
        await loadShop(); if (n) { openId = String(p.id); scrollTo(0, 0); } draw();
      }, { size: 'xl', icon: 'stethoscope' });
    showLeft();
  },
  med(id) {
    const m = by(db.medicines, id) || { active: true };
    openForm('ຈັດການຂໍ້ມູນຢາ' + (id ? ' ' + m.code : ''), `${photoField(m)}<div class="grid">${field('name', 'ຊື່ສາມັນ (Generic name)', m.name, 'required maxlength="200" autocomplete="off"', 'full')}<div id="same" class="full" role="status" data-self="${esc(id)}"></div>${field('trade_name', 'ຊື່ການຄ້າ (Trade name)', m.trade_name, 'maxlength="200"')}${field('strength', 'ຄວາມແຮງ (ຖ້າຍັງບໍ່ມີໃນຊື່)', m.strength, 'maxlength="120" placeholder="ເຊັ່ນ 250 mg ຫຼື 50 mg/mL"')}${select('category_id', 'ໝວດໝູ່', optionsOf(opts('category'), m.category_id, '-- ເລືອກໝວດໝູ່ --'))}${select('type_id', 'ປະເພດ', optionsOf(opts('medtype'), m.type_id, '-- ເລືອກປະເພດ --'))}${field('price', 'ລາຄາ (ກີບ)', m.price, 'type="number" min="0" step="any" required')}${field('qty', 'ຈຳນວນໃນ Stock', m.qty, 'type="number" min="0" step="any" required')}<div class="full stocknote" data-was="${esc(m.qty ?? 0)}" hidden><label>ລາຍລະອຽດການປ່ຽນ Stock (<b></b>)<textarea name="note" rows="2" maxlength="500" placeholder="ເຊັ່ນ ຊື້ຈາກຮ້ານໃດ, ເລກໃບບິນ, ນັບ Stock ຄືນ"></textarea></label><p class="hint">ຈະບັນທຶກໃນຊື່: ${esc(db.me.name)}</p></div>${area('instruction', 'ຂໍ້ກຳກັບການໃຊ້', m.instruction, 'rows="2" maxlength="2000" placeholder="ຂຽນຕາມສະຫຼາກຢາ ພ້ອມແຫຼ່ງອ້າງອີງ. ບໍ່ມີແຫຼ່ງອ້າງອີງ ໃຫ້ປະຫວ່າງ."')}${field('lot_no', 'ເລກລັອດ (Lot)', m.lot_no, 'maxlength="80"', 'full')}${field('mfg_date', 'ວັນຜະລິດ', m.mfg_date, 'type="date"')}${field('exp_date', 'ວັນໝົດອາຍຸ', m.exp_date, 'type="date"')}${check('active', 'ໃຊ້ງານຢູ່', m.active)}</div>`,
      async fd => {
        const { file, ...row } = Object.fromEntries(fd), old = m.photo || '';
        if (sameName(row.name, id)) { showSame(row.name); throw new Error('ບັນທຶກບໍ່ໄດ້: ມີຢາຊື່ນີ້ຢູ່ແລ້ວ'); }
        const added = file.size ? await uploadPhoto(file) : '';
        if (added) row.photo = added;
        try { await run(sb.rpc('save_medicine', { p: { ...row, id, prev_qty: m.qty ?? 0, is_public: m.is_public ?? false, active: fd.has('active') } })); }
        catch (x) { dropPhoto(added); throw x; }
        if (old !== row.photo) dropPhoto(old);
        await loadShop(); draw();
      }, { tone: 'success' });
    const form = $('dlg').querySelector('form'); showShot(form); showNote(form);
    /* ຊ່ອງທີ່ບໍ່ມີສິດແກ້: ເບິ່ງໄດ້ ແຕ່ປ່ຽນບໍ່ໄດ້ */
    const lot = ['lot_no', 'mfg_date', 'exp_date'], locked = n => n === 'qty' ? !may('stock') : id && !may('med') && !lot.includes(n);
    if (!isOwner()) {
      form.querySelectorAll('.grid label').forEach(l => { const n = l.querySelector('[name]')?.name; if (n !== 'note' && locked(n)) { l.inert = true; l.classList.add('locked'); } });
      if (locked('photo')) { const p = form.querySelector('.photo'); p.inert = true; p.classList.add('locked'); }
      const say = !may('stock') ? 'ບັນຊີຂອງທ່ານປັບຈຳນວນ Stock ບໍ່ໄດ້.' : id && !may('med') ? 'ບັນຊີຂອງທ່ານແກ້ໄດ້ສະເພາະ ຈຳນວນ, Lot ແລະ ວັນທີ.' : '';
      if (say) form.querySelector('.mbody').insertAdjacentHTML('afterbegin', `<p class="note">${say}</p>`);
    }
  },
  cash(id, kind) {
    const c = by(db.cash, id) || { day: (tab === 'cash' && filters.ct) || db.today }, usual = kind === 'out' ? ['ຊື້ຢາເຂົ້າຮ້ານ', 'ຄ່າເຊົ່າ', 'ຄ່າໄຟຟ້າ', 'ຄ່ານ້ຳ', 'ເງິນເດືອນ', 'ຄ່າຂົນສົ່ງ'] : ['ຂາຍຢາໜ້າຮ້ານ', 'ຂາຍອຸປະກອນ'];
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
  }
};
const DEL = {
  bill: ['ທ່ານຕ້ອງການລົບປະຫວັດການປິ່ນປົວນີ້ແມ່ນບໍ່? ຢາໃນບັດຈະຖືກຄືນເຂົ້າ Stock, ຮູບອາການຈະຖືກລົບນຳ.', async id => { const { photos } = by(db.bills, id); await run(sb.rpc('delete_bill', { p_id: Number(id) })); dropShots(photos); await loadShop(); draw(); }],
  patient: ['ທ່ານຕ້ອງການລົບສັດໂຕນີ້ແມ່ນບໍ່? ບັນທຶກວັກຊີນ, ຖ່າຍພະຍາດ ແລະ ຮູບຂອງມັນຈະຖືກລົບນຳ. ສັດທີ່ມີບັດປິ່ນປົວແລ້ວ ລົບບໍ່ໄດ້.', async id => {
    const p = by(db.patients, id); await run(sb.from('patients').delete().eq('id', id)); dropShots(p.photos);
    if (!db.patients.some(x => x.owner_id === p.owner_id && x.id !== p.id)) await run(sb.from('owners').delete().eq('id', p.owner_id)); // ເຈົ້າຂອງທີ່ບໍ່ມີສັດເຫຼືອ
    openId = ''; await loadShop(); draw();
  }],
  prevention: ['ທ່ານຕ້ອງການລົບບັນທຶກນີ້ແມ່ນບໍ່?', id => change(sb.from('preventions').delete().eq('id', id))],
  med: ['ທ່ານຕ້ອງການລົບຂໍ້ມູນຢານີ້ແມ່ນບໍ່? ປະຫວັດ Stock ຂອງມັນຈະຖືກລົບນຳ. ຢາທີ່ມີໃນບັດປິ່ນປົວແລ້ວລົບບໍ່ໄດ້, ໃຫ້ປິດ "ໃຊ້ງານຢູ່" ແທນ.', async id => { const { photo } = by(db.medicines, id); await run(sb.from('medicines').delete().eq('id', id)); dropPhoto(photo); await loadShop(); draw(); }],
  prov: ['ທ່ານຕ້ອງການລົບແຂວງນີ້ແມ່ນບໍ່?', id => change(sb.from('provinces').delete().eq('id', id))],
  animal: ['ທ່ານຕ້ອງການລົບຂໍ້ມູນສັດນີ້ແມ່ນບໍ່?', id => change(sb.from('animals').delete().eq('id', id))], dist: ['ທ່ານຕ້ອງການລົບເມືອງນີ້ແມ່ນບໍ່?', id => change(sb.from('districts').delete().eq('id', id))],
  cash: ['ທ່ານຕ້ອງການລົບລາຍການເງິນນີ້ແມ່ນບໍ່?', id => change(sb.from('cash_entries').delete().eq('id', id))],
  option: ['ທ່ານຕ້ອງການລົບຂໍ້ມູນນີ້ແມ່ນບໍ່?', id => change(sb.from('options').delete().eq('id', id))],
  intake: ['ລົບແບບຟອມນີ້ແມ່ນບໍ່? ຄຳຕອບຂອງລູກຄ້າຈະຫາຍໄປ ແລະ ກູ້ຄືນບໍ່ໄດ້.', id => change(sb.from('intakes').delete().eq('id', id))],
  staff: ['ຍົກເລີກການເຊີນພະນັກງານຄົນນີ້ແມ່ນບໍ່? ລະຫັດເຊີນຈະໃຊ້ບໍ່ໄດ້ອີກ.', id => change(sb.from('shop_staff').delete().eq('id', id))]
};
function viewBill(id) {
  const b = by(db.bills, id), p = by(db.patients, b.patient_id);
  openForm('ບັດປິ່ນປົວ ' + b.code, factList([['ສັດ', `${p.name} (${p.code})`], ['ຊະນິດ / ສາຍພັນ', kindOf(p)], ['ເຈົ້າຂອງສັດ', b.owner_name], ['ທີ່ຢູ່', place(b)], ['ວັນທີກວດ', when(b.visit_at, true)], ['ສະຖານະ', statusBadge(b.status_id), 1]]) + allergy(p) + visitHtml(b), null, { size: 'xl', tone: 'info', icon: 'file-medical' });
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
/* ຕາຕະລາງດິບຂອງຖານຂໍ້ມູນ: ທຸກຖັນ, ລະຫັດອ້າງອີງປ່ຽນເປັນຊື່ */
const RAW = { id: 'ເລກໃນຖານຂໍ້ມູນ', bill_id: 'ບັດປິ່ນປົວ', medicine_id: 'ຢາ', created_at: 'ບັນທຶກເມື່ອ', updated_at: 'ແກ້ໄຂເມື່ອ', dose: 'ຂະໜາດຕໍ່ຄັ້ງ', times: 'ຄວາມຖີ່', unit: 'ຫົວໜ່ວຍ', route: 'ວິທີໃຫ້', start_date: 'ວັນເລີ່ມຢາ', end_date: 'ວັນຢຸດຢາ', advice: 'ຄຳແນະນຳ', reason: 'ລາຍລະອຽດ', actor_name: 'ບັນຊີ' };
function rawXls([key, title]) {
  const names = { category_id: db.options, type_id: db.options, status_id: db.options, animal_id: db.animals, owner_id: db.owners, patient_id: db.patients, medicine_id: db.medicines, district_id: db.districts, province_id: db.provinces };
  const value = (c, v) => v === null || v === undefined ? '' : names[c] ? nm(names[c], v) : c === 'bill_id' ? by(db.bills, v)?.code ?? v : /_at$/.test(c) ? when(v, true) : typeof v === 'boolean' ? (v ? 'ແມ່ນ' : 'ບໍ່') : ['receipt', 'photos'].includes(c) ? logValue(c, v) : typeof v === 'object' ? JSON.stringify(v) : { kind: LOG_KINDS, sex: SEX, neutered: NEUTER }[c]?.[v] ?? v;
  return xls('ຕາຕະລາງ ' + title, db[key], Object.keys(db[key][0] || {}).map(c => [RAW[c] || COLS[c] || c, r => value(c, r[c])]));
}

/* ========== ເສັ້ນທາງ ແລະ ເຫດການ ========== */
const page = () => { const p = location.hash.slice(1).split('=')[0]; if (db && !db.shop) return mine.kind ? 'pay' : 'blocked'; if (!Object.hasOwn(PAGES, p)) return db ? 'manage' : 'login'; /* ລິ້ງເກົ່າ ເຊັ່ນ #news */ if (['manage', 'account', 'blocked', 'pay'].includes(p) && !db) return 'login'; if (isDemo()) return ['login', 'register', 'join'].includes(p) ? p : 'manage'; if (['login', 'register', 'join', 'blocked', 'pay'].includes(p) && db) return 'manage'; return p; };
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
    const cashBar = (label, k, color) => ({ label, data: cashBars.map(w => w[k]), backgroundColor: color, maxBarThickness: 22, borderRadius: 4 });
    return add('chartCash', { type: 'bar', data: { labels: cashBars.map(w => w.name), datasets: [cashBar('ລາຍຮັບ', 'in', IN_COLOR), cashBar('ລາຍຈ່າຍ', 'out', OUT_COLOR)] }, options: { ...clean, interaction: { mode: 'index', intersect: false }, scales: { x: noGrid, y: { ...whole, ticks: { precision: 0, callback: v => money(v) } } } } });
  }
  const { st, months, cats } = dashData;
  add('chartVisits', { type: 'bar', data: { labels: months.map(m => m.name), datasets: st.map(s => ({ label: s.name, data: months.map(m => m.by[s.id] || 0), backgroundColor: s.color, maxBarThickness: 24, borderRadius: 4, borderColor: '#fff', borderWidth: { top: 2 }, borderSkipped: false })) }, options: { ...clean, interaction: { mode: 'index', intersect: false }, scales: { x: { ...noGrid, stacked: true }, y: { ...whole, stacked: true, suggestedMax: 4 } } } });
  add('chartTreatment', { type: 'doughnut', data: { labels: st.map(s => s.name), datasets: [{ data: st.map(s => s.n), backgroundColor: st.map(s => s.color), borderColor: '#fff', borderWidth: 2 }] }, options: { ...clean, cutout: '74%' } });
  const bar = (label, k) => ({ label, data: cats.map(c => c[k]), backgroundColor: STOCK[k], maxBarThickness: 20, borderColor: '#fff', borderWidth: { right: 2 }, borderSkipped: false });
  add('chartStock', { type: 'bar', data: { labels: cats.map(c => c.name), datasets: [bar('ຢາຍັງພຽງພໍ', 'g'), bar('ຢາໃກ້ໝົດ', 'a'), bar('ຢາໝົດແລ້ວ', 'r')] }, options: { ...clean, indexAxis: 'y', interaction: { mode: 'index', axis: 'y', intersect: false }, scales: { x: { ...whole, stacked: true }, y: { ...noGrid, stacked: true } } } });
}
function draw(animate = true) {
  if (db?.shop && TAB_NEED[tab] && !may(TAB_NEED[tab])) tab = 'dash';
  const now = page(), link = (p, t, cls = '') => `<a href="#${p}" class="${cls}"${p === now ? ' aria-current="page"' : ''}>${t}</a>`;
  document.title = info.name;
  const shopName = db && (db.shop?.name || mine.shop_name); // ຮ້ານທີ່ລໍອະນຸມັດ ຫຼື ຖືກລັອກ ມີຊື່ຢູ່ໃນ mine
  $('head').innerHTML = `<a class="name" href="#manage">${icon('staff-snake')}<span><b>${esc(info.name)}${shopName ? ` <em>${esc(shopName)}</em>` : ''}</b><small>Veterinary & Pharmacy Management System</small></span></a><div>${db ? db.shop ? isDemo() ? '' : link('manage', 'ລະບົບຈັດການ') + link('account', isOwner() ? 'ບັນຊີຮ້ານ' : 'ບັນຊີຂອງຂ້ອຍ') : '' : link('login', 'ເຂົ້າລະບົບ') + link('register', 'ລົງທະບຽນ', 'main')}</div>${db?.shop ? `<span class="ready me">${icon('user')}<span><b>${esc(db.shop.name)}</b>${isDemo() ? '' : ` · ${esc(db.me.name)}`}</span></span>` : ''}${now === 'manage' ? `<span class="ready">${icon('circle')}ລະບົບພ້ອມໃຊ້ງານ</span>` : ''}`;
  $('view').innerHTML = PAGES[now](); gate($('view')); fillShots($('view'));
  $('foot').textContent = `${info.name} | Veterinary Management System${info.phone ? ' · ໂທ ' + info.phone : ''}`;
  if (isDemo()) $('foot').insertAdjacentHTML('beforeend', '<br>ຮ້ານຕົວຢ່າງ: ທຸກຄົນທີ່ມີລິ້ງເຫັນ ແລະ ແກ້ໄດ້, ຢ່າໃສ່ຂໍ້ມູນລູກຄ້າແທ້. <a href="#login">ເຂົ້າຮ້ານຂອງຂ້ອຍ</a>');
  window.XMAS.paint();
  paintCharts(animate); // ວັດຂະໜາດກາຟກ່ອນ ແລ້ວຈຶ່ງເລີ່ມເຄື່ອນໄຫວ
  window.MOTION.enter({ page: now, tab, tabs: now === 'manage' ? myTabs().map(t => t[0]) : [], sub: now === 'manage' && tab === 'bill' ? sec + openId : '' });
}
async function loadInfo() { const [site, price] = await Promise.all([run(sb.from('site_info').select('name,phone').single()), run(sb.from('pay_info').select('open_price,month_price,year_price').single())]); info = { ...site, ...price }; }
async function enter(session) { user = session?.user || null; db = null; tab = 'dash'; sec = 'find'; openId = ''; filters = {}; if (user) await loadShop(); await loadInfo(); }
const demoLogin = async () => { delete localStorage.typedLogin; return (await run(sb.auth.signInWithPassword({ email: DEMO.email, password: DEMO.password }))).session; };
async function start(session) {
  if (!DEMO.on && session?.user.email === DEMO.email && !localStorage.typedLogin) { await sb.auth.signOut({ scope: 'local' }); session = null; } // ປິດຮ້ານຕົວຢ່າງແລ້ວ: ຜູ້ທີ່ເຂົ້າອັດຕະໂນມັດ ກັບໄປໜ້າ login
  if (!session && DEMO.on && !['login', 'register', 'join'].includes(location.hash.slice(1).split('=')[0])) session = await demoLogin();
  await enter(session);
}

const FORMS = {
  async login(fd) { const r = await run(sb.auth.signInWithPassword({ email: fd.get('email').trim(), password: fd.get('password') })); localStorage.typedLogin = 1; await enter(r.session); location.hash = 'manage'; draw(); },
  async register(fd) {
    const r = await run(sb.auth.signUp({ email: fd.get('email').trim(), password: fd.get('password'), options: { data: { shop_name: fd.get('shop_name').trim() } } }));
    if (r.session) { await enter(r.session); location.hash = 'manage'; draw(); toast('ລົງທະບຽນແລ້ວ. ຂັ້ນຕໍ່ໄປ: ຈ່າຍເງິນ ແລະ ສົ່ງໃບໂອນ.', 6000); }
    else $('view').innerHTML = '<div class="page"><h1>ກວດອີເມວຂອງທ່ານ</h1><p>ກົດລິ້ງຢືນຢັນໃນອີເມວ ແລ້ວກັບມາເຂົ້າລະບົບ.</p></div>';
  },
  async join(fd) {
    const r = await run(sb.auth.signUp({ email: fd.get('email').trim(), password: fd.get('password'), options: { data: { staff_code: fd.get('code').trim().toUpperCase() } } }));
    if (r.session) { await enter(r.session); location.hash = 'manage'; draw(); toast(`ຍິນດີຕ້ອນຮັບ ${db.me.name}`); }
    else $('view').innerHTML = '<div class="page"><h1>ກວດອີເມວຂອງທ່ານ</h1><p>ກົດລິ້ງຢືນຢັນໃນອີເມວ ແລ້ວກັບມາເຂົ້າລະບົບ.</p></div>';
  },
  async staff(fd) { await change(sb.from('shop_staff').insert({ name: fd.get('name').trim() })); toast('ເພີ່ມແລ້ວ. ກົດ "ສຳເນົາລິ້ງເຊີນ" ແລ້ວສົ່ງໃຫ້ພະນັກງານ.', 6000); },
  async shop(fd) { await change(sb.from('shops').update({ name: fd.get('name').trim(), phone: fd.get('phone').trim(), address: fd.get('address').trim() }).eq('id', db.shop.id)); toast('ບັນທຶກສຳເລັດ'); },
  async password(fd, form) { await run(sb.auth.updateUser({ password: fd.get('password') })); form.reset(); toast('ປ່ຽນລະຫັດຜ່ານແລ້ວ'); },
  async slip(fd) {
    const plan = fd.get('plan'), amount = payTotal(mine.kind, plan), path = await run(sb.rpc('next_slip')); if (!path) { await loadShop(); return draw(); }
    await run(slips.upload(path, await shrink(fd.get('slip'), 1600), { contentType: 'image/jpeg', upsert: true }));
    await change(sb.rpc('send_payment', { p_plan: plan, p_amount: amount })); toast('ສົ່ງໃບໂອນແລ້ວ'); ($('fee') || document.body).scrollIntoView();
  },
  async payinfo(fd) {
    const row = {}; ['open_price', 'month_price', 'year_price'].forEach(k => { row[k] = Number(fd.get(k)); }); ['bank', 'account_name', 'account_no', 'note'].forEach(k => { row[k] = fd.get(k).trim(); });
    if (fd.get('qrfile').size) row.qr = await dataUrl(await shrink(fd.get('qrfile'), 700)); else if (fd.get('noqr')) row.qr = '';
    if (!row.account_no && !(row.qr ?? pay.qr)) throw new Error('ຕ້ອງມີເລກບັນຊີ ຫຼື ຮູບ QR ຢ່າງໜ້ອຍໜຶ່ງຢ່າງ');
    await change(sb.from('pay_info').update(row).eq('id', true)); await loadInfo(); toast('ບັນທຶກສຳເລັດ');
  },
  async site(fd) { await run(sb.from('site_info').update(Object.fromEntries(fd)).eq('id', true)); await loadInfo(); draw(); toast('ບັນທຶກສຳເລັດ'); }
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
  if (b.dataset.tab) { tab = b.dataset.tab; if (b.dataset.sec) sec = b.dataset.sec; if (tab === 'log') logs = null; openId = ''; if (page() === 'manage') draw(); else location.hash = 'manage'; scrollTo(0, 0); return; }
  const { act, id, kind } = b.dataset; if (!act) return;
  const [verb, what] = act.split('-');
  if (act === 'logout') { await sb.auth.signOut(); user = db = null; tab = 'dash'; sec = 'find'; openId = ''; filters = {}; location.hash = 'login'; draw(); }
  else if (act === 'close') $('dlg').close();
  else if (act === 'show-pass') { const box = $('pass'), on = box.type === 'password', t = on ? 'ເຊື່ອງລະຫັດຜ່ານ' : 'ສະແດງລະຫັດຜ່ານ'; box.type = on ? 'text' : 'password'; b.setAttribute('aria-pressed', on); b.title = t; b.setAttribute('aria-label', t); }
  else if (act === 'sec') { sec = id; draw(); }
  else if (act === 'open-patient') { $('dlg').close(); tab = 'bill'; openId = id; draw(); scrollTo(0, 0); }
  else if (act === 'back') { openId = ''; draw(); scrollTo(0, 0); }
  else if (act === 'add-row') { $('rows').querySelector('.note')?.remove(); $('rows').insertAdjacentHTML('beforeend', medRow()); const row = $('rows').lastElementChild, start = row.querySelector('[name=start_date]'); if (start) { start.value = b.form.elements.visit_at.value.slice(0, 10); row.querySelector('.medbox').focus(); } }
  else if (act === 'rm-row') { b.closest('.rx').remove(); showLeft(); }
  else if (act === 'edit-place') { showPlace(b.form, true); b.form.elements.village.focus(); }
  else if (act === 'new-owner') {
    const x = b.form, f = x.elements;
    ['owner_id', 'owner_name', 'phone'].forEach(k => { f[k].value = ''; });
    const d = intake?.data, prov = d ? by(db.districts, d.district_id)?.province_id : filters.bp; // ກັບໄປໃຊ້ຄຳຕອບຂອງລູກຄ້າ
    if (d) { f.owner_name.value = d.owner_name; f.phone.value = d.phone; }
    f.village.value = d ? d.village : (filters.bv || '').trim(); f.province.value = prov || ''; f.district_id.innerHTML = distOpts(prov, d ? d.district_id : filters.bd);
    showPlace(x); showOwner(x); f.owner_name.focus();
  }
  else if (act === 'in-days') { const f = b.form.elements; f.next_visit.value = new Date(Date.parse(f.visit_at.value.slice(0, 10)) + id * 864e5).toISOString().slice(0, 10); }
  else if (act === 'view-bill') viewBill(id);
  else if (act === 'print-bill') receiptForm(id);
  else if (act === 'add-fee') { $('fees').insertAdjacentHTML('beforeend', feeRow()); $('fees').lastElementChild.querySelector('input').focus(); }
  else if (act === 'rm-fee') { const form = b.form; b.closest('.fee').remove(); showTotal(form); }
  else if (act === 'view-photo') { const m = by(db.medicines, id); openForm(medName(m), `<img class="full-photo" src="${esc(photoUrl(m.photo))}" alt="${esc(m.name)}">`, null, { tone: 'success' }); }
  else if (act === 'rm-photo') { const f = b.form.elements; f.file.value = f.photo.value = ''; showShot(b.form); f.file.focus(); }
  else if (act === 'zoom') { const src = b.querySelector('img').src; if (src) { $('zoom').querySelector('img').src = src; $('zoom').showModal(); } }
  else if (act === 'unzoom') $('zoom').close();
  else if (act === 'rm-shot') { const [s] = shots.splice(id, 1); if (s.url) URL.revokeObjectURL(s.url); showShots(); $('shotpick').focus(); }
  else if (act === 'open-same') { EDIT.med(id); $('dlg').querySelector('[name=qty]').focus(); }
  else if (act === 'kpi') viewKpi(id);
  else if (act === 'stock-log') stockLog(id).catch(x => toast(x.message));
  else if (act === 'staff-log') { filters.lw = id; filters.lt = filters.ld = ''; logs = null; tab = 'log'; location.hash = 'manage'; }
  else if (act === 'more-logs') { b.disabled = true; loadLogs(true).catch(x => { b.disabled = false; toast(x.message); }); }
  else if (act === 'new-invite') change(sb.rpc('new_invite', { p_id: Number(id) })).then(() => toast('ອອກລະຫັດໃໝ່ແລ້ວ. ສົ່ງລິ້ງເຊີນໃຫ້ພະນັກງານ, ໃຫ້ລົງທະບຽນດ້ວຍອີເມວອື່ນ.', 7000)).catch(x => toast(x.message));
  else if (act === 'copy-invite') navigator.clipboard.writeText(joinLink(id)).then(() => toast('ສຳເນົາລິ້ງແລ້ວ. ວາງສົ່ງທາງ WhatsApp ຫຼື ແຊັດໄດ້ເລີຍ.')).catch(() => toast('ສຳເນົາບໍ່ໄດ້. ໃຫ້ບອກລະຫັດເຊີນແທນ.'));
  else if (act === 'pet-link') { b.disabled = true; linkForm(id).catch(x => toast(x.message)).finally(() => { b.disabled = false; }); }
  else if (act === 'pet-copy') petCopy(b);
  else if (act === 'pet-share') navigator.share({ title: 'ປະຫວັດສັດ', text: `ປະຫວັດສັດຂອງ ${kind} ທີ່ ${db.shop.name}`, url: id }).catch(() => {}); // ລູກຄ້າຍົກເລີກກໍ່ໄດ້
  else if (act === 'pet-renew' || act === 'pet-off') linkStop(id, act === 'pet-renew');
  else if (act === 'use-form') useForm(id, kind);
  else if (act === 'view-form') { const n = by(db.intakes, id); openForm('ແບບຟອມ: ' + n.name, formAnswers(n), null, { size: 'lg', tone: 'info', icon: 'file-medical' }); }
  else if (act === 'form-copy') navigator.clipboard.writeText(formLink()).then(() => toast('ສຳເນົາລິ້ງແລ້ວ. ວາງສົ່ງທາງ WhatsApp ຫຼື ແຊັດໄດ້ເລີຍ.')).catch(() => toast('ສຳເນົາບໍ່ໄດ້. ໃຫ້ກົດຄ້າງທີ່ລິ້ງ ແລ້ວເລືອກສຳເນົາ.'));
  else if (act === 'form-on') change(sb.rpc('set_intake_link', { p_on: true })).then(() => toast('ເປີດລິ້ງແລ້ວ. ກົດ "ສຳເນົາລິ້ງ" ແລ້ວສົ່ງໃຫ້ລູກຄ້າ.', 6000)).catch(x => toast(x.message));
  else if (act === 'form-renew' || act === 'form-off') { const on = act === 'form-renew'; openForm(on ? 'ປ່ຽນລິ້ງໃໝ່' : 'ປິດລິ້ງ', `<p>ລິ້ງເກົ່າທີ່ສົ່ງໃຫ້ລູກຄ້າແລ້ວ ຈະໃຊ້ບໍ່ໄດ້ອີກ. ແບບຟອມທີ່ສົ່ງມາແລ້ວຍັງຢູ່.</p>`, () => change(sb.rpc('set_intake_link', { p_on: on })), { size: 'sm', tone: on ? 'primary' : 'danger', ok: on ? 'ປ່ຽນ' : 'ປິດ' }); }
  else if (act === 'pay-check') loadShop().then(() => { draw(); toast(db.shop ? 'ຮ້ານຂອງທ່ານເປີດແລ້ວ. ຍິນດີຕ້ອນຮັບ!' : mine.payments[0]?.status === 'sent' ? 'ຍັງລໍຖ້າການອະນຸມັດ' : 'ຍັງບໍ່ໄດ້ຈ່າຍເງິນ'); }).catch(x => toast(x.message));
  else if (act === 'pay-slip') viewSlip(by(db.pay.payments, id)).catch(x => toast(x.message));
  else if (act === 'pay-ok') { const p = by(db.pay.payments, id); openForm(p.kind === 'open' ? 'ອະນຸມັດເປີດຮ້ານ' : 'ອະນຸມັດຕໍ່ອາຍຸ', `<p><b>${esc(p.name)}</b> (${esc(p.email)}): ${p.kind === 'open' ? 'ເປີດຮ້ານ + ' : ''}${planName(p.plan)}, ${kip(p.amount)}</p><p>ກວດໃນບັນຊີທະນາຄານກ່ອນ ວ່າເງິນເຂົ້າແລ້ວ.</p>`, () => change(sb.rpc('review_payment', { p_id: p.id, p_ok: true })), { size: 'sm', tone: 'success', ok: 'ອະນຸມັດ' }); }
  else if (act === 'pay-no') openForm('ໃບໂອນບໍ່ຜ່ານ', area('reason', 'ເຫດຜົນ (ເຈົ້າຂອງຮ້ານຈະເຫັນ ແລະ ສົ່ງໃໝ່ໄດ້)', '', 'required maxlength="500"'), fd => change(sb.rpc('review_payment', { p_id: Number(id), p_ok: false, p_reason: fd.get('reason') })), { size: 'sm', tone: 'danger', ok: 'ບໍ່ຜ່ານ' });
  else if (act === 'pay-cash') { const s = db.pay.shops.find(x => x.user_id === id); openForm('ຮັບເງິນສົດ: ' + s.name, `<p>ໃຊ້ເມື່ອໄດ້ຮັບເງິນແລ້ວໂດຍບໍ່ມີໃບໂອນ. ${s.opened ? 'ຮ້ານຈະຕໍ່ອາຍຸ' : 'ຮ້ານຈະເປີດ'}ທັນທີ.</p>${planPick(s.opened ? 'renew' : 'open')}`, fd => change(sb.rpc('record_payment', { p_user: id, p_plan: fd.get('plan') })), { size: 'sm', tone: 'success', ok: 'ໄດ້ຮັບເງິນແລ້ວ' }); }
  else if (act === 'cash-range') { filters.cf = id; filters.ct = kind; draw(false); document.querySelector('.range [aria-pressed=true]')?.focus(); }
  else if (act === 'find-range') { filters[kind + 'f'] = filters[kind + 't'] = id; draw(false); document.querySelector('.range [aria-pressed=true]')?.focus(); }
  else if (act === 'cash-day') { filters.cf = filters.ct = id; draw(false); scrollTo(0, 0); }
  else if (act === 'xls') { b.disabled = true; saveXls(id).catch(x => toast(x.message)).finally(() => { b.disabled = false; }); }
  else if (verb === 'edit') EDIT[what](id, kind);
  else if (verb === 'del') openForm('ຢືນຢັນການລົບ', `<p>${DEL[what][0]}</p>`, () => DEL[what][1](id), { size: 'sm', tone: 'danger', ok: 'ລົບ' });
});
/* ຊ່ອງທີ່ພິມແລ້ວມີລາຍຊື່ໃຫ້ເລືອກ: ປະເພດສັດ ແລະ ຢາ */
const comboOf = t => t.id === 'kind' && $('kinds') ? { list: $('kinds'), type: () => setKind(t.value, true), show: on => showKinds(on), pick: li => setKind(li.textContent, false), leave: () => showKinds(false), clear: () => setKind('', false) }
  : t.classList?.contains('medbox') ? { list: t.nextElementSibling, type: () => showMeds(t, true), show: on => showMeds(t, on), pick: li => setMed(t, li.dataset.med), leave: () => leaveMed(t) } : null;
const PICKABLE = '[role=option]:not([aria-disabled])';
document.addEventListener('input', e => comboOf(e.target)?.type());
document.addEventListener('focusin', e => { const c = comboOf(e.target); if (!c) return; if (e.target.classList.contains('medbox')) e.target.select(); c.show(true); });
document.addEventListener('focusout', e => { if (e.target.isConnected) comboOf(e.target)?.leave(); });
document.addEventListener('mousedown', e => { if (e.target.closest('.combo ul')) e.preventDefault(); else { const c = comboOf(e.target); if (c?.list.hidden) c.show(true); } });
document.addEventListener('click', e => { const li = e.target.closest('.combo ' + PICKABLE); if (li) comboOf(li.closest('.combo').querySelector('input')).pick(li); });
document.addEventListener('keydown', e => {
  const c = comboOf(e.target); if (!c || e.isComposing) return;
  const all = [...c.list.querySelectorAll(PICKABLE)], at = all.findIndex(x => x.getAttribute('aria-selected') === 'true');
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); if (c.list.hidden) return c.show(true); if (!all.length) return;
    const next = e.key === 'ArrowDown' ? (at + 1) % all.length : at < 1 ? all.length - 1 : at - 1;
    all.forEach((x, i) => x.setAttribute('aria-selected', i === next)); all[next].scrollIntoView({ block: 'nearest' }); e.target.setAttribute('aria-activedescendant', all[next].id);
  } else if (e.key === 'Enter' && !c.list.hidden) { if (all.length) { e.preventDefault(); c.pick(all[at] || all[0]); } else if (!c.clear) e.preventDefault(); }
  else if (e.key === 'Escape') { if (!c.list.hidden) { e.preventDefault(); c.leave(); } else c.clear?.(); }
});
/* ພິມວັນທີດ້ວຍແປ້ນພິມ: ລໍໃຫ້ຢຸດພິມກ່ອນຈຶ່ງແຕ້ມໜ້າໃໝ່, ບໍ່ດັ່ງນັ້ນເຄີເຊີຈະກັບໄປຕົ້ນຊ່ອງທຸກຕົວເລກ. */
let redrawing = false, dateKey = 0, dateTimer = 0, typedDates = new Set();
document.addEventListener('keydown', e => { if (e.target.type === 'date') dateKey = Date.now(); }, true);
function onDate(e) {
  const t = e.target, k = t.dataset.f; if (!k || redrawing || (!typedDates.size && t.value && t.value === filters[k])) return;
  clearTimeout(dateTimer); typedDates.add(t); if (t.value && t.value < '2000') return; // ປີຍັງພິມບໍ່ຄົບ
  /* ພິມທັງສອງຊ່ອງຕິດກັນ: ໃຊ້ຄ່າຂອງທັງສອງ ແລ້ວແຕ້ມເທື່ອດຽວ */
  const apply = () => { const all = [...typedDates].filter(x => x.isConnected); typedDates.clear(); all.slice(0, -1).forEach(setFilter); if (all.length) onFilter({ target: all.at(-1) }); };
  if (Date.now() - dateKey > 1000) apply(); else dateTimer = setTimeout(apply, 900);
}
function setFilter(t) {
  const k = t.dataset.f;
  if (k === 'cf' || k === 'ct') {
    /* ຖ້າ "ຈາກ" ຢູ່ຫຼັງ "ຫາ" ໃຫ້ອີກຊ່ອງຂະຫຍັບຕາມ. */
    const v = !t.value || t.value > db.today ? db.today : t.value, { from, to } = cashRange();
    filters.cf = k === 'cf' ? v : from < v ? from : v; filters.ct = k === 'ct' ? v : to > v ? to : v;
  } else if (isRange(k)) {
    const max = rangeMax(k), v = max && t.value > max ? max : t.value, from = k[0] + 'f', to = k[0] + 't'; filters[k] = v;
    if (v && filters[from] && filters[to] && filters[from] > filters[to]) filters[from] = filters[to] = v;
  } else filters[k] = t.value;
}
function onFilter(e) {
  const k = e.target.dataset.f; if (!k || redrawing) return;
  setFilter(e.target); if (['lw', 'lt', 'ld'].includes(k)) logs = null; if (k === 'bp') filters.bd = ''; if (k === 'bp' || k === 'bd') filters.bv = '';
  const pos = e.target.type === 'search' ? e.target.selectionStart : null, at = document.activeElement?.dataset.f || k; redrawing = true; try { draw(false); } finally { redrawing = false; }
  const again = document.querySelector(`[data-f="${at}"]`); again?.focus(); if (pos !== null) again.setSelectionRange(pos, pos);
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
  const t = e.target, f = t.form?.elements; if (t.tagName === 'SELECT') onFilter(e); else if (t.type === 'date') onDate(e);
  if (t.name === 'province') f.district_id.innerHTML = distOpts(t.value);
  else if (t.name === 'owner_name' && !f.owner_id.value) { const o = db.owners.find(x => ownerLabel(x) === t.value); if (o) fillOwner(t.form, o); }
  else if (t.name === 'phone' && f.owner_id && (f.visit_at || f.given_on) && !f.owner_id.value && digitsOf(t.value).length > 6) {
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
document.addEventListener('change', e => {
  if (e.target.name === 'file') showShot(e.target.form);
  else if (e.target.id === 'shotpick') { const files = [...e.target.files]; e.target.value = ''; shotJob = shotJob.then(() => addShots(files)); }
});
document.addEventListener('input', e => { if (e.target.name === 'qty' && e.target.form?.querySelector('.stocknote')) showNote(e.target.form); });
/* ປີດ-ເປີດ ສິດຂອງພະນັກງານ: ບັນທຶກທັນທີ */
document.addEventListener('change', async e => {
  const { perm, id } = e.target.dataset; if (!perm) return;
  const on = e.target.checked, name = by(db.staff, id).name; e.target.disabled = true;
  try { await change(sb.from('shop_staff').update({ [perm]: on }).eq('id', id)); toast(`${name}: ${perm === 'active' ? 'ບັນຊີ' : PERMS.find(p => 'p_' + p[0] === perm)[1]} ${on ? 'ເປີດແລ້ວ' : 'ປິດແລ້ວ'}`); }
  catch (x) { toast(x.message); draw(); }
  document.querySelector(`[data-perm="${perm}"][data-id="${id}"]`)?.focus();
});
/* ຟອມຍາວ: ກົດ Esc ບໍ່ໃຫ້ປິດ ເພື່ອບໍ່ໃຫ້ຂໍ້ມູນທີ່ພິມແລ້ວເສຍ */
$('dlg').addEventListener('cancel', e => { if (e.target === $('dlg') && $('dlg').className === 'xl' && onSave) { e.preventDefault(); toast('ກົດ "ຍົກເລີກ" ຖ້າຕ້ອງການປິດໂດຍບໍ່ບັນທຶກ'); } });
addEventListener('hashchange', async () => {
  if ($('zoom').open) $('zoom').close(); if ($('dlg').open) $('dlg').close();
  if (!db && page() === 'login' && location.hash !== '#login' && DEMO.on) await start(null).catch(x => toast(x.message)); // ອອກຈາກໜ້າ login ກັບໄປຮ້ານຕົວຢ່າງ
  draw(); scrollTo(0, 0);
});
sb.auth.onAuthStateChange(ev => { if (ev !== 'SIGNED_OUT' || !db) return; const demo = isDemo(); user = db = null; if (demo && DEMO.on) setTimeout(() => start(null).catch(x => toast(x.message)).finally(() => draw())); else draw(); });
/* GitHub Pages ໃຫ້ browser ຈື່ index.html ໄວ້ 10 ນາທີ ແລະ ໜ້າທີ່ເປີດຄ້າງບໍ່ໂຫຼດເອງ: ຖ້າມີສະບັບໃໝ່ ໃຫ້ໂຫຼດຄືນເທື່ອດຽວ */
async function freshen() {
  const v = t => t?.match(/app\.js\?v=(\d+)/)?.[1], mine = v(document.querySelector('script[src^="app.js"]')?.getAttribute('src'));
  try {
    const r = await fetch(location.pathname, { cache: 'reload' }), latest = r.ok && v(await r.text());
    if (!mine || !latest || +latest <= +mine || $('dlg').open || [...document.querySelectorAll('#view form :is(input, textarea)')].some(x => x.value !== x.defaultValue) || sessionStorage.fresh === latest) return;
    sessionStorage.fresh = latest; location.reload();
  } catch { /* ບໍ່ມີອິນເຕີເນັດ: ໃຊ້ໜ້າເດີມຕໍ່ໄປ */ }
}
freshen(); document.addEventListener('visibilitychange', () => { if (!document.hidden) freshen(); });
sb.auth.getSession().then(r => start(r.data.session)).catch(x => toast(x.message)).finally(() => draw());
}
