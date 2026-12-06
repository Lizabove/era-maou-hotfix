/**
 * @file 自动调教系统（comN_auto 一族与自动调教随机表）。
 *
 */

const era = require('#/era-electron');
const { karma } = require('#/chara/chara-stats');
const era_flag = require('#/era-utils/era-flag');
const { chara_callname } = require('#/utils/callname-utils');
const { clothtype_text } = require('#/page/page-clothtype');
const { juel_check_main } = require('#/system/train/juel-check');
const { auto_ablup } = require('#/system/train/ablup');
const { chara } = require('#/facade/chara');
/** 本文件预留的调用名（空：#467 起 AUTO_ABLUP 已接真身） */

/**
 * LOSEBASE → `deltabase:${cid}:${i}` 的负向累加（全项目同款写法，见
 * system/train/com-caress.js 等）。#508 订正：原写 `era.add('losebase:0', v)`
 * 在真引擎上落 `key error in getter/setter! key (losebase:0)` 且写不落——
 * EraElectron 没有 losebase 表（app.asar 寻址层，engine-bundle 探针实证），
 * 夹具对未知二段族照收，故此前测试看不出来。
 * @param {number} cid
 * @param {number} i LOSEBASE 下标（0 体力 / 1 气力）
 * @param {number} v 损耗量（正数＝损耗量）
 * @returns {unknown} era.add 的返回值
 */
const lose = (cid, i, v) => era.add(`deltabase:${cid}:${i}`, -v);

/**
 * 获取角色称呼（callname:${id}:-1）
 * @param {number} cid
 * @returns {string}
 */
function chara_name(cid) {
  return chara_callname(cid);
}

/**
 * before_autotrain：自动调教前的重置
 *
 * `SOURCE:LOCAL = 0` / `UP:LOCAL = 0` 的单下标写法在旧引擎里就是
 * 「当前 TARGET 的那一格」（角色变量 + 单下标 = TARGET）。#508 订正：
 * 原写 `era.set('source:${local}', 0)` 是二段寻址——引擎对角色桶表
 * （source/palam/base/… 非 tflag 族）的二段写入**静默忽略**（app.asar
 * 寻址层，engine-bundle 探针实证：`set source:1 = 42` 返回桶对象、不落值），
 * 所以这条重置在真机上一直没生效。改按 3 段写 TARGET 那一格；
 * TARGET 未指（< 0）时无格可清，跳过——与下面 delta 的同款检查。
 */
function before_autotrain() {
  const target = era_flag.target;
  if (target >= 0) {
    for (let local = 0; local < 22; local += 1) {
      era.set(`source:${target}:${local}`, 0);
    }
    for (let local = 0; local < 22; local += 1) {
      era.set(`delta:${target}:${local}`, 0);
    }
  }
  return 0;
}

/**
 * format_autotrain：自动调教初始化格式化
 */
function format_autotrain() {
  const target = era_flag.target;
  const assi = era_flag.assi;

  chara(0).train.射精槽 = 0;
  chara(target).train.射精槽 = 0;
  if (assi >= 0) {
    chara(assi).train.射精槽 = 0;
  }
  chara(target).train.母乳槽 = 0;
  chara(0).train.触手射精槽 = 0;

  // LOSEBASE:0/1 = 0（损耗槽归零；deltabase 是负值通道）
  era.set(`deltabase:${target}:0`, 0);
  era.set(`deltabase:${target}:1`, 0);

  for (let i = 0; i < 200; i += 1) {
    era.set(`tflag:${i}`, 0);
  }

  for (let local = 0; local < 22; local += 1) {
    era.set(`palam:${target}:${local}`, 0);
  }

  before_autotrain();

  if (era.get(`talent:${target}:271`)) {
    chara(target).train.润滑 = 3000;
    chara(target).train.欲情 = 3000;
  }

  const { game } = require('#/facade/game');
  game.train.死斗场收入 = 0;
  return 0;
}

/**
 * after_autotrain：自动调教后处理
 * @param {number} target
 */
