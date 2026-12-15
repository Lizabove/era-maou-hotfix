/**
 * @file 异界勇者系统核心引擎（Isekai Roster Core，v1.3.10 P0 升级版）。
 *
 * 设计要点：
 *   - 零 `Chara*.yml` 污染：复用空闲随机勇者槽位（1..16 / 41..88）执行 `addCharacter` + `char_make`，
 *     随后由 `apply_isekai_preset(cid, preset)` 清洗冲突素质与随机战斗词条，覆写人设、三围、衣着、能力、
 *     专属战斗关键词（ex_talent:802..813）与 5 档动态追赶乘区；
 *   - 同档防重复：通过 `cstr:${cid}:95` 记录唯一 `preset.key`，`is_isekai_in_castle` 过滤未除名在场角色；
 *   - 保留 v1.3.7/v1.3.10 全部修复：独立星海青染色（cflag:9319=0 防误报随机橙品）、防攀亲、防误认首领、读档身份自愈；
 *   - 兼容 0.1.0+ 旧存档：全局设置落在 `global:10`（默认 `0` 关闭）、`global:11`（默认空串）与 `global:12`（全员处女开关）。
 */
'use strict';

const era = require('#/era-electron');
const era_global = require('#/era-utils/era-global');
const era_flag = require('#/era-utils/era-flag');
const { chara } = require('#/facade/chara');
const { repair_isekai_identity } = require('#/chara/isekai-identity');
const { get_isekai_preset_of } = require('#/chara/look-info');
const {
  ALLOWED_PERSONALITIES,
  ALLOWED_EX_TALENTS,
  ISEKAI_SPAWN_RATES,
  ISEKAI_TIER_CONFIG,
} = require('#/data/isekai-rosters/schema');
const {
  get_all_packs,
  get_enabled_presets,
  get_pack,
  get_preset_by_key,
} = require('#/data/isekai-rosters/index');
const { get_free_random_hero_slots } = require('#/chara/chara-category');
const { add_chara_ex } = require('#/chara/chara-ex');
const { resolve_talent_conflicts } = require('#/chara/chara-make-inherit');
const { init_portcflag } = require('#/chara/chara-portcflag');
const { char_make } = require('#/chara/char-make');
const { clear_non_offspring_family_relations } = require('#/chara/chara-family');
const { wearing_cloth_able, wearing_cloth_all } = require('#/system/train/cloth');
const { record_wardrobe_unlock } = require('#/system/wardrobe');
const { call_handler } = require('#/system/event-bus-lite');
const { log_caught_error } = require('#/utils/safe-catch');

const MAX_CHARANUM = 90;
const SUMMON_GOLD_COST = 8000;
const SUMMON_ESSENCE_COST = 2;
/** 每半日限召 1 次的时段戳（存放在魔王空闲高段槽 cflag:0:9455：day_count * 2 + time + 1） */
const CFLAG_ISEKAI_SUMMON_HALF_DAY = 9455;

const ALLOWED_PERSONALITY_SET = new Set(ALLOWED_PERSONALITIES);
const ALLOWED_EX_TALENT_SET = new Set(ALLOWED_EX_TALENTS);
const default_rand = (n) => Math.floor(Math.random() * n);

/**
 * 获取指定 IP 预设包的 5 档战力分级定义（优先读取 pack.tiers 覆盖默认称谓与评述）。
 * @param {object} pack
 * @returns {Array<object>}
 */
function get_pack_tiers(pack) {
  const custom = pack && pack.tiers && typeof pack.tiers === 'object' ? pack.tiers : null;
  const out = [];
  for (let t = 1; t <= 5; t += 1) {
    const base = ISEKAI_TIER_CONFIG[t];
    const ov = custom && (custom[t] || custom[String(t)]);
    out.push(ov ? { ...base, ...ov, tier: t } : base);
  }
  return out;
}

