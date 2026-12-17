/**
 * @file 异界勇者名册管理、跨包筛选与定向召唤。
 *
 * 挂载入口：
 *   1. `[120] 召唤` -> `[2] 异界勇者名册`
 *   2. `[777] 设定` -> `[32] 异界勇者名册与自然混入`
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { get_all_packs } = require('#/data/isekai-rosters/index');
const {
  PERSONALITY_NAMES,
  EX_TALENT_NAMES,
  ISEKAI_TIER_CONFIG,
} = require('#/data/isekai-rosters/schema');
const {
  get_pack_tiers,
  get_isekai_tier_config,
  get_isekai_summon_cost,
  has_summoned_isekai_this_half_day,
  mark_summoned_isekai_this_half_day,
  cycle_isekai_rate,
  find_isekai_cid,
  get_isekai_config,
  is_isekai_in_castle,
  summon_isekai_hero,
  set_isekai_enabled_packs,
  toggle_isekai_pack,
  toggle_isekai_all_virgin,
} = require('#/chara/chara-isekai');
const { MAIN2_TABLE } = require('#/system/cloth-lookup');
const { get_succubus_essence, add_succubus_essence } = require('#/page/page-treasury');
const { change_screen } = require('#/page/components/screen-change');
const { emit_generic_subpage_ui } = require('#/utils/subpage-ui-payload');
const { MONSTER_CRESTS } = require('#/utils/visual-asset-map');
const { with_deferred_flush } = require('#/utils/text-style');
const { log_caught_error } = require('#/utils/safe-catch');

const PAGE_SIZE = 12;
// 总控台和图鉴共用页签编号，避免点亮侧栏的保存（200）和读取（300）。
const ALL_PACKS_ACC = 700;
const FIRST_PACK_ACC = 701;
const FILTERS = [
  { acc: 811, label: '性格', values: c => [c.personality], name: id => PERSONALITY_NAMES[id] || `性格#${id}` },
  { acc: 812, label: '战斗词条', values: c => c.ex_talents || [], name: id => EX_TALENT_NAMES[id] || `词条#${id}` },
  { acc: 813, label: '阵营', values: c => [c.race_label || '未标注'], name: value => value },
];

// 名册行和混入开关沿用旧编号，扩展至 116 后避开账本、存读档、页签和分页键。
const list_acc = n => n < 116 ? n : 1000 + n;

function button(accelerator, content, width, active = false) {
  return {
    type: 'button',
    accelerator,
    content: active ? `◆ ${content}` : content,
    config: { width, title: content, color: active ? '#2ee6c5' : undefined },
  };
}

// 引擎只处理单格宽度，不会替调用方拆行。每行 1/2/3 格分别占 24/12/8 列。
function print_grid(items) {
  for (let i = 0; i < items.length; i += 3) {
    const row = items.slice(i, i + 3);
    era.printMultiColumns(row.map(item => button(item.acc, item.label, 24 / row.length, item.active)));
  }
}

// 基于当前 IP 的完整名册统计，其他筛选即使组合出空集也能在这里改选。
async function choose_filter(filter, allList, selected) {
  const counts = new Map();
  for (const ch of allList) {
    for (const value of new Set(filter.values(ch))) {
      counts.set(value, (counts.get(value) || 0) + 1);
    }
  }
  const values = [...counts.keys()];
  const pages = Math.max(1, Math.ceil(values.length / PAGE_SIZE));
  let page = Math.max(0, Math.floor(values.indexOf(selected) / PAGE_SIZE));
  for (;;) {
    await change_screen();
    const options = values.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
    with_deferred_flush(() => {
      emit_generic_subpage_ui({
        subpage: 'isekai-roster',
        title: `筛选 / ${filter.label}`,
        bannerCrest: MONSTER_CRESTS.hero_roster,
        quickActions: [{ acc: 999, label: '取消', isExit: true }],
      });
      era.print(`选择${filter.label}（第 ${page + 1}/${pages} 页，括号内为当前 IP 范围人数）`);
      era.drawLine();
      print_grid(options.map((value, i) => ({
        acc: i + 1,
        label: `${filter.name(value)}（${counts.get(value)}）`,
        active: value === selected,
      })));
      era.drawLine();
      const width = pages > 1 ? 6 : 12;
      const actions = [button(820, '不限' + filter.label, width)];
      if (pages > 1) actions.push(button(900, '上一页', width), button(901, '下一页', width));
      actions.push(button(999, '取消', width));
      era.printMultiColumns(actions);
    });
    const res = await era.input();
    if (res === 999) return selected;
    if (res === 820) return undefined;
    if (res >= 1 && res <= options.length) return options[res - 1];
    if (res === 900) page = (page + pages - 1) % pages;
    if (res === 901) page = (page + 1) % pages;
  }
}

/** @returns {string} 供设定页 [32] 使用的状态摘要 */
function isekai_config_status_text() {
  const cfg = get_isekai_config();
  const rateText = cfg.rate > 0 ? `${cfg.rate}%` : '关闭';
  const packText =
    cfg.enabled_packs.length > 0 ? `启用 ${cfg.enabled_packs.length} 包` : '未选包';
  const vText = cfg.all_virgin ? ' / 全员处女' : '';
  return `${rateText} / ${packText}${vText}`;
}

