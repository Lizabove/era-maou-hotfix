/**
 * @file 悬赏告示板与魔王霸业主线（2026-10-24 P1；v0.6.4 双轨重构：常驻主线任务 + 66条多维奖励三选一支线悬赏）。主菜单 [997]。
 *
 * 上半屏：常驻展示【👑 魔王霸业 · 当前主线进程任务】（无需接取、无法取消，达成即自动结算发放 金币 + 威望/勋章 + 炼金工坊素材/秘宝）。
 * 下半屏：展示【📜 魔界议会 · 三选一支线悬赏】（[1][2][3] 点选接单；[990] 换一批；[999] 返回）。
 */
'use strict';

const era = require('#/era-electron');
const { emit_quest_stage_ui } = require('#/utils/subpage-ui-payload');
const { log_caught_error } = require('#/utils/safe-catch');
const { change_screen } = require('#/page/components/screen-change');
const {
  has_human_quest_unlimited,
} = require('#/system/stronghold/realm-governance');
const {
  MAIN_QUESTS,
  QUESTS,
  GRADUATE_AT,
  max_rerolls,
  quest_of,
  active_id,
  remaining,
  graduated,
  ensure_board,
  format_reward_summary,
  get_current_main_quest,
  get_lifetime_earned_pts,
  get_main_quest_stage,
  get_quest_prerequisite_status,
  trap_installed_count,
  quest_pick,
  quest_abandon,
  quest_reroll,
  rerolls_left,
  quest_state_daily,
} = require('#/system/quest-bus');

const RETURN_ACC = 999;
const REROLL_ACC = 990;

const flag = (id) => era.get(`flag:${id}`) || 0;

/** 赏格文案（支持 金币 + 威望 + 勋章 + 炼金素材 + 道具 多维展示） */
function reward_text(q) {
  return format_reward_summary(q ? q.reward : null);
}

/** 进度文案（事件计数 / 套集掩码 / 状态类） */
function progress_text(q) {
  const p = flag(504);
  if (q.cond.kind === 'cmd_set') {
    const used = q.cond.ids.filter((_, i) => (p >> i) & 1).length;
    return `进度 ${used}/${q.cond.ids.length}`;
  }
  if (q.cond.kind === 'event' && q.cond.count > 1) {
    return `进度 ${p}/${q.cond.count}`;
  }
  return '';
}

function draw_heading() {
  era.drawLine({ isSolid: true });
  era.print([
    {
      content: '魔王霸业主线 & 魔界议会悬赏告示',
      color: '#ffd700',
      fontWeight: 'bold',
    },
  ]);
  era.drawLine();
}

function draw_main_quest_section() {
  const stage = get_main_quest_stage();
  const total = MAIN_QUESTS.length;
  const mq = get_current_main_quest();
  if (!mq) {
    era.print([
      {
        content: ` ▌【魔王霸业 / 主线进程】（已完成 ${total}/${total} 章 / 霸业大成！）`,
        color: '#ffd700',
        fontWeight: 'bold',
      },
    ]);
    era.print([
      {
        content:
          '　　★ 您已圆满达成全部十二章魔王霸业主线目标，诸界尽归魔王麾下！',
        color: '#66ff99',
      },
    ]);
    era.drawLine();
    return;
  }
  era.print([
    {
      content: ` ▌【魔王霸业 / 当前主线（第 ${stage + 1}/${total} 章|常驻生效 / 无需接取 / 无法取消）】`,
      color: '#ffd700',
      fontWeight: 'bold',
    },
  ]);
  era.print([
    { content: `　　◆ ${mq.title}`, color: '#7ec8ff', fontWeight: 'bold' },
    { content: ' —— 目标：', color: '#b0bec5' },
    { content: `${mq.goal}`, color: '#ffb366', fontWeight: 'bold' },
  ]);
  era.print([
    { content: '　　◆ 达成奖励：', color: '#b0bec5' },
    { content: `${format_reward_summary(mq.reward)}`, color: '#66ff99', fontWeight: 'bold' },
  ]);
  if (stage === 2) {
    era.print([
      { content: `　　◆ 当前进度：已装陷阱 ${trap_installed_count()}/3 处 | 累计获得 ${get_lifetime_earned_pts()}/20,000 G`, color: '#88ff88' },
    ]);
  }
  era.print([
    { content: `　　└ 纪事：${mq.desc}`, color: '#b0bec5' },
  ]);
  era.drawLine();
}

