/**
 * @file 战斗专长、职业特性、法术与武器精擅系统（0.6.0 待办2：基于 D&D 规则术语体系构建）。
 *
 * 包含五大核心模块：
 *   1. 【第一层：职业特性与战技（Class Features & Maneuvers）】（基于 `TALENT:200~222`）
 *   2. 【第二层：8位前线战斗型专属角色个人专长与法术（Signature Feats & Spells）】
 *      - 仅限真正具备战斗背景的8位角色：`20` 金红桃、`21` 银黑桃、`22` 黑方片、`23` 白梅花、
 *        `31` 琼、`32` 普林希斯、`33` 嘉德、`34` 葵希罗。
 *      - 非战斗伴侣角色（`17` 玛奥、`24` 莉莉、`35` 菲娅、`37` 露露姆）留守魔王城后方，不赋予违和的前线砍杀技能，
 *        而是通过【后方伴侣营地祝福（Camp Boons：英雄宴 / 虔诚护盾 / 诗人之激励 / 后勤整备）】为前线出战部队提供全局支援。
 *   3. 【第三层：武器精擅（Weapon Mastery 40~59号）+ 护甲减免（Armor DR 60~69号）+ 魔法戒指同调（Ring Attunement）】
 *   4. 【战斗架势（Fighting Styles CFLAG:9325）与士气崩溃（Morale Break）非致命生擒机制】
 */

'use strict';

const era = require('#/era-electron');
const { chara } = require('#/facade/chara');
const {
  decode_equip_no,
  equip_database,
} = require('#/system/equip/equip-lookup');
const {
  EQUIP_DATABASE,
  EQUIP_ARMOR_NAMES,
} = require('#/data/equip-database');
const { get_tactical_stance } = require('#/dungeon/battle-hud');
const { get_homefront_wife_boons } = require('#/chara/chara-category');
const { log_caught_error } = require('#/utils/safe-catch');

function name_of(cid) {
  return era.get(`callname:${cid}:-1`) ?? `角色#${cid}`;
}

// —— v1.2.0：12 个通用战斗关键词（EX_TALENT 802..813）引擎与内存态 ——

function has_combat_keyword(cid, kw_id) {
  return cid > 0 && (era.get(`ex_talent:${cid}:${kw_id}`) || 0) !== 0;
}

function create_kw_state() {
  return {
    aegis: new Map(),
    initialized_aegis: new Set(),
    backwater_save_used: new Set(),
    revenge_consumed: new Set(),
    death_will_triggered: new Set(),
  };
}

let _fallback_kw_state = create_kw_state();

function get_battle_keyword_state(move_ctx) {
  if (move_ctx && typeof move_ctx === 'object') {
    if (!move_ctx._kw_state) {
      move_ctx._kw_state = create_kw_state();
    }
    return move_ctx._kw_state;
  }
  return _fallback_kw_state;
}

function ensure_aegis_initialized(cid, state) {
  if (cid <= 0 || state.initialized_aegis.has(cid)) return;
  state.initialized_aegis.add(cid);
  if (has_combat_keyword(cid, 804)) {
    state.aegis.set(cid, 1);
  }
}

/**
 * 每场战斗开局初始化关键词内存态（804 圣盾 1 层、812 背水免疫次数、810 复仇首回合状态、813 死志状态）。
 * @param {object|null} move_ctx
 * @param {number[]} [cids]
 */
function init_battle_keyword_state(move_ctx, cids = []) {
  const state = create_kw_state();
  _fallback_kw_state = state;
  if (move_ctx && typeof move_ctx === 'object') {
    move_ctx._kw_state = state;
  }
  for (const cid of cids) {
    if (cid > 0) {
      ensure_aegis_initialized(cid, state);
    }
  }
  return state;
}

function get_aegis_stacks(cid, move_ctx = null) {
  if (cid <= 0) return 0;
  const state = get_battle_keyword_state(move_ctx);
  ensure_aegis_initialized(cid, state);
  return state.aegis.get(cid) || 0;
}

function consume_aegis(cid, move_ctx = null) {
  if (cid <= 0) return false;
  const state = get_battle_keyword_state(move_ctx);
  ensure_aegis_initialized(cid, state);
  const stacks = state.aegis.get(cid) || 0;
  if (stacks > 0) {
    state.aegis.set(cid, stacks - 1);
    return true;
  }
  return false;
}

function strip_aegis(cid, move_ctx = null) {
  if (cid <= 0) return false;
  const state = get_battle_keyword_state(move_ctx);
  ensure_aegis_initialized(cid, state);
  const stacks = state.aegis.get(cid) || 0;
  if (stacks > 0) {
    state.aegis.set(cid, 0);
    return true;
  }
  return false;
}

/**
 * 判定 810 复仇是否处于生效态：需角色拥有 ex_talent:810、外部团队战传入 move_ctx.revenge_ready，且本场尚未消耗。
 */
function is_revenge_active(cid, move_ctx = null) {
  if (!has_combat_keyword(cid, 810)) return false;
  if (!move_ctx || !move_ctx.revenge_ready) return false;
  const state = get_battle_keyword_state(move_ctx);
  if (state.revenge_consumed.has(cid)) return false;
  const rr = move_ctx.revenge_ready;
  if (rr === true) return true;
  if (typeof rr === 'number') return rr === cid;
  if (Array.isArray(rr)) return rr.includes(cid);
  if (rr instanceof Set) return rr.has(cid);
  if (typeof rr === 'object') return Boolean(rr[cid]);
  return false;
}

