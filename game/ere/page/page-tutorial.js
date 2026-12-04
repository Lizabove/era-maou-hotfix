/**
 * @file 《魔王上任指南》：目录 → 一章一页。只读，不推进时间、不写存档。
 */
'use strict';

const era = require('#/era-electron');
const { emit_generic_subpage_ui } = require('#/utils/subpage-ui-payload');
const { log_caught_error } = require('#/utils/safe-catch');
const era_flag = require('#/era-utils/era-flag');
const { change_screen } = require('#/page/components/screen-change');
// 【悬赏 2026-10-24 P1】事件上报
const { quest_report_tutorial } = require('#/system/quest-bus');
const { CHAPTERS, NARRATOR } = require('#/data/help-topic-catalog');

const RETURN_ACC = 999;
/** 教程已读章位掩码（flag:506，悬赏「通读全书」同源） */
const TUTO_MASK_FLAG = 506;
/** 全部章节已读位掩码（随 CHAPTERS.length 动态计算，15章为 0x7fff） */
const FULL_TUTO_MASK = (1 << CHAPTERS.length) - 1;
/** 每章首次读完的工钱（0.5.0 拍板 F：给钱不给魔玉） */
const CHAPTER_REWARD = 500;

/** 页眉 */
function heading(title) {
  era.drawLine({ isSolid: true });
  era.print(`${NARRATOR.name} / ${title}`);
  era.drawLine();
}

/** 目录：书先自报家门，然后列全部章节 */
function draw_index() {
  heading('目录');
  for (const line of NARRATOR.intro) {
    era.print(line);
  }
  era.print('　　　　　　　　　　　　露露姆　记');
  era.drawLine();
  const read_mask = era.get(`flag:${TUTO_MASK_FLAG}`) || 0;
  let read_count = 0;
  CHAPTERS.forEach((chapter, index) => {
    const is_read = ((read_mask >> index) & 1) === 1;
    if (is_read) read_count += 1;
    const label = is_read ? `[✓已读] ${chapter.title}` : chapter.title;
    era.printButton(label, index + 1, { title: chapter.summary });
  });
  era.print(
    `　（当前已读：${read_count} / ${CHAPTERS.length} 章，每章首读可领 ${CHAPTER_REWARD} G，全十五章共 ${CHAPTERS.length * CHAPTER_REWARD} G）`,
    { color: '#9aa0a6' },
  );
  era.drawLine();
  era.print(NARRATOR.footer);
  if (((era.get(`flag:${TUTO_MASK_FLAG}`) || 0) & FULL_TUTO_MASK) !== FULL_TUTO_MASK) {
    era.printButton('一键通读全书并领取剩余章节零花钱', 990, {
      title: `将《魔王调教典》尚未阅读的章节一键标为已读，并当场领取每章 ${CHAPTER_REWARD} G 的读典零花钱。`,
    });
  }
  era.printButton('合上', RETURN_ACC, { title: '合上《魔王调教典》返回据点主菜单。' });
}

/**
 * 章页：**一句一按**（0.5.0 需求 5，照 eraTW 的 DQPRINT：点一下出一句，不堆墙）。
 * 读完按 999 回目录。
 */
const { annotate_tutorial_line } = require('#/data/tutorial/tutorial-hover');

async function draw_chapter(chapter) {
  heading(chapter.title);
  era.print(`「${chapter.summary}」`);
  era.drawLine();
  for (const line of chapter.lines) {
    if (line === '') {
      era.println();
      continue;
    }
    // 富文本：print 收 span 数组（带 title 即悬停）；旧版的调试开关线上不存在，故无条件注记。
    const spans = annotate_tutorial_line(line);
    era.print(spans);
    await era.waitAnyKey(); // 一句一停：玩家按一下才出下一句
  }
  era.drawLine();
  if (chapter.hint) {
    era.print(`　（${chapter.hint}）`, { color: '#9aa0a6' });
  }
  era.printButton('回到目录', RETURN_ACC, { title: '返回《魔王调教典》章节目录。' });
}

async function tutorial_menu() {
  let chapter;
  let chapter_index = -1;
  let fresh_chapter = false; // 本章是不是第一次读（决定发不发工钱）
  for (;;) {
    await change_screen();
    try {
      emit_generic_subpage_ui({ subpage: 'tutorial', title: '魔王调教典', includeGold: false, quickActions: [{ acc: 999, label: chapter ? '回到目录' : '返回据点', isExit: true }] });
    } catch (err) {
      log_caught_error('page/page-tutorial:ui', err);
    }
    if (chapter) {
      await draw_chapter(chapter);
    } else {
      draw_index();
    }
    const result = await era.input();
    if (!chapter) {
      if (result === RETURN_ACC) {
        return;
      }
      if (result === 990) {
        const mask = era.get(`flag:${TUTO_MASK_FLAG}`) || 0;
        let unread = 0;
        for (let i = 0; i < CHAPTERS.length; i += 1) {
          if (((mask >> i) & 1) === 0) unread += 1;
        }
        if (unread > 0) {
          const gain = unread * CHAPTER_REWARD;
          era_flag.money = (era_flag.money || 0) + gain;
          era.set(`flag:${TUTO_MASK_FLAG}`, FULL_TUTO_MASK);
          for (let i = 0; i < CHAPTERS.length; i += 1) {
            await quest_report_tutorial(i);
          }
          await era.printAndWait(
            `「哇♪ 魔王大人一口气把十五章《魔王调教典》全翻完啦！剩余 ${unread} 章的零花钱共 ${gain} G 露露姆全给您塞进金库啰❤」`,
          );
        }
        continue;
      }
      if (Number.isInteger(result) && result >= 1 && result <= CHAPTERS.length) {
        chapter = CHAPTERS[result - 1];
        chapter_index = result - 1;
        const mask = era.get(`flag:${TUTO_MASK_FLAG}`) || 0;
        fresh_chapter = ((mask >> chapter_index) & 1) === 0;
      }
    } else if (result === RETURN_ACC) {
      // 【悬赏】读完一章按返回时先直接置位 flag:506 再上报，确保掩码可靠落盘
      if (chapter_index >= 0) {
        const cur_mask = era.get(`flag:${TUTO_MASK_FLAG}`) || 0;
        era.set(`flag:${TUTO_MASK_FLAG}`, cur_mask | (1 << chapter_index));
        await quest_report_tutorial(chapter_index);
      }
      // 【0.5.0 需求 5】首读一章给工钱（露露姆的口吻；只发一次，不刷）
      if (fresh_chapter) {
        era_flag.money = (era_flag.money || 0) + CHAPTER_REWARD;
        era.print(
          `「嘿嘿，魔王大人认真读完这一章啦♪ 这是露露姆替您备好的 ${CHAPTER_REWARD} 点零花钱，快收进口袋里吧❤」`,
        );
        await era.waitAnyKey();
        fresh_chapter = false;
      }
      chapter = undefined;
      chapter_index = -1;
    }
  }
}

module.exports = { tutorial_menu };