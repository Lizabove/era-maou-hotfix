/**
 * @file 角色线每日推进（族 13，金红桃 / cid 20）。
 *
 * 设计稿：`_dev/C区-角色线/20-金红桃.md` 第五节（状态机阶梯表）。
 * 段落：`data/ending-lines/13.js`（19 段）。
 *
 * 槽与族号：线值 = `EX_FLAG:2813` = `era_exflag.route_20`；族号 13 = 2813 − 2800，
 * 分派读 `exflag:(2800+族)`（event-endcheck.js:888）。
 *
 * 拍板口径（操作者 2026-10-24 22:24，A1 / B2 / C1）：
 *   - A1 序段独立：10 / 110 捕获即演；正片 20 / 120 起硬挂 `FLAG:225`
 *     （`era_flag.crazylord_castle === 1`，写点 event-kyouou.js:76）；
 *     中盘高潮 70 / 170 另需狂王城已有结果（见下）。
 *   - B2 70 / 170 按狂王城胜负分岔：段侧用 INFRA 新加的条件词
 *     `['flag_between', 2815, 下界, 上界]`（左闭右开，读 FLAG 侧）。
 *     本文件负责把线值推到 70 / 170；分岔本身在 13.js 的两个小节里。
 *   - C1 图鉴收（`13_9` / `13_20` 两键由 INFRA 登记，本线不写代码）。
 *
 * 狂王城结果的实际取值（读 event-kyouou.js 与 event-endcheck.js:903-905）：
 *   `route_34`（FLAG:2815）由 `kyouou_castle()` 写 10 胜 / 20 败，
 *   同一天分派族 15 时被抬一位 → 11 胜 / 21 败；威望耗尽置 30（反叛）。
 *   故「狂王城已有结果」= `route_34 >= 11`，上界 30 由公共步 6 拦。
 *
 * 计数器（ADR-0001，走 portcflag；键名由 INFRA 登记进 `yml/PortCFlag.yml`）：
 *   金红桃·相处天数  每日 +1，跳档不清零
 *   金红桃·差事      0 未定 / 1 守北堡垒旧部 / 2 管内城账目（段 5 的 ask 写）
 *   金红桃·告解      0 未说 / 1 已说「我把他卖了」（段 2 / 12 段尾写，
 *                    爱慕归位的先决条件）
 *
 * 挂点（INFRA 负责）：`endcheck_chara()` 尾部（菲娅块之后）加
 *   `if (get_chara(20) > 0) { await line_heart.daily(); }`
 *   离队清场不用改，`endreset()` 已有 20 号（event-endcheck.js:82-84）。
 *
 * 边界：本文件只判定，不打印。所有演出都在段里。
 */
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const L = require('#/event/line-common');

const CID = 20;

/** 相处天数（每日 +1，冻结期也涨） */
const KEY_DAYS = '金红桃/相处天数';
/** 告解标记（段 2 / 12 写；本文件只读，作爱慕归位的先决条件） */
const KEY_CONFESS = '金红桃/告解';

/**
 * 每日推进。顺序照设计稿第五节的七步，**不可调换**：
 *   1 在场 → 2 天数 → 3 淫乱归位 → 4 爱慕归位 → 5 淫乱叛逃 →
 *   6 反叛冻结 → 7 审问闸 → 8 跳档判定（只判一档）。
 *
 * @returns {Promise<void>}
 */