async function save_global_safe() {
  if (typeof era.saveGlobal === 'function') {
    try {
      await era.saveGlobal();
    } catch (err) {
      log_caught_error('page/page-isekai-roster:saveGlobal', err);
    }
  }
}

function get_talent_labels(preset) {
  const names = [];
  for (const tid of preset.talents || []) {
    const n = era.get(`talentname:${tid}`);
    if (n) names.push(String(n));
  }
  return names.length > 0 ? names.join(' / ') : '无特殊预设素质';
}

function get_ex_talent_labels(preset, separator = ' / ') {
  const names = [];
  for (const et of preset.ex_talents || []) {
    const n = EX_TALENT_NAMES[et];
    if (n) names.push(n);
  }
  return names.length > 0 ? names.join(separator) : '无';
}

function get_look_info_race(raceId) {
  const map = {
    0: '人类', 1: '精灵', 2: '狼人', 3: '吸血鬼', 4: '无头骑士',
    5: '龙族', 6: '天使', 7: '暗精灵', 8: '堕天使', 9: '魔族',
    10: '霍比特人', 11: '矮人', 12: '人造人', 13: '树精',
    14: '塞壬', 15: '半龙人', 16: '炽天使', 17: '星界半神',
  };
  return map[raceId] || `种族#${raceId}`;
}

function get_race_job_label(preset) {
  const raceName = preset.race_label || get_look_info_race(preset.race);
  const jobName = preset.job_label || era.get(`talentname:${preset.job}`) || `职阶#${preset.job}`;
  return `${raceName} / ${jobName}`;
}

function get_tier_summary_text(chars) {
  const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const ch of chars || []) {
    const t = ch.tier || 3;
    if (counts[t] !== undefined) counts[t] += 1;
  }
  return [5, 4, 3, 2, 1]
    .filter((t) => counts[t] > 0)
    .map((t) => `T${t}:${counts[t]}`)
    .join(' ');
}

function get_generic_tiers() {
  return [1, 2, 3, 4, 5].map((t) => ISEKAI_TIER_CONFIG[t]);
}

/**
 * 单个异界勇者的详情卡片与定向召唤至迷宫 1F 交互。
 * @param {object} preset
 * @param {(n: number) => number} [rand]
 */
