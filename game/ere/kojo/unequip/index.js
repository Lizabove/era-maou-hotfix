/**
 * @file 全库 29 声线 × 18 项装卸器具卸除口上外挂分发器。
 *
 * 仅在 `equip-unequip-state.js` 标记本回合为真实卸除时由 `kojo-system.js` 调用：
 * - 命中该声线 × 该器具的外挂 6 档卸除台词 → 直接播报并返回 1；
 * - 未命中且为 146/148 → 退回 `kojo-urethra-unequip.js` 通用卸除兜底并返回 1；
 * - 未命中且为常规器具 → 返回 0，交回角色主口上既有卸除分支处理。
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const passout_state = require('#/system/train/passout-state');

const g = (k) => era.get(k) || 0;

/** 懒加载并缓存各批次外挂表（缺失批次静默忽略，支持分批合入） */
const BATCH_MODULES = [
  '#/kojo/unequip/unequip-batch-1',
  '#/kojo/unequip/unequip-batch-2',
  '#/kojo/unequip/unequip-batch-3',
  '#/kojo/unequip/unequip-batch-4',
  '#/kojo/unequip/unequip-batch-5',
  '#/kojo/unequip/unequip-batch-6a',
  '#/kojo/unequip/unequip-batch-6b',
  '#/kojo/unequip/unequip-batch-7',
  '#/kojo/unequip/unequip-batch-8',
];

let _merged = null;

function get_tables() {
  if (_merged) return _merged;
  const map = Object.create(null);
  for (const modPath of BATCH_MODULES) {
    try {
      const mod = require(modPath);
      if (mod && typeof mod === 'object') {
        for (const [voiceId, tools] of Object.entries(mod)) {
          if (!map[voiceId]) map[voiceId] = Object.create(null);
          Object.assign(map[voiceId], tools);
        }
      }
    } catch (_) {
      // 尚未落盘的批次静默跳过
    }
  }
  _merged = map;
  return _merged;
}

/** 2..7 档心理阶段判定（与全库新口上 6 档口径一致） */
function tier_of(cid) {
  const love = g(`talent:${cid}:85`) || g(`talent:${cid}:153`);
  const lewd = g(`talent:${cid}:76`);
  const sub = g(`talent:${cid}:327`) || g(`talent:${cid}:77`);
  const obey = g(`abl:${cid}:10`);
  const lust = g(`palam:${cid}:5`);
  if (love && (lewd || sub)) return 7;
  if (lewd) return 6;
  if (love) return 5;
  if (obey >= 3 || sub) return 4;
  if (lust >= 3000 || obey >= 2) return 3;
  return 2;
}

/**
 * 尝试播报指定声线 × 器具的卸除口上。
 * @param {number} voice_num `local - 100`（如 0..34, 901..905）
 * @param {number} com 指令号（18 项装卸器具之一）
 * @param {(n: number) => number} [rand]
 * @returns {Promise<number>} 1=已播报 / 0=未命中（交回主口上）
 */
async function try_emit_equip_unequip_kojo(voice_num, com, rand) {
  const cid = era_flag.target;
  if ((era.get('flag:7') || 0) <= 0) return 0;
  if (passout_state.get(cid) > 0) return 0;
  // 卸除 45 口塞本身时 tequip:45 已为 0，可以发声；其余器具仍受口球静音门控
  if (com !== 45 && g(`tequip:${cid}:45`)) return 0;
  if (g(`tequip:${cid}:89`) || g(`tequip:${cid}:55`)) return 0;

  // K904 菲娅复用 K19 菲娅卸除表
  const key = String(voice_num === 904 ? 19 : voice_num);
  const tables = get_tables();
  const voiceTable = tables[key];
  const entry = voiceTable && (voiceTable[com] || voiceTable[String(com)]);
  if (entry) {
    const t = tier_of(cid);
    const val = entry[t] || entry[String(t)] || entry[4] || entry[2];
    let line = '';
    if (Array.isArray(val) && val.length > 0) {
      const fn = typeof rand === 'function' ? rand : (n) => Math.floor(Math.random() * n);
      line = val[fn(val.length) % val.length];
    } else if (typeof val === 'string') {
      line = val;
    }
    if (line) {
      await era.printAndWait(line);
      return 1;
    }
  }

  // 146/148 兜底回落至通用尿道卸除口上
  if (com === 146 || com === 148) {
    return require('#/kojo/kojo-urethra-unequip').emit_urethra_unequip_kojo(com, rand);
  }
  return 0;
}

module.exports = {
  try_emit_equip_unequip_kojo,
  get_tables,
};
