/**
 * @file 调教指令「触手与自由调教」族：com100–109 / 150 / 208 真身 +
 * able100–109 / 150 / 208 可用性判定 + TRAIN_MESSAGE_A/B 分支 +
 * equip_com100 / 108 持续效果 + syokusyu_milk（issue #227 / J17）。
 *
 * == JUMP 语义 ==
 *
 *   - COM101-107/109 尾 JUMP 不改写 SELECTCOM（TRAIN_MESSAGE_B 仍走触手号
 *     分支）。目标 11/13-17 与 44/46 **均已注册**（11/13-17 在 com-toy.js，
 *     44/46 在 com-sm.js）——`COM` 族 declared 121 / implemented 121 /
 *     missing=[]，这些 JUMP 目标现在都有真身，不再触发 COM_MISSING。
 *     （原注释写「11/13-17 未移植 → COM_MISSING（#220 在飞）」已过期，本条订正。）
 *   - COM208 先改写 SELECTCOM 再 JUMP COM31/5/21/27。**四个目标均已移植**
 *     （31 在 com-service.js，5/21/27 在体位族）；原注释写「COM31 未移植
 *     （#222 在飞）」同样已过期。
 *
 * == 变量承载 ==
 *
 *   - LOSEBASE:0/1 → deltabase 负向累加；UP:10 → delta:cid:10；
 *   - SOURCE/TEQUIP/STAIN/ITEM/ABL/PALAM 同名直写（域内属主）；
 *   - 跨域写走门面：EXP:20/22/50/55 → chara(cid).dungeon；EXP:40/41 →
 *     chara(cid).train；TALENT:130 → chara(cid).chara；BASE:4 →
 *     chara(cid).train.触手射精槽；TFLAG:13/15/38/400/402 → game.train；
 *   - CFLAG:16 初吻直写 era.set（门面 `|| 0` 会吞 -1）；
 *   - CSTR:7 癖好无门面字段，era.get(`cstr:${cid}:7`)。
 *
 * 本族无 get_adv_com 升格规则（无 CASE 100-109/150/208）。
 */

const era = require('#/era-electron');
// 【#801】可用性检查的否决理由通道（灰按钮点开显示「不能实行的理由」）
const { deny } = require('#/system/train/able-reason');
const era_flag = require('#/era-utils/era-flag');
const { EXPLV } = require('#/era-utils/exp-level');
const { PALAMLV } = require('#/era-utils/palam-level');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const { clothtype_special_text } = require('#/page/page-clothtype');
const { settle_ejaculation_gauge } = require('#/system/train/calc-ejaculation');
const { no_new_wife, no_outdoor, need_bath } = require('#/system/train/play-limit');
const {
  COM_MISSING,
  com_able_family,
  com_family,
  equip_com_family,
} = require('#/system/train/com-family');
const {
  train_message_a_family,
  train_message_b,
  train_message_b_family,
} = require('#/system/train/train-message');
const { chara_callname } = require('#/utils/callname-utils');

const times = (v, m) => Math.floor(v * m);
const idiv = (a, b) => Math.floor(a / b);
const tal = (id, i) => era.get(`talent:${id}:${i}`) || 0;
const abl = (id, i) => Math.floor(era.get(`abl:${id}:${i}`) || 0);
const tequip = (id, i) => era.get(`tequip:${id}:${i}`) || 0;
const palam = (id, i) => era.get(`palam:${id}:${i}`) || 0;
const add_lose = (cid, i, v) => era.add(`deltabase:${cid}:${i}`, -v);
const add_src = (cid, i, v) => era.add(`source:${cid}:${i}`, v);
const set_src = (cid, i, v) => era.set(`source:${cid}:${i}`, v);
const src = (cid, i) => era.get(`source:${cid}:${i}`) || 0;
const name_of = (table, id) => era.get(`${table}:${id}`) ?? '';
const has_item = (i) =>
  (era.get(`item:${i}`) || 0) > 0 || (era.get('noitem:0') || 0) !== 0;
const zooko_worn = (cid) =>
  (era.get(`cflag:${cid}:42`) || 0) === 11 &&
  ((era.get(`cflag:${cid}:40`) || 0) & 64) !== 0 &&
  (era.get('flag:37') || 0) !== 0;
