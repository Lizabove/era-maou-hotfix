/**
 * @file 魔城综合宝库与道具消耗中枢（page-treasury.js，v0.7.4 新增）。
 *
 * 解决痛点：
 *   1. 原本 `[500] 物品/技能` 仅展示调教道具(0..58)与戒指(300..339)，导致炼金素材、
 *      军械库武器、战斗防具、能力种子与秘药(400..423)分散在各处无法统一查看；
 *   2. 原本 `力之种子(404)`、`守之种子(405)`、`命之种子(407)`、`心之种子(408)`、`健体手册残页(423)` 等
 *      只能塞进角色随身 5 格行囊等下迷宫触发，无法在据点内直接给角色服用；
 *   3. 原本调教单场累计绝顶 ≥3 次产出的高阶资源【🔮淫魔精粹】(`cflag:0:9430`) 缺乏库存显示与花费出口。
 *
 * 入口：
 *   - 主菜单 `[500] 物品/技能`（内嵌渲染并接管交互按钮）
 *   - `[111] 设施·设备` -> `[500] 🎒 进入【魔城综合宝库】`
 *   - `[888] 魔城炼金工坊` -> `[500] 🎒 打开【魔城综合宝库】`（同时工坊内直接共享 `[701]~[704]` 精粹花费按钮）
 */

'use strict';

const era = require('#/era-electron');
const resonance = require('#/system/atelier-resonance');
const { return_bag_items } = require('#/system/ex-bag-storage');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { change_screen } = require('#/page/components/screen-change');
const { chara } = require('#/facade/chara');
const { chara_callname } = require('#/utils/callname-utils');
const { weapon_restore } = require('#/system/equip/weapon-restore');
const { EQUIP_DATABASE } = require('#/data/equip-database');
const { item_help } = require('#/utils/hover-help');
const { print_button_grid } = require('#/utils/button-grid');
const {
  filter_medicine_targets,
  get_medicine_need_summary,
  evaluate_medicine_target,
} = require('#/system/equip/medicine-target-filter');
const {
  CFLAG_CORE_LV,
  CFLAG_ACTIVE_RECIPE,
  CFLAG_MASTERY_EXP,
  ALCHEMY_MATERIALS,
  ALCHEMY_RECIPES,
  ensure_atelier_init,
  get_atelier_material,
  add_atelier_material,
  get_current_supervisor,
  count_dungeon_workshops,
} = require('#/system/atelier-homestead');
const { log_caught_error } = require('#/utils/safe-catch');
const {
  roster_numbers,
  sort_by_number,
  number_to_cid_map,
} = require('#/chara/chara-portcflag');
const {
  can_trigger_castle_daily,
  get_castle_intimacy_tier,
  apply_daily_favor,
} = require('#/event/daily-intimacy-gate');

const ESSENCE_INFUSION_CAP = 6;
const KEY_ESSENCE_INFUSION_COUNT = '精粹灌注次数';

function get_essence_infusion_count(cid) {
  return era.get(`portcflag:${cid}:${KEY_ESSENCE_INFUSION_COUNT}`) || 0;
}

function apply_battle_exp_and_lvup(cid, gain) {
  era.set(`exp:${cid}:80`, (era.get(`exp:${cid}:80`) || 0) + gain);
  const { get_current_stage_lv_cap, lvup } = require('#/dungeon/dungeon-lvup');
  const before_lv = era.get(`cflag:${cid}:9`) || 0;
  const gained_lv = lvup(cid);
  const after_lv = era.get(`cflag:${cid}:9`) || 0;
  if (gained_lv > 0) {
    weapon_restore(cid);
    return `（等级提升：Lv.${before_lv} → Lv.${after_lv}！）`;
  }
  const cap_info = get_current_stage_lv_cap(cid);
  if (after_lv >= cap_info.cap) {
    return `（已达当前阶段等级上限 Lv.${cap_info.cap}，溢出经验已暂存，突破上限后将自动结算）`;
  }
  return `（当前 Lv.${after_lv}，剩余升级经验 ${era.get(`exp:${cid}:80`) || 0}）`;
}

function clean_treasury_parens(text) {
  return String(text || '')
    .replace(/\s*[（(]\s*([^）)]*)\s*[）)]/g, (_, inner) => (inner ? ` / ${inner}` : ''))
    .replace(/\s+\/\s+([，。；：｜])/g, '$1');
}

/** 调教高阶资源【🔮淫魔精粹】存储位（与 juel-check.js 写入位 cflag:0:9430 严格一致） */
const { CFLAG_SUCCUBUS_ESSENCE } = resonance;
const CATALYSIS_HELP =
  '每炉消耗 2 枚淫魔精粹，代替素材完成一次当前主配方大成功，抽取两件产物，获 1.5 倍金币和 30 熟练度。重复神装逐件分解，同炉最多返 1 枚精粹。';

/**
 * 【2026-11-06 补】0..58 段里**有结算本体**、且必须「对着某个人用」的调教道具。
 *
 * 与 `[107] 购物` 的 `USE_ITEMS`（`page-item-shop.js:657` = `[29,30,31,33,40,41,45]`）
 * 是同一张表：那批道具在商店是「买下当场选人使用」，**买完就把 `item:${id}` 归零**，
 * 所以库存里从来留不住。而炼金工房的大成功池会直接把同一批道具写进 `item:${id}`
 * （`game/ere/system/atelier-homestead.js:189` 的 `pool_great: [40, 46, 30, 31, 420]`
 * 等），于是出现「炼金产出的排卵诱发剂看得见、用不掉」的死库存 —— 全库只有
 * `event_buy()` 一条 `use_item()` 消费点（`:793`），宝库的 400..423 也不含这一段。
 *
 * 这里补的是**使用入口**，结算仍调 `page-item-shop.js` 的 `apply_use_effect()` 本体
 * （延迟 require，避免与商店页互相加载），不复制任何效果逻辑。
 */
const TRAIN_ITEM_IDS = [29, 30, 31, 33, 40, 41, 45];

/** 宝库里「调教道具」按钮的输入码基址（`900 + item_id`，900..958 段） */
const TRAIN_ITEM_CODE_BASE = 900;

function get_succubus_essence() {
  return era.get(`cflag:0:${CFLAG_SUCCUBUS_ESSENCE}`) || 0;
}

/** 汇总所有角色名下自留装瓶的鲜榨魔乳库存（portcflag:cid:自留母乳瓶数） */
function list_kept_milk_stocks() {
  const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
  const rows = [];
  for (const cid of added) {
    if (cid <= 0) continue;
    const cnt = era.get(`portcflag:${cid}:自留母乳瓶数`) || 0;
    if (cnt > 0) {
      rows.push({ cid, name: chara_callname(cid), count: cnt });
    }
  }
  return rows;
}

function get_total_kept_milk_bottles() {
  return list_kept_milk_stocks().reduce((sum, r) => sum + r.count, 0);
}

function add_succubus_essence(delta) {
  const cur = get_succubus_essence();
  const next = Math.max(0, cur + delta);
  era.set(`cflag:0:${CFLAG_SUCCUBUS_ESSENCE}`, next);
  return next;
}

/**
 * 获取城内可受赐服用丹药/种子的角色列表（含 0 魔王本人及在城部下，排除入侵勇者 cflag:1===2 与拐走人员 cflag:1===5）。
 */
function get_castle_targets(include_maou = true) {
  const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
  const filtered = added.filter((cid) => {
    if (cid < 0) return false;
    if (
      cid >= 200 &&
      !(cid >= 201 && cid <= 210) &&
      (era.get(`talent:${cid}:220`) || 0) === 0 &&
      (era.get(`cflag:${cid}:9387`) || 0) === 0 &&
      (era.get(`ex_talent:${cid}:2`) || 0) === 0
    ) {
      return false;
    }
    if (cid === 0) return include_maou;
    const st = era.get(`cflag:${cid}:1`) ?? 0;
    // 严格排除：-1(除名) / 1(阵亡) / 2(敌军侵攻中) / 8(广场便器示众) / 9(被狂王军掳走) / 12(外派远征出击中) / 13(界域总督) / 14(圣灵堡垒镇守)
    if (st === -1 || st === 1 || st === 2 || st === 8 || st === 9 || st === 12 || st === 13 || st === 14) return false;
    return true;
  });
  return sort_by_number(filtered, roster_numbers());
}

/**
 * 400..423 道具在据点直接服用/赐予的即时效果配置表。
 */