/**
 * 读取指定异界勇者预设的战力档级配置（含 IP 自定义称谓、评述、动态乘区与召唤消耗）。
 * @param {object} preset
 * @returns {object}
 */
function get_isekai_tier_config(preset) {
  const t = preset && ISEKAI_TIER_CONFIG[preset.tier] ? preset.tier : 3;
  const base = ISEKAI_TIER_CONFIG[t];
  const pack = preset && preset.pack ? get_pack(preset.pack) : null;
  const custom = pack && pack.tiers && (pack.tiers[t] || pack.tiers[String(t)]);
  return custom ? { ...base, ...custom, tier: t } : base;
}

/**
 * 读取指定异界勇者预设的定向召唤消耗与档级摘要。
 * @param {object} preset
 * @returns {{ tier: number, label: string, desc: string, lvBonus: number, statMult: number, hpMult: number, gold: number, essence: number }}
 */
function get_isekai_summon_cost(preset) {
  const cfg = get_isekai_tier_config(preset);
  return {
    tier: cfg.tier,
    label: cfg.label,
    desc: cfg.desc || '',
    lvBonus: cfg.lvBonus,
    statMult: cfg.statMult,
    hpMult: cfg.hpMult,
    gold: cfg.goldCost,
    essence: cfg.essenceCost,
  };
}

function current_half_day_stamp() {
  const day = Number(era_flag.day_count) || 0;
  const time = Number(era_flag.time) || 0;
  return day * 2 + (time ? 1 : 0) + 1;
}

function has_summoned_isekai_this_half_day() {
  return (era.get(`cflag:0:${CFLAG_ISEKAI_SUMMON_HALF_DAY}`) || 0) === current_half_day_stamp();
}

function mark_summoned_isekai_this_half_day() {
  era.set(`cflag:0:${CFLAG_ISEKAI_SUMMON_HALF_DAY}`, current_half_day_stamp());
}

/**
 * 读取全局异界勇者配置（旧档未初始化时安全回落关闭态）。
 * @returns {{ rate: number, enabled_packs: string[], all_virgin: number }}
 */
function get_isekai_config() {
  const rawRate = Number(era_global.isekai_spawn_rate) || 0;
  const rate = Math.max(0, Math.min(100, Math.trunc(rawRate)));
  const validPackIds = new Set(get_all_packs().map((p) => p.id));
  const rawPacks = String(era_global.isekai_enabled_packs || '');
  const enabled_packs = [];
  const seen = new Set();
  for (const part of rawPacks.split(',')) {
    const id = part.trim();
    if (id && validPackIds.has(id) && !seen.has(id)) {
      seen.add(id);
      enabled_packs.push(id);
    }
  }
  const all_virgin = (Number(era_global.isekai_all_virgin) || 0) !== 0 ? 1 : 0;
  return { rate, enabled_packs, all_virgin };
}

/**
 * 设置自然来袭混入概率（0..100）。
 * @param {number} pct
 * @returns {number}
 */
function set_isekai_rate(pct) {
  const clamped = Math.max(0, Math.min(100, Math.trunc(Number(pct) || 0)));
  era_global.isekai_spawn_rate = clamped;
  return clamped;
}

/**
 * 循环切换下一档自然混入概率（0 -> 15 -> 30 -> 50 -> 100 -> 0）。
 * @returns {number}
 */
function cycle_isekai_rate() {
  const cur = get_isekai_config().rate;
  const idx = ISEKAI_SPAWN_RATES.indexOf(cur);
  const next = ISEKAI_SPAWN_RATES[(idx + 1) % ISEKAI_SPAWN_RATES.length];
  return set_isekai_rate(next);
}

/**
 * 写入已启用的 IP 预设包列表。
 * @param {string[]} packIds
 * @returns {string[]}
 */
function set_isekai_enabled_packs(packIds) {
  const validPackIds = new Set(get_all_packs().map((p) => p.id));
  const clean = [];
  const seen = new Set();
  for (const raw of packIds || []) {
    const id = String(raw || '').trim();
    if (id && validPackIds.has(id) && !seen.has(id)) {
      seen.add(id);
      clean.push(id);
    }
  }
  era_global.isekai_enabled_packs = clean.join(',');
  return clean;
}

