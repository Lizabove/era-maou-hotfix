/**
 * @file 魔城领地·炼金工坊与魔导采集园（v0.6.4 新增，v0.6.5 平衡重调与全自动多炉化）。
 *
 * 设计溯源与 v0.6.5 改动口径：
 *   - 融合《炼金工房（Atelier）》系列的「炼金大釜品阶 / 炼金阵配方调合 / 调合熟练度与大成功特性 / 自动多炉量产」
 *     与《eraFL》的「领地采集设施建设 / 眷属主管驻扎协同 / 每日换日自动产出神秘道具与金币」；
 *   - 【v0.6.5 去上班化与数值收紧】：
 *     1. 废除每日手动点两下开炉（`[30]`），彻底改为**每日换日按大釜等级自动多炉炼成**：
 *        Lv.1 每日自动炼成 2 炉，Lv.2 翻倍为 4 炉，Lv.3~5 分别自动炼成 5 / 6 / 8 炉（熟练度每满 5 阶再 +1 炉），每炉均累计调合熟练度并产出对应批次道具与金币；
 *     2. 升级采集园当场赠送的素材与每日采集产量同步匹配多炉消耗（单炉消耗 1 份主辅素材，Lv.1 炼 2 炉耗 2 份，Lv.2 炼 4 炉耗 4 份）；
 *     3. 金币收益回调至原版的 1/20 ~ 1/10（随大釜与采集园等级稳步增长，开局 Lv.1 约日入 75~90 G，全满配 Lv.5 稳定在日入 ~1,000 G 左右，与月税 2,000 G 量纲严密对齐）；
 *     4. 修复露露姆（37）在默认 `[0]` 主管之外还能在候选列表中重复选择白嫖加成的漏洞，并排除外出打工/人彘角色担任主管。
 */

'use strict';

const era = require('#/era-electron');
const era_exflag = require('#/era-utils/era-exflag');
const era_flag = require('#/era-utils/era-flag');
const { chara } = require('#/facade/chara');
const { ptj_dispatch_state } = require('#/system/bank-ptj');
const { COLORS, turnend_step_delay } = require('#/utils/text-style');
const { register_handler } = require('#/system/event-bus-lite');
const { log_caught_error } = require('#/utils/safe-catch');

const CFLAG_LURE_DOCTRINE = 9360;
const CFLAG_CORE_LV = 9361;
const CFLAG_SITE_HERB = 9362;
const CFLAG_SITE_MINE = 9363;
const CFLAG_SITE_ORCHARD = 9364;
const CFLAG_SITE_AETHER = 9365;
const CFLAG_ACTIVE_RECIPE = 9366;
const CFLAG_SUPERVISOR = 9367;
const CFLAG_MANUAL_COUNT = 9368;
const CFLAG_MASTERY_EXP = 9369;
const CFLAG_MAT_BASE = 9370;
const CFLAG_LAST_DAY_GOLD = 9376;
const CFLAG_GARDEN_WORKER = 9395;

const MANUAL_DAILY_LIMIT = 0;
const MAX_FACILITY_LV = 5;
const MAX_GARDEN_WORKERS = 4;

/** 六大炼金素材定义（v0.6.5 下调折现估值以匹配日入 ~1000G 终局曲线） */
const ALCHEMY_MATERIALS = [
  {
    idx: 0,
    cflag: 9370,
    name: '月光魔草',
    icon: 'herb',
    tier: 1,
    sell_price: 6,
    desc: '在魔界夜露下生长的银叶药草，富含基础生命与魔力触媒。',
  },
  {
    idx: 1,
    cflag: 9371,
    name: '催情花蜜',
    icon: 'nectar',
    tier: 1,
    sell_price: 8,
    desc: '梦魔花蕾分泌的甜腻蜜汁，调合媚药、秘药与丰饶种子的核心基底。',
  },
  {
    idx: 2,
    cflag: 9372,
    name: '深渊魔晶',
    icon: 'crystal',
    tier: 1,
    sell_price: 9,
    desc: '地脉深处凝结的高纯度魔力结晶，赫尔墨斯点金术与魔导机关的必需燃料。',
  },
  {
    idx: 3,
    cflag: 9373,
    name: '秘银矿簇',
    icon: 'mithril',
    tier: 2,
    sell_price: 12,
    desc: '具有极佳魔导延展性的银白矿簇，可用于锻造魔导指环与精密陷阱。',
  },
  {
    idx: 4,
    cflag: 9374,
    name: '黄金树液',
    icon: 'sap',
    tier: 2,
    sell_price: 18,
    desc: '妖精古树流淌的琥珀色灵液，蕴含纯粹的生命力与灵魂重塑能量。',
  },
  {
    idx: 5,
    cflag: 9375,
    name: '星辉以太核',
    icon: 'aether',
    tier: 3,
    sell_price: 25,
    desc: '星界裂隙析出的高维以太结晶，唯有高阶炼金术士方能驾驭的奇迹触媒。',
  },
];

