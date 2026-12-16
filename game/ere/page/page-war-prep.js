/**
 * @file 战前整备独立页（page-war-prep.js，Maou Redux v1.2.0）。
 *
 * 轻量、不占时段的一屏三合一战前整备界面：
 *   1. [1] 统帅/主力快捷换装：列出城内可出战角色，高亮 14 日满月夜裔 ×1.50 / 兽血 ×1.25 共鸣
 *      与 ex_talent:802..813 关键词，选中后无缝复用 page-chara-wardrobe-equip.js 换装并返回；
 *   2. [2] 指定随行军师（1 席）：列出已觉醒二阶的战斗型远征首领（梅露辛/伊丽莎白/赫尔薇尔/
 *      乌列尔/阿斯托莉亚），校验城内待机（cflag:1 === 0 || 7），写入 exflag:9032 或置 0；
 *   3. [3] 购置本战一次性军需品（最多携 2 件，内存态不占存档位，战后自动清空），
 *      扣款同步扣除 era_flag.money 与 era_exflag.legit_money。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { chara } = require('#/facade/chara');
const { chara_callname } = require('#/utils/callname-utils');
const { change_screen } = require('#/page/components/screen-change');
const { print_button_grid } = require('#/utils/button-grid');
const { ptj_dispatch_state } = require('#/system/bank-ptj');
const { is_non_combatant_wife } = require('#/chara/chara-category');
const { is_pending_removal } = require('#/event/event-execution-common');
const { ex_talentname } = require('#/chara/chara-ex');
const {
  EXPEDITION_BOSS_PERK_META,
  find_boss_cid_by_stage,
  has_expedition_perk,
} = require('#/system/expedition-boss-perks');
const { format_equip_line } = require('#/dungeon/battle-hud');
const { weapon_restore } = require('#/system/equip/weapon-restore');
const { chara_wardrobe_equip_menu } = require('#/page/page-chara-wardrobe-equip');

/** 共享契约：随行军师远征首领 cid（0 = 未指定） */
const EXFLAG_WAR_ADVISOR_CID = 9032;

/** 最多同时携带的一次性军需数量 */
const MAX_WAR_SUPPLIES = 2;

/** 战斗型远征首领阶段号（6:梅露辛 / 7:伊丽莎白 / 8:赫尔薇尔 / 9:乌列尔 / 10:阿斯托莉亚） */
const COMBAT_ADVISOR_STAGES = [6, 7, 8, 9, 10];

/** 内存态一次性军需对象（不占存档位，打完本战调用 consume_war_prep_buffs 自动清空） */
const war_prep_state = {
  armor_oil: false,
  calm_water: false,
  aegis_potion: false,
  heal_flask: false,
};

/** 一次性军需商品目录 */
const WAR_PREP_SUPPLIES = [
  {
    key: 'armor_oil',
    btn: 301,
    name: '破甲爆破油',
    short: '破甲油',
    cost: 8000,
    desc: '本战前 2 回合附加 40% 破甲',
  },
  {
    key: 'calm_water',
    btn: 302,
    name: '凝神圣水',
    short: '凝神水',
    cost: 8000,
    desc: '本战开场气力 +30% 且首回合抗抽蓝',
  },
  {
    key: 'aegis_potion',
    btn: 303,
    name: '圣盾药剂',
    short: '圣盾药',
    cost: 12000,
    desc: '本战赋予统帅开场 1 层【圣盾】',
  },
  {
    key: 'heal_flask',
    btn: 304,
    name: '应急血瓶',
    short: '应急血瓶',
    cost: 10000,
    desc: '本战统帅体力跌破 30% 自动急救回血 35%',
  },
];

/**
 * 判定今日是否处于 14 日双周满月 3 天窗口（与 weapon-restore.js 单源对齐）。
 * @returns {boolean}
 */
function is_full_moon_today() {
  return require('#/system/equip/weapon-restore').is_full_moon_window(
    era_flag.day_count || 0,
  );
}

