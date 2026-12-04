/**
 * @file 地城俘虏日常（2026-10-24 日常剧情加厚 · B4）：被抓住、待处置的
 *   勇者在据点牢里的零星动静。纯演出模块，不改任何经济、素质与状态。
 *
 * == 俘虏门（is_captive）判定依据 ==
 *
 *   - 捕获落点：战斗败北（力尽/投降/气绝）把 CFLAG:1 置 0
 *     （dungeon-battle.js:1138、:1143、:1148），随后 dungeon.js:753-756
 *     检出「状态既非 2 也非 3」即判陷落，调 get_down_enemy；
 *   - get_down_enemy（dungeon.js:1477-1497）是全部抓获来源的共口：
 *     扣钱、置新人标志（CFLAG:506 = 1，:1494）、清回城标志；
 *   - 另三种同落点的关押形态：投诚（善恶值 ≤ -150，dungeon.js:801-803）、
 *     灰色戒指（turnend-settle.js:370-384，文字即「成了魔王的俘虏」）、
 *     诱惑陷落（chara-temptation.js:147-151）。四条路都汇到
 *     状态 0 + 新人 1；
 *   - 处刑名单侧（event-execution-batch.js:144-151 listable）：可处置 =
 *     状态 0 或 7（7 为苗床，seedbed.js:74）；自动处刑的新人门
 *     （:716）：新人 === 1 且 顺从（ABL:10，chara-system.js:281）< 2。
 *
 *   ⚠ 新人标志是「本回合刚抓」的暂态位：EVENTTURNEND 每次时段结算开头
 *   对全角色清零（turnend-settle.js:91-113），玩家选「先放过」也清
 *   （event-execution-batch.js:762，「下次从侵攻回来才算新人」）。
 *   所以「新人 === 1」只够圈出当回合的新客，撑不起隔日的俘虏日常。
 *   本模块取**稳定交集**做门：状态 0（据点待机，四种关押形态的汇点，
 *   同时排除示众台 8（那有 event-nextday-pillory.js:141 的专属每日段）
 *   与苗床 7）＋ 顺从 < 2（未驯服，与 :716 同款）＋ 未士兵化
 *   （TALENT:254，event-execution-batch.js:166 的 [兵] 标签；士兵化
 *   已是己方战力，不再是待处置者）。名册角色本就全部经捕获、诱惑、
 *   投诚入队，据点待机且顺从不足 2 的，就是还没被处置的关押者。
 *   宁窄勿宽：四种形态中只取代码里的共同落点，不新增判定。
 *
 * == 冷却 ==
 *
 *   - 冷却 4 日：`portcflag:{cid}:俘虏动静日` 存上次演出日（day_count，
 *     flag:10000）。当日距上次满 4 日才可再掷；掷空不清冷却，次日再掷。
 *     键已在 yml/PortCFlag.yml 登记（id 27，注释指名本模块）；
 *   - 冷却过后再掷 rand(2)==0 才演（一半概率），一次至多演一人；
 *   - 与 A5 反抗动静（daily-living-scenes.js，冷却 5 日、键 id 23）同款
 *     的角色级冷却位写法。
 *
 * == 模板池（rand(4) 掷一） ==
 *
 *   0 对看守冷言冷语或讨价还价（2 变体）；
 *   1 试图逃跑未遂（摸到门口被拦下，纯叙事不改状态）；
 *   2 两名以上俘虏的低声交谈（打气/埋怨 2 变体；牢里只有一人时落回 3）；
 *   3 望着高墙出神（想家/想同队的人）。
 *
 * == 与投诚链的联动（只提气氛，绝不动善恶值） ==
 *
 *   善恶值 ≤ -150 的侵攻中勇者会在 dungeon.js:801-803 投诚（同一
 *   get_down_enemy 落到状态 0，同样过本门）。模板 3 对这类人
 *   （cflag:{cid}:151 ≤ -150）加一句「动摇」气氛收尾；善恶值只读不写。
 *
 * == 建议挂载点（本模块不自行接线，接线由主工位完成） ==
 *
 *   首选：ere/event/daily-scenes.js 注册器。俘虏是名册在队角色
 *   （除名只发生在处置时，event-execution-batch.js 的 dispose 系列），
 *   注册器挂在 run_event_newday 晨间段尾（每日一次、逐场景 try/catch、
 *   ADR-0009 收屏），与本模块的兜底口径一致。接线两行：
 *
 *     const { run_captive_daily } = require('#/dungeon/dungeon-captive-scenes');
 *     register('俘虏动静', run_captive_daily);
 *
 *   次选：dungeon_room_day 尾（dungeon-room.js:267）。但该循环按设施
 *   结算，俘虏并非设施，走这条路得另开角色循环，改动面更大，不推荐。
 *   不推荐 dungeon.js 的 run_dungeon：那是侵攻队伍（状态 2/12）的迷宫
 *   日常，俘虏状态 0，根本不在那条链上。
 *
 * 文案红线：破折号零、冒号引导零、无「不是A而是B」、无排比腔、
 * 无开发腔词；场景只做演出，不动经济与数值。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { with_style } = require('#/utils/text-style');
const { chara_callname } = require('#/utils/callname-utils');
const { get_exclusive_profile, is_inner_circle, is_summoned_monster } = require('#/chara/chara-category');
const { log_caught_error } = require('#/utils/safe-catch');

/** 冷却天数：演过之后隔 4 日才可再掷 */
const COOLDOWN = 4;

