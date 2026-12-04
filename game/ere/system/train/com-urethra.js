/**
 * @file 调教指令「尿道系」族：com139–148 真身 + able + TRAIN_MESSAGE_B 分支
 *      + 共用的尿道源计算。
 *
 * == 来源 ==
 *
 * 全部移植自 eraAkumaMaid(AM)。括号内是该条的世界观审查判定：
 *
 *   139 尿道指插入   ← COMF15   （符合）
 *   140 尿道插入     ← COMF83   （需改造：主句被 AM 的前置吞掉，此处补回）
 *   141 尿道后背位   ← COMF84   （需改造：删「主动扭腰诱惑/邀请」自发档）
 *   142 尿道屈曲位   ← COMF85   （符合）
 *   143 尿道对面座位 ← COMF86   （符合）
 *   144 尿道背面座位 ← COMF87   （符合）
 *   145 尿道骑乘位   ← COMF88   （需改造：自发索取改写成被命骑上）
 *   146 尿道导管     ← COMF149  （符合）
 *   147 尿道探针     ← COMF151  （符合）
 *   148 尿道振动棒   ← COMF152  （符合）
 *
 * == 为什么占 139–148 ==
 *
 * **魔王原版完全没有尿道系**（既无能力轴也无指令）。AM 的号与魔王撞号
 * （AM `15` ↔ 魔王 `15 乳头夹`、AM `83–88` ↔ 魔王 `83 两穴拳交 / 85 放尿 /
 * 87 穿环`…），故整族落魔王侧的空闲块 `139–148`。
 *
 * == 新建的能力轴（本次一并落 yml）==
 *
 *   ABL   `5 尿道感觉` · `18 尿道扩张` · `19 尿道扩张进度` · `24 尿道技术` ·
 *         `25 尿道名器度`
 *   EXP   `59 尿道扩张经验` · `67 尿道经验` · `68 尿道性交经验`
 *   SOURCE `9 尿道快楽`
 *   TALENT `330 尿道处女` … `339 尿道弱点`（10 项，接在 `329` 后）
 *   ITEM  `32 尿道导管` · `43 尿道探针` · `36 尿道振动棒`
 *
 * == 数值来源：**逐条转写 AM，不是自定** ==
 *
 * 本模块的数值全部抄自 AM 的两处：
 *
 *   1. `COMF60_インサート総合.ERB` 的 `@SOURCE_INSERTION`（`:886-948` 尿道四个
 *      CASE 块 + `:1182-1185` 的抵抗式 + `:1263-1278` 的素质/抵抗尾巴）；
 *   2. `COMF149_尿道カテーテル.ERB` 的 `@SOURCE_COM149`（`:46-140`）。
 *
 * AM 的尺寸表（`FUNCTION_COM.ERB:3997-4018` 的 `SIZE`）：
 *
 *   塑料吸管 1 / **指 2** / 短小 3 / **並根（普通阴茎）4** / 较大 5 / 巨根 6 /
 *   超巨根 7 / 規格外 8 / 腕粗 9 / 馬根 10
 *   `SIZE("阴茎") = TALENT:阴茎`（0-10，女性视为 4）→ 本项目对应 `TALENT:318 阴茎的状态`
 *   `SIZE("尿道探针") / SIZE("尿道振動棒") = TEQUIP:{号}` 的存值（1-10）
 *
 * **`ABL:尿道扩张` 与 SIZE 同尺度（1-10）**，抵抗是两者直接相减。
 *
 * == 变量映射（AM → 魔王）==
 *
 * | AM | 魔王 | 说明 |
 * |---|---|---|
 * | `SOURCE:0:屈従` | `SOURCE:13 屈从` | 同名 |
 * | `SOURCE:0:逸脱` | **并入 `SOURCE:13`** | 魔王 `Source.yml` **无「逸脱」槽**，语义同属堕落轴，合并计入屈从 |
 * | `SOURCE:0:疼痛` | `SOURCE:6 疼痛` | 同名 |
 * | `SOURCE:0:恐惧` | `SOURCE:14 逃离` | 魔王无「恐惧」槽，取语义最近者（两者都是「想逃离」的反应轴） |
 * | `SOURCE:0:露出` | `SOURCE:12 露出` | 同名 |
 * | `SOURCE:0:不潔` | `SOURCE:8 不洁` | 同名 |
 * | `SOURCE:0:尿道快楽` | `SOURCE:9 尿道快楽` | 本次新建 |
 * | `ABL:尿道感覚` | `ABL:5 尿道感觉` | 本次新建 |
 * | `ABL:尿道拡張` | `ABL:18 尿道扩张` | 本次新建 |
 * | `EXP:尿道経験` | `EXP:67 尿道经验` | 本次新建 |
 * | `TALENT:尿道性感 / 尿道狂` | `TALENT:332 / 334` | 本次新建 |
 * | `TEQUIP:筋弛緩剤` | **不移植** | 魔王无该装备位（`267 筋弛緩剤` 是 AM 的消费道具指令，未移植） |
 *
 * == 「角色反应」是五轴模型（AM 的设计，本模块照搬）==
 *
 *   1. `ABL:尿道感覚`（0-10）→ **尿道快楽**；**没有 `TALENT:尿道性感` 时快感 ÷10**
 *      （`CALCF("尿道刺激")` 的 `:4857-4858`），即「尿道玩法对未开发的身体几乎不给快感」；
 *   2. `EXP:尿道経験` 分档 → **疼痛递减**（导管条 `:117-129`：<5 全值 / <20 ×0.7 /
 *      <50 ×0.5 / <150 ×0.2 / <300 ×0.05 / 以上 ×0.0）；
 *   3. `TALENT:尿道性感` → 疼痛与恐惧 ×0.2（导管条是 ×0.5）；`尿道狂` → ×0.1、逸脱 ×0.05；
 *   4. `ABL:尿道扩张` vs 工具 SIZE → **抵抗**，抵抗再喂 `EXP_要求等级`
 *      （`:1278`：`GET_EXP_LV(EXP:尿道経験) − SIZE_使用中 − max(抵抗,0) + 1`）；
 *   5. `PALAM:欲情` / `ABL:受虐属性` / 场所 / `EXP:放尿経験` → 逸脱侧的调制。
 *
 * == 可比性说明（移植侧的必要取舍）==
 *
 *   - AM 的 `MULTIPLY(a,b)` 是百分比乘（`a*b/100`），本模块同义实现为 `pct()`。
 *   - AM 的 `SOURCE_EXABL(src, "腰靈活"/"指靈活", PLAYER)`（调教者**技巧乘区**）——
 *     本作没有「指靈活/舌靈活/腰靈活」三条轴 ⇒ 按项目既有**退化口径**
 *     （`_audit/history/audit/VERIFIED.md:784`、`docs/20-开发交接.md:6990`
 *     「移植侧无该轴 ⇒ 只取 `ABL:12 技巧` 一支」）落成 `abl:12 技巧 ×2` 的等价乘区
 *     （见 `source_exabl`，2026-10-18 补件）。`PREVPLAY("絶頂")` 那一支本作无该状态 ⇒ 未落。
 *   - `TEQUIP:筋弛緩剤` 的疼痛减免：**已落**（2026-10-16 D1/N2-004）—— 本作取
 *     `tequip:168`（= 本模块新落的筋弛緩剤指令号）当 AM 那个位掩码槽，bit1 → 疼痛 ×0.20。
 */

'use strict';

const era = require('#/era-electron');
// 【#801】可用性检查的否决理由通道（灰按钮点开显示「不能实行的理由」）
const { deny } = require('#/system/train/able-reason');
const era_flag = require('#/era-utils/era-flag');
const {
  com_able_family,
  com_family,
  equip_com_family,
} = require('#/system/train/com-family');
// com_order_com_ok 的 import 已随实行值门迁往 exec-value-extra.js 删除（2026-10-24 拍板 1A）
const { not_exposed } = require('#/system/train/play-limit');
const {
  train_message_a_family,
  train_message_b,
  train_message_b_family,
} = require('#/system/train/train-message');
const { confirm_condom } = require('#/system/train/com-condom');
const passout_state = require('#/system/train/passout-state');
const {
  set_urethra_unequip,
  is_urethra_unequip_turn,
  get_urethra_unequip,
  clear_urethra_unequip,
} = require('#/system/train/urethra-state');
const { chara_callname } = require('#/utils/callname-utils');
const { EXPLV } = require('#/era-utils/exp-level');
// 引擎级 PALAMLV / 等级判定（AM `PALAM_LV(ARG)` 与 `GET_PALAMLV` 读的就是它；见 palam_lv 注释）
const { PALAMLV, palam_level } = require('#/era-utils/palam-level');
const { chara } = require('#/facade/chara');

/**
 * 【2026-10-19 拍板 1A】`com-caress` 的 `source7()` 注入位。
 *
 * 147（AM `COMF151:39-42` 的 `CALL SOURCE_COM13, 50`）要叠一份「7 号（自己扒开）」的账，
 * 而 7 号的源值计算在 `com-caress.js` 里。
 *
 * ⚠ **为什么用事件总线委托而不是直接静态引入 com-caress**：
 *   `_audit/probes/com-urethra-probe.cjs` 只对**白名单**里的 `#/` 模块做桩，
 *   直接 require 会让该探针整支崩在 `MODULE_NOT_FOUND`（2026-10-19 实测 gate 51/52）。
 *   注入式则：真机/整链加载时 `com-caress` 会调 `set_source7(source7)` 注册；
 *   单独跑 urethra 模块（探针）时注入器缺席 ⇒ 147 跳过这层半份账、其余照测，互不影响。
 */
let SOURCE7_CACHE;

/**
 * 取 `com-caress` 的 `source7()`（**延迟 + 容错**）。
 *
 * 真机（整链加载）里 `#/` 解析正常 ⇒ 第一次调用即取到并缓存。
 * 单模块探针环境里 `#/` 解析不可用 ⇒ 本层跳过，**不影响该探针的其它断言**
 * （`com-urethra-probe.cjs` 就是这么跑的：它只桩白名单模块）。
 *
 * @returns {Function|null}
 */
function source7_or_null() {
  if (SOURCE7_CACHE !== undefined) return SOURCE7_CACHE;
  try {
    const bus = require('#/system/event-bus-lite');
    SOURCE7_CACHE = bus.has_handler('train:source7')
      ? (...args) => bus.call_handler('train:source7', ...args)
      : null;
  } catch (_) {
    SOURCE7_CACHE = null;
  }
  return SOURCE7_CACHE;
}

/**
 * PALAM 轴号（以 `yml/Palam.yml` **全量**为准 —— 名在 `id:` 行**之前**）：
 * 0 阴核 / 1 私处 / 2 肛门 / 3 润滑 / 4 恭顺 / **5 欲情** / 6 屈服 / 7 习得 /
 * 8 耻情 / **9 苦痛** / 10 恐怖 / 11 反感 / 12 不快 / 13 抑郁 / 14 乳房 / 15 局部 / 16 尿道。
 * ⚠ 曾因 grep 的上下文配对错位把这一串整体记错一位（把 5 当成欲情是对的、
 *   但把 9 苦痛记成别的），代码侧核实后以本表为准。
 */
const P_LUST = 5; // PALAM:欲情（AM 的 `PALAM:欲情`）

// —— 共享读取助手（#13：未声明下标读值得 undefined，一律 || 0 取默认值） ——
const get = (k) => era.get(k) || 0;
const set = (k, v) => era.set(k, v);
const add = (k, v) => era.add(k, v);
const tal = (cid, i) => get(`talent:${cid}:${i}`);
const abl = (cid, i) => Math.floor(get(`abl:${cid}:${i}`));
const tq = (cid, i) => get(`tequip:${cid}:${i}`);
const exp = (cid, i) => get(`exp:${cid}:${i}`);
const set_src = (cid, i, v) => set(`source:${cid}:${i}`, v);
const add_src = (cid, i, v) => add(`source:${cid}:${i}`, v);
/** AM 的 `MULTIPLY(a,b)`：百分比乘，向零截断 */
const pct = (value, percent) => Math.floor((value * percent) / 100);

const target_name = () => chara_callname(era_flag.target);
const player_name = () => chara_callname(era_flag.player);

// —— 尿道轴常量（本次新建的 yml 槽位，集中在此便于对照） ——

/** ABL：尿道感觉（0-10，AM 同尺度） */
const A_CLIT = 0; // 阴蒂感觉（AM 的 ABL:Ｃ感覚，用于「根元まで」的Ｃ刺激 ✓）
const A_SENSE = 5;
/** ABL：尿道扩张（0-10，与 AM 的 SIZE 表同尺度：指 2 / 並根 4 / 馬根 10） */
const A_DILATE = 18;
/**
 * 六体位的**激しさ**系数（AM `COMF83-88` 调 `SOURCE_INSERTION` 的末参 `ARG:1`）。
 *
 * == AM 原文 ==
 * 各体位文件里逐条写着（已逐个读过）：
 *   `COMF83_尿道挿入.ERB:26`   `CALL SOURCE_INSERTION, "尿道挿入", ARG, 100`
 *   `COMF84_尿道後背位.ERB:23` 同款 `…, 110`
 *   `COMF85_尿道屈曲位.ERB:23` 同款 `…, 120`
 *   `COMF86_尿道対面座位.ERB:23` 同款 `…, 50`
 *   `COMF87_尿道背面座位.ERB:25` 同款 `…, 60`
 *   `COMF88_尿道騎乗位.ERB:37-42` **分两支**：
 *       `IF INSERT("狂野摇摆") → 120  ELSE → 70`
 * 应用点在 `COMF60_インサート総合.ERB:1803`：`ARG = ARG * ARG:1 / 100`，
 * 随后 `CALL CALC, "調教ソース", ARG` ⇒ **作用面是整份源值**（不是只乘某一轴）。
 * 该函数头注释 `:882` 也写明了：「ARG:1は主に挿入PLAYの激しさで、**疼痛と快楽が両方増える**」。
 *
 * == 本作号对照 ==
 * `com-urethra.js` 文件头的家号表：AM 83-88 ↔ 本作 **140-145**。
 *
 * == ⚠ 一处按 ⑦ 自行裁定并记档 ==
 * AM 88 的 `INSERT("狂野摇摆")` 是「双阴茎同时插入」状态，**本作没有该状态**
 * （全库无 `狂野摇摆` 对应的装备位）⇒ 取默认支 **70**（AM 的 ELSE 支）。
 * 若日后引入该状态，把 145 改成 `120/70` 的二选一即可。
 */
const INTENSITY_OF = Object.freeze({
  140: 100, // AM 83 尿道挿入
  141: 110, // AM 84 尿道後背位
  142: 120, // AM 85 尿道屈曲位
  143: 50, // AM 86 尿道対面座位
  144: 60, // AM 87 尿道背面座位
  145: 70, // AM 88 尿道騎乗位 —— 无「狂野摇摆」时取 ELSE 支
});

/** ABL：尿道扩张进度（0-99），满 100 升一级扩张 */
const A_PROGRESS = 19;
/**
 * AM `PALAM_LV(n)`（`FUNCTION_COM.ERB:4331-4345`）。
 *
 * == AM 原文（**它不是硬编码表**）==
 * ```erb
 * @PALAM_LV(ARG)
 * #FUNCTION
 * SELECTCASE ARG
 * CASE IS <= 0
 *     RETURNF 0
 * ;PALAMLVの値は、順に1:100, 2:500, 3:3000, 4:1万, 5:3万, 6:6万, 7:10万, 8:15万, 9:25万
 * CASE 1 TO 14
 *     LOCAL = PALAMLV:ARG        ← 读的是**引擎级** PALAMLV
 * CASE 15
 *     LOCAL = 50000000
 * CASEELSE
 *     LOCAL = 100000000
 * ENDSELECT
 * RETURNF LOCAL
 * ```
 * ⇒ 那张 `1:100, 2:500…` 只是**注释在描述 `PALAMLV` 的默认内容**，不是函数自带的表。
 *
 * == 本作 ==
 * `PALAMLV` **是引擎级、本作已有**：`era-utils/palam-level.js` 的 `PALAMLV`
 * （默认 `0,100,500,3000,10000,30000,60000,100000,150000,250000`）
 * + `palam_level()`（该文件注释：「GETPALAMLV 是内建函数，palam_level 是其等价物」）。
 * 我第一版**自己又抄了一张表**（错在重复劳动），已改为直接用共享的 `PALAMLV`。
 * AM 的 15/16 档（50000000 / 100000000）本作的 PALAMLV 只有 10 项 ⇒ 按 AM 补在外面。
 *
 * ⚠ 审计 `N3-006` 的 fix 给的是 `[0,0,100,500,…][clamp(n+2,0,10)]` —— **错位一格**
 *   （`PALAM_LV(1)` 会得 500）。这里以 AM 原文 + 引擎 PALAMLV 为准。
 */
function palam_lv(n) {
  if (!(n >= 1)) return 0;
  if (n === 15) return 50000000; // AM `CASE 15`
  if (n >= 16) return 100000000; // AM `CASEELSE`
  return PALAMLV[Math.min(n, PALAMLV.length - 1)] || 0;
}

/**
 * `HARD(NAME_INSERT)` —— 插入物的材质硬度。
 * AM 注释 `:1241`：「HARDの基本値は**阴茎なら１、振動棒や拳なら３**」。
 * 其余尿道族道具按形状取：指/阴茎系（软）取 1；导管/探针（金属硬管）与振动棒取 3。
 * 用途：抵抗尾段的 `HARD*10+80` 倍率与 `PALAM_LV(抵抗 + (HARD+1)/2)` 的加数。
 */
const HARD_OF_TOOL = Object.freeze({
  139: 1, // 尿道指插入（指，同阴茎系取软）
  140: 1, // 尿道正常位（阴茎）
  141: 1, // 尿道后背位
  142: 1, // 尿道开脚屈曲位
  143: 1, // 尿道对面座位
  144: 1, // 尿道背面座位
  145: 1, // 尿道骑乘位
  146: 3, // 尿道导管（金属管，同振动棒取硬）
  147: 3, // 尿道探针（金属）
  148: 3, // 尿道振动棒（AM 明列 == 3）
});
/**
 * ABL：**受虐属性** —— 本作号是 **21「抖M气质」**。
 * ⚠ 两边号**错开一位**：AM 是 `20 受虐属性 / 21 施虐属性`，
 *   本作是 `20 抖S气质 / 21 抖M气质`（核过 `yml/Abl.yml:34-37`，
 *   且 `chara/look.js:1783` 的 `abl_of(cid, 21)` 也是配给 LOVE.受虐）。
 * 用途：口径选择里「扩张差一档但带受虐属性」那半条（AM `COMF151:59` 等）。
 */
const A_MASOCHISM = 21;

/** EXP：尿道扩张经验（记录用） */
const E_DILATE = 59;
/** EXP：尿道经验（AM 用它分档递减疼痛，是「角色反应」的主轴之一） */
const E_URETHRA = 67;
/** EXP：尿道性交经验 */
const E_URETHRA_SEX = 68;

/** SOURCE：尿道快楽（Source.yml 的 9 号） */
const S_PLEASURE = 9;

/** TALENT：尿道处女（330），首次插入后消除 */
const T_VIRGIN = 330;
/** TALENT：尿道口弛缓（331），扩张到 3 级附身 */
const T_LOOSE = 331;
/** TALENT：尿道性感（332）——**尿道快楽 的开关**（无此素质快感 ÷10）+ 疼痛/恐惧减免 */
const T_SENSITIVE = 332;
/** TALENT：尿道扩张中毒（333）——扩张进度累积加倍 */
const T_ADDICT = 333;
/** TALENT：尿道狂（334）——疼痛/恐惧 ×0.1、逸脱 ×0.05 */
const T_MANIA = 334;

/**
 * TALENT：**恋慕** —— 本作号 **85**（本作名「**爱慕**」）。
 * 依据：`yml/Talent.yml` **全量 dump**（名在前、`id:` 在后）：`"爱慕": id: 85`；
 * `event/event-endcheck.js:187` 的注释也写「TALENT:85 恋慕 / TALENT:76 淫乱」。
 * 用途：AM `COMABLE_DEF.ERB:199` 的「推倒时非恋慕」门（⑦ DEF-199）。
 */
const T_LOVE = 85;

/** TALENT：调教者的阴茎尺寸（魔王 318 阴茎的状态），即 AM 的 `SIZE("阴茎")` */
const T_PENIS_SIZE = 318;

/** ITEM：三个尿道工具。33 号不可用 —— `page-item-shop.js` 的 SECRET_ITEM 占着。 */
const I_CATHETER = 32;
const I_BOUGIE = 43;
const I_URETHRA_VIBE = 36;
/** ITEM：既有阴茎带 */
const I_PBAND = 4;