function consume_revenge(cid, move_ctx = null) {
  if (cid <= 0) return;
  const state = get_battle_keyword_state(move_ctx);
  state.revenge_consumed.add(cid);
}

/**
 * 812 背水：每场战斗免疫 1 次气力归零 Break，保底保留 10% 气力。
 */
function try_backwater_en_save(cid, move_ctx = null) {
  if (!has_combat_keyword(cid, 812)) return false;
  if (chara(cid).dungeon.体力 <= 0 || chara(cid).dungeon.气力 > 0) return false;
  const state = get_battle_keyword_state(move_ctx);
  if (state.backwater_save_used.has(cid)) return false;
  state.backwater_save_used.add(cid);
  const max_en = era.get(`maxbase:${cid}:1`) || 1000;
  const keep_en = Math.max(1, Math.floor(max_en * 0.1));
  chara(cid).dungeon.气力 = keep_en;
  const settings = era.get('flag:5') || 0;
  if ((settings & 32) !== 0) {
    era.print(
      `[背水] ${name_of(cid)}强撑意志免疫了气力归零崩溃（保底保留${keep_en}点气力）！`,
    );
  }
  return true;
}

/**
 * 813 死志：自身战败退场时，对当前敌手造成自身 maxbase:0 * 0.15 真实伤害并剥除其圣盾。
 */
function trigger_death_will(fallen_cid, opponent_cid, move_ctx = null) {
  if (!has_combat_keyword(fallen_cid, 813) || opponent_cid <= 0) return 0;
  const state = get_battle_keyword_state(move_ctx);
  if (state.death_will_triggered.has(fallen_cid)) return 0;
  state.death_will_triggered.add(fallen_cid);
  const stripped = strip_aegis(opponent_cid, move_ctx);
  const max_hp = era.get(`maxbase:${fallen_cid}:0`) || 1000;
  const true_dmg = Math.max(1, Math.floor(max_hp * 0.15));
  chara(opponent_cid).dungeon.体力 -= true_dmg;
  const settings = era.get('flag:5') || 0;
  if ((settings & 32) !== 0) {
    era.print(
      `[死志] ${name_of(fallen_cid)}战败退场前拼死反扑，对${name_of(opponent_cid)}造成${true_dmg}点真实伤害${stripped ? '并剥除了圣盾' : ''}！`,
    );
  }
  return true_dmg;
}


/**
 * 第一层：D&D 职业特性与战技表（对照 Talent.yml 200~222）
 */
