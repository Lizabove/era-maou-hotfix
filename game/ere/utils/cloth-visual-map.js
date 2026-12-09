/**
 * @file Strictly read-only non-portrait clothing visual mapper (`CFLAG:40/41/42` + `CSTR:180-191`).
 *
 * Maps all 102 `MAIN2_TABLE` clothing IDs (`CFLAG:41`) to the 21 flat-lay garment cards
 * under `game/res/clothes/cloth_*.jpg` per `asset-manifest.json`, and builds a compact
 * 5-slot read-only status summary without ever calling `era.set` or mutating `cstr`.
 */
'use strict';

const era = require('#/era-electron');
const {
  clothtype_main2_text,
  clothtype_special_text,
  clothtype_text,
} = require('#/page/page-clothtype');
const { SLOTS, read_state } = require('#/system/cloth/cloth-tags');
const {
  derive_name,
  read_raw,
  split_slot,
} = require('#/system/cloth/cloth-slots');

const CLOTH_CATEGORY_IMAGES = Object.freeze({
  cloth_priest: 'game/res/clothes/cloth_priest.jpg',
  cloth_maid: 'game/res/clothes/cloth_maid.jpg',
  cloth_knight: 'game/res/clothes/cloth_knight.jpg',
  cloth_wedding: 'game/res/clothes/cloth_wedding.jpg',
  cloth_military: 'game/res/clothes/cloth_military.jpg',
  cloth_miko: 'game/res/clothes/cloth_miko.jpg',
  cloth_qipao: 'game/res/clothes/cloth_qipao.jpg',
  cloth_academy: 'game/res/clothes/cloth_academy.jpg',
  cloth_ninja: 'game/res/clothes/cloth_ninja.jpg',
  cloth_casual: 'game/res/clothes/cloth_casual.jpg',
  cloth_adventurer: 'game/res/clothes/cloth_adventurer.jpg',
  cloth_bunny: 'game/res/clothes/cloth_bunny.jpg',
  cloth_nightgown: 'game/res/clothes/cloth_nightgown.jpg',
  cloth_swimsuit: 'game/res/clothes/cloth_swimsuit.jpg',
  cloth_dancer: 'game/res/clothes/cloth_dancer.jpg',
  cloth_kimono: 'game/res/clothes/cloth_kimono.jpg',
  cloth_celestial: 'game/res/clothes/cloth_celestial.jpg',
  cloth_bondage: 'game/res/clothes/cloth_bondage.jpg',
  cloth_chaos_armor: 'game/res/clothes/cloth_chaos_armor.jpg',
  cloth_nurse: 'game/res/clothes/cloth_nurse.jpg',
  cloth_gym: 'game/res/clothes/cloth_gym.jpg',
});

/**
 * Full 101 non-zero MAIN2_TABLE IDs (CFLAG:41) mapped to 21 flat-lay card categories
 * (ID 0 = 全裸 -> null). Strictly matches `asset-manifest.json` `clothes` rules.
 */
const CLOTH_CATEGORY_GROUPS = Object.freeze({
  cloth_priest: [37, 207, 211, 213, 226, 238],
  cloth_maid: [26, 36, 209, 225],
  cloth_knight: [2, 3, 4, 5, 6, 105, 108, 111, 236, 252],
  cloth_wedding: [227, 240],
  cloth_military: [21, 25, 35, 106, 232],
  cloth_miko: [104, 114],
  cloth_qipao: [214, 235],
  cloth_academy: [17, 18, 19, 20, 38],
  cloth_ninja: [110, 115, 132],
  cloth_casual: [1, 22, 23, 32, 101, 122, 201, 205, 221, 222, 230, 293],
  cloth_adventurer: [103, 112, 113, 120, 206],
  cloth_bunny: [30, 203, 210, 228, 254],
  cloth_nightgown: [-1, 131, 192, 194, 233],
  cloth_swimsuit: [191, 195, 196, 229, 242, 291, 295],
  cloth_dancer: [29, 217, 234],
  cloth_kimono: [102, 202, 204],
  cloth_celestial: [208, 239],
  cloth_bondage: [212, 231, 241, 243, 294],
  cloth_chaos_armor: [7, 8, 9, 116, 193, 251, 253, 292],
  cloth_nurse: [24, 27, 28],
  cloth_gym: [31, 33, 34, 109],
});

const CLOTH_ID_TO_CATEGORY = Object.freeze(
  Object.fromEntries(
    Object.entries(CLOTH_CATEGORY_GROUPS).flatMap(([cat, ids]) =>
      ids.map((id) => [id, cat]),
    ),
  ),
);

const RESTRAINT_SPECIAL_IDS = new Set([72, 74, 75, 76, 79, 98, 99, 102, 104]);

const CORE_FIVE_SLOTS = Object.freeze([
  { key: 'outer', label: '上装', short: '上', bit: 4 },
  { key: 'lower', label: '下装', short: '下', bit: 24 },
  { key: 'bra', label: '内衣', short: '内', bit: 2 },
  { key: 'panty', label: '内裤', short: '裤', bit: 1 },
  { key: 'special', label: '配饰', short: '饰', bit: 64 },
]);

const TRANSIENT_DISPLAY_STATES = new Set(['褪下', '半脱']);

/**
 * Pure mapping from CFLAG:41 (and optional cid for legacy save aliases) to category key.
 * Returns null for naked (0).
 * @param {number} clothType CFLAG:41
 * @param {number} [cid]
 * @returns {string|null}
 */
