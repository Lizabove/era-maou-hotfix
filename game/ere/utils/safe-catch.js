/**
 * @file 限频异常日志工具：统一兜底 catch 块，避免静默吞错遮蔽问题。
 */
'use strict';

const era = require('#/era-electron');

const DEFAULT_MAX_LOGS_PER_SCOPE = 5;

/** @type {Map<string, number>} */
const scope_counts = new Map();
let unexpected_error_count = 0;

/**
 * 格式化异常文本。
 * @param {unknown} err
 * @returns {string}
 */
function format_error_message(err) {
  if (err && typeof err === 'object' && 'message' in err && err.message) {
    return String(err.message);
  }
  return String(err);
}

/**
 * 记录兜底 catch 捕获到的异常（同一作用域最多输出前 5 次，防止高频循环刷屏）。
 * @param {string} scope 捕获位置标识（建议 `模块/函数`）
 * @param {unknown} err 捕获到的异常
 * @returns {number} 该作用域累计捕获次数
 */
function log_caught_error(scope, err) {
  const key = scope ? String(scope) : 'unknown';
  const count = (scope_counts.get(key) || 0) + 1;
  scope_counts.set(key, count);

  const is_unexpected = err instanceof TypeError || err instanceof ReferenceError;
  if (is_unexpected) {
    unexpected_error_count += 1;
  }

  if (count <= DEFAULT_MAX_LOGS_PER_SCOPE) {
    const msg = `[safe-catch][${key}] (${count}/${DEFAULT_MAX_LOGS_PER_SCOPE}) ${format_error_message(err)}`;
    const stack = err && typeof err === 'object' && 'stack' in err ? err.stack : undefined;
    if (is_unexpected && era && era.logger && typeof era.logger.warn === 'function') {
      era.logger.warn(msg, stack);
    } else if (era && era.logger && typeof era.logger.debug === 'function') {
      era.logger.debug(msg);
    } else if (is_unexpected && typeof console !== 'undefined' && typeof console.warn === 'function') {
      console.warn(msg, stack);
    }
  }

  return count;
}

/**
 * 重置累计计数（用于自动化长线压测或单测隔离）。
 */
function reset_caught_errors() {
  scope_counts.clear();
  unexpected_error_count = 0;
}

/**
 * 获取各作用域捕获计数快照。
 * @returns {Record<string, number>}
 */
function get_caught_error_stats() {
  return Object.fromEntries(scope_counts.entries());
}

/**
 * 获取意外运行时错误（TypeError / ReferenceError）累计次数。
 * @returns {number}
 */
function get_unexpected_error_count() {
  return unexpected_error_count;
}

module.exports = {
  DEFAULT_MAX_LOGS_PER_SCOPE,
  get_caught_error_stats,
  get_unexpected_error_count,
  log_caught_error,
  reset_caught_errors,
};
