/**
 * @file 调教指令 50–59「特殊」族：com50-59 真身 + com_able_family 的 50-59 号
 * 可执行性判定 + equip_com53/54/57/58/59 持续效果 + TRAIN_MESSAGE_A/B 分支
 * （issue #224，阶段 4 轴 A J14）。
 *
 * == 本族边界 ==
 *
 * - COM50 的自动调教段属于工单 #218，本模块不重复实现。
 * - get_adv_com 没有 50-59 的升格规则，故不注册。
 * - COM55 只调用自身 PRINTL，**不**调用 train_message_b；它的反应是
 *   source-check 结算末尾的 TRAIN_MESSAGE_A 分支。其余 A 分支不存在，
 *   显式注册 no-op，不能误落公共分发器的占位输出。
 * - EQUIP 链由 com-family.js 按链序消费，本模块只注册 53/54/57/58/59；
 *   55/56 无持续函数。
 *
 * == 变量承载 ==
 *
 * SOURCE / LOSEBASE 对应 source / deltabase（后者存负值）；TEQUIP 属 train。
 * CFLAG:31 属 event，经 chara(cid).event.媚药残留度 跨域写；CFLAG:5/32/491/
 * 499 属 train，经本域门面。CFLAG:480-489 是录像槽的动态有限区间，按
 * SAVE_ID 间接寻址，保留为本模块受限 helper，不能泛化成裸动态寻址惯例。
 * EXP:50/57/73 属 dungeon，跨域写经门面；其余经验属 train。录像内容
 * TFLAG:32 属 kojo，经 game.kojo；录像开始状况 FLAG:22、TFLAG:30/200 和
 * 物品都已有 train 门面。EX_FLAG:4444 与 MONEY 的同步记账复用 era_exflag /
 * era_flag 的既有具名包装层。
 *
 * SUISEI_STR 由出售/展示侧消费，COM53 本体没有读写。
 * 本工单不预填或操作 yml/TStr.yml；录像内容文本建模留给 #5 的遗留项。
 */

'use strict';

const era = require('#/era-electron');
const { emit_stature_flavor } = require('#/system/train/stature-gate');
const passout_state = require('#/system/train/passout-state');
const { get_cloth_flavor } = require('#/data/cloth-flavor');
// 【#801】可用性检查的否决理由通道（灰按钮点开显示「不能实行的理由」）
const { deny } = require('#/system/train/able-reason');
const era_exflag = require('#/era-utils/era-exflag');
const era_flag = require('#/era-utils/era-flag');
const { EXPLV } = require('#/era-utils/exp-level');
const { PALAMLV } = require('#/era-utils/palam-level');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const {
  com_able_family,
  com_family,
  equip_com_family,
} = require('#/system/train/com-family');
const { no_new_wife, no_outdoor, need_bath } = require('#/system/train/play-limit');
const { VIDEO_SLOT_LIST, video_slot } = require('#/system/train/video-slots');
const {
  train_message_a_family,
  train_message_b,
  train_message_b_family,
} = require('#/system/train/train-message');
const { clothtype_text } = require('#/page/page-clothtype');
const { chara_callname, chara_nickname } = require('#/utils/callname-utils');

/** 本文件没有未移植的调用；口上台词分发随轴 B 实现。 */

/**
 * TIMES 语义：每一步乘法立即向下截断，禁止合并系数。
 *
 * 小数运算不走 JS 二进制浮点。
 * 倍率以百分比整数承载，保证 90 × 140 / 100 的精确结果
 * 仍是 126，而非 Math.floor(90 * 1.4) 的 125。
 */
const times = (value, percent) => Math.floor((value * percent) / 100);
/** 正数整数除法（A / 2）。 */
const idiv = (left, right) => Math.floor(left / right);

const MASTER = 0;

const target_id = () => era_flag.target;
const tq = (cid, index) => era.get(`tequip:${cid}:${index}`) || 0;
const tal = (cid, index) => era.get(`talent:${cid}:${index}`) || 0;
const abl = (cid, index) => Math.floor(era.get(`abl:${cid}:${index}`) || 0);
const palam = (cid, index) => era.get(`palam:${cid}:${index}`) || 0;
const src = (cid, index) => era.get(`source:${cid}:${index}`) || 0;
const set_src = (cid, index, value) => era.set(`source:${cid}:${index}`, value);
const add_src = (cid, index, value) => era.add(`source:${cid}:${index}`, value);
const add_lose = (cid, index, value) =>
  era.add(`deltabase:${cid}:${index}`, -value);
const noitem = () => era.get('noitem:0') || 0;
const has_item = (index) =>
  (era.get(`item:${index}`) || 0) > 0 || noitem() !== 0;
const target_name = () => chara_callname(target_id());

/** 两个角色同为非男人 / 同为男人时的同性经验共通段。 */
function same_sex_exp(cid, player, gain) {
  if (!tal(cid, 122) && !tal(player, 122)) {
    era.print(`百合经验+${gain}`);
    chara(cid).train.百合经验 += gain;
  } else if (tal(cid, 122) && tal(player, 122)) {
    era.print(`断背经验+${gain}`);
    chara(cid).train.断背经验 += gain;
  }
}

/** PALAM:5（欲情）五档倍率（百分比），COM53/54/58 的同形段。 */
function lust_factor(cid) {
  if (palam(cid, 5) < PALAMLV[1]) return 80;
  if (palam(cid, 5) < PALAMLV[2]) return 90;
  if (palam(cid, 5) < PALAMLV[3]) return 100;
  if (palam(cid, 5) < PALAMLV[4]) return 110;
  return 120;
}

/** 六档数组按 ABL 等级取值；5 以上落 ELSE 档。 */
const tier = (values, level) => values[Math.min(level, values.length - 1)];

/**
 * COM54 的开启 / 持续公共数值段。
 * @param {number} cid 目标
 * @returns {{a: number, b: number}}
 */
function outdoor_sources(cid) {
  let a = 500;
  let b = 500;
  a = times(a, lust_factor(cid));

  const exposure = abl(cid, 17);
  const [extra, factor] = tier(
    [
      [0, 100],
      [50, 120],
      [150, 140],
      [400, 160],
      [750, 200],
      [1300, 300],
    ],
    exposure,
  );
  add_src(cid, 7, extra);
  add_src(cid, 10, extra);
  a = times(a, factor);
  a = times(a, tier([80, 100, 130, 160, 200, 300], abl(cid, 21)));

  if (tal(cid, 28)) a = times(a, 150);
  if (tal(cid, 33)) a = times(a, 150);
  if (tal(cid, 10)) b = times(b, 200);
  if (tal(cid, 35)) b = times(b, 200);
  if (tal(cid, 89)) {
    a = times(a, 200);
    b = times(b, 50);
  }

  add_src(cid, 12, a);
  add_src(cid, 14, b);
  add_src(cid, 16, idiv(a, 2));
  return { a, b };
}

