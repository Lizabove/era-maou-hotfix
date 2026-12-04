/**
 * @file 地下城分级战报与半日简报收集器（Maou Redux v1.0.6 换日重构）。
 *
 * 共享配置契约（`flag:5`）：
 *   - bit 5  (32)     : 传统显示战斗记录开关
 *   - bit 17 (131072) : 1 = 经典全量轮播（full）
 *   - bit 18 (262144) : 1 = 极速总账（minimal，全折叠）
 *   - 判定优先级：
 *       1. (f5 & 32) === 0 || (f5 & 262144) !== 0  -> 'minimal'
 *       2. (f5 & 131072) !== 0                     -> 'full'
 *       3. 其余（老存档与新档默认态）               -> 'smart'
 *
 * 离线单测兼容：
 *   - 仅当 `begin_digest()` 被显式调用（`is_digest_active() === true`）时，
 *     常规探索静音与简报归并才生效；直接单测 `run_dungeon` 等函数时保持原样零破坏。
 */

'use strict';

const era = require('#/era-electron');
const { BeginSignal, is_begin_signal } = require('#/system/flow/begin-signal');
const { is_unique_character } = require('#/utils/hero-rarity');

const FLAG5_SHOW_BATTLE_LOG = 32; // bit 5
const FLAG5_FULL_PLAYBACK = 131072; // bit 17 (1 << 17)
const FLAG5_MINIMAL_DIGEST = 262144; // bit 18 (1 << 18)

let digest_active = false;
/** @type {Map<number, { cid: number, name: string, initial_state: number, events: Array<{ category: string, summary: string, highlight: boolean }>, highlight: boolean, captured: boolean }>} */
const digest_map = new Map();
let quiet_depth = 0;

/**
 * 读取 `flag:5` 并返回当前地牢战报模式：
 *   - 'minimal'：极速总账（全静音折叠进简报）
 *   - 'full'   ：经典全量轮播（维持原版逐条 0.8s 轮播）
 *   - 'smart'  ：智能简报（默认，常规探索静音折叠，战斗保留现场演出）
 * @returns {'smart'|'full'|'minimal'}
 */
function get_dungeon_report_mode() {
  const f5 = era.get('flag:5') || 0;
  if ((f5 & FLAG5_SHOW_BATTLE_LOG) === 0 || (f5 & FLAG5_MINIMAL_DIGEST) !== 0) {
    return 'minimal';
  }
  if ((f5 & FLAG5_FULL_PLAYBACK) !== 0) {
    return 'full';
  }
  return 'smart';
}

/**
 * 开启本半日简报收集会话并清空历史缓存。
 */
function begin_digest() {
  digest_active = true;
  digest_map.clear();
}

/**
 * 当前是否处于半日简报收集会话中。
 * @returns {boolean}
 */
function is_digest_active() {
  return digest_active;
}

/**
 * 当前是否处于「智能简报或极速总账」静音折叠模式（且已开启简报会话）。
 * @returns {boolean}
 */
function is_smart_quiet_mode() {
  return digest_active && get_dungeon_report_mode() !== 'full';
}

/**
 * 当前是否处于极速总账模式（且已开启简报会话）。
 * @returns {boolean}
 */
function is_minimal_mode() {
  return digest_active && get_dungeon_report_mode() === 'minimal';
}

/**
 * 当前是否正处于 `with_quiet_dungeon_io` 静音包裹作用域内。
 * @returns {boolean}
 */
function is_quiet_io_active() {
  return quiet_depth > 0;
}

/**
 * 判断某角色是否属于高光演出名单（专属女主、远征首领、魔王直属后代）。
 * @param {number} cid
 * @returns {boolean}
 */
function is_highlight_character(cid) {
  if (!cid || cid <= 0) return false;
  if (is_unique_character(cid)) return true;
  if (
    (era.get(`ex_talent:${cid}:2`) || 0) !== 0 &&
    (era.get(`cflag:${cid}:9355`) || 0) === 0
  ) {
    return true;
  }
  return false;
}

