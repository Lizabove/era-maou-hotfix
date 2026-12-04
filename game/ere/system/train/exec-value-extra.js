'use strict';
/**
 * @file 实行值门的「补充批」（2026-10-22 操作者口径 A1 批 1）。
 *
 * AM 全树里有 **41 条**指令带 `@COM_ORDER_COM###` 门，本作原先只落了 13 个键。
 * 这里把「AM 有门、本作有对应指令、但还没接」的那批按 **本作号 → AM 号** 列出来，
 * 由 `train-loop.js` 在**执行前**统一判定（与 com24/25 逆强奸同一时机：
 * 点下去先算实行值，不够就取消本回合并打出明细）。
 *
 * 键 = 本作号（`yml/TrainCommand.yml`），值有两形：
 *   数字              = AM 号（阈值取 `COM_ORDER_GATES` 里的 AM 原值）；
 *   `{ am, threshold }` = AM 号 + **本作自定阈值**（如放尿 85 取 50，AM 原值 65）。
 * 号对照依据：本作各 com 的头注 + `filter-genre.js` 的 AM→本作映射。
 *
 * 未列入（AM 有门、但本作**没有对应指令**或号对照未核实的）：
 *   14 Ａくぱぁ / 90 手淫 / 94 泡踊り / 96 アナル奉仕 / 105 オナホコキ /
 *   106 逆バイブ / 107 逆Aバイブ / 144 放尿 / 145 剃毛 / 146 身嗜み管理 /
 *   150 ディープスロート / 263 絆創膏 —— 待逐条核号后补第二批。
 */

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const {
  com_order_com_detail,
  get_exec_bonus,
  COM_ORDER_GATES,
} = require('#/system/train/com-order-com');
// 【0.5.0 需求 4 补丁 2026-10-25】判定段的静默探测（扫描层据此隐藏未达线的行动）
const exec_gate = require('#/system/train/exec-gate');