function draw_page() {
  draw_heading();
  draw_main_quest_section();
  if (graduated()) {
    era.print([
      {
        content: ` ▌【魔界议会 / 三选一支线悬赏】告示板已收起（已圆满完成 ${GRADUATE_AT} 单支线悬赏）。`,
        color: '#66ff99',
      },
    ]);
    era.drawLine();
    era.printButton('离开', RETURN_ACC);
    return;
  }
  const done = flag(505);
  era.print([
    {
      content: ` ▌【魔界议会 / 三选一支线悬赏】`,
      color: '#ffd700',
      fontWeight: 'bold',
    },
    {
      content: `（累计完成：${done}/${GRADUATE_AT} 单|题库共 ${QUESTS.length} 道，奖励含金币/威望/炼金素材/道具）`,
      color: '#b0bec5',
    },
  ]);
  era.drawLine();
  const active = flag(503) - 1;
  if (active >= 0) {
    const q = quest_of(active);
    const prog_str = progress_text(q);
    era.print([
      { content: '当前接下支线：', color: '#b0bec5' },
      { content: `「${q.title}」`, color: '#7ec8ff', fontWeight: 'bold' },
      { content: `（${'★'.repeat(q.star)}）`, color: '#ffd700' },
    ]);
    era.print([
      { content: '目标：', color: '#b0bec5' },
      { content: `${q.goal}`, color: '#ffb366', fontWeight: 'bold' },
      { content: `　${prog_str}`, color: '#66ff99', fontWeight: 'bold' },
    ]);
    era.print([
      { content: '赏格：', color: '#b0bec5' },
      { content: `${reward_text(q)}`, color: '#66ff99', fontWeight: 'bold' },
    ]);
    era.print([
      { content: `委托：${q.desc}`, color: '#b0bec5' },
    ]);
    era.drawLine();
    const unlimited_reroll = has_human_quest_unlimited();
    era.printButton(
      `放弃这单支线，换一批（${unlimited_reroll ? '不限次数·人间界王道教化' : `还可换 ${rerolls_left()} 次`}）`,
      REROLL_ACC,
      { color: '#ffb366' },
    );
    era.printButton('离开', RETURN_ACC);
    return;
  }
  let shown = 0;
  for (let slot = 0; slot < 3; slot += 1) {
    const id = flag(500 + slot) - 1;
    if (id < 0) continue;
    const q = QUESTS[id];
    if (!q) continue;
    shown += 1;
    const left = remaining(id);
    const pre = get_quest_prerequisite_status(q);
    era.printButton(
      `${'★'.repeat(q.star)} ${q.title}${!pre.unlocked ? ' 【暂未解锁】' : ''}`,
      slot + 1,
      {
        color: pre.unlocked ? '#7ec8ff' : '#ffd787',
      },
    );
    era.print([
      { content: `　　${q.goal}`, color: '#ffb366' },
      { content: '｜', color: '#788490' },
      { content: `${reward_text(q)}`, color: '#66ff99', fontWeight: 'bold' },
      ...(left > 1
        ? [
            { content: '｜', color: '#788490' },
            { content: `此单还可接 ${left} 次`, color: '#b0bec5' },
          ]
        : []),
    ]);
    if (!pre.unlocked) {
      era.print([
        {
          content: `　　前置条件：${pre.reason}`,
          color: '#ffaa44',
        },
      ]);
    }
    era.print([{ content: `　　${q.desc}`, color: '#b0bec5' }]);
  }
  if (shown === 0) {
    era.print([{ content: '告示架上暂时没有新的支线悬赏。', color: '#b0bec5' }]);
  }
  era.drawLine();
  const unlimited_reroll_board = has_human_quest_unlimited();
  era.printButton(
    `换一批支线告示（${unlimited_reroll_board ? '不限次数·人间界王道教化' : `还可换 ${rerolls_left()}/${max_rerolls()} 次`}）`,
    REROLL_ACC,
    { color: '#ffb366' },
  );
  era.printButton('离开', RETURN_ACC);
}