/**
 * 检测角色的满月夜裔（×1.50）/ 兽血（×1.25）共鸣标签。
 * @param {number} cid
 * @returns {{ active: boolean, label: string, mult_text: string }}
 */
function get_full_moon_resonance(cid) {
  const race = Number(era.get(`talent:${cid}:314`) || 0);
  const race2 = Number(era.get(`talent:${cid}:319`) || 0);
  const has_animal_ear = Number(era.get(`talent:${cid}:124`) || 0) !== 0;
  const full_moon = is_full_moon_today();

  // 夜裔：狼人(2) / 吸血鬼(3) / 无头骑士(4) / 暗精灵(7)
  if (race === 2 || race === 3 || race === 4 || race === 7) {
    return {
      active: full_moon,
      label: full_moon ? '[满月夜裔×1.50]' : '[夜裔·满月×1.50]',
      mult_text: '夜裔×1.50',
    };
  }
  // 兽血：兽人血脉(race2===1) / 龙族(5) / 半龙人(15) / 动物耳(talent:124)
  if (race2 === 1 || race === 5 || race === 15 || has_animal_ear) {
    return {
      active: full_moon,
      label: full_moon ? '[满月兽血×1.25]' : '[兽血·满月×1.25]',
      mult_text: '兽血×1.25',
    };
  }
  return { active: false, label: '', mult_text: '' };
}

/**
 * 提取角色持有的 ex_talent:802..813 关键词标签列表。
 * @param {number} cid
 * @returns {string[]}
 */
function get_ex_talent_keywords(cid) {
  const tags = [];
  for (let id = 802; id <= 813; id += 1) {
    if ((era.get(`ex_talent:${cid}:${id}`) || 0) !== 0) {
      const label = ex_talentname(id) || `EX#${id}`;
      tags.push(`[${label}]`);
    }
  }
  return tags;
}

/**
 * 读取角色当前在城状态说明（用于忙碌灰显）。
 * @param {number} cid
 * @returns {{ standby: boolean, reason: string }}
 */
function get_standby_status(cid) {
  const st = Number(era.get(`cflag:${cid}:1`) || 0);
  if (st !== 0 && st !== 7) {
    const state_map = {
      2: '侵攻中',
      3: '迎击中',
      8: '拘束台',
      9: '被俘中',
      10: '育儿室',
      12: '远征中',
      13: '界域总督驻守中',
      14: '圣灵堡垒镇守中',
    };
    return {
      standby: false,
      reason: state_map[st] || `忙碌中(状态${st})`,
    };
  }
  if (ptj_dispatch_state(cid).active) {
    return { standby: false, reason: '打工派遣中' };
  }
  if ((era.get(`cflag:${cid}:1802`) || 0) >= 1) {
    return { standby: false, reason: '外出采集中' };
  }
  return { standby: true, reason: st === 7 ? '城内待机(苗床)' : '城内待机' };
}

/**
 * 获取当前有效的随行军师 cid（若已不在籍则自动归 0）。
 * @returns {number}
 */
function get_current_advisor_cid() {
  const cid = Number(era.get(`exflag:${EXFLAG_WAR_ADVISOR_CID}`) || 0);
  if (cid <= 0) return 0;
  const added = (era.getAddedCharacters && era.getAddedCharacters()) || [];
  if (!added.includes(cid)) {
    era.set(`exflag:${EXFLAG_WAR_ADVISOR_CID}`, 0);
    return 0;
  }
  return cid;
}

/**
 * 获取已觉醒二阶的战斗型远征首领列表（梅露辛/伊丽莎白/赫尔薇尔/乌列尔/阿斯托莉亚）。
 * @returns {Array<{ stage: number, cid: number, name: string, tier2_name: string, tier2_desc: string, standby: boolean, reason: string }>}
 */