async function after_autotrain(target) {
  // 善恶值增减
  if (era.get(`ex:${target}:1`)) {
    era.print('（私处绝顶导致善良值下降：-1）');
    await era.waitAnyKey();
    karma(target, -1);
  }
  if (era.get(`ex:${target}:2`)) {
    era.print('（肛门绝顶导致善良值下降：-2）');
    await era.waitAnyKey();
    karma(target, -2);
  }

  // 常时发情
  if ((era.get('flag:75') || 0) === 0 && !era.get(`talent:${target}:271`)) {
    const palam3 = era.get(`palam:${target}:3`) || 0;
    if (palam3 >= 10000) {
      chara(target).train.蓄积润滑 += Math.floor(palam3 / 10000);
    } else {
      chara(target).train.蓄积润滑 = 0;
    }

    const palam5 = era.get(`palam:${target}:5`) || 0;
    if (palam5 >= 10000) {
      chara(target).train.蓄积欲情 += Math.floor(palam5 / 10000);
    } else {
      chara(target).train.蓄积欲情 = 0;
    }
  }

  era.set(`gotjuel:${target}:100`, 0);
  era.add(`cflag:${target}:667`, era.get(`cflag:${target}:666`) || 0);

  juel_check_main(target);
  await era.waitAnyKey();

  // FLAG:5 第 35 位超出 JS 位运算的 32 位范围（1 << 35 回绕成 8、实读第 3
  // 位），按 64 位除法取位；第 35 位 = 设定 [20]「自动提升角色能力」
  if (Math.floor((era.get('flag:5') || 0) / 2 ** 35) % 2 === 1) {
    await auto_ablup(); // SIF GETBIT(FLAG:5,35) → CALL AUTO_ABLUP
  }

  if ((era.get(`cflag:${target}:667`) || 0) > 50) {
    era.set(`cflag:${target}:667`, 50);
  }

  return 0;
}

/**
 * autotrain：全角色自动调教遍历
 */
async function autotrain() {
  const keep_target = era_flag.target;
  const keep_assi = era_flag.assi;
  era_flag.player = 0;
  era_flag.assi = -1;

  const characters = era.getAllCharacters();
  for (let i = 0; i < characters.length; i += 1) {
    const target = characters[i];
    era_flag.target = target;

    if ((era.get(`cflag:${target}:666`) || 0) === 0) {
      continue;
    }

    const cloth_str = clothtype_text(target);
    era.print(`【${cloth_str}】`);
    era.print(`${chara_name(target)}的调教结果`);

    await after_autotrain(target);

    if ((era.get('flag:5') || 0) & (1 << 9)) {
      await era.waitAnyKey();
    } else {
      await era.waitAnyKey();
    }
  }

  era_flag.target = keep_target;
  era_flag.assi = keep_assi;
  return 0;
}

/**
 * com0_auto：爱抚自动调教
 */
function com0_auto() {
  const target = era_flag.target;
  era.print('≪摸来摸去≫');

  lose(target, 0, 1);
  lose(target, 1, 5);

  let source0 = 0;
  let source17 = 0;
  let source3 = 0;
  const source4 = 60;
  const source8 = 30;
  const source12 = 100;

  const abl0 = era.get(`abl:${target}:0`) || 0; // C感觉
  if (abl0 === 0) {
    source0 = 20;
    source3 = 25;
  } else if (abl0 === 1) {
    source0 = 100;
    source3 = 50;
  } else if (abl0 === 2) {
    source0 = 500;
    source3 = 80;
  } else if (abl0 === 3) {
    source0 = 1200;
    source3 = 100;
  } else if (abl0 === 4) {
    source0 = 2000;
    source3 = 115;
  } else {
    source0 = 2800;
    source3 = 125;
  }

  const abl1 = era.get(`abl:${target}:1`) || 0; // B感觉
  if (abl1 === 0) {
    source17 = 15;
    source3 += 25;
  } else if (abl1 === 1) {
    source17 = 50;
    source3 += 50;
  } else if (abl1 === 2) {
    source17 = 300;
    source3 += 80;
  } else if (abl1 === 3) {
    source17 = 700;
    source3 += 100;
  } else if (abl1 === 4) {
    source17 = 1100;
    source3 += 115;
  } else {
    source17 = 1600;
    source3 += 125;
  }

  const abl6 = era.get(`abl:${target}:6`) || 0;
  const source21 = [30, 80, 250, 600, 1000, 1500][Math.min(abl6, 5)] || 30;
  era.add(`source:${target}:21`, source21);
  chara(target).train.阴核快感 = source0;
  chara(target).train.乳房快感 = source17;
  chara(target).train.情爱 = source3;
  chara(target).train.性行为 = source4;
  chara(target).train.不洁 = source8;
  chara(target).train.露出 = source12;

  chara(target).train.自动调教 += 1;
  return 1;
}

/**
 * com3_auto：自慰自动调教
 */
