'use strict';

/**
 * @file 战斗 HUD 轮播“多样式长短交错”演出调度器（Maou Redux v1.1.1）。
 *
 * 升级要点：
 *   1. 全量覆盖 5 类高频主干句：宣招（使用XX攻击！）、一击秒杀/清列、魔物反击、
 *      拼死忍耐着（修复漏配）、清场转场（替代复读的负责防御的怪物全灭了……）。
 *   2. 严格按 `is_expedition` 隔离守城战与异界远征语境，彻底杜绝敌我错位与现代梗。
 *   3. 长短节拍交错穿插：在招式之间穿插 0.65x 极短拟声拍、走位拉扯、魔物生态特写、
 *      战损延续与守城/远征短评，且不连续重复同一样式。
 *   4. 跨会话迎击口上去重环（RECENT_KOJO_RING）：同半日连打多场时拦截原样复读的迎击开场白。
 */

const era = require('#/era-electron');
const {
  PAIRS,
  MAGIC_REACTIONS,
} = require('#/dungeon/flavor/monster-pairs');
const {
  DUEL_PAIRS,
  DUEL_BLOCK_LINES,
} = require('#/dungeon/flavor/duel-pairs');
const {
  FUMBLE_EVENTS,
  MORALE_QUIPS,
  SIEGE_COMMENTARY,
  EXPEDITION_COMMENTARY,
  DUEL_SPECIAL_LOGS,
} = require('#/dungeon/flavor/drama-events');
const {
  ATTACK_OPENERS,
  KILL_FINISHERS,
  MONSTER_STRIKES,
  SHORT_CLASHES,
  INTERLEAVE_SCENES,
  HERO_DEFEND_BLOCKS,
  BOSS_TANK_BLOCKS,
} = require('#/dungeon/flavor/interleave-beats');

/** TALENT:200~222 到 6 大战斗手段标签的优先级映射 */
const CLASS_TALENT_PRIORITY = [
  ['shield', [214, 205]],
  ['blade', [219, 210, 218, 200]],
  ['arcane', [211, 222, 216, 201]],
  ['holy', [206, 202]],
  ['agile', [207, 213, 217, 203]],
  ['ranged', [221, 208, 212, 215]],
];

/** E:(b+7) 凌辱类型/种族（0..12）到 7 大生态标签映射 */
const RACE_ID_TO_TAG = {
  0: 'undead',
  1: 'horde',
  2: 'slime',
  3: 'horde',
  4: 'vine',
  5: 'vine',
  6: 'trickster',
  7: 'colossus',
  8: 'demon',
  9: 'demon',
  10: 'colossus',
  11: 'undead',
  12: 'colossus',
};

/** 8 位前线战斗型专属角色 ID（避免注入通用勇者微台词导致 OOC） */
const SIGNATURE_CHARA_IDS = new Set([20, 21, 22, 23, 31, 32, 33, 34]);

/** 模块级跨会话迎击口上去重环（同半日连打多场时防止固定开场白机械复读） */
const RECENT_KOJO_RING = [];
const RECENT_KOJO_CAP = 10;

function is_repeated_kojo_line(raw_text) {
  const s = String(raw_text || '').trim();
  if (!s || (!s.includes('「') && !s.includes('」'))) return false;
  if (RECENT_KOJO_RING.includes(s)) return true;
  RECENT_KOJO_RING.push(s);
  if (RECENT_KOJO_RING.length > RECENT_KOJO_CAP) {
    RECENT_KOJO_RING.shift();
  }
  return false;
}

function resolve_class_tag(cid) {
  if (!cid || cid <= 0) return 'generic';
  for (const [tag, tids] of CLASS_TALENT_PRIORITY) {
    for (const tid of tids) {
      if ((era.get(`talent:${cid}:${tid}`) || 0) > 0) {
        return tag;
      }
    }
  }
  return 'generic';
}

function resolve_race_tag(race_id) {
  const key = Number(race_id);
  return RACE_ID_TO_TAG[key] || 'horde';
}

function get_class_icon_key(class_tag) {
  if (!class_tag || class_tag === 'generic') return '';
  return `class-${class_tag}`;
}

function get_race_icon_key(race_tag) {
  if (!race_tag) return '';
  return `race-${race_tag}`;
}

function get_stance_icon_key(stance_id) {
  const n = Number(stance_id);
  if (!Number.isInteger(n) || n < 0 || n > 3) return '';
  return `stance-${n}`;
}