/** COM57 开启/持续的公共数值段；露出/抖M倍率由调用点给出。 */
function shame_sources(cid, exposure_factors, maso_factors) {
  let a = 500;
  let b = 500;
  a = times(a, tier([100, 110, 120, 130, 140], palam_level5(cid)));

  const exposure = abl(cid, 17);
  const source_by_exposure = [
    [0, 0, 600, 1000, 1000],
    [150, 150, 500, 0, 0],
    [300, 300, 400, 0, 0],
    [600, 600, 300, 0, 0],
    [1000, 1000, 200, 0, 0],
    [1800, 1800, 100, 0, 0],
  ];
  const [s7, s10, s13, s14, s15] = tier(source_by_exposure, exposure);
  add_src(cid, 7, s7);
  add_src(cid, 10, s10);
  add_src(cid, 13, s13);
  add_src(cid, 14, s14);
  add_src(cid, 15, s15);
  a = times(a, tier(exposure_factors, exposure));
  a = times(a, tier(maso_factors, abl(cid, 21)));

  if (tal(cid, 21)) a = times(a, 80);
  if (tal(cid, 22)) a = times(a, 80);
  if (tal(cid, 23)) a = times(a, 250);
  if (tal(cid, 33)) a = times(a, 150);
  if (tal(cid, 10)) b = times(b, 150);
  if (tal(cid, 35)) b = times(b, 300);
  if (tal(cid, 80)) a = times(a, 150);
  b = times(b, 120);
  if (tal(cid, 113)) add_src(cid, 3, 500);
  add_src(cid, 16, 500);
  a = times(a, 150);
  b = times(b, 120);

  add_src(cid, 12, a);
  add_src(cid, 14, b);
  add_src(cid, 16, idiv(a, 2));
  return { a, b };
}

/** COM58 开启/持续的公共数值段。 */
function bath_sources(cid, base_a) {
  let a = base_a;
  let b = 50;
  a = times(a, lust_factor(cid));

  const exposure = abl(cid, 17);
  const [extra, factor] = tier(
    [
      [0, 100],
      [50, 110],
      [80, 120],
      [100, 130],
      [200, 140],
      [300, 150],
    ],
    exposure,
  );
  add_src(cid, 7, extra);
  add_src(cid, 10, extra);
  a = times(a, factor);
  a = times(a, tier([100, 110, 120, 130, 140, 150], abl(cid, 21)));

  if (tal(cid, 28)) a = times(a, 150);
  if (tal(cid, 33)) a = times(a, 150);
  if (tal(cid, 10)) b = times(b, 110);
  if (tal(cid, 35)) b = times(b, 120);

  add_src(cid, 12, a);
  add_src(cid, 14, b);
  add_src(cid, 16, idiv(a, 2));
  return { a, b };
}

/** COM59 开启/持续的公共数值段。 */
function newlywed_sources(cid) {
  let a = 500;
  let b = 100;
  a = times(a, tier([100, 110, 120, 130, 140], palam_level5(cid)));

  const exposure = abl(cid, 17);
  const [s11, s10, s12, s14, s15, factor] = tier(
    [
      [0, 0, 100, 100, 100, 60],
      [50, 150, 500, 300, 0, 100],
      [100, 300, 100, 50, 0, 160],
      [150, 600, 50, 0, 0, 200],
      [200, 1000, 0, 0, 0, 260],
      [300, 2000, 0, 0, 0, 380],
    ],
    exposure,
  );
  add_src(cid, 11, s11);
  add_src(cid, 10, s10);
  add_src(cid, 12, s12);
  add_src(cid, 14, s14);
  add_src(cid, 15, s15);
  a = times(a, factor);
  a = times(a, tier([100, 120, 140, 160, 180, 200], abl(cid, 10)));
  a = times(a, tier([100, 120, 140, 160, 180, 200], abl(cid, 16)));

  if (tal(cid, 21)) a = times(a, 80);
  if (tal(cid, 22)) a = times(a, 80);
  if (tal(cid, 23)) a = times(a, 150);
  if (tal(cid, 63)) a = times(a, 150);
  if (tal(cid, 10)) b = times(b, 150);
  if (tal(cid, 35)) b = times(b, 120);
  if (tal(cid, 33)) a = times(a, 50);
  if (tal(cid, 15)) b = times(b, 200);
  if (tal(cid, 85)) a = times(a, 250);
  if (tal(cid, 76)) a = times(a, 180);

  add_src(cid, 3, a);
  add_src(cid, 14, b);
  add_src(cid, 16, a);
  return { a, b };
}

/** PALAM:5 为 0..4 五档（COM57/59 的低档从 ×1 开始）。 */
function palam_level5(cid) {
  if (palam(cid, 5) < PALAMLV[1]) return 0;
  if (palam(cid, 5) < PALAMLV[2]) return 1;
  if (palam(cid, 5) < PALAMLV[3]) return 2;
  if (palam(cid, 5) < PALAMLV[4]) return 3;
  return 4;
}

/** COM59 两处共用的主人经验累积段。 */
function newlywed_master_exp(cid) {
  if (era_flag.assiplay !== 0) return;
  if (abl(cid, 10) >= 3) game.train.主人经验 += 10;
  if (tal(cid, 85)) game.train.主人经验 += 20;
  if (tal(cid, 76)) game.train.主人经验 += 5;
  if (tal(cid, 88)) game.train.主人经验 += 30;
}

/**
 * COM53 启动/重开时清理的录像帧区。
 *
 * ⚠ 2026-10-18 修：原实现只清 `480..489`（十格），而写入区间是 `460..489`（三十格）
 * ⇒ 不清的部分会把**上一次拍摄**的帧留在槽里，下次卖出录像时会读到陈旧帧。
 * 现在按 `video-slots.js` 的**全部 30 格**清。
 *
 * 号位已随列目第 8 件（操作者选 B）从 `460-489` 迁到 `231-250 + 259-260 + 191-200`
 * —— 因为 460-471 与六份加厚层的 APPEND 槽撞号、会互相覆盖。见 `video-slots.js` 文件头。
 */
function clear_video_records(cid) {
  for (const slot of VIDEO_SLOT_LIST) {
    era.set(`cflag:${cid}:${slot}`, 0);
  }
}

/** COM53 的动态录像帧槽：落点由 `video-slots.js` 统一定义（第 1 帧起）。 */
function set_video_record(cid, frame, value) {
  era.set(`cflag:${cid}:${video_slot(frame)}`, value);
}

