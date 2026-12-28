/**
 * @file 指令结算事件 SOURCE_CHECK 的处理器（issue #45：爱抚可达路径；
 * issue #461：自动调教入口 SOURCE_CHECK_AUTO）。
 *
 * 与引擎的职责划分（app.asar 的 nextTurnInTrain 实证，#44）：
 *   - UP/DOWN 的 ere 等价物是 delta 表（清零归引擎回合结算）。本模块把 UP
 *     累加进 delta；PALAM_UP_CHECK 展示后**当场把 delta 结算进 palam 并清零
 *     （PALAM += UP / PALAM -= DOWN 由本模块承载）**，引擎的
 *     nextTurnInTrain 随后加 0、成为无操作——避免双重累加；
 *   - LOSEBASE 的 ere 等价物是 deltabase 的负值（com0 写 -5/-50）。本模块
 *     在 BASE 扣减处当场结算 deltabase → base（钳 0..maxbase，
 *     引擎语义）并清零，同理避免双重扣减；
 *   - NOWEX 的 ex 合并留给引擎（EX_CHECK 只写 nowex，不手动加 ex——引擎
 *     nextTurnInTrain 的 nowex→ex 成为唯一一次合并，数值等价于旧引擎的
 *     EX += …）。
 *
 * 可达性判断（哪些分支整支未实现，依据写在 issue #45）：
 *   - 避孕套判定（TEQUIP:35/36）已随 #461 落真身；装备持续效果组
 *     的各装备位是否已有真身由 equip_com_family
 *     按位判定；
 *   - SOURCE_LESBIAN/GAY_SEX_CHECK（SUB2）：判据是 `source_sex_check()`
 *     （本文件 :163-169）两边的性别 —— `!tal(122) && !ptal(122)` → 百合支、
 *     `tal(122) && ptal(122)` → 同性支。
 *     ⚠ **2026-10-18 订正**：此处原写「预设角色清一色女性 + 主人是男人（Chara0）⇒ 两分支
 *     当前不可达」，**是错的** —— **主人（MASTER, cid 0）的性别由玩家开局选**
 *     （`event/first-setting.js:35-68`「魔王性别」四选，**女性与扶她两档都写
 *     `chara(0).chara.男人 = 0`**，且扶她是推荐档）⇒ 选这两档时 `ptal(122) = 0`，
 *     **百合支正常可达**。同性支需目标为男性，而 `chara-make.js` 可设
 *     `talent:121/122`（见本文件 :26-27 的同类订正）⇒ 也可达。
 *     ⇒ 两分支都**不是**死支；原结论是把 `Chara0.yml` 的预设值当成了游戏常量。
 *   - INCEST 的 CFLAG:21–25 解码、普通无亲族早退与 SUB1 的源乘算已实现；
 *   - target_ejac_check／target_wormbaby_check
 *     （蠕虫出产检查）已随 #462 实现：原登记「TALENT:121/190/191 无预
 *     设，不可达」只查了 45 个固定预设，漏查动态创建角色/婚姻日程——
 *     chara-make.js 可设 TALENT:121/122，marriage-day.js 可设
 *     （母乳检查）
 *     已随 #462 实现：原登记「TALENT:130 无预设，不可达」同样只查了固定
 *     预设——com-caress.js 的 event_junyu（#219 J9 授乳指令）
 *     与 marriage-day.js（婚姻日程批量赋质）均是真实写入点；
 *   - SEIIN_START 与失神组（PASSOUT_CHECK/TEXT/OUTDOOR）已随 #216（J6）
 *     落真身（system/train/seiin.js 与 passout.js）；pissing_ecst_check
 *     （漏尿绝顶/灵魂错位减益）已随
 *     #462 实现：前者门槛 TEQUIP:22（com-special.js 的 COM52 指令置 1，
 *     com-hardcore.js 只是清零点）/TALENT:57（event-nextday.js）均有现成
 *     写入点；后者登记记错了变量，实际读 EX_TALENT:0，无任何检查、
 *     恒定执行；
 *   - exp_got_check 已随 #462 实现：原登记「生效分支门槛
 *     在爱抚写入面下全为 0」已过期——com-caress.js/com-hardcore.js 均已
 *     写 TFLAG:100；sokuochi_check 已随 #462 实现：原登记
 *     「TALENT:73 无预设，不可达」不准确——turnend-settle.js:222（容易陷落
 *     戒指结算）是真实写入点，只查 45 个固定预设漏查了该处；
 *   - 膣内射精チェック已随 #221 J11 实现：目标侧避孕套、
 *     主人/助手/兽奸/死斗场/触手与逆侵犯的计数链按原 if/else-if 顺序结算；
 *   - KOJO_MESSAGE_PALAMCNG / MARKCNG（FLAG:7 > 0 才达）：分发层
 *     已随 #232 实现；K1 真身注册，其余性格 = TRYCALL 落空（静默）；
 *     指令口上 KOJO_MESSAGE_COM已随 #46 接真身。
 * 其余无条件代码（含全部 SOURCE_CHECK_UP_*、UP_TALENT 两函数、PLAYER/
 * MASTER_SKILL、EX_CHECK、MARK_GOT、MASTER_FLAG 的好感度累积）都在爱抚
 * 的执行路径上，每条指令都会跑到。
 */

const era = require('#/era-electron');
const passout_state = require('#/system/train/passout-state');
const { settle_ejaculation_gauge } = require('#/system/train/calc-ejaculation');
const { on } = require('#/system/event/registry');
const era_flag = require('#/era-utils/era-flag');
const { NBSP } = require('#/utils/display-width'); // #577：对齐补位 NBSP 化
const { PALAMLV, palam_level, down_palam_lv, up_palam_lv } = require('#/era-utils/palam-level');
// 【⑦ N8-008】AM `TRACHECK.ERB:87-157` 的拘束族 SOURCE 六轴乘率
const { apply_restraint_source_rates } = require('#/system/train/restraint');
const { EXPLV } = require('#/era-utils/exp-level');
const { train_message_a } = require('#/system/train/train-message');
const {
  passout_check,
  passout_text,
  passout_palam_check,
  passout_palam_up,
  passout_outdoor,
} = require('#/system/train/passout');
const { seiin_start } = require('#/system/train/seiin');
const { soiling_cloth_no1 } = require('#/system/train/cloth');
const {
  TFLAG_INCONT_GRADE,
  TFLAG_INCONT_REASON,
  TFLAG_BLADDER_WARN_STEP,
  eval_incontinence,
  urine_drop_after_leak,
} = require('#/system/train/urine-state');
const {
  EQUIP_COM_CHAIN,
  equip_com_family,
} = require('#/system/train/com-family');
const {
  kojo_message_com,
  kojo_message_palamcng,
  kojo_message_markcng,
} = require('#/kojo/kojo-system');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const { incest } = require('#/system/train/incest');
// 【#802】文本着色：口上块 / 数值行
const { COLORS, with_style } = require('#/utils/text-style');
const {
  yokubo_up_check,
  jujun_up_check,
} = require('#/system/train/ability-check');
const { log_caught_error } = require('#/utils/safe-catch');
/** MASTER（旧引擎内建量）：魔王主角，恒为角色 0（CONTEXT.md） */
const MASTER = 0;

// —— 结算上下文：目标 / 调教者的变量读写助手 ——

let cid; // TARGET
let player; // PLAYER

const src = (i) => era.get(`source:${cid}:${i}`) || 0;
const set_src = (i, v) => era.set(`source:${cid}:${i}`, v);
const abl = (i) => Math.floor(era.get(`abl:${cid}:${i}`) || 0);
const pabl = (i) => Math.floor(era.get(`abl:${player}:${i}`) || 0);
const tal = (i) => era.get(`talent:${cid}:${i}`);
const ptal = (i) => era.get(`talent:${player}:${i}`);
const palam = (i) => era.get(`palam:${cid}:${i}`) || 0;
const up = (i) => era.get(`delta:${cid}:${i}`) || 0;
const add_up = (i, v) => era.add(`delta:${cid}:${i}`, v);
const set_up = (i, v) => era.set(`delta:${cid}:${i}`, v);
const tflag = (i) => era.get(`tflag:${i}`) || 0;

/**
 * 【⑦ N3-010】AM `CUP:快Ｃ/快Ｖ/快Ａ/快Ｂ/快Ｍ/快尿` 六个快感轴 → 本作的**五个**。
 * 阴核 0 / 私处 1 / 肛门 2 / 乳房 14 / 尿道 16（同一组号见本文件 `:2023` 的「快感合计」）。
 * ⚠ AM 的第六轴「快Ｍ（乳头快感）」在本作没有独立轴（乳房 14 覆盖）⇒ 并入乳房，不单列。
 */
const PLEASURE_AXES = [0, 1, 2, 14, 16, 17];

/**
 * ABL：**受虐属性** —— 本作号是 **21「抖M气质」**。
 * ⚠ 两边号**错开一位**：AM 是 `20 受虐属性 / 21 施虐属性`，
 *   本作是 `20 抖S气质 / 21 抖M气质`（与 `system/train/com-urethra.js` 的 A_MASOCHISM 同源）。
 */
const A_MASOCHISM = 21;

/**
 * PALAM 轴号（以 `yml/Palam.yml` 全量为准 —— 名在 `id:` 行**之前**，
 * 曾因 grep 的上下文配对错位而误记过，这里逐条抄死）：
 * 0 阴核 / 1 私处 / 2 肛门 / 3 润滑 / 4 恭顺 / 5 欲情 / 6 屈服 / 7 习得 /
 * 8 耻情 / **9 苦痛** / 10 恐怖 / 11 反感 / 12 不快 / 13 抑郁 / 14 乳房 / 15 局部 / 16 尿道。
 */
const P_LUST = 5; // PALAM:欲情
const P_PAIN = 9; // PALAM:苦痛（= AM 的 `CUP:苦痛` 累积量）

// —— 上面这组本地闭包（mini-facade）的留存说明（#90），别当漏网 ——

// 这张票（#90）只把**跨域写**改走门面（chara(cid).<域>.<字段> / game.<域>.
// <字段>）；这组闭包承载其余约 900 次调用，活着的理由：
//   1. 读侧全部留此——跨域读放行是 #70/#72 的实测决议（跨域读 42,741 次、
//      高度分散，强制具名 = 约 4.3 万处样板被口上转译器再复制一万次）；
//   2. 写侧闭包（set_src/add_up/set_up/add_lose/set_lose）吃**变量下标**
//      （`src(0)` 到 `set_up(k, …)` 的 k 是循环变量），具名属性写法在结构
//      上无法承载；它们对 domain-check 是「动态下标」盲区，不是漏判。
// 何时该死：source-check 拆域票（把 SOURCE_CHECK 从 event 域拆进 train
// 域）或读侧全量迁移票。届时 97.7% 的字面量调用改具名访问器；残留的 4 个
// 循环点（[91,92] 素质组、[4,5,6,8,10,11,12,13] 感情减半、ORDER 结算序、
// count 0-4 射精系）是字面量列表与真计数器，展开与否届时裁——这张票不碰
// （工单的统计：小尾巴，不是主命题）。

/** TIMES X, m：整数乘小数后截断（TIMES 语义） */
const times = (v, m) => Math.floor(v * m);
/** 整数除法（正数域 = 向下取整） */
const idiv = (a, b) => Math.floor(a / b);

/** LOSEBASE 的正数域读写（deltabase 存负值，见文件头） */
const lose = (k) => -1 * (era.get(`deltabase:${cid}:${k}`) || 0);
const add_lose = (k, v) => era.add(`deltabase:${cid}:${k}`, -v);
const set_lose = (k, v) => era.set(`deltabase:${cid}:${k}`, -v);

// clitoris_name（文本校正的字符串函数）：男人叫阴茎
const clitoris_name = () => (tal(122) ? '阴茎' : '阴核');

// —— 调教者侧的源修正 ——

// source_sex_check：同性分支
function source_sex_check() {
  if (!tal(122) && !ptal(122)) {
    source_lesbian_sex_check();
  } else if (tal(122) && ptal(122)) {
    source_gay_sex_check();
  }
}

// source_lesbian_sex_check：女性同士——TARGET 的百合气质
// （ABL:22）、百合中毒（ABL:33）与调教者的同名两项共四段乘算级联，末尾
// 调教者克制（TALENT:PLAYER:20）令疼痛/达成感减半。ABL:PLAYER:33 的档位
// 从 ==1 起算，ELSE 同时保底处理 0 与 ≥5（与其余三段「0 为最低档、ELSE 只
// 保底处理 ≥5」的写法不对称，照写不改）。
function source_lesbian_sex_check() {
  if (abl(22) === 0) {
    set_src(8, times(src(8), 0.8));
    set_src(14, times(src(14), 0.8));
    set_src(13, times(src(13), 0.9));
  } else if (abl(22) === 1) {
    set_src(7, src(7) + 100);
    set_src(8, times(src(8), 0.6));
    set_src(14, times(src(14), 0.6));
    set_src(13, times(src(13), 0.75));
    set_src(0, times(src(0), 1.1));
    set_src(1, times(src(1), 1.1));
    set_src(2, times(src(2), 1.1));
    set_src(5, times(src(5), 1.1));
    set_src(17, times(src(17), 1.1));
  } else if (abl(22) === 2) {
    set_src(7, src(7) + 200);
    set_src(8, times(src(8), 0.4));
    set_src(14, times(src(14), 0.4));
    set_src(13, times(src(13), 0.6));
    set_src(0, times(src(0), 1.2));
    set_src(1, times(src(1), 1.2));
    set_src(2, times(src(2), 1.2));
    set_src(5, times(src(5), 1.2));
    set_src(17, times(src(17), 1.2));
  } else if (abl(22) === 3) {
    set_src(7, src(7) + 350);
    set_src(8, times(src(8), 0.25));
    set_src(14, times(src(14), 0.25));
    set_src(13, times(src(13), 0.45));
    set_src(0, times(src(0), 1.3));
    set_src(1, times(src(1), 1.3));
    set_src(2, times(src(2), 1.3));
    set_src(5, times(src(5), 1.3));
    set_src(17, times(src(17), 1.3));
  } else if (abl(22) === 4) {
    set_src(7, src(7) + 500);
    set_src(8, times(src(8), 0.15));
    set_src(14, times(src(14), 0.15));
    set_src(13, times(src(13), 0.3));
    set_src(0, times(src(0), 1.4));
    set_src(1, times(src(1), 1.4));
    set_src(2, times(src(2), 1.4));
    set_src(5, times(src(5), 1.4));
    set_src(17, times(src(17), 1.4));
  } else {
    set_src(7, src(7) + 750);
    set_src(8, times(src(8), 0.1));
    set_src(14, times(src(14), 0.1));
    set_src(13, times(src(13), 0.15));
    set_src(0, times(src(0), 1.6));
    set_src(1, times(src(1), 1.6));
    set_src(2, times(src(2), 1.6));
    set_src(5, times(src(5), 1.6));
    set_src(17, times(src(17), 1.6));
  }

  if (abl(33) === 0) {
    set_src(8, times(src(8), 0.8));
    set_src(14, times(src(14), 0.8));
    set_src(0, times(src(0), 1.0));
    set_src(1, times(src(1), 1.0));
    set_src(2, times(src(2), 1.0));
    set_src(5, times(src(5), 1.0));
    set_src(17, times(src(17), 1.0));
  } else if (abl(33) === 1) {
    set_src(8, times(src(8), 0.6));
    set_src(14, times(src(14), 0.6));
    set_src(0, times(src(0), 1.2));
    set_src(1, times(src(1), 1.2));
    set_src(2, times(src(2), 1.2));
    set_src(5, times(src(5), 1.2));
    set_src(17, times(src(17), 1.2));
  } else if (abl(33) === 2) {
    set_src(8, times(src(8), 0.4));
    set_src(14, times(src(14), 0.4));
    set_src(0, times(src(0), 1.4));
    set_src(1, times(src(1), 1.4));
    set_src(2, times(src(2), 1.4));
    set_src(5, times(src(5), 1.4));
    set_src(17, times(src(17), 1.4));
  } else if (abl(33) === 3) {
    set_src(8, times(src(8), 0.3));
    set_src(14, times(src(14), 0.3));
    set_src(0, times(src(0), 1.6));
    set_src(1, times(src(1), 1.6));
    set_src(2, times(src(2), 1.6));
    set_src(5, times(src(5), 1.6));
    set_src(17, times(src(17), 1.6));
  } else if (abl(33) === 4) {
    set_src(8, times(src(8), 0.2));
    set_src(14, times(src(14), 0.2));
    set_src(0, times(src(0), 1.8));
    set_src(1, times(src(1), 1.8));
    set_src(2, times(src(2), 1.8));
    set_src(5, times(src(5), 1.8));
    set_src(17, times(src(17), 1.8));
  } else {
    set_src(8, times(src(8), 0.1));
    set_src(14, times(src(14), 0.1));
    set_src(0, times(src(0), 2.0));
    set_src(1, times(src(1), 2.0));
    set_src(2, times(src(2), 2.0));
    set_src(5, times(src(5), 2.0));
    set_src(17, times(src(17), 2.0));
  }

  if (pabl(22) === 0) {
    set_src(0, times(src(0), 0.4));
    set_src(1, times(src(1), 0.4));
    set_src(2, times(src(2), 0.4));
    set_src(3, times(src(3), 0.2));
    set_src(4, times(src(4), 0.3));
    set_src(5, times(src(5), 0.3));
    set_src(17, times(src(17), 0.4));
  } else if (pabl(22) === 1) {
    set_src(0, times(src(0), 0.7));
    set_src(1, times(src(1), 0.7));
    set_src(2, times(src(2), 0.7));
    set_src(3, times(src(3), 0.6));
    set_src(4, times(src(4), 0.7));
    set_src(5, times(src(5), 0.7));
    set_src(17, times(src(17), 0.7));
  } else if (pabl(22) === 2) {
    set_src(0, times(src(0), 1.0));
    set_src(1, times(src(1), 1.0));
    set_src(2, times(src(2), 1.0));
    set_src(3, times(src(3), 1.0));
    set_src(4, times(src(4), 1.0));
    set_src(5, times(src(5), 1.0));
    set_src(17, times(src(17), 1.0));
  } else if (pabl(22) === 3) {
    set_src(0, times(src(0), 1.1));
    set_src(1, times(src(1), 1.1));
    set_src(2, times(src(2), 1.1));
    set_src(3, times(src(3), 1.4));
    set_src(4, times(src(4), 1.3));
    set_src(5, times(src(5), 1.3));
    set_src(17, times(src(17), 1.1));
  } else if (pabl(22) === 4) {
    set_src(0, times(src(0), 1.2));
    set_src(1, times(src(1), 1.2));
    set_src(2, times(src(2), 1.2));
    set_src(3, times(src(3), 1.8));
    set_src(4, times(src(4), 1.6));
    set_src(5, times(src(5), 1.6));
    set_src(17, times(src(17), 1.2));
  } else {
    set_src(0, times(src(0), 1.3));
    set_src(1, times(src(1), 1.3));
    set_src(2, times(src(2), 1.3));
    set_src(3, times(src(3), 2.5));
    set_src(4, times(src(4), 2.0));
    set_src(5, times(src(5), 2.0));
    set_src(17, times(src(17), 1.3));
  }

  if (pabl(33) === 1) {
    set_src(0, times(src(0), 1.1));
    set_src(1, times(src(1), 1.1));
    set_src(2, times(src(2), 1.1));
    set_src(3, times(src(3), 1.5));
    set_src(4, times(src(4), 1.5));
    set_src(5, times(src(5), 1.5));
    set_src(17, times(src(17), 1.1));
  } else if (pabl(33) === 2) {
    set_src(0, times(src(0), 1.2));
    set_src(1, times(src(1), 1.2));
    set_src(2, times(src(2), 1.2));
    set_src(3, times(src(3), 2.0));
    set_src(4, times(src(4), 2.0));
    set_src(5, times(src(5), 2.0));
    set_src(17, times(src(17), 1.2));
  } else if (pabl(33) === 3) {
    set_src(0, times(src(0), 1.4));
    set_src(1, times(src(1), 1.4));
    set_src(2, times(src(2), 1.4));
    set_src(3, times(src(3), 2.5));
    set_src(4, times(src(4), 2.5));
    set_src(5, times(src(5), 2.5));
    set_src(17, times(src(17), 1.4));
  } else if (pabl(33) === 4) {
    set_src(0, times(src(0), 1.6));
    set_src(1, times(src(1), 1.6));
    set_src(2, times(src(2), 1.6));
    set_src(3, times(src(3), 3.5));
    set_src(4, times(src(4), 3.0));
    set_src(5, times(src(5), 3.0));
    set_src(17, times(src(17), 1.6));
  } else {
    set_src(0, times(src(0), 1.8));
    set_src(1, times(src(1), 1.8));
    set_src(2, times(src(2), 1.8));
    set_src(3, times(src(3), 5.0));
    set_src(4, times(src(4), 4.0));
    set_src(5, times(src(5), 4.0));
    set_src(17, times(src(17), 1.8));
  }

  if (ptal(20)) {
    set_src(4, times(src(4), 0.5));
    set_src(5, times(src(5), 0.5));
  }
}

// source_gay_sex_check：男性同士——只按 TARGET 的ホモっ
// 気（ABL:23）分档，0-5 共六档，无 ELSE 保底处理（ABL:23≥6 整段跳过，照写）；
// 末尾调教者克制（TALENT:PLAYER:20）同 LESBIAN 分支令疼痛/达成感减半。
function source_gay_sex_check() {
  if (abl(23) === 0) {
    set_src(8, times(src(8), 4.0));
    set_src(14, times(src(14), 4.0));
    set_src(5, times(src(5), 0.5));
  } else if (abl(23) === 1) {
    set_src(7, src(7) + 10);
    set_src(8, times(src(8), 2.0));
    set_src(14, times(src(14), 2.0));
    set_src(5, times(src(5), 0.7));
    set_src(0, times(src(0), 1.1));
    set_src(1, times(src(1), 1.1));
    set_src(2, times(src(2), 1.1));
    set_src(17, times(src(17), 1.1));
  } else if (abl(23) === 2) {
    set_src(7, src(7) + 40);
    set_src(8, times(src(8), 1.4));
    set_src(14, times(src(14), 1.4));
    set_src(5, times(src(5), 0.9));
    set_src(0, times(src(0), 1.2));
    set_src(1, times(src(1), 1.2));
    set_src(2, times(src(2), 1.2));
    set_src(17, times(src(17), 1.2));
  } else if (abl(23) === 3) {
    set_src(7, src(7) + 100);
    set_src(8, times(src(8), 1.0));
    set_src(14, times(src(14), 1.0));
    set_src(5, times(src(5), 1.1));
    set_src(0, times(src(0), 1.3));
    set_src(1, times(src(1), 1.3));
    set_src(2, times(src(2), 1.3));
    set_src(17, times(src(17), 1.3));
  } else if (abl(23) === 4) {
    set_src(7, src(7) + 200);
    set_src(8, times(src(8), 0.7));
    set_src(14, times(src(14), 0.7));
    set_src(5, times(src(5), 1.2));
    set_src(0, times(src(0), 1.4));
    set_src(1, times(src(1), 1.4));
    set_src(2, times(src(2), 1.4));
    set_src(17, times(src(17), 1.4));
  } else if (abl(23) === 5) {
    set_src(7, src(7) + 350);
    set_src(8, times(src(8), 0.5));
    set_src(14, times(src(14), 0.5));
    set_src(5, times(src(5), 1.3));
    set_src(0, times(src(0), 1.5));
    set_src(1, times(src(1), 1.5));
    set_src(2, times(src(2), 1.5));
    set_src(17, times(src(17), 1.5));
  }

  if (ptal(20)) {
    set_src(4, times(src(4), 0.5));
    set_src(5, times(src(5), 0.5));
  }
}

// player_skill_check：调教者素质与技巧对源的乘算
function player_skill_check() {
  // 调教者开放（TALENT:33）
  if (ptal(33)) {
    set_src(0, times(src(0), 1.2));
    set_src(1, times(src(1), 1.2));
    set_src(2, times(src(2), 1.2));
    set_src(3, times(src(3), 1.2));
    set_src(17, times(src(17), 1.2));
  }
  // 小恶魔（TALENT:87）
  if (ptal(87)) {
    set_src(12, times(src(12), 1.6));
  }
  // 魅惑/ 谜之魅力：同倍率
  for (const t of [91, 92]) {
    if (ptal(t)) {
      set_src(8, times(src(8), 0.5));
      set_src(14, times(src(14), 0.5));
      set_src(0, times(src(0), 1.2));
      set_src(1, times(src(1), 1.2));
      set_src(2, times(src(2), 1.2));
      set_src(5, times(src(5), 1.2));
      set_src(17, times(src(17), 1.2));
    }
  }
  // 母性/人妻× 恋母情结
  if ((ptal(155) || ptal(157)) && tal(140)) {
    set_src(8, times(src(8), 0.5));
    set_src(14, times(src(14), 0.5));
    set_src(3, times(src(3), 1.2));
    set_src(5, times(src(5), 1.2));
  }
  // 父性× 恋父情结
  if (ptal(156) && tal(141)) {
    set_src(8, times(src(8), 0.5));
    set_src(14, times(src(14), 0.5));
    set_src(3, times(src(3), 1.2));
    set_src(5, times(src(5), 1.2));
  }
  // 调教者非男人且未熟/娇小 × 目标萝莉控
  if (!ptal(122) && (ptal(100) || ptal(135)) && tal(142)) {
    set_src(8, times(src(8), 0.5));
    set_src(14, times(src(14), 0.5));
    set_src(3, times(src(3), 1.2));
    set_src(5, times(src(5), 1.2));
  }
  // 调教者是男人且未熟/娇小 × 目标正太控
  if (ptal(122) && (ptal(100) || ptal(135)) && tal(143)) {
    set_src(8, times(src(8), 0.5));
    set_src(14, times(src(14), 0.5));
    set_src(3, times(src(3), 1.2));
    set_src(5, times(src(5), 1.2));
  }
  // 调教者萝莉控× 目标未熟/娇小非男人
  if (ptal(142) && (tal(100) || tal(135)) && !tal(122)) {
    set_src(0, times(src(0), 1.2));
    set_src(1, times(src(1), 1.2));
    set_src(2, times(src(2), 1.2));
    set_src(17, times(src(17), 1.2));
    set_src(14, times(src(14), 0.8));
  }
  // 调教者正太控× 目标未熟/娇小男人
  if (ptal(143) && (tal(100) || tal(135)) && tal(122)) {
    set_src(0, times(src(0), 1.2));
    set_src(2, times(src(2), 1.2));
    set_src(17, times(src(17), 1.2));
    set_src(14, times(src(14), 0.8));
  }
  // 调教者的 ABL:技巧阶梯——无条件执行（爱抚路径实测：
  // 黄金样本的 阴核 300 = 1200 ×0.50，即技巧 0 档）
  const rates = [0.5, 0.8, 1.0, 1.2, 1.5, 2.0];
  const rate = pabl(12) >= 5 ? rates[5] : rates[pabl(12)];
  set_src(0, times(src(0), rate));
  set_src(1, times(src(1), rate));
  set_src(2, times(src(2), rate));
  set_src(17, times(src(17), rate));
}

