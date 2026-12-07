/**
 * @file 调教指令 120–135「追加与高级」族：com、com_able、train_message_a/b
 * 分支，以及 get_adv_com 的 135 号规则（自助舔舐 → 口交时自慰）升格。
 *
 * J19（issue #229）。122 与 135 在 TrainCommand.yml（可直选）；其余 14 条是高级 COM，
 * 只能经 get_adv_com 升格抵达，但进 DECLARED_COM_IDS 分发空间（#213）。
 *
 * **COM135 头部 `LOCAL = 21`**，与 COM21 同形——执行时走 21 号规则
 * （背后位升格），不是 135 号规则。135 号规则只挂在可直选号
 * 135 上，供指令菜单界面的标签升格（口交时自慰）使用。
 *
 * 高级 COM（120/121/123-134）均显式回填 selectcom 为自己的号；
 * 122/135 是可直选指令，没有这条赋值。
 *
 * TRAIN_MESSAGE A/B 随各指令真身登记。COM135 无 A 分支，A 登记空操作以免
 * 被分发骨架当成缺失分支。口上（kojo_message_com_<n>）随轴 B，本工单不写台词。
 * COM135 经 21 号规则可能跳到 COM64（三人，J15 真身已交付）。
 */
const era = require('#/era-electron');
const { emit_stature_flavor } = require('#/system/train/stature-gate');
const passout_state = require('#/system/train/passout-state');
// 【#801】可用性检查的否决理由通道（灰按钮点开显示「不能实行的理由」）
const { deny } = require('#/system/train/able-reason');
const { settle_ejaculation_gauge } = require('#/system/train/calc-ejaculation');
const era_flag = require('#/era-utils/era-flag');
const { EXPLV } = require('#/era-utils/exp-level');
const { PALAMLV } = require('#/era-utils/palam-level');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const { adv_com_family, get_adv_com } = require('#/system/train/com-adv');
const { com_able_family, com_family } = require('#/system/train/com-family');
const { am_gate_ok } = require('#/system/train/exec-value-extra');
const { com_order } = require('#/system/train/com-order');
// 【0.5.0 需求 4 补丁 2026-10-25】判定段的静默探测（未达实行值的行动不进菜单）
const exec_gate = require('#/system/train/exec-gate');
// 服装 Phase 1：统一判定（口径见 cloth-query.js 文件头）
const { can_reach } = require('#/system/cloth/cloth-query');
// 插入孔（`portcflag:插入孔`）：120/121 的 AM 门要求「正在Ｖ插入」，见 able120/121
const { is_v_inserted } = require('#/system/train/position-state');

/**
 * Ｖ 插入用的体位号（AM 60-65 的对应物，含 SP 变体）。
 * 120/121 的标题按 AM `TRAIN_NAME_SELECT(66/67)` 的拼法 = **体位名 + 动作名**，
 * 直选时体位取上一条指令（`prevcom`），因为那时 `selectcom` 已经是 120/121 本身。
 */
const V_POSITION_IDS = new Set([
  20, 21, 22, 23, 34, 136, 128, 129, 130, 131, 132, 133, 134,
]);
const { confirm_condom } = require('#/system/train/com-condom');
const {
  com_after_vagina_sex,
  com_ejac_player_milk,
  com_ejac_player_sex,
  confirm_lost_virgin,
} = require('#/system/train/com-vaginasex');
const {
  train_message_a_family,
  train_message_b,
  train_message_b_family,
} = require('#/system/train/train-message');
const { read_train_name } = require('#/system/train/train-name');
// 【拍板 2026-10-17】AM 67 的「本命令段」（`挿入子宮口玩弄`）—— `com167` 与
//   `source121` 共用，让两条对位落在同一 AM 源上（见 `source121` 末尾与 com-sm.js）
const { womb_play_67_segment } = require('#/system/train/com-sm');
const { chara_callname, chara_nickname } = require('#/utils/callname-utils');

const tal = (id, i) => era.get(`talent:${id}:${i}`) || 0;
const abl = (id, i) => Math.floor(era.get(`abl:${id}:${i}`) || 0);
const tequip = (id, i) => era.get(`tequip:${id}:${i}`) || 0;
const tq = tequip;
const palam = (id, i) => era.get(`palam:${id}:${i}`) || 0;
const exp = (id, i) => era.get(`exp:${id}:${i}`) || 0;
const stain = (id, i) => era.get(`stain:${id}:${i}`) || 0;
const src = (id, i) => era.get(`source:${id}:${i}`) || 0;
const set_src = (id, i, v) => era.set(`source:${id}:${i}`, v);
const add_src = (id, i, v) => era.add(`source:${id}:${i}`, v);
const add_lose = (id, i, v) => era.add(`deltabase:${id}:${i}`, -v);
const times = (value, multiplier) => Math.floor(value * multiplier);
const worn = (id) => era.get(`cflag:${id}:40`) || 0;
const special = (id) => era.get(`cflag:${id}:42`) || 0;
const clothes_on = () => (era.get('flag:37') || 0) !== 0;
const target_name = () => chara_callname(era_flag.target);
const player_name = () => chara_callname(era_flag.player);
const player_nickname = () => chara_nickname(era_flag.player);
const name_of = (table, id) => era.get(`${table}:${id}`) ?? '';
const has_pband = () => (era.get('item:4') || 0) !== 0;
const has_mat = () =>
  (era.get('item:13') || 0) !== 0 || (era.get('noitem:0') || 0) !== 0;

const clothing_guard = (cid) => (worn(cid) & 17) !== 0 && clothes_on();
// A 120-135 的射精文本都属 train_message_a 的公共段（#402 合并到
// train-message.js：绝顶行/性交射精两个分支/绝顶余韵/股间与口交支），本族不再
// 另留一份拷贝——两份同时跑会把同一行打两遍。A 文也没有 120-135 的
// 专属分支（尾链止于 42 / 72 / 150），故本组全部显式无操作。
async function no_message_a() {
  return 0;
}
const bra_guard = (cid) => (worn(cid) & 6) !== 0 && clothes_on();
const diaper_guard = (cid) =>
  special(cid) === 69 && (worn(cid) & 64) !== 0 && clothes_on();
const belt_guard = (cid) =>
  special(cid) === 79 && (worn(cid) & 64) !== 0 && clothes_on();
const zuko_guard = (cid) =>
  special(cid) === 11 && (worn(cid) & 64) !== 0 && clothes_on();

function assi_virgin_guard(cid) {
  return (
    exp(cid, 0) === 0 &&
    era_flag.assiplay &&
    (abl(era_flag.assi, 10) <= 4 || abl(era_flag.assi, 22) <= 4) &&
    !tal(era_flag.assi, 83)
  );
}

function assi_lube_guard(cid) {
  return (
    palam(cid, 3) < PALAMLV[2] &&
    era_flag.assiplay &&
    (abl(era_flag.assi, 10) <= 3 || abl(era_flag.assi, 22) <= 3) &&
    !tal(era_flag.assi, 83)
  );
}

function filthy_player() {
  const s = stain(era_flag.player, 2);
  return (
    ((s & 1) !== 0 || (s & 4) !== 0 || (s & 8) !== 0 || (s & 32) !== 0) &&
    abl(era_flag.target, 10) <= 3 &&
    tal(era_flag.target, 62) &&
    !tal(era_flag.target, 64)
  );
}

function same_trainer() {
  return era_flag.assiplay
    ? game.system.上次调教者是助手 !== 0
    : game.system.上次调教者是助手 === 0;
}

/**
 * JUMPFORM 语义：升格目标已全部注册进 com_family（#565 起名单清空，
 * 升格表能返回的每个号都有真身），直调目标号并透传其返回值；
 * whenMissing 1 即「目标缺失时返回 1」（本不该发生，防御语义）。
 * @param {number} id 升格后的 COM 号
 * @returns {Promise<number>}
 */
async function jump_to_advanced(id) {
  // 【0.5.0 需求 4 补丁 2026-10-25】静默探测中不跑没有判定段的升格目标
  //   （会有真结算；见 exec-gate.js 的 jump_allowed）。返回 0 = 本回合不算成功。
  if (!exec_gate.jump_allowed(id)) return 0;
  return com_family.call(id, { whenMissing: 1 });
}

/**
 * 插入系高级 COM 的共形检查。
 * @param {{ skill?: boolean, duel?: boolean, beast?: boolean }} [opts]
 */
function insert_able(opts = {}) {
  const { skill = false, duel = true, beast = true } = opts;
  const target = era_flag.target;
  const player = era_flag.player;
  if (game.train.自由调教跳转 === 1) return deny('现在不能用追加指令'); // 追加指令未许可
  if (skill) return deny('这个体位现在做不了');
  if (tequip(target, 11)) return deny('还塞着震动器，做不了'); // 震动器
  if (tal(target, 122)) return deny('对方是男人，做不了'); // 男人
  if (tal(target, 135) && !tal(player, 83)) return deny('对方未熟，调教者不够狠'); // 未熟且非施虐狂
  if (!tal(player, 121) && !tal(player, 122) && !has_pband()) return deny('调教者得是男性或有假阳具');
  if (assi_virgin_guard(target)) return deny('助手经验不足，插不进去');
  if (assi_lube_guard(target)) return deny('润滑不够，助手不肯配合');
  if (tequip(target, 90)) return deny('触手调教还没结束'); // 触手
  if (beast && tequip(target, 89)) return deny('兽奸调教还在进行'); // 兽奸
  if (tequip(target, 88)) return deny('使役调教还在进行'); // 使役
  if (duel && tequip(target, 55)) return deny('决斗还没打完，不行'); // 决斗
  if (tequip(target, 58) && !has_mat()) return deny('浴室里没铺地垫，做不了'); // 浴室无地垫
  // 【2026-10-22 统装检查】旧四道分散门（clothing/diaper/belt/zuko_guard）→ 统一 can_reach。
  //   口径见 cloth-query.js：内裤可褪、裙可掀；裤/连体/尿布/玩偶装/贞操带各给各的理由。
  {
    const reach = can_reach(target, 'V');
    if (!reach.ok) return deny(reach.reason);
  }
  if (tal(target, 273)) return deny('贞操封印还没解开'); // 贞操封印
  return 1;
}

function able120() {
  // 【2026-10-23】AM `@COM_ABLE66`（`COMABLE_060_089_セックス.ERB:60-77`）的第 2 条：
  //   `SIF COND("前Ｔ調教者") != PLAYER || INSERT("Ｖ挿入") == 0 → RETURN 0`
  //   ⇒ 必须**正在Ｖ插入**（前回合已插进去）。本作判据 = `portcflag:插入孔 === Ｖ`
  //   （`position-state.js` 的 `is_v_inserted`，与 166/167 同一套）。
  if (!is_v_inserted()) return deny('得先插进前面，才能顶那儿');
  return insert_able();
}

function able121() {
  // 同上（AM `@COM_ABLE67`）
  if (!is_v_inserted()) return deny('得先插进前面，才能磨子宫口');
  return insert_able();
}

function able122() {
  const target = era_flag.target;
  const player = era_flag.player;
  if (game.train.自由调教跳转 === 1) return deny('现在不能用追加指令');
  if (!tal(target, 121) && !tal(target, 122)) return deny('对方不是男人也不是扶她'); // 对象需男人/扶她
  if (!tal(player, 121) && !tal(player, 122) && !has_pband()) return deny('调教者得是男性或有假阳具');
  if (tequip(target, 90)) return deny('触手调教还没结束');
  if (tequip(target, 89)) return deny('兽奸调教还在进行');
  if (tequip(target, 88)) return deny('使役调教还在进行');
  if (tequip(target, 55)) return deny('决斗还没打完，不行');
  // 【2026-10-22 统装检查】旧四道分散门（clothing/diaper/belt/zuko_guard）→ 统一 can_reach。
  //   口径见 cloth-query.js：内裤可褪、裙可掀；裤/连体/尿布/玩偶装/贞操带各给各的理由。
  {
    const reach = can_reach(target, 'V');
    if (!reach.ok) return deny(reach.reason);
  }
  return 1;
}

function oral_common(opts = {}) {
  const {
    skill_and,
    extra = () => false,
    pants = false,
    diaper = false,
    rope_mouth = true,
  } = opts;
  const target = era_flag.target;
  const player = era_flag.player;
  if (game.train.自由调教跳转 === 1) return deny('现在不能用追加指令');
  if ((passout_state.get() || 0) > 0) return deny('对方已经失神了'); // 失神
  if (skill_and) return deny('对方还没练出这本事');
  if (extra()) return deny('这一条另有前置条件不满足');
  if (!tal(player, 121) && !tal(player, 122) && !has_pband()) return deny('调教者没有可侍奉的东西');
  if (tal(target, 151)) return deny('对方绝对不肯侍奉'); // 绝不侍奉
  if (filthy_player()) return deny('你身上太脏，对方不肯');
  if (rope_mouth && tequip(target, 45)) return deny('对方嘴上戴着口塞'); // 口塞
  if (rope_mouth && tequip(target, 44)) return deny('对方嘴上缠着绳子'); // 绳子
  if (tequip(target, 90)) return deny('触手调教还没结束');
  if (tequip(target, 89)) return deny('兽奸调教还在进行');
  if (tequip(target, 88)) return deny('使役调教还在进行');
  if (tequip(target, 55)) return deny('决斗还没打完，不行');
  if (pants && clothing_guard(target)) return deny('衣服挡着，先脱掉');
  if (diaper && diaper_guard(target)) return deny('对方身上还穿着尿布');
  if (zuko_guard(target)) return deny('对方穿着史莱姆装');
  return 1;
}

function able123() {
  const target = era_flag.target;
  return oral_common({
    skill_and:
      abl(target, 10) < 3 && abl(target, 12) < 3 && abl(target, 13) < 3,
    extra: () => {
      if (tal(target, 122)) return true; // 男人
      if (tal(target, 116)) return true; // 绝壁
      if (
        !tal(target, 114) &&
        !tal(target, 110) &&
        !tal(target, 119) &&
        abl(target, 12) < 3
      )
        return true;
      if (tal(target, 109) && abl(target, 12) < 4) return true; // 贫乳需技巧 4+
      return bra_guard(target);
    },
  });
}

function able124() {
  const target = era_flag.target;
  return oral_common({
    skill_and:
      abl(target, 10) < 3 && abl(target, 12) < 3 && abl(target, 16) < 3,
  });
}

function able125() {
  const target = era_flag.target;
  return oral_common({
    skill_and:
      abl(target, 10) < 3 && abl(target, 12) < 3 && abl(target, 13) < 3,
    extra: () => {
      if (
        era_flag.assiplay &&
        (abl(era_flag.assi, 10) <= 3 || abl(era_flag.assi, 22) <= 3) &&
        !tal(era_flag.assi, 87)
      )
        return true;
      return tal(target, 150) !== 0; // 从不自慰
    },
    pants: true,
    diaper: true,
  });
}

function able126() {
  const target = era_flag.target;
  return oral_common({
    skill_and:
      abl(target, 10) < 3 && abl(target, 12) < 3 && abl(target, 16) < 3,
  });
}

function able127() {
  const target = era_flag.target;
  return oral_common({
    skill_and:
      abl(target, 10) < 3 && abl(target, 12) < 3 && abl(target, 16) < 3,
  });
}

function able128() {
  const target = era_flag.target;
  const player = era_flag.player;
  return insert_able({
    skill: abl(player, 12) < 3 && abl(target, 14) < 2,
    duel: false,
    beast: true,
  });
}

function able129() {
  const target = era_flag.target;
  const player = era_flag.player;
  return insert_able({
    skill: abl(player, 12) < 3 && abl(target, 14) < 2,
  });
}

function able130() {
  const target = era_flag.target;
  const player = era_flag.player;
  return insert_able({
    skill: abl(player, 12) < 5 && abl(target, 14) < 3,
  });
}

function able131() {
  const target = era_flag.target;
  const player = era_flag.player;
  return insert_able({
    skill: abl(player, 12) < 3 && abl(target, 14) < 2,
    beast: false,
  });
}

function able132() {
  const target = era_flag.target;
  const player = era_flag.player;
  return insert_able({
    skill: abl(player, 12) < 3 && abl(target, 14) < 2,
    beast: false,
  });
}

function able133() {
  const target = era_flag.target;
  const player = era_flag.player;
  return insert_able({
    skill: abl(player, 12) < 4 && abl(target, 14) < 3,
    beast: false,
  });
}

function able134() {
  const target = era_flag.target;
  const player = era_flag.player;
  return insert_able({
    skill: abl(player, 12) < 5 && abl(target, 14) < 3,
    beast: false,
  });
}

function able135() {
  const target = era_flag.target;
  if (tal(target, 314) !== 4) return deny('只有无头骑士才做得到'); // 无头骑士
  if (tal(target, 122)) return deny('对方是男人，做不了'); // 男人
  if (tequip(target, 90)) return deny('触手调教还没结束');
  if (tequip(target, 88)) return deny('使役调教还在进行');
  if (tequip(target, 55)) return deny('决斗还没打完，不行');
  // 【2026-10-22 统装检查】旧四道分散门（clothing/diaper/belt/zuko_guard）→ 统一 can_reach。
  //   口径见 cloth-query.js：内裤可褪、裙可掀；裤/连体/尿布/玩偶装/贞操带各给各的理由。
  {
    const reach = can_reach(target, 'V');
    if (!reach.ok) return deny(reach.reason);
  }
  if (
    ((stain(target, 2) & 4) !== 0 ||
      (stain(target, 2) & 8) !== 0 ||
      (stain(target, 2) & 32) !== 0) &&
    era_flag.assiplay &&
    abl(era_flag.assi, 0) <= 3 &&
    tal(era_flag.assi, 62) &&
    !tal(era_flag.assi, 64)
  )
    return deny('助手受不了脏东西');
  return 1;
}
function times_src(cid, index, multiplier) {
  set_src(cid, index, times(src(cid, index), multiplier));
}

/** com120 的 SOURCE 计算。分档读 PALAM:13（抑郁）。 */
/**
 * AM 66/67 的「合意之外的共用尾段」（2026-10-22 按操作者口径补）：
 *   `SOURCE:0:露出 += 400`（两条都有）
 *   `SOURCE:0:屈従 = MULTIPLY(SOURCE:屈従, 欲望阶梯)`（AM `:52-60` / `:81-89`）
 *     欲望 0-5 → 5+欲望×10；6-10 → 55+(欲望−5)×5；11+ → 80+(欲望−10)×2（单位：%）
 *   推倒中（AM `COMF67:91-94`）：屈従/疼痛 ×0.50
 *
 * @param {number} cid 目标
 * @param {{extra_docile?: number, extra_pain?: number, prone_halve?: boolean}} [opt]
 */
