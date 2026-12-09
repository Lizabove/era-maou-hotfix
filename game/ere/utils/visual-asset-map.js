/**
 * @file Strictly read-only visual asset registry for Maou Redux visual pack v1.0.
 *
 * Centralizes exact lowercase `game/res/...` paths aligned with `asset-manifest.json`
 * for shop items, treasury, siege weapons, 10-stage expedition campaigns, invasion
 * frontlines, and dungeon real-troop monster race cards / faction crests.
 *
 * NOTE: Monster race cards (`game/res/monsters/monster_201..210_*.jpg`) represent
 * dungeon troop barracks / sacrifice species / interception badges ONLY — never
 * elite monster-girl character portraits.
 */
'use strict';

const NAMED_ICONS = Object.freeze({
  whip: 'game/res/icons/item_10_whip.png',
  shackle: 'game/res/icons/item_shackle.png',
  blindfold: 'game/res/icons/item_5_blindfold.png',
  candle: 'game/res/icons/item_candle.png',
  aphrodisiac: 'game/res/icons/item_26_aphrodisiac.png',
  mirror: 'game/res/icons/item_16_mirror.png',
  collar: 'game/res/icons/item_18_collar.png',
  ribbon: 'game/res/icons/item_ribbon.png',
  soul_crystal: 'game/res/icons/item_soul_crystal.png',
  gold_pouch: 'game/res/icons/item_gold_pouch.png',
  grimoire: 'game/res/icons/item_grimoire.png',
  sealed_letter: 'game/res/icons/item_sealed_letter.png',
  rune_dagger: 'game/res/icons/item_rune_dagger.png',
  ring: 'game/res/icons/item_91_ring.png',
  dungeon_key: 'game/res/icons/item_dungeon_key.png',
  hourglass: 'game/res/icons/item_hourglass.png',
});

const ITEM_ICON_BY_ID = Object.freeze({
  0: 'game/res/icons/item_0_vib_gem.png',
  1: 'game/res/icons/item_90_tentacle.png',
  2: 'game/res/icons/item_2_vib_wand.png',
  3: 'game/res/icons/item_90_tentacle.png',
  4: 'game/res/icons/item_2_vib_wand.png',
  5: 'game/res/icons/item_5_blindfold.png',
  6: 'game/res/icons/item_6_crystal_orb.png',
  7: 'game/res/icons/item_7_clit_clamp.png',
  8: 'game/res/icons/item_8_nipple_clamp.png',
  9: 'game/res/icons/item_9_gag.png',
  10: 'game/res/icons/item_10_whip.png',
  11: 'game/res/icons/item_11_needles.png',
  12: 'game/res/icons/item_0_vib_gem.png',
  13: 'game/res/icons/item_13_bath_mat.png',
  14: 'game/res/icons/item_14_rope.png',
  15: 'game/res/icons/item_20_anal_beads.png',
  16: 'game/res/icons/item_16_mirror.png',
  17: 'game/res/icons/item_17_milker.png',
  18: 'game/res/icons/item_18_collar.png',
  19: 'game/res/icons/item_19_apron.png',
  20: 'game/res/icons/item_20_anal_beads.png',
  21: 'game/res/icons/item_21_electrode.png',
  22: 'game/res/icons/item_22_hound.png',
  23: 'game/res/icons/item_23_bondage_suit.png',
  24: 'game/res/icons/item_24_condom.png',
  25: 'game/res/icons/item_25_lube.png',
  26: 'game/res/icons/item_26_aphrodisiac.png',
  27: 'game/res/icons/item_27_diuretic.png',
  28: 'game/res/icons/item_28_orb_mana.png',
  29: 'game/res/icons/item_29_dewormer.png',
  30: 'game/res/icons/item_30_nutrient.png',
  31: 'game/res/icons/item_31_incense.png',
  32: 'game/res/icons/item_2_vib_wand.png',
  33: 'game/res/icons/item_33_wg_battery.png',
  34: 'game/res/icons/item_34_piercing.png',
  35: 'game/res/icons/item_35_arena_ticket.png',
  36: 'game/res/icons/item_2_vib_wand.png',
  37: 'game/res/icons/item_37_love_meter.png',
  38: 'game/res/icons/item_38_charm_scale.png',
  39: 'game/res/icons/item_grimoire.png',
  40: 'game/res/icons/item_40_ovulation.png',
  41: 'game/res/icons/item_41_hair_tonic.png',
  42: 'game/res/icons/item_grimoire.png',
  43: 'game/res/icons/item_11_needles.png',
  45: 'game/res/icons/item_45_yin_mark.png',
  46: 'game/res/icons/item_46_relaxant.png',
  47: 'game/res/icons/item_2_vib_wand.png',
  52: 'game/res/icons/item_grimoire.png',
  53: 'game/res/icons/item_hourglass.png',
  54: 'game/res/icons/item_grimoire.png',
  55: 'game/res/icons/item_grimoire.png',
  56: 'game/res/icons/item_grimoire.png',
  57: 'game/res/icons/item_grimoire.png',
  90: 'game/res/icons/item_90_tentacle.png',
  91: 'game/res/icons/item_91_ring.png',
});