/** 四大魔城领地采集设施定义（v0.6.5：岁币下调至 1/12~1/15，素材产量匹配自动多炉消耗） */
const GATHER_SITES = [
  {
    id: 1,
    cflag: CFLAG_SITE_HERB,
    name: '魔界药草温室',
    icon: 'garden_herb',
    base_cost: 600,
    passive_gold_per_lv: 30,
    desc: '培育月光魔草与梦魔花蕾的恒温魔导花房，每日稳定产出药草、花蜜与药材岁币。',
    yields: [
      { mat_idx: 0, base: 1, per_lv: 1.5 },
      { mat_idx: 1, base: 1, per_lv: 1.2 },
    ],
  },
  {
    id: 2,
    cflag: CFLAG_SITE_MINE,
    name: '深渊魔晶矿脉',
    icon: 'garden_mine',
    base_cost: 800,
    passive_gold_per_lv: 45,
    desc: '由哥布林矿工与炼金魔像日夜开采的地下晶脉，每日产出深渊魔晶、秘银矿簇与矿石岁币。',
    yields: [
      { mat_idx: 2, base: 1, per_lv: 1.5 },
      { mat_idx: 3, base: 0.5, per_lv: 1.2 },
    ],
  },
  {
    id: 3,
    cflag: CFLAG_SITE_ORCHARD,
    name: '妖精果树与蜜酒庄园',
    icon: 'garden_orchard',
    base_cost: 1200,
    passive_gold_per_lv: 65,
    desc: '使役花妖精酿造魔界蜜酒，采撷黄金树液的领地庄园，提升每日酒税与高阶生命素材产出。',
    yields: [
      { mat_idx: 1, base: 1, per_lv: 1.4 },
      { mat_idx: 4, base: 0.8, per_lv: 1.3 },
    ],
  },
  {
    id: 4,
    cflag: CFLAG_SITE_AETHER,
    name: '星辉以太灵泉',
    icon: 'garden_aether',
    base_cost: 1800,
    passive_gold_per_lv: 85,
    desc: '引动星界地脉的最高位以太灵泉，每日析出黄金树液与星辉以太核，并自动为魔王恢复体力与气力。',
    yields: [
      { mat_idx: 4, base: 0.8, per_lv: 1.2 },
      { mat_idx: 5, base: 0.8, per_lv: 1.2 },
    ],
  },
];

/**
 * 六大炼金阵配方定义（v0.6.5：单炉消耗 1 份对应素材，Lv.1 自动炼 2 炉、Lv.2 翻倍炼 4 炉；
 * 单炉金币下调至 1/15~1/10，满配 Lv.5 多炉合计日入 ~1,000 G）。
 */
const ALCHEMY_RECIPES = [
  {
    id: 1,
    name: '赫尔墨斯点金阵',
    icon: 'gold',
    min_core_lv: 1,
    cost: [
      { mat_idx: 0, count: 1 },
      { mat_idx: 2, count: 1 },
    ],
    base_gold: 32,
    gold_per_lv: 16,
    desc: '【主产金币/商业秘宝】将魔草与魔晶催化为纯金货币，每炉稳定产出金币，并概率副产[奸商]/[宝石陷阱]/[古代金币]。',
    pool_normal: [73, 81, 87],
    pool_great: [73, 81, 411, 418],
  },
  {
    id: 2,
    name: '丰饶魅魔秘药阵',
    icon: 'potion',
    min_core_lv: 1,
    cost: [
      { mat_idx: 0, count: 1 },
      { mat_idx: 1, count: 1 },
    ],
    base_gold: 22,
    gold_per_lv: 12,
    desc: '【主产秘药/调教耗材】自动炼成润滑液、媚药与利尿剂；大成功时额外结晶出排卵诱发剂，肌肉松弛剂或魅魔迷情香。',
    pool_normal: [25, 26, 27, 28],
    pool_great: [40, 46, 30, 31, 420],
  },
  {
    id: 3,
    name: '生命摇篮种子阵',
    icon: 'seed',
    min_core_lv: 1,
    cost: [
      { mat_idx: 1, count: 1 },
      { mat_idx: 4, count: 1 },
    ],
    fallback_cost: [
      { mat_idx: 0, count: 2 },
      { mat_idx: 1, count: 1 },
    ],
    base_gold: 20,
    gold_per_lv: 12,
    desc: '【主产能力果实】凝聚生命精粹，炼成力之种子/守之种子/命之种子/心之种子；大成功额外产出高等治疗药水或健体手册残页！',
    pool_normal: [404, 405, 407, 408, 406],
    pool_great: [404, 405, 407, 408, 409, 414, 423],
  },
  {
    id: 4,
    name: '神工魔导武具阵',
    icon: 'gear',
    min_core_lv: 2,
    cost: [
      { mat_idx: 2, count: 1 },
      { mat_idx: 3, count: 1 },
    ],
    base_gold: 26,
    gold_per_lv: 14,
    desc: '【主产魔导戒指/战时卷轴】锻造破坏/守护/加速/再生/怪力戒指；大成功锻出支配/成长/洗脑/死之戒指与高阶复原/加速卷轴！',
    pool_normal: [301, 302, 303, 304, 305, 307, 308],
    pool_great: [306, 309, 310, 311, 313, 315, 316, 317, 318, 320, 415, 417, 421],
  },
  {
    id: 5,
    name: '机关傀儡军工阵',
    icon: 'trap',
    min_core_lv: 2,
    cost: [
      { mat_idx: 0, count: 1 },
      { mat_idx: 2, count: 1 },
      { mat_idx: 3, count: 1 },
    ],
    base_gold: 24,
    gold_per_lv: 12,
    desc: '【主产地城高阶陷阱】自动制造触手地板、媚药泥沼、梦魔、召唤、火箭发射与鬼手陷阱，省去高昂的陷阱采购费。',
    pool_normal: [61, 64, 65, 66, 67, 70, 72],
    pool_great: [68, 69, 73, 76, 77, 78, 80, 81, 85, 87],
  },
  {
    id: 6,
    name: '禁忌贤者之石阵',
    icon: 'stone',
    min_core_lv: 3,
    cost: [
      { mat_idx: 2, count: 1 },
      { mat_idx: 4, count: 1 },
      { mat_idx: 5, count: 1 },
    ],
    base_gold: 50,
    gold_per_lv: 24,
    desc: '【终极万象调合/高阶神兵战铠】炼成贤者赤金（金币+魔王威望），并产出神圣复仇者/噬魂黑刃/红龙鳞甲/精金板甲等神兵！',
    pool_normal: [353, 354, 355, 362, 364, 413, 419, 423],
    pool_great: [356, 357, 358, 359, 366, 367, 368, 369, 423],
  },
];

