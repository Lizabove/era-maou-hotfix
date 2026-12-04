/**
 * @file 【角色装备与专属衣橱】独立操作界面（page-chara-wardrobe-equip.js，2026-10-27 v0.5.8 审计修正版）。
 *
 * 核心能力与审计保障：
 *   1. 外观皮肤（无数值纯好看）与战斗装备（有数值加攻防）严格分区；
 *   2. 专属衣橱支持主时装（CFLAG:41）与特别配饰（CFLAG:42）无上限永久解锁与 0 G 免费换穿；
 *   3. 装卸武器（550）、防具（553）、戒指（551/552）必调 equip_get 将旧装备退回背包，绝不吞装备；
 *   4. 保留并支持武器/防具/戒指 +1~+10 强化（魔王 LV30 开放，10,000G/级）与武器 9 种附魔前缀；
 *   5. 内置【魔界铁匠铺锻造】与【军需官行囊补给 / 俘虏道具收缴】，确保所有新增神兵（353..359）、防具（360..369）与 EX 道具（414..423）均可顺畅获取与装配；
 *   6. 全按钮接入 hover-descriptions.js 的 item_help / ring_help 详细悬停说明。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { change_screen } = require('#/page/components/screen-change');
const { chara } = require('#/facade/chara');
const { chara_callname } = require('#/utils/callname-utils');
const {
  clothtype_main2_text,
  clothtype_special_text,
  clothtype_text,
  MAIN2_TABLE,
  SPECIAL_TABLE,
} = require('#/page/page-clothtype');
const {
  dress_neatly,
  free_equip_clothing,
  free_equip_special_clothing,
  get_unlocked_clothes,
  get_unlocked_special_clothes,
  strip_all,
  underwear_only,
} = require('#/system/wardrobe');
const {
  equip_armor_spans,
  equip_ring_spans,
  equip_weapon_spans,
  spans_text,
} = require('#/system/equip/equip-print');
const {
  decode_equip_no,
  encode_equip_no,
  equip_database,
  equip_get,
} = require('#/system/equip/equip-lookup');
const { usable_equipment } = require('#/system/equip/equip-usable');
const { weapon_restore } = require('#/system/equip/weapon-restore');
const { EQUIP_DATABASE, EQUIP_ENCHANT, EQUIP_PREFIX_NAMES } = require('#/data/equip-database');
const { get_cloth_flavor, get_cloth_look_by_id } = require('#/data/cloth-flavor');
const { item_help, ring_help } = require('#/utils/hover-help');
const { tailor_core } = require('#/page/page-tailor');
const { print_button_grid } = require('#/utils/button-grid');
const { log_caught_error } = require('#/utils/safe-catch');
const { emit_wardrobe_ui } = require('#/utils/subpage-ui-payload');
const { with_deferred_flush } = require('#/utils/text-style');

function clean_equip_parens(text) {
  return String(text || '')
    .replace(/\s*[（(]\s*([^）)]*)\s*[）)]/g, (_, inner) => (inner ? ` / ${inner}` : ''))
    .replace(/\s+\/\s+([，。；：｜])/g, '$1');
}

const ITEM_FIRST_SLOT = 560;
const ITEM_SLOT_COUNT = 5;
const ENHANCE_LEVEL = 30;
const ENHANCE_UNIT = 10000;
const SLOT_SAVED_WEAPON_LV = 9461;
const SLOT_SAVED_ARMOR_LV = 9462;
const SLOT_SAVED_RING_A_LV = 9463;
const SLOT_SAVED_RING_B_LV = 9464;
const MAX_WEAPON_ARMOR_LV = 15;
const MAX_RING_LV = 10;
const clamp_equip_lv = (lv, max) =>
  Math.max(0, Math.min(max, Math.floor(Number(lv) || 0)));

/**
 * 铁匠铺武器/防具强化上限（挂钩界域征服进度）：
 *   - 开局上限 +5
 *   - 征服人间界（flag:82 !== 0）开到 +10
 *   - 征服精灵界（flag:87 >= 1）开到 +15
 *   - 征服龙脉界（flag:89 >= 1）开放终极强化上限（沿用原上限 MAX_WEAPON_ARMOR_LV）
 * @returns {number}
 */
function get_forge_enhance_cap() {
  if ((era.get('flag:89') || 0) >= 1) return MAX_WEAPON_ARMOR_LV;
  if ((era.get('flag:87') || 0) >= 1) return 15;
  if ((era.get('flag:82') || 0) !== 0) return 10;
  return 5;
}

/**
 * 获取当前铁匠铺强化上限与下一界域解锁提示。
 * @returns {{ cap: number, is_ultimate: boolean, next_hint: string }}
 */
function get_forge_enhance_cap_info() {
  const cap = get_forge_enhance_cap();
  if ((era.get('flag:89') || 0) >= 1) {
    return { cap, is_ultimate: true, next_hint: '已开放终极强化上限' };
  }
  if ((era.get('flag:87') || 0) >= 1) {
    return { cap, is_ultimate: false, next_hint: '征服龙脉界后开放终极强化上限' };
  }
  if ((era.get('flag:82') || 0) !== 0) {
    return { cap, is_ultimate: false, next_hint: '征服精灵界后解锁 +15' };
  }
  return { cap, is_ultimate: false, next_hint: '征服人间界后解锁 +10' };
}
function get_enhance_unit() {
  return require('#/chara/maou-sovereign-talent').has_maou_talent('4B')
    ? 8000
    : ENHANCE_UNIT;
}

function has_dragon_forge_discount() {
  let has_discount = false;
  try {
    has_discount = Boolean(
      require('#/system/stronghold/realm-governance').has_dragon_forge_discount(),
    );
  } catch (_) {
    has_discount = false;
  }
  return has_discount;
}

function apply_dragon_forge_discount(cost) {
  const base = Math.floor(cost);
  return has_dragon_forge_discount() ? Math.floor(base * 0.5) : base;
}

const UNIQUE_WEAPON_IDS = [376];
const UNIQUE_ARMOR_IDS = [386];

/** 武器铁匠铺锻造定价表（340..359、370..375） */
const WEAPON_FORGE_PRICES = {
  340: 800,
  341: 800,
  342: 900,
  343: 800,
  344: 1000,
  345: 1200,
  346: 1200,
  347: 1500,
  348: 1500,
  350: 1400,
  351: 1800,
  352: 1400,
  353: 15000,
  354: 18000,
  355: 12000,
  356: 14000,
  357: 14000,
  358: 15000,
  359: 13000,
  370: 11000,
  371: 14500,
  372: 16500,
  373: 11500,
  374: 17500,
  375: 26000,
};

/** 武器铁匠铺锻造所需魔王最低等级（353..359 / 370..375 高阶神兵需魔王 Lv.25~55+，防止前期直接买神装） */
const WEAPON_FORGE_REQ_LV = {
  353: 35,
  354: 45,
  355: 30,
  356: 35,
  357: 35,
  358: 40,
  359: 30,
  370: 25,
  371: 32,
  372: 38,
  373: 28,
  374: 42,
  375: 55,
};

/** 防具铁匠铺锻造定价表（360..369、380..385） */
const ARMOR_FORGE_PRICES = {
  360: 1200,
  361: 2500,
  362: 5000,
  363: 8000,
  364: 6500,
  365: 5500,
  366: 12000,
  367: 16000,
  368: 14000,
  369: 25000,
  380: 3800,
  381: 8500,
  382: 13500,
  383: 15000,
  384: 21000,
  385: 34000,
};

/** 防具铁匠铺锻造所需魔王最低等级 */
const ARMOR_FORGE_REQ_LV = {
  360: 1,
  361: 5,
  362: 15,
  363: 25,
  364: 20,
  365: 18,
  366: 35,
  367: 45,
  368: 40,
  369: 60,
  380: 12,
  381: 28,
  382: 38,
  383: 42,
  384: 52,
  385: 68,
};

/** 秘宝行正面魔导戒指直购定价表（12 种纯正面戒指） */
const RING_SHOP_PRICES = {
  307: 4000, // 怪力戒指（攻击+）
  308: 4000, // 强韧戒指（防御+）
  304: 6000, // 再生戒指（回体力）
  305: 6000, // 意志戒指（回气力）
  316: 5000, // 陷阱回避戒指
  317: 5500, // 侵攻戒指
  318: 5500, // 结界戒指
  301: 12000, // 破坏戒指（终伤+）
  302: 12000, // 守护戒指（攻防比例+）
  303: 16000, // 加速戒指（速度先手）
  310: 22000, // 成长戒指（额外经验）
  309: 28000, // 支配戒指（收服魔物/深渊惑控共鸣）
};

/** 秘宝行正面魔导戒指直购所需魔王最低等级 */
const RING_SHOP_REQ_LV = {
  307: 1,
  308: 1,
  304: 1,
  305: 1,
  316: 10,
  317: 10,
  318: 10,
  301: 20,
  302: 20,
  303: 25,
  310: 35,
  309: 45,
};

/** EX 战斗消耗品军需官补给定价表（400..423） */
const EX_SUPPLY_PRICES = {
  400: 300,
  401: 300,
  402: 600,
  403: 600,
  404: 1000,
  405: 1000,
  406: 500,
  407: 1000,
  408: 1000,
  409: 1200,
  410: 800,
  411: 1000,
  412: 800,
  413: 1200,
  414: 2500,
  415: 2000,
  416: 1200,
  417: 1800,
  418: 1500,
  419: 2200,
  420: 1000,
  421: 1500,
  422: 1800,
  423: 3000,
};

/**
 * 安全退回旧装备（武器/防具/戒指）：
 *   - 武器槽若只是缺省 40 号白板剑（无强化无前缀）则不刷库存，避免无限白嫖白板剑；
 *   - 其余有效装备一律调 equip_get 退回 item:(300+识别号)。
 */
