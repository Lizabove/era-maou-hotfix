/**
 * @file END 族分发：65 个结局文本段的执行器（issue #404 / N20）。
 *
 * 分发模型沿用 #7 决议的 DispatchFamily：**族号 = LOCAL（2..15），小节 =
 * 线值 / 10**。族 7/10/11/14/15/16 与 C 区六族（5/6/8/9/12/13，2026-10-24
 * 落地的空白角色线）在本文件装载期注册，声明空间即上述十二族——
 * 其余族全库无脚本定义，分派不巡它们（#649），空间内缺失 =
 * 调用落空静默跳过。
 *
 * 步词表与文本语义见数据文件的头注。本文件的四件事：
 *   1. 装载期把 END_SCRIPTS 注册进 END_FAMILY；
 *   2. 解释器 run_steps（文本步 / 效果步 / if / ask）；
 *   3. 三个需要循环或跨模块的具名步（leave / rampage / finish）与
 *      inconseq_select 的转发；
 *   4. %SAVESTR:MASTER% 的插值（本数据表里唯一的取值写法）。
 *
 * 两处有意保留的怪癖（详见数据文件头注）：
 *   - `SIF FLAG:2 == GETCHARA(x)` 之后的 `G:2 = -1` 写未声明的表 G（FLAG:2
 *     的笔误）——不落表；同段的「前回の助手・調教対象より前だった場合は
 *     フラグを減算」是删除角色重排的残留逻辑，按 dungeon-party.js /
 *     event-chara-leave.js 的先例不移植（#404 与本文件头注各一处）。
 *   - END10_15 的怪物/角色双循环在 ere 侧按引擎的已加入列表迭代（#150
 *     数值升序），`MONSTER < 190` 的下限保留。
 */

const era = require('#/era-electron');
// 【实绩 2026-10-24 P2】结局图鉴
const { call_handler } = require('#/system/event-bus-lite');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { DispatchFamily } = require('#/system/dispatch/dispatch-family');
const { event_chara_leave } = require('#/event/event-chara-leave');
const { archive_garde } = require('#/event/garde-rescue');
// 【#802】结局文本着色（金白）
const { with_style } = require('#/utils/text-style');
const { inconseq_select } = require('#/event/event-ending');
const { name_reset } = require('#/chara/char-make');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const { party_char_del } = require('#/dungeon/dungeon-party');
const { END_SCRIPTS } = require('#/data/ending-scripts');

/** 二维表 / flag 读点：未声明下标读得 undefined（#13），一律 || 0 缺省处理 */
function get(name) {
  return era.get(name) || 0;
}

/**
 * END 族分发注册表：TRYCALLFORM END{族号}_{小节} 的等价物（#7 分发族）。
 * 声明空间（升序）= 5 玛奥 / 6 莉莉 / 7 菲娅 / 8 琼 / 9 普林希斯 / 10 嘉德 /
 * 11 黑方片 / 12 白梅花 / 13 金红桃 / 14 银黑桃 / 15 狂王线 / 16 葵希罗线。
 * **C 区六族 2026-10-24**（5/6/8/9/12/13）由 data/ending-lines/<族号>.js
 * 提供段、在 data/ending-scripts.js 尾部合并进 END_SCRIPTS 后随装载期
 * 注册循环一并注册（顺序见该文件的合并注释）。
 * 其余 4 族（2/3/4/…）全库无定义，#649 起不再声明、分派也不巡——对它们的
 * 调用按拼写错误抛错，而不是静默落空。
 */
const END_FAMILY = new DispatchFamily('END', [
  5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 21,
]);

/** 姓名读数（SAVESTR:x / NAME:x 在 ere 侧的共同源，#5 决议） */
function name_of(cid) {
  return (
    era.get(`callname:${cid}:-1`) ||
    era.get(`callname:${cid}:-2`) ||
    era.get(`callname:${cid}:0`) ||
    (cid === 0 ? '你' : '')
  );
}

/**
 * %SAVESTR:MASTER% 的插值。本数据表里唯一出现的取值写法是 MASTER
 * （65 段全量扫描的结论），故不做通用 %…% 求值器——遇到未知写法会原样
 * 输出，比静默吞掉更容易在测试里发现。
 * @param {string} text
 * @returns {string}
 */
function interpolate(text) {
  return text.split('%SAVESTR:MASTER%').join(name_of(0));
}

/**
 * `['finish']`：真结局段的收尾（五处同型）。
 *    IF EX_FLAG:2801 < 99
 *        SIF EX_FLAG:2801 <= 90 → EX_FLAG:2801 = 90
 *        EX_FLAG:2801++
 *    ENDIF
 */
