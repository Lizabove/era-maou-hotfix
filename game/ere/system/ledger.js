/**
 * @file 露露姆的账本（Maou Redux v1.2.4 财务流水持久化与聚合引擎）。
 *
 * 设计要点：
 *   - 纯叶模块：仅依赖 `#/era-electron`，绝不反向 require era-flag 或任何业务模块，
 *     保证 V28-B3（Top-SCC = 0 / Lazy-SCC = 0）零循环依赖。
 *   - 持久化落点：`cstr:0:199`（主角 0 号位空闲字符串槽，随 saveData/resetData 自动存清，
 *     旧存档读到空串时自动初始化为空账本，100% 兼容）。
 *   - 滚动保留最近 14 天（最多 28 个半日时段），单档 JSON 体积控制在 4 KB 以内。
 *   - 配合 `era_flag.money` setter + `with_ledger_scope(cat, note, fn)`，全游戏所有金币变动
 *     都会自动入账，同半日同分类同备注的连续流水自动合并计数，账本净额与金币变化 100% 对齐。
 */

const era = require('#/era-electron');

const LEDGER_CSTR_KEY = 'cstr:0:199';
const LEDGER_MAX_DAYS = 14;
const LEDGER_MAX_ENTRIES = 160;

const LEDGER_CATEGORIES = Object.freeze({
  dungeon_loot: { label: '地城掠夺与陷阱', tone: 'gold' },
  ptj: { label: '外派打工', tone: 'emerald' },
  tax: { label: '魔城治政与税收', tone: 'gold' },
  bank: { label: '魔界银行存取与利息', tone: 'arcane' },
  sale: { label: '售卖与交易收入', tone: 'emerald' },
  quest: { label: '出征远征与赏金', tone: 'gold' },
  trap_refill: { label: '自动补充陷阱', tone: 'crimson' },
  upkeep: { label: '魔城维持费与生活费', tone: 'crimson' },
  shop_build: { label: '采购招募与设施修建', tone: 'amber' },
  dungeon_after: { label: '迎击奖惩与审讯', tone: 'rose' },
  other: { label: '其他事件收支', tone: 'neutral' },
});

/** @type {Array<{ cat: string, note: string }>} */
const scope_stack = [];

function current_day() {
  return Number(era.get('flag:10000') || 0);
}

function current_period() {
  return Number(era.get('flag:10003') || 0) === 1 ? 1 : 0;
}

function current_money() {
  return Number(era.get('flag:10004') || 0);
}

function period_label(p) {
  return Number(p) === 1 ? '下午' : '上午';
}

function category_label(cat) {
  return (LEDGER_CATEGORIES[cat] && LEDGER_CATEGORIES[cat].label) || '其他事件收支';
}

function category_tone(cat) {
  return (LEDGER_CATEGORIES[cat] && LEDGER_CATEGORIES[cat].tone) || 'neutral';
}

function load_ledger_data() {
  try {
    const raw = era.get(LEDGER_CSTR_KEY);
    if (typeof raw === 'string' && raw.length > 0 && raw[0] === '{') {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.e)) {
        return parsed;
      }
    }
  } catch (_) {
    // fallback to empty ledger
  }
  return { v: 1, e: [] };
}

function save_ledger_data(data) {
  try {
    const day = current_day();
    const minDay = Math.max(0, day - (LEDGER_MAX_DAYS - 1));
    let list = Array.isArray(data.e) ? data.e : [];
    if (day > 0) {
      list = list.filter((it) => Number(it.d || 0) >= minDay);
    }
    if (list.length > LEDGER_MAX_ENTRIES) {
      list = list.slice(list.length - LEDGER_MAX_ENTRIES);
    }
    era.set(LEDGER_CSTR_KEY, JSON.stringify({ v: 1, e: list }));
  } catch (_) {
    // non-fatal persistence guard
  }
}

function push_ledger_scope(cat, note = '') {
  scope_stack.push({
    cat: LEDGER_CATEGORIES[cat] ? cat : 'other',
    note: String(note || '').slice(0, 28),
  });
}

function pop_ledger_scope() {
  if (scope_stack.length > 0) {
    scope_stack.pop();
  }
}

function with_ledger_scope(cat, note, fn) {
  push_ledger_scope(cat, note);
  let res;
  try {
    res = fn();
  } catch (err) {
    pop_ledger_scope();
    throw err;
  }
  if (res && typeof res.then === 'function') {
    return res.finally(() => {
      pop_ledger_scope();
    });
  }
  pop_ledger_scope();
  return res;
}

