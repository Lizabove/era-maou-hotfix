/**
 * @file 爱抚系指令族（0-9）：com0–com9、0–9 号可用性检查、
 * train_message_b / train_message_a 的本族分支及 get_adv_com 的本族升格规则
 * （issue #219 / J9）。
 *
 * == 变量承载 ==
 *
 *   - SOURCE:xx → `source:${cid}:${xx}`（nextTurnInTrain 每回合清零）；
 *   - LOSEBASE:0/1 → `deltabase:${cid}:0/1` 的负值累加，结算在回合循环；
 *   - UP:xx（train_message_a 读）→ `delta:${cid}:${xx}`（nextTurnInTrain
 *     结算 delta→palam，A 文在其前运行，因此读取未结算的增量）；
 *   - A/S/Y：com3 / com6 / com7 判定段的累加值。
 *     com_order 以参数显式传递（#214）；com3 的 A/V 与 com6 的 Y
 *     跨 train_message_b 调用保留（B 分支 3 读 A/V，com6 的 SOURCE:8
 *     读判定段算出的 Y），由本模块的 last_order 保存。
 *     train_message_b 由 selectcom 对应的指令在判定段之后调用，
 *     因而不会读取其他指令留下的状态；
 *   - MASTER 恒为角色 0。
 *
 * == 输出格式（一次 print 一行，PR #30/#53） ==
 *
 * 引擎每次 print 调用即一行。判定段（com_order 明细 + 本指令贡献 +
 * 合计 + 实行值）需要显示为一行，因此 com_order 自 #219 起
 * 返回段落数组、不自行打印，由调用方拼接后一次 print。
 *
 * 自动调教已随 #218 在 ere/event/event-autotrain.js 实现，
 * 由 dungeon 域调用，与本文件的 com0 / com3 是不同的调用路径，
 * 不需要在此登记（#459）。
 *
 * com8 直接调用 confirm_lost_virgin，处理夺处女确认（#216）。
 *
 * == 升格规则的缺失语义 ==
 *
 * 规则注册在可直选空间（#213），通过 com_able_family 检查高级指令可用性。
 * 目标检查尚未注册时，whenMissing: 0 使其不升格；注册后自动接通。
 * 本族六个 CASE 不修改 FLAG:71 / TFLAG:42（体位族 CASE 20–34 才有此副作用）。
 * 升格目标尚未实现时，上抛 COM_MISSING，回合循环丢弃本回合并重新要求输入。
 */

const era = require('#/era-electron');
const { emit_stature_flavor } = require('#/system/train/stature-gate');
const passout_state = require('#/system/train/passout-state');
// 【#801】可用性检查的否决理由通道（灰按钮点开显示「不能实行的理由」）
const { deny } = require('#/system/train/able-reason');
const era_flag = require('#/era-utils/era-flag');
const { PALAMLV } = require('#/era-utils/palam-level');
// 插入类「液体追加」共用尾巴（2026-10-22 拍板 A）
const { add_v_liquid } = require('#/system/train/insertion-liquid');
const { chara } = require('#/facade/chara');
const { chara_callname } = require('#/utils/callname-utils');
const { e_get, monster_name } = require('#/dungeon/monster-data');
const {
  clothtype_main2_text,
  clothtype_special_text,
} = require('#/page/page-clothtype');
const { com_order } = require('#/system/train/com-order');
// 【0.5.0 需求 4 补丁 2026-10-25】判定段的静默探测（未达实行值的行动不进菜单）
const exec_gate = require('#/system/train/exec-gate');
const { adv_com_family, get_adv_com } = require('#/system/train/com-adv');
const {
  COM_MISSING,
  com_able_family,
  com_family,
} = require('#/system/train/com-family');
const {
  is_resisting,
  train_message_a_family,
  train_message_b,
  train_message_b_family,
} = require('#/system/train/train-message');
const { confirm_lost_virgin } = require('#/system/train/com-vaginasex');
// 服装的统一判定与「就地脱衣」（Phase 1；口径见 cloth-query.js 文件头）
const { can_reach, expose } = require('#/system/cloth/cloth-query');

// —— 纯数据表（错一格不会报错——每档的用例与变异条目固定住） ——

// EXPLV：经验等级阈值
// 各等级从 0 起依次取下表值。
const EXPLV = [0, 1, 4, 20, 50, 200, 400, 700, 1000, 1500, 2000];

/** times：整数乘小数后向下取整。 */
const times = (v, m) => Math.floor(v * m);

// COM0ABL:0/1 分档 → [SOURCE:0, SOURCE:3] / [SOURCE:17, SOURCE:3 增量]
const ABL_C_TIERS_COM0 = [
  [20, 25],
  [100, 50],
  [500, 80],
  [1200, 100],
  [2000, 115],
  [2800, 125],
];
const ABL_B_TIERS_COM0 = [
  [15, 25],
  [50, 50],
  [300, 80],
  [700, 100],
  [1100, 115],
  [1600, 125],
];

// COM1ABL:0 → SOURCE:0
const ABL_C_TIERS_COM1 = [40, 160, 700, 1500, 2400, 3300];

// COM2ABL:3 → [SOURCE:2, SOURCE:13]
const ABL_A_TIERS_COM2 = [
  [50, 300],
  [120, 350],
  [300, 400],
  [700, 650],
  [1100, 1000],
  [1500, 1500],
];

// COM3ABL:0 → [SOURCE:0, SOURCE:12, SOURCE:13]（通常态）
const ABL_C_TIERS_COM3 = [
  [15, 2000, 500],
  [50, 2300, 800],
  [300, 2600, 1200],
  [700, 2900, 1900],
  [1100, 3200, 2500],
  [1600, 3500, 3000],
];
// COM3（淋浴态）ABL:0 → [SOURCE:0, SOURCE:12, SOURCE:13]
const ABL_C_TIERS_COM3_SHOWER = [
  [150, 1000, 50],
  [400, 1300, 80],
  [800, 1600, 120],
  [1200, 1900, 190],
  [1500, 2200, 250],
  [1800, 2500, 300],
];
// COM3ABL:2/3 → [A|B 累加, D 累加]（振动/后庭振动共用）
const ABL_VA_TIERS_COM3 = [
  [40, 150],
  [120, 400],
  [300, 700],
  [500, 900],
  [650, 1000],
  [850, 1200],
];
// COM3（淋浴态）ABL:2 → [SOURCE:1, D]
const ABL_V_TIERS_COM3_SHOWER = [
  [0, 0],
  [100, 300],
  [200, 400],
  [300, 500],
  [400, 600],
  [500, 700],
];
// COM3（淋浴态）ABL:3 → [B 赋值, D 累加]
const ABL_A_TIERS_COM3_SHOWER = [
  [40, 150],
  [120, 400],
  [300, 700],
  [500, 900],
  [650, 1000],
  [850, 1200],
];

// COM4ABL:0 → SOURCE:0
const ABL_C_TIERS_COM4 = [50, 200, 800, 1600, 2400, 3200];

// COM5ABL:1 → [SOURCE:17, SOURCE:3]
const ABL_B_TIERS_COM5 = [
  [20, 50],
  [100, 100],
  [500, 160],
  [1200, 200],
  [2000, 230],
  [2800, 250],
];

// COM6ABL:16 → [SOURCE:4, SOURCE:5, SOURCE:8 系数]
const ABL_SERVE_TIERS_COM6 = [
  [50, 10, 4.0],
  [150, 50, 2.5],
  [200, 100, 1.5],
  [250, 180, 1.0],
  [300, 300, 0.5],
  [350, 500, 0.1],
];
// COM6ABL:12 → [SOURCE:4 系数, SOURCE:5 系数]
const ABL_SKILL_TIERS_COM6 = [
  [0.5, 0.5],
  [0.8, 0.8],
  [1.0, 1.0],
  [1.5, 1.5],
  [2.5, 2.5],
  [4.0, 4.0],
];
// COM6（兽奸态）ABL:39 → SOURCE:8 系数 / [SOURCE:3, SOURCE:10]
const ABL_DOG_TIERS_COM6 = [
  null, // Lv0：仅 ×2.00，无 SOURCE:3/10 写入
  null, // Lv1：仅 ×1.00
  [0, 0, 0.8], // Lv2：TFLAG:100 = 1
  [100, 0, 0.5], // Lv3
  [300, 100, 0.3], // Lv4
  [800, 200, 0.1], // Lv5+
];

// COM7ABL:2 → [SOURCE:12, SOURCE:13]
const ABL_V_TIERS_COM7 = [
  [1500, 300],
  [1800, 600],
  [2100, 1000],
  [2400, 1500],
  [2700, 2100],
  [3000, 2800],
];
// COM7ABL:16 → [SOURCE:4, SOURCE:5]
const ABL_SERVE_TIERS_COM7 = [
  [100, 50],
  [150, 100],
  [200, 200],
  [250, 300],
  [300, 500],
  [350, 750],
];
// COM7ABL:17 → [SOURCE:7 增量, SOURCE:12 系数, SOURCE:5 系数]
const ABL_EXPO_TIERS_COM7 = [
  [0, 1.0, 1.0],
  [100, 1.2, 1.2],
  [300, 1.4, 1.4],
  [800, 1.6, 1.6],
  [1500, 2.0, 2.0],
  [2500, 3.0, 3.0],
];

// COM8ABL:2 → [SOURCE:1, SOURCE:13]
const ABL_V_TIERS_COM8 = [
  [10, 150],
  [50, 250],
  [250, 400],
  [600, 700],
  [1200, 1300],
  [1800, 2000],
];

// COM9ABL:3 → SOURCE:2
const ABL_A_TIERS_COM9 = [5, 50, 200, 500, 1000, 1800];

// —— 共享读取助手（#13：未声明下标读值得 undefined，一律 || 0 / ?? '' 默认值处理） ——

/** 目标/调教者的 SOURCE 读写 */
function make_src_helpers(cid) {
  return {
    src: (idx) => era.get(`source:${cid}:${idx}`) || 0,
    set: (idx, v) => era.set(`source:${cid}:${idx}`, v),
  };
}

/** LOSEBASE:0/1 → deltabase 负向累加（引擎 base += deltabase 并钳位） */
const lose = (cid, i, v) => era.add(`deltabase:${cid}:${i}`, -v);

/** 目标角色的 TEQUIP 读数（装备位由装备指令写入）。 */
const tequip = (idx) => era.get(`tequip:${era_flag.target}:${idx}`) || 0;

/** 污垢双向移动：a |= b 后 b |= a，两边同为原两值的按位或。 */
function stain_exchange(cid_a, idx_a, cid_b, idx_b) {
  const merged =
    (era.get(`stain:${cid_a}:${idx_a}`) || 0) |
    (era.get(`stain:${cid_b}:${idx_b}`) || 0);
  era.set(`stain:${cid_a}:${idx_a}`, merged);
  era.set(`stain:${cid_b}:${idx_b}`, merged);
}

/**
 * 百合/断背经验的共用段，exp:40/41 由 train 域维护。
 * @param {number} target 目标
 * @param {number} player 调教者
 * @param {number} yuri 百合经验增量
 * @param {number} [homo] 断背经验增量（不传时不增加断背经验）
 */
function print_same_sex_exp(target, player, yuri, homo) {
  const target_male = era.get(`talent:${target}:122`);
  const player_male = era.get(`talent:${player}:122`);
  if (!target_male && !player_male) {
    era.print(`百合经验+${yuri}`); // 百合经验增量
    era.add(`exp:${target}:40`, yuri);
  } else if (homo !== undefined && target_male && player_male) {
    era.print(`断背经验+${homo}`);
    era.add(`exp:${target}:41`, homo);
  }
}

/**
 * 爱情经验的共用段（CFLAG:2 好感度累计 ≥ 1000 且主人亲自调教才发生）。
 * @param {number} target 目标
 * @param {number} e 增量（调用方先按指令规则组好 E）
 */
function print_love_exp(target, e) {
  if ((era.get(`cflag:${target}:2`) || 0) >= 1000 && era_flag.assiplay === 0) {
    era.print(`爱情经验+${e}`); // 爱情经验增量
    era.add(`exp:${target}:23`, e);
  }
}

/**
 * 调教者的初吻记录（com1 / com4 / com6 / com9）：CFLAG:PLAYER:16 == -1 时
 * 按指令记录码位和对象名；码位 301/201/401/1 由各指令传入。
 * @param {number} player 调教者
 * @param {number} target 目标
 * @param {number} code CFLAG:PLAYER:16 的写入值
 */
function record_player_first_kiss(player, target, code) {
  if ((era.get(`cflag:${player}:16`) || 0) === -1) {
    era.set(`cflag:${player}:16`, code);
    era.set(`cstr:${player}:4`, chara_callname(target)); // CSTR:4 = 初吻对象名
  }
}

// 指令开头检查升格；目标未实现时上抛 COM_MISSING，
// 回合循环据此丢弃本回合。
async function jump_advanced(n) {
  const adv = await get_adv_com(n);
  if (adv === n) {
    return false;
  }
  // 【0.5.0 需求 4 补丁 2026-10-25】静默探测中只跳「带判定段」的目标：
  //   128/133 这类升格目标没有判定段，跑起来会把整段结算做完（真写存档）。
  if (!exec_gate.jump_allowed(adv)) return false;
  return com_family.call(adv, { whenMissing: COM_MISSING });
}

/**
 * AM `SOURCE_EXABL(值, "指靈活"/"舌靈活", PLAYER)`（`TRAIN/FUNCTION_COM.ERB:881-898`）
 * 的**乘率那一半** —— 调教者技巧乘区（2026-10-19 补件·A4，工单 AM0→0）。
 *
 * == AM 原文（逐行）==
 * ```erb
 * ABL_VALUE = MIN(ABL:ACTOR:ARGS, 6)
 * IF PREVPLAY("絶頂", ACTOR)
 *     LOCAL = MULTIPLY(ARG + 20 * ABL_VALUE, 100 + ABL_VALUE)
 * ELSE
 *     LOCAL = MULTIPLY(ARG + 100 * ABL_VALUE, 100 + 3 * ABL_VALUE)
 * ENDIF
 * SIF ABL:ACTOR:ARGS > 6
 *     LOCAL = MULTIPLY(LOCAL, 100 + ABL:ACTOR:ARGS - 6)
 * ```
 * == 为什么只取乘率、不搬 `+100×级` 的加法项 ==
 *   ① **量纲**（铁律 17）：AM 的加法项是给 `CALCF("Ｃ刺激"/"Ｂ刺激")` 那种几百到几千
 *      量级的基础值配的；而本作 com0 的阴核/乳房快感取**魔王原表**
 *      （`ABL_C_TIERS_COM0` 的 Lv0 = 20、`ABL_B_TIERS_COM0` 的 Lv0 = 15）
 *      —— 照搬 `+100×级` 会让 Lv0 直接从 20 跳到 700 以上（30 倍），属量纲错配。
 *   ② **轴**：本作没有 `ABL:指靈活/舌靈活`（`yml/Abl.yml` 全表无此三名），
 *      项目既有口径是退化到 **`abl:12 技巧`**（同 `com-urethra.js:604-607` 的记载）。
 *   ③ `abl:12` 是 **0-5**、AM 的是 **0-10** ⇒ ×2 代入（同 `com-urethra.js:619`）。
 *   ⚠ `PREVPLAY("絶頂", ACTOR)`（调教者前一次绝顶过）那一支**未落**：本作没有
 *     这个跨回合状态 —— 与 `com-urethra.js:621-622` 的同款记档一致。
 *   ⚠ 与 `com-urethra.js:618` 的 `source_exabl` **同式但不同半**（那边含加法项，
 *     因为尿道族的基础值本身就是照 AM 的 `CALCF` 公式算的）。
 *   ⚠ 这里**不 require `com-urethra`**：反向 require 会让只桩白名单模块的
 *     `com0-probe.cjs` 连带加载 com-urethra 而崩（2026-10-19 实测，见本文件
 *     `:3983-3985` 对同一陷阱的记载）。
 *
 * ⇒ 效果：技巧越高，爱抚的阴核/乳房快感最多约 **+23%**（技巧 5 → ×1.18×1.04）。
 *
 * @param {number} value 被乘的基础值
 * @param {number} lv05 调教者的 `abl:12 技巧`（本作尺度 0-5）
 * @returns {number} 乘区后的值
 */
function source_exabl_rate(value, lv05) {
  const lv_raw = lv05 * 2; // 本作 0-5 → AM 的 0-10 尺度
  const lv = Math.min(lv_raw, 6); // `MIN(ABL:ACTOR:ARGS, 6)`
  let local = Math.floor((value * (100 + 3 * lv)) / 100);
  if (lv_raw > 6) local = Math.floor((local * (100 + lv_raw - 6)) / 100); // `SIF ABL > 6`
  return local;
}

/**
 * com0：爱抚（#45 实现，#219 移入族模块）。
 * @returns {Promise<number>} 返回 1
 */
async function com0() {
  const target = era_flag.target;
  const player = era_flag.player;
  const { src, set } = make_src_helpers(target);

  era.print('爱抚'); // 指令名标题行
  await train_message_b();

  // —— 源计算 ——
  lose(target, 0, 5);
  lose(target, 1, 50);

  // 阴核/乳房/情爱源由回合循环清零，因此此处只写本指令的增量；
  // 性行动/不洁/露出源直接赋值。
  set(4, 60);
  set(8, 30);
  set(12, 100);

  // ABL:0（阴蒂感觉）分档
  const abl_c = Math.min(Math.floor(era.get(`abl:${target}:0`) || 0), 5);
  set(0, ABL_C_TIERS_COM0[abl_c][0]);
  set(3, ABL_C_TIERS_COM0[abl_c][1]);

  // ABL:1（乳房感觉）分档（SOURCE:3 是增量累加）
  const abl_b = Math.min(Math.floor(era.get(`abl:${target}:1`) || 0), 5);
  set(17, ABL_B_TIERS_COM0[abl_b][0]);
  set(3, src(3) + ABL_B_TIERS_COM0[abl_b][1]);

  // 【2026-10-19 补件·A4】AM 的**调教者技巧乘区**（工单 AM0→0：本作原先完全没有）。
  //   AM `COMF0_愛撫.ERB:21-22` 把阴核/乳房快感**转调三成**给 `SOURCE_COM7, 30` /
  //   `SOURCE_COM5, 30`；而那两条在算完 `CALCF("Ｃ刺激"/"Ｂ刺激", 1)` 之后各挂一次
  //   `SOURCE_EXABL(…, "指靈活"/"舌靈活", PLAYER)`
  //   （`COMF7_アソコ愛撫.ERB:51-52` · `COMF5_胸愛撫.ERB:52,55`）
  //   ⇒ **技巧越高，爱抚越快感越强**。
  //   本作：基础值仍是**魔王原表**（铁律 17「原作数值不动」），只补这一层乘区；
  //   位置在 AM 的同一处（转调发生在 com0 自己的接吻削减之前）。
  //   公式与取舍见 `source_exabl_rate` 的头注。
  const exabl = (v) => source_exabl_rate(v, Math.floor(era.get(`abl:${player}:12`) || 0));
  set(0, exabl(src(0))); // Ｃ快楽（阴核）
  set(17, exabl(src(17))); // Ｂ快楽（乳房）

  // 接吻侧修正。原版 COMF0_愛撫.ERB:74-119 是一条四支 IF/ELSEIF/ELSE 链，
  // 顺序固定：① 口污+ASSIPLAY（内层再判助手素质）→ ② 口塞 → ③ 初吻未体验
  // → ④ 常规修正。①命中但内层不成立时**不落到④**（原版同为单链）。
  const stain_of = (id, i) => era.get(`stain:${id}:${i}`) || 0;
  // 三支共用的同一条四行削减（原版 :78-81 / :85-88 / :91-94）
  const kiss_reduce = () => {
    set(8, 0);
    set(0, Math.floor(src(0) / 2));
    set(3, Math.floor(src(3) / 4));
    set(10, Math.floor(src(10) / 2));
  };
  const mouth_dirty =
    (stain_of(target, 0) & 1) !== 0 ||
    (stain_of(target, 0) & 4) !== 0 ||
    (stain_of(target, 0) & 8) !== 0 ||
    (stain_of(target, 0) & 32) !== 0;

  if (mouth_dirty && era_flag.assiplay !== 0) {
    // ① 口污 + 助手调教（原版 :76-82）：助手顺从 ≤3、反感污臭、且不持
    // 【不怕脏】时不接吻；不怕脏则照常接吻（故此处无 else）
    const assi = era_flag.assi;
    if (
      (era.get(`abl:${assi}:10`) || 0) <= 3 &&
      era.get(`talent:${assi}:62`) &&
      (era.get(`talent:${assi}:64`) || 0) === 0
    ) {
      kiss_reduce();
    }
  } else if (tequip(45)) {
    // ② 口塞使用中也不接吻（原版 :84-88）
    kiss_reduce();
  } else if ((era.get(`cflag:${target}:16`) || 0) === -1) {
    // ③ 初吻未体验 → 回避接吻，效果减（原版 :90-94）
    kiss_reduce();
  } else {
    // ④ 已有接吻经验：素质修正 + 主人口污加成 + 口污双向移动
    if (era.get(`talent:${target}:61`)) {
      set(8, Math.floor(src(8) / 4)); // 不怕污臭
    }
    if (era.get(`talent:${target}:62`)) {
      set(8, src(8) * 3); // 反感污臭
    }
    if (era.get(`talent:${target}:15`)) {
      set(8, src(8) * 2); // 高姿态
    }
    if (era.get(`talent:${target}:85`) && era_flag.assiplay === 0) {
      set(3, src(3) * 2); // 爱慕且主人亲自调教
      set(8, Math.floor(src(8) / 10));
    }
    if (era.get(`stain:${player}:0`)) {
      set(8, Math.floor((src(8) * 3) / 2)); // 主人口有污垢 → 150%
    }
    stain_exchange(target, 0, player, 0); // 口 ⇔ 口
  }

  // 兽奸中到此为止（原版 COMF0_愛撫.ERB:121-123 的 `SIF TEQUIP:89 / RETURN 1`）。
  // SOURCE 已在上面算完，跳过的是下面的污垢处理与经验上升。
  if (tequip(89)) {
    return 1;
  }

  // —— 污垢处理（原版 :128-142）——
  if (tequip(90)) {
    // 触手污垢：STAIN:1 与 STAIN:5 各置 2|4 位（原版四行 |=）
    era.set(`stain:${target}:1`, stain_of(target, 1) | 2 | 4);
    era.set(`stain:${target}:5`, stain_of(target, 5) | 2 | 4);
  } else {
    // 非触手：V/B ⇔ 指的污垢双向移动
    stain_exchange(target, 3, player, 1); // V ⇔ 指
    stain_exchange(target, 5, player, 1); // B ⇔ 指
  }

  // —— 经验增加 ——
  print_same_sex_exp(target, player, 5, 5); // 百合/断背同额
  print_love_exp(target, 2); // 爱情经验增量为 2

  return 1;
}

/**
 * com1：舔阴。
 * @returns {Promise<number>} 返回 1（升格跳转时为跳转目标的返回值）
 */