/** B 分支着ぐるみ（无 FLAG:37，条件 CFLAG:42==11 && (CFLAG:40 & 64)） */
const in_zooko_msg = (cid) =>
  (era.get(`cflag:${cid}:42`) || 0) === 11 &&
  ((era.get(`cflag:${cid}:40`) || 0) & 64) !== 0;
const target_name = () => chara_callname(era_flag.target);
const player_name = () => chara_callname(era_flag.player);
const fetish = (cid) => era.get(`cstr:${cid}:7`) || '';

function default_rand(n) {
  return Math.floor(Math.random() * n);
}

/** JUMP COM{id}：目标未注册返回 COM_MISSING。 */
function jump_com(id, { rewrite_selectcom = false } = {}) {
  if (rewrite_selectcom) {
    era_flag.selectcom = id;
  }
  return com_family.call(id, { whenMissing: COM_MISSING });
}

function scale_a_by_half_explv(cid, a) {
  const e = chara(cid).dungeon.触手经验;
  if (e < EXPLV[1]) return times(a, 3.0);
  if (e < idiv(EXPLV[2], 2)) return times(a, 2.5);
  if (e < idiv(EXPLV[3], 2)) return times(a, 2.0);
  if (e < idiv(EXPLV[4], 2)) return times(a, 1.0);
  if (e < idiv(EXPLV[5], 2)) return times(a, 0.8);
  return times(a, 0.6);
}

function scale_a_by_explv(cid, a) {
  const e = chara(cid).dungeon.触手经验;
  if (e < EXPLV[1]) return times(a, 3.0);
  if (e < EXPLV[2]) return times(a, 2.5);
  if (e < EXPLV[3]) return times(a, 2.0);
  if (e < EXPLV[4]) return times(a, 1.0);
  if (e < EXPLV[5]) return times(a, 0.8);
  return times(a, 0.6);
}

function apply_timid_apathetic(cid, a) {
  if (tal(cid, 10)) a = times(a, 2.0); // 胆怯
  if (tal(cid, 22)) a = times(a, 0.6); // 感情淡薄
  return a;
}

/** ABL:16 侍奉精神 → [SOURCE:4 增量, A] */
const SERVE_TIERS = [
  [200, 100],
  [300, 200],
  [400, 400],
  [500, 600],
  [600, 800],
  [800, 1100],
];
const SKILL_TIMES = [0.5, 0.8, 1.0, 1.2, 1.5, 2.0];

function apply_serve_and_skill(cid) {
  const s = Math.min(abl(cid, 16), 5);
  add_src(cid, 4, SERVE_TIERS[s][0]);
  const a = SERVE_TIERS[s][1];
  const k = Math.min(abl(cid, 12), 5);
  set_src(cid, 4, times(src(cid, 4), SKILL_TIMES[k]));
  add_src(cid, 13, a);
  add_src(cid, 16, a);
  return a;
}

// ============================================================
// able100-109 / 150 / 208 可用性检查
// ============================================================

function able100() {
  // [play-limit] COM100 —— 魔王原作 COMABLE.ERB 的逐指令 PLAY 限制
  if (no_new_wife()) return deny('新妻调教中不能做'); // 魔王 COMABLE.ERB:3347「新妻PLAY中はダメ」
  const target = era_flag.target;
  const player = era_flag.player;
  if (tal(player, 325) === 0) return deny('调教者还不懂魔界知识'); // 调教者须秘密知识
  if (!has_item(90)) return deny('手头还没有触手可用');
  if (
    tequip(target, 90) === 0 &&
    (tequip(target, 11) ||
      tequip(target, 13) ||
      tequip(target, 14) ||
      tequip(target, 15) ||
      tequip(target, 16) ||
      tequip(target, 17) ||
      tequip(target, 19) ||
      tequip(target, 44) ||
      tequip(target, 46) ||
      tequip(target, 49) ||
      tequip(target, 54) ||
      tequip(target, 89))
  ) {
    return deny('身上还戴着别的道具'); // 未开启时装备互斥
  }
  if (tequip(target, 58)) return deny('浴室调教还没结束'); // 浴室
  if (tequip(target, 59)) return deny('新妻调教还在进行'); // 新妻
  if (tequip(target, 55)) return deny('决斗还没打完，不行'); // 决斗
  if (tequip(target, 88)) return deny('使役调教还在进行'); // 使役
  return 1;
}

