/**
 * @file 秘密实验室现代壳层载荷构建与单页受试者锁定动作分发（v1.0.7）。
 *
 * 职责：
 *  1. 构建 `LaboStage.vue` 所需的完整结构化数据（左侧受试者工作台 + 5 页签卡片 + 内联抽屉）。
 *  2. 处理现代壳层的整型加速器（1000000+ 切人 / 2000000+ 直执 / 3000000+ 参数化抽屉）。
 *  3. 融合 `train-accelerator.js` 的洗脑手术、部位敏化、素质催化与闭关队列，
 *     并新增 12 项对标新版角色状态页的改造与调律功能。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const { char_size_generate } = require('#/chara/chara-body');
const { missing_first_partners, supplement_first_partner } = require('#/chara/chara-custom2');
const {
  n_breast_grow,
  n_breast_reverse,
  child_care_change_nurse,
} = require('#/chara/chara-pregnancy');
const { get_look_info, KIND } = require('#/chara/look-info');
const { resolve_talent_conflicts } = require('#/chara/chara-make-inherit');
const { has_maou_talent } = require('#/chara/maou-sovereign-talent');
const { weapon_restore } = require('#/system/equip/weapon-restore');
const { KARMA_BANDS } = require('#/page/components/chara-data');
const { get_hero_name_color } = require('#/utils/hero-rarity');
const { roster_numbers, sort_by_number } = require('#/chara/chara-portcflag');
const { chara_callname, chara_name } = require('#/utils/callname-utils');
const {
  ACCEL_AWAKEN_TALENTS,
  RESIST_TALENTS_TO_STRIP,
  SENSITIVITY_PARTS,
  get_brainwash_status,
  add_brainwash_erosion,
  apply_brainwash_stat_toll,
  get_retreat_state,
  open_mentor_patrol_submenu,
  open_mentor_retreat_submenu,
} = require('#/system/train-accelerator');

const MASTER = 0;

/** 加速器分段常量（避开预设 ID 与 100000 起步的后代 ID） */
const ACC_SUBJECT_BASE = 1000000;
const ACC_DIRECT_BASE = 2000000;
const ACC_PARAM_BASE = 3000000;

/** 阳具/形态显示名 */
const FUTANARI_SHAPES = ['普通', '巨根', '短小包茎', '包茎', '马阴茎'];

/** 16 种发色（对应 look-info HAIR_COLOR_ALT_MAP） */
const HAIR_COLOR_OPTIONS = [
  { id: 1, label: '金色' },
  { id: 2, label: '栗色' },
  { id: 3, label: '黑色' },
  { id: 4, label: '红色' },
  { id: 5, label: '银色' },
  { id: 6, label: '蓝色' },
  { id: 7, label: '绿色' },
  { id: 8, label: '紫色' },
  { id: 9, label: '白色' },
  { id: 10, label: '暗金色' },
  { id: 11, label: '粉色' },
  { id: 12, label: '亚麻色' },
  { id: 13, label: '水蓝色' },
  { id: 14, label: '薰衣草紫' },
  { id: 15, label: '酒红色' },
  { id: 16, label: '茶褐色' },
];

/** 肤色选项 */
const SKIN_COLOR_OPTIONS = [
  { id: 0, label: '普通肌肤' },
  { id: 1, label: '白皙' },
  { id: 2, label: '褐色肌肤' },
];

/** 14 种瞳色（对应 look-info EYE_COLOR_MAP） */
const EYE_COLOR_OPTIONS = [
  { id: 1, label: '蓝色' },
  { id: 2, label: '棕色' },
  { id: 3, label: '灰色' },
  { id: 4, label: '金色' },
  { id: 5, label: '红色' },
  { id: 6, label: '黑色' },
  { id: 7, label: '紫晶色' },
  { id: 8, label: '翠绿色' },
  { id: 9, label: '琥珀色' },
  { id: 10, label: '绯红色' },
  { id: 11, label: '银灰色' },
  { id: 12, label: '冰蓝色' },
  { id: 13, label: '玫瑰粉' },
  { id: 14, label: '异色瞳' },
];

/** 发质/卷度（talent:301） */
const HAIR_STATE_OPTIONS = [
  { id: 1, label: '直发' },
  { id: 2, label: '卷发' },
  { id: 3, label: '内卷发' },
  { id: 4, label: '外卷发' },
  { id: 5, label: '天然卷' },
  { id: 6, label: '大波浪' },
];

/** 发长（talent:302） */
const HAIR_LENGTH_OPTIONS = [
  { id: 50, label: '短发' },
  { id: 150, label: '中长发' },
  { id: 250, label: '长发' },
];

/** 刘海修剪（talent:303） */
const HAIR_CUT_OPTIONS = [
  { id: 1, label: '基本剪法' },
  { id: 2, label: '齐剪' },
  { id: 3, label: '层剪' },
  { id: 4, label: '碎发' },
  { id: 5, label: '斜刘海' },
  { id: 6, label: '遮眉长刘海' },
  { id: 7, label: '空气刘海' },
];

/** 发型（talent:304） */
const HAIR_STYLE_OPTIONS = [
  { id: 1, label: '自然' },
  { id: 2, label: '中分' },
  { id: 3, label: '不均分' },
  { id: 4, label: '长束发' },
  { id: 5, label: '马尾' },
  { id: 6, label: '侧马尾' },
  { id: 7, label: '垂发辫' },
  { id: 8, label: '双马尾' },
  { id: 9, label: '丸子头' },
  { id: 10, label: '双丸子头' },
  { id: 11, label: '麻花辫' },
  { id: 12, label: '双麻花辫' },
  { id: 13, label: '姬发式' },
  { id: 14, label: '波波头' },
  { id: 15, label: '半扎发' },
  { id: 16, label: '盘发' },
  { id: 17, label: '低马尾' },
  { id: 18, label: '蓬松短发' },
  { id: 19, label: '卷马尾' },
  { id: 20, label: '披肩长发' },
];

/** 体型（talent:308） */
const BODY_OPTIONS = [
  { id: 50, label: '纤细' },
  { id: 150, label: '标准' },
  { id: 250, label: '丰满' },
];

/** 眼型（talent:305） */
const EYES_OPTIONS = [
  { id: 1, label: '细长眼' },
  { id: 2, label: '大眼' },
  { id: 3, label: '深邃眼' },
  { id: 4, label: '吊眼' },
  { id: 5, label: '水汪汪眼' },
  { id: 6, label: '标准眼' },
  { id: 7, label: '三白眼' },
  { id: 8, label: '下垂眼' },
  { id: 9, label: '杏眼' },
  { id: 10, label: '狐狸眼' },
  { id: 11, label: '猫眼' },
  { id: 12, label: '清冷凤眼' },
  { id: 13, label: '温柔圆眼' },
  { id: 14, label: '凛然锐眼' },
];

/** 唇形（talent:307） */
const LIPS_OPTIONS = [
  { id: 1, label: '肉感的' },
  { id: 2, label: '薄的' },
  { id: 3, label: '丰润的' },
  { id: 4, label: '标准' },
  { id: 5, label: '樱瓣般娇嫩' },
  { id: 6, label: '涂着诱人唇彩' },
  { id: 7, label: '棱角分明' },
  { id: 8, label: '水润微启' },
];

/** 细节特征 A（talent:309） */
const DETAIL_A_OPTIONS = [
  { id: 1, label: '粉红色' },
  { id: 2, label: '褐色' },
  { id: 3, label: '标准' },
  { id: 4, label: '凹陷' },
  { id: 5, label: '樱桃般立挺' },
  { id: 6, label: '小巧敏感' },
];

/** 细节特征 B（talent:310/311/125 造型与恢复） */
const DETAIL_B_OPTIONS = [
  { id: 1, label: '完全光滑（白虎）' },
  { id: 2, label: '精致修剪（稀疏）' },
  { id: 3, label: '自然标准' },
  { id: 4, label: '自然丰茂' },
];

/** 精选魅力点（talent:312，取高辨识度 16 项 + 随机刷新） */
const CHARM_OPTIONS = [
  { id: 1, label: '细腻肌肤' },
  { id: 2, label: '眼角' },
  { id: 5, label: '泪痣' },
  { id: 6, label: '锁骨' },
  { id: 9, label: '纤细手指' },
  { id: 10, label: '颈项' },
  { id: 12, label: '柔韧腰肢' },
  { id: 15, label: '修长美腿' },
  { id: 18, label: '耳垂' },
  { id: 20, label: '后背线条' },
  { id: 24, label: '脚踝' },
  { id: 28, label: '虎牙' },
  { id: 32, label: '酒窝' },
  { id: 36, label: '睫毛' },
  { id: 40, label: '发香' },
  { id: 45, label: '声线' },
];

/** 精选小癖好（talent:313） */
const HABIT_OPTIONS = [
  { id: 1, label: '舔嘴唇' },
  { id: 2, label: '往后看' },
  { id: 3, label: '摸头发' },
  { id: 5, label: '抱手臂' },
  { id: 6, label: '手指交握' },
  { id: 9, label: '轻咬指尖' },
  { id: 12, label: '歪头思考' },
  { id: 15, label: '整理衣领' },
  { id: 18, label: '轻哼小调' },
  { id: 22, label: '眨眼停顿' },
  { id: 26, label: '抚摸耳垂' },
  { id: 30, label: '凝视对方眼睛' },
];

/** 常识篡改【日常】（talent:283） */
const CS_DAILY_OPTIONS = [
  { id: 1, label: '服侍乞丐' },
  { id: 2, label: '野外露出' },
  { id: 3, label: '痴态公开' },
  { id: 4, label: '公众便器' },
  { id: 5, label: '兽奸狂热' },
  { id: 6, label: '视穿戴拘束具为体面正装' },
  { id: 7, label: '以不穿内衣在城内走动为常' },
  { id: 8, label: '随时向魔城守卫行侍奉礼' },
  { id: 9, label: '以佩戴项圈为无上荣光' },
  { id: 10, label: '见魔王即自动跪伏请安' },
  { id: 11, label: '将公开调教视为日常礼仪' },
];

/** 常识篡改【战斗】（talent:281） */
const CS_BATTLE_OPTIONS = [
  { id: 1, label: '奉侍战斗' },
  { id: 2, label: '跪地求饶' },
  { id: 3, label: '视战败受缚为无上奖赏' },
  { id: 4, label: '把魔物当成亲密伴侣' },
  { id: 5, label: '无法对魔王军举起武器' },
  { id: 6, label: '挨打时会发出甜腻娇喘' },
  { id: 7, label: '主动卸除防具迎敌' },
  { id: 8, label: '受击时将痛楚误认为快感' },
  { id: 9, label: '战前先向魔族献上屈服之吻' },
  { id: 10, label: '遇险优先保护魔王与魔城眷属' },
  { id: 11, label: '把魔力束缚当成温暖拥抱' },
];

/** 魔导基因拓印可移植通用素质池（严格核对 yml/Talent.yml，排除角色专属/路线素质） */
const GENE_IMPRINT_POOL = [
  { id: 111, name: '快速恢复', desc: '每半日体力与气力自然回复量显著提升' },
  { id: 50, name: '快速学习', desc: '调教与技能习得效率大幅加快' },
  { id: 52, name: '擅用舌头', desc: '唇舌系指令效果与侍奉评价提升' },
  { id: 55, name: '调合知识', desc: '解锁与强化药剂调合相关判定' },
  { id: 61, name: '不怕污臭', desc: '大幅降低污秽环境与体液带来的反感' },
  { id: 63, name: '甘于奉献', desc: '侍奉系指令实行值与恭顺获取提高' },
  { id: 64, name: '不怕脏', desc: '无视污垢惩罚，适合担任高阶助手' },
  { id: 91, name: '魅惑', desc: '全指令好感与欲情转化效率提升' },
  { id: 92, name: '谜之魅力', desc: '大幅提升吸引力、交涉与调教主导力' },
  { id: 117, name: '治疗', desc: '作为助手或队友时提供额外恢复增益' },
  { id: 118, name: '鼓舞', desc: '提升同伴士气与实行值修正' },
  { id: 42, name: '容易湿', desc: '润滑获取速度大幅加快，减少疼痛惩罚' },
];

const GENE_IMPRINT_GOLD = 120000;
const GENE_IMPRINT_ESSENCE = 5;

const BLOCK_FEELING_PARTS = [
  { pid: 0, talentId: 101, ablId: 0, labelMale: '阴茎感觉', labelFemale: '阴核感觉' },
  { pid: 1, talentId: 103, ablId: 2, labelMale: '私处感觉', labelFemale: '私处感觉', femaleOnly: true },
  { pid: 2, talentId: 105, ablId: 3, labelMale: '肛门感觉', labelFemale: '肛门感觉' },
  { pid: 3, talentId: 107, ablId: 1, labelMale: '乳房感觉', labelFemale: '乳房感觉' },
];

