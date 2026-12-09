/**
 * @file Read-only M3 Training Room UI payload builder for `page-train.js` and `page-usercom.js`.
 *
 * Strictly read-only (`era.get`, `era.getAddedCharacters`, and pure helpers);
 * MUST NEVER mutate game state (`era.set`, `era.add`, or `take_hint()` are forbidden here).
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { PALAMLV } = require('#/era-utils/palam-level');
const { chara_callname, chara_name } = require('#/utils/callname-utils');
const { clothtype_text } = require('#/page/page-clothtype');
const { build_cloth_visual_payload } = require('#/utils/cloth-visual-map');
const {
  collect_equip_1_tags,
  collect_equip_2_tags,
} = require('#/page/components/chara-equip-status');
const {
  build_sidebar_payload,
  mark_sidebar_synced,
} = require('#/utils/hub-ui-payload');
const { emit_ui } = require('#/utils/ui-bridge');

const PHYSICAL_PALAM_IDS = Object.freeze([0, 1, 2, 14, 17, 16, 15, 3, 20, 21]);
const MENTAL_PALAM_IDS = Object.freeze([4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);

const PHYSICAL_PALAM_LABELS = new Map([
  [0, 'C阴核'],
  [1, 'V私处'],
  [2, 'A肛门'],
  [14, 'B乳房'],
  [17, 'M口部'],
  [16, 'U尿道'],
  [15, 'F局部'],
  [3, '润滑'],
  [20, 'V润'],
  [21, 'A润'],
]);

const MENTAL_PALAM_FALLBACK_LABELS = new Map([
  [4, '恭顺'],
  [5, '欲情'],
  [6, '屈服'],
  [7, '习得'],
  [8, '耻情'],
  [9, '苦痛'],
  [10, '恐怖'],
  [11, '反感'],
  [12, '不快'],
  [13, '抑郁'],
]);

const PALAM_DISPLAY_THRESHOLDS = Object.freeze([
  ...PALAMLV,
  500_000,
  1_000_000,
  5_000_000,
  10_000_000,
]);

const COLOR_TO_CATEGORY = Object.freeze({
  '#FFB6C1': 'caress',
  '#6495ED': 'tool',
  '#FFA500': 'v_sex',
  '#DB7093': 'a_sex',
  '#FF6347': 'sm',
  '#FFFFFF': 'aux',
});

/**
 * 现代调教室 8 大独立分类页签映射表（与经典 6 色过滤完全解耦，覆盖全部 147 条可直选 COM）：
 *   - caress  : 爱抚（基础接触 / 局部调教 / 逆推 / 助手亲密）
 *   - service : 侍奉（口 / 手 / 乳 / 足 / 素股 / 反向侍奉 / 双人侍奉）
 *   - tool    : 器具（常规道具 / 后庭器具 / 尿道器具）
 *   - v_sex   : V系（V 体位 / V 侍奉 / 子宫深插 / 助手 V 系与 3P）
 *   - a_sex   : A系（后庭前戏 / A 体位 / A 侍奉）
 *   - sm      : SM重口（拘束痛觉 / 穿环 / 拳交 / 放尿 / 魔兽与乳部重口）
 *   - special : 特殊（尿道深入 / 触手系 / 死斗场）
 *   - aux     : 场景/药剂（全药剂 / 场景 PLAY / 淋浴 / 服装 / 交谈 / 拔出来 / 生机灌注）
 */