const SIEGE_CARD_BY_ID = Object.freeze({
  92: 'game/res/siege/siege_92_ram.jpg',
  93: 'game/res/siege/siege_93_trebuchet.jpg',
  94: 'game/res/siege/siege_94_ballista.jpg',
  95: 'game/res/siege/siege_95_airship.jpg',
});

const CAMPAIGN_BANNER_BY_STAGE = Object.freeze({
  1: 'game/res/campaign/campaign_01_crimson_woods.jpg',
  2: 'game/res/campaign/campaign_02_silverwing_abbey.jpg',
  3: 'game/res/campaign/campaign_03_golden_sands.jpg',
  4: 'game/res/campaign/campaign_04_starlight_tower.jpg',
  5: 'game/res/campaign/campaign_05_ancient_tree.jpg',
  6: 'game/res/campaign/campaign_06_siren_coral.jpg',
  7: 'game/res/campaign/campaign_07_ravencroft_keep.jpg',
  8: 'game/res/campaign/campaign_08_dragonspine_fort.jpg',
  9: 'game/res/campaign/campaign_09_celestial_citadel.jpg',
  10: 'game/res/campaign/campaign_10_astral_valhalla.jpg',
});

const CAMPAIGN_OVERVIEW_BANNERS = Object.freeze({
  demon_muster: 'game/res/campaign/campaign_00_demon_muster.jpg',
  human_frontline: 'game/res/campaign/campaign_00_human_frontline.jpg',
});

const MONSTER_TROOP_RACES = Object.freeze([
  {
    id: 201,
    key: 'slime',
    name: '史莱姆族群',
    raceIds: [1],
    itemIds: [102, 142],
    image: 'game/res/monsters/monster_201_slime.jpg',
  },
  {
    id: 202,
    key: 'kobold',
    name: '狗头人 / 兽人族群',
    raceIds: [2],
    itemIds: [100, 101, 110, 111, 120, 160, 170],
    image: 'game/res/monsters/monster_202_kobold.jpg',
  },
  {
    id: 203,
    key: 'ant',
    name: '巨蚁 / 虫群族群',
    raceIds: [3],
    itemIds: [103, 113, 122, 124, 174],
    image: 'game/res/monsters/monster_203_ant.jpg',
  },
  {
    id: 204,
    key: 'sprout',
    name: '芽怪 / 魔植族群',
    raceIds: [4],
    itemIds: [112, 144],
    image: 'game/res/monsters/monster_204_sprout.jpg',
  },
  {
    id: 205,
    key: 'siren',
    name: '海妖 / 异怪族群',
    raceIds: [5, 10],
    itemIds: [162, 184],
    image: 'game/res/monsters/monster_205_siren.jpg',
  },
  {
    id: 206,
    key: 'fae',
    name: '小仙子 / 妖精族群',
    raceIds: [6],
    itemIds: [123, 154, 164],
    image: 'game/res/monsters/monster_206_fae.jpg',
  },
  {
    id: 207,
    key: 'giant_chief',
    name: '巨人 / 食人魔族群',
    raceIds: [7],
    itemIds: [121, 130, 150],
    image: 'game/res/monsters/monster_207_giant_chief.jpg',
  },
  {
    id: 208,
    key: 'demon',
    name: '恶魔 / 深渊族群',
    raceIds: [8, 12],
    itemIds: [132, 140, 152, 180, 182, 183, 191, 193],
    image: 'game/res/monsters/monster_208_demon.jpg',
  },
  {
    id: 209,
    key: 'youma',
    name: '妖魔 / 不死族群',
    raceIds: [8, 11],
    itemIds: [
      104, 131, 133, 134, 143, 153, 161, 163, 171, 172, 173, 181, 190, 192,
    ],
    image: 'game/res/monsters/monster_209_youma.jpg',
  },
  {
    id: 210,
    key: 'hellhound',
    name: '地狱猎犬 / 魔兽族群',
    raceIds: [9, 13],
    itemIds: [114, 141, 151],
    image: 'game/res/monsters/monster_210_hellhound.jpg',
  },
]);

const MONSTER_TROOP_BY_ID = Object.freeze(
  Object.fromEntries(MONSTER_TROOP_RACES.map((r) => [r.id, r])),
);

