/**
 * @file 魔王功勋录与全收集图鉴 · 只读 UI 载荷构造器。
 *
 * 严格只读（仅调用 `era.get`、`era.getAddedCharacters` 与静态数据表），
 * 严禁修改任何存档状态或触发写盘。
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const ach = require('#/system/achievement-bus');
const { DECLARED_TRAIN_IDS } = require('#/system/train/com-family');
const { MONSTER_DATABASE } = require('#/data/monster-database');
const {
  ORANGE_EASTER_EGG_ROSTER,
  ORANGE_EE_GROUPS,
} = require('#/data/orange-easter-egg-roster');
const { TALENT_HELP } = require('#/data/talent-help');

const RACE_LABELS = Object.freeze({
  0: '人类',
  1: '精灵',
  2: '狼人',
  3: '吸血鬼',
  4: '无头骑士',
  5: '龙族',
  6: '天使',
  7: '暗精灵',
  8: '堕天使',
  9: '魔族',
  10: '霍比特人',
  11: '矮人',
  12: '人造人',
  13: '树精',
  14: '塞壬',
  15: '半龙人',
  16: '炽天使',
  17: '星界半神',
});

const MONSTER_RACE_LABELS = Object.freeze({
  0: '无属性',
  1: '亚人',
  2: '史莱姆',
  3: '昆虫',
  4: '植物',
  5: '触手',
  6: '妖精',
  7: '巨人',
  8: '男魔族',
  9: '女魔族',
  10: '野兽',
  11: '精神侵蚀',
  12: '魔马',
});

const MONSTER_SPECIAL_LABELS = Object.freeze({
  0: '无',
  1: '粘液捕获',
  2: '落穴捕获',
  3: '藤蔓捕获',
  4: '铠甲破坏',
  5: '透明潜行',
  6: '再生',
  7: '拟态',
  8: '迷惑',
  9: '吐息',
  10: '麻痹',
  11: '诱惑',
  12: '混乱',
  13: '经验吸取',
  14: '破铠吐息',
  15: '魔力吸取',
  16: '远程射击',
  17: '地形特攻',
  18: '肉铠护体',
});

const MONSTER_MAGIC_LABELS = Object.freeze({
  0: '无',
  2: '睡眠',
  3: '能量箭',
  4: '能量吸收',
  5: '火球',
  6: '治疗',
});

const MONSTER_IDS_ALL = Object.freeze(
  Array.from(
    new Set([
      ...Object.keys(MONSTER_DATABASE)
        .map(Number)
        .filter((id) => id >= 100 && id < 200),
      190,
    ]),
  ).sort((a, b) => a - b),
);

const ROSTER_FALLBACK_NAMES = Object.freeze({
  1: '战士',
  2: '魔法师',
  3: '神官',
  4: '盗贼',
  5: '骑士',
  6: '巫女',
  7: '忍者',
  8: '弓手',
  9: '女骑士',
  10: '巫女',
  11: '忍者',
  12: '弓手',
  13: '女骑士',
  14: '巫女',
  15: '忍者',
  16: '弓手',
  17: '玛奥',
  20: '金红桃',
  21: '银黑桃',
  22: '黑方片',
  23: '白梅花',
  24: '莉莉',
  31: '琼',
  32: '普林希斯',
  33: '嘉德',
  34: '葵希罗',
  35: '菲娅',
  36: '狂王',
  37: '露露姆',
});

const MAIN_END_KEYS = new Set([
  'realm_human',
  'realm_elf',
  'realm_dragon',
  'realm_heaven',
  'normal',
  'heaven_final',
]);

const CMD_CATEGORY_MAP = new Map([
  ...[0, 1, 3, 4, 5, 6, 7, 8, 169].map((id) => [id, 'caress']),
  ...[30, 31, 32, 33, 35, 38, 151, 153, 154, 209, 210, 211, 212, 213, 214, 216].map((id) => [id, 'caress']),
  ...[60, 61, 66, 68, 71, 73].map((id) => [id, 'caress']),
  ...[122, 135, 158, 159, 217].map((id) => [id, 'caress']),
  ...[10, 11, 12, 14, 15, 16, 17, 18].map((id) => [id, 'tool']),
  ...[146, 147, 148, 168].map((id) => [id, 'tool']),
  ...[20, 21, 22, 23, 24, 120, 121, 136, 138, 152].map((id) => [id, 'v_sex']),
  ...[34, 160, 161, 162].map((id) => [id, 'v_sex']),
  ...[62, 63, 64, 65].map((id) => [id, 'v_sex']),
  ...[139, 140, 141, 142, 143, 144, 145].map((id) => [id, 'v_sex']),
  ...[26, 27, 28, 29, 137].map((id) => [id, 'a_sex']),
  ...[2, 9, 13, 19].map((id) => [id, 'a_sex']),
  ...[25, 36, 37, 155, 156, 157, 215].map((id) => [id, 'a_sex']),
  ...[40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 163, 164, 165, 166, 167].map((id) => [id, 'sm']),
  ...[80, 81, 82, 83, 85, 87, 88, 89, 90].map((id) => [id, 'sm']),
  ...[100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 150].map((id) => [id, 'sm']),
  ...[200, 201, 202, 203, 204, 205, 206, 207].map((id) => [id, 'sm']),
  ...[72, 149].map((id) => [id, 'sm']),
  ...[50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 74, 110].map((id) => [id, 'aux']),
]);

const CMD_CATEGORY_META = Object.freeze({
  caress: { label: '爱抚与侍奉', color: '#FFB6C1' },
  tool: { label: '器具与道具', color: '#6495ED' },
  v_sex: { label: '前部深入系', color: '#FFA500' },
  a_sex: { label: '后庭开发系', color: '#DB7093' },
  sm: { label: 'SM与硬核系', color: '#FF6347' },
  aux: { label: '场景与辅助', color: '#CBD5E1' },
});

function classify_talent(id) {
  if (id === 0 || id === 1 || id === 121 || id === 122) {
    return { key: 'gender', label: '性历与性别' };
  }
  if (
    (id >= 10 && id <= 39) ||
    (id >= 60 && id <= 69) ||
    (id >= 150 && id <= 156 && id !== 153 && id !== 154) ||
    (id >= 160 && id <= 179) ||
    (id >= 377 && id <= 388)
  ) {
    return { key: 'personality', label: '性格与心性' };
  }
  if (
    (id >= 40 && id <= 57) ||
    (id >= 99 && id <= 140) ||
    id === 153 ||
    id === 154 ||
    id === 157 ||
    id === 158 ||
    id === 159 ||
    (id >= 244 && id <= 256) ||
    (id >= 340 && id <= 355)
  ) {
    return { key: 'body', label: '体质与身形' };
  }
  if (
    (id >= 70 && id <= 95) ||
    (id >= 230 && id <= 239) ||
    (id >= 370 && id <= 376)
  ) {
    return { key: 'fetish', label: '开发与性癖' };
  }
  if ((id >= 200 && id <= 229) || (id >= 240 && id <= 243) || (id >= 257 && id <= 299) || (id >= 470 && id <= 489)) {
    return { key: 'combat', label: '职阶与战斗' };
  }
  return { key: 'special', label: '特殊与后天' };
}

function safe_get(path, fallback = '') {
  try {
    const val = era.get(path);
    return val !== undefined && val !== null ? val : fallback;
  } catch (_) {
    return fallback;
  }
}

function format_extra_reward(reward) {
  if (!reward || typeof reward !== 'object') return '';
  const parts = [];
  if (reward.money) parts.push(`${Number(reward.money).toLocaleString('en-US')} G`);
  if (reward.prestige) parts.push(`威望 +${reward.prestige}`);
  return parts.join(' / ');
}

function build_ach_progress(entry, done, metrics) {
  const {
    sumTrain,
    sumWins,
    execCount,
    questDone,
    maxSingleTrain,
    bestAblAll8,
    regaliaCount,
    facCount,
    joy3Count,
    monsterStock,
    rosterLit,
    endsLit,
    cmdLit,
    talsLit,
  } = metrics;
  const f = (id) => Number(safe_get(`flag:${id}`, 0)) || 0;
  const prestige = Number(era_exflag.prestige || 0);
  const money = Number(era_flag.money || 0);

  if (entry.id === 20) {
    const museumCnt = f(84);
    const day = Number(era_flag.day_count || 0);
    if (done) return `已累计展出 ${museumCnt} 件`;
    if (day < 60) return `已展出 ${museumCnt}/20（剩余 ${60 - day} 天）`;
    return `已展出 ${museumCnt}/20（已过 60 天限期，可二周目挑战）`;
  }
  switch (entry.cond) {
    case 'train_500':
      return `${Math.min(sumTrain, 100)} / 100 回`;
    case 'train_2000':
      return `${Math.min(sumTrain, 300)} / 300 回`;
    case 'win_100':
      return `${Math.min(sumWins, 100)} / 100 名`;
    case 'execute_50':
      return `${Math.min(execCount, 50)} / 50 名`;
    case 'sale_million':
      return `${Math.min(f(552), 1000000).toLocaleString('en-US')} / 1,000,000 G`;
    case 'quest_graduate':
      return `${Math.min(questDone, 50)} / 50 单`;
    case 'loop_2':
      return `第 ${f(551) + 1} / 2 周目`;
    case 'loop_3':
      return `第 ${f(551) + 1} / 3 周目`;
    case 'train_one_100':
      return `最高 ${Math.min(maxSingleTrain, 30)} / 30 回`;
    case 'abl_all_8':
      return `最高 ${bestAblAll8} / 4 项达 Lv8`;
    case 'dragon_regalia_set':
      return `${regaliaCount} / 4 件`;
    case 'prestige_150':
      return `${Math.min(prestige, 150)} / 150`;
    case 'prestige_200':
      return `${Math.min(prestige, 200)} / 200`;
    case 'facility_all':
      return `${Math.min(facCount, 9)} / 9 层`;
    case 'labo_10':
      return `${Math.min(f(553), 10)} / 10 单`;
    case 'joy3_x5':
      return `${Math.min(joy3Count, 5)} / 5 人`;
    case 'joy3_x10':
      return `${Math.min(joy3Count, 10)} / 10 人`;
    case 'monster_999':
      return `${Math.min(monsterStock, 999)} / 999 只`;
    case 'codex_70': {
      const target = Math.ceil(ach.ROSTER.length * 0.7);
      return `${Math.min(rosterLit, target)} / ${target} 人`;
    }
    case 'codex_all':
      return `${rosterLit} / ${ach.ROSTER.length} 人`;
    case 'sale_50k':
      return `最高 ${f(554).toLocaleString('en-US')} / 50,000 G`;
    case 'money_500k':
      return `${Math.min(money, 500000).toLocaleString('en-US')} / 500,000 G`;
    case 'tax_2000':
      return `最高 ${f(555).toLocaleString('en-US')} / 2,000 G`;
    case 'ends_all':
      return `${endsLit} / ${Object.keys(ach.ENDS).length} 个`;
    case 'cmds_all':
      return `${cmdLit} / ${DECLARED_TRAIN_IDS.length} 条`;
    case 'tals_280':
      return `${talsLit} / ${ach.TALS_TARGET} 种`;
    default:
      return '';
  }
}

function build_ee_heroes_codex() {
  return ORANGE_EASTER_EGG_ROSTER.map((tpl) => {
    const status = ach.ee_hero_state(tpl.key); // 0 未遭遇 / 1 已遭遇(浅亮) / 2 已收编(金标满亮)
    const jobName = String(safe_get(`talentname:${tpl.job}`, '') || `职阶#${tpl.job}`);
    const personalityName = String(
      safe_get(`talentname:${tpl.personality}`, '') || `性格#${tpl.personality}`,
    );
    return {
      key: tpl.key,
      slug: ach.normalize_ee_hero_slug(tpl.key),
      group: tpl.group,
      groupLabel: ORANGE_EE_GROUPS[tpl.group] || tpl.group,
      title: tpl.title,
      name: tpl.name,
      status,
      raceLabel: RACE_LABELS[tpl.race] || '未知种族',
      jobLabel: jobName,
      personalityLabel: personalityName,
      enterLine: status >= 1 ? tpl.enter_line : '',
    };
  });
}

function build_talents_codex() {
  const list = [];
  const ids = [...Array.from({ length: 500 }, (_, i) => i), 1000];
  for (const id of ids) {
    const name = String(safe_get(`talentname:${id}`, '') || '').trim();
    if (!name) continue;
    const cat = classify_talent(id);
    const lit = ach.is_tal_lit(id);
    list.push({
      id,
      name,
      category: cat.key,
      categoryLabel: cat.label,
      lit,
      help: TALENT_HELP[name] || '',
    });
  }
  return list;
}

function build_monsters_codex() {
  return MONSTER_IDS_ALL.map((id) => {
    const row = MONSTER_DATABASE[id] || null;
    const name = String(
      safe_get(`itemname:${id}`, '') || (id === 190 ? '骷髅兵' : `魔物#${id}`),
    );
    const lit = ach.is_mon_lit(id);
    const stock = Number(safe_get(`item:${id}`, 0)) || 0;
    const resist = row ? Number(row.耐性 || 0) : 0;
    const resistLabels = [];
    if (resist & 1) resistLabels.push('火抗');
    if (resist & 2) resistLabels.push('冰抗');
    if (resist & 4) resistLabels.push('雷抗');
    return {
      id,
      name,
      lit,
      stock,
      lv: row ? Number(row.等级 || 1) : 0,
      lvText: row ? `Lv.${row.等级}` : '动态等级',
      atk: row ? Number(row.攻击力 || 0) : 0,
      def: row ? Number(row.防御力 || 0) : 0,
      spd: row ? Number(row.速度 || 0) : 0,
      raceLabel: row ? MONSTER_RACE_LABELS[row.凌辱类型] || '未知' : '不死族',
      specialLabel: row ? MONSTER_SPECIAL_LABELS[row.特殊] || '无' : '迷宫默认守卫',
      magicLabel: row ? MONSTER_MAGIC_LABELS[row.魔法] || '无' : '无',
      resistLabels,
    };
  });
}

function build_commands_codex() {
  return DECLARED_TRAIN_IDS.map((id) => {
    const name = String(safe_get(`traincommandname:${id}`, '') || `指令#${id}`);
    const catKey = CMD_CATEGORY_MAP.get(id) || 'aux';
    const meta = CMD_CATEGORY_META[catKey] || CMD_CATEGORY_META.aux;
    return {
      id,
      name,
      category: catKey,
      categoryLabel: meta.label,
      color: meta.color,
      lit: ach.is_cmd_lit(id),
    };
  });
}

function build_roster_codex() {
  return ach.ROSTER.map((cid) => {
    const staticCall = String(safe_get(`static:${cid}:callname`, '') || '').trim();
    const staticName = String(safe_get(`static:${cid}:name`, '') || '').trim();
    const name = staticCall || staticName || ROSTER_FALLBACK_NAMES[cid] || `角色#${cid}`;
    return {
      cid,
      name,
      displayName: cid <= 16 ? `${name} (#${cid})` : name,
      lit: ach.is_codex_lit(cid),
      loveLit: ach.is_love_lit(cid),
      lustLit: ach.is_lust_lit(cid),
    };
  });
}

function build_ends_codex() {
  const base = Object.entries(ach.ENDS).map(([key, title]) => {
    const isMain = MAIN_END_KEYS.has(key);
    return {
      key,
      title,
      group: isMain ? 'main' : 'chara',
      groupLabel: isMain ? '主线与四界归顺' : '角色个人结局',
      lit: ach.is_end_lit(key),
    };
  });
  const boss = Object.entries(ach.BOSS_ENDS || {}).map(([key, title]) => ({
    key,
    title,
    group: 'boss',
    groupLabel: '远征首领个人结局',
    lit: ach.is_end_lit(key),
  }));
  return [...base, ...boss];
}

function build_achievement_stage_payload(opts = {}) {
  const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
  let sumTrain = 0;
  let maxSingleTrain = 0;
  let bestAblAll8 = 0;
  let joy3Count = 0;
  for (const cid of added) {
    if (cid <= 0) continue;
    const tCnt = Number(safe_get(`cflag:${cid}:10`, 0)) || 0;
    sumTrain += tCnt;
    if (tCnt > maxSingleTrain) maxSingleTrain = tCnt;
    let abl8 = 0;
    for (const a of [10, 11, 12, 16]) {
      if ((Number(safe_get(`abl:${cid}:${a}`, 0)) || 0) >= 8) abl8 += 1;
    }
    if (abl8 > bestAblAll8) bestAblAll8 = abl8;
    if ((Number(safe_get(`mark:${cid}:1`, 0)) || 0) >= 3) joy3Count += 1;
  }
  sumTrain = Math.max(sumTrain, Number(safe_get('global:total_trains', 0)) || 0);
  const sumWins = ach.counts.sum_wins();
  const questDone = ach.counts.quest_done_count();
  let regaliaCount = 0;
  if (((Number(safe_get('exflag:9030', 0)) || 0) & (1 << 8)) !== 0) {
    regaliaCount = 4;
  } else {
    const hasEquip = (itemId, slots) => {
      if ((Number(safe_get(`item:${itemId}`, 0)) || 0) > 0) return true;
      const targetEq = itemId - 300;
      for (const cid of added) {
        for (const slot of slots) {
          const raw = Number(safe_get(`cflag:${cid}:${slot}`, 0)) || 0;
          if (raw > 0 && raw % 1000 === targetEq) return true;
        }
      }
      return false;
    };
    for (const [itemId, slots] of [
      [376, [550]],
      [386, [553]],
      [321, [551, 552]],
      [322, [551, 552]],
    ]) {
      if (hasEquip(itemId, slots)) regaliaCount += 1;
    }
  }
  let facCount = 0;
  for (let f = 350; f < 359; f += 1) {
    if (safe_get(`flag:${f}`, 0)) facCount += 1;
  }
  let monsterStock = 0;
  for (let m = 100; m < 200; m += 1) {
    monsterStock += Number(safe_get(`item:${m}`, 0)) || 0;
  }
  const execCount = Number(safe_get('flag:80', 0)) || 0;

  const eeHeroes = build_ee_heroes_codex();
  const talents = build_talents_codex();
  const monsters = build_monsters_codex();
  const commands = build_commands_codex();
  const roster = build_roster_codex();
  const ends = build_ends_codex();

  const eeRecruited = eeHeroes.filter((h) => h.status >= 2).length;
  const eeSeen = eeHeroes.filter((h) => h.status >= 1).length;
  const talsLit = ach.counts.tals_lit();
  const monLit = monsters.filter((m) => m.lit).length;
  const cmdLit = commands.filter((c) => c.lit).length;
  const rosterLit = roster.filter((r) => r.lit).length;
  const endsLit = ends.filter((e) => e.lit).length;
  // 实绩「万象终局」继续按基础 28 个正篇结局口径考核，不因新增 20 个首领结局抬高门槛
  const baseEndsLit = ends.filter((e) => e.group !== 'boss' && e.lit).length;

  const metrics = {
    sumTrain,
    sumWins,
    execCount,
    questDone,
    maxSingleTrain,
    bestAblAll8,
    regaliaCount,
    facCount,
    joy3Count,
    monsterStock,
    rosterLit,
    endsLit: baseEndsLit,
    cmdLit,
    talsLit,
  };

  let achievementsDone = 0;
  const achievements = ach.ACHIEVEMENTS.map((entry) => {
    const done = ach.achieved(entry.id);
    if (done) achievementsDone += 1;
    const day = done ? ach.ach_day(entry.id) : 0;
    return {
      id: entry.id,
      tier: entry.tier,
      tierName: ach.TIER_NAME[entry.tier] || '',
      title: entry.title,
      desc: entry.desc,
      done,
      day,
      jade: ach.TIER_JADE[entry.tier] || 0,
      extraReward: format_extra_reward(entry.reward),
      progress: build_ach_progress(entry, done, metrics),
    };
  });

  const makeCard = (id, label, lit, total, extra = {}) => {
    const remaining = Math.max(0, total - lit);
    const pct = total > 0 ? Math.min(100, Math.round((lit * 100) / total)) : 0;
    return { id, label, lit, total, remaining, pct, ...extra };
  };

  const codexOverview = [
    makeCard('ee_hero', '异闻勇者', eeRecruited, eeHeroes.length, {
      seen: eeSeen,
      secondaryLabel: `已遭遇 ${eeSeen}/${eeHeroes.length}`,
      unit: '位',
    }),
    makeCard('talents', '素质图鉴', talsLit, ach.TALS_TARGET, {
      catalogTotal: talents.length,
      secondaryLabel: `全库共 ${talents.length} 项`,
      unit: '种',
    }),
    makeCard('monsters', '魔物图鉴', monLit, monsters.length, {
      unit: '种',
    }),
    makeCard('commands', '指令图鉴', cmdLit, commands.length, {
      unit: '条',
    }),
    makeCard('roster', '预设名鉴', rosterLit, roster.length, {
      unit: '人',
    }),
    makeCard('ends', '结局图鉴', endsLit, ends.length, {
      unit: '个',
    }),
  ];

  const totalCollectedUnits =
    eeRecruited + Math.min(talsLit, ach.TALS_TARGET) + monLit + cmdLit + rosterLit + endsLit;
  const totalTargetUnits =
    eeHeroes.length + ach.TALS_TARGET + monsters.length + commands.length + roster.length + ends.length;

  return {
    summary: {
      jade: ach.jade(),
      achievementsDone,
      achievementsTotal: ach.ACHIEVEMENTS.length,
      codexDoneUnits: totalCollectedUnits,
      codexTargetUnits: totalTargetUnits,
      codexRemainingUnits: Math.max(0, totalTargetUnits - totalCollectedUnits),
      codexOverallPct:
        totalTargetUnits > 0
          ? Math.min(100, Math.round((totalCollectedUnits * 100) / totalTargetUnits))
          : 0,
      chronicleUnlocked: Boolean(opts.chronicleUnlocked),
      codexOverview,
    },
    achievements,
    codex: {
      eeHeroes,
      talents,
      monsters,
      commands,
      roster,
      ends,
    },
    actions: {
      chronicleAcc: 902,
      returnAcc: 999,
    },
  };
}

module.exports = {
  build_achievement_stage_payload,
  MONSTER_IDS_ALL,
};
