/**
 * @file 据点日常剧情池（2026-10-24 日常剧情加厚 · A 类，2026-11 换日三时段导演重构）：
 * 注册制三时段导演预算分发器。
 *
 * 挂载点：
 *   - `morning`：`event-nextday.js` 的 `run_event_newday()` 尾段（早安三件套之后、主线监测之前）；
 *   - `afternoon`：午后时段推进入口调用 `run_slot('afternoon')`；
 *   - `night`：`event-nextday.js` 的 `run_event_nextday()` 尾段（与处女献上/夜袭协同互斥）。
 *
 * 预算口径（宁缺毋滥，池空自然轮空）：
 *   - `morning`：高优先一次性必播（priority >= 90，上限 1 条）+ 最多 1 个交互日常 + 最多 1 个轻量纯演出日常；
 *   - `afternoon`：13 个城务日常 + 多人羁绊 + 午后互动宝珠 + 午后闲聊/剧场统一调度，每午后最多触发 1 个；
 *   - `night`：寝宫争宠 + 夜间互动 + 夜间城务 + 夜间羁绊 + 反抗夜动静互斥限流，每晚最多触发 1 个。
 *
 * 近期历史去重：
 *   - 使用 `global:dsc_recent_keys`（逗号分隔字符串，保留最近 8 条）记录最近触发过的场景/模块键，
 *     抽样时优先避开最近播过的条目。
 *
 * 触发计数：
 *   - 优先采信场景函数显式返回的 boolean（true = 实际触发，false = 条件不符早退）；
 *   - 若旧场景未返回 boolean，则以本次执行期间 `era.print` / `era.printAndWait` / `era.printButton`
 *     实际输出行数 > 0 判定为已触发，早退绝不消耗预算。
 */

'use strict';

const era = require('#/era-electron');
const { get_focus_priority_score } = require('#/event/daily-intimacy-gate');
const { log_caught_error } = require('#/utils/safe-catch');

const RECENT_KEYS_FLAG = 'global:dsc_recent_keys';
const RECENT_MAX = 8;

/**
 * 已注册场景列表：
 * `{ name, fn, slot, interactive, priority, group, key }`
 */
const SCENES = [];

/**
 * 注册一个日常场景（叶子模块在装载期调用）。
 * @param {string} name 场景名（报错定位与日志用）
 * @param {(rand: (n: number) => number, slot?: string) => Promise<boolean|void>} fn 场景体
 * @param {{ slot?: 'morning'|'afternoon'|'night'|'any', interactive?: boolean, priority?: number, group?: string, key?: string }} [opts]
 */
function register(name, fn, opts = {}) {
  const slot = opts && opts.slot ? opts.slot : 'morning';
  const interactive = Boolean(opts && opts.interactive);
  const priority =
    opts && typeof opts.priority === 'number' ? opts.priority : 50;
  const group = opts && opts.group ? String(opts.group) : 'misc';
  const key = opts && opts.key ? String(opts.key) : name;
  const focusCid =
    opts && typeof opts.focusCid === 'number' ? opts.focusCid : 0;

  const dupIdx = SCENES.findIndex((s) => s.name === name && s.slot === slot);
  const entry = { name, fn, slot, interactive, priority, group, key, focusCid };
  if (dupIdx >= 0) {
    SCENES[dupIdx] = entry;
  } else {
    SCENES.push(entry);
  }
}

function default_rand(n) {
  return Math.floor(Math.random() * n);
}

/** 读取近期已播出的场景键列表（最多 8 条，末尾最新） */
function get_recent_keys() {
  try {
    const raw = era.get(RECENT_KEYS_FLAG);
    if (typeof raw !== 'string' || !raw.trim()) return [];
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(-RECENT_MAX);
  } catch (_) {
    return [];
  }
}

/** 追加一条刚播出的场景键到最近历史（保留最近 8 条） */
function push_recent_key(key) {
  if (!key) return;
  try {
    const list = get_recent_keys().filter((k) => k !== key);
    list.push(key);
    era.set(RECENT_KEYS_FLAG, list.slice(-RECENT_MAX).join(','));
  } catch (_) {
    /* 增益层兜底 */
  }
}

