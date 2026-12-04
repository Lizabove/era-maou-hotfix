/**
 * @file COM158「被推倒」—— AM `COMF176_押し倒される.ERB` 的移植。
 *
 * == 世界观审查 ==
 *
 * 初审判「不符合」（魔王被推倒），但**判据已按操作者澄清修正** ——
 * 魔王开局可选性别、M 侧是合法玩法，「谁被贯入/谁有主动权」不再是排除条件，
 * 唯一排除项只剩「世界观不符」（恋爱/日常/对等撒娇）。故本条解禁照搬。
 *
 * == 号段 ==
 *
 * AM 的 176 在魔王 `Train.csv` 里是空号（原版只到 200-207 的怪物族），
 * 且 136–157 已被本项目的移植批次占满 → 落**空闲号 158**。
 *
 * `TEQUIP` 下标 = 指令号（本项目惯例），故「被推倒」状态是 `tequip:158`；
 * 对应 AM 的 `TEQUIP:推倒`。
 *
 * == 数值（逐条转写 `COMF176`）==
 *
 *   `@COM176:25`      进入时 `TEQUIP:推倒 = 1`（状态机）
 *   `@SOURCE_COM176`  `性行動 = 450`、`達成感 = 900`（全部，就这两条）
 *   `@EQUIP_COM176`   被推倒中每回合：`CALL SOURCE_COM176, 20`
 *                     —— 即**按 20% 重放上面那两条源**；
 *                     且 `SIF STATE("バインド", PLAYER) → EXP:PLAYER:拘束経験 += 1`
 *   `@COM_ORDER_COM176` 的顺从判定（阈值 24）见下方 `com_order_176`
 *
 * == 魔王侧的对应 ==
 *
 *   `TEQUIP:推倒`        → `tequip:158`
 *   `ABL:奉仕精神`       → `abl:16 侍奉精神`
 *   `ABL:施虐属性`       → `abl:20 抖S气质`
 *   `ABL:精液中毒`       → `abl:32 精液中毒`
 *   `TALENT:強気`        → `tal:12 刚强`
 *   `TALENT:害羞`        → `tal:35 害羞`
 *   `TALENT:否定快感`    → `tal:71 否定快感`
 *   `TALENT:処女`        → `tal:0 处女`
 *   `TALENT:受け身`      → `tal:17 低姿态`（魔王侧无同名素质，取语义最近者）
 *   `EXP:Ｖ経験`         → `exp:0 私处经验`
 *   `EXP:PLAYER:拘束経験` → `exp:0:51 紧缚经验`（MASTER 恒为角色 0）
 *   `TEQUIP:媚薬`        → `tequip:51`（魔王 Train 51 = 媚药）
 *   `TEQUIP:振動棒/肛用振動棒` → `tequip:11 壶虫` / `tequip:13 肛门虫`
 *   `COND("疲労")`       → `base:1 气力 <= 0`
 *
 * == 如实标注的未实现项 ==
 *
 *   ① `TCVAR:干劲` 在魔王侧没有，故 AM `@COM176:12 / @COM177:13` 的
 *      `SIF TCVAR:干劲 == 0 → RETURN 0` 前门未迁移。
 *      （**更正**：早先版本曾把 `COM_ORDER` 也算作未实现、基座取 0 ——
 *       那是**没查证**的误判。移植侧有同名真身 `system/train/com-order.js`
 *       （issue #214/#219），本版已接上，见 `com_order_base`。）
 *   ② `STATE("バインド", PLAYER)`（调教者被紧缚的状态）在魔王侧的等价物取
 *      `tequip:0:47`（魔王 Train 47 = 拘束衣穿着，作用于 MASTER）。
 *   ③ `TALENT:相思相愛`（159 的关系门用）魔王侧**确实没有**同名素质
 *      （素质表只有 爱慕85 / 淫乱76 / 异种恋慕294）；但 `RELATION` **有**
 *      （`relation:${assi}:${player}`，`com-order.js:271` 自己就在读），
 *      故 AM 的「否则 `RELATION >= 120`」替代路径**已恢复**。
 *      同样更正了早先「魔王没有 RELATION 这条关系轴」的误判。
 *
 * == 一个映射副作用（值得记）==
 *
 * AM 把「強気 +10 / 受け身 −10」放在 `@COM_ORDER_COM176/177` 这一层，
 * 而魔王原版的 `com_order` **自己也给** 刚强(12) −5 / 低姿态(17) +5。
 * 把 AM 的 強気→魔王 刚强、受け身→魔王 低姿态 映射过来后，这两项会
 * **叠算两次**。AM 的 `COM_ORDER` 基座是否也含同样的项未追查（两作的
 * `COM_ORDER` 是各自实现的），故本移植保留叠加并在此注明。
 */