/**
 * 本作 `stain:cid:下标` 的**部位号**（2026-10-18 补件时逐个回代码核出来的）：
 * `0 口(Ｍ) / 1 手 / 2 阴茎(Ｐ) / 3 阴道(Ｖ) / 4 肛门(Ａ) / 5 胸部(Ｂ)`。
 * 依据：`com-caress.js:1302/1304` 的两组 `stain_exchange` 正是 AM `@FLAG_COM5:25-29`
 * 的 `EQ_STAIN TARGET,"Ｂ",PLAYER,"Ｍ"` / `…,"手"` ⇒ 口=0、**手=1** ✓；
 * `facade/chara-train.js:1295-1330` ⇒ 2/3/5 ✓；`com-analsex.js:254` ⇒ 4 ✓。
 * （`yml/Stain.yml` 是空名字表，只有这六个数。）
 */
const STAIN_HAND = 1;
const STAIN_PENIS = 2;
const STAIN_VAGINA = 3;

/** 本作 stain 位掩码里的类别位（`yml/Stain.yml:8-16`）：`1 爱液 / 2 阴茎 / 4 精液 / 8 肛门 / 16 母乳 / 32 尿` */
const STAIN_BIT_URINE = 32;

/**
 * AM 的尺寸表（`FUNCTION_COM.ERB:3997-4018`）。抵抗式与门槛都用它。
 */
const SIZE_TABLE = {
  吸管: 1,
  指: 2,
  短小: 3,
  並根: 4,
  较大: 5,
  巨根: 6,
  超巨根: 7,
  規格外: 8,
  腕粗: 9,
  馬根: 10,
};

/**
 * `TALENT:318 阴茎的状态`（**0-4 的形状档**）→ AM 的 SIZE（**1-10 尺寸表**）。
 *
 * ⚠ 这是 2026-10-16 审计（high：DEF-193）揪出来的：移植侧原先把 318 **当尺寸直读**，
 * 而 318 的真实含义见 `chara/look-info.js:386` 的
 * `PENIS_MAP = { 1: '巨根', 2: '短小包茎', 3: '包茎', 4: '马阴茎' }`（0 = 普通，不出现）。
 * 直读的后果是**反的**：巨根(1)→SIZE 1（比普通 4 还小）、马阴茎(4)→4（应为 10）
 * ⇒ 「越巨根越容易过尿道门」。此表按 AM 的尺寸名对照落定：
 *   普通(0)→並根 4 ／ 巨根(1)→巨根 6 ／ 短小包茎(2)→短小 3 ／ 包茎(3)→並根 4 ／ 马阴茎(4)→馬根 10
 * （「包茎」在 AM 尺寸表里没有专名，取语感最接近的 並根；若日后 AM 侧有更准的对照再改这里。）
 */
const PENIS_SHAPE_TO_SIZE = {
  0: SIZE_TABLE.並根, // 普通
  1: SIZE_TABLE.巨根,
  2: SIZE_TABLE.短小,
  3: SIZE_TABLE.並根,
  4: SIZE_TABLE.馬根,
};

/**
 * 本作 **`5 胸愛撫`** 的「乳房感觉 → `[src:17 乳房快感, src:3 情愛]`」表
 * （`com-caress.js:154-161` 的 `ABL_B_TIERS_COM5`，**同值就地取式**）。
 *
 * 用途：144（AM 87）的 `CALL SOURCE_COM5, 50` 那一层半份账（见
 * `urethra_common_source` 末尾的 144 段）。
 *
 * ⚠ **为什么就地再写一份**：那张表是 `com-caress.js` 的**模块内常量、没有导出**，
 *   而本文件既有做法就是「就地取同式」（见 `:1129-1131` 对 `com-bath.js` 的
 *   `calc_stimulus('C', …)` 的同款处理）。
 * ⚠ **漂移风险**：`com-caress.js` 改了这张表，这里要跟着改（已在此记档）。
 */
const B_TIERS_COM5 = [
  [20, 50],
  [100, 100],
  [500, 160],
  [1200, 200],
  [2000, 230],
  [2800, 250],
];

/**
 * 十条指令的基准值 —— **逐条抄自 AM**。
 *
 * `屈従/逸脱/疼痛/恐惧/露出/不潔` 取自 `@SOURCE_INSERTION` 的尿道 CASE 块；
 * 146 取自 `@SOURCE_COM149`。`hp` 是 `SOURCE_DOWNBASE_HP` **查表后的实际体力值**
 * （`TRAIN/SOURCE.ERB:347-479` 的表，不是传进去的命令号），气力在 AM 侧不存在、
 * 按魔王惯例取 `hp × 2`（见 `urethra_common_source` 的注释）。
 * `tier` 是 `CALCF("尿道刺激", tier)` 的档（0 道具 / 1 指舌 / 2 性交振动棒）。
 * `size` 是工具尺寸：数字＝固定 SIZE，`'阴茎'`＝读调教者的阴茎尺寸，
 * `'探针'/'振动棒'`＝读该 TEQUIP 的存值。
 */
const URETHRA_BASE = {
  139: {
    label: '手指插入尿道',
    size: SIZE_TABLE.指,
    tier: 1,
    hp: 50,
    屈従: 3000,
    逸脱: 1000,
    疼痛: 500,
    恐惧: 100,
    露出: 300,
    不潔: null, // AM：100 + COM_ORDER_STAIN("手","尿")*300（污垢交换，见下）
  },
  // 140–145 是 AM 的「尿道挿入」六个体位，源值同一份
  140: {
    label: '尿道插入',
    size: '阴茎',
    tier: 2,
    hp: 100,
    屈従: 10000,
    逸脱: 1000, // AM：1000 + SIZE(阴茎)*2000，见下方按实际尺寸补
    疼痛: 500,
    恐惧: 500,
    露出: 0,
    不潔: null,
    sex: true,
  },
  141: {
    label: '尿道后背位',
    size: '阴茎',
    tier: 2,
    hp: 100,
    屈従: 10000,
    逸脱: 1000,
    疼痛: 500,
    恐惧: 500,
    露出: 0,
    不潔: null,
    sex: true,
  },
  142: {
    label: '尿道屈曲位',
    size: '阴茎',
    tier: 2,
    hp: 100,
    屈従: 10000,
    逸脱: 1000,
    疼痛: 500,
    恐惧: 500,
    露出: 0,
    不潔: null,
    sex: true,
  },
  143: {
    label: '尿道对面座位',
    size: '阴茎',
    tier: 2,
    hp: 100,
    屈従: 10000,
    逸脱: 1000,
    疼痛: 500,
    恐惧: 500,
    露出: 0,
    不潔: null,
    sex: true,
  },
  144: {
    label: '尿道背面座位',
    size: '阴茎',
    tier: 2,
    hp: 100,
    屈従: 10000,
    逸脱: 1000,
    疼痛: 500,
    恐惧: 500,
    露出: 0,
    不潔: null,
    sex: true,
  },
  145: {
    label: '尿道骑乘位',
    size: '阴茎',
    tier: 2,
    hp: 100,
    屈従: 10000,
    逸脱: 1000,
    疼痛: 500,
    恐惧: 500,
    露出: 0,
    不潔: null,
    sex: true,
  },
  146: {
    // 唯一取自 @SOURCE_COM149
    label: '尿道导管',
    size: SIZE_TABLE.吸管,
    tier: null, // 导管条不算尿道快楽，只有疼痛/逸脱系
    hp: 50,
    屈従: 3000,
    逸脱: 1500,
    疼痛: 1000,
    恐惧: 500,
    露出: 2000,
    不潔: 500,
    equip: true,
    item: I_CATHETER,
  },
  147: {
    label: '尿道探针',
    size: '探针',
    tier: 0,
    hp: 100,
    屈従: 5000,
    逸脱: 2000,
    疼痛: 0,
    恐惧: 500,
    露出: 2000,
    不潔: null,
    item: I_BOUGIE, // AM @COM_ABLE151：需持 ITEM:尿道探针
  },
  148: {
    label: '尿道振动棒',
    size: '振动棒',
    tier: 2,
    hp: 100,
    屈従: 3000,
    逸脱: 3000,
    疼痛: 0,
    恐惧: 1000,
    露出: 500,
    不潔: null,
    equip: true,
    item: I_URETHRA_VIBE,
  },
};

// ============================================================
// AM 公式的对照实现
// ============================================================

/**
 * `CALCF("尿道刺激", tier)`（`SETFLAG_EVENT.ERB:4845-4874` 的照搬）。
 *
 * ```
 * LOCAL =
 *   感覚 0     → 100
 *   感覚 1..4  → 感覚 × 200
 *   感覚 5..10 → 800 + (感覚 − 4) × 100
 *   感覚 > 10  → 1400 + (感覚 − 10) × 10
 * SIF TALENT:尿道性感 == 0 → LOCAL /= 10          ← ★ 未开发的身体几乎不给快感
 * 按 tier 再乘：0 不变 / 1 (40 + min(感覚,10)*5) / 2 (5 + min(感覚,10)*15)，全为百分比乘
 * ```
 *
 * @param {number} cid 目标
 * @param {number} tier 0 道具 / 1 指舌 / 2 性交振动棒
 * @returns {number} 尿道快楽的基准值
 */
function calc_urethra_stimulus(cid, tier) {
  const s = abl(cid, A_SENSE);
  let local;
  if (s === 0) local = 100;
  else if (s <= 4) local = s * 200;
  else if (s <= 10) local = 800 + (s - 4) * 100;
  else local = 1400 + (s - 10) * 10;

  // ★ AM 的核心门：没有「尿道性感」素质，快感只剩 1/10
  if (!tal(cid, T_SENSITIVE)) local = Math.floor(local / 10);

  const capped = Math.min(s, 10);
  if (tier === 1) local = pct(local, 40 + capped * 5);
  else if (tier === 2) local = pct(local, 5 + capped * 15);
  else if (tier === 3)
    local = pct(local, Math.max(capped * 50 - 200, (capped + 1) * 5));
  // tier 0（道具）取基本值不变
  return local;
}

/**
 * AM `SOURCE_EXABL(ARG, "指靈活"/"腰靈活", PLAYER)`（`TRAIN/FUNCTION_COM.ERB:881-898`）
 * —— **调教者技巧乘区**（2026-10-18 补件；工单 AM15→139 / AM60 尿道族那一行）。
 *
 * == AM 原文（逐行）==
 * ```erb
 * ACTOR = ARG:1                                  ; = PLAYER
 * ABL_VALUE = MIN(ABL:ACTOR:ARGS, 6)
 * IF PREVPLAY("絶頂", ACTOR)                     ; 调教者**前一次**绝顶过
 *     LOCAL = MULTIPLY(ARG + 20 * ABL_VALUE, 100 + ABL_VALUE)
 * ELSE
 *     LOCAL = MULTIPLY(ARG + 100 * ABL_VALUE, 100 + 3 * ABL_VALUE)
 * ENDIF
 * SIF ABL:ACTOR:ARGS > 6
 *     LOCAL = MULTIPLY(LOCAL, 100 + ABL:ACTOR:ARGS - 6)
 * RETURNF LOCAL
 * ```
 * ⇒ 义：**能力每 1 级给「基础值 +100」并额外 ×(100+3×级)%**（前次绝顶过则只剩 +20/级与 ×(100+级)%）。
 *
 * == 挂在哪几条（AM 原文，别扩大）==
 *   `COMF60_インサート総合.ERB:901`  `"尿道挿入"`（140–145）→ **腰靈活**
 *   `COMF60:916`                     `"尿道指挿入"`（139）  → **指靈活**
 *   `COMF60:949`                     `"尿道振動棒"`（148）   → **指靈活**
 *   `COMF60:927`（探针 147）**没有**这一乘区；`COMF149`（导管 146）全段也没有。
 *
 * == 轴怎么退化 ==
 * 本作**没有** `ABL:指靈活/腰靈活`（`yml/Abl.yml` 全表 34 项无此三名，见文件头 :94-100）。
 * 项目既有口径是**退化到 `abl:12 技巧`**（`VERIFIED.md:784` 的最小修法原文：
 * 「移植侧缺则退化用 `ABL:12 技巧`」；`docs/20:6990`「技术门槛只取 技巧 一支」；
 * `com-service.js:2150` 对同一族的 `ABL:技巧/舌靈活` 也是这一条）。此处照办。
 *
 * == 量纲（铁律 17）==
 * 本作 `abl:12` 是 **0-5**、AM 的指/腰靈活是 **0-10**（`com-bath.js:307`、
 * `com-service.js:2150` 同结论）⇒ 读出来 **×2** 后代入 AM 的公式。
 * AM 的 `MIN(…, 6)` 与尾段 `> 6` 两支都照抄（本作 ×2 后 0-10 ⇒ 尾段可达 ✓）。
 *
 * @param {number} value 被乘的源值（AM 的 `ARG`）
 * @param {number} player 调教者（AM 的 `ARG:1`）
 * @returns {number} 乘区后的值
 */
function source_exabl(value, player) {
  const lv_raw = abl(player, 12) * 2; // 本作 0-5 → AM 的 0-10 尺度
  const lv = Math.min(lv_raw, 6); // `MIN(ABL:ACTOR:ARGS, 6)`
  // ⚠ `PREVPLAY("絶頂", ACTOR)` 那一支**未落**：本作没有「上一次调教绝顶过」这个状态
  //   （全库 grep `prevplay/前回绝顶` 零命中）⇒ 只落 ELSE 那一支（常态支）。
  let local = pct(value + 100 * lv, 100 + 3 * lv);
  if (lv_raw > 6) local = pct(local, 100 + lv_raw - 6); // `SIF ABL > 6`
  return local;
}

/**
 * 工具尺寸（AM 的 `SIZE(...)`）。
 * @param {number} cid 目标
 * @param {number} id 指令号
 * @returns {number} 1-10
 */
function tool_size(cid, id) {
  const spec = URETHRA_BASE[id];
  if (spec.size === '阴茎') {
    // ⚠ **2026-10-16 修正（审计 high：DEF-193）**：原先写的是
    //     `if (tal(p, 122)) return SIZE_TABLE.並根;`   // 122 = **男人**
    //     `return clamp(tal(p, T_PENIS_SIZE) || 並根, 0, 10);`
    //   两处都错 ✗：
    //   ① **判反了**：AM `FUNCTION_COM.ERB:3867-3873` 的 `SIZE("阴茎", ARG)` 规则是
    //      「`TALENT:女性` → 4（= 並根），否则读 `TALENT:阴茎`」—— 条件落在**女性**上，
    //      而 `talent:122` 是**男人**（`yml/Talent.yml:192`）。原写法把「男人」当成
    //      「女性」，于是**男人永远拿 4、读不到自己的形状**，而**扶她/非男人反而去读**。
    //   ② **量纲不符**：`TALENT:318 阴茎的状态` 是 **0-4 的「形状档」**
    //      （`chara/look-info.js:386` `PENIS_MAP = {1:巨根, 2:短小包茎, 3:包茎, 4:马阴茎}`，0=普通），
    //      而 AM 的 SIZE 是 **1-10 尺寸表**（吸管1/指2/短小3/並根4/较大5/巨根6/超巨根7/規格外8/腕粗9/馬根10）。
    //      直读 ⇒ **「巨根」(1) 得 SIZE=1（比普通的 4 还小）**、「马阴茎」(4) 得 4（应为 10）
    //      ⇒ **越巨根越容易过门，与 AM 完全反向** ✗。
    //   ⇒ 修法：形状档 → SIZE 走 AM 的尺寸名对照（普通→並根4 / 巨根→6 / 短小包茎→短小3 /
    //      包茎→並根4 / 马阴茎→馬根10）。修好后我在 `1376790` 加的那道「尿道扩张 >= 阴茎尺寸」
    //      才对**扶她/男性**调教者真正生效（原先对他们等于没生效）。
    const p = era_flag.player;
    if (!tal(p, 121) && !tal(p, 122)) return SIZE_TABLE.並根; // AM：女性视为 4
    return PENIS_SHAPE_TO_SIZE[tal(p, T_PENIS_SIZE)] ?? SIZE_TABLE.並根;
  }
  if (spec.size === '探针') return Math.max(tq(cid, 147), 1);
  if (spec.size === '振动棒') return Math.max(tq(cid, 148), 1);
  return spec.size;
}

/**
 * `EXP:尿道経験` 分档的疼痛递减（AM `@SOURCE_COM149:117-129`）。
 * @param {number} cid 目标
 * @returns {number} 百分比（0-100）
 */
function exp_pain_percent(cid) {
  const e = exp(cid, E_URETHRA);
  if (e < 5) return 100;
  if (e < 20) return 70;
  if (e < 50) return 50;
  if (e < 150) return 20;
  if (e < 300) return 5;
  return 0;
}

/**
 * AM `@COM_ORDER_STAIN("手", "尿")`（`TRAIN/STAIN.ERB:345-487`）的**就地取式**
 * —— 只为 139 的 `不潔` 那一行（`COMF60:906` `100 + COM_ORDER_STAIN("手","尿")*300`）。
 *
 * ⚠ **为什么不能直接用 `com-order-stain.js`**：那个模块的部位表
 *   `STAIN_PLACE = { Ｐ:2, Ｖ:3, Ａ:4, Ｂ:5 }`（`:83`）**没有「手」**
 *   （该文件头「缺件」表第 1 行自己明写：部位 `Ｍ`/`手` 无对应 ⇒ 那两个部位的指令
 *   「不能用本模块」）。而 AM 这一行读的恰是 **PLAYER 的手** ⇒ 那个模块用不了。
 *   本文件既有做法是「就地取同式」（同 `:1129-1131` 对 `com-bath.js` 的处理）
 *   ⇒ 这里按 `com-order-stain.js:120-207` 的**同一批权重**就地实现，
 *     只留**本作衬得上的五项**（爱液/阴茎/肛门/精液/尿）与 **`尿` 场所**那一条修正。
 *
 * **权重与修正逐条照抄**（括号内是 AM 行号）：
 *   Ｖ 爱液 16、`TALENT:男性 → −8`（`:362-373`）／Ｐ 阴茎 5（`:375-386`）／
 *   Ａ 肛门 `65 − MIN(受虐,5)*5 − MIN(施虐,5)*2 − MIN(Ａ感覚,10)`、尻穴狂 −20（`:388-397`）／
 *   精液 `6 − MIN(精液中毒,5)*2`、吸精体質 −3、精液嗜好 −6（`:399-408`）／
 *   尿 15（`:410-414`）／`CASE "尿" → 尿=0、Ａ = MIN(×2, Ａ+50)`（`:452-472`）／
 *   `MAX(值, 0)`（`:485`）。
 *
 * ⚠ **缺件（与 `com-order-stain.js` 同方向，不是写错）**：破瓜之血/Ｖ恥垢/Ｐ恥垢
 *   （本作位掩码无这三类）、性別嫌悪/气味弱点/出浴/性臭鈍感/性臭敏感/陶酔 六项修正
 *   （本作无对应素质）⇒ 本作这一项**普遍比 AM 偏低**。
 * ⚠ **漂移风险**：`com-order-stain.js` 改了权重，这里要跟着改（已记档）。
 *
 * @param {number} target 素质层读谁（AM 无限定符 = TARGET）
 * @param {number} player 污渍表读谁（AM `CHECK_STAIN` 写死 PLAYER）
 * @returns {number} `COM_ORDER_STAIN("手","尿")`（≥ 0）
 */
function hand_stain_score(target, player) {
  if (tal(target, 61)) return 0; // `:358 SIF TALENT:汚臭無視 → RETURNF 0`（本作 talent:61 不怕污臭 ✓）
  const hand = get(`stain:${player}:${STAIN_HAND}`) || 0;

  let v = 0; // Ｖ 爱液（位 1）
  let p = 0; // Ｐ 阴茎（位 2）
  let a = 0; // Ａ 肛门（位 8）
  let seimen = 0; // 精液（位 4）
  if (hand & 1) {
    v = 16;
    if (tal(target, 122)) v -= 8; // `TALENT:男性`（`兩面通吃` 缺件）
  }
  if (hand & 2) p = 5;
  if (hand & 8) {
    a =
      65 -
      Math.min(abl(target, 21), 5) * 5 - // ABL:受虐属性 → 本作 abl:21 抖M气质
      Math.min(abl(target, 20), 5) * 2 - // ABL:施虐属性 → 本作 abl:20 抖S气质
      Math.min(abl(target, 3), 10); // ABL:Ａ感覚 → 本作 abl:3 肛门感觉
    if (tal(target, 77)) a -= 20; // TALENT:尻穴狂 → 本作 talent:77
  }
  if (hand & 4) {
    if (abl(target, 32)) seimen = 6 - Math.min(abl(target, 32), 5) * 2; // ABL:精液中毒 → abl:32
    if (tal(target, 348)) seimen -= 3; // TALENT:吸精体質 → talent:348 吸精体质
    if (tal(target, 47)) seimen -= 6; // TALENT:精液嗜好 → talent:47 喜欢精液
  }
  // `:452-472` 的 `CASE "尿"`：尿那一项**自己清 0**（所以手上刚沾的尿不进这个分），Ａ 则加倍+50
  a = Math.min(Math.trunc((a * 200) / 100), a + 50);

  return Math.max(v + p + seimen + a, 0); // `:474` 之和 + `:485`
}

