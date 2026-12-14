/**
 * @file 战力乘区、后方伴侣光环（士气/减伤/回血/先攻）、调教共鸣与经济税率拆解汇总器（v0.8.0）。
 *
 * 纯只读查询模块（不改写任何存档槽位），供角色详情页、选人列表、地城概况、衣橱装备页、
 * 战斗 HUD 与审讯室统一展示「百分比乘算从哪来、当前叠到多少」的直观入口与悬停拆解（Tooltip）。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const {
  NON_COMBATANT_WIFE_IDS,
  is_non_combatant_wife,
  get_homefront_wife_boons,
} = require('#/chara/chara-category');
const { equip_check, equip_powerup } = require('#/system/equip/equip-check');
const { decode_equip_no, equip_database } = require('#/system/equip/equip-lookup');
const {
  EQUIP_DATABASE,
  EQUIP_WEAPON_NAMES,
  EQUIP_ARMOR_NAMES,
  EQUIP_RING_NAMES,
} = require('#/data/equip-database');
const { log_caught_error } = require('#/utils/safe-catch');

function get0(key) {
  return era.get(key) || 0;
}

const WIFE_BOON_META = {
  17: {
    name: '玛奥',
    boon_name: '英雄宴/玛奥的便当',
    short: '便当：全军伤害+8%/战后回血回气8%',
    effect_desc: '全军出战角色造成的体力（HP）伤害与气力（士气）伤害提升 8%，且迎击/要塞/远征战斗胜利后自动恢复 8% 最大体力与气力（士气）',
  },
  24: {
    name: '莉莉',
    boon_name: '虔诚护盾/莉莉的护符',
    short: '护符：全军受HP与士气伤害-8%',
    effect_desc: '全军出战角色受到的体力（HP）伤害与气力（士气）伤害直接减免 8%',
  },
  35: {
    name: '菲娅',
    boon_name: '诗人之激励/菲娅的祈愿',
    short: '祈愿：全军先攻检定+1',
    effect_desc: '全军出战角色在交战时的先攻速度检定固定 +1',
  },
  37: {
    name: '露露姆',
    boon_name: '后勤整备/露露姆的打理',
    short: '整备：士气崩溃活捉宝珠+50%',
    effect_desc: '战斗中打空敌方气力触发【士气崩溃 (Morale Break)】无伤活捉时，当场获得的恭顺宝珠与欲情宝珠提升 50%（120/180 ➔ 180/270）',
  },
};

/**
 * 查询单名后方伴侣（17/24/35/37）的营地祝福激活状态与悬停说明。
 * @param {number} cid
 */
function get_wife_boon_status(cid) {
  const base_meta = WIFE_BOON_META[cid];
  if (!base_meta) return null;
  let harem_boost = false;
  try {
    harem_boost = require('#/chara/maou-sovereign-talent').has_maou_talent('3B');
  } catch (_) {
    log_caught_error('chara/combat-aura-summary:get_wife_boon_status', _);
  }
  const meta = { ...base_meta };
  if (harem_boost) {
    if (cid === 17) {
      meta.short = '便当：全军增伤与战后回血总值×1.5（万魔寝宫）';
      meta.effect_desc = '全军出战角色造成的体力（HP）伤害与气力（士气）伤害及战后恢复效果（含属性成长）整体提升 ×1.50（【万魔寝宫】生效）';
    } else if (cid === 24) {
      meta.short = '护符：全军受HP与士气伤害-12%（万魔寝宫×1.5）';
      meta.effect_desc = '全军出战角色受到的体力（HP）伤害与气力（士气）伤害直接减免 12%（含【万魔寝宫】×1.5增幅）';
    } else if (cid === 35) {
      meta.short = '祈愿：全军先攻检定+2（万魔寝宫×1.5）';
      meta.effect_desc = '全军出战角色在交战时的先攻速度检定固定 +2（含【万魔寝宫】×1.5增幅）';
    } else if (cid === 37) {
      meta.short = '整备：士气崩溃活捉宝珠+75%（万魔寝宫×1.5）';
      meta.effect_desc = '战斗中打空敌方气力触发【士气崩溃 (Morale Break)】无伤活捉时，当场获得的恭顺宝珠与欲情宝珠提升 75%（含【万魔寝宫】×1.5增幅）';
    }
  }
  const st = get0(`cflag:${cid}:1`);
  const in_castle = st === 0 || st === 7;
  const fallen =
    cid === 37 ||
    get0(`talent:${cid}:85`) !== 0 ||
    get0(`talent:${cid}:76`) !== 0 ||
    get0(`talent:${cid}:327`) !== 0;
  const duty_mode = get0(`cflag:${cid}:9344`);
  const non_combat = is_non_combatant_wife(cid);
  const active = in_castle && fallen && non_combat;
  let reason = '已激活（留守后方为全军提供常驻营地支援；可在角色页[26]切换为前线出战）';
  if (!non_combat) {
    reason =
      duty_mode === 1
        ? '未激活（已手动切换为前线披挂出战；可在角色页[26]切回后方营地支援）'
        : '未激活（已转职战斗职业自动转为前线参战；可在角色页[26]切回后方营地支援以重新激活光环）';
  } else if (!in_castle) {
    reason = '未激活（当前不在魔王城待机/苗床状态，归城待机后自动生效）';
  } else if (!fallen) {
    reason = '未激活（需调教至【爱慕】或【淫乱】陷落状态后自动激活）';
  }
  return {
    cid,
    ...meta,
    active,
    badge: active ? `★【${meta.boon_name}：生效中】` : `◇【${meta.boon_name}：未激活】`,
    reason,
    tooltip: `【后方伴侣营地祝福 / ${meta.boon_name}】\n/ 效果：${meta.effect_desc}\n/ 当前状态：${reason}`,
  };
}