const CONSUMABLE_DIRECT_EFFECTS = {
  400: {
    tag: '体力恢复',
    summary: '恢复体力 +500（满体时最大体力 +5）',
    apply(cid, count) {
      const max_hp = era.get(`maxbase:${cid}:0`) || 1000;
      const cur_hp = era.get(`base:${cid}:0`) || 0;
      const heal = 500 * count;
      if (cur_hp + heal > max_hp) {
        era.set(`maxbase:${cid}:0`, max_hp + 5 * count);
        era.set(`base:${cid}:0`, max_hp + 5 * count);
        return `体力完全回满，且药力滋养使最大体力上限永久 +${5 * count}！`;
      }
      era.set(`base:${cid}:0`, cur_hp + heal);
      return `体力恢复了 +${heal} 点！`;
    },
  },
  401: {
    tag: '气力恢复',
    summary: '恢复气力 +500（满气时最大气力 +5）',
    apply(cid, count) {
      const max_mp = era.get(`maxbase:${cid}:1`) || 1000;
      const cur_mp = era.get(`base:${cid}:1`) || 0;
      const heal = 500 * count;
      if (cur_mp + heal > max_mp) {
        era.set(`maxbase:${cid}:1`, max_mp + 5 * count);
        era.set(`base:${cid}:1`, max_mp + 5 * count);
        return `气力完全回满，且魔力浸润使最大气力上限永久 +${5 * count}！`;
      }
      era.set(`base:${cid}:1`, cur_mp + heal);
      return `气力恢复了 +${heal} 点！`;
    },
  },
  402: {
    tag: '杖力愈合',
    summary: '恢复体力 +600，最大体力永久 +10',
    apply(cid, count) {
      const max_hp = (era.get(`maxbase:${cid}:0`) || 1000) + 10 * count;
      era.set(`maxbase:${cid}:0`, max_hp);
      era.set(`base:${cid}:0`, Math.min(max_hp, (era.get(`base:${cid}:0`) || 0) + 600 * count));
      return `恢复体力 +${600 * count}，且最大体力上限永久 +${10 * count}！`;
    },
  },
  403: {
    tag: '精神共鸣',
    summary: '恢复气力 +600，最大气力永久 +10',
    apply(cid, count) {
      const max_mp = (era.get(`maxbase:${cid}:1`) || 1000) + 10 * count;
      era.set(`maxbase:${cid}:1`, max_mp);
      era.set(`base:${cid}:1`, Math.min(max_mp, (era.get(`base:${cid}:1`) || 0) + 600 * count));
      return `恢复气力 +${600 * count}，且最大气力上限永久 +${10 * count}！`;
    },
  },
  404: {
    tag: '永久加攻',
    summary: '永久提升基础攻击力 ATK +1',
    apply(cid, count) {
      const gain = 1 * count;
      era.set(`cflag:${cid}:13`, (era.get(`cflag:${cid}:13`) || 0) + gain);
      weapon_restore(cid);
      return `永久基础攻击力提升了 +${gain} 点（当前实战攻击力：${chara(cid).dungeon.攻击力 || 0}）！`;
    },
  },
  405: {
    tag: '永久加防',
    summary: '永久提升基础防御力 DEF +1',
    apply(cid, count) {
      const gain = 1 * count;
      era.set(`cflag:${cid}:14`, (era.get(`cflag:${cid}:14`) || 0) + gain);
      weapon_restore(cid);
      return `永久基础防御力提升了 +${gain} 点（当前实战防御力：${chara(cid).dungeon.防御力 || 0}）！`;
    },
  },
  406: {
    tag: '实战历练',
    summary: '立即获得升级经验 EXP +50 并结算升级',
    apply(cid, count) {
      const gain = 50 * count;
      const lv_note = apply_battle_exp_and_lvup(cid, gain);
      return `战斗经验（升级经验）增加了 +${gain} 点${lv_note}`;
    },
  },
  407: {
    tag: '永久加血',
    summary: '永久提升最大体力上限 MAXHP +10',
    apply(cid, count) {
      const gain = 10 * count;
      const next_max = (era.get(`maxbase:${cid}:0`) || 1000) + gain;
      era.set(`maxbase:${cid}:0`, next_max);
      era.set(`base:${cid}:0`, Math.min(next_max, (era.get(`base:${cid}:0`) || 0) + gain));
      return `永久最大体力上限提升了 +${gain} 点（当前上限：${next_max}）！`;
    },
  },
  408: {
    tag: '永久加魔',
    summary: '永久提升最大气力上限 MAXMP +5',
    apply(cid, count) {
      const gain = 5 * count;
      const next_max = (era.get(`maxbase:${cid}:1`) || 1000) + gain;
      era.set(`maxbase:${cid}:1`, next_max);
      era.set(`base:${cid}:1`, Math.min(next_max, (era.get(`base:${cid}:1`) || 0) + gain));
      return `永久最大气力上限提升了 +${gain} 点（当前上限：${next_max}）！`;
    },
  },
  409: {
    tag: '高阶历练',
    summary: '立即获得升级经验 EXP +150 并结算升级',
    apply(cid, count) {
      const gain = 150 * count;
      const lv_note = apply_battle_exp_and_lvup(cid, gain);
      return `战斗经验（升级经验）大幅增加了 +${gain} 点${lv_note}`;
    },
  },
  410: {
    tag: '圣水洗礼',
    summary: '净化寄生虫、恢复气力 +400，永久攻防 +1',
    apply(cid, count) {
      era.set(`cflag:${cid}:38`, 0);
      const max_mp = era.get(`maxbase:${cid}:1`) || 1000;
      era.set(`base:${cid}:1`, Math.min(max_mp, (era.get(`base:${cid}:1`) || 0) + 400 * count));
      era.set(`cflag:${cid}:13`, (era.get(`cflag:${cid}:13`) || 0) + count);
      era.set(`cflag:${cid}:14`, (era.get(`cflag:${cid}:14`) || 0) + count);
      weapon_restore(cid);
      return `体内异常已净化，恢复气力 +${400 * count}，且圣水淬体使永久基础攻防各 +${count}！`;
    },
  },
  411: {
    tag: '秘宝折现',
    summary: '开启获得 +1,000G 军费；仅对已破冰角色额外赋予屈服宝珠 +500、好感 +100（未陷落受日常软顶限制）',
    apply(cid, count) {
      const gold = 1000 * count;
      era_flag.money += gold;
      era_exflag.legit_money += gold;
      if (cid > 0) {
        if (get_castle_intimacy_tier(cid) < 1) {
          return `开启宝石箱获得军费 +${gold} G（【${chara_callname(cid)}】尚未经魔王亲手调教破冰，仅凭财宝无法令其动摇，未获得屈服宝珠与好感）！`;
        }
        era.set(`juel:${cid}:6`, (era.get(`juel:${cid}:6`) || 0) + 500 * count);
        const fav_res = apply_daily_favor(cid, 100 * count);
        const cap_note =
          fav_res.capped && fav_res.applied < 100 * count ? '（未陷落日常好感已达软顶）' : '';
        return `开启宝石箱获得军费 +${gold} G，且【${chara_callname(cid)}】屈服宝珠 +${500 * count}、好感度 +${fav_res.applied}${cap_note}！`;
      }
      return `开启宝石箱获得军费 +${gold} G！`;
    },
  },
  412: {
    tag: '暗影淬体',
    summary: '炼化永久提升基础攻防各 +1、最大气力 +15',
    apply(cid, count) {
      era.set(`cflag:${cid}:13`, (era.get(`cflag:${cid}:13`) || 0) + count);
      era.set(`cflag:${cid}:14`, (era.get(`cflag:${cid}:14`) || 0) + count);
      era.set(`maxbase:${cid}:1`, (era.get(`maxbase:${cid}:1`) || 1000) + 15 * count);
      weapon_restore(cid);
      return `炼化药力，永久提升基础攻击力 +${count}、基础防御力 +${count}、最大气力 +${15 * count}！`;
    },
  },
  413: {
    tag: '英雄觉醒',
    summary: '炼化永久提升基础攻击力 +2、基础防御力 +2',
    apply(cid, count) {
      const gain = 2 * count;
      era.set(`cflag:${cid}:13`, (era.get(`cflag:${cid}:13`) || 0) + gain);
      era.set(`cflag:${cid}:14`, (era.get(`cflag:${cid}:14`) || 0) + gain);
      weapon_restore(cid);
      return `英雄药力融入血脉，永久基础攻击力 +${gain}、基础防御力 +${gain}！`;
    },
  },
  414: {
    tag: '圣疗强体',
    summary: '体力 100% 回满，且永久提升最大体力 MAXHP +25',
    apply(cid, count) {
      const gain = 25 * count;
      const next_max = (era.get(`maxbase:${cid}:0`) || 1000) + gain;
      era.set(`maxbase:${cid}:0`, next_max);
      era.set(`base:${cid}:0`, next_max);
      return `体力瞬间 100% 完全回满，且最大体力上限永久提升 +${gain}（当前上限：${next_max}）！`;
    },
  },
  415: {
    tag: '高阶复原',
    summary: '体力气力双双 +800，净化寄生虫，并消减 1 级反抗刻印',
    apply(cid, count) {
      era.set(`cflag:${cid}:38`, 0);
      const max_hp = era.get(`maxbase:${cid}:0`) || 1000;
      const max_mp = era.get(`maxbase:${cid}:1`) || 1000;
      era.set(`base:${cid}:0`, Math.min(max_hp, (era.get(`base:${cid}:0`) || 0) + 800 * count));
      era.set(`base:${cid}:1`, Math.min(max_mp, (era.get(`base:${cid}:1`) || 0) + 800 * count));
      let rebel_msg = '';
      if (cid > 0) {
        const cur_rebel = era.get(`mark:${cid}:3`) || 0;
        if (cur_rebel > 0) {
          const next_rebel = Math.max(0, cur_rebel - count);
          era.set(`mark:${cid}:3`, next_rebel);
          rebel_msg = `，反抗刻印消减至 Lv.${next_rebel}`;
        }
      }
      return `体力与气力各恢复 +${800 * count}${rebel_msg}！`;
    },
  },
  416: {
    tag: '巨人蛮力',
    summary: '炼化永久提升基础攻击力 ATK +2、最大体力 +20',
    apply(cid, count) {
      era.set(`cflag:${cid}:13`, (era.get(`cflag:${cid}:13`) || 0) + 2 * count);
      era.set(`maxbase:${cid}:0`, (era.get(`maxbase:${cid}:0`) || 1000) + 20 * count);
      weapon_restore(cid);
      return `巨人之力淬炼筋骨，永久基础攻击力 +${2 * count}、最大体力 +${20 * count}！`;
    },
  },
  417: {
    tag: '疾风刻印',
    summary: '永久提升基础攻击力 +2、防御力 +1，并获升级经验 +120 且结算升级',
    apply(cid, count) {
      era.set(`cflag:${cid}:13`, (era.get(`cflag:${cid}:13`) || 0) + 2 * count);
      era.set(`cflag:${cid}:14`, (era.get(`cflag:${cid}:14`) || 0) + count);
      const lv_note = apply_battle_exp_and_lvup(cid, 120 * count);
      weapon_restore(cid);
      return `疾风魔力灌体，永久攻击力 +${2 * count}、防御力 +${count}，战斗经验 +${120 * count}${lv_note}`;
    },
  },
  418: {
    tag: '古币传承',
    summary: '立即获得升级经验 EXP +500 并结算升级，另折算古币津贴 +800G',
    apply(cid, count) {
      const exp_gain = 500 * count;
      const gold_gain = 800 * count;
      const lv_note = apply_battle_exp_and_lvup(cid, exp_gain);
      era_flag.money += gold_gain;
      era_exflag.legit_money += gold_gain;
      return `吸收古币魔力获得战斗经验 +${exp_gain}，并回收古币金砂 +${gold_gain} G${lv_note}`;
    },
  },
  419: {
    tag: '圣佑坚甲',
    summary: '永久提升基础防御力 DEF +2、最大体力 +25',
    apply(cid, count) {
      era.set(`cflag:${cid}:14`, (era.get(`cflag:${cid}:14`) || 0) + 2 * count);
      era.set(`maxbase:${cid}:0`, (era.get(`maxbase:${cid}:0`) || 1000) + 25 * count);
      weapon_restore(cid);
      return `护符圣光融入体表，永久基础防御力 +${2 * count}、最大体力 +${25 * count}！`;
    },
  },
  420: {
    tag: '魅魔熏香',
    summary: '部下欲情宝珠 +500、恭顺宝珠 +300、好感 +120（魔王用回气力 +400）',
    apply(cid, count) {
      if (cid === 0) {
        const max_mp = era.get('maxbase:0:1') || 1000;
        const cur_mp = chara(0).dungeon.气力;
        if (cur_mp < max_mp) {
          chara(0).dungeon.气力 = Math.min(max_mp, cur_mp + 400 * count);
        }
        return `魔王吸入魅魔迷情香，气力恢复 +${400 * count}！`;
      }
      era.set(`juel:${cid}:5`, (era.get(`juel:${cid}:5`) || 0) + 500 * count);
      era.set(`juel:${cid}:4`, (era.get(`juel:${cid}:4`) || 0) + 300 * count);
      era.set(`cflag:${cid}:2`, (era.get(`cflag:${cid}:2`) || 0) + 120 * count);
      return `甜腻熏香沁入心脾，欲情宝珠 +${500 * count}、恭顺宝珠 +${300 * count}、好感度 +${120 * count}！`;
    },
  },
  421: {
    tag: '信仰圣盾',
    summary: '永久提升基础防御力 DEF +2、最大气力 +20',
    apply(cid, count) {
      era.set(`cflag:${cid}:14`, (era.get(`cflag:${cid}:14`) || 0) + 2 * count);
      era.set(`maxbase:${cid}:1`, (era.get(`maxbase:${cid}:1`) || 1000) + 20 * count);
      weapon_restore(cid);
      return `信仰护盾铭刻全身，永久基础防御力 +${2 * count}、最大气力 +${20 * count}！`;
    },
  },
  422: {
    tag: '幻影潜能',
    summary: '永久提升基础攻击力 +2、基础防御力 +1、最大气力 +15',
    apply(cid, count) {
      era.set(`cflag:${cid}:13`, (era.get(`cflag:${cid}:13`) || 0) + 2 * count);
      era.set(`cflag:${cid}:14`, (era.get(`cflag:${cid}:14`) || 0) + count);
      era.set(`maxbase:${cid}:1`, (era.get(`maxbase:${cid}:1`) || 1000) + 15 * count);
      weapon_restore(cid);
      return `幻影药力觉醒，永久基础攻击力 +${2 * count}、防御力 +${count}、最大气力 +${15 * count}！`;
    },
  },
  423: {
    tag: '深渊秘典',
    summary: '永久提升基础攻击力 +3、基础防御力 +3、最大体力 +30',
    apply(cid, count) {
      const gain = 3 * count;
      era.set(`cflag:${cid}:13`, (era.get(`cflag:${cid}:13`) || 0) + gain);
      era.set(`cflag:${cid}:14`, (era.get(`cflag:${cid}:14`) || 0) + gain);
      era.set(`maxbase:${cid}:0`, (era.get(`maxbase:${cid}:0`) || 1000) + 30 * count);
      weapon_restore(cid);
      return `研读健体手册残页，永久基础攻击力 +${gain}、基础防御力 +${gain}、最大体力 +${30 * count}！`;
    },
  },
};

/** 400..423 中「纯四大能力种子 + 健体手册残页」集合 */
const CORE_SEED_ITEM_IDS = [404, 405, 407, 408, 423];
/** 400..423 中「所有永久属性种子与强化秘药（永久提升攻/防/最大体力/最大气力）」集合 */
const PERMANENT_STAT_ITEM_IDS = [
  402, 403, 404, 405, 407, 408, 410, 412, 413, 414, 416, 417, 419, 421, 422, 423,
];
/** 400..423 中「经验历练类道具」集合 */
const EXP_CONSUMABLE_ITEM_IDS = [406, 409, 418];

function list_held_consumables(filter_ids = null) {
  const allow = filter_ids ? new Set(filter_ids) : null;
  const rows = [];
  for (let id = 400; id <= 423; id += 1) {
    if (allow && !allow.has(id)) continue;
    if (!CONSUMABLE_DIRECT_EFFECTS[id]) continue;
    const cnt = era.get(`item:${id}`) || 0;
    if (cnt <= 0) continue;
    rows.push({
      id,
      count: cnt,
      name: era.get(`itemname:${id}`) || `道具${id}`,
      eff: CONSUMABLE_DIRECT_EFFECTS[id],
    });
  }
  return rows;
}

/**
 * 统计城内待机人员（不含魔王）随身 5 格行囊中可收缴的 EX 战利品数量。
 */
function count_captive_bag_items() {
  return return_bag_items({ preview: true }).ids.length;
}

/** 收缴以实际入库为准；没有入库不发密函，也不推进悬赏。 */
async function sweep_captive_bags() {
  const { ids, kept } = return_bag_items();
  const collected = ids.length;
  const retained = kept ? `同类库存已满，${kept} 件留在原行囊。` : '';
  if (collected > 0) {
    const names = ids.slice(0, 6).map(id => era.get(`itemname:${id}`) || `道具${id}`);
    era.set('cflag:0:9425', (era.get('cflag:0:9425') || 0) + 1);
    try {
      await require('#/system/quest-bus').quest_report('seize_loot');
    } catch (_) {
      log_caught_error('page/page-treasury:sweep_captive_bags', _);
    }
    await era.printAndWait(
      `★ 已从城内待机人员随身行囊中收缴并免费鉴定了 ${collected} 件战利品（${names.join('、')}${collected > 6 ? ' 等' : ''}）存入宝库，并从随身家书与军令中搜获了 1 份【敌情弱点密函】（当前持有：${era.get('cflag:0:9425')} 份）！${retained}`,
    );
  } else {
    await era.printAndWait(retained || '当前城内待机人员的随身行囊中没有可收缴的道具。');
  }
}

