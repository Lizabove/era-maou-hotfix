/**
 * @file 专属角色独立染色与随机勇者四阶品质染色助手（v0.8.1）。
 *
 * 1. 专属角色（12名具名女主角 17/20/21/22/23/24/31/32/33/34/35/37 + 10名远征位面首领 cflag:9387=1..10）及其直属后代（专属血裔）：
 *    - 独立为最高优先级的 `unique` 档位，专属皇家绯樱粉（#ff77aa），彻底与随机勇者四档颜色解耦。
 *    - 专属血裔仅在染色与标签上保留粉名，不改变 `is_unique_character` 对本体角色的判定语义。
 * 2. 随机勇者正统 2×2 四档稀有度（CFLAG:9319 = 1..4，由【容易陷落(73)】×【精锐英杰(268)】正交构成）：
 *    - 4 legendary（🟡橙品传说，7%）：容易陷落(1) + 精锐英杰(1) -> #ff9900
 *    - 3 epic      （🟣紫品天骄，18%）：心防坚毅(0) + 精锐英杰(1) -> #c766ff
 *    - 2 rare      （🔵蓝品名家，25%）：容易陷落(1) + 寻常战力(0) -> #33aaff
 *    - 1 common    （⚪白品杂鱼，50%）：心防寻常(0) + 寻常战力(0) -> #e0e0e0
 */

'use strict';

const era = require('#/era-electron');
const { maternal_profile } = require('#/chara/lineage-identity');

const CFLAG_RARITY_TIER = 9319;

const UNIQUE_HEROINE_IDS = new Set([17, 20, 21, 22, 23, 24, 31, 32, 33, 34, 35, 37]);

const RARITY_COLORS = Object.freeze({
  unique: '#ff77aa',    // 👑 专属角色（皇家绯樱粉）
  isekai: '#2ee6c5',    // ✦ 异界勇者（星海青）
  legendary: '#ff9900', // 🟡 橙品传说
  epic: '#c766ff',      // 🟣 紫品天骄
  rare: '#33aaff',      // 🔵 蓝品名家
  common: '#e0e0e0',    // ⚪ 白品杂鱼
});

const RARITY_LABELS = Object.freeze({
  unique: '专属角色',
  isekai: '异界勇者',
  legendary: '橙品传说',
  epic: '紫品天骄',
  rare: '蓝品名家',
  common: '白品杂鱼',
});

/**
 * 判断指定角色是否为专属角色（12名具名女主角或10名远征位面首领）
 * @param {number} cid
 * @returns {boolean}
 */
function is_unique_character(cid) {
  if (!cid || cid <= 0) return false;
  if (UNIQUE_HEROINE_IDS.has(cid)) return true;
  if (is_isekai_character(cid)) return false;
  const boss_stage = era.get(`cflag:${cid}:9387`) || 0;
  return boss_stage >= 1 && boss_stage <= 10;
}

/**
 * 判断指定角色是否为异界召唤/来袭勇者。兼容旧档只带一项来源标记。
 * @param {number} cid
 * @returns {boolean}
 */
function is_isekai_character(cid) {
  if (!cid || cid <= 0) return false;
  return era.get(`cflag:${cid}:999`) === 1 || era.get(`talent:${cid}:1000`) === 1;
}

// 咒印是共享的战斗素质，不能把持印的异界勇者、重复征伐精锐当作唯一首领。
function can_be_campaign_boss(cid) {
  return cid > 0 && cid < 200 && !is_isekai_character(cid) &&
    !era.get(`talent:${cid}:220`);
}

/**
 * 判断指定角色是否为专属角色（12名具名女主角或10名远征位面首领）的直属后代。
 * 仅用于保留皇家绯樱粉（#ff77aa）与「专属血裔」标签，不改变 `is_unique_character` 语义。
 * @param {number} cid
 * @returns {boolean}
 */
function is_unique_lineage_offspring(cid) {
  if (!cid || cid <= 0) return false;
  if ((era.get(`ex_talent:${cid}:2`) || 0) === 0) return false;
  const mother = maternal_profile(cid);
  if (!mother || mother.pending) return false;
  if (UNIQUE_HEROINE_IDS.has(mother.cid)) return true;
  const boss_stage = mother.boss || 0;
  return boss_stage >= 1 && boss_stage <= 10;
}

/**
 * 判断指定角色的品质分级（专属角色及专属血裔返回 'unique'，异界勇者返回 'isekai'，随机勇者返回四档之一）
 * @param {number} cid
 * @returns {'unique'|'isekai'|'legendary'|'epic'|'rare'|'common'|null}
 */
function get_hero_rarity(cid) {
  if (!cid || cid <= 0) return null;
  if (is_unique_character(cid) || is_unique_lineage_offspring(cid)) return 'unique';
  if (is_isekai_character(cid)) return 'isekai';

  const explicit_tier = era.get(`cflag:${cid}:${CFLAG_RARITY_TIER}`) || 0;
  if (explicit_tier >= 4) return 'legendary';
  if (explicit_tier === 3) return 'epic';
  if (explicit_tier === 2) return 'rare';
  if (explicit_tier === 1) return 'common';

  const easy_fall = (era.get(`talent:${cid}:73`) || 0) === 1;
  const combat_ace = (era.get(`talent:${cid}:268`) || 0) === 1;
  if (easy_fall && combat_ace) return 'legendary';
  if (!easy_fall && combat_ace) return 'epic';
  if (easy_fall && !combat_ace) return 'rare';
  return 'common';
}

/**
 * 获取指定角色的名字显示颜色
 * @param {number} cid
 * @returns {string|undefined}
 */
function get_hero_name_color(cid) {
  const r = get_hero_rarity(cid);
  return r ? RARITY_COLORS[r] : undefined;
}

/**
 * 获取指定角色的稀有度中文标签
 * @param {number} cid
 * @returns {string}
 */
function get_hero_rarity_label(cid) {
  if (!cid || cid <= 0) return '';
  if (UNIQUE_HEROINE_IDS.has(cid)) return '专属女主';
  if (is_isekai_character(cid)) return RARITY_LABELS.isekai;
  const boss_stage = era.get(`cflag:${cid}:9387`) || 0;
  if (boss_stage >= 1 && boss_stage <= 10) return '位面首领';
  if (is_unique_lineage_offspring(cid)) return '专属血裔';
  const r = get_hero_rarity(cid);
  return r ? RARITY_LABELS[r] : '';
}

module.exports = {
  CFLAG_RARITY_TIER,
  UNIQUE_HEROINE_IDS,
  RARITY_COLORS,
  RARITY_LABELS,
  is_unique_character,
  is_unique_lineage_offspring,
  is_isekai_character,
  can_be_campaign_boss,
  get_hero_rarity,
  get_hero_name_color,
  get_hero_rarity_label,
};