/** 冷却位（yml/PortCFlag.yml id 27「俘虏动静日」） */
const day_key = (cid) => `portcflag:${cid}:俘虏动静日`;

/** 读缺省 0（读未声明键返回 undefined，这里统一收 0） */
const get0 = (k) => era.get(k) || 0;

/** RAND:N（0..N-1）的缺省随机源 */
function default_rand(n) {
  return Math.floor(Math.random() * n);
}

/**
 * 俘虏门：被抓住、待处置的勇者。依据见文件头「俘虏门」节。
 * @param {number} cid 角色 ID
 * @returns {boolean} 是待处置俘虏时为真
 */
function is_captive(cid) {
  if (is_inner_circle(cid) || is_summoned_monster(cid)) return false;
  return (
    cid > 0 &&
    get0(`cflag:${cid}:1`) === 0 && // 状态：据点待机（捕获四形态的汇点）
    get0(`abl:${cid}:10`) < 2 && // 顺从不足 2：未驯服（处刑新人门同款）
    !get0(`talent:${cid}:254`) // 未士兵化：[兵] 已是己方战力
  );
}

/**
 * 名册中全部过门的俘虏（按名册序）。
 * @returns {number[]} 角色 ID 列表
 */
function captive_roster() {
  const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
  return added.filter(is_captive);
}

/**
 * 模板 0：对看守冷言冷语或讨价还价（2 变体）。
 * @param {string} name 称呼
 * @param {(n: number) => number} rand 随机源
 * @returns {string[]} 场景行
 */
function lines_guard(name, rand) {
  if (rand(2) === 0) {
    return [
      `${name}隔着栅栏打量路过的看守，慢悠悠开口。`,
      '「走这么快做什么，我又吃不了你。这地方闷得连数砖都算消遣。」',
      '看守脚步没停，栅栏里传来一声不满的啧。',
    ];
  }
  return [
    `${name}隔着栅栏叫住路过的看守。`,
    '「今晚的稀饭能换成干的吗。不换也行，那换个能说上话的来，我出一笔情报的价。」',
    '看守把食盆往栅栏里一推，一句话都没接。',
  ];
}

/**
 * 模板 1：试图逃跑未遂（摸到门口被拦下，纯叙事，不改状态）。
 * @param {string} name 称呼
 * @returns {string[]} 场景行
 */
