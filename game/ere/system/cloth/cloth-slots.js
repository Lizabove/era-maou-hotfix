/**
 * @file 服装的 12 个槽（Phase 2）：`cstr:cid:180-191`。
 *
 * == 权威仍在 40/41/42，槽是「投影 + 逐件状态」==
 *
 * 拍板见 `_port/decisions.json`「服装系统改造-2026-10-21」：本期**不**把逻辑
 * 迁到槽上——`can_reach` / 商店 / 口上照旧读 `cflag:40/41/42`。槽只承担两件事：
 *
 *   1. **按件显示**：AM 的 `PRINT_DRESS` 是逐槽一行；本作原先只有一句
 *      `clothtype_text`，看不出「哪一件、哪一格」。现在 12 槽各自有名字。
 *   2. **给 Phase 3 留位置**：逐件的 `半脱/掀起/湿的` 这类标签要有地方落，
 *      本期先把槽与「名字/状态」的格式定下来。
 *
 * == 写入是惰性 + 自愈的 ==
 *
 * 槽串格式：`名字/状态标签/状态标签/…/`（AM 同款，见 `CSTR:胖次`）。
 * `ensure(cid)` 在**显示前**调用：
 *   - 12 槽全空 → 从 41/42/40 播种一次；
 *   - 名字与派生名不一致（换了衣服没刷新）→ 只重写第一段，保留后面的状态标签。
 * 这样不必在每个写 41/42 的地方（裁缝店 / COM110 / 次日）各挂一次同步，
 * 也就不会漏挂——**读的时候自愈**比双写可靠。
 *
 * == 预留槽 ==
 *
 * 185-187（袜/鞋/手套）、189-190（头饰/项饰）、191（其他）本作没有型号表，
 * 写空串。槽位与读写函数都已就位，将来补目录即可填。
 */

'use strict';

const era = require('#/era-electron');
const { SLOTS, read_state, type_kind } = require('#/system/cloth/cloth-tags');
const {
  clothtype_main2_text,
  clothtype_special_text,
} = require('#/page/page-clothtype');

/** 状态标签的合法集（Phase 2 只用前三个；其余留给 Phase 3 的湿/污） */
const STATES = ['穿着', '未穿', '掀起', '半脱', '褪下', '湿的', '污的'];

/**
 * 「衣着已被脱下/拨到一边」的瞬时状态：位补回来时由 dress_rows 清掉。
 * ⚠ `掀起` **不在**这里——裙掀起时位 8 仍然在身（掀≠脱），清了就再也显示不出来；
 * 它只由 `wearing_cloth_able` 的 `clear_all`（重新穿好）与调教后结算清掉。
 */
const TRANSIENT_STATES = ['褪下', '半脱'];

/** 槽 → CFLAG:40 的位（lower 的裙 8 / 裤 16 合起来算） */
const SLOT_BIT = { panty: 1, bra: 2, outer: 4, lower: 24, special: 64 };

/** 槽 → 该槽的「名字」（从 41/42/40 派生；空串 = 这个槽没有东西） */
function derive_name(cid, key) {
  const { bits, type, special } = read_state(cid);
  const kind = type_kind(type);
  switch (key) {
    case 'panty':
      return (bits & 1) !== 0 ? '内裤' : '';
    case 'bra':
      return (bits & 2) !== 0 ? '胸罩' : '';
    case 'outer':
      return type !== 0 && (bits & 4) !== 0 ? clothtype_main2_text(cid) : '';
    case 'lower':
      return (bits & 24) !== 0
        ? `${clothtype_main2_text(cid)}${kind === 'skirt' || kind === 'dress_skirt' ? '·裙' : '/裤'}`
        : '';
    case 'special':
      return (bits & 64) !== 0 ? clothtype_special_text(cid) : '';
    case 'glasses':
      return special === 83 || special === 84 ? clothtype_special_text(cid) : '';
    default:
      return '';
  }
}

/** 读原始串（未声明 → 空串） */
function read_raw(cid, key) {
  const slot = SLOTS.find((s) => s.key === key);
  if (!slot) return '';
  return era.get(`cstr:${cid}:${slot.i}`) || '';
}

/** 写原始串（内部用；外部一律走 ensure/refresh） */
function write_raw(cid, key, value) {
  const slot = SLOTS.find((s) => s.key === key);
  if (!slot) return;
  era.set(`cstr:${cid}:${slot.i}`, value);
}

/** 拆串：第一段是名字，其余是状态标签 */
function split_slot(raw) {
  const parts = String(raw).split('/').filter((s) => s !== '');
  return { name: parts[0] || '', states: parts.slice(1) };
}

/** 合串：`名字/状态/…/` */
function join_slot(name, states = []) {
  if (!name) return '';
  return [name, ...states].join('/') + '/';
}

/**
 * ensure：显示前的惰性播种 + 名字自愈。
 *
 * @param {number} cid 角色 ID
 * @returns {boolean} 是否写过槽（写过 = 存档里会多出这 12 个键）
 */
