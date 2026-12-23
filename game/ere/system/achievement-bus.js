/**
 * @file 魔王的功勋录 · 实绩总线（2026-10-24 P2）。
 *
 * 职责：global 图鉴点亮（名鉴/指令/结局/魔物）、累计计数器维护、
 * 每日批量判定 + 即时发放（自动，拍板默认）。
 * **不负责画面**（实绩墙是 P3 的 page/page-achievement.js）。
 *
 * global 通道：引擎脚本启动前自动 loadGlobal、存读档时机自动 saveGlobal
 * （era-utils/era-global.js 头注）；每次发放后显式 await era.saveGlobal()
 * 落盘（标题页先例）。发放与判定全体 try/catch——实绩是纯增益层。
 *
 * 存储（全部 global:，跨存档跨周目）：
 *   ach:{id}=1 / achday:{id}=达成日 / medal=魔玉余额
 *   codex:{cid} / cmd:{id} / end:{key} / mon:{id}
 * 计数器（Flag.yml 550-555）：卖出数/周目数/累计卖额/实验室次数/
 * 最高卖价/最高日税——由钩子维护，判定只读。
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const {
  heaven_final_done, grant_jade_once, HEAVEN_JADE, confirmed_heaven_run, old_settlement_amount,
} = require('#/event/ending-state');
const { ACHIEVEMENTS, ROSTER, ENDS, BOSS_ENDS, TALS_TARGET } = require('#/data/achievement-catalog');
const { DECLARED_TRAIN_IDS } = require('#/system/train/com-family');
const { register_handler } = require('#/system/event-bus-lite');
const { log_caught_error } = require('#/utils/safe-catch');

/** 层级 → 魔玉 */
const TIER_JADE = { 1: 1, 2: 2, 3: 3, 4: 5 };
/** 层级名（展示用） */
const TIER_NAME = { 1: '铜', 2: '银', 3: '金', 4: '虹' };

/** 图鉴/实绩的桶名（引擎对三段键 global:name:sub 的读写是
 *  this.global[name][sub]，桶对象不存在时**静默返回**——2026-10-24
 *  真机反馈的病根：未建桶 ⇒ 图鉴/ach 标记全部丢失、实绩墙恒 ○、
 *  达成每日重发魔玉。ensure_bucket 用两段键建桶（两段键无条件写）。 */
const BUCKETS = ['ach', 'achday', 'codex', 'cmd', 'end', 'mon', 'tal', 'ee_hero', 'love', 'lust', 'merit_own', 'boss_awaken', 'bond_seen', 'dynasty'];
const EXTRA_TALENT_IDS = [1000];

function ensure_bucket(name) {
  try {
    if (!era.get(`global:${name}`)) {
      era.set(`global:${name}`, {});
    }
  } catch (_) {
    /* 增益层 */
    log_caught_error('system/achievement-bus:ensure_bucket', _);
  }
}

function ensure_all_buckets() {
  for (const name of BUCKETS) {
    ensure_bucket(name);
  }
}

const g = (key) => {
  const i = key.indexOf(':');
  if (i > 0) {
    ensure_bucket(key.slice(0, i));
  }
  return era.get(`global:${key}`) || 0;
};
const gset = (key, v) => {
  const i = key.indexOf(':');
  if (i > 0) {
    ensure_bucket(key.slice(0, i));
  }
  era.set(`global:${key}`, v);
};

const flag = (id) => era.get(`flag:${id}`) || 0;
const added = () => (era.getAddedCharacters ? era.getAddedCharacters() : []);

// ── 图鉴点亮（钩子一行接入） ──────────────────────────────

/** 将异闻勇者键（如 ee:mordred）规范化为单段子键（mordred），避免引擎四段键静默失效 */
function normalize_ee_hero_slug(key) {
  return String(key || '')
    .trim()
    .replace(/^ee:/, '')
    .replace(/:/g, '_');
}

/** 异闻勇者图鉴：两档状态（1=已遭遇·浅亮，2=已收编·金标满亮；单调递增） */
function codex_report_ee_hero(key, level = 1) {
  try {
    const slug = normalize_ee_hero_slug(key);
    if (!slug) return;
    const cur = Number(g(`ee_hero:${slug}`) || 0);
    const next = Math.max(cur, Number(level) || 1);
    if (next > cur) {
      gset(`ee_hero:${slug}`, next);
    }
  } catch (_) {
    /* 增益层 */
    log_caught_error('system/achievement-bus:codex_report_ee_hero', _);
  }
}

