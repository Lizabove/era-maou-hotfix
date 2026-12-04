/**
 * @file 尿道系装备指令（146 导管 / 148 尿道振动棒）当回合卸除瞬态标记。
 *
 * 用途：
 *   - 区分「本回合为真实拔出/卸除」与「装载回合 / 离线覆盖率探针直调口上」；
 *   - 供 `com-urethra.js`（地文 B/A）、`kojo-system.js`（卸除口上分流）与
 *     `train-loop.js`（回合末清零）三方共用，零循环依赖。
 */
'use strict';

let _state = { cid: -1, com: -1, caliber: 0 };

/**
 * 记录本回合发生尿道装备卸除。
 * @param {number} cid 目标角色 ID
 * @param {number} com 指令号（146 或 148）
 * @param {number} [caliber=1] 卸除前的口径（146 恒为 1；148 为 2..6）
 */
function set_urethra_unequip(cid, com, caliber = 1) {
  _state = { cid, com, caliber: caliber || 1 };
}

/**
 * 判断当前回合是否为指定目标与指令的卸除动作。
 * @param {number} cid 目标角色 ID
 * @param {number} com 指令号
 * @returns {boolean}
 */
function is_urethra_unequip_turn(cid, com) {
  return _state.cid === cid && _state.com === com;
}

/**
 * 读取当前卸除瞬态快照。
 * @returns {{ cid: number, com: number, caliber: number }}
 */
function get_urethra_unequip() {
  return _state;
}

/** 清空卸除瞬态（每回合指令开始及回合末调用）。 */
function clear_urethra_unequip() {
  _state = { cid: -1, com: -1, caliber: 0 };
}

module.exports = {
  set_urethra_unequip,
  is_urethra_unequip_turn,
  get_urethra_unequip,
  clear_urethra_unequip,
};
