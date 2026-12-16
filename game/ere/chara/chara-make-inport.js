/**
 * @file 异国（通信）勇者的生成（v1.2.8 同步适配版）。
 *
 * 调用面：ere 侧由转发层 ere/chara/char-make.js 的 char_make_inport 调本函数；
 * 两个真实调用点在 ere/event/enter-enemy.js。
 *
 * v1.2.8 升级要点：
 *   1. 透明兼容 v2 结构化 JSON 通信记录与旧版 v1 下划线字符串记录（统一走
 *      `cross-save-sharing.js` 的 `parse_roster_record` 真相源）。
 *   2. 完整回填全部现代角色表：`abl` / `base` / `maxbase` / `cflag`（含 1000..9600 高位）/
 *      `portcflag` / `exp`（含 100..199）/ `equip`（含 100..299）/ `juel`（含 100 否定宝珠）/
 *      `talent` / `ex_talent`（含 12 项战斗词条 802..813 与专属 ex_talent）/ `mark` / `cstr`。
 *   3. 回填前对新建角色槽执行模板默认值清零，避免 `Chara*.yml` 默认素质（如处女或旧词条）串味残留。
 *   4. 随机勇者槽撞号容错：若原随机勇者编号在目标档已被占用，自动借用空闲随机勇者槽落地（专属角色仍严禁重号）。
 *   5. 清除源档可能残留的城内采集/审讯冷却等临时态，回填后立即调用 `weapon_restore(cid)` 重算实战攻防。
 */

'use strict';

const era = require('#/era-electron');
const {
  CHARA_TABLE_SPECS,
  get_roster,
  parse_roster_record,
} = require('#/system/cross-save-sharing');
const { char_body_generate_wapped } = require('#/chara/chara-body');
const {
  is_random_hero_slot,
  get_free_random_hero_slots,
  get_free_special_hero_slots,
  is_special_hero_occupant,
} = require('#/chara/chara-category');
const { ex_talentname_init } = require('#/chara/chara-ex');
const { repair_isekai_identity } = require('#/chara/isekai-identity');
const { record_birth, SLOT_CHILD_MOTHER_ID } = require('#/chara/lineage-identity');
const { st_up } = require('#/dungeon/dungeon-lvup');
const { weapon_restore } = require('#/system/equip/weapon-restore');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const era_flag = require('#/era-utils/era-flag');

const default_rand = (n) => Math.floor(Math.random() * n);

/**
 * 清理新建角色槽上由 Chara*.yml 预置的非零默认值，确保通信导入的角色与源档 1:1 一致。
 * 仅清零当前非空/非零下标，避免制造多余的 0 键。
 *
 * @param {number} cid
 */
function clear_template_defaults(cid) {
  for (const [table, ranges, is_string] of CHARA_TABLE_SPECS) {
    for (const [start, end] of ranges) {
      for (let index = start; index < end; index += 1) {
        const cur = era.get(`${table}:${cid}:${index}`);
        if (is_string) {
          if (typeof cur === 'string' && cur.length > 0) {
            era.set(`${table}:${cid}:${index}`, '');
          }
        } else if (cur) {
          era.set(`${table}:${cid}:${index}`, 0);
        }
      }
    }
  }
}

/**
 * 将解析后的表数据回填到目标角色槽。
 *
 * @param {number} cid
 * @param {Record<string, Record<string, number|string>>} tables
 */
function apply_tables(cid, tables) {
  for (const [table, , is_string] of CHARA_TABLE_SPECS) {
    const bucket = tables[table];
    if (!bucket || typeof bucket !== 'object') continue;
    for (const [idx_str, val] of Object.entries(bucket)) {
      const idx = Number(idx_str);
      if (!Number.isFinite(idx)) continue;
      // 通信复制的是人物，不复制源档的实例、亲属绑定和未结算的照护交接。
      if (table === 'cstr' && idx >= 9352 && idx <= 9354) continue;
      era.set(`${table}:${cid}:${idx}`, is_string ? String(val ?? '') : Number(val) || 0);
    }
  }
}

/**
 * chara_make_inport：从通信名单里抽一名异国勇者加入游戏。
 *
 * @param {(n: number) => number} [rand] 随机源（[0,n) 整数），缺省均匀随机
 * @returns {number} 新角色号；无可用记录、名单为空或无法落位时 0
 */
