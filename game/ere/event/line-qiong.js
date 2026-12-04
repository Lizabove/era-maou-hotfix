/**
 * @file 琼（cid 31，精灵族圣女）角色线每日推进（结局族 8）。
 *
 * 族号 / 槽：8 = `EX_FLAG:2808` = `era_exflag.route_31`（`yml/ExFlag.yml:120-124`；
 * 小节 = 线值 / 10，线值个位为 0 才演段，见 `event/event-endcheck.js:892-899`）。
 * 段在本目录的 `data/ending-lines/8.js`（恋慕 `1-9` / 淫乱 `11-20`，共 19 段）。
 *
 * == 刻度（操作者 2026-10-24 拍板 A1：照设计稿第五节） ==
 *
 *   好感 `cflag:2`、相处天数 `portcflag:琼·相处天数`、信仰 `cflag:152`（既有字段，
 *   `chara/chara-stats.js:31-38` 的 `faith()`，钳 [0,100]）、
 *   净差 `portcflag:琼·信仰净差`（= 一百减去当前信仰，供读档侧核对崩塌到第几寸）。
 *
 * == 为什么每日要补一刀「净 −1」 ==
 *
 *   `TALENT:315 == 12`（圣女）在每日结算里让信仰 +1（`event/event-nextday.js:1631-1638`）。
 *   只靠段尾扣减的话，玩家一停手信仰就自己爬回去，档位永久卡死。所以本函数在
 *   「非信仰门全过、只卡信仰上界」的那一天补 `faith(-2)`：自愈 +1 与它相抵，
 *   净效果每天慢一寸，跌回上界即停。她自己想通，洗脑压不下去（`素質 152 不受洗脑`）。
 *
 * == 魂缚死锁（引擎怪癖） ==
 *
 *   `faith()` 在 `chara(cid).stronghold.魂缚` 为真时直接 return 0（双向冻结）。
 *   不处理就是永久卡档：故魂缚期间信仰门**一律视为已满足**（只留计数门），
 *   滴漏也不写。魂缚只推迟，不锁死。
 *
 * == 互换重置（21/22 同型） ==
 *
 *   带 85 却走淫乱段 → 回 10；带 76 却走恋慕段 → 回 110；相处天数清 0。
 *   **信仰不清零**：换一个标签不会让她重新信回去。
 *
 * 调用点：由 INFRA 在 `endcheck_chara` 之后挂（本文件不自己挂链）。返回 Promise<void>。
 */
const era_exflag = require('#/era-utils/era-exflag');
const { chara } = require('#/facade/chara');
const { faith } = require('#/chara/chara-stats');
const L = require('#/event/line-common');

const CID = 31;
const DAY = '琼/相处天数';
const NET = '琼/信仰净差';
const FAITH = 152;
const DAY_CAP = 40;

/**
 * 阶梯表：每一行 = 「从 `from` 跳到 `to` 要过哪些门」。
 *
 * 门分两半：`fav/day/mark/abl/cond` 是**非信仰门**，`faith` 是信仰上界
 * （null = 这一档不看信仰）。设计稿第五节的数值，一位没改。
 * 名称只做注释用（段名见 `data/ending-lines/8.js`）。
 */
const RUNGS = [
  // 恋慕线（85）：神 → 人
  { from: 10, to: 20, fav: 2000, faith: null }, // 呈上 → 药师
  { from: 20, to: 30, fav: 5000, faith: null }, // 药师 → 等回信
  { from: 30, to: 40, fav: 10000, faith: null }, // 等回信 → 不懂
  { from: 40, to: 50, day: 3, faith: 88 }, // 不懂 → 治您的伤
  { from: 50, to: 60, day: 7, faith: 76, abl: [10, 1] }, // 治您的伤 → 向您忏悔
  { from: 60, to: 70, fav: 12000, faith: 61 }, // 向您忏悔 → 别让我回去
  { from: 70, to: 80, day: 14, faith: 46 }, // 别让我回去 → 报告的姿势
  { from: 80, to: 90, fav: 15000, day: 20, faith: 20 }, // 报告的姿势 → 叠好的法衣

  // 淫乱线（76）：词还在，意义没了
  { from: 110, to: 120, fav: 2000, faith: null }, // 分内之事 → 身体不听
  { from: 120, to: 130, fav: 5000, faith: null }, // 身体不听 → 划时段
  { from: 130, to: 140, faith: 85 }, // 划时段 → 念到一半
  { from: 140, to: 150, faith: null, mark: [1, 2] }, // 念到一半 → 请允许（快乐刻印>=2）
  { from: 150, to: 160, day: 5, faith: 70 }, // 请允许 → 求您
  { from: 160, to: 170, faith: 55, abl: [11, 3] }, // 求您 → 改写祷词（欲望>=3）
  { from: 170, to: 180, faith: 40, mark: [2, 3] }, // 改写祷词 → 拿走那部分（屈服>=3）
  { from: 180, to: 190, day: 14, faith: 25 }, // 拿走那部分 → 记不全
  {
    from: 190,
    to: 200, // 记不全 → 剪开的法衣
    day: 20,
    faith: 10,
    cond: () => L.talent(CID, 9) === 1 || L.abl(CID, 21) >= 4, // 崩坏 或 抖M>=4
  },
];

