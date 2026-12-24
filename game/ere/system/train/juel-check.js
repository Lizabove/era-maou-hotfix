/**
 * @file 调教结束时的珠结算：run_juel_check 的交互循环与 juel_check_main 的
 * 数值结算（issue #47——调教一回合里唯一的数值结算）。
 *
 * 画面侧两个子调用在 ere/page/ 下各自模块：show_info_exp
 * （page-info-exp.js）与 show_juel / show_ablup_select（page-ablup.js）。
 *
 * == 与引擎 endTrain() 的职责划分（#47 定案，依据 app.asar 的 endTrain 源码）==
 *
 * 引擎收尾 era.endTrain()（train-loop.js 的 run_aftertrain 在 EVENTEND 链
 * **之后**调用，#44 固定的顺序）做两件事：
 *   1. 对调教列里的每个角色，把 gotjuel 的**每一个键**加进 juel
 *      （`Object.entries(data.gotjuel[e])` 全键遍历）；
 *   2. 删掉调教域表（palam/gotjuel/tflag/ex/source/delta…）。
 * 相殺与结算表渲染都要读**加算后**的 juel，这一步只能留在游戏侧（引擎的
 * 加算发生在链后、渲染之后，帮不上忙）。若两边都做，本次增量会翻倍。
 *
 * 定案：游戏侧完整承载珠结算（梯子→加算→TFLAG 记录→相殺→渲染），
 * 渲染完成后把本模块写过的 gotjuel 键**清回 0**——引擎的加算成为精确
 * 无操作，删表职责不受影响。清 0 不会产生未定义键相加：引擎在
 * addCharacter/addCharacterForTrain 时已按 staticData.juel 名字表把
 * juel 与 gotjuel 的每个键预置为 0（app.asar 实证，initCharaTable 含
 * juel）。**gotjuel 的唯一写者是本模块**——后续工单不得绕过：erauma 式
 * 的逐回合 gotjuel 累积不适用，结算模型是一次性的 PALAM→珠换算。
 *
 * 两处有意为之的可证偏离（勿「修回去」）：
 *   - GOTJUEL:3 = GET_JUEL（润滑）是**死存储**：写入后全库无读者
 *     （加算循环跳过 3，显示表不出现润滑），引擎侧却会把非零的
 *     gotjuel:3 加进 juel:3、令 juel:3 出现无人读的增量——这笔写不落。
 *   - 相殺的随机三选一无引擎 API，默认均匀三选一（Math.random）；
 *     随机源以参数注入（juel_check_main / offset_negative_group 的 rng
 *     形参，返回值 = 池序号整数），供测试固定住相殺的逐步数值，
 *     生产路径不传参。
 */

const era = require('#/era-electron');
const { chara_callname } = require('#/utils/callname-utils');
const { call_handler, register_handler } = require('#/system/event-bus-lite');
const { yokubo_up_check } = require('#/system/train/ability-check');
const {
  ablup0,
  ablup1,
  ablup2,
  ablup3,
  ablup4,
  ablup5,
  ablup6,
  ablup10,
  ablup11,
  ablup12,
  ablup13,
  ablup14,
  ablup15,
  ablup16,
  ablup17,
  ablup20,
  ablup21,
  ablup22,
  ablup23,
  ablup30,
  ablup31,
  ablup32,
  ablup33,
  ablup37,
  ablup39,
  ablup40,
  ablup99,
  ablup100,
  auto_ablup,
  HANDLER_QUIET,
} = require('#/system/train/ablup');
const { check_specialskil } = require('#/event/get-specialtalent'); // #565 起接入
const { show_info_exp } = require('#/page/page-info-exp');
const { show_ablup_select, show_juel } = require('#/page/page-ablup');
const { change_screen } = require('#/page/components/screen-change');
const era_flag = require('#/era-utils/era-flag');
const { NBSP, pad_left } = require('#/utils/display-width'); // #577：对齐补位 NBSP 化
const { log_caught_error } = require('#/utils/safe-catch');
const { emit_ablup_ui } = require('#/utils/subpage-ui-payload');
const { with_deferred_flush } = require('#/utils/text-style');
const {
  get_yin_juel_bonuses,
  get_engraved_sites,
  open_yin_deepen_menu,
} = require('#/system/train/wish-mark');

