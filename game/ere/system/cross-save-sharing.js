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
const { begin } = require('#/system/flow/begin-signal');
const { emit } = require('#/system/event/registry');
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

/**
 * 读档（loadData）后的转场补齐：更新 LASTLOAD_NO，重放 EVENTLOAD 事件链，
 * 并把其中的 BEGIN 继续抛给外层状态机。特殊档不经过 page-save-load，
 * 必须在这里补齐。
 */
async function load_special_save(slot) {
  if (!(await era.loadData(slot))) return false;
  era_flag.last_load_no = slot;
  const next = await emit('EVENTLOAD');
  if (next !== undefined) begin(next);
  return true;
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

/** inport_b：把特殊档中的角色写入公共通信记录，再恢复 999 号操作档。 */
async function inport_b() {
  const records = get_roster();
  const known = new Set(records.map(get_record_unique_id));
  let added = 0;
  let kw_total = 0;
  for (const cid of era.getAddedCharacters()) {
    if (records.length >= 100) {
      await era.printAndWait('从别处来的勇者已经满员，无法追加！');
      break;
    }
    const unique = String(chara(cid).system.通信勇者唯一标记);
    if (known.has(unique)) continue;
    const rec = serialize_character(cid);
    records.push(rec);
    known.add(unique);
    added += 1;
    kw_total += get_record_keyword_names(rec).length;
  }
  set_roster(records);
  await era.printAndWait(
    added
      ? `${added}名勇者追加完毕（v2 完整同步：已保留全部战斗词条共 ${kw_total} 项、上位素质与扩展属性）`
      : '没有可以追加的勇者',
  );
  await era.saveGlobal();
  await load_special_save(BACKUP_SLOT);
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
  const chosen = [...new Set(selected)].slice(0, 5);
  await era.saveData(BACKUP_SLOT, '数据保存');
  const all = era.getAddedCharacters();
  const stamp = now();
  for (const cid of all) {
    if (chosen.includes(cid)) {
      chara(cid).system.通信勇者唯一标记 = stamp + cid;
    } else {
      era.removeCharacter(cid);
    }
  }
  await era.saveData(
    slot,
    `${new Date(stamp).toLocaleString('zh-CN')} ${team_name}`,
  );
  await era.printAndWait(
    `已经将队伍保存到了 SAVE${slot}.sav（v2 完整技能同步），在其他存档中可以从这个文件召来勇者！`,
  );
  await load_special_save(BACKUP_SLOT);
  return chosen.length;
}

async function export_menu() {
  const selected = [];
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
          return export_characters(selected, team_name);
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
      await era.saveData(BACKUP_SLOT, '操作');
      const slot = result + SHARE_SLOT_FIRST;
      if (await load_special_save(slot)) return 0;
    }
    await era.clear(1);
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
      set_roster(records);
      await era.saveGlobal();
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
      title: '导出最多 5 名在城待机奴隶到 SAVE1000.sav（完整保留全部战斗词条、上位素质、恶堕阶职与属性）。',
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
      set_roster([]);
      await era.saveGlobal();
      await era.printAndWait('已清除登录的通信勇者信息');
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
  inport_a,
  inport_b,
  maounet,
};
