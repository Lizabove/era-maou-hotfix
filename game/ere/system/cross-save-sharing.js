/**
 * @file 跨存档勇者通信（v1.2.8 同步适配版）。
 *
 * 通信勇者记录以 JSON 数组存入 `global:100`（`era_global.communication_roster`）。
 *
 * v1.2.8 升级要点：
 *   1. 全量同步现代角色数据表：补齐 `ex_talent`（含 v1.2.0 12 项战斗词条 802..813 与专属 ex_talent）、
 *      `portcflag`（0..99）、高位 `cflag`（1000..1020 / 1700..1950 / 9000..9600，涵盖恶堕阶职 9320/9321、
 *      异界/首领标记 9387、洗脑侵蚀度 9391、神格破限 9439 等）、高位 `exp`（0..199）、
 *      高位 `equip`（0..299）、高位 `cstr`（0..299）以及 `juel:100`（否定/反感宝珠）。
 *   2. 升级为 v2 结构化 JSON 对象存储，彻底杜绝角色名或 `cstr` 含 `_`/`,`/`/` 时串表损坏，
 *      并完整保留 `callname:-1`（姓名）与 `callname:-2`（称呼）双槽；同时 100% 向下兼容旧版 v1 字符串记录。
 *   3. 通信菜单新增 `[5] 查看 / 单独移除已登记通信勇者`，并在导出与名单界面直观展示角色携带的战斗词条。
 */

'use strict';

const era = require('#/era-electron');
const { change_screen } = require('#/page/components/screen-change');
const { call_handler } = require('#/system/event-bus-lite');
const { begin, STATE, is_begin_signal } = require('#/system/flow/begin-signal');
const { log_caught_error } = require('#/utils/safe-catch');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const era_flag = require('#/era-utils/era-flag');
const era_global = require('#/era-utils/era-global');
const { chara_callname } = require('#/utils/callname-utils');
const { COMBAT_KEYWORDS } = require('#/chara/chara-ex');

const BACKUP_SLOT = 999;
const SHARE_SLOT_FIRST = 1000;
const SHARE_SLOT_LAST = 1019;

/**
 * 导出菜单的两个固定编号（「决定 / 取消」两项，见 #593 与 test/child-id-collision.test.js）。
 */
const EXPORT_DECIDE = 998;
const EXPORT_CANCEL = 999;

/**
 * 现代全量角色表扫描定义：`[表名, 区间列表([start, endExclusive]), 是否字符串表]`。
 * 覆盖全部静态表与扩展角色表（含 ex_talent、portcflag、高位 cflag/exp/equip/cstr 与 juel:100）。
 */
const CHARA_TABLE_SPECS = [
  ['abl', [[0, 110]], false],
  ['base', [[0, 100]], false],
  ['maxbase', [[0, 100]], false],
  ['cflag', [[0, 1020], [1700, 1950], [9000, 9600]], false],
  ['portcflag', [[0, 100]], false],
  ['exp', [[0, 200]], false],
  ['equip', [[0, 300]], false],
  ['juel', [[0, 101]], false],
  ['talent', [[0, 1100]], false],
  ['ex_talent', [[0, 1000]], false],
  ['mark', [[0, 100]], false],
  ['cstr', [[0, 300]], true],
];

/** 旧版 v1 字符串记录的 10 张表段序（仅用于向下兼容读取历史记录） */
const LEGACY_V1_TABLES = [
  ['abl', false],
  ['base', false],
  ['maxbase', false],
  ['cflag', false],
  ['exp', false],
  ['equip', false],
  ['juel', false],
  ['talent', false],
  ['mark', false],
  ['cstr', true],
];