/** 迎击防线教条文案表 */
const LURE_DOCTRINE_MODES = [
  {
    mode: 0,
    short_label: '全层死战迎击（1~9层自动出击）',
    desc: '正常塔防模式：只要[怪物迎击]处于开启状态，入侵勇者在 1~9 层均会正常遭遇魔物部队拦截。',
    safe_floor_cap: 0,
  },
  {
    mode: 1,
    short_label: '浅层诱敌消费（1~2层放行Shopping / 3~9层死战）',
    desc: '关门打狗/浅层诱饵：1~2 层的魔物部队按兵不动，放任勇者在浅层商店街/赌场/温泉挥霍金币并触发探索奇遇；一旦踏入 3 层立即全军围剿！',
    safe_floor_cap: 2,
  },
  {
    mode: 2,
    short_label: '前中层关门打狗（1~4层放行Shopping / 5~9层死战）',
    desc: '深渊请君入瓮：1~4 层全部作为消费与奇遇走廊放行，让勇者深入中层享受高倍率深层消费与陷阱削弱，踏入 5 层后再由精锐主力瓮中捉鳖！',
    safe_floor_cap: 4,
  },
];

function default_rand(n) {
  return Math.floor(Math.random() * n);
}

/**
 * 计算每日换日自动炼成的炉数（v0.6.5：Lv.1 炼成 2 炉，Lv.2 翻倍为 4 炉，Lv.3~5 为 5/6/8 炉，熟练阶每 5 阶 +1 炉）。
 * @param {number} [core_lv]
 * @param {number} [mastery_rank]
 * @returns {number}
 */
function get_auto_synthesis_batches(core_lv, mastery_rank) {
  const lv = core_lv || era.get(`cflag:0:${CFLAG_CORE_LV}`) || 1;
  const rank =
    mastery_rank !== undefined ? mastery_rank : get_alchemy_mastery_rank();
  const base_table = [0, 2, 4, 5, 6, 8];
  const base = base_table[Math.min(5, Math.max(1, lv))] || 2;
  let extra_batches = 0;
  try {
    if (require('#/chara/maou-sovereign-talent').has_maou_talent('6B')) {
      extra_batches = 2;
    }
  } catch (_) {
    log_caught_error('system/atelier-homestead:get_auto_synthesis_batches', _);
  }
  return base + Math.floor(rank / 5) + extra_batches;
}

/**
 * 确保炼金工坊与领地采集园完成开局初始化（兼容旧存档）。
 */
function ensure_atelier_init() {
  let core_lv = era.get(`cflag:0:${CFLAG_CORE_LV}`) || 0;
  if (core_lv <= 0) {
    era.set(`cflag:0:${CFLAG_CORE_LV}`, 1);
    if ((era.get(`cflag:0:${CFLAG_SITE_HERB}`) || 0) <= 0) {
      era.set(`cflag:0:${CFLAG_SITE_HERB}`, 1);
    }
    if ((era.get(`cflag:0:${CFLAG_SITE_MINE}`) || 0) <= 0) {
      era.set(`cflag:0:${CFLAG_SITE_MINE}`, 1);
    }
    if ((era.get(`cflag:0:${CFLAG_ACTIVE_RECIPE}`) || 0) <= 0) {
      era.set(`cflag:0:${CFLAG_ACTIVE_RECIPE}`, 1);
    }
    const has_any_mat = ALCHEMY_MATERIALS.some(
      (m) => (era.get(`cflag:0:${m.cflag}`) || 0) > 0,
    );
    if (!has_any_mat && (era.get(`cflag:0:${CFLAG_MASTERY_EXP}`) || 0) === 0) {
      era.set(`cflag:0:${ALCHEMY_MATERIALS[0].cflag}`, 4);
      era.set(`cflag:0:${ALCHEMY_MATERIALS[1].cflag}`, 2);
      era.set(`cflag:0:${ALCHEMY_MATERIALS[2].cflag}`, 4);
      era.set(`cflag:0:${ALCHEMY_MATERIALS[3].cflag}`, 2);
    }
  }
  // 旧档若把露露姆（37）单独存进了 CFLAG_SUPERVISOR，归一为默认 0（消除双露露姆白嫖与重复）
  if ((era.get(`cflag:0:${CFLAG_SUPERVISOR}`) || 0) === 37) {
    era.set(`cflag:0:${CFLAG_SUPERVISOR}`, 0);
  }
}

