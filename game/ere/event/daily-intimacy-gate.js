/**
 * @file 魔王城日常四阶破冰门禁、未陷落好感软顶与焦点主力加权（Stage 1，零新存档槽）。
 *
 * 阶段定义（纯只读计算，直接读取既有槽位）：
 *   - Tier 0 初俘戒备期：非原生直属眷属/召唤魔物且未陷落，且 `cflag:10 < 1` 或（`mark:2 < 1` 且 `cflag:2 < 100`）；
 *   - Tier 1 破冰松动期：已亲手调教 ≥ 1 次，且满足 `mark:2 >= 1` 或 `cflag:2 >= 100`；
 *   - Tier 2 调教深化期：已亲手调教 ≥ 2 次且已破冰，且 `mark:3 <= 1`（供 Stage 2 暗室/精粹复用）；
 *   - Tier 3 陷落眷属期：原生直属眷属（露露姆/亲生魔裔）、召唤魔物，或已取得【爱慕(85)】/【淫乱(76)】。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { is_inner_circle, is_summoned_monster } = require('#/chara/chara-category');

/** 未陷落角色通过日常事件可获得的最高好感度软顶 */
const DAILY_UNFALLEN_FAVOR_CAP = 600;

/**
 * 计算角色在魔王城内的日常亲密/破冰阶段（0..3）。
 * @param {number} cid 角色 ID
 * @returns {0|1|2|3}
 */
function get_castle_intimacy_tier(cid) {
  if (!(cid > 0)) return 0;
  if (
    is_inner_circle(cid) ||
    is_summoned_monster(cid) ||
    (era.get(`talent:${cid}:85`) || 0) === 1 ||
    (era.get(`talent:${cid}:76`) || 0) === 1
  ) {
    return 3;
  }
  const train_cnt = era.get(`cflag:${cid}:10`) || 0;
  const submit_mark = era.get(`mark:${cid}:2`) || 0;
  const rebel_mark = era.get(`mark:${cid}:3`) || 0;
  const favor = era.get(`cflag:${cid}:2`) || 0;
  if (train_cnt < 1 || (submit_mark < 1 && favor < 100)) {
    return 0;
  }
  if (train_cnt >= 2 && rebel_mark <= 1) {
    return 2;
  }
  return 1;
}

/**
 * 判定角色是否允许触发熟稔类城务/羁绊/互动日常。
 * @param {number} cid 角色 ID
 * @param {{ minTier?: number, maxRebel?: number }} [opts]
 * @returns {boolean}
 */
function can_trigger_castle_daily(cid, { minTier = 1, maxRebel = 1 } = {}) {
  const tier = get_castle_intimacy_tier(cid);
  if (tier < minTier) return false;
  if (tier < 3 && (era.get(`mark:${cid}:3`) || 0) > maxRebel) return false;
  return true;
}

/**
 * 发放日常事件好感度（对未陷落角色应用 DAILY_UNFALLEN_FAVOR_CAP 软顶）。
 * @param {number} cid 角色 ID
 * @param {number} rawDelta 原始好感增量
 * @returns {{ applied: number, capped: boolean }}
 */
function apply_daily_favor(cid, rawDelta) {
  const delta = Math.floor(Number(rawDelta) || 0);
  if (!(cid > 0) || delta <= 0) return { applied: 0, capped: false };
  if (get_castle_intimacy_tier(cid) >= 3) {
    era.add(`cflag:${cid}:2`, delta);
    return { applied: delta, capped: false };
  }
  const cur = era.get(`cflag:${cid}:2`) || 0;
  if (cur >= DAILY_UNFALLEN_FAVOR_CAP) {
    return { applied: 0, capped: true };
  }
  const applied = Math.min(delta, DAILY_UNFALLEN_FAVOR_CAP - cur);
  era.add(`cflag:${cid}:2`, applied);
  return { applied, capped: cur + applied >= DAILY_UNFALLEN_FAVOR_CAP };
}

/**
 * 计算角色作为「焦点主力」的日常导演优先分（供 100 天聚焦 4~6 人调度）。
 * @param {number} cid 角色 ID
 * @returns {number}
 */
function get_focus_priority_score(cid) {
  if (!(cid > 0)) return 0;
  let score = 0;
  if ((era.get(`cflag:${cid}:700`) || 0) > 0) score += 40;
  const last_target = era.get('flag:1') || 0;
  const last_assi = era.get('flag:2') || 0;
  if (
    era_flag.target === cid ||
    last_target === cid ||
    era_flag.assi === cid ||
    last_assi === cid
  ) {
    score += 30;
  }
  const train_cnt = era.get(`cflag:${cid}:10`) || 0;
  score += Math.min(20, train_cnt * 4);
  if (get_castle_intimacy_tier(cid) >= 1) score += 10;
  return score;
}

module.exports = {
  DAILY_UNFALLEN_FAVOR_CAP,
  apply_daily_favor,
  can_trigger_castle_daily,
  get_castle_intimacy_tier,
  get_focus_priority_score,
};