// master_skill_check：主人亲自调教的 CFLAG:2 好感加成
function master_skill_check() {
  if (era_flag.assiplay !== 0) {
    return;
  }
  const affection = era.get(`cflag:${cid}:2`) || 0;
  if (affection >= 500) {
    set_src(8, times(src(8), 0.7));
    set_src(14, times(src(14), 0.7));
    set_src(0, times(src(0), 1.2));
    set_src(1, times(src(1), 1.2));
    set_src(2, times(src(2), 1.2));
    set_src(3, times(src(3), 1.3));
    set_src(17, times(src(17), 1.2));
  } else if (affection >= 300) {
    set_src(8, times(src(8), 0.8));
    set_src(14, times(src(14), 0.8));
    set_src(0, times(src(0), 1.1));
    set_src(1, times(src(1), 1.1));
    set_src(2, times(src(2), 1.1));
    set_src(3, times(src(3), 1.2));
    set_src(17, times(src(17), 1.1));
  } else if (affection >= 100) {
    set_src(8, times(src(8), 0.9));
    set_src(14, times(src(14), 0.9));
    set_src(3, times(src(3), 1.1));
  }
  // 淫乱/ 爱慕：主人亲自调教时的追加乘算
  if (tal(76)) {
    set_src(0, times(src(0), 1.8));
    set_src(1, times(src(1), 1.8));
    set_src(2, times(src(2), 1.8));
    set_src(17, times(src(17), 1.8));
  }
  if (tal(85)) {
    set_src(0, times(src(0), 1.3));
    set_src(1, times(src(1), 1.3));
    set_src(2, times(src(2), 1.3));
    set_src(3, times(src(3), 1.8));
    set_src(17, times(src(17), 1.3));
  }
}

// incest_sex_check：亲族文本与源乘算。
function incest_sex_check() {
  const relation = incest(cid, player);
  if (relation === 0 || tflag(19) === 0) {
    return;
  }
  const label = {
    1: ptal(122) ? '父女相奸' : '母女相奸',
    2: ptal(122) ? '母子相奸' : '母女相奸',
    3: ptal(122) ? '兄妹相奸' : '姐妹相奸',
    4: ptal(122) ? '姐弟相奸' : '姐妹相奸',
    5: ptal(122) ? undefined : '表弟相奸',
    6: ptal(122) ? '表姐相奸' : undefined,
  }[relation];
  if (label !== undefined) {
    era.print(label);
  }
  if (relation === 1 || relation === 2) {
    for (const index of [3, 14, 16]) {
      set_src(index, times(src(index), 2));
    }
  } else if (relation === 3 || relation === 4) {
    for (const index of [3, 14, 16]) {
      set_src(index, times(src(index), 1.5));
    }
  }
}

// lost_virgin_check（#216 J6 真身）：检查条件逐项对应（TALENT:0 ==
// 0 || TFLAG:19 == 0 早退）；正文 = 处女丧失记录（初体验相手 CFLAG:15 与
// 近亲代码）、摄影/刻印旗、爱情源的乘算。触发位 TFLAG:19 由插入系指令
// （COMF8/11/20-23/34/64/81/83/120/121/128-134）置位——族票实现前游玩
// 不可达，测试可驱动（与 SEIIN 的 TFLAG:0 随 J12 同型）。
// INCEST 使用 system/train/incest.js 的共用真身；TFLAG:14 由该函数写回。
function lost_virgin_check() {
  if (!tal(0) || tflag(19) === 0) {
    return;
  }
  era.print('【处女丧失】');
  chara(cid).chara.处女 = 0; // （talent:0 属主 chara 走门面）

  // 本次指令/调教/摄影的三面旗（31 属 event、32 属 kojo 走门面）
  game.train.处女丧失 = 1;
  game.event.本次调教处女丧失 = 1;
  if (era.get(`tequip:${cid}:53`)) {
    game.kojo.录像内容 |= 1;
  }

  const r = era_flag.player; // R = NO:PLAYER
  incest(cid, player); // CALL INCEST

  // 初体验相手记录（CFLAG:15 属主 train 直写；+1 存 character no，
  // 300+ 近亲代码——与 COM_AFTER_*_SEX 的表不同组，两处各表同构）
  if ((era.get(`cflag:${cid}:15`) || 0) <= 0) {
    chara(cid).train.初体验对象 = era_flag.player + 1;
    chara(cid).train.初体验对象名 =
      era.get(`callname:${era_flag.player}:-1`) ?? '';
    const rel = era.get('tflag:14') || 0;
    const male = ptal(122) ? 1 : 0;
    if (rel === 1 && male) {
      chara(cid).train.初体验对象 = 300;
    } else if (rel === 1 && !male) {
      chara(cid).train.初体验对象 = 301;
    } else if (rel === 3 && male) {
      chara(cid).train.初体验对象 = 304;
    } else if (rel === 3 && !male) {
      chara(cid).train.初体验对象 = 305;
    } else if (rel === 4 && male) {
      chara(cid).train.初体验对象 = 306;
    } else if (rel === 4 && !male) {
      chara(cid).train.初体验对象 = 307;
    } else if (rel === 5 && !male) {
      chara(cid).train.初体验对象 = 308;
    } else if (rel === 6 && male) {
      chara(cid).train.初体验对象 = 309;
    }
    // 特殊初体验的覆盖代码
    if (era_flag.selectcom === 11) {
      chara(cid).train.初体验对象 = 101; // 振动棒
    }
    if (era.get(`tequip:${cid}:90`) && era_flag.selectcom === 101) {
      chara(cid).train.初体验对象 = 102; // 触手生物
    }
    if (era.get(`tequip:${cid}:89`)) {
      chara(cid).train.初体验对象 = 103; // 犬
    }
    if (era.get(`tequip:${cid}:55`) && !era_flag.assiplay) {
      chara(cid).train.初体验对象 = 104; // 死斗场怪物
    }
  }

  // 反抗刻印回避与爱情源乘算（TALENT:85 爱慕 / 76 淫乱 /
  // 助手相性 200+；150 属 system 走门面）
  if (era_flag.player === MASTER && tal(85)) {
    game.system.反抗刻印回避 = 1;
    set_src(3, times(src(3), 2.0));
    set_src(15, times(src(15), 0.3));
  } else if (tal(76)) {
    game.system.反抗刻印回避 = 1;
    set_src(3, times(src(3), 2.0));
    set_src(6, times(src(6), 0.5));
    set_src(15, times(src(15), 0.3));
  } else if (
    era_flag.assiplay &&
    (era.get(`relation:${cid}:${r}`) || 0) >= 200 &&
    tflag(14) === 0
  ) {
    game.system.反抗刻印回避 = 1;
  }
}

// —— SOURCE_CHECK_UP_*：SOURCE → UP（delta）的换算（SYSTEM_SOURCE） ——

// 欲情对快乐系数的共用阶梯：[[档, 率], ...] 按序判 <，末项保底处理（≥ 末档）；
// TFLAG:201 = 1 是自动调教的特例档（恒 1.0）
function desire_rate(table) {
  if (tflag(201) === 1) {
    return 1.0;
  }
  const p5 = palam(5);
  for (let i = 0; i < table.length - 1; i += 1) {
    if (p5 < PALAMLV[table[i][0]]) {
      return table[i][1];
    }
  }
  return table[table.length - 1][1];
}

// 各部位的欲情系数表（末项 = 欲情 ≥ Lv4 的档）
const RATE_C = [
  [1, 0.5],
  [2, 0.7],
  [3, 1.0],
  [4, 1.3],
  [9, 1.8],
];
const RATE_V = [
  [1, 0.3],
  [2, 0.5],
  [3, 1.0],
  [4, 1.5],
  [9, 2.0],
];
const RATE_A = [
  [1, 0.6],
  [2, 0.8],
  [3, 1.0],
  [4, 1.2],
  [9, 1.4],
];
const RATE_B = [
  [1, 0.5],
  [2, 0.7],
  [3, 1.0],
  [4, 1.3],
  [9, 1.8],
];

// 欲望（ABL:11）对 LOCAL:1 的共用阶梯
const DESIRE_LADDER = [
  [0, 0.1],
  [1, 0.15],
  [2, 0.2],
  [3, 0.25],
  [4, 0.3],
  [5, 0.4],
];
// 快感否定的抑鬱阶梯
const DENY_LADDER = [
  [0, 1.0],
  [1, 0.85],
  [2, 0.7],
  [3, 0.4],
  [4, 0.3],
  [5, 0.1],
];

// source_check_up_c
function source_check_up_c() {
  // Ｃ敏感（101 & 1 / & 2）与 Ｃ钝感外侧的敏感
  if ((tal(101) || 0) & 1) {
    set_src(0, times(src(0), 0.5));
  }
  if ((tal(101) || 0) & 2) {
    set_src(0, times(src(0), 0.1));
  }
  if (tal(102)) {
    set_src(0, times(src(0), 2.0));
  }

  // LOCAL:0 过欲情系数
  let local0 = times(src(0), desire_rate(RATE_C));
  // LOCAL:1 过欲望阶梯
  let local1 = src(0);
  local1 =
    abl(11) >= 6
      ? times(local1, 0.5)
      : times(local1, DESIRE_LADDER[abl(11)][1]);
  // 快感的否定/ 抑压/ 抵抗→ 抑鬱
  let local2 = 0;
  if (tal(32) || tal(34) || tal(71)) {
    local2 = idiv(src(0), 3);
    local2 = abl(11) >= 6 ? 0 : times(local2, DENY_LADDER[abl(11)][1]);
  }
  // 自慰狂/ 淫核/ ABL:0 > 5 的放大
  if (tal(74)) {
    local0 = times(local0, 1.5);
    local1 = times(local1, 1.2);
    local2 = times(local2, 0.5);
  }
  if (tal(230)) {
    local0 = times(local0, 2.0);
  }
  if (tal(236)) {
    local0 = times(local0, 1.35);
    local1 = times(local1, 1.15);
    local2 = times(local2, 0.7);
  }
  if (abl(0) > 5) {
    local0 = idiv(local0 * (abl(0) + 5), 10);
  }
  add_up(0, local0); // PALAM:快Ｃ
  add_up(5, local1); // PALAM:欲情
  add_up(13, local2); // PALAM:抑鬱
}

/**
 * 淫纹刻印（mark:5 >= 2）每回合被动脉动快 V：
 * 仅对非男性生效；按等级基础值 × 欲情倍率 × 发情体质加成追加 source:1。
 * 放在 lost_virgin_check 之后调用，绝不触发破处也不增加 V 经验。
 * @param {{ emit_text?: boolean }} [opts]
 */
function apply_yin_mark_passive_v({ emit_text = false } = {}) {
  if (tal(122)) return;
  const lv = Math.min(5, Math.max(0, era.get(`mark:${cid}:5`) || 0));
  if (lv < 2) return;
  const base_table = [0, 0, 80, 180, 320, 500];
  const lust_lv = Math.min(6, palam_level(palam(5)));
  const lust_mult = 0.5 + 0.25 * lust_lv;
  const estrus_mult = tal(350) ? 1.25 : 1;
  const pulse = Math.floor(base_table[lv] * lust_mult * estrus_mult);
  if (pulse <= 0) return;
  const had_direct_v = src(1) > 0;
  set_src(1, src(1) + pulse);
  if (emit_text && !had_direct_v) {
    const line =
      lv >= 4
        ? '烙印在小腹的深渊淫纹妖异地明灭脉动着，自发涌出的淫靡魔力令花穴不受控地痉挛收缩、渗出爱液……'
        : '小腹上的淫纹微微发烫，即便未触碰私处，深处仍传来一阵细密的酥麻……';
    era.print([{ content: line, color: '#d99bff' }]);
  }
}

// source_check_up_v：爱抚不写 SOURCE:1，路径上照跑（乘算 0）
function source_check_up_v() {
  if ((tal(103) || 0) & 1) {
    set_src(1, times(src(1), 0.5));
  }
  if ((tal(103) || 0) & 2) {
    set_src(1, times(src(1), 0.1));
  }
  if (tal(104)) {
    set_src(1, times(src(1), 2.0));
  }
  let local0 = times(src(1), desire_rate(RATE_V));
  let local1 = src(1);
  local1 =
    abl(11) >= 6
      ? times(local1, 0.5)
      : times(local1, DESIRE_LADDER[abl(11)][1]);
  let local2 = 0;
  if (tal(32) || tal(34) || tal(71)) {
    local2 = idiv(src(1), 3);
    local2 = abl(11) >= 6 ? 0 : times(local2, DENY_LADDER[abl(11)][1]);
  }
  if (tal(75)) {
    local0 = times(local0, 1.5);
    local1 = times(local1, 1.2);
    local2 = times(local2, 0.5);
  }
  if (tal(232)) {
    local0 = times(local0, 1.5);
  }
  if (tal(234)) {
    local0 = times(local0, 1.35);
    local1 = times(local1, 1.15);
    local2 = times(local2, 0.7);
  }
  if (tal(345) && src(1) > 0) {
    set_src(6, times(src(6), 0.8));
    set_src(10, src(10) + idiv(src(1), 6));
  }
  // 375 两穴狂（AM `ERB/TRAIN/SOURCE.ERB:610-655` / eraYM `ERB/TRAIN_MAIN/SOURCE_CHECK.ERB:615-690`）：
  // 单穴受激快V ×1.30，前后双穴同受激（src(2)>0）时快V ×1.50，恭顺/欲情 ×1.20，抑郁 ×0.50
  if (era.get(`talent:${cid}:375`) || tal(375)) {
    local0 = times(local0, src(2) > 0 ? 1.5 : 1.3);
    local1 = times(local1, 1.2);
    local2 = times(local2, 0.5);
  }
  if (abl(2) > 5) {
    local0 = idiv(local0 * (abl(2) + 5), 10);
  }
  add_up(1, local0);
  add_up(4, local1);
  add_up(5, local1);
  add_up(13, local2);
}

// source_check_up_a
function source_check_up_a() {
  if ((tal(105) || 0) & 1) {
    set_src(2, times(src(2), 0.5));
  }
  if ((tal(105) || 0) & 2) {
    set_src(2, times(src(2), 0.1));
  }
  if (tal(106)) {
    set_src(2, times(src(2), 2.0));
  }
  let local0 = times(src(2), desire_rate(RATE_A));
  let local1 = src(2);
  // 快Ａ的欲望阶梯独立（0.05 起步）
  const A_LADDER = [
    [0, 0.05],
    [1, 0.1],
    [2, 0.4],
    [3, 0.8],
    [4, 1.2],
    [5, 1.8],
  ];
  local1 =
    abl(11) >= 6 ? times(local1, 2.0) : times(local1, A_LADDER[abl(11)][1]);
  let local2 = 0;
  if (tal(32) || tal(34) || tal(71)) {
    local2 = idiv(src(2), 3);
    local2 = abl(11) >= 6 ? 0 : times(local2, DENY_LADDER[abl(11)][1]);
  }
  if (tal(77)) {
    local0 = times(local0, 1.5);
    local1 = times(local1, 1.2);
    local2 = times(local2, 0.5);
  }
  if (tal(233)) {
    local0 = times(local0, 2.0);
  }
  if (tal(235)) {
    local0 = times(local0, 1.35);
    local1 = times(local1, 1.15);
    local2 = times(local2, 0.7);
  }
  if (tal(347) && src(2) > 0) {
    set_src(6, times(src(6), 0.8));
    local0 = times(local0, 1.15);
  }
  // 375 两穴狂（AM `ERB/TRAIN/SOURCE.ERB:610-655` / eraYM `ERB/TRAIN_MAIN/SOURCE_CHECK.ERB:615-690`）：
  // 单穴受激快A ×1.30，前后双穴同受激（src(1)>0）时快A ×1.50，欲情/屈服 ×1.20，抑郁 ×0.50
  if (era.get(`talent:${cid}:375`) || tal(375)) {
    local0 = times(local0, src(1) > 0 ? 1.5 : 1.3);
    local1 = times(local1, 1.2);
    local2 = times(local2, 0.5);
  }
  if (abl(3) > 5) {
    local0 = idiv(local0 * (abl(3) + 5), 10);
  }
  add_up(2, local0);
  add_up(5, local1);
  add_up(6, local1);
  add_up(13, local2);
}

// source_check_up_b
function source_check_up_b() {
  if ((tal(107) || 0) & 1) {
    set_src(17, times(src(17), 0.5));
  }
  if ((tal(107) || 0) & 2) {
    set_src(17, times(src(17), 0.1));
  }
  if (tal(108)) {
    set_src(17, times(src(17), 2.0));
  }
  // 胸围素质组按档乘算乳房快感的源；乘算先于 local0/local1 取值，
  // 快Ｂ/欲情/抑鬱三路同随胸围增减，一档命中即停
  const BUST_RATES = [
    [253, 2.5],
    [252, 2.15],
    [251, 1.8],
    [116, 1.5],
    [109, 1.2],
    [110, 0.9],
    [114, 0.8],
    [119, 0.7],
  ];
  for (const [t, rate] of BUST_RATES) {
    if (tal(t)) {
      set_src(17, times(src(17), rate));
      break;
    }
  }
  let local0 = times(src(17), desire_rate(RATE_B));
  let local1 = src(17);
  local1 =
    abl(11) >= 6
      ? times(local1, 0.5)
      : times(local1, DESIRE_LADDER[abl(11)][1]);
  let local2 = 0;
  if (tal(32) || tal(34) || tal(71)) {
    local2 = idiv(src(17), 3);
    local2 = abl(11) >= 6 ? 0 : times(local2, DENY_LADDER[abl(11)][1]);
  }
  if (tal(78)) {
    local0 = times(local0, 1.5);
    local1 = times(local1, 1.2);
    local2 = times(local2, 0.5);
  }
  if (tal(231)) {
    local0 = times(local0, 2.0);
  }
  if (tal(237)) {
    local0 = times(local0, 1.35);
    local1 = times(local1, 1.15);
    local2 = times(local2, 0.7);
  }
  if (abl(1) > 5) {
    local0 = idiv(local0 * (abl(1) + 5), 10);
  }
  add_up(14, local0); // PALAM:快Ｂ
  add_up(5, local1);
  add_up(13, local2);
}

// source_check_up_free：局部→ UP:15
function source_check_up_free() {
  add_up(15, src(18));
}

// source_check_up_urethra：尿道快楽 → UP:16
//
// **本移植新增轴。** 魔王原版没有尿道系，故 `Source.yml` 的 9 号（尿道快楽）
// 与 `Palam.yml` 的 16 号（尿道）都是新增项。AM 把尿道快楽算进
// `SOURCE:0:尿道快楽`（见 `system/train/com-urethra.js` 的
// `calc_urethra_stimulus`，含「无尿道性感则 ÷10」那道核心门），这里按魔王
// 既有的「每部位一条快感轴」体型接到 PALAM:尿道 —— 与
// 阴核 0 / 私处 1 / 肛门 2 / 乳房 14 / 局部 15 同构。
//
// **这是一张补票。** 尿道系首次落地（6f56680）时漏了本函数，而引擎的
// `nextTurnInTrain` 只把 `data.source` **清零**、不做任何换算（见该函数体）——
// 没有对应的 `source_check_up_*` 就等于该源轴全程空转。当时 SOURCE:9 被
// 每回合清零、从未被读，尿道快楽一点都没进游戏。同一原因，快感合计
// （爱液/绝顶等 8 处 `up(0) + up(1) + up(2) + up(14) + up(16)`）也要一并接上 up(16)。
//
// 素质修正（尿道性感/尿道狂）已在 source 侧由 CALCF 算完，此处不重复。
function source_check_up_urethra() {
  add_up(16, tal(332) ? times(src(9), 1.25) : src(9));
}

// source_check_up_mouth：口部快感（SOURCE:21）→ UP:17（PALAM:17 口部）+ UP:5（欲情）+ UP:13（抑郁）
// 与魔王原版 source_check_up_free（SOURCE:18 局部快感 → UP:15 局部）彻底解耦。
function source_check_up_mouth() {
  let base_m = src(21);
  // 371 接吻魔：亲吻或有情爱源时，情爱(src:3)的 1/3 转化为口部快感源
  if ((era.get(`talent:${cid}:371`) || tal(371)) && src(3) > 0) {
    base_m += idiv(src(3), 3);
  }
  if (base_m <= 0) return;

  // ABL:6 口部感觉阶梯（0~5 档与 C/B 同构，6~10 档线性递增）
  const M_SENSE_RATES = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0];
  const lv_m = abl(6);
  let local0 = lv_m > 5
    ? idiv(times(base_m, 3.0) * (lv_m + 5), 10)
    : times(base_m, M_SENSE_RATES[Math.max(0, lv_m)]);
  local0 = times(local0, desire_rate(RATE_B));

  let local1 = base_m;
  local1 =
    abl(11) >= 6
      ? times(local1, 0.5)
      : times(local1, DESIRE_LADDER[abl(11)][1]);
  let local2 = 0;
  if (tal(32) || tal(34) || tal(71)) {
    local2 = idiv(base_m, 3);
    local2 = abl(11) >= 6 ? 0 : times(local2, DENY_LADDER[abl(11)][1]);
  }
  // 52 擅用舌头：口部快感 ×1.20
  if (tal(52)) {
    local0 = times(local0, 1.2);
  }
  // 238 Ｍ性向：口部快感 ×1.35，欲情 ×1.15，抑郁 ×0.70（与 237 Ｂ性向 对称）
  if (tal(238)) {
    local0 = times(local0, 1.35);
    local1 = times(local1, 1.15);
    local2 = times(local2, 0.7);
  }
  // 353 荡唇（AM 口部上位淫系素质，与 231 淫乳 对称）：口部快感 ×2.0
  if (tal(353)) {
    local0 = times(local0, 2.0);
  }
  // 371 接吻魔：口部快感 ×1.25
  if (tal(371)) {
    local0 = times(local0, 1.25);
  }
  add_up(17, local0); // PALAM:17 口部
  add_up(5, local1);  // PALAM:5 欲情
  add_up(13, local2); // PALAM:13 抑郁
}

// love_moist_check_up：爱液处理——快乐合计 > 100 的 20% 液体
function love_moist_check_up() {
  const total = up(0) + up(1) + up(2) + up(14) + up(16) + up(17);
  if (total > 100 && !tal(122)) {
    let moist = total;
    if (tal(42)) {
      moist = times(moist, 3.0);
    }
    if (tal(43)) {
      moist = times(moist, 0.4);
    }
    if (tal(170)) {
      moist = times(moist, 0.1);
    }
    if (tal(358)) {
      moist = times(moist, 1.4);
      set_src(11, src(11) + idiv(total, 6));
    }
    set_src(10, src(10) + idiv(moist, 5));
    if (up(1) > 0) {
      set_src(19, src(19) + Math.max(50, idiv(up(1), 4)));
    }
  }
  if (up(2) > 0) {
    set_src(20, src(20) + Math.max(60, idiv(up(2), 3)));
  }
}

// source_check_up_love：情爱 → 恭顺 + 欲情
function source_check_up_love() {
  // 顺从（ABL:10）阶梯
  const OB_LADDER = [
    [0, 0.1],
    [1, 0.25],
    [2, 0.4],
    [3, 0.6],
    [4, 0.8],
    [5, 1.0],
  ];
  let local0 = src(3);
  local0 =
    abl(10) >= 6 ? times(local0, 1.2) : times(local0, OB_LADDER[abl(10)][1]);
  // 侍奉精神（ABL:16）阶梯
  const SV_LADDER = [
    [0, 0.95],
    [1, 1.0],
    [2, 1.05],
    [3, 1.1],
    [4, 1.15],
    [5, 1.2],
  ];
  local0 =
    abl(16) >= 6 ? times(local0, 1.3) : times(local0, SV_LADDER[abl(16)][1]);
  // 欲望（ABL:11）阶梯（LOVE 侧独立：0.00 起步）
  const LOVE_DESIRE = [
    [0, 0.0],
    [1, 0.05],
    [2, 0.1],
    [3, 0.2],
    [4, 0.3],
    [5, 0.4],
  ];
  let local1 = src(3);
  local1 =
    abl(11) >= 6 ? times(local1, 0.5) : times(local1, LOVE_DESIRE[abl(11)][1]);
  // 353 荡唇（AM `ERB/TRAIN/SOURCE.ERB:480-505`）：情爱转恭顺/欲情 ×1.30
  if (era.get(`talent:${cid}:353`) || tal(353)) {
    local0 = times(local0, 1.3);
    local1 = times(local1, 1.3);
  }
  // 383 童颜：情爱转恭顺/欲情 ×1.15
  if (era.get(`talent:${cid}:383`) || tal(383)) {
    local0 = times(local0, 1.15);
    local1 = times(local1, 1.15);
  }
  // 371 接吻魔（AM `ERB/COMF/COMF6_キス.ERB:85-118` & `SOURCE.ERB:480-505` / eraYM `SOURCE_CHECK.ERB:740-775`）：
  // 情爱转恭顺 UP:4 ×1.60、欲情 UP:5 ×1.60，并追加局部(口部)快感 UP:15 += src(3)/3
  if (era.get(`talent:${cid}:371`) || tal(371)) {
    local0 = times(local0, 1.6);
    local1 = times(local1, 1.6);
    // 口部快感转化已移至 source_check_up_mouth() -> UP:17（与 UP:15 局部解耦）
  }
  add_up(4, local0); // PALAM:恭顺
  add_up(5, local1); // PALAM:欲情
}

// source_check_up_impulsive：性行动 → 习得 + 抑鬱
function source_check_up_impulsive() {
  const SV_LADDER = [
    [0, 0.6],
    [1, 0.8],
    [2, 1.0],
    [3, 1.2],
    [4, 1.4],
    [5, 1.7],
  ];
  let local0 = src(4);
  local0 =
    abl(16) >= 6 ? times(local0, 2.0) : times(local0, SV_LADDER[abl(16)][1]);
  const ST_LADDER = [
    [0, 0.95],
    [1, 1.0],
    [2, 1.05],
    [3, 1.1],
    [4, 1.15],
    [5, 1.2],
  ];
  local0 =
    abl(13) >= 6 ? times(local0, 1.3) : times(local0, ST_LADDER[abl(13)][1]);
  let local1 = 0;
  if (tal(32) || tal(34)) {
    const REP_LADDER = [
      [0, 1.8],
      [1, 1.3],
      [2, 0.9],
      [3, 0.7],
      [4, 0.5],
      [5, 0.3],
    ];
    local1 = idiv(src(4), 5);
    local1 =
      abl(16) >= 6 ? times(local1, 0.1) : times(local1, REP_LADDER[abl(16)][1]);
  }
  // 356 奉仕天性（AM `ERB/TRAIN/SOURCE.ERB:512-538` / eraYM `SOURCE_CHECK.ERB:780-815`）：
  // 性行动转习得 UP:7 ×1.35，抑郁 UP:13 ×0.50
  if (era.get(`talent:${cid}:356`) || tal(356)) {
    local0 = times(local0, 1.35);
    local1 = times(local1, 0.5);
  }
  if (era.get(`talent:${cid}:353`) || tal(353)) {
    local0 = times(local0, 1.2);
  }
  // 372 精爱味觉（AM `ERB/TRAIN/EVENT_SHOOT.ERB:1910-1948` / eraYM `SOURCE_CHECK.ERB:920-965`）：
  // 性行动转习得 UP:7 ×1.40，追加欲情 UP:5 += src(4)/3、屈服 UP:6 += src(4)/4
  if (era.get(`talent:${cid}:372`) || tal(372)) {
    local0 = times(local0, 1.4);
    add_up(5, idiv(src(4), 3));
    add_up(6, idiv(src(4), 4));
  }
  add_up(7, local0); // PALAM:习得
  add_up(13, local1); // PALAM:抑鬱
}