const cflag = (cid, idx) => era.get(`cflag:${cid}:${idx}`) || 0;
const talent = (cid, idx) => era.get(`talent:${cid}:${idx}`) || 0;
const abl = (cid, idx) => era.get(`abl:${cid}:${idx}`) || 0;
const exp_of = (cid, idx) => era.get(`exp:${cid}:${idx}`) || 0;
const mark = (cid, idx) => era.get(`mark:${cid}:${idx}`) || 0;
const base = (cid, idx) => era.get(`base:${cid}:${idx}`) || 0;
const maxbase = (cid, idx) => era.get(`maxbase:${cid}:${idx}`) || 0;
const talentname = (id) => era.get(`talentname:${id}`) || `素质#${id}`;

function pay(amount) {
  era_flag.money -= amount;
  era_exflag.legit_money -= amount;
}

function get_essence() {
  try {
    return require('#/page/page-treasury').get_succubus_essence() || 0;
  } catch (_) {
    return 0;
  }
}

function spend_essence(amount) {
  try {
    require('#/page/page-treasury').add_succubus_essence(-amount);
    return true;
  } catch (_) {
    return false;
  }
}

function bust_regen_enabled() {
  const settings = era.get('flag:5') || 0;
  return ((settings >> 12) & 1) !== 0 || ((settings >> 15) & 1) !== 0;
}

function regen_bust(cid, rand, direction = 0) {
  if (cid === MASTER || !bust_regen_enabled()) return;
  const body = char_size_generate(cid, cflag(cid, 451), 1, rand, direction);
  chara(cid).chara.体重 = body[3];
  chara(cid).chara.胸围 = body[4];
}

function get_bust_label(cid) {
  if (talent(cid, 122)) return '男性';
  if (talent(cid, 119)) return '超乳';
  if (talent(cid, 114)) return '爆乳';
  if (talent(cid, 110)) return '巨乳';
  if (talent(cid, 109)) return '贫乳';
  if (talent(cid, 116)) return '绝壁';
  return '标准';
}

function get_skin_label(cid) {
  if (talent(cid, 244)) return '魔族肌肤';
  if (talent(cid, 255)) return '白皙';
  if (talent(cid, 253)) return '褐色肌肤';
  return '普通肌肤';
}

function get_state_label(cid) {
  if (cid === MASTER) return '魔王本人';
  const retreat = get_retreat_state(cid);
  if (retreat.active) {
    return retreat.is_patrol ? `特训(${retreat.shifts_left}半日)` : `闭关(${retreat.shifts_left}半日)`;
  }
  const st = cflag(cid, 1);
  if (st === 0) {
    if (cflag(cid, 1710) >= 400) return '打工外派';
    if (cflag(cid, 1802) >= 1) return '采集园';
    return '城内待机';
  }
  if (st === 14) {
    const gate = require('#/invasion/invasion-arcana-fort').get_fort_garrison_gate_of(cid);
    return gate ? `${gate.short}堡镇守` : '堡垒镇守';
  }
  const map = {
    2: '侵攻勇者',
    3: '迎击驻守',
    7: '苗床安置',
    8: '拘束固定',
    9: '外派中',
    10: '育儿室',
    11: '召唤醉',
    12: '异界远征',
    13: '界域总督',
    14: '堡垒镇守',
  };
  return map[st] || `状态#${st}`;
}

function get_age_text(cid) {
  const hAge = cflag(cid, 451);
  const rAge = cflag(cid, 452);
  if (hAge <= 0 && rAge <= 0) return '未记录';
  const f5 = era.get('flag:5') || 0;
  const useRace = ((f5 >> 13) & 1) !== 0;
  return useRace && rAge > 0 ? `${rAge}岁` : `${hAge}岁`;
}

function is_valid_subject(cid) {
  if (cid === undefined || cid === null) return false;
  const added = era.getAddedCharacters();
  return added.includes(cid) && base(cid, 0) >= 1;
}

function resolve_initial_subject(initial_cid) {
  if (is_valid_subject(initial_cid)) return initial_cid;
  if (is_valid_subject(era_flag.target) && era_flag.target > 0) return era_flag.target;
  const added = era.getAddedCharacters().filter((id) => base(id, 0) >= 1);
  const firstSlave = added.find((id) => id > 0 && cflag(id, 1) === 0);
  if (firstSlave !== undefined) return firstSlave;
  return added.includes(MASTER) ? MASTER : (added[0] ?? MASTER);
}

/** 收集所有可拓印的基因素质与对应城内已陷落供体 */
function build_gene_imprint_options(subject_cid) {
  const added = era.getAddedCharacters();
  const fallenDonors = added.filter(
    (id) =>
      id > 0 &&
      id !== subject_cid &&
      base(id, 0) >= 1 &&
      cflag(id, 1) === 0 &&
      (talent(id, 85) !== 0 || talent(id, 76) !== 0),
  );
  const money = era_flag.money;
  const essence = get_essence();
  return GENE_IMPRINT_POOL.map((entry) => {
    const owned = talent(subject_cid, entry.id) !== 0;
    const donors = fallenDonors
      .filter((did) => talent(did, entry.id) !== 0)
      .map((did) => chara_callname(did));
    const canExec =
      !owned &&
      donors.length > 0 &&
      money >= GENE_IMPRINT_GOLD &&
      essence >= GENE_IMPRINT_ESSENCE &&
      cflag(subject_cid, 1) !== 2;
    return {
      id: entry.id,
      label: entry.name,
      desc: entry.desc,
      donors: donors.slice(0, 3),
      donorCount: donors.length,
      owned,
      disabled: !canExec,
      costText: `${GENE_IMPRINT_GOLD.toLocaleString()}G + ${GENE_IMPRINT_ESSENCE}精粹`,
      acc: ACC_PARAM_BASE + 23000 + entry.id,
    };
  });
}

/** 收集当前全部正在进行中的闭关特训队列 */
function build_active_retreats() {
  const list = [];
  for (const cid of era.getAddedCharacters()) {
    if (cid <= 0) continue;
    const st = get_retreat_state(cid);
    if (!st.active || st.is_mentor) continue;
    list.push({
      traineeId: cid,
      traineeName: chara_callname(cid),
      mentorId: st.partner_id,
      mentorName: st.partner_id > 0 ? chara_callname(st.partner_id) : '未知',
      talentName: st.is_patrol ? `[特训] ${st.course_name || '暗室托教'}` : (st.talent_id > 0 ? talentname(st.talent_id) : '特训'),
      shiftsLeft: st.shifts_left,
      daysLeft: st.days_left,
    });
  }
  return list;
}

/**
 * 构建 `LaboStage.vue` 的完整 UI Payload。
 */
