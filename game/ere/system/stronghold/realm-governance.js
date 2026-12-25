/**
 * @file 四界总督府与界域治理核心引擎（WO-G1）。
 *
 * 数据表槽位：
 *   - exflag:9025..9028 (`gov_stab_1..4`)：四界稳定度（0..100，1=人间/2=精灵/3=龙脉/4=天界）
 *   - exflag:9029 (`gov_decree_bits`)：四界法令位域（每界 2-bit：0=休养生息 / 1=高压征发 / 2=王道教化）
 *   - exflag:9030 (`gov_status_mask`)：
 *       bit0..3  四界已初始化
 *       bit4..7  四界动荡/叛乱预警（稳定度 < 40）
 *       bit8     龙族 4 件套已献礼
 *       bit9     首次解锁总督府引导已播
 *       bit10    首次叛乱急报已播
 *       bit11    四原主王女万界归心贺报已播
 *   - portcflag:<cid>:77 (`governor_realm`)：0 无 / 1 人间 / 2 精灵 / 3 龙脉 / 4 天界
 *   - portcflag:<cid>:78 (`governor_days`)：累计驻守天数
 *   - cflag:<cid>:1 === 13 (`GOVERNOR_STATE`)：总督驻守状态
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { chara_callname } = require('#/utils/callname-utils');

const GOVERNOR_STATE = 13;

const EXFLAG_STAB_BASE = 9024; // 9025..9028
const EXFLAG_DECREE_BITS = 9029;
const EXFLAG_STATUS_MASK = 9030;
const PORTCFLAG_GOV_REALM = 77;
const PORTCFLAG_GOV_DAYS = 78;

const STATUS_BIT_DRAGON_REGALIA = 1 << 8;
const STATUS_BIT_FIRST_UNLOCK = 1 << 9;
const STATUS_BIT_FIRST_REBELLION = 1 << 10;
const STATUS_BIT_FOUR_QUEENS = 1 << 11;

const WEEKLY_SETTLE_INTERVAL = 7;
const DRAGON_REGALIA_ITEMS = [376, 386, 321, 322];
const DRAGON_ELITE_MONSTERS = [161, 180, 181]; // 黑暗骑士 / 大恶魔 / 死亡领主

const DECREE_NAMES = {
  0: '休养生息',
  1: '高压征发',
  2: '王道教化',
};

const REALMS = {
  1: {
    id: 1,
    key: 'human',
    name: '人间界',
    conquered_name: '地上的魔界领土',
    badge: '[人间总督]',
    stab_exflag: 9025,
    conquered_flag: 82,
    native_no: 35,
    native_name: '菲娅',
    suppress_min_monsters: 80,
    appease_base_gold: 15000,
    harsh_desc: '七日周结算猎捕高资质赏金勇者（放弃本界七日土地税与朝贡金）',
    benevolent_desc: '稳定≥80且有总督：悬赏告示板每日换批不限次数',
  },
  2: {
    id: 2,
    key: 'elf',
    name: '精灵界',
    conquered_name: '黑暗精灵的领土',
    badge: '[精灵总督]',
    stab_exflag: 9026,
    conquered_flag: 87,
    native_no: 31,
    native_name: '琼',
    suppress_min_monsters: 140,
    appease_base_gold: 25000,
    harsh_desc: '七日周结算榨取【淫魔精粹】6~10枚（放弃本界七日土地税与朝贡金）',
    benevolent_desc: '稳定≥80且有总督：换日时城内非出战待机角色体气回满',
  },
  3: {
    id: 3,
    key: 'dragon',
    name: '龙脉界',
    conquered_name: '混沌龙之山',
    badge: '[龙脉总督]',
    stab_exflag: 9027,
    conquered_flag: 89,
    native_no: 32,
    native_name: '普林希斯',
    suppress_min_monsters: 220,
    appease_base_gold: 40000,
    harsh_desc: '七日周结算强征精锐魔物兵 120~180 只（放弃本界七日土地税与朝贡金）',
    benevolent_desc: '稳定≥80且有总督：铁匠铺打造半价，并一次性献礼龙族4件套',
  },
  4: {
    id: 4,
    key: 'heaven',
    name: '天界',
    conquered_name: '堕天使的淫界',
    badge: '[天界总督]',
    stab_exflag: 9028,
    conquered_flag: 91,
    native_no: 33,
    native_name: '嘉德',
    suppress_min_monsters: 350,
    appease_base_gold: 60000,
    harsh_desc: '七日周威望结算 +9 抵消衰减（放弃本界七日土地税与朝贡金）',
    benevolent_desc: '稳定≥80且有总督：其余三界当周负向稳定度衰减减半',
  },
};

function default_rand(n) {
  return Math.floor(Math.random() * n);
}

function is_valid_realm(realm) {
  return realm === 1 || realm === 2 || realm === 3 || realm === 4;
}

function is_realm_conquered(realm) {
  if (realm === 1) return (era.get('flag:82') || 0) !== 0;
  if (realm === 2) return (era.get('flag:87') || 0) >= 1;
  if (realm === 3) return (era.get('flag:89') || 0) >= 1;
  if (realm === 4) return (era.get('flag:91') || 0) >= 1;
  return false;
}

function get_status_mask() {
  return Number(era.get(`exflag:${EXFLAG_STATUS_MASK}`) || 0);
}

function set_status_mask(mask) {
  era.set(`exflag:${EXFLAG_STATUS_MASK}`, mask);
  return mask;
}

function set_decree_raw(realm, decree) {
  if (!is_valid_realm(realm)) return 0;
  const val = decree === 1 || decree === 2 ? decree : 0;
  const shift = (realm - 1) * 2;
  const cur = Number(era.get(`exflag:${EXFLAG_DECREE_BITS}`) || 0);
  const next = (cur & ~(3 << shift)) | (val << shift);
  era.set(`exflag:${EXFLAG_DECREE_BITS}`, next);
  return val;
}

/**
 * 初始与旧档迁移：已征服界域若 gov_status_mask 对应 bit 未置位，
 * 初始化稳定度为 50、法令为 0（休养生息）并置位。
 */