/**
 * 修复初始空手角色（如 31 琼 / 32 普林希斯 / 33 嘉德 / 35 菲娅 / 37 露露姆，预设 CFLAG:550 = -1）
 * 在衣橱装武时因 decode_equip_no(-1) 算出 -101000+id 负值导致吞武器且无法装备的缺陷。
 */
function normalize_weapon_slot(cid) {
  const raw_w = era.get(`cflag:${cid}:550`) || 0;
  if (raw_w <= -100900 && raw_w >= -100960) {
    const recovered_id = raw_w + 101000;
    if ((recovered_id >= 40 && recovered_id <= 59) || (recovered_id >= 70 && recovered_id <= 76)) {
      era.set(`cflag:${cid}:550`, recovered_id);
      return recovered_id;
    }
  }
  return raw_w;
}

/**
 * 清洗并自愈角色战斗装备编码与独立强化记忆槽：
 *   1. 将武器（550）/防具（553）强化强度钳制在 0..15，戒指（551/552）钳制在 0..10；
 *   2. 修复旧版 cflag:9381..9384 撞车导致的百位溢出附魔前缀（防具/戒指强制无前缀，武器校验合法前缀）；
 *   3. 仅对非魔王角色（cid > 0）迁移旧记忆槽 9382..9384 到 9462..9464（严禁触碰魔王 cid=0 的远征掩码）。
 */
function sanitize_equip_slots(cid) {
  if (cid === undefined || cid === null || cid < 0) return;
  const w_stored = normalize_weapon_slot(cid);
  if (w_stored > 0) {
    const dec = decode_equip_no(w_stored);
    const lv = clamp_equip_lv(dec.强度, MAX_WEAPON_ARMOR_LV);
    const prefix =
      dec.前缀 === 0 || EQUIP_ENCHANT[dec.前缀] !== undefined ? dec.前缀 : 0;
    const clean = encode_equip_no(dec.识别号, lv, prefix);
    if (clean !== w_stored) {
      era.set(`cflag:${cid}:550`, clean);
    }
  }
  const a_stored = era.get(`cflag:${cid}:553`) || 0;
  if (a_stored > 0) {
    const dec = decode_equip_no(a_stored);
    const lv = clamp_equip_lv(dec.强度, MAX_WEAPON_ARMOR_LV);
    const clean = encode_equip_no(dec.识别号, lv, 0);
    if (clean !== a_stored) {
      era.set(`cflag:${cid}:553`, clean);
    }
  }
  for (const r_slot of [551, 552]) {
    const r_stored = era.get(`cflag:${cid}:${r_slot}`) || 0;
    if (r_stored > 0) {
      const dec = decode_equip_no(r_stored);
      const lv = clamp_equip_lv(dec.强度, MAX_RING_LV);
      const clean = encode_equip_no(dec.识别号, lv, 0);
      if (clean !== r_stored) {
        era.set(`cflag:${cid}:${r_slot}`, clean);
      }
    }
  }
  if (cid > 0) {
    for (const [old_slot, new_slot, max_lv] of [
      [9382, SLOT_SAVED_ARMOR_LV, MAX_WEAPON_ARMOR_LV],
      [9383, SLOT_SAVED_RING_A_LV, MAX_RING_LV],
      [9384, SLOT_SAVED_RING_B_LV, MAX_RING_LV],
    ]) {
      const old_val = era.get(`cflag:${cid}:${old_slot}`) || 0;
      if (old_val > 0) {
        const clamped = clamp_equip_lv(old_val, max_lv);
        if (clamped > 0) {
          era.set(
            `cflag:${cid}:${new_slot}`,
            Math.max(era.get(`cflag:${cid}:${new_slot}`) || 0, clamped),
          );
        }
        era.set(`cflag:${cid}:${old_slot}`, 0);
      }
    }
  }
}

function return_old_equip(stored, is_weapon = false) {
  if (!stored || stored <= 0) return;
  if (is_weapon && stored === 40) return;
  equip_get({ 存储编号: stored });
}

/**
 * 安全退回旧 EX 行囊道具（400..423）回魔王城 item 库存。
 */
function return_old_ex_item(stored_item) {
  if (!stored_item || stored_item <= 0) return;
  const actual_id = stored_item > 1000 ? stored_item - 1000 : stored_item;
  if (actual_id >= 400 && actual_id <= 423) {
    const count = (era.get(`item:${actual_id}`) || 0) + 1;
    era.set(`item:${actual_id}`, count > 99 ? 99 : count);
  }
}

/**
 * 角色装备与专属衣橱交互主菜单。
 * @param {number} cid 角色 ID
 */