function ensure(cid) {
  const raws = SLOTS.map((s) => read_raw(cid, s.key));
  const allEmpty = raws.every((r) => r === '');
  const { bits } = read_state(cid);
  // 内裤/胸罩：槽里恒有一条（穿着 / 未穿），名字固定，状态由位决定
  const underwear = (slot) => {
    const worn = slot.key === 'panty' ? (bits & 1) !== 0 : (bits & 2) !== 0;
    // 只覆盖「穿着/未穿」这一档，别的状态标签（褪下/掀起/湿的）原样保留
    const extra = split_slot(read_raw(cid, slot.key)).states.filter(
      (s) => s !== '穿着' && s !== '未穿',
    );
    const want = join_slot(slot.name, [worn ? '穿着' : '未穿', ...extra]);
    if (read_raw(cid, slot.key) !== want) {
      write_raw(cid, slot.key, want);
      return true;
    }
    return false;
  };
  if (allEmpty) {
    for (const slot of SLOTS) {
      if (slot.key === 'panty' || slot.key === 'bra') {
        underwear(slot);
        continue;
      }
      const name = derive_name(cid, slot.key);
      if (name) {
        write_raw(cid, slot.key, join_slot(name, ['穿着']));
      }
    }
    return true;
  }
  // 已播种：只修名字（换装后不留旧名），状态标签原样保留
  let touched = false;
  for (const slot of SLOTS) {
    if (slot.key === 'panty' || slot.key === 'bra') {
      touched = underwear(slot) || touched;
      continue;
    }
    const raw = read_raw(cid, slot.key);
    if (!raw) continue;
    const { name, states } = split_slot(raw);
    const want = derive_name(cid, slot.key);
    if (want && want !== name) {
      write_raw(cid, slot.key, join_slot(want, states));
      touched = true;
    } else if (!want && name) {
      // 衣服没了（脱光/换空）→ 清槽
      write_raw(cid, slot.key, '');
      touched = true;
    }
  }
  return touched;
}

/**
 * dress_rows：12 槽的当前格好（给 COM110 菜单与角色信息用）。
 *
 * @param {number} cid 角色 ID
 * @returns {Array<{key:string,name:string,text:string,wearing:boolean,states:string[]}>}
 */
function dress_rows(cid) {
  ensure(cid);
  const { bits } = read_state(cid);
  // 自愈（Phase 3a）：位说「穿在身上」时，槽里不该再留着「褪下/掀起/半脱」。
  // 例：COM110 点了「穿上内裤」把位补回来 —— 显示层当场纠正，不用每个动作都挂同步。
  for (const slot of SLOTS) {
    const mask = SLOT_BIT[slot.key];
    if (!mask || (bits & mask) === 0) continue;
    const raw = read_raw(cid, slot.key);
    const { name, states } = split_slot(raw);
    const kept = states.filter((s) => !TRANSIENT_STATES.includes(s));
    if (kept.length !== states.length) {
      write_raw(cid, slot.key, join_slot(name, kept));
    }
  }
  return SLOTS.map((slot) => {
    const raw = read_raw(cid, slot.key);
    const { name, states } = split_slot(raw);
    const state_suffix = states
      .filter((s) => s !== '穿着' && s !== '未穿')
      .map((s) => `·${s}`)
      .join('');
    return {
      key: slot.key,
      name: slot.name,
      // 名字为空 = 这个槽没东西（`derive_name` 已按位判定过）
      text: name || '无',
      // 带状态后缀的显示串（`内裤·褪下` / `日常服装·裙·污的`）
      label: name ? `${name}${state_suffix}` : '无',
      // 内裤/胸罩恒有串：穿着或「褪下」都算还挂在身上；其余槽「有名字 = 穿着」
      wearing:
        slot.key === 'panty' || slot.key === 'bra'
          ? states.includes('穿着') || states.includes('褪下')
          : name !== '',
      states,
    };
  });
}

/**
 * dress_line：一句话的逐件外观（AM `CLO_ABOUT` 的粗版）。
 *
 * 只列**有东西的槽**，按「贴身层 → 外层 → 装饰」的顺序，空槽跳过。
 *
 * @param {number} cid 角色 ID
 * @returns {string}
 */
function dress_line(cid) {
  const rows = dress_rows(cid);
  const parts = rows.filter((r) => r.wearing).map((r) => r.label);
  if (parts.length === 0) return '什么都没穿';
  return parts.join('、');
}

/**
 * summary_lines：COM110 菜单上方的两行槽位摘要（12 槽一行放不下）。
 *
 * @param {number} cid 角色 ID
 * @returns {string[]}
 */
function summary_lines(cid) {
  const rows = dress_rows(cid);
  const fmt = (r) => `${r.name}:${r.wearing ? r.label : '无'}`;
  const first = rows.slice(0, 6).map(fmt).join('　');
  const second = rows.slice(6).map(fmt).join('　');
  return [first, second];
}

module.exports = {
  STATES,
  derive_name,
  dress_line,
  dress_rows,
  ensure,
  join_slot,
  read_raw,
  split_slot,
  summary_lines,
  write_raw,
};