/**
 * 读取当前迎击防线教条（0 / 1 / 2）。
 */
function get_lure_doctrine() {
  const mode = era.get(`cflag:0:${CFLAG_LURE_DOCTRINE}`) || 0;
  return LURE_DOCTRINE_MODES[mode] || LURE_DOCTRINE_MODES[0];
}

/**
 * 循环切换迎击防线教条（0 -> 1 -> 2 -> 0）。
 */
function cycle_lure_doctrine() {
  const cur = era.get(`cflag:0:${CFLAG_LURE_DOCTRINE}`) || 0;
  const next = (cur + 1) % LURE_DOCTRINE_MODES.length;
  era.set(`cflag:0:${CFLAG_LURE_DOCTRINE}`, next);
  return LURE_DOCTRINE_MODES[next];
}

/**
 * 统计地下城中已建造的 `509 魔导工坊` 数量（1~9层，`flag:350..358`）。
 */
function count_dungeon_workshops() {
  let count = 0;
  for (let f = 350; f <= 358; f += 1) {
    if ((era.get(`flag:${f}`) || 0) === 509) {
      count += 1;
    }
  }
  return count;
}

/**
 * 获取或增减指定炼金素材数量。
 */
function get_atelier_material(mat_idx) {
  const mat = ALCHEMY_MATERIALS[mat_idx];
  if (!mat) return 0;
  return era.get(`cflag:0:${mat.cflag}`) || 0;
}

function add_atelier_material(mat_idx, delta) {
  const mat = ALCHEMY_MATERIALS[mat_idx];
  if (!mat) return 0;
  const cur = era.get(`cflag:0:${mat.cflag}`) || 0;
  const next = Math.max(0, cur + Math.floor(delta));
  era.set(`cflag:0:${mat.cflag}`, next);
  return next;
}

/**
 * 计算炼金熟练度等阶（0 ~ 10 阶，每 100 点熟练度升 1 阶）。
 */
function get_alchemy_mastery_rank() {
  const exp = era.get(`cflag:0:${CFLAG_MASTERY_EXP}`) || 0;
  return Math.min(10, Math.floor(exp / 100));
}

/**
 * 检查角色是否可在城内担任炼金工坊主管。
 */
function is_valid_atelier_supervisor(cid) {
  if (!cid || cid <= 0) return false;
  const added = era.getAddedCharacters();
  if (!added.includes(cid)) return false;
  if (chara(cid).invasion.状态 !== 0) return false;
  if (ptj_dispatch_state(cid).active) return false;
  if ((era.get(`cflag:${cid}:9343`) || 0) === 1) return false;
  if ((era.get(`base:${cid}:0`) || 0) < 1) return false;
  return true;
}

/**
 * 检查角色是否可在魔导采集园担任苦力（1人1岗互斥：排除魔王0、女仆长37、当前工坊主管、地城迎击驻防、介绍所打工、失能人彘）。
 */
function is_valid_garden_worker(cid) {
  if (!cid || cid <= 0 || cid === 37) return false;
  const sup_cid = era.get(`cflag:0:${CFLAG_SUPERVISOR}`) || 0;
  if (cid === sup_cid) return false;
  return is_valid_atelier_supervisor(cid);
}

/**
 * 获取当前有效排班的魔导采集园苦力列表（最多 4 人，每人提供 +35% 采集园素材与岁币产出；自动解聘已被派往他处的角色）。
 */
function get_garden_workers() {
  const added = era.getAddedCharacters ? era.getAddedCharacters() || [] : [];
  const workers = [];
  for (const cid of added) {
    if ((era.get(`cflag:${cid}:${CFLAG_GARDEN_WORKER}`) || 0) !== 1) continue;
    if (!is_valid_garden_worker(cid) || workers.length >= MAX_GARDEN_WORKERS) {
      era.set(`cflag:${cid}:${CFLAG_GARDEN_WORKER}`, 0);
      continue;
    }
    workers.push({
      cid,
      name: era.get(`callname:${cid}:-1`) || `角色#${cid}`,
    });
  }
  return workers;
}

/**
 * 计算指定角色作为【炼金工坊驻扎主管】时的协同加成。
 *   - `cid === 0` 或 `cid === 37` 统一指向默认女仆长露露姆（若露露姆在城待命则享完整女仆长加成，若露露姆外出打工/出击则由炼金妖精代管），彻底杜绝「默认露露姆 + 列表再选一次露露姆」的重复选择 Bug。
 * @param {number} cid 角色 ID（0 表示露露姆默认执掌）
 */