// source_check_up_achieve：达成感 → 恭顺
function source_check_up_achieve() {
  const OB_LADDER = [
    [0, 0.5],
    [1, 0.8],
    [2, 1.0],
    [3, 1.2],
    [4, 1.4],
    [5, 1.6],
    [6, 1.8],
  ];
  let local0 = src(5);
  local0 =
    abl(10) >= 7 ? times(local0, 2.0) : times(local0, OB_LADDER[abl(10)][1]);
  const SV_LADDER = [
    [0, 0.0],
    [1, 0.4],
    [2, 0.8],
    [3, 1.2],
    [4, 1.6],
    [5, 2.0],
  ];
  local0 =
    abl(16) >= 6 ? times(local0, 2.4) : times(local0, SV_LADDER[abl(16)][1]);
  const ST_LADDER = [
    [0, 0.95],
    [1, 1.0],
    [2, 1.05],
    [3, 1.1],
    [4, 1.15],
    [5, 1.2],
  ];
  local0 =
    abl(13) >= 6 ? times(local0, 1.3) : times(local0, ST_LADDER[abl(13)][1]);
  // 356 奉仕天性（AM `ERB/TRAIN/SOURCE.ERB:525-538` / eraYM `SOURCE_CHECK.ERB:802-815`）：
  // 达成感转恭顺 UP:4 ×1.30，并额外追加屈服 UP:6 += local0/4
  if (era.get(`talent:${cid}:356`) || tal(356)) {
    local0 = times(local0, 1.3);
    add_up(6, idiv(local0, 4));
  }
  add_up(4, local0);
}

// source_check_up_pain：疼痛 → 苦痛/恐怖/反感/欲情
function source_check_up_pain() {
  let local0 = src(6);
  let local1 = src(6);
  let local2 = src(6);
  let local3 = src(6);
  // 顺从阶梯（恐怖/反感两路）
  const P1 = [
    [0, [0.8, 0.8]],
    [1, [0.7, 0.6]],
    [2, [0.55, 0.5]],
    [3, [0.45, 0.4]],
    [4, [0.35, 0.2]],
    [5, [0.25, 0.05]],
  ];
  const [r1, r2] = abl(10) >= 6 ? [0.15, 0.0] : P1[abl(10)][1];
  local1 = times(local1, r1);
  local2 = times(local2, r2);
  // 抖M阶梯（反感/欲情）
  const M_LADDER = [
    [0, [1.0, 0.0]],
    [1, [0.8, 0.1]],
    [2, [0.5, 0.2]],
    [3, [0.3, 0.3]],
    [4, [0.1, 0.45]],
    [5, [0.05, 0.6]],
  ];
  const [m2, m3] = abl(21) >= 6 ? [0.0, 0.75] : M_LADDER[abl(21)][1];
  local2 = times(local2, m2);
  local3 = times(local3, m3);
  // 调教者抖S
  const S_LADDER = [1.0, 1.1, 1.2, 1.3, 1.4, 1.5];
  local3 = times(local3, pabl(20) >= 6 ? 1.6 : S_LADDER[pabl(20)]);
  if (tal(88)) {
    local3 = times(local3, 2.0); // 受虐狂
  }
  // 373 极度受虐（eraYM `ERB/TRAIN_MAIN/SOURCE_CHECK.ERB:835-880` TALENT:178 ドＭ）：
  // 疼痛产生的反感 UP:11 归 0，疼痛转化的欲情 UP:5 ×2.50 并追加 src(6)/2
  if (era.get(`talent:${cid}:373`) || tal(373)) {
    local2 = 0;
    local3 = times(local3, 2.5) + idiv(src(6), 2);
  }
  if (ptal(83)) {
    local3 = times(local3, 2.0); // 调教者施虐狂
  }
  if (era.get(`talent:${player}:374`) || ptal(374)) {
    local1 = times(local1, 1.4); // 调教者极度施虐（ドS）
    local3 = times(local3, 1.5);
  }
  if (tal(40)) {
    local0 = times(local0, 1.5); // 害怕疼痛
    local3 = times(local3, 4.0);
  } else if (tal(41)) {
    local0 = times(local0, 0.8); // 不惧疼痛
    local3 = times(local3, 0.8);
  }
  if (era_flag.assiplay) {
    local2 = times(local2, 0.4); // 助手调教
  }
  add_up(9, local0); // PALAM:苦痛
  add_up(10, local1); // PALAM:恐怖
  add_up(11, local2); // PALAM:反感
  add_up(5, local3); // PALAM:欲情（抖M）
}

// source_check_up_poison：中毒充足 → 恭顺 + 欲情
function source_check_up_poison() {
  let local0 = src(7);
  let local1 = src(7);
  for (let level = 0; level <= 7; level += 1) {
    if (abl(11) === level) {
      local0 = times(local0, 0.1 + 0.05 * level);
      local1 = times(local1, 0.2 + 0.1 * level);
    }
  }
  if (abl(11) >= 8) {
    local0 = times(local0, 0.5);
    local1 = times(local1, 1.0);
  }
  // 372 精爱味觉（AM `ERB/TRAIN/EVENT_SHOOT.ERB:1910-1948` / eraYM `SOURCE_CHECK.ERB:920-965`）：
  // 中毒充足源转化的恭顺 UP:4 与欲情 UP:5 ×1.80
  if (era.get(`talent:${cid}:372`) || tal(372)) {
    local0 = times(local0, 1.8);
    local1 = times(local1, 1.8);
  }
  add_up(4, local0);
  add_up(5, local1);
}

// source_check_up_dirty：不洁 → 反感 + 不快
function source_check_up_dirty() {
  let local0 = src(8);
  let local1 = src(8);
  const level = abl(10);
  if (level === 0) {
    local0 = times(local0, 0.6);
    local1 = times(local1, 1.0);
  } else if (level === 1) {
    local0 = times(local0, 0.4);
    local1 = times(local1, 0.8);
  } else if (level === 2) {
    local0 = times(local0, 0.25);
    local1 = times(local1, 0.6);
  } else if (level === 3) {
    local0 = times(local0, 0.1);
    local1 = times(local1, 0.3);
  } else if (level === 4) {
    local0 = times(local0, 0.0);
    local1 = times(local1, 0.1);
  } else {
    local0 = times(local0, 0.0);
    local1 = times(local1, 0.0);
  }
  // 372 精爱味觉（AM `EVENT_SHOOT.ERB:1925` / eraYM `SOURCE_CHECK.ERB:950`）：不洁产生的反感/不快 ×0.20（射精回合清零并转欲情）
  if (era.get(`talent:${cid}:372`) || tal(372)) {
    if (tflag(0) || tflag(1) || tflag(2) || tflag(9)) {
      local0 = 0;
      local1 = 0;
      add_up(5, 1200);
    } else {
      local0 = times(local0, 0.2);
      local1 = times(local1, 0.2);
    }
  }
  // 378 精神洁癖（AM `STAIN.ERB:360-420` / eraYM `SOURCE_CHECK.ERB:970-1010`）：不洁产生的反感 ×1.40、不快 ×1.80
  if (era.get(`talent:${cid}:378`) || tal(378)) {
    local0 = times(local0, 1.4);
    local1 = times(local1, 1.8);
  }
  add_up(11, local0); // PALAM:反感
  add_up(12, local1); // PALAM:不快
}

// source_check_up_moist / desire / like / anti（各自单行）
function source_check_up_moist() {
  add_up(3, src(10)); // 液体追加 → 润滑
  // 【2026-10-22 操作者口径 B：打通两轴】
  //   AM 侧没有「润滑」这一档（`CSV/Palam.csv` 只有 20 Ｖ潤 / 21 Ａ潤 /
  //   22 Ｐ潤），AM 移植指令喂的是 `source:19 Ｖ液体` / `source:20 Ａ液体`；
  //   而魔王原版指令（蠕虫 com11、肛门虫 com13、玩具系）的干湿判定读
  //   `palam:3`。结果就是「干了一堆 AM 指令、回来做原版指令仍被判润滑不足」。
  //   这里把两条按孔液体 **按 50% 折算**进老轴 —— 单向（只 V/A→3，不反向），
  //   所以不会两轴互相放大；UI 也不用动，涨的还是那条「润滑」。
  add_up(3, times(src(19) + src(20), 0.5));
}
function source_check_up_desire() {
  add_up(5, src(11)); // 欲情追加 → 欲情
}
function source_check_up_like() {
  add_up(4, src(16)); // 恭顺追加 → 恭顺
}
// source_check_up_anti：反感追加 → 反感。manual 路径的调用被
// 注释掉（"自动调教的反感"），只有 AUTO 路径
// 真正调用
function source_check_up_anti() {
  add_up(11, src(15)); // 反感追加 → 反感
}

// source_check_up_flasher：露出 → 欲情 + 耻情 + 反感
function source_check_up_flasher() {
  if (tal(35)) {
    set_src(12, times(src(12), 2.0)); // 害羞
  }
  if (tal(36)) {
    set_src(12, times(src(12), 0.5)); // 不知羞耻
  }
  // 润滑增量的 50% 并进露出源（扣除液体追加与 V/A 润滑液折算的部分）
  const added_liquid = src(10) + times(src(19) + src(20), 0.5);
  set_src(12, src(12) + idiv(Math.max(0, up(3) - added_liquid), 2));

  let local0 = src(12);
  let local1 = src(12);
  let local2 = src(12);
  // 露出癖阶梯（欲情 / 反感）
  const EX_LADDER = [
    [0, [0.0, 1.0]],
    [1, [0.1, 0.9]],
    [2, [0.2, 0.7]],
    [3, [0.4, 0.5]],
    [4, [0.6, 0.3]],
    [5, [0.8, 0.1]],
  ];
  const [e0, e2] = abl(17) >= 6 ? [1.0, 0.0] : EX_LADDER[abl(17)][1];
  local0 = times(local0, e0);
  local2 = times(local2, e2);
  // 耻情衰减（一度に恥を掻けば掻くほど）
  const p8 = palam(8);
  if (p8 < PALAMLV[1]) {
    local1 = times(local1, 1.0);
  } else if (p8 < PALAMLV[2]) {
    local1 = times(local1, 0.9);
  } else if (p8 < PALAMLV[3]) {
    local1 = times(local1, 0.7);
  } else if (p8 < PALAMLV[4]) {
    local1 = times(local1, 0.5);
  } else {
    local1 = times(local1, 0.3);
  }
  // 顺从阶梯削反感
  const level = abl(10);
  if (level === 0) {
    local2 = times(local2, 0.5);
  } else if (level === 1) {
    local2 = times(local2, 0.3);
  } else if (level === 2) {
    local2 = times(local2, 0.15);
  } else if (level === 3) {
    local2 = times(local2, 0.05);
  } else {
    local2 = times(local2, 0.0);
  }
  // 355 娇喘体质（AM `ERB/TRAIN/SETFLAG_EVENT.ERB:4082-4095` / eraYM `SOURCE_CHECK.ERB:1120-1140`）：
  // 露出与娇喘羞耻使露出源转化的欲情 UP:5 与耻情 UP:8 ×1.30
  if (era.get(`talent:${cid}:355`) || tal(355)) {
    local0 = times(local0, 1.3);
    local1 = times(local1, 1.3);
  }
  add_up(5, local0);
  add_up(8, local1); // PALAM:耻情
  add_up(11, local2);
}

// source_check_up_submit：屈从 → 抑鬱 + 屈服
function source_check_up_submit() {
  let local0 = src(13);
  let local1 = src(13);
  const level = abl(10);
  const SUBMIT_L0 = [
    [0, 0.12],
    [1, 0.1],
    [2, 0.05],
    [3, 0.02],
    [4, 0.0],
    [5, 0.0],
    [6, 0.0],
  ];
  const SUBMIT_L1 = [
    [0, 0.5],
    [1, 0.8],
    [2, 1.0],
    [3, 1.1],
    [4, 1.2],
    [5, 1.3],
    [6, 1.4],
  ];
  if (level <= 6) {
    local0 = times(local0, SUBMIT_L0[level][1]);
    local1 = times(local1, SUBMIT_L1[level][1]);
  } else {
    local0 = times(local0, 0.0);
    local1 = times(local1, 1.5);
  }
  // 兽奸中毒阶梯
  const BEST_LADDER = [1.0, 1.1, 1.2, 1.5, 2.0, 3.0];
  local1 = times(local1, abl(39) >= 6 ? 4.0 : BEST_LADDER[abl(39)]);
  add_up(13, local0);
  add_up(6, local1); // PALAM:屈服
}

// source_check_up_deviate：逸脱 → 反感
function source_check_up_deviate() {
  if (tal(23)) {
    set_src(14, times(src(14), 0.3)); // 好奇心
  }
  if (tal(24)) {
    set_src(14, times(src(14), 3.0)); // 保守的
  }
  let local0 = src(14);
  const level = abl(10);
  if (level === 0) {
    local0 = times(local0, 1.0);
  } else if (level === 1) {
    local0 = times(local0, 0.8);
  } else if (level === 2) {
    local0 = times(local0, 0.7);
  } else if (level === 3) {
    local0 = times(local0, 0.4);
  } else if (level === 4) {
    local0 = times(local0, 0.2);
  } else {
    local0 = times(local0, 0.0);
  }
  const D_LADDER = [0.9, 0.7, 0.5, 0.3, 0.1];
  local0 = abl(11) >= 5 ? times(local0, 0.0) : times(local0, D_LADDER[abl(11)]);
  add_up(11, local0);
}

// —— UP_TALENT 两函数（SUB1:691-1086）：素质对 UP 的乘算 ——

// up_talent_cva_check：快乐系（UP 0/1/2/14）
function up_talent_cva_check() {
  if (era.get(`tequip:${cid}:21`)) {
    // 媚药
    set_up(0, times(up(0), 2.0));
    set_up(1, times(up(1), 2.0));
    set_up(2, times(up(2), 2.0));
    set_up(14, times(up(14), 2.0));
  }
  if (era.get(`tequip:${cid}:22`)) {
    // 利尿剂
    set_up(0, times(up(0), 0.7));
    set_up(1, times(up(1), 0.7));
    set_up(2, times(up(2), 0.7));
    set_up(14, times(up(14), 0.7));
  }
  if (passout_state.get(cid) > 0) {
    // 失神中
    set_up(0, times(up(0), 0.2));
    set_up(1, times(up(1), 0.2));
    set_up(2, times(up(2), 0.2));
    set_up(14, times(up(14), 0.2));
  }
  if (tal(20)) {
    // 克制
    set_up(0, times(up(0), 0.3));
    set_up(1, times(up(1), 0.5));
    set_up(2, times(up(2), 0.7));
    set_up(14, times(up(14), 0.3));
  }
  if (tal(122)) {
    // 男人
    set_up(2, times(up(2), 1.3));
  }
  if (tal(272)) {
    // 性豪
    set_up(0, times(up(0), 1.2));
    set_up(1, times(up(1), 1.2));
    set_up(2, times(up(2), 1.2));
    set_up(14, times(up(14), 1.2));
  }
  // 354 易绝顶（AM `ERB/TRAIN/SOURCE.ERB:904-912` / eraYM `ERB/TRAIN_MAIN/SOURCE_CHECK.ERB:1410-1425`）：
  // 五轴快感（阴核0/私处1/肛门2/乳房14/尿道16）增量 ×1.35
  if (era.get(`talent:${cid}:354`) || tal(354)) {
    set_up(0, times(up(0), 1.35));
    set_up(1, times(up(1), 1.35));
    set_up(2, times(up(2), 1.35));
    set_up(14, times(up(14), 1.35));
    set_up(16, times(up(16), 1.35));
    set_up(17, times(up(17), 1.35));
  }
  // 379 闷骚禁欲（AM `ERB/TRAIN/SOURCE.ERB:880-902` / eraYM `ERB/TRAIN_MAIN/SOURCE_CHECK.ERB:1380-1408`）：
  // 欲情未满 Lv3(<3000)时咬唇死撑压抑快感 ×0.85；欲情达 Lv3(>=3000)决堤后五轴快感反扑暴涨 ×1.40
  if (era.get(`talent:${cid}:379`) || tal(379)) {
    if (palam(5) + up(5) >= PALAMLV[3]) {
      set_up(0, times(up(0), 1.4));
      set_up(1, times(up(1), 1.4));
      set_up(2, times(up(2), 1.4));
      set_up(14, times(up(14), 1.4));
      set_up(16, times(up(16), 1.4));
    } else {
      set_up(0, times(up(0), 0.85));
      set_up(1, times(up(1), 0.85));
      set_up(2, times(up(2), 0.85));
      set_up(14, times(up(14), 0.85));
      set_up(16, times(up(16), 0.85));
    }
  }
  // 355 娇喘体质（AM `ERB/TRAIN/SETFLAG_EVENT.ERB:4082-4095`）：
  // 获得快感时无法抑制甜腻喘息，自动将五轴快感总和的 20% 追加至欲情(UP:5)、16.7% 追加至耻情(UP:8)
  if (era.get(`talent:${cid}:355`) || tal(355)) {
    const pls_sum = up(0) + up(1) + up(2) + up(14) + up(16) + up(17);
    if (pls_sum > 0) {
      set_up(5, up(5) + idiv(pls_sum, 5));
      set_up(8, up(8) + idiv(pls_sum, 6));
    }
  }
}

// up_talent_check（尾接妊娠恐怖与反抗刻印段）：全量逐字（TEQUIP/TFLAG/target 读取，
// 未落表的键读 0 自然跳过）
function up_talent_check() {
  if (era.get(`tequip:${cid}:21`)) {
    set_up(4, times(up(4), 1.2));
    set_up(5, times(up(5), 2.0));
    set_up(6, times(up(6), 1.2));
    set_up(11, times(up(11), 0.75));
    set_up(12, times(up(12), 0.5));
  }
  if (era.get(`tequip:${cid}:22`)) {
    set_up(4, times(up(4), 0.8));
    set_up(5, times(up(5), 1.5));
    set_up(6, times(up(6), 0.8));
    set_up(11, times(up(11), 0.5));
    set_up(12, times(up(12), 1.2));
    set_up(13, times(up(13), 1.5));
    set_up(15, times(up(15), 1.2));
  }
  if (passout_state.get(cid) > 0) {
    set_up(4, times(up(4), 0.5));
    set_up(5, times(up(5), 0.75));
    set_up(6, times(up(6), 0.1));
    set_up(8, times(up(8), 0.1));
    set_up(10, times(up(10), 0.0));
    set_up(11, times(up(11), 0.0));
    set_up(12, times(up(12), 0.1));
    set_up(13, times(up(13), 0.0));
  }
  if (tal(10)) {
    set_up(10, times(up(10), 2.0));
    set_up(11, times(up(11), 0.5));
    set_up(13, times(up(13), 0.25));
  }
  if (tal(11)) {
    set_up(4, times(up(4), 0.25));
    set_up(5, times(up(5), 0.5));
    set_up(11, times(up(11), 1.5));
  }
  if (tal(12)) {
    set_up(4, times(up(4), 0.3));
    set_up(5, times(up(5), 0.75));
    set_up(10, times(up(10), 0.8));
    set_up(11, times(up(11), 2.0));
    set_up(13, times(up(13), 2.0));
  }
  if (tal(13)) {
    set_up(4, times(up(4), 2.0));
    set_up(11, times(up(11), 0.6));
  }
  if (tal(14)) {
    set_up(11, times(up(11), 0.3));
  }
  if (tal(15)) {
    set_up(6, times(up(6), 0.5));
    set_up(10, times(up(10), 0.6));
    set_up(11, times(up(11), 1.2));
  }
  if (tal(17)) {
    set_up(6, times(up(6), 2.0));
    set_up(10, times(up(10), 1.5));
    set_up(11, times(up(11), 0.8));
  }
  if (tal(21)) {
    set_up(4, times(up(4), 0.5));
    set_up(5, times(up(5), 0.5));
    set_up(6, times(up(6), 0.5));
    set_up(10, times(up(10), 0.8));
    set_up(11, times(up(11), 0.8));
  }
  if (tal(22)) {
    for (const k of [4, 5, 6, 8, 10, 11, 12, 13]) {
      set_up(k, times(up(k), 0.6));
    }
  }
  if (tal(23)) {
    set_up(7, times(up(7), 1.2));
  }
  if (tal(24)) {
    set_up(7, times(up(7), 0.8));
  }
  if (tal(25)) {
    set_up(13, times(up(13), 0.3));
  }
  if (tal(26)) {
    set_up(13, times(up(13), 2.5));
  }
  if (tal(32)) {
    set_up(5, times(up(5), 0.5));
    set_up(11, times(up(11), 2.0));
    set_up(13, times(up(13), 1.5));
  }
  if (tal(33)) {
    set_up(5, times(up(5), 2.0));
    set_up(6, times(up(6), 2.0));
  }
  if (tal(34)) {
    set_up(5, times(up(5), 0.5));
    set_up(11, times(up(11), 2.0));
  }
  if (tal(40)) {
    set_up(10, times(up(10), 2.0));
    set_up(11, times(up(11), 1.5));
  }
  if (tal(41)) {
    set_up(10, times(up(10), 0.5));
    set_up(11, times(up(11), 0.75));
  }
  if (tal(50)) {
    set_up(7, times(up(7), 2.0));
  }
  if (tal(51)) {
    set_up(7, times(up(7), 0.5));
  }
  if (tal(63)) {
    set_up(6, times(up(6), 2.0));
  }
  if (tal(70)) {
    set_up(5, times(up(5), 2.0));
  }
  if (tal(71)) {
    set_up(5, times(up(5), 0.5));
  }
  if (tal(85) && era_flag.assiplay === 0) {
    set_up(4, times(up(4), 1.2));
    set_up(6, times(up(6), 2.0));
    set_up(11, times(up(11), 0.5));
    set_up(12, times(up(12), 0.5));
  }
  if (tal(86)) {
    set_up(6, times(up(6), 4.0));
    set_up(11, times(up(11), 0.5));
  }
  if (ptal(93)) {
    set_up(10, times(up(10), 2.0));
    set_up(11, times(up(11), 0.5));
  }
  if (ptal(374)) {
    set_up(6, times(up(6), 1.4));
    set_up(10, times(up(10), 1.4));
    set_up(11, times(up(11), 0.6));
  }
  if (tal(360)) {
    // 恶堕柔顺
    set_up(4, times(up(4), 1.25));
    set_up(11, times(up(11), 0.65));
    set_up(13, times(up(13), 0.65));
  }
  if (era.get(`talent:${cid}:357`) || tal(357)) {
    // 357 芳醇体香：恭顺与欲情 +20%，反感 -20%
    set_up(4, times(up(4), 1.2));
    set_up(5, times(up(5), 1.2));
    set_up(11, times(up(11), 0.8));
  }
  if (era_flag.assi > 0 && (era.get(`talent:${era_flag.assi}:357`) || 0) !== 0) {
    // 助手持有 357 芳醇体香：目标欲情 +15%
    set_up(5, times(up(5), 1.15));
  }
  if (era.get(`talent:${cid}:359`) || tal(359)) {
    // 359 魔性媚音：恭顺与欲情 +20%
    set_up(4, times(up(4), 1.2));
    set_up(5, times(up(5), 1.2));
  }
  if (era.get(`talent:${cid}:383`) || tal(383)) {
    // 383 童颜：耻情 +15%
    set_up(8, times(up(8), 1.15));
  }
  if (tal(377)) {
    // 狂信者：信仰未破(>=30)时抗拒极强，信仰崩坏(<30)后屈服翻倍
    const faith_val = era.get(`cflag:${cid}:152`) ?? 50;
    if (faith_val < 30) {
      set_up(6, times(up(6), 2.0));
      set_up(5, times(up(5), 1.5));
      set_up(11, times(up(11), 0.5));
    } else {
      set_up(4, times(up(4), 0.4));
      set_up(6, times(up(6), 0.4));
      set_up(11, times(up(11), 1.6));
    }
  }
  // 371 接吻魔（AM `ERB/COMF/COMF6_キス.ERB:85-118` / eraYM `SOURCE_CHECK.ERB:740-775`）：
  // 伴随情爱或亲吻动作时，反感 UP:11 与不快 UP:12 ×0.60
  if ((era.get(`talent:${cid}:371`) || tal(371)) && (src(3) > 0 || era_flag.selectcom === 6)) {
    set_up(11, times(up(11), 0.6));
    set_up(12, times(up(12), 0.6));
  }
  // 378 精神洁癖（AM `ERB/TRAIN/STAIN.ERB:360-420` / eraYM `ERB/TRAIN_MAIN/SOURCE_CHECK.ERB:970-1010`）：
  // 不快 UP:12 ×1.80、反感 UP:11 ×1.40；当耻情达 Lv3(>=3000)圣洁破防时，屈服 UP:6 ×1.60
  if (era.get(`talent:${cid}:378`) || tal(378)) {
    set_up(12, times(up(12), 1.8));
    set_up(11, times(up(11), 1.4));
    if (palam(8) + up(8) >= PALAMLV[3]) {
      set_up(6, times(up(6), 1.6));
    }
  }
  // 379 闷骚禁欲（AM `ERB/TRAIN/SOURCE.ERB:880-902` / eraYM `ERB/TRAIN_MAIN/SOURCE_CHECK.ERB:1380-1408`）：
  // 欲情未满 Lv3 时反感 UP:11 ×1.20；欲情达 Lv3(>=3000)决堤后欲情 UP:5 ×1.35、耻情 UP:8 ×1.30
  if (era.get(`talent:${cid}:379`) || tal(379)) {
    if (palam(5) + up(5) >= PALAMLV[3]) {
      set_up(5, times(up(5), 1.35));
      set_up(8, times(up(8), 1.3));
    } else {
      set_up(11, times(up(11), 1.2));
    }
  }
  // 380 虚张声势（AM `ERB/TRAIN/SOURCE.ERB:720-752` / eraYM `ERB/TRAIN_MAIN/SOURCE_CHECK.ERB:1520-1555`）：
  // 常态嘴硬（恭顺 ×0.75、反感 ×1.25）；一旦承受苦痛/恐怖(>=500)或强快感绝顶破防，屈服 UP:6 ×1.50、恐怖 UP:10 ×1.40、反感 ×0.60
  if (era.get(`talent:${cid}:380`) || tal(380)) {
    if (
      up(9) >= 500 ||
      up(10) >= 500 ||
      up(0) + palam(0) >= PALAMLV[4] ||
      up(1) + palam(1) >= PALAMLV[4] ||
      up(2) + palam(2) >= PALAMLV[4] ||
      up(14) + palam(14) >= PALAMLV[4]
    ) {
      set_up(6, times(up(6), 1.5));
      set_up(10, times(up(10), 1.4));
      set_up(11, times(up(11), 0.6));
    } else {
      set_up(4, times(up(4), 0.75));
      set_up(11, times(up(11), 1.25));
    }
  }
  if (tal(381)) {
    // 心智壁垒
    set_up(4, times(up(4), 0.6));
    set_up(6, times(up(6), 0.5));
  }
  if (tal(382)) {
    // 依存体质：屈服刻印>=2或恐怖高涨时病态依附
    if ((era.get(`mark:${cid}:2`) || 0) >= 2 || palam(10) + up(10) >= PALAMLV[3]) {
      set_up(4, times(up(4), 1.6));
      set_up(6, times(up(6), 1.5));
      set_up(11, times(up(11), 0.5));
    }
  }
  if (tal(376)) {
    // 魔界傀儡：失去自主抗拒，反感/不快/抑郁归零
    set_up(4, times(up(4), 1.5));
    set_up(6, times(up(6), 1.5));
    set_up(11, 0);
    set_up(12, 0);
    set_up(13, 0);
  }
  if (tal(272)) {
    set_up(5, times(up(5), 1.2));
  }
  if (tal(271)) {
    set_up(5, times(up(5), 1.2));
    set_up(3, times(up(3), 1.2));
  }
  // 膣内射精による妊娠への恐怖：TFLAG:2 && SELECTCOM ∈ 体位组——爱抚
  //（SELECTCOM 0）不达，体位票实现时随指令实现（此处照写条件）
  if (tflag(2) && [20, 21, 22, 23, 34].includes(era_flag.selectcom || 0)) {
    if (
      era_flag.assiplay === 0 &&
      !era.get(`tequip:${cid}:35`) &&
      tflag(2) &&
      !tal(85)
    ) {
      set_up(10, times(up(10), 2.0));
    } else if (
      era_flag.assi > 0 &&
      era_flag.assiplay &&
      !era.get(`tequip:${era_flag.assi}:36`)
    ) {
      const relation = era.get(`relation:${cid}:${era_flag.assi}`) || 0;
      if (relation < 200) {
        set_up(10, times(up(10), 2.0));
      }
    }
  }
  // 反抗刻印（MARK:3）
  const mark3 = era.get(`mark:${cid}:3`) || 0;
  if (mark3 === 3) {
    set_up(4, times(up(4), 0.1));
  } else if (mark3 === 2) {
    set_up(4, times(up(4), 0.4));
  } else if (mark3 === 1) {
    set_up(4, times(up(4), 0.7));
  }
}