function am_insert_tail(cid, opt = {}) {
  const { extra_docile = 0, extra_pain = 0, prone_halve = false } = opt;
  add_src(cid, 12, 400); // 露出 +400
  if (extra_docile) add_src(cid, 13, extra_docile);
  if (extra_pain) add_src(cid, 6, extra_pain);
  // 屈従 = MULTIPLY(屈従, 欲望阶梯)
  const lust = abl(cid, 11);
  const mul =
    lust <= 5 ? 5 + lust * 10 : lust <= 10 ? 55 + (lust - 5) * 5 : 80 + (lust - 10) * 2;
  set_src(cid, 13, Math.floor((src(cid, 13) * mul) / 100));
  if (prone_halve && tequip(cid, 158)) {
    times_src(cid, 13, 0.5);
    times_src(cid, 6, 0.5);
  }
}
function source120() {
  const cid = era_flag.target;
  const player = era_flag.player;
  const prev = era_flag.prevcom;

  if (prev === 34) {
    add_lose(cid, 0, 60);
    add_lose(cid, 1, 150);
    set_src(cid, 12, 1300);
  } else {
    add_lose(cid, 0, 50);
    add_lose(cid, 1, 100);
    set_src(cid, 12, 900);
  }

  const v_feel = [
    [150, 100],
    [200, 180],
    [600, 250],
    [2000, 380],
    [2600, 500],
    [3400, 800],
  ][Math.min(abl(cid, 2), 5)];
  set_src(cid, 1, v_feel[0]);
  set_src(cid, 3, v_feel[1]);

  const e0 = exp(cid, 0);
  if (e0 < EXPLV[1]) {
    times_src(cid, 1, 0.2);
    set_src(cid, 6, 300);
  } else if (e0 < EXPLV[2]) {
    times_src(cid, 1, 0.6);
    set_src(cid, 6, 100);
  } else if (e0 < EXPLV[3]) {
    times_src(cid, 1, 1);
    set_src(cid, 6, 10);
  } else if (e0 < EXPLV[4]) {
    times_src(cid, 1, 1.2);
    set_src(cid, 6, 0);
  } else if (e0 < EXPLV[5]) {
    times_src(cid, 1, 1.3);
    set_src(cid, 6, 0);
  } else {
    times_src(cid, 1, 1.8);
    set_src(cid, 6, 0);
  }

  if (palam(cid, 3) < PALAMLV[1]) {
    times_src(cid, 1, 0.1);
    add_src(cid, 6, 1000);
    times_src(cid, 6, 3);
  } else if (palam(cid, 3) < PALAMLV[2]) {
    times_src(cid, 1, 0.4);
    add_src(cid, 6, 300);
    times_src(cid, 6, 1);
  } else if (palam(cid, 3) < PALAMLV[3]) {
    times_src(cid, 1, 1);
    times_src(cid, 6, 0.5);
  } else if (palam(cid, 3) < PALAMLV[4]) {
    times_src(cid, 1, 1.4);
    times_src(cid, 6, 0.2);
  } else {
    times_src(cid, 1, 1.8);
    times_src(cid, 6, 0.1);
  }

  if (prev === 22) {
    times_src(cid, 1, 0.7);
    times_src(cid, 3, 0.9);
  } else if (prev === 23) {
    times_src(cid, 1, 1.3);
    times_src(cid, 3, 1.1);
  }

  if (tal(player, 122)) times_src(cid, 1, 2.5);
  if (tal(cid, 100)) times_src(cid, 6, 2);

  if (tal(cid, 30)) {
    if (tal(cid, 0) === 1) {
      times_src(cid, 3, 0.6);
      times_src(cid, 14, 5);
      set_src(cid, 15, 2000);
    } else {
      times_src(cid, 3, 0.6);
      set_src(cid, 15, 1000);
    }
  } else if (tal(cid, 31)) {
    if (tal(cid, 0) === 1) {
      times_src(cid, 3, 0.6);
      set_src(cid, 15, 300);
    }
  } else if (tal(cid, 0) === 1) {
    set_src(cid, 15, 3000);
  }

  // 本条按抑郁（PALAM:13）分档；同族另一条指令的同名分档按欲情（PALAM:5）——
  // 两处判断条件不同是既有行为，不统一
  if (palam(cid, 13) < PALAMLV[1]) {
    times_src(cid, 1, 0.6);
    times_src(cid, 3, 0.3);
  } else if (palam(cid, 13) < PALAMLV[2]) {
    times_src(cid, 1, 0.8);
    times_src(cid, 3, 0.6);
  } else if (palam(cid, 13) < PALAMLV[3]) {
    times_src(cid, 1, 1);
    times_src(cid, 3, 1);
  } else if (palam(cid, 13) < PALAMLV[4]) {
    times_src(cid, 1, 1.2);
    times_src(cid, 3, 1.5);
  } else {
    times_src(cid, 1, 1.5);
    times_src(cid, 3, 1.8);
  }

  const obey = [
    [0.5, 0.6, 2],
    [0.8, 0.8, 1.5],
    [1, 1, 1],
    [1.3, 1.2, 0.8],
    [1.6, 1.4, 0.6],
    [2, 1.6, 0.3],
  ][Math.min(abl(cid, 10), 5)];
  times_src(cid, 1, obey[0]);
  times_src(cid, 3, obey[1]);
  times_src(cid, 15, obey[2]);

  if (prev === 34) {
    const spirit = [
      [200, 50, 300],
      [250, 200, 100],
      [350, 550, 30],
      [450, 900, 0],
      [600, 1500, 0],
      [750, 2200, 0],
    ][Math.min(abl(cid, 13), 5)];
    set_src(cid, 4, spirit[0]);
    set_src(cid, 5, spirit[1]);
    set_src(cid, 14, spirit[2]);
    const skill = [
      [0.3, 0.3],
      [0.6, 0.6],
      [1, 1],
      [1.1, 1.1],
      [1.3, 1.2],
      [1.5, 1.4],
    ][Math.min(abl(cid, 12), 5)];
    times_src(cid, 1, skill[0]);
    times_src(cid, 3, skill[1]);
  }

  if (prev === 612) {
    const breast = [
      [50, 50, 50],
      [200, 200, 200],
      [500, 500, 400],
      [1000, 600, 600],
      [1600, 1000, 1000],
    ];
    if (abl(cid, 1) <= 4) {
      const row = breast[abl(cid, 1)];
      set_src(cid, 17, row[0]);
      add_src(cid, 3, row[1]);
      add_src(cid, 4, row[2]);
    } else {
      set_src(cid, 3, 2100); // ELSE 支写 SOURCE:3 = 2100，不是 SOURCE:17
      add_src(cid, 3, 1400);
      add_src(cid, 4, 1400);
    }
    const clit = [
      [40, 50],
      [160, 200],
      [700, 400],
      [1500, 600],
      [2400, 1000],
      [3600, 1400],
    ][Math.min(abl(cid, 0), 5)];
    add_src(cid, 0, clit[0]);
    add_src(cid, 4, clit[1]);
    const skill_rows = [
      [100, 100, 50, 100, 50, 0, 0, 0],
      [200, 200, 150, 150, 100, 50, 100, 0],
      [300, 300, 250, 200, 200, 100, 200, 50],
      [500, 400, 500, 300, 300, 150, 300, 100],
      [800, 500, 800, 500, 400, 250, 400, 300],
      [1200, 600, 1200, 800, 600, 400, 500, 500],
    ][Math.min(abl(player, 12), 5)];
    add_src(cid, 0, skill_rows[0]);
    add_src(cid, 1, skill_rows[1]);
    add_src(cid, 17, skill_rows[2]);
    add_src(cid, 3, skill_rows[3]);
    add_src(cid, 4, skill_rows[4]);
    add_src(cid, 10, skill_rows[5]);
    add_src(cid, 11, skill_rows[6]);
    let extra = skill_rows[7];
    const expose = [0.6, 1, 1.5, 2.4, 3.6, 5.8][Math.min(abl(cid, 17), 5)];
    const expose_add = [100, 200, 400, 700, 1200, 2000][
      Math.min(abl(cid, 17), 5)
    ];
    add_src(cid, 7, expose_add);
    add_src(cid, 10, expose_add);
    extra = times(extra, expose);
    add_src(cid, 0, extra);
    add_src(cid, 1, extra);
    add_src(cid, 3, extra);
    if (e0 >= EXPLV[3]) add_src(cid, 1, extra);
    if (tal(cid, 85)) times_src(cid, 3, 2);
  }
}

async function message_b120() {
  const cid = era_flag.target;
  const prev = era_flag.prevcom;
  const fainted = (passout_state.get() || 0) !== 0;
  const e0 = exp(cid, 0);
  if (prev === 34 && !fainted) {
    era.print(
      `${target_name()}上半身夸张地痉挛着，私处内最敏感的那一点，被阴茎好好地疼爱了……`,
    );
    if (e0 <= 30) {
      era.print(`${target_name()}露出略感困惑的神情，但这个行动还在持续着……`);
    } else if (e0 <= 50) {
      era.print(`${target_name()}追逐着快感、积极地扭动着腰肢……`);
    } else if (e0 <= 80) {
      era.print(
        `${target_name()}屁股用力收缩、腰部轻微地颤抖着，发出了娇媚的呻吟……`,
      );
    } else if (e0 <= 120) {
      era.print(`${target_name()}身子后仰、双手后撑、激烈地扭腰追逐着快感……`);
      era.print('被紧紧夹着的阴茎、不断摩擦着G点……');
    } else {
      era.print(
        `${target_name()}的要害被进攻了，腰身一边不停痉挛着，一边积极扭动着追逐着快感……`,
      );
      era.print(
        '每一下的抽插、私处内都发出了啧啧的水声，从喉咙深处发出了带着鼻音的淫靡呻吟……',
      );
    }
    return;
  }
  if (prev === 20 || prev === 128 || prev === 129 || prev === 130) {
    era.print(
      `从下往上地挺动着腰、${target_name()}私处内最敏感的那一点、被仔细摩擦着……`,
    );
  } else if (
    prev === 21 ||
    prev === 131 ||
    prev === 132 ||
    prev === 133 ||
    prev === 134
  ) {
    era.print(`上身趴下、${target_name()}私处内最敏感的那一点、被不停突进着……`);
  } else if (prev === 22) {
    era.print(
      `放开上身、压着${target_name()}的小腹、仔细摩擦着私处内最敏感的那一点……`,
    );
  } else if (prev === 23) {
    era.print(
      `抓住${target_name()}的腰把她整个人上下套弄着，顽强地刺激私处内的那一点……`,
    );
  }
  if (fainted) return;
  if (e0 <= 30) {
    era.print(`${target_name()}艰难地晃动着腰……`);
  } else if (e0 <= 50) {
    era.print(`${target_name()}紧闭嘴唇、忍受着不熟悉的快感……`);
  } else if (e0 <= 80) {
    era.print(`${target_name()}的要害被进攻了，深远的快感让她眼睛都亮了起来……`);
  } else if (e0 <= 120) {
    era.print(`${player_name()}奋力地扭动着腰、私处内的肉壁剧烈收缩、颤抖着……`);
    era.print(`${target_name()}最敏感的地方被侵犯了，喷出了炽热的气息……`);
  } else {
    era.print(
      `${target_name()}的喉咙差点被自己的口水呛到，手指脚趾紧紧地收合着，不停摇头、似乎感到苦闷……`,
    );
    era.print('连呼吸都变得困难了，张大嘴巴却发不出声音，只能娇媚地喘着大气……');
  }
}

// message_a120：无 A 支——射精文本由公共段出（见上）

/** com120：插入Ｇ点蹂躏。高级 COM。 */
async function com120() {
  const select = era_flag.selectcom;
  game.train.三人PLAY持续 = 0;
  // 【2026-10-23 拍板 B】120 现在是**可直选指令**（不再只由升格抵达）：
  //   名字按 AM `TRAIN_NAME_SELECT(66)` 的方式拼「体位名 + 动作名」——
  //   点它时 `selectcom` 是 120 本身，体位取**上一条指令**（就是插入用的那条体位）。
  const pos_src = V_POSITION_IDS.has(select)
    ? select
    : V_POSITION_IDS.has(era_flag.prevcom)
      ? era_flag.prevcom
      : null;
  // 【2026-10-27 补丁·操作者实机报告】升格绕过用套确认。
  // [34] 骑乘位连点两回合会升格到这里（com-service.js:1999 的规则），
  // 而 com34 的 `jump_advanced` 在它自己的 `confirm_condom` **之前**返回
  // ⇒ 本回合既没问「要戴套吗」、`TEQUIP:35` 也没被置上；
  // 射精时 source-check.js:3584/3602 两条分支都要求 35/36，于是整段静默、
  // ITEM:44 不涨。同族的 128-134 都带这道确认，120/121 原先漏了。
  if (!(await confirm_condom())) return 0;
  if (Math.floor(game.train.自由调教跳转 / 1000) === 5) {
    game.train.自由调教跳转 = 0;
  }
  era.print(pos_src ? `${read_train_name(pos_src)}G点蹂躏` : '插入G点蹂躏');
  era_flag.selectcom = 120; // 回填号位（升格抵达与直选两条路径同款）
  // 【2026-10-22 操作者口径⑤】**这道门已删除**：原是本作自造的实行值 35
  //   （AM `COMF66/67` 本来就没有门）。删后回到 AM 的无门状态。
  await train_message_b();
  const cid = era_flag.target;
  game.train.伴V经验指令 = 1;
  if (tal(cid, 85) && !era_flag.assiplay && tal(cid, 0)) {
    game.train.主人导致处女丧失 = 1;
  }
  await com_ejac_player_sex();
  source120();
  // AM `COMF66:49-60`：露出+400 / 屈従 += Ｖ感覚×400 / 屈従×欲望阶梯
  am_insert_tail(cid, { extra_docile: abl(cid, 2) * 400 });
  await com_after_vagina_sex();
  return 1;
}

/** com121 的 SOURCE 计算。润滑低档乘 SOURCE:0 是既有写法（SOURCE:0 常为 0）。 */
function source121() {
  const cid = era_flag.target;
  const player = era_flag.player;
  const prev = era_flag.prevcom;

  if (prev === 34) {
    add_lose(cid, 0, 60);
    add_lose(cid, 1, 150);
    set_src(cid, 12, 900);
  } else {
    add_lose(cid, 0, 50);
    add_lose(cid, 1, 100);
    set_src(cid, 12, 400);
  }

  set_src(cid, 0, 0);
  if (prev === 20 || prev === 22 || prev === 34) {
    set_src(cid, 0, [20, 100, 400, 900, 1400, 2100][Math.min(abl(cid, 0), 5)]);
  }

  const v_feel = [
    [10, 100],
    [30, 180],
    [400, 250],
    [800, 380],
    [2700, 500],
    [3800, 800],
  ][Math.min(abl(cid, 2), 5)];
  set_src(cid, 1, v_feel[0]);
  set_src(cid, 3, v_feel[1]);

  const e0 = exp(cid, 0);
  if (e0 < EXPLV[1]) {
    times_src(cid, 1, 0.2);
    set_src(cid, 6, 300);
  } else if (e0 < EXPLV[2]) {
    times_src(cid, 1, 0.6);
    set_src(cid, 6, 100);
  } else if (e0 < EXPLV[3]) {
    times_src(cid, 1, 1);
    set_src(cid, 6, 10);
  } else if (e0 < EXPLV[4]) {
    times_src(cid, 1, 1.2);
    set_src(cid, 6, 0);
  } else if (e0 < EXPLV[5]) {
    times_src(cid, 1, 1.3);
    set_src(cid, 6, 0);
  } else {
    times_src(cid, 1, 1.8);
    set_src(cid, 6, 0);
  }

  if (palam(cid, 3) < PALAMLV[1]) {
    times_src(cid, 0, 0.5);
    times_src(cid, 6, 0.1);
    add_src(cid, 6, 1000);
    times_src(cid, 6, 3);
  } else if (palam(cid, 3) < PALAMLV[2]) {
    times_src(cid, 0, 0.6);
    times_src(cid, 6, 0.4);
    add_src(cid, 6, 300);
    times_src(cid, 6, 1);
  } else if (palam(cid, 3) < PALAMLV[3]) {
    times_src(cid, 1, 1);
    times_src(cid, 6, 0.5);
  } else if (palam(cid, 3) < PALAMLV[4]) {
    times_src(cid, 1, 1.4);
    times_src(cid, 6, 0.2);
  } else {
    times_src(cid, 1, 1.8);
    times_src(cid, 6, 0.1);
  }

  if (prev === 22) {
    times_src(cid, 1, 1.3);
    times_src(cid, 3, 1.1);
  } else if (prev === 23) {
    times_src(cid, 1, 0.7);
    times_src(cid, 3, 0.9);
  }

  if (tal(player, 122)) times_src(cid, 1, 2.5);
  if (tal(cid, 100)) times_src(cid, 6, 2);

  if (tal(cid, 30)) {
    if (tal(cid, 0) === 1) {
      times_src(cid, 3, 0.6);
      times_src(cid, 14, 5);
      set_src(cid, 15, 2000);
    } else {
      times_src(cid, 3, 0.6);
      set_src(cid, 15, 1000);
    }
  } else if (tal(cid, 31)) {
    if (tal(cid, 0) === 1) {
      times_src(cid, 3, 0.6);
      set_src(cid, 15, 300);
    }
  } else if (tal(cid, 0) === 1) {
    set_src(cid, 15, 3000);
  }

  if (palam(cid, 5) < PALAMLV[1]) {
    times_src(cid, 0, 0.6);
    times_src(cid, 1, 0.6);
    times_src(cid, 3, 0.3);
  } else if (palam(cid, 5) < PALAMLV[2]) {
    times_src(cid, 0, 0.8);
    times_src(cid, 1, 0.8);
    times_src(cid, 3, 0.6);
  } else if (palam(cid, 5) < PALAMLV[3]) {
    times_src(cid, 0, 1);
    times_src(cid, 1, 1);
    times_src(cid, 3, 1);
  } else if (palam(cid, 5) < PALAMLV[4]) {
    times_src(cid, 0, 1.2);
    times_src(cid, 1, 1.2);
    times_src(cid, 3, 1.5);
  } else {
    times_src(cid, 0, 1.5);
    times_src(cid, 1, 1.5);
    times_src(cid, 3, 1.8);
  }

  const obey = [
    [0.5, 0.5, 0.6, 2],
    [0.8, 0.8, 0.8, 1.5],
    [1, 1, 1, 1],
    [1.2, 1.3, 1.2, 0.8],
    [1.4, 1.6, 1.4, 0.6],
    [1.6, 2, 1.6, 0.3],
  ][Math.min(abl(cid, 10), 5)];
  times_src(cid, 0, obey[0]);
  times_src(cid, 1, obey[1]);
  times_src(cid, 3, obey[2]);
  times_src(cid, 15, obey[3]);

  if (prev === 34) {
    const spirit = [
      [200, 50, 300],
      [250, 200, 100],
      [350, 550, 30],
      [450, 900, 0],
      [600, 1500, 0],
      [750, 2200, 0],
    ][Math.min(abl(cid, 13), 5)];
    set_src(cid, 4, spirit[0]);
    set_src(cid, 5, spirit[1]);
    set_src(cid, 14, spirit[2]);
    const skill = [
      [0.3, 0.3],
      [0.6, 0.6],
      [1, 1],
      [1.1, 1.1],
      [1.3, 1.2],
      [1.5, 1.4],
    ][Math.min(abl(cid, 12), 5)];
    times_src(cid, 1, skill[0]);
    times_src(cid, 3, skill[1]);
  }

  if (prev === 612) {
    const breast = [
      [50, 50, 50],
      [200, 200, 200],
      [500, 500, 400],
      [1000, 600, 600],
      [1600, 1000, 1000],
      [2100, 1400, 1400],
    ][Math.min(abl(cid, 1), 5)];
    set_src(cid, 17, breast[0]);
    add_src(cid, 3, breast[1]);
    add_src(cid, 4, breast[2]);
    const clit = [
      [40, 50],
      [160, 200],
      [700, 400],
      [1500, 600],
      [2400, 1000],
      [3600, 1400],
    ][Math.min(abl(cid, 0), 5)];
    add_src(cid, 0, clit[0]);
    add_src(cid, 4, clit[1]);
    const skill_rows = [
      [100, 100, 50, 100, 50, 0, 0, 0],
      [200, 200, 150, 150, 100, 50, 100, 0],
      [300, 300, 250, 200, 200, 100, 200, 50],
      [500, 400, 500, 300, 300, 150, 300, 100],
      [800, 500, 800, 500, 400, 250, 400, 300],
      [1200, 600, 1200, 800, 600, 400, 500, 500],
    ][Math.min(abl(player, 12), 5)];
    add_src(cid, 0, skill_rows[0]);
    add_src(cid, 1, skill_rows[1]);
    add_src(cid, 17, skill_rows[2]);
    add_src(cid, 3, skill_rows[3]);
    add_src(cid, 4, skill_rows[4]);
    add_src(cid, 10, skill_rows[5]);
    add_src(cid, 11, skill_rows[6]);
    let extra = skill_rows[7];
    const expose = [0.6, 1, 1.5, 2.4, 3.6, 5.8][Math.min(abl(cid, 17), 5)];
    const expose_add = [100, 200, 400, 700, 1200, 2000][
      Math.min(abl(cid, 17), 5)
    ];
    add_src(cid, 7, expose_add);
    add_src(cid, 10, expose_add);
    extra = times(extra, expose);
    add_src(cid, 0, extra);
    add_src(cid, 1, extra);
    add_src(cid, 3, extra);
    if (e0 >= EXPLV[3]) add_src(cid, 1, extra);
    if (tal(cid, 85)) times_src(cid, 3, 2);
  }
}

