/**
 * @file 魔王的功勋录 · 实绩墙与全收集图鉴（2026-10-24 P3；2026-11-29 升级现代双域页签）。
 * 主菜单 [996] 进入。
 *
 * 现代壳模式下通过 `emit_achievement_stage_ui` 一次性下发只读全量成就与 6 大图鉴载荷，
 * 页签切换、档位筛选、已收集/尚缺过滤与搜索全部在前端零延迟完成；
 * 经典模式保留既有铜/银/金/虹四档分页（每页 18 条，满足 `_dev/smoke-050.cjs` 单屏行数预算）。
 * [900] 上一页、[901] 下一页、[902] 万界回想屋（已解锁时）、[999] 合上。
 * 打开时重算一遍判定（eraAV 双保险的另一半），不推进时间。
 */
'use strict';

const era = require('#/era-electron');
const { emit_achievement_stage_ui } = require('#/utils/subpage-ui-payload');
const { build_achievement_stage_payload } = require('#/utils/achievement-ui-payload');
const { log_caught_error } = require('#/utils/safe-catch');
const era_flag = require('#/era-utils/era-flag');
const { change_screen } = require('#/page/components/screen-change');
const ach = require('#/system/achievement-bus');
const { with_deferred_flush } = require('#/utils/text-style');

const RETURN_ACC = 999;
const PREV_ACC = 900;
const NEXT_ACC = 901;
const CHRONICLE_ACC = 902;

/**
 * 每页实绩条数。页眉约占 8 行、按钮 1 行，18 条正好落在「fontSize 24 一屏约 30 行」
 * 的预算内（`_dev/smoke-050.cjs` 会量这个数，超过 30 就红）。
 */
const ITEMS_PER_PAGE = 18;

const TIERS = [
  { tier: 1, head: '铜 / 流程纪念（魔玉 +1）' },
  { tier: 2, head: '银 / 努力（魔玉 +2）' },
  { tier: 3, head: '金 / 挑战（魔玉 +3）' },
  { tier: 4, head: '虹 / 传说（魔玉 +5）' },
];

/**
 * 拍平成「一屏一页」的页表：档内再按 ITEMS_PER_PAGE 切，档名带「（2）」这样的续页号。
 * @returns {Array<{head: string, items: object[]}>}
 */
function build_pages() {
  const pages = [];
  for (const t of TIERS) {
    const items = ach.ACHIEVEMENTS.filter((e) => e.tier === t.tier);
    if (items.length === 0) continue;
    const chunks = Math.ceil(items.length / ITEMS_PER_PAGE);
    for (let i = 0; i < items.length; i += ITEMS_PER_PAGE) {
      pages.push({
        head: chunks > 1 ? `${t.head}（${i / ITEMS_PER_PAGE + 1}/${chunks}）` : t.head,
        items: items.slice(i, i + ITEMS_PER_PAGE),
      });
    }
  }
  return pages;
}

/**
 * 画一页（经典文本模式回落）。
 * @param {Array} pages build_pages 的结果
 * @param {number} index 当前页
 */
function draw_page(pages, index) {
  era.drawLine({ isSolid: true });
  era.print(`魔王成就墙（${index + 1}/${pages.length} 页）`);
  era.drawLine();
  era.print(`永久魔玉：${ach.jade()} 枚（仅新买断扣除；继承与招募共用每轮重置的预算）`);
  const c = ach.counts;
  era.print(
    `图鉴：名鉴 ${c.codex_lit()}/${ach.ROSTER.length}　异闻勇者 ${c.ee_hero_recruited()}/${c.ee_hero_total()}（遇 ${c.ee_hero_seen()}）　` +
      `指令 ${c.cmd_lit()}/${c.cmd_total()}　结局 ${c.ends_lit()}/${Object.keys(ach.ENDS).length}　魔物 ${c.mon_lit()}/${c.mon_total()}　素质 ${c.tals_lit()}/${ach.TALS_TARGET}`,
  );
  let done = 0;
  for (const entry of ach.ACHIEVEMENTS) {
    if (ach.achieved(entry.id)) done += 1;
  }
  era.print(`成就：${done}/${ach.ACHIEVEMENTS.length}`);
  era.drawLine();
  const page = pages[index];
  era.print(page.head);
  for (const entry of page.items) {
    const is_done = ach.achieved(entry.id);
    if (entry.id === 20) {
      // 造型王实绩专属进度追踪
      const museum_cnt = era.get('flag:84') || 0;
      const day = era_flag.day_count;
      let track_info = '';
      if (is_done) {
        track_info = `【已达成：累计展出 ${museum_cnt} 件展品】`;
      } else if (day < 60) {
        track_info = `【实时追踪：已展出 ${museum_cnt}/20 件，尚缺 ${Math.max(0, 20 - museum_cnt)} 件 | 剩余 ${60 - day} 天】`;
      } else {
        track_info = `【实时追踪：已展出 ${museum_cnt}/20 件 | 已过第 ${day} 天限期，可在二周目挑战】`;
      }
      era.print(`${is_done ? '√' : '×'} ${entry.title}：${entry.desc} ${track_info}`);
    } else {
      era.print(`${is_done ? '√' : '×'} ${entry.title}：${entry.desc}`);
    }
  }
  era.drawLine();
  era.printButton('上一页', PREV_ACC, {
    title: '翻至成就墙上一页（共铜/银/金/虹四档，循环翻页）。',
  });
  era.printButton('下一页', NEXT_ACC, {
    title: '翻至成就墙下一页（浏览后续成就与解锁条件）。',
  });
  if (require('#/page/page-chronicle').is_chronicle_unlocked()) {
    era.printButton('万界回想屋', CHRONICLE_ACC, {
      title: '进入万界回想屋，重温结局、远征首领觉醒、日常群像与魔裔家谱。',
    });
  }
  era.printButton('合上', RETURN_ACC, {
    title: '合上魔王成就墙并返回上一级界面。',
  });
}

async function achievement_menu() {
  // 开页重算（判定达成即自动发放；发放行会随重绘消失，故先算后绘）
  await ach.check_achievements();
  const pages = build_pages();
  let page = 0;
  for (;;) {
    await change_screen();
    const chronicleUnlocked = require('#/page/page-chronicle').is_chronicle_unlocked();
    with_deferred_flush(() => {
      draw_page(pages, page);
      try {
        emit_achievement_stage_ui(
          build_achievement_stage_payload({ chronicleUnlocked }),
        );
      } catch (err) {
        log_caught_error('page/page-achievement:ui', err);
      }
    });
    const result = await era.input();
    if (result === RETURN_ACC) {
      return;
    }
    if (result === PREV_ACC) {
      page = (page + pages.length - 1) % pages.length;
    } else if (result === NEXT_ACC) {
      page = (page + 1) % pages.length;
    } else if (result === CHRONICLE_ACC && chronicleUnlocked) {
      await require('#/page/page-chronicle').run_chronicle_menu();
      await ach.check_achievements();
    }
  }
}

module.exports = { achievement_menu, build_pages, ITEMS_PER_PAGE };
