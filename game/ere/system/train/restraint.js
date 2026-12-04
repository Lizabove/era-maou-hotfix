/**
 * @file 拘束体位（AM `COMF134_拘束する.ERB` 的对应物）。
 *
 * == 来源 ==
 * AM：`@COM134` + `@BIND(ARGS, ARG)`（`COMF/COMF134_拘束する.ERB:124-209`）。
 * AM 把「拘束类型」**位打包**进 `TEQUIP:拘束`，语义见该文件 `:113-120` 的注释：
 *
 * ```erb
 * ;0bit 苦痛を伴う, 1bit 很强苦痛を伴う, 2bit 非常に很强苦痛を伴う
 * ;3bit 羞恥を伴う, 4bit 很强羞恥を伴う, 5bit 非常に很强羞恥を伴う
 * ;6bit 恐怖を伴う, 7bit 很强恐怖を伴う, 8bit 非常に很强恐怖を伴う
 * ;20bit 手が使えない, 21bit 足が使えない, 22bit 体勢が変えられない, 23bit 無理な姿勢, 24bit 胸, 25bit 股間
 * ;40bit 縄, 41bit 手足縛, 42bit 亀甲縛り, 43bit 逆海老縛り, 44bit 足吊
 * ;50bit 拘束, 51bit 手枷, 52bit 吊るし, 53bit Ｍ字開脚台, 54bit 床拘束, 55bit 四つん這い拘束
 * ```
 *
 * == 为什么不照搬位打包 ==
 * AM 用到 **bit 55**（`1p55`）。JS 的位运算是 **32 位**，且 `2**55 > 2**53`
 * 超出 Number 的精确整数范围 —— 位掩码在移植侧**存不下也判不准**。
 * JS 不需要这种打包（Emuera 没有结构体才这么做），故改为：
 *   - `tequip:44` 仍是 **0/1 的开关**（保持魔王既有语义，不破坏既有判定）
 *   - **类型**存 `cflag:{cid}:410`（本模块新占，**0 = 未拘束**，类型 1-10）
 *   - 苦痛/羞耻/恐怖/四肢可用性 是**类型的固有属性**，JS 里就是表的列
 *
 * == 类型（AM `:128-207` 的 `BIND` 分支，共 9 种 + 1 种兜底）==
 * 绳系（`ITEM:14 绳子`）：基础绳缚 / 手足缚 / 亀甲缚 / 逆海老责 / 单足吊缚
 * 台架系（AM 叫「秘銀」，本作对应 **魔银**）：手铐 / 锁链吊 / Ｍ字开腿台 / 床架 / 四足跪
 *
 * 各类型的属性值**逐条照抄 `BIND` 的 `LOCAL = 1p0 + …` 表达式**（见每行的
 * `AM` 注释），没有自造。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { calc_stimulus } = require('#/system/train/com-bath');

/** 能力值（0-5） */
const abl = (cid, i) => Math.floor(era.get(`abl:${cid}:${i}`) || 0);

/** 拘束类型存的 CFLAG 下标（401-419 段实测全空，取 410） */
const CFLAG_RESTRAINT_TYPE = 410;

/**
 * 属性等级：0 无 / 1 有 / 2 很强 / 3 非常强。
 *
 * **逐位取自 AM 的 `BIND` 表达式**（位定义见文件头）：
 *   苦痛 = bit0/1/2 → 1/2/3 级 ；
 *   羞恥 = bit3/4/5 → 1/2/3 级 ；
 *   恐怖 = bit6/7/8 → 1/2/3 级
 *   `hands` / `legs` 取**反向**（AM 的 bit20/21 是「不能用」，本表 `true` = 可用）
 *   其余为 AM 的同名位：bit22 姿势不能变（`pose_locked`）、
 *   bit23 不合理的姿势（`impossible_pose`）、bit24 胸、bit25 胯下
 *
 * ⚠ 注意Ｍ字開脚/床/四つん這い的 `1p5`/`1p4` **是羞恥位不是苦痛位** ——
 * 这三种台架**不带苦痛**（`pain: 0`），初版按印象填错过，已按位订正。
 */