/**
 * 渲染【🔮淫魔精粹】四大花费按钮区块（供 [500] 宝库与 [888] 炼金工坊共用）。
 */
function draw_succubus_essence_section() {
  const essence = get_succubus_essence();
  era.print([
    {
      content: `【调教高阶结晶 / 淫魔精粹】持有 ${essence} 枚`,
      color: '#ff99ff',
      fontWeight: 'bold',
    },
    {
      content: '　- 绝顶 ≥3 次调教结算凝练 1~3 枚，3A 天赋额外 +1 / 不占时段 / 悬停查看批量效果',
      color: '#cccccc',
    },
  ]);
  print_button_grid(
    [
      [
        701,
        '汲取精粹/魔力超载 / 耗1枚',
        {
          disabled: essence < 1,
          title: '每 1 枚【淫魔精粹】为魔王恢复 500 点气力（可超载至上限 150%）与 300 点体力，并永久提升最大气力上限 +15；持有 ≥2 枚时支持批量或一键全部使用。',
        },
      ],
      [
        702,
        '精粹灌注/魅魔洗礼 / 耗2枚',
        {
          disabled: essence < 2,
          title: '需亲手调教破冰深化（≥2次且反抗≤1，或已陷落），每角色限 6 次；每 2 枚赋予欲情/恭顺宝珠各 +600、好感 +100（未陷落受日常软顶限制）并恢复体力 200（不再加永久攻防/上限或消反抗刻印）。',
        },
      ],
      [
        703,
        '精粹催化/必大成功 / 耗2枚',
        {
          disabled: essence < 2,
          title: CATALYSIS_HELP,
        },
      ],
      [
        704,
        '精粹凝晶/点化灵材 / 耗3枚',
        {
          disabled: essence < 3,
          title: '每 3 枚【淫魔精粹】直接点化为星辉以太核×1、黄金树液×2、秘银矿簇×2，以及可当场服用的【力之种子】×1 与【守之种子】×1，支持批量点化。',
        },
      ],
    ].map(([acc, label, cfg]) => [acc, label, { ...cfg, title: clean_treasury_parens(cfg.title) }]),
    2,
  );
}

/**
 * 当持有精粹数足够执行 2 次及以上时，弹出批量档位（1 / 5 / 10 / 全部 / 自定义）选择；
 * 仅够 1 次时直接返回 1（免多余点击）。
 *
 * @param {string} action_label
 * @param {number} unit_cost 单次消耗精粹枚数
 * @param {number} total_essence 当前总持有枚数
 * @returns {Promise<number>} 实际执行次数（0 表示取消）
 */
async function prompt_essence_batch_count(action_label, unit_cost, total_essence) {
  const max_batches = Math.floor(total_essence / unit_cost);
  if (max_batches <= 0) return 0;
  if (max_batches === 1) return 1;

  era.drawLine();
  era.print(
    `请选择【${action_label}】的执行次数（当前持有 ${total_essence} 枚精粹，单次消耗 ${unit_cost} 枚，最多可执行 ${max_batches} 次）：`,
  );
  era.printButton(`使用 1 次（消耗 ${unit_cost} 枚精粹）`, 1);
  if (max_batches >= 5 && max_batches !== 5) {
    era.printButton(`批量 5 次（消耗 ${5 * unit_cost} 枚精粹）`, 5);
  }
  if (max_batches >= 10 && max_batches !== 10) {
    era.printButton(`批量 10 次（消耗 ${10 * unit_cost} 枚精粹）`, 10);
  }
  era.printButton(
    `一键全部投入（共 ${max_batches} 次，消耗 ${max_batches * unit_cost} 枚精粹）`,
    max_batches,
  );
  era.printButton(`自定义输入次数（1 ~ ${max_batches} 次）`, 888);
  era.printButton('取消返回', 999);

  const sel = Number(await era.input());
  if (sel === 999) return 0;
  if (sel === 888) {
    era.print(`请输入要执行的次数（1 ~ ${max_batches}，输入 0 取消）：`);
    const custom = Number(await era.input({ useRule: false }));
    if (!Number.isFinite(custom) || custom <= 0) return 0;
    return Math.min(max_batches, Math.max(1, Math.floor(custom)));
  }
  if (!Number.isFinite(sel) || sel <= 0) {
    return 1;
  }
  return Math.min(max_batches, Math.max(1, Math.floor(sel)));
}

/**
 * 处理【🔮淫魔精粹】701..704 花费逻辑（供 [500] 宝库与 [888] 炼金工坊共用，支持批量使用）。
 * @param {number} sel
 * @returns {Promise<boolean>} 是否命中并处理了 701..704
 */
async function spend_succubus_essence(sel) {
  const essence = get_succubus_essence();
  if (sel === 701) {
    if (essence < 1) {
      await era.printAndWait('【淫魔精粹】不足 1 枚（调教中令目标单场累计绝顶 ≥3 次即可产出）！');
      return true;
    }
    const batches = await prompt_essence_batch_count('汲取精粹/魔力超载沸腾', 1, essence);
    if (batches <= 0) return true;
    add_succubus_essence(-1 * batches);
    const prev_max_mp = era.get('maxbase:0:1') || 1000;
    const raw_base_mp = era.get('base:0:1') || 0;
    const prev_over_mp = era.get('cflag:0:9431') || 0;
    const cur_mp =
      raw_base_mp > prev_max_mp
        ? raw_base_mp
        : raw_base_mp + (raw_base_mp >= prev_max_mp ? prev_over_mp : 0);
    const mp_cap_gain = 15 * batches;
    const next_max_mp = prev_max_mp + mp_cap_gain;
    era.set('maxbase:0:1', next_max_mp);
    const cap_mp = Math.floor(next_max_mp * 1.5);
    const next_mp = Math.min(cap_mp, cur_mp + 500 * batches);
    era.set('base:0:1', next_mp);
    era.set('cflag:0:9431', next_mp > next_max_mp ? next_mp - next_max_mp : 0);
    const max_hp = era.get('maxbase:0:0') || 1000;
    const next_hp = Math.min(max_hp, (era.get('base:0:0') || 0) + 300 * batches);
    era.set('base:0:0', next_hp);
    await era.printAndWait(
      `魔王捏碎 ${batches} 枚【淫魔精粹】尽数吸入体内！精纯魔力在经脉中轰鸣沸腾——气力恢复至 ${next_mp}/${next_max_mp}（永久气力上限 +${mp_cap_gain}），体力恢复至 ${next_hp}/${max_hp}！`,
    );
    return true;
  }

  if (sel === 702) {
    if (essence < 2) {
      await era.printAndWait('【淫魔精粹】不足 2 枚！');
      return true;
    }
    const targets = get_castle_targets(false);
    if (targets.length === 0) {
      await era.printAndWait('当前城内没有可灌注的部下或俘虏。');
      return true;
    }
    const numbers = roster_numbers();
    const by_num = number_to_cid_map(targets, numbers);
    await change_screen();
    era.print(
      `请选择要接受【淫魔精粹/魅魔洗礼】的角色（需亲手调教破冰深化 ≥2 次且反抗≤1 或已陷落｜每角色限 ${ESSENCE_INFUSION_CAP} 次｜单次消耗 2 枚）：`,
    );
    era.drawLine();
    for (const cid of targets) {
      const cname = chara_callname(cid);
      const lv = era.get(`cflag:${cid}:9`) || 1;
      const fav = era.get(`cflag:${cid}:2`) || 0;
      const tier_ok = can_trigger_castle_daily(cid, { minTier: 2, maxRebel: 1 });
      const used = get_essence_infusion_count(cid);
      const cap_ok = used < ESSENCE_INFUSION_CAP;
      const num = numbers.get(cid) ?? cid;
      const status_tag = !tier_ok
        ? '未破冰深化（需亲手调教≥2次且反抗≤1）'
        : !cap_ok
          ? `已达灌注上限 ${used}/${ESSENCE_INFUSION_CAP}`
          : `已灌注 ${used}/${ESSENCE_INFUSION_CAP}|好感：${fav}`;
      era.printButton(`${cname}（Lv.${lv}|${status_tag}）`, num, {
        disabled: !tier_ok || !cap_ok,
      });
    }
    era.drawLine();
    era.printButton('取消返回', 999);
    const raw_picked = await era.input();
    if (raw_picked === 999) return true;
    const picked = by_num.get(raw_picked);
    if (picked === undefined || !targets.includes(picked)) return true;

    if (!can_trigger_castle_daily(picked, { minTier: 2, maxRebel: 1 })) {
      await era.printAndWait(
        `【${chara_callname(picked)}】尚未完成魔王亲手破冰深化（需调教 ≥2 次、已破冰且反抗刻印 ≤1，或已陷落），无法接受精粹灌注！`,
      );
      return true;
    }
    const used = get_essence_infusion_count(picked);
    const remaining_cap = ESSENCE_INFUSION_CAP - used;
    if (remaining_cap <= 0) {
      await era.printAndWait(
        `【${chara_callname(picked)}】的精粹灌注次数已达上限（${used}/${ESSENCE_INFUSION_CAP}），无法继续灌注！`,
      );
      return true;
    }

    const max_usable_essence = Math.min(essence, remaining_cap * 2);
    const batches = await prompt_essence_batch_count(
      `对【${chara_callname(picked)}】执行眷属魅魔洗礼（剩余额度 ${remaining_cap} 次）`,
      2,
      max_usable_essence,
    );
    const actual_batches = Math.min(batches, remaining_cap);
    if (actual_batches <= 0) return true;

    add_succubus_essence(-2 * actual_batches);
    const next_used = used + actual_batches;
    era.set(`portcflag:${picked}:${KEY_ESSENCE_INFUSION_COUNT}`, next_used);
    era.set(`juel:${picked}:5`, (era.get(`juel:${picked}:5`) || 0) + 600 * actual_batches);
    era.set(`juel:${picked}:4`, (era.get(`juel:${picked}:4`) || 0) + 600 * actual_batches);
    const fav_res = apply_daily_favor(picked, 100 * actual_batches);
    const cap_note =
      fav_res.capped && fav_res.applied < 100 * actual_batches ? '（未陷落日常好感已达软顶）' : '';
    const cur_max_hp = era.get(`maxbase:${picked}:0`) || 1000;
    const prev_hp = era.get(`base:${picked}:0`) || 0;
    const next_hp = Math.min(cur_max_hp, prev_hp + 200 * actual_batches);
    era.set(`base:${picked}:0`, next_hp);
    await era.printAndWait(
      `${2 * actual_batches} 枚【淫魔精粹】（共 ${actual_batches} 次洗礼，${next_used}/${ESSENCE_INFUSION_CAP}）化作绯红魔纹没入【${chara_callname(picked)}】体内！欲情宝珠 +${600 * actual_batches}、恭顺宝珠 +${600 * actual_batches}、好感度 +${fav_res.applied}${cap_note}，体力恢复至 ${next_hp}/${cur_max_hp}！`,
    );
    if (picked > 0) {
      try {
        require('#/event/line-expedition-bosses').on_boss_treasury_gift(picked, 'essence', actual_batches);
        const { check_sellassiable } = require('#/system/stronghold/sale');
        const { check_specialskil } = require('#/event/get-specialtalent');
        await check_sellassiable(picked);
        await check_specialskil(picked);
      } catch (_) {
        log_caught_error('page/page-treasury:spend_succubus_essence_702', _);
      }
    }
    return true;
  }

  if (sel === 703) {
    if (essence < 2) {
      await era.printAndWait('【淫魔精粹】不足 2 枚！');
      return true;
    }
    const batches = await prompt_essence_batch_count('精粹催化/大釜必定大成功加炼', 2, essence);
    if (batches <= 0) return true;
    // 整批先付，不能把尚未产生的返还算入本次可用次数。
    if (get_succubus_essence() < 2 * batches) {
      await era.printAndWait('精粹已不足，未开始催化。');
      return true;
    }
    const sup = get_current_supervisor();
    add_succubus_essence(-2 * batches);
    const active_id = era.get(`cflag:0:${CFLAG_ACTIVE_RECIPE}`) || 1;
    const recipe = ALCHEMY_RECIPES.find((r) => r.id === active_id) || ALCHEMY_RECIPES[0];
    const ws_cnt = count_dungeon_workshops();
    const total_mult = 1 + (sup.yield_pct + ws_cnt * 15) / 100;
    const base_gold = Math.floor(recipe.base_gold * total_mult * 1.5) * batches;
    era.set(
      `cflag:0:${CFLAG_MASTERY_EXP}`,
      (era.get(`cflag:0:${CFLAG_MASTERY_EXP}`) || 0) + 30 * batches,
    );

    const pool = recipe.pool_great || recipe.item_pool || [404, 405];
    const drop_counts = new Map();
    const bonus = resonance.summary();
    const draw = () => pool[Math.floor(Math.random() * pool.length)];
    for (let b = 0; b < batches; b += 1) {
      for (const { id, count } of resonance.grant_furnace([draw(), draw()], bonus)) {
        drop_counts.set(id, (drop_counts.get(id) || 0) + count);
      }
    }
    const gold_gain = resonance.credit(base_gold, bonus);
    const drop_summary = [...drop_counts.entries()]
      .map(([id, cnt]) => `【${era.get(`itemname:${id}`) || `道具${id}`}】×${cnt}`)
      .join('、');
    const stored = drop_summary ? `｜宝库入库：${drop_summary}` : '';
    await era.printAndWait(
      `投入 ${2 * batches} 枚精粹，连续催化【${recipe.name}】${batches} 炉大成功！炼金收益 +${gold_gain} G、熟练度 EXP +${30 * batches}${stored}${resonance.receipt(bonus)}`,
    );
    return true;
  }

  if (sel === 704) {
    if (essence < 3) {
      await era.printAndWait('【淫魔精粹】不足 3 枚！');
      return true;
    }
    const batches = await prompt_essence_batch_count('精粹凝晶/点化高阶灵材与双种子', 3, essence);
    if (batches <= 0) return true;
    ensure_atelier_init();
    add_succubus_essence(-3 * batches);
    add_atelier_material(5, 1 * batches); // 星辉以太核 ×1
    add_atelier_material(4, 2 * batches); // 黄金树液 ×2
    add_atelier_material(3, 2 * batches); // 秘银矿簇 ×2
    era.set('item:404', Math.min(99, (era.get('item:404') || 0) + 1 * batches));
    era.set('item:405', Math.min(99, (era.get('item:405') || 0) + 1 * batches));
    await era.printAndWait(
      `${3 * batches} 枚【淫魔精粹】（共 ${batches} 组）凝晶点化完成！已入库：星辉以太核×${batches}、黄金树液×${2 * batches}、秘银矿簇×${2 * batches}，以及【力之种子】×${batches}、【守之种子】×${batches}！`,
    );
    return true;
  }

  return false;
}