const COM_MODERN_TAB = new Map([
  // caress: 爱抚 (16)
  ...[0, 1, 3, 4, 5, 6, 7, 8, 60, 61, 122, 135, 150, 158, 159, 217].map((id) => [id, 'caress']),
  // service: 侍奉 (20)
  ...[30, 31, 32, 33, 35, 38, 66, 68, 71, 151, 152, 153, 154, 209, 210, 211, 212, 213, 214, 216].map((id) => [id, 'service']),
  // tool: 器具 (14)
  ...[10, 11, 12, 13, 14, 15, 16, 17, 19, 146, 147, 148, 164, 165].map((id) => [id, 'tool']),
  // v_sex: V系 (18)
  ...[20, 21, 22, 23, 24, 34, 62, 63, 64, 65, 120, 121, 136, 160, 161, 162, 166, 167].map((id) => [id, 'v_sex']),
  // a_sex: A系 (15)
  ...[2, 9, 25, 26, 27, 28, 29, 36, 37, 137, 155, 156, 157, 169, 215].map((id) => [id, 'a_sex']),
  // sm: SM重口 (22)
  ...[40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 80, 81, 82, 83, 85, 87, 88, 89, 90, 138, 149, 163].map((id) => [id, 'sm']),
  // special: 特殊 (25)
  ...[100, 101, 102, 103, 104, 105, 106, 107, 108, 109].map((id) => [id, 'special']),
  ...[139, 140, 141, 142, 143, 144, 145].map((id) => [id, 'special']),
  ...[200, 201, 202, 203, 204, 205, 206, 207].map((id) => [id, 'special']),
  // aux: 场景/药剂 (17)
  ...[18, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 72, 73, 74, 110, 168, 218].map((id) => [id, 'aux']),
]);

function palam_display_level(value) {
  let level = 0;
  while (
    level + 1 < PALAM_DISPLAY_THRESHOLDS.length &&
    value >= PALAM_DISPLAY_THRESHOLDS[level + 1]
  ) {
    level += 1;
  }
  return level;
}

function build_palam_entry(cid, id, label) {
  const cur = era.get(`palam:${cid}:${id}`) || 0;
  const lv = palam_display_level(cur);
  const curThr = PALAM_DISPLAY_THRESHOLDS[lv];
  const nextThr = PALAM_DISPLAY_THRESHOLDS[lv + 1];
  const pct =
    nextThr === undefined
      ? 100
      : Math.max(
          0,
          Math.min(
            100,
            Math.round(((cur - curThr) / (nextThr - curThr)) * 1000) / 10,
          ),
        );
  const next = nextThr === undefined ? null : nextThr;
  const displayText = `LV${lv} ${cur}/${next === null ? 'MAX' : next}`;
  return {
    id,
    label,
    lv,
    cur,
    next,
    pct,
    displayText,
  };
}

function safe_max_gauge(rawMax) {
  return rawMax > 0 ? rawMax : 10000;
}

