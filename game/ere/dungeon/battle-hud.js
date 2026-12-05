/**
 * @file 战术对阵面板 HUD（0.6.0 待办2：D&D 规则风格可视化战斗面板；0.8.5 方案 A-Plus 局部重绘版）。
 *
 * 覆盖四类战斗场景：
 *   1. 圣灵骑士堡垒一对一决斗（`invasion-arcana-battle.js`）
 *   2. 迷宫迎击一对一/小队战（`dungeon-battle2.js`）
 *   3. 迷宫防卫团战（`dungeon-battle.js`）
 *   4. 侵略中途精锐部队遭遇战（`page-invasion.js`）
 *
 * 【0.8.5 方案 A-Plus（顶栏锁定不闪屏 + 战报增量追加 + 底部 `<el-progress>` 进度条局部重绘 · 0.8s 统一节拍）】：
 *   - 告别旧版整框擦除再重画导致的整屏闪烁与割裂感；
 *   - 开战首帧一次性打印顶部静态信息头（标题、参战双方名称/等级/架势/攻防/装备/被动标签），战斗全程永不擦除；
 *   - 每 0.8s（800ms）推进一刀时，仅调用 `await era.clear(status_bar_lines)` 局部擦除最底部的实时血条底栏（约 4~6 行），
 *     将本刀新增战报永久追加在战报流末尾，随后在底部原位重绘角色 `<el-progress>` 动态过渡血条（去除重复的文字进度条，
 *     将出手/受击/差值跳字徽标直接内嵌进 `<el-progress>` 进度条行），并在底框收尾行传入 `{ flush: true }` 原子刷新 DOM。
 */

'use strict';

const era = require('#/era-electron');
const {
  enter_battle_hud_scope,
  exit_battle_hud_scope,
  is_turnend_fast_forwarding,
} = require('#/utils/text-style');
const { chara } = require('#/facade/chara');
const {
  decode_equip_no,
  equip_database,
} = require('#/system/equip/equip-lookup');
const {
  EQUIP_PREFIX_NAMES,
  EQUIP_WEAPON_NAMES,
  EQUIP_ARMOR_NAMES,
  EQUIP_RING_NAMES,
} = require('#/data/equip-database');
const { e_get, monstername } = require('#/dungeon/monster-data');
const { log_caught_error } = require('#/utils/safe-catch');
const {
  is_quiet_io_active,
  is_minimal_mode,
} = require('#/dungeon/dungeon-digest');

function is_hud_suppressed() {
  return is_quiet_io_active() || is_minimal_mode();
}
const {
  emit_battle_hud_ui,
  emit_live_battle_frame_ui,
  emit_live_battle_scene_ui,
  emit_party_battle_hud_ui,
} = require('#/utils/subpage-ui-payload');
const {
  resolve_class_tag,
  resolve_race_tag,
  get_class_icon_key,
  get_race_icon_key,
  get_stance_icon_key,
  create_flavor_director,
} = require('#/dungeon/battle-flavor');

/** 战斗姿态 / 战斗风格（D&D Fighting Styles & Tactical Stances，存 CFLAG:cid:9325） */
const STANCE_CONFIG = {
  0: {
    id: 0,
    name: '标准架势',
    short: '标准',
    desc: '攻守均衡的标准交战架势（攻防修正100%）',
  },
  1: {
    id: 1,
    name: '鲁莽强袭',
    short: '强袭',
    desc: '舍身猛攻（Reckless Attack）：伤害+25%、专长与战技触发率+15%，自身受伤害+15%',
  },
  2: {
    id: 2,
    name: '非致命压制',
    short: '压制',
    desc: '钝击活捉（Subdual）：气力（士气）削减+45%、附带惑控侵蚀，敌方气力归零触发【士气崩溃】无伤生擒',
  },
  3: {
    id: 3,
    name: '全神防御',
    short: '防御',
    desc: '固守架势（Total Defense）：受伤害-30%、护甲减伤翻倍，每回合恢复6%气力与5%基础防御',
  },
};