async function daily() {
  // 1 在场判定（清场已由 endreset 负责，这里只判「还在队里」）
  if (!L.present(CID)) return;

  // 2 相处天数：无条件 +1，含冻结期与审问之前（稿第五节）
  const days = L.add_pflag(CID, KEY_DAYS, 1);

  const love = L.talent(CID, 85) === 1;
  const lust = L.talent(CID, 76) === 1;
  let stage = era_exflag.route_20;

  // 3 淫乱归位（10-29 → 110）：`LINE_STARTERS` 给纯淫乱角色直发 20
  //   （event-endcheck.js:192-194），而她这一支从 110 起。用
  //   `L.normalize_start` 做改判；它本身覆盖 `[10,100)`，本处只取稿的
  //   `[10,30)` 一段，`[30,90]` 交给第 5 步，保持稿的步序。
  if (lust && !love && stage >= 10 && stage < 30) {
    stage = L.normalize_start(stage, love, lust);
  }

  // 4 爱慕归位（110-200 → 30）：告解说过才回得来。613 为 0 时不归位，
  //   继续走淫乱支（稿第七节），等段 12 说完再归位。
  if (
    love &&
    stage >= 110 &&
    stage <= 200 &&
    L.pflag(CID, KEY_CONFESS) === 1
  ) {
    stage = L.back_to_love(stage, love, 30);
  }

  // 5 淫乱叛逃（30-90 → 110）：只剩淫乱、却停在恋慕档位上。
  //   处数与第 3 步同判据，区间不同，两步都按稿保留。
  if (lust && !love && stage >= 30 && stage <= 90) {
    stage = 110;
  }

  // 归位先落盘：冻结与审问闸只挡跳档，不挡归位
  if (stage !== era_exflag.route_20) {
    era_exflag.route_20 = stage;
  }

  // 6 反叛结局（威望耗尽 → FLAG:2815 = 30）：她的线冻结，不归零，
  //   读档回去还能接（稿第五节的「终止与不终止」）
  if ((era_flag.route_34 || 0) >= 30) return;

  // 7 审问未发生（FLAG:225 == 0）：只涨天数，不跳档。
  //   序段 10 / 110 仍然可达，这是方案 A1 的全部好处（稿第十节附）
  if (era_flag.crazylord_castle === 0) return;

  // 8 跳档判定：只判一档，不级联
  const favor = L.cflag(CID, 2); // 好感 CFLAG:2
  const submit = L.abl(CID, 10); // 顺从 ABL:10
  const desire = L.abl(CID, 11); // 欲望 ABL:11
  const mark_joy = L.mark(CID, 1); // 快乐刻印 MARK:1（满 = 3）
  const mark_yield = L.mark(CID, 2); // 屈服刻印 MARK:2（满 = 3）
  const train = L.cflag(CID, 10); // 调教回数 CFLAG:10
  // 狂王城已有结果：11 胜 / 21 败（见文件头）；>= 30 已在第 6 步拦掉。
  // 这一步只是把两条阶梯表里写的 `route_34 >= 11 && < 30` 落成读数。
  const castle_done = (era_flag.route_34 || 0) >= 11;

  let next = stage;

  if (love) {
    // 恋慕支（TALENT:85，10-90）。框里的 `FLAG:225 == 1` 由第 7 步统一拦，
    // 不再逐档重复。
    if (stage >= 11 && stage < 20) {
      // 告解·我把狂王卖了
      if (days >= 2) next = 20;
    } else if (stage >= 21 && stage < 30) {
      // 宣誓·第二次效忠
      if (days >= 4 && favor >= 3000) next = 30;
    } else if (stage >= 31 && stage < 40) {
      // 卸甲·交出队长这层壳
      if (days >= 7 && submit >= 4 && mark_yield >= 1) next = 40;
    } else if (stage >= 41 && stage < 50) {
      // 差事·二手货上岗
      if (days >= 10 && favor >= 8000) next = 50;
    } else if (stage >= 51 && stage < 60) {
      // 名号·他们叫我队长
      if (days >= 13 && mark_yield >= 2) next = 60;
    } else if (stage >= 61 && stage < 70) {
      // 战报·狂王的结局
      if (days >= 16 && submit >= 7 && castle_done) next = 70;
    } else if (stage >= 71 && stage < 80) {
      // 交牌·第二次交出红桃Ａ
      if (days >= 20 && favor >= 10000) next = 80;
    } else if (stage >= 81 && stage < 90) {
      // 收尾·您最好活久一点
      if (days >= 25 && mark_yield >= 3 && favor >= 12000) next = 90;
    }
  }

  // 淫乱支（110-200）
  // 档位决定属于哪一支（稿第七节「按当前档位所属支继续」），档内**不**再读
  // `TALENT:76`：告解还没说、淫乱先被洗掉的存档会卡死在 110。稿第七节要求
  // 她继续走淫乱支到段 12 演完再归位，故这里只要求「至少还有一个素质」。
  if ((lust || love) && stage >= 110) {
    if (stage >= 111 && stage < 120) {
      // 告解·他连真名都没说过
      if (days >= 2) next = 120;
    } else if (stage >= 121 && stage < 130) {
      // 挑客·我挑人，人挑不了我
      if (days >= 4 && favor >= 2000) next = 130;
    } else if (stage >= 131 && stage < 140) {
      // 比价·和狂王大人没得比
      if (days >= 7 && desire >= 5) next = 140;
    } else if (stage >= 141 && stage < 150) {
      // 数目·我数着的（唯一不读天数的一档）
      if (train >= 8) next = 150;
    } else if (stage >= 151 && stage < 160) {
      // 演戏·狂王的女人
      if (days >= 12 && desire >= 8 && favor >= 6000) next = 160;
    } else if (stage >= 161 && stage < 170) {
      // 刻印·多刻几个盖过去（也不读天数）
      if (mark_joy >= 3) next = 170;
    } else if (stage >= 171 && stage < 180) {
      // 招牌·骂我的人来得最多
      if (days >= 16 && castle_done) next = 180;
    } else if (stage >= 181 && stage < 190) {
      // 认路·这里的地板我认得
      if (days >= 20 && favor >= 8000 && submit >= 6) next = 190;
    } else if (stage >= 191 && stage < 200) {
      // 收尾·今天只接您一个
      if (days >= 25 && mark_joy >= 3 && train >= 20) next = 200;
    }
  }

  if (next > stage) {
    era_exflag.route_20 = L.step_to(stage, next);
  }
}

module.exports = { daily, CID };