function collect_special_gauges(targetCid) {
  const gauges = [];

  // 1. 射精（魔王）：严格对齐 page-train.js:378-393
  const masterAge = era.get('cflag:0:451') || 0;
  const masterUmijuku = (era.get('talent:0:135') || 0) !== 0 && masterAge <= 14;
  if (
    (era.get('talent:0:121') || era.get('talent:0:122')) &&
    !masterUmijuku &&
    targetCid !== 0
  ) {
    gauges.push({
      id: 'ejac-master',
      label: `射精（${chara_name(0)}）`,
      cur: era.get('base:0:2') || 0,
      max: safe_max_gauge(era.get('maxbase:0:2') || 0),
      variant: 'ejac',
      suffix: era.get(`tequip:${targetCid}:35`) ? '避孕套使用中' : '',
    });
  }

  // 2. 射精（助手）：仅助手调教时
  const assi = era_flag.assi;
  if (
    era_flag.assiplay !== 0 &&
    assi > 0 &&
    (era.get(`talent:${assi}:121`) || era.get(`talent:${assi}:122`)) &&
    (!era.get(`talent:${assi}:135`) || (era.get(`base:${assi}:2`) || 0) >= 2000)
  ) {
    gauges.push({
      id: 'ejac-assi',
      label: `射精（${chara_callname(assi)}）`,
      cur: era.get(`base:${assi}:2`) || 0,
      max: safe_max_gauge(era.get(`maxbase:${assi}:2`) || 0),
      variant: 'ejac',
      suffix: era.get(`tequip:${targetCid}:36`) ? '避孕套使用中' : '',
    });
  }

  // 3. 射精（目标）
  if (
    (era.get(`talent:${targetCid}:121`) || era.get(`talent:${targetCid}:122`)) &&
    (!era.get(`talent:${targetCid}:135`) ||
      (era.get(`base:${targetCid}:2`) || 0) >= 2000)
  ) {
    gauges.push({
      id: 'ejac-target',
      label: `射精（${chara_callname(targetCid)}）`,
      cur: era.get(`base:${targetCid}:2`) || 0,
      max: safe_max_gauge(era.get(`maxbase:${targetCid}:2`) || 0),
      variant: 'ejac',
      suffix: era.get(`tequip:${targetCid}:37`) ? '避孕套使用中' : '',
    });
  }

  // 4. 母乳（魔王）
  if (era.get('talent:0:130')) {
    gauges.push({
      id: 'milk-master',
      label: `母乳（${chara_callname(0)}）`,
      cur: era.get('base:0:3') || 0,
      max: safe_max_gauge(era.get('maxbase:0:3') || 0),
      variant: 'milk',
      suffix: '',
    });
  }

  // 5. 母乳（助手）
  if (assi > 0 && era.get(`talent:${assi}:130`)) {
    gauges.push({
      id: 'milk-assi',
      label: `母乳（${chara_callname(assi)}）`,
      cur: era.get(`base:${assi}:3`) || 0,
      max: safe_max_gauge(era.get(`maxbase:${assi}:3`) || 0),
      variant: 'milk',
      suffix: '',
    });
  }

  // 6. 母乳（目标）
  if (era.get(`talent:${targetCid}:130`)) {
    gauges.push({
      id: 'milk-target',
      label: `母乳（${chara_callname(targetCid)}）`,
      cur: era.get(`base:${targetCid}:3`) || 0,
      max: safe_max_gauge(era.get(`maxbase:${targetCid}:3`) || 0),
      variant: 'milk',
      suffix: '',
    });
  }

  // 7-9. 射精（犬 / 触手 / 死斗场・怪物）
  const extraEjac = [
    [89, 'ejac-dog', '射精（犬）'],
    [90, 'ejac-tentacle', '射精（触手）'],
    [55, 'ejac-arena', '射精（死斗场/怪物）'],
  ];
  for (const [tequipId, id, label] of extraEjac) {
    if (era.get(`tequip:${targetCid}:${tequipId}`)) {
      gauges.push({
        id,
        label,
        cur: era.get('base:0:4') || 0,
        max: safe_max_gauge(era.get('maxbase:0:4') || 0),
        variant: 'ejac',
        suffix: '',
      });
    }
  }

  // 10. 尿意（调教者）：常驻显示，50%（5000）处带可用门槛刻度线
  const playerCid = era_flag.player;
  const pUrineMax = safe_max_gauge(era.get(`maxbase:${playerCid}:11`) || 0);
  const pUrineCur = Math.max(0, era.get(`base:${playerCid}:11`) || 0);
  const pUrineName = playerCid === 0 ? chara_name(0) : chara_callname(playerCid);
  gauges.push({
    id: 'urine-player',
    label: `尿意（${pUrineName}）`,
    cur: pUrineCur,
    max: pUrineMax,
    variant: pUrineCur >= 5000 ? 'urine-ready' : 'urine',
    thresholdPct: 50,
    suffix: pUrineCur >= 5000 ? '可浴尿' : '',
  });

  // 11. 尿意（目标）：高尿意 / 利尿剂 / 漏尿癖 / 尿道与放尿相关回合时浮现
  if (targetCid !== playerCid) {
    const tUrineMax = safe_max_gauge(era.get(`maxbase:${targetCid}:11`) || 0);
    const tUrineCur = Math.max(0, era.get(`base:${targetCid}:11`) || 0);
    const prevCom = era_flag.prevcom || 0;
    const showTargetUrine =
      tUrineCur >= 3000 ||
      Boolean(era.get(`tequip:${targetCid}:22`)) ||
      Boolean(era.get(`talent:${targetCid}:57`)) ||
      prevCom === 52 ||
      prevCom === 85 ||
      (prevCom >= 139 && prevCom <= 148);
    if (showTargetUrine) {
      gauges.push({
        id: 'urine-target',
        label: `尿意（${chara_callname(targetCid)}）`,
        cur: tUrineCur,
        max: tUrineMax,
        variant: tUrineCur >= 5000 ? 'urine-ready' : 'urine',
        thresholdPct: 50,
        suffix: tUrineCur >= 8000 ? '极限' : tUrineCur >= 5000 ? '急迫' : '',
      });
    }
  }

  return gauges;
}

