/**
 * @file 异界勇者预设包注册总表（plugin-style registry）。
 *
 * 扩展方式：
 *   在本目录新建 `pack-02-xxx.js` 并在下方 `PACK_MODULES` 登记 1 行。
 */
'use strict';

const era_global = require('#/era-utils/era-global');

const pack01Touhou = require('#/data/isekai-rosters/pack-01-touhou');
const pack02BlueArchive = require('#/data/isekai-rosters/pack-02-blue-archive');

const PACK_MODULES = [
  pack01Touhou,
  pack02BlueArchive,
];

const ISEKAI_PACKS = (() => {
  const seen = new Set();
  const list = [];
  for (const mod of PACK_MODULES) {
    if (mod && typeof mod.id === 'string' && !seen.has(mod.id)) {
      seen.add(mod.id);
      list.push(mod);
    }
  }
  return Object.freeze(list);
})();

const PACK_BY_ID = new Map();
const PRESET_BY_KEY = new Map();

for (const pack of ISEKAI_PACKS) {
  PACK_BY_ID.set(pack.id, pack);
  for (const ch of pack.characters || []) {
    if (ch && ch.key && !PRESET_BY_KEY.has(ch.key)) {
      PRESET_BY_KEY.set(ch.key, ch);
    }
  }
}

/** @returns {Array<object>} 全部已注册 IP 预设包 */
function get_all_packs() {
  return [...ISEKAI_PACKS];
}

/** @param {string} pack_id */
function get_pack(pack_id) {
  return PACK_BY_ID.get(String(pack_id || '')) || null;
}

/** @param {string} key 如 'touhou:reimu' */
function get_preset_by_key(key) {
  return PRESET_BY_KEY.get(String(key || '')) || null;
}

/**
 * 解析当前已启用 IP 包内的全部角色预设。
 * @param {string[] | string | null} [enabledPackIds] 不传时读取 global:11（isekai_enabled_packs）
 * @returns {Array<object>}
 */
function get_enabled_presets(enabledPackIds) {
  let raw = enabledPackIds;
  if (raw === undefined || raw === null) {
    raw = era_global.isekai_enabled_packs || '';
  }
  const idList = Array.isArray(raw)
    ? raw.map((x) => String(x).trim()).filter(Boolean)
    : String(raw)
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
  const idSet = new Set(idList);
  const out = [];
  for (const pack of ISEKAI_PACKS) {
    if (!idSet.has(pack.id)) continue;
    for (const ch of pack.characters || []) {
      out.push(ch);
    }
  }
  return out;
}

module.exports = {
  ISEKAI_PACKS,
  get_all_packs,
  get_pack,
  get_preset_by_key,
  get_enabled_presets,
};