function build_labo_ui_payload(subject_cid, last_notice = null) {
  const cid = resolve_initial_subject(subject_cid);
  const money = era_flag.money;
  const medals = exp_of(MASTER, 81);
  const essence = get_essence();
  const elixirCount = era.get('cflag:0:9374') || 0;
  const discount = has_maou_talent('2B') ? 0.75 : 1.0;
  const discountPct = discount < 1 ? 25 : 0;

  const numbers = roster_numbers();
  const added = sort_by_number(
    era.getAddedCharacters().filter((id) => base(id, 0) >= 1),
    numbers,
  );
  const subjects = added.map((id) => {
    const bw = get_brainwash_status(id);
    const retreat = get_retreat_state(id);
    const dispNo = numbers.get(id) ?? id;
    let loveTag = '';
    if (talent(id, 85)) loveTag = '爱慕';
    else if (talent(id, 76)) loveTag = '淫乱';
    return {
      cid: id,
      noText: `NO.${String(dispNo).padStart(3, '0')}`,
      name: chara_callname(id),
      nameColor: get_hero_name_color(id) || '',
      lv: cflag(id, 9),
      atk: cflag(id, 11) || cflag(id, 13) || 0,
      def: cflag(id, 12) || cflag(id, 14) || 0,
      hp: base(id, 0),
      maxHp: Math.max(1, maxbase(id, 0) || base(id, 0) || 1),
      mp: id === MASTER ? chara(0).dungeon.气力 : base(id, 1),
      maxMp: Math.max(1, maxbase(id, 1) || base(id, 1) || 1),
      isMaster: id === MASTER,
      isTarget: id > 0 && id === era_flag.target,
      isAssi: id > 0 && id === era_flag.assi,
      isFavorite: id > 0 && Boolean(cflag(id, 700)),
      loveTag,
      stateCode: cflag(id, 1),
      stateLabel: get_state_label(id),
      inRetreat: retreat.active,
      erosion: id === MASTER ? 0 : bw.erosion,
      ageText: get_age_text(id),
      acc: ACC_SUBJECT_BASE + id,
    };
  });

  const isMaster = cid === MASTER;
  const isMale = talent(cid, 122) !== 0;
  const isFuta = talent(cid, 121) !== 0;
  const isEnemy = cflag(cid, 1) === 2 || cflag(cid, 1) === 13;
  const bw = isMaster
    ? { erosion: 0, stage: 0, label: '魔王本体', color: '#88ff88', desc: '魔王本人不受洗脑侵蚀。' }
    : get_brainwash_status(cid);
  const retreat = get_retreat_state(cid);
  const karma = cflag(cid, 151);
  const karmaLabel = isMaster && karma === 0
    ? '霸道/深渊魔王'
    : (KARMA_BANDS.find((b) => karma > b.over) || { text: '中立' }).text;
  const faith = cflag(cid, 152);
  const markReb = mark(cid, 3);
  const unbrainwashable = talent(cid, 152) !== 0;

  const activeDispNo = numbers.get(cid) ?? cid;
  const activeSubject = {
    cid,
    noText: `NO.${String(activeDispNo).padStart(3, '0')}`,
    name: chara_callname(cid),
    nameColor: get_hero_name_color(cid) || '',
    isMaster,
    isMale,
    isFuta,
    isEnemy,
    lv: cflag(cid, 9),
    atk: cflag(cid, 11) || cflag(cid, 13) || 0,
    baseAtk: cflag(cid, 13),
    def: cflag(cid, 12) || cflag(cid, 14) || 0,
    baseDef: cflag(cid, 14),
    hp: base(cid, 0),
    maxHp: Math.max(1, maxbase(cid, 0) || 1),
    mp: isMaster ? chara(0).dungeon.气力 : base(cid, 1),
    maxMp: Math.max(1, maxbase(cid, 1) || 1),
    loveTag: talent(cid, 85) ? '爱慕' : talent(cid, 76) ? '淫乱' : '',
    stateLabel: get_state_label(cid),
    karma,
    karmaLabel,
    faith,
    markReb,
    unbrainwashable,
    erosion: bw.erosion,
    erosionStage: bw.stage,
    erosionLabel: bw.label,
    erosionDesc: bw.desc,
    bustLabel: get_bust_label(cid),
    hairColor: get_look_info(cid, KIND.HAIR_COLOR_ALT) || '未设定',
    eyeColor: get_look_info(cid, KIND.EYE_COLOR) || '未设定',
    skinColor: get_skin_label(cid),
    hairStyle: `${get_look_info(cid, KIND.HAIR_LENGTH) || ''}${get_look_info(cid, KIND.HAIR_STYLE) || ''}` || '默认',
    bodyType: get_look_info(cid, KIND.BODY) || '标准',
    ageText: get_age_text(cid),
    csDaily: talent(cid, 283) ? get_look_info(cid, KIND.COMMON_SENSE_DAILY) : '无',
    csBattle: talent(cid, 281) ? get_look_info(cid, KIND.COMMON_SENSE_BATTLE) : '无',
    fearMark: cflag(cid, 130) > 0,
    retreat: retreat.active
      ? {
          active: true,
          shiftsLeft: retreat.shifts_left,
          daysLeft: retreat.days_left,
          partnerName: retreat.partner_id > 0 ? chara_callname(retreat.partner_id) : '未知',
          talentName: retreat.is_patrol
            ? `[特训] ${retreat.course_name || '暗室托教'}`
            : (retreat.talent_id > 0 ? talentname(retreat.talent_id) : '指导闭关'),
        }
      : { active: false },
  };

  // ── 1. 外观塑形页签 ──
  const bustUpCost = talent(cid, 110) || talent(cid, 114) ? 50000 : 20000;
  const futaCost = isFuta || isMale ? 20000 : 50000;
  const appearanceCards = [
    {
      id: 'eye_color',
      title: '魔导美瞳 · 瞳色改写',
      tag: 'NEW',
      current: activeSubject.eyeColor,
      costText: '5,000 G',
      desc: '自由改写 14 种瞳色，同步刷新状态页与个人志档案。',
      drawerType: 'options',
      disabled: money < 5000,
      options: EYE_COLOR_OPTIONS.map((o) => ({
        label: o.label,
        active: talent(cid, 306) === o.id,
        disabled: money < 5000 || talent(cid, 306) === o.id,
        acc: ACC_PARAM_BASE + 3000 + o.id,
      })),
    },
    {
      id: 'hair_color',
      title: '发色魔导染色',
      current: activeSubject.hairColor,
      costText: '5,000 G',
      desc: '更换 16 种魔导发色（含金/银/酒红/薰衣草紫等）。',
      drawerType: 'options',
      disabled: money < 5000,
      options: HAIR_COLOR_OPTIONS.map((o) => ({
        label: o.label,
        active: talent(cid, 300) === o.id,
        disabled: money < 5000 || talent(cid, 300) === o.id,
        acc: ACC_PARAM_BASE + 1000 + o.id,
      })),
    },
    {
      id: 'hair_salon',
      title: '魔城沙龙 · 发型精修',
      tag: 'NEW',
      current: activeSubject.hairStyle,
      costText: '3,000 G / 项',
      desc: '四维独立调整：发质卷度、发长、刘海修剪与 20 种发型。',
      drawerType: 'groups',
      disabled: money < 3000,
      groups: [
        {
          label: '发质卷度 (3,000G)',
          options: HAIR_STATE_OPTIONS.map((o) => ({
            label: o.label,
            active: talent(cid, 301) === o.id,
            disabled: money < 3000,
            acc: ACC_PARAM_BASE + 4000 + o.id,
          })),
        },
        {
          label: '发长档位 (3,000G)',
          options: HAIR_LENGTH_OPTIONS.map((o) => ({
            label: o.label,
            active:
              (o.id === 50 && talent(cid, 302) > 0 && talent(cid, 302) <= 100) ||
              (o.id === 150 && talent(cid, 302) > 100 && talent(cid, 302) <= 200) ||
              (o.id === 250 && talent(cid, 302) > 200),
            disabled: money < 3000,
            acc: ACC_PARAM_BASE + 5000 + o.id,
          })),
        },
        {
          label: '刘海修剪 (3,000G)',
          options: HAIR_CUT_OPTIONS.map((o) => ({
            label: o.label,
            active: talent(cid, 303) === o.id,
            disabled: money < 3000,
            acc: ACC_PARAM_BASE + 6000 + o.id,
          })),
        },
        {
          label: '发型样式 (3,000G)',
          options: HAIR_STYLE_OPTIONS.map((o) => ({
            label: o.label,
            active: talent(cid, 304) === o.id,
            disabled: money < 3000,
            acc: ACC_PARAM_BASE + 7000 + o.id,
          })),
        },
      ],
    },
    {
      id: 'skin_color',
      title: '肤色调律改造',
      current: activeSubject.skinColor,
      costText: '5,000 G',
      desc: '在普通肌肤、白皙与褐色肌肤间切换。',
      drawerType: 'options',
      disabled: money < 5000,
      options: SKIN_COLOR_OPTIONS.map((o) => ({
        label: o.label,
        active:
          (o.id === 0 && !talent(cid, 255) && !talent(cid, 253) && !talent(cid, 244)) ||
          (o.id === 1 && talent(cid, 255) !== 0) ||
          (o.id === 2 && talent(cid, 253) !== 0),
        disabled: money < 5000,
        acc: ACC_PARAM_BASE + 2000 + o.id,
      })),
    },
    {
      id: 'body_face',
      title: '体型与五官微调',
      tag: 'NEW',
      current: `${activeSubject.bodyType} · ${get_look_info(cid, KIND.EYES) || '标准眼'}`,
      costText: '8,000 G / 项',
      desc: '调整纤细/标准/丰满三档体型，以及眼型与唇形描述。',
      drawerType: 'groups',
      disabled: money < 8000,
      groups: [
        {
          label: '体型档位 (8,000G)',
          options: BODY_OPTIONS.map((o) => ({
            label: o.label,
            active:
              (o.id === 50 && talent(cid, 308) > 0 && talent(cid, 308) <= 100) ||
              (o.id === 150 && talent(cid, 308) > 100 && talent(cid, 308) <= 200) ||
              (o.id === 250 && talent(cid, 308) > 200),
            disabled: money < 8000,
            acc: ACC_PARAM_BASE + 8000 + o.id,
          })),
        },
        {
          label: '眼型轮廓 (8,000G)',
          options: EYES_OPTIONS.map((o) => ({
            label: o.label,
            active: talent(cid, 305) === o.id,
            disabled: money < 8000,
            acc: ACC_PARAM_BASE + 9000 + o.id,
          })),
        },
        {
          label: '唇形微调 (8,000G)',
          options: LIPS_OPTIONS.map((o) => ({
            label: o.label,
            active: talent(cid, 307) === o.id,
            disabled: money < 8000,
            acc: ACC_PARAM_BASE + 10000 + o.id,
          })),
        },
      ],
    },
    {
      id: 'bust_up',
      title: '丰胸改造 (+1 档)',
      current: activeSubject.bustLabel,
      costText: `${bustUpCost.toLocaleString()} G`,
      desc: '提升一档胸围并在开启体型系统时同步重算三围。',
      acc: ACC_DIRECT_BASE + 0,
      disabled: isMale || talent(cid, 119) !== 0 || money < bustUpCost,
      disabledReason: isMale ? '男性不可用' : talent(cid, 119) ? '已达超乳上限' : '',
    },
    {
      id: 'bust_down',
      title: '平胸改造 (-1 档)',
      current: activeSubject.bustLabel,
      costText: '10,000 G',
      desc: '降低一档胸围并同步重算三围。',
      acc: ACC_DIRECT_BASE + 1,
      disabled: isMale || talent(cid, 116) !== 0 || money < 10000,
      disabledReason: isMale ? '男性不可用' : talent(cid, 116) ? '已达绝壁下限' : '',
    },
    {
      id: 'bonyu',
      title: talent(cid, 130) ? '消去母乳体质' : '加入母乳体质',
      current: talent(cid, 130) ? '已持有' : '未持有',
      costText: talent(cid, 130) ? '10,000 G' : '50,000 G',
      desc: talent(cid, 130) ? '停用乳腺分泌并回退胀大胸围。' : '活化乳腺，进入随时可泌乳状态（需非贫乳/绝壁）。',
      acc: talent(cid, 130) ? ACC_DIRECT_BASE + 10 : ACC_DIRECT_BASE + 2,
      disabled: talent(cid, 130)
        ? money < 10000
        : isMale || talent(cid, 109) !== 0 || talent(cid, 116) !== 0 || money < 50000,
    },
    {
      id: 'futa_shape',
      title: isFuta || isMale ? '器官形态重塑' : '扶她化改造',
      current: isFuta || isMale ? FUTANARI_SHAPES[talent(cid, 318)] || '普通' : '未持有',
      costText: `${futaCost.toLocaleString()} G`,
      desc: isMale
        ? '调整形态档位（已修复不误写扶她标记的旧缺陷）。'
        : isFuta
          ? '调整现有形态档位，或使用旁侧按钮去除扶她。'
          : '赋予扶她体质并自选形态。',
      drawerType: 'options',
      disabled: money < futaCost || isEnemy,
      options: FUTANARI_SHAPES.map((lbl, idx) => ({
        label: lbl,
        active: (isFuta || isMale) && talent(cid, 318) === idx,
        disabled: money < futaCost || isEnemy,
        acc: ACC_PARAM_BASE + 15000 + idx,
      })),
    },
    {
      id: 'futa_erase',
      title: '去扶她化',
      current: isFuta ? '扶她' : '无',
      costText: '10,000 G',
      desc: '移除后天赋予的扶她体质。',
      acc: ACC_DIRECT_BASE + 4,
      disabled: isMale || !isFuta || money < 10000,
    },
    {
      id: 'animal_ear',
      title: talent(cid, 124) ? '去除动物耳朵' : '赋予动物耳朵',
      current: talent(cid, 124) ? '已持有' : '未持有',
      costText: talent(cid, 124) ? '1,000 G' : '2,000 G',
      desc: '遗传因子微调，自由装卸兽耳特征。',
      acc: talent(cid, 124) ? ACC_DIRECT_BASE + 6 : ACC_DIRECT_BASE + 5,
      disabled: talent(cid, 124) ? money < 1000 : money < 2000,
    },
    {
      id: 'detail_remodel',
      title: '外观细节重塑与恢复',
      tag: 'NEW',
      current: `${get_look_info(cid, KIND.NIPPLE) || '标准'} · ${talent(cid, 125) ? '白虎' : get_look_info(cid, KIND.PUBIC) || '标准'}`,
      costText: '5,000 G / 项',
      desc: '可恢复已脱毛状态的自然生长，或自选外观细节档位。',
      drawerType: 'groups',
      disabled: money < 5000,
      groups: [
        {
          label: '上身细节 (5,000G)',
          options: DETAIL_A_OPTIONS.map((o) => ({
            label: o.label,
            active: talent(cid, 309) === o.id,
            disabled: money < 5000,
            acc: ACC_PARAM_BASE + 11000 + o.id,
          })),
        },
        {
          label: '毛囊与造型 (5,000G)',
          options: DETAIL_B_OPTIONS.map((o) => ({
            label: o.label,
            active: (o.id === 1 && talent(cid, 125) !== 0),
            disabled: money < 5000,
            acc: ACC_PARAM_BASE + 12000 + o.id,
          })),
        },
      ],
    },
    {
      id: 'charm_habit',
      title: '魅力点与小癖好微调',
      tag: 'NEW',
      current: `${get_look_info(cid, KIND.CHARM_POINT) || '默认'} / ${get_look_info(cid, KIND.HABIT) || '无'}`,
      costText: '6,000 G / 项',
      desc: '定向更换角色档案与个人志中展示的魅力点与小习惯。',
      drawerType: 'groups',
      disabled: money < 6000,
      groups: [
        {
          label: '魅力点 (6,000G)',
          options: CHARM_OPTIONS.map((o) => ({
            label: o.label,
            active: talent(cid, 312) === o.id,
            disabled: money < 6000,
            acc: ACC_PARAM_BASE + 13000 + o.id,
          })),
        },
        {
          label: '小癖好 (6,000G)',
          options: HABIT_OPTIONS.map((o) => ({
            label: o.label,
            active: talent(cid, 313) === o.id,
            disabled: money < 6000,
            acc: ACC_PARAM_BASE + 14000 + o.id,
          })),
        },
      ],
    },
    {
      id: 'tattoo',
      title: '刺青刻印 / 消去',
      current: '自定义文字',
      costText: '10,000 G',
      desc: '进入部位选择与自定义文字刻录流程（支持输入 0 消去）。',
      acc: ACC_DIRECT_BASE + 15,
      disabled: money < 10000,
    },
  ];

  // ── 2. 心智洗礼页签（融合 train-accelerator + 4 项新增调律） ──
  const rebCost = Math.floor(6000 * discount);
  const stripCost = Math.floor(8000 * discount);
  const breakCost = Math.floor(35000 * discount);
  const activeResists = isMaster
    ? []
    : RESIST_TALENTS_TO_STRIP.filter((r) => talent(cid, r.id) !== 0);
  const canBreak =
    !isMaster &&
    unbrainwashable &&
    (talent(MASTER, 93) !== 0 || talent(MASTER, 325) !== 0) &&
    chara(0).dungeon.气力 >= 200 &&
    money >= breakCost;

  const mindCards = [
    {
      id: 'bw_mark',
      title: '洗脑消除反抗刻印',
      tag: '融合',
      current: `反抗刻印 LV.${markReb}`,
      costText: `${rebCost.toLocaleString()} G`,
      desc: '强行抹去 1 级反抗刻印；代价：侵蚀度 +20%，基础攻防 -5%，气力上限 -80。',
      acc: ACC_DIRECT_BASE + 120,
      disabled: isMaster || markReb <= 0 || unbrainwashable || money < rebCost,
      disabledReason: isMaster ? '魔王无需洗脑' : unbrainwashable ? '持有【不受洗脑】' : markReb <= 0 ? '无反抗刻印' : '',
    },
    {
      id: 'bw_strip',
      title: '洗脑剥除顽固反抗素质',
      tag: '融合',
      current: `持有 ${activeResists.length} 项`,
      costText: `${stripCost.toLocaleString()} G / 项`,
      desc: '定点剥除顽固反抗素质；代价：侵蚀度 +15%，基础攻防 -5%。',
      drawerType: 'options',
      disabled: isMaster || activeResists.length === 0 || unbrainwashable || money < stripCost,
      options: activeResists.map((r) => ({
        label: r.name,
        sub: r.desc,
        disabled: money < stripCost,
        acc: ACC_PARAM_BASE + 19000 + r.id,
      })),
    },
    {
      id: 'bw_break',
      title: '击碎【不受洗脑】防线',
      tag: '融合',
      current: unbrainwashable ? '防线完好' : '无防线',
      costText: `${breakCost.toLocaleString()} G + 200气力`,
      desc: '需魔王持有【威压感】或【魔界知识】，永久移除【不受洗脑】与【心智壁垒】（侵蚀+30%）。',
      acc: ACC_DIRECT_BASE + 121,
      disabled: !canBreak,
    },
    {
      id: 'bw_purify',
      title: '灵魂温养 · 净化侵蚀',
      tag: '融合',
      current: `当前侵蚀 ${bw.erosion}%`,
      costText: elixirCount > 0 ? `星界灵药×1 (存${elixirCount})` : '25,000 G',
      desc: '优先消耗 1 瓶星界灵药或 25,000 G，降低 20% 洗脑侵蚀度，避免滑向傀儡态。',
      acc: ACC_DIRECT_BASE + 122,
      disabled: isMaster || bw.erosion <= 0 || (elixirCount <= 0 && money < 25000),
    },
    {
      id: 'cs_daily',
      title: '常识篡改【日常】定向刻录',
      tag: 'NEW',
      current: activeSubject.csDaily,
      costText: '15,000 G',
      desc: '前置：洗脑侵蚀度 ≥ 15% 或已持有日常常识篡改。自由挑选 11 项日常认知词条。',
      drawerType: 'options',
      disabled: isMaster || (bw.erosion < 15 && !talent(cid, 283)) || money < 15000,
      options: CS_DAILY_OPTIONS.map((o) => ({
        label: o.label,
        active: talent(cid, 283) === o.id,
        disabled: money < 15000,
        acc: ACC_PARAM_BASE + 17000 + o.id,
      })),
    },
    {
      id: 'cs_battle',
      title: '常识篡改【战斗】定向刻录',
      tag: 'NEW',
      current: activeSubject.csBattle,
      costText: '25,000 G',
      desc: '前置：洗脑侵蚀度 ≥ 50% 或已持有战斗常识篡改。自由挑选 11 项战斗认知词条。',
      drawerType: 'options',
      disabled: isMaster || (bw.erosion < 50 && !talent(cid, 281)) || money < 25000,
      options: CS_BATTLE_OPTIONS.map((o) => ({
        label: o.label,
        active: talent(cid, 281) === o.id,
        disabled: money < 25000,
        acc: ACC_PARAM_BASE + 18000 + o.id,
      })),
    },
    {
      id: 'karma_up',
      title: '善恶天平 · 秩序洗礼 (+50)',
      tag: 'NEW',
      current: `${karma} (${karmaLabel})`,
      costText: '12,000 G',
      desc: '将受试者善恶值向纯洁/秩序侧回调 +50（上限 +250）。',
      acc: ACC_DIRECT_BASE + 110,
      disabled: money < 12000 || karma >= 250,
    },
    {
      id: 'karma_down',
      title: '善恶天平 · 深渊堕化 (-50)',
      tag: 'NEW',
      current: `${karma} (${karmaLabel})`,
      costText: '12,000 G',
      desc: '将受试者善恶值向混沌/堕落侧偏移 -50（下限 -250）。',
      acc: ACC_DIRECT_BASE + 111,
      disabled: money < 12000 || karma <= -250,
    },
    {
      id: 'faith_up',
      title: '信仰重铸 · 魔威灌注 (+25)',
      tag: 'NEW',
      current: `信仰值 ${faith}`,
      costText: '15,000 G',
      desc: '提升受试者的信仰值 +25（上限 100）。',
      acc: ACC_DIRECT_BASE + 112,
      disabled: isMaster || money < 15000 || faith >= 100,
    },
    {
      id: 'faith_down',
      title: '信仰重铸 · 信念动摇 (-25)',
      tag: 'NEW',
      current: `信仰值 ${faith}`,
      costText: '15,000 G',
      desc: '削弱受试者的旧神信仰值 -25（下限 0），加速破防。',
      acc: ACC_DIRECT_BASE + 113,
      disabled: isMaster || money < 15000 || faith <= 0,
    },
    {
      id: 'trauma_cleanse',
      title: '精神创伤净化',
      tag: 'NEW',
      current: activeSubject.fearMark ? '存在畏惧/隶属印记' : '心境洁净',
      costText: '20,000 G',
      desc: '彻底清除外部魔兽或敌方残留的畏惧/隶属印记（cflag:130/131 归零）。',
      acc: ACC_DIRECT_BASE + 114,
      disabled: isMaster || !activeSubject.fearMark || money < 20000,
    },
    {
      id: 'block_feeling',
      title: '部位感觉封锁 / 解除',
      current: '4 部位可选',
      costText: '20,000 G',
      desc: '封锁或解除指定部位的感觉开发与敏感度。',
      drawerType: 'options',
      disabled: money < 20000,
      options: BLOCK_FEELING_PARTS.filter((p) => !(p.femaleOnly && isMale)).map((p) => {
        const blocked = (talent(cid, p.talentId) & 2) !== 0;
        const lbl = isMale ? p.labelMale : p.labelFemale;
        return {
          label: `${lbl} · ${blocked ? '解除封锁' : '施加封锁'}`,
          active: blocked,
          disabled: money < 20000,
          acc: ACC_PARAM_BASE + 16000 + p.pid,
        };
      }),
    },
    {
      id: 'assi_wash',
      title: '助手定向洗脑（4 项）',
      current: '需已取得爱慕或淫乱',
      costText: '5,000~10,000 G',
      desc: '为助手赋予【无视污垢】【早泄】【幼稚】【抖S】四项实用调教素质。',
      drawerType: 'options',
      disabled: isMaster || (!talent(cid, 85) && !talent(cid, 76)),
      options: [
        { label: '无视污垢 (5,000G)', active: talent(cid, 64) !== 0, disabled: talent(cid, 64) !== 0 || money < 5000, acc: ACC_DIRECT_BASE + 30 },
        { label: '早泄 (8,000G)', active: talent(cid, 133) !== 0, disabled: talent(cid, 133) !== 0 || money < 8000, acc: ACC_DIRECT_BASE + 31 },
        { label: '幼稚 (10,000G)', active: talent(cid, 132) !== 0, disabled: talent(cid, 132) !== 0 || money < 10000, acc: ACC_DIRECT_BASE + 32 },
        { label: '抖S (10,000G)', active: talent(cid, 83) !== 0, disabled: talent(cid, 83) !== 0 || money < 10000, acc: ACC_DIRECT_BASE + 33 },
      ],
    },
    {
      id: 'route_swap',
      title: '淫乱 / 爱慕路线互换',
      current: activeSubject.loveTag || '未陷落',
      costText: '500,000 G',
      desc: '满足高阶能力与刻印门槛后，在【爱慕】与【淫乱】核心路线间互换。',
      acc: ACC_DIRECT_BASE + 23,
      disabled: isMaster || money < 500000 || (!talent(cid, 85) && !talent(cid, 76)),
    },
    {
      id: 'amnesia',
      title: '记忆消去',
      current: '重置调教履历',
      costText: '100,000 G',
      desc: '清空该角色的 ABL / MARK / JUEL 调教记录，从零重新培养。',
      acc: ACC_DIRECT_BASE + 8,
      disabled: isMaster || isEnemy || money < 100000,
    },
    {
      id: 'free_train',
      title: '自由局部调教设定',
      current: '自定义内容',
      costText: '20,000 G',
      desc: '进入自定义局部调教文本配置流程。',
      acc: ACC_DIRECT_BASE + 22,
      disabled: money < 20000,
    },
  ];

  // ── 3. 体质战力页签（步进强化 + 敏化/素质催化 + 增减龄） ──
  const lv = cflag(cid, 9);
  const statDefs = [
    { idx: 0, label: 'HP 上限 (+10/次)', cur: maxbase(cid, 0), cap: 2000 + lv * 50, stepVal: 10 },
    { idx: 1, label: '气力上限 (+10/次)', cur: maxbase(cid, 1), cap: 2000 + lv * 50, stepVal: 10 },
    { idx: 2, label: '基础攻击 (+1/次)', cur: cflag(cid, 13), cap: lv * 5, stepVal: 1 },
    { idx: 3, label: '基础防御 (+1/次)', cur: cflag(cid, 14), cap: lv * 5, stepVal: 1 },
  ];
  const statSteppers = statDefs.map((s) => {
    const remainTimes = Math.max(0, Math.floor((s.cap - s.cur) / s.stepVal));
    const affordTimes = Math.floor(money / 5000);
    const maxTimes = Math.min(remainTimes, affordTimes);
    return {
      idx: s.idx,
      label: s.label,
      cur: s.cur,
      cap: s.cap,
      remainTimes,
      maxTimes,
      disabled: isEnemy || remainTimes <= 0,
      buttons: [
        { label: '+1', times: 1, cost: 5000, disabled: isEnemy || maxTimes < 1, acc: ACC_PARAM_BASE + 22000 + s.idx * 10 + 1 },
        { label: '+5', times: 5, cost: 25000, disabled: isEnemy || maxTimes < 5, acc: ACC_PARAM_BASE + 22000 + s.idx * 10 + 2 },
        { label: '+10', times: 10, cost: 50000, disabled: isEnemy || maxTimes < 10, acc: ACC_PARAM_BASE + 22000 + s.idx * 10 + 3 },
        {
          label: maxTimes > 0 ? `拉满(+${maxTimes})` : '已满',
          times: maxTimes,
          cost: maxTimes * 5000,
          disabled: isEnemy || maxTimes < 1,
          acc: ACC_PARAM_BASE + 22000 + s.idx * 10 + 4,
        },
      ],
    };
  });

  const sensCost = has_maou_talent('2B') ? 9000 : 12000;
  const hasExtraPreg = Boolean(chara(cid).stronghold.异常妊娠体质);
  const vitalityCards = [
    {
      id: 'magic_resist',
      title: '赋予魔法耐性',
      current: talent(cid, 257) ? '已持有' : '未持有',
      costText: '50,000 G',
      desc: '大幅抵御敌方魔法伤害，适合前线主力与魔王本人。',
      acc: ACC_DIRECT_BASE + 74,
      disabled: isEnemy || talent(cid, 257) !== 0 || money < 50000,
    },
    {
      id: 'sens_remodel',
      title: '魔导神经敏化改造',
      tag: '融合',
      current: '6 部位可选',
      costText: `${sensCost.toLocaleString()} G / 项`,
      desc: '对应感觉达标后消除钝感、赋予敏感并直接附赠 +1,500 快感宝珠（不加侵蚀度）。',
      drawerType: 'options',
      disabled: isMaster || isEnemy,
      options: SENSITIVITY_PARTS.map((p, idx) => {
        if (p.female_only && isMale) return null;
        const lvPart = abl(cid, p.abl_id);
        const owned = talent(cid, p.sens_id) !== 0;
        const reqOk = p.abl_id === 5 ? lvPart >= 1 || exp_of(cid, 67) >= 10 : lvPart >= 2;
        return {
          label: `${p.label} (LV.${lvPart})`,
          sub: owned ? '已持有' : reqOk ? `可催化 · ${sensCost.toLocaleString()}G` : '感觉前置未达标',
          active: owned,
          disabled: owned || !reqOk || money < sensCost,
          acc: ACC_PARAM_BASE + 20000 + idx,
        };
      }).filter(Boolean),
    },
    {
      id: 'awaken_talents',
      title: '高阶调教素质催化',
      tag: '融合',
      current: `${ACCEL_AWAKEN_TALENTS.filter((x) => talent(cid, x.id) !== 0).length} / ${ACCEL_AWAKEN_TALENTS.length}`,
      costText: '15,000~25,000 G',
      desc: '满足基础调教前置即可直接催化觉醒 16 项高阶调教素质（不加侵蚀度）。',
      drawerType: 'options',
      disabled: isMaster || isEnemy,
      options: ACCEL_AWAKEN_TALENTS.map((item) => {
        const owned = talent(cid, item.id) !== 0;
        const ok = item.check(cid);
        const price = Math.floor(item.cost * discount);
        return {
          label: `${talentname(item.id)} (${price.toLocaleString()}G)`,
          sub: owned ? '已觉醒' : ok ? `可催化 · ${item.desc}` : `前置：${item.req_text}`,
          active: owned,
          disabled: owned || !ok || money < price,
          acc: ACC_PARAM_BASE + 21000 + item.id,
        };
      }),
    },
    {
      id: 'deimmaturity',
      title: '性成熟催化',
      current: talent(cid, 135) ? '未熟' : '已成熟',
      costText: '10,000 G',
      desc: '消除【未熟】状态并同步触发成长后的体型/胸围重算。',
      acc: ACC_DIRECT_BASE + 7,
      disabled: talent(cid, 135) === 0 || money < 10000,
    },
    {
      id: 'omorashi_erase',
      title: '消除漏尿癖',
      current: talent(cid, 57) ? '持有' : '无',
      costText: '10,000 G',
      desc: '修复膀胱括约肌机能，移除【漏尿癖】。',
      acc: ACC_DIRECT_BASE + 11,
      disabled: talent(cid, 57) === 0 || money < 10000,
    },
    {
      id: 'extra_preg',
      title: hasExtraPreg ? '消除异常妊娠体质' : '赋予异常妊娠体质',
      current: hasExtraPreg ? '已持有' : '未持有',
      costText: hasExtraPreg ? '35,000 G' : '20,000 G',
      desc: '切换魔界异常妊娠体质标记。',
      acc: hasExtraPreg ? ACC_DIRECT_BASE + 20 : ACC_DIRECT_BASE + 19,
      disabled: isMale || money < (hasExtraPreg ? 35000 : 20000),
    },
    {
      id: 'anti_aging',
      title: '减龄魔药 (-10 岁)',
      current: activeSubject.ageText,
      costText: '20,000 G',
      desc: '服用减龄魔药令外貌年龄与种族年龄减少 10 岁。',
      acc: ACC_DIRECT_BASE + 24,
      disabled: isEnemy || money < 20000 || (cflag(cid, 451) < 18 && cflag(cid, 452) < 18),
    },
    {
      id: 'aging_up',
      title: '增龄魔药 (+10 岁)',
      tag: 'NEW',
      current: activeSubject.ageText,
      costText: '20,000 G',
      desc: '与减龄魔药对称，将外貌年龄与种族年龄增加 10 岁，防止调过头无法回退。',
      acc: ACC_DIRECT_BASE + 26,
      disabled: isEnemy || money < 20000 || cflag(cid, 451) >= 90,
    },
  ];

  // ── 4. 禁忌血脉页签（基因拓印 + 魔化体征装卸 + 封印/魂缚/变性/转生） ──
  const geneOptions = build_gene_imprint_options(cid);
  const isSoulbound = Boolean(chara(cid).stronghold.魂缚);
  const hasCaptiveMark = Boolean(chara(cid).stronghold.狂王俘虏);
  const bloodlineCards = [
    {
      id: 'gene_imprint',
      title: '魔导基因拓印 · 素质移植',
      tag: 'NEW',
      current: `可拓印 ${geneOptions.filter((g) => !g.disabled).length} 项`,
      costText: `${GENE_IMPRINT_GOLD.toLocaleString()} G + ${GENE_IMPRINT_ESSENCE} 精粹`,
      desc: '从城内已陷落供体身上拓印 1 项通用核心素质到当前受试者（自动检索可用供体）。',
      drawerType: 'options',
      disabled: isEnemy,
      options: geneOptions.map((g) => ({
        label: g.label,
        sub: g.owned
          ? '受试者已持有'
          : g.donorCount > 0
            ? `供体：${g.donors.join('、')}${g.donorCount > 3 ? '等' : ''} · ${g.desc}`
            : '城内暂无持有此素质的已陷落供体',
        active: g.owned,
        disabled: g.disabled,
        acc: g.acc,
      })),
    },
    {
      id: 'demon_traits_add',
      title: '恶魔体征改造（赋予）',
      current: [
        talent(cid, 264) && '犄角',
        talent(cid, 244) && '青肤',
        talent(cid, 245) && '恶魔翼',
        talent(cid, 246) && '恶魔尾',
        talent(cid, 247) && '恶魔眼',
      ]
        .filter(Boolean)
        .join(' / ') || '无魔化体征',
      costText: '20,000 G / 项',
      desc: '为受试者嫁接犄角、魔族青肤、恶魔翅膀、尾巴或魔眼。',
      drawerType: 'options',
      disabled: isEnemy || money < 20000,
      options: [
        { label: '赋予犄角', active: talent(cid, 264) !== 0, disabled: talent(cid, 264) !== 0 || money < 20000, acc: ACC_DIRECT_BASE + 59 },
        { label: '恶魔青肤', active: talent(cid, 244) !== 0, disabled: talent(cid, 244) !== 0 || money < 20000, acc: ACC_DIRECT_BASE + 61 },
        { label: '恶魔翅膀', active: talent(cid, 245) !== 0, disabled: talent(cid, 245) !== 0 || money < 20000, acc: ACC_DIRECT_BASE + 62 },
        { label: '恶魔尾巴', active: talent(cid, 246) !== 0, disabled: talent(cid, 246) !== 0 || money < 20000, acc: ACC_DIRECT_BASE + 63 },
        { label: '恶魔眼睛', active: talent(cid, 247) !== 0, disabled: talent(cid, 247) !== 0 || money < 20000, acc: ACC_DIRECT_BASE + 64 },
      ],
    },
    {
      id: 'demon_traits_remove',
      title: '魔化体征还原（卸除）',
      tag: 'NEW',
      current: '支持单项还原',
      costText: '10,000 G / 项',
      desc: '定向卸除不需要的犄角、青肤、恶魔翼、尾巴或魔眼，还原原有外貌。',
      drawerType: 'options',
      disabled:
        isEnemy ||
        money < 10000 ||
        (!talent(cid, 264) && !talent(cid, 244) && !talent(cid, 245) && !talent(cid, 246) && !talent(cid, 247)),
      options: [
        { label: '卸除犄角', disabled: !talent(cid, 264) || money < 10000, acc: ACC_DIRECT_BASE + 101 },
        { label: '还原魔族肤色', disabled: !talent(cid, 244) || money < 10000, acc: ACC_DIRECT_BASE + 102 },
        { label: '卸除恶魔翅膀', disabled: !talent(cid, 245) || money < 10000, acc: ACC_DIRECT_BASE + 103 },
        { label: '卸除恶魔尾巴', disabled: !talent(cid, 246) || money < 10000, acc: ACC_DIRECT_BASE + 104 },
        { label: '还原恶魔眼睛', disabled: !talent(cid, 247) || money < 10000, acc: ACC_DIRECT_BASE + 105 },
      ],
    },
    {
      id: 'demon_rebirth',
      title: '转生的秘法',
      current: get_look_info(cid, KIND.RACE) || '未知',
      costText: '50,000 G',
      desc: '进入转生仪式流程，令受试者重塑为高阶魔族种族。',
      acc: 64,
      disabled: money < 50000,
    },
    {
      id: 'shojo_regen',
      title: '处女膜再生术',
      current: talent(cid, 0) ? '完整' : '非初始状态',
      costText: '100,000 G',
      desc: '以魔导再生术修复初始状态（会留下再生记录）。',
      acc: ACC_DIRECT_BASE + 12,
      disabled: isMale || talent(cid, 0) !== 0 || money < 100000,
    },
    {
      id: 'seal_toggle',
      title: talent(cid, 273) ? '解除私处封印' : '施加私处封印',
      current: talent(cid, 273) ? '已封印' : '未封印',
      costText: '10,000 G',
      desc: '施加或解除魔导封印结界。',
      acc: talent(cid, 273) ? ACC_DIRECT_BASE + 14 : ACC_DIRECT_BASE + 13,
      disabled: isMale || money < 10000,
    },
    {
      id: 'soulbound_toggle',
      title: isSoulbound ? '魂缚的解咒' : '魂缚的诅咒',
      current: isSoulbound ? '已魂缚' : '未魂缚',
      costText: isSoulbound ? '50,000 G' : '10,000 G',
      desc: '施加或解除灵魂束缚契约。',
      acc: isSoulbound ? ACC_DIRECT_BASE + 66 : ACC_DIRECT_BASE + 65,
      disabled: isMaster || money < (isSoulbound ? 50000 : 10000),
    },
    {
      id: 'encharmed_erase',
      title: '狂王俘虏的消去',
      current: hasCaptiveMark ? '存在印记' : '无印记',
      costText: '50,000 G',
      desc: '洗去狂王残留在灵魂上的支配印记。',
      acc: ACC_DIRECT_BASE + 67,
      disabled: isMaster || !hasCaptiveMark || money < 50000,
    },
    {
      id: 'trans_sex',
      title: '性别转换术',
      current: isMale ? '男性' : '女性',
      costText: '200,000 G',
      desc: '彻底重塑受试者的生理性别。',
      acc: ACC_DIRECT_BASE + 21,
      disabled: money < 200000 || isEnemy,
    },
  ];

  // ── 5. 造物工坊页签（全局设施 + 闭关特训队列） ──
  const missing = missing_first_partners(cid);
  const workshopCards = [
    {
      id: 'open_patrol',
      title: '开启助手暗室托教（3日代训）',
      tag: '新设',
      current: retreat.active
        ? `${retreat.is_patrol ? '特训中' : '闭关中'}(${retreat.shifts_left}半日)`
        : '待机可托教',
      costText: '按助手身价计津贴',
      desc: `指派一名空闲助手带【${activeSubject.name}】暗室代训 3 天（倾心侍奉 / 堕落开发 / 四感专攻），真实执教产宝珠，期满呈献战报并可一键升级。`,
      acc: ACC_DIRECT_BASE + 124,
      disabled: isMaster || isEnemy || cflag(cid, 1) !== 0,
    },
    {
      id: 'open_retreat',
      title: '开启暗室闭关特训（高阶素质）',
      tag: '融合',
      current: retreat.active
        ? `${retreat.is_patrol ? '特训中' : '闭关中'}(${retreat.shifts_left}半日)`
        : '待机可开课',
      costText: '25,000~50,000 G',
      desc: `为当前受试者【${activeSubject.name}】指派已陷落助手闭关 2~3 天，代劳习得【四狂 / 四淫 / 极度受虐 / 两穴狂】。`,
      acc: ACC_DIRECT_BASE + 123,
      disabled: isMaster || isEnemy || retreat.active || cflag(cid, 1) !== 0,
    },
    {
      id: 'open_atelier',
      title: '魔城领地 / 炼金工坊',
      current: '不占时段',
      costText: '直达面板',
      desc: '进入自动炼金大釜、领地采集园与精粹凝练工作台。',
      acc: 88,
      disabled: false,
    },
    {
      id: 'tentacles',
      title: '购买触手生物',
      current: game.stronghold.触手生物 ? '已解锁' : '未解锁',
      costText: '50,000 G',
      desc: '在实验室培育魔界触手生物，解锁全套触手调教指令。',
      acc: 50,
      disabled: game.stronghold.触手生物 !== 0 || money < 50000,
    },
    {
      id: 'life_cradle',
      title: '生命摇篮 · 定制新角色',
      current: (() => {
        const capBonus = era.print && era.print._s ? 48 : 0;
        let cap = 90 + capBonus;
        if (game.event.人间界征服完了 === 0) cap = 60 + capBonus;
        else if (
          game.event.精灵领域征服完了 === 0 &&
          game.event.龙山征服完了 === 0 &&
          game.event.天界征服完了 === 0
        ) cap = 65 + capBonus;
        else if (
          game.event.精灵领域征服完了 * game.event.龙山征服完了 === 0 &&
          game.event.龙山征服完了 * game.event.天界征服完了 === 0 &&
          game.event.天界征服完了 * game.event.精灵领域征服完了 === 0
        ) cap = 70 + capBonus;
        else if (
          game.event.精灵领域征服完了 === 0 ||
          game.event.龙山征服完了 === 0 ||
          game.event.天界征服完了 === 0
        ) cap = 75 + capBonus;
        else if (game.invasion.亲卫队砦侵攻度 < 15) cap = 80 + capBonus;
        return `当前 ${era.getAddedCharacters().length}/${cap} 人`;
      })(),
      costText: '500,000 G 起',
      desc: '按自定义种族、外观与素质从零培育一名全新角色。',
      acc: 68,
      disabled: money < 500000,
    },
    {
      id: 'life_partner',
      title: '生命摇篮 · 补录对象',
      current: missing.length ? `待补录 ${missing.length} 项` : '无可补录项',
      costText: '免费',
      desc: '仅补录定制角色空缺的初吻或初体验对象，不改变经验和素质。',
      acc: ACC_DIRECT_BASE + 69,
      disabled: !missing.length,
    },
    {
      id: 'summon_shadow',
      title: '召唤影之仆从',
      current: `魔王 LV.${cflag(MASTER, 9)}`,
      costText: '100,000 G + 30级',
      desc: '消耗等级与祭品储备，按收录编号 150~199 召唤影之仆从。',
      acc: 56,
      disabled: money < 100000 || cflag(MASTER, 9) < 30 || game.invasion.肉便器数 < 30,
    },
    {
      id: 'resurrection',
      title: '死者苏生',
      current: `勋章 ${medals} 枚`,
      costText: '1 枚勋章',
      desc: '唤回已阵亡或被处决并登记在案的勇者灵魂。',
      acc: 51,
      disabled: medals < 1,
    },
    {
      id: 'given_life',
      title: '赋予生命（解除短命）',
      current: `勋章 ${medals} 枚`,
      costText: '1 枚勋章',
      desc: '清除因禁忌药物导致的短命倒计时。',
      acc: 52,
      disabled: medals < 1,
    },
    {
      id: 'cure_insane',
      title: '安抚崩坏的心',
      current: `勋章 ${medals} 枚`,
      costText: '30 枚勋章',
      desc: '治愈精神崩坏或疯狂状态，令受试者重获清醒。',
      acc: 54,
      disabled: medals < 30,
    },
    {
      id: 'chastity_key',
      title: '寻访贞操带钥匙',
      current: `勋章 ${medals} 枚`,
      costText: '1 枚勋章',
      desc: '找回遗失的贞操带钥匙，解除锁定状态。',
      acc: 55,
      disabled: medals < 1,
    },
    {
      id: 'legacy_accel',
      title: '经典洗脑与闭关全员入口',
      current: '兼容入口',
      costText: '免消耗',
      desc: '打开旧版 [89] 选人总览，适合习惯经典快捷键流程的玩家。',
      acc: 89,
      disabled: false,
    },
  ];

  return {
    gold: `${money.toLocaleString()} G`,
    goldRaw: money,
    medals,
    essence,
    elixirCount,
    discountPct,
    dateLabel: `第 ${era_flag.day_count + 1} 日`,
    periodLabel: era_flag.time === 0 ? '午前' : '午后',
    lastNotice: last_notice,
    subjects,
    activeSubject,
    statSteppers,
    activeRetreats: build_active_retreats(),
    tabs: {
      appearance: appearanceCards,
      mind: mindCards,
      vitality: vitalityCards,
      bloodline: bloodlineCards,
      workshop: workshopCards,
    },
  };
}