async function com1() {
  // 头部升格跳转（LOCAL = 1 → CASE 1：前回合口交/强制舔阴/六九式 → 69）
  const jumped = await jump_advanced(1);
  if (jumped !== false) {
    return jumped;
  }

  const target = era_flag.target;
  const player = era_flag.player;
  const { src, set } = make_src_helpers(target);

  era.print('舔阴');
  // 【2026-10-21 服装 Phase 1】就地脱衣：裙掀起来、内裤褪下去（改位域但可逆，
  //   调教结束 `re_clothed` 按顺从+露出<3 穿回）。放在 train_message_b 之前，
  //   描写层读到的就是「已经没有内裤」的状态。露出经验只在真的褪下时给一次。
  expose(target, 'V');
  await train_message_b();

  lose(target, 0, 5);
  lose(target, 1, 50);

  set(10, 100);
  set(12, 220);
  set(14, 50);
  // 【清账 2026-10-17 · ⑤b】AM `COMF1_クンニ.ERB:53` 的 `SOURCE:0:Ｖ液体追加 = 100`
  //   （无条件，在主块内）⇒ 本作按孔轴 `source:19`（`yml/Source.yml` 新增）。
  set(19, 100);

  // ABL:0（阴蒂感觉）分档 → SOURCE:0
  const abl_c = Math.min(Math.floor(era.get(`abl:${target}:0`) || 0), 5);
  set(0, ABL_C_TIERS_COM1[abl_c]);

  // 调教者擅用舌头（TALENT:PLAYER:52）或兽奸（TEQUIP:89）
  if (era.get(`talent:${player}:52`) || tequip(89)) {
    set(0, times(src(0), 2.0));
    set(16, src(16) + Math.floor(src(0) / 20));
  }

  // 兽奸提前返回
  if (tequip(89)) {
    return 1;
  }

  // ============================================================
  // 【2026-10-19 补件·工单 AM1→1】AM `COMF1_クンニ.ERB:32-33` + `:46-47`：
  //   `:32-33 SIF CHECK_COM("清潔舐陰", 1) → CALL SOURCE_COM13, 30`
  //     （舔**干净**的下体时，再叠 30% 的「7 号（自己扒开）」账）
  //   `:46-47 IF CHECK_COM("清潔舐陰",1) || COND("清潔舐陰フラグ",PLAYER) → TIMES Ｃ快楽, 0.05`
  //     （干净的下体几乎不给阴核快感 —— 这一条是 AM 的设计意图："舔的是干净肉"）
  //   本作**没有** `CHECK_COM("清潔舐陰")` 判据（全库无该词）⇒ 等价物取**污垢**：
  //     Ｖ 部位（`stain` 下标 **3**）上**没有 爱液(位1) / 精液(位4)** 两种液渍 ⇒ 视为干净
  //     （类别位见 `yml/Stain.yml:8-16`：1 爱液 / 2 阴茎 / 4 精液 / 8 肛门 / 16 母乳 / 32 尿）。
  //   `COND("清潔舐陰フラグ",PLAYER)`（**上一回合**舔过、本回合仍是干净的那条跨回合旗标，
  //     AM `:27-28` 在 COM 层 `SETFLAG "清潔舐陰",PLAYER` 置）**未落**：本作无跨回合 TCVAR 类旗标
  //     ⇒ 只落"当场干净"这一支（记档）。
  // ============================================================
  const clean_v = ((era.get(`stain:${target}:3`) || 0) & (1 | 4)) === 0;
  if (clean_v) {
    set(0, times(src(0), 0.05)); // AM `:47`
    const snap = source7(target, { snapshot: true }); // AM `:33` 的 `SOURCE_COM13, 30`
    const pct30 = (v) => Math.floor((v * 30) / 100);
    for (const [slot, v] of Object.entries(snap.slots)) {
      if (!v) continue;
      set(Number(slot), src(Number(slot)) + pct30(v));
    }
    lose(target, 0, pct30(snap.lose[0] || 0));
    lose(target, 1, pct30(snap.lose[1] || 0));
  }

  stain_exchange(target, 3, player, 0); // V ⇔ 口

  // 百合经验（本指令不增加断背经验）
  print_same_sex_exp(target, player, 3);
  record_player_first_kiss(player, target, 301);

  print_love_exp(target, 1); // E = 1

  return 1;
}

/**
 * com2：肛门爱抚。
 * @returns {Promise<number>} 返回 1
 */
async function com2() {
  const target = era_flag.target;
  const player = era_flag.player;
  const { src, set } = make_src_helpers(target);

  era.print('肛门爱抚');
  expose(target, 'A'); // 服装 Phase 1：掀后摆 / 褪内裤（同 com1，见 cloth-query.js）
  await train_message_b();

  // 【2026-10-19 拍板 B2=B】装着「肛用振动棒」时**整条源值改走道具**（AM `COMF2:33-34`），
  //   此时 com2 自己那对体力/气力账按 AM 的三支互斥**不生效**
  //   （①支的体力由道具源 `source164` 自己计）。
  const wearing_vibe = !!tequip(164); // 本作 164 = AM 33 肛用振動棒（`tequip` 读的就是本函数的目标）
  if (!wearing_vibe) {
    lose(target, 0, 20);
    lose(target, 1, 100);
  }

  set(12, 850);
  set(14, 200);

  // ABL:3（肛门感觉）分档 → [SOURCE:2, SOURCE:13]
  const abl_a = Math.min(Math.floor(era.get(`abl:${target}:3`) || 0), 5);
  set(2, ABL_A_TIERS_COM2[abl_a][0]);
  set(13, ABL_A_TIERS_COM2[abl_a][1]);

  // ⚠ 2026-10-18 补（AM 对照核对）：AM `COMF2_アナル愛撫.ERB:42` 的
  //   `SOURCE:0:情愛 = ABL:Ａ感覚 * 100`——本作 com2 原先**整条不写 SOURCE:3（情爱）**。
  //   量纲取本作（2026-10-18 拍板）：复用本族 com0 的 SOURCE:3 档表
  //   （`ABL_C_TIERS_COM0` 第二列，25〜125），**不搬 AM 的 0〜500**。
  set(3, ABL_C_TIERS_COM0[abl_a][1]);

  // EXP:1（肛门经验）分档 → [SOURCE:2/13 系数, SOURCE:6, SOURCE:14 增量]
  const exp_a = era.get(`exp:${target}:1`) || 0;
  if (exp_a < EXPLV[1]) {
    set(2, times(src(2), 0.2));
    set(13, times(src(13), 0.2));
    set(6, 500);
    set(14, src(14) + 200);
  } else if (exp_a < EXPLV[2]) {
    set(2, times(src(2), 0.5));
    set(13, times(src(13), 0.5));
    set(6, 400);
    set(14, src(14) + 100);
  } else if (exp_a < EXPLV[3]) {
    set(2, times(src(2), 1.0));
    set(13, times(src(13), 1.0));
    set(6, 300);
    set(14, src(14) + 50);
  } else if (exp_a < EXPLV[4]) {
    set(2, times(src(2), 1.2));
    set(13, times(src(13), 1.2));
    set(6, 200);
  } else if (exp_a < EXPLV[5]) {
    set(2, times(src(2), 1.6));
    set(13, times(src(13), 1.6));
    set(6, 100);
  } else {
    set(2, times(src(2), 1.8));
    set(13, times(src(13), 1.8));
    set(6, 50);
  }

  // PALAM:3（润滑）与 PALAM:21（Ａ潤）取高分档 → [SOURCE:2/13 系数, SOURCE:6 系数]
  const palam_lube = Math.max(
    era.get(`palam:${target}:3`) || 0,
    era.get(`palam:${target}:21`) || 0,
  );
  set(20, src(20) + 120 + abl_a * 40);
  if (palam_lube < PALAMLV[1]) {
    set(2, times(src(2), 0.1));
    set(13, times(src(13), 0.1));
    set(6, times(src(6), 3.0));
  } else if (palam_lube < PALAMLV[2]) {
    set(2, times(src(2), 0.2));
    set(13, times(src(13), 0.2));
    set(6, times(src(6), 2.0));
  } else if (palam_lube < PALAMLV[3]) {
    set(2, times(src(2), 0.6));
    set(13, times(src(13), 0.6));
    set(6, times(src(6), 1.0));
  } else if (palam_lube < PALAMLV[4]) {
    set(2, times(src(2), 1.0));
    set(13, times(src(13), 1.0));
    set(6, times(src(6), 0.5));
  } else {
    set(2, times(src(2), 2.0));
    set(13, times(src(13), 2.0));
    set(6, times(src(6), 0.1));
  }

  // PALAM:5（欲情）分档 → SOURCE:2/13 系数
  const palam_lust = era.get(`palam:${target}:5`) || 0;
  const lust_m =
    palam_lust < PALAMLV[1]
      ? 0.3
      : palam_lust < PALAMLV[2]
        ? 0.6
        : palam_lust < PALAMLV[3]
          ? 1.0
          : palam_lust < PALAMLV[4]
            ? 1.3
            : 1.6;
  set(2, Math.max(12, times(src(2), lust_m)));
  set(13, times(src(13), lust_m));

  // 小人体型（TALENT:263）→ SOURCE:2 ×1.50
  if (era.get(`talent:${target}:263`)) {
    set(2, times(src(2), 1.5));
  }

  // 肛门敏感（105）/钝感（106）→ SOURCE:6/13/14 系数
  const a_sensitive = era.get(`talent:${target}:105`)
    ? 1.5
    : era.get(`talent:${target}:106`)
      ? 0.6
      : null;
  if (a_sensitive) {
    set(6, times(src(6), a_sensitive));
    set(13, times(src(13), a_sensitive));
    set(14, times(src(14), a_sensitive));
  }

  // 处女且看重贞操 → SOURCE:13 ×0.80 / SOURCE:14 ×0.50
  if (era.get(`talent:${target}:0`) && era.get(`talent:${target}:30`)) {
    set(13, times(src(13), 0.8));
    set(14, times(src(14), 0.5));
  }

  // 未熟（TALENT:135）→ SOURCE:6 ×2.00
  if (era.get(`talent:${target}:135`)) {
    set(6, times(src(6), 2.0));
  }

  // ============================================================
  // 【2026-10-19 拍板 B2=B】AM `COMF2_アナル愛撫.ERB:33-34`（三支互斥的**①**）：
  //   装着「肛用振動棒」时**整条源值改走该道具的插入源** ——
  //     `CALL SOURCE_INSERTION, "肛用振動棒", ARG, 130`
  //   ⇒ 上面那一整段普通肛门爱抚的源值**全部作废**（AM 是 IF/ELSE 互斥，不是叠加）。
  //
  //   数值本体复用 `source164`（`com-sm.js`，本作 AM33 的源值）：
  //     **延迟 require** —— 顶层 require 会让只桩白名单模块的探针
  //     （`com0-probe.cjs` 之类）连带加载 com-sm 而崩，同本文件 `:3983-3985` 的记档。
  //   激しさ **130**（基准 100）⇒ 照本族口径乘「疼痛 + Ａ快楽」**×1.30**
  //     （口径出处见 `com-sex.js` 的 `source27` A1 注）。
  //   ⚠ 取不到 com-sm（探针环境）时**保留普通支**，不抛错。
  //   ⚠ 同族的「②`CHECK("Ａ指挿入")`」支本作**没有那个状态位** ⇒ 记档未落。
  //   ⚠ **装着肛塞（165）不在这三支里**（回 AM 源核过）⇒ 它照走普通支 ✓
  //     （工单原文写「振动棒/肛塞」是不准的）。
  // ============================================================
  if (wearing_vibe) {
    const s164 = source164_or_null();
    if (s164) {
      for (let i = 0; i <= 20; i += 1) set(i, 0); // 作废普通支刚写的源值
      s164(target);
      set(6, times(src(6), 1.3)); // 疼痛
      set(2, times(src(2), 1.3)); // Ａ快楽
    }
  }

  // 污垢：触手 → A 位 |= 2/4；否则 A ⇔ 指
  if (tequip(90)) {
    era.set(`stain:${target}:4`, (era.get(`stain:${target}:4`) || 0) | 2 | 4);
  } else {
    stain_exchange(target, 4, player, 1);
  }

  // 经验增加：肛门经验按 ABL:3 档给 1-4
  const s = abl_a <= 1 ? 1 : abl_a <= 4 ? 2 : abl_a <= 7 ? 3 : 4;
  chara(target).dungeon.肛门经验 += s; // EXP:1 += S（exp:1 属主 dungeon，走门面）
  era.print(`肛门经验+${s}`);

  print_same_sex_exp(target, player, 2, 5);
  print_love_exp(target, 1);

  return 1; // （尾行）
}

/**
 * `com-sm.js` 的 `source164`（肛用振動棒 的插入源）—— **延迟取用**（2026-10-19 拍板 B2）。
 * 理由同本文件 `:3983-3985` 的记档：顶层 `require` 会让只桩白名单模块的探针
 * （`com0-probe.cjs` 之类）连带加载 com-sm 而崩。
 * 取不到时返回 `null` ⇒ 调用方（com2 的装着支）退回普通支，不抛错。
 * @returns {null | ((cid: number) => void)}
 */
let SOURCE164_CACHE;
function source164_or_null() {
  if (SOURCE164_CACHE === undefined) {
    try {
      const bus = require('#/system/event-bus-lite');
      SOURCE164_CACHE = bus.has_handler('train:source164')
        ? (...args) => bus.call_handler('train:source164', ...args)
        : null;
    } catch {
      SOURCE164_CACHE = null;
    }
  }
  return SOURCE164_CACHE;
}

// —— 共用执行判定（com3 / com6 / com7；输出格式见文件头） ——

/**
 * com3 / com6 的 A/V/Y 需要跨 train_message_b 调用保留。
 * B 分支 3 读 A/V（com3 判定段的累计值/门槛），com6 的 SOURCE:8 读 Y。
 * 调用顺序为「指令判定段 → train_message_b」，不会读取其他指令留下的状态。
 */
const order_state = { a: 0, v: 0, y: 0 };

/** 名字表读取（ablname/talentname/markname/palamname…） */
const name_of = (table, id) => era.get(`${table}:${id}`) ?? '';

/** 判定行助手：把「= A … 实行值 V」的收尾段拼进 parts。 */
function push_judge_tail(parts, a, v) {
  parts.push(` = ${a}`); // 累计值
  parts.push(a < v ? ' < ' : a === v ? ' = ' : ' > '); // 三段分别追加，保证输出仍在同一行
  parts.push(`实行值${v}`); // 实行值
}

/**
 * com3：自慰。
 * @returns {Promise<number>} 返回 1；判定不过返回 0
 */
async function com3() {
  // 头部升格跳转（LOCAL = 3 → CASE 3：自慰 → 口交时自慰 → 125）
  const jumped = await jump_advanced(3);
  if (jumped !== false) {
    return jumped;
  }

  const target = era_flag.target;
  const player = era_flag.player;

  // 指令名行（装备前缀 + 手淫/自慰拼成一行）
  let title = '';
  if (tequip(53)) {
    title += '公开';
  }
  if (tequip(54)) {
    title += '野外';
  }
  if (tequip(18)) {
    title += '沐浴';
  }
  if (tequip(11) && tequip(13)) {
    title += '二穴振动';
  } else if (tequip(11)) {
    title += '振动';
  } else if (tequip(13)) {
    title += '后庭振动';
  }
  era.print(
    title +
      (tequip(53) || tequip(54) || tequip(11) || tequip(13) || tequip(18)
        ? '手淫'
        : '自慰'),
  );

  // —— 执行判定 ——
  let a = 0;
  let s = 0;
  const { a: order_a, s: order_s, parts } = await com_order(0, 0);
  a = order_a;
  s = order_s;

  const abl = (i) => Math.floor(era.get(`abl:${target}:${i}`) || 0);
  const talent = (i) => era.get(`talent:${target}:${i}`);
  const plus = () => {
    if (s) {
      parts.push(' + ');
    }
  };
  const minus = () => parts.push(' - ');

  // ABL:11 欲望 ×3
  if (abl(11)) {
    plus();
    a += abl(11) * 3;
    parts.push(`${name_of('ablname', 11)}LV${abl(11)}(${abl(11) * 3})`);
    s = 1;
  }
  // ABL:17 露出癖 ×4
  if (abl(17)) {
    plus();
    a += abl(17) * 4;
    parts.push(`${name_of('ablname', 17)}LV${abl(17)}(${abl(17) * 4})`);
    s = 1;
  }
  // ABL:31 自慰中毒 ×3
  if (abl(31)) {
    plus();
    a += abl(31) * 3;
    parts.push(`${name_of('ablname', 31)}LV${abl(31)}(${abl(31) * 3})`);
    s = 1;
  }
  // MARK:1 快乐刻印 ×3
  const mark1 = Math.floor(era.get(`mark:${target}:1`) || 0);
  if (mark1) {
    plus();
    a += mark1 * 3;
    parts.push(`${name_of('markname', 1)}LV${mark1}(${mark1 * 3})`);
    s = 1;
  }
  // PALAM:5 欲情 ×3（L > 0 才进）
  const palam5 = era.get(`palam:${target}:5`) || 0;
  const lust_l =
    palam5 < PALAMLV[1]
      ? 0
      : palam5 < PALAMLV[2]
        ? 1
        : palam5 < PALAMLV[3]
          ? 2
          : palam5 < PALAMLV[4]
            ? 3
            : palam5 < PALAMLV[5]
              ? 4
              : 5;
  if (lust_l) {
    plus();
    a += lust_l * 3;
    parts.push(`${name_of('palamname', 5)}LV${lust_l}(${lust_l * 3})`);
    s = 1;
  }
  // 克制（TALENT:20）-5（负项不查 S）
  if (talent(20)) {
    minus();
    a -= 5;
    parts.push(`${name_of('talentname', 20)}(5)`);
    s = 1;
  }
  // 害羞（TALENT:35）-5
  if (talent(35)) {
    minus();
    a -= 5;
    parts.push(`${name_of('talentname', 35)}(5)`);
    s = 1;
  }
  // 不知羞耻（TALENT:36）+2
  if (talent(36)) {
    plus();
    a += 2;
    parts.push(`${name_of('talentname', 36)}(2)`);
    s = 1;
  }
  // 容易自慰（TALENT:60）+5
  if (talent(60)) {
    plus();
    a += 5;
    parts.push(`${name_of('talentname', 60)}(5)`);
    s = 1;
  }
  // 接受快感（TALENT:70）+5
  if (talent(70)) {
    plus();
    a += 5;
    parts.push(`${name_of('talentname', 70)}(5)`);
    s = 1;
  }
  // 否定快感（TALENT:71）-5
  if (talent(71)) {
    minus();
    a -= 5;
    parts.push(`${name_of('talentname', 71)}(5)`);
    s = 1;
  }
  // 露出狂（TALENT:89）+10
  if (talent(89)) {
    plus();
    a += 10;
    parts.push(`${name_of('talentname', 89)}(10)`);
    s = 1;
  }
  // 媚药（TEQUIP:21，打印读 ITEMNAME:26）+8
  if (tequip(21)) {
    plus();
    a += 8;
    parts.push(`${name_of('itemname', 26)}(8)`);
    s = 1;
  }

  // 合计 + 实行值（公开+10、沐浴+3、振动+5、后庭振动+5）
  let v = 33;
  if (tequip(53)) {
    v += 10;
  }
  if (tequip(18)) {
    v += 3;
  }
  if (tequip(11)) {
    v += 5;
  }
  if (tequip(13)) {
    v += 5;
  }
  push_judge_tail(parts, a, v);
  // 【0.5.0 需求 4 补丁 2026-10-25】静默探测：未达线 ⇒ 不进菜单（见 exec-gate.js）
  if (exec_gate.is_probing()) exec_gate.verdict(a, v, parts);
  era.print(parts.join(''));
  await era.waitAnyKey(); // 等待确认

  // 不可执行
  if (a < v) {
    return 0;
  }
  order_state.a = a; // train_message_b_3 读 A/V
  order_state.v = v;

  await train_message_b();

  const { src, set } = make_src_helpers(target);
  lose(target, 0, 5);
  lose(target, 1, 50);
  set(14, 400);

  let va = 0; // A
  let vb = 0; // B
  let vc = 0; // C
  let vd = 0; // D

  // 录像中（TEQUIP:53）
  if (tequip(53)) {
    set(10, 50);
    set(11, 100);
  }

  // ABL:0（阴蒂感觉）→ [SOURCE:0, SOURCE:12, SOURCE:13]
  const abl_c3 = Math.min(abl(0), 5);
  set(0, ABL_C_TIERS_COM3[abl_c3][0]);
  set(12, ABL_C_TIERS_COM3[abl_c3][1]);
  set(13, ABL_C_TIERS_COM3[abl_c3][2]);

  // ABL:1（乳房感觉）→ SOURCE:17
  const abl_b3 = Math.min(abl(1), 5);
  set(17, [15, 50, 300, 700, 1100, 1600][abl_b3]);

  // 振动棒插入中（TEQUIP:11）
  if (tequip(11)) {
    // ABL:2 → A/D 累加
    const lvl = Math.min(abl(2), 5);
    va += ABL_VA_TIERS_COM3[lvl][0];
    vd += ABL_VA_TIERS_COM3[lvl][1];
    // EXP:0 档（即使无私处经验也保留此档）→ A 系数 / C 增量
    const exp_v = era.get(`exp:${target}:0`) || 0;
    if (exp_v < EXPLV[2]) {
      va = times(va, 0.6);
      vc += 150;
    } else if (exp_v < EXPLV[3]) {
      va = times(va, 1.0);
      vc += 20;
    } else if (exp_v < EXPLV[4]) {
      va = times(va, 1.2);
    } else if (exp_v < EXPLV[5]) {
      va = times(va, 1.4);
    } else {
      va = times(va, 1.6);
    }
    // 私处敏感（103）/钝感（104）→ C/D 系数
    const m = era.get(`talent:${target}:103`)
      ? 1.5
      : era.get(`talent:${target}:104`)
        ? 0.6
        : null;
    if (m) {
      vc = times(vc, m);
      vd = times(vd, m);
    }
    set(13, src(13) + vd); // 单独计算一次
  }

  // 后庭振动棒插入中（TEQUIP:13）
  if (tequip(13)) {
    lose(target, 0, 30);
    lose(target, 1, 80);
    const lvl = Math.min(abl(3), 5);
    vb += ABL_VA_TIERS_COM3[lvl][0];
    vd += ABL_VA_TIERS_COM3[lvl][1];
    // EXP:1 档 → B 系数 / C 增量
    const exp_a3 = era.get(`exp:${target}:1`) || 0;
    if (exp_a3 < EXPLV[1]) {
      vb = times(vb, 0.5);
      vc += 1000;
    } else if (exp_a3 < EXPLV[2]) {
      vb = times(vb, 1.0);
      vc += 150;
    } else if (exp_a3 < EXPLV[3]) {
      vb = times(vb, 1.1);
      vc += 20;
    } else if (exp_a3 < EXPLV[4]) {
      vb = times(vb, 1.2);
    } else if (exp_a3 < EXPLV[5]) {
      vb = times(vb, 1.4);
    } else {
      vb = times(vb, 1.6);
    }
    const m = era.get(`talent:${target}:105`)
      ? 1.5
      : era.get(`talent:${target}:106`)
        ? 0.6
        : null;
    if (m) {
      vc = times(vc, m);
      vd = times(vd, m);
    }
    set(13, src(13) + vd); // 单独计算一次
  }

  // 淋浴使用中（TEQUIP:18）——覆写 S0/S12/S13、S1 与 B 另计
  if (tequip(18)) {
    set(0, ABL_C_TIERS_COM3_SHOWER[abl_c3][0]);
    set(12, ABL_C_TIERS_COM3_SHOWER[abl_c3][1]);
    set(13, ABL_C_TIERS_COM3_SHOWER[abl_c3][2]);
    const lv2 = Math.min(abl(2), 5);
    set(1, ABL_V_TIERS_COM3_SHOWER[lv2][0]);
    vd = ABL_V_TIERS_COM3_SHOWER[lv2][1];
    const lv3 = Math.min(abl(3), 5);
    vb = ABL_A_TIERS_COM3_SHOWER[lv3][0];
    vd += ABL_A_TIERS_COM3_SHOWER[lv3][1];
    // 私处/肛门敏感各乘一次 SOURCE:6 与 D（两段各自独立，互不影响）
    for (const idx of [103, 104]) {
      if (era.get(`talent:${target}:${idx}`)) {
        set(6, times(src(6), idx === 103 ? 1.5 : 0.6));
        vd = times(vd, idx === 103 ? 1.5 : 0.6);
      }
    }
    for (const idx of [105, 106]) {
      if (era.get(`talent:${target}:${idx}`)) {
        set(6, times(src(6), idx === 105 ? 1.5 : 0.6));
        vd = times(vd, idx === 105 ? 1.5 : 0.6);
      }
    }
    set(13, src(13) + vd); // 单独计算一次
  } else {
    // ELSE：B/A/S1/S2 清零（淋浴才有的尾巴）
    vb = 0;
    set(2, 0);
    va = 0;
    set(1, 0);
  }

  // 私处或肛门快感增加时，SOURCE:0/17 衰减（E = ABL:2 + ABL:3）
  if (tequip(11) || tequip(13)) {
    const e = abl(2) + abl(3);
    const m =
      e <= 1
        ? 1.0
        : e <= 3
          ? 0.9
          : e <= 5
            ? 0.8
            : e <= 7
              ? 0.7
              : e <= 9
                ? 0.6
                : 0.5;
    set(0, times(src(0), m));
    set(17, times(src(17), m));
  }

  // 两段共用的 PALAM:5（欲情）系数（振动棒/淋浴同表）
  const lust_m2 =
    palam5 < PALAMLV[1]
      ? 0.8
      : palam5 < PALAMLV[2]
        ? 0.9
        : palam5 < PALAMLV[3]
          ? 1.0
          : palam5 < PALAMLV[4]
            ? 1.1
            : 1.2;
  // 先计算振动棒、后庭振动棒的 SOURCE:1/2/6
  if (tequip(11) || tequip(13)) {
    const lube = era.get(`palam:${target}:3`) || 0;
    if (lube < PALAMLV[1]) {
      va = times(va, 0.4);
      vb = times(vb, 0.4);
      vc += 800;
    } else if (lube < PALAMLV[2]) {
      va = times(va, 0.8);
      vb = times(vb, 0.8);
      vc += 500;
    } else if (lube < PALAMLV[3]) {
      vc += 300;
    } else if (lube < PALAMLV[4]) {
      va = times(va, 1.4);
      vb = times(vb, 1.4);
      vc += 120;
    } else {
      va = times(va, 1.8);
      vb = times(vb, 1.8);
      vc += 100;
    }
    va = times(va, lust_m2);
    vb = times(vb, lust_m2);
    const obey = Math.min(abl(10), 5);
    const obey_m = [0.8, 0.9, 1.0, 1.1, 1.2, 1.3][obey];
    va = times(va, obey_m);
    vb = times(vb, obey_m);
    if (era.get(`talent:${target}:99`)) {
      vc = times(vc, 0.8); // 魁梧
    }
    if (era.get(`talent:${target}:100`)) {
      vc = times(vc, 2.0); // 娇小
    }
    if (era.get(`talent:${target}:30`)) {
      vc = times(vc, 3.0); // 看重贞操
    }
    set(1, va);
    set(2, vb);
    set(6, vc);
  }

  // 淋浴先单独计算（A/B 再过一遍参数与顺从；C 的累加在此段
  // 不再使用，保留此计算顺序）
  if (tequip(18)) {
    const lube = era.get(`palam:${target}:3`) || 0;
    if (lube < PALAMLV[1]) {
      va = times(va, 0.4);
      vb = times(vb, 0.4);
      vc += 800;
    } else if (lube < PALAMLV[2]) {
      va = times(va, 0.8);
      vb = times(vb, 0.8);
      vc += 500;
    } else if (lube < PALAMLV[3]) {
      vc += 300;
    } else if (lube < PALAMLV[4]) {
      va = times(va, 1.4);
      vb = times(vb, 1.4);
      vc += 120;
    } else {
      va = times(va, 1.8);
      vb = times(vb, 1.8);
      vc += 100;
    }
    va = times(va, lust_m2);
    vb = times(vb, lust_m2);
    const obey = Math.min(abl(10), 5);
    const obey_m = [0.8, 0.9, 1.0, 1.1, 1.2, 1.3][obey];
    va = times(va, obey_m);
    vb = times(vb, obey_m);
    set(1, src(1) + va);
    set(2, src(2) + vb);
  }

  // ABL:12（技巧）→ SOURCE:4 + 四源系数
  const skill = Math.min(abl(12), 5);
  set(4, [100, 160, 220, 280, 340, 400][skill]);
  {
    const m = [0.3, 0.7, 1.0, 1.2, 1.4, 1.6][skill];
    set(0, times(src(0), m));
    set(17, times(src(17), m));
    set(1, times(src(1), m));
    set(2, times(src(2), m));
  }

  // ABL:31（自慰中毒）→ SOURCE:7 + 四源系数（Lv5 的 S1/S2 是 ×1.50）
  const addict = Math.min(abl(31), 5);
  set(7, [0, 100, 300, 800, 1500, 2500][addict]);
  {
    const m = [1.0, 1.1, 1.2, 1.3, 1.5, 1.7][addict];
    const m_va = addict === 5 ? 1.5 : m;
    set(0, times(src(0), m));
    set(17, times(src(17), m));
    set(1, times(src(1), m_va));
    set(2, times(src(2), m_va));
  }

  // 公开/野外（TEQUIP:53||54）→ ABL:17（露出癖）+ 露出狂
  if (tequip(53) || tequip(54)) {
    const expo = Math.min(abl(17), 5);
    set(7, src(7) + [0, 100, 300, 800, 1500, 2500][expo]);
    const m = [1.0, 1.1, 1.2, 1.3, 1.5, 1.7][expo];
    const m12 = [1.0, 1.2, 1.4, 1.6, 2.0, 3.0][expo];
    set(0, times(src(0), m));
    set(17, times(src(17), m));
    set(1, times(src(1), m));
    set(2, times(src(2), m));
    set(12, times(src(12), m12));
    if (era.get(`talent:${target}:89`)) {
      set(7, src(7) + 500);
      set(0, times(src(0), 1.2));
      set(17, times(src(17), 1.2));
      set(1, times(src(1), 1.2));
      set(2, times(src(2), 1.2));
      set(12, times(src(12), 1.5));
    }
  }

  // 开启阴毛生长且处于剃毛状态 → SOURCE:12 ×2.00
  if (
    !era.get(`talent:${target}:125`) &&
    (era.get(`talent:${target}:310`) || 0) <= 20
  ) {
    set(12, times(src(12), 2.0));
  }

  // 污垢：指 ⇔ B、指 ⇔ V 双向移动
  stain_exchange(target, 1, target, 5);
  stain_exchange(target, 1, target, 3);

  // 淋浴时污垢重置、润滑减半（TEQUIP:18 == 1）
  if (tequip(18) === 1) {
    era.set(`stain:${target}:1`, 0);
    era.set(`stain:${target}:2`, 2);
    era.set(`stain:${target}:3`, 1);
    era.set(`stain:${target}:4`, 8);
    era.set(
      `palam:${target}:3`,
      Math.floor((era.get(`palam:${target}:3`) || 0) / 2),
    );
  }

  // 经验增加（录像/野外 +2、通常 +1；首次 + 异常经验）
  if (tequip(53) || tequip(54)) {
    chara(target).dungeon.自慰经验 += 2;
    era.print('自慰经验+2'); // 保留全角＋
  } else {
    chara(target).dungeon.自慰经验 += 1;
    era.print('自慰经验+1');
  }
  // 【2026-10-22 操作者口径】「调教自慰经验」**固定 +2**（原通常 +1、录像 +2，点起来太慢）。
  //   同口径的还有 7 自己扒开（`source7`）与 169 自己扒开后穴（`com169`）。
  chara(target).dungeon.调教自慰经验 += 2;
  era.print('调教自慰经验+2');
  if ((tequip(53) || tequip(54)) && (era.get(`cflag:${target}:3`) || 0) === 0) {
    chara(target).dungeon.异常经验 += 1;
    era.print('异常经验+1');
    era.set(`cflag:${target}:3`, 1); // CFLAG:3 = 1
  }

  print_same_sex_exp(target, player, 3, 3);

  era.set('tflag:200', 2); // 相当于屈服刻印 2

  return 1;
}