async function message_b121() {
  const cid = era_flag.target;
  const prev = era_flag.prevcom;
  const fainted = (passout_state.get() || 0) !== 0;
  const e0 = exp(cid, 0);
  if (prev === 34 && !fainted) {
    era.print(
      `${target_name()}用手扶在${player_name()}的胸部上、私处把整根阴茎都吞入了……`,
    );
    if (e0 <= 30) {
      era.print(`${target_name()}就这样前后摇晃着腰……`);
    } else if (e0 <= 50 && tal(cid, 121)) {
      era.print(`${target_name()}用阴茎压着${player_name()}的腹部……`);
    } else if (e0 <= 50) {
      era.print(`${target_name()}利用${player_name()}的阴毛刺激着阴蒂……`);
    } else if (e0 <= 80) {
      era.print(`${target_name()}扭动着腰、因被插入的愉悦感而喷出炽热的气息……`);
    } else if (e0 <= 120) {
      era.print(`${target_name()}沉腰下探、陶醉在被插到最深的欢愉之中……`);
      era.print('脆弱而敏感的子宫口绽放着，心神皆醉地做好了受孕的准备……');
    } else {
      era.print(
        `${target_name()}纵情地扭动着，腰身有节奏地不停颤抖，露出了牝奴的痴迷表情、口水流出来了……`,
      );
      era.print(
        '被播种的快感将理性彻底淹没了，成为了恳求种子不顾一切的牝奴的肉体……',
      );
    }
    return;
  }
  if (prev === 20 || prev === 128 || prev === 129 || prev === 130) {
    era.print(
      `抓住${target_name()}的腰、往最深处突进、子宫被敲击着发出咚咚咚的声音……`,
    );
  }
  if (
    prev === 21 ||
    prev === 131 ||
    prev === 132 ||
    prev === 133 ||
    prev === 134
  ) {
    era.print(
      `抓住${target_name()}的屁股、往最深处突进、子宫被敲击着发出咚咚咚的声音……`,
    );
  }
  if (prev === 22) {
    era.print(
      `紧紧地抱住${target_name()}的腰、把腰围都收细了，阴茎在子宫口不停打转……`,
    );
  }
  if (prev === 23) {
    era.print(`压着${target_name()}的腰往下拉、突进到最深处了……`);
  }
  if (prev === 612) {
    era.print(
      `${player_name()}在镜子前一步、逼着${target_name()}看着自己的痴态、`,
    );
    era.print(`压着${target_name()}的腰往下拉、突进到最深处了……`);
  }
  if (e0 <= 30 || (e0 >= 31 && e0 <= 50 && (prev === 21 || prev === 612))) {
    era.print(`${target_name()}觉得异物感太强了，很痛苦的样子……`);
  } else if (e0 <= 50 && tal(cid, 121)) {
    era.print(`${target_name()}在阴毛和肚脐之间摩擦着阴茎、漏出了呻吟声……`);
  } else if (e0 <= 50) {
    era.print(`${target_name()}用阴毛摩擦着阴蒂、漏出了呻吟声……`);
  } else if (e0 <= 80) {
    era.print(`${target_name()}发出了长长的甘甜吐息，因强烈的插入感咬紧牙关……`);
  } else if (e0 <= 120) {
    era.print(
      '子宫做好了接种的准备、扭动着纤细的腰、引导阴茎去到最深处那窟窿里……',
    );
    era.print(`${target_name()}子宫被重重地叩击着，嘴巴大张、身体剧烈地颤抖……`);
  } else {
    era.print(`突入到${target_name()}的子宫、狠狠地摇晃着她的身体、`);
    era.print(`${target_name()}发了疯似的、沉醉在牝奴能得到的最高快乐之中……`);
  }
}

// message_a121：无 A 支——射精文本由公共段出（见上）

/** com121：插入子宫口蹂躏。高级 COM。 */
async function com121() {
  const select = era_flag.selectcom;
  game.train.三人PLAY持续 = 0;
  // 同 com120：直选时体位名取上一条指令（AM `TRAIN_NAME_SELECT(67)` 的拼法）
  const pos_src = V_POSITION_IDS.has(select)
    ? select
    : V_POSITION_IDS.has(era_flag.prevcom)
      ? era_flag.prevcom
      : null;
  // 【2026-10-27 补丁】同 com120：升格抵达时补用套确认，否则裸射、ITEM:44 不涨。
  if (!(await confirm_condom())) return 0;
  if (Math.floor(game.train.自由调教跳转 / 1000) === 5) {
    game.train.自由调教跳转 = 0;
  }
  era.print(pos_src ? `${read_train_name(pos_src)}子宫口蹂躏` : '插入子宫口蹂躏');
  era_flag.selectcom = 121; // 回填号位
  // 【2026-10-22 操作者口径⑤】**这道门已删除**：原是本作自造的实行值 35
  //   （AM `COMF66/67` 本来就没有门）。删后回到 AM 的无门状态。
  await train_message_b();
  const cid = era_flag.target;
  game.train.伴V经验指令 = 1;
  if (tal(cid, 85) && !era_flag.assiplay && tal(cid, 0)) {
    game.train.主人导致处女丧失 = 1;
  }
  await com_ejac_player_sex();
  source121();
  // AM `COMF67:56-94`：露出+400 / 屈従·疼痛按（Ｖ感覚 + 子宮性感×3）阶梯 / 屈従×欲望阶梯
  {
    const v = abl(cid, 2) + (tal(cid, 349) ? 3 : 0);
    const d = v === 0 ? 100 : v === 1 ? 200 : v === 2 ? 500 : Math.min(1000 * v, 10000);
    const p = v === 0 ? 1000 : v === 1 ? 500 : v === 2 ? 200 : 0;
    am_insert_tail(cid, { extra_docile: d, extra_pain: p, prone_halve: true });
  }
  // 【拍板 2026-10-17 · 统一 AM 67 的源值】AM 的 `@SOURCE_COM67` = `SOURCE_COM60`
  //   （V 性交基础，= 上面 `source121()` 那一整套）**＋本命令段**。本作 121
  //   （升格到达的「插入子宫口蹂躏」）此前**只有 V 基础那半** ✗；167（可直选）
  //   只有本命令段那半。两条同属 AM 67 ⇒ 这里补上本命令段
  //   （`womb_play_67_segment` 与 `com167` 同一函数 ⇒ 数值一致）；`add_` 照 AM 的 `+=`。
  {
    const seg = womb_play_67_segment(cid);
    add_src(cid, 12, seg.shame);
    add_src(cid, 6, seg.pain);
    add_src(cid, 13, seg.docile);
  }
  await com_after_vagina_sex();
  return 1;
}

function palam_ladder(value) {
  if (value < PALAMLV[1]) return 0;
  if (value < PALAMLV[2]) return 1;
  if (value < PALAMLV[3]) return 2;
  if (value < PALAMLV[4]) return 3;
  if (value < PALAMLV[5]) return 4;
  return 5;
}

function append_term(parts, state, label, amount) {
  if (state.s) parts.push(amount >= 0 ? ' + ' : ' - ');
  else if (amount < 0) parts.push(' - ');
  parts.push(`${label}(${Math.abs(amount)})`);
  state.a += amount;
  state.s = 1;
}

function dirty_penalty_122() {
  const player = era_flag.player;
  const cid = era_flag.target;
  let y = 0;
  if (stain(player, 2) & 1) y += 1;
  if (stain(player, 2) & 4) y += 3;
  if (stain(player, 2) & 8) y += 7;
  if (stain(player, 2) & 16) y += 1;
  if (stain(player, 4) & 32) y += 3;
  if (tal(cid, 61)) y = Math.floor(y / 3);
  if (tal(cid, 62)) y *= 2;
  return Math.floor(y / 3);
}

async function order122() {
  const cid = era_flag.target;
  const player = era_flag.player;
  const { a, s, parts } = await com_order(0, 0);
  const state = { a, s };
  if (abl(cid, 11)) {
    append_term(
      parts,
      state,
      `${name_of('ablname', 11)}LV${abl(cid, 11)}`,
      abl(cid, 11) * 2,
    );
  }
  if (abl(cid, 16)) {
    append_term(
      parts,
      state,
      `${name_of('ablname', 16)}LV${abl(cid, 16)}`,
      abl(cid, 16) * 4,
    );
  }
  if (abl(cid, 32)) {
    append_term(
      parts,
      state,
      `${name_of('ablname', 32)}LV${abl(cid, 32)}`,
      abl(cid, 32),
    );
  }
  const mark1 = Math.floor(era.get(`mark:${cid}:1`) || 0);
  if (mark1) {
    append_term(parts, state, `${name_of('markname', 1)}LV${mark1}`, mark1 * 2);
  }
  const lust = palam_ladder(palam(cid, 5));
  if (lust) {
    append_term(parts, state, `${name_of('palamname', 5)}LV${lust}`, lust * 3);
  }
  if (tal(cid, 35)) append_term(parts, state, name_of('talentname', 35), -1);
  if (tal(cid, 71)) append_term(parts, state, name_of('talentname', 71), -3);
  if (tal(cid, 82) && tal(player, 122)) {
    append_term(parts, state, name_of('talentname', 82), -7);
  }
  if (tal(cid, 85) && !era_flag.assiplay) {
    append_term(parts, state, name_of('talentname', 85), 3);
    state.s = 3; // 置符号旗标（数值沿用 3）
  }
  if (tal(player, 121)) {
    append_term(parts, state, name_of('talentname', 121), 8);
  }
  if (tequip(cid, 21)) {
    append_term(parts, state, name_of('itemname', 26), 6);
  }
  const y = dirty_penalty_122();
  if (y) {
    const dirty_label = tal(cid, 61)
      ? `脏、${name_of('talentname', 61)}`
      : tal(cid, 62)
        ? `脏、${name_of('talentname', 62)}`
        : '脏';
    append_term(parts, state, dirty_label, -y);
  }
  parts.push(` = ${state.a}`);
  parts.push(state.a < 20 ? ' < ' : state.a === 20 ? ' = ' : ' > ');
  parts.push('实行值20');
  // 【0.5.0 需求 4 补丁 2026-10-25】静默探测（见 exec-gate.js）
  if (exec_gate.is_probing()) exec_gate.verdict(state.a, 20, parts);
  era.print(parts.join(''));
  await era.waitAnyKey();
  return state.a >= 20;
}

function source122() {
  const cid = era_flag.target;
  const player = era_flag.player;
  add_lose(cid, 0, 30);
  add_lose(cid, 1, 90);
  set_src(cid, 12, 250);
  set_src(cid, 13, 400);
  set_src(cid, 14, 300);
  set_src(cid, 11, [200, 120, 60, 20, 0, 0][Math.min(abl(cid, 10), 5)]);
  const clit = [
    [20, 0, 0, 20, 0.8],
    [80, 10, 50, 20, 0.9],
    [350, 50, 100, 20, 1],
    [750, 100, 300, 20, 1.1],
    [1200, 700, 600, 20, 1.2],
    [1750, 2000, 1000, 20, 1.3],
  ][Math.min(abl(cid, 0), 5)];
  set_src(cid, 0, clit[0]);
  set_src(cid, 4, clit[1]);
  set_src(cid, 5, clit[2]);
  set_src(cid, 13, clit[3]);
  times_src(cid, 12, clit[4]);
  const skill = [0.5, 0.8, 1, 1.1, 1.3, 1.5][Math.min(abl(cid, 12), 5)];
  times_src(cid, 4, skill);
  times_src(cid, 5, skill);
  times_src(cid, 13, skill);
  const player_clit = [
    [0.8, 0.5],
    [0.9, 0.7],
    [1, 1],
    [1.1, 1.2],
    [1.2, 1.4],
    [1.3, 1.7],
  ][Math.min(abl(player, 0), 5)];
  times_src(cid, 4, player_clit[0]);
  times_src(cid, 5, player_clit[1]);
  const lube = palam_ladder(palam(cid, 3));
  times_src(cid, 0, [0.5, 0.75, 1, 1.5, 2, 2.5][lube]);
  times_src(cid, 5, [0.6, 0.8, 1, 1.2, 1.4, 1.6][lube]);
}

function ejac122() {
  const cid = era_flag.target;
  const player = era_flag.player;
  let b = [1500, 2100, 2900, 4000, 5000, 6000][Math.min(abl(cid, 12), 5)];
  b = times(b, [0.8, 0.9, 1, 1.1, 1.2, 1.3][Math.min(abl(cid, 10), 5)]);
  b = times(b, [0.5, 0.8, 1.2, 1.5, 1.8, 2.4][palam_ladder(palam(cid, 3))]);
  b = times(b, [1, 1.5, 2, 2.5, 3.5, 5][Math.min(abl(player, 0), 5)]);
  const e = settle_ejaculation_gauge(
    player,
    tal(player, 121) || tal(player, 122) ? b : 0,
  );
  if (e) {
    times_src(cid, 4, 3);
    const poison = [
      [0, 2, 6],
      [500, 3, 4.5],
      [1200, 4, 3.5],
      [3000, 6, 3],
      [6000, 9, 2],
      [12000, 15, 1.5],
    ][Math.min(abl(cid, 32), 5)];
    set_src(cid, 7, poison[0]);
    times_src(cid, 5, poison[1]);
    times_src(cid, 13, poison[2]);
  }
  if (e === 2) {
    times_src(cid, 7, 2);
    times_src(cid, 5, 1.5);
    era.add(`exp:${player}:3`, 2);
    chara(cid).dungeon.精液经验 += 9;
    era.print('大量射精');
    era.print('精液经验+9');
    era.set(`stain:${player}:2`, stain(player, 2) | 4);
    game.train.股间射精 = 2;
  } else if (e === 1) {
    era.add(`exp:${player}:3`, 1);
    chara(cid).dungeon.精液经验 += 3;
    era.print('射精');
    era.print('精液经验+3');
    era.set(`stain:${player}:2`, stain(player, 2) | 4);
    game.train.股间射精 = 1;
  }
  const merged = stain(cid, 2) | stain(player, 2);
  era.set(`stain:${cid}:2`, merged);
  era.set(`stain:${player}:2`, merged);
  if (tal(cid, 122) === 1 && tal(player, 122) === 1) {
    era.print(`${name_of('expname', 41)}+8`);
    era.add(`exp:${cid}:41`, 8);
  }
  if (!era_flag.assiplay && abl(cid, 0) >= 3) {
    game.train.主人经验 += 1;
  }
  game.train.快乐经验 = 1;
}

async function message_b122() {
  if (palam(era_flag.target, 3) > PALAMLV[3]) {
    era.print(
      `${player_nickname()}用${target_name()}已经湿掉的阴茎摩擦着自己的阴茎……`,
    );
  } else {
    era.print(`${player_nickname()}和${target_name()}用勃起的阴茎相互摩擦着……`);
  }
}

// message_a122：无 A 支——射精文本由公共段出（见上）

/** com122：阴茎互捅。可直选。 */
async function com122() {
  era.print('阴茎互捅');
  if (!(await order122())) return 0;
  await train_message_b();
  source122();
  ejac122();
  return 1;
}

function dirty_penalty_123() {
  const player = era_flag.player;
  const cid = era_flag.target;
  let y = 0;
  if (stain(player, 2) & 1) y += 1;
  if (stain(player, 2) & 4) y += 3;
  if (stain(player, 2) & 8) y += 7;
  if (stain(player, 2) & 16) y += 1;
  if (stain(player, 4) & 32) y += 3;
  if (tal(cid, 61)) y = Math.floor(y / 3);
  if (tal(cid, 62)) y *= 2;
  return y;
}

async function order123(y) {
  const cid = era_flag.target;
  const player = era_flag.player;
  const { a, s, parts } = await com_order(0, 0);
  const state = { a, s };
  if (abl(cid, 11)) {
    append_term(
      parts,
      state,
      `${name_of('ablname', 11)}LV${abl(cid, 11)}`,
      abl(cid, 11),
    );
  }
  if (abl(cid, 16)) {
    append_term(
      parts,
      state,
      `${name_of('ablname', 16)}LV${abl(cid, 16)}`,
      abl(cid, 16) * 4,
    );
  }
  if (abl(cid, 32)) {
    append_term(
      parts,
      state,
      `${name_of('ablname', 32)}LV${abl(cid, 32)}`,
      abl(cid, 32) * 3,
    );
  }
  const mark1 = Math.floor(era.get(`mark:${cid}:1`) || 0);
  if (mark1) {
    append_term(parts, state, `${name_of('markname', 1)}LV${mark1}`, mark1);
  }
  const lust = palam_ladder(palam(cid, 5));
  if (lust) {
    append_term(parts, state, `${name_of('palamname', 5)}LV${lust}`, lust);
  }
  if (tal(cid, 35)) append_term(parts, state, name_of('talentname', 35), -3);
  if (tal(cid, 61)) append_term(parts, state, name_of('talentname', 61), 1);
  if (tal(cid, 62)) append_term(parts, state, name_of('talentname', 62), -3);
  if (tal(cid, 63)) append_term(parts, state, name_of('talentname', 63), 6);
  if (tal(cid, 71)) append_term(parts, state, name_of('talentname', 71), -3);
  if (tal(cid, 82) && tal(player, 122)) {
    append_term(parts, state, name_of('talentname', 82), -12);
  }
  if (tal(cid, 85) && !era_flag.assiplay) {
    append_term(parts, state, name_of('talentname', 85), 5);
  }
  if (tal(player, 121)) {
    append_term(parts, state, name_of('talentname', 121), 8);
  }
  if (y) {
    const dirty_label = tal(cid, 61)
      ? `脏、${name_of('talentname', 61)}`
      : tal(cid, 62)
        ? `脏、${name_of('talentname', 62)}`
        : '脏';
    append_term(parts, state, dirty_label, -y);
  }
  parts.push(` = ${state.a}`);
  parts.push(state.a < 36 ? ' < ' : state.a === 36 ? ' = ' : ' > ');
  parts.push('实行值36');
  // 【0.5.0 需求 4 补丁 2026-10-25】静默探测（见 exec-gate.js）
  if (exec_gate.is_probing()) exec_gate.verdict(state.a, 36, parts);
  era.print(parts.join(''));
  await era.waitAnyKey();
  return state.a >= 36;
}

function source123(y) {
  const cid = era_flag.target;
  if (tal(cid, 47)) {
    add_lose(cid, 0, 20);
    add_lose(cid, 1, 80);
  } else {
    add_lose(cid, 0, 30);
    add_lose(cid, 1, 160);
  }
  set_src(cid, 13, 2200);
  set_src(cid, 14, 900);
  set_src(cid, 8, y * 40 + 100);
  const service = [
    [620, 150, 4],
    [700, 300, 2.5],
    [820, 600, 1.5],
    [940, 900, 1],
    [1100, 1500, 0.5],
    [1260, 2200, 0.1],
  ][Math.min(abl(cid, 16), 5)];
  set_src(cid, 4, service[0]);
  set_src(cid, 5, service[1]);
  times_src(cid, 8, service[2]);
  let breast = [100, 200, 400, 800, 1200, 1500][Math.min(abl(cid, 1), 5)];
  if (tal(cid, 110)) breast = times(breast, 1.2);
  else if (tal(cid, 119)) breast = times(breast, 1.3);
  if (tal(cid, 108)) breast = times(breast, 1.2);
  else if (tal(cid, 107)) breast = times(breast, 0.7);
  add_src(cid, 17, breast);
  const skill = [0.8, 1, 1.2, 1.5, 2, 2.5][Math.min(abl(cid, 12), 5)];
  times_src(cid, 4, skill);
  times_src(cid, 5, skill);
}