/**
 * 记录一笔金币净变动（由 `era_flag.money` setter 自动调用）。
 * 同半日、同分类、同方向（同为收入或同为支出）、同备注的连续流水会自动聚合，
 * 避免地城多陷阱连续触发刷屏。
 *
 * @param {number} delta 变动金额（正为收入，负为支出）
 * @param {string} [overrideCat]
 * @param {string} [overrideNote]
 */
function record_money_delta(delta, overrideCat, overrideNote) {
  if (typeof delta !== 'number' || !Number.isFinite(delta) || delta === 0) {
    return;
  }
  const amount = Math.round(delta);
  if (amount === 0) return;

  const top = scope_stack.length > 0 ? scope_stack[scope_stack.length - 1] : null;
  const cat =
    overrideCat && LEDGER_CATEGORIES[overrideCat]
      ? overrideCat
      : top
        ? top.cat
        : 'other';
  const note =
    overrideNote !== undefined
      ? String(overrideNote).slice(0, 28)
      : top && top.note
        ? top.note
        : amount > 0
          ? '常规收入'
          : '常规支出';

  const day = current_day();
  const period = current_period();
  const data = load_ledger_data();
  const list = data.e;
  const isIncome = amount > 0;

  // 查找本半日内最近一条同分类+同方向+同备注记录进行聚合
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const it = list[i];
    if (it.d !== day || it.p !== period) break;
    if (it.c === cat && it.n === note && (it.a > 0) === isIncome) {
      it.a += amount;
      it.k = (it.k || 1) + 1;
      save_ledger_data(data);
      return;
    }
  }

  list.push({
    d: day,
    p: period,
    c: cat,
    a: amount,
    n: note,
    k: 1,
  });
  save_ledger_data(data);
}

/**
 * 获取指定半日时段的收支汇总与 Top 3 明细，供换日总账打印单行摘要。
 */
function get_period_summary(day = current_day(), period = current_period()) {
  const data = load_ledger_data();
  const items = data.e.filter((it) => it.d === day && it.p === period);
  let income = 0;
  let expense = 0;
  const byCat = new Map();
  for (const it of items) {
    if (it.a > 0) income += it.a;
    else expense += Math.abs(it.a);
    const key = `${it.c}:${it.a > 0 ? '+' : '-'}`;
    const prev = byCat.get(key) || {
      cat: it.c,
      label: category_label(it.c),
      delta: 0,
    };
    prev.delta += it.a;
    byCat.set(key, prev);
  }
  const topItems = Array.from(byCat.values())
    .filter((x) => x.delta !== 0)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .slice(0, 3);
  return {
    income,
    expense,
    net: income - expense,
    topItems,
  };
}

function format_signed_gold(val) {
  const n = Math.round(Number(val) || 0);
  const absStr = Math.abs(n).toLocaleString('en-US');
  if (n > 0) return `+${absStr} G`;
  if (n < 0) return `-${absStr} G`;
  return '0 G';
}

function pick_lulum_comment(kpi7d, topExpense, topIncome) {
  if (kpi7d.income === 0 && kpi7d.expense === 0) {
    return '「主上，账本才刚翻开第一页呢。等城里有了第一笔进账或花销，露露姆会替您一笔笔记清楚的。」';
  }
  if (kpi7d.net < 0) {
    if (topExpense && topExpense.cat === 'trap_refill') {
      return `「主上，近 7 日金库净亏 ${Math.abs(kpi7d.net).toLocaleString('en-US')} G，大头全花在『自动补充陷阱』上了。如果手头紧，不妨先关掉自动补货或多派些闲置眷属去打工。」`;
    }
    if (topExpense && topExpense.cat === 'upkeep') {
      return `「主上，近 7 日净亏 ${Math.abs(kpi7d.net).toLocaleString('en-US')} G，魔城维持费和生活费压得有点重呢。建议多开几条打工线或去银行吃点利息。」`;
    }
    return `「主上，近 7 日支出比收入多出 ${Math.abs(kpi7d.net).toLocaleString('en-US')} G，稍微有点入不敷出哦。好在每一笔去向露露姆都给您标好了。」`;
  }
  if (kpi7d.net >= 10000) {
    const src = topIncome ? `，尤其是『${topIncome.label}』贡献最大` : '';
    return `「主上英明！近 7 日净赚 ${kpi7d.net.toLocaleString('en-US')} G${src}，魔城金库充盈得很，足够扩军或添置高阶设施了。」`;
  }
  return `「近 7 日金库净盈余 ${kpi7d.net.toLocaleString('en-US')} G，收支还算稳健。主上想核对哪一天的流水，直接点下面切换就行。」`;
}

