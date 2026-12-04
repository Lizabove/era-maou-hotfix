/**
 * @file 指令实行值的共通明细段：com_order（issue #214）。
 *
 * == 用法（调用点全在各指令真身头部，随族工单接入） ==
 *
 * 指令真身在「実行できるかの判定」段先 A = 0 / S = 0，调用 com_order 打出
 * 全部指令共通的贡献明细（顺从/素质/刻印/参数/相性），再接着打自己指令
 * 特有的项，最后 `PRINT  = / PRINTV A / …/ 实行值 V / WAIT` 收行判定
 * （**收尾归调用方**，本函数不换行不等键）。已核实的 20+ 调用点全是此
 * 写法。
 *
 * == 接触面（#214 定死；#219 修订返回形状，12 张族工单照此写） ==
 *
 *   async com_order(a, s) → { a, s, parts }
 *
 * **#219 修订：本函数不再自行打印，明细段以 parts（字符串数组）返回。**
 * 判定段是**一行**（com_order 的贡献 + 指令自己的贡献 + 合计 +
 * 实行值收在同一个 PRINT 行里），ere 引擎
 * 每次 print 即一行——#214 的逐段 print 形状会把一行明细拆成十几行，由
 * 第一个消费者（#219 的 COM3/6/7）实现时翻出。调用方把 parts 与自己的
 * 贡献、` = A … 实行值 V` 收尾拼接后一次 era.print（com-caress.js 的
 * push_judge_tail）。
 *
 * A/S 是单字母全局变量（跨函数共享、不进存档）。ere 侧不落表
 * （era_flag 的 flag 槽位是持久存档面，暂存计算值不进存档；全库无
 * 「调用前残留 A/S 被读」的写法——指令真身一律先清零），以参数显式传递
 * （era_flag 注释「函数间一律显式传参、不隐式读全局」的同款决定）。
 * T/L/R 只在本函数内写读（全库无外部消费者），落局部变量。
 *
 * == 打印写法（注意 PRINT/PRINTV 语法） ==
 *
 *   PRINTS ABLNAME:10                  → 名字（era.get('ablname:N')）
 *   PRINTV 'LV,ABL:10,'(,ABL:10 * 4,')' → `LV3(12)`（字面量与表达式
 *     以 ' 分隔拼接，数字无补位无空格）
 *   PRINT  +  / PRINT  -               → ` + ` / ` - `（PRINT 后第一个
 *     空格是语法分隔符，字面量含前后空格）；首项无分隔（S 标志），但
 *     负贡献段里「保守的/反抗心/刻印3」等**不查 S**（首项即负时行首带
 *     " - "），有意保留，不「修正」。
 *
 * 百合判定：TALENT:PLAYER:122 == 0 && TALENT:TARGET:122 == 0
 * （调教者与对象皆非「男人」）——122 为 0 视为女（零值语义）。
 * 刻印 T 系数：自尊心(15)→4 / 低姿态(17)→1 / 其他→2。
 * 参数阶梯（恭顺、恐怖两处）：< PALAMLV:1 → 0，逐级 +1，
 * ≥ PALAMLV:5 → 5（与 source-check 的 palam_level 同一阶梯形状，但此处
 * 只取 L 不换算，就地内联保持打印粒度）。
 * 相性：R = NO:PLAYER（ere 侧角色编号即 no，cid 直通），
 * RELATION:R 是 TARGET 对调教者的相性值，六档：<30 -10 / <70 -6 /
 * <100 -3 / <130 +3 / <170 +6 / ≥170 +10（> 0 与 ≥ 100 的前置条件保留，
 * 值域 0 时六档全不进）。
 */

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { PALAMLV } = require('#/era-utils/palam-level');
// 【功勋商店 2026-10-24】百无禁忌：实行值判定的统一咽喉——
//   所有走 com_order 底座的判定（AM 门/各家函数内判定）基座 +9999
const { merit_owned } = require('#/system/merit-rules');

/** 名字表读取的空值缺省处理（#13：未声明读值得 undefined） */
const name_of = (table, id) => era.get(`${table}:${id}`) ?? '';

/** PALAM 的贡献阶梯（恭顺/恐怖同一形状）：值 → L（0..5） */
function palam_ladder(value) {
  if (value < PALAMLV[1]) {
    return 0;
  }
  if (value < PALAMLV[2]) {
    return 1;
  }
  if (value < PALAMLV[3]) {
    return 2;
  }
  if (value < PALAMLV[4]) {
    return 3;
  }
  if (value < PALAMLV[5]) {
    return 4;
  }
  return 5;
}

/**
 * com_order：全部指令共通的实行值贡献明细。
 * 只打印与累加，不收行（收尾的「= A … 实行值 V / WAIT」归调用方）。
 *
 * @param {number} [a] 累加器 A 的初值（调用方先清 0）
 * @param {number} [s] 分隔标志 S 的初值（0 = 尚未打过任何项）
 * @returns {Promise<{a: number, s: number, parts: string[]}>} 累加后的
 *   A/S 与明细段（调用方继续累加、拼接后一次打印，见接触面注）
 */