// —— 绝顶（ex_check_up） ——

// DOWN 只在本回合 PALAM_UP_CHECK 里消费，用局部对象承载（ere 无 down 表）
const down_map = new Map();
const down = (k) => down_map.get(k) || 0;
const set_down = (k, v) => down_map.set(k, v);

// ecst_check：绝顶强度的快照
function ecst_check(arg) {
  game.system.绝顶强度 = arg;
}

async function ex_check_up() {
  let ex_c = 0;
  let ex_v = 0;
  let ex_a = 0;
  let ex_b = 0;
  let ex_f = 0;
  // 【本移植新增】尿道绝顶。AM 的对应轴是 `EX:尿道絶頂`；本移植在尿道系
  // 落地时新加了 `PALAM:16 尿道`，故这里照 `ex_b`/`ex_f` 的同款形状补一路。
  let ex_u = 0;
  let ex_m = 0;
  const Lv4 = PALAMLV[4]; // 10000

  // AM `SOURCE.ERB:856-881` 的绝顶回落（**数值逐档照搬**，2026-10-16 ⑦ N8-007 修）
  //
  // AM 原文：
  //     SELECTCASE NOW_PALAM(轴)
  //     CASE IS >= 100000 → NAME_EX = 5 ; CDOWN = 100000
  //     CASE IS >= 60000  → NAME_EX = 4 ; CDOWN = 60000
  //     CASE IS >= 30000  → NAME_EX = 3 ; CDOWN = 30000
  //     CASE IS >= 20000  → NAME_EX = 2 ; CDOWN = 20000
  //     CASE IS >= 10000  → NAME_EX = 1 ; CDOWN = 10000
  //     ENDSELECT
  //     ;CDOWNを引いても1万以上ある場合は、1万未満になるように調整する
  //     SIF NOW_PALAM - CDOWN >= 10000 && NOWEX:NAME_EX
  //         CDOWN = NOW_PALAM - 10000 + 1000*NAME_EX
  //
  // ⇒ **五档**，阈值 = `PALAMLV[4]`(=10000) 的 **1/2/3/6/10 倍**；`CDOWN` **等于该档阈值**；
  //   后调整是 `NOW − 10000 + 1000*档`。
  //
  // ⚠ **移植侧原先的四处偏差**（验证者订正过）✗：
  //   档数 4（AM 5）、阈值 Lv4×`1/2/8/32`（AM ×`1/2/3/6/10`；
  //   顶档 320000 **超过** AM 的最高档 100000）、`CDOWN = 阈值 − 1000`（AM `= 阈值`）、
  //   后调整 `NOW − Lv4 + 1`（AM `NOW − 10000 + 1000*档`）。本段已按 AM 逐条改正。
  //
  // ⚠ **一处保留的差异（记档）**：**显示档位**仍用本作的 4 档（1/2/4/9，
  //   「普通/强/超/最强」）—— 那是**魔王自己的口上阶梯**（`ecst_check` 的绝顶强度值
  //   被大量口上消费，改档值会波及口上域）。
  //   故 AM 的第 4、5 档（60000 / 100000）**都映射到本作顶档 9** ——
  //   **回落量（CDOWN）仍按 AM 的档分别取**，这正是验证者点名的真实差异所在。
  // 354 易绝顶（AM `ERB/TRAIN/SOURCE.ERB:904-912` / eraYM `SOURCE_CHECK.ERB:1410-1425`）：
  // 强绝顶(2档)/超绝顶(4档)阈值下调 20%（20000→16000，30000→24000）
  const easy_ecst = (era.get(`talent:${cid}:354`) || tal(354)) ? 1 : 0;
  const lv_2 = easy_ecst ? Math.floor(Lv4 * 1.6) : Lv4 * 2;
  const lv_3 = easy_ecst ? Math.floor(Lv4 * 2.4) : Lv4 * 3;
  const check_part = (up_id, palam_id, names) => {
    const total = up(up_id) + palam(palam_id);
    let grade = 0;
    if (total >= Lv4 * 10) {
      grade = 9;
      set_down(up_id, Lv4 * 10);
    } else if (total >= Lv4 * 6) {
      grade = 9;
      set_down(up_id, Lv4 * 6);
    } else if (total >= lv_3) {
      grade = 4;
      set_down(up_id, Math.min(total, Lv4 * 3));
    } else if (total >= lv_2) {
      grade = 2;
      set_down(up_id, Math.min(total, Lv4 * 2));
    } else if (total >= Lv4) {
      grade = 1;
      set_down(up_id, Lv4);
    }
    if (grade > 0) {
      era.print(names[grade]);
    }
    // AM `:874-875` 的后调整：扣完 CDOWN 仍 ≥ 1 万 ⇒ 压到 1 万以下
    //   `CDOWN = NOW − 10000 + 1000*档`（本作按 AM 的档位量级取 1000×档值）
    if (grade > 0 && total - down(up_id) >= Lv4) {
      set_down(up_id, total - Lv4 + 1000 * grade);
    }
    return grade;
  };

  ex_c = check_part(0, 0, {
    1: tal(122) ? '阴茎绝顶' : '阴蒂绝顶',
    2: tal(122) ? '强阴茎绝顶' : '强阴蒂绝顶',
    4: tal(122) ? '超阴茎绝顶' : '超阴蒂绝顶',
    9: tal(122) ? '最强阴茎绝顶' : '最强阴蒂绝顶',
  });
  // AM `SOURCE.ERB:876-881`：`CASE "快Ｃ" → SIF CDOWN && PENIS(TARGET) → CDOWN = NOW_PALAM`
  //   ⇒ **目标自己有阴茎时，Ｃ绝顶把快Ｃ直接清零**（对应本作 `PALAM:0 阴核`）。
  //   `PENIS(TARGET)` → 本作 `tal(cid, 121) 男人 || tal(cid, 122) 扶她`
  //   （与 `com-sex.js` 的 `able152` 等处的玩家侧判定同一套标记）。
  if (ex_c > 0 && (tal(cid, 121) || tal(cid, 122))) {
    set_down(0, up(0) + palam(0));
  }
  ex_v = check_part(1, 1, {
    1: '私处绝顶',
    2: '强私处绝顶',
    4: '超私处绝顶',
    9: '最强私处绝顶',
  });
  ex_a = check_part(2, 2, {
    1: '肛门绝顶',
    2: '强肛门绝顶',
    4: '超肛门绝顶',
    9: '最强肛门绝顶',
  });
  ex_b = check_part(14, 14, {
    1: '乳房绝顶',
    2: '强乳房绝顶',
    4: '超乳房绝顶',
    9: '最强乳房绝顶',
  });
  // 绝顶Ｆ（局部）：名称是 CSTR:7 的癖好名（原版 eraMaou 自由局部调教）
  const fetish = era.get(`cstr:${cid}:7`) || '局部';
  ex_f = check_part(15, 15, {
    1: `${fetish}绝顶`,
    2: `强${fetish}绝顶`,
    4: `超${fetish}绝顶`,
    9: `最强${fetish}绝顶`,
  });
  // 【本移植新增】尿道绝顶：源轴为 `PALAM:16 尿道`（com-urethra.js 写入），EX 下标取 7。
  ex_u = check_part(16, 16, {
    1: '尿道绝顶',
    2: '强尿道绝顶',
    4: '超尿道绝顶',
    9: '最强尿道绝顶',
  });
  // 【eraAM 口部独立轴】口部绝顶：源轴为 `PALAM:17 口部`（source-oral.js 写入），EX 下标取 8。
  ex_m = check_part(17, 17, {
    1: '口部绝顶',
    2: '强口部绝顶',
    4: '超口部绝顶',
    9: '最强口部绝顶',
  });

  ecst_check(ex_c + ex_v + ex_a + ex_b + ex_f + ex_u + ex_m);
  // 精饮绝顶（J6 真身，system/train/seiin.js；TFLAG:0 口内射精由
  // 奉仕系指令置位——J12 前游玩不可达，检查自守）
  await seiin_start();

  // 多重绝顶的倍率与宣告（组数分档：五重 12 倍 / 四重 8 倍 / 三重 4 倍 / 双 2 倍）
  const parts = [
    ['C', ex_c],
    ['V', ex_v],
    ['A', ex_a],
    ['B', ex_b],
    ['F', ex_f],
  ];
  const active = parts.filter(([, v]) => v > 0);
  if (active.length === 5) {
    era.print('五 重 绝 顶');
    era.print('（各自获得12倍宝珠）');
    [ex_c, ex_v, ex_a, ex_b, ex_f] = [ex_c, ex_v, ex_a, ex_b, ex_f].map(
      (v) => v * 12,
    );
  } else if (active.length === 4) {
    era.print('四 重 绝 顶');
    era.print('（各自获得8倍宝珠）');
    [ex_c, ex_v, ex_a, ex_b, ex_f] = [ex_c, ex_v, ex_a, ex_b, ex_f].map(
      (v) => v * 8,
    );
  } else if (active.length === 3) {
    const names = {
      C: clitoris_name(),
      V: '私处',
      A: '肛门',
      B: '乳房',
      F: fetish,
    };
    const label = active.map(([k]) => names[k]).join('、');
    era.print(`${label}绝顶`);
    era.print('（各自获得4倍宝珠）');
    [ex_c, ex_v, ex_a, ex_b, ex_f] = [ex_c, ex_v, ex_a, ex_b, ex_f].map(
      (v) => v * 4,
    );
  } else if (active.length === 2) {
    const names = {
      C: clitoris_name(),
      V: '私处',
      A: '肛门',
      B: '乳房',
      F: fetish,
    };
    const label = active.map(([k]) => names[k]).join('、');
    era.print(`${label}绝顶`);
    era.print('（各自获得2倍宝珠）');
    [ex_c, ex_v, ex_a, ex_b, ex_f] = [ex_c, ex_v, ex_a, ex_b, ex_f].map(
      (v) => v * 2,
    );
  }

  // 绝顶的源与体力追加
  if (ex_c) {
    set_src(12, src(12) + 500 * ex_c);
    set_src(13, src(13) + 200 * ex_c);
    if (tal(230)) {
      add_lose(0, 10);
      add_lose(1, 5);
    } else {
      add_lose(0, 20);
      add_lose(1, 10);
    }
    if (ex_c >= 2 && tflag(200) < 1) {
      game.train.屈服刻印结算 = 1; // 屈服刻印１相当
    }
  }
  if (ex_v) {
    set_src(12, src(12) + 700 * ex_v);
    set_src(13, src(13) + 400 * ex_v);
    set_src(11, src(11) + 800 * ex_v);
    set_src(16, src(16) + 500 * ex_v);
    if (tal(232)) {
      add_lose(0, 20);
      add_lose(1, 10);
    } else {
      add_lose(0, 40);
      add_lose(1, 20);
    }
    if (ex_v === 1 && tflag(200) < 1) {
      game.train.屈服刻印结算 = 1;
    } else if (ex_v >= 2 && tflag(200) < 2) {
      game.train.屈服刻印结算 = 2;
    }
  }
  if (ex_a) {
    set_src(12, src(12) + 1200 * ex_a);
    set_src(13, src(13) + 4500 * ex_a);
    set_src(11, src(11) + 3500 * ex_a);
    set_src(16, src(16) + 1500 * ex_a);
    if (tal(233)) {
      add_lose(0, 30);
      add_lose(1, 15);
    } else {
      add_lose(0, 60);
      add_lose(1, 30);
    }
    if (tflag(200) < 3) {
      game.train.屈服刻印结算 = 3;
    }
  }
  if (ex_b) {
    set_src(12, src(12) + 500 * ex_b);
    set_src(13, src(13) + 200 * ex_b);
    if (tal(231)) {
      add_lose(0, 10);
      add_lose(1, 5);
    } else {
      add_lose(0, 20);
      add_lose(1, 10);
    }
    if (ex_b >= 2 && tflag(200) < 1) {
      game.train.屈服刻印结算 = 1;
    }
  }
  // 【本移植新增】尿道绝顶的源与体力追加。
  // 数值逐条抄自 AM `SOURCE.ERB:1156-1160` 的 `IF NOWEX:尿道絶頂` 段：
  //   `SOURCE:露出 += 1000 * NOWEX:尿道絶頂`
  //   `SOURCE:屈従 += 2000`，`SIF TALENT:尿道性感 → SOURCE:屈従 += 1000`
  // AM 那段没有 LOSEBASE（体力扣减在 SOURCE_INSERTION 里），故这里的
  // 40/20 取同族 `ex_v`（私处绝顶）的既有值，是**移植侧的标定**、不是 AM 原值。
  if (ex_u) {
    set_src(12, src(12) + 1000 * ex_u);
    set_src(13, src(13) + 2000);
    if (tal(332)) {
      set_src(13, src(13) + 1000);
    }
    add_lose(0, 40);
    add_lose(1, 20);
    if (ex_u >= 2 && tflag(200) < 2) {
      game.train.屈服刻印结算 = 2;
    }
  }

  if (ex_f) {
    set_src(12, src(12) + 1200 * ex_f);
    set_src(13, src(13) + 4500 * ex_f);
    set_src(11, src(11) + 3500 * ex_f);
    set_src(16, src(16) + 1500 * ex_f);
    add_lose(0, 60);
    add_lose(1, 30);
    if (tflag(200) < 3) {
      game.train.屈服刻印结算 = 3;
    }
  }

  // 绝顶による欲望ＬＶアップ（EX_L 阶梯）
  let ex_l = 0;
  if (ex_c || ex_b) {
    ex_l = 1;
  }
  if (ex_v) {
    ex_l = 2;
  }
  if (ex_a || (ex_c && ex_b && ex_v) || ex_c + ex_b + ex_v + ex_a >= 20) {
    ex_l = 3;
  }
  if ((ex_c && ex_b && ex_v && ex_a) || ex_c + ex_b + ex_v + ex_a >= 36) {
    ex_l = 4;
  }
  if (ex_c + ex_b + ex_v + ex_a >= 72) {
    ex_l = 5;
  }
  if (ex_c + ex_b + ex_v + ex_a >= 288) {
    ex_l = 10;
  }
  if (tal(20) || tal(27)) {
    ex_l -= 1; // 自制心 / 一線越えない
  }
  if (abl(11) < ex_l) {
    chara(cid).system.欲望 = ex_l;
    era.print(`获得${era.get(`ablname:11`) ?? ''}Lv${ex_l}`);
    if (ex_l >= 3) {
      yokubo_up_check(cid);
    }
  }

  if (ex_m) {
    set_src(12, src(12) + 500 * ex_m);
    set_src(13, src(13) + 300 * ex_m);
    if (tal(353)) {
      add_lose(0, 10);
      add_lose(1, 5);
    } else {
      add_lose(0, 20);
      add_lose(1, 10);
    }
    if (ex_m >= 2 && tflag(200) < 1) {
      game.train.屈服刻印结算 = 1;
    }
  }

  // 防御真机未初始化的 ex 槽位被 nextTurnInTrain 累加为 NaN
  for (const k of [0, 1, 2, 3, 4, 5, 6, 7, 8, 13, 17]) {
    if (!Number.isFinite(era.get(`ex:${cid}:${k}`))) {
      era.set(`ex:${cid}:${k}`, 0);
    }
  }
  // NOWEX 只写不并（ex 合并留给引擎的 nextTurnInTrain，见文件头）
  era.set(`nowex:${cid}:0`, ex_c);
  era.set(`nowex:${cid}:1`, ex_v);
  era.set(`nowex:${cid}:2`, ex_a);
  era.set(`nowex:${cid}:3`, ex_b);
  era.set(`nowex:${cid}:4`, ex_f);
  era.set(`nowex:${cid}:7`, ex_u); // 【本移植新增】EX:7 尿道绝顶
  era.set(`nowex:${cid}:8`, ex_m); // 【eraAM 口部轴】EX:8 口部绝顶
  if (cid > 0) {
    const round_ex_sum = ex_c + ex_v + ex_a + ex_b + ex_f + ex_u + ex_m;
    if (round_ex_sum > 0) {
      era.set('tflag:189', (era.get('tflag:189') || 0) + round_ex_sum);
    }
  }

  // —— 【2026-10-29 拍板 A】连续绝顶 combo（AM `TRAIN/SETFLAG_EVENT.ERB:2196-2201`）——
  //   原文：
  //     IF NOWEX:ARG:絶頂数合計
  //         PALAM:ARG:連続絶頂COMBO数 += (NOWEX:ARG:Ｃ絶頂 + NOWEX:ARG:尿道絶頂 > 0)
  //             + (NOWEX:ARG:Ｖ絶頂 > 0) + (NOWEX:ARG:Ａ絶頂 > 0)
  //             + (NOWEX:ARG:Ｂ絶頂 > 0) + (NOWEX:ARG:Ｍ絶頂 > 0)
  //         EX:ARG:連続絶頂 = MAX(EX:ARG:連続絶頂, PALAM:ARG:連続絶頂COMBO数)
  //     ELSE
  //         PALAM:ARG:連続絶頂COMBO数 = 0
  //   ⇒ 数的是「本回合有几条**轴**在绝顶」（不是次数）：C 与尿道合算 1 轴，
  //     V／A／B／局部 各 1 轴，最多 5；本回合一次绝顶都没有就清零。
  //     本作 PALAM:33 = combo 本体、EX:17 = 峰值（不清零，珠结算的 BONUS 读它）。
  {
    const climax_total = ex_c + ex_v + ex_a + ex_b + ex_f + ex_u + ex_m;
    if (climax_total > 0) {
      const axes =
        (ex_c > 0 || ex_u > 0 ? 1 : 0) +
        (ex_v > 0 ? 1 : 0) +
        (ex_a > 0 ? 1 : 0) +
        (ex_b > 0 ? 1 : 0) +
        (ex_m > 0 || ex_f > 0 ? 1 : 0);
      const combo = (era.get(`palam:${cid}:33`) || 0) + axes;
      era.set(`palam:${cid}:33`, combo);
      if (combo > (era.get(`ex:${cid}:17`) || 0)) {
        era.set(`ex:${cid}:17`, combo);
      }
    } else {
      era.set(`palam:${cid}:33`, 0);
    }
  }
  // 绝顶经验（EXP:2）
  chara(cid).dungeon.绝顶经验 += ex_c + ex_v + ex_a + ex_b + ex_f + ex_u + ex_m;

  // ————————————————————————————————————————————————
  // 【本移植新增】尿道系的两条派生：快尿珠的累积 与 尿道性感的授予
  // ————————————————————————————————————————————————
  // —— ① 快尿珠（`juel:16 尿道`）的 BOUNS ——
  // 这是 AM 里 `JUEL:快尿` 的**唯一来源**，逐条抄自 `SOURCE.ERB:1197-1209`：
  //   `IF CHECK_ECST(TARGET) >= 2`（多重绝顶）
  //     `LOCAL = (CHECK_ECST - 1) * 1000`（用了媚药则 *100）
  //     `JUEL:快尿BOUNS += NOWEX:尿道絶頂 * LOCAL`
  // 魔王侧 `JUEL:快尿` 的对位物是 `juel:16`（PALAM:16 尿道 的珠——
  // 魔王的 juel 一律按 PALAM id 索引，见 dungeon-after.js 的 `juel:1/2/5/6/8/9`）。
  // 媚药的对应量取 `tequip:{cid}:51`（魔王 Train 51 = 媚药）。
  {
    const ecst_total = ex_c + ex_v + ex_a + ex_b + ex_f + ex_u;
    if (ecst_total >= 2 && ex_u > 0) {
      const bonus = era.get(`tequip:${cid}:51`)
        ? (ecst_total - 1) * 100
        : (ecst_total - 1) * 1000;
      era.add(`juel:${cid}:16`, ex_u * bonus);
    }
  }
  // —— ② 尿道性感的授予（AM 有两条路径，本移植两条都留）——
  //   `SOURCE.ERB:1328-1336`（调教中，主路径）：
  //     `IF TALENT:尿道性感 == 0 && COND("尿道性感フラグ") && NOWEX:Ｃ絶頂 + NOWEX:尿道絶頂`
  //   `ABLUP90_素質獲得.ERB:179-186`（菜单路径）：`ABL:尿道感覚 >= 1 && EXP:尿道経験 >= 5`
  // `COND("尿道性感フラグ")` 在魔王侧没有定义量，故主路径的触发条件取
  // 「本次出现了尿道绝顶」，再叠加菜单路径的经验门槛（两条路径的条件合并，
  // 效果一字不改：都是 `TALENT:尿道性感 = 1`）。
  if (!tal(332) && ex_u > 0 && (era.get(`exp:${cid}:67`) || 0) >= 5) {
    era.set(`talent:${cid}:332`, 1);
    era.print('……因为被玩弄尿道而绝顶，打开了新世界的大门');
    era.print('获得了【尿道性感】');
  }
  if (!tal(238) && ex_m > 0 && ((era.get(`exp:${cid}:22`) || 0) >= 20 || (era.get(`abl:${cid}:6`) || 0) >= 3)) {
    era.set(`talent:${cid}:238`, 1);
    era.print('……在唇舌与咽喉的阵阵快感中迎来了绝顶、彻底食髓知味');
    era.print('获得了【M性向】');
  }
}

// target_ejac_check：调教对象射精检查。检查 TALENT:121/122
// （扶她/男人）均为 0 时早退；未熟（TALENT:135）按随机波动修正、事后钳制在
// 2000 以内（`;RETURN 0` 已注释停用，未熟不早退，只改走随机修正）；
// 乘算级联（克制/接受快感/淫乱化/否定快感/媚药/利尿剂/安全套）后按
// BASE:2/MAXBASE:2 比值分大量射精/普通射精两档，各自结算 SOURCE:12/13
// （EXPLV 分档）、EXP、STAIN、TFLAG、NOWEX/EX。
function target_ejac_check() {
  if (!tal(121) && !tal(122)) {
    return;
  }
  const is_mijyuku = !!tal(135);
  const mijyuku = is_mijyuku
    ? Math.floor(Math.random() * 700) - Math.floor(Math.random() * 800) + 400
    : 0;
  const mijyuku_kenkai = chara(cid).train.射精槽; // BASE:2 早期快照，用于未熟钳制判定

  let local = up(0) + up(1) + up(2) + up(14) + up(16) + up(17);
  if (tal(20)) {
    // 克制
    local = idiv(local, 2);
  }
  if (tal(70)) {
    // 接受快感
    local = times(local, 1.2);
  }
  if (tal(76)) {
    // 淫乱化
    local = times(local, 1.1);
  }
  if (tal(71)) {
    // 否定快感
    local = times(local, 0.8);
  }
  if (era.get(`tequip:${cid}:21`)) {
    // 媚药
    local *= 2;
  }
  if (era.get(`tequip:${cid}:22`)) {
    // 利尿剂
    local = idiv(local, 2);
  }
  if (era.get(`tequip:${cid}:37`)) {
    // 调教对象安全套装着
    local = idiv(local, 2);
  }
  if (is_mijyuku) {
    local -= mijyuku;
  }

  local = 1000 + idiv(local - 1000, 2);
  let total = mijyuku_kenkai + local;
  if (is_mijyuku && mijyuku_kenkai < 2000 && total >= 2000) {
    era.print(
      `${era.get(`callname:${cid}:-1`) ?? ''}尚未成熟的${clitoris_name()}似乎渐渐有了感觉。`,
    );
  }
  if (is_mijyuku && mijyuku_kenkai >= 2000 && total <= 2000) {
    total = 2000;
  }

  const grade = settle_ejaculation_gauge(cid, total - mijyuku_kenkai);
  if (grade === 0) {
    return;
  }

  const callname = era.get(`callname:${cid}:-1`) ?? '';
  const exp3 = chara(cid).train.射精经验;
  if (grade === 2) {
    add_lose(0, 20);
    add_lose(1, 100);
    if (exp3 < EXPLV[1]) {
      set_src(12, src(12) + 20000);
      set_src(13, src(13) + 10000);
    } else if (exp3 < EXPLV[2]) {
      set_src(12, src(12) + 10000);
      set_src(13, src(13) + 8000);
    } else if (exp3 < EXPLV[3]) {
      set_src(12, src(12) + 7000);
      set_src(13, src(13) + 6000);
    } else if (exp3 < EXPLV[4]) {
      set_src(12, src(12) + 5000);
      set_src(13, src(13) + 4000);
    } else if (exp3 < EXPLV[5]) {
      set_src(12, src(12) + 3000);
      set_src(13, src(13) + 2000);
    } else {
      set_src(12, src(12) + 1800);
      set_src(13, src(13) + 1200);
    }

    era.print(`${callname}大量射精`);
    era.print('精液经验+1');
    era.print('射精经验+2');
    if (exp3 === 0 && !tal(122)) {
      chara(cid).dungeon.异常经验 += 1;
      era.print('异常经验+1');
    }
    chara(cid).dungeon.精液经验 += 1;
    chara(cid).train.射精经验 += 2;

    if (is_mijyuku) {
      chara(cid).dungeon.体力上限 -= 10;
      chara(cid).dungeon.气力上限 -= 30;
      add_lose(0, 50);
      add_lose(1, 100);
      era.print(`${callname}感到身体被掏空。`);
      era.print('体力上限下降了10。');
      era.print('气力上限下降了30。');
      if (chara(cid).dungeon.体力上限 < 600) {
        chara(cid).dungeon.体力上限 = 600;
      }
      if (chara(cid).dungeon.气力上限 < 100) {
        chara(cid).dungeon.气力上限 = 100;
      }
    }

    chara(cid).train.阴茎污渍 |= 4;

    game.system.对象射精 = 2;
    era.set(`nowex:${cid}:5`, (era.get(`nowex:${cid}:5`) || 0) + 1);
    chara(cid).system.喷乳绝顶 += 1; // EX:5（与 TARGET_MILK_CHECK 共用同一计数器）
  } else {
    add_lose(1, 40);
    if (exp3 < EXPLV[1]) {
      set_src(12, src(12) + 10000);
      set_src(13, src(13) + 5000);
    } else if (exp3 < EXPLV[2]) {
      set_src(12, src(12) + 5000);
      set_src(13, src(13) + 4000);
    } else if (exp3 < EXPLV[3]) {
      set_src(12, src(12) + 2500);
      set_src(13, src(13) + 2000);
    } else if (exp3 < EXPLV[4]) {
      set_src(12, src(12) + 1600);
      set_src(13, src(13) + 1400);
    } else if (exp3 < EXPLV[5]) {
      set_src(12, src(12) + 800);
      set_src(13, src(13) + 500);
    } else {
      set_src(12, src(12) + 200);
      set_src(13, src(13) + 250);
    }

    era.print(`${callname}射精`);
    era.print('射精经验+1');
    if (exp3 === 0 && !tal(122)) {
      chara(cid).dungeon.异常经验 += 1;
      era.print('异常经验+1');
    }
    chara(cid).train.射精经验 += 1;

    if (is_mijyuku) {
      chara(cid).dungeon.体力上限 -= 10;
      chara(cid).dungeon.气力上限 -= 10;
      add_lose(0, 10);
      add_lose(1, 40);
      era.print(`${callname}感到身体一阵空虚。`);
      era.print('体力和气力上限下降了10。');
    }

    chara(cid).train.阴茎污渍 |= 4;

    game.system.对象射精 = 1;
    era.set(`nowex:${cid}:6`, (era.get(`nowex:${cid}:6`) || 0) + 1);
    chara(cid).system.普通射精绝顶 += 1;
  }
}