const RESTRAINTS = [
  {
    id: 1,
    key: '縄',
    // AM 的 ELSEIF 链里落哪一族（bit40 族 = 縄/手足縛/亀甲縛り）
    bind_family: '縄',
    name: '基础绳缚',
    family: '绳',
    item: 14,
    pain: 1,
    shame: 1,
    fear: 1,
    hands: false,
    legs: false,
    pose_locked: false,
    chest: false,
    groin: false,
    // AM `:133`：1p0 + 1p3 + 1p6 + 1p20 + 1p21 + 1p40
    am_line: 133,
  },
  {
    id: 2,
    key: '縄：手足縛',
    // AM 的 ELSEIF 链里落哪一族（bit40 族 = 縄/手足縛/亀甲縛り）
    bind_family: '縄',
    name: '手足缚',
    family: '绳',
    item: 14,
    pain: 1,
    shame: 1,
    fear: 1,
    hands: false,
    legs: false,
    pose_locked: false,
    chest: false,
    groin: false,
    // AM `:141`：1p0 + 1p3 + 1p6 + 1p20 + 1p21 + 1p40 + 1p41
    am_line: 141,
  },
  {
    id: 3,
    key: '縄：亀甲縛り',
    // AM 的 ELSEIF 链里落哪一族（bit40 族 = 縄/手足縛/亀甲縛り）
    bind_family: '縄',
    name: '龟甲缚',
    family: '绳',
    item: 14,
    pain: 2,
    shame: 2,
    fear: 1,
    hands: false,
    legs: true, // AM `:149` 无 bit21 → 脚可用
    pose_locked: false,
    chest: true,
    groin: true,
    // AM `:149`：1p1 + 1p4 + 1p6 + 1p20 + 1p24 + 1p25 + 1p40 + 1p42
    am_line: 149,
  },
  {
    id: 4,
    key: '縄：逆海老',
    // AM 的 ELSEIF 链里落哪一族（bit40 族 = 縄/手足縛/亀甲縛り）
    bind_family: '縄：逆海老',
    name: '逆海老责',
    family: '绳',
    item: 14,
    pain: 1,
    shame: 1,
    fear: 1,
    hands: false,
    legs: false,
    pose_locked: true,
    chest: false,
    groin: false,
    impossible_pose: true,
    // AM `:157`：1p0 + 1p3 + 1p6 + 1p20 + 1p21 + 1p22 + 1p23 + 1p40 + 1p43
    am_line: 157,
  },
  {
    id: 5,
    key: '縄：足吊',
    // AM 的 ELSEIF 链里落哪一族（bit40 族 = 縄/手足縛/亀甲縛り）
    bind_family: '縄：足吊',
    name: '单足吊缚',
    family: '绳',
    item: 14,
    pain: 1,
    shame: 3,
    fear: 1,
    hands: false,
    legs: false,
    pose_locked: true,
    chest: false,
    groin: false,
    impossible_pose: true,
    // AM `:165`：1p0 + 1p5 + 1p6 + 1p20 + 1p21 + 1p22 + 1p23 + 1p40 + 1p44
    am_line: 165,
  },
  {
    id: 6,
    key: '手枷',
    // AM 的 ELSEIF 链里落哪一族（bit40 族 = 縄/手足縛/亀甲縛り）
    bind_family: null,
    name: '魔银手铐',
    family: '台架',
    item: 23,
    pain: 0,
    shame: 1,
    fear: 1,
    hands: false,
    legs: true, // AM `:173` 无 bit21
    pose_locked: false,
    chest: false,
    groin: false,
    // AM `:173`：1p3 + 1p6 + 1p20 + 1p50 + 1p51
    am_line: 173,
  },
  {
    id: 7,
    key: '吊り',
    // AM 的 ELSEIF 链里落哪一族（bit40 族 = 縄/手足縛/亀甲縛り）
    bind_family: '吊り',
    name: '魔银锁链吊',
    family: '台架',
    item: 23,
    pain: 2,
    shame: 1,
    fear: 2,
    hands: false,
    legs: true, // AM `:181` 无 bit21
    pose_locked: true,
    chest: false,
    groin: false,
    // AM `:181`：1p1 + 1p3 + 1p7 + 1p20 + 1p22 + 1p50 + 1p52（无 bit23）
    am_line: 181,
  },
  {
    id: 8,
    key: 'M字開脚',
    // AM 的 ELSEIF 链里落哪一族（bit40 族 = 縄/手足縛/亀甲縛り）
    bind_family: 'M字開脚',
    name: 'M字开腿台',
    family: '台架',
    item: 23,
    pain: 0, // AM `:189` 无苦痛位（1p5 是羞恥 3 级）
    shame: 3,
    fear: 1,
    hands: true, // AM `:189` 无 bit20 → 手可用
    legs: false,
    pose_locked: true,
    chest: false,
    groin: false,
    // AM `:189`：1p5 + 1p6 + 1p21 + 1p22 + 1p50 + 1p53
    am_line: 189,
  },
  {
    id: 9,
    key: '床',
    // AM 的 ELSEIF 链里落哪一族（bit40 族 = 縄/手足縛/亀甲縛り）
    bind_family: '床',
    name: '魔银床架',
    family: '台架',
    item: 23,
    pain: 0, // AM `:197` 无苦痛位（1p4 是羞恥 2 级）
    shame: 2,
    fear: 1,
    hands: false,
    legs: false,
    pose_locked: true,
    chest: false,
    groin: false,
    // AM `:197`：1p4 + 1p6 + 1p20 + 1p21 + 1p22 + 1p50 + 1p54
    am_line: 197,
  },
  {
    id: 10,
    key: '四つん這い',
    // AM 的 ELSEIF 链里落哪一族（bit40 族 = 縄/手足縛/亀甲縛り）
    bind_family: '四つん這い',
    name: '四足跪缚',
    family: '台架',
    item: 23,
    pain: 0, // AM `:205` 无苦痛位（1p5 是羞恥 3 级）
    shame: 3,
    fear: 2,
    hands: true, // AM `:205` 无 bit20 → 手可用
    legs: false,
    pose_locked: true,
    chest: false,
    groin: false,
    // AM `:205`：1p5 + 1p7 + 1p21 + 1p22 + 1p50 + 1p55
    am_line: 205,
  },
];

