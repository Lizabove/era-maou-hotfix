/**
 * @file 对象交代（AM `SETFLAG "対象交代"` / 训练菜单 CHOICE 470 的等价实现，2026-10-25；
 *       v1.0.8 放开非助手资格门 + 静默旁观者虚拟 1v1 模式）。
 *
 * == 做什么 ==
 * 调教中途把**被调教者**换成助手：`TARGET ↔ ASSI`。不换调教者（那是 [902] 换助手上阵）。
 *
 * == 两种旁观形态（v1.0.8 修订） ==
 *   - 若原对象**具备助手资格**（`cflag:0 >= 2`）：原对象退到助手位旁观，保留双人/3P 参与，
 *     每回合被动 +300 欲情 / +100 恥情，且按 3B 拿助手经验。
 *   - 若原对象**不具备助手资格**（`cflag:0 < 2`）：进入**静默旁观者模式**——
 *     `era_flag.assi` 置 0、原对象静默退至一旁，**不参与任何数值结算、不涨被动欲情/恥情、
 *     不触发助手作业与双人/3P 指令**，等同于开一个虚拟时段让魔王×现行助手 1 对 1；
 *     可随时再点 `[914]` 换回原对象，调教结束时自动恢复原 `target`/`assi` 指针。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { chara } = require('#/facade/chara');
const { chara_callname } = require('#/utils/callname-utils');
const { clear_group } = require('#/system/train/position-state');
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

/** 开一场调教：记下开局对象与开局助手，清空上场残留 */
function begin_session(target) {
  SESSION.list = target > 0 ? [target] : [];
  SESSION.swapped = false;
  SESSION.initial_assi = assi_cid();
  // 仅在 round_tick 实际执行过指令时加入 trained，保证「开局直接切去享受助手且原对象无助手资格」时原对象零结算
  SESSION.trained = new Set();
  SESSION.ended_as_target = 0;
  SESSION.silent_bystander = 0;
  SESSION.silent_partner = 0;
  reset_passout_context();
}

/** 结束调教前记下此刻在场上的 TARGET，并在静默旁观者模式下恢复 assi 指针以便 EVENTEND 正常复位 */
function note_event_end(target) {
  SESSION.ended_as_target = target > 0 ? target : 0;
  if (SESSION.silent_bystander > 0) {
    if (SESSION.initial_assi > 0 && !era_flag.assi) {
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
  const partner = assi || SESSION.silent_bystander;
  if (!partner) return { ok: false, reason: '现在没有助手在场' };
  if (target <= 0) return { ok: false, reason: '现在这个对象没法换下床' };
  if (target === partner) return { ok: false, reason: '床上床下是同一个人' };
  if ((era.get(`base:${target}:0`) || 0) <= 0 || (era.get(`base:${target}:1`) || 0) <= 0) {
    return { ok: false, reason: `${chara_callname(target)}已经到极限了` };
  }
  if ((era.get(`base:${partner}:0`) || 0) <= 0 || (era.get(`base:${partner}:1`) || 0) <= 0) {
    return { ok: false, reason: `${chara_callname(partner)}已经到极限了` };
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

  // ── 分支 A：从静默旁观者模式切回原对象 ──
  if (SESSION.silent_bystander > 0) {
    const orig_target = SESSION.silent_bystander;
    const restored_assi = from;
    era_flag.target = orig_target;
    era_flag.assi = restored_assi;
    era_flag.player = 0;
    era_flag.assiplay = 0;
    era.set('flag:10012', orig_target);
    era.set('flag:10013', restored_assi);
    SESSION.silent_bystander = 0;
    SESSION.silent_partner = 0;
    switch_passout_context(from, orig_target);
    clear_group(from);
    clear_group(orig_target);
    require('#/system/train/continuous-kiss').clear_kiss(from);
    require('#/system/train/continuous-kiss').clear_kiss(orig_target);
    era.set('tflag:40', 0);
    era.set('tflag:41', 0);
    era_flag.prevcom = -1;
    const line = from === 37 ? pick('assistant_out') : '';
    if (line) era.print(line);
    else era.print(GENERIC(from, orig_target));
    return true;
  }

  const to = era_flag.assi;
  const from_qualified = (era.get(`cflag:${from}:0`) || 0) >= 2;

  // ── 分支 B：原对象不具助手资格 → 静默旁观者（虚拟 1v1） ──
  if (!from_qualified) {
    era_flag.target = to;
    era_flag.assi = 0;
    era_flag.player = 0;
    era_flag.assiplay = 0;
    era.set('flag:10012', to);
    era.set('flag:10013', 0);
    SESSION.silent_bystander = from;
    SESSION.silent_partner = to;
  } else {
    // ── 分支 C：原对象具助手资格 → 正常双人旁观 ──
    era_flag.target = to;
    era_flag.assi = from;
    era.set('flag:10012', to);
    era.set('flag:10013', from);
  }

  // 隔离双方失神上下文（保存原对象的 864-898 相位，恢复或清空新对象的），防止昏迷传染
  switch_passout_context(from, to);
  // 清体位与 3P 部位槽（AM 清体位/插入/六九式；本作清双方体位组 + 两槽）
  clear_group(from);
  clear_group(to);
  require('#/system/train/continuous-kiss').clear_kiss(from);
  require('#/system/train/continuous-kiss').clear_kiss(to);
  era.set('tflag:40', 0);
  era.set('tflag:41', 0);
  // 上一指令记录：换人后按新对象重新判定
  era_flag.prevcom = -1;
  SESSION.swapped = true;
  if (!SESSION.list.includes(to)) SESSION.list.push(to);
  // 台词：换上来的人 / 退下去的人
  const line = to === 37 ? pick('assistant_in') : from === 37 ? pick('assistant_out') : '';
  if (line) era.print(line);
  else if (!from_qualified) {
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
  note_event_end,
  other_participants,
  participants,
  round_tick,
  silent_bystander_cid,
  swap,
  was_trained,
};
