/**
 * @file 全库 18 项装卸型器具的当回合卸除瞬态标记。
 *
 * 由 `train-loop.js` 在执行指令前后自动对比 tequip 快照（prev > 0 && curr === 0）写入，
 * 供 `kojo-system.js` 与 `kojo/unequip/index.js` 在真实卸除回合精准分流卸除口上，
 * 离线覆盖率门禁（verify-090）不置本标记，完全零影响。
 */
'use strict';

/** 全库 18 项装卸型道具/器具（指令号 === tequip 下标） */
const EQUIP_TOOL_IDS = Object.freeze([
  11, 13, 14, 15, 16, 17, 19,
  43, 44, 45, 46, 47, 49,
  146, 148, 163, 164, 165,
]);

const EQUIP_TOOL_SET = new Set(EQUIP_TOOL_IDS);

let _state = { cid: -1, com: -1, prevVal: 0 };

function is_equip_tool(com) {
  return EQUIP_TOOL_SET.has(com);
}

function set_equip_unequip(cid, com, prevVal = 1) {
  _state = { cid, com, prevVal: prevVal || 1 };
}

function is_equip_unequip_turn(cid, com) {
  return _state.cid === cid && _state.com === com;
}

function get_equip_unequip() {
  return _state;
}

function clear_equip_unequip() {
  _state = { cid: -1, com: -1, prevVal: 0 };
}

module.exports = {
  EQUIP_TOOL_IDS,
  is_equip_tool,
  set_equip_unequip,
  is_equip_unequip_turn,
  get_equip_unequip,
  clear_equip_unequip,
};
