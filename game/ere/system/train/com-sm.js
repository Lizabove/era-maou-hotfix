/**
 * @file 调教指令 40–49「SM 系」族：com40-49 真身 + equip_com43-49 装备
 * 持续效果 + com_able_family 的 40-49 号可用性 + train_message_a/b 分支 +
 * get_adv_com 的 CASE 40 升格规则（issue #223，J13——#209 结论 6 的
 * 「四样装齐」）。
 *
 * == 变量承载（com0-caress.js 同款，#44/#45 实证） ==
 *
 *   - SOURCE:xx → `source:${cid}:${xx}`；UP:xx → `delta:${cid}:${xx}`；
 *     LOSEBASE → `deltabase` 的负值累加；结算都在回合循环（train-loop.js）。
 *   - TEQUIP:43-49（眼罩/绳/口塞/灌肠+肛塞/拘束衣/—/电极）是本族的装备位，
 *     属主 train（ownership/tequip-ownership.yml "43-47"/"49"），域内直写；
 *     桶随 beginTrain 建、endTrain 删。
 *   - T（= T:0，触手回合计数）→ `t:0`：写者是本族 com46/com49 的触手支，
 *     消费者是触手族的 100 号装备持续位（随 J17）——yml/T.yml 建桶
 *     （单字母数组变量，本文件首次写入）。
 *   - NOITEM → `noitem:0`：全库无写点、恒 0（yml/NOITEM.yml 建桶，文件头
 *     有说明）。「ITEM:x == 0 && NOITEM == 0」在当前移植面下等价于
 *     「没有该道具就不可执行」。
 *   - EXP:1（肛门经验）/ EXP:30（被虐快乐经验）/ EXP:50（异常经验）属主
 *     dungeon（ownership/exp-ownership.yml）——跨域写走门面
 *     chara(cid).dungeon.<字段>（#71）；EXP:23/40/41/51 属主 train，直写。
 *
 * == get_adv_com CASE 40 与升格跳转的落点（#213 签名） ==
 *
 * com40 头部的升格跳转：规则体注册进 adv_com_family（CASE 40 → 132
 * 背后位・打屁股）；升格命中时以 com_family.call(升格号) 同位调用。
 * **132 属 J19（追加与高级族，真身已交付 com-advanced.js）**，这张工单
 * 只交规则与跳转位：升格命中时以 com_family.call(升格号) 同位调用。
 *
 * == equip_com43-49 的接入（本族自带的六个持续效果函数） ==
 *
 * 持续效果由 source-check 结算按链逐位调用——链与族在 com-family.js
 * （EQUIP_COM_CHAIN / equip_com_family），消费循环在
 * event/source-check.js。11-19（道具族，com-toy.js）/53-59（特殊族，
 * com-special.js）/89（重度族，com-hardcore.js）/100、108（触手族，
 * com-tentacle.js）**均已随各自族工单落地**。（原注释写「缺失位仍落占位行」
 * 与「随各自族工单注册」——占位回落已随 #565 删除、各族也已交付，本条订正。）
 *
 * == 三处已核的微妙点（防「顺手修正」） ==
 *
 *   - train_message_a 的 40-42 分支条件 `SELECTCOM == 40 || SELECTCOM == 41
 *     || SELECTCOM == 42 && TFLAG:899 <= 1`：&& 与 || **同优先级、左结合**
 *     （operators.md 优先级表），等价于 (40||41||42) && TFLAG:899<=1
 *     ——三条指令都吃失神检查，不是只钳 42。
 *   - 肛门经验的 EXPLV 档：com46/com49 的**本体**与 equip_com46 都用
 *     EXPLV:n/2（半阈值），唯 equip_com49 用整阈值（EXPLV:2/3/4/5 不除
 *     2）——四处阶梯两形并存，互异不改，不归一。
 *   - 40 号可用性检查的助手判定 ABL:ASSI:20 < 2、41/42 是 < 3（SM 系内部
 *     互异）。
 */

const era = require('#/era-electron');
const { emit_stature_flavor } = require('#/system/train/stature-gate');
const passout_state = require('#/system/train/passout-state');
// 【#801】可用性检查的否决理由通道（灰按钮点开显示「不能实行的理由」）
const { deny } = require('#/system/train/able-reason');
const era_flag = require('#/era-utils/era-flag');
const {
  EQUIP_COM_CHAIN,
  com_able_family,
  com_family,
  equip_com_family,
} = require('#/system/train/com-family');

// 【0.5.0 需求 4 补丁 2026-10-25】升格跳转的探测守卫（见 exec-gate.js）
const exec_gate = require('#/system/train/exec-gate');
const {
  RESTRAINTS, is_bound, restraint_of, set_restraint,
  apply_restraint_source,
} = require('#/system/train/restraint');
const { calc_stimulus } = require('#/system/train/com-bath');
// 【2026-10-19 补件·工单 AM33→164】AM `SOURCE_EXABL(x,"指靈活",PLAYER)` 的移植版
//   （本作无 `ABL:指靈活/腰靈活` ⇒ 既有口径**退化到 `abl:12 技巧`**，
//    见 `com-urethra.js:571-593` 该函数头注与 `docs/20:6990`）。
const { source_exabl } = require('#/system/train/com-urethra');
// 插入类「液体追加」共用尾巴（2026-10-22 拍板 A）
const { add_v_liquid } = require('#/system/train/insertion-liquid');
const { no_new_wife, no_outdoor, need_bath } = require('#/system/train/play-limit');
const { adv_com_family, get_adv_com } = require('#/system/train/com-adv');
const {
  train_message_a_family,
  train_message_b,
  train_message_b_family,
} = require('#/system/train/train-message');
const { chara } = require('#/facade/chara');
const { chara_callname } = require('#/utils/callname-utils');
const { PALAMLV } = require('#/era-utils/palam-level');
const { soiling_cloth_no2 } = require('#/system/train/cloth');
const { clothtype_special_text } = require('#/page/page-clothtype');
// —— 读数缺省处理（未声明下标 undefined → 0，#13；包装层 getter 一律 || 0） ——

const tq = (cid, i) => era.get(`tequip:${cid}:${i}`) || 0;
const set_tq = (cid, i, v) => era.set(`tequip:${cid}:${i}`, v);
const src = (cid, i) => era.get(`source:${cid}:${i}`) || 0;
const set_src = (cid, i, v) => era.set(`source:${cid}:${i}`, v);
const add_src = (cid, i, v) => era.add(`source:${cid}:${i}`, v);
const abl = (cid, i) => Math.floor(era.get(`abl:${cid}:${i}`) || 0);
const tal = (cid, i) => era.get(`talent:${cid}:${i}`) || 0;
// 【⑦ N8-003】AM `INSERT("挿入")` 的对位物：本作 `position-state.js` 的
//   `portcflag:{cid}:体位组`（非 0 = 正插在某个体位里）。该状态是 2026-10-16
//   落地体位互斥时建的（见 `system/train/position-state.js` 文件头）。
const {
  current_group: current_position_group,
  is_v_inserted,
} = require('#/system/train/position-state');
const palam = (cid, i) => era.get(`palam:${cid}:${i}`) || 0;
const add_lose = (cid, i, v) => era.add(`deltabase:${cid}:${i}`, -v);
const add_up = (cid, i, v) => era.add(`delta:${cid}:${i}`, v);

// 【0.8.4-r1 经验档位对齐 · 操作者 2026-11-06 拍板 B】插入族「私处经验」统一按
//   `ABL:2 Ｖ感覚` 分档，与 `com-vaginasex.js:442-453` 的 `com_after_vagina_sex()`
//   同表（<=1 → 2、<=4 → 3、<=7 → 4、其余 5）。
//   166/167 不经过那条公共尾巴 —— 云端先给的是固定 +1，比正常位（20-23）还低，
//   同一次插入经验不一致，故改走本函数。
function add_private_exp(cid) {
  const lv = abl(cid, 2);
  const s = lv <= 1 ? 2 : lv <= 4 ? 3 : lv <= 7 ? 4 : 5;
  chara(cid).dungeon.私处经验 += s;
  era.print(`私处经验+${s}`);
  return s;
}

/** times(v, m)：整数乘小数后截断（TIMES 语义，source-check.js 同款） */
const times = (v, m) => Math.floor(v * m);

/**
 * EXPLV（经验等级阈值）：0,1,4,20,50,200。PALAMLV 复用
 * era-utils/palam-level.js。
 */
const EXPLV = [0, 1, 4, 20, 50, 200];

/** NOITEM：全库无写点，恒 0 → 道具持有检查生效 */
const noitem = () => era.get('noitem:0') || 0;

/** 持有检查（各号可用性检查共用的「ITEM:x == 0 && NOITEM == 0」写法） */
const has_item = (i) => (era.get(`item:${i}`) || 0) > 0 || noitem() !== 0;

/** PALAM:i 对 PALAMLV:n 的档位比较用阈值（n = 1..4） */
const palam_below = (cid, i, n) => palam(cid, i) < PALAMLV[n];

/**
 * 百合/断背经验共通段（com40/41/42 的 +2、equip_com43-46/49 的 +1、
 * com48 的 +3——男女一致才发生；经验名直书字面，com0 同款）。
 * @param {number} cid 目标
 * @param {number} player 调教者
 * @param {number} gain 增量
 */
function same_sex_exp(cid, player, gain) {
  if (!tal(cid, 122) && !tal(player, 122)) {
    era.print(`百合经验+${gain}`);
    era.add(`exp:${cid}:40`, gain);
  } else if (tal(cid, 122) && tal(player, 122)) {
    era.print(`断背经验+${gain}`);
    era.add(`exp:${cid}:41`, gain);
  }
}

/**
 * 爱情经验共通段（com40/41/42/44/48 的尾部；E 的取值各指令自定）：
 * CFLAG:2（好感度累计）≥ 1000 且主人亲自调教——40/41/42/44 另要求
 * （ABL:21 ≥ 3 || TALENT:88 受虐狂），48 不要求。
 * @param {number} cid 目标
 * @param {number} gain 增量（E）
 * @param {boolean} [maso_gate] 40/41/42/44 传 true 时叠加抖M/受虐狂门
 */
function love_exp(cid, gain, maso_gate = false) {
  const base_ok = (era.get(`cflag:${cid}:2`) || 0) >= 1000;
  const gate_ok = maso_gate ? abl(cid, 21) >= 3 || tal(cid, 88) !== 0 : true;
  if (base_ok && gate_ok && era_flag.assiplay === 0) {
    era.print(`爱情经验+${gain}`);
    era.add(`exp:${cid}:23`, gain);
  }
}

/**
 * 主人经验（TFLAG:30 += 1）共通段：主人亲自调教且抖M气质达门槛。
 * TFLAG:30 即主人经验计数。
 * @param {number} cid 目标
 * @param {number} maso_min ABL:21 下限（40 为 1、41 为 2、42 为 3、绳持续为 2）
 */
function master_exp(cid, maso_min) {
  if (era_flag.assiplay === 0 && abl(cid, 21) >= maso_min) {
    era.add('tflag:30', 1);
  }
}

/**
 * 紧缚经验档（com43/44 的 LOSEBASE 消费减免）：EXP:51
 * （紧缚经验）越高扣得越少。43/44 用半阈值（EXPLV:3/2、EXPLV:4/2）。
 * @param {number} cid 目标
 * @param {[number, number][]} tiers 三档的 [体力, 气力] 扣减
 * @returns {[number, number]}
 */
function bondage_cost(cid, tiers) {
  const e = era.get(`exp:${cid}:51`) || 0;
  const idx = e < EXPLV[3] / 2 ? 0 : e < EXPLV[4] / 2 ? 1 : 2;
  return tiers[idx];
}

/**
 * 欲情档系数（PALAM:5 对 PALAMLV:1-4，43/44/46/49 的乘法链共形）：
 * 0.80 / 0.90 / 1.00 / 1.10 / 1.20。
 * @param {number} cid 目标
 * @returns {number}
 */
function lust_factor(cid) {
  return palam_below(cid, 5, 1)
    ? 0.8
    : palam_below(cid, 5, 2)
      ? 0.9
      : palam_below(cid, 5, 3)
        ? 1
        : palam_below(cid, 5, 4)
          ? 1.1
          : 1.2;
}

/**
 * 顺从档系数（ABL:10，43/44/46/49 的乘法链共形）：
 * 0.40 / 0.60 / 0.80 / 1.00 / 1.10 / ELSE 1.20。
 * @param {number} cid 目标
 * @returns {number}
 */
function obey_factor(cid) {
  const o = abl(cid, 10);
  return o === 0
    ? 0.4
    : o === 1
      ? 0.6
      : o === 2
        ? 0.8
        : o === 3
          ? 1
          : o === 4
            ? 1.1
            : 1.2;
}

/**
 * 顺从档系数（ABL:10，46/49 的 SOURCE:2 乘法链——肛门系表，与 43/44 的
 * obey_factor 数值不同）：0.80 / 0.90 / 1.00 / 1.10 / 1.20 / ELSE 1.30。
 * @param {number} cid 目标
 * @returns {number}
 */
function anal_obey_factor(cid) {
  const o = abl(cid, 10);
  return o === 0
    ? 0.8
    : o === 1
      ? 0.9
      : o === 2
        ? 1
        : o === 3
          ? 1.1
          : o === 4
            ? 1.2
            : 1.3;
}

/**
 * 抖M气质档系数（ABL:21，43/44 的 SOURCE:10 乘法链）：
 * 0.80 / 1.00 / 1.30 / 1.60 / 2.00 / ELSE 3.00。
 * @param {number} cid 目标
 * @returns {number}
 */
function maso_factor(cid) {
  const m = abl(cid, 21);
  return m === 0
    ? 0.8
    : m === 1
      ? 1
      : m === 2
        ? 1.3
        : m === 3
          ? 1.6
          : m === 4
            ? 2
            : 3;
}

/**
 * 体型三连（魁梧 99 ×0.80 / 娇小 100 ×2.00 / 未熟 135 ×2.00——46/49 的
 * 苦痛侧与 EQUIP 版的 C 侧共形）。
 * @param {number} cid 目标
 * @param {number} v 被乘值
 * @returns {number}
 */
function body_factor(cid, v) {
  let out = v;
  if (tal(cid, 99)) {
    out = times(out, 0.8);
  }
  if (tal(cid, 100)) {
    out = times(out, 2);
  }
  if (tal(cid, 135)) {
    out = times(out, 2);
  }
  return out;
}

/**
 * 肛门敏感/钝感修正（TALENT:105 ×1.50 / 106 ×0.60——46/49 对
 * SOURCE:6/13/14 三格共乘。名字表 105=肛门钝感、106=肛门敏感，系数与
 * 名字的对应保持不动，不「修正」）。
 * @param {number} cid 目标
 * @param {number} v 被乘值
 * @returns {number}
 */
function anal_sense_factor(cid, v) {
  if (tal(cid, 105)) {
    return times(v, 1.5);
  }
  if (tal(cid, 106)) {
    return times(v, 0.6);
  }
  return v;
}

// —— com40：打屁股 ——

/**
 * PALAM:9（苦痛）档 → SOURCE:6（40 为 300-1800、41 为 1000-4000、
 * 42 为 3000-4500——三指令各表，见各调用处）
 */
const PAIN_LADDERS = {
  40: [300, 500, 800, 1200, 1800],
  41: [1000, 1500, 2200, 3000, 4000],
  42: [3000, 3300, 3600, 4000, 4500],
};

/** 苦痛档取值：PALAM:9 对 PALAMLV:1-4 的五档 */
function pain_source(cid, com) {
  const ladder = PAIN_LADDERS[com];
  const idx = palam_below(cid, 9, 1)
    ? 0
    : palam_below(cid, 9, 2)
      ? 1
      : palam_below(cid, 9, 3)
        ? 2
        : palam_below(cid, 9, 4)
          ? 3
          : 4;
  return ladder[idx];
}

/**
 * com40：打屁股。头部带升格跳转（→ CASE 40）。
 * @returns {Promise<number>} 返回 1（升格时为跳转目标的返回值）
 */
async function com40() {
  const target = era_flag.target;
  const player = era_flag.player;

  // 头部升格跳转——规则在 adv_com_family 的 40 号注册（文件尾），升格目标
  // 为 132；跳转通过 com_family 分发，返回值由调用方透传。
  const upgraded = await get_adv_com(40);
  if (upgraded !== 40) {
    return jump_to_advanced(upgraded);
  }

  era.print('打屁股'); // 指令名标题行
  // B 文（本族 B 分支在本文件尾注册）
  await train_message_b();

  // 実際には苦痛があるため（LOSEBASE 负向累加，见文件头）
  add_lose(target, 0, 80);
  add_lose(target, 1, 40);

  // —— SOURCE 计算（AM `COMF130_スパンキング.ERB:25-53`，⑦ N8-003 补齐）——
  //   AM 原文：
  //     :28  `SOURCE:0:露出 = 200`
  //     :30  `SOURCE:0:逸脱 = 500`
  //     :33-44 `SELECTCASE PALAM:苦痛` → 疼痛 = 300 / 500 / 800 / 1200 / 1800（五档）
  //     :46  `SOURCE:0:屈従 += MULTIPLY(SOURCE:0:疼痛 / 2, 100 + ABL:PLAYER:施虐属性*20)`
  //     :49-53 `IF INSERT("挿入")` → `TIMES 疼痛 0.50` / `TIMES 露出 1.50` / `TIMES 屈従 1.50`
  //
  //   ⚠ **原先移植侧有两处偏差**：
  //     ① `:30` 的**逸脱 500** 被写进了 **slot 14（逃离/反感）** ✗ —— 而本项目的统一约定是
  //        「**魔王无「逸脱」轴 → 并入 `SOURCE:13` 屈从**」（`com-bath.js:244` 的原文，
  //         见交接手册 §9）⇒ 应写 slot 13。AM 在打屁股里**没有**恐惧/反感项。
  //     ② `:46` 的屈従加算与 `:49-53` 的插入态三倍率**整块没有** ✗。
  //   `MULTIPLY(a,b)` = `a*b/100`（复数文件头已记明），此处直接写成普通算式。
  set_src(target, 12, 200); // SOURCE:12 露出 = 200
  set_src(target, 6, pain_source(target, 40)); // 苦痛档（AM :33-44，逐值一致 ✓）

  // 屈从：AM 的 `逸脱 500` 并入 slot13（本项目统一处理）+ `:46` 的加算
  let docility = 500;
  // `:46` 屈従 += MULTIPLY(疼痛/2, 100 + 调教者施虐属性*20)
  //   `ABL:PLAYER:施虐属性` → 本作 `abl(player, 20)`（抖S气质）
  docility += Math.trunc((Math.trunc(src(target, 6) / 2) * (100 + abl(player, 20) * 20)) / 100);

  // `:49-53` 挿入中（= 本作 `portcflag:体位组` 非 0）
  if (current_position_group(target) !== 0) {
    set_src(target, 6, Math.trunc((src(target, 6) * 50) / 100)); // 疼痛 ×0.50
    set_src(target, 12, Math.trunc((src(target, 12) * 150) / 100)); // 露出 ×1.50
    docility = Math.trunc((docility * 150) / 100); // 屈従 ×1.50
  }
  set_src(target, 13, docility);

  // —— 经验上升 ——
  same_sex_exp(target, player, 2); // 百合/断背 +2
  master_exp(target, 1); // ASSIPLAY == 0 && ABL:21 >= 1 → TFLAG:30 += 1

  love_exp(target, 1, true); // CFLAG:2 >= 1000 && (ABL:21>=3||受虐狂)

  return 1;
}

/**
 * com41：鞭。
 * @returns {Promise<number>} 返回 1
 */
async function com41() {
  const target = era_flag.target;
  const player = era_flag.player;

  era.print('鞭');
  await train_message_b();

  // 苦痛在身、体力气力扣得更重
  add_lose(target, 0, 100);
  add_lose(target, 1, 80);

  // —— SOURCE 计算 ——
  set_src(target, 14, 1000);
  set_src(target, 6, pain_source(target, 41));

  same_sex_exp(target, player, 2);
  master_exp(target, 2); // ABL:21 >= 2

  love_exp(target, 1, true);

  return 1;
}

/**
 * com42：针。
 * @returns {Promise<number>} 返回 1
 */
async function com42() {
  const target = era_flag.target;
  const player = era_flag.player;

  era.print('针');
  await train_message_b();

  // （LOSEBASE:0 += 0 是空扣，不落调用）；气力 20
  add_lose(target, 1, 20);

  // —— SOURCE 计算 ——
  set_src(target, 14, 1000);
  set_src(target, 6, pain_source(target, 42));

  same_sex_exp(target, player, 2);
  master_exp(target, 3); // ABL:21 >= 3

  love_exp(target, 1, true);

  return 1;
}

/**
 * 升格跳转（#213）：升格号在 com_family 内分发——
 * 升格表能返回的每个号都有真身，直调目标号并透传返回值；whenMissing 1
 * 即「目标缺失时返回 1」（本不该发生，防御语义）。
 * @param {number} com 升格后的 COM 号
 * @returns {Promise<number>}
 */
async function jump_to_advanced(com) {
  // 【0.5.0 需求 4 补丁 2026-10-25】静默探测中不跑没有判定段的升格目标
  //   （会有真结算；见 exec-gate.js 的 jump_allowed）。返回 0 = 本回合不算成功。
  if (!exec_gate.jump_allowed(com)) return 0;
  return com_family.call(com, { whenMissing: 1 });
}

// —— com43：眼罩 ——

/**
 * 欲情 × 顺从 × 抖M 的三连乘法链：com43 与 com44 共用系数表，
 * SOURCE:10 均通过这条链计算。
 * @param {number} cid 目标
 * @param {number} base 基础值（43 为 250、44 为 800）
 * @returns {number} 三档连乘后的值
 */
function obey_maso_chain(cid, base) {
  let v = times(base, lust_factor(cid)); // PALAM:5 欲情
  v = times(v, obey_factor(cid)); // ABL:10 顺从
  v = times(v, maso_factor(cid)); // ABL:21 抖M气质
  return v;
}

