/**
 * @file 异界勇者（Isekai Roster）多 IP 预设包 Schema 与校验器（v1.3.10 P0 升级版）。
 *
 * 约定：
 *   - 角色不新增 `Chara*.yml`，仅通过 JS 预设写入空闲随机勇者槽位；
 *   - `personality` 严格限定在 17 套通用性格口上白名单（含 385 娇蛮 / 386 三无 / 387 天然 / 388 慵懒）内（禁止专属性格 165/167..171/179）；
 *   - 支持各 IP 独立 5 档战力分级（`tier: 1..5`）与 v1.2.0+ 通用战斗关键词预设（`ex_talents: 802..813`）；
 *   - 支持独立门禁 `tools/verify-isekai-rosters.cjs` 对全部预设包做静态表存在性与互斥素质校验。
 */
'use strict';

/** 17 套通用性格口上白名单（含 385 娇蛮 / 386 三无 / 387 天然 / 388 慵懒）（严禁使用专属性格 165/167..171/179） */
const ALLOWED_PERSONALITIES = Object.freeze([
  160, 161, 162, 163, 164, 166, 172, 173, 174, 175, 176, 177, 178,
  385, 386, 387, 388,
]);

/** 禁止使用的专属性格（留给原版固定角色/口上） */
const FORBIDDEN_PERSONALITIES = Object.freeze([
  165, 167, 168, 169, 170, 171, 179,
]);

/** 通用性格中文名称映射 */
const PERSONALITY_NAMES = Object.freeze({
  160: '慈爱',
  161: '自信家',
  162: '懦弱',
  163: '高贵',
  164: '冷静',
  166: '恶女',
  172: '智慧',
  173: '庇护者',
  174: '贵公子',
  175: '伶俐',
  176: '虔诚',
  177: '傲岸',
  178: '执念',
  385: '娇蛮',
  386: '三无',
  387: '天然',
  388: '慵懒',
});

/** v1.2.0+ 12 个通用战斗关键词白名单（EX_TALENT 802..813） */
const ALLOWED_EX_TALENTS = Object.freeze([
  802, 803, 804, 805, 806, 807, 808, 809, 810, 811, 812, 813,
]);

/** 通用战斗关键词中文名称映射 */
const EX_TALENT_NAMES = Object.freeze({
  802: '魔攻',
  803: '坚固',
  804: '圣盾',
  805: '2连击',
  806: '先攻',
  807: '荆棘',
  808: '蚀心',
  809: '破甲',
  810: '复仇',
  811: '嗜血',
  812: '背水',
  813: '死志',
});

/**
 * 互斥素质组：
 * - 胸围（109 贫乳 / 110 巨乳 / 114 爆乳 / 116 绝壁 / 119 超乳）
 * - 肤色（244 魔族肌肤 / 253 褐色肌肤 / 255 白皙）
 * - 体型（99 魁梧 / 100 娇小 / 263 小人体型）
 * - 职阶（200..223，不含 213 露露姆专属）
 * - 性格（160..179 / 385..388）
 */
const EXCLUSIVE_TALENT_GROUPS = Object.freeze({
  bust: Object.freeze([109, 110, 114, 116, 119]),
  skin: Object.freeze([244, 253, 255]),
  body: Object.freeze([99, 100, 263]),
  jobs: Object.freeze([
    200, 201, 202, 203, 204, 205, 206, 207, 208, 209,
    210, 211, 212, 214, 215, 216, 217, 218, 219, 221, 222, 223,
  ]),
  personalities: Object.freeze([
    160, 161, 162, 163, 164, 165, 166, 167, 168, 169,
    170, 171, 172, 173, 174, 175, 176, 177, 178, 179,
    385, 386, 387, 388,
  ]),
});

const ALLOWED_SEX = Object.freeze(['female', 'male', 'futa']);
const ISEKAI_SPAWN_RATES = Object.freeze([0, 15, 30, 50, 100]);

