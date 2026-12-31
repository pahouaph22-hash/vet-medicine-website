'use strict';
/* ສ້າງໄຟລ໌ Excel (.xlsx) ໃນ browser ໂດຍບໍ່ໃຊ້ library: window.makeXlsx(ຊື່ sheet, ຫົວຖັນ, ແຖວ, ແຖວລວມ) => Blob
   ຕົວເລກເປັນຕົວເລກແທ້; "2026-12-31" ແລະ "2026-12-31 14:05" ເປັນວັນທີແທ້; ອື່ນໆເປັນຂໍ້ຄວາມ, ບໍ່ມີຫຍັງກາຍເປັນສູດ. */
window.makeXlsx = (() => {
  const xml = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '');
  const col = i => (i >= 26 ? col(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + i % 26);
  const STYLE = { text: 0, head: 1, day: 2, time: 3, int: 4, sumInt: 5, sumText: 6 };
  const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org/', MAIN = `xmlns="${NS}spreadsheetml/2006/main"`, REL = NS + 'officeDocument/2006/relationships';
  function cell(v, ref, bold) {
    if (v === null || v === undefined || v === '') return '';
    if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}" s="${bold ? STYLE.sumInt : Number.isInteger(v) ? STYLE.int : STYLE.text}"><v>${v}</v></c>`;
    const s = String(v), t = /^(\d{4}-\d\d-\d\d)(?: (\d\d:\d\d))?$/.exec(s), ms = t ? Date.parse(`${t[1]}T${t[2] || '00:00'}:00Z`) : NaN;
    if (ms >= Date.UTC(1900, 2, 1)) return `<c r="${ref}" s="${t[2] ? STYLE.time : STYLE.day}"><v>${ms / 864e5 + 25569}</v></c>`;
    return `<c r="${ref}" s="${bold ? STYLE.sumText : STYLE.text}" t="inlineStr"><is><t xml:space="preserve">${xml(s.slice(0, 32000))}</t></is></c>`; // Excel ຮັບໄດ້ 32,767 ຕົວຕໍ່ຫ້ອງ
  }
  /* ສະຫຼະ ແລະ ວັນນະຍຸດລາວທີ່ຢູ່ເທິງ/ລຸ່ມ ບໍ່ກິນບ່ອນ */
  const wide = v => Math.max(...String(v ?? '').split('\n').map(s => s.replace(/\p{M}/gu, '').length));
  function sheet(heads, rows, sum) {
    const line = (r, n, bold) => `<row r="${n}">${r.map((v, i) => cell(v, col(i) + n, bold)).join('')}</row>`, last = col(heads.length - 1);
    const width = heads.map((h, i) => Math.min(48, Math.max(wide(h) + 5, rows.reduce((m, r) => Math.max(m, wide(r[i])), 0) + 3)));
    return `${HEAD}<worksheet ${MAIN}><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${width.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData><row r="1">${heads.map((h, i) => `<c r="${col(i)}1" s="${STYLE.head}" t="inlineStr"><is><t>${xml(h)}</t></is></c>`).join('')}</row>${rows.map((r, i) => line(r, i + 2)).join('')}${sum ? line(sum, rows.length + 2, true) : ''}</sheetData><autoFilter ref="A1:${last}${rows.length + 1}"/></worksheet>`;
  }
  const font = more => `<font>${more}<sz val="11"/>${more ? '<color rgb="FFFFFFFF"/>' : ''}<name val="Leelawadee UI"/></font>`; // ຟອນລາວທີ່ມີໃນ Windows
  const xf = (num, f, fill) => `<xf numFmtId="${num}" fontId="${f}" fillId="${fill}" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>`;
  const styles = `${HEAD}<styleSheet ${MAIN}><numFmts count="2"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/><numFmt numFmtId="165" formatCode="yyyy\\-mm\\-dd\\ hh:mm"/></numFmts><fonts count="3">${font('')}${font('<b/>')}<font><b/><sz val="11"/><name val="Leelawadee UI"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF5B5FEF"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7">${xf(0, 0, 0)}${xf(0, 1, 2)}${xf(164, 0, 0)}${xf(165, 0, 0)}${xf(3, 0, 0)}${xf(3, 2, 0)}${xf(0, 2, 0)}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = b => { let c = ~0; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  /* ZIP ແບບບໍ່ບີບອັດ */
  function zip(files) {
    const text = new TextEncoder(), parts = [], index = []; let at = 0;
    const rec = (size, fill) => { const v = new DataView(new ArrayBuffer(size)); fill((o, x) => v.setUint16(o, x, true), (o, x) => v.setUint32(o, x, true)); return new Uint8Array(v.buffer); };
    for (const [path, body] of files) {
      const name = text.encode(path), data = text.encode(body), sum = crc(data);
      const info = (o, u2, u4) => { u2(o, 20); u2(o + 8, 0x21); u4(o + 10, sum); u4(o + 14, data.length); u4(o + 18, data.length); u2(o + 22, name.length); };
      index.push(rec(46, (u2, u4) => { u4(0, 0x02014b50); u2(4, 20); info(6, u2, u4); u4(42, at); }), name);
      parts.push(rec(30, (u2, u4) => { u4(0, 0x04034b50); info(4, u2, u4); }), name, data); at += 30 + name.length + data.length;
    }
    const size = index.reduce((n, b) => n + b.length, 0);
    return [...parts, ...index, rec(22, (u2, u4) => { u4(0, 0x06054b50); u2(8, files.length); u2(10, files.length); u4(12, size); u4(16, at); })];
  }
  return (name, heads, rows, sum) => {
    const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.', part = (p, t) => `<Override PartName="/xl/${p}.xml" ContentType="${type}${t}+xml"/>`, link = (id, t, to) => `<Relationship Id="rId${id}" Type="${REL}/${t}" Target="${to}"/>`, links = x => `${HEAD}<Relationships xmlns="${NS}package/2006/relationships">${x}</Relationships>`;
    const tab = xml(name.replace(/[[\]:*?/\\']/g, ' ').slice(0, 31));
    return new Blob(zip([
      ['[Content_Types].xml', `${HEAD}<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${part('workbook', 'sheet.main')}${part('worksheets/sheet1', 'worksheet')}${part('styles', 'styles')}</Types>`],
      ['_rels/.rels', links(link(1, 'officeDocument', 'xl/workbook.xml'))],
      ['xl/workbook.xml', `${HEAD}<workbook ${MAIN} xmlns:r="${REL}"><sheets><sheet name="${tab}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', links(link(1, 'worksheet', 'worksheets/sheet1.xml') + link(2, 'styles', 'styles.xml'))],
      ['xl/styles.xml', styles], ['xl/worksheets/sheet1.xml', sheet(heads, rows, sum)]
    ]), { type: type + 'sheet' });
  };
})();
