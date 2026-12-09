/**
 * @file 异界勇者名册管理与定向召唤页面（page-isekai-roster.js，2026-11-19）。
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
const { PERSONALITY_NAMES } = require('#/data/isekai-rosters/schema');
const {
  SUMMON_GOLD_COST,
  SUMMON_ESSENCE_COST,
  cycle_isekai_rate,
  find_isekai_cid,
  get_isekai_config,
  is_isekai_in_castle,
  summon_isekai_hero,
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

function get_race_job_label(preset) {
  const raceName = get_look_info_race(preset.race);
  const jobName = era.get(`talentname:${preset.job}`) || `职阶#${preset.job}`;
  return `${raceName} / ${jobName}`;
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
        { content: `◆ ${preset.name}（${preset.callname}）`, color: '#ffd787', fontWeight: 'bold' },
        { content: ` | 来自【${preset.origin}】 ｜ ${preset.title}` },
      ]);
      era.print(
        `  性别：${preset.sex === 'male' ? '男' : preset.sex === 'futa' ? '扶她' : '女'} ｜ ${get_race_job_label(preset)} | 口上性格：${pName}`,
      );
      era.print(
        `  体格：年龄 ${app.age ?? 18} | 身高 ${((app.height || 1580) / 10).toFixed(1)}cm | 三围 B${Math.trunc((app.b || 820) / 10)}/W${Math.trunc((app.w || 560) / 10)}/H${Math.trunc((app.h || 830) / 10)}（${bustLabel}）`,
      );
      era.print(`  初始服装编号：${clothName} | 素质：${get_talent_labels(preset)}`);
      const enterLine = (preset.hooks && preset.hooks.enter) || preset.intro_line;
      if (enterLine) {
        era.print(`  初见风味台词：${enterLine}`);
      }
      era.drawLine();
      if (inCastleCid > 0) {
        era.print(`  当前状态：【已在场】（城内编号 NO.${inCastleCid}，同档不可重复召唤）`);
      } else {
        era.print(`  当前持有：所持金 ${gold} G | 淫魔精粹 ${essence} 枚`);
        era.printButton(
          `定向召唤至迷宫 1F（消耗 ${SUMMON_GOLD_COST} G）`,
          1,
          gold < SUMMON_GOLD_COST ? { disabled: true } : undefined,
        );
        era.printButton(
          `定向召唤至迷宫 1F（消耗 ${SUMMON_ESSENCE_COST} 枚淫魔精粹）`,
          2,
          essence < SUMMON_ESSENCE_COST ? { disabled: true } : undefined,
        );
      }
      era.drawLine({ isSolid: true });
      era.printButton('返回名册', 999);
    });

    const res = await era.input();
    if (res === 999) return;
    if (inCastleCid > 0) continue;

    if (res === 1 || res === 2) {
      if (res === 1 && (era_flag.money || 0) < SUMMON_GOLD_COST) {
        era.print(`所持金不足 ${SUMMON_GOLD_COST} G，无法完成召唤仪式。`);
        await era.waitAnyKey();
        continue;
      }
      if (res === 2 && get_succubus_essence() < SUMMON_ESSENCE_COST) {
        era.print(`淫魔精粹不足 ${SUMMON_ESSENCE_COST} 枚，无法撕开异界裂隙。`);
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
        era_flag.money = (era_flag.money || 0) - SUMMON_GOLD_COST;
        era_exflag.legit_money = (era_exflag.legit_money || 0) - SUMMON_GOLD_COST;
      } else {
        add_succubus_essence(-SUMMON_ESSENCE_COST);
      }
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
 * 浏览单个 IP 包内的全部角色并支持翻页与点菜。
 * @param {object} pack
 * @param {(n: number) => number} [rand]
 */
