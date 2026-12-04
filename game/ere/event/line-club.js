/**
 * @file 角色线每日推进（族 12 · 白梅花 / cid 23）。
 *
 * 设计稿：`_dev/C区-角色线/23-白梅花.md` 第五节（阶梯表 + 七条判定规则 R1-R7）。
 * 落地约定：`_dev/C区-角色线/02-落地技术约定.md`（文件所有权、共享 API、步词表）。
 *
 * 本文件只做「每日判一次线值」，不做演出。演出由 `event-endcheck.js` 的分派
 * 循环按 `END12_<线值/10>` 调 `event/ending-family.js` 的 `run_steps` 执行，
 * 段在 `data/ending-lines/12.js`。
 *
 * 线值：`EX_FLAG:2812` = `era_exflag.route_23`（`yml/ExFlag.yml:139-142`）。
 * 小节 = 线值 / 10。爱慕 10-90（段 1-9）、淫乱 110-200（段 11-20）。段尾把
 * 个位抬 1 防重播，所以 **91 / 201 是「已收尾」的两个静止档**（R5）。
 *
 * 计数器（`yml/PortCFlag.yml` 由 INFRA 登记，名字照第二节的分配表）：
 *   `白梅花·手记`     页数。全篇唯一的累加器（照 21/22 的 CFLAG:515 写法），
 *                    只用门槛 2/10/30/60/100/150，只在四处归零。
 *   `白梅花·相处天数` 只记账，不作任何门槛（本稿的阶梯全由手记与 cflag:2 判）。
 *
 * **线值的个位是抬位，不能当档位用**：段尾一律 `exflag +1` 防重播，播完段 4
 * 线值就是 41、播完段 15 就是 151。所以本文件里所有门槛**按十位那一档或
 * 区间判**（`Math.floor(stage / 10) * 10` / `stage >= a && stage < b`），
 * **不许写等值判**（`stage === 40` 之类只会命中没播过段的那一天），
 * 跳档也只跳十位（41 → 50，不跳到 51）。
 *
 * **明确不在本文件里做的事**（全部归 INFRA 与本文件的边界）：
 *   - 四骑士预设 cflag 的单补（拍板 B1）：落在 `dungeon/invasion-arcana-fort.js`
 *     的 `KNIGHTS` 分支。本文件**不补任何 cflag**。
 *   - 初见口上（拍板 C1）：落在堡垒胜利分支。
 *   - 分派数组加 12（`event-endcheck.js:886`）、族声明空间加 12
 *     （`event/ending-family.js:54`）、19 段合并进 `data/ending-scripts.js`。
 *   - 离队归零：`event-endcheck.js:93-96` 对 `route_23` 已在位，**不加 300 档
 *     特例**（R7：放走后她无法再被捕获，豁免会假装还能再抓）。
 */
const era = require('#/era-electron');
const era_exflag = require('#/era-utils/era-exflag');
const L = require('#/event/line-common');

const CID = 23;

/** 计数器键名（PortCFlag.yml 具名条目，INFRA 登记） */
const PAGE = '白梅花/手记';
const DAYS = '白梅花/相处天数';

/**
 * 手记页数门槛：线值**十位那一档** → 需要的页数。
 * 段尾会把个位抬到 1（段 4 播完是 41），所以查表一律按十位取，不拿线值直查。
 * 爱慕 40-80 与淫乱 150-190 是同款阶梯（10/30/60/100/150），走同一张表；
 * 90 / 200 是终点段，不在此表（收尾由段尾的 exflag +1 完成）。
 */
const PAGE_GATE = {
  40: 3,
  50: 7,
  60: 12,
  70: 18,
  80: 25,
  150: 3,
  160: 7,
  170: 12,
  180: 18,
  190: 25,
};

/**
 * R6 的一次性提示：她的整份口上以 `talent:121` 为总闸（`kojo-k10-club.js:125-127`
 * 直接 `return 0`，原版同处写着「阉掉就成了哑巴」），线值冻结时玩家不会收到
 * 任何报错，只能从这里看到一点异常。
 */
