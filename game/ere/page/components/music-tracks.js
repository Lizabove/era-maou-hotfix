/**
 * @file 魔王魂（森田交一）+ PeriTune（ムツキセイ）开源配乐清单（CC BY 4.0）。
 * 原曲链接、SHA-256 与许可见 res/sound/MUSIC_CREDITS.txt 与 tools/fetch-bgm.cjs。
 */
const TRACKS = Object.freeze({
  // ── 原版 16 首（魔王魂）+ 3 首内置经典曲目 ──
  opening: { resource: 'BGM_OPENING', title: 'ファンタジー06 / 新世界へ' },
  quiet: { resource: 'BGM_QUIET', title: 'ファンタジー07 / 深層で見た太陽' },
  invasion: { resource: 'BGM_INVASION', title: 'ファンタジー08 / 旅路の音' },
  dungeon: { resource: 'BGM_DUNGEON', title: 'ファンタジー09 / 闇に眠る場所' },
  main: { resource: 'BGM_MAIN', title: 'ファンタジー10 / ひとときの休息' },
  battle: { resource: 'BGM_BATTLE', title: 'ファンタジー12 / 戦術的構想' },
  ending: { resource: 'BGM_ENDING', title: 'ファンタジー13 / 新たな大地' },
  boss: { resource: 'BGM_BOSS', title: 'ファンタジー15 / 駆け抜ける戦場の嵐' },
  opening_alt: { resource: 'BGM_OPENING_ALT', title: 'オーケストラ15' },
  quiet_alt: { resource: 'BGM_QUIET_ALT', title: 'ヒーリング17 / 人魚の目覚め' },
  invasion_alt: { resource: 'BGM_INVASION_ALT', title: 'ファンタジー01 / Vast world' },
  dungeon_alt: { resource: 'BGM_DUNGEON_ALT', title: 'ダンジョン16' },
  main_alt: { resource: 'BGM_MAIN_ALT', title: 'ファンタジー05 / Peaceful Place' },
  battle_alt: { resource: 'BGM_BATTLE_ALT', title: 'ファンタジー03 / 戦いのアーチ' },
  ending_alt: { resource: 'BGM_ENDING_ALT', title: 'ファンタジー14 / やすらぎの丘' },
  boss_alt: { resource: 'BGM_BOSS_ALT', title: 'ファンタジー11 / bravery heart' },

  // ── v0.6.8 新增：调教四态心境曲库（PeriTune CC BY 4.0） ──
  training_cold: { resource: 'BGM_TRAIN_COLD', title: 'Creep / 不穏なクラシカル' },
  training_cold_alt: { resource: 'BGM_TRAIN_COLD_ALT', title: 'Echoed_Art / 幽閉のピアノ' },
  training_sub: { resource: 'BGM_TRAIN_SUB', title: 'Grief2 (Musicbox) / 屈服のオルゴール' },
  training_sub_alt: { resource: 'BGM_TRAIN_SUB_ALT', title: 'Dark_Moon / 切ないクラシカル' },
  training_love: { resource: 'BGM_TRAIN_LOVE', title: 'Tender_Gaze / 慈愛の眼差し' },
  training_love_alt: { resource: 'BGM_TRAIN_LOVE_ALT', title: 'Recollection / 優しい記憶のピアノ' },
  training_lust: { resource: 'BGM_TRAIN_LUST', title: 'Obsession / 狂おしき耽美ワルツ' },
  training_lust_alt: { resource: 'BGM_TRAIN_LUST_ALT', title: 'Nook_Nights / 妖艶なる夜の囁き' },

  // ── v0.6.8 新增：魔王城主界面机能专曲（PeriTune + 盘活原盘内置曲） ──
  guild: { resource: 'BGM_GUILD', title: 'Backstreet_Swing / 魔界ギルドの喧騒' },
  guild_alt: { resource: '据点2.mp3', title: 'Stronghold II / 魔城の賑わい' },
  shop: { resource: 'BGM_SHOP', title: 'Gilded_Bazaar / 黄金商会の秘宝' },
  shop_alt: { resource: 'BGM_SHOP_ALT', title: 'Clay_and_Spice / 異界の市場' },
  atelier: { resource: 'BGM_ATELIER', title: 'Gentle_Brew / 魔導錬金の釜' },
  atelier_alt: { resource: 'BGM_ATELIER_ALT', title: 'Cackle_Cauldro / 秘薬の調合陣' },
  lab: { resource: 'BGM_LAB', title: 'Cryptic_Canvas / 禁忌の実験室' },
  lab_alt: { resource: 'BGM_LAB_ALT', title: 'Foreboding / 深淵の魔導儀式' },
  expedition: { resource: 'BGM_EXPEDITION', title: 'Dual_Illusions / 界外への遠征門' },
  expedition_alt: { resource: 'BGM_EXPEDITION_ALT', title: 'Black_Crystal / 次元裂隙の探索' },
  execution: { resource: 'BGM_EXECUTION', title: 'Midnight_Masquerade / 断罪の仮面舞踏会' },
  execution_alt: { resource: 'BGM_EXECUTION_ALT', title: 'Crimson_Moon / 漆黒の処刑台' },
  library: { resource: '大书库.mp3', title: 'Great Library / 魔王城大書庫' },
  library_alt: { resource: 'BGM_LIBRARY_ALT', title: 'Cerebral_Maze / 知識の迷宮' },
});

