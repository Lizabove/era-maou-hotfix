/**
 * @file 调教中装备状态两段（show_equip_1 / show_equip_2）。
 *
 * 两段都读 TEQUIP/TFLAG（调教域的装备位），整行粉色（0xff1493）
 * ——ere 侧以片段 color 承载（chara-bars.js 与 page-train.js 同款）。
 *
 * #174 的归属勘误在这里兑现：这两段显示的
 * 是**调教装备**（TEQUIP）而不是装备域的武器/戒指（CONTEXT.md 的两套
 * 「装备」不同物，ADR-0007），所以它们归调教域、不归装备票。两个运行时占位
 * （page-train.js 的调用点）随那张工单换真身。
 *
 * 排版依据同 chara-info-abl-mark.js 文件头：命令名后的第一个空格是分隔符，
 * `PRINT  [野外PLAY中]` 对应输出一个前导空格。
 */

const era = require('#/era-electron');
const passout_state = require('#/system/train/passout-state');
const era_flag = require('#/era-utils/era-flag');
const { monster_name } = require('#/dungeon/monster-data');
const { chara_callname } = require('#/utils/callname-utils');
const { insertion_is_visible } = require('#/system/train/active-command-state');

/** 两段统一的粉色（0xff1493）→ 渲染层 CSS 色串 */
const EQUIP_COLOR = '#ff1493';

/** E:300 的读取缺省处理（monster_data 写入的怪物番号，monster-data.js） */
function e300() {
  return era.get('e:300') || 0;
}

/**
 * 纯只读收集特殊 PLAY 场景标签（供 show_equip_2 与 M3 现代 UI 共用）。
 * @param {number} cid 角色 ID
 * @returns {string[]}
 */
function collect_equip_2_tags(cid) {
  const t = (index) => era.get(`tequip:${cid}:${index}`) || 0;
  const tags = [];
  if (t(53)) {
    const remaining =
      10 +
      4 * (era.get(`cflag:${cid}:499`) || 0) -
      (era.get(`cflag:${cid}:491`) || 0) +
      1;
    tags.push(`摄影中(剩${remaining}次)`);
  }
  if (t(54)) tags.push('野外PLAY中');
  if (t(57)) tags.push('羞耻（大镜子）PLAY中');
  if (t(58)) tags.push('浴室PLAY中');
  if (t(59)) tags.push('新婚PLAY中');
  if (t(88)) tags.push(`驱使魔兽PLAY中（${monster_name(e300())}）`);
  if (t(89)) tags.push('兽奸PLAY中');
  if (t(90)) tags.push('触手召唤中');
  if (t(55)) tags.push('死斗场决斗中');
  return tags;
}

/**
 * show_equip_2：特殊 PLAY 状态的粉色一行。
 *
 * 九个位按既有顺序：53 摄影 / 54 野外 / 57 大镜子 / 58 浴室 / 59 新妻 /
 * 88 使役魔兽 / 89 兽奸 / 90 触手召唤 / 55 死斗场。
 *
 * @param {number} cid 角色 ID
 */
function show_equip_2(cid) {
  const t = (index) => era.get(`tequip:${cid}:${index}`) || 0;
  const line = [];
  const push = (text) => line.push({ content: text, color: EQUIP_COLOR });

  if (t(53)) {
    // 剩余次数 = 10 + 4 * CFLAG:499 - CFLAG:491 + 1
    const remaining =
      10 +
      4 * (era.get(`cflag:${cid}:499`) || 0) -
      (era.get(`cflag:${cid}:491`) || 0) +
      1;
    push(`[摄影中(剩${remaining}次)]`);
  }
  if (t(54)) push(' [野外PLAY中]');
  if (t(57)) push(' [羞耻（大镜子）PLAY中]');
  if (t(58)) push(' [浴室PLAY中]');
  if (t(59)) push(' [新婚PLAY中]');
  if (t(88)) {
    // 使役魔兽（名字经 monster_data 落进 E:300）
    push(' [驱使魔兽PLAY中（');
    line.push({ content: monster_name(e300()), color: EQUIP_COLOR });
    push('）]');
  }
  if (t(89)) push(' [兽奸PLAY中]');
  if (t(90)) push(' [触手召唤中]');
  if (t(55)) push(' [死斗场决斗中]');
  push(' '); // （两个空格减掉分隔符那 1 格）
  era.print(line);
}

/** show_equip_1 的「使用中」头行检查位（全部 OR 项） */
const EQUIP_1_HEAD_BITS = [
  6, 11, 13, 14, 15, 16, 17, 18, 19, 21, 22, 43, 44, 45, 46, 47, 48, 49, 98,
];

/**
 * 触手替换名（六组「位与 TEQUIP:90 同时成立用触手名，否则用常态名」）
 * ——位号 → [触手写法, 常态写法]。
 */
const EQUIP_1_PAIRS = [
  { bit: 11, tentacle: '[触手插入]', normal: '[蠕虫]' },
  { bit: 13, tentacle: '[触手肛门插入]', normal: '[肛门虫]' },
  { bit: 14, tentacle: '[触手蹂躏阴蒂]', normal: '[阴蒂夹]' },
  { bit: 15, tentacle: '[触手蹂躏乳头]', normal: '[乳头夹]' },
  { bit: 16, tentacle: '[触手榨乳]', normal: '[榨乳器]' },
  { bit: 17, tentacle: '[触手蹂躏阴茎]', normal: '[飞机杯]' },
  { bit: 44, tentacle: '[触手束缚]', normal: '[绳子束缚]' },
  { bit: 46, tentacle: '[触手灌肠]', normal: '[灌肠+肛门塞]' },
];