/**
 * com43：眼罩。装着/解除切换（TEQUIP:43 取反）。
 * @returns {Promise<number>} 返回 1
 */
async function com43() {
  const target = era_flag.target;

  era.print('眼罩');
  await train_message_b();

  // LOSEBASE:0 += 0 不产生扣减；紧缚经验减免采用半阈值。
  const [, lose1] = bondage_cost(target, [
    [0, 150],
    [0, 120],
    [0, 90],
  ]);
  add_lose(target, 1, lose1);

  // —— SOURCE 计算 ——
  // 基础三格 → 欲情/顺从/抖M 三连 → 倒错的（TALENT:80）×2
  let a = obey_maso_chain(target, 250);
  if (tal(target, 80)) {
    a = times(a, 2);
  }
  set_src(target, 10, a); // SOURCE:10 恭顺追加
  set_src(target, 12, 1000); // SOURCE:12 露出
  // SOURCE:14 = 500 → 胆怯（TALENT:10）×2
  set_src(target, 14, tal(target, 10) ? times(500, 2) : 500);

  // —— 经验上升 ——
  era.add(`exp:${target}:51`, 2); // EXP:51 紧缚经验
  era.print('紧缚经验+2'); // 保留全角字面

  // 眼罩の着脱
  set_tq(target, 43, 1 - tq(target, 43));

  return 1;
}

/**
 * com44：绳子。装着/解除切换（TEQUIP:44 取反）。
 * @returns {Promise<number>} 返回 1
 */
async function com44() {
  const target = era_flag.target;

  // 触手紧缚/绳 二支
  era.print(tq(target, 90) ? '触手捆绑' : '绳');
  await train_message_b();

  // 紧缚经验减免（半阈值，两 BASE 都扣）
  const [lose0, lose1] = bondage_cost(target, [
    [100, 150],
    [80, 120],
    [60, 90],
  ]);
  add_lose(target, 0, lose0);
  add_lose(target, 1, lose1);

  // —— 经验上升 ——
  era.add(`exp:${target}:51`, 5);
  era.print('紧缚经验+5');

  // —— 拘束类型的选择 / 解除（照 AM `COMF134_拘束する.ERB:242-284`）——
  // 装着中 → 解除（AM `:242-251`）；未装着 → 两级菜单选类型（AM `:253-284`）
  if (tq(target, 44) && is_bound(target)) {
    const r = restraint_of(target);
    era.print(`解开了${r ? r.name : '拘束'}……`);
    set_restraint(0, target); // 0 = 解除
    if (tq(target, 90)) {
      era.set('t:0', 0);
    }

  // —— SOURCE 计算（照 AM `@SOURCE_COM134`）——
  // 公式收在 `restraint.js` 的 `apply_restraint_source`（逐条转写 + 可测）。
  // ⚠ 在**动作之后**求值：解除时等级已归零 → 只剩 AM 的基底值。
  apply_restraint_source(target);
    love_exp(target, 1, true);
    return 1;
  }

  const picked = await pick_restraint_type();
  if (picked === null) {
    return 0; // 取消（AM 的 `TFLAG:指令中止 = 1`）
  }
  era.print(`束缚成「${picked.name}」……`);
  set_restraint(picked.id, target);
  if (tq(target, 90)) {
    era.set('t:0', 0);
  }

  // —— SOURCE 计算（照 AM `@SOURCE_COM134`）——
  // 公式收在 `restraint.js` 的 `apply_restraint_source`（逐条转写 + 可测）。
  // ⚠ 在**动作之后**求值：解除时等级已归零 → 只剩 AM 的基底值。
  apply_restraint_source(target);

  love_exp(target, 1, true);

  return 1;
}

/**
 * 拘束类型的两级选择（照 AM `COMF134:255-284` 的菜单结构与文案）。
 * 返回选中的类型条目；取消返回 `null`。
 * @returns {Promise<object|null>}
 */
async function pick_restraint_type() {
  const byKey = (k) => RESTRAINTS.find((r) => r.key === k);
  era.print('要如何束缚她……');
  era.drawLine();
  era.printButton('绳缚　　（以身体不能活动为目的的紧缚）', 0);
  era.printButton('魔银手铐（用手铐将双手拘束）', 1);
  era.printButton('魔银锁链（将手腕用锁链束缚、吊起身体）', 2);
  era.printButton('魔银高台（分开双腿的拘束≒分娩台）', 3);
  era.printButton('魔银床架（仰面躺在床上、固定住手脚）', 4);
  era.printButton('魔银桌台（四肢着地的趴跪、固定双腿）', 5);
  era.printButton('不、再考虑一下吧', 9);

  for (;;) {
    const r = await era.input();
    if (r === 9) return null;
    if (r === 0) {
      // 绳系子菜单（AM `:278-284`）
      era.print('具体的束缚方法是……');
      era.drawLine();
      era.printButton('手足缚（将手腕和脚腕互相束缚到一起）', 0);
      era.printButton('龟甲缚（将全身用绳索紧紧捆住，将胸部和耻丘格外凸显出来）', 1);
      era.printButton('反虾捆绑（将双手双脚在背面相互束缚住、像弯曲的虾一样）', 2);
      era.printButton('单足吊缚（上半身拘束、只将一只脚吊起）', 3);
      era.printButton('不、再考虑一下吧', 9);
      for (;;) {
        const r2 = await era.input();
        if (r2 === 9) return null;
        if (r2 === 0) return byKey('縄：手足縛');
        if (r2 === 1) return byKey('縄：亀甲縛り');
        if (r2 === 2) return byKey('縄：逆海老');
        if (r2 === 3) return byKey('縄：足吊');
      }
    }
    if (r === 1) return byKey('手枷');
    if (r === 2) return byKey('吊り');
    if (r === 3) return byKey('M字開脚');
    if (r === 4) return byKey('床');
    if (r === 5) return byKey('四つん這い');
  }
}

/**
 * com45：口塞。装着/解除切换（TEQUIP:45 取反）。
 * TEQUIP:45 是 kojo_message_com 头部检查之一（#213 接触面）：
 * TEQUIP:45 && SELECTCOM != 45 时跳过口上；本指令负责切换装备位。
 * @returns {Promise<number>} 返回 1
 */
async function com45() {
  const target = era_flag.target;

  era.print('口塞');
  await train_message_b();

  // 紧缚经验减免（半阈值）
  const [lose0, lose1] = bondage_cost(target, [
    [80, 100],
    [60, 80],
    [40, 60],
  ]);
  add_lose(target, 0, lose0);
  add_lose(target, 1, lose1);

  // —— SOURCE 计算 ——
  set_src(target, 6, 50); // SOURCE:6 疼痛
  set_src(target, 7, 50); // SOURCE:7 成瘾追加
  set_src(target, 12, 80); // SOURCE:12 露出
  set_src(target, 13, 150); // SOURCE:13 屈从
  set_src(target, 14, 80); // SOURCE:14 逃离
  set_src(target, 16, 80); // SOURCE:16 恭顺追加

  // —— 经验上升 ——
  era.add(`exp:${target}:51`, 2);
  era.print('紧缚经验+2');

  // 口塞の着脱
  set_tq(target, 45, 1 - tq(target, 45));

  return 1;
}

// —— com46：灌肠+肛塞 ——

/** ABL:3（肛门感觉）六档 → [SOURCE:2, SOURCE:13 基础] */
const ANAL_LADDER = [
  [80, 300],
  [250, 800],
  [600, 1400],
  [1000, 1800],
  [1300, 2100],
  [1700, 2400],
];

/** ABL:21（抖M气质）六档 → [S6, S8, S13, S14, S15] */
const MASO_WIDE_LADDER = [
  [2000, 1000, 200, 1000, 2000],
  [1600, 2000, 500, 1000, 1000],
  [1200, 1000, 800, 1000, 500],
  [800, 1000, 1200, 1000, 100],
  [600, 1000, 1500, 1000, 0],
  [400, 1000, 2000, 1000, 0],
];

/**
 * com46：灌肠+肛塞。装着/解除切换（TEQUIP:46 取反）。
 * @returns {Promise<number>} 返回 1
 */
async function com46() {
  const target = era_flag.target;

  // 触手灌肠/灌肠＋肛塞 二支
  era.print(tq(target, 90) ? '触手灌肠' : '灌肠+肛塞');
  await train_message_b();

  add_lose(target, 0, 60);
  add_lose(target, 1, 150);

  // —— SOURCE 计算 ——
  // ABL:3 六档（S2/S13）
  const anal = ANAL_LADDER[Math.min(abl(target, 3), 5)];
  set_src(target, 2, anal[0]);
  set_src(target, 13, anal[1]);

  // ABL:21 六档——**整组覆写**（含刚由 ABL:3 写下的 S13）
  const wide = MASO_WIDE_LADDER[Math.min(abl(target, 21), 5)];
  set_src(target, 6, wide[0]);
  set_src(target, 8, wide[1]);
  set_src(target, 13, wide[2]);
  set_src(target, 14, wide[3]);
  set_src(target, 15, wide[4]);

  // PALAM:3（润滑）：S2 ×0.4-1.8 + S6 += 800/500/300/120/100
  const wet = palam_below(target, 3, 1)
    ? 0.4
    : palam_below(target, 3, 2)
      ? 0.8
      : palam_below(target, 3, 3)
        ? 1
        : palam_below(target, 3, 4)
          ? 1.4
          : 1.8;
  set_src(target, 2, times(src(target, 2), wet));
  set_src(
    target,
    6,
    src(target, 6) +
      (palam_below(target, 3, 1)
        ? 800
        : palam_below(target, 3, 2)
          ? 500
          : palam_below(target, 3, 3)
            ? 300
            : palam_below(target, 3, 4)
              ? 120
              : 100),
  );

  // S2 再乘欲情 × 顺从（肛门系表）
  set_src(target, 2, times(src(target, 2), lust_factor(target)));
  set_src(target, 2, times(src(target, 2), anal_obey_factor(target)));

  // 体型三连（S6）
  set_src(target, 6, body_factor(target, src(target, 6)));

  // 肛门钝感/敏感（S6/S13/S14 三格共乘）
  set_src(target, 6, anal_sense_factor(target, src(target, 6)));
  set_src(target, 13, anal_sense_factor(target, src(target, 13)));
  set_src(target, 14, anal_sense_factor(target, src(target, 14)));

  // 看重贞操的处女（EXP:0 == 0 && TALENT:30）→ S13 /= 3
  if ((era.get(`exp:${target}:0`) || 0) === 0 && tal(target, 30)) {
    set_src(target, 13, Math.floor(src(target, 13) / 3));
  }

  // —— 经验上升 ——
  chara(target).dungeon.肛门经验 += 5; // EXP:1（属主 dungeon，走门面）
  era.print('肛门经验+5'); // 保留全角＋和半角5

  // 調教時の排泄が始めてだった場合（CFLAG:4 计数 + 异常经验）
  if (tq(target, 46) && (era.get(`cflag:${target}:4`) || 0) === 0) {
    let x = 1;
    if (tq(target, 53)) {
      // ビデオ録画中（TEQUIP:53）→ +2 且计数置 2
      x += 1;
      era.set(`cflag:${target}:4`, 2);
    } else {
      era.set(`cflag:${target}:4`, 1);
    }
    era.print(`异常经验+${x}`); // PRINTFORML
    chara(target).dungeon.异常经验 += x; // EXP:50（属主 dungeon）
  } else if (
    // 初めてではないが録画中（计数 1 → 2）
    tq(target, 46) &&
    (era.get(`cflag:${target}:4`) || 0) === 1 &&
    tq(target, 53)
  ) {
    era.print('异常经验+1');
    chara(target).dungeon.异常经验 += 1;
    era.set(`cflag:${target}:4`, 2);
  }

  // 触手灌肠処理（T:0 清零）
  if (tq(target, 90)) {
    era.set('t:0', 0);
  }
  // 插入侧（当前未装备）且触手调教 → A 口污垢置位
  if (tq(target, 46) === 0 && tq(target, 90)) {
    era.set(`stain:${target}:4`, (era.get(`stain:${target}:4`) || 0) | 2 | 4);
  }

  // 着衣おもらし処理（解除侧）：#215 真身，调教内调用走 tflag:45
  if (tq(target, 46) && era.get('flag:37')) {
    await soiling_cloth_no2(target);
  }

  // 浣腸プラグの着脱
  set_tq(target, 46, 1 - tq(target, 46));

  return 1;
}

/**
 * `com46` 的**源计算核心（只算不写）**—— 2026-10-18 操作者拍板 **3C** 抽出来，
 * 供半份层用（`com-bath.js` 的 `enema_half_source`，AM `COMF138:116` 的
 * `CALL SOURCE_COM136, 50`）。
 *
 * ⚠⚠ **用途边界（三步曲，别越界）**：
 *   1. **`com46` 目前仍用内联副本**（`:683-738`），本函数**不参与** `com46` 的执行；
 *   2. **本函数是给半份层用的** —— 抽它的目的就是让半份层拿到「真正的 46」而不是裸表；
 *   3. **将来把 `com46` 切到本函数之前，必须先比对两者一致**（层账本 + 同态逐槽等价），
 *      比对手段 = `_audit/probes/com46-source-drift-probe.cjs`。**两处必须同步改**：
 *      只改一处 ⇒ 探针立刻判红（这就是那道漂移守卫的意义）。
 *
 * 逐层转写自 `com46`（行号注释 `com-sm.js:NNN`，漂移检测靠它；改动时**连注释一起改**）：
 *   `:685-687` ABL:3 肛门感觉六档 → S2 / S13
 *   `:690-695` ABL:21 抖M六档 → S6 / S8 / **S13 覆写** / S14 / S15
 *   `:697-721` PALAM:3 润滑 → S2 ×0.4-1.8、S6 += 800/500/300/120/100
 *   `:724`     欲情（PALAM:5）× → S2
 *   `:725`     顺从（ABL:10，肛门系表）× → S2
 *   `:728`     体型三连（TALENT:99/100/135）→ S6
 *   `:731-733` 肛门钝感/敏感（TALENT:105/106）→ **S6/S13/S14 三格共乘**
 *   `:736-738` 看重贞操的处女（EXP:0 == 0 且 TALENT:30）→ S13 = floor(S13/3)
 *   `:680-681` 体力 60 / 气力 150（本体走 `add_lose` ⇒ 这里只报**扣减量**）
 *
 * `com46` 是 `set_src`（**绝对写**）而半份层要 `add_src`（**累加**）⇒ 本函数
 * **不碰任何全局状态**，只把各槽最终值返回，由调用方决定怎么用。
 *
 * @param {number} cid 目标
 * @returns {{2:number,6:number,8:number,13:number,14:number,15:number,lose:number[]}}
 *   `2/6/8/13/14/15` = 该槽最终源值；`lose` = `[体力, 气力]` 的**正扣减量**
 */
function enema_source_core(cid) {
  // com-sm.js:685 —— 第一层：ABL:3（肛门感觉）六档
  const anal = ANAL_LADDER[Math.min(abl(cid, 3), 5)];
  let s2 = anal[0]; // com-sm.js:686（Ａ快楽）
  let s13 = anal[1]; // com-sm.js:687（屈従）

  // com-sm.js:690 —— 第二层：ABL:21（抖M气质）六档，**整组覆写**（含刚在 :687 写下的 S13）
  const wide = MASO_WIDE_LADDER[Math.min(abl(cid, 21), 5)];
  let s6 = wide[0]; // com-sm.js:691（疼痛）
  let s8 = wide[1]; // com-sm.js:692（不潔）
  s13 = wide[2]; // com-sm.js:693（覆写 :687 的 anal[1]）
  let s14 = wide[3]; // com-sm.js:694（逸脱）
  let s15 = wide[4]; // com-sm.js:695（恭顺追加）

  // com-sm.js:697-721 —— 第三层：PALAM:3（润滑）
  // 本体把同一条嵌套三目写了**两遍**（一遍给 S2 的乘数、一遍给 S6 的加数）
  // ⇒ 这里照抄两遍（保持与本体**逐 token 同形**，漂移守卫要数 occurrence）。
  const wet = palam_below(cid, 3, 1) // com-sm.js:698
    ? 0.4
    : palam_below(cid, 3, 2)
      ? 0.8
      : palam_below(cid, 3, 3)
        ? 1
        : palam_below(cid, 3, 4)
          ? 1.4
          : 1.8;
  s2 = times(s2, wet); // com-sm.js:707
  s6 =
    s6 +
    (palam_below(cid, 3, 1) // com-sm.js:712
      ? 800
      : palam_below(cid, 3, 2)
        ? 500
        : palam_below(cid, 3, 3)
          ? 300
          : palam_below(cid, 3, 4)
            ? 120
            : 100);

  // com-sm.js:724 —— 第四层：S2 再乘欲情（PALAM:5）
  s2 = times(s2, lust_factor(cid));
  // com-sm.js:725 —— 第五层：S2 再乘顺从（ABL:10 肛门系表）
  s2 = times(s2, anal_obey_factor(cid));

  // com-sm.js:728 —— 第六层：体型三连（TALENT:99/100/135）作用于 S6
  s6 = body_factor(cid, s6);

  // com-sm.js:731-733 —— 第七层：肛门钝感/敏感（TALENT:105/106）S6/S13/S14 **三格共乘**
  s6 = anal_sense_factor(cid, s6);
  s13 = anal_sense_factor(cid, s13);
  s14 = anal_sense_factor(cid, s14);

  // com-sm.js:736-738 —— 第八层：看重贞操的处女（EXP:0 == 0 且 TALENT:30）→ S13 /= 3
  if ((era.get(`exp:${cid}:0`) || 0) === 0 && tal(cid, 30)) {
    s13 = Math.floor(s13 / 3);
  }

  // com-sm.js:680-681 —— 体力 60 / 气力 150（本体 `add_lose(target, 0, 60)` / `(target, 1, 150)`）
  return { 2: s2, 6: s6, 8: s8, 13: s13, 14: s14, 15: s15, lose: [60, 150] };
}

/**
 * com47：拘束衣。【2026-10-24 拍板 4B】穿着者是**调教对象**，
 * 助手是操作者（原作旁白读 %SAVESTR:ASSI% 助手名系移植口径混淆，
 * 数值层（气力/装备槽/SOURCE）与口上层（K1 等）均在对象侧，旁白已统一改对象）。
 * TEQUIP:47 装在 TARGET 身上。解除时提前返回，不追加修正。
 * @returns {Promise<number>} 返回 1
 */
async function com47() {
  const target = era_flag.target;

  era.print('束缚衣');
  await train_message_b();

  // 終了時は修正无：已穿着 → 脱掉即返回
  if (tq(target, 47)) {
    set_tq(target, 47, 0);
    return 1;
  }

  // LOSEBASE:0 += 0 不产生扣减；抖M气质减免（0 → 60、≤2 → 45、
  // 其余 30——阶梯是「== 0 / <= 2 / ELSE」，与经验阈值无关）
  const m = abl(target, 21);
  add_lose(target, 1, m === 0 ? 60 : m <= 2 ? 45 : 30);

  // 拘束衣ルックの装着
  set_tq(target, 47, 1);

  return 1;
}

// —— com48：践踏 ——

/** ABL:0（阴蒂感觉）六档 → SOURCE:0 */
const CLIT_LADDER = [30, 100, 200, 500, 1000, 1500];

/** ABL:21 六档 → [SOURCE:0 系数, SOURCE:14 系数] */
const MASO_PAIR_LADDER = [
  [1, 1],
  [1.2, 0.8],
  [1.5, 0.6],
  [1.8, 0.4],
  [2.2, 0.2],
  [3, 0],
];

/**
 * com48：践踏。
 * @returns {Promise<number>} 返回 1
 */
async function com48() {
  const target = era_flag.target;
  const player = era_flag.player;

  era.print('践踏');
  await train_message_b();

  add_lose(target, 0, 10);
  add_lose(target, 1, 60);

  // —— SOURCE 计算 ——
  set_src(target, 12, 150); // SOURCE:12 露出
  set_src(target, 14, 400); // SOURCE:14 逃离
  // ABL:0 六档
  set_src(target, 0, CLIT_LADDER[Math.min(abl(target, 0), 5)]);
  // ABL:21 对 S0/S14 的配对乘法链
  const [m0, m14] = MASO_PAIR_LADDER[Math.min(abl(target, 21), 5)];
  set_src(target, 0, times(src(target, 0), m0));
  set_src(target, 14, times(src(target, 14), m14));

  // —— 经验上升 ——
  // 被虐快乐经验（EXP:30，属主 dungeon 走门面）：受虐狂或双高 +3 /
  // 欲望≥3 且抖M≥1 +2 / 欲望≥3 或抖M≥1 +1
  if (tal(target, 88) === 1 || (abl(target, 11) >= 3 && abl(target, 21) >= 3)) {
    era.print('被虐快乐经验+3'); // PRINTFORML %EXPNAME:30%+3
    chara(target).dungeon.被虐快乐经验 += 3;
  } else if (abl(target, 11) >= 3 && abl(target, 21) >= 1) {
    era.print('被虐快乐经验+2');
    chara(target).dungeon.被虐快乐经验 += 2;
  } else if (abl(target, 11) >= 3 || abl(target, 21) >= 1) {
    era.print('被虐快乐经验+1');
    chara(target).dungeon.被虐快乐经验 += 1;
  }

  same_sex_exp(target, player, 3); // 百合/断背 +3

  // 足交精通检查由本族的 event_seitsu_ashikoki 处理
  await event_seitsu_ashikoki();

  // 爱情经验：男人（TALENT:122）E = 2、其余 E = 1，无抖M条件
  love_exp(target, tal(target, 122) ? 2 : 1);

  return 1;
}

/**
 * 精通（足交）：目标是男人/扶她、
 * 目标未熟（TALENT:135）且阴蒂感觉 5 以上、非触手/兽奸、目标对调教者的
 * 关系（RELATION）≥ 150 → 精通文本 + 解除未熟。
 * @returns {Promise<number>} 返回 0/1
 */