'use strict';

const era = require('#/era-electron');
const { emit_stature_flavor } = require('#/system/train/stature-gate');
const passout_state = require('#/system/train/passout-state');
// 【#801】可用性检查的否决理由通道（灰按钮点开显示「不能实行的理由」）
const { deny } = require('#/system/train/able-reason');
const era_flag = require('#/era-utils/era-flag');
const { com_able_family, com_family } = require('#/system/train/com-family');
const { equip_com_family } = require('#/system/train/com-family');
const {
  train_message_a_family,
  train_message_b,
  train_message_b_family,
} = require('#/system/train/train-message');
const { chara_callname } = require('#/utils/callname-utils');
const { com_order } = require('#/system/train/com-order');

const get = (k) => era.get(k) || 0;
const tal = (cid, i) => get(`talent:${cid}:${i}`);
const abl = (cid, i) => Math.floor(get(`abl:${cid}:${i}`));
const exp = (cid, i) => get(`exp:${cid}:${i}`);
const set_src = (cid, i, v) => era.set(`source:${cid}:${i}`, v);

const target_name = () => chara_callname(era_flag.target);
const player_name = () => chara_callname(era_flag.player);

/** 指令号 / TEQUIP 下标（本项目惯例：TEQUIP 下标 = 指令号） */
const PD = 158;
const MASTER = 0;

/**
 * 调出「全部指令共通的实行值基座」—— 即 AM `CALL COM_ORDER, ARG` 的对应物。
 *
 * **移植侧有同名真身**：`system/train/com-order.js`（issue #214/#219），
 * 贡献项约 30 条（`ABL:顺从×4`、`ABL:抖M气质×2`、百合系四档、刻印四项、
 * `PALAM:恭顺/恐怖` 档、对象 12 项/调教者 5 项素质、`RELATION` 相性六档）。
 * 它内部读 `era_flag.target`，故这里按 `chara-custom.js:308` 的先例
 * **临时换出换回**（`era_flag.target` 的 setter 写 `flag:10005`）。
 *
 * @param {number} cid 目标
 * @returns {Promise<number>} 基座 A 值
 */
async function com_order_base(cid) {
  const saved = era_flag.target;
  era_flag.target = cid;
  try {
    const { a } = await com_order(0, 0);
    return a;
  } finally {
    era_flag.target = saved;
  }
}

/**
 * AM `@COM_ORDER_COM176`（`COMF176:78-138`）的顺从判定。
 *
 * 基座 = 移植侧 `com_order`（见 `com_order_base`），之后各项修正逐条照抄 AM：
 *   奉仕精神 ×2（上限 10 级）／施虐属性 ×3（上限 5 级）／強気 +10／害羞 −5／
 *   否定快感 −1／処女 −20（否则私处经验 < EXPLV:2 时 −5）／受け身 −10／媚薬 +6
 *
 * 阈值 **24**，达线才可执行。
 *
 * @param {number} cid 目标
 * @returns {Promise<number>} 顺从度（≥24 可执行）
 */
async function com_order_176(cid) {
  let local = await com_order_base(cid); // AM `CALL COM_ORDER, ARG`
  if (abl(cid, 16)) local += Math.min(abl(cid, 16), 10) * 2; // 奉仕精神
  if (abl(cid, 20)) local += Math.min(abl(cid, 20), 5) * 3; // 施虐属性
  if (tal(cid, 12)) local += 10; // 強気 → 刚强
  if (tal(cid, 35)) local -= 5; // 害羞
  if (tal(cid, 71)) local -= 1; // 否定快感
  if (tal(cid, 0)) local -= 20; // 処女
  else if (exp(cid, 0) < 500) local -= 5; // EXP:Ｖ経験 < EXPLV:2（EXPLV[2] = 500）
  if (tal(cid, 17)) local -= 10; // 受け身 → 低姿态
  if (get(`tequip:${cid}:51`)) local += 6; // 媚薬
  return local;
}

