/**
 * @file 调教与口上通用的身高门（cflag:cid:453）、种族体格兜底与统一地文分发模块。
 *
 * Batch 1 冻结契约：
 * - 身高单位统一为 0.1cm（与 `cflag:cid:453` 一致，例如 1630 = 163.0cm）。
 * - 判定逻辑与词库数据（`#/data/stature-flavor-lines`）解耦，各 `com-*.js` 仅调用统一钩子。
 * - 内置按槽位防连撞轮换器 `pick_stature_line`，保证同类指令连点不逐字复读。
 */
const era = require('#/era-electron');
const { STATURE_FLAVOR_LINES } = require('#/data/stature-flavor-lines');
const passout_state = require('#/system/train/passout-state');

const PETITE_VS_TALLER_MIN_DIFF = 40; // 目标至少高于娇小主角 4.0cm
const DWARF_DOMINANCE_MIN_DIFF = 120; // 正常/高大主角 vs 矮人族保底高出 12.0cm
const HOBBIT_DOMINANCE_MIN_DIFF = 120; // 正常/高大主角 vs 霍比特人保底高出 12.0cm
const TALL_GAP_MIN_DIFF = 200; // 正常/高大主角 vs 非矮种族显著身高差 >= 20.0cm
const REVERSE_TALL_MIN_DIFF = 120; // 目标明显高于正常主角 >= 12.0cm
const TIPTOE_MIN_DIFF = 80; // 踮起脚尖动作要求对方至少高出 8.0cm

const LAST_PICKED = new Map();

/**
 * 读取角色实际身高（单位 0.1cm，未生成时为 0）。
 * @param {number} cid
 * @returns {number}
 */
function get_height10(cid) {
  return era.get(`cflag:${cid}:453`) || 0;
}

/**
 * 判断目标是否属于天生矮小种族/体型（霍比特人 10 / 矮人 11 / 小人体型 263）。
 * @param {number} cid
 * @returns {boolean}
 */
function is_short_race(cid) {
  const race = era.get(`talent:${cid}:314`) || 0;
  return (
    race === 10 ||
    race === 11 ||
    (era.get(`talent:${cid}:263`) || 0) === 1
  );
}

/**
 * 判断目标是否为巨人血统/巨型魔物人形（talent:220 && talent:319 === 7）。
 * @param {number} cid
 * @returns {boolean}
 */
function is_giant_stature(cid) {
  return (
    (era.get(`talent:${cid}:220`) || 0) === 1 &&
    (era.get(`talent:${cid}:319`) || 0) === 7
  );
}

/**
 * 娇小男性主角的体格关系分档：
 * - `'shorter_than_target'`：主角明显矮于目标（允许输出「矮上一截 / 微曲双膝」等身高差地文）
 * - `'same_or_taller'`：主角虽具娇小素质，但目标同为娇小/矮种族或实测不比主角高 4cm（走兜底分支）
 * - `'none'`：非娇小男性主角
 *
 * @param {number} player
 * @param {number} target
 * @returns {'shorter_than_target'|'same_or_taller'|'none'}
 */
function get_petite_player_tier(player, target) {
  const is_petite_male =
    (era.get(`talent:${player}:122`) || 0) === 1 &&
    (era.get(`talent:${player}:100`) || 0) === 1;
  if (!is_petite_male) return 'none';

  const target_petite = (era.get(`talent:${target}:100`) || 0) === 1;
  if (target_petite || is_short_race(target)) return 'same_or_taller';

  const ph = get_height10(player);
  const th = get_height10(target);
  if (ph > 0 && th > 0 && th < ph + PETITE_VS_TALLER_MIN_DIFF) {
    return 'same_or_taller';
  }
  return 'shorter_than_target';
}

/**
 * 非娇小主角的体格差主导分档（Batch 1 冻结全量枚举）：
 * - `'male_dwarf'`：正常/高大男性主角 × 矮人族（race 11，高出 >= 12cm 或无身高数据）
 * - `'male_hobbit'`：正常/高大男性主角 × 霍比特人（race 10，高出 >= 12cm 或无身高数据）
 * - `'male_tall_gap'`：正常/高大男性主角 × 显著矮小目标（高出 >= 20cm）
 * - `'female_dwarf'`：高挑女/扶她主角 × 矮人族（高出 >= 12cm 或无身高数据）
 * - `'female_tall_gap'`：高挑女/扶她主角 × 显著矮小目标（高出 >= 20cm）
 * - `'reverse_tall_target'`：正常主角 × 明显更高挑目标（目标高出 >= 12cm 或巨人血统）
 * - `'none'`：不适用
 *
 * @param {number} player
 * @param {number} target
 * @returns {'male_dwarf'|'male_hobbit'|'male_tall_gap'|'female_dwarf'|'female_tall_gap'|'reverse_tall_target'|'none'}
 */
function get_dominance_stature_tier(player, target) {
  if ((era.get(`talent:${player}:100`) || 0) === 1) return 'none';

  const is_male = (era.get(`talent:${player}:122`) || 0) === 1;
  const race = era.get(`talent:${target}:314`) || 0;
  const ph = get_height10(player);
  const th = get_height10(target);
  const has_both = ph > 0 && th > 0;
  const diff = has_both ? ph - th : 0;

  if (race === 11 && (!has_both || diff >= DWARF_DOMINANCE_MIN_DIFF)) {
    return is_male ? 'male_dwarf' : 'female_dwarf';
  }
  if (is_male && race === 10 && (!has_both || diff >= HOBBIT_DOMINANCE_MIN_DIFF)) {
    return 'male_hobbit';
  }
  if (has_both && diff >= TALL_GAP_MIN_DIFF) {
    return is_male ? 'male_tall_gap' : 'female_tall_gap';
  }
  if (is_giant_stature(target) || (has_both && th - ph >= REVERSE_TALL_MIN_DIFF)) {
    return 'reverse_tall_target';
  }
  return 'none';
}