/**
 * ABLUPxx 是 run_juel_check 输入分发的全部目标。ABLUP_IDS 是
 * 「引擎认得这个编号」的完整清单，与实现状态无关——测试按它核对
 * ABLUP_HANDLERS 的键一一对应（不缺号、不多号）。
 */
const ABLUP_IDS = [
  0, 1, 2, 3, 4, 5, 6, 10, 11, 12, 13, 14, 15, 16, 17, 20, 21, 22, 23, 30, 31, 32, 33,
  37, 39, 40, 99, 100,
];

/**
 * ABLUP_IDS 中已实现真身的编号（issue #464：编号 0～4；issue #465：
 * 编号 10～17；issue #466：编号 20～23、30～33——Abl.yml 对这些编号
 * 都有名字条目，菜单选得中，全部接入）。
 * **编号 5 于尿道系移植时接入**：`yml/Abl.yml` 新增了 5 号「尿道感觉」
 * （接在 0～4 五条感觉轴之后，与原版 Abl.csv 的空洞位置一致），
 * `ablup5` 的判定本体随之从「不可达」变为可达；接入前它不在本表，
 * 因为「接入即意味着玩家能选中一个引擎认不出名字的能力」，现在有名字了。
 * ablup6～9 仍是不可达状态（Abl.yml 仍无 6～9 的名字条目）。
 */
const ABLUP_HANDLERS = {
  0: ablup0,
  1: ablup1,
  2: ablup2,
  3: ablup3,
  4: ablup4,
  5: ablup5,
  6: ablup6,
  10: ablup10,
  11: ablup11,
  12: ablup12,
  13: ablup13,
  14: ablup14,
  15: ablup15,
  16: ablup16,
  17: ablup17,
  20: ablup20,
  21: ablup21,
  22: ablup22,
  23: ablup23,
  30: ablup30,
  31: ablup31,
  32: ablup32,
  33: ablup33,
  37: ablup37,
  39: ablup39,
  40: ablup40,
  99: ablup99,
  100: ablup100,
};

// PALAMLV 各级阈值，与 era-utils/palam-level.js 的 PALAMLV 取值相同
const PALAMLV = [
  0, 100, 500, 3000, 10000, 30000, 60000, 100000, 150000, 250000,
];

// 【2026-10-29 拍板 A】珠的换算改回 AM 的 `@CALC_JUEL`
// （`ABLUP/SHOW_WILLGET_JUEL.ERB:87-126`）：**档内线性插值**，不再是整档取下限。
//
// 此前是「梯子取整」（<3000=10 / 3000~3万=20…200 / ≥3万=1000），
// 与 AM 差 2~5 倍（`开发交接.md` 10.93 记过这个偏离，当时拍板不修）。
// 玩家反馈「一次最多加 200、8000 的门槛升不上去」后，操作者 2026-10-29 改判：
// **按 AM 恢复插值**。原文逐档（Emuera 是整数除法，这里同样用 Math.trunc）：
//
//   <100         → 0
//   100~499      → 1    + (x-100)*9/399
//   500~2999     → 10   + (x-500)*90/2499
//   3000~9999    → 100  + (x-3000)*900/6999
//   10000~29999  → 1000 + (x-10000)*1000/19999
//   30000~59999  → 2000 + (x-30000)*1000/29999
//   60000~99999  → 3000 + (x-60000)*2000/39999
//   100000~149999→ 5000 + (x-100000)*3000/49999
//   150000~249999→ 8000 + (x-150000)*4000/99999
//   250000~499999→ 12000+ (x-250000)*4000/249999
//   500000~999999→ 16000+ (x-500000)*4000/499999
//   ≥1000000     → 20000+ (x-1000000)*5000/3999999
const JUEL_BANDS = [
  // [下界, 起始值, 分母, 每满分母加的量]
  [100, 1, 399, 9],
  [500, 10, 2499, 90],
  [3000, 100, 6999, 900],
  [10000, 1000, 19999, 1000],
  [30000, 2000, 29999, 1000],
  [60000, 3000, 39999, 2000],
  [100000, 5000, 49999, 3000],
  [150000, 8000, 99999, 4000],
  [250000, 12000, 249999, 4000],
  [500000, 16000, 499999, 4000],
  [1000000, 20000, 3999999, 5000],
];

// 的加算对象（0-10 去 3，另加 14/15/100）——也即文件头定案的
// gotjuel 清零对象：游戏侧结算碰过哪些键，收尾前就把哪些键清回 0
const OWNED_JUEL_KEYS = [0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 14, 15, 16, 17, 100];