/**
 * 尿道系共用的源计算 —— **AM `@SOURCE_INSERTION` 尿道分支的逐条转写**。
 *
 * 与 AM 的差异只在「魔王没有的轴」（`SOURCE_EXABL` 的技巧修正、
 * `TEQUIP:筋弛緩剤`、`SOURCE:0:逸脱` 的独立槽位、`COM_ORDER_STAIN` 污垢交换），
 * 已在文件头的映射表逐条注明。
 *
 * @param {number} cid 目标
 * @param {number} id 指令号
 * @param {number} [rate] 调教源总倍率（**百分比**），默认 100。对应 AM
 *   `CALL CALC, "調教ソース", ARG` 的 `ARG`（`SETFLAG_EVENT.ERB:3306-3310`：
 *   `SOURCE:LCOUNT += SOURCE:0:LCOUNT * ARG / 100` 且
 *   `DOWNBASE:体力 += DOWNBASE:0:体力 * ARG / 100`）。
 *   ⚠ **该句只乘源值与疲劳这两样**，`EXP` 与扩张推导不在句内 ⇒ `rate !== 100`
 *   时本函数**跳过经验尾段**（`kill_virgin` / `exp:+1` / `derive_dilation`），
 *   由调用方按 AM 的 `EQUIP_COM##_2` 段自己补（见 `equip_com148`）。
 */