/** 12 个通用战斗关键词名称表（EX_TALENT:802..813） */
const COMBAT_KEYWORD_NAMES = Object.freeze({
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

function name_of(cid) {
  return era.get(`callname:${cid}:-1`) ?? `角色#${cid}`;
}

/**
 * 获取角色当前战斗架势配置
 * @param {number} cid
 */
function get_tactical_stance(cid) {
  const code = era.get(`cflag:${cid}:9325`) || 0;
  return STANCE_CONFIG[code] || STANCE_CONFIG[0];
}

/**
 * 循环切换角色的战斗架势（0 -> 1 -> 2 -> 3 -> 0）
 * @param {number} cid
 * @returns {object} 切换后的架势配置
 */
function cycle_tactical_stance(cid) {
  const cur = era.get(`cflag:${cid}:9325`) || 0;
  const next = (cur + 1) % 4;
  era.set(`cflag:${cid}:9325`, next);
  return STANCE_CONFIG[next];
}

/**
 * 生成可视化进度条 `[████████░░░░] 12450/18000 (69%)`
 * @param {number} cur
 * @param {number} max
 * @param {number} [width=12]
 * @returns {string}
 */
function format_bar(cur, max, width = 12) {
  const safe_max = Math.max(1, max || 1);
  const clamped = Math.max(0, Math.min(cur || 0, safe_max));
  const ratio = clamped / safe_max;
  const filled = Math.round(ratio * width);
  const empty = Math.max(0, width - filled);
  const pct = Math.round((clamped * 100) / safe_max);
  return `[${'█'.repeat(filled)}${'░'.repeat(empty)}] ${cur}/${safe_max} (${pct}%)`;
}

/**
 * 解码并格式化角色当前佩戴的【主手武器 / 护甲 / 戒指】摘要
 * @param {number} cid
 * @returns {string}
 */
function format_equip_line(cid) {
  const w_code = era.get(`cflag:${cid}:550`) || 0;
  let weapon_str = '徒手（长剑）';
  if (w_code > 0) {
    const dec = decode_equip_no(w_code);
    const prefix = EQUIP_PREFIX_NAMES[dec.前缀] ?? '';
    const wname = EQUIP_WEAPON_NAMES[dec.识别号] ?? '剑';
    const plus = dec.强度 > 0 ? `+${dec.强度}` : '';
    weapon_str = `${prefix}${wname}${plus}`;
  }

  const a_code = era.get(`cflag:${cid}:553`) || 0;
  let armor_str = '无甲';
  if (a_code > 0) {
    const dec = decode_equip_no(a_code);
    const prefix = EQUIP_PREFIX_NAMES[dec.前缀] ?? '';
    const aname = EQUIP_ARMOR_NAMES[dec.识别号] ?? '布衣';
    const plus = dec.强度 > 0 ? `+${dec.强度}` : '';
    armor_str = `${prefix}${aname}${plus}`;
  }

  const rings = [];
  for (const slot of [551, 552]) {
    const r_code = era.get(`cflag:${cid}:${slot}`) || 0;
    if (r_code > 0) {
      const rec = { 存储编号: r_code };
      if (equip_database(rec) && rec.识别号 > 0) {
        const rname = EQUIP_RING_NAMES[rec.识别号] ?? `戒指#${rec.识别号}`;
        rings.push(`${rname}${rec.强度 > 0 ? `+${rec.强度}` : ''}`);
      }
    }
  }
  const ring_str = rings.length > 0 ? rings.join(' / ') : '无戒指';
  return `武器：${weapon_str} | 护甲：${armor_str} | 戒指：${ring_str}`;
}

/**
 * 提取角色的战斗状态标签（专长被动 + 迷宫状态位 CFLAG:503 + 破甲/虚弱减值 + 士气崩溃状态）
 * @param {number} cid
 * @returns {string}
 */
function format_status_tags(cid, force_ally = null) {
  const tags = [];
  for (let tid = 802; tid <= 813; tid += 1) {
    if ((era.get(`ex_talent:${cid}:${tid}`) || 0) > 0) {
      tags.push(COMBAT_KEYWORD_NAMES[tid]);
    }
  }
  if ((era.get(`talent:${cid}:252`) || 0) === 1) tags.push('警觉先攻');
  if ((era.get(`talent:${cid}:243`) || 0) === 1) tags.push('偷袭');
  if ((era.get(`talent:${cid}:251`) || 0) === 1) tags.push('反射闪避');
  if ((era.get(`talent:${cid}:249`) || 0) === 1) tags.push('重甲防御');
  if ((era.get(`talent:${cid}:240`) || 0) === 1) tags.push('战技大师');
  if ((era.get(`talent:${cid}:241`) || 0) === 1) tags.push('奥术回能');
  if ((era.get(`talent:${cid}:242`) || 0) === 1) tags.push('神术医疗');
  if ((era.get(`talent:${cid}:250`) || 0) === 1) tags.push('防护结界');
  if (
    (era.get(`talent:${cid}:314`) || 0) === 2 &&
    (era.get('flag:12') || 0) >= 14 &&
    (era.get('flag:12') || 0) <= 16
  ) {
    tags.push('满月狂化（攻防×1.5）');
  }

  const bit503 = era.get(`cflag:${cid}:503`) || 0;
  if (bit503 & 1) tags.push('魅惑发情');
  if (bit503 & 2) tags.push('迷情药效');
  if (bit503 & 4) tags.push('狂暴');
  if (bit503 & 8) tags.push('防护灵光');
  if (bit503 & 16) tags.push('中毒');
  if (bit503 & 128) tags.push('隐形');
  if (bit503 & 256) tags.push('英雄气概');

  const def_debuff = era.get(`cflag:${cid}:680`) || 0;
  if (def_debuff > 0) tags.push(`护甲减值-${def_debuff}%`);
  const atk_debuff = era.get(`cflag:${cid}:681`) || 0;
  if (atk_debuff > 0) tags.push(`攻击减值-${atk_debuff}%`);

  if ((era.get(`cflag:${cid}:9326`) || 0) > 0) {
    tags.push('★士气崩溃(Morale Break)');
  }

  // 我方参战人员额外展示调教战力共鸣、后方伴侣光环（莉莉护符/菲娅祈愿）与双戒共鸣标签
  const is_ally = force_ally !== null ? Boolean(force_ally) : (era.get(`cflag:${cid}:1`) || 0) !== 2;
  if (is_ally) {
    try {
      const {
        get_combat_resonance_breakdown,
        get_ring_and_armor_mitigation_breakdown,
      } = require('#/chara/combat-aura-summary');
      const { get_homefront_wife_boons } = require('#/chara/chara-category');
      if (cid > 0) {
        const res = get_combat_resonance_breakdown(cid);
        if (res.active) {
          tags.push(`调教共鸣+${res.dmg_pct}%伤/-${res.dr_pct}%免`);
        }
      }
      const boons = get_homefront_wife_boons();
      if (boons.dmg_pct_bonus > 0) tags.push(`玛奥便当+${boons.dmg_pct_bonus}%伤`);
      if (boons.dr_pct_bonus > 0) tags.push(`莉莉护符-${boons.dr_pct_bonus}%伤`);
      if (boons.init_bonus > 0) tags.push(`菲娅祈愿+${boons.init_bonus}先攻`);
      const mit = get_ring_and_armor_mitigation_breakdown(cid);
      if (mit.ring_resonance) {
        tags.push(
          mit.ring_resonance.kind === 'control'
            ? '双戒惑控+25%士气伤'
            : '双戒同频+10%伤',
        );
      }
    } catch (_) {
      log_caught_error('dungeon/battle-hud:format_status_tags', _);
    }
  }

  if ((era.get('cflag:0:9424') || 0) > 0) {
    tags.push(
      !is_ally
        ? '弱点被破(-15%伤)'
        : '弱点识破(+15%伤)',
    );
  }
  return tags.length > 0 ? `[${tags.join('][')}]` : '[正常]';
}

/**
 * 渲染单名角色的战斗数据卡
 */
function render_fighter_card(cid, opts = {}) {
  const lv = era.get(`cflag:${cid}:9`) || 1;
  const hp = chara(cid).dungeon.体力;
  const max_hp = era.get(`maxbase:${cid}:0`) || Math.max(1, hp);
  const en = chara(cid).dungeon.气力;
  const max_en = era.get(`maxbase:${cid}:1`) || Math.max(1, en);
  const atk = chara(cid).dungeon.攻击力;
  const base_atk = era.get(`cflag:${cid}:13`) || atk;
  const def = chara(cid).dungeon.防御力;
  const base_def = era.get(`cflag:${cid}:14`) || def;
  const ammo = era.get(`cflag:${cid}:571`) || 0;
  const stance = get_tactical_stance(cid);

  const prefix = opts.side_label ? `【${opts.side_label}】` : '';
  const stance_str =
    opts.show_stance !== false ? `  ◆架势：[${stance.name}]` : '';
  era.print(`${prefix}${name_of(cid)} (LV.${lv})${stance_str}`);
  era.print(`  HP   ${format_bar(hp, max_hp)}`);
  era.print(`  气力 ${format_bar(en, max_en)}`);

  let atk_disp = `${atk}`;
  if (base_atk > 0 && atk !== base_atk) {
    atk_disp += `(基础${base_atk})`;
  }
  let def_disp = `${def}`;
  if (base_def > 0 && def !== base_def) {
    def_disp += `(基础${base_def})`;
  }
  const troop_str =
    opts.extra_troop !== undefined ? ` | 军团战力：${opts.extra_troop}` : '';
  era.print(
    `  攻击${atk} 防御${def}  [当前攻击：${atk_disp} / 当前防御：${def_disp} | 弹药：${ammo}${troop_str}]`,
  );
  era.print(`  ${format_equip_line(cid)}`);
  era.print(`  状态 ${format_status_tags(cid, opts.is_ally !== undefined ? opts.is_ally : null)}`);

  if (Array.isArray(opts.mates)) {
    for (const m of opts.mates) {
      if (m > 0) {
        const m_hp = chara(m).dungeon.体力;
        const m_max_hp = era.get(`maxbase:${m}:0`) || 1;
        const m_en = chara(m).dungeon.气力;
        const m_max_en = era.get(`maxbase:${m}:1`) || 1;
        const m_atk = chara(m).dungeon.攻击力;
        const m_def = chara(m).dungeon.防御力;
        era.print(
          `  └ 随行同伴：${name_of(m)} (LV.${era.get(`cflag:${m}:9`) || 1}) HP:${m_hp}/${m_max_hp} 气力：${m_en}/${m_max_en} 攻${m_atk}/防${m_def}`,
        );
      }
    }
  }
}

/**
 * 渲染一对一 / 迎击小队遭遇战 HUD
 */
async function render_duel_hud(left_cid, right_cid, opts = {}) {
  if (is_hud_suppressed()) return;
  const title = opts.title || '遭遇战';
  const turn_str =
    opts.turn !== undefined
      ? ` / 第 ${opts.turn}${opts.max_turn ? ` / ${opts.max_turn}` : ''} 轮`
      : '';
  era.drawLine();
  era.print(`◆ ${title}${turn_str} ◆`);
  if (opts.team_banner) {
    era.print(`  ${opts.team_banner}`);
  }
  render_fighter_card(left_cid, {
    side_label: opts.left_label || '己方出战',
    show_stance: true,
    extra_troop: opts.extra_troop,
    is_ally: opts.left_is_ally !== undefined ? opts.left_is_ally : true,
  });
  if (opts.show_monster_support) {
    render_monster_columns_compact('  └ 随行护卫魔物');
  }
  era.print('  ---------------- VS ----------------');
  render_fighter_card(right_cid, {
    side_label: opts.right_label || '敌方迎战',
    show_stance: false,
    mates: opts.right_mates,
    is_ally: opts.right_is_ally !== undefined ? opts.right_is_ally : false,
  });
  era.drawLine();
  try {
    const leftStance = get_tactical_stance(left_cid);
    emit_battle_hud_ui(left_cid, right_cid, {
      ...opts,
      teamBanner: opts.team_banner || '',
      left_stance: leftStance ? leftStance.name : '',
      left_tags: format_status_tags(left_cid, opts.left_is_ally !== undefined ? opts.left_is_ally : true)
        .split(' ')
        .filter(Boolean),
      right_tags: format_status_tags(right_cid, opts.right_is_ally !== undefined ? opts.right_is_ally : false)
        .split(' ')
        .filter(Boolean),
    });
  } catch (err) {
    log_caught_error('dungeon/battle-hud:emit_battle_hud_ui', err);
  }
  if (opts.wait === true) {
    await era.waitAnyKey();
  }
}

/** 记录本场团战各列魔物开战时的初始数量与首领初始防御，用于绘制魔物兵力/耐久血条 */
const initial_col_counts = [1, 1, 1];
const initial_boss_def = [1, 1, 1];

/**
 * 紧凑渲染迷宫三列驻防魔物状态（带兵力/耐久比）
 */
function render_monster_columns_compact(prefix = '  [驻防魔物]') {
  const cols = [];
  for (let b = 0; b < 300; b += 100) {
    const col_idx = b / 100;
    const id = e_get(b);
    const lv = e_get(b + 1);
    const atk = e_get(b + 2);
    const def = e_get(b + 3);
    const num = e_get(b + 99);
    const boss = e_get(b + 8);
    if (id <= 0) continue;
    const init_n = Math.max(num, initial_col_counts[col_idx] || 1);
    if (num <= 0) {
      cols.push(`${era.get(`itemname:${id}`) ?? '魔物'}(HP:0/${Math.max(1, def) * init_n} 全灭)`);
    } else if (boss === 1) {
      const init_d = Math.max(def, initial_boss_def[col_idx] || def || 1);
      cols.push(
        `★『${era.get(`itemname:${id}`) ?? ''}首领』LV${lv} HP:${def * 15}/${init_d * 15}(攻${atk}/防${def})`,
      );
    } else {
      const cur_hp = Math.max(1, def) * num;
      const max_hp = Math.max(1, def) * init_n;
      cols.push(`${monstername(id)}×${num}/${init_n} LV${lv} HP:${cur_hp}/${max_hp}(攻${atk}/防${def})`);
    }
  }
  if (cols.length > 0) {
    era.print(`${prefix}: ${cols.join(' | ')}`);
  }
}

/**
 * 渲染迷宫冒险者小队 vs 驻防魔物团战 HUD（含魔物阵列可视化兵力/总耐久血条）
 */
async function render_party_vs_monster_hud(leader_cid, opts = {}) {
  if (is_hud_suppressed()) return;
  const sidea = era.get(`cflag:${leader_cid}:531`) || 0;
  const sideb = era.get(`cflag:${leader_cid}:532`) || 0;
  const floor = chara(leader_cid).dungeon.侵攻阶层 || 1;
  const turn_str =
    opts.turn !== undefined
      ? ` / 第 ${opts.turn}${opts.max_turn ? ` / ${opts.max_turn}` : ''} 轮`
      : '';
  for (let b = 0; b < 300; b += 100) {
    const col_idx = b / 100;
    const num = e_get(b + 99);
    const def = e_get(b + 3);
    if (opts.turn === 1 || num > (initial_col_counts[col_idx] || 0)) {
      initial_col_counts[col_idx] = Math.max(1, num);
    }
    if (opts.turn === 1 || def > (initial_boss_def[col_idx] || 0)) {
      initial_boss_def[col_idx] = Math.max(1, def);
    }
  }
  era.drawLine();
  era.print(`◆ 【地下城第 ${floor} 层遭遇战${turn_str}】 ◆`);
  render_fighter_card(leader_cid, {
    side_label: opts.is_expedition ? '我方远征先锋' : '入侵冒险者小队',
    show_stance: false,
    mates: [sidea, sideb].filter((x) => x > 0),
    is_ally: Boolean(opts.is_expedition),
  });
  era.print('  ---------------- VS ----------------');
  era.print('【地下城驻防魔物阵列（兵力耐久血条）】');
  for (let b = 0; b < 300; b += 100) {
    const col_idx = b / 100;
    const id = e_get(b);
    const lv = e_get(b + 1);
    const atk = e_get(b + 2);
    const def = e_get(b + 3);
    const num = e_get(b + 99);
    const boss = e_get(b + 8);
    const col_no = col_idx + 1;
    const init_n = Math.max(num, initial_col_counts[col_idx] || 1);
    if (boss === 1 && num > 0) {
      const init_d = Math.max(def, initial_boss_def[col_idx] || def || 1);
      const cur_hp = Math.max(1, def) * 15;
      const max_hp = Math.max(1, init_d) * 15;
      era.print(
        `  第${col_no}列： ★『${era.get(`itemname:${id}`) ?? ''}的boss』 LV.${lv} | 首领HP ${format_bar(cur_hp, max_hp, 10)} | 攻：${atk} 防：${def}`,
      );
    } else if (num <= 0) {
      const max_hp = Math.max(1, def) * init_n;
      era.print(
        `  第${col_no}列： [已击溃] ${era.get(`itemname:${id}`) ?? ''}的尸体 | 兵力HP ${format_bar(0, max_hp, 10)}`,
      );
    } else {
      const cur_hp = Math.max(1, def) * num;
      const max_hp = Math.max(1, def) * init_n;
      era.print(
        `  第${col_no}列： ${monstername(id)} ×${num}/${init_n}只 LV.${lv} | 兵力HP ${format_bar(cur_hp, max_hp, 10)} | 单体攻：${atk}/防：${def}`,
      );
    }
  }
  era.drawLine();
  try {
    const monsters = [];
    for (let b = 0; b < 300; b += 100) {
      const col_idx = b / 100;
      const id = e_get(b);
      if (id <= 0) continue;
      const def = e_get(b + 3);
      const num = e_get(b + 99);
      const boss = e_get(b + 8);
      const special = e_get(b + 5);
      const race = e_get(b + 7);
      const resist = e_get(b + 10);
      const race_tag = id > 0 ? resolve_race_tag(race) : '';
      const init_n = Math.max(num, initial_col_counts[col_idx] || 1);
      if (boss === 1 && num > 0) {
        const init_d = Math.max(def, initial_boss_def[col_idx] || def || 1);
        monsters.push({
          col: col_idx + 1,
          label: `第${col_idx + 1}列 ★${era.get(`itemname:${id}`) ?? '首领'}`,
          curHp: Math.max(1, def) * 15,
          maxHp: Math.max(1, init_d) * 15,
          suffix: 'BOSS',
        });
      } else {
        monsters.push({
          col: col_idx + 1,
          label: `第${col_idx + 1}列 ${monstername(id)}×${Math.max(0, num)}`,
          curHp: num > 0 ? Math.max(1, def) * num : 0,
          maxHp: Math.max(1, def) * init_n,
          suffix: num <= 0 ? '击溃' : '',
        });
      }
    }
    emit_party_battle_hud_ui(leader_cid, {
      ...opts,
      monsters,
      left_tags: format_status_tags(leader_cid, Boolean(opts.is_expedition))
        .split(' ')
        .filter(Boolean),
    });
  } catch (err) {
    log_caught_error('dungeon/battle-hud:emit_party_battle_hud_ui', err);
  }
  if (opts.wait === true) {
    await era.waitAnyKey();
  }
}

/**
 * 第 2 回合起紧凑打印单行回合战况头（含勇者与魔物三列实时耐久），避免每回合刷屏 14 行并消除了逐回合按键等待。
 */
function render_compact_round_header(leader_cid, turn) {
  if (is_hud_suppressed()) return;
  const hp = chara(leader_cid).dungeon.体力;
  const max_hp = era.get(`maxbase:${leader_cid}:0`) || Math.max(1, hp);
  const en = chara(leader_cid).dungeon.气力;
  const max_en = era.get(`maxbase:${leader_cid}:1`) || Math.max(1, en);
  const atk = chara(leader_cid).dungeon.攻击力;
  const def = chara(leader_cid).dungeon.防御力;
  era.print(
    `── 第 ${turn} 轮交锋|${name_of(leader_cid)} HP:${hp}/${max_hp} 气力：${en}/${max_en} (攻：${atk}/防：${def}) ──`,
  );
  render_monster_columns_compact('  [魔物阵列]');
}

/**
 * 将 era.print 传入的文本或 span 数组提取为单行纯文本，供魔塔战报流使用。
 */
function extract_plain_log(content) {
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item.content === 'string') return item.content;
        return '';
      })
      .join('')
      .trim();
  }
  return String(content ?? '').trim();
}