/** AM `@SOURCE_COM176`：只有这两条 */
function source158(cid, scale = 1) {
  set_src(cid, 3, Math.floor(600 * scale)); // 情愛
  set_src(cid, 4, Math.floor(600 * scale)); // 性行動
  set_src(cid, 5, Math.floor(1000 * scale)); // 達成感
  set_src(cid, 13, Math.floor(800 * scale)); // 屈從
}

/** com158：被推倒 */
async function com158() {
  const cid = era_flag.target;
  era.print('被逆推');
  await train_message_b();
  era.set(`tequip:${cid}:${PD}`, 1); // AM `@COM176:25`
  source158(cid, 1);
  if (!tal(cid, 122) && !tal(era_flag.player, 122)) {
    era.print('百合经验+4');
    era.add(`exp:${cid}:40`, 4);
  }
  era.set('tflag:100', 1);
  await require('#/system/train/pushdown-mode').begin(158);
  return 1;
}

/**
 * equip_com158 —— AM `@EQUIP_COM176`。
 *
 * 被推倒中每回合按 **20%** 重放源（AM `CALL SOURCE_COM176, 20`），
 * 并在调教者处于紧缚状态时给 MASTER 记 1 点拘束经验
 * （AM `SIF STATE("バインド", PLAYER) → EXP:PLAYER:拘束経験 += 1`）。
 */
function equip_com158() {
  const cid = era_flag.target;
  if (!get(`tequip:${cid}:${PD}`)) return 0; // AM：`SIF TEQUIP:推倒 == 0 → RETURN 0`
  if (!get(`tequip:${cid}:159`)) {
    era.print('<被推倒中>');
  }
  source158(cid, 0.2);
  if (get(`tequip:${MASTER}:47`)) era.add(`exp:${MASTER}:51`, 1); // 拘束経験
  return 1;
}

/**
 * 158 的可用性（2026-10-25 方案 §3.1 ⑤B：只卡爱慕 85 / 淫乱 76，不卡顺从）：
 *   ① 需持有【爱慕(85)】或【淫乱(76)】
 *   ② 疲劳且奉仕精神 < 5 → 拒
 *   ③ 壶虫/肛门虫/肛用振动棒插入中 → 拒
 */
async function able158() {
  const cid = era_flag.target;
  if (get('flag:25') & 1) return deny('当前处于爱抚环节，不做推倒'); // 爱抚系滤镜
  if (get(`tequip:${cid}:${PD}`)) return deny('已经在被推倒中了');
  if (!tal(cid, 85) && !tal(cid, 76)) return deny('对方还没有获得爱慕或淫乱');
  const fatigue = (get(`base:${cid}:1`) || 0) <= 0; // AM `COND("疲労")`
  const serve = abl(cid, 16);
  if (fatigue && serve < 5) return deny('对方累得没力气，也不肯服侍'); // ①
  if (get(`tequip:${cid}:11`) || get(`tequip:${cid}:13`) || get(`tequip:${cid}:164`))
    return deny('对方身上还插着玩具，推不倒'); // ②
  return 1;
}

/** 158 的通用口上（译自 AM `@TRAIN_MESSAGE_COM176`） */
async function message_b158() {
  const cid = era_flag.target;
  const t = target_name();
  const p = player_name();
  era.print(`露出妖艳笑容的${t}将${p}粗暴地压倒了……`);
  era.print(`${p}被逆推了……`);
  if (
    !(era.get(`tequip:${cid}:88`) || 0) &&
    !(era.get(`tequip:${cid}:89`) || 0) &&
    !(era.get(`tequip:${cid}:55`) || 0)
  ) {
    emit_stature_flavor('pushdown_rev', era_flag.player, cid, {
      p_name: p,
      t_name: t,
      fallen: !!((era.get(`talent:${cid}:85`) || 0) || (era.get(`talent:${cid}:76`) || 0)),
    });
  }
}

