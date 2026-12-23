/**
 * @file 精饮绝顶：口内射精的连锁绝顶判定。
 *
 * 触发位：TFLAG:0 = 口で射精（本回合口内射精次数，奉仕系指令写——J12
 * 实现后游玩可达，此前仅测试可驱动）；TFLAG:29 = 绝顶强度
 * （ecst_check 写，已在库）；TFLAG:899 = 失神中（passout.js 写）——
 * 失神抑制精饮绝顶。FLAG:72 = 系统开关（与 FLAG:70 同样：**原版与移植都全树
 * 零写点 → 恒开**，检查照常读取 flag:72；原版权威文档
 * `資料\eramaouフラグまとめ.txt:181` 标为「精飲絶頂システムの無効化**(未稼働)**」
 * ——属原作未接线功能，不是移植缺口）。
 *
 * 变量语义：TALENT:47 = 喜欢精液；CFLAG:600 = 强制精饮绝顶累计回数；
 * TFLAG:110 = 喜欢精液获得旗（属主 event——写经 game.event 门面）；
 * EXP:8 = 精饮绝顶经验（属主 dungeon——写经 chara(cid).dungeon 门面）；
 * EX:13 = 精饮绝顶计数（ex 表，属主 train 直写）；ABL:32 = 精液中毒；
 * SOURCE:5/10/11/13 = 快乐否定 / 屈从 / 饮精 / 中毒源。
 *
 * 强制精饮绝顶句的代词取对象角色 she(cid)——按对象的性别显示他/她。
 */

const era = require('#/era-electron');
const passout_state = require('#/system/train/passout-state');
const era_flag = require('#/era-utils/era-flag');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');

const tal = (i) => era.get(`talent:${era_flag.target}:${i}`) || 0;
const abl32 = () => Math.floor(era.get(`abl:${era_flag.target}:32`) || 0);
const tflag = (i) => era.get(`tflag:${i}`) || 0;
/** 目标名的承载（#5 决议：无 savestr 通道，读 callname） */
const name_of = (id) => era.get(`callname:${id}:-1`) ?? '';

/** she：按对象性别取代词（男人→他，其余→她） */
function she(id) {
  return era.get(`talent:${id}:122`) || 0 ? '他' : '她';
}

/** 当前主动方（调教者/助手）是否拥有阴茎（扶她 121 或 男人 122） */
function ejaculator_has_penis() {
  const p = era_flag.player || 0;
  return (
    (era.get(`talent:${p}:121`) || 0) !== 0 ||
    (era.get(`talent:${p}:122`) || 0) !== 0
  );
}

/** 当前主动方称呼：助手调教时取助手名，否则取魔王称呼/你 */
function ejaculator_name() {
  const p = era_flag.player || 0;
  if (p > 0) {
    return era.get(`callname:${p}:-1`) || era.get(`callname:${p}:-2`) || '助手';
  }
  return (
    era.get('callname:0:-1') ||
    era.get('callname:0:-2') ||
    era.get('callname:0:0') ||
    '你'
  );
}

/** 整数乘小数后截断（TIMES 语义） */
const times = (v, m) => Math.floor(v * m);

/**
 * seiin_start：口内射精的连锁绝顶入口。
 * 喜欢精液（47）直行精饮绝顶；否则绝顶中（TFLAG:29 > 0）才查帕夫洛夫
 * 计数器。失神中（TFLAG:899）整体跳过。
 * @returns {Promise<void>}
 */
async function seiin_start() {
  if ((era.get('flag:72') || 0) === 1) {
    return; // 系统关闭（头注：全库零写点，恒开）
  }
  if (tflag(0) === 0 || passout_state.get() > 0 || !ejaculator_has_penis()) {
    return; // 未口内射精 / 失神中 / 主动方无阴茎
  }
  if (tal(47) && tflag(0) > 0) {
    await seiin_orgasm(); // 喜欢精液 → 直行
  } else if (tflag(0) > 0 && tflag(29) > 0) {
    await seiin_check(); // 绝顶中 → 查计数器
  }
}

/**
 * seiin_check：帕夫洛夫计数器的阈值计算。
 * 基础 50，按素质增减；算完交强制精饮绝顶。
 * @returns {Promise<void>}
 */
async function seiin_check() {
  // p = 阈值（向强制精饮绝顶显式传参，#214 A/S 同款结论）
  let p = 50;
  // 素质修正（+：刚强 13 / 保守 24 / 悲观 26 / 戒备森严 27 /
  // 压抑 32 / 反感污臭 62 / 否定快感 71；-：乐观 25 / 开放 33 /
  // 不怕污臭 61 / 接受快感 70 / 容易上瘾 72 / 倒错 80 / 淫乱 76 -20）
  if (tal(13) === 1) {
    p += 4;
  }
  if (tal(24) === 1) {
    p += 4;
  }
  if (tal(25) === 1) {
    p -= 2;
  }
  if (tal(26) === 1) {
    p += 2;
  }
  if (tal(27) === 1) {
    p += 5;
  }
  if (tal(32) === 1) {
    p += 4;
  }
  if (tal(33) === 1) {
    p -= 2;
  }
  if (tal(61) === 1) {
    p -= 2;
  }
  if (tal(62) === 1) {
    p += 2;
  }
  if (tal(70) === 1) {
    p -= 2;
  }
  if (tal(71) === 1) {
    p += 4;
  }
  if (tal(72) === 1) {
    p -= 5;
  }
  if (tal(80) === 1) {
    p -= 2;
  }
  if (tal(76) === 1) {
    p -= 20;
  }
  await seiin_compulsion_orgasm(p);
}