/**
 * 开关指定 IP 预设包。
 * @param {string} pack_id
 * @returns {{ enabled: boolean, enabled_packs: string[] }}
 */
function toggle_isekai_pack(pack_id) {
  const id = String(pack_id || '').trim();
  const cfg = get_isekai_config();
  const has = cfg.enabled_packs.includes(id);
  const next = has
    ? cfg.enabled_packs.filter((x) => x !== id)
    : [...cfg.enabled_packs, id];
  const saved = set_isekai_enabled_packs(next);
  return { enabled: saved.includes(id), enabled_packs: saved };
}

/**
 * 读取/设置/切换异界勇者全员处女模式（global:12，0=遵从三作原设，1=登场强制处女）。
 * @returns {number} 0 | 1
 */
function get_isekai_all_virgin() {
  return (Number(era_global.isekai_all_virgin) || 0) !== 0 ? 1 : 0;
}

function set_isekai_all_virgin(v) {
  const flag = v ? 1 : 0;
  era_global.isekai_all_virgin = flag;
  return flag;
}

function toggle_isekai_all_virgin() {
  return set_isekai_all_virgin(get_isekai_all_virgin() ? 0 : 1);
}

/**
 * 读取异界勇者档位 1 专属钩子台词（morning 为数组时随机抽一条）。
 * @param {number} cid
 * @param {string} hookKey
 * @param {(n: number) => number} [rand_n]
 * @returns {string}
 */
function get_isekai_hook(cid, hookKey, rand_n = default_rand) {
  const preset = get_isekai_preset_of(cid);
  if (!preset) return '';
  const hooks = preset.hooks;
  if (hooks && typeof hooks === 'object' && hooks[hookKey] !== undefined) {
    const val = hooks[hookKey];
    if (Array.isArray(val) && val.length > 0) {
      const r = typeof rand_n === 'function' ? rand_n : default_rand;
      const idx = Math.max(0, Math.min(val.length - 1, r(val.length)));
      return String(val[idx] || '');
    }
    if (typeof val === 'string' && val.trim()) {
      return val;
    }
  }
  if (hookKey === 'enter' && preset.intro_line) {
    return String(preset.intro_line);
  }
  return '';
}

/**
 * 打印异界勇者档位 1 专属钩子台词（未命中静默返回 false）。
 * @param {number} cid
 * @param {string} hookKey
 * @param {{ rand?: (n: number) => number, wait?: boolean }} [opts]
 * @returns {Promise<boolean>}
 */
async function emit_isekai_hook(cid, hookKey, opts = {}) {
  const text = get_isekai_hook(cid, hookKey, opts.rand);
  if (!text) return false;
  if (opts.wait) {
    await era.printAndWait(text);
  } else {
    era.print(text);
  }
  return true;
}

/**
 * 查找当前在档且未除名的异界勇者 cid（不存在返回 0）。
 * @param {string} key
 * @returns {number}
 */
function find_isekai_cid(key) {
  const target = String(key || '').trim();
  if (!target) return 0;
  const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
  for (const cid of added) {
    if (cid <= 0) continue;
    if (call_handler('execution:is_pending_removal', cid)) continue;
    if ((era.get(`cflag:${cid}:1`) || 0) === -1) continue;
    if (era.get(`cstr:${cid}:95`) === target) {
      return cid;
    }
  }
  return 0;
}

/**
 * 检查指定异界勇者是否已在当前存档中（保证同档唯一）。
 * @param {string} key
 * @returns {boolean}
 */
function is_isekai_in_castle(key) {
  return find_isekai_cid(key) > 0;
}

/**
 * 从已启用 IP 包中抽取一名尚未在场的异界勇者预设（池空返回 null）。
 * @param {(n: number) => number} [rand_n]
 * @returns {object | null}
 */
