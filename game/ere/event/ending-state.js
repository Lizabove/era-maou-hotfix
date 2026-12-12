/** 结局类型、继承资格和保底魔玉收据。2817 只表示天界剧情阶段。 */
'use strict';

const era = require('#/era-electron');
const ex = require('#/era-utils/era-exflag');

const RUN = 'cstr:0:9534';
const RESULT = 'cstr:0:9535';
const RECEIPTS = 'global:ending_jade';
let sequence = 0;

// 同一周目的手动档、晨档和结算档共用一个标识。新周目重新生成，不用角色名或槽号当身份。
function ensure_run_id(legacy_slot) {
  let id = era.get(RUN);
  if (id) return id;
  if (legacy_slot != null) {
    // 旧档没有周目标识。以原槽及写档时间识别同一份旧档的重读，不回写旧档。
    const comment = String(era.get(`global:saves:${legacy_slot}`) || '');
    const stamp = comment.match(/\d{4}\/\d\d\/\d\d \d\d:\d\d:\d\d/)?.[0];
    id = `old-${legacy_slot}-${stamp || 'unknown'}-${era.get('flag:551') || 0}-${era.get('flag:10000') || 0}`;
  } else {
    id = globalThis.crypto?.randomUUID?.() || `run-${Date.now()}-${++sequence}`;
  }
  era.set(RUN, id);
  return id;
}

function reset_ending() {
  era.set(RUN, '');
  era.set(RESULT, '');
  ensure_run_id();
}

function mark_ending(kind) {
  ensure_run_id();
  era.set(RESULT, kind);
}

function closed_ending() {
  return ['normal', 'defeat'].includes(era.get(RESULT));
}

// 旧 98 号档也曾借 2817=2 表示普通结算或败亡：保留其继承资格，不单凭它新发天界奖励。
function can_inherit() {
  return closed_ending() || ex.heaven_finale_stage === 2;
}

function realms_done() {
  return [82, 87, 89, 91].every((n) => era.get(`flag:${n}`) > 0) && era.get('flag:92') >= 15;
}

function has_crazylord_victory() {
  return (era.get('global:crazylord_truly_beaten') || 0) >= 1;
}

// 历史胜绩只保证到期结局。提前加冕仍需本局四界四堡归顺或已开启终章。
function heaven_access() {
  const stage = ex.heaven_finale_stage;
  const early = stage >= 1 || realms_done();
  return { stage, early, deadline: early || has_crazylord_victory() };
}

function heaven_final_done() {
  if (ex.heaven_finale_stage !== 2) return false;
  const kind = era.get(RESULT);
  if (kind) return kind === 'heaven';
  return realms_done() || ex.shrine_stage >= 4 || ex.shrine_progress() >= 50000 ||
    has_crazylord_victory();
}

// 收据与魔玉同在 global.sav：回读结算前的 99 号档也不能重复领。
function grant_jade_once(amount, credit) {
  const id = ensure_run_id();
  const receipts = era.get(RECEIPTS) || {};
  if (receipts[id] || amount <= 0 || !credit(amount)) return false;
  const receipt = { amount, kind: era.get(RESULT), day: era.get('flag:10000') };
  era.set(RECEIPTS, { ...receipts, [id]: receipt });
  return true;
}

function normal_already_paid() {
  const receipt = era.get(RECEIPTS)?.[era.get(RUN)];
  return receipt?.kind === 'normal' && receipt.day === era.get('flag:10000');
}

module.exports = {
  ensure_run_id, reset_ending, mark_ending, closed_ending, can_inherit,
  realms_done, heaven_access, heaven_final_done, grant_jade_once, normal_already_paid,
};