function gauge123() {
  const cid = era_flag.target;
  const player = era_flag.player;
  let b = [1200, 1700, 2300, 3000, 3600, 4200][Math.min(abl(cid, 12), 5)];
  b = times(b, [0.8, 0.9, 1, 1.1, 1.2, 1.3][Math.min(abl(cid, 10), 5)]);
  b = times(b, [0.5, 0.8, 1.2, 1.5, 1.8, 2.4][Math.min(abl(cid, 13), 5)]);
  b = times(b, [1, 1.2, 1.3, 1.5, 1.7, 2][Math.min(abl(cid, 32), 5)]);
  if (tal(cid, 52)) b = times(b, 2);
  b = times(b, [1, 1.5, 2, 2.5, 3.5, 5][Math.min(abl(player, 0), 5)]);
  if (tal(cid, 119)) b = times(b, 1.3);
  else if (tal(cid, 114)) b = times(b, 1.2);
  else if (tal(cid, 110)) b = times(b, 1.1);
  // ELSEIF TALENT:110 贫乳 ×0.90 与上一支巨乳同一条件，死代码
  const e = settle_ejaculation_gauge(
    player,
    tal(player, 119) || tal(player, 122) || tal(player, 121) ? b : 0,
  );
  return { b, e };
}

function ejac123(e) {
  const cid = era_flag.target;
  const player = era_flag.player;
  if (e) {
    times_src(cid, 4, 3);
    const poison = [
      [0, 2, 6],
      [500, 3, 4.5],
      [1200, 4, 3.5],
      [3000, 6, 3],
      [6000, 9, 2],
      [12000, 15, 1.5],
    ][Math.min(abl(cid, 32), 5)];
    set_src(cid, 7, poison[0]);
    times_src(cid, 5, poison[1]);
    times_src(cid, 13, poison[2]);
  }
  if (e === 2) {
    times_src(cid, 7, 2);
    times_src(cid, 5, 1.5);
    era.add(`exp:${player}:3`, 2);
    chara(cid).dungeon.精液经验 += 9;
    era.print('大量射精');
    era.print('精液经验+9');
    era.set(`stain:${player}:2`, stain(player, 2) | 4);
    game.train.口中射精 = 2;
    if (Math.floor(Math.random() * 5) === 0 && tal(cid, 340)) {
      era.set(`cflag:${cid}:113`, 4);
    }
  } else if (e === 1) {
    era.add(`exp:${player}:3`, 1);
    chara(cid).dungeon.精液经验 += 3;
    era.print('射精');
    era.print('精液经验+3');
    era.set(`stain:${player}:2`, stain(player, 2) | 4);
    game.train.口中射精 = 1;
    if (Math.floor(Math.random() * 10) === 0 && tal(cid, 340)) {
      era.set(`cflag:${cid}:113`, 4);
    }
  }
  return e;
}

function after123(e) {
  const cid = era_flag.target;
  const player = era_flag.player;
  const merged = stain(cid, 0) | stain(player, 2);
  era.set(`stain:${cid}:0`, merged);
  era.set(`stain:${player}:2`, merged);
  if (abl(cid, 16) >= 2 && abl(cid, 12) >= 2) {
    era.set(`stain:${player}:2`, 2);
    if (e >= 1) game.train.口交射精后 = 1;
  }
  if (tal(cid, 122) === 0 && tal(player, 122) === 0) {
    era.print(`${name_of('expname', 40)}+7`);
    era.add(`exp:${cid}:40`, 7);
  } else if (tal(cid, 122) === 1 && tal(player, 122) === 1) {
    era.print(`${name_of('expname', 41)}+7`);
    era.add(`exp:${cid}:41`, 7);
  }
  if (!era_flag.assiplay && exp(cid, 0) >= EXPLV[3]) {
    game.train.主人经验 += 1;
  }
  if ((era.get(`cflag:${cid}:16`) || 0) === -1) {
    era.set(`cflag:${cid}:16`, 201); // 201 = 阴茎；不可把角色号加进编码（2026-10-25 修）
    era.set(`cstr:${cid}:4`, chara_callname(player));
    era.set('tflag:13', 1);
  }
  const love = tal(cid, 122) ? 2 : 1;
  if ((era.get(`cflag:${cid}:2`) || 0) >= 1000 && !era_flag.assiplay) {
    era.print(`${name_of('expname', 23)}+${love}`);
    era.add(`exp:${cid}:23`, love);
  }
  if (tal(player, 121)) set_src(cid, 13, Math.floor(src(cid, 13) / 2));
  game.train.快乐经验 = 1;
  game.train.屈服刻印结算 = 3;
}

async function message_b123() {
  const cid = era_flag.target;
  let line = target_name();
  if (tal(cid, 85)) line += '一边时不时带着可爱又温顺的表情偷看着你、一边';
  if (tal(cid, 109)) {
    line += '挤着小小的胸部摩擦着阴茎、用舌头侍奉着龟头……';
  } else if (tal(cid, 110)) {
    line += '用波涛汹涌的巨乳包裹着阴茎、伸头舔舐着阴茎……';
  } else if (tal(cid, 114)) {
    line +=
      '双峰合拢、用令人目眩魂摇的沟壑将阴茎淹没其中，低头把脸埋入自己深深的乳沟之间、仔细地舔舐着阴茎……';
  } else {
    line += '用胸部夹着阴茎、舔舐刺激着……';
  }
  era.print(line);
}

// message_a123：无 A 支——射精文本由公共段出（见上）

/** com123：乳夹口交。高级 COM。 */
async function com123() {
  // 【0.5.0 需求 4 补丁 2026-10-25】静默探测不写号位
  if (!exec_gate.is_probing()) era_flag.selectcom = 123; // 升格抵达时回填号位
  era.print('乳夹口交');
  const y = dirty_penalty_123();
  if (!(await order123(y))) return 0;
  await train_message_b();
  era.print(`${name_of('expname', 22)}+1`);
  chara(era_flag.target).dungeon.口交经验 += 1;
  source123(y);
  const { b, e } = gauge123();
  ejac123(e);
  await com_ejac_player_milk(b);
  after123(e);
  return 1;
}

function dirty_penalty_124() {
  const player = era_flag.player;
  let y = 0;
  if (stain(player, 2) & 1) y += 1;
  if (stain(player, 2) & 4) y += 3;
  if (stain(player, 2) & 8) y += 7;
  if (stain(player, 2) & 16) y += 1;
  if (stain(player, 4) & 32) y += 3;
  return y;
}

// 【2026-10-24 拍板 2B】深喉（com124）的实行值门改用 AM 150 ディープスロート
//   （阈值 60，am_gate_ok(150) 在 com124 内直调——升格号在执行前门查不到）；
//   原 MW 式判定保留在下面，**现仅供 com126 手搓口交使用**（阈值 40 不变，
//   该指令不在本次拍板范围）。
async function order124(y) {
  const cid = era_flag.target;
  const player = era_flag.player;
  const { a, s, parts } = await com_order(0, 0);
  const state = { a, s };
  if (abl(cid, 11)) {
    append_term(
      parts,
      state,
      `${name_of('ablname', 11)}LV${abl(cid, 11)}`,
      abl(cid, 11),
    );
  }
  if (abl(cid, 16)) {
    append_term(
      parts,
      state,
      `${name_of('ablname', 16)}LV${abl(cid, 16)}`,
      abl(cid, 16) * 4,
    );
  }
  if (abl(cid, 32)) {
    append_term(
      parts,
      state,
      `${name_of('ablname', 32)}LV${abl(cid, 32)}`,
      abl(cid, 32) * 3,
    );
  }
  const mark1 = Math.floor(era.get(`mark:${cid}:1`) || 0);
  if (mark1) {
    append_term(parts, state, `${name_of('markname', 1)}LV${mark1}`, mark1);
  }
  const lust = palam_ladder(palam(cid, 5));
  if (lust) {
    append_term(parts, state, `${name_of('palamname', 5)}LV${lust}`, lust);
  }
  if (tal(cid, 35)) append_term(parts, state, name_of('talentname', 35), -1);
  if (tal(cid, 61)) append_term(parts, state, name_of('talentname', 61), 1);
  if (tal(cid, 62)) append_term(parts, state, name_of('talentname', 62), -3);
  if (tal(cid, 63)) append_term(parts, state, name_of('talentname', 63), 6);
  if (tal(cid, 71)) append_term(parts, state, name_of('talentname', 71), -1);
  if (tal(cid, 82) && tal(player, 122)) {
    append_term(parts, state, name_of('talentname', 82), -12);
  }
  if (tal(cid, 85) && !era_flag.assiplay) {
    append_term(parts, state, name_of('talentname', 85), 5);
  }
  if (tal(player, 121)) {
    append_term(parts, state, name_of('talentname', 121), 8);
  }
  if (tequip(cid, 89) && tal(cid, 136) === 0) {
    append_term(parts, state, name_of('itemname', 22), -15);
  }
  if (y) {
    const dirty_label = tal(cid, 61)
      ? `脏、${name_of('talentname', 61)}`
      : tal(cid, 62)
        ? `脏、${name_of('talentname', 62)}`
        : '脏';
    append_term(parts, state, dirty_label, -y);
  }
  parts.push(` = ${state.a}`);
  parts.push(state.a < 40 ? ' < ' : state.a === 40 ? ' = ' : ' > ');
  parts.push('实行值40');
  // 【0.5.0 需求 4 补丁 2026-10-25】静默探测（见 exec-gate.js）
  if (exec_gate.is_probing()) exec_gate.verdict(state.a, 40, parts);
  era.print(parts.join(''));
  await era.waitAnyKey();
  return state.a >= 40;
}

function source124(y) {
  const cid = era_flag.target;
  if (tal(cid, 47)) {
    add_lose(cid, 0, 20);
    add_lose(cid, 1, 90);
  } else {
    add_lose(cid, 0, 50);
    add_lose(cid, 1, 150);
  }
  set_src(cid, 6, 200);
  set_src(cid, 13, 1800);
  set_src(cid, 14, 600);
  set_src(cid, 8, y * 40 + 100);
  const service = [
    [620, 150, 4],
    [700, 300, 2.5],
    [820, 600, 1.5],
    [940, 900, 1],
    [1100, 1500, 0.5],
    [1260, 2200, 0.1],
  ][Math.min(abl(cid, 16), 5)];
  set_src(cid, 4, service[0]);
  set_src(cid, 5, service[1]);
  times_src(cid, 8, service[2]);
  const skill = [0.5, 0.8, 1, 1.2, 1.5, 2][Math.min(abl(cid, 12), 5)];
  times_src(cid, 4, skill);
  times_src(cid, 5, skill);
}

function gauge124() {
  const cid = era_flag.target;
  const player = era_flag.player;
  let b = [1500, 2000, 2600, 3200, 4000, 4800][Math.min(abl(cid, 12), 5)];
  b = times(b, [0.5, 0.8, 1, 1.2, 1.5, 2][Math.min(abl(cid, 10), 5)]);
  b = times(b, [0.5, 0.8, 1.2, 1.5, 1.8, 2.4][Math.min(abl(cid, 13), 5)]);
  b = times(b, [1, 1.2, 1.3, 1.5, 1.7, 2][Math.min(abl(cid, 32), 5)]);
  if (tal(cid, 52)) b = times(b, 2);
  b = times(b, [1, 1.5, 2, 2.5, 3.5, 5][Math.min(abl(player, 0), 5)]);
  const e = settle_ejaculation_gauge(
    player,
    tal(player, 119) || tal(player, 122) || tal(player, 121) ? b : 0,
  );
  return { b, e };
}

function ejac124(e) {
  const cid = era_flag.target;
  const player = era_flag.player;
  if (e) {
    times_src(cid, 4, 3);
    const poison = [
      [0, 2, 4],
      [500, 3, 3],
      [1200, 4, 2.5],
      [3000, 6, 2],
      [6000, 9, 1.5],
      [12000, 15, 1],
    ][Math.min(abl(cid, 32), 5)];
    set_src(cid, 7, poison[0]);
    times_src(cid, 5, poison[1]);
    times_src(cid, 13, poison[2]);
  }
  if (e === 2) {
    times_src(cid, 7, 2);
    times_src(cid, 5, 1.5);
    era.add(`exp:${player}:3`, 2);
    chara(cid).dungeon.精液经验 += 9;
    era.print('大量射精');
    era.print('精液经验+9');
    era.set(`stain:${player}:2`, stain(player, 2) | 4);
    game.train.口中射精 = 2;
    if (Math.floor(Math.random() * 5) === 0 && tal(cid, 340)) {
      era.set(`cflag:${cid}:113`, 4);
    }
  } else if (e === 1) {
    era.add(`exp:${player}:3`, 1);
    chara(cid).dungeon.精液经验 += 3;
    era.print('射精');
    era.print('精液经验+3');
    era.set(`stain:${player}:2`, stain(player, 2) | 4);
    game.train.口中射精 = 1;
    if (Math.floor(Math.random() * 10) === 0 && tal(cid, 340)) {
      era.set(`cflag:${cid}:113`, 4);
    }
  }
  return e;
}

function after124(e) {
  const cid = era_flag.target;
  const player = era_flag.player;
  const merged = stain(cid, 0) | stain(player, 2);
  era.set(`stain:${cid}:0`, merged);
  era.set(`stain:${player}:2`, merged);
  if (abl(cid, 16) >= 2 && abl(cid, 12) >= 2) {
    era.set(`stain:${player}:2`, 2);
    if (e >= 1) game.train.口交射精后 = 1;
  }
  if (tal(cid, 122) === 0 && tal(player, 122) === 0) {
    era.print(`${name_of('expname', 40)}+7`);
    era.add(`exp:${cid}:40`, 7);
  } else if (tal(cid, 122) === 1 && tal(player, 122) === 1) {
    era.print(`${name_of('expname', 41)}+7`);
    era.add(`exp:${cid}:41`, 7);
  }
  if (!era_flag.assiplay && exp(cid, 0) >= EXPLV[3]) {
    game.train.主人经验 += 1;
  }
  if ((era.get(`cflag:${cid}:16`) || 0) === -1) {
    era.set(`cflag:${cid}:16`, 201);
    era.set(`cstr:${cid}:4`, chara_callname(player));
    era.set('tflag:13', 1);
  }
  const love = tal(cid, 122) ? 2 : 1;
  if ((era.get(`cflag:${cid}:2`) || 0) >= 1000 && !era_flag.assiplay) {
    era.print(`${name_of('expname', 23)}+${love}`);
    era.add(`exp:${cid}:23`, love);
  }
  if (tal(player, 121)) set_src(cid, 13, Math.floor(src(cid, 13) / 2));
  game.train.快乐经验 = 1;
  game.train.屈服刻印结算 = 2;
}

async function message_b124() {
  const cid = era_flag.target;
  let line = target_name();
  if (tal(cid, 85)) line += '一边带着对你朝思暮想的神情看着你、一边';
  if (tal(cid, 52)) line += '用舌头灵活地缠绕着棒身、';
  line += '用喉咙最深处对阴茎又吸又夹';
  line += tal(cid, 16) >= 3 ? '、被淫秽的声音深深地刺激着…' : '…';
  era.print(line);
}

// message_a124：无 A 支——射精文本由公共段出（见上）

/** com124：深喉。高级 COM。 */
async function com124() {
  // 【0.5.0 需求 4 补丁 2026-10-25】静默探测不写号位
  if (!exec_gate.is_probing()) era_flag.selectcom = 124; // 升格抵达时回填号位
  era.print('深喉');
  const y = dirty_penalty_124();
  // 【2026-10-24 拍板 2B】AM 150 ディープスロート（60）；原 order124 判定不再用于深喉
  //   （同函数保留给 com126 手搓口交，阈值 40 不变）
  if (!(await am_gate_ok(150))) return 0;
  await train_message_b();
  era.print(`${name_of('expname', 22)}+1`);
  chara(era_flag.target).dungeon.口交经验 += 1;
  source124(y);
  const { b, e } = gauge124();
  ejac124(e);
  await com_ejac_player_milk(b);
  after124(e);
  return 1;
}

function dirty_penalty_125() {
  const player = era_flag.player;
  const cid = era_flag.target;
  let y = 0;
  if (stain(player, 2) & 1) y += 1;
  if (stain(player, 2) & 4) y += 3;
  if (stain(player, 2) & 8) y += 7;
  if (stain(player, 2) & 16) y += 1;
  if (stain(player, 4) & 32) y += 3;
  if (tequip(cid, 89)) y = 7;
  if (tal(cid, 61)) y = Math.floor(y / 3);
  if (tal(cid, 62)) y *= 2;
  return y;
}

async function order125(y) {
  const cid = era_flag.target;
  const player = era_flag.player;
  const { a, s, parts } = await com_order(0, 0);
  const state = { a, s };
  if (abl(cid, 11)) {
    append_term(
      parts,
      state,
      `${name_of('ablname', 11)}LV${abl(cid, 11)}`,
      abl(cid, 11),
    );
  }
  if (abl(cid, 16)) {
    append_term(
      parts,
      state,
      `${name_of('ablname', 16)}LV${abl(cid, 16)}`,
      abl(cid, 16) * 4,
    );
  }
  if (abl(cid, 32)) {
    append_term(
      parts,
      state,
      `${name_of('ablname', 32)}LV${abl(cid, 32)}`,
      abl(cid, 32) * 3,
    );
  }
  if (abl(cid, 17)) {
    append_term(
      parts,
      state,
      `${name_of('ablname', 17)}LV${abl(cid, 17)}`,
      abl(cid, 17) * 4,
    );
  }
  if (abl(cid, 31)) {
    append_term(
      parts,
      state,
      `${name_of('ablname', 31)}LV${abl(cid, 31)}`,
      abl(cid, 31) * 3,
    );
  }
  const mark1 = Math.floor(era.get(`mark:${cid}:1`) || 0);
  if (mark1) {
    append_term(parts, state, `${name_of('markname', 1)}LV${mark1}`, mark1);
  }
  const lust = palam_ladder(palam(cid, 5));
  if (lust) {
    append_term(parts, state, `${name_of('palamname', 5)}LV${lust}`, lust);
  }
  if (tal(cid, 20)) append_term(parts, state, name_of('talentname', 20), -5);
  if (tal(cid, 35)) append_term(parts, state, name_of('talentname', 35), -1);
  if (tal(cid, 61)) append_term(parts, state, name_of('talentname', 61), 1);
  if (tal(cid, 62)) append_term(parts, state, name_of('talentname', 62), -3);
  if (tal(cid, 63)) append_term(parts, state, name_of('talentname', 63), 6);
  if (tal(cid, 71)) append_term(parts, state, name_of('talentname', 71), -1);
  if (tal(cid, 82) && tal(player, 122)) {
    append_term(parts, state, name_of('talentname', 82), -12);
  }
  if (tal(cid, 85) && !era_flag.assiplay) {
    append_term(parts, state, name_of('talentname', 85), 5);
  }
  if (tal(player, 121)) {
    append_term(parts, state, name_of('talentname', 121), 8);
  }
  if (tequip(cid, 89) && tal(cid, 136) === 0) {
    append_term(parts, state, name_of('itemname', 22), -15);
  }
  if (y) {
    const dirty_label = tal(cid, 61)
      ? `脏、${name_of('talentname', 61)}`
      : tal(cid, 62)
        ? `脏、${name_of('talentname', 62)}`
        : '脏';
    append_term(parts, state, dirty_label, -y);
  }
  let v = 50;
  if (tequip(cid, 53)) v += 10;
  if (tequip(cid, 18)) v += 3;
  if (tequip(cid, 11)) v += 5;
  if (tequip(cid, 13)) v += 5;
  parts.push(` = ${state.a}`);
  parts.push(state.a < v ? ' < ' : state.a === v ? ' = ' : ' > ');
  parts.push(`实行值${v}`);
  // 【0.5.0 需求 4 补丁 2026-10-25】静默探测（见 exec-gate.js）
  if (exec_gate.is_probing()) exec_gate.verdict(state.a, v, parts);
  era.print(parts.join(''));
  await era.waitAnyKey();
  return state.a >= v;
}

function apply_lube_lust_obey(va, vb, vc, cid) {
  const lube = palam(cid, 3);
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
  const lust_m = palam_ladder(palam(cid, 5));
  const lust = [0.8, 0.9, 1, 1.1, 1.2, 1.2][lust_m];
  va = times(va, lust);
  vb = times(vb, lust);
  const obey = [0.8, 0.9, 1, 1.1, 1.2, 1.3][Math.min(abl(cid, 10), 5)];
  va = times(va, obey);
  vb = times(vb, obey);
  return { va, vb, vc };
}

