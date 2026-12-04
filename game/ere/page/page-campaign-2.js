/**
 * @file 战役 2「银翼修道院」：战役 2 的 11 个注册函数（0.5.6 远征猎场扩展）。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const {
  campaign_name_family,
  campaign_exist_family,
  campaign_set_family,
  reward_and_capture_campaign_boss,
} = require('#/page/page-campaign');
const { campaign_equip_select_family } = require('#/system/equip/equip-select');
const {
  campaign_room_family,
  campaign_quest_family,
  campaign_story_family,
  campaign_ending_family,
} = require('#/dungeon/dungeon');
const { campaign_room_extra_family } = require('#/dungeon/dungeon-room');
const { campaign_trap_family } = require('#/dungeon/dungeon-trap');
const { campaign_monster_list_family } = require('#/dungeon/dungeon-battle');
const { chara_callname } = require('#/utils/callname-utils');
const { with_style } = require('#/utils/text-style');

function default_rand(n) {
  return Math.floor(Math.random() * n);
}

const NAME_BOLD = '银翼修道院 ';
const NAME_REGULAR = '-ABBEY・of・SILVER・WINGS-';

function campaign_name_2() {
  era.print([
    { content: NAME_BOLD, fontWeight: 'bold' },
    { content: NAME_REGULAR },
  ]);
  return 0;
}
campaign_name_family.register(2, campaign_name_2);

function campaign_exist_2(slot) {
  const {
    is_campaign_cleared,
    is_campaign_unlocked,
    get_campaign_realm_req_text,
  } = require('#/system/campaign-roguelike');
  const cleared = is_campaign_cleared(slot);
  const unlocked = is_campaign_unlocked(slot);
  const status_tag = cleared
    ? '★已通关'
    : unlocked
      ? '✦可挑战'
      : get_campaign_realm_req_text(slot);
  era.printButton(
    `[第${slot}图|推荐 ${ 'Lv.100' }｜${status_tag}] ${NAME_BOLD}${NAME_REGULAR} （首领：克拉拉|上位素质：[处女][献身的][容易陷落][治愈]）`,
    slot,
    {
      title: `战役2（推荐等级 Lv.100|通行咒印：破誓圣印|前置：${get_campaign_realm_req_text(slot)}）：盛产圣女/修女/天使族（特产上位素质：[处女][献身的][容易陷落][治愈]）；每层享3选1深渊赐福，第6层首通生擒【架空老院长的「腹黑账房」代理修女长】「克拉拉」并获 8,000 G，重复通关可抓获上位素质精锐俘虏！`,
    },
  );
  return 1;
}
campaign_exist_family.register(2, campaign_exist_2);

async function campaign_set_2() {
  era_flag.hero_campaign_active = 2;
  const master = chara_callname(0) || era.get('callname:0:-2') || '魔王';
  const lines = [
    '极北圣山之巅、银翼修道院。表面清苦守戒、实则暗流涌动的教廷北方圣域',
    '{master}通过水晶球捕捉到了修道院地窖深处隐秘的金库魔力波动',
    '年纪轻轻便架空老院长的代理修女长「克拉拉」，表面向各路领主哭穷化缘，背地里却在地窖酿私酒、放高利贷敛财',
    '由于护院圣结界排斥一切魔族大军，唯有身负【破誓圣印】的眷属奴隶能够悄然潜入其中',
    '一旦攻破这座修道院，无论是她秘藏的 8,000 G 圣遗物金库还是那位精于算计的腹黑代理修女长，都将成为{master}囊中的战利品……',
  ].map((s) => s.replace(/\{master\}/g, master));
  for (const line of lines) {
    await with_style('narrative', async () => {
      era.print(line);
      await era.waitAnyKey();
    });
  }
  return 1;
}
campaign_set_family.register(2, campaign_set_2);

function campaign_room_2(floor) {
  return floor > 3 ? 502 : 0;
}
campaign_room_family.register(2, campaign_room_2);

function campaign_room_extra_2(floor) {
  let extra = 0;
  if (floor > 4) extra += 1;
  if (floor > 5) extra += 2;
  return extra;
}
campaign_room_extra_family.register(2, campaign_room_extra_2);

const TRAP_ID_BY_NUM = new Map([
  [301, 60],
  [302, 60],
  [303, 82],
  [304, 82],
  [305, 78],
  [312, 72],
  [313, 72],
  [314, 84],
  [315, 84],
  [323, 76],
  [324, 65],
  [325, 65],
]);

function campaign_trap_2(trap_num) {
  return TRAP_ID_BY_NUM.get(trap_num) ?? 0;
}
campaign_trap_family.register(2, campaign_trap_2);

const RING_BY_FLOOR = new Map([[3, 313], [4, 314], [5, 319]]);

function campaign_equip_select_2(floor) {
  return RING_BY_FLOOR.get(floor) ?? 0;
}
campaign_equip_select_family.register(2, campaign_equip_select_2);

const MONSTER_IDS_BY_FLOOR = new Map([[1, [600, 601, 602]], [2, [601, 602, 603]], [3, [603, 604, 605]], [4, [604, 605, 606]], [5, [606, 607, 608]], [6, [607, 608, 609]]]);

function campaign_monster_list_2(floor, rand = default_rand) {
  const dice = rand(3);
  const ids = MONSTER_IDS_BY_FLOOR.get(floor);
  return ids ? ids[dice] : 0;
}
campaign_monster_list_family.register(2, campaign_monster_list_2);

function campaign_quest_2() {
  return 1;
}
campaign_quest_family.register(2, campaign_quest_2);

const STORY_LINES_BY_PROGRESS = [
  [
    '远征奴隶披着纯白修女袍穿过了暴风雪中的修道院外门',
    '晨钟回荡在大理石回廊间，成群银发与金发的年轻修女正排成整齐的队列诵念戒律',
    '她们对潜入身旁的魔王眷属毫无察觉，眼神清澈却又透着长年禁欲的紧绷',
    '{master}麾下的远征队微微一笑，顺着回廊向内院深处走去',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第二层是修道院的忏悔室与见习圣骑士驻地',
    '隔着雕花木格，能够听见年轻的女圣骑士们红着耳根向神官倾诉夜里做过的羞耻春梦',
    '奴隶趁着换岗的间隙，将刻有魔界暗示术式的书签夹进了她们的祈祷福音书中',
    '几个读到书签的见习修女顿时呼吸急促，双腿发软地扶住了墙壁',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第三层是雾气氤氲的净身圣泉大浴场',
    '数十名卸下修女服的候补圣女正在温热的泉水中洗礼，雪白的肌肤在圣光下泛着晶莹的光泽',
    '{master}麾下的远征队悄然将一整瓶浓缩魔界媚香倾入圣泉的源头出水口',
    '淡淡的粉色雾气迅速弥漫开来，浴池中的修女们浑然不觉地吸入魔香，脸颊渐渐染上醉人的绯红',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第四层是修道院的禁书库与戒律堂',
    '原本负责巡逻的冷酷女异端审判官，此刻也因圣泉水汽的蔓延而额角渗汗、握剑的手微微颤抖',
    '奴隶轻巧地将落单的审判官击晕制服，并在护院结界的副核心上刻下了逆转魔纹',
    '整座银翼修道院的圣光屏障开始转化为诱发本能的暗色波纹',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第五层内院与地下账房已经陷入了彻底的混乱之中',
    '平日里端庄圣洁的修女们衣衫不整地倚靠在廊柱旁，连看守秘密酒窖的修女卫队也纷纷缴械瘫软',
    '顺着暗门阶梯向下，修道院真正的核心——堆满金条与高利贷账本的院长密室已然敞开',
    '通往最高处大圣坛与秘密金库的通道再无阻碍',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '抵达第六层纯白大圣坛。栗发束发、生着一对精明狐狸金眸的【代理修女长 / 克拉拉】正一手捧着金算盘、一手举起圣杖立于祭坛之前',
    '眼看秘密金库即将失守，这位平时笑眯眯哭穷的腹黑账房修女长终于露出了气急败坏的真容',
    '「居、居然摸到了人家的私人小金库……！护院圣骑士听令，哪怕拼上性命也要保住本院的善款账册！」',
    '夺取银翼修道院与代理修女长克拉拉的最终决战一触即发！',
    '水晶球映出的报告到这就结束了。',
  ],
];

async function campaign_story_2() {
  const master = chara_callname(0) || era.get('callname:0:-2') || '魔王';
  const lines = STORY_LINES_BY_PROGRESS[era_flag.campaign_story_progress];
  if (lines) {
    await with_style('narrative', async () => {
      for (const line of lines) {
        era.print(line.replace(/\{master\}/g, master));
        await era.waitAnyKey();
      }
    });
  }
  return 1;
}
campaign_story_family.register(2, campaign_story_2);

const ENDING_LINES = [
  '「等、等一下！有话好商量嘛！修道院地窖里的私房钱可以分你一半……呜啊，别扯人家的修女袍呀！」',
  '随着圣杖与金算盘脱手坠地，护院结界彻底崩碎，浓郁的魔界气息瞬间灌满了整座大圣坛',
  '刚才还在讨价还价的腹黑代理修女长克拉拉被逼退到祭坛角落，狐狸眼里满是算盘落空的羞愤与慌乱',
  '{master}的远征奴隶上前一步，用刻满封魔咒文的锁链熟练地束缚住克拉拉的手腕，并将修道院金库的 8,000 G 教廷资金与她随身藏匿的 6,800 G 假账私房钱一锅端走！',
  '这位架空老院长的腹黑账房修女长，连同满载的战利品一并被押往了魔王城的地牢……',
];

async function campaign_ending_2() {
  const master = chara_callname(0) || era.get('callname:0:-2') || '魔王';
  await with_style('narrative', async () => {
    for (const line of ENDING_LINES) {
      era.print(line.replace(/\{master\}/g, master));
      await era.waitAnyKey();
    }
    era.print('');
    await era.waitAnyKey();
    era.print('水晶球映出的报告到这就结束了。');
    await era.waitAnyKey();
    era.print([
      { content: NAME_BOLD, fontWeight: 'bold' },
      { content: `${NAME_REGULAR}（攻略完成）` },
    ]);
    await era.waitAnyKey();
  });
  await reward_and_capture_campaign_boss(2);
  return 1;
}
campaign_ending_family.register(2, campaign_ending_2);

module.exports = {
  campaign_name_2,
  campaign_exist_2,
  campaign_set_2,
  campaign_room_2,
  campaign_room_extra_2,
  campaign_trap_2,
  campaign_equip_select_2,
  campaign_monster_list_2,
  campaign_quest_2,
  campaign_story_2,
  campaign_ending_2,
};