function ee_hero_state(key) {
  const slug = normalize_ee_hero_slug(key);
  if (!slug) return 0;
  return Number(g(`ee_hero:${slug}`) || 0);
}

/** 从角色实例扫描异闻勇者标签（cstr:cid:95）：侵攻中=1（已遭遇），非侵攻在队/俘获=2（已收编） */
function codex_report_ee_hero_from_chara(cid) {
  try {
    if (cid <= 0) return;
    const key = era.get(`cstr:${cid}:95`);
    if (typeof key === 'string' && key.startsWith('ee:')) {
      const state = Number(era.get(`cflag:${cid}:1`) || 0);
      codex_report_ee_hero(key, state === 2 ? 1 : 2);
    }
  } catch (_) {
    /* 增益层 */
    log_caught_error('system/achievement-bus:codex_report_ee_hero_from_chara', _);
  }
}

/** 名鉴：角色入队时点亮（同步扫描异闻勇者收编状态） */
function codex_report_chara(cid) {
  try {
    if (ROSTER.includes(cid) && !g(`codex:${cid}`)) {
      gset(`codex:${cid}`, 1);
    }
    codex_report_ee_hero_from_chara(cid);
  } catch (_) {
    /* 增益层 */
    log_caught_error('system/achievement-bus:codex_report_chara', _);
  }
}

/** 指令图鉴：指令首次成功执行 */
function codex_report_cmd(cmd_id) {
  try {
    if (DECLARED_TRAIN_IDS.includes(cmd_id) && !g(`cmd:${cmd_id}`)) {
      gset(`cmd:${cmd_id}`, 1);
    }
  } catch (_) {
    /* 增益层 */
    log_caught_error('system/achievement-bus:codex_report_cmd', _);
  }
}

/** 结局图鉴：END 演出时点亮（键见 ENDS 与 BOSS_ENDS 表） */
function codex_report_end(key) {
  try {
    if ((ENDS[key] || (BOSS_ENDS && BOSS_ENDS[key])) && !g(`end:${key}`)) {
      gset(`end:${key}`, 1);
    }
  } catch (_) {
    /* 增益层 */
    log_caught_error('system/achievement-bus:codex_report_end', _);
  }
}

/** 魔物图鉴：召唤/入库时点亮 */
function codex_report_mon(mon_id) {
  try {
    if (mon_id >= 100 && mon_id < 200 && !g(`mon:${mon_id}`)) {
      gset(`mon:${mon_id}`, 1);
    }
  } catch (_) {
    /* 增益层 */
    log_caught_error('system/achievement-bus:codex_report_mon', _);
  }
}

/** 素质图鉴：该角色身上当前出现的素质全部点亮（「见过」口径——二期拍板的
 *  授予记忆实现：每日扫场 + 三个离队保险点，当天来当天走也不漏）。 */
function codex_report_talents(cid) {
  try {
    if (cid < 0) return; // 0 号魔王也计入素质图鉴（造型王等魔王素质）
    for (let id = 0; id < 500; id += 1) {
      if (era.get(`talent:${cid}:${id}`)) {
        gset(`tal:${id}`, 1);
      }
    }
    for (const id of EXTRA_TALENT_IDS) {
      if (era.get(`talent:${cid}:${id}`)) {
        gset(`tal:${id}`, 1);
      }
    }
    // 爱慕/淫乱达成点亮（专属角色实绩用；跨周目）
    if (era.get(`talent:${cid}:85`)) {
      gset(`love:${cid}`, 1);
    }
    if (era.get(`talent:${cid}:76`)) {
      gset(`lust:${cid}`, 1);
    }
  } catch (_) {
    /* 增益层 */
    log_caught_error('system/achievement-bus:codex_report_talents', _);
  }
}


/** 远征首领二阶真名解放图鉴点亮（stage 1..10） */
function codex_report_boss_awaken(stage) {
  try {
    const s = Number(stage) || 0;
    if (s >= 1 && s <= 10 && !g(`boss_awaken:${s}`)) {
      gset(`boss_awaken:${s}`, 1);
    }
  } catch (_) {
    log_caught_error('system/achievement-bus:codex_report_boss_awaken', _);
  }
}

