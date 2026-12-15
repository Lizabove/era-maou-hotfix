/**
 * @file 高阶装备的等级表与防具减伤。只读，供商店、悬停、角色面板与战斗共用。
 */
'use strict';

const { EQUIP_DATABASE } = require('#/data/equip-database');

// 存档允许保留的强化等级。进度门槛只管下一次付款，不参与读档和换装。
const MAX_WEAPON_ARMOR_LV = 50;
const MAX_RING_LV = 30;

// v1.1.1 原始解锁等级，键是 Item.yml 道具号，不是装备识别号。
const HIGH_EQUIP_REQ_LV = Object.freeze({
  610: 90, 611: 115, 612: 130, 613: 160, 614: 190, 615: 220, 616: 260,
  617: 295, 618: 330, 619: 370, 620: 400, 621: 430, 622: 465, 623: 500,
  630: 90, 631: 125, 632: 160, 633: 195, 634: 230, 635: 270,
  636: 315, 637: 360, 638: 400, 639: 440, 640: 475, 641: 500,
  323: 100, 324: 100, 325: 180, 326: 180, 327: 260,
  328: 280, 329: 340, 330: 380, 331: 450, 332: 500,
});

// 高阶道具原价已在装备表中，普通装备及限定奖励不随此表上架。
function high_equip_prices(slot) {
  const prices = {};
  for (const id of Object.keys(HIGH_EQUIP_REQ_LV)) {
    const row = EQUIP_DATABASE[Number(id) - 300];
    if (row.部位 === slot) prices[id] = row.价格;
  }
  return prices;
}

// 档位取装备自身的等级要求，不随穿戴者或魔王升级而改变。
const ARMOR_TIERS = [
  { min: 450, hpCap: 45, enCap: 48 },
  { min: 350, hpCap: 40, enCap: 42 },
  { min: 250, hpCap: 35, enCap: 37 },
  { min: 150, hpCap: 30, enCap: 32 },
  { min: 90, hpCap: 25, enCap: 27 },
];

/**
 * @param {number} equipId 防具识别号（道具号减 300）
 * @param {number} enhancement 槽位强化等级
 */
function get_armor_mitigation(equipId, enhancement) {
  const row = EQUIP_DATABASE[equipId];
  if (!row || row.部位 !== 2) return { hp: 0, en: 0, hpCap: 0, enCap: 0 };
  const required = HIGH_EQUIP_REQ_LV[equipId + 300] || 0;
  const tier = ARMOR_TIERS.find((t) => required >= t.min);
  const { hpCap, enCap } = tier || { hpCap: 22, enCap: 24 };
  const lv = Math.min(MAX_WEAPON_ARMOR_LV, Math.max(0, Math.floor(enhancement || 0)));
  function reduction(damage, ordinaryCap, cap) {
    const base = Math.min(cap, Math.max(3, Math.floor((100 - damage) * 0.7)));
    if (!tier) return Math.min(ordinaryCap, base + lv);
    // 普通上限以内保留每级 +1，避免旧档同级变弱；高阶剩余部分逐步成长至 +50。
    const early = Math.max(0, ordinaryCap - base);
    if (lv <= early) return base + lv;
    const start = base + early;
    return start + Math.floor(((cap - start) * (lv - early)) / (MAX_WEAPON_ARMOR_LV - early));
  }
  return {
    hp: reduction(row.防御伤害 || 96, 22, hpCap),
    en: reduction(row.气力伤害 || 98, 24, enCap),
    hpCap,
    enCap,
  };
}

module.exports = {
  HIGH_EQUIP_REQ_LV,
  MAX_WEAPON_ARMOR_LV,
  MAX_RING_LV,
  high_equip_prices,
  get_armor_mitigation,
};