// 文字页与现代宝库共用装备表。仓库不绑定角色，只展示未强化的物品属性。
function build_armory_stock() {
  const weapons = [];
  const armors = [];
  for (const [equipId, data] of Object.entries(EQUIP_DATABASE)) {
    if (data.部位 !== 0 && data.部位 !== 2) continue;
    const id = Number(equipId) + 300;
    const count = era.get(`item:${id}`) || 0;
    if (count <= 0) continue;
    const isArmor = data.部位 === 2;
    const name = era.get(`itemname:${id}`) || `${isArmor ? '防具' : '武器'}${id}`;
    const stat = isArmor ? `DEF+${data.防御力}` : `伤害倍率 ${data.伤害强化}%`;
    const label = `${name} ×${count} / ${stat}`;
    const stock = isArmor ? armors : weapons;
    stock.push({ label, tooltip: item_help(id) || label });
  }
  return { weapons, armors };
}

function armory_spans(stock) {
  if (!stock.length) return [{ content: '暂无闲置' }];
  return stock.map(({ label, tooltip }, i) => ({
    content: `${i ? '、' : ''}${label}`,
    title: tooltip,
  }));
}

/**
 * 在 `[500] 物品/技能` 面板下方绘制【魔城综合宝库】三大扩展总览与交互按钮：
 *   1. 🧪 魔城炼金素材库（6种素材）+ 🔮 淫魔精粹（cflag:0:9430）及 [701]~[704] 花费入口
 *   2. 🌱 能力种子、秘药与行囊消耗品（item:400..423）—— 点击直接选人服用（支持单次/全部服用）+ [801] 一键收缴待机俘虏行囊
 *   2·补 💊 调教道具库存（item:29/30/31/33/40/41/45，炼金工房产出的当场使用型）—— 点击选人使用，
 *        结算复用 `page-item-shop.js` 的 `apply_use_effect()`（见 TRAIN_ITEM_IDS 注释）
 *   3. ⚔️ 魔城军械库（库存武器、防具、陷阱与攻城器械）+ [800] 进入角色装备穿戴/铁匠铺锻造
 */
function draw_treasury_sections() {
  ensure_atelier_init();
  era.drawLine();

  // ── 一、炼金工坊六大素材与【🔮淫魔精粹】总览与花费 ──
  era.print([
    {
      content: '　▌魔城炼金素材与【淫魔精粹】储备 / 不占半日时段',
      color: '#ffd700',
      fontWeight: 'bold',
    },
  ]);
  const all_mats = ALCHEMY_MATERIALS.map(
    (m) => `${m.name} ${get_atelier_material(m.idx)}`,
  ).join(' ｜ ');
  era.print(`　${all_mats}`);
  draw_succubus_essence_section();
  era.drawLine();

  const intel_cnt = era.get('cflag:0:9425') || 0;
  const weak_charges = era.get('cflag:0:9424') || 0;
  const war_supply_cnt = era.get('cflag:0:9436') || 0;
  const has_love_meter = (era.get('item:37') || 0) > 0;
  era.print([
    {
      content: `　▌暗部密函 ${intel_cnt} 份 / 敌防弱点识破 ${weak_charges} 场 / 深渊魔导齐射 ${war_supply_cnt} 次`,
      color: '#88ddff',
      fontWeight: 'bold',
    },
    {
      content: ' / 悬停按钮查看费用与详细效果',
      color: '#cccccc',
    },
  ]);
  const hub_actions = [
    [
      888,
      '前往魔城炼金工坊',
      {
        title: '进入魔城领地炼金工坊与魔导采集园，调配自动炼金阵、扩建大釜采集园或折现冗余素材。',
      },
    ],
    [
      705,
      '暗部搜集密函 / 2500G',
      {
        disabled: era_flag.money < 2500,
        title: '不消耗半日时段；花费 2,500 G 令魔城暗部搜集 1 份【敌情弱点密函】入库，可用于 [115] 地牢审讯攻心免金或战前识破敌方弱点。',
      },
    ],
    [
      706,
      `部署弱点识破 / 备${weak_charges}场`,
      {
        disabled: intel_cnt < 1,
        title: '消耗 1 份【敌情弱点密函】看破敌方防线破绽，令下场战斗敌伤 -15%、我伤 +15%，可多次叠加生效场次。',
      },
    ],
    [
      709,
      `深渊魔导齐射 / 备${war_supply_cnt}次 / 25,000 G`,
      {
        disabled: era_flag.money < 25000,
        title: '不消耗半日时段；消耗 25,000 G 补充 2 次出征齐射，令接下来 2 次在 [109] 发起的出征总战斗力提升 25%。',
      },
    ],
    [
      710,
      '深渊神格灌顶 / 200,000 G',
      {
        disabled: era_flag.money < 200000,
        title: '终盘千万级资金战略出口：每阶消耗 200,000 G 为选定角色突破 +25 级个人等级上限（满 10 阶推至 Lv.750），永久攻防各 +25、体气 +600、经验 +5,000，支持 1/5/10 连灌。',
      },
    ],
    [
      711,
      `御赐部下勋章 / 魔王余${era.get('exp:0:81') || 0}枚`,
      {
        disabled: (era.get('exp:0:81') || 0) < 1,
        title: '将魔王持有的勋章 1:1 御赐给指定部下（用于凑齐 10 枚上位职门槛及叠加上位/恶堕职攻防加成），支持批量转授。',
      },
    ],
    [
      712,
      `饮用鲜榨魔乳 / 库存${get_total_kept_milk_bottles()}瓶`,
      {
        disabled: get_total_kept_milk_bottles() < 1,
        title: '不消耗半日时段；饮用调教后自留装瓶的鲜榨魔乳（魔王体力+600/气力+600；部下体力+800/气力+500/好感+20）。',
      },
    ],
  ];
  if (has_love_meter) {
    hub_actions.push([
      708,
      '好感测定仪 / 全员总表',
      {
        title: '不消耗半日时段；一键列出城内全员好感度、调教次数、顺从欲望等级与陷落推进条件。',
      },
    ]);
  }
  print_button_grid(
    hub_actions.map(([acc, lbl, cfg]) => [
      acc,
      lbl,
      { ...cfg, title: clean_treasury_parens(cfg.title) },
    ]),
    2,
  );
  era.drawLine();

  // ── 二、能力种子、秘药与行囊消耗品（item:400..423，点击直接选人服用） ──
  era.print([
    {
      content: '　▌能力种子、秘药与战利品库存 / 点击选人服用 / 悬停查看效果',
      color: '#88ff88',
      fontWeight: 'bold',
    },
  ]);
  const consumable_grid = [];
  for (let id = 400; id <= 423; id += 1) {
    const cnt = era.get(`item:${id}`) || 0;
    if (cnt <= 0) continue;
    const name = era.get(`itemname:${id}`) || `道具${id}`;
    const eff = CONSUMABLE_DIRECT_EFFECTS[id];
    const desc = eff ? eff.summary : '点击选人使用';
    consumable_grid.push([
      id,
      `${name} ×${cnt}`,
      {
        title: clean_treasury_parens(`${name} / 库存 ${cnt}|效果：${item_help(id) || desc}`),
      },
    ]);
  }
  if (consumable_grid.length > 0) {
    const total_cons_cnt = list_held_consumables().reduce((s, r) => s + r.count, 0);
    const stat_cons_cnt = list_held_consumables(PERMANENT_STAT_ITEM_IDS).reduce(
      (s, r) => s + r.count,
      0,
    );
    era.printButton(
      `一键批量喂食种子与属性道具（默认魔王 · 库存共 ${consumable_grid.length} 种 / ${total_cons_cnt} 个${stat_cons_cnt > 0 ? `，其中永久属性类 ${stat_cons_cnt} 个` : ''}）`,
      803,
      {
        color: '#66ff99',
        title:
          '打开批量喂食工作台：默认锁定魔王（可随时切换部下），支持一键全喂全部永久属性种子/强化秘药、仅喂四大种子、全喂经验道具，或自由勾选多种道具一次全部喂给同一人。',
      },
    );
    print_button_grid(consumable_grid, 3);
  } else {
    era.print('　暂无能力种子或秘药库存，可通过炼金工坊自动炼成，收缴俘虏行囊或军需补给获取。');
  }

  // ── 二·补：调教道具（0..58 段，炼金工房产出）直接选人使用 ──
  let train_use_text = {};
  try {
    train_use_text = require('#/page/page-item-shop').USE_EFFECTS || {};
  } catch (_) {
    train_use_text = {};
  }
  const train_items_held = TRAIN_ITEM_IDS.filter(
    (id) => (era.get(`item:${id}`) || 0) > 0,
  );
  if (train_items_held.length > 0) {
    const train_grid = train_items_held.map((id) => {
      const cnt = era.get(`item:${id}`) || 0;
      const tname = era.get(`itemname:${id}`) || `道具${id}`;
      const eff_desc = train_use_text[id] || '点击选人使用';
      const need = get_medicine_need_summary(id);
      const btn_label = need.count > 0 ? `${tname} ×${cnt} · ${need.count}人需要` : `${tname} ×${cnt}`;
      const tip_extra = need.tooltipLine ? ` | ${need.tooltipLine}` : '';
      return [
        TRAIN_ITEM_CODE_BASE + id,
        btn_label,
        {
          title: clean_treasury_parens(`对角色使用【${tname}】 / 库存 ${cnt}|效果：${item_help(id) || eff_desc}${tip_extra}`),
        },
      ];
    });
    print_button_grid(train_grid, 3);
  }
  era.drawLine();

  // ── 三、魔城军械库 ──
  const { weapons, armors } = build_armory_stock();
  const itemKeys = new Set(era.get('itemkeys') || []);
  const trap_list = [];
  for (let id = 59; id <= 89; id += 1) {
    if (!itemKeys.has(id)) continue;
    const cnt = era.get(`item:${id}`) || 0;
    if (cnt > 0) {
      trap_list.push(`${era.get(`itemname:${id}`) || `陷阱${id}`}×${cnt}`);
    }
  }
  if ((era.get('item:90') || 0) > 0) {
    trap_list.unshift(`触手生物×${era.get('item:90')}[已培育]`);
  }
  const siege_list = [];
  for (let id = 92; id <= 95; id += 1) {
    const cnt = era.get(`item:${id}`) || 0;
    if (cnt > 0) {
      siege_list.push(`${era.get(`itemname:${id}`) || `器械${id}`}×${cnt}`);
    }
  }
  era.print([
    {
      content: '　▌魔城军械库 / 闲置武器、防具、陷阱与攻城器械',
      color: '#88ddff',
      fontWeight: 'bold',
    },
  ]);
  era.print([
    { content: '　武器：' },
    ...armory_spans(weapons),
    { content: '　|　防具：' },
    ...armory_spans(armors),
  ]);
  era.print([
    {
      content: `　陷阱：${trap_list.length > 0 ? trap_list.join('、') : '暂无'}　|　攻城器械：${siege_list.length > 0 ? siege_list.join('、') : '暂未建造'}`,
      title:
        '四大重型魔导攻城器械（破城冲车、魔导投石机、弑神破界弩、次元远征飞艇）建造后永久驻扎军械库，侵攻推进与战前火力为带兵出征专属（飞艇远征独立生效），第 4 图首领薇薇安陷落后全器械效果 ×1.5。',
    },
  ]);
  const bag_preview = return_bag_items({ preview: true });
  const bag_kept = bag_preview.kept ? ` / 满仓留存 ${bag_preview.kept} 件` : '';
  print_button_grid(
    [
      [
        801,
        `一键收缴俘虏行囊 / 可收${bag_preview.ids.length}件${bag_kept}`,
        {
          title: '扫描城内待机人员未锁定的行囊，免费鉴定并收入宝库。库存已满的道具留在原位，腾出空间后可再收缴。',
        },
      ],
      [
        800,
        '选择角色配装与铁匠铺',
        {
          title: '任选魔王或一名城内部下，直接穿戴库存武器防具，在铁匠铺锻造新装备，强化戒指或配置随身战斗行囊。',
        },
      ],
    ],
    2,
  );
}