/** com50：润滑液。 */
async function com50() {
  const cid = target_id();
  era.print('润滑液');
  await train_message_b();
  set_src(cid, 10, 10000);
  set_src(cid, 19, 10000);
  set_src(cid, 20, 10000);
  set_src(cid, 12, 120);
  game.train.润滑液 -= 1;
  same_sex_exp(cid, era_flag.player, 1);
  return 1;
}

/**
 * 媚药的数值效果（com51 与助手工作共用；AM 助手工作的「媚薬」在 AM 是
 * 死代码，本作补上执行点）。
 * 只写数值，不打印——台词由调用方决定（com51 打「媚药」，助手工作打她的口上）。
 * @param {number} cid 调教对象
 */
function apply_aphrodisiac(cid) {
  let lose0 = 300;
  let lose1 = 300;
  if (tal(MASTER, 55)) {
    lose0 -= 150;
    lose1 -= 150;
  } else if (era_flag.assi >= 0 && tal(era_flag.assi, 55)) {
    lose0 -= 150;
    lose1 -= 150;
  }
  const drug_exp = chara(cid).dungeon.药物经验;
  lose0 += tier([300, 50, 0, -50, -100], drug_exp_level(drug_exp));

  set_src(cid, 14, 2000);
  if (tal(cid, 46)) {
    lose0 -= 100;
    set_src(cid, 7, 500);
    set_src(cid, 14, 1000);
    set_src(cid, 11, 10000);
  } else {
    set_src(cid, 11, 5000);
  }
  add_lose(cid, 0, Math.max(lose0, 0)); // 体力损耗不低于 0
  add_lose(cid, 1, lose1);

  same_sex_exp(cid, era_flag.player, 1);
  chara(cid).dungeon.药物经验 += 1;
  chara(cid).train.媚药效果 = 1;
  if (!tq(cid, 90)) game.train.媚药 -= 1;
  chara(cid).event.媚药残留度 += 1;
  if (tal(cid, 46)) chara(cid).train.媚药禁断症状 = 1;
}

/** com51：媚药。 */
async function com51() {
  const cid = target_id();
  era.print('媚药');
  await train_message_b();
  apply_aphrodisiac(cid);
  era.print('药物经验+1');
  return 1;
}

function can_give_diuretic_to_target(cid) {
  if (tq(cid, 90)) return true;
  if (tal(cid, 56)) return false;
  if (chara(cid).system.利尿剂 || tq(cid, 59) || tq(cid, 55)) return false;
  return true;
}

function can_drink_diuretic_self(cid) {
  const player = era_flag.player;
  if (tq(cid, 90) || !has_item(27)) return false;
  return !era.get(`tequip:${player}:22`);
}

/** 仅本回合有效的临时标记：记录最近一次 com52 是否为调教者自服（不入存档）。 */
let last_com52_drink_self = false;
function was_com52_drink_self() {
  return last_com52_drink_self;
}

/** com52：利尿剂（支持给对象使用或调教者自服催急尿意）。 */
async function com52() {
  const cid = target_id();
  const player = era_flag.player;
  const target_ok = can_give_diuretic_to_target(cid);
  const self_ok = can_drink_diuretic_self(cid);

  last_com52_drink_self = false;
  let drink_self = false;
  if (!tq(cid, 90) && target_ok && self_ok) {
    era.print('要把利尿剂给谁喝？');
    era.printButton(`喂给${target_name()}喝`, 0);
    era.printButton(`${chara_callname(player)}自己喝下（催急自身尿意）`, 1);
    era.printButton('取消', 99);
    const pick = await era.input();
    if (pick === 99) return 0;
    drink_self = pick === 1;
  } else if (!target_ok && self_ok) {
    drink_self = true;
  }
  last_com52_drink_self = Boolean(drink_self);

  if (drink_self) {
    era.print('利尿剂（自服）');
    era.print(`${chara_callname(player)}仰头喝下一瓶利尿剂，小腹很快泛起急迫的胀意……`);
    era.set(`tequip:${player}:22`, 1);
    const u_max = era.get(`maxbase:${player}:11`) || 10000;
    era.set(`maxbase:${player}:11`, u_max);
    const u_cur = era.get(`base:${player}:11`) || 0;
    era.set(`base:${player}:11`, Math.min(u_max, u_cur + 5000));
    game.train.利尿剂 -= 1;
    return 1;
  }

  era.print('利尿剂');
  await train_message_b();

  let lose0 = 120;
  let lose1 = 120;
  if (tal(MASTER, 55)) {
    lose0 += 50;
    lose1 += 50;
  } else if (era_flag.assi >= 0 && tal(era_flag.assi, 55)) {
    lose0 += 50;
    lose1 += 50;
  }
  lose0 += tier(
    [120, 30, 0, -30, -40],
    drug_exp_level(chara(cid).dungeon.药物经验),
  );
  add_lose(cid, 0, lose0);
  add_lose(cid, 1, lose1);
  set_src(cid, 14, 2000);
  set_src(cid, 15, 150);

  same_sex_exp(cid, era_flag.player, 1);
  era.print('药物经验+1');
  chara(cid).dungeon.药物经验 += 1;
  chara(cid).system.利尿剂 = 1;
  const u_max = era.get(`maxbase:${cid}:11`) || 10000;
  era.set(`maxbase:${cid}:11`, u_max);
  const u_cur = era.get(`base:${cid}:11`) || 0;
  era.set(`base:${cid}:11`, Math.min(u_max, u_cur + 5000));
  if (!tq(cid, 90)) game.train.利尿剂 -= 1;
  return 1;
}

/** EXP:57 的 COM51/52 五档（EXPLV:1/2/3/5；档号直接保留断点）。 */
function drug_exp_level(value) {
  if (value < EXPLV[1]) return 0;
  if (value < EXPLV[2]) return 1;
  if (value < EXPLV[3]) return 2;
  if (value < EXPLV[5]) return 3;
  return 4;
}

/**
 * 开启录像（com53 与助手工作共用；AM `TEQUIP:攝像機 = 1` 的等价物）。
 * 只写状态，不打印——com53 走 train_message_b，助手工作走她的口上。
 * @param {number} cid 调教对象
 */
function start_video(cid) {
  chara(cid).train.录像摄影 = 1;
  chara(cid).train.录像时间 = 0;
  clear_video_records(cid);
  let snapshot = 0;
  for (const [index, bit] of [
    [54, 1],
    [58, 2],
    [59, 4],
    [44, 8],
    [11, 16],
    [13, 32],
    [46, 64],
    [89, 128],
    [90, 256],
    [18, 512],
  ]) {
    if (tq(cid, index)) snapshot |= bit;
  }
  game.train.录像开始状况 = snapshot;
}