function lines_escape(name) {
  return [
    `换岗的空当，${name}贴着墙根摸到了门边。`,
    '门闩还差半尺，阴影里的看守先一步按住了肩膀。',
    '「想好了再来。」没有绑绳，也没有声张，人被原路送回了铺上。',
  ];
}

/**
 * 模板 2：两名俘虏的低声交谈（打气/埋怨 2 变体）。
 * @param {string} name 称呼
 * @param {string} other 同牢者称呼
 * @param {(n: number) => number} rand 随机源
 * @returns {string[]} 场景行
 */
function lines_chat(name, other, rand) {
  if (rand(2) === 0) {
    return [
      `熄灯之后，${name}和${other}隔着过道压低声音说话。`,
      '「别做傻事。只要活着，就还有人惦记着来换我们。」',
      '「嗯。省点力气，明天要是有人来提审，我还想多讨一顿干的。」',
    ];
  }
  return [
    `熄灯之后，${name}和${other}隔着过道压低声音说话。`,
    '「都怪你，非说那一层藏着宝贝。」',
    '「……睡吧。这些话，墙听了都要学舌的。」',
  ];
}

/**
 * 模板 3：望着高墙出神。投诚者（善恶值 ≤ -150，dungeon.js:801-803）
 * 追加一句「动摇」气氛；善恶值只读不写。
 * @param {number} cid 角色 ID
 * @param {string} name 称呼
 * @returns {string[]} 场景行
 */
function lines_wall(cid, name) {
  const rows = [
    `放风的时候，${name}坐在墙根下，仰着头数墙垛。`,
    '「这墙，比老家城里的钟楼还高。」声音很轻，说给谁听都行。',
  ];
  if (get0(`cflag:${cid}:151`) <= -150) {
    rows.push(
      `看守换岗经过，${name}的视线一路跟着那串脚步声，看到很远的地方才收回来。`,
    );
  }
  return rows;
}

/**
 * run_captive_daily：俘虏日常入口。每回至多演一人；门外静默、
 * 冷却未满静默、掷空静默。异常不外抛（增益层兜底）。
 * @param {(n: number) => number} [rand] RAND:N 随机源（测试注入定值序）
 * @returns {Promise<void>} 无显式返回
 */
async function run_captive_daily(rand = default_rand) {
  try {
    const day = era_flag.day_count || 0;
    const captives = captive_roster();
    if (captives.length === 0) {
      return false;
    }
    // 冷却 4 日：当日距上次演出日不足 4 日的本轮跳过
    const due = captives.filter((cid) => day - get0(day_key(cid)) >= COOLDOWN);
    if (due.length === 0) {
      return false;
    }
    if (rand(2) !== 0) {
      return false; // 一半概率掷空；掷空不清冷却，次日再掷
    }
    // 一次至多演一人
    const cid = due[rand(due.length)];
    const name = chara_callname(cid);

    const excl = get_exclusive_profile(cid);
    let rows;
    const roll = rand(4);
    if (excl && typeof excl.captive_cell === 'function') {
      rows = excl.captive_cell(name);
    } else
    if (roll === 0) {
      rows = lines_guard(name, rand);
    } else if (roll === 1) {
      rows = lines_escape(name);
    } else if (roll === 2) {
      // 两名以上俘虏才有低声交谈；只有一人时落回望墙
      const other = captives.find((id) => id !== cid);
      if (other === undefined) {
        rows = lines_wall(cid, name);
      } else {
        rows = lines_chat(name, chara_callname(other), rand);
      }
    } else {
      rows = lines_wall(cid, name);
    }

    era.set(day_key(cid), day); // 记冷却：本次演出日

    await with_style('narrative', async () => {
      era.println();
      era.drawLine();
      for (const row of rows) {
        era.print(row);
      }
      await era.waitAnyKey();
    });
    return true;
  } catch (_) {
    /* 增益层：俘虏动静的任何异常都不上抛 */
    log_caught_error('dungeon/dungeon-captive-scenes:run_captive_daily', _);
    return false;
  }
}

module.exports = { run_captive_daily, is_captive };