/**
 * 选人服用/使用 400..423 宝库消耗品（支持单次服用或一键全部服用）。
 * @param {number} item_id 400..423
 */
async function use_consumable_from_treasury(item_id) {
  const held = era.get(`item:${item_id}`) || 0;
  if (held <= 0) return;
  const item_name = era.get(`itemname:${item_id}`) || `道具${item_id}`;
  const eff = CONSUMABLE_DIRECT_EFFECTS[item_id];
  if (!eff) return;

  const targets = get_castle_targets(true);
  await change_screen();
  era.print(`服用/使用【${item_name}】（当前宝库持有：${held} 个）`);
  era.print(` 效果说明：${eff.summary}`);
  era.drawLine();
  era.print(' 请选择要服用/使用该道具的目标角色：');
  for (const cid of targets) {
    weapon_restore(cid);
    const cname = cid === 0 ? `【魔王】${chara_callname(0)}` : chara_callname(cid);
    const lv = era.get(`cflag:${cid}:9`) || 1;
    const hp = era.get(`base:${cid}:0`) || 0;
    const max_hp = era.get(`maxbase:${cid}:0`) || 1000;
    const mp = era.get(`base:${cid}:1`) || 0;
    const max_mp = era.get(`maxbase:${cid}:1`) || 1000;
    const atk = chara(cid).dungeon.攻击力 || 0;
    const def = chara(cid).dungeon.防御力 || 0;
    era.printButton(
      `${cname}（Lv.${lv}｜HP ${hp}/${max_hp}|气力 ${mp}/${max_mp}|攻/防 ${atk}/${def}）`,
      cid + 1000,
    );
  }
  era.drawLine();
  era.printButton('取消返回', 999);

  const pick_raw = await era.input();
  if (pick_raw === 999) return;
  const cid = pick_raw - 1000;
  if (!targets.includes(cid)) return;

  let use_count = 1;
  if (held > 1) {
    era.drawLine();
    era.print(` 请选择对【${chara_callname(cid)}】使用【${item_name}】的数量（持有 ${held} 个）：`);
    era.printButton('服用 1 个', 1);
    if (held >= 5 && held !== 5) {
      era.printButton('批量服用 5 个', 5);
    }
    if (held >= 10 && held !== 10) {
      era.printButton('批量服用 10 个', 10);
    }
    era.printButton(`一键全部服用（×${held} 个）`, held);
    era.printButton(`自定义输入数量（1 ~ ${held} 个）`, 888);
    era.printButton('取消', 0);
    const cnt_sel = Number(await era.input());
    if (!Number.isFinite(cnt_sel) || cnt_sel <= 0) return;
    if (cnt_sel === 888) {
      era.print(`请输入要服用的数量（1 ~ ${held}，输入 0 取消）：`);
      const custom_cnt = Number(await era.input({ useRule: false }));
      if (!Number.isFinite(custom_cnt) || custom_cnt <= 0) return;
      use_count = Math.min(held, Math.max(1, Math.floor(custom_cnt)));
    } else {
      use_count = Math.min(held, Math.max(1, Math.floor(cnt_sel)));
    }
  }

  era.set(`item:${item_id}`, Math.max(0, held - use_count));
  const result_msg = eff.apply(cid, use_count);
  try {
    require('#/event/line-expedition-bosses').on_boss_treasury_gift(cid, item_id, use_count);
    for (let u = 0; u < use_count; u += 1) {
      await require('#/system/quest-bus').quest_report('item_use');
    }
  } catch (_) {
    log_caught_error('page/page-treasury:use_consumable_from_treasury', _);
  }
  await era.printAndWait(
    `★ 【${chara_callname(cid)}】使用了【${item_name}】×${use_count}！${result_msg}`,
  );
}

/**
 * 批量喂食工作台：选定单个目标角色（默认魔王 cid = 0），支持一键按类全喂或自由勾选多种 400..423 道具一次全喂。
 *
 * @param {number} [initial_cid=0] 默认目标角色 ID（默认 0 魔王）
 */
async function batch_feed_consumables_menu(initial_cid = 0) {
  const { emit_generic_subpage_ui } = require('#/utils/subpage-ui-payload');
  const targets = get_castle_targets(true);
  let target_cid = targets.includes(initial_cid) ? initial_cid : (targets[0] ?? 0);

  // 默认自动勾选全部当前持有的「永久属性种子与强化秘药」
  let selected_ids = new Set(
    list_held_consumables(PERMANENT_STAT_ITEM_IDS).map((r) => r.id),
  );
  let last_report = '';

  const pick_target_menu = async () => {
    const cur_targets = get_castle_targets(true);
    await change_screen();
    era.drawLine({ isSolid: true });
    era.print([
      {
        content: '【批量喂食工作台 · 切换受赐目标角色】',
        color: '#ffd700',
        fontWeight: 'bold',
      },
    ]);
    era.drawLine();
    for (const cid of cur_targets) {
      weapon_restore(cid);
      const cname = cid === 0 ? `【魔王】${chara_callname(0)}` : chara_callname(cid);
      const lv = era.get(`cflag:${cid}:9`) || 1;
      const hp = era.get(`base:${cid}:0`) || 0;
      const max_hp = era.get(`maxbase:${cid}:0`) || 1000;
      const mp = era.get(`base:${cid}:1`) || 0;
      const max_mp = era.get(`maxbase:${cid}:1`) || 1000;
      const atk = chara(cid).dungeon.攻击力 || 0;
      const def = chara(cid).dungeon.防御力 || 0;
      const mark = cid === target_cid ? ' [当前目标]' : '';
      era.printButton(
        `${cname}${mark}（Lv.${lv}｜HP ${hp}/${max_hp}｜气力 ${mp}/${max_mp}｜攻/防 ${atk}/${def}）`,
        1000 + cid,
        { color: cid === 0 ? '#ffd700' : cid === target_cid ? '#66ff99' : '#7ec8ff' },
      );
    }
    era.drawLine();
    era.printButton('返回批量喂食工作台', 999);
    const sel = Number(await era.input());
    if (sel !== 999 && cur_targets.includes(sel - 1000)) {
      target_cid = sel - 1000;
    }
  };

  const execute_batch_feed = async (items_to_feed, label) => {
    const valid = items_to_feed.filter((r) => (era.get(`item:${r.id}`) || 0) > 0);
    if (valid.length === 0) {
      last_report = `当前没有可喂食的「${label}」库存。`;
      return;
    }
    weapon_restore(target_cid);
    const before = {
      lv: era.get(`cflag:${target_cid}:9`) || 1,
      atk: chara(target_cid).dungeon.攻击力 || 0,
      def: chara(target_cid).dungeon.防御力 || 0,
      hp: era.get(`base:${target_cid}:0`) || 0,
      max_hp: era.get(`maxbase:${target_cid}:0`) || 1000,
      mp: era.get(`base:${target_cid}:1`) || 0,
      max_mp: era.get(`maxbase:${target_cid}:1`) || 1000,
      money: era_flag.money || 0,
    };

    let total_used = 0;
    const consumed_parts = [];
    for (const r of valid) {
      const held = era.get(`item:${r.id}`) || 0;
      if (held <= 0) continue;
      era.set(`item:${r.id}`, 0);
      r.eff.apply(target_cid, held);
      try {
        require('#/event/line-expedition-bosses').on_boss_treasury_gift(target_cid, r.id, held);
      } catch (_) {}
      total_used += held;
      consumed_parts.push(`${r.name}×${held}`);
      selected_ids.delete(r.id);
    }
    weapon_restore(target_cid);

    try {
      const quest_bus = require('#/system/quest-bus');
      const report_times = Math.min(total_used, 20);
      for (let u = 0; u < report_times; u += 1) {
        await quest_bus.quest_report('item_use');
      }
    } catch (_) {
      log_caught_error('page/page-treasury:batch_feed_consumables_menu', _);
    }

    const after = {
      lv: era.get(`cflag:${target_cid}:9`) || 1,
      atk: chara(target_cid).dungeon.攻击力 || 0,
      def: chara(target_cid).dungeon.防御力 || 0,
      hp: era.get(`base:${target_cid}:0`) || 0,
      max_hp: era.get(`maxbase:${target_cid}:0`) || 1000,
      mp: era.get(`base:${target_cid}:1`) || 0,
      max_mp: era.get(`maxbase:${target_cid}:1`) || 1000,
      money: era_flag.money || 0,
    };

    const deltas = [];
    if (after.lv !== before.lv) deltas.push(`等级 Lv.${before.lv}➔Lv.${after.lv}`);
    if (after.atk !== before.atk) deltas.push(`实战攻击 ${after.atk - before.atk > 0 ? '+' : ''}${after.atk - before.atk}（现 ${after.atk}）`);
    if (after.def !== before.def) deltas.push(`实战防御 ${after.def - before.def > 0 ? '+' : ''}${after.def - before.def}（现 ${after.def}）`);
    if (after.max_hp !== before.max_hp) deltas.push(`最大体力 +${after.max_hp - before.max_hp}（现 ${after.max_hp}）`);
    if (after.max_mp !== before.max_mp) deltas.push(`最大气力 +${after.max_mp - before.max_mp}（现 ${after.max_mp}）`);
    if (after.hp !== before.hp && after.max_hp === before.max_hp) deltas.push(`体力 +${after.hp - before.hp}`);
    if (after.mp !== before.mp && after.max_mp === before.max_mp) deltas.push(`气力 +${after.mp - before.mp}`);
    if (after.money !== before.money) deltas.push(`金币 +${after.money - before.money} G`);

    const tname = target_cid === 0 ? `【魔王】${chara_callname(0)}` : chara_callname(target_cid);
    const delta_str = deltas.length > 0 ? deltas.join(' ｜ ') : '效果已全部生效';
    last_report = `已向 ${tname} 批量喂食 ${valid.length} 种共 ${total_used} 个道具（${consumed_parts.join('、')}） ➔ ${delta_str}！`;
  };

  for (;;) {
    const held_all = list_held_consumables();
    const held_id_set = new Set(held_all.map((r) => r.id));
    for (const id of [...selected_ids]) {
      if (!held_id_set.has(id)) selected_ids.delete(id);
    }

    const held_stat = held_all.filter((r) => PERMANENT_STAT_ITEM_IDS.includes(r.id));
    const held_core = held_all.filter((r) => CORE_SEED_ITEM_IDS.includes(r.id));
    const held_exp = held_all.filter((r) => EXP_CONSUMABLE_ITEM_IDS.includes(r.id));
    const held_selected = held_all.filter((r) => selected_ids.has(r.id));

    const sum_cnt = (arr) => arr.reduce((s, r) => s + r.count, 0);
    const preview_list = (arr) => arr.map((r) => `${r.name}×${r.count}`).join('、') || '无';

    weapon_restore(target_cid);
    const tname = target_cid === 0 ? `【魔王】${chara_callname(0)}` : chara_callname(target_cid);
    const lv = era.get(`cflag:${target_cid}:9`) || 1;
    const hp = era.get(`base:${target_cid}:0`) || 0;
    const max_hp = era.get(`maxbase:${target_cid}:0`) || 1000;
    const mp = era.get(`base:${target_cid}:1`) || 0;
    const max_mp = era.get(`maxbase:${target_cid}:1`) || 1000;
    const atk = chara(target_cid).dungeon.攻击力 || 0;
    const def = chara(target_cid).dungeon.防御力 || 0;

    await change_screen();
    era.drawLine({ isSolid: true });
    era.print([
      {
        content: '【魔城宝库 · 批量喂食种子与属性道具工作台】',
        color: '#ffd700',
        fontWeight: 'bold',
      },
    ]);
    era.print([
      { content: `当前受赐目标：${tname}`, color: '#66ff99', fontWeight: 'bold' },
      {
        content: ` ｜ Lv.${lv} ｜ 体力 ${hp}/${max_hp} ｜ 气力 ${mp}/${max_mp} ｜ 实战攻/防 ${atk}/${def}`,
        color: '#7ec8ff',
      },
    ]);
    if (last_report) {
      era.print([{ content: `★ ${last_report}`, color: '#66ff99' }]);
    }
    era.drawLine();

    if (held_all.length === 0) {
      era.print('当前宝库已无 400~423 能力种子或属性消耗品库存。');
    } else {
      era.print([
        {
          content: ' ▌一键预设批量喂食（直接全部喂给当前目标，无需逐个点击）',
          color: '#ffd700',
          fontWeight: 'bold',
        },
      ]);
      print_button_grid(
        [
          [
            101,
            `一键全喂：永久属性种子与强化秘药（${held_stat.length}种 / ${sum_cnt(held_stat)}个）`,
            {
              disabled: held_stat.length === 0,
              color: held_stat.length > 0 ? '#66ff99' : '#6e7a85',
              title: `将以下永久提升攻/防/最大体力/最大气力的道具一次全喂给 ${tname}：${preview_list(held_stat)}`,
            },
          ],
          [
            102,
            `一键全喂：仅四大能力种子 + 健体手册（${held_core.length}种 / ${sum_cnt(held_core)}个）`,
            {
              disabled: held_core.length === 0,
              color: held_core.length > 0 ? '#7ec8ff' : '#6e7a85',
              title: `仅喂食力/守/命/心之种子与健体手册残页：${preview_list(held_core)}`,
            },
          ],
          [
            103,
            `一键全喂：全部经验历练道具（${held_exp.length}种 / ${sum_cnt(held_exp)}个）`,
            {
              disabled: held_exp.length === 0,
              color: held_exp.length > 0 ? '#7ec8ff' : '#6e7a85',
              title: `一次喂食全部经验道具并结算升级：${preview_list(held_exp)}`,
            },
          ],
          [
            104,
            `一键全喂：全部 400~423 库存道具（${held_all.length}种 / ${sum_cnt(held_all)}个）`,
            {
              disabled: held_all.length === 0,
              color: '#ffb366',
              title: `包含恢复药、宝石箱与熏香在内的全部库存一次喂完：${preview_list(held_all)}`,
            },
          ],
        ],
        2,
      );

      era.drawLine();
      era.print([
        {
          content: ' ▌自由多选清单（点击下方道具切换勾选，再点确认一次全喂）',
          color: '#88ddff',
          fontWeight: 'bold',
        },
      ]);
      const toggle_grid = held_all.map((r) => {
        const checked = selected_ids.has(r.id);
        return [
          r.id,
          `${checked ? '[✓]' : '[ ]'} ${r.name} ×${r.count}`,
          {
            color: checked ? '#66ff99' : '#b0bec5',
            title: clean_treasury_parens(`${r.name} / 库存 ${r.count} | 效果：${r.eff.summary} | 点击切换勾选状态`),
          },
        ];
      });
      print_button_grid(toggle_grid, 3);
      era.drawLine();
      print_button_grid(
        [
          [
            110,
            `确认喂食已勾选道具（已选 ${held_selected.length}种 / 共 ${sum_cnt(held_selected)}个）`,
            {
              disabled: held_selected.length === 0,
              color: held_selected.length > 0 ? '#66ff99' : '#6e7a85',
              title: `将当前勾选的全部道具一次全喂给 ${tname}：${preview_list(held_selected)}`,
            },
          ],
          [111, '全选全部道具', { color: '#7ec8ff' }],
          [112, '仅选永久属性类', { color: '#7ec8ff' }],
          [113, '清空勾选', { color: '#b0bec5' }],
        ],
        2,
      );
    }

    era.drawLine();
    print_button_grid(
      [
        [
          900,
          `切换受赐目标角色（当前：${tname}）`,
          {
            color: '#ffd700',
            title: '更换接收批量喂食的角色（默认魔王，可随时切给任意在城部下）。',
          },
        ],
        [999, '返回魔城宝库', { color: '#b0bec5' }],
      ],
      2,
    );

    try {
      emit_generic_subpage_ui({
        subpage: 'treasury-batch-feed',
        title: `批量喂食工作台 / ${tname}`,
        chips: [
          `目标：${tname}`,
          `Lv.${lv} 攻${atk}/防${def}`,
          `库存：${held_all.length}种/${sum_cnt(held_all)}个`,
        ],
        quickActions: [
          { acc: 900, label: '切换目标' },
          { acc: 999, label: '返回宝库', isExit: true },
        ],
      });
    } catch (err) {
      log_caught_error('page/page-treasury:batch_feed:ui', err);
    }

    const sel = Number(await era.input());
    if (sel === 999 || !Number.isFinite(sel)) return;
    if (sel === 900) {
      await pick_target_menu();
      continue;
    }
    if (sel === 101) {
      await execute_batch_feed(held_stat, '永久属性种子与强化秘药');
      continue;
    }
    if (sel === 102) {
      await execute_batch_feed(held_core, '四大能力种子与健体手册');
      continue;
    }
    if (sel === 103) {
      await execute_batch_feed(held_exp, '全部经验历练道具');
      continue;
    }
    if (sel === 104) {
      await execute_batch_feed(held_all, '全部 400~423 库存道具');
      continue;
    }
    if (sel === 110) {
      await execute_batch_feed(held_selected, '已勾选道具');
      continue;
    }
    if (sel === 111) {
      selected_ids = new Set(held_all.map((r) => r.id));
      continue;
    }
    if (sel === 112) {
      selected_ids = new Set(held_stat.map((r) => r.id));
      continue;
    }
    if (sel === 113) {
      selected_ids = new Set();
      continue;
    }
    if (sel >= 400 && sel <= 423 && held_id_set.has(sel)) {
      if (selected_ids.has(sel)) selected_ids.delete(sel);
      else selected_ids.add(sel);
      continue;
    }
  }
}