/** com53：水晶球录像开关。 */
async function com53() {
  const cid = target_id();
  await train_message_b(); // ：切换前消息看旧 TEQUIP
  if (chara(cid).train.录像摄影) {
    chara(cid).train.录像摄影 = 0;
    game.train.水晶球魔力源 -= 1;
    return 1;
  }

  start_video(cid);
  return 1;
}

/** equip_com53。 */
async function equip_com53() {
  const cid = target_id();
  let video_max = 10 + 4 * chara(cid).train.水晶球充能次数;
  const frame = chara(cid).train.录像时间;

  if (frame === 0) {
    chara(cid).train.录像时间 += 1; // 首 tick 不记入录像
  } else if (frame <= video_max) {
    let record = era_flag.selectcom;
    if (era_flag.assiplay && !tal(era_flag.assi, 122)) record += 1000;
    if (era_flag.assiplay && tal(era_flag.assi, 122)) record += 2000;
    set_video_record(cid, frame, record);
    era.print(`<录像拍摄中${frame}/${video_max}＞`);
    chara(cid).train.录像时间 += 1;
    add_lose(cid, 1, 50);

    let a = 370;
    let b = 1750;
    let c = 700;
    a = times(a, lust_factor(cid));
    a = times(a, tier([40, 60, 80, 100, 110, 120], abl(cid, 10)));
    const exposure = abl(cid, 17);
    a = times(a, tier([80, 100, 130, 160, 200, 300], exposure));
    c = times(c, tier([200, 170, 140, 100, 80, 60], exposure));
    if (tal(cid, 80)) a = times(a, 200);
    if (tal(cid, 28)) a = times(a, 150);
    if (tal(cid, 10)) c = times(c, 170);
    if (tal(cid, 89)) {
      a = times(a, 200);
      b = times(b, 120);
      c = times(c, 50);
    }
    add_src(cid, 10, a);
    add_src(cid, 12, b);
    add_src(cid, 14, c);
  }

  // 仅在实际录像帧（1..video_max，跳过首 tick 校准）时固定给 +1 拍摄经验，不再卡露出癖门槛
  if (frame >= 1 && frame <= video_max) {
    era.print('拍摄经验+1');
    chara(cid).train.拍摄经验 += 1;
  }

  if (chara(cid).train.录像时间 > video_max) {
    era.print('<魔力耗尽了，录像拍摄将要结束>');
    era.print('要给水晶球充能吗？');
    // PRINTFORM + PRINTL 合成同一行；按钮化是为了与
    // era.input() 的本轮快捷键白名单对接。
    era.print(`已充能${chara(cid).train.水晶球充能次数}次。充能费用为500G。`);
    era.printButton('充能', 1);
    // 裸 PRINTL 落在 [1] 行之后 → 真空行（#595）
    era.println();
    era.printButton('不了', 2);
    const result = await era.input();
    if (result === 2) {
      chara(cid).train.录像摄影 = 0;
      game.train.水晶球魔力源 -= 1;
      chara(cid).train.水晶球充能次数 = 0;
      era.print('<魔力耗尽了，录像拍摄结束>');
    } else if (result === 1) {
      chara(cid).train.水晶球充能次数 += 1;
      if (chara(cid).train.水晶球充能次数 <= 5) {
        era_flag.money -= 500;
        era_exflag.legit_money -= 500;
        video_max = 10 + 4 * chara(cid).train.水晶球充能次数;
        era.print(`水晶球容量扩充为${video_max}次。`);
      } else {
        chara(cid).train.录像摄影 = 0;
        game.train.水晶球魔力源 -= 1;
        chara(cid).train.水晶球充能次数 = 0;
        era.print('<已经无法再充能了>');
        era.print('<魔力耗尽了，录像拍摄结束>');
      }
    }
  }

  // 【2026-10-18 拍板 U2-A】与 `com-assistant.js` 同类的第二处死读：`abl(cid, 7)` 里 `ABL:7`
  //   本作未声明（空号），露出癖是 `abl:17`。两处同改，免得改一处留一处（铁律 6 的同源要求）。
  if (era_flag.assiplay === 0 && abl(cid, 17) >= 3) {
    game.train.主人经验 += 1;
  }
  return 1;
}

/** com54：野外PLAY。 */
async function com54() {
  const cid = target_id();
  era.print('野外PLAY');
  await train_message_b();
  if (chara(cid).train.野外PLAY) {
    chara(cid).train.野外PLAY = 0;
    return 1;
  }
  add_lose(cid, 1, 150);
  outdoor_sources(cid);
  chara(cid).train.野外PLAY = 1;
  if (!chara(cid).train.野外露出经验) {
    era.print('异常经验+1');
    chara(cid).dungeon.异常经验 += 1;
    chara(cid).train.野外露出经验 = 1;
  }
  return 1;
}

/** equip_com54。 */
async function equip_com54() {
  const cid = target_id();
  era.print('<野外PLAY中>');
  add_lose(cid, 0, 50);
  add_lose(cid, 1, 100);
  outdoor_sources(cid);
  same_sex_exp(cid, era_flag.player, 1);
  if (era_flag.assiplay === 0 && abl(cid, 17) >= 3) {
    game.train.主人经验 += 1;
  }
  return 1;
}

/** com55：放置PLAY。消息在 A 阶段，见 register。 */
async function com55() {
  const cid = target_id();
  era.print('什么都不做');
  add_lose(cid, 1, 10);
  set_src(cid, 14, 50);
  set_src(cid, 12, tier([10, 30, 60, 100, 150], palam_level5(cid)));
  set_src(cid, 3, tier([0, 20, 40, 70, 110, 150], abl(cid, 16)));
  const maso = abl(cid, 21);
  set_src(
    cid,
    3,
    times(src(cid, 3), tier([80, 100, 130, 140, 170, 200], maso)),
  );
  set_src(
    cid,
    12,
    times(src(cid, 12), tier([80, 100, 120, 140, 150, 170], maso)),
  );
  const [s10, s11] = tier(
    [
      [0, 0],
      [20, 30],
      [40, 70],
      [70, 120],
      [110, 180],
      [150, 250],
    ],
    maso,
  );
  set_src(cid, 10, s10);
  set_src(cid, 11, s11);
  if (palam(cid, 5) >= PALAMLV[3]) game.train.屈服刻印结算 = 1;
  return 1;
}