// 色名 → CSS hex（颜色片段直通渲染层，page-train 的
// #ff1493/#87cefa 先例）：SkyBlue → 三个读数列，LightSalmon → 抵消列
const SKY_BLUE = '#87cefa';
const LIGHT_SALMON = '#ffa07a';

/**
 * figure_indent：数字的 8 位右对齐缩进——按数量级逐档补空格
 * （< 10^7 共 7 档），等价 padStart(8)。
 * @param {number} n
 * @returns {string}
 */
const figure_indent = (n) => pad_left(String(n), 8);

/**
 * 参数值 → 獲得珠（AM `@CALC_JUEL` 的档内线性插值）。
 * @param {number} value PALAM 当前值
 * @returns {number} GET_JUEL
 */
function palam_to_gain(value) {
  if (value < 100) return 0;
  let band = JUEL_BANDS[0];
  for (const b of JUEL_BANDS) {
    if (value >= b[0]) band = b;
    else break;
  }
  const [floor, base, span, step] = band;
  return base + Math.trunc(((value - floor) * step) / span);
}

/**
 * 【2026-10-29 拍板 A】珠结算的 BONUS（百分数）。
 *
 * AM `TRAIN/AFTERTRA.ERB:155-185` 的 `@JUEL_CHECK` 里，BONUS 由三段组成：
 *   ① 性欲满足 / 精液欲满足（读 `CFLAG:満足度` 的位 1/2 与 3/4）；
 *   ② `EX:連続絶頂 >= 3 → BONUS += LIMIT(EX-2, 1, 5)`（多重绝顶倍率，+1%~+5%）；
 *   ③ ADV 系 `EX_BONUS`（天才肌 / 好奇の視線 / 急成長 等，各 +5）。
 *
 * 本作只接了 ②：`CFLAG:満足度` 与 AM 的 ADV 系统**都没有移植**（全库 grep 零命中），
 * 编不出 ①③ 的量就宁可留空，也不拿别的字段冒充。② 用 `EX:17 连续绝顶峰值`。
 * 结算时 `GOTJUEL = GET_JUEL × (100 + BONUS) / 100`（反感反向 `(100 - BONUS)%`；
 * 本作反感汇入「否定」池，故只在正值轴上放大）。
 *
 * @param {number} cid 调教目标
 * @returns {number} BONUS（百分点，0~5）
 */
function get_juel_bonus(cid) {
  const combo_peak = era.get(`ex:${cid}:17`) || 0;
  let bonus = 0;
  if (combo_peak >= 3) {
    bonus += Math.min(5, Math.max(1, combo_peak - 2));
  }
  // 354 易绝顶（AM `ERB/TRAIN/SOURCE.ERB:904-912` / `AFTERTRA.ERB:178`）：本次调教发生过绝顶时，正值宝珠 BONUS 额外 +2%
  if ((era.get(`talent:${cid}:354`) || 0) !== 0 && combo_peak >= 1) {
    bonus += 2;
  }
  return bonus;
}

/**
 * 把 BONUS 应用到一次獲得珠上（整数向下取整，与 Emuera 的 MULTIPLY 语义一致）。
 * @param {number} gain 原始 GET_JUEL
 * @param {number} bonus 百分点
 * @returns {number}
 */
function apply_juel_bonus(gain, bonus) {
  if (!bonus) return gain;
  return Math.floor((gain * (100 + bonus)) / 100);
}

/**
 * getbit：64 位按位取位。JS 位运算是 32 位、高位会回绕，
 * 改用除法取位（flag 位域是正整数）。
 * @param {number} value
 * @param {number} bit
 * @returns {boolean}
 */
function getbit(value, bit) {
  return Math.floor((value || 0) / 2 ** bit) % 2 === 1;
}

/**
 * 否定の珠による相殺（从上往下依次抵消）。
 *
 * 两组池子（第一档：恭顺 4 → 欲情 5 → 屈服 6；第二档：耻情 8 → 苦痛 9 → 恐怖 10）
 * 严格按结算表从上往下的顺序逐项全额抵消，直到否定清零或各池扣空。
 * 阴核/私处/肛门/乳房/习得/局部/尿道/口部均不参与抵消。
 *
 * @param {number} cid 调教目标
 * @param {number[]} pools 参与抵消的 juel 序号组（按从上往下顺序排列）
 * @param {() => number} [_rng] 保留兼容形参（顺序抵消下不使用）
 */