function com3_auto() {
  const target = era_flag.target;
  era.print('≪自慰≫');

  lose(target, 0, 5);
  lose(target, 1, 50);
  chara(target).train.逃离 = 400;
  let source0 = 0;
  let source12 = 0;
  let source13 = 0;
  const abl0 = era.get(`abl:${target}:0`) || 0;
  if (abl0 === 0) {
    source0 = 15;
    source12 = 2000;
    source13 = 500;
  } else if (abl0 === 1) {
    source0 = 50;
    source12 = 2300;
    source13 = 800;
  } else if (abl0 === 2) {
    source0 = 300;
    source12 = 2600;
    source13 = 1200;
  } else if (abl0 === 3) {
    source0 = 700;
    source12 = 2900;
    source13 = 1900;
  } else if (abl0 === 4) {
    source0 = 1100;
    source12 = 3200;
    source13 = 2500;
  } else {
    source0 = 1600;
    source12 = 3500;
    source13 = 3000;
  }

  let source17 = 0;
  const abl1 = era.get(`abl:${target}:1`) || 0;
  if (abl1 === 0) source17 = 15;
  else if (abl1 === 1) source17 = 50;
  else if (abl1 === 2) source17 = 300;
  else if (abl1 === 3) source17 = 700;
  else if (abl1 === 4) source17 = 1100;
  else source17 = 1600;

  let source1 = 0;
  let source2 = 0;
  let source4 = 0;

  const abl12 = era.get(`abl:${target}:12`) || 0; // 技巧
  let tech_mult = 1.0;
  if (abl12 === 0) {
    source4 = 100;
    tech_mult = 0.3;
  } else if (abl12 === 1) {
    source4 = 160;
    tech_mult = 0.7;
  } else if (abl12 === 2) {
    source4 = 220;
    tech_mult = 1.0;
  } else if (abl12 === 3) {
    source4 = 280;
    tech_mult = 1.2;
  } else if (abl12 === 4) {
    source4 = 340;
    tech_mult = 1.4;
  } else {
    source4 = 400;
    tech_mult = 1.6;
  }
  source0 = Math.floor(source0 * tech_mult);
  source17 = Math.floor(source17 * tech_mult);
  source1 = Math.floor(source1 * tech_mult);
  source2 = Math.floor(source2 * tech_mult);

  const abl31 = era.get(`abl:${target}:31`) || 0; // 自慰中毒
  let source7 = 0;
  let addict_mult = 1.0;
  let addict_mult_12 = 1.0;
  if (abl31 === 0) {
    source7 = 0;
    addict_mult = 1.0;
    addict_mult_12 = 1.0;
  } else if (abl31 === 1) {
    source7 = 100;
    addict_mult = 1.1;
    addict_mult_12 = 1.1;
  } else if (abl31 === 2) {
    source7 = 300;
    addict_mult = 1.2;
    addict_mult_12 = 1.2;
  } else if (abl31 === 3) {
    source7 = 800;
    addict_mult = 1.3;
    addict_mult_12 = 1.3;
  } else if (abl31 === 4) {
    source7 = 1500;
    addict_mult = 1.5;
    addict_mult_12 = 1.5;
  } else {
    source7 = 2500;
    addict_mult = 1.7;
    addict_mult_12 = 1.5;
  }
  source0 = Math.floor(source0 * addict_mult);
  source17 = Math.floor(source17 * addict_mult);
  source1 = Math.floor(source1 * addict_mult_12);
  source2 = Math.floor(source2 * addict_mult_12);

  if (
    !era.get(`talent:${target}:125`) &&
    (era.get(`talent:${target}:310`) || 0) <= 20
  ) {
    source12 = Math.floor(source12 * 2.0);
  }

  chara(target).train.阴核快感 = source0;
  chara(target).train.私处快感 = source1;
  chara(target).train.肛门快感 = source2;
  chara(target).train.性行为 = source4;
  chara(target).train.成瘾追加 = source7;
  chara(target).train.露出 = source12;
  chara(target).train.屈从 = source13;
  chara(target).train.乳房快感 = source17;

  chara(target).dungeon.自慰经验 += 1;
  era.print('自慰经验+1');

  chara(target).train.自动调教 += 1;
  return 1;
}

/**
 * com13_auto：肛门虫自动调教
 */