/** 单一写法的位（位测试组，顺序即输出顺序） */
const EQUIP_1_SINGLES = [
  { bit: 21, text: '[媚药效果发挥中]' },
  { bit: 22, text: '[利尿剂效果发挥中]' },
];
const EQUIP_1_TAIL_SINGLES = [
  { bit: 6, text: '[一有破绽就接吻]' },
  { bit: 98, text: '[触手口辱]' },
  { bit: 43, text: '[眼罩]' },
  { bit: 45, text: '[口塞]' },
  { bit: 18, text: '[淋浴]' },
  { bit: 19, text: '[肛珠]' },
  { bit: 49, text: '[肛门电极]' },
  { bit: 47, text: '[束缚衣]' },
  { bit: 146, text: '[尿道导管]' },
  { bit: 148, text: '[尿道振动棒]' },
  { bit: 158, text: '[被逆推中]' },
  { bit: 159, text: '[被二人逆推中]' },
  { bit: 163, text: '[鼻钩]' },
  { bit: 164, text: '[肛用振动棒]' },
  { bit: 165, text: '[肛塞]' },
];

const MUSCLE_RELAXANT_PARTS = [
  [0, '肛门'],
  [1, '尿道周边'],
  [2, '阴部'],
  [3, '子宫口'],
];

function strip_brackets(text) {
  return String(text || '').replace(/^\[|\]$/g, '');
}

/**
 * 纯只读收集调教中使用中道具/拘束/插入/失神标签（供 show_equip_1 与 M3 现代 UI 共用）。
 * @param {number} cid 角色 ID
 * @returns {string[]}
 */
function collect_equip_1_tags(cid) {
  const t = (index) => era.get(`tequip:${cid}:${index}`) || 0;
  const inserted = insertion_is_visible(cid);
  const passed_out = cid === era_flag.target && passout_state.get(cid) >= 1;
  const active =
    EQUIP_1_HEAD_BITS.some((bit) => t(bit) !== 0) ||
    EQUIP_1_TAIL_SINGLES.some(({ bit }) => t(bit) !== 0) ||
    t(168) !== 0 ||
    inserted ||
    passed_out;
  if (!active) {
    return [];
  }
  const tags = [];
  for (const { bit, text } of EQUIP_1_SINGLES) {
    if (t(bit)) tags.push(strip_brackets(text));
  }
  for (const { bit, tentacle, normal } of EQUIP_1_PAIRS) {
    if (t(bit) && t(90)) tags.push(strip_brackets(tentacle));
    else if (t(bit)) tags.push(strip_brackets(normal));
  }
  for (const { bit, text } of EQUIP_1_TAIL_SINGLES) {
    if (t(bit)) tags.push(strip_brackets(text));
  }
  for (const [bit, label] of MUSCLE_RELAXANT_PARTS) {
    if (t(168) & (1 << bit)) tags.push(`肌肉松弛剂效果：${label}`);
  }
  if (inserted) tags.push('插入中');
  if (passed_out) tags.push('失神中');
  return tags;
}

/**
 * show_equip_1：调教中使用中道具的粉色一行。
 *
 * 头行按本角色的装备、插入状态决定；失神旗仅属于当前 TARGET。
 *
 * @param {number} cid 角色 ID
 */
function show_equip_1(cid) {
  const t = (index) => era.get(`tequip:${cid}:${index}`) || 0;
  const tflag = (index) => era.get(`tflag:${index}`) || 0;
  const inserted = insertion_is_visible(cid);
  const passed_out = cid === era_flag.target && passout_state.get(cid) >= 1;
  const active =
    EQUIP_1_HEAD_BITS.some((bit) => t(bit) !== 0) ||
    EQUIP_1_TAIL_SINGLES.some(({ bit }) => t(bit) !== 0) ||
    t(168) !== 0 || inserted || passed_out;
  if (!active) {
    return; // 检查不成立：整段（含头行）都不出
  }

  const line = [];
  const push = (text) => line.push({ content: text, color: EQUIP_COLOR });
  // 头行在染色之前，是默认色；其后整段才是粉色
  line.push({ content: `使用中(${chara_callname(cid)}) ` });
  for (const { bit, text } of EQUIP_1_SINGLES) {
    if (t(bit)) push(` ${text}`);
  }
  for (const { bit, tentacle, normal } of EQUIP_1_PAIRS) {
    // 触手写法优先（TEQUIP:90 与位同时成立）
    if (t(bit) && t(90)) push(` ${tentacle}`);
    else if (t(bit)) push(` ${normal}`);
  }
  for (const { bit, text } of EQUIP_1_TAIL_SINGLES) {
    if (t(bit)) push(` ${text}`);
  }
  // 168 是本次调教期间持续的部位位掩码，库存已消耗不影响药效显示。
  for (const [bit, label] of MUSCLE_RELAXANT_PARTS) {
    if (t(168) & (1 << bit)) push(` [肌肉松弛剂效果：${label}]`);
  }
  // 不再用只覆盖部分体位、且跨角色共用的旧 TFLAG:60 近似。
  if (inserted) push(' [插入中]');
  // 失神中
  if (passed_out) push(' [失神中]');
  push(' '); // （两个空格减掉分隔符那 1 格）
  era.print(line);
}

module.exports = {
  EQUIP_COLOR,
  collect_equip_1_tags,
  collect_equip_2_tags,
  show_equip_1,
  show_equip_2,
};
