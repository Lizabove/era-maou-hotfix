/**
 * @file 「体液系」指令族：浴尿（com149）+ ゴム精飲（com151）。
 *
 * 两条都是 AM 移植、都以「体液」为核心、都判世界观「符合」，故同族同文件。
 *
 * == com149 浴尿させる（AM `COMF138_浴尿させる.ERB`）==
 *
 * 移植自 eraAkumaMaid(AM) 的 `COMF138_浴尿させる.ERB`。
 * 世界观审查判「符合」（全程是魔王把尿排向对象，`不潔 3000 / 屈従 1000 /
 * 逸脱 5000`，无权力倒转、无爱意相互性）。
 *
 * 魔王原版**没有「浴尿させる」这条指令** —— 原版只有 `85 放尿`（对象自己放尿）。
 * 两者是反向的两件事，故本模块不是 `COMF85` 的变体，而是独立的移植条。
 *
 * == 号段 ==
 *
 * AM 的号是 138，但魔王 `Train.csv` 里 138 是**空号**（原版只到 137 段有
 * 断续的号），且 136-148 已被本次移植的屈曲位/乳头奸/尿道系占满，
 * 故落**下一个空闲号 149**。
 *
 * == 变体：按「前一条指令」决定（AM 自己的设计，不是本移植的发明）==
 *
 * `COMF138:3` 的原文注释：
 *   「直前に口交系指令なら口内放尿、性交系なら膣内放尿、Ａ性交系なら温泉浣腸となる」
 * 即变体由 `PREVCOM` 决定。移植侧有 `era_flag.prevcom`，**不需要 AM 那套
 * 组合指令（CHECK_COM）机制** —— 实测移植侧与魔王原版都**没有**组合指令系统。
 *
 * 六个变体的归属（对照魔王 `Train.csv` 的族）：
 *
 *   | 变体 | 触发（prevcom） | 魔王族 |
 *   |---|---|---|
 *   | 口内放尿 | 4 / 31 / 66 / 68 / 80 / 108 | 口交系（主/奴/双枪/双人/强制/触手口辱） |
 *   | 膣内放尿 | 20 / 21 / 22 / 23 / 34 | 阴道性交系（正常/背后/对面/背面/骑乘） |
 *   | 温泉浣肠 | 26 / 27 / 28 / 29 / 36 | 肛门性交系 |
 *   | 乳内放尿 | 90 | 乳房插入 |
 *   | 膀胱内放尿 | 139–148 | 尿道系（本移植） |
 *   | 子宫内放尿 | （无对应族 → 并入膣内档，见下） | — |
 *   | 无变体 | 其余 | — |
 *
 * `子宮内放尿` 在 AM 里是「膣内放尿 + 额外标记」的二段（`COMF138:37`），
 * 而魔王没有「子宫内」这一插入族，故**不单独开变体**，把它并入膣内档并在
 * 下面注明未实现的那一段增量（不静默丢弃）。
 *
 * == 数值来源 ==
 *
 * 基底 `SOURCE_SMPLAY`「让对方浴尿」支 ← `COMF130_スパンキング.ERB:94-99`
 *   （AM 的 SM 共通基座放在打屁股文件里）
 * 各变体增量           ← `COMF138:79-133`
 * 体力                 ← `TRAIN/SOURCE.ERB:458` 中重口组 +100
 * 部位快感             ← `CALCF("Ｖ/Ａ/Ｂ/尿道刺激", 1, 10|20)`
 *                        （`SETFLAG_EVENT.ERB:4845-4990`）
 */

'use strict';

const era = require('#/era-electron');
// 【#801】可用性检查的否决理由通道（灰按钮点开显示「不能实行的理由」）
const { deny } = require('#/system/train/able-reason');
const era_flag = require('#/era-utils/era-flag');
const { com_able_family, com_family } = require('#/system/train/com-family');
const {
  COM_ORDER_GATES,
  com_order_com_ok,
  com_order_com_value,
} = require('#/system/train/com-order-com');

// 【2026-10-23 操作者口径】实行值判定**不再挂在菜单（able）上**：
//   灰掉时只写一句「还不够」看不出差多少，而且看不到算式。
//   151 / 155 / 156 / 160 / 161 的门已挪到**执行前**（`exec-value-extra.js` 的表），
//   点下去会打出完整加项、最后一行给合计与阈值，然后取消本回合。
const { mouth_gagged } = require('#/system/train/play-limit');
const passout_state = require('#/system/train/passout-state');
const {
  train_message_a_family,
  train_message_b,
  train_message_b_family,
} = require('#/system/train/train-message');
const { chara_callname } = require('#/utils/callname-utils');

const get = (k) => era.get(k) || 0;
const tal = (cid, i) => get(`talent:${cid}:${i}`);
const abl = (cid, i) => Math.floor(get(`abl:${cid}:${i}`));
const exp = (cid, i) => get(`exp:${cid}:${i}`);
const set_src = (cid, i, v) => era.set(`source:${cid}:${i}`, v);
const add_src = (cid, i, v) => era.add(`source:${cid}:${i}`, v);
const add_lose = (cid, i, v) => era.add(`deltabase:${cid}:${i}`, -v);
/** AM 的 `MULTIPLY(a,b)`：百分比乘，向零截断 */
const pct = (v, p) => Math.floor((v * p) / 100);

const target_name = () => chara_callname(era_flag.target);
const player_name = () => chara_callname(era_flag.player);

/**
 * AM `COND("ペニバン", PLAYER)` 的等价物（口径与 `com-hardcore.js:163` /
 * `com-advanced.js:62` 逐字相同：`ITEM:4 假阳具` 持有数非 0）。
 * 【审计修正 2026-10-17】新增 —— 供 `able_v_reverse` 的「无阴茎支」用。
 */
const has_pband = () => (era.get('item:4') || 0) !== 0;

/**
 * ⚠ 2026-10-18 补（AM 对照核对）：AM `PENIS(ARG)` 的等价物
 * （`TRAIN/FUNCTION_COM.ERB:905-911`：`扶她 || 男性 || STATE("具現") ⇒ 1`）。
 *
 * 原先 160/161/162/155/156/157 六处写的是 `tal(cid, 122)`（**只判男人**）⇒
 * **扶她对象拿不到那一档快感**，而同一个门的 `able_v_reverse`（`:852`）判的却是
 * `tal(cid,121) || tal(cid,122)` —— 门与实现**两处口径不一致**（本片修的就是这一处）。
 *
 * ⚠ 第三支 `STATE("具現")`（AM 临时具现出的阴茎）本作**没有这条状态位** ⇒ 记档不落。
 */
const has_penis = (cid) => !!(tal(cid, 121) || tal(cid, 122));

/**
 * ⚠ 2026-10-18 补（AM 对照核对）：AM `SETFLAG_EXP.ERB` 的**按指令号段的经验账**
 * （每段都是「孔经验 +1」**且**「该孔的性交经验 +1」两条，不是一条）：
 *
 *   `:275-277` `CASE TRAIN_逆Ｖ性交指令 TO …終了` ⇒ `EXP:Ｖ経験 += 1` 且 `EXP:Ｖ性交経験 += 1`
 *   `:316-318` `CASE TRAIN_逆Ａ性交指令 TO …終了` ⇒ `EXP:Ａ経験 += 1` 且 `EXP:Ａ性交経験 += 1`
 *
 * 号段定义在 `ERH/CSV_DEF.ERH:133-137`：`逆Ｖ性交指令 120 TO 124` / `逆Ａ性交指令 125 TO 129`。
 * 号对照：AM 120/121/122 → 本作 **160/161/162**；AM 125/126/127 → 本作 **155/156/157**。
 *
 * 本作轴（口径见 `yml/Exp.yml:12-25` 的 B1 拍板注释）：
 *   `exp:0 私处经验` = AM `Ｖ経験` ／ `exp:4 Ｖ性交经验` = AM `Ｖ性交経験`
 *   `exp:1 肛门经验` = AM `Ａ経験` ／ `exp:6 Ａ性交经验` = AM `Ａ性交経験`
 *
 * 原状：160/161/162 **只加了 `exp:4` 半笔**（`:777/:788/:807`），
 *       155/156/157 **一条经验都没加**（整块缺）⇒ 本片补齐。
 * @param {number} cid 目标
 */
function settle_reverse_common(cid) {
  const player = era_flag.player;
  era.add(`exp:${cid}:5`, 1);
  era.print('性交经验+1');
  if (!tal(cid, 122) && !tal(player, 122)) {
    era.print(`百合经验+4`);
    era.add(`exp:${cid}:40`, 4);
    era.add(`exp:${player}:40`, 4);
  } else if (tal(cid, 122) && tal(player, 122)) {
    era.print(`断背经验+4`);
    era.add(`exp:${cid}:41`, 4);
    era.add(`exp:${player}:41`, 4);
  }
  if ((era.get(`cflag:${cid}:2`) || 0) >= 1000 && !era_flag.assiplay) {
    era.print('爱情经验+2');
    era.add(`exp:${cid}:23`, 2);
  }
  if (!era_flag.assiplay) {
    era.add('tflag:30', 2);
  }
  era.set('tflag:100', 1);
  era.set('tflag:200', 2);
}

function exp_reverse_v(cid) {
  era.add(`exp:${cid}:0`, 1); // EXP:Ｖ経験（AM `SETFLAG_EXP.ERB:276`）
  era.add(`exp:${cid}:4`, 1); // EXP:Ｖ性交経験（AM `SETFLAG_EXP.ERB:277`）
  era.add(`exp:${era_flag.player}:0`, 1);
  settle_reverse_common(cid);
}

/** 逆Ａ段（AM 125-129 → 本作 155-157）：`Ａ経験+1` 且 `Ａ性交経験+1`。 */
function exp_reverse_a(cid) {
  era.add(`exp:${cid}:1`, 1); // EXP:Ａ経験（AM `SETFLAG_EXP.ERB:317`）
  era.add(`exp:${cid}:6`, 1); // EXP:Ａ性交経験（AM `SETFLAG_EXP.ERB:318`）
  era.add(`exp:${era_flag.player}:1`, 1);
  settle_reverse_common(cid);
}