function ensure_governance_init() {
  let mask = get_status_mask();
  const initialized = [];
  for (let realm = 1; realm <= 4; realm += 1) {
    const bit = 1 << (realm - 1);
    if (is_realm_conquered(realm) && (mask & bit) === 0) {
      era.set(`exflag:${EXFLAG_STAB_BASE + realm}`, 50);
      set_decree_raw(realm, 0);
      mask |= bit;
      mask &= ~(1 << (realm + 3)); // 50 >= 40，清动荡位
      initialized.push(realm);
    }
  }
  if (initialized.length > 0) {
    set_status_mask(mask);
  }
  return initialized;
}

function get_stability(realm) {
  if (!is_valid_realm(realm)) return 0;
  if (is_realm_conquered(realm)) {
    const bit = 1 << (realm - 1);
    if ((get_status_mask() & bit) === 0) {
      ensure_governance_init();
    }
  }
  const raw = Number(era.get(`exflag:${EXFLAG_STAB_BASE + realm}`) || 0);
  return Math.max(0, Math.min(100, Math.trunc(raw)));
}

function set_stability(realm, value) {
  if (!is_valid_realm(realm)) return 0;
  const clamped = Math.max(0, Math.min(100, Math.trunc(Number(value) || 0)));
  era.set(`exflag:${EXFLAG_STAB_BASE + realm}`, clamped);
  let mask = get_status_mask();
  const alert_bit = 1 << (realm + 3);
  if (clamped < 40) {
    mask |= alert_bit;
  } else {
    mask &= ~alert_bit;
  }
  set_status_mask(mask);
  return clamped;
}

function get_decree(realm) {
  if (!is_valid_realm(realm)) return 0;
  if (is_realm_conquered(realm)) {
    const bit = 1 << (realm - 1);
    if ((get_status_mask() & bit) === 0) {
      ensure_governance_init();
    }
  }
  const shift = (realm - 1) * 2;
  const val = (Number(era.get(`exflag:${EXFLAG_DECREE_BITS}`) || 0) >> shift) & 3;
  return val === 1 || val === 2 ? val : 0;
}

async function set_decree(realm, decree, opts = {}) {
  if (!is_valid_realm(realm)) return 0;
  ensure_governance_init();
  const prev = get_decree(realm);
  const next = set_decree_raw(realm, decree);
  if (prev !== 1 && next === 1) {
    const cur_stab = get_stability(realm);
    const new_stab = set_stability(realm, cur_stab - 15);
    if (!opts.silent) {
      try {
        const scenes = require('#/event/governance-scenes');
        if (typeof scenes.on_governance_decree_harsh === 'function') {
          await scenes.on_governance_decree_harsh(realm, cur_stab, new_stab);
        }
      } catch (_) {}
    }
  }
  if (realm === 3 && next === 2) {
    await grant_dragon_regalia_if_eligible();
  }
  return next;
}