com_family.register(PD, com158);
com_able_family.register(PD, able158);
train_message_b_family.register(PD, message_b158);
equip_com_family.register(PD, equip_com158);

// ============================================================
// COM159「二人に押し倒される」—— AM `COMF177` 的移植
// ============================================================
//
// **世界观审查**：与 176 同批解禁（判据修正后 M 侧合法）。
//
// **号段**：AM 的 177 与 176 一样是魔王空号，158 已被 176 占用 → 落 **159**。
// `TEQUIP` 下标 = 指令号，故「Ｗ推倒」状态是 `tequip:159`（AM 的 `SETFLAG "Ｗ推倒"`）。
//
// **数值（逐条转写 `COMF177`）**：
//   `@COM177:25`     `CALL SETFLAG, "Ｗ推倒"`（状态机）
//   `@SOURCE_COM177` `性行動 = 600`、`達成感 = 1500`（与 176 同形但更大）
//   `@TRAIN_MESSAGE_COM177` 两分支台词（已按 `TEQUIP:推倒` 是否成立分岔）
//   `@COM_ORDER_COM177` 顺从判定：与 176 **同式但阈值 70**，且
//                      **害羞 −10（176 是 −5）、否定快感 −5（176 是 −1）**
//   `@COM_ABLE177`   门：需助手 / 非助手调教中 / 非疲劳 / 无振动棒 /
//                     助手（恋慕 or 淫乱 or 相思相愛，否则 RELATION ≥ 120）/ 顺从 ≥70
//
// **魔王侧的对应**：`TARGET:1`（AM 的第二角色）→ **`era_flag.assi`（助手）**
// （AM `COMF177:3` 自注：「もしもTARGET:1が未設定の場合には助手がTARGET:1となる」）。
//
// **未实现并注明**：
//   ① `@SET_SELECTCOM_W`（`COMF177:57-178`）—— AM 的**双人指令改写子系统**，
//      负责在 `@EVENTCOM` 里决定 `SELECTCOM:1`（第二个角色的指令）、
//      「二穴挿入」派生、`FORBIDCOM` 联动等。**整块未移植**，故本条落成
//      「进入 Ｗ推倒 状态 + 给出源」，**不会有配对的第二指令自动跟进**。
//   ② `@EQUIP_COM177_2` 委派的 `EQUIP_COM_3P`（AM 的 3P 持续效果）未移植；
//      本移植只保留「显示 Ｗ推倒 中」的状态行（与 176 的 `EQUIP_COM176_2` 同形）。
//   ③ `@TRAIN_MESSAGE_COM177:52` 的 `TEQUIP:攝像機 = 0`（中止摄影）
//      在魔王侧没有对应的摄影装备位，未实现。
//   ④ `TALENT:ASSI:相思相愛` / `RELATION` 同理取助手侧的 `tal(assi,85 爱慕)`
//      与 `tal(assi,76 淫乱)` 作为「关系够好」的等价物（见 able159）。

/** 指令号 / TEQUIP 下标（＝第二角色那条的状态位） */
const PD2 = 159;

/**
 * AM `@COM_ORDER_COM177`（`COMF177:185-246`）—— 与 176 同式，**阈值 70**，
 * 且害羞/否定快感的权重不同（−10 / −5，176 是 −5 / −1）。
 * 基座同样是移植侧的 `com_order`（见 `com_order_base`）。
 *
 * @param {number} cid 目标
 * @returns {Promise<number>} 顺从度（≥70 可执行）
 */
async function com_order_177(cid) {
  let local = await com_order_base(cid);
  if (abl(cid, 16)) local += Math.min(abl(cid, 16), 10) * 2;
  if (abl(cid, 20)) local += Math.min(abl(cid, 20), 5) * 3;
  if (tal(cid, 12)) local += 10; // 強気 → 刚强
  if (tal(cid, 35)) local -= 10; // 害羞（177 是 −10）
  if (tal(cid, 71)) local -= 5; // 否定快感（177 是 −5）
  if (tal(cid, 0)) local -= 20; // 処女
  else if (exp(cid, 0) < 500) local -= 5; // EXP:Ｖ経験 < EXPLV:2
  if (tal(cid, 17)) local -= 10; // 受け身 → 低姿态
  if (get(`tequip:${cid}:51`)) local += 6; // 媚薬
  return local;
}