function collect_ex_counters(cid) {
  const counters = [];
  const hasPenis = Boolean(
    era.get(`talent:${cid}:122`) || era.get(`talent:${cid}:121`),
  );

  const ex0 = era.get(`ex:${cid}:0`) || 0;
  if (ex0 > 0) {
    counters.push({
      id: 0,
      label: `${hasPenis ? '阴茎' : '阴蒂'}绝顶`,
      count: ex0,
    });
  }
  const ex1 = era.get(`ex:${cid}:1`) || 0;
  if (ex1 > 0) counters.push({ id: 1, label: '私处绝顶', count: ex1 });

  const ex2 = era.get(`ex:${cid}:2`) || 0;
  if (ex2 > 0) counters.push({ id: 2, label: '肛门绝顶', count: ex2 });

  const ex3 = era.get(`ex:${cid}:3`) || 0;
  if (ex3 > 0) counters.push({ id: 3, label: '乳房绝顶', count: ex3 });

  const ex4 = era.get(`ex:${cid}:4`) || 0;
  if (ex4 > 0) {
    counters.push({
      id: 4,
      label: `${era.get(`cstr:${cid}:7`) ?? ''}绝顶`,
      count: ex4,
    });
  }

  const ex7 = era.get(`ex:${cid}:7`) || 0;
  if (ex7 > 0) counters.push({ id: 7, label: '尿道绝顶', count: ex7 });

  const ex8 = era.get(`ex:${cid}:8`) || 0;
  if (ex8 > 0) counters.push({ id: 8, label: '口部绝顶', count: ex8 });

  const ex5 = era.get(`ex:${cid}:5`) || 0;
  if (ex5 > 0) {
    let label = '喷乳';
    if (hasPenis) {
      label = era.get(`talent:${cid}:130`) ? '射精(喷乳)' : '射精';
    }
    counters.push({ id: 5, label, count: ex5 });
  }

  return counters;
}

function resolve_category_from_color(categoryColor) {
  const key = String(categoryColor || '').toUpperCase();
  return COLOR_TO_CATEGORY[key] || 'aux';
}

function resolve_modern_tab(comId, fallbackColor) {
  const mapped = COM_MODERN_TAB.get(Number(comId));
  if (mapped) return mapped;
  return resolve_category_from_color(fallbackColor);
}

const ACTIVE_PLAY_SPECS = Object.freeze([
  {
    id: 57,
    key: 'mirror',
    name: '羞耻（大镜子）PLAY',
    buff: '露出 / 耻情上升',
    icon: 'game/res/icons/item_16_mirror.png',
  },
  {
    id: 90,
    key: 'tentacle',
    name: '触手调教中',
    buff: '深渊触须侵蚀',
    icon: 'game/res/icons/item_90_tentacle.png',
    overlay: 'game/res/overlay/overlay_tentacle.png',
  },
  {
    id: 53,
    key: 'crystal',
    name: '魔导水晶映录中',
    buff: '露出×1.5 · 屈从×1.5',
    icon: 'game/res/icons/item_6_crystal_orb.png',
  },
  {
    id: 59,
    key: 'apron',
    name: '新妻 PLAY 中',
    buff: '爱情经验+2',
    icon: 'game/res/icons/item_19_apron.png',
  },
  {
    id: 58,
    key: 'bath',
    name: '浴室 PLAY 中',
    buff: '温热蒸汽 / 洁净',
    icon: 'game/res/icons/item_13_bath_mat.png',
  },
  {
    id: 54,
    key: 'outdoor',
    name: '野外 PLAY 中',
    buff: '高露出 / 耻情倍率',
    icon: 'game/res/icons/item_18_collar.png',
  },
  {
    id: 55,
    key: 'arena',
    name: '死斗场 PLAY 中',
    buff: '众目睽睽 / 魔兽狂潮',
    icon: 'game/res/icons/item_35_arena_ticket.png',
  },
]);

