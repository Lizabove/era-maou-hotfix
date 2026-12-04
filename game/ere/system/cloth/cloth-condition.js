/**
 * @file 衣物的「状态标签」读写（Phase 3a）：`褪下 / 掀起 / 半脱 / 湿的 / 污的 / 闷热的`。
 *
 * 存储位置就是 Phase 2 的 12 槽（`cstr:cid:180-191`），格式 `名字/状态/…/`。
 * 本文件只动**状态段**，不碰名字段（名字由 `cloth-slots.ensure` 按 41/42 自愈）。
 *
 * == 为什么状态要落盘 ==
 *
 * `tflag:45`（弄脏掩码）只活在**一次调教之内**，`endTrain` 就删表（`cloth.js`
 * 文件头）。所以「这件是不是脏的、是不是被褪下来了」在两次调教之间**没有地方记**。
 * 槽是 CSTR，随存档走，正好补这个空档：尿床当场打 `污的`，调教后洗涤把它洗掉。
 *
 * == 边界 ==
 *
 * 本期状态只用于**显示与拒绝穿衣的提示**，不参与 `can_reach` 的判定
 * （判定仍看 40/41/42）。要让它参与判定，属 Phase 3b，先拍板。
 */

'use strict';

const {
  ensure,
  join_slot,
  read_raw,
  split_slot,
  write_raw,
} = require('#/system/cloth/cloth-slots');

/** 可累积的状态标签（顺序即显示顺序） */
const CONDITION_TAGS = ['褪下', '掀起', '半脱', '湿的', '污的', '闷热的'];

/** 取某槽的状态数组（会先 ensure，保证名字段是最新的） */
function states_of(cid, key) {
  ensure(cid);
  return split_slot(read_raw(cid, key)).states;
}

/**
 * has_state：某槽有没有某个状态。
 * @param {number} cid 角色 ID
 * @param {string} key 槽 key（`panty`/`lower`/`special`…）
 * @param {string} tag 状态标签
 * @returns {boolean}
 */
function has_state(cid, key, tag) {
  return states_of(cid, key).includes(tag);
}

/**
 * add_state：加一个状态（已有则不重复）。没名字的槽不加（空槽没有「状态」可言）。
 * @returns {boolean} 是否真的写了
 */
function add_state(cid, key, tag) {
  ensure(cid);
  const { name, states } = split_slot(read_raw(cid, key));
  if (!name) return false;
  if (states.includes(tag)) return false;
  write_raw(cid, key, join_slot(name, [...states, tag]));
  return true;
}

/**
 * remove_state：去掉一个状态。
 * @returns {boolean} 是否真的写了
 */
function remove_state(cid, key, tag) {
  ensure(cid);
  const { name, states } = split_slot(read_raw(cid, key));
  if (!name || !states.includes(tag)) return false;
  write_raw(cid, key, join_slot(name, states.filter((s) => s !== tag)));
  return true;
}

/**
 * clear_conditions：去掉某槽的全部「临时状态」（洗涤 / 重新穿好时用）。
 * @param {number} cid 角色 ID
 * @param {string} key 槽 key
 */
function clear_conditions(cid, key) {
  ensure(cid);
  const { name, states } = split_slot(read_raw(cid, key));
  if (!name) return;
  const kept = states.filter((s) => !CONDITION_TAGS.includes(s));
  if (kept.length !== states.length) {
    write_raw(cid, key, join_slot(name, kept));
  }
}

/**
 * clear_all：把 12 槽的临时状态全清（`wearing_cloth_all` 重算着装时调用）。
 * @param {number} cid 角色 ID
 */
function clear_all(cid) {
  for (const key of ['panty', 'bra', 'outer', 'lower', 'special']) {
    clear_conditions(cid, key);
  }
}

/** 状态后缀（显示用）：`·褪下·污的`；无状态回空串 */
function suffix(cid, key) {
  const states = states_of(cid, key).filter((s) => CONDITION_TAGS.includes(s));
  return states.map((s) => `·${s}`).join('');
}

module.exports = {
  CONDITION_TAGS,
  add_state,
  clear_all,
  clear_conditions,
  has_state,
  remove_state,
  states_of,
  suffix,
};
