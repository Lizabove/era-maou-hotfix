/**
 * @file 露露姆「今日推荐」的选择器（2026-10-25）。
 *
 * 纯函数式：`read_state()` 只读状态 → `select(available)` 按分数选一条。
 * 规则与台词在 `data/advice-rules.js`；本文件只负责读状态、打分与轮换。
 *
 * == 轮换与粘滞 ==
 *   - 紧急（≥90 分）直接取最高，跳过轮换；
 *   - 否则取最高分；与第二名的分差 ≥ BAND(15) 就是它；
 *   - 分差 < 15 时，把「最高分 − BAND 以内」的候选按 `(day*2+slot) % n`
 *     确定性轮换 —— 不用 Math.random，同一状态永远同一答案；
 *   - 同一（日,时段）内保持已选（sticky），换时段或紧急事件才重算。
 *
 * == 不新增存档位 ==
 * 全部现算；粘滞只活在本进程内。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { BAND, LINES, RULES, TUTORIAL_BOOST_DAYS, URGENT, fill } = require('#/data/advice-rules');
const { CHAPTERS } = require('#/data/help-topic-catalog');

/** 引导十段走完（flag:580）才算「可以给每日建议」 */
const GUIDE_STEPS = 10;

/** 粘滞缓存：key = `${day}:${slot}` */
let sticky = { id: '', key: '' };

/**
 * 能力值提升页「保有珠一览」显示的 12 个珠槽（`page/page-ablup.js` 的
 * `show_juel`：count 0..11 → 0,1,2,14,4..10,100；3→14、11→100）。
 * 推荐算法要用同一张表，否则会推荐玩家去一个「看起来一点都没有」的页面。
 * 改 `show_juel` 的映射时必须同步这里。
 */
const JUEL_PAGE_SLOTS = Object.freeze([0, 1, 2, 14, 4, 5, 6, 7, 8, 9, 10, 100]);

const num = (key) => era.get(key) || 0;

/**
 * 读一次状态（只读）。
 * @returns {object}
 */
function read_state() {
  const maxStamina = num('maxbase:0:1') || 10000;
  const stamina = Math.min(Math.floor(maxStamina * 1.5), num('base:0:1') + num('cflag:0:9431'));
  const target = era_flag.target > 0 ? era_flag.target : 0;
  const targetHp = target ? num(`base:${target}:0`) : 0;
  const targetMaxHp = target ? num(`maxbase:${target}:0`) : 0;

  // 迷宫里的勇者：状态 2 = 侵攻中；最高层取 cflag:501
  let heroMaxFloor = 0;
  let heroCount = 0;
  for (const cid of era.getAddedCharacters()) {
    if (cid === 0) continue;
    if ((num(`cflag:${cid}:1`) || 0) !== 2) continue;
    heroCount += 1;
    const floor = num(`cflag:${cid}:501`);
    if (floor > heroMaxFloor) heroMaxFloor = floor;
  }

  // 怪物库存（与侵略页同源：ITEM:100-189）
  let monsters = 0;
  for (let i = 100; i < 190; i += 1) monsters += num(`item:${i}`);

  // 空楼层（1-9 层没有设施的层数）
  let emptyFloors = 0;
  for (let floor = 1; floor <= 9; floor += 1) {
    if (num(`flag:${floor + 349}`) === 0) emptyFloors += 1;
  }

  // 调教典未读章数（flag:506 是全书章节的位掩码）
  const mask = num('flag:506');
  const ch_count = Array.isArray(CHAPTERS) && CHAPTERS.length > 0 ? CHAPTERS.length : 15;
  let tutorialUnread = 0;
  for (let i = 0; i < ch_count; i += 1) {
    if (((mask >> i) & 1) === 0) tutorialUnread += 1;
  }

  let juel = 0;
  const roster = era.getAddedCharacters ? era.getAddedCharacters() : [];
  if (target && roster.includes(target)) {
    for (const slot of JUEL_PAGE_SLOTS) juel += num(`juel:${target}:${slot}`);
  }

  const hasEngineering = num('talent:0:384') === 1;
  const humanRealmFallen = num('flag:82') !== 0;
  const expeditionIntroSeen = num('cflag:0:9384') !== 0;
  const money = era_flag.money || 0;
  const canUnlockSiege =
    humanRealmFallen && expeditionIntroSeen && !hasEngineering && money >= 100000;
  const canCoronate =
    humanRealmFallen &&
    num('flag:87') > 0 &&
    num('flag:89') > 0 &&
    num('flag:91') > 0 &&
    num('flag:92') >= 15 &&
    num('exflag:2817') < 2;
  const targetIsUnawakenedBoss = Boolean(
    target &&
      num(`cflag:${target}:9387`) >= 1 &&
      num(`talent:${target}:85`) === 0 &&
      num(`talent:${target}:76`) === 0,
  );

  return {
    canCoronate,
    canUnlockSiege,
    day: era_flag.day_count || 0,
    emptyFloors,
    expeditionIntroSeen,
    hasEngineering,
    heroCount,
    heroMaxFloor,
    humanRealmFallen,
    juel,
    maxStamina,
    money,
    monsters,
    slot: era_flag.time || 0,
    stamina,
    staminaRatio: maxStamina > 0 ? stamina / maxStamina : 0,
    target,
    targetHpRatio: targetMaxHp > 0 ? targetHp / targetMaxHp : 0,
    targetIsUnawakenedBoss,
    targetObedience: target ? num(`abl:${target}:10`) : 0,
    trainCount: target ? num(`cflag:${target}:10`) : 0,
    tutorialUnread,
  };
}

