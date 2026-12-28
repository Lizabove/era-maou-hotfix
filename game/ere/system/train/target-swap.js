/**
 * @file 对象交代（AM `SETFLAG "対象交代"` / 训练菜单 CHOICE 470 的等价实现，2026-10-25；
 *       v1.0.8 放开非助手资格门 + 静默旁观者虚拟 1v1 模式）。
 *
 * == 做什么 ==
 * 调教中途把**被调教者**换成助手：`TARGET ↔ ASSI`。不换调教者（那是 [902] 换助手上阵）。
 *
 * == 两种旁观形态（v1.0.8 修订） ==
 *   - 若原对象具备助手资格且仍有气力：原对象退到助手位旁观，保留双人/3P 参与，
 *     每回合被动 +300 欲情 / +100 恥情，且按 3B 拿助手经验。
 *   - 若原对象不具备助手资格或气力耗尽：进入静默旁观者模式——
 *     `era_flag.assi` 置 -1、原对象静默退至一旁，**不参与任何数值结算、不涨被动欲情/恥情、
 *     不触发助手作业与双人/3P 指令**，等同于开一个虚拟时段让魔王×现行助手 1 对 1；
 *     体力和气力均为正才可换回，结束时恢复开场组合并结算已完成的回合。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { chara } = require('#/facade/chara');
const { chara_callname } = require('#/utils/callname-utils');
const { clear_group, clear_pulled_out } = require('#/system/train/position-state');
const {
  switch_passout_context,
  reset_passout_context,
} = require('#/system/train/passout');
const { LINES, GENERIC } = require('#/data/swap-text');

/** 本场调教里被调教过的人（开局对象 + 换上来的人），去重 */
const SESSION = {
  list: [],
  swapped: false,
  initial_assi: 0,
  trained: new Set(),
  ended_as_target: 0,
  silent_bystander: 0,
  silent_partner: 0,
};

/** 旁观者每回合的被动欲望（仅限具备助手资格的旁观者） */
const PASSIVE_DESIRE = 300;
const PASSIVE_SHAME = 100;

/** @returns {number} 当前助手；没挂返回 0 */
function assi_cid() {
  const assi = era_flag.assi;
  return typeof assi === 'number' && assi > 0 ? assi : 0;
}

/** 当前是否处于静默旁观者（非助手资格原对象暂离）模式 */
function has_silent_bystander() {
  return SESSION.silent_bystander > 0;
}

/** 取得静默旁观者角色 ID（无则返回 0） */
function silent_bystander_cid() {
  return SESSION.silent_bystander > 0 ? SESSION.silent_bystander : 0;
}

/** 会话级按角色隔离的口上/状态单槽 TFLAG（防止助手与原目标互相污染或抢锁） */
const SESSION_TFLAG_IDS = [35, 9380, 9383, 9384];
const session_tflags_by_cid = new Map();

function save_session_tflags(cid) {
  if (!cid || cid <= 0) return;
  const snap = {};
  for (const id of SESSION_TFLAG_IDS) {
    snap[id] = era.get(`tflag:${id}`) || 0;
  }
  session_tflags_by_cid.set(cid, snap);
}

function load_session_tflags(cid) {
  const snap = session_tflags_by_cid.get(cid);
  for (const id of SESSION_TFLAG_IDS) {
    era.set(`tflag:${id}`, snap ? snap[id] || 0 : 0);
  }
}

function switch_session_tflags(fromCid, toCid) {
  if (fromCid === toCid) return;
  save_session_tflags(fromCid);
  load_session_tflags(toCid);
}

/**
 * 切换调教目标（[914] 对象交代 / [912] 对换调教）时统一隔离与清空跨角色瞬态上下文，
 * 避免原目标残留或继承助手的 prevcom/插入态/屈服刻印结算/口上锁等状态。
 * @param {number} fromCid
 * @param {number} toCid
 */
function reset_transient_context(fromCid, toCid) {
  // 隔离双方失神上下文与会话级口上/榨乳单槽位图
  switch_passout_context(fromCid, toCid);
  switch_session_tflags(fromCid, toCid);
  // 清体位与 3P 部位槽及显式拔出瞬态
  clear_group(fromCid);
  clear_group(toCid);
  if (typeof clear_pulled_out === 'function') clear_pulled_out();
  try {
    const ck = require('#/system/train/continuous-kiss');
    if (typeof ck.clear_kiss === 'function') {
      ck.clear_kiss(fromCid);
      ck.clear_kiss(toCid);
    }
  } catch (_) {}
  try {
    const ue = require('#/system/train/equip-unequip-state');
    if (typeof ue.clear_equip_unequip === 'function') ue.clear_equip_unequip();
  } catch (_) {}
  try {
    const ur = require('#/system/train/urethra-state');
    if (typeof ur.clear_urethra_unequip === 'function') ur.clear_urethra_unequip();
  } catch (_) {}
  // 清零跨回合/跨角色共享槽，确保换人后按新对象独立判定
  const { game } = require('#/facade/game');
  game.train.对象膣内射精 = 0; // tflag:38
  game.train.屈服刻印结算 = 0; // tflag:200
  game.system.上次调教者是助手 = 0; // tflag:50
  game.system.V虫产卵 = 0; // tflag:120
  game.system.A虫产卵 = 0; // tflag:121
  game.system.反抗刻印回避 = 0; // tflag:150
  era.set('tflag:40', 0);
  era.set('tflag:41', 0);
  era.set('tflag:42', 0);
  era.set('tflag:59', 0);
  era.set('tflag:60', 0);
  era_flag.prevcom = -1;
  era_flag.selectcom = -1;
}