function get_governor_realm(cid) {
  if (!cid || cid <= 0) return 0;
  if ((era.get(`cflag:${cid}:1`) || 0) !== GOVERNOR_STATE) return 0;
  const realm = Number(era.get(`portcflag:${cid}:${PORTCFLAG_GOV_REALM}`) || 0);
  return is_valid_realm(realm) ? realm : 0;
}

function get_governor_cid(realm) {
  if (!is_valid_realm(realm)) return 0;
  const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
  for (const cid of added) {
    if (cid <= 0) continue;
    if ((era.get(`cflag:${cid}:1`) || 0) !== GOVERNOR_STATE) continue;
    if (Number(era.get(`portcflag:${cid}:${PORTCFLAG_GOV_REALM}`) || 0) === realm) {
      return cid;
    }
  }
  return 0;
}

function is_fallen(cid) {
  if (!cid || cid <= 0) return false;
  return (era.get(`talent:${cid}:85`) || 0) !== 0 || (era.get(`talent:${cid}:76`) || 0) !== 0;
}

function is_native_governor(realm, cid = undefined) {
  if (!is_valid_realm(realm)) return false;
  const target_cid = cid === undefined ? get_governor_cid(realm) : cid;
  if (!target_cid || target_cid <= 0) return false;
  const native_no = REALMS[realm].native_no;
  // ere 引擎中角色 cid 本身即为固定预设号，不存在 no:<cid> 表（era.get('no:N') 实际读取全局在籍数组下标 N）
  return target_cid === native_no && is_fallen(target_cid);
}

function is_benevolent_active(realm) {
  if (!is_valid_realm(realm)) return false;
  if (!is_realm_conquered(realm)) return false;
  if (get_decree(realm) !== 2) return false;
  if (get_stability(realm) < 80) return false;
  return get_governor_cid(realm) > 0;
}

function has_human_quest_unlimited() {
  return is_benevolent_active(1);
}

function has_elf_full_rest() {
  return is_benevolent_active(2);
}

function has_dragon_forge_discount() {
  return is_benevolent_active(3);
}

function has_heaven_half_decay() {
  return is_benevolent_active(4);
}

function has_dragon_regalia_claimed() {
  return (get_status_mask() & STATUS_BIT_DRAGON_REGALIA) !== 0;
}

async function grant_dragon_regalia_if_eligible() {
  if (!is_benevolent_active(3)) return false;
  if (has_dragon_regalia_claimed()) return false;
  for (const item_id of DRAGON_REGALIA_ITEMS) {
    era.add(`item:${item_id}`, 1);
  }
  set_status_mask(get_status_mask() | STATUS_BIT_DRAGON_REGALIA);
  try {
    const scenes = require('#/event/governance-scenes');
    if (typeof scenes.on_dragon_regalia_tribute === 'function') {
      const gov_cid = get_governor_cid(3);
      await scenes.on_dragon_regalia_tribute(
        gov_cid,
        is_native_governor(3, gov_cid),
      );
    }
  } catch (_) {}
  return true;
}

function get_tax_multiplier(realm) {
  if (!is_valid_realm(realm) || !is_realm_conquered(realm)) return 1.0;
  if (get_decree(realm) === 1) return 0.0;
  const stab = get_stability(realm);
  if (stab >= 40) return 1.0;
  if (stab >= 20) return 0.5;
  return 0.0;
}

function get_total_monsters() {
  let total = 0;
  for (let i = 100; i < 200; i += 1) {
    total += era.get(`item:${i}`) || 0;
  }
  return total;
}

function deduct_monsters(amount) {
  let remain = Math.max(0, Math.trunc(Number(amount) || 0));
  if (remain === 0) return 0;
  let deducted = 0;
  for (let i = 100; i < 200 && remain > 0; i += 1) {
    const stock = era.get(`item:${i}`) || 0;
    if (stock <= 0) continue;
    const take = Math.min(stock, remain);
    era.set(`item:${i}`, stock - take);
    remain -= take;
    deducted += take;
  }
  return deducted;
}