function get_roster() {
  const value = era_global.communication_roster;
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function set_roster(records) {
  era_global.communication_roster = JSON.stringify(records);
}

/**
 * 提取记录的唯一标记（兼容 v2 JSON 对象与旧版 v1 下划线字符串）。
 * @param {object|string} record
 * @returns {string}
 */
function get_record_unique_id(record) {
  if (record && typeof record === 'object') {
    return String(record.unique ?? '');
  }
  return String(record ?? '').split('_', 1)[0];
}

/**
 * 解析单条通信记录为统一结构（同时兼容 v2 JSON 对象与旧版 v1 下划线字符串）。
 * @param {object|string} raw
 * @returns {{ v: number, unique: number, cid: number, level: number, name: string, callname: string, tables: Record<string, Record<string, number|string>> } | null}
 */
function parse_roster_record(raw) {
  if (!raw) return null;
  if (typeof raw === 'object' && raw.v === 2 && raw.tables) {
    return {
      v: 2,
      unique: Number(raw.unique) || 0,
      cid: Number(raw.cid) || 0,
      level: Number(raw.level) || 1,
      name: String(raw.name ?? raw.callname ?? ''),
      callname: String(raw.callname ?? raw.name ?? ''),
      tables: raw.tables,
    };
  }
  if (typeof raw === 'string' && raw.length > 0) {
    const fields = raw.split('_');
    const tables = {};
    for (let i = 0; i < LEGACY_V1_TABLES.length; i += 1) {
      const [table, is_string] = LEGACY_V1_TABLES[i];
      const seg = fields[i + 4] ?? '';
      if (!seg) continue;
      const bucket = {};
      const pieces = seg.split('/').slice(0, -1);
      for (const piece of pieces) {
        const comma = piece.indexOf(',');
        if (comma < 0) continue;
        const idx = String(Number(piece.slice(0, comma)) || 0);
        const val_raw = piece.slice(comma + 1);
        bucket[idx] = is_string ? val_raw : Number(val_raw) || 0;
      }
      if (Object.keys(bucket).length > 0) {
        tables[table] = bucket;
      }
    }
    const nick = fields[3] ?? '';
    return {
      v: 1,
      unique: Number(fields[0]) || 0,
      cid: Number(fields[1]) || 0,
      level: Number(fields[2]) || 1,
      name: nick,
      callname: nick,
      tables,
    };
  }
  return null;
}

/** 提取角色当前持有的 v1.2.0 战斗词条（ex_talent:802..813）名称列表 */
function get_chara_keyword_names(cid) {
  const names = [];
  for (let id = 802; id <= 813; id += 1) {
    if ((era.get(`ex_talent:${cid}:${id}`) || 0) !== 0 && COMBAT_KEYWORDS[id]) {
      names.push(COMBAT_KEYWORDS[id].name);
    }
  }
  return names;
}

/** 从解析后的通信记录提取战斗词条名称列表 */
function get_record_keyword_names(parsed) {
  const ex = (parsed && parsed.tables && parsed.tables.ex_talent) || {};
  const names = [];
  for (let id = 802; id <= 813; id += 1) {
    if ((Number(ex[String(id)]) || 0) !== 0 && COMBAT_KEYWORDS[id]) {
      names.push(COMBAT_KEYWORDS[id].name);
    }
  }
  return names;
}

// EraApi.loadData 会替换整个 data 引用，甚至可能在补表时报错后返回 false。
// 只让通信改动读回的副本；用原表本身恢复，不能靠再读一次磁盘或按名单重建角色。
function restore_tables(key, original) {
  try {
    const active = era.raw()[key];
    if (active === original) return true;
    for (const name of Object.keys(active)) {
      if (!Object.prototype.hasOwnProperty.call(original, name)) delete active[name];
    }
    Object.defineProperties(active, Object.getOwnPropertyDescriptors(original));
    const current = era.raw()[key];
    return Object.keys(current).length === Object.keys(original).length &&
      Object.keys(original).every((name) => Object.is(current[name], original[name]));
  } catch (err) {
    if (is_begin_signal(err)) throw err;
    log_caught_error('cross-save-sharing:restore', err);
    return false;
  }
}

async function stop_communication() {
  await era.printAndWait('通信后无法确认原进度，已停止操作。请返回标题读取正常存档，不要覆盖原档。');
  begin(STATE.TITLE);
}

// 特殊槽不是一次正常读档：不派发 EVENTLOAD，不修改上次读档号，也不在外部队伍里打开菜单。
async function with_communication_copy(work) {
  const original = era.raw?.().data;
  if (!original || !era.getAddedCharacters().includes(0)) {
    await era.printAndWait('无法安全备份当前队伍，已取消通信。');
    return null;
  }
  let failure = '通信备份写入失败，已取消通信。';
  let result = null;
  try {
    if (await era.saveData(BACKUP_SLOT, '通信前备份')) {
      failure = '通信备份无法读回或与本次进度不一致，已取消通信。';
      if (await era.loadData(BACKUP_SLOT)) {
        const copy = era.raw().data;
        if (copy !== original && JSON.stringify(copy) === JSON.stringify(original)) {
          failure = '通信过程中发生错误，未能确认结果。原队伍已恢复。';
          result = await work();
        }
      }
    }
  } catch (err) {
    if (is_begin_signal(err)) throw err;
    log_caught_error('cross-save-sharing:copy', err);
  } finally {
    if (!restore_tables('data', original)) await stop_communication();
  }
  if (result === null) await era.printAndWait(failure);
  return result;
}

// 追加、移除、清空共用同一写入确认。失败时撤销内存变更，避免下一次普通存档顺带提交。
async function save_roster(records) {
  const global = era.raw?.().global;
  const previous = era_global.communication_roster;
  let saved = false;
  try {
    if (global) {
      set_roster(records);
      const expected = era_global.communication_roster;
      saved = (await era.saveGlobal()) && (await era.loadGlobal()) &&
        era_global.communication_roster === expected;
    }
  } catch (err) {
    if (is_begin_signal(err)) throw err;
    log_caught_error('cross-save-sharing:roster', err);
  } finally {
    if (!saved && global) {
      if (!restore_tables('global', global)) await stop_communication();
      era_global.communication_roster = previous;
    }
  }
  if (!saved) await era.printAndWait('通信名册保存或读回失败，未确认本次变更，请检查存档目录。');
  return saved;
}

function collect_sparse_table(cid, table, ranges, is_string) {
  const bucket = {};
  for (const [start, end] of ranges) {
    for (let index = start; index < end; index += 1) {
      const value = era.get(`${table}:${cid}:${index}`);
      if (is_string) {
        if (typeof value === 'string' && value.length > 0) {
          bucket[String(index)] = value;
        }
      } else if (value) {
        bucket[String(index)] = value;
      }
    }
  }
  return bucket;
}

/**
 * 将角色序列化为 v2 结构化通信记录（完整保留 ex_talent / portcflag / 高位 cflag 等全部现代字段）。
 * @param {number} cid
 */
function serialize_character(cid) {
  const current = chara(cid);
  const name_val = era.get(`callname:${cid}:-1`) || chara_callname(cid);
  const call_val = era.get(`callname:${cid}:-2`) || name_val;
  const tables = {};
  for (const [table, ranges, is_string] of CHARA_TABLE_SPECS) {
    const bucket = collect_sparse_table(cid, table, ranges, is_string);
    if (Object.keys(bucket).length > 0) {
      tables[table] = bucket;
    }
  }
  return {
    v: 2,
    unique: Number(current.system.通信勇者唯一标记) || 0,
    cid,
    level: Number(current.chara.等级) || 1,
    name: String(name_val || ''),
    callname: String(call_val || ''),
    tables,
  };
}

/** 只在工作副本里读取外部角色；退出副本、确认主队完整后才提交公共名册。 */
async function inport_b(slot) {
  if (!Number.isInteger(slot) || slot < SHARE_SLOT_FIRST || slot > SHARE_SLOT_LAST) {
    return 0;
  }
  const batch = await with_communication_copy(async () => {
    if (!(await era.loadData(slot))) return false;
    const ids = era.getAddedCharacters();
    if (!ids.length || ids.length > 5 || ids.includes(0)) return false;
    return ids.map(serialize_character);
  });
  if (batch === null) return 0;
  if (!batch) {
    await era.printAndWait('无法读取有效的共享队伍，请另选共享档。');
    return false;
  }
  const records = get_roster();
  const known = new Set(records.map(get_record_unique_id));
  let added = 0;
  let kw_total = 0;
  let skipped = 0;
  for (const rec of batch) {
    const unique = get_record_unique_id(rec);
    if (known.has(unique)) continue;
    if (records.length >= 100) {
      skipped += 1;
      continue;
    }
    records.push(rec);
    known.add(unique);
    added += 1;
    kw_total += get_record_keyword_names(rec).length;
  }
  if (!added) {
    await era.printAndWait(records.length >= 100 ? '从别处来的勇者已经满员，无法追加！' : '没有可以追加的勇者');
    return 0;
  }
  if (!(await save_roster(records))) return 0;
  await era.printAndWait(
    `${added}名勇者追加完毕（v2 完整同步：已保留全部战斗词条共 ${kw_total} 项、上位素质与扩展属性）` +
      (skipped ? `名册已满，另有 ${skipped} 名未登记。` : ''),
  );
  return added;
}

/**
 * 生成只含选中角色的共享档（默认 1000 号，支持 1000..1019），然后恢复操作档。
 * @param {number[]} selected 角色 ID（最多五名，不含魔王与敌人）
 * @param {string} team_name 队伍名
 * @param {() => number} [now] GETMILLISECOND 的等价来源
 * @param {number} [share_slot=SHARE_SLOT_FIRST] 目标共享档槽位（1000..1019）
 */
async function export_characters(
  selected,
  team_name,
  now = Date.now,
  share_slot = SHARE_SLOT_FIRST,
) {
  const slot = Math.max(
    SHARE_SLOT_FIRST,
    Math.min(SHARE_SLOT_LAST, Number(share_slot) || SHARE_SLOT_FIRST),
  );
  const all = era.getAddedCharacters();
  const chosen = [...new Set(selected)].slice(0, 5);
  if (!Number.isInteger(slot) || !chosen.length ||
      chosen.some((cid) => cid === 0 || !all.includes(cid) || chara(cid).invasion.状态 !== 0)) {
    await era.printAndWait('所选队伍或共享槽已失效，未保存共享档。');
    return 0;
  }
  const written = await with_communication_copy(async () => {
    const stamp = now();
    for (const cid of all) {
      if (chosen.includes(cid)) chara(cid).system.通信勇者唯一标记 = stamp + cid;
      else era.removeCharacter(cid);
    }
    const note = `${new Date(stamp).toLocaleString('zh-CN')} ${team_name}`;
    if (!(await era.saveData(slot, note)) || !(await era.loadData(slot))) return false;
    const ids = era.getAddedCharacters();
    return ids.length === chosen.length && chosen.every((cid) =>
      ids.includes(cid) && chara(cid).system.通信勇者唯一标记 === stamp + cid);
  });
  if (written === null) return 0;
  if (!written) {
    await era.printAndWait(`SAVE${slot}.sav 写入或读回核对失败，请勿使用未确认的共享档。原队伍已恢复。`);
    return 0;
  }
  await era.printAndWait(
    `已经将队伍保存到了 SAVE${slot}.sav（v2 完整技能同步），在其他存档中可以从这个文件召来勇者！`,
  );
  return chosen.length;
}

async function choose_export_slot() {
  for (;;) {
    await change_screen();
    era.drawLine();
    era.print('请选择要保存共享队伍的槽位（SAVE1000 ~ SAVE1019，共 20 个共享槽位）');
    era.drawLine();
    for (let index = 0; index <= SHARE_SLOT_LAST - SHARE_SLOT_FIRST; index += 1) {
      const slot = SHARE_SLOT_FIRST + index;
      const comment = era.get(`global:saves:${slot}`);
      era.printButton(
        `SAVE${slot}.sav：${comment || '（空槽位）'}`,
        index,
      );
    }
    era.drawLine();
    era.printButton('取消', 99);
    const sel = await era.input();
    if (sel === 99) return null;
    if (sel >= 0 && sel <= SHARE_SLOT_LAST - SHARE_SLOT_FIRST) {
      const slot = SHARE_SLOT_FIRST + sel;
      const comment = era.get(`global:saves:${slot}`);
      if (comment) {
        era.print(`SAVE${slot}.sav 已有共享队伍（${comment}），确定要覆盖保存吗？`);
        era.printButton('确定覆盖', 0);
        era.printButton('重新选择', 1);
        if ((await era.input()) !== 0) continue;
      }
      return slot;
    }
  }
}

async function export_menu() {
  const selected = [];
  await change_screen();
  const anchor = era.getLineCount();
  for (;;) {
    for (const cid of era.getAddedCharacters()) {
      if (cid === 0 || chara(cid).invasion.状态 !== 0) continue;
      const current = chara(cid);
      const kws = get_chara_keyword_names(cid);
      const kw_tag = kws.length > 0 ? ` [${kws.join('/')}]` : '';
      const ascend = era.get(`cflag:${cid}:9439`) || 0;
      const asc_tag = ascend > 0 ? ` [破限${ascend}阶]` : '';
      era.printButton(
        `${chara_callname(cid)} LV${current.chara.等级}${kw_tag}${asc_tag}\u3000HP ${current.dungeon.体力}／${current.dungeon.体力上限} 调教次数 ${current.stronghold.调教回数}`,
        cid,
        selected.includes(cid) ? { color: '#66ffff' } : undefined,
      );
    }
    era.drawLine();
    era.print(`请选择要共享到其他存档中的奴隶(${selected.length}/5)`);
    era.drawLine();
    era.printButton(
      '决定',
      EXPORT_DECIDE,
      selected.length === 0 ? { disabled: true } : undefined,
    );
    era.printButton('取消', EXPORT_CANCEL);
    const result = await era.input();
    if (result === EXPORT_CANCEL) return 0;
    if (result === EXPORT_DECIDE && selected.length > 0) {
      selected.forEach((cid) => {
        const kws = get_chara_keyword_names(cid);
        era.print(
          `${chara_callname(cid)}${kws.length > 0 ? `（词条：${kws.join('、')}）` : ''}`,
        );
      });
      era.print(`${selected.length}名勇者就可以了吗？`);
      era.printButton('好的', 0);
      era.printButton('不要', 1);
      if ((await era.input()) === 0) {
        era.print('请输入队伍名');
        const team_name = String(await era.input({ useRule: false }));
        era.print(`「${team_name}」这个队伍名可以吗？`);
        era.printButton('好的', 0);
        era.printButton('不要', 1);
        if ((await era.input()) === 0) {
          const target_slot = await choose_export_slot();
          if (target_slot !== null) {
            return export_characters(selected, team_name, Date.now, target_slot);
          }
          return 0;
        }
      }
    } else if (
      era.getAddedCharacters().includes(result) &&
      result !== 0 &&
      chara(result).invasion.状态 === 0
    ) {
      const index = selected.indexOf(result);
      if (index >= 0) selected.splice(index, 1);
      else if (selected.length < 5) selected.push(result);
      else await era.printAndWait('一次最多送出5人！');
    }
    await era.clear(era.getLineCount() - anchor);
  }
}

/** inport_a：选择 1000..1019 号共享档并交给 inport_b 登记。 */
async function inport_a() {
  for (;;) {
    await change_screen();
    era.drawLine();
    era.print('请选择载入的序号');
    era.drawLine();
    for (let index = 0; index < 20; index += 1) {
      const comment = era.get(`global:saves:${index + SHARE_SLOT_FIRST}`);
      era.printButton(comment || `SAVE${index + SHARE_SLOT_FIRST}.sav`, index);
    }
    era.printButton('取消', 99);
    const result = await era.input();
    if (result === 99) return 0;
    if (result >= 0 && result <= SHARE_SLOT_LAST - SHARE_SLOT_FIRST) {
      const slot = result + SHARE_SLOT_FIRST;
      if ((await inport_b(slot)) !== false) return 0;
    }
  }
}

/** 查看已登记的通信勇者名单（展示等级、战斗词条、记录版本，支持逐个移除）。 */
async function manage_roster_menu() {
  for (;;) {
    await change_screen();
    const records = get_roster();
    era.drawLine({ isSolid: true });
    era.print([
      {
        content: `【跨档通信 · 已登记通信勇者名册（${records.length}/100）】`,
        color: '#ffd700',
        fontWeight: 'bold',
      },
    ]);
    era.print('点击任意条目的移除按钮可单独删去该勇者；标记 [v1旧版] 的条目建议重新从原档导出导入以补齐全部技能词条。');
    era.drawLine();
    if (records.length === 0) {
      era.print('当前尚未登记任何通信勇者。');
    } else {
      records.forEach((raw, idx) => {
        const parsed = parse_roster_record(raw);
        if (!parsed) return;
        const kws = get_record_keyword_names(parsed);
        const kw_str = kws.length > 0 ? ` ｜ 词条：${kws.join('/')}` : '';
        const ver_str = parsed.v >= 2 ? '[v2完整]' : '[v1旧版]';
        era.printButton(
          `移除：${parsed.callname || parsed.name || `角色#${parsed.cid}`}（LV.${parsed.level} ｜ 编号#${parsed.cid}${kw_str}） ${ver_str}`,
          1000 + idx,
          { color: parsed.v >= 2 ? '#7ec8ff' : '#ffb366' },
        );
      });
    }
    era.drawLine();
    era.printButton('返回通信菜单', 999);
    const sel = Number(await era.input());
    if (sel === 999 || !Number.isFinite(sel)) return 0;
    const rm_idx = sel - 1000;
    if (rm_idx >= 0 && rm_idx < records.length) {
      const parsed = parse_roster_record(records[rm_idx]);
      records.splice(rm_idx, 1);
      if (!(await save_roster(records))) continue;
      await era.printAndWait(
        `已从通信名册移除：${parsed ? parsed.callname || parsed.name : `第${rm_idx + 1}条`}。`,
      );
    }
  }
}

/** maounet：通信菜单。 */
async function maounet() {
  for (;;) {
    await change_screen();
    const anchor = era.getLineCount();
    const roster_cnt = get_roster().length;
    try {
      call_handler('ui:emit_generic_subpage', {
        subpage: 'maounet',
        title: '跨档通信（v2 完整技能同步）',
        includeGold: false,
        chips: [`已登记：${roster_cnt}/100`, `等级上限：Lv.${game.system.外来勇者等级上限}`],
        quickActions: [{ acc: 999, label: '返回据点', isExit: true }],
      });
    } catch (_) {}
    era.printButton('将奴隶共享到其他存档', 0, {
      title: '导出最多 5 名在城待机奴隶到 SAVE1000~1019.sav（共 20 个共享槽位任选，完整保留全部战斗词条、上位素质、恶堕阶职与属性）。',
    });
    era.printButton('从其他存档共享勇者', 1, {
      title: '读取 SAVE1000~1019.sav 并登记到跨档通信名册（v2 完整技能同步）。',
    });
    era.printButton(`查看 / 管理已登记的通信勇者（当前 ${roster_cnt}/100 名）`, 5, {
      title: '查看每个已登记通信勇者的等级、携带战斗词条与版本，支持单独移除。',
    });
    era.printButton('清空全部从其他存档共享的勇者', 2);
    era.printButton(
      `设定通信勇者的等级上限(现在：Lv${game.system.外来勇者等级上限})`,
      3,
    );
    era.printButton(
      `通信勇者登场时为等级1(现在：${era_flag.communication_hero_level_one & 1 ? 'ON' : 'OFF'})`,
      4,
    );
    era.printButton('返回', 9);
    era.printButton('返回主菜单', 999);
    const result = await era.input();
    if (result === 9 || result === 999) return 0;
    if (result === 0) await export_menu();
    else if (result === 1) await inport_a();
    else if (result === 5) await manage_roster_menu();
    else if (result === 2) {
      if (await save_roster([])) await era.printAndWait('已清除登录的通信勇者信息');
    } else if (result === 3) {
      era.print('请输入允许从其他存档来袭的勇者的等级上限');
      era.print('如果输入小于0的数值，则不会从其他存档共享勇者');
      const raw_cap = await era.input({ useRule: false });
      const parsed_cap = Number(raw_cap);
      if (Number.isFinite(parsed_cap)) {
        game.system.外来勇者等级上限 = Math.trunc(parsed_cap);
      }
    } else if (result === 4) {
      era_flag.communication_hero_level_one ^= 1;
    }
    await era.clear(era.getLineCount() - anchor);
  }
}

module.exports = {
  CHARA_TABLE_SPECS,
  get_roster,
  set_roster,
  get_record_unique_id,
  parse_roster_record,
  serialize_character,
  export_characters,
  choose_export_slot,
  inport_a,
  inport_b,
  maounet,
};