function collect_active_plays(cid) {
  const plays = [];
  if (!Number.isInteger(cid) || cid < 0) return plays;
  for (const spec of ACTIVE_PLAY_SPECS) {
    if (era.get(`tequip:${cid}:${spec.id}`)) {
      plays.push({
        id: spec.id,
        key: spec.key,
        name: spec.name,
        buff: spec.buff,
        icon: spec.icon,
        ...(spec.overlay ? { overlay: spec.overlay } : {}),
      });
    }
  }
  return plays;
}

/**
 * Strictly read-only active training equipment / restraint / potion icon specs.
 * Aligned with `chara-equip-status.js` TEQUIP bits and `asset-manifest.json` icons.
 */
const ACTIVE_EQUIP_SPECS = Object.freeze([
  { id: 21, key: 'aphrodisiac', name: '媚药生效中', kind: 'potion', icon: 'game/res/icons/item_26_aphrodisiac.png' },
  { id: 22, key: 'diuretic', name: '利尿剂生效中', kind: 'potion', icon: 'game/res/icons/item_27_diuretic.png' },
  { id: 168, key: 'relaxant', name: '肌肉松弛剂生效中', kind: 'potion', icon: 'game/res/icons/item_46_relaxant.png' },
  { id: 43, key: 'blindfold', name: '眼罩', kind: 'restraint', icon: 'game/res/icons/item_5_blindfold.png' },
  { id: 45, key: 'gag', name: '口塞', kind: 'restraint', icon: 'game/res/icons/item_9_gag.png' },
  { id: 44, key: 'rope', name: '绳子束缚', tentacleName: '触手束缚', kind: 'restraint', icon: 'game/res/icons/item_14_rope.png', tentacleIcon: 'game/res/icons/item_90_tentacle.png' },
  { id: 47, key: 'bondage', name: '拘束衣', kind: 'restraint', icon: 'game/res/icons/item_23_bondage_suit.png' },
  { id: 14, key: 'clit_clamp', name: '阴蒂夹', tentacleName: '触手蹂躏阴蒂', kind: 'toy', icon: 'game/res/icons/item_7_clit_clamp.png', tentacleIcon: 'game/res/icons/item_90_tentacle.png' },
  { id: 15, key: 'nipple_clamp', name: '乳头夹', tentacleName: '触手蹂躏乳头', kind: 'toy', icon: 'game/res/icons/item_8_nipple_clamp.png', tentacleIcon: 'game/res/icons/item_90_tentacle.png' },
  { id: 16, key: 'milker', name: '榨乳器', tentacleName: '触手榨乳', kind: 'toy', icon: 'game/res/icons/item_17_milker.png', tentacleIcon: 'game/res/icons/item_90_tentacle.png' },
  { id: 17, key: 'onahole', name: '飞机杯', tentacleName: '触手蹂躏阴茎', kind: 'toy', icon: 'game/res/icons/item_0_vib_gem.png', tentacleIcon: 'game/res/icons/item_90_tentacle.png' },
  { id: 11, key: 'v_worm', name: '蠕虫', tentacleName: '触手插入', kind: 'toy', icon: 'game/res/icons/item_90_tentacle.png', tentacleIcon: 'game/res/icons/item_90_tentacle.png' },
  { id: 13, key: 'a_worm', name: '肛门虫', tentacleName: '触手肛门插入', kind: 'toy', icon: 'game/res/icons/item_90_tentacle.png', tentacleIcon: 'game/res/icons/item_90_tentacle.png' },
  { id: 19, key: 'anal_beads', name: '肛珠', kind: 'toy', icon: 'game/res/icons/item_20_anal_beads.png' },
  { id: 46, key: 'enema_plug', name: '灌肠+肛门塞', tentacleName: '触手灌肠', kind: 'toy', icon: 'game/res/icons/item_20_anal_beads.png', tentacleIcon: 'game/res/icons/item_90_tentacle.png' },
  { id: 49, key: 'electrode', name: '肛门电极', kind: 'toy', icon: 'game/res/icons/item_21_electrode.png' },
  { id: 146, key: 'catheter', name: '尿道导管', kind: 'toy', icon: 'game/res/icons/item_2_vib_wand.png' },
  { id: 148, key: 'u_vib', name: '尿道振动棒', kind: 'toy', icon: 'game/res/icons/item_2_vib_wand.png' },
  { id: 163, key: 'nose_hook', name: '鼻钩', kind: 'restraint', icon: 'game/res/icons/item_shackle.png' },
  { id: 164, key: 'a_vib', name: '肛用振动棒', kind: 'toy', icon: 'game/res/icons/item_2_vib_wand.png' },
  { id: 165, key: 'a_plug', name: '肛塞', kind: 'toy', icon: 'game/res/icons/item_20_anal_beads.png' },
  { id: 18, key: 'shower', name: '淋浴', kind: 'scene', icon: 'game/res/icons/item_13_bath_mat.png' },
  { id: 89, key: 'hound', name: '兽奸 PLAY 中', kind: 'scene', icon: 'game/res/icons/item_22_hound.png' },
  { id: 98, key: 't_mouth', name: '触手口辱', kind: 'toy', icon: 'game/res/icons/item_90_tentacle.png' },
]);

