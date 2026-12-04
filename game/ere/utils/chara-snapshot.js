/**
 * @file 角色全量状态无损快照与还原工具（防二周目继承角色在重复战斗/事件中被洗点）。
 *
 * 覆盖 EraElectron 引擎 `addCharacter` 会触及的全部角色二维表：
 *   base / maxbase / abl / talent / cflag / cstr / equip / mark / exp / juel /
 *   callname / relation / ex_talent / portcflag / c_relation。
 *
 * 兼容真实引擎（支持整表 `era.get('cflag:cid')` 读出对象）与精简单测夹具
 * （仅支持标量路径 `era.get('cflag:cid:k')` 时自动退回扫描常用下标段）。
 */

const era = require('#/era-electron');

const CHARA_TABLES = [
  'base',
  'maxbase',
  'abl',
  'talent',
  'cflag',
  'cstr',
  'equip',
  'mark',
  'exp',
  'juel',
  'callname',
  'relation',
  'ex_talent',
  'portcflag',
  'c_relation',
];

const FALLBACK_KEY_RANGES = {
  base: [[0, 15]],
  maxbase: [[0, 15]],
  abl: [[0, 60]],
  talent: [
    [0, 400],
    [1000, 1005],
  ],
  cflag: [
    [0, 1000],
    [9300, 9600],
  ],
  cstr: [[0, 60]],
  equip: [[0, 60]],
  mark: [[0, 15]],
  exp: [[0, 130]],
  juel: [[0, 30]],
  callname: [[-2, 0]],
  ex_talent: [[0, 220]],
  portcflag: [[0, 100]],
};

/**
 * 判断指定角色 ID 是否已在当前存档的角色名册中。
 * @param {number} cid
 * @returns {boolean}
 */
function is_chara_owned(cid) {
  if (typeof era.getAddedCharacters !== 'function') return false;
  const list = era.getAddedCharacters();
  return Array.isArray(list) && list.includes(cid);
}

/**
 * 捕获指定角色的全部二维表快照。
 * @param {number} cid
 * @returns {{cid: number, tables: Record<string, Record<string, any>>}}
 */
function snapshot_chara(cid) {
  const tables = {};
  for (const table of CHARA_TABLES) {
    const raw = era.get(`${table}:${cid}`);
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      tables[table] = { ...raw };
      continue;
    }
    const ranges = FALLBACK_KEY_RANGES[table];
    if (!ranges) continue;
    const bucket = {};
    let has_any = false;
    for (const [start, end] of ranges) {
      for (let k = start; k <= end; k += 1) {
        const val = era.get(`${table}:${cid}:${k}`);
        if (val !== undefined) {
          bucket[k] = val;
          has_any = true;
        }
      }
    }
    if (has_any) {
      tables[table] = bucket;
    }
  }
  return { cid, tables };
}

/**
 * 将快照无损还原到指定角色；同时清理快照后临时写入的多余键值。
 * @param {number} cid
 * @param {{cid: number, tables: Record<string, Record<string, any>>} | null} snap
 */
function restore_chara(cid, snap) {
  if (!snap || !snap.tables) return;
  for (const table of CHARA_TABLES) {
    const saved = snap.tables[table];
    if (!saved) continue;
    const current = era.get(`${table}:${cid}`);
    if (current && typeof current === 'object' && !Array.isArray(current)) {
      for (const k of Object.keys(current)) {
        if (!Object.prototype.hasOwnProperty.call(saved, k)) {
          era.set(`${table}:${cid}:${k}`, table === 'cstr' ? '' : 0);
        }
      }
    }
    for (const [k, v] of Object.entries(saved)) {
      if (v !== undefined) {
        era.set(`${table}:${cid}:${k}`, v);
      }
    }
  }
}

module.exports = {
  CHARA_TABLES,
  is_chara_owned,
  snapshot_chara,
  restore_chara,
};
