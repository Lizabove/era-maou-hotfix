/**
 * @file 实行值门的「静默探测」通道（0.5.0 需求 4 的补丁，2026-10-25）。
 *
 * == 它修什么 ==
 *
 * 0.5.0 的调教菜单是**二元化**的：只列本回合做得到的指令，干不了的干脆不出现
 * （`开发交接.md` §3 / 需求 4）。但「做得到」的判据原先只接了 `@COM_ABLE`
 * （`com_able_family`）——而本作的**实行值门**有三类落点，只有第一类进了菜单扫描：
 *
 *   ① able 函数里自己调 `com_order_com_ok` 的（34/36 等旧写法）→ 已随 able 生效；
 *   ② `exec-value-extra.js` 的 `EXTRA_EXEC_GATES`（2026-10-23/24 拍板从 able
 *      挪到「执行前统一判定」的那 17 条）→ **扫描层看不见**；
 *   ③ 指令**函数体内**的判定段（`service_order` / `check_reverse_sex` /
 *      `push_judge_tail` / `order122…135` / `am_gate_ok`）→ **扫描层也看不见**。
 *
 * ②③ 的后果就是操作者报的「未达实行值的行动还在菜单里」：按钮画出来、点下去
 * 才打一行判定明细然后取消本回合。本模块给 ③ 补一条**只读探测**通道，②在
 * `exec-value-extra.js` 里补一条同义的静默判定（`extra_exec_gate_pass`）。
 *
 * == 探测怎么做（不复制公式）==
 *
 * 判定段的公式只存在于指令函数体里。为了不再写第二份（双份公式＝双份漂移风险），
 * 探测**直接在「静默模式」下跑指令函数体本身**：
 *
 *   - 打印/等键类 API 临时换成空实现（`print` / `println` / `printAndWait` /
 *     `waitAnyKey` / `drawLine` / `printButton`），玩家看不到探测过程中的任何行；
 *   - 判定段跑到收尾比较时**抛出一个 `GateVerdict`**（`verdict()` / `auto_pass()`），
 *     把「值 / 阈值」带出来。抛异常而不是 return，是为了保证判定段之后的
 *     副作用（口上、源值、经验、道具消耗）**一行都不会执行**——函数体里判定段
 *     后面就是真结算，用 return 还得逐个调用点改；
 *   - 探测完在 `finally` 里恢复原 API、复位开关。
 *
 * 因此每个带实行值门的指令只需在**判定段的收尾处**加一行
 * `if (exec_gate.is_probing()) throw exec_gate.verdict(a, v);`，并在模块顶层
 * `exec_gate.register(本作号)` 登记一次。**公式仍然只有函数体这一份。**
 *
 * == 加成（TFLAG:実行値BOUNS）==
 *
 * 探测拿到的是**原始值**；`probe()` 返回时再按当前加成判一次
 * （`value + get_exec_bonus() >= threshold`）。`scan_usable_commands` 的第二遍
 * 扫描把加成置 1000 ⇒ 这批指令在第二遍里「能过」，于是 `scan_near_miss`
 * 的差集正好是「只差实行值」的那批，[909] 显示进阶照旧能列出来。
 *
 * == 不在本通道的 ==
 *
 * - 87 穿环：判定段前面有「选部位」交互（`piercing_choose_part`），探测会弹菜单，
 *   不能静默跑 ⇒ 仍只在执行时判定（登记处有注释）。
 * - 高级 COM 123/125/126/127：本身不可直选，从基础号升格抵达；探测基础号时
 *   会顺着 `jump_advanced` 走进它们的判定段，异常原样上抛到这里。
 */

'use strict';

const era = require('#/era-electron');
const { get_exec_bonus } = require('#/system/train/com-order-com');

/** 已登记「可静默探测」的指令号（本作号） */
const PROBED = new Set();

/**
 * 登记一条可探测的指令。
 * @param {number} id 本作指令号
 */
function register(id) {
  PROBED.add(id);
}

/** @param {number} id @returns {boolean} */
function has_probe(id) {
  return PROBED.has(id);
}