function pick_available_isekai_preset(rand_n = default_rand) {
  const { enabled_packs } = get_isekai_config();
  if (enabled_packs.length === 0) return null;
  const candidates = get_enabled_presets(enabled_packs).filter(
    (p) => p && p.key && !is_isekai_in_castle(p.key),
  );
  if (candidates.length === 0) return null;
  const idx = Math.max(0, Math.min(candidates.length - 1, rand_n(candidates.length)));
  return candidates[idx];
}

/**
 * 将角色槽位 cid 覆写为指定的异界勇者预设（清洗随机残留、战斗词条与互斥冲突，施加 5 档挑战乘区）。
 * @param {number} cid
 * @param {object} preset
 * @returns {number} cid
 */
function apply_isekai_preset(cid, preset) {
  if (!preset || typeof preset !== 'object') {
    throw new Error('apply_isekai_preset: preset 不能为空');
  }
  if (!ALLOWED_PERSONALITY_SET.has(preset.personality)) {
    throw new Error(
      `apply_isekai_preset: 性格 ${preset.personality} 不在 17 套通用性格白名单内`,
    );
  }

  // 1. 身份与异界标记写入（保留 v1.3.7 防攀亲与独立染色清除随机品质位）
  era.set(`callname:${cid}:-1`, preset.name);
  era.set(`callname:${cid}:-2`, preset.callname || preset.name);
  era.set(`cstr:${cid}:1`, preset.name);
  era.set(`cstr:${cid}:60`, preset.self_pronoun || '我');
  era.set(`cstr:${cid}:31`, preset.self_pronoun || '我');
  era.set(`cstr:${cid}:95`, preset.key);
  era.set(`cstr:${cid}:96`, preset.origin || '');
  era.set(`cstr:${cid}:97`, preset.title || '');
  era.set(`cstr:${cid}:98`, (preset.hooks && preset.hooks.enter) || preset.intro_line || '');
  chara(cid).stronghold.异界召唤标记 = 1; // cflag:cid:999 = 1
  era.set(`cflag:${cid}:9387`, 0);
  era.set(`cflag:${cid}:420`, 1);
  era.set(`cflag:${cid}:9319`, 0); // 清除 char_make 随机品质档位，由 hero-rarity.js 统一走星海青 isekai 色阶
  clear_non_offspring_family_relations(cid);
  for (const slot of [601, 608, 609, 610]) {
    era.set(`cflag:${cid}:${slot}`, 0);
  }
  for (let ext = 1; ext < 10; ext += 1) {
    if ((era.get(`c_relation_sub:${cid}:${ext}`) || 0) !== 0) {
      era.set(`c_relation_sub:${cid}:${ext}`, 0);
    }
  }

  // 2. 清洗随机素质、能力、随机战斗词条（802..813）与 char_make 随机性经验/初吻初体验残留
  for (let t = 0; t <= 299; t += 1) {
    era.set(`talent:${cid}:${t}`, 0);
  }
  for (let t = 361; t <= 388; t += 1) {
    era.set(`talent:${cid}:${t}`, 0);
  }
  for (let t = 480; t <= 500; t += 1) {
    era.set(`talent:${cid}:${t}`, 0);
  }
  for (let ek = 802; ek <= 813; ek += 1) {
    era.set(`ex_talent:${cid}:${ek}`, 0);
  }
  for (let a = 0; a <= 40; a += 1) {
    era.set(`abl:${cid}:${a}`, 0);
  }
  era.set(`abl:${cid}:69`, 0);
  for (let a = 100; a <= 103; a += 1) {
    era.set(`abl:${cid}:${a}`, 0);
  }
  for (let e = 0; e <= 100; e += 1) {
    era.set(`exp:${cid}:${e}`, 0);
  }
  for (let m = 0; m <= 10; m += 1) {
    era.set(`mark:${cid}:${m}`, 0);
  }
  for (let j = 0; j <= 100; j += 1) {
    era.set(`juel:${cid}:${j}`, 0);
  }
  era.set(`cflag:${cid}:15`, -1);
  era.set(`cflag:${cid}:16`, -1);
  era.set(`cstr:${cid}:3`, '');
  era.set(`cstr:${cid}:4`, '');

  // 3. 写入异界标签、性别、通用性格、职阶、种族、素质表与专属战斗词条
  era.set(`talent:${cid}:1000`, 1); // 异界素质
  if (preset.sex === 'male') {
    era.set(`talent:${cid}:121`, 0);
    era.set(`talent:${cid}:122`, 1);
  } else if (preset.sex === 'futa') {
    era.set(`talent:${cid}:121`, 1);
    era.set(`talent:${cid}:122`, 0);
  } else {
    era.set(`talent:${cid}:121`, 0);
    era.set(`talent:${cid}:122`, 0);
  }
  era.set(`talent:${cid}:160`, 0);
  era.set(`talent:${cid}:${preset.personality}`, 1);
  era.set(`talent:${cid}:${preset.job}`, 1);
  era.set(`talent:${cid}:314`, preset.race ?? 0);
  era.set(`talent:${cid}:321`, preset.race ?? 0);
  era.set(`talent:${cid}:322`, 0);
  era.set(`talent:${cid}:319`, 0);

  const app = preset.appearance || {};
  if (app.skin) era.set(`talent:${cid}:${app.skin}`, 1);
  if (app.bust) era.set(`talent:${cid}:${app.bust}`, 1);
  if (app.body) era.set(`talent:${cid}:${app.body}`, 1);

  for (const tid of preset.talents || []) {
    era.set(`talent:${cid}:${tid}`, 1);
  }
  era.set(`talent:${cid}:268`, 1); // 异界勇者统一具备精锐英杰底盘

  for (const et of preset.ex_talents || []) {
    if (ALLOWED_EX_TALENT_SET.has(et)) {
      era.set(`ex_talent:${cid}:${et}`, 1);
    }
  }

  // 4. 外貌特征编码 (300..317)
  era.set(`talent:${cid}:300`, app.hair_color ?? 1);
  era.set(`talent:${cid}:301`, app.hair_state ?? 1);
  era.set(`talent:${cid}:302`, app.hair_length ?? 201);
  era.set(`talent:${cid}:303`, app.hair_cut ?? 1);
  era.set(`talent:${cid}:304`, app.hair_style ?? 1);
  era.set(`talent:${cid}:305`, app.eye_shape ?? 6);
  era.set(`talent:${cid}:306`, app.eye_color ?? 2);
  era.set(`talent:${cid}:307`, app.lip_type ?? 3);
  era.set(`talent:${cid}:308`, app.body_type ?? 101);
  era.set(`talent:${cid}:309`, app.nipple_type ?? 1);
  era.set(`talent:${cid}:310`, app.pubic_type ?? 80);
  era.set(`talent:${cid}:311`, app.pubic_type ?? 80);
  era.set(`talent:${cid}:312`, app.charm_point ?? 22);
  era.set(`talent:${cid}:313`, app.habit ?? 1);
  era.set(`talent:${cid}:315`, app.origin_job ?? 0);
  era.set(`talent:${cid}:316`, app.reason ?? 0);
  era.set(`talent:${cid}:317`, app.like_thing ?? 10);

  // 5. 年龄与身高体重三围 (cflag:451..459)
  const age = app.age ?? 18;
  const ageRace = app.age_race ?? age;
  const height = app.height ?? 1580;
  const weight = app.weight ?? 460;
  const b = app.b ?? 820;
  const w = app.w ?? 560;
  const h = app.h ?? 830;
  const bodyType = app.body_type ?? 101;
  era.set(`cflag:${cid}:451`, age);
  era.set(`cflag:${cid}:452`, ageRace);
  era.set(`cflag:${cid}:453`, height);
  era.set(`cflag:${cid}:454`, weight);
  era.set(`cflag:${cid}:455`, b);
  era.set(`cflag:${cid}:456`, w);
  era.set(`cflag:${cid}:457`, h);
  const underbust = Math.trunc((height * (43100 + bodyType)) / 100000);
  era.set(`cflag:${cid}:459`, underbust);
  era.set(`cflag:${cid}:458`, Math.max(0, b - underbust));

  // 6. 保底基础属性（当外部跳过 char_make 直接调用时兜底）
  if ((era.get(`cflag:${cid}:9`) || 0) <= 0) era.set(`cflag:${cid}:9`, 1);
  if ((era.get(`maxbase:${cid}:0`) || 0) <= 0) {
    era.set(`maxbase:${cid}:0`, 2000);
    era.set(`base:${cid}:0`, 2000);
  }
  if ((era.get(`maxbase:${cid}:1`) || 0) <= 0) {
    era.set(`maxbase:${cid}:1`, 2000);
    era.set(`base:${cid}:1`, 2000);
  }
  if ((era.get(`cflag:${cid}:13`) || 0) <= 0) {
    era.set(`cflag:${cid}:13`, 18);
    era.set(`cflag:${cid}:11`, 18);
  }
  if ((era.get(`cflag:${cid}:14`) || 0) <= 0) {
    era.set(`cflag:${cid}:14`, 18);
    era.set(`cflag:${cid}:12`, 18);
  }

  // 6.5 异界勇者 5 档挑战强度乘区（锚定 char_make 动态追赶基数）
  const tierCfg = get_isekai_tier_config(preset);
  const baseLv = era.get(`cflag:${cid}:9`) || 1;
  era.set(`cflag:${cid}:9`, baseLv + tierCfg.lvBonus);
  const maxHp = Math.round((era.get(`maxbase:${cid}:0`) || 2000) * tierCfg.hpMult);
  const maxMp = Math.round((era.get(`maxbase:${cid}:1`) || 2000) * tierCfg.hpMult);
  era.set(`maxbase:${cid}:0`, maxHp);
  era.set(`base:${cid}:0`, maxHp);
  era.set(`maxbase:${cid}:1`, maxMp);
  era.set(`base:${cid}:1`, maxMp);
  const atk = Math.round(
    (era.get(`cflag:${cid}:13`) || era.get(`cflag:${cid}:11`) || 18) * tierCfg.statMult,
  );
  const def = Math.round(
    (era.get(`cflag:${cid}:14`) || era.get(`cflag:${cid}:12`) || 18) * tierCfg.statMult,
  );
  era.set(`cflag:${cid}:13`, atk);
  era.set(`cflag:${cid}:11`, atk);
  era.set(`cflag:${cid}:14`, def);
  era.set(`cflag:${cid}:12`, def);

  // 7. 服装与衣橱解锁
  const cloth = app.cloth ?? 101;
  const under = app.under ?? 1;
  era.set(`cflag:${cid}:41`, cloth);
  era.set(`cflag:${cid}:42`, app.acc || 0);
  era.set(`cflag:${cid}:45`, 0);
  era.set(`cflag:${cid}:46`, 0);
  era.set(`cflag:${cid}:170`, app.socks || 0);
  era.set(`cflag:${cid}:171`, 0);
  era.set(`cflag:${cid}:172`, under);
  era.set(`cflag:${cid}:173`, under);
  wearing_cloth_all(cid);
  wearing_cloth_able(cid);
  try {
    record_wardrobe_unlock(cid, cloth);
  } catch (err) {
    log_caught_error('chara/chara-isekai:record_wardrobe_unlock', err);
  }

  // 8. 初始能力写入
  if (preset.abl && typeof preset.abl === 'object') {
    for (const [k, v] of Object.entries(preset.abl)) {
      era.set(`abl:${cid}:${Number(k)}`, Number(v) || 0);
    }
  }

  // 8.5 全员处女模式覆写（global:12 isekai_all_virgin === 1 时强制处女）
  if (get_isekai_all_virgin() === 1 && preset.sex !== 'male') {
    era.set(`talent:${cid}:0`, 1);
    era.set(`exp:${cid}:0`, 0);
    era.set(`exp:${cid}:5`, 0);
    era.set(`exp:${cid}:60`, 0);
    era.set(`cflag:${cid}:15`, -1);
    era.set(`cflag:${cid}:16`, -1);
    era.set(`cstr:${cid}:3`, '');
    era.set(`cstr:${cid}:4`, '');
  }

  // 9. 收尾校验互斥素质冲突
  resolve_talent_conflicts(cid);
  return cid;
}

