/**
 * @file 角色基础条组件：体力/气力条（life_bar/vital_bar）与槽条 progress
 * 格助手（射精/母乳/触手段共用）。
 *
 * 表现层（#74 决定的 BASE 条版）：引擎的百分比条 + (cur/max) 数值
 * + 状态标（printMultiColumns 的 progress 格）——
 *   - 语义值＝条内文字（体力/气力/射精（名）…）+ 条后文字 `(cur/max)`，
 *     读取层零解析直取（progress 格的条内/条后文字即全部语义，
 *     #212 起 `(cur/max)` 映射为 gauge{val, max}）；
 *   - 条形几何不进事件流（14/32 格字符条还是引擎百分比条都不影响语义值）；
 *   - 状态标（★濒死★ 等）与「避孕套使用中」缀在 (cur/max) 之后，玩家可见。
 *
 * 立绘分支不镜像（立绘开关开时条宽 14，且该分支渲染的是恒空条
 * ——显示缺陷，黄金样本第 48 行的 14 格空条即它，
 * 比对只取 val/max、不受影响）：条宽是纯表现，ere 侧恒 < 24——引擎
 * ProgressConfig 的 barWidth ≥ 24 会把条后文字列（el-col-0）整列藏掉，
 * 语义值必须玩家可见（#74 硬约束）。立绘开关本体（存档设置项）随设置票落表，
 * 届时只影响条宽、无语义面。
 *
 * **调教页缩条（#P1 立绘）**：`bar_width` 可选参数。调教页把两条从 16 缩到 13，
 * 右侧腾出约 240px 给「表情框」（`page-train.js` 的 TRAIN_BAR_WIDTH）。
 * 主菜单/角色信息页**不传**，保持 16——那里的条没有立绘要避让。
 *
 * **本地补强（非上游工单）**：体力条统一红色填充（LIFE_BAR_COLOR），
 * 气力条不传色、保持引擎默认蓝。颜色只走 config.color，不进语义值——
 * 读取层仍取 (cur/max)。
 *
 * 指定角色走显式参数 cid（TARGET 换出换入习语不移植，
 * ere 一律显式传参）；「末尾免改行」不承载——progress 格一行一条，
 * ere 一律显式传参）；「末尾免改行」第二参不承载——progress 格一行一条，
 * 调用点是 page-train.js 状态画面与 chara-info-title.js 角色信息块
 * （#596 起逐行，同行拼接的形状问题不再出现）。
 */

const era = require('#/era-electron');
const { pad_left } = require('#/utils/display-width'); // #577：对齐补位 NBSP 化

// 条宽（纯表现；< 24 的硬约束见文件头，与 page-train 参数条同取 16）
const BASE_BAR_WIDTH = 16;

/**
 * 体力条的填充色（本地补强：体力一律红、气力保持引擎默认蓝）。
 * 取 element-plus 的 danger 色，与进度条组件自身的默认 primary 蓝成对。
 */
const LIFE_BAR_COLOR = '#f56c6c';

/**
 * 基础槽条的 progress 格：`(cur/max)` 数值 + 可选缀文。
 *
 * @param {string} label 条内文字（体力/气力/射精（名）…；名字后的全角
 *   对齐衬垫是字符条时代的排版，progress 格由引擎排版，不镜像）
 * @param {number} cur 当前值（负值按 0 渲染——死亡分支的恒空条写法）
 * @param {number} max 上限
 * @param {{value_width?: number, suffix?: string, color?: string}} [options]
 *   value_width：数值右对齐宽（体力/气力条取 4；射精/母乳段
 *   无宽度规格取 0＝不填充）
 *   suffix：缀文（避孕套使用中 / ★濒死★…，缀在 (cur/max) 之后）
 *   color：填充色（CSS 色串，直通渲染层）；缺省不传，用引擎默认色
 */
function print_base_bar(
  label,
  cur,
  max,
  { value_width = 0, suffix = '', color, bar_width = BASE_BAR_WIDTH } = {},
) {
  const shown = Math.max(cur, 0);
  const value = pad_left(String(shown), value_width);
  era.printMultiColumns([
    {
      type: 'progress',
      percentage: max > 0 ? Math.min(100, (100 * shown) / max) : 0,
      inContent: label,
      outContent: `(${value}/${max})${suffix}`,
      config: {
        barWidth: bar_width,
        // 缺省色不写进 config：undefined 的 color 会覆盖掉引擎默认值
        ...(color === undefined ? {} : { color }),
      },
    },
  ]);
}

/**
 * life_bar：体力条。
 * MAXBASE:0 ≤ 0 时静默返回；濒死（< 500）/死亡（< 0）缀标。
 * @param {number} cid 角色 ID
 * @param {string} [prefix] 条内文字前缀（主菜单并排两名角色时用「目标 」/
 *   「助手 」区分；缺省空串，条内文字与调教状态画面一致）
 */
function life_bar(cid, prefix = '', bar_width = BASE_BAR_WIDTH) {
  const max = era.get(`maxbase:${cid}:0`) || 0;
  // MAXBASE:0 <= 0 → 无输出直接返回
  if (max <= 0) {
    return;
  }
  const cur = era.get(`base:${cid}:0`) || 0;
  // 死亡/濒死标（缀在数值后）
  let suffix = '';
  if (cur < 0) {
    suffix = '★死亡★';
  } else if (cur < 500) {
    suffix = '★濒死★';
  }
  // 体力条：数值右对齐宽 4、红色填充
  print_base_bar(`${prefix}体力`, cur, max, {
    value_width: 4,
    suffix,
    color: LIFE_BAR_COLOR,
    bar_width,
  });
}

/**
 * vital_bar：气力条。
 * MAXBASE:1 ≤ 0 时静默返回；气力 0（≤ 0）缀标。
 * @param {number} cid 角色 ID
 * @param {string} [prefix] 条内文字前缀（同 life_bar）
 */
function vital_bar(cid, prefix = '', bar_width = BASE_BAR_WIDTH) {
  const max = era.get(`maxbase:${cid}:1`) || 0;
  if (max <= 0) {
    return;
  }
  let cur = era.get(`base:${cid}:1`) || 0;
  if (cid === 0) {
    const over = era.get('cflag:0:9431') || 0;
    if (over > 0 && cur <= max) {
      cur = Math.min(Math.floor(max * 1.5), cur + over);
    }
  }
  print_base_bar(`${prefix}气力`, cur, max, {
    value_width: 4,
    suffix: cur <= 0 ? '★气力０★' : cid === 0 && cur > max ? '超载' : '',
    bar_width,
  });
}

module.exports = {
  BASE_BAR_WIDTH,
  LIFE_BAR_COLOR,
  life_bar,
  print_base_bar,
  vital_bar,
};