function offset_negative_group(cid, pools, _rng) {
  const negative = () => era.get(`juel:${cid}:100`) || 0;
  const pool_value = (id) => era.get(`juel:${cid}:${id}`) || 0;
  for (const id of pools) {
    const neg = negative();
    if (neg <= 0) break;
    const have = pool_value(id);
    if (have <= 0) continue;
    const take = Math.min(have, neg);
    era.set(`juel:${cid}:${id}`, have - take);
    era.set(`juel:${cid}:100`, neg - take);
  }
}

/**
 * 结算表的行渲染。
 *
 * 基础行（0/1/2/3/7/12）：`XX点数：( 上次值 + 本次增量 )            = 结果`
 * ——阴核/私处/肛门/乳房(14)/习得/癖好(15)，无抵消列。抵消行（4/5/6/8/9/
 * 10/11）：`XX点数：( 上次值 + 本次增量 ) - 抵消量 = 结果`——上次值与
 * 抵消量读相殺前记进 TFLAG 的快照（51-53/55-57/58），结果读相殺后的
 * juel 现值。行尾竖线是每行的固定终止符。
 *
 * @param {number} cid 调教目标
 * @param {number} row 行号 0-12（结算表自上而下的第 N 行）
 */
function render_settlement_row(cid, row) {
  if (row <= 3 || row === 7 || row === 12 || row === 13 || row === 14) {
    // 基础行。行号 → juel 序号（3→乳房 14、12→癖好 15、13→尿道 16、14→口部 17）
    const idx = row === 3 ? 14 : row === 12 ? 15 : row === 13 ? 16 : row === 14 ? 17 : row;
    // 癖好行读 CSTR:7（自定义癖好名，未定制/为空显示「癖好」）
    const fetish = era.get(`cstr:${cid}:7`);
    const label =
      row === 12
        ? `${fetish || '癖好'}宝珠：(`
        : `${era.get(`palamname:${idx}`)}宝珠：(`;
    const got = era.get(`gotjuel:${cid}:${idx}`) || 0;
    const now = era.get(`juel:${cid}:${idx}`) || 0;
    era.print([
      { content: label },
      { content: figure_indent(now - got), color: SKY_BLUE },
      { content: ' + ' }, // 纯文本、不着色
      { content: figure_indent(got), color: SKY_BLUE },
      { content: `)${NBSP.repeat(12)}= ` },
      { content: figure_indent(now), color: SKY_BLUE },
      { content: '|' },
    ]);
    return;
  }
  // 抵消行。行号 11 → TFLAG:58/否定 juel:100；
  // 其余 4/5/6/8/9/10 → TFLAG:(行号+47)/同名 juel
  const record = row === 11 ? 58 : row + 47;
  const idx = row === 11 ? 100 : row;
  const tflag = era.get(`tflag:${record}`) || 0;
  const got = era.get(`gotjuel:${cid}:${idx}`) || 0;
  const now = era.get(`juel:${cid}:${idx}`) || 0;
  era.print([
    { content: `${era.get(`palamname:${idx}`)}宝珠：(` },
    { content: figure_indent(tflag - got), color: SKY_BLUE },
    { content: ' + ' },
    { content: figure_indent(got), color: SKY_BLUE },
    { content: ') - ' },
    { content: figure_indent(tflag - now), color: LIGHT_SALMON },
    { content: ' = ' },
    { content: figure_indent(now), color: SKY_BLUE },
    { content: '|' },
  ]);
}

/**
 * juel_check_main：结算本体——梯子→加算→TFLAG 快照→相殺→
 * 结算表。渲染完成后把 gotjuel 清回 0（文件头的职责划分定案）。
 *
 * @param {number} cid 调教目标
 * @param {() => number} [rng] 相殺的随机源（返回池序号整数；
 *   缺省时均匀三选一，测试注入定值序）
 * @returns {number} 0（调用方不读）
 */