function evaluate_supervisor_bonus(cid) {
  if (!cid || cid === 37) {
    if (is_valid_atelier_supervisor(37)) {
      let yield_pct = 20;
      let great_pct = 15;
      const tags = ['深渊女仆长(+20%产出/+15%大成功)'];
      if (era.get('talent:37:85') || era.get('talent:37:76')) {
        yield_pct += 10;
        tags.push('爱慕献身(+10%产出)');
      }
      return {
        cid: 0,
        name: '露露姆（女仆长执掌）',
        yield_pct,
        great_pct,
        tags,
      };
    }
    return {
      cid: 0,
      name: '炼金妖精（露露姆外出中/代管）',
      yield_pct: 10,
      great_pct: 8,
      tags: ['使役妖精代管(+10%产出/+8%大成功)'],
    };
  }

  if (!is_valid_atelier_supervisor(cid)) {
    return evaluate_supervisor_bonus(0);
  }

  const name = era.get(`callname:${cid}:-1`) || `角色#${cid}`;
  let yield_pct = 10;
  let great_pct = 8;
  const tags = [];

  const no = cid;
  if (no === 24) {
    yield_pct += 20;
    great_pct += 18;
    tags.push('睡莲魔导学者(+20%产出/+18%大成功)');
  } else if (no === 17) {
    yield_pct += 20;
    great_pct += 15;
    tags.push('魔王血脉共鸣(+20%产出/+15%大成功)');
  } else if (no === 35) {
    yield_pct += 40;
    great_pct += 25;
    tags.push('皇女炼金内政专精(+40%产出/+25%大成功)');
  } else if (no === 23) {
    yield_pct += 18;
    great_pct += 12;
    tags.push('星辉灵脉祝祷(+18%产出/+12%大成功)');
  }

  if (era.get(`talent:${cid}:55`)) {
    yield_pct += 15;
    great_pct += 20;
    tags.push('调合知识(+20%大成功)');
  }
  if (era.get(`talent:${cid}:216`)) {
    yield_pct += 25;
    great_pct += 20;
    tags.push('炼金术士(+25%产出)');
  }
  if (era.get(`talent:${cid}:325`)) {
    yield_pct += 15;
    tags.push('魔界知识(+15%产出)');
  }
  if (era.get(`talent:${cid}:241`)) {
    yield_pct += 12;
    great_pct += 10;
    tags.push('魔术素养(+12%产出)');
  }
  if (era.get(`talent:${cid}:327`) || era.get(`talent:${cid}:328`)) {
    great_pct += 15;
    tags.push('禁忌学识(+15%大成功)');
  }
  if (era.get(`talent:${cid}:85`) || era.get(`talent:${cid}:76`)) {
    yield_pct += 12;
    tags.push('爱慕深情(+12%产出)');
  }
  if (era.get(`talent:${cid}:63`)) {
    yield_pct += 8;
    tags.push('献身天性(+8%产出)');
  }
  if (tags.length === 0) {
    tags.push('驻扎协理(+10%产出)');
  }

  return {
    cid,
    name,
    yield_pct: Math.min(75, yield_pct),
    great_pct: Math.min(70, great_pct),
    tags,
  };
}

/**
 * 获取当前有效驻扎主管信息（若原主管出击、打工或被移除，自动回退露露姆/妖精代管）。
 */
function get_current_supervisor() {
  ensure_atelier_init();
  const cid = era.get(`cflag:0:${CFLAG_SUPERVISOR}`) || 0;
  if (cid > 0 && !is_valid_atelier_supervisor(cid)) {
    era.set(`cflag:0:${CFLAG_SUPERVISOR}`, 0);
    return evaluate_supervisor_bonus(0);
  }
  return evaluate_supervisor_bonus(cid);
}

/**
 * 检查当前素材是否满足某个炼金配方（支持主配方或备用配方）。
 * @param {object} recipe
 * @param {number} [batches=1]
 */
function check_recipe_affordable(recipe, batches = 1) {
  const mult = Math.max(1, batches);
  const main_ok = recipe.cost.every(
    (c) => get_atelier_material(c.mat_idx) >= c.count * mult,
  );
  return { ok: main_ok, use_fallback: false, cost_list: recipe.cost };
}

/**
 * 执行单炉指定配方的炼金调合（由每日换日自动多炉调用，同时保留导出兼容探针调用）。
 *
 * @param {number} recipe_id 配方 ID (1..6)
 * @param {(n: number) => number} [rand] 随机源
 * @param {boolean} [allow_fallback_transmute] 若素材不足，是否执行妖精基础点金术保底
 * @param {{grant_items?: boolean, grant_prestige?: boolean}} [opts] 多炉节流控制
 * @returns {{ success: boolean, is_great: boolean, gold_gain: number, exp_add: number, items_gained: Array<{id:number, name:string, count:number}>, message: string }}
 */