async function isekai_pack_detail_menu(pack, rand) {
  if (!pack) return;
  const list = pack.characters || [];
  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  let page = 0;

  for (;;) {
    await change_screen();
    const start = page * PAGE_SIZE;
    const slice = list.slice(start, start + PAGE_SIZE);
    const cfg = get_isekai_config();
    const isEnabled = cfg.enabled_packs.includes(pack.id);

    with_deferred_flush(() => {
      try {
        emit_generic_subpage_ui({
          subpage: 'isekai-roster',
          title: `异界名册 / ${pack.name}`,
          bannerCrest: MONSTER_CRESTS.hero_roster,
          quickActions: [{ acc: 999, label: '返回列表', isExit: true }],
        });
      } catch (err) {
        log_caught_error('page/page-isekai-roster:pack_ui', err);
      }
      era.drawLine({ isSolid: true });
      era.print(
        `【${pack.name}】 / ${pack.description || ''}（${isEnabled ? '已纳入自然混入池' : '仅可手动定向召唤'}|第 ${page + 1}/${totalPages} 页）`,
      );
      era.drawLine();
      for (let i = 0; i < slice.length; i += 1) {
        const ch = slice[i];
        const idx = start + i;
        const pName = PERSONALITY_NAMES[ch.personality] || `性格#${ch.personality}`;
        const inCastle = is_isekai_in_castle(ch.key);
        const stateTag = inCastle ? '[已在场]' : '[可召唤]';
        era.printButton(
          `${stateTag} ${ch.name} / ${ch.title}（${pName} / ${get_race_job_label(ch)}）`,
          idx + 1,
        );
      }
      era.drawLine({ isSolid: true });
      if (totalPages > 1) {
        era.printButton('上一页', 900);
        era.printButton('下一页', 901);
      }
      era.printButton('返回列表', 999);
    });

    const res = await era.input();
    if (res === 999) return;
    if (totalPages > 1 && res === 900) {
      page = (page + totalPages - 1) % totalPages;
      continue;
    }
    if (totalPages > 1 && res === 901) {
      page = (page + 1) % totalPages;
      continue;
    }
    if (res >= 1 && res <= list.length) {
      await isekai_character_detail_menu(list[res - 1], rand);
    }
  }
}

/**
 * 异界勇者名册总控台：开关自然混入概率、勾选 IP 预设包、进入各包浏览与定向召唤。
 * @param {(n: number) => number} [rand]
 */
async function isekai_roster_menu(rand) {
  for (;;) {
    await change_screen();
    const cfg = get_isekai_config();
    const packs = get_all_packs();
    const gold = era_flag.money || 0;
    const essence = get_succubus_essence();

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
      era.print('【异界勇者名册】（多 IP 插件式卡包 / 默认关闭防串戏）');
      era.print(
        `  所持金：${gold} G | 淫魔精粹：${essence} 枚 | 单次定向召唤：${SUMMON_GOLD_COST} G 或 ${SUMMON_ESSENCE_COST} 枚精粹`,
      );
      era.drawLine();
      const rateLabel = cfg.rate > 0 ? `${cfg.rate}%` : '关闭 (0%)';
      era.printButton(
        `自然来袭混入概率：${rateLabel}（点击切换：关闭 / 15% / 30% / 50% / 100%）`,
        10,
      );
      const virginLabel = cfg.all_virgin
        ? '开启（登场强制处女）'
        : '关闭（遵从三作原设共识）';
      era.printButton(
        `异界勇者全员处女模式：${virginLabel}`,
        11,
      );
      era.drawLine();
      if (packs.length === 0) {
        era.print('当前暂无已注册的异界勇者预设包。');
      } else {
        for (let i = 0; i < packs.length; i += 1) {
          const p = packs[i];
          const chars = p.characters || [];
          const inCount = chars.filter((c) => is_isekai_in_castle(c.key)).length;
          const enabled = cfg.enabled_packs.includes(p.id);
          era.printButton(
            `[${enabled ? '已启用' : '未启用'}] 开关【${p.name}】（收录 ${chars.length} 名 / 当前在场 ${inCount} 名）`,
            100 + i,
          );
          era.printButton(`浏览【${p.name}】名册与定向召唤`, 200 + i);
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
    if (res >= 100 && res < 100 + packs.length) {
      toggle_isekai_pack(packs[res - 100].id);
      await save_global_safe();
      continue;
    }
    if (res >= 200 && res < 200 + packs.length) {
      await isekai_pack_detail_menu(packs[res - 200], rand);
    }
  }
}

module.exports = {
  isekai_roster_menu,
  isekai_pack_detail_menu,
  isekai_character_detail_menu,
  isekai_config_status_text,
};