const BY_ID = new Map(RESTRAINTS.map((r) => [r.id, r]));

/**
 * 当前拘束类型 id。**0 = 未拘束**（era 惯例：0 表「无」，也避开
 * `era.get` 对未设值返回 0 这个坑 —— 初版用 -1 当哨兵，结果 0 号类型与
 * 「无」撞车，探针当场抓到）。
 */
function restraint_id(cid = era_flag.target) {
  return (era.get(`cflag:${cid}:${CFLAG_RESTRAINT_TYPE}`) || 0) | 0;
}

/** 当前拘束类型条目（未拘束返回 null）。 */
function restraint_of(cid = era_flag.target) {
  const id = restraint_id(cid);
  return id > 0 ? (BY_ID.get(id) ?? null) : null;
}

/** 是否处于拘束中（`TEQUIP:44`，与类型槽一起判定）。 */
function is_bound(cid = era_flag.target) {
  return !!era.get(`tequip:${cid}:44`) && restraint_of(cid) !== null;
}

/**
 * 设置/解除拘束（AM `COMF134:276` 的 `TEQUIP:拘束 = BIND(…, -1)` 与
 * `:251` 的 `TEQUIP:拘束 = 0` 的对应物）。
 * @param {number} id 类型 id；`-1` = 解除
 * @param {number} [cid]
 */
function set_restraint(id, cid = era_flag.target) {
  if (!(id > 0) || !BY_ID.has(id)) {
    era.set(`tequip:${cid}:44`, 0);
    era.set(`cflag:${cid}:${CFLAG_RESTRAINT_TYPE}`, 0);
    return;
  }
  era.set(`tequip:${cid}:44`, 1);
  era.set(`cflag:${cid}:${CFLAG_RESTRAINT_TYPE}`, id);
}

/** 该类型名的当前拘束是否成立（AM `BIND(name, TEQUIP:拘束)` 的对应物）。 */
function is_restraint(key, cid = era_flag.target) {
  const r = restraint_of(cid);
  return !!r && r.key === key;
}

/** 四肢/部位可用性（AM 的 20-25bit）。 */
function limb_state(cid = era_flag.target) {
  const r = restraint_of(cid);
  const bound = is_bound(cid);
  return {
    bound,
    can_use_hands: !(bound && r && !r.hands),
    can_use_legs: !(bound && r && !r.legs),
    pose_locked: !!(bound && r && r.pose_locked),
    impossible_pose: !!(bound && r && r.impossible_pose),
    chest_exposed: !!(bound && r && r.chest),
    groin_exposed: !!(bound && r && r.groin),
  };
}

/** 苦痛 / 羞耻 / 恐怖 等级（AM 的 0-8bit）。 */
function restraint_levels(cid = era_flag.target) {
  const r = restraint_of(cid);
  if (!is_bound(cid) || !r) return { pain: 0, shame: 0, fear: 0 };
  return { pain: r.pain, shame: r.shame, fear: r.fear };
}

/**
 * 【⑦ N8-008】AM `TRACHECK.ERB:87-157` 的「**拘束による身体の感覚の補正**」——
 * 按拘束族逐项给 SOURCE 的**六轴乘率**（不是加算，是乘算）。
 *
 * ```erb
 * IF BIND("縄：手足縛", TEQUIP:拘束)
 *     TIMES SOURCE:Ｃ快楽, 1.20 / Ｖ 1.20 / Ａ 1.20 / Ｂ 0.80 / 尿道 1.20 / 疼痛 1.20
 * ELSEIF BIND("縄：亀甲縛り", …)   Ｃ0.80 Ｖ0.80 Ａ0.80 Ｂ1.20 尿0.80 痛1.20
 * ELSEIF BIND("縄：逆海老", …)     Ｃ1.20 Ｖ1.20 Ａ1.20 Ｂ1.20 尿1.20 痛**1.50**
 * ELSEIF BIND("縄：足吊", …)       Ｃ1.20 Ｖ1.20 Ａ1.20 Ｂ1.20 尿1.20 痛**1.50**
 * ELSEIF BIND("手枷", …)           全 1.00（等于不乘）
 * ELSEIF BIND("吊り", …)           全 1.20
 * ELSEIF BIND("Ｍ字開脚", …)       Ｃ**2.00** Ｖ**2.00** Ａ1.50 Ｂ0.80 尿1.50 痛1.00
 * ELSEIF BIND("床", …)             Ｃ1.50 Ｖ1.50 Ａ1.50 Ｂ**2.00** 尿1.50 痛1.00
 * ELSEIF BIND("四つん這い", …)     Ｃ1.50 Ｖ1.50 Ａ**2.00** Ｂ1.00 尿1.50 痛1.00
 * ELSEIF BIND("縄", …)             Ｃ1.20 Ｖ1.20 Ａ1.20 Ｂ1.20 尿**1.00** 痛1.20
 * ENDIF
 * ```
 *
 * **族名两边完全一致**（`restraint.js` 的 `RESTRAINTS[].key` 就是 AM 的 `BIND` 名），
 * 故本表**逐格照抄**，不需要任何号转。
 *
 * **轴对照**：`Ｃ快楽`→`SOURCE:0 阴核快感`、`Ｖ`→`1 私处`、`Ａ`→`2 肛门`、
 * `Ｂ`→`14 乳房`、`尿道快楽`→`16 尿道`、`疼痛`→`6 疼痛`（本作 `Source.yml`）。
 *
 * ⚠ **原先移植侧完全没有这一层** ✗ —— `restraint.js` 只在 SOURCE 上写**加算基准**
 * （`apply_restraint_source` 的 疼痛/露出/恐惧/屈従/逸脱 + ADD_HURT），
 * **没有任何对已写好的 SOURCE 施加乘率**的代码。`hand枷` 那一行全 1.00，
 * 与「不乘」等价，故本表按**其余九族**建。
 */