async function chara_wardrobe_equip_menu(cid) {
  if (cid < 0) return;

  for (;;) {
    await change_screen();
    const name = chara_callname(cid);
    with_deferred_flush(() => {
    sanitize_equip_slots(cid);
    weapon_restore(cid); // 实时刷新攻防数值

    const lv = era.get(`cflag:${cid}:9`) || 1;
    const hp = era.get(`base:${cid}:0`) || 0;
    const max_hp = era.get(`maxbase:${cid}:0`) || 1;
    const mp = era.get(`base:${cid}:1`) || 0;
    const max_mp = era.get(`maxbase:${cid}:1`) || 1;
    const base_atk = era.get(`cflag:${cid}:13`) || 0;
    const base_def = era.get(`cflag:${cid}:14`) || 0;
    const atk = chara(cid).dungeon.攻击力 || 0;
    const def = chara(cid).dungeon.防御力 || 0;
    const unlocked_main = get_unlocked_clothes(cid);
    const unlocked_sp = get_unlocked_special_clothes(cid);

    const {
      get_atk_def_breakdown,
      get_combat_resonance_breakdown,
      get_ring_and_armor_mitigation_breakdown,
    } = require('#/chara/combat-aura-summary');
    const w_atk_bd = get_atk_def_breakdown(cid);
    const w_res_bd = get_combat_resonance_breakdown(cid);
    const w_mit_bd = get_ring_and_armor_mitigation_breakdown(cid);
    era.print(`□ 【${name}】的角色装备与专属衣橱（LV.${lv}）`);
    era.print([
      {
        content: ` 战斗面板：总攻击 ${atk}（基础 ${base_atk}） | 总防御 ${def}（基础 ${base_def}） | 体力 ${hp}/${max_hp} | 气力 ${mp}/${max_mp} | 资金：${era_flag.money} G`,
        title: w_atk_bd.tooltip,
      },
    ]);
    era.print([
      {
        content: ` ★ ${w_res_bd.summary_line}`,
        color: w_res_bd.active ? '#88ddff' : '#aaaaaa',
        title: w_res_bd.tooltip,
      },
    ]);
    era.drawLine();

    // ── 区块一：外观皮肤（无数值・纯好看） ──
    era.print([
      {
        content: ` ◆ 外观皮肤（日常时装 / 无数值纯好看|已解锁时装 ${unlocked_main.length} 件 / 配饰 ${unlocked_sp.length} 件）`,
        color: '#ffaaee',
      },
    ]);
    const worn_bits = era.get(`cflag:${cid}:40`) || 0;
    const cur_main_id = era.get(`cflag:${cid}:41`) || 0;
    const cur_sp_id = era.get(`cflag:${cid}:42`) || 0;
    const is_default_maou_garb =
      cid === 0 && worn_bits === 0 && cur_main_id === 0;
    const pose_str = is_default_maou_garb
      ? '身披漆黑的魔王战袍与暗金肩甲'
      : clothtype_text(cid);
    const main_garb_str = is_default_maou_garb
      ? '漆黑魔王战袍（默认常服）'
      : cur_main_id === 0
        ? '无'
        : (worn_bits & 28) !== 0
          ? clothtype_main2_text(cid)
          : `${clothtype_main2_text(cid)}（已脱下）`;
    const sp_raw_str = clothtype_special_text(cid);
    const special_garb_str =
      !sp_raw_str || cur_sp_id === 0
        ? '无'
        : (worn_bits & 64) !== 0
          ? sp_raw_str
          : `${sp_raw_str}（未佩戴）`;
    era.print(` 　当前着装姿态：【${pose_str}】`);
    era.print(
      ` 　当前主时装：${main_garb_str}　|　特别配饰：${special_garb_str}`,
    );
    if (!is_default_maou_garb) {
      const look_line = get_cloth_flavor(cid, 'look');
      if (look_line) {
        era.print([{ content: ` 　${look_line}`, color: '#c8b8d8' }]);
      }
    }

    era.printButton('一键穿戴整齐（免费换回默认常服与整齐内衣）', 1, {
      title: '免费且不占时段；为该角色穿回默认常服（如露露姆的女仆装）、穿齐胸罩与内裤，并清理所有衣物污损。',
    });
    era.printButton('一键彻底全裸（解除所有外衣与内衣束缚）', 2, {
      title: '免费且不占时段；将角色的上装、下装、胸罩与内裤全部褪下，保持全裸姿态（未陷落且顺从+露出<3的角色在调教结束后仍会害羞穿回）。',
    });
    era.printButton('一键仅穿贴身内衣（卸下外装，仅保留胸罩与内裤）', 3, {
      title: '免费且不占时段；脱去外层衣服与裙裤，仅保留贴身胸罩与内裤姿态。',
    });
    era.printButton(
      `打开专属衣橱（免费换穿已解锁的 ${unlocked_main.length} 件时装与 ${unlocked_sp.length} 件配饰）`,
      4,
      {
        title: '免费且不占时段；自由切换角色入队自带或曾在服饰商城购买过的全部时装与配饰，无需重复花钱。',
      },
    );
    era.printButton('前往裁缝服饰商城（选购全新外观时装并永久入库）', 5, {
      title: '进入服饰店（[108]）选购尚未拥有的新衣服、黑市制服或配饰，购买后自动永久收录进该角色的专属衣橱。',
    });

    era.drawLine();

    // ── 区块二：战斗装备（有数值・加攻防） ──
    era.print([{ content: ' ◆ 战斗装备（神兵与战甲 / 决定地城迎击与远征战力）', color: '#88ddff' }]);

    // 武装
    const w_stored = era.get(`cflag:${cid}:550`) || 0;
    const w_rec = { 存储编号: w_stored > 0 ? w_stored : 40 };
    equip_database(w_rec);
    era.print([
      { content: ' 　武装武器：' },
      ...equip_weapon_spans(w_rec),
      {
        content: `（伤害强化 ${w_rec.伤害强化 || 100}% | 连击率 ${w_rec.连击率 || 0}% | 失手率 ${w_rec.失手率 || 0}% | 破防伤害 ${w_rec.防御伤害 || 100}% | 气力伤害 ${w_rec.气力伤害 || 100}%）`,
      },
    ]);

    // 防具
    const armor_stored = era.get(`cflag:${cid}:553`) || 0;
    if (armor_stored > 0) {
      const a_rec = { 存储编号: armor_stored };
      equip_database(a_rec);
      const def_base =
        a_rec.防御力 ||
        (EQUIP_DATABASE[a_rec.识别号] && EQUIP_DATABASE[a_rec.识别号].防御力) ||
        (a_rec.识别号 >= 60 ? (a_rec.识别号 - 59) * 4 : 6);
      const total_def_add = def_base + (a_rec.强度 || 0) * 3;
      era.print([
        { content: ' 　战斗防具：' },
        ...equip_armor_spans(a_rec),
        {
          content: `（直接提升面板防御力 DEF +${total_def_add} | 受击HP减免-${w_mit_bd.armor_hp_red}% / 气力（士气）减免-${w_mit_bd.armor_en_red}%${a_rec.气力回复 ? ` | 每回合气力回复+${a_rec.气力回复}` : ''}）`,
        },
      ]);
    } else {
      era.print(' 　战斗防具：无（未穿戴战斗护甲，防御力加成 +0）');
    }

    // 饰品
    const r1_stored = era.get(`cflag:${cid}:551`) || 0;
    const r2_stored = era.get(`cflag:${cid}:552`) || 0;
    const r1_str = r1_stored > 0 ? spans_text(equip_ring_spans({ 存储编号: r1_stored })) : '无';
    const r2_str = r2_stored > 0 ? spans_text(equip_ring_spans({ 存储编号: r2_stored })) : '无';
    era.print([
      {
        content: ` 　饰品指轮：槽位[A] ${r1_str}　|　槽位[B] ${r2_str}`,
      },
      {
        content: w_mit_bd.ring_resonance
          ? `　★【${w_mit_bd.ring_resonance.tag}】`
          : '　（同效双戒或支配+洗脑双戒可激活隐藏共鸣）',
        color: w_mit_bd.ring_resonance ? '#ffd787' : '#888888',
        title: w_mit_bd.ring_resonance
          ? w_mit_bd.ring_resonance.desc
          : '【双戒隐藏共鸣规则】\n- 佩戴两枚相同效果的戒指：触发【双戒同频共鸣】（全伤害与气力/士气削减 +10%）\n- 佩戴【支配戒指+洗脑戒指】：触发【深渊惑控共鸣】（对敌气力/士气削减 +25%，且每次命中额外灌注 +40 欲情宝珠）',
      },
    ]);

    // EX 战斗道具背包
    const ex_items = [];
    for (let i = 0; i < ITEM_SLOT_COUNT; i += 1) {
      const it = era.get(`cflag:${cid}:${ITEM_FIRST_SLOT + i}`) || 0;
      const actual_id = it > 1000 ? it - 1000 : it;
      const it_name =
        actual_id > 0
          ? `${era.get(`itemname:${actual_id}`) || `道具${actual_id}`}${it > 1000 ? '(未鉴定)' : ''}`
          : '空';
      ex_items.push(`[${i + 1}] ${it_name}`);
    }
    era.print(` 　随身行囊：${ex_items.join('　')}`);

    era.printButton('更换 / 锻造 / 强化武装武器', 11, {
      title: '从库存更换趁手武器（旧武器自动退回背包）、在铁匠铺锻造 340~359 / 370~375 神兵，或进行 +1~+10 强化与附魔前缀铭刻。',
    });
    era.printButton('更换 / 锻造 / 强化战斗防具（战甲/法袍）', 12, {
      title: '装备或锻造 360~369 / 380~385 战斗防具（旧防具自动退回背包），直接为角色附加面板防御力（DEF）与受击减伤。',
    });
    era.printButton('更换 / 强化饰品戒指（槽位 A / B）', 13, {
      title: '更换或强化两枚魔法戒指（300~322，旧戒指自动退回背包），激活攻击、防御、速度、再生、支配等被动效果。',
    });
    era.printButton('随身 EX 战斗行囊管理（配装 / 军需补给 / 收缴俘虏道具）', 14, {
      title: '管理角色随身 5 格战斗道具（400~423），支持一键收缴城内俘虏战利品入库，或向军需官直购高等治疗药水，高等复原术卷轴等补给。',
    });

    era.drawLine();
    era.printButton('返回上一页', 999, { title: '保存当前外观与装备配置并返回。' });

    try {
      const armorSummary =
        armor_stored > 0
          ? spans_text(equip_armor_spans({ 存储编号: armor_stored }))
          : '无';
      emit_wardrobe_ui(cid, {
        clothText: pose_str,
        mainGarb: main_garb_str,
        specialGarb: special_garb_str,
        resonanceLine: w_res_bd ? w_res_bd.summary_line : '',
        weaponText: spans_text(equip_weapon_spans(w_rec)),
        armorText: armorSummary,
        ringText: `[A] ${r1_str} ｜ [B] ${r2_str}`,
        exBagText: ex_items.join(' '),
        unlockedMain: unlocked_main.length,
        unlockedSpecial: unlocked_sp.length,
      });
    } catch (err) {
      log_caught_error('page/page-chara-wardrobe-equip:emit_wardrobe_ui', err);
    }
    });
    const choice = await era.input();
    if (choice === 999) return;

    if (choice === 1) {
      dress_neatly(cid);
      const wear_line = get_cloth_flavor(cid, 'wear');
      if (wear_line) era.print(wear_line);
      await era.printAndWait(`已为【${name}】穿好默认常服与整齐内衣（当前姿态：【${clothtype_text(cid)}】）！`);
      continue;
    }
    if (choice === 2) {
      const strip_line = get_cloth_flavor(cid, 'strip');
      strip_all(cid);
      if (strip_line) era.print(strip_line);
      await era.printAndWait(`已将【${name}】全身衣物褪下，当前处于【全裸】姿态。`);
      continue;
    }
    if (choice === 3) {
      const strip_line = get_cloth_flavor(cid, 'strip');
      underwear_only(cid);
      if (strip_line) era.print(strip_line);
      await era.printAndWait(`已褪去【${name}】的外衣，当前处于【内衣姿态】。`);
      continue;
    }
    if (choice === 4) {
      await open_wardrobe_picker(cid);
      continue;
    }
    if (choice === 5) {
      await tailor_core(cid);
      continue;
    }
    if (choice === 11) {
      await open_weapon_picker(cid);
      try {
        era.set('cflag:0:9386', 1);
        era.set('cflag:0:9386', 1);
        await require('#/system/quest-bus').quest_state_daily();
      } catch (_) {
        log_caught_error('page/page-chara-wardrobe-equip:chara_wardrobe_equip_menu', _);
      }
      continue;
    }
    if (choice === 12) {
      await open_armor_picker(cid);
      try {
        era.set('cflag:0:9386', 1);
        era.set('cflag:0:9386', 1);
        await require('#/system/quest-bus').quest_state_daily();
      } catch (_) {
        log_caught_error('page/page-chara-wardrobe-equip:chara_wardrobe_equip_menu', _);
      }
      continue;
    }
    if (choice === 13) {
      await open_ring_picker(cid);
      continue;
    }
    if (choice === 14) {
      await open_ex_bag_manager(cid);
      continue;
    }
  }
}

/**
 * 专属衣橱免费换装选择界面（含主时装 CFLAG:41 与特别配饰 CFLAG:42）。
 * @param {number} cid 角色 ID
 */