/** 异界勇者默认 5 档战力分级基准（各 IP 包可在 pack.tiers 中覆盖称谓、评述与消耗） */
const ISEKAI_TIER_CONFIG = Object.freeze({
  1: Object.freeze({
    tier: 1,
    label: '一阶 / 初阵异客',
    desc: '略胜寻常冒险者一筹的异界来客，适合作为迷宫日常调剂。',
    lvBonus: 1,
    statMult: 1.05,
    hpMult: 1.08,
    goldCost: 6000,
    essenceCost: 1,
  }),
  2: Object.freeze({
    tier: 2,
    label: '二阶 / 历战名手',
    desc: '身怀绝技、久经战阵的异界好手，战力稳压常规精锐勇者。',
    lvBonus: 2,
    statMult: 1.12,
    hpMult: 1.16,
    goldCost: 10000,
    essenceCost: 2,
  }),
  3: Object.freeze({
    tier: 3,
    label: '三阶 / 破阵主力',
    desc: '足以独当一面的异界中坚强者，闯入迷宫将带来可观压迫。',
    lvBonus: 4,
    statMult: 1.2,
    hpMult: 1.24,
    goldCost: 16000,
    essenceCost: 3,
  }),
  4: Object.freeze({
    tier: 4,
    label: '四阶 / 霸主统领',
    desc: '统御一方势力的顶尖强者，举手投足皆带灾厄级威压。',
    lvBonus: 6,
    statMult: 1.3,
    hpMult: 1.34,
    goldCost: 24000,
    essenceCost: 4,
  }),
  5: Object.freeze({
    tier: 5,
    label: '五阶 / 绝巅存在',
    desc: '立于原世界法则顶端的传说人物，唯有做好迎击恶战的觉悟方可启召。',
    lvBonus: 8,
    statMult: 1.42,
    hpMult: 1.45,
    goldCost: 35000,
    essenceCost: 6,
  }),
});

const ISEKAI_HOOK_KEYS = Object.freeze([
  'enter',
  'capture',
  'train_open_first',
  'train_open_resist',
  'train_open_submit',
  'train_open_love',
  'virgin_lost',
  'climax_first',
  'fallen_love',
  'fallen_lust',
  'fallen_slave',
  'morning',
  'marriage',
  'victory',
]);
const ISEKAI_HOOK_KEY_SET = new Set(ISEKAI_HOOK_KEYS);

const ALLOWED_PERSONALITY_SET = new Set(ALLOWED_PERSONALITIES);
const FORBIDDEN_PERSONALITY_SET = new Set(FORBIDDEN_PERSONALITIES);
const ALLOWED_EX_TALENT_SET = new Set(ALLOWED_EX_TALENTS);
const BUST_SET = new Set(EXCLUSIVE_TALENT_GROUPS.bust);
const SKIN_SET = new Set(EXCLUSIVE_TALENT_GROUPS.skin);
const BODY_SET = new Set(EXCLUSIVE_TALENT_GROUPS.body);
const JOB_SET = new Set(EXCLUSIVE_TALENT_GROUPS.jobs);
const ALL_PERSONALITY_SET = new Set(EXCLUSIVE_TALENT_GROUPS.personalities);
const SEX_SET = new Set(ALLOWED_SEX);

/**
 * 校验单个异界勇者预设对象是否符合规范。
 * @param {object} preset
 * @param {object|null} [staticTables] 可选静态表集合（来自 verify-isekai-rosters.cjs）：
 *   { talents?: Set<number>, abls?: Set<number>, races?: Set<number>, cloths?: Set<number>,
 *     look?: Record<string, Set<number>>, conflictPairs?: Array<[number, number]> }
 * @returns {{ ok: boolean, errors: string[] }}
 */
