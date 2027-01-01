'use strict';
/* ຊື່ວັກຊີນ, ໃຊ້ຮ່ວມກັນລະຫວ່າງລະບົບຂອງຮ້ານ (app.js) ແລະ ໜ້າຂອງລູກຄ້າ (pet.js) */
{
const plain = s => s.normalize('NFKC').replace(/\s+/g, '').toLowerCase(); // ຄືກັບ plain ໃນ app.js
/* ຊື່ວັກຊີນທີ່ຂຽນຕ່າງກັນ ແຕ່ເປັນອັນດຽວກັນ: ນັບ ແລະ ສະແດງເປັນຊື່ດຽວ. ຂໍ້ມູນທີ່ບັນທຶກໄວ້ບໍ່ປ່ຽນ. ທຽບໂດຍບໍ່ສົນໃຈຍະຫວ່າງ, ວັນນະຍຸດ ແລະ ລຳດັບຂອງຊື່ທີ່ຂັ້ນດ້ວຍ +.
   ເພີ່ມຊື່ໃໝ່: [ຊື່ທີ່ສະແດງ, ...ຊື່ອື່ນທີ່ເປັນອັນດຽວກັນ] */
const VAC_NAMES = [['ວັກຊີນກັນວໍ້', 'ກັນວໍ້', 'ວັກກັນວໍ້', 'ວັກຊີນວໍ້'], ['ເຕົ້າຮົມເລືອດ+ປາກເປື່ອຍວົງເລັບ', 'ເຕົ້າຮົມເລືອດ+ປາກເປື່ອຍວົງເລົບ']];
const vacKey = s => plain(s).replace(/[\u0EC8-\u0ECB]/g, '').split('+').sort().join('+');
const vacSame = new Map(VAC_NAMES.flatMap(names => names.map(n => [vacKey(n), names[0]])));
const shotName = v => v.kind === 'vaccine' && vacSame.get(vacKey(v.name)) || v.name.trim();
window.VACCINES = { vacKey, vacSame, shotName };
}