/** com56：交谈。 */
async function com56() {
  const cid = target_id();
  era.print(tq(cid, 53) ? '介绍自己' : '交谈');
  await train_message_b();

  if (tal(cid, 85) && abl(cid, 10) >= 5) {
    add_lose(cid, 1, 10);
  } else if (tal(cid, 85)) {
    add_lose(cid, 0, 10);
    add_lose(cid, 1, 10);
  } else if (abl(cid, 10) >= 3) {
    add_lose(cid, 0, 10);
    add_lose(cid, 1, 30);
  } else {
    add_lose(cid, 0, 20);
    add_lose(cid, 1, 50);
  }

  if (tal(cid, 85)) {
    set_src(cid, 16, 60);
  } else if (abl(cid, 10) >= 5) {
    set_src(cid, 15, 10);
    set_src(cid, 16, 50);
  } else if (abl(cid, 10) >= 4) {
    set_src(cid, 15, 20);
    set_src(cid, 16, 40);
  } else if (abl(cid, 10) >= 3) {
    set_src(cid, 15, 30);
    set_src(cid, 16, 30);
  } else if (abl(cid, 10) >= 2) {
    set_src(cid, 15, 40);
    set_src(cid, 16, 20);
  } else {
    set_src(cid, 15, 50);
    set_src(cid, 16, 10);
  }
  add_src(cid, 16, tier([10, 30, 60, 100, 150], palam_level4(cid, 4)));
  add_src(cid, 16, tier([0, 20, 40, 70, 110, 150], abl(cid, 16)));
  set_src(
    cid,
    16,
    times(src(cid, 16), tier([90, 100, 110, 120, 130, 140], abl(cid, 15))),
  );

  if (tq(cid, 53)) {
    set_src(cid, 12, 1000);
    const exposure = abl(cid, 17);
    set_src(cid, 4, tier([0, 10, 50, 100, 200, 400], exposure));
    if (exposure >= 4) add_src(cid, 10, exposure === 4 ? 50 : 100);
    if (tal(cid, 28)) {
      set_src(cid, 4, times(src(cid, 4), 120));
      set_src(cid, 12, times(src(cid, 12), 120));
    }
    if (tal(cid, 89)) {
      set_src(cid, 4, times(src(cid, 4), 160));
      set_src(cid, 12, times(src(cid, 12), 160));
      set_src(cid, 10, times(src(cid, 10), 160));
    }
    if (
      tal(cid, 89) ||
      tal(cid, 85) ||
      abl(cid, 10) >= 3 ||
      abl(cid, 11) >= 4 ||
      exposure >= 2
    ) {
      game.kojo.录像内容 |= 2;
    }
  }

  let gain = tier([1, 1, 2, 2, 3], palam_level4(cid, 4));
  if (tal(cid, 85) && era_flag.assiplay === 0) gain *= 2;
  gain += tier([0, 1, 1, 2, 2, 3], abl(era_flag.player, 15));
  era.print(`调教会话经验+${gain}`);
  chara(cid).dungeon.调教会话经验 += gain;
  if (abl(cid, 71) > 1 && gain > 2) {
    era.print(`歌唱经验+${gain + abl(cid, 71) - 2}`);
    chara(cid).train.歌唱经验 += gain + abl(cid, 71) - 2;
  }
  if (abl(cid, 72) > 1 && tq(cid, 54) && gain > 2) {
    era.print(`舞蹈经验+${gain + abl(cid, 72) - 2}`);
    chara(cid).train.舞蹈经验 += gain + abl(cid, 72) - 2;
  }
  if (chara(cid).chara.好感度 >= 1000 && era_flag.assiplay === 0) {
    era.print(`爱情经验+${gain}`);
    chara(cid).train.爱情经验 += gain;
  }
  return 1;
}

/** PALAM 某项相对 PALAMLV:1..4 的五档序号。 */
function palam_level4(cid, index) {
  if (palam(cid, index) < PALAMLV[1]) return 0;
  if (palam(cid, index) < PALAMLV[2]) return 1;
  if (palam(cid, index) < PALAMLV[3]) return 2;
  if (palam(cid, index) < PALAMLV[4]) return 3;
  return 4;
}

/** com57：羞耻PLAY。 */
async function com57() {
  const cid = target_id();
  era.print('羞耻PLAY');
  await train_message_b();
  if (chara(cid).train.羞耻PLAY) {
    chara(cid).train.羞耻PLAY = 0;
    return 1;
  }
  add_lose(cid, 1, 200);
  shame_sources(
    cid,
    [60, 100, 160, 200, 260, 380],
    [100, 120, 140, 160, 180, 200],
  );
  chara(cid).train.羞耻PLAY = 1;
  if (
    chara(cid).chara.好感度 >= 1000 &&
    abl(cid, 17) >= 3 &&
    era_flag.assiplay === 0
  ) {
    era.print('爱情经验+1');
    chara(cid).train.爱情经验 += 1;
  }
  return 1;
}

/** equip_com57。 */
async function equip_com57() {
  const cid = target_id();
  era.print('<羞耻PLAY中>');
  add_lose(cid, 0, 10);
  add_lose(cid, 1, 100);
  shame_sources(
    cid,
    [30, 100, 200, 360, 460, 580],
    [110, 120, 130, 140, 160, 180],
  );
  same_sex_exp(cid, era_flag.player, 1);
  if (era_flag.assiplay === 0 && abl(cid, 17) >= 3) game.train.主人经验 += 1;
  return 1;
}

/** com58：浴室PLAY。 */
async function com58() {
  const cid = target_id();
  era.print('浴室PLAY');
  await train_message_b();
  if (chara(cid).train.浴室PLAY) {
    if (chara(cid).train.淋浴中) chara(cid).train.淋浴中 = 0; // 必须先清淋浴
    chara(cid).train.浴室PLAY = 0;
    return 1;
  }
  add_lose(cid, 1, 30);
  bath_sources(cid, 100);
  chara(cid).train.浴室PLAY = 1;
  return 1;
}

/** equip_com58。 */
async function equip_com58() {
  const cid = target_id();
  era.print('<浴室PLAY中>');
  add_lose(cid, 0, 20);
  add_lose(cid, 1, 50);
  bath_sources(cid, 70);
  same_sex_exp(cid, era_flag.player, 1);
  if (era_flag.assiplay === 0 && abl(cid, 10) >= 1) game.train.主人经验 += 1;
  if (era_flag.assiplay === 0 && abl(cid, 16) >= 3) game.train.主人经验 += 1;
  return 1;
}

/** com59：新妻PLAY。 */
async function com59() {
  const cid = target_id();
  era.print('新妻PLAY');
  await train_message_b();
  if (chara(cid).train.新妻PLAY) {
    chara(cid).train.新妻PLAY = 0;
    return 1;
  }
  add_lose(cid, 1, 30);
  newlywed_sources(cid);
  chara(cid).train.新妻PLAY = 1;
  newlywed_master_exp(cid);
  if (chara(cid).chara.好感度 >= 1000 && era_flag.assiplay === 0) {
    era.print('爱情经验+2');
    chara(cid).train.爱情经验 += 2;
  }
  return 1;
}

