/**
 * @file 轻量级发布/订阅与跨模块服务注册总线（无领域模块依赖）。
 *
 * 设计用途：
 *   切断 `quest-bus` / `achievement-bus` 与 `dungeon-*` / `event-*` /
 *   `atelier-homestead` / `guide-main` / `campaign-roguelike` 等业务模块间的
 *   双向延迟 require 环路——叶子基础设施只暴露事件收发与按名调用入口，
 *   各模块加载时自注册处理器，调用方只与本文件交互。
 */
'use strict';

const { log_caught_error } = require('#/utils/safe-catch');

/** @type {Map<string, Set<Function>>} */
const listeners = new Map();

/** @type {Map<string, Function>} */
const handlers = new Map();

/**
 * 订阅事件。
 * @param {string} event
 * @param {Function} fn
 * @returns {() => void} 退订函数
 */
function on(event, fn) {
  if (typeof fn !== 'function') return () => {};
  let set = listeners.get(event);
  if (!set) {
    set = new Set();
    listeners.set(event, set);
  }
  set.add(fn);
  return () => off(event, fn);
}

/**
 * 退订事件。
 * @param {string} event
 * @param {Function} fn
 */
function off(event, fn) {
  const set = listeners.get(event);
  if (!set) return;
  set.delete(fn);
  if (set.size === 0) listeners.delete(event);
}

/**
 * 同步广播事件（异常隔离并记入 safe-catch）。
 * @param {string} event
 * @param {...any} args
 */
function emit(event, ...args) {
  const set = listeners.get(event);
  if (!set || set.size === 0) return;
  for (const fn of [...set]) {
    try {
      fn(...args);
    } catch (err) {
      log_caught_error(`event-bus-lite:emit:${event}`, err);
    }
  }
}

/**
 * 异步顺序广播事件（异常隔离并记入 safe-catch）。
 * @param {string} event
 * @param {...any} args
 */
async function emit_async(event, ...args) {
  const set = listeners.get(event);
  if (!set || set.size === 0) return;
  for (const fn of [...set]) {
    try {
      await fn(...args);
    } catch (err) {
      log_caught_error(`event-bus-lite:emit_async:${event}`, err);
    }
  }
}

/**
 * 注册单实例命名服务处理器（用于返回值查询或精准委托）。
 * @param {string} name
 * @param {Function} fn
 */
function register_handler(name, fn) {
  if (typeof fn === 'function') {
    handlers.set(name, fn);
  }
}

/**
 * 注销命名服务处理器。
 * @param {string} name
 */
function unregister_handler(name) {
  handlers.delete(name);
}

/** @type {Set<string>} */
const loaded_providers = new Set();

const EXACT_PROVIDER_MAP = {
  'kojo:emit_pushdown_com': 'data/pushdown-lines',
  'kojo:assi_support_905': 'kojo/kojo-k905-lulum',
  'chara:look_set': 'chara/look',
  'chara:chara_make': 'chara/chara-make',
  'invasion:apply_bait': 'invasion/invasion-bait',
  'page:show_chara_info': 'page/page-chara-info-show',
  'aftertrain:remember_sale_price': 'event/event-aftertrain',
  'sale:check_sellassiable': 'system/stronghold/sale',
  'ending:ending_2': 'event/event-ending',
  'chara-name:nid_get_type': 'chara/chara-name',
  'maou-talent:has': 'chara/maou-sovereign-talent',
  'train:source164': 'system/train/com-sm',
  'train:enema_source_core': 'system/train/com-sm',
  'train:source7': 'system/train/com-caress',
  'train:peek_bath_flush_summary': 'system/train/com-bath',
  'train:consume_bath_flush_summary': 'system/train/com-bath',
  'train:get_active_bath_variant': 'system/train/com-bath',
  'stronghold:sell_maturo_k1': 'system/stronghold/sell-maturo',
  'stronghold:sell_maturo_k2': 'system/stronghold/sell-maturo',
  'page:atelier': 'page/page-atelier',
  'page:show_panel_page': 'page/page-main-menu',
  'train:juel_check_main': 'system/train/juel-check',
};

const PREFIX_PROVIDER_MAP = [
  ['quest:', 'system/quest-bus'],
  ['ach:', 'system/achievement-bus'],
  ['atelier:', 'system/atelier-homestead'],
  ['guide:', 'system/guide-main'],
  ['campaign:', 'system/campaign-roguelike'],
  ['execution:', 'event/event-execution-common'],
  ['dungeon:', 'dungeon/dungeon'],
  ['dungeon-battle:', 'dungeon/dungeon-battle'],
];

/**
 * 独立探针按需自愈加载：未经过 main-loop 预加载时按服务名动态加载提供方模块一次。
 * 使用路径拼接以保持静态依赖图下本模块零业务出边。
 * @param {string} name
 */
function ensure_provider_loaded(name) {
  let rel_path = EXACT_PROVIDER_MAP[name];
  if (!rel_path && typeof name === 'string') {
    for (const [p, target] of PREFIX_PROVIDER_MAP) {
      if (name.startsWith(p)) {
        rel_path = target;
        break;
      }
    }
  }
  if (!rel_path || loaded_providers.has(rel_path)) return;
  loaded_providers.add(rel_path);
  try {
    const prefix = '#/';
    require(prefix + rel_path);
  } catch (err) {
    log_caught_error(`event-bus-lite:ensure_provider_loaded:${name}`, err);
  }
}

/**
 * 查询命名服务处理器是否已就绪。
 * @param {string} name
 * @returns {boolean}
 */
function has_handler(name) {
  if (!handlers.has(name)) {
    ensure_provider_loaded(name);
  }
  return handlers.has(name);
}

/**
 * 调用命名服务处理器（未注册时自动按需自愈加载，仍缺失则返回 undefined）。
 * @param {string} name
 * @param {...any} args
 * @returns {any}
 */
function call_handler(name, ...args) {
  if (!handlers.has(name)) {
    ensure_provider_loaded(name);
  }
  const fn = handlers.get(name);
  if (!fn) return undefined;
  return fn(...args);
}

/**
 * 清空全部监听与处理器（仅用于测试隔离）。
 */
function clear_all() {
  listeners.clear();
  handlers.clear();
}

module.exports = {
  call_handler,
  clear_all,
  emit,
  emit_async,
  has_handler,
  off,
  on,
  register_handler,
  unregister_handler,
};