// target_milk_check：调教对象喷乳检查。
// 检查 TALENT:130（母乳体质）为 0 时早退——原登记「无预设不可达」不准确：
// event_junyu（ere/system/train/com-caress.js，#219 J9 授乳指令）
// 与 marriage-day.js（婚姻日程批量赋质）均是真实写入
// 点。乘算级联（克制/接受快感/淫乱化/否定快感/乳房敏感/媚药/利尿剂/调教者
// 幼儿退行/调教者幼稚/贫乳/绝壁）后按 BASE:3/MAXBASE:3 比值分大量/普通两
// 档，SOURCE:12/13 分档表与 target_ejac_check 完全相同（两函数同一张表）；
// EXP:54、STAIN:5、TFLAG:11/35、NOWEX:5/EX:5（两档共用同一计数器，与
// target_ejac_check 大量射精档的 chara(cid).system.喷乳绝顶 是同一属性）。
function target_milk_check() {
  if (!chara(cid).chara.母乳体质) {
    return;
  }

  let local = idiv(up(0), 5) + idiv(up(1), 5) + idiv(up(2), 5) + up(14) * 3 + up(16) * 3;
  if (tal(20)) {
    // 克制
    local = idiv(local, 2);
  }
  if (tal(70)) {
    // 接受快感
    local = times(local, 1.2);
  }
  if (tal(76)) {
    // 淫乱化
    local = times(local, 1.1);
  }
  if (tal(71)) {
    // 否定快感
    local = times(local, 0.8);
  }
  if (tal(108)) {
    // 乳房敏感
    local = times(local, 1.5);
  }
  if (era.get(`tequip:${cid}:21`)) {
    // 媚药
    local *= 2;
  }
  if (era.get(`tequip:${cid}:22`)) {
    // 利尿剂
    local = idiv(local, 2);
  }
  if (era.get(`talent:${era_flag.player}:131`)) {
    // 调教者幼儿退行
    local *= 2;
  }
  if (era.get(`talent:${era_flag.player}:132`)) {
    // 调教者幼稚
    local *= 2;
  }
  if (tal(109)) {
    // 贫乳
    local = times(local, 0.5);
  }
  if (tal(116)) {
    // 绝壁
    local = times(local, 0.2);
  }

  local = 1000 + idiv(local - 1000, 2);
  // BASE 写入会立即封顶，先用写入前的总量分档并扣除喷乳量。
  const total = chara(cid).train.母乳槽 + local;

  const ejac = era.get(`maxbase:${cid}:3`) || 0;
  let grade;
  if (total > ejac * 2) {
    grade = 2;
  } else if (total > ejac) {
    grade = 1;
  } else {
    grade = 0;
  }
  if (grade === 0) {
    chara(cid).train.母乳槽 = total;
    return;
  }
  chara(cid).train.母乳槽 = Math.min(total - ejac * grade, ejac - 1);

  const callname = era.get(`callname:${cid}:-1`) ?? '';
  const exp54 = chara(cid).train.喷奶经验;
  if (grade === 2) {
    add_lose(0, 20);
    add_lose(1, 100);
    if (exp54 < EXPLV[1]) {
      set_src(12, src(12) + 20000);
      set_src(13, src(13) + 10000);
    } else if (exp54 < EXPLV[2]) {
      set_src(12, src(12) + 10000);
      set_src(13, src(13) + 8000);
    } else if (exp54 < EXPLV[3]) {
      set_src(12, src(12) + 7000);
      set_src(13, src(13) + 6000);
    } else if (exp54 < EXPLV[4]) {
      set_src(12, src(12) + 5000);
      set_src(13, src(13) + 4000);
    } else if (exp54 < EXPLV[5]) {
      set_src(12, src(12) + 3000);
      set_src(13, src(13) + 2000);
    } else {
      set_src(12, src(12) + 1800);
      set_src(13, src(13) + 1200);
    }

    era.print(`${callname}的乳头喷出了大量的母乳。`);
    era.print('喷奶经验+2');
    if (exp54 === 0) {
      chara(cid).dungeon.异常经验 += 1;
      era.print('异常经验+1');
    }
    chara(cid).train.喷奶经验 += 2;
    chara(cid).train.胸部污渍 |= 16;

    game.system.对象喷乳 += 2;
    if (era.get(`tequip:${cid}:16`) && !era.get(`tequip:${cid}:90`)) {
      game.system.榨乳中 += 2;
    }

    era.set(`nowex:${cid}:5`, (era.get(`nowex:${cid}:5`) || 0) + 1);
    chara(cid).system.喷乳绝顶 += 1;
  } else {
    add_lose(1, 40);
    if (exp54 < EXPLV[1]) {
      set_src(12, src(12) + 10000);
      set_src(13, src(13) + 5000);
    } else if (exp54 < EXPLV[2]) {
      set_src(12, src(12) + 5000);
      set_src(13, src(13) + 4000);
    } else if (exp54 < EXPLV[3]) {
      set_src(12, src(12) + 2500);
      set_src(13, src(13) + 2000);
    } else if (exp54 < EXPLV[4]) {
      set_src(12, src(12) + 1600);
      set_src(13, src(13) + 1400);
    } else if (exp54 < EXPLV[5]) {
      set_src(12, src(12) + 800);
      set_src(13, src(13) + 500);
    } else {
      set_src(12, src(12) + 200);
      set_src(13, src(13) + 250);
    }

    era.print(`${callname}的乳头流出了母乳。`);
    era.print('喷奶经验+1');
    if (exp54 === 0) {
      chara(cid).dungeon.异常经验 += 1;
      era.print('异常经验+1');
    }
    chara(cid).train.喷奶经验 += 1;
    chara(cid).train.胸部污渍 |= 16;

    game.system.对象喷乳 += 1;
    if (era.get(`tequip:${cid}:16`) && !era.get(`tequip:${cid}:90`)) {
      game.system.榨乳中 += 1;
    }

    era.set(`nowex:${cid}:5`, (era.get(`nowex:${cid}:5`) || 0) + 1);
    chara(cid).system.喷乳绝顶 += 1;
  }
}

// target_wormbaby_check：调教对象蠕虫出产检查。检查
// TALENT:190/191（私处/直肠产卵）均为 0 时早退；乘算级联（克制/接受快感/
// 淫乱化/否定快感/媚药，比 TARGET_EJAC_CHECK 少利尿剂/安全套两项）后按
// LOCAL 固定阈值分大量/普通出产两档，SOURCE:12/13 分档表与
// TARGET_EJAC_CHECK 完全相同（两函数同一张表）；EXP:60、TFLAG:120/121。
async function target_wormbaby_check() {
  if (!tal(190) && !tal(191)) {
    return;
  }

  let local = up(0) + up(1) + up(2) + up(14) + up(16);
  if (tal(20)) {
    // 克制
    local = idiv(local, 2);
  }
  if (tal(70)) {
    // 接受快感
    local = times(local, 1.2);
  }
  if (tal(76)) {
    // 淫乱化
    local = times(local, 1.1);
  }
  if (tal(71)) {
    // 否定快感
    local = times(local, 0.8);
  }
  if (era.get(`tequip:${cid}:21`)) {
    // 媚药
    local *= 2;
  }

  let grade;
  if (local > 25000) {
    grade = 2;
  } else if (local > 10000) {
    grade = 1;
  } else {
    grade = 0;
  }
  if (grade === 0) {
    return;
  }

  const site = tal(190) && tal(191) ? '膣内和直肠' : tal(190) ? '膣内' : '直肠';
  const callname = era.get(`callname:${cid}:-1`) ?? '';
  const exp3 = chara(cid).train.射精经验;
  if (grade === 2) {
    add_lose(0, 20);
    add_lose(1, 100);
    if (exp3 < EXPLV[1]) {
      set_src(12, src(12) + 20000);
      set_src(13, src(13) + 10000);
    } else if (exp3 < EXPLV[2]) {
      set_src(12, src(12) + 10000);
      set_src(13, src(13) + 8000);
    } else if (exp3 < EXPLV[3]) {
      set_src(12, src(12) + 7000);
      set_src(13, src(13) + 6000);
    } else if (exp3 < EXPLV[4]) {
      set_src(12, src(12) + 5000);
      set_src(13, src(13) + 4000);
    } else if (exp3 < EXPLV[5]) {
      set_src(12, src(12) + 3000);
      set_src(13, src(13) + 2000);
    } else {
      set_src(12, src(12) + 1800);
      set_src(13, src(13) + 1200);
    }

    await era.printAndWait(`${callname}的${site}排出了大量的蠕虫幼虫`);
    era.print('生育经验+2');
    chara(cid).chara.生育经验 += 2;
  } else {
    add_lose(1, 40);
    if (exp3 < EXPLV[1]) {
      set_src(12, src(12) + 10000);
      set_src(13, src(13) + 5000);
    } else if (exp3 < EXPLV[2]) {
      set_src(12, src(12) + 5000);
      set_src(13, src(13) + 4000);
    } else if (exp3 < EXPLV[3]) {
      set_src(12, src(12) + 2500);
      set_src(13, src(13) + 2000);
    } else if (exp3 < EXPLV[4]) {
      set_src(12, src(12) + 1600);
      set_src(13, src(13) + 1400);
    } else if (exp3 < EXPLV[5]) {
      set_src(12, src(12) + 800);
      set_src(13, src(13) + 500);
    } else {
      set_src(12, src(12) + 200);
      set_src(13, src(13) + 250);
    }

    await era.printAndWait(`${callname}的${site}排出了蠕虫幼虫`);
    era.print('生育经验+1');
    chara(cid).chara.生育经验 += 1;
  }

  if (tal(190) && tal(191)) {
    game.system.V虫产卵 = grade;
    game.system.A虫产卵 = grade;
  } else if (tal(190)) {
    game.system.V虫产卵 = grade;
  } else {
    game.system.A虫产卵 = grade;
  }
}

// pissing_ecst_check：统一失禁结算（消费 train_message_a 前写入的 tflag:9387/9388，
// AUTO 路径未预评估时自动调用 eval_incontinence 兜底）。
async function pissing_ecst_check() {
  const tal57 = !!tal(57);
  let grade = tflag(TFLAG_INCONT_GRADE);
  if (grade <= 0) {
    const ev = eval_incontinence(cid);
    grade = ev.grade;
    if (grade > 0) {
      era.set(`tflag:${TFLAG_INCONT_GRADE}`, grade);
      era.set(`tflag:${TFLAG_INCONT_REASON}`, ev.reason);
    }
  }
  if (grade === 0) {
    return;
  }

  era.print(`放尿经验+${grade}`);
  chara(cid).system.放尿经验 += grade;
  if (grade >= 3 || (grade === 2 && !tal57)) {
    chara(cid).system.利尿剂 = 0;
  }
  const cur_urine = era.get(`base:${cid}:11`) || 0;
  const next_urine = Math.max(0, cur_urine - urine_drop_after_leak(grade));
  era.set(`base:${cid}:11`, next_urine);
  if (next_urine < 7000) {
    era.set(`tflag:${TFLAG_BLADDER_WARN_STEP}`, 0);
  }
  chara(cid).train.阴茎污渍 |= 32;
  chara(cid).train.阴道污渍 |= 32;
  if (grade >= 2) {
    await soiling_cloth_no1(cid);
  }
}

// exp_got_check：三段独立分档经验检查（各自的
// UP:11/UP:12/UP:6 折减互不干扰，用块级作用域各自隔离 grade/local）。
// 段 1 侍奉快乐经验：UP:7 档位先放大快乐 UP 总和，仅 TFLAG:100 为真时
// 才进 6 档阈值判定；段 2 A（肛门）快乐经验：只看 UP:2，无 TFLAG:100
// 检查；段 3 被虐/施虐快乐经验：快乐 UP 总和为 0 时回退 UP:5，LOCAL 与
// UP:9 双阈值 6 档，命中后再按助手 ABL:20+TEQUIP:47 六档二次折算，写
// 助手侧 EXP:ASSI:33/JUEL:ASSI:5。
function exp_got_check() {
  // 段 1：侍奉快乐经验（含百合/逆侵犯/侍奉指令的恭顺·欲情·屈服·习得折算）
  {
    let local = up(0) + up(1) + up(2) + up(14) + up(15) + up(16);
    if (tflag(100) && local < 1000) {
      local += Math.floor((up(4) + up(5) + up(6) + up(7)) / 2);
    }
    const up7 = up(7);
    if (up7 < 100) {
      local = 0;
    } else if (up7 < 300) {
      local *= 1;
    } else if (up7 < 700) {
      local *= 2;
    } else if (up7 < 1500) {
      local *= 3;
    } else {
      local *= 4;
    }

    if (tflag(100)) {
      let grade = 0;
      if (local >= 12000) {
        grade = 16;
        set_up(11, times(up(11), 0.65));
        set_up(12, times(up(12), 0.3));
      } else if (local >= 8000) {
        grade = 12;
        set_up(11, times(up(11), 0.7));
        set_up(12, times(up(12), 0.4));
      } else if (local >= 5000) {
        grade = 8;
        set_up(11, times(up(11), 0.75));
        set_up(12, times(up(12), 0.5));
      } else if (local >= 3000) {
        grade = 4;
        set_up(11, times(up(11), 0.8));
        set_up(12, times(up(12), 0.6));
      } else if (local >= 2000) {
        grade = 2;
        set_up(11, times(up(11), 0.85));
        set_up(12, times(up(12), 0.7));
      } else if (local >= 1000) {
        grade = 1;
        set_up(11, times(up(11), 0.9));
        set_up(12, times(up(12), 0.8));
      }
      if (era.get(`tequip:${cid}:88`) && grade) {
        era.print(`主从爱情经验+${grade}`);
        chara(cid).stronghold.主从爱情经验 += grade;
      }
      if (grade) {
        era.print(`侍奉快乐经验+${grade}`);
        chara(cid).dungeon.侍奉快乐经验 += grade;
        game.train.侍奉快乐经验 = grade;
      }
    }
  }

  // 段 2：A（肛门）快乐经验（无 TFLAG:100 检查）
  {
    let local = up(2);
    if (up(2) < 300) {
      local = 0;
    } else if (up(2) < 1000) {
      local *= 1;
    } else if (up(2) < 5000) {
      local *= 2;
    } else if (up(2) < 10000) {
      local *= 3;
    } else {
      local *= 4;
    }

    let grade = 0;
    if (local >= 12000) {
      grade = 16;
      set_up(11, times(up(11), 0.8));
      set_up(12, times(up(12), 0.9));
      set_up(6, times(up(6), 1.2));
    } else if (local >= 8000) {
      grade = 12;
      set_up(11, times(up(11), 0.85));
      set_up(12, times(up(12), 0.9));
      set_up(6, times(up(6), 1.15));
    } else if (local >= 5000) {
      grade = 8;
      set_up(11, times(up(11), 0.85));
      set_up(12, times(up(12), 0.95));
      set_up(6, times(up(6), 1.1));
    } else if (local >= 3000) {
      grade = 4;
      set_up(11, times(up(11), 0.9));
      set_up(12, times(up(12), 0.95));
      set_up(6, times(up(6), 1.05));
    } else if (local >= 2000) {
      grade = 2;
      set_up(11, times(up(11), 0.9));
      set_up(12, times(up(12), 1.0));
      set_up(6, times(up(6), 1.0));
    } else if (local >= 1000) {
      grade = 1;
      set_up(11, times(up(11), 0.95));
      set_up(12, times(up(12), 1.0));
      set_up(6, times(up(6), 1.0));
    }
    if (grade) {
      era.print(`肛门快乐经验+${grade}`);
      chara(cid).stronghold.肛门快乐经验 += grade;
      game.train.A快乐经验 = grade;
    }
  }

  // 段 3：被虐/施虐快乐经验
  {
    let local = up(0) + up(1) + up(2) + up(14) + up(16);
    if (local === 0) {
      local = up(5);
    }
    const up9 = up(9);

    let grade = 0;
    if (local >= 3000 && up9 >= 2000) {
      grade = 16;
      set_up(11, times(up(11), 0.65));
    } else if (local >= 2500 && up9 >= 1500) {
      grade = 12;
      set_up(11, times(up(11), 0.7));
    } else if (local >= 1500 && up9 >= 1000) {
      grade = 8;
      set_up(11, times(up(11), 0.75));
    } else if (local >= 1000 && up9 >= 500) {
      grade = 4;
      set_up(11, times(up(11), 0.8));
    } else if (local >= 600 && up9 >= 300) {
      grade = 2;
      set_up(11, times(up(11), 0.85));
    } else if (local >= 300 && up9 >= 100) {
      grade = 1;
      set_up(11, times(up(11), 0.9));
    }

    if (grade) {
      if (era.get(`tequip:${cid}:88`)) {
        era.print(`从属快乐经验+${grade}`);
        chara(cid).stronghold.从属快乐经验 += grade;
      }
      era.print(`被虐快乐经验+${grade}`);
      chara(cid).dungeon.被虐快乐经验 += grade;
      game.train.被虐快乐经验 = grade;

      if (era_flag.assiplay && era_flag.assi > 0) {
        const assi_grade =
          (era.get(`abl:${era_flag.assi}:20`) || 0) +
          (era.get(`tequip:${era_flag.assi}:47`) || 0);
        let local1 = grade;
        let local2 = 0;
        if (assi_grade === 0) {
          local1 = times(local1, 0);
        } else if (assi_grade === 1) {
          local1 = times(local1, 0.5);
        } else if (assi_grade === 2) {
          local1 = times(local1, 1.0);
          local2 = idiv(local1, 2);
        } else if (assi_grade === 3) {
          local2 = local1 * 2;
        } else if (assi_grade === 4) {
          local2 = local1 * 10;
        } else if (assi_grade >= 5) {
          local2 = local1 * 50;
        }
        const assi_name = era.get(`callname:${era_flag.assi}:-1`) ?? '';
        if (local1) {
          era.print(`施虐快乐经验+${local1}(${assi_name})`);
          chara(era_flag.assi).dungeon.施虐快乐经验 += local1;
        }
        if (local2) {
          era.print(
            `${era.get('palamname:5') ?? ''}宝珠+${local2}(${assi_name})`,
          );
          era.set(
            `juel:${era_flag.assi}:5`,
            (era.get(`juel:${era_flag.assi}:5`) || 0) + local2,
          );
        }
      } else if (!era_flag.assiplay) {
        // 【v0.6.9 修复】魔王本人（id=0）亲自调教触发被虐快乐时，同步累积魔王的施虐快乐经验（exp:0:33）并自然进阶抖S气质（abl:0:20）
        const master_sadism = era.get('abl:0:20') || 0;
        const master_gain =
          master_sadism >= 2 ? grade : Math.max(1, Math.trunc((grade + 1) / 2));
        chara(0).dungeon.施虐快乐经验 += master_gain;
        const new_exp33 = era.get('exp:0:33') || 0;
        const sadism_thresholds = [15, 45, 100, 200, 350];
        let next_lv = master_sadism;
        while (
          next_lv < 5 &&
          new_exp33 >= sadism_thresholds[next_lv]
        ) {
          next_lv += 1;
        }
        if (next_lv > master_sadism) {
          era.set('abl:0:20', next_lv);
          era.print(`★ 你的【抖S气质】在凌虐支配中提升到了 LV.${next_lv}！`);
        }
      }
    }
  }
}

// sokuochi_check：容易陷落（TALENT:73）角色的 ABL 自动
// 升级。12 组同构的「ELSEIF 5 档阈值链」，仅条件来源（UP/EXP 下标）、
// 目标 ABL、可选的钝感封印（TALENT:101/103/105/107 的 &2 位）、可选的前置
// ABL 门槛不同，本函数用同一个 bump() 承载条件比较、赋值、返回命中档位，
// 12 组各自的调用点保持逐段一致的顺序。ELSEIF 链语义：从 Lv1 起
// 依次检查，命中第一个满足门槛的档位就赋值并停止，不会一次跳多档（当前
// ABL 已达到的档位其 `abl < lv` 恒假，被自然跳过，不需要额外处理）。
function sokuochi_check() {
  if (!tal(73)) {
    return;
  }
  const TIERS = [1, 30, 60, 200, 1000];
  const EXP_TIERS = [1, 5, 20, 40, 100];

  // domain[prop] 是 facade 的具名 getter/setter（如 chara(cid).system.顺从），
  // 用属性名字符串驱动只是省掉 12 组几乎相同的 get/set 闭包，不绕过门面。
  const bump = (domain, prop, value, tiers, gate) => {
    for (let lv = 1; lv <= tiers.length; lv += 1) {
      if (
        value > tiers[lv - 1] &&
        domain[prop] < lv &&
        (!gate || gate() >= lv)
      ) {
        domain[prop] = lv;
        return lv;
      }
    }
    return 0;
  };
  const ablname = (id) => era.get(`ablname:${id}`) ?? '';

  const sys = chara(cid).system;
  const cha = chara(cid).chara;

  // ABL:0（阴蒂/阴茎感觉，检查 TALENT:101&2 阴蒂钝感，性别专属文案）
  if (!((tal(101) || 0) & 2)) {
    const lv = bump(sys, '阴蒂感觉', up(0), TIERS);
    if (lv) {
      const label = tal(122) || tal(121) ? '阴茎感觉' : ablname(0);
      era.print(`${label}Lv${lv}了`);
    }
  }
  // ABL:2（检查 TALENT:103&2 私处钝感）
  if (!((tal(103) || 0) & 2)) {
    const lv = bump(sys, '私处感觉', up(1), TIERS);
    if (lv) {
      era.print(`${ablname(2)}Lv${lv}了`);
    }
  }
  // ABL:3（检查 TALENT:105&2 肛门钝感）
  if (!((tal(105) || 0) & 2)) {
    const lv = bump(sys, '肛门感觉', up(2), TIERS);
    if (lv) {
      era.print(`${ablname(3)}Lv${lv}了`);
    }
  }
  // ABL:1（检查 TALENT:107&2 乳房钝感）
  if (!((tal(107) || 0) & 2)) {
    const lv = bump(sys, '乳房感觉', up(14), TIERS);
    if (lv) {
      era.print(`${ablname(1)}Lv${lv}了`);
    }
  }
  // ABL:10（顺从，无检查）
  {
    const lv = bump(sys, '顺从', up(4), TIERS);
    if (lv) {
      era.print(`${ablname(10)}Lv${lv}了`);
    }
  }
  // ABL:11（欲望，无检查）
  {
    const lv = bump(sys, '欲望', up(5), TIERS);
    if (lv) {
      era.print(`${ablname(11)}Lv${lv}了`);
    }
  }
  // ABL:12（技巧，无检查）
  {
    const lv = bump(sys, '技巧', up(7), TIERS);
    if (lv) {
      era.print(`${ablname(12)}Lv${lv}了`);
    }
  }
  // ABL:16（侍奉精神，门槛 ABL:0≥lv）
  {
    const lv = bump(sys, '侍奉精神', up(6), TIERS, () => sys.阴蒂感觉);
    if (lv) {
      era.print(`${ablname(16)}Lv${lv}了`);
    }
  }
  // ABL:17（露出癖，门槛 ABL:1≥lv）
  {
    const lv = bump(sys, '露出癖', up(8), TIERS, () => sys.乳房感觉);
    if (lv) {
      era.print(`${ablname(17)}Lv${lv}了`);
    }
  }
  // ABL:21（抖M气质，门槛 ABL:11≥lv）
  {
    const lv = bump(sys, '抖M气质', up(9), TIERS, () => sys.欲望);
    if (lv) {
      era.print(`${ablname(21)}Lv${lv}了`);
    }
  }
  // ABL:22（百合气质，EXP:40 百合经验驱动，门槛 ABL:11≥lv）
  {
    const lv = bump(
      cha,
      '百合气质',
      era.get(`exp:${cid}:40`) || 0,
      EXP_TIERS,
      () => sys.欲望,
    );
    if (lv) {
      era.print(`${ablname(22)}Lv${lv}了`);
    }
  }
  // ABL:23（断背气质，EXP:41 断背经验驱动，门槛 ABL:11≥lv）
  {
    const lv = bump(
      sys,
      '断背气质',
      era.get(`exp:${cid}:41`) || 0,
      EXP_TIERS,
      () => sys.欲望,
    );
    if (lv) {
      era.print(`${ablname(23)}Lv${lv}了`);
    }
  }
}

// auto_num_check：自动调教的 UP 倍率修正，按 CFLAG:667
// （自动调教回数）八档阈值统一乘算 UP:0-10/14（跳过 11-13/15-16）。唯一
// 调用方 source_check_auto 已随 #461 实现（本模块下方 on(...)，迷宫侧
// 调用点 dungeon-battle.js）；不复用模块级 cid 闭包，显式接收 target
// （test/source-check.test.js 以参数直接驱动）。
function auto_num_check(target) {
  const rate = chara(target).event.自动调教回数;
  let m;
  if (rate < 5) {
    m = 1.25;
  } else if (rate < 10) {
    m = 1.5;
  } else if (rate < 15) {
    m = 2.1;
  } else if (rate < 20) {
    m = 2.85;
  } else if (rate < 25) {
    m = 3.9;
  } else if (rate < 30) {
    m = 5.3;
  } else if (rate < 40) {
    m = 7.25;
  } else {
    m = 9.9;
  }
  for (let i = 0; i <= 16; i += 1) {
    if (i >= 11 && i !== 14) {
      continue;
    }
    era.set(
      `delta:${target}:${i}`,
      times(era.get(`delta:${target}:${i}`) || 0, m),
    );
  }
}

// —— master_flag_check：好感度累积 ——

function master_flag_check() {
  // 绝顶强度的累计（TFLAG:29/30）
  game.system.绝顶强度 = tflag(29) + tflag(10) + tflag(11);
  let q = 0;
  for (let i = 0; i <= 3; i += 1) {
    if ((era.get(`nowex:${cid}:${i}`) || 0) > 0) {
      q += 1;
    }
  }
  if (tflag(10) > 0) {
    q += 1;
  }
  if (tflag(11) > 0) {
    q += 1;
  }
  game.train.主人经验 = tflag(30) + tflag(29) * q;

  // 射精系 TFLAG 的经验加算（TFLAG:0-4/9 恒 0，循环照写）
  for (let count = 0; count < 5; count += 1) {
    if (tflag(count) > 0 && (era.get(`exp:${cid}:20`) || 0) >= PALAMLV[2]) {
      game.train.主人经验 = tflag(30) + tflag(count);
    }
  }
  if (tflag(9) > 0 && (era.get(`exp:${cid}:20`) || 0) >= PALAMLV[2]) {
    game.train.主人经验 = tflag(30) + tflag(9);
  }

  // 主人亲自调教时的好感度（CFLAG:2）累积
  if (era_flag.assiplay === 0 && !era.get(`tequip:${cid}:90`)) {
    let r = abl(10);
    // 素质增减（按序逐项判定）
    if (tal(11)) {
      r -= 1;
    }
    if (tal(13)) {
      r += 1;
    }
    if (tal(20)) {
      r -= 1;
    }
    if (tal(21)) {
      r -= 1;
    }
    if (tal(22)) {
      r -= 1;
    }
    if (tal(34)) {
      r -= 1;
    }
    if (tal(63)) {
      r += 1;
    }
    if (tal(70)) {
      r += 1;
    }
    if (tal(71)) {
      r -= 1;
    }
    if (tal(79) && !era.get('talent:0:122')) {
      r -= 1;
    }
    if (tal(82) && era.get('talent:0:122')) {
      r -= 1;
    }
    if (tal(85)) {
      r += 2;
    }
    if (tal(86)) {
      r += 2;
    }
    if (era.get('talent:0:91')) {
      r += 1;
    }
    if (era.get('talent:0:92')) {
      r += 1;
    }
    if (era.get('talent:0:113')) {
      r += 1;
    }
    if (era.get('talent:0:126')) {
      r += 1;
    }
    if (r <= 0) {
      r = 1;
    }
    r += tflag(30);
    // 相性修正（relation 表无数据 → 0 → 跳过）
    const relation = era.get(`relation:${cid}:0`) || 0;
    if (relation !== 0) {
      r = idiv(r * relation, 100);
    }
    chara(cid).chara.好感度 += r;
    game.train.主人经验 = 0;
    return r;
  }
  game.train.主人经验 = 0;
  return 0;
}