function resolve_name(cid) {
  if (cid === 0) {
    return era.get('callname:0:-1') || '魔王';
  }
  return era.get(`callname:${cid}:-1`) || `角色#${cid}`;
}

/**
 * 记录某勇者/角色在本半日地牢结算中的简报条目。
 * 同一 `cid` 在本半日的多条动作将自动归并。
 *
 * @param {number} cid 角色 ID
 * @param {'move'|'trap'|'room'|'idle'|'battle'|'capture'|'after'|'ravish'} category 类别
 * @param {string} summary 紧凑摘要短语
 * @param {{ highlight?: boolean }} [opts]
 */
function record_digest(cid, category, summary, opts = {}) {
  if (!digest_active) return;
  const num_cid = Number.isFinite(Number(cid)) ? Number(cid) : 0;
  const text = typeof summary === 'string' ? summary.trim() : String(summary ?? '').trim();
  if (!text) return;

  let entry = digest_map.get(num_cid);
  if (!entry) {
    entry = {
      cid: num_cid,
      name: resolve_name(num_cid),
      initial_state: era.get(`cflag:${num_cid}:1`) || 0,
      events: [],
      highlight: false,
      captured: false,
    };
    digest_map.set(num_cid, entry);
  } else if (!entry.name || entry.name.startsWith('角色#')) {
    entry.name = resolve_name(num_cid);
  }

  const is_hl = Boolean(opts.highlight || category === 'capture');
  if (is_hl) {
    entry.highlight = true;
  }
  if (category === 'capture') {
    entry.captured = true;
  }

  // 避免相邻重复短语刷屏
  const prev = entry.events[entry.events.length - 1];
  if (prev && prev.category === category && prev.summary === text) {
    if (is_hl) prev.highlight = true;
    return;
  }
  entry.events.push({ category, summary: text, highlight: is_hl });
}

/**
 * 在智能简报/极速模式下静音常规探索过程的常规打印与 0.8s 延迟，
 * 绝不拦截 `era.input` 与 `era.printButton`，并在 `finally` 中 100% 恢复原方法。
 *
 * 严格遵守硬约束 #6：catch 首行放行 `BeginSignal`。
 *
 * @template T
 * @param {() => Promise<T>|T} fn
 * @param {{ force?: boolean }} [opts]
 * @returns {Promise<T>}
 */
async function with_quiet_dungeon_io(fn, opts = {}) {
  const should_quiet =
    Boolean(opts.force) || (digest_active && get_dungeon_report_mode() !== 'full');
  if (!should_quiet) {
    return await fn();
  }

  if (quiet_depth > 0) {
    quiet_depth += 1;
    try {
      return await fn();
    } catch (e) {
      if (is_begin_signal(e)) throw e;
      throw e;
    } finally {
      quiet_depth -= 1;
    }
  }

  const orig_print = era.print;
  const orig_println = era.println;
  const orig_drawLine = era.drawLine;
  const orig_printAndWait = era.printAndWait;
  const orig_waitAnyKey = era.waitAnyKey;
  const orig_delay = era.delay;

  const quiet_print = () => 0;
  if (orig_print && orig_print._s) quiet_print._s = true;
  const quiet_println = () => 0;
  if (orig_println && orig_println._s) quiet_println._s = true;
  const quiet_drawLine = () => 0;
  if (orig_drawLine && orig_drawLine._s) quiet_drawLine._s = true;
  const quiet_paw = async () => 0;
  if (orig_printAndWait && orig_printAndWait._s) quiet_paw._s = true;
  const quiet_wait = async () => undefined;
  if (orig_waitAnyKey && orig_waitAnyKey._s) quiet_wait._s = true;
  const quiet_delay = async () => undefined;
  if (orig_delay && orig_delay._s) quiet_delay._s = true;

  era.print = quiet_print;
  era.println = quiet_println;
  era.drawLine = quiet_drawLine;
  era.printAndWait = quiet_paw;
  era.waitAnyKey = quiet_wait;
  era.delay = quiet_delay;

  quiet_depth += 1;
  try {
    return await fn();
  } catch (e) {
    if (is_begin_signal(e)) throw e;
    throw e;
  } finally {
    quiet_depth -= 1;
    era.print = orig_print;
    era.println = orig_println;
    era.drawLine = orig_drawLine;
    era.printAndWait = orig_printAndWait;
    era.waitAnyKey = orig_waitAnyKey;
    era.delay = orig_delay;
  }
}