function classify_style(text, seq, delay_override) {
  const s = String(text || '');
  if (s.startsWith('✦【')) {
    const m = s.match(/^✦【([^】]+)】/);
    return {
      color: '#ff9f43',
      delay_mult: delay_override || 1.2,
      highlight_event: {
        iconKey: 'event-counter',
        label: m ? m[1] : '破招',
        tone: 'gold',
        seq,
      },
    };
  }
  if (s.startsWith('★【')) {
    const m = s.match(/^★【([^】]+)】/);
    return {
      color: '#7bed9f',
      delay_mult: delay_override || 1.25,
      highlight_event: {
        iconKey: 'event-fumble',
        label: m ? m[1] : '翻车',
        tone: 'emerald',
        seq,
      },
    };
  }
  if (s.startsWith('✗【')) {
    const m = s.match(/^✗【([^】]+)】/);
    return {
      color: '#ff6b81',
      delay_mult: delay_override || 1.2,
      highlight_event: {
        iconKey: 'event-break',
        label: m ? m[1] : '破防',
        tone: 'crimson',
        seq,
      },
    };
  }
  if (s.startsWith('❖【')) {
    const m = s.match(/^❖【([^】]+)】/);
    return {
      color: '#d6a2e8',
      delay_mult: delay_override || 1.15,
      highlight_event: {
        iconKey: 'event-throne',
        label: m ? m[1] : '战报',
        tone: 'violet',
        seq,
      },
    };
  }
  if (s.startsWith('◆【')) {
    const m = s.match(/^◆【([^】]+)】/);
    return {
      color: '#a29bfe',
      delay_mult: delay_override || 1.1,
      highlight_event: {
        iconKey: 'event-counter',
        label: m ? m[1] : '压制',
        tone: 'violet',
        seq,
      },
    };
  }
  return { color: '', delay_mult: delay_override || 1, highlight_event: null };
}

function fill_template(tpl, vars) {
  return String(tpl || '')
    .replace(/\{H\}/g, vars.H || '先锋')
    .replace(/\{M\}/g, vars.M || '魔物')
    .replace(/\{A\}/g, vars.A || '攻方')
    .replace(/\{D\}/g, vars.D || '守方')
    .replace(/\{W\}/g, vars.W || '兵刃')
    .replace(/\{N\}/g, vars.N !== undefined ? String(vars.N) : '数');
}

function get_chara_template_id(cid) {
  if (!cid || cid <= 0) return 0;
  try {
    const no = era.get(`cflag:${cid}:0`);
    if (no && no > 0) return Number(no);
  } catch (_) {
    // ignore
  }
  return Number(cid) || 0;
}

function pick_active_monster(snap, delta) {
  const cols = (snap && Array.isArray(snap.cols)) ? snap.cols : [];
  if (delta && Array.isArray(delta.cols)) {
    const hit_idx = delta.cols.findIndex((c) => c && (c.hit || c.acting));
    if (hit_idx >= 0 && cols[hit_idx] && cols[hit_idx].id > 0) {
      return cols[hit_idx];
    }
  }
  return cols.find((c) => c && c.id > 0 && c.num > 0) || cols.find((c) => c && c.id > 0) || null;
}

function clash_bucket_for_class(class_tag) {
  if (class_tag === 'ranged') return 'ranged';
  if (class_tag === 'arcane' || class_tag === 'holy') return 'arcane';
  if (class_tag === 'shield') return 'heavy';
  if (class_tag === 'blade' || class_tag === 'agile') return 'blade';
  return 'generic';
}

