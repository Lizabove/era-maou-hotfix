/**
 * @file 「神秘男子 · 哲学学徒」支（P1 · 哲学原样搬；MW 素材源只读：
 * `D:\BaiduNetdiskDownload\魔王\ERB\MOD\MAKAIGINKOU v2.03v1\INTEREST.ERB:33-165`）。
 *
 * == 触发点 ==
 *   MW 是 `@INTEREST` 尾部（`:33` 的 `IF MONEY < 0`）——因为 `MAKAI_BANK.ERB:5`
 *   的 `CALL INTEREST` 就发生在进银行那一刻。本作把 `interest()` 保持**同步、
 *   无 UI**（探针依赖），哲学支放这里，由 `page/page-bank.js` 的 `bank_page()`
 *   在 `interest()` 之后判 `era_flag.money < 0` 调 `philosophy_check()`。
 *
 * == 变量映射（MK ↔ 本作） ==
 *   | MW | 本作 | 落点 |
 *   |---|---|---|
 *   | `MASTER` | `0` | 魔王＝角色 0 |
 *   | `DAY` / `DAY:1` | `era_flag.day_count` / `era_flag.month` | `flag:10000` / `flag:10001` |
 *   | `MONEY` | `era_flag.money` | `flag:10004` |
 *   | `EX_FLAG:4444` | `era_exflag.legit_money` | `exflag:4444` |
 *   | `MAXBASE:MASTER:0/1` | `maxbase:0:0` / `maxbase:0:1` | 体力上限 / 气力上限 |
 *   | `EXP:MASTER:N` | `exp:0:N` | 同上 |
 *   | `MARK:MASTER:N` | `mark:0:N` | 同上 |
 *   | `ABL:MASTER:N` | `abl:0:N` | 同上 |
 *   | `TALENT:MASTER:N` | `talent:0:N` | 同上 |
 *   | `FLAG:60` | `flag:60` | 勇者基础等级修正（`facade/game-event.js:88-100`） |
 *
 * == 逐字保留 ==
 *   全部台词逐字照 `INTEREST.ERB:34-163`（含 `哲♂学`、`Yooooooooo!Brother!`、
 *   `Hey!Honey❤❤♪`、`Dumala Ma!`、两处 `体♀验` 变体）。行号写在每条
 *   `say()` 的注释里，改文案时**先回源核**。
 *
 * == 印刷语义（Emuera ↔ ere） ==
 *   - `PRINTW` = 印一行 + 等键 ⇒ `era.print(t); await era.waitAnyKey();`
 *   - `PRINTL` = 印一行 + 换行（不等键）⇒ `era.print(t)`
 *   - `PRINT`  = 接着印（不换行）⇒ 本作把**同一条输出行**的 `PRINT` 段先拼成
 *     一个字符串再印（`era.print` 每次调用都是整行，拼不起来）。
 *     源侧 `:36` 的 `PRINTW ^O^)ノ ` 之后 `:38/:40/:43/:45` 的问候与
 *     `:48` 的"听说最近为钱所困…"、`:49` 的 `PRINTW` 是**同一行**，
 *     故这里合成一句（文本内容与源侧逐字相同，只是换行点一致了）。
 *
 * == 两处**照抄不改**的源侧怪账（复审时请核一眼，别当 bug 修） ==
 *   1. `:64-113` 那一大段写完之后 `EX_FLAG:9003`（欠款）**没有被清零**——
 *      台词说"帮你还清所有欠款"，代码没清。所以选 [1] 回魔界继续后，
 *      下次进银行仍按原欠款走 `INTEREST` 的倒计时/滞纳金。原样保留。
 *   2. `MONEY = 100000` 与 `EX_FLAG:4444 = 100000 - 8766` **不同步**
 *      （差 8766）。这个差额是源侧自己的，`_audit/probes/money-invariant-probe.cjs`
 *      钉的是"成对维护"，此处按源值落，不复原差额。
 *
 * == 纯逻辑 / UI 分层 ==
 *   `philosophy_greeting()` / `apply_philosophy_pact()` 是纯逻辑（只读写数据，
 *   可被探针直接跑）；`philosophy_check()` 是 UI 流程（印字、等键、QUIT）。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');

/** RAND:N（0..N-1）的缺省实现（同 `system/bank-ptj.js`） */
function default_rand(n) {
  return Math.floor(Math.random() * n);
}

/** 百日周期校准：哲学学徒的 10 天（原 30 天） */
const PHILOSOPHY_DAYS = 10;

/** `MONEY = 100000`（`:67`）：结业补助 10W */
const PHILOSOPHY_GRANT = 100000;

/**
 * `EX_FLAG:4444 = 100000 - 8766`（`:68`）的差额项。
 * 源侧在这里把"合法资金"扣掉 8766，与 `MONEY` 差值不同步——原样保留
 * （见文件头"两处照抄不改"第 2 条）。
 */