/**
 * ⚠ 2026-10-18 补（AM 对照核对）：AM `CALCF("実行値による欲情追加")`
 * （`TRAIN/SETFLAG_EVENT.ERB:5202-5216`）—— 铁律 17 点名的「**实行值乘区**」。
 *
 * AM 原文（三分支 + 一道乘区）：
 *   `:5203-5204` 两旗都在 → `LOCAL = 150 * MAX(ABL:奉仕精神, ABL:施虐属性)`
 *   `:5206-5207` 只有奉仕旗 → `LOCAL = 150 * ABL:奉仕精神`
 *   `:5209-5210` 只有嗜虐旗 → `LOCAL = 150 * ABL:施虐属性`
 *   `:5212`     两旗都没 → `RETURNF 0`
 *   `:5216`     `LOCAL = MULTIPLY(LOCAL, 100 + TCVAR:干劲)`   ← **实行值乘区本体**
 *
 * 三个输入在本作的落点：
 *   ① `TCVAR:干劲`：`@SHOW_COM_ORDER_COM` 的 `TCVAR:干劲 = RESULT`（`COMF/COMORDER.ERB:5`），
 *      而 `RESULT = MAX(实行値 - 阈值 + 1, 0)`（`COMORDER.ERB:23`）⇒ 本作
 *      `com_order_com_value(AM 号)` 减 `COM_ORDER_GATES[AM 号].threshold` 再 +1
 *      （`com-order-com.js:450-500`，与 `com_order_com_ok` 同一个求值器）。
 *   ② `TCVAR:奉仕快楽フラグ` ③ `TCVAR:嗜虐快楽フラグ`：`SETFLAG_EVENT.ERB:1537-1557`，
 *      `CASE 120 TO 129` 里 **不推倒 ⇒ 奉仕旗**（`:1542-1544`）／**推倒 ⇒ 嗜虐旗**（`:1554-1556`）
 *      ⇒ 本作 `tequip:158`（`com-pushdown.js:15-16` 明写「被推倒状态是 tequip:158」）。
 *      AM 的 ABL 不带限定符 = **TARGET**（同文件 `COMF125:47` 的 `CALCF("Ｃ刺激")` 用法）
 *      ⇒ 本作 `abl(cid, 16) 侍奉精神` / `abl(cid, 20) 抖S气质`。
 *
 * 量纲：AM `150 * ABL(0-10)`；本作 ABL 上限 5 ⇒ `ABL × 2` 代入
 * （与 `calc_stimulus` 同一映射，见本文件 `:169-170` 与该函数头注）。
 *
 * ⚠ 两处**记档未落**：
 *   ① 两个旗标在 AM 是 TCVAR，**只在 `SYSTEM.ERB:811` 的 `VARSET TCVAR, 0, 0, 30` 清**
 *      （`奉仕快楽フラグ`=TCVAR 20 / `嗜虐快楽フラグ`=TCVAR 21，见 `CSV/TCVAR.csv:24-25`）
 *      ⇒ 同一天里先做过推倒指令的话，后面的 125/126 会走「两旗都在 ⇒ MAX(...)」支。
 *      本作无 TCVAR ⇒ 这里按**当前这条指令自己的旗**取（AM 单条指令的干净初值），
 *      跨指令残留**未复现**。
 *   ② `ABL:奉仕精神/施虐属性` 是 0-10 ↔ 本作 0-5 的 **×2 折算**，非逐值。
 *
 * @param {number} cid 目标
 * @param {number} am_id AM 指令号（120 / 121 / 125 / 126）
 * @param {boolean} pushed 是否 `TEQUIP:推倒`（本作 `tequip:cid:158`）
 * @returns {Promise<number>} CALCF 项（已含实行值乘区；无该号的门时为 0）
 */
async function exec_value_desire(cid, am_id, pushed) {
  const spec = COM_ORDER_GATES[am_id];
  if (!spec) return 0; // AM 侧也算不出劲头（`RESULT` 未置）⇒ 取 0
  const exec = await com_order_com_value(am_id, cid);
  const drive = Math.max(exec - spec.threshold + 1, 0); // `COMORDER.ERB:23` + `:5`
  const sense05 = pushed ? abl(cid, 20) : abl(cid, 16);
  return Math.trunc((150 * Math.min(sense05 * 2, 10) * (100 + drive)) / 100);
}

// —— 魔王侧的部位感觉 ABL 号（AM 的 Ｃ/Ｖ/Ａ/Ｂ/尿道感覚）——
const A_C = 0; // 阴蒂感觉
const A_B = 1; // 乳房感觉
const A_V = 2; // 私处感觉
const A_A = 3; // 肛门感觉
const A_U = 5; // 尿道感觉（本移植新增）

/** 尿道性感（332）：无此素质时尿道快楽 ÷10（AM `CALCF` 的门） */
const T_URETHRA_SENSITIVE = 332;

/**
 * ⚠ 2026-10-18 补（AM 对照核对）：子宫性感（349）。
 * AM 的 `TALENT:子宮性感` → 本作 `talent:349 子宫性感`
 * （授予点在 `event/get-specialtalent.js:839`，号定义见 `system/train/wish-mark.js:62`）。
 */
const T_WOMB_SENS = 349;

/** 新 EXP 轴（本次为浴尿新建，纯计数器、不需 PALAM 落点） */
const E_DRINK = 82; // 饮尿经验
const E_V_BATH = 83; // 膣内浴尿经验
const E_U_BATH = 84; // 子宫浴尿经验
const E_ENEMA = 85; // 温泉浣肠经验
const E_B_BATH = 86; // 乳内浴尿经验
const E_TRANS = 87; // 输尿经验

/**
 * AM `CALCF("{部位}刺激", tier, arg1)` 的通用照搬
 * （`SETFLAG_EVENT.ERB:4845-4990`）。
 *
 * base 曲线：`Ｃ`（阴蒂）比其他部位强一档 ——
 *   Ｃ  ：0→200 / 1-4→感覚×300+100 / 5-10→1400+(感覚−4)×200 / >10→3000+(感覚−10)×10
 *   其余：0→100 / 1-4→感覚×200    / 5-10→800+(感覚−4)×100  / >10→1400+(感覚−10)×10
 *
 * tier 乘率（百分比）：
 *   1（舌指，缓）   全部位 = 40 + min(感覚,10)×5
 *   2（道具/交合）  Ｖ/Ａ/尿道 = 5 + min×15；Ｂ = 10；Ｃ = 30
 *   3（拳交，极端） Ｖ/Ａ/尿道 = max(min×50−200, (min+1)×5)；Ｂ = 5 + min×15
 *   `arg1` 非 0 时再 ×arg1/100
 *
 * **尿道**额外一道门：`TALENT:尿道性感 == 0 → LOCAL /= 10`。
 *
 * 魔王侧 ABL 上限 5（`event-aftertrain.js` 用 `abl >= 5` 当阈值）、AM 到 10，
 * 故感覚 ×2 后代入（与 `com-urethra.js` / `com-sex.js` 用同一映射）。
 *
 * @param {'C'|'V'|'A'|'B'|'U'} kind 部位
 * @param {number} sense05 魔王侧该部位的 ABL（0-5）
 * @param {number} tier 0 道具 / 1 舌指 / 2 交合 / 3 拳交
 * @param {number} [arg1=0] 百分比修正
 * @param {number} [cid=0] 尿道门需要 cid 判素质
 * @returns {number}
 */
function calc_stimulus(kind, sense05, tier, arg1 = 0, cid = 0) {
  const s = Math.min(sense05 * 2, 10);
  let local;
  if (kind === 'C') {
    if (s === 0) local = 200;
    else if (s <= 4) local = s * 300 + 100;
    else local = 1400 + (s - 4) * 200;
  } else {
    if (s === 0) local = 100;
    else if (s <= 4) local = s * 200;
    else local = 800 + (s - 4) * 100;
  }
  if (kind === 'U' && !tal(cid, T_URETHRA_SENSITIVE)) local = Math.floor(local / 10);
  if (tier === 1) local = pct(local, 40 + s * 5);
  else if (tier === 2) {
    if (kind === 'B') local = pct(local, 10);
    else if (kind === 'C') local = pct(local, 30);
    else local = pct(local, 5 + s * 15);
  } else if (tier === 3) {
    if (kind === 'B') local = pct(local, 5 + s * 15);
    // AM `:4901-4902`：Ｃ 的 tier3 是「逆性交系」= ×(100 + ABL:PLAYER:Ｖ名器度)。
    // **魔王没有「Ｖ名器度」这条轴**，故系数恒为 100（无操作）—— 形式忠实、
    // 数值上等于取基本值。若今后补上该轴，改这一个常量即可。
    else if (kind === 'C') local = pct(local, 100);
    else local = pct(local, Math.max(s * 50 - 200, (s + 1) * 5));
  } else if (tier === 4) {
    // AM `:4904-4905`：Ｃ 的 tier4 是「逆肛交系」= ×(100 + ABL:PLAYER:Ａ名器度)。
    // 同上，魔王无该轴 → ×100。
    local = pct(local, 100);
  }
  if (arg1) local = Math.floor((local * arg1) / 100);
  return local;
}

// —— 变体判定所用的族（魔王 `Train.csv` 的号）——

/** 口交系（含高级口交衍生 69/123-127） */
const ORAL = [4, 31, 66, 68, 69, 80, 108, 123, 124, 125, 126, 127];
/** 阴道性交系（含体位升格/衍生 120/128-134/136） */
const VAGINAL = [20, 21, 22, 23, 34, 120, 128, 129, 130, 131, 132, 133, 134, 136];
/** 肛门性交系（含 137 开脚屈曲位肛交） */
const ANAL = [26, 27, 28, 29, 36, 137];
/** 乳房/乳头插入系（90 乳房插入 / 138 乳头奸） */
const BREAST = [90, 138];
/** 尿道系（139 指插入 / 140-145 尿道六体位 / 146-148 尿道道具） */
const URETHRA = [139, 140, 141, 142, 143, 144, 145, 146, 147, 148];
/**
 * ⚠ 2026-10-18 补（AM 对照核对）：**子宫内插入系** → 本作 **121 插入子宫口蹂躏 / 166 子宫插入 / 167 插入子宫口玩弄**
 * （AM 的 67/68，`yml/TrainCommand.yml:178,254-262`）。
 *
 * AM 的变体判定是 `CHECK_COM("膣内放尿")` 命中后**再看** `CHECK_COM("子宮内放尿")`
 * （`FUNCTION_COM.ERB:3432-3435`：`ELSEIF 膣内放尿 … SIF 子宮内放尿 → LOCALS = 子宮内放尿`
 * ⇒ **子宫优先于膣内**）。
 */
const WOMB = [121, 166, 167];

/** 浴尿三标记旗（调教会话内 CFLAG 槽位，与 position-state.js 的 1897/1898 同段） */
const CFLAG_DRINK_URINE = 1894; // 饮尿フラグ（口内放尿）
const CFLAG_V_URINE = 1895; // 膣内浴尿フラグ（膣内/子宫内放尿）
const CFLAG_U_URINE = 1896; // 子宫内浴尿フラグ（子宫内放尿）

/** 浴尿变体对应的动态指令显示名（AM `@TRAIN_NAME_SELECT` CASE 138） */
/** 本回合 com149 锁定的变体与腔内冲稀精液池结算摘要（供地文/口上/单回合结算共用） */
let active_bath_variant = null;
let pending_bath_flush = null;

function get_active_bath_variant() {
  return active_bath_variant;
}

function peek_bath_flush_summary() {
  return pending_bath_flush;
}

function consume_bath_flush_summary() {
  const out = pending_bath_flush;
  pending_bath_flush = null;
  return out;
}

const BATH_VARIANT_LABEL = Object.freeze({
  口内: '口内放尿',
  子宫: '子宫内放尿',
  膣内: '膣内放尿',
  温泉: '温泉浣肠',
  乳内: '乳内放尿',
  膀胱: '膀胱内放尿',
});

/**
 * 按「当前插入状态（position-state）+ 前回指令/射精（prevcom / tflag:59）」定变体。
 * 判定顺序严格对齐 AM：口内 → 膣内（子宫优先）→ 温泉 → 乳内 → 膀胱。
 * @returns {'口内'|'膣内'|'子宫'|'温泉'|'乳内'|'膀胱'|null}
 */
function bath_variant(use_prev2 = false) {
  const p =
    use_prev2 && era_flag.prevcom === 149
      ? era.get('tflag:59') || 0
      : era_flag.prevcom;
  const prev2 = era.get('tflag:59') || 0;
  const { current_hole, HOLE_V, HOLE_A, HOLE_URETHRA } = require('#/system/train/position-state');
  const hole = current_hole(era_flag.target);

  if (ORAL.includes(p)) return '口内';
  // ⚠ 子宫优先于膣内（AM `FUNCTION_COM.ERB:3432-3435`）
  if (WOMB.includes(p) || (hole === HOLE_V && WOMB.includes(prev2))) return '子宫';
  if (VAGINAL.includes(p) || hole === HOLE_V) return '膣内';
  if (ANAL.includes(p) || hole === HOLE_A) return '温泉';
  if (BREAST.includes(p)) return '乳内';
  if (URETHRA.includes(p) || hole === HOLE_URETHRA) return '膀胱';
  return null;
}