async function event_seitsu_ashikoki() {
  const target = era_flag.target;
  const player = era_flag.player;

  // 关系表以调教者 ID 为键；性别与未熟条件检查的是
  // TARGET：男人或扶她、且未熟（与 48 号可用性检查的对象条件一致）
  if ((!tal(target, 121) && !tal(target, 122)) || !tal(target, 135)) {
    return 0;
  }
  // Ｃ感度 5 以上、非触手调教/兽奸
  if (abl(target, 0) <= 4 || tq(target, 90) || tq(target, 89)) {
    return 0;
  }
  // 「調教対象」から「調教者」への関係が150以上
  if ((era.get(`relation:${target}:${player}`) || 0) < 150) {
    return 0;
  }
  // 提示句保留全角逗号
  era.print(
    `${chara_callname(player)}的阴茎被践踏着，${chara_callname(target)}开始精通这个了……`,
  );
  // TALENT:135 = 0（未熟解除；属主 train，域内直写）
  era.set(`talent:${target}:135`, 0);

  return 1;
}

// —— com49：肛门电极 ——

/** ABL:3（肛门感觉）六档 → [SOURCE:2, SOURCE:13 基础] */
const ELECTRODE_LADDER = [
  [200, 1000],
  [500, 2000],
  [900, 3000],
  [1800, 5000],
  [2400, 8000],
  [3800, 12000],
];

/** EXP:1（肛门经验）六档 → [SOURCE:2 系数, SOURCE:6 直填]（半阈值） */
const ANAL_EXP_LADDER = [
  [0.5, 2000],
  [1, 300],
  [1.1, 50],
  [1.2, 10],
  [1.4, 0],
  [1.6, 0],
];

/**
 * com49：肛门电极。装着/解除切换（TEQUIP:49 取反）。
 * @returns {Promise<number>} 返回 1
 */
async function com49() {
  const target = era_flag.target;

  era.print('肛门电极');
  await train_message_b();

  add_lose(target, 0, 100);
  add_lose(target, 1, 150);

  // —— SOURCE 计算 ——
  // ABL:3 六档（S2/S13）
  const anal = ELECTRODE_LADDER[Math.min(abl(target, 3), 5)];
  set_src(target, 2, anal[0]);
  set_src(target, 13, anal[1]);

  // EXP:1 六档（**半阈值** EXPLV:n/2——46/49 两个本体同形）：S2 系数
  // × S6 直填；整阈值只在 equip_com49 出现（见下）
  const e = era.get(`exp:${target}:1`) || 0;
  const exp_idx =
    e < EXPLV[1]
      ? 0
      : e < EXPLV[2] / 2
        ? 1
        : e < EXPLV[3] / 2
          ? 2
          : e < EXPLV[4] / 2
            ? 3
            : e < EXPLV[5] / 2
              ? 4
              : 5;
  set_src(target, 2, times(src(target, 2), ANAL_EXP_LADDER[exp_idx][0]));
  set_src(target, 6, ANAL_EXP_LADDER[exp_idx][1]);

  // PALAM:3（润滑）：S2 ×0.4-1.8 + S6 += 800/500/300/120/100
  const wet = palam_below(target, 3, 1)
    ? 0.4
    : palam_below(target, 3, 2)
      ? 0.8
      : palam_below(target, 3, 3)
        ? 1
        : palam_below(target, 3, 4)
          ? 1.4
          : 1.8;
  set_src(target, 2, times(src(target, 2), wet));
  set_src(
    target,
    6,
    src(target, 6) +
      (palam_below(target, 3, 1)
        ? 800
        : palam_below(target, 3, 2)
          ? 500
          : palam_below(target, 3, 3)
            ? 300
            : palam_below(target, 3, 4)
              ? 120
              : 100),
  );

  // S2 再乘欲情 × 顺从（肛门系表）
  set_src(target, 2, times(src(target, 2), lust_factor(target)));
  set_src(target, 2, times(src(target, 2), anal_obey_factor(target)));

  // 体型三连（S6）：娇小体形由 TALENT:100 表示，
  // 与 com46 共用 body_factor。
  set_src(target, 6, body_factor(target, src(target, 6)));

  // 肛门钝感/敏感（S6/S13/S14）
  set_src(target, 6, anal_sense_factor(target, src(target, 6)));
  set_src(target, 13, anal_sense_factor(target, src(target, 13)));
  set_src(target, 14, anal_sense_factor(target, src(target, 14)));

  // 看重贞操的处女 → S13 /= 3
  if ((era.get(`exp:${target}:0`) || 0) === 0 && tal(target, 30)) {
    set_src(target, 13, Math.floor(src(target, 13) / 3));
  }

  // —— 经验上升 ——
  chara(target).dungeon.肛门经验 += 5; // EXP:1（属主 dungeon，走门面）
  era.print('肛门经验+5');

  // 電極の着脱
  set_tq(target, 49, 1 - tq(target, 49));

  return 1;
}

// —— equip_com43–49：装备持续效果（48 无持续位）——
//    调用循环在 event/source-check.js，按装备位逐项检查；
//    调用顺序由 com-family.js 的 EQUIP_COM_CHAIN 定义。

/**
 * equip_com43：眼罩装着中。每回合的持续 SOURCE/UP。
 * @returns {Promise<number>} 返回 1
 */
async function equip_com43() {
  const target = era_flag.target;
  const player = era_flag.player;

  era.print('<眼罩装着中>'); // PRINTL

  // LOSEBASE:0 += 0 不产生扣减；紧缚经验减免采用半阈值。
  const [, lose1] = bondage_cost(target, [
    [0, 100],
    [0, 80],
    [0, 60],
  ]);
  add_lose(target, 1, lose1);

  // A = 250 / B = 1000 / C = 500
  // 欲情 × 顺从 × 抖M 三连 + 倒错 ×2（A）
  let a = obey_maso_chain(target, 250);
  if (tal(target, 80)) {
    a = times(a, 2);
  }
  // 胆怯 ×2（C）
  const c = tal(target, 10) ? times(500, 2) : 500;

  // 三格累加（SOURCE 是「+=」——叠在本回合指令已写的值上）
  set_src(target, 10, src(target, 10) + a);
  set_src(target, 12, src(target, 12) + 1000);
  set_src(target, 14, src(target, 14) + c);

  // 直写 UP（欲情 / 恐怖——UP:10 吃的是 SOURCE:14 的逃离值）
  add_up(target, 5, a);
  add_up(target, 10, src(target, 14));

  // —— 经验上升 ——
  same_sex_exp(target, player, 1);
  era.add(`exp:${target}:51`, 1); // 紧缚经验
  era.print('紧缚经验+1');

  return 1;
}

/** ABL:21（抖M气质）六档 → A（绳子持续效果） */
const ROPE_MASO_LADDER = [60, 180, 300, 480, 700, 850];

/**
 * equip_com44：绳子紧缚中。
 * @returns {Promise<number>} 返回 0
 *   持续效果已写入变量；调用方不读取返回值。
 */
async function equip_com44() {
  const target = era_flag.target;
  const player = era_flag.player;

  era.print(tq(target, 90) ? '＜触手紧缚中＞' : '<紧缚中>');

  // 紧缚经验减免（半阈值）
  const [lose0, lose1] = bondage_cost(target, [
    [50, 100],
    [40, 80],
    [30, 60],
  ]);
  add_lose(target, 0, lose0);
  add_lose(target, 1, lose1);

  // A = 抖M档 → 倒错 ×2 → 欲情倍率
  let a = ROPE_MASO_LADDER[Math.min(abl(target, 21), 5)];
  if (tal(target, 80)) {
    a = times(a, 2);
  }
  a = times(a, lust_factor(target));

  // 四格累加
  set_src(target, 6, src(target, 6) + a);
  set_src(target, 12, src(target, 12) + a);
  set_src(target, 13, src(target, 13) + a);
  set_src(target, 14, src(target, 14) + a);

  // —— 经验上升 ——
  same_sex_exp(target, player, 1);
  master_exp(target, 2); // ASSIPLAY == 0 && ABL:21 >= 2

  // 触手调教中 T:0 += 1
  if (tq(target, 90)) {
    era.add('t:0', 1);
  }

  era.add(`exp:${target}:51`, 2);
  era.print('紧缚经验+2');

  return 0; // 持续效果已写入变量，返回值不参与结算
}

/** ABL:21 六档 → A（口塞持续效果） */
const GAG_MASO_LADDER = [40, 120, 250, 450, 600, 750];

/**
 * equip_com45：口塞装备中。
 * @returns {Promise<number>} 返回 0
 */
async function equip_com45() {
  const target = era_flag.target;
  const player = era_flag.player;

  era.print('<口塞装备中>');

  // 紧缚经验减免采用整阈值 EXPLV:3/EXPLV:4；
  // 与 com45 本体采用的半阈值不同。
  const e51 = era.get(`exp:${target}:51`) || 0;
  const [lose0, lose1] =
    e51 < EXPLV[3] ? [50, 100] : e51 < EXPLV[4] ? [40, 80] : [30, 60];
  add_lose(target, 0, lose0);
  add_lose(target, 1, lose1);

  // 抖M档 → 欲情倍率
  let a = times(
    GAG_MASO_LADDER[Math.min(abl(target, 21), 5)],
    lust_factor(target),
  );

  // 四格累加
  set_src(target, 12, src(target, 12) + a);
  set_src(target, 13, src(target, 13) + a);
  set_src(target, 14, src(target, 14) + a);
  set_src(target, 16, src(target, 16) + a);

  // —— 经验上升 ——
  same_sex_exp(target, player, 1);
  era.add(`exp:${target}:51`, 1);
  era.print('紧缚经验+1');

  return 0; // 持续效果已写入变量，返回值不参与结算
}

/**
 * equip_com46：灌肠＋肛塞插入中。
 * @returns {Promise<number>} 返回 0
 */
async function equip_com46() {
  const target = era_flag.target;
  const player = era_flag.player;

  era.print(tq(target, 90) ? '＜灌肠触手插入中＞' : '<灌肠+肛塞插入中>');

  add_lose(target, 0, 100);
  add_lose(target, 1, 80);

  // —— SOURCE 计算 ——
  // A/B = ABL:3 六档（与本体同表）
  const [a_base, b_base] = ANAL_LADDER[Math.min(abl(target, 3), 5)];

  // EXP:1 六档——**半阈值**（EXPLV:2/2 起），与 equip_com49 的整
  // 阈值互异（文件头「微妙点」第二条）
  const e = era.get(`exp:${target}:1`) || 0;
  const exp_idx =
    e < EXPLV[1]
      ? 0
      : e < EXPLV[2] / 2
        ? 1
        : e < EXPLV[3] / 2
          ? 2
          : e < EXPLV[4] / 2
            ? 3
            : e < EXPLV[5] / 2
              ? 4
              : 5;
  const exp_factor = [0.5, 1, 1.1, 1.2, 1.4, 1.6][exp_idx];
  const c_add = [2000, 300, 50, 10, 0, 0][exp_idx];
  let a = times(a_base, exp_factor);

  // 润滑：A × 系数 + C += 800/500/300/120/100
  const wet = palam_below(target, 3, 1)
    ? 0.4
    : palam_below(target, 3, 2)
      ? 0.8
      : palam_below(target, 3, 3)
        ? 1
        : palam_below(target, 3, 4)
          ? 1.4
          : 1.8;
  a = times(a, wet);
  const c_wet =
    c_add +
    (palam_below(target, 3, 1)
      ? 800
      : palam_below(target, 3, 2)
        ? 500
        : palam_below(target, 3, 3)
          ? 300
          : palam_below(target, 3, 4)
            ? 120
            : 100);

  // 欲情 × 顺从（肛门系表）
  a = times(a, lust_factor(target));
  a = times(a, anal_obey_factor(target));

  // 体型三连（C）
  const c = body_factor(target, c_wet);

  // 肛门钝感/敏感——乘在**当前 SOURCE 格**上（叠完本体写的值）
  set_src(target, 6, anal_sense_factor(target, src(target, 6)));
  set_src(target, 13, anal_sense_factor(target, src(target, 13)));
  set_src(target, 14, anal_sense_factor(target, src(target, 14)));

  // 累加（注意 SOURCE:14 += B、不是 C）
  set_src(target, 2, src(target, 2) + a);
  set_src(target, 13, src(target, 13) + b_base);
  set_src(target, 6, src(target, 6) + c);
  set_src(target, 14, src(target, 14) + b_base);

  // 看重贞操的处女 → S13 /= 3
  if ((era.get(`exp:${target}:0`) || 0) === 0 && tal(target, 30)) {
    set_src(target, 13, Math.floor(src(target, 13) / 3));
  }

  // —— 经验上升 ——
  chara(target).dungeon.肛门经验 += 3; // EXP:1 += 3（属主 dungeon）
  era.print('肛门经验+3');
  same_sex_exp(target, player, 1);

  // 触手调教中 T:0 += 1
  if (tq(target, 90)) {
    era.add('t:0', 1);
  }

  return 0; // 持续效果已写入变量，返回值不参与结算
}

/** ABL:21 六档 → [SOURCE:11, SOURCE:10, SOURCE:15] 增量 */
const BONDAGE_SUIT_LADDER = [
  [0, 0, 100],
  [50, 150, 0],
  [100, 300, 0],
  [150, 600, 0],
  [200, 1000, 0],
  [300, 2000, 0],
];

/** ABL:ASSI:20（助手的抖S气质）七档系数 */
const ASSI_S_LADDER = [0.2, 0.5, 1, 1.5, 2.5, 3, 3];

/**
 * equip_com47：拘束衣穿着中。
 * @returns {Promise<number>} 返回 1
 */
async function equip_com47() {
  const target = era_flag.target;
  const assi = era_flag.assi;

  // 【2026-10-24 拍板 4B】穿着中提示读**对象**名。原实现照抄原作的
  // ＜%SAVESTR:ASSI%束缚衣着装中＞（助手名）——但数值层（气力/装备槽/SOURCE）
  // 全部记在对象身上、口上层（K1 等）也写对象被套袖子 ⇒ 口径定为
  // **拘束衣穿在调教对象身上，助手是操作者**，旁白统一改读对象名。
  era.print(`＜${chara_callname(target)}束缚衣着装中>`);

  // 抖M气质减免（== 0 / <= 2 / ELSE）
  const m = abl(target, 21);
  add_lose(target, 1, m === 0 ? 60 : m <= 2 ? 45 : 30);

  // —— SOURCE 计算 ——
  // A = 300 → 按恐怖（PALAM:10）档位乘系数
  let a = 300;
  const fear = palam_below(target, 10, 1)
    ? 1
    : palam_below(target, 10, 2)
      ? 1.1
      : palam_below(target, 10, 3)
        ? 1.2
        : palam_below(target, 10, 4)
          ? 1.3
          : 1.4;
  a = times(a, fear);

  // 抖M六档（S11/S10/S15 三格增量各档直书；0 档另有 A ×0.60、
  // 1 档 ×1.00、2 档 ×1.60——A 的系数只在 0/1/2 档出现，3 档起没有 TIMES 行）
  const maso_idx = Math.min(abl(target, 21), 5);
  const [s11, s10, s15] = BONDAGE_SUIT_LADDER[maso_idx];
  set_src(target, 11, src(target, 11) + s11);
  set_src(target, 10, src(target, 10) + s10);
  set_src(target, 15, src(target, 15) + s15);
  if (maso_idx === 0) {
    a = times(a, 0.6);
  } else if (maso_idx === 1) {
    a = times(a, 1); // （×1.00 原样保留）
  } else if (maso_idx === 2) {
    a = times(a, 1.6);
  }

  // 助手的抖S气质七档（≥5 落 3.00）
  a = times(a, ASSI_S_LADDER[Math.min(abl(assi, 20), 6)]);

  // 胆怯 ×2
  if (tal(target, 10)) {
    a = times(a, 2);
  }

  // 累加 + 直写 UP:10
  set_src(target, 14, src(target, 14) + a);
  add_up(target, 10, src(target, 14));

  return 1; // 此持续效果不增加经验
}

/**
 * ABL:3 六档 → [A, B]（肛门电极持续效果）
 */
const ELECTRODE_EQUIP_LADDER = [
  [250, 1000],
  [600, 2000],
  [1200, 3000],
  [1900, 5000],
  [2500, 8000],
  [3900, 12000],
];

/**
 * equip_com49：肛门电极插入中。
 * @returns {Promise<number>} 返回 1
 */
async function equip_com49() {
  const target = era_flag.target;
  const player = era_flag.player;

  era.print('<肛门电极插入中>');

  add_lose(target, 0, 80);
  add_lose(target, 1, 120);

  // —— SOURCE 计算 ——
  const [a_base, b_base] = ELECTRODE_EQUIP_LADDER[Math.min(abl(target, 3), 5)];

  // EXP:1 六档——**整阈值**（EXPLV:2/3/4/5 不除 2，全库唯一一处）
  const e = era.get(`exp:${target}:1`) || 0;
  const exp_idx =
    e < EXPLV[1]
      ? 0
      : e < EXPLV[2]
        ? 1
        : e < EXPLV[3]
          ? 2
          : e < EXPLV[4]
            ? 3
            : e < EXPLV[5]
              ? 4
              : 5;
  const exp_factor = [0.5, 1, 1.1, 1.2, 1.4, 1.6][exp_idx];
  const c_add = [2000, 300, 50, 10, 0, 0][exp_idx];
  let a = times(a_base, exp_factor);

  // 润滑
  const wet = palam_below(target, 3, 1)
    ? 0.4
    : palam_below(target, 3, 2)
      ? 0.8
      : palam_below(target, 3, 3)
        ? 1
        : palam_below(target, 3, 4)
          ? 1.4
          : 1.8;
  a = times(a, wet);
  const c_wet =
    c_add +
    (palam_below(target, 3, 1)
      ? 800
      : palam_below(target, 3, 2)
        ? 500
        : palam_below(target, 3, 3)
          ? 300
          : palam_below(target, 3, 4)
            ? 120
            : 100);

  // 欲情 × 顺从（肛门系表）
  a = times(a, lust_factor(target));
  a = times(a, anal_obey_factor(target));

  // 体型三连（C）
  const c = body_factor(target, c_wet);

  // 肛门钝感/敏感（当前 SOURCE 格）
  set_src(target, 6, anal_sense_factor(target, src(target, 6)));
  set_src(target, 13, anal_sense_factor(target, src(target, 13)));
  set_src(target, 14, anal_sense_factor(target, src(target, 14)));

  // 累加（49 的持续效果没有 SOURCE:14 += B，与 46 不同）
  set_src(target, 2, src(target, 2) + a);
  set_src(target, 13, src(target, 13) + b_base);
  set_src(target, 6, src(target, 6) + c);

  // 看重贞操的处女 → S13 /= 3
  if ((era.get(`exp:${target}:0`) || 0) === 0 && tal(target, 30)) {
    set_src(target, 13, Math.floor(src(target, 13) / 3));
  }

  // —— 经验上升 ——
  chara(target).dungeon.肛门经验 += 5;
  era.print('肛门经验+5');
  same_sex_exp(target, player, 1);

  // 触手调教中 T:0 += 1
  if (tq(target, 90)) {
    era.add('t:0', 1);
  }

  return 1; // 与 equip_com43/47 一样返回 1
}

// —— com_able_family 的 40–49 号可用性检查 ——

/** SM 系过滤：FLAG:25 的 bit 16（爱抚系是 bit 1，com0 同表不同位） */
const sm_filtered = () => ((era.get('flag:25') || 0) & 16) !== 0;

/**
 * 【⑦ C1-002 / C1-003 / C1-004】AM `COMABLE_DEF.ERB:110-121` 的
 * 「**一部重口指令は屈服刻印や受虐属性が必要**（実行条件があるものは除く）」集中门。
 *
 * ```erb
 * SELECTCASE TRAINNAME_EX(ARG)
 * CASE "鼻钩", "眼罩", "口枷"        ; AM 132 / 133 / 135 → 本作 43 / 43 / 45
 *     SIF MARK:屈服刻印 == 0 && ABL:受虐属性 == 0 && ABL:信頼 < 5 && ABL:欲望 < 5 && TALENT:倒錯的 == 0
 *         RETURNF 1
 * CASE "拘束"                        ; AM 134 → 本作 44
 *     SIF MARK:屈服刻印 < 1 && ABL:受虐属性 < 1 && TALENT:倒錯的 == 0
 *         RETURNF 1
 * CASE "浣腸"                        ; AM 136 → 本作 46
 *     SIF MARK:屈服刻印 < 2 && ABL:受虐属性 < 2
 *         RETURNF 1
 * ENDSELECT
 * ```
 *
 * ⚠ **审计把这一段的文件归错了** ✗（它写在 `COMABLE_130_169_ハードコマンド.ERB:112-119`），
 *   真身在 **`COMABLE_DEF.ERB:110-121`** —— 靠**按内容搜**（`MARK:屈服刻印` + `TALENT:倒錯的`）
 *   才定位到的，行号与文件名都不可信。
 *
 * **号对照（逐条核过）**：
 * - `MARK:屈服刻印` → 本作 **`mark:2`**（`yml/Mark.yml`）。
 * - `ABL:受虐属性` → 本作 **`abl:21 抖M气质`**（⚠ 两边号错开一位）。
 * - `TALENT:倒錯的` → 本作 **`tal:80`**（`yml/Talent.yml` 的 `"倒错的": id: 80`）。
 * - `ABL:欲望` → 本作 **`abl:11`**（`yml/Abl.yml` 的 `"欲望": id: 11`）。
 * - `ABL:信頼` → ⛔ **本作没有这条轴**（`Abl.yml` 里 0-4 是五个感觉、10-17 是能力，
 *    **无「信頼」**）—— 决策④ 明确「`ABL:0 信頼` 不移植」⇒ 该子项**从条件里去掉**（见下）。
 *
 * ⚠ **去掉 `ABL:信頼 < 5` 的后果**：AM 的判定是「**全部满足才拒**」（AND 语义的拒），
 *   少一个条件 ⇒ 本作的门**更容易拒**（比 AM **严**）：原本「信頼 ≥ 5 就能过」的那条路
 *   在本作走不通。这是缺轴导致的**必然偏差**，记档在案（若要补，得先决定 信頼 用什么轴顶）。
 */