/**
 * 兼容旧入口：仅针对正常男性主角返回 `'dwarf'|'tall_gap'|'none'`。
 * @param {number} player
 * @param {number} target
 * @returns {'dwarf'|'tall_gap'|'none'}
 */
function get_tall_male_dominance_tier(player, target) {
  const tier = get_dominance_stature_tier(player, target);
  if (tier === 'male_dwarf') return 'dwarf';
  if (tier === 'male_hobbit' || tier === 'male_tall_gap') return 'tall_gap';
  return 'none';
}

/**
 * 判断目标是否需要「踮起脚尖」才够得到调教者（用于接吻、初吻与站立位演出）。
 * @param {number} player
 * @param {number} target
 * @returns {boolean}
 */
function should_tiptoe(player, target) {
  const ph = get_height10(player);
  const th = get_height10(target);
  if (ph > 0 && th > 0) {
    return ph - th >= TIPTOE_MIN_DIFF;
  }
  return (
    (era.get(`talent:${target}:100`) || 0) === 1 &&
    (era.get(`talent:${player}:100`) || 0) === 0
  );
}

/**
 * 防连撞轮换器：从候选池中随机取一句，长度 > 1 时保证不与上次同槽位重复。
 * @param {string} slot_key
 * @param {string[]} pool
 * @param {(n: number) => number} [rand]
 * @returns {string}
 */
function pick_stature_line(slot_key, pool, rand) {
  if (!Array.isArray(pool) || pool.length === 0) return '';
  if (pool.length === 1) return pool[0];
  const r = typeof rand === 'function' ? rand : (n) => Math.floor(Math.random() * n);
  const last = LAST_PICKED.has(slot_key) ? LAST_PICKED.get(slot_key) : -1;
  let idx = r(pool.length);
  if (idx === last) {
    idx = (idx + 1 + r(pool.length - 1)) % pool.length;
  }
  LAST_PICKED.set(slot_key, idx);
  return pool[idx];
}

/**
 * Batch 1~3 回落链：若某横向分档在当前批次尚未单列词库，则优雅回落至最贴合的通用池，
 * 供 Batch 4 无缝补满而不必改动任何 `com-*.js` 调用点。
 */
const TIER_FALLBACK = {
  female_dwarf: 'female_tall_gap',
};

/**
 * 统一地文发射钩子：按场景、双方体格分档与陷落态从纯数据池取 1 句并输出。
 * @param {string} scene 场景键（如 'hand' / 'mouth' / 'paizuri' / 'cowgirl' / 'norm' / 'rear' / 'seat' / 'reverse_ride' / 'anal_norm'）
 * @param {number} player 调教者 ID
 * @param {number} target 目标 ID
 * @param {object} ctx `{ p_name, t_name, fallen, shape, bust_phrase, rand }`
 * @returns {boolean} 是否实际输出了地文
 */
function emit_stature_flavor(scene, player, target, ctx = {}) {
  if (passout_state.is_passed_out(target)) return false;
  const scene_table = STATURE_FLAVOR_LINES[scene];
  if (!scene_table) return false;

  const fallen = Boolean(ctx.fallen);
  const shape = ctx.shape || 0;
  const is_huge = shape === 1 || shape === 4;
  const state_key = fallen ? 'high' : 'low';

  let bucket_key = null;
  const petite_tier = get_petite_player_tier(player, target);
  if (petite_tier === 'shorter_than_target') {
    bucket_key = is_huge && scene_table.petite_shorter_huge ? 'petite_shorter_huge' : 'petite_shorter';
  } else if (petite_tier === 'same_or_taller') {
    bucket_key = is_huge && scene_table.petite_same_huge ? 'petite_same_huge' : 'petite_same';
  } else {
    const dom_tier = get_dominance_stature_tier(player, target);
    if (dom_tier !== 'none') {
      bucket_key = scene_table[dom_tier]
        ? dom_tier
        : TIER_FALLBACK[dom_tier] && scene_table[TIER_FALLBACK[dom_tier]]
          ? TIER_FALLBACK[dom_tier]
          : null;
    }
  }

  if (!bucket_key || !scene_table[bucket_key]) return false;
  const bucket = scene_table[bucket_key];
  const pool = Array.isArray(bucket) ? bucket : bucket[state_key];
  if (!Array.isArray(pool) || pool.length === 0) return false;

  const raw = pick_stature_line(`${scene}:${bucket_key}:${state_key}`, pool, ctx.rand);
  if (!raw) return false;

  const text = raw
    .replaceAll('{P}', ctx.p_name || '')
    .replaceAll('{T}', ctx.t_name || '')
    .replaceAll('{BUST}', ctx.bust_phrase || '温热的怀抱中');
  era.print(text);
  return true;
}

module.exports = {
  DWARF_DOMINANCE_MIN_DIFF,
  HOBBIT_DOMINANCE_MIN_DIFF,
  PETITE_VS_TALLER_MIN_DIFF,
  REVERSE_TALL_MIN_DIFF,
  TALL_GAP_MIN_DIFF,
  TIPTOE_MIN_DIFF,
  emit_stature_flavor,
  get_dominance_stature_tier,
  get_height10,
  get_petite_player_tier,
  get_tall_male_dominance_tier,
  is_giant_stature,
  is_short_race,
  pick_stature_line,
  should_tiptoe,
};