const RESTRAINT_SOURCE_RATES = Object.freeze({
  '縄：手足縛': { 0: 1.2, 1: 1.2, 2: 1.2, 14: 0.8, 16: 1.2, 6: 1.2 },
  '縄：亀甲縛り': { 0: 0.8, 1: 0.8, 2: 0.8, 14: 1.2, 16: 0.8, 6: 1.2 },
  '縄：逆海老': { 0: 1.2, 1: 1.2, 2: 1.2, 14: 1.2, 16: 1.2, 6: 1.5 },
  '縄：足吊': { 0: 1.2, 1: 1.2, 2: 1.2, 14: 1.2, 16: 1.2, 6: 1.5 },
  吊り: { 0: 1.2, 1: 1.2, 2: 1.2, 14: 1.2, 16: 1.2, 6: 1.2 },
  Ｍ字開脚: { 0: 2.0, 1: 2.0, 2: 1.5, 14: 0.8, 16: 1.5, 6: 1.0 },
  床: { 0: 1.5, 1: 1.5, 2: 1.5, 14: 2.0, 16: 1.5, 6: 1.0 },
  四つん這い: { 0: 1.5, 1: 1.5, 2: 2.0, 14: 1.0, 16: 1.5, 6: 1.0 },
  縄: { 0: 1.2, 1: 1.2, 2: 1.2, 14: 1.2, 16: 1.0, 6: 1.2 },
});

/**
 * 把当前拘束族的 SOURCE 乘率作用到已写好的 SOURCE 上（AM `TRACHECK.ERB:87-157`）。
 *
 * @param {number} cid 目标
 * @param {(i: number) => number} getter 读 SOURCE（`source:${cid}:i`）
 * @param {(i: number, v: number) => void} setter 写 SOURCE
 * @returns {boolean} 是否施加了（未拘束 / 族无乘率表 ⇒ false）
 */
function apply_restraint_source_rates(cid, getter, setter) {
  if (!is_bound(cid)) return false;
  const r = restraint_of(cid);
  if (!r) return false;
  const rates = RESTRAINT_SOURCE_RATES[r.key];
  if (!rates) return false;
  for (const [axis, rate] of Object.entries(rates)) {
    if (rate === 1) continue; // 手枷 与表内的 1.00 项：等价于不乘
    const i = Number(axis);
    setter(i, Math.trunc((getter(i) * rate * 100) / 100));
  }
  return true;
}