function urethra_common_source(cid, id, rate = 100, opts = {}) {
  const spec = URETHRA_BASE[id];
  const player = era_flag.player;
  const size = opts.caliberOverride ? opts.caliberOverride : tool_size(cid, id);
  const dilate = abl(cid, A_DILATE);
  const resist = size - dilate; // AM：SIZE_使用中 − ABL:尿道拡張（可为负）

  // AM `CALC "調教ソース"` 的乘率。`rate === 100` 时**恒等**（既有调用路径
  // 逐位不变）；只在装备每回合重跑那两条上传 10 / 30。
  const scale = (v) => (rate === 100 ? v : pct(v, rate));

  // —— 体力/气力消耗 ——
  // 体力：AM `SOURCE_DOWNBASE_HP, {号}` 查表后的**实际值**（该表在
  //   `TRAIN/SOURCE.ERB:347-479`，按命令号区间或命令名分档；`hp` 存的是结果值，
  //   不是传给它的那个号）。指 50（:375 `CASE 0 TO 29`）/ 挿入六体位 100
  //   （:391 `CASE 83 TO 88`）/ 导管 50（:454 弱重口组）/ 探针与振动棒 100
  //   （:458 中重口组）。
  // 气力：**AM 的调教流程没有气力轴** —— 全树 grep `DOWNBASE:精力` 零命中，
  //   `:496` 只写 `DOWNBASE:0:体力`。魔王有这条轴，惯例是「气力 ≈ 体力 × 2」
  //   （打屁股 80/40、正常位 60/120、搾乳器 50/100、挿入Gスポ 60/150、
  //   バイブ 30/100…），故按此惯例取 ×2 并在此注明为移植侧标定。
  add(`deltabase:${cid}:0`, -scale(spec.hp));
  add(`deltabase:${cid}:1`, -scale(spec.hp * 2));

  // —— 各轴基准（AM 的 CASE 块）——
  let docility = spec.屈従;
  let deviate = spec.逸脱;
  if (id >= 140 && id <= 145) {
    // AM：逸脱 = 1000 + SIZE(阴茎, PLAYER) * 2000
    deviate = 1000 + size * 2000;
  }
  let pain = spec.疼痛;
  let fear = spec.恐惧;
  let shame = spec.露出;
  /**
   * `src:5 達成感`（AM 的 `SOURCE:0:達成感`）—— **2026-10-18 补件**。
   *
   * 原先本函数**一条都不写它**（旧注释「本作无「達成感」槽」是**错的**：
   * `yml/Source.yml:12-13` 明写 `"达成感": id: 5`）⇒ 攒进这个局部量、
   * 与其它源值一起在末尾（`scale`/`rate` 那一段）落盘。
   */
  let achieve = 0;
  // 情愛（SOURCE 槽 3）：AM 的 `@SOURCE_COM149` 会乘它（受虐属性那张表），
  // 但该函数自己**不设基准值**（基准由 `VARSET_COMF` 初始化）⇒ 这里取槽现值再乘回去。
  let love = get(`source:${cid}:3`);
  // 不潔：AM 的 `100 + COM_ORDER_STAIN(部位, "尿") * 300`
  //   · 139（AM `COMF60:906`）读的是 **PLAYER 的手** ⇒ `hand_stain_score`（**2026-10-18 补**；
  //     ⚠ 本作 `com-order-stain.js` 的部位表没有「手」，故就地取式，见该函数头注）。
  //   · ⚠ 140-145 的 `COMF60:892`（读 PLAYER 的**阴茎** = 本作 `stain:2`）**本次不动** ——
  //     那几号的不潔属另一片工单（30-75 切片）；146 的 500 / 147-148 的 0 同样不在本片。
  const dirt = spec.不潔 ?? (id === 139 ? 100 + hand_stain_score(cid, player) * 300 : 100);

  // —— 尿道快楽（CALCF("尿道刺激", tier)）——
  let pleasure = 0;
  if (spec.tier !== null) {
    pleasure = calc_urethra_stimulus(cid, spec.tier);
    // AM：尿道振動棒按尺寸再乘 (90 + ITEM*10)%
    // 【⑦ 第八包 N3-011②】AM 这两行乘的是 **`ITEM:` 持有数**，不是口径 ✗
    //   AM `COMF60_インサート総合.ERB:925`（探针）：
    //       `SOURCE:0:尿道快楽 = MULTIPLY(CALCF("尿道刺激", 0), 90 + ITEM:尿道探针*10)`
    //   AM `:936-944`（振动棒）是**四个分支、四件不同道具**：
    //       `SELECTCASE SIZE("尿道振動棒")` → `>= 馬根 → ITEM:馬型振動棒` /
    //        `>= 腕粗 → ITEM:腕粗振動棒` / `>= 極太 → ITEM:極太振動棒` / `else → ITEM:振動棒套装`
    //   原先移植侧两行都写成 `90 + min(size,10)*10`（**口径**）✗ —— 口径已经在
    //   `SIZE_使用中` / `tool_size()` 那条链上用过了，这里再乘一次是**量纲撞车**，
    //   且 AM 的原意（**囤得多、同一支玩起来更爽**）完全没体现。
    //
    //   ⚠ **本作只有一件振动棒**（`yml/Item.yml` 的 `36 尿道振动棒`）——
    //     AM 那四件（馬型/腕粗/極太振動棒 + 振動棒套装）在本作**没有对位**。
    //     按决策⑦「机制倾向魔王」不新造四件道具，四个分支**统一取 `item:36` 的持有数**。
    //     （记档：若日后补齐四件，把这里改成按 `tequip:148` 口径分四档即可。）
    if (id === 147) pleasure = pct(pleasure, 90 + get(`item:${I_BOUGIE}`) * 10);
    if (id === 148) pleasure = pct(pleasure, 90 + get(`item:${I_URETHRA_VIBE}`) * 10);

    // —— 调教者**技巧乘区**（AM `SOURCE_EXABL`，2026-10-18 补件）——
    // 位置照 AM：`CALCF("尿道刺激", n)` →（道具倍率）→ **本乘区** → 336 契合度 → 抵抗尾段。
    // 只挂 AM 挂过的三条：**139/148 → `指靈活`**、**140-145 → `腰靈活`**
    //   （本作两条都退化到 `abl:12 技巧`，见 `source_exabl` 头注）。
    // 147（探针）AM **不挂**（`COMF60:927` 之后没有 EXABL 行，`@SOURCE_COM151` 也没有）；
    // 146 的 `spec.tier === null`（`@SOURCE_COM149` 里没有尿道快楽）⇒ 天然不进本段。
    // ⚠ 与 `source-check.js:519-526` 的魔王「调教者技巧阶梯」**不撞车**：那张表只乘
    //   `src:0/1/2/17`（阴核/私处/肛门/乳房），**不碰 `src:9 尿道快楽`** ✓。
    if (id === 139 || id === 148 || (id >= 140 && id <= 145)) {
      pleasure = source_exabl(pleasure, player);
    }

    // —— 336 尿道完美契合 的六档倍率 ——
    // **神似形不似**（操作者 2026-10-18 拍板：不建 AM 的历史记忆体系，用本作现有数值做代入感）。
    //
    // AM 原文（`COMF60_インサート総合.ERB:1750-1769`）：
    //   `SELECTCASE CHECK("尿道完美契合")`
    //     >=100 → 尿道快楽 ×3.00、屈従 ×3.00    >=90 → ×2.50   >=80 → ×2.00
    //     >=70  → ×1.75                          >=60 → ×1.50   >=50 → ×1.25
    //   其中 `CHECK` 的返回值由 `FUNCTION_COM.ERB:532` 算：`Ｐ記憶×100/記憶母数`，**<50 一律 0**。
    //
    // 本作没有那套历史记忆（`記憶母数` / 按 partner 的 `Ｐ記憶`）⇒ 不建。
    //   等价合成（只读既有量表）：`契合度 = 尿道扩张(ABL:18) × 15 + 尿道名器度(ABL:25) / 4`，
    //   夹 0-100，**<50 视为 0**（与 AM 同一下限）。两个输入分别是「撑开到什么程度」与
    //   「记住的形状有多贴合」，是 AM 那句 `Ｐ記憶/記憶母数` 的可读近似，且沿本作已有成长曲线。
    // ⚠ 第二版：只用 `ABL:18 尿道扩张`（有写入，见 derive_dilation）。
    //   `ABL:24/25`（尿道技术 / 名器度）全库**没有写入点**、恒为 0 —— 掺进去就是死量。
    const fit_raw = Math.min(100, (abl(cid, A_DILATE) || 0) * 20);
    const fit = fit_raw < 50 ? 0 : fit_raw;
    if (fit >= 50) {
      const FIT_RATE =
        fit >= 100
          ? 300
          : fit >= 90
            ? 250
            : fit >= 80
              ? 200
              : fit >= 70
                ? 175
                : fit >= 60
                  ? 150
                  : 125;
      pleasure = pct(pleasure, FIT_RATE);
      docility = pct(docility, FIT_RATE);
    }
  }

  // ============================================================
  // 【⑦ 第七包 N3-005】AM `@SOURCE_COM149:58-134` 的五张分档倍率表（**只对 146 导管**）
  // ------------------------------------------------------------
  // AM 的导管条在基准值（`:51-56`）之后挂了五张表，移植侧**一条都没有**。
  // 顺序照 AM：基准 → 本段 → （149 不是插入 ⇒ **没有**抵抗尾段那一套）。
  // 槽位对照见下面各条注释；两处缺轴（室内露出PLAY / 漏尿経験）已在末注记档。
  // ============================================================
  if (id === 146) {
    // ① `PALAM:欲情` 五档 → **×逸脱**（AM `:58-70`）
    //    `<PALAMLV:1 → 1.50`、`<:2 → 1.00`、`<:3 → 0.90`、`<:4 → 0.70`、`>=:4 → 0.50`
    //    本作 `PALAMLV` / `palam_level` 即 AM 的 `PALAMLV` / `GET_PALAMLV`。
    const lust_lv = palam_level(get(`palam:${cid}:${P_LUST}`));
    const LUST_RATE = [150, 100, 90, 70, 50]; // 百分比（本作 `pct` = AM 的 `MULTIPLY`）
    deviate = pct(deviate, LUST_RATE[Math.min(lust_lv, 4)]);

    // ② `ABL:受虐属性` 六档 → **×情愛 ×露出**（AM `:72-92`）
    //    0 → 0.80 / 0.80 ／ 1 → 1.00 / 1.00 ／ 2 → 1.30 / 1.20
    //    3 → 1.40 / 1.40 ／ 4 → 1.70 / 1.50 ／ else → 2.00 / 1.70
    const maso = abl(cid, A_MASOCHISM); // 本作 `abl:21 抖M气质`
    const MASO_LOVE = [80, 100, 130, 140, 170, 200]; // 百分比
    const MASO_SHOW = [80, 100, 120, 140, 150, 170];
    const mi = Math.min(maso, 5);
    love = pct(love, MASO_LOVE[mi]);
    shame = pct(shame, MASO_SHOW[mi]);

    // ③ `場所` 三支（AM `:94-100`）
    //    `TEQUIP:室内露出PLAY || TEQUIP:野外PLAY` → ×逸脱 2.50 / ×露出 1.50
    //    `ELSEIF TEQUIP:浴室PLAY` → ×逸脱 0.50
    //    ⚠ **本作没有「室内露出PLAY」**（`play-limit.js` 文件头已记档；
    //      本作 `tequip:57` 是羞耻PLAY，AM 的 57 是同号不同物的創口貼）
    //      ⇒ 本支只用**野外PLAY `tequip:54`** 判定，室内露出那一半缺件。
    if (tq(cid, 54)) {
      deviate = pct(deviate, 250);
      shame = pct(shame, 150);
    } else if (tq(cid, 58)) {
      deviate = pct(deviate, 50);
    }

    // ④ `EXP:放尿経験 + EXP:漏尿経験` 六档 → **×逸脱**（AM `:102-115`）
    //    `<EXPLV:1 → 3.00`、`<:2 → 2.50`、`<:3 → 2.00`、`<:4 → 1.00`、`<:5 → 0.80`、`else → 0.60`
    //    本作有 `chara(cid).system.放尿经验`（`event-nextday.js:1123` 的 `EXP:COUNT:31 += 1`）；
    //    ⚠ **漏尿経験没有独立轴** ⇒ 只累加放尿经验那一半（缺件，见末注）。
    //    `EXPLV` 是**阈值数组**（不含下界）：`EXP < EXPLV[n]` 即 n-1 级以下。
    const pee_exp = chara(cid).system.放尿经验 || 0;
    let pee_lv = 0;
    for (let n = 1; n < EXPLV.length; n += 1) if (pee_exp >= EXPLV[n]) pee_lv = n;
    const PEE_RATE = [300, 250, 200, 100, 80, 60]; // 百分比
    deviate = pct(deviate, PEE_RATE[Math.min(pee_lv, 5)]);

    // ⑤ `EXP:尿道経験` 六档 → **×疼痛**（AM `:117-129`）
    //    `<5 → （不乘）`、`<20 → 0.70`、`<50 → 0.50`、`<150 → 0.20`、`<300 → 0.05`、`else → 0.00`
    const u_exp = exp(cid, E_URETHRA);
    if (u_exp >= 300) pain = 0;
    else if (u_exp >= 150) pain = pct(pain, 5);
    else if (u_exp >= 50) pain = pct(pain, 20);
    else if (u_exp >= 20) pain = pct(pain, 50);
    else if (u_exp >= 5) pain = pct(pain, 70);

    // ⑥ `TALENT:尿道性感` → **×疼痛 0.50 ×恐惧 0.50**（AM `:131-134`）
    if (tal(cid, T_SENSITIVE)) {
      pain = pct(pain, 50);
      fear = pct(fear, 50);
    }

    // 情愛那张表乘完要写回（AM 是就地改 `SOURCE:0:情愛`）
    if (love) set_src(cid, 3, love);
  }

  // ============================================================
  // 【⑦ 第三包 N3-006 / N1-INS-01 / N1-INS-02 / N3-009 / N3-007】
  // AM `@SOURCE_INSERTION` 的**插入抵抗尾段**（`COMF60_インサート総合.ERB:1205-1256`）
  // ------------------------------------------------------------
  // ⚠ **位置很关键**：验证者订正①指出，`:1205-1244` **不在** `:1248` 的尿道 CASE 内，
  //   而是 `@SOURCE_INSERTION` 在 `SELECTCASE SIZE_挿入抵抗`（`:1205`）之后的
  //   **通用插入尾段** —— V/A/尿道 三支共用（见 `:1210-1212`、`:1215-1217`、`:1235-1237`）。
  //   顺序也照 AM：**基准值 → 抵抗尾段（本段）→ 尿道分支 → 素质修正（下面那段）**。
  //
  // ⚠ **只对尿道族（139-148）生效，不套到 V/A**：按决策⑦「数值忠实 AM、机制倾向魔王」，
  //   V/A 是**魔王自己的内容**（魔王原版 grep `SIZE_挿入抵抗` / `PALAM_LV(` **0 命中**
  //   ⇒ 这是 AM 独有机制），把 AM 的数值硬加到魔王的 V/A 上会改掉魔王自己的平衡。
  //   尿道族是**从 AM 移植来的内容** ⇒ 忠实搬 AM 的数。扩展到 V/A 属另一个决策，记档待议。
  //
  // -------- 一、`SIZE_挿入抵抗` 的三段式（`:1205-1238`）--------
  //   `CASE IS < 0`（余裕有）：`== -1`（just）→ 快楽 ×1.20；否则 → 快楽 ×MAX(120+抵抗*20, 50)%
  //                            且（仅此支）快楽 ×(HARD*10+80)% ×(尺寸*5+90)%
  //                            且 `尺寸 >= SIZE("巨根")` → 達成感 += 尺寸*500
  //   `CASE IS > 0`（余裕没有）：`DOWNBASE:体力` ×(100+抵抗*20)%，快楽 /= (抵抗+1)
  // -------- 二、PALAM_LV 加算（`:1240-1244`）--------
  //   `疼痛 += PALAM_LV(抵抗 + (HARD+1)/2)`、`恐惧 += 同`、`逸脱 += PALAM_LV(抵抗)`
  //   PALAM_LV 表**照 AM 注释 `:1240` 逐字**：1:100 / 2:500 / 3:3000 / 4:1万 / 5:3万 /
  //   6:6万 / 7:10万 / 8:15万 / 9:25万，0 及以下 = 0。
  //   ⚠ **审计 fix 里给的公式 `[0,0,100,500,…][clamp(n+2,0,10)]` 是错位的**
  //     （`PALAM_LV(1)` 会得 500，应为 100）—— 这里以 AM 注释为准，没抄它。
  //   `HARD` 基本值照 AM 注释 `:1241`：「阴茎なら１、振動棒や拳なら３」。
  // -------- 三、尿道首插三重门（`:1253-1256`）--------
  //   `IF TALENT:尿道処女 && TALENT:倒錯的 == 0 && ABL:受虐属性 < 3`
  //     → `恐惧 += 5000`、`逸脱 += 20000`
  //   ⚠ 移植侧 `TALENT:330 尿道处女` **全库无写入点**（只有清零）⇒ 按 `N3-009` 的修法
  //     用**语义等价判据** `exp(cid, E_URETHRA) === 0`（从没被玩过尿道）代替。
  //   `TALENT:倒錯的` → 本作 `talent:332 尿道性感`（审计原话「尿道性感≈倒错的」）；
  //   `ABL:受虐属性` → 本作 `abl:21 抖M气质`（⚠ 两边号错开一位，见文件头 A_MASOCHISM）。
  // ============================================================
  {
    // ---- 一、三段式 ----
    if (resist < 0) {
      if (resist === -1) {
        // ジャスト
        pleasure = pct(pleasure, 120);
      } else {
        // 緩い：AM 用 MULTIPLY(…, MAX(120 + 抵抗*20, 50))，即百分比
        const soft = Math.max(120 + resist * 20, 50);
        pleasure = pct(pleasure, soft);
        // 「余裕がある場合に限り、大きく硬い方が悦ばれる」——**只在这一支**乘材质与尺寸
        pleasure = pct(pleasure, HARD_OF_TOOL[id] * 10 + 80);
        pleasure = pct(pleasure, size * 5 + 90);
      }
      // 「大きいものを収められると達成感」（AM `COMF60:1237-1239`）——
      //   `SIF SIZE_使用中 >= SIZE("巨根") → SOURCE:0:達成感 += SIZE_使用中 * 500`
      //   ⚠ **2026-10-18 补件**：原先这里只有一句「本作无「達成感」槽，并入快楽侧记档」，
      //     而**本作有** `src:5 達成感`（`yml/Source.yml:12-13`）⇒ 那条理由不成立，
      //     玩家用大号工具（**探针口径 ≥6 = 巨根档**）时白少一份账 ✓ 已补。
      //   ⚠ 只在**余裕有**这一支（`CASE IS < 0`）—— AM 的 `SIF` 就在 `:1227-1235` 那组
      //     「大きく硬い方が悦ばれる」之后、`CASE IS > 0` 之前 ✓。
      if (size >= SIZE_TABLE.巨根) achieve += size * 500;
    } else if (resist > 0) {
      // 余裕没有：体力惩罚 + 快楽除法衰减
      add(
        `deltabase:${cid}:0`,
        -scale(Math.round(Math.abs(spec.hp) * ((100 + resist * 20) / 100 - 1))),
      );
      pleasure = Math.trunc(pleasure / (resist + 1));
    }

    // ---- 二、PALAM_LV 加算 ----
    const hard = HARD_OF_TOOL[id];
    const pain_add = palam_lv(resist + Math.floor((hard + 1) / 2));
    pain += pain_add;
    fear += pain_add;
    deviate += palam_lv(resist);

    // ---- 三、首插三重门（只对「尿道挿入」族 = 140-145；AM 的 ARGS == "尿道挿入"）----
    if (id >= 140 && id <= 145 && exp(cid, E_URETHRA) === 0 && tal(cid, T_SENSITIVE) === 0 && abl(cid, A_MASOCHISM) < 3) {
      fear += 5000;
      deviate += 20000;
    }
  }

  // ============================================================
  // 【⑦ N2-005】AM 的「**経験は足りている？**」整链（`COMF60_インサート総合.ERB:1278` + `:1604-1630`）
  // ------------------------------------------------------------
  // AM 原文：
  //   `:1278`  `EXP_要求等级 = GET_EXP_LV(EXP:尿道経験) - SIZE_使用中 - MAX(SIZE_挿入抵抗, 0) + 1`
  //   `:1604-1630` 按该等级给 疼痛/恐惧/逸脱 挂倍率（**七档**）：
  //       `>= 3` → 三轴 ×0.05 ／ `2` → ×0.30 ／ `1` → ×0.70
  //       `0`    → **只** 恐惧 ×0.70
  //       `-1`   → 疼痛 ×1.25、逸脱 ×1.20
  //       `-2`   → 疼痛 ×1.50、恐惧 ×1.50、逸脱 ×2.00
  //       `else` → 疼痛 ×2.00、恐惧 ×3.00、逸脱 ×3.00
  //   语义：**经验越足越不痛；工具越粗、抵抗越大越痛**。
  //
  // `GET_EXP_LV(ARG)` 的真身（`FUNCTION_COM.ERB:4480-4506`）：
  //   `<=0 → 0`、`<5 → 1`、`<20 → 2`、`<50 → 3`、`<100 → 4`、`<150 → 5`、
  //   `<200 → 6`、`<300 → 7`、`<400 → 8`、`<500 → 9`、`<600 → 10`、`<700 → 11`…
  //   ⚠ **这不是本作的 `EXPLV`**（`[0,1,4,20,50,200]`，另一条阶梯）⇒ 本文件自带一张。
  //
  // ⚠ 移植侧原先**整链没有** ✗：它把这条换成了一个自定规则「抵抗 > 0 则尿道经验 +1，否则 +2」
  //   （见本函数末尾 `:803` 的 `add(...)`）—— 既没有分档、没有减 `SIZE_使用中`、
  //   也没有 `MAX(抵抗,0)` 裁剪，而且**方向不同**（AM 是抵抗大→等级低→疼痛倍率升；
  //   移植侧是抵抗大→经验涨得慢）。
  //   **本包只补 AM 的倍率表**（已逐条核实、自成一体的那半）；
  //   `:803` 那条经验规则**保留不动**并记档 —— AM 的经验增长在别处（不在 `@SOURCE_INSERTION` 里），
  //   直接删掉会让尿道经验永不上升（行为变更），需与「AM 的经验增长在哪」一起定，属新口径。
  // ============================================================
  if (id >= 139 && id <= 148) {
    const exp_lv = (n) => {
      const LAD = [0, 5, 20, 50, 100, 150, 200, 300, 400, 500, 600, 700];
      let lv = 0;
      for (let i = 1; i < LAD.length; i += 1) if (n >= LAD[i]) lv = i;
      return n <= 0 ? 0 : lv;
    };
    // `EXP_要求等级 = GET_EXP_LV(EXP:尿道経験) − SIZE_使用中 − MAX(挿入抵抗, 0) + 1`
    const req = exp_lv(exp(cid, E_URETHRA)) - size - Math.max(resist, 0) + 1;
    if (req >= 3) {
      pain = pct(pain, 5);
      fear = pct(fear, 5);
      deviate = pct(deviate, 5);
    } else if (req === 2) {
      pain = pct(pain, 30);
      fear = pct(fear, 30);
      deviate = pct(deviate, 30);
    } else if (req === 1) {
      pain = pct(pain, 70);
      fear = pct(fear, 70);
      deviate = pct(deviate, 70);
    } else if (req === 0) {
      fear = pct(fear, 70); // ⚠ **只削恐惧**（AM 的 `CASE 0` 只有这一行）
    } else if (req === -1) {
      pain = pct(pain, 125);
      deviate = pct(deviate, 120);
    } else if (req === -2) {
      pain = pct(pain, 150);
      fear = pct(fear, 150);
      deviate = pct(deviate, 200);
    } else {
      pain = pct(pain, 200);
      fear = pct(fear, 300);
      deviate = pct(deviate, 300);
    }
  }

  // —— 经验分档递减疼痛（AM @SOURCE_COM149）——
  // 【D1/N3-002 修，2026-10-16】AM 把这张表**只**放在**导管条**（`@SOURCE_COM149:117-129`）✓；
  //   139（`COMF15`）/140-145（`COMF83-88`）/147（`COMF151`）/148（`COMF152`）走 `@SOURCE_INSERTION`，
  //   那里的疼痛是「500 基础 + 抵抗查 `PALAM_LV`」，**没有 EXP 分档递减** ✓。
  //   ⚠ 本行原来**无条件**执行（对全族 139-148 都削）✗，而 **146 的递减已在上面
  //   `if (id === 146)` 段里落过一遍**（`:667-674`）✗ ⇒ 146 被削了**两次**，且
  //   `EXP >= 300` 时疼痛直接归 0 ✗（AM 的导管条此时应仍有 `×0.00`→0 但那是**只对 146** ✓）。
  //   ⇒ 加域：只对**非 146** 走（146 走上段 ✓）。
  if (id !== 146) pain = pct(pain, exp_pain_percent(cid));

  // —— 素质修正（AM :1263-1271）——
  // 【D1/N2-003 + N3-003 修，2026-10-16】AM 这段被包在 `SELECTCASE ARGS` 的
  //   `CASE "尿道挿入"` 里（`COMF60_インサート総合.ERB:1247-1278`），作用域**只有插入族** ✓；
  //   **146 导管不在其中** —— 它走 `@SOURCE_COM149:131-134`：`TALENT:尿道性感` → **×0.50**、
  //   只削疼痛/恐惧、**不动逸脱**，且**没有尿道狂分支** ✓ —— 那段已在上面的
  //   `if (id === 146)` 落过一遍（`:676-680`）✓。
  //   ⚠ 本块原来无条件执行 ✗ ⇒ 146 会被再套一次插入族的 `×0.20`（持尿道狂则 `×0.10`）✗，
  //   使同一角色在导管条上疼痛变成 1000×0.2=200（AM 是 1000×0.5=500）✗。⇒ 加域 ✓。
  if (id !== 146) {
    if (tal(cid, T_MANIA)) {
      pain = pct(pain, 10);
      fear = pct(fear, 10);
      deviate = pct(deviate, 5);
    } else if (tal(cid, T_SENSITIVE)) {
      // AM 的 SOURCE_INSERTION 条是 ×0.2；@SOURCE_COM149 条是 ×0.5。此处取插入条的 0.2
      pain = pct(pain, 20);
      fear = pct(fear, 20);
      deviate = pct(deviate, 20);
    }
  }

  // ============================================================
  // 【⑦ 第五包 N3-012】六体位的**激しさ**系数（AM `:1803` 的 `ARG = ARG * ARG:1 / 100`）
  // ------------------------------------------------------------
  // **位置**：AM 的 `:1803` 在 `@SOURCE_INSERTION` 的**最末尾** —— 抵抗尾段（`:1205-1244`）、
  //   尿道分支（`:1246-1261`）、素质修正（`:1263-1271`）都跑完之后，
  //   紧接 `CALL CALC, "調教ソース", ARG` 之前。故本段放在**素质修正之后**。
  // **作用面**：整份源值同乘（AM 的 `ARG` 就是「調教ソース」的总倍率）。
  // **系数**：见 `INTENSITY_OF`（100/110/120/50/60/70，逐条有 AM 文件名与行号）。
  //   移植侧 140-145 原先共用同一份基准值、完全没有这个系数 ⇒ 除 140 外全部偏离。
  // ============================================================
  if (id >= 140 && id <= 145 && INTENSITY_OF[id] !== 100) {
    const intensity = INTENSITY_OF[id];
    docility = pct(docility, intensity);
    deviate = pct(deviate, intensity);
    pain = pct(pain, intensity);
    fear = pct(fear, intensity);
    pleasure = pct(pleasure, intensity);
    // 達成感也在 `@SOURCE_INSERTION` 体内 ⇒ 同受这个总倍率（AM 的 `CALC "調教ソース"` 乘全缓冲）
    achieve = pct(achieve, intensity);
  }

  // ============================================================
  // 【D1/N2-004，2026-10-16 落】`TEQUIP:筋弛緩剤` 的 bit1（尿道周辺）→ **疼痛 ×0.20**
  // ------------------------------------------------------------
  // AM 两处源里都挂了同一条（**都在素质倍率之后**、连乘 ✓）：
  //   `COMF60_インサート総合.ERB:1273-1275`（插入族）：
  //       `;尿道に筋弛緩剤`
  //       `SIF GETBIT(TEQUIP:筋弛緩剤, 1)` → `TIMES SOURCE:0:疼痛, 0.20`
  //   `COMF149_尿道カテーテル.ERB:137-138`（导管）：同一条 ✓
  //   ⚠ `COMF151:132` 与 `EVENT_TURNEND:673` 里也出现 `GETBIT(…,1)`，但那两处**只是文案** ✗
  //     （「因為藥物而鬆弛下來的尿道」/「松弛的孔洞中…」✓），**不是**源值乘算 —— 别照它们改数 ✓。
  //   ⇒ 本作只需**一处**：本函数同时服务 146（导管）与 140-145（插入族）✓，
  //     且位置就在两段之后 ⇒ 天然满足「先素质、后弛缓」的连乘顺序 ✓。
  //
  // **本作的位对照**：AM 的 `TEQUIP:筋弛緩剤` 是**位掩码**（bit0 肛门 / **bit1 尿道周辺** /
  //   bit2 阴部 / bit3 子宮口 ✓，`COMF267:50` 的 `SETBIT TEQUIP:筋弛緩剤, RESULT` ✓）
  //   ⇒ 本作取 **`tequip:168`**（= 本节新落的筋弛緩剤指令号 ✓，与装备系惯例一致 ✓）当该位掩码 ✓，
  //     bit1 = `(tq(cid,168) & 2) !== 0` ✓。
  // ⚠ **缺件（2026-10-18 工单订正后的完整理由）**：AM 里 bit0/bit2 各带
  //   `ABL:Ａ拡張/Ｖ拡張 ±(薬毒耐性 ? 1 : 2)`（`COMF267:52-76`）—— 本作**没有这条轴**
  //   ✗（`yml/Abl.yml` 全 34 项只有 `18/19 尿道扩张`；`com-sm.js:2407-2409` 对 Ａ、
  //     `com-sex.js` 对 Ｖ 也都是「按 AM 公式从经验推导」的**只读替代**：
  //     `anal_expand_lv()` ← `exp:53/1/6`、Ｖ 侧 `exp_rate(cid, 52, …)` ← `exp:0/4`）。
  //   ⇒ **判「不做·本作没有该轴」**（不是漏做）：
  //     ① 本作这两条扩张度是**读时推导**、没有可写的槽；要落就得发新号建轴（`Abl.yml`），
  //        属**新号**，按铁律 13 先问操作者；
  //     ② 而且 AM 那个 +1/+2 是**当回合有效**的 —— `TRAIN/AFTERTRA.ERB:437-442` 每回合末
  //        在默认配置（`CONFIG("ＶＡ拡張の手動ＬＶＵＰ") == 0`，= `GETBIT(FLAG:手動取得,1)`，
  //        `SYSTEM/CONFIGURE.ERB:517-519`）下**直接 `ABL:Ａ拡張 = Ａ拡張の上限(TARGET)` 覆盖** ⇒
  //        它只在「用药到该回合结束」之间起作用；本作要给这个**回合内**效果找落点，
  //        得改 `com-sm.js`/`com-sex.js` 的读端（属别人的文件）。
  //     ③ `TALENT:薬毒耐性` 本作也没有 ✗ ⇒ 连 +1/+2 的档都取不到。
  //   `ABL:Ａ名器度/Ｖ名器度`（`COMF267:63/76` 的 `GET_EXABL_*` 重算）本作无该量 ✗ ⇒ 同上未落。
  // ⚠ bit3（子宮口）在 AM 里**只有文案**、无源值效果 ✓ ⇒ 本作也只给文案 ✓。
  // ⚠ 清除：AM **没有**逐日清 `TEQUIP:筋弛緩剤`（`SETFLAG_EVENT:2525-2541` 只清 bit0/bit2 ✗）
  //   —— 它靠**每次调教开始的重置**消失 ✓（`BEGIN TRAIN` 清 TEQUIP ✓）⇒ 本作**照办**、
  //     不另造计时器 ✓（并把「装着中不可再用」那道门落在指令的可用性里 ✓ = `COMABLE_170_999:310` ✓）。
  // ============================================================
  if ((tq(cid, T_RELAXANT) & 2) !== 0) {
    // bit1 = 尿道周辺 ⇒ `TIMES SOURCE:0:疼痛, 0.20`
    pain = pct(pain, 20);
  }

  // ============================================================
  // 【D1/N3-013，2026-10-16 落】六体位的**姿势专属源值**（AM `COMF83`/`84`/`85`/`86`/`87`/`88`）
  // ------------------------------------------------------------
  // AM 的六个体位各有**自己的一组** 露出/情愛 基准 —— 本作原先共用一份 ✗
  //（`:336` 的注释「140–145 是 AM 的「尿道挿入」六个体位，源值同一份」就是这个缺口）。
  //
  // **AM 数值（逐条转写）**：
  //   | AM | 本作 | 露出 | 情愛 | 其他 | 「根元まで」的 `CALCF("Ｃ刺激", 2, X)` |
  //   |---|---|---|---|---|---|
  //   | 83 尿道挿入   | **140** | **200**  | **500**  | — | **30** |
  //   | 84 尿道後背位 | **141** | **1000** | **350**  | — | — |
  //   | 85 尿道屈曲位 | **142** | **3000** | **300**  | **屈従 3000** | **20** |
  //   | 86 尿道対面座位 | **143** | **300** | **1000** | — | — |
  //   | 87 尿道背面座位 | **144** | **500** | **500**  | — | — |
  //   | 88 尿道騎乗位 | **145** | **900**  | **500**  | — | **30** |
  //   情愛再按 `PALAM:欲情` 五档 **×0.30 / 0.60 / 1.00 / 1.50 / 1.80**（`COMF83:42-52` 等 ✓）。
  //   「根元まで」的条件（`COMF83:33-38` 等）：**`ABL:Ｖ拡張 > SIZE("阴茎", PLAYER)` 且对象非男性** ✓
  //   —— 本作可直译：`abl(cid, A_DILATE) > tool_size(cid, id)`（140-145 的 `size` 就是 `'阴茎'`
  //   ⇒ `tool_size` 走的就是**调教者的阴茎尺寸** ✓）且 `!tal(cid, 122)` ✓。
  //
  // ⚠ **未复制 AM 的 `VARSET_COMF` 复位**（AM 在 `SOURCE_INSERTION` 之后调它复位缓冲、再重写 ✗）：
  //   本作的尾段顺序与 AM 不同，照搬复位会**抹掉抵抗尾段刚算出的 疼痛/恐惧** ✗
  //   ⇒ 这里只**覆写**该覆写的槽（露出/情愛/屈従 ✓），其余照旧 ✓。**记档为口径差异。**
  // ⚠ 未落：`COMF88:48` 的 `SOURCE:0:欲情追加 = CALCF("実行値による欲情追加")`（依赖 TCVAR ✗）
  //   与 `:62-70` 的 `ABL:奉仕精神` 三档（对 性行動/達成感/逸脱 ✓）—— 后者可落，留下一节 ✓。
  // ============================================================
  if (id >= 140 && id <= 145) {
    const POSE = {
      140: { show: 200, love: 500, ccf: 30 },
      141: { show: 1000, love: 350, ccf: 0 },
      142: { show: 3000, love: 300, ccf: 20, docile_add: 3000 },
      143: { show: 300, love: 1000, ccf: 0 },
      144: { show: 500, love: 500, ccf: 0 },
      145: { show: 900, love: 500, ccf: 30 },
    }[id];
    shame = POSE.show;
    love = POSE.love;
    if (POSE.docile_add) docility += POSE.docile_add;
    // `PALAM:欲情` 五档 → ×情愛（AM `COMF83:42-52`：0.30 / 0.60 / 1.00 / 1.50 / 1.80）
    const LUST5 = [30, 60, 100, 150, 180];
    love = pct(love, LUST5[Math.min(palam_level(get(`palam:${cid}:${P_LUST}`)), 4)]);
    // ⚠ **必须写回** `source:3` —— 共用尾段只在 146 支写过情愛 ✗，这里不写就是死代码 ✓
    //   （自查发现：我第一版只改了局部 `love`，情愛那半**根本不生效** ✗）
    set_src(cid, 3, love);
    // 「根元まで」（`ABL:Ｖ拡張 > SIZE("阴茎", PLAYER)` 且对象非男性）→ `Ｃ快楽`（AM `COMF83:36` 等）
    if (POSE.ccf && dilate > tool_size(cid, id) && !tal(cid, 122)) {
      // `CALCF("Ｃ刺激", 2, X)`：档 2、第三参 X —— 与 `com-bath.js:124-140` 的
      // `calc_stimulus('C', 感覚, 2, …)` 同构（本模块不便反向 require，故就地取同式 ✓）
      const s = Math.min(abl(cid, A_CLIT) * 2, 10); // 感覚 0-5 → AM 的 0-10
      // ⚠ `A_CLIT = 0`（本作 `Abl.yml` 的「阴蒂感觉」= AM 的 `ABL:Ｃ感覚` ✓）。
      //   我第一版写的是 `A_C` ✗ —— **本文件没有这个常量**（本文件的 A_* 只有
      //   SENSE/DILATE/PROGRESS/MASOCHISM ✓）⇒ 运行期 `ReferenceError`，
      //   被 `com-urethra-probe` **当场抓住** ✓（这正是「跨作用域调 helper」那条坑 ✓）。
      let c = s === 0 ? 200 : s <= 4 ? s * 300 + 100 : 1400 + (s - 4) * 200;
      c = pct(c, 30); // 档 2 的Ｃ刺激系数（同 `com-bath.js:140`）
      c = pct(c, POSE.ccf); // AM 的第三参（20 / 30）
      pleasure += c;
    }
  }

  // ============================================================
  // 【2026-10-18 补件·工单 AM88→145】`ABL:奉仕精神` 三档 → **性行動 / 達成感 / 逸脱**
  // ------------------------------------------------------------
  // AM 原文（`COMF88_尿道騎乗位.ERB:59-71`）—— 它是 `@SOURCE_COM88` 的**第二批**
  // （`:44 CALL VARSET_COMF` 把缓冲清零之后才写，末尾 `:87 CALL CALC, "調教ソース", ARG` 落盘）：
  // ```erb
  // SELECTCASE ABL:奉仕精神
  // CASE 0 TO 5      ; 性行動 = 300 + 奉仕*200 ／ 達成感 = 100 + 奉仕*300
  //                  ; 逸脱   = MAX(300 - 奉仕*100, 0)
  // CASE 6 TO 10     ; 性行動 = 1300 + (奉仕-5)*100 ／ 達成感 = 1600 + (奉仕-5)*200（**不动逸脱**）
  // CASEELSE         ; 性行動 = 1800 + (奉仕-10)*50 ／ 達成感 = 2600 + (奉仕-10)*100
  // ENDSELECT
  // ```
  // **本作原先整段没有** ⇒ 145 只有插入批给的值，性行動/達成感**一条不写**、
  //   逸脱也不随侍奉精神降（AM 是「侍奉精神越高越不当回事」）✓ 已补。
  //
  // **号对照**：`ABL:奉仕精神` → 本作 **`abl:16 侍奉精神`**（同名轴，`yml/Abl.yml:26-27` ✓）；
  //   `SOURCE:0:性行動` → `src:4 性行为` ✓；`SOURCE:0:達成感` → `src:5 達成感` ✓
  //   （`yml/Source.yml:10-13`）；`SOURCE:0:逸脱` → 本作无该槽 ⇒ **并入 `src:13 屈从`**
  //   （全族统一口径，见文件头映射表）。
  // **量纲**：本作 `abl:16` 是 **0-5**、AM 是 **0-10**（`com-bath.js:307`、
  //   `com-service.js:2150`、`com-tentacle.js:115` 同结论）⇒ **×2 后代入 AM 的档表**
  //   （与 `com-service.js:2200` 对同一根轴的 ×2 处理同式）。×2 后只能取到 0/2/4/6/8/10
  //   ⇒ `CASEELSE`（>10）在本作**不可达**（保留是为了照抄 AM 的三档形状，不删）。
  // ⚠ **本段不乘 `INTENSITY_OF`**（AM 的插入批是 60%，这一批走 `:87` 的顶层 ARG = 100，
  //   `SETFLAG_EVENT.ERB:3664/3703` 的 `TRYCALLFORM SOURCE_COM{SELECTCOM}, 100`）
  //   ⇒ 位置放在强度段**之后** ✓。
  // ⚠ **未落并记档**：`COMF88:48` 的 `SOURCE:0:欲情追加 = CALCF("実行値による欲情追加")`
  //   —— 该 `CALCF`（`SETFLAG_EVENT.ERB:5202-5216`）靠 `TCVAR:奉仕快楽フラグ /
  //   嗜虐快楽フラグ` 二选一取 `150 × ABL`，而 **AM 88 不在任何置旗名单里**
  //   （`:1537-1557` 两张 `SELECTCASE` 都没有 88；`SOURCE.ERB:14`
  //    `CALL SETFLAG, "快楽経験判定", SELECTCOM` 传的就是本指令号）
  //   ⇒ AM 跑 88 时这句**恒走 `:5212 RETURNF 0`** ⇒ 落了也是 0，**不做**（判「原作数值」）。
  // ============================================================
  if (id === 145) {
    const serve = abl(cid, 16) * 2; // 本作 0-5 → AM 的 0-10 尺度
    if (serve <= 5) {
      add_src(cid, 4, 300 + serve * 200); // 性行動
      add_src(cid, 5, 100 + serve * 300); // 達成感
      deviate += Math.max(300 - serve * 100, 0); // 逸脱（AM `MAX(…, 0)`）
    } else if (serve <= 10) {
      add_src(cid, 4, 1300 + (serve - 5) * 100);
      add_src(cid, 5, 1600 + (serve - 5) * 200);
    } else {
      add_src(cid, 4, 1800 + (serve - 10) * 50);
      add_src(cid, 5, 2600 + (serve - 10) * 100);
    }
  }

  // —— 写入魔王 SOURCE 槽（逸脱并入屈从，恐惧走逃离）——
  // `scale` = AM `CALC "調教ソース", ARG` 的 `SOURCE:LCOUNT += SOURCE:0:LCOUNT*ARG/100`
  // （`rate === 100` 时恒等，既有路径不变）。
  set_src(cid, 13, scale(docility + deviate));
  set_src(cid, 6, scale(pain));
  set_src(cid, 14, scale(fear));
  set_src(cid, 12, scale(shame));
  set_src(cid, 8, scale(dirt));
  set_src(cid, S_PLEASURE, scale(pleasure));
  // 達成感：AM 的两笔（插入尾段的 `:1238` 与 145 的奉仕精神档）都是 `+=` 语义，
  //   本作累加在 `achieve` 里、这里一次落盘（`rate` 只影响装备重跑那两条）。
  if (achieve) add_src(cid, 5, scale(achieve));

  // ============================================================
  // 【2026-10-18 补件·工单 AM87→144】`CALL SOURCE_COM5, 50` —— 背面座位**再叠半份胸爱抚**
  // ------------------------------------------------------------
  // AM 原文（`COMF87_尿道背面座位.ERB:24-26`）：
  //   `CALL SOURCE_INSERTION, "尿道挿入", ARG, 60`   ← 尿道插入源（60%）
  //   `CALL SOURCE_COM5, 50`                          ← **再叠一份胸爱抚源，按 50%**
  // `@SOURCE_COM5` 自己第一行就是 `:32 CALL VARSET_COMF`（清缓冲）⇒ 它是**独立的一批**、
  //   末尾自带 `CALC "調教ソース", 50` ⇒ 与插入批**相加**（AM 87 的 露出/情愛 随后被
  //   `:30-31` 覆写成 500/500 —— 本作由上面的 POSE 段对应 ✓）。
  //
  // **量纲（铁律 17「结构照 AM、数值量纲取本作」）**：取**本作 `5 胸愛撫`** 的源值 ×50%
  //   （`com-caress.js:1257-1266`），**不搬 AM `SOURCE_COM5` 的字面量** ——
  //   与 `com-bath.js:364-379` 的 `enema_half_source`（AM `COMF138:116` 的
  //   `CALL SOURCE_COM136, 50` → 取**本作** `46 灌腸` 的档表）是**同一条口径、同一种做法**。
  //   逐轴对照（本作 5 ↔ AM `COMF5:36-44`）：**性行為 60 ↔ 60、不潔 20 ↔ 20（同值）**；
  //   露出 **100 ↔ AM 200**、乳房快感 **本作表 ↔ AM `CALCF("Ｂ刺激", 1)`**、
  //   情愛 **本作表 ↔ AM `200 + ABL:Ｂ感覚*100`** ⇒ 这三轴按本作量纲（差异逐条记档在案）。
  //
  // ⚠ **未落（记档）**：
  //   ① AM `COMF87:21` 的 `CALL FLAG_COM5, 50`（**污渍半**：`@FLAG_COM5:25-29` 的
  //      B⇔Ｍ / B⇔手 两组交换，`EQ_STAIN` 本作亦无对位）⇒ 本次只补 SOURCE 半；
  //   ② `@SOURCE_COM5:47-62` 的 潤滑液 ×1.30 ／ `SOURCE_EXABL(舌|指靈活)` ／ 鎧甲 ×0.10
  //      三条（属 5 号本体自己的账，本作 5 号也没有，见 `_port/out/补件工单.json` 的 5 号行）。
  // ============================================================
  if (id === 144) {
    // ⚠ 顺序：**必须在本函数把 `src:8/12` 覆写之后**（上面那两行 `set_src`）—— 否则被冲掉。
    const abl_b = Math.min(abl(cid, 1), 5); // ABL:1 乳房感觉（本作 0-5）
    const half = (v) => Math.floor(v / 2); // AM 的 `* 50 / 100`（ERB 的 `/` 是整数除）
    add_src(cid, 4, scale(half(60))); // 性行為 ← `com-caress.js:1259`
    add_src(cid, 8, scale(half(20))); // 不潔   ← `:1260`
    add_src(cid, 12, scale(half(100))); // 露出 ← `:1261`
    add_src(cid, 17, scale(half(B_TIERS_COM5[abl_b][0]))); // 乳房快感 ← `:1265`
    add_src(cid, 3, scale(half(B_TIERS_COM5[abl_b][1]))); // 情愛   ← `:1266`
    add(`deltabase:${cid}:0`, -scale(half(5))); // 体力 ← `com-caress.js:1257 lose(target,0,5)`
    add(`deltabase:${cid}:1`, -scale(half(50))); // 气力 ← `:1258`（本作惯例轴）
  }

  // ============================================================
  // 【2026-10-19 补件·工单 AM151→147】AM `COMF151_尿道ブジー.ERB:39-42`：
  //   `CALL SOURCE_COM13, 50` —— **再叠一份「7 号（自己扒开）」的账，按 50%**。
  //   `@SOURCE_COM13` 自己第一行是 `CALL VARSET_COMF`（清缓冲）⇒ 它是**独立的一批**，
  //   最后由 `CASE "調教ソース"`（`SETFLAG_EVENT.ERB:3306-3310`）把
  //   `SOURCE:LCOUNT += SOURCE:0:LCOUNT * ARG/100`、`DOWNBASE:体力 += … * ARG/100`
  //   ⇒ 叠的是**整份账的 50%**（含体力/气力），不是某一个槽。
  //   做法：`source7(cid, { snapshot: true })` 只算不落（2026-10-19 拍板 **1A** 抽出的函数）。
  //   ⚠ 位置：在本函数把自己的 `src:8/12` 等**覆写之后**（与 144 的半份层同理）。
  // ============================================================
  const _source7 = id === 147 ? source7_or_null() : null;
  if (_source7) {
    const snap = _source7(cid, { snapshot: true });
    const half = (v) => Math.floor((v * 50) / 100); // ERB 的 `* 50 / 100` 是整数除
    for (const [slot, v] of Object.entries(snap.slots)) {
      if (!v) continue;
      add_src(cid, Number(slot), scale(half(v)));
    }
    add(`deltabase:${cid}:0`, -scale(half(snap.lose[0] || 0)));
    add(`deltabase:${cid}:1`, -scale(half(snap.lose[1] || 0)));
  }

  // —— 扩张：**由经验推导**（AM `FUNCTION_ABL.ERB:731-787`）——
  //   【D1/N2-006】原先传 `size`/`dilate` 进来走本作的进度条 ✗；AM 的 `ABL:尿道拡張`
  //   是经验的**纯函数**（与工具尺寸/抵抗无关 ✓）⇒ 改成推导式、不再传参 ✓。
  //   ⚠ 顺序照 AM：先累加经验、再推导 —— AM 的调用点在 `:33`（`ABL:ARG:尿道拡張 = 尿道拡張の上限(ARG)` ✓）。
  //   ⚠ 装备每回合重跑（`rate !== 100`）**不走这一段** —— AM 的 `CALC "調教ソース"`
  //     不含经验，装备侧的加账在 `EQUIP_COM##_2` 里（见 `equip_com148`）。
  if (rate === 100 && !opts.isUnequip) {
    kill_virgin(cid);
    // 对齐 AM `SETFLAG_EXP.ERB:17-45` & `:355/555/560`：
    //   仅扩张类指令（140-145 尿道性交 / 147 尿道探针 / 148 尿道振动棒插入）
    //   且工具口径 >= 当前尿道扩张LV（resist >= 0）时给予尿道扩张经验；
    //   硬质器具（HARD >= 3，探针/振动棒）额外 +1；146 导管与 139 指插入不走扩张经验。
    const can_dilate = (id >= 140 && id <= 145) || id === 147 || id === 148;
    if (can_dilate && resist >= 0) {
      const hard = HARD_OF_TOOL[id] || 1;
      const gain = resist + (hard >= 3 ? 1 : 0);
      if (gain > 0) add(`exp:${cid}:${E_DILATE}`, gain);
    }
    // 抵抗为正则经验涨得慢（AM :1278 的 EXP_要求等级 的等价近似）—— 指 `尿道経験`(67)
    add(`exp:${cid}:${E_URETHRA}`, resist > 0 ? 1 : 2);
    if (spec.sex) add(`exp:${cid}:${E_URETHRA_SEX}`, 1);
    derive_dilation(cid);
  }
}