function format_hp_tag(cid, captured) {
  if (captured) {
    return '已生擒';
  }
  const hp = era.get(`base:${cid}:0`);
  const max_hp = era.get(`maxbase:${cid}:0`);
  if (typeof max_hp === 'number' && max_hp > 0 && typeof hp === 'number') {
    const pct = Math.max(0, Math.min(100, Math.round((hp * 100) / max_hp)));
    return `HP ${pct}%`;
  }
  return '';
}

function format_role_group(entry) {
  const cur_state = era.get(`cflag:${entry.cid}:1`) || 0;
  if (entry.captured || entry.initial_state === 2 || cur_state === 2) {
    return 'invader';
  }
  if (entry.initial_state === 12 || cur_state === 12) {
    return 'expedition';
  }
  return 'defender';
}

function format_entry_line(entry) {
  const floor = era.get(`cflag:${entry.cid}:501`) || 0;
  const floor_str = floor > 0 ? `第${floor}层` : '据点';
  const hp_str = format_hp_tag(entry.cid, entry.captured);
  const tag = entry.captured ? '[捕获] ' : entry.highlight ? '[战果] ' : '- ';

  // 合并动作：保留高光项与最多 5 条紧凑摘要
  const summaries = [];
  for (const ev of entry.events) {
    if (!summaries.includes(ev.summary)) {
      summaries.push(ev.summary);
    }
  }
  const compact =
    summaries.length <= 5
      ? summaries.join('；')
      : `${summaries.slice(0, 4).join('；')}；…(${summaries.length}项)`;

  const tail = hp_str ? ` | ${hp_str}` : '';
  return `${tag}${entry.name}（${floor_str}${tail}）：${compact}`;
}

/**
 * 结束本半日简报收集并打印《地下城半日简报》（无 UI emoji），然后清空缓存。
 * @returns {number} 输出的角色条目数
 */
function flush_digest() {
  const entries = Array.from(digest_map.values());
  digest_map.clear();
  digest_active = false;

  if (entries.length === 0) {
    return 0;
  }

  const groups = {
    invader: [],
    defender: [],
    expedition: [],
  };
  for (const entry of entries) {
    const g = format_role_group(entry);
    groups[g].push(entry);
  }

  era.drawLine();
  era.print('【地下城半日简报】', { color: '#ffd787', fontWeight: 'bold' });

  const render_group = (title, list) => {
    if (list.length === 0) return;
    era.print(`[${title}]`, { color: '#a9d3ff' });
    // 高光/捕获条目优先展示
    const sorted = list
      .slice()
      .sort((a, b) => Number(b.captured) - Number(a.captured) || Number(b.highlight) - Number(a.highlight));
    for (const entry of sorted) {
      const line = format_entry_line(entry);
      if (entry.captured) {
        era.print(line, { color: '#ff9966', fontWeight: 'bold' });
      } else if (entry.highlight) {
        era.print(line, { color: '#ffd787' });
      } else {
        era.print(line);
      }
    }
  };

  render_group('侵攻勇者动态', groups.invader);
  render_group('迎击与防卫动态', groups.defender);
  render_group('异界远征动态', groups.expedition);

  era.drawLine();
  return entries.length;
}

module.exports = {
  FLAG5_SHOW_BATTLE_LOG,
  FLAG5_FULL_PLAYBACK,
  FLAG5_MINIMAL_DIGEST,
  get_dungeon_report_mode,
  begin_digest,
  is_digest_active,
  is_smart_quiet_mode,
  is_minimal_mode,
  is_quiet_io_active,
  is_highlight_character,
  record_digest,
  with_quiet_dungeon_io,
  flush_digest,
};