/** 跨界域多人日常羁绊剧场点亮（bond_id 1..12） */
function codex_report_bond(bond_id) {
  try {
    const b = Number(bond_id) || 0;
    if (b >= 1 && b <= 12 && !g(`bond_seen:${b}`)) {
      gset(`bond_seen:${b}`, 1);
    }
  } catch (_) {
    log_caught_error('system/achievement-bus:codex_report_bond', _);
  }
}

// 新档按子代实例归档，重名、改名或复用编号都不改变归属。旧键只兼容读取。
function dynasty_key(entry) {
  const loop = entry.loop || 1;
  if (entry.identity) return `${loop}_person_${entry.identity}`;
  return entry.key || `${loop}_${entry.cid || 0}_${entry.name}`;
}

/** 历代魔裔王女族谱铭刻（跨周目持久保存） */
function codex_report_dynasty(entry) {
  try {
    if (!entry || !entry.name || entry.pending) return;
    ensure_bucket('dynasty');
    const key = dynasty_key(entry);
    const curBucket = era.get('global:dynasty');
    const old = curBucket?.[key];
    if (old && (!entry.identity || old.identity !== entry.identity ||
      old.mother_identity !== entry.mother_identity)) return;
    const rec = {
      identity: entry.identity || '',
      mother_identity: entry.mother_identity || '',
      cid: entry.cid || 0,
      name: String(entry.name),
      mother_id: entry.mother_id || 0,
      mother_name: String(entry.mother_name || '未知生母'),
      lineage_title: String(entry.lineage_title || '魔界皇女'),
      path_name: String(entry.path_name || '未册封'),
      loop: Number(entry.loop || (flag(551) + 1)),
      co_train: Number(entry.co_train || 0),
    };
    const nextBucket = curBucket && typeof curBucket === 'object' ? { ...curBucket } : {};
    nextBucket[key] = rec;
    era.set('global:dynasty', nextBucket);
    era.set(`global:dynasty:${key}`, rec);
  } catch (_) {
    log_caught_error('system/achievement-bus:codex_report_dynasty', _);
  }
}

function is_boss_awaken_lit(stage) {
  return Boolean(g(`boss_awaken:${stage}`));
}

function is_bond_seen(bond_id) {
  return Boolean(g(`bond_seen:${bond_id}`));
}

function get_dynasty_records() {
  try {
    ensure_bucket('dynasty');
    const bucket = era.get('global:dynasty');
    if (!bucket || typeof bucket !== 'object') return [];
    return Object.values(bucket).filter((x) => x && typeof x === 'object' && x.name);
  } catch (_) {
    return [];
  }
}

// ── 累计计数器维护（钩子一行接入） ────────────────────────

/** 卖出结算：次数 / 累计额 / 最高价（flag 550/552/554） */
function counter_report_sale(price) {
  try {
    era.set('flag:550', flag(550) + 1);
    era.add('flag:552', price);
    if (price > flag(554)) era.set('flag:554', price);
  } catch (_) {
    /* 增益层 */
    log_caught_error('system/achievement-bus:counter_report_sale', _);
  }
}

/** 实验室服务成交：flag 553 */
function counter_report_labo() {
  try {
    era.set('flag:553', flag(553) + 1);
  } catch (_) {
    /* 增益层 */
    log_caught_error('system/achievement-bus:counter_report_labo', _);
  }
}

/** 商店街税金：记最高单日（flag 555） */
function counter_report_tax(amount) {
  try {
    if (amount > flag(555)) era.set('flag:555', amount);
  } catch (_) {
    /* 增益层 */
    log_caught_error('system/achievement-bus:counter_report_tax', _);
  }
}

/** 周目数：NG+ 的 reset_run_progress 里 +1（flag 551） */
function counter_report_newloop() {
  try {
    era.set('flag:551', flag(551) + 1);
  } catch (_) {
    /* 增益层 */
    log_caught_error('system/achievement-bus:counter_report_newloop', _);
  }
}

/** 打倒勇者（迎击与地下城捕获共口）：持久化累计至 global:total_wins */
function counter_report_win(count = 1) {
  try {
    const inc = Number(count) || 0;
    if (inc <= 0) return;
    gset('total_wins', g('total_wins') + inc);
  } catch (_) {
    /* 增益层 */
    log_caught_error('system/achievement-bus:counter_report_win', _);
  }
}

