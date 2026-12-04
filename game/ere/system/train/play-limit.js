/**
 * @file 逐指令 PLAY 限制 —— 魔王原作 `COMABLE.ERB` 里那一批
 * 「新妻PLAY中はダメ / 野外PLAY中はダメ / お風呂中じゃないとダメ」。
 *
 * == 为什么照魔王、不照 AM ==
 *
 * AM 把这类限制做成**集中式**的 `@COMABLE_DEF(ARG)`，内部是一大串
 * `SELECTCASE ARG` + **AM 自己的指令号**（如 `CASE 30 TO 59`、`CASE 171 TO 173`）。
 * 而**两作的指令号空间完全不同**（实测：AM 4=舐陰莖 / 魔王 4=口交(主)；
 * AM 30=跳蛋 / 魔王 30=手淫；AM 80=磨鏡 / 魔王 63=磨镜）——
 * **按号搬必然张冠李戴**。
 *
 * 正确源头是**魔王原作自己的 `COMABLE.ERB`**：它把这批限制**逐指令**写在
 * 各自的 `@COM_ABLE###` 里（注释 `;新妻PLAY中はダメ` 后面跟一行
 * `SIF TEQUIP:59`），**用的是魔王的号**，可直接对到移植侧（同号空间）。
 *
 * 这也解释了移植侧为什么整批缺失：当初按 AM 的集中门去找，没找到可对位的东西。
 *
 * == 已核实的装备位（`facade/chara-train.js`）==
 *   `tequip:cid:54` 野外PLAY、`:58` 浴室PLAY、`:59` 新妻PLAY
 *
 * == 未移植 ==
 *   ① 魔王**没有** `室内露出PLAY` 与 `創口貼` 装备位（魔王 `tequip:57` 是羞耻PLAY，
 *     AM 的 `57` 是創口貼 —— **同号不同物**，不可按号套）。
 *   ② **拘束体位 × 指令黑名单**（AM 那 7 种：縄：逆海老 / 縄：足吊 / 縄 /
 *     四つん這い / 床 / Ｍ字開脚 / 吊り，各自一张 `CASE` 黑名单）——
 *     **魔王没有「拘束体位」这个概念**：`逆海老`/`足吊`/`四つん這い`/
 *     `拘束テーブル`/`拘束床`/`BIND` 在魔王 ERB 里**全是 0 处**（实测 grep），
 *     只有 `tequip:47` 拘束衣这一个开关位，**没有 BIND 类型可判**。
 *   ③ **推倒白名单**（AM `TEQUIP:推倒`）—— ❌ **不移植**。
 *     移植侧**有**对应状态（本项目的 `tequip:158`，见 `com-pushdown.js`），
 *     但它是**白名单**（缺项会比原作更严），而它的成员**大量是 AM 独有**：
 *     `280 挣扎 / 281 顺其自然 / 282 自慰 / 286 委身于對方` 是 AM 的
 *     **「推倒状态下子指令」**（移植侧没有这套），`170 攝像機`/`180 被拘束`
 *     魔王也没有。**它绑死在 AM 的指令集上**，不是「表没做完」。
 *     本项目的被推倒是 `com-pushdown.js` 自定的流程。
 *     两作对照表见 `_codex_audit/incomplete/AM-MW-COM-MAP.md`（已核 58 条）。
 *
 * 用法（在各指令的 able 里，照魔王同款位置）：
 *   `if (no_new_wife(cid)) return 0;  // 魔王 COMABLE.ERB:2997「新妻PLAY中はダメ」`
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { is_equip_tool } = require('#/system/train/equip-unequip-state');

const teq = (cid, i) => era.get(`tequip:${cid}:${i}`) || 0;

/** 新妻PLAY 中（魔王 `TEQUIP:59`）→ 该指令不可执行。 */
function no_new_wife(cid = era_flag.target) {
  return teq(cid, 59) !== 0;
}

/** 野外PLAY 中（魔王 `TEQUIP:54`）→ 该指令不可执行。 */
function no_outdoor(cid = era_flag.target) {
  return teq(cid, 54) !== 0;
}

/**
 * 野外PLAY 中**禁行**的指令号（本作号）。
 *
 * == 来源 ==
 * AM 的野外PLAY 是一张**五段的拒行黑名单**（`COMF/COMABLE_DEF.ERB` 里
 * `IF TEQUIP:野外PLAY` 那一段）：`30 TO 59`（道具/ＳＭ族）／`93 TO 119`（奉仕与触手）／
 * `120 TO 129`（逆性交）／`130 TO 159`（硬核与尿道）／`160 TO 169`（拳交系）／
 * `172 TO 174`（PLAY 舞台类）。
 *
 * == 为什么这张表用「本作号」而不是照抄 AM 号 ==
 * 两作的号空间完全不同（本文件头「为什么照魔王、不照 AM」已论证：AM 30=跳蛋 / 魔王 30=手淫；
 * AM 4=舐陰莖 / 魔王 4=口交(主)；AM 80=磨鏡 / 魔王 63=磨镜）。本表用的是审计
 * `DEF-7-06`（**confirmed / high**）核对过的**本作号**，它的 why 原文逐条点了名：
 * 「野外PLAY 中，手淫(30)、口交(31)、乳交(32)、股间性交(33)、乗騎位(34)、全身擦洗(35)、
 * 乗騎位肛交(36)、肛门侍奉(37)、足交(38)、SM 全套(40-49)、润滑液/媚药/利尿剂(50-52)、
 * 拳交系(81/82/83)、深喉(124)、尿道系(146-148) 全部可执行」。
 *
 * == 修法（2026-10-16，⑦ 第二包）==
 * 移植侧 `no_outdoor()` **只在 3 处被调**（`com-colosseum.js:898` 的 AM 200 死斗场，
 * 以及 `com-special.js:852/872/906` 的 57/58/59 自身）；各族的 `scene_blocked` 集合是
 * `tq 90|89|88|55`（`com-toy.js:1011-1012` 的 `normal_scene_blocked`、`com-sm.js:1417`
 * 的 `scene_blocked`、`com-sex` / `com-urethra` / `com-hardcore` 同款）—— **都不含 54** ✗。
 * ⇒ 这里补一道**集中门**（进 `train-loop.js` 的 `scan_usable_commands`），
 *   与拘束黑名单 / 体位互斥 / 3P 互斥 / 过滤器 / 手部可用性同一层。
 */