/**
 * com4：口交(主)。
 * @returns {Promise<number>} 返回 1（升格跳转时为跳转目标的返回值）
 */
async function com4() {
  // 头部升格跳转（LOCAL = 4 → CASE 4：前回合口交/强制舔阴/六九式 → 69）
  const jumped = await jump_advanced(4);
  if (jumped !== false) {
    return jumped;
  }

  const target = era_flag.target;
  const player = era_flag.player;
  const { src, set } = make_src_helpers(target);

  era.print('口交（主）');
  await train_message_b();

  lose(target, 0, 5);
  lose(target, 1, 50);
  set(12, 220);
  set(14, 50);

  // —— 对象有没有阴茎（扶她 121 / 男人 122）——
  //
  // AM 的「口交(主)」是**舐陰莖**（`COMF4_フェラする.ERB:2`），只有
  // `PENIS(TARGET)` 才可用（`COMABLE_000_029_愛撫.ERB:64-66`），源表也只有
  // Ｃ快感/露出/逸脱。本作把这条件令**改成了双分支**（`train_message_b_4`
  // 的女性支：「…的阴蒂、将舌头伸进了…的阴道里」），但**数值侧没跟着分支**：
  // 女性对象仍然走舐陰莖的源表，于是"舔"了却不涨润滑（PALAM:3）——
  // 润滑唯一的来源是 `SOURCE:10 液体追加`（`source-check.js:1201`）。
  //
  // 2026-10-22 修：女性分支补上舔阴的液体数值，取值与 AM
  // `COMF1_クンニ.ERB:53` / 本作 com1（舔阴）逐字同源：
  //   `SOURCE:0:Ｖ液体追加 = 100` → 本作按孔轴 `source:19`
  //   （`source:10 液体追加`=100 是同一句在通用轴上的对位，见 com1:510/515）
  // 男性/扶她的舐陰莖支保持不变（那边本来就不该有润滑）。
  const has_penis =
    (era.get(`talent:${target}:121`) || 0) !== 0 ||
    (era.get(`talent:${target}:122`) || 0) !== 0;
  if (!has_penis) {
    set(10, 100); // 液体追加 → 润滑
    set(19, 100); // Ｖ液体追加（按孔）
  }

  // ABL:0 → SOURCE:0
  const abl_c = Math.min(Math.floor(era.get(`abl:${target}:0`) || 0), 5);
  set(0, ABL_C_TIERS_COM4[abl_c]);

  // 调教者擅用舌头（TALENT:PLAYER:52）或兽奸（TEQUIP:89）
  if (era.get(`talent:${player}:52`) || tequip(89)) {
    set(0, times(src(0), 2.0));
    set(16, src(16) + Math.floor(src(0) / 20));
  }

  // 兽奸提前返回
  if (tequip(89)) {
    return 1;
  }

  stain_exchange(target, 2, player, 0); // P ⇔ 口

  print_same_sex_exp(target, player, 3, 3);
  record_player_first_kiss(player, target, 201);

  era.add(`cflag:${player}:22`, 1); // 调教者的经验

  await event_seitsu(target, player); // 检查精通事件

  // 爱情经验：对象是男人（TALENT:122）时 E = 2
  print_love_exp(target, era.get(`talent:${target}:122`) ? 2 : 1);

  return 1;
}

/**
 * event_seitsu：精通，本族共用事件。
 * @param {number} target 目标
 * @param {number} player 调教者
 * @returns {Promise<number>} 返回 0/1
 */
async function event_seitsu(target, player) {
  // 男人或扶她、且未熟——否则 RETURN 0
  if (!(era.get(`talent:${target}:121`) || era.get(`talent:${target}:122`))) {
    return 0;
  }
  if (!era.get(`talent:${target}:135`)) {
    return 0;
  }
  // C 感度 5 以上、非触手/兽奸
  if ((era.get(`abl:${target}:0`) || 0) <= 4 || tequip(90) || tequip(89)) {
    return 0;
  }
  // 对调教者的关系 150 以上
  if ((era.get(`relation:${target}:${player}`) || 0) < 150) {
    return 0;
  }
  era.print(
    `${chara_callname(target)}的阴茎被${chara_callname(player)}吸啜着，${chara_callname(target)}开始精通这个了……`,
  );
  era.set(`talent:${target}:135`, 0); // 未熟剥落（talent:135 属主 train）
  return 1;
}

/**
 * com5：胸爱抚。
 * @returns {Promise<number>} 返回 1（升格跳转时为跳转目标的返回值）
 */
async function com5() {
  // 头部升格跳转（LOCAL = 5 → CASE 5：正常位系 → 129 / 背后位系 → 131）
  const jumped = await jump_advanced(5);
  if (jumped !== false) {
    return jumped;
  }

  const target = era_flag.target;
  const player = era_flag.player;
  const { src, set } = make_src_helpers(target);

  era.print('胸爱抚');
  await train_message_b();

  lose(target, 0, 5);
  lose(target, 1, 50);
  set(4, 60);
  set(8, 20);
  set(12, 100);

  // ABL:1（乳房感觉）→ [SOURCE:17, SOURCE:3]
  const abl_b = Math.min(Math.floor(era.get(`abl:${target}:1`) || 0), 5);
  set(17, ABL_B_TIERS_COM5[abl_b][0]);
  set(3, ABL_B_TIERS_COM5[abl_b][1]);

  // 死斗场/兽奸提前返回
  if (tequip(89) || tequip(55)) {
    return 1;
  }

  // 调教者幼儿退行（TALENT:PLAYER:131）
  if (era.get(`talent:${player}:131`) && tequip(89) === 0) {
    set(17, times(src(17), 1.2));
    set(3, times(src(3), 1.2));
  }
  // 调教者幼稚（TALENT:PLAYER:132）
  if (era.get(`talent:${player}:132`) && tequip(89) === 0) {
    set(17, times(src(17), 1.2));
    set(3, times(src(3), 1.2));
  }

  // 污垢：触手 → B 位 |= 2/4；否则胸可用时 B ⇔ 口（擅用舌头加成）、
  // 其后一律 B ⇔ 指
  if (tequip(90)) {
    era.set(`stain:${target}:5`, (era.get(`stain:${target}:5`) || 0) | 2 | 4);
  } else {
    const b_stain = era.get(`stain:${target}:5`) || 0;
    if (
      b_stain < 2 ||
      b_stain === 16 ||
      b_stain === 17 ||
      era_flag.assiplay === 1 ||
      era.get('talent:0:64') === 1
    ) {
      // 调教者擅用舌头 → SOURCE:17 ×1.40 + SOURCE:16 加成
      if (era.get(`talent:${player}:52`)) {
        set(17, times(src(17), 1.4));
        set(16, src(16) + Math.floor(src(17) / 20));
      }
      stain_exchange(target, 5, player, 0); // B ⇔ 口
    }
    stain_exchange(target, 5, player, 1); // B ⇔ 指
  }

  print_same_sex_exp(target, player, 5, 5);
  print_love_exp(target, 1);

  await event_junyu(target, player); // 检查母乳体质变化

  return 1;
}

/**
 * event_junyu：母乳体质变化，本族共用事件。
 * @param {number} target 目标
 * @param {number} player 调教者
 * @returns {Promise<number>} 返回 0/1
 */
async function event_junyu(target, player) {
  // 已是母乳体质（130）/娇小（100）/贫乳（109）/男人（122）→ 不发生
  if (
    era.get(`talent:${target}:130`) ||
    era.get(`talent:${target}:100`) ||
    era.get(`talent:${target}:109`) ||
    era.get(`talent:${target}:122`)
  ) {
    return 0;
  }
  // B 感度 5 以上且巨乳（110）/爆乳（114）/超乳（119）之一、
  // 非触手/兽奸
  if (
    (era.get(`abl:${target}:1`) || 0) <= 4 ||
    (!era.get(`talent:${target}:110`) &&
      !era.get(`talent:${target}:114`) &&
      !era.get(`talent:${target}:119`)) ||
    tequip(90) ||
    tequip(89)
  ) {
    return 0;
  }
  // 调教者幼稚（132）/幼儿退行（131）/未熟（135）之一
  if (
    !era.get(`talent:${player}:132`) &&
    !era.get(`talent:${player}:131`) &&
    !era.get(`talent:${player}:135`)
  ) {
    return 0;
  }
  // 关系 150 以上、或主人亲自调教且爱慕（TALENT:85）
  const relation = era.get(`relation:${target}:${player}`) || 0;
  if (
    relation < 150 &&
    (era_flag.assiplay || !era.get(`talent:${target}:85`))
  ) {
    return 0;
  }
  era.print(`${chara_callname(target)}的乳房被玩弄着，里面的母乳漏出来了……`);
  chara(target).chara.母乳体质 = 1; // （talent:130 属主 chara，走门面）
  return 1;
}

/**
 * com6 判定段的污垢权重：主人口污的位构成
 * （爱液+1 / 精液+3 / 肛门+7 / 母乳+1 / 尿+3）、兽奸固定 7，
 * 不怕污臭 ÷3 / 反感污臭 ×2，接吻影响减半。
 * @returns {number} Y
 */
function kiss_stain_penalty() {
  const player = era_flag.player;
  const mouth = era.get(`stain:${player}:0`) || 0;
  let y = 0;
  if (mouth & 1) {
    y += 1; // 爱液
  }
  if (mouth & 4) {
    y += 3; // 精液
  }
  if (mouth & 8) {
    y += 7; // 肛门
  }
  if (mouth & 16) {
    y += 1; // 母乳
  }
  if (mouth & 32) {
    y += 3; // 尿
  }
  if (era.get(`tequip:${era_flag.target}:89`)) {
    y = 7; // 兽奸固定 7
  }
  if (era.get(`talent:${era_flag.target}:61`)) {
    y = Math.floor(y / 3);
  }
  if (era.get(`talent:${era_flag.target}:62`)) {
    y *= 2;
  }
  return Math.floor(y / 2);
}

/**
 * com6：接吻。
 * @returns {Promise<number>} 返回 1；判定不过返回 0
 */