function op_finish() {
  if (era_exflag.first_run_deadline < 99) {
    if (era_exflag.first_run_deadline <= 90) {
      era_exflag.first_run_deadline = 90;
    }
    era_exflag.first_run_deadline = era_exflag.first_run_deadline + 1;
  }
}

/**
 * `['leave', cid]`：角色线 [1] 支的离队三连（与银黑桃线清单里的离队段
 * 同型，那段是被括起的死代码）。
 *
 * @param {number} cid 离队角色（22 黑方片 / 21 银黑桃）
 */
async function op_leave(cid) {
  // SIF FLAG:1 == GETCHARA(cid) → FLAG:1 = -1（调教对象指针）
  if (get('flag:1') === cid) {
    game.event.上次调教对象 = -1;
  }
  // `SIF FLAG:2 == GETCHARA(cid) → G:2 = -1`：G 是未声明的表（意图是
  // FLAG:2 的笔误）——写入不落任何表，保留这个无效果的操作，见文件头
  // 「前回の助手・調教対象より前だった場合はフラグを減算」是
  // DELCHARA 重排残留，ere 扁平化（#21）下角色号不重排，按先例不移植
  era_flag.target = get('flag:1'); // TARGET = FLAG:1
  era_flag.assi = get('flag:2'); // ASSI = FLAG:2
  // CALL PARTY_CHAR_DEL, EX_FLAG:2803——实参是「失控奴隶号」而非 cid
  // （疑为笔误），保留这个错位的实参，见文件头。
  // 【2026-10-22】失控事件封存后 2803 再无写点 → 这里恒传 0（party_del(0)
  // 对魔王无队伍关系，等同空转）；照原样保留。
  party_char_del(era_exflag.runaway_slave_id);
  era.removeCharacter(cid); // DELCHARA GETCHARA(cid)
  await name_reset(); // CALL NAME_RESET
}

/**
 * `['rampage']`：END10_15「放她走」分支的嘉德暴走结算。实体损失：EX_FLAG:2810 = 540、
 * 威望 −50、怪物库存减半（下限 30、190 号以下才保底）、全角色 BASE 扣减、
 * 金库损失 20%、嘉德除名归档。
 * 【2026-10-24 拍板①】END10_15 改为「追回／放她走」二选一后，本 op 只在
 * 「放她走」分支调用（→ 540 暴走线 → END10_54 开天神宫侵略 → 救援战）；
 * 「追回」分支走 `['rampage_keep']`（只结算逃散已造成的物资损失）。
 */
async function op_rampage() {
  era_exflag.route_33 = 540;
  era_exflag.prestige = era_exflag.prestige - 50; // EX_FLAG:99 -= 50
  op_rampage_loss();
  // 先记下已结算损失的本人，再由通用离队函数清理队伍和据点引用。
  archive_garde();
  event_chara_leave(85, 33);
}

/** 暴走逃散的物资损失段（rampage / rampage_keep 共用）：怪物减半、
 *  全角色 BASE 扣减、金库 20%。不含线值、威望与除名。 */
function op_rampage_loss() {
  // FOR MONSTER, 100, 200（含头不含尾）/ ITEM:MONSTER /= 2（向零
  // 截断），命中 <= 30 且 MONSTER < 190 时保底 30
  for (let monster = 100; monster < 200; monster += 1) {
    let stock = Math.trunc(get(`item:${monster}`) / 2);
    if (stock <= 30 && monster < 190) {
      stock = 30;
    }
    era.set(`item:${monster}`, stock);
  }
  // FOR CHARA, 1, CHARANUM（0 号魔王除外）：BASE:0 -= 800 / BASE:1 -= 1000
  // （跨域写经 chara 域门面，ADR-0002）
  for (const cid of era.getAddedCharacters()) {
    if (cid === 0) {
      continue;
    }
    chara(cid).dungeon.体力 -= 800;
    chara(cid).dungeon.气力 -= 1000;
  }
  // 金库损失：TIMES MONEY, 0.80（整数变量按向零截断落值），
  // 损失额同时从「非作弊资金」追踪器扣掉
  const before = era_flag.money;
  const after = Math.trunc(before * 0.8);
  era_flag.money = after;
  era_exflag.legit_money = era_exflag.legit_money - (before - after);
}

