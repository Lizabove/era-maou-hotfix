/**
 * @file 「不能实行的理由」采集通道（#801 打开全部指令 / 灰按钮点击提示）。
 *
 * == 为什么要有这一层 ==
 *
 * `com_able_family` 的每个可用性检查只返回 `0 / 1`（AM `@COM_ABLE<n>` 的
 * `RETURN 0` 语义），**失败原因在返回值里丢失**。本作要把「点了灰按钮 →
 * 告诉玩家为什么不行」做出来，就必须在判定发生的**那一刻**把理由记下来：
 * 判定体里每一条 `if (…) return 0;` 改成 `if (…) return deny('…');`，
 * `deny` 记下**第一条**失败理由并仍返回 `0`（**返回值语义与改写前完全一致**，
 * 任何既有调用点都不需要改）。
 *
 * == 使用约定（三句话） ==
 *
 *   1. 只有**可用性检查族**（`com_able_family.register` 的函数体）里写
 *      `deny(理由)`；普通指令实现（`com_family`）里不写。
 *   2. 理由用**玩家看得懂的中文**，不出现变量名/表名（写「对方是男人」，
 *      不写「TALENT:122」）。
 *   3. 一条判定体里可以有多处 `deny`，但**只有第一条**会被采用 ——
 *      与「依次判定、撞到第一条不满足就停」的语义同构。
 *
 * == 并发/串扰 ==
 *
 * 通道是模块级单变量。判定函数是**串行 await** 调用的（`scan_usable_commands`
 * 逐号 await、`explain_command` 一次只求一条），所以不存在交错。
 * 唯一要求：**读之前先 `begin_reason()`**（`explain_command` 已内建）。
 * 残留值对不读理由的调用点没有影响（`deny` 的返回值恒为 0）。
 *
 * == 与 `com_able_family` 的边界 ==
 *
 * 本文件**不 require 任何游戏模块**（纯状态），以免与 `com-family.js`
 * 形成循环依赖：`com-family.js` 是判定族的底座，各族模块都 require 它，
 * 而各族模块又要 require 本文件取 `deny`。
 */

'use strict';

/** 本次判定中第一条失败理由（null = 还没有人否决） */
let current_reason = null;

/**
 * 记录一条否决理由并返回 0（**返回值与 `return 0` 完全等价**）。
 *
 * 只保留第一次调用给的理由：判定体是「依次判定、第一条不满足即停」的
 * 写法，第一条即最贴近玩家的原因；后续（理论上到不了的）调用不覆盖。
 *
 * @param {string} reason 玩家可读的中文理由
 * @returns {0} 恒为 0（可直接写在 `return deny('…')` 里）
 */
function deny(reason) {
  if (current_reason === null && reason) {
    current_reason = reason;
  }
  return 0;
}

/** 开始一次新的判定（清掉上一条残留理由）。 */
function begin_reason() {
  current_reason = null;
}

/**
 * 取走本次判定的理由并清空（**读一次即消费**）。
 * @returns {string|null} 没记录到理由时返回 null
 */
function take_reason() {
  const r = current_reason;
  current_reason = null;
  return r;
}

/** 只读不消费（排查用；业务读取一律用 take_reason）。 */
function peek_reason() {
  return current_reason;
}

module.exports = { begin_reason, deny, peek_reason, take_reason };