async function com_order(a = 0, s = 0) {
  const target = era_flag.target;
  const player = era_flag.player;
  const abl = (i) => era.get(`abl:${target}:${i}`) || 0;
  const talent = (i) => era.get(`talent:${target}:${i}`) || 0;
  const p_talent = (i) => era.get(`talent:${player}:${i}`) || 0;
  const mark = (i) => era.get(`mark:${target}:${i}`) || 0;
  const palam = (i) => era.get(`palam:${target}:${i}`) || 0;
  // 明细段累积（#219 起：不打印，返回给调用方拼整行——见接触面注）
  const parts = [];
  // 「 + 」分隔（SIF S 才打——首项不打）；负贡献段一律不查 S
  // （负项的 PRINT " - " 无 SIF S 前置，首项即负时行首带 " - "）
  const plus = () => {
    if (s) {
      parts.push(' + ');
    }
  };
  const raw_minus = () => parts.push(' - ');

  // —— 百无禁忌（买断）：实行值判定视为自动通过 ——
  //   物理门（扩张/服装/道具/场合）不走这里，照旧拦截。
  if (merit_owned('unleash')) {
    a += 9999;
    plus();
    parts.push('百无禁忌(9999)');
    s = 1;
  }

  // —— 调教对象的能力 ——
  // ABL:10 顺从 ×4
  if (abl(10)) {
    plus();
    a += abl(10) * 4;
    parts.push(`${name_of('ablname', 10)}LV${abl(10)}(${abl(10) * 4})`);
    s = 1;
  }
  // ABL:21 抖M气质 ×2
  if (abl(21)) {
    plus();
    a += abl(21) * 2;
    parts.push(`${name_of('ablname', 21)}LV${abl(21)}(${abl(21) * 2})`);
    s = 1;
  }

  // —— 百合调教：调教者与对象皆非男人（TALENT:122 男人）——
  if (p_talent(122) === 0 && talent(122) === 0) {
    // ABL:22 百合气质 ×3
    if (abl(22)) {
      plus();
      a += abl(22) * 3;
      parts.push(`${name_of('ablname', 22)}LV${abl(22)}(${abl(22) * 3})`);
      s = 1;
    }
    // ABL:33 百合中毒 ×3
    if (abl(33)) {
      plus();
      a += abl(33) * 3;
      parts.push(`${name_of('ablname', 33)}LV${abl(33)}(${abl(33) * 3})`);
      s = 1;
    }
    // TALENT:81 双性恋 +10
    if (talent(81)) {
      plus();
      a += 10;
      parts.push(`${name_of('talentname', 81)}(10)`);
      s = 1;
    }
    // TALENT:23 好奇心 +7
    if (talent(23)) {
      plus();
      a += 7;
      parts.push(`${name_of('talentname', 23)}(7)`);
      s = 1;
    }
    // TALENT:24 保守的 -13（不查 S）
    if (talent(24)) {
      raw_minus();
      a -= 13;
      parts.push(`${name_of('talentname', 24)}(13)`);
      s = 1;
    }
  } else {
    // TALENT:23 好奇心 +5
    if (talent(23)) {
      plus();
      a += 5;
      parts.push(`${name_of('talentname', 23)}(5)`);
      s = 1;
    }
    // TALENT:24 保守的 -10（不查 S）
    if (talent(24)) {
      raw_minus();
      a -= 10;
      parts.push(`${name_of('talentname', 24)}(10)`);
      s = 1;
    }
  }

  // —— 刻印（刻印表序号 0=苦痛 1=快乐 2=屈服 3=反抗，
  //    判定行逐项对得上）——
  // MARK:0 苦痛刻印 ×5
  if (mark(0)) {
    plus();
    a += mark(0) * 5;
    parts.push(`${name_of('markname', 0)}LV${mark(0)}(${mark(0) * 5})`);
    s = 1;
  }
  // 刻印 T 系数：高姿态(15)→4 / 低姿态(17)→1 / 其他→2（旧称「自尊心」，
  // 素质表 15 号名是「高姿态」——打印读表，此处从表）
  const t = talent(15) ? 4 : talent(17) ? 1 : 2;
  // MARK:2 屈服刻印 ×3×T
  if (mark(2)) {
    plus();
    a += mark(2) * 3 * t;
    parts.push(`${name_of('markname', 2)}LV${mark(2)}(${mark(2) * 3 * t})`);
    s = 1;
  }
  // MARK:3 反抗刻印 -2×T（不查 S）
  if (mark(3)) {
    raw_minus();
    a -= mark(3) * 2 * t;
    parts.push(`${name_of('markname', 3)}LV${mark(3)}(${mark(3) * 2 * t})`);
    s = 1;
  }

  // —— 参数 ——
  // PALAM:4 恭顺 L×3
  const l_ju = palam_ladder(palam(4));
  if (l_ju) {
    plus();
    a += l_ju * 3;
    parts.push(`${name_of('palamname', 4)}LV${l_ju}(${l_ju * 3})`);
    s = 1;
  }
  // PALAM:10 恐怖 L×3
  const l_fear = palam_ladder(palam(10));
  if (l_fear) {
    plus();
    a += l_fear * 3;
    parts.push(`${name_of('palamname', 10)}LV${l_fear}(${l_fear * 3})`);
    s = 1;
  }

  // —— 调教对象的素质（负项一律不查 S——行首 " - "，保留）——
  // [素质号, 贡献]：反抗心-5 刚强-5 坦率+5 高姿态-15 低姿态+5 爱表现+2
  // 压抑-10 抵抗-10 把柄+12 容易陷落+10 淫乱+5 盲从+8
  const TARGET_TALENTS = [
    [11, -5],
    [12, -5],
    [13, 5],
    [15, -15],
    [17, 5],
    [28, 2],
    [32, -10],
    [34, -10],
    [37, 12],
    [73, 10],
    [76, 5],
    [86, 8],
    // 0.6.9 新增素质实行值修正（AM `ERB/COMF/COMF_ORDER.ERB:140-210` / eraYM `COMORDER.ERB:80-165`）：
    // 显式读取点：talent(355) / talent(356) / talent(371) / talent(372) / talent(373) / talent(378) / talent(379) / talent(380)
    [355, 3], // 娇喘体质 +3（AM `COMF_ORDER.ERB:142`）
    [356, 6], // 奉仕天性 +6（AM `COMF_ORDER.ERB:168`）
    [360, 8], // 恶堕柔顺 +8
    [371, 5], // 接吻魔 +5（AM `COMF6_キス.ERB:92`）
    [372, 6], // 精爱味觉 +6（AM `EVENT_SHOOT.ERB:1915`）
    [373, 15], // 极度受虐 +15（eraYM `SOURCE_CHECK.ERB:838`）
    [376, 50], // 魔界傀儡 +50
    [377, -12], // 狂信者 -12
    [378, -8], // 精神洁癖 -8（AM `COMF_ORDER.ERB:195`）
    [379, -5], // 闷骚禁欲 -5（AM `COMF_ORDER.ERB:204`）
    [380, -8], // 虚张声势 -8（AM `COMF_ORDER.ERB:182`）
    [381, -10], // 心智壁垒 -10
  ];
  for (const [id, contrib] of TARGET_TALENTS) {
    if (talent(id)) {
      if (contrib > 0) {
        plus();
      } else {
        raw_minus();
      }
      a += contrib;
      parts.push(`${name_of('talentname', id)}(${Math.abs(contrib)})`);
      s = 1;
    }
  }

  // —— 调教者的素质（全为正、全查 S）——
  // [素质号, 贡献]：魅惑+6 谜之魅力+6 威圧感+6 施虐狂+3 鼓舞+1
  const PLAYER_TALENTS = [
    [91, 6],
    [92, 6],
    [93, 6],
    [83, 3],
    [118, 1],
    [374, 10],
  ];
  for (const [id, contrib] of PLAYER_TALENTS) {
    if (p_talent(id)) {
      plus();
      a += contrib;
      parts.push(`${name_of('talentname', id)}(${contrib})`);
      s = 1;
    }
  }

  // —— 相性：R = NO:PLAYER，RELATION:R 六档（负档不查 S）——
  const relation = era.get(`relation:${target}:${player}`) || 0;
  if (relation > 0 && relation < 30) {
    raw_minus();
    a -= 10;
    parts.push('相性最差(10)');
    s = 1;
  } else if (relation > 0 && relation < 70) {
    raw_minus();
    a -= 6;
    parts.push('相性较差(6)');
    s = 1;
  } else if (relation > 0 && relation < 100) {
    raw_minus();
    a -= 3;
    parts.push('相性不怎么样(3)');
    s = 1;
  } else if (relation >= 100 && relation < 130) {
    plus();
    a += 3;
    parts.push('相性还行(3)');
    s = 1;
  } else if (relation >= 100 && relation < 170) {
    plus();
    a += 6;
    parts.push('相性较好(6)');
    s = 1;
  } else if (relation >= 100 && relation >= 170) {
    plus();
    a += 10;
    parts.push('相性最好(10)');
    s = 1;
  }

  // —— 装备位 ——
  // AM `COMF/COMORDER.ERB:237-240`（实行值基座里的全局项）：
  // ```erb
  // IF TEQUIP:攝像機
  //     TCVAR:基本実行値 -= 10
  // ```
  // 移植侧对应位 = `tequip:{cid}:53`（本项目叫「录像摄影」，
  // 见 `facade/chara-train.js` 的 `录像摄影` 访问器）。
  // **魔王世界观里这台设备是「水晶球」**（`ITEM:6 水晶球`，
  // `BANSHMENT.ERB:107` 等 295 处「水晶球视频」），故本项即「被水晶球拍着」的减分。
  if (era.get(`tequip:${target}:53`)) {
    raw_minus();
    a -= 10;
    parts.push('摄影中(10)');
    s = 1;
  }

  return { a, s, parts };
}

module.exports = { com_order };