/**
 * 动态解析 COM 149 的显示名（供 train-name.js / page-usercom.js / com149 共用）。
 * @param {string} [fallback='淋尿']
 * @returns {string}
 */
function bath_variant_name(fallback = '淋尿', use_prev2 = false) {
  const v = bath_variant(use_prev2);
  return BATH_VARIANT_LABEL[v] || fallback;
}

/**
 * 浴尿污渍染色与污垢转移（对齐 AM `COMF138_浴尿させる.ERB:16-45` `@FLAG_COM138`）。
 * 部位下标：0=口(Ｍ), 1=手, 2=阴茎(Ｐ), 3=阴道(Ｖ), 4=肛门(Ａ), 5=胸部(Ｂ)；位 32=尿。
 * @param {number} cid 目标角色 ID
 * @param {'口内'|'膣内'|'子宫'|'温泉'|'乳内'|'膀胱'|null} variant
 */
function apply_bath_stain(cid, variant) {
  const player = era_flag.player;
  const URINE_BIT = 32;
  const p_stain = (era.get(`stain:${player}:2`) || 0) | URINE_BIT;
  era.set(`stain:${player}:2`, p_stain);

  const part_map = {
    口内: 0,
    膣内: 3,
    子宫: 3,
    温泉: 4,
    乳内: 5,
    膀胱: has_penis(cid) ? 2 : 3,
  };
  const target_part = part_map[variant];
  if (target_part !== undefined) {
    const merged = (era.get(`stain:${cid}:${target_part}`) || 0) | p_stain | URINE_BIT;
    era.set(`stain:${cid}:${target_part}`, merged);
    era.set(`stain:${player}:2`, merged);
  } else {
    // 无变体（浇在身上/股间）：V(3) 与 B(5) 染尿渍
    era.set(`stain:${cid}:3`, (era.get(`stain:${cid}:3`) || 0) | URINE_BIT);
    era.set(`stain:${cid}:5`, (era.get(`stain:${cid}:5`) || 0) | URINE_BIT);
  }
}

/**
 * `CHECK("{变体}放尿")` 的等价门（AM `FUNCTION_COM.ERB:408-457`）。
 *
 * AM 原门对每条变体查各自的浴尿经验，并要求
 * `EXP:浴尿経験 >= 5 - MAX(受虐属性, 奉仕精神/3, 欲望/3)`，
 * 另加两条公共门：`MAX(欲望, 奉仕精神) >= 5`、以及「恐怖/反感不过高」。
 *
 * 魔王侧 `ABL:11 欲望` / `ABL:16 侍奉精神` 都是 0-5，AM 是 0-10，
 * 故 AM 的 `>= 5` 对应魔王的 `>= 3`（同比例取整），已在下方注明。
 *
 * @param {number} cid 目标
 * @param {'口内'|'膣内'|'温泉'|'乳内'|'膀胱'|null} variant
 * @returns {boolean} true 走「屈従」分支，false 走「逸脱」分支
 */
function bath_check(cid, variant) {
  const maso = abl(cid, 21); // AM 受虐属性
  const serve = Math.floor(abl(cid, 16) / 3); // AM 奉仕精神 / 3
  const desire = Math.floor(abl(cid, 11) / 3); // AM 欲望 / 3
  const allowance = Math.max(maso, serve, desire);
  const need = Math.max(0, 5 - allowance);
  const expOf = {
    口内: E_DRINK,
    膣内: E_V_BATH,
    子宫: E_U_BATH,
    温泉: E_ENEMA,
    乳内: E_B_BATH,
    膀胱: E_TRANS,
  }[variant];
  const has = expOf === undefined ? 0 : exp(cid, expOf);
  // 公共门：AM `MAX(欲望, 奉仕精神) < 5 → 拒`，按 0-5 尺度折半取 3
  if (Math.max(abl(cid, 11), abl(cid, 16)) < 3) return false;
  return has >= need;
}

/**
 * ⚠ 2026-10-18 补（AM 对照核对）：AM `COMF138:116` 温泉浣腸档末行 `CALL SOURCE_COM136, 50`
 * —— 把**灌肠指令的源值再叠半份**。
 *
 * `50` 是百分比：`SOURCE_COM136` 末尾 `CALL CALC, "調教ソース", ARG`，而
 *   `SETFLAG_EVENT.ERB:3303-3308`（`CASE "調教ソース"`）是
 *   `SOURCE:LCOUNT += SOURCE:0:LCOUNT * ARG / 100`、`DOWNBASE:体力 += DOWNBASE:0:体力 * ARG / 100`
 * ⇒ `ARG=50` 即 SOURCE 与体力扣减都 ×50%。
 *
 * **数值量纲取本作 46 灌肠＋肛塞**（`com-sm.js:649-738`），不搬 AM `SOURCE_COM136`
 * 的字面量（屈従 9000 / 逸脱 4000 / 露出 10000 …）—— 依据铁律 17「结构照 AM、
 * 数值量纲取本作」：46 是**魔王原版指令**，其数不动，所以这一层 50% 也按它的档表算。
 *
 * ~~取 46 的**档表部分**（`ANAL_LADDER` / `MASO_WIDE_LADDER`）~~ ← ⛔ **已作废的实现口径**
 *   （那是 2026-10-18 首版的「只拿到裸表」写法：S2←`ANAL_LADDER[ABL:3]`、S13 被
 *    `MASO_WIDE_LADDER[ABL:21]` 整组覆写、S6/S8/S14/S15 取宽表、体力 60 / 气力 150 减半。
 *    **只保留了覆写顺序这一点认知，数值口径已被下面这条取代** —— 别照它改回去。）
 *
 * ⚠ **2026-10-18 二次落（操作者拍板 3C）**：上面那条「未落（记档）」已消解 ——
 *   46 的源计算（含 :697 润滑 / :724 欲情 / :725 顺从 / :728 体型 / :731-733 肛门钝感
 *   / :736-738 看重贞操的处女）已抽成 **`com-sm.js` 的 `enema_source_core(cid)`**
 *   （只算不写），本函数改为**逐槽取半**。**`com46` 本体不动**（内联副本仍在），
 *   两处的漂移由 `_audit/probes/com46-source-drift-probe.cjs` 守。
 *   ⚠ 抽函数前本函数只拿到 `ANAL_LADDER`/`MASO_WIDE_LADDER` **两张裸表** ⇒ 算出来的
 *     是「**裸表的一半**」，比「真正的 46 的一半」**偏低**；现在才是真正的半份。
 *
 * 取 46 的**完整源计算**（`com-sm.js:680-738`，含**八层**）：
 *   `:685-687` S2 肛门快楽 ← `ANAL_LADDER[ABL:3]`；S13 屈従 ← 随后被 `:690-695` **整组覆写**
 *   `:690-695` S6 疼痛 / S8 不潔 / S14 逸脱 / S15 恭顺追加 ← `MASO_WIDE_LADDER[ABL:21]`
 *   `:697-721` PALAM:3 润滑（S2 乘数 + S6 加数）
 *   `:724`/:725` 欲情 × 顺从（皆乘 S2）
 *   `:728` 体型三连（乘 S6）
 *   `:731-733` 肛门钝感/敏感（S6/S13/S14 三格共乘）
 *   `:736-738` 看重贞操的处女（EXP:0 == 0 且 TALENT:30）→ S13 除 3
 *   另 `:680-681` 体力 60 / 气力 150 同减半。
 *
 * ⚠ 另记档：AM 那边的 `SOURCE_COM136` 里有 `VARSET_COMF`（`FUNCTION_VARSET.ERB:16-20`
 *   `VARSET SOURCE:0:0, 0, 0, 30`）⇒ AM 实跑时本档自己的 138 增量会被清零、灌肠源按
 *   1.5 份合计（50% + 末尾 100%）。本作是**累加**模型，这一层按工单口径只补 **50%** 那一份，
 *   「清零 / 1.5 份」的 AM 语义**未复现**（属改动既有数值，操作者 2026-10-18 已拍板 **2A 不动**）。
 *
 * @param {number} cid 目标
 */
function enema_half_source(cid) {
  // 经由 event-bus-lite 调用 com-sm 的 enema_source_core，避免静态回边
  // ⇒ 顶层互引会成环（那时本文件还没导出完），故放到调用期取（届时两模块都已加载完）。
  const { call_handler } = require('#/system/event-bus-lite');
  const enema_source_core = (c) => call_handler('train:enema_source_core', c);
  const half = (v) => Math.floor(v / 2); // AM `* 50 / 100`（ERB 的 `/` 是整数除）
  const core = enema_source_core(cid);
  // 源槽：**逐槽取半后累加**（46 本体是 `set_src` 绝对写；这里是 `add_src` 累加）。
  // 遍历而非硬列 2/6/8/13/14/15 —— 核心将来多产出的槽**一并按半份加**，不落队。
  for (const [slot, v] of Object.entries(core)) {
    if (slot === 'lose') continue; // 体力/气力走下面的 add_lose
    if (v) add_src(cid, Number(slot), half(v)); // 0 槽不加（`add_src(…, 0)` 无意义）
  }
  add_lose(cid, 0, half(core.lose[0])); // 46 的 体力 60 的一半（`:680`）
  add_lose(cid, 1, half(core.lose[1])); // 46 的 气力 150 的一半（`:681`，本作惯例轴）
}

/**
 * com149 浴尿させる 的源计算（AM `@SOURCE_COM138` 的逐条转写）。
 * @param {number} cid 目标
 */