/**
 * 执行现代壳层整型加速器指令（1000000+ / 2000000+ / 3000000+）。
 * 返回 `{ subject_cid, notice, spent, delegateTo }`。
 */
async function handle_labo_modern_action(acc, current_subject, rand, legacy_handlers = {}) {
  let cid = resolve_initial_subject(current_subject);
  const name = chara_callname(cid);
  const ok = (text, spent = true) => ({ subject_cid: cid, notice: { type: 'ok', text }, spent });
  const warn = (text) => ({ subject_cid: cid, notice: { type: 'warn', text }, spent: false });

  // 1. 切换受试者（1000000 + cid）
  if (acc >= ACC_SUBJECT_BASE && acc < ACC_DIRECT_BASE) {
    const next_cid = acc - ACC_SUBJECT_BASE;
    if (is_valid_subject(next_cid)) {
      return {
        subject_cid: next_cid,
        notice: { type: 'info', text: `已将实验台受试者切换为【${chara_callname(next_cid)}】。` },
        spent: false,
      };
    }
    return warn('目标角色当前不可选或处于濒死状态。');
  }

  // 2. 直执类动作（2000000 + code）
  if (acc >= ACC_DIRECT_BASE && acc < ACC_PARAM_BASE) {
    const code = acc - ACC_DIRECT_BASE;
    const isMaster = cid === MASTER;
    const isMale = talent(cid, 122) !== 0;
    const isFuta = talent(cid, 121) !== 0;
    const isEnemy = cflag(cid, 1) === 2;
    if (!isMaster && cflag(cid, 1) === 13) {
      return warn(`${name}正在界域总督府驻守，无法在秘密实验室进行操作。`);
    }
    const discount = has_maou_talent('2B') ? 0.75 : 1.0;

    switch (code) {
      case 0: {
        // 丰胸改造
        if (isMale) return warn(`${name}无法进行丰胸改造。`);
        if (talent(cid, 119)) return warn(`${name}已达到超乳上限。`);
        const cost = talent(cid, 110) || talent(cid, 114) ? 50000 : 20000;
        if (era_flag.money < cost) return warn(`金币不足（需要 ${cost.toLocaleString()} G）。`);
        if (talent(cid, 116)) {
          chara(cid).chara.绝壁 = 0;
          chara(cid).chara.贫乳 = 1;
        } else if (talent(cid, 109)) {
          chara(cid).chara.贫乳 = 0;
        } else if (talent(cid, 110)) {
          chara(cid).chara.巨乳 = 0;
          chara(cid).chara.爆乳 = 1;
        } else if (talent(cid, 114)) {
          chara(cid).chara.爆乳 = 0;
          chara(cid).chara.超乳 = 1;
        } else {
          chara(cid).chara.巨乳 = 1;
        }
        pay(cost);
        regen_bust(cid, rand, 1);
        return ok(`已为【${name}】完成丰胸改造，当前档位：${get_bust_label(cid)}（-${cost.toLocaleString()} G）。`);
      }
      case 1: {
        // 平胸改造
        if (isMale) return warn(`${name}无法进行平胸改造。`);
        if (talent(cid, 116)) return warn(`${name}已达到绝壁下限。`);
        if (era_flag.money < 10000) return warn('金币不足（需要 10,000 G）。');
        if (talent(cid, 119)) {
          chara(cid).chara.超乳 = 0;
          chara(cid).chara.爆乳 = 1;
        } else if (talent(cid, 114)) {
          chara(cid).chara.爆乳 = 0;
          chara(cid).chara.巨乳 = 1;
        } else if (talent(cid, 110)) {
          chara(cid).chara.巨乳 = 0;
        } else if (talent(cid, 109)) {
          chara(cid).chara.贫乳 = 0;
          chara(cid).chara.绝壁 = 1;
        } else {
          chara(cid).chara.贫乳 = 1;
        }
        pay(10000);
        regen_bust(cid, rand, -1);
        return ok(`已为【${name}】完成平胸改造，当前档位：${get_bust_label(cid)}（-10,000 G）。`);
      }
      case 2: {
        if (isMale || talent(cid, 109) || talent(cid, 116)) return warn(`${name}当前体型无法改造母乳体质。`);
        if (talent(cid, 130)) return warn(`${name}已持有母乳体质。`);
        if (era_flag.money < 50000) return warn('金币不足（需要 50,000 G）。');
        chara(cid).chara.母乳体质 = 1;
        pay(50000);
        n_breast_grow(cid, rand);
        return ok(`已为【${name}】赋予【母乳体质】（-50,000 G）。`);
      }
      case 10: {
        if (!talent(cid, 130)) return warn(`${name}未持有母乳体质。`);
        if (era_flag.money < 10000) return warn('金币不足（需要 10,000 G）。');
        chara(cid).chara.母乳体质 = 0;
        pay(10000);
        n_breast_reverse(cid, rand);
        return ok(`已消除【${name}】的【母乳体质】（-10,000 G）。`);
      }
      case 4: {
        if (isMale || !isFuta) return warn(`${name}没有可消去的扶她体质。`);
        if (era_flag.money < 10000) return warn('金币不足（需要 10,000 G）。');
        chara(cid).chara.扶她 = 0;
        pay(10000);
        return ok(`已为【${name}】消除【扶她】（-10,000 G）。`);
      }
      case 5: {
        if (talent(cid, 124)) return warn(`${name}已有动物耳朵。`);
        if (era_flag.money < 2000) return warn('金币不足（需要 2,000 G）。');
        chara(cid).chara.动物耳朵 = 1;
        pay(2000);
        return ok(`已为【${name}】赋予【动物耳朵】（-2,000 G）。`);
      }
      case 6: {
        if (!talent(cid, 124)) return warn(`${name}没有动物耳朵。`);
        if (era_flag.money < 1000) return warn('金币不足（需要 1,000 G）。');
        chara(cid).chara.动物耳朵 = 0;
        pay(1000);
        return ok(`已为【${name}】去除【动物耳朵】（-1,000 G）。`);
      }
      case 7: {
        if (!talent(cid, 135)) return warn(`${name}不是未熟状态。`);
        if (era_flag.money < 10000) return warn('金币不足（需要 10,000 G）。');
        chara(cid).train.未熟 = 0;
        if (cid === MASTER) {
          if ((isMale || isFuta) && (talent(cid, 318) === 2 || talent(cid, 318) === 3)) {
            chara(cid).chara.阴茎的状态 = rand(2) === 0 ? 1 : 0;
          }
        } else {
          if ((isMale || isFuta) && talent(cid, 318) > 1) {
            chara(cid).chara.阴茎的状态 = Math.max(0, talent(cid, 318) - rand(2));
          }
          if (!isMale) regen_bust(cid, rand);
        }
        pay(10000);
        return ok(`已为【${name}】消除【未熟】，身体发育完成（-10,000 G）。`);
      }
      case 8: {
        if (isMaster || isEnemy) return warn('该角色不可执行记忆消去。');
        if (era_flag.money < 100000) return warn('金币不足（需要 100,000 G）。');
        if (chara(cid).chara.育儿中) await child_care_change_nurse(cid, rand);
        for (let i = 0; i < 50; i += 1) era.set(`abl:${cid}:${i}`, 0);
        for (let i = 0; i < 4; i += 1) era.set(`mark:${cid}:${i}`, 0);
        for (let i = 0; i <= 100; i += 1) {
          if (era.get(`juel:${cid}:${i}`) !== undefined) era.set(`juel:${cid}:${i}`, 0);
        }
        chara(cid).chara.好感度 = 0;
        chara(cid).stronghold.爱慕 = 0;
        chara(cid).stronghold.淫乱 = 0;
        chara(cid).event.盲从 = 0;
        pay(100000);
        return ok(`已清除【${name}】的调教能力、刻印与宝珠记录（-100,000 G）。`);
      }
      case 9: {
        if (talent(cid, 125)) return warn(`${name}已是白虎状态。`);
        if (era_flag.money < 5000) return warn('金币不足（需要 5,000 G）。');
        chara(cid).stronghold.白虎 = 1;
        chara(cid).chara.阴毛状态 = 1;
        chara(cid).chara.阴毛生长极限 = 1;
        pay(5000);
        return ok(`已为【${name}】完成永久脱毛（-5,000 G）。`);
      }
      case 11: {
        if (!talent(cid, 57)) return warn(`${name}没有漏尿癖。`);
        if (era_flag.money < 10000) return warn('金币不足（需要 10,000 G）。');
        chara(cid).event.漏尿癖 = 0;
        pay(10000);
        return ok(`已消除【${name}】的【漏尿癖】（-10,000 G）。`);
      }
      case 12: {
        if (isMale || talent(cid, 0)) return warn(`${name}无需处女膜再生。`);
        if (era_flag.money < 100000) return warn('金币不足（需要 100,000 G）。');
        chara(cid).chara.处女 = 1;
        chara(cid).stronghold.处女膜已再生 = 1;
        pay(100000);
        return ok(`已为【${name}】完成处女膜再生术（-100,000 G）。`);
      }
      case 13: {
        if (isMale || talent(cid, 273)) return warn(`${name}无法施加私处封印。`);
        if (era_flag.money < 10000) return warn('金币不足（需要 10,000 G）。');
        chara(cid).chara.私处封印 = 1;
        pay(10000);
        return ok(`已为【${name}】施加【私处封印】（-10,000 G）。`);
      }
      case 14: {
        if (!talent(cid, 273)) return warn(`${name}当前没有私处封印。`);
        if (era_flag.money < 10000) return warn('金币不足（需要 10,000 G）。');
        chara(cid).chara.私处封印 = 0;
        pay(10000);
        return ok(`已解除【${name}】的【私处封印】（-10,000 G）。`);
      }
      case 15: {
        if (legacy_handlers.tatoo_set_off) {
          await legacy_handlers.tatoo_set_off();
          return { subject_cid: cid, notice: { type: 'info', text: '已返回实验室主面板。' }, spent: false };
        }
        return warn('刺青模块未就绪。');
      }
      case 19: {
        if (isMale || chara(cid).stronghold.异常妊娠体质) return warn(`${name}无法赋予异常妊娠体质。`);
        if (era_flag.money < 20000) return warn('金币不足（需要 20,000 G）。');
        chara(cid).stronghold.异常妊娠体质 = 1;
        pay(20000);
        return ok(`已为【${name}】赋予【异常妊娠体质】（-20,000 G）。`);
      }
      case 20: {
        if (!chara(cid).stronghold.异常妊娠体质) return warn(`${name}未持有异常妊娠体质。`);
        if (era_flag.money < 35000) return warn('金币不足（需要 35,000 G）。');
        chara(cid).stronghold.异常妊娠体质 = 0;
        pay(35000);
        return ok(`已消除【${name}】的【异常妊娠体质】（-35,000 G）。`);
      }
      case 21: {
        if (isEnemy) return warn(`${name}尚未处于统治之下。`);
        if (era_flag.money < 200000) return warn('金币不足（需要 200,000 G）。');
        if (isMale) {
          chara(cid).chara.男人 = 0;
          chara(cid).chara.处女 = 1;
          chara(cid).chara.扶她 = 0;
        } else {
          chara(cid).chara.男人 = 1;
          chara(cid).chara.处女 = 0;
          chara(cid).chara.扶她 = 0;
          chara(cid).train.童贞 = 1;
        }
        pay(200000);
        return ok(`已为【${name}】完成性别转换，当前：${talent(cid, 122) ? '男性' : '女性'}（-200,000 G）。`);
      }
      case 22: {
        if (legacy_handlers.set_free_train) {
          await legacy_handlers.set_free_train();
          return { subject_cid: cid, notice: { type: 'info', text: '已完成自由局部调教设定。' }, spent: false };
        }
        return warn('局部调教模块未就绪。');
      }
      case 23: {
        if (isMaster) return warn('魔王不可进行路线互换。');
        if (era_flag.money < 500000) return warn('金币不足（需要 500,000 G）。');
        const canToLust =
          talent(cid, 85) &&
          abl(cid, 11) >= 3 &&
          exp_of(cid, 2) >= 50 &&
          !talent(cid, 76) &&
          mark(cid, 1) === 3;
        const canToLove =
          talent(cid, 76) &&
          abl(cid, 10) >= 3 &&
          exp_of(cid, 21) >= 200 &&
          !talent(cid, 85) &&
          mark(cid, 2) === 3 &&
          abl(cid, 16) >= 3;
        if (canToLust) {
          chara(cid).stronghold.爱慕 = 0;
          chara(cid).stronghold.淫乱 = 1;
          pay(500000);
          let syncNote = '';
          try {
            const { sync_fallen_level_to_maou } = require('#/event/event-aftertrain');
            const sr = await sync_fallen_level_to_maou(cid, { silent: true });
            if (sr && sr.synced) {
              syncNote = ` 等级已追平至 Lv.${sr.to_lv}（体力与气力补满）。`;
            }
          } catch (_) {}
          return ok(`【${name}】的路线已从【爱慕】转换为【淫乱】（-500,000 G）。${syncNote}`);
        }
        if (canToLove) {
          chara(cid).stronghold.淫乱 = 0;
          chara(cid).stronghold.爱慕 = 1;
          pay(500000);
          let syncNote = '';
          try {
            const { sync_fallen_level_to_maou } = require('#/event/event-aftertrain');
            const sr = await sync_fallen_level_to_maou(cid, { silent: true });
            if (sr && sr.synced) {
              syncNote = ` 等级已追平至 Lv.${sr.to_lv}（体力与气力补满）。`;
            }
          } catch (_) {}
          return ok(`【${name}】的路线已从【淫乱】转换为【爱慕】（-500,000 G）。${syncNote}`);
        }
        return warn(`${name}尚未满足路线互换所需的刻印与能力前置条件。`);
      }
      case 24: {
        if (isEnemy) return warn(`${name}尚未处于统治之下。`);
        if (era_flag.money < 20000) return warn('金币不足（需要 20,000 G）。');
        if (cflag(cid, 451) < 18 && cflag(cid, 452) < 18) return warn(`${name}已无法再变年轻。`);
        chara(cid).chara.年龄 = Math.max(8, cflag(cid, 451) - 10);
        chara(cid).chara.种族年龄 = Math.max(8, cflag(cid, 452) - 10);
        pay(20000);
        return ok(`【${name}】服下减龄魔药，当前年龄：${get_age_text(cid)}（-20,000 G）。`);
      }
      case 26: {
        // NEW: 增龄魔药 (+10 岁)
        if (isEnemy) return warn(`${name}尚未处于统治之下。`);
        if (era_flag.money < 20000) return warn('金币不足（需要 20,000 G）。');
        if (cflag(cid, 451) >= 90) return warn(`${name}已达到增龄上限。`);
        chara(cid).chara.年龄 = cflag(cid, 451) + 10;
        chara(cid).chara.种族年龄 = cflag(cid, 452) + 10;
        pay(20000);
        return ok(`【${name}】服下增龄魔药，当前年龄：${get_age_text(cid)}（-20,000 G）。`);
      }
      case 30:
      case 31:
      case 32:
      case 33: {
        const map = {
          30: [5000, 64, '不怕脏'],
          31: [8000, 133, '早泄'],
          32: [10000, 132, '幼稚'],
          33: [10000, 83, '抖S'],
        };
        const [cost, tid, lbl] = map[code];
        if (isMaster || (!talent(cid, 85) && !talent(cid, 76))) return warn('仅对已取得爱慕或淫乱的助手可用。');
        if (talent(cid, tid)) return warn(`${name}已持有【${lbl}】。`);
        if (era_flag.money < cost) return warn(`金币不足（需要 ${cost.toLocaleString()} G）。`);
        era.set(`talent:${cid}:${tid}`, 1);
        pay(cost);
        return ok(`已为助手【${name}】赋予【${lbl}】（-${cost.toLocaleString()} G）。`);
      }
      case 59:
      case 61:
      case 62:
      case 63:
      case 64: {
        const demonAddMap = {
          59: [264, '角', '犄角'],
          61: [244, '恶魔肌肤', '恶魔青肤'],
          62: [245, '恶魔翅膀', '恶魔翅膀'],
          63: [246, '恶魔尾巴', '恶魔尾巴'],
          64: [247, '恶魔眼睛', '恶魔眼睛'],
        };
        const [tid, field, lbl] = demonAddMap[code];
        if (isEnemy) return warn(`${name}尚未处于统治之下。`);
        if (talent(cid, tid)) return warn(`${name}已持有【${lbl}】。`);
        if (era_flag.money < 20000) return warn('金币不足（需要 20,000 G）。');
        if (tid === 244) {
          chara(cid).chara.白皙 = 0;
          chara(cid).chara.褐色肌肤 = 0;
        }
        chara(cid).chara[field] = 1;
        pay(20000);
        return ok(`已为【${name}】赋予【${lbl}】（-20,000 G）。`);
      }
      case 65: {
        if (isMaster || chara(cid).stronghold.魂缚) return warn(`${name}无法施加魂缚。`);
        if (era_flag.money < 10000) return warn('金币不足（需要 10,000 G）。');
        chara(cid).stronghold.魂缚 = 1;
        pay(10000);
        return ok(`已对【${name}】施加【魂缚的诅咒】（-10,000 G）。`);
      }
      case 66: {
        if (isMaster || !chara(cid).stronghold.魂缚) return warn(`${name}当前没有魂缚。`);
        if (era_flag.money < 50000) return warn('金币不足（需要 50,000 G）。');
        chara(cid).stronghold.魂缚 = 0;
        pay(50000);
        return ok(`已解除【${name}】的【魂缚】（-50,000 G）。`);
      }
      case 67: {
        if (isMaster || !chara(cid).stronghold.狂王俘虏) return warn(`${name}没有狂王俘虏印记。`);
        if (era_flag.money < 50000) return warn('金币不足（需要 50,000 G）。');
        chara(cid).stronghold.狂王俘虏 = 0;
        pay(50000);
        return ok(`已消除【${name}】身上的【狂王俘虏】印记（-50,000 G）。`);
      }
      case 69: {
        if (cid !== current_subject || !missing_first_partners(cid).length) {
          return warn('当前角色没有可补录的对象。');
        }
        if (await supplement_first_partner(cid)) return ok(`已更新【${name}】的对象记录。`, false);
        return { subject_cid: cid, notice: null, spent: false };
      }
      case 74: {
        if (isEnemy || talent(cid, 257)) return warn(`${name}已持有魔法耐性或不可改造。`);
        if (era_flag.money < 50000) return warn('金币不足（需要 50,000 G）。');
        chara(cid).chara.魔法耐性 = 1;
        pay(50000);
        return ok(`已为【${name}】赋予【魔法耐性】（-50,000 G）。`);
      }
      case 101:
      case 102:
      case 103:
      case 104:
      case 105: {
        // NEW: 魔化体征还原
        const remMap = {
          101: [264, '角', '犄角'],
          102: [244, '恶魔肌肤', '魔族肤色'],
          103: [245, '恶魔翅膀', '恶魔翅膀'],
          104: [246, '恶魔尾巴', '恶魔尾巴'],
          105: [247, '恶魔眼睛', '恶魔眼睛'],
        };
        const [tid, field, lbl] = remMap[code];
        if (!talent(cid, tid)) return warn(`${name}未持有【${lbl}】。`);
        if (era_flag.money < 10000) return warn('金币不足（需要 10,000 G）。');
        chara(cid).chara[field] = 0;
        pay(10000);
        return ok(`已为【${name}】还原并卸除【${lbl}】（-10,000 G）。`);
      }
      case 110: {
        // NEW: 善恶 +50
        if (era_flag.money < 12000) return warn('金币不足（需要 12,000 G）。');
        const nextVal = Math.min(250, cflag(cid, 151) + 50);
        era.set(`cflag:${cid}:151`, nextVal);
        pay(12000);
        return ok(`【${name}】善恶值向秩序侧回调至 ${nextVal}（-12,000 G）。`);
      }
      case 111: {
        // NEW: 善恶 -50
        if (era_flag.money < 12000) return warn('金币不足（需要 12,000 G）。');
        const nextVal = Math.max(-250, cflag(cid, 151) - 50);
        era.set(`cflag:${cid}:151`, nextVal);
        pay(12000);
        return ok(`【${name}】善恶值向深渊侧偏移至 ${nextVal}（-12,000 G）。`);
      }
      case 112: {
        // NEW: 信仰 +25
        if (isMaster) return warn('魔王无需信仰重铸。');
        if (era_flag.money < 15000) return warn('金币不足（需要 15,000 G）。');
        const nextVal = Math.min(100, cflag(cid, 152) + 25);
        era.set(`cflag:${cid}:152`, nextVal);
        pay(15000);
        return ok(`【${name}】的信仰值已灌注提升至 ${nextVal}（-15,000 G）。`);
      }
      case 113: {
        // NEW: 信仰 -25
        if (isMaster) return warn('魔王无需信仰重铸。');
        if (era_flag.money < 15000) return warn('金币不足（需要 15,000 G）。');
        const nextVal = Math.max(0, cflag(cid, 152) - 25);
        era.set(`cflag:${cid}:152`, nextVal);
        pay(15000);
        return ok(`【${name}】的旧神信仰值已削弱至 ${nextVal}（-15,000 G）。`);
      }
      case 114: {
        // NEW: 精神创伤净化
        if (isMaster || cflag(cid, 130) <= 0) return warn(`${name}没有可净化的畏惧/隶属印记。`);
        if (era_flag.money < 20000) return warn('金币不足（需要 20,000 G）。');
        era.set(`cflag:${cid}:130`, 0);
        era.set(`cflag:${cid}:131`, 0);
        pay(20000);
        return ok(`已彻底净化【${name}】的精神创伤与外部隶属印记（-20,000 G）。`);
      }
      case 120: {
        // 融合：洗脑消反抗刻印
        const markReb = mark(cid, 3);
        const cost = Math.floor(6000 * discount);
        if (isMaster || markReb <= 0 || talent(cid, 152) !== 0) return warn('不满足洗脑消除反抗刻印的条件。');
        if (era_flag.money < cost) return warn(`金币不足（需要 ${cost.toLocaleString()} G）。`);
        pay(cost);
        era.set(`mark:${cid}:3`, markReb - 1);
        apply_brainwash_stat_toll(cid, 5, 80, 10);
        const notes = add_brainwash_erosion(cid, 20);
        return ok(
          `已抹去【${name}】1 级反抗刻印（现 LV.${markReb - 1}，侵蚀+20%${notes.length ? '，触发侵蚀阶段跃迁' : ''}，-${cost.toLocaleString()} G）。`,
        );
      }
      case 121: {
        // 融合：击碎【不受洗脑】
        const cost = Math.floor(35000 * discount);
        if (isMaster || !talent(cid, 152)) return warn(`${name}未持有【不受洗脑】。`);
        if (era_flag.money < cost || chara(0).dungeon.气力 < 200) return warn('金币或魔王气力不足。');
        pay(cost);
        chara(0).dungeon.气力 = Math.max(0, chara(0).dungeon.气力 - 200);
        era.set(`talent:${cid}:152`, 0);
        era.set(`talent:${cid}:381`, 0);
        add_brainwash_erosion(cid, 30);
        return ok(`已击碎【${name}】的【不受洗脑】防线（侵蚀+30%，-${cost.toLocaleString()} G）。`);
      }
      case 122: {
        // 融合：灵魂温养 -20% 侵蚀
        const bw = get_brainwash_status(cid);
        if (isMaster || bw.erosion <= 0) return warn(`${name}当前没有洗脑侵蚀度。`);
        const elixirCnt = era.get('cflag:0:9374') || 0;
        if (elixirCnt > 0) {
          era.add('cflag:0:9374', -1);
          add_brainwash_erosion(cid, -20);
          return ok(`消耗 1 瓶星界灵药温养灵魂，【${name}】侵蚀度降至 ${get_brainwash_status(cid).erosion}%。`, false);
        }
        if (era_flag.money < 25000) return warn('星界灵药与金币均不足（需 25,000 G）。');
        pay(25000);
        add_brainwash_erosion(cid, -20);
        return ok(`已完成灵魂温养，【${name}】侵蚀度降至 ${get_brainwash_status(cid).erosion}%（-25,000 G）。`);
      }
      case 123: {
        // 融合：打开当前受试者的高阶闭关选课流程
        if (isMaster || isEnemy || cflag(cid, 1) !== 0) return warn(`${name}当前状态不可安排闭关特训。`);
        await open_mentor_retreat_submenu(cid);
        return { subject_cid: cid, notice: { type: 'info', text: '已返回实验室工作台。' }, spent: false };
      }
      case 124: {
        // 助手暗室托教（3日代训）
        if (isMaster || isEnemy || cflag(cid, 1) !== 0) return warn(`${name}当前状态不可安排暗室托教。`);
        await open_mentor_patrol_submenu(cid);
        return { subject_cid: cid, notice: { type: 'info', text: '已返回实验室工作台。' }, spent: false };
      }
      default:
        return warn('未识别的实验室指令。');
    }
  }

  // 3. 参数化抽屉动作（3000000 + group * 1000 + val）
  if (acc >= ACC_PARAM_BASE) {
    const offset = acc - ACC_PARAM_BASE;
    const group = Math.floor(offset / 1000);
    const val = offset % 1000;
    const isMaster = cid === MASTER;
    const isMale = talent(cid, 122) !== 0;
    const isFuta = talent(cid, 121) !== 0;
    if (!isMaster && cflag(cid, 1) === 13) {
      return warn(`${name}正在界域总督府驻守，无法在秘密实验室进行操作。`);
    }
    const isEnemy = cflag(cid, 1) === 2;
    const discount = has_maou_talent('2B') ? 0.75 : 1.0;

    switch (group) {
      case 1: {
        // 发色
        if (era_flag.money < 5000) return warn('金币不足（需要 5,000 G）。');
        chara(cid).chara.头发颜色 = val;
        pay(5000);
        return ok(`已将【${name}】发色更改为【${get_look_info(cid, KIND.HAIR_COLOR_ALT)}】（-5,000 G）。`);
      }
      case 2: {
        // 肤色
        if (era_flag.money < 5000) return warn('金币不足（需要 5,000 G）。');
        chara(cid).chara.白皙 = val === 1 ? 1 : 0;
        chara(cid).chara.褐色肌肤 = val === 2 ? 1 : 0;
        if (val !== 3) chara(cid).chara.恶魔肌肤 = 0;
        pay(5000);
        return ok(`已将【${name}】肤色调整为【${get_skin_label(cid)}】（-5,000 G）。`);
      }
      case 3: {
        // NEW: 瞳色
        if (era_flag.money < 5000) return warn('金币不足（需要 5,000 G）。');
        era.set(`talent:${cid}:306`, val);
        pay(5000);
        return ok(`已将【${name}】瞳色改写为【${get_look_info(cid, KIND.EYE_COLOR)}】（-5,000 G）。`);
      }
      case 4:
      case 5:
      case 6:
      case 7: {
        // NEW: 发型四维（301/302/303/304）
        if (era_flag.money < 3000) return warn('金币不足（需要 3,000 G）。');
        const tid = 297 + group; // 4->301, 5->302, 6->303, 7->304
        era.set(`talent:${cid}:${tid}`, val);
        pay(3000);
        return ok(`已为【${name}】完成发型精修（-3,000 G）。`);
      }
      case 8:
      case 9:
      case 10: {
        // NEW: 体型(308)/眼型(305)/唇形(307)
        if (era_flag.money < 8000) return warn('金币不足（需要 8,000 G）。');
        const tidMap = { 8: 308, 9: 305, 10: 307 };
        era.set(`talent:${cid}:${tidMap[group]}`, val);
        pay(8000);
        return ok(`已为【${name}】完成体型/五官微调（-8,000 G）。`);
      }
      case 11: {
        // NEW: 细节特征 A (309)
        if (era_flag.money < 5000) return warn('金币不足（需要 5,000 G）。');
        era.set(`talent:${cid}:309`, val);
        pay(5000);
        return ok(`已为【${name}】重塑外观细节（-5,000 G）。`);
      }
      case 12: {
        // NEW: 毛囊与造型 (310/311/125)
        if (era_flag.money < 5000) return warn('金币不足（需要 5,000 G）。');
        if (val === 1) {
          chara(cid).stronghold.白虎 = 1;
          chara(cid).chara.阴毛状态 = 1;
          chara(cid).chara.阴毛生长极限 = 1;
        } else {
          chara(cid).stronghold.白虎 = 0;
          const levelMap = { 2: 100, 3: 250, 4: 450 };
          const lvVal = levelMap[val] || 250;
          chara(cid).chara.阴毛状态 = lvVal;
          chara(cid).chara.阴毛生长极限 = Math.max(lvVal, 300);
        }
        pay(5000);
        return ok(`已为【${name}】更新毛囊与造型设定（-5,000 G）。`);
      }
      case 13:
      case 14: {
        // NEW: 魅力点(312) / 小癖好(313)
        if (era_flag.money < 6000) return warn('金币不足（需要 6,000 G）。');
        era.set(`talent:${cid}:${group === 13 ? 312 : 313}`, val);
        pay(6000);
        return ok(`已更新【${name}】的${group === 13 ? '魅力点' : '小癖好'}档案（-6,000 G）。`);
      }
      case 15: {
        // 扶她化 / 形态重塑（修复男性误写扶她的 Bug）
        if (isEnemy) return warn(`${name}尚未处于统治之下。`);
        const shape = Math.max(0, Math.min(4, val));
        const cost = isFuta || isMale ? 20000 : 50000;
        if (era_flag.money < cost) return warn(`金币不足（需要 ${cost.toLocaleString()} G）。`);
        if (isMale) {
          chara(cid).stronghold.肉芽诅咒 = 0;
          chara(cid).chara.阴茎的状态 = shape;
        } else {
          const wasFuta = isFuta;
          chara(cid).chara.扶她 = 1;
          chara(cid).stronghold.肉芽诅咒 = 0;
          chara(cid).chara.阴茎的状态 = shape;
          if (!wasFuta) chara(cid).train.童贞 = 1;
        }
        pay(cost);
        return ok(`已将【${name}】形态重塑为【${FUTANARI_SHAPES[shape]}】（-${cost.toLocaleString()} G）。`);
      }
      case 16: {
        // 感觉封锁 / 解除
        const part = BLOCK_FEELING_PARTS[val];
        if (!part || (part.femaleOnly && isMale)) return warn('无效部位。');
        if (era_flag.money < 20000) return warn('金币不足（需要 20,000 G）。');
        const curT = talent(cid, part.talentId);
        const isBlocked = (curT & 2) !== 0;
        era.set(`talent:${cid}:${part.talentId}`, isBlocked ? curT & ~2 : curT | 2);
        pay(20000);
        return ok(
          `已为【${name}】${isBlocked ? '解除' : '施加'}【${isMale ? part.labelMale : part.labelFemale}】封锁（-20,000 G）。`,
        );
      }
      case 17: {
        // NEW: 常识篡改【日常】
        const bw = get_brainwash_status(cid);
        if (isMaster || (bw.erosion < 15 && !talent(cid, 283))) return warn('需要洗脑侵蚀度 ≥ 15% 方可刻录日常常识。');
        if (era_flag.money < 15000) return warn('金币不足（需要 15,000 G）。');
        era.set(`talent:${cid}:283`, val);
        pay(15000);
        return ok(`已为【${name}】定向刻录日常常识：【${get_look_info(cid, KIND.COMMON_SENSE_DAILY)}】（-15,000 G）。`);
      }
      case 18: {
        // NEW: 常识篡改【战斗】
        const bw = get_brainwash_status(cid);
        if (isMaster || (bw.erosion < 50 && !talent(cid, 281))) return warn('需要洗脑侵蚀度 ≥ 50% 方可刻录战斗常识。');
        if (era_flag.money < 25000) return warn('金币不足（需要 25,000 G）。');
        era.set(`talent:${cid}:281`, val);
        pay(25000);
        return ok(`已为【${name}】定向刻录战斗常识：【${get_look_info(cid, KIND.COMMON_SENSE_BATTLE)}】（-25,000 G）。`);
      }
      case 19: {
        // 融合：剥除顽固反抗素质
        const cost = Math.floor(8000 * discount);
        if (isMaster || talent(cid, 152) !== 0 || !talent(cid, val)) return warn('该素质不可剥除。');
        if (era_flag.money < cost) return warn(`金币不足（需要 ${cost.toLocaleString()} G）。`);
        pay(cost);
        era.set(`talent:${cid}:${val}`, 0);
        era.set(`juel:${cid}:100`, Math.floor((era.get(`juel:${cid}:100`) || 0) / 2));
        apply_brainwash_stat_toll(cid, 5, 50, 5);
        add_brainwash_erosion(cid, 15);
        return ok(`已剥除【${name}】的【${talentname(val)}】（侵蚀+15%，-${cost.toLocaleString()} G）。`);
      }
      case 20: {
        // 融合：部位敏化
        const p = SENSITIVITY_PARTS[val];
        const cost = has_maou_talent('2B') ? 9000 : 12000;
        if (!p || isMaster || isEnemy || (p.female_only && isMale)) return warn('该部位不可敏化。');
        const lvPart = abl(cid, p.abl_id);
        const reqOk = p.abl_id === 5 ? lvPart >= 1 || exp_of(cid, 67) >= 10 : lvPart >= 2;
        if (talent(cid, p.sens_id) !== 0 || !reqOk) return warn('未满足部位敏化条件或已持有。');
        if (era_flag.money < cost) return warn(`金币不足（需要 ${cost.toLocaleString()} G）。`);
        pay(cost);
        if (p.dull_id > 0) era.set(`talent:${cid}:${p.dull_id}`, 0);
        era.set(`talent:${cid}:${p.sens_id}`, 1);
        era.add(`juel:${cid}:${p.juel_id}`, 1500);
        return ok(`【${name}】神经敏化完成，获得【${talentname(p.sens_id)}】且快感宝珠 +1,500（-${cost.toLocaleString()} G）。`);
      }
      case 21: {
        // 融合：高阶素质催化
        const item = ACCEL_AWAKEN_TALENTS.find((x) => x.id === val);
        if (!item || isMaster || isEnemy) return warn('无效催化素质。');
        const price = Math.floor(item.cost * discount);
        if (talent(cid, item.id) !== 0 || !item.check(cid)) return warn('未满足前置条件或已觉醒。');
        if (era_flag.money < price) return warn(`金币不足（需要 ${price.toLocaleString()} G）。`);
        pay(price);
        era.set(`talent:${cid}:${item.id}`, 1);
        resolve_talent_conflicts(cid);
        return ok(`【${name}】已催化觉醒【${talentname(item.id)}】（-${price.toLocaleString()} G）。`);
      }
      case 22: {
        // 战斗属性步进强化
        if (isEnemy) return warn(`${name}尚未处于统治之下。`);
        const statIdx = Math.floor(val / 10);
        const mode = val % 10; // 1:+1, 2:+5, 3:+10, 4:拉满
        const lv = cflag(cid, 9);
        const defs = [
          { cur: maxbase(cid, 0), cap: 2000 + lv * 50, step: 10, label: 'HP上限' },
          { cur: maxbase(cid, 1), cap: 2000 + lv * 50, step: 10, label: '气力上限' },
          { cur: cflag(cid, 13), cap: lv * 5, step: 1, label: '基础攻击' },
          { cur: cflag(cid, 14), cap: lv * 5, step: 1, label: '基础防御' },
        ];
        const d = defs[statIdx];
        if (!d) return warn('无效属性项。');
        const remain = Math.max(0, Math.floor((d.cap - d.cur) / d.step));
        const afford = Math.floor(era_flag.money / 5000);
        const maxT = Math.min(remain, afford);
        const reqT = mode === 1 ? 1 : mode === 2 ? 5 : mode === 3 ? 10 : maxT;
        const times = Math.min(reqT, maxT);
        if (times <= 0) return warn(`${d.label}已达当前等级上限或金币不足。`);
        const totalCost = times * 5000;
        if (statIdx === 0) era.set(`maxbase:${cid}:0`, d.cur + 10 * times);
        else if (statIdx === 1) era.set(`maxbase:${cid}:1`, d.cur + 10 * times);
        else if (statIdx === 2) chara(cid).chara.基础攻击 = d.cur + times;
        else chara(cid).chara.基础防御 = d.cur + times;
        pay(totalCost);
        weapon_restore(cid);
        return ok(`【${name}】${d.label} +${times * d.step}（共 ${times} 次，-${totalCost.toLocaleString()} G）。`);
      }
      case 23: {
        // NEW: 魔导基因拓印（素质移植）
        const entry = GENE_IMPRINT_POOL.find((x) => x.id === val);
        if (!entry || isEnemy) return warn('无效的基因拓印项目。');
        if (talent(cid, entry.id) !== 0) return warn(`${name}已持有【${entry.name}】。`);
        if (era_flag.money < GENE_IMPRINT_GOLD) return warn(`金币不足（需要 ${GENE_IMPRINT_GOLD.toLocaleString()} G）。`);
        if (get_essence() < GENE_IMPRINT_ESSENCE) return warn(`淫魔精粹不足（需要 ${GENE_IMPRINT_ESSENCE} 枚）。`);
        const donor = era
          .getAddedCharacters()
          .find(
            (did) =>
              did > 0 &&
              did !== cid &&
              base(did, 0) >= 1 &&
              cflag(did, 1) === 0 &&
              (talent(did, 85) !== 0 || talent(did, 76) !== 0) &&
              talent(did, entry.id) !== 0,
          );
        if (!donor) return warn('城内暂无持有该素质的已陷落供体。');
        pay(GENE_IMPRINT_GOLD);
        spend_essence(GENE_IMPRINT_ESSENCE);
        era.set(`talent:${cid}:${entry.id}`, 1);
        resolve_talent_conflicts(cid);
        return ok(
          `已从【${chara_callname(donor)}】成功拓印基因，【${name}】习得【${entry.name}】（-${GENE_IMPRINT_GOLD.toLocaleString()} G / -${GENE_IMPRINT_ESSENCE} 精粹）。`,
        );
      }
      default:
        return warn('未识别的实验室参数指令。');
    }
  }

  return warn('未识别的操作。');
}

module.exports = {
  ACC_SUBJECT_BASE,
  ACC_DIRECT_BASE,
  ACC_PARAM_BASE,
  GENE_IMPRINT_POOL,
  resolve_initial_subject,
  build_labo_ui_payload,
  handle_labo_modern_action,
};
