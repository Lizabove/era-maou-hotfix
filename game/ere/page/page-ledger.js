/**
 * @file 露露姆的账本子页（Maou Redux v1.2.4，主界面 [116] 入口）。
 *
 * 不消耗半日时段，随时查阅魔城每日金币流水、近 7 日总收入/总支出及分类占比排行。
 * 现代壳模式下由 `LedgerStage.vue` 接管渲染，经典模式/离线测试自动回退文本视图。
 */

const era = require('#/era-electron');
const {
  build_ledger_stage_payload,
  format_signed_gold,
} = require('#/system/ledger');
const { emit_ui } = require('#/utils/ui-bridge');

function draw_ledger_fallback(payload) {
  era.drawLine();
  era.print(
    `【露露姆的账本】 第 ${payload.day} 日 ${payload.periodLabel} ｜ 当前金库：${payload.goldText}`,
    { color: '#ffd787' },
  );
  era.print(payload.lulumComment, { color: '#e6d8c3' });
  era.print(
    `近 ${payload.kpi7d.daysCovered} 日总计：收入 +${payload.kpi7d.income.toLocaleString('en-US')} G ｜ 支出 -${payload.kpi7d.expense.toLocaleString('en-US')} G ｜ 净盈亏 ${format_signed_gold(payload.kpi7d.net)}`,
    { color: '#cfe0ff' },
  );
  era.drawLine();

  if (payload.activeTab === 'daily') {
    if (payload.dailyGroups.length === 0) {
      era.print('  （暂无流水记录，完成任意收入或支出后将自动入账。）', {
        color: '#9e938d',
      });
    } else {
      for (const g of payload.dailyGroups.slice(0, 6)) {
        era.print(
          `第 ${g.day} 日 ${g.periodLabel}（净变 ${format_signed_gold(g.net)}）`,
          { color: '#f3d285' },
        );
        for (const it of g.items) {
          const suffix = it.count > 1 ? ` ×${it.count}` : '';
          era.print(
            `  [${it.catLabel}] ${it.note}${suffix}：${it.deltaText}`,
            { color: it.delta >= 0 ? '#98fb98' : '#ff9a9e' },
          );
        }
      }
    }
  } else if (payload.activeTab === 'week') {
    for (const w of payload.weekBars) {
      era.print(
        `  ${w.label}：收入 +${w.income.toLocaleString('en-US')} G ｜ 支出 -${w.expense.toLocaleString('en-US')} G ｜ 净变 ${format_signed_gold(w.net)}`,
      );
    }
  } else {
    era.print('【近 7 日收入排行】', { color: '#98fb98' });
    if (payload.categoryStats.incomes.length === 0) {
      era.print('  暂无收入记录', { color: '#9e938d' });
    } else {
      for (const r of payload.categoryStats.incomes) {
        era.print(
          `  ${r.label}：+${r.amount.toLocaleString('en-US')} G（${r.pct}%）`,
        );
      }
    }
    era.print('【近 7 日支出排行】', { color: '#ff9a9e' });
    if (payload.categoryStats.expenses.length === 0) {
      era.print('  暂无支出记录', { color: '#9e938d' });
    } else {
      for (const r of payload.categoryStats.expenses) {
        era.print(
          `  ${r.label}：-${r.amount.toLocaleString('en-US')} G（${r.pct}%）`,
        );
      }
    }
  }

  era.drawLine();
  era.printMultiColumns([
    { type: 'button', content: '每日流水明细', accelerator: 1, config: { width: 6 } },
    { type: 'button', content: '近7日收支对比', accelerator: 2, config: { width: 6 } },
    { type: 'button', content: '分类占比排行', accelerator: 3, config: { width: 6 } },
    { type: 'button', content: '返回据点', accelerator: 999, config: { width: 6 } },
  ]);
}

async function run_lulum_ledger() {
  let activeTab = 'daily';
  while (true) {
    await era.clear();
    const payload = build_ledger_stage_payload(activeTab);
    draw_ledger_fallback(payload);
    emit_ui('scene', {
      mode: 'subpage',
      subpage: 'ledger',
      title: '露露姆的账本',
      subtitle: `第 ${payload.day} 日 ${payload.periodLabel}`,
    });
    emit_ui('choices', { ledger: payload });

    const sel = await era.input();
    if (sel === 999 || sel === 0) {
      return;
    }
    if (sel === 1) {
      activeTab = 'daily';
    } else if (sel === 2) {
      activeTab = 'week';
    } else if (sel === 3) {
      activeTab = 'category';
    }
  }
}

module.exports = {
  run_lulum_ledger,
};