const JOB_SKILLS = [
  {
    talent: 200, // 战士 (Fighter)
    name: '顺势劈',
    rate: 28,
    apply(atker, defer, ctx) {
      ctx.dmg_mult *= 1.25;
      ctx.armor_shred_flat += Math.floor((era.get(`cflag:${atker}:9`) || 1) / 3) + 25;
      return '【战士战技/顺势劈】（借势猛劈撕开防线，伤害+25%并削减敌方护甲）';
    },
  },
  {
    talent: 201, // 魔法师 (Wizard)
    name: '奥术飞弹',
    rate: 28,
    apply(atker, defer, ctx) {
      ctx.dmg_mult *= 1.22;
      ctx.en_dmg_mult *= 1.3;
      return '【塑能法术/奥术飞弹】（力场飞弹精准轰击，伤害+22%，气力削减+30%）';
    },
  },
  {
    talent: 202, // 神官 (Cleric)
    name: '引导神力：疗伤',
    rate: 30,
    apply(atker, defer, ctx) {
      const max_hp = era.get(`maxbase:${atker}:0`) || 1000;
      const heal = Math.floor(max_hp * 0.08);
      chara(atker).dungeon.体力 = Math.min(max_hp, chara(atker).dungeon.体力 + heal);
      ctx.dmg_mult *= 1.12;
      return `【神官特性/引导神力】（神圣祷言恢复自身${heal}点HP，伤害+12%）`;
    },
  },
  {
    talent: 203, // 盗贼 (Rogue)
    name: '偷袭',
    rate: 30,
    apply(atker, defer, ctx) {
      ctx.ignore_def_pct = Math.max(ctx.ignore_def_pct, 0.25);
      ctx.dmg_mult *= 1.18;
      return '【盗贼特性/偷袭】（精准刺入护甲接缝，无视25%防御，伤害+18%）';
    },
  },
  {
    talent: 205, // 骑士 (Knight / Cavalier)
    name: '举盾冲锋',
    rate: 30,
    apply(atker, defer, ctx) {
      const base_def = era.get(`cflag:${atker}:14`) || chara(atker).dungeon.防御力;
      const boost = Math.floor(base_def * 0.15) + 20;
      chara(atker).dungeon.防御力 = Math.min(
        Math.floor(base_def * 1.5),
        chara(atker).dungeon.防御力 + boost,
      );
      ctx.dmg_mult *= 1.18;
      return `【骑士战技/举盾冲锋】（顶盾突进稳固防线，防御力+${boost}，伤害+18%）`;
    },
  },
  {
    talent: 206, // 巫女 (Divine Oracle)
    name: '防护邪恶',
    rate: 28,
    apply(atker, defer, ctx) {
      const max_en = era.get(`maxbase:${atker}:1`) || 1000;
      const en_heal = Math.floor(max_en * 0.1);
      chara(atker).dungeon.气力 = Math.min(max_en, chara(atker).dungeon.气力 + en_heal);
      ctx.en_dmg_mult *= 1.35;
      return `【防护神术/防护邪恶】（回复自身${en_heal}点气力，对敌气力伤害+35%）`;
    },
  },
  {
    talent: 207, // 忍者 (Shadow Monk / Assassin)
    name: '暗影步',
    rate: 28,
    apply(atker, defer, ctx) {
      ctx.dmg_mult *= 1.2;
      ctx.en_dmg_mult *= 1.25;
      return '【暗影特性/暗影步】（借阴影折跃发动奇袭，伤害+20%，气力削减+25%）';
    },
  },
  {
    talent: 208, // 弓手 (Archer)
    name: '神射手',
    rate: 30,
    apply(atker, defer, ctx) {
      ctx.ignore_def_pct = Math.max(ctx.ignore_def_pct, 0.3);
      ctx.dmg_mult *= 1.22;
      return '【专长/神射手】（瞄准护甲缝隙远距贯穿，无视30%防御，伤害+22%）';
    },
  },
  {
    talent: 218, // 武斗家 (Monk)
    name: '震慑拳',
    rate: 30,
    apply(atker, defer, ctx) {
      ctx.ignore_def_pct = Math.max(ctx.ignore_def_pct, 0.35);
      ctx.en_dmg_mult *= 1.3;
      return '【武僧特性/震慑拳】（将气注入拳锋震荡经脉，无视35%防御，气力伤害+30%）';
    },
  },
  {
    talent: 210, // 魔界将军 (Warlord / Blackguard)
    name: '战吼指挥',
    rate: 32,
    apply(atker, defer, ctx) {
      ctx.dmg_mult *= 1.32;
      ctx.en_dmg_mult *= 1.25;
      return '【统帅战技/战吼指挥】（战地威压震慑敌阵，伤害+32%，气力伤害+25%）';
    },
  },
  {
    talent: 211, // 魔导神官 (Mystic Theurge)
    name: '秘术神恩',
    rate: 30,
    apply(atker, defer, ctx) {
      const max_hp = era.get(`maxbase:${atker}:0`) || 1000;
      const heal = Math.floor(max_hp * 0.06);
      chara(atker).dungeon.体力 = Math.min(max_hp, chara(atker).dungeon.体力 + heal);
      ctx.dmg_mult *= 1.24;
      return `【秘术神官/奥神同调】（奥术与神术交织共鸣，伤害+24%，回复${heal}点HP）`;
    },
  },
  {
    talent: 212, // 魔物使 (Beastmaster)
    name: '群体战术',
    rate: 30,
    apply(atker, defer, ctx) {
      ctx.dmg_mult *= 1.26;
      ctx.en_dmg_mult *= 1.26;
      return '【驯兽特性/群体战术】（协同契约魔兽夹击目标，全伤害+26%）';
    },
  },
  {
    talent: 214, // 圣骑士 (Paladin)
    name: '至圣斩',
    rate: 32,
    apply(atker, defer, ctx) {
      ctx.dmg_mult *= 1.32;
      ctx.en_dmg_mult *= 1.2;
      return '【圣武士特性/至圣斩】（神圣光辉灌注剑刃重创目标，伤害+32%，气力伤害+20%）';
    },
  },
  {
    talent: 215, // 吟游诗人 (Bard)
    name: '不谐低语',
    rate: 30,
    apply(atker, defer, ctx) {
      ctx.dmg_mult *= 1.18;
      ctx.en_dmg_mult *= 1.4;
      return '【惑控法术/不谐低语】（刺耳音律冲击敌方精神，伤害+18%，气力伤害+40%）';
    },
  },
  {
    talent: 216, // 炼金术士 (Alchemist)
    name: '强酸瓶投掷',
    rate: 30,
    apply(atker, defer, ctx) {
      ctx.dmg_mult *= 1.22;
      ctx.armor_shred_flat += 45;
      return '【炼金战技/强酸瓶投掷】（腐蚀性药剂蚀穿甲胄，伤害+22%，大幅削减护甲）';
    },
  },
  {
    talent: 217, // 舞娘 (Dancer)
    name: '迷乱剑舞',
    rate: 30,
    apply(atker, defer, ctx) {
      ctx.ignore_def_pct = Math.max(ctx.ignore_def_pct, 0.25);
      ctx.en_dmg_mult *= 1.35;
      return '【战舞特性/迷乱剑舞】（灵巧步法绕开防线，无视25%防御，气力伤害+35%）';
    },
  },
  {
    talent: 219, // 魔剑士 (Eldritch Knight / Magus)
    name: '法术斩击',
    rate: 32,
    apply(atker, defer, ctx) {
      ctx.dmg_mult *= 1.28;
      ctx.en_dmg_mult *= 1.22;
      return '【魔剑特性/法术斩击】（将塑能法术传导至兵刃同调斩落，伤害+28%，气力伤害+22%）';
    },
  },
  {
    talent: 221, // 游侠 (Ranger)
    name: '猎人印记',
    rate: 30,
    apply(atker, defer, ctx) {
      ctx.ignore_def_pct = Math.max(ctx.ignore_def_pct, 0.25);
      ctx.dmg_mult *= 1.24;
      return '【游侠法术/猎人印记】（锁定猎物破绽精准追击，无视25%防御，伤害+24%）';
    },
  },
  {
    talent: 222, // 邪术师 (Warlock)
    name: '魔能爆',
    rate: 32,
    apply(atker, defer, ctx) {
      ctx.dmg_mult *= 1.28;
      ctx.en_dmg_mult *= 1.3;
      return '【邪术师戏法/魔能爆】（倾泻异界宗主赐予的秘术力场，伤害+28%，气力伤害+30%）';
    },
  },
];

