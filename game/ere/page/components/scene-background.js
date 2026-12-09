/**
 * @file P0 氛围底图的统一入口（v0.6.8 全主界面机能入口与调教四态心境底图扩充版）。
 *
 * 背景只承担气氛，不承载规则信息；资源关闭或图片缺失时自动退回备选图或纯黑界面。
 * 所有图片注册在 res/background/background.csv，由 EraElectron setBack
 * 缩放至窗口大小。with_scene 用于战斗或子屏临时覆盖场景，结束后恢复原背景。
 */

const era = require('#/era-electron');
const { set_music, with_music } = require('#/page/components/scene-music');

const SCENE = Object.freeze({
  TITLE: 'title',
  MAIN: 'main',
  TRAINING: 'training',
  TRAINING_SUB: 'training_sub',
  TRAINING_LOVE: 'training_love',
  TRAINING_LUST: 'training_lust',
  PLAY_BATH: 'play_bath',
  PLAY_OUTDOOR: 'play_outdoor',
  PLAY_ARENA: 'play_arena',
  BATTLE: 'battle',
  CASTLE: 'castle',
  DUNGEON: 'dungeon',
  QUEST: 'quest',
  BANK: 'bank',
  GUILD: 'guild',
  SHOP: 'shop',
  ATELIER: 'atelier',
  LAB: 'lab',
  SUMMON: 'summon',
  INVASION: 'invasion',
  EXPEDITION: 'expedition',
  INTERROGATE: 'interrogate',
  HAREM: 'harem',
  LIBRARY: 'library',
});

const SCENE_CONFIG = Object.freeze({
  [SCENE.TITLE]: { image: 'BG_CASTLE', opacity: 0.38 },
  [SCENE.MAIN]: { image: 'BG_MAIN', opacity: 0.42 },
  [SCENE.TRAINING]: { image: 'BG_TRAINING', opacity: 0.38 },
  [SCENE.TRAINING_SUB]: { image: 'BG_TRAINING', opacity: 0.36 },
  [SCENE.TRAINING_LOVE]: {
    image: 'BG_TRAINING_LOVE',
    fallback: 'BG_TRAINING',
    opacity: 0.4,
  },
  [SCENE.TRAINING_LUST]: {
    image: 'BG_TRAINING_LUST',
    fallback: 'BG_TRAINING',
    opacity: 0.4,
  },
  [SCENE.PLAY_BATH]: {
    image: 'BG_PLAY_BATH',
    fallback: 'BG_TRAINING',
    opacity: 0.44,
  },
  [SCENE.PLAY_OUTDOOR]: {
    image: 'BG_PLAY_OUTDOOR',
    fallback: 'BG_TRAINING',
    opacity: 0.44,
  },
  [SCENE.PLAY_ARENA]: {
    image: 'BG_PLAY_ARENA',
    fallback: 'BG_TRAINING',
    opacity: 0.44,
  },
  [SCENE.BATTLE]: { image: 'BG_BATTLE', opacity: 0.4 },
  [SCENE.CASTLE]: { image: 'BG_CASTLE', opacity: 0.38 },
  [SCENE.DUNGEON]: { image: 'BG_DUNGEON', opacity: 0.38 },
  [SCENE.QUEST]: { image: 'BG_QUEST', fallback: 'BG_MAIN', opacity: 0.4 },
  [SCENE.BANK]: { image: 'BG_BANK', fallback: 'BG_MAIN', opacity: 0.4 },
  [SCENE.GUILD]: { image: 'BG_GUILD', fallback: 'BG_MAIN', opacity: 0.4 },
  [SCENE.SHOP]: { image: 'BG_SHOP', fallback: 'BG_MAIN', opacity: 0.4 },
  [SCENE.ATELIER]: { image: 'BG_ATELIER', fallback: 'BG_CASTLE', opacity: 0.4 },
  [SCENE.LAB]: { image: 'BG_LAB', fallback: 'BG_DUNGEON', opacity: 0.4 },
  [SCENE.SUMMON]: { image: 'BG_SUMMON', fallback: 'BG_CASTLE', opacity: 0.4 },
  [SCENE.INVASION]: {
    image: 'BG_INVASION',
    fallback: 'BG_CASTLE',
    opacity: 0.4,
  },
  [SCENE.EXPEDITION]: {
    image: 'BG_EXPEDITION',
    fallback: 'BG_DUNGEON',
    opacity: 0.4,
  },
  [SCENE.INTERROGATE]: {
    image: 'BG_INTERROGATE',
    fallback: 'BG_DUNGEON',
    opacity: 0.4,
  },
  [SCENE.HAREM]: { image: 'BG_HAREM', fallback: 'BG_CASTLE', opacity: 0.4 },
  [SCENE.LIBRARY]: { image: 'BG_LIBRARY', fallback: 'BG_CASTLE', opacity: 0.4 },
});

let current_scene;

/**
 * 解析当前场景可用的底图资源名（若新图尚未拷入则平滑退回 fallback 原图）
 * @param {{image: string, fallback?: string}|undefined} config
 * @returns {string|undefined}
 */
