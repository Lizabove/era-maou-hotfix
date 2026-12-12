/** 亲本在生产时确定，照护交接只移动记录。日期仍用 CFLAG:110，沿用跨周目平移。 */
'use strict';

const era = require('#/era-electron');
const { nid } = require('#/chara/chara-family');
const { ensure_identity, matches_identity } = require('#/chara/lineage-identity');
const { snapshot_parent } = require('#/chara/chara-make-inherit');

const care_key = (cid) => `cstr:${cid}:9354`;

function parent_snapshot(cid) {
  if (cid < 0) return { cid };
  return {
    ...snapshot_parent(cid),
    nid: nid(cid),
    level: era.get(`cflag:${cid}:9`) || 0,
  };
}

/** 不向已复用的角色编号写关系；外部父亲的负数码保持原样。 */
function present_parent(parent) {
  if (parent.cid < 0) return parent.cid;
  return matches_identity(parent.cid, parent.token) ? parent.cid : -1;
}

function valid_parent(parent) {
  if (!Number.isInteger(parent?.cid)) return false;
  if (parent.cid < 0) return parent.cid === -1 || parent.cid === -4;
  return Boolean(typeof parent.token === 'string' && parent.token &&
    parent.talents && parent.keywords);
}

function read_record(cid) {
  const raw = era.get(care_key(cid));
  if (!raw) return null;
  let record;
  try {
    record = JSON.parse(raw);
  } catch {
    return null;
  }
  return valid_parent(record?.father) && matches_identity(cid, record.holder)
    ? record : null;
}

function save_record(cid, record) {
  era.set(care_key(cid), JSON.stringify({ ...record, holder: ensure_identity(cid) }));
}

function clear_record(cid) {
  if (era.get(care_key(cid))) era.set(care_key(cid), '');
}

/** 角色父亲原本只存名字编号 + 1。本人若在生产前离队，仍有原始依据可查。 */
function remember_father(mother, father) {
  save_record(mother, {
    storedFather: era.get(`cflag:${mother}:111`),
    father: parent_snapshot(father),
  });
}

function remembered_father(mother) {
  const record = read_record(mother);
  return record && !record.mother && record.storedFather === era.get(`cflag:${mother}:111`)
    ? record.father : null;
}

function resolve_father(mother) {
  const stored = era.get(`cflag:${mother}:111`) || 0;
  if (stored <= 0) return stored;
  const father = remembered_father(mother);
  if (father) return present_parent(father);
  // 兼容旧 NID+1。多名同号不猜，名字编号 0 也不能误认成魔王。
  const candidates = era.getAddedCharacters().filter((cid) => {
    if (cid <= 0 || cid === mother) return false;
    const number = era.get(`cflag:${cid}:6`) ?? (cid >= 17 && cid <= 40 ? 10000 + cid : 0);
    return number === stored - 1;
  });
  return candidates.length === 1 ? candidates[0] : -1;
}

function begin_care(mother, father) {
  const origin = {
    mother: parent_snapshot(mother),
    father: remembered_father(mother) ?? parent_snapshot(father),
    source: era.get(`cflag:${mother}:102`) || 0,
    state: era.get(`cflag:${mother}:1`) || 0,
    storedFather: era.get(`cflag:${mother}:111`) || 0,
    delegated: false,
  };
  save_record(mother, origin);
  // 胎教随本次生产结转。离巢前生母可能再次受孕，不能到那时才扣。
  if (mother > 0 && origin.mother.blessed) era.set(`cflag:${mother}:9351`, 0);
}

function care_origin(cid) {
  const record = read_record(cid);
  if (valid_parent(record?.mother) && record.mother.cid >= -1) return record;
  // 旧的照护记录只有日期，不能据此认定照护者是生母，亦不默认魔王为父。
  const source = era.get(`cflag:${cid}:102`) || 0;
  const storedFather = era.get(`cflag:${cid}:111`) || 0;
  return {
    mother: { cid: -1 },
    father: parent_snapshot(storedFather > 0 || storedFather === -4 || source === 1
      ? resolve_father(cid) : -1),
    source,
    storedFather,
    delegated: true,
  };
}

module.exports = {
  remember_father,
  resolve_father,
  present_parent,
  begin_care,
  care_origin,
  save_record,
  clear_record,
};