async function open_wardrobe_picker(cid) {
  const name = chara_callname(cid);
  for (;;) {
    await change_screen();
    const main_list = get_unlocked_clothes(cid);
    const sp_list = get_unlocked_special_clothes(cid);
    const cur_main = era.get(`cflag:${cid}:41`) || 0;
    const cur_sp = era.get(`cflag:${cid}:42`) || 0;

    era.print(`□ 【${name}】的专属衣橱 / 已解锁时装与配饰 0 G 免费换穿`);
    era.print(` 当前姿态：【${clothtype_text(cid)}】`);
    era.drawLine();

    era.print([{ content: ` ── 【已解锁主时装 / 共 ${main_list.length} 件 / 点击即穿】 ──`, color: '#ffaaee' }]);
    print_button_grid(
      main_list.map((cloth_id) => {
        const cloth_name = MAIN2_TABLE[cloth_id] || `时装 ${cloth_id}`;
        const is_cur = cur_main === cloth_id && (era.get(`cflag:${cid}:40`) & 28) !== 0;
        return [
          cloth_id,
          `${cloth_name}${is_cur ? ' ★当前穿着' : ''}`,
          {
            title: (() => {
              const look = get_cloth_look_by_id(cloth_id, 0);
              return look
                ? `${look} 免费为 ${name} 换上【${cloth_name}】并整理好内衣。`
                : `免费为 ${name} 换上【${cloth_name}】并整理好内衣，无需消耗金币。`;
            })(),
          },
        ];
      }),
      2,
    );

    era.drawLine();
    era.print([{ content: ` ── 【已解锁特别配饰 / 共 ${sp_list.length} 件】 ──`, color: '#88ffaa' }]);
    if (sp_list.length === 0) {
      era.print(' 　暂无已解锁特别配饰，可在裁缝商城「其它」分类中购买解锁');
    } else {
      const sp_grid = sp_list.map((sp_id) => {
        const sp_name = SPECIAL_TABLE[sp_id] || `配饰 ${sp_id}`;
        const is_cur = cur_sp === sp_id && (era.get(`cflag:${cid}:40`) & 64) !== 0;
        return [
          1000 + sp_id,
          `配饰：${sp_name}${is_cur ? ' ★佩戴中' : ''}`,
          {
            title: (() => {
              const look = get_cloth_look_by_id(0, sp_id);
              return look
                ? `${look} 免费为 ${name} 佩戴【${sp_name}】。`
                : `免费为 ${name} 佩戴【${sp_name}】。`;
            })(),
          },
        ];
      });
      if (cur_sp > 0) {
        sp_grid.push([
          1999,
          '卸下当前特别配饰',
          { title: '取下当前佩戴的特别配饰，上锁贞操带无法取下。' },
        ]);
      }
      print_button_grid(sp_grid, 2);
    }

    era.drawLine();
    era.printButton('返回装备与衣橱主界面', 999, { title: '返回角色装备与专属衣橱主界面。' });

    const sel = await era.input();
    if (sel === 999) return;
    if (sel === 1999) {
      if (!free_equip_special_clothing(cid, 0)) {
        await era.printAndWait('贞操带处于上锁状态，无法取下！');
      } else {
        await era.printAndWait(`已取下【${name}】的特别配饰。`);
      }
      continue;
    }
    if (sel > 1000 && sel < 1999) {
      const sp_id = sel - 1000;
      if (sp_list.includes(sp_id)) {
        if (!free_equip_special_clothing(cid, sp_id)) {
          await era.printAndWait('贞操带处于上锁状态，无法更换配饰！');
        } else {
          const wear_line = get_cloth_flavor(cid, 'wear');
          if (wear_line) era.print(wear_line);
          await era.printAndWait(`【${name}】佩戴上了【${SPECIAL_TABLE[sp_id]}】！`);
        }
      }
      continue;
    }
    if (main_list.includes(sel)) {
      free_equip_clothing(cid, sel);
      const wear_line = get_cloth_flavor(cid, 'wear');
      if (wear_line) era.print(wear_line);
      await era.printAndWait(`【${name}】换上了【${MAIN2_TABLE[sel]}】（当前姿态：【${clothtype_text(cid)}】）！`);
      return;
    }
  }
}

/**
 * 武装武器更换、锻造、强化与附魔前缀界面（绝不吞旧武器）。
 * @param {number} cid 角色 ID
 */
async function open_weapon_picker(cid) {
  for (;;) {
    await change_screen();
    const raw_stored = normalize_weapon_slot(cid);
    const cur_stored = raw_stored > 0 ? raw_stored : 40;
    const raw_dec =
      raw_stored > 0
        ? decode_equip_no(raw_stored)
        : {
            识别号: 40,
            强度: era.get(`cflag:${cid}:${SLOT_SAVED_WEAPON_LV}`) || 0,
            前缀: 0,
          };
    const cur_dec = {
      识别号: raw_dec.识别号,
      强度: clamp_equip_lv(raw_dec.强度, MAX_WEAPON_ARMOR_LV),
      前缀: raw_dec.前缀,
    };
    const cur_rec = { 存储编号: cur_stored };
    equip_database(cur_rec);
    const maou_lv = era.get('cflag:0:9') || 1;

    era.print(`□ 【${chara_callname(cid)}】武装武器管理与魔界铁匠铺`);
    era.print([
      { content: ' 当前装备武器：' },
      ...equip_weapon_spans(cur_rec),
      {
        content: ` / 伤害强化 ${cur_rec.伤害强化}% / 连击率 ${cur_rec.连击率}% / 失手率 ${cur_rec.失手率}% / 破防 ${cur_rec.防御伤害}%`,
      },
    ]);
    era.print(` 所持资金：${era_flag.money} G　|　更换或卸下武器时原武器退回背包，悬停按钮查看数值`);
    era.drawLine();

    era.print([{ content: ' ── 【1. 背包库存武器 / 免费换装并继承当前强化与前缀】 ──', color: '#88ff88' }]);
    const held_weapons = [];
    const held_weapon_ids = [];
    const weapon_scan_ids = [
      ...Array.from({ length: 20 }, (_, i) => 340 + i),
      ...Object.keys(WEAPON_FORGE_PRICES)
        .map(Number)
        .filter((id) => id < 340 || id > 359),
      ...UNIQUE_WEAPON_IDS,
    ];
    for (const id of weapon_scan_ids) {
      const count = era.get(`item:${id}`) || 0;
      if (count > 0) {
        const w_name = era.get(`itemname:${id}`) || `武器 ${id}`;
        const can_use = usable_equipment(cid, id - 300) === 1;
        const req_lv = WEAPON_FORGE_REQ_LV[id] || 1;
        const chara_lv = era.get(`cflag:${cid}:9`) || 1;
        const lv_ok = Math.max(maou_lv, chara_lv) >= req_lv;
        const base_tip = clean_equip_parens(
          item_help(id) || `换上库存中的【${w_name}】，原武器退回背包。`,
        );
        if (lv_ok) held_weapon_ids.push(id);
        held_weapons.push([
          id,
          `${w_name} ×${count}${can_use ? ' 趁手' : ''}${lv_ok ? '' : ` 需LV.${req_lv}`}`,
          {
            disabled: !lv_ok,
            title: lv_ok
              ? `${base_tip}|持有 ${count}`
              : `该高阶武器需魔王或穿戴角色达到 LV.${req_lv} 方可驾驭，当前魔王 LV.${maou_lv} / 角色 LV.${chara_lv}。`,
          },
        ]);
      }
    }
    if (held_weapons.length === 0) {
      era.print(' 　当前背包暂无闲置武器，可在下方铁匠铺直接锻造购入');
    } else {
      print_button_grid(held_weapons, 2);
    }

    era.drawLine();
    const weapon_dragon_disc = has_dragon_forge_discount();
    const weapon_dragon_tag = weapon_dragon_disc ? ' [龙火神匠 −50%]' : '';
    const weapon_cap_info = get_forge_enhance_cap_info();
    const weapon_cap = weapon_cap_info.cap;
    era.print([
      {
        content: ` ── 【2. 武器强化与附魔前缀铭刻（当前界域上限 +${weapon_cap}）${weapon_dragon_tag}】 ──`,
        color: '#ffdd88',
      },
    ]);
    if (maou_lv < ENHANCE_LEVEL) {
      era.print([
        {
          content: ` 　[---] 武器强化与附魔需魔王达到 LV.${ENHANCE_LEVEL} 解锁，当前魔王 LV.${maou_lv}`,
          color: '#777777',
        },
      ]);
    } else {
      const enh_row = [];
      if (cur_dec.强度 < weapon_cap) {
        const is_mythic = cur_dec.强度 >= 10;
        const raw_enh_cost = is_mythic ? Math.floor(get_enhance_unit() * 2.5) : get_enhance_unit();
        const enh_cost = weapon_dragon_disc ? Math.floor(raw_enh_cost * 0.5) : raw_enh_cost;
        const req_m_lv = is_mythic ? 60 : ENHANCE_LEVEL;
        const can_enh = maou_lv >= req_m_lv;
        enh_row.push([
          991,
          `${is_mythic ? '神工突破 ' : ''}强化 +${cur_dec.强度}➔+${cur_dec.强度 + 1} / ${enh_cost}G${weapon_dragon_tag}`,
          {
            disabled: !can_enh,
            title: `将当前武器的强化等级 +1（当前界域上限 +${weapon_cap}；${weapon_cap_info.next_hint}），+11~+15 神工突破需魔王 LV.60+，每级额外提供 +5% 伤害强化。`,
          },
        ]);
      } else if (weapon_cap_info.is_ultimate && cur_dec.强度 >= MAX_WEAPON_ARMOR_LV) {
        enh_row.push({
          content: ` 　★ 当前武器强化已达神工终极上限 +${MAX_WEAPON_ARMOR_LV}`,
          config: { color: '#66ff99' },
        });
      } else {
        enh_row.push({
          content: ` 　[已达当前界域强化上限 +${weapon_cap}｜${weapon_cap_info.next_hint}]`,
          config: { color: '#ffcc66' },
        });
      }
      enh_row.push([
        992,
        `附魔前缀：${EQUIP_PREFIX_NAMES[cur_dec.前缀] || '无'} / 免费切换${weapon_dragon_tag}`,
        {
          title: '为当前武器铭刻巨型、剧毒、致命、强击、烈火、寒冰、雷霆、魔导、暗黑等附魔前缀，附加元素与伤害特性。',
        },
      ]);
      print_button_grid(enh_row, 2);
    }

    era.drawLine();
    era.print([{ content: ' ── 【3. 魔界铁匠铺 / 锻造新神兵并立即装备】悬停查看伤/连/破防 ──', color: '#88ddff' }]);
    const forge_grid = Object.entries(WEAPON_FORGE_PRICES).map(([id_str, price]) => {
      const id = Number(id_str);
      const w_name = era.get(`itemname:${id}`) || `武器 ${id}`;
      const eq_id = id - 300;
      const d = EQUIP_DATABASE[eq_id] || {};
      const can_use = usable_equipment(cid, eq_id) === 1;
      const req_lv = WEAPON_FORGE_REQ_LV[id] || 1;
      const lv_ok = maou_lv >= req_lv;
      const stat_str = `伤害强化 ${d.伤害强化}% / 连击率 ${d.连击率}% / 破防 ${d.防御伤害}%`;
      const base_tip = clean_equip_parens(
        item_help(id) || `锻造全新【${w_name}】并立即装备，原武器退回背包。`,
      );
      return [
        1000 + id,
        `${w_name} / ${price}G${can_use ? ' ★趁手' : ''}${lv_ok ? '' : ` 需LV.${req_lv}`}`,
        {
          disabled: !lv_ok,
          title: lv_ok
            ? `${stat_str}｜${base_tip}`
            : `需魔王达到 LV.${req_lv} 方可开炉锻造 / 当前魔王 LV.${maou_lv}｜${stat_str}`,
        },
      ];
    });
    print_button_grid(forge_grid, 2);

    era.drawLine();
    print_button_grid(
      [
        [
          990,
          '卸下当前武器 / 退回背包',
          {
            title: '将当前装备的武器卸下存入背包，角色恢复默认无强化短剑。',
          },
        ],
        [
          999,
          '返回装备与衣橱主界面',
          { title: '返回上一层界面。' },
        ],
      ],
      2,
    );

    const sel = await era.input();
    if (sel === 999) return;

    if (sel === 990) {
      const saved_lv = clamp_equip_lv(cur_dec.强度, MAX_WEAPON_ARMOR_LV);
      if (saved_lv > 0) {
        era.set(
          `cflag:${cid}:${SLOT_SAVED_WEAPON_LV}`,
          Math.max(era.get(`cflag:${cid}:${SLOT_SAVED_WEAPON_LV}`) || 0, saved_lv),
        );
      }
      return_old_equip(cur_stored, true);
      chara(cid).chara.武装 = encode_equip_no(40, saved_lv, cur_dec.前缀);
      weapon_restore(cid);
      await era.printAndWait('已将原有武器卸下退回魔王城背包（槽位强化与附魔铭刻已为您无损保留）！');
      return;
    }

    if (sel === 991 && maou_lv >= (cur_dec.强度 >= 10 ? 60 : ENHANCE_LEVEL) && cur_dec.强度 < weapon_cap) {
      const _raw_enh_c = cur_dec.强度 >= 10 ? Math.floor(get_enhance_unit() * 2.5) : get_enhance_unit();
      const _enh_c = apply_dragon_forge_discount(_raw_enh_c);
      if (era_flag.money < _enh_c) {
        await era.printAndWait(`持有资金不足 ${_enh_c} G，无法强化！`);
        continue;
      }
      era_flag.money -= _enh_c;
      era_exflag.legit_money -= _enh_c;
      const next_stored = encode_equip_no(cur_dec.识别号, cur_dec.强度 + 1, cur_dec.前缀);
      chara(cid).chara.武装 = next_stored;
      weapon_restore(cid);
      await era.printAndWait(`★ 武器强化成功！当前强化等级提升至 +${cur_dec.强度 + 1}！`);
      continue;
    }

    if (sel === 992 && maou_lv >= ENHANCE_LEVEL) {
      await open_prefix_picker(cid, 550);
      continue;
    }

    // 从库存换装
    if (held_weapon_ids.includes(sel)) {
      return_old_equip(cur_stored, true);
      era.set(`item:${sel}`, (era.get(`item:${sel}`) || 0) - 1);
      const new_id = sel - 300;
      const saved_w_lv = clamp_equip_lv(
        Math.max(cur_dec.强度, era.get(`cflag:${cid}:${SLOT_SAVED_WEAPON_LV}`) || 0),
        MAX_WEAPON_ARMOR_LV,
      );
      const new_stored = encode_equip_no(new_id, saved_w_lv, cur_dec.前缀);
      chara(cid).chara.武装 = new_stored;
      weapon_restore(cid);
      await era.printAndWait(`已换上库存中的【${era.get(`itemname:${sel}`)}】（原武器已退回背包）！`);
      return;
    }

    // 铁匠铺直接锻造购入
    if (sel >= 1000 && Object.prototype.hasOwnProperty.call(WEAPON_FORGE_PRICES, sel - 1000)) {
      const item_id = sel - 1000;
      const price = WEAPON_FORGE_PRICES[item_id];
      const req_lv = WEAPON_FORGE_REQ_LV[item_id] || 1;
      if (!price || maou_lv < req_lv) continue;
      if (era_flag.money < price) {
        await era.printAndWait(`持有资金不足 ${price} G，无法锻造【${era.get(`itemname:${item_id}`)}】！`);
        continue;
      }
      era_flag.money -= price;
      era_exflag.legit_money -= price;
      return_old_equip(cur_stored, true);
      const new_id = item_id - 300;
      const saved_w_lv = clamp_equip_lv(
        Math.max(cur_dec.强度, era.get(`cflag:${cid}:${SLOT_SAVED_WEAPON_LV}`) || 0),
        MAX_WEAPON_ARMOR_LV,
      );
      const new_stored = encode_equip_no(new_id, saved_w_lv, cur_dec.前缀);
      chara(cid).chara.武装 = new_stored;
      weapon_restore(cid);
      await era.printAndWait(`★ 锻造完成！已为角色装备【${era.get(`itemname:${item_id}`)}】（原武器已退回背包）！`);
      return;
    }
  }
}

