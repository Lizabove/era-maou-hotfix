/**
 * @file 调教指令 20–29「性交系」族：阴道性交、逆强奸与肛交的指令真身、
 * 可用性检查、TRAIN_MESSAGE_A/B 及 get_adv_com 派生规则。
 *
 * J11（issue #221）。COM20–23 是阴道性交，24/25 是目标侵犯调教者，26–29
 * 是肛交。没有 20–29 号的装备持续效果，故本文件不注册。
 */

const era = require('#/era-electron');
const { emit_stature_flavor } = require('#/system/train/stature-gate');
const passout_state = require('#/system/train/passout-state');
// 【#801】可用性检查的否决理由通道（灰按钮点开显示「不能实行的理由」）
const { deny } = require('#/system/train/able-reason');
const era_flag = require('#/era-utils/era-flag');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const { PALAMLV } = require('#/era-utils/palam-level');
const { EXPLV } = require('#/era-utils/exp-level');
const { com_able_family, com_family } = require('#/system/train/com-family');
const { adv_com_family, get_adv_com } = require('#/system/train/com-adv');
const {
  is_resisting,
  train_message_a_family,
  train_message_b,
  train_message_b_family,
} = require('#/system/train/train-message');
const {
  confirm_lost_virgin,
  com_ejac_player_sex,
  com_after_vagina_sex,
} = require('#/system/train/com-vaginasex');
const {
  com_ejac_player_analsex,
  com_after_anal_sex,
} = require('#/system/train/com-analsex');
const {
  confirm_condom,
  confirm_condom2,
} = require('#/system/train/com-condom');
const { com_order } = require('#/system/train/com-order');
// 【0.5.0 需求 4 补丁 2026-10-25】判定段的静默探测（未达实行值的行动不进菜单）
const exec_gate = require('#/system/train/exec-gate');
// 插入类「液体追加」共用尾巴（2026-10-22 拍板 A）
const {
  add_a_liquid,
  add_v_liquid,
} = require('#/system/train/insertion-liquid');
const {
  com_order_com_ok,
  com_order_com_value,
} = require('#/system/train/com-order-com');
const { chara_callname } = require('#/utils/callname-utils');
// 【D1/A2-ABLE62/72-01，2026-10-16 拍板】136/137 的 `INSERT` 体位门要用体位机
//   （`current_group` = 当前正插在哪个**组**、`group_of(id)` = 某指令属于哪个组）。
//   ⚠ `position-state` **不导出** `G_NORMAL` 这类组常量 ✗ ⇒ 用 `group_of(20)` 反查
//     （20 = 正常位，表里 `20 → G_NORMAL` ✓），避免把内部常量猜错。
const { current_group, group_of, clear_group, record_pull_out } = require('#/system/train/position-state');
// 服装 Phase 1：统一判定 + 就地脱衣（口径见 cloth-query.js 文件头）
const { can_reach, expose } = require('#/system/cloth/cloth-query');
const { monster_name, e_get } = require('#/dungeon/monster-data');
// —— 读取与写入：未声明序号均按项目约定缺省为 0 ——
const get = (name) => era.get(name) || 0;
const set = (name, value) => era.set(name, value);
const add = (name, value) => era.add(name, value);
const tal = (cid, index) => get(`talent:${cid}:${index}`);
const abl = (cid, index) => Math.floor(get(`abl:${cid}:${index}`));
const exp = (cid, index) => get(`exp:${cid}:${index}`);
const palam = (cid, index) => get(`palam:${cid}:${index}`);
const tq = (cid, index) => get(`tequip:${cid}:${index}`);
const src = (cid, index) => get(`source:${cid}:${index}`);
const set_src = (cid, index, value) => set(`source:${cid}:${index}`, value);
const add_src = (cid, index, value) => add(`source:${cid}:${index}`, value);
const add_lose = (cid, index, value) =>
  add(`deltabase:${cid}:${index}`, -value);
const times = (value, multiplier) => Math.floor(value * multiplier);
const divide = (value, divisor) => Math.floor(value / divisor);
const below = (cid, index, level) => palam(cid, index) < PALAMLV[level];
const target_name = () => chara_callname(era_flag.target);
const player_name = () => chara_callname(era_flag.player);

/** 目标与上一回合调教者一致。 */
function same_trainer() {
  return (
    (era_flag.assiplay && get('tflag:50') !== 0) ||
    (!era_flag.assiplay && get('tflag:50') === 0)
  );
}

/** 当前调教者较上一回合发生主/助手切换（两个分支任一）。 */
function switched_trainer() {
  return (
    (era_flag.assiplay && get('tflag:50') === 0) ||
    (!era_flag.assiplay && get('tflag:50') !== 0)
  );
}

/** PALAM 欲情等级：A=1..5。 */
function lust_level(cid) {
  return below(cid, 5, 1)
    ? 1
    : below(cid, 5, 2)
      ? 2
      : below(cid, 5, 3)
        ? 3
        : below(cid, 5, 4)
          ? 4
          : 5;
}

/**
 * COM24/25 的实行值欲情档：低于 PALAMLV:1 是 L=0；与升格规则
 * （低档即 L=1）不同，不能共用 lust_level。
 */
function reverse_lust_level(cid) {
  return below(cid, 5, 1)
    ? 0
    : below(cid, 5, 2)
      ? 1
      : below(cid, 5, 3)
        ? 2
        : below(cid, 5, 4)
          ? 3
          : below(cid, 5, 5)
            ? 4
            : 5;
}

/**
 * JUMPFORM COM{RESULT}：升格目标已全部注册进 com_family（升格表能返回的
 * 每个号都有真身），直调目标号并透传返回值；whenMissing 1 即「目标缺失
 * 时返回 1」（本不该发生，防御语义）。
 * @param {number} id 升格后的 COM 号
 * @returns {Promise<number>}
 */
async function jump_to_advanced(id) {
  // 【0.5.0 需求 4 补丁 2026-10-25】静默探测中不跑没有判定段的升格目标
  //   （会有真结算；见 exec-gate.js 的 jump_allowed）。返回 0 = 本回合不算成功。
  if (!exec_gate.jump_allowed(id)) return 0;
  return com_family.call(id, { whenMissing: 1 });
}

/** 阴道性交共通的 V 感觉初始 V 快感/情爱表。 */
function set_v_source(cid, table) {
  const [v, love] = table[Math.min(abl(cid, 2), table.length - 1)];
  set_src(cid, 1, v);
  set_src(cid, 3, love);
}

/** 私处经验分档：V 快乐倍率、疼痛及首次助手异常经验。 */
function vagina_experience_source(cid, rates, pains, add_abnormal) {
  const value = exp(cid, 0);
  const index =
    value < EXPLV[1]
      ? 0
      : value < EXPLV[2]
        ? 1
        : value < EXPLV[3]
          ? 2
          : value < EXPLV[4]
            ? 3
            : value < EXPLV[5]
              ? 4
              : 5;
  set_src(cid, 1, times(src(cid, 1), rates[index]));
  set_src(cid, 6, pains[index]);
  if (
    index === 0 &&
    add_abnormal &&
    era_flag.assiplay &&
    !tal(era_flag.player, 122)
  ) {
    chara(cid).dungeon.异常经验 += 1;
    era.print('异常经验+1');
  }
}

/** 润滑对阴道性交 V 快感/疼痛的顺序乘算。 */
function vagina_lube_source(cid, rows) {
  const index = below(cid, 3, 1)
    ? 0
    : below(cid, 3, 2)
      ? 1
      : below(cid, 3, 3)
        ? 2
        : below(cid, 3, 4)
          ? 3
          : 4;
  const [v_rate, pain_add, pain_rate] = rows[index];
  set_src(cid, 1, times(src(cid, 1), v_rate));
  if (pain_add) {
    add_src(cid, 6, pain_add);
  }
  set_src(cid, 6, times(src(cid, 6), pain_rate));
}

/** 体型对疼痛的依序乘算；COM21 不含未熟倍率，其他阴道体位含。 */
function vagina_body_pain(cid, immature = true, sturdy_rate = 0.8) {
  if (tal(cid, 99)) set_src(cid, 6, times(src(cid, 6), sturdy_rate));
  if (tal(cid, 100)) set_src(cid, 6, times(src(cid, 6), 2));
  if (immature && tal(cid, 135)) set_src(cid, 6, times(src(cid, 6), 4));
}

/** 阴道性交的贞操/反感段（所有 20–23 同构）。 */
function vagina_chastity_source(cid) {
  if (tal(cid, 30)) {
    set_src(cid, 3, times(src(cid, 3), 0.6));
    set_src(cid, 15, exp(cid, 0) === 0 ? 10000 : 1000);
  } else if (tal(cid, 31) && exp(cid, 0) === 0) {
    set_src(cid, 3, times(src(cid, 3), 0.6));
    set_src(cid, 15, 300);
  } else if (exp(cid, 0) === 0) {
    set_src(cid, 15, 3000);
  }
}

/** 表驱动的 SOURCE 多格乘法，严格依传入顺序截断。 */
function multiply_source(cid, entries) {
  for (const [index, multiplier] of entries) {
    set_src(cid, index, times(src(cid, index), multiplier));
  }
}

/** 阴道性交末尾的调教者阴核快感加算。 */
function player_clit_source(cid) {
  // 单参 MIN 等于其参数本身，此处即两人技巧之和。
  const local = 100 + 10 * (abl(cid, 12) + abl(era_flag.player, 12));
  add_src(era_flag.player, 0, divide(150 * local, 100));
}

/** 调教者技巧对情爱/液体/阴核快感的表（22/23/28/29 共用）。 */
function player_skill_source(cid, source10_assign) {
  const row = [
    [100, 0, 0],
    [150, 50, 0],
    [200, 100, 0],
    [300, 150, 50],
    [500, 250, 100],
    [800, 400, 300],
  ][Math.min(abl(era_flag.player, 12), 5)];
  add_src(cid, 3, row[0]);
  if (source10_assign && abl(era_flag.player, 12) === 0) {
    set_src(cid, 10, row[1]);
  } else {
    add_src(cid, 10, row[1]);
  }
  add_src(cid, 0, row[2]);
  return row[2];
}

// —— COM20–23：阴道性交源计算 ——

const V20_TABLE = [
  [40, 150],
  [150, 250],
  [400, 350],
  [1000, 500],
  [1700, 700],
  [2200, 1000],
];
const V21_TABLE = [
  [40, 50],
  [150, 150],
  [400, 250],
  [1000, 350],
  [1700, 600],
  [2200, 850],
];
const V22_TABLE = [
  [40, 150],
  [150, 250],
  [300, 350],
  [700, 500],
  [1100, 700],
  [1500, 1000],
];
const V23_TABLE = [
  [50, 50],
  [150, 100],
  [300, 200],
  [600, 300],
  [1000, 500],
  [1500, 700],
];

const V_LUST_20 = [
  [0.6, 0.3],
  [0.8, 0.6],
  [1, 1],
  [1.2, 1.5],
  [1.5, 1.8],
];
const V_LUST_22 = [
  [0.8, 0.8],
  [1, 1.2],
  [1.2, 1.8],
  [1.4, 2.4],
  [1.6, 3],
];
const V_LUST_23 = [
  [0.8, 0.8, 0.6],
  [1, 1, 1],
  [1.2, 1.1, 1.5],
  [1.4, 1.2, 2],
  [1.6, 1.3, 2.6],
];
const V_OBEY_20 = [
  [0.5, 0.6, 2],
  [0.8, 0.8, 1.5],
  [1, 1, 1],
  [1.3, 1.2, 0.8],
  [1.6, 1.4, 0.6],
  [2, 1.6, 0.3],
];
const V_OBEY_22 = [
  [0.8, 0.9, 2],
  [1.1, 1.2, 1.6],
  [1.5, 1.6, 1.2],
  [1.8, 1.9, 1],
  [2.4, 2.6, 1],
  [3, 3.6, 1],
];
const V_OBEY_23 = [
  [1.5, 1, 2],
  [1.5, 1.3, 1.8],
  [1.5, 1.5, 1.6],
  [1.8, 1.9, 1.4],
  [2.1, 2.2, 1.2],
  [2.5, 2.6, 1],
];

function vagina_lust_source(cid, table, clit = false) {
  const index = below(cid, 5, 1)
    ? 0
    : below(cid, 5, 2)
      ? 1
      : below(cid, 5, 3)
        ? 2
        : below(cid, 5, 4)
          ? 3
          : 4;
  const row = table[index];
  set_src(cid, 1, times(src(cid, 1), row[0]));
  if (clit) set_src(cid, 0, times(src(cid, 0), row[1]));
  set_src(cid, 3, times(src(cid, 3), row[clit ? 2 : 1]));
}

function vagina_obey_source(cid, table) {
  const [v, love, aversion] = table[Math.min(abl(cid, 10), table.length - 1)];
  multiply_source(cid, [
    [1, v],
    [3, love],
    [15, aversion],
  ]);
}

function vagina_common_source(cid, spec) {
  set_v_source(cid, spec.table);
  vagina_experience_source(cid, spec.exp_rates, spec.pains, spec.add_abnormal);
  vagina_lube_source(cid, spec.lube);
  if (era_flag.assiplay && tal(era_flag.assi, 121)) {
    set_src(cid, 1, times(src(cid, 1), 2.5));
  }
  vagina_body_pain(cid, spec.immature, spec.sturdy_rate);
  vagina_chastity_source(cid);
  vagina_lust_source(cid, spec.lust, spec.clit);
  vagina_obey_source(cid, spec.obey);
}

function service_spirit_source(cid) {
  const [a, b, dependence, lust_rate] = [
    [50, 10, 100, 4],
    [150, 50, 300, 2.5],
    [300, 100, 700, 1.5],
    [400, 200, 1200, 1],
    [500, 300, 1800, 0.5],
    [800, 500, 2500, 0.1],
  ][Math.min(abl(cid, 16), 5)];
  set_src(cid, 4, a);
  set_src(cid, 5, b);
  set_src(cid, 16, dependence);
  set_src(cid, 8, times(src(cid, 8), lust_rate));
}

function breast_clit_source(cid) {
  const [breast, love] = [
    [50, 50],
    [200, 200],
    [500, 400],
    [800, 600],
    [1300, 1000],
    [1800, 1400],
  ][Math.min(abl(cid, 1), 5)];
  set_src(cid, 17, breast);
  add_src(cid, 3, love);
  set_src(cid, 0, [40, 160, 500, 900, 1400, 2100][Math.min(abl(cid, 0), 5)]);
}

function source20() {
  const cid = era_flag.target;
  add_lose(cid, 0, 50);
  add_lose(cid, 1, 100);
  set_src(cid, 12, 400);
  // 【2026-10-19 补件·工单 AM60→20】AM `COMF60_インサート総合.ERB:978`（`CASE "Ｖ挿入"`）：
  //   `不潔 = COM_ORDER_STAIN("Ｐ","Ｖ")*100 + 100` —— 本作**无 COM_ORDER_STAIN 轴**
  //   ⇒ 只取**定额 +100**（与 `source137:1477` 同口径：该轴只取定额部分）。
  add_src(cid, 8, 100);
  vagina_common_source(cid, {
    table: V20_TABLE,
    exp_rates: [0.2, 0.6, 1, 1.2, 1.3, 1.8],
    pains: [5500, 300, 50, 10, 0, 0],
    lube: [
      [0.1, 1000, 3],
      [0.4, 300, 1],
      [1, 0, 0.5],
      [1.4, 0, 0.2],
      [1.8, 0, 0.1],
    ],
    immature: true,
    lust: V_LUST_20,
    obey: V_OBEY_20,
    add_abnormal: false,
  });
  player_clit_source(cid);
}

function source21() {
  const cid = era_flag.target;
  add_lose(cid, 0, 50);
  add_lose(cid, 1, 100);
  set_src(cid, 12, 800);
  // 【2026-10-19 补件·工单 AM61→21】同 20：AM `:978` 的 `不潔` 定额 **+100**（无该轴）。
  add_src(cid, 8, 100);
  vagina_common_source(cid, {
    table: V21_TABLE,
    exp_rates: [0.2, 0.6, 1, 1.2, 1.3, 1.8],
    pains: [5000, 220, 30, 5, 0, 0],
    lube: [
      [0.1, 900, 3],
      [0.4, 250, 1],
      [1, 0, 0.5],
      [1.4, 0, 0.2],
      [1.8, 0, 0.1],
    ],
    immature: false,
    sturdy_rate: 1.8,
    lust: V_LUST_20,
    obey: V_OBEY_20,
    add_abnormal: true,
  });
  player_clit_source(cid);
}

function source22() {
  const cid = era_flag.target;
  add_lose(cid, 0, 10);
  add_lose(cid, 1, 80);
  set_src(cid, 7, 100);
  set_src(cid, 12, 100);
  // 【2026-10-19 补件·工单 AM63→22】同 20/21：AM `:978` 的 `不潔` 定额 **+100**（无该轴）。
  add_src(cid, 8, 100);
  set_v_source(cid, V22_TABLE);
  vagina_experience_source(
    cid,
    [0.2, 0.6, 1, 1.1, 1.2, 1.3],
    [3500, 250, 50, 10, 0, 0],
    true,
  );
  service_spirit_source(cid);
  vagina_lube_source(cid, [
    [0.5, 1000, 2.5],
    [0.8, 300, 1],
    [1, 0, 0.5],
    [1.2, 0, 0.2],
    [1.5, 0, 0.1],
  ]);
  if (era_flag.assiplay && tal(era_flag.assi, 121))
    set_src(cid, 1, times(src(cid, 1), 2.5));
  vagina_body_pain(cid, true);
  vagina_chastity_source(cid);
  vagina_lust_source(cid, V_LUST_22);
  vagina_obey_source(cid, V_OBEY_22);
  const extra = player_skill_source(cid, false);
  // EXPLV 槽零 >= 3：读数组槽零（0），恒不成立，保留。
  if (EXPLV[0] >= 3) add_src(cid, 1, extra);
  if (tal(cid, 85))
    multiply_source(cid, [
      [3, 3],
      [7, 2],
      [16, 2],
    ]);
  player_clit_source(cid);
}

function source23() {
  const cid = era_flag.target;
  add_lose(cid, 0, 20);
  add_lose(cid, 1, 150);
  set_src(cid, 12, 200);
  set_v_source(cid, V23_TABLE);
  vagina_experience_source(
    cid,
    [0.2, 0.6, 1, 1.2, 1.4, 1.6],
    [3000, 240, 30, 5, 0, 0],
    true,
  );
  breast_clit_source(cid);
  vagina_lube_source(cid, [
    [0.4, 600, 2.6],
    [0.7, 180, 1],
    [1, 0, 0.5],
    [1.2, 0, 0.2],
    [1.6, 0, 0.1],
  ]);
  if (era_flag.assiplay && tal(era_flag.assi, 121))
    set_src(cid, 1, times(src(cid, 1), 2.5));
  vagina_body_pain(cid, true);
  vagina_chastity_source(cid);
  vagina_lust_source(cid, V_LUST_23, true);
  vagina_obey_source(cid, V_OBEY_23);
  const extra = player_skill_source(cid, true);
  // EXPLV 槽十 >= 3：未定义 EXPLV 槽按 0，恒不成立。
  if ((EXPLV[10] || 0) >= 3) add_src(cid, 1, extra);
  if (tal(cid, 85)) set_src(cid, 3, times(src(cid, 3), 2));
  player_clit_source(cid);
}

// —— COM24/25：逆侵犯的实行值、源与事后处理 ——

/**
 * check_reverse_sex：COM24 / COM25（逆强奸・逆肛门强奸）的实行值判定与明细行。
 *
 * 基座 = `com_order`（共通项：顺从/抖M/刻印/恭顺/恐怖/素质/相性/摄影中…），
 * 再叠本指令特有的欲望・侍奉精神・快乐刻印・欲情・抖S 等，阈值 **40**。
 * 返回 1 = 达线可执行、0 = 不够（调用方 `com24/com25` 据此提前收场）。
 *
 * ⚠ **2026-10-22 修（操作者实机反馈）**：早先这里把 `com_order` 返回的
 * `parts` 整段丢掉，又用 `era.print` 逐项各打一行，画面于是变成
 *
 *   逆强奸 / + / 欲望Lv2(4) / + / 侍奉精神Lv1(4) / = 18 < 实行值40
 *
 * ——共通项（本例里 10 点）明明算进了 A，却没有打出来，玩家看到的明细相加
 * （4+4=8）对不上 `= 18`，而且一项一行、与其它指令的单行判定完全不是一个
 * 样子。现在改成与 `com-caress.js` 的 `push_judge_tail` / `com-service.js`
 * 的 `judge_tail` 同形：所有项拼进同一个 `parts`，收尾三段也进 `parts`，
 * 最后一次 `era.print(parts.join(''))` 单行输出。
 *
 * @param {boolean} player_virgin_penalty 调教者是处女时 -15（COM24 专用）
 * @returns {Promise<number>} 1 = 实行值 ≥ 40
 */