/**
 * AM `COMABLE_DEF.ERB:275` 那道「**手不能用则拒**」的门（`COND("指の使用")`）。
 *
 * == AM 原文 ==
 * `COMF/COMABLE_DEF.ERB:270-278`：
 *     ;手が拘束されている
 *     SELECTCASE ARG
 *     CASE 175
 *     CASE 3, 13, 14, 90, 92, 94, 97, 100, 104 TO 110, 172 TO 173, 176 TO 178, 180
 *         SIF COND("指の使用") == 0 → RETURNF 1（拒）
 * 而 `COND("指の使用")` 的真身在 `TRAIN/FUNCTION.ERB:1485-1488`：
 *     `SIF GETBIT(TEQUIP:ARG:拘束, 20) || CHECK_手套("指の使用禁止", ARG) → RETURNF 0`
 * ⇒ **判的是「对象（TARGET）的手」**，不是调教者的手。
 *
 * == 移植侧的原状 ==
 * `limb_state(cid)` 已经算出了 `can_use_hands`（本文件 `:299-311`，
 * 数据来自 `RESTRAINTS` 里各类型的 `hands: false`：基础绳缚/手足缚/亀甲缚/逆海老…），
 * 但**全树零消费者** —— 所有 able 都不调它 ⇒ 被绑住时**什么都不屏蔽**
 * （能选自慰/胸爱抚/指插入/剥开阴部等动手指令）。审计 `DEF-5-04`（confirmed）
 * 与 `DEF-5-05`（partial，订正后）都指到这里。
 *
 * == 号对照（**按名字逐条对**，不是猜）==
 * AM 的可达名单是 `3, 13, 14, 90, 92, 94, 97, 104, 106, 107, 172, 173`
 * （其余 100/108/109/110/175/176-178/180 在 AM 自身就是 `RETURN 0` 或不存在的空转条目）。
 * 本作有确切对位的 **7 个**：
 *   AM 3  自慰        → 本作 **3 自慰**
 *   AM 13 扒開阴道 ／ 14 扒開菊穴 → 本作 **7 自己扒开**（本作只有这一条扒开）
 *   AM 90 手淫        → 本作 **30 手淫**
 *   AM 92 乳交        → 本作 **32 乳交**
 *   AM 94 泡踊り      → 本作 **35 全身擦洗**（审计已查明 AM 的泡泡浴并入此条）
 *   AM 172 浴室PLAY → 本作 **58 浴室PLAY**
 *   AM 173 新妻PLAY → 本作 **59 新妻PLAY**
 * **没有对位、故意不列**（不猜）：AM 104 ぱふぱふ / 106 逆バイブ / 107 逆Ａバイブ
 * —— 本作 `yml/TrainCommand.yml` 里没有同名指令。
 *
 * ⚠ 2026-10-18 订正（操作者「B 补」）：**AM 97 ぱんつコキ 已不再属于「没有对位」**——
 *   它已落地为本作 **212 内褲冲**（`com-service.js` 的 `com212`，AM 对照核对的产出）。
 *   原文不列它的理由是「本作 TrainCommand.yml 里没有同名指令」，**该理由已被推翻**
 *   ⇒ **212 补进本表**。不补的后果：对象手被拘束时仍能用内褲冲，而 AM `COMABLE_DEF:275`
 *   是禁的（铁律 6：门与实现必须同源）。
 *
 * ⚠ 审计原 fix 里写的「读 `tequip:0:47`（拘束衣）」**不能用**：经对抗验证核实，
 * `tequip:${MASTER}:47` 全库**只被读**（`com-pushdown.js:170`）、**从未被写**
 * ⇒ 照抄会把这个门写死成永不触发。本实现**只用** `limb_state(cid).can_use_hands`。
 */
const HAND_BLOCKED_COMMANDS = Object.freeze([3, 7, 30, 32, 35, 58, 59, 212]);

/** 该指令是否因「对象的手不能用」而被拒（AM `COMABLE_DEF:275` 的对应物）。 */
function hands_blocked(id, cid = era_flag.target) {
  if (!HAND_BLOCKED_COMMANDS.includes(id)) return false;
  return !limb_state(cid).can_use_hands;
}

/**
 * `hands_blocked` 的**理由版**（#801 灰按钮提示「不能实行的理由」）。
 *
 * 判定与 `hands_blocked` **同一份底层量**（`limb_state().can_use_hands`），
 * 只多给一句玩家可读的说明 —— 门与提示必须同源，否则会出现「灰了却说不出
 * 为什么」或「理由与实际门不符」。
 *
 * @param {number} id 指令号
 * @param {number} [cid]
 * @returns {string|null} 不被挡时 null
 */
function hands_blocked_reason(id, cid = era_flag.target) {
  if (!hands_blocked(id, cid)) return null;
  const r = restraint_of(cid);
  return r
    ? `对方正被拘束着（${r.name}），手用不了`
    : '对方的手被绑住着，用不了手';
}

/**
 * 【⑦ DEF-5-08】AM `COND("脚の使用")` 的对应门。
 *
 * == AM 原文 ==
 * `TRAIN/FUNCTION.ERB:1489-1492`：
 *     CASE "脚の使用"
 *         SIF COND("種族：拉米亚", ARG) || GETBIT(TEQUIP:ARG:拘束, 21)
 *             RETURNF 0
 *         RETURNF 1
 * ⇒ 「拉米亚（无足）+ 拘束 bit21（足不可用）」两者之一 ⇒ 脚不可用。
 *   移植侧**没有拉米亚种族**（恒假），而 `RESTRAINTS` 各类的 `legs` 字段
 *   **已逐条对到 AM `COMF134_拘束する.ERB:133-205` 的位表达式**
 *   （`縄`类/`縄：逆海老`/`縄：足吊`/`床`/`Ｍ字開脚`/`四つん這い` = false，
 *    `縄：亀甲縛り`/`手枷`/`吊り` = true）⇒ **底层量现成**，缺的只是消费者。
 *
 * == 为什么名单是这 5 个（**这是验证者订正过的结论**）==
 * 审计原 fix 举的例子（「足交 38 与未拘束时完全一样」）**一半是错的** ✗：
 * `com-service.js:1477-1490` 的 `register(38, …)` 明写挂着 `tequip:44` 就返回 0
 * —— 足交**早就被挡**，而且比 AM **更严**（AM 对 亀甲縛り/手枷/吊り —— 腿可用 —— 是放行的）。
 * 真正**完全不读**拘束/腿状态的是这两组：
 *   - `com-bath.js:601-612` 的 `able_a_reverse` → 本作 **155 / 156 / 157**（Ａ系逆性交）
 *   - `com-pushdown.js:181-191 / :309-323` 的 `able158 / able159`（推倒系）
 * ⇒ 足吊 / 床 / Ｍ字開脚 时这 5 条在 AM 被挡、在移植侧放行 —— 这才是这道门缺失的可见面。
 */