/**
 * 选人使用一件「当场使用型」调教道具（`TRAIN_ITEM_IDS`，即 0..58 段）。
 *
 * 与 `use_consumable_from_treasury()` 的区别：这一段的效果全部写在
 * `page-item-shop.js` 的 `apply_use_effect()` 里（含淫纹刻绘的 `can_engrave` 前置校验），
 * 这里只负责「选人 → 扣库存 → 调结算 → 报任务」，**不复制效果**、也不做退款
 * （宝库里的道具不是刚买的，没有 `money/legit` 配平问题）。
 *
 * @param {number} item_id `TRAIN_ITEM_IDS` 成员
 */
async function use_train_item_from_treasury(item_id) {
  if (!TRAIN_ITEM_IDS.includes(item_id)) return;
  const held = era.get(`item:${item_id}`) || 0;
  if (held <= 0) return;
  const item_name = era.get(`itemname:${item_id}`) || `道具${item_id}`;
  const shop = require('#/page/page-item-shop');
  const effect_text = (shop.USE_EFFECTS || {})[item_id] || '点击选人使用';

  const targets = get_castle_targets(true);
  let filter_only = true;
  let cid = -1;
  for (;;) {
    const { allEntries, neededEntries } = filter_medicine_targets(item_id, targets);
    const displayEntries = filter_only ? neededEntries : allEntries;
    await change_screen();
    era.print(`对角色使用【${item_name}】（当前宝库持有：${held} 个）`);
    era.print(` 效果说明：${effect_text}`);
    era.print(
      filter_only
        ? `【自动筛选：仅显示需要${item_name}的城内角色（共 ${neededEntries.length} 人 / 全员 ${allEntries.length} 人）】`
        : `【全部城内角色（共 ${allEntries.length} 人｜其中 ${neededEntries.length} 人需要）】`,
    );
    era.drawLine();
    era.print(' 请选择要使用该道具的目标角色：');
    if (displayEntries.length === 0) {
      era.print(
        `（当前城内没有需要【${item_name}】的角色，可点下方「取消返回」或切换「显示全部角色」）`,
      );
    } else {
      for (const entry of displayEntries) {
        const tcid = entry.cid;
        weapon_restore(tcid);
        const cname = tcid === 0 ? `【魔王】${chara_callname(0)}` : chara_callname(tcid);
        const lv = era.get(`cflag:${tcid}:9`) || 1;
        era.printButton(
          `${cname}（Lv.${lv}｜${entry.statusText}）`,
          tcid + 1000,
          filter_only || entry.needed ? undefined : { color: '#8c96a4' },
        );
      }
    }
    era.drawLine();
    era.printButton(
      filter_only
        ? `显示全部角色（${allEntries.length}人）`
        : `仅看需要角色（${neededEntries.length}人）`,
      998,
    );
    era.printButton('取消返回', 999);

    const pick_raw = await era.input();
    if (pick_raw === 998) {
      filter_only = !filter_only;
      continue;
    }
    if (pick_raw === 999) return;
    const picked = pick_raw - 1000;
    if (!targets.includes(picked)) return;
    cid = picked;
    break;
  }

  const check = evaluate_medicine_target(item_id, cid);
  if (check.rejectReason) {
    era.print(check.rejectReason);
    await era.waitAnyKey();
    return;
  }

  era.set(`item:${item_id}`, Math.max(0, held - 1));
  const applied = await shop.apply_use_effect(item_id, cid);
  if (applied !== false) {
    try {
      await require('#/system/quest-bus').quest_report('item_use');
    } catch (_) {
      log_caught_error('page/page-treasury:use_train_item_from_treasury', _);
    }
  } else {
    // 结算自己拒绝（如淫纹已满级）⇒ 把库存还回去，别白吃
    era.set(`item:${item_id}`, held);
  }
  await era.waitAnyKey();
}

/**
 * 从宝库选择角色进入【装备穿戴 / 铁匠铺锻造 / 专属衣橱】界面。
 */
async function pick_chara_for_armory() {
  const targets = get_castle_targets(true);
  await change_screen();
  era.print('请选择要整备武器、防具、戒指或随身行囊的角色：');
  era.drawLine();
  for (const cid of targets) {
    weapon_restore(cid);
    const cname = cid === 0 ? `【魔王】${chara_callname(0)}` : chara_callname(cid);
    const lv = era.get(`cflag:${cid}:9`) || 1;
    const atk = chara(cid).dungeon.攻击力 || 0;
    const def = chara(cid).dungeon.防御力 || 0;
    era.printButton(`${cname}（Lv.${lv}|实战攻击力：${atk} / 防御力：${def}）`, cid + 1000);
  }
  era.drawLine();
  era.printButton('取消返回宝库', 999);
  const sel = await era.input();
  if (sel === 999) return;
  const cid = sel - 1000;
  if (!targets.includes(cid)) return;
  const { chara_wardrobe_equip_menu } = require('#/page/page-chara-wardrobe-equip');
  await chara_wardrobe_equip_menu(cid);
}

/**
 * 处理 `[500] 物品/技能` 综合宝库页的交互输入。
 * @param {number} result
 * @returns {Promise<boolean>}
 */