function build_quest_stage_data() {
  const stage = get_main_quest_stage();
  const total = MAIN_QUESTS.length;
  const mq = get_current_main_quest();
  let mainQuest;
  if (!mq) {
    mainQuest = {
      completed: true,
      stage: total,
      total,
      title: '诸界尽归魔王麾下',
      goal: '',
      rewardText: '',
      desc: '',
      progressBars: [],
    };
  } else {
    const progressBars = [];
    if (stage === 2) {
      const traps = trap_installed_count();
      const earned = get_lifetime_earned_pts();
      progressBars.push(
        {
          label: '已装陷阱',
          valueText: `${traps} / 3 处`,
          pct: Math.min(100, Math.round((traps * 100) / 3)),
        },
        {
          label: '累计获得资金',
          valueText: `${Number(earned).toLocaleString('en-US')} / 20,000 G`,
          pct: Math.min(100, Math.round((earned * 100) / 20000)),
        },
      );
    }
    mainQuest = {
      completed: false,
      stage,
      total,
      title: mq.title,
      goal: mq.goal,
      rewardText: format_reward_summary(mq.reward),
      desc: mq.desc || '',
      progressBars,
    };
  }

  const isGraduated = graduated();
  const sideDone = flag(505);
  const activeIdx = flag(503) - 1;
  let activeQuest = null;
  const boardQuests = [];

  if (!isGraduated && activeIdx >= 0) {
    const q = quest_of(activeIdx);
    if (q) {
      const pVal = flag(504);
      let progressCur;
      let progressMax = 0;
      if (q.cond.kind === 'cmd_set') {
        progressCur = q.cond.ids.filter((_, i) => (pVal >> i) & 1).length;
        progressMax = q.cond.ids.length;
      } else if (q.cond.kind === 'event' && q.cond.count > 1) {
        progressCur = pVal;
        progressMax = q.cond.count;
      }
      activeQuest = {
        id: activeIdx,
        star: q.star,
        title: q.title,
        goal: q.goal,
        rewardText: reward_text(q),
        desc: q.desc || '',
        progressText: progress_text(q),
        progressCur,
        progressMax,
      };
    }
  } else if (!isGraduated) {
    for (let slot = 0; slot < 3; slot += 1) {
      const id = flag(500 + slot) - 1;
      if (id < 0) continue;
      const q = QUESTS[id];
      if (!q) continue;
      const pre = get_quest_prerequisite_status(q);
      boardQuests.push({
        acc: slot + 1,
        id,
        star: q.star,
        title: q.title,
        goal: q.goal,
        rewardText: reward_text(q),
        desc: q.desc || '',
        remaining: remaining(id),
        unlocked: Boolean(pre.unlocked),
        lockReason: pre.unlocked ? '' : String(pre.reason || ''),
      });
    }
  }

  return {
    mainQuest,
    graduated: isGraduated,
    sideDone,
    graduateAt: GRADUATE_AT,
    totalPool: QUESTS.length,
    rerollsLeft: has_human_quest_unlimited() ? 99 : rerolls_left(),
    maxRerolls: has_human_quest_unlimited() ? 99 : max_rerolls(),
    unlimitedRerolls: has_human_quest_unlimited(),
    activeQuest,
    boardQuests,
  };
}

async function quest_menu() {
  for (;;) {
    ensure_board();
    await quest_state_daily();
    await change_screen();
    draw_page();
    try {
      emit_quest_stage_ui(build_quest_stage_data());
    } catch (err) {
      log_caught_error('page/page-quest:ui', err);
    }
    const result = await era.input();
    if (result === RETURN_ACC) {
      return;
    }
    if (result === REROLL_ACC) {
      const unlimited = has_human_quest_unlimited();
      if (unlimited) era.set('flag:508', 0);
      const swapped = flag(503) !== 0 ? quest_abandon() : quest_reroll();
      if (unlimited) era.set('flag:508', 0);
      if (!swapped) {
        era.print(
          `这一批的告示不能再换了（每批至多 ${max_rerolls()} 次，完成一单后恢复）。`,
        );
        await era.waitAnyKey();
      }
      continue;
    }
    if (flag(503) === 0 && result >= 1 && result <= 3) {
      const picked_id = flag(500 + (result - 1)) - 1;
      const picked_q = QUESTS[picked_id];
      const pre = get_quest_prerequisite_status(picked_q);
      if (!pre.unlocked && era.print && era.print._s) {
        era.print(
          `「${picked_q.title}」尚未解锁：${pre.reason}。请先接取其他悬赏，或达成前置条件后再来接取。`,
        );
        await era.waitAnyKey();
        continue;
      }
      quest_pick(result - 1);
      await quest_state_daily();
    }
  }
}

module.exports = { quest_menu };