/** 悬赏完成：跨周目持久累计至 global:total_quests（不随二周目告示板重置归零） */
function counter_report_quest(runDone = 0) {
  try {
    const next = Math.max(g('total_quests') + 1, Number(runDone) || 0);
    gset('total_quests', next);
  } catch (_) {
    /* 增益层 */
    log_caught_error('system/achievement-bus:counter_report_quest', _);
  }
}

// ── 判定表（每日批量 + 开页重算共用） ──────────────────────

const fac_count = () => {
  let n = 0;
  for (let f = 350; f < 359; f += 1) if (flag(f)) n += 1;
  return n;
};
const sum_train = () => {
  let s = 0;
  for (const cid of added()) if (cid > 0) s += era.get(`cflag:${cid}:10`) || 0;
  return Math.max(s, g('total_trains'));
};
const sum_wins = () => {
  let s = 0;
  for (const cid of added()) if (cid > 0) s += era.get(`cflag:${cid}:505`) || 0;
  const legacyFloor = exec_count() + flag(550);
  return Math.max(s, g('total_wins'), legacyFloor);
};
const quest_done_count = () => Math.max(flag(505), g('total_quests'));
/** 快乐刻印满级（Lv3，刻印系统上限）的人数 */
const count_joy3 = () => {
  let n = 0;
  for (const cid of added()) {
    if (cid > 0 && (era.get(`mark:${cid}:1`) || 0) >= 3) n += 1;
  }
  return n;
};
const codex_lit = () => ROSTER.filter((cid) => g(`codex:${cid}`)).length;
const cmd_lit = () => DECLARED_TRAIN_IDS.filter((id) => g(`cmd:${id}`)).length;
const ends_lit = () => Object.keys(ENDS).filter((k) => g(`end:${k}`)).length;
const tals_lit = () => {
  let n = 0;
  for (let id = 0; id < 500; id += 1) {
    if (g(`tal:${id}`)) n += 1;
  }
  for (const id of EXTRA_TALENT_IDS) {
    if (g(`tal:${id}`)) n += 1;
  }
  return n;
};
const mon_lit = () => {
  let n = 0;
  for (let m = 100; m < 200; m += 1) {
    if (g(`mon:${m}`)) n += 1;
  }
  return n;
};
const get_ee_roster = () => require('#/data/orange-easter-egg-roster').ORANGE_EASTER_EGG_ROSTER;
const ee_hero_seen = () => get_ee_roster().filter((tpl) => ee_hero_state(tpl.key) >= 1).length;
const ee_hero_recruited = () => get_ee_roster().filter((tpl) => ee_hero_state(tpl.key) >= 2).length;
const ee_hero_total = () => get_ee_roster().length;
const mon_total = () => {
  const { MONSTER_DATABASE } = require('#/data/monster-database');
  const ids = new Set(Object.keys(MONSTER_DATABASE).map(Number).filter((id) => id >= 100 && id < 200));
  ids.add(190);
  return ids.size;
};
const exec_count = () => {
  try {
    return era.get('flag:80') || 0;
  } catch (_) {
    log_caught_error('system/achievement-bus:exec_count', _);
    return 0;
  }
};