function calc_suppress_cost(realm, use_sacrifice = false) {
  const cfg = REALMS[realm] || REALMS[1];
  const stab = get_stability(realm);
  const unrest = 100 - stab;
  const cur_mp = era.get('base:0:1') || 0;
  const mp_cost = Math.floor(cur_mp * 0.5);
  const total_monsters = get_total_monsters();
  const base_monsters = Math.max(
    cfg.suppress_min_monsters,
    Math.floor(total_monsters * (0.08 + (unrest / 100) * 0.14)),
  );
  const monsters_cost = use_sacrifice
    ? Math.floor(base_monsters * 0.6)
    : base_monsters;
  return {
    mp_cost,
    mp_min: 300,
    cur_mp,
    monsters_cost,
    base_monsters,
    total_monsters,
    stab_gain: use_sacrifice ? 21 : 15,
    prestige_gain: use_sacrifice ? 15 : 10,
    unrest,
  };
}

function calc_appease_cost(realm) {
  const cfg = REALMS[realm] || REALMS[1];
  const stab = get_stability(realm);
  const unrest = 100 - stab;
  const raw_gold = Math.floor(cfg.appease_base_gold * (1 + unrest / 50));
  const gov_cid = get_governor_cid(realm);
  let discount_pct = 0;
  if (gov_cid > 0) {
    discount_pct = is_native_governor(realm, gov_cid) ? 45 : 25;
  }
  const gold_cost = Math.floor((raw_gold * (100 - discount_pct)) / 100);
  return {
    gold_cost,
    raw_gold,
    discount_pct,
    stab_gain: 12,
    prestige_gain: 3,
    unrest,
  };
}

function can_be_governor(cid) {
  if (!cid || cid <= 0) return false;
  if ((era.get(`cflag:${cid}:1`) || 0) !== 0) return false;
  if ((era.get(`cflag:${cid}:1710`) || 0) >= 400) return false; // 打工中
  if ((era.get(`cflag:${cid}:1802`) || 0) >= 1) return false; // 采集中
  if ((era.get(`cflag:${cid}:9392`) || 0) > 0) return false; // 闭关中
  if ((era.get(`cflag:${cid}:9343`) || 0) === 1) return false;
  return is_fallen(cid);
}

function get_sacrifice_candidates() {
  const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
  let is_random_hero_fn = null;
  try {
    is_random_hero_fn = require('#/chara/chara-category').is_random_hero;
  } catch (_) {}
  return added.filter((cid) => {
    if (cid <= 0) return false;
    if ((era.get(`cflag:${cid}:1`) || 0) !== 0) return false;
    if ((era.get(`cflag:${cid}:1710`) || 0) >= 400) return false;
    if ((era.get(`cflag:${cid}:1802`) || 0) >= 1) return false;
    if ((era.get(`cflag:${cid}:9392`) || 0) > 0) return false;
    if (typeof is_random_hero_fn === 'function') {
      return is_random_hero_fn(cid);
    }
    return cid >= 1 && cid <= 16;
  });
}

function recall_governor(realm) {
  const cur_cid = get_governor_cid(realm);
  if (!cur_cid) return 0;
  era.set(`cflag:${cur_cid}:1`, 0);
  era.set(`portcflag:${cur_cid}:${PORTCFLAG_GOV_REALM}`, 0);
  return cur_cid;
}

async function recall_governor_with_scene(realm) {
  const cur_cid = get_governor_cid(realm);
  if (!cur_cid) return 0;
  const is_native = is_native_governor(realm, cur_cid);
  const days = era.get(`portcflag:${cur_cid}:${PORTCFLAG_GOV_DAYS}`) || 0;
  const favor_gain = Math.min(200, Math.max(0, Math.floor(days * (is_native ? 3 : 2))));
  era.set(`cflag:${cur_cid}:1`, 0);
  era.set(`portcflag:${cur_cid}:${PORTCFLAG_GOV_REALM}`, 0);
  era.set(`portcflag:${cur_cid}:${PORTCFLAG_GOV_DAYS}`, 0);
  if (favor_gain > 0) {
    era.add(`cflag:${cur_cid}:2`, favor_gain);
  }
  try {
    const scenes = require('#/event/governance-scenes');
    if (typeof scenes.on_governor_recall === 'function') {
      await scenes.on_governor_recall(realm, cur_cid, is_native, days, favor_gain);
    }
  } catch (_) {}
  return cur_cid;
}