/** equip_com59。 */
async function equip_com59() {
  const cid = target_id();
  era.print('<新妻PLAY中>');
  newlywed_sources(cid);
  same_sex_exp(cid, era_flag.player, 1);
  newlywed_master_exp(cid);
  if (chara(cid).chara.好感度 >= 1000 && era_flag.assiplay === 0) {
    era.print('爱情经验+1');
    chara(cid).train.爱情经验 += 1;
  }
  return 1;
}

// —— com_able_family 的 50–59 号可用性检查 ——

com_able_family.register(50, async () => {
  const cid = target_id();
  if (
    game.train.指令过滤 & 2 ||
    !has_item(25) ||
    tq(cid, 90) ||
    tq(cid, 55) ||
    tq(cid, 18)
  )
    return deny('现在没法涂润滑液');
  return 1;
});

com_able_family.register(51, async () => {
  const cid = target_id();
  if (game.train.指令过滤 & 2) return deny('现在开着器具系过滤');
  if (!has_item(26) && !tq(cid, 90)) return deny('没有媚药、也没有触手可用');
  if (tal(cid, 56) || tq(cid, 55)) return deny('对方有抗药性，或正被放置不管');
  return 1;
});

com_able_family.register(52, async () => {
  // [play-limit] COM52 —— 魔王原作 COMABLE.ERB 的逐指令 PLAY 限制
  if (no_new_wife()) return deny('对方正在新妻玩法中'); // 魔王 COMABLE.ERB:2187「新妻PLAY中はダメ」
  const cid = target_id();
  if (game.train.指令过滤 & 2) return deny('现在开着器具系过滤');
  if (!has_item(27) && !tq(cid, 90)) return deny('没有利尿剂、也没有触手可用');
  const target_ok = can_give_diuretic_to_target(cid);
  const self_ok = can_drink_diuretic_self(cid);
  if (!target_ok && !self_ok) {
    if (tal(cid, 56) && !tq(cid, 90)) return deny('对方有抗药性且调教者已在利尿剂药效中');
    return deny('双方现在都用不上利尿剂');
  }
  return 1;
});

com_able_family.register(53, async () => {
  const cid = target_id();
  if (chara(cid).train.录像摄影) return 1;
  if (game.train.索求口上抑制 === 555) return deny('正在实行指令序列，开不了录像');
  return has_item(6) && has_item(28) ? 1 : deny('没有水晶球或魔力源');
});

com_able_family.register(54, async () => {
  // [play-limit] COM54 —— 魔王原作 COMABLE.ERB 的逐指令 PLAY 限制
  if (no_new_wife()) return deny('对方正在新妻玩法中'); // 魔王 COMABLE.ERB:2233「新妻PLAY中はダメ」
  const cid = target_id();
  if (chara(cid).train.野外PLAY) return 1;
  if (!has_item(18) || (abl(cid, 10) <= 2 && abl(cid, 21) <= 2)) return deny('没有项圈，或对方还不够顺从');
  if (tq(cid, 90) || tq(cid, 55) || tq(cid, 58) || tq(cid, 59)) return deny('对方正忙着别的玩法');
  return 1;
});

com_able_family.register(55, async () => {
  // ============================================================
  // 【⑦ C3-14】AM `@COM_ABLE139`（`COMABLE_130_169_ハードコマンド.ERB:110-128`，
  //   什麼也不做 = 本作 55「放置PLAY」）的四道专属门。移植侧原先**只有一行** ✗。
  //
  //   AM 原文：
  //     :118 `SIF PREVCOM == 139 → RETURN 0`              （连打不行）
  //     :120 `SIF COND("前Ｔと同ペア") == 0 → RETURN 0`   （调教者与上回合不是同一对）
  //     :123 `SIF COND("３Ｐ") → RETURN 0`                （3P 中封印）
  //     :126 `SIF TEQUIP:攝像機 → RETURN 0`               （录像中封印）
  // ============================================================
  const cid = target_id();
  if (tq(cid, 55)) return deny('对方已经在放置中了'); // 已经开着（原有那条）
  // ① 连打：`PREVCOM == 139` → 本作 `era_flag.prevcom === 55`
  //    （本作 `PREVCOM` 的落点是 `era_flag.prevcom`，见 `train-loop.js` 的
  //     `era_flag.prevcom = era_flag.selectcom`）。
  if (era_flag.prevcom === 55) return deny('不能连着两回合放置不管');
  // ② `COND("前Ｔと同ペア") == 0`（上回合与这回合的调教者不是同一对）—— ⛔ **缺件**：
  //    移植侧没有「上一回合的调教者组」这条状态，也没有 `same_trainer()` 之类 helper，记档不落。
  // ③ `COND("３Ｐ")` → 本作取**3P 部位槽非 0** 为据：
  //    `tflag:40 三人PLAY主人部位` / `tflag:41 三人PLAY助手部位`
  //    （`facade/game-train.js:464-490`，由 `com-assistant.js` 的 `assign_3p_sites()` 写）。
  //    ⚠ 这是我的**口径选择**：AM 判它自己的 `COND("３Ｐ")`，移植侧最接近的既有量就是这两个槽；
  //    本作另有 `tflag:42 三人PLAY持续`，但那判的是「3P 会不会延续」，与「是否正在 3P」不是一回事。
  if (era.get('tflag:40') || era.get('tflag:41')) return deny('三人一起时不能放置不管');
  // ④ `TEQUIP:攝像機` → ⛔ **缺件**：移植侧没有摄像机装备位
  //    （本作 53 号是「水晶球」道具，与 AM 的攝像機不是同一物），记档不落。
  return 1;
});

com_able_family.register(56, async () => {
  const cid = target_id();
  return passout_state.get() || tq(cid, 45) || tq(cid, 90) || tq(cid, 88)
    ? deny('对方现在说不了话')
    : 1;
});

com_able_family.register(57, async () => {
  // [play-limit] COM57 —— 魔王原作 COMABLE.ERB 的逐指令 PLAY 限制
  if (no_outdoor()) return deny('正在野外PLAY中，开不了这个'); // 魔王 COMABLE.ERB:2277「野外PLAY中はダメ」
  if (no_new_wife()) return deny('对方正在新妻玩法中'); // 魔王 COMABLE.ERB:2292「新妻PLAY中はダメ」
  const cid = target_id();
  if (chara(cid).train.羞耻PLAY) return 1;
  if (!has_item(16) || abl(cid, 10) <= 1) return deny('没有镜子，或对方还不够顺从');
  if (
    tq(cid, 54) ||
    tq(cid, 58) ||
    tq(cid, 90) ||
    tq(cid, 89) ||
    tq(cid, 88) ||
    tq(cid, 55) ||
    tq(cid, 59)
  )
    return deny('对方正忙着别的玩法');
  return 1;
});