async function com6() {
  const target = era_flag.target;
  const player = era_flag.player;
  const { src, set } = make_src_helpers(target);
  const abl = (i) => Math.floor(era.get(`abl:${target}:${i}`) || 0);
  const talent = (i) => era.get(`talent:${target}:${i}`);
  const palam5 = era.get(`palam:${target}:5`) || 0;

  // 头部升格跳转（LOCAL = 6 → CASE 6：正常位系 → 128 / 背后位系 → 133）
  const jumped = await jump_advanced(6);
  if (jumped !== false) {
    return jumped;
  }

  era.print('接吻');

  // —— 判定段前半：污垢权重 Y（自动成功路径沿用此值） ——
  let y = kiss_stain_penalty();

  // 顺从 2 以上 / 侍奉精神 3 以上 / 爱慕 → 自动成功（跳过判定）
  const auto_success = abl(10) >= 2 || abl(16) >= 3 || Boolean(talent(85));
  // 【0.5.0 需求 4 补丁 2026-10-25】自动成功路径在探测时直接判「可做」，
  //   否则会跑进下面的结算段（探测只读，不能落到副作用上）。
  if (exec_gate.is_probing() && auto_success) exec_gate.auto_pass();

  if (!auto_success) {
    // —— 判定段：com_order + 本指令贡献 ——
    let a = 0;
    let s = 0;
    const { a: order_a, s: order_s, parts } = await com_order(0, 0);
    a = order_a;
    s = order_s;
    const plus = () => {
      if (s) {
        parts.push(' + ');
      }
    };
    const minus = () => parts.push(' - ');

    // ABL:11 欲望 ×1
    if (abl(11)) {
      plus();
      a += abl(11);
      parts.push(`${name_of('ablname', 11)}LV${abl(11)}(${abl(11) * 1})`);
      s = 1;
    }
    // ABL:16 侍奉精神 ×4
    if (abl(16)) {
      plus();
      a += abl(16) * 4;
      parts.push(`${name_of('ablname', 16)}LV${abl(16)}(${abl(16) * 4})`);
      s = 1;
    }
    // MARK:1 快乐刻印 ×2
    const mark1 = Math.floor(era.get(`mark:${target}:1`) || 0);
    if (mark1) {
      plus();
      a += mark1 * 2;
      parts.push(`${name_of('markname', 1)}LV${mark1}(${mark1 * 2})`);
      s = 1;
    }
    // PALAM:5 欲情 ×1（L > 0 才进）
    const lust_l =
      palam5 < PALAMLV[1]
        ? 0
        : palam5 < PALAMLV[2]
          ? 1
          : palam5 < PALAMLV[3]
            ? 2
            : palam5 < PALAMLV[4]
              ? 3
              : palam5 < PALAMLV[5]
                ? 4
                : 5;
    if (lust_l) {
      plus();
      a += lust_l;
      parts.push(`${name_of('palamname', 5)}LV${lust_l}(${lust_l * 1})`);
      s = 1;
    }
    // 害羞（TALENT:35）-1
    if (talent(35)) {
      minus();
      a -= 1;
      parts.push(`${name_of('talentname', 35)}(1)`);
      s = 1;
    }
    // 不怕污臭（TALENT:61）+1
    if (talent(61)) {
      plus();
      a += 1;
      parts.push(`${name_of('talentname', 61)}(1)`);
      s = 1;
    }
    // 反感污臭（TALENT:62）-1
    if (talent(62)) {
      minus();
      a -= 1;
      parts.push(`${name_of('talentname', 62)}(1)`);
      s = 1;
    }
    // 献身的（TALENT:63）+6
    if (talent(63)) {
      plus();
      a += 6;
      parts.push(`${name_of('talentname', 63)}(6)`);
      s = 1;
    }
    // 否定快感（TALENT:71）-1
    if (talent(71)) {
      minus();
      a -= 1;
      parts.push(`${name_of('talentname', 71)}(1)`);
      s = 1;
    }
    // 爱慕（TALENT:85）且主人亲自调教 +5
    if (talent(85) && era_flag.assiplay === 0) {
      plus();
      a += 5;
      parts.push(`${name_of('talentname', 85)}(5)`);
      s = 5;
    }
    // 兽奸（TEQUIP:89）且非牝犬（TALENT:136）-15；
    // 打印值为 10，与实际扣减的 15 不一致，保留此行为。
    if (tequip(89) && !talent(136)) {
      minus();
      a -= 15;
      parts.push(`${name_of('itemname', 22)}(15)`);
      s = 1;
    }
    // Y 重算 + 污垢说明（脏、名字、(Y)）
    y = kiss_stain_penalty();
    if (y) {
      minus();
      a -= y;
      const stain_name = talent(61)
        ? name_of('talentname', 61)
        : talent(62)
          ? name_of('talentname', 62)
          : '';
      parts.push(`脏、${stain_name}(${y})`);
      s = 1;
    }
    // 合计（15 以上可执行）
    push_judge_tail(parts, a, 15);
    // 【0.5.0 需求 4 补丁 2026-10-25】静默探测（见 exec-gate.js）
    if (exec_gate.is_probing()) exec_gate.verdict(a, 15, parts);
    era.print(parts.join(''));
    await era.waitAnyKey(); // 等待确认
    if (a < 15) {
      return 0; // 不可执行
    }
  }
  order_state.y = y; // SOURCE:8 的算式读判定段 Y（自动成功路径用第一块值）

  await train_message_b();

  // —— 源计算 ——
  lose(target, 0, 5);
  lose(target, 1, 50);
  set(8, y * 20 + 10); // 使用判定段算出的污垢权重

  // ABL:16（侍奉精神）→ [SOURCE:4, SOURCE:5, SOURCE:8 系数]
  const serve = Math.min(abl(16), 5);
  set(4, ABL_SERVE_TIERS_COM6[serve][0]);
  set(5, ABL_SERVE_TIERS_COM6[serve][1]);
  set(8, times(src(8), ABL_SERVE_TIERS_COM6[serve][2]));

  // ABL:12（技巧）→ SOURCE:4/5 系数
  const skill = Math.min(abl(12), 5);
  set(4, times(src(4), ABL_SKILL_TIERS_COM6[skill][0]));
  set(5, times(src(5), ABL_SKILL_TIERS_COM6[skill][1]));

  // 兽奸（TEQUIP:89）：兽奸中毒（ABL:39）分档 + 与狗初吻，提前返回
  if (tequip(89)) {
    const dog = Math.min(Math.floor(era.get(`abl:${target}:39`) || 0), 5);
    const row = ABL_DOG_TIERS_COM6[dog];
    if (row) {
      set(3, src(3) + row[0]);
      set(10, src(10) + row[1]);
      set(8, times(src(8), row[2]));
      if (dog >= 2) {
        era.set('tflag:100', 1); // 等 Lv2+ 置侍奉快乐经验旗
      }
    } else {
      set(8, times(src(8), dog === 0 ? 2.0 : 1.0)); // Lv0 ×2.00 / Lv1 ×1.00
    }
    if ((era.get(`cflag:${target}:16`) || 0) === -1) {
      era.set('tflag:13', 1); // 与狗初吻
      era.set(`cflag:${target}:16`, 998);
      era.set('tflag:200', 2); // 相当于屈服刻印 2
    }
    return 1;
  }

  // 玩家的 ABL:12（技巧）→ [SOURCE:3, SOURCE:10, A]
  const p_skill = Math.min(Math.floor(era.get(`abl:${player}:12`) || 0), 5);
  set(3, [100, 150, 200, 300, 500, 800][p_skill]);
  set(10, [0, 0, 0, 50, 100, 200][p_skill]);

  // 爱慕（TALENT:85）→ SOURCE:3 ×2.00
  if (talent(85)) {
    set(3, times(src(3), 2.0));
  }

  // —— 污垢处理：口 ⇔ 口 ——
  stain_exchange(target, 0, player, 0);

  // —— 经验增加（百合/断背、爱情） ——
  print_same_sex_exp(target, player, 3, 3);

  // 爱情经验段
  let love_e = 1;
  if (talent(85) && era_flag.assiplay === 0) {
    love_e += 2;
  }
  // 初吻判定：严格仅在 CFLAG:16 === -1（未初吻）时成立；
  // 若初吻已献给肛门(401)/阴茎(201)/秘处(301)/其他部位(101)或怪物/野狗/触手，绝不覆写为嘴唇(1)也不置 tflag:13
  if ((era.get(`cflag:${target}:16`) || 0) === -1) {
    era.set('tflag:13', 1); // 初吻
    era.set(`cflag:${target}:16`, 1);
    era.set(`cstr:${target}:4`, chara_callname(player)); // CSTR:4 = 初吻对象名
    love_e += 20;
    if (era_flag.assiplay && era_flag.assi > 0) {
      // 初吻对象是助手时，对象对助手的关系 +10（==10 抬 110、>200 钳 200）
      const r = era_flag.assi;
      let rel = (era.get(`relation:${target}:${r}`) || 0) + 10;
      if (rel === 10) {
        rel = 110;
      }
      if (rel > 200) {
        rel = 200;
      }
      era.set(`relation:${target}:${r}`, rel);
    }
    era.set('tflag:200', 1); // 相当于屈服刻印 1
  }
  record_player_first_kiss(player, target, 1); // 调教者的初吻

  print_love_exp(target, love_e);

  era.set('tflag:100', 1);

  if (era_flag.assiplay === 0) {
    era.add('tflag:30', 1); // 主人接吻计数
  }

  era.add(`exp:${target}:96`, 1);
  era.add(`exp:${player}:96`, 1);
  era.print('接吻经验+1');

  await require('#/system/train/continuous-kiss').try_activate_on_kiss(target, player);

  return 1;
}

/**
 * com7：自己扒开。
 * @returns {Promise<number>} 返回 1；判定不过返回 0
 */
/**
 * com7（**自己扒开**，AM `COMF13_くぱぁさせる`）的**源值计算** —— 2026-10-19 操作者拍板 **1A** 抽出。
 *
 * == 为什么要抽 ==
 *   AM 有两条指令要「**再叠一份 7 号的账**」：
 *     · AM 151（本作 **147 尿道探针**）`COMF151:39-42` → `CALL SOURCE_COM13, 50`（叠 50%）
 *     · AM 1（本作 **1 舐陰**）`COMF1_クンニ.ERB:32-33` → `CALL SOURCE_COM13, 30`（叠 30%，仅"干净"时）
 *   原先 7 号的数**内联在 `com7()` 里**，没有可被乘的基数 ⇒ 两条都落不下去。
 *
 * == snapshot 语义 ==
 *   `source7(cid, { snapshot: true })` **不落账**：不写 `src:*`、不扣体力、不打印、
 *   不记自慰/异常经验、不动污垢、不置 `tflag:200`；返回
 *   `{ slots: {<槽号>: <值>}, lose: [体力, 气力] }`，供调用方按百分比叠加。
 *   默认 `snapshot: false` = `com7` 自己用，行为与抽出前**逐字等价**。
 *
 * @param {number} cid 目标
 * @param {{snapshot?: boolean}} [opt]
 * @returns {{slots: Object<string, number>, lose: number[]}|void}
 */
function source7(cid, opt = {}) {
  const snapshot = !!opt.snapshot;
  const player = era_flag.player;
  const real = make_src_helpers(cid);
  const abl = (i) => Math.floor(era.get(`abl:${cid}:${i}`) || 0);
  const talent = (i) => era.get(`talent:${cid}:${i}`);
  const slots = {};
  const lose_acc = [0, 0];
  const src = snapshot ? (i) => slots[i] ?? 0 : real.src;
  const set = snapshot
    ? (i, v) => {
        slots[i] = v;
      }
    : real.set;
  const lose_ = (c, i, v) => {
    if (snapshot) lose_acc[i] += v;
    else lose(c, i, v);
  };
  // —— 以下为从 `com7()` 原样搬出的源值计算段（2026-10-19 抽取，逻辑未改）——
  // —— 确认可执行后的源计算（LOSEBASE 起至 TFLAG:200） ——
  lose_(cid, 0, 10);
  lose_(cid, 1, 50);
  set(14, 400);

  // ABL:2 → [SOURCE:12, SOURCE:13]
  const abl_v = Math.min(abl(2), 5);
  set(12, ABL_V_TIERS_COM7[abl_v][0]);
  set(13, ABL_V_TIERS_COM7[abl_v][1]);

  // ABL:16 → [SOURCE:4, SOURCE:5]
  const serve = Math.min(abl(16), 5);
  set(4, ABL_SERVE_TIERS_COM7[serve][0]);
  set(5, ABL_SERVE_TIERS_COM7[serve][1]);

  // ABL:17（露出癖）→ [SOURCE:7 增量, SOURCE:12 系数, SOURCE:5 系数]
  const expo = Math.min(abl(17), 5);
  set(7, src(7) + ABL_EXPO_TIERS_COM7[expo][0]);
  set(12, times(src(12), ABL_EXPO_TIERS_COM7[expo][1]));
  set(5, times(src(5), ABL_EXPO_TIERS_COM7[expo][2]));

  // 露出狂（TALENT:89）→ SOURCE:7 += 500 + S12/S5 ×1.50
  if (talent(89)) {
    set(7, src(7) + 500);
    set(12, times(src(12), 1.5));
    set(5, times(src(5), 1.5));
  }

  // 剃毛状态 → SOURCE:12 ×2.00
  if (!talent(125) && (talent(310) || 0) <= 20) {
    set(12, times(src(12), 2.0));
  }

  // ⚠ 2026-10-18 补（AM 对照核对）：AM `COMF13_くぱぁさせる.ERB:54-89` 的
  //   **素质/状态乘区**。本作原先整块没有（上面只有 ABL:2/16/17 与素质 89 的魔王骨架）。
  //   口径（操作者 2026-10-18 拍板）：**结构/公式照 AM，数值量纲取本作**——
  //   本节全是**无量纲乘数**、本作无对应骨架 ⇒ 直取 AM 值并在下面逐条标行号；
  //   AM 的**绝对基数**（不潔 200 / 露出 5000 / 屈従 500 / 逸脱 500 / 充足）与
  //   处女 `露出 += 2000` **不搬**（1 是原作数值、2 是 AM 量纲），记档。
  //   轴映射：AM `逸脱` → `source:14 逃离`（既有口径）；AM `充足`（AM 轴 4）
  //   本作无此源 ⇒ 取既有口径映射到 `source:5 达成感`（同 `SOURCE_SMPLAY` 的先例）。
  //   逐条未落项见本节末尾注释。
  // `COMF13:55-58` 害羞 ⇔ 不知羞耻（只乘逸脱）
  if (talent(35)) {
    set(14, times(src(14), 2.0)); // AM `COMF13_くぱぁさせる.ERB:56`
  }
  if (talent(36)) {
    set(14, times(src(14), 0.5)); // AM `:58`
  }
  // `COMF13:60-64` Ｖ性向（本作 `talent:234`，见 `com-order-com.js:106-110`）→
  // 不潔 ×0.50 / 充足(→达成感) ×2.00 / 逸脱 ×0.50
  if (talent(234)) {
    set(8, times(src(8), 0.5));
    set(5, times(src(5), 2.0));
    set(14, times(src(14), 0.5));
  }
  // `COMF13:67-72` 处女 → 屈従 ×2.00；看重贞操（同一 IF 内）→ 露出 ×2.00
  if (talent(0)) {
    set(13, times(src(13), 2.0));
    if (talent(30)) {
      set(12, times(src(12), 2.0));
    }
  }
  // `COMF13:75-84` 摄像机 / 野外 → 露出·屈従·逸脱 ×1.50
  //   号对照：AM `TEQUIP:攝像機` → 本作 `tequip:53`（`com-order-com.js:117`）；
  //          AM `TEQUIP:野外PLAY` → 本作 `tequip:54`（`com-order-com.js:120`）。
  //   **未落**：AM `:80` 的 `TEQUIP:室内露出PLAY` —— 本作无该装备位
  //          （`com-order-com.js:42` 已记档）；AM `:86-89` 的
  //          `PREVEX("絶頂数合計") || PREVEX("Ｖ中出し")` —— 本作无 PREVEX 等价物
  //          （全库零命中）⇒ 不猜、不落。
  if (tequip(53) || tequip(54)) {
    set(12, times(src(12), 1.5));
    set(13, times(src(13), 1.5));
    set(14, times(src(14), 1.5));
  }

  // 污垢：指 ⇔ V
  if (snapshot) return { slots, lose: lose_acc };
  // —— 以下为"落账后"的副作用段（snapshot 不执行）——
  stain_exchange(cid, 1, cid, 3);

  // 露出癖 3+ 的自慰经验等（调教自慰经验按 2026-10-22 口径**移到条件外、固定 +2**，
  //   「自己扒开一处给 2 点」与 3 自慰 / 169 同口径）。
  if (abl(17) >= 3) {
    if (tequip(53)) {
      chara(cid).dungeon.自慰经验 += 2;
      era.print('自慰经验+2'); // 保留全角＋
    } else {
      chara(cid).dungeon.自慰经验 += 1;
      era.print('自慰经验+1');
    }
    if (tequip(53) && (era.get(`cflag:${cid}:3`) || 0) === 0) {
      chara(cid).dungeon.异常经验 += 1;
      era.print('异常经验+1');
      era.set(`cflag:${cid}:3`, 1);
    }
  }
  chara(cid).dungeon.调教自慰经验 += 2;
  era.print('调教自慰经验+2');

  print_same_sex_exp(cid, player, 2); // 百合经验（本指令不增加断背经验）

  era.set('tflag:200', 1); // 相当于屈服刻印 1
}

async function com7() {
  const target = era_flag.target;
  const player = era_flag.player;
  const { src, set } = make_src_helpers(target);
  const abl = (i) => Math.floor(era.get(`abl:${target}:${i}`) || 0);
  const talent = (i) => era.get(`talent:${target}:${i}`);
  const palam5 = era.get(`palam:${target}:5`) || 0;

  // 指令名行（公开前缀）
  era.print(`${tequip(53) ? '公开' : ''}自己扒开`);

  // —— 执行判定（无自动成功路径） ——
  let a = 0;
  let s = 0;
  const { a: order_a, s: order_s, parts } = await com_order(0, 0);
  a = order_a;
  s = order_s;
  const plus = () => {
    if (s) {
      parts.push(' + ');
    }
  };
  const minus = () => parts.push(' - ');

  // ABL:11 欲望 ×3
  if (abl(11)) {
    plus();
    a += abl(11) * 3;
    parts.push(`${name_of('ablname', 11)}LV${abl(11)}(${abl(11) * 3})`);
    s = 1;
  }
  // ABL:2 私处感觉 ×2
  if (abl(2)) {
    plus();
    a += abl(2) * 2;
    parts.push(`${name_of('ablname', 2)}LV${abl(2)}(${abl(2) * 2})`);
    s = 1;
  }
  // ABL:16 侍奉精神 ×4
  if (abl(16)) {
    plus();
    a += abl(16) * 4;
    parts.push(`${name_of('ablname', 16)}LV${abl(16)}(${abl(16) * 4})`);
    s = 1;
  }
  // ABL:17 露出癖 ×3
  if (abl(17)) {
    plus();
    a += abl(17) * 3;
    parts.push(`${name_of('ablname', 17)}LV${abl(17)}(${abl(17) * 3})`);
    s = 1;
  }
  // ABL:31 自慰中毒 ×3
  if (abl(31)) {
    plus();
    a += abl(31) * 3;
    parts.push(`${name_of('ablname', 31)}LV${abl(31)}(${abl(31) * 3})`);
    s = 1;
  }
  // 润滑不足（PALAM:3 < PALAMLV:3）-5（打印是字面量「润滑不足」）
  if ((era.get(`palam:${target}:3`) || 0) < PALAMLV[3]) {
    minus();
    a -= 5;
    parts.push(`润滑不足(5)`);
    s = 1;
  }
  // PALAM:5 欲情 ×3
  const lust_l =
    palam5 < PALAMLV[1]
      ? 0
      : palam5 < PALAMLV[2]
        ? 1
        : palam5 < PALAMLV[3]
          ? 2
          : palam5 < PALAMLV[4]
            ? 3
            : palam5 < PALAMLV[5]
              ? 4
              : 5;
  if (lust_l) {
    plus();
    a += lust_l * 3;
    parts.push(`${name_of('palamname', 5)}LV${lust_l}(${lust_l * 3})`);
    s = 1;
  }
  // 害羞（TALENT:35）-2
  if (talent(35)) {
    minus();
    a -= 2;
    parts.push(`${name_of('talentname', 35)}(2)`);
    s = 1;
  }
  // 不知羞耻（TALENT:36）+2
  if (talent(36)) {
    plus();
    a += 2;
    parts.push(`${name_of('talentname', 36)}(2)`);
    s = 1;
  }
  // 接受快感（TALENT:70）+5
  if (talent(70)) {
    plus();
    a += 5;
    parts.push(`${name_of('talentname', 70)}(5)`);
    s = 1;
  }
  // 否定快感（TALENT:71）-5
  if (talent(71)) {
    minus();
    a -= 5;
    parts.push(`${name_of('talentname', 71)}(5)`);
    s = 1;
  }
  // 露出狂（TALENT:89）+10
  if (talent(89)) {
    plus();
    a += 10;
    parts.push(`${name_of('talentname', 89)}(10)`);
    s = 1;
  }
  // 处女（TALENT:0）-20 / 私处经验不足（EXP:0 < EXPLV:2）-5
  if (talent(0)) {
    minus();
    a -= 20;
    parts.push(`${name_of('talentname', 0)}(20)`);
    s = 1;
  } else if ((era.get(`exp:${target}:0`) || 0) < EXPLV[2]) {
    minus();
    a -= 5;
    parts.push(`${name_of('expname', 0)} 不足(5)`);
    s = 1;
  }
  // 媚药（TEQUIP:21，打印读 ITEMNAME:26）+6
  if (tequip(21)) {
    plus();
    a += 6;
    parts.push(`${name_of('itemname', 26)}(6)`);
    s = 1;
  }

  // 合计（22 以上可执行；公开 +10）
  // 【2026-10-25 拍板】**维持 22**。7 自己扒开是**魔王原作**的指令，22 是原作者
  //   写死的值，原作者的东西不动；本作后加的 169 才按 AM 口径取 30，两条各算各的
  //   （操作者原话：「虽然有差异但无所谓、没那么重要」）。
  //   ⚠ 别再把这两条「取齐」：`com169` 的 30 是 2026-10-22 口径④给 169 定的，
  //     不是「跟 7 号一致」的证据；教程与悬停已按本条 22 / 169 的 30 分开写。
  let v = 22;
  if (tequip(53)) {
    v += 10;
  }
  push_judge_tail(parts, a, v);
  // 【0.5.0 需求 4 补丁 2026-10-25】静默探测（见 exec-gate.js）
  if (exec_gate.is_probing()) exec_gate.verdict(a, v, parts);
  era.print(parts.join(''));
  await era.waitAnyKey(); // 等待确认
  if (a < v) {
    return 0;
  }
  order_state.a = a;
  order_state.v = v;

  await train_message_b();

  // 【2026-10-19 拍板 1A】源值计算已抽成 `source7()`（147 与 1 号要复用 7 号的账）
  source7(target);

  return 1;
}

/**
 * com8：插入手指。
 * @returns {Promise<number>} 返回 1（确认拒绝返回 0；升格跳转时
 *   为跳转目标的返回值）
 */
/** 仅本回合有效的临时标记：记录最近一次 com8 是否选择了「停在浅处（不破膜）」（不入存档）。 */
let last_com8_shallow_virgin = false;
function was_com8_shallow_virgin() {
  return last_com8_shallow_virgin;
}

async function com8() {
  const target = era_flag.target;
  const player = era_flag.player;

  last_com8_shallow_virgin = false;

  // confirm_lost_virgin 拒绝时返回 0，不执行后续指令；选择 2 时停在浅处不破膜。
  // 确认流程由 com-vaginasex.js 提供（#216）。
  const virgin_choice = await confirm_lost_virgin({ allowShallow: true });
  if (virgin_choice === 0) {
    return 0;
  }
  const shallow_virgin = virgin_choice === 2;
  last_com8_shallow_virgin = shallow_virgin;

  // 头部升格跳转（LOCAL = 8 → CASE 8：PREVCOM==8 且技巧 3+ → 84）；浅探不破膜时不升格到 G 点
  if (!shallow_virgin) {
    const jumped = await jump_advanced(8);
    if (jumped !== false) {
      return jumped;
    }
  }

  const { src, set } = make_src_helpers(target);

  era.print(shallow_virgin ? '插入手指（浅探）' : '插入手指');
  expose(target, 'V'); // 服装 Phase 1：掀裙 / 褪内裤（同 com1）
  await train_message_b();

  lose(target, 0, 30);
  lose(target, 1, 80);
  set(12, 300);
  set(14, 200);

  // ABL:2（私处感觉）→ [SOURCE:1, SOURCE:13]
  const abl_v = Math.min(Math.floor(era.get(`abl:${target}:2`) || 0), 5);
  set(1, ABL_V_TIERS_COM8[abl_v][0]);
  set(13, ABL_V_TIERS_COM8[abl_v][1]);

  // EXP:0 档 → [SOURCE:1 系数, SOURCE:13 系数, SOURCE:6, SOURCE:14 增量]
  // 最末档（ELSE）乘的是 SOURCE:2，而非其他档的 SOURCE:1；
  // 保留这一档的独立处理。
  const exp_v = era.get(`exp:${target}:0`) || 0;
  if (exp_v < EXPLV[1]) {
    set(1, times(src(1), 0.2));
    set(13, times(src(13), 0.2));
    set(6, 300);
  } else if (exp_v < EXPLV[2]) {
    set(1, times(src(1), 0.5));
    set(13, times(src(13), 0.5));
    set(6, 180);
  } else if (exp_v < EXPLV[3]) {
    set(1, times(src(1), 1.0));
    set(13, times(src(13), 0.8));
    set(6, 80);
  } else if (exp_v < EXPLV[4]) {
    set(1, times(src(1), 1.2));
    set(13, times(src(13), 1.0));
    set(6, 30);
  } else if (exp_v < EXPLV[5]) {
    set(1, times(src(1), 1.6));
    set(13, times(src(13), 1.2));
    set(6, 0);
  } else {
    set(2, times(src(2), 1.8));
    set(13, times(src(13), 1.5));
    set(6, 0);
  }

  // 小人体型（TALENT:263）→ SOURCE:1 ×1.50
  if (era.get(`talent:${target}:263`)) {
    set(1, times(src(1), 1.5));
  }

  // 湿润阶梯 → [SOURCE:1 系数, SOURCE:6 增量+系数]
  //
  // ⚠ **2026-10-22 轴订正**：AM `COMF60_インサート総合.ERB:1320/1349/1355` 的
  //   `PALAM_潤滑等级` 读的是 **`PALAM:Ｖ潤`（+ PLAYER 的 `Ｐ潤`）再减插入抵抗**，
  //   不是「通用润滑」。AM 的 Palam.csv 里**根本没有「润滑」这一档**
  //   （0 恭順/1 欲情/2 屈服/3 習得/…/20 Ｖ潤/21 Ａ潤/22 Ｐ潤），
  //   「润滑」(PALAM:3) 是**魔王原版**的轴。本作原先照魔王写法读 `palam:3`
  //   ⇒ 手指插的干湿判定跟的是老轴，AM 侧的Ｖ潤怎么涨都不影响它。
  //   这里按 AM 改读 `palam:20`（Ｖ潤）；本作没有 22 Ｐ潤，故只读Ｖ潤一格。
  //   【2026-10-22 口径 B】再取 `palam:3 润滑` 的较大者：老轴在结算时已把
  //   Ｖ/Ａ液体折了一半进来（`event/source-check.js` 的 moist），只做原版
  //   指令就够湿的场合，手指插的判定也不该说她干。**只读不写**，不产生循环。
  const lube = Math.max(
    era.get(`palam:${target}:20`) || 0,
    era.get(`palam:${target}:3`) || 0,
  );
  if (lube < PALAMLV[1]) {
    set(1, times(src(1), 0.1));
    set(6, src(6) + 700);
    set(6, times(src(6), 3.0));
  } else if (lube < PALAMLV[2]) {
    set(1, times(src(1), 0.2));
    set(6, src(6) + 200);
    set(6, times(src(6), 1.0));
  } else if (lube < PALAMLV[3]) {
    set(1, times(src(1), 0.6));
    set(6, times(src(6), 0.8));
  } else if (lube < PALAMLV[4]) {
    set(1, times(src(1), 1.0));
    set(6, times(src(6), 0.5));
  } else {
    set(1, times(src(1), 2.0));
    set(6, times(src(6), 0.1));
  }

  // PALAM:5（欲情）→ SOURCE:1 系数
  const lust_m =
    palam_lust_of(target) < PALAMLV[1]
      ? 0.5
      : palam_lust_of(target) < PALAMLV[2]
        ? 0.8
        : palam_lust_of(target) < PALAMLV[3]
          ? 1.2
          : palam_lust_of(target) < PALAMLV[4]
            ? 1.5
            : 1.8;
  set(1, times(src(1), lust_m));

  // 私处敏感（103）/钝感（104）→ SOURCE:6/13/14 系数
  const m = era.get(`talent:${target}:103`)
    ? 1.5
    : era.get(`talent:${target}:104`)
      ? 0.6
      : null;
  if (m) {
    set(6, times(src(6), m));
    set(13, times(src(13), m));
    set(14, times(src(14), m));
  }

  // 无私处经验且看重贞操 → SOURCE:13 ×2.00（EXP:0 == 0）
  if (exp_v === 0 && era.get(`talent:${target}:30`)) {
    set(13, times(src(13), 2.0));
  }
  // 未熟 → SOURCE:6 ×2.00
  if (era.get(`talent:${target}:135`)) {
    set(6, times(src(6), 2.0));
  }
  if (shallow_virgin) {
    set(6, times(src(6), 0.5));
  }

  // 【2026-10-22 操作者拍板 A】AM `COMF60_インサート総合.ERB:1666 / 1707-1708`
  // 的插入共用尾段（指挿入 / 振動棒 / Ｖ拳交 / 双頭振動棒PLAY 共用）：
  //   `SOURCE:0:Ｖ液体追加 += 100 * MIN(PALAM_LV(疼痛), 5)`
  // ——干涩时手指插进去，疼痛越高沁出的越多。本作原先**整条没有**，于是
  // 插入手指完全不涨「Ｖ潤」。数值与疼痛算完（含润滑不足的追加、敏感/未熟倍率）
  // 之后由共用助手补上。
  add_v_liquid(target);

  // 污垢：触手 → V 位 |= 2/4；否则 V ⇔ 指
  if (tequip(90)) {
    era.set(`stain:${target}:3`, (era.get(`stain:${target}:3`) || 0) | 2 | 4);
  } else {
    stain_exchange(target, 3, player, 1);
  }

  // 经验增加：私处经验按 ABL:2 档给 1-4（浅探不破膜固定 +1）
  const s = shallow_virgin
    ? 1
    : abl_v <= 1
      ? 1
      : abl_v <= 4
        ? 2
        : abl_v <= 7
          ? 3
          : 4;
  chara(target).dungeon.私处经验 += s; // （exp:0 属主 dungeon，走门面）
  era.print(`私处经验+${s}`);

  print_same_sex_exp(target, player, 4);
  print_love_exp(target, 1);

  if (!shallow_virgin) {
    era.set('tflag:19', 1); // 记录本指令伴随私处经验（触发破处判定）
  }

  return 1;
}