function check_reverse_sex(player_virgin_penalty) {
  const cid = era_flag.target;
  const player = era_flag.player;
  // com_order 的 A/S 接回累计；**parts 必须接**（明细行的前半段，见函数头）
  return com_order(0, 0).then(async ({ a, s, parts }) => {
    const plus_level = (label, level, value) => {
      if (s) parts.push(' + ');
      parts.push(`${label}LV${level}(${value})`);
      s = 1;
    };
    const plus_flat = (label, value) => {
      if (s) parts.push(' + ');
      parts.push(`${label}(${value})`);
      s = 1;
    };
    const minus = (label, value) => {
      parts.push(` - ${label}(${value})`);
      s = 1;
    };
    if (abl(cid, 11)) {
      const level = abl(cid, 11);
      const value = level * 2;
      a += value;
      plus_level('欲望', level, value);
    }
    if (abl(cid, 16)) {
      const level = abl(cid, 16);
      const value = level * 4;
      a += value;
      plus_level('侍奉精神', level, value);
    }
    if (get(`mark:${cid}:1`)) {
      const level = get(`mark:${cid}:1`);
      const value = level * 2;
      a += value;
      plus_level('快乐刻印', level, value);
    }
    const lust = reverse_lust_level(cid);
    if (lust) {
      const value = lust * 2;
      a += value;
      plus_level('欲情', lust, value);
    }
    if (abl(cid, 20)) {
      const level = abl(cid, 20);
      const value = level * 2;
      a += value;
      plus_level('抖S气质', level, value);
    }
    if (tal(cid, 35)) {
      a -= 1;
      minus('害羞', 1);
    }
    if (tal(cid, 63)) {
      a += 6;
      plus_flat(get('talentname:63') || '献身的', 6);
    }
    if (tal(cid, 70)) {
      a += 2;
      plus_flat('接受快感', 2);
    }
    if (tal(cid, 71)) {
      a -= 2;
      minus('否定快感', 2);
    }
    if (tal(cid, 79) && !tal(player, 122)) {
      a -= 5;
      minus('男人婆', 5);
    }
    if (tal(cid, 85) && !era_flag.assiplay) {
      a += 5;
      plus_flat('爱慕', 5);
    }
    if (player_virgin_penalty && tal(player, 0)) {
      a -= 15;
      minus('对方是处女', 15);
    }
    // 收尾判定（与 com-service.js 的 judge_tail 同形：三段拼进同一行）
    parts.push(` = ${a}`);
    parts.push(a < 40 ? ' < ' : a === 40 ? ' = ' : ' > ');
    parts.push('实行值40');
    // 【0.5.0 需求 4 补丁 2026-10-25】静默探测：24 逆强奸 / 25 逆肛门强奸
    //   未达线时不进菜单（见 exec-gate.js）
    if (exec_gate.is_probing()) exec_gate.verdict(a, 40, parts);
    era.print(parts.join(''));
    await era.waitAnyKey();
    return a >= 40 ? 1 : 0;
  });
}

async function confirm_reverse_virgin() {
  const player = era_flag.player;
  if (!tal(player, 0)) return await confirm_condom2();
  era.print(`${player_name()}的处女，要让${target_name()}夺走吗？`);
  era.printButton('- 好的', 0);
  era.printButton('- 不好', 1);
  // 非 0/1 的键入值在 ere 的按钮白名单处被拒收，不会到达这里。
  // CLEARLINE 1 只清该输入回显；有效输入不走这条分支。
  if ((await era.input()) === 1) return 0;
  return await confirm_condom2();
}

function reverse_source(cid) {
  add_lose(cid, 0, 50);
  add_lose(cid, 1, 200);
  set_src(cid, 12, 220);
  set_src(cid, 14, 50);
  // 阴核感觉初始赋值后被侍奉精神段覆写，仍逐段保留。
  set_src(cid, 0, [50, 200, 800, 1600, 2400, 3200][Math.min(abl(cid, 0), 5)]);
  const [clit, a, b] = [
    [800, 1600, 200],
    [1400, 1900, 400],
    [2000, 2300, 750],
    [2500, 2700, 1150],
    [2900, 3100, 1750],
    [3200, 3500, 2500],
  ][Math.min(abl(cid, 16), 5)];
  set_src(cid, 0, clit);
  set_src(cid, 4, a);
  set_src(cid, 5, b);
  const srv_lv = Math.min(abl(cid, 16), 5);
  set_src(cid, 3, [400, 600, 900, 1300, 1800, 2400][srv_lv]);
  set_src(cid, 13, 1500);
  const skill = abl(cid, 12);
  const factor = [0.8, 1.0, 1.2, 1.5, 2, 2.5, 3, 3.5, 4][Math.min(skill, 8)];
  set_src(cid, 4, times(src(cid, 4), factor));
  set_src(cid, 5, times(src(cid, 5), factor));
  if (!tal(cid, 122) && !tal(era_flag.player, 122)) {
    const rate = [1.0, 1.1, 1.2, 1.3, 1.4, 1.5][Math.min(abl(cid, 22), 5)];
    multiply_source(cid, [
      [4, rate],
      [5, rate],
    ]);
  }
  if (tal(cid, 122) && tal(era_flag.player, 122)) {
    const rate = [1.0, 1.1, 1.2, 1.3, 1.4, 1.5][Math.min(abl(cid, 23), 5)];
    multiply_source(cid, [
      [4, rate],
      [5, rate],
    ]);
  }
}

function reverse_same_sex_exp(cid, player) {
  if (!tal(cid, 122) && !tal(player, 122)) {
    era.print(`${target_name()}与${player_name()}的百合经验+3`);
    add(`exp:${cid}:40`, 3);
    add(`exp:${player}:40`, 3);
  } else if (tal(cid, 122) && tal(player, 122)) {
    era.print(`${target_name()}与${player_name()}的断背经验+3`);
    add(`exp:${cid}:41`, 3);
    add(`exp:${player}:41`, 3);
  }
}

function event_seitsu(cid, site) {
  const player = era_flag.player;
  // 判断条件：无男性器（121/122 皆 0）或未熟（135 == 0）即返回。
  if ((!tal(cid, 121) && !tal(cid, 122)) || !tal(cid, 135)) return;
  if (abl(cid, 0) <= 4 || tq(cid, 90) || tq(cid, 89)) return;
  if (get(`relation:${cid}:${player}`) < 150) return;
  era.print(
    `${player_name()}的${site}被侵犯着，${target_name()}开始精通这个了……`,
  );
  chara(cid).train.未熟 = 0;
}

function virgin_partner_code(relative, player_male) {
  if (relative === 1 && player_male) return 300;
  if (relative === 1 && !player_male) return 301;
  if (relative === 3 && player_male) return 304;
  if (relative === 3 && !player_male) return 305;
  if (relative === 4 && player_male) return 306;
  if (relative === 4 && !player_male) return 307;
  if (relative === 5 && !player_male) return 308;
  if (relative === 6 && player_male) return 309;
  return undefined;
}

function reverse_love_exp(cid) {
  const gain = tal(cid, 122) ? 2 : 1;
  if (get(`cflag:${cid}:2`) >= 1000 && !era_flag.assiplay) {
    era.print(`爱情经验+${gain}`);
    add(`exp:${cid}:23`, gain);
  }
}

async function reverse_post24() {
  const cid = era_flag.target;
  const player = era_flag.player;
  reverse_same_sex_exp(cid, player);
  chara(player).dungeon.私处经验 += 1;
  event_seitsu(cid, '私处');
  reverse_love_exp(cid);
  if (tal(player, 0)) {
    await era.printAndWait('【处女丧失】');
    chara(player).chara.处女 = 0;
    if (chara(player).train.初体验对象 <= 0) {
      // COM24 的玩家记录段只记录 TARGET + 1 与名字；近亲编码是其后目标
      // 童贞丧失分支专属，不能套用到玩家处女记录。
      chara(player).train.初体验对象 = cid + 1;
      chara(player).train.初体验对象名 = target_name();
    }
  }
  if (tal(cid, 1)) {
    chara(cid).train.童贞 = 0;
    era.print('【童贞丧失】');
    if (chara(cid).train.初体验对象 <= 0) {
      chara(cid).train.初体验对象 = player + 1;
      chara(cid).train.初体验对象名 = player_name();
      const code = virgin_partner_code(get('tflag:14'), tal(player, 122));
      if (code !== undefined) chara(cid).train.初体验对象 = code;
    }
  }
  if (tal(cid, 119) || tal(cid, 121) || tal(cid, 122)) {
    set(`stain:${cid}:2`, get(`stain:${cid}:2`) | get(`stain:${player}:3`));
    set(`stain:${player}:3`, get(`stain:${player}:3`) | get(`stain:${cid}:2`));
  }
  chara(cid).dungeon.性交经验 += 1;
  era.print('性交经验+1');
  if (!era_flag.assiplay) era.add('tflag:30', 2);
  game.train.快乐经验 = 1;
  game.train.屈服刻印结算 = 2;
}

function reverse_post25() {
  const cid = era_flag.target;
  const player = era_flag.player;
  reverse_same_sex_exp(cid, player);
  chara(player).dungeon.肛门经验 += 1;
  era.print('肛门经验+1（调教者）');
  event_seitsu(cid, '直肠');
  reverse_love_exp(cid);
  if (tal(cid, 119) || tal(cid, 121) || tal(cid, 122)) {
    set(`stain:${cid}:2`, get(`stain:${cid}:2`) | get(`stain:${player}:4`));
    set(`stain:${player}:4`, get(`stain:${player}:4`) | get(`stain:${cid}:2`));
  }
  chara(cid).dungeon.性交经验 += 1;
  era.print('性交经验+1');
  era.add(`exp:${cid}:6`, 1);
  era.print('A性交经验+1');
  if (!era_flag.assiplay) era.add('tflag:30', 2);
  game.train.快乐经验 = 1;
  game.train.屈服刻印结算 = 2;
}

// —— COM26–29：肛交源计算 ——

const ANAL26_TABLE = [
  [90, 10, 100],
  [220, 30, 500],
  [520, 150, 1200],
  [1080, 300, 2400],
  [1780, 500, 3600],
  [2350, 900, 5000],
];
const ANAL27_TABLE = [
  [100, 10, 100],
  [240, 30, 700],
  [580, 100, 1500],
  [1180, 200, 3000],
  [1880, 450, 5000],
  [2450, 750, 8000],
];
const ANAL_SEAT_TABLE = [
  [80, 10, 80],
  [190, 130, 300],
  [420, 500, 700],
  [850, 1000, 1500],
  [1400, 1500, 2600],
  [1950, 2000, 4000],
];
const ANAL_EXP_26 = [
  [0.4, 20000, 50, 100],
  [0.7, 12000, 40, 80],
  [0.9, 5000, 30, 60],
  [1.1, 1800, 20, 40],
  [1.4, 1000, 10, 20],
  [1.6, 600, 0, 0],
];
const ANAL_EXP_SEAT = [
  [0.4, 18000, 40, 60],
  [0.7, 10000, 30, 50],
  [0.9, 4500, 20, 40],
  [1.1, 1500, 10, 30],
  [1.4, 700, 0, 20],
  [1.6, 300, 0, 0],
];
const ANAL_LUBE = [
  [0.4, 10000],
  [0.8, 3600],
  [1, 1200],
  [1.4, 200],
  [1.8, 100],
];
const ANAL_LUST = [
  [0.6, 0.6],
  [0.8, 0.8],
  [1, 1],
  [1.2, 1.2],
  [1.4, 1.4],
];
const ANAL_OBEY = [
  [0.6, 2],
  [0.8, 1.5],
  [1, 1],
  [1.2, 0.8],
  [1.4, 0.6],
  [1.6, 0.3],
];
const ANAL_SEAT_LUST = [
  [0.8, 0.8, 0.6],
  [1, 1, 1],
  [1.2, 1.1, 1.5],
  [1.4, 1.2, 2],
  [1.6, 1.3, 2.6],
];
const ANAL_SEAT_OBEY = [
  [1.5, 1, 2],
  [1.5, 1.3, 1.8],
  [1.5, 1.5, 1.6],
  [1.8, 1.9, 1.4],
  [2.1, 2.2, 1.2],
  [2.5, 2.6, 1],
];

function anal_experience_index(cid) {
  const value = exp(cid, 1);
  return value < EXPLV[1]
    ? 0
    : value < EXPLV[2]
      ? 1
      : value < EXPLV[3]
        ? 2
        : value < EXPLV[4]
          ? 3
          : value < EXPLV[5]
            ? 4
            : 5;
}

function set_anal_source(cid, table, accumulate = false) {
  const [anal, love, desire] = table[Math.min(abl(cid, 3), table.length - 1)];
  if (accumulate) {
    add_src(cid, 2, anal);
    add_src(cid, 3, love);
    add_src(cid, 13, desire);
  } else {
    set_src(cid, 2, anal);
    set_src(cid, 3, love);
    set_src(cid, 13, desire);
  }
}

function anal_experience_source(cid, table, add_loss) {
  const [rate, pain, lose0, lose1] = table[anal_experience_index(cid)];
  set_src(cid, 2, times(src(cid, 2), rate));
  set_src(cid, 6, pain);
  if (add_loss) {
    add_lose(cid, 0, lose0);
    add_lose(cid, 1, lose1);
  }
}

function anal_wet_below(cid, lv) {
  return Math.max(palam(cid, 3), palam(cid, 21)) < PALAMLV[lv];
}

function anal_lube_source(cid) {
  const index = anal_wet_below(cid, 1)
    ? 0
    : anal_wet_below(cid, 2)
      ? 1
      : anal_wet_below(cid, 3)
        ? 2
        : anal_wet_below(cid, 4)
          ? 3
          : 4;
  const [rate, pain] = ANAL_LUBE[index];
  set_src(cid, 2, times(src(cid, 2), rate));
  add_src(cid, 6, pain);
}

function anal_body_pain(cid) {
  if (tal(cid, 99)) set_src(cid, 6, times(src(cid, 6), 0.8));
  if (tal(cid, 100)) set_src(cid, 6, times(src(cid, 6), 2));
  if (tal(cid, 135)) set_src(cid, 6, times(src(cid, 6), 2));
}

function anal_sense_source(cid) {
  if (tal(cid, 105))
    multiply_source(cid, [
      [6, 1.5],
      [13, 1.5],
      [14, 1.5],
    ]);
  else if (tal(cid, 106))
    multiply_source(cid, [
      [6, 0.6],
      [13, 0.6],
      [14, 0.6],
    ]);
}

function anal_chastity_source(cid) {
  if (!tal(cid, 30)) return;
  multiply_source(cid, [
    [3, 1.2],
    [16, 1.1],
  ]);
  set_src(cid, 15, exp(cid, 1) === 0 ? 500 : 0);
}

function anal_lust_source(cid, table = ANAL_LUST, clit = false) {
  const index = below(cid, 5, 1)
    ? 0
    : below(cid, 5, 2)
      ? 1
      : below(cid, 5, 3)
        ? 2
        : below(cid, 5, 4)
          ? 3
          : 4;
  const row = table[index];
  set_src(cid, 2, times(src(cid, 2), row[0]));
  if (clit) {
    set_src(cid, 0, times(src(cid, 0), row[1]));
    set_src(cid, 3, times(src(cid, 3), row[2]));
  } else {
    set_src(cid, 13, times(src(cid, 13), row[1]));
  }
}

function anal_obey_source(cid, table = ANAL_OBEY, anal = false) {
  const row = table[Math.min(abl(cid, 10), table.length - 1)];
  if (anal) {
    set_src(cid, 2, times(src(cid, 2), row[0]));
    set_src(cid, 3, times(src(cid, 3), row[1]));
    set_src(cid, 15, times(src(cid, 15), row[2]));
  } else {
    set_src(cid, 3, times(src(cid, 3), row[0]));
    set_src(cid, 15, times(src(cid, 15), row[1]));
  }
}

/**
 * 「当前 V 体位」的基础源值，**按 `pct`% 叠一份**（AM `COMF68_子宮挿入.ERB:34-38`：
 * `CALL SOURCE_COM60, 10`；有体位时 `CALLFORM SOURCE_COM{INSERT("Ｖ対応指令")}, 10`）。
 *
 * == 2026-10-19 拍板 B4=B 的实现：算 → 取差值 → 回滚 ==
 *   ① 记下 21 个源槽、`deltabase:0/1`、`异常经验`；
 *   ② 按**当前体位组**跑一遍对应体位指令的源值（20/21/22/23；认不出就按 20 正常位
 *      —— 对应 AM 的 `TEQUIP:体位 == 0` 支）；
 *   ③ 逐槽写成 `before + floor(差值 × pct%)`；
 *   ④ **回滚**体力 / 气力 / `异常经验` —— AM 这一笔只"叠源值"，不另扣体力。
 *
 * ⚠ `vagina_experience_source` 会写 `异常经验`（本族**唯一**的非源值副作用，
 *   逐函数核过：其余 7 个只写 `source:`）⇒ 必须回滚。
 * ⚠ 本函数**只在本命令的源值段之前调用**（AM 的顺序），且不进 `source-check` 的落账链。
 *
 * @param {number} cid 目标
 * @param {number} pct 份额百分比（AM 传 10）
 */
function vagina_base_share(cid, pct) {
  const before = [];
  for (let i = 0; i <= 20; i += 1) before.push(src(cid, i));
  const hp0 = get(`deltabase:${cid}:0`);
  const hp1 = get(`deltabase:${cid}:1`);
  const abn = chara(cid).dungeon.异常经验;

  // AM `INSERT("Ｖ対応指令")` 的等价物：按当前体位组挑本作对应的体位源值函数
  const g = current_group(cid);
  const pos = [20, 21, 22, 23].find((id) => g && group_of(id) === g) || 20;
  const fn = { 20: source20, 21: source21, 22: source22, 23: source23 }[pos];
  if (fn) fn();

  for (let i = 0; i <= 20; i += 1) {
    const delta = src(cid, i) - before[i];
    set_src(cid, i, before[i] + (delta ? times(delta, pct / 100) : 0));
  }
  set(`deltabase:${cid}:0`, hp0); // 回滚体力
  set(`deltabase:${cid}:1`, hp1); // 回滚气力
  chara(cid).dungeon.异常经验 = abn; // 回滚「异常经验」（见头注 ⚠）
}

/**
 * 肛交的「合意」判定（AM `COND("合意：肛門性交")` 的本作等价物）。
 *
 * AM `COMF60_インサート総合.ERB:1041-1048` 把 Ａ挿入 分两支：合意＝不潔+100 / 屈従2000 /
 * 逸脱3000；非合意＝不潔+800 / 屈従3000 / 逸脱6000。本作原先**无判据、恒取非合意支**
 * （每回合多 4000 屈従）。AM 的 COND 定义在 AM 树里没有独立标签可抄，按同一族
 * 「合意」系列（`COND("合意：接吻")` 等）的语义取本作可读的状态：
 *   顺从 ≥4 / 爱慕(85) / 淫乱(76) / Ａ性向(235) / 屈服刻印 ≥2 —— 任一成立即算合意。
 *
 * @param {number} cid 目标
 * @returns {boolean}
 */
function anal_agree(cid) {
  return (
    (era.get(`abl:${cid}:10`) || 0) >= 4 ||
    !!era.get(`talent:${cid}:85`) || // 爱慕
    !!era.get(`talent:${cid}:76`) || // 淫乱
    !!era.get(`talent:${cid}:235`) || // Ａ性向
    (era.get(`mark:${cid}:2`) || 0) >= 2 // 屈服刻印 2+
  );
}

/** Ａ挿入的合意/非合意两支（AM `COMF60:1041-1048` 逐值） */
function a_insert_disposition(cid) {
  if (anal_agree(cid)) {
    add_src(cid, 8, 100); // 不潔（合意支定额 100）
    set_src(cid, 13, 2000 + 3000); // 屈従 2000 + 逸脱 3000
  } else {
    add_src(cid, 8, 800); // 不潔（非合意支定额 800）
    set_src(cid, 13, 3000 + 6000); // 屈従 3000 + 逸脱 6000
  }
}

function source26() {
  const cid = era_flag.target;
  add_lose(cid, 0, 80);
  add_lose(cid, 1, 120);
  set_src(cid, 12, 400);
  set_anal_source(cid, ANAL26_TABLE);
  // 【2026-10-19 补件·工单 AM70→26】AM `COMF60_インサート総合.ERB:1046-1048`
  //   （`CASE "Ａ挿入"` 的**非合意支**）：`不潔 = COM_ORDER_STAIN("Ｐ","Ａ")*100 + 800`
  //   ／ `屈従 = 3000` ／ `逸脱 = 6000`。
  //   ⇒ 本作无 COM_ORDER_STAIN 轴 ⇒ 不潔只取**定额 800**；逸脱按本文件既有口径
  //     **并入 slot13**（同 `source137:1476-1477`）；取非合意支的依据同 137
  //     （AM 的 `COND("合意：肛門性交")` 在本作无对应判据）。
  //   ⚠ **位置**：放在 `set_anal_source` 之后、各乘区之前 —— 与 AM 的顺序一致
  //     （AM 的「看重贞操的处女 `S13 ÷ 3`」在定额之后，会作用到它）。
  // Ａ挿入的合意/非合意两支（AM `COMF60:1041-1048`）：合意 5000 / 非合意 9000
  //   （2026-10-22 操作者口径 B1：原先恒取非合意支，多给 4000/次）
  a_insert_disposition(cid);
  anal_experience_source(cid, ANAL_EXP_26, true);
  anal_lube_source(cid);
  // 此处误乘 V 快感格而非肛快感格，按原样保留。
  if (era_flag.assiplay && tal(era_flag.assi, 121))
    set_src(cid, 1, times(src(cid, 1), 2.5));
  anal_body_pain(cid);
  anal_chastity_source(cid);
  anal_lust_source(cid);
  anal_obey_source(cid);
  anal_sense_source(cid);
  if (src(cid, 2) < 15) set_src(cid, 2, 15);
}