const PHILOSOPHY_LEGIT_DEDUCT = 8766;

/**
 * `EXP:MASTER:N += delta`（`:71-85`，逐项照抄）：
 * 12 项 +3000（1/2/3/5/10/11/20/21/22/23/35/41）、
 * 1 项 +300（8）、2 项 +30（50/53）。
 */
const EXP_GAINS = Object.freeze([
  [1, 3000],
  [2, 3000],
  [3, 3000],
  [5, 3000],
  [8, 300],
  [10, 3000],
  [11, 3000],
  [20, 3000],
  [21, 3000],
  [22, 3000],
  [23, 3000],
  [35, 3000],
  [41, 3000],
  [50, 30],
  [53, 30],
]);

/** `MARK:MASTER:1/2 = 3`（`:86-87`） */
const MARK_SETS = Object.freeze([
  [1, 3],
  [2, 3],
]);

/** `ABL:MASTER:N = 10`（`:88-102` 除 23 之外的 14 项） */
const ABL_SETS_10 = Object.freeze([
  1, 2, 3, 10, 11, 12, 13, 14, 15, 16, 17, 30, 31, 32,
]);

/** `ABL:MASTER:23 = 99`（`:99`） */
const ABL_SET_99 = 23;

/** `TALENT:MASTER:N = 1`（`:103-112`，10 项） */
const TALENT_SETS_1 = Object.freeze([50, 52, 64, 91, 92, 93, 111, 74, 75, 77]);

/** `TALENT:MASTER:1 = 0`（`:113`） */
const TALENT_CLEAR = 1;

/** 转生结局的台词（`:134-143`，10 行，逐字） */
const REBIRTH_LINES = Object.freeze([
  '你无法抵抗哲♂学的诱惑，毅然决定投身于哲学的事业并继续留在哲♂学位面深造',
  '数万年的苦修之后，你感觉你已经达到了你的极限，然而你知道，哲♂学之路的终点并不在此',
  '为了继续探寻哲♂学之路，你决定对自己使用转生的秘法，并封印自己的记忆',
  '通过成为不同的物种并体验不同的成长历程，一定能让自己在哲学之路上更进一步',
  '如此坚信着的你离开了哲♂学位面，在无数位面中随机选择了一个已具有文明的星球',
  '你发动了转生的秘法，并开始封印自己的记忆',
  '你重新回到了灵魂状态，你感觉记忆正离你而去',
  '你脑海你闪过的最后两个信息是这是这个文明公元历法的1969年7月14日，这个地方叫LongIsland',
  '一个新的故事即将开始，而旧的故事已经结束',
  '警告：游戏即将结束，请在此处返回标题画面已防止程序关闭',
]);

/**
 * 神秘男子的开场问候（`INTEREST.ERB:37-47`）。
 *
 * 三个分支的判定次序照抄：`TALENT:122`（男人）→ `TALENT:121`（扶她）→
 * `RAND:2`（0 = `Dumala Ma!` / 1 = `Hey!Honey❤❤♪`）。**`RAND:2` 只在
 * 前两个素质都为 0 时才掷**（源侧嵌套在 ELSE 里）。
 *
 * @param {boolean} male `TALENT:MASTER:122`（男人）
 * @param {boolean} futanari `TALENT:MASTER:121`（扶她）
 * @param {(n: number) => number} [rand] RAND:N 的随机源
 * @returns {string} 问候语（不含换行；调用方拼在 `^O^)ノ ` 之后）
 */
function philosophy_greeting(male, futanari, rand = default_rand) {
  if (male) {
    return 'Yooooooooo!Brother!'; // :38
  }
  if (futanari) {
    return 'Hey!Honey❤❤♪'; // :40
  }
  return rand(2) === 0
    ? 'Dumala Ma!' // :43
    : 'Hey!Honey❤❤♪'; // :45
}

/**
 * 加入哲学之后的**数值落点**（`INTEREST.ERB:64-113`，逐项照抄）。
 *
 * 只写数据、不印字（印字在 `philosophy_join()`），方便探针直接跑。
 * 逐项：
 *   - `DAY += 30` / `DAY:1 += 1` / `FLAG:60 += 5`
 *   - `MONEY = 100000` / `EX_FLAG:4444 = 100000 - 8766`
 *   - `MAXBASE:MASTER:0/1 += 10000`
 *   - `EXP/MARK/ABL/TALENT` 四串（见上方常量）
 *
 * @returns {{
 *   day: number, month: number, money: number, legit_money: number,
 *   max_hp: number, max_wp: number, hero_level_bonus: number
 * }} 落账后的快照（探针与页面都读它）
 */