/**
 * 附魔前缀选择子界面。
 * @param {number} cid
 * @param {number} slot 550 或 553
 */
async function open_prefix_picker(cid, slot) {
  const raw_stored = slot === 550 ? normalize_weapon_slot(cid) : (era.get(`cflag:${cid}:${slot}`) || 0);
  const cur_stored = raw_stored > 0 ? raw_stored : slot === 550 ? 40 : 0;
  if (cur_stored <= 0) return;
  const dec = decode_equip_no(cur_stored);
  const PREFIX_DESC = {
    0: '无前缀：不附加额外属性修正。',
    1: '巨型：伤害强化+20%，失手率+10%，每回合气力消耗20。',
    2: '剧毒：赋予【猛毒】属性，连击率+10%，每回合气力消耗10。',
    3: '致命：伤害强化+40%，每回合气力消耗30。',
    4: '强击：连击率+20%，对防御伤害+20%，每回合气力消耗20。',
    5: '烈火：赋予【火焰】属性伤害，失手率+10%。',
    6: '寒冰：赋予【冷气】属性伤害，每回合气力消耗10。',
    7: '雷霆：赋予【电击】属性伤害，伤害强化+20%，失手率+10%，每回合气力消耗10。',
    8: '魔导：每回合气力回复+20，物理伤害强化-10%。',
    9: '暗黑：对敌气力伤害+20%，每回合气力消耗10。',
  };

  await change_screen();
  const prefix_dragon_tag = has_dragon_forge_discount() ? ' [龙火神匠 −50%]' : '';
  era.print(`□ 选择武器附魔前缀${prefix_dragon_tag} / 悬停查看效果`);
  era.drawLine();
  const prefix_grid = [];
  for (let p = 0; p <= 9; p += 1) {
    const p_name = p === 0 ? '无前缀' : EQUIP_PREFIX_NAMES[p];
    prefix_grid.push([
      p,
      `${p_name}${dec.前缀 === p ? ' ★当前' : ''}`,
      { title: PREFIX_DESC[p] },
    ]);
  }
  print_button_grid(prefix_grid, 2);
  era.drawLine();
  era.printButton('取消返回', 999, { title: '保持原有前缀不变。' });
  const res = await era.input();
  if (res >= 0 && res <= 9) {
    const next_stored = encode_equip_no(
      dec.识别号,
      clamp_equip_lv(dec.强度, MAX_WEAPON_ARMOR_LV),
      res,
    );
    era.set(`cflag:${cid}:${slot}`, next_stored);
    weapon_restore(cid);
    await era.printAndWait(`已将前缀铭刻为：【${res === 0 ? '无' : EQUIP_PREFIX_NAMES[res]}】！`);
  }
}

/**
 * 战斗防具更换、锻造与强化界面（绝不吞旧防具）。
 * @param {number} cid 角色 ID
 */