/** 本作号 → AM 号 */
const EXTRA_EXEC_GATES = {
  // ⚠ 2026-10-22 二次订正：`6: 6`（接吻）与 `7: 13`（自己扒开）**已删**——
  //   这两条在 0.3.6 就有自己的判定行（com6 阈值 15 / com7 阈值 **22**；
  //   7 是魔王原作指令，22 系原作者值，2026-10-25 拍板维持，见 com7 判定段注释），
  //   而且 **com6 带魔王原版的「自動成功」**（`COMF6_キス.ERB:55`：
  //   顺从≥2 或 侍奉精神≥3 或 爱慕 → 直接跳过判定）。
  //   这层前置门在 com6 之前拦人、又不认自動成功 ⇒ 顺从 2 的人接吻被判 14<15 挡住，
  //   属于把魔王原版的规则盖掉。表项删除后，两条恢复走自己的判定行（带完整算式）。
  // ⚠ 2026-10-22 订正：这一行原写作 `9: 3, // 自慰 ← AM 3 自慰（33）`——
  //   **号写错了**：本作 9 是**舔肛**，本作自慰才是 3；结果把 AM 自慰的
  //   阈值 33 挂到了舔肛上（舔肛在魔王原版 `COMORDER.ERB` 里根本没有
  //   `@COM_ORDER_COM9` 门）。而且本作 com3 自慰**函数内已有同一道 33**
  //   （`com-caress.js:949`），所以这行本来也是多余的。
  //   ⇒ 按操作者口径（舔肛只留魔王原版的门）整行删除，自慰仍由 com3 自己的门守。
  // ⚠ 2026-10-22 三次订正（口径 B）：`31: 91`（口交奴 34）与 `38: 95`（足交 30）
  //   **已删**——这两条在函数内有自己的判定（com31 阈值 24 / com38 阈值 22），
  //   前置门比它们更严（34 / 30），等于用 AM 的值盖掉本作自己的判定。
  //   按操作者口径「只留函数内那套」删除，两条回到自己的判定行（本作阈值 + 算式）。
  // ⚠ 2026-10-22 四次订正：`32: 92`（乳交 30）/ `33: 93`（股间性交 20）/
  //   `30: 90`（手淫 14）/ `212: 97`（内褲冲 20）/ `213: 98`（奉仕舐陰 30）/
  //   `214: 101`（尻素股 20）**已删**——这六条与函数内判定**同阈值**，属双门
  //   （AM 一套算式 + 本作一套，等于要求两边都过，且失败时显示的明细是 AM 那套）。
  //   按操作者口径 B 一并清掉，只留函数内那套。清后本表只剩：
  //   「本作原先完全没有门」的那几条。
  //   2026-10-22 又按操作者口径删掉 `85: 144`（放尿）⇒ 本表只剩 153 / 158 / 159。
  // 【2026-10-24 拍板 2B】六九式（69←AM 99，阈值 43）与深喉（124←AM 150，阈值 60）
  //   都是**升格号**（不在 `TrainCommand.yml`，只能从基础号跳进来），本函数按玩家点的
  //   **基础号**判别 ⇒ 表项永远查不到。两行已删，AM 门改落在 com69 / com124
  //   **函数内部**（`com-assistant.js` / `com-advanced.js`，直接调 `am_gate_ok`），
  //   同时移除函数内原 MW 式判定（33 / 50），避免双门。
  153: 102, // 胸爱抚奉侍 ← AM 102 胸愛撫させる（10）
  // 【2026-10-25 被推倒方案 ⑤B】158/159 改为「只卡爱慕 85 / 淫乱 76，不卡顺从实行值」，
  //   故从 EXTRA_EXEC_GATES 移除，门统一由 com-pushdown.js 的 able158/able159 承担。
  // 【2026-10-23 操作者口径】下面这 5 条原先挂在**菜单（able）**上，灰掉只显示一句
  //   「实行值还不够（现在 52 < 要 60）」，看不到算式。全部挪到这里 ⇒ 指令正常显示，
  //   点下去先打完整加项、末段给合计与阈值，不够就取消本回合。
  151: 147, // 喝套内精液 ← AM 147 ゴム精飲（50）
  155: 125, // 正常位肛交奉侍 ← AM 125 Ａ正常位奉仕（60）
  156: 126, // 后背位肛交奉侍 ← AM 126 Ａ後背位奉仕（60）
  160: 120, // 正常位奉侍 ← AM 120 正常位奉侍（45）
  161: 121, // 后背位奉侍 ← AM 121 後背位奉侍（45）
  // 同批一起从菜单挪过来的三条（原先是 able 里的 `com_order_com_ok` + 一句「实行值不够」）
  34: 65, // 骑乘位 ← AM 65 騎乗位（24）
  36: 75, // 骑乘位肛交 ← AM 75 アナル騎乗位（40）
  80: 140, // 强制口交 ← AM 140 イラマチオ（50）
  154: 104, // 洗面奶 ← AM 104 ぱふぱふ（40）
  // 放尿（85）：按操作者口径**保留**这道门，但阈值取 **50**（AM `@COM_ORDER_COM144` 原值 65）
  //   写法是对象形式 `{ am, threshold }`，只覆盖这一条的阈值，不动 `COM_ORDER_GATES` 里的 AM 原表。
  85: { am: 144, threshold: 50 },
  // 【2026-10-24 拍板 1A】尿道系四条的实行值门从 able（菜单灰掉 + 一句「实行值不足」）
  //   挪到这里，与其他指令统一：按钮正常显示，点下去打完整加项与阈值，不够取消本回合。
  //   ⚠ 拔出豁免见 extra_exec_gate_ok 开头：146/148 已装着时再点＝拔出，
  //   不吃这道门（原来 able 里的 `if (id === 146 && tq(cid, 146)) return 1` 同义）。
  145: 88, // 尿道骑乘位 ← AM 88（40）
  146: 149, // 尿道导管 ← AM 149（见 `COM_ORDER_GATES`）
  147: 151, // 尿道探针 ← AM 151
  148: 152, // 尿道振动棒 ← AM 152
};

/**
 * AM 式实行值门（求值 + 明细显示）。extra_exec_gate_ok 与升格指令
 * 函数内（com69 / com124，2026-10-24 拍板 2B）共用这一份。
 *
 * @param {number} am_id AM 号（`COM_ORDER_GATES` 的键）
 * @param {number} [threshold_override] 覆盖阈值；缺省用 AM 表原值
 * @returns {Promise<boolean>} true = 放行；false = 不够（已打明细并等键）
 */
async function am_gate_ok(am_id, threshold_override) {
  const spec = COM_ORDER_GATES[am_id];
  if (!spec) {
    return true; // 表里没建（例如第二批还没补）→ 不挡
  }
  const cid = era_flag.target;
  const detail = await com_order_com_detail(am_id, cid);
  if (!detail) {
    return true;
  }
  const threshold = threshold_override ?? detail.threshold;
  // 【2026-10-25】静默探测：判定不打印、不等键，把「值/阈值」抛给 exec-gate.probe。
  //   阈值覆盖（85 放尿取 50）也一并带上，保证探测与执行判的是同一道门。
  if (exec_gate.is_probing()) {
    exec_gate.verdict(detail.value - get_exec_bonus(), threshold, detail.parts); // detail.value 已含加成，扣掉再交给 probe
  }
  if (detail.value >= threshold) {
    return true;
  }
  // 判定行还原成 0.3.6 的算式样式（2026-10-22 操作者反馈：
  //   「上个版本明明有公式的……现在只显示数值小于」）：
  //   `屈服刻印Lv2(6) + 顺从Lv1(4) = 10 < 实行值15`
  const parts = detail.parts.slice();
  parts.push(` = ${detail.value}`);
  parts.push(detail.value < threshold ? ' < ' : ' >= ');
  parts.push(`实行值${threshold}`);
  era.print(parts.join(''));
  await era.waitAnyKey();
  return false;
}