async function appoint_governor(realm, cid) {
  if (!is_valid_realm(realm) || !is_realm_conquered(realm)) return false;
  if (!can_be_governor(cid)) return false;
  recall_governor(realm);
  era.set(`cflag:${cid}:1`, GOVERNOR_STATE);
  era.set(`portcflag:${cid}:${PORTCFLAG_GOV_REALM}`, realm);
  if (era_flag.target === cid) era_flag.target = -1;
  if (era_flag.assi === cid) era_flag.assi = -1;
  if ((era.get('flag:1') || 0) === cid) era.set('flag:1', -1);
  if ((era.get('flag:2') || 0) === cid) era.set('flag:2', -1);

  try {
    const scenes = require('#/event/governance-scenes');
    if (typeof scenes.on_governor_dispatch === 'function') {
      await scenes.on_governor_dispatch(
        realm,
        cid,
        is_native_governor(realm, cid),
      );
    }
  } catch (_) {}

  if (realm === 3) {
    await grant_dragon_regalia_if_eligible();
  }

  // 四原主王女万界归心贺报（bit11）
  const mask = get_status_mask();
  if (
    (mask & STATUS_BIT_FOUR_QUEENS) === 0 &&
    [1, 2, 3, 4].every((r) => is_realm_conquered(r) && is_native_governor(r))
  ) {
    set_status_mask(mask | STATUS_BIT_FOUR_QUEENS);
    try {
      const scenes = require('#/event/governance-scenes');
      if (typeof scenes.on_all_four_native_harmony === 'function') {
        await scenes.on_all_four_native_harmony();
      }
    } catch (_) {}
  }

  return true;
}

/**
 * 铁血平叛执行（耗半日）。
 */
async function execute_suppress(realm, sacrifice_cid = 0, rand = default_rand) {
  if (!is_valid_realm(realm) || !is_realm_conquered(realm)) {
    return { ok: false, reason: '界域尚未征服。' };
  }
  const use_sacrifice = sacrifice_cid > 0;
  const cost = calc_suppress_cost(realm, use_sacrifice);
  if (cost.cur_mp < cost.mp_min) {
    return { ok: false, reason: `魔王当前气力不足（需至少 ${cost.mp_min}）。` };
  }
  if (cost.total_monsters < cost.monsters_cost) {
    return {
      ok: false,
      reason: `魔物兵力不足（需 ${cost.monsters_cost} 只，当前 ${cost.total_monsters} 只）。`,
    };
  }
  if (use_sacrifice) {
    const pool = get_sacrifice_candidates();
    if (!pool.includes(sacrifice_cid)) {
      return { ok: false, reason: '所选俘虏不可处决祭旗。' };
    }
  }

  const old_stab = get_stability(realm);
  era.set('base:0:1', Math.max(0, cost.cur_mp - cost.mp_cost));
  deduct_monsters(cost.monsters_cost);

  let sacrificed_name = '';
  if (use_sacrifice) {
    sacrificed_name = chara_callname(sacrifice_cid);
    try {
      await require('#/event/event-execution-common').remove_character_later(
        sacrifice_cid,
      );
    } catch (_) {
      era.removeCharacter(sacrifice_cid);
    }
  }

  const new_stab = set_stability(realm, old_stab + cost.stab_gain);
  era_exflag.prestige = (era_exflag.prestige || 0) + cost.prestige_gain;

  let loot_gold = 0;
  if (old_stab < 40) {
    loot_gold = 3000 + rand(7001); // 3000..10000 G
    era_flag.money = (era_flag.money || 0) + loot_gold;
    era_exflag.legit_money = (era_exflag.legit_money || 0) + loot_gold;
  }

  try {
    const scenes = require('#/event/governance-scenes');
    if (typeof scenes.on_governance_suppress === 'function') {
      const gov_cid = get_governor_cid(realm);
      await scenes.on_governance_suppress(realm, {
        sacrifice_cid: use_sacrifice ? sacrifice_cid : 0,
        sacrifice_name: sacrificed_name,
        gov_cid,
        is_native: is_native_governor(realm, gov_cid),
        stab_gain: cost.stab_gain,
        prestige_gain: cost.prestige_gain,
        seized_gold: loot_gold,
      });
    }
  } catch (_) {}

  if (realm === 3) {
    await grant_dragon_regalia_if_eligible();
  }

  return {
    ok: true,
    old_stab,
    new_stab,
    mp_cost: cost.mp_cost,
    monsters_cost: cost.monsters_cost,
    sacrificed_name,
    prestige_gain: cost.prestige_gain,
    loot_gold,
  };
}

/**
 * 怀柔宣抚执行（耗半日）。
 */