/**
 * 查询十阶异界远征位面首领（cflag:cid:9387 = 1..10）的双阶权能激活状态与面板展示文案。
 * @param {number} cid
 */
function get_expedition_boss_perk_status(cid) {
  const stage = get0(`cflag:${cid}:9387`);
  if (stage < 1 || stage > 10) return null;
  let meta;
  let t1_on = false;
  let t2_on = false;
  let lines = { tier1_line: '', tier2_line: '' };
  try {
    const perks = require('#/system/expedition-boss-perks');
    meta = perks.EXPEDITION_BOSS_PERK_META[stage];
    if (!meta) return null;
    t1_on = perks.has_expedition_perk(stage, false);
    t2_on = perks.has_expedition_perk(stage, true);
    lines = perks.get_boss_perk_status_lines(stage);
  } catch (_) {
    log_caught_error('chara/combat-aura-summary:get_expedition_boss_perk_status', _);
    return null;
  }
  const active = t1_on || t2_on;
  const badge = t2_on
    ? `★【双阶权能已全开：${meta.tier1_name} / ${meta.tier2_name}】`
    : t1_on
      ? `✦【一阶权能已激活：${meta.tier1_name}｜二阶待陷落觉醒】`
      : `◇【位面双阶权能：生擒后解锁 ${meta.tier1_name}】`;
  const short_badge = t2_on
    ? `[★双阶权能：${meta.tier1_name}/${meta.tier2_name}]`
    : t1_on
      ? `[✦一阶权能：${meta.tier1_name}|二阶待觉醒]`
      : `[◇位面权能：待生擒]`;
  const text = `${lines.tier1_line}；${lines.tier2_line}`;
  const tooltip = `【第 ${stage} 阶远征首领双阶权能 / ${meta.name}】
/ ${lines.tier1_line}
/ ${lines.tier2_line}`;
  return {
    stage,
    name: meta.name,
    tier1_name: meta.tier1_name,
    tier1_desc: meta.tier1_desc,
    tier2_name: meta.tier2_name,
    tier2_desc: meta.tier2_desc,
    t1_on,
    t2_on,
    active,
    badge,
    short_badge,
    tier1_line: lines.tier1_line,
    tier2_line: lines.tier2_line,
    text,
    tooltip,
  };
}

/**
 * 拆解角色的「基础攻防 ➔ 实战攻防」百分比与固定加值构成。
 * @param {number} cid
 */