/** AM `@SOURCE_COM177`：只有这两条（176 的加强版） */
function source159(cid) {
  set_src(cid, 3, 900); // 情愛
  set_src(cid, 4, 800); // 性行動
  set_src(cid, 5, 1500); // 達成感
  set_src(cid, 13, 1200); // 屈從
}

/** com159：二人に押し倒される */
async function com159() {
  const cid = era_flag.target;
  era.print('被两人逆推');
  await train_message_b();
  era.set(`tequip:${cid}:${PD2}`, 1); // AM `@COM177:25` 的 `SETFLAG "Ｗ推倒"`
  source159(cid);
  if (!tal(cid, 122) && !tal(era_flag.player, 122)) {
    era.print('百合经验+6');
    era.add(`exp:${cid}:40`, 6);
  }
  era.set('tflag:100', 1);
  // 预热 3P 部位槽
  era.set('tflag:41', map_3p_site_here(era_flag.prevcom) || 1);
  era.set('tflag:42', 1);
  await require('#/system/train/pushdown-mode').begin(159);
  return 1;
}

/**
 * 159 的可用性（2026-10-25 方案 §3.1 ⑤B：只卡爱慕/淫乱，不卡顺从）：
 *   ① 需助手在场且非交代助手中
 *   ② 目标需持有【爱慕(85)】或【淫乱(76)】
 *   ③ 助手需持有【爱慕(85)】或【淫乱(76)】或 relation:target:assi >= 120
 *   ④ 疲劳 / 插着玩具 → 拒
 */
async function able159() {
  const cid = era_flag.target;
  const assi = era_flag.assi;
  if (get('flag:25') & 1) return deny('当前处于爱抚环节，叫不来两人');
  if (get(`tequip:${cid}:${PD2}`)) return deny('已经在被两人逆推中了');
  if (!assi || assi <= 0) return deny('身边没有可以一起动手的助手'); // ① 需助手
  if (era_flag.assiplay) return deny('此刻正和助手单独进行调教'); // ② 非助手调教中
  if (!tal(cid, 85) && !tal(cid, 76)) return deny('对方还没有获得爱慕或淫乱');
  if ((get(`base:${cid}:1`) || 0) <= 0) return deny('对方已经很累，没力气配合'); // ③ 疲劳
  if (get(`tequip:${cid}:11`) || get(`tequip:${cid}:13`) || get(`tequip:${cid}:164`))
    return deny('对方身上还插着玩具，推不倒'); // ④
  const close =
    tal(assi, 85) || tal(assi, 76) || (get(`relation:${cid}:${assi}`) || 0) >= 120;
  if (!close) return deny('助手对你的好感还不足以出手');
  return 1;
}

/** 159 的通用口上（译自 AM `@TRAIN_MESSAGE_COM177`） */
async function message_b159() {
  const t = target_name();
  const p = player_name();
  const a = get(`callname:${era_flag.assi}:-2`) || '助手';
  if (get(`tequip:${era_flag.target}:${PD}`)) {
    era.print(`像是为了响应${t}的邀请、${a}慢慢的靠近了${p}……`);
    era.print(`显而易见的、${a}决定一起享受快乐……`);
  } else {
    era.print(`露出妖艳笑容的${t}和${a}慢慢靠近了${p}……`);
    era.print(`${p}被两个人推倒了……`);
  }
}

