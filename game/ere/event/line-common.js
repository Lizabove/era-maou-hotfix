/**
 * @file C 区角色线（族 5/6/8/9/12/13）的共用小工具。
 *
 * 立项：2026-10-24 操作者拍板「1A 2C 3收 4不修」——计数器一律走
 * `portcflag`（ADR-0001），故六条线的按角色字段全部用这里的一组包装，
 * 不再占 `cflag` 的空闲区段（`cflag` 是既有线在用，空隙不可信）。
 *
 * 边界：本文件只做**无状态读写与改判**，不含任何剧情逻辑；每条线的
 * 每日推进各自落在 `event/line-<角色>.js`，段落在 `data/ending-lines/`。
 * 六个族号的段在 `data/ending-scripts.js` 里合并（那条合并循环见该文件
 * 头注与 `ending-family.js` 的注册循环）。
 */
const era = require('#/era-electron');

// 旧版误将部分“·”改成“/”。引擎会把后者保存为独立字符串键，而非 PortCFlag 的数字槽。
const LINE_FIELDS = {
  17: ['玛奥·相处天数', '玛奥·差事'],
  20: ['金红桃·相处天数', '金红桃·差事', '金红桃·告解'],
  23: ['白梅花·相处天数', '白梅花·手记'],
  24: ['莉莉·相处天数', '莉莉·卖身', '莉莉·土气', '莉莉·归乡念', '莉莉·姐姐当时'],
  31: ['琼·相处天数', '琼·信仰净差'],
  32: ['普林希斯·相处天数', '普林希斯·账期'],
  37: ['露露姆·相处天数', '露露姆·笔记'],
};

function migrate_line_flags() {
  for (const cid of era.getAddedCharacters()) {
    const fields = LINE_FIELDS[cid];
    if (!fields || pflag(cid, '角色线旧键迁移')) continue;
    let found = false;
    for (const name of fields) {
      const old = pflag(cid, name.replace('·', '/'));
      if (!Number.isSafeInteger(old) || old === 0) continue;
      found = true;
      const current = pflag(cid, name);
      // 城务日常也会读写登记槽。历史计数可能重叠，只取已达到的较高进度，
      // 不相加、不执行结算。分支、可重置的琼线天数等保留已有非零登记值。
      const keep_higher = (name.endsWith('·相处天数') && cid !== 31) || name === '露露姆·笔记';
      if (current === 0 || (keep_higher && old > current)) set_pflag(cid, name, old);
    }
    // 旧键原值留存；新槽按剧情归零后，下一次读档也不能再倒灌。
    if (found) set_pflag(cid, '角色线旧键迁移', 1);
  }
}

/** 在场判定（与 event-endcheck.js:65-67 的 get_chara 同义：列表包含即在场） */
function present(cid) {
  if (!era.getAddedCharacters().includes(cid)) return false;
  const st = era.get(`cflag:${cid}:1`) || 0;
  return st !== 2 && st !== 9 && st !== -1;
}

/** cflag 读（未声明下标得 undefined，一律 || 0） */
function cflag(cid, idx) {
  return era.get(`cflag:${cid}:${idx}`) || 0;
}

/** cflag 写 */
function set_cflag(cid, idx, v) {
  era.set(`cflag:${cid}:${idx}`, v);
}

/** cflag 自增并回读 */
function add_cflag(cid, idx, d = 1) {
  era.set(`cflag:${cid}:${idx}`, (era.get(`cflag:${cid}:${idx}`) || 0) + d);
  return era.get(`cflag:${cid}:${idx}`);
}

/** portcflag 读（名字必须在 yml/PortCFlag.yml 登记） */
function pflag(cid, name) {
  return era.get(`portcflag:${cid}:${name}`) || 0;
}

/** portcflag 写 */
function set_pflag(cid, name, v) {
  era.set(`portcflag:${cid}:${name}`, v);
}

/** portcflag 自增并回读 */
function add_pflag(cid, name, d = 1) {
  era.set(`portcflag:${cid}:${name}`, (era.get(`portcflag:${cid}:${name}`) || 0) + d);
  return era.get(`portcflag:${cid}:${name}`);
}

/** 素质读 */
function talent(cid, idx) {
  return era.get(`talent:${cid}:${idx}`) || 0;
}

/** 能力读 */
function abl(cid, idx) {
  return era.get(`abl:${cid}:${idx}`) || 0;
}

/** 刻印读（mark:cid:idx） */
function mark(cid, idx) {
  return era.get(`mark:${cid}:${idx}`) || 0;
}

/**
 * 淫乱定线改判：`LINE_STARTERS`（event-endcheck.js:184-197）对【淫乱】
 * 一律置 20，而本作淫乱区间从 110 起（先例：event-endcheck.js:204-208、
 * :361-368 的 30-100 → 110）。**每条线每日第一步先过这个函数**，
 * 否则纯淫乱角色会卡在 20/21（既有 21/22 的同病，本轮不修它们）。
 *
 * @param {number} stage 当前线值
 * @param {boolean} love 是否有爱慕（TALENT:85）
 * @param {boolean} lust 是否有淫乱（TALENT:76）
 * @returns {number} 改判后的线值（未改判时原样返回）
 */
function normalize_start(stage, love, lust) {
  if (!lust || love) return stage;
  // 【2026-10-24 集成修正】区间取 [10, 90)，**不含 90 与终态 91-99**：
  //   - 90 是终段当天（当天就要被分派循环命中），改判会把结局整个跳过；
  //   - 91-99 是「段尾把个位抬 1」之后的已收尾态（玛奥线 TERMINAL 的先例），
  //     改判会让收过尾的恋慕线第二天复活成淫乱线（21/22 的旧口径只到 100，
  //     六条新线不能照抄那个上限）。
  if (stage >= 10 && stage < 90) return 110;
  return stage;
}

/** 爱慕归位：走淫乱段却带爱慕 → 回恋慕段起点（各线起点不同，默认 30） */
function back_to_love(stage, love, to = 30) {
  return love ? to : stage;
}

/** 升级到下一档（只跳一档，不级联；调用方负责写回） */
function step_to(stage, next) {
  return next > stage ? next : stage;
}

module.exports = {
  migrate_line_flags,
  present,
  cflag,
  set_cflag,
  add_cflag,
  pflag,
  set_pflag,
  add_pflag,
  talent,
  abl,
  mark,
  normalize_start,
  back_to_love,
  step_to,
};
