/**
 * @file 调教者与目标的体格/性别三态判定公共助手（WO-V108-ANATOMY-KOJO）。
 *
 * 统一供全库口上与加厚层调用，避免各自硬编码 `talent:0` 忽略 `era_flag.player`（助手上阵），
 * 以及避免无茎女魔王 / 持假阳具女魔王触发男性器官与射精描写穿帮。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');

function era0(key) {
  const v = era.get(key);
  return typeof v === 'number' ? v : 0;
}

/**
 * 当前实际执行调教者（`era_flag.player`）的器官三态：
 * - `'penis'`  ：男/扶她真茎（talent:121 || talent:122）
 * - `'dildo'`  ：无真茎但持有假阳具（item:4 !== 0）
 * - `'female'` ：无真茎且无假阳具（纯女女态）
 * @param {number} [cid=era_flag.player]
 * @returns {'penis'|'dildo'|'female'}
 */
function player_rod_mode(cid = era_flag.player) {
  const pid = typeof cid === 'number' && cid >= 0 ? cid : 0;
  if (era0(`talent:${pid}:121`) !== 0 || era0(`talent:${pid}:122`) !== 0) {
    return 'penis';
  }
  if (era0('item:4') !== 0) {
    return 'dildo';
  }
  return 'female';
}

/** 当前调教者是否有真实阴茎（男/扶她） */
function player_has_penis(cid = era_flag.player) {
  return player_rod_mode(cid) === 'penis';
}

/** 当前调教者是否处于无真茎但持假阳具状态 */
function player_has_dildo(cid = era_flag.player) {
  return player_rod_mode(cid) === 'dildo';
}

/** 当前受训目标是否为男性（talent:122） */
function target_is_male(cid = era_flag.target) {
  const tid = typeof cid === 'number' && cid >= 0 ? cid : 0;
  return era0(`talent:${tid}:122`) !== 0;
}

/** 当前是否由助手执行调教 */
function is_assiplay() {
  return era_flag.assiplay === 1;
}

module.exports = {
  is_assiplay,
  player_has_dildo,
  player_has_penis,
  player_rod_mode,
  target_is_male,
};
