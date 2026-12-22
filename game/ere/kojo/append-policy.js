/**
 * @file 统一的 APPEND 余韵触发策略（所有 `kojo_append_after_*` 共用）。
 *
 * 规则：
 *   1. 插入系指令当回合不播余韵（延后至显式执行 `COM 74 拔出来` 时 100% 播放）。
 *   2. `COM 74 拔出来` 若存在本回合拔出记录，回溯原插入指令（无专属条目则回落基础体位）100% 播放。
 *   3. `COM 55 放置PLAY（什么都不做）` 优先 100% 播放上一条非插入指令 `prevcom` 的余韵；
 *      若 `prevcom` 无专属条目，则回落到 `APPEND[55]` 或通用余韵池（同样 100% 播放）。
 *   4. 其余非插入指令维持原概率（主口上已播 `tflag:9385 > 0` 时 35%；K20~K23 保留各自 CD+25%）。
 */
'use strict';

const era = require('#/era-electron');
const {
  is_insertion_com,
  group_of,
  INSERT_HOLE,
  base_com_for,
  current_group,
  get_pulled_out,
} = require('#/system/train/position-state');

function resolve_append_turn({ target, selectcom, prevcom, hasEntry } = {}) {
  const has = typeof hasEntry === 'function' ? hasEntry : () => false;

  // Case A: 显式拔出来（COM 74）
  if (selectcom === 74) {
    let po = get_pulled_out(target);
    if (!po && is_insertion_com(prevcom)) {
      const g = group_of(prevcom);
      const h = INSERT_HOLE[prevcom] || 0;
      po = {
        cid: target,
        com: prevcom,
        baseCom: base_com_for(g, h) || prevcom,
      };
    }
    if (!po) {
      return {
        mode: 'none',
        comId: null,
        force100: false,
        suppress: true,
        hasSpecific: false,
      };
    }
    const comId = has(po.com)
      ? po.com
      : po.baseCom && has(po.baseCom)
        ? po.baseCom
        : null;
    return {
      mode: 'pullout',
      comId,
      force100: true,
      suppress: false,
      hasSpecific: comId !== null,
    };
  }

  // Case B: 插入系当回合延后（等待显式拔出来）
  if (is_insertion_com(selectcom)) {
    return {
      mode: 'defer_insert',
      comId: null,
      force100: false,
      suppress: true,
      hasSpecific: false,
    };
  }

  // Case C: 放置PLAY / 什么都不做（COM 55）
  if (selectcom === 55) {
    const prevEligible =
      Number.isInteger(prevcom) &&
      prevcom >= 0 &&
      prevcom !== 55 &&
      prevcom !== 74 &&
      (!is_insertion_com(prevcom) || current_group(target) === 0);
    if (prevEligible && has(prevcom)) {
      return {
        mode: 'idle_prev',
        comId: prevcom,
        force100: true,
        suppress: false,
        hasSpecific: true,
      };
    }
    if (has(55)) {
      return {
        mode: 'idle_self',
        comId: 55,
        force100: true,
        suppress: false,
        hasSpecific: true,
      };
    }
    return {
      mode: 'idle_generic',
      comId: null,
      force100: true,
      suppress: false,
      hasSpecific: false,
    };
  }

  // Case D: 其他非插入指令
  const matched = has(selectcom);
  return {
    mode: 'normal',
    comId: matched ? selectcom : null,
    force100: false,
    suppress: false,
    hasSpecific: matched,
  };
}

function should_roll_pass(plan, rand_n) {
  if (plan && plan.force100) {
    return true;
  }
  return (era.get('tflag:9385') || 0) <= 0 || rand_n(100) < 35;
}

module.exports = {
  resolve_append_turn,
  should_roll_pass,
  is_insertion_com,
};