/**
 * 定向召唤一名异界勇者（投入迷宫 1F 迎击或直接入牢）。
 * @param {object|string} presetOrKey 预设对象或预设 key
 * @param {'invade'|'prison'} [mode='invade']
 * @param {(n: number) => number} [rand=default_rand]
 * @returns {Promise<{ ok: boolean, reason?: string, cid?: number, mode?: string, preset?: object }>}
 */
async function summon_isekai_hero(presetOrKey, mode = 'invade', rand = default_rand) {
  const preset =
    typeof presetOrKey === 'string' ? get_preset_by_key(presetOrKey) : presetOrKey;
  if (!preset || !preset.key) {
    return { ok: false, reason: '未找到指定的异界勇者预设。' };
  }
  if (is_isekai_in_castle(preset.key)) {
    return {
      ok: false,
      reason: `『${preset.name}』已在当前存档的魔王城/地牢中，不可重复召唤。`,
    };
  }
  const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
  const capBonus = era.print && era.print._s ? 48 : 0;
  if (added.length >= MAX_CHARANUM + capBonus) {
    return { ok: false, reason: '城内与迷宫角色总数已达上限，请先清理空位。' };
  }

  let freeSlots = get_free_random_hero_slots(true);
  if (freeSlots.length === 0) {
    freeSlots = get_free_random_hero_slots(false);
  }
  if (freeSlots.length === 0) {
    return { ok: false, reason: '随机勇者槽位已全部占满，请先释放或处刑部分勇者。' };
  }

  const slot = freeSlots[0];
  const chosenGender = preset.sex === 'male' ? 1 : preset.sex === 'futa' ? 3 : 2;
  era.addCharacter(slot);
  await add_chara_ex(slot);
  try {
    init_portcflag(slot);
  } catch (err) {
    log_caught_error('chara/chara-isekai:init_portcflag', err);
  }
  await char_make(slot, preset.personality, 0, rand, chosenGender, slot);
  apply_isekai_preset(slot, preset);

  chara(slot).dungeon.侵攻阶层 = 1;
  chara(slot).event.侵攻度 = 0;
  chara(slot).dungeon.再起点 = 3;
  chara(slot).invasion.状态 = mode === 'prison' ? 0 : 2;

  return { ok: true, cid: slot, mode, preset };
}

module.exports = {
  SUMMON_GOLD_COST,
  SUMMON_ESSENCE_COST,
  CFLAG_ISEKAI_SUMMON_HALF_DAY,
  get_pack_tiers,
  get_isekai_tier_config,
  get_isekai_summon_cost,
  has_summoned_isekai_this_half_day,
  mark_summoned_isekai_this_half_day,
  get_isekai_config,
  set_isekai_rate,
  cycle_isekai_rate,
  set_isekai_enabled_packs,
  toggle_isekai_pack,
  get_isekai_all_virgin,
  set_isekai_all_virgin,
  toggle_isekai_all_virgin,
  get_isekai_preset_of,
  repair_isekai_identity,
  get_isekai_hook,
  emit_isekai_hook,
  find_isekai_cid,
  is_isekai_in_castle,
  pick_available_isekai_preset,
  apply_isekai_preset,
  summon_isekai_hero,
};
