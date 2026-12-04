/** 标题和设置页共用的BGM开关、试听与署名页（v0.6.8 支持场景曲库与调教四态曲库分页试听）。 */
const era = require('#/era-electron');
const era_global = require('#/era-utils/era-global');
const music = require('#/page/components/scene-music');
const { TRACKS, TRACK_POOLS } = require('#/page/components/music-tracks');
const { change_screen } = require('#/page/components/screen-change');

const PREVIEWS = [
  ['castle', '标题 / 城堡', 'opening'],
  ['main', '据点主厅', 'main'],
  ['quiet', '安静 / 培养界面', 'quiet'],
  ['dungeon', '地下城', 'dungeon'],
  ['invasion', '人间界侵略', 'invasion'],
  ['battle', '普通战斗', 'battle'],
  ['boss', '首领战', 'boss'],
  ['ending', '叙事 / 结局', 'ending'],
  ['training', '调教/初见阴森', 'training_cold'],
  ['training_sub', '调教/屈服顺从', 'training_sub'],
  ['training_love', '调教/爱慕温存', 'training_love'],
  ['training_lust', '调教/淫乱沉沦', 'training_lust'],
  ['guild', '悬赏看板 / 打工公会', 'guild'],
  ['shop', '暗黑商会 / 魔界银行 / 衣橱', 'shop'],
  ['atelier', '炼金工坊', 'atelier'],
  ['lab', '实验室 / 召唤祭坛', 'lab'],
  ['expedition', '界外远征门', 'expedition'],
  ['execution', '审讯室 / 断罪处刑', 'execution'],
  ['library', '大书库 / 功勋 / 档案', 'library'],
];

async function music_menu() {
  await music.initialize_music();
  const previous = music.capture_music();
  let page = 0; // 0 = 原版经典8组, 1 = v0.6.8扩展场景与调教四态11组
  try {
    for (;;) {
      await change_screen();
      era.setAlign('left');
      era.print('音乐设置与试听');
      era.drawLine();
      era.printButton('游戏场景音乐：' + (music.game_music_enabled() ? '开' : '关'), 0);
      era.printButton('标题音乐：' + (era_global.title_music_enabled === 1 ? '开' : '关'), 1);
      era.printButton(
        page === 0
          ? '切换曲库页：当前【基础场景篇 (1/2)】 → 点击查看【调教四态与魔城功能篇 (2/2)】'
          : '切换曲库页：当前【调教四态与魔城功能篇 (2/2)】 → 点击查看【基础场景篇 (1/2)】',
        2,
      );
      era.print('每组A/B两首，进入场景时随机选择；调教页按目标心境（初见/屈服/爱慕/淫乱）动态切歌。');
      const start = page === 0 ? 0 : 8;
      const end = page === 0 ? 8 : PREVIEWS.length;
      for (let i = start; i < end; i += 1) {
        const [, label, key] = PREVIEWS[i];
        const primary_count = Math.min(2, TRACK_POOLS[key].length);
        for (let version = 0; version < primary_count; version += 1) {
          const track = TRACKS[TRACK_POOLS[key][version]];
          era.printButton(
            label + ' ' + (version === 0 ? 'A' : 'B') + ' — ' + track.title,
            10 + i + version * 30,
          );
        }
      }
      era.drawLine();
      era.print('音楽：魔王魂（森田交一） https://maou.audio/ / PeriTune（ムツキセイ） https://peritune.com/');
      era.print('许可与原曲直链：game/res/sound/MUSIC_CREDITS.txt （缺新曲时运行 node tools/fetch-bgm.cjs 一键拉取）');
      era.printButton('返回', 100);
      const choice = await era.input();
      if (choice === 100) return;
      if (choice === 0) await music.set_game_music_enabled(!music.game_music_enabled());
      else if (choice === 1) await music.set_title_music_enabled(era_global.title_music_enabled !== 1);
      else if (choice === 2) page = page === 0 ? 1 : 0;
      else if (
        (choice >= 10 && choice < 10 + PREVIEWS.length) ||
        (choice >= 40 && choice < 40 + PREVIEWS.length)
      ) {
        const version = choice >= 40 ? 1 : 0;
        const index = choice - (version ? 40 : 10);
        const [scene, , key] = PREVIEWS[index];
        if (music.game_music_enabled()) {
          const ok = music.preview_music(scene, TRACK_POOLS[key][version]);
          if (!ok) {
            era.print('该扩展曲目尚未下载到本地，请先在项目根目录运行 node tools/fetch-bgm.cjs 一键拉取。');
            await era.waitAnyKey();
          }
        } else {
          era.print('游戏场景音乐已关闭。先打开开关即可试听。');
          await era.waitAnyKey();
        }
      }
    }
  } finally {
    music.restore_music(previous);
  }
}
module.exports = { music_menu };