function source149(cid, locked_variant) {
  const variant = locked_variant !== undefined ? locked_variant : bath_variant();

  // —— 基底：AM `SOURCE_SMPLAY["让对方浴尿"]`（COMF130:94-99）——
  // 充足 = 情愛 = MULTIPLY(受虐属性 × 400, 100 + 施虐属性 × 20)
  // （门：受虐属性 <= 2 则整条不算，见 able149）
  const maso = abl(cid, 21);
  const sadist = abl(era_flag.player, 20);
  const sm_base = pct(maso * 400, 100 + sadist * 20);
  set_src(cid, 5, sm_base); // 充足（AM）→ 魔王 达成感
  set_src(cid, 3, sm_base); // 情愛（AM）→ 魔王 情爱（同名轴，直搬）

  // —— 体力：AM `SOURCE_DOWNBASE_HP, 138` = +100（SOURCE.ERB:458 中重口组）——
  // 气力：AM 无此轴，按魔王惯例取 ×2（同 com-urethra.js 的标定说明）
  add_lose(cid, 0, 100);
  add_lose(cid, 1, 200);

  // —— AM `COMF138:79-81` 的三条基准（赋值语义）——
  set_src(cid, 8, 3000); // 不潔
  const docility = 1000; // 屈従
  let deviate = 5000; // 逸脱

  // —— 各变体增量（AM `:83-133`）——
  // 魔王无「逸脱」轴 → 并入 SOURCE:13 屈从（全项目统一处理，见交接手册 §9）
  let extra_docility = 0;
  switch (variant) {
    case '口内':
      add_src(cid, 8, 2000);
      if (bath_check(cid, variant)) extra_docility += 4000;
      else deviate += 3000;
      break;
    case '膣内':
      // ⚠ 2026-10-18 订正（AM 对照核对）：AM `COMF138:102` 是 `SOURCE:0:Ｖ快楽 = CALCF("Ｖ刺激", 1, 10)`
      //   ⇒ 本作 **`src:1 私处快感`**（`yml/Source.yml:4-5`；`src:2` 是**肛门快感**）。
      //   原先两条 V 档（膣内 / 子宫）都写在 `:2` 上，与 `温泉` 档的 Ａ快楽 撞轴
      //   （`src:1` 才是 V 的正主：`com-sex.js:125` 的 `set_v_source`、`source-check.js:3291`
      //   的「Ｖ快楽 × 淫壷」都读 `src(1)`）⇒ 等于把 V 快感记进了肛门。
      add_src(cid, 1, calc_stimulus('V', abl(cid, A_V), 1, 10, cid));
      if (bath_check(cid, variant)) extra_docility += 2000;
      else deviate += 500;
      break;
    case '温泉':
      add_src(cid, 2, calc_stimulus('A', abl(cid, A_A), 1, 10, cid));
      deviate += 3000;
      if (bath_check(cid, variant)) extra_docility += 2000;
      else deviate += 1000;
      break;
    // ⚠ 2026-10-18 补（AM 对照核对）：AM `COMF138:90-100` 的 `子宮内放尿` 二段增量
    //   （段头原先写着「该段增量在本移植中**缺失**，留给后续补专门的触发条件」——
    //    现补上触发条件 `bath_variant` 的 `WOMB` 支，见该函数上方注释）。
    //   逐条：`Ｖ快楽 = CALCF("Ｖ刺激", 1, 20)`；`TALENT:子宮性感` 时 ×2.00；
    //   `不潔 += 7000`；`逸脱 += 10000`；命中则 `屈従 += 7000`、否则 `逸脱 += 5000`。
    //   轴映射：`TALENT:子宮性感` → 本作 `talent:349 子宫性感`（`system/train/wish-mark.js:62`）。
    case '子宫':
      // ⚠ 2026-10-18 订正：同上 `src:2` → **`src:1`**（AM `:91` 的 `Ｖ快楽`）
      add_src(cid, 1, calc_stimulus('V', abl(cid, A_V), 1, 20, cid));
      if (tal(cid, T_WOMB_SENS)) {
        // TIMES SOURCE:0:Ｖ快楽, 2.00（AM `:92-93`）
        set_src(cid, 1, get(`source:${cid}:1`) * 2);
      }
      add_src(cid, 8, 7000);
      deviate += 10000;
      if (bath_check(cid, variant)) extra_docility += 7000;
      else deviate += 5000;
      break;
    case '乳内':
      add_src(cid, 17, calc_stimulus('B', abl(cid, A_B), 1, 10, cid));
      deviate += 5000;
      if (bath_check(cid, variant)) extra_docility += 3000;
      else deviate += 2000;
      break;
    case '膀胱':
      // AM 这里调 `CALCF("尿道刺激", 1, 10)` —— 正是本移植新增的尿道轴
      add_src(cid, 9, calc_stimulus('U', abl(cid, A_U), 1, 10, cid));
      deviate += 5000;
      if (bath_check(cid, variant)) extra_docility += 3000;
      else deviate += 2000;
      break;
    default:
      break;
  }

  // 原「**未实现并注明**：AM `:37-41` 的 `子宮内放尿` 二段增量 …… 该段增量在本移植中
  // **缺失**，留给后续补专门的触发条件」一段 —— **2026-10-18 已补**：
  // 触发条件 = `bath_variant` 的 `WOMB` 支（本作 166/167），增量落在上面的 `case '子宫'`。
  // 旧的「魔王没有子宫内插入这一族」判断已过时：本作 **166 子宫插入 / 167 插入子宫口玩弄**
  // 是 C3 拍板落地的号（`yml/TrainCommand.yml:254-262`）。

  set_src(cid, 13, docility + extra_docility + deviate); // 屈従 +（逸脱并入）
  set_src(cid, 3, get(`source:${cid}:3`)); // 保持情愛为 SOURCE_SMPLAY 的值

  // ⚠ 2026-10-18 补（AM 对照核对）：AM `COMF138:116`——温泉浣腸档末行
  //   `CALL SOURCE_COM136, 50`，**再叠半份灌肠指令的源值**（结构见 `enema_half_source`）。
  //   落点放在 `set_src(cid, 13, …)` **之后**：本作 S13 是**赋值**（AM 是 `SOURCE:0` 累加），
  //   放前面会被这一行覆盖掉。
  if (variant === '温泉') enema_half_source(cid);

  // —— 三条浴尿标记旗置位（AM `COMF138:20/33/38`：饮尿 / 膣内浴尿 / 子宫内浴尿）——
  if (variant === '口内') {
    era.set(`cflag:${cid}:${CFLAG_DRINK_URINE}`, 1);
  } else if (variant === '膣内') {
    era.set(`cflag:${cid}:${CFLAG_V_URINE}`, 1);
  } else if (variant === '子宫') {
    era.set(`cflag:${cid}:${CFLAG_V_URINE}`, 1);
    era.set(`cflag:${cid}:${CFLAG_U_URINE}`, 1);
  }

  // —— 妊娠率修正（方案 B 拍板：零新轴，直接折算既有中出池 cflag:101/103/104/105/106/107/108）——
  // 膣内放尿：各来源膣内射精池 /= 2；子宫内放尿：各来源膣内射精池 /= 5
  pending_bath_flush = null;
  if (variant === '膣内' || variant === '子宫') {
    const divisor = variant === '子宫' ? 5 : 2;
    let before_total = 0;
    let after_total = 0;
    for (const pool_cflag of [101, 103, 104, 105, 106, 107, 108]) {
      const cur_pool = era.get(`cflag:${cid}:${pool_cflag}`) || 0;
      if (cur_pool > 0) {
        const next_pool = Math.floor(cur_pool / divisor);
        before_total += cur_pool;
        after_total += next_pool;
        era.set(`cflag:${cid}:${pool_cflag}`, next_pool);
      }
    }
    if (before_total > after_total) {
      pending_bath_flush = {
        cid,
        variant,
        before: before_total,
        after: after_total,
        delta: before_total - after_total,
      };
    }
  }

  // —— 尿渍染色与污垢转移（AM `@FLAG_COM138`）——
  apply_bath_stain(cid, variant);

  // —— 经验：按变体记各自那本账（AM `SETFLAG_EXP.ERB:462-479` 的 `让对方浴尿` 段）——
  const expOf = {
    口内: E_DRINK,
    膣内: E_V_BATH,
    子宫: E_U_BATH, // ⚠ 2026-10-18 补：AM `:468-469` 的 `EXP:子宮浴尿経験 += 1`（原先漏挂）
    温泉: E_ENEMA,
    乳内: E_B_BATH,
    膀胱: E_TRANS,
  }[variant];
  if (expOf !== undefined) era.add(`exp:${cid}:${expOf}`, 1);
  // 温泉浣肠双写：同时计入温泉浣肠经验(exp:85) + 灌肠排泄首次标记(cflag:4，tequip:53水晶球录像中记2/否则记1，灌肠器本身为tequip:46)与肛门经验(exp:1)
  if (variant === '温泉') {
    era.add(`exp:${cid}:1`, 1);
    if ((era.get(`cflag:${cid}:4`) || 0) === 0) {
      era.set(`cflag:${cid}:4`, era.get(`tequip:${cid}:53`) ? 2 : 1);
    }
  }
}

/** com149：浴尿させる */
async function com149() {
  const cid = era_flag.target;
  const player = era_flag.player || 0;
  const variant = bath_variant(true);
  active_bath_variant = variant;
  era.print(BATH_VARIANT_LABEL[variant] || '淋尿');
  await train_message_b();
  source149(cid, variant);
  if (!era.get(`maxbase:${player}:11`)) {
    era.set(`maxbase:${player}:11`, 10000);
  }
  // 按 AM 口径一次性排空（BASE:PLAYER:尿意 = 0），同步清掉调教者自服利尿剂效果
  era.set(`base:${player}:11`, 0);
  if (era.get(`tequip:${player}:22`)) {
    era.set(`tequip:${player}:22`, 0);
  }
  return 1;
}

/**
 * com149 的可用性。
 *
 * 门序照 AM：`SOURCE_SMPLAY` 的「让对方浴尿」支要求 `ABL:受虐属性 > 2`
 * （`COMF130:94-96`），换算到魔王 0-5 尺度即 `ABL:21 抖M气质 >= 2`。
 *
 * @returns {number} 1 / 0
 */
function able149() {
  const cid = era_flag.target;
  const player = era_flag.player;
  if (get('flag:25') & 1) return deny('现在是爱抚系模式'); // 爱抚系滤镜
  if (era.get(`tequip:${cid}:55`)) return deny('对方正被放置不管'); // 放置PLAY
  if (era.get(`tequip:${cid}:89`)) return deny('对方正被野兽侵犯着'); // 兽奸PLAY
  // ============================================================
  // 【⑦ C3-13】AM `@COM_ABLE138`（`COMABLE_130_169_ハードコマンド.ERB:90-108`，浴尿）的门。
  //   移植侧原先只剩「放置/兽奸 + `abl(cid,21) < 2`」两条，AM 的四道里缺三道。
  //
  //   AM 原文：
  //     :95  `SIF TEQUIP:PLAYER:避孕套 → RETURN 0`                    （戴着避孕套不能浴尿）
  //     :100 `SIF ABL:PLAYER:施虐属性 < 3 && ABL:受虐属性 < 3 → RETURN 0`
  //     :103 `SIF BASE:PLAYER:尿意 < 5000 → RETURN 0`
  //     :106 `SIF CHECK_COM("口内放尿"…"膀胱内放尿") → RETURN 1`（必须命中五种变体之一）
  // ============================================================
  // ① 避孕套：`TEQUIP:PLAYER:避孕套` → 本作 `tequip:{player}:35`（主人避孕套）。
  //    依据 `event/source-check.js:3341-3342`：「谁在戴：TEQUIP:35（主人避孕套，属 event 域）
  //    / TEQUIP:36（助手避孕套，属 train 域）」。
  if (era.get(`tequip:${player}:35`)) return deny('调教者戴着避孕套');
  // ② 施虐 / 受虐：AM 是「**两者都 < 3 才拒**」（任一 ≥3 即可）。
  //    `ABL:PLAYER:施虐属性` → 本作 `abl(player, 20)`（抖S气质；本作 20 抖S / 21 抖M，两位互斥）；
  //    `ABL:受虐属性` → `abl(cid, 21)`（抖M气质）。
  //    ⚠ **原先移植侧写的是 `abl(cid, 21) < 2`（对象抖M < 2 就拒）** ✗ ——
  //      方向与 AM 不同（AM 是「任一方 ≥3 就放行」），且**更严**（阈值 2 vs 3）。
  //      这里按 AM 原文改成「两边都 < 3 才拒」。
  if (abl(player, 20) < 3 && abl(cid, 21) < 3) return deny('双方都缺少施虐或受虐倾向');
  // ③ `BASE:PLAYER:尿意 < 5000`（AM `COMABLE_130_169:103`）：
  //    调教开场由 train-loop 初始化 maxbase:player:11 = 10000, base:player:11 = 2000（回合末自然 +600，自服利尿剂当场 +5000 且回合末 +2000）；
  //    严格要求尿意达到 5000 才可发动，排空归零后需重新蓄积或使用利尿剂。
  const p_urine = era.get(`base:${player}:11`) || 0;
  if (p_urine < 5000) return deny('调教者尿意不足（需≥5000）');
  // ── 原注释保留 ── —— ⛔ **缺轴**：移植侧没有 PLAYER 的尿意累积轴
  //    （grep「尿意」只命中台词与 `com-bath.js:340/344` 的源计算），记档不落。
  // ④ 五个 `CHECK_COM(…放尿)` 变体（口内/膣内/温泉浣腸/乳内/膀胱内）—— ⛔ **缺子系统**：
  //    移植侧没有 `CHECK_COM` 那套「按变体查经验/属性」的门（AM `TRAIN/FUNCTION_COM.ERB:408-470`），
  //    记档不落。⇒ 本作目前「只要过前三条就能浴尿」，比 AM **宽**（③④两道没落）。
  return 1;
}