/**
 * 非信仰门（好感 / 相处天数 / 刻印 / 能力 / 终段特判）。
 * @param {object} rung 阶梯行
 * @param {number} day 今日的相处天数
 * @returns {boolean}
 */
function other_gates(rung, day) {
  if (rung.fav && L.cflag(CID, 2) < rung.fav) return false;
  if (rung.day && day < rung.day) return false;
  if (rung.mark && L.mark(CID, rung.mark[0]) < rung.mark[1]) return false;
  if (rung.abl && L.abl(CID, rung.abl[0]) < rung.abl[1]) return false;
  if (rung.cond && !rung.cond()) return false;
  return true;
}

/** 每日推进（在场才走；终点段之后只维持读数，不再推进）。 */
async function daily() {
  if (!L.present(CID)) {
    return;
  }

  const love = L.talent(CID, 85) === 1;
  const lust = L.talent(CID, 76) === 1;
  let stage = era_exflag.route_31;

  // 一、淫乱定线改判：LINE_STARTERS 对【淫乱】一律置 20，本作淫乱区间从 110 起
  stage = L.normalize_start(stage, love, lust);

  // 二、定线补位：正常由 LINE_STARTERS（event-endcheck.js:184-197）置位。
  //     这里只兜她已带 85/76 而线值仍是 0 的一天（读档中段、旧档升级）。
  if (stage === 0) {
    if (love) {
      stage = 10;
    } else if (lust) {
      stage = 110;
    }
  }

  // 三、互换重置：只回退段进度，信仰不动（重开一次不会让她重新信回去）
  if (love && stage >= 110) {
    stage = 10;
    L.set_pflag(CID, DAY, 0);
  } else if (lust && !love && stage >= 10 && stage - (stage % 10) <= 90) {
    stage = 110;
    L.set_pflag(CID, DAY, 0);
  }

  // 信仰净差：以献上那一刻的一百为基准，掉下来的净量（只读演出用，不参与判定）
  L.set_pflag(CID, NET, 100 - L.cflag(CID, FAITH));

  if (stage === 0) {
    era_exflag.route_31 = 0;
    return;
  }

  // 个位是「这一档的段演没演」的记号：dispatch 只在线值 % 10 === 0 时演，
  // 段尾 `['exflag', 2808, 1]` 把它抬到 1（`event/event-endcheck.js:949-962`）。
  const base = stage - (stage % 10); // 10 / 20 / … / 90 / 110 / … / 200
  const unplayed = stage % 10 === 0;

  // 四、相处天数：只在「这一档的段已经演过」之后才 +1，封顶 40。
  //     于是「呈上」「分内之事」那一夜是 0，与她住进来的第一夜对齐。
  let day = L.pflag(CID, DAY);

  // 五、终点：不再推进，也不再压信仰（段已在演的当晚抬过个位）
  if (base === 90 || base === 200) {
    era_exflag.route_31 = stage;
    return;
  }

  // 六、这一档的段还没演：今夜就演它，不升级、不滴漏
  //     （若当夜先跳到下一档，1 与 11 这两段永远轮不到，见设计稿 6.1 / 6.2）
  if (unplayed) {
    era_exflag.route_31 = stage;
    return;
  }

  // 七、段演过一档又一档，天数才往前走
  if (base >= 20) {
    day = L.add_pflag(CID, DAY, 1);
    if (day > DAY_CAP) {
      day = DAY_CAP;
      L.set_pflag(CID, DAY, day);
    }
  }

  const rung = RUNGS.find((r) => r.from === base);
  if (!rung) {
    era_exflag.route_31 = stage;
    return;
  }

  const bound = !!chara(CID).stronghold.魂缚;
  const gates_ok = other_gates(rung, day);
  const faith_now = L.cflag(CID, FAITH);
  const faith_ok = rung.faith == null || bound || faith_now <= rung.faith;

  // 八、够门就升一档（只跳一档，不级联；够门两天就两天各跳一档）
  if (gates_ok && faith_ok) {
    era_exflag.route_31 = rung.to;
    return;
  }

  // 九、崩塌滴漏：本档段已演、非信仰门全过、只卡信仰上界的那一天，才补这一刀
  //     （`faith()` 在魂缚时本来就 return 0，这里也显式跳过，免得读注释的人误会）
  if (!bound && rung.faith != null && gates_ok && faith_now > rung.faith) {
    faith(CID, -5);
  }

  era_exflag.route_31 = stage;
}

module.exports = { daily, CID };
