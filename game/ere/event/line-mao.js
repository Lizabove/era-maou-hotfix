/**
 * @file 玛奥（17）角色线每日推进（族 5 / EX_FLAG:2805 = era_exflag.route_17）。
 *
 * 设计稿：_dev/C区-角色线/17-玛奥.md（第五节状态机 / 第七节双线分歧）。
 * 段落数据：data/ending-lines/5.js。本文件只做「一天一次」的判定与写回，
 * 一句台词都不在这里，正文全在段里。
 *
 * 三条结构约束（改动任何一条都会弄坏别处，动之前先读设计稿第三、七节）：
 *   1. 40 / 140 两档的门**反向依赖**莉莉在场（get_chara(24) > 0）：
 *      那两段讲的是姐姐，姐姐没进队就不该讲。代价是玩家一直不让玛奥
 *      待机时线会停在 30（或 130）。有意停在门槛上，END5_3 / END5_14
 *      的台词当面提示，不算死锁。她的 `portcflag`（莉莉·土气 /
 *      归乡念 / 姐姐当时）本线一律不读不写，只读在场。
 *   2. 段与推进都不写 `leave 17`、也不写 cflag:17:1。玛奥一旦离队，
 *      enter-enemy.js:291 的 `get_chara(17) < 0` 恒真，莉莉就永久不登场。
 *   3. 淫乱定线：LINE_STARTERS（event-endcheck.js:184-197）对 TALENT:76
 *      一律写 20，而本线淫乱区间从 110 起 ⇒ 每日第一步必须过
 *      L.normalize_start（纯淫乱 20 → 110）。改判只在本文件做，
 *      不动 LINE_STARTERS（既有四线还在用同一张表）。
 *
 * 计数器（portcflag，ADR-0001；键名在 yml/PortCFlag.yml 登记）：
 *   玛奥·相处天数  在场每日 +1。只记不判，留给后手与图鉴读数。
 *   玛奥·差事      设计稿里的 cflag:611「乡愁计数」换成 portcflag 之后的
 *                  落点。只在**有计数门槛的档**（恋慕 40/50/60/70/80、
 *                  淫乱 120/150/160/170/180/190）每日 +1；
 *                  **每次跳档成功即清零**（含 30→40、120→130、
 *                  130→140 这些本身不看计数的档），否则会跨档预支。
 *
 * 一天只判一次跳档：档位差最小是 10，`L.step_to` 只跳一档、不级联，
 * 所以同一天里前面几档的门同时满足也只会走一格（设计稿第五节）。
 *
 * 【2026-10-30 修复（好感事件被挤掉 & 停在 200% 事件不再触发）】：
 *   1. 段尾 `['exflag', 2805, 1]` 会把已演出段的线值个位抬 1（如 10→11、20→21），
 *      旧版 `LOVE_COUNTING.has(stage)` 与 `next_stage` 的 `stage !== at` 直接拿带个位的
 *      `stage` 与整十数 `10/20/30...` 比较，导致演完第一段变 `11/21` 后永远不命中下一档；
 *   2. 同时定线当晚 `stage = 10`（个位为 0，尚未演出）若当场过 `next_stage`，会在
 *      好感 ≥ 2000 时直接把 `10` 顶成 `20`，把 `END5_1`（牢房的第一夜）挤掉。
 *   现统一按 `base = stage - (stage % 10)` 判档与计数，且 `stage % 10 === 0`（本档尚未演出）
 *   当晚不再连跳下一档，确保每一幕依次触发。
 */
const era_exflag = require('#/era-utils/era-exflag');
const L = require('#/event/line-common');

const CID = 17;
/** 莉莉（姐姐）。40 / 140 档门的反向依赖，见设计稿第三节。 */
const SISTER = 24;

/** portcflag 键名（yml/PortCFlag.yml 登记，INFRA 侧）：只在这里写一次 */
const DAYS = '玛奥/相处天数';
const CHORES = '玛奥/差事';

/** 好感（CFLAG:2）与四个能力读点（ABL：10 顺从 / 11 欲望 / 16 侍奉精神 / 17 露出癖） */
const FAVOR = 2;
const ABL_SUBMIT = 10;
const ABL_LUST = 11;
const ABL_SERVE = 16;
const ABL_SHOW = 17;

/** 素质：85 爱慕 / 76 淫乱 */
const LOVE = 85;
const LUST = 76;

/**
 * 档位表：`[当前线值十位, 门, 下一档]`。数值逐条照设计稿第五节的表格，
 * 一个数都没改；表里带 `85==1` / `76==1` 的行照写，没带的也照不写。
 */
const LOVE_LADDER = [
  [10, (c) => c.love && c.favor >= 2000, 20],
  [20, (c) => c.love && c.favor >= 5000, 30],
  [30, (c) => c.love && c.abl_submit + c.abl_serve >= 12 && c.sister, 40],
  [40, (c) => c.love && c.chores >= 3, 50],
  [50, (c) => c.chores >= 7 && c.abl_submit >= 6, 60],
  [60, (c) => c.chores >= 12, 70],
  [70, (c) => c.chores >= 18, 80],
  [80, (c) => c.chores >= 25 && c.love, 90],
];