/** PALAM:5（欲情）读数（COM8 用；独立小助手避免与判定段的局部变量混淆） */
function palam_lust_of(cid) {
  return era.get(`palam:${cid}:5`) || 0;
}

/**
 * com9：舔肛。
 * @returns {Promise<number>} 返回 1
 */
async function com9() {
  const target = era_flag.target;
  const player = era_flag.player;
  const { src, set } = make_src_helpers(target);

  era.print('舔肛');
  expose(target, 'A'); // 服装 Phase 1：掀后摆 / 褪内裤（同 com2）
  await train_message_b();

  lose(target, 0, 5);
  lose(target, 1, 50);
  set(10, 50);
  set(12, 300);
  set(14, 500);
  // 【清账 2026-10-17 · ⑤b】AM `COMF9_アナル舐め.ERB:33` 的 `SOURCE:0:Ａ液体追加 = 100`
  set(20, 100);

  // ABL:3 → SOURCE:2
  const abl_a = Math.min(Math.floor(era.get(`abl:${target}:3`) || 0), 5);
  set(2, ABL_A_TIERS_COM9[abl_a]);

  // ⚠ 2026-10-18 补（AM 对照核对）：AM `COMF9_アナル舐め.ERB:41-42` 的
  //   「推倒中攻击重视 → Ａ快楽 ×0.30」——本作整块没有。
  //   号对照：AM `TEQUIP:推倒` → 本作 `tequip:158`（`com-pushdown.js:15-16/29`）。
  //   **未落**：AM `:45-85` 的 `EXP:Ａ経験` 六档与 `PALAM:欲情` 五档 —— 它们乘的
  //   `SOURCE:0:疼痛 / 恐惧 / 屈従` 在本作 com9 全无基座（本作 com9 只写
  //   S10/S12/S14/S20/S2/S16），乘 0 恒为 0 ⇒ 落了也是死代码；
  //   另 AM `:36` 的 `CALCF("Ａ刺激", 1, 70)` 七折与 `:31` 露出 800 属
  //   **原作数值 / AM 量纲**，按 2026-10-18 拍板不动。
  if (era.get(`tequip:${target}:158`)) {
    set(2, times(src(2), 0.3));
  }

  // 兽奸：肛门经验 +1 后提前返回
  if (tequip(89)) {
    chara(target).dungeon.肛门经验 += 1;
    era.print('肛门经验+1'); // 保留全角＋
    return 1;
  }

  // 调教者擅用舌头（TALENT:PLAYER:52）：SOURCE:2 ×2.00、
  // SOURCE:16 += SOURCE:0/20（本指令不写 SOURCE:0，因此此项恒为 0）
  if (era.get(`talent:${player}:52`) || tequip(89)) {
    set(2, times(src(2), 2.0));
    set(16, src(16) + Math.floor(src(0) / 20));
  }

  stain_exchange(target, 4, player, 0); // A ⇔ 口

  print_same_sex_exp(target, player, 3);

  chara(target).dungeon.肛门经验 += 1;
  era.print('肛门经验+1'); // （全角＋）

  record_player_first_kiss(player, target, 401);

  return 1;
}

// —— train_message_b 的本族分支（SELECTCOM 0–9） ——
// 0 号分支由 #45 实现，其余由 #219 实现。

/** 体型/肤色描述（#45）。 */
function body_phrase(cid) {
  let phrase = '';
  if (era.get(`talent:${cid}:135`)) {
    phrase += '未成熟';
  } else if (era.get(`talent:${cid}:100`)) {
    phrase += '娇小';
  } else if (era.get(`talent:${cid}:115`)) {
    phrase += '胖乎乎';
  }
  if (era.get(`talent:${cid}:255`)) {
    phrase += '的白皙';
  } else if (era.get(`talent:${cid}:253`)) {
    phrase += '的褐色肌肤';
  }
  return phrase;
}

/**
 * 妊娠中的胎动（B 文爱抚分支的尾段；全文件仅此一支有此段，
 * #45 注记「与其余分支同款」不确——其余分支无胎动行，行为照原样保留）。
 */
async function print_pregnancy_kick(target, target_name) {
  if (
    era.get(`talent:${target}:153`) &&
    (era.get(`cflag:${target}:110`) || 0) <= era_flag.day_count + 10 &&
    ((era.get(`cflag:${target}:42`) || 0) !== 11 ||
      ((era.get(`cflag:${target}:40`) || 0) & 64) === 0)
  ) {
    era.print(`${target_name}圆滚滚的腹部里、微微感觉到胎儿在踢脚……`);
  }
}

/** train_message_b_0：爱抚（#45）。 */
async function train_message_b_0() {
  const target = era_flag.target;
  const player = era_flag.player;
  const target_name = chara_callname(target);

  // 服装前缀（#215，ere/page/page-clothtype.js）
  const cloth_bits = era.get(`cflag:${target}:40`) || 0;
  const special_type = era.get(`cflag:${target}:42`) || 0;
  let line = '';
  if ((cloth_bits & 64) !== 0 && special_type <= 50) {
    line += `隔着${clothtype_special_text(target)}、`;
  } else if ((cloth_bits & 28) !== 0) {
    line += `隔着${clothtype_main2_text(target)}、`;
  } else if (cloth_bits !== 0) {
    line += '隔着内衣、';
  }

  // 装备描写支（触手/魔兽/兽奸三支）——#215 起真身
  const teq = (idx) => era.get(`tequip:${target}:${idx}`) || 0;
  if (teq(90)) {
    line += '触手玩弄着';
  } else if (teq(88)) {
    const species = e_get(307);
    const action =
      species === 2
        ? '用满是黏液的身体包覆着'
        : species === 3
          ? '那冰冷的节肢正触碰着'
          : species === 4
            ? '伸出藤蔓抚弄着'
            : species === 5 || species === 11
              ? '伸出触手玩弄着'
              : species === 6
                ? '用娇小的身驱紧贴摩擦着'
                : species === 10 || species === 12
                  ? '那野兽的舌头正舔着'
                  : '正仔细地爱抚着';
    era.print(`${line}${monster_name(e_get(300))}${action}`);
    era.print(`${target_name}${body_phrase(target)}的身体……`);
    await print_pregnancy_kick(target, target_name);
    return;
  } else if (teq(89)) {
    line += '狗的舌头舔舐着';
  } else {
    // 普通支
    line += chara_callname(player);
    const mouth_stain = era.get(`stain:${target}:0`) || 0;
    const kissable =
      (mouth_stain < 2 ||
        mouth_stain === 16 ||
        mouth_stain === 17 ||
        era.get('talent:0:64') ||
        era_flag.assiplay) &&
      !era.get(`tequip:${target}:45`) &&
      (era.get(`cflag:${target}:16`) || 0) !== -1;
    if (kissable) {
      line += `轻舔着${target_name}的唇、`;
    }
    line += '仔细爱抚着';
  }
  line += `${target_name}${body_phrase(target)}的身体……`;
  era.print(line);
  if (
    !(era.get(`tequip:${target}:88`) || 0) &&
    !(era.get(`tequip:${target}:89`) || 0) &&
    !(era.get(`tequip:${target}:55`) || 0)
  ) {
    emit_stature_flavor('caress_body', era_flag.player, target, {
      p_name: chara_callname(era_flag.player),
      t_name: target_name,
      fallen: !!((era.get(`talent:${target}:85`) || 0) || (era.get(`talent:${target}:76`) || 0)),
    });
  }
  await print_pregnancy_kick(target, target_name);
}

/** 魔兽种族描述表（B 文各分支共用的 E:307 → 文案映射） */
function monster_species_text(species, table) {
  return table[species] ?? table.default;
}

/** train_message_b_1：舔阴。 */
async function train_message_b_1() {
  const target = era_flag.target;
  const target_name = chara_callname(target);
  const player_name = chara_callname(era_flag.player);
  const lust3 = (era.get(`palam:${target}:5`) || 0) >= PALAMLV[3];
  const futanari = era.get(`talent:${target}:121`);

  // 头段：兽奸 / 魔兽（E:307 种族支）/ 调教者名
  let line;
  if (era.get(`tequip:${target}:89`)) {
    line = '狗的舌头';
  } else if (era.get(`tequip:${target}:88`)) {
    line = `${monster_name(e_get(300))} ${monster_species_text(e_get(307), {
      2: '那黏答答的口部',
      3: '的口器',
      4: '的藤蔓',
      5: '的触手',
      11: '的触手',
      6: '大张着那小小嘴巴',
      10: '的野兽舌头',
      12: '的野兽舌头',
      default: '',
    })}`;
  } else {
    line = player_name;
  }

  // 岩清水（TEQUIP:57）
  if (era.get(`tequip:${target}:57`)) {
    line += `把脸伸到${target_name}的胯间、在淫秽的声音中舔舐着阴唇`;
  } else {
    line += `温柔仔细地舔舐着${target_name}的阴唇`;
  }

  // 扶她/欲情的三岔（魔兽支各带种族文案）
  const monster = era.get(`tequip:${target}:88`);
  if (futanari && lust3) {
    if (monster) {
      line += '，而那渐渐勃起的阴茎也被';
      line += monster_species_text(e_get(307), {
        2: '摩擦着并沾满了黏液',
        3: '前端的口器轻轻啃咬着',
        4: '藤蔓摩擦缠绕着',
        5: '触手含住并吞吐着',
        11: '触手含住并吞吐着',
        6: '那娇小的身躯摩擦着',
        10: '野兽舌头一同舔舐着',
        12: '野兽舌头一同舔舐着',
        default: '舌头一同舔舐着',
      });
    } else {
      line += '、同时那阴茎也在舌头的舔舐中逐渐勃起';
    }
  } else if (futanari) {
    if (monster) {
      line += '、那阴茎的根部也同时';
      line += monster_species_text(e_get(307), {
        2: '被摩擦并沾满了黏液',
        3: '被轻轻啃咬着',
        4: '被藤蔓缠绕摩擦着',
        5: '被轻轻地缠绕摩擦着',
        11: '被轻轻地缠绕摩擦着',
        6: '被抱住用全身摩擦着',
        10: '被野兽舌头舔舐着',
        12: '被野兽舌头舔舐着',
        default: '被舌头舔舐着',
      });
    } else {
      line += '、一边又提起阴茎、在根部来回舔舐着';
    }
  } else if (lust3) {
    if (monster) {
      line += '、那硬挺起来的阴蒂也同时';
      line += monster_species_text(e_get(307), {
        2: '被摩擦并沾满了黏液',
        3: '被口器轻轻啃咬舔舐着',
        4: '被藤蔓缠绕摩擦着',
        5: '被吸盘触手包覆吸吮着',
        11: '被吸盘触手包覆吸吮着',
        6: '被抱住用全身摩擦着',
        10: '被野兽舌头舔舐着',
        12: '被野兽舌头舔舐着',
        default: '被舌头舔舐着',
      });
    } else {
      line += '、用舌头分开包裹着阴蒂的皮肤、不断吸啜着';
    }
  }
  era.print(`${line}……`);
}

/** train_message_b_2：肛门爱抚。 */
async function train_message_b_2() {
  const target = era_flag.target;
  const target_name = chara_callname(target);
  const player_name = chara_callname(era_flag.player);
  const deep =
    (era.get(`palam:${target}:5`) || 0) >= PALAMLV[3] &&
    (era.get(`abl:${target}:3`) || 0) >= 3;
  const teq = (idx) => era.get(`tequip:${target}:${idx}`) || 0;

  if (teq(88)) {
    // 魔兽支（MONSTER_NAME + E:307 种族文案 + 尾随空行）
    const species = e_get(307);
    let body;
    if (species === 2) {
      body = '分泌出黏液对着肛门刺激摩擦了起来……';
    } else if (species === 3) {
      body = '那振动的节肢对着肛门刺激摩擦了起来……';
    } else if (species === 4) {
      body = '那根芽对着对着肛门刺激摩擦了起来……';
    } else if (species === 5 || species === 11) {
      body = `那满是黏液的触手对着${target_name}的肛门刺激摩擦了起来……`;
    } else if (species === 6) {
      body = '那小小的手对着肛门轻轻地刺激摩擦了起来……';
    } else if (species === 10 || species === 12) {
      body = '那鼻尖对着肛门执拗地进行着刺激……';
    } else {
      body = `玩弄着${target_name}的肛门${deep ? '、同时那指尖还深入到直肠绞动了起来' : ''}…`;
    }
    era.print(`${monster_name(e_get(300))} ${body} `); // 保留仅含空格的输出行
  } else {
    // 普通支：未装备触手时，调教者名前缀需与后文合为一行，
    // 因而先拼接，再一次输出。
    const prefix = teq(90) === 0 ? player_name : '';
    if (teq(90)) {
      era.print(`${prefix}用沾满粘液的触手、刺激着${target_name}的肛门……`);
    } else if (teq(13)) {
      era.print(
        `${prefix}用手把肛门虫前后推动了几下、${target_name}身体随之轻轻地颤动着……`,
      );
    } else if (teq(19)) {
      era.print(`${prefix}稍微拉着肛珠的绳子、前后拉动了几下……`);
    } else if (teq(46)) {
      era.print(`${prefix}在排泄感满满的菊花上、玩弄了几下肛塞……`);
    } else if (teq(49)) {
      era.print(`${prefix}把吱吱作响的电极、在肛门内摆弄了几下……`);
    } else {
      era.print(
        `${prefix}玩弄着${target_name}的肛门${deep ? '、将手指伸入到尽头、用指尖搅动着直肠' : ''}……`,
      );
    }
  }
}

/** train_message_b_3：自慰，读取判定段的 last_order.a/v。 */
async function train_message_b_3(rand) {
  const target = era_flag.target;
  const target_name = chara_callname(target);
  const player_name = chara_callname(era_flag.player);
  const { a, v } = order_state;

  // 牡奴/牝奴称呼（rand(2) 参与分流）
  const male_side =
    era.get(`talent:${target}:122`) ||
    (era.get(`talent:${target}:121`) && rand(2) === 0);
  const locals0 = male_side ? '套弄阴茎' : '玩弄阴部';
  const locals1 = male_side ? '牡奴' : '牝奴';

  if (a < v) {
    era.print(`${target_name}拒绝了自慰的命令。看来还需要更多的调教。`);
  } else if (a > v && a < 50) {
    // 命令下的起步（着衣/性格/摄像机前）
    let line = `在${player_name}要求自慰的命令下、${target_name}`;
    if ((era.get(`cflag:${target}:40`) || 0) & 8) {
      line += `${clothtype_main2_text(target)}的前摆提了起来、露出了性器官、`;
    }
    if (era.get(`talent:${target}:15`)) {
      line += '高傲地';
    }
    if (era.get(`talent:${target}:22`)) {
      line += '毫无表情、默默地';
    } else if (
      era.get(`talent:${target}:10`) ||
      era.get(`talent:${target}:14`)
    ) {
      line += '指尖颤抖地';
    } else if (era.get(`talent:${target}:11`)) {
      line += '带着反抗眼神地';
    } else if (era.get(`talent:${target}:12`)) {
      line += '屈辱到咬牙切齿地';
    } else if (era.get(`talent:${target}:35`)) {
      line += '羞耻到脸红耳赤地';
    }
    if (era.get(`tequip:${target}:53`)) {
      line += '在摄像机前、';
    }
    era.print(`${line}开始了自慰。`);
  } else if (a >= 50 && a < 80) {
    era.print(
      `调教似乎取得了成果的${target_name}遵从${player_name}的命令、恭顺地开始了自慰。`,
    );
  } else {
    era.print(
      `${target_name}一点都不反感自慰的命令、带着完全驯服的${locals1}的表情、开始了自慰。`,
    );
  }

  // 连续自慰的四段高潮描写（PREVCOM == 3 且装备/参数齐）
  const teq = (idx) => (era.get(`tequip:${target}:${idx}`) || 0) !== 0;
  const abl5 = (i) => (era.get(`abl:${target}:${i}`) || 0) >= 5;
  const lust4 = (era.get(`palam:${target}:5`) || 0) >= PALAMLV[4];
  const prev3 = era_flag.prevcom === 3;
  if (
    teq(11) &&
    teq(13) &&
    abl5(2) &&
    abl5(3) &&
    abl5(0) &&
    abl5(1) &&
    lust4 &&
    prev3
  ) {
    era.print(
      `${target_name}顾不得擦拭流出来的口水、身体痉挛着，淫媚地呻吟着。`,
    );
    era.print('看样子高潮来了，为了维持这份快感、对其它任何事都无动于衷了……');
  } else if (teq(11) && abl5(2) && abl5(0) && abl5(1) && lust4 && prev3) {
    era.print(`${target_name}无暇顾及四溅的爱液，蠕虫在她的体内激烈地抽插着。`);
    era.print('看来已经没办法想其它的事了……');
  } else if (teq(13) && abl5(3) && abl5(0) && abl5(1) && lust4 && prev3) {
    era.print(`${target_name}的身体不住颤抖、体内的肛门虫不停深入着。`);
    era.print('虫子摩擦着直肠内的皱褶、好像高潮了好几次……');
  } else if (
    (era.get(`abl:${target}:10`) || 0) >= 3 &&
    abl5(0) &&
    abl5(1) &&
    lust4 &&
    prev3
  ) {
    era.print(
      `${target_name}不断发出娇媚的呻吟，专心致志地自己继续在${locals0}。`,
    );
    era.print('好像想停止、但手却不听指挥地自己动起来了……');
  }
}

/** train_message_b_4：口交。 */
async function train_message_b_4(rand) {
  const target = era_flag.target;
  const target_name = chara_callname(target);
  const player_name = chara_callname(era_flag.player);
  const lust3 = (era.get(`palam:${target}:5`) || 0) >= PALAMLV[3];

  const head = era.get(`tequip:${target}:89`) ? '狗' : player_name;
  if (
    era.get(`talent:${target}:122`) ||
    (era.get(`talent:${target}:121`) && rand(3) === 0)
  ) {
    era.print(
      `${head}将${target_name}${lust3 ? '坚硬勃起' : ''}的阴茎、放到嘴里舔舐着……`,
    );
  } else {
    era.print(
      `${head}吮吸着${target_name}${lust3 ? '坚硬勃起' : ''}${era.get(`talent:${target}:121`) ? '的阴茎、' : '的阴蒂、'}将舌头伸进了${target_name}的阴道里……`,
    );
  }
}