function able101() {
  const target = era_flag.target;
  if (tequip(target, 90) === 0) return deny('还没有召唤出触手');
  if (tal(target, 122)) return deny('对方是男人，做不了');
  if (
    (era.get(`cflag:${target}:42`) || 0) === 79 &&
    ((era.get(`cflag:${target}:40`) || 0) & 64) !== 0 &&
    (era.get('flag:37') || 0)
  ) {
    return deny('锁着贞操带，打不开'); // 贞操带
  }
  if (tal(target, 273)) return deny('私处被魔法封住了'); // 贞操封印
  return 1;
}

function able102() {
  const target = era_flag.target;
  if (tequip(target, 90) === 0) return deny('还没有召唤出触手');
  if (tequip(target, 46)) return deny('还在灌肠，做不了');
  return 1;
}

function able103() {
  const target = era_flag.target;
  if (tequip(target, 90) === 0) return deny('还没有召唤出触手');
  if (tal(target, 122)) return deny('对方是男人，做不了');
  return 1;
}

function able104() {
  const target = era_flag.target;
  if (tequip(target, 90) === 0) return deny('还没有召唤出触手');
  if (tequip(target, 16)) return deny('乳头上还吸着别的东西');
  return 1;
}

function able105() {
  const target = era_flag.target;
  if (tequip(target, 90) === 0) return deny('还没有召唤出触手');
  if (tequip(target, 15)) return deny('乳头上还盖着帽子');
  if (tal(target, 122)) return deny('对方是男人，做不了');
  return 1;
}

function able106() {
  return tequip(era_flag.target, 90) === 0 ? deny('还没有召唤出触手') : 1;
}

function able107() {
  const target = era_flag.target;
  if (tequip(target, 90) === 0) return deny('还没有召唤出触手');
  if (tequip(target, 13)) return deny('后穴里还塞着东西');
  return 1;
}

function able108() {
  const target = era_flag.target;
  if (tequip(target, 90) === 0) return deny('还没有召唤出触手');
  if (tequip(target, 45)) return deny('对方嘴上戴着口枷');
  return 1;
}

function able109() {
  const target = era_flag.target;
  if (tequip(target, 90) === 0) return deny('还没有召唤出触手');
  if (tal(target, 121) === 0 && tal(target, 122) === 0)
    return deny('对方没有阴茎，做不了');
  return 1;
}

function able150() {
  const target = era_flag.target;
  if (abl(target, 10) + abl(target, 11) < 6) return deny('顺从和欲望都还不够');
  if (tequip(target, 90)) return deny('触手调教还没结束');
  if (tequip(target, 89)) return deny('兽奸调教还在进行');
  if (tequip(target, 88)) return deny('使役调教还在进行');
  if (tequip(target, 55)) return deny('决斗还没打完，不行');
  if (zooko_worn(target)) return deny('穿着玩偶装，先脱掉');
  if (fetish(target) === '') return deny('对方还没有特别的癖好');
  return 1;
}

function able208() {
  const target = era_flag.target;
  const player = era_flag.player;
  if (tequip(target, 55) === 0) return deny('不在死斗场里，做不了');
  if (tal(player, 325) === 0) return deny('调教者还不懂魔界知识');
  if (!has_item(90)) return deny('手头还没有触手可用');
  if (era_flag.assiplay) return deny('正带着帮手，做不了');
  return 1;
}

// ============================================================
// com100 / 108 / 150 / 208 与 JUMP 101-107/109
// ============================================================

async function com100() {
  const target = era_flag.target;
  era.print('召唤触手');
  await train_message_b(); // —— 翻转之前

  if (tequip(target, 90)) {
    // 退出：清触手位
    era.set(`tequip:${target}:90`, 0);
    for (const bit of [11, 13, 14, 15, 16, 17, 44, 46, 98]) {
      era.set(`tequip:${target}:${bit}`, 0);
    }
  } else {
    era.set(`tequip:${target}:90`, 1);
    let a = scale_a_by_half_explv(target, 100);
    a = apply_timid_apathetic(target, a);
    add_lose(target, 0, a);
    add_lose(target, 1, a * 2);
    era.add(`delta:${target}:10`, a * 20); // UP:10
    add_src(target, 14, a * 5); // SOURCE:14
  }
  era.set('t:0', 0);
  return 1;
}