function chara_make_inport(rand = default_rand) {
  // 外来勇者等级上限（FLAG:76，MAOUNET 菜单设定）<= 0 则直接返回 0
  const level_cap = game.system.外来勇者等级上限;
  if (level_cap <= 0) {
    return 0;
  }

  const added = era.getAddedCharacters();
  const added_set = new Set(added);
  const existing_stamps = new Set();
  for (const other of added) {
    const st = chara(other).system.通信勇者唯一标记;
    if (st) existing_stamps.add(Number(st));
  }

  const free_random_slots = get_free_random_hero_slots(true);
  const free_special_slots = get_free_special_hero_slots();
  const candidates = [];

  const roster = get_roster();
  for (let slot = 0; slot < Math.min(100, roster.length); slot += 1) {
    const parsed = parse_roster_record(roster[slot]);
    if (!parsed || parsed.cid <= 0) continue;

    // 等级高于上限的勇者不来（`>` 而非 `>=`，等于上限放行）
    if (parsed.level > level_cap) continue;

    // 同一唯一标记的角色已在场则不重复导入
    if (parsed.unique && existing_stamps.has(parsed.unique)) continue;

    // 特殊来源优先使用高号，普通勇者须有进度名额。固定角色仍只能用原位。
    let spawn_cid = parsed.cid;
    if (is_random_hero_slot(parsed.cid)) {
      const free = is_special_hero_occupant(spawn_cid, parsed.tables)
        ? free_special_slots
        : free_random_slots;
      if (!free.length) continue;
      if (!free.includes(spawn_cid)) spawn_cid = free[0];
    } else if (added_set.has(spawn_cid)) {
      continue;
    }

    candidates.push({ parsed, spawn_cid });
  }

  if (candidates.length === 0) {
    return 0;
  }

  const { parsed, spawn_cid } = candidates[rand(candidates.length)];
  if (!era.addCharacter(spawn_cid)) {
    return 0;
  }

  // 确保 ex_talent 名称表已就绪
  try {
    ex_talentname_init();
  } catch (_) {}

  // v2 完整记录先清空模板默认值，避免 Chara*.yml 预置素质串味残留
  if (parsed.v >= 2) {
    clear_template_defaults(spawn_cid);
  }

  // 姓名与称呼双槽独立还原
  const restored_name = parsed.name || parsed.callname || '';
  const restored_call = parsed.callname || restored_name;
  era.set(`callname:${spawn_cid}:-1`, restored_name);
  era.set(`callname:${spawn_cid}:-2`, restored_call);

  // 全量表回填（含 ex_talent / portcflag / 高位 cflag 等）
  apply_tables(spawn_cid, parsed.tables);
  // 通信导入不会再经过 EVENTLOAD，旧版误写的首领身份在此同步清理。
  repair_isekai_identity(spawn_cid);
  const previous_mother = era.get(`cflag:${spawn_cid}:${SLOT_CHILD_MOTHER_ID}`);
  if (previous_mother > 0) {
    // 保留原编号供查阅，不按它关联本档同号角色。
    record_birth(spawn_cid, { cid: previous_mother }, { cid: -1 });
  }

  // 写回唯一通信标记（防止同一名通信勇者二次来袭）
  if (parsed.unique) {
    chara(spawn_cid).system.通信勇者唯一标记 = parsed.unique;
  }

  // 清除源档可能残留的城内任务/冷却态，再设为侵攻中敌人
  era.set(`cflag:${spawn_cid}:1802`, 0); // 采集工坊占用态
  era.set(`cflag:${spawn_cid}:9310`, 0); // 审讯冷却
  chara(spawn_cid).dungeon.侵攻阶层 = 1; // CFLAG:501
  chara(spawn_cid).event.侵攻度 = 0; // CFLAG:502
  chara(spawn_cid).invasion.状态 = 2; // CFLAG:1 = 2 侵攻中

  // FLAG:77「通信勇者登场时为等级 1」：压到 1 级后按 FLAG:60 补级
  if (era_flag.communication_hero_level_one) {
    chara(spawn_cid).chara.等级 = 1; // CFLAG:9
    chara(spawn_cid).dungeon.战斗经验 = 0; // EXP:80
    const times = game.event.勇者基础等级修正;
    if (times > 0) {
      for (let i = 0; i < times; i += 1) {
        st_up(spawn_cid, rand);
      }
    }
  }

  // 按装备/勋章/恶堕阶职/满月共鸣重算实战攻防，并回满体力与气力
  weapon_restore(spawn_cid);
  chara(spawn_cid).dungeon.体力 = era.get(`maxbase:${spawn_cid}:0`) || 0;
  chara(spawn_cid).dungeon.气力 = era.get(`maxbase:${spawn_cid}:1`) || 0;

  // 身体数据未生成则补齐
  if (chara(spawn_cid).chara.年龄 === 0) {
    char_body_generate_wapped(spawn_cid, rand);
  }

  return spawn_cid;
}

module.exports = { chara_make_inport };