function source125(y) {
  const cid = era_flag.target;
  if (tal(cid, 47)) {
    add_lose(cid, 0, 20);
    add_lose(cid, 1, 70);
  } else {
    add_lose(cid, 0, 30);
    add_lose(cid, 1, 150);
  }
  set_src(cid, 13, 1500);
  set_src(cid, 14, 500);
  set_src(cid, 8, y * 40 + 100);

  let va = 0;
  let vb = 0;
  let vc = 0;
  let vd = 0;
  const va_tiers = [
    [40, 150],
    [120, 400],
    [300, 700],
    [500, 900],
    [650, 1000],
    [850, 1200],
  ];
  const clit = [
    [15, 2000, 500],
    [50, 2300, 800],
    [300, 2600, 1200],
    [700, 2900, 1900],
    [1100, 3200, 2500],
    [1600, 3500, 3000],
  ][Math.min(abl(cid, 0), 5)];
  set_src(cid, 0, clit[0]);
  set_src(cid, 12, clit[1]);
  set_src(cid, 13, clit[2]);
  set_src(cid, 17, [15, 50, 300, 700, 1100, 1600][Math.min(abl(cid, 1), 5)]);

  if (tequip(cid, 11)) {
    const row = va_tiers[Math.min(abl(cid, 2), 5)];
    va += row[0];
    vd += row[1];
    const e0 = exp(cid, 0);
    if (e0 < EXPLV[2]) {
      va = times(va, 0.6);
      vc += 150;
    } else if (e0 < EXPLV[3]) {
      va = times(va, 1);
      vc += 20;
    } else if (e0 < EXPLV[4]) {
      va = times(va, 1.2);
    } else if (e0 < EXPLV[5]) {
      va = times(va, 1.4);
    } else {
      va = times(va, 1.6);
    }
    if (tal(cid, 103)) {
      vc = times(vc, 1.5);
      vd = times(vd, 1.5);
    } else if (tal(cid, 104)) {
      vc = times(vc, 0.6);
      vd = times(vd, 0.6);
    }
    add_src(cid, 13, vd);
  }

  if (tequip(cid, 13)) {
    add_lose(cid, 0, 30);
    add_lose(cid, 1, 80);
    const row = va_tiers[Math.min(abl(cid, 3), 5)];
    vb += row[0];
    vd += row[1];
    const e1 = exp(cid, 1);
    if (e1 < EXPLV[1]) {
      vb = times(vb, 0.5);
      vc += 1000;
    } else if (e1 < EXPLV[2]) {
      vb = times(vb, 1);
      vc += 150;
    } else if (e1 < EXPLV[3]) {
      vb = times(vb, 1.1);
      vc += 20;
    } else if (e1 < EXPLV[4]) {
      vb = times(vb, 1.2);
    } else if (e1 < EXPLV[5]) {
      vb = times(vb, 1.4);
    } else {
      vb = times(vb, 1.6);
    }
    if (tal(cid, 105)) {
      vc = times(vc, 1.5);
      vd = times(vd, 1.5);
    } else if (tal(cid, 106)) {
      vc = times(vc, 0.6);
      vd = times(vd, 0.6);
    }
    add_src(cid, 13, vd);
  }

  if (tequip(cid, 18)) {
    const shower_c = [
      [150, 1000, 50],
      [400, 1300, 80],
      [800, 1600, 120],
      [1200, 1900, 190],
      [1500, 2200, 250],
      [1800, 2500, 300],
    ][Math.min(abl(cid, 0), 5)];
    set_src(cid, 0, shower_c[0]);
    set_src(cid, 12, shower_c[1]);
    set_src(cid, 13, shower_c[2]);
    const shower_v = [
      [0, 0],
      [100, 300],
      [200, 400],
      [300, 500],
      [400, 600],
      [500, 700],
    ][Math.min(abl(cid, 2), 5)];
    set_src(cid, 1, shower_v[0]);
    vd = shower_v[1];
    const shower_a = va_tiers[Math.min(abl(cid, 3), 5)];
    vb = shower_a[0];
    vd += shower_a[1];
    if (tal(cid, 103)) {
      times_src(cid, 6, 1.5);
      vd = times(vd, 1.5);
    } else if (tal(cid, 104)) {
      times_src(cid, 6, 0.6);
      vd = times(vd, 0.6);
    }
    if (tal(cid, 105)) {
      times_src(cid, 6, 1.5);
      vd = times(vd, 1.5);
    } else if (tal(cid, 106)) {
      times_src(cid, 6, 0.6);
      vd = times(vd, 0.6);
    }
    add_src(cid, 13, vd);
  } else {
    vb = 0;
    set_src(cid, 2, 0);
    va = 0;
    set_src(cid, 1, 0);
  }

  if (tequip(cid, 11) || tequip(cid, 13)) {
    const e = abl(cid, 2) + abl(cid, 3);
    const decay =
      e <= 1
        ? 1
        : e <= 3
          ? 0.9
          : e <= 5
            ? 0.8
            : e <= 7
              ? 0.7
              : e <= 9
                ? 0.6
                : 0.5;
    times_src(cid, 0, decay);
    times_src(cid, 17, decay);
    ({ va, vb, vc } = apply_lube_lust_obey(va, vb, vc, cid));
    if (tal(cid, 99)) vc = times(vc, 0.8);
    if (tal(cid, 100)) vc = times(vc, 2);
    if (tal(cid, 30)) vc = times(vc, 3);
    set_src(cid, 1, va);
    set_src(cid, 2, vb);
    set_src(cid, 6, vc);
  }

  if (tequip(cid, 18)) {
    ({ va, vb, vc } = apply_lube_lust_obey(va, vb, vc, cid));
    add_src(cid, 1, va);
    add_src(cid, 2, vb);
  }

  const service = [
    [620, 150, 4],
    [700, 300, 2.5],
    [820, 600, 1.5],
    [940, 900, 1],
    [1100, 1500, 0.5],
    [1260, 2200, 0.1],
  ][Math.min(abl(cid, 16), 5)];
  set_src(cid, 4, service[0]);
  set_src(cid, 5, service[1]);
  times_src(cid, 8, service[2]);

  const skill = Math.min(abl(cid, 12), 5);
  set_src(cid, 4, [100, 160, 220, 280, 340, 400][skill]);
  const skill_body = [0.3, 0.7, 1, 1.2, 1.4, 1.6][skill];
  times_src(cid, 0, skill_body);
  times_src(cid, 17, skill_body);
  times_src(cid, 1, skill_body);
  times_src(cid, 2, skill_body);
  times_src(cid, 4, [0.5, 0.8, 1, 1.2, 1.5, 2][skill]);
  times_src(cid, 5, skill_body);

  const addict = Math.min(abl(cid, 31), 5);
  set_src(cid, 7, [0, 100, 300, 800, 1500, 2500][addict]);
  const addict_m = [1, 1.1, 1.2, 1.3, 1.5, 1.7][addict];
  const addict_va = addict === 5 ? 1.5 : addict_m;
  times_src(cid, 0, addict_m);
  times_src(cid, 17, addict_m);
  times_src(cid, 1, addict_va);
  times_src(cid, 2, addict_va);

  if (tequip(cid, 53) || tequip(cid, 54)) {
    const expo = Math.min(abl(cid, 17), 5);
    add_src(cid, 7, [0, 100, 300, 800, 1500, 2500][expo]);
    const expo_m = [1, 1.1, 1.2, 1.3, 1.5, 1.7][expo];
    times_src(cid, 0, expo_m);
    times_src(cid, 17, expo_m);
    times_src(cid, 1, expo_m);
    times_src(cid, 2, expo_m);
    times_src(cid, 12, [1, 1.2, 1.4, 1.6, 2, 3][expo]);
    if (tal(cid, 89)) {
      add_src(cid, 7, 500);
      times_src(cid, 0, 1.2);
      times_src(cid, 17, 1.2);
      times_src(cid, 1, 1.2);
      times_src(cid, 2, 1.2);
      times_src(cid, 12, 1.5);
    }
  }

  if (!tal(cid, 125) && tal(cid, 310) <= 20) times_src(cid, 12, 2);
}

function after125(e) {
  const cid = era_flag.target;
  const player = era_flag.player;
  const mouth = stain(cid, 0) | stain(player, 2);
  era.set(`stain:${cid}:0`, mouth);
  era.set(`stain:${player}:2`, mouth);
  const finger_b = stain(cid, 1) | stain(cid, 5);
  era.set(`stain:${cid}:1`, finger_b);
  era.set(`stain:${cid}:5`, finger_b);
  const finger_v = stain(cid, 1) | stain(cid, 3);
  era.set(`stain:${cid}:1`, finger_v);
  era.set(`stain:${cid}:3`, finger_v);
  if (tequip(cid, 18) === 1) {
    era.set(`stain:${cid}:1`, 0);
    era.set(`stain:${cid}:2`, 2);
    era.set(`stain:${cid}:3`, 1);
    era.set(`stain:${cid}:4`, 8);
    era.set(`palam:${cid}:3`, Math.floor(palam(cid, 3) / 2));
  }
  if (abl(cid, 16) >= 2 && abl(cid, 12) >= 2) {
    era.set(`stain:${player}:2`, 2);
    if (e >= 1) game.train.口交射精后 = 1;
  }
  if (tal(cid, 122) === 0 && tal(player, 122) === 0) {
    era.print(`${name_of('expname', 40)}+7`);
    era.add(`exp:${cid}:40`, 7);
  } else if (tal(cid, 122) === 1 && tal(player, 122) === 1) {
    era.print(`${name_of('expname', 41)}+7`);
    era.add(`exp:${cid}:41`, 7);
  }
  if (!era_flag.assiplay && exp(cid, 0) >= EXPLV[3]) {
    game.train.主人经验 += 1;
  }
  if ((era.get(`cflag:${cid}:16`) || 0) === -1) {
    era.set(`cflag:${cid}:16`, 201);
    era.set(`cstr:${cid}:4`, chara_callname(player));
    era.set('tflag:13', 1);
  }
  const love = tal(cid, 122) ? 2 : 1;
  if ((era.get(`cflag:${cid}:2`) || 0) >= 1000 && !era_flag.assiplay) {
    era.print(`${name_of('expname', 23)}+${love}`);
    era.add(`exp:${cid}:23`, love);
  }
  if (tal(player, 121)) set_src(cid, 13, Math.floor(src(cid, 13) / 2));
  game.train.快乐经验 = 1;
  game.train.屈服刻印结算 = 3;
}

async function message_b125() {
  const cid = era_flag.target;
  let line = target_name();
  if (tal(cid, 85)) line += '带着发烧似的表情、';
  if (tal(cid, 76)) line += '带着淫媚的表情、';
  if (tal(cid, 52)) line += '用舌头灵活地缠绕着棒身、';
  line += '一边吸啜着阴茎、一边';
  if (tequip(cid, 11) && tequip(cid, 13)) {
    line += '抽动着私处和肛门里的虫子……';
  } else if (tequip(cid, 11)) {
    line += '抽动着私处里的虫子……';
  } else if (tequip(cid, 13)) {
    line += '抽动着肛门里的虫子……';
  } else if (tal(cid, 122)) {
    line += '玩弄着自己的阴茎……';
  } else {
    line += '玩弄着自己的阴唇……';
  }
  era.print(line);
}

// message_a125：无 A 支——射精文本由公共段出（见上）

/** com125：口交时自慰。高级 COM。 */
async function com125() {
  // 【0.5.0 需求 4 补丁 2026-10-25】静默探测不写号位
  if (!exec_gate.is_probing()) era_flag.selectcom = 125; // 升格抵达时回填号位
  era.print('口交时自慰');
  const y = dirty_penalty_125();
  if (!(await order125(y))) return 0;
  await train_message_b();
  era.print(`${name_of('expname', 22)}+1`);
  chara(era_flag.target).dungeon.口交经验 += 1;
  era.print(`${name_of('expname', 10)}+1`);
  chara(era_flag.target).dungeon.自慰经验 += 1;
  source125(y);
  const { b, e } = gauge124();
  ejac124(e);
  await com_ejac_player_milk(b);
  after125(e);
  return 1;
}

function source126(y) {
  const cid = era_flag.target;
  if (tal(cid, 47)) {
    add_lose(cid, 0, 10);
    add_lose(cid, 1, 90);
  } else {
    add_lose(cid, 0, 20);
    add_lose(cid, 1, 150);
  }
  set_src(cid, 13, 1500);
  set_src(cid, 14, 500);
  set_src(cid, 8, y * 40 + 100);
  const service = [
    [500, 150, 4],
    [600, 300, 2.5],
    [700, 600, 1.5],
    [800, 900, 1],
    [900, 1500, 0.5],
    [1000, 2200, 0.1],
  ][Math.min(abl(cid, 16), 5)];
  set_src(cid, 4, service[0]);
  set_src(cid, 5, service[1]);
  times_src(cid, 8, service[2]);
  const skill = Math.min(abl(cid, 12), 5);
  times_src(cid, 4, [0.8, 1, 1.2, 1.5, 1.8, 2.4][skill]);
  times_src(cid, 5, [0.5, 0.8, 1, 1.2, 1.5, 2][skill]);
}

function gauge126() {
  const cid = era_flag.target;
  const player = era_flag.player;
  let b = [1200, 1700, 2300, 3000, 3600, 4200][Math.min(abl(cid, 12), 5)];
  b = times(b, [0.8, 0.9, 1, 1.1, 1.2, 1.3][Math.min(abl(cid, 10), 5)]);
  b = times(b, [0.5, 0.8, 1.2, 1.5, 1.8, 2.4][Math.min(abl(cid, 13), 5)]);
  b = times(b, [1, 1.2, 1.3, 1.5, 1.7, 2][Math.min(abl(cid, 32), 5)]);
  if (tal(cid, 52)) b = times(b, 2);
  b = times(b, [1, 1.5, 2, 2.5, 3.5, 5][Math.min(abl(player, 0), 5)]);
  const e = settle_ejaculation_gauge(
    player,
    tal(player, 119) || tal(player, 122) || tal(player, 121) ? b : 0,
  );
  return { b, e };
}

function after126(e) {
  const cid = era_flag.target;
  const player = era_flag.player;
  const finger = stain(cid, 1) | stain(player, 2);
  era.set(`stain:${cid}:1`, finger);
  era.set(`stain:${player}:2`, finger);
  const mouth = stain(cid, 0) | stain(player, 2);
  era.set(`stain:${cid}:0`, mouth);
  era.set(`stain:${player}:2`, mouth);
  if (abl(cid, 16) >= 2 && abl(cid, 12) >= 2) {
    era.set(`stain:${player}:2`, 2);
    if (e >= 1) game.train.口交射精后 = 1;
  }
  if (tal(cid, 122) === 0 && tal(player, 122) === 0) {
    era.print(`${name_of('expname', 40)}+7`);
    era.add(`exp:${cid}:40`, 7);
  } else if (tal(cid, 122) === 1 && tal(player, 122) === 1) {
    era.print(`${name_of('expname', 41)}+7`);
    era.add(`exp:${cid}:41`, 7);
  }
  if (!era_flag.assiplay && exp(cid, 0) >= EXPLV[3]) {
    game.train.主人经验 += 1;
  }
  if ((era.get(`cflag:${cid}:16`) || 0) === -1) {
    era.set(`cflag:${cid}:16`, 201);
    era.set(`cstr:${cid}:4`, chara_callname(player));
    era.set('tflag:13', 1);
  }
  const love = tal(cid, 122) ? 2 : 1;
  if ((era.get(`cflag:${cid}:2`) || 0) >= 1000 && !era_flag.assiplay) {
    era.print(`${name_of('expname', 23)}+${love}`);
    era.add(`exp:${cid}:23`, love);
  }
  if (tal(player, 121)) set_src(cid, 13, Math.floor(src(cid, 13) / 2));
  game.train.快乐经验 = 1;
  game.train.屈服刻印结算 = 2;
}

async function message_b126() {
  const cid = era_flag.target;
  let line = target_name();
  if (tal(cid, 85)) line += '带着对你拳拳在念的表情、';
  if (tal(cid, 52)) line += '用舌头灵活地缠绕着棒身、';
  line += tal(era_flag.player, 122)
    ? '吸啜着阴茎、一只手按摩着阴囊、另一只手按摩着阴茎的根部。'
    : '吸啜着阴茎、按摩着阴茎的根部。';
  era.print(line);
}

// message_a126：无 A 支——射精文本由公共段出（见上）

/** com126：手搓口交。高级 COM。 */
async function com126() {
  // 【0.5.0 需求 4 补丁 2026-10-25】静默探测不写号位
  if (!exec_gate.is_probing()) era_flag.selectcom = 126; // 升格抵达时回填号位
  era.print('手搓口交');
  const y = dirty_penalty_125();
  if (!(await order124(y))) return 0;
  await train_message_b();
  era.print(`${name_of('expname', 22)}+1`);
  chara(era_flag.target).dungeon.口交经验 += 1;
  source126(y);
  const { b, e } = gauge126();
  ejac124(e);
  await com_ejac_player_milk(b);
  after126(e);
  return 1;
}

async function message_b127() {
  const cid = era_flag.target;
  let line = `${target_name()}将${player_name()}的龟头、用舌头`;
  line += tal(cid, 52) ? '来回打转着、' : '舔舐着、';
  line += '脸颊凹陷、发出淫秽的声音、';
  if (abl(cid, 12) >= 4 && abl(cid, 13) >= 3) line += '让人腰都酥软了、';
  line += '强烈地吮吸着……';
  era.print(line);
}

// message_a127：无 A 支——射精文本由公共段出（见上）

/** com127：真空口交。高级 COM。 */
async function com127() {
  // 【0.5.0 需求 4 补丁 2026-10-25】静默探测不写号位
  if (!exec_gate.is_probing()) era_flag.selectcom = 127; // 升格抵达时回填号位
  era.print('真空口交');
  const y = dirty_penalty_124();
  if (!(await order124(y))) return 0;
  await train_message_b();
  era.print(`${name_of('expname', 22)}+1`);
  chara(era_flag.target).dungeon.口交经验 += 1;
  source124(y);
  const { b, e } = gauge124();
  ejac124(e);
  await com_ejac_player_milk(b);
  after124(e);
  return 1;
}