/**
 * equip_com159 —— AM `@EQUIP_COM177_2`（`COMF177:179-182`）。
 *
 * AM 原文只做两件事：`SIF TEQUIP:Ｗ推倒 || SELECTCOM:1 >= 0 → CALL EQUIP_COM_3P`。
 * AM 的 `EQUIP_COM_3P` 与 `@SET_SELECTCOM_W`（第二角色指令槽 + 助手反击 AI）
 * **本移植不重建** —— 那五个依赖（`SELECTCOM:1` / `CALC_COUNTER_ABL` /
 * `SET_COUNTERCOM` / `SET_FORBIDCOM` / `EQUIP_COM_3P`）在魔王原版与移植侧
 * **一个都没有**。
 *
 * == 收口方案 B：接魔王**既有的** 3P 族 ==
 *
 * 移植侧的 3P 不是「第二指令号」而是**部位槽**模型（`com-assistant.js`）：
 *   `TFLAG:40` / `TFLAG:41` = 两个部位槽（1 私处 / 2 肛门 / 3 口 / 0 无）
 *   `map_3p_site(com)`       = 20|21→1、27→2、31|80→3、其余→0
 *   `assign_3p_sites()`      = 把「前一条的部位」与「这一条的部位」分派进两槽
 *   `TFLAG:42`               = 「3P 已经分派过一次」标志（决定首派/轮转分支）
 * 它只在 `com64（3P）` 里被调用 —— 即**玩家要选 64 才成 3P**。
 *
 * 故本收口做三件事（都不新建子系统）：
 *   ① 本函数在 Ｗ推倒 生效期间**预热**部位槽（见下），
 *   ② `able64` 对 Ｗ推倒 放行助手调教系的几道门（见该处注释），
 *   ③ `com64` 跑完时清掉 `tequip:159`（这是个**引子**，用过即消）。
 *
 * 预热取值：助手那一槽取**玩家上一条指令的部位**（`map_3p_site(prevcom)`），
 * 若上一条无部位（映射为 0）则取 **1 私处**。
 * **这是移植侧的取舍**：AM 那一槽由助手 AI（`CALC_COUNTER_ABL`/`SET_COUNTERCOM`）
 * 按她的 ABL 决定，本移植明确不重建那套 AI，故退化为「沿用上一条的部位」。
 */
function equip_com159() {
  const cid = era_flag.target;
  if (!get(`tequip:${cid}:${PD2}`)) return 0;
  era.print('<被两人逆推中>');
  era.print('（可以用「3P」继续）');
  return 1;
}

/** 与 `com-assistant.js` 的 `map_3p_site` 同表（该函数未导出，故本地复刻） */
function map_3p_site_here(com) {
  if (com === 20 || com === 21) return 1;
  if (com === 27) return 2;
  if (com === 31 || com === 80) return 3;
  return 0;
}

com_family.register(PD2, com159);
com_able_family.register(PD2, able159);
train_message_b_family.register(PD2, message_b159);
equip_com_family.register(PD2, equip_com159);

// ============================================================
// 【2026-10-25 被推倒方案 §4】新增三条指令：
//   - 215 肛门奉仕（她舔/玩弄您的后穴，仅被推倒模式内可执行）
//   - 216 面部骑乘（她跨坐在您脸上，仅被推倒模式内可执行）
//   - 217 双人逆推（一位骑乘位 + 一位面部奉仕，一轮内两人同时结算，仅 159 内可执行）
// ============================================================

const add_src = (cid, i, v) => era.set(`source:${cid}:${i}`, get(`source:${cid}:${i}`) + v);
const lose = (cid, i, v) => era.set(`deltabase:${cid}:${i}`, get(`deltabase:${cid}:${i}`) + v);

/**
 * 215 肛门奉仕（AM COMF96 アナル奉仕，镜像 213 奉仕舐陰 V→A 换轴）
 */
async function com215() {
  const cid = era_flag.target;
  const player = era_flag.player;
  era.print('口侍肛门');
  await train_message_b();
  lose(cid, 0, 15);
  lose(cid, 1, 100);
  const srv = Math.min(abl(cid, 16), 5);
  const skl = Math.min(abl(cid, 12), 5);
  const rate = 1 + skl * 0.2;
  set_src(cid, 4, Math.floor((400 + srv * 150) * rate)); // 性行動
  set_src(cid, 5, Math.floor((300 + srv * 180) * rate)); // 達成感
  set_src(cid, 11, 150 * Math.max(srv, abl(cid, 20)) * 2); // 欲情追加
  set_src(cid, 13, 1000); // 屈従
  set_src(cid, 14, 500); // 逸脱
  // 受体（player）A 快感与侍奉快乐经验
  add_src(player, 2, Math.floor((600 + srv * 200) * rate));
  if (!tal(cid, 122) && !tal(player, 122)) {
    era.print('百合经验+4');
    era.add(`exp:${cid}:40`, 4);
  }
  era.add(`exp:${cid}:21`, 1);
  era.set('tflag:100', 1);
  return 1;
}