async function isekai_character_detail_menu(preset, rand) {
  for (;;) {
    await change_screen();
    const inCastleCid = find_isekai_cid(preset.key);
    const gold = era_flag.money || 0;
    const essence = get_succubus_essence();
    const app = preset.appearance || {};
    const pName = PERSONALITY_NAMES[preset.personality] || `性格#${preset.personality}`;
    const bustLabel = app.bust ? era.get(`talentname:${app.bust}`) || '' : '标准';
    const clothName = MAIN2_TABLE[app.cloth] || `#${app.cloth ?? '-'}`;
    const cost = get_isekai_summon_cost(preset);
    const summonedThisHalf = has_summoned_isekai_this_half_day();

    with_deferred_flush(() => {
      try {
        emit_generic_subpage_ui({
          subpage: 'isekai-roster',
          title: `异界勇者名册 / ${preset.name}`,
          bannerCrest: MONSTER_CRESTS.hero_roster,
          quickActions: [{ acc: 999, label: '返回名册', isExit: true }],
        });
      } catch (err) {
        log_caught_error('page/page-isekai-roster:detail_ui', err);
      }
      era.drawLine({ isSolid: true });
      era.print([
        { content: `◆ ${preset.name}（${preset.callname}）`, color: '#2ee6c5', fontWeight: 'bold' },
        { content: ` | 来自【${preset.origin}】 | ${preset.title}` },
      ]);
      era.print(
        `  性别：${preset.sex === 'male' ? '男' : preset.sex === 'futa' ? '扶她' : '女'} | ${get_race_job_label(preset)} | 口上性格：${pName}`,
      );
      era.print(
        `  体格：年龄 ${app.age ?? 18} | 身高 ${((app.height || 1580) / 10).toFixed(1)}cm | 三围 B${Math.trunc((app.b || 820) / 10)}/W${Math.trunc((app.w || 560) / 10)}/H${Math.trunc((app.h || 830) / 10)}（${bustLabel}）`,
      );
      era.print(`  初始服装：${clothName} | 战斗词条：【${get_ex_talent_labels(preset)}】`);
      era.print(`  预设素质：${get_talent_labels(preset)}`);
      const enterLine = (preset.hooks && preset.hooks.enter) || preset.intro_line;
      if (enterLine) {
        era.print(`  初见风味台词：${enterLine}`);
      }
      era.drawLine();
      era.print(
        `  战力档级：【${cost.label}】（LV+${cost.lvBonus} / 攻防×${cost.statMult.toFixed(2)} / 体气×${cost.hpMult.toFixed(2)}）`,
      );
      if (cost.desc) {
        era.print(`  战力评述：${cost.desc}`);
      }
      era.print(`  召唤消耗：${cost.gold} G 或 ${cost.essence} 枚淫魔精粹（每半日限 1 次）`);
      if (inCastleCid > 0) {
        era.print(`  当前状态：【已在场】（城内编号 NO.${inCastleCid}，同档不可重复召唤）`);
      } else if (summonedThisHalf) {
        era.print('  当前状态：【本半日已执行过异界定向召唤，请待下个半日再试】');
      } else {
        era.print(`  当前持有：所持金 ${gold} G | 淫魔精粹 ${essence} 枚`);
        era.printMultiColumns([
          {
            type: 'button',
            accelerator: 1,
            content: `定向召唤（消耗 ${cost.gold} G）`,
            config: { width: 11, disabled: gold < cost.gold },
          },
          {
            type: 'button',
            accelerator: 2,
            content: `定向召唤（消耗 ${cost.essence} 枚淫魔精粹）`,
            config: { width: 13, disabled: essence < cost.essence },
          },
        ]);
      }
      era.drawLine({ isSolid: true });
      era.printButton('返回名册', 999);
    });

    const res = await era.input();
    if (res === 999) return;
    if (inCastleCid > 0) continue;

    if (res === 1 || res === 2) {
      if (has_summoned_isekai_this_half_day()) {
        era.print('本半日已开启过异界裂隙，请待下个半日再进行定向召唤。');
        await era.waitAnyKey();
        continue;
      }
      if (res === 1 && (era_flag.money || 0) < cost.gold) {
        era.print(`所持金不足 ${cost.gold} G，无法完成召唤仪式。`);
        await era.waitAnyKey();
        continue;
      }
      if (res === 2 && get_succubus_essence() < cost.essence) {
        era.print(`淫魔精粹不足 ${cost.essence} 枚，无法撕开异界裂隙。`);
        await era.waitAnyKey();
        continue;
      }
      const outcome = await summon_isekai_hero(preset, 'invade', rand);
      if (!outcome.ok) {
        era.print(outcome.reason || '召唤失败。');
        await era.waitAnyKey();
        continue;
      }
      if (res === 1) {
        era_flag.money = (era_flag.money || 0) - cost.gold;
        era_exflag.legit_money = (era_exflag.legit_money || 0) - cost.gold;
      } else {
        add_succubus_essence(-cost.essence);
      }
      mark_summoned_isekai_this_half_day();
      era.print('*****************************************');
      era.print(
        `时空裂隙开启！来自【${preset.origin}】的异界勇者『${preset.name}』已投入迷宫 1F（编号 NO.${outcome.cid}）！`,
      );
      const enterLine = (preset.hooks && preset.hooks.enter) || preset.intro_line;
      if (enterLine) {
        era.print(enterLine);
      }
      era.print('*****************************************');
      await era.waitAnyKey();
      return;
    }
  }
}