const LUST_LADDER = [
  [110, (c) => c.lust && c.favor >= 5000, 120],
  [120, (c) => c.chores >= 2, 130],
  [130, (c) => c.lust && c.favor >= 10000 && c.sister, 140],
  [140, (c) => c.lust && c.abl_lust >= 8 && c.abl_show >= 3, 150],
  [150, (c) => c.chores >= 5, 160],
  [160, (c) => c.chores >= 10, 170],
  [170, (c) => c.chores >= 15, 180],
  [180, (c) => c.chores >= 20, 190],
  [190, (c) => c.chores >= 25 && c.lust, 200],
];

/**
 * 终态：91 / 201 = 收尾段的 `['exflag', 2805, 1]` 已把个位抬成 1。
 * 设计稿第七节「收尾后的玛奥线不可逆」：这两个值进来就原样返回，不再过
 * 改判。否则 91 会被 normalize_start 当成「停在恋慕区间的纯淫乱角色」
 * 改道 110，收过尾的恋慕线第二天就复活成淫乱线。
 */
const TERMINAL = new Set([91, 201]);

/** 计数的档（按十位 base 判）：这两张表之外的日子里 玛奥·差事 不涨。 */
const LOVE_COUNTING = new Set([40, 50, 60, 70, 80]);
const LUST_COUNTING = new Set([120, 150, 160, 170, 180, 190]);

/**
 * 按当前档判一次跳档（只跳一档）。90 / 200 是终态：段尾把个位抬过之后
 * 落在 91 / 201，两张表都不命中，线停在那儿（设计稿第七节：收尾不可逆）。
 *
 * @param {number} stage 当前线值
 * @param {{love: boolean, lust: boolean, favor: number, chores: number,
 *          sister: boolean, abl_submit: number, abl_lust: number,
 *          abl_serve: number, abl_show: number}} ctx
 * @returns {number} 跳档后的线值（没有跳就原样返回）
 */
function next_stage(stage, ctx) {
  const base = stage - (stage % 10);
  const ladder = base >= 100 ? LUST_LADDER : LOVE_LADDER;
  for (const [at, gate, to] of ladder) {
    if (base !== at) {
      continue;
    }
    return gate(ctx) ? L.step_to(stage, to) : stage;
  }
  return stage;
}

/**
 * 每日推进：在场才走；一天最多跳一档。不在场直接返回。线值归零是
 * endreset / endcheck 那一侧的事（本文件不写 2805 的归零）。
 *
 * @returns {Promise<void>}
 */
async function daily() {
  if (!L.present(CID)) {
    return;
  }
  L.add_pflag(CID, DAYS, 1);

  let stage = era_exflag.route_17 || 0;
  const love = L.talent(CID, LOVE) === 1;
  const lust = L.talent(CID, LUST) === 1;
  if (TERMINAL.has(stage)) {
    if (stage === 91 && lust && !love) {
      era_exflag.route_17 = 110;
      L.set_pflag(CID, CHORES, 0);
    } else if (stage === 201 && love) {
      era_exflag.route_17 = 10;
      L.set_pflag(CID, CHORES, 0);
    }
    return;
  }

  // 1. 淫乱定线改判（20 → 110）。纯淫乱角色永远卡在 20 的病就是这里治。
  stage = L.normalize_start(stage, love, lust);

  // 2. 爱慕 / 淫乱归位（设计稿第七节的「互换重置」）。放在阶梯之前：
  //    先归位再判档，否则同一天里阶梯会先把线值推到别处，归位就归不回来了。
  //    淫乱方向（恋慕区间 → 110）由上面那一次 normalize_start 承担，
  //    这里只补爱慕方向。
  if (love && stage >= 110 && stage < 200) {
    // 带爱慕的人被推到了淫乱区间：回恋慕段起点 10，计数清零
    stage = L.back_to_love(stage, true, 10);
    L.set_pflag(CID, CHORES, 0);
  }

  if (stage === 0) {
    return;
  }

  const base = stage - (stage % 10);
  const unplayed = stage % 10 === 0;

  // 本档剧情尚未演出（个位为 0）：今夜先由分派循环演出本档，不提前跳去下一档，防止前序段被挤掉
  if (unplayed) {
    era_exflag.route_17 = stage;
    return;
  }

  // 3. 计数：只在看这个计数的档（且本档已演出过）里涨
  if (
    (base < 100 && LOVE_COUNTING.has(base)) ||
    (base >= 100 && LUST_COUNTING.has(base))
  ) {
    L.add_pflag(CID, CHORES, 1);
  }

  // 4. 判一次跳档
  const next = next_stage(stage, {
    love,
    lust,
    favor: L.cflag(CID, FAVOR),
    chores: L.pflag(CID, CHORES),
    sister: L.present(SISTER),
    abl_submit: L.abl(CID, ABL_SUBMIT),
    abl_lust: L.abl(CID, ABL_LUST),
    abl_serve: L.abl(CID, ABL_SERVE),
    abl_show: L.abl(CID, ABL_SHOW),
  });
  if (next !== stage) {
    // 百日大考节奏：玛奥·差事按累计总天数推进，跨档不归零
    stage = next;
  }

  era_exflag.route_17 = stage;
}

module.exports = { daily, CID };