com_able_family.register(58, async () => {
  // [play-limit] COM58 —— 魔王原作 COMABLE.ERB 的逐指令 PLAY 限制
  if (no_outdoor()) return deny('正在野外PLAY中，开不了这个'); // 魔王 COMABLE.ERB:2314「野外PLAY中はダメ」
  if (no_new_wife()) return deny('对方正在新妻玩法中'); // 魔王 COMABLE.ERB:2329「新妻PLAY中はダメ」
  const cid = target_id();
  if (chara(cid).train.浴室PLAY) return 1;
  if (abl(cid, 10) <= 1) return deny('对方的顺从还不够');
  if (tal(cid, 124) && abl(cid, 10) <= 2) return deny('长着动物耳朵、顺从还不足');
  if (
    era_flag.assi > 0 &&
    tal(era_flag.assi, 124) &&
    abl(era_flag.assi, 10) <= 2
  )
    return deny('助手长着动物耳朵、顺从不足');
  if (
    tq(cid, 54) ||
    tq(cid, 57) ||
    tq(cid, 90) ||
    tq(cid, 89) ||
    tq(cid, 88) ||
    tq(cid, 55) ||
    tq(cid, 59)
  )
    return deny('对方正忙着别的玩法');
  const worn = era.get(`cflag:${cid}:40`) || 0;
  if (
    worn &&
    era.get('flag:37') &&
    (worn !== 64 || (era.get(`cflag:${cid}:42`) || 0) <= 70)
  )
    return deny('对方身上还穿着衣服');
  return 1;
});

com_able_family.register(59, async () => {
  // [play-limit] COM59 —— 魔王原作 COMABLE.ERB 的逐指令 PLAY 限制
  if (no_outdoor()) return deny('正在野外PLAY中，开不了这个'); // 魔王 COMABLE.ERB:2356「野外PLAY中はダメ」
  const cid = target_id();
  if (chara(cid).train.新妻PLAY) return 1;
  if (!has_item(19) || era_flag.assiplay || abl(cid, 0) <= 2) return deny('没有围裙，或对方的感觉还不够');
  if (
    tq(cid, 54) ||
    tq(cid, 57) ||
    tq(cid, 58) ||
    tq(cid, 90) ||
    tq(cid, 89) ||
    tq(cid, 88) ||
    tq(cid, 55)
  )
    return deny('对方正忙着别的玩法');
  return (era.get(`cflag:${cid}:40`) || 0) && era.get('flag:37') ? deny('对方身上还穿着衣服') : 1;
});

// —— TRAIN_MESSAGE_B：50–59 的 B 文 ——

train_message_b_family.register(50, async () => {
  const cid = target_id();
  era.print(`${clothtype_text(cid)}的${target_name()}被涂满了润滑液……`);
  const flavor = get_cloth_flavor(cid, 'lube');
  if (flavor) era.print(flavor);
});

train_message_b_family.register(51, async () => {
  const cid = target_id();
  if (tq(cid, 90)) {
    era.print('伸出了带有催淫液体的触手、');
  } else if (tq(cid, 55)) {
    era.print('媚药的成分、开始渗透到体内了、');
  } else {
    let line = `${chara_callname(era_flag.player)}抱着${target_name()}`;
    if (abl(era_flag.player, 12) >= 3) line += '嘴对嘴';
    if (abl(cid, 10) <= 2) line += '强行';
    era.print(`${line}灌入媚药。`);
  }
  era.print(`${target_name()}呼吸紊乱、面颊发红、全身开始滚烫起来了……`);
});

train_message_b_family.register(52, async () => {
  const cid = target_id();
  if (tq(cid, 90)) {
    era.print('伸出了极细的触手、把利尿剂直接射到尿道里了……');
  } else {
    let line = `${chara_callname(era_flag.player)}抱着${target_name()}`;
    if (abl(era_flag.player, 12) >= 3) line += '嘴对嘴';
    if (abl(cid, 10) <= 2) line += '强行';
    era.print(`${line}灌入利尿剂。`);
  }
  if ((passout_state.get() || 0) === 0) {
    era.print(
      `${target_name()}呼吸紊乱、${!tal(cid, 45) && !tal(cid, 310) ? '梨花带雨地' : ''}忍耐着尿意……`,
    );
  }
});

train_message_b_family.register(53, async () => {
  era.print(
    chara(target_id()).train.录像摄影
      ? '★★★录像摄影结束★★★'
      : '★★★录像摄影开始★★★',
  );
});

train_message_b_family.register(54, async () => {
  const cid = target_id();
  if (chara(cid).train.野外PLAY) {
    era.print('回到了房间……');
    return;
  }
  let line = `${clothtype_text(cid)}的${target_name()}`;
  if (era_flag.assi > 0) {
    const assi = era_flag.assi;
    const same_cloth = [40, 41, 42].every(
      (index) =>
        (era.get(`cflag:${cid}:${index}`) || 0) ===
        (era.get(`cflag:${assi}:${index}`) || 0),
    );
    line += same_cloth
      ? `和${chara_callname(assi)}`
      : `和${clothtype_text(assi)}的${chara_callname(assi)}`;
  }
  line +=
    (era.get(`cflag:${cid}:40`) || 0) & 64 &&
    (era.get(`cflag:${cid}:42`) || 0) === 71
      ? `被绳子拴着，跟${chara_nickname(MASTER)}出去了……`
      : `戴着颈圈、跟着${chara_nickname(MASTER)}出去了……`;
  era.print(line);
});

train_message_b_family.register(56, async () => {
  era.print(`${chara_callname(era_flag.player)}对${target_name()}说话了……`);
});

train_message_b_family.register(57, async () => {
  const cid = target_id();
  era.print(
    chara(cid).train.羞耻PLAY
      ? `${target_name()}离开了镜子……`
      : `${clothtype_text(cid)}的${target_name()}被推到镜子前……`,
  );
});

train_message_b_family.register(58, async () => {
  const cid = target_id();
  const in_bath = Boolean(chara(cid).train.浴室PLAY);
  era.print(
    in_bath
      ? `${chara_callname(era_flag.player)}带${target_name()}回了房间……`
      : `${chara_callname(era_flag.player)}带${target_name()}去了浴室……`,
  );
  if (
    !in_bath &&
    !(era.get(`tequip:${cid}:88`) || 0) &&
    !(era.get(`tequip:${cid}:89`) || 0) &&
    !(era.get(`tequip:${cid}:55`) || 0)
  ) {
    emit_stature_flavor('bath_wash', era_flag.player, cid, {
      p_name: chara_callname(era_flag.player),
      t_name: target_name(),
      fallen: !!(tal(cid, 85) || tal(cid, 76)),
    });
  }
});