/**
 * 与 `extra_exec_gate_ok` 同源的**静默**判定（0.5.0 需求 4 补丁）。
 *
 * `scan_usable_commands` 用它决定「这条行动要不要出现在菜单里」：不打印明细、
 * 不等键、不写任何状态。加成语义与扫描层一致——`com_order_com_detail` 自己
 * 会加上当前的 `TFLAG:実行値BOUNS`，所以第二遍扫描（加成 1000）里这批会「能过」，
 * 从而进得了 `scan_near_miss` 的「差一点」列表。
 *
 * @param {number} port_id 本作指令号
 * @returns {Promise<boolean>} true = 这道门放行（或本来就没有这道门）
 */
async function extra_exec_gate_pass(port_id) {
  const entry = EXTRA_EXEC_GATES[port_id];
  if (entry === undefined) return true;
  // 拔出豁免与 extra_exec_gate_ok 同源：146/148 已装着时再点＝拔出，不吃门
  const cid = era_flag.target;
  if (
    (port_id === 146 && (era.get(`tequip:${cid}:146`) || 0)) ||
    (port_id === 148 && (era.get(`tequip:${cid}:148`) || 0))
  ) {
    return true;
  }
  const am_id = typeof entry === 'number' ? entry : entry.am;
  const thr = typeof entry === 'number' ? undefined : entry.threshold;
  const spec = COM_ORDER_GATES[am_id];
  if (!spec) return true;
  const detail = await com_order_com_detail(am_id, cid);
  if (!detail) return true;
  const threshold = thr ?? detail.threshold;
  return detail.value >= threshold;
}

/**
 * 与 `extra_exec_gate_pass` 同源的**理由文本**（`com-explain.js` 用）。
 *
 * 只在门没过时返回值；文案形状与执行时的判定行一致：
 * `顺从Lv2(8) + 欲望Lv3(12) = 20 < 实行值45`。
 *
 * @param {number} port_id 本作指令号
 * @returns {Promise<string|null>} 理由；放行（或没有这道门）时 null
 */
async function extra_exec_gate_reason(port_id) {
  const entry = EXTRA_EXEC_GATES[port_id];
  if (entry === undefined) return null;
  const cid = era_flag.target;
  if (
    (port_id === 146 && (era.get(`tequip:${cid}:146`) || 0)) ||
    (port_id === 148 && (era.get(`tequip:${cid}:148`) || 0))
  ) {
    return null;
  }
  const am_id = typeof entry === 'number' ? entry : entry.am;
  const thr = typeof entry === 'number' ? undefined : entry.threshold;
  const detail = await com_order_com_detail(am_id, cid);
  if (!detail) return null;
  const threshold = thr ?? detail.threshold;
  if (detail.value >= threshold) return null;
  const cmp =
    detail.value < threshold ? ' < ' : detail.value === threshold ? ' = ' : ' > ';
  return `${detail.parts.join('')} = ${detail.value}${cmp}实行值${threshold}`;
}

/**
 * 执行前的补充实行值判定。
 *
 * @param {number} port_id 本作指令号
 * @returns {Promise<boolean>} true = 放行；false = 本回合取消（已打提示）
 */
async function extra_exec_gate_ok(port_id) {
  const entry = EXTRA_EXEC_GATES[port_id];
  if (entry === undefined) {
    return true;
  }
  // 【2026-10-24 拍板 1A】拔出豁免：146 导管 / 148 尿道振动棒是开关式指令，
  //   已装着时再点一次＝拔出，不吃实行值门（沿 able 里
  //   `if (id === 146 && tq(cid, 146)) return 1` 的既有语义）。
  const cid = era_flag.target;
  if (
    (port_id === 146 && (era.get(`tequip:${cid}:146`) || 0)) ||
    (port_id === 148 && (era.get(`tequip:${cid}:148`) || 0))
  ) {
    return true;
  }
  // 两种写法：数字 = AM 号（用 AM 表的阈值）；`{ am, threshold }` = 覆盖阈值。
  const am_id = typeof entry === 'number' ? entry : entry.am;
  const thr = typeof entry === 'number' ? undefined : entry.threshold;
  return am_gate_ok(am_id, thr);
}

module.exports = {
  EXTRA_EXEC_GATES,
  am_gate_ok,
  extra_exec_gate_ok,
  extra_exec_gate_pass,
  extra_exec_gate_reason,
};