function com101() {
  return jump_com(11);
}
function com102() {
  return jump_com(13);
}
function com103() {
  return jump_com(14);
}
function com104() {
  return jump_com(15);
}
function com105() {
  return jump_com(16);
}
function com106() {
  return jump_com(44);
}
function com107() {
  return jump_com(46);
}

async function com108() {
  const target = era_flag.target;
  era.print('触手口辱');
  await train_message_b();

  add_lose(target, 0, 80);
  add_lose(target, 1, 100);

  // 初吻：CFLAG:16 直写（门面会吞 -1）
  if (era.get(`cflag:${target}:16`) === -1) {
    era.set(`cflag:${target}:16`, 999);
    game.train.初吻与自我口上 = 1; // TFLAG:13
  }

  apply_serve_and_skill(target);

  if (tequip(target, 98)) {
    era.set(`tequip:${target}:98`, 0);
  } else {
    era.set(`tequip:${target}:98`, 1);
    era.set(`stain:${target}:0`, (era.get(`stain:${target}:0`) || 0) | 2 | 4);
  }
  era.set('t:0', 0);
  chara(target).dungeon.口交经验 += 1; // EXP:22
  era.print('口交经验+1');
  return 1;
}

function com109() {
  return jump_com(17);
}

async function com150() {
  const target = era_flag.target;
  const player = era_flag.player;
  era.print(`${fetish(target)}调教`);
  await train_message_b();

  add_lose(target, 0, 5);
  add_lose(target, 1, 50);
  set_src(target, 18, 0);
  set_src(target, 8, 30);
  set_src(target, 12, 100);

  const f_sense = Math.min(abl(target, 4), 5);
  set_src(target, 18, [20, 100, 500, 1200, 2000, 2800][f_sense]);
  const f_addict = Math.min(abl(target, 40), 5);
  set_src(
    target,
    18,
    times(src(target, 18), [1.0, 1.1, 1.2, 1.3, 1.5, 1.7][f_addict]),
  );

  if (tal(target, 122) === 0 && tal(player, 122) === 0) {
    era.print(`${name_of('expname', 40)}+5`); // PRINTS+PRINTL
    chara(target).train.百合经验 += 5; // EXP:40
  } else if (tal(target, 122) === 1 && tal(player, 122) === 1) {
    era.print(`${name_of('expname', 41)}+5`);
    chara(target).train.断背经验 += 5; // EXP:41
  }
  return 1;
}

async function com208(rand = default_rand) {
  // 延迟读取：主启动图的死斗场族注册（COM200-207）仍仅由 com-colosseum
  // 自己负责；本族只在 COM208 真身里复用其死斗场结算 helper。顶层 require
  // 会让 main-loop 漏装时模块仍被间接拉进来，#274/#282 接入锁与 M1249
  // 一起失明（#288 全树检查抓到现存这一处，与 #233/#234 同一写法）。
  const {
    arena_slave_point,
    com_after_arena,
  } = require('#/system/train/com-colosseum');
  const target = era_flag.target;
  era.print('触手');
  await train_message_b();

  add_lose(target, 0, 5);
  add_lose(target, 1, 100);

  const slave_point = arena_slave_point();
  game.train.死斗场收入 += rand(slave_point); // TFLAG:402 += RAND:RESULT
  const threshold = 10 * (era.get('cflag:0:9') || 0); // 字面角色 0
  if (slave_point < threshold) {
    era.print(`${target_name()}被触手弄的手足无措。`);
    await era.waitAnyKey();
    add_lose(target, 0, 10);
    add_lose(target, 1, 200);
  } else {
    era.print(`${target_name()}一瞬间就把触手打倒了。`);
    await era.waitAnyKey();
  }

  game.train.死斗场敌种 = 208; // TFLAG:400
  const after = await com_after_arena();
  if (after === 0) {
    return 1; // 胜利跳过菜单
  }

  for (;;) {
    // 菜单项全是整行 PRINTL——按钮之间不补空行（#595）
    era.print('对哪里进行凌辱？');
    era.printButton('- 嘴巴', 0);
    era.printButton('- 胸部', 1);
    if (tal(target, 122) === 0) {
      era.printButton('- 私处', 2);
    }
    era.printButton('- 肛门', 3);
    era.printButton('暂时放过', 999);
    const result = await era.input();

    if (result === 0) {
      return jump_com(31, { rewrite_selectcom: true });
    }
    if (result === 1) {
      return jump_com(5, { rewrite_selectcom: true });
    }
    if (result === 2) {
      if (tal(target, 122)) return 0; // 男人双保险
      return jump_com(21, { rewrite_selectcom: true });
    }
    if (result === 3) {
      return jump_com(27, { rewrite_selectcom: true });
    }
    if (result === 999) {
      return 1; // 暂时放过落空后 RETURN 1
    }
  }
}