async function open_armor_picker(cid) {
  for (;;) {
    await change_screen();
    const cur_stored = era.get(`cflag:${cid}:553`) || 0;
    const cur_dec = cur_stored > 0 ? decode_equip_no(cur_stored) : { 识别号: 0, 强度: 0, 前缀: 0 };
    const maou_lv = era.get('cflag:0:9') || 1;

    era.print(`□ 【${chara_callname(cid)}】战斗防具管理与锻造`);
    if (cur_stored > 0) {
      const a_rec = { 存储编号: cur_stored };
      equip_database(a_rec);
      const def_base =
        (EQUIP_DATABASE[a_rec.识别号] && EQUIP_DATABASE[a_rec.识别号].防御力) ||
        (a_rec.识别号 - 59) * 10;
      era.print([
        { content: ' 当前穿戴防具：' },
        ...equip_armor_spans(a_rec),
        { content: ` / DEF +${def_base + cur_dec.强度 * 3}` },
      ]);
    } else {
      era.print(' 当前穿戴防具：无');
    }
    era.print(` 所持资金：${era_flag.money} G　|　更换或卸下防具时原防具退回背包，悬停按钮查看详情`);
    era.drawLine();

    era.print([{ content: ' ── 【1. 背包库存防具 / 免费穿戴并继承强化等级】 ──', color: '#88ff88' }]);
    const held_armors = [];
    const held_armor_ids = [];
    const armor_scan_ids = [
      ...Object.keys(ARMOR_FORGE_PRICES).map(Number),
      ...UNIQUE_ARMOR_IDS,
    ];
    for (const id of armor_scan_ids) {
      const count = era.get(`item:${id}`) || 0;
      if (count > 0) {
        const a_name = era.get(`itemname:${id}`) || `防具 ${id}`;
        const d = EQUIP_DATABASE[id - 300] || {};
        const req_lv = ARMOR_FORGE_REQ_LV[id] || 1;
        const chara_lv = era.get(`cflag:${cid}:9`) || 1;
        const lv_ok = Math.max(maou_lv, chara_lv) >= req_lv;
        const base_tip = clean_equip_parens(
          item_help(id) || `换上【${a_name}】，DEF +${d.防御力 || 10}。`,
        );
        if (lv_ok) held_armor_ids.push(id);
        held_armors.push([
          id,
          `${a_name} ×${count} / DEF+${d.防御力 || 10}${lv_ok ? '' : ` 需LV.${req_lv}`}`,
          {
            disabled: !lv_ok,
            title: lv_ok
              ? `${base_tip}|持有 ${count}`
              : `该高阶防具需魔王或穿戴角色达到 LV.${req_lv} 方可穿戴，当前魔王 LV.${maou_lv} / 角色 LV.${chara_lv}。`,
          },
        ]);
      }
    }
    if (held_armors.length === 0) {
      era.print(' 　当前背包暂无闲置防具，可在下方铁匠铺直接锻造购入');
    } else {
      print_button_grid(held_armors, 2);
    }

    const armor_cap_info = get_forge_enhance_cap_info();
    const armor_cap = armor_cap_info.cap;
    if (cur_stored > 0) {
      era.drawLine();
      if (maou_lv >= ENHANCE_LEVEL && cur_dec.强度 < armor_cap) {
        const is_mythic = cur_dec.强度 >= 10;
        const armor_dragon_disc = has_dragon_forge_discount();
        const armor_dragon_tag = armor_dragon_disc ? ' [龙火神匠 −50%]' : '';
        const raw_enh_cost = is_mythic ? Math.floor(get_enhance_unit() * 2.5) : get_enhance_unit();
        const enh_cost = armor_dragon_disc ? Math.floor(raw_enh_cost * 0.5) : raw_enh_cost;
        const req_m_lv = is_mythic ? 60 : ENHANCE_LEVEL;
        const can_enh = maou_lv >= req_m_lv;
        era.printButton(
          `${is_mythic ? '神工突破 ' : ''}强化当前防具 +${cur_dec.强度}➔+${cur_dec.强度 + 1} / DEF+3 / ${enh_cost}G${armor_dragon_tag}`,
          991,
          {
            disabled: !can_enh,
            title: `将当前防具强化等级 +1（当前界域上限 +${armor_cap}；${armor_cap_info.next_hint}），+11~+15 神工突破需魔王 LV.60+，每级额外增加 3 点防御力。`,
          },
        );
      } else if (maou_lv >= ENHANCE_LEVEL && cur_dec.强度 >= armor_cap) {
        era.print([
          {
            content:
              armor_cap_info.is_ultimate && cur_dec.强度 >= MAX_WEAPON_ARMOR_LV
                ? ` 　★ 当前防具强化已达神工终极上限 +${MAX_WEAPON_ARMOR_LV}`
                : ` 　[已达当前界域强化上限 +${armor_cap}｜${armor_cap_info.next_hint}]`,
            color:
              armor_cap_info.is_ultimate && cur_dec.强度 >= MAX_WEAPON_ARMOR_LV
                ? '#66ff99'
                : '#ffcc66',
          },
        ]);
      } else if (maou_lv < ENHANCE_LEVEL) {
        era.print([
          { content: ` 　[---] 防具强化需魔王达到 LV.${ENHANCE_LEVEL} 解锁`, color: '#777777' },
        ]);
      }
    }

    era.drawLine();
    era.print([{ content: ' ── 【2. 魔界铁匠铺 / 锻造战斗防具】悬停查看防御力与特效 ──', color: '#88ddff' }]);
    const armor_forge_grid = Object.entries(ARMOR_FORGE_PRICES).map(([id_str, price]) => {
      const id = Number(id_str);
      const a_name = era.get(`itemname:${id}`) || `防具 ${id}`;
      const d = EQUIP_DATABASE[id - 300] || {};
      const req_lv = ARMOR_FORGE_REQ_LV[id] || 1;
      const lv_ok = maou_lv >= req_lv;
      const stat_str = `DEF +${d.防御力 || 6}${d.气力回复 ? ` / 气力回复+${d.气力回复}` : ''}`;
      const base_tip = clean_equip_parens(
        item_help(id) || `锻造【${a_name}】并立即穿戴。`,
      );
      return [
        1000 + id,
        `${a_name} / ${price}G${lv_ok ? '' : ` 需LV.${req_lv}`}`,
        {
          disabled: !lv_ok,
          title: lv_ok
            ? `${stat_str}｜${base_tip}`
            : `该战甲需要魔王达到 LV.${req_lv} 方可锻造，当前魔王 LV.${maou_lv}｜${stat_str}`,
        },
      ];
    });
    print_button_grid(armor_forge_grid, 2);

    era.drawLine();
    const armor_footer = [];
    if (cur_stored > 0) {
      armor_footer.push([
        990,
        '卸下当前防具 / 退回背包',
        { title: '将当前穿戴的战斗防具卸下并存入魔王城背包。' },
      ]);
    }
    armor_footer.push([
      999,
      '返回装备与衣橱主界面',
      { title: '返回上一层界面。' },
    ]);
    print_button_grid(armor_footer, 2);

    const sel = await era.input();
    if (sel === 999) return;
    if (sel === 990 && cur_stored > 0) {
      const saved_a_lv = clamp_equip_lv(cur_dec.强度, MAX_WEAPON_ARMOR_LV);
      if (saved_a_lv > 0) {
        era.set(
          `cflag:${cid}:${SLOT_SAVED_ARMOR_LV}`,
          Math.max(era.get(`cflag:${cid}:${SLOT_SAVED_ARMOR_LV}`) || 0, saved_a_lv),
        );
      }
      return_old_equip(cur_stored, false);
      era.set(`cflag:${cid}:553`, 0);
      weapon_restore(cid);
      await era.printAndWait('已卸下当前防具并退回魔王城背包（防具槽强化等级已为您保留）！');
      return;
    }
    if (sel === 991 && cur_stored > 0 && maou_lv >= (cur_dec.强度 >= 10 ? 60 : ENHANCE_LEVEL) && cur_dec.强度 < armor_cap) {
      const _raw_enh_c = cur_dec.强度 >= 10 ? Math.floor(get_enhance_unit() * 2.5) : get_enhance_unit();
      const _enh_c = apply_dragon_forge_discount(_raw_enh_c);
      if (era_flag.money < _enh_c) {
        await era.printAndWait(`持有资金不足 ${_enh_c} G！`);
        continue;
      }
      era_flag.money -= _enh_c;
      era_exflag.legit_money -= _enh_c;
      const next_stored = encode_equip_no(cur_dec.识别号, cur_dec.强度 + 1, cur_dec.前缀);
      era.set(`cflag:${cid}:553`, next_stored);
      era.set('cflag:0:9386', 1);
      weapon_restore(cid);
      try { era.set('cflag:0:9386', 1);
        await require('#/system/quest-bus').quest_state_daily(); } catch (_) {
          log_caught_error('page/page-chara-wardrobe-equip:open_armor_picker', _);
        }
      await era.printAndWait(`★ 防具强化成功！当前强化等级提升至 +${cur_dec.强度 + 1}！`);
      continue;
    }
    if (held_armor_ids.includes(sel)) {
      return_old_equip(cur_stored, false);
      era.set(`item:${sel}`, (era.get(`item:${sel}`) || 0) - 1);
      const saved_a_lv = clamp_equip_lv(
        Math.max(cur_dec.强度, era.get(`cflag:${cid}:${SLOT_SAVED_ARMOR_LV}`) || 0),
        MAX_WEAPON_ARMOR_LV,
      );
      const next_stored = encode_equip_no(sel - 300, saved_a_lv, 0);
      era.set(`cflag:${cid}:553`, next_stored);
      era.set('cflag:0:9386', 1);
      weapon_restore(cid);
      try { era.set('cflag:0:9386', 1);
        await require('#/system/quest-bus').quest_state_daily(); } catch (_) {
          log_caught_error('page/page-chara-wardrobe-equip:open_armor_picker', _);
        }
      await era.printAndWait(`已穿戴库存中的【${era.get(`itemname:${sel}`)}】（原防具已退回背包）！`);
      return;
    }
    if (sel >= 1000 && Object.prototype.hasOwnProperty.call(ARMOR_FORGE_PRICES, sel - 1000)) {
      const item_id = sel - 1000;
      const price = ARMOR_FORGE_PRICES[item_id];
      const req_lv = ARMOR_FORGE_REQ_LV[item_id] || 1;
      if (!price || maou_lv < req_lv) continue;
      if (era_flag.money < price) {
        await era.printAndWait(`持有资金不足 ${price} G，无法锻造【${era.get(`itemname:${item_id}`)}】！`);
        continue;
      }
      era_flag.money -= price;
      era_exflag.legit_money -= price;
      return_old_equip(cur_stored, false);
      const saved_a_lv = clamp_equip_lv(
        Math.max(cur_dec.强度, era.get(`cflag:${cid}:${SLOT_SAVED_ARMOR_LV}`) || 0),
        MAX_WEAPON_ARMOR_LV,
      );
      const next_stored = encode_equip_no(item_id - 300, saved_a_lv, 0);
      era.set(`cflag:${cid}:553`, next_stored);
      era.set('cflag:0:9386', 1);
      weapon_restore(cid);
      try { era.set('cflag:0:9386', 1);
        await require('#/system/quest-bus').quest_state_daily(); } catch (_) {
          log_caught_error('page/page-chara-wardrobe-equip:open_armor_picker', _);
        }
      await era.printAndWait(`★ 锻造完成！已穿戴【${era.get(`itemname:${item_id}`)}】（原防具已退回背包）！`);
      return;
    }
  }
}