// —— mark_got_check：刻印取得 ——

function mark_got_check() {
  // 反抗刻印（CFLAG:1 != 0 或调教者非主人时不取得）
  if ((era.get(`cflag:${cid}:1`) || 0) === 0 && era_flag.player === 0) {
    const local = up(11) + up(12);
    const mark4 = era.get(`mark:${cid}:4`) || 0;
    // 【v1.2.7 魔物娘重塑 D1-A】召唤魔物从者自带契约缓和：反抗刻印门槛由 500/1200/3000 抬高至 1500/3500/6000（零改动基础调教数值）
    const is_summoned_mon =
      ((era.get(`talent:${cid}:220`) || 0) !== 0 || (cid >= 201 && cid <= 210) || cid === 100) &&
      (era.get(`ex_talent:${cid}:2`) || 0) === 0;
    const reb_t1 = is_summoned_mon ? 1500 : 500;
    const reb_t2 = is_summoned_mon ? 3500 : 1200;
    const reb_t3 = is_summoned_mon ? 6000 : 3000;
    if (local >= reb_t1 && local < reb_t2 && mark4 <= 0 && tflag(150) === 0) {
      chara(cid).system.反抗刻印 = 1;
      chara(cid).system.反抗刻印履历 = 1;
      game.system.反抗刻印变动 = 1;
      era.print('获得反抗刻印Lv1');
    } else if (
      local >= reb_t2 &&
      local < reb_t3 &&
      mark4 <= 1 &&
      tflag(150) === 0
    ) {
      chara(cid).system.反抗刻印 = 2;
      chara(cid).system.反抗刻印履历 = 2;
      game.system.反抗刻印变动 = 2;
      era.print('获得反抗刻印Lv2');
      if (abl(10) === 1 && !tal(22)) {
        era.print('顺从下降到Lv0');
        chara(cid).system.顺从 = 0;
      } else if (abl(10) === 2 && !tal(22)) {
        era.print('顺从下降到Lv1');
        chara(cid).system.顺从 = 1;
      }
    } else if (local >= reb_t3 && mark4 <= 2 && tflag(150) === 0) {
      chara(cid).system.反抗刻印 = 3;
      chara(cid).system.反抗刻印履历 = 3;
      game.system.反抗刻印变动 = 3;
      era.print('获得反抗刻印Lv3');
      if (abl(10) > 0 && abl(10) <= 2 && !tal(22)) {
        era.print('顺从下降到Lv0');
        chara(cid).system.顺从 = 0;
      } else if (abl(10) === 3 && !tal(22)) {
        era.print('顺从下降到Lv1');
        chara(cid).system.顺从 = 2;
      }
    }
  }
  game.system.反抗刻印回避 = 0;

  // 苦痛刻印（UP:9 阈值）
  //
  // ⚠ **2026-10-16 修正（审计 high：N7-014）**：原阈值写的是 500/1500/3000，
  //   而 AM 的权威原文（`SETFLAG_EVENT.ERB:5803-5812` 的 `CASE "苦痛刻印獲得"`）是：
  //       SELECTCASE CUP:ARG:苦痛
  //       CASE IS >= 30000 → 刻印 3 ／ CASE IS >= 10000 → 2 ／ CASE IS >= 3000 → 1
  //   ⇒ **移植侧低 6-10 倍** ✗。两条轴同尺度（移植侧 `add_up(9, …)` 把 `SOURCE:疼痛`
  //   直接累加进 `PALAM:苦痛`，无换算；AM 的 `CUP:苦痛` 即同一累积量），所以这是纯粹写错。
  //   后果：**刻印三级几乎一次重口调教就打满** ⇒ 高受虐档台词与倍率提前生效；
  //   而刻印又是 `pick_tier` 的输入（Lv2→tier3、Lv3→tier4）⇒ **操作者报的「口上直接进 tier3」
  //   在 `e0d9ce4` 修了 Lv1 边界之后，仍会因刻印涨太快而复发** —— 两处是同一个体验问题的上下游。
  //   另：AM 用的是 `MARK < n`（只判下界），移植侧写成 `[下界, 上界)` 区间 ✗ ——
  //   跨档那一次会因上界不满足而**整档跳过**，故此处一并去掉上界。
  //   ⚠ **分支顺序必须「高→低」**，与 AM 的 `SELECTCASE` 一致 —— 写成低→高会
  //   在 `up=10000` 时命中 `>=3000` 那支而直接给 3 级（该给 2）。
  const mark0 = era.get(`mark:${cid}:0`) || 0;
  if (up(9) >= 30000 && mark0 < 3) {
    chara(cid).system.苦痛刻印 = 3;
    game.system.苦痛刻印变动 = 3;
    era.print('获得苦痛刻印Lv3');
    if (abl(10) === 0 && !tal(12) && !tal(22)) {
      era.print('然后，顺从提升到Lv1');
      chara(cid).system.顺从 = 1;
      jujun_up_check(cid);
    }
    if (ptal(83)) {
      era.print('施虐快乐经验+1');
      chara(cid).dungeon.施虐快乐经验 += 1;
    }
  } else if (up(9) >= 10000 && mark0 < 2) {
    chara(cid).system.苦痛刻印 = 2;
    game.system.苦痛刻印变动 = 2;
    era.print('获得苦痛刻印Lv2');
    if (abl(10) === 0 && !tal(12) && !tal(22)) {
      era.print('然后，顺从提升到Lv1');
      chara(cid).system.顺从 = 1;
      jujun_up_check(cid);
    }
  } else if (up(9) >= 3000 && mark0 < 1) {
    chara(cid).system.苦痛刻印 = 1;
    game.system.苦痛刻印变动 = 1;
    era.print('获得苦痛刻印Lv1');
  }

  // 快乐刻印（AM `TRACHECK.ERB:726`：`MAX(五部位, 五部位之和/2)` 取大）
  //
  // ⚠ **2026-10-16 修正（审计 high：N7-013）**：两处走形 ✗
  //   ① **判据方向**：AM 取 `MAX(快Ｃ, 快Ｖ, 快Ａ, 快Ｂ, 快Ｍ, 和/2)`（最大值与半和取大），
  //      移植侧写成**五部位直接求和** ✗ —— 五个轴一起涨时会把总量算高好几倍。
  //   ② **第五部位**：AM 是 **快Ｍ**，移植侧用了 `up(16)`（= 尿道 PALAM）✗。
  //      本作 PALAM 是魔王系轴（阴核0/私处1/肛门2/乳房14/局部15/尿道16），
  //      与 AM 的 快Ｃ10/快Ｖ11/快Ａ12/快Ｂ13/快Ｍ14 一一对应为
  //      **阴核/私处/肛门/乳房/局部** ⇒ 第五个应取 `局部(15)`。
  //   ③ 阈值与苦痛同理：AM `TRACHECK.ERB:726-740` 是 30000/10000/3000，移植侧 500/1500/3000 ✗。
  const m_parts = [up(0), up(1), up(2), up(14), up(17), up(15)]; // 阴核/私处/肛门/乳房/口部(17)/局部(15)
  const m_sum = m_parts.reduce((a, b) => a + b, 0);
  const pleasure = Math.max(...m_parts, Math.trunc(m_sum / 2));
  const mark1 = era.get(`mark:${cid}:1`) || 0;
  if (pleasure >= 30000 && mark1 <= 2) {
    chara(cid).system.快乐刻印 = 3;
    game.system.快乐刻印变动 = 3;
    era.print('获得快乐刻印Lv3');
    if (abl(10) === 0 && !tal(20) && !tal(22)) {
      era.print('顺从提升到Lv1');
      chara(cid).system.顺从 = 1;
      jujun_up_check(cid);
    }
  } else if (pleasure >= 10000 && mark1 <= 1) {
    chara(cid).system.快乐刻印 = 2;
    game.system.快乐刻印变动 = 2;
    era.print('获得快乐刻印Lv2');
  } else if (pleasure >= 3000 && mark1 <= 0) {
    chara(cid).system.快乐刻印 = 1;
    game.system.快乐刻印变动 = 1;
    era.print('获得快乐刻印Lv1');
  }

  // 屈服刻印（TFLAG:200 快照）
  const tflag200 = tflag(200);
  const mark2 = era.get(`mark:${cid}:2`) || 0;
  if (tflag200 === 1 && mark2 <= 0) {
    chara(cid).system.屈服刻印 = 1;
    game.system.屈服刻印变动 = 1;
    era.print('获得屈服刻印Lv1');
  } else if (tflag200 === 2 && mark2 <= 1) {
    chara(cid).system.屈服刻印 = 2;
    game.system.屈服刻印变动 = 2;
    era.print('获得屈服刻印Lv2');
    if (abl(10) === 0 && !tal(22)) {
      era.print('然后，顺从提升到Lv1');
      chara(cid).system.顺从 = 1;
      jujun_up_check(cid);
    }
  } else if (tflag200 === 3 && mark2 <= 2) {
    chara(cid).system.屈服刻印 = 3;
    game.system.屈服刻印变动 = 3;
    era.print('获得屈服刻印Lv3');
    if (abl(10) <= 1 && !tal(22)) {
      era.print('然后，顺从提升到Lv2');
      chara(cid).system.顺从 = 2;
      jujun_up_check(cid);
    }
  }
}

// —— pain_damage_check_up：苦痛的体力气力追加损耗 ——

function pain_damage_check_up() {
  let dmg = idiv(up(9), 16);
  const M_LADDER = [1.0, 0.95, 0.9, 0.8, 0.65, 0.5];
  dmg = times(dmg, abl(21) >= 6 ? 0.5 : M_LADDER[abl(21)]);
  if (tal(40)) {
    dmg = times(dmg, 1.2);
  }
  if (tal(41)) {
    dmg = times(dmg, 0.8);
  }
  add_lose(0, dmg);
  add_lose(1, dmg);
}

// —— 显示（show_source / palam_up_check / 条 / palam_message） ——

// figure_indent_2：N 逐档补位（每小一档一格；#577 起补 NBSP，
// 半角空格在引擎里会被合并，算式列对不齐）
function figure_indent_2(n) {
  let s = '';
  if (n < 100000) {
    s += NBSP;
  }
  if (n < 10000) {
    s += NBSP;
  }
  if (n < 1000) {
    s += NBSP;
  }
  if (n < 100) {
    s += NBSP;
  }
  if (n < 10) {
    s += NBSP;
  }
  return s;
}

// show_source：源一览行（各段 PRINTFORM 拼行 + 行尾全角空格）
function show_source() {
  const parts = [];
  if (src(0) > 0) {
    parts.push(`${clitoris_name()}(${src(0)})`);
  }
  if (src(1) > 0) {
    parts.push(`私处(${src(1)})`);
  }
  if (src(2) > 0) {
    parts.push(`肛门(${src(2)})`);
  }
  if (src(17) > 0) {
    parts.push(`乳房(${src(17)})`);
  }
  if (src(21) > 0) {
    parts.push(`口部(${src(21)})`);
  }
  if (src(18) > 0) {
    parts.push(`${era.get(`cstr:${cid}:7`) || '局部'}(${src(18)})`);
  }
  if (src(3) > 0) {
    parts.push(`情爱(${src(3)})`);
  }
  if (src(4) > 0) {
    parts.push(`性行动(${src(4)})`);
  }
  if (src(5) > 0) {
    parts.push(`达成感(${src(5)})`);
  }
  if (src(6) > 0) {
    parts.push(`疼痛(${src(6)})`);
  }
  if (src(7) > 0) {
    parts.push(`中毒充足(${src(7)})`);
  }
  if (src(8) > 0) {
    parts.push(`不洁(${src(8)})`);
  }
  if (src(10) > 0) {
    parts.push(`液体追加(${src(10)})`);
  }
  if (src(11) > 0) {
    parts.push(`欲情追加(${src(11)})`);
  }
  if (src(16) > 0) {
    parts.push(`恭顺追加(${src(16)})`);
  }
  if (src(12) > 0) {
    parts.push(`露出(${src(12)})`);
  }
  if (src(13) > 0) {
    parts.push(`屈从(${src(13)})`);
  }
  if (src(14) > 0) {
    // 显示名与 yml/Source.yml 的 14 号（「逃离」）对齐。原文/protag 的「逸脱」
    // 在中文语境里生硬，玩家会问「这是什么值」——它就是**想逃开的程度**，
    // 经 source_check_up_deviate 结算成「反感」（PALAM:11）。
    parts.push(`逃离(${src(14)})`);
  }
  if (src(15) > 0) {
    parts.push(`反感追加(${src(15)})`);
  }
  era.print(parts.join('') + '　', { color: COLORS.number }); // PRINTL（行尾以全角空格收行）；【#802】数值结算行
}

// soul_dislocation_debuff：灵魂错位等级（EX_TALENT:0，
// TRANSFER_SOUL 施加，见 chara-soul-transfer.js）每级令 SOURCE:0-18 缩水
// 15%，无任何检查、恒定执行。
function soul_dislocation_debuff() {
  const scale = 100 - 15 * (era.get(`ex_talent:${cid}:0`) || 0);
  for (let i = 0; i <= 18; i++) {
    set_src(i, idiv(src(i) * scale, 100));
  }
}

// palam_message：参数状态短语（返回串，拼在行尾——
// 调用后紧跟 PRINTL，同一行）
function palam_message(id) {
  const p = palam(id);
  switch (id) {
    case 3:
      if (p < PALAMLV[2]) {
        return '（干如沙漠）';
      } else if (p < PALAMLV[4]) {
        return '（晨露般稍湿）';
      }
      return '（洪水泛滥）';
    case 4:
      if (p < PALAMLV[1]) {
        return '（没有好感）';
      } else if (p < PALAMLV[4]) {
        return '（抱有好感）';
      }
      return '（寄予信赖）';
    case 5:
      if (p < PALAMLV[1]) {
        return '（没欲望）';
      } else if (p < PALAMLV[4]) {
        return '（正在发情）';
      }
      return '（成为快乐的俘虏）';
    case 6:
      if (p < PALAMLV[2]) {
        return '（还未屈服）';
      } else if (p < PALAMLV[4]) {
        return '（稍显弱势）';
      }
      return '（顶礼膜拜）';
    case 7:
      if (p < PALAMLV[1]) {
        return '（不是很懂）';
      } else if (p < PALAMLV[4]) {
        return '（开心地学）';
      }
      return '（充分掌握）';
    case 8:
      if (p < PALAMLV[1]) {
        return '（没有感到羞耻）';
      } else if (p < PALAMLV[3]) {
        return '（感到害羞）';
      } else if (p < PALAMLV[4]) {
        return '（强烈的羞耻）';
      }
      return '（羞愧欲死）';
    case 9:
      if (p < PALAMLV[1]) {
        return '（没有感到疼痛）';
      } else if (p < PALAMLV[3]) {
        return '（有点痛楚）';
      } else if (p < PALAMLV[4]) {
        return '（疼得不得了）';
      }
      return '（几乎痛得晕过去）';
    case 10:
      if (p < PALAMLV[1]) {
        return '（相当坦然）';
      } else if (p < PALAMLV[3]) {
        return '（稍稍害怕）';
      } else if (p < PALAMLV[4]) {
        return '（怕得不行）';
      }
      return '（抓狂的恐怖）';
    case 11:
      if (p < PALAMLV[1]) {
        return '（并不讨厌）';
      } else if (p < PALAMLV[2]) {
        return '（有点反感）';
      } else if (p < PALAMLV[3]) {
        return '（讨厌）';
      } else if (p < PALAMLV[4]) {
        return '（强烈的憎恨）';
      }
      return '（抱有杀意）';
    case 12:
      if (p < PALAMLV[1]) {
        return '（没有感到不快）';
      } else if (p < PALAMLV[2]) {
        return '（心情不好）';
      } else if (p < PALAMLV[4]) {
        return '（相当不快）';
      }
      return '（抓狂的不快）';
    case 13:
      if (p < PALAMLV[1]) {
        return '（没有郁闷）';
      } else if (p < PALAMLV[2]) {
        return '（稍欠精神）';
      } else if (p < PALAMLV[4]) {
        return '（消沉）';
      }
      return '（完全绝望）';
    default:
      return '';
  }
}

// palam_up_check：参数变动的展示与结算（含 DOWN）。
// PALAM 的当场更新在行内做；delta 的清零在**整轮之后**——
// UP 数组活到函数结束（三处 SIF 分隔线在循环内还要读它）
/**
 * 【B2，操作者 2026-10-16 拍板】AM `TRACHECK.ERB:289-310` 的「**愛液処理（欲情と情緒）**」
 * —— 按欲情给 `Ｖ潤` / `Ａ潤` 加算。**加在本作的 `delta:` 上**（= AM 的 `CUP:`，同一层 ✓），
 * 位置与 `@CALC_SOURCE` 一致：SOURCE 已写好、还没算出 CUP/PALAM 之前。
 *
 * AM 原文（逐字）：
 * ```erb
 * ;欲情の値に応じてＶ潤増加
 * IF TALENT:男性 == 0 && CUP:欲情 > 0 && PALAM:Ｖ潤 < 30000
 *     ;MAX500
 *     LOCAL = MIN(DOWN_PALAMLV(CUP:欲情, 2), 500)
 *     LOCAL += MARK:淫紋*30
 *     IF TALENT:容易濕
 *         SIF TALENT:容易濕 >= 2
 *             LOCAL += TALENT:容易濕 * 50
 *         LOCAL = UP_PALAMLV(LOCAL)
 *     ELSEIF TALENT:不易濕
 *         LOCAL = DOWN_PALAMLV(LOCAL)
 *     ENDIF
 *     CUP:Ｖ潤 += LOCAL
 * ENDIF
 * ;腸液分泌体質だと肛門が湿的ます。なんということでしょう
 * SIF TALENT:腸液分泌体質 && CUP:欲情 > 0 && PALAM:Ａ潤 < 10000
 *     CUP:Ａ潤 += DOWN_PALAMLV(CUP:欲情, 1)/2
 * ```
 *
 * **号对照**：`PALAM:Ｖ潤` → 本作 **`palam:20`**；`PALAM:Ａ潤` → **`palam:21`**（B2 新增 ✓）；
 * `CUP:欲情` → 本作 **`delta:${cid}:5`**（本作的 `delta` 就是 AM 的 `CUP` ✓）；
 * `MARK:淫紋` → **`mark:${cid}:5`**（§17 落地的淫纹 ✓）；
 * `TALENT:容易濕` → 本作 **`talent:42 容易湿`** ✓、`不易濕` → **`talent:43 不易湿`** ✓。
 *
 * ⚠ **缺件（记档）**：
 * - `TALENT:腸液分泌体質`（AM `135`）**本作没有**（本作 135 是「未熟」）✗ ⇒ **`Ａ潤` 的
 *   欲情驱动路径在本作不可达** —— 但**这与 AM 对「未持有该素质的角色」的行为完全一致** ✓
 *   （AM 里同样是只有持有者才涨）⇒ **不是 bug**，是端到端的同一结果；等日后要立项补该素质时，
 *   把下面那个分支打开即可。
 * - AM `TRACHECK.ERB:377-393`（**部位特化素质**的 Ｖ潤 BONUS，走 `UP/DOWN_PALAMLV`）与
 *   `:672/677`（`CUP:Ｖ潤 += SOURCE:Ｖ液体追加` / `CUP:Ａ潤 += SOURCE:Ａ液体追加`）
 *   **本轮未落**：前者要 `COND("部位特化")` 那套（本作无），后者要 AM 的**按孔液体追加**源轴
 *   （本作只有一条 `source:10 液体追加`）✗ ⇒ 两条都记档。
 *
 * @param {number} cid 目标
 */
function lubricant_growth(cid) {
  const lust = era.get(`delta:${cid}:5`) || 0; // CUP:欲情（本作的 delta 就是 AM 的 CUP）

  // ============================================================
  // 【清账 2026-10-17】AM `TRACHECK.ERB:377-390` 的**部位特化 BONUS**
  //   （原先记档「未落：要 `COND("部位特化")` 那套（本作无）」—— 核后**大部分可落**）
  //   `CUP_SP = GET_PALAMLV(SOURCE:Ｃ*TALENT:淫核 + Ｖ*淫壷 + Ａ*尻穴狂い
  //                          + Ｂ*淫乳 + Ｍ*蕩唇 + 尿道*尿道狂い) * 500`
  //   ⚠ 缺件：`Ｍ快楽`（本作无口部快感轴）与 `蕩唇`（本作无该素质）**不计** ——
  //     这与 AM 对「未持有蕩唇者」的结果**完全一致**。
  //   另：`:380` 的 `SOURCE:充足 += …` **落不了** —— 本作 `Source.yml` 没有「充足」轴
  //     （AM 的 `4 充足` 无对位）⇒ 只落 Ｖ潤 那半。
  // ============================================================
  const sp_src =
    src(0) * (era.get(`talent:${cid}:230`) || 0) + // Ｃ快楽 × 淫核(230)
    src(1) * ((era.get(`talent:${cid}:232`) || 0) + (era.get(`talent:${cid}:375`) || 0)) + // Ｖ快楽 × (淫壷232 + 两穴狂375)
    src(2) * ((era.get(`talent:${cid}:77`) || 0) + (era.get(`talent:${cid}:375`) || 0)) + // Ａ快楽 × (尻穴狂77 + 两穴狂375)
    src(17) * (era.get(`talent:${cid}:231`) || 0) + // Ｂ快楽 × 淫乳(231)
    src(9) * (era.get(`talent:${cid}:334`) || 0); // 尿道快楽 × 尿道狂(334)
  if (sp_src > 0 && !(era.get(`talent:${cid}:122`) || 0)) {
    // `:382` `IF TALENT:オトコ == 0`（有阴道的角色）
    const cup_sp = palam_level(sp_src) * 500; // `:378`
    const des2 = Math.min(abl(cid, 11), 10) + 2; // `MIN(ABL:欲望, 10) + 2`
    const inc = Math.trunc((cup_sp * des2 * 2) / 300); // `:384-388` 的 `…×2/300`
    const easy = era.get(`talent:${cid}:42`) || 0;
    if (easy) era.add(`delta:${cid}:20`, up_palam_lv(inc, 1)); // `:384` 容易湿 → UP_PALAMLV
    else if (era.get(`talent:${cid}:43`) || 0) era.add(`delta:${cid}:20`, down_palam_lv(inc, 1)); // `:386`
    else era.add(`delta:${cid}:20`, inc); // `:388`
  }

  // ============================================================
  // 【清账 2026-10-17】AM `TRACHECK.ERB:672/677` 的**按孔液体追加**
  //   `CUP:Ｖ潤 += SOURCE:Ｖ液体追加` / `CUP:Ａ潤 += SOURCE:Ａ液体追加`
  //   —— 本作原先只有一条通用 `source:10 液体追加`；本轮新增 `19/20` 两条按孔轴
  //   （`yml/Source.yml`），写入点见 `com-caress.js` / `com-vaginasex.js` / `com-analsex.js`。
  // ============================================================
  era.add(`delta:${cid}:20`, src(19)); // Ｖ液体追加
  era.add(`delta:${cid}:21`, src(20)); // Ａ液体追加

  if (lust <= 0) return;

  // —— 淫纹自发热维持欲情（mark:5 >= 2 且当前欲情 >= Lv3 时每回合补欲情）——
  const yin_lv_lub = era.get(`mark:${cid}:5`) || 0;
  if (yin_lv_lub >= 2 && palam_level(era.get(`palam:${cid}:5`) || 0) >= 3) {
    era.add(`delta:${cid}:5`, yin_lv_lub * 40);
  }

  // —— Ｖ潤（`:293-307`）——
  if (!(era.get(`talent:${cid}:122`) || 0) && (era.get(`palam:${cid}:20`) || 0) < 30000) {
    // `LOCAL = MIN(DOWN_PALAMLV(CUP:欲情, 2), 500) + MARK:淫紋*30`
    let local = Math.min(down_palam_lv(lust, 2), 500);
    local += yin_lv_lub * 30;
    // `IF TALENT:容易濕` → `if >= 2` 再加 `×50`，然后 `UP_PALAMLV`
    const easy = era.get(`talent:${cid}:42`) || 0;
    if (easy) {
      if (easy >= 2) local += easy * 50;
      local = up_palam_lv(local, 1);
    } else if (era.get(`talent:${cid}:43`) || 0) {
      // `ELSEIF TALENT:不易濕`
      local = down_palam_lv(local, 1);
    }
    era.add(`delta:${cid}:20`, local); // `CUP:Ｖ潤 += LOCAL`
  }

  // —— Ａ潤（`:309-310`）——
  // AM: `SIF TALENT:腸液分泌体質 && CUP:欲情 > 0 && PALAM:Ａ潤 < 10000`
  //         `CUP:Ａ潤 += DOWN_PALAMLV(CUP:欲情, 1)/2`
  // 【2026-10-18 补】原先这里写的是 `if (false /* 缺件 */ && …)` —— 原因是
  //   `TALENT:腸液分泌体質` 在 AM 是 **135**，而本作 135 已被「未熟」占用，无处安放。
  //   现已取新号 **352**（`yml/Talent.yml`）落地并接上这条分支，与本作其它
  //   身体系素质（348 吸精体质 / 350 发情体质 / 351 射精量强化）同段。
  if ((era.get(`palam:${cid}:21`) || 0) < 10000) {
    if (era.get(`talent:${cid}:352`)) {
      const add352 = Math.floor(down_palam_lv(lust, 1) / 2);
      era.add(`delta:${cid}:21`, add352);
      era.add(`delta:${cid}:3`, Math.floor(add352 / 2));
    } else if (lust > 0 && (up(2) > 0 || src(2) > 0)) {
      const add_a = Math.max(40, Math.floor(down_palam_lv(lust, 1) / 3));
      era.add(`delta:${cid}:21`, add_a);
      era.add(`delta:${cid}:3`, Math.floor(add_a / 2));
    }
  }
}