/**
 * syokusyu_milk：触手榨乳触发的母乳体质获得。
 * 调用点在 equip_com16（ere/system/train/com-toy.js——#548 起换真身调用）。
 * @returns {Promise<number>}
 */
async function syokusyu_milk() {
  const target = era_flag.target;
  if (
    abl(target, 1) >= 5 &&
    !chara(target).chara.母乳体质 &&
    !tal(target, 109) &&
    !tal(target, 116) &&
    !tal(target, 122)
  ) {
    era.print(`在触手的挤奶动作下，${target_name()}流出了母乳。`);
    chara(target).chara.母乳体质 = 1;
    era.print(`${target_name()}获得了【母乳体质】！`);
  }
  return 1;
}

// ============================================================
// equip_com100 / 108
// ============================================================

async function equip_com100() {
  const target = era_flag.target;
  const player = era_flag.player;
  era.print('<触手调教中>');

  let a = scale_a_by_explv(target, 100);
  a = apply_timid_apathetic(target, a);
  add_lose(target, 0, a);
  add_lose(target, 1, a * 2);
  era.add(`delta:${target}:10`, a * 20);
  add_src(target, 8, a * 10);
  add_src(target, 14, a * 5);
  add_src(target, 10, 2000);
  set_src(target, 0, times(src(target, 0), 2.0));
  set_src(target, 1, times(src(target, 1), 2.0));
  set_src(target, 2, times(src(target, 2), 2.0));
  set_src(target, 17, times(src(target, 17), 2.0));
  set_src(target, 13, times(src(target, 13), 1.8));

  if ((era.get(`maxbase:${player}:4`) || 0) !== 0) {
    let b = [500, 600, 800, 1000, 1400, 2000][Math.min(abl(target, 12), 5)];
    b = times(b, [0.8, 0.9, 1.0, 1.1, 1.2, 1.3][Math.min(abl(target, 10), 5)]);
    let pmul = 1.0;
    const p = palam(target, 5);
    if (p < PALAMLV[1]) pmul = 1.0;
    else if (p < PALAMLV[2]) pmul = 1.1;
    else if (p < PALAMLV[3]) pmul = 1.2;
    else if (p < PALAMLV[4]) pmul = 1.3;
    else if (p < PALAMLV[5]) pmul = 1.4;
    else pmul = 1.5;
    b = times(b, pmul);
    if (tequip(target, 11)) b = times(b, 1.5);
    if (tequip(target, 13)) b = times(b, 1.5);
    if (tequip(target, 14)) b = times(b, 1.2);
    if (tequip(target, 15)) b = times(b, 1.2);
    if (tequip(target, 16)) b = times(b, 1.3);
    if (tequip(target, 17)) b = times(b, 1.1);
    if (tequip(target, 44)) b = times(b, 1.2);
    if (tequip(target, 46)) b = times(b, 1.3);
    if (tequip(target, 98)) b = times(b, 1.5);

    const e = settle_ejaculation_gauge(player, b, 4);

    if (e === 2) {
      chara(target).dungeon.精液经验 += 3; // EXP:20
      era.print('触手大量射精');
      era.print('精液经验+3');
      era.add('t:0', 1);
      if (tequip(target, 11)) game.train.对象膣内射精 = 2; // TFLAG:38
    } else if (e === 1) {
      chara(target).dungeon.精液经验 += 1;
      era.print('触手射精');
      era.print('精液经验+1');
      era.add('t:0', 1);
      if (tequip(target, 11)) game.train.对象膣内射精 = 1;
    }
    game.train.怪物射精或购入金 = e; // TFLAG:15
  }

  if (chara(target).dungeon.触手经验 === 0) {
    chara(target).dungeon.异常经验 += 1; // EXP:50
    era.print('异常经验+1');
  }
  era.add('t:0', 1);
  const t_final = era.get('t:0') || 0;
  era.print(`触手经验+${t_final}`); // PRINT + PRINTVL
  chara(target).dungeon.触手经验 += t_final; // EXP:55
  era.set('t:0', 0);
  return 1;
}