/** com149 的通用地文（`TRAIN_MESSAGE_B` 层，按锁定变体输出对应场景） */
async function message_b149() {
  const t = target_name();
  const p = player_name();
  const variant = active_bath_variant !== null ? active_bath_variant : bath_variant();
  switch (variant) {
    case '子宫':
      era.print(
        `${p}按紧${t}的腰胯、将龟头死死抵进子宫口深处，直接放松闸门，把滚烫的尿液一股脑灌进她的子宫内……`,
      );
      return;
    case '膣内':
      era.print(
        `${p}维持着深入密道的姿势扣住${t}，顺势松开尿道，将滚烫的尿流尽数倾泻在她的膣内深处……`,
      );
      return;
    case '口内':
      era.print(
        `${p}按住${t}的后脑不让她退开，将滚烫刺鼻的尿流径直灌进她微张的口中……`,
      );
      return;
    case '温泉':
      era.print(
        `${p}保持着贯穿后穴的姿态扣紧${t}的腰，将积存的滚烫尿液直接注进她肠道深处，像灌肠一样撑满腹腔……`,
      );
      return;
    case '乳内':
      era.print(
        `${p}将${t}双乳紧紧夹拢，滚烫的尿柱顺着乳沟倾泻而下，将她的胸口与乳缝彻底浇透……`,
      );
      return;
    case '膀胱':
      era.print(
        `${p}维持着侵入尿道的姿态固定住${t}，顺势把积存的滚烫尿液倒灌进她的膀胱深处……`,
      );
      return;
    default:
      era.print(`${p}将${t}按在身下，将积存的尿意毫不留情地倾泻在她身上……`);
  }
}

com_family.register(149, com149);
com_able_family.register(149, able149);
train_message_b_family.register(149, message_b149);
{
  const { register_handler } = require('#/system/event-bus-lite');
  register_handler('train:peek_bath_flush_summary', peek_bath_flush_summary);
  register_handler('train:consume_bath_flush_summary', consume_bath_flush_summary);
  register_handler('train:get_active_bath_variant', get_active_bath_variant);
}

// ============================================================
// COM151：ゴム精飲（喝套内精液）
// ============================================================
//
// **来源**：AM `COMF147_ゴム精飲.ERB`。世界观审查判「符合」
// （命令式服从 + 侮辱性的不洁，`充足/屈従/逸脱/不潔/欲情追加` 全由存量驱动）。
//
// **号段**：AM 的 147 已被本次移植的「尿道探针」占用，故落**空闲号 151**。
//
// **存量来源（AM 的套内精液链，逐条读过后照搬）**：
//   `SETFLAG_EVENT.ERB:894`  射精时 `CFLAG:角色:套套内精液 += NOWEX:射精量`
//   `SETFLAG_EVENT.ERB:686-691` 摘套时汇入 `ITEM:套套内精液`、
//                            `ITEM:用过的避孕套 += 1`、`ITEM:未飲的避孕套 += 1`
//   `SETFLAG_EVENT.ERB:2207-2209` **喝掉后 `ITEM:套套内精液 = 0`**（消费点）
//   `COMABLE_130_169:267`    `ITEM:套套内精液 == 0 → 不能执行`
//
// 魔王原版只有一次性避孕套（`Item.csv:24` 安全套「使い捨て」），射精后只清
// 标志、不记录存量，故本移植在 `source-check.js` 的避孕套射精分支补了
// `item:44 套套内精液` 的累加（见该处注释的标定说明）。
//
// **⚠ 2026-10-18 订正（AM 对照核对）：AM `COMF147:39` 的
//   `CALCF("実行値による欲情追加")` 对**这一条恒为 0** —— 不是「漏了要补的项」**：
//   `SETFLAG_EVENT.ERB:5202-5216` 的三分支全看两个旗标，而 `快楽経験判定`
//   （`:1537-1557`）给旗标开的号段是
//     奉仕旗 `:1540` = `6, 65, 75, 80, 90 TO 107, 140, 150`
//     嗜虐旗 `:1552` = `95, 176, 177, 180, 280, 287` ／ `:1554` = `1,4,9,11,65,75,80,90 TO 107,120 TO 129,144,145,150`（且要求推倒）
//   —— **147 不在任何一支里** ⇒ 两旗都不置 ⇒ `:5212 RETURNF 0`。
//   ⇒ 本作 `let desire = step * 500` 就是 AM 的全值，**不动**。
//   （旧注写的「依赖 TCVAR 三变量、魔王与移植侧都没有」结论对，但**理由错了**：
//     不是缺轴，是 AM 侧这一项本来就取 0；照那条旧注去「补」会凭空多出一份欲情。）
// ⚠ 唯一例外是旗标残留：TCVAR 只在 `SYSTEM.ERB:811` 的 `VARSET TCVAR, 0, 0, 30` 清，
//   同一段里若先做过推倒系指令，147 的嗜虐旗可能还是 1（AM 的实际行为）。本作无 TCVAR
//   ⇒ **未核/未落**（要复现得先补一套跨指令 TCVAR 语义，不是本文件的事）。
// ⚠ AM `@COM147:10` 的 `SIF TCVAR:干劲 == 0 → RETURN 0` 前门**已经落了** ——
//   即 `able151` 里的 `com_order_com_ok(147, cid)`（`com_order-com.js:225` 的键 147，
//   阈值 50 = `COMF147:162`）；旧注「前门也不迁移」已过时。

/** ITEM：套套内精液（本移植新增，来源见上方注释） */
const I_CONDOM_SEMEN = 44;
/** EXP：精饮经验（AM `SETFLAG_EXP:532`；魔王原本只有 EXP:20 精液经验） */
const E_SEMEN_DRINK = 88;
/** EXP：精液经验（魔王既有 EXP:20，AM 同名） */
const E_SEMEN = 20;

/** AM 的 `(ITEM:套套内精液 + 4) / 5` 整数档 */
function condom_semen_step() {
  return Math.floor((get(`item:${I_CONDOM_SEMEN}`) + 4) / 5);
}

/**
 * com151 的源计算（AM `@SOURCE_COM147` 的逐条转写）。
 * @param {number} cid 目标
 */
function source151(cid) {
  const step = condom_semen_step();

  // —— 基底：AM `SOURCE_SMPLAY["喝套内精液"]`（COMF130:76-81）——
  // `SIF 受虐属性 <= 1 → 拒`（门见 able151）；`充足 = 情愛 = MULTIPLY(受虐属性×200, 100+施虐属性×20)`
  const maso = abl(cid, 21);
  const sadist = abl(era_flag.player, 20);
  const sm_base = pct(maso * 200, 100 + sadist * 20);
  set_src(cid, 3, sm_base); // 情愛（AM）→ 魔王 情爱（同名轴，直搬）

  // —— 体力：AM `SOURCE_DOWNBASE_HP, 147` ——
  // `TRAIN/SOURCE.ERB:454` 的弱重口组（`TNUM("喝套内精液")`）先于 `:465` 的
  // `CASE 130 TO 159`（+200）命中，SELECTCASE 取首个匹配 → **+50**。
  // 气力：AM 无此轴，按魔王惯例 ×2（同 com-urethra.js 的标定说明）。
  add_lose(cid, 0, 50);
  add_lose(cid, 1, 100);

  // —— AM `COMF147:38-42` 的五条基准（全部以档位 step 计）——
  add_src(cid, 8, step * 500); // 不潔      （轴名同名）
  let desire = step * 500; // 欲情追加  （轴名同名）
  let docility = step * 1000; // 屈従
  let deviate = step * 500; // 逸脱 → 魔王无此轴，并入屈従
  const satisfy = step * 1000; // 充足 → 魔王「达成感」

  // —— AM `:45-58`：EXP:精液経験 分档递减逸脱（4.0/2.0/1.5/1.2/1.0/0.5）——
  const semen_exp = exp(cid, E_SEMEN);
  deviate = Math.floor(
    deviate *
      (semen_exp < 5
        ? 4
        : semen_exp < 20
          ? 2
          : semen_exp < 50
            ? 1.5
            : semen_exp < 100
              ? 1.2
              : semen_exp < 300
                ? 1
                : 0.5),
  );

  // —— AM `:61-80`：ABL:精液中毒 分档（同名轴，魔王 ABL:32）——
  // 欲情追加 ×(0.10/1.00/1.20/1.40/1.80/2.00)；屈従 ×(0.50/1.00/1.30/1.60/2.00/3.00)
  const addict = Math.min(abl(cid, 32), 5);
  const desire_rate = [0.1, 1, 1.2, 1.4, 1.8, 2][addict];
  const docility_rate = [0.5, 1, 1.3, 1.6, 2, 3][addict];
  desire = Math.floor(desire * desire_rate);
  docility = Math.floor(docility * docility_rate);

  add_src(cid, 11, desire); // 欲情追加
  add_src(cid, 5, satisfy); // 充足 → 达成感
  set_src(cid, 13, docility + deviate); // 屈従 +（逸脱并入）

  // —— 消费：AM `SETFLAG_EVENT.ERB:2209`「喝套内精液したなら套套内精液を0にする」——
  era.set(`item:${I_CONDOM_SEMEN}`, 0);

  // —— 经验：AM `SETFLAG_EXP:532-533` 两条同式 ——
  // `EXP:精飲経験 += 1 + (量+4)/5` / `EXP:精液経験 += 1 + (量+4)/5`
  // 注意：要在清零**之前**取 step（上面已取到局部变量 step）。
  era.add(`exp:${cid}:${E_SEMEN_DRINK}`, 1 + step);
  era.add(`exp:${cid}:${E_SEMEN}`, 1 + step);
}

/** com151：ゴム精飲 */
async function com151() {
  const cid = era_flag.target;
  era.print('喝套内精液');
  await train_message_b();
  source151(cid);
  return 1;
}

/**
 * com151 的可用性。
 *
 * 门对照 AM：`COMABLE_130_169:267` 的 `ITEM:套套内精液 == 0 → 不能执行`，
 * 以及 `SOURCE_SMPLAY["喝套内精液"]` 的 `ABL:受虐属性 <= 1 → 拒`
 * （`COMF130:76-78`，折算到魔王 0-5 尺度即 `ABL:21 抖M气质 >= 1`）。
 *
 * @returns {number} 1 / 0
 */
async function able151() {
  const cid = era_flag.target;
  if (get('flag:25') & 1) return deny('现在是爱抚系模式'); // 爱抚系滤镜
  if (era.get(`tequip:${cid}:55`)) return deny('对方正被放置不管'); // 放置PLAY
  if (era.get(`tequip:${cid}:89`)) return deny('对方正被野兽侵犯着'); // 兽奸PLAY
  if (get(`item:${I_CONDOM_SEMEN}`) === 0) return deny('没有可喝的套内精液'); // AM ITEM 门
  // ⚠ 2026-10-18 判「**不做·原作数值**」（工单 AM147→151 / 素质 那一条）：
  //   AM `COMF130:76-78` 是 `SIF ABL:受虐属性 <= 1 → RETURN 0`，AM 的 ABL 是 **0-10**
  //   ⇒ 要 `>= 2`；本作 ABL 是 **0-5**（`yml/Abl.yml:34-37` 抖S/抖M）⇒ 同比例取整即
  //   **`>= 1`**，也就是这里的 `abl(cid, 21) < 1 → 拒`。**两档等价，不是漏判**：
  //   按 AM 字面写成 `<= 1` 会把本作的 1 档也砍掉（比 AM 严一档）。⇒ 不改。
  if (abl(cid, 21) < 1) return deny('对方的受虐倾向不足'); // AM `受虐属性 <= 1 → 拒`（0-10 的 `>=2` ⇒ 本作 0-5 的 `>=1`）
  // AM `@COM_ABLE147`（`COMABLE_130_169_ハードコマンド.ERB:264-265`）：`TEQUIP:口枷 == 1 → 拒`
  if (mouth_gagged(cid)) return deny('对方嘴里还戴着口枷');
  // 【2026-10-23 操作者口径】`@COM_ORDER_COM147`（阈值 50）的实行值判定**不再挂在菜单上**：
  //   门里只显示「还不够」会看不出差多少，且灰掉就看不到算式 ⇒ 挪到**执行前**
  //   （`exec-value-extra.js` 的 `151: 147`），点下去会打出完整加项再取消本回合。
  return 1;
}