function hardcore_common_gate(cid, cmd_id) {
  const gyoujuku = era.get(`mark:${cid}:2`) || 0; // MARK:屈服刻印
  const maso = abl(cid, 21); // ABL:受虐属性（本作 21 抖M气质）
  const toutaku = tal(cid, 80) !== 0; // TALENT:倒錯的
  if (cmd_id === 43 || cmd_id === 45 || cmd_id === 163) {
    // CASE "鼻钩","眼罩","口枷" —— 五项全 0 才拒；信頼那一项本作缺，故少一项
    // （【C4】163 = 鼻钩（AM 132）也归这一支 ✓ —— AM 的 CASE 里就有「鼻钩」✓）
    if (gyoujuku === 0 && maso === 0 && abl(cid, 11) < 5 && !toutaku) return true;
  } else if (cmd_id === 44) {
    // CASE "拘束"
    if (gyoujuku < 1 && maso < 1 && !toutaku) return true;
  } else if (cmd_id === 46) {
    // CASE "浣腸"
    if (gyoujuku < 2 && maso < 2) return true;
  }
  return false;
}

/**
 * 场景四连检查：触手 90 / 使役 88 / 兽奸 89 / 死斗场 55。
 * 每个条件都独立阻止执行，检查顺序不影响结果；
 * 40/41/42/44/46/48/49 号可用性检查共用此函数。
 */
const scene_blocked = (cid) =>
  tq(cid, 90) || tq(cid, 88) || tq(cid, 89) || tq(cid, 55);

/**
 * 助手执行时的抖S条件（41/42/48 共用；40 的 ABL:ASSI:20 下限低一档）：
 * 顺从 ≤4 或百合气质 ≤4 的助手、且非施虐狂（TALENT:83）且抖S 不足 → 不可。
 * @param {number} s_min ABL:ASSI:20 的下限（40 为 2、41/42/48 为 3）
 */
function assi_maso_blocked(s_min) {
  if (!era_flag.assiplay) {
    return false;
  }
  const assi = era_flag.assi;
  return (
    (abl(assi, 10) <= 4 || abl(assi, 22) <= 4) &&
    tal(assi, 83) === 0 &&
    abl(assi, 20) < s_min
  );
}

/** 着ぐるみ（ズーコ）：CFLAG:42 == 11 且特别服装位（CFLAG:40 & 64）在身 */
const zooko_worn = (cid) =>
  (era.get(`cflag:${cid}:42`) || 0) === 11 &&
  ((era.get(`cflag:${cid}:40`) || 0) & 64) !== 0;

/** 内裤或下装在身（CFLAG:40 & 17 = bit0 内裤 + bit4 裤）且着衣设定开 */
const lower_worn = (cid) =>
  ((era.get(`cflag:${cid}:40`) || 0) & 17) !== 0 && era.get('flag:37');

/** 尿布（CFLAG:42 == 69 且特别服装位）且着衣设定开 */
const diaper_worn = (cid) =>
  (era.get(`cflag:${cid}:42`) || 0) === 69 &&
  ((era.get(`cflag:${cid}:40`) || 0) & 64) !== 0 &&
  era.get('flag:37');

// 40 号可用性检查：打屁股——无道具要求
com_able_family.register(40, async () => {
  if (sm_filtered()) {
    return deny('「SM系过滤」开着，这类指令被屏蔽了');
  }
  if (assi_maso_blocked(2)) {
    return deny('助手不够狠，压不住这种玩法');
  }
  if (scene_blocked(era_flag.target)) {
    return deny('正在别的场面里，做不了这个');
  }
  return 1;
});

// 41 号可用性检查：鞭——要 ITEM:10，另挡浴室/新妻
com_able_family.register(41, async () => {
  // [play-limit] COM41 —— 魔王原作 COMABLE.ERB 的逐指令 PLAY 限制
  if (no_new_wife()) return deny('新妻调教中，不能做这个'); // 魔王 COMABLE.ERB:1833「新妻PLAY中はダメ」
  const cid = era_flag.target;
  if (sm_filtered()) {
    return deny('「SM系过滤」开着，这类指令被屏蔽了');
  }
  if (!has_item(10)) {
    return deny('没有鞭子，先去买一把');
  }
  if (assi_maso_blocked(3)) {
    return deny('助手不够狠，压不住这种玩法');
  }
  if (scene_blocked(cid) || tq(cid, 58) || tq(cid, 59)) {
    return deny('现在的场面里用不了');
  }
  return 1;
});

// 42 号可用性检查：针——要 ITEM:11
com_able_family.register(42, async () => {
  // [play-limit] COM42 —— 魔王原作 COMABLE.ERB 的逐指令 PLAY 限制
  if (no_new_wife()) return deny('新妻调教中，不能做这个'); // 魔王 COMABLE.ERB:1867「新妻PLAY中はダメ」
  const cid = era_flag.target;
  if (sm_filtered()) {
    return deny('「SM系过滤」开着，这类指令被屏蔽了');
  }
  if (!has_item(11)) {
    return deny('没有针，先去买一盒');
  }
  if (assi_maso_blocked(3)) {
    return deny('助手不够狠，压不住这种玩法');
  }
  if (scene_blocked(cid) || tq(cid, 58) || tq(cid, 59)) {
    return deny('现在的场面里用不了');
  }
  return 1;
});

// 43 号可用性检查：眼罩——失神中挡、解除随时可
com_able_family.register(43, async () => {
  const cid = era_flag.target;
  if (tq(cid, 43)) {
    return 1; // 解除はいつでも可能
  }
  // 【⑦ C1-002】AM `COMABLE_DEF.ERB:112-114` 的「鼻钩/眼罩/口枷」集中门
  //   （AM 的 `@COM_ABLE133` 第一行就是 `SIF COMABLE_DEF(133) → RETURN 0`，故放在**最前**）。
  if (hardcore_common_gate(cid, 43)) return deny('她还没屈服，接受不了这种玩法');
  if (sm_filtered()) {
    return deny('「SM系过滤」开着，这类指令被屏蔽了');
  }
  if ((passout_state.get() || 0) > 0) {
    return deny('她正失神着，动不了');
  }
  if (zooko_worn(cid) && era.get('flag:37')) {
    return deny('穿着玩偶装，遮住了'); // 玩偶装（43 号检查受 FLAG:37 着衣设定控制）
  }
  if (!has_item(5)) {
    return deny('没有眼罩，先去买一个');
  }
  if (tq(cid, 55)) {
    return deny('决斗中，腾不出手');
  }
  return 1;
});

// 44 号可用性检查：绳子——调教者技巧 ≥2（2026-10-20 由 ≥3 放宽，见下方 :1727 注释）、助手要 ≥5
com_able_family.register(44, async () => {
  const cid = era_flag.target;
  if (tq(cid, 44)) {
    return 1; // 解除
  }
  // 【⑦ C1-003】AM `COMABLE_DEF.ERB:115-117` 的「拘束」集中门（`@COM_ABLE134` 第一行）
  if (hardcore_common_gate(cid, 44)) return deny('她还没屈服，接受不了这种玩法');
  if (sm_filtered()) {
    return deny('「SM系过滤」开着，这类指令被屏蔽了');
  }
  if (scene_blocked(cid)) {
    return deny('正在别的场面里，做不了这个');
  }
  if (!has_item(14)) {
    return deny('没有绳子，先去买一根');
  }
  // 调教者技巧门：**2026-10-22 操作者要求完全去除**（原为技巧 ≥2 / 早期版本 ≥3）。
  //   理由（沿自 2026-10-20 的研判）：魔王侧的技巧几乎只能靠商店【技巧等级】，
  //   而商店上限被 `flag:30（爱或淫乱人数）+ 2` 压住、新档恒为 Lv2 ⇒ 这道门
  //   在养成出【爱慕】/【淫乱】之前实际把绳子整条锁死；AM 侧初始角色自带技巧，
  //   魔王侧没有可比途径。门直接删掉，绳子回到只看道具与助手技巧。
  if (era_flag.assiplay && abl(era_flag.assi, 12) <= 4) {
    return deny('助手技巧不够，帮不上手'); // 助手は技巧5
  }
  return 1;
});

// 45 号可用性检查：口塞——触手口辱/玩偶装阻止执行（不受 FLAG:37 控制）
com_able_family.register(45, async () => {
  const cid = era_flag.target;
  if (tq(cid, 45)) {
    return 1; // 解除
  }
  // [play-limit] COM45 —— 魔王原作 COMABLE.ERB 的逐指令 PLAY 限制
  if (no_new_wife()) return deny('新妻调教中，不能做这个'); // 魔王 COMABLE.ERB:1958「新妻PLAY中はダメ」
  // ⚠ 2026-10-17 修（操作者质疑「魔王原版的口枷应该没有门前置」）：**删掉 hardcore_common_gate**。
  // 依据：`COMABLE_DEF.ERB:112-114` 那道「鼻钩/眼罩/口枷」集中门，本库注释里**只有三处调用证据** ——
  //   `@COM_ABLE132`（鼻钩，见 :2262）、`@COM_ABLE133`（眼罩，见 :1592）、`@COM_ABLE134`（拘束，见 :1618），
  //   而**口枷（AM 135）没有任何一处注释举出 `SIF COMABLE_DEF(135)` 的实锤**（:1646 只是顺着
  //   「鼻钩/眼罩/口枷」这个 CASE 名字把它一起套了进来）。⇒ 本作对 45 的这道门属**过度移植**，删除。
  //   `hardcore_common_gate` 函数本体里的 `cmd_id === 45` 分支保留（不调用即无害），43（眼罩）/163（鼻钩）不受影响。
  if (sm_filtered()) {
    return deny('「SM系过滤」开着，这类指令被屏蔽了');
  }
  if (tq(cid, 98)) {
    return deny('触手正堵着她的嘴');
  }
  if (zooko_worn(cid)) {
    return deny('穿着玩偶装，嘴被挡着'); // 玩偶装（45 号检查不受 FLAG:37 着衣设定控制）
  }
  if (!has_item(9)) {
    return deny('没有口塞，先去买一个');
  }
  if (era_flag.assiplay && abl(era_flag.assi, 12) < 3) {
    return deny('助手技巧还不够，戴不好');
  }
  if (tq(cid, 59)) {
    return deny('新妻期间做不了这个');
  }
  if (tq(cid, 55)) {
    return deny('决斗中，腾不出手');
  }
  return 1;
});

// 46 号可用性检查：灌肠——服装三项检查 + 肛门经验/顺从欲望露出合计
com_able_family.register(46, async () => {
  const cid = era_flag.target;
  if (tq(cid, 46)) {
    return 1; // 解除
  }
  // 【⑦ C1-004】AM `COMABLE_DEF.ERB:118-120` 的「浣腸」集中门（`@COM_ABLE136` 第一行）
  if (hardcore_common_gate(cid, 46)) return deny('她还没屈服到能接受灌肠');
  if (sm_filtered()) {
    return deny('「SM系过滤」开着，这类指令被屏蔽了');
  }
  if (scene_blocked(cid)) {
    return deny('正在别的场面里，做不了这个');
  }
  if (lower_worn(cid)) {
    return deny('下身还穿着衣服，先脱掉');
  }
  if (diaper_worn(cid)) {
    return deny('她穿着尿布，先解下来');
  }
  if (zooko_worn(cid) && era.get('flag:37')) {
    return deny('穿着玩偶装，挡着'); // 着ぐるみ（46 带 FLAG:37）
  }
  if (!has_item(15)) {
    return deny('没有灌肠器具，先去买');
  }
  if (tq(cid, 13) || tq(cid, 19) || tq(cid, 49)) {
    return deny('后穴里还塞着别的东西');
  }
  // 【清账 2026-10-17 · C4 的 `USE_A` 对外互斥】AM `@COM_ABLE136`（`COMABLE_130_169:85`）
  //   的 `SIF USE_A("浣腸") == 0 → RETURN 0`；`@USE_A`（`FUNCTION_COM.ERB:4209-4213`）
  //   在装着肛用振动棒(164) / 肛塞(165) 时对非自身的调用返回 0 ⇒ 本条（浣腸）被拒。
  if (tq(cid, 164) || tq(cid, 165)) {
    return deny('后穴里装着东西，先取下来'); // USE_A：装着 A 系道具时其它 A 系指令全拒
  }
  if ((era.get(`exp:${cid}:1`) || 0) <= 25) {
    return deny('肛门经验还太浅');
  }
  if (abl(cid, 10) + abl(cid, 11) + abl(cid, 17) < 10) {
    return deny('顺从、欲望和露出还不够');
  }
  return 1;
});

// 47 号可用性检查：拘束衣——穿在**对象**身上、由助手操作
// （需 ASSIPLAY && ASSI ≥ 1 且助手抖S ≥ 2；穿着者口径见 com47 头注，2026-10-24 拍板 4B）
com_able_family.register(47, async () => {
  const cid = era_flag.target;
  if (tq(cid, 47)) {
    return 1; // 解除
  }
  if (sm_filtered()) {
    return deny('「SM系过滤」开着，这类指令被屏蔽了');
  }
  if (!has_item(23)) {
    return deny('没有拘束衣，先去买一件');
  }
  if (era_flag.assiplay === 0 || era_flag.assi < 1) {
    return deny('只有助手在时才能用');
  }
  if (abl(era_flag.assi, 20) < 2) {
    return deny('助手不够抖S，用不来这个');
  }
  return 1;
});

// 48 号可用性检查：践踏——对象须男人/扶她，服装三项检查
com_able_family.register(48, async () => {
  const cid = era_flag.target;
  if (sm_filtered()) {
    return deny('「SM系过滤」开着，这类指令被屏蔽了');
  }
  if (!tal(cid, 121) && !tal(cid, 122)) {
    return deny('对方不是男人也不是扶她');
  }
  if (assi_maso_blocked(2)) {
    return deny('助手不够狠，压不住这种玩法');
  }
  if (scene_blocked(cid)) {
    return deny('正在别的场面里，做不了这个');
  }
  if (lower_worn(cid)) {
    return deny('下身还穿着衣服，先脱掉');
  }
  if (diaper_worn(cid)) {
    return deny('她穿着尿布，先解下来');
  }
  if (zooko_worn(cid) && era.get('flag:37')) {
    return deny('穿着玩偶装，挡着'); // （48 带 FLAG:37）
  }
  return 1;
});

// 49 号可用性检查：肛门电极——服装三项检查 + 与灌肠/肛具互斥
com_able_family.register(49, async () => {
  const cid = era_flag.target;
  if (tq(cid, 49)) {
    return 1; // 解除
  }
  if (sm_filtered()) {
    return deny('「SM系过滤」开着，这类指令被屏蔽了');
  }
  if (scene_blocked(cid)) {
    return deny('正在别的场面里，做不了这个');
  }
  if (lower_worn(cid)) {
    return deny('下身还穿着衣服，先脱掉');
  }
  if (diaper_worn(cid)) {
    return deny('她穿着尿布，先解下来');
  }
  if (zooko_worn(cid) && era.get('flag:37')) {
    return deny('穿着玩偶装，挡着'); // （49 带 FLAG:37）
  }
  if (!has_item(21)) {
    return deny('没有电极接头，先去买');
  }
  if (tq(cid, 13) || tq(cid, 19) || tq(cid, 46)) {
    return deny('后穴里还塞着别的东西');
  }
  if (tq(cid, 58)) {
    return deny('在浴室里用不了这个');
  }
  return 1;
});

// —— train_message_b 的 SELECTCOM 40–49 分支 ——
// 公共头（省略设定 + 点线）在 train-message.js。

/** 目标名（%SAVESTR:TARGET% → callname，#171 决定） */
const target_name = () => chara_callname(era_flag.target);
// 【2026-10-18 修】message_b164/message_b165 调了 player_name() 但本文件**没有定义** —— 它只存在于 com-advanced.js:62 / com-assistant.js:89（本文件作用域看不到）⇒ 玩家执行「肛用振动棒」时 message_b164 一跑就 ReferenceError: player_name is not defined，游戏卡死。按同族写法补上。
const player_name = () => chara_callname(era_flag.player);

/**
 * B 分支 40-44 的着ぐるみ共形：CFLAG:42 == 11 且特别服装位 → true。分支内
 * 两处出现（正文 + 尾句），各自独立判定。
 */
const in_zooko = () => zooko_worn(era_flag.target);

// 打屁股
train_message_b_family.register(40, async () => {
  const target = era_flag.target;
  const player_name = chara_callname(era_flag.player);
  const tname = target_name();

  // 第一行：%PLAYER%在 +（着ぐるみ → <特别服装>外面、/ 目标名
  // +（魅力点 312 == 23 → 又大又翘的）+ 屁股上、）
  let line = `${player_name}在`;
  if (in_zooko()) {
    line += `${clothtype_special_text(target)}外面、`;
  } else {
    line += tname;
    if (tal(target, 312) === 23) {
      line += '又大又翘的';
    }
    line += '屁股上、';
  }
  era.print(`${line}一掌一掌地拍打着。`); // PRINTFORML

  // 尾句三支
  if (in_zooko()) {
    era.print(`${clothtype_special_text(target)}里的${tname}、好像不太有感觉……`);
  } else if (
    era_flag.prevcom === 40 &&
    ((era.get(`cflag:${target}:40`) || 0) & 16) === 0
  ) {
    era.print(`${tname}被打的地方越来越红了……`); // 连续打
  } else if (((era.get(`cflag:${target}:40`) || 0) & 16) === 0) {
    era.print(`${tname}被打的地方变红了……`);
  }
  if (!in_zooko() && !tq(target, 88) && !tq(target, 89) && !tq(target, 55)) {
    emit_stature_flavor('sm_dom', era_flag.player, target, {
      p_name: player_name,
      t_name: tname,
      fallen: !!((era.get(`talent:${target}:85`) || 0) || (era.get(`talent:${target}:76`) || 0)),
    });
  }
});

// 鞭
train_message_b_family.register(41, async () => {
  const target = era_flag.target;
  const player_name = chara_callname(era_flag.player);
  const tname = target_name();

  // 第一行
  let line = player_name;
  if (in_zooko()) {
    line += clothtype_special_text(target);
  } else {
    line += `在${tname}的身上`;
  }
  era.print(`${line}挥下鞭子……`);

  // 尾句三支
  if (in_zooko()) {
    era.print(`${clothtype_special_text(target)}里的${tname}、好像不太有效……`);
  } else if (era_flag.prevcom === 41) {
    era.print(`${tname}身上的鞭痕越来越多了……`);
  } else {
    era.print(`${tname}的身上、开始出现红肿的鞭痕……`);
  }
  if (!in_zooko() && !tq(target, 88) && !tq(target, 89) && !tq(target, 55)) {
    emit_stature_flavor('sm_dom', era_flag.player, target, {
      p_name: player_name,
      t_name: tname,
      fallen: !!((era.get(`talent:${target}:85`) || 0) || (era.get(`talent:${target}:76`) || 0)),
    });
  }
});

// 针
train_message_b_family.register(42, async () => {
  const target = era_flag.target;
  const tname = target_name();
  const player_name = chara_callname(era_flag.player);

  // 第一行（玩偶装分支保留行尾「了、」字面）
  let line = `${player_name}、用针扎`;
  if (in_zooko()) {
    era.print(`${line}${clothtype_special_text(target)}了、`);
  } else {
    line += tname;
    // 0.7.1：肤色判定统一为 255(白皙) → 253(褐) → 244(蓝)，255 优先压住魅魔的 244
    if (tal(target, 255)) {
      line += '白皙的';
    } else if (tal(target, 253)) {
      line += '褐色的';
    }
    era.print(`${line}肌肤……`); // PRINTL
  }

  // 着ぐるみ尾句（非着ぐるみ支无尾句）
  if (in_zooko()) {
    era.print(`${clothtype_special_text(target)}里的${tname}、好像不太有效……`);
  }
});

// 眼罩（分支打印在 TEQUIP 取反**之前**：装着中 → 即将解下）
train_message_b_family.register(43, async () => {
  const tname = target_name();
  if (tq(era_flag.target, 43)) {
    era.print(`${tname}的眼罩被解下来了。`);
  } else {
    era.print(`${tname}被眼罩罩着。`);
  }
});

// 绳子
train_message_b_family.register(44, async () => {
  const target = era_flag.target;
  const tname = target_name();
  const player_name = chara_callname(era_flag.player);

  const who = in_zooko() ? clothtype_special_text(target) : tname;
  const was_bound = tq(target, 44);
  era.print(
    was_bound
      ? `${player_name}把${who}的绳子解开了。`
      : `${player_name}把${who}绑起来了。`,
  );
  if (!was_bound && !in_zooko() && !tq(target, 88) && !tq(target, 89) && !tq(target, 55)) {
    emit_stature_flavor('sm_dom', era_flag.player, target, {
      p_name: player_name,
      t_name: tname,
      fallen: !!((era.get(`talent:${target}:85`) || 0) || (era.get(`talent:${target}:76`) || 0)),
    });
  }
});

// 口塞（2026-10-23 操作者口径：装上/取下都要有统一地文——闷声 + 体态）
train_message_b_family.register(45, async () => {
  const tname = target_name();
  if (tq(era_flag.target, 45)) {
    era.print(`${tname}的口塞被拿下来了。`);
    await era.printAndWait(
      `她张了张嘴，好一会儿才找回声音：「……嗯。」嘴角还留着压痕，低头喘了几口气，肩膀慢慢松下来。`,
    );
  } else {
    era.print(`${tname}被装上了口塞。`);
    await era.printAndWait(
      `嘴里只剩下「唔……唔……嗯……」的闷声；下颌被迫张着，呼吸又浅又急，她抬眼看您，喉咙动了动，把没说完的话咽了回去。`,
    );
  }
});

