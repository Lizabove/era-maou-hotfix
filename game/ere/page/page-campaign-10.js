/**
 * @file 战役 10「星界英灵殿」：战役 10 的 11 个注册函数（0.6.2 远征猎场终极扩展）。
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

const NAME_BOLD = '星界英灵殿 ';
const NAME_REGULAR = '-PANTHEON・of・ASTRAL・LEGENDS-';

function campaign_name_10() {
  era.print([
    { content: NAME_BOLD, fontWeight: 'bold' },
    { content: NAME_REGULAR },
  ]);
  return 0;
}
campaign_name_family.register(10, campaign_name_10);

function campaign_exist_10(slot) {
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
    `[第${slot}图|推荐 ${ 'Lv.500' }｜${status_tag}] ${NAME_BOLD}${NAME_REGULAR} （首领：阿斯托莉亚|上位素质：[全套传奇上位素质礼包]）`,
    slot,
    {
      title: `战役10（推荐等级 Lv.500|通行咒印：星界传奇印|前置：${get_campaign_realm_req_text(slot)}）：盛产传奇半神/纯血魔族/堕天使（特产上位素质：[全套传奇上位素质礼包]）；每层享3选1深渊赐福，第6层首通生擒【守望空殿千年的「星界半神女武神」】「阿斯托莉亚」并获 32,000 G，重复通关可抓获上位素质精锐俘虏！`,
    },
  );
  return 1;
}
campaign_exist_family.register(10, campaign_exist_10);

async function campaign_set_10() {
  era_flag.hero_campaign_active = 10;
  const master = chara_callname(0) || era.get('callname:0:-2') || '魔王';
  const lines = [
    '无垠星界位面最深处、星界英灵殿。超越凡间时间与空间的传奇半神与至高奥术师殿堂',
    '诸神黄昏落幕之后，最后一位星界半神女武神「阿斯托莉亚」独自在空旷的黄金神殿中守望了整整一千年',
    '借助铭刻着位面真名的【星界传奇印】，{master}麾下最精锐的远征军跨越银色虚空，向这座终极圣殿发起了远征',
    '{master}透过水晶球俯瞰着璀璨星海中央那位暗金星辉长发，璀璨金瞳的孤高女武神',
    '无论是圣库中 32,000 G 的星界神藏，还是亲手打碎「阿斯托莉亚」千年孤寂并将她加冕于魔王后宫之巅，都将成就诸界至高的霸业……',
  ].map((s) => s.replace(/\{master\}/g, master));
  for (const line of lines) {
    await with_style('narrative', async () => {
      era.print(line);
      await era.waitAnyKey();
    });
  }
  return 1;
}
campaign_set_family.register(10, campaign_set_10);

function campaign_room_10(floor) {
  return floor > 3 ? 502 : 0;
}
campaign_room_family.register(10, campaign_room_10);

function campaign_room_extra_10(floor) {
  let extra = 0;
  if (floor > 4) extra += 1;
  if (floor > 5) extra += 2;
  return extra;
}
campaign_room_extra_family.register(10, campaign_room_extra_10);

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

function campaign_trap_10(trap_num) {
  return TRAP_ID_BY_NUM.get(trap_num) ?? 0;
}
campaign_trap_family.register(10, campaign_trap_10);

const RING_BY_FLOOR = new Map([
  [3, 313],
  [4, 314],
  [5, 319],
]);

function campaign_equip_select_10(floor) {
  return RING_BY_FLOOR.get(floor) ?? 0;
}
campaign_equip_select_family.register(10, campaign_equip_select_10);

const MONSTER_IDS_BY_FLOOR = new Map([
  [1, [600, 601, 602]],
  [2, [601, 602, 603]],
  [3, [603, 604, 605]],
  [4, [604, 605, 606]],
  [5, [606, 607, 608]],
  [6, [607, 608, 609]],
]);

function campaign_monster_list_10(floor, rand = default_rand) {
  const dice = rand(3);
  const ids = MONSTER_IDS_BY_FLOOR.get(floor);
  return ids ? ids[dice] : 0;
}
campaign_monster_list_family.register(10, campaign_monster_list_10);

function campaign_quest_10() {
  return 1;
}
campaign_quest_family.register(10, campaign_quest_10);

const STORY_LINES_BY_PROGRESS = [
  [
    '远征奴隶凭借【星界传奇印】撕开银色虚空的位面裂隙，踏入了星界英灵殿第一层星海港湾',
    '悬浮于虚空中的星辰长廊上，身披精金战甲与星辰法袍的传奇女统领们正巡视着诸界投影',
    '{master}麾下的远征队收敛气息，沿着流淌星屑的虹光阶梯向神殿核心稳步推进',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第二层是铭刻着诸界英雄史诗的万界碑林与半神长廊',
    '汇聚于此的高阶奥术师与堕天使女武神们，无一不是兼具倾城美貌与巅峰实力的位面宠儿',
    '奴隶将魔王的本源支配魔力注入万界石碑底座，令整座长廊的法则引力开始悄然偏转',
    '凡是靠近石碑的女强者，体内潜藏的【吸精体质】与【发情体质】都在法则层面被强制唤醒',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第三层是超越凡间时间流速的星界秘宝圣库',
    '无数位面进贡的传奇金币，神器与宝石在虚空宝库中闪烁着炫目的光辉',
    '{master}麾下的远征队击败镇守圣库的构装守卫，将通往魔王城金库的永久空间坐标烙印在圣库中央',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第四层是执掌整座英灵殿法则的星辰命匣中枢',
    '试图结阵抵抗的半神级女魔导师们惊讶地发现，她们的灵魂波长一旦触及支配法则，全身敏感带与子宫就会爆发出灭顶般的快感',
    '奴隶一举攻克命匣中枢，将魔王的至高王权彻底覆写于星界英灵殿的法则之上！',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第五层英灵内殿已经化作了诸界绝色强者的臣服之庭',
    '平日里高高在上的传奇女将与半神贵女们衣衫凌乱地跪伏在星光回廊间，双眸水润地等待着新主人的裁决',
    '通往顶层永恒星冕神座的璀璨星门轰然洞开',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '抵达第六层永恒星冕/至高神座。暗金星辉长卷发、璀璨金瞳的【星界半神女武神 / 阿斯托莉亚】正手握弑神长枪端坐于空旷千年的星空王座之巅',
    '高挑丰满（172cm/F杯）的半神之躯披挂着华美的女武神礼装，举手投足间引动着毁天灭地的星界雷霆',
    '「本座在此独守空殿千年，终于等来了能够踏破九大位面的霸主……来吧，用你们的全力向本座证明，魔王城配得上星界女武神的臣服！」',
    '赌上诸界至高霸权的终极传奇决战正式打响！',
    '水晶球映出的报告到这就结束了。',
  ],
];

async function campaign_story_10() {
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
campaign_story_family.register(10, campaign_story_10);

const ENDING_LINES = [
  '「这股直击灵魂与神格深处的支配权能……原来如此，长达千年的孤寂守望，终于在今天迎来终结了吗……嗯啊啊……！」',
  '随着弑神长枪与星冕光轮化作漫天光雨碎裂，守望空殿千年的半神女武神阿斯托莉亚浑身微颤着从星空王座上滑落下来',
  '那双璀璨威严的金色神瞳此刻泛起如释重负的柔光与微红羞意，完美无瑕的半神之躯在全套上位素质的共鸣下彻底向霸主敞开',
  '{master}的远征奴隶恭敬而笃定地为阿斯托莉亚扣上魔王专属的支配颈环，并将星界圣库中整整 32,000 G 的传奇神藏与 9,000 G 神裔嫁妆尽数传送回城！',
  '这位集齐【谜之魅力】【吸精体质】【子宫性感】【发情体质】与【倾城】的星界半神女武神「阿斯托莉亚」，正式成为了魔王城后宫王冠上最璀璨的明珠……',
];

async function campaign_ending_10() {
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
  await reward_and_capture_campaign_boss(10);
  return 1;
}
campaign_ending_family.register(10, campaign_ending_10);

module.exports = {
  campaign_name_10,
  campaign_exist_10,
  campaign_set_10,
  campaign_room_10,
  campaign_room_extra_10,
  campaign_trap_10,
  campaign_equip_select_10,
  campaign_monster_list_10,
  campaign_quest_10,
  campaign_story_10,
  campaign_ending_10,
};
