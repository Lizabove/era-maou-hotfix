/**
 * @file 四界总督府 UI（WO-G1）。
 *
 * 入口：由 page-invasion.js 的 post_conquest_menu 按钮 [7] 进入。
 * 返回值约定：
 *   - 1：执行了【铁血平叛】或【怀柔宣抚】（消耗半日，通知调用方推进回合）
 *   - 0：未消耗半日，返回侵略主菜单
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { change_screen } = require('#/page/components/screen-change');
const { chara_callname } = require('#/utils/callname-utils');
const { emit_generic_subpage_ui } = require('#/utils/subpage-ui-payload');
const { log_caught_error } = require('#/utils/safe-catch');
const {
  roster_numbers,
  number_to_cid_map,
} = require('#/chara/chara-portcflag');
const {
  REALMS,
  DECREE_NAMES,
  STATUS_BIT_FIRST_UNLOCK,
  is_realm_conquered,
  ensure_governance_init,
  get_stability,
  get_decree,
  set_decree,
  get_governor_cid,
  is_native_governor,
  is_benevolent_active,
  grant_dragon_regalia_if_eligible,
  get_tax_multiplier,
  calc_suppress_cost,
  calc_appease_cost,
  get_status_mask,
  set_status_mask,
  get_total_monsters,
  can_be_governor,
  get_sacrifice_candidates,
  appoint_governor,
  recall_governor,
  execute_suppress,
  execute_appease,
} = require('#/system/stronghold/realm-governance');

function default_rand(n) {
  return Math.floor(Math.random() * n);
}

function stability_status(stab) {
  if (stab >= 80) return { label: '盛世安泰', color: '#66ff99' };
  if (stab >= 40) return { label: '秩序平稳', color: '#7ec8ff' };
  if (stab >= 20) return { label: '动荡不安', color: '#ffaa44' };
  return { label: '叛乱频发', color: '#ff5555' };
}

async function pick_governor_menu(realm) {
  const cfg = REALMS[realm];
  for (;;) {
    await change_screen();
    const cur_cid = get_governor_cid(realm);
    const numbers = roster_numbers();
    const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
    const candidates = added.filter(can_be_governor);
    // 原主王女置顶，其余按换号顺序排列
    const num_of = (c) => numbers.get(c) ?? c;
    candidates.sort((a, b) => {
      const a_nat = is_native_governor(realm, a) ? 0 : 1;
      const b_nat = is_native_governor(realm, b) ? 0 : 1;
      if (a_nat !== b_nat) return a_nat - b_nat;
      return num_of(a) - num_of(b) || a - b;
    });
    const by_num = number_to_cid_map(candidates, numbers);

    era.drawLine({ isSolid: true });
    era.print([
      {
        content: `四界总督府 · 任免【${cfg.name}】总督`,
        color: '#ffd700',
        fontWeight: 'bold',
      },
    ]);
    era.drawLine();
    era.print(
      cur_cid > 0
        ? `当前总督：${chara_callname(cur_cid)}${is_native_governor(realm, cur_cid) ? ' 【原主王女：七日维稳+10 / 宣抚-45%】' : ' 【普通已陷落总督：七日维稳+6 / 宣抚-25%】'}（累计驻守 ${era.get(`portcflag:${cur_cid}:78`) || 0} 日）`
        : '当前总督：空缺（七日维稳 +0）',
    );
    era.print(
      `提示：仅【城内待机】且已持【爱慕】或【淫乱】的眷属可出任总督；原主王女（${cfg.native_name}）出任享有最高维稳与宣抚折扣。`,
    );
    era.drawLine();

    if (cur_cid > 0) {
      era.printButton(`撤回现任总督 ${chara_callname(cur_cid)} 回城待机`, 900, {
        color: '#ffaa44',
      });
    }
    if (candidates.length === 0) {
      era.print('当前城内没有符合条件的待机已陷落眷属可派任。');
    } else {
      for (const cid of candidates) {
        const nat = is_native_governor(realm, cid);
        const days = era.get(`portcflag:${cid}:78`) || 0;
        const num = numbers.get(cid) ?? cid;
        era.printButton(
          `${chara_callname(cid)}${nat ? ' ★原主王女（七日维稳+10 / 宣抚-45%）' : ' （七日维稳+6 / 宣抚-25%）'}${days > 0 ? ` [曾驻${days}日]` : ''}`,
          num,
          { color: nat ? '#ffd700' : '#7ec8ff' },
        );
      }
    }
    era.drawLine();
    era.printButton('返回', 0);

    try {
      emit_generic_subpage_ui({
        subpage: 'governance',
        title: `总督任免 / ${cfg.name}`,
        chips: [`威望：${era_exflag.prestige || 0}`],
        quickActions: [{ acc: 0, label: '返回', isExit: true }],
      });
    } catch (err) {
      log_caught_error('page/page-governance:pick_governor:ui', err);
    }

    const res = await era.input();
    if (res === 0) return;
    if (res === 900 && cur_cid > 0) {
      const recalled = recall_governor(realm);
      await era.printAndWait(
        `已将 ${chara_callname(recalled)} 从【${cfg.name}】召回魔城待机。`,
      );
      return;
    }
    const picked_cid = by_num.get(res);
    if (picked_cid !== undefined && candidates.includes(picked_cid)) {
      const ok = await appoint_governor(realm, picked_cid);
      if (ok) {
        await era.printAndWait(
          `已任命 ${chara_callname(picked_cid)} 出任【${cfg.name}】总督！`,
        );
        return;
      }
    }
  }
}

async function decree_menu(realm) {
  const cfg = REALMS[realm];
  for (;;) {
    await change_screen();
    const cur = get_decree(realm);
    const stab = get_stability(realm);
    era.drawLine({ isSolid: true });
    era.print([
      {
        content: `四界总督府 · 颁布【${cfg.name}】法令`,
        color: '#ffd700',
        fontWeight: 'bold',
      },
    ]);
    era.drawLine();
    era.print(
      `当前法令：【${DECREE_NAMES[cur]}】｜当前稳定度：${stab}/100`,
    );
    era.drawLine();
    era.printButton(
      `【休养生息】${cur === 0 ? ' [当前]' : ''} — 七日稳定修正 +4，正常收税与朝贡`,
      1,
      { color: cur === 0 ? '#66ff99' : '#7ec8ff' },
    );
    era.printButton(
      `【高压征发】${cur === 1 ? ' [当前]' : ''} — 切入立即 -15 稳定、七日修正 -7；${cfg.harsh_desc}`,
      2,
      { color: cur === 1 ? '#ff8888' : '#ffaa44' },
    );
    era.printButton(
      `【王道教化】${cur === 2 ? ' [当前]' : ''} — 七日修正 0；${cfg.benevolent_desc}`,
      3,
      { color: cur === 2 ? '#ffd700' : '#7ec8ff' },
    );
    era.drawLine();
    era.printButton('返回', 0);

    try {
      emit_generic_subpage_ui({
        subpage: 'governance',
        title: `法令颁布 / ${cfg.name}`,
        chips: [`稳定度：${stab}/100`],
        quickActions: [{ acc: 0, label: '返回', isExit: true }],
      });
    } catch (err) {
      log_caught_error('page/page-governance:decree:ui', err);
    }

    const res = await era.input();
    if (res === 0) return;
    if (res >= 1 && res <= 3) {
      const target = res - 1;
      if (target === cur) {
        await era.printAndWait(`【${cfg.name}】当前已实行【${DECREE_NAMES[cur]}】。`);
        continue;
      }
      await set_decree(realm, target);
      if (target === 1) {
        await era.printAndWait(
          `已向【${cfg.name}】下达【高压征发】法令！民心震动，稳定度当场下降 15 点（现为 ${get_stability(realm)}/100）。`,
        );
      } else {
        await era.printAndWait(
          `已将【${cfg.name}】法令切换为【${DECREE_NAMES[target]}】。`,
        );
      }
      return;
    }
  }
}

async function suppress_confirm_menu(realm, rand) {
  const cfg = REALMS[realm];
  let sacrifice_cid = 0;

  for (;;) {
    await change_screen();
    const candidates = get_sacrifice_candidates();
    if (sacrifice_cid > 0 && !candidates.includes(sacrifice_cid)) {
      sacrifice_cid = 0;
    }
    const cost = calc_suppress_cost(realm, sacrifice_cid > 0);
    const can_mp = cost.cur_mp >= cost.mp_min;
    const can_mon = cost.total_monsters >= cost.monsters_cost;

    era.drawLine({ isSolid: true });
    era.print([
      {
        content: `四界总督府 · 【${cfg.name}】铁血平叛（消耗半日）`,
        color: '#ff6666',
        fontWeight: 'bold',
      },
    ]);
    era.drawLine();
    era.print(`当前稳定度：${get_stability(realm)}/100（反叛心 ${cost.unrest}）`);
    era.print(
      `消耗魔王气力：${cost.mp_cost}（当前 ${cost.cur_mp}，需 ≥ ${cost.mp_min}）${can_mp ? '' : ' 【不足】'}`,
    );
    era.print(
      `消耗魔物兵力：${cost.monsters_cost} 只（当前库存 ${cost.total_monsters} 只）${can_mon ? '' : ' 【不足】'}`,
    );
    era.print(
      `预计回报：稳定度 +${cost.stab_gain}、威望 +${cost.prestige_gain}${get_stability(realm) < 40 ? '、额外抄没叛产 3,000~10,000 G' : ''}`,
    );
    era.print(
      sacrifice_cid > 0
        ? `已选祭旗俘虏：${chara_callname(sacrifice_cid)}（兵耗 -40%，额外稳定 +6 / 威望 +5）`
        : `祭旗俘虏：未选择（可选 1 名城内闲置普通俘虏处决祭旗，降低 40% 兵耗并额外 +6 稳定 / +5 威望）`,
    );
    era.drawLine();

    era.printButton('确认发动铁血平叛（消耗半日）', 1, {
      disabled: !(can_mp && can_mon),
      color: '#ff6666',
    });
    if (sacrifice_cid > 0) {
      era.printButton('取消祭旗俘虏选择', 2, { color: '#ffaa44' });
    }
    if (candidates.length > 0) {
      era.print('── 可选闲置普通俘虏祭旗（点击选中） ──');
      for (const cid of candidates) {
        era.printButton(
          `${sacrifice_cid === cid ? '√ ' : ''}处决祭旗：${chara_callname(cid)}（Lv.${era.get(`cflag:${cid}:9`) || 1}）`,
          1000 + cid,
          { color: sacrifice_cid === cid ? '#ff8888' : '#b0bec5' },
        );
      }
    }
    era.drawLine();
    era.printButton('返回', 0);

    try {
      emit_generic_subpage_ui({
        subpage: 'governance',
        title: `铁血平叛 / ${cfg.name}`,
        chips: [`气力：${cost.cur_mp}`, `魔物兵：${cost.total_monsters}`],
        quickActions: [{ acc: 0, label: '返回', isExit: true }],
      });
    } catch (err) {
      log_caught_error('page/page-governance:suppress:ui', err);
    }

    const res = await era.input();
    if (res === 0) return 0;
    if (res === 2) {
      sacrifice_cid = 0;
      continue;
    }
    if (res >= 1001 && candidates.includes(res - 1000)) {
      sacrifice_cid = res - 1000;
      continue;
    }
    if (res === 1 && can_mp && can_mon) {
      const r = await execute_suppress(realm, sacrifice_cid, rand);
      if (!r.ok) {
        await era.printAndWait(r.reason);
        continue;
      }
      era.drawLine();
      era.print(
        `【铁血平叛完成 · ${cfg.name}】消耗魔王气力 ${r.mp_cost}、魔物兵 ${r.monsters_cost} 只${r.sacrificed_name ? `，并斩杀俘虏「${r.sacrificed_name}」祭旗` : ''}！`,
      );
      era.print(
        `稳定度 ${r.old_stab} → ${r.new_stab}，魔王威望 +${r.prestige_gain}${r.loot_gold > 0 ? `，抄没叛产 +${r.loot_gold} G` : ''}。`,
      );
      await era.waitAnyKey();
      return 1;
    }
  }
}

async function realm_detail_menu(realm, rand) {
  const cfg = REALMS[realm];
  for (;;) {
    await change_screen();
    const stab = get_stability(realm);
    const st = stability_status(stab);
    const decree = get_decree(realm);
    const gov_cid = get_governor_cid(realm);
    const nat = gov_cid > 0 && is_native_governor(realm, gov_cid);
    const ben = is_benevolent_active(realm);
    const tax_mult = get_tax_multiplier(realm);
    const sup = calc_suppress_cost(realm, false);
    const app = calc_appease_cost(realm);
    const cur_money = era_flag.money || 0;

    era.drawLine({ isSolid: true });
    era.print([
      {
        content: `四界总督府 · 【${cfg.name}】（${cfg.conquered_name}）`,
        color: '#ffd700',
        fontWeight: 'bold',
      },
    ]);
    era.drawLine();
    era.print([
      { content: `稳定度：${stab}/100 `, color: st.color, fontWeight: 'bold' },
      { content: `[${st.label}]`, color: st.color },
      { content: ` ｜ 反叛心：${100 - stab} ｜ 存量税率：${Math.round(tax_mult * 100)}%`, color: '#b0bec5' },
    ]);
    era.print(
      `当前总督：${gov_cid > 0 ? `${chara_callname(gov_cid)}${nat ? ' 【原主王女】' : ''}（已驻守 ${era.get(`portcflag:${gov_cid}:78`) || 0} 日）` : '空缺'}`,
    );
    era.print(
      `当前法令：【${DECREE_NAMES[decree]}】${decree === 2 ? (ben ? '（已生效）' : '（未生效：需稳定≥80且有总督）') : ''}`,
    );
    era.print(`　├ 高压效果：${cfg.harsh_desc}`);
    era.print(`　└ 王道效果：${cfg.benevolent_desc}`);
    era.drawLine();

    era.printButton('任免 / 撤回总督（不占时段）', 10, { color: '#7ec8ff' });
    era.printButton('颁布 / 切换界域法令（不占时段）', 20, { color: '#ffd700' });
    era.printButton(
      `铁血平叛（耗半日｜气力 ${sup.mp_cost} + 魔物兵 ${sup.monsters_cost}｜稳定 +15 / 威望 +10）`,
      30,
      { color: '#ff6666' },
    );
    era.printButton(
      `怀柔宣抚（耗半日｜金币 ${app.gold_cost} G${app.discount_pct > 0 ? ` [已享总督-${app.discount_pct}%]` : ''}｜稳定 +12 / 威望 +3）`,
      40,
      {
        disabled: cur_money < app.gold_cost,
        color: cur_money >= app.gold_cost ? '#66ff99' : '#788490',
      },
    );
    era.drawLine();
    era.printButton('返回四界总览', 0);

    try {
      emit_generic_subpage_ui({
        subpage: 'governance',
        title: `总督府 / ${cfg.name}`,
        chips: [
          `稳定：${stab}/100`,
          `威望：${era_exflag.prestige || 0}`,
          `魔物兵：${get_total_monsters()}`,
        ],
        quickActions: [{ acc: 0, label: '返回总览', isExit: true }],
      });
    } catch (err) {
      log_caught_error('page/page-governance:detail:ui', err);
    }

    const res = await era.input();
    if (res === 0) return 0;
    if (res === 10) {
      await pick_governor_menu(realm);
      continue;
    }
    if (res === 20) {
      await decree_menu(realm);
      continue;
    }
    if (res === 30) {
      const done = await suppress_confirm_menu(realm, rand);
      if (done === 1) return 1;
      continue;
    }
    if (res === 40 && cur_money >= app.gold_cost) {
      const r = await execute_appease(realm);
      if (!r.ok) {
        await era.printAndWait(r.reason);
        continue;
      }
      era.drawLine();
      era.print(
        `【怀柔宣抚完成 · ${cfg.name}】拨付抚恤金 ${r.gold_cost} G${r.discount_pct > 0 ? `（总督协同减免 ${r.discount_pct}%）` : ''}，稳定度 ${r.old_stab} → ${r.new_stab}，魔王威望 +${r.prestige_gain}。`,
      );
      await era.waitAnyKey();
      return 1;
    }
  }
}

async function governance_menu(rand = default_rand) {
  ensure_governance_init();

  // 首次解锁总督府引导（bit9）
  const mask = get_status_mask();
  if ((mask & STATUS_BIT_FIRST_UNLOCK) === 0) {
    set_status_mask(mask | STATUS_BIT_FIRST_UNLOCK);
    try {
      const scenes = require('#/event/governance-scenes');
      if (typeof scenes.on_governance_first_unlock === 'function') {
        await scenes.on_governance_first_unlock();
      }
    } catch (_) {}
  }

  await grant_dragon_regalia_if_eligible();

  for (;;) {
    await change_screen();
    const prestige = era_exflag.prestige || 0;
    const money = era_flag.money || 0;
    const total_mon = get_total_monsters();
    const cur_mp = era.get('base:0:1') || 0;

    era.drawLine({ isSolid: true });
    era.print([
      {
        content: '四界总督府 · 诸界治政与法令枢机',
        color: '#ffd700',
        fontWeight: 'bold',
      },
    ]);
    era.print(
      `魔王威望：${prestige} ｜ 金库：${money} G ｜ 魔王气力：${cur_mp} ｜ 魔物兵：${total_mon} 只`,
    );
    era.drawLine();

    for (let r = 1; r <= 4; r += 1) {
      const cfg = REALMS[r];
      if (!is_realm_conquered(r)) {
        era.print([
          { content: `  [未征服] ${cfg.name}`, color: '#788490' },
        ]);
        continue;
      }
      const stab = get_stability(r);
      const st = stability_status(stab);
      const decree = get_decree(r);
      const gov_cid = get_governor_cid(r);
      const nat = gov_cid > 0 && is_native_governor(r, gov_cid);
      const ben = is_benevolent_active(r);
      const gov_str =
        gov_cid > 0
          ? `${chara_callname(gov_cid)}${nat ? '★' : ''}`
          : '空缺';
      era.printButton(
        `管理 ${cfg.name} ｜ 稳定 ${stab}/100[${st.label}] ｜ 法令【${DECREE_NAMES[decree]}${decree === 2 && ben ? '✓' : ''}】 ｜ 总督：${gov_str}`,
        r,
        { color: st.color },
      );
    }

    era.drawLine();
    era.printButton('返回侵略界面', 999);

    try {
      emit_generic_subpage_ui({
        subpage: 'governance',
        title: '四界总督府',
        chips: [
          `威望：${prestige}`,
          `魔物兵：${total_mon}`,
          `气力：${cur_mp}`,
        ],
        quickActions: [{ acc: 999, label: '返回侵略', isExit: true }],
      });
    } catch (err) {
      log_caught_error('page/page-governance:overview:ui', err);
    }

    const res = await era.input();
    if (res === 999 || res === 0) return 0;
    if (res >= 1 && res <= 4 && is_realm_conquered(res)) {
      const done = await realm_detail_menu(res, rand);
      if (done === 1) return 1;
    }
  }
}

module.exports = {
  governance_menu,
};