/** com151 的通用口上（`TRAIN_MESSAGE_B` 层） */
async function message_b151() {
  const t = target_name();
  const p = player_name();
  const step = condom_semen_step();
  era.print(
    `${p}将积存了精液的避孕套抵到${t}唇边、命令她将其中的白浊全部吞下……`,
  );
  if (step >= 2) {
    era.print(`套内的量相当可观、${t}被迫花了很久才全部喝完。`);
  }
}

com_family.register(151, com151);
com_able_family.register(151, able151);
train_message_b_family.register(151, message_b151);

// ============================================================
// COM155–157：A系逆性交（AM COMF125 / 126 / 127）
// ============================================================
//
// **来源**：AM `COMF125_Ａ正常位奉仕` / `COMF126_Ａ後背位奉仕` /
// `COMF127_Ａ騎乗位で犯す`。三条都是**对象贯入魔王**的 A 系体位。
//
// **世界观审查**：初审判「不符合」（理由：魔王被贯入 + 对象持有主动权/请求权），
// 但**判据已按操作者澄清修正** —— 魔王开局可选性别、M 侧是合法玩法，
// 「谁被贯入」「谁有主动权」不再是排除条件，唯一排除项只剩「世界观不符」
// （恋爱/日常/对等撒娇）。故这三条**解禁照搬**。
// ⚠ 2026-10-18 补（AM 对照核对）：AM `COMF125:41` / `COMF126:39` 的
//   `欲情追加 = CALCF("実行値による欲情追加") + 1000` 里那一段**实行值乘区**
//   原先整块缺失（旧注把它判成「依赖 TCVAR 三变量、本作没有 ⇒ 未实现」），
//   现按本作的实行值求值器落成 `exec_value_desire`（AM 号 125/126 的门都在册）。
//   157（AM 127）**没有**这一项（`COMF127:21-39` 无 `欲情追加` 行）⇒ 157 不补。
//
// **号段**：AM 的 125/126/127 与魔王同号（フェラ自慰 / 手コキフェラ /
// バキュームフェラ）撞号 → 落空闲号 155 / 156 / 157。
//
// **数值（逐条转写）**：
//   155/156（`COMF125:34-54` / `COMF126:32-52`，两文件源值完全一致）：
//     体力 200 ← SOURCE.ERB:446-449 `CASE 120,121,125,126`
//     性行動 350 / 達成感 900 / 欲情追加 = CALCF + 1000 / 屈従 200 / 逸脱 2200
//     对象有阴茎时：`Ｃ快楽 = CALCF("Ｃ刺激", 4)` + 500
//   157（`COMF127:21-39`）：
//     体力 100 ← SOURCE.ERB:451-452 `CASE 122,127`
//     情愛 1200 / 性行動 2000 / 充足 800 / 屈従 500 / 逸脱 800
//     对象有阴茎时：`Ｃ快楽 = CALCF("Ｃ刺激", 3)` + 500
//
// `Ｃ快楽` 走 `SOURCE:0`（对象侧）—— 这三条里对象是贯入方，
// 得利的是对象的阴茎快感，魔王侧即 `SOURCE:0 阴核快感`（男人则为阴茎）。

/** 155 / 156 共用的源（AM 两文件逐值相同） */
function source_a_reverse_service(cid, hp, desire = 1000) {
  add_lose(cid, 0, hp);
  add_lose(cid, 1, hp); // AM 无气力轴，按魔王惯例（此类重口条取 1:1）
  set_src(cid, 4, 350); // 性行動
  set_src(cid, 5, 900); // 達成感
  // ⚠ 2026-10-18 补（AM 对照核对）：AM `COMF125:41` / `COMF126:39` 是
  //   `欲情追加 = CALCF("実行値による欲情追加") + 1000` —— 原先只落了 `1000` 底，
  //   CALCF 那一段（**实行值乘区**）整块缺失 ⇒ 由调用方算好传进来（`exec_value_desire`）。
  set_src(cid, 11, desire); // 欲情追加（CALCF + 1000）
  // 屈従 200 + 逸脱 2200（逸脱并入屈従）
  set_src(cid, 13, 200 + 2200);
  // AM `:46-52`：对象有阴茎时补对象的阴茎快感
  // ⚠ 2026-10-18 补（AM 对照核对）：`tal(cid,122)` → `has_penis(cid)`（AM `PENIS`）
  add_src(cid, 0, calc_stimulus('C', abl(cid, A_C), 4, 0, cid) + 500);
  add_src(era_flag.player, 2, calc_stimulus('A', abl(era_flag.player, A_A), 2, 0, era_flag.player) + 400);
}

/** COM155：Ａ正常位奉仕 */
async function com155() {
  const cid = era_flag.target;
  era.print('正常位肛交侍奉');
  await train_message_b();
  // AM `COMF125:41`：`欲情追加 = CALCF("実行値による欲情追加") + 1000`
  // ⚠ 2026-10-18 补：`tequip:158 推倒` ⇒ 嗜虐旗（`SETFLAG_EVENT.ERB:1554-1556`），否则奉仕旗。
  const desire = 1000 + (await exec_value_desire(cid, 125, !!era.get(`tequip:${cid}:158`)));
  source_a_reverse_service(cid, 200, desire);
  exp_reverse_a(cid); // ⚠ 2026-10-18 补：AM 125 在 `逆Ａ性交指令 125-129` 段（`:316-318`）
  return 1;
}

/** COM156：Ａ後背位奉仕 */
async function com156() {
  const cid = era_flag.target;
  era.print('A后背位奉仕');
  await train_message_b();
  // AM `COMF126:39`：同 125（`CALCF("実行値による欲情追加") + 1000`）
  const desire = 1000 + (await exec_value_desire(cid, 126, !!era.get(`tequip:${cid}:158`)));
  source_a_reverse_service(cid, 200, desire);
  exp_reverse_a(cid); // ⚠ 2026-10-18 补：AM 126 同段（`:316-318`）
  return 1;
}

/** COM157：Ａ騎乗位で犯す（`COMF127:21-39`） */
async function com157() {
  const cid = era_flag.target;
  era.print('骑乘位肛交侵犯');
  // 【2026-10-22 操作者口径】补**实行值 40** 的门（与 com25 逆肛门强奸同一个判定、
  //   同一个 A 侧口径：`false` = 不套用「对象是处女」的 -15）。延迟 require 避免初始化环。
  const { check_reverse_sex } = require('#/system/train/com-sex');
  if (!(await check_reverse_sex(false))) return 0;
  await train_message_b();
  add_lose(cid, 0, 100); // AM SOURCE.ERB:451-452 CASE 122,127
  add_lose(cid, 1, 100);
  // 【2026-10-22 订正（操作者口径）】数值回到 AM 原值，不再折半 ——
  //   与「逆强奸 / 逆肛门强奸」（com24/25）同一族：这类「对象贯入魔王」的指令
  //   本来就该给足，门槛靠**实行值 40**（见函数头的 check_reverse_sex），不是靠砍数值。
  set_src(cid, 3, 1200); // 情愛（AM 1200）
  set_src(cid, 4, 2000); // 性行動（AM 2000）
  set_src(cid, 5, 800); // 充足 → 魔王 达成感（AM 800）
  set_src(cid, 13, 500 + 800); // 屈従 500 + 逸脱 800（AM）
  // ⚠ 2026-10-18 补（AM 对照核对）：`tal(cid,122)` → `has_penis(cid)`（AM `PENIS`）
  add_src(cid, 0, calc_stimulus('C', abl(cid, A_C), 3, 0, cid) + 500);
  add_src(era_flag.player, 1, calc_stimulus('V', abl(era_flag.player, A_V), 2, 0, era_flag.player) + 400);
  exp_reverse_a(cid); // ⚠ 2026-10-18 补：AM 127 同段（`:316-318`）
  return 1;
}

/**
 * 155–157 的共用可用性。
 *
 * ⚠ **2026-10-16 订正（⑦ C3-04）**：原注释写「AM 的三条 `@COM_ABLE125/126/127` 都只有
 * `COMABLE_DEF` 的通用门，**无额外条件**」—— **与原文不符** ✗。
 * `COMABLE_120_129_逆セックス.ERB` 里三条各有专属门（125/127 推倒一律拒；
 * 126 推倒时改走施虐属性支），逐条抄在下面 `able_a_reverse` 的注释里。
 *
 * 移植侧补上与既有 A 系一致的互斥门（使役/兽奸/放置），并**要求对象有阴茎**
 * （`PENIS(TARGET)` —— 这三条是对象贯入魔王，没有阴茎根本演不出来）。
 */
/**
 * COM155/156/157（Ａ系逆性交，对象贯入魔王）的共用可用性。
 *
 * ⚠ 早先**无参**、三条共用；现在要按号接 AM 的实行值门，故改成带 `id`。
 * AM 来源：155→`COMF125`、156→`COMF126`、157→`COMF127`。
 * **只有 125/126 带 `@COM_ORDER_COM###`**（阈值各 60），127 没有 —— 见
 * `com-order-com.js` 头注。
 */
async function able_a_reverse(id) {
  const cid = era_flag.target;
  if (get('flag:25') & 1) return deny('现在是爱抚系模式');
  if (era.get(`tequip:${cid}:55`)) return deny('对方正被放置不管');
  if (era.get(`tequip:${cid}:89`)) return deny('对方正被野兽侵犯着');
  if (era.get(`tequip:${cid}:88`)) return deny('对方正被使役操控');
  // AM `@COM_ABLE125/126/127`（`COMABLE_120_129_逆セックス.ERB:93-103 / 113-123 / 142-151`）：
  //   有阴茎 → 走「股间露出」那支；**无阴茎 → `COND("假阳具") == 0` 才拒**
  //   （女×女 + 穿戴式假阴茎在 AM 是**可玩**的）。
  //   ⚠ 本作原先只写 `tal(121)||tal(122)` ⇒ 玛奥这类女性对象即使买了假阳具也永远点不动，
  //     与同族的 V 系逆性交（`able_v_reverse`，`:1127` 已有 `has_pband()` 支）不一致。
  if (!tal(cid, 121) && !tal(cid, 122) && !has_pband()) {
    return deny('对方没有阴茎、也没戴假阳具');
  }
  // ============================================================
  // 【⑦ C3-04 / C3-05 / C3-06】AM 的**推倒专属门**（`COMABLE_120_129_逆セックス.ERB`）
  // ------------------------------------------------------------
  // ⚠ 上面那段旧注释写着「AM 的三条 `@COM_ABLE125/126/127` 都只有 `COMABLE_DEF` 的通用门，
  //   无额外条件」—— **与原文不符** ✗（`C3-04` 的审计原话）。逐条核过的原文：
  //
  //   `@COM_ABLE125`（→本作 **155**）：`:91  SIF TEQUIP:推倒 → RETURN 0`     （推倒一律拒）
  //   `@COM_ABLE127`（→本作 **157**）：`:140 SIF TEQUIP:推倒 → RETURN 0`     （推倒一律拒）
  //   `@COM_ABLE126`（→本作 **156**）：**不走「一律拒」**，而是
  //       `:125 IF TEQUIP:推倒`
  //       `:127     SIF ABL:PLAYER:施虐属性 == 0 → RETURN 0`      （推倒时要靠施虐属性）
  //       `:129     SIF TALENT:PLAYER:Ａ処女 && ABL:施虐属性 < 3 → RETURN 0`
  //       `:131 ENDIF`
  //
  //   号对照：`TEQUIP:推倒` → 本作 **`tequip:158`**（`com-pushdown.js:15-16` 明写
  //   「被推倒状态是 `tequip:158`；对应 AM 的 `TEQUIP:推倒`」）；
  //   `ABL:施虐属性` → 本作 **`abl(player, 20)`**（抖S气质，两位互斥：20 抖S / 21 抖M）。
  //   `TALENT:PLAYER:Ａ処女` → ⛔ **本作没有「PLAYER 处女」这条位**。
  //     本会话在尿道那边用的等价判据是 `exp == 0`（见 `com-urethra.js` 的 T_VIRGIN 注释）
  //     ⇒ 这里同样取 **`exp(player, 1) === 0`（调教者的肛门经验为 0 = Ａ 处）** 作等价物，
  //     并在下方注明这是**移植侧标定**（不是 AM 原文的量）。
  // ============================================================
  if (era.get(`tequip:${cid}:158`)) {
    // TEQUIP:推倒
    if (id === 155 || id === 157) return deny('被推倒时不能用这一条'); // AM :91 / :140
    if (id === 156) {
      // AM :125-131
      if (abl(era_flag.player, 20) === 0) return deny('调教者没有施虐倾向'); // ABL:PLAYER:施虐属性 == 0
      const a_virgin = (era.get(`exp:${era_flag.player}:1`) || 0) === 0; // ⚠ 移植侧标定
      if (a_virgin && abl(era_flag.player, 20) < 3) return deny('调教者还是处子、施虐不足');
    }
  }
  // 【2026-10-23 操作者口径】AM `@COM_ORDER_COM125/126`（各 60）的实行值判定挪到**执行前**
  //   （`exec-value-extra.js` 的 `155: 125` / `156: 126`）：菜单不再灰，点下去打算式。
  return 1;
}

