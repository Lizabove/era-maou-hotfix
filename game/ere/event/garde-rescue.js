/** 嘉德暴走离队专用。角色行会被 removeCharacter 删除，快照随本周目存档走。 */
'use strict';

const era = require('#/era-electron');
const { ensure_identity, matches_identity } = require('#/chara/lineage-identity');
const { pin_legacy_children } = require('#/chara/chara-make-inherit');
const { add_chara_ex } = require('#/chara/chara-ex');
const { apply_preset_stats } = require('#/chara/preset-stats');

const ARCHIVE = 'cstr:0:9533';
// 只保存常驻角色表；不复活调教临时表、远征状态和已解散的队伍。
// 引擎可直接读到稀疏行（含显式 0 和任意高位槽）。数字上界仅供只支持单格读的宿主。
const ROWS = {
  maxbase: 20, base: 20, abl: 120, talent: 10000, cflag: 10000, cstr: 10000,
  exp: 100, equip: 100, mark: 100, juel: 200, ex_talent: 1000,
  portcflag: 1000, c_relation_sub: 10,
};

function read_row(table) {
  const row = era.get(`${table}:33`);
  if (row && typeof row === 'object') return row;
  const cells = {};
  for (let i = 0; i < ROWS[table]; i++) {
    const v = era.get(`${table}:33:${i}`);
    if (v) cells[i] = v;
  }
  return cells;
}

function archive_garde() {
  if (!ensure_identity(33)) return;
  pin_legacy_children(33); // 重加入队会改变入队顺序，须在此时确认旧档的双向证据
  const rows = Object.fromEntries(Object.keys(ROWS).map((t) => [t, read_row(t)]));
  // 引擎除名还会清其他人对嘉德的好感和称呼。离队期间可能换人，不能按旧编号写回。
  const peers = [];
  for (const cid of era.getAddedCharacters()) {
    if (cid === 33) continue;
    const relation = era.get(`relation:33:${cid}`);
    const reverse = era.get(`relation:${cid}:33`);
    const family = era.get(`c_relation:33:${cid}`);
    const name = era.get('callname:33')?.[cid];
    const back = era.get(`callname:${cid}`)?.[33];
    if (relation || reverse || family || name || back) {
      peers.push({ cid, token: ensure_identity(cid), relation, reverse, family, name, back });
    }
  }
  // 不用旧的分隔符描述串：姓名、衣柜和血缘记录本身可以包含逗号、下划线及 JSON。
  era.set(ARCHIVE, JSON.stringify({
    version: 1, cid: 33, rows, peers, love: era.get('love:33') || 0,
    name: era.get('callname:33:-1'), nickname: era.get('callname:33:-2'),
  }));
}

function read_archive() {
  const text = era.get(ARCHIVE);
  if (!text) return null;
  try {
    const saved = JSON.parse(text);
    if (saved?.version !== 1 || saved.cid !== 33 || !Array.isArray(saved.peers)) return null;
    if (typeof saved.name !== 'string' || typeof saved.nickname !== 'string') return null;
    for (const t of Object.keys(ROWS)) {
      const row = saved.rows?.[t];
      if (!row || typeof row !== 'object' || Array.isArray(row)) return null;
      if (Object.values(row).some((v) => typeof v !== 'string' && !Number.isFinite(v))) return null;
    }
    return saved;
  } catch (_) {
    return null;
  }
}

function restore_garde(saved) {
  for (const t of Object.keys(ROWS)) {
    const row = saved.rows[t];
    // 先取 maxbase 再写 base，避免被模板上限截断。清掉只在模板中出现的值。
    for (const idx of new Set([...Object.keys(read_row(t)), ...Object.keys(row)])) {
      if (!/^\d+$/.test(idx)) continue;
      era.set(`${t}:33:${idx}`, row[idx] ?? (t === 'cstr' ? '' : 0));
    }
  }
  for (const idx of [1, 501, 502, 530, 531, 532, 533]) era.set(`cflag:33:${idx}`, 0);
  era.set('callname:33:-1', saved.name);
  era.set('callname:33:-2', saved.nickname);
  era.set('love:33', saved.love);
  for (const peer of saved.peers) {
    if (!peer || !matches_identity(peer.cid, peer.token)) continue;
    const cid = peer.cid;
    if (peer.relation != null) era.set(`relation:33:${cid}`, peer.relation);
    if (peer.reverse != null) era.set(`relation:${cid}:33`, peer.reverse);
    if (peer.family) era.set(`c_relation:33:${cid}`, peer.family);
    if (peer.name) era.set(`callname:33:${cid}`, peer.name);
    if (peer.back) era.set(`callname:${cid}:33`, peer.back);
  }
}

function clear_garde_archive() {
  era.set(ARCHIVE, '');
}

async function return_garde() {
  if (era.getAddedCharacters().includes(33)) return false;
  const saved = read_archive();
  era.addCharacter(33);
  if (!era.getAddedCharacters().includes(33)) return false;
  if (saved) {
    restore_garde(saved);
  } else {
    // 旧存档只留了剧情进度；不能把缺失的培养数据当作已经恢复。
    await add_chara_ex(33);
    apply_preset_stats(33);
    era.print('存档中没有可用的嘉德离队记录，无法恢复原培养数据，按初始能力归队。');
  }
  clear_garde_archive();
  era.print('嘉德重新加入了队伍。');
  await era.waitAnyKey();
  return true;
}

module.exports = { archive_garde, return_garde, clear_garde_archive };