function get_awakened_combat_advisors() {
  const list = [];
  for (const stage of COMBAT_ADVISOR_STAGES) {
    const meta = EXPEDITION_BOSS_PERK_META[stage];
    if (!meta) continue;
    if (!has_expedition_perk(stage, true)) continue;
    const cid = find_boss_cid_by_stage(stage);
    if (cid <= 0) continue;
    const st_info = get_standby_status(cid);
    list.push({
      stage,
      cid,
      name: chara_callname(cid) || meta.name,
      tier2_name: meta.tier2_name,
      tier2_desc: meta.tier2_desc,
      standby: st_info.standby,
      reason: st_info.reason,
    });
  }
  return list;
}

/**
 * 统计当前已购置的一次性军需件数。
 * @returns {number}
 */
function count_active_supplies() {
  let count = 0;
  for (const item of WAR_PREP_SUPPLIES) {
    if (war_prep_state[item.key]) count += 1;
  }
  return count;
}

/**
 * 只读窥视当前一次性军需状态（返回浅拷贝，不清空）。
 * @returns {{ armor_oil: boolean, calm_water: boolean, aegis_potion: boolean, heal_flask: boolean }}
 */
function peek_war_prep_buffs() {
  return {
    armor_oil: Boolean(war_prep_state.armor_oil),
    calm_water: Boolean(war_prep_state.calm_water),
    aegis_potion: Boolean(war_prep_state.aegis_potion),
    heal_flask: Boolean(war_prep_state.heal_flask),
  };
}

/**
 * 结算并清空本战一次性军需状态，返回清空前的生效快照。
 * @returns {{ armor_oil: boolean, calm_water: boolean, aegis_potion: boolean, heal_flask: boolean }}
 */
function consume_war_prep_buffs() {
  const snapshot = peek_war_prep_buffs();
  war_prep_state.armor_oil = false;
  war_prep_state.calm_water = false;
  war_prep_state.aegis_potion = false;
  war_prep_state.heal_flask = false;
  return snapshot;
}

/**
 * 返回单行紧凑战前整备摘要（供侵攻/圣灵堡垒主菜单内嵌展示）。
 * 例如：`军师:伊丽莎白 | 军需:破甲油+圣盾药` 或 `军师:未指定 | 军需:无`
 * @returns {string}
 */
function get_war_prep_summary() {
  const advisor_cid = get_current_advisor_cid();
  let advisor_text = '未指定';
  if (advisor_cid > 0) {
    const name = chara_callname(advisor_cid) || `角色#${advisor_cid}`;
    const st = get_standby_status(advisor_cid);
    advisor_text = st.standby ? name : `${name}(忙碌)`;
  }

  const active_shorts = WAR_PREP_SUPPLIES.filter((s) => war_prep_state[s.key]).map(
    (s) => s.short,
  );
  const supply_text = active_shorts.length > 0 ? active_shorts.join('+') : '无';

  return `军师:${advisor_text} | 军需:${supply_text}`;
}

/**
 * 列出城内可出战的统帅/主力角色（含魔王 cid=0）。
 * @returns {number[]}
 */
function get_combat_ready_roster() {
  const added = (era.getAddedCharacters && era.getAddedCharacters()) || [];
  const roster = [];
  if (added.includes(0)) {
    roster.push(0);
  }
  for (const cid of added) {
    if (cid <= 0) continue;
    if (is_pending_removal(cid)) continue;
    if (is_non_combatant_wife(cid)) continue;
    if ((era.get(`cflag:${cid}:9343`) || 0) === 1) continue;
    const st_info = get_standby_status(cid);
    if (!st_info.standby) continue;
    if ((chara(cid).dungeon.体力 || 0) <= 0) continue;
    roster.push(cid);
  }
  return roster;
}

/**
 * [1] 统帅/主力快捷换装子列表：展示满月共鸣与 ex_talent:802..813 关键词，
 * 选中后直接复用 page-chara-wardrobe-equip.js 换装并无缝返回。
 */