function resolve_image_key(config) {
  if (!config) return undefined;
  if (era.checkImage(config.image)) return config.image;
  if (config.fallback && era.checkImage(config.fallback)) {
    return config.fallback;
  }
  return undefined;
}

/**
 * 根据调教目标当前的心境与陷落状态，返回对应的调教子场景（联动底图与四态BGM）：
 *   1. 淫乱/沉沦期 (TRAINING_LUST)：持有【淫乱(76)】、【淫魔(160)】、【梦魔(211)】或高欲情无反抗
 *   2. 爱慕/相爱期 (TRAINING_LOVE)：持有【爱慕(85)】、【正妻(3000)】、好感 >= 1500，或正宫/子嗣高好感
 *   3. 屈服/顺从期 (TRAINING_SUB)：屈服刻印 >= 2、顺从 Lv >= 3 或契约魔物随从
 *   4. 初见/抗拒期 (TRAINING)：初见未陷落或反抗中
 *
 * @param {number} target 调教目标角色 ID
 * @returns {string}
 */
function resolve_training_scene(target) {
  if (!target || target <= 0) return SCENE.TRAINING;
  // 最高优先级：特殊 PLAY 真换房间底图（高于原四态心境底图；退出后自动回落原心境）
  if (era.get(`tequip:${target}:55`)) return SCENE.PLAY_ARENA;
  if (era.get(`tequip:${target}:58`)) return SCENE.PLAY_BATH;
  if (era.get(`tequip:${target}:54`)) return SCENE.PLAY_OUTDOOR;

  const reb = era.get(`mark:${target}:3`) || 0;
  const lust_talent =
    (era.get(`talent:${target}:76`) || 0) === 1 ||
    (era.get(`talent:${target}:204`) || 0) === 1;
  const lust_palam =
    reb === 0 &&
    (era.get(`palam:${target}:5`) || 0) >= 10000 &&
    (era.get(`abl:${target}:10`) || 0) + (era.get(`abl:${target}:11`) || 0) >= 8;
  if (lust_talent || lust_palam) {
    return SCENE.TRAINING_LUST;
  }

  const love_talent =
    (era.get(`talent:${target}:85`) || 0) === 1 ||
    (era.get(`cflag:${target}:601`) || 0) === 901;
  const fav = era.get(`cflag:${target}:2`) || 0;
  const is_inner =
    target === 37 || (era.get(`ex_talent:${target}:2`) || 0) > 0;
  if (love_talent || (reb === 0 && (fav >= 1500 || (is_inner && fav >= 500)))) {
    return SCENE.TRAINING_LOVE;
  }

  const sub_mark = era.get(`mark:${target}:2`) || 0;
  const obey = era.get(`abl:${target}:10`) || 0;
  const is_monster = (era.get(`cflag:${target}:9200`) || 0) === 1;
  if (reb === 0 && (sub_mark >= 2 || obey >= 3 || is_monster)) {
    return SCENE.TRAINING_SUB;
  }

  return SCENE.TRAINING;
}

/**
 * 切换气氛底图；资源不可用时清空背景，保持原来的纯文本退化路径。
 * @param {string} scene SCENE 中的场景名
 * @returns {boolean} 是否成功显示背景
 */
function set_scene(scene) {
  set_music(scene);
  const config = SCENE_CONFIG[scene];
  current_scene = config ? scene : undefined;
  const img = resolve_image_key(config);
  if (!config || !img) {
    era.setBack();
    return false;
  }
  era.setBack(img, {
    fit: 'cover',
    opacity: config.opacity,
    position: 'center',
  });
  return true;
}

function clear_scene() {
  set_music(undefined);
  current_scene = undefined;
  era.setBack();
}

/**
 * 恢复当前场景底图，供**临时接管 setBack** 的组件退出时使用（立绘等）。
 *
 * 与 set_scene 的差别：不重设音乐、不改 current_scene —— 它只把 setBack
 * 那一层还回去。没有当前场景时清空背景（回到纯黑退化路径）。
 *
 * @returns {boolean} 是否成功显示背景
 */
function restore_scene() {
  if (current_scene) {
    const config = SCENE_CONFIG[current_scene];
    const img = resolve_image_key(config);
    if (config && img) {
      era.setBack(img, {
        fit: 'cover',
        opacity: config.opacity,
        position: 'center',
      });
      return true;
    }
  }
  era.setBack();
  return false;
}

/**
 * 临时切换场景，并在同步/异步任务结束后恢复原场景。
 * @template T
 * @param {string} scene
 * @param {() => Promise<T>|T} action
 * @returns {Promise<T>}
 */
async function with_scene(scene, action) {
  const previous = current_scene;
  return await with_music(scene, async () => {
    set_scene(scene);
    try {
      return await action();
    } finally {
      if (previous) set_scene(previous);
      else clear_scene();
    }
  });
}

module.exports = {
  SCENE,
  clear_scene,
  resolve_training_scene,
  restore_scene,
  set_scene,
  with_scene,
};