/**
 * 浏览 IP 角色名册，支持顶部多 IP 页签切换、5 档战力筛选、在场状态筛选、分页与定向召唤。
 * @param {object|null} initialPack 传入 null 表示跨 IP 全图鉴视图
 * @param {(n: number) => number} [rand]
 */
async function isekai_pack_detail_menu(initialPack, rand) {
  const packs = get_all_packs();
  let activePackId = initialPack && initialPack.id ? initialPack.id : '__ALL__';
  let selectedTier = 0; // 0 = 全部，1..5 = 指定档级
  let stateFilter = 0; // 0 = 全部，1 = 仅可召唤，2 = 仅已在场
  const selected = new Map(); // 仅本次打开图鉴有效，详情返回和切包不丢条件。
  let page = 0;

  for (;;) {
    await change_screen();
    const activePack =
      activePackId === '__ALL__'
        ? null
        : packs.find((p) => p.id === activePackId) || null;
    const allList = activePack
      ? activePack.characters || []
      : packs.reduce((acc, p) => acc.concat(p.characters || []), []);
    const tiers = activePack ? get_pack_tiers(activePack) : get_generic_tiers();

    const list = allList.filter(c => {
      if (selectedTier && (c.tier || 3) !== selectedTier) return false;
      if (!FILTERS.every(f => !selected.has(f) || f.values(c).includes(selected.get(f)))) return false;
      return !stateFilter || is_isekai_in_castle(c.key) === (stateFilter === 2);
    });
    const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    if (page >= totalPages) page = 0;
    const start = page * PAGE_SIZE;
    const slice = list.slice(start, start + PAGE_SIZE);
    const cfg = get_isekai_config();
    const isEnabled = activePack ? cfg.enabled_packs.includes(activePack.id) : false;
    const activeTierMeta = selectedTier > 0 ? tiers.find((t) => t.tier === selectedTier) : null;
    const stateFilterLabel =
      stateFilter === 1 ? '仅可召唤' : stateFilter === 2 ? '仅已在场' : '全部状态';
    const headerTitle = activePack ? activePack.name : '跨 IP 全图鉴总览';

    with_deferred_flush(() => {
      try {
        emit_generic_subpage_ui({
          subpage: 'isekai-roster',
          title: `异界名册 / ${headerTitle}`,
          bannerCrest: MONSTER_CRESTS.hero_roster,
          quickActions: [{ acc: 999, label: '返回列表', isExit: true }],
        });
      } catch (err) {
        log_caught_error('page/page-isekai-roster:pack_ui', err);
      }
      era.drawLine({ isSolid: true });

      // 按注册顺序分行；页签号不随换行重排。
      print_grid([
        {
          acc: ALL_PACKS_ACC,
          label: `全部 IP (${packs.reduce((s, p) => s + (p.characters || []).length, 0)})`,
          active: !activePack,
        },
        ...packs.map((p, i) => ({
          acc: FIRST_PACK_ACC + i,
          label: `${p.name.split('（')[0]} (${(p.characters || []).length})`,
          active: activePackId === p.id,
        })),
      ]);
      era.drawLine();

      if (activePack) {
        era.print(
          `【${activePack.name}】${activePack.description || ''}（${isEnabled ? '已纳入自然混入池' : '仅可手动定向召唤'} | 命中 ${list.length} 名 | 第 ${page + 1}/${totalPages} 页）`,
        );
      } else {
        era.print(
          `【跨 IP 全图鉴总览】已注册 ${packs.length} 个 IP 卡包，当前共命中 ${list.length} 名角色（第 ${page + 1}/${totalPages} 页）。`,
        );
      }

      // 5 档战力筛选条 + 状态筛选（两行紧凑排版）
      const tierColsRow1 = [
        {
          type: 'button',
          accelerator: 800,
          content: `${selectedTier === 0 ? '> ' : ''}全档级 (${allList.length})`,
          config: { width: 6, color: selectedTier === 0 ? '#2ee6c5' : undefined },
        },
      ];
      const tierColsRow2 = [];
      for (const tm of tiers) {
        const cnt = allList.filter((c) => (c.tier || 3) === tm.tier).length;
        const shortLabel = tm.label.replace(/^[一二三四五]阶\s*\/\s*/, '');
        const btn = {
          type: 'button',
          accelerator: 800 + tm.tier,
          content: `${selectedTier === tm.tier ? '>' : ''}${shortLabel}(${cnt})`,
          config: {
            width: tm.tier <= 3 ? 6 : 8,
            title: `T${tm.tier} · ${tm.label}（${cnt} 名）`,
            color: selectedTier === tm.tier ? '#2ee6c5' : undefined,
            disabled: cnt === 0,
          },
        };
        if (tm.tier <= 3) {
          tierColsRow1.push(btn);
        } else {
          tierColsRow2.push(btn);
        }
      }
      tierColsRow2.push({
        type: 'button',
        accelerator: 810,
        content: `状态：${stateFilterLabel}`,
        config: { width: 8 },
      });
      era.printMultiColumns(tierColsRow1);
      era.printMultiColumns(tierColsRow2);
      era.printMultiColumns([
        ...FILTERS.map(f => {
          const label = selected.has(f) ? f.name(selected.get(f)) : '不限';
          return button(f.acc, `${f.label}：${label}`, f.acc === 811 ? 6 : 7, selected.has(f));
        }),
        button(814, '重置筛选', 4),
      ]);

      if (activeTierMeta && activeTierMeta.desc) {
        era.print(
          `  【${activeTierMeta.label}】LV+${activeTierMeta.lvBonus} / 攻防×${activeTierMeta.statMult.toFixed(2)} / 体气×${activeTierMeta.hpMult.toFixed(2)} / 消耗 ${activeTierMeta.goldCost}G 或 ${activeTierMeta.essenceCost}精粹：${activeTierMeta.desc}`,
        );
      }
      era.drawLine();

      if (slice.length === 0) {
        era.print('  当前筛选条件下暂无符合角色。');
      } else {
        for (let i = 0; i < slice.length; i += 1) {
          const ch = slice[i];
          const idx = start + i;
          const pName = PERSONALITY_NAMES[ch.personality] || `性格#${ch.personality}`;
          const inCastle = is_isekai_in_castle(ch.key);
          const stateTag = inCastle ? '[在场]' : '[可召]';
          const originTag = activePack ? '' : `${ch.origin}·`;
          const tier = get_isekai_tier_config(ch);
          const kwText = get_ex_talent_labels(ch, '/');
          // 名册行是不可换行的按钮；长称号、性格和档级全名保留在提示与详情卡。
          era.printButton(
            `${stateTag} ${originTag}T${tier.tier} ${ch.name}（${get_race_job_label(ch)}）${kwText}`,
            list_acc(idx + 1),
            { title: `${ch.title} | ${pName} | ${tier.label} | 战斗词条：${kwText}` },
          );
        }
      }
      era.drawLine({ isSolid: true });

      const footerCols = [];
      if (totalPages > 1) {
        footerCols.push({
          type: 'button',
          accelerator: 900,
          content: '上一页',
          config: { width: 5 },
        });
        footerCols.push({
          type: 'text',
          content: `第 ${page + 1} / ${totalPages} 页`,
          config: { width: 6, align: 'center' },
        });
        footerCols.push({
          type: 'button',
          accelerator: 901,
          content: '下一页',
          config: { width: 5 },
        });
        footerCols.push({
          type: 'button',
          accelerator: 999,
          content: '返回总控台',
          config: { width: 8, align: 'right' },
        });
      } else {
        footerCols.push({
          type: 'button',
          accelerator: 999,
          content: '返回总控台',
          config: { width: 24 },
        });
      }
      era.printMultiColumns(footerCols);
    });

    const res = await era.input();
    if (res === 999) return;
    if (res === ALL_PACKS_ACC) {
      activePackId = '__ALL__';
      page = 0;
      continue;
    }
    if (res >= FIRST_PACK_ACC && res < FIRST_PACK_ACC + packs.length) {
      activePackId = packs[res - FIRST_PACK_ACC].id;
      page = 0;
      continue;
    }
    if (res === 800) {
      selectedTier = 0;
      page = 0;
      continue;
    }
    if (res >= 801 && res <= 805) {
      selectedTier = res - 800;
      page = 0;
      continue;
    }
    if (res === 810) {
      stateFilter = (stateFilter + 1) % 3;
      page = 0;
      continue;
    }
    const filter = FILTERS.find(f => f.acc === res);
    if (filter) {
      const current = selected.get(filter);
      const value = await choose_filter(filter, allList, current);
      if (value !== current) {
        if (value === undefined) selected.delete(filter);
        else selected.set(filter, value);
        page = 0;
      }
      continue;
    }
    if (res === 814) {
      selected.clear();
      selectedTier = 0;
      stateFilter = 0;
      page = 0;
      continue;
    }
    if (totalPages > 1 && res === 900) {
      page = (page + totalPages - 1) % totalPages;
      continue;
    }
    if (totalPages > 1 && res === 901) {
      page = (page + 1) % totalPages;
      continue;
    }
    const chosen = slice.find((_, i) => list_acc(start + i + 1) === res);
    if (chosen) await isekai_character_detail_menu(chosen, rand);
  }
}