function get_atk_def_breakdown(cid) {
  const lv = get0(`cflag:${cid}:9`) || 1;
  const base_atk = get0(`cflag:${cid}:13`);
  const base_def = get0(`cflag:${cid}:14`);
  let sim_atk = base_atk;
  let sim_def = base_def;

  const steps = [];
  const power = equip_check(cid, 2);
  sim_atk = Math.floor((sim_atk * (10 + power)) / 10);
  sim_def = Math.floor((sim_def * (10 + power)) / 10);
  if (power > 0) {
    steps.push(
      `装备强化词条：基础攻防 ×${((10 + power) / 10).toFixed(1)}（+${power * 10}% ➔ 攻 ${sim_atk} / 防 ${sim_def}）`,
    );
  }

  const max_mp = get0(`maxbase:${cid}:1`);
  if (
    max_mp > 0 &&
    Math.floor((get0(`base:${cid}:1`) * 100) / max_mp) < 40 &&
    get0(`talent:${cid}:249`)
  ) {
    const add_lv = get0(`cflag:${cid}:9`);
    sim_atk += add_lv;
    sim_def += add_lv;
    steps.push(
      `专长【铁壁】（气力<40%触发）：攻防各 +${add_lv}（➔ 攻 ${sim_atk} / 防 ${sim_def}）`,
    );
  }

  const decay = equip_check(cid, 11);
  sim_atk = Math.floor(sim_atk / (decay + 1));
  sim_def = Math.floor(sim_def / (decay + 1));
  if (decay > 0) {
    steps.push(
      `装备劣化词条：攻防 ÷${decay + 1}（➔ 攻 ${sim_atk} / 防 ${sim_def}）`,
    );
  }

  const atk_ring = equip_check(cid, 7);
  if (atk_ring > 0) {
    sim_atk += atk_ring * 10;
    steps.push(
      `怪力戒指加成：攻击 +${atk_ring * 10}（➔ 攻 ${sim_atk} / 防 ${sim_def}）`,
    );
  }
  const def_ring = equip_check(cid, 8);
  if (def_ring > 0) {
    sim_def += def_ring * 10;
    steps.push(
      `强韧戒指加成：防御 +${def_ring * 10}（➔ 攻 ${sim_atk} / 防 ${sim_def}）`,
    );
  }

  const medals = get0(`exp:${cid}:81`);
  if (medals > 0) {
    if (get0(`talent:${cid}:210`)) {
      sim_atk += medals * 2;
      sim_def += medals;
      steps.push(
        `魔界将军勋章（${medals}枚）：攻击 +${medals * 2} / 防御 +${medals}（➔ 攻 ${sim_atk} / 防 ${sim_def}）`,
      );
    } else if (get0(`talent:${cid}:211`)) {
      sim_atk += medals;
      sim_def += medals * 2;
      steps.push(
        `魔导神官勋章（${medals}枚）：攻击 +${medals} / 防御 +${medals * 2}（➔ 攻 ${sim_atk} / 防 ${sim_def}）`,
      );
    }
  }

  const armor_stored = get0(`cflag:${cid}:553`);
  if (armor_stored > 0) {
    const armor_w = { 存储编号: armor_stored };
    if (equip_database(armor_w)) {
      const aname = EQUIP_ARMOR_NAMES[armor_w.识别号] || '防具';
      const def_base =
        armor_w.防御力 || (armor_w.识别号 >= 60 ? (armor_w.识别号 - 59) * 4 : 6);
      const enhance_bonus = (armor_w.强度 || 0) * 3;
      sim_def += def_base + enhance_bonus;
      steps.push(
        `护甲【${aname}${armor_w.强度 > 0 ? '+' + armor_w.强度 : ''}】：面板防御 +${def_base + enhance_bonus}（➔ 攻 ${sim_atk} / 防 ${sim_def}）`,
      );
    }
  }

  const dark_job = get0(`cflag:${cid}:9320`);
  if (dark_job > 0) {
    let dj_name = `恶堕阶职#${dark_job}`;
    try {
      const { get_dark_job_info } = require('#/chara/chara-job-change');
      const dj = get_dark_job_info(cid);
      if (dj) dj_name = dj.name;
    } catch (_) {
      log_caught_error('chara/combat-aura-summary:get_atk_def_breakdown', _);
    }
    const atk_mult =
      dark_job === 8 ? 130 : dark_job === 6 ? 130 : dark_job === 3 ? 125 : dark_job === 2 ? 125 : dark_job === 9 ? 115 : 120;
    const def_mult =
      dark_job === 8 ? 130 : dark_job === 1 ? 125 : dark_job === 2 ? 125 : dark_job === 5 ? 125 : dark_job === 9 ? 120 : 120 - 5;
    if (!get0(`talent:${cid}:210`) && !get0(`talent:${cid}:211`)) {
      sim_atk += medals * 2;
      sim_def += medals * 2;
      if (medals > 0) {
        steps.push(
          `恶堕阶职勋章共鸣（${medals}枚）：攻防各 +${medals * 2}（➔ 攻 ${sim_atk} / 防 ${sim_def}）`,
        );
      }
    } else if (dark_job === 8) {
      sim_def += medals * 2;
      if (medals > 0) {
        steps.push(
          `堕天战姬双重勋章（${medals}枚）：防御额外 +${medals * 2}（➔ 攻 ${sim_atk} / 防 ${sim_def}）`,
        );
      }
    }
    sim_atk = Math.floor((sim_atk * atk_mult) / 100);
    sim_def = Math.floor((sim_def * def_mult) / 100);
    steps.push(
      `恶堕阶职【${dj_name}】乘区：攻击 ×${(atk_mult / 100).toFixed(2)}（+${atk_mult - 100}%）/ 防御 ×${(def_mult / 100).toFixed(2)}（+${def_mult - 100}%）（➔ 攻 ${sim_atk} / 防 ${sim_def}）`,
    );
    if (dark_job === 7 && get0(`cflag:${cid}:570`) > 0) {
      sim_atk = Math.floor((sim_atk * 115) / 100);
      sim_def = Math.floor((sim_def * 115) / 100);
      steps.push(
        `淫靡魔物使契约魔兽协同：攻防额外 ×1.15（+15% ➔ 攻 ${sim_atk} / 防 ${sim_def}）`,
      );
    }
    if (get0(`cflag:${cid}:9321`) === 3) {
      sim_atk = Math.floor((sim_atk * 110) / 100);
      sim_def = Math.floor((sim_def * 110) / 100);
      steps.push(
        `恶堕路线【恶堕臣服风】：实战攻防额外 ×1.10（+10% ➔ 攻 ${sim_atk} / 防 ${sim_def}）`,
      );
    }
  }

  try {
    const { has_maou_talent } = require('#/chara/maou-sovereign-talent');
    const st = get0(`cflag:${cid}:1`);
    if (cid > 0 && st === 3 && has_maou_talent('7A')) {
      sim_atk = Math.floor((sim_atk * 112) / 100);
      sim_def = Math.floor((sim_def * 112) / 100);
      steps.push(
        `魔王霸权【7A/黑曜战旗】：地下城迎击驻防攻防 ×1.12（+12% ➔ 攻 ${sim_atk} / 防 ${sim_def}）`,
      );
    } else if (cid > 0 && st === 12 && has_maou_talent('7B')) {
      sim_atk = Math.floor((sim_atk * 112) / 100);
      sim_def = Math.floor((sim_def * 112) / 100);
      steps.push(
        `魔王霸权【7B/破界锋镝】：异界远征出战攻防 ×1.12（+12% ➔ 攻 ${sim_atk} / 防 ${sim_def}）`,
      );
    }
  } catch (_) {
    log_caught_error('chara/combat-aura-summary:get_atk_def_breakdown', _);
  }

  const moon_day_count = era_flag.day_count || 0;
  if (moon_day_count >= 12 && [13, 0, 1].includes((moon_day_count + 1) % 14)) {
    const race_t = get0(`talent:${cid}:314`);
    const is_nightborn = race_t === 2 || race_t === 3;
    const is_beastblood =
      !is_nightborn &&
      (Boolean(get0(`talent:${cid}:124`)) ||
        (Boolean(get0(`talent:${cid}:220`)) &&
          [1, 9, 10, 12].includes(get0(`talent:${cid}:319`))));
    if (is_nightborn) {
      sim_atk = Math.floor((sim_atk * 150) / 100);
      sim_def = Math.floor((sim_def * 150) / 100);
      const nb_label = race_t === 2 ? '人狼' : '吸血鬼';
      steps.push(
        `满月之夜【夜裔共鸣 · ${nb_label}】：攻防 ×1.50（+50% ➔ 攻 ${sim_atk} / 防 ${sim_def}）`,
      );
    } else if (is_beastblood) {
      sim_atk = Math.floor((sim_atk * 125) / 100);
      sim_def = Math.floor((sim_def * 125) / 100);
      steps.push(
        `满月之夜【兽血共鸣】：攻防 ×1.25（+25% ➔ 攻 ${sim_atk} / 防 ${sim_def}）`,
      );
    }
  }

  const raw_eff_atk = get0(`cflag:${cid}:11`);
  const raw_eff_def = get0(`cflag:${cid}:12`);
  const eff_atk = raw_eff_atk > 0 ? raw_eff_atk : sim_atk;
  const eff_def = raw_eff_def > 0 ? raw_eff_def : sim_def;
  if (raw_eff_atk > 0 && (eff_atk !== sim_atk || eff_def !== sim_def)) {
    steps.push(
      `局内战斗磨损/战技临时浮动：满状态基准 攻 ${sim_atk} / 防 ${sim_def} ➔ 当前实时 攻 ${eff_atk} / 防 ${eff_def}`,
    );
  }

  const weapon_stored = get0(`cflag:${cid}:550`);
  const w_rec = { 存储编号: weapon_stored > 0 ? weapon_stored : 40 };
  if (equip_database(w_rec)) {
    equip_powerup(w_rec, cid);
    const wname = EQUIP_WEAPON_NAMES[w_rec.识别号] || '剑';
    steps.push(
      `武装【${wname}${w_rec.强度 > 0 ? '+' + w_rec.强度 : ''}】：实战伤害倍率 ${w_rec.伤害强化 || 100}%（独立伤害乘区，不计入面板基础攻击）`,
    );
  }

  const detail_text =
    steps.length > 0
      ? steps.map((s) => `  · ${s}`).join('\n')
      : ' / 当前无额外百分比装备/阶职乘区（实战值 = 基础值）';

  return {
    lv,
    base_atk,
    base_def,
    calc_atk: sim_atk,
    calc_def: sim_def,
    eff_atk,
    eff_def,
    steps,
    tooltip: `【实战攻防面板拆解】\n/ 攻击力：基础 ${base_atk} ➔ 实战 ${eff_atk}\n/ 防御力：基础 ${base_def} ➔ 实战 ${eff_def}\n${detail_text}`,
  };
}

