/**
 * @file 《魔王调教典》扩写层的合并口与校验辅助。
 *
 * 现行架构中全十五章正文已统一收拢在 `data/help-topic-catalog.js`（单源整章），
 * 本模块保留对 `data/tutorial/expand-a.js` ~ `expand-c.js` 的兼容合并接口
 * （同时兼容 `[新增行…]` 与 `{ lulum_more, manual_more, tips_more }` 两种导出格式），
 * 防止探针或旧扩展层因结构不匹配而空跑。
 */

const PART_LOADERS = {
  a: () => require('#/data/tutorial/expand-a'),
  b: () => require('#/data/tutorial/expand-b'),
  c: () => require('#/data/tutorial/expand-c'),
};

const PARTS = Object.keys(PART_LOADERS);

/**
 * 从兼容导出对象中提取有效行列表。
 * @param {unknown} entry
 * @returns {string[]}
 */
function extract_entry_lines(entry) {
  if (Array.isArray(entry)) {
    return entry.filter((s) => typeof s === 'string' && s.trim().length > 0);
  }
  if (entry && typeof entry === 'object') {
    const out = [];
    for (const key of ['lulum_more', 'manual_more', 'tips_more']) {
      if (Array.isArray(entry[key])) {
        for (const s of entry[key]) {
          if (typeof s === 'string' && s.trim().length > 0) out.push(s);
        }
      }
    }
    return out;
  }
  return [];
}

/**
 * @returns {Record<string, string[]>} { 章 id: string[] }
 */
function load_expansions() {
  /** @type {Record<string, string[]>} */
  const merged = {};
  for (const part of PARTS) {
    let mod = null;
    try {
      mod = PART_LOADERS[part]();
    } catch (_) {
      continue;
    }
    const raw = (mod && mod.default) || mod || {};
    const table =
      raw.EXPAND_A || raw.EXPAND_B || raw.EXPAND_C || raw;
    for (const [id, entry] of Object.entries(table)) {
      const lines = extract_entry_lines(entry);
      if (lines.length === 0) continue;
      if (!merged[id]) merged[id] = [];
      merged[id].push(...lines);
    }
  }
  return merged;
}

module.exports = { load_expansions, extract_entry_lines, PARTS };