function source27() {
  const cid = era_flag.target;
  add_lose(cid, 0, 120);
  add_lose(cid, 1, 200);
  set_src(cid, 12, 1200);
  set_src(cid, 14, 1200);
  set_anal_source(cid, ANAL27_TABLE);
  // 【2026-10-19 补件·工单 AM71→27】同 26：AM `:1046-1048`（`CASE "Ａ挿入"` 非合意支）
  //   ⇒ 不潔定额 **800** + `屈従 3000 + 逸脱 6000`（逸脱并入 slot13）。
  // 合意支 5000 / 非合意 9000（AM COMF60:1041-1048，2026-10-22 B1）
  a_insert_disposition(cid);
  // 与 COM26 的故意差异：EXP 分档不追加 LOSEBASE。
  anal_experience_source(cid, ANAL_EXP_26, false);
  anal_lube_source(cid);
  anal_lust_source(cid);
  if (era_flag.assiplay && tal(era_flag.assi, 121))
    set_src(cid, 2, times(src(cid, 2), 2.5));
  anal_body_pain(cid);
  anal_sense_source(cid);
  if (exp(cid, 0) === 0 && tal(cid, 30))
    set_src(cid, 13, divide(src(cid, 13), 3));

  // ============================================================
  // 【2026-10-19 补件·A1】**激しさ 110 已落**（工单 AM71→27 的后半）
  // ------------------------------------------------------------
  // AM `COMF71_アナル後背位.ERB:23`：`CALL SOURCE_INSERTION, "Ａ挿入", ARG, 110`
  //   —— 第 4 个参数就是**激しさ**；`SOURCE_INSERTION` 末尾
  //   （`COMF60_インサート総合.ERB:1811`）`ARG = ARG * ARG:1 / 100`，
  //   再由 `SETFLAG_EVENT.ERB:3303-3311` 的 `CALC "調教ソース"` 作用到源值上。
  //   ⇒ 相对基准（60 正常位 / 70 アナル正常位都是 100）＝ **×1.10**。
  //
  // 口径照本族先例 `source136`/`source137` 的 `V_SHARP_120`
  //   （`:1338-1340` / `:1497-1498`）：**只乘「疼痛 + 快楽」两格**
  //   —— AM 自己的注释 `COMF60_インサート総合.ERB:884` 写的正是
  //   「疼痛と快楽が両方増える」（其余槽不动）。
  //
  // ⚠ **位置**：放在**函数末尾** —— 与 `source137` 的净效果同构。
  //   不能放在 `set_anal_source` 之后：`anal_lust_source` / `anal_body_pain` /
  //   `anal_sense_source` 都会再写 slot 6/2，会把缩放覆盖掉。
  //   本命令自己的定额（不潔 slot8 / 屈従·逸脱 slot13）不在缩放范围内，与 137 一致。
  // ============================================================
  const SHARP_27 = 1.1; // AM `COMF71:23` 的 110
  set_src(cid, 6, times(src(cid, 6), SHARP_27)); // 疼痛
  set_src(cid, 2, Math.max(15, times(src(cid, 2), SHARP_27))); // Ａ快楽
}

function source28() {
  const cid = era_flag.target;
  add_lose(cid, 0, 60);
  add_lose(cid, 1, 80);
  set_src(cid, 3, 100);
  set_src(cid, 7, 100);
  set_src(cid, 12, 100);
  set_anal_source(cid, ANAL_SEAT_TABLE, true);
  // 【2026-10-19 补件·工单 AM73→28】同 26/27：AM `:1046-1048`（`CASE "Ａ挿入"` 非合意支）
  //   ⇒ 不潔定额 **800** + `屈従 3000 + 逸脱 6000`（逸脱并入 slot13）。
  // 合意支 5000 / 非合意 9000（AM COMF60:1041-1048，2026-10-22 B1）
  a_insert_disposition(cid);
  anal_experience_source(cid, ANAL_EXP_SEAT, true);
  service_spirit_source(cid);
  anal_lube_source(cid);
  // 此处误乘 V 快感格而非肛快感格，按原样保留。
  if (era_flag.assiplay && tal(era_flag.assi, 121))
    set_src(cid, 1, times(src(cid, 1), 2.5));
  anal_body_pain(cid);
  anal_sense_source(cid);
  anal_chastity_source(cid);
  anal_lust_source(cid);
  anal_obey_source(cid);
  player_skill_source(cid, false);
  if (tal(cid, 85))
    multiply_source(cid, [
      [3, 3],
      [7, 2],
      [16, 2],
    ]);

  // ============================================================
  // 【2026-10-19 补件·A2】**激しさ 40 已落**（工单 AM73→28 的后半）
  // ------------------------------------------------------------
  // ⚠ 这一条**工单里原本没有**，是 `_port/out/fix-open-status.md` 回代码核时才发现的
  //   （本函数旧注自陈「激しさ 40 缩放仍未落」，另批处理）。
  // AM `COMF73_アナル対面座位.ERB:23`：`CALL SOURCE_INSERTION, "Ａ挿入", ARG, 40`
  //   ⇒ 相对基准 100 ＝ **×0.40**（对坐是浅插入，疼痛与快楽都低）。
  // 同一机制、同一口径、同一位置：见上面 `source27` 的 A1 注（放函数末尾，
  //   避免被 `anal_body_pain` / `anal_sense_source` 覆盖）。
  // ============================================================
  const SHARP_28 = 0.4; // AM `COMF73:23` 的 40
  set_src(cid, 6, times(src(cid, 6), SHARP_28)); // 疼痛
  set_src(cid, 2, Math.max(15, times(src(cid, 2), SHARP_28))); // Ａ快楽
}

function source29() {
  const cid = era_flag.target;
  add_lose(cid, 0, 70);
  add_lose(cid, 1, 90);
  set_src(cid, 12, 200);
  set_anal_source(cid, ANAL_SEAT_TABLE, true);
  // 【2026-10-19 补件·工单 AM74→29】同 26/27/28：AM `:1046-1048`（`CASE "Ａ挿入"` 非合意支）
  //   ⇒ 不潔定额 **800** + `屈従 3000 + 逸脱 6000`（逸脱并入 slot13）。
  // 合意支 5000 / 非合意 9000（AM COMF60:1041-1048，2026-10-22 B1）
  a_insert_disposition(cid);
  anal_experience_source(cid, ANAL_EXP_SEAT, true);
  breast_clit_source(cid);
  anal_lube_source(cid);
  // 此处误乘 V 快感格而非肛快感格，按原样保留。
  if (era_flag.assiplay && tal(era_flag.assi, 121))
    set_src(cid, 1, times(src(cid, 1), 2.5));
  anal_body_pain(cid);
  anal_sense_source(cid);
  anal_chastity_source(cid);
  anal_lust_source(cid, ANAL_SEAT_LUST, true);
  anal_obey_source(cid, ANAL_SEAT_OBEY, true);
  const extra = player_skill_source(cid, true);
  // EXPLV 槽一 >= 3：读数组槽一（1），恒不成立。
  if (EXPLV[1] >= 3) add_src(cid, 2, extra);
  if (tal(cid, 85)) set_src(cid, 3, times(src(cid, 3), 1.5));
  if (src(cid, 2) < 15) set_src(cid, 2, 15);
}

// —— com20–29 执行入口 ——

async function com_vagina(id, label, calculate) {
  if (!(await confirm_lost_virgin())) return 0;
  if (!(await confirm_condom())) return 0;
  const upgraded = await get_adv_com(id);
  if (upgraded !== id) return jump_to_advanced(upgraded);
  // 【2026-10-21 服装 Phase 1】就地脱衣（裙掀 / 内裤褪），放在标题与旁白之前，
  //   本回合结算直接按「已经露出来」算；调教结束 `re_clothed` 会按顺从+露出穿回。
  expose(era_flag.target, 'V');
  era.print(label);
  await train_message_b();
  const cid = era_flag.target;
  set('tflag:19', 1);
  if (
    (id === 20 && !era_flag.assiplay && tal(cid, 0) && !tq(cid, 89)) ||
    (id === 21 &&
      !era_flag.assiplay &&
      tal(cid, 0) &&
      !tq(cid, 89) &&
      !tq(cid, 55)) ||
    ((id === 22 || id === 23) &&
      tal(cid, 85) &&
      !era_flag.assiplay &&
      tal(cid, 0))
  ) {
    set('tflag:20', 1);
  }
  await com_ejac_player_sex();
  calculate();
  // 【2026-10-22 操作者拍板 A】AM `COMF60_インサート総合.ERB:1666` 的
  //   `Ｖ液体追加 += 100 * MIN(PALAM_LV(疼痛), 5)` —— 体位类共用尾巴，
  //   本作原先整条没有（Ｖ潤不涨）。四个体位 + 屈曲位都走这里。
  add_v_liquid(era_flag.target);
  await com_after_vagina_sex();
  return 1;
}

async function com20() {
  return com_vagina(20, '正常位', source20);
}
async function com21() {
  return com_vagina(21, '后背位', source21);
}
async function com22() {
  return com_vagina(22, '对面座位', source22);
}
async function com23() {
  return com_vagina(23, '背面座位', source23);
}

/**
 * com74：拔出来（AM「抜く／抽出」的对应物）。
 *
 * == 为什么要有这条（操作者 2026-10-17 拍板）==
 * `position-state.js` 的**体位互斥**是 AM `COMABLE_DEF.ERB:78-89` 四组逐字转写的，
 * 但 AM 有「抜く」指令把 `TEQUIP:体位` 清空、本作原先**没有对应指令** ⇒
 * 玩家一旦插在某个体位里，想换到被挡的目标体位就**只能两步绕**
 * （`position-state.js` 文件头「已知与本作的差异（不是漏做，是缺件）」正是记的这条）。
 * 操作者原话：「那就是移植不完整，加一个拔出来指令，不然这个互斥就很迷惑」。
 *
 * == 行为 ==
 * 清 `portcflag:<cid>:体位组` 回 0（`clear_group`），**不结算任何 SOURCE/PALAM**
 * —— AM 的「抜く」本来就只是状态操作，不是一次性行为。
 * 无体位时**不显示**（`able74` 返回 0），菜单里不会出现无意义的按钮。
 *
 * @returns {Promise<number>} 1（消耗本回合）
 */
/** 四组体位的全部指令号（L_I）——「上一回合插着」的判据，见 com74 的说明。 */
const POSITION_COM_IDS = [
  20, 21, 22, 23, 26, 27, 28, 29, 140, 141, 143, 144,
];

async function able74() {
  // 【2026-10-17 定稿】恢复「插入中才显示」—— 这正是 AM「抜く」的行为。
  //   之前两版把它改成 prevcom 兜底、甚至恒 1，是因为误判成 able 的问题；
  //   真正原因是**按钮名**（`trainalias:74` 未播种，被「标签为空不画」滤掉），
  //   与可执行性无关。现在 74 已进 `TRAIN_NAME_TABLE`（可直选白名单），
  //   这里只留状态判据：**当前插在某个体位组里 ⇒ 显示**。
  //   【#801】三元改成 deny：没插在体位里时给出理由（`deny` 恒返回 0，
  //   返回值语义与原来的 `? 1 : 0` 完全一致）
  return current_group(era_flag.target) !== 0
    ? 1
    : deny('现在没有插在任何体位里，没什么可拔的');
}

async function com74() {
  const cid = era_flag.target;
  // 没插着时：提示一句、**不消耗回合**（返回 0 = cancelled，`train-loop` 静默重绘）。
  const prev = era_flag.prevcom;
  if (current_group(cid) === 0 && !POSITION_COM_IDS.includes(prev)) {
    era.print('（现在没插着，没什么可拔的）');
    return 0;
  }
  era.print('拔出来');
  await train_message_b();
  record_pull_out(cid);
  clear_group(cid);
  return 1;
}

/**
 * message_b74：**拔出来**的旁白（操作者 2026-10-17：「AM 侧理应也有对应的旁白口上，
 * 补上，不要干巴巴的没有任何反馈」）。
 *
 * AM 的「抜く」是纯状态指令，原文的反馈很轻（一句身体反应 + 状态复位），
 * 所以这里也只写**两行**：一声短反应 + 一句抽离的动作描写，不抢戏。
 * 角色名走 `chara_callname`，与同族旁白一致。
 */
async function message_b74() {
  const cid = era_flag.target;
  const target_name = chara_callname(cid);
  if (!passout_state.is_passed_out(cid)) {
    await era.printAndWait(`「……唔……」`);
  }
  await era.printAndWait(`${target_name}的身体轻轻一颤，你退了出来。`);
}

async function com24() {
  era.print('逆强奸');
  if (!(await check_reverse_sex(true))) return 0;
  if (!(await confirm_reverse_virgin())) return 0;
  await train_message_b();
  await com_ejac_player_sex();
  reverse_source(era_flag.target);
  await reverse_post24();
  return 1;
}

async function com25() {
  era.print('逆肛门强奸');
  if (!(await check_reverse_sex(false))) return 0;
  await train_message_b();
  await com_ejac_player_analsex();
  reverse_source(era_flag.target);
  reverse_post25();
  return 1;
}

async function com_anal(id, label, calculate, advanced = false) {
  if (advanced) {
    const upgraded = await get_adv_com(id);
    if (upgraded !== id) return jump_to_advanced(upgraded);
  }
  era.print(label);
  await train_message_b();
  await com_ejac_player_analsex();
  calculate();
  // 【2026-10-22 操作者拍板 A】AM `COMF60_インサート総合.ERB:1717` 的
  //   `Ａ液体追加 += MAX((GET_PALAMLV(疼痛) + SIZE) * 100, 100)` —— 肛交体位
  //   共用尾巴，本作原先没有（Ａ潤不涨）。SIZE 按「一般体位 = 1」。
  add_a_liquid(era_flag.target);
  await com_after_anal_sex();
  return 1;
}

async function com26() {
  return com_anal(26, '正常位肛交', source26, true);
}
async function com27() {
  return com_anal(27, '后背位肛交', source27, true);
}
async function com28() {
  return com_anal(28, '对面座位肛交', source28);
}
async function com29() {
  return com_anal(29, '背面座位肛交', source29);
}

// ============================================================
// COM136：屈曲位（开脚屈曲位）
// ============================================================
//
// **来源**：eraAkumaMaid(AM) 的 `COMF62_屈曲位.ERB`。魔王原版**没有屈曲位**
// （阴道侧只有 正常位/背后位/对面座位/背面座位 四种）。
//
// **号段说明**：AM 的号是 62，但魔王 `COM62` = 侵犯助手，**撞号**，故落到
// 魔王侧的空闲块 136–149。
//
// **世界观审查**（两批独立审查均判「符合」）：AM 原文主体全程是魔王主动
// ——「将 TARGET 的脚抓住抱在一起压倒之后、」「、做出將羞澀的淫穴向上展示
// 一樣的姿勢」「的深處猛力地戳刺着……」，`露出 3000 / 屈従 3000`。无任何
// 权力倒转或爱意相互性。
//
// **数值来源：逐条转写 AM，不是自定**（2025 复审修正）
//
// AM 的 `COMF62_屈曲位.ERB` **没有自己的源表**：它在 `:23` 调
// `SOURCE_INSERTION, "Ｖ挿入", ARG, 120` —— 即**通用阴道插入源**再乘
// **激しさ 120**。AM 在 `COMF60:882` 自注：「ARG:1は主に挿入PLAYの激しさで、
// **疼痛と快楽が両方増える**（振動棒や拳交などは通常100のまま）」。
//
// 通用「Ｖ挿入」在魔王侧的对应物就是 `source20`（正常位）那组
// `V20_TABLE / V_LUST_20 / V_OBEY_20`。故本实现 = **正常位基准 + ×1.2**，
// 不再自造 position 表（前一版自造了 V136_TABLE/V136_LUST/V136_OBEY 三张表
// 并把 露出/屈従 累加，与 AM 的「赋值」语义不符，已改正）。
//
// 其后 AM 的 `:27-28` 把 `露出/屈従` **赋值**为 3000，`:37` 给 `情愛 = 300`
// 再按 `PALAM:欲情` 分档，`:31-36` 在「送到根部」时补阴蒂刺激。

/** AM 的激しさ 120（`COMF62:23` 的 `ARG:1`）→ 疼痛与快楽各 ×1.2 */
const V_SHARP_120 = 1.2;

/**
 * AM 的 `PALAM:欲情` 对 `情愛` 的分档（`COMF62:40-51`：
 * 0.30 / 0.60 / 1.00 / 1.50 / 1.80）。
 * 与 `V_LUST_20` 第 2 列同值，两处共用。
 */
const AM_LUST_LOVE = [0.3, 0.6, 1, 1.5, 1.8];

/** `PALAM:5 欲情` 的档位下标（与 `vagina_lust_source` 内联的判断同构） */
function lust_index(cid) {
  return below(cid, 5, 1)
    ? 0
    : below(cid, 5, 2)
      ? 1
      : below(cid, 5, 3)
        ? 2
        : below(cid, 5, 4)
          ? 3
          : 4;
}

/**
 * AM `CALCF("Ｃ刺激", 2, 20)` 的照搬（`SETFLAG_EVENT.ERB:4875-4906`）。
 *
 * 屈曲位把结合处折成向上，送到根部时会擦到阴蒂 —— AM 的注释写明这是
 * **副产物**（tier2「素股系（刺激は副作用。弱め）」×30%），再乘 `ARG:1 = 20%`。
 * 故数值很小，是有意为之。
 *
 * 魔王 `ABL:0 阴蒂感觉` 上限 5、AM `Ｃ感覚` 到 10，故感覚 ×2 后代入
 * （与 `calc_breast_stimulus` 同一映射）。
 *
 * @param {number} clit_sense 魔王侧的 `ABL:0`（0-5）
 * @returns {number} SOURCE:0 阴蒂快感的补值
 */
function calc_clit_byproduct(clit_sense) {
  const s = Math.min(clit_sense * 2, 10);
  let local;
  if (s === 0) local = 200;
  else if (s <= 4) local = s * 300 + 100;
  else local = 1400 + (s - 4) * 200;
  local = Math.floor((local * 30) / 100); // tier 2：素股系（副产物，弱）
  return Math.floor((local * 20) / 100); // ARG:1 = 20
}

/**
 * AM `CALCF("Ｂ刺激", 3)` 的照搬（`SETFLAG_EVENT.ERB:4963-4989`）。
 *
 * 用于 COM138 乳头奸 —— AM `COMF82:64` 正是 `SOURCE:0:Ｂ快楽 = CALCF("Ｂ刺激", 3)`。
 * tier 3 是「性交や振動棒など（急激な上昇）」档：`× (5 + min(感覚,10) × 15)%`。
 *
 * 魔王 `ABL:1 乳房感觉` 上限 5、AM `Ｂ感覚` 到 10，故感覚 ×2 后代入。
 * （前一版直接沿用魔王 `com90` 的六档表 `[40,150,400,1000,1700,2200]`，
 * 实测端点与中段与 AM 原式误差在 5% 内 —— 因为 `com90` 本身就是魔王原版的
 * 忠实转写、两者同源 —— 但曲线形状不同，长线养成的手感会有差，故改正。）
 *
 * @param {number} breast_sense 魔王侧的 `ABL:1`（0-5）
 * @returns {number} SOURCE:17 乳房快感的基准值
 */
function calc_breast_stimulus(breast_sense, tier = 3, arg1 = 0) {
  const s = Math.min(breast_sense * 2, 10);
  let local;
  if (s === 0) local = 100;
  else if (s <= 4) local = s * 200;
  else local = 800 + (s - 4) * 100;
  let out = Math.floor((local * (5 + Math.min(s, 10) * 15)) / 100);
  // tier 参数：默认 3（性交/振动棒）。tier 2 是「乳交（刺激は副産物，弱め）」= ×10
  if (tier === 2) out = Math.floor((local * 10) / 100);
  else if (tier === 1) out = Math.floor((local * (40 + Math.min(s, 10) * 5)) / 100);
  else if (tier === 0) out = local;
  if (arg1) out = Math.floor((out * arg1) / 100);
  return out;
}

/**
 * AM 的 `ABL:奉仕精神` 六档表（`COMF81:37-56` 与 `COMF82:42-61` 同表）：
 * `[性行動, 達成感]`。魔王 `ABL:16 侍奉精神` 是同一根轴（0-5，AM 到 10，
 * 但此表本身只列 0-5+ 六档，故直接按下标取用）。
 */
const AM_SERVICE_TIERS = [
  [420, 150],
  [500, 300],
  [580, 600],
  [660, 900],
  [740, 1500],
  [820, 2200],
];

function source136() {
  const cid = era_flag.target;
  // 与 source20（正常位）同构 —— AM 的屈曲位用的就是通用「Ｖ挿入」源。
  add_lose(cid, 0, 50);
  add_lose(cid, 1, 100);
  set_src(cid, 12, 400); // 露出（随后被 AM 的 3000 覆盖）
  vagina_common_source(cid, {
    table: V20_TABLE,
    exp_rates: [0.2, 0.6, 1, 1.2, 1.3, 1.8],
    pains: [5500, 300, 50, 10, 0, 0],
    lube: [
      [0.1, 1000, 3],
      [0.4, 300, 1],
      [1, 0, 0.5],
      [1.4, 0, 0.2],
      [1.8, 0, 0.1],
    ],
    immature: true,
    lust: V_LUST_20,
    obey: V_OBEY_20,
    add_abnormal: false,
  });

  // AM 的激しさ 120：疼痛 SOURCE:6 与私处快感 SOURCE:1 各 ×1.2
  set_src(cid, 6, times(src(cid, 6), V_SHARP_120));
  set_src(cid, 1, times(src(cid, 1), V_SHARP_120));

  // AM :27-28：露出 / 屈従 是**赋值**（覆盖通用源给的值）
  set_src(cid, 12, 3000);
  set_src(cid, 13, 3000);

  // AM :37 + :40-51：情愛 = 300，再乘 PALAM:欲情 档。
  // 用 SET 覆盖通用源已乘过一次的值，使净结果恰为 300 × 档。
  set_src(cid, 3, Math.floor(300 * AM_LUST_LOVE[lust_index(cid)]));

  // AM :31-36 的阴蒂支。原门 `ABL:Ｖ拡張 > SIZE("阴茎", PLAYER) &&
  // PENIS(TARGET) == 0`；**魔王没有「阴道扩张」这一能力轴**（yml 无槽位），
  // 故退化为「对象非男性」的等价门，数值照抄 CALCF("Ｃ刺激", 2, 20)。
  if (!tal(cid, 122)) add_src(cid, 0, calc_clit_byproduct(abl(cid, 0)));

  player_clit_source(cid);
}