/**
 * 拆解角色的「调教战力共鸣（生命增伤/气力士气增伤/减伤/吸血）」与「大地图侵略统帅倍率」。
 * @param {number} cid
 */
function get_combat_resonance_breakdown(cid) {
  if (!cid || cid <= 0) {
    const maou_lv = get0('cflag:0:9');
    const maou_mult = ((100 + maou_lv) / 100).toFixed(2);
    const k_tags = [];
    if (get0('talent:0:325') === 1) k_tags.push('魔界知识×1.50');
    if (get0('talent:0:327') === 1) k_tags.push('淫魔知识×1.20');
    if (get0('talent:0:328') === 1) k_tags.push('魔虫知识×1.10');
    return {
      active: true,
      dmg_pct: 0,
      en_pct: 0,
      dr_pct: 0,
      lifesteal_pct: 0,
      leader_pct: 100 + maou_lv,
      total_cmd_mult_str: `×${maou_mult}`,
      short_tag: '',
      summary_line: `魔王亲征统帅补正：×${maou_mult}${k_tags.length > 0 ? `（另叠 ${k_tags.join(' / ')}）` : ''}`,
      tooltip: `【魔王统帅与学识乘区】\n/ 魔王等级补正：×${maou_mult}（随迷宫/魔王等级提升）\n/ 禁忌知识乘区：${k_tags.length > 0 ? k_tags.join(' × ') : '尚未解锁（魔界×1.50 / 淫魔×1.20 / 魔虫×1.10）'}`,
    };
  }

  const is_fallen = get0(`talent:${cid}:85`) === 1 || get0(`talent:${cid}:76`) === 1;
  const is_unique = [17, 20, 21, 22, 23, 24, 31, 32, 33, 34, 35, 37].includes(cid);
  const obey = get0(`abl:${cid}:10`);
  const desire = get0(`abl:${cid}:11`);
  const serv = get0(`abl:${cid}:16`);
  const c_sense = get0(`abl:${cid}:0`);
  const b_sense = get0(`abl:${cid}:1`);
  const v_sense = get0(`abl:${cid}:2`);
  const a_sense = get0(`abl:${cid}:3`);
  const m_sense = get0(`abl:${cid}:6`);
  const abl_sum = obey + desire + serv + c_sense + b_sense + v_sense + a_sense + m_sense + m_sense;

  let dmg_pct = 0;
  let en_pct = 0;
  let dr_pct = 0;
  let lifesteal_pct = 0;
  const parts = [];

  if (is_fallen || abl_sum > 3) {
    let has_3a = false;
    try {
      has_3a = require('#/chara/maou-sovereign-talent').has_maou_talent('3A');
    } catch (_) {
      log_caught_error('chara/combat-aura-summary:get_combat_resonance_breakdown', _);
    }
    const abl_dmg = Math.min(has_3a ? 75 : 60, abl_sum * 2);
    const abl_en = Math.min(50, abl_sum * 2);
    const abl_dr = Math.min(30, Math.floor(abl_sum * 0.8));
    dmg_pct += abl_dmg;
    en_pct += abl_en;
    dr_pct += abl_dr;
    parts.push(
      `调教能力总和（顺${obey}+欲${desire}+侍${serv}+四感${c_sense + b_sense + v_sense + a_sense}=${abl_sum}）：伤害+${abl_dmg}% / 气力（士气）削减+${abl_en}% / 减伤+${abl_dr}%`,
    );

    if (is_fallen) {
      dmg_pct += 20;
      en_pct += 20;
      dr_pct += 8;
      parts.push('陷落心境（爱慕/淫乱）：伤害+20% / 气力（士气）削减+20% / 减伤+8%');
    }

    const upper_ids = [
      74, 75, 77, 78, 234, 235, 236, 237, 238, 353, 354, 355, 356, 357, 358, 359, 371, 372, 373, 374, 375,
    ];
    let upper_cnt = 0;
    for (const tid of upper_ids) {
      if (get0(`talent:${cid}:${tid}`) !== 0) upper_cnt += 1;
    }
    if (upper_cnt > 0) {
      const up_dmg = Math.min(40, upper_cnt * 8);
      dmg_pct += up_dmg;
      parts.push(`上位淫乱/体质觉醒（${upper_cnt}项）：伤害+${up_dmg}%`);
    }

    if (get0(`talent:${cid}:83`) !== 0 || get0(`talent:${cid}:374`) !== 0) {
      lifesteal_pct += 8;
      parts.push('施虐体质共鸣：攻击附带 8% 生命汲取');
    }
    if (get0(`talent:${cid}:88`) !== 0 || get0(`talent:${cid}:373`) !== 0) {
      const old_dr = dr_pct;
      dr_pct = Math.min(45, dr_pct + 12);
      parts.push(`受虐/极度受虐护体：减伤额外 +${dr_pct - old_dr}%（封顶45%）`);
    }
  }

  // 侵略统帅倍率（calc_trained_leader_mult 同源算式）
  let leader_pct = 100 + Math.min(80, abl_sum * 3);
  if (is_fallen) leader_pct += 25;
  if (is_unique && is_fallen) leader_pct = Math.floor(leader_pct * 1.6);
  const lv = get0(`cflag:${cid}:9`);
  const hero_lv_pct = 100 + lv;
  const combined_invasion_mult = ((leader_pct * hero_lv_pct) / 10000).toFixed(2);

  const boons = get_homefront_wife_boons();
  const total_dmg_with_mao = dmg_pct + (boons.dmg_pct_bonus || 0);
  const total_dr_with_lily = dr_pct + (boons.dr_pct_bonus || 0);

  const short_tag =
    dmg_pct > 0 || dr_pct > 0
      ? `调教共鸣：伤+${dmg_pct}%/士气伤+${en_pct}%/减伤-${dr_pct}%`
      : '调教共鸣：未激活（需顺从/欲望/四感>3）';

  const summary_line = `调教共鸣：伤害+${dmg_pct}%${boons.dmg_pct_bonus > 0 ? `(叠玛奥便当共+${total_dmg_with_mao}%)` : ''} / 气力（士气）伤+${en_pct}% / 减伤-${dr_pct}%${boons.dr_pct_bonus > 0 ? `(叠莉莉护符共-${total_dr_with_lily}%)` : ''}${lifesteal_pct > 0 ? ` / 吸血${lifesteal_pct}%` : ''} | 侵略统帅补正：×${(leader_pct / 100).toFixed(2)}（叠等级共 ×${combined_invasion_mult}）`;

  const tooltip = [
    '【调教战力共鸣 & 侵略统帅乘区拆解】',
    `/ 实战生命伤害加成：+${dmg_pct}%（×${(1 + dmg_pct / 100).toFixed(2)}${boons.dmg_pct_bonus > 0 ? `；另享后方玛奥【英雄宴】+${boons.dmg_pct_bonus}%` : ''}）`,
    `/ 实战气力（士气）削减：+${en_pct}%（×${(1 + en_pct / 100).toFixed(2)}，打空敌方气力触发士气崩溃活捉）`,
    `/ 调教护主减伤：-${dr_pct}%${boons.dr_pct_bonus > 0 ? `（另享后方莉莉【虔诚护盾】-${boons.dr_pct_bonus}%，合计 -${total_dr_with_lily}%）` : ''}`,
    ...(lifesteal_pct > 0 ? [`/ 战技生命汲取：+${lifesteal_pct}%`] : []),
    ...(parts.length > 0 ? parts.map((p) => `  - ${p}`) : ['  - 当前顺从/欲望/侍奉/四感总和 ≤ 3 且未陷落，提升调教能力后自动解锁高额乘区']),
    `/ 大地图侵略统帅补正：魔将调教补正 ×${(leader_pct / 100).toFixed(2)}${is_unique && is_fallen ? '（含专属女主陷落 ×1.60 统帅倍增）' : ''} × 等级补正 ×${(hero_lv_pct / 100).toFixed(2)} = 综合 ×${combined_invasion_mult}`,
  ].join('\n');

  return {
    active: dmg_pct > 0 || dr_pct > 0,
    dmg_pct,
    en_pct,
    dr_pct,
    total_dr_with_lily,
    lifesteal_pct,
    leader_pct,
    hero_lv_pct,
    combined_invasion_mult,
    short_tag,
    summary_line,
    tooltip,
  };
}