const CHECKS = {
  first_train: () => sum_train() >= 1,
  first_love: () => added().some((c) => c > 0 && (era.get(`talent:${c}:85`) || 0) === 1),
  first_lust: () => added().some((c) => c > 0 && (era.get(`talent:${c}:76`) || 0) === 1),
  first_facility: () => fac_count() >= 1,
  first_sale: () => flag(550) >= 1,
  first_execute: () => exec_count() >= 1,
  all_realms: () =>
    (era_flag.human_realm_fallen || 0) >= 1 &&
    (era_flag.elf_realm_conquered || 0) >= 1 &&
    (era_flag.dragon_realm_conquered || 0) >= 1 &&
    (era_flag.heaven_conquered || 0) >= 1,
  heaven_final_done,
  end_garde_love: () => g('end:garde_love') === 1,
  end_garde_lust: () => g('end:garde_lust') === 1,
  loop_2: () => flag(551) >= 1, // 计数器从 0 起，NG+ 落地即 +1（启动二周目 = 1）
  first_quest: () => quest_done_count() >= 1,
  train_500: () => sum_train() >= 100,
  win_100: () => sum_wins() >= 100,
  execute_50: () => exec_count() >= 50,
  sale_million: () => flag(552) >= 1000000,
  quest_graduate: () => quest_done_count() >= 50,
  prestige_150: () => (era_exflag.prestige || 0) >= 150,
  facility_all: () => fac_count() >= 9,
  labo_10: () => flag(553) >= 10,
  museum_20: () =>
    Boolean(era.get('talent:0:329')) ||
    ((era.get('flag:84') || 0) >= 20 && (era_flag.day_count || 0) < 60),
  loop_3: () => flag(551) >= 2, // 进入第三周目 = 第二次 NG+
  joy3_x5: () => count_joy3() >= 5,
  abl_all_8: () =>
    added().some(
      (c) =>
        c > 0 &&
        [10, 11, 12, 16].every((a) => (era.get(`abl:${c}:${a}`) || 0) >= 8),
    ),
  monster_999: () => {
    let s = 0;
    for (let m = 100; m < 200; m += 1) s += era.get(`item:${m}`) || 0;
    return s >= 999;
  },
  codex_70: () => codex_lit() >= Math.ceil(ROSTER.length * 0.7),
  sale_50k: () => flag(554) >= 50000,
  money_500k: () => (era_flag.money || 0) >= 500000,
  train_one_100: () =>
    added().some((c) => c > 0 && (era.get(`cflag:${c}:10`) || 0) >= 30),
  prestige_200: () => (era_exflag.prestige || 0) >= 200,
  // 【审计 2026-10-24】目录 cond 是 tax_2000（门槛 5000→2000 那次改了
  //   描述没改判定键），旧 tax_5000 键查不到、实绩永远不判。补上正确键。
  tax_2000: () => flag(555) >= 2000,
  ends_all: () => ends_lit() >= Object.keys(ENDS).length,
  cmds_all: () => cmd_lit() >= DECLARED_TRAIN_IDS.length,
  codex_all: () => codex_lit() >= ROSTER.length,
  joy3_x10: () => count_joy3() >= 10,
  train_2000: () => sum_train() >= 300,
  tals_280: () => tals_lit() >= TALS_TARGET,
  dragon_regalia_set: () => {
    if (((era.get('exflag:9030') || 0) & (1 << 8)) !== 0) {
      return true;
    }
    const has_equip = (item_id, slots) => {
      if ((era.get(`item:${item_id}`) || 0) > 0) return true;
      const target_eq = item_id - 300;
      for (const cid of added()) {
        for (const slot of slots) {
          const raw = era.get(`cflag:${cid}:${slot}`) || 0;
          if (raw > 0 && raw % 1000 === target_eq) {
            return true;
          }
        }
      }
      return false;
    };
    return (
      has_equip(376, [550]) &&
      has_equip(386, [553]) &&
      has_equip(321, [551, 552]) &&
      has_equip(322, [551, 552])
    );
  },
};
// 专属角色爱慕/淫乱实绩的判定（catalog 37-50 逐条注入）
for (const entry of ACHIEVEMENTS) {
  const m = /^(love|lust)_(\d+)$/.exec(entry.cond);
  if (m) {
    CHECKS[entry.cond] = () => g(`${m[1]}:${m[2]}`) === 1;
  }
}

// ── 发放与批量判定 ─────────────────────────────────────────

/** 是否已达成 */
function achieved(id) {
  return g(`ach:${id}`) === 1;
}

/** 发放一条（幂等；打印一行回执并显式落 global） */
async function achieve(id) {
  try {
    if (achieved(id)) return false;
    const entry = ACHIEVEMENTS[id];
    if (!entry) return false;
    gset(`ach:${id}`, 1);
    gset(`achday:${id}`, era_flag.day_count || 0);
    const jade = TIER_JADE[entry.tier] || 0;
    gset('medal', g('medal') + jade);
    const extras = [];
    const r = entry.reward || {};
    if (r.money) {
      era_flag.money += r.money;
      era_exflag.legit_money += r.money;
      extras.push(`${r.money} 金`);
    }
    if (r.prestige) {
      era_exflag.prestige += r.prestige;
      extras.push(`威望 +${r.prestige}`);
    }
    era.print(
      `【功勋录/${TIER_NAME[entry.tier]}】「${entry.title}」达成——魔玉 +${jade}` +
        (extras.length ? `，${extras.join('，')}` : ''),
    );
    await era.saveGlobal();
    return true;
  } catch (_) {
    return false; /* 增益层 */
  }
}

