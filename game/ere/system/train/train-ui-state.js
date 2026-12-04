/**
 * @file 调教菜单的**瞬时 UI 状态**（#801）：最近执行的指令栏 + 系统提示行。
 *
 * == 为什么是模块级状态，不进存档 ==
 *
 * 这两样都是「这一次调教、这一屏」的交互态：
 *   - 最近执行 3 条：操作者的原话是「**这次调教**里想刷的数值快速来回执行」，
 *     换一场调教就该清空（`run_train` 初始化段调 `reset_train_ui()`）；
 *   - 系统提示：只活一屏（渲染一次即消费），存进存档毫无意义。
 *
 * `era.*` 的 tflag 表只在 beginTrain/endTrain 之间存在，且**没有空闲槽位可借**
 * （`yml/TFlag.yml` 的二级下标用满整个空间，见 `facade/game-train.js` 文件头
 * 的两处「调教外通道」先例）——这两样都不值得为它伪造一次调教期，故走模块级。
 *
 * == 按钮号段（操作者 2026-10-20 授权「你随意分配」） ==
 *
 *   - `109`：「打开全部指令」开关（`page-usercom.js` 的过滤行；与既有的
 *     100-108 / 112 / 990-999 均不撞，且 >100 不会被 `com_id()` 当指令序号）；
 *   - `200-202`：最近执行栏的三个按钮。**不能复用指令自己的 L_IDX**——
 *     引擎规定「两次 `era.input` 之间输出的按钮必须给不同快捷键」
 *     （重复会在控制台报错，只能靠 `config.disableWarning` 压掉），
 *     而最近栏本来就会与上方指令网格同时出现。故另开 200 起的三格号段，
 *     由 `train-loop.js` 在输入检查里翻译回指令号。
 *
 * == 去重语义 ==
 *
 * 同一指令连续执行 N 次只占**一格**（挪到队首）：玩家想「A→B→A→B」刷两条
 * 指令的数值时，最近栏应当稳定是 `[B, A]`，而不是被同一条的重复挤掉另一条。
 */

'use strict';

/** 最近执行栏保留的条数（操作者指定 3） */
const MAX_RECENT = 3;

/** 最近执行栏的按钮号基数（200/201/202） */
const RECENT_BASE = 200;

/** 最近执行过的指令号（队首 = 最近一次；最多 MAX_RECENT 条，去重） */
let recent = [];

/** 待显示的系统提示（渲染一次即清空；空串 = 无提示） */
let hint = '';

/**
 * 【2026-10-25 修】上一次画菜单时的可执行集，与它的「语境键」。
 *
 * 亮绿（`FRESH_COMMAND_COLOR`）的语义是「**这一屏比上一屏新多出来**的指令」。
 * 求差必须同一个执行语境才算数：交代助手 [902] / 对换调教 [912] 会改变
 * target/player/assi/assiplay，切过去再切回来时，整面菜单都不在上一屏的集合里
 * ——照旧求差就会把「本来就会的」全染成新解锁（操作者报的「点完交代助手再回来
 * 一片绿」）。所以语境键一变就清空基线：切过去的那一屏、切回来的那一屏都不高亮。
 */
let last_usable = null;
let last_ctx = null;

/** 调教开局清空（`run_train` 初始化段调用）。 */
function reset_train_ui() {
  recent = [];
  hint = '';
  last_usable = null; // 新一场调教的第一屏没有「上一屏」可比
  last_ctx = null;
}

/**
 * 本屏「新解锁」的指令集：只有语境键相同才与上一屏求差。
 * @param {number[]} usable 本屏可执行指令（扫描层结论）
 * @param {string} ctx 语境键（由调用方拼 target/player/assi/assiplay）
 * @returns {Set<number>} 需要染亮绿的指令号
 */
function fresh_since(usable, ctx) {
  const fresh = new Set();
  if (last_usable !== null && last_ctx === ctx) {
    for (const id of usable) {
      if (!last_usable.has(id)) fresh.add(id);
    }
  }
  last_usable = new Set(usable);
  last_ctx = ctx;
  return fresh;
}

/**
 * 记一条刚执行成功的指令（去重 → 挪到队首 → 截断）。
 * @param {number} id 指令号（SELECTCOM 侧）
 */
function record_recent(id) {
  if (!Number.isInteger(id) || id < 0) return;
  recent = [id, ...recent.filter((x) => x !== id)].slice(0, MAX_RECENT);
}

/** @returns {number[]} 最近执行栏的指令号（队首最近），副本 */
function recent_ids() {
  return recent.slice();
}

/**
 * 玩家输入的按钮号 → 最近栏下标（不在 200-202 内返回 -1）。
 * @param {number} acc `era.input()` 的返回值
 * @returns {number}
 */
function recent_index(acc) {
  const i = acc - RECENT_BASE;
  return i >= 0 && i < MAX_RECENT ? i : -1;
}

/**
 * 按下标取最近栏里的指令号。
 * @param {number} i 0-2
 * @returns {number|undefined} 该格为空时 undefined
 */
function recent_at(i) {
  return recent[i];
}

/**
 * 设置一条系统提示（下一次画菜单时显示一行）。
 * @param {string} text
 */
function set_hint(text) {
  hint = String(text ?? '');
}

/**
 * 取走系统提示（**读一次即消费**——渲染即清空，避免连续几屏都挂着同一条）。
 * @returns {string} 无提示时为空串
 */
function take_hint() {
  const h = hint;
  hint = '';
  return h;
}

module.exports = {
  MAX_RECENT,
  RECENT_BASE,
  fresh_since,
  recent_at,
  recent_ids,
  recent_index,
  record_recent,
  reset_train_ui,
  set_hint,
  take_hint,
};
