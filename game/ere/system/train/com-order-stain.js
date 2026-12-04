/**
 * @file 污渍 → 实行值 的扣分（AM `STAIN.ERB:345-487` 的 `@COM_ORDER_STAIN` 对位物）。
 *
 * 操作者 2026-10-16 拍板 **B6「汚漬接进实行值」** ⇒ 本模块。
 *
 * == AM 原文（`STAIN.ERB:345-487`）==
 * ```
 * @COM_ORDER_STAIN(ARGS, ARGS:1)
 *   ;ARGS  = 部位（读谁的污渍表）：Ｐ / Ｖ / Ａ / Ｍ / Ｂ / 手
 *   ;ARGS:1 = 行為の場所（上下文）
 *   :358  SIF TALENT:汚臭無視 → RETURNF 0
 *   :362-373  Ｖ 爱液：16；性別嫌悪 +10；男性||兩面通吃 −8；气味弱点 −2；出浴 ÷2
 *   :375-386  Ｐ 阴茎：5；性別嫌悪 +5×；气味弱点 −2；出浴 ÷2；阴茎中毒 −3×
 *   :388-397  Ａ 肛门：65 − MIN(受虐,5)×5 − MIN(施虐,5)×2 − MIN(Ａ感覚,10)；
 *                      尻穴狂 −20；气味弱点&&恋慕 ÷2；出浴 ÷2
 *   :399-408  精液：性別嫌悪 +5×；精液中毒 → 6 − MIN(精液中毒,5)×2 − (气味弱点>0)；
 *                  吸精体質 −3；精液嗜好 −6
 *   :410-414  尿：15；气味弱点&&恋慕 ÷2
 *   :416-420  破瓜之血：30；種族：吸血鬼 ÷2
 *   :422-431  Ｖ恥垢：20；性別嫌悪 +5×；气味弱点&&恋慕 ÷2；出浴 ÷2
 *   :433-449  Ｐ恥垢：20；性別嫌悪 +5×；气味弱点&&恋慕 ÷2；出浴 ÷2；
 *                    阴茎中毒 时 ÷；献身 −5；倒錯的 −5
 *   :452-472  ;もともとある污渍は無視する＆場所によっては污渍の強さＵＰ
 *             SELECTCASE ARGS:1
 *             CASE "Ｍ" → Ａ = MIN(×1.5, Ａ+20)
 *             CASE "Ｐ" → Ｖ=0 Ｐ=0 精液=0 尿=0
 *             CASE "Ｖ" → Ｖ=0 Ｐ=0 Ａ = MIN(×2, Ａ+50)
 *             CASE "Ａ" → Ｖ=0 Ｐ=0 Ａ=0
 *             CASE "尿" → 尿=0 Ａ = MIN(×2, Ａ+50)
 *   :474      STAIN_VALUE = 八项之和
 *   :476-479  性臭鈍感 → MAX(÷2, −20)；性臭敏感 → MIN(×2, +20)
 *   :482-483  陶酔 → ×0.75
 *   :485      STAIN_VALUE = MAX(STAIN_VALUE, 0)
 *   :487      RETURNF STAIN_VALUE
 * ```
 *
 * == ⚠ AM 与本作的**模型不同**（B6 的真正难点）==
 * - **AM**：`CSTR:chara:部位` 存的是**斜杠分隔的污渍名字符串**，
 *   `@CHECK_STAIN(部位, 种类列表, 角色)` 用 `STRCOUNT_EX` 判**子串**（`STAIN.ERB:21-50`）。
 * - **本作**：`stain:chara:部位` 是**整数位掩码**，`(值 & 位) !== 0` 判位。
 * ⇒ 本模块把「判子串」换成「判位」（`has_stain`）。
 *
 * **本作的部位下标**（实测）：`2 阴茎(Ｐ) / 3 阴道(Ｖ) / 4 肛门(Ａ) / 5 胸部(Ｂ)`
 * （依据：`facade/chara-train.js:1295-1330`、`com-analsex.js:254`、`com-caress.js:1116`）。
 * **本作的类别位**（实测）：`1 爱液(Ｖ) / 2 阴茎(Ｐ) / 4 精液 / 8 肛门(Ａ) / 16 母乳 / 32 尿`
 * （依据：`com-caress.js:597`、`com-hardcore.js:2059`、`source-check.js:2019/2182/2382`）。
 *
 * == ⚠ 缺件（B6 无法 1:1 的部分，逐条记档）==
 * | AM 的东西 | 本作 | 后果 |
 * |---|---|---|
 * | 部位 `Ｍ`(口) / `手` | 无对应 stain 位 | 用这两个部位的两条指令（`COMF105`/`COMF90` 等）**不能用本模块** |
 * | 类别 `破瓜之血` / `Ｖ恥垢` / `Ｐ恥垢` | 无对应位（位 64/128 空着）| 本作这三项**恒 0** ⇒ 罚分**比 AM 偏低** |
 * | `TALENT:性別嫌悪` | 无 | 少加算 ⇒ 偏低 |
 * | `TALENT:兩面通吃` | 无 | 少减算 ⇒ 偏高（`Ｖ` 那一项只按 `男性` 减 8）|
 * | `TALENT:气味弱点` | 无**语义对位**（本作 `62 反感污臭` 是**相反**语义，见 `com-order-com.js` 的 NOTE）| 少减算 ⇒ 偏高 |
 * | `TALENT:性臭鈍感` / `性臭敏感` | 无 | 末端整体修正缺失 |
 * | `TEQUIP:出浴` | 无 | 少 ÷2 ⇒ 偏高 |
 * | `ABL:阴茎中毒` | 无该能力位 | 少减算 ⇒ 偏高 |
 * | `COND("陶酔")` | 无（决策② 的「合意陶酔」不搬）| 少 ×0.75 ⇒ 偏高 |
 * | `COND("種族：吸血鬼")` | 无 | 与本作也没有「破瓜之血」位，两者一起落空 |
 * ⇒ **总方向：本作的污渍罚分普遍比 AM 偏高**（少了那一串减免项）。属**必然偏差**，不是写错。
 * 已逐条在下方代码里标 `NOTE 缺件`。
 *
 * == 复用的对位（语义精确，不是硬凑）==
 * - `TALENT:汚臭無視` → 本作 **`talent:61 不怕污臭`**（同一个意思；且是**整条 bypass**）。
 * - `TALENT:精液嗜好` → 本作 **`talent:47 喜欢精液`**。
 * - `TALENT:吸精体質` → 本作 **`talent:348 吸精体质`**（注意简体字形是「体质」）。
 * - `TALENT:尻穴狂` → `talent:77`；`TALENT:恋慕` → `talent:85 爱慕`；
 *   `TALENT:男性` → `talent:122`；`TALENT:献身` → `talent:63 献身的`；
 *   `TALENT:倒錯的` → `talent:80 倒错的`。
 * - `ABL:受虐属性` → `abl:21 抖M气质`；`ABL:施虐属性` → `abl:20 抖S气质`；
 *   `ABL:Ａ感覚` → `abl:3 肛门感觉`；`ABL:精液中毒` → `abl:32`。
 */

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');