const OUTDOOR_BLOCKED_COMMANDS = Object.freeze([
  ...Array.from({ length: 9 }, (_, i) => 30 + i), // 30-38 手淫/口交/乳交/股间/骑乘/擦洗/骑乘肛/肛门侍奉/足交
  ...Array.from({ length: 10 }, (_, i) => 40 + i), // 40-49 ＳＭ全套
  ...Array.from({ length: 3 }, (_, i) => 50 + i), // 50-52 润滑液/媚药/利尿剂
  81, 82, 83, // 拳交系
  124, // 深喉
  ...Array.from({ length: 3 }, (_, i) => 146 + i), // 146-148 尿道系
]);

/** 该指令是否因「正在野外PLAY」而被拒（AM 那张五段黑名单的对应物）。 */
function outdoor_blocked(id, cid = era_flag.target) {
  if (!OUTDOOR_BLOCKED_COMMANDS.includes(id)) return false;
  // 已装备的装卸型器具（如 43-49 SM器具、146/148 尿道器具）在野外PLAY中仍允许卸除
  if (is_equip_tool(id) && cid >= 0 && teq(cid, id) !== 0) return false;
  return no_outdoor(cid);
}

/**
 * `outdoor_blocked` 的**理由版**（#801 灰按钮提示「不能实行的理由」）。
 * @param {number} id 指令号
 * @param {number} [cid]
 * @returns {string|null}
 */
function outdoor_block_reason(id, cid = era_flag.target) {
  if (!outdoor_blocked(id, cid)) return null;
  return '正在野外 PLAY 中，这条指令做不了';
}

/** 不在浴室（魔王 `TEQUIP:58`）→ 该指令不可执行。 */
function need_bath(cid = era_flag.target) {
  return teq(cid, 58) === 0;
}

/**
 * 有浴室地垫（**或**开了「无道具设定」）—— 浴室 PLAY 里做体位所需。
 *
 * 魔王 `COMABLE.ERB:862` 等 **30 处**：
 * ```erb
 * ;浴室PLAY中は地垫が無いとダメ
 * SIF TEQUIP:58 && ITEM:13 == 0 && NOITEM == 0
 *     RETURN 0
 * ```
 * 注意 `&& NOITEM == 0` —— **开了无道具设定时该项不拦**。
 *
 * ⚠ 本项目原先有 16 处用 `has_mat()`（= `item:13 || noitem:0`，正确），
 * 但 `com-hardcore.js` 的 COM81/82/83 三处写成 `!has_item(13)` ——
 * **漏了 `NOITEM`**，于是开「无道具设定」时这三条比原作严。已统一到本函数。
 */
function has_play_mat() {
  return (era.get('item:13') || 0) !== 0 || (era.get('noitem:0') || 0) !== 0;
}

/**
 * 阴部未露出 → 该指令不可执行。
 *
 * AM 写的是 `SIF !CHECK_CLO("Ｖ露出可") RETURN 0`；**魔王自己的等价物**在
 * `COMABLE.ERB:52-54`：
 * ```erb
 * ;パンツか上着下・ズボンタイプを着てるとダメ
 * SIF (CFLAG:40 & 17) && FLAG:37
 *     RETURN 0
 * ```
 * 即「穿着内裤或下装/裤装 且 服装系统启用」。
 * （`com-advanced.js:66` 的 `clothing_guard` 是同一表达式，但**未导出**，
 *   故在此重列一份供各族共用。）
 */
function not_exposed(cid = era_flag.target) {
  return ((era.get(`cflag:${cid}:40`) || 0) & 17) !== 0 && (era.get('flag:37') || 0) !== 0;
}

/** 口枷/口塞装着中（魔王 `TEQUIP:45`，位表见 `com-sm.js:11` 的 43-49）。 */
function mouth_gagged(cid = era_flag.target) {
  return teq(cid, 45) !== 0;
}

module.exports = {
  no_new_wife,
  no_outdoor,
  need_bath,
  not_exposed,
  mouth_gagged,
  has_play_mat,
  // 【⑦ DEF-7-06】野外PLAY 的禁行号表与门（集中判定用；AM 五段黑名单的对应物）
  OUTDOOR_BLOCKED_COMMANDS,
  outdoor_blocked,
  outdoor_block_reason,
};