/** train_message_b_5：胸爱抚。 */
async function train_message_b_5() {
  const target = era_flag.target;
  const target_name = chara_callname(target);
  const player_name = chara_callname(era_flag.player);
  const assi_name = chara_callname(era_flag.assi);
  const teq = (idx) => (era.get(`tequip:${target}:${idx}`) || 0) !== 0;
  const talent = (i) => era.get(`talent:${target}:${i}`);
  // 前缀与后文分步拼接，只在一行完整时输出。
  let buf = '';
  const line = (text = '') => {
    era.print(buf + text);
    buf = '';
  };
  const line_wait = (text = '') => {
    line(text);
    return era.waitAnyKey();
  };

  // 死斗场六种开场，每种都等待确认
  if (teq(55)) {
    const t400 = era.get('tflag:400') || 0;
    if (t400 === 201) {
      await line_wait(
        `倒下了的${target_name}被${assi_name}吊了起来、胸部被又揉又抓……`,
      );
    } else if (t400 === 202) {
      await line_wait(
        `最下层居民那不知多少天没洗的手、抓起了${target_name}的胸部、像榨乳一样使劲地揉着……`,
      );
    } else if (t400 === 203) {
      await line_wait(
        `倒下了的${target_name}的身上坐着一只发霉的狗，正在玩弄着她的胸部……`,
      );
    } else if (t400 === 204) {
      await line_wait(
        `兽人那粗壮的手指抓起了${target_name}的胸部、像榨乳一样使劲揉……`,
      );
    } else if (t400 === 205) {
      await line_wait(
        `倒下了的${target_name}的身上坐着一只腐烂的猪，正在玩弄着她的胸部……`,
      );
    } else if (t400 === 206) {
      await line_wait(
        `巨魔那粗壮的手指抓起了${target_name}的胸部、像榨乳一样使劲揉……`,
      );
    }
  }

  // 谁在摸：兽奸 / 死斗场怪物 / 魔兽 / 调教者（触手中省）
  const pierced = (era.get(`cflag:${target}:7`) || 0) & 1;
  const skin_phrase = () =>
    talent(255)
      ? `抚摸着${target_name}的白皙肌肤、`
      : talent(253)
        ? `抚摸着${target_name}的褐色肌肤、`
        : `抚摸着${target_name}的肌肤、`;
  if (teq(89)) {
    buf += '狗发出汪汪的声音。';
  } else if (teq(55) && era_flag.assi !== era_flag.player) {
    buf += '怪物喷出了恶臭的气息。';
  } else if (teq(88)) {
    buf += `${monster_name(e_get(300))} `;
    const species = e_get(307);
    if (species === 2) {
      buf += '黏答答地蠕动着';
    } else if (species === 3) {
      buf += '伸出了坚硬的节肢';
    } else if (species === 4) {
      buf += '缓缓地伸出了藤蔓';
    } else if (species === 5 || species === 11) {
      buf += '伸出了光溜溜的触手';
    } else if (species === 6) {
      buf += '骑在胸部的上面';
    } else if (species === 10 || species === 12) {
      buf += '喷吐着野兽味道的气息';
    } else {
      buf += skin_phrase();
      if (pierced) {
        line('轻轻拉动贯穿乳头的乳环、');
      }
    }
  } else if (!teq(90)) {
    buf += player_name;
    buf += skin_phrase();
    if (pierced) {
      line('轻轻拉动贯穿乳头的乳环、');
    }
  }

  // 目标名 + 乳房形容
  buf += target_name;
  if (talent(116)) {
    buf += '平坦的';
  } else if (talent(100) && talent(109)) {
    buf += '微微隆起的';
  } else if (talent(109)) {
    buf += '稍小一些的';
  } else if (talent(110) && !teq(89)) {
    buf += '那从指缝中溢出的';
  } else if (talent(114)) {
    buf += '无法一手握住的';
  } else {
    buf += '的';
  }

  // 胸部描写（触手/魔兽/母乳/普通各分支均独占一行）
  const milk_peak =
    talent(130) &&
    (era.get(`palam:${target}:5`) || 0) > PALAMLV[3] &&
    !teq(16) &&
    !teq(15);
  const hug_head =
    talent(85) &&
    !teq(44) &&
    era_flag.assiplay === 0 &&
    (era.get(`palam:${target}:4`) || 0) > PALAMLV[4] &&
    (passout_state.get() || 0) === 0 &&
    !teq(55);
  if (teq(90)) {
    line('胸部被好几只触手缠住绞弄……');
  } else if (teq(88)) {
    const species = e_get(307);
    if (species === 2) {
      line('胸部被黏答答地包覆了起来……');
    } else if (species === 3) {
      line('胸部被节肢搓揉着……');
    } else if (species === 4) {
      line('胸部被缠住绞弄着……');
    } else if (species === 5 || species === 11) {
      line('胸部被好几只触手缠住绞弄……');
    } else if (species === 6) {
      line('胸部被游玩着……');
    } else if (species === 10 || species === 12) {
      line('胸部被搓揉着……');
    } else if (milk_peak) {
      line('胸前硬挺的突起被唇舌吸吮');
      line(`${target_name}溢出了大量的母乳……`);
      if (hug_head) {
        line(`${player_name}的头部被${target_name}怜爱似地紧抱着`);
      }
    } else if (talent(130) && !teq(16)) {
      line('就这样的姿势让乳房被饥渴地');
      line(`吸吮，而甜美的奶汁就这样从${target_name}乳头当中喷洒而出……`);
    } else if (
      (era.get(`palam:${target}:5`) || 0) > PALAMLV[3] &&
      !teq(16) &&
      !teq(15)
    ) {
      line('胸部前端那已经硬挺的突起就这样被揉捏着……');
    } else if (talent(116)) {
      line('胸部被来回抚摸着……');
    } else {
      line('胸部被不停揉捏着……');
    }
  } else if (teq(89)) {
    line('胸部被摸弄着……');
  } else if (teq(55)) {
    line('胸部被揉弄着……');
  } else if (milk_peak) {
    line('胸部尖端');
    line('淫秽的硬了的乳头被嘴吸啜时、');
    line('大量的母乳溢了出来、流进了嘴里……');
    if (hug_head) {
      line(`被这样把玩的${target_name}充满爱意地紧紧抱着${player_name}的头。`);
    }
  } else if (talent(130) && !teq(16)) {
    line('双峰被紧紧地抓住、');
    line('被含在嘴里的乳头喷出了淫靡甘甜的母乳……');
  } else if (
    (era.get(`palam:${target}:5`) || 0) > PALAMLV[3] &&
    !teq(16) &&
    !teq(15)
  ) {
    line(`胸部的尖端淫秽地硬挺起来、乳头被${player_name}吸啜着……`);
  } else if (talent(116)) {
    line('胸部被来回抚摸着……');
  } else {
    line('胸部揉动着……');
  }
  if (
    !(era.get(`tequip:${target}:88`) || 0) &&
    !(era.get(`tequip:${target}:89`) || 0) &&
    !(era.get(`tequip:${target}:55`) || 0)
  ) {
    emit_stature_flavor('caress_bust', era_flag.player, target, {
      p_name: chara_callname(era_flag.player),
      t_name: target_name,
      fallen: !!((era.get(`talent:${target}:85`) || 0) || (era.get(`talent:${target}:76`) || 0)),
    });
  }
}

/** train_message_b_6：接吻。 */
async function train_message_b_6() {
  const target = era_flag.target;
  const target_name = chara_callname(target);
  const player_name = chara_callname(era_flag.player);
  const teq = (idx) => (era.get(`tequip:${target}:${idx}`) || 0) !== 0;
  const talent = (i) => era.get(`talent:${target}:${i}`);
  const clear_minded = (passout_state.get() || 0) === 0;
  const full_cloth =
    (era.get(`cflag:${target}:42`) || 0) === 11 &&
    ((era.get(`cflag:${target}:40`) || 0) & 64) !== 0;

  if (teq(89) && full_cloth) {
    // 流浪狗隔着布偶装舔舐，前缀、服装与后文合为一行
    era.print(`流浪狗把${clothtype_special_text(target)}舔舐变色了……`);
  } else if (teq(88)) {
    // 魔兽接吻（异种婚姻 TALENT:159 时按种族深吻）
    const species = e_get(307);
    if (talent(159)) {
      const text =
        species === 2
          ? '的口内被仔细地亲吻着，彼此幸福地交换着唾液……'
          : species === 3
            ? '的口器被舌头紧缠着并深情地进行着接吻……'
            : species === 4
              ? '的花蕊被唇舌紧贴、蕊心与舌头相互交缠着……'
              : species === 5 || species === 11
                ? '那口中还滴着黏液的触手被亲吻着，彼此的黏膜紧紧地相贴在一起……'
                : species === 6
                  ? '那小小的嘴巴与煽情的舌头深情地纠缠在一起……'
                  : species === 10 || species === 12
                    ? '被温柔地舌吻着，进行着充满野兽气息的亲吻……'
                    : '被温柔地舌吻着，彼此陶醉地凝视着对方……';
      era.print(`${monster_name(e_get(300))} ${text}`);
    } else {
      era.print(`${monster_name(e_get(300))} 与${target_name}进行着亲吻……`);
    }
  } else if (full_cloth) {
    // 隔着布偶装接吻
    era.print(
      ` ${player_name}与穿着${clothtype_special_text(target)}的她接吻了……`,
    );
  } else if (teq(89)) {
    // 兽奸接吻（牝犬 / 兽奸中毒 3+）
    if (talent(136) && clear_minded) {
      era.print(`${target_name}把流浪狗当成热恋中的爱人一样、`);
      era.print('滋滋地吸取着彼此的口水、舌头相互纠缠着……');
      if (talent(85) && clear_minded) {
        era.print('展露出羡煞旁人的深情模样……');
      }
    } else if ((era.get(`abl:${target}:39`) || 0) >= 3 && clear_minded) {
      era.print(
        `狗吐出带有野兽般臭味的气息、舔舐了${target_name}口腔的每个角落……`,
      );
      era.print(`${target_name}也伸出舌头、在狗嘴里来回舔舐着……`);
    } else {
      era.print(
        `狗吐出带有野兽般臭味的气息、在${target_name}口腔的每个角落来回舔舐……`,
      );
    }
  } else {
    // 普通接吻：前缀与反应需显示为一行，
    // 因而拼接后再输出。
    let kiss_line = `${player_name}在${target_name}口腔的每个角落来回舔舐着`;
    if (
      (era.get(`abl:${target}:10`) || 0) >= 2 &&
      (era.get(`exp:${target}:40`) || 0) >= 1000 &&
      !era.get(`talent:${era_flag.player}:122`) &&
      clear_minded
    ) {
      kiss_line += '、交缠着舌头、交换着彼此的唾液……';
    } else if (
      (era.get(`abl:${target}:10`) || 0) >= 2 &&
      clear_minded &&
      !is_resisting(target) &&
      (era.get(`cflag:${target}:307`) || 0) > 0
    ) {
      kiss_line += `、${target_name}积极地回应着，灵活的舌头彼此交缠着……`;
    } else if ((era.get(`abl:${target}:10`) || 0) >= 2 && clear_minded) {
      kiss_line += `、${target_name}绷着嘴角没躲开，气息在唇齿间乱了拍子……`;
    } else {
      kiss_line += '……';
    }
    era.print(kiss_line);
    const pierced = era.get(`cflag:${target}:7`) || 0;
    if (pierced & 16 || pierced & 32) {
      let line = `在${target_name}的`;
      if (pierced & 16) {
        line += '舌尖';
      }
      if (pierced & 16 && pierced & 32) {
        line += '和';
      }
      if (pierced & 32) {
        line += '嘴角';
      }
      era.print(`${line}能感受到被穿了环的触感……`);
    }
  }
  if (
    !(era.get(`tequip:${target}:88`) || 0) &&
    !(era.get(`tequip:${target}:89`) || 0) &&
    !(era.get(`tequip:${target}:55`) || 0)
  ) {
    emit_stature_flavor('caress_kiss', era_flag.player, target, {
      p_name: chara_callname(era_flag.player),
      t_name: target_name,
      fallen: !!((era.get(`talent:${target}:85`) || 0) || (era.get(`talent:${target}:76`) || 0)),
    });
  }
}

/** train_message_b_7：自己扒开。 */
async function train_message_b_7() {
  const target = era_flag.target;
  const target_name = chara_callname(target);
  const player_name = chara_callname(era_flag.player);
  const talent = (i) => era.get(`talent:${target}:${i}`);
  const abl = (i) => era.get(`abl:${target}:${i}`) || 0;
  const teq = (idx) => (era.get(`tequip:${target}:${idx}`) || 0) !== 0;

  // 阴毛描述（TALENT:310 档）
  const hair = talent(310) || 0;
  const locals0 =
    hair <= 20 || talent(125)
      ? '没毛的'
      : hair <= 100
        ? '被半长的阴毛覆盖的'
        : hair <= 200
          ? '被隐约的阴毛覆盖的'
          : hair <= 300
            ? '被长齐的阴毛覆盖的'
            : hair <= 400
              ? '随意生长着茂盛阴毛的'
              : '从阴部到肛门都被茂盛阴毛覆盖的';

  let line = `在${player_name}的命令下、${target_name}`;
  if (teq(53)) {
    line += '在摄像机前';
  }
  const cloth_front = (era.get(`cflag:${target}:40`) || 0) & 8;
  if (cloth_front && abl(17) !== 0) {
    line += `${clothtype_main2_text(target)}的前摆翻了上去、`;
  }
  if (abl(17) === 0) {
    // 露出癖 0：性格 + 着衣的前摆
    if (talent(22)) {
      line += '毫无表情地、';
    } else if (talent(10) || talent(14)) {
      line += '颤抖着地、';
    } else if (talent(11)) {
      line += '带着反抗眼神、要再次命令才勉勉强强地、';
    } else if (talent(12)) {
      line += '屈辱到咬牙切齿地、';
    } else if (talent(35)) {
      line += '羞耻到脸红耳赤地、';
    }
    if (cloth_front) {
      line += `${clothtype_main2_text(target)}的下摆翻上去了、`;
    }
    line += `向自己${locals0}私处里插入了手指、左右扩张将其撑开了。`;
  } else if (abl(17) === 1) {
    line += `一边脸红耳赤、一边怯弱地把${locals0}性器撑开到能被看清楚的程度。`;
  } else if (abl(17) === 2) {
    line += `把手伸到下腹、面向着${player_name}、用食指和中指轻轻地撑开了自己${locals0}阴部。`;
  } else if (abl(17) === 3) {
    line += `带着嬉笑的表情、一只手撑开了${locals0}阴部、另一只手玩弄着自己的${talent(121) ? '阴茎' : '阴蒂'}。`;
  } else if (abl(17) === 4) {
    line += `两只手同时把${locals0}阴部拉了开来、私处口也随之被拉开。`;
  } else {
    line += `用双手手指把${locals0}阴部张了开来、炫耀似地把私处口也展露在${player_name}的眼前。`;
  }
  era.print(line);

  // 精液漏出（TFLAG:38）
  const t38 = era.get('tflag:38') || 0;
  if (t38 >= 2) {
    era.print('从完全打开的私处口中，灌满的精液不断地流了出来……');
  } else if (t38) {
    era.print('从张开的阴部里、精液缓缓地流了出来……');
  }

  // 贞操带
  if (
    (era.get(`cflag:${target}:42`) || 0) === 79 &&
    ((era.get(`cflag:${target}:40`) || 0) & 64) !== 0
  ) {
    era.print(`然后，${target_name}的阴部、被结实的贞操带紧紧保护着。`);
  }

  // 穿环状态（CFLAG:7 & 8 阴茎环 / & 4 阴唇环）
  const pierced = era.get(`cflag:${target}:7`) || 0;
  if (pierced & 8 || pierced & 4) {
    let tail = target_name;
    if (pierced & 8) {
      if ((era.get(`palam:${target}:5`) || 0) >= PALAMLV[4]) {
        tail += '勃起的';
      }
      tail += talent(121) ? '阴茎' : '阴蒂';
      if (pierced & 4) {
        tail += '和';
      }
    }
    if (pierced & 4) {
      tail += '左右阴唇';
    }
    era.print(`${tail}有贯穿软肉的环、散发着金属的柔和光芒……`);
  }
}

/** train_message_b_8：插入手指。 */
async function train_message_b_8() {
  const target = era_flag.target;
  const target_name = chara_callname(target);
  const player_name = chara_callname(era_flag.player);
  const teq = (idx) => (era.get(`tequip:${target}:${idx}`) || 0) !== 0;
  const exp_v = era.get(`exp:${target}:0`) || 0;
  const lube4 = (era.get(`palam:${target}:3`) || 0) >= PALAMLV[4];
  const lust3 = (era.get(`palam:${target}:5`) || 0) >= PALAMLV[3];
  const g_spot =
    era_flag.prevcom === 8 && (era.get(`abl:${era_flag.player}:12`) || 0) >= 3;
  const cloth_front =
    ((era.get(`cflag:${target}:40`) || 0) & 8) !== 0 &&
    (era.get(`abl:${target}:17`) || 0) !== 0;

  if (last_com8_shallow_virgin) {
    const skirt_prefix = cloth_front
      ? `翻起${target_name}正穿着的${clothtype_main2_text(target)}的裙摆、`
      : '';
    era.print(
      `${player_name}${skirt_prefix}将指尖停留在${target_name}${lube4 ? '湿润发亮的' : '未经人事的'}${era.get(`talent:${target}:132`) ? '幼女阴部' : '阴部'}浅口边缘，小心避开深处那层脆弱的薄膜，缓缓打转揉弄……`,
    );
    era.print(
      lust3
        ? `${target_name}双腿微微发颤，一边紧绷着防备一边漏出细碎的喘息……`
        : `${target_name}死死绷紧腿根，生怕指尖再往里滑进半寸……`,
    );
    return;
  }

  // 前缀先写入 finger_prefix，
  // 再与插入描写合为一行输出。
  let finger_prefix;
  if (teq(11)) {
    // 振动使用中（蠕虫在动作）
    let line = cloth_front
      ? `${player_name}把${target_name}的${clothtype_main2_text(target)}的裙摆翻起、`
      : `${target_name}的`;
    if (exp_v === 0) {
      line += '未经人事的';
    } else if (lube4) {
      line += '湿漉漉的';
    }
    line += era.get(`talent:${target}:132`) ? '幼女阴部' : '阴部';
    era.print(`${line}里有着前后抽插着的蠕虫。`);
    finger_prefix = `${player_name}将自己的手指`;
  } else {
    // 裸手
    let line = `${player_name}将${target_name}`;
    if (cloth_front) {
      line += `正穿着${clothtype_main2_text(target)}的裙摆翻起、`;
    }
    if (exp_v === 0) {
      line += '未经人事的';
    } else if (lube4) {
      line += '湿漉漉的';
    }
    line += era.get(`talent:${target}:132`) ? '幼女阴部' : '阴部';
    finger_prefix = `${line}用手指`;
  }

  // 插入（G 点技巧时更温柔）
  era.print(
    `${finger_prefix}${g_spot ? '温柔地插了进去、轻轻地搅动着…' : '慢慢地插了进去……'}`,
  );

  // 后续段（G 点 / 蠕虫 / 私处经验的六档）
  const abl2 = era.get(`abl:${target}:2`) || 0;
  if (teq(11) && g_spot) {
    era.print(`${player_name}灵活地操纵着蠕虫、玩弄着敏感的顶点……`);
  } else if (g_spot) {
    era.print(
      `${player_name}在${target_name}的私处内弯曲手指、刺激着敏感的顶点……`,
    );
  } else if (teq(11) && lust3 && abl2 >= 2) {
    era.print(`${target_name}的私处内、爱液把蠕虫沾满了……`);
  } else if (teq(11) && !lust3 && abl2 >= 2) {
    era.print(`${target_name}受到蠕虫的刺激、变得更加苦闷了……`);
  } else if (teq(11) && lust3 && abl2 <= 3) {
    era.print(`${target_name}脸色红润、时不时的娇喘两声……`);
  } else if (teq(11) && !lust3 && abl2 <= 3) {
    era.print(`${target_name}露出了有点苦痛的表情……`);
  } else if (exp_v <= 1) {
    era.print(`${target_name}对私处里的异物感到害怕……`);
  } else if (exp_v <= 30) {
    era.print(
      `${target_name}感受到了手指的感触，努力地忍耐着不让自己叫出声来……`,
    );
  } else if (exp_v <= 50) {
    era.print(`${target_name}很享受手指动作的样子……`);
  } else if (exp_v <= 80) {
    era.print(`${target_name}因为手指的动作而出了神……`);
  } else if (exp_v <= 120) {
    era.print(
      `${target_name}呼出炽热的气息、身体内部被玩弄着，变得更加苦闷了……`,
    );
  } else {
    era.print(`${target_name}流出了口水、主动扭动着腰肢、追求着更高的快感……`);
  }
}

/** train_message_b_9：舔肛。 */
async function train_message_b_9() {
  const target = era_flag.target;
  const target_name = chara_callname(target);
  const player_name = chara_callname(era_flag.player);
  const deep =
    (era.get(`palam:${target}:5`) || 0) >= PALAMLV[3] &&
    (era.get(`abl:${target}:3`) || 0) >= 3;
  const exp_a = era.get(`exp:${target}:1`) || 0;

  if (era.get(`tequip:${target}:88`)) {
    // 魔兽支
    const species = e_get(307);
    let line = `${monster_name(e_get(300))} `;
    if (species === 2) {
      line += `的口部分泌出黏液刺激着${target_name}的肛门……`;
    } else if (species === 3) {
      line += `的口器轻轻啃咬着${target_name}的肛门进行刺激……`;
    } else if (species === 4) {
      line += `的根芽对着${target_name}的肛门深入进行刺激……`;
    } else if (species === 5 || species === 11) {
      line += `从口部伸出满是黏液的触手对着${target_name}的肛门进行刺激……`;
    } else if (species === 6) {
      line += `伸出小小的舌头对着${target_name}的肛门进行刺激……`;
    } else if (species === 10 || species === 12) {
      line += `用舌尖对着${target_name}的肛门执拗地进行着刺激……`;
    } else {
      line += `舔舐着${target_name}的肛门${deep ? '、同时用舌尖深入到洞内绞动了起来' : ''}…`;
    }
    era.print(line);
  } else if (era.get(`tequip:${target}:89`)) {
    // 兽奸
    era.print(`狗吐出了炽热的气息、伸出舌头对着${target_name}舔试着……`);
  } else {
    // 普通支
    era.print(
      `${player_name}把${target_name}${exp_a <= 10 ? '故意用力闭起来' : ''}的肛门、认真细致地舔舐着${exp_a >= 50 && deep ? '、舌头伸入到洞里去、有节奏地搅动' : ''}了……`,
    );
  }
}

// —— train_message_a 的本族分支（SELECTCOM 0/1/2/3/5） ——
// 4/6/7/8/9 无反应描写，文末注册空 handler 保证零输出。

/**
 * train_message_a_0：爱抚（#45）。UP 对应 delta 表；nextTurnInTrain
 * 结算 delta→palam，本函数在其前运行，因此读取未结算的增量。
 */