function create_flavor_director(opts = {}) {
  const mode = opts.mode || 'party_vs_monster';
  const is_expedition = Boolean(opts.is_expedition);
  const leader_cid = opts.leader_cid || 0;
  const enemy_cid = opts.enemy_cid || 0;
  const leader_class = opts.leader_class || resolve_class_tag(leader_cid);
  const enemy_class = mode === 'duel' ? (opts.enemy_class || resolve_class_tag(enemy_cid)) : 'generic';
  const leader_no = get_chara_template_id(leader_cid);
  const enemy_no = mode === 'duel' ? get_chara_template_id(enemy_cid) : 0;
  const is_leader_sig = SIGNATURE_CHARA_IDS.has(leader_no);
  const is_enemy_sig = SIGNATURE_CHARA_IDS.has(enemy_no);

  let frame_idx = 0;
  let extra_count = 0;
  let last_extra_frame = -10;
  let last_extra_style = '';
  let event_seq = 0;
  let did_hp_half = false;
  let did_hp_low = false;
  let did_en_low = false;
  let did_fumble_extra = false;
  let has_wound = false;
  let last_acting_mon = null;
  let last_acting_hero = '';
  const used_templates = new Set();

  function pick_from(arr) {
    if (!Array.isArray(arr) || arr.length === 0) return '';
    const fresh = arr.filter((item) => !used_templates.has(item));
    const pool = fresh.length > 0 ? fresh : arr;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    used_templates.add(chosen);
    return chosen;
  }

  function can_emit_extra(min_gap = 2) {
    return frame_idx >= 4 && extra_count < 4 && (frame_idx - last_extra_frame) >= min_gap;
  }

  function mark_extra(style_name) {
    extra_count += 1;
    last_extra_frame = frame_idx;
    last_extra_style = style_name;
  }

  function decorate(text, delay_override, color_override) {
    event_seq += 1;
    const styled = classify_style(text, event_seq, delay_override);
    return {
      display_text: text,
      color: color_override || styled.color,
      delay_mult: styled.delay_mult,
      highlight_event: styled.highlight_event,
    };
  }

  function pick_interleave_beat(vars, class_tag, race_tag, allow_short) {
    const candidates = [];
    if (allow_short && last_extra_style !== 'short_clash') {
      candidates.push('short_clash');
    }
    if (last_extra_style !== 'positioning') {
      candidates.push('positioning');
    }
    if (mode === 'party_vs_monster' && race_tag && INTERLEAVE_SCENES.ecology[race_tag] && last_extra_style !== 'ecology') {
      candidates.push('ecology');
    }
    if (has_wound && last_extra_style !== 'wound_echo') {
      candidates.push('wound_echo');
    }
    if (candidates.length === 0) return null;
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    if (picked === 'short_clash') {
      const bucket = clash_bucket_for_class(class_tag);
      const line = pick_from(SHORT_CLASHES[bucket] || SHORT_CLASHES.generic);
      mark_extra('short_clash');
      return decorate(fill_template(line, vars), 0.65, '#e8dcc8');
    }
    if (picked === 'ecology') {
      const line = pick_from(INTERLEAVE_SCENES.ecology[race_tag]);
      mark_extra('ecology');
      return decorate(fill_template(line, vars), 0.9, '#b8c4d0');
    }
    if (picked === 'wound_echo') {
      const line = pick_from(INTERLEAVE_SCENES.wound_echo);
      mark_extra('wound_echo');
      return decorate(fill_template(line, vars), 0.9, '#e0a9a9');
    }
    const line = pick_from(INTERLEAVE_SCENES.positioning);
    mark_extra('positioning');
    return decorate(fill_template(line, vars), 0.85, '#c4cdd6');
  }

  function process_party_log(raw_text, snap, delta) {
    const hero_name = snap?.leader?.name || '先锋';
    const mon = pick_active_monster(snap, delta);
    const mon_name = mon ? (mon.raw_name || mon.name || '魔物') : '魔物';
    const race_tag = mon ? (mon.race_tag || resolve_race_tag(mon.race)) : 'horde';
    const spec_id = mon ? Number(mon.special || 0) : 0;
    const resist_mask = mon ? Number(mon.resist || 0) : 0;
    const eff_class = leader_class === 'generic' ? 'blade' : leader_class;
    const vars = { H: hero_name, M: mon_name, A: hero_name, D: hero_name, W: '兵刃' };

    if (delta && (delta.leader_hp < 0 || delta.leader_hit)) {
      has_wound = true;
    }

    let replaced = null;
    let trigger_short_clash = false;

    // 0. 同半日重复迎击口上去重
    if (is_repeated_kojo_line(raw_text)) {
      const bucket = clash_bucket_for_class(leader_class);
      replaced = decorate(
        fill_template(pick_from(SHORT_CLASHES[bucket] || SHORT_CLASHES.generic), vars),
        0.7,
        '#e8dcc8',
      );
    }
    // 1. 高频宣招句：勇者XX使用YY攻击！
    else if (/^(.+?)使用(.+?)攻击！$/.test(raw_text)) {
      const m = raw_text.match(/^(.+?)使用(.+?)攻击！$/);
      const actor = m[1].replace(/^勇者/, '') || hero_name;
      const weapon = m[2] || '兵刃';
      last_acting_hero = actor;
      const opener_pool = ATTACK_OPENERS[leader_class] || ATTACK_OPENERS.generic;
      replaced = decorate(
        fill_template(pick_from(opener_pool), { ...vars, H: actor, W: weapon }),
        0.95,
      );
      trigger_short_clash = true;
    }
    // 2. 一击秒杀 Boss：勇者的攻击打倒了『XX的boss』……
    else if (/勇者(?:属下)?的攻击打倒了『(.+?)的boss』/.test(raw_text)) {
      const m = raw_text.match(/『(.+?)的boss』/);
      const boss_name = (m && m[1]) || mon_name;
      const boss_pool = KILL_FINISHERS.boss[leader_class] || KILL_FINISHERS.boss.generic;
      replaced = decorate(
        fill_template(pick_from(boss_pool), { ...vars, M: boss_name }),
        1.05,
        '#ffd787',
      );
    }
    // 3. 普通魔物击杀 / 全灭：勇者的攻击将XX的N只破坏掉了…… / 全灭了……
    else if (/勇者的攻击将(.+?)的(\d+)只破坏掉了/.test(raw_text)) {
      const m = raw_text.match(/勇者的攻击将(.+?)的(\d+)只破坏掉了/);
      const mname = (m && m[1]) || mon_name;
      const cnt = (m && m[2]) || '数';
      replaced = decorate(
        fill_template(pick_from(KILL_FINISHERS.pack.slice(0, 3)), { ...vars, M: mname, N: cnt }),
        0.95,
      );
    } else if (/勇者的攻击令(.+?)全灭了/.test(raw_text) || /^(.+?)全灭了……$/.test(raw_text)) {
      if (!raw_text.includes('负责防御的怪物')) {
        const m = raw_text.match(/(?:勇者的攻击令)?(.+?)全灭了/);
        const mname = (m && m[1]) || mon_name;
        replaced = decorate(
          fill_template(pick_from(KILL_FINISHERS.pack.slice(3)), { ...vars, M: mname }),
          0.95,
          '#ffd787',
        );
      }
    }
    // 4. 清场复读句：负责防御的怪物全灭了……（按远征/守城分流转场镜头）
    else if (raw_text.includes('负责防御的怪物全灭了')) {
      const pool = is_expedition
        ? INTERLEAVE_SCENES.expedition_push
        : INTERLEAVE_SCENES.clear_transition;
      replaced = decorate(fill_template(pick_from(pool), vars), 0.85, '#b8c4d0');
    }
    // 5. 魔物反击起手句：『XX的Boss』发动了攻击！ / XX发动了攻击！
    else if (/^(?:『(.+?)的Boss』|(.+?))发动了攻击！$/.test(raw_text)) {
      const m = raw_text.match(/^(?:『(.+?)的Boss』|(.+?))发动了攻击！$/);
      const raw_mon_label = (m && (m[1] || m[2])) || '';
      const cols = Array.isArray(snap?.cols) ? snap.cols : [];
      const matched_col =
        cols.find(
          (c) =>
            c &&
            c.id > 0 &&
            raw_mon_label &&
            (raw_mon_label === c.raw_name ||
              raw_mon_label === c.name ||
              (c.raw_name && raw_mon_label.includes(c.raw_name))),
        ) || mon;
      const acting_race_tag = matched_col
        ? matched_col.race_tag || resolve_race_tag(matched_col.race)
        : race_tag;
      const attacker_mon =
        (m && (m[1] ? `${m[1]}首领` : m[2])) ||
        (matched_col ? matched_col.raw_name || matched_col.name : '') ||
        mon_name;
      last_acting_mon = {
        name: attacker_mon,
        raw_name: matched_col ? matched_col.raw_name || attacker_mon : attacker_mon,
        race_tag: acting_race_tag,
        special: matched_col ? Number(matched_col.special || 0) : spec_id,
        resist: matched_col ? Number(matched_col.resist || 0) : resist_mask,
      };
      const strike_pool = MONSTER_STRIKES[acting_race_tag] || MONSTER_STRIKES.horde;
      replaced = decorate(
        fill_template(pick_from(strike_pool), { ...vars, M: attacker_mon }),
        0.95,
      );
    }
    // 6. 魔力暴走 / 弹药耗尽 / 魔法抵抗
    else if (raw_text === '*魔力暴走了！*' || raw_text.includes('魔力暴走了')) {
      replaced = decorate(fill_template(pick_from(FUMBLE_EVENTS.magic_backfire), vars));
    } else if (/弹药用尽[、，]只能干瞪眼/.test(raw_text)) {
      replaced = decorate(fill_template(pick_from(FUMBLE_EVENTS.no_ammo), vars));
    } else if (raw_text.includes('BOSS成功抵抗了魔法攻击') || raw_text.includes('魔法箭好像完全没有效果')) {
      const mkey = resist_mask > 0
        ? 'resist'
        : (MAGIC_REACTIONS[race_tag] ? race_tag : 'generic');
      replaced = decorate(fill_template(pick_from(MAGIC_REACTIONS[mkey]), vars));
    }
    // 7. 0 伤硬扛/格挡句（区分「勇者格挡怪物」与「Boss 硬吃勇者攻击」，不再误用勇者命中台词）
    else if (
      raw_text.includes('拼死忍耐着怪物的攻击') ||
      raw_text.includes('拼命忍受着怪物的攻击')
    ) {
      const hero_match = raw_text.match(/^勇者(.+?)拼命忍受着/);
      const def_hero = (hero_match && hero_match[1]) || hero_name;
      const atk_mon = (last_acting_mon && last_acting_mon.name) || mon_name;
      replaced = decorate(
        fill_template(pick_from(HERO_DEFEND_BLOCKS), { ...vars, H: def_hero, M: atk_mon }),
        0.9,
        '#b8c4d0',
      );
    } else if (raw_text.includes('BOSS忍受着勇者')) {
      const cols = Array.isArray(snap?.cols) ? snap.cols : [];
      const boss_col = cols.find((c) => c && c.id > 0 && c.boss === 1 && c.num > 0) || mon;
      const boss_label = boss_col ? (boss_col.raw_name || boss_col.name || mon_name) : mon_name;
      const atk_hero = last_acting_hero || hero_name;
      replaced = decorate(
        fill_template(pick_from(BOSS_TANK_BLOCKS), { ...vars, H: atk_hero, M: boss_label }),
        0.95,
        '#e8dcc8',
      );
    } else if (raw_text.includes('勇者的攻击落空了')) {
      const pair = PAIRS[`${eff_class}:${race_tag}`];
      if (pair && pair.miss) {
        replaced = decorate(fill_template(pick_from(pair.miss), vars));
      }
    }

    // 8. 多样式长短交错追帧（单场上限 4 条；短拟声冷却 1 帧，长镜头冷却 2 帧）
    let extra_entry = null;
    if (snap?.leader && snap.leader.max_hp > 0) {
      const hp_ratio = snap.leader.hp / snap.leader.max_hp;
      const en_ratio = snap.leader.max_en > 0 ? snap.leader.en / snap.leader.max_en : 1;

      if (can_emit_extra(2) && !did_hp_low && hp_ratio > 0 && hp_ratio <= 0.25) {
        did_hp_low = true;
        extra_entry = decorate(fill_template(pick_from(MORALE_QUIPS.hp_low), vars));
        mark_extra('morale');
      } else if (can_emit_extra(2) && !did_en_low && en_ratio > 0 && en_ratio <= 0.25 && hp_ratio > 0.3) {
        did_en_low = true;
        extra_entry = decorate(fill_template(pick_from(MORALE_QUIPS.en_low), vars));
        mark_extra('morale');
      } else if (can_emit_extra(2) && !did_hp_half && !is_leader_sig && hp_ratio > 0.25 && hp_ratio <= 0.5) {
        did_hp_half = true;
        const pool = MORALE_QUIPS.hp_half[leader_class] || MORALE_QUIPS.hp_half.generic;
        extra_entry = decorate(fill_template(pick_from(pool), vars));
        mark_extra('morale');
      } else if (can_emit_extra(2) && !did_fumble_extra && !is_expedition && Math.random() < 0.14) {
        if (race_tag === 'slime' && (eff_class === 'shield' || eff_class === 'blade')) {
          did_fumble_extra = true;
          extra_entry = decorate(fill_template(pick_from(FUMBLE_EVENTS.slime_slip), vars));
          mark_extra('fumble');
        } else if (spec_id === 11 && eff_class === 'shield') {
          did_fumble_extra = true;
          extra_entry = decorate(fill_template(pick_from(FUMBLE_EVENTS.charm_dense), vars));
          mark_extra('fumble');
        } else if (race_tag === 'horde' && hp_ratio <= 0.45) {
          did_fumble_extra = true;
          extra_entry = decorate(fill_template(pick_from(FUMBLE_EVENTS.horde_upset), vars));
          mark_extra('fumble');
        }
      } else if (can_emit_extra(1) && trigger_short_clash && Math.random() < 0.45) {
        extra_entry = pick_interleave_beat(vars, leader_class, race_tag, true);
      } else if (can_emit_extra(2) && Math.random() < 0.22) {
        if (Math.random() < 0.45) {
          const alive_mon_ratio = mon && mon.max_mhp > 0 ? mon.cur_mhp / mon.max_mhp : 0.5;
          if (is_expedition) {
            let ekey = 'close_fight';
            if (hp_ratio > 0.55 && alive_mon_ratio < 0.45) ekey = 'ally_adv';
            else if (hp_ratio < 0.45 && alive_mon_ratio > 0.55) ekey = 'enemy_adv';
            extra_entry = decorate(fill_template(pick_from(EXPEDITION_COMMENTARY[ekey]), vars));
            mark_extra('commentary');
          } else {
            let skey = 'close_fight';
            if (hp_ratio < 0.45 && alive_mon_ratio > 0.55) skey = 'monster_adv';
            else if (hp_ratio > 0.6 && alive_mon_ratio < 0.4) skey = 'hero_adv';
            extra_entry = decorate(fill_template(pick_from(SIEGE_COMMENTARY[skey]), vars));
            mark_extra('commentary');
          }
        } else {
          extra_entry = pick_interleave_beat(vars, leader_class, race_tag, true);
        }
      }
    }

    return {
      display_text: replaced ? replaced.display_text : raw_text,
      color: replaced ? replaced.color : '',
      delay_mult: replaced ? replaced.delay_mult : 1,
      highlight_event: replaced ? replaced.highlight_event : null,
      extra_entry,
    };
  }

  function process_duel_log(raw_text, snap, delta) {
    const L = snap?.leader;
    const E = snap?.enemy;
    const left_name = L?.name || '攻方';
    const right_name = E?.name || '守方';

    const left_is_attacker = Boolean(
      delta?.enemy_hit ||
      delta?.leader_acting ||
      (!delta?.leader_hit && !delta?.enemy_acting && raw_text.includes(left_name)),
    );
    const atk_name = left_is_attacker ? left_name : right_name;
    const def_name = left_is_attacker ? right_name : left_name;
    const atk_class = (left_is_attacker ? leader_class : enemy_class) === 'generic'
      ? 'blade'
      : (left_is_attacker ? leader_class : enemy_class);
    const def_class = (left_is_attacker ? enemy_class : leader_class) === 'generic'
      ? 'blade'
      : (left_is_attacker ? enemy_class : leader_class);
    const vars = { A: atk_name, D: def_name, H: atk_name, M: def_name, W: '兵刃' };

    if (delta && (delta.leader_hp < 0 || delta.enemy_hp < 0)) {
      has_wound = true;
    }

    let replaced = null;
    let trigger_short_clash = false;

    if (is_repeated_kojo_line(raw_text)) {
      const bucket = clash_bucket_for_class(atk_class);
      replaced = decorate(
        fill_template(pick_from(SHORT_CLASHES[bucket] || SHORT_CLASHES.generic), vars),
        0.7,
        '#e8dcc8',
      );
    } else if (/^(.+?)使用(.+?)攻击！$/.test(raw_text)) {
      const m = raw_text.match(/^(.+?)使用(.+?)攻击！$/);
      const weapon = (m && m[2]) || '兵刃';
      const opener_pool = ATTACK_OPENERS[atk_class] || ATTACK_OPENERS.generic;
      replaced = decorate(
        fill_template(pick_from(opener_pool), { ...vars, H: atk_name, M: def_name, W: weapon }),
        0.95,
      );
      trigger_short_clash = true;
    } else if (/弹药用尽[、，]只能干瞪眼/.test(raw_text)) {
      replaced = decorate(fill_template(pick_from(FUMBLE_EVENTS.duel_no_ammo), vars));
    } else if (raw_text.includes('发出了迅捷的2连击')) {
      replaced = decorate(fill_template(pick_from(DUEL_SPECIAL_LOGS.double_hit), vars));
    } else if (raw_text.includes('假装攻击……其实在放水')) {
      replaced = decorate(fill_template(pick_from(DUEL_SPECIAL_LOGS.hold_back), vars));
    } else if (raw_text.includes('拼命忍受着') || raw_text.includes('拼死忍耐着')) {
      const cleaned = raw_text.replace(/^(?:\[[^\]]+\]\s*)+/, '').trim();
      const block_match = cleaned.match(
        /^(.+?)(?:拼命忍受着|拼死忍耐着)(?:勇者|奴隶|圣灵骑士·?)?(.+?)的攻击/,
      );
      const parsed_def =
        (block_match && block_match[1]
          ? block_match[1].replace(/^(?:勇者|奴隶|圣灵骑士·?)/, '').trim()
          : '') || def_name;
      const parsed_atk =
        (block_match && block_match[2] ? block_match[2].trim() : '') || atk_name;
      replaced = decorate(
        fill_template(pick_from(DUEL_BLOCK_LINES), { ...vars, A: parsed_atk, D: parsed_def }),
        0.9,
        '#b8c4d0',
      );
    } else if (raw_text.includes('的攻击落空了')) {
      const pair = DUEL_PAIRS[`${atk_class}:${def_class}`];
      if (pair && pair.miss) {
        replaced = decorate(fill_template(pick_from(pair.miss), vars));
      }
    }

    let extra_entry = null;
    const def_unit = left_is_attacker ? E : L;
    const def_is_sig = left_is_attacker ? is_enemy_sig : is_leader_sig;
    if (def_unit && def_unit.max_hp > 0) {
      const hp_ratio = def_unit.hp / def_unit.max_hp;
      const en_ratio = def_unit.max_en > 0 ? def_unit.en / def_unit.max_en : 1;

      if (can_emit_extra(2) && !did_en_low && en_ratio > 0 && en_ratio <= 0.25 && hp_ratio > 0.3) {
        did_en_low = true;
        extra_entry = decorate(fill_template(pick_from(MORALE_QUIPS.en_low), vars));
        mark_extra('morale');
      } else if (can_emit_extra(2) && !did_hp_low && hp_ratio > 0 && hp_ratio <= 0.25) {
        did_hp_low = true;
        extra_entry = decorate(fill_template(pick_from(MORALE_QUIPS.hp_low), vars));
        mark_extra('morale');
      } else if (can_emit_extra(2) && !did_hp_half && !def_is_sig && hp_ratio > 0.25 && hp_ratio <= 0.5) {
        did_hp_half = true;
        const pool = MORALE_QUIPS.hp_half[def_class] || MORALE_QUIPS.hp_half.generic;
        extra_entry = decorate(fill_template(pick_from(pool), { ...vars, H: def_name }));
        mark_extra('morale');
      } else if (can_emit_extra(1) && trigger_short_clash && Math.random() < 0.45) {
        extra_entry = pick_interleave_beat(vars, atk_class, '', true);
      } else if (can_emit_extra(2) && Math.random() < 0.16 && L && E && L.max_hp > 0 && E.max_hp > 0) {
        const l_r = L.hp / L.max_hp;
        const e_r = E.hp / E.max_hp;
        if (l_r <= 0.45 && e_r <= 0.45) {
          const comm = is_expedition ? EXPEDITION_COMMENTARY.close_fight : SIEGE_COMMENTARY.close_fight;
          extra_entry = decorate(fill_template(pick_from(comm), vars));
          mark_extra('commentary');
        } else {
          extra_entry = pick_interleave_beat(vars, atk_class, '', true);
        }
      }
    }

    return {
      display_text: replaced ? replaced.display_text : raw_text,
      color: replaced ? replaced.color : '',
      delay_mult: replaced ? replaced.delay_mult : 1,
      highlight_event: replaced ? replaced.highlight_event : null,
      extra_entry,
    };
  }

  return {
    leader_class,
    enemy_class,
    process_log(raw_text, ctx = {}) {
      frame_idx += 1;
      if (!raw_text) {
        return {
          display_text: '',
          color: '',
          delay_mult: 1,
          highlight_event: null,
          extra_entry: null,
        };
      }
      if (mode === 'duel') {
        return process_duel_log(raw_text, ctx.curr_snap, ctx.delta);
      }
      return process_party_log(raw_text, ctx.curr_snap, ctx.delta);
    },
  };
}

module.exports = {
  resolve_class_tag,
  resolve_race_tag,
  get_class_icon_key,
  get_race_icon_key,
  get_stance_icon_key,
  create_flavor_director,
};