const SCENE_TRACK = Object.freeze({
  title: 'opening',
  castle: 'opening',
  main: 'main',
  character: 'library',
  library: 'library',
  quest: 'guild',
  guild: 'guild',
  bank: 'shop',
  shop: 'shop',
  atelier: 'atelier',
  lab: 'lab',
  summon: 'lab',
  training: 'training_cold',
  training_sub: 'training_sub',
  training_love: 'training_love',
  training_lust: 'training_lust',
  play_bath: 'training_love',
  play_outdoor: 'training_lust',
  play_arena: 'execution',
  harem: 'training_love',
  interrogate: 'execution',
  execution: 'execution',
  quiet: 'quiet',
  dungeon: 'dungeon',
  defeat: 'dungeon',
  invasion: 'invasion',
  expedition: 'expedition',
  battle: 'battle',
  boss: 'boss',
  story: 'ending',
  ending: 'ending',
});

/**
 * 每组曲池前两首为正式 A/B 曲（供试听与随机抽签）；
 * 若新增曲目尚未经 tools/fetch-bgm.cjs 拉取，自动无缝兜底到第 3/4 首内置曲目。
 */
const TRACK_POOLS = Object.freeze({
  opening: Object.freeze(['opening', 'opening_alt']),
  quiet: Object.freeze(['quiet', 'quiet_alt']),
  invasion: Object.freeze(['invasion', 'invasion_alt']),
  dungeon: Object.freeze(['dungeon', 'dungeon_alt']),
  main: Object.freeze(['main', 'main_alt']),
  battle: Object.freeze(['battle', 'battle_alt']),
  ending: Object.freeze(['ending', 'ending_alt']),
  boss: Object.freeze(['boss', 'boss_alt']),
  training_cold: Object.freeze(['training_cold', 'training_cold_alt', 'dungeon', 'dungeon_alt']),
  training_sub: Object.freeze(['training_sub', 'training_sub_alt', 'quiet', 'quiet_alt']),
  training_love: Object.freeze(['training_love', 'training_love_alt', 'quiet_alt', 'ending_alt']),
  training_lust: Object.freeze(['training_lust', 'training_lust_alt', 'quiet', 'dungeon_alt']),
  guild: Object.freeze(['guild', 'guild_alt', 'main', 'main_alt']),
  shop: Object.freeze(['shop', 'shop_alt', 'main', 'main_alt']),
  atelier: Object.freeze(['atelier', 'atelier_alt', 'quiet_alt', 'main_alt']),
  lab: Object.freeze(['lab', 'lab_alt', 'dungeon', 'dungeon_alt']),
  expedition: Object.freeze(['expedition', 'expedition_alt', 'invasion', 'invasion_alt']),
  execution: Object.freeze(['execution', 'execution_alt', 'dungeon', 'boss_alt']),
  library: Object.freeze(['library', 'library_alt', 'quiet', 'quiet_alt']),
});

// 试听页的固定顺序：[场景、显示名、曲池]。前 8 组在第一页，序号决定 A/B 快捷键。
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

module.exports = { TRACKS, SCENE_TRACK, TRACK_POOLS, PREVIEWS };