function source128() {
  const cid = era_flag.target;
  add_lose(cid, 0, 60);
  add_lose(cid, 1, 120);
  set_src(cid, 12, 400);
  const service = [
    [50, 10],
    [150, 50],
    [200, 100],
    [250, 180],
    [300, 300],
    [350, 500],
  ][Math.min(abl(cid, 16), 5)];
  set_src(cid, 4, service[0]);
  set_src(cid, 5, service[1]);
  const skill = [0.5, 0.8, 1, 1.5, 2.5, 4][Math.min(abl(cid, 12), 5)];
  times_src(cid, 4, skill);
  times_src(cid, 5, skill);
  const v_feel = [
    [40, 150],
    [150, 250],
    [400, 350],
    [1000, 500],
    [1700, 700],
    [2200, 1000],
  ][Math.min(abl(cid, 2), 5)];
  set_src(cid, 1, v_feel[0]);
  set_src(cid, 3, v_feel[1]);
  const e0 = exp(cid, 0);
  if (e0 < EXPLV[1]) {
    times_src(cid, 1, 0.2);
    set_src(cid, 6, 5500);
  } else if (e0 < EXPLV[2]) {
    times_src(cid, 1, 0.6);
    set_src(cid, 6, 300);
  } else if (e0 < EXPLV[3]) {
    times_src(cid, 1, 1);
    set_src(cid, 6, 50);
  } else if (e0 < EXPLV[4]) {
    times_src(cid, 1, 1.2);
    set_src(cid, 6, 10);
  } else if (e0 < EXPLV[5]) {
    times_src(cid, 1, 1.3);
    set_src(cid, 6, 0);
  } else {
    times_src(cid, 1, 1.8);
    set_src(cid, 6, 0);
  }
  const lube = palam(cid, 3);
  if (lube < PALAMLV[1]) {
    times_src(cid, 1, 0.1);
    add_src(cid, 6, 1000);
    times_src(cid, 6, 3);
  } else if (lube < PALAMLV[2]) {
    times_src(cid, 1, 0.4);
    add_src(cid, 6, 300);
    times_src(cid, 6, 1);
  } else if (lube < PALAMLV[3]) {
    times_src(cid, 1, 1);
    times_src(cid, 6, 0.5);
  } else if (lube < PALAMLV[4]) {
    times_src(cid, 1, 1.4);
    times_src(cid, 6, 0.2);
  } else {
    times_src(cid, 1, 1.8);
    times_src(cid, 6, 0.1);
  }
  if (era_flag.assiplay && tal(era_flag.assi, 121)) times_src(cid, 1, 2.5);
  if (tal(cid, 99)) times_src(cid, 6, 0.8);
  if (tal(cid, 100)) times_src(cid, 6, 2);
  if (tal(cid, 135)) times_src(cid, 6, 4);
  if (tal(cid, 30)) {
    times_src(cid, 3, 0.6);
    set_src(cid, 15, e0 === 0 ? 10000 : 1000);
  } else if (tal(cid, 31)) {
    if (e0 === 0) {
      times_src(cid, 3, 0.6);
      set_src(cid, 15, 300);
    }
  } else if (e0 === 0) {
    set_src(cid, 15, 3000);
  }
  const lust = palam(cid, 5);
  if (lust < PALAMLV[1]) {
    times_src(cid, 1, 0.6);
    times_src(cid, 3, 0.3);
  } else if (lust < PALAMLV[2]) {
    times_src(cid, 1, 0.8);
    times_src(cid, 3, 0.6);
  } else if (lust < PALAMLV[3]) {
    times_src(cid, 1, 1);
    times_src(cid, 3, 1);
  } else if (lust < PALAMLV[4]) {
    times_src(cid, 1, 1.2);
    times_src(cid, 3, 1.5);
  } else {
    times_src(cid, 1, 1.5);
    times_src(cid, 3, 1.8);
  }
  const obey = [
    [0.5, 0.6, 2],
    [0.8, 0.8, 1.5],
    [1, 1, 1],
    [1.3, 1.2, 0.8],
    [1.6, 1.4, 0.6],
    [2, 1.6, 0.3],
  ][Math.min(abl(cid, 10), 5)];
  times_src(cid, 1, obey[0]);
  times_src(cid, 3, obey[1]);
  times_src(cid, 15, obey[2]);
  if (tal(cid, 85)) times_src(cid, 1, 1.5);
  times_src(cid, 3, 2); // 恒乘，不在任何条件分支内
}

function after128() {
  const cid = era_flag.target;
  const player = era_flag.player;
  const mouth = stain(cid, 0) | stain(player, 0);
  era.set(`stain:${cid}:0`, mouth);
  era.set(`stain:${player}:0`, mouth);
  // 正常位・接吻同步初吻判定与主人接吻计数（与 com6 对齐）
  const cur_kiss_code = era.get(`cflag:${cid}:16`) || 0;
  const cur_kiss_partner = era.get(`cstr:${cid}:4`) || "";
  const never_lip_kissed =
    (era.get(`cflag:${cid}:307`) || 0) === 0 &&
    ((cur_kiss_code === 0 && !cur_kiss_partner && cid >= 17) ||
      ([101, 201, 301, 401].includes(cur_kiss_code) &&
        (!cur_kiss_partner || cur_kiss_partner === player_name())));
  if (cur_kiss_code === -1 || never_lip_kissed) {
    era.set("tflag:13", 1); // 初吻
    era.set(`cflag:${cid}:16`, 1);
    era.set(`cstr:${cid}:4`, player_name());
  }
  if ((era.get(`cflag:${player}:16`) || 0) === -1) {
    era.set(`cflag:${player}:16`, 1);
    era.set(`cstr:${player}:4`, target_name());
  }
  if (era_flag.assiplay === 0) {
    era.add("tflag:30", 1); // 主人接吻计数
  }
  era.add(`exp:${cid}:96`, 1);
  era.add(`exp:${player}:96`, 1);
  era.print('接吻经验+1');
}

async function message_b128() {
  era.print(
    `${target_name()}被贯穿的身体迎接着压下来的分量、嘴唇与${player_name()}重重地吻着，舌头缠绕在一起……`,
  );
  const _cid = era_flag.target;
  if (!tq(_cid, 88) && !tq(_cid, 89) && !tq(_cid, 55)) {
    emit_stature_flavor('adv_press', era_flag.player, _cid, {
      p_name: player_name(),
      t_name: target_name(),
      fallen: !!(tal(_cid, 85) || tal(_cid, 76)),
    });
  }
}

// message_a128：无 A 支——射精文本由公共段出（见上）

/** com128：正常位・接吻。高级 COM。 */
async function com128() {
  era_flag.selectcom = 128; // 升格抵达时回填号位
  if ((await confirm_lost_virgin()) === 0) return 0;
  if (!(await confirm_condom())) return 0;
  era.print('正常位/接吻');
  await train_message_b();
  const cid = era_flag.target;
  game.train.伴V经验指令 = 1;
  if (tal(cid, 85) && !era_flag.assiplay && tal(cid, 0)) {
    game.train.主人导致处女丧失 = 1;
  }
  await com_ejac_player_sex();
  source128();
  after128();
  await com_after_vagina_sex();
  await require('#/system/train/continuous-kiss').try_activate_on_kiss(cid, era_flag.player);
  return 1;
}

function source129() {
  const cid = era_flag.target;
  add_lose(cid, 0, 60);
  add_lose(cid, 1, 120);
  set_src(cid, 12, 400);
  const v_feel = [
    [40, 150],
    [150, 250],
    [400, 350],
    [1000, 500],
    [1700, 700],
    [2200, 1000],
  ][Math.min(abl(cid, 2), 5)];
  set_src(cid, 1, v_feel[0]);
  set_src(cid, 3, v_feel[1]);
  const e0 = exp(cid, 0);
  if (e0 < EXPLV[1]) {
    times_src(cid, 1, 0.2);
    set_src(cid, 6, 5500);
  } else if (e0 < EXPLV[2]) {
    times_src(cid, 1, 0.6);
    set_src(cid, 6, 300);
  } else if (e0 < EXPLV[3]) {
    times_src(cid, 1, 1);
    set_src(cid, 6, 50);
  } else if (e0 < EXPLV[4]) {
    times_src(cid, 1, 1.2);
    set_src(cid, 6, 10);
  } else if (e0 < EXPLV[5]) {
    times_src(cid, 1, 1.3);
    set_src(cid, 6, 0);
  } else {
    times_src(cid, 1, 1.8);
    set_src(cid, 6, 0);
  }
  const breast = [
    [50, 50],
    [200, 100],
    [500, 200],
    [800, 300],
    [1300, 500],
    [1800, 700],
  ][Math.min(abl(cid, 1), 5)];
  set_src(cid, 17, breast[0]);
  add_src(cid, 3, breast[1]);
  const lube = palam(cid, 3);
  if (lube < PALAMLV[1]) {
    times_src(cid, 1, 0.1);
    add_src(cid, 6, 1000);
    times_src(cid, 6, 3);
  } else if (lube < PALAMLV[2]) {
    times_src(cid, 1, 0.4);
    add_src(cid, 6, 300);
    times_src(cid, 6, 1);
  } else if (lube < PALAMLV[3]) {
    times_src(cid, 1, 1);
    times_src(cid, 6, 0.5);
  } else if (lube < PALAMLV[4]) {
    times_src(cid, 1, 1.4);
    times_src(cid, 6, 0.2);
  } else {
    times_src(cid, 1, 1.8);
    times_src(cid, 6, 0.1);
  }
  if (era_flag.assiplay && tal(era_flag.assi, 121)) times_src(cid, 1, 2.5);
  if (tal(cid, 99)) times_src(cid, 6, 0.8);
  if (tal(cid, 100)) times_src(cid, 6, 2);
  if (tal(cid, 135)) times_src(cid, 6, 4);
  if (tal(cid, 30)) {
    times_src(cid, 3, 0.6);
    set_src(cid, 15, e0 === 0 ? 10000 : 1000);
  } else if (tal(cid, 31)) {
    if (e0 === 0) {
      times_src(cid, 3, 0.6);
      set_src(cid, 15, 300);
    }
  } else if (e0 === 0) {
    set_src(cid, 15, 3000);
  }
  const lust = palam(cid, 5);
  if (lust < PALAMLV[1]) {
    times_src(cid, 1, 0.6);
    times_src(cid, 3, 0.3);
  } else if (lust < PALAMLV[2]) {
    times_src(cid, 1, 0.8);
    times_src(cid, 3, 0.6);
  } else if (lust < PALAMLV[3]) {
    times_src(cid, 1, 1);
    times_src(cid, 3, 1);
  } else if (lust < PALAMLV[4]) {
    times_src(cid, 1, 1.2);
    times_src(cid, 3, 1.5);
  } else {
    times_src(cid, 1, 1.5);
    times_src(cid, 3, 1.8);
  }
  const obey = [
    [0.5, 0.6, 2],
    [0.8, 0.8, 1.5],
    [1, 1, 1],
    [1.3, 1.2, 0.8],
    [1.6, 1.4, 0.6],
    [2, 1.6, 0.3],
  ][Math.min(abl(cid, 10), 5)];
  times_src(cid, 1, obey[0]);
  times_src(cid, 3, obey[1]);
  times_src(cid, 15, obey[2]);
}

async function message_b129() {
  const cid = era_flag.target;
  let line = `${target_name()}被贯穿的身体上、`;
  if (tal(cid, 110) || tal(cid, 114)) {
    line += `那对摇晃不已的豪乳被${player_name()}又揉又抓`;
  } else if (tal(cid, 109)) {
    line += `小小的胸部被${player_name()}按摩`;
  } else {
    line += `晃动的胸部被${player_name()}揉搓`;
  }
  line += '着……';
  era.print(line);
  const _cid = era_flag.target;
  if (!tq(_cid, 88) && !tq(_cid, 89) && !tq(_cid, 55)) {
    emit_stature_flavor('adv_press', era_flag.player, _cid, {
      p_name: player_name(),
      t_name: target_name(),
      fallen: !!(tal(_cid, 85) || tal(_cid, 76)),
    });
  }
}

// message_a129：无 A 支——射精文本由公共段出（见上）

/** com129：正常位・胸爱抚。高级 COM。 */
async function com129() {
  era_flag.selectcom = 129; // 升格抵达时回填号位
  if ((await confirm_lost_virgin()) === 0) return 0;
  if (!(await confirm_condom())) return 0;
  era.print('正常位/揉胸');
  await train_message_b();
  const cid = era_flag.target;
  game.train.伴V经验指令 = 1;
  if (tal(cid, 85) && !era_flag.assiplay && tal(cid, 0)) {
    game.train.主人导致处女丧失 = 1;
  }
  await com_ejac_player_sex();
  source129();
  await com_after_vagina_sex();
  return 1;
}

function source130() {
  const cid = era_flag.target;
  add_lose(cid, 0, 70);
  add_lose(cid, 1, 130);
  set_src(cid, 12, 400);
  const service = [
    [50, 10],
    [150, 50],
    [200, 100],
    [250, 180],
    [300, 300],
    [350, 500],
  ][Math.min(abl(cid, 16), 5)];
  set_src(cid, 4, service[0]);
  set_src(cid, 5, service[1]);
  const skill = [0.5, 0.8, 1, 1.5, 2.5, 4][Math.min(abl(cid, 12), 5)];
  times_src(cid, 4, skill);
  times_src(cid, 5, skill);
  set_src(cid, 0, [20, 100, 500, 1200, 2000, 2800][Math.min(abl(cid, 0), 5)]);
  const v_feel = [
    [10, 250],
    [50, 500],
    [450, 550],
    [1000, 800],
    [2800, 1200],
    [4000, 1800],
  ][Math.min(abl(cid, 2), 5)];
  set_src(cid, 1, v_feel[0]);
  set_src(cid, 3, v_feel[1]);
  const e0 = exp(cid, 0);
  if (e0 < EXPLV[1]) {
    times_src(cid, 1, 0.2);
    set_src(cid, 6, 5500);
  } else if (e0 < EXPLV[2]) {
    times_src(cid, 1, 0.6);
    set_src(cid, 6, 300);
  } else if (e0 < EXPLV[3]) {
    times_src(cid, 1, 1);
    set_src(cid, 6, 50);
  } else if (e0 < EXPLV[4]) {
    times_src(cid, 1, 1.2);
    set_src(cid, 6, 10);
  } else if (e0 < EXPLV[5]) {
    times_src(cid, 1, 1.3);
    set_src(cid, 6, 0);
  } else {
    times_src(cid, 1, 1.8);
    set_src(cid, 6, 0);
  }
  const lube = palam(cid, 3);
  if (lube < PALAMLV[1]) {
    times_src(cid, 1, 0.1);
    add_src(cid, 6, 1000);
    times_src(cid, 6, 3);
  } else if (lube < PALAMLV[2]) {
    times_src(cid, 1, 0.4);
    add_src(cid, 6, 300);
    times_src(cid, 6, 1);
  } else if (lube < PALAMLV[3]) {
    times_src(cid, 1, 1);
    times_src(cid, 6, 0.5);
  } else if (lube < PALAMLV[4]) {
    times_src(cid, 1, 1.4);
    times_src(cid, 6, 0.2);
  } else {
    times_src(cid, 1, 1.8);
    times_src(cid, 6, 0.1);
  }
  if (era_flag.assiplay && tal(era_flag.assi, 121)) times_src(cid, 1, 2.5);
  if (tal(cid, 99)) times_src(cid, 6, 0.8);
  if (tal(cid, 100)) times_src(cid, 6, 2);
  if (tal(cid, 135)) times_src(cid, 6, 4);
  if (tal(cid, 30)) {
    times_src(cid, 3, 0.6);
    set_src(cid, 15, e0 === 0 ? 10000 : 1000);
  } else if (tal(cid, 31)) {
    if (e0 === 0) {
      times_src(cid, 3, 0.6);
      set_src(cid, 15, 300);
    }
  } else if (e0 === 0) {
    set_src(cid, 15, 3000);
  }
  const breast = [
    [20, 50],
    [100, 100],
    [500, 160],
    [1200, 200],
    [2000, 230],
    [2800, 250],
  ][Math.min(abl(cid, 1), 5)];
  set_src(cid, 17, breast[0]);
  set_src(cid, 3, breast[1]); // 覆写情爱，不是加算
  const lust = palam(cid, 5);
  if (lust < PALAMLV[1]) {
    times_src(cid, 1, 0.6);
    times_src(cid, 3, 0.3);
  } else if (lust < PALAMLV[2]) {
    times_src(cid, 1, 0.8);
    times_src(cid, 3, 0.6);
  } else if (lust < PALAMLV[3]) {
    times_src(cid, 1, 1);
    times_src(cid, 3, 1);
  } else if (lust < PALAMLV[4]) {
    times_src(cid, 1, 1.2);
    times_src(cid, 3, 1.5);
  } else {
    times_src(cid, 1, 1.5);
    times_src(cid, 3, 1.8);
  }
  const obey = [
    [0.5, 0.6, 2],
    [0.8, 0.8, 1.5],
    [1, 1, 1],
    [1.3, 1.2, 0.8],
    [1.6, 1.4, 0.6],
    [2, 1.6, 0.3],
  ][Math.min(abl(cid, 10), 5)];
  times_src(cid, 1, obey[0]);
  times_src(cid, 3, obey[1]);
  times_src(cid, 15, obey[2]);
  if (tal(cid, 85)) {
    times_src(cid, 0, 1.5);
    times_src(cid, 1, 1.5);
    times_src(cid, 3, 2);
    times_src(cid, 17, 1.5);
  }
}

function after130() {
  const cid = era_flag.target;
  const player = era_flag.player;
  const mouth = stain(cid, 0) | stain(player, 0);
  era.set(`stain:${cid}:0`, mouth);
  era.set(`stain:${player}:0`, mouth);
  const breast_stain = stain(cid, 5) | stain(player, 1);
  era.set(`stain:${cid}:5`, breast_stain);
  era.set(`stain:${player}:1`, breast_stain);
}

async function message_b130() {
  const cid = era_flag.target;
  era.print(
    `${target_name()}用被贯穿的身体迎接着压下来的分量、嘴唇与${player_name()}重重地吻着，舌头缠绕在一起……`,
  );
  if (tal(cid, 110) || tal(cid, 114)) {
    era.print(
      `正在翻腾起波涛乳浪的双峰被与${player_name()}抓住、充满弹性的乳肉、被揉的时候好像要跳起来一样。`,
    );
  } else if (tal(cid, 109)) {
    era.print(`小小的胸部被${player_name()}按摩着。`);
  } else {
    era.print(`晃动的胸部被${player_name()}揉搓着。`);
  }
  if (tal(cid, 85)) era.print('接着两人双手十指紧扣、');
  era.print('在肉体与灵魂交汇中挺动着腰、不停地捅着子宫……');
  if ((passout_state.get() || 0) !== 0) return;
  const e0 = exp(cid, 0);
  if (e0 <= 30 || (e0 >= 31 && e0 <= 50)) {
    era.print(`${target_name()}觉得异物感太强了，很痛苦的样子……`);
  } else if (e0 <= 50 && tal(cid, 121)) {
    era.print(`${target_name()}在阴毛和肚脐之间摩擦着阴茎、漏出了呻吟声……`);
  } else if (e0 <= 50) {
    era.print(`${target_name()}用阴毛摩擦着阴蒂、漏出了呻吟声……`);
  } else if (e0 <= 80) {
    era.print(`${target_name()}发出了长长的甘甜吐息，因强烈的插入感咬紧牙关……`);
  } else if (e0 <= 120) {
    era.print(
      '子宫做好了接种的准备、扭动着纤细的腰、引导阴茎去到最深处那窟窿里……',
    );
    era.print(`${target_name()}子宫被重重地叩击着，嘴巴大张、身体剧烈地颤抖……`);
  } else {
    era.print(`突入到${target_name()}的子宫、狠狠地摇晃着她的身体、`);
    let line = target_name();
    if (tal(cid, 85)) line += '眼里泛起幸福的泪水、';
    if (palam(cid, 5) > PALAMLV[4]) line += '口水流出来了、';
    if (palam(cid, 3) > PALAMLV[4]) line += '私处湿得一塌糊涂、';
    line += '样子发了疯似的、沉醉在牝奴能得到的最高快乐之中……';
    era.print(line);
  }
  const _cid = era_flag.target;
  if (!tq(_cid, 88) && !tq(_cid, 89) && !tq(_cid, 55)) {
    emit_stature_flavor('adv_press', era_flag.player, _cid, {
      p_name: player_name(),
      t_name: target_name(),
      fallen: !!(tal(_cid, 85) || tal(_cid, 76)),
    });
  }
}

// message_a130：无 A 支——射精文本由公共段出（见上）

/** com130：正常位ＳＰ。高级 COM。 */
async function com130() {
  era_flag.selectcom = 130; // 升格抵达时回填号位
  if ((await confirm_lost_virgin()) === 0) return 0;
  if (!(await confirm_condom())) return 0;
  era.print('正常位SP');
  await train_message_b();
  const cid = era_flag.target;
  game.train.伴V经验指令 = 1;
  if (tal(cid, 85) && !era_flag.assiplay && tal(cid, 0)) {
    game.train.主人导致处女丧失 = 1;
  }
  await com_ejac_player_sex();
  source130();
  after130();
  await com_after_vagina_sex();
  return 1;
}