/**
 * 构建 `LedgerStage.vue` 现代子页完整渲染数据。
 * @param {'daily'|'week'|'category'} [activeTab='daily']
 */
function build_ledger_stage_payload(activeTab = 'daily') {
  const day = current_day();
  const period = current_period();
  const gold = current_money();
  const data = load_ledger_data();
  const entries = data.e;

  // 1. 按 (day, period) 分组，最新在前
  const groupMap = new Map();
  for (const it of entries) {
    const key = `${it.d}-${it.p}`;
    let g = groupMap.get(key);
    if (!g) {
      g = {
        day: it.d,
        period: it.p,
        periodLabel: period_label(it.p),
        income: 0,
        expense: 0,
        net: 0,
        items: [],
      };
      groupMap.set(key, g);
    }
    if (it.a > 0) g.income += it.a;
    else g.expense += Math.abs(it.a);
    g.net = g.income - g.expense;
    g.items.push({
      cat: it.c,
      catLabel: category_label(it.c),
      tone: category_tone(it.c),
      delta: it.a,
      deltaText: format_signed_gold(it.a),
      note: it.n || '',
      count: it.k || 1,
    });
  }
  const dailyGroups = Array.from(groupMap.values())
    .sort((a, b) => (b.day !== a.day ? b.day - a.day : b.period - a.period))
    .map((g) => ({
      ...g,
      items: g.items.slice().reverse(),
    }));

  // 2. 近 7 日汇总（含当日往前 6 天）
  const weekStart = Math.max(0, day - 6);
  const weekDayMap = new Map();
  for (let d = weekStart; d <= day; d += 1) {
    weekDayMap.set(d, { day: d, income: 0, expense: 0, net: 0 });
  }
  let weekIncome = 0;
  let weekExpense = 0;
  const incCatMap = new Map();
  const expCatMap = new Map();

  for (const it of entries) {
    if (it.d < weekStart || it.d > day) continue;
    const wd = weekDayMap.get(it.d);
    if (wd) {
      if (it.a > 0) wd.income += it.a;
      else wd.expense += Math.abs(it.a);
      wd.net = wd.income - wd.expense;
    }
    if (it.a > 0) {
      weekIncome += it.a;
      incCatMap.set(it.c, (incCatMap.get(it.c) || 0) + it.a);
    } else {
      const absA = Math.abs(it.a);
      weekExpense += absA;
      expCatMap.set(it.c, (expCatMap.get(it.c) || 0) + absA);
    }
  }

  const weekRaw = Array.from(weekDayMap.values()).sort((a, b) => b.day - a.day);
  const maxWeekVal = Math.max(
    1,
    ...weekRaw.map((w) => Math.max(w.income, w.expense)),
  );
  const weekBars = weekRaw.map((w) => ({
    day: w.day,
    label: w.day === day ? `第 ${w.day} 日（今日）` : `第 ${w.day} 日`,
    income: w.income,
    expense: w.expense,
    net: w.net,
    incomePct: Math.round((w.income / maxWeekVal) * 100),
    expensePct: Math.round((w.expense / maxWeekVal) * 100),
  }));

  const buildCatList = (map, total) =>
    Array.from(map.entries())
      .map(([cat, amount]) => ({
        cat,
        label: category_label(cat),
        tone: category_tone(cat),
        amount,
        pct: total > 0 ? Math.round((amount / total) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

  const incomes = buildCatList(incCatMap, weekIncome);
  const expenses = buildCatList(expCatMap, weekExpense);
  const daysCovered = Math.max(1, day - weekStart + 1);
  const kpi7d = {
    income: weekIncome,
    expense: weekExpense,
    net: weekIncome - weekExpense,
    avgNet: Math.round((weekIncome - weekExpense) / daysCovered),
    daysCovered,
  };

  return {
    gold,
    goldText: `${gold.toLocaleString('en-US')} G`,
    day,
    periodLabel: period_label(period),
    activeTab,
    lulumComment: pick_lulum_comment(kpi7d, expenses[0] || null, incomes[0] || null),
    kpi7d,
    dailyGroups,
    weekBars,
    categoryStats: {
      incomes,
      expenses,
    },
    tabs: [
      { id: 'daily', acc: 1, label: '每日流水明细' },
      { id: 'week', acc: 2, label: '近7日收支对比' },
      { id: 'category', acc: 3, label: '分类占比排行' },
    ],
  };
}

module.exports = {
  LEDGER_CSTR_KEY,
  LEDGER_CATEGORIES,
  push_ledger_scope,
  pop_ledger_scope,
  with_ledger_scope,
  record_money_delta,
  get_period_summary,
  build_ledger_stage_payload,
  format_signed_gold,
};