/**
 * 第二层：8位前线战斗型专属角色的个人专长与法术（D&D Feats & Spells）
 * （注：17 玛奥、24 莉莉、35 菲娅、37 露露姆为非战斗后方伴侣角色，不在此表内赋予违和的砍杀技能，改走后方营地祝福）
 */
const UNIQUE_HEROINE_SKILLS = {
  20: {
    name: '荣耀至圣斩',
    rate: 32,
    apply(atker, defer, ctx) {
      ctx.dmg_mult *= 1.3;
      ctx.en_dmg_mult *= 1.3;
      return '★【金红桃特性/荣耀至圣斩】圣武士辉光灌注刺剑，连续刺穿防线！（HP与气力伤害+30%）';
    },
  },
  21: {
    name: '诡影偷袭',
    rate: 30,
    apply(atker, defer, ctx) {
      ctx.dmg_mult *= 1.22;
      ctx.en_dmg_mult *= 1.15;
      return '★【银黑桃专长/诡影偷袭】借诡术分身掩护投出致命暗器！（伤害+22%，气力伤害+15%）';
    },
  },
  22: {
    name: '巨武器破甲斩',
    rate: 32,
    apply(atker, defer, ctx) {
      ctx.dmg_mult *= 1.28;
      const base_def = era.get(`cflag:${atker}:14`) || chara(atker).dungeon.防御力;
      chara(atker).dungeon.防御力 = Math.min(
        Math.floor(base_def * 1.5),
        chara(atker).dungeon.防御力 + Math.floor(base_def * 0.15) + 30,
      );
      return '★【黑方片专长/巨武器破甲斩】重剑猛劈震裂防线，并稳固防御架势！（伤害+28%，自身防御提升）';
    },
  },
  23: {
    name: '冰锥术',
    rate: 32,
    apply(atker, defer, ctx) {
      ctx.dmg_mult *= 1.24;
      ctx.en_dmg_mult *= 1.35;
      return '★【白梅花法术/冰锥术】扶正眼镜完成五环塑能施法，极寒冰锥席卷敌阵！（伤害+24%，气力伤害+35%）';
    },
  },
  31: {
    name: '纠缠破魔矢',
    rate: 35,
    apply(atker, defer, ctx) {
      ctx.ignore_def_pct = Math.max(ctx.ignore_def_pct, 0.35);
      ctx.en_dmg_mult *= 1.4;
      return '★【琼法术/纠缠破魔矢】自然神术附着箭矢，穿透护甲并束缚心神！（无视35%防御，气力伤害+40%）';
    },
  },
  32: {
    name: '红龙吐息',
    rate: 36,
    apply(atker, defer, ctx) {
      ctx.dmg_mult *= 1.42;
      ctx.armor_shred_flat += 60;
      return '★【普林希斯特性/红龙吐息】古龙血脉威压爆发，灼热龙息熔毁敌方甲胄！（伤害+42%，大幅削减护甲）';
    },
  },
  33: {
    name: '焰击术',
    rate: 35,
    apply(atker, defer, ctx) {
      ctx.dmg_mult *= 1.35;
      ctx.en_dmg_mult *= 1.35;
      return '★【嘉德法术/焰击术】五环神圣光焰自穹顶轰然坠落！（HP与气力伤害+35%）';
    },
  },
  34: {
    name: '动作如潮',
    rate: 35,
    apply(atker, defer, ctx) {
      ctx.dmg_mult *= 1.4;
      ctx.ignore_def_pct = Math.max(ctx.ignore_def_pct, 0.3);
      return '★【葵希罗特性/动作如潮】冠军勇士的武艺突破极限，瞬间斩出致命连击！（无视30%防御，伤害+40%）';
    },
  },
};

/**
 * 第三层：D&D 武器精擅表（Weapon Mastery，识别号 40~59）
 */