train_message_b_family.register(59, async () => {
  const cid = target_id();
  if (chara(cid).train.新妻PLAY) {
    era.print(`${target_name()}的围裙脱了下来……`);
    return;
  }
  const skin = tal(cid, 255)
    ? '白皙的'
    : tal(cid, 253)
      ? '褐色的'
      : '';
  era.print(`${target_name()}${skin}肌肤被围裙包裹着……`);
});

// —— TRAIN_MESSAGE_A：仅 COM55 有分支；其余显式 no-op。 ——
//
// A55 分支的实现**不在这里**：#402 把放置 PLAY 的正文挪进了
// train-message.js 的公共射精链末支（TFLAG:0/1/18 那条
// IF/ELSEIF 链的最后一支，排在绝顶段之前；族分发在绝顶段之后跑，
// 同回合既落「放置 PLAY」又落绝顶时两处行序会颠倒）。注册保留为空实现，
// 让「缺失 = 族工单未完成 → 占位行」的语义对 55 保持精确。

train_message_a_family.register(55, async () => {});

for (const id of [50, 51, 52, 53, 54, 56, 57, 58, 59]) {
  train_message_a_family.register(id, async () => {});
}

// —— 分发族注册 ——

com_family.register(50, com50);
com_family.register(51, com51);
com_family.register(52, com52);
com_family.register(53, com53);
com_family.register(54, com54);
com_family.register(55, com55);
com_family.register(56, com56);
com_family.register(57, com57);
com_family.register(58, com58);
com_family.register(59, com59);

equip_com_family.register(53, equip_com53);
equip_com_family.register(54, equip_com54);
equip_com_family.register(57, equip_com57);
equip_com_family.register(58, equip_com58);
equip_com_family.register(59, equip_com59);


// —— COM218：生机灌注（魔王体力出口：固定耗魔王 2,000 体力，回目标 50% 最大体力与气力，每场限 2 次）——

const VITALITY_INFUSION_COST = 2000;
const VITALITY_INFUSION_LIMIT = 2;
const vitality_infusion_used = new Map();

function reset_vitality_infusion(cid) {
  if (cid === undefined || cid === null) {
    vitality_infusion_used.clear();
    return;
  }
  vitality_infusion_used.delete(Number(cid));
}

function get_vitality_infusion_used(cid) {
  return vitality_infusion_used.get(Number(cid)) || 0;
}

function able218() {
  const cid = target_id();
  if (cid <= 0) return deny('当前没有可灌注的目标');
  if ((passout_state.get(cid) || 0) > 0) return deny('对方正失神着');
  const used = get_vitality_infusion_used(cid);
  if (used >= VITALITY_INFUSION_LIMIT) {
    return deny(`本场调教已使用 ${VITALITY_INFUSION_LIMIT} 次生机灌注`);
  }
  const maou_hp = era.get('base:0:0') || 0;
  if (maou_hp < VITALITY_INFUSION_COST) {
    return deny(`魔王体力不足（需要 ${VITALITY_INFUSION_COST}，当前 ${maou_hp}）`);
  }
  const cur_hp = era.get(`base:${cid}:0`) || 0;
  const max_hp = era.get(`maxbase:${cid}:0`) || 0;
  const cur_wp = era.get(`base:${cid}:1`) || 0;
  const max_wp = era.get(`maxbase:${cid}:1`) || 0;
  if (cur_hp >= max_hp && cur_wp >= max_wp) {
    return deny('目标当前体力与气力已满');
  }
  return 1;
}

async function com218() {
  const cid = target_id();
  era.print('生机灌注');
  await train_message_b();

  const maou_hp = era.get('base:0:0') || 0;
  era.set('base:0:0', Math.max(0, maou_hp - VITALITY_INFUSION_COST));

  const cur_hp = era.get(`base:${cid}:0`) || 0;
  const max_hp = era.get(`maxbase:${cid}:0`) || 0;
  const cur_wp = era.get(`base:${cid}:1`) || 0;
  const max_wp = era.get(`maxbase:${cid}:1`) || 0;

  const target_hp = Math.min(max_hp, cur_hp + Math.floor(max_hp * 0.5));
  const target_wp = Math.min(max_wp, cur_wp + Math.floor(max_wp * 0.5));
  const hp_gain = Math.max(0, target_hp - cur_hp);
  const wp_gain = Math.max(0, target_wp - cur_wp);

  era.set(`base:${cid}:0`, target_hp);
  era.set(`base:${cid}:1`, target_wp);

  const next_used = get_vitality_infusion_used(cid) + 1;
  vitality_infusion_used.set(Number(cid), next_used);
  const remain = Math.max(0, VITALITY_INFUSION_LIMIT - next_used);

  era.print(
    `消耗魔王 ${VITALITY_INFUSION_COST} 点体力，${target_name()}回复了 +${hp_gain} 体力、+${wp_gain} 气力（本场剩余 ${remain}/${VITALITY_INFUSION_LIMIT} 次）。`,
  );
  return 1;
}

train_message_b_family.register(218, async () => {
  const cid = target_id();
  const t = target_name();
  const cur_hp = era.get(`base:${cid}:0`) || 0;
  const max_hp = era.get(`maxbase:${cid}:0`) || 1;
  const low_hp = cur_hp * 100 < max_hp * 35;
  const fallen =
    (era.get(`talent:${cid}:85`) || 0) !== 0 ||
    (era.get(`talent:${cid}:76`) || 0) !== 0 ||
    (era.get(`talent:${cid}:88`) || 0) !== 0;

  era.print(`你将掌心按在${t}的脊背与小腹间，引动体内充盈的魔王生机缓缓渡入。`);
  if (low_hp) {
    era.print(`原本几近脱力发软的${t}轻颤着长舒一口气，苍白的脸颊迅速泛回血色，涣散的眼神重新聚起焦距。`);
  } else if (fallen) {
    era.print(`温热的魔力顺着经脉流遍全身，${t}主动贴近你的掌心，呼吸渐稳，眼底重新浮出顺从与渴求。`);
  } else {
    era.print(`暖流散去四肢的酸乏，${t}紧绷的肩头微松，呼吸匀净下来，又有了继续承受下去的余力。`);
  }
});

train_message_a_family.register(218, async () => {});
com_family.register(218, com218);
com_able_family.register(218, able218);

module.exports = {
  able218,
  com218,
  get_vitality_infusion_used,
  reset_vitality_infusion,
  apply_aphrodisiac,
  bath_sources,
  clear_video_records,
  com50,
  com51,
  com52,
  com53,
  com54,
  com55,
  com56,
  com57,
  com58,
  com59,
  equip_com53,
  equip_com54,
  equip_com57,
  equip_com58,
  equip_com59,
  newlywed_sources,
  outdoor_sources,
  shame_sources,
  start_video,
  was_com52_drink_self,
};