const abl = (cid, i) => Math.floor(era.get(`abl:${cid}:${i}`) || 0);
const tal = (cid, i) => era.get(`talent:${cid}:${i}`) || 0;
const stain_of = (cid, place) => era.get(`stain:${cid}:${place}`) || 0;

/** AM 的部位 → 本作 `stain:cid:下标`。`Ｍ`(口) / `手` 无对应 ⇒ 不在表内（缺件）。 */
const STAIN_PLACE = Object.freeze({ Ｐ: 2, Ｖ: 3, Ａ: 4, Ｂ: 5 });

/** AM 的类别 → 本作 value 里的位。`破瓜之血`/`Ｖ恥垢`/`Ｐ恥垢` 无对应位 ⇒ 缺件。 */
const STAIN_KIND_BIT = Object.freeze({ Ｖ: 1, Ｐ: 2, 精液: 4, Ａ: 8, 母乳: 16, 尿: 32 });

/**
 * 某角色的某个部位上有没有某类污渍（`@CHECK_STAIN` 的位掩码版）。
 * @param {number} cid
 * @param {string} placeKey 部位（`Ｐ`/`Ｖ`/`Ａ`/`Ｂ`）
 * @param {string} kindKey 类别（`Ｖ`/`Ｐ`/`精液`/`Ａ`/`尿`）
 * @returns {boolean}
 */
function has_stain(cid, placeKey, kindKey) {
  const place = STAIN_PLACE[placeKey];
  const bit = STAIN_KIND_BIT[kindKey];
  if (!place || !bit) return false; // 部位或类别缺件 ⇒ 视为「没有」（见文件头缺件表）
  return (stain_of(cid, place) & bit) !== 0;
}

/**
 * 污渍对实行值的扣分（AM `@COM_ORDER_STAIN` 的逐条对位）。
 *
 * ⚠ **两个角色参数**（AM 的语义是两个来源，别混）：
 * - 污渍表（`stain:cid:部位`）：AM `CHECK_STAIN(ARGS, kind, PLAYER)` **写死 PLAYER**
 *   （`STAIN.ERB:362/375/388/399/410`）⇒ 用 **player**。
 * - 素质/能力（`TALENT:` / `ABL:`）：AM 里**无限定符 = TARGET**（`STAIN.ERB:358/366/388-397`）
 *   ⇒ 用 **target**。
 * 【审计修正 2026-10-17】原先只有一个 `cid`，调用点传 `era_flag.player` ⇒ 素质层整体
 * 读成了**调教者**（门 65 的 `汚臭無視`、门 125/126 的 `65−受虐*5−施虐*2−Ａ感覚−尻穴狂20`
 * 全部算错人）。
 *
 * @param {string} placeKey 部位（AM 的 `ARGS`）——读谁的污渍表
 * @param {string} contextKey 行為の場所（AM 的 `ARGS:1`）——`Ｖ`/`Ｐ`/`Ａ`/`Ｍ`/`尿`/`""`
 * @param {number} [target] 素质层读谁（= 被调教对象，AM 的 TARGET）
 * @param {number} [player] 污渍表读谁（AM 写死 PLAYER）
 * @returns {number} 扣分（≥ 0；0 表示不扣）
 */
