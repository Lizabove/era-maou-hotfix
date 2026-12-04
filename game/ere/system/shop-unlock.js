/**
 * @file 商店解锁的读写层（0.5.0 需求 3，2026-10-25）。
 *
 * 存储只有一格：`global:shop_spend`（累计消费，跨存档/跨周目）——操作者拍板
 * 「按现在系统走，global.sav 反正是有的」。级别由消费额**算**出来，不另存
 * 位图：未解锁的货不显示，玩家没法「买齐本级」，用消费额做门槛才不会自相矛盾。
 *
 * 为什么要 try/catch 包住写入：商店是高频路径，任何一个格子没登记（例如
 * 老档或剪裁过的 yml）都会让整次购买抛错。解锁只是增益层，写不进去也不该
 * 毁掉一次购买——同 `quest-bus` / `achievement-bus` 的既有口径。
 */
const era = require('#/era-electron');
const { TIERS, tier_of, next_tier } = require('#/data/shop-tiers');
const { merit_owned } = require('#/system/merit-rules');
const { log_caught_error } = require('#/utils/safe-catch');

/** 累计消费（global 名字） */
const KEY = 'global:shop_spend';

/** @returns {number} 累计消费 */
function get_spend() {
  return era.get(KEY) || 0;
}

/**
 * 记一笔消费（退款传负数）。
 * @param {number} amount 金额（正=花出去，负=退款）
 */
function add_spend(amount) {
  if (!amount) return;
  try {
    const next = Math.max(0, get_spend() + amount);
    era.set(KEY, next);
  } catch (_) {
    /* 增益层：写不进去不影响购买 */
    log_caught_error('system/shop-unlock:add_spend', _);
  }
}

/** @returns {number} 当前已解锁级别（1 起；买断「黑市通行证」时直通满级） */
function unlocked_level() {
  if (merit_owned('blackmarket')) return TIERS.length;
  const spend = get_spend();
  let level = 1;
  for (const tier of TIERS) {
    if (spend >= tier.threshold) level = Math.max(level, tier.level);
  }
  return level;
}

/**
 * 该道具当前是否锁着（表外编号恒为「不锁」，保旧行为）。
 * @param {number} item_id 道具编号
 * @returns {boolean}
 */
function is_locked(item_id) {
  const tier = tier_of(item_id);
  if (tier === 0) return false;
  return tier > unlocked_level();
}

/**
 * 商店页眉的一行进度文案（无下一级时给「已全解锁」）。
 * @returns {string}
 */
function progress_text() {
  const level = unlocked_level();
  const next = next_tier(level);
  const spend = get_spend();
  if (!next) return `商品解锁　Lv${level}／Lv${TIERS.length}　已全部解锁`;
  const need = next.threshold - spend;
  return `商品解锁　Lv${level}／Lv${TIERS.length}　距 Lv${next.level}「${next.name}」还差 ${need} G（累计 ${spend} / ${next.threshold} G）`;
}

module.exports = {
  KEY,
  get_spend,
  add_spend,
  unlocked_level,
  is_locked,
  progress_text,
};