function execute_alchemy_synthesis(
  recipe_id,
  rand = default_rand,
  allow_fallback_transmute = false,
  opts = {},
) {
  ensure_atelier_init();
  const grant_items = opts.grant_items !== false;
  const grant_prestige = opts.grant_prestige !== false;
  const core_lv = era.get(`cflag:0:${CFLAG_CORE_LV}`) || 1;
  const mastery_rank = get_alchemy_mastery_rank();
  const sup = get_current_supervisor();
  const workshop_count = count_dungeon_workshops();
  const recipe =
    ALCHEMY_RECIPES.find((r) => r.id === recipe_id) || ALCHEMY_RECIPES[0];

  const afford = check_recipe_affordable(recipe, 1);
  if (!afford.ok) {
    if (!allow_fallback_transmute) {
      return {
        success: false,
        is_great: false,
        gold_gain: 0,
        exp_add: 0,
        items_gained: [],
        message: `素材不足，无法启动【${recipe.name}】！`,
      };
    }
    const fallback_gold = Math.max(
      8,
      Math.floor(
        (10 + core_lv * 5 + mastery_rank * 2) *
          (1 + (sup.yield_pct + workshop_count * 15) / 100),
      ),
    );
    era_flag.money += fallback_gold;
    era_exflag.legit_money += fallback_gold;
    const fb_exp = 10;
    era.set(
      `cflag:0:${CFLAG_MASTERY_EXP}`,
      (era.get(`cflag:0:${CFLAG_MASTERY_EXP}`) || 0) + fb_exp,
    );
    return {
      success: true,
      is_great: false,
      gold_gain: fallback_gold,
      exp_add: fb_exp,
      items_gained: [],
      message: `【${recipe.name}】所需专属素材略微短缺，${sup.name}改以余料运转【基础点金阵】，炼成纯金 ${fallback_gold} G！（熟练度 +${fb_exp}）`,
    };
  }

  for (const c of afford.cost_list) {
    add_atelier_material(c.mat_idx, -c.count);
  }

  let sov_great_bonus = 0;
  try {
    if (require('#/chara/maou-sovereign-talent').has_maou_talent('6B')) {
      sov_great_bonus = 20;
    }
  } catch (_) {
    log_caught_error('system/atelier-homestead:execute_alchemy_synthesis', _);
  }
  const great_chance = Math.min(
    85,
    12 + core_lv * 6 + mastery_rank * 3 + sup.great_pct + workshop_count * 4 + sov_great_bonus,
  );
  const is_great = rand(100) < great_chance;

  // v1.0.7 炼金货币体系重配（占比 ~26%）：接入魔王等级平方根行情乘区 + 5B(+20%)/6B(+25%) 天赋联动
  const maou_lv_alc = Math.max(1, era.get('cflag:0:9') || 1);
  const market_mult = 1 + Math.sqrt(maou_lv_alc) * 0.22;
  let sov_gold_mult = 1.0;
  try {
    const sov = require('#/chara/maou-sovereign-talent');
    if (sov.has_maou_talent('5B')) sov_gold_mult += 0.2;
    if (sov.has_maou_talent('6B')) sov_gold_mult += 0.25;
  } catch (_) {
    log_caught_error('system/atelier-homestead:execute_alchemy_synthesis:gold', _);
  }
  const raw_gold =
    recipe.base_gold + recipe.gold_per_lv * core_lv + Math.floor(mastery_rank * 3.5);
  const total_mult =
    (1 + (sup.yield_pct + workshop_count * 15) / 100) *
    (is_great ? 1.35 : 1.0) *
    market_mult *
    sov_gold_mult;
  const gold_gain = Math.max(15, Math.floor(raw_gold * total_mult));
  era_flag.money += gold_gain;
  era_exflag.legit_money += gold_gain;

  const items_gained = [];
  const grant_item = (item_id, count) => {
    if (!grant_items) return;
    const cur = era.get(`item:${item_id}`) || 0;
    if (cur >= 99) return;
    const actual = Math.min(99 - cur, count);
    if (actual > 0) {
      era.set(`item:${item_id}`, cur + actual);
      const name = era.get(`itemname:${item_id}`) || `道具#${item_id}`;
      items_gained.push({ id: item_id, name, count: actual });
    }
  };

  if (recipe.id === 1) {
    if (is_great || rand(100) < 35) {
      const pick = recipe.pool_normal[rand(recipe.pool_normal.length)] || 73;
      grant_item(pick, 1);
    }
  } else if (recipe.id === 2) {
    grant_item(25, 1);
    grant_item(26, 1);
    if (is_great) {
      const rare_id = recipe.pool_great[rand(recipe.pool_great.length)] || 40;
      grant_item(rare_id, 1);
    }
  } else if (recipe.id === 3) {
    const pool = is_great ? recipe.pool_great : recipe.pool_normal;
    const seed_id = pool[rand(pool.length)] || 404;
    grant_item(seed_id, 1);
  } else if (recipe.id === 4) {
    const pool =
      is_great && core_lv >= 3 ? recipe.pool_great : recipe.pool_normal;
    const eq_id = pool[rand(pool.length)] || 301;
    grant_item(eq_id, 1);
  } else if (recipe.id === 5) {
    const pool = is_great ? recipe.pool_great : recipe.pool_normal;
    const trap_id = pool[rand(pool.length)] || 70;
    grant_item(trap_id, 1);
  } else if (recipe.id === 6) {
    if (grant_prestige) {
      era_exflag.prestige = (era_exflag.prestige || 0) + 1;
    }
    const pool = is_great ? recipe.pool_great : recipe.pool_normal;
    const relic_id = pool[rand(pool.length)] || 345;
    // 【方案A2】高阶神兵与终极战甲（356..359, 366..369）每周目炼金釜限产 1 件（cflag:0:9437 掩码记录），超出自动结晶为【🔮淫魔精粹】+1
    const is_high_equip =
      (relic_id >= 356 && relic_id <= 359) || (relic_id >= 366 && relic_id <= 369);
    if (is_high_equip && grant_items) {
      const bit = 1 << (relic_id - 350);
      const mask = era.get('cflag:0:9437') || 0;
      if ((mask & bit) !== 0) {
        era.set('cflag:0:9430', (era.get('cflag:0:9430') || 0) + 1);
        era_flag.money += 120;
        era_exflag.legit_money += 120;
      } else {
        era.set('cflag:0:9437', mask | bit);
        grant_item(relic_id, 1);
      }
    } else {
      grant_item(relic_id, 1);
    }
  }

  if (
    grant_items &&
    items_gained.length > 0 &&
    require('#/chara/maou-sovereign-talent').has_maou_talent('5B') &&
    rand(100) < 35
  ) {
    grant_item(items_gained[0].id, 1);
  }
  const exp_add = is_great ? 25 : 15;
  era.set(
    `cflag:0:${CFLAG_MASTERY_EXP}`,
    (era.get(`cflag:0:${CFLAG_MASTERY_EXP}`) || 0) + exp_add,
  );

  const item_str =
    items_gained.length > 0
      ? `，并炼成 ${items_gained.map((it) => `【${it.name}】×${it.count}`).join('、')}`
      : '';
  const tag = is_great ? '【大成功！】' : '【调合完成】';

  return {
    success: true,
    is_great,
    gold_gain,
    exp_add,
    items_gained,
    message: `${tag}运转【${recipe.name}】获得炼金收益 ${gold_gain} G${item_str}！（熟练度 +${exp_add}）`,
  };
}

