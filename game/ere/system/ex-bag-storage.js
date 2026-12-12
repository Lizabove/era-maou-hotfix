'use strict';

const era = require('#/era-electron');

const ITEM_FIRST_SLOT = 560;
const ITEM_SLOT_COUNT = 5;
const STOCK_LIMIT = 99;

/**
 * 未指定 owner 时收缴城内未上锁的待机行囊；指定时是玩家主动退回自己的道具。
 * 预览与实收共用逐件容量，未入库的物品连同未鉴定标记留在原槽，不清理未知编码。
 */
function return_bag_items({ owner, exclude, slot, preview = false } = {}) {
  const sweep = owner === undefined;
  const people = sweep ? (era.getAddedCharacters ? era.getAddedCharacters() : []) : [owner];
  const stocks = new Map();
  const ids = [];
  let kept = 0;
  for (const cid of people) {
    if (sweep) {
      if (cid <= 0 || cid === exclude) continue;
      if ((era.get(`cflag:${cid}:1`) || 0) !== 0) continue;
      if (era.get(`cflag:${cid}:9438`) === 1) continue;
    }
    for (let i = ITEM_FIRST_SLOT; i < ITEM_FIRST_SLOT + ITEM_SLOT_COUNT; i += 1) {
      if (slot !== undefined && i !== slot) continue;
      const source = `cflag:${cid}:${i}`;
      const raw = era.get(source) || 0;
      if (!raw) continue;
      const id = raw > 1000 ? raw - 1000 : raw;
      if (!Number.isInteger(id) || id < 400 || id > 423) {
        if (!sweep) kept += 1;
        continue;
      }
      const dest = `item:${id}`;
      const count = stocks.get(id) ?? (era.get(dest) || 0);
      if (count >= STOCK_LIMIT) {
        kept += 1;
        continue;
      }
      stocks.set(id, count + 1);
      ids.push(id);
      if (!preview) {
        era.set(dest, count + 1);
        era.set(source, 0);
      }
    }
  }
  return { ids, kept };
}

module.exports = { ITEM_FIRST_SLOT, ITEM_SLOT_COUNT, return_bag_items };
