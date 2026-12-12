'use strict';

/** 魔炉残响：按本周目炼成记录判重，不按当前库存判重。 */
const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');

const RELICS = Object.freeze([356, 357, 358, 359, 366, 367, 368, 369]);
const MASK = 'cflag:0:9437';
const ECHO = 'cflag:0:9467';
const USED = 'cflag:0:9468';
const CFLAG_SUCCUBUS_ESSENCE = 9430;
const ESSENCE = `cflag:0:${CFLAG_SUCCUBUS_ESSENCE}`;
const COST = 4;
const LIMIT = 2;
const BASE_GOLD = 1000;
const FINAL_GOLD = 2500;
const STOCK_LIMIT = 99;
const bit = (id) => 1 << (id - 350); // 沿用旧档位序，不能按数组下标重新编号
const held = (id) => era.get(`item:${id}`) || 0;

// 天赋以首件有效产物为准。已登记的神装即使满仓也会分解，不占库存。
function eligible_drop(id) {
  return held(id) < STOCK_LIMIT ||
    (RELICS.includes(id) && Boolean((era.get(MASK) || 0) & bit(id)));
}

function status() {
  const mask = era.get(MASK) || 0;
  const points = Math.max(0, Math.min(COST * LIMIT, Math.trunc(era.get(ECHO)) || 0));
  const used = Math.max(0, Math.min(LIMIT, Math.trunc(era.get(USED)) || 0));
  const missing = RELICS.filter((id) => !(mask & bit(id)));
  const remaining = Math.max(0, LIMIT - used);
  const capacity = COST * Math.min(remaining, missing.length);
  return { mask, points, used, remaining, missing, capacity };
}

// 库存满只是暂时不能选，不降低残响上限，也不强制折金。
function redeemable(s) {
  if (s.points < COST || !s.remaining) return 0;
  const space = s.missing.filter((id) => held(id) < STOCK_LIMIT).length;
  return Math.min(Math.floor(s.points / COST), s.remaining, space);
}

function reset_run() {
  for (const key of [MASK, ECHO, USED]) era.set(key, 0);
}

function summary() {
  return { repeats: {}, gained: 0, converted: 0, gold: 0, refunded: 0, full: 0 };
}

function merge(total, part) {
  if (!part) return; // 素材不足，自动改为点金的炉次没有物品
  for (const key of ['gained', 'converted', 'gold', 'refunded', 'full']) {
    total[key] += part[key];
  }
  for (const [id, count] of Object.entries(part.repeats)) {
    total.repeats[id] = (total.repeats[id] || 0) + count;
  }
}

// 同一炉的两次催化掉落或天赋加产按顺序判重，但只返一次精粹。
// 这里只结算实物和周目进度；金币与精粹由调用方按单炉或整批统一入账。
function grant_furnace(drops, total) {
  const items = [];
  let refund = false;
  for (const id of drops) {
    const relic = RELICS.includes(id);
    if (relic) {
      const s = status();
      if (s.mask & bit(id)) {
        refund = true;
        total.repeats[id] = (total.repeats[id] || 0) + 1;
        if (s.points < s.capacity) {
          era.set(ECHO, s.points + 1);
          total.gained++;
          total.gold += BASE_GOLD;
        } else {
          total.gold += FINAL_GOLD;
        }
        continue;
      }
    }

    const stock = held(id);
    if (stock >= STOCK_LIMIT) {
      total.full++;
      continue;
    }
    era.set(`item:${id}`, stock + 1);
    items.push({ id, count: 1, name: era.get(`itemname:${id}`) || `道具${id}` });
    if (!relic) continue;

    // 先入库再登记。自然出新后可用额度可能缩小，只补之前未付的差额。
    era.set(MASK, (era.get(MASK) || 0) | bit(id));
    const { points, capacity } = status();
    if (points > capacity) {
      const excess = points - capacity;
      era.set(ECHO, capacity);
      total.converted += excess;
      total.gold += excess * (FINAL_GOLD - BASE_GOLD);
    }
  }
  if (refund) total.refunded++;
  return items;
}

function credit(base_gold, total) {
  const gold = base_gold + total.gold;
  era_flag.money += gold;
  era_exflag.legit_money += gold;
  if (total.refunded) era.set(ESSENCE, (era.get(ESSENCE) || 0) + total.refunded);
  return gold;
}

function receipt(total) {
  const parts = [];
  const names = Object.entries(total.repeats).map(([id, count]) =>
    `【${era.get(`itemname:${id}`) || id}】×${count}`);
  if (names.length) parts.push(`重复分解：${names.join('、')}`);
  if (total.gained) parts.push(`魔炉残响 +${total.gained} 点`);
  const direct = Object.values(total.repeats).reduce((n, count) => n + count, 0) - total.gained;
  if (direct) parts.push(`${direct} 件直接折金`);
  if (total.converted) parts.push(`多余残响 ${total.converted} 点已补差（每点 ${(FINAL_GOLD - BASE_GOLD).toLocaleString('en-US')} G）`);
  if (total.gold) parts.push(`补偿 ${total.gold.toLocaleString('en-US')} G（已计入收益）`);
  if (total.refunded) parts.push(`返还精粹×${total.refunded}`);
  if (total.full) parts.push(`满仓未入库×${total.full}`);
  if (total.gold) {
    const s = status();
    if (s.points >= COST && s.capacity) {
      const count = redeemable(s);
      parts.push(`现有 ${s.points} 点，` + (count ? `工坊 [70] 可定向炼成 ${count} 件` : '定向炼成前请先腾出库存'));
    } else if (s.capacity) {
      parts.push(`距定向炼成还差 ${COST - s.points} 点`);
    } else {
      parts.push(s.missing.length ? '本周目定向次数已用尽' : '本周目神装已集齐');
    }
  }
  return parts.length ? `｜${parts.join('，')}` : '';
}

function unavailable(id, s = status()) {
  if (!RELICS.includes(id)) return '不在神装清单中';
  if (!s.missing.includes(id)) return '本周目已炼成';
  if (held(id) >= STOCK_LIMIT) return '库存已满';
  if (!s.remaining) return '本周目次数已用尽';
  if (s.points < COST) return `还差 ${COST - s.points} 点`;
  return '';
}

// 定向炼成不走随机炼金、天赋加产或补偿。确认后重新读取资格，不信任菜单旧状态。
function redeem(id) {
  const s = status();
  const reason = unavailable(id, s);
  if (reason) return reason;
  era.set(`item:${id}`, held(id) + 1);
  era.set(MASK, s.mask | bit(id));
  era.set(ECHO, s.points - COST);
  era.set(USED, s.used + 1);
  return '';
}

module.exports = {
  RELICS, COST, LIMIT, BASE_GOLD, FINAL_GOLD, CFLAG_SUCCUBUS_ESSENCE, status, redeemable, reset_run,
  summary, merge, eligible_drop, grant_furnace, credit, receipt, unavailable, redeem,
};
