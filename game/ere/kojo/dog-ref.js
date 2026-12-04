'use strict';
/**
 * @file 兽奸口上（dog_kojo_*）动态称呼槽。
 *
 * 1. 分档（每次打印台词时实时求值）：
 *    - 高：兽奸经验 `exp:<cid>:56 >= 20`，或（淫乱 `talent:76` 或 牝犬 `talent:136`）且 屈服刻印
 *      `mark:<cid>:2 >= 3`；
 *    - 中：`exp >= 5` 或 `mark >= 2`；
 *    - 低：其余（初见、抗拒期、未加入角色、表未初始化）。
 *
 * 2. 语气词表 3×3（词全部取自原口上池既有说法，避免自创词接不上句）：
 *    - `tender` （慈爱系，K0/K15）：  野狗 / 狗狗 / 狗狗大人
 *    - `haughty`（高傲系，K3/K9/K14/K903）：畜生 / 笨狗 / 小狗狗
 *    - `neutral`（叙事/通用，默认）：  野狗 / 大狗 / 狗狗
 *
 * 3. 只读：口上属表现层，同一回合可能多次求值，槽内不得写任何状态（不碰 cflag / exp / talent），
 *    否则污染状态机与存档确定性。
 *
 * 4. 每处引擎读取都包 try/catch：角色未加入或表未建时，引擎读 `data.x[cid]` 会抛
 *    `TypeError: Cannot read properties of undefined`（本项目在失神 tcvar 上踩过），
 *    槽是用来拼台词的，宁可回落低档也不能把异常冒到表现层。
 */

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');

/** 兽奸经验编号（Exp.yml:56 兽奸经验） */
const EXP_BEAST = 56;

/**
 * 兼具数组下标 [0,1,2] 与具名属性 {low, mid, high} 的只读档位表
 * @param {string} low
 * @param {string} mid
 * @param {string} high
 */
function create_style_tiers(low, mid, high) {
  const entry = [low, mid, high];
  entry.low = low;
  entry.mid = mid;
  entry.high = high;
  return Object.freeze(entry);
}

/** 3 语气 × 3 档位称呼表 */
const STYLES = Object.freeze({
  tender: create_style_tiers('野狗', '狗狗', '狗狗大人'),
  haughty: create_style_tiers('畜生', '笨狗', '小狗狗'),
  neutral: create_style_tiers('野狗', '大狗', '狗狗'),
});

/** 支持的语气名 */
const STYLE_NAMES = Object.freeze(Object.keys(STYLES));

/**
 * 按角色当前状态取「对上场那条狗」的称呼
 * @param {number} [cid] 角色编号，默认当前调教对象
 * @param {'tender'|'haughty'|'neutral'|string} [style='neutral'] 语气
 * @returns {string}
 */
function dog_ref(cid = era_flag.target, style = 'neutral') {
  const id = typeof cid === 'number' && Number.isFinite(cid) ? cid : 0;
  const table =
    typeof style === 'string' && Object.prototype.hasOwnProperty.call(STYLES, style)
      ? STYLES[style]
      : STYLES.neutral;

  let exp_beast = 0;
  try {
    exp_beast = Number(era.get(`exp:${id}:${EXP_BEAST}`)) || 0;
  } catch (_) {
    exp_beast = 0;
  }

  let talent_lewd = 0;
  try {
    talent_lewd = Number(era.get(`talent:${id}:76`)) || 0;
  } catch (_) {
    talent_lewd = 0;
  }

  let talent_bitch = 0;
  try {
    talent_bitch = Number(era.get(`talent:${id}:136`)) || 0;
  } catch (_) {
    talent_bitch = 0;
  }

  let mark_submit = 0;
  try {
    mark_submit = Number(era.get(`mark:${id}:2`)) || 0;
  } catch (_) {
    mark_submit = 0;
  }

  if (exp_beast >= 20 || ((talent_lewd >= 1 || talent_bitch >= 1) && mark_submit >= 3)) {
    return table[2];
  }
  if (exp_beast >= 5 || mark_submit >= 2) {
    return table[1];
  }
  return table[0];
}

module.exports = {
  dog_ref,
  STYLES,
  STYLE_NAMES,
  EXP_BEAST,
};
