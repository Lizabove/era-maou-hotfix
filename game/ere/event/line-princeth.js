/**
 * @file 普林希斯（32，龙族公主）角色线的每日推进（族 9）。
 *
 * == 线值 ==
 *
 * `EX_FLAG:2809` = `era_exflag.route_32`（yml/ExFlag.yml:125-128）。
 * 小节 = `Math.trunc(线值 / 10)`（event/event-endcheck.js 的分派口径），
 * 段文本在 `data/ending-lines/9.js`，段尾 `['exflag', 2809, 1]` 把小节
 * 的个位抬 1 防重播，所以本模块读到的线值经常是 11 / 21 / 111 这种
 * 带个位的数，阶梯一律按**区间**判，不按相等判。
 *
 * == 两个计数器都走 portcflag（ADR-0001）==
 *
 * 设计稿第五节写的是 `cflag:32:720`，但操作者 2026-10-24 拍板
 * 「1A：六条线一致走 portcflag」，`cflag:720` 作废（见
 * `_dev/C区-角色线/02-落地技术约定.md` 第一节的两处覆盖）。键名由 INFRA
 * 登记在 `yml/PortCFlag.yml`：
 *
 *   - `普林希斯·相处天数`：她进队以后过了多少天，**只增不清**；
 *   - `普林希斯·账期`：她自己记的那本账的第几天。定线起步（0 → 10 /
 *     0 → 110）归零，其余时候每日加一，段尾不清零。设计稿里这个语义
 *     指「她开始记账以来的第几天」，与「在当前档停留几天」相反。
 *
 * == 双线 ==
 *
 * 恋慕（`TALENT:85`）与淫乱（`TALENT:76`）都由 `get-specialtalent.js`
 * 分头授予，不由玩家选。先到的那条生效；后到的把线值拉回另一条的起点
 * （照 `endcheck_princess` 的既有形制，event-endcheck.js:509-520），
 * **但两处重置都不清账期**。她换了活法，那些日子没有消失，这条偏离
 * 就是本线的论点本身（设计稿第七节）。
 *
 * **定线只由 `LINE_STARTERS` 决定（本模块不抢这一手）**：两张阶梯都只在
 * `TALENT:85` / `TALENT:76` 已经成立时才进得去，起步档（10 / 110）同样
 * 挂在这两个素质后面，还要再过 `cflag:2 >= 2000`。她刚到、两个素质都没来
 * 的时候 `daily()` 只累加两个计数器，`route_32` 一个数都不写。所以线值
 * 从 0 抬起来的那一次，只可能是 `event-endcheck.js:219-231` 的
 * `LINE_STARTERS`（拿 `talent:85` → 10、`talent:76` → 20）。
 * `normalize_start` 只把已经存在的 20 改判成 110（纯淫乱角色的既有口径），
 * 它够不上起步：改判那一刻线值早就非 0 了。
 *
 * == 边界 ==
 *
 * 本模块只动线值与两个计数器，不写段、不碰 `cflag`、不判离队
 * （离队归零由 `endreset()` 的默认分支做，设计稿第五节末已定「不给特例」）。
 */

const era_exflag = require('#/era-utils/era-exflag');
const L = require('#/event/line-common');

/** 角色号：普林希斯（yml/Chara32.yml:3） */
const CID = 32;

/** portcflag 键名（yml/PortCFlag.yml，由 INFRA 登记） */
const DAYS = '普林希斯/相处天数';
const LEDGER = '普林希斯/账期';

/** 恋慕/淫乱的素质下标（TALENT:85 爱慕 / TALENT:76 淫乱） */
const T_LOVE = 85;
const T_LUST = 76;

/**
 * 阶梯的一档。
 * @typedef {[number, number, function(): boolean, boolean]} Rung
 *   [目标线值, 窗口下界（含）, 门槛, 是否定线起步档]
 */

/**
 * 恋慕阶梯（设计稿第五节前半，九档）。
 *
 * 门槛读的是：`cflag:2`（好感）、`cflag:601`（婚姻，901 = 已缔结）、
 * `abl:10`（顺从）、`abl:16`（侍奉）、以及账期。
 * @type {Rung[]}
 */
const LOVE_LADDER = [
  [10, -Infinity, () => L.cflag(CID, 2) >= 2000, true],
  [20, 10, () => L.cflag(CID, 2) >= 5000, false],
  [30, 20, () => L.pflag(CID, LEDGER) >= 5, false],
  [40, 30, () => L.abl(CID, 10) + L.abl(CID, 16) >= 14, false],
  [50, 40, () => L.pflag(CID, LEDGER) >= 12, false],
  [60, 50, () => L.cflag(CID, 2) >= 10000, false],
  [70, 60, () => L.cflag(CID, 601) === 901, false],
  [80, 70, () => L.pflag(CID, LEDGER) >= 22, false],
  [90, 80, () => L.cflag(CID, 2) >= 12000, false],
];