async function com136() {
  return com_vagina(136, '屈曲位', source136);
}

function able136() {
  const cid = era_flag.target;
  const player = era_flag.player;
  if (get('flag:25') & 4) return deny('私处类玩法已被关掉');
  if (tq(cid, 11)) return deny('还塞着震动器，做不了');
  if (tq(cid, 55)) return deny('决斗还没打完，不行');
  if (tal(cid, 122)) return deny('对方是男人，做不了');
  if (tal(cid, 135) && !tal(player, 83)) return deny('对方未熟，调教者不够狠');
  if (!tal(player, 121) && !tal(player, 122) && !has_pband()) return deny('调教者得是男性或有假阳具');
  if (assi_virgin_guard(cid)) return deny('帮手不够熟练，没法破处');
  if (assi_v_guard(cid, 3)) return deny('太干，帮手也不够熟练');
  if (tq(cid, 90)) return deny('触手调教还没结束');
  if (tq(cid, 89)) return deny('兽奸调教还在进行');
  if (tq(cid, 88) && !male_monster()) return deny('使役调教还在进行');
  if (tq(cid, 58) && !has_mat()) return deny('浴室里没垫子，不行');
  // 【2026-10-22 统装检查】旧四道分散门（clothing/diaper/belt/zuko_guard）→ 统一 can_reach。
  //   口径见 cloth-query.js：内裤可褪、裙可掀；裤/连体/尿布/玩偶装/贞操带各给各的理由。
  {
    const reach = can_reach(cid, 'V');
    if (!reach.ok) return deny(reach.reason);
  }
  if (tal(cid, 273)) return deny('贞操被魔法封住了');
  // 【D1/A2-ABLE62-01，操作者 2026-10-16 拍板】AM `COMABLE_060_089_セックス.ERB:20-27`：
  //   `;拉米亚等、足が無い人はダメ`   `SIF COND("脚が無い") → RETURN 0`      ← 缺件（见下）
  //   `;体位が正常位か開脚屈曲位か挿入前でないとダメ（今後無くすかも）`
  //   `IF INSERT("挿入") == 0 || INSERT("正常位") || INSERT("開脚屈曲位") ELSE RETURN 0`
  //   ⇒ 本作写法：**没插着**（`current_group === 0`）**或**正插在「正常位」组
  //     （`group_of(20)` —— 20 = 正常位，`POSITION_GROUP` 里 `20 → G_NORMAL` ✓）时允许 ✓。
  //     ⚠ `INSERT("開脚屈曲位")`（= 本作 136 自身）在本作的 `POSITION_GROUP` 表里**没有组** ✗
  //       ⇒ 用完它之后 `current_group` 仍是 0 ⇒ 落到「没插着」那一支 ⇒ **语义已覆盖** ✓（记档）。
  //   ⚠ `COND("脚が無い")`（拉米亚等无腿者）：本作**没有该种族** ✗（`NameList.yml:2131` 只是个名字）
  //     ⇒ 该门**未落** ✓（与 §45 的 `A2-ABLE72-01` 同一条记档）。
  const g = current_group(cid);
  if (g !== 0 && g !== group_of(20)) return deny('正插在别的体位里，做不了');
  return 1;
}

/**
 * COM136 的通用口上（`TRAIN_MESSAGE_B` 层）。
 *
 * 译自 AM `COMF62_屈曲位.ERB` 的 `@TRAIN_MESSAGE_COM62`。**基调转换**：
 * 原文的妊娠温柔档（「比平時更加溫柔地淺淺地侵犯着」）与巨根陶醉档保留，
 * 但删除全部"对象主动配合"成分——本句式全程为魔王单方动作。
 */
async function message_b136() {
  const cid = era_flag.target;
  const prev = era_flag.prevcom;
  const t = target_name();

  if (continuous_same([136], [136], prev)) {
    era.print(`将${t}折起的双腿按得更紧，再次向最深处猛力地戳刺着……`);
    return;
  }
  // AM 原文是一句连写：`PRINTFORM 将…` →（接吻/无前戏/观赏 三档）→
  // `PRINT 秘裂` → `PRINTFORMW …戳刺着……`，只有结尾换行。这里拼成一条
  // 字符串一次 print，保持同一行（引擎 print 每调用一行）。
  let s = `将${t}的脚抓住抱在一起压倒之后，做出将羞涩的淫穴向上展示一样的姿势`;
  s += tq(cid, 6)
    ? '在热情地亲吻着的同时、'
    : exp(cid, 0) === 0 && !tal(cid, 153)
      ? '将完全没有前戏的'
      : '在清楚地观赏着结合处的同时将';
  s += '秘裂';
  if (tal(cid, 153)) {
    s += '比平时更加温柔地浅浅地侵犯着……';
  } else if (tal(era_flag.player, 83) && abl(era_flag.player, 20) > 0) {
    s += '的最深处用巨根沉入其中。';
  } else {
    s += '的深处猛力地戳刺着……';
  }
  era.print(s);
}


// ============================================================
// COM137：屈曲位肛交（アナル屈曲位）
// ============================================================
//
// **来源**：AM 的 `COMF72_アナル屈曲位.ERB`，与 COM136 屈曲位配对
// （AM 的编号里 70=A正常位 / 71=A後背位 / 72=A屈曲位 同组）。
//
// **号段**：AM 号 72 与魔王 `COM72`（刮阴毛）撞号 → 落空闲块 137。
//
// **世界观审查**：判「符合」。原文「抓住 TARGET 的脚推倒后、」「、做出將淫穴
// 向上羞恥展示的姿勢、」「以最深處為目標猛烈的衝擊着……」，`露出 4000 /
// 屈従 3000` —— 比阴道侧屈曲位（3000/3000）更强调露出，与"双腿被折起、
// 结合处完全朝上暴露"的体位一致。
//
// **可用性直接复用 `able26`**：`able26` 的门全是肛门可用性（肛珠/肛门虫/
// 灌肠/肛门电极互斥、`EXP:1` 肛门经验 >= 10、调教者有阴茎…），**与体位无关**
// —— 屈曲位可用的状态与正常位肛交完全相同。共用同款函数的先例见
// `able22_or_23` / `able28_or_29`。
//
// **源计算以 source26 为基底**（同属"正常位系"的肛门插入），保留其
// 「误乘 V 快感格而非肛快感格」的既有怪癖（该文件已注明按原样保留），
// 另加屈曲位的体位特征（AM COMF72 的 露出 4000 / 屈従 3000）。

function source137() {
  const cid = era_flag.target;
  add_lose(cid, 0, 70);
  add_lose(cid, 1, 110);
  set_src(cid, 12, 400);
  set_anal_source(cid, ANAL26_TABLE);
  anal_experience_source(cid, ANAL_EXP_26, true);
  anal_lube_source(cid);
  // 此处误乘 V 快感格而非肛快感格，按原样保留（同 source26）。
  if (era_flag.assiplay && tal(era_flag.assi, 121))
    set_src(cid, 1, times(src(cid, 1), 2.5));
  anal_body_pain(cid);
  anal_chastity_source(cid);
  anal_lust_source(cid);
  anal_obey_source(cid);
  anal_sense_source(cid);

  // —— AM `COMF72:23` 的激しさ 120：疼痛与肛门快感各 ×1.2（同 136）——
  set_src(cid, 6, times(src(cid, 6), V_SHARP_120));
  set_src(cid, 2, Math.max(18, times(src(cid, 2), V_SHARP_120)));

  // —— AM `COMF72:28-29`：露出 / 屈従 是**赋值**（覆盖通用源给的值）——
  set_src(cid, 12, 4000); // 双腿被折起、结合处完全向上暴露

  // ============================================================
  // 【⑦ 第四包 N1-INS-03】屈従 / 逸脱 / 不潔 的定额（AM `COMF60_インサート総合.ERB:1039-1047`）
  // ------------------------------------------------------------
  // AM 的 `CASE "Ａ挿入"`（`:1035-1055`，本作 137 = AM 72 = Ａ屈曲位，走的就是这一块）：
  //     IF COND("合意：肛門性交")
  //         不潔 = COM_ORDER_STAIN("Ｐ","Ａ")*100 + 100
  //         屈従 = 2000 ; 逸脱 = 3000
  //     ELSE
  //         不潔 = COM_ORDER_STAIN("Ｐ","Ａ")*100 + 800
  //         屈従 = 3000 ; 逸脱 = 6000
  //     ENDIF
  //
  // ⚠ **原先的写法有两个问题**：
  //   ① `set_anal_source(cid, ANAL26_TABLE)` 先把 slot13 写成该表第三列（欲望档），
  //      下面这行 3000 再覆盖它 —— 覆盖是对的（AM Ａ挿入 是**定额**不是分档），
  //      但**只写了屈従 3000，AM 的逸脱 3000/6000 从没并进来** ⇒ slot13 少了一整块。
  //      本作的约定是「**逸脱并入 slot13（屈従）**」（见 `com-urethra.js` 的
  //      `set_src(cid, 13, docility + deviate)`），故此处应写 **屈従 + 逸脱**。
  //   ② `不潔`（slot 8）AM 有定额 `+100/+800`，移植侧**完全没写**。
  //
  // ⚠ **取「非合意」支的依据**：AM 的 `COND("合意：肛門性交")` 在移植侧**没有对应判据**
  //   （全库 grep `合意` / `consent` 于 game/ 零命中）⇒ 按决策⑦「机制倾向魔王」
  //   不新造合意系统，直接取**非合意**支（屈従 3000 / 逸脱 6000 / 不潔 800）。
  //   这也与原有那行 `3000` **自洽**（原来写的就是非合意的屈従值）。
  //   `COM_ORDER_STAIN("Ｐ","Ａ")` 是 AM 的污垢交换计数，本作无该轴（文件头已记档）
  //   ⇒ 只取定额部分（+800）。
  // ============================================================
  // 合意支 5000 / 非合意 9000（AM COMF60:1041-1048，2026-10-22 B1）
  a_insert_disposition(cid);

  // —— AM `COMF72:30` + `:32-43`：情愛 = 300，再乘 PALAM:欲情 档 ——
  set_src(cid, 3, Math.floor(300 * AM_LUST_LOVE[lust_index(cid)]));
  // 肛门屈曲位**没有**阴蒂支（AM 只在阴道侧的 COMF62 有那条）
}

/** 137 无升格规则（走 false，不查 get_adv_com） */
async function com137() {
  return com_anal(137, '屈曲位肛交', source137, false);
}

/**
 * COM137 的通用口上（`TRAIN_MESSAGE_B` 层）。
 *
 * 译自 AM `COMF72_アナル屈曲位.ERB` 的 `@TRAIN_MESSAGE_COM72`。同样保持
 * 原文的一句连写结构（`PRINTFORM` 拼接、仅结尾换行）。
 */
async function message_b137() {
  const cid = era_flag.target;
  const prev = era_flag.prevcom;
  const t = target_name();

  if (continuous_same([137], [137], prev)) {
    era.print(`将${t}折起的双腿按得更紧，再次向肛门最深处猛力地冲击着……`);
    return;
  }
  let s = `抓住${t}的脚推倒后、做出将肛门向上耻辱展示的姿势`;
  s += tq(cid, 6)
    ? '在热情地亲吻着的同时、'
    : exp(cid, 1) === 0
      ? '将完全没有前戏的'
      : '在清楚地观赏着结合处的同时将';
  s += '后蕾';
  if (tal(cid, 153)) {
    s += '比平时更加温柔地浅浅地侵犯着……';
  } else if (tal(era_flag.player, 83) && abl(era_flag.player, 20) > 0) {
    s += '的最深处用巨根沉入其中。';
  } else {
    s += '以最深处为目标猛烈的冲击着……';
  }
  era.print(s);
}

// ============================================================
// COM138：乳头奸（ニプルファック）
// ============================================================
//
// **来源**：AM 的 `COMF82_ニプルファック.ERB`。魔王**没有乳头奸**——最接近的
// 是 `90 乳房插入`（乳内插入，`able90` 要求 `TALENT:119 超乳`），但那是乳肉
// 内的插入，与"把阴茎塞进乳头"是两件事；魔王也没有任何指令走乳头内。
//
// **号段**：AM 号 82 与魔王 `COM82`（肛门拳交）撞号 → 落空闲号 138。
//
// **世界观审查**：判「符合」。原文全程是魔王把阴茎塞进对象的乳头并侵犯，
// `屈従 2000 / 逸脱 3000`，无权力倒转、无爱意相互性。
//
// **变量映射**（AM → 魔王，缺项已注明处理）：
//
//   | AM | 魔王 | 说明 |
//   |---|---|---|
//   | `SOURCE:0:屈従 = 2000` | `SOURCE:13 屈从` | 同名 |
//   | `SOURCE:0:逸脱 = 3000` | **并入 `SOURCE:13`** | 魔王 `Source.yml` **无「逸脱」槽**，语义同属堕落轴，合并计入屈从并在此注明 |
//   | `SOURCE:0:不潔 = COM_ORDER_STAIN("Ｐ","Ｂ")*100` | `SOURCE:8 不洁`（定值） | 魔王的污垢交换 helper 在别的族模块，此处取定值等价 |
//   | `SOURCE:0:Ｂ快楽 = CALCF("Ｂ刺激", 3)` | `SOURCE:17 乳房快感` 按 `ABL:1` 分档 | 沿用魔王 `com90` 的既有分档 |
//   | `ABL:奉仕精神` | `ABL:16 侍奉精神` | 同名同 id |
//   | `TALENT:Ｂ性向` | `TALENT:78 弄乳狂` | 语义最近（魔王无「Ｂ性向」） |
//   | `COND("乳頭奸")` 的 Config 开关 | **不移植** | 魔王无该设定项；改由 `TALENT:231 淫乳` + 巨乳以上 作门 |
//
// **有意外包**（AM 有、本次不做，留作后续）：`CHECK_COM("左右乳頭奸")` 的
// 双人同插、`CHECK_COM("３Ｐ奉仕")`、`PREVPLAY("乳内浴尿")` 前置档、
// `CEQUIP("乳頭穿環")` 的摘环描写——都需要魔王侧不存在的配对/穿环部位机制。

/** 乳头奸的可用性（对照 AM `@COM_ABLE82` 与本文件 `able90` 的门形） */
function able138() {
  const target = era_flag.target;
  const player = era_flag.player;
  if ((era.get('flag:25') || 0) & 1) return deny('爱抚系玩法已被关掉'); // 爱抚系滤镜
  if (tq(target, 55)) return deny('决斗还没打完，不行'); // 决斗中
  if (tq(target, 88)) return deny('使役调教还在进行'); // 使役PLAY
  if (!tal(player, 121) && !tal(player, 122) && !has_pband()) return deny('调教者得是男性或有假阳具'); // 需男人/扶她/PBAND
  if (
    ((era.get(`cflag:${target}:40`) || 0) & 6) !== 0 &&
    (era.get('flag:37') || 0)
  )
    return deny('衣服挡着，先脱掉'); // 穿胸罩或上装
  if (zuko_guard(target)) return deny('穿着玩偶装，先脱掉');
  // AM 原门为「巨乳＆淫乳」；此处放宽为「巨乳以上（含爆乳/超乳）＆ 淫乳」
  if (!tal(target, 110) && !tal(target, 114) && !tal(target, 119)) return deny('对方胸部还不够大，夹不住');
  if (!tal(target, 231)) return deny('乳头还没开发成淫乳'); // 淫乳
  // 【B1，2026-10-16 补】AM `@COM_ABLE82`（`COMABLE_060_089_セックス.ERB:272-275`）：
  //     `IF TEQUIP:推倒`
  //         `SIF EXP:Ｂ性交経験 == 0 → RETURN 0`
  //     `ENDIF`
  //   ⇒ 「被推倒时，若还没有过乳交经验则乳头奸不成立」。
  //   ⚠ 这条原先**因缺轴留空**（本作没有 `Ｂ性交経験`）✗ —— B1 把它加成了本作 `exp:7`
  //     （增长点见 `comSex138` 里那条：AM `SETFLAG_EXP:367` 的「乳頭奸」支 ✓）。
  //   `TEQUIP:推倒` → 本作 `tequip:158` ✓。
  if (tq(target, 158) && (era.get(`exp:${target}:7`) || 0) === 0) return deny('被推倒时还没乳交过');
  return 1;
}

function source138() {
  const cid = era_flag.target;
  // 体力：AM `COMF82:35` 的 `SOURCE_DOWNBASE_HP, 82` 查表后的**实际值**
  // `TRAIN/SOURCE.ERB:399-400` 的 `CASE TNUM("乳頭奸")` → **+150**
  // （前一版自造了 60/90，与本轮 audit 修掉的尿道系是同一类错）。
  // 气力：AM 无此轴，按魔王惯例 ×2（同 com-urethra.js 的标定说明）。
  add_lose(cid, 0, 150);
  add_lose(cid, 1, 300);
  set_src(cid, 12, 400); // 露出

  // AM：屈従 2000 + 逸脱 3000（魔王无逸脱槽，合并计入屈从）
  add_src(cid, 13, 5000);
  // AM：不潔 = COM_ORDER_STAIN("Ｐ","Ｂ")*100（此处取定值等价）
  add_src(cid, 8, 500);

  // AM：性行動 / 達成感 按 ABL:奉仕精神 六档（420/150 … 820/2200）
  const sei = AM_SERVICE_TIERS[Math.min(abl(cid, 16), 5)];
  add_src(cid, 4, sei[0]); // 性行为
  add_src(cid, 5, sei[1]); // 达成感

  // AM：Ｂ快楽 = CALCF("Ｂ刺激", 3)（`COMF82:64`，照搬，见 calc_breast_stimulus）
  add_src(cid, 17, calc_breast_stimulus(abl(cid, 1)));
  // AM：TALENT:Ｂ性向 → 魔王「弄乳狂」
  if (tal(cid, 78)) add_src(cid, 17, times(src(cid, 17), 0.5));
}

async function com138() {
  const target = era_flag.target;
  if (!(await confirm_condom())) return 0;
  era.print('乳头奸');
  await train_message_b();
  // 【2026-10-27 补丁·操作者实机报告】原缺：本指令扣了套却不做射精结算
  // ⇒ 套白扣、射精条满不射、不打印任何字、ITEM:44 不涨。
  // 乳交类（32/90/133 等）都在源计算前调本函数，此处同序补上（与 com128 一致）。
  era.set(`cflag:${target}:113`, 1);
  await com_ejac_player_sex();
  source138();

  // 【B1，操作者 2026-10-16 拍板】`Ｂ性交経験`（本作 `exp:7`）
  //   AM 原文 `SETFLAG_EXP.ERB:366-368`：
  //     `CASE TNUM("乳頭奸")`
  //         `EXP:Ｂ性交経験 += 1`       ← 本行
  //         `EXP:PLAYER:Ｂ挿入経験 += 1`
  //   ⇒ 整族里**只有「乳頭奸」**给这条经验（`雙乳間抽插` 那一支给的是调教者的
  //     手淫/腰靈活经验，不给 Ｂ 经验）✓ —— 故乳内性交（`com_after_extra_sex`）**不加**。
  //
  // **仍未做**：AM `COMF82` 的经验上升三段（同姓经验 / 主人经验 TFLAG:30 /
  // 爱情经验 EXP:23）。其 helper（`same_sex_exp` / `master_exp` / `love_exp`）
  // 定义在 `com-sm.js` 且**未导出**，跨模块引入需先给 com-sm 补导出；
  // 本命令的源计算与口上已完整，那三段留作后续统一处理。
  era.add(`exp:${target}:7`, 1);
  era.print('B性交经验+1');
  return 1;
}

/** 实验室「丰胸改造」开发档的记忆槽（CFLAG，1 巨乳 / 2 爆乳 / 3 超乳）。 */
const BUST_PEAK_SLOT = 754;

/**
 * 取对象的「乳部开发档」——现档按当前素质读，同时写回历史峰值。
 *
 * 档位跟实验室「丰胸改造」的递进走（`page-shop-labo.js`：`116 绝壁 → 109 贫乳 →
 * 110 巨乳 → 114 爆乳 → 119 超乳`）。该改造**可升可降**（`page-shop-labo.js`
 * 有反向降档分支），但乳孔一旦被开发通、被撑成柱形就不会自己缩回去，故正文
 * 一律按**峰值**走，不随体态回落而退档；只把「现在有多大」留给画面描写，不写死
 * 在档位里，免得降档后出现「明明是巨乳却说沉到腰侧」的矛盾。
 *
 * 槽位 754 与 `kojo-newplay-k5.js` 的 `LAST_VARIANT_SLOT(753)` 相邻，同属
 * 701–776 这段全库零 cflag 提及、且避开所有已知动态区间的空号段。
 *
 * @param {number} cid 对象角色号
 * @returns {1|2|3} 1 = 巨乳档（孔道刚开发通）、2 = 爆乳档（孔口已成柱形）、
 *   3 = 超乳档（孔道深处可顶到底）
 */
function bust_dev(cid) {
  const cur = tal(cid, 119) ? 3 : tal(cid, 114) ? 2 : 1;
  const path = `cflag:${cid}:${BUST_PEAK_SLOT}`;
  const peak = era.get(path) || 0;
  if (cur > peak) era.set(path, cur);
  return Math.max(cur, peak);
}