function com13_auto() {
  const target = era_flag.target;
  if ((era.get(`base:${target}:0`) || 0) < 500) return 0;
  if ((era.get(`base:${target}:1`) || 0) < 300) return 0;

  if (era.get(`tequip:${target}:90`)) {
    era.print('<肛门触手插入中>');
  } else {
    era.print('<肛门虫插入中>');
  }

  lose(target, 0, 10);
  lose(target, 1, 30);
  chara(target).train.逃离 = 200;
  let local0 = 0;
  let local1 = 0;
  let local2 = 0;

  const abl3 = era.get(`abl:${target}:3`) || 0; // A感觉
  if (abl3 === 0) {
    local0 = 40;
    local1 = 300;
  } else if (abl3 === 1) {
    local0 = 120;
    local1 = 800;
  } else if (abl3 === 2) {
    local0 = 300;
    local1 = 1400;
  } else if (abl3 === 3) {
    local0 = 500;
    local1 = 1800;
  } else if (abl3 === 4) {
    local0 = 650;
    local1 = 2100;
  } else {
    local0 = 850;
    local1 = 2400;
  }

  const exp1 = era.get(`exp:${target}:1`) || 0; // A经验
  if (exp1 < 1) {
    local0 = Math.floor(local0 * 0.5);
    local2 = 2000;
  } else if (exp1 < 4) {
    local0 = Math.floor(local0 * 1.0);
    local2 = 300;
  } else if (exp1 < 20) {
    local0 = Math.floor(local0 * 1.1);
    local2 = 50;
  } else if (exp1 < 50) {
    local0 = Math.floor(local0 * 1.2);
    local2 = 10;
  } else if (exp1 < 200) {
    local0 = Math.floor(local0 * 1.4);
    local2 = 0;
  } else {
    local0 = Math.floor(local0 * 1.6);
    local2 = 0;
  }

  const palam3 = era.get(`palam:${target}:3`) || 0; // 润滑
  if (palam3 < 100) {
    local0 = Math.floor(local0 * 0.4);
    local2 += 800;
  } else if (palam3 < 500) {
    local0 = Math.floor(local0 * 0.8);
    local2 += 500;
  } else if (palam3 < 3000) {
    local0 = Math.floor(local0 * 1.0);
    local2 += 300;
  } else if (palam3 < 10000) {
    local0 = Math.floor(local0 * 1.4);
    local2 += 120;
  } else {
    local0 = Math.floor(local0 * 1.8);
    local2 += 100;
  }

  const palam5 = era.get(`palam:${target}:5`) || 0; // 欲情
  if (palam5 < 100) local0 = Math.floor(local0 * 0.8);
  else if (palam5 < 500) local0 = Math.floor(local0 * 0.9);
  else if (palam5 < 3000) local0 = Math.floor(local0 * 1.0);
  else if (palam5 < 10000) local0 = Math.floor(local0 * 1.1);
  else local0 = Math.floor(local0 * 1.2);

  const abl10 = era.get(`abl:${target}:10`) || 0; // 顺从
  let source14 = 200;
  if (abl10 === 0) {
    local0 = Math.floor(local0 * 0.8);
    source14 = Math.floor(source14 * 2.0);
  } else if (abl10 === 1) {
    local0 = Math.floor(local0 * 0.9);
    source14 = Math.floor(source14 * 1.5);
  } else if (abl10 === 2) {
    source14 = Math.floor(source14 * 1.0);
  } else if (abl10 === 3) {
    source14 = Math.floor(source14 * 0.8);
  } else if (abl10 === 4) {
    source14 = Math.floor(source14 * 0.6);
  } else {
    source14 = Math.floor(source14 * 0.3);
  }

  if (era.get(`talent:${target}:99`)) local2 = Math.floor(local2 * 0.8); // 魁梧
  if (era.get(`talent:${target}:100`)) local2 = Math.floor(local2 * 2.0); // 娇小体型

  let source6 = local2;
  if (era.get(`talent:${target}:135`)) source6 = Math.floor(source6 * 2.0); // 未成熟

  let source13 = local1;
  if (era.get(`talent:${target}:105`)) {
    // A敏感
    source6 = Math.floor(source6 * 1.5);
    source13 = Math.floor(source13 * 1.5);
    source14 = Math.floor(source14 * 1.5);
  } else if (era.get(`talent:${target}:106`)) {
    // A迟钝
    source6 = Math.floor(source6 * 0.6);
    source13 = Math.floor(source13 * 0.6);
    source14 = Math.floor(source14 * 0.6);
  }

  chara(target).train.肛门快感 += local0;
  chara(target).train.屈从 += source13;
  chara(target).train.疼痛 += source6;
  chara(target).train.逃离 = source14;

  if (era.get(`talent:${target}:0`) && era.get(`talent:${target}:30`)) {
    chara(target).train.屈从 = Math.floor(chara(target).train.屈从 * 0.8);
    chara(target).train.逃离 = Math.floor(chara(target).train.逃离 * 0.5);
  }

  let exp1_add = 0;
  if (abl3 <= 1) exp1_add += 1;
  else if (abl3 <= 4) exp1_add += 2;
  else if (abl3 <= 7) exp1_add += 3;
  else exp1_add += 4;

  chara(target).dungeon.肛门经验 += exp1_add;
  era.print(`肛门经验+${exp1_add}`);

  chara(target).train.自动调教 += 1;
  return 1;
}