/**
 * 升格跳出在探测模式下允不允许。
 *
 * 探测只能跑**带判定段**的目标（判定段在副作用之前，会先抛 verdict 收场）。
 * 没有判定段的升格目标（如 64 三Ｐ、128/133 体位）一跑就会把整段结算做完——
 * 那是真写存档，绝不能出现在菜单扫描里。所以探测遇到这种目标时**不跳**，
 * 让基础号自己的判定段说话（`jump_advanced` 返回「没跳」的哨兵值）。
 *
 * @param {number} id 升格目标号
 * @returns {boolean}
 */
function jump_allowed(id) {
  return !probing || PROBED.has(id);
}

/** 探测判定段的载体：值 / 阈值 /（可选）判定行明细。用异常抛出的原因见文件头。 */
class GateVerdict {
  /**
   * @param {number} value 累计值
   * @param {number} threshold 阈值
   * @param {string[]} [parts] 判定行明细（每项一段）；给了就拼成一行给提示用
   */
  constructor(value, threshold, parts) {
    this.value = value;
    this.threshold = threshold;
    if (!Array.isArray(parts)) {
      this.text = '';
      return;
    }
    // 判定段各处的收尾顺序不同：函数体内的判定段**先把收尾三段推进 parts**
    // 再走到本行（parts 已含「实行值N」），而 `am_gate_ok` 只把加项放进
    // parts、收尾是本函数拼的。故先看 parts 里有没有「实行值」，有就整行照用，
    // 没有才补收尾——否则提示会出现「= 22 < 实行值24 = 22 < 实行值24」。
    const body = parts.join('');
    this.text = body.includes('实行值')
      ? body
      : `${body} = ${value}${value < threshold ? ' < ' : value === threshold ? ' = ' : ' > '}实行值${threshold}`;
  }
}

/**
 * 判定段的收尾用：把「值 / 阈值」抛给 `probe()`。
 * @param {number} value 累计值
 * @param {number} threshold 阈值
 * @param {string[]} [parts] 判定行明细（可选，用于「差多少」的提示）
 */
function verdict(value, threshold, parts) {
  throw new GateVerdict(value, threshold, parts);
}

/** 自动成功路径（不计算值）：按「1 ≥ 1」表达「直接通过」。 */
function auto_pass() {
  throw new GateVerdict(1, 1);
}

let probing = false;

/** @returns {boolean} 当前是否处于静默探测中（判定段据此走抛出分支） */
function is_probing() {
  return probing;
}

/** 探测期间被临时替换的打印 API（按需覆盖，恢复时逐个还原） */
const SILENT_KEYS = [
  'print',
  'println',
  'printAndWait',
  'waitAnyKey',
  'drawLine',
  'printButton',
];

/**
 * 静默跑一条指令的函数体，取出它的实行值判定结论。
 *
 * @param {number} id 本作指令号（须已 `register`）
 * @returns {Promise<{pass: boolean, value: number, threshold: number}|null>}
 *   没走到判定段（返回 null）——调用方按「不因此挡人」处理。
 */
async function probe(id) {
  if (probing) return null; // 防递归：探测中再探测一律放行
  const { com_family } = require('#/system/train/com-family');
  const saved = {};
  probing = true;
  for (const key of SILENT_KEYS) {
    if (typeof era[key] === 'function') {
      saved[key] = era[key];
      era[key] = key === 'printAndWait' || key === 'waitAnyKey'
        ? async () => {}
        : () => {};
    }
  }
  try {
    await com_family.call(id, { whenMissing: 1 });
    return null;
  } catch (error) {
    if (error instanceof GateVerdict) {
      return {
        pass: error.value + get_exec_bonus() >= error.threshold,
        value: error.value,
        threshold: error.threshold,
        text: error.text,
      };
    }
    throw error;
  } finally {
    for (const key of Object.keys(saved)) era[key] = saved[key];
    probing = false;
  }
}

module.exports = {
  auto_pass,
  has_probe,
  is_probing,
  jump_allowed,
  probe,
  register,
  verdict,
};