/**
 * 批量判定（每日结算尾 + 实绩页打开时各跑一遍）。返回本次新达成的条数。
 */
async function check_achievements() {
  ensure_all_buckets(); // 引擎三段键需桶先存在（见 BUCKETS 注释）
  // 先扫场点名鉴：当前在队的名册角色全部点亮（钩子只兜「当天进当天出」）
  for (const cid of added()) {
    codex_report_chara(cid);
    codex_report_talents(cid);
  }
  // 老档魔物库存回填：已有库存的 100-199 魔物直接点亮图鉴
  for (let m = 100; m < 200; m += 1) {
    if ((era.get(`item:${m}`) || 0) > 0) {
      codex_report_mon(m);
    }
  }
  if (
    era.get('global:crazylord_truly_beaten') ||
    (era.get('flag:2815') || 0) >= 10 ||
    (era.get('flag:225') || 0) >= 1
  ) {
    codex_report_chara(36);
  }
  const syncedWins = sum_wins();
  if (syncedWins > g('total_wins')) gset('total_wins', syncedWins);
  const syncedQuests = quest_done_count();
  if (syncedQuests > g('total_quests')) gset('total_quests', syncedQuests);
  let granted = 0;
  for (const entry of ACHIEVEMENTS) {
    if (achieved(entry.id)) continue;
    const check = CHECKS[entry.cond];
    if (check && check()) {
      if (await achieve(entry.id)) granted += 1;
    }
  }
  // 图鉴点亮类不逐次落盘：每日判定尾统一 saveGlobal 一次
  try {
    await era.saveGlobal();
  } catch (_) {
    /* 增益层 */
    log_caught_error('system/achievement-bus:check_achievements', _);
  }
  return granted;
}

// v1.5.1 及以前的对账快照，不随以后新增成就或商店调价而变化。
const LEGACY_JADE_TIERS = [[0, 11, 1], [12, 21, 2], [22, 30, 3], [31, 36, 5], [37, 60, 1], [61, 61, 3]];
const LEGACY_BUYOUTS = {
  vip: 3, regulars: 4, heroes: 6, golden: 6, era: 8, patron: 10, unleash: 15,
  blackmarket: 6, scholar: 8, maso: 4, nymph: 4, anal: 4, milk: 4, lewd: 6, beloved: 6,
};

function legacy_jade_statement(balance, receipts) {
  let achievements = 0;
  for (const [first, last, value] of LEGACY_JADE_TIERS) {
    for (let id = first; id <= last; id++) {
      if (achieved(id)) achievements += value;
    }
  }
  let buyouts = 0;
  for (const [key, price] of Object.entries(LEGACY_BUYOUTS)) {
    // 已买断但暂停仍算已支付；不把它当作需要退还的一次性消费。
    if (g('merit_own:' + key)) buyouts += price;
  }
  const endings = Object.values(receipts).reduce((sum, r) => sum + old_settlement_amount(r), 0);
  const refund = Math.max(0, achievements + endings - buyouts - balance);
  return { balance, achievements, endings, buyouts, refund };
}

