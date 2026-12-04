const era = require('#/era-electron');

/**
 * 按本轮增量结算射精槽，返回普通（1）或大量（2）射精档位。
 * BASE 写入会立即封顶，必须在写回之前分档并扣除已射出的量。
 * index：2 为角色射精槽，4 为触手、兽奸与怪物共用的射精槽。
 *
 * 【2026-10-29 拍板 B】射精量强化（TALENT:351）接线 —— **档位 +等级**。
 *
 * AM 原文两处，说的是同一件事：
 *   - `TRAIN/SETFLAG_EVENT.ERB:5327-5329`（射精ランク判定之后）
 *       `;射精量強化(上限突破で射精ランクを強化する)`
 *       `SIF TALENT:ARG:射精量強化 && PENIS(ARG)` → `LOCAL += TALENT:ARG:射精量強化`
 *   - `TRAIN/EVENT_SHOOT.ERB:2873-2875`（射精发生时）
 *       `SIF NOWEX:射精 && TALENT:射精量強化` → `NOWEX:射精 += 1`
 * 注意 AM 的「上限突破」是**抬档位**，不是把槽上限调大——直接加 maxbase 反而更难
 * 出大量射精（`total > max` 更难成立），故本作按原意实现为档位加成。
 *
 * 边界：
 *   - `grade === 0`（本回合没到射精线）**不加档**：AM 那两条都写在「已经射了」之后
 *     （`SIF NOWEX:射精`），不能凭空变出射精。
 *   - 只有 `index === 2`（角色自己的射精槽）吃这条；index 4（触手/兽奸共用槽）不吃，
 *     AM 的判定是 `TALENT:ARG` 本人的素质。
 *   - 本作下游只有「普通 / 大量」两档，故封顶 2（AM 的 NOWEX:射精 能到 4，但本作没有
 *     3/4 档的任何表现，放开只会产生无人消费的档位）。
 *   - 仍要求有阴茎（`TALENT:121/122`）：2026-10-29 已给 351 加了授予门与历史清洗，
 *     这里再挡一道，防老存档/外部写入绕过。
 */
function settle_ejaculation_gauge(cid, amount, index = 2) {
  const address = `base:${cid}:${index}`;
  const total = (era.get(address) || 0) + amount;
  const max = era.get(`maxbase:${cid}:${index}`) || 0;
  let grade = total > max * 2 ? 2 : total > max ? 1 : 0;
  if (grade > 0 && index === 2) {
    const has_penis =
      (era.get(`talent:${cid}:121`) || 0) !== 0 ||
      (era.get(`talent:${cid}:122`) || 0) !== 0;
    const ejac_up = era.get(`talent:${cid}:351`) || 0;
    if (has_penis && ejac_up > 0) {
      grade = Math.min(2, grade + ejac_up);
    }
  }
  const remaining = grade
    ? Math.min(Math.max(total - max * grade, 0), max - 1)
    : total;
  era.set(address, remaining);
  return grade;
}

module.exports = { settle_ejaculation_gauge };
