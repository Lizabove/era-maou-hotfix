const era = require('#/era-electron');

/**
 * 角色的存档显示名（SAVESTR:x 的等价物；本作里 = 名前）。
 * 当 callname:${cid}:-1 为空字符串时，依次回退 callname:${cid}:-2 -> callname:${cid}:0 -> (cid === 0 ? '你' : '')。
 * @param {number} cid 角色 ID
 * @returns {string}
 */
function chara_callname(cid) {
  const nick = era.get(`callname:${cid}:-1`);
  if (nick && String(nick).trim() !== '') return nick;
  const base_nick = era.get(`callname:${cid}:-2`);
  if (base_nick && String(base_nick).trim() !== '') return base_nick;
  const full_name = era.get(`callname:${cid}:0`);
  if (full_name && String(full_name).trim() !== '') return full_name;
  return Number(cid) === 0 ? '你' : '';
}

/**
 * 角色的姓名（NAME:x 的等价物 = 名前）。
 * @param {number} cid 角色 ID
 * @returns {string}
 */
function chara_name(cid) {
  return chara_callname(cid);
}

/**
 * 角色的呼び名（CALLNAME:x 的等价物）。
 * @param {number} cid 角色 ID
 * @returns {string}
 */
function chara_nickname(cid) {
  const base_nick = era.get(`callname:${cid}:-2`);
  if (base_nick && String(base_nick).trim() !== '') return base_nick;
  return chara_callname(cid);
}

module.exports = { chara_callname, chara_name, chara_nickname };