async function train_message_a_0() {
  const target = era_flag.target;
  const player_name = chara_callname(era_flag.player);
  const target_name = chara_callname(target);

  // SELECTCOM == 0 由分发表保证；另两项在此检查。
  // 紧缚或失神时不输出反应，
  // #565 删除了这两种情况的占位输出，改为直接返回。
  if (era.get(`tequip:${target}:44`) || (passout_state.get() || 0) > 1) {
    return;
  }

  // A = UP:0、B = UP:14、C = A + B
  const c =
    (era.get(`delta:${target}:0`) || 0) + (era.get(`delta:${target}:14`) || 0);

  if (c < 100) {
    if (era.get(`talent:${target}:11`)) {
      era.print(`${target_name}一边被爱抚、一边采取着反抗的态度。`);
    } else if (era.get(`talent:${target}:10`)) {
      era.print(
        `${target_name}在被摸到的瞬间、小小地悲鸣了一下、身体都僵硬了。`,
      );
    } else {
      era.print(`${target_name}把身体扭来扭去、好像没有感觉到快感的样子。`);
    }
  } else if (c < 300) {
    let line = target_name;
    if (era.get(`talent:${target}:12`)) {
      line += '用正直的眼神瞪着你、';
    }
    if (era.get(`tequip:${target}:90`)) {
      line += '随着笨拙的触手';
    } else if (era.get(`tequip:${target}:89`)) {
      line += '随着狗舌头的动作';
    } else {
      line += `随着${player_name}的爱抚`;
    }
    era.print(`${line}、身体起了反应、微微颤抖着。`);
  } else if (c < 1000) {
    let line = '';
    if (era.get(`talent:${target}:22`)) {
      line += '虽然表情上没有任何变化、';
    }
    era.print(`${line}但${target_name}的身体却像被轻微电击一样、微微颤动着。`);
  } else if (c < 3000) {
    era.print(
      `${target_name}明确地感受到了快感、轻轻喘息着，发出了媚惑的呻吟。`,
    );
  } else if (c < 6000 && is_resisting(target)) {
    era.print(
      `${target_name}咬紧牙关想忍住，身体却被挑起了滚烫的反应，止不住地轻颤着。`,
    );
  } else if (c < 6000) {
    let line = `${target_name}在爱抚中被挑起了激烈的情欲、主动用手。`;
    if (era.get(`tequip:${target}:90`)) {
      line += '在触手生物';
    } else if (era.get(`tequip:${target}:89`)) {
      line += '在狗的头';
    } else {
      line += `在${player_name}的头`;
    }
    era.print(`${line}上温柔地抚摸着。`);
  } else {
    let line = `${target_name}因为`;
    if (era.get(`tequip:${target}:90`)) {
      line += '触手的感触、';
    } else if (era.get(`tequip:${target}:89`)) {
      line += '狗舌头的动作、';
    } else {
      line += `${player_name}的爱抚、`;
    }
    line += '感觉到激烈的快感、主动请求给她更多、';
    if (era.get(`tequip:${target}:90`)) {
      line += '任由聚集的触手摆布着。';
    } else if (era.get(`tequip:${target}:89`)) {
      line += '依偎着野狗的身体。';
    } else {
      line += `依恋地靠着${player_name}。`;
    }
    era.print(line);
  }
}

/** train_message_a_1：舔阴。 */
async function train_message_a_1() {
  const target = era_flag.target;
  const player_name = chara_callname(era_flag.player);
  const target_name = chara_callname(target);
  if ((passout_state.get() || 0) > 1) {
    return; // 检查（SELECTCOM == 1 由分发表保证）
  }
  const a = era.get(`delta:${target}:0`) || 0; // A = UP:0
  const talent = (i) => era.get(`talent:${target}:${i}`);

  if (a < 300) {
    const moist = (era.get(`palam:${target}:3`) || 0) + (era.get(`delta:${target}:3`) || 0);
    if (moist >= 500) {
      era.print(`虽然那里已经充分湿润，但${target_name}的阴蒂似乎还很青涩，没能感受到多少快感。`);
    } else {
      era.print(`${target_name}的那里完全没有湿，这样还感受不到快感，得再想办法。`);
    }
  } else if (a < 1000) {
    era.print(`${target_name}承受着被舔的刺激、确实感觉到快感了。`);
  } else if (a < 3000) {
    // 一行合成：前缀 + 害羞段 + 快感态度三岔
    let line = `敏感的阴蒂被舔、${target_name}`;
    if (talent(35)) {
      line += '羞耻得面红耳赤、咬着下唇抑制自己发出声音。';
    }
    if (talent(70) || talent(33)) {
      line += '吐出热情的气息、任由快感支配身体。';
    } else if (talent(71) || talent(32)) {
      line += '好像为了否定快感一样不断地摇着头。';
    } else {
      line += '阴部滴出了爱液、发出了轻轻的呻吟。';
    }
    era.print(line);
  } else if (a < 6000) {
    era.print(
      `${target_name}的阴蒂被舌头照顾着。${target_name}发出了可爱的呻吟、身体扭动着，漏出了爱液。`,
    );
  } else if (a < 10000 && !era.get(`tequip:${target}:89`)) {
    era.print(
      `${target_name}发出了媚惑的呻吟。无意识地用手把${player_name}的头压向自己的那里。`,
    );
  } else if (talent(102)) {
    era.print(
      `${target_name}敏感的阴蒂被欺负着，身体也激烈地反应着，强烈的快感让高亢的呻吟戛然而止，小豆豆也悄无声息地膨胀了。`,
    );
  } else {
    era.print(
      `${target_name}因为阴蒂的刺激不断地发出激烈的呻吟、身体越来越苦闷了。`,
    );
  }
}

/** train_message_a_2：肛门爱抚。 */
async function train_message_a_2() {
  const target = era_flag.target;
  const target_name = chara_callname(target);
  if ((passout_state.get() || 0) > 1) {
    return; // 检查
  }
  const a = era.get(`delta:${target}:2`) || 0; // A = UP:2
  const talent = (i) => era.get(`talent:${target}:${i}`);
  const abl3 = era.get(`abl:${target}:3`) || 0;

  if (a < 300) {
    era.print(
      `${target_name}身体扭曲着发出了悲鸣。${abl3 <= 2 ? '最好再仔细地开发一下。' : '身体还没准备好。'}`,
    );
  } else if (a < 1000) {
    era.print(
      `${target_name}害怕得不停扭动身体。${abl3 <= 2 ? '看来需要再稍微开发。' : '为了获得快感、最好再调教一下身体。'}`,
    );
  } else if (a < 3000) {
    era.print(
      `${target_name}发出小声的娇喘、身子弹起来了。${talent(106) ? '好像还能加强肛门的感觉、' : ''}开始感觉到明确的快感了。`,
    );
  } else if (a < 6000) {
    era.print(`${target_name}的肛门、开始作为称职的性器了。`);
  } else if (a < 10000) {
    const line = `${talent(106) ? '欺负敏感的肛门、' : '刺激肛门、'}${target_name}发出了夸张的尖叫、`;
    era.print(
      `${line}${talent(70) || talent(33) ? '诉说着她的快乐。' : talent(71) || talent(32) ? '拼命地否定着快感。' : '苦闷若狂。'}`,
    );
  } else {
    era.print(
      `${target_name}被彻底开发的肛门、无法承受这样的玩弄。发出了癫狂又带有悲鸣的喘息。`,
    );
  }
}

/** train_message_a_3：自慰，不检查 TFLAG:899。 */
async function train_message_a_3() {
  const target = era_flag.target;
  const target_name = chara_callname(target);
  const talent = (i) => era.get(`talent:${target}:${i}`);
  const abl17 = era.get(`abl:${target}:17`) || 0;

  // A/B/C/D = UP:0/1/2/17，E = 四者合计
  const a = era.get(`delta:${target}:0`) || 0;
  const b = era.get(`delta:${target}:1`) || 0;
  const c = era.get(`delta:${target}:2`) || 0;
  const d = era.get(`delta:${target}:17`) || 0;
  const e = a + b + c + d;

  // 男人/扶她使用撸系文案
  const male_side = talent(122) || talent(121);
  const locals0 = male_side ? '撸' : '玩弄性器官';
  const locals1 = male_side
    ? '握着勃起变硬的阴茎'
    : '把沾满爱液的私处扒开给你看';

  // 状态描写逐段追加，合成一行
  let line = target_name;
  if (abl17 === 4) {
    line += '露出了沉醉于快感的表情、';
  }
  if (abl17 === 5) {
    line += `感觉到了完全暴露的快乐、带着淫荡的表情、自己${locals1}。`;
  }
  if (talent(35) && abl17 <= 3) {
    line += '羞耻得面红耳赤、';
    if (!talent(45) && !talent(310)) {
      line += '眼中含泪、';
    }
  }
  if (talent(99)) {
    line += '庞大的身体扭曲着、';
  }
  if (talent(100)) {
    line += '娇小的身体、';
  }
  if (!talent(100)) {
    const teq11 = era.get(`tequip:${target}:11`);
    const teq13 = era.get(`tequip:${target}:13`);
    if (teq11 || teq13) {
      line += '在自己的体内、';
    }
    if (teq11 && teq13) {
      line += '塞满了两种虫子的下流模样、';
    } else if (teq11) {
      line += '用手把蠕虫放进去、';
    } else if (teq13) {
      line += '拿着肛门虫塞入深处、';
    }
  }
  if (era.get(`tequip:${target}:53`)) {
    line += '对着摄像机';
  }
  era.print(`${line}继续手淫着。`);

  // E 的六档
  if (e < 300) {
    era.print('这样笨拙的手部动作，相比快感还是羞耻来得强烈。');
  } else if (e < 1000) {
    era.print('偶尔身体有轻轻的抖动，证明开始感觉到快感了，不过这才刚开始。');
  } else if (e < 3000) {
    era.print('明显在享受的表情、发出了炽热的呻吟。');
  } else if (e < 6000) {
    era.print(
      '不堪承受快感的冲击，忍不住发出了愉悦的呻吟，自慰的冲动淹没理智了。',
    );
  } else if (e < 10000) {
    era.print(
      `持续的忘我自慰、快感让身体不住跳动、身体弯曲成拱桥状、自己继续${locals0}。`,
    );
  } else {
    era.print(
      `被快感支配、露出了大脑一片空白的淫荡表情，带着迷乱的呻吟持续${locals0}着。放任不管的话、好像能一直这么下去。`,
    );
  }
}

/** train_message_a_5：胸爱抚。 */
async function train_message_a_5() {
  const target = era_flag.target;
  const player_name = chara_callname(era_flag.player);
  const target_name = chara_callname(target);
  const talent = (i) => era.get(`talent:${target}:${i}`);
  const teq = (idx) => (era.get(`tequip:${target}:${idx}`) || 0) !== 0;

  // 检查（兽奸中与失神档不写反应）
  if (teq(89) || (passout_state.get() || 0) > 1) {
    return;
  }
  // 爆乳的先行行
  if (talent(114) && !teq(55)) {
    era.print(
      `${player_name}的手、完全陷入到${target_name}惊心动魄的汹涌波涛中了…… `,
    );
  }

  const a = era.get(`delta:${target}:14`) || 0; // A = UP:14
  // 吸啜/揉（母乳体质且非搾乳器/吸盘）
  const locals0 = talent(130) && !teq(16) && !teq(90) ? '吸啜' : '揉';

  if (a < 300) {
    era.print(`${target_name}的胸部似乎还没有什么感觉。`);
  } else if (a < 1000) {
    era.print(`${target_name}看来正在觉醒被玩弄胸部的快感。`);
  } else if (a < 3000) {
    era.print(
      `${target_name}的胸部、被持续${locals0}着、乳头立起了，呼吸也变得炽热。`,
    );
  } else if (a < 6000 && is_resisting(target)) {
    era.print(
      `对${target_name}胸部的爱抚让她呼吸骤然发急，尽管嘴上仍绷着劲，胸口却诚实地发烫挺立起来。`,
    );
  } else if (a < 6000) {
    era.print(`对${target_name}胸部的爱抚、让她露出了享受被摆布的表情。`);
  } else if (a < 10000) {
    era.print(
      `${target_name}${talent(109) ? '小小的乳房、' : ''}感觉到了快感、对胸部的刺激、让她感受到了人间极乐。`,
    );
  } else {
    era.print(
      `对${target_name}的胸部、不断${locals0}、让她感到了无上的愉悦、身体不住跳动。`,
    );
    era.print(
      talent(110) || talent(114)
        ? '眼前这丰满硕大的双峰在不停地颤抖、跳动着，真是赏心悦目啊。'
        : '她表情放松、任由快感支配着身体。',
    );
  }
}

// —— get_adv_com 的本族升格规则（CASE 6/1/3/4/5/8） ——
// 注册函数签名为 async (rand) => number（#213）。

/** 前后两回合的调教者相同：均由主人或均由助手调教。 */
function same_player_as_last() {
  const t50 = era.get('tflag:50') || 0;
  return era_flag.assiplay ? t50 !== 0 : t50 === 0;
}

/** 复核升格目标的可用性：目标检查未注册时返回 0，不升格。 */
async function adv_target_able(n) {
  return com_able_family.call(n, { whenMissing: 0 });
}

// CASE 6：接吻 → 正常位・接吻（128）/ 站立背后位（133）
async function adv_rule_6() {
  const prev = era_flag.prevcom;
  const prev2 = era.get('tflag:59') || 0;
  if (same_player_as_last()) {
    // 前回合为正常位/正常位・胸爱抚/正常位SP → 正常位・接吻
    if ([20, 129, 130].includes(prev) && (await adv_target_able(128)) === 1) {
      return 128;
    }
    // G 点或子宫口指令的升格分支
    if (
      [20, 128, 129, 130].includes(prev2) &&
      [120, 121].includes(prev) &&
      (await adv_target_able(128)) === 1
    ) {
      return 128;
    }
  }
  if (same_player_as_last()) {
    // 前回合为背后位系 → 站立背后位
    if ([131, 132, 134].includes(prev) && (await adv_target_able(133)) === 1) {
      return 133;
    }
    if (
      [131, 132, 134].includes(prev2) &&
      [120, 121].includes(prev) &&
      (await adv_target_able(133)) === 1
    ) {
      return 133;
    }
  }
  return 6;
}

// CASE 1：舔阴 → 六九式（69）——非兽奸、非绳缚
//
// 同调教者条件的两个分支都必须排除兽奸，而不是只在主人分支排除。
// 若表达式中的 && 与 || 同优先级且左结合，
// 则 `(同调教者的两个分支) && TEQUIP:89 == 0` 是整个条件（#517）。
// JavaScript 的 && 优先，因此这里用 same_player_as_last() 明确分组，
// 再检查 PREVCOM、TEQUIP:44 与目标可用性。
async function adv_rule_1() {
  if (
    same_player_as_last() &&
    !era.get(`tequip:${era_flag.target}:89`) &&
    [31, 61, 69].includes(era_flag.prevcom) &&
    !era.get(`tequip:${era_flag.target}:44`) &&
    (await adv_target_able(69)) === 1
  ) {
    return 69;
  }
  return 1;
}

// CASE 3：自慰 → 口交时自慰（125）
async function adv_rule_3() {
  if (
    same_player_as_last() &&
    [31, 123, 124, 126, 127].includes(era_flag.prevcom) &&
    (await adv_target_able(125)) === 1
  ) {
    return 125;
  }
  return 3;
}

// CASE 4：口交 → 六九式（69）——非绳缚、非兽奸
async function adv_rule_4() {
  if (
    same_player_as_last() &&
    [31, 61, 69].includes(era_flag.prevcom) &&
    !era.get(`tequip:${era_flag.target}:44`) &&
    !era.get(`tequip:${era_flag.target}:89`) &&
    (await adv_target_able(69)) === 1
  ) {
    return 69;
  }
  return 4;
}

// CASE 5：胸爱抚 → 正常位・胸爱抚（129）/ 背后位・胸爱抚（131）
async function adv_rule_5() {
  const prev = era_flag.prevcom;
  const prev2 = era.get('tflag:59') || 0;
  if (same_player_as_last()) {
    if ([20, 128, 130].includes(prev) && (await adv_target_able(129)) === 1) {
      return 129;
    }
    if (
      [20, 128, 129, 130].includes(prev2) &&
      [120, 121].includes(prev) &&
      (await adv_target_able(129)) === 1
    ) {
      return 129;
    }
  }
  if (same_player_as_last()) {
    if (
      [21, 132, 133, 134].includes(prev) &&
      (await adv_target_able(131)) === 1
    ) {
      return 131;
    }
    if (
      [21, 131, 132, 133, 134].includes(prev2) &&
      [120, 121].includes(prev) &&
      (await adv_target_able(131)) === 1
    ) {
      return 131;
    }
  }
  return 5;
}

// CASE 8：插入手指 → 刺激Ｇ点（84），不探测目标可用性，直接升格。
// 缺失目标按「未定义即视为可执行」处理（#213）。
async function adv_rule_8() {
  if (
    era_flag.prevcom === 8 &&
    (era.get(`abl:${era_flag.player}:12`) || 0) >= 3
  ) {
    return 84;
  }
  if (era_flag.prevcom === 84) {
    return 84;
  }
  return 8;
}

// —— com_able_family 的 0–9 号可用性检查 ——

/** 着衣共用判定：CFLAG:40 服装位，以及 CFLAG:42 为 69/11 时的位 64。 */
function cloth_blocked(target, bits) {
  const worn = era.get(`cflag:${target}:40`) || 0;
  const special = era.get(`cflag:${target}:42`) || 0;
  const flag37 = era.get('flag:37') || 0;
  if ((worn & bits) !== 0 && flag37) {
    return true;
  }
  if (special === 69 && (worn & 64) !== 0 && flag37) {
    return true;
  }
  return special === 11 && (worn & 64) !== 0 && flag37;
}

/** 助手嫌弃污物的共用判定（顺从 3 以下 + 反感污臭 + 非不怕脏 → 不可） */
function assi_disgusted() {
  const assi = era_flag.assi;
  // ⚠ 2026-10-22 订正：原来读的是 `abl:${assi}:0`（阴蒂感觉），与注释和
  //   魔王原版 `@COM_ABLE9` 的 `ABL:ASSI:10`（顺从，本表 `yml/Abl.yml` 顺从 = 10）
  //   都不符 ⇒ 改成 10。
  return (
    (era.get(`abl:${assi}:10`) || 0) <= 3 &&
    era.get(`talent:${assi}:62`) &&
    !era.get(`talent:${assi}:64`)
  );
}

// 0 号可用性检查：爱抚系过滤与决斗中不可，其余可执行
com_able_family.register(0, async () => {
  if ((era.get('flag:25') || 0) & 1) {
    return deny('「爱抚系过滤」开着，这类指令被屏蔽了');
  }
  if (era.get(`tequip:${era_flag.target}:55`)) {
    return deny('决斗中不能做这个');
  }
  return 1;
});

// 1 号可用性检查：舔阴
com_able_family.register(1, async () => {
  const target = era_flag.target;
  if ((era.get('flag:25') || 0) & 1) {
    return deny('「爱抚系过滤」开着，这类指令被屏蔽了');
  }
  if (era.get(`talent:${target}:122`)) {
    return deny('对方是男人');
  }
  if (era.get(`tequip:${target}:90`)) {
    return deny('触手正在调教，腾不出手');
  }
  if (era.get(`tequip:${target}:55`)) {
    return deny('决斗中不能做这个');
  }
  // ⚠ 2026-10-18 补（AM 对照核对）：AM `COMABLE_000_029_愛撫.ERB:18-24` 的
  //   「**推倒中装着振动棒就不能舔阴**」——本作整块没有。
  //   号对照：AM `TEQUIP:推倒` → 本作 `tequip:158`（`com-pushdown.js:15-16/29`）；
  //          AM `TEQUIP:振動棒` → 本作 `tequip:11`（`com-pushdown.js:41`）；
  //          AM `TEQUIP:肛用振動棒` → 本作 `tequip:164`（`com-sm.js:2355`）。
  //   **未落**：AM `:21-24` 的 ELSE 支（`CHECK_下身衣装("休闲褲") &&
  //   !CHECK_CLO("Ｖ露出可")`）—— 本作无服装位粒度，且本门下方的
  //   `cloth_blocked(target, 17)` 已覆盖同一档（同 `:3749` 的既有记档）。
  if (
    era.get(`tequip:${target}:158`) &&
    (era.get(`tequip:${target}:11`) || era.get(`tequip:${target}:164`))
  ) {
    return deny('推倒时插着振动棒，做不了');
  }
  // 【2026-10-21 服装 Phase 1】原先 `cloth_blocked(target, 17)` 把「裙」也算进
  //   遮挡（位 8），比 AM 严一档：AM `CHECK_CLO("Ｖ露出可")` 对裙不做检查，
  //   裙能掀 ⇒ 穿裙+没内裤时 AM 可做。现改走统一判定 `can_reach`：
  //   裙放行（主体里掀），裤/连体/玩偶装/尿布/贞操带仍拒（理由逐条不同）。
  //   见 `cloth-query.js` 的裁决表与 `_port/decisions.json`「服装系统改造-2026-10-21」。
  const reach = can_reach(target, 'V');
  if (!reach.ok) {
    return deny(reach.reason);
  }
  // 性器污垢 + 反感污臭的助手
  const stain2 = era.get(`stain:${target}:2`) || 0;
  if ((stain2 & 4 || stain2 & 8 || stain2 & 32) && era_flag.assiplay) {
    if (assi_disgusted()) {
      return deny('助手嫌脏，不肯靠近');
    }
  }
  return 1;
});

// 2 号可用性检查：肛门爱抚。助手调教且润滑不足时，
// 需施虐狂，或顺从与百合气质均 ≥4 才放行。
com_able_family.register(2, async () => {
  const target = era_flag.target;
  if ((era.get('flag:25') || 0) & 1) {
    return deny('「爱抚系过滤」开着，这类指令被屏蔽了');
  }
  if (era.get(`tequip:${target}:55`)) {
    return deny('决斗中不能做这个');
  }
  if (era.get(`tequip:${target}:89`)) {
    return deny('正在被野兽侵犯，做不了');
  }
  // ⚠ 2026-10-18 补（AM 对照核对）：AM `COMABLE_000_029_愛撫.ERB:34` 的
  //   「**装着肛塞就不能做肛门爱抚**」——本作整块没有。
  //   号对照：AM `TEQUIP:肛塞` → 本作 `tequip:165`（`com-sm.js:2355`），
  //   与本文件 9 号门（`:3750` 的 `USE_A` 对外互斥）同源。
  //   **未落**：AM `:31` 的 `COND("指の使用", PLAYER) == 0 → 拒` 与 `:37` 的
  //   `!CHECK_CLO("Ａ露出可") → 拒` —— 前者判的是**调教者**的手，本作
  //   `restraint.js` 只建模**对象**的手（`limb_state().can_use_hands`，
  //   且 `tequip:0:47` 只读不写，见 `restraint.js:426-428`）⇒ 会写成永不触发的死门；
  //   后者本作无服装位（同 `:3749` 记档）。不猜、不落。
  if (era.get(`tequip:${target}:165`)) {
    return deny('后面塞着东西，做不了');
  }
  // 【2026-10-21 服装 Phase 1】后穴口径：裙不挡（可掀后摆），裤/连体/尿布/玩偶装仍拒；
  //   贞操带只锁前面 ⇒ Ａ 放行（与 AM `Ａ露出可` 同）。
  const reach_a = can_reach(target, 'A');
  if (!reach_a.ok) {
    return deny(reach_a.reason);
  }
  if (era_flag.assiplay === 0) {
    return 1; // 主人调教时自动成功
  }
  // 助手调教：润滑不足时需施虐狂，或顺从与百合气质均 ≥4
  if (Math.max(era.get(`palam:${target}:3`) || 0, era.get(`palam:${target}:21`) || 0) < PALAMLV[2]) {
    const assi = era_flag.assi;
    if (era.get(`talent:${assi}:83`)) {
      return 1;
    }
    if (
      (era.get(`abl:${assi}:10`) || 0) >= 4 &&
      (era.get(`abl:${assi}:22`) || 0) >= 4
    ) {
      return 1;
    }
    return deny('润滑不够，助手不肯配合');
  }
  return 1;
});