async function warn_silenced() {
  era.drawLine();
  era.print('她翻过一页书，抬眼看你，又低下去。');
  era.print('你说话，她没有应声。');
  era.print('书页停在翻到一半的地方。');
  await era.waitAnyKey();
}

/**
 * 每日推进：返回 Promise<void>。自己判在场，自己判终止。
 *
 * 顺序照第五节 5.3 的七条规则：
 *   R6 扶她复检（进任何分支前）→ R1 定线改判 → R3 爱慕→淫乱 →
 *   R4 淫乱→爱慕 → R2 爱慕表（快照）→ R2 淫乱表（重取快照）→ R5 静止。
 *
 * @returns {Promise<void>}
 */
async function daily() {
  if (!L.present(CID)) return;

  // R6 去扶她化复检：`page/page-shop-labo.js:646-664` 的一万点改造能把她抹平，
  // 而 guard 不挡剧情角色。这里只做「复检 + 冻结 + 提示一次」，根治要改实验室。
  // 记号借 `白梅花·手记 = -1`（累加不可能得到负数），重新扶她化后从 -1 起，
  // 只多花一天，不给「阉掉再修好」的可刷收益。
  if (L.talent(CID, 121) !== 1) {
    if (L.pflag(CID, PAGE) !== -1) {
      L.set_pflag(CID, PAGE, -1);
      await warn_silenced();
    }
    return;
  }

  // 既是记账，也是「她还在场」的心跳
  L.add_pflag(CID, DAYS, 1);

  const love = L.talent(CID, 85) === 1;
  const lust = L.talent(CID, 76) === 1;
  const cflag2 = L.cflag(CID, 2);
  let stage = era_exflag.route_23 || 0;

  // R1 定线改判：LINE_STARTERS 对淫乱角色一律置 20（`event-endcheck.js:192-193`），
  // 而 20-29 在既有两线里被当爱慕第二档用，纯淫乱角色会卡在 20 不动。
  // 共用改判只改「纯淫乱」的 10-99 → 110；同时带爱慕时原样返回，落爱慕第二档。
  //
  // 三条改判（R1/R3/R4）改完就收工，**当天不再跑阶梯**。落点那一晚要留给
  // 落点自己的段：110 的「堕落第一课」、10 的「第一夜」。R4 把起点从 21 的
  // 30 改成 10，图的就是第一夜能重演一遍，同日接着连跳一档会把它跨过去。
  // 21/22 是同日连跳的（30 档被 40 档当场跨过），本线不学。
  if (lust && stage === 20) {
    const next = L.normalize_start(stage, love, lust);
    if (next !== stage) {
      era_exflag.route_23 = next;
      L.set_pflag(CID, PAGE, 0);
      return;
    }
  } else if (lust && !love && stage >= 30 && stage <= 91) {
    // R3 爱慕→淫乱：30..91（含已播段个位 1），支持实验室逆转所随时互转。
    // **两素质同亮时爱慕优先**：`!love` 前置，与 `event-endcheck.js:204-208`
    // / `:361-368` 的 else-if 次序同构（爱慕分支在前，淫乱等它让开）。
    era_exflag.route_23 = 110;
    L.set_pflag(CID, PAGE, 0);
    return;
  } else if (love && stage >= 110 && stage <= 201) {
    // R4 淫乱→爱慕：回 10 重走一遍。她的小节 1 就是「第一夜」，
    // 从 30 起（21 的默认起点）会把开局那段跳掉。
    // 这一支**无条件优先**（不带 `!lust`）：爱慕在身就回爱慕线，淫乱线等它让开。
    era_exflag.route_23 = L.back_to_love(stage, true, 10);
    L.set_pflag(CID, PAGE, 0);
    return;
  }

  // R2 快照两遍。第一遍：爱慕表（10-90）
  stage = era_exflag.route_23 || 0;
  if (love) {
    if (stage >= 10 && stage < 20) {
      if (cflag2 >= 5000) {
        era_exflag.route_23 = L.step_to(stage, 20);
      }
    } else if (stage >= 20 && stage < 30) {
      if (cflag2 >= 10000) {
        era_exflag.route_23 = L.step_to(stage, 30);
      }
    } else if (stage >= 30 && stage < 40) {
      // 30→40 是手记的起点。21/22 在 30 档无条件清零，这里只在真跳档时清，
      // 不动别的档留下的页数。
      if (L.abl(CID, 10) >= 3 && L.abl(CID, 16) >= 3) {
        era_exflag.route_23 = L.step_to(stage, 40);
        L.set_pflag(CID, PAGE, 0);
      }
    } else if (stage >= 40 && stage < 90 && stage !== 70) {
      // 40-80 是计数档。段尾把个位抬到 1（段 4 播完是 41），所以门槛要按
      // **十位那一档**取，不能拿当前线值直接查表；跳档也只跳十位。
      //
      // 70 除外：那是决断段（梅花Ａ的 ask）。玩家选「再想想」时线值留在 70、
      // 次日重问，若这一档还继续涨页数，攒到 100 就会把线直接顶到 80，
      // 决断段从此不再出现。决断做完（支 2 抬到 71）之后才恢复计数。
      const tier = Math.floor(stage / 10) * 10;
      if (L.pflag(CID, PAGE) >= PAGE_GATE[tier]) {
        era_exflag.route_23 = L.step_to(stage, tier + 10);
      } else {
        L.add_pflag(CID, PAGE, 1);
      }
    }
  }

  // 第二遍：淫乱表（110-200）。**重新快照**，上面那支可能刚改过线值
  stage = era_exflag.route_23 || 0;
  if (lust) {
    if (stage >= 110 && stage < 120) {
      if (cflag2 >= 5000) {
        era_exflag.route_23 = L.step_to(stage, 120);
      }
    } else if (stage >= 120 && stage < 130) {
      // 这一档**不查素质**（照 21 的 120→130，`event-endcheck.js:437-443`）
      if (L.pflag(CID, PAGE) >= 2) {
        era_exflag.route_23 = L.step_to(stage, 130);
        L.set_pflag(CID, PAGE, 0);
      } else {
        L.add_pflag(CID, PAGE, 1);
      }
    } else if (stage >= 130 && stage < 140) {
      if (cflag2 >= 10000) {
        era_exflag.route_23 = L.step_to(stage, 140);
      }
    } else if (stage >= 140 && stage < 150) {
      // 150 档条件（2026-10-25 拍板 2A 放宽：持有【喜欢精液(47)】或 精液中毒>=3 或 欲望>=6，
      //   且童贞已落或调教回数>=20，扶她仍在）
      if (
        (L.talent(CID, 47) === 1 || L.abl(CID, 32) >= 3 || L.abl(CID, 11) >= 6) &&
        (L.talent(CID, 1) === 0 || L.cflag(CID, 10) >= 20) &&
        L.talent(CID, 121) === 1
      ) {
        era_exflag.route_23 = L.step_to(stage, 150);
        L.set_pflag(CID, PAGE, 0);
      }
    } else if (stage >= 150 && stage < 200) {
      // 150-190 同款计数档，同样按十位取门槛（段 15 播完是 151）
      const tier = Math.floor(stage / 10) * 10;
      if (L.pflag(CID, PAGE) >= PAGE_GATE[tier]) {
        era_exflag.route_23 = L.step_to(stage, tier + 10);
      } else {
        L.add_pflag(CID, PAGE, 1);
      }
    }
  }
  // R5 收尾停摆：91 / 201 不进任何分支（两个表的区间都到 90 / 200 为止），
  // 也不进 R3/R4（两者都带 `% 10 === 0`）。
}

module.exports = { daily, CID };