const WEAPON_ARTS = {
  40: { name: '顺劈精擅', rate: 20, dmg_mult: 1.15, en_mult: 1.1 },
  41: { name: '奥术引导', rate: 22, dmg_mult: 1.12, en_mult: 1.25 },
  42: { name: '绊摔精擅', rate: 25, dmg_mult: 1.1, en_mult: 1.35, lust: 35 },
  43: { name: '迅捷双持', rate: 24, dmg_mult: 1.2, ignore_def: 0.2 },
  44: { name: '灵巧投掷', rate: 22, dmg_mult: 1.15, en_mult: 1.15 },
  45: { name: '穿刺射击', rate: 24, dmg_mult: 1.2, ignore_def: 0.15 },
  46: { name: '震荡重击', rate: 20, dmg_mult: 1.15, heal_pct: 0.05 },
  47: { name: '推撞精擅', rate: 25, dmg_mult: 1.22, ignore_def: 0.3 },
  48: { name: '横扫收割', rate: 24, dmg_mult: 1.22, en_mult: 1.25 },
  49: { name: '擒抱束缚', rate: 30, dmg_mult: 1.15, en_mult: 1.45, lust: 50 },
  50: { name: '烦扰刺击', rate: 25, dmg_mult: 1.18, ignore_def: 0.22 },
  51: { name: '长柄大师', rate: 24, dmg_mult: 1.24, en_mult: 1.15 },
  52: { name: '疾风连击', rate: 25, dmg_mult: 1.2, ignore_def: 0.25 },
  53: {
    name: '神圣复仇灵光',
    rate: 25,
    dmg_mult: 1.18,
    en_mult: 1.15,
    heal_pct: 0.05,
  },
  54: {
    name: '汲魂吞噬',
    rate: 26,
    dmg_mult: 1.22,
    en_mult: 1.2,
    lifesteal_pct: 0.12,
  },
  55: {
    name: '自然苏生',
    rate: 26,
    dmg_mult: 1.12,
    en_mult: 1.25,
    heal_pct: 0.06,
    en_heal_pct: 0.08,
  },
  56: {
    name: '破甲冲刺',
    rate: 26,
    dmg_mult: 1.2,
    ignore_def: 0.25,
  },
  57: {
    name: '锋锐重斩',
    rate: 25,
    dmg_mult: 1.22,
    en_mult: 1.15,
  },
  58: {
    name: '君王敕令',
    rate: 28,
    dmg_mult: 1.14,
    en_mult: 1.35,
    lust: 55,
  },
  59: {
    name: '幽影突袭',
    rate: 26,
    dmg_mult: 1.2,
    ignore_def: 0.18,
    en_mult: 1.15,
  },
  70: { name: '霜刺连斩', rate: 25, dmg_mult: 1.16, ignore_def: 0.2, en_mult: 1.15 },
  71: { name: '血舞连击', rate: 26, dmg_mult: 1.18, lifesteal_pct: 0.1 },
  72: { name: '焚甲劈裂', rate: 24, dmg_mult: 1.25, ignore_def: 0.3 },
  73: { name: '麻痹神经毒', rate: 28, dmg_mult: 1.1, en_mult: 1.35, lust: 45 },
  74: { name: '连锁雷暴', rate: 26, dmg_mult: 1.18, en_mult: 1.3, en_heal_pct: 0.06 },
  75: { name: '断罪处刑', rate: 25, dmg_mult: 1.28, ignore_def: 0.25, lifesteal_pct: 0.08 },
};

/**
 * 计算并执行角色在单挑/迎击/团战中的【三层专长战技 + 武器精擅 + 战斗架势加成】
 */

/**
 * 【v0.7.2 调教养成度 ➔ 战斗攻防直连】：
 * 计算我方角色因调教开发（顺从/欲望/侍奉/四围感觉/陷落/上位素质）获得的战斗加成
 * @param {number} cid
 * @returns {{dmg_mult: number, en_mult: number, dr_pct: number, lifesteal: number, tag: string}}
 */
function get_training_combat_boon(cid) {
  if (!cid || cid <= 0 || chara(cid).invasion.状态 === 2) {
    return { dmg_pct: 0, en_pct: 0, dmg_mult: 1.0, en_mult: 1.0, dr_pct: 0, lifesteal: 0, tag: '' };
  }
  const is_fallen =
    (era.get(`talent:${cid}:85`) || 0) === 1 ||
    (era.get(`talent:${cid}:76`) || 0) === 1;
  const abl_sum =
    (era.get(`abl:${cid}:10`) || 0) +
    (era.get(`abl:${cid}:11`) || 0) +
    (era.get(`abl:${cid}:16`) || 0) +
    (era.get(`abl:${cid}:0`) || 0) +
    (era.get(`abl:${cid}:1`) || 0) +
    (era.get(`abl:${cid}:2`) || 0) +
    (era.get(`abl:${cid}:3`) || 0) +
    (era.get(`abl:${cid}:6`) || 0);
  if (!is_fallen && abl_sum <= 3) {
    return { dmg_pct: 0, en_pct: 0, dmg_mult: 1.0, en_mult: 1.0, dr_pct: 0, lifesteal: 0, tag: '' };
  }

  let has_3a = false;
  try {
    has_3a = require('#/chara/maou-sovereign-talent').has_maou_talent('3A');
  } catch (_) {
    log_caught_error('dungeon/combat-skills:get_training_combat_boon', _);
  }
  let dmg_pct = Math.min(has_3a ? 75 : 60, abl_sum * 2);
  let en_pct = Math.min(50, abl_sum * 2);
  let dr_pct = Math.min(30, Math.floor(abl_sum * 0.8));
  let lifesteal = 0;

  if (is_fallen) {
    dmg_pct += 20;
    en_pct += 20;
    dr_pct += 8;
  }

  // 上位素质加成
  const upper_ids = [74, 75, 77, 78, 234, 235, 236, 237, 238, 353, 354, 355, 356, 357, 358, 359, 371, 372, 373, 374, 375];
  let upper_cnt = 0;
  for (const tid of upper_ids) {
    if ((era.get(`talent:${cid}:${tid}`) || 0) !== 0) upper_cnt += 1;
  }
  dmg_pct += Math.min(40, upper_cnt * 8);

  if ((era.get(`talent:${cid}:83`) || 0) !== 0 || (era.get(`talent:${cid}:374`) || 0) !== 0) {
    lifesteal += 0.08;
  }
  if ((era.get(`talent:${cid}:88`) || 0) !== 0 || (era.get(`talent:${cid}:373`) || 0) !== 0) {
    dr_pct = Math.min(45, dr_pct + 12);
  }

  return {
    dmg_pct,
    en_pct,
    dmg_mult: 1 + dmg_pct / 100,
    en_mult: 1 + en_pct / 100,
    dr_pct,
    lifesteal,
    tag: dmg_pct >= 25 ? `【魔将调教共鸣+${dmg_pct}%】` : '',
  };
}

