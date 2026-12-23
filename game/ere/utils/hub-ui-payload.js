/**
 * @file Read-only M2 Hub UI state builder for `page-main-menu.js`.
 *
 * Strictly read-only (`era.get` / `era.getAddedCharacters` and pure helpers);
 * never mutates game state (`era.set`, `era.add`, `ensure_atelier_init`, or
 * `display_dungeon_daily` must NOT be called from here).
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { chara_callname } = require('#/utils/callname-utils');
const { get_hero_name_color } = require('#/utils/hero-rarity');
const {
  clothtype_main2_text,
  clothtype_special_text,
} = require('#/page/page-clothtype');
const { PANEL_ORDER, TURN_ACTIONS } = require('#/data/menu-sections');
const { target_acc: guide_target_acc } = require('#/system/guide-main');
const { topic_help } = require('#/utils/hover-help');
const {
  MONSTER_CRESTS,
  NAMED_ICONS,
  collect_dungeon_troop_races,
  get_item_icon_path,
} = require('#/utils/visual-asset-map');
const ui_bridge = require('#/utils/ui-bridge');
const { emit_ui } = ui_bridge;

const CFLAG_SUCCUBUS_ESSENCE = 9430;
const CFLAG_INTEL_LETTER = 9425;
const PRESTIGE_BAR_MAX = 100;

const FACILITY_NAMES = Object.freeze({
  500: '商店街',
  501: '沼泽',
  502: '人类牧场',
  503: '冰室',
  504: '热砂',
  505: '迷宫',
  506: '博物馆',
  507: '娼馆街',
  508: '黄金赌场',
  509: '魔导工坊',
  510: '魅魔温泉',
  511: '暗黑竞技台',
});

const KNOWLEDGE_TAGS = [
  [55, '调合知识'],
  [325, '魔界知识'],
  [327, '淫魔知识'],
  [328, '魔虫知识'],
  [384, '工程知识'],
];

const KEY_TALENT_BADGES = [
  [0, '处女', 'pink'],
  [85, '爱慕', 'pink'],
  [76, '淫乱', 'pink'],
  [153, '妊娠', 'pink'],
  [37, '把柄', ''],
  [9, '崩坏', ''],
];

const HUB_INSPECT_ACCS = [101, 500, 102, 997, 996];
const HUB_TURN_ACCS = [100, 109, 115, 199];
const HUB_MANAGE_ACCS = [105, 108, 104, 106, 103];
const HUB_TRADE_ACCS = [107, 120, 111, 110, 113, 114, 116];
const HUB_SYSTEM_ACCS = [200, 300, 777, 888, 998];

const INSPECT_LABELS = Object.freeze({
  101: '能力显示',
  500: '魔城宝库',
  102: '地下城卷宗',
  997: '悬赏',
  996: '成就',
});

const PANEL_FALLBACK_LABELS = Object.freeze({
  100: '调教',
  101: '能力显示',
  102: '地下城',
  103: '处刑',
  104: '迎击',
  105: '能力值提升',
  106: '贩卖奴隶',
  107: '购物',
  108: '换装',
  109: '侵略',
  110: '实验室',
  111: '设施/设备',
  113: '魔界银行',
  114: '打工',
  115: '审讯/内殿',
  116: '露露姆的账本',
  120: '召唤',
  199: '休息',
  200: '保存',
  300: '读取',
  777: '设置',
  888: '通信',
  996: '成就',
  997: '悬赏',
  998: '魔王调教典',
});

const HUB_CARD_DESCS = Object.freeze({
  100: '进房调教当前目标以积攒宝珠与经验，绝顶高潮可回充魔王超载气力并凝结淫魔精粹。',
  109: '发兵出征推进战线，掠夺战利品与俘虏，突破关隘可解锁威权等级上限。',
  115: '集中办理地牢审讯、后宫剧场、孕育血脉与魔宫婚礼等耗半日事务。',
  199: '推进至下一半日并自然恢复全城体气，同时为下一次发税日叠加额外征收加成。',
  105: '消耗调教获得的各类宝珠提升顺从、欲望与四感，同步增强迎击与出征的战斗倍率。',
  108: '为在籍部下与俘虏换穿日常服或情趣衣装，影响外貌呈现与调教中的着衣遮挡反应。',
  104: '指派顺从或带魔印的部下驻守九层地下城防线，自动拦截闯入迷宫的冒险者与勇者。',
  106: '出售已调教达标的奴隶换取巨额资金，身价随能力、经验与稀有素质大幅抬升。',
  103: '处刑、石像化或活体改造多余俘虏，吸食灵魂为魔王回补气力并永久提高气力上限。',
  107: '采购调教器具、消耗药剂、魔界知识典籍，以及迷宫陷阱货架与重型攻城器械。',
  120: '献祭库存魔物兵与金币，召唤自带魔之刻印的精英魔物从者加入据点名册。',
  111: '管理炼金工坊与采集园排班、人类牧场产兵、博物馆雕像展品与水晶球录像陈列。',
  110: '办理体质改造、灵魂互换、死者复活与调教加速特训，需在商店习得魔界知识开启。',
  113: '在魔界银行存取闲置资金获取每日活期利息，免遭地下城失守劫掠并支持短期借款。',
  114: '按职种适正派遣闲置部下打工赚取经费，当班可带回敌情密函，每人严守一岗。',
  116: '查阅魔城每日金币收支流水、近 7 日总收入与总支出趋势及各科目占比排行，不占时段。',
  101: '查阅魔王与全员部下，魔物及俘虏的五页详细档案，办理转职、改名与配装衣橱。',
  500: '检视淫魔精粹、敌情密函、炼金素材、军械武器防具、秘药种子与俘虏行囊战利品。',
  102: '统筹九层迷宫的楼层设施、陷阱布置、迎击防线教条与各层驻军，随时掌握防线态势。',
  997: '追踪十二章魔王霸业主线并接取魔界议会支线悬赏，完成后自动结算赏金与稀缺灵材。',
  996: '检阅收集图鉴与魔王成就记录，达成条目可自动领取奖励。',
});

const HUB_LOCKED_DESCS = Object.freeze({
  110: '需先在商店习得魔界知识后开启。解锁后可办理体质改造、灵魂互换、死者复活与加速特训。',
  106: '需先将奴隶调教至具备出售资格后开启。出售达标奴隶可换取巨额资金。',
  108: '需先持有可选部下并在设置中开启着衣系统后使用。',
});

function build_hp_bar(cid, label) {
  const max = era.get(`maxbase:${cid}:0`) || 0;
  if (max <= 0) return null;
  const cur = era.get(`base:${cid}:0`) || 0;
  let suffix = '';
  if (cur < 0) suffix = '★死亡★';
  else if (cur < 500) suffix = '★濒死★';
  return { label, cur, max, variant: 'hp', suffix };
}

function build_sp_bar(cid, label) {
  const max = era.get(`maxbase:${cid}:1`) || 0;
  if (max <= 0) return null;
  let cur = era.get(`base:${cid}:1`) || 0;
  if (cid === 0) {
    const over = era.get('cflag:0:9431') || 0;
    if (over > 0 && cur <= max) {
      cur = Math.min(Math.floor(max * 1.5), cur + over);
    }
  }
  const suffix =
    cur <= 0 ? '★气力０★' : cid === 0 && cur > max ? '超载' : '';
  return {
    label,
    cur,
    max,
    overchargeCap: cid === 0 ? Math.floor(max * 1.5) : null,
    variant: 'sp',
    suffix,
  };
}

function resolve_sidebar_cloth_label(cid) {
  if ((era.get('flag:37') || 0) === 0) return '全裸';
  const bits = era.get(`cflag:${cid}:40`) || 0;
  const mainType = era.get(`cflag:${cid}:41`) || 0;
  const specialType = era.get(`cflag:${cid}:42`) || 0;
  if (specialType === 11 && (bits & 64) !== 0) return '被史莱姆包围';
  if ((bits & 28) !== 0 && mainType > 0) {
    return clothtype_main2_text(cid);
  }
  if ((bits & 3) !== 0) {
    if ((bits & 3) === 3) return '内衣姿态';
    return (bits & 1) !== 0 ? '仅穿内裤' : '仅穿胸罩';
  }
  if ((bits & 64) !== 0 && specialType > 0) {
    return clothtype_special_text(cid) || '特别装束';
  }
  return '全裸';
}

function collect_target_tags(cid) {
  const tags = [];
  const cloth = resolve_sidebar_cloth_label(cid);
  if (cloth) {
    tags.push({ label: `【${cloth}】`, tone: 'cloth' });
  }
  for (const [tid, label, tone] of KEY_TALENT_BADGES) {
    if ((era.get(`talent:${cid}:${tid}`) || 0) > 0) {
      tags.push({ label, tone });
    }
  }
  const markDefs = [
    [3, '反抗'],
    [2, '屈服'],
    [5, '淫纹'],
  ];
  for (const [mid, label] of markDefs) {
    const lv = era.get(`mark:${cid}:${mid}`) || 0;
    if (lv > 0) {
      let tagLabel = `${label}Lv${lv}`;
      if (mid === 5) {
        const lo = era.get(`portcflag:${cid}:淫纹部位·躯干`) || 0;
        const hi = era.get(`portcflag:${cid}:淫纹部位·肢颜`) || 0;
        let siteCount = 0;
        for (let i = 0; i < 13; i += 1) {
          const val = i < 7 ? (lo >>> (i * 3)) & 7 : (hi >>> ((i - 7) * 3)) & 7;
          if (val > 0) siteCount += 1;
        }
        if (siteCount > 1) tagLabel = `${label}Lv${lv}·${siteCount}处`;
      }
      tags.push({ label: tagLabel, tone: mid === 5 ? 'pink' : '' });
    }
  }
  return tags.slice(0, 5);
}

function scan_dungeon_state() {
  const heroByFloor = new Array(11).fill(0);
  const interByFloor = new Array(11).fill(0);
  let heroTotal = 0;
  let interTotal = 0;
  let outsideHeroes = 0;
  let guardCount = 0;
  let slaveCount = 0;

  for (const cid of era.getAddedCharacters()) {
    if (cid === 0) continue;
    const state = era.get(`cflag:${cid}:1`) || 0;
    if (state === 2) {
      const floor = era.get(`cflag:${cid}:501`) || 0;
      const prog = era.get(`cflag:${cid}:502`) || 0;
      if (floor <= 1 && prog === 0) {
        outsideHeroes += 1;
      } else if (floor >= 1 && floor <= 9) {
        heroByFloor[floor] += 1;
      }
      heroTotal += 1;
    } else if (state === 3) {
      const floor = era.get(`cflag:${cid}:501`) || 0;
      if (floor >= 1 && floor <= 9) {
        interByFloor[floor] += 1;
      }
      interTotal += 1;
    }
    if ((era.get(`ex_talent:${cid}:1`) || 0) > 0) guardCount += 1;
    if (state !== 2 && state !== 9) slaveCount += 1;
  }

  let totalMinions = 0;
  let guardMinions = 0;
  const floors = [];
  for (let floor = 1; floor <= 10; floor += 1) {
    let floorMinions = 0;
    for (let slot = 0; slot < 10; slot += 1) {
      floorMinions += era.get(`item:${(floor - 1) * 10 + slot + 100}`) || 0;
    }
    totalMinions += floorMinions;
    if (floor !== 10) {
      const facId = era.get(`flag:${floor + 349}`) || 0;
      floors.push({
        floor,
        minions: floorMinions,
        hero: heroByFloor[floor],
        inter: interByFloor[floor],
        facility: FACILITY_NAMES[facId] ?? '无',
      });
    } else {
      guardMinions = floorMinions;
    }
  }

  return {
    mazeLv: era.get('cflag:0:9') || 0,
    mazeExp: era.get('exp:0:80') || 0,
    trapLv: era.get('flag:85') || 0,
    totalMinions,
    guardTotal: guardMinions + guardCount,
    outsideHeroes,
    slaveCount,
    heroCount: heroTotal,
    interceptCount: interTotal,
    meatToilet: era.get('flag:83') || 0,
    exhibit: era.get('flag:84') || 0,
    floors,
  };
}

function get_prestige_grade(prestige) {
  if (prestige < 0) return '';
  if (prestige <= 20) return '【岌岌可危】';
  if (prestige <= 40) return '【动荡不安】';
  if (prestige <= 60) return '【略受质疑】';
  if (prestige <= 80) return '【相安无事】';
  return '【广受爱戴】';
}

function build_world_summary() {
  const dayCount = era_flag.day_count || 0;
  const isFullMoon = dayCount >= 12 && [13, 0, 1].includes((dayCount + 1) % 14);
  return {
    dateLabel: `第${Math.floor(dayCount / 365)}年 ${era_flag.month}月${era_flag.date}日（第${dayCount + 1}日）`,
    periodLabel: era_flag.time === 0 ? '上午' : '下午',
    moonNote: isFullMoon ? '《满月》' : '',
    gold: `${Number(era_flag.money || 0).toLocaleString('en-US')} G`,
  };
}

function build_sidebar_payload(dungeonScan, options = {}) {
  ensure_sidebar_refresh_hook();
  const scan = dungeonScan || scan_dungeon_state();
  const added = era.getAddedCharacters();

  let lvCapInfo = { cap: 35, stage_name: '', next_hint: '' };
  try {
    lvCapInfo = require('#/dungeon/dungeon-lvup').get_current_stage_lv_cap(0);
  } catch (_) {
    // fallback default cap
  }

  const masterLv = era.get('cflag:0:9') || 0;
  const prestige = era_exflag.prestige || 0;
  const masterBars = [
    build_hp_bar(0, '体力'),
    build_sp_bar(0, '气力'),
    {
      label: '威望',
      cur: Math.max(prestige, 0),
      max: PRESTIGE_BAR_MAX,
      overchargeCap: 200,
      variant: 'prestige',
      suffix: prestige > PRESTIGE_BAR_MAX ? '超载' : '',
    },
  ].filter(Boolean);

  const master = {
    name: chara_callname(0) || '魔王',
    levelText: `Lv.${masterLv} / 上限 Lv.${lvCapInfo.cap}`,
    levelTooltip: [lvCapInfo.stage_name, lvCapInfo.next_hint]
      .filter(Boolean)
      .join('\n'),
    bars: masterBars,
  };

  const tCid = era_flag.target;
  const isReverseMasterTarget =
    tCid === 0 && ((options && options.inTrain) || era_flag.player > 0);
  const target =
    (tCid >= 1 || isReverseMasterTarget) && added.includes(tCid)
      ? {
          cid: tCid,
          name: chara_callname(tCid) || (tCid === 0 ? '魔王' : ''),
          color: get_hero_name_color(tCid) || '',
          role: isReverseMasterTarget
            ? `Lv.${era.get(`cflag:${tCid}:9`) || 0} · 逆调教`
            : `Lv.${era.get(`cflag:${tCid}:9`) || 0}`,
          tags: collect_target_tags(tCid),
          bars: [
            build_hp_bar(tCid, '目标 体力'),
            build_sp_bar(tCid, '目标 气力'),
          ].filter(Boolean),
        }
      : { empty: true, name: '未指定' };

  const aCid = era_flag.assi;
  const assistant =
    aCid >= 1 && added.includes(aCid)
      ? {
          cid: aCid,
          name: chara_callname(aCid),
          color: get_hero_name_color(aCid) || '',
          role: `Lv.${era.get(`cflag:${aCid}:9`) || 0}`,
          bars: [
            build_hp_bar(aCid, '助手 体力'),
            build_sp_bar(aCid, '助手 气力'),
          ].filter(Boolean),
        }
      : { empty: true, name: '未指派' };

  return {
    world: build_world_summary(),
    master,
    target,
    assistant,
    dungeon: {
      stats: [
        { label: '迷宫 Lv', value: `Lv.${scan.mazeLv}` },
        { label: '陷阱 Lv', value: `Lv.${scan.trapLv}` },
        { label: '驻守魔物', value: `${scan.totalMinions} 只` },
        { label: '近卫兵', value: `${scan.guardTotal} 体` },
      ],
      alert: scan.heroCount > 0,
      status:
        scan.heroCount > 0
          ? `勇者入侵中：${scan.heroCount} 人（迎击 ${scan.interceptCount}）`
          : '无勇者入侵',
    },
  };
}

function build_dungeon_dossier_payload(dungeonScan) {
  const scan = dungeonScan || scan_dungeon_state();
  let heroBaseLv = 1;
  try {
    heroBaseLv =
      require('#/dungeon/dungeon-lvup').get_effective_hero_base_lv() + 1;
  } catch (_) {
    heroBaseLv = 1;
  }

  let homefrontSummary = '';
  let homefrontTooltip = '';
  let taxSummary = '';
  let taxTooltip = '';
  let prestigeTier = '';
  try {
    const boons = require('#/chara/chara-category').get_homefront_wife_boons();
    homefrontSummary =
      boons.active_wives && boons.active_wives.length > 0
        ? boons.active_wives.join(' / ')
        : '暂无生效';
    homefrontTooltip = boons.summary_text || '';
  } catch (_) {
    homefrontSummary = '';
  }
  try {
    const econ =
      require('#/chara/combat-aura-summary').get_economy_tax_breakdown();
    const rawTax = econ.tax_summary || '';
    taxSummary = rawTax.replace(/（[^）]*）\s*$/, '').trim() || rawTax;
    taxTooltip = econ.tooltip || rawTax;
    prestigeTier = `${econ.prestige_tier || ''}${econ.prestige_mult_str || ''}`;
  } catch (_) {
    taxSummary = '';
  }

  const traps = [];
  const itemKeys = new Set(era.get('itemkeys') || []);
  for (let id = 59; id <= 89; id += 1) {
    if (!itemKeys.has(id)) continue;
    const count = era.get(`item:${id}`) || 0;
    if (count > 0) {
      const name = era.get(`itemname:${id}`) || `陷阱#${id}`;
      traps.push({ id, name, count });
    }
  }

  const prestige = era_exflag.prestige || 0;
  return {
    overview: {
      ...scan,
      heroBaseLv,
      homefrontSummary,
      homefrontTooltip,
      taxSummary,
      taxTooltip,
      prestigeTier,
    },
    legionCrest: MONSTER_CRESTS.demon_legion,
    troopRaces: collect_dungeon_troop_races(era),
    traps,
    daily: {
      prestige,
      grade: get_prestige_grade(prestige),
    },
  };
}

function build_treasury_preview_payload() {
  const essence = era.get(`cflag:0:${CFLAG_SUCCUBUS_ESSENCE}`) || 0;
  const intelCount = era.get(`cflag:0:${CFLAG_INTEL_LETTER}`) || 0;
  const techLv = era.get('abl:0:12') || 0;
  const knowledge = KNOWLEDGE_TAGS.filter(
    ([id]) => (era.get(`talent:0:${id}`) || 0) === 1,
  ).map(([, label]) => label);

  const trainItems = [];
  for (let id = 0; id <= 58; id += 1) {
    const count = era.get(`item:${id}`) || 0;
    if (count > 0) {
      const name = era.get(`itemname:${id}`) || `道具#${id}`;
      trainItems.push({
        id,
        name,
        count,
        icon: get_item_icon_path(id, name),
      });
    }
  }

  const rings = [];
  const ringIds = [91];
  for (let id = 300; id <= 339; id += 1) ringIds.push(id);
  for (const id of ringIds) {
    const count = era.get(`item:${id}`) || 0;
    if (count > 0) {
      const name = era.get(`itemname:${id}`) || `魔导具#${id}`;
      rings.push({
        id,
        name,
        count,
        icon: get_item_icon_path(id, name),
      });
    }
  }

  const materials = [];
  try {
    const { ALCHEMY_MATERIALS } = require('#/system/atelier-homestead');
    for (const mat of ALCHEMY_MATERIALS) {
      const count = era.get(`cflag:0:${mat.cflag}`) || 0;
      if (count > 0) {
        materials.push({
          id: mat.idx,
          name: mat.name,
          icon: mat.icon || '',
          count,
        });
      }
    }
  } catch (_) {
    // atelier module unavailable
  }

  let armoryTypes = 0;
  let armoryTotal = 0;
  for (let id = 340; id <= 369; id += 1) {
    const count = era.get(`item:${id}`) || 0;
    if (count > 0) {
      armoryTypes += 1;
      armoryTotal += count;
    }
  }

  let seedTypes = 0;
  let seedTotal = 0;
  for (let id = 400; id <= 423; id += 1) {
    const count = era.get(`item:${id}`) || 0;
    if (count > 0) {
      seedTypes += 1;
      seedTotal += count;
    }
  }

  return {
    essence,
    essenceIcon: NAMED_ICONS.soul_crystal,
    intelCount,
    intelIcon: NAMED_ICONS.sealed_letter,
    techLv,
    knowledge,
    trainItems,
    rings,
    materials,
    armoryCount: { types: armoryTypes, total: armoryTotal },
    seedCount: { types: seedTypes, total: seedTotal },
  };
}

function build_hub_choices_payload(panel, advice, dungeonScan, treasury) {
  const byAcc = new Map();
  for (let i = 0; i < PANEL_ORDER.length; i += 1) {
    const acc = PANEL_ORDER[i];
    const item = panel ? panel[i] : undefined;
    if (Array.isArray(item)) {
      const [itemAcc, label, cfg] = item;
      const humanFallen = (era.get('flag:82') || 0) !== 0;
      const clearedOnce = (era.get('global:1') || 0) > 0;
      let desc =
        HUB_CARD_DESCS[itemAcc] ||
        (cfg && cfg.helpKey && topic_help(cfg.helpKey)) ||
        (cfg && cfg.title) ||
        '';
      if (itemAcc === 109 && humanFallen) {
        desc = '发兵征讨诸界与要塞，突破关隘可解锁威权等级上限并触发全军犒赏。';
      } else if (itemAcc === 115 && humanFallen) {
        desc = '集中办理地牢审讯、后宫剧场、孕育血脉、魔宫婚礼与远征督战等耗半日事务。';
      } else if (itemAcc === 996 && clearedOnce) {
        desc = '检阅跨周目保留的收集图鉴与魔王成就，达成自动发放魔玉。';
      }
      byAcc.set(acc, {
        acc: itemAcc,
        label,
        available: true,
        desc,
        isTurn: TURN_ACTIONS.includes(itemAcc),
      });
    } else {
      byAcc.set(acc, {
        acc,
        label: INSPECT_LABELS[acc] || PANEL_FALLBACK_LABELS[acc] || '',
        available: false,
        desc:
          HUB_LOCKED_DESCS[acc] ||
          HUB_CARD_DESCS[acc] ||
          '当前条件尚未达成，暂未解锁。',
        isTurn: TURN_ACTIONS.includes(acc),
      });
    }
  }

  const essenceCount = treasury
    ? Number(treasury.essence || 0)
    : era.get(`cflag:0:${CFLAG_SUCCUBUS_ESSENCE}`) || 0;
  const inspectMeta = {
    101: {
      badge: `在籍 ${dungeonScan ? dungeonScan.slaveCount : 0} 人`,
    },
    500: {
      badge: `精粹 ${essenceCount}`,
    },
    102: {
      badge: `迷宫 Lv.${dungeonScan ? dungeonScan.mazeLv : 0}`,
    },
  };

  const pick = (acc, modalId) => {
    const entry = byAcc.get(acc) || {
      acc,
      label: INSPECT_LABELS[acc] || String(acc),
      available: acc === 500,
      desc:
        HUB_CARD_DESCS[acc] ||
        (acc === 500 ? topic_help('items') || '' : ''),
      isTurn: TURN_ACTIONS.includes(acc),
    };
    const meta = inspectMeta[acc];
    return {
      ...entry,
      ...(INSPECT_LABELS[acc] ? { displayLabel: INSPECT_LABELS[acc] } : {}),
      ...(meta?.badge ? { badge: meta.badge } : {}),
      ...(modalId ? { modalId } : {}),
    };
  };

  const guideAcc = guide_target_acc();
  const starAcc = guideAcc !== 0 ? guideAcc : advice ? advice.acc : 0;

  let adviceBlock = null;
  if (guideAcc !== 0) {
    adviceBlock = {
      acc: guideAcc,
      urgent: false,
      isGuide: true,
      text: '★ 是露露姆请您这一步点击的入口。点进去看一眼再退回来，露露姆就接着往下讲♪',
    };
  } else if (advice && advice.line) {
    adviceBlock = {
      acc: advice.acc,
      urgent: Boolean(advice.urgent),
      isGuide: false,
      text: advice.line,
    };
  }

  const modalMap = {
    500: 'treasury-preview',
    102: 'dungeon-dossier',
  };

  return {
    starAcc,
    guideAcc,
    heroInvasionCount: dungeonScan ? dungeonScan.heroCount : 0,
    advice: adviceBlock,
    inspect: HUB_INSPECT_ACCS.map((acc) => pick(acc, modalMap[acc])),
    turnActions: HUB_TURN_ACCS.map((acc) => pick(acc)),
    manageActions: HUB_MANAGE_ACCS.map((acc) => pick(acc)),
    tradeActions: HUB_TRADE_ACCS.map((acc) => pick(acc)),
    systemActions: HUB_SYSTEM_ACCS.map((acc) => pick(acc)),
  };
}

function emit_hub_ui(panel, advice) {
  const dungeonScan = scan_dungeon_state();
  const sidebar = build_sidebar_payload(dungeonScan);
  const dossier = build_dungeon_dossier_payload(dungeonScan);
  const treasury = build_treasury_preview_payload();
  const hubChoices = build_hub_choices_payload(
    panel,
    advice,
    dungeonScan,
    treasury,
  );

  emit_ui('scene', {
    mode: 'hub',
    title: '魔王城王座厅',
    subtitle: `${sidebar.world.dateLabel} ${sidebar.world.periodLabel}`,
  });
  emit_ui('state', { slot: 'sidebar', data: sidebar });
  mark_sidebar_synced();
  emit_ui('panel', {
    id: 'dungeon-dossier',
    title: '地下城卷宗',
    data: dossier,
  });
  emit_ui('panel', {
    id: 'treasury-preview',
    title: '魔城宝库',
    data: treasury,
  });
  // Emit choices LAST so renderer hubLineWatermark covers all Hub lines cleanly.
  emit_ui('choices', { hub: hubChoices });
}

// ---- 左栏（侧栏）打印后实时同步 ---------------------------------------------
// text-style 在每次真交互（waitAnyKey / input）前会调一次刷新钩子；这里按一组
// 只读状态算指纹，变了才重推 sidebar payload，避免每段都重推造成闪烁。
// 实现体必须留在本模块：反向写在 text-style 里会形成
// text-style -> hub-ui-payload -> atelier-homestead -> text-style 的环，
// 触发 V28-B3（Top-SCC / Lazy-SCC 必须为 0）闸门。故改成这里反向注册钩子。
let last_sidebar_fingerprint = '';
let sidebar_hook_registered = false;

function compute_sidebar_fingerprint() {
  const g = (k) => {
    try {
      return era.get(k) || 0;
    } catch (_) {
      return 0;
    }
  };
  const added =
    typeof era.getAddedCharacters === 'function'
      ? era.getAddedCharacters()
      : [];
  const addedLen = Array.isArray(added) ? added.length : 0;
  const target = era_flag.target || 0;
  const assi = era_flag.assi || 0;
  let facHash = 0;
  for (let f = 350; f <= 358; f += 1) {
    facHash = (facHash * 31 + g(`flag:${f}`)) | 0;
  }
  return [
    g('flag:1'),
    g('flag:2'),
    era_flag.day_count || 0,
    era_flag.month || 0,
    era_flag.date || 0,
    era_flag.time || 0,
    era_flag.money || 0,
    g('base:0:0'),
    g('base:0:1'),
    g('cflag:0:9431'),
    g('cflag:0:9'),
    g('exflag:1'),
    g('exflag:99'),
    g('flag:85'),
    target,
    target > 0 ? g(`base:${target}:0`) : 0,
    target > 0 ? g(`base:${target}:1`) : 0,
    target > 0 ? g(`cflag:${target}:40`) : 0,
    assi,
    assi > 0 ? g(`base:${assi}:0`) : 0,
    assi > 0 ? g(`base:${assi}:1`) : 0,
    addedLen,
    facHash,
  ].join('|');
}

function mark_sidebar_synced() {
  last_sidebar_fingerprint = compute_sidebar_fingerprint();
}

function refresh_sidebar_after_print() {
  if (!ui_bridge || !ui_bridge.get_stats().installed) return;
  const added =
    typeof era.getAddedCharacters === 'function'
      ? era.getAddedCharacters()
      : [];
  if (!Array.isArray(added) || added.length < 1) return;
  const fp = compute_sidebar_fingerprint();
  if (fp === last_sidebar_fingerprint) return;
  last_sidebar_fingerprint = fp;
  ui_bridge.emit_ui('state', {
    slot: 'sidebar',
    data: build_sidebar_payload(),
  });
}

// 幂等注册：text-style 极早期可能尚未完成求值，故建 payload / 发 UI 时也再兜一次。
function ensure_sidebar_refresh_hook() {
  if (sidebar_hook_registered) return;
  try {
    const text_style = require('#/utils/text-style');
    if (text_style && typeof text_style.set_sidebar_refresh_hook === 'function') {
      text_style.set_sidebar_refresh_hook(refresh_sidebar_after_print);
      sidebar_hook_registered = true;
    }
  } catch (_) {
    // text-style 未就绪时静默跳过，下一次 build/emit 再试
  }
}

// 模块加载即尝试注册（hub 页与调教室 payload 都会走到本模块）
ensure_sidebar_refresh_hook();

module.exports = {
  build_sidebar_payload,
  build_dungeon_dossier_payload,
  build_treasury_preview_payload,
  build_hub_choices_payload,
  emit_hub_ui,
  mark_sidebar_synced,
};