function juel_check_main(cid, rng) {
  // 【2026-10-29 拍板 A】BONUS 只影响正值轴（反感/不快/抑郁汇入「否定」池，不放大）
  const bonus = get_juel_bonus(cid);
  const yin_b = get_yin_juel_bonuses(cid);
  const apply_yin_mult = (val, pct) =>
    pct > 0 ? Math.floor((val * (100 + pct)) / 100) : val;
  // 绝顶「×1000」的读取口径修正：`ex` 是**本次调教到目前为止**的累积
  // （调教域表在 endTrain 一并删除，见文件头），本回合的那几次还在 `nowex` 里
  // ——只读 `ex` 会把**最后一回合**的绝顶全部漏掉，这正是玩家说的
  // 「高潮给的 1000 点被吞了」。故两处相加。
  const safe_num = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
  const climax_of = (idx) =>
    safe_num(era.get(`ex:${cid}:${idx}`)) + safe_num(era.get(`nowex:${cid}:${idx}`));

  // 参数 0-17 逐项过换算 → GOTJUEL 配分（含 15 局部、16 尿道、17 口部）
  for (let count = 0; count <= 17; count += 1) {
    const raw = palam_to_gain(era.get(`palam:${cid}:${count}`) || 0);
    const gain = apply_juel_bonus(raw, bonus);
    if (count === 0) {
      // 阴核 + EX:0（阴蒂/阴茎绝顶）× 1000（持有 236 Ｃ性向 时宝珠+50%；淫纹加算乘区）
      const c_base = gain + climax_of(0) * 1000;
      const c_val = (era.get(`talent:${cid}:236`) || 0) ? Math.floor(c_base * 1.5) : c_base;
      era.set(`gotjuel:${cid}:0`, apply_yin_mult(c_val, yin_b.totalC));
    } else if (count === 1) {
      // 私处 + EX:1（私处绝顶）（持有 234 Ｖ性向 时宝珠+50%；持有 375 两穴狂 时再 ×1.25；淫纹加算乘区）
      let v_val = gain + climax_of(1) * 1000;
      if (era.get(`talent:${cid}:234`) || 0) v_val = Math.floor(v_val * 1.5);
      if (era.get(`talent:${cid}:375`) || 0) v_val = Math.floor(v_val * 1.25);
      era.set(`gotjuel:${cid}:1`, apply_yin_mult(v_val, yin_b.totalV));
    } else if (count === 2) {
      // 肛门 + EX:2（肛门绝顶）（持有 235 Ａ性向 时宝珠+50%；持有 375 两穴狂 时再 ×1.25；淫纹加算乘区）
      let a_val = gain + climax_of(2) * 1000;
      if (era.get(`talent:${cid}:235`) || 0) a_val = Math.floor(a_val * 1.5);
      if (era.get(`talent:${cid}:375`) || 0) a_val = Math.floor(a_val * 1.25);
      era.set(`gotjuel:${cid}:2`, apply_yin_mult(a_val, yin_b.totalA));
    } else if (count === 14) {
      // 乳房 + EX:3（乳房绝顶）（持有 237 Ｂ性向 时宝珠+50%；淫纹加算乘区）
      const b_base = gain + climax_of(3) * 1000;
      const b_val = (era.get(`talent:${cid}:237`) || 0) ? Math.floor(b_base * 1.5) : b_base;
      era.set(`gotjuel:${cid}:14`, apply_yin_mult(b_val, yin_b.totalB));
    } else if (count === 15) {
      // 局部 + EX:4（癖好绝顶，原版 eraMaou 自由局部调教）
      era.set(`gotjuel:${cid}:15`, gain + climax_of(4) * 1000);
    } else if (count === 16) {
      // 尿道 + EX:7（尿道绝顶）（持有 334 尿道狂 时宝珠+50%）
      const u_base = gain + climax_of(7) * 1000;
      era.set(
        `gotjuel:${cid}:16`,
        (era.get(`talent:${cid}:334`) || 0) ? Math.floor(u_base * 1.5) : u_base,
      );
    } else if (count === 17) {
      // 口部 + EX:8（口部绝顶）（持有 238 Ｍ性向 时宝珠+50%；持有 353 荡唇 时再 ×1.25）
      let m_val = gain + climax_of(8) * 1000;
      if (era.get(`talent:${cid}:238`) || 0) m_val = Math.floor(m_val * 1.5);
      if (era.get(`talent:${cid}:353`) || 0) m_val = Math.floor(m_val * 1.25);
      era.set(`gotjuel:${cid}:17`, m_val);
    } else if (count < 11) {
      // 3-10 原样落珠（3 润滑是死存储不落，见文件头）
      if (count !== 3) {
        era.set(`gotjuel:${cid}:${count}`, gain);
      }
    } else {
      // 11 反感 / 12 不快 / 13 抑郁 → 汇入否定（GOTJUEL:100 +=）
      if ((era.get(`talent:${cid}:376`) || 0) !== 0) {
        // 376 魔界傀儡：不产生任何否定之珠
      } else if ((era.get(`talent:${cid}:360`) || 0) !== 0) {
        era.add(`gotjuel:${cid}:100`, Math.floor(raw * 0.65));
      } else if ((era.get(`talent:${cid}:378`) || 0) !== 0) {
        // 378 精神洁癖（eraYM `SOURCE_CHECK.ERB:970-1010`）：对不洁与屈辱的排斥令否定之珠获取 ×1.25
        era.add(`gotjuel:${cid}:100`, Math.floor(raw * 1.25));
      } else {
        era.add(`gotjuel:${cid}:100`, raw);
      }
    }
  }

  // 现在保有する珠に今回獲得した珠を加算（3 润滑与 11-13 的
  // 本体不加——11-13 已汇入否定）
  for (const key of OWNED_JUEL_KEYS) {
    era.add(`juel:${cid}:${key}`, era.get(`gotjuel:${cid}:${key}`) || 0);
  }

  // 相殺前の珠を TFLAG:51-58 に記录（渲染的「上次值/抵消量」
  // 快照；count 3 跳过 → tflag:54 不写，juel:7 习得无抵消）
  for (let count = 0; count <= 6; count += 1) {
    if (count === 3) {
      continue;
    }
    era.set(`tflag:${count + 51}`, era.get(`juel:${cid}:${count + 4}`) || 0);
  }
  era.set('tflag:58', era.get(`juel:${cid}:100`) || 0);

  // 否定の珠による相殺（两个循环同构，参数化）
  offset_negative_group(cid, [4, 5, 6], rng); // 恭顺/欲情/屈服
  offset_negative_group(cid, [8, 9, 10], rng); // 耻情/苦痛/恐怖

  // 结算表头
  era.drawLine();
  const cancelled_total = era.get('tflag:58') || 0;
  era.print(
    `调教结果：${cancelled_total > 0 ? `否定宝珠${cancelled_total}个抵消。` : ''}`,
  ); // （无抵消时只有前缀）
  // 【2026-10-29 拍板 A】多重绝顶倍率的播报（AM `AFTERTRA.ERB:178-186`
  // 的「連続絶頂{n}COMBO」「獲得的珠增加了{n}%」）。只在 BONUS > 0 时打。
  if (bonus > 0) {
    era.print(`连续绝顶 ${era.get(`ex:${cid}:17`) || 0} COMBO！获得的宝珠增加了 ${bonus}%`);
  }
  if (yin_b.totalC > 0 || yin_b.totalV > 0 || yin_b.totalA > 0 || yin_b.totalB > 0) {
    era.print(
      `淫纹宝珠增幅：阴核+${yin_b.totalC}% / 私处+${yin_b.totalV}% / 肛门+${yin_b.totalA}% / 乳房+${yin_b.totalB}%`,
    );
  }
  // 上一条输出与横线之间没有空行——不补 println（#595）
  era.drawLine();

  // 结算表（0..12 基础行 + 13 尿道 + 14 口部）
  for (let row = 0; row <= 14; row += 1) {
    if (row === 12 && !era.get(`cstr:${cid}:7`) && (era.get(`juel:${cid}:15`) || 0) === 0 && (era.get(`gotjuel:${cid}:15`) || 0) === 0) continue;
    render_settlement_row(cid, row);
  }
  era.drawLine();
  era.print('以上的宝珠变化了。');
  // 【v0.7.2 早调教充能 ➔ 晚出征破关】：被调教者本次绝顶为魔王汲取欲情魔力（可超载至 150% 气力上限）并凝结【淫魔精粹】
  const ex_sum_direct =
    climax_of(0) +
    climax_of(1) +
    climax_of(2) +
    climax_of(3) +
    climax_of(4) +
    climax_of(7) +
    climax_of(8);
  const total_orgasms = Math.max(
    ex_sum_direct,
    cid > 0 ? safe_num(era.get('tflag:189')) : 0,
  );
  if (total_orgasms > 0 && cid > 0) {
    const is_fallen_or_unique =
      (era.get(`talent:${cid}:85`) || 0) === 1 ||
      (era.get(`talent:${cid}:76`) || 0) === 1 ||
      [17, 20, 21, 22, 23, 24, 31, 32, 33, 34, 35, 37].includes(cid);
    const { has_maou_talent } = require('#/chara/maou-sovereign-talent');
    const max_mp = era.get('maxbase:0:1') || 2000;
    const has_2a = has_maou_talent('2A');
    const mp_per_ex =
      (is_fallen_or_unique ? 250 : 150) +
      (has_2a ? Math.max(50, Math.floor(max_mp * 0.02)) : 0);
    const overcharge_cap = Math.floor(max_mp * (has_2a ? 1.75 : 1.5));
    const raw_base_mp = era.get('base:0:1') || 0;
    const prev_over = era.get('cflag:0:9431') || 0;
    const cur_mp = raw_base_mp > max_mp ? raw_base_mp : raw_base_mp + (raw_base_mp >= max_mp ? prev_over : 0);
    const raw_gain = total_orgasms * mp_per_ex;
    const new_mp = Math.min(overcharge_cap, Math.max(cur_mp, cur_mp + raw_gain));
    if (new_mp > cur_mp) {
      era.set('base:0:1', new_mp);
      era.set('cflag:0:9431', new_mp > max_mp ? new_mp - max_mp : 0);
    }
    const base_essence = Math.min(3, Math.max(1, Math.floor(total_orgasms / 2)));
    const essence_gain =
      base_essence +
      (has_maou_talent('3A')
        ? total_orgasms >= 6
          ? 2
          : total_orgasms >= 3
            ? 1
            : 0
        : 0);
    era.set('cflag:0:9430', (era.get('cflag:0:9430') || 0) + essence_gain);
    if (era.print && era.print._s) {
      era.print(
        `魔王自绝顶欢愉中汲取了 ${raw_gain} 点魔力（当前魔王气力：${new_mp}/${max_mp}${new_mp > max_mp ? '【超载爆发态！】' : ''}|凝结【淫魔精粹】+${essence_gain}）！`,
      );
    }
    // v1.0.7：调教辅助实战经验（单次约为迎击的 1/3~1/2：对象100% / 助手50% / 魔王35%）
    if ((era.get('cflag:0:9') || 0) > 0 || (era.get('cflag:0:9361') || 0) > 0) {
      const { calc_lvup_base_req } = require('#/dungeon/dungeon-lvup');
      const maou_lv_now = Number(era.get('cflag:0:9') || 1);
      const tgt_lv_now = Number(era.get(`cflag:${cid}:9`) || 1);
      const exp_mult_2b = has_maou_talent('2B') ? 1.3 : 1.0;
      const tgt_cap = Math.max(80, Math.floor(calc_lvup_base_req(tgt_lv_now) * 0.6 * exp_mult_2b));
      const tgt_exp = Math.min(tgt_cap, Math.floor(total_orgasms * (25 + Math.floor(maou_lv_now * 1.8)) * exp_mult_2b));
      if (tgt_exp > 0) {
        era.set(`exp:${cid}:80`, (era.get(`exp:${cid}:80`) || 0) + tgt_exp);
        const maou_t_exp = Math.max(20, Math.floor(tgt_exp * 0.35));
        era.set('exp:0:80', (era.get('exp:0:80') || 0) + maou_t_exp);
        const assi_id = era_flag.assi || -1;
        let assi_note = '';
        if (assi_id > 0 && assi_id !== cid) {
          const assi_exp = Math.max(30, Math.floor(tgt_exp * 0.5));
          era.set(`exp:${assi_id}:80`, (era.get(`exp:${assi_id}:80`) || 0) + assi_exp);
          assi_note = ` / 助手 +${assi_exp}`;
        }
        if (era.print && era.print._s) {
          era.print(
            `★ 魔力双修回流：调教对象战斗经验 +${tgt_exp}${assi_note} / 魔王 +${maou_t_exp}（辅助练级）！`,
          );
        }
      }
    }
  }


  // —— 文件头定案的 gotjuel 清零：引擎 endTrain 的 gotjuel→juel 加算
  // 由此成为精确无操作（防双重累加），删表职责不受影响 ——
  for (const key of OWNED_JUEL_KEYS) {
    era.set(`gotjuel:${cid}:${key}`, 0);
  }
  return 0;
}