async function message_b155() {
  const t = target_name();
  const p = player_name();
  era.print(`${t}按照${p}的命令、将${p}按倒后以正常位贯入、主动地挺动着腰。`);
}

async function message_b156() {
  const t = target_name();
  const p = player_name();
  era.print(`${p}四肢着地趴下、${t}从背后贯入、抓住${p}的腰用力施为着。`);
}

async function message_b157() {
  const t = target_name();
  const p = player_name();
  era.print(`${p}仰面躺下、${t}跨坐上来将${p}贯入、自己摆动着腰肢索取着。`);
}

com_family.register(155, com155);
com_family.register(156, com156);
com_family.register(157, com157);
com_able_family.register(155, () => able_a_reverse(155));
com_able_family.register(156, () => able_a_reverse(156));
com_able_family.register(157, () => able_a_reverse(157));
train_message_b_family.register(155, message_b155);
train_message_b_family.register(156, message_b156);
train_message_b_family.register(157, message_b157);

// ============================================================================
// 【C2，操作者 2026-10-16 拍板】**V 系逆性交三条**（AM `120/121/122` → 本作 `160/161/162`）
// ----------------------------------------------------------------------------
// 与上面的 A 系三连（AM 125/126/127 → 155/156/157）是**对称的一族**：
// 同样是「**对象贯入调教者**」，只是孔换成 **Ｖ**。
//
// **号段**：AM 的 120/121/122 在本作**已被自研高级 COM 占号** ✗（§35 的 `C3-01` 已记），
//   故落空闲号 **160 / 161 / 162**（实测 160-185 全空 ✓，`TrainCommand.yml` 已登记）。
//
// **可用性**（AM `COMABLE_120_129_逆セックス.ERB`）：
//   `:4-30`（120 正常位奉仕）：`COMABLE_DEF` → `TALENT:PLAYER:男性 → 拒`
//       → `PENIS(TARGET)`：`!CHECK_CLO("Ｖ露出可") → 拒` ／ 无阴茎：`COND("假阳具") == 0 → 拒`
//       → `IF TEQUIP:推倒 { SIF ABL:PLAYER:施虐属性 == 0 → 拒 ; SIF TALENT:PLAYER:処女 && 施虐 < 3 → 拒 }`
//       → `CALL COM_ORDER_COM120, 1`
//   `:32-54`（121 後背位奉仕）：`SIF TEQUIP:推倒 → RETURN 0`（**一律拒**）→ 其余同上 → `COM_ORDER_COM121`
//   `:57-79`（122 騎乗位侵犯）：`SIF TEQUIP:推倒 → RETURN 0`（**一律拒**）→ 其余同上 → `RETURN 1`（**无实行值门**）
//   ⇒ 与 A 系三连**同形**：`120 走施虐支` / `121`、`122 一律拒` ✓
//     （A 系那边是 `156 施虐支` / `155`、`157 一律拒` ✓ —— 逻辑可完全复用 ✓）。
//   ⚠ AM 还多一道 `TALENT:PLAYER:男性 → 拒`（V 系特有：调教者是男人就没有 V ✓）——
//     本作写法 `tal(player, 122)` ✓（122 = 男人 ✓）。
//
// **源值**（`COMF120:33-42` / `COMF121:32-41` / `COMF122:21-30`，逐值转写）：
//   | 指令 | 情愛 `src:3` | 性行動 `src:4` | 達成感/充足 `src:5` | 屈従+逸脱 `src:13` | Ｃ快楽 |
//   |---|---|---|---|---|---|
//   | **160**（AM 120）| **1800** | 1400 | 800 | — | `CALCF("Ｃ刺激", 3)` |
//   | **161**（AM 121）| **1000** | 2000 | 1200 | — | `CALCF("Ｃ刺激", 3)` |
//   | **162**（AM 122）| **1200** | 2000 | **800（充足）** | **500 + 800（屈従+逸脱）** | `CALCF("Ｃ刺激", 3)` 再 **+500** |
//   ⚠ 注意 **162 的源值与 AM 127（= 本作 157）逐值相同** ✓（`COMF122` 与 `COMF127`
//     是同一套值）—— 交接文档 §35 已记过这一点。
//   **体力**：`SOURCE.ERB:446-449` 的 `CASE 120,121,125,126` → **200**；
//     `:451-452` 的 `CASE 122,127` → **100** ⇒ **160/161 取 200、162 取 100** ✓
//     （与 A 系三连同一条表 ✓）。气力按本作惯例 1:1（AM 无气力轴 ✓）。
//   `Ｃ快楽` 走 `SOURCE:0`（对象侧，得利的是对象的阴茎快感 ✓ 与 A 系同注 ✓）。
//
// **口上**：AM 的 `@TRAIN_MESSAGE_COM120/121/122`（`:56` / `:55` / `:44`）是**长分支**，
//   依赖 `INSERT("Ｖ騎乗位", PLAYER)`、`COND("前Ｔ調教者")`、`TEQUIP:Ｗ推倒` 等
//   **本作都没有的状态** ✗ ⇒ 照 A 系三连的既有做法写**忠实的短口上**（取 AM 主干语义 ✓）。
//
// **未落（记档）**：
//   ① AM `CALL COM_ORDER_COM120/121, 1` 的**实行值门** —— 【2026-10-18 已落】
//      `COM_ORDER_GATES` 里 120/121 两个键都在（`com-order-com.js:407-437`，阈值 45），
//      `able_v_reverse` 也已按 AM 号查表（本文件 `:1180` 起）。旧注「还没有这两个键」已过时。
//   ② AM 的 `!CHECK_CLO("Ｖ露出可")` / `COND("假阳具")` 那一对 —— **A 系三连也缺** ✗
//      （同一处缺口，将来一起补；本作尚无 `CHECK_CLO` 概念）。
//   ③ AM `COMF120:42` / `COMF121:41` 的 `情愛 += CALCF("実行値による欲情追加")` ——
//      【2026-10-18 已落】`exec_value_desire(cid, 120/121, 推倒?)`（实行值乘区）。
//      只余「两旗残留」这一层未复现（AM 的 TCVAR 只在 `SYSTEM.ERB:811` 清，跨指令会残留）。
// ============================================================================

/** 160 / 161 共用的源（AM `COMF120`/`COMF121` 的源值形状相同，只有三个数不同） */
function source_v_reverse_service(cid, hp, love, sexact, fulfil, love_extra = 0) {
  add_lose(cid, 0, hp);
  add_lose(cid, 1, hp); // 气力按本作惯例 1:1（AM 无气力轴）
  // ⚠ 2026-10-18 补（AM 对照核对）：AM `COMF120:42` / `COMF121:41` 在 `情愛 = 1800 / 1000`
  //   之后还有一行 `SOURCE:0:情愛 += CALCF("実行値による欲情追加")` —— 原先整段缺失
  //   （与 155/156 的欲情追加那一段**同一机制**，见 `exec_value_desire`）。
  set_src(cid, 3, love + love_extra); // 情愛（= 基数 + CALCF 项）
  set_src(cid, 4, sexact); // 性行動
  set_src(cid, 5, fulfil); // 達成感（AM の 達成感）
  // AM `:47-48`：对象有阴茎时补对象的阴茎快感（`CALCF("Ｃ刺激", 3)`）
  // ⚠ 2026-10-18 补（AM 对照核对），两处：
  //   ① `tal(cid,122)` → `has_penis(cid)`（AM `PENIS(TARGET)`，`:46`）：原写法漏扶她；
  //   ② **`+ 500` 原先是漏的** —— AM `COMF120:50` / `COMF121:49` 明写
  //      `SOURCE:0:Ｃ快楽 += 500`，同族的 162（`:804`）已落 ✓ ⇒ 三条内部不一致，本片补齐。
  add_src(cid, 0, calc_stimulus('C', abl(cid, A_C), 3, 0, cid) + 500);
  add_src(era_flag.player, 1, calc_stimulus('V', abl(era_flag.player, A_V), 2, 0, era_flag.player) + 400);
}

/** COM160：V 正常位奉仕（AM `COMF120`）*/
async function com160() {
  const cid = era_flag.target;
  era.print('正常位侍奉');
  await train_message_b();
  // AM `COMF120:42`：`情愛 += CALCF("実行値による欲情追加")`（实行值乘区）
  const extra = await exec_value_desire(cid, 120, !!era.get(`tequip:${cid}:158`));
  source_v_reverse_service(cid, 200, 1800, 1400, 800, extra);
  // `SETFLAG_EXP.ERB:275` 外层号段（`TRAIN_逆Ｖセックスコマンド 120 TO 124`）的
  //   `EXP:Ｖ性交経験 += 1` —— AM 120 落在此段 ✓【审计修正 2026-10-17】
  //   ⚠ 2026-10-18 补（AM 对照核对）：该段是**两条**（`:276` 的 `EXP:Ｖ経験 += 1`
  //   ＋ `:277` 的 `EXP:Ｖ性交経験 += 1`），原先只落了下半 ⇒ 换成 `exp_reverse_v`。
  exp_reverse_v(cid);
  return 1;
}

/** COM161：V 後背位奉仕（AM `COMF121`）*/
async function com161() {
  const cid = era_flag.target;
  era.print('V后背位侍奉');
  await train_message_b();
  // AM `COMF121:41`：`情愛 += CALCF("実行値による欲情追加")`（同上）
  const extra = await exec_value_desire(cid, 121, !!era.get(`tequip:${cid}:158`));
  source_v_reverse_service(cid, 200, 1000, 2000, 1200, extra);
  // 同上：AM 121 在 `TRAIN_逆Ｖセックスコマンド 120 TO 124` 段内【审计修正 2026-10-17】
  //   ⚠ 2026-10-18 补：该段是两条（`:276-277`）⇒ 换 `exp_reverse_v`
  exp_reverse_v(cid);
  return 1;
}