async function handle_treasury_input(result) {
  if (result >= 701 && result <= 704) {
    return spend_succubus_essence(result);
  }
  if (result === 705) {
    if (era_flag.money < 2500) {
      await era.printAndWait('军费不足 2,500 G，无法派遣暗部斥候搜集密函！');
      return true;
    }
    era_flag.money -= 2500;
    era_exflag.legit_money -= 2500;
    const next_cnt = (era.get('cflag:0:9425') || 0) + 1;
    era.set('cflag:0:9425', next_cnt);
    await era.printAndWait(
      `拨付 2,500 G 军费，魔城暗鸦斥候已搜集整理 1 份【敌情弱点密函】存入宝库（当前持有：${next_cnt} 份）！`,
    );
    return true;
  }
  if (result === 709) {
    if (era_flag.money < 25000) {
      await era.printAndWait('持有资金不足 25,000 G！');
      return true;
    }
    era_flag.money -= 25000;
    era_exflag.legit_money -= 25000;
    const next_cnt = (era.get('cflag:0:9436') || 0) + 2;
    era.set('cflag:0:9436', next_cnt);
    await era.printAndWait(
      `已拨付 25,000 G 军费完成【深渊魔导齐射】装填！接下来 ${next_cnt} 次在 [109] 发起的四界侵攻总战斗力将获得 ×1.25 倍率加成！`,
    );
    return true;
  }
  if (result === 710) {
    const UNIT_COST = 200000;
    if (era_flag.money < UNIT_COST) {
      await era.printAndWait(`持有资金不足 ${UNIT_COST} G！`);
      return true;
    }
    const { get_current_stage_lv_cap, lvup } = require('#/dungeon/dungeon-lvup');
    const targets = get_castle_targets(true);
    await change_screen();
    era.drawLine();
    era.print(
      `【深渊神格灌顶 / 威权破限仪式】（当前资金：${era_flag.money} G | 单阶消耗：200,000 G | 每阶突破个人等级锁 +25 级、永久攻防 +25、体力/气力 +600、战斗经验 +5,000）：`,
    );
    era.drawLine();
    for (const cid of targets) {
      const tier = era.get(`cflag:${cid}:9439`) || 0;
      const lv = era.get(`cflag:${cid}:9`) || 1;
      const cap_info = get_current_stage_lv_cap(cid);
      const cname = cid === 0 ? `【魔王】${chara_callname(0)}` : chara_callname(cid);
      const atk = chara(cid).dungeon.攻击力 || 0;
      const def = chara(cid).dungeon.防御力 || 0;
      era.printButton(
        `${cname}（当前 Lv.${lv}/${cap_info.cap} | 神格破限：${tier}/10 阶[+${tier * 25}级上限] | 攻${atk}/防${def}）`,
        1000 + cid,
        { disabled: tier >= 10 },
      );
    }
    era.drawLine();
    era.printButton('取消返回', 999);
    const pick_raw = await era.input();
    if (pick_raw === 999) return true;
    const picked = pick_raw - 1000;
    if (!targets.includes(picked)) return true;
    const cur_tier = era.get(`cflag:${picked}:9439`) || 0;
    const remain_tiers = Math.max(0, 10 - cur_tier);
    if (remain_tiers <= 0) {
      await era.printAndWait('该角色已完成全部 10 阶神格破限灌顶！');
      return true;
    }
    const max_afford = Math.min(remain_tiers, Math.floor(era_flag.money / UNIT_COST));
    let batches = 1;
    if (max_afford > 1 && ((era.version && era.version.engine !== undefined) || (era.print && era.print._s))) {
      era.drawLine();
      era.print(
        `请选择为【${chara_callname(picked)}】灌顶的阶数（当前 ${cur_tier}/10 阶，最多可灌注 ${max_afford} 阶）：`,
      );
      era.printButton('灌顶 1 阶（200,000 G ➔ 等级上限+25、攻防+25）', 1);
      if (max_afford >= 5 && max_afford !== 5) {
        era.printButton('连灌 5 阶（1,000,000 G ➔ 等级上限+125、攻防+125）', 5);
      }
      era.printButton(
        `一键满额灌注 ${max_afford} 阶（${max_afford * UNIT_COST} G ➔ 等级上限+${max_afford * 25}、攻防+${max_afford * 25}）`,
        max_afford,
      );
      era.printButton('取消返回', 999);
      const b_sel = Number(await era.input());
      if (b_sel === 999 || !Number.isFinite(b_sel) || b_sel <= 0) return true;
      batches = Math.min(max_afford, Math.max(1, Math.floor(b_sel)));
    }
    const total_cost = batches * UNIT_COST;
    era_flag.money -= total_cost;
    era_exflag.legit_money -= total_cost;
    const new_tier = cur_tier + batches;
    era.set(`cflag:${picked}:9439`, new_tier);
    era.set(`cflag:${picked}:13`, (era.get(`cflag:${picked}:13`) || 0) + 25 * batches);
    era.set(`cflag:${picked}:14`, (era.get(`cflag:${picked}:14`) || 0) + 25 * batches);
    const next_hp = (era.get(`maxbase:${picked}:0`) || 1500) + 600 * batches;
    const next_mp = (era.get(`maxbase:${picked}:1`) || 1000) + 600 * batches;
    era.set(`maxbase:${picked}:0`, next_hp);
    era.set(`maxbase:${picked}:1`, next_mp);
    era.set(`base:${picked}:0`, next_hp);
    era.set(`base:${picked}:1`, next_mp);
    era.add(`exp:${picked}:80`, 5000 * batches);
    await lvup(picked);
    weapon_restore(picked);
    const new_cap = get_current_stage_lv_cap(picked).cap;
    await era.printAndWait(
      `耗资 ${total_cost} G 为【${chara_callname(picked)}】完成 ${batches} 阶【深渊神格灌顶】（当前 ${new_tier}/10 阶）！个人等级锁上限突破至 Lv.${new_cap}，永久基础攻防各 +${25 * batches}、最大体力/气力各 +${600 * batches}、战斗经验 +${5000 * batches}（当前 Lv.${era.get(`cflag:${picked}:9`)}）！`,
    );
    return true;
  }
  if (result === 711) {
    const master_medals = era.get('exp:0:81') || 0;
    if (master_medals < 1) {
      await era.printAndWait('魔王当前没有可转授的勋章（可通过悬赏、放逐、处刑等途径获取）。');
      return true;
    }
    const targets = get_castle_targets(false);
    if (targets.length === 0) {
      await era.printAndWait('城内当前没有可受勋的部下。');
      return true;
    }
    await change_screen();
    era.drawLine();
    era.print(`【御赐部下勋章】（当前魔王持有：${master_medals} 枚｜1:1 转授，不消耗半日）`);
    era.drawLine();
    print_button_grid(
      targets.map((cid) => [
        cid,
        `${chara_callname(cid)}（当前勋章 ${era.get(`exp:${cid}:81`) || 0} 枚）`,
        {
          title: `将魔王持有的勋章御赐给 ${chara_callname(cid)}（满 10 枚可转职魔界将军/魔导神官，上位/恶堕阶职每枚永久叠加攻防）。`,
        },
      ]),
      2,
    );
    era.drawLine();
    era.printButton('取消', 999);
    const picked = Number(await era.input());
    if (!targets.includes(picked)) return true;

    let grant_cnt = 1;
    if (master_medals > 1) {
      era.print(`要赐予【${chara_callname(picked)}】几枚勋章？（魔王当前持有 ${master_medals} 枚）`);
      era.printButton('赐予 1 枚', 1);
      if (master_medals > 5) era.printButton('赐予 5 枚', 5);
      if (master_medals > 10) era.printButton('赐予 10 枚', 10);
      era.printButton(`全部赐予（${master_medals} 枚）`, master_medals);
      era.printButton('取消', 0);
      const sel_cnt = Number(await era.input());
      if (!Number.isFinite(sel_cnt) || sel_cnt <= 0) return true;
      grant_cnt = Math.min(master_medals, Math.floor(sel_cnt));
    }
    era.set('exp:0:81', master_medals - grant_cnt);
    const next_medals = (era.get(`exp:${picked}:81`) || 0) + grant_cnt;
    era.set(`exp:${picked}:81`, next_medals);
    weapon_restore(picked);
    const unlock_hint =
      next_medals >= 10 ? '（已达 10 枚上位职转职门槛！）' : `（距 10 枚上位职门槛还差 ${10 - next_medals} 枚）`;
    await era.printAndWait(
      `已将 ${grant_cnt} 枚勋章御赐给【${chara_callname(picked)}】！当前持有 ${next_medals} 枚${unlock_hint}`,
    );
    return true;
  }
  if (result === 712) {
    const stocks = list_kept_milk_stocks();
    if (stocks.length === 0) {
      await era.printAndWait('当前尚未储备任何自留鲜榨魔乳（调教榨乳结束后可选择装瓶自留）。');
      return true;
    }
    await change_screen();
    era.drawLine();
    era.print('【自留鲜榨魔乳酒窖】（不消耗半日｜魔王饮用：体+600/气+600｜部下饮用：体+800/气+500/好感+20）');
    era.drawLine();
    print_button_grid(
      stocks.map((s) => [
        s.cid,
        `${s.name}的鲜榨魔乳 ×${s.count}瓶`,
        { title: `取出一瓶【${s.name}的鲜榨魔乳】供魔王或部下饮用。` },
      ]),
      2,
    );
    era.drawLine();
    era.printButton('取消', 999);
    const donor_cid = Number(await era.input());
    const chosen = stocks.find((s) => s.cid === donor_cid);
    if (!chosen) return true;

    const drinkers = get_castle_targets(true);
    await change_screen();
    era.drawLine();
    era.print(`要让谁饮用【${chosen.name}的鲜榨魔乳】？（当前余 ${chosen.count} 瓶）`);
    era.drawLine();
    print_button_grid(
      drinkers.map((cid) => {
        const hp = era.get(`base:${cid}:0`) || 0;
        const mhp = era.get(`maxbase:${cid}:0`) || 1;
        const mp = era.get(`base:${cid}:1`) || 0;
        const mmp = era.get(`maxbase:${cid}:1`) || 1;
        return [
          cid,
          `${cid === 0 ? '魔王本人' : chara_callname(cid)}（体${hp}/${mhp} 气${mp}/${mmp}）`,
          { title: `饮用 1 瓶【${chosen.name}的鲜榨魔乳】恢复体力与气力。` },
        ];
      }),
      2,
    );
    era.drawLine();
    era.printButton('取消', 999);
    const drinker = Number(await era.input());
    if (!drinkers.includes(drinker)) return true;

    era.set(`portcflag:${chosen.cid}:自留母乳瓶数`, Math.max(0, chosen.count - 1));
    const max_hp = era.get(`maxbase:${drinker}:0`) || 1000;
    const max_mp = era.get(`maxbase:${drinker}:1`) || 1000;
    const cur_hp = era.get(`base:${drinker}:0`) || 0;
    const cur_mp = era.get(`base:${drinker}:1`) || 0;
    if (drinker === 0) {
      const next_hp = Math.min(max_hp, cur_hp + 600);
      const next_mp = Math.min(max_mp, cur_mp + 600);
      era.set('base:0:0', next_hp);
      era.set('base:0:1', next_mp);
      await era.printAndWait(
        `你拔开瓶塞，将温润甘甜的【${chosen.name}的鲜榨魔乳】一饮而尽，浑身疲惫顿消！魔王体力 +${next_hp - cur_hp}（${next_hp}/${max_hp}），气力 +${next_mp - cur_mp}（${next_mp}/${max_mp}）。`,
      );
    } else {
      const next_hp = Math.min(max_hp, cur_hp + 800);
      const next_mp = Math.min(max_mp, cur_mp + 500);
      era.set(`base:${drinker}:0`, next_hp);
      era.set(`base:${drinker}:1`, next_mp);
      era.add(`cflag:${drinker}:2`, 20);
      try {
        require('#/event/line-expedition-bosses').on_boss_treasury_gift(drinker, 'milk', 1);
      } catch (_) {}
      const drinker_name = chara_callname(drinker);
      const self_note = drinker === chosen.cid ? '（喝下自己的乳汁令她耳根一阵发烫）' : '';
      await era.printAndWait(
        `你亲手将【${chosen.name}的鲜榨魔乳】喂给${drinker_name}饮下${self_note}！${drinker_name}体力 +${next_hp - cur_hp}（${next_hp}/${max_hp}），气力 +${next_mp - cur_mp}（${next_mp}/${max_mp}），好感度 +20。`,
      );
    }
    return true;
  }
  if (result === 706) {
    const cur_intel = era.get('cflag:0:9425') || 0;
    if (cur_intel < 1) {
      await era.printAndWait('当前未持有【敌情弱点密函】！');
      return true;
    }
    era.set('cflag:0:9425', cur_intel - 1);
    const next_charges = (era.get('cflag:0:9424') || 0) + 1;
    era.set('cflag:0:9424', next_charges);
    await era.printAndWait(
      `已消耗 1 份【敌情弱点密函】完成战前情报部署！接下来 ${next_charges} 场战斗已激活【敌军防线弱点识破】（敌方全员伤害 -15%，我方对敌伤害 +15%）！`,
    );
    return true;
  }
  if (result === 708 && (era.get('item:37') || 0) > 0) {
    const targets = get_castle_targets(false);
    await change_screen();
    era.print('【好感测定仪 / 城内全员好感度与陷落条件透视总表】');
    era.print('　口径说明：好感度满 1,000 点即对应角色状态栏 [498] 的 100% 契合度；未陷落角色下方自动列出距离觉醒【爱慕】或【淫乱】的精确差额。');
    era.drawLine();
    if (targets.length === 0) {
      era.print('　（当前城内暂无部下或俘虏）');
    } else {
      for (const cid of targets) {
        const cname = chara_callname(cid);
        const fav = era.get(`cflag:${cid}:2`) || 0;
        const fav_pct = Math.trunc(fav / 10);
        const t_cnt = era.get(`cflag:${cid}:10`) || 0;
        const obey = era.get(`abl:${cid}:10`) || 0;
        const lust = era.get(`abl:${cid}:11`) || 0;
        const serv_abl = era.get(`abl:${cid}:16`) || 0;
        const serv_exp = era.get(`exp:${cid}:21`) || 0;
        const abn_exp = era.get(`exp:${cid}:50`) || 0;
        const sense_sum =
          (era.get(`abl:${cid}:0`) || 0) +
          (era.get(`abl:${cid}:1`) || 0) +
          (era.get(`abl:${cid}:2`) || 0) +
          (era.get(`abl:${cid}:3`) || 0);
        const mark1 = era.get(`mark:${cid}:1`) || 0;
        const mark2 = era.get(`mark:${cid}:2`) || 0;
        const mark3 = era.get(`mark:${cid}:3`) || 0;
        const is_love = (era.get(`talent:${cid}:85`) || 0) === 1;
        const is_lewd = (era.get(`talent:${cid}:76`) || 0) === 1;
        const st_str = is_love ? '【爱慕】' : is_lewd ? '【淫乱】' : '【未沦陷】';
        era.print(
          `　- ${cname} ${st_str} —— 好感度：${fav}点（契合度 ${fav_pct}%） | 调教：${t_cnt}次 | 顺从 Lv.${obey} / 欲望 Lv.${lust}`,
        );
        if (!is_love && !is_lewd) {
          const c_m3 = `${mark3 === 0 ? '✔' : '✘'}反抗刻印：${mark3}/0`;
          const c_fav = `${fav >= 1000 ? '✔' : '✘'}好感：${fav}/1000`;
          const c_ob = `${obey >= 3 ? '✔' : '✘'}顺从：${obey}/3`;
          const c_sa = `${serv_abl >= 3 ? '✔' : '✘'}侍奉精神：${serv_abl}/3`;
          const c_se = `${serv_exp >= 200 ? '✔' : '✘'}侍奉快乐经验：${serv_exp}/200`;
          const c_m2 = `${mark2 >= 3 ? '✔' : '✘'}屈服刻印：${mark2}/3`;
          era.print(
            `　　└ [爱慕条件] ${c_m3} ｜ ${c_fav} ｜ ${c_ob} ｜ ${c_sa} ｜ ${c_se} ｜ ${c_m2}`,
          );
          const l_lu = `${lust >= 3 ? '✔' : '✘'}欲望：${lust}/3`;
          const l_sn = `${sense_sum >= 10 ? '✔' : '✘'}四围感觉合计：${sense_sum}/10`;
          const l_ab = `${abn_exp >= 3 ? '✔' : '✘'}异常经验：${abn_exp}/3`;
          const l_m1 = `${mark1 >= 3 ? '✔' : '✘'}快乐刻印：${mark1}/3`;
          const l_m2 = `${mark2 >= 2 ? '✔' : '✘'}屈服刻印：${mark2}/2`;
          era.print(
            `　　└ [淫乱条件] ${l_lu} ｜ ${l_sn} ｜ ${l_ab} ｜ ${l_m1} ｜ ${l_m2}`,
          );
        }
      }
    }
    era.drawLine();
    if ((era.version && era.version.engine !== undefined) || (era.print && era.print._s)) {
      era.printButton('返回魔王城宝库', 999);
      await era.input();
    } else {
      await era.printAndWait('（查阅完毕，点击任意处返回宝库）');
    }
    return true;
  }
  if (result >= 400 && result <= 423) {
    if ((era.get(`item:${result}`) || 0) > 0) {
      await use_consumable_from_treasury(result);
      return true;
    }
  }
  // 【2026-11-06】调教道具（0..58 段，炼金产出的排卵诱发剂/筋弛缓剂等）：900 + item_id
  if (result >= TRAIN_ITEM_CODE_BASE && result <= TRAIN_ITEM_CODE_BASE + 58) {
    const item_id = result - TRAIN_ITEM_CODE_BASE;
    if (TRAIN_ITEM_IDS.includes(item_id) && (era.get(`item:${item_id}`) || 0) > 0) {
      await use_train_item_from_treasury(item_id);
      return true;
    }
  }
  if (result === 803) {
    await batch_feed_consumables_menu(0);
    return true;
  }
  if (result === 801) {
    await sweep_captive_bags();
    return true;
  }
  if (result === 800) {
    await pick_chara_for_armory();
    return true;
  }
  if (result === 888) {
    await require('#/system/event-bus-lite').call_handler('page:atelier');
    return true;
  }
  return false;
}


