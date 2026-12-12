/**
 * 角色号是可回收的槽位。实例标识只在建立关系时分配；引擎移除/重置角色时
 * 会清空该行 CSTR，普通存读档则保留。9350 只作兼容索引，不作身份凭证。
 */
'use strict';

const era = require('#/era-electron');
const { chara_callname, chara_nickname } = require('#/utils/callname-utils');

const SLOT_CHILD_MOTHER_ID = 9350; // CFLAG
const INSTANCE = 9352; // CSTR；9350/9351 为衣柜
const LINEAGE = 9353; // CSTR；9354 为照护交接
const UNKNOWN_MOTHER = '身份待确认';
let sequence = 0;

function present(cid) {
  return Number.isInteger(cid) && cid >= 0 && era.getAddedCharacters().includes(cid);
}

function identity_of(cid) {
  if (!present(cid)) return '';
  const value = era.get(`cstr:${cid}:${INSTANCE}`);
  return typeof value === 'string' ? value : '';
}

function ensure_identity(cid) {
  if (!present(cid)) return '';
  const current = identity_of(cid);
  if (current) return current;
  // 不占用养成/遗传的随机序列。无 Web Crypto 的脚本宿主以毫秒与进程内序号区分。
  const token = globalThis.crypto?.randomUUID?.() || `${Date.now()}_${++sequence}_${cid}`;
  era.set(`cstr:${cid}:${INSTANCE}`, token);
  return token;
}

function matches_identity(cid, token) {
  return Boolean(token) && identity_of(cid) === token;
}

function display_of(cid) {
  return {
    cid,
    name: chara_callname(cid),
    nickname: chara_nickname(cid),
    boss: era.get(`cflag:${cid}:9387`) || 0,
  };
}

/** 只保留血缘所需的小快照，不把整份遗传表再存一遍。 */
function record_birth(child, mother, father) {
  const owner = ensure_identity(child);
  if (!owner) return;
  const { cid, token, name, nickname, boss, aptitude } = mother;
  const record = {
    owner,
    mother: { cid, token, name, nickname, boss, aptitude },
    father: father && { cid: father.cid, token: father.token },
  };
  era.set(`cflag:${child}:${SLOT_CHILD_MOTHER_ID}`, cid > 0 ? cid : 0);
  era.set(`cstr:${child}:${LINEAGE}`, JSON.stringify(record));
}

// 缺失才允许走旧档证据；快照损坏、跨人复制都不能降级为按号认亲。
function birth_record(child) {
  const raw = era.get(`cstr:${child}:${LINEAGE}`);
  if (!raw) return null;
  try {
    const record = JSON.parse(raw);
    if (matches_identity(child, record?.owner)) return record;
  } catch (_) {
    // 保留原值，不用当前同号角色覆写。
  }
  return {};
}

function legacy_mother_matches(child, mom) {
  // getAddedCharacters() 按数值键枚举，只有 no 才是实际加入顺序。
  const order = era.get('no');
  if (!Array.isArray(order) || !present(mom) || !present(child)) return false;
  const i = order.indexOf(mom);
  const j = order.indexOf(child);
  if (i < 0 || j <= i || i !== order.lastIndexOf(mom) || j !== order.lastIndexOf(child)) return false;
  // 名字不能用来认人；已有家谱若与当前候选矛盾，则连同号双向关系也不采信。
  const loop = (era.get('flag:551') || 0) + 1;
  const archive = era.get('global:dynasty')?.[`${loop}_${child}_${chara_callname(child)}`];
  if (archive && (archive.mother_id !== mom || archive.mother_name !== chara_callname(mom))) return false;
  return era.get(`c_relation:${child}:${mom}`) === 6 &&
    [7, 8].includes(era.get(`c_relation:${mom}:${child}`));
}

/** live 仅供交互；历史显示与打工适性永不取自替补。 */
function maternal_profile(child) {
  const cid = era.get(`cflag:${child}:${SLOT_CHILD_MOTHER_ID}`) || 0;
  const record = birth_record(child);
  if (!record) {
    if (!cid) return null;
    if (cid > 0 && legacy_mother_matches(child, cid)) {
      return { ...display_of(cid), live: cid, legacy: true };
    }
  } else {
    const m = record.mother;
    if (m?.token && m.cid === cid && cid >= 0 && m.token !== record.owner) {
      // 暂离前固定的旧档关系不另造第二条新谱；母亲已离队时子代也可能回收其槽号。
      const owner = record.father ? record.owner : '';
      return { ...m, owner, live: matches_identity(cid, m.token) ? cid : -1 };
    }
  }
  return { cid, name: UNKNOWN_MOTHER, pending: true, live: -1 };
}

function parent_matches(child, parent, type) {
  const record = birth_record(child);
  if (record) {
    if (type === 5 && record.owner && !record.father) return true;
    const ref = type === 6 ? record.mother : record.father;
    return ref?.cid === parent && matches_identity(parent, ref.token);
  }
  if (type !== 6 || parent === 0) return true;
  const mom = era.get(`cflag:${child}:${SLOT_CHILD_MOTHER_ID}`) || 0;
  return !mom || (mom === parent && legacy_mother_matches(child, parent));
}

module.exports = {
  SLOT_CHILD_MOTHER_ID,
  UNKNOWN_MOTHER,
  display_of,
  ensure_identity,
  identity_of,
  matches_identity,
  maternal_profile,
  parent_matches,
  record_birth,
};