/**
 * com50_auto：润滑液自动调教
 */
function com50_auto() {
  const target = era_flag.target;
  era.print('≪粘液≫');

  lose(target, 0, 0);
  lose(target, 1, 0);

  chara(target).train.液体追加 = 10000;
  chara(target).train.露出 = 300;

  chara(target).train.自动调教 += 1;
  return 1;
}

/**
 * com63_auto：磨镜自动调教
 */
function com63_auto() {
  const target = era_flag.target;
  era.print(`${chara_name(target)}和妓女用阴唇相互摩擦着……`);

  lose(target, 1, 30);
  lose(target, 1, 90);

  let source12 = 250;
  let source13 = 400;
  let source14 = 300;

  const abl10 = era.get(`abl:${target}:10`) || 0; // 顺从
  let source11 = 0;
  if (abl10 === 0) source11 = 200;
  else if (abl10 === 1) source11 = 120;
  else if (abl10 === 2) source11 = 60;
  else if (abl10 === 3) source11 = 20;
  else source11 = 0;

  let source0 = 0;
  let source4 = 0;
  let source5 = 0;
  const abl0 = era.get(`abl:${target}:0`) || 0; // C感觉
  if (abl0 === 0) {
    source0 = 20;
    source4 = 0;
    source5 = 0;
    source13 = 20;
    source12 = Math.floor(source12 * 0.8);
  } else if (abl0 === 1) {
    source0 = 80;
    source4 = 10;
    source5 = 50;
    source13 = 20;
    source12 = Math.floor(source12 * 0.9);
  } else if (abl0 === 2) {
    source0 = 350;
    source4 = 50;
    source5 = 100;
    source13 = 20;
    source12 = Math.floor(source12 * 1.0);
  } else if (abl0 === 3) {
    source0 = 750;
    source4 = 100;
    source5 = 300;
    source13 = 20;
    source12 = Math.floor(source12 * 1.1);
  } else if (abl0 === 4) {
    source0 = 1200;
    source4 = 700;
    source5 = 600;
    source13 = 20;
    source12 = Math.floor(source12 * 1.2);
  } else {
    source0 = 1750;
    source4 = 2000;
    source5 = 1000;
    source13 = 20;
    source12 = Math.floor(source12 * 1.3);
  }

  // 技巧乘算
  const abl12 = era.get(`abl:${target}:12`) || 0;
  if (abl12 >= 0) {
    source4 = Math.floor(source4 * 1.0);
    source5 = Math.floor(source5 * 0.6);
    source13 = Math.floor(source13 * 0.5);
  }

  // 侍奉精神乘算
  const abl16 = era.get(`abl:${target}:16`) || 0;
  if (abl16 === 0) source5 = Math.floor(source5 * 0.5);
  else if (abl16 === 1) source5 = Math.floor(source5 * 1.0);
  else if (abl16 === 2) source5 = Math.floor(source5 * 1.2);
  else if (abl16 === 3) source5 = Math.floor(source5 * 1.4);
  else if (abl16 === 4) source5 = Math.floor(source5 * 1.7);
  else source5 = Math.floor(source5 * 2.0);

  chara(target).train.阴核快感 = source0;
  chara(target).train.性行为 = source4;
  chara(target).train.达成感 = source5;
  chara(target).train.欲情追加 = source11;
  chara(target).train.露出 = source12;
  chara(target).train.屈从 = source13;
  chara(target).train.逃离 = source14;
  const abl6_63 = era.get(`abl:${target}:6`) || 0;
  const source21_63 = [200, 450, 800, 1300, 1900, 2600][Math.min(abl6_63, 5)] || 200;
  era.add(`source:${target}:21`, source21_63);

  chara(target).train.自动调教 += 1;
  return 1;
}

/**
 * rand_autotrain：自动调教随机表（β）
 * 只有 TURNS = RAND:5 等未完工空壳，保持原样并返回 0。
 * @returns {number} 0
 */
function rand_autotrain() {
  return 0;
}

module.exports = {
  after_autotrain,
  autotrain,
  before_autotrain,
  com0_auto,
  com3_auto,
  com13_auto,
  com50_auto,
  com63_auto,
  format_autotrain,
  rand_autotrain,
};