// 灌肠+肛塞
train_message_b_family.register(46, async () => {
  const target = era_flag.target;
  const tname = target_name();

  if (tq(target, 46)) {
    // 解除侧：拔掉喷出 + （清醒时的）抖M六档
    era.print(`${tname}的肛塞被拔掉了，里面的污物随之喷出肛门、飞散一地。`);
    if ((passout_state.get() || 0) === 0) {
      const m = abl(target, 21);
      if (m === 0) {
        era.print(`${tname}露出了苦闷、耻辱的表情。`);
      } else if (m === 1) {
        era.print(`${tname}冒出冷汗、被下腹的排泄感所折磨着。`);
      } else if (m === 2) {
        era.print(`${tname}被强烈的羞耻感所包围，露出了期待开放瞬间的表情。`);
      } else if (m === 3) {
        era.print(`${tname}感受着直肠内的刺激，时而发出娇艳的呻吟。`);
      } else if (m === 4) {
        era.print(`${tname}露出陶醉的表情、愉悦地享受着排泄感。`);
      } else {
        era.print(`${tname}尽情品味着排泄感与耻辱的双重折磨、快要不正常了。`);
        era.print(
          `${tname}享受快感的表情突然凝固了，肛门开放的同时、一滴一滴的爱液无法抑制地流了出来。`,
        );
      }
    }
  } else {
    era.print(`${tname}的菊花被灌入了灌肠液、用肛塞栓起来了。`);
  }
});

// 拘束衣（穿着者的肤色三选一）
// 【2026-10-24 拍板 4B】穿着者 = 调教对象（原作此处读 %SAVESTR:ASSI% 助手名，
// 与数值层/口上层矛盾，统一改读对象名与对象肤色）。
train_message_b_family.register(47, async () => {
  const target = era_flag.target;
  if (tq(target, 47)) {
    era.print(`${chara_callname(target)}脱掉了拘束衣……`);
  } else {
    let line = chara_callname(target);
    if (tal(target, 255)) {
      line += '白皙的';
    } else if (tal(target, 253)) {
      line += '褐色的';
    }
    era.print(`${line}肌肤、被皮革制的拘束衣包裹着……`);
  }
});

// 践踏（欲情 PALAMLV:3 以上 → 硬梆梆的）
train_message_b_family.register(48, async () => {
  const target = era_flag.target;
  const tname = target_name();
  const player_name = chara_callname(era_flag.player);

  let line = `${player_name}把${tname}的`;
  if (palam(target, 5) >= PALAMLV[3]) {
    line += '硬梆梆的';
  }
  era.print(`${line}阴茎、用脚踩着……`);
  if (!in_zooko() && !tq(target, 88) && !tq(target, 89) && !tq(target, 55)) {
    emit_stature_flavor('sm_dom', era_flag.player, target, {
      p_name: player_name,
      t_name: tname,
      fallen: !!((era.get(`talent:${target}:85`) || 0) || (era.get(`talent:${target}:76`) || 0)),
    });
  }
});

// 肛门电极
train_message_b_family.register(49, async () => {
  const tname = target_name();
  if (tq(era_flag.target, 49)) {
    era.print(`${tname}体内的电极被拿下来了……`);
  } else {
    era.print(`${tname}的菊花、被插入了电极……`);
  }
});

// —— train_message_a 的 SELECTCOM 40–42 分支 ——
// 43–49 不在此注册 A 反应分支。

/**
 * 痛苦反应的档位文本（B = 0..5+）。
 */
const PAIN_REACTION = [
  (n) => `${n}发出了悲鸣、忍受着痛苦。`,
  (n) => `极度的痛苦让${n}口齿之间发出了越来越高亢的悲鸣。`,
  (n) => `无法忍受的痛苦让${n}大声尖叫、全身都弹起来了。`,
  (n) => `${n}因为痛苦而全身冒汗、疼得在地上打滚。`,
  (n) => `要命的痛苦让${n}意识都差点飞散了，发出了不堪入耳的野兽一样的哀嚎。`,
];

/**
 * 打屁股/鞭/针的共通反应。条件按 && 与 || 同优先级左结合求值，
 * 结果为 (SELECTCOM ∈ {40,41,42}) && TFLAG:899 <= 1——三条
 * 指令都检查失神条件（文件头「微妙点」第一条）；处理函数注册在 40/41/42 三号，
 * 条件由本函数自查，分发表只按号匹配。
 * @returns {Promise<void>}
 */
async function train_message_a_pain() {
  const target = era_flag.target;
  const tname = target_name();

  // TFLAG:899 > 1 时跳过整个反应分支，
  // 40/41/42 三条指令共用这一失神检查。
  if ((passout_state.get() || 0) > 1) {
    return;
  }

  // A = UP:9（苦痛上升量，delta 表）→ 档位
  const a = era.get(`delta:${target}:9`) || 0;
  let b = a < 300 ? 0 : a < 1000 ? 1 : a < 2000 ? 2 : a < 3000 ? 3 : 4;

  // 害怕疼痛（40）+1 / 不惧疼痛（41）-1
  if (tal(target, 40)) {
    b += 1;
  }
  if (tal(target, 41)) {
    b -= 1;
  }

  // B < 1…B < 5 五档 + 缺省求饶档（B < 0 由首档处理——
  // 不惧疼痛把档位压到负同样落「发出了悲鸣」）
  if (b < 5) {
    era.print(
      PAIN_REACTION[b < 1 ? 0 : b < 2 ? 1 : b < 3 ? 2 : b < 4 ? 3 : 4](tname),
    );
  } else {
    let line = `${tname}因为实在太痛、`;
    if (!tal(target, 45) && !tal(target, 310)) {
      line += '抽抽哒哒地哭着、'; // （不哭泣 45 / 阴毛状态 310）
    }
    era.print(`${line}拼命地求饶。`);
  }

  // 欲情 > 1000 的勃起/潮湿追加
  if ((era.get(`delta:${target}:5`) || 0) > 1000) {
    if (tal(target, 121) || tal(target, 122)) {
      era.print(`然而，${tname}因为痛苦而扭曲的身体上阴茎已经勃起了……`);
    } else {
      era.print(`然而，${tname}因为痛苦而扭曲的身体上股间已经潮湿了……`);
    }
  }

  // 灌肠＋肛塞插入中（TEQUIP:46 && TFLAG:899 <= 1）：
  // 这段仍属于 40/41/42 的反应分支，
  // 不为其他指令单独分发。
  if (tq(target, 46) && (passout_state.get() || 0) <= 1) {
    era.print(
      `${tname}的菊花被灌入大量的灌肠液后还用肛门塞封起来了，侵犯还在继续。`,
    );
    const m = abl(target, 21);
    if (m === 0) {
      era.print(`${tname}露出了苦闷的表情。`);
    } else if (m === 1) {
      era.print(`${tname}很想排泄、开始冒冷汗了。`);
    } else if (m === 2) {
      era.print(`${tname}一边露出痛苦的表情，一边面红耳赤地扭动着屁股。`);
    } else if (m === 3) {
      era.print(`${tname}一边被排泄感折磨、一边时而露出了恍惚的表情。`);
    } else if (m === 4) {
      era.print(`${tname}被腹痛和排泄感带来的快感所支配、露出了陶醉的表情。`);
    } else {
      era.print(`${tname}尽情品味着排泄感。`);
      era.print(
        `${tname}被快感所征服、表情都变得迟钝了。口水和爱液、流得到处都是。`,
      );
    }
  }
}

train_message_a_family.register(40, train_message_a_pain);
train_message_a_family.register(41, train_message_a_pain);
train_message_a_family.register(42, train_message_a_pain);

// —— get_adv_com 的 40 号升格规则与 com_family 注册 ——

/**
 * 40 号规则：前后两回合的调教者相同（(ASSIPLAY && TFLAG:50) ||
 * (ASSIPLAY == 0 && TFLAG:50 == 0)）时，上回合为后背位族（PREVCOM ∈
 * {21,131,133,134}）、或上上回合 {21,131,132,133,134} 且上回合 {120,121}
 * （插入Ｇ点蹂躏/蹂躏子宫口）→ 复核 132 号可用性，可用即升格 132
 * （背后位・打屁股，J19）。规则无 FLAG:71/TFLAG:42 副作用（体位族才有）。
 */
adv_com_family.register(40, async () => {
  // GLOBALNAME 语义：TFLAG:50 = 前回の調教者が助手か（source-check 写入）
  const same_trainer =
    (era_flag.assiplay && (era.get('tflag:50') || 0)) ||
    (!era_flag.assiplay && (era.get('tflag:50') || 0) === 0);
  if (!same_trainer) {
    return 40; // 未命中 → RETURN ARG
  }
  // GLOBALNAME 语义：PREVCOM/TFLAG:59 = 前回/前々回のコマンド
  const prev = era_flag.prevcom;
  const prev2 = era.get('tflag:59') || 0;
  const hit =
    [21, 131, 133, 134].includes(prev) ||
    ([21, 131, 132, 133, 134].includes(prev2) &&
      (prev === 120 || prev === 121));
  if (hit) {
    // 复核 132 号可用性，缺失时视为可执行（#213 决定）
    if ((await com_able_family.call(132, { whenMissing: 1 })) === 1) {
      return 132;
    }
  }
  return 40;
});

// com40–49 注册（COM 族）
com_family.register(40, com40);
com_family.register(41, com41);
com_family.register(42, com42);
// ============================================================================
// 【C4，操作者 2026-10-16 拍板】**鼻钩**（AM `132` → 本作 `163`）
// ----------------------------------------------------------------------------
// AM 原文：
//   **可用性** `COMABLE_130_169_ハードコマンド.ERB:10-20`：
//     `SIF COMABLE_DEF(132) → RETURN 0`
//     `;解除はいつでも可能`
//     `SIF TEQUIP:鼻钩 → RETURN 1`
//     `;道具を持っていないとダメ`
//     `SIF ITEM:拘束具 == 0 → RETURN 0`
//     `RETURN 1`
//   **本体** `COMF132_鼻フック.ERB:1-12`：只印指令名 + `TRAIN_MESSAGE_B` + 拒否判定 ✓
//     （**装备系**：装上后靠 `TEQUIP:鼻钩` 维持。
//      ⚠ **2026-10-17 审计修正**：原先此处记「`@FLAG_COM132`（`:14`）是空的 ⇒ 无每回合
//      持续效果 ⇒ 不注册 `equip_com`」——**看错了段** ✗。空的是 `@FLAG_COM132`，而
//      `@EQUIP_COM132`（`:83`）**实存**：`CALL SOURCE_COM132, 20`，由
//      `SOURCE.ERB:784` 的 `TRYCALLFORM EQUIP_COM{LCOUNT}` **每回合重跑**
//      ⇒ 本作**已注册 `equip_com163`**（见下方 `source163` 的共用改造）。）
//   **源值** `:16-58`：
//     `:24-25` 露出 1000 / 逸脱 500 ── 紧接着 `:27-29` **整对覆盖**：
//         `SOURCE:0:露出 = 3000` / `SOURCE:0:屈従 = 3000` / `SOURCE:0:逸脱 = 1000`
//       ⇒ **`:24-25` 是死码** ✗（AM 里常见的「先写一版再覆盖」写法，本包只落覆盖后的值）
//     `:32-35` `TEQUIP:攝像機` → 逸脱 ×2.00 ； `TALENT:内気` → 逸脱 ×1.50
//     `:38-46` 場所：`COND("人里") || TEQUIP:室内露出PLAY` → 露出×1.5 + 逸脱×3.0
//                        `TEQUIP:野外PLAY` → 露出×1.5 + 逸脱×2.0
//                        `TEQUIP:浴室PLAY` → 逸脱×0.5
//     `:48-55` `ABL:露出癖` 三档：0-5 → 逸脱 ×(100−13n)% ；6-10 → ×(35−(n−5)×5)% ；
//                        else → ×(10−(n−10))
//     `:57-58` `CHECK("鼻钩")` → 逸脱 ×0.10（重复做递减）
//
// **号对照**：`TEQUIP:鼻钩` → 本作 **`tequip:163`**（本作装备系的惯例 = 槽号同指令号 ✓，
//   如眼罩 43 ✓）；`ITEM:拘束具` → 本作的拘束系道具 **眼罩 5 / 绳子 14 / 拘束衣 23** ✓
//   （AM 的 `拘束具` 是本作没有的一件总称道具 ⇒ 取「持有任一拘束系道具」为等价物 ✓，
//     与 43/44/45 号同源 ✓ —— 见 §44 的 `C3-08` 建议）；`ABL:露出癖` → 本作 **`abl:17 露出癖`** ✓；
//   `TALENT:内気` → 本作 **`talent:14 文静`** ✓；`TEQUIP:野外PLAY` → `tequip:54` ✓、
//   `TEQUIP:浴室PLAY` → `tequip:58` ✓；`TEQUIP:攝像機` → 本作 **`tequip:53`（水晶球）** ✓。
//
// **缺件（记档）**：
//   ① `COND("人里")` 与 `TEQUIP:室内露出PLAY` —— 本作都没有 ✗（§44 的 `C3-08` 已记
//      「魔王没有室内露出PLAY」）⇒ 那两档的露出×1.5 + 逸脱×3.0 **落不了**；
//      本作只保留 `野外PLAY`（×1.5/×2.0）与 `浴室PLAY`（×0.5）两档 ✓。
//   ② `CHECK("鼻钩")`（「做过鼻钩」的历史旗标）—— 本作没有**按指令记历史**的字段 ✗
//      （口上域有 `chara().kojo.某些指令` 那种计数，但只覆盖少数几条、且属口上域）
//      ⇒ 该项**留空并记档**；日后若要补，用 `tequip:163` 或新开一个 cflag 位都行。
// ============================================================================

/** AM `@COM_ABLE132` 的道具门：本作取「持有任一拘束系道具」 */
function has_bondage_item() {
  return has_item(5) || has_item(14) || has_item(23); // 眼罩 / 绳子 / 拘束衣
}

/**
 * 163 的源值（AM `@SOURCE_COM132` 的源值段）——`com163` 与 `equip_com163` 共用。
 * 【审计修正 2026-10-17】为装备链每回合重跑而抽出。
 * @param {number} target
 */
function source163(target) {
  // —— SOURCE（AM `:27-29` 覆盖后的值；`:24-25` 是死码）——
  let shame = 3000; // SOURCE:12 露出
  let docile = 3000; // SOURCE:13 屈従（逸脱并入）
  let deviate = 1000; // 逸脱
  // `:32` `SIF TEQUIP:攝像機` → 逸脱 ×2.00（本作 53 = 水晶球）
  if (tq(target, 53)) deviate = times(deviate, 2);
  // `:34` `SIF TALENT:内気` → 逸脱 ×1.50（本作 14 = 文静）
  if (tal(target, 14)) deviate = times(deviate, 1.5);
  // `:38-46` 場所（缺件：人里 / 室内露出PLAY 落不了）
  if (tq(target, 54)) {
    // TEQUIP:野外PLAY
    shame = times(shame, 1.5);
    deviate = times(deviate, 2);
  } else if (tq(target, 58)) {
    // TEQUIP:浴室PLAY
    deviate = times(deviate, 0.5);
  }
  // `:48-55` `ABL:露出癖` 三档（本作 abl:17）
  const expo = abl(target, 17);
  if (expo <= 5) {
    deviate = times(deviate, (100 - expo * 13) / 100);
  } else if (expo <= 10) {
    deviate = times(deviate, (35 - (expo - 5) * 5) / 100);
  } else {
    deviate = times(deviate, (10 - (expo - 10)) / 100);
  }
  // 缺件②：`CHECK("鼻钩") → 逸脱 ×0.10` 未落（本作无按指令历史旗标）
  set_src(target, 12, shame);
  set_src(target, 13, docile + deviate); // 屈従 + 逸脱（本作统一并入 slot13）
}

/** COM163：鼻钩（AM `@COM132` + `@FLAG_COM132` + `@SOURCE_COM132`） */
async function com163() {
  const target = era_flag.target;
  era.print('鼻钩');
  await train_message_b();

  // ⚠ 2026-10-18 修（AM 对照核对抓出，属「点了有反应、但东西没戴上」那一类）：
  //   旧版**只读 `tequip:163` 却从来不设** ⇒ 鼻钩根本没挂上去过，于是
  //   ① `equip_com163()` 的每回合源值重跑（`:2250-2256`）**永远不触发**；
  //   ② 屏幕上不显示「装着中」；③ AM `CHECK("鼻钩")` 那一支永远不成立。
  //   同族的 `165 肛塞`（`com165`）有同样的账 —— **已于 2026-10-18 一并修掉**
  //   （两者都不是 0/1 开关：AM 的槽里存的是**尺寸值**，见下方 C4 之二的头注 ⚠ 段）。
  //   依据 AM `COMF132_鼻フック.ERB:65-79`：`IF TEQUIP:鼻钩 → =0 + REMOVE_TEQUIP`
  //   `ELSE → =1 + ADD_TEQUIP`，且与「眼罩 / 口枷」**同组互斥**。
  const on = !tq(target, 163);
  if (on) {
    // 同组三件互斥（AM 的 `ADD_TEQUIP/REMOVE_TEQUIP` 把 鼻钩/眼罩/口枷 当一组）
    if (tq(target, 43)) set_tq(target, 43, 0);
    if (tq(target, 45)) set_tq(target, 45, 0);
  }
  set_tq(target, 163, on ? 1 : 0);

  source163(target);

  // —— AM `:17` `CALL SOURCE_SMPLAY, "鼻钩", ARG` 的真实内容 ——
  //   ⚠ 旧版把它注释成「SM 系公共经验（与 43 同源）」，**读错了**：
  //     `@SOURCE_SMPLAY`（`COMF130_スパンキング.ERB:58-69`）加的是**充足 / 情愛**，不是经验。
  //   两道守卫（任一不成立则整段不加）：
  //     ① `SIF ABL:受虐属性 == 0 → RETURN 0`
  //     ② `SIF CHECK("鼻钩") == 0 → RETURN 0`（本作对应「鼻钩还挂着」= `tequip:163`）
  //   轴映射（本作没有 AM 的「充足」这条轴，按操作者 2026-10-18 裁决「挑语义对的」）：
  //     AM `充足`(4) → 本作 **达成感** `src:5`；AM `情愛`(0) → 本作 **情爱** `src:3`
  //   值 = `MULTIPLY(受虐*100, 100 + 施虐*20)` = 受虐 × (100 + 施虐×20)
  //     （AM 的 `MULTIPLY(a,b)` = a×b/100；`ABL:PLAYER:施虐属性` = **调教者**的抖S）
  const maso = abl(target, 21); // 抖M（AM 受虐属性）
  if (maso > 0 && tq(target, 163)) {
    const sad = abl(era_flag.player, 20); // 抖S（AM 施虐属性，取调教者）
    const v = Math.floor(maso * (100 + sad * 20));
    set_src(target, 5, v); // 达成感（≙ AM 充足）
    set_src(target, 3, v); // 情爱（= AM 情愛）
  }

  // ⚠ 本作自加（AM 该支**无此账**，记档勿当移植）：紧缚经验 +2（写法抄自 43 眼罩）
  era.add(`exp:${target}:51`, 2);
  return 1;
}

/**
 * EQUIP_COM163（AM `@EQUIP_COM132`）—— 【审计修正 2026-10-17】新增。
 * 装着中每回合重跑源值（`SOURCE.ERB:784` 的 `TRYCALLFORM EQUIP_COM{LCOUNT}`）。
 * @returns {number} 0 = 未装着/本回合正选中（不重复施加）
 */
function equip_com163() {
  const cid = era_flag.target;
  if (!tq(cid, 163)) return 0; // `SIF TEQUIP:鼻フック == 0 → RETURN 0`
  if (era_flag.selectcom === 163) return 0; // `SIF SELECTCOM == 132 → RETURN 0`
  source163(cid);
  return 1;
}

/** COM163 的通用口上（AM `COMF132` 本体只印名字，口上在 `TRAIN_MESSAGE_B` 层） */
async function message_b163() {
  const t = target_name();
  const p = player_name();
  era.print(`${p}捏住${t}的鼻翼、把鼻钩扣了上去，${t}的鼻息一下子变得粗重起来。`);
}

com_family.register(163, com163);
com_able_family.register(163, async () => {
  const cid = era_flag.target;
  // AM `:15-16`：`SIF TEQUIP:鼻钩 → RETURN 1`（**解除はいつでも可能**）
  if (tq(cid, 163)) return 1;
  // AM `COMABLE_130_169:12`：`SIF COMABLE_DEF(132) → RETURN 0`
  //   其中 `COMABLE_DEF` 的「鼻钩/眼罩/口枷」**集中门**（`COMABLE_DEF.ERB:112-114`）
  //   同样管鼻钩 ⇒ 与 43/45 走同一条 `hardcore_common_gate` ✓
  if (hardcore_common_gate(cid, 163)) return deny('她还没屈服，接受不了这种玩法');
  if (sm_filtered()) return deny('「SM系过滤」开着，这类指令被屏蔽了');
  if ((passout_state.get() || 0) > 0) return deny('她正失神着，动不了');
  if (zooko_worn(cid) && era.get('flag:37')) return deny('穿着玩偶装，戴不了');
  // AM `:18-19`：`SIF ITEM:拘束具 == 0 → RETURN 0`
  if (!has_bondage_item()) return deny('手边没有拘束具');
  if (tq(cid, 55)) return deny('决斗中，腾不出手'); // 決闘中（与 43 同）
  return 1;
});
train_message_b_family.register(163, message_b163);
// 【审计修正 2026-10-17】鼻钩的**每回合持续源**（AM `@EQUIP_COM132`）
equip_com_family.register(163, equip_com163);