function evaluate_offensive_skills(atker, defer, w, rand, move_ctx = null) {
  const stance = get_tactical_stance(atker);
  const ctx = {
    logs: [],
    dmg_mult: 1.0,
    en_dmg_mult: 1.0,
    ignore_def_pct: 0,
    armor_shred_flat: 0,
    lifesteal_pct: 0,
    lust_juel_gain: 0,
  };

  let rate_bonus = 0;
  try {
    if (
      chara(atker).invasion.状态 !== 2 &&
      require('#/chara/maou-sovereign-talent').has_maou_talent('8B')
    ) {
      rate_bonus += 10;
    }
  } catch (_) {
    log_caught_error('dungeon/combat-skills:evaluate_offensive_skills', _);
  }
  const train_boon = get_training_combat_boon(atker);
  if (train_boon.dmg_mult > 1.0) {
    ctx.dmg_mult *= train_boon.dmg_mult;
    ctx.en_dmg_mult *= train_boon.en_mult;
    ctx.lifesteal_pct += train_boon.lifesteal;
  }
  if (chara(atker).invasion.状态 !== 2) {
    const boons = get_homefront_wife_boons();
    if (boons.dmg_pct_bonus > 0) {
      const mao_mult = 1 + boons.dmg_pct_bonus / 100;
      ctx.dmg_mult *= mao_mult;
      ctx.en_dmg_mult *= mao_mult;
    }
  }
  if ((era.get('cflag:0:9424') || 0) > 0) {
    if (chara(atker).invasion.状态 !== 2) {
      ctx.dmg_mult *= 1.15;
      ctx.en_dmg_mult *= 1.15;
    } else {
      ctx.dmg_mult *= 0.85;
      ctx.en_dmg_mult *= 0.85;
    }
  }
  if ((era.get(`talent:${atker}:359`) || 0) !== 0) {
    ctx.en_dmg_mult *= 1.25;
  }
  if (stance.id === 1) {
    ctx.dmg_mult *= 1.25;
    rate_bonus += 15;
  } else if (stance.id === 2) {
    ctx.en_dmg_mult *= 1.45;
    ctx.lust_juel_gain += 35;
    rate_bonus += 10;
  } else if (stance.id === 3) {
    const max_en = era.get(`maxbase:${atker}:1`) || 0;
    if (max_en > 0) {
      chara(atker).dungeon.气力 = Math.min(
        max_en,
        chara(atker).dungeon.气力 + Math.floor(max_en * 0.06),
      );
    }
    const base_def = era.get(`cflag:${atker}:14`) || 0;
    if (base_def > 0) {
      chara(atker).dungeon.防御力 = Math.min(
        Math.floor(base_def * 1.5),
        chara(atker).dungeon.防御力 + Math.max(5, Math.floor(base_def * 0.05)),
      );
    }
  }

  if ((era.get(`ex_talent:${atker}:2`) || 0) !== 0 && rand(100) < 30 + rate_bonus) {
    ctx.dmg_mult *= 1.22;
    ctx.en_dmg_mult *= 1.22;
    ctx.logs.push('★【深渊血统】下层界宗主血脉产生共鸣！（全伤害+22%）');
  }

  const unique_skill = UNIQUE_HEROINE_SKILLS[atker];
  if (unique_skill && rand(100) < unique_skill.rate + rate_bonus) {
    const msg = unique_skill.apply(atker, defer, ctx);
    if (msg) ctx.logs.push(msg);
  }

  for (const jskill of JOB_SKILLS) {
    if ((era.get(`talent:${atker}:${jskill.talent}`) || 0) !== 0) {
      if (rand(100) < jskill.rate + rate_bonus) {
        const msg = jskill.apply(atker, defer, ctx);
        if (msg) ctx.logs.push(msg);
        break;
      }
    }
  }

  const wid = w?.识别号 || 40;
  const wart = WEAPON_ARTS[wid];
  if (wart && rand(100) < wart.rate + rate_bonus) {
    if (wart.dmg_mult) ctx.dmg_mult *= wart.dmg_mult;
    if (wart.en_mult) ctx.en_dmg_mult *= wart.en_mult;
    if (wart.ignore_def) {
      ctx.ignore_def_pct = Math.max(ctx.ignore_def_pct, wart.ignore_def);
    }
    if (wart.lifesteal_pct) ctx.lifesteal_pct += wart.lifesteal_pct;
    if (wart.lust) ctx.lust_juel_gain += wart.lust;
    // v0.6.5：野生入侵勇者（状态 === 2）不触发武器精擅自回血/自回蓝，避免勇者边打边回满
    if (chara(atker).invasion.状态 !== 2) {
      if (wart.heal_pct) {
        const max_hp = era.get(`maxbase:${atker}:0`) || 1000;
        const heal = Math.floor(max_hp * wart.heal_pct);
        chara(atker).dungeon.体力 = Math.min(max_hp, chara(atker).dungeon.体力 + heal);
      }
      if (wart.en_heal_pct) {
        const max_en = era.get(`maxbase:${atker}:1`) || 1000;
        const eheal = Math.floor(max_en * wart.en_heal_pct);
        chara(atker).dungeon.气力 = Math.min(max_en, chara(atker).dungeon.气力 + eheal);
      }
    }
    ctx.logs.push(`【武器精擅/${wart.name}】触发！`);
  }

  const r1 = { 存储编号: era.get(`cflag:${atker}:551`) || 0 };
  const r2 = { 存储编号: era.get(`cflag:${atker}:552`) || 0 };
  if (equip_database(r1) && equip_database(r2) && r1.效果 > 0 && r2.效果 > 0) {
    if (r1.效果 === r2.效果) {
      ctx.dmg_mult *= 1.1;
      ctx.en_dmg_mult *= 1.1;
    } else if (
      (r1.效果 === 9 || r1.效果 === 15) &&
      (r2.效果 === 9 || r2.效果 === 15)
    ) {
      ctx.en_dmg_mult *= 1.25;
      ctx.lust_juel_gain += 40;
    }
  }

  // v0.6.5：未捕获的野生入侵勇者（状态 === 2）回调战技与武器精擅膨胀（仅保留 40% 增幅，且不享受吸血与高破甲），恢复地城防线压制力
  if (chara(atker).invasion.状态 === 2) {
    if (ctx.dmg_mult > 1.0) {
      ctx.dmg_mult = 1.0 + (ctx.dmg_mult - 1.0) * 0.4;
    }
    if (ctx.en_dmg_mult > 1.0) {
      ctx.en_dmg_mult = 1.0 + (ctx.en_dmg_mult - 1.0) * 0.4;
    }
    ctx.ignore_def_pct = Math.min(ctx.ignore_def_pct, 0.12);
    ctx.armor_shred_flat = Math.floor(ctx.armor_shred_flat * 0.35);
    ctx.lifesteal_pct = 0;
  }

  // v1.2.0：12 通用战斗关键词（零特判，基于 ex_talent:802..813，不受野生勇者战技衰减）
  if (has_combat_keyword(atker, 802)) {
    ctx.ignore_def_pct = 1.0;
    ctx.magic_pierce = true;
  }
  if (has_combat_keyword(atker, 808)) {
    ctx.en_dmg_mult *= 1.5;
  }
  if (is_revenge_active(atker, move_ctx)) {
    ctx.dmg_mult *= 1.5;
    ctx.revenge_triggered = true;
    ctx.logs.push('[复仇] 带着同伴退场的怒火发动首回合强攻（攻击x1.50）！');
  }
  if (has_combat_keyword(atker, 811)) {
    ctx.lifesteal_pct += 0.25;
  }
  if (has_combat_keyword(atker, 812)) {
    const max_hp_bw = era.get(`maxbase:${atker}:0`) || 1000;
    if (chara(atker).dungeon.体力 < Math.floor(max_hp_bw * 0.4)) {
      ctx.dmg_mult *= 1.4;
      ctx.logs.push('[背水] 体力不足40%，绝境爆发（攻击x1.40）！');
    }
  }

  if (defer > 0) {
    if (ctx.armor_shred_flat > 0) {
      const base_def = era.get(`cflag:${defer}:14`) || chara(defer).dungeon.防御力;
      const floor_def = Math.floor(base_def * 0.35);
      chara(defer).dungeon.防御力 = Math.max(
        floor_def,
        chara(defer).dungeon.防御力 - ctx.armor_shred_flat,
      );
    }
    if (ctx.lust_juel_gain > 0) {
      era.set(
        `juel:${defer}:5`,
        (era.get(`juel:${defer}:5`) || 0) + ctx.lust_juel_gain,
      );
    }
  }

  return ctx;
}