function collect_active_equips(cid) {
  const equips = [];
  if (!Number.isInteger(cid) || cid < 0) return equips;
  const tentacleActive = Boolean(era.get(`tequip:${cid}:90`));
  for (const spec of ACTIVE_EQUIP_SPECS) {
    if (era.get(`tequip:${cid}:${spec.id}`)) {
      equips.push({
        id: spec.id,
        key: spec.key,
        name:
          tentacleActive && spec.tentacleName ? spec.tentacleName : spec.name,
        kind: spec.kind,
        icon:
          tentacleActive && spec.tentacleIcon ? spec.tentacleIcon : spec.icon,
      });
    }
  }
  if (
    era.get(`tequip:${cid}:35`) ||
    era.get(`tequip:${cid}:36`) ||
    era.get(`tequip:${cid}:37`)
  ) {
    equips.push({
      id: 35,
      key: 'condom',
      name: '避孕套使用中',
      kind: 'potion',
      icon: 'game/res/icons/item_24_condom.png',
    });
  }
  return equips;
}

function build_train_status_payload(targetCid) {
  const cid = Number.isInteger(targetCid) ? targetCid : era_flag.target;
  const customFetish = era.get(`cstr:${cid}:7`) || '';

  const physicalPalam = PHYSICAL_PALAM_IDS.map((id) => {
    const label =
      id === 15 && customFetish
        ? `F${customFetish}`
        : PHYSICAL_PALAM_LABELS.get(id) || era.get(`palamname:${id}`) || '';
    return build_palam_entry(cid, id, label);
  });

  const mentalPalam = MENTAL_PALAM_IDS.map((id) => {
    const label =
      era.get(`palamname:${id}`) || MENTAL_PALAM_FALLBACK_LABELS.get(id) || '';
    return build_palam_entry(cid, id, label);
  });

  const denialCur = era.get(`palam:${cid}:100`) || 0;
  const denialPalam =
    denialCur > 0
      ? {
          id: 100,
          label: era.get('palamname:100') || '否定',
          cur: denialCur,
        }
      : null;

  const prevComRaw = era.get('tstr:90') || '';

  return {
    header: {
      targetCid: cid,
      targetName: chara_name(cid),
      targetCallname: chara_callname(cid),
      clothText: clothtype_text(cid),
      isAssiPlay: Boolean(era_flag.assiplay),
      playerName: chara_callname(era_flag.player),
      assiName: era_flag.assi > 0 ? chara_callname(era_flag.assi) : '',
      prevComName: prevComRaw,
    },
    specialGauges: collect_special_gauges(cid),
    exCounters: collect_ex_counters(cid),
    sceneTags: collect_equip_2_tags(cid),
    equipTags: collect_equip_1_tags(cid),
    activePlays: collect_active_plays(cid),
    activeEquips: collect_active_equips(cid),
    clothVisual: build_cloth_visual_payload(cid),
    physicalPalam,
    mentalPalam,
    ...(denialPalam ? { denialPalam } : {}),
  };
}