/** 开场调教：记下开局对象与开局助手，清空上场残留 */
function begin_session(target) {
  SESSION.list = target > 0 ? [target] : [];
  SESSION.swapped = false;
  SESSION.initial_assi = assi_cid();
  // 仅在 round_tick 实际执行过指令时加入 trained，保证「开局直接切去享受助手且原对象无助手资格」时原对象零结算
  SESSION.trained = new Set();
  SESSION.ended_as_target = 0;
  SESSION.silent_bystander = 0;
  SESSION.silent_partner = 0;
  session_tflags_by_cid.clear();
  reset_passout_context();
}

/** 取出并消费指定角色的会话榨乳量（tflag:35），杜绝换人归属错乱或二次发奶 */
function take_session_milk(cid) {
  if (!cid || cid <= 0) return 0;
  const snap = session_tflags_by_cid.get(cid);
  const live = era_flag.target === cid ? era.get('tflag:35') || 0 : 0;
  const units = snap ? snap[35] || 0 : live;
  if (snap) snap[35] = 0;
  if (era_flag.target === cid) era.set('tflag:35', 0);
  return units;
}

/** 结束调教前记下此刻在场上的 TARGET 及其实时会话快照，并在静默旁观者模式下恢复 assi 指针以便 EVENTEND 正常复位 */
function note_event_end(target) {
  if (target > 0) save_session_tflags(target);
  SESSION.ended_as_target = target > 0 ? target : 0;
  // 场内 [902]/[912] 需要跟随当前站位；EVENTEND 要把开场组合写回上次人选。
  if (SESSION.swapped && SESSION.list[0] > 0) {
    era_flag.target_record = SESSION.list[0];
    era_flag.assi_record = SESSION.initial_assi;
  }
  if (SESSION.silent_bystander > 0) {
    if (SESSION.initial_assi > 0 && era_flag.assi <= 0) {
      era_flag.assi = SESSION.initial_assi;
    }
    SESSION.silent_bystander = 0;
    SESSION.silent_partner = 0;
  }
}

/** 某人本场是否作为 TARGET 执行过至少一回合指令 */
function was_trained(cid) {
  return cid > 0 && SESSION.trained.has(cid);
}

/** 本场被调教过的人（去重、按先后） */
function participants() {
  return [...SESSION.list];
}

/** 本场除当前对象外、实际被调教过的参与者（要被补结算的人） */
function other_participants() {
  const current = era_flag.target;
  return SESSION.list.filter(
    (cid) =>
      cid > 0 &&
      cid !== current &&
      (SESSION.trained.has(cid) || cid === SESSION.ended_as_target),
  );
}

/** 本场是否发生过对象交代 */
function has_swapped() {
  return SESSION.swapped;
}

/** 某人是否「换下来的旁观者」（在助手位、且不是开局那位助手） */
function is_watcher(cid) {
  return (
    SESSION.swapped &&
    cid > 0 &&
    cid !== SESSION.initial_assi &&
    cid === era_flag.assi &&
    SESSION.list.includes(cid) &&
    cid !== era_flag.target
  );
}

/**
 * 助手经验是否该给当前助手（操作者拍板 ③）：
 *   - 正常助手（没发生过换人）→ 给；
 *   - 换人后的旁观者 → 默认不给；**两人都有助手资格**时给（3B）。
 * @returns {boolean}
 */
function assistant_exp_allowed() {
  if (has_silent_bystander()) return false;
  const assi = assi_cid();
  if (assi <= 0 || !is_watcher(assi)) return true;
  return both_qualified();
}

/** 当前对象与旁观者是否都具助手资格 */
function both_qualified() {
  const assi = assi_cid();
  if (assi <= 0) return false;
  return (
    (era.get(`cflag:${era_flag.target}:0`) || 0) >= 2 &&
    (era.get(`cflag:${assi}:0`) || 0) >= 2
  );
}

/**
 * 能不能换人（返回 { ok, reason }）。
 * v1.0.8：已放开「当前对象必须具助手资格（cflag:0 >= 2）」的前置门；
 * 处于静默旁观者模式时允许切回原对象。
 * @returns {{ok: boolean, reason: string|null}}
 */