/**
 * 淫乱阶梯（设计稿第五节后半，十一档；200 → 220 有意空掉 210）。
 *
 * 门槛读的是：`cflag:2`（好感）、`cflag:10`（调教回数）、`abl:10`（顺从）、
 * `abl:12`（技巧）、`abl:16`（侍奉）、以及账期。
 * @type {Rung[]}
 */
const LUST_LADDER = [
  [110, -Infinity, () => L.cflag(CID, 2) >= 2000, true],
  [120, 110, () => L.cflag(CID, 2) >= 5000, false],
  [130, 120, () => L.cflag(CID, 10) >= 5, false],
  [140, 130, () => L.abl(CID, 10) >= 5, false],
  [150, 140, () => L.cflag(CID, 10) >= 10, false],
  [160, 150, () => L.abl(CID, 12) >= 5, false],
  [170, 160, () => L.cflag(CID, 10) >= 15, false],
  [180, 170, () => L.pflag(CID, LEDGER) >= 16, false],
  [190, 180, () => L.abl(CID, 10) >= 8 && L.abl(CID, 16) >= 8, false],
  [200, 190, () => L.cflag(CID, 10) >= 22, false],
  [220, 200, () => L.cflag(CID, 2) >= 12000, false],
];

/**
 * 走一张阶梯：只跳一档、不级联（`L.step_to`），命中即停。
 *
 * 窗口左闭右开：`下界 <= 线值 < 目标`。段尾抬起的个位（11 / 21 / …）
 * 正好落在窗口里，所以同一档的门槛在段播完之后还能继续判下一档。
 *
 * @param {number} stage 当前线值
 * @param {Rung[]} ladder 阶梯
 * @returns {number} 推进后的线值（未命中时原样）
 */
function climb(stage, ladder) {
  for (const [target, lower, gate, is_start] of ladder) {
    if (stage < lower || stage >= target) {
      continue;
    }
    if (!gate()) {
      break;
    }
    if (is_start) {
      L.set_pflag(CID, LEDGER, 0); // 定线起步：账期归零（只在真正起步的那一次）
    }
    return L.step_to(stage, target);
  }
  return stage;
}

/**
 * 每日推进：返回 Promise<void>。
 *
 * 顺序照设计稿第五节：在场 → 计两个数 → 淫乱改判 → 双线互换 →
 * 恋慕阶梯 → 重新快照 → 淫乱阶梯 → 写回。
 */
async function daily() {
  if (!L.present(CID)) {
    return;
  }

  // 她在队里，日子就在走。账期在定线起步时归零，其余日子一天一道刻痕。
  L.add_pflag(CID, DAYS, 1);
  L.add_pflag(CID, LEDGER, 1);

  const love = L.talent(CID, T_LOVE) === 1;
  const lust = L.talent(CID, T_LUST) === 1;
  const before = era_exflag.route_32 || 0;

  // 【每日第一步】`LINE_STARTERS` 对纯淫乱角色一律置 20，本作淫乱区间
  // 从 110 起（event-endcheck.js:204-208 的既有先例）。先过这个改判，
  // 否则她永远卡在 20。
  let stage = L.normalize_start(before, love, lust);

  // 双线互换：先到的那条生效，后到的把线值拉回起点。
  // **有意不写清账期那一行**（设计稿第七节，既有四线都清、只有她不清）。
  if (love && stage >= 110 && stage <= 221) {
    stage = 10;
  } else if (lust && !love && stage >= 10 && stage <= 91) {
    stage = 110;
  }

  if (stage > 0 && stage % 10 === 0) {
    if (stage !== before) {
      era_exflag.route_32 = stage;
    }
    return;
  }

  if (love) {
    stage = climb(stage, LOVE_LADDER);
  }
  // 「重新快照线值后做淫乱阶梯」（设计稿第五节）：拆开写等价，
  // 且带爱慕的角色归恋慕分支管（互换会在次日把淫乱段拉回来）。
  if (lust && !love) {
    stage = climb(stage, LUST_LADDER);
  }

  if (stage !== before) {
    era_exflag.route_32 = stage;
  }

  // 段由 `endcheck_princeth`（INFRA 的 event-endcheck.js）在这之后分派，
  // 本模块不调段、不写 `EX_FLAG:2801`。
}

module.exports = { daily, CID };