/**
 * seiin_orgasm：精饮绝顶本体。
 * @returns {Promise<void>}
 */
async function seiin_orgasm() {
  const cid = era_flag.target;
  // 计数：EX:13（train 直写）与 EXP:8（dungeon 门面）
  era.add(`ex:${cid}:13`, 1);
  chara(cid).dungeon.精饮绝顶经验 = chara(cid).dungeon.精饮绝顶经验 + 1;

  // 文案（TFLAG:0 == 2 = 连续两发）
  if (tflag(0) === 2) {
    era.print(`${name_of(cid)}精饮绝顶`);
    era.print('精饮绝顶经验+1');
    era.print('大量的精液把喉咙灌开了，');
    era.print(
      `${name_of(cid)}一边发出含糊不清的呻吟，一边颤抖着肩膀，达到绝顶高潮了……`,
    );
  } else {
    era.print(`${name_of(cid)}精饮绝顶`);
    era.print('精饮绝顶经验+1');
    era.print(`阴茎塞满了口腔，${name_of(cid)}只能发出含糊不清的声音，`);
    era.print('随着肩膀轻微的颤动，达到高潮了……');
  }

  // 源加成（基础 + 经验/精液中毒分档）
  era.set(`source:${cid}:10`, 2000); // 屈从
  era.set(`source:${cid}:11`, 5000); // 饮精
  era.set(`source:${cid}:13`, 10000); // 中毒
  if ((era.get(`exp:${cid}:8`) || 0) === 1) {
    era.set(`source:${cid}:13`, times(era.get(`source:${cid}:13`) || 0, 3.0));
  } else if (abl32() === 3) {
    era.set(`source:${cid}:13`, times(era.get(`source:${cid}:13`) || 0, 2.0));
  } else if (abl32() === 4) {
    for (const k of [10, 11, 13]) {
      era.set(
        `source:${cid}:${k}`,
        times(era.get(`source:${cid}:${k}`) || 0, 1.5),
      );
    }
  } else if (abl32() === 5) {
    for (const k of [10, 11]) {
      era.set(
        `source:${cid}:${k}`,
        times(era.get(`source:${cid}:${k}`) || 0, 2.0),
      );
    }
  }
}

/**
 * seiin_compulsion_orgasm：强制精饮绝顶（帕夫洛夫计数器）。
 * @param {number} p 阈值（seiin_check 算出）
 * @returns {Promise<void>}
 */
async function seiin_compulsion_orgasm(p) {
  const cid = era_flag.target;
  era.add(`cflag:${cid}:600`, 1); // 计数器 +1

  const count = era.get(`cflag:${cid}:600`) || 0;
  if (count >= p) {
    // 达阈值 → 喜欢精液获得旗（属主 event 走门面）
    era.print('强制精饮绝顶');
    era.print(`${name_of(cid)}彻底地把精液的味道记住了……`);
    game.event.精爱味觉 = 1; // TFLAG:110 = 1
  } else if (count === 1) {
    // 初回（附带异常经验）
    era.print('强制精饮绝顶');
    era.print(`${name_of(cid)}将${ejaculator_name()}射出的精液尽力喝下去了，`);
    era.print('通过持续不断的刺激，');
    era.print(`强制地让${she(cid)}去了……`);
    era.print('异常经验+1');
    chara(cid).dungeon.异常经验 = chara(cid).dungeon.异常经验 + 1;
  } else {
    // 以降（同文无等待）
    era.print('强制精饮绝顶');
    era.print(`${name_of(cid)}将${ejaculator_name()}射出的精液尽力喝下去了，`);
    era.print('通过持续不断的刺激，');
    era.print(`强制地让${she(cid)}去了……`);
  }

  // 达阈值且精液中毒未满 3 → 直接抬到 Lv3
  if (count >= p) {
    if (abl32() < 3) {
      era.print(`${name_of(cid)}的精液中毒达到Lv3了`);
      era.set(`abl:${cid}:32`, 3); // 属主 train
    }
  }

  // 源加成
  era.set(`source:${cid}:13`, 1000);
  if (count === 1) {
    era.set(`source:${cid}:13`, times(era.get(`source:${cid}:13`) || 0, 1.5));
  } else if (count === p) {
    era.set(`source:${cid}:5`, 1000); // 快乐否定
  }
}

module.exports = { seiin_start };