async function open_quick_equip_roster() {
  const PAGE_SIZE = 18;
  let page = 0;

  for (;;) {
    await change_screen();
    const roster = get_combat_ready_roster();
    const max_page = Math.max(0, Math.ceil(roster.length / PAGE_SIZE) - 1);
    if (page > max_page) page = max_page;

    const full_moon = is_full_moon_today();
    era.print('□ 战前整备 — 统帅 / 主力快捷换装（不占时段）');
    era.print([
      {
        content: full_moon
          ? ' ★ 今日触发【14日满月共鸣】：夜裔攻防 ×1.50 / 兽血攻防 ×1.25（已高亮标注）'
          : ' 提示：每月 14~16 日或每 14 日满月将触发夜裔 ×1.50 / 兽血 ×1.25 共鸣；点击角色立即换装',
        color: full_moon ? '#ffd700' : '#aaaaaa',
      },
    ]);
    era.drawLine();

    if (roster.length === 0) {
      era.print(' 　当前城内暂无可出战待机角色。');
    } else {
      const slice = roster.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
      for (const cid of slice) {
        if ((era.version && era.version.engine !== undefined) || (era.print && era.print._s)) {
          weapon_restore(cid);
        }
        const name = chara_callname(cid) || `角色#${cid}`;
        const lv = era.get(`cflag:${cid}:9`) || 1;
        const atk = chara(cid).dungeon.攻击力 || 0;
        const def = chara(cid).dungeon.防御力 || 0;
        const moon = get_full_moon_resonance(cid);
        const ex_tags = get_ex_talent_keywords(cid);
        const moon_tag = moon.label ? ` ${moon.label}` : '';
        const ex_str = ex_tags.length > 0 ? ` ${ex_tags.join('')}` : '';
        const equip_str = format_equip_line(cid);
        const role_tag = cid === 0 ? '[魔王] ' : '';

        era.printButton(
          `${role_tag}${name} LV.${lv} 攻${atk}/防${def}${moon_tag}${ex_str} (${equip_str})`,
          10000 + cid,
          {
            color: moon.active ? '#ffd700' : undefined,
            title: `打开【${name}】的装备与衣橱界面（更换武器/防具/戒指/行囊，换完自动返回战前整备）`,
          },
        );
      }
    }

    era.drawLine();
    const nav_btns = [];
    if (page > 0) {
      nav_btns.push([1000, '上一页', { title: '查看上一页角色列表' }]);
    }
    if (page < max_page) {
      nav_btns.push([1001, '下一页', { title: '查看下一页角色列表' }]);
    }
    nav_btns.push([999, '返回战前整备', { title: '返回战前整备主界面' }]);
    print_button_grid(nav_btns, 3);

    const sel = await era.input();
    if (sel === 999) return;
    if (sel === 1000 && page > 0) {
      page -= 1;
      continue;
    }
    if (sel === 1001 && page < max_page) {
      page += 1;
      continue;
    }
    if (sel >= 10000) {
      const target_cid = sel - 10000;
      if (roster.includes(target_cid)) {
        await chara_wardrobe_equip_menu(target_cid);
      }
    }
  }
}

/**
 * 战前整备一屏三合一主界面（轻量、不占时段）。
 * @param {object} [opts={}] 可选参数（如 { leader_cid } 指定当前统帅快捷直达）
 * @returns {Promise<void>}
 */