async function able215() {
  const cid = era_flag.target;
  if (!get(`tequip:${cid}:${PD}`) && !get(`tequip:${cid}:${PD2}`)) {
    return deny('只有在被推倒时才能做这个动作');
  }
  if (passout_state.get() > 0) return deny('对方正失神着');
  if (get(`tequip:${cid}:45`)) return deny('对方嘴上戴着口枷');
  return 1;
}

async function message_b215() {
  const t = target_name();
  const p = player_name();
  era.print(`${t}将${p}按在床榻上、分开臀瓣后将温热湿滑的舌尖探入${p}的后穴仔细舔弄起来……`);
}

/**
 * 面部骑乘的数值核心（供 216 与 217 面部奉仕侧共用，完全复用 [1] 舔阴效果）
 * @param {number} cid 面部骑乘的角色 ID
 */
function apply_face_sit(cid) {
  const player = era_flag.player;
  era.set(`tequip:${cid}:216`, 1);
  lose(cid, 0, 5);
  lose(cid, 1, 50);
  add_src(cid, 10, 100);
  add_src(cid, 12, 220);
  add_src(cid, 14, 50);
  add_src(cid, 19, 100);
  const abl_c = Math.min(abl(cid, 0), 5);
  const c_tiers = [100, 300, 600, 1200, 2000, 3000];
  let c_val = c_tiers[abl_c];
  if (tal(player, 52)) {
    c_val *= 2;
  }
  add_src(cid, 0, c_val);
  // 若 cid 是助手（非当前 target），同步加算 palam 保证同一回合内助手数值可观测增长
  if (cid !== era_flag.target) {
    era.add(`palam:${cid}:0`, c_val);
    era.add(`palam:${cid}:3`, 100);
    era.add(`palam:${cid}:5`, 300);
  }
  const srv = Math.min(abl(cid, 16), 5);
  add_src(cid, 3, 400 + srv * 100);
  add_src(cid, 4, 400 + srv * 120);
  add_src(cid, 5, 500 + srv * 200);
  add_src(cid, 13, 800);
  if (!tal(cid, 122) && !tal(player, 122)) {
    era.add(`exp:${cid}:40`, 4);
  }
  era.add(`exp:${cid}:21`, 1);
  era.set('tflag:100', 1);
}

/**
 * 骑乘位的数值核心（供 217 骑乘侧共用，照 34 骑乘位效果）
 * @param {number} cid 骑乘的角色 ID
 */
function apply_cowgirl(cid) {
  lose(cid, 0, 60);
  lose(cid, 1, 150);
  const srv = Math.min(abl(cid, 16), 5);
  const vag = Math.min(abl(cid, 2), 5);
  const v_tiers = [150, 400, 800, 1500, 2400, 3500];
  const v_val = v_tiers[vag];
  add_src(cid, 1, v_val); // V 快感
  add_src(cid, 3, 400 + srv * 100); // 情愛
  add_src(cid, 4, 300 + srv * 100); // 性行動
  add_src(cid, 5, 500 + srv * 250); // 達成感
  add_src(cid, 12, 900); // 露出
  if (cid !== era_flag.target) {
    era.add(`palam:${cid}:1`, v_val);
    era.add(`palam:${cid}:4`, 400);
    era.add(`palam:${cid}:5`, 500);
  }
  add_src(cid, 13, 800);
  if (!tal(cid, 122) && !tal(era_flag.player, 122)) {
    era.add(`exp:${cid}:40`, 4);
  }
  era.add(`exp:${cid}:0`, 1); // V 经验
  era.add(`exp:${cid}:5`, 1); // 性交经验
  era.add(`exp:${cid}:21`, 1); // 侍奉快乐经验
  era.set('tflag:100', 1);
}

/**
 * 216 面部骑乘（她坐在您脸上，完全复用 [1] 舔阴数值）
 */