/**
 * 方案 A-Plus（0.8.5）：顶栏锁定不闪屏 + 战报增量追加 + 底部 `<el-progress>` 进度条局部擦除重绘控制器。
 *
 * @param {object} opts
 * @param {'party_vs_monster'|'duel'} opts.mode 战斗模式
 * @param {number} [opts.leader_cid] 主角/队长 ID（兼容 atker_cid）
 * @param {number} [opts.enemy_cid] 敌方队长 ID（兼容 defer_cid）
 * @param {number} [opts.atker_cid] 兼容别名：攻击方/己方 ID
 * @param {number} [opts.defer_cid] 兼容别名：防守方/敌方 ID
 * @param {string} [opts.title] 自定义标题
 * @param {string} [opts.left_label] duel 左方称谓
 * @param {string} [opts.right_label] duel 右方称谓
 * @param {number} [opts.delay_ms=800] 每帧轮播间隔（默认 800ms = 0.8s）
 * @param {number} [opts.max_logs=6] 兼容参数
 * @param {boolean} [opts.force_gui=false] 测试强制启用标识
 */
function create_tower_battle_session(opts = {}) {
  if (is_hud_suppressed()) {
    return {
      is_live_gui: false,
      start() {},
      set_enemy() {},
      set_team_banner() {},
      push_log() {},
      async tick() {},
      async finish() {},
      restore() {},
    };
  }
  const mode = opts.mode || 'party_vs_monster';
  const leader_cid = opts.leader_cid || opts.atker_cid || 0;
  let enemy_cid = opts.enemy_cid || opts.defer_cid || 0;
  const enemy_leader_cid = enemy_cid;
  const custom_title = opts.title || '';
  let team_banner = opts.team_banner || '';
  const left_label = opts.left_label || '魔王军迎击使';
  const right_label = opts.right_label || '侵攻勇者队';
  const delay_ms = opts.delay_ms !== undefined ? opts.delay_ms : 800;
  const is_live_gui = Boolean(
    opts.force_gui ||
      (era.version &&
        era.version.engine !== undefined &&
        typeof era.getLineCount === 'function' &&
        typeof era.clear === 'function'),
  );

  // 记录本场初始魔物兵力与首领防御（用于计算百分比耐久条）
  for (let b = 0; b < 300; b += 100) {
    const col_idx = b / 100;
    const num = e_get(b + 99);
    const def = e_get(b + 3);
    initial_col_counts[col_idx] = Math.max(1, num);
    initial_boss_def[col_idx] = Math.max(1, def);
  }

  const logs = [];
  const snapshots = [];
  let anchor_line = 0;
  let capturing = false;
  let finished = false;
  let cur_turn = 1;
  // 已经「播到」第几条日志
  let revealed = 0;
  // 方案 A-Plus 状态记账：
  //   header_printed: 顶部静态信息栏是否已打印（整场战斗只打印 1 次，永不擦除）
  //   printed_log_count: 已经永久追加上屏的战报行数（已上屏战报永不擦除）
  //   status_bar_lines: 上一帧底部实时血条状态栏所占 DOM 行数（下一帧仅 era.clear 这几行）
  let header_printed = false;
  let printed_log_count = 0;
  let status_bar_lines = 0;
  let hud_scope_active = false;
  const initial_leader_state = era.get(`cflag:${leader_cid}:1`) || 0;
  const is_expedition_party = mode !== 'duel' && initial_leader_state === 12;

  let raw_print = era.print;
  let raw_paw = era.printAndWait;
  let raw_wait = era.waitAnyKey;
  let raw_drawLine = era.drawLine;
  let raw_println = era.println;
  let raw_printMultiColumns = era.printMultiColumns;

  function capture_snapshot() {
    for (let b = 0; b < 300; b += 100) {
      const col_idx = b / 100;
      const num = e_get(b + 99);
      const def = e_get(b + 3);
      if (num > (initial_col_counts[col_idx] || 0)) {
        initial_col_counts[col_idx] = Math.max(1, num);
      }
      if (def > (initial_boss_def[col_idx] || 0)) {
        initial_boss_def[col_idx] = Math.max(1, def);
      }
    }
    const floor = chara(leader_cid).dungeon.侵攻阶层 || 1;
    const lv = era.get(`cflag:${leader_cid}:9`) || 1;
    const hp = chara(leader_cid).dungeon.体力;
    const max_hp = era.get(`maxbase:${leader_cid}:0`) || Math.max(1, hp);
    const en = chara(leader_cid).dungeon.气力;
    const max_en = era.get(`maxbase:${leader_cid}:1`) || Math.max(1, en);
    const atk = chara(leader_cid).dungeon.攻击力;
    const def = chara(leader_cid).dungeon.防御力;
    const ammo = era.get(`cflag:${leader_cid}:571`) || 0;
    const sidea = era.get(`cflag:${leader_cid}:531`) || 0;
    const sideb = era.get(`cflag:${leader_cid}:532`) || 0;
    const mates = [sidea, sideb]
      .filter((x) => x > 0)
      .map((m) => ({
        cid: m,
        name: name_of(m),
        hp: chara(m).dungeon.体力,
        max_hp: era.get(`maxbase:${m}:0`) || 1,
        en: chara(m).dungeon.气力,
        max_en: era.get(`maxbase:${m}:1`) || 1,
      }));

    const cols = [];
    for (let b = 0; b < 300; b += 100) {
      const col_idx = b / 100;
      const id = e_get(b);
      const m_lv = e_get(b + 1);
      const m_atk = e_get(b + 2);
      const m_def = e_get(b + 3);
      const num = e_get(b + 99);
      const boss = e_get(b + 8);
      const special = e_get(b + 5);
      const race = e_get(b + 7);
      const resist = e_get(b + 10);
      const race_tag = id > 0 ? resolve_race_tag(race) : '';
      const init_n = Math.max(num, initial_col_counts[col_idx] || 1);
      const init_d = Math.max(m_def, initial_boss_def[col_idx] || m_def || 1);
      const cur_mhp =
        id <= 0 || num <= 0
          ? 0
          : boss === 1
            ? Math.max(1, m_def) * 15
            : Math.max(1, m_def) * num;
      const max_mhp =
        id <= 0
          ? 1
          : boss === 1
            ? Math.max(1, init_d) * 15
            : Math.max(1, m_def) * init_n;
      cols.push({
        col_no: col_idx + 1,
        id,
        name:
          id > 0
            ? boss === 1
              ? `${era.get(`itemname:${id}`) ?? ''}首领`
              : monstername(id)
            : '',
        raw_name: id > 0 ? (era.get(`itemname:${id}`) ?? '魔物') : '',
        m_lv,
        m_atk,
        m_def,
        num,
        boss,
        special,
        race,
        resist,
        race_tag,
        init_n,
        init_d,
        cur_mhp,
        max_mhp,
      });
    }

    let enemy = null;
    if (mode === 'duel' && enemy_cid > 0) {
      const e_lv = era.get(`cflag:${enemy_cid}:9`) || 1;
      const e_hp = chara(enemy_cid).dungeon.体力;
      const e_max_hp = era.get(`maxbase:${enemy_cid}:0`) || Math.max(1, e_hp);
      const e_en = chara(enemy_cid).dungeon.气力;
      const e_max_en = era.get(`maxbase:${enemy_cid}:1`) || Math.max(1, e_en);
      const e_atk = chara(enemy_cid).dungeon.攻击力;
      const e_def = chara(enemy_cid).dungeon.防御力;
      const side_label =
        enemy_leader_cid > 0 && enemy_cid !== enemy_leader_cid
          ? `侵攻小队同伴(${name_of(enemy_leader_cid)}队)`
          : right_label;
      enemy = {
        cid: enemy_cid,
        name: name_of(enemy_cid),
        side_label,
        lv: e_lv,
        hp: e_hp,
        max_hp: e_max_hp,
        en: e_en,
        max_en: e_max_en,
        atk: e_atk,
        def: e_def,
        class_tag: resolve_class_tag(enemy_cid),
        status_tags: format_status_tags(enemy_cid, false),
        equip_line: format_equip_line(enemy_cid),
      };
    }

    return {
      turn: cur_turn,
      floor,
      is_expedition: is_expedition_party,
      leader: {
        cid: leader_cid,
        name: name_of(leader_cid),
        lv,
        hp,
        max_hp,
        en,
        max_en,
        atk,
        def,
        ammo,
        status_tags: format_status_tags(leader_cid, mode === 'duel' ? true : is_expedition_party),
        equip_line: format_equip_line(leader_cid),
        stance_id: get_tactical_stance(leader_cid).id,
        stance_name: get_tactical_stance(leader_cid).name,
        mates,
      },
      cols,
      enemy,
    };
  }

  let initial_snapshot = capture_snapshot();
  const leader_class_tag = resolve_class_tag(leader_cid);
  const enemy_class_tag = mode === 'duel' ? resolve_class_tag(enemy_cid) : 'generic';
  const flavor_director = create_flavor_director({
    mode,
    is_expedition: is_expedition_party,
    leader_cid,
    enemy_cid,
    leader_class: leader_class_tag,
    enemy_class: enemy_class_tag,
  });
  const log_meta = [];
  let active_highlight_event = null;

  // 若某条日志紧接下一行同步扣血/扣兵力（尚未进入下一条 print），在微任务尾刷新该帧快照
  function schedule_snapshot_refresh(idx) {
    Promise.resolve().then(() => {
      if (idx >= 0 && idx === logs.length - 1 && !finished) {
        snapshots[idx] = capture_snapshot();
      }
    });
  }

  function push_log(line) {
    const text = extract_plain_log(line);
    if (!text) return;
    if (logs.length > revealed) {
      const prev = logs[logs.length - 1];
      if (
        prev.endsWith('勇者的攻击令') ||
        (prev.includes('勇者的攻击将') &&
          /^的\d+只(?:破坏掉了|感到十分满足)/.test(text))
      ) {
        const merged_idx = logs.length - 1;
        logs[merged_idx] = `${prev}${text}`;
        snapshots[merged_idx] = capture_snapshot();
        schedule_snapshot_refresh(merged_idx);
        return;
      }
    }
    const idx = logs.length;
    logs.push(text);
    log_meta.push(null);
    snapshots.push(capture_snapshot());
    schedule_snapshot_refresh(idx);
  }

  function compute_frame_delta(prev_snap, curr_snap, log_line = '', is_final = false) {
    const empty = {
      leader_hp: 0,
      leader_en: 0,
      leader_acting: false,
      leader_hit: false,
      enemy_hp: 0,
      enemy_en: 0,
      enemy_acting: false,
      enemy_hit: false,
      cols: [
        { num_delta: 0, hp_delta: 0, acting: false, hit: false },
        { num_delta: 0, hp_delta: 0, acting: false, hit: false },
        { num_delta: 0, hp_delta: 0, acting: false, hit: false },
      ],
    };
    if (is_final || !prev_snap || !curr_snap) return empty;
    const l_hp = curr_snap.leader.hp - prev_snap.leader.hp;
    const l_en = curr_snap.leader.en - prev_snap.leader.en;
    const same_enemy =
      curr_snap.enemy &&
      prev_snap.enemy &&
      curr_snap.enemy.cid === prev_snap.enemy.cid;
    const e_hp = same_enemy
      ? curr_snap.enemy.hp - prev_snap.enemy.hp
      : 0;
    const e_en = same_enemy
      ? curr_snap.enemy.en - prev_snap.enemy.en
      : 0;
    const l_name = curr_snap.leader.name;
    const e_name = curr_snap.enemy ? curr_snap.enemy.name : '';

    const leader_hit = l_hp < 0 || l_en < 0;
    const enemy_hit = e_hp < 0 || e_en < 0;
    const leader_acting =
      !leader_hit &&
      Boolean(
        (l_name && log_line.includes(l_name) && /使用.*攻击|发动了|2连击|必杀/.test(log_line)) ||
          enemy_hit,
      );
    const enemy_acting =
      !enemy_hit &&
      Boolean(
        (e_name && log_line.includes(e_name) && /使用.*攻击|发动了|2连击|必杀/.test(log_line)) ||
          leader_hit,
      );

    const cols = curr_snap.cols.map((c, idx) => {
      const p = prev_snap.cols[idx] || c;
      const num_delta = c.num - p.num;
      const hp_delta = c.cur_mhp - p.cur_mhp;
      const hit = num_delta < 0 || hp_delta < 0;
      const acting =
        !hit &&
        c.id > 0 &&
        c.num > 0 &&
        Boolean(
          (c.raw_name && log_line.includes(c.raw_name) && log_line.includes('发动了攻击')) ||
            (leader_hit && idx === 0),
        );
      return { num_delta, hp_delta, acting, hit };
    });

    return {
      leader_hp: l_hp,
      leader_en: l_en,
      leader_acting,
      leader_hit,
      enemy_hp: e_hp,
      enemy_en: e_en,
      enemy_acting,
      enemy_hit,
      cols,
    };
  }

  function format_delta_badge(hp_d, en_d) {
    const parts = [];
    if (hp_d < 0) parts.push(`HP${hp_d}`);
    else if (hp_d > 0) parts.push(`HP+${hp_d}`);
    if (en_d < 0) parts.push(`气${en_d}`);
    else if (en_d > 0) parts.push(`气+${en_d}`);
    if (parts.length === 0) return '';
    const is_dmg = hp_d < 0 || en_d < 0;
    return ` ${is_dmg ? '!' : '✦'}[${parts.join(' ')}]`;
  }

  function resolve_delay(ms) {
    if (typeof era.delay === 'function') {
      return era.delay(ms);
    }
    return new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
  }

  function print_frame_line(text, config = {}, is_last_line = false) {
    return raw_print.call(era, text, {
      ...config,
      flush: Boolean(is_last_line),
    });
  }

  /**
   * 渲染一行双列或单列原生 `<el-progress>` 动态过渡血条（CSS `duration: 0.25, easing: 'ease-out'`），
   * 让玩家在底部状态栏直观看到血条平滑下降动画（不再重复打印文字版进度条）。
   */
  function print_frame_progress_row(columns) {
    if (typeof raw_printMultiColumns !== 'function') return 0;
    raw_printMultiColumns.call(era, columns, {
      flush: false,
      __legacyBattleHud: true,
    });
    return 1;
  }

  function install_hook() {
    if (!is_live_gui || capturing) return;
    if (!hud_scope_active) {
      enter_battle_hud_scope();
      hud_scope_active = true;
    }
    raw_print = era.print;
    raw_paw = era.printAndWait;
    raw_wait = era.waitAnyKey;
    raw_drawLine = era.drawLine;
    raw_println = era.println;
    raw_printMultiColumns = era.printMultiColumns;
    initial_snapshot = capture_snapshot();
    anchor_line = typeof era.getLineCount === 'function' ? era.getLineCount() : 0;
    header_printed = false;
    printed_log_count = 0;
    status_bar_lines = 0;
    const hooked_print = function (content, config) {
      if (!capturing) {
        return raw_print.call(era, content, config);
      }
      push_log(content);
      return anchor_line;
    };
    if (raw_print && raw_print._s) hooked_print._s = true;
    era.print = hooked_print;
    const hooked_paw = async function (content, config) {
      if (!capturing) {
        return raw_paw.call(era, content, config);
      }
      push_log(content);
      return anchor_line;
    };
    if (raw_paw && raw_paw._s) hooked_paw._s = true;
    era.printAndWait = hooked_paw;
    const hooked_wait = async function (force) {
      if (!capturing) {
        return raw_wait.call(era, force);
      }
      const idx_at_wait = logs.length - 1;
      await Promise.resolve();
      schedule_snapshot_refresh(idx_at_wait);
      return undefined;
    };
    if (raw_wait && raw_wait._s) hooked_wait._s = true;
    era.waitAnyKey = hooked_wait;
    const hooked_drawLine = function (config) {
      if (!capturing) return raw_drawLine.call(era, config);
      return anchor_line;
    };
    if (raw_drawLine && raw_drawLine._s) hooked_drawLine._s = true;
    era.drawLine = hooked_drawLine;
    const hooked_println = function () {
      if (!capturing) return raw_println.call(era);
      return anchor_line;
    };
    if (raw_println && raw_println._s) hooked_println._s = true;
    era.println = hooked_println;
    capturing = true;
  }

  function restore_hook() {
    if (hud_scope_active) {
      exit_battle_hud_scope();
      hud_scope_active = false;
    }
    if (!is_live_gui) return;
    capturing = false;
    era.print = raw_print;
    era.printAndWait = raw_paw;
    era.waitAnyKey = raw_wait;
    era.drawLine = raw_drawLine;
    era.println = raw_println;
  }

  /**
   * 方案 A-Plus 第一部分：仅在首帧打印一次的顶部静态对阵信息头（战斗全程不擦除、不闪烁）。
   */
  function draw_static_header(snap) {
    const s = snap || capture_snapshot();
    const L = s.leader;
    const hdr_line = (text, cfg = {}) =>
      print_frame_line(text, { ...cfg, __legacyBattleHud: true }, false);
    hdr_line(
      '╔══════════════════════════════════════════════════════════════════════╗',
      { color: '#88ddff' },
    );
    if (mode === 'duel') {
      const E = s.enemy || {
        name: name_of(enemy_cid),
        side_label: right_label,
        lv: era.get(`cflag:${enemy_cid}:9`) || 1,
        atk: chara(enemy_cid).dungeon.攻击力,
        def: chara(enemy_cid).dungeon.防御力,
        status_tags: format_status_tags(enemy_cid, false),
      };
      const header_title =
        custom_title || `地下城第 ${s.floor} 层 / 魔塔迎击对决浮窗`;
      hdr_line(`║ 【${header_title}】`, { color: '#ffd787' });
      if (team_banner) {
        hdr_line(`║ ${team_banner}`, { color: '#a8e6cf' });
      }
      hdr_line('╠══════════════════════════════════════════════════════════════════════╣', { color: '#88ddff' });
      hdr_line(`║ 【${left_label}】${L.name} (LV.${L.lv}) ◆架势：[${L.stance_name}] 攻：${L.atk}/防：${L.def} ${L.status_tags}`, {});
      print_frame_line(`║   装备： ${L.equip_line}`, { color: '#b8c4d0' }, false);
      hdr_line(`║ 【${E.side_label || right_label}】${E.name} (LV.${E.lv}) 攻：${E.atk}/防：${E.def} 状态：${E.status_tags}`, {});
    } else {
      const party_hdr_title = s.is_expedition
        ? `异界远征第 ${s.floor} 层 / 位面攻坚战况浮窗`
        : `地下城第 ${s.floor} 层 / 魔塔防卫战况浮窗`;
      const party_role_tag = s.is_expedition ? '远征主将' : '入侵勇者';
      hdr_line(`║ 【${party_hdr_title}】`, { color: '#ffd787' });
      if (team_banner) {
        hdr_line(`║ ${team_banner}`, { color: '#a8e6cf' });
      }
      hdr_line('╠══════════════════════════════════════════════════════════════════════╣', { color: '#88ddff' });
      hdr_line(`║ 【${party_role_tag}】${L.name} (LV.${L.lv}) | 攻：${L.atk} 防：${L.def} 弹药：${L.ammo} | 状态：${L.status_tags}`, {});
      print_frame_line(`║   装备： ${L.equip_line}`, { color: '#b8c4d0' }, false);
      if (L.mates.length > 0) {
        const m_parts = L.mates.map(
          (m) => `${m.name}(HP:${m.hp}/${m.max_hp} 气：${m.en}/${m.max_en})`,
        );
        print_frame_line(`║   └ 随行同伴： ${m_parts.join(' ｜ ')}`, {}, false);
      } else {
        print_frame_line('║   └ 随行同伴： 无（单骑闯关）', {}, false);
      }
    }
    hdr_line('╠══════════════════════════════════════════════════════════════════════╣', { color: '#88ddff' });
    hdr_line('║ 【实时交战战报 Log（顶栏锁定不闪屏 / 逐刀追加播报）】', { color: '#ffd787' });
  }

  /**
   * 方案 A-Plus 第三部分：仅在底部局部擦除并原位重绘的「实时 `<el-progress>` 血条与受击跳字状态栏」。
   * 已移除挑战者/迎击使的重复文字版进度条（`format_bar`），统一由 `<el-progress>` 动态血条承载。
   */
  function draw_live_status_footer(turn, snap, delta, is_final) {
    const s = snap || capture_snapshot();
    const d = delta || compute_frame_delta(null, null, '', true);
    const L = s.leader;
    const bar_anchor =
      typeof era.getLineCount === 'function' ? era.getLineCount() : 0;
    let emitted = 0;

    print_frame_line(
      `╠══════════════════ 实时血条与战况 [第 ${turn} 回合${is_final ? ' · 完结' : ''}] ══════════════════╣`,
      { color: '#88ddff', __legacyBattleHud: true },
      false,
    );
    emitted += 1;

    const l_hp_pct =
      L.max_hp > 0 ? Math.max(0, Math.min(100, (L.hp * 100) / L.max_hp)) : 0;
    const l_en_pct =
      L.max_en > 0 ? Math.max(0, Math.min(100, (L.en * 100) / L.max_en)) : 0;

    if (mode === 'duel') {
      const E = s.enemy || {
        name: name_of(enemy_cid),
        side_label: right_label,
        lv: era.get(`cflag:${enemy_cid}:9`) || 1,
        hp: chara(enemy_cid).dungeon.体力,
        max_hp: era.get(`maxbase:${enemy_cid}:0`) || 1,
        en: chara(enemy_cid).dungeon.气力,
        max_en: era.get(`maxbase:${enemy_cid}:1`) || 1,
        atk: chara(enemy_cid).dungeon.攻击力,
        def: chara(enemy_cid).dungeon.防御力,
        status_tags: format_status_tags(enemy_cid, false),
      };
      const l_action = d.leader_hit
        ? ' [受击]'
        : d.leader_acting
          ? ' [出手▸]'
          : '';
      const e_action = d.enemy_hit
        ? ' [受击]'
        : d.enemy_acting
          ? ' [出手▸]'
          : '';
      const l_delta_str = format_delta_badge(d.leader_hp, d.leader_en);
      const e_delta_str = format_delta_badge(d.enemy_hp, d.enemy_en);
      const e_hp_pct =
        E.max_hp > 0 ? Math.max(0, Math.min(100, (E.hp * 100) / E.max_hp)) : 0;
      const e_en_pct =
        E.max_en > 0 ? Math.max(0, Math.min(100, (E.en * 100) / E.max_en)) : 0;

      emitted += print_frame_progress_row([
        {
          type: 'progress',
          percentage: l_hp_pct,
          inContent: `【${left_label}】${L.name}${l_action} HP`,
          outContent: ` ${L.hp}/${L.max_hp}${l_delta_str}`,
          config: {
            width: 14,
            barWidth: 12,
            color: d.leader_hp < 0 ? '#ff4d4f' : '#f56c6c',
            height: 18,
            duration: 0.25,
            easing: 'ease-out',
          },
        },
        {
          type: 'progress',
          percentage: l_en_pct,
          inContent: '气力',
          outContent: ` ${L.en}/${L.max_en}`,
          config: {
            width: 10,
            barWidth: 12,
            color: '#409eff',
            height: 18,
            duration: 0.25,
            easing: 'ease-out',
          },
        },
      ]);

      emitted += print_frame_progress_row([
        {
          type: 'progress',
          percentage: e_hp_pct,
          inContent: `【${E.side_label || right_label}】${E.name}${e_action} HP`,
          outContent: ` ${E.hp}/${E.max_hp}${e_delta_str}`,
          config: {
            width: 14,
            barWidth: 12,
            color: d.enemy_hp < 0 ? '#ff4d4f' : '#e6a23c',
            height: 18,
            duration: 0.25,
            easing: 'ease-out',
          },
        },
        {
          type: 'progress',
          percentage: e_en_pct,
          inContent: '气力',
          outContent: ` ${E.en}/${E.max_en}`,
          config: {
            width: 10,
            barWidth: 12,
            color: '#9b8aff',
            height: 18,
            duration: 0.25,
            easing: 'ease-out',
          },
        },
      ]);
    } else {
      const action_badge = d.leader_hit
        ? ' [受击]'
        : d.leader_acting
          ? ' [出手▸]'
          : '';
      const l_delta_str = format_delta_badge(d.leader_hp, d.leader_en);

      emitted += print_frame_progress_row([
        {
          type: 'progress',
          percentage: l_hp_pct,
          inContent: `【${s.is_expedition ? '远征主将' : '入侵勇者'}】${L.name}${action_badge} HP`,
          outContent: ` ${L.hp}/${L.max_hp}${l_delta_str}`,
          config: {
            width: 14,
            barWidth: 12,
            color: d.leader_hp < 0 ? '#ff4d4f' : '#f56c6c',
            height: 18,
            duration: 0.25,
            easing: 'ease-out',
          },
        },
        {
          type: 'progress',
          percentage: l_en_pct,
          inContent: '气力',
          outContent: ` ${L.en}/${L.max_en}`,
          config: {
            width: 10,
            barWidth: 12,
            color: '#409eff',
            height: 18,
            duration: 0.25,
            easing: 'ease-out',
          },
        },
      ]);

      for (let col_idx = 0; col_idx < 3; col_idx += 1) {
        const c = s.cols[col_idx];
        const cd = d.cols[col_idx] || {
          num_delta: 0,
          hp_delta: 0,
          acting: false,
          hit: false,
        };
        const col_delta_str =
          cd.num_delta < 0 || cd.hp_delta < 0
            ? ` [${cd.num_delta < 0 ? `${cd.num_delta}只 ` : ''}HP${cd.hp_delta}]`
            : cd.acting
              ? ' [反击▸]'
              : '';
        const row_color = cd.hit
          ? { color: '#ff7b7b' }
          : cd.acting
            ? { color: '#ffd787' }
            : {};
        if (c.id <= 0) {
          print_frame_line(`║   第${c.col_no}列： [空置防线]`, {}, false);
        } else if (c.boss === 1 && c.num > 0) {
          print_frame_line(
            `║   第${c.col_no}列： ★『${c.raw_name}首领』LV.${c.m_lv} HP ${format_bar(c.cur_mhp, c.max_mhp, 10)}${col_delta_str} (攻：${c.m_atk}/防：${c.m_def})`,
            row_color,
            false,
          );
        } else if (c.num <= 0) {
          print_frame_line(
            `║   第${c.col_no}列： [已击溃] ${c.raw_name} HP ${format_bar(0, c.max_mhp, 10)}${col_delta_str} (0/${c.init_n}只)`,
            cd.hit ? { color: '#ff7b7b' } : { color: '#777777' },
            false,
          );
        } else {
          print_frame_line(
            `║   第${c.col_no}列： ${c.name} ×${c.num}/${c.init_n}只 LV.${c.m_lv} HP ${format_bar(c.cur_mhp, c.max_mhp, 10)}${col_delta_str} (攻：${c.m_atk}/防：${c.m_def})`,
            row_color,
            false,
          );
        }
        emitted += 1;
      }
    }

    // Batch A: 同步逐刀实时血条/架势/出手受击跳字到 ModernShell 顶部 BattleHudBanner
    try {
      const liveTitle =
        custom_title ||
        (mode === 'duel' ? '遭遇战对决' : `地下城第 ${s.floor} 层遭遇战`);
      const leftPayload = {
        cid: L.cid,
        name: L.name,
        sideLabel:
          mode === 'duel'
            ? left_label
            : s.is_expedition
              ? '远征主将'
              : '入侵勇者',
        lv: L.lv,
        hp: L.hp,
        maxHp: L.max_hp,
        mp: L.en,
        maxMp: L.max_en,
        atk: L.atk,
        def: L.def,
        classIcon: get_class_icon_key(leader_class_tag),
        stanceId: mode === 'duel' ? L.stance_id : undefined,
        stanceIcon: mode === 'duel' ? get_stance_icon_key(L.stance_id) : '',
        stance: mode === 'duel' ? L.stance_name : '',
        tags: String(L.status_tags || '').split(' ').filter(Boolean),
        actionBadge: d.leader_hit ? '受击' : d.leader_acting ? '出手' : '',
        isHit: Boolean(d.leader_hit),
        isActing: Boolean(d.leader_acting),
        hpDelta: d.leader_hp || 0,
        mpDelta: d.leader_en || 0,
      };
      let livePayload;
      if (mode === 'duel' && s.enemy) {
        const E = s.enemy;
        livePayload = {
          kind: 'duel',
          title: liveTitle,
          turn,
          isFinal: Boolean(is_final),
          left: leftPayload,
          right: {
            cid: E.cid,
            name: E.name,
            sideLabel: E.side_label || right_label,
            lv: E.lv,
            hp: E.hp,
            maxHp: E.max_hp,
            mp: E.en,
            maxMp: E.max_en,
            atk: E.atk,
            def: E.def,
            classIcon: get_class_icon_key(E.class_tag || enemy_class_tag),
            stance: '',
            tags: String(E.status_tags || '').split(' ').filter(Boolean),
            actionBadge: d.enemy_hit ? '受击' : d.enemy_acting ? '出手' : '',
            isHit: Boolean(d.enemy_hit),
            isActing: Boolean(d.enemy_acting),
            hpDelta: d.enemy_hp || 0,
            mpDelta: d.enemy_en || 0,
          },
        };
      } else {
        livePayload = {
          kind: 'party',
          title: liveTitle,
          floor: s.floor,
          turn,
          isFinal: Boolean(is_final),
          left: leftPayload,
          monsters: s.cols
            .filter((c) => c.id > 0)
            .map((c) => {
              const cd = d.cols[c.col_no - 1] || {};
              return {
                col: c.col_no,
                label:
                  c.boss === 1 && c.num > 0
                    ? `第${c.col_no}列 ★${c.raw_name}首领`
                    : `第${c.col_no}列 ${c.name || c.raw_name}×${Math.max(0, c.num)}`,
                curHp: c.cur_mhp,
                maxHp: c.max_mhp,
                suffix: c.num <= 0 ? '击溃' : c.boss === 1 ? 'BOSS' : '',
                raceIcon: get_race_icon_key(c.race_tag),
                actionBadge: cd.hit ? '受击' : cd.acting ? '反击' : '',
                hpDelta: cd.hp_delta || 0,
              };
            }),
        };
      }
      if (team_banner) {
        livePayload.teamBanner = team_banner;
      }
      if (active_highlight_event) {
        livePayload.highlightEvent = active_highlight_event;
      }
      if (emit_live_battle_frame_ui(livePayload)) {
        emitted += 1;
      }
    } catch (err) {
      log_caught_error('dungeon/battle-hud:emit_live_battle_frame_ui', err);
    }

        // 收尾行传 is_last_line = true（config.flush = true），立即触发渲染层 we() 将底部血条与新战报原子上屏！
    print_frame_line(
      '╚══════════════════════════════════════════════════════════════════════╝',
      { color: '#88ddff', __legacyBattleHud: true },
      true,
    );
    emitted += 1;

    const after_bar =
      typeof era.getLineCount === 'function' ? era.getLineCount() : bar_anchor;
    const measured = Math.max(0, after_bar - bar_anchor);
    status_bar_lines = Math.max(emitted, measured);
  }

  async function render_frame(
    turn = cur_turn,
    is_final = false,
    upto = logs.length,
    no_delay = false,
    step_ms = delay_ms,
  ) {
    cur_turn = turn;
    if (!is_live_gui || is_hud_suppressed()) return;
    const prev_capturing = capturing;
    capturing = false;
    try {
      // 1. 仅局部擦除上一帧底部的「实时血条状态栏（status_bar_lines 行）」，顶栏与已输出的战报行固定不擦除！
      if (
        status_bar_lines > 0 &&
        typeof era.clear === 'function' &&
        !is_turnend_fast_forwarding()
      ) {
        await era.clear(status_bar_lines);
        status_bar_lines = 0;
      }

      const shown_max = Math.max(0, Math.min(upto, logs.length));
      const frame_snap =
        is_final || shown_max <= 0
          ? capture_snapshot()
          : snapshots[shown_max - 1] || capture_snapshot();
      const prev_snap =
        shown_max >= 2 ? snapshots[shown_max - 2] : initial_snapshot;
      const cur_log_line = shown_max > 0 ? logs[shown_max - 1] || '' : '';
      const frame_delta = compute_frame_delta(
        prev_snap,
        frame_snap,
        cur_log_line,
        is_final || shown_max <= 0,
      );

      // 2. 首帧打印一次静态顶栏，后续帧永不重画
      if (!header_printed) {
        draw_static_header(frame_snap);
        try {
          const liveTitle =
            custom_title ||
            (mode === 'duel'
              ? '遭遇战对决'
              : `地下城第 ${frame_snap.floor} 层遭遇战`);
          emit_live_battle_scene_ui(liveTitle, `第 ${turn} 轮`);
        } catch (err) {
          log_caught_error('dungeon/battle-hud:emit_live_battle_scene_ui', err);
        }
        header_printed = true;
      }

      // 3. 增量追加本帧新揭晓的战报行（旧战报行永久保留在上方，不重画不闪烁）
      let effective_delay_mult = 1;
      active_highlight_event = null;
      while (printed_log_count < shown_max) {
        const idx = printed_log_count;
        const is_new = idx === shown_max - 1 && !is_final;
        let meta = log_meta[idx];
        if (!meta) {
          meta = flavor_director.process_log(logs[idx], {
            prev_snap,
            curr_snap: frame_snap,
            delta: frame_delta,
          });
          log_meta[idx] = meta;
          if (meta.extra_entry && !is_final && !is_turnend_fast_forwarding()) {
            const ex = meta.extra_entry;
            logs.splice(idx + 1, 0, ex.display_text);
            log_meta.splice(idx + 1, 0, {
              display_text: ex.display_text,
              color: ex.color,
              delay_mult: ex.delay_mult,
              highlight_event: ex.highlight_event,
              extra_entry: null,
            });
            snapshots.splice(idx + 1, 0, frame_snap);
          }
        }
        const shown_text = meta.display_text || logs[idx];
        const line_color = meta.color || (is_new ? '#ffd787' : '#cccccc');
        if (is_new) {
          effective_delay_mult = meta.delay_mult || 1;
          active_highlight_event = meta.highlight_event || null;
        }
        print_frame_line(
          `║  ${is_new ? '▸' : '-'} ${shown_text}`,
          { color: line_color },
          false,
        );
        printed_log_count += 1;
      }

      // 4. 在战报流下方重绘实时血条与受击跳字状态栏（底框行 flush: true 原子刷新 DOM）
      draw_live_status_footer(turn, frame_snap, frame_delta, is_final);

      if (!is_final && !no_delay && step_ms > 0) {
        const final_ms = is_turnend_fast_forwarding()
          ? 0
          : Math.round(step_ms * effective_delay_mult);
        if (final_ms > 0) {
          await resolve_delay(final_ms);
        }
      }
    } finally {
      capturing = prev_capturing && !is_final;
    }
  }

  return {
    is_live_gui,
    start() {
      install_hook();
    },
    set_enemy(next_cid) {
      if (next_cid > 0) {
        enemy_cid = next_cid;
      }
    },
    set_team_banner(next_banner) {
      team_banner = next_banner || '';
    },
    push_log,
    async tick(turn = cur_turn) {
      cur_turn = turn;
      if (!is_live_gui || finished || is_hud_suppressed()) return;
      if (logs.length > 0 && revealed < logs.length) {
        snapshots[logs.length - 1] = capture_snapshot();
      }
      if (is_turnend_fast_forwarding()) {
        revealed = logs.length;
        return;
      }
      if (revealed >= logs.length) {
        await render_frame(turn, false, revealed, true);
        return;
      }
      while (revealed < logs.length) {
        if (is_turnend_fast_forwarding()) {
          revealed = logs.length;
          break;
        }
        revealed += 1;
        const backlog = logs.length - revealed;
        const step_ms =
          backlog > 12 ? Math.max(200, Math.round(delay_ms / 2)) : delay_ms;
        await render_frame(turn, false, revealed, false, step_ms);
      }
    },
    async finish(summary_line = '') {
      if (finished) return;
      finished = true;
      if (summary_line) {
        push_log(summary_line);
      }
      if (is_live_gui) {
        if (is_hud_suppressed()) {
          restore_hook();
          return;
        }
        while (!is_turnend_fast_forwarding() && revealed < logs.length - (summary_line ? 1 : 0)) {
          revealed += 1;
          const backlog = logs.length - revealed;
          const step_ms =
            backlog > 12 ? Math.max(200, Math.round(delay_ms / 2)) : delay_ms;
          await render_frame(cur_turn, false, revealed, false, step_ms);
        }
        revealed = logs.length;
        await render_frame(cur_turn, true, revealed, true);
        restore_hook();
      }
    },
    restore() {
      restore_hook();
    },
  };
}

module.exports = {
  STANCE_CONFIG,
  COMBAT_KEYWORD_NAMES,
  get_tactical_stance,
  cycle_tactical_stance,
  format_bar,
  format_equip_line,
  format_status_tags,
  render_fighter_card,
  render_duel_hud,
  render_party_vs_monster_hud,
  render_compact_round_header,
  render_monster_columns_compact,
  create_tower_battle_session,
};