/**
 * COM138 的通用口上（`TRAIN_MESSAGE_B` 层）。
 *
 * 译自 AM `COMF82_ニプルファック.ERB` 的 `@TRAIN_MESSAGE_COM82` 主干
 * （原文 199-227 行的 `ELSE` 支），保留其「对象 → 乳尖 → 贯入 → 腰的动作 →
 * 收尾」的骨架，以及 `prev === SELECTCOM` / 调教者施虐属性 / `tq(cid, 6)`
 * 三处分支。
 *
 * **B 系实验室改造分支（本项目新增）**：AM 原文是「把阴茎夹进乳沟、碾乳尖」
 * 的外侧向写法，与 COM152（双乳间抽插）撞车；而 COM90（乳内插入）已停用并入
 * 本命令（`able90` 恒 `return 0`），本命令的实际语义是**乳孔贯入**。故骨架不动，
 * 另按实验室「丰胸改造」的递进（`page-shop-labo.js`：`110 巨乳 → 114 爆乳 →
 * 119 超乳`）加一层体态分档，三档各写一份：巨乳档孔道刚被开发通、紧窄发白；
 * 爆乳档孔口已成柱形、能整根吞入；超乳档孔道深处可顶到底、胸脯沉坠自晃。
 */
async function message_b138() {
  const cid = era_flag.target;
  const prev = era_flag.prevcom;
  const t = target_name();
  const p = player_name();

  // 实验室「丰胸改造」开发档（含峰值记忆）：1 巨乳 / 2 爆乳 / 3 超乳
  const grade = bust_dev(cid);
  // 乳孔被开发出的渗出物：有母乳体质(130)才是乳汁，否则是黏滑体液
  const sap = tal(cid, 130) ? '乳汁' : '黏液';

  // 连续同指令（AM：`SELECTCOM == PREVCOM` 支）
  if (prev === 138) {
    if (grade === 3) {
      era.print(`${p}持续在${t}的乳孔里抽送、那两团软肉被撞得来回晃荡……`);
      era.print(`孔口被撑成了柱身的形状、每退出一寸都带出一线黏白的${sap}。`);
    } else if (grade === 2) {
      era.print(`${p}持续顶着${t}的乳孔抽送、那圈被磨开的软肉翻出又缩回……`);
      era.print(`黏白的${sap}顺着乳晕往下淌、${t}的呼吸乱得接不上。`);
    } else {
      era.print(`${p}持续在${t}的乳孔里进出、紧窄的孔道被磨得又热又软……`);
      era.print(`${t}的腰不受控制地跟着晃，喉咙里漏出不成句的声音。`);
    }
    return;
  }

  // AM 的三档腰动作：Ｂ性向(78) / 调教者施虐属性 / 其余
  const motion = tal(era_flag.player, 78)
    ? '像是之前性爱的时候一样猛烈地'
    : abl(era_flag.player, 20) > 0
      ? '粗暴地摆动着腰肢'
      : '腰肢强有力地前后挺动着';
  // 开局：先把「从哪里进去」讲清楚，再进动作
  if (grade === 3) {
    if (tq(cid, 6)) {
      era.print(`${p}一边深吻着${t}、一边把阴茎顶上乳尖上那个早已松开的孔、硬生生贯到了底。`);
    } else {
      era.print(`${p}托起${t}的胸脯、对准乳尖上那个合不拢的孔、一口气贯到了底。`);
    }
    era.print(`孔道深处被顶得发麻、${t}整副上身都软了下去。`);
  } else if (grade === 2) {
    if (tq(cid, 6)) {
      era.print(`${p}吻着${t}的同时、把阴茎对准乳尖上被开发出的孔、一点点挤了进去。`);
    } else {
      era.print(`${p}捏住${t}的乳尖、把那处已经松开的孔口撑大、将阴茎送进乳房里面。`);
    }
    era.print(`乳肉从内侧被撑开、${t}的胸口随着呼吸剧烈起伏。`);
  } else {
    if (tq(cid, 6)) {
      era.print(`${p}吻着${t}的同时、把阴茎抵上乳尖上那道刚被开发通的孔。`);
    } else {
      era.print(`${p}掐着${t}的乳尖、把阴茎硬挤进那道还紧窄着的孔口。`);
    }
    era.print(`孔口被撑得发白、${t}倒吸一口气、胸口绷得死紧。`);
  }
  era.print(`${p}${motion}、在${t}的乳孔里毫不留情地侵犯起来……`);
}

// ============================================================
// COM152：胸の谷間を犯す（奸乳沟 / 双乳间抽插）
// ============================================================
//
// **来源**：AM `COMF81_胸の谷間を犯す.ERB`。世界观审查判「符合」。
//
// **与魔王既有的两条胸系指令的区别**（先确认才不算重复劳动）：
//   - 魔王 `90 乳房插入`：把阴茎插进**乳肉内部**，`able90` 要求 `TALENT:119 超乳`
//   - 魔王 `32 乳交`    ：对象**侍奉**式地用乳房夹
//   - AM `81`          ：魔王**主动**奸乳沟，**不需要** 超乳（只要不是贫乳）
//   三者互不覆盖，故 81 是真缺口。
//
// **号段**：AM 的 81 与魔王 `81 拳交` 撞号 → 落空闲号 152。
//
// **数值（逐条转写 `COMF81:27-65`）**：
//   - 体力 100 ← `TRAIN/SOURCE.ERB:397-398` 的 `CASE TNUM("雙乳間抽插")`
//     （AM 的 81 在号区间里**没有**落点，是按命令名分档的）
//   - `屈従 = 3000`、`逸脱 = 900`（魔王无逸脱槽，并入屈従）
//   - `不潔 = COM_ORDER_STAIN("Ｐ","Ｂ")*40`（魔王无该 helper，取定值等价）
//   - `性行動/達成感` 按 `ABL:奉仕精神` 六档 ← `AM_SERVICE_TIERS`（与 138 同表）
//   - `Ｂ快楽 = CALCF("Ｂ刺激", 2, 70)` ← AM 的 tier2 是「乳交（刺激は副産物，
//     弱め）」= ×10%，再 ×70% —— 有意做弱，见 `calc_breast_stimulus`

function source152() {
  const cid = era_flag.target;
  add_lose(cid, 0, 100);
  add_lose(cid, 1, 200); // AM 无气力轴，按魔王惯例 ×2

  // AM `:32-34`
  const deviate = 900;
  set_src(cid, 13, 3000 + deviate); // 屈従 3000 + 逸脱 900
  set_src(cid, 8, 400); // 不潔 = STAIN*40（定值等价）

  // AM `:37-56`：性行動 / 達成感
  const [sei, achieve] = AM_SERVICE_TIERS[Math.min(abl(cid, 16), 5)];
  add_src(cid, 4, sei);
  add_src(cid, 5, achieve);

  // AM `:59-63`：Ｂ快楽（tier2 × ARG:1=70）
  add_src(cid, 17, calc_breast_stimulus(abl(cid, 1), 2, 70));
  // AM `:62-63`：`TALENT:Ｂ性向` → 好みのPLAY。魔王侧取语义最近的「弄乳狂」
  if (tal(cid, 78)) add_src(cid, 17, times(src(cid, 17), 0.5));
}

/** 152 无升格规则。**不是插入系**，故不走 `com_vagina`（那条会置 TFLAG:19 等
 *  阴道插入标记），写成普通入口。 */
async function com152() {
  era.print('双乳间抽插');
  await train_message_b();
  await com_ejac_player_sex();
  source152();
  reverse_same_sex_exp(era_flag.target, era_flag.player);
  reverse_love_exp(era_flag.target);
  game.train.快乐经验 = 1;
  game.train.屈服刻印结算 = 2;
  return 1;
}

/**
 * 152 的可用性 —— 照抄 AM `@COM_ABLE81`（`COMABLE_060_089:242-257`）。
 *
 * AM 的门序：`COMABLE_DEF` 通用 → 谷間露出/半脱可 → **非贫乳且非男性**
 * → 调教者有阴茎 → `COND("指の使用", PLAYER)`。
 * 末项（调教者能用手指）在魔王侧没有对应量，**未实现**并在此注明。
 */
function able152() {
  const cid = era_flag.target;
  const player = era_flag.player;
  if (get('flag:25') & 1) return deny('爱抚系玩法已被关掉'); // 爱抚系滤镜
  if (tq(cid, 55)) return deny('决斗还没打完，不行'); // 决斗中
  if (tq(cid, 90)) return deny('触手调教还没结束'); // 触手调教中
  // 【⑦ DEF-5-03】AM `@COM_ABLE81`（`COMABLE_060_089_セックス.ERB:247`）的**胸部暴露门**：
  //     `SIF CHECK_CLO("谷間露出") + CHECK_CLO("半脱可") == 0 → RETURN 0`
  //   ⇒ 「既不能把乳沟露出来、也不能半脱」时拒。**原先整条省了** ✗ ——
  //   本文件 `:1624` 的注释自己都写着「AM 的门序：`COMABLE_DEF` 通用 → **谷間露出/半脱可** →
  //   非贫乳且非男性」，但代码里只有前后两段。
  //   移植侧的等价物是魔王原版的 `(CFLAG:40 & 6) && FLAG:37`（= 穿着胸罩或上装且服装系统启用），
  //   与 `able138`（`:1478-1482`）、`com-caress.js:3581` 同款写法 —— 保持全库一致的口径。
  //   ⚠ 两作的粒度差异（AM 只拦「鎧且不可露胸」、本作拦任何上装）**是魔王自己的机制**：
  //     `worn & 6` 出自魔王 `COMABLE.ERB:200-201`（`;ブラジャーか上着上を着てるとダメ`），
  //     按决策⑦「机制倾向魔王」**保留不改**（详见 §11.31 第三十三节的裁决记录）。
  if (((era.get(`cflag:${cid}:40`) || 0) & 6) !== 0 && (era.get('flag:37') || 0)) return deny('衣服挡着，先脱掉');
  if (tal(cid, 109) || tal(cid, 116)) return deny('对方胸部太小，夹不住'); // AM `COND("贫乳") → 拒`（普乳以上可用：拦贫乳/绝壁）
  if (tal(cid, 122)) return deny('对方是男人，做不了'); // AM `TALENT:男性 → 拒`
  // 女性魔王（或持有假阳具）亦可执行双乳间抽插/乳沟摩擦
  // ⚠ AM `:255` 还有一道 `COND("指の使用", PLAYER) == 0 → 拒`（**调教者**侧的手部可用性）。
  //   移植侧**无法表达**：`set_restraint` 全库只有 2 个调用点（`com-sm.js:499` 解除 / `:517` 施加），
  //   **都作用于 target**；`tequip:${MASTER}:47` 全库只被读、从未被写
  //   ⇒ 「调教者被拘束」这条路径在移植侧**根本不存在** ⇒ 该门恒真（无物可判）。
  //   与 `DEF-5-05` 的验证者订正同一结论，记档不落。
  return 1;
}

/**
 * 152 的通用口上（译自 AM `@TRAIN_MESSAGE_COM81` 的主干）。
 *
 * **B 系实验室改造分支**：COM152 走的是**乳沟**（外侧向），与 COM138 的乳孔
 * （内侧向）分工不同，故门禁只要求普乳以上（拦 `109 贫乳` / `116 绝壁`）。
 * 但玩家花 20000 点把贫乳改成巨乳之后再来点本命令，若正文仍写「根本包不住」，
 * 就会与门禁自相矛盾——故按 `bust_dev()` 的开发档分三份：巨乳档柱身两端还露在
 * 外面；爆乳档整根吞没、乳肉从两侧裹紧；超乳档连根部都埋进沟里。
 */
async function message_b152() {
  const cid = era_flag.target;
  const t = target_name();
  const p = player_name();
  const rod152 = tal(era_flag.player, 121) || tal(era_flag.player, 122) ? '勃起的阴茎' : has_pband() ? '挺立的假阳具' : '双腿与敏感的秘处';
  const grade = bust_dev(cid);

  if (grade === 3) {
    era.print(
      `${p}将${t}推倒、把${rod152}深深埋进那道被挤开的乳沟里，连根部都吞了进去……`,
    );
    era.print(`沉甸甸的乳肉从两侧把柱身整个裹住、每抽送一次都跟着移位，${t}连呼吸都被打乱。`);
  } else if (grade === 2) {
    era.print(
      `${p}将${t}推倒、把${rod152}整根夹进那对丰满的乳沟之中，毫不留情地抽插摩擦起来……`,
    );
    era.print(`柔软的乳房随着抽送的节奏被压扁又弹回、乳肉从两侧把柱身裹得死紧，${t}只能红着脸承受。`);
  } else {
    era.print(
      `${p}将${t}推倒、把${rod152}夹进那道挤出来的乳沟里，前端还露在外面……`,
    );
    era.print(`柔软的乳房随着抽送的节奏被压扁又弹回、${t}只能红着脸承受。`);
  }
}

// ============================================================
// COM153 胸愛撫させる（AM COMF102）+ COM154 ぱふぱふ（AM COMF104）
// ============================================================
//
// 两条都是 **奉仕系**（对象侍奉），世界观审查判「符合」。
// 号段：AM 的 102/104 与魔王同号（102 肛交触手 / 104 触手凌辱乳头）撞号
// → 落空闲号 153 / 154。
//
// **共用基底 `SOURCE_SERVICE_PLAY`**（`COMF/SOURCE_SERVICE_PLAY.ERB:3-73`）：
// 先按 `ABL:奉仕精神` 取 `性行動/達成感` 基准，再按 `ABL_SERVICE` 档乘算。
//
// **未实现并注明**：`ABL_SERVICE` 的部位系数来自 `ABL:指靈活`（102 的
// 「胸爱抚奉侍」支）与 `BASE:罩杯数/3`（104 的「洗面奶」支），这两个量在
// 魔王侧都没有；另 `SOURCE:0:欲情追加 = CALCF("実行値による欲情追加")`
// 依赖 `TCVAR:奉仕快楽フラグ/嗜虐快楽フラグ/干劲`（魔王与移植侧都没有），
// 故该项整体缺失。三条都在下方逐条标注。

/**
 * AM `SOURCE_SERVICE_PLAY`（`COMF/SOURCE_SERVICE_PLAY.ERB:3-73`）的照搬。
 *
 * ```
 * 性行動/達成感 基准（按 ABL:奉仕精神）：
 *   0    → 200 / 50
 *   1    → 500 / 200
 *   2-5  → 500+(n−1)*100 / 200+(n−1)*50
 *   6-10 → 900+(n−5)*60  / 400+(n−5)*20
 *   else → 1200+(n−10)*30 / 500+(n−10)*10
 * 再按 ABL_SERVICE 档乘算（百分比）：
 *   0-5  → 100 + n*20 ；6-10 → 200+(n−5)*10 ；else → 250+(n−10)*5
 * ```
 *
 * `ABL_SERVICE = ABL:技巧`（AM）+ 部位系数。**部位系数未实现**（见上方说明），
 * 故此处只用 `ABL:12 技巧`，实际值会略低于 AM。
 *
 * @param {number} cid 目标
 */
function service_play_source(cid) {
  const n = abl(cid, 16); // 奉仕精神
  let sei;
  let achieve;
  if (n === 0) {
    sei = 200;
    achieve = 50;
  } else if (n === 1) {
    sei = 500;
    achieve = 200;
  } else if (n <= 5) {
    sei = 500 + (n - 1) * 100;
    achieve = 200 + (n - 1) * 50;
  } else if (n <= 10) {
    sei = 900 + (n - 5) * 60;
    achieve = 400 + (n - 5) * 20;
  } else {
    sei = 1200 + (n - 10) * 30;
    achieve = 500 + (n - 10) * 10;
  }
  const svc = abl(cid, 12); // ABL:技巧
  const rate =
    svc <= 5 ? 100 + svc * 20 : svc <= 10 ? 200 + (svc - 5) * 10 : 250 + (svc - 10) * 5;
  set_src(cid, 4, Math.floor((sei * rate) / 100));
  set_src(cid, 5, Math.floor((achieve * rate) / 100));
}

// ============================================================
// AM `CALCF("実行値による欲情追加")` —— **实行值乘区**（`SETFLAG_EVENT.ERB:5202-5216`）
// ------------------------------------------------------------
// ```erb
// IF TCVAR:奉仕快楽フラグ && TCVAR:嗜虐快楽フラグ
//     LOCAL = 150 * MAX(ABL:奉仕精神, ABL:施虐属性)
// ELSEIF TCVAR:奉仕快楽フラグ
//     LOCAL = 150 * ABL:奉仕精神
// ELSEIF TCVAR:嗜虐快楽フラグ
//     LOCAL = 150 * ABL:施虐属性
// ELSE
//     RETURNF 0
// ENDIF
// ;実行値の量で効果増
// LOCAL = MULTIPLY(LOCAL, 100 + TCVAR:干劲)
// ```
// `MULTIPLY(A, B)` = `A * B / 100`（`TRAIN/FUNCTION.ERB:30733-30773` 的 `#FUNCTION`，
// `B <= 0` 时取 0）⇒ 即 **150 × 对应能力 × (100 + 干劲)%**。
//
// 两个旗标来自 `SETFLAG_EVENT.ERB:1537-1557` 的 `快楽経験判定`：
//   `COMMAND 90 TO 107` ⇒ `奉仕快楽フラグ` **恒 1**；`嗜虐快楽フラグ` 只在
//   `TEQUIP:推倒` 时为 1。本作 153 = AM 102、154 = AM 104，都在 90–107 区间内。
//   `TEQUIP:推倒` → `tequip:{cid}:158`（`com-pushdown.js:15-16`，本作 TEQUIP 下标 = 指令号）。
//
// 落点是 `source:cid:11 欲情追加` → PALAM 欲情（`source-check.js:1202`
// `add_up(5, src(11))`）。AM 里 **24 条指令**共用这一句（65/75/88/90–99/101/102/
// 104–107/120/121/125/126/147），本文件只负责 153/154 两条。
// ============================================================

/** 本作「被推倒」状态位（AM `TEQUIP:推倒`，`com-pushdown.js:15-16`）。 */
const TEQUIP_PUSHED_DOWN = 158;

/**
 * AM `CALCF("実行値による欲情追加")` 的对应物（出处见上）。
 *
 * @param {number} cid 目标
 * @param {boolean} service_pleasure AM `TCVAR:奉仕快楽フラグ`
 * @param {boolean} sadistic_pleasure AM `TCVAR:嗜虐快楽フラグ`
 * @param {number} motivation AM `TCVAR:干劲`
 * @returns {number} 欲情追加的源值
 */
function desire_bonus_source(cid, service_pleasure, sadistic_pleasure, motivation) {
  const zeal = abl(cid, 16); // ABL:奉仕精神
  const sadism = abl(cid, 20); // ABL:施虐属性（本作「抖S气质」）
  let base;
  if (service_pleasure && sadistic_pleasure) base = 150 * Math.max(zeal, sadism);
  else if (service_pleasure) base = 150 * zeal;
  else if (sadistic_pleasure) base = 150 * sadism;
  else return 0;
  if (!base) return 0;
  // AM `MULTIPLY(LOCAL, 100 + TCVAR:干劲)` = `LOCAL * (100 + 干劲) / 100`
  return times(base, (100 + motivation) / 100);
}

/**
 * AM `TCVAR:干劲` 的移植侧取值 —— 即「实行值 − 阈值 + 1」（下限 0）。
 *
 * AM 的链：选中指令时 `@SHOW_COM_ORDER_COM`（`COMORDER.ERB:2-5`）把
 * `COM_ORDER_COM{id}` 的返回值写进 `TCVAR:干劲`，而那条返回的是
 * `@PRINT_COM_ORDER_COM` 的 `RETURN MAX(实行值 - 阈值 + 1, 0)`（`:23`）。
 *
 * 移植侧不落 `TCVAR`，在指令执行时按同一条链重算：`get_value` 给
 * 「实行值」（本作 = `com_order_102()` / `com_order_com_value(104, cid)`），
 * `threshold` 给 AM 那条自己的阈值（102→10、104→40）。
 *
 * **取不到就按 0**：AM 的 `TCVAR:干劲` 未置位时本来就是 0
 * （各指令自己也有 `SIF TCVAR:干劲 == 0` 的缺省判据，如 `COMF102:11`），
 * 且 mock 桩环境里 `com_order` 可能不是真身。
 *
 * @param {number} threshold AM `COM_ORDER_COM{id}` 的阈值
 * @param {() => Promise<number>} get_value 取实行值
 * @returns {Promise<number>}
 */
async function exec_motivation(threshold, get_value) {
  let value;
  try {
    value = await get_value();
  } catch (_) {
    return 0;
  }
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(Math.trunc(value) - threshold + 1, 0)
    : 0;
}

/** COM153：胸愛撫させる（AM `COMF102:43-59`） */
async function source153() {
  const cid = era_flag.target;
  // 体力：AM `COMF102:52` 的 `SOURCE_DOWNBASE_HP, 90` → `SOURCE.ERB:443`
  // `CASE 90 TO 119` → +100。气力按魔王惯例 ×2。
  add_lose(cid, 0, 100);
  add_lose(cid, 1, 200);
  service_play_source(cid);
  // AM：不潔 = COM_ORDER_STAIN("Ｂ","手")*20 + 60 → 魔王无该 helper，取定值等价
  set_src(cid, 8, 60);
  // AM：屈従 300 + 逸脱 100（逸脱并入屈従）
  set_src(cid, 13, 300 + 100);
  // AM `:55`：欲情追加 = CALCF("実行値による欲情追加")（赋值，非累加）
  //   102 ∈ `CASE 90 TO 107` ⇒ 奉仕快楽フラグ恒 1；嗜虐快楽フラグ看 TEQUIP:推倒。
  set_src(
    cid,
    11,
    desire_bonus_source(
      cid,
      true,
      !!tq(cid, TEQUIP_PUSHED_DOWN),
      await exec_motivation(10, com_order_102),
    ),
  );
}

