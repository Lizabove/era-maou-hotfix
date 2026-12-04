/**
 * M0 UI intent bridge between game logic and the forked era-electron shell.
 *
 * Emits additive `config.__ui` control metadata over `era.print('', { __ui })`
 * without altering visible classic layout or `text-audit` / `text-style` chains.
 */
'use strict';

const era = require('#/era-electron');

const UI_PROTOCOL_VERSION = 1;

const stats = {
  installed: false,
  count: 0,
  lastOp: null,
  lastPayload: null,
};

function install() {
  if (!era || typeof era.print !== 'function') {
    return { installed: false };
  }
  stats.installed = true;
  return { installed: true };
}

function emit_ui(op, payload, extraConfig) {
  if (!stats.installed || !op || !era || typeof era.print !== 'function') {
    return false;
  }
  const intent = {
    v: UI_PROTOCOL_VERSION,
    op: String(op),
    payload: payload === undefined ? null : payload,
  };
  stats.count += 1;
  stats.lastOp = intent.op;
  stats.lastPayload = intent.payload;
  era.print('', {
    flush: false,
    ...(extraConfig || {}),
    __ui: intent,
  });
  return true;
}

function get_stats() {
  return { ...stats };
}

function reset_stats() {
  stats.count = 0;
  stats.lastOp = null;
  stats.lastPayload = null;
}

module.exports = {
  UI_PROTOCOL_VERSION,
  emit_ui,
  get_stats,
  install,
  reset_stats,
};