/**
 * 每日换日自动结算（由 `event/event-nextday.js` 在 `EVENTNEXTDAY` 中调用）。
 *
 * v0.6.5 结算流程：
 *   1. 结算四大魔城领地采集设施 + 地下城 `509 魔导工坊` 协同的每日素材收获与领地岁入金币；
 *   2. 若建有 `🔮 星辉以太灵泉`，自动为魔王恢复体力与气力；
 *   3. 按大釜等级与熟练阶连续自动运转 `batch_count` 炉当前激活的【主炼金阵配方】（Lv.1 炼 2 炉，Lv.2 翻倍 4 炉，Lv.5 炼 8+ 炉），
 *      汇总全部批次的金币、道具与熟练度增量并单行播报。
 *
 * @param {(n: number) => number} [rand] 随机源
 * @returns {Promise<number>} 当日总计获得的金币数
 */
async function run_atelier_daily_settlement(rand = default_rand) {
  if (
    (era.get('cflag:0:9') || 0) <= 0 &&
    (era.get(`cflag:0:${CFLAG_CORE_LV}`) || 0) <= 0 &&
    count_dungeon_workshops() <= 0
  ) {
    return 0;
  }
  ensure_atelier_init();
  era.set(`cflag:0:${CFLAG_MANUAL_COUNT}`, 0);

  const core_lv = era.get(`cflag:0:${CFLAG_CORE_LV}`) || 1;
  const sup = get_current_supervisor();
  const workshop_count = count_dungeon_workshops();
  const garden_workers = get_garden_workers();
  const garden_bonus_pct = garden_workers.length * 35;
  let sov_gather_pct = 0;
  try {
    if (require('#/chara/maou-sovereign-talent').has_maou_talent('5B')) {
      sov_gather_pct = 25;
    }
  } catch (_) {
    log_caught_error('system/atelier-homestead:run_atelier_daily_settlement', _);
  }
  const yield_mult =
    1 + (sup.yield_pct + workshop_count * 15 + garden_bonus_pct + sov_gather_pct) / 100;

  let territory_gold = 0;
  const harvested_mats = [0, 0, 0, 0, 0, 0];

  for (const site of GATHER_SITES) {
    const lv = era.get(`cflag:0:${site.cflag}`) || 0;
    if (lv <= 0) continue;
    const maou_lv_site = Math.max(1, era.get('cflag:0:9') || 1);
    const site_market = 1 + Math.sqrt(maou_lv_site) * 0.12;
    territory_gold += Math.max(1, Math.floor(site.passive_gold_per_lv * lv * yield_mult * 0.65 * site_market));
    for (const y of site.yields) {
      const raw = y.base + y.per_lv * lv;
      const whole = Math.floor(raw * yield_mult);
      const frac = raw * yield_mult - whole;
      const bonus = rand(100) < Math.floor(frac * 100) ? 1 : 0;
      const gain = Math.max(2, whole + bonus);
      harvested_mats[y.mat_idx] += gain;
      add_atelier_material(y.mat_idx, gain);
    }
  }

  if (workshop_count > 0) {
    harvested_mats[2] += workshop_count;
    add_atelier_material(2, workshop_count);
    const bonus_idx = Math.min(5, 2 + (era_flag.day_count % 4));
    harvested_mats[bonus_idx] += workshop_count;
    add_atelier_material(bonus_idx, workshop_count);
  }

  const aether_lv = era.get(`cflag:0:${CFLAG_SITE_AETHER}`) || 0;
  if (aether_lv > 0) {
    const max_hp = era.get('maxbase:0:0') || 2000;
    const max_mp = era.get('maxbase:0:1') || 2000;
    era.set(
      'base:0:0',
      Math.min(max_hp, (era.get('base:0:0') || 0) + aether_lv * 100),
    );
    const cur_aether_mp = era.get('base:0:1') || 0;
    const over_aether_mp = era.get('cflag:0:9431') || 0;
    if (cur_aether_mp < max_mp && over_aether_mp <= 0) {
      era.set('base:0:1', Math.min(max_mp, cur_aether_mp + aether_lv * 150));
    }
  }

  // 【魔王霸权·万象大釜(6B)】每日返还 2 份高阶以太/树液素材（mat_idx 4/5）
  try {
    if (require('#/chara/maou-sovereign-talent').has_maou_talent('6B')) {
      const m_idx = 4 + ((era_flag.day_count || 0) % 2);
      add_atelier_material(m_idx, 2);
      harvested_mats[m_idx] += 2;
    }
  } catch (_) {
    log_caught_error('system/atelier-homestead:run_atelier_daily_settlement', _);
  }
  era_flag.money += territory_gold;
  era_exflag.legit_money += territory_gold;

  // 自动连续运转 batch_count 炉当前激活的【主炼金阵配方】
  const active_recipe_id = era.get(`cflag:0:${CFLAG_ACTIVE_RECIPE}`) || 1;
  const active_recipe =
    ALCHEMY_RECIPES.find((r) => r.id === active_recipe_id) || ALCHEMY_RECIPES[0];
  const batch_count = get_auto_synthesis_batches(core_lv);

  let synth_gold_total = 0;
  let synth_exp_total = 0;
  let great_count = 0;
  const merged_items = new Map();

  for (let b = 0; b < batch_count; b += 1) {
    // 道具产出于第 1~2 炉（Lv.2+ 额外在第 3~4 炉产出），保证 Lv.2 道具与金币双倍产出且不刷爆高阶神兵上限
    const should_grant_item =
      active_recipe.id >= 4 ? b < 2 : b < Math.min(4, batch_count);
    const res = execute_alchemy_synthesis(active_recipe_id, rand, true, {
      grant_items: should_grant_item,
      grant_prestige: b === 0,
    });
    synth_gold_total += res.gold_gain;
    synth_exp_total += res.exp_add || 15;
    if (res.is_great) great_count += 1;
    for (const it of res.items_gained) {
      const prev = merged_items.get(it.id) || { name: it.name, count: 0 };
      prev.count += it.count;
      merged_items.set(it.id, prev);
    }
  }

  const total_gold = territory_gold + synth_gold_total;
  era.set(`cflag:0:${CFLAG_LAST_DAY_GOLD}`, total_gold);

  const mat_summary = harvested_mats
    .map((cnt, idx) =>
      cnt > 0 ? `${ALCHEMY_MATERIALS[idx].name}+${cnt}` : '',
    )
    .filter(Boolean)
    .join('、');

  const item_summary =
    merged_items.size > 0
      ? `，产出 ${Array.from(merged_items.values())
          .map((it) => `【${it.name}】×${it.count}`)
          .join('、')}`
      : '';
  const great_tag =
    great_count > 0 ? `（含 大成功 ${great_count} 炉）` : '';

  era.print([
    {
      content: `【魔城领地/炼金工坊日结】（大釜 Lv.${core_lv}/自动炼成 ${batch_count} 炉|主管：${sup.name}）`,
      color: COLORS.Highlight || '#ffd700',
    },
  ]);
  if (mat_summary) {
    era.print(
      `　/领地采集园入库：${mat_summary}|领地岁币 +${territory_gold} G`,
    );
  }
  era.print(
    `　/自动炼金阵：连续运转【${active_recipe.name}】×${batch_count} 炉${great_tag}，炼金收益 +${synth_gold_total} G${item_summary}！（熟练度 +${synth_exp_total}，日结总计 +${total_gold} G）`,
  );
  await turnend_step_delay(800);
  try {
    await require('#/system/quest-bus').quest_state_daily();
  } catch (_) {
    log_caught_error('system/atelier-homestead:run_atelier_daily_settlement', _);
  }

  return total_gold;
}