// 3 号可用性检查：自慰
com_able_family.register(3, async () => {
  const target = era_flag.target;
  const assi = era_flag.assi;
  if ((era.get('flag:25') || 0) & 1) {
    return deny('「爱抚系过滤」开着，这类指令被屏蔽了');
  }
  if (era.get(`tequip:${target}:55`)) {
    return deny('决斗中不能做这个');
  }
  if ((passout_state.get() || 0) > 0) {
    return deny('已经失神，做不了');
  }
  // 顺从/百合气质 3 以下的助手（小恶魔 OK）
  if (
    era_flag.assiplay &&
    ((era.get(`abl:${assi}:10`) || 0) <= 3 ||
      (era.get(`abl:${assi}:22`) || 0) <= 3) &&
    !era.get(`talent:${assi}:87`)
  ) {
    return deny('助手不肯配合，做不了');
  }
  if (era.get(`talent:${target}:150`)) {
    return deny('她从不自慰，做不了');
  }
  if (era.get(`tequip:${target}:44`)) {
    return deny('被绳子捆着，动不了');
  }
  if (era.get(`tequip:${target}:90`)) {
    return deny('触手正在调教，腾不出手');
  }
  if (era.get(`tequip:${target}:88`)) {
    return deny('正在使役中，做不了');
  }
  if (era.get(`tequip:${target}:89`)) {
    return deny('正在被野兽侵犯，做不了');
  }
  if (cloth_blocked(target, 17)) {
    return deny('衣服挡着，先脱掉');
  }
  return 1;
});

// 4 号可用性检查：口交（STAIN:2 的爱液位也参与判定）
com_able_family.register(4, async () => {
  const target = era_flag.target;
  if ((era.get('flag:25') || 0) & 1) {
    return deny('「爱抚系过滤」开着，这类指令被屏蔽了');
  }
  const stain2 = era.get(`stain:${target}:2`) || 0;
  const stain0 = era.get(`stain:${target}:0`) || 0;
  if (
    (stain2 & 1 || stain2 & 4 || stain2 & 8 || stain0 & 32) &&
    era_flag.assiplay
  ) {
    if (assi_disgusted()) {
      return deny('助手嫌脏，不肯靠近');
    }
  }
  if (era.get(`tequip:${target}:55`)) {
    return deny('决斗中不能做这个');
  }
  // 不以目标是否为男人/扶她限制可用性：
  // AM 只有「舐陰莖」一支（`COM_ABLE4:64-66` 的 PENIS 门），本作把它扩成
  // **双分支**（女性 = 舔，见 `train_message_b_4` 的 else 支），因此门保持放开；
  // 女性支的数值由 `com4` 自己补（2026-10-22：`液体追加/Ｖ液体追加` → 润滑）。
  if (era.get(`tequip:${target}:90`)) {
    return deny('触手正在调教，腾不出手');
  }
  if (era.get(`tequip:${target}:89`)) {
    return deny('正在被野兽侵犯，做不了');
  }
  if (era.get(`tequip:${target}:88`)) {
    return deny('正在使役中，做不了');
  }
  // FLAG:37 控制两个服装位，位 1 和位 16 都不能绕过此开关。
  // && 与 || 同优先级且左结合时，条件为「两位任一 && FLAG:37」；
  // JavaScript 的 && 优先，因此需显式括起两位的或条件。
  // 整体等价于 `(CFLAG:40 & 17) && FLAG:37`（#517）。
  const worn = era.get(`cflag:${target}:40`) || 0;
  if (((worn & 1) !== 0 || (worn & 16) !== 0) && era.get('flag:37')) {
    return deny('嘴被衣服挡着，先摘下来');
  }
  if (cloth_blocked(target, 0)) {
    return deny('特殊服装挡着，先脱掉'); // 特殊服装（位 17 的着衣判定不在此段）
  }
  return 1;
});

// 5 号可用性检查：胸爱抚
com_able_family.register(5, async () => {
  const target = era_flag.target;
  if ((era.get('flag:25') || 0) & 1) {
    return deny('「爱抚系过滤」开着，这类指令被屏蔽了');
  }
  if (era.get(`tequip:${target}:55`)) {
    return deny('决斗中不能做这个');
  }
  if (era.get(`talent:${target}:122`)) {
    return deny('对方是男人');
  }
  // 胸罩或上装（位 2|4）
  const worn = era.get(`cflag:${target}:40`) || 0;
  const special = era.get(`cflag:${target}:42`) || 0;
  if ((worn & 6) !== 0 && era.get('flag:37')) {
    return deny('衣服挡着胸口，先脱掉');
  }
  if (special === 11 && (worn & 64) !== 0 && era.get('flag:37')) {
    return deny('特殊服装挡着胸口，先脱掉');
  }
  return 1;
});

// 6 号可用性检查：接吻
com_able_family.register(6, async () => {
  const target = era_flag.target;
  if ((era.get('flag:25') || 0) & 1) {
    return deny('「爱抚系过滤」开着，这类指令被屏蔽了');
  }
  const stain0 = era.get(`stain:${target}:0`) || 0;
  if (
    (stain0 & 1 || stain0 & 4 || stain0 & 8 || stain0 & 32) &&
    era_flag.assiplay
  ) {
    if (assi_disgusted()) {
      return deny('助手嫌脏，不肯靠近');
    }
  }
  if (era.get(`tequip:${target}:55`)) {
    return deny('决斗中不能做这个');
  }
  if (era.get(`talent:${target}:151`)) {
    return deny('她绝不侍奉，做不了');
  }
  if (era.get(`tequip:${target}:45`)) {
    return deny('嘴上塞着东西，做不了');
  }
  if (era.get(`tequip:${target}:90`)) {
    return deny('触手正在调教，腾不出手');
  }
  return 1;
});

// 7 号可用性检查：自己扒开
com_able_family.register(7, async () => {
  const target = era_flag.target;
  if ((era.get('flag:25') || 0) & 1) {
    return deny('「爱抚系过滤」开着，这类指令被屏蔽了');
  }
  if (era.get(`tequip:${target}:55`)) {
    return deny('决斗中不能做这个');
  }
  if ((passout_state.get() || 0) > 0) {
    return deny('已经失神，做不了');
  }
  if (era.get(`talent:${target}:122`)) {
    return deny('对方是男人');
  }
  if (era.get(`tequip:${target}:89`)) {
    return deny('正在被野兽侵犯，做不了');
  }
  if ((era.get(`abl:${target}:10`) || 0) < 2) {
    return deny('顺从还不够，不肯自己来');
  }
  // 处女时需顺从 3+ 或露出癖 3+
  if (
    era.get(`talent:${target}:0`) &&
    (era.get(`abl:${target}:10`) || 0) < 3 &&
    (era.get(`abl:${target}:17`) || 0) < 3
  ) {
    return deny('还是处女，放不开');
  }
  if (era.get(`tequip:${target}:11`)) {
    return deny('振动棒还插着，腾不出手');
  }
  if (era.get(`tequip:${target}:44`)) {
    return deny('被绳子捆着，动不了');
  }
  if (era.get(`tequip:${target}:90`)) {
    return deny('触手正在调教，腾不出手');
  }
  if (era.get(`tequip:${target}:88`)) {
    return deny('正在使役中，做不了');
  }
  const reach7 = can_reach(target, 'V');
  if (!reach7.ok) {
    return deny(reach7.reason);
  }
  return 1;
});

// 8 号可用性检查：插入手指
com_able_family.register(8, async () => {
  const target = era_flag.target;
  const assi = era_flag.assi;
  if ((era.get('flag:25') || 0) & 1) {
    return deny('「爱抚系过滤」开着，这类指令被屏蔽了');
  }
  if (era.get(`tequip:${target}:55`)) {
    return deny('决斗中不能做这个');
  }
  if (era.get(`talent:${target}:122`)) {
    return deny('对方是男人');
  }
  // 润滑不足 + 顺从/百合 3 以下的助手（施虐狂 OK）
  if (
    (era.get(`palam:${target}:3`) || 0) < PALAMLV[2] &&
    era_flag.assiplay &&
    ((era.get(`abl:${assi}:10`) || 0) <= 3 ||
      (era.get(`abl:${assi}:22`) || 0) <= 3) &&
    !era.get(`talent:${assi}:83`)
  ) {
    return deny('润滑不够，助手不肯配合');
  }
  if (era.get(`tequip:${target}:90`)) {
    return deny('触手正在调教，腾不出手');
  }
  if (era.get(`tequip:${target}:89`)) {
    return deny('正在被野兽侵犯，做不了');
  }
  if (era.get(`tequip:${target}:88`)) {
    return deny('正在使役中，做不了');
  }
  // 【2026-10-21 服装 Phase 1】统一判定（裙放行、裤/连体/尿布/玩偶装/贞操带拒）。
  //   原先这里另有一段「贞操带（79）」独立检查，现由 `can_reach` 的贞操带分支
  //   接管（同判据、理由文案统一成「锁着贞操带，打不开」）——同源，不再两处各写。
  const reach8 = can_reach(target, 'V');
  if (!reach8.ok) {
    return deny(reach8.reason);
  }
  if (era.get(`talent:${target}:273`)) {
    return deny('贞操封印还在，碰不到');
  }
  return 1;
});

// 9 号可用性检查：舔肛 —— 【2026-10-22 口径③B】只留魔王原版的门
//
// 撤销的是**移植期加上去的**三道：AM `@COM_ABLE9` 的 `USE_A`（164/165）、
//   泛用的 `assi_disgusted()`、以及服装统一判定之外的额外口径；
//   魔王原版 `@COM_ABLE9`（`COMABLE.ERB:325-362`）里的那批**原样贴回**。
// 原版逐条：爱抚系数过滤 / 助手(顺从≤3 且 反感污臭 且 非不怕脏) / 决斗 / 触手 /
//   肛门虫 / 肛珠 / 灌肠 / 电极 / 服装（内裤·上着下·裤子 / 尿布 / 玩偶装）。
//   服装三项在本作由 `can_reach(target,'A')` 统一承担（同 2 号口径）。
com_able_family.register(9, async () => {
  const target = era_flag.target;
  if ((era.get('flag:25') || 0) & 1) {
    return deny('「爱抚系过滤」开着，这类指令被屏蔽了');
  }
  if (era_flag.assiplay && assi_disgusted()) {
    return deny('助手嫌脏，不肯靠近');
  }
  if (era.get(`tequip:${target}:55`)) {
    return deny('决斗中不能做这个');
  }
  if (era.get(`tequip:${target}:90`)) {
    return deny('触手正在调教，腾不出手');
  }
  if (era.get(`tequip:${target}:13`)) {
    return deny('里面放着肛门虫，做不了');
  }
  if (era.get(`tequip:${target}:19`)) {
    return deny('里面塞着肛珠，做不了');
  }
  if (era.get(`tequip:${target}:46`)) {
    return deny('刚灌过肠，做不了');
  }
  if (era.get(`tequip:${target}:49`)) {
    return deny('里面接着电极，做不了');
  }
  // 服装：内裤/上着下/裤子、尿布、玩偶装（原版三段，本作统一判定）
  const reach9 = can_reach(target, 'A');
  if (!reach9.ok) {
    return deny(reach9.reason);
  }
  return 1;
});

/**
 * COM169：自己扒开后穴（AM `COMF14_Ａくぱぁさせる` 的移植，2026-10-22 新增）。
 *
 * 与 7 号「自己扒开」是同一族的**孔位版**：自身把肛门扒开给调教者看/用。
 * 号取 **169**（本作 160–168 已用，169 为空号；AM 的 14 在本作是被 14 号
 * 「电动阴蒂夹」占用的，不能直接借号）。
 *
 * **源值**：AM `COMF14_Ａくぱぁさせる.ERB:40-63` 逐值
 *   不潔 500 / 露出 4000 / 屈従 1000 / 逸脱 1000；充足按露出癖分三段
 *   （0-5 → Lv×500；6-10 → 2500+(Lv−5)×200；11+ → 3500+(Lv−10)×100）；
 *   害羞 → 逸脱 ×2.00；不知羞恥 → 逸脱 ×0.50；Ａ性向 → 不潔 ×0.5、充足 ×2.00。
 *   本作 slot 对位：不潔=8 / 露出=12 / 屈従+逸脱=13 / 充足=5（同源文件既有口径）。
 * **体力/气力**：AM `SOURCE.ERB:375-377`（`CASE TNUM("扒開阴道"), TNUM("扒開菊穴")`
 *   → `DOWNBASE_HP += 30`）；本作 7 号用的是 10/50，同族取同值（10/50）。
 * **执行值门**：AM `@COM_ORDER_COM14`（`COMF14:635`）原阈值 **40**；本作按操作者
 *   2026-10-22 口径④**统一改成 30**，与 7 号「自己扒开」同门槛；
 *   计项与 7 号共用同一套 `com_order(0,0)` + 各素质加成（召唤 com_order 的实际项）。
 *
 * @returns {Promise<number>} 1 = 执行；0 = 取消（执行值不足）
 */
async function com169() {
  const target = era_flag.target;
  era.print(`${tequip(53) ? '公开' : ''}自己扒开后穴`);

  const abl = (i) => Math.floor(era.get(`abl:${target}:${i}`) || 0);
  const talent = (i) => era.get(`talent:${target}:${i}`);
  let a = 0;
  let s = 0;
  const { a: order_a, s: order_s, parts } = await com_order(0, 0);
  a = order_a;
  s = order_s;
  const add_term = (label, val, is_level = false) => {
    if (!val) return;
    if (s) parts.push(' + ');
    a += val;
    parts.push(`${label}(${val})`);
    s = 1;
    void is_level;
  };
  const sub_term = (label, val) => {
    parts.push(` - ${label}(${val})`);
    a -= val;
    s = 1;
  };

  // 与 7 号同构的执行值项（孔位换肛门：ABL:3 肛门感觉 / EXP:1 肛门经验 / Ａ潤 palam:21）
  if (abl(11)) add_term(`${name_of('ablname', 11)}LV${abl(11)}`, abl(11) * 3);
  if (abl(3)) add_term(`${name_of('ablname', 3)}LV${abl(3)}`, abl(3) * 2);
  if (abl(16)) add_term(`${name_of('ablname', 16)}LV${abl(16)}`, abl(16) * 4);
  if (abl(17)) add_term(`${name_of('ablname', 17)}LV${abl(17)}`, abl(17) * 3);
  if (Math.max(era.get(`palam:${target}:3`) || 0, era.get(`palam:${target}:21`) || 0) < PALAMLV[3]) sub_term('润滑不足', 5);
  if (talent(35)) sub_term(name_of('talentname', 35), 2);
  if (talent(36)) add_term(name_of('talentname', 36), 2);
  if (talent(70)) add_term(name_of('talentname', 70), 5);
  if (talent(71)) sub_term(name_of('talentname', 71), 5);
  if (talent(89)) add_term(name_of('talentname', 89), 10);
  // 前部处女状态不参与此指令；后部经验不足的原有扣分仍独立保留。
  if ((era.get(`exp:${target}:1`) || 0) < EXPLV[2]) sub_term('肛门经验不足', 5);
  if (tequip(21)) add_term(name_of('itemname', 26), 6);

  // 【2026-10-22 口径④】阈值定为 **30**（原按 AM `@COM_ORDER_COM14` 取 40）。
  //   ⚠ 【2026-10-25 拍板】当年注释写的「与 7 号取齐」**不再成立**：7 自己扒开是
  //     魔王原作指令、维持原作者写的 22（见 com7 判定段注释）；本条是本作后加的
  //     169，按操作者口径 30。两条有差异是拍板接受的，别改回「取齐」。
  let v = 30;
  if (tequip(53)) v += 10; // 公开 +10（同 7 号）
  parts.push(` = ${a}`);
  parts.push(a < v ? ' < ' : a === v ? ' = ' : ' > ');
  parts.push(`实行值${v}`);
  // 【0.5.0 需求 4 补丁 2026-10-25】静默探测（见 exec-gate.js）
  if (exec_gate.is_probing()) exec_gate.verdict(a, v, parts);
  era.print(parts.join(''));
  await era.waitAnyKey();
  if (a < v) return 0;

  await train_message_b();
  source169(target);
  // 【2026-10-22 操作者口径】「调教自慰经验」**固定 +2**（与 3 自慰、7 自己扒开同口径）。
  //   169 原先**一点都没给**（AM `COMF14` 本来也不给），按操作者要求补上。
  chara(target).dungeon.调教自慰经验 += 2;
  era.print('调教自慰经验+2');
  return 1;
}

/** COM169 的源值（AM `COMF14:40-63` 逐值） */
function source169(cid) {
  const { set } = make_src_helpers(cid);
  const abl17 = Math.floor(era.get(`abl:${cid}:17`) || 0);
  lose(cid, 0, 10);
  lose(cid, 1, 50);
  set(8, 500); // 不潔
  set(12, 4000); // 露出
  set(13, 1000 + 1000); // 屈従 1000 + 逸脱 1000
  // 充足：露出癖三段
  const fulfil =
    abl17 <= 5
      ? abl17 * 500
      : abl17 <= 10
        ? 2500 + (abl17 - 5) * 200
        : 3500 + (abl17 - 10) * 100;
  set(5, fulfil);
  if (era.get(`talent:${cid}:35`)) {
    set(13, Math.floor((era.get(`source:${cid}:13`) || 0) * 2.0)); // 害羞 ×2
  }
  if (era.get(`talent:${cid}:36`)) {
    set(13, Math.floor((era.get(`source:${cid}:13`) || 0) * 0.5)); // 不知羞恥 ×0.5
  }
  if (era.get(`talent:${cid}:235`)) {
    // Ａ性向：不潔 ×0.5、充足 ×2.00
    set(8, Math.floor((era.get(`source:${cid}:8`) || 0) * 0.5));
    set(5, Math.floor((era.get(`source:${cid}:5`) || 0) * 2.0));
  }
  expose(cid, 'A'); // 服装 Phase 1：褪下后穴（同 2 号口径）
}

/** COM169 的地文（AM `@TRAIN_MESSAGE_COM14` 主干语义） */
async function message_b169() {
  const target = era_flag.target;
  const target_name = chara_callname(target);
  const teq = (idx) => (era.get(`tequip:${target}:${idx}`) || 0) !== 0;
  if (teq(53)) {
    era.print(`${target_name}被人看着，还是把后穴自己扒了开来……`);
  } else {
    era.print(`${target_name}红着脸，把后穴自己扒了开来……`);
  }
}

com_able_family.register(169, async () => {
  const target = era_flag.target;
  if ((era.get('flag:25') || 0) & 1) {
    return deny('「爱抚系过滤」开着，这类指令被屏蔽了');
  }
  if ((era.get('flag:25') || 0) & 8) {
    return deny('肛门类玩法已被关掉');
  }
  if (era.get(`tequip:${target}:55`)) {
    return deny('决斗中不能做这个');
  }
  if ((passout_state.get() || 0) > 0) {
    return deny('已经失神，做不了');
  }
  if (era.get(`tequip:${target}:89`)) {
    return deny('正在被野兽侵犯，做不了');
  }
  // 【2026-10-22 操作者口径】**门对标 7 号「自己扒开」**
  //   7 号在魔王原版 `@COM_ABLE7`（`COMABLE.ERB:254-256`）里有
  //   `SIF ABL:10 < 2 → RETURN 0`，菜单上是**置灰**并提示「顺从还不够」；
  //   169 是它的孔位版（自己扒后穴），原先漏了这条 ⇒ 顺从 0 也能直接从菜单点，
  //   与 7 号行为不一致。此处照搬同一条、同一句提示。
  if ((era.get(`abl:${target}:10`) || 0) < 2) {
    return deny('顺从还不够，不肯自己来');
  }
  // 【2026-10-22 口径①B】另两条物理门也照 7 号搬（处女档不搬 —— 那条是管秘貝的）
  if (era.get(`tequip:${target}:11`)) {
    return deny('振动棒还插着，腾不出手');
  }
  if (era.get(`tequip:${target}:44`)) {
    return deny('被绳子捆着，动不了');
  }
  if (era.get(`tequip:${target}:90`)) {
    return deny('触手正在调教，腾不出手');
  }
  if (era.get(`tequip:${target}:88`)) {
    return deny('正在使役中，做不了');
  }
  const reach = can_reach(target, 'A');
  if (!reach.ok) {
    return deny(reach.reason);
  }
  return 1;
});

com_family.register(169, com169);
train_message_b_family.register(169, message_b169);

// —— 注册（COM 族 / TRAIN_MESSAGE 分支族 / 升格规则族） ——

for (const [id, fn] of [
  [0, com0],
  [1, com1],
  [2, com2],
  [3, com3],
  [4, com4],
  [5, com5],
  [6, com6],
  [7, com7],
  [8, com8],
  [9, com9],
]) {
  com_family.register(id, fn);
}

for (const [id, fn] of [
  [0, train_message_b_0],
  [1, train_message_b_1],
  [2, train_message_b_2],
  [3, train_message_b_3],
  [4, train_message_b_4],
  [5, train_message_b_5],
  [6, train_message_b_6],
  [7, train_message_b_7],
  [8, train_message_b_8],
  [9, train_message_b_9],
]) {
  train_message_b_family.register(id, fn);
}

// 4/6/7/8/9 没有 A 文反应，注册空 handler，
// 将其与尚未实现的分支区分开，
// 避免分发器为这些号输出占位行。
for (const [id, fn] of [
  [0, train_message_a_0],
  [1, train_message_a_1],
  [2, train_message_a_2],
  [3, train_message_a_3],
  [5, train_message_a_5],
]) {
  train_message_a_family.register(id, fn);
}
for (const id of [4, 6, 7, 8, 9, 169]) {
  train_message_a_family.register(id, async () => 0);
}

// 升格规则（挂可直选空间；0/2/7/9 无 CASE——原样返回由 get_adv_com 的
// whenMissing 承担，不注册）
for (const [id, fn] of [
  [1, adv_rule_1],
  [3, adv_rule_3],
  [4, adv_rule_4],
  [5, adv_rule_5],
  [6, adv_rule_6],
  [8, adv_rule_8],
]) {
  adv_com_family.register(id, fn);
}

// 【0.5.0 需求 4 补丁 2026-10-25】本族带**函数体内实行值判定段**的四条：
//   3 自慰 / 6 接吻（含自动成功分支）/ 7 自己扒开 / 169 自己扒开后穴。
//   登记后菜单扫描会静默跑一遍判定段，未达线的不再出现在菜单里。
for (const id of [3, 6, 7, 169]) {
  exec_gate.register(id);
}

// 【2026-10-19 拍板 1A】`source7` 供「要叠一份 7 号账」的指令复用
//   （本作 147 ← AM 151 的 `SOURCE_COM13,50`；本作 1 ← AM 1 的 `SOURCE_COM13,30`）。
//   本模块原先**没有导出**（只靠副作用注册），这里只加这一个函数，不影响既有注册。
// 【2026-10-19 拍板 1A】`source7` 供「要叠一份 7 号账」的指令复用
//   （本作 147 ← AM 151 的 `SOURCE_COM13,50`；本作 1 ← AM 1 的 `SOURCE_COM13,30`）。
//   本模块原先**没有导出**（只靠副作用注册），这里只加这一个函数，不影响既有注册。
//   ⚠ **由 `com-urethra` 在 147 分支里延迟取用**（`event-bus-lite train:source7`），
//     本模块**不反向 require** —— 反向 require 会让只桩白名单模块的
//     `com0-probe.cjs` 连带加载 com-urethra 而崩（2026-10-19 实测）。
try {
  const { register_handler: _reg_caress_bus } = require('#/system/event-bus-lite');
  _reg_caress_bus('train:source7', (...args) =>
    (module.exports.source7 || source7)(...args),
  );
} catch (_) {
  /* 独立单模块探针未桩 event-bus-lite 时安全跳过 */
}

module.exports = { source7, was_com8_shallow_virgin };
