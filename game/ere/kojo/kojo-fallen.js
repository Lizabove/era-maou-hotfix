/**
 * @file 陷落判定（口上共用的最小语义层）。
 *
 * 背景：口上里「沉沦状态」有两档，写成了两个 TALENT：
 *   - `talent:cid:76` = **淫乱陷落**
 *   - `talent:cid:85` = **爱慕陷落**
 * 两者是并列的终点，不是先后关系（淫乱分支 76=1、85=0 是常态）。
 *
 * 历史写法一律只判 85：
 *     if (era.get(`talent:${target}:85`) === 1) { …顺从版… } else { …反抗版… }
 * 于是**淫乱陷落的角色掉进反抗版**——已沉沦却说「住手…不要看…」。
 * 这类漏判在 `kojo-k5/k7/k8/k9/k11` 里成批存在（审计 H-剑 M2）。
 *
 * 约定：只要是「已沉沦 → 走沉沦版」的分叉，一律用 {@link is_fallen}，
 * 不要直接写 85 判断；需要细分两档时用 {@link fallen_tier}。
 */

const era = require('#/era-electron');

/**
 * 是否已陷落（爱慕 85 或 淫乱 76，任一成立）。
 * @param {number} cid 角色 ID
 * @returns {boolean}
 */
function is_fallen(cid) {
  if (!cid || cid <= 0) return false;
  return (
    (era.get(`talent:${cid}:76`) || 0) !== 0 ||
    (era.get(`talent:${cid}:85`) || 0) !== 0
  );
}

/**
 * 陷落档位。
 * @param {number} cid 角色 ID
 * @returns {'lewd'|'love'|null} `lewd` = 淫乱(76)，`love` = 爱慕(85)，`null` = 未陷落
 */
function fallen_tier(cid) {
  if (!cid || cid <= 0) return null;
  if ((era.get(`talent:${cid}:76`) || 0) !== 0) return 'lewd';
  if ((era.get(`talent:${cid}:85`) || 0) !== 0) return 'love';
  return null;
}

module.exports = { is_fallen, fallen_tier };
