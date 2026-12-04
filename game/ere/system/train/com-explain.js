/**
 * @file 「这条指令为什么不能实行」的统一解释器（#801）。
 *
 * == 它解决什么 ==
 *
 * 「打开全部指令」开启后，菜单会把**已实现但当前不可行**的指令也画出来并置灰。
 * 玩家点灰按钮时，本模块按 `train-loop.js` 的 `scan_usable_commands` **同一顺序**
 * 复判一条指令，返回第一条不满足的理由（玩家可读中文）；全部通过则返回 null。
 *
 * == 判定顺序（必须与 `scan_usable_commands` 逐条同序） ==
 *
 *   1. 无实现（`com_family.has`）        → 「这条指令还没有实现」
 *   2. 拘束黑名单（`restraint_block_reason`）
 *   3. 体位互斥（`position_block_reason`）
 *   4. 3P 部位互斥（`site_conflict_reason`）
 *   5. 训练过滤器（`genre_filter_reason`）
 *   6. 对象的手（`hands_blocked_reason`）
 *   7. 对象的脚（`legs_blocked_reason`）
 *   8. 野外 PLAY（`outdoor_block_reason`）
 *   9. 指令自身的可用性检查（`com_able_family`，理由由 `able-reason` 通道采集）
 *
 * **顺序不能改**：`scan_usable_commands` 是「撞到第一条硬挡就 `continue`」，
 * 玩家在菜单里看到的那条「不行」就是顺序上的第一条。解释器报第二条会与
 * 真实门不符（铁律 6「门与实现必须同源」的延伸：**提示也要与门同源**）。
 *
 * == 与「实行值不足」的关系 ==
 *
 * `FLAG:25` 位 5（显示实行值不足的指令）开启时，扫描层会给失败者补一次
 * `TFLAG:実行値BOUNS = 1000` 的复判，**只被实行值门挡住的指令因而仍算可用**。
 * 那种情况下菜单根本不置灰、也不会走到本模块 —— 所以本模块**不复刻**第二遍
 * 加成（复刻了反而会把「可用」误报成「不可用」）。
 *
 * == 纯读 ==
 *
 * 本模块只求值、不写任何 `era.*` 状态（`deny/begin_reason/take_reason` 是模块级
 * 变量，不进存档）。可安全地在渲染路径与输入路径各调一次。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const {
  com_able_family,
  com_family,
} = require('#/system/train/com-family');
const { begin_reason, take_reason } = require('#/system/train/able-reason');
const { read_train_name } = require('#/system/train/train-name');
const { get_adv_com } = require('#/system/train/com-adv');
const {
  hands_blocked_reason,
  legs_blocked_reason,
  restraint_block_reason,
} = require('#/system/train/restraint');
const { position_block_reason } = require('#/system/train/position-state');
const { site_conflict_reason } = require('#/system/train/com-assistant');
const { genre_filter_reason } = require('#/system/train/filter-genre');
const { outdoor_block_reason } = require('#/system/train/play-limit');
// 【0.5.0 需求 4 补丁 2026-10-25】实行值门（执行前表 / 函数体内判定段）
const { extra_exec_gate_reason } = require('#/system/train/exec-value-extra');
const exec_gate = require('#/system/train/exec-gate');

/** 判定体返回 0 但没登记理由时的兜底文案（说明该号的 able 还没接 deny） */
const FALLBACK_REASON = '前置条件不满足（这条指令现在做不了）';

/**
 * 求一条指令「现在为什么做不了」。
 *
 * @param {number} id 指令号（L_I 侧；`DECLARED_TRAIN_IDS` / 高级 COM 均可）
 * @param {number} [cid] 调教对象（缺省 `era_flag.target`，与扫描层一致）
 * @returns {Promise<string|null>} 理由；可实行时 null
 */
async function explain_command(id, cid = era_flag.target) {
  if (!com_family.has(id)) {
    return '这条指令还没有实现';
  }
  // —— 以下八条与 scan_usable_commands 的硬挡逐条同序 ——
  const restraint = restraint_block_reason(id, cid);
  if (restraint !== null) return restraint;
  const position = position_block_reason(id, cid);
  if (position !== null) return position;
  const site = site_conflict_reason(id);
  if (site !== null) return site;
  const genre = genre_filter_reason(id);
  if (genre !== null) return genre;
  const hands = hands_blocked_reason(id, cid);
  if (hands !== null) return hands;
  const legs = legs_blocked_reason(id, cid);
  if (legs !== null) return legs;
  const outdoor = outdoor_block_reason(id, cid);
  if (outdoor !== null) return outdoor;

  // —— 指令自身的可用性检查：理由由 deny 通道采集 ——
  begin_reason();
  let able;
  try {
    able = await com_able_family.call(id, { whenMissing: 1 });
  } catch (e) {
    take_reason(); // 异常路径清掉残留，避免污染下一次判定
    throw e;
  }
  const reason = take_reason();
  if (able === 0) return reason || FALLBACK_REASON;

  // —— 实行值门（【0.5.0 需求 4 补丁 2026-10-25】与 scan_usable_commands 同序）——
  //   扫描层在 able 之后还判两道：① `exec-value-extra` 的执行前表；② 函数体内
  //   判定段（`exec_gate.probe`）。理由文案与执行时的判定行同形：
  //   `顺从Lv2(8) + 欲望Lv3(12) = 20 < 实行值45`。
  const extra = await extra_exec_gate_reason(id);
  if (extra !== null) return extra;
  if (exec_gate.has_probe(id)) {
    const gate = await exec_gate.probe(id);
    if (gate && !gate.pass) {
      return gate.text || `实行值 ${gate.value} < ${gate.threshold}`;
    }
  }
  return null;
}

/**
 * 指令的**显示名**（与菜单标签尽量同源）。
 *
 * 优先级：升格名（`trainalias` 覆盖层）→ 静态名（`traincommandname`）→
 * 「指令 n」兜底。这里不复刻 `page-usercom.js` 的 64 复合拼接（那条只在
 * 64 的合成分支用），名字只为让提示读得通，不承担按钮正文职责。
 *
 * @param {number} id 指令号
 * @returns {Promise<string>}
 */
async function command_display_name(id) {
  let name = '';
  try {
    name = read_train_name(await get_adv_com(id));
  } catch {
    name = '';
  }
  if (!String(name).trim()) {
    name = era.get(`traincommandname:${id}`) ?? '';
  }
  const trimmed = String(name).trim();
  return trimmed.length > 0 ? trimmed : `指令 ${id}`;
}

/**
 * 拼好的**系统提示行**：`【无法执行】名字：理由`（可实行时返回 null）。
 *
 * 菜单（`page-usercom.js`）与回合循环（`train-loop.js`）共用这一处格式，
 * 保证「灰按钮点击」与「最近栏点击」两种入口打印出同一句话。
 *
 * @param {number} id 指令号
 * @param {number} [cid]
 * @returns {Promise<string|null>}
 */
async function explain_command_text(id, cid = era_flag.target) {
  const reason = await explain_command(id, cid);
  if (reason === null) return null;
  const name = await command_display_name(id);
  return `【无法执行】${name}：${reason}`;
}

module.exports = {
  FALLBACK_REASON,
  command_display_name,
  explain_command,
  explain_command_text,
};