async function com153() {
  const cid = era_flag.target;
  era.print('胸部爱抚侍奉');
  await train_message_b();
  await source153();
  add_src(cid, 17, calc_breast_stimulus(abl(cid, 1), 2, 80) + 300);
  add_src(era_flag.player, 17, calc_breast_stimulus(abl(era_flag.player, 1), 2, 80) + 300);
  reverse_same_sex_exp(cid, era_flag.player);
  reverse_love_exp(cid);
  game.train.快乐经验 = 1;
  game.train.屈服刻印结算 = 1;
  return 1;
}

/**
 * 153 的可用性 —— 照抄 AM `@COM_ABLE102`（`COMABLE_090_119_奉仕.ERB:216-224`）：
 * `COND("無乳", PLAYER)` → 拒（**调教者自己没有胸就不行**，因为这条是被对象
 * 抚摸调教者的胸），另加 `COM_ORDER_COM102` 的顺序门。
 *
 * 魔王侧「调教者无乳」的等价物取 `TALENT:122 男人`（魔王可选性别，男性主角
 * 无胸）；`COM_ORDER` 那种「与其它指令的先后限制」属 AM 的指令顺序系统，
 * 魔王没有，**未实现**。
 */
/**
 * AM `@COM_ORDER_COM102`（`COMF102_胸愛撫させる.ERB:145-194`）的**实行值判定**。
 *
 * ⚠ 这一条**早先被整条漏掉了** —— 当时的判断是「`COM_ORDER_COMxxx` 属 AM 的
 * 指令顺序系统」，**判错了**：它是每条指令**自己的实行值门**，末尾
 * `CALL PRINT_COM_ORDER_COM, LOCALS, ARG, LOCAL, N` 的 N 就是阈值，
 * `RETURN LIMIT(RESULT,0,1)` 直接参与可否判定。
 *
 * AM 原注：「手淫に比べて少し実行しやすい。**保守的だと抵抗がある**が、
 * **奉仕精神や施虐属性があるとハードルが下がる**」
 * —— 即**初次见面、无侍奉精神/抖S气质、又保守或害羞的对象，这条是不可执行的**
 * （操作者实机反馈「初始没亲密度肯定也干不了、很出戏」指的就是这个）。
 *
 * 基座 = 移植侧 `com_order`（`CALL COM_ORDER, ARG` 的对应物）。阈值 **10**。
 *
 * @returns {Promise<number>} 实行值（≥10 可执行）
 */
async function com_order_102() {
  const cid = era_flag.target;
  const { a } = await com_order(0, 0); // AM `CALL COM_ORDER, ARG` → LOCAL = RESULT
  let local = a;
  if (abl(cid, 16)) local += Math.min(abl(cid, 16), 10) * 2; // ABL:奉仕精神
  if (abl(cid, 20)) local += Math.min(abl(cid, 20), 10) * 2; // ABL:施虐属性
  if (tal(cid, 24)) local -= 10; // TALENT:保守的
  if (tal(cid, 35)) local -= 4; // TALENT:害羞
  if (tal(cid, 87)) local += 3; // TALENT:小悪魔
  if (tal(cid, 71)) local -= 1; // TALENT:否定快感
  return local;
}

/**
 * 153 的可用性 —— 照抄 AM `@COM_ABLE102`（`COMABLE_090_119_奉仕.ERB:216-224`）：
 *   `COMABLE_DEF(102)` → `COND("無乳", PLAYER)` → **`COM_ORDER_COM102` ≥ 10**
 *
 * 那条实行值门早先整条漏了（见 `com_order_102` 的注释），已补回。
 */
async function able153() {
  const cid = era_flag.target;
  const player = era_flag.player;
  if (get('flag:25') & 1) return deny('爱抚系玩法已被关掉');
  if (tq(cid, 55)) return deny('决斗还没打完，不行');
  if (tq(cid, 89)) return deny('兽奸调教还在进行');
  if (tal(player, 122) || tal(player, 116)) return deny('你没有胸，做不了'); // AM `COND("無乳", PLAYER) → 拒`（拦男性/绝壁）
  if ((await com_order_102()) < 10) return deny('她还不够听话，不肯做'); // AM `COM_ORDER_COM102`，阈值 10
  return 1;
}

/**
 * 153 的口上。
 *
 * ⚠ **内容更正**：早先写的是「命令…用**手掌**揉弄**自己的**胸口」——
 * 那与来源对不上。AM `COMF102_胸愛撫させる` 是**让她用胸部侍奉调教者**
 * （`ABL_SERVICE` 的 `＋BASE:罩杯数/3` 系数正是挂在「乳交／洗面奶」这一支，
 * 见 `SOURCE_SERVICE_PLAY.ERB:3-73`），不是自摸。本版按来源改写。
 *
 * 与 154 的分工：153 是**乳房贴着调教者身体搓弄**，154 是**把脸埋进乳房**。
 */
async function message_b153() {
  const t = target_name();
  const p = player_name();
  era.print(`${p}命${t}用胸口来侍奉、${t}只好红着脸俯下身、把柔软的双乳压了上去……`);
  era.print(`绵软的触感贴着${p}的身体缓缓滑动、${t}笨拙地模仿着交合的动作来回蹭着。`);
}

/** COM154：ぱふぱふ（AM `COMF104:45-73`） */
async function source154() {
  const cid = era_flag.target;
  // 体力：AM `COMF104:55` 的 `SOURCE_DOWNBASE_HP, 104` → `SOURCE.ERB:437`
  // `CASE TNUM("洗面奶")` → +50。气力按魔王惯例 ×2。
  add_lose(cid, 0, 50);
  add_lose(cid, 1, 100);
  service_play_source(cid);
  // AM `:58-65`：逸脱 200；巨乳 −200、貧乳 +400
  let deviate = 200;
  if (tal(cid, 110)) deviate -= 200;
  if (tal(cid, 109)) deviate += 400;
  set_src(cid, 13, deviate);
  // AM `:68`：Ｂ快楽 = CALCF("Ｂ刺激", 2, 80)
  add_src(cid, 17, calc_breast_stimulus(abl(cid, 1), 2, 80));
  if (tal(cid, 78)) add_src(cid, 17, times(src(cid, 17), 0.5)); // Ｂ性向
  // AM `:57`：欲情追加 = CALCF("実行値による欲情追加")（赋值，非累加）
  //   104 ∈ `CASE 90 TO 107` ⇒ 奉仕快楽フラグ恒 1；嗜虐快楽フラグ看 TEQUIP:推倒。
  //   阈值 40 = AM `COMF104:228`（`com-order-com.js` 的门 104 同源）。
  set_src(
    cid,
    11,
    desire_bonus_source(
      cid,
      true,
      !!tq(cid, TEQUIP_PUSHED_DOWN),
      await exec_motivation(40, () => com_order_com_value(104, cid)),
    ),
  );
}

async function com154() {
  const cid = era_flag.target;
  era.print('洗面奶');
  await train_message_b();
  await source154();
  reverse_same_sex_exp(cid, era_flag.player);
  reverse_love_exp(cid);
  game.train.快乐经验 = 1;
  game.train.屈服刻印结算 = 1;
  return 1;
}

/**
 * 154 的可用性 —— 照抄 AM `@COM_ABLE104`（`COMABLE_090_119_奉仕.ERB:230-241`）：
 * 对象非男性 + 谷間露出/半脱可，另加 `COM_ORDER_COM104`（同上，未实现）。
 */
async function able154() {
  const cid = era_flag.target;
  if (get('flag:25') & 1) return deny('爱抚系玩法已被关掉');
  if (tq(cid, 55)) return deny('决斗还没打完，不行');
  if (tq(cid, 89)) return deny('兽奸调教还在进行');
  if (tal(cid, 122)) return deny('对方是男人，做不了'); // AM `TALENT:男性 → 拒`
  if (tal(cid, 109) || tal(cid, 116)) return deny('对方胸部太小，埋不住'); // 普乳以上可用（拦贫乳/绝壁）
  // ⚠ 2026-10-18 补（拍板乙B）：AM `@COM_ABLE104`（`COMABLE_090_119_奉仕.ERB:230-241`）的**胸部着装门**
  //   `:237-238 SIF CHECK_CLO("谷間露出") + CHECK_CLO("半脱可") == 0 → RETURN 0`
  //   （=「既露不出乳沟、也不能半脱」时拒）—— 本条原先**整道漏了** ✗，
  //   而同族的 `able138`（`:1558-1562`）与 `able152`（`:1733-1743`）都写了同一个等价物。
  //   移植侧等价物 = 魔王原版的 `(CFLAG:40 & 6) && FLAG:37`（穿着胸罩或上装且服装系统启用），
  //   口径与 `able138` / `able152` / `com-caress.js:3581` **逐字一致**（本作无 CHECK_CLO 粒度 ⇒
  //   拦任何上装，粒度差异是魔王自己的机制，见 `able152` 的裁决记录，保留不改）。
  if (((era.get(`cflag:${cid}:40`) || 0) & 6) !== 0 && (era.get('flag:37') || 0)) return deny('衣服挡着，先脱掉');
  // AM `@COM_ORDER_COM104`（阈值 40）【2026-10-23 操作者口径】**挪到执行前**
  //   （`exec-value-extra.js` 的 `154: 104`）：菜单不再灰、点下去打算式。
  return 1;
}

/**
 * 154 的口上。原审查判「需改造」的点是**删掉拥抱/撒娇措辞** ——
 * 故这里只写「用胸把脸埋住」的动作，不带任何亲昵互动。
 *
 * **B 系实验室改造分支**：与 COM152 同一门禁（普乳以上，拦 `109` / `116`），
 * 同样存在「改造后仍写胸太小」的矛盾，故按 `bust_dev()` 的开发档分三份：
 * 巨乳档还留着透气的缝；爆乳档缝隙只剩一线、呼吸闷在乳肉里；超乳档整张脸
 * 陷到底、几乎听不见声音。
 */
async function message_b154() {
  const cid = era_flag.target;
  const t = target_name();
  const p = player_name();
  const grade = bust_dev(cid);

  if (grade === 3) {
    era.print(`${p}命令${t}用那对乳房把自己的脸整个埋住、一路陷到底，只留下几乎听不见的呼吸声……`);
    era.print(`乳肉从四面八方压上来、${t}连动一下都不敢。`);
  } else if (grade === 2) {
    era.print(`${p}命令${t}用那对乳房把自己的脸整个埋住，闷闷的呼吸声从乳肉之间漏出来……`);
    era.print(`她把胸脯往前压、缝隙只剩一线。`);
  } else {
    era.print(`${p}命令${t}用那对乳房把自己的脸整个埋住，只留下闷闷的呼吸声……`);
    era.print(`她把胸脯往前送、还留着一点透气的缝隙。`);
  }
}

// —— able20–29：按 guard 顺序逐条保留 ——

const has_pband = () => get('item:4') !== 0;
const has_mat = () => get('item:13') !== 0 || get('noitem:0') !== 0;
const male_monster = () => [1, 7, 8, 10, 12].includes(e_get(307));
const clothes = (cid) => get(`cflag:${cid}:40`);
const special_clothes = (cid) => get(`cflag:${cid}:42`);
const clothing_guard = (cid) =>
  (clothes(cid) & 17) !== 0 && get('flag:37') !== 0;
const diaper_guard = (cid) =>
  special_clothes(cid) === 69 &&
  (clothes(cid) & 64) !== 0 &&
  get('flag:37') !== 0;
const belt_guard = (cid) =>
  special_clothes(cid) === 79 &&
  (clothes(cid) & 64) !== 0 &&
  get('flag:37') !== 0;
const zuko_guard = (cid) =>
  special_clothes(cid) === 11 &&
  (clothes(cid) & 64) !== 0 &&
  get('flag:37') !== 0;

function assi_v_guard(cid, threshold) {
  return (
    below(cid, 3, 2) &&
    era_flag.assiplay &&
    (abl(era_flag.assi, 10) <= threshold ||
      abl(era_flag.assi, 22) <= threshold) &&
    !tal(era_flag.assi, 83)
  );
}

function assi_a_guard(cid, threshold) {
  return (
    anal_wet_below(cid, 2) &&
    era_flag.assiplay &&
    (abl(era_flag.assi, 10) <= threshold ||
      abl(era_flag.assi, 22) <= threshold) &&
    !tal(era_flag.assi, 83)
  );
}

function assi_virgin_guard(cid) {
  return (
    exp(cid, 0) === 0 &&
    era_flag.assiplay &&
    (abl(era_flag.assi, 10) <= 4 || abl(era_flag.assi, 22) <= 4) &&
    !tal(era_flag.assi, 83)
  );
}

function able20() {
  const cid = era_flag.target;
  const player = era_flag.player;
  if (get('flag:25') & 4) return deny('私处类玩法已被关掉');
  if (tq(cid, 11)) return deny('还塞着震动器，做不了');
  if (tq(cid, 55)) return deny('决斗还没打完，不行');
  if (tal(cid, 122)) return deny('对方是男人，做不了');
  if (tal(cid, 135) && !tal(player, 83)) return deny('对方未熟，调教者不够狠');
  if (!tal(player, 121) && !tal(player, 122) && !has_pband()) return deny('调教者得是男性或有假阳具');
  if (assi_virgin_guard(cid)) return deny('帮手不够熟练，没法破处');
  if (assi_v_guard(cid, 3)) return deny('太干，帮手也不够熟练');
  if (tq(cid, 90)) return deny('触手调教还没结束');
  if (tq(cid, 89)) return deny('兽奸调教还在进行');
  if (tq(cid, 88) && !male_monster()) return deny('使役调教还在进行');
  if (tq(cid, 58) && !has_mat()) return deny('浴室里没垫子，不行');
  // 【2026-10-21 服装 Phase 1】四条分散的服装门（clothing/diaper/belt/zuko）
  //   收进统一判定 `can_reach`：裙放行（可掀），裤/连体/尿布/玩偶装/贞操带
  //   各给各的理由。理由文案与改造前一致，只有「裤」从「内裤挡着」改成
  //   「裤子挡着」（内裤现在会被就地褪下，不再拒）。
  const reach = can_reach(cid, 'V');
  if (!reach.ok) return deny(reach.reason);
  if (tal(cid, 273)) return deny('贞操被魔法封住了');
  return 1;
}

function able21() {
  const cid = era_flag.target;
  const player = era_flag.player;
  if (get('flag:25') & 4) return deny('私处类玩法已被关掉');
  if (tq(cid, 11)) return deny('还塞着震动器，做不了');
  if (tal(cid, 122)) return deny('对方是男人，做不了');
  if (tal(cid, 135) && !tal(player, 83)) return deny('对方未熟，调教者不够狠');
  if (!tal(player, 121) && !tal(player, 122) && !has_pband() && !tq(cid, 89))
    return deny('调教者得是男性或有假阳具');
  if (assi_virgin_guard(cid)) return deny('帮手不够熟练，没法破处');
  if (assi_v_guard(cid, 3)) return deny('太干，帮手也不够熟练');
  if (tq(cid, 90)) return deny('触手调教还没结束');
  if (tq(cid, 88) && !male_monster()) return deny('使役调教还在进行');
  if (tq(cid, 55)) return deny('决斗还没打完，不行');
  if (tq(cid, 58) && !has_mat()) return deny('浴室里没垫子，不行');
  // 【2026-10-21 服装 Phase 1】四条分散的服装门（clothing/diaper/belt/zuko）
  //   收进统一判定 `can_reach`：裙放行（可掀），裤/连体/尿布/玩偶装/贞操带
  //   各给各的理由。理由文案与改造前一致，只有「裤」从「内裤挡着」改成
  //   「裤子挡着」（内裤现在会被就地褪下，不再拒）。
  const reach = can_reach(cid, 'V');
  if (!reach.ok) return deny(reach.reason);
  if (tal(cid, 273)) return deny('贞操被魔法封住了');
  return 1;
}

function able22_or_23() {
  const cid = era_flag.target;
  const player = era_flag.player;
  if (get('flag:25') & 4) return deny('私处类玩法已被关掉');
  // 【2026-11-09 修】原先这里是 `if (exp(cid, 0) === 0) return deny('对方还是处女，做不了')`
  //   —— 判据是**私处经验**而不是【处女】素质，且把「对面/背面座位」这两条 V 体位挡在
  //   处女之外，与同族的 20/21（正常位/背后位）自相矛盾：处女能插 20/21，却不能插 22/23。
  //   原版 `COMABLE.ERB` 里 22/23 **没有** `@COM_ABLE22/23`（只有 20/21 有独立门，22/23
  //   复用），这条是本移植侧自己加的；报文又写成「还是处女」，被玩家读成「私处封印没解开」。
  //   ⇒ 删掉，门与 20/21 同口径（男人/未熟/道具/拘束/服装/贞操封印）。
  if (tq(cid, 11)) return deny('还塞着震动器，做不了');
  if (tal(cid, 122)) return deny('对方是男人，做不了');
  if (tal(cid, 135) && !tal(player, 83)) return deny('对方未熟，调教者不够狠');
  if (tq(cid, 58) && !has_mat()) return deny('浴室里没垫子，不行');
  if (tq(cid, 90)) return deny('触手调教还没结束');
  if (tq(cid, 89)) return deny('兽奸调教还在进行');
  if (tq(cid, 88) && !male_monster()) return deny('使役调教还在进行');
  if (tq(cid, 55)) return deny('决斗还没打完，不行');
  if (!tal(player, 121) && !tal(player, 122) && !has_pband()) return deny('调教者得是男性或有假阳具');
  if (assi_virgin_guard(cid)) return deny('帮手不够熟练，没法破处');
  if (assi_v_guard(cid, 3)) return deny('太干，帮手也不够熟练');
  // 【2026-10-21 服装 Phase 1】四条分散的服装门（clothing/diaper/belt/zuko）
  //   收进统一判定 `can_reach`：裙放行（可掀），裤/连体/尿布/玩偶装/贞操带
  //   各给各的理由。理由文案与改造前一致，只有「裤」从「内裤挡着」改成
  //   「裤子挡着」（内裤现在会被就地褪下，不再拒）。
  const reach = can_reach(cid, 'V');
  if (!reach.ok) return deny(reach.reason);
  if (tal(cid, 273)) return deny('贞操被魔法封住了');
  return 1;
}

function able24() {
  const cid = era_flag.target;
  const player = era_flag.player;
  if (get('flag:25') & 4) return deny('私处类玩法已被关掉');
  if (passout_state.get() > 0) return deny('对方已经昏过去了');
  if (tq(cid, 55)) return deny('决斗还没打完，不行');
  if (!tal(cid, 121) && !tal(cid, 122) && !has_pband()) return deny('对方没长那根，也没假阳具');
  if (tal(player, 122)) return deny('你是男人，用不着逆强奸');
  if (tq(cid, 90)) return deny('触手调教还没结束');
  if (tq(cid, 88)) return deny('使役调教还在进行');
  if (tq(cid, 89)) return deny('兽奸调教还在进行');
  if (tq(cid, 58) && !has_mat()) return deny('浴室里没垫子，不行');
  // 【2026-10-22 统装检查】旧四道分散门（clothing/diaper/belt/zuko_guard）→ 统一 can_reach。
  //   口径见 cloth-query.js：内裤可褪、裙可掀；裤/连体/尿布/玩偶装/贞操带各给各的理由。
  {
    const reach = can_reach(cid, 'V');
    if (!reach.ok) return deny(reach.reason);
  }
  return 1;
}

function able25() {
  const cid = era_flag.target;
  if (get('flag:25') & 8) return deny('肛门类玩法已被关掉');
  if (passout_state.get() > 0) return deny('对方已经昏过去了');
  if (tq(cid, 55)) return deny('决斗还没打完，不行');
  if (!tal(cid, 121) && !tal(cid, 122) && !has_pband()) return deny('对方没长那根，也没假阳具');
  if (tq(cid, 90)) return deny('触手调教还没结束');
  if (tq(cid, 88)) return deny('使役调教还在进行');
  if (tq(cid, 89)) return deny('兽奸调教还在进行');
  if (tq(cid, 58) && !has_mat()) return deny('浴室里没垫子，不行');
  // 【2026-10-22 统装检查】旧四道分散门（clothing/diaper/belt/zuko_guard）→ 统一 can_reach。
  //   口径见 cloth-query.js：内裤可褪、裙可掀；裤/连体/尿布/玩偶装/贞操带各给各的理由。
  {
    const reach = can_reach(cid, 'A');
    if (!reach.ok) return deny(reach.reason);
  }
  return 1;
}