// ============================================================================
// 【C4 之二，操作者 2026-10-16 拍板】**肛用振動棒**（AM `33` → 本作 `164`）
//   与 **肛塞**（AM `34` → 本作 `165`）。两条都是**装备系**（`TEQUIP` 挂着即装着 ✓）。
// ----------------------------------------------------------------------------
// **可用性**（`COMABLE_030_059_道具.ERB`）：
// ```erb
// :32-42  @COM_ABLE33   ;肛用振動棒
//         SIF COMABLE_DEF(33) → RETURN 0
//         SIF ITEM:肛用振動棒 == 0 → RETURN 0      ;道具门
//         SIF USE_A("肛用振動棒") == 0 → RETURN 0  ;A 露出 + 互斥门
// :44-56  @COM_ABLE34   ;肛塞
//         SIF COMABLE_DEF(34) → RETURN 0
//         IF TEQUIP:肛塞 == 0                       ;「肛塞使用中 or 使う必要がある場合じゃないとダメ」
//             SIF TEQUIP:浣腸 == 0 → RETURN 0        ;⇒ **没装着时必须正在灌肠**
//         ENDIF
//         SIF USE_A("肛塞") == 0 → RETURN 0
// ```
// **`@USE_A`**（`FUNCTION*.ERB:4185-4201`）是**互斥门**：
// ```erb
// SIF CHECK_CLO("Ａ露出可", ARG) == 0 → RETURNF 0
// SIF TEQUIP:ARG:肛用振動棒 && ARGS != "肛用振動棒" → RETURNF 0   ;装着肛用振动棒时其它 A 系全拒
// SIF TEQUIP:肛塞 && ARGS != "肛塞"               → RETURNF 0   ;装着肛塞时其它 A 系全拒
// ```
// **本体**：`@COM33`（`:1-16`）是**着脱 toggle**（`IF TEQUIP:肛用振動棒 == 0 → 前回指令 = 拔出肛用振動棒`）；
//   `@COM34`（`:1-12`）只印名字，真正的着脱在 `@TRAIN_MESSAGE_COM34`（`:14-`，拔出时把 `TEQUIP:肛塞` 清 0 ✓）。
// **源值**（`COMF60_インサート総合.ERB` 的 `@SOURCE_INSERTION`）：
//   164（`:1066-1085`）：
//     `Ａ快楽 = MULTIPLY(CALCF("Ａ刺激", 2), 90 + ITEM:肛用振動棒*10)`  ← **档 2**，再 `SOURCE_EXABL(…, "指靈活", PLAYER)`
//     不潔 **1000** / 恐惧 **100** / 屈従 **1500** / 逸脱 **3000**
//   165（`:1086-1105`）：
//     `Ａ快楽 = MULTIPLY(CALCF("Ａ刺激", 0), 90 + ITEM:肛用振動棒*10)`  ← **档 0**
//     再 `TIMES SOURCE:0:Ａ快楽, 0.10`（`:1101`，注释「基本的に快楽は低い」）
//     不潔 **100** / 恐惧 **50** / 屈従 **100** / 逸脱 **500**
//
// **号对照**：`TEQUIP:肛用振動棒` → **`tequip:164`**、`TEQUIP:肛塞` → **`tequip:165`**（槽号同指令号 ✓）；
//   `TEQUIP:浣腸` → 本作 **`tequip:46`**（由 kojo 侧 `selectcom === 46 && tequip:46` 确证 ✓）；
//   `SOURCE:0:Ａ快楽` → `src:2 肛门快感`（本作 slot2 = 肛门快感 ✓）；
//   `SOURCE:0:不潔` → **`src:8 不洁`** ✓；`SOURCE:0:恐惧` → **`src:14 逃离`** ✓；
//   `SOURCE:0:屈従` → **`src:13 屈从`** ✓、`SOURCE:0:逸脱` → **`src:14 逃离`** ✓
//   （【2026-10-18 拍板 U1-A】旧文写的是「屈従/逸脱 → `src:13`」，把逸脱并进了屈从槽 —— **已改**：
//     逸脱＝逃离＝`src:14`，与 `com-caress.js` 全族口径统一；本作无恐惧轴 ⇒ 恐惧也挤 14，合并计）。
//   ⚠ 道具门现状（**本节头注 2026-10-18 订正**，旧文写的是「本作都没有专用件」✗ 已过时）：
//     `ITEM:肛用振動棒` → 本作已补 **`item:47 肛用振动棒`**（`yml/Item.yml`，商店 5000pt）
//       ⇒ `has_anal_toy()` 现在是**精确查这一件** ✓；
//     `ITEM:肛塞` 本作仍无专用件 ✗ ⇒ `has_anal_plug_item()` 取 **`灌肠+肛塞(15) / 肛珠(20)`** 任一 ✓；
//     `ITEM:肛用振動棒*10` 那个乘数取本作三件的**计数和**（`anal_toy_count()` ✓ —— 本作 `item:` 就是计数 ✓）。
//   ⚠ AM `COMABLE_DEF(33/34)`（道具族那一条 CASE）**未逐字核** ⇒ 本实现**不**调 `hardcore_common_gate`
//     （那个函数只覆盖 43/44/45/46/163 五条 ✓），只保留本作与 43 同源的 `sm_filtered()` ✓。**记档**。
//   ⚠ `USE_A` 的**对外互斥**（装着时**其它** A 系指令全拒 ✓）需要落到**别人**的门上 ✗ ⇒ **本轮未落，记档**；
//     本实现只落了 164↔165 之间的互斥 ✓（注：`com-caress.js:3750` 那条**已有的**读点现在会真的生效 ✓）。
//
// ★ **2026-10-18：装着位自置（本段的核心缺陷，已修）**
//   旧版 `com164`/`com165` **只读 `tequip:164 / tequip:165` 却从来不写** ⇒ 车马炮摆好了但没落子：
//   ① `equip_com164/165()` 的每回合源值重跑（`source-check.js:3614-3619` 的 EQUIP 链）
//      **永远不触发**；② `com-caress.js:3750` 的 A 系互斥永远为假；③ 口上永远只走「装」那一面。
//   与 163 鼻钩同类，但**不能照 163 抄** —— 这两条的槽里存的是**尺寸值**（AM `@SIZE` 的 1〜10 尺度），
//   不是 1 ✗：`SIZE("肛用振動棒") = TEQUIP:肛用振動棒`、`SIZE("肛塞") = TEQUIP:肛塞`
//   （`TRAIN/FUNCTION_COM.ERB:3892-3893` ✓）。写 1 会让「按尺寸分档」的判定全落错档 ✓。
//   本作**没有 `ABL:Ａ拡張`**（两条尺寸都由它派生的）✗ ⇒ `anal_expand_lv()` 按 **AM 自己的
//   `@Ａ拡張の上限`**（`ABLUP/FUNCTION_ABL.ERB:507-645`）从本作既有的 `exp:53/1/6` 就地推导 ✓
//   （AM 默认配置下 `ABL:Ａ拡張` 恒等于它，`TRAIN/AFTERTRA.ERB:437-442` ✓）。
//
// **口上**：AM 的 `TRAIN_MESSAGE_COM34` 是长分支（含拔出时的 `ABL:Ａ拡張` 分档文本 ✓）；
//   照 A 系/C4 之一的既有做法写**忠实的短口上** ✓（164/165 都做成着脱二态 ✓）。
// ============================================================================

/** AM 的「尺寸」表（`TRAIN/FUNCTION_COM.ERB:4004-4025` 的 `@SIZE`「太さの名称による尺寸」段）：
 *  名称 → 尺寸值（1 吸管 / 2 指・肛門拉珠 / 3 短小 / 4 並根 / 5 较大 /
 *  6 巨根 / 7 極太 / 8 規格外 / 9 腕粗 / 10 馬根 ✓）。
 *  ⚠ `com-urethra.js:281-292` 有一份**同值**的 `SIZE_TABLE` —— 本模块**自带一份**、
 *    不跨文件 require（那份是别人正在改的文件，且两表各自服务自己的指令族 ✓）。 */
const AM_SIZE = {
  '吸管': 1,
  '指': 2,
  '肛門拉珠': 2,
  '短小': 3,
  '並根': 4,
  '较大': 5,
  '巨根': 6,
  '極太': 7,
  '規格外': 8,
  '腕粗': 9,
  '馬根': 10,
};

/**
 * `ABL:Ａ拡張` 的**等价档位** —— 本作**没有这条轴** ✗（`yml/Abl.yml` 只有
 * `18/19 尿道扩张`；同结论见 `well-used-talents.js:25`、`com-urethra.js:920-921`）。
 * ⇒ 按 **AM 自己的公式**就地推导，**不引入任何自造数值**。
 *
 * == 依据（逐档照抄）==
 * `ABLUP/FUNCTION_ABL.ERB:507-645` `@Ａ拡張の上限(ARG)`：三条经验各算一个 VALUE、
 * 取 `MAX`，最后 `RETURNF LIMIT(VALUE/100, 0, 12)`（`:645`）——**整数部分就是等级** ✓。
 *   `:519-538`  `EXP:Ａ拡張経験` 九档 → VALUE1 ←→ 本作 **`exp:53 肛门扩张经验`** ✓
 *   `:541-554`  `EXP:Ａ経験`     六档 → VALUE2 ←→ 本作 **`exp:1 肛门经验`** ✓
 *   `:556-569`  `EXP:Ａ性交経験` 六档 → VALUE3 ←→ 本作 **`exp:6 Ａ性交经验`** ✓
 *              （增长点 `com-analsex.js:198`，B1 拍的轴 ✓）
 *   `:573`      `SIF TALENT:ARG:拡張適性 → VALUE += 100`               ✗ 未落（缺件①）
 *   `:576-582`  种族補正（史莱姆 +100 / 淫魔・竜人 +50 / 悪魔・鬼 +25）  ✗ 未落（缺件②）
 *   `:584-599`  身高補正（矮小 −100 / 娇小 −50 / 较高 +30 / 高大 +50 / 超高大 +75）✗ 未落（缺件③）
 *   `:602`      `VALUE += BASE:ARG:識別番号/100%30 - 15`（±0.15 级）    ✗ 未落（缺件④）
 *
 * == 为什么可以拿它当 `ABL:Ａ拡張` 用 ==
 * AM **默认配置**下二者恒等：`TRAIN/AFTERTRA.ERB:437-442` 每回合末
 *   `ABL:Ａ拡張 = MIN(Ａ拡張の上限(TARGET), ABL:Ａ拡張)`，
 *   `SIF CONFIG("ＶＡ拡張の手動ＬＶＵＰ") == 0 → ABL:Ａ拡張 = Ａ拡張の上限(TARGET)`
 *   而该 CONFIG = `GETBIT(FLAG:手動取得, 1)`（`SYSTEM/CONFIGURE.ERB:517-519`）⇒ **默认 0（自动）** ✓。
 *
 * == 缺件（逐条记档；口径同 `com-urethra.js:1048-1052` 的 `derive_dilation`）==
 *   ① `TALENT:拡張適性` —— 本作**没有该素质** ✗
 *   ② 种族判定 —— 本作**没有** AM 那套 `COND("種族：…")` ✗
 *   ③ 身高補正 —— 本作有 `talent:100 娇小` 与 `cflag:453 身高`，但 AM 的 `COND("娇小")`
 *      （`TRAIN/FUNCTION.ERB:12113-` 按 `BASE:身高` 分档）与本作这两者的**精确等价未核**
 *      ⇒ 整项未落（影响 ±0.5 级，记档）
 *   ④ `BASE:識別番号` 随机補正 —— 本作**没有这个量** ✗（±0.15 级，且对同一角色恒定）
 *
 * @param {number} cid 目标
 * @returns {number} 0–12 级（等价 `ABL:Ａ拡張`）
 */
function anal_expand_lv(cid) {
  const e1 = era.get(`exp:${cid}:53`) || 0; // EXP:Ａ拡張経験
  const e2 = era.get(`exp:${cid}:1`) || 0; // EXP:Ａ経験
  const e3 = era.get(`exp:${cid}:6`) || 0; // EXP:Ａ性交経験

  // ① `:519-538` `EXP:Ａ拡張経験` 九档 —— `/` 是**向零截断**（照 ERB 语义，同 `com-urethra.js:1045`）
  let v1;
  if (e1 >= 500) v1 = 1000 + Math.trunc((100 * (e1 - 500)) / 200);
  else if (e1 >= 300) v1 = 900 + Math.trunc((100 * (e1 - 300)) / 200);
  else if (e1 >= 200) v1 = 800 + Math.trunc((100 * (e1 - 200)) / 100);
  else if (e1 >= 150) v1 = 700 + Math.trunc((100 * (e1 - 150)) / 50);
  else if (e1 >= 100) v1 = 600 + Math.trunc((100 * (e1 - 100)) / 50);
  else if (e1 >= 50) v1 = 500 + Math.trunc((100 * (e1 - 50)) / 50);
  else if (e1 >= 20) v1 = 400 + Math.trunc((100 * (e1 - 20)) / 30);
  else if (e1 >= 5) v1 = 300 + Math.trunc((100 * (e1 - 5)) / 15);
  else v1 = 200 + Math.trunc((100 * e1) / 5);

  // ② `:541-554` `EXP:Ａ経験` 六档
  let v2;
  if (e2 >= 500) v2 = 700 + Math.trunc((100 * (e2 - 500)) / 400);
  else if (e2 >= 300) v2 = 600 + Math.trunc((100 * (e2 - 300)) / 200);
  else if (e2 >= 100) v2 = 500 + Math.trunc((100 * (e2 - 100)) / 300);
  else if (e2 >= 50) v2 = 400 + Math.trunc((100 * (e2 - 50)) / 50);
  else if (e2 >= 20) v2 = 300 + Math.trunc((100 * (e2 - 20)) / 30);
  else v2 = 200 + Math.trunc((100 * e2) / 20);

  // ③ `:556-569` `EXP:Ａ性交経験` 六档
  let v3;
  if (e3 >= 300) v3 = 700 + Math.trunc((100 * (e3 - 300)) / 300);
  else if (e3 >= 150) v3 = 600 + Math.trunc((100 * (e3 - 150)) / 150);
  else if (e3 >= 50) v3 = 500 + Math.trunc((100 * (e3 - 50)) / 100);
  else if (e3 >= 20) v3 = 400 + Math.trunc((100 * (e3 - 20)) / 30);
  else if (e3 >= 5) v3 = 300 + Math.trunc((100 * (e3 - 5)) / 15);
  else v3 = 200 + Math.trunc((100 * e3) / 5);

  const v = Math.max(v1, v2, v3); // ④ `:571` `VALUE = MAX(VALUE, VALUE2, VALUE3)`
  // ⑤ `:645` `RETURNF LIMIT(VALUE/100, 0, 12)`
  return Math.min(Math.max(Math.trunc(v / 100), 0), 12);
}

/**
 * AM `@SELECT_肛用振動棒`（`COMF33_アナルバイブ.ERB:23-90`）的移植 —— 装上时选一根。
 *
 * == AM 原文逐档 ==
 *   `:32` `[0] 肛門拉珠`(尺寸2) / `:33` `[1] 細めの振動棒`(尺寸3) —— **无门槛** ✓
 *   `:34-38` `[2] 普通の振動棒` (尺寸4) `Ａ拡張 >= SIZE("並根")=4 || (>= SIZE("短小")=3 && 受虐属性)`
 *   `:39-43` `[3] 大号振動棒`   (尺寸5) `…   >= SIZE("较大")=5 || (>= SIZE("並根")=4 && 受虐)`
 *   `:44-48` `[4] 巨根型振動棒` (尺寸6) `…   >= SIZE("巨根")=6 || (>= SIZE("较大")=5 && 受虐)`
 *   `:49-74` `[5]〜[8]`（尺寸 7〜10）—— 各带 `ITEM:極太振動棒 / 腕粗振動棒 / 馬型振動棒` 道具门 ✗
 *   `:75-77` `[100] 不、再考慮一下吧。`（`:80-82` `TFLAG:指令中止 = 1; RETURN 0`）
 *   `:84-86` 写回：`CASE 0 → SIZE("肛門拉珠")=2`、`CASE 1 TO 8 → RESULT + 2`
 *            （⇒ 槽里存的是**尺寸值** ✓。`SIZE("肛用振動棒") = TEQUIP:肛用振動棒`，
 *              见 `TRAIN/FUNCTION_COM.ERB:3892-3893` ✓）
 *   `:88-89` `BASE:ARG:Ａ径自己背心 = MAX(SIZE("尺寸別直径", 槽值), …)` ✗ 本作无该 BASE（记档）
 *
 * == 本作的取舍 ==
 *   `ABL:Ａ拡張` → `anal_expand_lv(cid)` ✓；`ABL:受虐属性` → **`abl:21 抖M气质`** ✓
 *     （⚠ 两边号错开一位：AM 20 受虐 / 21 施虐，本作 20 抖S / 21 抖M，见 `yml/Abl.yml:34-37`）。
 *   `[5]〜[8]` **未落**：那三件专用道具本作 `yml/Item.yml` **没有** ✗
 *     （商店只有一件通用 `47 肛用振动棒`，`has_anal_toy()` 查的就是它 ✓）
 *     ⇒ 菜单只出 AM 里**本来就不带道具门**的 `[0]〜[4]`（尺寸 2〜6）✓，其余记档。
 *
 * @param {number} cid 目标
 * @returns {Promise<number>} 写回值 2–6；**0 = 玩家取消**
 */
async function pick_anal_toy(cid) {
  const lv = anal_expand_lv(cid);
  const maso = abl(cid, 21) > 0; // `abl:21 抖M气质` ←→ AM `ABL:20 受虐属性`
  /** AM 的档门：`Ａ拡張 >= 该档尺寸 || (Ａ拡張 >= 差一档 && 受虐属性)` */
  const need = (size) => lv >= size || (lv >= size - 1 && maso);
  /** `[选项号, 尺寸, 可选的, 文案（照 AM `:32-48` 的括号）]` */
  const rows = [
    [0, 2, true, '肛门拉珠（尺寸2。直径2.0cm。新手适用）'],
    [1, 3, true, '细窄型振动棒（尺寸3。直径3.0cm）'],
    [2, 4, need(4), '普通的振动棒（尺寸4。直径3.4cm。初心者严禁）'],
    [3, 5, need(5), '大号振动棒（尺寸5。直径4.0cm）'],
    [4, 6, need(6), '巨根型振动棒（尺寸6。直径4.7cm。上级者专用）'],
  ];

  for (;;) {
    era.drawLine();
    // AM `:24`：先把现在的等级印出来（本作读的是上面推导出的等价档位）
    era.print(`${target_name()}的A扩张等级现在是 ${lv} LV。`);
    era.print(cid === era_flag.player ? '想被用哪种玩具呢？' : '要使用哪种玩具？');
    for (const [i, , ok, label] of rows) {
      if (ok) era.printButton(`${label}`, i);
      else era.print(`　[×] ${label}`); // 灰档（AM 用 `PRINTSTRL` 暗灰色）
    }
    era.printButton('不、再考虑一下吧。', 100);
    era.drawLine();

    const r = await era.input();
    if (r === 100) return 0; // AM `:80-82`：`TFLAG:指令中止 = 1; RETURN 0`
    const hit = rows.find(([i, , ok]) => i === r && ok);
    if (hit) return hit[1]; // AM `:84-86` 的写回值（`CASE 0 → 2`、`CASE 1 TO 8 → RESULT+2`）
    // 点了灰档 / 菜单外的输入 ⇒ 重画（同 `com-urethra.js:1156-1186` 的 `pick_caliber`）
  }
}

/** `ITEM:肛用振動棒*10` 的等价物：本作肛用玩具三件的计数和（`item:` 即计数） */
function anal_toy_count() {
  return (era.get('item:2') || 0) + (era.get('item:20') || 0) + (era.get('item:3') || 0);
}

/** AM `ITEM:肛用振動棒 == 0 → 拒` 的道具门。
 *  【2026-10-18】原来写的是「本作无专用件 ⇒ 取肛用玩具族（肛门虫/肛珠/振动杖）」，
 *    那是**在缺道具时的替代**。现在 `yml/Item.yml` 已补 `47 肛用振动棒`（商店 5000pt），
 *    按操作者「买了才能执行」的要求改成**精确查这一件**。
 *    （`anal_toy_count()` 保持原样 —— 它喂 `source164` 的数值加成，不参与这道门。）*/
function has_anal_toy() {
  return (era.get('item:47') || 0) > 0;
}

/** AM 肛塞那块的道具门（本作取「灌肠+肛塞(15) / 肛珠(20)」） */
function has_anal_plug_item() {
  return has_item(15) || has_item(20);
}

/**
 * 164 的源值（AM `@SOURCE_COM33`）——`com164` 与 `equip_com164` 共用。
 * 【审计修正 2026-10-17】为装备链每回合重跑而抽出。
 * @param {number} cid
 */
function source164(cid) {
  // 【2026-10-19 补件·工单 AM33→164 ①】体力：AM `COMF60_インサート総合.ERB:1070`
  //   `CALL SOURCE_DOWNBASE_HP, 33` → `TRAIN/SOURCE.ERB` 的 `CASE 30 TO 59` ＝ **+100**（道具系）。
  //   原先本函数**完全不扣体力** ⇒ 点 164 不掉体力 ✓ 已补；气力按本族惯例 ×2。
  add_lose(cid, 0, 100);
  add_lose(cid, 1, 200);
  // `Ａ快楽 = MULTIPLY(CALCF("Ａ刺激", 2), 90 + ITEM:肛用振動棒*10)`
  // 【2026-10-19 补件·工单 AM33→164 ②】再乘 AM `:1083` 的
  //   `SOURCE_EXABL(…, "指靈活", PLAYER)` —— 本作无该轴 ⇒ 退化 `abl:12 技巧`
  //   （`source_exabl` 内部已做 0-5↔0-10 的 ×2 量纲折算）。
  const base164 = Math.max(
    calc_stimulus('A', abl(cid, 3), 2, 0, cid),
    [120, 280, 600, 1000, 1400, 1800][Math.min(abl(cid, 3), 5)],
  );
  add_src(
    cid,
    2,
    Math.max(
      20,
      source_exabl(
        times(base164, (90 + anal_toy_count() * 10) / 100),
        era_flag.player,
      ),
    ),
  );
  add_src(cid, 20, 150);
  add_src(cid, 8, 1000); // 不潔（AM `:1082`）
  add_src(cid, 14, 100 + 3000); // 恐惧 100（AM `:1083`）+ 逸脱 3000（AM `:1085`）⇒ slot14 逃离
  add_src(cid, 13, 1500); // 屈従 1500（AM `:1084`）⇒ slot13 屈从
}

