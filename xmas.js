'use strict';
/* ການຕົກແຕ່ງວັນຄຣິສມາສ. ຂຶ້ນ ແລະ ຫາຍໄປເອງຕາມວັນທີໃນ config.js (xmas). ຮູບແບບທັງໝົດຢູ່ xmas.css.
   ທຸກຢ່າງໃນນີ້ເປັນຂອງປະດັບ: ກົດຜ່ານໄດ້ ແລະ ໂປຣແກຣມອ່ານໜ້າຈໍຂ້າມໄປ. */
{
const set = window.APP_CONFIG.xmas || {}, d = new Date(), day = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
/* ຊ່ວງວັນທີຂ້າມປີໄດ້ ເຊັ່ນ 12-01 ຫາ 01-06 */
const on = !!set.on && (set.from <= set.to ? day >= set.from && day <= set.to : day >= set.from || day <= set.to);
const WISH = 'ສຸກສັນວັນຄຣິສມາສ', YEAR = 'ແລະ ສະບາຍດີປີໃໝ່';

const ball = (id, a, b, c) => `<radialGradient id="x-${id}" cx=".35" cy=".28" r=".8"><stop offset="0" stop-color="${a}"/><stop offset=".45" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`;
const glow = (id, c) => `<radialGradient id="g-${id}"><stop offset=".3" stop-color="${c}" stop-opacity=".75"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
const PAINT = `<svg id="xpaint" width="0" height="0" aria-hidden="true"><defs>${ball('red', '#ff9a94', '#d9252e', '#7d0b12')}${ball('gold', '#fff3c4', '#f0b429', '#9a5b06')}${ball('green', '#a8e6b8', '#24965a', '#0b4a2b')}${ball('blue', '#c3e4ff', '#3b8fe0', '#153f7c')}${glow('red', '#ff5a4d')}${glow('gold', '#ffc83d')}${glow('blue', '#5db3ff')}${ball('snow', '#ffffff', '#f3f7fc', '#c3d2e4')}
  <linearGradient id="x-leaf" x1="0" x2="1"><stop offset="0" stop-color="#3fae6c"/><stop offset=".5" stop-color="#1f8650"/><stop offset="1" stop-color="#0c5230"/></linearGradient>
  <linearGradient id="x-hat" x1="0" x2="1" y2=".6"><stop offset="0" stop-color="#f0444c"/><stop offset="1" stop-color="#a30f18"/></linearGradient></defs></svg>`;

/* ສາຍໄຟປະດັບ: ຮູບໜຶ່ງຍາວ 200px, ຕໍ່ກັນຈົນເຕັມຈໍ */
const BULBS = [[22, 21, 'red'], [61, 36, 'gold'], [100, 41, 'blue'], [139, 36, 'red'], [178, 21, 'gold']];
const swag = n => `<svg viewBox="0 0 200 66" width="200" height="66"><path class="pine a" d="M0 5C40 42 160 42 200 5"/><path class="pine b" d="M0 5C40 42 160 42 200 5"/><path class="pine c" d="M0 5C40 42 160 42 200 5"/>${BULBS.map(([x, y, c], i) => `<g class="bulb b${(i + n) % 3}"><circle class="halo" fill="url(#g-${c})" cx="${x}" cy="${y + 9}" r="18"/><path d="M${x - 3} ${y - 3}h6v5h-6z" fill="#5a4a2a"/><path d="M${x} ${y + 19}c-9-5-8-17-3-18h6c5 1 6 13-3 18z" fill="url(#x-${c})"/></g>`).join('')}</svg>`;
const lights = `<span class="lights" aria-hidden="true">${Array.from({ length: 14 }, (_, n) => swag(n)).join('')}</span>`;

/* ຫິມະ: ຄ່າມາຈາກເລກລຳດັບ ບໍ່ແມ່ນການສຸ່ມ, ເພື່ອໃຫ້ຫິມະຢູ່ບ່ອນເກົ່າເມື່ອໜ້າຈໍຖືກແຕ້ມຄືນ */
const snow = (n, size) => `<span class="snow" aria-hidden="true">${Array.from({ length: n }, (_, i) => { const r = k => (i * k + .13 * i * i) % 1, s = size * (.45 + r(.377) * .9);
  return `<i style="left:${(r(.618) * 100).toFixed(1)}%;--z:${s.toFixed(1)}px;--w:${(9 + r(.271) * 9).toFixed(1)}s;--o:${(r(.733) * 18).toFixed(1)}s;--x:${(r(.519) * 60 - 30).toFixed(0)}px"></i>`; }).join('')}</span>`;

const hat = '<svg class="hat" viewBox="0 0 64 46" aria-hidden="true"><path d="M12 35C14 16 28 3 42 5c8 1 14 9 16 20l-8 2c-2-6-4-8-7-9 4 5 6 11 7 17z" fill="url(#x-hat)"/><rect x="7" y="31" width="47" height="12" rx="6" fill="url(#x-snow)"/><circle cx="55" cy="28" r="6" fill="url(#x-snow)"/></svg>';

const gift = (x, y, w, h, c, r) => `<g transform="translate(${x} ${y})"><rect width="${w}" height="${h}" rx="3" fill="url(#x-${c})"/><path d="M${w / 2 - 3} 0h6v${h}h-6z" fill="url(#x-${r})"/><path d="M${w / 2} 0c-4-12-16-10-13-3 1 3 7 3 13 3 6 0 12 0 13-3 3-7-9-9-13 3z" fill="none" stroke="url(#x-${r})" stroke-width="3.4"/></g>`;
const TOYS = [[92, 62, 'red'], [112, 74, 'gold'], [78, 98, 'gold'], [104, 108, 'red'], [126, 100, 'blue'], [66, 138, 'blue'], [90, 146, 'red'], [118, 148, 'gold'], [140, 136, 'red']];
const tree = `<svg class="tree" viewBox="0 0 200 206" aria-hidden="true"><ellipse cx="100" cy="196" rx="98" ry="18" fill="#e3ebf6"/><path d="M90 158h20v28H90z" fill="#7a4a24"/>
  <path d="M100 82c10 28 30 48 58 66-20 14-96 14-116 0 28-18 48-38 58-66z" fill="url(#x-leaf)"/><path d="M100 50c8 26 26 44 46 58-16 13-76 13-92 0 20-14 38-32 46-58z" fill="url(#x-leaf)"/><path d="M100 22c7 20 18 34 32 46-12 11-52 11-64 0 14-12 25-26 32-46z" fill="url(#x-leaf)"/>
  <path d="M68 68c12 11 52 11 64 0l-6-6c-3 6-8 1-12 5s-8-1-14 2-9-3-13-1-9-4-13-6zM54 108c16 13 76 13 92 0l-8-6c-4 7-10 1-16 6s-14 0-22 2-14-4-20-1-13-1-18-7zM42 148c20 14 96 14 116 0l-9-6c-6 8-14 1-22 6s-18 0-27 2-18-4-26-1-18 0-23-7z" fill="#fff" opacity=".92"/>
  ${TOYS.map(([x, y, c]) => `<circle cx="${x}" cy="${y - 5}" r="5.4" fill="url(#x-${c})"/>`).join('')}<path class="star" d="M100 4l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="url(#x-gold)"/>
  ${gift(26, 166, 34, 26, 'red', 'gold')}${gift(134, 160, 40, 32, 'gold', 'red')}${gift(66, 174, 24, 18, 'green', 'snow')}</svg>`;
const ice = '<svg class="ice" viewBox="0 0 430 40" preserveAspectRatio="none" aria-hidden="true"><path d="M4 26C2 10 14 3 34 5c30-6 70-4 104-1 40-4 92-3 134 0 40-4 84-4 122 0 22-1 34 7 32 22-2 9-12 9-16 1-6 12-20 9-26-1-8 5-18 4-24-1-6 17-26 15-32 0-14 6-34 6-46 0-6 9-20 8-26 0-20 7-50 7-70 0-6 14-22 13-28 0-14 5-34 5-46 0-8 18-28 15-34 0-10 5-22 5-30 0-6 10-20 9-26 0-6 8-18 8-22 1-6 8-18 7-20-1z" fill="#fff"/></svg>';

/* ໜ້າຈໍຖືກແຕ້ມຄືນທັງໝົດທຸກຄັ້ງ, ສະນັ້ນໃສ່ຂອງປະດັບຄືນຫຼັງແຕ້ມແລ້ວ */
function paint() {
  if (!on) return;
  if (!document.getElementById('xpaint')) { document.documentElement.classList.add('xmas'); document.body.insertAdjacentHTML('beforeend', PAINT); }
  const add = (at, html, where = 'afterbegin') => document.querySelector(at)?.insertAdjacentHTML(where, html);
  if (document.querySelector('.login')) {
    add('.login .hero', snow(46, 9) + lights); add('.login .name', hat, 'beforeend'); add('.login .auth', ice);
    add('.login .motto', `<b class="wish">${WISH} ${YEAR}</b>`);
  } else {
    add('#head', snow(22, 6)); add('#head', lights, 'beforeend'); add('#head .name', hat, 'beforeend');
    add('#side', tree, 'beforeend'); add('.dash:not(.cash)>.top', `<p class="wish">${WISH} <span>${YEAR}</span></p>`, 'beforeend');
  }
}
window.XMAS = { paint };
}