function com_order_stain(placeKey, contextKey, target = era_flag.target, player = era_flag.player) {
  // `:358` `SIF TALENT:汚臭無視 → RETURNF 0`（TARGET 的素质）
  //   → 本作 `talent:61 不怕污臭`（语义精确对位，见文件头）
  if (tal(target, 61)) return 0;

  let v = 0; // `Ｖ` 爱液
  let p = 0; // `Ｐ` 阴茎
  let a = 0; // `Ａ` 肛门
  let seimen = 0; // 精液
  let urine = 0; // 尿

  // `:362-373` Ｖ 爱液
  if (has_stain(player, placeKey, 'Ｖ')) {
    v = 16;
    // `SIF TALENT:男性 || TALENT:兩面通吃 → −8`（`兩面通吃` 缺件）
    if (tal(target, 122)) v -= 8;
    // NOTE 缺件：性別嫌悪 +10；气味弱点 −2；出浴 ÷2
  }

  // `:375-386` Ｐ 阴茎
  if (has_stain(player, placeKey, 'Ｐ')) {
    p = 5;
    // NOTE 缺件：性別嫌悪 +5×；气味弱点 −2；出浴 ÷2；阴茎中毒 −3×
  }

  // `:388-397` Ａ 肛门 —— 八条里唯一**本作轴齐全**的一条
  if (has_stain(player, placeKey, 'Ａ')) {
    a = 65 - Math.min(abl(target, 21), 5) * 5 - Math.min(abl(target, 20), 5) * 2 - Math.min(abl(target, 3), 10);
    if (tal(target, 77)) a -= 20; // TALENT:尻穴狂
    // NOTE 缺件：气味弱点 && 恋慕 → ÷2；出浴 → ÷2
  }

  // `:399-408` 精液（AM `ERB/TRAIN/STAIN.ERB:399-408` / eraYM `SOURCE_CHECK.ERB:920-965`）
  if (has_stain(player, placeKey, '精液')) {
    // NOTE 缺件：性別嫌悪 +5×
    if (abl(target, 32)) seimen = 6 - Math.min(abl(target, 32), 5) * 2; // AM 再 −(气味弱点>0)，缺件
    if (tal(target, 348)) seimen -= 3; // TALENT:吸精体質
    if (tal(target, 47)) seimen -= 6; // TALENT:精液嗜好 → 本作「喜欢精液」
    if (tal(target, 372) || era.get(`talent:${target}:372`)) seimen = 0; // TALENT:372 精爱味觉：精液污渍扣分完全归零（AM `STAIN.ERB:405`）
  }

  // `:410-414` 尿
  if (has_stain(player, placeKey, '尿')) {
    urine = 15;
    // NOTE 缺件：气味弱点 && 恋慕 → ÷2
  }

  // NOTE 缺件：`:416-420` 破瓜之血（30）、`:422-431` Ｖ恥垢（20）、`:433-449` Ｐ恥垢（20）
  //   —— 本作的 stain 位掩码里**没有这三类**（位 64/128 空着，要加就是加两个位的事），
  //      故这三项在本作**恒 0**，罚分随之**比 AM 偏低**。

  // `:452-472` 「もともとある污渍は無視する＆場所によっては污渍の強さＵＰ」
  //   `MULTIPLY(x, N)` = `x*N/100`（整数除算），`MIN(…)` 照抄。
  switch (contextKey) {
    case 'Ｍ':
      a = Math.min(Math.trunc((a * 150) / 100), a + 20);
      break;
    case 'Ｐ':
      v = 0;
      p = 0;
      seimen = 0;
      urine = 0;
      break;
    case 'Ｖ':
      v = 0;
      p = 0;
      a = Math.min(Math.trunc((a * 200) / 100), a + 50);
      break;
    case 'Ａ':
      v = 0;
      p = 0;
      a = 0;
      break;
    case '尿':
      urine = 0;
      a = Math.min(Math.trunc((a * 200) / 100), a + 50);
      break;
    default:
      // `""` 等：不作场所修正
      break;
  }

  // `:474` 八项之和（本作实际只有五项可能非 0，见上面的缺件注明）
  let value = v + p + seimen + a + urine;
  // NOTE 缺件：`:476-479` 性臭鈍感 → MAX(÷2, −20)；性臭敏感 → MIN(×2, +20)
  // NOTE 缺件：`:482-483` 陶酔 → ×0.75
  // `:485`
  // TALENT:378 精神洁癖：对体液与污渍极度排斥，污渍扣分 ×1.50（AM `STAIN.ERB:360-420` / eraYM `SOURCE_CHECK.ERB:970-1010`）
  if (value > 0 && (tal(target, 378) || era.get(`talent:${target}:378`))) {
    value = Math.trunc((value * 150) / 100);
  }
  return Math.max(value, 0);
}

module.exports = {
  STAIN_PLACE,
  STAIN_KIND_BIT,
  has_stain,
  com_order_stain,
};