async function execute_appease(realm) {
  if (!is_valid_realm(realm) || !is_realm_conquered(realm)) {
    return { ok: false, reason: '界域尚未征服。' };
  }
  const cost = calc_appease_cost(realm);
  const cur_money = era_flag.money || 0;
  if (cur_money < cost.gold_cost) {
    return {
      ok: false,
      reason: `金币不足（需 ${cost.gold_cost} G，当前 ${cur_money} G）。`,
    };
  }
  const old_stab = get_stability(realm);
  era_flag.money = cur_money - cost.gold_cost;
  const new_stab = set_stability(realm, old_stab + cost.stab_gain);
  era_exflag.prestige = (era_exflag.prestige || 0) + cost.prestige_gain;

  try {
    const scenes = require('#/event/governance-scenes');
    if (typeof scenes.on_governance_appease === 'function') {
      const gov_cid = get_governor_cid(realm);
      await scenes.on_governance_appease(realm, {
        gov_cid,
        is_native: is_native_governor(realm, gov_cid),
        gold_cost: cost.gold_cost,
        stab_gain: cost.stab_gain,
        prestige_gain: cost.prestige_gain,
      });
    }
  } catch (_) {}

  if (realm === 3) {
    await grant_dragon_regalia_if_eligible();
  }

  return {
    ok: true,
    old_stab,
    new_stab,
    gold_cost: cost.gold_cost,
    discount_pct: cost.discount_pct,
    prestige_gain: cost.prestige_gain,
  };
}

/**
 * 每日换日调用：
 *   1. 累加在任总督的驻守天数（portcflag:cid:78）
 *   2. 若精灵界【王道教化】生效，城内非出战待机角色（cflag:1 === 0）体气回满
 */
function tick_governor_daily() {
  const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
  for (const cid of added) {
    if (cid <= 0) continue;
    if ((era.get(`cflag:${cid}:1`) || 0) === GOVERNOR_STATE) {
      era.add(`portcflag:${cid}:${PORTCFLAG_GOV_DAYS}`, 1);
    }
  }
  if (has_elf_full_rest()) {
    let healed = 0;
    for (const cid of added) {
      if (cid <= 0) continue;
      if ((era.get(`cflag:${cid}:1`) || 0) !== 0) continue;
      const max_hp = era.get(`maxbase:${cid}:0`) || 0;
      const max_mp = era.get(`maxbase:${cid}:1`) || 0;
      if (max_hp > 0) era.set(`base:${cid}:0`, max_hp);
      if (max_mp > 0) era.set(`base:${cid}:1`, max_mp);
      healed += 1;
    }
    if (healed > 0) {
      era.print(
        `【精灵界 · 王道教化】生息灵泉惠及魔城，${healed} 名城内待机眷属的体力与气力已全额恢复。`,
      );
    }
  }
}

/**
 * 只读辅助函数：统计已征服界域中稳定度 < 40 的动荡数量，并返回远征/侵略惩罚倍率。
 * 供 page-invasion.js 调用。
 */
function get_unrest_invasion_penalty() {
  const mask = get_status_mask();
  let unrest_cnt = 0;
  for (let r = 1; r <= 4; r += 1) {
    if (!is_realm_conquered(r)) continue;
    const stab =
      (mask & (1 << (r - 1))) === 0
        ? 50
        : Math.max(
            0,
            Math.min(100, Math.trunc(Number(era.get(`exflag:${EXFLAG_STAB_BASE + r}`) || 0))),
          );
    if (stab < 40) {
      unrest_cnt += 1;
    }
  }
  return {
    unrest_cnt,
    progress_mult: Math.max(0.5, 1 - unrest_cnt * 0.25),
    loss_mult: 1 + unrest_cnt * 0.3,
    temple_dr_pct: Math.min(75, unrest_cnt * 25),
  };
}

/**
 * 7 日周结算固定刷新 50 池橙卡勇者：
 * 前 4 周（day <= 28）每次刷 1 名，第 5 周起（day >= 35）每次刷 2 名。
 * 即使尚未征服任何界域，也会在周结算时执行；无空闲槽位或 50 池已空时安全跳过。
 */
async function spawn_weekly_orange_champions(day, rand = default_rand) {
  const target_cnt = day >= 35 ? 2 : 1;
  const spawned = [];
  let spawner = null;
  try {
    spawner = require('#/chara/chara-make').spawn_human_bounty_champion;
  } catch (_) {}
  if (typeof spawner !== 'function') {
    return spawned;
  }
  for (let i = 0; i < target_cnt; i += 1) {
    let info = null;
    try {
      info = await spawner(rand);
    } catch (_) {
      info = null;
    }
    if (!info) {
      break;
    }
    spawned.push(info);
  }
  if (spawned.length > 0) {
    const week_no = Math.floor(day / WEEKLY_SETTLE_INTERVAL);
    era.drawLine();
    era.print(`【七日周结算 · 传奇勇者来袭（第 ${week_no} 周）】`);
    for (const ch of spawned) {
      const title_str = ch.title ? `「${ch.title}」` : '';
      const lv_str = ch.lv ? `（Lv.${ch.lv}）` : '';
      era.print(
        `├ 传奇勇者 ${title_str}${ch.name || '无名勇者'}${lv_str} 已率队闯入地下城 1F！`,
      );
    }
    await era.waitAnyKey();
  }
  return spawned;
}