function guard() {
  const target = era_flag.target;
  const assi = assi_cid();
  const partner = SESSION.silent_bystander || assi;
  if (!partner) return { ok: false, reason: '现在没有助手在场' };
  if (target <= 0) return { ok: false, reason: '现在这个对象没法换下床' };
  if (target === partner) return { ok: false, reason: '床上床下是同一个人' };
  if ((era.get(`base:${target}:0`) || 0) <= 0) {
    return { ok: false, reason: `${chara_callname(target)}体力耗尽，无法换人` };
  }
  if ((era.get(`base:${partner}:0`) || 0) <= 0) {
    return { ok: false, reason: `${chara_callname(partner)}体力耗尽，不能上场` };
  }
  if ((era.get(`base:${partner}:1`) || 0) <= 0) {
    return { ok: false, reason: `${chara_callname(partner)}气力耗尽，不能上场` };
  }
  // 拘束（AM TEQUIP:拘束 ≈ 本作 tequip:44 绳索/拘束）
  if (era.get(`tequip:${target}:44`)) {
    return { ok: false, reason: '对方还被拘束着，先解开' };
  }
  // 摄像（TEQUIP:攝像機 ≈ train.录像摄影）
  if (chara(target).train.录像摄影) {
    return { ok: false, reason: '水晶球还在录着，先关掉' };
  }
  // 推倒：单人推倒（158）不可，Ｗ推倒（159）可以
  if (era.get(`tequip:${target}:158`) && !era.get(`tequip:${target}:159`)) {
    return { ok: false, reason: '现在被推倒着，换不了人' };
  }
  if (era.get(`tequip:${era_flag.player}:158`)) {
    return { ok: false, reason: '现在被推倒着，换不了人' };
  }
  return { ok: true, reason: null };
}

/**
 * 执行对象交代（不消耗回合）。
 * @returns {Promise<boolean>} 是否换成功
 */
async function swap() {
  if (!guard().ok) return false;
  const from = era_flag.target;

  // 两个方向都先决定谁能留在助手位。气力耗尽时只能静默退场，
  // 即使刚刚换回原对象，也不能把耗尽的一方重新挂到 ASSI。
  const returning = has_silent_bystander();
  const to = returning ? SESSION.silent_bystander : era_flag.assi;
  const exhausted = (era.get(`base:${from}:1`) || 0) <= 0;
  const qualified = (era.get(`cflag:${from}:0`) || 0) >= 2;
  const restoring_assi = returning && from === SESSION.initial_assi;
  const silent = exhausted || (!qualified && !restoring_assi);

  era_flag.target = to;
  era_flag.assi = silent ? -1 : from;
  if (silent || returning || era_flag.player === to) {
    era_flag.player = 0;
    era_flag.assiplay = 0;
  }
  era.set('flag:10012', to);
  era.set('flag:10013', era_flag.assi);
  SESSION.silent_bystander = silent ? from : 0;
  SESSION.silent_partner = silent ? to : 0;

  // 统一隔离双方失神/口上/榨乳槽，清理体位、接吻与全部跨回合共享 tflag
  reset_transient_context(from, to);
  SESSION.swapped = true;
  if (!SESSION.list.includes(to)) SESSION.list.push(to);
  // 台词：换上来的人 / 退下去的人
  if (exhausted) {
    era.print(`${chara_callname(from)}气力耗尽，退到一旁休息。接下来由${chara_callname(to)}上场。`);
    return true;
  }
  const line = !returning && to === 37 ? pick('assistant_in') : from === 37 ? pick('assistant_out') : '';
  if (line) era.print(line);
  else if (silent) {
    era.print(`你示意${chara_callname(from)}暂且退到一旁静候，独自将${chara_callname(to)}拉到了床上。`);
  } else {
    era.print(GENERIC(from, to));
  }
  return true;
}

/** 取一句露露姆口上（两条轮换，不刷屏） */
function pick(key) {
  const pool = LINES[key] || [];
  if (pool.length === 0) return '';
  return pool[Math.floor(Math.random() * pool.length)];
}

/** 每回合：记录当回合受训对象 + 仅对具备助手资格的旁观者加算被动欲望 */
function round_tick() {
  const cur_target = era_flag.target || 0;
  if (cur_target > 0) SESSION.trained.add(cur_target);
  if (!SESSION.swapped || SESSION.silent_bystander > 0) return 0;
  const assi = assi_cid();
  if (!assi || !is_watcher(assi)) return 0;
  if ((era.get(`cflag:${assi}:0`) || 0) < 2) return 0;
  era.add(`palam:${assi}:5`, PASSIVE_DESIRE); // 欲情
  era.add(`palam:${assi}:8`, PASSIVE_SHAME); // 恥情
  return 1;
}

module.exports = {
  PASSIVE_DESIRE,
  PASSIVE_SHAME,
  assistant_exp_allowed,
  begin_session,
  both_qualified,
  guard,
  has_silent_bystander,
  has_swapped,
  is_watcher,
  load_session_tflags,
  note_event_end,
  other_participants,
  participants,
  reset_transient_context,
  round_tick,
  silent_bystander_cid,
  swap,
  switch_session_tflags,
  take_session_milk,
  was_trained,
};