const LEG_BLOCKED_COMMANDS = Object.freeze([155, 156, 157, 158, 159]);

/** 该指令是否因「对象的脚不能用」而被拒（AM `COND("脚の使用")` 的对应物）。 */
function legs_blocked(id, cid = era_flag.target) {
  if (!LEG_BLOCKED_COMMANDS.includes(id)) return false;
  return !limb_state(cid).can_use_legs;
}

/**
 * `legs_blocked` 的**理由版**（#801；与判定同源，只多一句说明）。
 * @param {number} id 指令号
 * @param {number} [cid]
 * @returns {string|null}
 */
function legs_blocked_reason(id, cid = era_flag.target) {
  if (!legs_blocked(id, cid)) return null;
  const r = restraint_of(cid);
  return r
    ? `对方正被拘束着（${r.name}），腿张不开`
    : '对方的腿被固定着，用不了腿';
}

/**
 * 魔王侧「体位系」指令集 —— AM `60 TO 89` 那一段的**语义对应物**。
 *
 * 逐条对照（AM 号 → 魔王号，依据见 `AM-MW-COM-MAP.md`）：
 *   60 正常位→20 ／ 61 後背位→21 ／ 62 開脚屈曲位→136 ／ 63 対面座位→22
 *   64 背面座位→23 ／ 65 騎乗位→34 ／ 66 挿入刺激Ｇ点→120 ／ 67 挿入子宮口→121
 *   70 Ａ正常位→26 ／ 71 Ａ後背位→27 ／ 72 Ａ開脚屈曲位→137 ／ 73 Ａ対面→28
 *   74 Ａ背面→29 ／ 75 Ａ騎乗位→36 ／ 80 磨鏡→63 ／ 81 雙乳間抽插→152
 *   82 乳頭奸→138 ／ 83 尿道正常位→140 ／ 84 尿道後背位→141 ／ 85→142
 *   86→143 ／ 87→144 ／ 88 尿道騎乗位→145
 * **不移植**：68 子宮挿入、69、89（魔王无对应）
 */
const POSITIONS = Object.freeze([
  20, 21, 22, 23, 26, 27, 28, 29, 34, 36, 63,
  120, 121, 136, 137, 138, 140, 141, 142, 143, 144, 145, 152,
]);

/** AM 号 → 魔王号（本表用到的散项；`null` = 魔王无对应，不移植） */
const SINGLE = Object.freeze({
  1: 1, // 舐陰
  9: 9, // 舐肛
  91: 31, // 口交 → 口交(奴)
  93: 33, // 素股 → 股间性交
  125: 155, // Ａ正常位奉仕
  126: 156, // Ａ後背位奉仕
  127: 157, // Ａ騎乗位侵犯
  140: 80, // 強制口交
  145: 72, // 剃毛 → 刮阴毛
  148: 87, // ピアッシング → 穿环
  150: 124, // 深喉
  151: 147, // 尿道ブジー → 尿道探针
});

/**
 * AM `COMABLE_DEF.ERB:286-338` 的 7 张黑名单，转写为**魔王号**。
 *
 * ⚠ **键是「位族」不是类型名**：`BIND("縄", …)` 判的是 **bit40**，
 * 而 亀甲縛り/手足縛 也含 bit40 —— 它们经 `ELSEIF` 链落进「縄」这一族。
 * 类型 → 族的对应见各类型的 `bind_family` 字段。
 *
 * 每项 = AM 原文的两条 `CASE`（并集），已展开成魔王号并去重；
 * `am` 字段保留 AM 原文，便于复核。
 */