/**
 * 七日帝国周结算：周刷 50 池橙卡勇者 + 四界治理稳定度与威望自然降级结算（按累计天数 day_count % 7 === 0）。
 */
async function settle_ten_day_governance(rand = default_rand) {
  const day = era_flag.day_count || 0;
  if (day <= 0 || day % WEEKLY_SETTLE_INTERVAL !== 0) {
    return null;
  }

  // 每周固定刷 1~2 名 50 池橙卡勇者（不受是否已征服界域限制）
  const weekly_champions = await spawn_weekly_orange_champions(day, rand);

  ensure_governance_init();
  const conquered = [1, 2, 3, 4].filter(is_realm_conquered);
  if (conquered.length === 0) {
    return weekly_champions.length > 0
      ? { weekly_champions, realm_reports: [] }
      : null;
  }

  const heaven_half = has_heaven_half_decay();
  const realm_reports = [];

  era.drawLine();
  era.print('【四界总督府 · 七日周结算】');

  for (const realm of conquered) {
    const cfg = REALMS[realm];
    const decree = get_decree(realm);
    const gov_cid = get_governor_cid(realm);
    const native_gov = gov_cid > 0 && is_native_governor(realm, gov_cid);

    const decree_mod = decree === 0 ? 4 : decree === 1 ? -7 : 0;
    const gov_mod = gov_cid === 0 ? 0 : native_gov ? 10 : 6;
    let delta = -8 + decree_mod + gov_mod;
    if (realm !== 4 && heaven_half && delta < 0) {
      delta = Math.trunc(delta / 2);
    }

    const old_stab = get_stability(realm);
    const new_stab = set_stability(realm, old_stab + delta);
    const gov_label =
      gov_cid > 0
        ? `${chara_callname(gov_cid)}${native_gov ? '(原主王女)' : ''}`
        : '空缺';
    const sign = delta >= 0 ? `+${delta}` : `${delta}`;
    era.print(
      `├ ${cfg.name}：稳定度 ${old_stab} → ${new_stab}（${sign}）｜法令【${DECREE_NAMES[decree]}】｜总督：${gov_label}`,
    );

    const extra_notes = [];
    // 高压征发七日周结算特产
    if (decree === 1) {
      if (realm === 1) {
        let champ_info = null;
        try {
          champ_info = await require('#/chara/chara-make').spawn_human_bounty_champion?.(rand);
        } catch (_) {}
        if (champ_info) {
          extra_notes.push('高压征发：猎捕并押送高资质赏金勇者入城');
          try {
            const scenes = require('#/event/governance-scenes');
            if (typeof scenes.on_human_bounty_champion_arrive === 'function') {
              await scenes.on_human_bounty_champion_arrive(champ_info);
            }
          } catch (_) {}
        }
      } else if (realm === 2) {
        const essence = 6 + Math.floor(new_stab / 25);
        era.add('cflag:0:9430', essence);
        extra_notes.push(`高压征发：榨取【淫魔精粹】×${essence}`);
      } else if (realm === 3) {
        const troops = 120 + Math.floor(new_stab * 0.6);
        const per = Math.floor(troops / DRAGON_ELITE_MONSTERS.length);
        let rem = troops - per * DRAGON_ELITE_MONSTERS.length;
        for (const item_id of DRAGON_ELITE_MONSTERS) {
          const add_cnt = per + (rem > 0 ? 1 : 0);
          if (rem > 0) rem -= 1;
          era.add(`item:${item_id}`, add_cnt);
        }
        extra_notes.push(`高压征发：强征精锐魔物兵 ×${troops}`);
      } else if (realm === 4) {
        extra_notes.push('高压征发：本周威望结算获得 +9 抵消');
      }
    }

    if (realm === 3 && (await grant_dragon_regalia_if_eligible())) {
      extra_notes.push('王道教化：龙族已献上四件套秘宝');
    }

    if (decree === 2 && new_stab >= 50) {
      try {
        const cult_note = require('#/system/stronghold/maou-cult').report_governance_preach(realm);
        if (cult_note) extra_notes.push(cult_note);
      } catch (_) {}
    }

    for (const note of extra_notes) {
      era.print(`│　└ ${note}`);
    }

    realm_reports.push({
      realm,
      old_stab,
      new_stab,
      delta,
      decree,
      gov_cid,
      native_gov,
    });
  }

  // 七日周威望自然降级（约 0.7x 校准）
  const n_conquered = conquered.length;
  const n_unrest = conquered.filter((r) => {
    const s = get_stability(r);
    return s >= 20 && s <= 39;
  }).length;
  const n_rebel = conquered.filter((r) => get_stability(r) <= 19).length;
  const n_native_stable80 = conquered.filter(
    (r) => get_stability(r) >= 80 && is_native_governor(r),
  ).length;
  const heaven_harsh = is_realm_conquered(4) && get_decree(4) === 1;

  const prestige_before = era_exflag.prestige || 0;
  const prestige_delta =
    -7 * n_conquered -
    10 * n_unrest -
    20 * n_rebel -
    Math.max(0, Math.floor((prestige_before - 120) * 0.25)) +
    4 * n_native_stable80 +
    (heaven_harsh ? 9 : 0);
  let prestige_after = prestige_before + prestige_delta;
  if (prestige_before > 15 && prestige_after < 15) {
    prestige_after = 15;
  }
  era_exflag.prestige = prestige_after;

  const p_sign =
    prestige_after - prestige_before >= 0
      ? `+${prestige_after - prestige_before}`
      : `${prestige_after - prestige_before}`;
  era.print(
    `└ 魔王威望七日周结算：${prestige_before} → ${prestige_after}（${p_sign}）`,
  );
  await era.waitAnyKey();

  // 首次叛乱急报（bit10）
  if (n_rebel > 0 && (get_status_mask() & STATUS_BIT_FIRST_REBELLION) === 0) {
    set_status_mask(get_status_mask() | STATUS_BIT_FIRST_REBELLION);
    const rebel_realms = conquered.filter((r) => get_stability(r) <= 19);
    try {
      const scenes = require('#/event/governance-scenes');
      if (typeof scenes.on_governance_rebellion_alert === 'function') {
        await scenes.on_governance_rebellion_alert(rebel_realms);
      }
    } catch (_) {}
  }

  return {
    weekly_champions,
    realm_reports,
    prestige_before,
    prestige_after,
    prestige_delta,
    n_unrest,
    n_rebel,
  };
}