/** 首插破「尿道处女」 */
function kill_virgin(cid) {
  if (tal(cid, T_VIRGIN)) set(`talent:${cid}:${T_VIRGIN}`, 0);
}

/**
 * 尿道扩张的**推导**（AM `FUNCTION_ABL.ERB:731-787` 的 `@尿道拡張の上限` 逐条转写）。
 *
 * 【D1/N2-006，2026-10-16 改】原先这里是本作**自己的进度条**机制
 * （`gain = max(1, size − dilate)`、「抵抗越大推进越快」、满了才 +1 ✗）——
 * 与 AM 的机制**完全不同** ✗：AM 的 `ABL:尿道拡張` 是**由经验直接推导**出来的
 * （`:33` `ABL:ARG:尿道拡張 = 尿道拡張の上限(ARG)`），输入只有经验/素质/种族，
 * **与工具尺寸、与抵抗无关** ⇒ 本函数**不再需要 `size`/`resist` 参数** ✓
 * （审计 `N2-006` 的 fix 原话：「参数里不再传 size/resist」）。
 *
 * AM 原文（逐条）：
 * ```erb
 * :743 SELECTCASE EXP:ARG:尿道拡張経験        ; 六档
 *        >=300 → VALUE = 500 + 100*(e-300)/200   >=150 → 400 + 100*(e-150)/150
 *        >=50  → 300 + 100*(e-50)/100            >=20  → 200 + 100*(e-20)/30
 *        >=5   → 100 + 100*(e-5)/15              else  → 100*e/5
 * :758 SELECTCASE EXP:ARG:尿道経験             ; 三档（不足 20 则 VALUE2 保持 0）
 *        >=300 → VALUE2 = 300 + 100*(e-300)/200  >=150 → 200 + 100*(e-150)/150
 *        >=20  → VALUE2 = 100 + 100*(e-20)/130
 * :767 VALUE = MAX(VALUE, VALUE2)
 * :769 SIF PENIS(ARG)        → VALUE += 50
 * :771 SIF TALENT:ARG:拡張適性 → VALUE += 100
 * :774 種族：史莱姆 +100 / 淫魔 +50 / 悪魔 +25
 * :783 VALUE += BASE:ARG:識別番号/1000000%30 - 15      ; 随机補正
 * :785 ABL:ARG:尿道拡張進捗 = VALUE%100
 * :787 RETURNF LIMIT(VALUE/100, 0, 10)
 * ```
 * ⚠ **整数语义照 ERB**：`/` 是**向零截断**（不是 floor ✗）⇒ 这里一律用 `Math.trunc` ✓
 *   （负值下 floor 会差 1 级 ✗ —— 例如 `VALUE = -15` 时 AM 得 0、floor 得 −1）。
 *
 * **缺件（逐条记档）**：
 *   ① `TALENT:拡張適性`（AM 的 `+100`）—— 本作**没有该素质** ✗ ⇒ 该加项未落；
 *   ② 种族条件（史莱姆 +100 / 淫魔 +50 / 悪魔 +25）—— 本作**没有这套种族判定** ✗ ⇒ 未落；
 *   ③ `BASE:識別番号` 的随机補正 `%30 − 15`（±0.15 级）—— 本作**没有 `識別番号` 这个量** ✗
 *      ⇒ 未落（影响仅 ±0.15 级、且对同一角色恒定 ✓，不引入随机性反而更稳定）。
 * **本作追加**（AM 无，保留）：推到 **3 级以上**时给「尿道口弛缓」`tal:331` ✓
 *   —— 这是移植侧原有的行为，AM 的推导式里没有这一段 ✓ ⇒ 保留并在此标注 ✓。
 *
 * @param {number} cid 目标
 */
function derive_dilation(cid) {
  const e1 = exp(cid, E_DILATE); // EXP:尿道拡張経験
  const e2 = exp(cid, E_URETHRA); // EXP:尿道経験

  // ① `EXP:尿道拡張経験` 六档
  let v;
  if (e1 >= 300) v = 500 + Math.trunc((100 * (e1 - 300)) / 200);
  else if (e1 >= 150) v = 400 + Math.trunc((100 * (e1 - 150)) / 150);
  else if (e1 >= 50) v = 300 + Math.trunc((100 * (e1 - 50)) / 100);
  else if (e1 >= 20) v = 200 + Math.trunc((100 * (e1 - 20)) / 30);
  else if (e1 >= 5) v = 100 + Math.trunc((100 * (e1 - 5)) / 15);
  else v = Math.trunc((100 * e1) / 5);

  // ② `EXP:尿道経験` 三档（不足 20 时 VALUE2 保持 0 ✓）
  let v2 = 0;
  if (e2 >= 300) v2 = 300 + Math.trunc((100 * (e2 - 300)) / 200);
  else if (e2 >= 150) v2 = 200 + Math.trunc((100 * (e2 - 150)) / 150);
  else if (e2 >= 20) v2 = 100 + Math.trunc((100 * (e2 - 20)) / 130);

  v = Math.max(v, v2); // ③ `VALUE = MAX(VALUE, VALUE2)`
  if (tal(cid, 121) || tal(cid, 122)) v += 50; // ④ `PENIS(ARG)` → +50
  // ⑤ 缺件① `TALENT:拡張適性` +100 ／ ⑥ 缺件② 种族 ／ ⑦ 缺件③ 識別番号随机補正

  set(`abl:${cid}:${A_PROGRESS}`, v % 100); // ⑧ `ABL:尿道拡張進捗 = VALUE%100`
  const lv = Math.min(Math.max(Math.trunc(v / 100), 0), 10); // ⑨ `LIMIT(VALUE/100, 0, 10)`
  set(`abl:${cid}:${A_DILATE}`, lv);
  // 本作追加（AM 无）：3 级以上给「尿道口弛缓」
  if (lv >= 3) set(`talent:${cid}:${T_LOOSE}`, 1);
}

// ============================================================
// 入口与可用性
// ============================================================

/**
 * 尿道系十条的共用入口。
 * @param {number} id 指令号（139–148）
 * @returns {Promise<number>} 返回 1
 */
/**
 * 口径选择菜单（AM `@SELECT_尿道探针` / `@SELECT_尿道振動棒` 的移植）。
 *
 * == AM 原文（逐档照搬）==
 * **探针**（`COMF151_尿道ブジー.ERB:50-107`）：
 *   `[0] 最大径５mm(尺寸1。吸管大小。新手适用)` 恒可选
 *   `[1] 最大径14mm(尺寸2…中級者向)`  `拡張 > SIZE(塑料吸管)=1 || (>=1 && 受虐)`
 *   `[2] 最大径23mm(尺寸3…上級者向)`  `拡張 > SIZE(指)=2 || (>=2 && 受虐)`
 *   `[3] 最大径32mm(尺寸4…超上級者向)` 前置 `拡張 >= 2`，再 `拡張 > SIZE(短小)=3 || (>=3 && 受虐)`
 *   `[4] 最大径41mm(尺寸5…超々上級者向)` 前置 `拡張 >= 3`，再 `拡張 > SIZE(並根)=4 || (>=4 && 受虐)`
 *   `[99] 查看補充說明`／`[100] 不、再考慮一下吧。`
 *   写回：**`TEQUIP:尿道探针 = RESULT + 1`**（`:105`）
 *
 * **振动棒**（`COMF152_尿道バイブ.ERB:33-70`）：
 *   `[0] 尿道拉珠(尺寸2)`／`[1] 细窄型振動棒(尺寸3。初心者厳禁)` —— 无门槛
 *   `[2] 普通的振動棒(尺寸4。上級者専用)`    `拡張 > SIZE(短小)=3 || (>=3 && 受虐)`
 *   `[3] 大号振動棒(尺寸5。超上級者専用)`    `拡張 > SIZE(並根)=4 || (>=4 && 受虐)`
 *   `[4] 巨根型振動棒(尺寸6。面向无法回頭的人)` `拡張 > SIZE(巨根)=6 || (>=6 && 受虐)`
 *   `[100] 不、再考慮一下吧。`
 *   写回：**`TEQUIP:尿道振動棒 = RESULT + 2`**（`:68`）
 *
 * == 移植口径 ==
 * `ABL:尿道拡張` → 本作 `abl:18`（本表已有）。
 * `ABL:受虐属性` → **本作 `abl:21`（抖M气质）** —— ⚠ 两边号**错开一位**
 *   （AM 20 受虐属性 / 21 施虐属性；本作 20 抖S气质 / 21 抖M气质），已核 `yml/Abl.yml:34-37`。
 * `SIZE(...)` → 本模块的 `SIZE_TABLE`。
 *
 * @param {number} id 147（探针）或 148（振动棒）
 * @param {number} cid 目标
 * @returns {Promise<number>} 口径（探针 1-5 / 振动棒 2-6）；**0 = 玩家取消**
 */