async function equip_com108() {
  const target = era_flag.target;
  era.print('<触手口辱中>');
  if (tal(target, 47)) {
    add_lose(target, 0, 40); // 喜欢精液
    add_lose(target, 1, 60);
  } else {
    add_lose(target, 0, 80);
    add_lose(target, 1, 100);
  }
  apply_serve_and_skill(target);
  chara(target).dungeon.口交经验 += 1;
  era.print('口交经验+1');
  era.add('t:0', 1);
  return 1;
}

// ============================================================
// TRAIN_MESSAGE_B 100-109 / 150；A 150 + 100-109/208 无操作
// ============================================================

function zooko_prefix(cid) {
  return `成群的触手通过${clothtype_special_text(cid)}的缝隙伸进去了、`;
}

train_message_b_family.register(100, async () => {
  const target = era_flag.target;
  if (tequip(target, 90)) {
    era.print(`触手放开了${target_name()}的身体、回到原位了……`);
    return;
  }
  let line = `${player_name()}操控着异形的触手、`;
  if (in_zooko_msg(target)) {
    line += clothtype_special_text(target);
  } else {
    line += `将${target_name()}的身体`;
  }
  era.print(`${line}缠上了……`);
});

const B_TOGGLE = {
  101: {
    bit: 11,
    off: (n) => `触手从${n}的性器里拔出来了……`,
    on: (n) => `覆盖着细微突起的触手、钻入了${n}的性器里。`,
  },
  102: {
    bit: 13,
    off: (n) => `触手从${n}的肛门里拔出来了……`,
    on: (n) => `又长又粗的触手、钻入了${n}的肛门里。`,
  },
  103: {
    bit: 14,
    off: (n) => `触手中止了蹂躏${n}的阴蒂……`,
    on: (n) => `末端有着细细分支的触手、蹂躏着${n}的阴蒂。`,
  },
  104: {
    bit: 15,
    off: (n) => `触手离开了${n}的乳头……`,
    on: (n) => `细细而蠢蠢欲动的触手、开始玩弄着${n}的乳头。`,
  },
  105: {
    bit: 16,
    off: (n) => `触手放开了${n}的乳头……`,
    on: (n) => `带吸盘的触手、正在${n}的乳头上用力吸啜着。`,
  },
  106: {
    bit: 44,
    off: (n) => `触手解开了对${n}的束缚……`,
    on: (n) => `无数的触手、把${n}的身体捆起来了。`,
  },
  107: {
    bit: 46,
    off: (n) => `触手拔出来之后、${n}的肛门里飞散出污物……`,
    on: (n) => `极粗的触手、捅进了${n}的尻穴、注入了液体。`,
  },
  108: {
    bit: 98,
    off: (n) => `触手从${n}的嘴里出来了……`,
    on: (n) => `湿润水亮的触手、侵入了${n}的嘴巴里。`,
  },
  109: {
    bit: 17,
    off: (n) => `触手放开${n}的阴茎了……`,
    on: (n) => `带着恶心肉瘤的触手、卷起了${n}的阴茎、一起开始撸着。`,
  },
};