/**
 * 二周目重置四界治理槽位与总督驻守状态。
 */
function reset_governance_on_ng_plus() {
  for (let id = 9025; id <= 9030; id += 1) {
    era.set(`exflag:${id}`, 0);
  }
  const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
  for (const cid of added) {
    if (cid <= 0) continue;
    era.set(`portcflag:${cid}:${PORTCFLAG_GOV_REALM}`, 0);
    era.set(`portcflag:${cid}:${PORTCFLAG_GOV_DAYS}`, 0);
    if ((era.get(`cflag:${cid}:1`) || 0) === GOVERNOR_STATE) {
      era.set(`cflag:${cid}:1`, 0);
    }
  }
}

module.exports = {
  REALMS,
  GOVERNOR_STATE,
  DECREE_NAMES,
  STATUS_BIT_FIRST_UNLOCK,
  is_realm_conquered,
  ensure_governance_init,
  get_stability,
  set_stability,
  get_decree,
  set_decree,
  get_governor_cid,
  is_native_governor,
  get_governor_realm,
  is_benevolent_active,
  has_dragon_forge_discount,
  has_dragon_regalia_claimed,
  grant_dragon_regalia_if_eligible,
  has_human_quest_unlimited,
  has_elf_full_rest,
  has_heaven_half_decay,
  get_tax_multiplier,
  calc_suppress_cost,
  calc_appease_cost,
  get_unrest_invasion_penalty,
  spawn_weekly_orange_champions,
  settle_ten_day_governance,
  reset_governance_on_ng_plus,
  // 供总督府 UI 与换日钩子复用
  get_status_mask,
  set_status_mask,
  get_total_monsters,
  can_be_governor,
  get_sacrifice_candidates,
  appoint_governor,
  recall_governor,
  recall_governor_with_scene,
  execute_suppress,
  execute_appease,
  tick_governor_daily,
};