function validate_preset(preset, staticTables = null) {
  const errors = [];
  if (!preset || typeof preset !== 'object') {
    return { ok: false, errors: ['preset 必须是非空对象'] };
  }

  for (const reqStr of ['key', 'pack', 'origin', 'name', 'callname', 'title']) {
    if (typeof preset[reqStr] !== 'string' || preset[reqStr].trim() === '') {
      errors.push(`缺少必填字符串字段 ${reqStr}`);
    }
  }
  if (
    typeof preset.key === 'string' &&
    typeof preset.pack === 'string' &&
    !preset.key.startsWith(`${preset.pack}:`)
  ) {
    errors.push(`key("${preset.key}") 必须以 "<pack>:" 开头`);
  }

  if (preset.race_label !== undefined) {
    if (typeof preset.race_label !== 'string' || !preset.race_label.trim() || preset.race_label.length > 16) {
      errors.push('race_label 必须为 1..16 字非空字符串');
    }
  }
  if (preset.job_label !== undefined) {
    if (typeof preset.job_label !== 'string' || !preset.job_label.trim() || preset.job_label.length > 16) {
      errors.push('job_label 必须为 1..16 字非空字符串');
    }
  }
  if (preset.tier !== undefined) {
    if (!Number.isInteger(preset.tier) || preset.tier < 1 || preset.tier > 5) {
      errors.push(`tier(${preset.tier}) 必须为 1..5 整数`);
    }
  }

  if (!ALLOWED_PERSONALITY_SET.has(preset.personality)) {
    errors.push(
      `personality(${preset.personality}) 不在 17 套通用性格白名单内` +
        (FORBIDDEN_PERSONALITY_SET.has(preset.personality) ? '（命中禁用专属性格）' : ''),
    );
  }

  if (!SEX_SET.has(preset.sex)) {
    errors.push(`sex("${preset.sex}") 必须为 female / male / futa 之一`);
  }

  if (!Number.isInteger(preset.race) || preset.race < 0) {
    errors.push(`race("${preset.race}") 必须为非负整数`);
  } else if (staticTables?.races && !staticTables.races.has(preset.race)) {
    errors.push(`race(${preset.race}) 未在 look-info.js RACE_MAP 中定义`);
  }

  if (!JOB_SET.has(preset.job)) {
    errors.push(`job(${preset.job}) 不在合法职阶列表(200..223，不含213露露姆专属)内`);
  }

  if (!Array.isArray(preset.talents)) {
    errors.push('talents 必须是数组');
  }

  if (preset.ex_talents !== undefined) {
    if (!Array.isArray(preset.ex_talents)) {
      errors.push('ex_talents 必须是数组');
    } else {
      const seenEx = new Set();
      for (const et of preset.ex_talents) {
        if (!Number.isInteger(et) || !ALLOWED_EX_TALENT_SET.has(et)) {
          errors.push(`ex_talents 中的战斗关键词 ID ${et} 不在 802..813 白名单内`);
        } else if (seenEx.has(et)) {
          errors.push(`ex_talents 数组存在重复 ID: ${et}`);
        }
        seenEx.add(et);
      }
    }
  }

  const app = preset.appearance;
  if (!app || typeof app !== 'object') {
    errors.push('缺少 appearance 对象');
  } else {
    for (const reqNum of [
      'hair_color',
      'hair_state',
      'hair_cut',
      'hair_style',
      'eye_shape',
      'eye_color',
      'age',
      'height',
      'weight',
      'b',
      'w',
      'h',
      'cloth',
    ]) {
      if (!Number.isFinite(app[reqNum])) {
        errors.push(`appearance.${reqNum} 必须为数字`);
      }
    }
    const skin = app.skin ?? 0;
    const bust = app.bust ?? 0;
    const body = app.body ?? 0;
    if (skin !== 0 && !SKIN_SET.has(skin)) {
      errors.push(`appearance.skin(${skin}) 必须为 0 或 [244,253,255]`);
    }
    if (bust !== 0 && !BUST_SET.has(bust)) {
      errors.push(`appearance.bust(${bust}) 必须为 0 或胸围素质 [109,110,114,116,119]`);
    }
    if (body !== 0 && !BODY_SET.has(body)) {
      errors.push(`appearance.body(${body}) 必须为 0 或体型素质 [99,100,263]`);
    }
    if (preset.sex === 'male' && bust !== 0) {
      errors.push(`男性角色不得挂载女性胸围素质 appearance.bust(${bust})`);
    }
    if (staticTables?.cloths && !staticTables.cloths.has(app.cloth)) {
      errors.push(`appearance.cloth(${app.cloth}) 未在 cloth-lookup.js MAIN2_TABLE 中定义`);
    }
    if (staticTables?.look) {
      for (const lk of [
        'hair_color',
        'hair_state',
        'hair_cut',
        'hair_style',
        'eye_shape',
        'eye_color',
      ]) {
        if (staticTables.look[lk] && !staticTables.look[lk].has(app[lk])) {
          errors.push(`appearance.${lk}(${app[lk]}) 未在 look-info.js 对应枚举表中定义`);
        }
      }
    }
  }

  // 汇总全部生效素质，检查重复、越界、静态存在性与互斥冲突
  const combined = new Set();
  const groupHits = {
    bust: [],
    skin: [],
    body: [],
    jobs: [],
    personalities: [],
  };

  const addAndTrack = (id, sourceLabel) => {
    if (!Number.isInteger(id)) {
      errors.push(`${sourceLabel} 存在非整数素质 ID: ${id}`);
      return;
    }
    combined.add(id);
    if (BUST_SET.has(id)) groupHits.bust.push(`${id}@${sourceLabel}`);
    if (SKIN_SET.has(id)) groupHits.skin.push(`${id}@${sourceLabel}`);
    if (BODY_SET.has(id)) groupHits.body.push(`${id}@${sourceLabel}`);
    if (JOB_SET.has(id)) groupHits.jobs.push(`${id}@${sourceLabel}`);
    if (ALL_PERSONALITY_SET.has(id)) groupHits.personalities.push(`${id}@${sourceLabel}`);
    if (staticTables?.talents && !staticTables.talents.has(id)) {
      errors.push(`${sourceLabel} 中的素质 ID ${id} 未在 Talent.yml 中定义`);
    }
  };

  if (Array.isArray(preset.talents)) {
    const seen = new Set();
    for (const tid of preset.talents) {
      if (seen.has(tid)) {
        errors.push(`talents 数组存在重复 ID: ${tid}`);
      }
      seen.add(tid);
      if (ALL_PERSONALITY_SET.has(tid)) {
        errors.push(`性格素质 ${tid} 应放在 preset.personality 字段，不应重复写入 talents`);
      }
      if (JOB_SET.has(tid)) {
        errors.push(`职阶素质 ${tid} 应放在 preset.job 字段，不应写入 talents`);
      }
      if (SKIN_SET.has(tid) || BUST_SET.has(tid) || BODY_SET.has(tid)) {
        errors.push(`肤色/胸围/体型素质 ${tid} 应放在 appearance 字段，不应写入 talents`);
      }
      addAndTrack(tid, 'talents');
    }
  }

  if (Number.isInteger(preset.personality)) addAndTrack(preset.personality, 'personality');
  if (Number.isInteger(preset.job)) addAndTrack(preset.job, 'job');
  if (app && typeof app === 'object') {
    if ((app.skin ?? 0) !== 0) addAndTrack(app.skin, 'appearance.skin');
    if ((app.bust ?? 0) !== 0) addAndTrack(app.bust, 'appearance.bust');
    if ((app.body ?? 0) !== 0) addAndTrack(app.body, 'appearance.body');
  }
  if (preset.sex === 'male') combined.add(122);
  if (preset.sex === 'futa') combined.add(121);

  for (const [gName, hits] of Object.entries(groupHits)) {
    if (hits.length > 1) {
      errors.push(`互斥组 ${gName} 出现多个条目冲突： ${hits.join(', ')}`);
    }
  }

  if (staticTables?.conflictPairs) {
    for (const [a, b] of staticTables.conflictPairs) {
      if (combined.has(a) && combined.has(b)) {
        errors.push(`命中互斥素质对 [${a}, ${b}]`);
      }
    }
  }

  if (preset.abl !== undefined) {
    if (!preset.abl || typeof preset.abl !== 'object' || Array.isArray(preset.abl)) {
      errors.push('abl 必须为键值对对象');
    } else {
      for (const [k, v] of Object.entries(preset.abl)) {
        const aid = Number(k);
        if (!Number.isInteger(aid) || !Number.isFinite(v) || v < 0) {
          errors.push(`abl 条目 ${k}:${v} 非法`);
        } else if (staticTables?.abls && !staticTables.abls.has(aid)) {
          errors.push(`abl ID ${aid} 未在 Abl.yml 中定义`);
        }
      }
    }
  }

  if (preset.ptj_aptitude !== undefined) {
    if (
      !preset.ptj_aptitude ||
      typeof preset.ptj_aptitude !== 'object' ||
      Array.isArray(preset.ptj_aptitude)
    ) {
      errors.push('ptj_aptitude 必须为键值对对象');
    } else {
      for (const [k, v] of Object.entries(preset.ptj_aptitude)) {
        const slot = Number(k);
        if (!Number.isInteger(slot) || slot < 400 || slot > 409) {
          errors.push(`ptj_aptitude 职种槽 ${k} 超出 400..409 范围`);
        }
        if (typeof v !== 'number' || !Number.isFinite(v) || v < 0.5 || v > 3.0) {
          errors.push(`ptj_aptitude[${k}]=${v} 应为 0.5~3.0 数值`);
        }
      }
    }
  }

  if (preset.hooks !== undefined) {
    if (!preset.hooks || typeof preset.hooks !== 'object' || Array.isArray(preset.hooks)) {
      errors.push('hooks 必须为键值对象');
    } else {
      for (const [hk, hv] of Object.entries(preset.hooks)) {
        if (!ISEKAI_HOOK_KEY_SET.has(hk)) {
          errors.push(`hooks 包含未定义钩子键： ${hk}`);
          continue;
        }
        if (hk === 'morning') {
          if (!Array.isArray(hv) || hv.length === 0 || hv.some((s) => typeof s !== 'string' || !s.trim())) {
            errors.push('hooks.morning 必须为非空字符串数组');
          }
        } else if (typeof hv !== 'string' || !hv.trim()) {
          errors.push(`hooks.${hk} 必须为非空字符串`);
        }
      }
    }
  }

  return { ok: errors.length === 0, errors };
}

module.exports = {
  ALLOWED_PERSONALITIES,
  FORBIDDEN_PERSONALITIES,
  PERSONALITY_NAMES,
  ALLOWED_EX_TALENTS,
  EX_TALENT_NAMES,
  EXCLUSIVE_TALENT_GROUPS,
  ALLOWED_SEX,
  ISEKAI_SPAWN_RATES,
  ISEKAI_TIER_CONFIG,
  ISEKAI_HOOK_KEYS,
  validate_preset,
};