function apply_philosophy_pact() {
  era_flag.day_count += PHILOSOPHY_DAYS; // DAY += 30（:64）
  era_flag.month += 1; // DAY:1 += 1（:65）
  era.add('flag:60', 5); // FLAG:60 += 5（:66）
  era_flag.money = PHILOSOPHY_GRANT; // MONEY = 100000（:67）
  era_exflag.legit_money = PHILOSOPHY_GRANT - PHILOSOPHY_LEGIT_DEDUCT; // :68
  era.add('maxbase:0:0', 10000); // MAXBASE:MASTER:0 += 10000（:69）
  era.add('maxbase:0:1', 10000); // MAXBASE:MASTER:1 += 10000（:70）
  for (const [idx, delta] of EXP_GAINS) {
    era.add(`exp:0:${idx}`, delta); // EXP:MASTER:N += ...（:71-85）
  }
  for (const [idx, value] of MARK_SETS) {
    era.set(`mark:0:${idx}`, value); // MARK:MASTER:N = 3（:86-87）
  }
  for (const idx of ABL_SETS_10) {
    era.set(`abl:0:${idx}`, 10); // ABL:MASTER:N = 10（:88-102）
  }
  era.set(`abl:0:${ABL_SET_99}`, 99); // ABL:MASTER:23 = 99（:99）
  for (const idx of TALENT_SETS_1) {
    era.set(`talent:0:${idx}`, 1); // TALENT:MASTER:N = 1（:103-112）
  }
  era.set(`talent:0:${TALENT_CLEAR}`, 0); // TALENT:MASTER:1 = 0（:113）
  return {
    day: era_flag.day_count,
    month: era_flag.month,
    money: era_flag.money,
    legit_money: era_exflag.legit_money,
    max_hp: era.get('maxbase:0:0') || 0,
    max_wp: era.get('maxbase:0:1') || 0,
    hero_level_bonus: era.get('flag:60') || 0,
  };
}

// —————————————————————— UI ——————————————————————

/**
 * 印一行并等键（`PRINTW` / `PRINTFORMW`）。
 * @param {string} text
 * @returns {Promise<void>}
 */
async function say(text) {
  era.print(text);
  await era.waitAnyKey();
}

/**
 * 加入路线（`$POINT1`，`INTEREST.ERB:58-149`）。
 *
 * @param {(n: number) => number} rand RAND:N 的随机源
 * @param {boolean} male `TALENT:MASTER:122`（决定 `:118` 的两种台词）
 * @returns {Promise<{ joined: boolean }>}
 */
async function philosophy_join(rand, male) {
  await say('Yooooooooo!Nice choice!从此以后你就是哲♂学大家庭的一员了。现在，先让我们回家吧'); // :58
  await say('神秘男子话音刚落，你便感觉眼前景色极速的变化着，持续数秒后景色停止了变化'); // :59
  await say('到了，这就是我们一起研♂究与学♂习的地方，希望未来10天你能有个愉快的回忆'); // :60
  await say('你观察了一下四周，脑海里突然多出了一些信息'); // :61
  await say('你得知这里并不是之前的位面，而是一个叫哲♂学位面的独立位面'); // :62
  await say('抱着疑惑与期待，你开始了在这个位面的新生活'); // :63
  apply_philosophy_pact(); // :64-113
  await say('就这样10天过去了'); // :114
  await say('勇者初始等级提高了5'); // :115
  await say('你现在的资金为10W'); // :116
  await say('你的体力上限和气力上限增加了10000'); // :117
  if (male) {
    await say('你掌握了大量的知♂识与技♂巧'); // :119
    await say('10天的哲♂学生活让你感受到了哲♂学的勃大茎深'); // :120
    await say('你突然觉得你与哲♂学再也无法分开'); // :121
    era.printButton('你决定放弃魔王的工作，继续寻找哲♂学之路的终点', 0); // :122
  } else {
    await say('神秘男子所言的哲♂学体♀验，在中途就已经变味了'); // :124
    await say('你被当做了这个位面的所谓上流社会的玩物'); // :125
    await say('在日复一日地体♀验中掌握了大量的知♂识与技♀巧'); // :126
    await say('10天的哲♂学生活让你感受到了哲♂学的乐♀趣无♂穷'); // :127
    await say('你突然觉得你与哲♂学♀再也无法分开'); // :128
    era.printButton('你决定放弃魔王的工作，继续寻找更美♂妙♀的终点', 0); // :129
  }
  era.printButton('你还是无法放弃魔王的工作', 1); // :131
  const result = await era.input(); // :132
  if (result === 0) {
    // 转生 1969 LongIsland（:134-145）→ QUIT（:146）
    for (const line of REBIRTH_LINES) {
      await say(line);
    }
    await say(''); // :144（PRINTW 空行）
    await say(''); // :145（PRINTW 空行）
    // QUIT 是 throw 型控制流（#148）：引擎 quit() 发关窗 IPC 后抛
    // Error("quit")，本函数与调用方的后续语句全部不可达 ⇒ quit() 之后
    // 不写任何语句（与 event/event-ending.js:109-114 同款）
    era.quit();
  }
  if (result === 1) {
    await say('你离开了哲♂学位面，回到了魔♂界，不，魔界通信中心'); // :148
  }
  return { joined: true };
}