/**
 * `['rampage_keep']`：END10_15「追回」分支——追回来之前她已经一路打穿
 * 地下城，物资损失照发生（怪物减半／全角色 BASE 扣减／金库 20%，
 * 与 rampage 的损失段同款），但**不**扣威望、不写 540、不离队：
 * 线在 151 继续 → 160-190 → END10_19 淫乱 Ending。
 */
async function op_rampage_keep() {
  op_rampage_loss();
}

/**
 * 条件求值（数据表的 `['if', 条件, …]`）。
 * @param {Array} cond 条件元组，见数据文件头注
 * @param {{result?: number}} ctx 当前 INPUT 结果（`result_is` 用）
 * @returns {boolean}
 */
function test_cond(cond, ctx) {
  const [kind, a, b, c, d] = cond;
  if (kind === 'chara_present') {
    if (!era.getAddedCharacters().includes(a)) return false;
    const st = get(`cflag:${a}:1`);
    return st !== 2 && st !== 9 && st !== -1;
  }
  if (kind === 'talent_eq') {
    return get(`talent:${a}:${b}`) === c;
  }
  if (kind === 'result_is') {
    return ctx.result === a;
  }
  if (kind === 'cflag_between') {
    // 左闭右开：`X >= 下界 && X < 上界`
    const value = get(`cflag:${a}:${b}`);
    return value >= c && value < d;
  }
  if (kind === 'flag_between') {
    // 【C 区 2026-10-24】FLAG 侧的同型区间判据（族 13 金红桃的两段分岔要
    // 按狂王城胜负读 `FLAG:225` 一类旗号；FLAG 是**一维**表，故只有
    // 旗号 / 下界 / 上界三个实参）。左闭右开：`X >= 下界 && X < 上界`。
    const value = get(`flag:${a}`);
    return value >= b && value < c;
  }
  if (kind === 'portcflag_between') {
    // 【C 区 2026-10-24】PORT_CFLAG 扩展表上的区间判据（ADR-0001 的移植自建
    // 二维表）。实参形状与 cflag_between 相同，但**第二实参是字符串键名**
    // 而不是下标号：`['portcflag_between', cid, '金红桃·差事', 1, 2]`。
    // 键名必须是 yml/PortCFlag.yml 登记过的中文名，否则恒读 0。
    // 用它是因为族 13 的段 18 要按「差事」两档分岔，而差事按操作者拍板
    // 落在 portcflag 上（cflag_between 读不到，分岔会塌成一版）。
    const value = era.get(`portcflag:${a}:${b}`) || 0;
    return value >= c && value < d;
  }
  throw new Error(`未知的结局段条件：${kind}`);
}

/**
 * 执行一段步列表（递归：if / ask）。
 * @param {Array<Array>} steps
 * @param {{family: number, result?: number}} ctx 族号（`sub` 用）与当前输入结果
 * @returns {Promise<void>}
 */
async function run_steps(steps, ctx) {
  for (const step of steps) {
    const [op, a, b, c] = step;
    if (op === 'd') {
      era.drawLine();
    } else if (op === 'l') {
      era.print(interpolate(a));
    } else if (op === 'w') {
      era.print(interpolate(a));
      await era.waitAnyKey();
    } else if (op === 'btn') {
      // 选项按钮：一枚一条。正文不写 [编号] 前缀（引擎按 showAcc 拼，PR #30）；
      // **按钮打印后不再等键**——任何一次成功回传都会清空按钮白名单，在
      // 按钮后面夹一次等键会让按钮点不动（下一次 INPUT 就在几步之后）。
      for (const [accelerator, content] of a) {
        era.printButton(content, accelerator);
      }
    } else if (op === 'f') {
      await era.waitAnyKey();
    } else if (op === 'align') {
      era.setAlign(a); // ALIGNMENT CENTER / LEFT
    } else if (op === 'exflag') {
      era_exflag.set(a, era_exflag.get(a) + b);
    } else if (op === 'exflag_set') {
      era_exflag.set(a, b);
    } else if (op === 'cflag') {
      era.set(`cflag:${a}:${b}`, get(`cflag:${a}:${b}`) + c);
    } else if (op === 'portcflag') {
      // 【C 区 2026-10-24】`['portcflag', cid, '键名', 增量]`：移植自建的
      // 二维角色扩展表（ADR-0001）。键名必须是 yml/PortCFlag.yml 里登记
      // 过的中文名，未登记的名字引擎侧静默丢弃——六个族的段只增不重置，
      // 计数器归零一律在各线 daily() 里做（步词只能加常量）。
      era.set(
        `portcflag:${a}:${b}`,
        (era.get(`portcflag:${a}:${b}`) || 0) + c,
      );
    } else if (op === 'talent') {
      era.set(`talent:${a}:${b}`, c);
    } else if (op === 'base') {
      era.set(`base:${a}:${b}`, get(`base:${a}:${b}`) + c);
    } else if (op === 'exp') {
      era.set(`exp:${a}:${b}`, get(`exp:${a}:${b}`) + c);
    } else if (op === 'inconseq') {
      await inconseq_select(a); // 菲娅线因果选择（event-ending.js）
    } else if (op === 'sub') {
      await run_end_script(ctx.family, String(a)); // CALL 同族另一段
    } else if (op === 'finish') {
      op_finish();
    } else if (op === 'leave') {
      await op_leave(a);
    } else if (op === 'rampage') {
      await op_rampage();
    } else if (op === 'rampage_keep') {
      await op_rampage_keep();
    } else if (op === 'if') {
      const [, cond, then_steps, else_steps] = step;
      await run_steps(
        test_cond(cond, ctx) ? then_steps : (else_steps ?? []),
        ctx,
      );
    } else if (op === 'ask') {
      await run_ask(a, ctx);
    } else {
      throw new Error(`未知的结局段步骤：${op}`);
    }
  }
}