/** COM162：V 騎乗位侵犯（AM `COMF122`，源值与 AM 127 逐值相同）*/
async function com162() {
  const cid = era_flag.target;
  era.print('V骑乘位侵犯');
  // 【2026-10-22 操作者口径】补**实行值 40** 的门（与 com24 逆强奸同一个判定，
  //   V 侧带「对象是处女 -15」的惩罚：`true`）。延迟 require 避免初始化环。
  const { check_reverse_sex } = require('#/system/train/com-sex');
  if (!(await check_reverse_sex(true))) return 0;
  await train_message_b();
  add_lose(cid, 0, 100); // 体力 100 ← `SOURCE.ERB:451-452` 的 `CASE 122,127`
  add_lose(cid, 1, 100);
  // 【2026-10-22 订正（操作者口径）】数值回到 AM 原值（不再折 1/3）：
  //   这条与「逆强奸 / 逆肛门强奸」同一族（对象贯入魔王），给足是由设计定的，
  //   门槛改由**实行值 40** 守（`check_reverse_sex`，与 com24 同一条判定）。
  set_src(cid, 3, 1200); // 情愛（AM 1200）
  set_src(cid, 4, 2000); // 性行動（AM 2000）
  set_src(cid, 5, 800); // 充足 → 本作 達成感（AM 800）
  set_src(cid, 13, 500 + 800); // 屈従 500 + 逸脱 800（AM）
  // ⚠ 2026-10-18 补（AM 对照核对）：`tal(cid,122)` → `has_penis(cid)`（AM `PENIS`）
  add_src(cid, 0, calc_stimulus('C', abl(cid, A_C), 3, 0, cid) + 500);
  add_src(era_flag.player, 1, calc_stimulus('V', abl(era_flag.player, A_V), 2, 0, era_flag.player) + 400);
  // 同上：AM 122 在 `TRAIN_逆Ｖセックスコマンド 120 TO 124` 段内【审计修正 2026-10-17】
  //   ⚠ 2026-10-18 补：该段是两条（`:276-277`）⇒ 换 `exp_reverse_v`
  exp_reverse_v(cid);
  return 1;
}

/** COM160 的通用口上（译自 AM `@TRAIN_MESSAGE_COM120` 的主干语义）*/
async function message_b160() {
  const t = target_name();
  const p = player_name();
  era.print(`${t}按照${p}的请求、将${p}按倒后以正常位贯入、激烈地摆动着腰。`);
}

/** COM161 的通用口上（译自 AM `@TRAIN_MESSAGE_COM121` 的主干语义） */
async function message_b161() {
  const t = target_name();
  const p = player_name();
  era.print(`${p}四肢着地趴下、${t}从背后贯入、抓住${p}的腰肢用力施为着。`);
}

/** COM162 的通用口上（译自 AM `@TRAIN_MESSAGE_COM122` 的 `ELSE` 支语义） */
async function message_b162() {
  const t = target_name();
  const p = player_name();
  era.print(`${p}请求${t}仰面躺下、随后跨坐在身上、用膣道紧紧缠住体内的${has_penis(era_flag.target) ? '阴茎' : '假阳具'}索取着。`);
}

/**
 * 160–162 的共用可用性（AM `COMABLE_120_129_逆セックス.ERB:4-79` 三条）。
 *
 * 与 A 系的 `able_a_reverse` **同形**，差别只有两处：
 *   ① V 系多一道 `TALENT:PLAYER:男性 → 拒`（AM `:9`/`:39`/`:64`）✓
 *   ② 推倒分支的归属不同：**160 走施虐支**（AM `:22-28`）／**161、162 一律拒**（AM `:36`/`:61`）
 *
 * @param {number} id 本作指令号（160 / 161 / 162）
 * @returns {Promise<number>} 1 / 0
 */
async function able_v_reverse(id) {
  const cid = era_flag.target;
  const player = era_flag.player;
  if (get('flag:25') & 1) return deny('现在是爱抚系模式'); // 爱抚系滤镜
  // AM `:9` 等：`SIF TALENT:PLAYER:男性 → RETURN 0`（V 系特有：调教者是男人就没有 V）
  if (tal(player, 122)) return deny('这一条需要调教者有阴道');
  if (era.get(`tequip:${cid}:55`)) return deny('对方正被放置不管'); // 放置PLAY
  if (era.get(`tequip:${cid}:89`)) return deny('对方正被野兽侵犯着'); // 兽奸PLAY
  if (era.get(`tequip:${cid}:88`)) return deny('对方正被使役操控'); // 使役PLAY
  // AM `:12-21` 的**两支**（原先只落前半 ✗）：
  if (tal(cid, 121) || tal(cid, 122)) {
    // 有阴茎（男人 / 扶她）：AM `:12-15` 还需 `SIF !CHECK_CLO("Ｖ露出可") → RETURN 0`
    //   ⚠ 本作**没有 `CHECK_CLO` 服装门体系** ✗ ⇒ 这一支仍**记档缺件**（§56 记档②）。
  } else {
    // 无阴茎：AM `:16-20` `SIF COND("ペニバン") == 0 → RETURN 0`
    //   【审计修正 2026-10-17】原先写成「一律拒」，把「持有假阳具即可」这一支丢了
    //   （女×女 + 束具在 AM 是**可玩**的）。口径与门 80 的 `has_pband` 一致。
    if (!has_pband()) return deny('对方没有阴茎、也没戴假阳具');
  }
  // 推倒分支（照 AM 的归属）
  if (era.get(`tequip:${cid}:158`)) {
    // TEQUIP:推倒
    if (id === 161 || id === 162) return deny('被推倒时不能用这一条'); // AM `:36` / `:61` 一律拒
    if (id === 160) {
      // AM `:22-28`（与 AM 126 = 本作 156 同形）
      if (abl(player, 20) === 0) return deny('调教者没有施虐倾向'); // ABL:PLAYER:施虐属性 == 0
      const player_virgin = (era.get(`exp:${player}:0`) || 0) === 0; // ⚠ 本作无「PLAYER 処女」位，取私处经验 0 作等价物（与 able_a_reverse 同一标定）
      if (player_virgin && abl(player, 20) < 3) return deny('调教者还是处子、施虐不足');
    }
  }
  // 【清账 2026-10-17 / 修复 2026-10-18】AM `CALL COM_ORDER_COM120/121, 1` 的**实行值门**
  //   （`COMABLE_120_129_逆セックス.ERB:29-30`（@COM_ABLE120，含 `IF TEQUIP:推倒` 支）
  //    与 `:53-54`（@COM_ABLE121，`SIF TEQUIP:推倒 → RETURN 0`）；阈值 45，两条逐值相同）。
  //
  //   ⚠ **原实现是静默失效的**：写的是 `com_order_com_ok(id, cid)`，而 `id` 是**本作号
  //   160/161/162**；`COM_ORDER_GATES` 是**按 AM 号索引**的表（`com-order-com.js:1-30`
  //   写明，键 `88/104/125/126/120/121` 的注释都是「AM `COMF125_…`」）⇒ 查不到
  //   ⇒ `com-order-com.js:499` 的 `if (!spec) return true;` 直接放行 ⇒ **这道 45 阈值门
  //   对 160-162 从来没生效过**（操作者 2026-10-18 拍板「12 选 A：修」）。
  //
  //   正解与同文件 `able_a_reverse`（`:677`）的写法一致：**先把本作号映射成 AM 号再查表**。
  //   映射依据：160 承担 `TEQUIP:推倒` 支（`AM :22-28`）⇒ AM 120；161 推倒即拒
  //   （`AM :36`）⇒ AM 121。
  //
  // ⚠ 2026-10-18 补（拍板乙B）：**162 原先错映射到 AM 121** ✗ —— 回 AM 源码逐行核过：
  //   `COMABLE_120_129_逆セックス.ERB:29`（`@COM_ABLE120`）`CALL COM_ORDER_COM120, 1` ⇐ 有门
  //   `:53`（`@COM_ABLE121`）`CALL COM_ORDER_COM121, 1` ⇐ 有门
  //   `:57-79`（`@COM_ABLE122`）**没有** `CALL COM_ORDER_COM122` —— `:77-78` 那条尺寸门是
  //     **注释掉的**（`;SIF ABL:PLAYER:Ｖ拡張 < SIZE("阴茎")…` / `;	RETURN 0`），
  //     该 able 以 `:79 RETURN 1` 收尾；且 **AM `ERB/` 全树 grep `COM_ORDER_COM122` 零命中**
  //     （`@COM_ORDER_COM12x` 只有两个标签：`COMF120_正常位奉仕.ERB:302` / `COMF121_後背位奉仕.ERB:95`）
  //   ⇒ **AM 122（= 本作 162）根本没有实行值门** ⇒ 映射到 121 是凭空多出一整道 45 阈值门，
  //     玩家在实行值不足时点不动一条 AM 本来允许的指令 ⇒ **162 不列入表**（与同族
  //     `able_a_reverse` 把没有 `@COM_ORDER` 的 157 排除在外**同形**）。
  // 【2026-10-23 操作者口径】AM 120/121（各 45）的实行值判定挪到**执行前**
  //   （`exec-value-extra.js` 的 `160: 120` / `161: 121`）。AM 122（= 162）本来无门，仍不列。
  return 1;
}

async function message_a_bath_extra(id) {
  const cid = era_flag.target;
  if (passout_state.get(cid) > 1) return;
  if (id === 149) {
    if (abl(cid, 21) >= 2 || get(`delta:${cid}:5`) >= 500) {
      era.print(`${target_name()}浑身湿透地颤抖着，脸上却染上一层诡异的潮红……`);
    }
    return;
  }
  if (id === 151) {
    if (abl(cid, 32) >= 2) {
      era.print(`${target_name()}舔了舔嘴角残留的腥腻，眼神微微迷离起来……`);
    }
    return;
  }
  if (get('tflag:2') === 0 && (get(`delta:${cid}:5`) >= 500 || abl(cid, 16) >= 3)) {
    era.print(`${target_name()}顺着抽插的余韵轻轻喘息着，身体仍紧贴着${player_name()}…`);
  }
}

com_family.register(160, com160);
com_family.register(161, com161);
com_family.register(162, com162);
com_able_family.register(160, () => able_v_reverse(160));
com_able_family.register(161, () => able_v_reverse(161));
com_able_family.register(162, () => able_v_reverse(162));
train_message_b_family.register(160, message_b160);
train_message_b_family.register(161, message_b161);
train_message_b_family.register(162, message_b162);
for (const id of [149, 151, 155, 156, 157, 160, 161, 162]) {
  train_message_a_family.register(id, () => message_a_bath_extra(id));
}

module.exports = {
  bath_check,
  bath_variant,
  // 0.8.6 浴尿六变体：动态名（train-name.js / page-usercom.js 解构）与染色（source149 内部用）
  bath_variant_name,
  peek_bath_flush_summary,
  consume_bath_flush_summary,
  get_active_bath_variant,
  apply_bath_stain,
  calc_stimulus,
  com149,
  able149,
  message_b149,
  source149,
  // ⚠ 2026-10-18 补：AM `COMF138:116` 的 `CALL SOURCE_COM136, 50`（温泉浣腸叠半份灌肠源）
  enema_half_source,
  com151,
  able151,
  condom_semen_step,
  message_b151,
  source151,
  able_a_reverse,
  // ⚠ 2026-10-18 补：AM `CALCF("実行値による欲情追加")` 的移植（实行值乘区）
  exec_value_desire,
  com155,
  com156,
  com157,
  message_b155,
  message_b156,
  message_b157,
  source_a_reverse_service,
};