/**
 * run_juel_check：结算 + 能力值提高的交互循环。
 *
 * 输入循环以 for(;;) + 输入分发表达（先例 page-select-target）。
 * 循环内目标恒为进调教的那位（循环中无切换路径）。
 *
 * @returns {Promise<void>}（返回值无人读，不镜像）
 */
async function run_juel_check() {
  const target = era_flag.target;

  juel_check_main(target);
  await era.waitAnyKey();

  for (;;) {
    // 自动升级点数（FLAG:5 位 35 置位时）：不进交互，直接收尾；
    // 三次 auto_ablup（目标 / 助手 assi>0 / 魔王）自 #467 起调真身
    // （ere/system/train/ablup.js 的 auto_ablup）
    if (getbit(era.get('flag:5'), 35)) {
      era.drawLine();
      show_info_exp(target);
      show_juel(target);
      // auto_ablup 三连：目标 → 助手（仅 assi > 0）→ 魔王
      await auto_ablup();
      if ((era_flag.assi || 0) > 0) {
        await auto_ablup(era_flag.assi);
      }
      await auto_ablup(0); // 魔王恒为角色 0
      break;
    }

    // 复用现代壳 AblupStage 舞台（与主菜单 [105] page-ability-up.js 同款流程）
    await change_screen();
    await with_deferred_flush(async () => {
      era.drawLine();
      era.print(chara_callname(target));
      era.drawLine();
      show_info_exp(target);
      const juels = show_juel(target) || [];
      const selDetail = (await show_ablup_select(target)) || {}; // 可提升标记要看 decide_ablup 的结果，故 await
      try {
        emit_ablup_ui(target, { juels, ...selDetail });
      } catch (err) {
        log_caught_error('system/train/juel-check:emit_ablup_ui', err);
      }
    });

    const result = await era.input(); // INPUT
    if (result === 90 && target > 0 && (era.get('talent:0:325') || 0) === 1) {
      await require('#/system/train-accelerator').open_train_accelerator_menu(target);
      continue;
    }
    if (result === 91 && target > 0 && get_engraved_sites(target).length > 0) {
      await open_yin_deepen_menu(target);
      continue;
    }
    if (result === 888) {
      const {
        inspect_ablup_blockers,
        one_click_ablup,
      } = require('#/system/train/ablup');
      const up_cnt = await one_click_ablup(target);
      const blockers = await inspect_ablup_blockers(target);
      const blocker_note =
        blockers.length > 0 ? `（${blockers.join('；')}）` : '';
      if (up_cnt > 0) {
        try {
          await require('#/system/quest-bus').quest_report('ablup');
        } catch (_) {
          /* 增益层 */
          log_caught_error('system/train/juel-check:run_juel_check', _);
        }
        await era.printAndWait(
          `★ 已为${chara_callname(target)}一键完成 ${up_cnt} 次能力提升！${blocker_note}`,
        );
      } else {
        await era.printAndWait(
          `当前没有满足自动加点条件的能力${blocker_note}。`,
        );
      }
      continue;
    }
    if (result === 999) {
      break; // 能力值提高结束
    }
    if (result in ABLUP_HANDLERS) {
      const lv_key =
        result === 99 ? `mark:${target}:3` : result === 100 ? `mark:${target}:10` : `abl:${target}:${result}`;
      const lv_before = era.get(lv_key) || 0;
      const handler_ret = await ABLUP_HANDLERS[result](target); // 各能力分支（issue #464）
      if ((era.get(lv_key) || 0) !== lv_before) {
        try {
          await require('#/system/quest-bus').quest_report('ablup');
        } catch (_) {
          /* 增益层 */
          log_caught_error('system/train/juel-check:run_juel_check', _);
        }
      }
      if (handler_ret !== HANDLER_QUIET) {
        await era.waitAnyKey();
      }
    }
    // 其余输入无分支命中 → 重绘再来
  }

  // 收尾三查，全数真身（check_specialskil 自 #565 接入）
  yokubo_up_check(target);
  await call_handler('sale:check_sellassiable', target);
  // check_specialskil(target, 1)（#565 起真身 ere/event/get-specialtalent.js；
  // 实参 1 = SEIIN——强制精饮绝顶次数超阈值时的档位判定用）
  await check_specialskil(target, 1);
  try {
    await require('#/system/quest-bus').quest_state_daily();
  } catch (_) {
    log_caught_error('system/train/juel-check:run_juel_check', _);
  }
}

module.exports = {
  ABLUP_IDS,
  ABLUP_HANDLERS,
  HANDLER_QUIET,
  apply_juel_bonus,
  get_juel_bonus,
  juel_check_main,
  offset_negative_group,
  palam_to_gain,
  run_juel_check,
};

register_handler('train:juel_check_main', juel_check_main);