/** COM164：肛用振動棒（AM `@COM33` + `@TRAIN_MESSAGE_COM33` 的着脱 + `@SOURCE_COM33`） */
async function com164() {
  const cid = era_flag.target;
  era.print('肛用振动棒');
  await train_message_b();

  // ⚠ 2026-10-18 修（AM 对照核对抓出，与 163 鼻钩同一类「东西从来没戴上」）：
  //   旧版**只读 `tequip:164` 却从来不设** ⇒ ① `equip_com164()` 的每回合源值重跑
  //   （`source-check.js:3614-3619` 的 EQUIP 链）永远不触发；② `com-caress.js:3750` 的
  //   「装着肛用振动棒/肛塞时不打肛门爱抚」永远为假；③ 口上永远只走「装」那一面。
  //   依据 AM `COMF33_アナルバイブ.ERB`：
  //     `:95-169` 装着中再选 = **拔出** ⇒ `:166` `TEQUIP:肛用振動棒 = 0`（并 `:167` 清 `長振動棒`）
  //     `:172-182` 未装着再选 = **装上**，先走 `$SELECT_振動棒` → `@SELECT_肛用振動棒`（`:23-90`）
  //   ⚠ 槽里存的是**尺寸值**、不是 1 ✗（`:84-86`：`SIZE("肛門拉珠")`=2 / `RESULT + 2` = 3〜10；
  //     而 `SIZE("肛用振動棒") = TEQUIP:肛用振動棒`，`TRAIN/FUNCTION_COM.ERB:3892-3893` ✓）
  //     —— 那尺寸喂 `@CHECK("肛用振動棒")`（`:224-225` 的 `SIZE_INSERT`）与
  //     `EQUIP_COM33_2`（`:438-453`）的分档文本，写成 1 会**全落错档** ✓。
  if (tq(cid, 164)) {
    set_tq(cid, 164, 0); // AM `COMF33:166`
    // ⚠ 未落（记档）：`COMF33:167` 的 `TEQUIP:長振動棒 = 0`（结肠长振动棒），本作无该装备位 ✗
  } else {
    const size = await pick_anal_toy(cid); // AM `COMF33:174` → `:23-90`
    if (size === 0) return 0; // 取消（AM `:81-82` 的 `TFLAG:指令中止 = 1; RETURN 0`）
    set_tq(cid, 164, size); // AM `COMF33:84-86`
    // ⚠ 未落（记档）：`COMF33:88-89` 的 `BASE:ARG:Ａ径自己背心 = MAX(SIZE("尺寸別直径", 槽值), …)`
    //   —— 本作没有 `Ａ径自己背心` 这条 BASE ✗（`SIZE("尺寸別直径")` 表在 `FUNCTION_COM.ERB:3903-3931`）
  }

  source164(cid);
  chara(cid).dungeon.肛门经验 += 1;
  era.print('肛门经验+1');
  return 1;
}

/**
 * EQUIP_COM164（AM `@EQUIP_COM33`）—— 【审计修正 2026-10-17】新增。
 * 装着中每回合重跑源值。
 */
function equip_com164() {
  const cid = era_flag.target;
  if (!tq(cid, 164)) return 0; // `SIF TEQUIP:肛用振動棒 == 0 → RETURN 0`
  // `SIF SELECTCOM == 33 || SELECTCOM == 202 → RETURN 0`（202 = 本作「最下层居民」同号）
  if (era_flag.selectcom === 164 || era_flag.selectcom === 202) return 0;
  era.add(`exp:${cid}:1`, 1);
  era.print('肛门经验+1');
  source164(cid);
  return 1;
}

/**
 * 165 的源值（AM `@SOURCE_COM34`）——`com165` 与 `equip_com165` 共用。
 * @param {number} cid
 */
function source165(cid) {
  // 【2026-10-19 补件·工单 AM34→165】体力：AM `COMF60_インサート総合.ERB:1090`
  //   `CALL SOURCE_DOWNBASE_HP, 34` → `CASE 30 TO 59` ＝ **+100**；气力按本族惯例 ×2。
  add_lose(cid, 0, 100);
  add_lose(cid, 1, 200);
  // `Ａ快楽 = MULTIPLY(CALCF("Ａ刺激", 0), 90 + …)` 再 `TIMES 0.10`（档 0 + 「基本的に快楽は低い」）
  let a = times(calc_stimulus('A', abl(cid, 3), 0, 0, cid), (90 + anal_toy_count() * 10) / 100);
  a = Math.max(
    times(a, 0.10),
    [50, 120, 280, 500, 750, 1050][Math.min(abl(cid, 3), 5)],
  );
  add_src(cid, 2, a);
  add_src(cid, 20, 120);
  add_src(cid, 8, 100); // 不潔 100
  add_src(cid, 14, 50 + 500); // 恐惧 50 + 逸脱 500
  add_src(cid, 13, 100); // 屈従 100
}

/** COM165：肛塞（AM `@COM34` + `@TRAIN_MESSAGE_COM34` 的着脱 + `@SOURCE_COM34`） */
async function com165() {
  const cid = era_flag.target;
  era.print('肛塞');
  await train_message_b();

  // ⚠ 2026-10-18 修（AM 对照核对抓出，与 164 同批；两者都不是 0/1 开关）：
  //   旧版**只读 `tequip:165` 却从来不设** ⇒ `equip_com165()` 的每回合源值重跑
  //   （`source-check.js:3614-3619`）永远不触发；`com-caress.js:3750` 的互斥同为假。
  //   依据 AM `COMF34_アナルプラグ.ERB`：
  //     `:16-18` 装着中再选 = **拔出** ⇒ `TEQUIP:肛塞 = 0`
  //     `:57-58` 未装着再选 = **装上** ⇒ `TEQUIP:肛塞 = LIMIT(ABL:Ａ拡張, 1, SIZE("規格外"))`
  //   ⚠ 槽里存的是**尺寸/档位值**（1〜8，随扩张等级涨）、不是 1 ✗ ——
  //     `SIZE("肛塞") = TEQUIP:肛塞`（`TRAIN/FUNCTION_COM.ERB:3892-3893`），
  //     AM 拿它分四档印「＜…肛塞挿入中＞」（`:95-104`，门槛 巨根6/極太7/規格外8）✓。
  //   ⚠ `ABL:Ａ拡張` 本作**没有这条轴** ✗ ⇒ 用 `anal_expand_lv()` 的等价档位（AM 自己的公式 ✓）。
  if (tq(cid, 165)) {
    set_tq(cid, 165, 0); // AM `COMF34:18`
  } else {
    const lv = anal_expand_lv(cid); // `ABL:Ａ拡張` 的等价档位（见该函数头注的缺件①〜④）
    set_tq(cid, 165, Math.min(Math.max(lv, 1), AM_SIZE['規格外'])); // AM `COMF34:58` 的 `LIMIT(…, 1, 8)`
  }

  source165(cid);
  chara(cid).dungeon.肛门经验 += 1;
  era.print('肛门经验+1');
  return 1;
}

/**
 * EQUIP_COM165（AM `@EQUIP_COM34`）—— 【审计修正 2026-10-17】新增。
 * 装着中每回合重跑源值。
 */
function equip_com165() {
  const cid = era_flag.target;
  if (!tq(cid, 165)) return 0; // `SIF TEQUIP:アナルプラグ == 0 → RETURN 0`
  if (era_flag.selectcom === 165) return 0; // `SIF SELECTCOM == 34 → RETURN 0`
  // 【2026-10-19 补件·工单 AM34→165 ②】AM `COMF34_アナルプラグ.ERB:106`（`@EQUIP_COM34_2`
  //   的「装着中每回合」段）：`EXP:Ａ経験 += 1`。
  //   ⇒ 本作 `exp:<cid>:1`（Ａ経験，见 `com-bath.js:127-130` 的 `exp_reverse_a` 同一路）。
  //   缺这条 = **戴一整场也不长肛门经验**（原先表现为"装着=白戴"）。
  era.add(`exp:${cid}:1`, 1);
  era.print('肛门经验+1');
  source165(cid);
  return 1;
}

/** COM164 的通用口上（AM `TRAIN_MESSAGE_COM34` 式的着脱二态；拔出句照 `COMF33:100-106`） */
async function message_b164() {
  const t = target_name();
  const p = player_name();
  if (tq(era_flag.target, 164)) {
    // AM `COMF33:106`：`%NAMES("肛用振動棒")%被%TEXTR("缓缓拔出/一口气拔出来/拔了出来")%`
    era.print(`${p}握住露在外面的根部、把肛用振动棒从${t}的尻穴里缓缓抽了出来……`);
  } else {
    era.print(`${p}把肛用振动棒抵在${t}的尻穴上、一边转着一边慢慢推了进去……`);
  }
}

/** COM165 的通用口上（AM `TRAIN_MESSAGE_COM34` 的着脱二态） */
async function message_b165() {
  const t = target_name();
  const p = player_name();
  if (tq(era_flag.target, 165)) {
    era.print(`${p}把肛塞按进${t}的尻穴、把里面的东西堵住了……`);
  } else {
    era.print(`${p}从${t}的尻穴里把肛塞拔了出来……`);
  }
}

com_family.register(164, com164);
com_family.register(165, com165);
// 【审计修正 2026-10-17】三条装备系的**每回合持续源**（AM `@EQUIP_COM132/33/34`）
equip_com_family.register(164, equip_com164);
equip_com_family.register(165, equip_com165);
com_able_family.register(164, async () => {
  const cid = era_flag.target;
  if (tq(cid, 164)) return 1; // 着脱 toggle：解除随时可
  if (sm_filtered()) return deny('「SM系过滤」开着，这类指令被屏蔽了');
  if ((passout_state.get() || 0) > 0) return deny('她正失神着，动不了');
  if (zooko_worn(cid) && era.get('flag:37')) return deny('穿着玩偶装，塞不进去');
  if (tq(cid, 165)) return deny('后穴里已经塞着肛塞'); // `USE_A` 互斥：肛塞装着中不可换
  if (!has_anal_toy()) return deny('手边没有肛用振动棒'); // AM `:37-38` 道具门
  return 1;
});
com_able_family.register(165, async () => {
  const cid = era_flag.target;
  if (tq(cid, 165)) return 1; // 已装着 ⇒ 可拔
  if (sm_filtered()) return deny('「SM系过滤」开着，这类指令被屏蔽了');
  if ((passout_state.get() || 0) > 0) return deny('她正失神着，动不了');
  if (zooko_worn(cid) && era.get('flag:37')) return deny('穿着玩偶装，塞不进去');
  if (tq(cid, 164)) return deny('后穴里已经插着振动棒'); // `USE_A` 互斥
  if (!tq(cid, 46)) return deny('没在灌肠，还塞不进去'); // AM `:49-52`：没装着时**必须正在灌肠**
  if (!has_anal_plug_item()) return deny('手边没有肛塞');
  return 1;
});
train_message_b_family.register(164, message_b164);
train_message_b_family.register(165, message_b165);

// ============================================================================
// 【C3，操作者 2026-10-16 拍板】**子宮挿入**（AM `68` → 本作 `166`）
// ----------------------------------------------------------------------------
// **AM 原文**（`COMF68_子宮挿入.ERB`）：
//   `@COM68`（`:1-17`）：印指令名 + `TRAIN_MESSAGE_B` + `REFUSE_CHECK` + `SAMEN_CHECK`（射精格子）
//   `@FLAG_COM68`（`:19-31`）/`@SOURCE_COM68`（`:33-45`）：**委托给 V 性交的基础**
//     （`CALL FLAG_COM60, 10` / `CALLFORM …{INSERT("Ｖ対応指令")}, 10`）+ `FLAG/SOURCE_INSERTION "子宮挿入"`
//     ——「開脚屈曲位だと効果がかなり高い」⇒ **300**，否则 **200** ✓
//   `:49-83` 本命令自己的源值：
//     `SOURCE:0:露出 += 400`
//     `SELECTCASE ABL:Ｖ感覚 + GET_EXP_LV(EXP:子宮口経験) + TALENT:子宮性感`
//         `<= 4` → `疼痛 += 3000`
//         `= 5`  → `疼痛 += 2000`
//         `= 6`  → `屈従 += 100`  ; `疼痛 += 1000`
//         `= 7`  → `屈従 += 200`  ; `疼痛 += 500`
//         `= 8`  → `屈従 += 500`  ; `疼痛 += 200`
//         `>= 9` → `屈従 += MIN(1000 * (ABL:Ｖ感覚 + TALENT:子宮性感), 10000)`
//     `SELECTCASE ABL:欲望`（`:71-78`，注意 `MULTIPLY` 是**百分比**语义 ⇒ `屈従 * k / 100`）
//         `0 TO 5`   → `屈従 = MULTIPLY(屈従, 5 + 欲望*10)`
//         `6 TO 10`  → `屈従 = MULTIPLY(屈従, 55 + (欲望-5)*5)`
//         `else`     → `屈従 = MULTIPLY(屈従, 80 + (欲望-10)*2)`
//     `IF TEQUIP:推倒` → `屈従 ×0.5`、`疼痛 ×0.5`（`:80-83`）
//   **可用性**（`COMABLE_060_089_セックス.ERB:105-135`）：
//     `COMABLE_DEF(68)` → 0
//     `SIF TALENT:妊娠 → RETURN 0`                                   ; 妊婦 NG
//     `SIF COND("前Ｔ調教者") != PLAYER || INSERT("Ｖ挿入") == 0 → 0`  ; **延续同一调教者的 V 插入**
//     `SIF COND("３Ｐ") || PREVCOM:2 >= 0 → RETURN 0`
//     `SIF SIZE("阴茎", PLAYER) < SIZE("子宮内到達") → RETURN 0`
//     `IF TEQUIP:推倒 { SIF ABL:技巧 + ABL:腰靈活 <= 2 || ABL:Ｖ感覚 < 3 || EXP:Ｖ性交経験 < 20
//                        || EXP:腰靈活経験 < 20 → 0
//                       SIF TALENT:子宮性感 == 0 || EXP:子宮姦経験 == 0 → 0 }
//      ELSE { SIF MIN(ABL:PLAYER:技巧, ABL:PLAYER:腰靈活) < 2 → 0 }`
//     `SIF COND("子宮口弛緩") || COND("うっかり子宮挿入フラグ") → RETURN 1`
//     `RETURN 0`   ← **不是「能插就能用」**：只有宫颈松了/意外插入过才可执行 ✓
//   **经验增长**（`SETFLAG_EXP.ERB:301-305`）：`CASE TNUM("子宮挿入")` → `EXP:子宮口経験 += 1`
//     **且** `EXP:子宮姦経験 += 1` ✓
//
// **号对照**：
//   `ABL:Ｖ感覚` → **`abl:2 私处感觉`** ✓；`ABL:欲望` → **`abl:11`** ✓；`ABL:技巧` → **`abl:12`** ✓；
//   `TALENT:妊娠` → **`tal:153`** ✓；`TALENT:子宮性感` → **`tal:349`** ✓（**本作早有**，按名字核过 ✓）；
//   `COND("子宮口弛緩")` → **`tal:346`** ✓（**本作早有** ✓，授予点见 `well-used-talents.js:112` /
//     `wish-mark.js:154` ✓）；
//   `EXP:子宮口経験` → **`exp:134`**、`EXP:子宮姦経験` → **`exp:136`**（本节新加，用 AM 原号 ✓）；
//   `EXP:Ｖ性交経験` → **`exp:4`**（**B1 刚落的轴** ✓）；`SOURCE:0:疼痛/屈従/露出` → `src:6 / 13 / 12` ✓；
//   `TEQUIP:推倒` → `tequip:158` ✓；`COND("３Ｐ")` → `tflag:40/41` ✓。
//
// **缺件（逐条记档，均已用可落的口径替代或省略）**：
//   ① `SIZE("阴茎") < SIZE("子宮内到達")` —— 本作**没有 SIZE 体系** ✗ ⇒ **未落**（无法判）；
//   ② `COND("前Ｔ調教者")` —— 本作没有「上一回合的调教者」记录 ✗ ⇒ 用 `current_position_group(cid) !== 0`
//      （= 本作 `INSERT("挿入")` 的等价物 ✓，见 §46）近似「正在插入」这一半 ✓；
//   ③ `ABL:腰靈活` / `EXP:腰靈活経験` —— 本作**都没有** ✗ ⇒ 技术门槛只取 `技巧` 一支；
//   ④ `COND("うっかり子宮挿入フラグ")` —— 本作没有该瞬时旗标 ✗ ⇒ 可执行条件只留 `tal:346` 一支 ✓；
//   ⑤ `@TRAIN_MESSAGE_COM68` 是长分支（含 `COND("うっかり子宮挿入フラグ")` / `PENIS` / `TEQUIP:手下留情`
//      等本作没有的状态 ✗）⇒ 照既有做法写**忠实的短口上** ✓；
//   ⑥ `@SOURCE_COM68` 的「委托 V 性交基础」那一半 —— 本作没把 V 基础抽成可调用函数 ✗
//      （`com-vaginasex.js` 的 `com_after_vagina_sex` 是**后处理**、含私有 helper 与写回，不适合直接调 ✓）
//      ⇒ **本节只落本命令自己的源值**（`露出+400` + 阶梯 + 欲望乘 + 推倒折半 ✓），
//         V 基础那部分**记档**，等把 V 基础抽成可复用函数后再接 ✓。
// ============================================================================

/** `GET_EXP_LV(v)` 的等价物（照 `era-utils/exp-level` 的 `EXPLV` 阶梯，阈值含下界） */
function exp_lv_of(v) {
  let lv = 0;
  while (lv + 1 < EXPLV.length && v >= EXPLV[lv + 1]) lv += 1;
  return lv;
}

/**
 * `com-sex.js` 的 `vagina_base_share`（「当前 V 体位」基础源值的 `pct`% 叠加层）——
 * **延迟取用**（2026-10-19 拍板 B4）。
 * 理由同本工程既有记档：顶层 `require` 会让只桩白名单模块的探针连带加载 com-sex 而崩。
 * 取不到时返回 `null` ⇒ 调用方跳过该层（不抛错）。
 * @returns {null | ((cid: number, pct: number) => void)}
 */
let VAGINA_SHARE_CACHE;
function vagina_base_share_or_null() {
  if (VAGINA_SHARE_CACHE === undefined) {
    try {
      VAGINA_SHARE_CACHE = require('#/system/train/com-sex').vagina_base_share || null;
    } catch {
      VAGINA_SHARE_CACHE = null;
    }
  }
  return VAGINA_SHARE_CACHE;
}

/** COM166：子宮挿入（AM `@COM68` + `@SOURCE_COM68` 的**本命令段**） */
async function com166() {
  const cid = era_flag.target;
  era.print('子宫插入');
  await train_message_b();

  // 【修 2026-11-06 · 操作者真机反馈】补**调教者射精槽**蓄积与射精结算。com-sex 的
  //   20/21/22/23 都是 `train_message_b()` 之后紧接 `com_ejac_player_sex()`，而 166/167
  //   从来没有这一句 ⇒ 射精槽从头到尾停在 0（条永远满不了、也不会射）。
  //   用函数内延迟 require 避开 com-vaginasex ↔ 本文件的加载顺序（同 `VAGINA_SHARE_CACHE`
  //   的取法）；它内部只写 `base:` 与打印，不碰 `deltabase` ⇒ 不会被下面 `share()` 的回滚抹掉。
  await require('#/system/train/com-vaginasex').com_ejac_player_sex();

  // ============================================================
  // 【2026-10-19 拍板 B4=B】AM `COMF68_子宮挿入.ERB:34-38`：**先叠一份「当前 V 体位」的
  //   基础源值 @10%** —— 无体位时 `CALL SOURCE_COM60, 10`，有体位时
  //   `CALLFORM SOURCE_COM{INSERT("Ｖ対応指令")}, 10`。
  //   本作：`com-sex.js` 的 `vagina_base_share(cid, 10)`（延迟 require，见其头注），
  //   它自己把「差值 ×10%」写进源槽、并回滚体力/气力/异常经验 ⇒ 这里不用再乘。
  //   ⚠ AM 的 `CALL SOURCE_COM60, 10` 是"份额"语义（同 `COMF138:116` 的
  //     `CALL SOURCE_COM136, 50` = 半份，本作既有先例见 `com-bath.js` 的
  //     `enema_half_source`）⇒ 10 = **10% 份**。
  //   ⚠ 同一条 `@SOURCE_COM68` 里还有「68 的激しさ 200/300」（`:42/:44`），
  //     它作用在 `SOURCE_INSERTION` 那一块上；**本作 166 的 `SOURCE_INSERTION` 块
  //     本身仍未实现**（缺 Ｖ快楽/不潔/恐惧 那笔）⇒ 激しさ一并记档未落。
  // ============================================================
  const share = vagina_base_share_or_null();
  if (share) share(cid, 10);

  // 【0.8.4 真机反馈修复 · 操作者 2026-11-06 拍板】`hover-descriptions.js:143` 对 166 承诺
  //   「耗体力100/气力180」，但这里只有上面那次 `vagina_base_share(cid, 10)` ——
  //   它会**回滚** `deltabase:0/1`（`com-sex.js:1020-1021`，因为 AM 的 `CALL SOURCE_COM60, 10`
  //   只叠源值、不另扣体力）⇒ 166 实际也是免费。按文档口径在**回滚之后**补扣，
  //   否则会被那次回滚抹掉。
  add_lose(cid, 0, 100); // 体力 −100
  add_lose(cid, 1, 180); // 气力 −180

  // `:49` `SOURCE:0:露出 += 400`
  set_src(cid, 12, src(cid, 12) + 400);

  // `:52-68` 阶梯（键 = Ｖ感覚 + GET_EXP_LV(子宮口経験) + 子宮性感）
  const wombSens = tal(cid, 349) ? 1 : 0;
  const key = abl(cid, 2) + exp_lv_of(era.get(`exp:${cid}:134`) || 0) + wombSens;
  let pain = 0;
  let docile = 0;
  if (key <= 4) pain += 3000;
  else if (key === 5) pain += 2000;
  else if (key === 6) {
    docile += 100;
    pain += 1000;
  } else if (key === 7) {
    docile += 200;
    pain += 500;
  } else if (key === 8) {
    docile += 500;
    pain += 200;
  } else {
    docile += Math.min(1000 * (abl(cid, 2) + wombSens), 10000);
  }

  // `:71-78` ABL:欲望 三档（注意 MULTIPLY = 百分比 ⇒ 乘 /100）
  const lust = abl(cid, 11);
  const rate = lust <= 5 ? 5 + lust * 10 : lust <= 10 ? 55 + (lust - 5) * 5 : 80 + (lust - 10) * 2;
  docile = times(docile, rate / 100);

  // `:80-83` 推倒时两者折半
  if (tq(cid, 158)) {
    docile = times(docile, 0.5);
    pain = times(pain, 0.5);
  }
  set_src(cid, 6, pain); // SOURCE:0:疼痛
  set_src(cid, 13, docile); // SOURCE:0:屈従

  // 【0.8.4-r1 审计补齐】AM `@SOURCE_COM68` 同样先调 `@SOURCE_COM60`（V性交快V与润滑基础），
  //   此前 166 只填了疼痛(6)与屈从(13)，导致 快V(1) 为 0（子宫插入比 167 研磨更深，取 1.25 倍快V）。
  const v_feel_166 = [
    [15, 120],
    [40, 200],
    [500, 300],
    [1000, 450],
    [3300, 600],
    [4600, 950],
  ][Math.min(abl(cid, 2), 5)];
  set_src(cid, 1, v_feel_166[0]); // 快Ｖ
  set_src(cid, 3, v_feel_166[1]); // 潤滑

  // 【2026-10-22 拍板 A】AM `COMF60:1666`（子宮挿入那一档）：
  //   `Ｖ液体追加 += 100 * MIN(PALAM_LV(疼痛), 5)`。疼痛已算完，这里补液体。
  add_v_liquid(cid);

  // 置位 tflag:19 = 1（标记本回合已由指令结算 V 插入经验，避免 source-check 重复叠加）
  era.set('tflag:19', 1);

  // 对齐 com_after_vagina_sex 与 com121：增加并打印 私处经验(exp:0)、性交经验(exp:4)、子宫口经验(exp:134)、子宫奸经验(exp:136)
  add_private_exp(cid); // 私处经验按 ABL:2 分档（+2/3/4/5），与 com_after_vagina_sex 同表
  era.add(`exp:${cid}:4`, 1); // EXP:Ｖ性交経験（AM 号段 60-69）
  era.print('性交经验+1');
  // `SETFLAG_EXP:303-305`：`CASE TNUM("子宮挿入")` → 两条经验各 +1
  era.add(`exp:${cid}:134`, 1); // EXP:子宮口経験
  era.print('子宫口经验+1');
  era.add(`exp:${cid}:136`, 1); // EXP:子宮姦経験
  era.print('子宫奸经验+1');
  return 1;
}

