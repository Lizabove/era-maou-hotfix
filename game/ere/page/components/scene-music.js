/**
 * 每次进入场景等概率选择 A/B 主曲之一；同屏重绘、开关音乐不重新抽签。
 * 若扩展曲目尚未经 tools/fetch-bgm.cjs 下载，自动无缝回退同池内置曲目。
 * 战斗作用域和试听恢复原先选中的曲目，普通菜单返回视为重新进入。
 * global:4/5沿用游戏音乐开关/初始化标记；标题沿用global:0。
 */
const era = require('#/era-electron');
const era_global = require('#/era-utils/era-global');
const { TRACKS, SCENE_TRACK, TRACK_POOLS } = require('#/page/components/music-tracks');
const { log_caught_error } = require('#/utils/safe-catch');
const PRIORITY = {
  title: 0,
  main: 0,
  character: 10,
  library: 10,
  quest: 10,
  guild: 10,
  bank: 10,
  shop: 10,
  castle: 10,
  quiet: 10,
  atelier: 15,
  training: 15,
  training_sub: 15,
  training_love: 15,
  training_lust: 15,
  play_bath: 16,
  play_outdoor: 16,
  play_arena: 16,
  harem: 20,
  lab: 20,
  summon: 20,
  dungeon: 20,
  invasion: 20,
  expedition: 25,
  interrogate: 25,
  execution: 30,
  story: 30,
  battle: 50,
  boss: 60,
  ending: 70,
  defeat: 70,
};
const make_visit = (scene, key) => ({ scene, key, strict: key !== undefined, failed: false });
let base_visit = make_visit('main');
let playing_track;
const overrides = [];

function active_visit() {
  let visit = base_visit;
  for (const token of overrides) {
    if ((PRIORITY[token.visit.scene] || 0) >= (PRIORITY[visit.scene] || 0)) visit = token.visit;
  }
  return visit;
}
function game_music_enabled() {
  return (era.get('global:5') || 0) !== 1 || (era.get('global:4') || 0) === 1;
}

function stop_music(reset_selection = true) {
  if (playing_track !== undefined) {
    try { era.stopMusic(); } catch (_) {
      /* 音频错误不影响业务流程。 */
      log_caught_error('page/components/scene-music:stop_music', _);
    }
  }
  playing_track = undefined;
  if (reset_selection) { const visit = active_visit(); visit.key = undefined; visit.failed = false; visit.strict = false; }
}
function sync_music() {
  const visit = active_visit();
  const enabled = visit.scene === 'title' ? era_global.title_music_enabled === 1 : game_music_enabled();
  const pool = TRACK_POOLS[SCENE_TRACK[visit.scene]];
  if (!enabled || !pool || visit.failed) { stop_music(false); return false; }
  const primary_len = Math.min(2, pool.length);
  const chosen = visit.key || pool[Math.floor(Math.random() * primary_len)];
  const candidates = visit.strict ? [chosen] : [chosen, ...pool.filter(key => key !== chosen)];
  for (const key of candidates) {
    const track = TRACKS[key];
    if (!track) continue;
    if (playing_track === track.resource) { visit.key = key; return true; }
    let started = false;
    try {
      // 不使用引擎无法随stopMusic取消的fade计时器。
      started = era.playMusic(track.resource, { loop: true, fade: false }) === true;
    } catch (_) {
      /* 缺资源时试同组另一首；不捕获游戏动作。 */
      log_caught_error('page/components/scene-music:sync_music', _);
    }
    if (started) { visit.key = key; playing_track = track.resource; return true; }
  }
  visit.failed = true; stop_music(false); return false;
}
function set_music(scene) {
  if (base_visit.scene !== scene) base_visit = make_visit(scene);
  return sync_music();
}
function preview_music(scene, key) {
  const pool = TRACK_POOLS[SCENE_TRACK[scene]];
  if (!pool || !pool.includes(key)) throw new Error('Invalid music preview');
  base_visit = make_visit(scene, key);
  return sync_music();
}
function capture_music() { return base_visit; }
function restore_music(snapshot) { base_visit = snapshot; return sync_music(); }
async function set_game_music_enabled(enabled) {
  era.set('global:4', enabled ? 1 : 0); era.set('global:5', 1);
  if (enabled) active_visit().failed = false;
  sync_music(); await era.saveGlobal();
}
async function set_title_music_enabled(enabled) {
  era_global.title_music_enabled = enabled ? 1 : 0;
  if (enabled) active_visit().failed = false;
  sync_music(); await era.saveGlobal();
}
async function initialize_music() {
  if ((era.get('global:5') || 0) === 1) return false;
  era.set('global:4', 1); era.set('global:5', 1);
  await era.saveGlobal(); return true;
}
async function with_music(scene, action) {
  const previous = base_visit;
  const active = active_visit();
  // 背景层和战斗入口重复声明同一场景时共用一次抽签。
  const token = { visit: active.scene === scene ? active : make_visit(scene) };
  overrides.push(token); sync_music();
  try { return await action(); }
  finally {
    overrides.splice(overrides.indexOf(token), 1);
    base_visit = scene === 'battle' || scene === 'boss' ? previous : make_visit(previous.scene);
    sync_music();
  }
}
module.exports = {
  initialize_music, game_music_enabled, set_game_music_enabled, set_title_music_enabled,
  set_music, stop_music, with_music, preview_music, capture_music, restore_music,
  get_music_scene: () => base_visit.scene,
  get_playing_track: () => playing_track,
};
