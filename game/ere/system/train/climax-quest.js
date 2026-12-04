/**
 * @file 悬赏 42「初尝极乐」的绝顶判定（2026-10-25 修）。
 *
 * == 背景（真 bug）==
 * 原判定写在 SOURCE_CHECK handler 的**开头**，读 `nowex:${cid}:0-4,7`。
 * 但 `nowex` 是 `ex_check_up()` 在 handler **中段**才写入的，且每回合开始
 * 由 `clear_nowex_all()` 清零 ⇒ 开头读到的永远是 0，任务永远触发不了。
 * 修法：把判定抽到本模块，在两处 `await ex_check_up()` **之后**调用
 * （手动调教 SOURCE_CHECK 与自动调教 SOURCE_CHECK_AUTO 各一处）。
 *
 * == 判定口径 ==
 * 只看**目标自己**的绝顶轴：`nowex` 的 0 阴核 / 1 私处 / 2 肛门 / 3 乳房 /
 * 4 局部 / 7 尿道。5（绝顶数合计）与 6（射精）是别的计数，不算「她绝顶」。
 */

'use strict';

const era = require('#/era-electron');

/** 目标绝顶的 NOWEX 轴（与 `ex_check_up` 写入口径一致） */
const CLIMAX_AXES = Object.freeze([0, 1, 2, 3, 4, 7, 8]);

/**
 * 本回合目标是否绝顶过。
 * @param {number} cid 调教目标
 * @returns {boolean}
 */
function peaked(cid) {
  return CLIMAX_AXES.some((k) => (era.get(`nowex:${cid}:${k}`) || 0) > 0);
}

/**
 * 绝顶过就上报悬赏事件（climax_once）。**必须在 ex_check_up() 之后调**。
 * @param {number} cid 调教目标
 * @returns {Promise<boolean>} 是否上报
 */
async function report_climax_once(cid) {
  if (!peaked(cid)) return false;
  try {
    await require('#/system/quest-bus').quest_report('climax_once');
    return true;
  } catch (_) {
    return false; // 悬赏是增益层
  }
}

module.exports = { CLIMAX_AXES, peaked, report_climax_once };