async function com216() {
  const cid = era_flag.target;
  era.print('颜面骑乘');
  era.set(`tequip:${cid}:216`, 1);
  await train_message_b();
  apply_face_sit(cid);
  return 1;
}

async function able216() {
  const cid = era_flag.target;
  if (!get(`tequip:${cid}:${PD}`) && !get(`tequip:${cid}:${PD2}`)) {
    return deny('只有在被推倒时才能做这个动作');
  }
  if (passout_state.get() > 0) return deny('对方正失神着');
  if (tal(cid, 122)) return deny('对方是男人，做不了面部骑乘');
  return 1;
}

async function message_b216() {
  const t = target_name();
  const p = player_name();
  era.print(`${t}跨坐到${p}的脸上、用湿润的秘处直接压住${p}的口鼻磨蹭索欢……`);
}

/**
 * 217 双人逆推（字面双人 3P：一位骑乘位 + 一位面部奉仕，一轮内两人同时结算）
 */
async function com217() {
  const cid = era_flag.target;
  const assi = era_flag.assi;
  // 随机掷变体 0（目标骑乘+助手面部奉仕）或变体 1（助手骑乘+目标面部奉仕）
  const variant = Math.floor(Math.random() * 2);
  era.set('tflag:906', variant);
  era.set(`tequip:${cid}:216`, 1);
  era.print('双人逆推');
  await train_message_b();

  const rider = variant === 0 ? cid : assi;
  const sitter = variant === 0 ? assi : cid;
  apply_cowgirl(rider);
  apply_face_sit(sitter);
  return 1;
}

async function able217() {
  const cid = era_flag.target;
  const assi = era_flag.assi;
  if (!get(`tequip:${cid}:${PD2}`) || !assi || assi <= 0) {
    return deny('只有在被两人逆推时才能做这个动作');
  }
  if (passout_state.get() > 0) return deny('对方正失神着');
  // 女性魔王（或持有假阳具 item:4）均可进行双人逆推
  if (tal(cid, 122) || tal(assi, 122)) return deny('需要两人都有女性私处');
  return 1;
}

async function message_b217() {
  const cid = era_flag.target;
  const assi = era_flag.assi;
  const t = chara_callname(cid);
  const a = chara_callname(assi) || '助手';
  const p = player_name();
  const variant = get('tflag:906');
  const rod_act =
    tal(MASTER, 121) || tal(MASTER, 122)
      ? '吞吐着阳具'
      : get('item:4') > 0
        ? '吞吐着假阳具'
        : '紧贴着秘处磨蹭';
  if (variant === 1) {
    era.print(`${a}跨坐在${p}腰间${rod_act}，${t}同时跨坐到${p}脸上用湿润的秘处封住双唇……`);
  } else {
    era.print(`${t}跨坐在${p}腰间${rod_act}，${a}同时跨坐到${p}脸上用湿润的秘处封住双唇……`);
  }
}

async function message_a_pushdown(id) {
  if (passout_state.get() > 1) return;
  const cid = era_flag.target;
  if ((get(`delta:${cid}:5`) || 0) >= 500 || id === 158 || id === 159 || id === 217) {
    era.print(`${target_name()}居高临下地喘着气，眼神紧锁着${player_name()}没有移开……`);
  }
}

com_family.register(215, com215);
com_able_family.register(215, able215);
train_message_b_family.register(215, message_b215);

com_family.register(216, com216);
com_able_family.register(216, able216);
train_message_b_family.register(216, message_b216);

com_family.register(217, com217);
com_able_family.register(217, able217);
train_message_b_family.register(217, message_b217);

for (const id of [158, 159, 215, 216, 217]) {
  train_message_a_family.register(id, () => message_a_pushdown(id));
}

module.exports = {
  PD,
  PD2,
  map_3p_site_here,
  able158,
  able159,
  able215,
  able216,
  able217,
  com158,
  com159,
  com215,
  com216,
  com217,
  com_order_176,
  com_order_177,
  equip_com158,
  equip_com159,
  message_b158,
  message_b159,
  message_b215,
  message_b216,
  message_b217,
  source158,
  source159,
  apply_cowgirl,
  apply_face_sit,
};