async function pick_caliber(id, cid) {
  const dilate = abl(cid, A_DILATE);
  const maso = abl(cid, A_MASOCHISM); // 本作 `abl:21 抖M气质` ←→ AM `ABL:20 受虐属性`
  const is_player = cid === era_flag.player;
  /** AM 的「扩张够（>）或者 差一档但带受虐」 */
  const ok = (need) => dilate > need || (dilate >= need && maso > 0);
  const base = id === 147 ? 1 : 2; // 写回偏移：探针 +1、振动棒 +2

  /** 档位表：[显示名, 前置(可 null), 该档需要超过的 SIZE] */
  const rows =
    id === 147
      ? [
          ['最大径5mm（尺寸1。吸管大小。新手适用）', null, null],
          ['最大径14mm（尺寸2。手指粗细。中级者向）', null, SIZE_TABLE.吸管],
          ['最大径23mm（尺寸3。进阶适用）', null, SIZE_TABLE.指],
          ['最大径32mm（尺寸4。平均阴茎粗细。老手适用）', SIZE_TABLE.指, SIZE_TABLE.短小],
          ['最大径41mm（尺寸5。大阴茎的粗细。超老手适用）', SIZE_TABLE.短小, SIZE_TABLE.並根],
        ]
      : [
          ['尿道拉珠（尺寸2）', null, null],
          ['细窄型振动棒（尺寸3。初心者严禁）', null, null],
          ['普通的振动棒（尺寸4。上级者专用）', null, SIZE_TABLE.短小],
          ['大号振动棒（尺寸5。超上级者专用）', null, SIZE_TABLE.並根],
          ['巨根型振动棒（尺寸6。面向无法回头的人）', null, SIZE_TABLE.巨根],
        ];

  const avail = rows.map(([, pre, need]) => (pre !== null && dilate < pre ? false : need === null ? true : ok(need)));

  const progress = abl(cid, A_PROGRESS);
  for (;;) {
    era.drawLine();
    era.print(
      id === 147
        ? `${is_player ? '……希望被使用什么直径的尿道探针？' : '要选用什么直径的尿道探针？'}（当前尿道扩张 Lv.${dilate}，进度 ${progress}%）`
        : `${is_player ? '想被用哪种玩具呢？' : '要使用哪种玩具？'}（当前尿道扩张 Lv.${dilate}）`,
    );
    for (let i = 0; i < rows.length; i += 1) {
      const pre = rows[i][1];
      if (id === 147 && pre !== null && dilate < pre) continue; // 对齐 AM COMF151:69,76 前置未达不展示
      if (avail[i]) era.printButton(`${rows[i][0]}`, i);
      else era.print(`　[×] ${rows[i][0]}`); // 灰色不可选（AM 用 PRINTSTRL 暗灰色）
    }
    if (id === 147) era.printButton('查看补充说明', 99);
    era.printButton('不、再考虑一下吧。', 100);
    era.drawLine();

    const result = await era.input();
    if (result === 100) return 0; // 取消 ⇒ 指令中止
    if (result === 99 && id === 147) {
      era.drawLine();
      era.print('□ 补充说明 □');
      era.print('在对尿道进行扩张的时候，如果具有[扩张适性]的话会更容易出现进展。');
      era.print('其余的对于扩张并没有直接影响的素质中、如果有[倒错的]就可以抑制厌恶。');
      era.print('尿道产生的快感与尿道感觉是相互依存的……比如、在初期疼痛感很强的时候几乎不可能获得快感。');
      era.print('随着经验的累积、痛苦会减少、习惯被玩弄尿道之后就没问题了。');
      era.print('积累了因为玩弄尿道而绝顶的经验之后、[尿道性感]特质就可觉醒。');
      era.print('[尿道性感]没有的话基本上没有办法执行舒服的调教、快一点取得比较好。');
      era.drawLine();
      await era.waitAnyKey();
      continue;
    }
    if (typeof result === 'number' && result >= 0 && result < rows.length && avail[result]) {
      return result + base; // AM：探针 `RESULT + 1`、振动棒 `RESULT + 2`
    }
    // 其余输入（点了灰档/白名单外）⇒ 重画
  }
}

/**
 * AM `@FLAG_COM15`（`COMF15_尿道指挿入れ.ERB:16-29`）—— **139 的污渍账**（2026-10-18 补件）。
 *
 * 本作原先整族**一条 stain 都不写**（grep `stain` 在本文件只命中注释）⇒ 这一层污渍不存在：
 * 「被指插尿道」在 AM 会把**尿**留在对象的 Ｐ 或 Ｖ 上、以及**调教者的手上**，
 * 之后按污垢判定的指令（舔阴/接吻/实行值扣分…）会跟着变（`COM_ORDER_STAIN` 那一路）。
 *
 * AM 原文逐条与落点：
 *   `:17 CALL SETFLAG, "尿道性感フラグ", TARGET` —— 本作**不造该旗标**（`source-check.js`
 *        已用等价判据落了「尿道性感的授予」那条派生 ✓，前轮记档）
 *   `:19-23 IF PENIS(TARGET) → SET_STAIN "Ｐ","尿" ELSE SET_STAIN "Ｖ","尿"` —— **本条落地**：
 *        `PENIS(ARG)` 的真身是 `TALENT:扶她 || TALENT:男性`（`FUNCTION_COM.ERB:905-908`）
 *        ⇒ 本作 `tal(cid,121) || tal(cid,122)`（与本文件 `tool_size` 的判法一致 ✓）
 *   `:24 CALL SET_STAIN, "手", "尿", PLAYER` —— **本条落地**（本作 `stain:1` = 手，见 `STAIN_HAND` 注）
 *   `:26-27 SIF CHECK_CLO("Ｖ露出") == 0 && INSERT("挿入") == 0 → SETFLAG_CLO …` —— ⛔ 未落：
 *        本作**没有服装位粒度**（`SETFLAG_CLO` 全库零命中，前轮已记档）
 *   `:28-29 SIF TEQUIP:尿道振動棒 → CALL FLAG_COM152, 130` —— 未落（属 148 的装备链那片；
 *        本片的 `equip_com148` 只落了 EQUIP 侧的 30% 支）
 *
 * @param {number} cid 目标
 */
function urethra_stain_flag(cid, include_hand = false) {
  const player = era_flag.player;
  const has_penis = !!(tal(cid, 121) || tal(cid, 122)); // AM `PENIS(TARGET)`
  const place = has_penis ? STAIN_PENIS : STAIN_VAGINA; // "Ｐ" / "Ｖ"
  set(`stain:${cid}:${place}`, (get(`stain:${cid}:${place}`) || 0) | STAIN_BIT_URINE);
  if (include_hand) {
    set(
      `stain:${player}:${STAIN_HAND}`,
      (get(`stain:${player}:${STAIN_HAND}`) || 0) | STAIN_BIT_URINE,
    );
  }
}

async function urethra_action(id) {
  const spec = URETHRA_BASE[id];
  const cid = era_flag.target;
  clear_urethra_unequip();

  const needs_penis = spec.size === '阴茎';
  if (needs_penis && !(await confirm_condom())) return 0;

  // 147 尿道探针（AM COM151）：单回合扩张指令，先选口径再打地文与结算；回合末由 train-loop 清零 tequip:147
  if (id === 147) {
    const caliber = await pick_caliber(147, cid);
    if (caliber === 0) return 0; // 取消 ⇒ 指令中止（AM TFLAG:指令中止 = 1）
    set(`tequip:${cid}:147`, caliber);
    era.print(spec.label);
    await train_message_b();
    urethra_stain_flag(cid, false); // AM @FLAG_COM151
    urethra_common_source(cid, 147, 100);
    return 1;
  }

  // 146 尿道导管（AM COM149）：持续装备开关，严格区分装载与卸除
  if (id === 146) {
    if (tq(cid, 146)) {
      // 卸除分支：标记卸除瞬态 → 打拔出地文 → 清装着位 → 轻度收尾源值（不破处/不涨扩张经验）
      set_urethra_unequip(cid, 146, 1);
      era.print(spec.label);
      await train_message_b();
      set(`tequip:${cid}:146`, 0);
      urethra_common_source(cid, 146, 30, { isUnequip: true });
      return 1;
    }
    // 装载分支：打插入地文 → 置装着位 → AM @FLAG_COM149（尿渍/清利尿剂/清尿意/放尿经验+1）→ 源计算
    era.print(spec.label);
    await train_message_b();
    set(`tequip:${cid}:146`, 1);
    urethra_stain_flag(cid, false);
    set(`tequip:${cid}:22`, 0); // AM COMF149:35 利尿剂效果消失
    set(`base:${cid}:11`, 0); // AM COMF149:37 主动导流排空尿意
    add(`exp:${cid}:31`, 1); // AM COMF149:42 放尿经验 +1
    urethra_common_source(cid, 146, 100);
    return 1;
  }

  // 148 尿道振动棒（AM COM152）：持续装备开关，装载先选口径再打地文，卸除保留口径打拔出地文并走 30% 源值
  if (id === 148) {
    if (tq(cid, 148)) {
      const prev_caliber = tq(cid, 148);
      set_urethra_unequip(cid, 148, prev_caliber);
      era.print(spec.label);
      await train_message_b();
      // AM COMF152:97,100 拔出时按尿道扩张度消耗尿意（-2000 / -500）
      const u_cur = get(`base:${cid}:11`);
      const u_drop = abl(cid, A_DILATE) >= SIZE_TABLE.较大 ? 2000 : 500;
      set(`base:${cid}:11`, Math.max(0, u_cur - u_drop));
      urethra_common_source(cid, 148, 30, {
        isUnequip: true,
        caliberOverride: prev_caliber,
      });
      set(`tequip:${cid}:148`, 0);
      return 1;
    }
    const caliber = await pick_caliber(148, cid);
    if (caliber === 0) return 0;
    set(`tequip:${cid}:148`, caliber);
    era.print(spec.label);
    await train_message_b();
    urethra_stain_flag(cid, false);
    urethra_common_source(cid, 148, 100);
    return 1;
  }

  // 139 手指插入尿道（AM COM15）：若尿道振动棒装着中，改为抽插操纵振动棒（130% 振动棒源值）
  if (id === 139) {
    era.print(spec.label);
    await train_message_b();
    urethra_stain_flag(cid, true);
    if (tq(cid, 148)) {
      urethra_common_source(cid, 148, 130);
    } else {
      urethra_common_source(cid, 139, 100);
    }
    return 1;
  }

  // 140–145 尿道六体位
  era.print(spec.label);
  await train_message_b();
  urethra_stain_flag(cid, false);
  urethra_common_source(cid, id, 100);
  return 1;
}

/**
 * 尿道系十条的共用可用性。
 *
 * 门序对照 AM 的 `@COM_ABLE15/149/151/152`：
 * 爱抚滤镜/放置/互斥装备 → 持道具 → 需阴茎 → **扩张门槛**。
 *
 * **扩张门槛照抄 AM 的语义**：`SIF ABL:尿道拡張 <= SIZE(工具) → RETURN 0`，
 * 即「扩张必须**大于**工具尺寸」才塞得进。AM 只在 15（指）与 152（振动棒）
 * 两处设了这个门；149（导管）与 83（尿道挿入）只有 `COMABLE_DEF` 的通用门。
 *
 * @param {number} id 指令号
 * @returns {number} 1 可用 / 0 不可用
 */
// 各尿道指令对应的 AM `@COM_ORDER_COM###` 号（实行值门）：
//   145→88、146→149、147→151、148→152（带门的只有这四条，83-87 无）。
//   【2026-10-24 拍板 1A】这道门已从 able 挪到**执行前**
//   （`exec-value-extra.js` 的 `EXTRA_EXEC_GATES`，按钮亮、点下去看算式），
//   146/148 的「已装着再点＝拔出」豁免也随迁。AM 号对照依据见
//   `URETHRA_BASE` 的 `@COM_ABLE` 注释：140→83 … 145→88。
//   早先整类漏读（把 `COM_ORDER_COM###` 误判成「指令顺序限制」），
//   详见 `com-order-com.js` 头注与 `开发交接.md` §9.5b。

async function urethra_able(id) {
  const spec = URETHRA_BASE[id];
  const cid = era_flag.target;
  const player = era_flag.player;

  // 已装着 146 尿道导管 / 148 尿道振动棒时始终允许拔出，不得被过滤器/库存/扩张/场景门锁死
  if ((id === 146 && tq(cid, 146)) || (id === 148 && tq(cid, 148))) return 1;

  if (get('flag:25') & 1) return deny('爱抚系规则过滤开着'); // 爱抚系滤镜
  if (tq(cid, 55)) return deny('对方正在放置玩法中'); // 放置PLAY
  if (tq(cid, 88)) return deny('对方正在使役玩法中'); // 使役PLAY
  if (tq(cid, 89)) return deny('对方正在兽奸玩法中'); // 兽奸PLAY
  if (tq(cid, 90)) return deny('乳房里已经插着东西'); // 乳房插入
  if (tq(cid, 146) && id !== 146) return deny('尿道里已经插着导管'); // 尿道导管使用中
  if (tq(cid, 148) && id !== 148 && id !== 139) return deny('尿道里已经插着振动棒'); // 尿道振动棒使用中（AM COM15 允许抽插已装振动棒）
  if (spec.item && get(`item:${spec.item}`) === 0) return deny('手上没有需要的道具'); // 需持道具
  if (
    spec.size === '阴茎' &&
    !tal(player, 121) &&
    !tal(player, 122) &&
    get(`item:${I_PBAND}`) === 0
  )
    return deny('你身上没有能插入的东西'); // 需男人 / 扶她 / 阴茎带
  // ─────────────────────────────────────────────────────────────
  // 扩张门。
  //
  // ⚠ **2026-10-16 修正（操作者实机报的缺陷）**：早先这里只给 139 与 148 加门，
  //   注释还写着「AM 只在 15 与 152 两处设了这个门」—— **那是读漏了** ✗。
  //   AM 把这道门放在 **`COMABLE_DEF.ERB` 的 `CASE 83 TO 88`（:180-207）** 里，
  //   即**整族尿道插入（本模块的 140–145）都要过它**：
  //
  //     :193  `SIF ABL:尿道拡張 < SIZE("阴茎", PLAYER) → RETURNF 1`（拒）
  //
  //   而 `FUNCTION_ABL.ERB:728` 写明「**普通の女性なら尿道拡張尺寸は0**」——
  //   普通女性的扩张上限就是 0，永远小于 `SIZE(阴茎)`（女性视为 4）
  //   ⇒ AM 的设计意图是：**必须先用 指(15/139) → 导管(149/146) → 探针(151/147)
  //   把尿道开发出来，阴茎系的六个体位（83-88 / 140-145）才用得了**。
  //   移植侧整类漏掉这道门 ⇒ **初次调教就能直上尿道骑乘位等体位系**，
  //   正是操作者报的现象。
  //
  // 逐条对 AM（只落实移植侧**确实有等价物**的门；无等价物的在下面注明并跳过）：
  //   :193  `ABL:尿道拡張 <  SIZE("阴茎", PLAYER)` → 拒　　　　　　　✅ 已落实
  //   :212  `@COM_ABLE15`：`ABL:尿道拡張 <= SIZE("指", PLAYER)` → 拒　✅（139，本来就对）
  //   :365  `@COM_ABLE152`：`ABL:尿道拡張 <= SIZE("指")` → 拒　　　　✅（148，见下）
  //   :182  `PENIS(PLAYER)==0 && COND("假阳具")==0` → 拒　　　　　　　✅（已有的玩家侧检查）
  //   :186  `!CHECK_CLO("Ｖ露出可")` → 拒　　　　　　　　　　　　　　✅（= 已有的 not_exposed）
  //   :189  `TEQUIP:PLAYER:导管 || TEQUIP:导管 || TEQUIP:尿道振動棒` ✅（已有的互斥检查）
  //   :196  `SYSFLAG("調教中")==0 && 拡張+1 < SIZE` → 拒　　　　　　　⛔ 跳过：移植侧无「調教中」等价物
  //   :199-200 `TEQUIP:推倒 && TALENT:恋慕==0 && 拡張+1 < SIZE` → 拒　✅ **已落实（见下）**
  //   :202-206 `TEQUIP:推倒` 的恍惚 / 脫力 两道（各搭 `FIRSTCOMS("尿道挿入")`）
  //        　⛔ 跳过：移植侧无 `STATE("恍惚"/"脫力")` 与 `FIRSTCOMS` 等价物
  //   :184-190 的 `@COM_ABLE84/86/87`：`PENIS(TARGET)` → 拒　　　　　✅ 已落实（141/143/144）
  //   :302  `@COM_ABLE85` 的体位门（`INSERT("挿入")==0 || 正常位 || 開脚屈曲位`）
  //        　⛔ 跳过：移植侧没有 `INSERT()` 那套「当前插入体位」状态
  //
  // ⚠ **2026-10-16 修（⑦ DEF-199）**：原先这里写「`:198-206` 的三道 ⛔ 跳过：**移植侧 `推倒` 不是 TEQUIP**」
  //   —— **那条前提是错的** ✗：移植侧的「被推倒」状态就是 **`tequip:158`**
  //   （`com-pushdown.js:15-16` 明写「`TEQUIP` 下标 = 指令号（本项目惯例），故「被推倒」状态是
  //   `tequip:158`；对应 AM 的 `TEQUIP:推倒`」；`DEF-140` 的验证者订正也确认「移植侧对应 `tequip:158`」）。
  //   ⇒ `:199-200` **是可移植的**，已补；只剩恍惚/脫力那两道真缺件。
  // ─────────────────────────────────────────────────────────────
  const dilate = abl(cid, A_DILATE);

  // AM `COMABLE_DEF.ERB:199-200`（**推倒时的整族追加门**，⑦ DEF-199）：
  //     `IF TEQUIP:推倒`
  //         `SIF TALENT:恋慕 == 0 && ABL:尿道拡張 + 1 < SIZE("阴茎", PLAYER) → RETURNF 1`（拒）
  //   语义：**被推倒时，若对象并不爱慕你、而她的尿道又还没扩到接近你的尺寸，她不会主动接受**。
  //   `TALENT:恋慕` → 本作 **`talent:85`**（本作名「爱慕」；`event-endcheck.js:187` 也是拿 85 当恋慕线）。
  if (id >= 140 && id <= 145 && tq(cid, 158) && !tal(cid, T_LOVE) && dilate + 1 < tool_size(cid, id)) {
    return deny('被推倒时她不肯主动承受');
  }

  // 139（AM 15）：扩张必须**大于**手指尺寸才塞得进 —— 这一条移植侧本来就对，保持
  if (id === 139 && dilate <= SIZE_TABLE.指) return deny('尿道还没扩张到能进手指');

  // 140–145（AM 83–88）：整族都要过「扩张 >= 阴茎尺寸」（AM :193）
  if (id >= 140 && id <= 145) {
    if (dilate < tool_size(cid, id)) return deny('尿道还没扩张到能容下它'); // = SIZE("阴茎", PLAYER)
    // AM `@COM_ABLE84/85/86/87/88`：`SIF PENIS(TARGET) → RETURN 0`
    //   —— 目标是男性/扶她时，这几个体位的插入方向不成立。
    //   判定用与玩家侧同一套标记（**`talent:121 扶她` / `talent:122 男人`**），保持口径一致。
    //   ⚠ 2026-10-16 订正：本注释原先写成「121 男人 / 122 扶她」，**写反了** ✗。
    //     全库实测（`chara-family.js:25`、`chara-name.js:125`、`chara-self-call.js:291`、
    //     `dungeon-town.js:708-709` 等 5 处）一致为 **`121 = 扶她`、`122 = 男人`**。
    //     本行的**逻辑是对的**（两个都判、与顺序无关），错的只是这段文字。
    //
    // ⚠ **2026-10-16 补（⑦ A2-ABLE85-01 / A2-ABLE88-01）**：原先白名单只有
    //   `141(AM84) / 143(AM86) / 144(AM87)` ✗ —— 而 AM 的 `85`（本作 **142**）
    //   在 `COMF85` 里也有这道门（审计原文：「AM 85 在通用门之外有 `SIF PENIS(TARGET) → RETURN 0`
    //   （AM 文件 `:296-297`）」），AM 的 `88`（本作 **145**）同样有（`:331-332`）。
    //   两条原先都走不到 ⇒ 已补进白名单。
    if ((id === 141 || id === 142 || id === 143 || id === 144 || id === 145) && (tal(cid, 121) || tal(cid, 122))) {
      return deny('对方也有那个，插不进去');
    }
  }

  // 148（AM 152）：`ABL:尿道拡張 <= SIZE("指")` —— ⚠ AM 判的是**手指尺寸**（固定 2）。
  //   早先移植侧写的是 tool_size(cid, 148)（读振动棒存值 1-10）⇒ 比 AM **更严**、且与 AM 不符，已改正。
  if (id === 148 && dilate <= SIZE_TABLE.指) return deny('尿道还太窄，塞不进去');

  // AM `@COM_ABLE88`（本模块 **145 尿道骑乘位**）的**推倒专属**两道（`COMABLE_060_089_セックス.ERB:333-341`）：
  //     `IF TEQUIP:推倒`
  //         `SIF EXP:尿道経験 < 50 && TALENT:尿道性感 == 0 → RETURN 0`
  //         `SIF TALENT:尿道狂 == 0 && EXP:尿道性交経験 < 20 → RETURN 0`
  //     `ENDIF`
  //   ⇒ 语义：**被推倒时要她自己骑上来，除非尿道已经开发够（经验 50 或已有尿道性感），
  //     否则还得有尿道狂素质 + 20 点尿道性交经验**。
  //   号对照：`EXP:尿道経験`→`exp:67`、`EXP:尿道性交経験`→`exp:68`、
  //   `TALENT:尿道性感`→`tal(332)`、`TALENT:尿道狂`→`tal(334)`（本文件顶部常量）。
  if (id === 145 && tq(cid, 158)) {
    if (exp(cid, E_URETHRA) < 50 && !tal(cid, T_SENSITIVE)) return deny('尿道还没开发到能自己动');
    if (!tal(cid, T_MANIA) && exp(cid, E_URETHRA_SEX) < 20) return deny('她还不习惯尿道的性交');
  }

  // AM `@COM_ABLE149/151/152`：`SIF TEQUIP:导管 RETURN 1` / `SIF TEQUIP:尿道振動棒 RETURN 1`
  //   —— **已装着时可直接再选（＝拔出）**，这一支优先于下面的服装门与扩张门。
  if (id === 146 && tq(cid, 146)) return 1;
  if (id === 148 && tq(cid, 148)) return 1;
  // AM `@COM_ABLE15/83-88/149/151/152` 与通用门 L180-207：
  //   `!CHECK_CLO("Ｖ露出可") → 拒`。移植侧等价 = 魔王 `COMABLE.ERB:52-54`
  //   的 `(CFLAG:40 & 17) && FLAG:37`（见 `play-limit.js` 的 `not_exposed`）。
  if (not_exposed(cid)) return deny('私处被衣物遮着不能露');
  // 实行值门（145/146/147/148）已挪执行前（2026-10-24 拍板 1A），
  //   见 `exec-value-extra.js` 的 `EXTRA_EXEC_GATES`。
  return 1;
}