/**
 * Fisher-Yates 洗牌（不修改原数组）。
 * @template T
 * @param {T[]} arr
 * @param {(n: number) => number} rand
 * @returns {T[]}
 */
function shuffle(arr, rand) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = rand(i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/**
 * 按优先级 + 近期历史避重 + 桶内随机排序候选列表：
 * - 先按 `priority` 降序分桶；
 * - 同优先级桶内，把不在 `recent` 中的条目排在前面（随机打散）；
 * - 在 `recent` 中的条目按「越早出现越靠前」排序（最久未出场优先）。
 */
function order_candidates(list, recent, rand, { ignorePriority = false } = {}) {
  const buckets = new Map();
  for (const item of list) {
    const p = ignorePriority ? 0 : item.priority;
    if (!buckets.has(p)) buckets.set(p, []);
    buckets.get(p).push(item);
  }
  const sortedPriorities = Array.from(buckets.keys()).sort((a, b) => b - a);
  const result = [];
  for (const p of sortedPriorities) {
    const items = buckets.get(p);
    const fresh = [];
    const stale = [];
    for (const item of items) {
      const idx = recent.indexOf(item.key);
      if (idx === -1) {
        fresh.push(item);
      } else {
        stale.push({ item, idx });
      }
    }
    const focusFresh = [];
    const normalFresh = [];
    for (const f of shuffle(fresh, rand)) {
      if (f.focusCid > 0 && get_focus_priority_score(f.focusCid) >= 30) {
        focusFresh.push(f);
      } else {
        normalFresh.push(f);
      }
    }
    for (const f of focusFresh) {
      result.push(f);
    }
    for (const f of normalFresh) {
      result.push(f);
    }
    stale.sort((a, b) => a.idx - b.idx);
    for (const s of stale) {
      result.push(s.item);
    }
  }
  return result;
}

/**
 * 执行单个场景并准确判定其是否实际触发了演出。
 * 若函数显式返回 boolean 则直接采信，否则通过输出行数变化判定。
 */
async function invoke_scene(scene, rand, slot) {
  let outputCount = 0;
  const origPrint = era.print;
  const origPrintAndWait = era.printAndWait;
  const origPrintButton = era.printButton;
  const origPrintMulti = era.printMultiColumns;

  const wrap = (fn) =>
    typeof fn === 'function'
      ? function wrapped(...args) {
          outputCount += 1;
          return fn.apply(this, args);
        }
      : fn;

  if (typeof origPrint === 'function') era.print = wrap(origPrint);
  if (typeof origPrintAndWait === 'function')
    era.printAndWait = wrap(origPrintAndWait);
  if (typeof origPrintButton === 'function')
    era.printButton = wrap(origPrintButton);
  if (typeof origPrintMulti === 'function')
    era.printMultiColumns = wrap(origPrintMulti);

  try {
    const res = await scene.fn(rand, slot);
    if (typeof res === 'boolean') return res;
    return outputCount > 0;
  } catch (err) {
    log_caught_error(`event/daily-scenes:${slot}:${scene.name}`, err);
    return false;
  } finally {
    if (typeof origPrint === 'function') era.print = origPrint;
    if (typeof origPrintAndWait === 'function')
      era.printAndWait = origPrintAndWait;
    if (typeof origPrintButton === 'function')
      era.printButton = origPrintButton;
    if (typeof origPrintMulti === 'function')
      era.printMultiColumns = origPrintMulti;
  }
}

let submodules_loaded = false;

/**
 * 惰性挂载全部日常子模块（由 run_slot / run_all 入口按需触发一次）。
 * 避免顶层反向循环依赖（Top-SCC = 0），同时保留子模块调用 register() 接入的原有契约。
 */
function ensure_daily_submodules_loaded() {
  if (submodules_loaded) return;
  submodules_loaded = true;
  const prefix = '#/';
  for (const mod of [
    'event/daily-milestone-scenes',
    'event/daily-living-scenes',
    'event/daily-pregnancy-scenes',
    'event/daily-group-bonds',
    'event/daily-interactive-juels',
    'event/daily-lulum-castle',
    'event/daily-mao-castle',
    'event/daily-lily-castle',
    'event/daily-fia-castle',
    'event/daily-heart-castle',
    'event/daily-spade-castle',
    'event/daily-diamond-castle',
    'event/daily-club-castle',
    'event/daily-princeth-castle',
    'event/daily-qiong-castle',
    'event/daily-garde-castle',
    'event/daily-campaign-bosses-castle',
    'event/daily-kuixiluo-castle',
  ]) {
    require(prefix + mod);
  }

  // B4 俘虏动静（dungeon-captive-scenes.js）：清晨轻量纯演出
  const { run_captive_daily } = require('#/dungeon/dungeon-captive-scenes');
  register('俘虏动静', run_captive_daily, {
    slot: 'morning',
    interactive: false,
    priority: 40,
    group: 'captive',
    key: '俘虏动静',
  });
}

/**
 * 从候选池中依次尝试，直到触发 `limit` 个或池空为止。
 */
async function run_bucket(candidates, limit, rand, slot, triggeredNames) {
  if (limit <= 0 || candidates.length === 0) return 0;
  let fired = 0;
  for (const scene of candidates) {
    if (fired >= limit) break;
    const ok = await invoke_scene(scene, rand, slot);
    if (ok) {
      fired += 1;
      triggeredNames.push(scene.name);
      push_recent_key(scene.key);
    }
  }
  return fired;
}

/**
 * 统一导演预算调度器：按指定时段执行对应的日常池。
 *
 * @param {'morning'|'afternoon'|'night'} slot 时段
 * @param {(n: number) => number} [rand] RAND 源（测试注入定值序）
 * @returns {Promise<{ slot: string, triggeredCount: number, triggeredNames: string[] }>}
 */
async function run_slot(slot = 'morning', rand = default_rand) {
  ensure_daily_submodules_loaded();
  const recent = get_recent_keys();
  const pool = SCENES.filter((s) => s.slot === slot || s.slot === 'any');
  const triggeredNames = [];

  if (slot === 'morning') {
    // 1. 高优先一次性必播（里程碑 / 定线次晨 / 孕期关键幕，上限 1 条）
    const highList = order_candidates(
      pool.filter((s) => s.priority >= 90),
      recent,
      rand,
    );
    await run_bucket(highList, 1, rand, slot, triggeredNames);

    // 2. 最多 1 个清晨交互日常
    const interList = order_candidates(
      pool.filter((s) => s.priority < 90 && s.interactive),
      recent,
      rand,
    );
    await run_bucket(interList, 1, rand, slot, triggeredNames);

    // 3. 最多 1 个清晨轻量纯演出日常
    const lightList = order_candidates(
      pool.filter((s) => s.priority < 90 && !s.interactive),
      recent,
      rand,
    );
    await run_bucket(lightList, 1, rand, slot, triggeredNames);
  } else if (slot === 'afternoon') {
    // 午后统一调度池（13 城务 + 多人羁绊 + 午后互动宝珠 + 午后闲聊/剧场）：最多 1 个
    const ordered = order_candidates(pool, recent, rand);
    await run_bucket(ordered, 1, rand, slot, triggeredNames);
  } else if (slot === 'night') {
    // 夜晚统一互斥池（寝宫争宠 / 夜间互动 / 夜间城务 / 夜间羁绊 / 反抗夜动静）：最多 1 个
    const ordered = order_candidates(pool, recent, rand);
    await run_bucket(ordered, 1, rand, slot, triggeredNames);
  }

  // 换屏规则（ADR-0009）：仅当本时段实际输出了演出时补一次读键
  if (triggeredNames.length > 0) {
    try {
      await era.waitAnyKey();
    } catch (_) {
      log_caught_error(`event/daily-scenes:run_slot:${slot}:wait`, _);
    }
  }

  return {
    slot,
    triggeredCount: triggeredNames.length,
    triggeredNames,
  };
}

/** 向后兼容出口：内部转调 run_slot('morning', rand) */
async function run_all(rand = default_rand) {
  return run_slot('morning', rand);
}

module.exports = {
  SCENES,
  ensure_daily_submodules_loaded,
  get_recent_keys,
  push_recent_key,
  register,
  run_all,
  run_slot,
};