/**
 * 拆解角色的「防具百分比减伤」与「双戒指隐藏共鸣」状态。
 * @param {number} cid
 */
function get_ring_and_armor_mitigation_breakdown(cid) {
  let armor_hp_red = 0;
  let armor_en_red = 0;
  let armor_name = '无';
  const armor_code = get0(`cflag:${cid}:553`);
  if (armor_code > 0) {
    const dec = decode_equip_no(armor_code);
    const row = EQUIP_DATABASE[dec.识别号];
    const aname = EQUIP_ARMOR_NAMES[dec.识别号];
    if (row && aname) {
      armor_name = `${aname}${dec.强度 > 0 ? '+' + dec.强度 : ''}`;
      armor_hp_red = Math.min(
        22,
        Math.max(3, Math.floor((100 - (row.防御伤害 || 96)) * 0.7)) + dec.强度,
      );
      armor_en_red = Math.min(
        24,
        Math.max(3, Math.floor((100 - (row.气力伤害 || 98)) * 0.7)) + dec.强度,
      );
    }
  }

  let ring_resonance = null;
  const r1 = { 存储编号: get0(`cflag:${cid}:551`) };
  const r2 = { 存储编号: get0(`cflag:${cid}:552`) };
  if (equip_database(r1) && equip_database(r2) && r1.效果 > 0 && r2.效果 > 0) {
    const r1_name = EQUIP_RING_NAMES[r1.识别号] || '戒指A';
    const r2_name = EQUIP_RING_NAMES[r2.识别号] || '戒指B';
    if (r1.效果 === r2.效果) {
      ring_resonance = {
        kind: 'same',
        tag: '双戒同效共鸣：全伤/士气伤+10%',
        desc: `佩戴同效果双戒（${r1_name}+${r2_name}）触发【双戒同频共鸣】：全伤害与气力（士气）伤害 ×1.10（+10%）`,
      };
    } else if (
      (r1.效果 === 9 || r1.效果 === 15) &&
      (r2.效果 === 9 || r2.效果 === 15)
    ) {
      ring_resonance = {
        kind: 'control',
        tag: '双戒惑控共鸣：士气伤+25%/欲情+40',
        desc: `佩戴【支配+洗脑】双戒组合触发【深渊惑控共鸣】：对敌气力（士气）削减 ×1.25（+25%），每次命中额外灌注 +40 欲情宝珠`,
      };
    }
  }

  return {
    armor_name,
    armor_hp_red,
    armor_en_red,
    ring_resonance,
  };
}