// ============================================================
// 通用口上（TRAIN_MESSAGE_B 层）
// ============================================================

/** 各条的专有句（AM `@TRAIN_MESSAGE_COMxx` 的主干译写） */
const URETHRA_TEXT = {
  139: {
    open: (t) => `将指尖抵住${t}的尿道口、`,
    tail: (t) =>
      `尿道用指尖插入直到根部，轻柔而缓慢的进出抽插地持续刺激着……${t}的尿道、正被一点点开发成另一个性器。`,
  },
  140: {
    open: (t) => `用手指将${t}的阴部扒开展示着，将阴茎对准那处孔洞、`,
    tail: (t) =>
      `阴茎贯穿了${t}的尿道、将原本不可能被侵犯的地方当做狭窄的肉穴般抽插着……`,
  },
  141: {
    open: (t) => `让满脸嫌恶的${t}四肢着地趴跪下来、将阴茎对准其后方的尿道口、`,
    tail: (t) => `从背后贯穿了${t}的尿道、将她的身体按在下面持续地侵犯着……`,
  },
  142: {
    open: (t) =>
      `将${t}的身体翻转过来、做出将淫穴向上羞耻展示的姿势、将阴茎向尿道、`,
    tail: (t) => `以最深处为目标猛烈的冲击着……${t}的尿道被撑成了另一个性器。`,
  },
  143: {
    open: (t) => `从${t}的正面相互拥抱、让尿道将阴茎紧紧包裹并吮吸起来、`,
    tail: (t) => `一边激烈地摇晃腰肢一边将${t}的尿道蹂躏着……`,
  },
  144: {
    open: (t) => `让${t}将身体倚靠过来、然后用尿道将阴茎、`,
    tail: (t) =>
      `将迫不及待的阴茎慢慢容纳、贯穿……同时将双腿像是展示一样大大地张开着。`,
  },
  145: {
    open: (t) => `命令${t}跨坐上来、让阴茎与自己的尿道对准、`,
    tail: (t) =>
      `沉下腰肢、用完全化作性器的肉穴将阴茎吞下……${t}被迫用自己的重量将它吞到最深处。`,
  },
  146: {
    open: (t) => `将${t}的阴部拨开、将涂上润滑凝胶的导管慢慢插入尿道口、`,
    tail: () =>
      `导管的顶端被推到膀胱的位置，因插入而绷紧的尿道稍稍放松，导管内金黄的尿液涓涓流出……`,
  },
  147: {
    open: (t) => `将${t}的尿道用涂上了润滑凝胶的金属探针插入、`,
    tail: () =>
      `强烈地抵抗着的小小孔洞，在金属材质的扩张探针的作用下，缓慢而切实地向另一个性器推进着……`,
  },
  148: {
    open: (t) => `将${t}的尿道用力地、毫不留情地塞满了、`,
    tail: () =>
      `被强硬地扩张到几乎要裂开的程度，但终究将尿道振动棒勉强地吞入体内……`,
  },
};

/**
 * 尿道系共用的口上骨架。
 *
 * 对象反应按 AM 的五轴模型择一：**未开发（有尿道处女）→ 挣扎；抵抗为正 →
 * 被硬撑开；已有尿道性感/尿道狂 → 主动收缩迎合；否则 → 被异常快感迷惑**。
 * 保持 AM 的「一句连写」（拼成一条字符串一次 print）。
 *
 * @param {number} id 指令号
 */
async function urethra_message(id) {
  const cid = era_flag.target;
  const player = era_flag.player;
  const text = URETHRA_TEXT[id];
  const dilate = abl(cid, A_DILATE);
  const t = target_name();
  const p = player_name();
  const has_penis = !!(tal(cid, 121) || tal(cid, 122));

  // —— 146 尿道导管：对齐 AM @TRAIN_MESSAGE_COM149（严格区分装载/卸除）——
  if (id === 146) {
    if (is_urethra_unequip_turn(cid, 146) || tq(cid, 146)) {
      era.print(`从${t}的尿道中慎重小心地拔出了导尿管……`);
      return;
    }
    if (has_penis) {
      era.print(`${p}将${t}的阴茎紧紧固定住后，用指尖微微扩宽尿道口，将涂上润滑凝胶的导管慢慢插入了……`);
      era.print('大约插入了20cm长度的导管。');
    } else {
      era.print(`${p}将${t}饱满的阴唇拨开，将露出的尿道口微微拓宽后，将涂上润滑凝胶的导管慢慢插入了……`);
    }
    era.print('导管的顶端被推到膀胱的位置，因插入而绷紧的尿道稍稍放松，导管内金黄的尿液涓涓流出……');
    return;
  }

  // —— 148 尿道振动棒：对齐 AM @TRAIN_MESSAGE_COM152（区分卸除与口径分档装载）——
  if (id === 148) {
    if (is_urethra_unequip_turn(cid, 148)) {
      const caliber = get_urethra_unequip().caliber || tq(cid, 148) || 2;
      if (caliber <= SIZE_TABLE.指) {
        era.print(`从${t}的尿道口将尿道拉珠气势十足地一口气拔出了。`);
      } else {
        const vibe_desc =
          caliber >= SIZE_TABLE.巨根
            ? '常规而言最为粗壮的振动棒'
            : caliber >= SIZE_TABLE.较大
              ? '粗大的振动棒'
              : caliber >= SIZE_TABLE.並根
                ? '尿道振动棒'
                : '细小振动棒';
        const rough = abl(player, 20) >= 3 && !tq(cid, 158) ? '猛地' : '';
        era.print(`从${t}的尿道口中，${vibe_desc}被${rough}拔出了。`);
        if (dilate >= SIZE_TABLE.较大) {
          era.print(`……${t}的尿道口欲求不满地张合着，从没能彻底闭上的腔口中，浑浊的尿液滴滴答答地流了下来。`);
        } else {
          era.print(`……${t}的尿道在扩张的影响下稍稍松弛了一些，在振动棒抽出之时也带出了一点点尿液。`);
        }
      }
      return;
    }

    const caliber = Math.max(tq(cid, 148), 2);
    const resist = caliber - dilate;
    const is_beads = caliber <= SIZE_TABLE.指;
    const vibe_desc = is_beads
      ? '尿道拉珠'
      : caliber >= SIZE_TABLE.巨根
        ? '常规而言最为粗壮的振动棒'
        : caliber >= SIZE_TABLE.较大
          ? '粗大的尿道振动棒'
          : caliber >= SIZE_TABLE.並根
            ? '尿道振动棒'
            : '细窄型尿道振动棒';
    if (is_beads) {
      era.print(`${p}将${t}的尿道用一粒粒分开的尿道拉珠填满了。`);
    } else if (resist > 0) {
      era.print(`${p}将${t}的尿道用${vibe_desc}用力地、毫不留情地塞满了……`);
    } else {
      era.print(`${p}将${vibe_desc}顺着${t}的尿道缓缓送入深处……`);
    }
    const react =
      exp(cid, E_URETHRA) === 0
        ? '对于器具带来的刺激还不习惯，尿道本能地紧绷着，表现出强烈的反抗……'
        : resist > 0
          ? '被强硬地扩张到几乎要裂开的程度，但终究将异物勉强地吞入体内……'
          : tal(cid, T_MANIA) || tal(cid, T_SENSITIVE)
            ? '已经习惯了的尿道贪婪地收缩着，将它一路吞到膀胱内壁为止……'
            : '因尿道深处传来的异常震动与快感而迷惑着……';
    era.print(react);
    era.print(`（${vibe_desc}/口径${caliber}）`);
    return;
  }

  // —— 147 尿道探针：对齐 AM @TRAIN_MESSAGE_COM151（真实口径与 mm 换算 + 扩张临界提示）——
  if (id === 147) {
    const caliber = Math.max(tq(cid, 147), 1);
    const mm = caliber * 9 - 4; // AM FUNCTION_COM.ERB:3899 5/14/23/32/41mm
    const resist = caliber - dilate;
    const relaxed = (tq(cid, T_RELAXANT) & 2) !== 0;
    const hole = relaxed ? '因为药物而松弛下来的尿道' : has_penis ? '阴茎铃口' : '尿道';
    let insert_line;
    if (caliber <= SIZE_TABLE.吸管) {
      insert_line = `用涂上了润滑凝胶的最大径${mm}mm探针插入了。`;
    } else if (caliber === SIZE_TABLE.指) {
      insert_line = `用手指粗细的${mm}mm探针插入了。`;
    } else if (caliber === SIZE_TABLE.短小) {
      insert_line = `用已经可以说是较细阳具直径的${mm}mm探针插入了。`;
    } else if (caliber === SIZE_TABLE.並根) {
      insert_line = `用一般情况下根本不可能进入的最粗的${mm}mm探针插入了。`;
    } else {
      insert_line = `将直径${mm}mm的光滑金属制阳具插入了。`;
    }
    era.print(`${p}对着${t}的${hole}，${insert_line}`);

    const progress = abl(cid, A_PROGRESS);
    if (progress >= 80 && caliber > dilate) {
      if (dilate === SIZE_TABLE.吸管) {
        era.print(`……${t}的尿道被粗大的探针扩张了。在尿道回缩之前，手指粗细的东西也许也能接受了吧……`);
      } else if (dilate === SIZE_TABLE.指 || dilate === SIZE_TABLE.短小) {
        era.print(`……${t}的尿道似乎已经被扩张得相当松弛了。或许再努力一下，就连普通粗细的男性器也能接受了吧……`);
      } else if (dilate >= SIZE_TABLE.並根) {
        era.print(`……${t}的尿道已经完全化作另一个大张着的肉穴。现在恐怕就连性行为也能直接进行了吧……`);
      }
    } else if (exp(cid, E_URETHRA) === 0 && exp(cid, E_DILATE) === 0) {
      if (resist > 0) {
        era.print('扩张探针相对尿道略显粗大，但光滑的金属小棒无视尿道括约肌的抵抗，在排尿孔中开拓通道使其适应粗度……');
      } else {
        era.print(
          has_penis
            ? `虽是初次操作略显生疏，但是${t}的尿道还是将侵入的金属小棒一直接受到抵达阴茎根部为止……`
            : `虽是初次操作略显生疏，但是${t}的尿道还是将侵入的金属小棒一直接受到抵达膀胱为止……`,
        );
      }
    } else if (resist > 0) {
      era.print(
        tal(cid, T_MANIA) || tal(cid, T_SENSITIVE)
          ? `已经作为性器觉醒的${t}的尿道毫无反抗之意地接纳了粗大的金属棒，顺从地被反复撑开柔软的肉襞……`
          : '强烈地抵抗着的小小孔洞，在金属材质的扩张探针作用下，缓慢而切实地被撑开着……',
      );
    } else {
      era.print(
        tal(cid, T_MANIA) || tal(cid, T_SENSITIVE)
          ? `${t}在尿道被探针肆意进出的同时，因下体传来的快感而颤抖着腰肢，尽情享受着这份异常的快乐……`
          : `光滑的金属棒顺畅地滑入${t}的尿道深处，在敏感粘膜被来回刮擦的同时将这份异样的感触铭刻下来……`,
      );
    }
    const desc =
      caliber >= SIZE_TABLE.较大
        ? '粗得几乎不可能塞进去的金属探针'
        : caliber >= SIZE_TABLE.並根
          ? '粗大的尿道探针'
          : caliber >= SIZE_TABLE.短小
            ? '中粗尿道探针'
            : caliber === SIZE_TABLE.指
              ? '手指粗细的尿道探针'
              : '细小的尿道探针';
    era.print(`（${desc}/口径${caliber}·最大径${mm}mm）`);
    return;
  }

  // —— 139 手指插入尿道：若尿道振动棒装着中，改为抽插振动棒（对齐 AM COMF15:52-97）——
  if (id === 139 && tq(cid, 148)) {
    const vibe_size = tq(cid, 148);
    if (vibe_size >= SIZE_TABLE.较大) {
      era.print(`${p}握住顶着${t}膀胱深处的粗大振动棒，毫不顾忌地前后抽插着……`);
    } else {
      era.print(`${p}握住牢牢嵌在${t}尿道中激烈震动的振动棒，反复抽插并旋转刺激着内壁……`);
    }
    const react = tal(cid, T_MANIA)
      ? `${t}完全化作尿道快感的俘虏，在剧烈震动中尽情享受着异常的快乐……`
      : tal(cid, T_SENSITIVE)
        ? `${t}用被教育成性器官的尿道将快感全数接下，忍不住漏出细碎的娇喘……`
        : `${t}紧皱着眉头，忍耐着尿道深处传来的强烈震动与胀痛……`;
    era.print(react);
    return;
  }

  // —— 139（空穴）与 140–145 尿道六体位 ——
  const resist = tool_size(cid, id) - dilate;
  const react = exp(cid, E_URETHRA) === 0
    ? '本能地紧绷着，表现出强烈的反抗心……'
    : resist > 0
      ? '强烈地抵抗着的小小孔洞，缓慢而切实地被撑开……'
      : tal(cid, T_MANIA) || tal(cid, T_SENSITIVE)
        ? '已经习惯了的尿道贪婪地收缩着，将它含得更紧……'
        : '因尿道所传来的异常快感而迷惑着……';

  era.print(`${p}${text.open(t)}${react}`);
  if (text.tail) era.print(text.tail(t));
}

// ============================================================
// 十条指令真身
// ============================================================

async function com139() {
  return urethra_action(139);
}
async function com140() {
  return urethra_action(140);
}
async function com141() {
  return urethra_action(141);
}
async function com142() {
  return urethra_action(142);
}
async function com143() {
  return urethra_action(143);
}
async function com144() {
  return urethra_action(144);
}
async function com145() {
  return urethra_action(145);
}
async function com146() {
  return urethra_action(146);
}
async function com147() {
  return urethra_action(147);
}
async function com148() {
  return urethra_action(148);
}

// ============================================================
// 注册
// ============================================================

const COMS = [
  [139, com139],
  [140, com140],
  [141, com141],
  [142, com142],
  [143, com143],
  [144, com144],
  [145, com145],
  [146, com146],
  [147, com147],
  [148, com148],
];
async function urethra_message_a(id) {
  const cid = era_flag.target;
  if (passout_state.get(cid) > 1) return;
  if (is_urethra_unequip_turn(cid, id)) {
    if (id === 146) {
      era.print(`${chara_callname(cid)}长长吐出一口气，紧绷的小腹总算松弛下来……`);
    } else if (id === 148) {
      era.print(`${chara_callname(cid)}微微合拢双腿，被撑开的尿道口仍在轻轻抽动着……`);
    }
    return;
  }
  const pain_delta = era.get(`delta:${cid}:9`) || 0;
  const desire_delta = era.get(`delta:${cid}:5`) || 0;
  if (id === 168) {
    era.print(`${chara_callname(cid)}感到体内的紧绷逐渐松弛下来……`);
    return;
  }
  if (pain_delta >= 1500) {
    era.print(`尿道深处传来尖锐的刺痛，让${chara_callname(cid)}忍不住弓起腰轻声呻吟……`);
  } else if (desire_delta >= 500 || (era.get(`abl:${cid}:5`) || 0) >= 2) {
    era.print(`${chara_callname(cid)}下腹微微抽搐，被开辟过的尿道竟泛起一阵灼热……`);
  }
}

for (const [id, fn] of COMS) {
  com_family.register(id, fn);
  com_able_family.register(id, () => urethra_able(id));
  train_message_b_family.register(id, () => urethra_message(id));
  train_message_a_family.register(id, () => urethra_message_a(id));
}

