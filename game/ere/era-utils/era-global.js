/**
 * @file global 表的具名访问器初稿（tools/gen-wrapper.js 自 yml/Global.yml 生成）。
 *
 * 生成区（GENERATED 标记之间）由脚本维护，重生成加 --force；
 * 标记之外是手写区：变量语义补注、业务方法，重新生成不会触碰（#11 决议）。
 * 变量语义与来源写进手写区补注（AGENTS.md「变量语义必须注释」）。
 */

const era = require('#/era-electron');

// GENERATED START —— tools/gen-wrapper.js 自 yml/Global.yml 生成，勿手改；重新生成（--force）只替换本标记之间
const era_global = {
  /**
   * 是否启用标题音乐（global:0）
   * @returns {number}
   */
  get title_music_enabled() {
    return era.get('global:0') || 0;
  },
  /**
   * @param {number} v
   */
  set title_music_enabled(v) {
    era.set('global:0', v);
  },
  /**
   * 标题音乐音量（global:1）
   * @returns {number}
   */
  get title_music_volume() {
    return era.get('global:1') || 0;
  },
  /**
   * @param {number} v
   */
  set title_music_volume(v) {
    era.set('global:1', v);
  },
  /**
   * 音频默认值已落盘（global:2）
   * @returns {number}
   */
  get audio_defaults_seeded() {
    return era.get('global:2') || 0;
  },
  /**
   * @param {number} v
   */
  set audio_defaults_seeded(v) {
    era.set('global:2', v);
  },
  /**
   * 冒险者性别（global:3）
   * @returns {number}
   */
  get adventurer_gender() {
    return era.get('global:3') || 0;
  },
  /**
   * @param {number} v
   */
  set adventurer_gender(v) {
    era.set('global:3', v);
  },
  /**
   * 通信勇者记录（global:100）
   * @returns {string}
   */
  get communication_roster() {
    return era.get('global:100') ?? '';
  },
  /**
   * @param {string} v
   */
  set communication_roster(v) {
    era.set('global:100', v);
  },
  /**
   * 是否启用场景音乐（global:4）
   * @returns {number}
   */
  get scene_music_enabled() {
    return era.get('global:4') || 0;
  },
  /**
   * @param {number} v
   */
  set scene_music_enabled(v) {
    era.set('global:4', v);
  },
  /**
   * 场景音乐偏好已初始化（global:5）
   * @returns {number}
   */
  get scene_music_initialized() {
    return era.get('global:5') || 0;
  },
  /**
   * @param {number} v
   */
  set scene_music_initialized(v) {
    era.set('global:5', v);
  },
  /**
   * 魔玉（global:6）
   * @returns {number}
   */
  get medal() {
    return era.get('global:6') || 0;
  },
  /**
   * @param {number} v
   */
  set medal(v) {
    era.set('global:6', v);
  },
  /**
   * 功勋买断位（global:7）
   * @returns {number}
   */
  get merit_own() {
    return era.get('global:7') || 0;
  },
  /**
   * @param {number} v
   */
  set merit_own(v) {
    era.set('global:7', v);
  },
  /**
   * 商店累计消费（global:8）
   * @returns {number}
   */
  get shop_spend() {
    return era.get('global:8') || 0;
  },
  /**
   * @param {number} v
   */
  set shop_spend(v) {
    era.set('global:8', v);
  },
  /**
   * 界面首访掩码（global:9）
   * @returns {number}
   */
  get first_visit_mask() {
    return era.get('global:9') || 0;
  },
  /**
   * @param {number} v
   */
  set first_visit_mask(v) {
    era.set('global:9', v);
  },
  /**
   * 异界勇者混入概率（global:10，默认 0 关闭）
   * @returns {number}
   */
  get isekai_spawn_rate() {
    return Number(era.get('global:10')) || 0;
  },
  /**
   * @param {number} v
   */
  set isekai_spawn_rate(v) {
    era.set('global:10', Number(v) || 0);
  },
  /**
   * 异界勇者启用包（global:11，逗号分隔 pack_id，旧档缺省或 0 时视为 ''）
   * @returns {string}
   */
  get isekai_enabled_packs() {
    const raw = era.get('global:11');
    return typeof raw === 'string' ? raw : '';
  },
  /**
   * @param {string} v
   */
  set isekai_enabled_packs(v) {
    era.set('global:11', typeof v === 'string' ? v : String(v || ''));
  },
  /**
   * 异界勇者全员处女（global:12）
   * @returns {number}
   */
  get isekai_all_virgin() {
    return era.get('global:12') || 0;
  },
  /**
   * @param {number} v
   */
  set isekai_all_virgin(v) {
    era.set('global:12', v);
  },
  /**
   * 轮播滚动节奏（global:13：0=标准800ms / 1=慢速1500ms / 2=快速350ms / 3=手动逐行）
   * @returns {number}
   */
  get carousel_pace_mode() {
    const v = Number(era.get('global:13') || 0);
    return v >= 0 && v <= 3 ? Math.trunc(v) : 0;
  },
  /**
   * @param {number} v
   */
  set carousel_pace_mode(v) {
    const n = Number(v) || 0;
    era.set('global:13', n >= 0 && n <= 3 ? Math.trunc(n) : 0);
  },
};
// GENERATED END

