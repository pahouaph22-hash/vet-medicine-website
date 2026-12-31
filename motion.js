'use strict';
/* ການເຄື່ອນໄຫວແບບມີມິຕິ. ຮູບແບບທັງໝົດຢູ່ທ້າຍ style.css; ໄຟລ໌ນີ້ພຽງແຕ່ບອກວ່າ ຕອນໃດຄວນເຄື່ອນໄຫວ ແລະ ເມົ້າຢູ່ໃສ. */
{
const body = document.body, calm = matchMedia('(prefers-reduced-motion: reduce)'), mouse = matchMedia('(hover: hover) and (pointer: fine)');
let last = null, since = 0;

/* ໜ້າຈໍຖືກແຕ້ມຄືນທຸກຄັ້ງທີ່ບັນທຶກ ຫຼື ຄົ້ນຫາ, ສະນັ້ນເຄື່ອນໄຫວສະເພາະຕອນປ່ຽນໜ້າແທ້. at = { page, tab, tabs, sub } */
function enter(at) {
  const key = [at.page, at.tab, at.sub].join('|'), now = performance.now(), auth = p => ['login', 'join', 'register'].indexOf(p);
  body.style.setProperty('--clock', (now / 1000).toFixed(2) + 's'); // ວັດຖຸລອຍ ເຄື່ອນໄຫວຕໍ່ຈາກບ່ອນເກົ່າ
  const nav = document.getElementById('nav'), to = nav?.querySelector('[aria-current=page]');
  if (to) nav.scrollLeft = to.offsetLeft - (nav.clientWidth - to.offsetWidth) / 2; // ມືຖື: ເມນູທີ່ເລືອກຕ້ອງຢູ່ໃນຈໍ
  if (last?.key === key) { if (now - since > 300) delete body.dataset.enter; else hold(); return; } // ລ໋ອກອິນແຕ້ມສອງເທື່ອຕິດກັນ
  const from = last; last = { ...at, key }; since = now;
  const inside = p => auth(p) < 0;
  body.dataset.enter = !inside(at.page) ? (from && !inside(from.page) ? 'switch' : 'door') : !from || !inside(from.page) ? 'app' : 'page';
  const step = inside(at.page) ? at.tabs.indexOf(at.tab) - at.tabs.indexOf(from?.tab) : from ? auth(from.page) - auth(at.page) : 0;
  body.style.setProperty('--dir', step < 0 ? -1 : 1);
  /* ແຖບສີຂອງເມນູ ເລື່ອນຈາກເມນູເກົ່າມາຫາເມນູໃໝ່ */
  const old = from && nav?.querySelector(`[data-tab="${from.tab}"]`);
  if (to) { nav.style.setProperty('--fx', (old ? old.offsetLeft - to.offsetLeft : 0) + 'px'); nav.style.setProperty('--fy', (old ? old.offsetTop - to.offsetTop : 0) + 'px'); }
  hold();
}

/* ສະຫຼຸບວັກຊີນຢູ່ລຸ່ມໜ້າຈໍ: ຢຸດການເຄື່ອນໄຫວເຂົ້າໄວ້ ຈົນກວ່າຈະເລື່ອນລົງມາເຫັນ */
const seen = window.IntersectionObserver && new IntersectionObserver(list => list.forEach(x => { if (x.isIntersecting) { x.target.classList.remove('wait'); seen.unobserve(x.target); } }), { threshold: .25 });
function hold() { if (seen && !calm.matches) document.querySelectorAll('.vac .kpi, .vac .card').forEach(x => { x.classList.add('wait'); seen.observe(x); }); }

/* ບັດອຽງຕາມເມົ້າ: --px, --py ຢູ່ລະຫວ່າງ -1 ຫາ 1 */
let held = null, frame = 0, spot = null;
const rest = () => { held?.style.removeProperty('--px'); held?.style.removeProperty('--py'); held = null; };
document.addEventListener('pointermove', e => {
  if (!mouse.matches || calm.matches) return;
  spot = e; frame ||= requestAnimationFrame(() => {
    frame = 0; const el = spot.target.closest?.('.hero, .kpi > div, .rack');
    if (el !== held) rest(); if (!el) return;
    const r = el.getBoundingClientRect(), at = (v, a, size) => Math.max(-1, Math.min(1, (v - a) / size * 2 - 1)).toFixed(3); held = el;
    el.style.setProperty('--px', at(spot.clientX, r.left, r.width)); el.style.setProperty('--py', at(spot.clientY, r.top, r.height));
  });
}, { passive: true });
document.documentElement.addEventListener('pointerleave', rest);

/* ຫຼຽນ ແລະ ແຄບຊູນ ທີ່ລອຍຢູ່ໜ້າລ໋ອກອິນ */
const coin = (name, svg) => `<span class="float ${name}"><span class="coin">${'<i></i>'.repeat(7)}<b>${svg}</b><b>${svg}</b></span></span>`;
const floats = icon => `<div class="floats" aria-hidden="true">${coin('f1', icon('paw'))}${coin('f2', icon('stethoscope'))}<span class="float f3"><span class="capsule"></span></span><span class="float f4"><span class="capsule"></span></span></div>`;
window.MOTION = { enter, floats };
}