const MONSTER_CRESTS = Object.freeze({
  demon_legion: 'game/res/monsters/crest_demon_legion.jpg',
  hero_roster: 'game/res/monsters/crest_hero_roster.jpg',
});

/**
 * Resolve item icon path (`game/res/icons/...`) by Item.yml ID or optional label hint.
 * @param {number} itemId
 * @param {string} [label]
 * @returns {string}
 */
function get_item_icon_path(itemId, label = '') {
  const id = Number(itemId);
  if (Number.isFinite(id)) {
    if (ITEM_ICON_BY_ID[id]) return ITEM_ICON_BY_ID[id];
    if (id >= 300 && id <= 339) return NAMED_ICONS.ring;
    if ((id >= 340 && id <= 359) || (id >= 370 && id <= 376)) {
      return NAMED_ICONS.rune_dagger;
    }
    if (id >= 59 && id <= 89) {
      if (id === 65) return ITEM_ICON_BY_ID[90];
      if (id === 66) return ITEM_ICON_BY_ID[26];
      if (id === 72 || id === 85) return NAMED_ICONS.shackle;
      if (id === 73 || id === 87) return NAMED_ICONS.gold_pouch;
      return NAMED_ICONS.dungeon_key;
    }
  }
  const s = String(label || '');
  if (s.includes('密函') || s.includes('情报')) return NAMED_ICONS.sealed_letter;
  if (s.includes('精粹') || s.includes('灵魂')) return NAMED_ICONS.soul_crystal;
  if (s.includes('知识') || s.includes('典籍') || s.includes('书')) {
    return NAMED_ICONS.grimoire;
  }
  if (s.includes('戒指')) return NAMED_ICONS.ring;
  if (s.includes('金币') || s.includes('赏金') || s.includes('税')) {
    return NAMED_ICONS.gold_pouch;
  }
  if (s.includes('加速') || s.includes('轮回') || s.includes('时')) {
    return NAMED_ICONS.hourglass;
  }
  if (s.includes('蜡烛') || s.includes('审讯')) return NAMED_ICONS.candle;
  if (s.includes('丝带') || s.includes('衣装')) return NAMED_ICONS.ribbon;
  return '';
}

/**
 * Resolve siege weapon 16:9 card path (`game/res/siege/siege_92..95_*.jpg`).
 * Handles both purchase IDs (92..95) and upgrade action IDs (392..395).
 * @param {number} itemId
 * @returns {string}
 */
function get_siege_card_path(itemId) {
  const id = Number(itemId);
  if (SIEGE_CARD_BY_ID[id]) return SIEGE_CARD_BY_ID[id];
  if (id >= 392 && id <= 395 && SIEGE_CARD_BY_ID[id - 300]) {
    return SIEGE_CARD_BY_ID[id - 300];
  }
  return '';
}

/**
 * Resolve campaign banner image path (`game/res/campaign/campaign_01..10_*.jpg`).
 * @param {number} stage 1..10
 * @returns {string}
 */
function get_campaign_banner_path(stage) {
  return CAMPAIGN_BANNER_BY_STAGE[Number(stage)] || '';
}

/**
 * Resolve monster real-troop race card path by elite species ID (201..210).
 * @param {number} speciesId
 * @returns {string}
 */
function get_monster_troop_card_path(speciesId) {
  return MONSTER_TROOP_BY_ID[Number(speciesId)]?.image || '';
}

/**
 * Strictly read-only scan of dungeon barrack real troops (`item:100..193`) grouped
 * into the 10 canonical monster race cards (`monster_201..210_*.jpg`).
 * @param {{ get: (key: string) => any }} eraObj
 */
function collect_dungeon_troop_races(eraObj) {
  return MONSTER_TROOP_RACES.map((race) => {
    let count = 0;
    const activeTroops = [];
    for (const itemId of race.itemIds) {
      const cnt = Number(eraObj.get(`item:${itemId}`) || 0);
      if (cnt > 0) {
        count += cnt;
        const name = eraObj.get(`itemname:${itemId}`) || `#${itemId}`;
        activeTroops.push({ id: itemId, name, count: cnt });
      }
    }
    return {
      id: race.id,
      key: race.key,
      name: race.name,
      image: race.image,
      count,
      activeTroops,
    };
  });
}

module.exports = {
  CAMPAIGN_BANNER_BY_STAGE,
  CAMPAIGN_OVERVIEW_BANNERS,
  ITEM_ICON_BY_ID,
  MONSTER_CRESTS,
  MONSTER_TROOP_BY_ID,
  MONSTER_TROOP_RACES,
  NAMED_ICONS,
  SIEGE_CARD_BY_ID,
  collect_dungeon_troop_races,
  get_campaign_banner_path,
  get_item_icon_path,
  get_monster_troop_card_path,
  get_siege_card_path,
};