// 读普通档、从 98 直接继承、天界终章共用。只核算有记录的收入，不按周目次数猜消费。
// 全局补偿仅一次；旧天界结算档另按原周目 ID 补发，两者与余额一同保存。
async function reconcile_legacy_jade({ finale = false } = {}) {
  const marker = g('jade_budget_v1');
  const heaven = confirmed_heaven_run();
  if (finale && !heaven) throw Error('天界结算缺少有效周目标识');
  if (marker && !heaven && !finale) return '';
  const before = g('medal');
  const receipts = g('ending_jade');
  if (!Number.isSafeInteger(before) || before < 0 ||
      (receipts && (typeof receipts !== 'object' || Array.isArray(receipts)))) {
    throw Error('魔玉余额或结算收据异常，未改写');
  }
  const statement = marker ? null : legacy_jade_statement(before, receipts || {});
  const refund = statement?.refund || 0;
  const notices = [];
  try {
    if (statement) gset('jade_budget_v1', statement);
    if (refund) {
      gset('medal', before + refund);
      notices.push(`【旧档补偿】返还历次轮回预算差额 ${refund} 枚魔玉（仅一次）。`);
    }
    const awarded = heaven && grant_jade_once(HEAVEN_JADE, amount => {
      if (!jade_add(amount)) throw Error('天界保底入账失败');
      notices.push(`【天界终章】魔玉 +${amount} 枚，本周目结局保底合计 ${HEAVEN_JADE} 枚。`);
      return true;
    });
    if (finale && !awarded) notices.push('本周目的天界保底已结算，不再重复领取。');
    if ((statement || awarded || finale) && await era.saveGlobal() === false) {
      throw Error('魔玉结算未能写入全局存档');
    }
  } catch (error) {
    gset('medal', before);
    gset('ending_jade', receipts);
    gset('jade_budget_v1', marker);
    throw error;
  }
  return notices.join(' ');
}

/** 加魔玉（功勋商店退款等罕见路径；模板键与 g/gset 同源） */
function jade_add(n) {
  try {
    gset('medal', g('medal') + n);
    return true;
  } catch (_) {
    return false;
  }
}

function spend_jade(n) {
  try {
    if (g('medal') < n) {
      return false;
    }
    gset('medal', g('medal') - n);
    return true;
  } catch (_) {
    return false; /* 增益层 */
  }
}

// ── P3 墙页与商店用的查询 ──────────────────────────────────

module.exports = {
  ensure_all_buckets,
  ACHIEVEMENTS,
  ROSTER,
  ENDS,
  BOSS_ENDS,
  TALS_TARGET, // 实绩墙页眉用（目录里素质图鉴的目标值）
  TIER_JADE,
  TIER_NAME,
  achieved,
  achieve,
  check_achievements,
  codex_report_chara,
  codex_report_cmd,
  codex_report_end,
  codex_report_boss_awaken,
  codex_report_bond,
  codex_report_dynasty,
  dynasty_key,
  is_boss_awaken_lit,
  is_bond_seen,
  get_dynasty_records,
  codex_report_mon,
  codex_report_talents,
  codex_report_ee_hero,
  codex_report_ee_hero_from_chara,
  normalize_ee_hero_slug,
  ee_hero_state,
  is_codex_lit: (cid) => Boolean(g(`codex:${cid}`)),
  is_cmd_lit: (id) => Boolean(g(`cmd:${id}`)),
  is_end_lit: (key) => Boolean(g(`end:${key}`)),
  is_mon_lit: (id) => Boolean(g(`mon:${id}`)),
  is_tal_lit: (id) => Boolean(g(`tal:${id}`)),
  is_love_lit: (cid) => Boolean(g(`love:${cid}`)),
  is_lust_lit: (cid) => Boolean(g(`lust:${cid}`)),
  ach_day: (id) => Number(g(`achday:${id}`) || 0),
  counter_report_sale,
  counter_report_labo,
  counter_report_tax,
  counter_report_newloop,
  counter_report_win,
  counter_report_quest,
  counts: {
    codex_lit,
    cmd_lit,
    ends_lit,
    tals_lit,
    mon_lit,
    mon_total,
    ee_hero_seen,
    ee_hero_recruited,
    ee_hero_total,
    cmd_total: () => DECLARED_TRAIN_IDS.length,
    sum_wins,
    quest_done_count,
  },
  jade: () => g('medal'),
  reconcile_legacy_jade,
  jade_add,
  spend_jade,
};

register_handler('ach:check', check_achievements);
register_handler('ach:counter_tax', counter_report_tax);
register_handler('ach:counter_win', counter_report_win);
register_handler('ach:counter_quest', counter_report_quest);
register_handler('ach:codex_mon', codex_report_mon);
register_handler('ach:codex_end', codex_report_end);
register_handler('ach:codex_boss_awaken', codex_report_boss_awaken);
register_handler('ach:codex_bond', codex_report_bond);
register_handler('ach:codex_dynasty', codex_report_dynasty);
register_handler('ach:codex_chara', codex_report_chara);
register_handler('ach:codex_talents', codex_report_talents);
register_handler('ach:codex_ee_hero', codex_report_ee_hero);