/**
 * 饰品指轮更换与强化界面（绝不吞旧戒指）。
 * @param {number} cid 角色 ID
 */
async function open_ring_picker(cid) {
  for (;;) {
    await change_screen();
    const r1 = era.get(`cflag:${cid}:551`) || 0;
    const r2 = era.get(`cflag:${cid}:552`) || 0;
    const r1_str = r1 > 0 ? spans_text(equip_ring_spans({ 存储编号: r1 })) : '无';
    const r2_str = r2 > 0 ? spans_text(equip_ring_spans({ 存储编号: r2 })) : '无';

    era.print(`□ 【${chara_callname(cid)}】饰品戒指管理`);
    era.print(` 槽位 [A]：${r1_str}　|　槽位 [B]：${r2_str}`);
    era.print(' 更换或卸下戒指时，原戒指自动退回魔王城背包');
    era.drawLine();
    print_button_grid(
      [
        [1, `管理槽位 [A] / ${r1_str}`, { title: '为槽位 A 佩戴、强化或取下戒指，原戒指退回背包。' }],
        [2, `管理槽位 [B] / ${r2_str}`, { title: '为槽位 B 佩戴、强化或取下戒指，原戒指退回背包。' }],
      ],
      2,
    );
    const ring_footer = [];
    if (r1 > 0 || r2 > 0) {
      ring_footer.push([
        990,
        '卸下全部两枚戒指 / 退回背包',
        { title: '将槽位 A 与槽位 B 的戒指全部取下并退回魔王城背包。' },
      ]);
    }
    ring_footer.push([999, '返回装备与衣橱主界面', { title: '返回上一层界面。' }]);
    era.drawLine();
    print_button_grid(ring_footer, 2);
    const sel = await era.input();
    if (sel === 999) return;
    if (sel === 990) {
      if (r1 > 0) {
        const d1 = decode_equip_no(r1);
        const lv1 = clamp_equip_lv(d1.强度, MAX_RING_LV);
        if (lv1 > 0) {
          era.set(
            `cflag:${cid}:${SLOT_SAVED_RING_A_LV}`,
            Math.max(era.get(`cflag:${cid}:${SLOT_SAVED_RING_A_LV}`) || 0, lv1),
          );
        }
      }
      if (r2 > 0) {
        const d2 = decode_equip_no(r2);
        const lv2 = clamp_equip_lv(d2.强度, MAX_RING_LV);
        if (lv2 > 0) {
          era.set(
            `cflag:${cid}:${SLOT_SAVED_RING_B_LV}`,
            Math.max(era.get(`cflag:${cid}:${SLOT_SAVED_RING_B_LV}`) || 0, lv2),
          );
        }
      }
      return_old_equip(r1, false);
      return_old_equip(r2, false);
      era.set(`cflag:${cid}:551`, -1);
      era.set(`cflag:${cid}:552`, -1);
      weapon_restore(cid);
      await era.printAndWait('已将两枚戒指全部卸下并退回魔王城背包！');
      return;
    }
    if (sel === 1 || sel === 2) {
      const slot = sel === 1 ? 551 : 552;
      await pick_single_ring(cid, slot);
    }
  }
}

async function pick_single_ring(cid, slot) {
  for (;;) {
    await change_screen();
    const cur_stored = era.get(`cflag:${cid}:${slot}`) || 0;
    const cur_dec = cur_stored > 0 ? decode_equip_no(cur_stored) : { 识别号: 0, 强度: 0, 前缀: 0 };
    const maou_lv = era.get('cflag:0:9') || 1;

    era.print(`□ 管理饰品槽位 [${slot === 551 ? 'A' : 'B'}] / 所持资金：${era_flag.money} G / 悬停查看戒指效果`);
    era.drawLine();
    era.print([{ content: ' ── 【1. 背包库存戒指 / 点击立即佩戴】 ──', color: '#ffdd88' }]);
    const ring_grid = [];
    for (let id = 300; id <= 322; id += 1) {
      const count = era.get(`item:${id}`) || 0;
      if (count > 0) {
        const r_name = era.get(`itemname:${id}`) || `戒指 ${id}`;
        const r_tip = clean_equip_parens(ring_help(id) || item_help(id) || '');
        ring_grid.push([
          id,
          `${r_name} ×${count}`,
          { title: `${r_name} / 持有 ${count}${r_tip ? `｜${r_tip}` : ''}` },
        ]);
      }
    }
    if (ring_grid.length === 0) {
      era.print(' 　当前背包中暂无闲置戒指，可在下方秘宝行直购，或经陷阱店购置装饰戒指换日炼成 / 炼金工坊锻造');
    } else {
      print_button_grid(ring_grid, 2);
    }
    era.drawLine();
    era.print([{ content: ' ── 【2. 魔界秘宝行 / 直购正面魔导戒指并立即佩戴】 ──', color: '#88ddff' }]);
    const ring_shop_grid = Object.entries(RING_SHOP_PRICES).map(([id_str, price]) => {
      const id = Number(id_str);
      const r_name = era.get(`itemname:${id}`) || `戒指 ${id}`;
      const req_lv = RING_SHOP_REQ_LV[id] || 1;
      const lv_ok = maou_lv >= req_lv;
      const r_tip = clean_equip_parens(ring_help(id) || item_help(id) || '');
      return [
        1000 + id,
        `${r_name} / ${price}G${lv_ok ? '' : ` 需LV.${req_lv}`}`,
        {
          disabled: !lv_ok,
          title: lv_ok
            ? `直购【${r_name}】并立即佩戴（原戒指退回背包）${r_tip ? `｜${r_tip}` : ''}`
            : `该魔导戒指需要魔王达到 LV.${req_lv} 方可直购，当前魔王 LV.${maou_lv}${r_tip ? `｜${r_tip}` : ''}`,
        },
      ];
    });
    print_button_grid(ring_shop_grid, 2);
    era.drawLine();
    const s_ring_footer = [];
    if (cur_stored > 0 && maou_lv >= ENHANCE_LEVEL && cur_dec.强度 < 10) {
      const ring_enh_cost = get_enhance_unit();
      s_ring_footer.push([
        991,
        `强化当前戒指 +${cur_dec.强度}➔+${cur_dec.强度 + 1} / ${ring_enh_cost}G`,
        { title: '将该槽位戒指的强度 +1，最高 +10。' },
      ]);
    }
    if (cur_stored > 0) {
      s_ring_footer.push([
        990,
        '取下当前槽位戒指 / 退回背包',
        { title: '将该槽位的戒指取下并退回背包。' },
      ]);
    }
    s_ring_footer.push([999, '返回', { title: '返回戒指槽位选择。' }]);
    print_button_grid(s_ring_footer, 3);

    const sel = await era.input();
    if (sel === 999) return;
    if (sel === 990 && cur_stored > 0) {
      const save_slot = slot === 551 ? SLOT_SAVED_RING_A_LV : SLOT_SAVED_RING_B_LV;
      const saved_lv = clamp_equip_lv(cur_dec.强度, MAX_RING_LV);
      if (saved_lv > 0) {
        era.set(
          `cflag:${cid}:${save_slot}`,
          Math.max(era.get(`cflag:${cid}:${save_slot}`) || 0, saved_lv),
        );
      }
      return_old_equip(cur_stored, false);
      era.set(`cflag:${cid}:${slot}`, -1);
      weapon_restore(cid);
      await era.printAndWait('已取下戒指并退回背包！');
      return;
    }
    if (sel === 991 && cur_stored > 0 && maou_lv >= ENHANCE_LEVEL && cur_dec.强度 < 10) {
      const _enh_c = get_enhance_unit();
      if (era_flag.money < _enh_c) {
        await era.printAndWait(`持有资金不足 ${_enh_c} G！`);
        continue;
      }
      era_flag.money -= _enh_c;
      era_exflag.legit_money -= _enh_c;
      const next_stored = encode_equip_no(cur_dec.识别号, cur_dec.强度 + 1, 0);
      era.set(`cflag:${cid}:${slot}`, next_stored);
      weapon_restore(cid);
      await era.printAndWait(`★ 戒指强化成功！当前强度 +${cur_dec.强度 + 1}！`);
      continue;
    }
    if (ring_grid.some(([id]) => id === sel)) {
      if (
        cur_stored > 0 &&
        cur_dec.识别号 > 0 &&
        cur_dec.识别号 !== sel - 300 &&
        ((era.version && era.version.engine !== undefined) || (era.print && era.print._s))
      ) {
        const old_r_name = era.get(`itemname:${300 + cur_dec.识别号}`) || '原戒指';
        const new_r_name = era.get(`itemname:${sel}`) || '新戒指';
        era.drawLine();
        era.print(`当前槽位已佩戴【${old_r_name}】，确定将其替换为【${new_r_name}】（原戒指退回背包）吗？`);
        era.printButton('确认替换佩戴', 1);
        era.printButton('取消返回', 0);
        const c_ok = await era.input();
        if (c_ok !== 1) {
          continue;
        }
      }
      return_old_equip(cur_stored, false);
      era.set(`item:${sel}`, (era.get(`item:${sel}`) || 0) - 1);
      const ring_equip_id = sel - 300;
      const save_slot = slot === 551 ? SLOT_SAVED_RING_A_LV : SLOT_SAVED_RING_B_LV;
      const saved_r_lv = Math.max(
        1,
        clamp_equip_lv(
          Math.max(cur_dec.强度, era.get(`cflag:${cid}:${save_slot}`) || 0),
          MAX_RING_LV,
        ),
      );
      const next_stored = encode_equip_no(ring_equip_id, saved_r_lv, 0);
      era.set(`cflag:${cid}:${slot}`, next_stored);
      weapon_restore(cid);
      await era.printAndWait(`已将【${era.get(`itemname:${sel}`)}】佩戴在槽位上（原戒指已退回背包）！`);
      return;
    }
    // 秘宝行直接购入正面魔导戒指并立即佩戴
    if (sel >= 1000 && Object.prototype.hasOwnProperty.call(RING_SHOP_PRICES, sel - 1000)) {
      const item_id = sel - 1000;
      const price = RING_SHOP_PRICES[item_id];
      const req_lv = RING_SHOP_REQ_LV[item_id] || 1;
      if (!price || maou_lv < req_lv) continue;
      const r_name = era.get(`itemname:${item_id}`) || `戒指 ${item_id}`;
      if (era_flag.money < price) {
        await era.printAndWait(`持有资金不足 ${price} G，无法购入【${r_name}】！`);
        continue;
      }
      era_flag.money -= price;
      era_exflag.legit_money -= price;
      return_old_equip(cur_stored, false);
      const ring_equip_id = item_id - 300;
      const save_slot = slot === 551 ? SLOT_SAVED_RING_A_LV : SLOT_SAVED_RING_B_LV;
      const saved_r_lv = Math.max(
        1,
        clamp_equip_lv(
          Math.max(cur_dec.强度, era.get(`cflag:${cid}:${save_slot}`) || 0),
          MAX_RING_LV,
        ),
      );
      const next_stored = encode_equip_no(ring_equip_id, saved_r_lv, 0);
      era.set(`cflag:${cid}:${slot}`, next_stored);
      weapon_restore(cid);
      await era.printAndWait(`已花费 ${price} G 购入并佩戴【${r_name}】（原戒指已退回背包）！`);
      return;
    }
  }
}