/**
 * 构建魔城宝库现代舞台（TreasuryStage.vue）payload。
 */
function build_treasury_stage_payload() {
  ensure_atelier_init();
  const essence = get_succubus_essence();
  const intelCount = era.get('cflag:0:9425') || 0;
  const weakCharges = era.get('cflag:0:9424') || 0;
  const warSupplyCount = era.get('cflag:0:9436') || 0;
  const hasLoveMeter = (era.get('item:37') || 0) > 0;

  const materials = ALCHEMY_MATERIALS.map((m) => ({
    idx: m.idx,
    name: m.name,
    count: get_atelier_material(m.idx),
  }));

  const essenceActions = [
    {
      acc: 701,
      label: '汲取精粹 / 魔力超载',
      costText: '耗 1 枚',
      summary: '恢复魔王气力 500、体力 300，永久最大气力 +15',
      disabled: essence < 1,
      tooltip: clean_treasury_parens(
        '每 1 枚淫魔精粹为魔王恢复 500 点气力与 300 点体力，并永久提升最大气力上限 +15；持有 2 枚以上支持批量使用。',
      ),
    },
    {
      acc: 702,
      label: '精粹灌注 / 魅魔洗礼',
      costText: '耗 2 枚',
      summary: '限破冰深化角色（6次上限）：欲情/恭顺宝珠 +600、好感 +100、回体 200',
      disabled: essence < 2,
      tooltip: clean_treasury_parens(
        '需亲手调教破冰深化（≥2次且反抗≤1，或已陷落），每角色限 6 次；每 2 枚赋予欲情/恭顺宝珠各 +600、好感 +100（未陷落受日常软顶限制）并恢复体力 200（不再加永久攻防/上限或消反抗刻印）。',
      ),
    },
    {
      acc: 703,
      label: '精粹催化 / 必大成功',
      costText: '耗 2 枚',
      summary: '代替常规素材，立即催动大釜完成 1 炉必定大成功炼成',
      disabled: essence < 2,
      tooltip: clean_treasury_parens(CATALYSIS_HELP),
    },
    {
      acc: 704,
      label: '精粹凝晶 / 点化灵材',
      costText: '耗 3 枚',
      summary: '点化为以太核×1、黄金树液×2、秘银矿簇×2 及力/守种子各 1',
      disabled: essence < 3,
      tooltip: clean_treasury_parens(
        '每 3 枚淫魔精粹直接点化为星辉以太核×1、黄金树液×2、秘银矿簇×2，以及可当场服用的力之种子×1 与守之种子×1。',
      ),
    },
  ];

  const hubActions = [
    {
      acc: 888,
      label: '前往魔城炼金工坊',
      badge: '工坊',
      summary: '调配自动炼金阵、扩建大釜采集园或折现冗余素材',
      disabled: false,
      tooltip: '进入魔城领地炼金工坊与魔导采集园，调配自动炼金阵、扩建大釜采集园或折现冗余素材。',
    },
    {
      acc: 705,
      label: '暗部搜集密函',
      badge: '2,500 G',
      summary: `当前持有 ${intelCount} 份，可用于审讯免金或战前识破敌军弱点`,
      disabled: era_flag.money < 2500,
      tooltip: '不消耗半日时段；花费 2,500 G 令魔城暗部搜集 1 份敌情弱点密函入库。',
    },
    {
      acc: 706,
      label: '部署弱点识破',
      badge: `备 ${weakCharges} 场`,
      summary: '消耗 1 份密函，下场战斗敌伤 -15%、我伤 +15%',
      disabled: intelCount < 1,
      tooltip: '消耗 1 份敌情弱点密函看破敌方防线破绽，令下场战斗敌伤 -15%、我伤 +15%，可叠加生效场次。',
    },
    {
      acc: 709,
      label: '深渊魔导齐射',
      badge: `备 ${warSupplyCount} 次 / 25,000 G`,
      summary: '补充 2 次出征齐射，出征总战力提升 25%',
      disabled: era_flag.money < 25000,
      tooltip: '不消耗半日时段；消耗 25,000 G 补充 2 次出征齐射，令接下来 2 次侵略出征总战斗力提升 25%。',
    },
    {
      acc: 710,
      label: '深渊神格灌顶',
      badge: '200,000 G',
      summary: '每阶突破等级上限 +25、永久攻防 +25、体气 +600、经验 +5000',
      disabled: era_flag.money < 200000,
      tooltip: '每阶消耗 200,000 G 为选定角色突破 +25 级个人等级上限，永久攻防各 +25、体气 +600、经验 +5,000，支持 1/5/10 连灌。',
    },
    {
      acc: 711,
      label: '御赐部下勋章',
      badge: `魔王余 ${era.get('exp:0:81') || 0} 枚`,
      summary: '将魔王持有的勋章 1:1 转授给指定部下，加速上位转职与攻防叠加',
      disabled: (era.get('exp:0:81') || 0) < 1,
      tooltip: '将魔王持有的勋章 1:1 御赐给指定部下（用于解锁 10 枚上位职门槛及魔界将军/魔导神官/恶堕阶职永久攻防加成）。',
    },
    {
      acc: 712,
      label: '饮用鲜榨魔乳',
      badge: `库存 ${get_total_kept_milk_bottles()} 瓶`,
      summary: '按角色饮用自留装瓶母乳，魔王体气各+600，部下体+800/气+500/好感+20',
      disabled: get_total_kept_milk_bottles() < 1,
      tooltip: '不消耗半日时段；饮用调教后自留装瓶的鲜榨魔乳恢复体力与气力。',
    },
  ];
  // 现代壳的行囊角标只表示可收数量，另列因满仓仍留在原处的道具。
  const bag = return_bag_items({ preview: true });
  if (bag.kept) {
    hubActions.unshift({
      acc: 801,
      label: '行囊收缴 / 部分库存已满',
      badge: `可收 ${bag.ids.length} 件`,
      summary: `${bag.kept} 件仍在原行囊，腾出对应库存后可再收缴。`,
      disabled: !bag.ids.length,
      tooltip: '仅收缴能放入仓库的道具，满仓道具和未鉴定标记保留在原位。',
    });
  }
  const heldConsumablesNow = list_held_consumables();
  const heldConsumablesTotal = heldConsumablesNow.reduce((s, r) => s + r.count, 0);
  const heldStatTotal = list_held_consumables(PERMANENT_STAT_ITEM_IDS).reduce(
    (s, r) => s + r.count,
    0,
  );
  hubActions.push({
    acc: 803,
    label: '批量喂食种子与属性道具',
    badge: `库存 ${heldConsumablesTotal} 个`,
    summary: `默认锁定魔王，一键全喂 ${heldStatTotal} 个永久属性类或自由多选连喂`,
    disabled: heldConsumablesTotal <= 0,
    tooltip:
      '打开批量喂食工作台：默认锁定魔王（可随时切换部下），支持一键全喂全部永久属性种子/强化秘药、四大种子、经验道具或自由勾选多种道具一次喂完。',
  });
  if (hasLoveMeter) {
    hubActions.push({
      acc: 708,
      label: '好感测定仪全员总表',
      badge: '透视',
      summary: '一键列出城内全员好感度、调教次数与陷落推进差额',
      disabled: false,
      tooltip: '不消耗半日时段；一键列出城内全员好感度、调教次数、顺从欲望等级与陷落推进条件。',
    });
  }

  const consumables = [];
  if (heldConsumablesTotal > 0) {
    consumables.push({
      acc: 803,
      id: 404,
      name: '一键批量喂食（默认魔王 / 多选连喂）',
      count: heldConsumablesTotal,
      summary: `一次喂完多种种子与属性秘药（永久属性类 ${heldStatTotal} 个，可随时切换目标角色）`,
      tooltip:
        '打开批量喂食工作台：默认锁定魔王（可随时切换部下），支持一键全喂全部永久属性种子/强化秘药、四大种子、经验道具或自由多选连喂。',
    });
  }
  for (let id = 400; id <= 423; id += 1) {
    const cnt = era.get(`item:${id}`) || 0;
    if (cnt <= 0) continue;
    const name = era.get(`itemname:${id}`) || `道具${id}`;
    const eff = CONSUMABLE_DIRECT_EFFECTS[id];
    const desc = eff ? eff.summary : '点击选人使用';
    consumables.push({
      acc: id,
      id,
      name,
      count: cnt,
      summary: clean_treasury_parens(desc),
      tooltip: clean_treasury_parens(`${name} / 库存 ${cnt} | 效果：${item_help(id) || desc}`),
    });
  }

  let trainUseText = {};
  try {
    trainUseText = require('#/page/page-item-shop').USE_EFFECTS || {};
  } catch (_) {
    trainUseText = {};
  }
  const trainItems = [];
  for (const id of TRAIN_ITEM_IDS) {
    const cnt = era.get(`item:${id}`) || 0;
    if (cnt <= 0) continue;
    const name = era.get(`itemname:${id}`) || `道具${id}`;
    const effDesc = trainUseText[id] || '点击选人使用';
    const need = get_medicine_need_summary(id);
    const sumPrefix = need.badgeText ? `${need.badgeText}｜` : '';
    const tipExtra = need.tooltipLine ? ` | ${need.tooltipLine}` : '';
    trainItems.push({
      acc: TRAIN_ITEM_CODE_BASE + id,
      id,
      name,
      count: cnt,
      summary: `${sumPrefix}${clean_treasury_parens(effDesc)}`,
      tooltip: clean_treasury_parens(`对角色使用 ${name} / 库存 ${cnt} | 效果：${item_help(id) || effDesc}${tipExtra}`),
    });
  }

  const { weapons, armors } = build_armory_stock();
  const itemKeys = new Set(era.get('itemkeys') || []);
  const traps = [];
  if ((era.get('item:90') || 0) > 0) {
    traps.push({ id: 90, label: `触手生物 ×${era.get('item:90')} 已培育` });
  }
  for (let id = 59; id <= 89; id += 1) {
    if (!itemKeys.has(id)) continue;
    const cnt = era.get(`item:${id}`) || 0;
    if (cnt > 0) {
      traps.push({
        id,
        label: `${era.get(`itemname:${id}`) || `陷阱${id}`} ×${cnt}`,
      });
    }
  }
  const siege = [];
  for (let id = 92; id <= 95; id += 1) {
    const cnt = era.get(`item:${id}`) || 0;
    if (cnt > 0) {
      siege.push({
        id,
        label: `${era.get(`itemname:${id}`) || `器械${id}`} ×${cnt}`,
        tooltip: '建造后永久驻扎军械库，在侵略与远征中自动生效。',
      });
    }
  }

  return {
    essence,
    intelCount,
    weakCharges,
    warSupplyCount,
    materials,
    essenceActions,
    hubActions,
    consumables,
    trainItems,
    armory: { weapons, armors, traps, siege },
    bagLootCount: bag.ids.length,
  };
}

module.exports = {
  build_treasury_stage_payload,
  get_castle_targets,
  CFLAG_SUCCUBUS_ESSENCE,
  ESSENCE_INFUSION_CAP,
  KEY_ESSENCE_INFUSION_COUNT,
  CONSUMABLE_DIRECT_EFFECTS,
  get_essence_infusion_count,
  get_succubus_essence,
  add_succubus_essence,
  draw_succubus_essence_section,
  spend_succubus_essence,
  count_captive_bag_items,
  draw_treasury_sections,
  batch_feed_consumables_menu,
  handle_treasury_input,
};