function able26() {
  const cid = era_flag.target;
  const player = era_flag.player;
  if (get('flag:25') & 8) return deny('肛门类玩法已被关掉');
  if (tq(cid, 13)) return deny('后穴里还塞着振动器');
  if (tq(cid, 19)) return deny('后穴里还塞着肛珠');
  if (tq(cid, 46)) return deny('还在灌肠，做不了');
  if (tq(cid, 49)) return deny('还通着电极，做不了');
  // ⚠ 2026-10-18 补（拍板乙B）：`@USE_A` 的**对外互斥**。AM `COMABLE_DEF.ERB:152-158`
  //   （`CASE 70 TO 79` Ａ挿入指令）的 `:158 SIF USE_A() == 0 || TEQUIP:PLAYER:导管 → RETURNF 1`；
  //   `@USE_A`（`TRAIN/FUNCTION_COM.ERB:4209-4213`）在**装着肛用振动棒 / 肛塞**时对
  //   非自身的调用一律返回 0 ⇒ 装着期间其它 A 系指令全被拒。本条（26 Ａ正常位肛交 ← AM 70）
  //   原先**只有 13/19/46/49 四件**、漏了这一对 ✗（同款已落在 `com-caress.js:3837` 舐肛 9、
  //   `com-sm.js:1802` 浣腸 46）。27/137/28/29（同属 `CASE 70 TO 79`）一并补。
  if (tq(cid, 164) || tq(cid, 165)) return deny('里面塞着肛用玩具'); // USE_A：装着 A 系道具时其它 A 系指令全拒
  if (exp(cid, 1) < 10) return deny('肛门经验还差得远');
  if (!tal(player, 121) && !tal(player, 122) && !has_pband()) return deny('调教者得是男性或有假阳具');
  if (assi_a_guard(cid, 3)) return deny('太干，帮手也不够熟练');
  if (tq(cid, 90)) return deny('触手调教还没结束');
  if (tq(cid, 89)) return deny('兽奸调教还在进行');
  if (tq(cid, 88) && !male_monster()) return deny('使役调教还在进行');
  if (tq(cid, 55)) return deny('决斗还没打完，不行');
  if (tq(cid, 58) && !has_mat()) return deny('浴室里没垫子，不行');
  // 【2026-10-22 统装检查】旧四道分散门（clothing/diaper/belt/zuko_guard）→ 统一 can_reach。
  //   口径见 cloth-query.js：内裤可褪、裙可掀；裤/连体/尿布/玩偶装/贞操带各给各的理由。
  {
    const reach = can_reach(cid, 'A');
    if (!reach.ok) return deny(reach.reason);
  }
  return 1;
}

function able27() {
  const cid = era_flag.target;
  const player = era_flag.player;
  if (get('flag:25') & 8) return deny('肛门类玩法已被关掉');
  if (tq(cid, 13)) return deny('后穴里还塞着振动器');
  if (tq(cid, 19)) return deny('后穴里还塞着肛珠');
  if (tq(cid, 46)) return deny('还在灌肠，做不了');
  if (tq(cid, 49)) return deny('还通着电极，做不了');
  // ⚠ 2026-10-18 补（拍板乙B）：`@USE_A` 对外互斥（AM `COMABLE_DEF.ERB:158` 的
  //   `CASE 70 TO 79` + `FUNCTION_COM.ERB:4209-4213`）—— 装着 164/165 时其它 A 系全拒。
  //   解释与 AM 出处见 `able26` 同一段注释。
  if (tq(cid, 164) || tq(cid, 165)) return deny('里面塞着肛用玩具'); // USE_A：装着 A 系道具时其它 A 系指令全拒
  if (!tal(player, 121) && !tal(player, 122) && !has_pband() && !tq(cid, 89))
    return deny('调教者得是男性或有假阳具');
  if (assi_a_guard(cid, 4)) return deny('太干，帮手也不够熟练');
  if (exp(cid, 1) < 10) return deny('肛门经验还差得远');
  if (tq(cid, 90)) return deny('触手调教还没结束');
  if (tq(cid, 88) && !male_monster()) return deny('使役调教还在进行');
  if (tq(cid, 55)) return deny('决斗还没打完，不行');
  if (tq(cid, 58) && !has_mat()) return deny('浴室里没垫子，不行');
  // 【2026-10-22 统装检查】旧四道分散门（clothing/diaper/belt/zuko_guard）→ 统一 can_reach。
  //   口径见 cloth-query.js：内裤可褪、裙可掀；裤/连体/尿布/玩偶装/贞操带各给各的理由。
  {
    const reach = can_reach(cid, 'A');
    if (!reach.ok) return deny(reach.reason);
  }
  return 1;
}

function able28_or_29() {
  const cid = era_flag.target;
  const player = era_flag.player;
  if (get('flag:25') & 8) return deny('肛门类玩法已被关掉');
  if (tq(cid, 13)) return deny('后穴里还塞着振动器');
  if (tq(cid, 19)) return deny('后穴里还塞着肛珠');
  if (tq(cid, 46)) return deny('还在灌肠，做不了');
  if (tq(cid, 49)) return deny('还通着电极，做不了');
  // ⚠ 2026-10-18 补（拍板乙B）：`@USE_A` 对外互斥（AM `COMABLE_DEF.ERB:158` 的
  //   `CASE 70 TO 79` + `FUNCTION_COM.ERB:4209-4213`）—— 装着 164/165 时其它 A 系全拒。
  //   解释与 AM 出处见 `able26` 同一段注释。
  if (tq(cid, 164) || tq(cid, 165)) return deny('里面塞着肛用玩具'); // USE_A：装着 A 系道具时其它 A 系指令全拒
  if (exp(cid, 1) < 10) return deny('肛门经验还差得远');
  if (tq(cid, 58) && !has_mat()) return deny('浴室里没垫子，不行');
  if (tq(cid, 90)) return deny('触手调教还没结束');
  if (tq(cid, 89)) return deny('兽奸调教还在进行');
  if (tq(cid, 88) && !male_monster()) return deny('使役调教还在进行');
  if (tq(cid, 55)) return deny('决斗还没打完，不行');
  if (!tal(player, 121) && !tal(player, 122) && !has_pband()) return deny('调教者得是男性或有假阳具');
  if (assi_a_guard(cid, 3)) return deny('太干，帮手也不够熟练');
  // 【2026-10-22 统装检查】旧四道分散门（clothing/diaper/belt/zuko_guard）→ 统一 can_reach。
  //   口径见 cloth-query.js：内裤可褪、裙可掀；裤/连体/尿布/玩偶装/贞操带各给各的理由。
  {
    const reach = can_reach(cid, 'A');
    if (!reach.ok) return deny(reach.reason);
  }
  return 1;
}

// —— get_adv_com CASE 20/21/22/23/26/27 ——

async function try_3p(previous, switch_previous) {
  if (era_flag.prevcom === 64) {
    if ((await com_able_family.call(64, { whenMissing: 1 })) === 1) {
      set('tflag:42', 1);
      return 64;
    }
  } else if (switched_trainer() && switch_previous.includes(era_flag.prevcom)) {
    if ((await com_able_family.call(64, { whenMissing: 1 })) === 1) return 64;
  }
  return previous;
}

// 【2026-10-23 操作者拍板 B】**取消 20-23 → 120/121 的自动升格**。
//   原实现：连续两回合同一体位 + 技巧>2 + 同调教者，按「欲情×rand + rand×Ｖ感觉」
//   与阈值比大小，**随机**挑 120 或 121 —— 玩家没法指定要哪一个。
//   AM 的实际做法是 66/67 作为两条**独立菜单条目**（`@COM_ABLE66/67` 只要求
//   `INSERT("Ｖ挿入")`），玩家自己挑。所以这里整段删除，120/121 已转正为可直选
//   指令（`TrainCommand.yml` / `DECLARED_TRAIN_IDS` / `TRAIN_MENU_ORDER`）。
//   顺带移除了往 `flag:71` 写「系列*1000+号」的缓存 —— 那个号是
//   `game.train.自由调教跳转`（AM `FLAG:71`），两边含义本来就冲突。

adv_com_family.register(20, async (rand) => {
  // CASE 20：SP 分支 RETURN 130 先于 TFLAG:42 = 0，命中时保留旧值。
  const prev2 = get('tflag:59');
  const prev = era_flag.prevcom;
  // `(TFLAG:59==128 && PREVCOM==129) || (TFLAG:59==129 &&
  // PREVCOM==128) || TFLAG:59==130 && (PREVCOM==128 || PREVCOM==129)` 同层
  // 混写：&& 与 || 同优先级、左结合，读作
  // `((…128…) || (…129…) || TFLAG:59==130) && PREVCOM ∈ {128,129}`。
  // 前两个分支本身已含 PREVCOM ∈ {128,129}，故左结合与 C 式「&& 优先」在此
  // 一切取值上同值，保留上式的显式括号结构（#517）。
  if (
    same_trainer() &&
    ((prev2 === 128 && prev === 129) ||
      (prev2 === 129 && prev === 128) ||
      (prev2 === 130 && (prev === 128 || prev === 129)))
  ) {
    if ((await com_able_family.call(130, { whenMissing: 1 })) === 1) return 130;
  }
  set('tflag:42', 0);
  const triplet = await try_3p(20, [27, 31, 80]);
  if (triplet !== 20) return triplet;
  return 20; // B 之后不再升格到 120/121（它们是独立指令）
});

adv_com_family.register(21, async (rand) => {
  // CASE 21：SP 分支 RETURN 134 先于 TFLAG:42 = 0，命中时保留旧值。
  const prev2 = get('tflag:59');
  const prev = era_flag.prevcom;
  if (same_trainer() && [131, 132, 134].includes(prev2) && prev === 133) {
    if ((await com_able_family.call(134, { whenMissing: 1 })) === 1) return 134;
  }
  set('tflag:42', 0);
  const triplet = await try_3p(21, [27, 31, 80]);
  if (triplet !== 21) return triplet;
  return 21; // 同上
});

adv_com_family.register(22, async (rand) => {
  return 22; // 同上
});
adv_com_family.register(23, async (rand) => {
  return 23; // 同上
});
adv_com_family.register(26, async () => {
  set('tflag:42', 0);
  return try_3p(26, [31, 80]);
});
adv_com_family.register(27, async () => {
  set('tflag:42', 0);
  return try_3p(27, [20, 21, 31, 80]);
});

// —— TRAIN_MESSAGE_B：体位进入描写 ——

function vagina_phrase(cid, possessive = false) {
  let text = '';
  if (exp(cid, 0) === 0) text += '未经人事的';
  else if (!below(cid, 3, 4)) text += '湿漉漉的';
  text += tal(cid, 132) ? '幼女的阴部' : '阴部';
  return possessive ? `的${text}` : text;
}

function anal_phrase(cid) {
  let text = '';
  if (abl(cid, 3) >= 3) text += '对充分开发的';
  if (!anal_wet_below(cid, 4)) text += '充满粘液的';
  return `${text}肛门`;
}

/** 死斗场 COM21 的用词与普通阴部描述不同，不能共用 vagina_phrase。 */
function arena_vagina_phrase(cid) {
  let text = '';
  if (exp(cid, 0) === 0) text += '未经人事的';
  else if (!below(cid, 3, 4)) text += '湿透了的';
  return `${text}${tal(cid, 132) ? '幼女的阴部' : '肉壶'}`;
}

function continuous_same(direct, historic, prev) {
  return (
    get('tflag:60') !== 0 &&
    (direct.includes(prev) ||
      (historic.includes(get('tflag:59')) && [120, 121].includes(prev))) &&
    same_trainer()
  );
}
function retain_virgin_blood() {
  if (get('tflag:31')) set('tflag:31', 2);
}

/**
 * 魔王五档特征（talent:player:318）与 [3] 娇小体型分支（talent:player:100）在各体位下的专属反差描写。
 * @param {number} cid 目标角色 ID
 * @param {number} player 调教者 ID
 * @param {'rear'|'face_seat'|'back_seat'|'reverse_ride'|'anal_norm'|'anal_rear'|'anal_seat'} mode
 */
function emit_position_stature_and_shape_flavor(cid, player, mode) {
  const has_rod = !!(tal(player, 121) || tal(player, 122));
  const shape = has_rod ? tal(player, 318) : 0;
  const fallen = !!(tal(cid, 85) || tal(cid, 76));
  const t_name = target_name();
  const p_name = player_name();

  let scene = null;
  if (mode === 'reverse_ride') scene = 'reverse_ride';
  else if (mode === 'anal_norm') scene = 'anal_norm';
  else if (mode === 'face_seat' || mode === 'back_seat' || mode === 'anal_seat') scene = 'seat';
  else if (mode === 'rear' || mode === 'anal_rear') scene = 'rear';

  if (scene && emit_stature_flavor(scene, player, cid, { p_name, t_name, fallen, shape })) {
    return;
  }

  if (mode === 'reverse_ride') return;
  if ((shape === 1 || shape === 4) && tal(cid, 100)) {
    era.print(
      `远超娇小身躯承受极限的硕大轮廓，在${t_name}紧致的内壁间寸寸撑开，连平坦的小腹都浮现出清晰的顶撞弧度……`,
    );
  } else if (shape === 2 && fallen && (mode === 'face_seat' || mode === 'back_seat')) {
    era.print(
      `紧贴着拥抱的体位让${p_name}虽小巧却滚烫坚挺的前端死死抵住敏感浅层研磨，惹得${t_name}怜爱而又酥麻地连连轻颤……`,
    );
  } else if (shape === 3 && (mode === 'rear' || mode === 'face_seat')) {
    era.print(
      `在湿热内壁的紧密包裹下，${p_name}半掩在皮褶下的高敏冠首彻底翻出，每一次刮擦都带起双倍的战栗……`,
    );
  }
}

async function message_b20() {
  const cid = era_flag.target;
  const player = era_flag.player;
  const prev = era_flag.prevcom;
  if (tq(cid, 88)) {
    era.print(
      `${monster_name(e_get(300))}的性器从正面贯穿了${target_name()}的阴部……`,
    );
  } else if (continuous_same([20, 128, 129], [20, 128, 129, 130], prev)) {
    if (is_resisting(cid)) {
      era.print(
        `${player_name()}保持着插入的姿态，再次按住${target_name()}紧绷的腰肢挺动起来……`,
      );
    } else if (tal(player, 121) || tal(player, 122)) {
      era.print(`${target_name()}十分享受私处里的感觉、再次开始扭动腰肢……`);
    } else {
      era.print(
        `${target_name()}十分享受私处里的感觉、保持着插入、再次开始扭动腰肢……`,
      );
    }
    retain_virgin_blood();
  } else if (
    continuous_same(
      [21, 22, 23, 34, 131, 132, 133, 134],
      [21, 22, 23, 34, 131, 132, 133, 134],
      prev,
    )
  ) {
    era.print(
      `${player_name()}的阴茎让${target_name()}娇喘不已、保持着插入、${target_name()}仰面躺下、再次开始扭动腰肢……`,
    );
    retain_virgin_blood();
  } else {
    const shape = tal(player, 121) || tal(player, 122) ? tal(player, 318) : 0;
    const shape_prefix =
      shape === 1
        ? '挺动着粗硕雄伟的巨根、'
        : shape === 2
          ? '挺动着前端包覆嫩皮的小巧阴茎、'
          : shape === 3
            ? '挺动着冠首从包皮间翻出的滚烫阴茎、'
            : shape === 4
              ? '挺动着凌驾常理的魔物级马阴茎、'
              : '';
    const tool =
      !tal(player, 121) && !tal(player, 122)
        ? '在自己的腰间装上了假阳具、'
        : shape_prefix;
    era.print(
      `${player_name()}${tool}贯穿了${target_name()}的${
        tal(cid, 132) ? '幼女阴部' : vagina_phrase(cid)
      }……`,
    );
    const fallen = !!(tal(cid, 85) || tal(cid, 76));
    const emitted_norm = emit_stature_flavor('norm', player, cid, {
      p_name: player_name(),
      t_name: target_name(),
      fallen,
      shape,
    });
    if (!emitted_norm && (shape === 1 || shape === 4) && tal(cid, 100)) {
      era.print(
        `远超娇小身躯承受极限的硕大轮廓，将${target_name()}平坦的小腹顶出了清晰可见的隆起弧度……`,
      );
    }
  }
}

function arena_vagina_message() {
  const code = get('tflag:400');
  if (code === 201) {
    const as_name = chara_callname(era_flag.assi);
    const tool =
      tal(era_flag.assi, 121) || tal(era_flag.assi, 122)
        ? '用阴茎'
        : has_pband()
          ? '用假阳具'
          : '';
    era.print(
      `${as_name}兴奋地抓住倒下了的${target_name()}的腰、${tool}强行插入了私处……`,
    );
  } else if (code === 202)
    era.print(
      `倒下了的${target_name()}被最下层居民抱着腰，被充满污垢的阴茎强行插入了私处……`,
    );
  else if (code === 203) {
    era.print(`企图逃跑的${target_name()}被抓了回来。`);
    era.print(`被绑着的${target_name()}被一只发霉的狗从后面用阴茎插入了私处……`);
  } else if (code === 204)
    era.print(
      `倒下了的${target_name()}的屁股被兽人抱着，用长满瘤子的丑陋阴茎强行插入了私处……`,
    );
  else if (code === 205) {
    era.print(`企图逃跑的${target_name()}被抓了回来。`);
    era.print(
      `被绑着的${target_name()}被一只腐烂的猪用带着腐汁把阴茎插入了私处……`,
    );
  } else if (code === 206)
    era.print(`巨魔那自傲的巨大阴茎勃起了、${target_name()}、请自求多福……`);
}

async function message_b21() {
  const cid = era_flag.target;
  const player = era_flag.player;
  const prev = era_flag.prevcom;
  if (tq(cid, 55)) {
    arena_vagina_message();
  }
  if (get('tflag:60') && prev === 21 && tq(cid, 89)) {
    era.print(`狗让${target_name()}的屁股紧贴着自己的下体、持续挺动着腰……`);
    if (abl(cid, 39) >= 3 && palam(cid, 5) > PALAMLV[4])
      era.print(`${target_name()}根据狗的动作、扭动腰肢熟练地配合着……`);
    retain_virgin_blood();
  } else if (tq(cid, 89)) {
    era.print(
      `听从${player_name()}的指令、流浪狗从后压倒了${target_name()}的身体、${vagina_phrase(cid)}被鼓胀发红的野兽阴茎插到了最深处……`,
    );
  } else if (tq(cid, 55) && era_flag.assi !== player) {
    if (get('tflag:400') === 206) {
      era.print(`巨魔用双手抓住${target_name()}、将她的身体上下剧烈套弄着、`);
      era.print(`${target_name()}口吐白沫、四肢无力、被做得筋疲力尽了。`);
    } else {
      era.print(
        `怪物压倒了${target_name()}、对${arena_vagina_phrase(cid)}疯狂地凌辱着……`,
      );
    }
  } else if (tq(cid, 88)) {
    era.print(
      `${monster_name(e_get(300))}的性器从后方贯穿了${target_name()}的阴部……`,
    );
  } else if (
    continuous_same([21, 131, 132, 133], [21, 131, 132, 133, 134], prev)
  ) {
    era.print(
      is_resisting(cid)
        ? `${player_name()}保持着从后方插入的姿势，扣住${target_name()}发僵的腰胯继续抽送起来……`
        : tal(player, 119) || tal(player, 121) || tal(player, 122)
          ? `${target_name()}享受着私处里的感觉，再次开始扭动腰肢了……`
          : `${target_name()}保持着插入、再次开始扭动腰肢了……`,
    );
    retain_virgin_blood();
  } else if (
    continuous_same(
      [20, 22, 23, 34, 128, 129, 130],
      [20, 22, 23, 34, 128, 129, 130],
      prev,
    )
  ) {
    era.print(`保持着插入、${target_name()}向后转身、再次开始扭动腰肢了……`);
    retain_virgin_blood();
  } else {
    const shape21 = tal(player, 121) || tal(player, 122) ? tal(player, 318) : 0;
    const rod21 =
      shape21 === 1
        ? '用粗硕雄伟的巨根'
        : shape21 === 2
          ? '用小巧却滚烫坚挺的阴茎'
          : shape21 === 3
            ? '用推开包皮露出敏感冠首的阴茎'
            : shape21 === 4
              ? '用凶暴如攻城锤般的马阴茎'
              : '用硬得不行的阴茎';
    const tool =
      tal(player, 121) || tal(player, 122)
        ? rod21
        : '用腰间的假阳具';
    era.print(
      `${player_name()}从后面将${target_name()}${vagina_phrase(cid)}的最深处${tool}刺了进去……`,
    );
    emit_position_stature_and_shape_flavor(cid, player, 'rear');
  }
}

async function message_b22() {
  const cid = era_flag.target;
  const prev = era_flag.prevcom;
  const actor = tq(cid, 88) ? monster_name(e_get(300)) : player_name();
  if (continuous_same([22], [22], prev)) {
    era.print(
      `${actor}和${target_name()}拥吻着，舌头激烈地交缠、再次开始扭动腰肢……`,
    );
  } else if (
    continuous_same([20, 34, 128, 129, 130], [20, 34, 128, 129, 130], prev)
  ) {
    era.print(
      `${actor}保持着插入、${target_name()}紧紧地抱住${player_name()}、再次开始扭动腰肢……`,
    );
  } else {
    era.print(
      `${actor}抱着${target_name()}的胴体、慢慢地插入了${!below(cid, 3, 4) ? '湿漉漉的' : ''}${tal(cid, 132) ? '幼女的阴部' : '阴部'}……`,
    );
    if (!tq(cid, 88)) emit_position_stature_and_shape_flavor(cid, era_flag.player, 'face_seat');
  }
}

function shame_reflection(cid) {
  if (!tq(cid, 57)) return;
  if (abl(cid, 17) >= 5)
    era.print(`${target_name()}凝视着镜子里自己淫荡的痴态、叫得更加妩媚了……`);
  else if (abl(cid, 17) >= 3)
    era.print(
      `${target_name()}凝视着镜子里自己的痴态，露出了沉醉在羞耻与快感中的表情……`,
    );
  else if (abl(cid, 17) >= 1)
    era.print(`${target_name()}羞得脸蛋通红、时而提高了艳丽的呻吟声……`);
  else era.print(`${target_name()}用手把脸遮起来、羞耻得身子颤动了……`);
}

