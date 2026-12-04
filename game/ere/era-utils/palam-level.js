/**
 * @file PALAMLV 常量与参数等级判定（默认 0,100,500,3000,10000,30000,60000,
 *     100000,150000,250000）；GETPALAMLV 是内建函数，palam_level 是其等价物。
 *
 * #44 首落于 page-train.js（PRINT_PALAM 条形），#45 起 source_check 一族
 * （欲情分档、耻情衰减、TFLAG:60 判断、参数描述）也要用，统一收进本模块。
 */

/** 参数等级阈值（含下界）：值达到 PALAMLV[n] 即为 LV n */
const PALAMLV = [
  0, 100, 500, 3000, 10000, 30000, 60000, 100000, 150000, 250000,
];

/**
 * GETPALAMLV 的等价物：值达到的最高等级（阈值含下界）。
 * @param {number} value
 * @returns {number}
 */
function palam_level(value) {
  let level = 0;
  while (level + 1 < PALAMLV.length && value >= PALAMLV[level + 1]) {
    level += 1;
  }
  return level;
}

module.exports = { PALAMLV, palam_level };

/**
 * AM `PALAM_LV(下标)`（阶梯取值的**反向查表**）。
 *
 * AM 里 `PALAM_LV(n)` 取「第 n 档的阈值」，且**下标可以越界**：
 * `DOWN_PALAMLV` 会拿 `PALAM_LV(lv - n)`（**可能为负**）去查
 * ⇒ AM 的表在负下标上给 0（表起于 0）。本函数照此钳制：
 * `<= 0 → PALAMLV[0]`、`>= 表长 → 末位`。
 *
 * @param {number} i 档位下标（可为负）
 * @returns {number}
 */
function palam_lv(i) {
  if (i <= 0) return PALAMLV[0];
  if (i >= PALAMLV.length) return PALAMLV[PALAMLV.length - 1];
  return PALAMLV[i];
}

/**
 * AM `@DOWN_PALAMLV(ARG, ARG:1)`（`FUNCTION_COM.ERB:4374-4400`）——
 * 「把值**按档下移 n 档**，并保留原值在该档内的百分比位置」。AM 原文：
 * ```erb
 * SIF GET_PALAMLV(ARG) <= 0 → RETURNF 0        ; 不足第一档 ⇒ 0
 * ARG:1 = MAX(ARG:1, 1)                        ; 档数至少 1
 * MEMO_PALAMLV = GET_PALAMLV(ARG)
 * MEMO_DIF   = PALAM_LV(MEMO_PALAMLV + 1) - PALAM_LV(MEMO_PALAMLV)
 * MEMO_DIF:1 = ARG - PALAM_LV(MEMO_PALAMLV)
 * ; 找最小的 LCOUNT（0..100）使 trunc(MEMO_DIF * LCOUNT / 100) >= MEMO_DIF:1
 * RETURNF PALAM_LV(MEMO_PALAMLV - ARG:1)
 *       + (PALAM_LV(MEMO_PALAMLV + 1 - ARG:1) - PALAM_LV(MEMO_PALAMLV - ARG:1)) * MEMO_PER / 100
 * ```
 * ⚠ 整数语义照 ERB：`/` 是整数除（此处量都非负，`Math.floor` 等价）。
 *
 * @param {number} v 原值
 * @param {number} n 下移档数（<=0 时按 1）
 * @returns {number}
 */
function down_palam_lv(v, n) {
  if (palam_level(v) <= 0) return 0; // AM `:4382-4383`
  const step = n > 0 ? n : 1;
  const lv = palam_level(v);
  const dif = palam_lv(lv + 1) - palam_lv(lv);
  const dif1 = v - palam_lv(lv);
  let per = 0;
  for (let i = 0; i <= 100; i += 1) {
    if (Math.floor((dif * i) / 100) >= dif1) {
      per = i;
      break;
    }
  }
  const base = palam_lv(lv - step);
  return base + Math.trunc(((palam_lv(lv + 1 - step) - base) * per) / 100);
}

/**
 * AM `@UP_PALAMLV(ARG, ARG:1)`（`FUNCTION_COM.ERB:4405-4432`）——
 * `DOWN_PALAMLV` 的**反向版**（按档上移）。
 *
 * ⚠ **与 DOWN 的一处不对称要照抄**：UP **没有** `GET_PALAMLV(ARG) <= 0 → 0` 那道守卫
 *   （AM `:4412-4415` 只留了被注释掉的「<=100 时 ×5」试验行）⇒ 不补。
 *
 * @param {number} v 原值
 * @param {number} n 上移档数（<=0 时按 1）
 * @returns {number}
 */
function up_palam_lv(v, n) {
  const step = n > 0 ? n : 1;
  const lv = palam_level(v);
  const dif = palam_lv(lv + 1) - palam_lv(lv);
  const dif1 = v - palam_lv(lv);
  let per = 0;
  for (let i = 0; i <= 100; i += 1) {
    if (Math.floor((dif * i) / 100) >= dif1) {
      per = i;
      break;
    }
  }
  const base = palam_lv(lv + step);
  return base + Math.trunc(((palam_lv(lv + 1 + step) - base) * per) / 100);
}

module.exports = {
  PALAMLV,
  palam_level,
  palam_lv,
  down_palam_lv,
  up_palam_lv,
};