// —— 手写区（重新生成不会触碰）——
//
// 变量语义补注（语义 + 来源，AGENTS.md「变量语义必须注释」）：
//
//   title_music_enabled     GLOBAL:0   标题音乐开关（1=播，0=不播）。
//   title_music_volume      GLOBAL:1   标题音乐音量（默认 66）。
//   audio_defaults_seeded   GLOBAL:2   音频默认值播种标记。
//   adventurer_gender       GLOBAL:3   冒险者性别限制（-1..4）。
//   scene_music_enabled     GLOBAL:4   场景音乐开关（page/components/scene-music.js）。
//   scene_music_initialized GLOBAL:5   场景音乐偏好初始化标记。
//   medal                   GLOBAL:6   功勋录魔玉余额（system/merit-rules.js）。
//   merit_own               GLOBAL:7   功勋录买断位对象桶（衍生子键 global:merit_own:{key}）。
//   shop_spend              GLOBAL:8   商店累计消费（跨存档/跨周目五级解锁，system/shop-unlock.js）。
//   first_visit_mask        GLOBAL:9   界面首访掩码位图（system/first-visit.js；位 0..12，不可改号）。
//   isekai_spawn_rate       GLOBAL:10  异界勇者混入概率（0/15/30/50/100，默认 0 关闭，chara/chara-isekai.js）。
//   isekai_enabled_packs    GLOBAL:11  异界勇者已启用 IP 包列表（逗号分隔 pack_id，默认空串，chara/chara-isekai.js）。
//   isekai_all_virgin       GLOBAL:12  异界勇者全员处女开关（0=遵从原设共识，1=登场强制处女，chara/chara-isekai.js）。
//   carousel_pace_mode      GLOBAL:13  播报与滚动节奏（0=自动标准800ms / 1=自动慢速1500ms / 2=自动快速350ms / 3=手动逐行，utils/text-style.js）。
//   communication_roster    GLOBAL:100 通信勇者记录（system/cross-save-sharing.js）。
//
// 常见动态/命名全局键登记（不占编号槽，按名存取于 global.sav）：
//   global:merit_own:{key}      功勋买断子键（system/merit-rules.js）
//   global:mon:{idx}            怪物图鉴/召唤跨周目保留位
//   global:crazylord_truly_beaten  狂王彻底讨伐通关记录
//   global:dsc_bonds_last       日常多人羁绊防连续重复键（event/daily-group-bonds.js）
//   global:dsc_theater_last     日常剧场防连续重复键
//   global:saves                存档注释镜像表（system/cross-save / page-save-load）
//
// 持久化：global 表即公共存档 global.sav 的主体，引擎在每次脚本启动前自动
// loadGlobal、在特定存档保存/读取等时机自动 saveGlobal。标题页改完开关后应
// 显式 await era.saveGlobal()（本模块不代劳，保持 setter 纯净）。

/**
 * 一次性播种标题音乐的默认值（issue #69，补 #18 移交的缺口）。
 *
 * 条件：global:2（播种标记）非 1 即播——全新 global.sav 的声明槽位全是 0，
 * 这张票之前生成的旧档无此槽（引擎 loadGlobal 对缺失/为假的声明槽补 0），
 * 两者都落在「未播种」分支。播完置标记并显式 saveGlobal（发行态靠随包
 * global.sav 预置，ere 只能运行时补）。此后用户经设定界面关掉标题音乐，
 * 标记仍为 1，不会被重新覆盖。
 *
 * @returns {Promise<boolean>} 本次是否执行了播种
 */
async function seed_title_music_defaults() {
  if (era_global.audio_defaults_seeded === 1) {
    return false;
  }
  era_global.title_music_enabled = 1;
  era_global.title_music_volume = 66;
  era_global.audio_defaults_seeded = 1;
  await era.saveGlobal();
  return true;
}

/**
 * 切换冒险者性别档位（设置页 [27] 的 -1→0→1→2→3→4→-1 循环）。
 * @returns {number} 切换后的档位
 */
era_global.cycle_adventurer_gender = () => {
  const v = era_global.adventurer_gender;
  const next =
    v === -1 ? 0 : v === 0 ? 1 : v === 1 ? 2 : v === 2 ? 3 : v === 3 ? 4 : -1;
  era_global.adventurer_gender = next;
  return next;
};

era_global.seed_title_music_defaults = seed_title_music_defaults;

module.exports = era_global;