/**
 * 计算防御方【护甲减免（60~69号 CFLAG:553）+ 战斗架势 + 后方伴侣虔诚护盾】对 HP 伤害与气力伤害的减免
 */
function apply_armor_and_stance_mitigation(defer, hp_dmg, en_dmg) {
  let final_hp = Math.max(0, hp_dmg);
  let final_en = Math.max(0, en_dmg);
  let log = '';

  const stance = get_tactical_stance(defer);
  if (stance.id === 1) {
    final_hp = Math.floor(final_hp * 1.15);
  } else if (stance.id === 3) {
    final_hp = Math.floor(final_hp * 0.7);
    final_en = Math.floor(final_en * 0.7);
  }

  // 若受击方为我方在队出击角色（非野生入侵勇者 state===2，涵盖状态 3 迎击、状态 12 远征与圣灵要塞我方刺客），享受调教减免与后方莉莉【虔诚护盾】减伤加成
  const is_ally = (era.get(`cflag:${defer}:1`) || 0) !== 2;
  const mit_tags = [];
  if (is_ally) {
    const train_def = get_training_combat_boon(defer);
    if (train_def.dr_pct > 0) {
      if (final_hp > 0) {
        final_hp = Math.max(1, Math.floor((final_hp * (100 - train_def.dr_pct)) / 100));
      }
      if (final_en > 0) {
        final_en = Math.max(1, Math.floor((final_en * (100 - train_def.dr_pct)) / 100));
      }
      mit_tags.push(`调教减免-${train_def.dr_pct}%`);
    }
    const boons = get_homefront_wife_boons();
    if (boons.dr_pct_bonus > 0) {
      if (final_hp > 0) {
        final_hp = Math.max(
          1,
          Math.floor((final_hp * (100 - boons.dr_pct_bonus)) / 100),
        );
      }
      if (final_en > 0) {
        final_en = Math.max(
          1,
          Math.floor((final_en * (100 - boons.dr_pct_bonus)) / 100),
        );
      }
      mit_tags.push(`莉莉护符-${boons.dr_pct_bonus}%`);
    }
  }

  const armor_code = era.get(`cflag:${defer}:553`) || 0;
  if (armor_code > 0) {
    const dec = decode_equip_no(armor_code);
    const row = EQUIP_DATABASE[dec.识别号];
    const aname = EQUIP_ARMOR_NAMES[dec.识别号];
    if (row && aname) {
      // 防具基础防御力已在 weapon_restore 中计入面板 DEF，此处仅结算温和百分比减伤，不重复扣固定减伤
      const pct_red = Math.min(
        22,
        Math.max(3, Math.floor((100 - (row.防御伤害 || 96)) * 0.7)) + dec.强度,
      );
      if (final_hp > 0) {
        final_hp = Math.max(
          1,
          Math.floor((final_hp * (100 - pct_red)) / 100),
        );
      }
      const en_pct_red = Math.min(
        24,
        Math.max(3, Math.floor((100 - (row.气力伤害 || 98)) * 0.7)) + dec.强度,
      );
      if (final_en > 0) {
        final_en = Math.max(
          1,
          Math.floor((final_en * (100 - en_pct_red)) / 100),
        );
      }
      mit_tags.unshift(`${aname}减免-${pct_red}%`);
    }
  }
  // v1.2.0：803 坚固 —— 单次所受 HP 伤害封顶为自身 maxbase:0 的 20%
  if (final_hp > 0 && has_combat_keyword(defer, 803)) {
    const max_hp_firm = era.get(`maxbase:${defer}:0`) || 1000;
    const firm_cap = Math.max(1, Math.floor(max_hp_firm * 0.2));
    if (final_hp > firm_cap) {
      final_hp = firm_cap;
      mit_tags.push('坚固封顶20%');
    }
  }

  if (mit_tags.length > 0) {
    log = `[${mit_tags.join('/')}]`;
  }

  return { hp_dmg: final_hp, en_dmg: final_en, mitigation_log: log };
}