/**
 * 拒绝路线（`INTEREST.ERB:150-164`）。
 *
 * `TALENT:MASTER:77`（尻穴狂）为 1 时多一段"拜服"二次分支：选 [0] 跳回
 * 加入路线（`:160-161` 的 `SIF RESULT == 0 / GOTO POINT1`），选 [1] 走开。
 *
 * @param {(n: number) => number} rand RAND:N 的随机源
 * @param {boolean} male `TALENT:MASTER:122`
 * @returns {Promise<{ joined: boolean }>}
 */
async function philosophy_refuse(rand, male) {
  await say('你无视了神秘男子，向魔界通信中心走去'); // :151
  await say('感觉到背后传来了锐利的视线'); // :152
  await say('你不由菊花一紧'); // :153
  if ((era.get('talent:0:77') || 0) === 1) {
    // :154-161（TALENT:MASTER:77 == 1）
    await say('身为尻穴狂的你，瞬间达到了前所未有的高潮'); // :155
    await say(
      '这是何等逆天的技术！仅仅只靠视奸便达到了其他人口手茎并用都无法企及的高度！',
    ); // :156
    era.printButton(
      '你拜服于神秘男子的技术之下，决定走上哲学，不，是哲♂学♀的道路',
      0,
    ); // :157
    era.printButton('你感受到了前所未有的挫败感，如丧家犬一般走进魔界银行', 1); // :158
    const result = await era.input(); // :159
    if (result === 0) {
      return philosophy_join(rand, male); // :160-161
    }
    return { joined: false };
  }
  await say('你不由加快步伐远离神秘男子'); // :163
  return { joined: false };
}

/**
 * 哲学学徒支的入场（`INTEREST.ERB:33-165` 的整个 `IF MONEY < 0` 块）。
 *
 * 调用方：`page/page-bank.js` 的 `bank_page()`——`interest()` 结算之后
 * 若 `era_flag.money < 0` 就调它（MW 是在 `@INTEREST` 尾部同一个函数里，
 * 本作拆开是因为 `interest()` 要保持同步，见文件头）。
 *
 * @param {(n: number) => number} [rand] RAND:N 的随机源
 * @returns {Promise<{ joined: boolean }>}
 *   `joined` = 是否真的走了加入路线（转生 QUIT 时**不返回**）
 */
async function philosophy_check(rand = default_rand) {
  const male = (era.get('talent:0:122') || 0) !== 0;
  const futanari = (era.get('talent:0:121') || 0) !== 0;
  await say('你因为经营不善导致地下城负债累累，最近更是陷入了财政赤字的状况'); // :34
  await say('这天，你正为改善地下城经济状况冥思苦想时，一位神秘男子突然出现在你面前'); // :35
  await say('^O^)ノ '); // :36
  await say(
    philosophy_greeting(male, futanari, rand) + // :38/:40/:43/:45（PRINT，不换行）
      '听说最近为钱所困，我有一份很赚钱的工作可以介绍给你' + // :48（PRINT，不换行）
      '目前各个位面哲学水平普遍偏低，为了改善这一状况，我们正广招哲学学徒', // :49（PRINTW）
  );
  await say('只要跟我们学习哲学10天，我们就帮你还清所有欠款并额外提供10W补助'); // :50
  await say('怎么样，要不要一起加入哲学的大家庭？'); // :51
  await say('你感觉到神秘男子散发着危险的气息，总觉得不要加入他们比较好。'); // :52
  era.printButton('不过仔细想想，似乎也没别的办法了', 0); // :53
  era.printButton('你觉得神秘男子太过危险，决定继续背负债务', 1); // :54
  const result = await era.input(); // :55
  if (result === 0) {
    return philosophy_join(rand, male); // :56-57（GOTO POINT1）
  }
  if (result === 1) {
    return philosophy_refuse(rand, male); // :150
  }
  // 源侧无 ELSE：别的输入什么也不做（按钮屏只有 0/1 可达）
  return { joined: false };
}

module.exports = {
  EXP_GAINS,
  PHILOSOPHY_DAYS,
  PHILOSOPHY_GRANT,
  PHILOSOPHY_LEGIT_DEDUCT,
  REBIRTH_LINES,
  apply_philosophy_pact,
  philosophy_check,
  philosophy_greeting,
  philosophy_join,
  philosophy_refuse,
};