function resolve_cloth_category_by_id(clothType, cid = -1) {
  const type = Number(clothType || 0);
  if (type === 0) return null;
  // Legacy save migration aliases aligned with clothtype_main2_text
  if (cid === 31 && type === 206) return 'cloth_priest';
  if (cid === 32 && type === 25) return 'cloth_celestial';
  if (cid === 33 && type === 207) return 'cloth_celestial';
  return CLOTH_ID_TO_CATEGORY[type] || 'cloth_casual';
}

/**
 * Pure mapping from CFLAG:41 to flat-lay card path (`game/res/clothes/cloth_*.jpg`).
 * @param {number} clothType
 * @param {number} [cid]
 * @returns {string|null}
 */
function get_cloth_card_by_id(clothType, cid = -1) {
  const cat = resolve_cloth_category_by_id(clothType, cid);
  return cat ? CLOTH_CATEGORY_IMAGES[cat] || null : null;
}

/**
 * Strictly read-only 5-slot clothing state projection (reads CFLAG:40/41/42 + CSTR:180-191).
 * NEVER writes to `era.set` or `cstr`.
 * @param {number} cid
 * @returns {Array<{key:string,label:string,short:string,itemName:string,wearing:boolean,statusTag:string,tags:string[]}>}
 */
function read_five_cloth_slots(cid) {
  const { bits, flag37 } = read_state(cid);
  const clothEnabled = Boolean(flag37);

  return CORE_FIVE_SLOTS.map((def) => {
    const raw = read_raw(cid, def.key);
    const parsed = split_slot(raw);
    const bitOn = clothEnabled && (bits & def.bit) !== 0;

    // Derive canonical item name purely from CFLAG:40/41/42 when worn
    const derived = clothEnabled ? derive_name(cid, def.key) : '';
    const itemName = derived || (bitOn ? def.label : '');

    // Preserve non-default state tags (掀起 / 湿的 / 污的 / 半脱 / 褪下) read-only
    let extraTags = parsed.states.filter((s) => s !== '穿着' && s !== '未穿');
    if (bitOn) {
      extraTags = extraTags.filter((s) => !TRANSIENT_DISPLAY_STATES.has(s));
    }

    let wearing = bitOn;
    if (
      clothEnabled &&
      (def.key === 'panty' || def.key === 'bra') &&
      !bitOn &&
      extraTags.includes('褪下')
    ) {
      wearing = true;
    }

    let statusTag = '未穿';
    if (!clothEnabled) {
      statusTag = '未穿';
    } else if (extraTags.length > 0) {
      statusTag = extraTags[0];
    } else if (wearing) {
      statusTag = '穿着';
    }

    return {
      key: def.key,
      label: def.label,
      short: def.short,
      itemName: wearing ? itemName || parsed.name || def.label : '',
      wearing,
      statusTag,
      tags: extraTags,
    };
  });
}

/**
 * Build the complete read-only clothing visual payload for TrainStatusPanel & WardrobeStage.
 * @param {number} cid
 */
function build_cloth_visual_payload(cid) {
  if (!Number.isInteger(cid) || cid < 0) {
    return {
      summaryText: '全裸',
      mainName: '全裸',
      specialName: '',
      categoryKey: null,
      cardImage: null,
      isNaked: true,
      slots: [],
    };
  }
  const { bits, type, special, flag37 } = read_state(cid);
  const slots = read_five_cloth_slots(cid);
  const summaryText = clothtype_text(cid);
  const mainName = type !== 0 ? clothtype_main2_text(cid) : '全裸';
  const specialName =
    flag37 && special && (bits & 64) !== 0 ? clothtype_special_text(cid) : '';

  let categoryKey = null;
  if (!flag37 || bits === 0) {
    categoryKey = null;
  } else if ((bits & 28) !== 0 && type !== 0) {
    categoryKey = resolve_cloth_category_by_id(type, cid);
  } else if ((bits & 3) !== 0) {
    // Lingerie / underwear only -> nightgown/lingerie category card
    categoryKey = 'cloth_nightgown';
  } else if ((bits & 64) !== 0 && special > 0) {
    categoryKey = RESTRAINT_SPECIAL_IDS.has(special)
      ? 'cloth_bondage'
      : resolve_cloth_category_by_id(type, cid);
  }

  const cardImage = categoryKey
    ? CLOTH_CATEGORY_IMAGES[categoryKey] || null
    : null;

  // Check optional extra cstr:185-191 tags (read-only) for completeness
  const extraSlotNotes = [];
  for (const s of SLOTS) {
    if (s.i < 185 || s.i > 191) continue;
    const raw = era.get(`cstr:${cid}:${s.i}`) || '';
    if (raw) {
      const { name } = split_slot(raw);
      if (name) extraSlotNotes.push(name);
    }
  }

  return {
    summaryText,
    mainName,
    specialName,
    categoryKey,
    cardImage,
    isNaked: !flag37 || bits === 0,
    slots,
    ...(extraSlotNotes.length > 0 ? { extraSlotNotes } : {}),
  };
}

module.exports = {
  CLOTH_CATEGORY_GROUPS,
  CLOTH_CATEGORY_IMAGES,
  CLOTH_ID_TO_CATEGORY,
  CORE_FIVE_SLOTS,
  build_cloth_visual_payload,
  get_cloth_card_by_id,
  read_five_cloth_slots,
  resolve_cloth_category_by_id,
};