/**
 * 随身 5 格 EX 战斗道具背包管理（不吞旧道具 + 支持收缴俘虏战利品 + 支持军需直购补给）。
 * @param {number} cid 角色 ID
 */
async function open_ex_bag_manager(cid) {
  for (;;) {
    await change_screen();
    era.print(`□ 【${chara_callname(cid)}】随身 EX 战斗行囊管理（共 5 格槽位）`);
    era.print(' 角色在进入地城迎击、探索或战役远征时，会按战况条件自动触发行囊中的药水、卷轴与保命神品。');
    era.print(` 所持资金：${era_flag.money} G　|　清空或替换槽位时，原有道具自动退回魔王城仓库`);
    era.drawLine();

    for (let i = 0; i < ITEM_SLOT_COUNT; i += 1) {
      const it = era.get(`cflag:${cid}:${ITEM_FIRST_SLOT + i}`) || 0;
      const actual_id = it > 1000 ? it - 1000 : it;
      const it_name =
        actual_id > 0
          ? `${era.get(`itemname:${actual_id}`) || `道具 ${actual_id}`}${it > 1000 ? '（未鉴定）' : ''}`
          : '【空槽位】';
      era.printButton(`槽位 [${i + 1}]：${it_name}（点击更换/补给/取下）`, i + 1, {
        title: actual_id > 0 ? item_help(actual_id) : '点击从魔王城仓库或军需官处为此槽位装配战斗道具。',
      });
    }

    era.drawLine();
    era.printButton('一键收缴城内所有待机俘虏随身携带的 EX 道具入库（并免费鉴定）', 980, {
      title: '扫描城内所有待机角色（排除当前角色）随身行囊里的 400~423 道具，全部鉴定并收入魔王城仓库供主力调配。',
    });
    era.printButton('卸下当前角色全部 5 格道具退回仓库', 990, {
      title: '将当前角色 5 个槽位里的所有道具全部取下存入魔王城仓库（item:400..423）。',
    });
    era.printButton('返回装备与衣橱主界面', 999, { title: '返回上一层界面。' });

    const sel = await era.input();
    if (sel === 999) return;
    if (sel === 980) {
      let collected = 0;
      const added = era.getAddedCharacters();
      for (const other of added) {
        if (other <= 0 || other === cid) continue;
        if ((era.get(`cflag:${other}:1`) || 0) !== 0) continue;
        if ((era.get(`cflag:${other}:9438`) || 0) === 1) continue;
        for (let i = 0; i < ITEM_SLOT_COUNT; i += 1) {
          const slot = ITEM_FIRST_SLOT + i;
          const val = era.get(`cflag:${other}:${slot}`) || 0;
          if (val > 0) {
            const actual_id = val > 1000 ? val - 1000 : val;
            if (actual_id >= 400 && actual_id <= 423) {
              return_old_ex_item(val);
              collected += 1;
            }
            era.set(`cflag:${other}:${slot}`, 0);
          }
        }
      }
      await era.printAndWait(
        collected > 0
          ? `★ 已从城内未锁定行囊的待机战俘身上收缴并鉴定了 ${collected} 件 EX 战斗道具存入仓库！`
          : '城内其他待机战俘随身行囊中暂无可收缴的道具（手动配装的主力将领行囊已受保护）。',
      );
      continue;
    }
    if (sel === 990) {
      for (let i = 0; i < ITEM_SLOT_COUNT; i += 1) {
        const slot = ITEM_FIRST_SLOT + i;
        return_old_ex_item(era.get(`cflag:${cid}:${slot}`) || 0);
        era.set(`cflag:${cid}:${slot}`, 0);
      }
      era.set(`cflag:${cid}:9438`, 0);
      await era.printAndWait('已将全部随身道具取下并退回魔王城仓库！');
      continue;
    }

    if (sel >= 1 && sel <= ITEM_SLOT_COUNT) {
      const slot_idx = sel - 1;
      await choose_item_for_slot(cid, slot_idx);
      continue;
    }
  }
}

async function choose_item_for_slot(cid, slot_idx) {
  const slot = ITEM_FIRST_SLOT + slot_idx;
  for (;;) {
    await change_screen();
    const cur_val = era.get(`cflag:${cid}:${slot}`) || 0;
    const cur_actual = cur_val > 1000 ? cur_val - 1000 : cur_val;
    era.print(
      `□ 配置随身行囊槽位 [${slot_idx + 1}]（当前：${cur_actual > 0 ? era.get(`itemname:${cur_actual}`) : '空'}|资金：${era_flag.money} G）`,
    );
    era.drawLine();

    era.print([{ content: ' ── 【1. 魔王城仓库库存道具（点击免费装入槽位）】 ──', color: '#88ff88' }]);
    const available = [];
    for (let id = 400; id <= 423; id += 1) {
      const count = era.get(`item:${id}`) || 0;
      if (count > 0) {
        available.push(id);
        const name = era.get(`itemname:${id}`) || `道具 ${id}`;
        era.printButton(`[仓库] ${name} (库存： ${count})`, id, { title: item_help(id) });
      }
    }
    if (available.length === 0) {
      era.print(' 　（仓库暂无库存，可在下方【军需官直购补给】直接购买装入）');
    }

    era.drawLine();
    era.print([{ content: ' ── 【2. 魔界军需官 / 直购战斗消耗品并装入此槽（编号 1400~1423）】 ──', color: '#88ddff' }]);
    for (const [id_str, price] of Object.entries(EX_SUPPLY_PRICES)) {
      const id = Number(id_str);
      const name = era.get(`itemname:${id}`) || `道具 ${id}`;
      era.printButton(`直购【${name}】（${price} G）`, 1000 + id, { title: item_help(id) });
    }

    era.drawLine();
    if (cur_val > 0) {
      era.printButton('取下此槽位道具（退回仓库）', 990, {
        title: '将当前槽位的道具取下并退回魔王城仓库。',
      });
    }
    era.printButton('返回行囊管理', 999, { title: '返回上一层。' });

    const sel = await era.input();
    if (sel === 999) return;
    if (sel === 990 && cur_val > 0) {
      return_old_ex_item(cur_val);
      era.set(`cflag:${cid}:${slot}`, 0);
      await era.printAndWait(`已将槽位 [${slot_idx + 1}] 的道具取下退回仓库！`);
      return;
    }
    if (available.includes(sel)) {
      return_old_ex_item(cur_val);
      era.set(`item:${sel}`, (era.get(`item:${sel}`) || 0) - 1);
      era.set(`cflag:${cid}:${slot}`, sel);
      era.set(`cflag:${cid}:9438`, 1);
      await era.printAndWait(`已在槽位 [${slot_idx + 1}] 装入【${era.get(`itemname:${sel}`)}】（已自动开启主力行囊防误收保护）！`);
      return;
    }
    if (sel >= 1400 && sel <= 1423) {
      const item_id = sel - 1000;
      const price = EX_SUPPLY_PRICES[item_id];
      if (!price) continue;
      if (era_flag.money < price) {
        await era.printAndWait(`持有资金不足 ${price} G，无法购买【${era.get(`itemname:${item_id}`)}】！`);
        continue;
      }
      era_flag.money -= price;
      era_exflag.legit_money -= price;
      return_old_ex_item(cur_val);
      era.set(`cflag:${cid}:${slot}`, item_id);
      era.set(`cflag:${cid}:9438`, 1);
      await era.printAndWait(`★ 军需补给完成！已在槽位 [${slot_idx + 1}] 装入【${era.get(`itemname:${item_id}`)}】（已自动开启主力行囊防误收保护）！`);
      return;
    }
  }
}

module.exports = {
  chara_wardrobe_equip_menu,
  sanitize_equip_slots,
  get_forge_enhance_cap,
};