/**
 * 异界勇者名册总控台：开关自然混入概率、多 IP 包启停总览条、进入各包浏览与定向召唤。
 * @param {(n: number) => number} [rand]
 */
async function isekai_roster_menu(rand) {
  for (;;) {
    await change_screen();
    const cfg = get_isekai_config();
    const packs = get_all_packs();
    const gold = era_flag.money || 0;
    const essence = get_succubus_essence();
    const summonedThisHalf = has_summoned_isekai_this_half_day();
    const totalChars = packs.reduce((s, p) => s + (p.characters || []).length, 0);
    const totalInCastle = packs.reduce(
      (s, p) => s + (p.characters || []).filter((c) => is_isekai_in_castle(c.key)).length,
      0,
    );
    const allEnabled =
      packs.length > 0 && packs.every((p) => cfg.enabled_packs.includes(p.id));

    with_deferred_flush(() => {
      try {
        emit_generic_subpage_ui({
          subpage: 'isekai-roster',
          title: '异界勇者名册',
          bannerCrest: MONSTER_CRESTS.hero_roster,
          quickActions: [{ acc: 999, label: '返回', isExit: true }],
        });
      } catch (err) {
        log_caught_error('page/page-isekai-roster:main_ui', err);
      }
      era.drawLine({ isSolid: true });
      era.print([
        { content: '◆ 异界勇者名册总控台', color: '#2ee6c5', fontWeight: 'bold' },
        {
          content: ` | 已注册 ${packs.length} 个 IP 包（共 ${totalChars} 名 / 城内已召唤 ${totalInCastle} 名）`,
        },
      ]);
      era.print(
        `  所持金：${gold} G | 淫魔精粹：${essence} 枚 | 本半日定向召唤：${summonedThisHalf ? '已使用（下个半日重置）' : '可用（每半日限 1 次）'}`,
      );
      era.drawLine();

      const rateLabel = cfg.rate > 0 ? `${cfg.rate}%` : '关闭 (0%)';
      const virginLabel = cfg.all_virgin ? '开启（强制处女）' : '关闭（原设共识）';
      era.printMultiColumns([
        {
          type: 'button',
          accelerator: 10,
          content: `自然混入概率：${rateLabel}`,
          config: { width: 8 },
        },
        {
          type: 'button',
          accelerator: 11,
          content: `全员处女：${virginLabel}`,
          config: { width: 9 },
        },
        {
          type: 'button',
          accelerator: 12,
          content: allEnabled ? '一键停用全部 IP 混入' : '一键启用全部 IP 混入',
          config: { width: 7, disabled: packs.length === 0 },
        },
      ]);
      era.drawLine();

      if (packs.length === 0) {
        era.print('当前暂无已注册的异界勇者预设包。');
      } else {
        era.printButton(`跨 IP 全图鉴总览（${totalChars} 名角色同屏筛选与定向召唤）`, ALL_PACKS_ACC);
        era.drawLine();
        for (let i = 0; i < packs.length; i += 1) {
          const p = packs[i];
          const chars = p.characters || [];
          const inCount = chars.filter((c) => is_isekai_in_castle(c.key)).length;
          const enabled = cfg.enabled_packs.includes(p.id);
          const tierSummary = get_tier_summary_text(chars);
          era.printMultiColumns([
            {
              type: 'text',
              content: `[${enabled ? '混入中' : '仅手召'}] ${p.name}（${chars.length} 名 / 在场 ${inCount} | ${tierSummary}）`,
              config: { width: 14, color: enabled ? '#2ee6c5' : undefined },
            },
            {
              type: 'button',
              accelerator: list_acc(100 + i),
              content: enabled ? '停用混入' : '启用混入',
              config: { width: 4 },
            },
            {
              type: 'button',
              accelerator: FIRST_PACK_ACC + i,
              content: '进入名册',
              config: { width: 6 },
            },
          ]);
        }
      }
      era.drawLine({ isSolid: true });
      era.printButton('返回', 999);
    });

    const res = await era.input();
    if (res === 999) return 0;
    if (res === 10) {
      cycle_isekai_rate();
      await save_global_safe();
      continue;
    }
    if (res === 11) {
      toggle_isekai_all_virgin();
      await save_global_safe();
      continue;
    }
    if (res === 12) {
      set_isekai_enabled_packs(allEnabled ? [] : packs.map((p) => p.id));
      await save_global_safe();
      continue;
    }
    if (res === ALL_PACKS_ACC) {
      await isekai_pack_detail_menu(null, rand);
      continue;
    }
    const toggle = packs.find((_, i) => list_acc(100 + i) === res);
    if (toggle) {
      toggle_isekai_pack(toggle.id);
      await save_global_safe();
      continue;
    }
    if (res >= FIRST_PACK_ACC && res < FIRST_PACK_ACC + packs.length) {
      await isekai_pack_detail_menu(packs[res - FIRST_PACK_ACC], rand);
    }
  }
}

module.exports = {
  isekai_roster_menu,
  isekai_pack_detail_menu,
  isekai_character_detail_menu,
  isekai_config_status_text,
};