/** COM166 的通用口上 */
async function message_b166() {
  const t = target_name();
  const p = player_name();
  era.print(`${p}的龟头顶开${t}的子宫口、随着格外深入的触感、${t}的神情突然变得呆愣……`);
}

com_family.register(166, com166);
com_able_family.register(166, async () => {
  const cid = era_flag.target;
  const player = era_flag.player;
  if (sm_filtered()) return deny('「SM系过滤」开着，这类指令被屏蔽了');
  if ((passout_state.get() || 0) > 0) return deny('她正失神着，动不了');
  if (zooko_worn(cid) && era.get('flag:37')) return deny('穿着玩偶装，进不去');
  if (tal(cid, 153)) return deny('她怀着孕，做不了这个'); // AM `:109` 妊婦はNG（本作 tal:153 妊娠 ✓）
  // AM `:114` 的前半：`COND("前Ｔ調教者")` 本作缺 ✗ ⇒ 近似「正在插入」这一半（见记档②）
  // 【2026-10-23 操作者口径】只认**Ｖ 插入**：肛交四姿势 / 尿道系 / 骑乘位肛交 /
  //   开脚屈曲位肛交 一律不算（判据走 `is_v_inserted`，见 `portcflag:插入孔`）。
  if (!is_v_inserted(cid)) return deny('得先插进前面，才顶得到子宫');
  // AM `:117` `COND("３Ｐ") || PREVCOM:2 >= 0`
  if ((era.get('tflag:40') || 0) || (era.get('tflag:41') || 0)) return deny('三个人在场时做不了');
  // AM `:120` 的 SIZE 门 —— 本作无 SIZE 体系 ⇒ 未落（记档①）
  if (tq(cid, 158)) {
    // AM `:124-128`（推倒支）
    if (abl(player, 12) <= 2 || abl(cid, 2) < 3) return deny('技巧不够，顶不到子宫口'); // 技巧（腰靈活本作缺 ⇒ 记档③）
    if ((era.get(`exp:${cid}:4`) || 0) < 20) return deny('经验还太浅，太勉强了'); // EXP:Ｖ性交経験 < 20（B1 新轴 ✓）
    if (!tal(cid, 349) || (era.get(`exp:${cid}:136`) || 0) === 0) return deny('她还没尝过子宫的滋味'); // 子宮性感 & 子宮姦経験
  } else if (abl(player, 12) < 2) {
    return deny('调教者技巧还不够'); // AM `:130` 的 MIN(技巧, 腰靈活) < 2（腰靈活缺 ⇒ 只取技巧，记档③）
  }
  // AM `:133` `COND("子宮口弛緩") || COND("うっかり子宮挿入フラグ")`（后者缺 ⇒ 只留前者，记档④）
  if (tal(cid, 346)) return 1; // 本作 tal:346 子宫口弛缓 ✓
  return deny('她的子宫口还紧着');
});
train_message_b_family.register(166, message_b166);

// ============================================================================
// 【C3 之二，操作者 2026-10-16 拍板】**挿入子宮口玩弄**（AM `67` → 本作 `167`）
// ----------------------------------------------------------------------------
// 与 166（AM 68）同一族，但**可执行条件更宽** ✓：
//   **67 不要求 `子宮口弛緩`** —— 它的可用性以 `RETURN 1` 收尾（`COMABLE_060_089:102`）✓，
//   只要「正在 V 插入」+ 技术/经验门槛就 **可达** ✓（68 则需要宫颈松了/意外插入过 ✓）。
//
// **AM 原文**（`COMF67_挿入子宮口責め.ERB`）：
//   `@COM67`（`:1-17`）：印名 + `TRAIN_MESSAGE_B` + `REFUSE_CHECK` + `SAMEN_CHECK`
//   `@FLAG_COM67`（`:19-35`）：`CALL SETFLAG, "子宮責めフラグ", TARGET`
//     + 委托 V 基础（`FLAG_COM60, 20` / `CALLFORM …{INSERT("Ｖ対応指令")}, 20` ✓ 注意这里是 **20**）
//     + `FLAG_INSERTION "玩弄子宮口"`：開脚屈曲位 **160** / 対面座位 **150** / else **140** ✓
//   `@SOURCE_COM67`（`:37-52`）：同上（`SOURCE_INSERTION "玩弄子宮口"` 160/150/140）
//   `:56-94` 本命令自己的源值：
//     `SOURCE:0:露出 += 400`
//     `SELECTCASE ABL:Ｖ感覚 + TALENT:子宮性感*3`        ← 键与 166 不同：**子宮性感 ×3**，且只有 **4 档**
//         `CASE 0`    → `屈従 += 100` ; `疼痛 += 1000`
//         `CASE 1`    → `屈従 += 200` ; `疼痛 += 500`
//         `CASE 2`    → `屈従 += 500` ; `疼痛 += 200`
//         `CASEELSE`  → `屈従 += MIN(1000 * (ABL:Ｖ感覚 + TALENT:子宮性感*3), 10000)`
//     `IF ABL:Ｖ拡張 > SIZE("阴茎", PLAYER) && PENIS(TARGET) == 0`
//         `SOURCE:0:Ｃ快楽 = CALCF("Ｃ刺激", 2, 30)`（+ `SOURCE_EXABL(…, "腰靈活", PLAYER)`）
//         —— 注释：「根元まで受け入れられる場合には阴蒂を擦られてしまう」✓
//     `SELECTCASE ABL:欲望`（`:82-89`，与 166 **逐字相同**的三档百分比乘 ✓）
//     `IF TEQUIP:推倒` → `屈従 ×0.50`、`疼痛 ×0.50`（`:91-94`）
//   **可用性**（`COMABLE_060_089:79-102`）：
//     `COMABLE_DEF(67)` → 0
//     `SIF COND("前Ｔ調教者") != PLAYER || INSERT("Ｖ挿入") == 0 → 0`
//     `SIF COND("３Ｐ") || PREVCOM:2 >= 0 → 0`
//     `IF TEQUIP:推倒 { SIF 技巧+腰靈活<=2 || Ｖ感覚<3 || Ｖ性交経験<20 || 腰靈活経験<20 → 0 }
//      ELSE { SIF ABL:PLAYER:技巧 + ABL:PLAYER:腰靈活 <= 3 → 0 }`     ← 非推倒支阈值是 **<=3**
//     `SIF SIZE("阴茎", PLAYER) < SIZE("子宮口到達") → 0`
//     `SIF TALENT:Ａ妊娠体質 → 0`
//     `RETURN 1`                       ← **没有 `子宮口弛緩` 要求** ✓
//   **经验增长**（`SETFLAG_EXP:301-302`）：`CASE TNUM("挿入子宮口玩弄")` → `EXP:子宮口経験 += 1`
//     ⚠ **只加这一条** ✓（`子宮姦経験` 是 166 才加的 ✓）
//
// **缺件（同 166 的那几条，另加一条）**：
//   ① `SIZE` 体系缺 ✗ ⇒ SIZE 门与 `Ｃ快楽` 支都**判不了**；② `前Ｔ調教者` 缺 ⇒ 用体位组近似；
//   ③ `腰靈活`/`腰靈活経験` 缺 ⇒ 技术门槛只取 `技巧`；⑤ 长口上依赖本作没有的状态 ⇒ 短口上；
//   ⑥ V 基础委托那一半（同上，记档）；**⑦ `TALENT:Ａ妊娠体質`** —— 本作有「肛内妊娠(343)」等四条
//      妊娠系，但**没有 `Ａ妊娠体質`** ✗ ⇒ 该门未落 ✓。
// ============================================================================

/**
 * AM `COMF67:56-94` 的「本命令段」（`挿入子宮口玩弄` 自己的源值）。
 *
 * 【拍板 2026-10-17】**`com167` 与 `com121` 共用** —— AM 的 `@SOURCE_COM67` =
 *   `SOURCE_COM60`（V 性交基础）＋本段；本作 121（升格到达的「插入子宫口蹂躏」）
 *   已含 V 基础 ⇒ 叠加上本段，即与 167 落在**同一 AM 源**上。
 * @param {number} cid
 * @returns {{shame:number, pain:number, docile:number}} 三段各自的值（调用方决定 `set_` / `add_`）
 */
function womb_play_67_segment(cid) {
  // `:59-71` 四档（键 = Ｖ感覚 + 子宮性感*3）
  const wombSens3 = (tal(cid, 349) ? 1 : 0) * 3;
  const key = abl(cid, 2) + wombSens3;
  let pain = 0;
  let docile = 0;
  if (key === 0) {
    docile += 100;
    pain += 1000;
  } else if (key === 1) {
    docile += 200;
    pain += 500;
  } else if (key === 2) {
    docile += 500;
    pain += 200;
  } else {
    docile += Math.min(1000 * (abl(cid, 2) + wombSens3), 10000);
  }
  // `:74-79` 的 `Ｃ快楽` 支 —— 需要 `ABL:Ｖ拡張 > SIZE("阴茎")`，本作两者都缺 ✗（缺件①）⇒ 未落

  // `:82-89` `ABL:欲望` 三档（与 166 逐字相同）
  const lust = abl(cid, 11);
  const rate = lust <= 5 ? 5 + lust * 10 : lust <= 10 ? 55 + (lust - 5) * 5 : 80 + (lust - 10) * 2;
  docile = times(docile, rate / 100);

  // `:91-94` 推倒折半
  if (tq(cid, 158)) {
    docile = times(docile, 0.5);
    pain = times(pain, 0.5);
  }
  return { shame: 400, pain, docile }; // `:56` `SOURCE:0:露出 += 400`
}

/** COM167：挿入子宮口玩弄（AM `@COM67` + `@SOURCE_COM67` 的本命令段） */
async function com167() {
  const cid = era_flag.target;
  era.print('插入子宫口玩弄');
  await train_message_b();

  // 【修 2026-11-06 · 操作者真机反馈】补**调教者射精槽**蓄积与射精结算（166/167 此前从不调，
  //   射精槽整场停在 0）。同族 20/21/22/23 都是 	rain_message_b() 后紧接这一句。
  //   函数内延迟 require 避开 com-vaginasex ↔ 本文件的加载顺序（同 VAGINA_SHARE_CACHE 取法）。
  await require('#/system/train/com-vaginasex').com_ejac_player_sex();

  // 【0.8.4 真机反馈修复 · 操作者 2026-11-06 拍板】`hover-descriptions.js:144` 对 167 承诺
  //   「耗体力65/气力130」，但 AM 的 `@COM67` 段本身不含扣费（AM 的扣费挂在 `Ｖ挿入`
  //   状态那侧），而本作 167 是**可直选**、且不经过 `com_after_vagina_sex` ⇒ 实际完全免费。
  //   按文档口径补齐，写法与同族 `source26()`（`com-sex.js:1060-1061`）一致：
  //   `add_lose(cid, 部位, 量)` 记进 `deltabase`，由 `source-check` 在结算时从体力/气力里扣。
  add_lose(cid, 0, 65); // 体力 −65
  add_lose(cid, 1, 130); // 气力 −130

  const seg = womb_play_67_segment(cid);
  set_src(cid, 12, src(cid, 12) + seg.shame); // `:56` `露出 += 400`
  set_src(cid, 6, seg.pain); // 疼痛
  set_src(cid, 13, seg.docile); // 屈従

  // 【0.8.4 真机反馈修复 · 同拍板】文档写「高额快V」，但这里此前只写 6/12/13，
  //   快Ｖ(1) 与 潤滑(3) 都是 0 ⇒ 玩家看到的是「研磨不涨快感」。
  //   AM `@SOURCE_COM67` = `@SOURCE_COM60`（V 性交基础）＋本命令段 ⇒ V 基础那半就是
  //   `com121` 用的同一张 v_feel 表（`com-advanced.js:764-773`，按 `ABL:Ｖ感覚` 六档）。
  //   167 是「龟头研磨」而非完整抽送，这里取全表（要更轻就整体乘 0.5）。
  const v_feel = [
    [10, 100],
    [30, 180],
    [400, 250],
    [800, 380],
    [2700, 500],
    [3800, 800],
  ][Math.min(abl(cid, 2), 5)];
  set_src(cid, 1, v_feel[0]); // 快Ｖ
  set_src(cid, 3, v_feel[1]); // 潤滑

  // 【2026-10-22 拍板 A】AM `COMF60:1666`（玩弄子宮口那一档）：
  //   `Ｖ液体追加 += 100 * MIN(PALAM_LV(疼痛), 5)`。
  add_v_liquid(cid);

  // 置位 tflag:19 = 1（标记本回合已由指令结算 V 插入经验，避免 source-check 重复叠加）
  era.set('tflag:19', 1);

  // `SETFLAG_EXP.ERB:275` 外层号段（60-69）的 `EXP:Ｖ性交経験 += 1` —— AM 67
  //   （`挿入子宮口玩弄`）也落在该号段内 ✓【审计修正 2026-10-17】
  add_private_exp(cid); // 私处经验按 ABL:2 分档（+2/3/4/5），与 com_after_vagina_sex 同表
  era.add(`exp:${cid}:4`, 1); // EXP:Ｖ性交経験（AM 号段 60-69）
  era.print('性交经验+1');
  // `SETFLAG_EXP:301-302`：**只加** `子宮口経験` 这一条 ✓
  era.add(`exp:${cid}:134`, 1);
  era.print('子宫口经验+1');
  // 【0.8.4 真机反馈修复 · 同拍板】文档（`hover-descriptions.js:144`）承诺 167「累积子宫口经验
  //   与子宫奸经验（满50解锁子宫口弛缓）」，但 AM 的 `SETFLAG_EXP` 只给 `子宮口経験` ⇒ 照 AM
  //   实现时这里没有 `子宮姦経験`。这造成真实死锁：`get-specialtalent.js:1057` 用
  //   `exp:136 >= 50` 授予【子宫口弛缓】，而 166 的子可执行判定（`:3071`）又要求
  //   `exp:136 !== 0` ⇒ 两条指令互相等对方。按文档补 `子宮姦経験 +1`（与 com166 的
  //   `:3041` 同一记法），167 走满 50 次即可解锁。
  era.add(`exp:${cid}:136`, 1); // EXP:子宮姦経験（偏离 AM，依文档口径；见上注）
  era.print('子宫奸经验+1');
  return 1;
}

/** COM167 的通用口上 */
async function message_b167() {
  const t = target_name();
  const p = player_name();
  era.print(`${p}顶住${t}的子宫口、执拗地反复摩擦着，${t}的腰肢微微颤抖起来……`);
}

com_family.register(167, com167);
com_able_family.register(167, async () => {
  const cid = era_flag.target;
  const player = era_flag.player;
  if (sm_filtered()) return deny('「SM系过滤」开着，这类指令被屏蔽了');
  if ((passout_state.get() || 0) > 0) return deny('她正失神着，动不了');
  if (zooko_worn(cid) && era.get('flag:37')) return deny('穿着玩偶装，进不去');
  if (!is_v_inserted(cid)) return deny('得先插进前面，才磨得到子宫口'); // AM `:83` 前半（记档②；2026-10-23 只认Ｖ插入）
  if ((era.get('tflag:40') || 0) || (era.get('tflag:41') || 0)) return deny('三个人在场时做不了'); // AM `:86`
  if (tq(cid, 158)) {
    // AM `:89-91` 推倒支
    if (abl(player, 12) <= 2 || abl(cid, 2) < 3) return deny('技巧不够，磨不到子宫口');
    if ((era.get(`exp:${cid}:4`) || 0) < 20) return deny('经验还太浅，太勉强了');
  } else if (abl(player, 12) <= 3) {
    // AM `:93` 非推倒支 `技巧 + 腰靈活 <= 3`（腰靈活缺 ⇒ 只取技巧，记档③）
    return deny('调教者技巧还不够');
  }
  // AM `:97` SIZE 门 —— 缺件①；AM `:100` `TALENT:Ａ妊娠体質` —— 本作没有 ✗（缺件⑦）
  return 1; // AM `:102` —— **没有 `子宮口弛緩` 要求** ✓
});
train_message_b_family.register(167, message_b167);

async function train_message_a_sm_extra(id) {
  if ((passout_state.get() || 0) > 1) return;
  const cid = era_flag.target;
  const tname = target_name();
  if (id === 163) {
    await train_message_a_pain();
    return;
  }
  if (id === 164 || id === 165) {
    if ((era.get(`delta:${cid}:2`) || 0) >= 500 || (era.get(`delta:${cid}:5`) || 0) >= 500) {
      era.print(`后穴传来的饱胀刺激令${tname}夹紧臀瓣，喉咙里溢出压抑的喘息……`);
    }
    return;
  }
  if (id === 166 || id === 167) {
    if ((era.get(`delta:${cid}:1`) || 0) >= 500 || (era.get(`delta:${cid}:9`) || 0) >= 500) {
      era.print(`最深处的撞击与摩擦让${tname}的小腹剧烈起伏，眼神一阵失焦……`);
    }
  }
}

for (const id of [163, 164, 165, 166, 167]) {
  train_message_a_family.register(id, () => train_message_a_sm_extra(id));
}

com_family.register(43, com43);
com_family.register(44, com44);
com_family.register(45, com45);
com_family.register(46, com46);
com_family.register(47, com47);
com_family.register(48, com48);
com_family.register(49, com49);

// equip_com43–49 注册（装备持续效果族；48 践踏无持续位——链上无 48）
equip_com_family.register(43, equip_com43);
equip_com_family.register(44, equip_com44);
equip_com_family.register(45, equip_com45);
equip_com_family.register(46, equip_com46);
equip_com_family.register(47, equip_com47);
equip_com_family.register(49, equip_com49);

try {
  const { register_handler: _reg_sm_bus } = require('#/system/event-bus-lite');
  _reg_sm_bus('train:source164', (...args) =>
    (module.exports.source164 || source164)(...args),
  );
  _reg_sm_bus('train:enema_source_core', (...args) =>
    (module.exports.enema_source_core || enema_source_core)(...args),
  );
} catch (_) {
  /* 独立单模块探针未桩 event-bus-lite 时安全跳过 */
}

module.exports = {
  ANAL_LADDER,
  BONDAGE_SUIT_LADDER,
  CLIT_LADDER,
  ELECTRODE_EQUIP_LADDER,
  ELECTRODE_LADDER,
  EQUIP_COM_CHAIN,
  GAG_MASO_LADDER,
  MASO_PAIR_LADDER,
  MASO_WIDE_LADDER,
  PAIN_LADDERS,
  ROPE_MASO_LADDER,
  // ⚠ 2026-10-18 补（操作者拍板 3C）：46 的源计算核心，**只给半份层用**
  //   （`com-bath.js` 的 `enema_half_source`）；`com46` 本体仍走内联副本。
  //   漂移守卫：`_audit/probes/com46-source-drift-probe.cjs`。
  enema_source_core,
  // 【2026-10-19 拍板 B2】164 的源值（肛用振動棒 的插入源）—— 给 `com-caress.js` 的
  //   com2「装着肛用振动棒」支复用（AM `COMF2_アナル愛撫.ERB:33-34` 的
  //   `CALL SOURCE_INSERTION, "肛用振動棒", ARG, 130`）。调用方走**延迟 require**。
  source164,
  equip_com43,
  womb_play_67_segment,
  equip_com44,
  equip_com45,
  equip_com46,
  equip_com47,
  equip_com49,
  event_seitsu_ashikoki,
};