// ============================================================================
// ⚠ **2026-10-18 修（AM 对照核对抓出）**——两条**尿道装备链**：
//   146 尿道导管（AM `COMF149`）／ 148 尿道振动棒（AM `COMF152`）
// ----------------------------------------------------------------------------
// **本作原先缺什么**（回代码核过，不是照文档）：
//   ○ `com146` / `com148`（→ `urethra_action`，`:1213`）**本来就置位**装着位 ——
//     `:1235` 的 toggle 清零 / `:1239` 的 `set(..., caliber)`（振动棒口径 2-6）/
//     `:1241` 的 `set(..., 1)`（导管）
//     ⇒ **不是** `com163`（鼻钩）那种「只读不设」的账；
//   ✗ 缺的是**消费端**：`com-family.js` 的 `EQUIP_COM_CHAIN` 里**没有** `[146,146]`
//     / `[148,148]`，`equip_com_family` 里也**没有**这两号的注册
//     （两处都缺席 = 静默失效：不报错、点了有字、每回合的持续源值/经验整段不跑）。
//
// **AM 原文（本次逐行录入）**
//
//   `COMF149_尿道カテーテル.ERB:160-165` `@EQUIP_COM149`
//     `:161-162 SIF TEQUIP:导管 == 0 → RETURN 0`   ← 装着门
//     `:164     CALL SOURCE_COM149, 10`             ← 源值按 **10%** 重跑
//     `:165     RETURN 1`
//     ⚠ **没有 `SELECTCOM` 门**（与 152 不对称，照抄不补）⇒ 选 149 装上那一回合
//       会同时吃到指令本体的 100% 与装备的 10%（AM 就是这么算的）。
//   `COMF149_尿道カテーテル.ERB:167-192` `@EQUIP_COM149_2`（`SOURCE.ERB:791-807` 的
//     `@EQUIP_2` 那一趟，**文字与放尿**）
//     `:168-169 SIF TEQUIP:导管 == 0 → RETURN 0`
//     `:171     PRINTL ＜导管挿入中＞`
//     `:172-190 IF BASE:尿意 >= 1000 || (BASE:尿意 >= 100 && RAND:4 == 0)` →
//              「导管滴答…渗出尿液」/ 体位二支 / `SET_STAIN Ｐ|Ｖ 尿` /
//              `:189 BASE:尿意 = 0`
//     `:192     RETURN 1`
//
//   `COMF152_尿道バイブ.ERB:317-327` `@EQUIP_COM152`
//     `:319-320 SIF TEQUIP:尿道振動棒 == 0 → RETURN 0`
//     `:321-322 SIF SELECTCOM == 152 → RETURN 0`    ← **有** SELECTCOM 门
//     `:324     CALL SOURCE_COM152, 30`             ← 源值按 **30%** 重跑
//     `:325     CALL FLAG_COM152, 30`               ← 旗标/污渍那半，30%
//     `:327     RETURN 1`
//   `COMF152_尿道バイブ.ERB:329-371` `@EQUIP_COM152_2`
//     `:331-334` 同一对门；`:336-349` 口径四档提示文案；
//     `:351-371` 经验账（**逐值照抄，见 `equip_com148`**）
//
// **倍率怎么来的**（不是自定）：`SOURCE_COM149, 10` 与 `SOURCE_COM152, 30` 的第二参
//   在两条源函数的末尾都汇到 `CALL CALC, "調教ソース", ARG`
//   （`COMF149:140` / `COMF60:1811-1813` 的 `ARG = ARG * ARG:1 / 100; CALL CALC, ...`），
//   而该句（`SETFLAG_EVENT.ERB:3303-3311`）是
//   `SOURCE:LCOUNT += SOURCE:0:LCOUNT * ARG / 100` + `DOWNBASE:体力 += DOWNBASE:0:体力 * ARG / 100`
//   ⇒ **源值与疲劳同乘 ARG%**、经验不在句内。移植侧即 `urethra_common_source(cid, id, rate)`。
//
// **未落 / 缺件（不许猜，逐条记档）**
//   ① `@EQUIP_COM149_2:172-190` 的放尿支 —— ⛔ **本作没有 `BASE:尿意` 这条轴**
//      （全库 grep「尿意」只命中台词；`com-bath.js:351` 对同一条轴早有同结论）
//      ⇒ 该支**未落**。要落先得建「尿意量表」（AM 是 `BASE:尿意` 0-45000 / MAXBASE:尿意
//      10000，涨点见 `FUNCTION_DAILY.ERB:302`、`SETFLAG_EVENT.ERB:994`，清零点见
//      `COMF144_放尿.ERB:42` 等），属新轴，超出本次改动范围。
//   ② `@EQUIP_COM152:325` 的 `FLAG_COM152` 两条内容：
//      `SETFLAG "尿道性感フラグ"` —— 本作**没有该旗标**，且 `source-check.js:1897-1907`
//      已用等价判据落了「尿道性感的授予」那条派生 ⇒ 不另造旗标 ✓；
//      `SETFLAG_CLO "下半身を露出させた：テ接吻ト没有"`（`COMF60:642-645`）—— 本作
//      没有 `SETFLAG_CLO` 等价物（grep 零命中）⇒ **未落**。
//   ③ `@EQUIP_COM152:303/309` 的 `COND("尿道拉珠拔出フラグ")` —— AM 0.308 **只读不写**
//      （全树 grep 只有这两处读点；日文原文 `尿道パール引き抜きフラグ` 同）⇒ 恒假、
//      走 `ELSE` 的 `ARG:1 = 100` 支 ⇒ 本作按 30% 落，**不造该旗标** ✓。
//   ④ `@EQUIP_COM149_2` 的 `INSERT("挿入")` / `CONDS("体位")` 体位二支 —— 纯文案且本作
//      无 `INSERT()` 状态 ⇒ 未落（与 `urethra_able` 里对 `COM_ABLE85` 体位门的处理同源）。
// ============================================================================

/** AM `@EQUIP_COM149:164` 的 `CALL SOURCE_COM149, 10` ⇒ 源值 ×10% */
const EQUIP_RATE_CATHETER = 10;

/** AM `@EQUIP_COM152:324` 的 `CALL SOURCE_COM152, 30` ⇒ 源值 ×30% */
const EQUIP_RATE_VIBE = 30;

/**
 * EQUIP_COM146 —— AM `@EQUIP_COM149`（`:160-165`，源值）+ `@EQUIP_COM149_2`（`:167-192`，文字）。
 *
 * 装着中每回合重跑：**指令本体那 100% 之外，再按 10% 加一遍源值与疲劳**
 * （`SOURCE.ERB:784` 的 `TRYCALLFORM EQUIP_COM{LCOUNT}` → 本作 `source-check.js:3618`）。
 *
 * @returns {number} 0 = 未装着（或本回合拔出）；1 = 已重跑
 */
function equip_com146() {
  const cid = era_flag.target;
  // `:161-162 SIF TEQUIP:导管 == 0 → RETURN 0`
  if (!tq(cid, 146)) return 0;
  // `:164 CALL SOURCE_COM149, 10`（⚠ 无 SELECTCOM 门，见上）
  urethra_common_source(cid, 146, EQUIP_RATE_CATHETER);
  // `:171 PRINTL ＜导管挿入中＞`
  era.print('<导管插入中>');
  // `:172-190` 尿意导流支（本作已落 base:cid:11 尿意轴，对齐 AM COMF149:172-190）
  const u_cur = get(`base:${cid}:11`);
  if (u_cur >= 1000 || (u_cur >= 100 && Math.random() < 0.25)) {
    era.print('插入尿道的导管正滴答…滴答地……渗出尿液……');
    urethra_stain_flag(cid, false);
    set(`base:${cid}:11`, 0);
  }
  // `:192 RETURN 1`
  return 1;
}

/**
 * EQUIP_COM148 —— AM `@EQUIP_COM152`（`:317-327`，源值）+ `@EQUIP_COM152_2`（`:329-371`，文字与经验）。
 *
 * ⚠ `era_flag.selectcom === 148` 那道门是 AM `:321-322` 的原样（`SIF SELECTCOM == 152 → RETURN 0`）：
 *   本回合正选着 148 时，源值已由指令本体按 100% 算过 ⇒ 不再叠一遍 30%。
 *
 * @returns {number} 0 = 未装着（或本回合正选中 148）；1 = 已重跑
 */
function equip_com148() {
  const cid = era_flag.target;
  // `:319-320 SIF TEQUIP:尿道振動棒 == 0 → RETURN 0`
  if (!tq(cid, 148)) return 0;
  // `:321-322 SIF SELECTCOM == 152 → RETURN 0`
  if (era_flag.selectcom === 148) return 0;

  // `:324 CALL SOURCE_COM152, 30`（`FLAG_COM152, 30` 的未落两支见上方 ②）
  urethra_common_source(cid, 148, EQUIP_RATE_VIBE);

  // —— `:336-349` 装着中的口径提示文案 ——
  //   `IF COND("尿道拉珠") → PRINTL ＜尿道拉珠挿入中＞`
  //   `ELSE SELECTCASE SIZE("尿道振動棒")`：`>= SIZE("極太")`／`>= SIZE("巨根")`／
  //   `>= SIZE("较大")`／`CASEELSE`（AM 的 `SIZE("超巨根") = SIZE("極太") = 7`，
  //   `FUNCTION_COM.ERB:4016-4018`；`SIZE("巨根","大型") = 6`、`SIZE("较大") = 5`）
  //   `COND("尿道拉珠")` 的真身是 `TEQUIP:尿道振動棒 == SIZE("指")`（`FUNCTION.ERB:6741`）
  //   = 本作口径 2（选单第 [0] 档）✓。
  const caliber = tool_size(cid, 148); // = max(tq(cid,148), 1) = AM 的 SIZE("尿道振動棒")
  if (caliber === SIZE_TABLE.指) era.print('<尿道拉珠插入中>');
  else if (caliber >= SIZE_TABLE.超巨根) era.print('<尿道极粗振动棒插入中>');
  else if (caliber >= SIZE_TABLE.巨根) era.print('<尿道巨根型振动棒插入中>');
  else if (caliber >= SIZE_TABLE.较大) era.print('<尿道振动棒（大）插入中>');
  else era.print('<尿道振动棒插入中>');

  // —— `:351-371` 的经验账（**逐值照抄**）——
  //   `:351     LOCAL = 1`
  //   `:353-355 IF SELECTCOM == 3` → `SIF ABL:尿道拡張 < SIZE("尿道振動棒")` → `LOCAL += 1`
  //   `:358     EXP:尿道経験 += LOCAL`
  //   `:360     VARSET LOCAL`（清零重来）
  //   `:362-364 IF SELECTCOM == 3 || SELECTCOM == 15` → `SIF SIZE >= ABL:尿道拡張` → `LOCAL = 1`
  //   `:367-371 IF LOCAL` → `EXP:尿道拡張経験 += LOCAL` + `DOWNBASE:体力 += LOCAL*50`
  //   **号对照**：`SELECTCOM 3 自慰` 本作同号 ✓；`SELECTCOM 15`（AM 的尿道指挿入れ）
  //   在本作是 **139**（`TrainCommand.yml` 的 `15` 被魔王的「乳头夹」占着，见文件头）✓；
  //   `ABL:尿道拡張` → `abl:18` ✓；`EXP:尿道経験` → `exp:67` ✓；`EXP:尿道拡張経験` → `exp:59` ✓；
  //   `DOWNBASE:体力` → `deltabase:0` ✓（气力按本模块惯例同时走 `×2`，见 `:589-593`）。
  const sel = era_flag.selectcom;
  const dilate = abl(cid, A_DILATE);
  let local = 1;
  if (sel === 3 && dilate < caliber) local += 1; // `:353-355`
  kill_virgin(cid);
  add(`exp:${cid}:${E_URETHRA}`, local); // `:358`

  local = 0; // `:360 VARSET LOCAL`
  if ((sel === 3 || sel === 139) && caliber >= dilate) local = 1; // `:362-364`
  if (local) {
    // `:368-370`：扩張経験 + 「拡張経験による追加の疲労」50/档
    add(`exp:${cid}:${E_DILATE}`, local);
    add(`deltabase:${cid}:0`, -local * 50);
    add(`deltabase:${cid}:1`, -local * 100); // 气力 = 体力 ×2（本作惯例，AM 无此轴）
    derive_dilation(cid); // 本作：扩张是经验的纯函数 ⇒ 加完账要重推
  }
  // `:371` 段末（无 RETURN）→ `@EQUIP_COM152:327 RETURN 1`
  return 1;
}

// 装着位 ↔ EQUIP_COM 号（AM 两边的号在本作同号：装着位就是指令号）
equip_com_family.register(146, equip_com146);
equip_com_family.register(148, equip_com148);
// ⚠ 链上（`com-family.js` 的 `EQUIP_COM_CHAIN`）已同步加 `[146,146]` / `[148,148]`；
//   包序 = AM `@EQUIP_1` 的 `FOR LCOUNT 0..300` 升序（108 之后、158 之前）。
//   注册与时序必须同源：只注册不进链 = 永不触发；只进链不注册 =
//   链上缺失（`#638` 起链上不再有缺位回落分支）⇒ 两处都要在。

// ============================================================================
// 【D1/N2-004，2026-10-16 落】**筋弛緩剤**（AM `267` → 本作 `168`）
// ----------------------------------------------------------------------------
// 这是 `N2-004` 的**前置**：AM 的尿道疼痛减免依赖 `TEQUIP:筋弛緩剤` 的 **bit1**，
// 而本作**全库没有这个 TEQUIP** ✗ ⇒ 先把这套机制落下来，减免那条才挂得上（已在
// `urethra_common_source` 里落了 `(tq(cid,T_RELAXANT) & 2) → pain ×0.20` ✓）。
//
// **AM 原文**（`COMF267_筋弛緩剤.ERB`）：
//   `@COM267`（`:1-11`）：印名 + `TRAIN_MESSAGE_B`（本命令的实质在口上段 ✓）
//   `@SOURCE_COM267`（`:15-21`）：`SOURCE:0:恐惧 = 2000` / `SOURCE:0:逸脱 = 1000`
//   `@TRAIN_MESSAGE_COM267`（`:24-80`）：**四路菜单**
//       `[0] 肛門`（无条件）
//       `[1] 尿道周辺`（`SIF TALENT:男性 == 0` ✓）
//       `[2] 阴部`（`SIF TALENT:男性 == 0` ✓）
//       `[3] 子宮口`（`SIF TALENT:男性 == 0 && TALENT:処女 == 0 && TALENT:妊娠 == 0` ✓）
//       `[100] 返回`；`CALL INPUT_SELECT, 4|3|1, 100`（选项数随条件变 ✓）
//     选中后 `:50` `SETBIT TEQUIP:筋弛緩剤, RESULT` ✓（**位掩码**：RESULT 即 bit 号 ✓）
//     `:52-79` 各 bit 的文案与附带效果：
//       bit0 肛門 → `ABL:Ａ拡張 += (TALENT:薬毒耐性 ? 1 : 2)` + 名器度重算
//       bit1 尿道周辺 → **只有文案** ✓（源值减免在别处 ✓）
//       bit2 阴部 → `ABL:Ｖ拡張 += (…? 1 : 2)` + 名器度重算
//       bit3 子宮口 → **只有文案** ✓
//   **可用性**（`COMABLE_170_999_その他.ERB:305-312`）：
//       `;SIF ITEM:筋弛緩剤 == 0`  ← ⚠ **AM 把这行注释掉了** ✓ ⇒ **不查道具** ✓（照抄不补）
//       `SIF TEQUIP:筋弛緩剤` → `RETURN 0`  ← 「**短時間内只能対一処用薬**」✓
//
// **号对照**：`TEQUIP:筋弛緩剤` → 本作 **`tequip:168`**（位掩码 ✓，槽号同指令号 ✓）；
//   `TALENT:男性` → `tal:122` ✓；`TALENT:処女` → `tal:0` ✓；`TALENT:妊娠` → `tal:153` ✓；
//   `SOURCE:0:恐惧/逸脱` → `src:14 / src:13` ✓。
//
// **缺件（记档）**：
//   ① `ABL:Ａ拡張` / `ABL:Ｖ拡張` —— 本作**没有这两条轴** ✗（前轮已记档）⇒ bit0/bit2 的
//      `±(薬毒耐性?1:2)` **未落**；② `TALENT:薬毒耐性` 本作没有 ✗ ⇒ 同上；
//   ③ `ABL:Ａ名器度/Ｖ名器度`（`COMF267:63/76` 的 `GET_EXABL_*` 重算）—— 本作无该量 ✗ ⇒ 未落；
//   ④ 本命令的**口上**（AM 在 `TRAIN_MESSAGE_COM267` 里，是长文本）⇒ 照既有做法写短口上 ✓。
// ⚠ **清除**：AM **没有**逐日清 `TEQUIP:筋弛緩剤`（`SETFLAG_EVENT:2525-2541` 只清 bit0/bit2 的
//   ABL 回退 ✗）—— 它靠**每次调教开始的重置**消失 ✓（`BEGIN TRAIN` 清 TEQUIP ✓）⇒ 本作照办 ✓、
//   **不另造计时器** ✓。
// ============================================================================

/** 筋弛緩剤 的位掩码槽（= 指令号 168 ✓）：bit0 肛门 / **bit1 尿道周边** / bit2 阴部 / bit3 子宫口 */
const T_RELAXANT = 168;

/** 「筋弛缓剂」的道具号（`yml/Item.yml` 46）——消耗品，`able168` 查库存、`com168` 扣一支。 */
const ITEM_RELAXANT = 46;

/** COM168：筋弛緩剤（AM `@COM267` + `@TRAIN_MESSAGE_COM267`） */
async function com168() {
  const cid = era_flag.target;
  era.print('肌肉松弛剂');
  // ⚠ 2026-10-18 修（静态审计抓出；真机复核：改完这两行字才真的出现在屏幕上）：
  //   原写法把文字当实参传给了「只换行」的那个 API，而**它是空签名、不吃参数**
  //   ⇒ 实参被引擎丢弃、**这两行字从来没印出来过** —— 玩家在 168 屏只看到
  //   「筋弛緩剤」和一排按钮，不知道在问什么。SDK 自己的说明是
  //   「要换行就用 print('*** \n')」⇒ 本处按它改（全库仅此两处误用；
  //   由 `_audit/probes/era-api-misuse-probe.cjs` 守）。
  era.print('要对哪里使用肌肉松弛剂？\n');
  era.print('（注意：属烈性药，短时间内只能对一处用药）\n');

  // 四路菜单（照 AM `:27-34` 的条件 ✓）
  const male = !!tal(cid, 122);
  const virgin = !!tal(cid, 0);
  const pregnant = !!tal(cid, 153);
  const opts = [[0, '肛门']];
  if (!male) opts.push([1, '尿道周边']);
  if (!male) opts.push([2, '阴部']);
  if (!male && !virgin && !pregnant) opts.push([3, '子宫口']);
  opts.push([100, '返回']);
  for (const [v, label] of opts) era.printButton(label, v);
  const result = await era.input();
  if (result === 100 || !opts.some(([v]) => v === result)) return 0;

  // `SETBIT TEQUIP:筋弛緩剤, RESULT`（AM `:50`）
  set(`tequip:${cid}:${T_RELAXANT}`, tq(cid, T_RELAXANT) | (1 << result));

  // 各 bit 的文案（照 AM `:52-79`；bit0/bit2 的 ABL 效果与名器度重算是缺件 ✓）
  const LINES = {
    0: '在严格按照计量使用肌肉松弛剂后，肛门周边的肌肉渐渐松弛了。',
    1: '在严格按照计量使用肌肉松弛剂后，尿道括约肌渐渐松弛了。',
    2: '在严格按照计量使用肌肉松弛剂后、膣道渐渐松弛了。',
    3: '在严格按照计量使用肌肉松弛剂后，子宫口渐渐变得柔软了。',
  };
  era.print(LINES[result]);

  // 【2026-10-18 操作者拍板】按**消耗品**处理：用掉一支（`able168` 已经查过库存）。
  //   AM 原文只把那条检查注释掉了、没写消耗；操作者要求「商店里得有这个道具才能执行」
  //   ⇒ 这里配套扣 1。`era.add` 负数即扣减（与 `com-colosseum.js:111` 同写法）。
  era.add(`item:${ITEM_RELAXANT}`, -1);

  // `@SOURCE_COM267:18-19`
  set_src(cid, 14, 2000); // 恐惧
  set_src(cid, 13, 1000); // 逸脱
  return 1;
}

com_family.register(168, com168);
com_able_family.register(168, async () => {
  const cid = era_flag.target;
  // 【2026-10-18 操作者拍板】**这条改成查道具**。
  //   AM `COMABLE_170_999:307` 原文是 `;SIF ITEM:筋弛緩剤 == 0`（**注释掉的**），
  //   本作原样照搬 ⇒ 不查道具。操作者指出「筋弛缓剂应该是消耗品，本作商店里得有
  //   这个道具才能执行」⇒ 这是**本作自定的偏离**：它按消耗品处理。
  //   ⚠ **2026-10-18 订正**（工单 AM267→168 抓出）：本行原先写的理由
  //     「AM 的商品表里筋弛缓剂确实是可以买的消耗品，只是那条检查被原作者关掉了」
  //     **与 AM 源不符** ✗ ——
  //     ① AM `CSV/ITEM.CSV:1-50` **整表没有「筋弛緩剤」**（消耗品段是
  //        `50 潤滑液 / 51 避孕套 / 52 媚薬 / 53 創口貼 / 55 芳香醚`；35 号是撮影機材）；
  //     ② 全 24 个 CSV grep「筋弛緩」只命中 `CSV/TEQUIP.CSV:56`（装备位名）与
  //        `CSV/TRAIN.CSV:194`（指令名）⇒ **AM 既没有这个道具、也不消耗它**；
  //     ③ 那条被注释的检查即便打开，判的也是**一个不存在的道具号** ⇒ AM 侧本就恒假。
  //   ⇒ 「查库存 + 每用一支扣一支」是**本作自己定的规则**，不是「还原 AM 被关掉的检查」
  //     —— 理由订正，**行为不动**（道具号 `yml/Item.yml:165` 的 46）。
  if ((era.get(`item:${ITEM_RELAXANT}`) || 0) <= 0) return deny('手上没有肌肉松弛剂');
  // AM `:310`：`SIF TEQUIP:筋弛緩剤 → RETURN 0`（装着中不可再用 = 「短時間内只能対一処用薬」✓）
  if (tq(cid, T_RELAXANT)) return deny('已经用过一支，还没过劲');
  return 1;
});
train_message_b_family.register(168, async () => {
  // 本命令的实质在 `com168` 自己印（四路菜单与文案 ✓）⇒ 这里只给一句通用口上 ✓
  era.print(`${era_flag.target === era_flag.player ? '被' : ''}注射了肌肉松弛剂……`);
});
train_message_a_family.register(168, () => urethra_message_a(168));

module.exports = {
  URETHRA_BASE,
  SIZE_TABLE,
  calc_urethra_stimulus,
  com139,
  com140,
  com141,
  com142,
  com143,
  com144,
  com145,
  com146,
  com147,
  com148,
  exp_pain_percent,
  source_exabl,
  tool_size,
  urethra_able,
  urethra_common_source,
  urethra_message,
};