function source131() {
  const cid = era_flag.target;
  add_lose(cid, 0, 60);
  add_lose(cid, 1, 120);
  set_src(cid, 12, 800);
  const v_feel = [
    [40, 50],
    [150, 150],
    [400, 250],
    [1000, 350],
    [1700, 600],
    [2200, 850],
  ][Math.min(abl(cid, 2), 5)];
  set_src(cid, 1, v_feel[0]);
  set_src(cid, 3, v_feel[1]);
  const e0 = exp(cid, 0);
  if (e0 < EXPLV[1]) {
    times_src(cid, 1, 0.2);
    set_src(cid, 6, 5000);
    if (era_flag.assiplay && tal(era_flag.player, 122) === 0) {
      era.print(`${name_of('expname', 50)}+1`);
      chara(cid).dungeon.异常经验 += 1;
    }
  } else if (e0 < EXPLV[2]) {
    times_src(cid, 1, 0.6);
    set_src(cid, 6, 220);
  } else if (e0 < EXPLV[3]) {
    times_src(cid, 1, 1);
    set_src(cid, 6, 30);
  } else if (e0 < EXPLV[4]) {
    times_src(cid, 1, 1.2);
    set_src(cid, 6, 5);
  } else if (e0 < EXPLV[5]) {
    times_src(cid, 1, 1.3);
    set_src(cid, 6, 0);
  } else {
    times_src(cid, 1, 1.8);
    set_src(cid, 6, 0);
  }
  const breast = [
    [20, 50],
    [100, 100],
    [500, 160],
    [1200, 200],
    [2000, 230],
    [2800, 250],
  ][Math.min(abl(cid, 1), 5)];
  set_src(cid, 17, breast[0]);
  add_src(cid, 3, breast[1]);
  const lube = palam(cid, 3);
  if (lube < PALAMLV[1]) {
    times_src(cid, 1, 0.1);
    add_src(cid, 6, 900);
    times_src(cid, 6, 3);
  } else if (lube < PALAMLV[2]) {
    times_src(cid, 1, 0.4);
    add_src(cid, 6, 250);
    times_src(cid, 6, 1);
  } else if (lube < PALAMLV[3]) {
    times_src(cid, 1, 1);
    times_src(cid, 6, 0.5);
  } else if (lube < PALAMLV[4]) {
    times_src(cid, 1, 1.4);
    times_src(cid, 6, 0.2);
  } else {
    times_src(cid, 1, 1.8);
    times_src(cid, 6, 0.1);
  }
  if (era_flag.assiplay && tal(era_flag.assi, 121)) times_src(cid, 1, 2.5);
  if (tal(cid, 99)) times_src(cid, 6, 1.8);
  if (tal(cid, 100)) times_src(cid, 6, 2);
  if (tal(cid, 30)) {
    times_src(cid, 3, 0.6);
    set_src(cid, 15, e0 === 0 ? 10000 : 1000);
  } else if (tal(cid, 31)) {
    if (e0 === 0) {
      times_src(cid, 3, 0.6);
      set_src(cid, 15, 300);
    }
  } else if (e0 === 0) {
    set_src(cid, 15, 3000);
  }
  const lust = palam(cid, 5);
  if (lust < PALAMLV[1]) {
    times_src(cid, 1, 0.6);
    times_src(cid, 3, 0.3);
  } else if (lust < PALAMLV[2]) {
    times_src(cid, 1, 0.8);
    times_src(cid, 3, 0.6);
  } else if (lust < PALAMLV[3]) {
    times_src(cid, 1, 1);
    times_src(cid, 3, 1);
  } else if (lust < PALAMLV[4]) {
    times_src(cid, 1, 1.2);
    times_src(cid, 3, 1.5);
  } else {
    times_src(cid, 1, 1.5);
    times_src(cid, 3, 1.8);
  }
  const obey = [
    [0.5, 0.6, 2],
    [0.8, 0.8, 1.5],
    [1, 1, 1],
    [1.3, 1.2, 0.8],
    [1.6, 1.4, 0.6],
    [2, 1.6, 0.3],
  ][Math.min(abl(cid, 10), 5)];
  times_src(cid, 1, obey[0]);
  times_src(cid, 3, obey[1]);
  times_src(cid, 15, obey[2]);
}

async function message_b131() {
  const cid = era_flag.target;
  let line = target_name();
  if (tal(cid, 110) || tal(cid, 114)) {
    line += '一对摇晃不已的豪乳、被从后又揉又抓着、';
  } else if (tal(cid, 109)) {
    line += '小小的胸部被从后按摩、';
  } else {
    line += '正在摇晃的胸部被从后抓住、不停揉搓着、';
  }
  line += '腰都僵硬了……';
  era.print(line);
  const _cid = era_flag.target;
  if (!tq(_cid, 88) && !tq(_cid, 89) && !tq(_cid, 55)) {
    emit_stature_flavor('adv_rear', era_flag.player, _cid, {
      p_name: player_name(),
      t_name: target_name(),
      fallen: !!(tal(_cid, 85) || tal(_cid, 76)),
    });
  }
}

// message_a131：无 A 支——射精文本由公共段出（见上）

/** com131：背后位・胸爱抚。高级 COM。 */
async function com131() {
  era_flag.selectcom = 131; // 升格抵达时回填号位
  if ((await confirm_lost_virgin()) === 0) return 0;
  if (!(await confirm_condom())) return 0;
  era.print('后背位/揉胸');
  await train_message_b();
  const cid = era_flag.target;
  game.train.伴V经验指令 = 1;
  if (
    tal(cid, 85) &&
    !era_flag.assiplay &&
    tal(cid, 0) &&
    !tequip(cid, 89)
  ) {
    game.train.主人导致处女丧失 = 1;
  }
  await com_ejac_player_sex();
  source131();
  await com_after_vagina_sex();
  return 1;
}

function source132() {
  const cid = era_flag.target;
  add_lose(cid, 0, 100);
  add_lose(cid, 1, 120);
  set_src(cid, 10, 800);
  set_src(cid, 12, 800);
  set_src(cid, 13, 800);
  set_src(cid, 14, 500);
  const v_feel = [
    [40, 50],
    [150, 150],
    [400, 250],
    [1000, 350],
    [1700, 600],
    [2200, 850],
  ][Math.min(abl(cid, 2), 5)];
  set_src(cid, 1, v_feel[0]);
  set_src(cid, 3, v_feel[1]);
  const e0 = exp(cid, 0);
  if (e0 < EXPLV[1]) {
    times_src(cid, 1, 0.2);
    set_src(cid, 6, 5000);
    if (era_flag.assiplay && tal(era_flag.player, 122) === 0) {
      era.print(`${name_of('expname', 50)}+1`);
      chara(cid).dungeon.异常经验 += 1;
    }
  } else if (e0 < EXPLV[2]) {
    times_src(cid, 1, 0.6);
    set_src(cid, 6, 220);
  } else if (e0 < EXPLV[3]) {
    times_src(cid, 1, 1);
    set_src(cid, 6, 30);
  } else if (e0 < EXPLV[4]) {
    times_src(cid, 1, 1.2);
    set_src(cid, 6, 5);
  } else if (e0 < EXPLV[5]) {
    times_src(cid, 1, 1.3);
    set_src(cid, 6, 0);
  } else {
    times_src(cid, 1, 1.8);
    set_src(cid, 6, 0);
  }
  const lube = palam(cid, 3);
  if (lube < PALAMLV[1]) {
    times_src(cid, 1, 0.1);
    add_src(cid, 6, 900);
    times_src(cid, 6, 3);
  } else if (lube < PALAMLV[2]) {
    times_src(cid, 1, 0.4);
    add_src(cid, 6, 250);
    times_src(cid, 6, 1);
  } else if (lube < PALAMLV[3]) {
    times_src(cid, 1, 1);
    times_src(cid, 6, 0.5);
  } else if (lube < PALAMLV[4]) {
    times_src(cid, 1, 1.4);
    times_src(cid, 6, 0.2);
  } else {
    times_src(cid, 1, 1.8);
    times_src(cid, 6, 0.1);
  }
  if (era_flag.assiplay && tal(era_flag.assi, 121)) times_src(cid, 1, 2.5);
  if (tal(cid, 99)) times_src(cid, 6, 1.8);
  if (tal(cid, 100)) times_src(cid, 6, 2);
  if (tal(cid, 30)) {
    times_src(cid, 3, 0.6);
    set_src(cid, 15, e0 === 0 ? 10000 : 1000);
  } else if (tal(cid, 31)) {
    if (e0 === 0) {
      times_src(cid, 3, 0.6);
      set_src(cid, 15, 300);
    }
  } else if (e0 === 0) {
    set_src(cid, 15, 3000);
  }
  const lust = palam(cid, 5);
  if (lust < PALAMLV[1]) {
    times_src(cid, 1, 0.6);
    times_src(cid, 3, 0.3);
  } else if (lust < PALAMLV[2]) {
    times_src(cid, 1, 0.8);
    times_src(cid, 3, 0.6);
  } else if (lust < PALAMLV[3]) {
    times_src(cid, 1, 1);
    times_src(cid, 3, 1);
  } else if (lust < PALAMLV[4]) {
    times_src(cid, 1, 1.2);
    times_src(cid, 3, 1.5);
  } else {
    times_src(cid, 1, 1.5);
    times_src(cid, 3, 1.8);
  }
  const obey = [
    [0.5, 0.6, 2],
    [0.8, 0.8, 1.5],
    [1, 1, 1],
    [1.3, 1.2, 0.8],
    [1.6, 1.4, 0.6],
    [2, 1.6, 0.3],
  ][Math.min(abl(cid, 10), 5)];
  times_src(cid, 1, obey[0]);
  times_src(cid, 3, obey[1]);
  times_src(cid, 15, obey[2]);
  const pain = palam(cid, 9);
  if (pain < PALAMLV[1]) set_src(cid, 6, 300);
  else if (pain < PALAMLV[2]) set_src(cid, 6, 500);
  else if (pain < PALAMLV[3]) set_src(cid, 6, 800);
  else if (pain < PALAMLV[4]) set_src(cid, 6, 1200);
  else set_src(cid, 6, 1800);
  const masochist = [
    [0.6, 0.8, 0.8],
    [0.8, 1, 1],
    [1, 1.2, 1.5],
    [1.1, 1.4, 3],
    [1.2, 2, 5],
    [1.3, 3, 8],
  ][Math.min(abl(cid, 21), 5)];
  times_src(cid, 1, masochist[0]);
  times_src(cid, 10, masochist[1]);
  times_src(cid, 13, masochist[2]);
}

async function message_b132() {
  const cid = era_flag.target;
  era.print(`${target_name()}被从后侵犯着，颤抖着的屁股被打着……`);
  if ((passout_state.get() || 0) !== 0) return;
  const masochist = abl(cid, 21);
  if (masochist < 3) {
    era.print(
      `${target_name()}一边被贯穿着，一边承受着屁股上的痛苦、面容扭曲、脸都歪了……`,
    );
  } else if (masochist < 5) {
    era.print(
      `${target_name()}每被打一下屁股、私处就更湿一分、主动扭动腰肢、抬起屁股、沉醉在被欺凌的快感之中……`,
    );
  } else {
    era.print(
      `屁股被打得通红、${target_name()}已经分不清痛苦和快感的区别、私处兴奋至极、肉壁不自觉地蠕动着，发出混合着悲鸣与快乐的高亢呻吟、快要疯掉了……`,
    );
  }
  const _cid = era_flag.target;
  if (!tq(_cid, 88) && !tq(_cid, 89) && !tq(_cid, 55)) {
    emit_stature_flavor('adv_rear', era_flag.player, _cid, {
      p_name: player_name(),
      t_name: target_name(),
      fallen: !!(tal(_cid, 85) || tal(_cid, 76)),
    });
  }
}

// message_a132：无 A 支——射精文本由公共段出（见上）

/** com132：背后位・打屁股。高级 COM。 */
async function com132() {
  era_flag.selectcom = 132; // 升格抵达时回填号位
  if ((await confirm_lost_virgin()) === 0) return 0;
  if (!(await confirm_condom())) return 0;
  era.print('后背位/打屁股');
  await train_message_b();
  const cid = era_flag.target;
  game.train.伴V经验指令 = 1;
  if (
    tal(cid, 85) &&
    !era_flag.assiplay &&
    tal(cid, 0) &&
    !tequip(cid, 89)
  ) {
    game.train.主人导致处女丧失 = 1;
  }
  await com_ejac_player_sex();
  source132();
  await com_after_vagina_sex();
  return 1;
}

function source133() {
  const cid = era_flag.target;
  add_lose(cid, 0, 60);
  add_lose(cid, 1, 120);
  set_src(cid, 12, 800);
  const service = [
    [50, 10],
    [150, 50],
    [200, 100],
    [250, 180],
    [300, 300],
    [350, 500],
  ][Math.min(abl(cid, 16), 5)];
  set_src(cid, 4, service[0]);
  set_src(cid, 5, service[1]);
  const skill = [0.5, 0.8, 1, 1.5, 2.5, 4][Math.min(abl(cid, 12), 5)];
  times_src(cid, 4, skill);
  times_src(cid, 5, skill);
  const v_feel = [
    [40, 50],
    [150, 150],
    [400, 250],
    [1000, 350],
    [1700, 600],
    [2200, 850],
  ][Math.min(abl(cid, 2), 5)];
  set_src(cid, 1, v_feel[0]);
  set_src(cid, 3, v_feel[1]);
  const e0 = exp(cid, 0);
  if (e0 < EXPLV[1]) {
    times_src(cid, 1, 0.2);
    set_src(cid, 6, 5000);
    if (era_flag.assiplay && tal(era_flag.player, 122) === 0) {
      era.print(`${name_of('expname', 50)}+1`);
      chara(cid).dungeon.异常经验 += 1;
    }
  } else if (e0 < EXPLV[2]) {
    times_src(cid, 1, 0.6);
    set_src(cid, 6, 220);
  } else if (e0 < EXPLV[3]) {
    times_src(cid, 1, 1);
    set_src(cid, 6, 30);
  } else if (e0 < EXPLV[4]) {
    times_src(cid, 1, 1.2);
    set_src(cid, 6, 5);
  } else if (e0 < EXPLV[5]) {
    times_src(cid, 1, 1.3);
    set_src(cid, 6, 0);
  } else {
    times_src(cid, 1, 1.8);
    set_src(cid, 6, 0);
  }
  const breast = [
    [50, 50],
    [200, 100],
    [500, 200],
    [800, 300],
    [1300, 500],
    [1800, 700],
  ][Math.min(abl(cid, 1), 5)];
  set_src(cid, 17, breast[0]);
  add_src(cid, 3, breast[1]);
  const lube = palam(cid, 3);
  if (lube < PALAMLV[1]) {
    times_src(cid, 1, 0.1);
    add_src(cid, 6, 900);
    times_src(cid, 6, 3);
  } else if (lube < PALAMLV[2]) {
    times_src(cid, 1, 0.4);
    add_src(cid, 6, 250);
    times_src(cid, 6, 1);
  } else if (lube < PALAMLV[3]) {
    times_src(cid, 1, 1);
    times_src(cid, 6, 0.5);
  } else if (lube < PALAMLV[4]) {
    times_src(cid, 1, 1.4);
    times_src(cid, 6, 0.2);
  } else {
    times_src(cid, 1, 1.8);
    times_src(cid, 6, 0.1);
  }
  if (era_flag.assiplay && tal(era_flag.assi, 121)) times_src(cid, 1, 2.5);
  if (tal(cid, 99)) times_src(cid, 6, 1.8);
  if (tal(cid, 100)) times_src(cid, 6, 2);
  if (tal(cid, 30)) {
    times_src(cid, 3, 0.6);
    set_src(cid, 15, e0 === 0 ? 10000 : 1000);
  } else if (tal(cid, 31)) {
    if (e0 === 0) {
      times_src(cid, 3, 0.6);
      set_src(cid, 15, 300);
    }
  } else if (e0 === 0) {
    set_src(cid, 15, 3000);
  }
  const lust = palam(cid, 5);
  if (lust < PALAMLV[1]) {
    times_src(cid, 1, 0.6);
    times_src(cid, 3, 0.3);
  } else if (lust < PALAMLV[2]) {
    times_src(cid, 1, 0.8);
    times_src(cid, 3, 0.6);
  } else if (lust < PALAMLV[3]) {
    times_src(cid, 1, 1);
    times_src(cid, 3, 1);
  } else if (lust < PALAMLV[4]) {
    times_src(cid, 1, 1.2);
    times_src(cid, 3, 1.5);
  } else {
    times_src(cid, 1, 1.5);
    times_src(cid, 3, 1.8);
  }
  const obey = [
    [0.5, 0.6, 2],
    [0.8, 0.8, 1.5],
    [1, 1, 1],
    [1.3, 1.2, 0.8],
    [1.6, 1.4, 0.6],
    [2, 1.6, 0.3],
  ][Math.min(abl(cid, 10), 5)];
  times_src(cid, 1, obey[0]);
  times_src(cid, 3, obey[1]);
  times_src(cid, 15, obey[2]);
  if (tal(cid, 85)) times_src(cid, 1, 1.2);
  times_src(cid, 3, 1.5); // 恒乘，不在任何条件分支内
}

function after133() {
  const cid = era_flag.target;
  const player = era_flag.player;
  const mouth = stain(cid, 0) | stain(player, 0);
  era.set(`stain:${cid}:0`, mouth);
  era.set(`stain:${player}:0`, mouth);
  const breast_stain = stain(cid, 5) | stain(player, 1);
  era.set(`stain:${cid}:5`, breast_stain);
  era.set(`stain:${player}:1`, breast_stain);
}

async function message_b133() {
  const cid = era_flag.target;
  let first = `被贯穿的${target_name()}上身上抬、向后仰起、`;
  if (tal(cid, 110) || tal(cid, 114)) {
    first += '波涛汹涌的双峰被从后抓住了，被又揉又捏着、';
  } else if (tal(cid, 109)) {
    first += '小小的胸部被从后按摩、';
  } else {
    first += '晃动的胸部被揉着、';
  }
  era.print(first);
  let second = '下巴被你抓住、扭头向后、';
  second += tal(cid, 85)
    ? '舌头积极地相互交缠、浓情地深吻着、'
    : '舌头交缠、口腔被蹂躏着、';
  second += '把腰顶起来了……';
  era.print(second);
  const _cid = era_flag.target;
  if (!tq(_cid, 88) && !tq(_cid, 89) && !tq(_cid, 55)) {
    emit_stature_flavor('stand_rear', era_flag.player, _cid, {
      p_name: player_name(),
      t_name: target_name(),
      fallen: !!(tal(_cid, 85) || tal(_cid, 76)),
    });
  }
}

// message_a133：无 A 支——射精文本由公共段出（见上）