function build_train_commands_payload(options = {}) {
  const rawCommands = Array.isArray(options.commands) ? options.commands : [];
  const commands = rawCommands.map((cmd) => ({
    acc: Number(cmd.acc),
    comId: Number(cmd.comId),
    shownId: Number(cmd.shownId !== undefined ? cmd.shownId : cmd.comId),
    label: String(cmd.label || ''),
    category:
      cmd.category ||
      resolve_modern_tab(cmd.comId, cmd.categoryColor || cmd.color),
    color: cmd.color || '',
    blocked: Boolean(cmd.blocked),
    fresh: Boolean(cmd.fresh),
    active: Boolean(cmd.active),
    ascended: Boolean(cmd.ascended),
    tooltip: String(cmd.tooltip || ''),
  }));

  const rawRecent = Array.isArray(options.recentItems) ? options.recentItems : [];
  const recentItems = rawRecent.map((item) => ({
    acc: Number(item.acc),
    comId: Number(item.comId),
    shownId: Number(item.shownId !== undefined ? item.shownId : item.comId),
    label: String(item.label || ''),
    blocked: Boolean(item.blocked),
    active: Boolean(item.active),
    ascended: Boolean(item.ascended),
    color: item.color || '',
    tooltip: String(item.tooltip || ''),
  }));

  const rawFilters = Array.isArray(options.filters) ? options.filters : [];
  const filters = rawFilters.map((f) => ({
    acc: Number(f.acc),
    label: String(f.label || ''),
    mask: Number(f.mask || 0),
    enabled: Boolean(f.enabled),
    isShowAll: Boolean(f.isShowAll),
    color: f.color || '',
    tooltip: String(f.tooltip || ''),
  }));

  const rawSubMenus = Array.isArray(options.subMenus) ? options.subMenus : [];
  const subMenus = rawSubMenus.map((s) => ({
    acc: Number(s.acc),
    label: String(s.label || ''),
    tooltip: String(s.tooltip || ''),
  }));

  return {
    commands,
    recentItems,
    filters,
    subMenus,
    showAll: Boolean(options.showAll),
    hintText: String(options.hintText || ''),
    emptyNearMissNote: String(options.emptyNearMissNote || ''),
    prevComName: String(options.prevComName || ''),
  };
}

function emit_train_status_ui(targetCid) {
  const cid = Number.isInteger(targetCid) ? targetCid : era_flag.target;
  const sidebar = build_sidebar_payload(null, { inTrain: true });
  const statusPayload = build_train_status_payload(cid);

  emit_ui('scene', {
    mode: 'train',
    title: `调教室 / ${statusPayload.header.targetCallname}`,
    subtitle: `${sidebar.world.dateLabel} ${sidebar.world.periodLabel}`,
    rightTitle: '调教参数与槽位',
  });
  emit_ui('state', { slot: 'sidebar', data: sidebar });
  mark_sidebar_synced();
  emit_ui('panel', {
    id: 'train-status',
    title: '调教参数与槽位',
    data: statusPayload,
  });
}

function emit_train_commands_ui(options) {
  const trainChoicesPayload = build_train_commands_payload(options);
  // Emit choices LAST so renderer trainLineWatermark covers all SHOW_STATUS + SHOW_USERCOM lines.
  emit_ui('choices', { train: trainChoicesPayload });
}

/**
 * 被推倒模式跳过 SHOW_USERCOM 时推进渲染器 trainLineWatermark，
 * 屏蔽 SHOW_STATUS 的旧版参数条，同时清空 choices.train 避免底部渲染空指令栏。
 */
function emit_train_pushdown_watermark() {
  emit_ui('choices', { train: { commands: [] } });
  emit_ui('choices', null);
}

module.exports = {
  COLOR_TO_CATEGORY,
  MENTAL_PALAM_IDS,
  PHYSICAL_PALAM_IDS,
  ACTIVE_PLAY_SPECS,
  build_train_commands_payload,
  build_train_status_payload,
  collect_active_plays,
  emit_train_commands_ui,
  emit_train_pushdown_watermark,
  emit_train_status_ui,
  COM_MODERN_TAB,
  resolve_category_from_color,
  resolve_modern_tab,
};