/**
 * 检查并触发【士气崩溃 (Morale Break)】非致命生擒奖励（含露露姆后勤整备加成）
 */
function check_stamina_break_capture(atker, defer, move_ctx = null) {
  if (defer <= 0) return false;
  if (try_backwater_en_save(defer, move_ctx)) return false;
  if (chara(defer).dungeon.气力 <= 0 && chara(defer).dungeon.体力 > 0) {
    if ((era.get(`cflag:${defer}:9326`) || 0) === 0) {
      era.set(`cflag:${defer}:9326`, 1);
      if (chara(defer).dungeon.体力 < 350) {
        chara(defer).dungeon.体力 = 350;
      }
      const boons = get_homefront_wife_boons();
      let has_9a = false;
      try {
        has_9a = require('#/chara/maou-sovereign-talent').has_maou_talent('9A');
      } catch (_) {
        log_caught_error('dungeon/combat-skills:check_stamina_break_capture', _);
      }
      const mult = (boons.break_juel_mult || 1.0) * (has_9a ? 2.0 : 1.0);
      const j4 = Math.floor(120 * mult);
      const j5 = Math.floor(180 * mult);
      era.set(`juel:${defer}:4`, (era.get(`juel:${defer}:4`) || 0) + j4);
      era.set(`juel:${defer}:5`, (era.get(`juel:${defer}:5`) || 0) + j5);
      let sov9a_note = '';
      if (has_9a) {
        if ((era.get(`abl:${defer}:10`) || 0) < 2) {
          era.set(`abl:${defer}:10`, 2);
        }
        if ((era.get(`mark:${defer}:2`) || 0) < 1) {
          era.set(`mark:${defer}:2`, 1);
        }
        const defer_lv = Math.max(1, era.get(`cflag:${defer}:9`) || 1);
        const bounty_g = Math.max(500, defer_lv * 60);
        era.set('flag:money', (era.get('flag:money') || 0) + bounty_g);
        sov9a_note = ` / 【王座神威】直赋顺从Lv2+屈服Lv1+赏金${bounty_g}G`;
      }
      const settings = era.get('flag:5') || 0;
      if ((settings & 32) !== 0) {
        const lulum_note =
          (boons.break_juel_mult || 1.0) > 1.0
            ? ` / 含露露姆【后勤整备】+${Math.round(((boons.break_juel_mult || 1.0) - 1) * 100)}%`
            : '';
        era.print(
          `★【士气崩溃 (Morale Break)！】${name_of(defer)}的意志豁免彻底失败，弃械瘫倒在地（非致命生擒加成${lulum_note}${sov9a_note}：恭顺宝珠+${j4} / 欲情宝珠+${j5}）！`,
        );
      }
      return true;
    }
  }
  return false;
}

module.exports = {
  JOB_SKILLS,
  UNIQUE_HEROINE_SKILLS,
  WEAPON_ARTS,
  has_combat_keyword,
  init_battle_keyword_state,
  get_aegis_stacks,
  consume_aegis,
  strip_aegis,
  is_revenge_active,
  consume_revenge,
  try_backwater_en_save,
  trigger_death_will,
  get_training_combat_boon,
  evaluate_offensive_skills,
  apply_armor_and_stance_mitigation,
  check_stamina_break_capture,
};