async function war_prep_menu(opts = {}) {
  const safe_opts = opts && typeof opts === 'object' ? opts : {};

  for (;;) {
    await change_screen();
    const full_moon = is_full_moon_today();
    const cur_advisor = get_current_advisor_cid();
    const advisors = get_awakened_combat_advisors();
    const supply_count = count_active_supplies();
    const money = Number(era_flag.money || 0);

    era.print('□ 战前整备（不占时段 / 快捷换装 · 随行军师 · 一次性军需）');
    era.print(` 当前配置：${get_war_prep_summary()}　|　所持资金：${money} G`);
    era.print([
      {
        content: full_moon
          ? ' ★ 今日触发【14日满月共鸣】：夜裔攻防 ×1.50 / 兽血攻防 ×1.25（出战与换装列表已高亮）'
          : ` 当前历日：第 ${era_flag.day_count || 1} 天（本月 ${era_flag.date || 1} 日）｜ 满月窗口（14~16日及每14日）触发夜裔 ×1.50 / 兽血 ×1.25`,
        color: full_moon ? '#ffd700' : '#aaaaaa',
      },
    ]);
    era.drawLine();

    // ── [1] 统帅/主力快捷换装 ──
    era.print([{ content: ' ◆ [1] 统帅 / 主力快捷换装（武器 · 防具 · 戒指 · EX行囊）', color: '#88ddff' }]);
    const roster = get_combat_ready_roster();
    const moon_count = full_moon
      ? roster.filter((cid) => get_full_moon_resonance(cid).active).length
      : 0;
    const equip_btns = [
      [
        1,
        `打开城内出战主力换装列表（共 ${roster.length} 人${moon_count > 0 ? `｜${moon_count} 人满月共鸣` : ''}）`,
        {
          title: '列出所有城内可出战角色，高亮 14 日满月夜裔/兽血共鸣及 EX 特性关键词，选中后无缝换装返回。',
        },
      ],
    ];
    if (
      typeof safe_opts.leader_cid === 'number' &&
      safe_opts.leader_cid >= 0 &&
      roster.includes(safe_opts.leader_cid)
    ) {
      const l_name = chara_callname(safe_opts.leader_cid) || `角色#${safe_opts.leader_cid}`;
      equip_btns.push([
        10,
        `为当前统帅【${l_name}】直接换装`,
        {
          title: `直接打开【${l_name}】的武器/防具/戒指换装界面，完成后返回战前整备。`,
        },
      ]);
    }
    print_button_grid(equip_btns, 2);
    era.drawLine();

    // ── [2] 指定随行军师（1 席） ──
    era.print([
      {
        content: ` ◆ [2] 指定随行军师（限 1 席｜当前：${cur_advisor > 0 ? chara_callname(cur_advisor) : '未指定'}）`,
        color: '#ffdd88',
      },
    ]);
    if (advisors.length === 0) {
      era.print([
        {
          content:
            ' 　暂无已觉醒二阶的战斗型远征首领（生擒梅露辛/伊丽莎白/赫尔薇尔/乌列尔/阿斯托莉亚并调教陷落后开放指派）',
          color: '#888888',
        },
      ]);
    } else {
      const adv_btns = advisors.map((adv, idx) => {
        const is_selected = cur_advisor === adv.cid;
        const status_tag = is_selected
          ? ' ★当前军师'
          : adv.standby
            ? ' [待机可派]'
            : ` [忙碌:${adv.reason}]`;
        return [
          201 + idx,
          `${adv.name}${adv.tier2_name}${status_tag}`,
          {
            disabled: !adv.standby && !is_selected,
            color: is_selected ? '#66ff99' : adv.standby ? undefined : '#777777',
            title: adv.standby
              ? `二阶权能${adv.tier2_name}：${adv.tier2_desc}（点击指定为本战随行军师）`
              : `当前处于【${adv.reason}】，无法随行出阵（需城内待机状态 cflag:1 === 0 或 7）。`,
          },
        ];
      });
      if (cur_advisor > 0) {
        adv_btns.push([
          200,
          '卸下当前随行军师（置为未指定）',
          { title: '取消当前随行军师任命，将 exflag:9032 置 0。' },
        ]);
      }
      print_button_grid(adv_btns, 2);
    }
    era.drawLine();

    // ── [3] 购置本战一次性军需品（最多携 2 件） ──
    era.print([
      {
        content: ` ◆ [3] 购置本战一次性军需品（已携 ${supply_count}/${MAX_WAR_SUPPLIES} 件｜打完本战自动清空）`,
        color: '#88ffaa',
      },
    ]);
    const supply_btns = WAR_PREP_SUPPLIES.map((item) => {
      const owned = Boolean(war_prep_state[item.key]);
      const at_limit = !owned && supply_count >= MAX_WAR_SUPPLIES;
      const afford = money >= item.cost;
      const tag = owned ? ' [已携带]' : ` / ${item.cost.toLocaleString()} G`;
      return [
        item.btn,
        `${item.name}${tag}（${item.desc}）`,
        {
          disabled: owned || at_limit || !afford,
          color: owned ? '#66ff99' : undefined,
          title: owned
            ? `已购置并随军携带【${item.name}】，本战结束后自动消耗清空。`
            : at_limit
              ? `单场战斗最多同时携带 ${MAX_WAR_SUPPLIES} 件一次性军需品。`
              : !afford
                ? `所持资金不足 ${item.cost.toLocaleString()} G（当前 ${money.toLocaleString()} G）。`
                : `花费 ${item.cost.toLocaleString()} G 购置【${item.name}】：${item.desc}。`,
        },
      ];
    });
    print_button_grid(supply_btns, 1);

    era.drawLine();
    era.printButton('完成整备并返回', 999, {
      title: '保留当前换装、随行军师与军需配置并返回上一页（不消耗时段）。',
    });

    const sel = await era.input();
    if (sel === 999) return;

    if (sel === 1) {
      await open_quick_equip_roster();
      continue;
    }

    if (
      sel === 10 &&
      typeof safe_opts.leader_cid === 'number' &&
      safe_opts.leader_cid >= 0 &&
      roster.includes(safe_opts.leader_cid)
    ) {
      await chara_wardrobe_equip_menu(safe_opts.leader_cid);
      continue;
    }

    if (sel === 200 && cur_advisor > 0) {
      era.set(`exflag:${EXFLAG_WAR_ADVISOR_CID}`, 0);
      await era.printAndWait('已卸下随行军师配置。');
      continue;
    }

    if (sel >= 201 && sel < 201 + advisors.length) {
      const picked = advisors[sel - 201];
      if (!picked.standby) {
        await era.printAndWait(`【${picked.name}】当前${picked.reason}，需归城待机后方可随行。`);
        continue;
      }
      era.set(`exflag:${EXFLAG_WAR_ADVISOR_CID}`, picked.cid);
      try {
        require('#/event/line-expedition-bosses').on_boss_battle_or_advisor(picked.cid);
      } catch (_) {}
      await era.printAndWait(
        `已指定【${picked.name}】为随行军师（二阶权能${picked.tier2_name}将在本战提供支援）！`,
      );
      continue;
    }

    const picked_supply = WAR_PREP_SUPPLIES.find((s) => s.btn === sel);
    if (picked_supply) {
      if (war_prep_state[picked_supply.key]) {
        await era.printAndWait(`已携带【${picked_supply.name}】，无需重复购置。`);
        continue;
      }
      if (count_active_supplies() >= MAX_WAR_SUPPLIES) {
        await era.printAndWait(`单场战斗最多携带 ${MAX_WAR_SUPPLIES} 件一次性军需品！`);
        continue;
      }
      if (Number(era_flag.money || 0) < picked_supply.cost) {
        await era.printAndWait(
          `所持资金不足 ${picked_supply.cost.toLocaleString()} G，无法购置【${picked_supply.name}】！`,
        );
        continue;
      }
      era_flag.money -= picked_supply.cost;
      era_exflag.legit_money -= picked_supply.cost;
      war_prep_state[picked_supply.key] = true;
      await era.printAndWait(
        `已花费 ${picked_supply.cost.toLocaleString()} G 购置【${picked_supply.name}】（${picked_supply.desc}）！`,
      );
      continue;
    }
  }
}

module.exports = {
  war_prep_menu,
  get_war_prep_summary,
  consume_war_prep_buffs,
  peek_war_prep_buffs,
};