module.exports = {
  CFLAG_LURE_DOCTRINE,
  CFLAG_CORE_LV,
  CFLAG_SITE_HERB,
  CFLAG_SITE_MINE,
  CFLAG_SITE_ORCHARD,
  CFLAG_SITE_AETHER,
  CFLAG_ACTIVE_RECIPE,
  CFLAG_SUPERVISOR,
  CFLAG_MANUAL_COUNT,
  CFLAG_MASTERY_EXP,
  CFLAG_MAT_BASE,
  CFLAG_LAST_DAY_GOLD,
  MANUAL_DAILY_LIMIT,
  MAX_FACILITY_LV,
  ALCHEMY_MATERIALS,
  GATHER_SITES,
  ALCHEMY_RECIPES,
  LURE_DOCTRINE_MODES,
  ensure_atelier_init,
  get_auto_synthesis_batches,
  get_lure_doctrine,
  cycle_lure_doctrine,
  count_dungeon_workshops,
  get_atelier_material,
  add_atelier_material,
  get_alchemy_mastery_rank,
  CFLAG_GARDEN_WORKER,
  MAX_GARDEN_WORKERS,
  is_valid_atelier_supervisor,
  is_valid_garden_worker,
  get_garden_workers,
  evaluate_supervisor_bonus,
  get_current_supervisor,
  check_recipe_affordable,
  execute_alchemy_synthesis,
  run_atelier_daily_settlement,
};

register_handler('atelier:add_material', add_atelier_material);