/** com133：站立背后位。高级 COM。 */
async function com133() {
  era_flag.selectcom = 133; // 升格抵达时回填号位
  if ((await confirm_lost_virgin()) === 0) return 0;
  if (!(await confirm_condom())) return 0;
  era.print('站立后背位');
  await train_message_b();
  const cid = era_flag.target;
  game.train.伴V经验指令 = 1;
  if (
    tal(cid, 85) &&
    !era_flag.assiplay &&
    tal(cid, 0) &&
    !tequip(cid, 89)
  ) {
    game.train.主人导致处女丧失 = 1;
  }
  await com_ejac_player_sex();
  source133();
  after133();
  await com_after_vagina_sex();
  return 1;
}
function source134() {
  const cid = era_flag.target;
  add_lose(cid, 0, 60);
  add_lose(cid, 1, 120);
  set_src(cid, 12, 800);
  const service = [
    [50, 10],
    [150, 50],
    [200, 100],
    [250, 180],
    [300, 300],
    [350, 500],
  ][Math.min(abl(cid, 16), 5)];
  set_src(cid, 4, service[0]);
  set_src(cid, 5, service[1]);
  const skill = [0.5, 0.8, 1, 1.5, 2.5, 4][Math.min(abl(cid, 12), 5)];
  times_src(cid, 4, skill);
  times_src(cid, 5, skill);
  const v_feel = [
    [10, 250],
    [50, 500],
    [450, 550],
    [1000, 800],
    [2800, 1200],
    [4000, 1800],
  ][Math.min(abl(cid, 2), 5)];
  set_src(cid, 1, v_feel[0]);
  set_src(cid, 3, v_feel[1]);
  const e0 = exp(cid, 0);
  if (e0 < EXPLV[1]) {
    times_src(cid, 1, 0.2);
    set_src(cid, 6, 5000);
    if (era_flag.assiplay && tal(era_flag.player, 122) === 0) {
      era.print(`${name_of('expname', 50)}+1`);
      chara(cid).dungeon.异常经验 += 1;
    }
  } else if (e0 < EXPLV[2]) {
    times_src(cid, 1, 0.6);
    set_src(cid, 6, 220);
  } else if (e0 < EXPLV[3]) {
    times_src(cid, 1, 1);
    set_src(cid, 6, 30);
  } else if (e0 < EXPLV[4]) {
    times_src(cid, 1, 1.2);
    set_src(cid, 6, 5);
  } else if (e0 < EXPLV[5]) {
    times_src(cid, 1, 1.3);
    set_src(cid, 6, 0);
  } else {
    times_src(cid, 1, 1.8);
    set_src(cid, 6, 0);
  }
  const breast = [
    [20, 50],
    [100, 100],
    [600, 200],
    [1400, 300],
    [2200, 600],
    [3200, 1000],
  ][Math.min(abl(cid, 1), 5)];
  set_src(cid, 17, breast[0]);
  add_src(cid, 3, breast[1]);
  const lube = palam(cid, 3);
  if (lube < PALAMLV[1]) {
    times_src(cid, 1, 0.1);
    add_src(cid, 6, 900);
    times_src(cid, 6, 3);
  } else if (lube < PALAMLV[2]) {
    times_src(cid, 1, 0.4);
    add_src(cid, 6, 250);
    times_src(cid, 6, 1);
  } else if (lube < PALAMLV[3]) {
    times_src(cid, 1, 1);
    times_src(cid, 6, 0.5);
  } else if (lube < PALAMLV[4]) {
    times_src(cid, 1, 1.4);
    times_src(cid, 6, 0.2);
  } else {
    times_src(cid, 1, 1.8);
    times_src(cid, 6, 0.1);
  }
  if (era_flag.assiplay && tal(era_flag.assi, 121)) times_src(cid, 1, 2.5);
  if (tal(cid, 99)) times_src(cid, 6, 1.8);
  if (tal(cid, 100)) times_src(cid, 6, 2);
  if (tal(cid, 30)) {
    times_src(cid, 3, 0.6);
    set_src(cid, 15, e0 === 0 ? 10000 : 1000);
  } else if (tal(cid, 31)) {
    if (e0 === 0) {
      times_src(cid, 3, 0.6);
      set_src(cid, 15, 300);
    }
  } else if (e0 === 0) {
    set_src(cid, 15, 3000);
  }
  const lust = palam(cid, 5);
  if (lust < PALAMLV[1]) {
    times_src(cid, 1, 0.6);
    times_src(cid, 3, 0.3);
  } else if (lust < PALAMLV[2]) {
    times_src(cid, 1, 0.8);
    times_src(cid, 3, 0.6);
  } else if (lust < PALAMLV[3]) {
    times_src(cid, 1, 1);
    times_src(cid, 3, 1);
  } else if (lust < PALAMLV[4]) {
    times_src(cid, 1, 1.2);
    times_src(cid, 3, 1.5);
  } else {
    times_src(cid, 1, 1.5);
    times_src(cid, 3, 1.8);
  }
  const obey = [
    [0.5, 0.6, 2],
    [0.8, 0.8, 1.5],
    [1, 1, 1],
    [1.3, 1.2, 0.8],
    [1.6, 1.4, 0.6],
    [2, 1.6, 0.3],
  ][Math.min(abl(cid, 10), 5)];
  times_src(cid, 1, obey[0]);
  times_src(cid, 3, obey[1]);
  times_src(cid, 15, obey[2]);
  if (tal(cid, 85)) {
    times_src(cid, 1, 1.5);
    times_src(cid, 3, 2);
    times_src(cid, 17, 1.5);
  }
  if ((era.get('tflag:59') || 0) === 132 || era_flag.prevcom === 132) {
    const masochist = [
      [0.6, 0.8, 0.8],
      [0.8, 1, 1],
      [1, 1.2, 1.5],
      [1.1, 1.4, 3],
      [1.2, 2, 5],
      [1.3, 3, 8],
    ][Math.min(abl(cid, 21), 5)];
    times_src(cid, 1, masochist[0]);
    times_src(cid, 10, masochist[1]);
    times_src(cid, 13, masochist[2]);
  }
}

function after134() {
  after133();
}

async function message_b134() {
  const cid = era_flag.target;
  let first = target_name();
  if (tal(cid, 110) || tal(cid, 114)) {
    first +=
      '那翻腾着波涛的双乳被从后抓住了，充满弹性的乳肉被揉的时候好像要跳起来一样、';
  } else if (tal(cid, 109)) {
    first += '小小的胸部被从后按摩、';
  } else {
    first += '晃动的胸部被揉着、';
  }
  era.print(first);
  let kiss = `下巴被${player_name()}抓住、扭头向后、`;
  kiss += tal(cid, 85)
    ? '舌头积极地相互交缠、浓情地深吻着、'
    : '舌头交缠着，口腔被蹂躏着、';
  era.print(kiss);
  era.print(
    `${target_name()}的手腕被抓住拉到腰的两旁、保持这样的姿态、阴茎不断突进、蹂躏着子宫口……`,
  );
  if ((passout_state.get() || 0) !== 0) return;
  const e0 = exp(cid, 0);
  if (e0 <= 30 || (e0 >= 31 && e0 <= 50)) {
    era.print(`${target_name()}觉得异物感太强了，很痛苦的样子……`);
  } else if (e0 <= 50 && tal(cid, 121)) {
    era.print(`${target_name()}阴茎在空中兴奋地晃荡着，漏出了呻吟声……`);
  } else if (e0 <= 50) {
    era.print(`${target_name()}用阴毛摩擦着阴蒂、漏出了呻吟声……`);
  } else if (e0 <= 80) {
    era.print(`${target_name()}发出了长长的甘甜吐息，因强烈的插入感咬紧牙关……`);
  } else if (e0 <= 120) {
    era.print(
      `${target_name()}做好了接种的准备、扭动着纤细的腰、引导着阴茎前往那最深处的洞穴……`,
    );
    era.print(
      `${target_name()}子宫被重重地叩击着，大张着嘴巴、身体剧烈地颤抖……`,
    );
  } else {
    era.print(`突入到${target_name()}的子宫、狠狠地摇晃着她的身体、`);
    let line = target_name();
    if (tal(cid, 85)) line += '眼里泛起幸福的泪水、';
    if (palam(cid, 5) > PALAMLV[4]) line += '嘴角流出了口水、';
    if (palam(cid, 3) > PALAMLV[4]) line += '私处湿得一塌糊涂、';
    line += '像是发了疯似的、沉醉在牝奴能得到的最高快乐之中……';
    era.print(line);
  }
  const _cid = era_flag.target;
  if (!tq(_cid, 88) && !tq(_cid, 89) && !tq(_cid, 55)) {
    emit_stature_flavor('adv_rear', era_flag.player, _cid, {
      p_name: player_name(),
      t_name: target_name(),
      fallen: !!(tal(_cid, 85) || tal(_cid, 76)),
    });
  }
}

// message_a134：无 A 支——射精文本由公共段出（见上）

/** com134：背后位ＳＰ。高级 COM。 */
async function com134() {
  era_flag.selectcom = 134; // 升格抵达时回填号位
  if ((await confirm_lost_virgin()) === 0) return 0;
  if (!(await confirm_condom())) return 0;
  era.print('后背位SP');
  await train_message_b();
  const cid = era_flag.target;
  game.train.伴V经验指令 = 1;
  if (
    tal(cid, 85) &&
    !era_flag.assiplay &&
    tal(cid, 0) &&
    !tequip(cid, 89)
  ) {
    game.train.主人导致处女丧失 = 1;
  }
  await com_ejac_player_sex();
  source134();
  after134();
  await com_after_vagina_sex();
  return 1;
}

async function order135() {
  const cid = era_flag.target;
  const { a, s, parts } = await com_order(0, 0);
  const state = { a, s };
  if (abl(cid, 11)) {
    append_term(
      parts,
      state,
      `${name_of('ablname', 11)}LV${abl(cid, 11)}`,
      abl(cid, 11) * 3,
    );
  }
  if (abl(cid, 17)) {
    append_term(
      parts,
      state,
      `${name_of('ablname', 17)}LV${abl(cid, 17)}`,
      abl(cid, 17) * 4,
    );
  }
  if (abl(cid, 31)) {
    append_term(
      parts,
      state,
      `${name_of('ablname', 31)}LV${abl(cid, 31)}`,
      abl(cid, 31) * 3,
    );
  }
  const mark1 = Math.floor(era.get(`mark:${cid}:1`) || 0);
  if (mark1) {
    append_term(parts, state, `${name_of('markname', 1)}LV${mark1}`, mark1 * 3);
  }
  const lust = palam_ladder(palam(cid, 5));
  if (lust) {
    append_term(parts, state, `${name_of('palamname', 5)}LV${lust}`, lust * 3);
  }
  if (tal(cid, 20)) append_term(parts, state, name_of('talentname', 20), -5);
  if (tal(cid, 35)) append_term(parts, state, name_of('talentname', 35), -5);
  if (tal(cid, 36)) append_term(parts, state, name_of('talentname', 36), 2);
  if (tal(cid, 60)) append_term(parts, state, name_of('talentname', 60), 5);
  if (tal(cid, 70)) append_term(parts, state, name_of('talentname', 70), 5);
  if (tal(cid, 71)) append_term(parts, state, name_of('talentname', 71), -5);
  if (tal(cid, 89)) append_term(parts, state, name_of('talentname', 89), 10);
  if (tequip(cid, 21)) {
    append_term(parts, state, name_of('itemname', 26), 8);
  }
  let v = 33;
  if (tequip(cid, 53)) v += 10;
  parts.push(` = ${state.a}`);
  parts.push(state.a < v ? ' < ' : state.a === v ? ' = ' : ' > ');
  parts.push(`实行值${v}`);
  // 【0.5.0 需求 4 补丁 2026-10-25】静默探测（见 exec-gate.js）
  if (exec_gate.is_probing()) exec_gate.verdict(state.a, v, parts);
  era.print(parts.join(''));
  await era.waitAnyKey();
  return state.a >= v;
}

function source135() {
  const cid = era_flag.target;
  add_lose(cid, 0, 5);
  add_lose(cid, 1, 50);
  set_src(cid, 14, 400);
  if (tequip(cid, 53)) {
    set_src(cid, 10, 50);
    set_src(cid, 11, 100);
  }
  const clit = [
    [15, 2000, 500],
    [50, 2300, 800],
    [300, 2600, 1200],
    [700, 2900, 1900],
    [1100, 3200, 2500],
    [1600, 3500, 3000],
  ][Math.min(abl(cid, 0), 5)];
  set_src(cid, 0, clit[0]);
  set_src(cid, 12, clit[1]);
  set_src(cid, 13, clit[2]);
  set_src(cid, 17, [15, 50, 300, 700, 1100, 1600][Math.min(abl(cid, 1), 5)]);
  const skill = Math.min(abl(cid, 12), 5);
  set_src(cid, 4, [100, 160, 220, 280, 340, 400][skill]);
  const skill_body = [0.3, 0.7, 1, 1.2, 1.4, 1.6][skill];
  times_src(cid, 0, skill_body);
  times_src(cid, 17, skill_body);
  times_src(cid, 1, skill_body);
  times_src(cid, 2, skill_body);
  const addict = Math.min(abl(cid, 31), 5);
  set_src(cid, 7, [0, 100, 300, 800, 1500, 2500][addict]);
  const addict_m = [1, 1.1, 1.2, 1.3, 1.5, 1.7][addict];
  const addict_va = addict === 5 ? 1.5 : addict_m;
  times_src(cid, 0, addict_m);
  times_src(cid, 17, addict_m);
  times_src(cid, 1, addict_va);
  times_src(cid, 2, addict_va);
  if (tequip(cid, 53) || tequip(cid, 54)) {
    const expo = Math.min(abl(cid, 17), 5);
    add_src(cid, 7, [0, 100, 300, 800, 1500, 2500][expo]);
    const expo_m = [1, 1.1, 1.2, 1.3, 1.5, 1.7][expo];
    times_src(cid, 0, expo_m);
    times_src(cid, 17, expo_m);
    times_src(cid, 1, expo_m);
    times_src(cid, 2, expo_m);
    times_src(cid, 12, [1, 1.2, 1.4, 1.6, 2, 3][expo]);
    if (tal(cid, 89)) {
      add_src(cid, 7, 500);
      times_src(cid, 0, 1.2);
      times_src(cid, 17, 1.2);
      times_src(cid, 1, 1.2);
      times_src(cid, 2, 1.2);
      times_src(cid, 12, 1.5);
    }
  }
  if (!tal(cid, 125) && tal(cid, 310) <= 20) {
    times_src(cid, 12, 2); // 未剃毛且毛量 ≤ 20 时加倍
  }
}

function after135() {
  const cid = era_flag.target;
  const player = era_flag.player;
  const finger_b = stain(cid, 1) | stain(cid, 5);
  era.set(`stain:${cid}:1`, finger_b);
  era.set(`stain:${cid}:5`, finger_b);
  const finger_v = stain(cid, 1) | stain(cid, 3);
  era.set(`stain:${cid}:1`, finger_v);
  era.set(`stain:${cid}:3`, finger_v);
  if (tequip(cid, 53) || tequip(cid, 54)) {
    chara(cid).dungeon.自慰经验 += 2;
    era.print('自慰经验+2');
    chara(cid).dungeon.调教自慰经验 += 2;
    era.print('调教自慰经验+2');
  } else {
    chara(cid).dungeon.自慰经验 += 1;
    era.print('自慰经验+1');
    chara(cid).dungeon.调教自慰经验 += 1;
    era.print('调教自慰经验+1');
  }
  if (
    (tequip(cid, 53) || tequip(cid, 54)) &&
    (era.get(`cflag:${cid}:3`) || 0) === 0
  ) {
    chara(cid).dungeon.异常经验 += 1;
    era.print('异常经验+1');
    era.set(`cflag:${cid}:3`, 1);
  }
  if (tal(cid, 122) === 0 && tal(player, 122) === 0) {
    era.print(`${name_of('expname', 40)}+3`);
    era.add(`exp:${cid}:40`, 3);
  } else if (tal(cid, 122) === 1 && tal(player, 122) === 1) {
    era.print(`${name_of('expname', 41)}+3`);
    era.add(`exp:${cid}:41`, 3);
  }
  game.train.屈服刻印结算 = 2;
}

async function message_b135() {
  const cid = era_flag.target;
  let line = `${target_name()}拿下自己的头、放到阴部处舔舐了起来`;
  if (tal(cid, 121) && palam(cid, 5) >= PALAMLV[3]) {
    line += '、然后叼着勃起的阴茎、';
    if (abl(cid, 11) > 3) {
      line += '像用飞机杯似的用自己的头套弄着，眼睛不住转动、追逐着快感';
    }
  } else if (tal(cid, 121)) {
    line += '阴茎的根部、也仔细地舔舐着';
  } else if (palam(cid, 5) >= PALAMLV[3]) {
    line += '用嘴唇的前端、爱抚着阴蒂';
  }
  line += '了……';
  era.print(line);
}

/**
 * com135：自助舔阴。可直选。
 * 头部 LOCAL = 21：先取 get_adv_com(21)，命中则直跳升格目标。
 */
async function com135() {
  const upgraded = await get_adv_com(21);
  if (upgraded !== 21) return jump_to_advanced(upgraded);
  const target = era_flag.target;
  let prefix = '';
  if (tequip(target, 53)) prefix += '公开';
  if (tequip(target, 54)) prefix += '野外';
  era.print(prefix + (tal(target, 121) === 1 ? '自我口交' : '自助舔阴'));
  if (!(await order135())) return 0;
  await train_message_b();
  source135();
  after135();
  return 1;
}

// —— get_adv_com 的 135 号升格规则 ——
adv_com_family.register(135, async () => {
  if (
    same_trainer() &&
    [31, 123, 124, 126, 127].includes(era_flag.prevcom) &&
    (await com_able_family.call(125, { whenMissing: 0 })) === 1
  )
    return 125;
  return 135;
});

train_message_b_family.register(120, message_b120);
train_message_a_family.register(120, no_message_a);
train_message_b_family.register(121, message_b121);
train_message_a_family.register(121, no_message_a);
train_message_b_family.register(122, message_b122);
train_message_a_family.register(122, no_message_a);
train_message_b_family.register(123, message_b123);
train_message_a_family.register(123, no_message_a);
train_message_b_family.register(124, message_b124);
train_message_a_family.register(124, no_message_a);
train_message_b_family.register(125, message_b125);
train_message_a_family.register(125, no_message_a);
train_message_b_family.register(126, message_b126);
train_message_a_family.register(126, no_message_a);
train_message_b_family.register(127, message_b127);
train_message_a_family.register(127, no_message_a);
train_message_b_family.register(128, message_b128);
train_message_a_family.register(128, no_message_a);
train_message_b_family.register(129, message_b129);
train_message_a_family.register(129, no_message_a);
train_message_b_family.register(130, message_b130);
train_message_a_family.register(130, no_message_a);
train_message_b_family.register(131, message_b131);
train_message_a_family.register(131, no_message_a);
train_message_b_family.register(132, message_b132);
train_message_a_family.register(132, no_message_a);
train_message_b_family.register(133, message_b133);
train_message_a_family.register(133, no_message_a);
train_message_b_family.register(134, message_b134);
train_message_a_family.register(134, no_message_a);
train_message_b_family.register(135, message_b135);
train_message_a_family.register(135, no_message_a);

com_able_family.register(120, able120);
com_able_family.register(121, able121);
com_able_family.register(122, able122);
com_able_family.register(123, able123);
com_able_family.register(124, able124);
com_able_family.register(125, able125);
com_able_family.register(126, able126);
com_able_family.register(127, able127);
com_able_family.register(128, able128);
com_able_family.register(129, able129);
com_able_family.register(130, able130);
com_able_family.register(131, able131);
com_able_family.register(132, able132);
com_able_family.register(133, able133);
com_able_family.register(134, able134);
com_able_family.register(135, able135);

com_family.register(120, com120);
com_family.register(121, com121);
com_family.register(122, com122);
com_family.register(123, com123);
com_family.register(124, com124);
com_family.register(125, com125);
com_family.register(126, com126);
com_family.register(127, com127);
com_family.register(128, com128);
com_family.register(129, com129);
com_family.register(130, com130);
com_family.register(131, com131);
com_family.register(132, com132);
com_family.register(133, com133);
com_family.register(134, com134);
com_family.register(135, com135);

// 【0.5.0 需求 4 补丁 2026-10-25】122 阴茎互捅 / 135 自助舔阴 的实行值判定
//   在各自函数体内（order122 / order135），登记进静默探测通道。
//   123/125/126/127 是**升格专属号**（不可直选、不在 DECLARED_TRAIN_IDS），
//   不能登记；它们的判定段在基础号 30/31/32 探测时经 `jump_advanced` 抛出，
//   异常会原样上抛到 `exec-gate.probe`。
exec_gate.register(122);
exec_gate.register(135);
// 123/125/126/127（乳夹口交 / 口交时自慰 / 手搓口交 / 真空口交）虽不可直选，
// 但有判定段（order123/125/124），登记后基础号 30/31/32 探测时能顺着升格跳进来；
// 64 三Ｐ、128/133 体位没有判定段，**不登记**（jump_allowed 会拦住）。
for (const id of [123, 125, 126, 127]) {
  exec_gate.register(id);
}

module.exports = {
  able120,
  able121,
  able122,
  able123,
  able124,
  able125,
  able126,
  able127,
  able128,
  able129,
  able130,
  able131,
  able132,
  able133,
  able134,
  able135,
  com120,
  com121,
  com122,
  com123,
  com124,
  com125,
  com126,
  com127,
  after128,
  com128,
  com129,
  com130,
  com131,
  com132,
  com133,
  com134,
  com135,
};