/**
 * `['ask', {prompt, branches, else?, again?, after?}]`：INPUT 分岔。
 * `again` 为真时未命中重问（跳回询问头）。
 * @param {object} ask 见数据文件头注
 * @param {{family: number, result?: number}} ctx
 */
async function run_ask(ask, ctx) {
  for (;;) {
    await run_steps(ask.prompt ?? [], ctx);
    const result = await era.input();
    ctx.result = result;
    const branch = ask.branches[result];
    if (branch !== undefined) {
      await run_steps(branch, ctx);
      break;
    }
    if (ask.again) {
      continue; // 未命中重问
    }
    await run_steps(ask.else ?? [], ctx);
    break;
  }
  await run_steps(ask.after ?? [], ctx);
}

/**
 * 跑一族一小节的数据段（END_FAMILY 的实现体）。
 * @param {number} family 族号（LOCAL）
 * @param {string} section 小节键（线值 / 10 的字符串形）
 * @returns {Promise<void>}
 */
async function run_end_script(family, section) {
  const entry = END_SCRIPTS[family]?.[section];
  // 【实绩】结局图鉴：各族的终点段（带 2801/finish 标记的小节）
  const END_SECTION_KEYS = {
    '10_10': 'garde_love',
    '10_19': 'garde_lust',
    '7_12': 'fia_a',
    '7_22': 'fia_b',
    '11_9': 'square',
    '11_20': 'square_b',
    '14_9': 'spade_a',
    '14_20': 'spade_b',
    // 【C 区 2026-10-24】六条空白角色线的终点段（各族的收尾小节）
    '5_9': 'mao_love',
    '5_20': 'mao_lust',
    '6_9': 'lily_love',
    '6_22': 'lily_lust',
    '8_9': 'qiong_love',
    '8_20': 'qiong_lust',
    '9_9': 'princeth_love',
    '9_22': 'princeth_lust',
    '12_9': 'club_love',
    '12_20': 'club_lust',
    '13_9': 'heart_love',
    '13_20': 'heart_lust',
    // 【2026-10-25 拍板 3A】露露姆（族 21）双结局
    '21_9': 'lulum_love',
    '21_20': 'lulum_lust',
  };
  const end_key = END_SECTION_KEYS[`${family}_${section}`];
  if (end_key) call_handler('ach:codex_end', end_key);
  if (entry === undefined) {
    // 空间内缺失：TRYCALLFORM 落空（无脚本的小节静默跳过）
    return;
  }
  // 【#802】结局整段走 ending 上下文（金白 #FFE9B0）；按钮/选项不受影响
  await with_style('ending', () => run_steps(entry.steps, { family }));
}

// 装载期注册：END_SCRIPTS 的键即声明空间（见上）。**顺序有意义**——本文件
// require 的 data/ending-scripts 在它自己尾部的合并块里已经把 data/ending-lines
// 的六族并进了同一份 END_SCRIPTS 对象，所以这里的循环能看到十二族。
for (const family of Object.keys(END_SCRIPTS)) {
  END_FAMILY.register(Number(family), (section) =>
    run_end_script(Number(family), String(section)),
  );
}

module.exports = {
  END_FAMILY,
  interpolate,
  run_end_script,
  run_steps,
  test_cond,
};
