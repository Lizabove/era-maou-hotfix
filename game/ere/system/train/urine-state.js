/**
 * @file 调教尿意轴与失禁判定单一真源：
 *   - 分指令尿意加成（膀胱压迫/强震/尿道系等）与 57 漏尿癖倍率
 *   - 绝顶失禁 + 高尿意降门槛 + 满槽强压迫溢漏的统一评估（供 emit_incontinence 与 pissing_ecst_check 共用）
 *   - tflag 通道：
 *       9387：本回合失禁档位（0..5，每回合初清零）
 *       9388：本回合失禁原因（0 无 / 1 绝顶失禁 / 2 憋胀压迫溢漏，每回合初清零）
 *       9389：本场高尿意口上提醒阶梯（0 未提醒 / 1 已提醒 ≥7500 / 2 已提醒 ≥9000；开场及排空归零）
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');

const TFLAG_INCONT_GRADE = 9387;
const TFLAG_INCONT_REASON = 9388;
const TFLAG_BLADDER_WARN_STEP = 9389;

/**
 * 指令对目标膀胱/尿意轴的额外压迫增量（不含回合自然基础 +300 / 利尿剂 +1500）。
 * 注意：COM 0（爱抚）等常规轻柔指令保持 0，确保既有 probe-com149-urine-axis 基线不变。
 */
const COM_URINE_BONUS = Object.freeze({
  10: 350, // 振动宝石
  12: 400, // 振动杖
  18: 300, // 淋浴（水声诱发尿意）
  20: 250, // 正常位
  21: 250, // 后背位
  22: 250, // 对面座位
  23: 250, // 背面座位
  34: 250, // 骑乘位
  40: 300, // 打屁股
  41: 300, // 鞭打
  46: 500, // 灌肠+肛塞
  48: 600, // 践踏
  49: 600, // 肛门电极
  81: 600, // 拳交
  83: 700, // 两穴拳交
  84: 700, // G点指抠
  120: 700, // 插入G点蹂躏
  121: 700, // 插入子宫口蹂躏
  136: 250, // 开脚屈曲位
  139: 600, // 手指插入尿道
  140: 600, // 尿道正常位
  141: 600, // 尿道后背位
  142: 600, // 尿道开脚屈曲位
  143: 600, // 尿道对面座位
  144: 600, // 尿道背面座位
  145: 600, // 尿道骑乘位
  146: 600, // 尿道导管
  147: 600, // 尿道探针
  148: 600, // 尿道振动棒
});

/**
 * 计算目标本回合末的尿意增量（仅用于非调教者目标）。
 * @param {number} cid
 * @param {number} comId
 * @returns {number}
 */
function calc_target_urine_gain(cid, comId) {
  const has_diuretic = Boolean(era.get(`tequip:${cid}:22`));
  const has_tal57 = Boolean(era.get(`talent:${cid}:57`));
  const base_gain = has_diuretic ? 1500 : 300;
  const com_bonus = COM_URINE_BONUS[comId] || 0;
  let gain = base_gain + com_bonus;
  if (has_tal57) {
    gain = Math.round(gain * 1.4);
  }
  return gain;
}

/**
 * 评估目标本回合是否发生失禁/漏尿及档位（0..5）。
 * 既 100% 兼容原有 TFLAG:29 × TEQUIP:22 × TALENT:57 五档矩阵，又接通 base:cid:11 尿意轴。
 *
 * @param {number} cid
 * @param {{ strong_stim?: boolean }} [opts]
 * @returns {{ grade: number, reason: number, urine: number, diuretic: boolean, tal57: boolean, orgasms: number }}
 */
function eval_incontinence(cid, opts = {}) {
  const orgasms = era.get('tflag:29') || 0;
  const diuretic = Boolean(era.get(`tequip:${cid}:22`));
  const tal57 = Boolean(era.get(`talent:${cid}:57`));
  const urine = era.get(`base:${cid}:11`) || 0;
  const com = era_flag.selectcom;

  // 本回合主动执行 COM 85 放尿，或已插导管自动导流时不重复判失禁
  if (com === 85 || Boolean(era.get(`tequip:${cid}:146`))) {
    return { grade: 0, reason: 0, urine, diuretic, tal57, orgasms };
  }

  let grade = 0;
  if (orgasms >= 7 && diuretic && tal57) {
    grade = 5;
  } else if ((orgasms >= 7 && diuretic) || (orgasms >= 5 && diuretic && tal57)) {
    grade = 4;
  } else if (
    (orgasms >= 7 && tal57) ||
    (orgasms >= 5 && diuretic) ||
    (orgasms >= 3 && diuretic && tal57)
  ) {
    grade = 3;
  } else if (
    (orgasms >= 5 && tal57) ||
    (orgasms >= 3 && diuretic) ||
    (orgasms >= 1 && diuretic && tal57)
  ) {
    grade = 2;
  } else if ((orgasms >= 3 && tal57) || (orgasms >= 1 && diuretic)) {
    grade = 1;
  }

  // 接通 base:11 尿意轴：高尿意显著降低绝顶失禁门槛
  if (orgasms >= 1) {
    if (urine >= 9000) {
      grade = Math.max(grade, tal57 ? 3 : 2);
    } else if (urine >= 6500) {
      grade = Math.max(grade, tal57 || orgasms >= 2 ? 2 : 1);
    }
  }

  // 满槽 / 极高尿意受强压迫刺激时，无需绝顶也会憋不住漏出
  const strong_pressure =
    (COM_URINE_BONUS[com] || 0) >= 350 || Boolean(opts.strong_stim);
  if (grade === 0) {
    if (urine >= 10000 && (strong_pressure || tal57)) {
      grade = tal57 ? 2 : 1;
    } else if (urine >= 8500 && tal57 && strong_pressure) {
      grade = 1;
    }
  }

  const reason = grade === 0 ? 0 : orgasms >= 1 ? 1 : 2;
  return { grade, reason, urine, diuretic, tal57, orgasms };
}

/**
 * 失禁档位对应的尿意槽回落值。
 * @param {number} grade
 * @returns {number}
 */
function urine_drop_after_leak(grade) {
  if (grade <= 0) return 0;
  if (grade === 1) return 2500;
  if (grade === 2) return 5500;
  return 10000;
}

module.exports = {
  TFLAG_INCONT_GRADE,
  TFLAG_INCONT_REASON,
  TFLAG_BLADDER_WARN_STEP,
  COM_URINE_BONUS,
  calc_target_urine_gain,
  eval_incontinence,
  urine_drop_after_leak,
};