/**
 * 拆解当前据点月度税收乘区与魔王威望出兵档位。
 */
function get_economy_tax_breakdown() {
  const rest_tax_pct = get0('flag:9');
  let brothel_count = 0;
  for (let idx = 1; idx < 10; idx += 1) {
    if (get0(`flag:${idx + 349}`) === 507) brothel_count += 1;
  }
  const brothel_mult = Math.pow(1.1, brothel_count);

  const route_22 = era_exflag.route_22 || 0;
  const diamond_level =
    route_22 >= 51 && route_22 < 100 ? Math.trunc(route_22 / 10) : 0;
  const diamond_mult = diamond_level > 0 ? (10 + diamond_level) / 10 : 1.0;

  let sov_tax = false;
  let sov_blackgold = false;
  try {
    const sov_mod = require('#/chara/maou-sovereign-talent');
    sov_tax = sov_mod.has_maou_talent('4A');
    sov_blackgold = sov_mod.has_maou_talent('6A');
  } catch (_) {
    log_caught_error('chara/combat-aura-summary:get_economy_tax_breakdown', _);
  }

  const prestige = era_exflag.prestige || 0;
  let prestige_tier = '【相安无事】';
  let prestige_mult_str = '×1.00（无修正）';
  if (prestige <= 20) {
    prestige_tier = '【岌岌可危】';
    prestige_mult_str = '×0.00（怪物/魔力出兵直接失败！）';
  } else if (prestige <= 40) {
    prestige_tier = '【动荡不安】';
    prestige_mult_str = '×0.25（侵攻战力减为 1/4）';
  } else if (prestige <= 60) {
    const m = (100 + (prestige - 60) * 2) / 100;
    prestige_tier = '【略受质疑】';
    prestige_mult_str = `×${m.toFixed(2)}（侵攻战力折减）`;
  } else if (prestige <= 80) {
    prestige_tier = '【相安无事】';
    prestige_mult_str = '×1.00（标准战力）';
  } else {
    const eff_p = Math.min(120, prestige);
    const m = (100 + (eff_p - 80)) / 100;
    prestige_tier = '【广受爱戴】';
    prestige_mult_str = `×${m.toFixed(2)}（侵攻战力 +${eff_p - 80}%）`;
  }

  const tax_parts = [];
  if (rest_tax_pct !== 0) {
    tax_parts.push(`休息特别税 ${rest_tax_pct >= 0 ? '+' : ''}${rest_tax_pct}%`);
  }
  if (brothel_count > 0) {
    tax_parts.push(`娼馆街×${brothel_count}(风俗税×${brothel_mult.toFixed(2)})`);
  }
  if (diamond_level > 0) {
    tax_parts.push(`黑方片商管×1.${diamond_level}`);
  }
  if (sov_tax) {
    tax_parts.push('魔界税制+40%含人头税');
  }
  if (sov_blackgold) {
    tax_parts.push(`黑金分红+${Math.max(0, prestige) * 15}G`);
  }

  const tax_summary =
    tax_parts.length > 0 ? tax_parts.join(' · ') : '当前无额外百分比加成（点击[199]休息每次累加+5%当周特别税）';

  const tooltip = [
    '【魔城七日税收 & 威望统帅乘区明细】',
    `/ 当前威望档位：${prestige} 点 ${prestige_tier} ➔ 怪物/魔力出兵战力 ${prestige_mult_str}`,
    `/ 魔王特别税累计：+${rest_tax_pct}%（每次点击 [199] 休息累加 +5%，每 7 日发税结算后清零）`,
    `/ 娼馆街复合乘区：已建 ${brothel_count} 座 ➔ 肉便器/卖春税总额 ×${brothel_mult.toFixed(2)}（每座复合 ×1.10）`,
    `/ 黑方片商业运营：${diamond_level > 0 ? `已激活（总税收 ×1.${diamond_level}）` : '未激活（黑方片爱慕路线触发商业运营后总税收 ×1.5~×1.9）'}`,
    `/ 魔王霸权【魔界税制/黑金霸权】：${sov_tax ? '已点亮（每 7 日总税收 +40% + 城内眷属人头岁税、买级费用 -12%）' : '未点亮（点亮后每 7 日总税收 +40% + 城内眷属人头岁税、买级费用 -12%）'}${sov_blackgold ? ` | 黑金分红 +${Math.max(0, prestige) * 15} G` : ''}`,
  ].join('\n');

  return {
    rest_tax_pct,
    brothel_count,
    brothel_mult,
    diamond_level,
    diamond_mult,
    sov_tax,
    prestige,
    prestige_tier,
    prestige_mult_str,
    tax_summary,
    tooltip,
  };
}

/**
 * 计算地下城指定楼层（1..9）的设施消费溢价倍率与奸商陷阱倍率说明。
 * @param {number} floor
 */
function get_floor_multiplier_tooltip(floor) {
  const f = Math.max(1, Math.min(9, floor || 1));
  const shop_mult = (1 + (f - 1) * 0.35).toFixed(2);
  const trap_mult = ((100 + f * 25) / 100).toFixed(2);
  return `【第 ${f} 层深层经济乘区】\n/ 设施消费溢价倍率：×${shop_mult}（商店街/娼馆街/赌场/温泉等设施收益随楼层深度递增，1层×1.00 ➔ 9层×3.80）\n/ 奸商陷阱拔毛倍率：×${trap_mult}（1层×1.25 ➔ 9层×3.25）`;
}

module.exports = {
  WIFE_BOON_META,
  get_wife_boon_status,
  get_expedition_boss_perk_status,
  get_atk_def_breakdown,
  get_combat_resonance_breakdown,
  get_ring_and_armor_mitigation_breakdown,
  get_economy_tax_breakdown,
  get_floor_multiplier_tooltip,
};