const RESTRAINT_BLOCKS = Object.freeze({
  // AM `:290-293`：CASE 61,66 TO 69,71 / CASE 1,9,60 TO 89,145,148,151
  '縄：逆海老': {
    am: ['61,66 TO 69,71', '1,9,60 TO 89,145,148,151'],
    ids: [...POSITIONS, 1, 9, 72, 87, 147],
  },
  // AM `:297-300`：CASE 60,61,66 TO 69,70,71,83,84 / CASE 60 TO 89,93,99,120,121,125,126
  '縄：足吊': {
    am: ['60,61,66 TO 69,70,71,83,84', '60 TO 89,93,99,120,121,125,126'],
    ids: [...POSITIONS, 33, 155, 156],
  },
  // AM `:305-307`：CASE 80,93,99,120,121,125,126
  '縄': {
    am: ['80,93,99,120,121,125,126'],
    ids: [63, 33, 155, 156],
  },
  // AM `:311-314`：CASE 61,66 TO 69,71,84 / CASE 60 TO 89,93,99,120 TO 129,171
  '四つん這い': {
    am: ['61,66 TO 69,71,84', '60 TO 89,93,99,120 TO 129,171'],
    ids: [...POSITIONS, 33, 155, 156, 157],
  },
  // AM `:317-321`：`;拘束床 / ELSEIF BIND(床, TEQUIP:拘束)` →
  //   `CASE 60, 66 TO 69, 70, 83, 122, 127` + `CASE 60 TO 80, 93, 99, 120 TO 129, 171`
  //
  // ⚠ **2026-10-16 修正（审计 DEF-6-01）**：这里原本是**手写数组** ✗
  //   `[20,120,121,26,140,136,137,21,27,137,33,155,156,157]`，
  //   而其余各族（如上面的「四つん這い」）用的是 `[...POSITIONS, …]` 展开 ✓。
  //   手写的结果是**漏了 7 个号**：对面座位(22)/背面座位(23)/骑乘位(34)/
  //   Ａ対面座位(28)/Ａ背面座位(29)/Ａ騎乗位(36)/磨鏡(63)
  //   ⇒ **绑在床架上时这些指令仍可选**（玩家会看到「绑了个寂寞」）。
  //   按 AM 并集（`60 TO 80` 含 61-65/71-75，另有 83/93/99/120-129/171）
  //   与移植侧号表（`restraint.js:325-330`：63→22、64→23、65→34、73→28、74→29、75→36、80→63），
  //   结果正好是 `POSITIONS` 全体 + 33/155/156/157 ⇒ **改用与兄弟项同一表达式**，不再手写。
  // AM `:317-321`：CASE 60,66 TO 69,70,83,122,127 / CASE 60 TO 80,93,99,120 TO 129,171
  //
  // ⚠ **2026-10-16 修（⑦ DEF-6-01）**：这里原先是 `[...POSITIONS, 33, 155, 156, 157]` ✗ ——
  //   而 `POSITIONS` 是 **AM `60 TO 89` 的全集**（移植侧自己的注释就是这么写的），
  //   可 AM 的**床**只列到 **`60 TO 80`** ⇒ 用全集会让本作**比 AM 多挡 8 个号**
  //   （AM 81→152、82→138、84-88→141-145；这些在床里 AM 是放行的）。
  //   另两族（Ｍ字開脚 / 吊り）的 AM 原文确实是 `60 TO 89,91,…`，所以它们用 `POSITIONS` 是对的
  //   —— **只有床这一族该收窄**。
  //
  // `ids` 的推导（AM 并集 35 号 → 本作有对位的 20 号；另 15 号本作无对位，见下）：
  //   60→20 61→21 62→136 63→22 64→23 65→34 66→120 67→121 70→26 71→27 72→137
  //   73→28 74→29 75→36 80→63 83→140 93→33 125→155 126→156 127→157
  // **无对位因而不列**（记档）：68/69（子宮挿入等）、76-79（Ａ系追加位）、99、
  //   120-124（AM 的 V 系逆性交 —— 整个没移植，见 §35 的 `C3-01` 出范围裁定）、
  //   128/129、171。
  '床': {
    am: ['60,66 TO 69,70,83,122,127', '60 TO 80,93,99,120 TO 129,171'],
    ids: [20, 21, 22, 23, 26, 27, 28, 29, 34, 36, 63, 120, 121, 136, 137, 140, 33, 155, 156, 157],
  },
  // AM `:325-328`：CASE 60,70,83 / CASE 60 TO 89,91,93,98,99,120 TO 129,140,150,171
  'Ｍ字開脚': {
    am: ['60,70,83', '60 TO 89,91,93,98,99,120 TO 129,140,150,171'],
    ids: [...POSITIONS, 31, 33, 155, 156, 157, 80, 124],
  },
  // AM `:332-335`：CASE 60,61,70,71,83,84 / CASE 60 TO 89,91,93,98,99,120 TO 129,140,148,150,151,171
  '吊り': {
    am: ['60,61,70,71,83,84', '60 TO 89,91,93,98,99,120 TO 129,140,148,150,151,171'],
    ids: [...POSITIONS, 31, 33, 155, 156, 157, 80, 87, 124, 147],
  },
});

/**
 * 该拘束类型是否封锁该指令。
 * @param {number} comId 魔王指令号
 * @param {number} [cid]
 * @returns {boolean}
 */
function restraint_blocks(comId, cid = era_flag.target) {
  if (!is_bound(cid)) return false;
  const r = restraint_of(cid);
  if (!r || !r.bind_family) return false; // 手枷一族在 AM 的 7 张表里没有条目
  const blk = RESTRAINT_BLOCKS[r.bind_family];
  return !!blk && blk.ids.includes(comId);
}

/**
 * `restraint_blocks` 的**理由版**（#801；与判定同源，只多一句说明）。
 *
 * 拘束黑名单是「这个姿势做不了这条」，所以理由要报**当前拘束名**
 * （`縄：手足縛` → 显示「手足缚」），玩家才知道要先解绑哪一件。
 *
 * @param {number} comId 指令号
 * @param {number} [cid]
 * @returns {string|null}
 */
function restraint_block_reason(comId, cid = era_flag.target) {
  if (!restraint_blocks(comId, cid)) return null;
  const r = restraint_of(cid);
  return r
    ? `对方正被拘束着（${r.name}），这个姿势做不了`
    : '对方正被拘束着，这个姿势做不了';
}


