/**
 * @file Read-only M4 high-frequency subpage & Battle HUD UI payload builder.
 *
 * Strictly read-only (`era.get`, `era.getAddedCharacters`, and pure helpers);
 * MUST NEVER mutate game state or write save slots.
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { chara } = require('#/facade/chara');
const { chara_callname } = require('#/utils/callname-utils');
const {
  build_sidebar_payload,
  mark_sidebar_synced,
} = require('#/utils/hub-ui-payload');
const { get_hero_name_color } = require('#/utils/hero-rarity');
const { roster_numbers } = require('#/chara/chara-portcflag');
const { get_look_info } = require('#/chara/look-info');
const { build_cloth_visual_payload } = require('#/utils/cloth-visual-map');
const {
  CAMPAIGN_OVERVIEW_BANNERS,
  NAMED_ICONS,
  get_item_icon_path,
  get_siege_card_path,
} = require('#/utils/visual-asset-map');
const { emit_ui } = require('#/utils/ui-bridge');

function format_gold() {
  return `${Number(era_flag.money || 0).toLocaleString('en-US')} G`;
}

function world_subtitle() {
  const period = era_flag.time === 0 ? '上午' : '下午';
  return `第${Math.floor((era_flag.day_count || 0) / 365)}年 ${era_flag.month || 1}月${era_flag.date || 1}日 ${period}`;
}

function build_shop_ui_payload(unlockProgressText = '') {
  const techLv = era.get('abl:0:12') || 0;
  return {
    kind: 'shop',
    gold: format_gold(),
    techLv,
    unlockProgress: String(unlockProgressText || ''),
    quickActions: [
      { acc: 998, label: '陷阱货架' },
      { acc: 996, label: '攻城器械' },
      { acc: 999, label: '返回据点', isExit: true },
    ],
  };
}

function collect_shop_owned_summary(mode) {
  const out = [];
  if (mode === 'trap') {
    const itemKeys = new Set(era.get('itemkeys') || []);
    for (let id = 60; id < 92; id += 1) {
      if (!itemKeys.has(id)) continue;
      const cnt = era.get(`item:${id}`) || 0;
      if (cnt > 0) {
        const label = `${era.get(`itemname:${id}`) ?? `陷阱#${id}`} x${cnt}`;
        out.push({ id, label, icon: get_item_icon_path(id, label) });
      }
    }
    for (let id = 300; id < 321; id += 1) {
      const cnt = era.get(`item:${id}`) || 0;
      if (cnt > 0) {
        const label = `${era.get(`itemname:${id}`) ?? `戒指#${id}`} x${cnt}`;
        out.push({ id, label, icon: get_item_icon_path(id, label) });
      }
    }
    return out;
  }
  if (mode === 'siege') {
    const siegeDefs = [
      [92, '破城冲车', 3, 9432],
      [93, '魔导投石机', 3, 9433],
      [94, '弑神破界弩', 2, 9434],
      [95, '次元远征飞艇', 1, 9435],
    ];
    for (const [id, name, limit, slot] of siegeDefs) {
      const cnt = era.get(`item:${id}`) || 0;
      const mk = Math.min(2, Math.max(0, era.get(`cflag:0:${slot}`) || 0));
      const mkTag = mk === 1 ? ' Mk.II' : mk >= 2 ? ' Mk.III' : '';
      out.push({
        id,
        label: `${name}${mkTag} (${cnt}/${limit})`,
        cardImage: get_siege_card_path(id),
      });
    }
    return out;
  }
  // normal item shop
  for (let id = 0; id < 44; id += 1) {
    if (id === 29 || id === 30 || id === 31) continue;
    const cnt = era.get(`item:${id}`) || 0;
    if (cnt > 0) {
      const name = era.get(`itemname:${id}`) ?? `道具#${id}`;
      out.push({
        id,
        label: id >= 24 && id !== 37 ? `${name} x${cnt}` : name,
        icon: get_item_icon_path(id, name),
      });
    }
  }
  return out;
}

function build_shop_stage_payload(opts = {}) {
  const mode = opts.mode || 'normal';
  const techLv = era.get('abl:0:12') || 0;
  const trapLv = era.get('flag:85') || 0;
  const subtitleChips = [];
  if (mode === 'normal') {
    subtitleChips.push(`技巧 Lv.${techLv}`);
    if (opts.unlockProgress) subtitleChips.push(String(opts.unlockProgress));
  } else if (mode === 'trap') {
    subtitleChips.push(`陷阱 Lv.${trapLv}`);
  } else if (mode === 'siege') {
    subtitleChips.push(
      (era.get('talent:0:384') || 0) === 1
        ? '工程知识：已掌握'
        : '工程知识：未掌握',
    );
  }
  const tabs = [
    { acc: 997, label: '普通物品', active: mode === 'normal' },
    { acc: 998, label: '陷阱与戒指', active: mode === 'trap' },
    { acc: 996, label: '攻城器械', active: mode === 'siege' },
    { acc: 999, label: '返回据点', isExit: true },
  ];
  const enrichShopItem = (item) => {
    if (!item || typeof item !== 'object') return item;
    const itemId = item.id !== undefined ? item.id : item.acc;
    const cardImage = item.cardImage || get_siege_card_path(itemId);
    const icon = cardImage
      ? item.icon || ''
      : item.icon || get_item_icon_path(itemId, item.name);
    return {
      ...item,
      ...(cardImage ? { cardImage } : {}),
      ...(icon ? { icon } : {}),
    };
  };
  const sections = (Array.isArray(opts.sections) ? opts.sections : []).map(
    (sec) => ({
      ...sec,
      items: Array.isArray(sec?.items) ? sec.items.map(enrichShopItem) : [],
    }),
  );
  if (Array.isArray(opts.upgradeItems) && opts.upgradeItems.length > 0) {
    sections.push({
      title: '攻城器械改装升阶',
      items: opts.upgradeItems.map(enrichShopItem),
    });
  }
  return {
    shopMode: mode,
    gold: format_gold(),
    money: Number(era_flag.money || 0),
    techLv,
    trapLv,
    subtitleChips,
    bonusSummary: String(opts.bonusSummary || ''),
    tabs,
    ownedSummary: collect_shop_owned_summary(mode),
    sections,
  };
}

function emit_shop_stage_ui(opts = {}) {
  const mode = opts.mode || 'normal';
  const sidebar = build_sidebar_payload();
  const stageData = build_shop_stage_payload(opts);
  const titleMap = {
    normal: '道具商店',
    trap: '陷阱与戒指',
    siege: '攻城器械',
  };
  emit_ui('scene', {
    mode: 'subpage',
    subpage: 'shop',
    title: titleMap[mode] || titleMap.normal,
    subtitle: `${sidebar.world.dateLabel} ${sidebar.world.periodLabel}`,
  });
  emit_ui('state', { slot: 'sidebar', data: sidebar });
  mark_sidebar_synced();
  emit_ui('panel', {
    id: 'subpage-header',
    title: titleMap[mode] || titleMap.normal,
    data: build_shop_ui_payload(opts.unlockProgress || ''),
  });
  // Emit choices LAST so subpageLineWatermark covers classic shop shelves cleanly
  emit_ui('choices', { shop: stageData });
}

function emit_shop_ui(unlockProgressText = '', sections = []) {
  emit_shop_stage_ui({
    mode: 'normal',
    unlockProgress: unlockProgressText,
    sections,
  });
}

function build_ablup_ui_payload(cid) {
  const name = chara_callname(cid);
  const lv = era.get(`cflag:${cid}:9`) || 0;
  const mark3 = era.get(`mark:${cid}:3`) || 0;
  const quickActions = [{ acc: 888, label: '一键自动提升', accent: 'primary' }];
  if (cid > 0 && (era.get('talent:0:325') || 0) === 1) {
    quickActions.push({ acc: 90, label: '速成闭关' });
  }
  if (
    cid >= 0 &&
    require('#/system/train/wish-mark').get_engraved_sites(cid).length > 0
  ) {
    quickActions.push({ acc: 91, label: '淫纹深化' });
  }
  quickActions.push({ acc: 999, label: '返回', isExit: true });
  return {
    kind: 'ablup',
    cid,
    name,
    lv,
    mark3,
    quickActions,
  };
}

function emit_ablup_ui(cid, detail = {}) {
  const sidebar = build_sidebar_payload();
  const base = build_ablup_ui_payload(cid);
  const data = {
    ...base,
    juels: Array.isArray(detail.juels) ? detail.juels : [],
    abilities: Array.isArray(detail.abilities) ? detail.abilities : [],
    tailAbilities: Array.isArray(detail.tailAbilities) ? detail.tailAbilities : [],
    hasAccelerator: Boolean(
      detail.hasAccelerator !== undefined
        ? detail.hasAccelerator
        : cid > 0 && (era.get('talent:0:325') || 0) === 1,
    ),
  };
  emit_ui('scene', {
    mode: 'subpage',
    subpage: 'ablup',
    title: `能力提升 / ${data.name}`,
    subtitle: `Lv.${data.lv} / ${sidebar.world.dateLabel}`,
  });
  emit_ui('state', { slot: 'sidebar', data: sidebar });
  mark_sidebar_synced();
  emit_ui('panel', {
    id: 'subpage-header',
    title: '能力提升',
    data,
  });
  if (data.abilities.length > 0 || data.juels.length > 0) {
    emit_ui('choices', { ablup: data });
  }
}

function emit_ablup_picker_ui(menu, noPage = 0, maxPage = 0) {
  const sidebar = build_sidebar_payload();
  const isEnemy = Number(menu) === 997;
  const data = {
    kind: 'ablup-picker',
    quickActions: [
      { acc: 998, label: '奴隶一览', accent: !isEnemy ? 'primary' : undefined },
      { acc: 997, label: '勇者一览', accent: isEnemy ? 'primary' : undefined },
      { acc: 999, label: '返回', isExit: true },
    ],
    paging: {
      prevAcc: 1000,
      nextAcc: 1001,
      canPrev: noPage > 0,
      canNext: noPage < maxPage,
    },
  };
  emit_ui('scene', {
    mode: 'subpage',
    subpage: 'ablup-picker',
    title: '能力提升 / 选择对象',
    subtitle: `${isEnemy ? '勇者一览' : '奴隶一览'} 第 ${noPage + 1}/${Math.max(1, maxPage + 1)} 页`,
  });
  emit_ui('state', { slot: 'sidebar', data: sidebar });
  mark_sidebar_synced();
  emit_ui('panel', {
    id: 'subpage-header',
    title: '能力提升选人',
    data,
  });
}

function build_wardrobe_ui_payload(cid, extra = {}) {
  const name = chara_callname(cid);
  const lv = era.get(`cflag:${cid}:9`) || 1;
  const atk = chara(cid).dungeon.攻击力 || 0;
  const def = chara(cid).dungeon.防御力 || 0;
  return {
    kind: 'wardrobe',
    cid,
    name,
    lv,
    atk,
    def,
    gold: format_gold(),
    clothText: String(extra.clothText || ''),
    mainGarb: String(extra.mainGarb || ''),
    specialGarb: String(extra.specialGarb || '无'),
    resonanceLine: String(extra.resonanceLine || ''),
    weaponText: String(extra.weaponText || ''),
    armorText: String(extra.armorText || '无'),
    ringText: String(extra.ringText || '无'),
    exBagText: String(extra.exBagText || ''),
    unlockedMain: Number(extra.unlockedMain || 0),
    unlockedSpecial: Number(extra.unlockedSpecial || 0),
    clothVisual: build_cloth_visual_payload(cid),
    quickActions: [
      { acc: 1, label: '穿戴整齐' },
      { acc: 2, label: '彻底全裸' },
      { acc: 3, label: '仅穿内衣' },
      { acc: 4, label: '专属衣橱' },
      { acc: 5, label: '裁缝商城' },
      { acc: 999, label: '返回', isExit: true },
    ],
  };
}

function emit_wardrobe_ui(cid, extra = {}) {
  const sidebar = build_sidebar_payload();
  const data = build_wardrobe_ui_payload(cid, extra);
  emit_ui('scene', {
    mode: 'subpage',
    subpage: 'wardrobe',
    title: `装备与衣橱 / ${data.name}`,
    subtitle: `Lv.${data.lv} 攻 ${data.atk} / 防 ${data.def}`,
  });
  emit_ui('state', { slot: 'sidebar', data: sidebar });
  mark_sidebar_synced();
  emit_ui('panel', {
    id: 'subpage-header',
    title: '装备与衣橱',
    data,
  });
  emit_ui('choices', { wardrobe: data });
}

function emit_generic_subpage_ui(opts = {}) {
  const sidebar = build_sidebar_payload();
  const chips = Array.isArray(opts.chips) ? opts.chips.filter(Boolean).map(String) : [];
  if (opts.includeGold !== false) {
    chips.unshift(`金币：${format_gold()}`);
  }
  const quickActions = Array.isArray(opts.quickActions) ? opts.quickActions : [];
  const data = {
    kind: 'generic',
    subpage: String(opts.subpage || 'misc'),
    chips,
    quickActions,
    ...(opts.bannerImage ? { bannerImage: String(opts.bannerImage) } : {}),
    ...(opts.bannerCrest ? { bannerCrest: String(opts.bannerCrest) } : {}),
    ...(Array.isArray(opts.crestCards) && opts.crestCards.length > 0
      ? { crestCards: opts.crestCards }
      : {}),
    ...(Array.isArray(opts.troopCards) && opts.troopCards.length > 0
      ? { troopCards: opts.troopCards }
      : {}),
    ...(Array.isArray(opts.campaignGallery) && opts.campaignGallery.length > 0
      ? { campaignGallery: opts.campaignGallery }
      : {}),
  };
  emit_ui('scene', {
    mode: 'subpage',
    subpage: String(opts.subpage || 'misc'),
    title: String(opts.title || '魔王城子页'),
    subtitle: String(
      opts.subtitle || `${sidebar.world.dateLabel} ${sidebar.world.periodLabel}`,
    ),
  });
  emit_ui('state', { slot: 'sidebar', data: sidebar });
  mark_sidebar_synced();
  emit_ui('panel', {
    id: 'subpage-header',
    title: String(opts.title || '魔王城子页'),
    data,
  });
}

function emit_story_scene_ui(title, subtitle) {
  return emit_ui('scene', {
    mode: 'story',
    title: String(title || '魔王城纪事'),
    subtitle: String(subtitle || world_subtitle()),
  });
}

function build_fighter_snapshot(cid, opts = {}) {
  const hp = chara(cid).dungeon.体力 || 0;
  const maxHp = Math.max(1, era.get(`maxbase:${cid}:0`) || hp || 1);
  const mp = chara(cid).dungeon.气力 || 0;
  const maxMp = Math.max(1, era.get(`maxbase:${cid}:1`) || mp || 1);
  const lv = era.get(`cflag:${cid}:9`) || 1;
  const atk = chara(cid).dungeon.攻击力 || 0;
  const def = chara(cid).dungeon.防御力 || 0;
  return {
    cid,
    name: chara_callname(cid),
    sideLabel: opts.sideLabel || '',
    lv,
    hp,
    maxHp,
    mp,
    maxMp,
    atk,
    def,
    stance: opts.stance || '',
    tags: Array.isArray(opts.tags) ? opts.tags : [],
  };
}

function build_battle_hud_payload(leftCid, rightCid, opts = {}) {
  const title = opts.title || '遭遇战';
  const turn = opts.turn !== undefined ? Number(opts.turn) : null;
  const maxTurn = opts.max_turn !== undefined ? Number(opts.max_turn) : null;
  return {
    kind: 'duel',
    title,
    turn,
    maxTurn,
    left: build_fighter_snapshot(leftCid, {
      sideLabel: opts.left_label || '己方出战',
      stance: opts.left_stance || '',
      tags: opts.left_tags || [],
    }),
    right: build_fighter_snapshot(rightCid, {
      sideLabel: opts.right_label || '敌方迎战',
      stance: '',
      tags: opts.right_tags || [],
    }),
  };
}

function emit_battle_hud_ui(leftCid, rightCid, opts = {}) {
  const data = build_battle_hud_payload(leftCid, rightCid, opts);
  const turnText =
    data.turn !== null
      ? `第 ${data.turn}${data.maxTurn ? ` / ${data.maxTurn}` : ''} 轮`
      : world_subtitle();
  emit_ui('scene', {
    mode: 'battle',
    title: data.title,
    subtitle: turnText,
  });
  emit_ui('panel', {
    id: 'battle-hud',
    title: data.title,
    data,
  });
}

function build_party_battle_hud_payload(leaderCid, opts = {}) {
  const floor = chara(leaderCid).dungeon.侵攻阶层 || 1;
  const title = opts.title || `地下城第 ${floor} 层遭遇战`;
  const turn = opts.turn !== undefined ? Number(opts.turn) : null;
  const maxTurn = opts.max_turn !== undefined ? Number(opts.max_turn) : null;
  const monsters = Array.isArray(opts.monsters) ? opts.monsters : [];
  return {
    kind: 'party',
    title,
    floor,
    turn,
    maxTurn,
    left: build_fighter_snapshot(leaderCid, {
      sideLabel: opts.is_expedition ? '我方远征先锋' : '入侵冒险者小队',
      tags: opts.left_tags || [],
    }),
    monsters,
  };
}

function emit_party_battle_hud_ui(leaderCid, opts = {}) {
  const data = build_party_battle_hud_payload(leaderCid, opts);
  const turnText =
    data.turn !== null
      ? `第 ${data.turn}${data.maxTurn ? ` / ${data.maxTurn}` : ''} 轮`
      : `地下城第 ${data.floor} 层`;
  emit_ui('scene', {
    mode: 'battle',
    title: data.title,
    subtitle: turnText,
  });
  emit_ui('panel', {
    id: 'battle-hud',
    title: data.title,
    data,
  });
}

function format_save_comment(comment) {
  if (typeof comment !== 'string') return '';
  const trimmed = comment.trim();
  if (trimmed === '' || trimmed === 'UNNAMED SAVE FILE') {
    return '（无备注存档）';
  }
  if (trimmed.startsWith('(FILE LOST) ')) {
    return `（文件丢失）${trimmed.slice(12)}`;
  }
  return comment;
}

function build_saveload_ui_payload(mode, pos = 0) {
  const isSave = mode === 'save';
  const start = Math.max(0, Number(pos) || 0);
  const end = Math.min(99, start + 20);
  const page = Math.floor(start / 20) + 1;
  const lastLoadNo = era_flag.last_load_no;
  const lastSaveNo = era_flag.last_save_no;
  let occupiedCount = 0;
  const slots = [];
  for (let slot = start; slot < end; slot += 1) {
    const raw = era.get(`global:saves:${slot}`);
    const occupied =
      raw !== undefined && !String(raw).startsWith('(FILE LOST) ');
    if (occupied) occupiedCount += 1;
    slots.push({
      acc: slot,
      slot,
      occupied,
      comment: occupied ? format_save_comment(raw) : '',
      clickable: isSave || occupied,
      isLastLoad: slot === lastLoadNo,
      isLastSave: slot === lastSaveNo,
      isClearSlot: slot === 98,
    });
  }
  const autoComment = era.get('global:saves:99');
  const hasAutosave =
    autoComment !== undefined &&
    !String(autoComment).startsWith('(FILE LOST) ');
  const autosaveSlot = hasAutosave
    ? {
        acc: 99,
        slot: 99,
        occupied: true,
        comment: format_save_comment(autoComment),
        clickable: true,
        isLastLoad: lastLoadNo === 99,
      }
    : null;

  const quickActions = [];
  if (isSave) {
    quickActions.push(
      { acc: 200, label: '为故事命名' },
      { acc: 300, label: '删除存档' },
    );
  }
  quickActions.push({ acc: 100, label: '返回', isExit: true });

  let storyName = '';
  try {
    storyName = String(chara(0).system.故事名 || '');
  } catch (_) {
    storyName = '';
  }

  return {
    kind: isSave ? 'save' : 'load',
    storyName,
    page,
    totalPages: 5,
    canPrevPage: start > 0,
    canNextPage: start + 20 < 99,
    prevAcc: 101,
    nextAcc: 102,
    slotRange: `${start}–${end - 1}`,
    occupiedCount,
    hasAutosave,
    autosaveSlot,
    slots,
    lastLoadNo,
    lastSaveNo,
    quickActions,
  };
}

function emit_saveload_ui(mode, pos = 0) {
  const data = build_saveload_ui_payload(mode, pos);
  const isSave = data.kind === 'save';
  emit_ui('scene', {
    mode: 'subpage',
    subpage: data.kind,
    title: isSave ? '保存存档' : '读取存档',
    subtitle: `第 ${data.page} / ${data.totalPages} 页 槽位 ${data.slotRange}`,
  });
  emit_ui('panel', {
    id: 'subpage-header',
    title: isSave ? '保存存档' : '读取存档',
    data,
  });
  // Emit choices LAST so subpageLineWatermark covers classic 20-slot text list cleanly
  emit_ui('choices', { saveload: data });
}

function emit_live_battle_scene_ui(title, subtitle) {
  return emit_ui('scene', {
    mode: 'battle',
    title: String(title || '遭遇战'),
    subtitle: String(subtitle || world_subtitle()),
  });
}

function emit_live_battle_frame_ui(framePayload) {
  if (!framePayload || typeof framePayload !== 'object') return false;
  return emit_ui(
    'panel',
    {
      id: 'battle-hud',
      title: String(framePayload.title || '实时战况'),
      data: framePayload,
    },
    { flush: true },
  );
}

function build_invasion_ui_payload(opts = {}) {
  const regions = (Array.isArray(opts.regions) ? opts.regions : []).map((r) => {
    const cur = Math.max(0, Number(r.cur || 0));
    const max = Math.max(1, Number(r.max || 1));
    return {
      label: String(r.label || ''),
      cur,
      max,
      pct: cur >= max ? 100 : Math.min(99, Math.floor((cur * 100) / max)),
    };
  });
  const quickActions = Array.isArray(opts.quickActions)
    ? opts.quickActions
    : [
        { acc: 88, label: '魔界诱饵' },
        { acc: 999, label: '返回据点', isExit: true },
      ];
  const isHumanFrontline =
    regions.length === 1 &&
    (regions[0].label === '侵攻度' || regions[0].label.includes('人间'));
  const bannerImage = opts.bannerImage
    ? String(opts.bannerImage)
    : isHumanFrontline
      ? CAMPAIGN_OVERVIEW_BANNERS.human_frontline
      : CAMPAIGN_OVERVIEW_BANNERS.demon_muster;
  return {
    kind: 'invasion',
    title: String(opts.title || '侵略作战'),
    bannerImage,
    lvCapText: String(opts.lvCapText || ''),
    monsterCount:
      opts.monsterCount !== undefined && opts.monsterCount !== null
        ? Number(opts.monsterCount)
        : null,
    regions,
    quickActions,
  };
}

function emit_invasion_ui(opts = {}) {
  const sidebar = build_sidebar_payload();
  const data = build_invasion_ui_payload(opts);
  emit_ui('scene', {
    mode: 'subpage',
    subpage: 'invasion',
    title: data.title,
    subtitle: `${sidebar.world.dateLabel} ${sidebar.world.periodLabel}`,
  });
  emit_ui('state', { slot: 'sidebar', data: sidebar });
  mark_sidebar_synced();
  emit_ui('panel', {
    id: 'subpage-header',
    title: data.title,
    data,
  });
}

function emit_chara_roster_ui(opts = {}) {
  const sidebar = build_sidebar_payload();
  const page = Math.max(0, Number(opts.page || 0));
  const totalPages = Math.max(1, Number(opts.totalPages || 1));
  const data = {
    page,
    totalPages,
    sortSelect: Number(opts.sortSelect || 1200),
    sortAct: Number(opts.sortAct || 0),
    filterMode: Number(opts.filterMode || 0),
    filterLabel: String(opts.filterLabel || '全部显示'),
    filteredTotal: Number(opts.filteredTotal || 0),
    total: Number(opts.total || 0),
    canPrevPage: page > 0,
    canNextPage: page + 1 < totalPages,
    rows: Array.isArray(opts.rows) ? opts.rows : [],
  };
  emit_ui('scene', {
    mode: 'subpage',
    subpage: 'chara-roster',
    title: '角色名册总览',
    subtitle: `${sidebar.world.dateLabel} ${sidebar.world.periodLabel}`,
  });
  emit_ui('state', { slot: 'sidebar', data: sidebar });
  mark_sidebar_synced();
  // Emit choices LAST so subpageLineWatermark covers classic roster rows cleanly
  emit_ui('choices', { charaRoster: data });
}

function get_chara_detail_page_labels(cid) {
  if (cid === 0) {
    return ['概览', '状态经验', '外观装备', '霸权天赋', '个人志'];
  }
  try {
    if (require('#/page/page-chara-personal-route').has_personal_route(cid)) {
      return ['概览', '状态经验', '外观装备', '素质条件', '个人志', '专属剧情'];
    }
  } catch (_) {}
  return ['概览', '状态经验', '外观装备', '素质条件', '个人志'];
}

function emit_chara_detail_scene(cid, subPage = 0) {
  const sidebar = build_sidebar_payload();
  const name = chara_callname(cid);
  const pageLabels = get_chara_detail_page_labels(cid);
  const idx = Math.max(0, Math.min(pageLabels.length - 1, Number(subPage || 0)));
  emit_ui('scene', {
    mode: 'subpage',
    subpage: 'chara-detail',
    title: `角色档案 / ${name}`,
    subtitle: `第 ${idx + 1}/${pageLabels.length} 页 ${pageLabels[idx]}`,
  });
  emit_ui('state', { slot: 'sidebar', data: sidebar });
  mark_sidebar_synced();
}

function emit_chara_detail_body_end() {
  return emit_ui('state', { slot: 'charaDetailBodyEnd', data: true });
}

function build_chara_detail_ui_payload(cid, opts = {}) {
  const name = chara_callname(cid);
  const nameColor = get_hero_name_color(cid) || '';
  const lv = era.get(`cflag:${cid}:9`) || 0;
  const c11 = era.get(`cflag:${cid}:11`) || 0;
  const c12 = era.get(`cflag:${cid}:12`) || 0;
  const c13 = era.get(`cflag:${cid}:13`) || 0;
  const c14 = era.get(`cflag:${cid}:14`) || 0;
  const atk = c11 || c13 || 15;
  const def = c12 || c14 || 15;
  const mag = c13 || c11 || 15;
  const spd = c14 || c12 || 15;
  const hp = era.get(`base:${cid}:0`) || 0;
  const maxHp = Math.max(1, era.get(`maxbase:${cid}:0`) || hp || 1);
  const mp = cid === 0 ? chara(0).dungeon.气力 : era.get(`base:${cid}:1`) || 0;
  const maxMp = Math.max(1, era.get(`maxbase:${cid}:1`) || mp || 1);
  const job = get_look_info(cid, '职业') || '无';
  const pageLabels = get_chara_detail_page_labels(cid);
  const subPage = Math.max(0, Math.min(pageLabels.length - 1, Number(opts.subPage || 0)));

  let titleBadge = '';
  try {
    const { get_corrupted_title } = require('#/chara/chara-job-change');
    titleBadge = get_corrupted_title(cid) || '';
  } catch (_) {
    titleBadge = '';
  }
  if (cid === 0 && !titleBadge) {
    const prestige = era.get('exflag:99') || 0;
    titleBadge =
      prestige >= 300
        ? '君临四界之霸主'
        : prestige >= 150
          ? '威震魔界之魔王'
          : '苏醒之不死魔王';
  }

  let loveTag = '';
  if ((era.get(`talent:${cid}:85`) || 0) !== 0) loveTag = '爱慕';
  else if ((era.get(`talent:${cid}:76`) || 0) !== 0) loveTag = '淫乱';

  let ageText = '';
  const f5 = era.get('flag:5') || 0;
  if (cid !== 0 && ((f5 >> 12) & 1) !== 0) {
    const hAge = era.get(`cflag:${cid}:451`) || 0;
    const rAge = era.get(`cflag:${cid}:452`) || 0;
    if (hAge > 0 || rAge > 0) {
      const isHuman = (era.get(`talent:${cid}:314`) || 0) === 0;
      const useRace = ((f5 >> 13) & 1) !== 0;
      const showHumanConv = ((f5 >> 14) & 1) !== 0;
      if (isHuman && hAge > 0) {
        ageText = `${hAge}岁`;
      } else {
        ageText = useRace ? `${rAge}岁` : `${hAge}岁`;
        if (useRace && showHumanConv && hAge !== rAge) {
          ageText += `（人类换算${hAge}岁）`;
        }
      }
    }
  }

  return {
    cid,
    noText: `NO.${String(roster_numbers().get(cid) ?? cid).padStart(3, '0')}`,
    name,
    nameColor,
    ageText,
    isMaster: cid === 0,
    isFavorite: cid !== 0 && Boolean(era.get(`cflag:${cid}:700`)),
    loveTag,
    stateBadge: opts.stateBadge || null,
    job,
    titleBadge,
    lv,
    atk,
    def,
    mag,
    spd,
    hp,
    maxHp,
    mp,
    maxMp,
    subPage,
    pageLabels,
    canPrevPage: subPage > 0,
    canNextPage: subPage < pageLabels.length - 1,
    canPrevChara: Boolean(opts.canPrevChara),
    canNextChara: Boolean(opts.canNextChara),
    sovereignTalent: opts.sovereignTalent || null,
    chronicle: opts.chronicle || null,
    personalRoute: opts.personalRoute || null,
  };
}

function emit_chara_detail_ui(cid, opts = {}) {
  const sidebar = build_sidebar_payload();
  const data = build_chara_detail_ui_payload(cid, opts);
  emit_ui('scene', {
    mode: 'subpage',
    subpage: 'chara-detail',
    title: `角色档案 / ${data.name}`,
    subtitle: `第 ${data.subPage + 1}/${data.pageLabels.length} 页 ${data.pageLabels[data.subPage]}`,
  });
  emit_ui('state', { slot: 'sidebar', data: sidebar });
  mark_sidebar_synced();
  // Emit choices LAST so subpageLineWatermark covers classic screen cleanly
  emit_ui('choices', { charaDetail: data });
}

function emit_quest_stage_ui(data = {}) {
  const sidebar = build_sidebar_payload();
  const payload = {
    gold: format_gold(),
    ...data,
  };
  emit_ui('scene', {
    mode: 'subpage',
    subpage: 'quest',
    title: '魔王城悬赏告示板',
    subtitle: `${sidebar.world.dateLabel} ${sidebar.world.periodLabel}`,
  });
  emit_ui('state', { slot: 'sidebar', data: sidebar });
  mark_sidebar_synced();
  // Emit choices LAST so subpageLineWatermark covers classic text lines cleanly
  emit_ui('choices', { quest: payload });
}

function emit_labo_stage_ui(data = {}) {
  const sidebar = build_sidebar_payload();
  const payload = {
    gold: format_gold(),
    ...data,
  };
  emit_ui('scene', {
    mode: 'subpage',
    subpage: 'labo',
    title: '秘密实验室',
    subtitle: `${sidebar.world.dateLabel} ${sidebar.world.periodLabel}`,
  });
  emit_ui('state', { slot: 'sidebar', data: sidebar });
  mark_sidebar_synced();
  // Emit choices LAST so subpageLineWatermark covers classic labo lines cleanly
  emit_ui('choices', { labo: payload });
}

function emit_atelier_stage_ui(data = {}) {
  const sidebar = build_sidebar_payload();
  const payload = {
    gold: format_gold(),
    ...data,
  };
  emit_ui('scene', {
    mode: 'subpage',
    subpage: 'atelier',
    title: '炼金工坊 / 领地采集园',
    subtitle: `${sidebar.world.dateLabel} ${sidebar.world.periodLabel}`,
  });
  emit_ui('state', { slot: 'sidebar', data: sidebar });
  mark_sidebar_synced();
  // Emit choices LAST so subpageLineWatermark covers classic atelier layout cleanly
  emit_ui('choices', { atelier: payload });
}

function emit_bank_stage_ui(data = {}) {
  const sidebar = build_sidebar_payload();
  const payload = {
    gold: format_gold(),
    ...data,
  };
  emit_ui('scene', {
    mode: 'subpage',
    subpage: 'bank',
    title: '魔界银行',
    subtitle: `${sidebar.world.dateLabel} ${sidebar.world.periodLabel}`,
  });
  emit_ui('state', { slot: 'sidebar', data: sidebar });
  mark_sidebar_synced();
  // Emit choices LAST so subpageLineWatermark covers classic bank layout cleanly
  emit_ui('choices', { bank: payload });
}

function emit_ptj_stage_ui(data = {}) {
  const sidebar = build_sidebar_payload();
  const payload = {
    gold: format_gold(),
    ...data,
  };
  emit_ui('scene', {
    mode: 'subpage',
    subpage: 'ptj',
    title: '领地打工派遣',
    subtitle: `${sidebar.world.dateLabel} ${sidebar.world.periodLabel}`,
  });
  emit_ui('state', { slot: 'sidebar', data: sidebar });
  mark_sidebar_synced();
  // Emit choices LAST so subpageLineWatermark covers classic ptj layout cleanly
  emit_ui('choices', { ptj: payload });
}

function emit_achievement_stage_ui(data = {}) {
  const sidebar = build_sidebar_payload();
  const payload = {
    ...data,
  };
  emit_ui('scene', {
    mode: 'subpage',
    subpage: 'achievement',
    title: '魔王功勋录',
    subtitle: `${sidebar.world.dateLabel} ${sidebar.world.periodLabel}`,
  });
  emit_ui('state', { slot: 'sidebar', data: sidebar });
  mark_sidebar_synced();
  emit_ui('choices', { achievement: payload });
}

function emit_treasury_stage_ui(data = {}) {
  const sidebar = build_sidebar_payload();
  const armoryRaw = data.armory || {};
  const enrichArmoryList = (list, useSiege = false) =>
    Array.isArray(list)
      ? list.map((entry) => {
          if (!entry || typeof entry !== 'object') return entry;
          if (useSiege) {
            const cardImage =
              entry.cardImage || get_siege_card_path(entry.id);
            return cardImage ? { ...entry, cardImage } : entry;
          }
          const icon =
            entry.icon || get_item_icon_path(entry.id, entry.label);
          return icon ? { ...entry, icon } : entry;
        })
      : [];
  const trainItems = Array.isArray(data.trainItems)
    ? data.trainItems.map((it) => {
        if (!it || typeof it !== 'object') return it;
        const icon = it.icon || get_item_icon_path(it.id, it.name);
        return icon ? { ...it, icon } : it;
      })
    : [];
  const payload = {
    gold: format_gold(),
    ...data,
    essenceIcon: data.essenceIcon || NAMED_ICONS.soul_crystal,
    intelIcon: data.intelIcon || NAMED_ICONS.sealed_letter,
    trainItems,
    armory: {
      ...armoryRaw,
      weapons: enrichArmoryList(armoryRaw.weapons, false),
      armors: enrichArmoryList(armoryRaw.armors, false),
      traps: enrichArmoryList(armoryRaw.traps, false),
      siege: enrichArmoryList(armoryRaw.siege, true),
    },
  };
  emit_ui('scene', {
    mode: 'subpage',
    subpage: 'treasury',
    title: '魔城宝库',
    subtitle: `${sidebar.world.dateLabel} ${sidebar.world.periodLabel}`,
  });
  emit_ui('state', { slot: 'sidebar', data: sidebar });
  mark_sidebar_synced();
  emit_ui('choices', { treasury: payload });
}

function emit_dungeon_stage_ui(data = {}) {
  const sidebar = build_sidebar_payload();
  const tabNames = ['陷阱布设', '设施修建', '魔导戒指'];
  const tabLabel = tabNames[Number(data.displayFlag || 0)] || '地下城布防';
  const payload = {
    gold: format_gold(),
    ...data,
  };
  emit_ui('scene', {
    mode: 'subpage',
    subpage: 'dungeon',
    title: '地下城布防总览',
    subtitle: `${tabLabel} / ${sidebar.world.dateLabel} ${sidebar.world.periodLabel}`,
  });
  emit_ui('state', { slot: 'sidebar', data: sidebar });
  mark_sidebar_synced();
  emit_ui('choices', { dungeon: payload });
}

function emit_infrastructure_stage_ui(data = {}) {
  const sidebar = build_sidebar_payload();
  const payload = {
    gold: format_gold(),
    ...data,
  };
  emit_ui('scene', {
    mode: 'subpage',
    subpage: 'infrastructure',
    title: '地下城设施与设备',
    subtitle: `${sidebar.world.dateLabel} ${sidebar.world.periodLabel}`,
  });
  emit_ui('state', { slot: 'sidebar', data: sidebar });
  mark_sidebar_synced();
  emit_ui('choices', { infrastructure: payload });
}

function emit_inner_sanctum_stage_ui(data = {}) {
  const sidebar = build_sidebar_payload();
  const payload = {
    gold: format_gold(),
    ...data,
  };
  emit_ui('scene', {
    mode: 'subpage',
    subpage: 'inner-sanctum',
    title: '审讯与内殿总枢',
    subtitle: `${sidebar.world.dateLabel} ${sidebar.world.periodLabel}`,
  });
  emit_ui('state', { slot: 'sidebar', data: sidebar });
  mark_sidebar_synced();
  emit_ui('choices', { innerSanctum: payload });
}

function emit_title_stage_ui(data = {}) {
  emit_ui('scene', {
    mode: 'subpage',
    subpage: 'title',
    title: data.title || 'era_maou / Redux',
    subtitle: data.versionText ? `Ver ${data.versionText}` : '',
  });
  emit_ui('choices', { title: data });
}

function emit_merit_shop_ui(data = {}) {
  emit_ui('scene', {
    mode: 'subpage',
    subpage: 'shop',
    title: '功勋商店',
    subtitle: '轮回血契与旧日功勋',
  });
  emit_ui('choices', { shop: data });
}

function emit_sovereign_talent_ui(data = {}) {
  const sidebar = build_sidebar_payload();
  const payload = {
    gold: format_gold(),
    ...data,
  };
  emit_ui('scene', {
    mode: 'subpage',
    subpage: 'sovereign-talent',
    title: '魔王霸权天赋树',
    subtitle: `可用霸权点 ${Number(data.available || 0)} 点`,
  });
  emit_ui('state', { slot: 'sidebar', data: sidebar });
  mark_sidebar_synced();
  // Emit choices LAST so subpageLineWatermark covers classic talent rows cleanly
  emit_ui('choices', { sovereignTalent: payload });
}

module.exports = {
  build_chara_detail_ui_payload,
  emit_labo_stage_ui,
  emit_atelier_stage_ui,
  emit_bank_stage_ui,
  emit_ptj_stage_ui,
  emit_quest_stage_ui,
  emit_sovereign_talent_ui,
  emit_achievement_stage_ui,
  emit_treasury_stage_ui,
  emit_dungeon_stage_ui,
  emit_inner_sanctum_stage_ui,
  emit_infrastructure_stage_ui,
  emit_merit_shop_ui,
  emit_title_stage_ui,
  emit_chara_detail_body_end,
  emit_chara_detail_scene,
  emit_chara_detail_ui,
  emit_chara_roster_ui,
  build_invasion_ui_payload,
  emit_invasion_ui,
  emit_live_battle_frame_ui,
  emit_live_battle_scene_ui,
  build_ablup_ui_payload,
  build_battle_hud_payload,
  build_party_battle_hud_payload,
  build_saveload_ui_payload,
  build_shop_stage_payload,
  build_shop_ui_payload,
  emit_shop_stage_ui,
  build_wardrobe_ui_payload,
  emit_ablup_picker_ui,
  emit_ablup_ui,
  emit_generic_subpage_ui,
  emit_story_scene_ui,
  emit_battle_hud_ui,
  emit_party_battle_hud_ui,
  emit_saveload_ui,
  emit_shop_ui,
  emit_wardrobe_ui,
};

require('#/system/event-bus-lite').register_handler(
  'ui:emit_sovereign_talent',
  emit_sovereign_talent_ui,
);
require('#/system/event-bus-lite').register_handler(
  'ui:emit_treasury_stage',
  emit_treasury_stage_ui,
);
require('#/system/event-bus-lite').register_handler(
  'ui:emit_generic_subpage',
  emit_generic_subpage_ui,
);