for (const [id, spec] of Object.entries(B_TOGGLE)) {
  const com = Number(id);
  train_message_b_family.register(com, async () => {
    const target = era_flag.target;
    const n = target_name();
    if (tequip(target, spec.bit)) {
      era.print(spec.off(n));
      return;
    }
    let line = '';
    if (in_zooko_msg(target)) {
      line += zooko_prefix(target);
    }
    era.print(`${line}${spec.on(n)}`);
  });
}

train_message_b_family.register(150, async () => {
  const target = era_flag.target;
  const f = fetish(target);
  let tail;
  if (f === '嗅觉') {
    tail = `${target_name()}坚持不懈地熏陶着那个味道，似乎想要将味道烙进灵魂一般……`;
  } else if (f === '腋') {
    tail = `${target_name()}的侧胸不断地爱抚着，并舔起了腋下……`;
  } else {
    tail = `${f}调教开始了……`;
  }
  era.print(`${player_name()}向${tail}`); // PRINTFORM 链
  // 裸 PRINTL 只收尾上面那条拼行（前一条没有换行）——不是空行，
  // 这里不补 print（#595）
});

train_message_a_family.register(150, async () => {
  const target = era_flag.target;
  const n = target_name();
  const f = fetish(target);
  const smell = f === '嗅觉';
  const addict = abl(target, 40);
  const sense = abl(target, 4);
  let text;
  if (addict >= 5) {
    text = smell
      ? `${n}仅仅闻到了味道感受到了如同绝顶一般的快感……`
      : `${n}被${f}带来的快乐所扰乱、口水不断的从嘴角流了出来……`;
  } else if (addict >= 3) {
    text = smell
      ? `${n}虽然紧皱着眉头、但鼻子不断地嗅着嘴巴也渐渐地合不拢了……`
      : `${n}心醉于${f}调教了，几乎已经成瘾……`;
  } else if (addict >= 1) {
    text = smell
      ? `${n}为了闻上味道鼻子不断发出噌噌的声音……`
      : `${n}记住了${f}带来的快感……`;
  } else if (sense >= 3) {
    text = smell
      ? `${n}虽然很讨厌这样，但是对与味道带来的快感有了明显的感觉……`
      : `${n}虽然对${f}并不感冒、但却有了明显的快感……`;
  } else if (sense === 2) {
    text = smell
      ? `${n}虽然很讨厌这样，但对味道十分的中意……`
      : `${n}虽然对${f}并不感冒、但对那样的感觉十分中意……`;
  } else if (sense === 1) {
    text = smell
      ? `${n}虽然很讨厌这样，但对味道开始有了感觉……`
      : `${n}虽然对${f}调教十分厌恶、但开始有了感觉……`;
  } else {
    text = smell ? `${n}对嗅觉调教十分厌恶……` : `${n}对${f}调教十分厌恶……`;
  }
  era.print(text);
});

const noop_branch = async () => 0;
for (const id of [100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 208]) {
  train_message_a_family.register(id, noop_branch);
}
train_message_b_family.register(208, noop_branch);

// ============================================================
// 注册
// ============================================================

com_able_family.register(100, able100);
com_able_family.register(101, able101);
com_able_family.register(102, able102);
com_able_family.register(103, able103);
com_able_family.register(104, able104);
com_able_family.register(105, able105);
com_able_family.register(106, able106);
com_able_family.register(107, able107);
com_able_family.register(108, able108);
com_able_family.register(109, able109);
com_able_family.register(150, able150);
com_able_family.register(208, able208);

com_family.register(100, com100);
com_family.register(101, com101);
com_family.register(102, com102);
com_family.register(103, com103);
com_family.register(104, com104);
com_family.register(105, com105);
com_family.register(106, com106);
com_family.register(107, com107);
com_family.register(108, com108);
com_family.register(109, com109);
com_family.register(150, com150);
com_family.register(208, com208);

equip_com_family.register(100, equip_com100);
equip_com_family.register(108, equip_com108);

module.exports = {
  able100,
  able101,
  able102,
  able103,
  able104,
  able105,
  able106,
  able107,
  able108,
  able109,
  able150,
  able208,
  com100,
  com101,
  com102,
  com103,
  com104,
  com105,
  com106,
  com107,
  com108,
  com109,
  com150,
  com208,
  equip_com100,
  equip_com108,
  syokusyu_milk,
};