/**
 * 按 AM `@SOURCE_COM134`（`COMF134_拘束する.ERB:16-101`）写魔王的 SOURCE 槽。
 *
 * **逐条转写**，槽位映射用本项目已确立的约定（`com-urethra.js:465`
 * 「逸脱并入屈从，恐惧走逃离」—— 魔王无「恐惧」槽）：
 *
 * | AM | 本移植 | 说明 |
 * |---|---|---|
 * | `SOURCE:0:疼痛` | 6 | |
 * | `SOURCE:0:露出` | 12 | AM 的「羞恥」组 |
 * | `SOURCE:0:屈従` | 13 | |
 * | `SOURCE:0:逸脱` | **13** | 并入屈从 |
 * | `SOURCE:0:恐惧` | **14 逃离** | 无「恐惧」槽，取语义最近者 |
 * | `SOURCE:0:Ｂ快楽` | 17 乳房快感 | bit24 胸 |
 * | `SOURCE:0:Ｃ快楽` | 0 阴核快感 | bit25 胯下 |
 *
 * **未解除时**（类型为 0）等级全 0 → 只剩 AM 的基底
 * （疼痛 100 / 恐惧 100 / 露出 500 / 屈従 1000 / 逸脱 500），
 * 与 AM 里 `TEQUIP:拘束 = 0` 时 `GETBIT(0, n)` 全假的结果一致。
 *
 * @param {number} [cid]
 * @returns {{pain:number,shame:number,fear:number,docility:number,deviate:number}}
 *   写进槽位前的中间量（便于探针断言）
 */
function apply_restraint_source(cid = era_flag.target) {
  const lv = restraint_levels(cid); // {pain, shame, fear}，0-3 级
  const ADD_HURT = [0, 500, 2000, 6000]; // AM `:42-54` 的三档（bit0/1/2）
  const ADD_DOC = [0, 500, 1500, 3000]; // 同三档对 屈従/逸脱 的加成
  const pain = 100 + ADD_HURT[lv.pain]; // AM `:35`
  const shame = 500 + ADD_HURT[lv.shame]; // AM `:37`
  const fear = 100 + ADD_HURT[lv.fear]; // AM `:36`
  const docility =
    1000 + ADD_DOC[lv.pain] + ADD_DOC[lv.shame] + ADD_DOC[lv.fear]; // AM `:38`+ `:44/59/74`
  let deviate =
    500 + ADD_DOC[lv.pain] + ADD_DOC[lv.shame] + ADD_DOC[lv.fear]; // AM `:39`+ 同上
  // AM `:87-99`：抖M属性（ABL:21）对 逸脱 的乘数
  const MASO_TIMES = [1, 0.8, 0.6, 0.4, 0.2, 0.05];
  deviate = Math.floor(deviate * MASO_TIMES[Math.min(abl(cid, 21), 5)]);

  era.set(`source:${cid}:6`, pain); // 疼痛
  era.set(`source:${cid}:12`, shame); // 露出
  era.set(`source:${cid}:13`, docility + deviate); // 屈从（逸脱并入）
  era.set(`source:${cid}:14`, fear); // 逃离（恐惧走这条）

  // AM `:30-33`：bit24 胸 → Ｂ快楽 ；bit25 胯下 → Ｃ快楽
  //   `CALCF("Ｂ刺激", 0, 10)` / `CALCF("Ｃ刺激", 0, 10)` —— tier 0
  const lim = limb_state(cid);
  if (lim.chest_exposed) {
    era.set(`source:${cid}:17`, calc_stimulus('B', abl(cid, 1), 0, 10, cid));
  }
  if (lim.groin_exposed) {
    era.set(`source:${cid}:0`, calc_stimulus('C', abl(cid, 0), 0, 10, cid));
  }
  return { pain, shame, fear, docility, deviate };
}

module.exports = {
  CFLAG_RESTRAINT_TYPE,
  RESTRAINTS,
  restraint_id,
  restraint_of,
  is_bound,
  is_restraint,
  set_restraint,
  limb_state,
  restraint_levels,
  // 【⑦ DEF-5-04/05】AM `COMABLE_DEF:275`「手不能用则拒」的对应物 —— 之前底层量
  //   `limb_state().can_use_hands` 现成却零消费，这次接进 train-loop 的统一扫描。
  HAND_BLOCKED_COMMANDS,
  hands_blocked,
  hands_blocked_reason,
  // 【⑦ DEF-5-08】AM `COND("脚の使用")` 的对应物（名单见其注释：验证者订正过的 5 个号）
  LEG_BLOCKED_COMMANDS,
  legs_blocked,
  legs_blocked_reason,
  // 【⑦ N8-008】AM `TRACHECK.ERB:87-157` 的「拘束による身体の感覚の補正」（六轴乘率）
  RESTRAINT_SOURCE_RATES,
  apply_restraint_source_rates,
  POSITIONS,
  RESTRAINT_BLOCKS,
  restraint_blocks,
  restraint_block_reason,
  apply_restraint_source,
};