function palam_up_check() {
  // FOR UPCOUNT,0,16 的 UPID 序（0,1,2,14,3,4,...,13,15）
  // 【2026-10-17 操作者拍板】UPID 15（口腔）**提到 14（乳房）之后** —— 它是身体类，
  // 结算行要出现在第一条分割线**上面**（阴核/乳房那组里），而不是排在最后。
  // 【2026-10-17 修】补齐 AM 追加的三个轴：16 尿道 / 20 Ｖ潤 / 21 Ａ潤。
  //   原 ORDER 里没有它们 => 结算表**永不显示**这三个轴的增减（值却在算、:3310 还在写 delta:20）。
  //   都归身体组（14/15/16 是「按孔的快感」，3/20/21 是「润泽」），排在心理组之前。
  const ORDER = [0, 1, 2, 14, 17, 16, 15, 3, 20, 21, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
  const touched = [];
  for (const upid of ORDER) {
    if (up(upid) > 0 || down(upid) > 0) {
      // 名列（UPID 15 是 CSTR:7 的癖好名；UPID 0 且男人叫陰莖——沿用该字）
      // 【2026-10-17 热修】PALAM:15 原来**只**取 `cstr:<cid>:7`（角色对"局部"的自定义称呼），
      //   该槽没设时整行表头是空的，玩家看到的是「 0+1200=1200」这种没有名字的结算行。
      //   统一回落到 PALAM 静态名（`palamname`），再兜底「口部」。
      const name =
        upid === 15
          ? era.get(`cstr:${cid}:7`) ||
            era.get(`palamname:${upid}`) ||
            '口部'
          : upid === 0 && tal(122)
            ? '阴茎'
            : `${era.get(`palamname:${upid}`) ?? ''}`;
      const old = palam(upid);
      const u = up(upid);
      const d = down(upid);
      // 【2026-10-23 修】绝顶的 DOWN 在 pain_pleasure_correction 之前算好，
      //   而痛觉补正会把 UP 再压低（最低 10%）⇒ old + u - d 可能为负，
      //   私处/阴核等量表会显示成负值。AM 的 PALAM 不会低于 0，这里钳住。
      const post = Math.max(0, old + u - d);
      // PALAM += UP / PALAM -= DOWN —— ere 侧当场结算
      era.set(`palam:${cid}:${upid}`, post);
      era.print(
        name +
          figure_indent_2(old) +
          old +
          (u > 0 ? `+${figure_indent_2(u)}${u}` : NBSP.repeat(7)) +
          (d > 0 ? `-${figure_indent_2(d)}${d}` : NBSP.repeat(7)) +
          `=${figure_indent_2(post)}${post}` +
          palam_message(upid),
        { color: COLORS.number }, // 【#802】数值结算行（青绿）
      );
      touched.push(upid);
    }
    // 三处分隔线（SIF UPID == 21/3/10——读的仍是本轮 UP）
    // 【2026-10-17 修】第一道线从 `upid === 15` 再挪到 `upid === 21`：
    //   ORDER 补齐 16 尿道 / 20 Ｖ潤 / 21 Ａ潤 之后，身体组的最后一项是 21，
    //   线要在它之后画 —— 这样「阴核/私处/肛门/乳房/口腔/尿道/润滑/Ｖ潤/Ａ潤」
    //   全在线**上面**，「恭顺/欲情/…/抑郁」在线**下面**。
    if (
      upid === 21 &&
      (up(0) > 0 ||
        up(1) > 0 ||
        up(2) > 0 ||
        up(14) > 0 ||
        up(15) > 0 ||
        up(16) > 0 ||
        up(17) > 0 ||
        up(3) > 0 ||
        up(20) > 0 ||
        up(21) > 0)
    ) {
      era.print('-------------------------------');
    }
    if (upid === 3 && up(3) > 0) {
      era.print('-------------------------------');
    }
    if (upid === 10) {
      era.print('-------------------------------');
    }
  }
  // 循环外统一清零（引擎 nextTurnInTrain 的 delta→palam 由此成为无操作，
  // 不与行内结算双重累加——文件头的职责划分说明）
  for (const upid of touched) {
    era.set(`delta:${cid}:${upid}`, 0);
  }
}

// palam_up_check_mini：自动调教专用的静默结算——不打印任何
// 行（三处 PRINT/CALL PALAM_MESSAGE_MINI 均不移植）。UPID 序与完整版
// palam_up_check 相同（0,1,2,14,3,…,13,15）：14 号位稳快乐在 C/V/A 之后，
// 15 号（CSTR:7 的癖好名）收尾；UPID 14 单次结算、UPID 15 照常写回。
// delta 表由本模块当场结算进 palam 并清零、令引擎 nextTurnInTrain 的通用
// 结算成为无操作（见文件头顶部 delta/palam 结算职责划分的说明）——这是
// ere 自身承担的收尾职责。ORDER 不含 15 会让 touched 永远漏收 15，
// delta:15 残留到引擎的 nextTurnInTrain 就会被重新累加进 palam，等于
// 未生效的收益意外实现（issue #461 验收发现），故 ORDER 末位必须收 15。
function palam_up_check_mini() {
  // 【2026-10-17 操作者拍板】UPID 15（口腔）**提到 14（乳房）之后** —— 它是身体类，
  // 结算行要出现在第一条分割线**上面**（阴核/乳房那组里），而不是排在最后。
  // 【2026-10-17 修】补齐 AM 追加的三个轴：16 尿道 / 20 Ｖ潤 / 21 Ａ潤。
  //   原 ORDER 里没有它们 => 结算表**永不显示**这三个轴的增减（值却在算、:3310 还在写 delta:20）。
  //   都归身体组（14/15/16 是「按孔的快感」，3/20/21 是「润泽」），排在心理组之前。
  const ORDER = [0, 1, 2, 14, 17, 16, 15, 3, 20, 21, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
  const touched = [];
  for (const upid of ORDER) {
    if (up(upid) > 0 || down(upid) > 0) {
      era.set(
        `palam:${cid}:${upid}`,
        Math.max(0, palam(upid) + up(upid) - down(upid)),
      );
      touched.push(upid);
    }
  }
  for (const upid of touched) {
    era.set(`delta:${cid}:${upid}`, 0);
  }
}

// loselife_bar / losevital_bar：损耗条（32 格）。返回串，
// 与其后的「 -N 」由调用方拼成一行（同行累积）
function loss_bar(label, base, maxbase, loss, vital_variant) {
  if (maxbase <= 0) {
    return '';
  }
  let a = vital_variant
    ? idiv(base * 32 + 16, maxbase)
    : idiv(base * 32, maxbase);
  if (base < 0) {
    a = 0;
  }
  let b = vital_variant
    ? idiv(loss * 32 + 16, maxbase) + 1
    : idiv(loss * 32, maxbase) + 1;
  if (base < 0) {
    b = 0;
  }
  return ` ${label}[${'='.repeat(Math.max(a, 0))}${'-'.repeat(Math.max(b, 0))}${'.'.repeat(
    Math.max(32 - a - b, 0),
  )}]`;
}

// —— source_check 主体（按既有顺序编排） ——

/**
 * 【⑦ N3-010】AM `TRACHECK.ERB:273-286` 的「**痛覚による快感補正**」。
 *
 * ```erb
 * ;痛覚による快感補正（ペナルティだが、受虐狂な人にはちょっとだけ獎勵）
 * IF CUP:苦痛 >= 100
 *     LOCAL = LIMIT(100 - GET_PALAMLV(CUP:苦痛)*20 + ABL:受虐属性*20, 10, 110)
 *     CUP:快Ｃ/快Ｖ/快Ａ/快Ｂ/快Ｍ/快尿 = MULTIPLY(CUP:*, LOCAL)   ; 百分比
 *     DOWNBASE:体力 = MULTIPLY(DOWNBASE:体力, 100 + (GET_PALAMLV(CUP:苦痛)*(GET_PALAMLV(CUP:苦痛)+1)/2)*10)
 * ENDIF
 * ```
 *
 * 语义：**剧痛会压制所有快感**（每高一级 −20%），但**受虐属性每级 +20% 抵回来**，
 * 且下限 10% / 上限 110%（受虐高的人反而**略微增益**，故注释说「ペナルティだが、
 * 受虐狂な人にはちょっとだけ獎勵」）。同时剧痛的**体力消耗按三角数平方增长**。
 *
 * == 槽位对照（本作）==
 * - `CUP:苦痛` → 本作 **`palam:{cid}:5`**（苦痛）。依据：本文件 `:2842-2845` 已记
 *   「AM 的 `CUP:苦痛` 即同一累积量，本作直接累加进 `PALAM:苦痛`，无换算」。
 * - `GET_PALAMLV` → 本作 `era-utils/palam-level.js` 的 `palam_level`（同一张引擎 PALAMLV）。
 * - `CUP:快Ｃ/Ｖ/Ａ/Ｂ/Ｍ/快尿` → 本作 **`delta:{cid}:{0,1,2,14,16}`**（快感轴
 *   阴核 0 / 私处 1 / 肛门 2 / 乳房 14 / 尿道 16；`:2023` 的「快感合计」用的就是这五个）。
 *   ⚠ **AM 有六个轴（含 快Ｍ），本作只有五个** —— 本作没有「乳头快感」独立轴
 *   （乳房 14 覆盖），故本函数按本作的五个轴乘算，AM 的 快Ｍ 那一份并入乳房。
 * - `DOWNBASE:体力` → 本作 `deltabase:{cid}:0`。
 * - `ABL:受虐属性` → 本作 **`abl:21 抖M气质`**（⚠ 两边号错开一位，见 `com-urethra.js` 的 A_MASOCHISM）。
 *
 * @returns {void}
 */
function pain_pleasure_correction() {
  // ⚠ 轴号以 `yml/Palam.yml` 全量为准（**权威**）：
  //   0 阴核 / 1 私处 / 2 肛门 / 3 润滑 / 4 恭顺 / 5 欲情 / 6 屈服 / 7 习得 /
  //   8 耻情 / **9 苦痛** / 10 恐怖 / 11 反感 / 12 不快 / 13 抑郁 / 14 乳房 / 15 局部 / 16 尿道
  //   AM `IF CUP:苦痛 >= 100` 判定的是**本回合新增苦痛**（`up(P_PAIN)` / `src(6)`），
  //   而非整场累计的 `palam:9`，否则一旦前序回合产生过苦痛就会永久将后续所有快感压到 10%。
  const pain = up(P_PAIN) || src(6) || 0; // 本回合苦痛增量（CUP:苦痛）
  if (pain < 100) return; // AM：`IF CUP:苦痛 >= 100`
  const lv = palam_level(pain); // GET_PALAMLV(CUP:苦痛)
  const maso = abl(A_MASOCHISM); // ABL:受虐属性（本文件顶部的单参 abl(i)）
  // 373 极度受虐（AM `ERB/TRAIN/TRACHECK.ERB:273-286` / eraYM `SOURCE_CHECK.ERB:835-880`）：
  // 完全豁免苦痛对五轴快感的压制，并将剧痛逆转为 125% 快感增幅
  const factor = (era.get(`talent:${cid}:373`) || tal(373))
    ? 125
    : Math.min(Math.max(100 - lv * 20 + maso * 20, 10), 110); // LIMIT(…, 10, 110)

  // CUP:快* ×= LOCAL% —— 本作的快感轴（正数保底 1，防整数截断归零）
  for (const axis of PLEASURE_AXES) {
    const v = era.get(`delta:${cid}:${axis}`) || 0;
    if (v > 0) {
      const eff_factor =
        (axis === 1 && src(1) > 0) || (axis === 2 && src(2) > 0)
          ? Math.max(factor, 55)
          : factor;
      era.set(`delta:${cid}:${axis}`, Math.max(1, Math.trunc((v * eff_factor) / 100)));
    }
  }

  // DOWNBASE:体力 ×= 100 + (lv*(lv+1)/2)*10 （百分比）
  const lose = era.get(`deltabase:${cid}:0`) || 0;
  if (lose) {
    const pct_down = 100 + ((lv * (lv + 1)) / 2) * 10;
    era.set(`deltabase:${cid}:0`, Math.trunc((lose * pct_down) / 100));
  }
}


/**
 * 【0.6.9 地文②：新增素质生效时的调教现场差分描写（v1.0.5 WO-1 重构）】
 * 失神/刚苏醒当回合静音；使用临时位掩码 tflag:9383 实现单场限 1 次 + 20% 概率 + 单回合最多 1 条
 * （380 虚张声势崩溃判定保留 tflag:9380 必触语义），按场景专一度由高到低排布。
 * @param {number} target_cid 调教目标
 * @param {number} trainer_id 调教者
 */
function emit_new_talent_train_narrative(target_cid, trainer_id) {
  if (
    !target_cid ||
    target_cid <= 0 ||
    passout_state.get(target_cid) > 0 ||
    tflag(896) === 3 ||
    tflag(897) === 3 ||
    tflag(898) === 3
  ) {
    return;
  }

  const t_name = era.get(`callname:${target_cid}:-1`) || '她';
  const p_name = era.get(`callname:${trainer_id}:-1`) || '你';
  const com = era_flag.selectcom || 0;
  const pls_total = up(0) + up(1) + up(2) + up(14) + up(16);
  const climax_sum =
    (era.get(`nowex:${target_cid}:0`) || 0) +
    (era.get(`nowex:${target_cid}:1`) || 0) +
    (era.get(`nowex:${target_cid}:2`) || 0) +
    (era.get(`nowex:${target_cid}:3`) || 0) +
    (era.get(`nowex:${target_cid}:7`) || 0) +
    (era.get(`nowex:${target_cid}:8`) || 0);
  const gagged = (era.get(`tequip:${target_cid}:45`) || 0) !== 0;
  const is_fallen =
    (era.get(`talent:${target_cid}:85`) || 0) !== 0 ||
    (era.get(`talent:${target_cid}:76`) || 0) !== 0;

  // tflag:9383：本场已播出的素质位掩码（bits 0..20，单场结束自动清零）
  let mask = era.get('tflag:9383') || 0;
  const try_emit_talent = (bit, text) => {
    if ((mask & (1 << bit)) !== 0) return false;
    if (Math.random() >= 0.2) return false;
    mask |= 1 << bit;
    era.set('tflag:9383', mask);
    era.print(text);
    return true;
  };

  // 0. 380 虚张声势（崩溃判定：必置 tflag:9380 = 1，首次崩溃必播 1 次并立即返回）
  if ((era.get(`talent:${target_cid}:380`) || 0) !== 0) {
    const already_broken = (era.get('tflag:9380') || 0) !== 0;
    if (up(9) >= 500 || up(10) >= 500 || climax_sum > 0) {
      era.set('tflag:9380', 1);
      if (!already_broken) {
        era.print(
          `【虚张声势/崩溃】在压倒性的苦痛与快感冲击下，${t_name}强撑的傲慢气焰瞬间土崩瓦解，嗓音里带上了再也掩饰不住的哭腔与畏惧。`,
        );
        return;
      }
    }
  }

  // 1. 332 尿道性感（bit 0：尿道绝顶或尿道系指令）
  if (
    (era.get(`talent:${target_cid}:332`) || 0) !== 0 &&
    ((era.get(`nowex:${target_cid}:7`) || 0) > 0 || (com >= 139 && com <= 145))
  ) {
    if (
      try_emit_talent(
        0,
        `【尿道性感】敏感的尿道口传来尖锐的酥麻感，${t_name}小腹骤然绷紧，在近乎失禁的战栗里泄出难以自抑的轻颤。`,
      )
    ) {
      return;
    }
  }

  // 2. 349 子宫性感（bit 1：V 刺激且命中深插/宫口系指令）
  if (
    (era.get(`talent:${target_cid}:349`) || 0) !== 0 &&
    src(1) > 0 &&
    ((com >= 20 && com <= 23) ||
      com === 34 ||
      com === 120 ||
      com === 121 ||
      com === 128 ||
      com === 129 ||
      com === 166)
  ) {
    if (
      try_emit_talent(
        1,
        `【子宫性感】每一次顶入深处撞上宫口，${t_name}的小腹便剧烈抽搐起来，酸麻快感直冲脑海，连指尖都无力地蜷缩发抖。`,
      )
    ) {
      return;
    }
  }

  // 3. 371 接吻魔（bit 2：仅限接吻系指令或持续接吻状态）
  if (
    (era.get(`talent:${target_cid}:371`) || 0) !== 0 &&
    (com === 6 ||
      com === 62 ||
      com === 120 ||
      com === 121 ||
      (era.get(`tequip:${target_cid}:6`) || 0) !== 0)
  ) {
    if (
      try_emit_talent(
        2,
        `【接吻魔】双唇相触的瞬间，${t_name}便如饮醇酒般主动探出香舌纠缠上来，眼神迷离得连腰肢都软成了一滩春水。`,
      )
    ) {
      return;
    }
  }

  // 4. 353 荡唇（bit 3：未戴口塞且口部绝顶或唇舌系指令，排在 371 之后单回合互斥）
  if (
    (era.get(`talent:${target_cid}:353`) || 0) !== 0 &&
    !gagged &&
    ((era.get(`nowex:${target_cid}:8`) || 0) > 0 || [6, 31, 32, 62, 140].includes(com))
  ) {
    if (
      try_emit_talent(
        3,
        `【荡唇】仅仅是唇瓣与口腔被翻搅撩拨，${t_name}的眼角便泛起湿润春意，舌尖顺从地缠上${p_name}，连呼吸都变得黏腻灼热。`,
      )
    ) {
      return;
    }
  }

  // 5. 372 精爱味觉（bit 4：口侍/射精/饮精生效，排除纯中出 tflag(2)）
  if (
    (era.get(`talent:${target_cid}:372`) || 0) !== 0 &&
    (tflag(0) || tflag(1) || tflag(9) || [4, 30, 31, 32, 34, 36, 68, 80, 140, 151].includes(com))
  ) {
    if (
      try_emit_talent(
        4,
        `【精爱味觉】嗅到浓烈的雄性气息与白浊滋味，${t_name}喉咙里发出贪婪的咕咚吞咽声，舌尖将每一滴残汁都视若珍馐般舔舐殆尽。`,
      )
    ) {
      return;
    }
  }

  // 6. 354 易绝顶（bit 5：仅真实绝顶时触发）
  if ((era.get(`talent:${target_cid}:354`) || 0) !== 0 && climax_sum > 0) {
    if (
      try_emit_talent(
        5,
        `【易绝顶】仅仅是这一记撩拨，${t_name}早已熟透的敏感躯体便毫无防备地绷直了脚背，在一波接一波的痉挛中迎来了绝顶。`,
      )
    ) {
      return;
    }
  }

  // 7. 89 暴露狂（bit 6：摄影/野外曝光或高耻情上升）
  if (
    (era.get(`talent:${target_cid}:89`) || 0) !== 0 &&
    ((era.get(`tequip:${target_cid}:53`) || 0) !== 0 ||
      (era.get(`tequip:${target_cid}:54`) || 0) !== 0 ||
      up(8) >= 1000)
  ) {
    if (
      try_emit_talent(
        6,
        `【暴露狂】赤裸示人的羞耻非但没有让${t_name}退缩，反而引燃了她骨子里的亢奋，肌肤泛起潮红，腰肢不自觉地挺得更开。`,
      )
    ) {
      return;
    }
  }

  // 8. 356 奉仕天性（bit 7：仅限奉仕系指令）
  if (
    (era.get(`talent:${target_cid}:356`) || 0) !== 0 &&
    ((com >= 30 && com <= 38) ||
      (com >= 66 && com <= 71) ||
      com === 63 ||
      com === 142 ||
      com === 215 ||
      com === 216)
  ) {
    const is_devoted =
      is_fallen ||
      (era.get(`abl:${target_cid}:10`) || 0) >= 3 ||
      (era.get(`abl:${target_cid}:16`) || 0) >= 3;
    const text = is_devoted
      ? `【奉仕天性】${t_name}顺着${p_name}每一次呼吸的起伏细致调整着侍奉的力道，眉眼间满是以取悦主人为荣的温顺与虔诚。`
      : `【奉仕天性】即便心里仍在抗拒，${t_name}镌刻在身体本能里的侍奉技巧还是下意识顺着${p_name}的呼吸调整了力道。`;
    if (try_emit_talent(7, text)) {
      return;
    }
  }

  // 9. 358 雌性本能（bit 8：V 刺激且高欲情或持有 350）
  if (
    (era.get(`talent:${target_cid}:358`) || 0) !== 0 &&
    src(1) > 0 &&
    (palam(5) + up(5) >= PALAMLV[3] || (era.get(`talent:${target_cid}:350`) || 0) !== 0)
  ) {
    if (
      try_emit_talent(
        8,
        `【雌性本能】体内被彻底唤醒的渴望盖过了理智，${t_name}的秘处贪婪地收缩挽留着${p_name}，仿佛本能地渴求着被彻底占有。`,
      )
    ) {
      return;
    }
  }

  // 10. 375 两穴狂（bit 9：私处或后庭快感生效，区分双穴/单穴文案）
  if ((era.get(`talent:${target_cid}:375`) || 0) !== 0 && (src(1) > 0 || src(2) > 0)) {
    const text =
      src(1) > 0 && src(2) > 0
        ? `【两穴狂】前后双穴同时被滚烫填满的极致快感令${t_name}彻底失神，隔着薄薄的肉壁疯狂绞紧${p_name}不肯放松分毫！`
        : `【两穴狂】被开发透彻的肉壁贪婪地吸附着${p_name}，连另一处空虚的秘穴也随着抽送一缩一缩地淌出蜜汁。`;
    if (try_emit_talent(9, text)) {
      return;
    }
  }

  // 11. 373 极度受虐（bit 10：苦痛源生效）
  if ((era.get(`talent:${target_cid}:373`) || 0) !== 0 && (src(6) > 0 || up(9) > 0)) {
    if (
      try_emit_talent(
        10,
        `【极度受虐】剧烈的苦痛非但没有令${t_name}退缩，反而化作窜遍尾椎的病态电流，令她仰起脖颈在凌虐中颤栗着漫出淫靡爱液。`,
      )
    ) {
      return;
    }
  }

  // 12. 381 心智壁垒（bit 11：未陷落且苦痛/恐怖大幅上升）
  if (
    (era.get(`talent:${target_cid}:381`) || 0) !== 0 &&
    !is_fallen &&
    (up(9) >= 500 || up(10) >= 500)
  ) {
    if (
      try_emit_talent(
        11,
        `【心智壁垒】即便苦痛与恐惧步步紧逼，${t_name}依然死死守住心底最后一道防线，冷冽的目光没有半分动摇与妥协。`,
      )
    ) {
      return;
    }
  }

  // 13. 382 依存体质（bit 12：陷落或从顺 Lv4+ 且亲密/奉仕系指令）
  if (
    (era.get(`talent:${target_cid}:382`) || 0) !== 0 &&
    (is_fallen || (era.get(`abl:${target_cid}:10`) || 0) >= 4) &&
    [0, 3, 5, 6, 20, 22, 30, 31, 32, 33, 34].includes(com)
  ) {
    if (
      try_emit_talent(
        12,
        `【依存体质】${t_name}几乎是将全身重量都毫无防备地靠向${p_name}，顺从地贴紧掌心，仿佛只要稍一抽离便会陷入不安。`,
      )
    ) {
      return;
    }
  }

  // 14. 378 精神洁癖（bit 13 破防 / bit 14 未破防）
  if ((era.get(`talent:${target_cid}:378`) || 0) !== 0 && (src(8) > 0 || up(8) > 0 || up(12) > 0)) {
    if (palam(8) + up(8) >= PALAMLV[3]) {
      if (
        try_emit_talent(
          13,
          `【精神洁癖/破防】高洁的自尊在满身狼藉的淫靡羞耻中被彻底碾碎，${t_name}紧闭双眼浑身发抖，屈辱的泪水与顺从感一同决堤。`,
        )
      ) {
        return;
      }
    } else {
      if (
        try_emit_talent(
          14,
          `【精神洁癖】面对粘腻的体液与亵渎，${t_name}厌恶地蹙紧眉头试图别开视线，紧绷的指尖由于强烈的洁癖而微微发白。`,
        )
      ) {
        return;
      }
    }
  }

  // 15. 379 闷骚禁欲（bit 15 决堤 / bit 16 压抑）
  if ((era.get(`talent:${target_cid}:379`) || 0) !== 0 && pls_total > 0) {
    if (palam(5) + up(5) >= PALAMLV[3]) {
      if (
        try_emit_talent(
          15,
          `【闷骚禁欲/决堤】积压在禁欲外壳下的情火彻底冲垮了理智，平日里端庄克制的${t_name}呼吸灼热凌乱，腰肢不知羞耻地主动迎合起来！`,
        )
      ) {
        return;
      }
    } else {
      if (
        try_emit_talent(
          16,
          `【闷骚禁欲】${t_name}死死咬着下唇装出冷淡禁欲的模样，可微微战栗的大腿根部却出卖了她正在积蓄的暗火。`,
        )
      ) {
        return;
      }
    }
  }

  // 16. 380 虚张声势（bit 17：未崩溃且未戴口塞时的常态嘴硬）
  if (
    (era.get(`talent:${target_cid}:380`) || 0) !== 0 &&
    !gagged &&
    (era.get('tflag:9380') || 0) === 0 &&
    up(11) > 0
  ) {
    if (
      try_emit_talent(
        17,
        `【虚张声势】${t_name}昂着下巴用冷笑掩饰心底的慌乱，嘴上仍不肯向${p_name}吐露半句软话。`,
      )
    ) {
      return;
    }
  }

  // 17. 355 娇喘体质（bit 18：未戴口塞且快感触发）
  if ((era.get(`talent:${target_cid}:355`) || 0) !== 0 && !gagged && pls_total > 0) {
    if (
      try_emit_talent(
        18,
        `【娇喘体质】${t_name}拼命想要咬住嘴唇，喉间却仍不受控制地漏出甜腻婉转的娇啼，回荡在室内的靡音令她自己也耳根通红。`,
      )
    ) {
      return;
    }
  }

  // 18. 359 魔性媚音（bit 19：未戴口塞且快感或性行动触发）
  if ((era.get(`talent:${target_cid}:359`) || 0) !== 0 && !gagged && (pls_total > 0 || src(4) > 0)) {
    if (
      try_emit_talent(
        19,
        `【魔性媚音】${t_name}唇间溢出的每一声轻喘都仿佛带着勾魂摄魄的韵律，酥麻入骨的媚音在耳畔久久萦绕。`,
      )
    ) {
      return;
    }
  }

  // 19. 357 芳醇体香（bit 20：快感或欲情上升）
  if ((era.get(`talent:${target_cid}:357`) || 0) !== 0 && (pls_total > 0 || up(5) > 0)) {
    if (
      try_emit_talent(
        20,
        `【芳醇体香】随着体温升高，${t_name}微湿的肌肤间弥漫开馥郁甜美的催情花香，令室内的气氛愈发靡丽躁动。`,
      )
    ) {
      return;
    }
  }
}

on('SOURCE_CHECK', async () => {
  cid = era_flag.target;
  player = era_flag.player;
  down_map.clear();

  // 指令口上（SIF FLAG:7 > 0 / CALL KOJO_MESSAGE_COM——真身在
  // kojo/kojo-system.js，#46：总开关 + 存在判定 + 性格分发，K3/K5 已实现）
  // 【#802】整块口上走 narrative 上下文：引号行=口上橙，其余=地文蓝
  if ((era.get('flag:7') || 0) > 0) {
    await with_style('narrative', () => kojo_message_com());
  }

  // 避孕套判定（#461 落真身）。谁在戴：TEQUIP:35（主人避孕套，属
  // event 域，本域内直写）/ TEQUIP:36（助手避孕套，属 train 域，跨域写走
  // #461 新补门面）命中同一组射精类 TFLAG 即清位。TFLAG:0/1/2/4/5/7/8/9
  // 属 train 域、TFLAG:18 属 dungeon 域，读写均走各自门面
  // （game.train.*/game.dungeon.*）。
  const condom_ejac_hit = () =>
    game.train.口中射精 ||
    game.train.手中射精 ||
    game.train.性交射精 ||
    game.train.接吻射精 ||
    game.train.舔阴射精 ||
    game.train.主人犯助手射精 ||
    game.train.口交射精后 ||
    game.train.股间射精 ||
    game.dungeon.足交射精或处遇口上;
  const clear_condom_ejac = () => {
    game.train.口中射精 = 0;
    game.train.手中射精 = 0;
    game.train.性交射精 = 0;
    game.train.接吻射精 = 0;
    game.train.舔阴射精 = 0;
    game.train.主人犯助手射精 = 0;
    game.train.口交射精后 = 0;
    game.train.股间射精 = 0;
    game.dungeon.足交射精或处遇口上 = 0;
  };
  if (
    era_flag.assiplay === 0 &&
    chara(cid).event.主人避孕套 &&
    condom_ejac_hit()
  ) {
    era.print('射在避孕套里，本次不计入受孕判定。');
    chara(cid).event.主人避孕套 = 0;
    clear_condom_ejac();
    // 套内精液入库 —— **本移植新增**（AM `SETFLAG_EVENT.ERB:686-691`）。
    // AM 的链是：射精时 `CFLAG:角色:套套内精液 += NOWEX:射精量`（:894），
    // 摘套时把该角色的存量汇入 `ITEM:套套内精液` 并 `ITEM:用过的避孕套/
    // 未飲的避孕套 += 1`，喝掉时 `ITEM:套套内精液 = 0`（:2209）。
    // 魔王原版只有一次性避孕套（Item.csv:24「使い捨て」），射精后只清标志、
    // **不记录套内精液量**，故本移植补一个 `item:44 套套内精液` 计数。
    // 标定说明：AM 累加的是 `NOWEX:射精量`（约 3-20/次），本移植按**只数**累加
    // （+= 1，因为魔王的避孕套是一次性的、每只恰好一次射精）；AM 的
    // `(量+4)/5` 在这里读作「每 5 只升一档」，见 com-bath.js 的 source151。
    era.add('item:44', 1);
  } else if (
    era_flag.assiplay &&
    chara(cid).train.助手避孕套 &&
    condom_ejac_hit()
  ) {
    era.print('射在避孕套里，本次不计入受孕判定。');
    chara(cid).train.助手避孕套 = 0;
    clear_condom_ejac();
    era.add('item:44', 1); // 套内精液入库（同上，本移植新增）
  }

  // 避孕套判定·助手射精（同段内独立 IF，紧接上段）：与上面「调教者是谁」
  // 的条件无关，TEQUIP:36 若已被上一段清零则本段条件自然不成立（段内
  // 顺序执行，照写）
  if (chara(cid).train.助手避孕套 && game.train.助手射精 && era_flag.assi > 0) {
    era.print(
      `射在避孕套里（${era.get(`callname:${era_flag.assi}:-2`) ?? ''}），本次不计入受孕判定。`,
    );
    chara(cid).train.助手避孕套 = 0;
    game.train.助手射精 = 0;
  }

  // CUSTOMDRAWLINE ‥ —— ere 的 drawLine 是实线（实机参数只按类型取值，不按名匹配；
  // 见 issue #45；TRAIN_MESSAGE_B/A 的同类分隔线同此）
  era.drawLine();

  // 装备持续效果组（SIF TEQUIP:n / CALL EQUIP_COM<n> 链，#223
  // 接通）：按链序遍历装备位。EQUIP_COM_CHAIN 的每个号都已注册进
  // equip_com_family（道具/SM/特殊/重度/触手各族的 EQUIP_COM 注册），链上
  // 不再有缺失位——缺位回落分支随占位机制一并删除（#638）
  for (const [bit, com] of EQUIP_COM_CHAIN) {
    if (!era.get(`tequip:${cid}:${bit}`)) {
      continue;
    }
    await equip_com_family.call(com);
  }

  // 【v0.8.4 插入中持续状态结算】当处于 [插入中] 且本回合执行的是非体位切换的其他兼容指令（如接吻/爱抚/胸爱抚等）时，
  // 持续提供对应孔位的摩擦快感源并累加私处/肛门/尿道与性交经验。
  {
    const {
      current_group,
      current_hole,
      INSERT_HOLE,
      HOLE_V,
      HOLE_A,
      HOLE_URETHRA,
    } = require('#/system/train/position-state');
    const cur_g = current_group(cid);
    const cur_h = current_hole(cid);
    const cur_com = era_flag.selectcom || 0;
    if (
      cur_g > 0 &&
      cur_h > 0 &&
      !INSERT_HOLE[cur_com] &&
      cur_com !== 166 &&
      cur_com !== 167 &&
      cur_com !== 74
    ) {
      if (cur_h === HOLE_V) {
        era.print('<V插入中>');
        const v_add = [100, 240, 520, 950, 1450, 1950][Math.min(abl(2), 5)];
        set_src(1, src(1) + v_add);
        set_src(3, src(3) + 80);
        set_src(11, src(11) + 100);
        set_src(19, src(19) + 120 + abl(2) * 40);
        chara(cid).dungeon.私处经验 += 1;
        era.print('私处经验+1');
        chara(cid).dungeon.性交经验 += 1;
        era.print('性交经验+1');
        era.add(`exp:${cid}:4`, 1);
        era.print('V性交经验+1');
      } else if (cur_h === HOLE_A) {
        era.print('<A插入中>');
        const a_add = [100, 240, 520, 950, 1450, 1950][Math.min(abl(3), 5)];
        set_src(2, src(2) + a_add);
        set_src(13, src(13) + 200);
        set_src(11, src(11) + 100);
        set_src(20, src(20) + 150 + abl(3) * 50);
        chara(cid).dungeon.肛门经验 += 1;
        era.print('肛门经验+1');
        chara(cid).dungeon.性交经验 += 1;
        era.print('性交经验+1');
        era.add(`exp:${cid}:6`, 1);
        era.print('A性交经验+1');
      } else if (cur_h === HOLE_URETHRA) {
        era.print('<尿道插入中>');
        const u_add = [60, 150, 350, 600, 900, 1200][Math.min(abl(5), 5)];
        set_src(20, src(20) + u_add);
        set_src(13, src(13) + 150);
        set_src(11, src(11) + 80);
        era.add(`exp:${cid}:67`, 1);
        era.print('尿道经验+1');
        era.add(`exp:${cid}:68`, 1);
        era.print('尿道性交经验+1');
      }
    }
  }

  // 【一有破绽就接吻】持续接吻结算：不占口部兼容动作追加接吻 SOURCE / 污垢交换 / 接吻经验
  require('#/system/train/continuous-kiss').apply_continuous_kiss_source(
    cid,
    era_flag.player,
  );

  // 调教者侧检查三连
  source_sex_check();
  player_skill_check();
  master_skill_check();

  // 服装（CFLAG:42 == 11 && CFLAG:40 & 64 的茲古着ぐるみ减益）：
  // 着衣位无写入路径，照写条件
  if (
    (era.get(`cflag:${cid}:42`) || 0) === 11 &&
    (era.get(`cflag:${cid}:40`) || 0) & 64
  ) {
    set_src(6, times(src(6), 0.1));
    if (!era.get(`tequip:${cid}:90`)) {
      set_src(0, times(src(0), 0.1));
      set_src(1, times(src(1), 0.1));
      set_src(2, times(src(2), 0.1));
      set_src(17, times(src(17), 0.1));
    }
  }

  // 近亲与处女丧失（两个检查函数，正文为登记说明）
  incest_sex_check();
  lost_virgin_check();
  // 初吻（TFLAG:13 由接吻指令置位）
  if (tflag(13)) {
    era.print('初吻');
  }

  // 淫纹刻印被动脉动快 V（位于 lost_virgin_check 之后，绝不误破处女膜）
  apply_yin_mark_passive_v({ emit_text: true });

  // 【⑦ 第十八包 N8-008】AM `TRACHECK.ERB:87-157` 的「拘束による身体の感覚の補正」
  //   —— 按当前拘束族给 SOURCE 的**六轴乘率**（不是加算）。
  //   【2026-10-23 修】原先放在 SOURCE→UP 换算之后，乘率永远作用不到 UP 上
  //   （等于没生效）；挪到换算之前。
  apply_restraint_source_rates(cid, src, set_src);

  // 快乐源的换算（C/V/A/B/FREE/URETHRA）
  source_check_up_c();
  source_check_up_v();
  source_check_up_a();
  source_check_up_b();
  source_check_up_free();
  source_check_up_urethra();
  source_check_up_mouth();

  // 同一指令连续 / 气力 0 的快乐减半
  if (era_flag.selectcom === era_flag.prevcom && tflag(201) !== 1) {
    set_up(0, idiv(up(0), 2));
    set_up(1, idiv(up(1), 2));
    set_up(2, idiv(up(2), 2));
    set_up(14, idiv(up(14), 2));
  }
  if ((era.get(`base:${cid}:1`) || 0) <= 0 && tflag(201) !== 1) {
    set_up(0, idiv(up(0), 2));
    set_up(1, idiv(up(1), 2));
    set_up(2, idiv(up(2), 2));
    set_up(14, idiv(up(14), 2));
  }

  // 相性（快乐系，RELATION:PLAYER）
  const relation_p = era.get(`relation:${cid}:${player}`) || 0;
  if (relation_p !== 0 && tflag(201) !== 1) {
    set_up(0, idiv(up(0) * relation_p, 100));
    set_up(1, idiv(up(1) * relation_p, 100));
    set_up(2, idiv(up(2) * relation_p, 100));
    set_up(14, idiv(up(14) * relation_p, 100));
  }

  // 素质乘算（快乐系）与爱液处理
  up_talent_cva_check();
  love_moist_check_up();

  // 【⑦ 第六包 N3-010】AM `TRACHECK.ERB:273-286` 的「痛覚による快感補正」
  //   —— 必须在 `palam_up_check()`（= `CUP`→`PALAM` 的结算）**之前**跑，
  //      因为它改的是 `CUP:快*`（本作的 `delta:${cid}:{快感轴}`）本身。
  //   【2026-10-23 修】原先放在 ex_check_up（算 DOWN）之后：痛觉把 UP 压到
  //   10% 时，DOWN 仍是按压低前的 UP 算的 ⇒ 结算成负值。挪到绝顶之前，
  //   DOWN 与压低后的 UP 同源。
  pain_pleasure_correction();

  // 绝顶
  await ex_check_up();

  // 【悬赏 42 初尝极乐】本回合目标任意部位绝顶即上报（必须在 ex_check_up 之后，
  //   判定与修因见 system/train/climax-quest.js 文件头）。
  await require('#/system/train/climax-quest').report_climax_once(cid);

  // 调教对象的射精/喷乳/蠕虫出産
  target_ejac_check();
  target_milk_check();
  await target_wormbaby_check();
  // 主人调教的好感度累积
  const favor_gain_r = master_flag_check();

  // 情爱以下全部源换算
  source_check_up_love();
  source_check_up_impulsive();
  source_check_up_achieve();
  source_check_up_pain();
  source_check_up_poison();
  source_check_up_dirty();
  source_check_up_moist();
  source_check_up_desire();
  source_check_up_flasher();
  source_check_up_submit();
  source_check_up_deviate();
  source_check_up_like();

  // 素质乘算（全参数）
  up_talent_check();

  // 相性（感情系：恭顺/欲情/习得/反感/不快/抑郁）
  if (relation_p !== 0) {
    set_up(4, idiv(up(4) * relation_p, 100));
    set_up(5, idiv(up(5) * relation_p, 100));
    set_up(7, idiv(up(7) * relation_p, 100));
    set_up(11, idiv(up(11) * 100, relation_p));
    set_up(12, idiv(up(12) * 100, relation_p));
    set_up(13, idiv(up(13) * 100, relation_p));
  }

  // 同一指令连续（感情系减半）
  if (era_flag.selectcom === era_flag.prevcom) {
    for (const k of [4, 5, 6, 7, 8]) {
      set_up(k, idiv(up(k), 2));
    }
  }

  // TFLAG:59 = PREVCOM（读的是**旧值**——PREVCOM 的更新在其后，
  // ere 侧由回合循环承载，见 train-loop.js 步骤 13）
  era.set('tflag:59', era_flag.prevcom);

  // 气力 0 的感情减半与损耗加倍
  if ((era.get(`base:${cid}:1`) || 0) <= 0) {
    for (const k of [3, 4, 5, 7, 9, 13]) {
      set_up(k, idiv(up(k), 2));
    }
    set_lose(0, lose(0) * 2 + 80);
  }

  // 灵魂错位
  soul_dislocation_debuff();
  // 失神检查（J6 真身，system/train/passout.js——TFLAG:899 的写入
  // 路径，#213 七道检查第四道的置位者）
  await passout_check();
  // 野外 PLAY 中失神 → 解除并带回
  if (
    (era.get(`tequip:${cid}:54`) || 0) > 0 &&
    passout_state.get(cid) > 0
  ) {
    await passout_outdoor();
  }

  // 苦痛的追加损耗
  pain_damage_check_up();

  // 【v0.8.1 魔王霸权·蚀心低语(1B)】：受方每回合体力损耗减轻 15%（单场可多调教数回合）
  try {
    if (
      era_flag.player === 0 &&
      lose(0) > 0 &&
      require('#/chara/maou-sovereign-talent').has_maou_talent('1B')
    ) {
      set_lose(0, Math.max(1, Math.floor(lose(0) * 0.85)));
    }
  } catch (_) {
    log_caught_error('event/source-check:top', _);
  }

  // 体力气力扣减（deltabase → base 当场结算并清零，钳 0..maxbase
  // ——引擎 nextTurnInTrain 的同款语义，见文件头）。损耗值先快照——后面的
  // 损耗条在扣减之后还要读 LOSEBASE，LOSEBASE 独立存活于扣减后
  const lose0 = Math.max(lose(0), 0);
  const lose1 = Math.max(lose(1), 0);
  for (const k of [0, 1]) {
    const loss = lose(k);
    if (loss !== 0) {
      const base = era.get(`base:${cid}:${k}`) || 0;
      const max = era.get(`maxbase:${cid}:${k}`) || 0;
      let next = base - loss;
      if (max > 0) {
        next = Math.max(Math.min(next, max), 0);
      }
      era.set(`base:${cid}:${k}`, next);
      era.set(`deltabase:${cid}:${k}`, 0);
    }
  }

  // 挿しっぱ无判定（TFLAG:60：体位组指令才置 1，爱抚恒 0——条件
  // 挿しっぱ无判定（TFLAG:60：体位组指令才置 1，爱抚恒 0——条件照写）
  era.set('tflag:60', 0);
  {
    const { current_group, current_hole } = require('#/system/train/position-state');
    const keep_inserted = current_group(cid) > 0 && current_hole(cid) > 0;
    if (
      keep_inserted ||
      [
        20, 21, 22, 23, 26, 27, 28, 29, 34, 36, 56, 120, 121, 128, 129, 130, 131,
        132, 133, 134, 136, 137, 140, 141, 142, 143, 144, 145, 166, 167,
      ].includes(era_flag.selectcom || 0)
    ) {
      if (tflag(2) === 0 || palam(5) >= PALAMLV[4]) {
        era.set('tflag:60', 1);
      }
    }
  }

  // 对象侧避孕套：目标射精先消耗避孕套，并清掉 TFLAG:10；后续
  // 内射链看的是清零后的值（这段顺序不可调整）。TEQUIP:37 属 train，
  // source-check 是 system 域，故跨域写走生成门面。
  if (chara(cid).train.对象避孕套 && tflag(10)) {
    era.print(`射在避孕套里（${era.get(`callname:${cid}:-2`) ?? ''}），本次不计入受孕判定。`);
    chara(cid).train.对象避孕套 = 0;
    game.system.对象射精 = 0;
  }

  // 该段后续为膣内射精计数。首段是一个严格的 if / else-if 优先级链；其后
  // 的 COM24/62/65 三条是同一顶层链的后续独立分支。不能按「对称」重排。
  if (tflag(19)) {
    if (tflag(6) && tflag(41) === 1) {
      chara(cid).system.助手膣内射精 += tflag(38);
    } else if (tflag(2) && tflag(40) === 1) {
      chara(cid).system.主人膣内射精 += tflag(38);
    } else if (era.get(`tequip:${cid}:89`) && tflag(16)) {
      chara(cid).dungeon.犬膣内射精 += tflag(16);
    } else if (era_flag.assiplay && tflag(2)) {
      chara(cid).system.助手膣内射精 += tflag(38);
    } else if (tflag(15) && era.get(`tequip:${cid}:55`)) {
      chara(cid).dungeon.怪物膣内射精 += tflag(15);
    } else if (tflag(2)) {
      chara(cid).system.主人膣内射精 += tflag(38);
    } else if (
      era.get(`tequip:${cid}:90`) &&
      era.get(`tequip:${cid}:11`) &&
      tflag(15)
    ) {
      chara(cid).dungeon.怪物膣内射精 += tflag(15);
    }
  } else if (era_flag.selectcom === 24 && tflag(10) && era_flag.assiplay) {
    chara(era_flag.assi).system.对象膣内射精 += tflag(10);
  } else if (era_flag.selectcom === 24 && tflag(10)) {
    chara(MASTER).system.对象膣内射精 += tflag(10);
  } else if (era_flag.selectcom === 62 && tflag(7)) {
    chara(era_flag.assi).system.主人膣内射精 += tflag(7);
  } else if (era_flag.selectcom === 65 && era_flag.assi >= 1 && tflag(10)) {
    chara(era_flag.assi).system.对象膣内射精 += tflag(10);
  }

  // 失禁统一评估（供 emit_incontinence / pissing_ecst_check / kojo_message_palamcng 共享）
  {
    const strong_stim =
      up(0) + up(1) + up(16) >= 3000 || up(9) >= 1500 || up(10) >= 1500;
    const ev = eval_incontinence(cid, { strong_stim });
    era.set(`tflag:${TFLAG_INCONT_GRADE}`, ev.grade);
    era.set(`tflag:${TFLAG_INCONT_REASON}`, ev.reason);
  }

  // 调教文本的后半
  await train_message_a();
  // 【0.6.9 地文②：10 项新增调教/反抗素质生效时的调教差分描写】
  emit_new_talent_train_narrative(cid, player);

  // 失神文本（J6 真身）。两分支（TFLAG:899 < 1 与 ≥ 1）都调
  // PASSOUT_TEXT——未失神回合跑快照 else 段（装备变化的 -1 标记），失神
  // 中另按相位调参数暂存（== 2）/ 回流（== 3，含刻印复查与口上）
  await passout_text();
  if (
    passout_state.get(cid) >= 1 &&
    ((era.get('tflag:896') || 0) === 2 ||
      (era.get('tflag:897') || 0) === 2 ||
      (era.get('tflag:898') || 0) === 2)
  ) {
    // 【2026-10-22 操作者口径 C】失神会把 UP:9（苦痛）清零，而且**不像**
    //   屈服/耻情/恐怖/反感/不快/抑郁（UP:6/8/10-13）那样存进 TFLAG 883-888 在恢复时
    //   返还 —— 魔王 `PASSOUT.ERB:474-482` 就是 `UP:9 = 0` 且不存 9 号（本作照抄）
    //   ⇒ 导致失神的那一回合，疼痛白给。这里补一行提示让玩家看得见，**数值不动**。
    {
      const pain_up = up(9);
      if (pain_up > 0) {
        era.print(`（失神中：苦痛 +${pain_up} 未计入）`);
      }
    }
    passout_palam_check();
  }
  if (
    (era.get('tflag:896') || 0) === 3 ||
    (era.get('tflag:897') || 0) === 3 ||
    (era.get('tflag:898') || 0) === 3
  ) {
    passout_palam_up();
    mark_got_check();
    await kojo_message_markcng();
  }
  // 绝顶漏尿
  await pissing_ecst_check();

  // 参数变动口上 / 刻印取得口上（FLAG:7，#46/#232）
  if ((era.get('flag:7') || 0) > 0) {
    await kojo_message_palamcng();
  }

  // 刻印取得
  mark_got_check();
  if ((era.get('flag:7') || 0) > 0) {
    await kojo_message_markcng();
  }

  // 经验检查；:523 容易陷落
  exp_got_check();
  if (favor_gain_r > 0 && era.get('item:37')) {
    era.print(`好感度上升：${idiv(favor_gain_r, 10)}.${favor_gain_r % 10}％`);
    era.print(`好感度合计：${idiv(era.get(`cflag:${cid}:2`) || 0, 10)}％`);
  }
  sokuochi_check();

  // PRINTW ‥×39（读键；点线逐字）
  era.print('‥'.repeat(39));
  await era.waitAnyKey();

  // 源一览
  show_source();

  // 相性与连续执行的提示行
  if (relation_p !== 0) {
    era.print(`<相性${idiv(relation_p, 100)}.${relation_p % 100}倍>`);
  }
  if (era_flag.selectcom === era_flag.prevcom) {
    era.print('<连续执行同一指令>');
  }

  // PREVCOM = SELECTCOM —— 由回合循环承载（train-loop 步骤 13），
  // 此处不重复写；:547-549 TFLAG:50（上次调教者是主人还是助手）
  game.system.上次调教者是助手 = era_flag.assiplay ? 1 : 0;

  // 体力气力损耗条（含濒死/死亡星标；死亡档显示 BAR 0）——条与
  // 「 -N 」拼为一行（PRINT/PRINTFORM 同行累积 + PRINTL 收行）。
  // 损耗值用扣减前的快照（见上）
  const base0 = era.get(`base:${cid}:0`) || 0;
  const base1 = era.get(`base:${cid}:1`) || 0;
  const max0 = era.get(`maxbase:${cid}:0`) || 0;
  const max1 = era.get(`maxbase:${cid}:1`) || 0;
  if (base0 > 0 && lose0 > 0) {
    era.print(
      `${loss_bar('体力', base0, max0, lose0, false)} -${lose0} ${base0 < 500 ? '★濒死★' : ''}`,
    );
  } else if (base0 < 1) {
    era.print(` 体力[${'.'.repeat(32)}] -${lose0} ★死亡★`);
  }
  if (base1 > 0 && lose1 > 0) {
    era.print(`${loss_bar('气力', base1, max1, lose1, true)} -${lose1} `);
  } else if (base1 < 1) {
    era.print(' 气力[................................] ★气力0★ ');
  }


  // 【B2，操作者 2026-10-16 拍板】AM `TRACHECK.ERB:289-310` 的「愛液処理（欲情と情緒）」
  //   —— 按欲情给 `Ｖ潤` / `Ａ潤` 加算（**加在 delta 上**，与 AM 加 `CUP:` 同一层）。
  lubricant_growth(cid);

  // 参数变动的展示与结算
  palam_up_check();

  // 腔内浴尿冲稀膣内精液池的数值结算行（与单回合 PALAM 增减同款青绿样式）
  {
    const { call_handler } = require('#/system/event-bus-lite');
    const flush = call_handler('train:consume_bath_flush_summary');
    if (flush && flush.cid === cid && flush.delta > 0) {
      const tag =
        flush.after === 0
          ? flush.variant === '子宫'
            ? '子宫内放尿冲净'
            : '膣内放尿冲净'
          : flush.variant === '子宫'
            ? '子宫内放尿冲稀'
            : '膣内放尿冲稀';
      era.print(
        '膣内精液' +
          figure_indent_2(flush.before) +
          flush.before +
          NBSP.repeat(7) +
          `-${figure_indent_2(flush.delta)}${flush.delta}` +
          `=${figure_indent_2(flush.after)}${flush.after}` +
          `（${tag}）`,
        { color: COLORS.number },
      );
    }
  }

  // 结算展示收尾等键（ADR-0009）：源一览、损耗条与参数变动行在上方
  // 「‥×39」的读键之后打印，本回合的输出必须全部被玩家按键确认过，
  // 下一轮换屏才会清掉它们——漏掉这一键，调教循环回到指令菜单的换屏
  // 会抹掉玩家还没读的结算结果。
  await era.waitAnyKey();
});

// SOURCE_CHECK_AUTO（issue #461）：自动调教
// 入口。与 manual 共享大部分函数，但序列不同——不含口上/EQUIP_COM 链/服装
// 减益/近亲处女判定/SOURCE_SEX_CHECK（这些只在 manual 路径出现，
// AUTO 从 PLAYER_SKILL_CHECK 直接起步）、不含"同一指令连续"减半（AUTO 不
// 读 SELECTCOM）、不含两处"相性"梯度块、不含 TFLAG:59 赋值、不含灵魂错位/
// 失神检查、不含挿しっぱ判定
on('SOURCE_CHECK_AUTO', async () => {
  cid = era_flag.target;
  player = era_flag.player;
  down_map.clear();

  // 调教者能力检查
  player_skill_check();
  master_skill_check();

  // 淫纹刻印被动脉动快 V（自动调教同步生效，静默不刷屏）
  apply_yin_mark_passive_v({ emit_text: false });

  // N8-008 拘束乘率：必须作用在 SOURCE 上，放在换算之前（2026-10-23 与 manual 同步）。
  apply_restraint_source_rates(cid, src, set_src);

  // 快乐源换算（C/V/A/B/FREE/URETHRA）
  source_check_up_c();
  source_check_up_v();
  source_check_up_a();
  source_check_up_b();
  source_check_up_free();
  source_check_up_urethra();
  source_check_up_mouth();

  // 气力０的快乐减半（与 manual 同款条件，含 TFLAG:201 豁免）
  if ((era.get(`base:${cid}:1`) || 0) <= 0 && tflag(201) !== 1) {
    set_up(0, idiv(up(0), 2));
    set_up(1, idiv(up(1), 2));
    set_up(2, idiv(up(2), 2));
    set_up(14, idiv(up(14), 2));
  }

  // 素质乘算（快乐系）与爱液处理
  up_talent_cva_check();
  love_moist_check_up();

  // N3-010 痛觉快感补正：放在绝顶（算 DOWN）之前（2026-10-23 与 manual 同步）。
  pain_pleasure_correction();

  // 绝顶
  await ex_check_up();

  // 【悬赏 42 初尝极乐】本回合目标任意部位绝顶即上报（必须在 ex_check_up 之后，
  //   判定与修因见 system/train/climax-quest.js 文件头）。
  await require('#/system/train/climax-quest').report_climax_once(cid);

  // 调教对象的射精/喷乳/蠕虫出産（#462 真身化，原「素质门槛
  // 不可达」登记已撤销——三个检查的检查真身自带早退）
  target_ejac_check();
  target_milk_check();
  await target_wormbaby_check();

  // 情爱以下全部源换算
  source_check_up_love();
  source_check_up_impulsive();
  source_check_up_achieve();
  source_check_up_pain();
  source_check_up_poison();
  source_check_up_dirty();
  source_check_up_moist();
  source_check_up_desire();
  source_check_up_flasher();
  source_check_up_submit();
  source_check_up_deviate();

  // 反感／恭顺——AUTO 专属门槛（manual 路径的 ANTI 调用被
  // 注释掉，LIKE 在 manual 无条件调用；两者在 AUTO 都受同一门槛限制）
  if ((era.get(`cflag:${cid}:1`) || 0) === 0 && player === MASTER) {
    source_check_up_anti();
    source_check_up_like();
  }

  // 素质乘算（全参数）
  up_talent_check();

  // 自动调教次数的倍率（旧注释：放在绝顶处理之后会绝顶过度，
  // 故放在这里；因此本函数不影响 EX_CHECK_UP 的判定）
  auto_num_check(cid);

  // 气力０的感情减半与损耗加倍（与 manual 同款条件，但没有
  // TFLAG:201 豁免——AUTO 侧照写没有豁免）
  if ((era.get(`base:${cid}:1`) || 0) <= 0) {
    for (const k of [3, 4, 5, 7, 9, 13]) {
      set_up(k, idiv(up(k), 2));
    }
    set_lose(0, lose(0) * 2 + 80);
  }

  // 苦痛的追加损耗
  pain_damage_check_up();

  // 体力气力扣减（deltabase → base 当场结算并清零，钳
  // 0..maxbase——与 manual 同款语义，见文件头；AUTO 不显示损耗条，故不需要
  // manual 那两个 lose0/lose1 快照变量）
  for (const k of [0, 1]) {
    const loss = lose(k);
    if (loss !== 0) {
      const base = era.get(`base:${cid}:${k}`) || 0;
      const max = era.get(`maxbase:${cid}:${k}`) || 0;
      let next = base - loss;
      if (max > 0) {
        next = Math.max(Math.min(next, max), 0);
      }
      era.set(`base:${cid}:${k}`, next);
      era.set(`deltabase:${cid}:${k}`, 0);
    }
  }

  // 绝顶时的漏尿处理（#462 真身化）
  await pissing_ecst_check();
  // 刻印取得检查
  mark_got_check();
  // 经验与陷落检查（#462 真身化）
  exp_got_check();
  sokuochi_check();

  // 调教源展示
  show_source();
  // 参数变动的静默结算（含 DOWN，不打印）
  palam_up_check_mini();
});

module.exports = { auto_num_check };
