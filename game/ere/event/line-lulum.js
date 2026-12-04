/**
 * @file 露露姆（cid 37，银发巨乳萝莉魅魔 · 专属女仆）角色线每日推进（结局族 21）。
 *
 * 线值：`EX_FLAG:2821` = `era_exflag.route_37`（2800 + 21 = 2821）。
 * 段落数据：`data/ending-lines/21.js`（恋慕 1-9 / 淫乱 11-20，共 19 段）。
 *
 * 计数器（`yml/PortCFlag.yml` 登记 id 46-47）：
 *   - `露露姆·相处天数`：在场每日 +1；
 *   - `露露姆·笔记`：实战笔记页数，定线起步后在计数档每日 +1。
 *
 * 【2026-10-30 修复（好感事件被挤掉 & 走廊事件触发保障）】：
 *   1. 当 `stage > 0 && stage % 10 === 0`（本档剧情尚未在分派循环演出，如定线当晚 `stage=10`
 *      或刚升入 `30 · 走廊` 当晚）时，当天不再继续调 `climb` 跨档，杜绝高好感下直接把
 *      `10` 或 `30（午后的走廊）` 挤掉跳过；
 *   2. 恋慕第 40 档的门放宽为 `好感 >= 5000 && (顺从 + 侍奉 >= 8 || 好感 >= 6000)`
 *      （露露姆初始顺从3 + 侍奉5 = 8，避免玩家未额外点她能力升级时永久卡在 31 走廊段之后）。
 */
'use strict';

const era_exflag = require('#/era-utils/era-exflag');
const L = require('#/event/line-common');

const CID = 37;
const DAYS = '露露姆/相处天数';
const NOTES = '露露姆/笔记';

const T_LOVE = 85;
const T_LUST = 76;

/** 恋慕阶梯（10 → 90，九幕《四百九十八年的新娘》） */
const LOVE_LADDER = [
  [10, -Infinity, () => L.cflag(CID, 2) >= 1500, true],
  [20, 10, () => L.cflag(CID, 2) >= 3000, false],
  [30, 20, () => L.pflag(CID, NOTES) >= 3 || L.cflag(CID, 2) >= 4000, false],
  [
    40,
    30,
    () =>
      L.cflag(CID, 2) >= 5000 &&
      (L.abl(CID, 10) + L.abl(CID, 16) >= 8 || L.cflag(CID, 2) >= 6000),
    false,
  ],
  [50, 40, () => L.pflag(CID, NOTES) >= 6 || L.cflag(CID, 2) >= 7000, false],
  [60, 50, () => L.cflag(CID, 2) >= 8000, false],
  [70, 60, () => L.pflag(CID, NOTES) >= 12 || L.cflag(CID, 2) >= 9000, false],
  [80, 70, () => L.cflag(CID, 2) >= 10000 && L.pflag(CID, NOTES) >= 18, false],
  [90, 80, () => L.cflag(CID, 2) >= 12000 && L.pflag(CID, NOTES) >= 24, false],
];

/** 淫乱阶梯（110 → 200，十幕《四百九十八年的新章》） */
const LUST_LADDER = [
  [110, -Infinity, () => L.cflag(CID, 2) >= 1500, true],
  [120, 110, () => L.cflag(CID, 2) >= 3000, false],
  [130, 120, () => L.pflag(CID, NOTES) >= 3 && (L.abl(CID, 11) >= 4 || L.cflag(CID, 2) >= 4000), false],
  [140, 130, () => L.cflag(CID, 2) >= 5000 && L.talent(CID, 0) === 0, false],
  [150, 140, () => L.pflag(CID, NOTES) >= 6 && (L.abl(CID, 11) >= 5 || L.cflag(CID, 2) >= 6500), false],
  [160, 150, () => L.pflag(CID, NOTES) >= 10, false],
  [170, 160, () => L.cflag(CID, 2) >= 8000 && L.pflag(CID, NOTES) >= 14, false],
  [180, 170, () => L.pflag(CID, NOTES) >= 18 && (L.abl(CID, 11) >= 6 || L.cflag(CID, 2) >= 9500), false],
  [190, 180, () => L.cflag(CID, 2) >= 10000 && L.pflag(CID, NOTES) >= 22, false],
  [200, 190, () => L.cflag(CID, 2) >= 12000 && L.pflag(CID, NOTES) >= 26, false],
];

function climb(stage, ladder) {
  for (const [target, lower, gate, is_start] of ladder) {
    if (stage < lower || stage >= target) {
      continue;
    }
    if (!gate()) {
      break;
    }
    if (is_start) {
      L.set_pflag(CID, NOTES, 0);
    }
    return L.step_to(stage, target);
  }
  return stage;
}

async function daily() {
  if (!L.present(CID)) {
    return;
  }

  L.add_pflag(CID, DAYS, 1);
  L.add_pflag(CID, NOTES, 1);

  const love = L.talent(CID, T_LOVE) === 1;
  const lust = L.talent(CID, T_LUST) === 1;
  const before = era_exflag.route_37 || 0;

  // 纯淫乱角色定线值 20 → 110
  let stage = L.normalize_start(before, love, lust);

  // 爱慕与淫乱互换归位（两素质同亮时爱慕优先）
  if (love && stage >= 110 && stage < 200) {
    stage = 10;
  } else if (lust && !love && stage >= 10 && stage < 90) {
    stage = 110;
  }

  // 若当前处于刚定线或刚跳档的未演出态（个位为 0，例如 10 / 20 / 30），
  // 今晚先交由分派循环演出本段，绝不当晚连跳把本段挤掉！
  if (stage > 0 && stage % 10 === 0) {
    if (stage !== before) {
      era_exflag.route_37 = stage;
    }
    return;
  }

  if (love) {
    stage = climb(stage, LOVE_LADDER);
  } else if (lust) {
    stage = climb(stage, LUST_LADDER);
  }

  if (stage !== before) {
    era_exflag.route_37 = stage;
  }
}

module.exports = { daily, CID };