async function message_b23() {
  const cid = era_flag.target;
  const prev = era_flag.prevcom;
  const same = same_trainer();
  const continued_same =
    get('tflag:60') &&
    (prev === 23 || (get('tflag:59') === 23 && [120, 121].includes(prev))) &&
    same;
  const continued_other = continuous_same(
    [21, 34, 131, 132, 133, 134],
    [21, 34, 131, 132, 133, 134],
    prev,
  );
  if (tq(cid, 57) && continued_same) {
    era.print(
      `${player_name()}用手从${target_name()}的阴部摸到胸部、卖弄般地再次扭动腰身了……`,
    );
  } else if (tq(cid, 57) && continued_other) {
    era.print(
      `阴茎在私处里依依不舍不想拔出来、${player_name()}从后抱着${target_name()}的身子、把她的脚大大地分开了……`,
    );
  } else if (tq(cid, 88)) {
    era.print(
      `${monster_name(e_get(300))}让${target_name()}背对坐在上面，用性器从后方贯穿了${target_name()}的阴部……`,
    );
  } else if (continued_same) {
    era.print(
      `${player_name()}从后面抱着${target_name()}、再次开始剧烈地摇动着${target_name()}的身体……`,
    );
  } else if (continued_other) {
    era.print(
      `阴茎在私处里依依不舍不想拔出来、${player_name()}从后抱着${target_name()}的身子、开始了淫靡的摇动……`,
    );
  } else if (tq(cid, 57)) {
    era.print(
      `${player_name()}抱着${target_name()}的胴体、慢慢地插入了${!below(cid, 3, 4) ? '湿漉漉的' : ''}${tal(cid, 132) ? '幼女的阴部' : '阴部'}进去、顺带着大大地分开了${target_name()}的双腿……`,
    );
  } else {
    era.print(
      `${player_name()}抱着${target_name()}的胴体、用${target_name()}期待着的东西缓缓贯穿了${!below(cid, 3, 4) ? '湿漉漉的' : ''}${tal(cid, 132) ? '幼女的阴部' : '阴部'}…`,
    );
    emit_position_stature_and_shape_flavor(cid, era_flag.player, 'back_seat');
  }
  shame_reflection(cid);
}

function reverse_lust_band(cid) {
  const lust = palam(cid, 5);
  if (lust >= PALAMLV[0] && lust <= PALAMLV[3]) return 'low';
  if (lust >= PALAMLV[3] && lust <= PALAMLV[5]) return 'middle';
  if (lust >= PALAMLV[5]) return 'high';
  return undefined;
}

function reverse_lust_text24() {
  const band = reverse_lust_band(era_flag.target);
  if (band === 'low') {
    era.print(
      `${target_name()}因侵犯${player_name()}而感觉愉悦、露出了恍惚的表情……`,
    );
  } else if (band === 'middle') {
    era.print(`${target_name()}喘着粗气、多次从后侵犯着${player_name()}………`);
  } else if (band === 'high') {
    era.print(
      `${target_name()}无比兴奋、狠狠地抓住了${player_name()}通红的屁股、`,
    );
    era.print('在后面被玩坏之前貌似不会停止……');
  }
}

function reverse_lust_text24_master() {
  const band = reverse_lust_band(era_flag.target);
  if (band === 'low') {
    era.print(
      `${target_name()}沉醉在侵犯${player_name()}的快感之中、露出了满足的表情……`,
    );
  } else if (band === 'middle') {
    era.print(`${target_name()}喘着粗气、多次从后侵犯着${player_name()}………`);
  } else if (band === 'high') {
    era.print(
      `${target_name()}无比兴奋、狠狠地抓住了${player_name()}通红的屁股、`,
    );
    era.print('在后面被玩坏之前貌似不会停止……');
  }
}

function reverse_lust_text25() {
  const band = reverse_lust_band(era_flag.target);
  if (band === 'low') {
    era.print(
      `${target_name()}因侵犯${player_name()}的肛门而感觉愉悦、露出恍惚的表情了……`,
    );
  } else if (band === 'middle') {
    era.print(
      `${target_name()}喘着粗气、把${player_name()}的后面多次侵犯了……`,
    );
  } else if (band === 'high') {
    era.print(
      `${target_name()}无比兴奋地、把${player_name()}通红的屁股被狠狠地抓住了、`,
    );
    era.print('在后面被玩坏之前貌似不会停止……');
  }
}

function reverse_lust_text25_master() {
  const band = reverse_lust_band(era_flag.target);
  if (band === 'low') {
    era.print(
      `${target_name()}沉醉在侵犯${player_name()}的快感之中、露出了满足的表情……`,
    );
  } else if (band === 'middle') {
    era.print(
      `${target_name()}喘着粗气、狠狠地抓住了${player_name()}的后面连续侵犯着……`,
    );
  } else if (band === 'high') {
    era.print(
      `${target_name()}无比兴奋、狠狠地抓住了${player_name()}通红的屁股、`,
    );
    era.print('在后面被玩坏之前貌似不会停止……');
  }
}

async function message_b24() {
  const cid = era_flag.target;
  const player = era_flag.player;
  const tool =
    tal(cid, 121) || tal(cid, 122) ? '用硬得不行的阴茎' : '用腰上的假阳具';
  const phrase =
    exp(player, 0) === 0 && get(`cflag:${player}:71`) === 0
      ? '未经人事的'
      : !below(player, 3, 4)
        ? '湿漉漉的'
        : '';
  era.print(
    `${target_name()}抓住${player_name()}的腰、${tool}刺进了${phrase}${tal(player, 132) ? '幼女的阴部' : '阴部'}的最深处、`,
  );
  if (exp(player, 0) > 0 && abl(cid, 20) >= 3) reverse_lust_text24();
  else if (player === 0 && !tal(0, 0)) reverse_lust_text24_master();
  emit_position_stature_and_shape_flavor(cid, player, 'reverse_ride');
}

async function message_b25() {
  const cid = era_flag.target;
  const player = era_flag.player;
  const tool =
    tal(cid, 121) || tal(cid, 122) ? '用硬得不行的阴茎' : '用腰上的假阳具';
  const phrase = `${abl(player, 3) >= 3 ? '对着充分开发的' : ''}${!below(player, 3, 4) ? '对着充满粘液的' : ''}`;
  era.print(
    `${target_name()}抓住${player_name()}的腰、${tool}${phrase}肛门整根插入了进去……`,
  );
  if (exp(player, 1) > 0 && abl(cid, 20) >= 3) reverse_lust_text25();
  else if (player === 0) reverse_lust_text25_master();
}

async function message_b26() {
  const cid = era_flag.target;
  const prev = era_flag.prevcom;
  const actor = tq(cid, 88) ? monster_name(e_get(300)) : player_name();
  if (get('tflag:60') && prev === 26 && same_trainer()) {
    era.print(
      tal(era_flag.player, 121) || tal(era_flag.player, 122)
        ? `${actor}品尝着${target_name()}菊花内的蠕动、再次开始扭动腰肢……`
        : `${actor}不从${target_name()}的直肠内拔出假阳具、再次开始扭动腰肢……`,
    );
  } else if (get('tflag:60') && [27, 28, 36].includes(prev) && same_trainer()) {
    era.print(
      `${actor}保持着插入、${target_name()}仰面躺下、再次开始扭动腰肢……`,
    );
  } else {
    era.print(
      `${actor}贯穿了${target_name()}${!anal_wet_below(cid, 4) ? '充满粘液的' : ''}肛门……`,
    );
    if (!tq(cid, 88)) emit_position_stature_and_shape_flavor(cid, era_flag.player, 'anal_norm');
  }
}

function arena_anal_message() {
  const code = get('tflag:400');
  if (code === 201)
    era.print(
      `企图逃跑的${target_name()}被${chara_callname(era_flag.assi)}抓住、压下身下……`,
    );
  else if (code === 202)
    era.print(`企图逃跑的${target_name()}被最下层居民无情地追逐着……`);
  else if (code === 203)
    era.print(`企图逃跑的${target_name()}被霉菌狗无情地追逐着……`);
  else if (code === 204)
    era.print(`企图逃跑的${target_name()}被兽人无情地追逐着……`);
  else if (code === 205)
    era.print(`企图逃跑的${target_name()}被腐烂猪无情地追逐着……`);
  else if (code === 206)
    era.print(`巨魔那自傲的巨大阴茎勃起着、${target_name()}被盯上了……`);
}

function arena_anal_reaction(continued) {
  const cid = era_flag.target;
  const troll = get('tflag:400') === 206;
  if (troll) {
    era.print(
      continued
        ? `巨魔用双手抓住${target_name()}、用着她的肛门、把她身体上下剧烈套弄着。`
        : `巨魔用双手抓住${target_name()}、用着她的肛门、将她的身体上下剧烈套弄着。`,
    );
    if (exp(cid, 56) >= 500 && palam(cid, 5) > PALAMLV[4]) {
      era.print(
        `${target_name()}被这样凄惨地对待、却依旧无法反抗来自肛门的快感。`,
      );
    }
  } else {
    era.print(
      `怪物从${target_name()}的背后偷袭、在她毫无防备的时候，被肉棒插进去了……`,
    );
    if (exp(cid, 56) >= 500 && palam(cid, 5) > PALAMLV[4]) {
      era.print(
        `淫乱的${target_name()}彻底被来自肛门的快感征服了，扭动腰肢热情地配合着。`,
      );
    }
  }
}

async function message_b27() {
  const cid = era_flag.target;
  const player = era_flag.player;
  const prev = era_flag.prevcom;
  if (tq(cid, 55)) arena_anal_message();

  // `!88 && !89 && !55 || 55 && ASSI == PLAYER` 按同优先级左结合。
  // CALL MONSTER_NAME / PRINTFORM 均不收行，故前缀须同后续正文合并成一次输出。
  let prefix = '';
  if (tq(cid, 88)) prefix += monster_name(e_get(300));
  if (
    (!tq(cid, 88) && !tq(cid, 89) && !tq(cid, 55)) ||
    (tq(cid, 55) && era_flag.assi === player)
  ) {
    prefix += `${player_name()}、`;
  }

  if (get('tflag:60') && prev === 27 && same_trainer()) {
    if (tq(cid, 89)) {
      era.print(
        `${prefix}狗让${target_name()}的屁股紧贴着自己的下体、持续挺动着腰……`,
      );
      if (exp(cid, 56) >= 200 && palam(cid, 5) > PALAMLV[4]) {
        era.print(`${target_name()}根据狗的动作、扭动腰肢熟练地配合着……`);
      }
    } else if (tq(cid, 55) && era_flag.assi !== player) {
      arena_anal_reaction(true);
    } else if (tal(player, 121) || tal(player, 122)) {
      era.print(`${prefix}留恋着${target_name()}的感触、再次开始扭动腰肢了……`);
    } else {
      era.print(
        `${prefix}不从${target_name()}的直肠内拔出假阳具，再次开始扭动腰肢了……`,
      );
    }
    retain_virgin_blood();
  } else if (get('tflag:60') && [26, 29, 36].includes(prev) && same_trainer()) {
    era.print(
      `${prefix}保持着插入、${target_name()}向后转身、再次开始扭动腰肢了……`,
    );
    retain_virgin_blood();
  } else if (tq(cid, 55) && era_flag.assi !== player) {
    arena_anal_reaction(false);
  } else {
    const dog = tq(cid, 89) ? '强壮的狗、将阴茎' : '';
    era.print(
      `${prefix}${dog}从背后把${target_name()}${anal_phrase(cid)}整根插入了……`,
    );
    if (!tq(cid, 88) && !tq(cid, 89) && !tq(cid, 55)) emit_position_stature_and_shape_flavor(cid, player, 'anal_rear');
  }
}

async function message_b28() {
  const cid = era_flag.target;
  const prev = era_flag.prevcom;
  const actor = tq(cid, 88) ? monster_name(e_get(300)) : player_name();
  if (get('tflag:60') && prev === 28 && same_trainer())
    era.print(
      `${actor}和${target_name()}深吻着，舌头积极地交缠、再次开始扭动腰肢了……`,
    );
  else if (get('tflag:60') && [26, 36].includes(prev) && same_trainer())
    era.print(
      `${actor}保持着插入、${target_name()}紧紧地抱住你、再次开始扭动腰肢了……`,
    );
  else {
    era.print(
      `${actor}抱着${target_name()}的胴体、慢慢地往${!anal_wet_below(cid, 4) ? '充满粘液的' : ''}肛门插入了……`,
    );
    if (!tq(cid, 88)) emit_position_stature_and_shape_flavor(cid, era_flag.player, 'anal_seat');
  }
}

async function message_b29() {
  const cid = era_flag.target;
  const prev = era_flag.prevcom;
  const actor = tq(cid, 88) ? monster_name(e_get(300)) : player_name();
  if (get('tflag:60') && prev === 29 && same_trainer())
    era.print(
      `${actor}从${target_name()}后面抱着她、再次剧烈地开始摇动着${target_name()}的身体……`,
    );
  else if (get('tflag:60') && [27, 36].includes(prev) && same_trainer())
    era.print(
      `${actor}阴茎在直肠里依依不舍不想拔出来、从后抱着${target_name()}的身子、开始了淫靡的摇动……`,
    );
  else {
    era.print(
      `${actor}抱着${target_name()}的胴体、${!anal_wet_below(cid, 4) ? '充满粘液的' : ''}肛门慢慢地被期待着的东西贯穿了……`,
    );
    if (!tq(cid, 88)) emit_position_stature_and_shape_flavor(cid, era_flag.player, 'anal_seat');
  }
}

// —— TRAIN_MESSAGE_A：姿势反应的三支 ——
//
// **公共段不在这里**（#402 合流）：绝顶行与射精附文、性交射精两个分支、绝顶余韵、
// 处女尾段都已落在 train-message.js 的公共段（在 SELECTCOM 分发
// 之前无条件跑）。本模块此前另有一份公共段拷贝（message_a_orgasm /
// message_a_ejaculation / message_a_orgasm_afterglow / message_a_virgin_tail
// 与共享壳 train_message_a_sex_common，其中后者还导出给 com-service 的 34/36
// 与 com-advanced 的 120-135 复用）——两边同时输出会把同一行打两遍，故整份
// 删除；本模块的 A 注册只留「按指令分派」的姿势反应。

function message_a_position() {
  const cid = era_flag.target;
  const com = era_flag.selectcom;
  // 下述三式
  // `SELECTCOM == 20 || SELECTCOM == 26 && TFLAG:899 <= 1`（及 22/28、23/29）
  // 按「&& 与 || 同优先级、左结合」读作 `(20 || 26) && 失神检查`
  // 等三式——**六条指令都吃失神检查**，不是 C 式「&& 优先」的「20 无条件、
  // 26 才吃检查」（#517）。
  const passout_guard = passout_state.get() <= 1;
  const position_group =
    ((com === 20 || com === 26) && passout_guard) ||
    ((com === 22 || com === 28) && passout_guard) ||
    ((com === 23 || com === 29) && passout_guard);
  if (
    !position_group ||
    !get('tflag:2') ||
    abl(cid, 10) < 3 ||
    abl(cid, 11) < 3
  )
    return;
  if (com === 20 || com === 26)
    era.print(`${target_name()}把脚缠到${player_name()}的腰上……`);
  else if (com === 22 || com === 28)
    era.print(`${target_name()}用手抱着${player_name()}的脖子……`);
  else era.print(`${target_name()}的背脊后仰、坐到${player_name()}的怀里……`);
}

async function message_a_sex() {
  message_a_position();
}

async function message_a_sex_extra() {
  const cid = era_flag.target;
  const com = era_flag.selectcom;
  if (passout_state.get() > 1) return;
  if (com === 136 || com === 137) {
    if (get('tflag:2') && abl(cid, 10) >= 3 && abl(cid, 11) >= 3) {
      era.print(`${target_name()}在被深折起双腿的体位里死死抱紧了${player_name()}…`);
    }
    return;
  }
  if (com === 74) {
    if ((get(`delta:${cid}:5`) || 0) > 500 || abl(cid, 11) >= 2) {
      era.print(`骤然抽离后的空虚感让${target_name()}忍不住轻颤起来……`);
    }
    return;
  }
  if ((get(`delta:${cid}:14`) || 0) > 500 || (get(`delta:${cid}:5`) || 0) > 1000) {
    if (com === 138 || com === 152 || com === 153) {
      era.print(`${target_name()}的胸口急促起伏，连呼吸都带着浓烈的热意……`);
    } else if (com === 154) {
      era.print(`${target_name()}紧贴着的双峰微微发颤，喉间溢出一声闷哼……`);
    }
  }
}

// 每个 20–29 ID 都占两张消息分发表；A 是同一条判定链的对应分支。
train_message_b_family.register(20, message_b20);
train_message_b_family.register(21, message_b21);
train_message_b_family.register(22, message_b22);
train_message_b_family.register(23, message_b23);
train_message_b_family.register(24, message_b24);
train_message_b_family.register(25, message_b25);
train_message_b_family.register(26, message_b26);
train_message_b_family.register(27, message_b27);
train_message_b_family.register(28, message_b28);
train_message_b_family.register(29, message_b29);
train_message_b_family.register(136, message_b136);
train_message_b_family.register(137, message_b137);
train_message_b_family.register(138, message_b138);
// 【2026-10-17】COM74「拔出来」的旁白（原先没注册 ⇒ train_message_b() 静默 ⇒
//   点了只出一行「拔出来」三个字，干巴巴没反馈）
train_message_b_family.register(74, message_b74);
train_message_b_family.register(152, message_b152);
train_message_b_family.register(153, message_b153);
train_message_b_family.register(154, message_b154);
for (const id of [20, 21, 22, 23, 24, 25, 26, 27, 28, 29]) {
  train_message_a_family.register(id, message_a_sex);
}
for (const id of [74, 136, 137, 138, 152, 153, 154]) {
  train_message_a_family.register(id, message_a_sex_extra);
}

com_able_family.register(20, able20);
com_able_family.register(21, able21);
com_able_family.register(22, able22_or_23);
com_able_family.register(23, able22_or_23);
com_able_family.register(24, able24);
com_able_family.register(25, able25);
com_able_family.register(26, able26);
com_able_family.register(27, able27);
com_able_family.register(28, able28_or_29);
com_able_family.register(29, able28_or_29);
com_able_family.register(136, able136);
// 137 屈曲位肛交：门与正常位肛交完全相同（与体位无关），共用 able26
// 【D1/A2-ABLE72-01，操作者 2026-10-16 拍板】137（= AM 72 Ａ開脚屈曲位）与 26 **共用 `able26`** ✗
//   ⇒ 不动 `able26`（会连带改 26 的行为 ✗），改用**包装**：先走原 able，再叠 AM 的体位门 ✓。
//   AM `COMABLE_060_089_セックス.ERB:155-167`（`@COM_ABLE72`）与 62 的块**逐字同形**：
//     `SIF COND("脚が無い") → RETURN 0`（缺件：本作无拉米亚种族 ✗）
//     `IF INSERT("挿入") == 0 || INSERT("正常位") || INSERT("開脚屈曲位") ELSE RETURN 0`
com_able_family.register(137, async () => {
  if (!(await able26())) return deny('肛门侧的条件不满足');
  const g = current_group(era_flag.target);
  if (g !== 0 && g !== group_of(20)) return deny('正插在别的体位里，做不了'); // 同 136 的口径（见其注释）
  return 1;
});
com_able_family.register(138, able138);
com_able_family.register(152, able152);
com_able_family.register(153, able153);
com_able_family.register(154, able154);

com_family.register(20, com20);
com_family.register(21, com21);
com_family.register(22, com22);
com_family.register(23, com23);
com_family.register(24, com24);
com_family.register(25, com25);
// 【0.5.0 需求 4 补丁 2026-10-25】24/25 的实行值判定在 `check_reverse_sex`
//   （函数体内、阈值 40），登记进静默探测通道：未达线不进菜单。
exec_gate.register(24);
exec_gate.register(25);
com_family.register(26, com26);
com_family.register(27, com27);
com_family.register(28, com28);
com_family.register(29, com29);
// com74「拔出来」—— AM「抜く／抽出」的对应物（操作者 2026-10-17 拍板补）
com_able_family.register(74, able74);
com_family.register(74, com74);
com_family.register(136, com136);
com_family.register(137, com137);
com_family.register(138, com138);
com_family.register(152, com152);
com_family.register(153, com153);
com_family.register(154, com154);

module.exports = {
  // 【2026-10-22】逆性交的「实行值 40」判定（com24/25 用；com-bath 的
  //   骑乘位侵犯 157/162 也要用同一条门，调用方走延迟 require 避免初始化环）
  check_reverse_sex,
  able20,
  able21,
  able22_or_23,
  able24,
  able25,
  able26,
  able27,
  able28_or_29,
  com20,
  com21,
  com22,
  com23,
  com24,
  com25,
  com26,
  com27,
  com28,
  com29,
  source20,
  source21,
  source22,
  source23,
  // 【2026-10-19 拍板 B4】「当前 V 体位」基础源值的 10% 叠加层 —— 给 com166（子宮挿入）
  //   复用（AM `COMF68:34-38` 的 `CALL SOURCE_COM60, 10`）；调用方走**延迟 require**。
  vagina_base_share,
  source26,
  source27,
  source28,
  source29,
  // COM136 屈曲位（AM COMF62 移植，见该命令块头注）
  able136,
  calc_breast_stimulus,
  calc_clit_byproduct,
  com136,
  message_b136,
  source136,
  // COM137 屈曲位肛交（AM COMF72 移植；可用性复用 able26）
  com137,
  message_b137,
  source137,
  // COM138 乳头奸（AM COMF82 移植）
  able138,
  com138,
  message_b138,
  source138,
  // COM152 胸の谷間を犯す（AM COMF81 移植）
  able152,
  com152,
  message_b152,
  source152,
  // COM153 胸愛撫させる / COM154 ぱふぱふ（AM COMF102 / 104 移植）
  able153,
  able154,
  com153,
  com154,
  desire_bonus_source,
  message_b153,
  message_b154,
  service_play_source,
  source153,
  source154,
};