/** @returns {boolean} 引导是否走完 */
function guide_done() {
  try {
    const { step } = require('#/system/guide-main');
    return step() >= GUIDE_STEPS;
  } catch (_) {
    return false;
  }
}

/**
 * 规则打分（导出给调试/闸用）。
 * @param {object} ctx
 * @returns {Array<{rule: object, score: number}>}
 */
function score_all(ctx) {
  return RULES.map((rule) => ({
    rule,
    score: Math.max(0, Math.min(100, Math.round(rule.score(ctx)))),
  })).filter((x) => x.score > 0);
}

/**
 * 选一条推荐。
 * @param {Set<number>} available 主菜单上真实存在的按钮号
 * @returns {{id: string, acc: number, urgent: boolean, line: string, score: number}|null}
 */
function select(available) {
  if (!guide_done()) return null;
  const ctx = read_state();
  const scored = score_all(ctx).filter((x) => available.has(x.rule.acc));
  if (scored.length === 0) return null;

  // 【2026-10-27】迎击一旦进紧急档（勇者 7 层以上）就压过一切，**包括满气力的侵略 100 分**。
  const crisis = scored.find((x) => x.rule.id === 'intercept' && x.score >= URGENT);
  if (crisis) return build(crisis, ctx);

  // 【v0.6.4】初次征服人间界（FLAG:82 != 0）且尚未观看「向着世界之外（远征猎场）」首次介绍事件时，
  // 露露姆优先高亮推荐去 [109] 侵略 查看新开启的「向着世界之外」远征入口！
  const exp_intro = scored.find(
    (x) => x.rule.id === 'expedition_unlock' && x.score >= URGENT,
  );
  if (exp_intro) return build(exp_intro, ctx);

  // 【2026-10-27 操作者拍板】开局前 5 天：只要调教典还没读完，就把它顶到推荐位
  if (ctx.day <= TUTORIAL_BOOST_DAYS) {
    const tut = scored.find((x) => x.rule.id === 'tutorial');
    if (tut) {
      sticky = { id: tut.rule.id, key: `${ctx.day}:${ctx.slot}` };
      return build(tut, ctx);
    }
  }

  scored.sort((a, b) => b.score - a.score || a.rule.acc - b.rule.acc);

  const urgent = scored.find((x) => x.score >= URGENT);
  if (urgent) return build(urgent, ctx);

  const key = `${ctx.day}:${ctx.slot}`;
  if (sticky.key === key) {
    const keep = scored.find((x) => x.rule.id === sticky.id);
    if (keep) return build(keep, ctx);
  }

  const top = scored[0];
  const band = scored.filter((x) => top.score - x.score < BAND);
  const chosen = band.length === 1
    ? top
    : band[(ctx.day * 2 + ctx.slot) % band.length];
  sticky = { id: chosen.rule.id, key };
  return build(chosen, ctx);
}

/** 组装返回结果（含台词替换） */
function build(chosen, ctx) {
  const pool = LINES[chosen.rule.id] || [];
  const idx = pool.length > 0 ? (ctx.day * 2 + ctx.slot) % pool.length : 0;
  return {
    acc: chosen.rule.acc,
    id: chosen.rule.id,
    line: pool.length > 0 ? fill(pool[idx], ctx) : '',
    score: chosen.score,
    urgent: chosen.score >= URGENT,
  };
}

/**
 * 调试用：每条规则的当前得分。
 * @returns {string[]}
 */
function debug_lines() {
  const ctx = read_state();
  const rows = score_all(ctx).map((x) => `${x.rule.id}:${x.score}`);
  return [
    `[advice] stamina=${Math.round(ctx.staminaRatio * 100)}% money=${ctx.money} heroFloor=${ctx.heroMaxFloor} monsters=${ctx.monsters}`,
    `[advice] ${rows.join(' ')}`,
  ];
}

/** 测试用：清空粘滞 */
function reset_sticky() {
  sticky = { id: '', key: '' };
}

module.exports = {
  GUIDE_STEPS,
  debug_lines,
  guide_done,
  read_state,
  reset_sticky,
  score_all,
  select,
};
