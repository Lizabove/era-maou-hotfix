/**
 * @file 调教菜单持续态查询。只读实际装备/药效，不把库存当成使用中。
 * COM 与 TEQUIP 并非同号：51/52、100/108 必须显式映射。
 */
const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { current_group, current_hole } = require('#/system/train/position-state');

// 沿用 menu-button.js「紫」的前景色；灰色不可行提示由调用方优先处理。
const ACTIVE_COMMAND_COLOR = '#c070c0';
const COMMAND_EQUIP = Object.freeze({
  6: 6,
  11: 11, 13: 13, 14: 14, 15: 15, 16: 16, 17: 17, 18: 18, 19: 19,
  43: 43, 44: 44, 45: 45, 46: 46, 47: 47, 49: 49,
  51: 21, 52: 22, 53: 53, 54: 54, 55: 55, 57: 57, 58: 58, 59: 59,
  88: 88, 89: 89, 100: 90, 108: 98,
  146: 146, 148: 148, 158: 158, 159: 159,
  163: 163, 164: 164, 165: 165, 168: 168,
});

function command_is_active(id, cid = era_flag.target) {
  const bit = COMMAND_EQUIP[id];
  return bit !== undefined && (era.get(`tequip:${cid}:${bit}`) || 0) !== 0;
}

/**
 * 持久体位读本角色字段；未建持久体位的移植动作只显示上次成功执行的局面。
 * 后者不写业务孔状态，不能让逆向动作错误满足 166/167 的目标 V 孔前提。
 */
function insertion_is_visible(cid) {
  if (current_group(cid) !== 0 && current_hole(cid) !== 0) return true;
  const last = era_flag.prevcom;
  const target = era_flag.target;
  const player = era_flag.player;
  if ([24, 25, 155, 156, 157, 160, 161, 162, 65].includes(last)) {
    return cid === target || cid === player;
  }
  // 侵犯助手：MASTER 与 ASSI；当前 TARGET 只是协助方。
  if (last === 62) return cid === 0 || (era_flag.assi >= 0 && cid === era_flag.assi);
  if (last === 64) {
    const has_insert = [40, 41].some((slot) =>
      [1, 2].includes(era.get(`tflag:${slot}`) || 0),
    );
    return cid === target && has_insert;
  }
  // 旧高级体位由 source-check 的插着不拔旗承载；56 自慰不属于插入。
  return cid === target && (era.get('tflag:60') || 0) === 1 &&
    [20, 21, 22, 23, 26, 27, 28, 29, 34, 36, 120, 121,
      128, 129, 130, 131, 132, 133, 134, 136, 137,
      140, 141, 142, 143, 144, 145, 166, 167].includes(last);
}

module.exports = {
  ACTIVE_COMMAND_COLOR, COMMAND_EQUIP, command_is_active, insertion_is_visible,
};
