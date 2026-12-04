/**
 * @file 战役 5「古树圣所」：战役 5 的 11 个注册函数（0.6.2 远征猎场扩展）。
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

const NAME_BOLD = '古树圣所 ';
const NAME_REGULAR = '-SANCTUARY・of・ELDERWOOD-';

function campaign_name_5() {
  era.print([
    { content: NAME_BOLD, fontWeight: 'bold' },
    { content: NAME_REGULAR },
  ]);
  return 0;
}
campaign_name_family.register(5, campaign_name_5);

function campaign_exist_5(slot) {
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
    `[第${slot}图|推荐 ${ 'Lv.250' }｜${status_tag}] ${NAME_BOLD}${NAME_REGULAR} （首领：椿|上位素质：[母乳体质][乳房敏感][发情体质][淫乳]）`,
    slot,
    {
      title: `战役5（推荐等级 Lv.250|通行咒印：林地秘印|前置：${get_campaign_realm_req_text(slot)}）：盛产木精灵射手/德鲁伊/古树圣女（特产上位素质：[母乳体质][乳房敏感][发情体质][淫乳]）；每层享3选1深渊赐福，第6层首通生擒【冬眠刚醒就被迫营业的「树精大德鲁伊」】「椿」并获 15,000 G，重复通关可抓获上位素质精锐俘虏！`,
    },
  );
  return 1;
}
campaign_exist_family.register(5, campaign_exist_5);

async function campaign_set_5() {
  era_flag.hero_campaign_active = 5;
  const master = chara_callname(0) || era.get('callname:0:-2') || '魔王';
  const lines = [
    '至高森林最深处、古树圣所。依托远古生命母树与银月圣泉建立的精灵与德鲁伊秘境',
    '镇守圣所的树精大德鲁伊「椿」与古树共生三百年，体魄丰腴傲人（G杯），浑身散发着甜润的树汁奶香，平时最喜欢在树洞里冬眠打盹与侍弄珍奇花草',
    '由于母树结界排斥一切外来军团，唯有铭刻【林地秘印】的眷属奴隶能够循着林间灵脉悄然潜入',
    '{master}透过水晶球俯瞰着被月井水雾笼罩的树冠圣殿',
    '只要将魔界催情花粉混入生命月井，那位冬眠刚醒的大德鲁伊「椿」连同整座圣所都将成为孕育魔界甘露的极品苗床……',
  ].map((s) => s.replace(/\{master\}/g, master));
  for (const line of lines) {
    await with_style('narrative', async () => {
      era.print(line);
      await era.waitAnyKey();
    });
  }
  return 1;
}
campaign_set_family.register(5, campaign_set_5);

function campaign_room_5(floor) {
  return floor > 3 ? 502 : 0;
}
campaign_room_family.register(5, campaign_room_5);

function campaign_room_extra_5(floor) {
  let extra = 0;
  if (floor > 4) extra += 1;
  if (floor > 5) extra += 2;
  return extra;
}
campaign_room_extra_family.register(5, campaign_room_extra_5);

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

function campaign_trap_5(trap_num) {
  return TRAP_ID_BY_NUM.get(trap_num) ?? 0;
}
campaign_trap_family.register(5, campaign_trap_5);

const RING_BY_FLOOR = new Map([
  [3, 313],
  [4, 314],
  [5, 319],
]);

function campaign_equip_select_5(floor) {
  return RING_BY_FLOOR.get(floor) ?? 0;
}
campaign_equip_select_family.register(5, campaign_equip_select_5);

const MONSTER_IDS_BY_FLOOR = new Map([
  [1, [600, 601, 602]],
  [2, [601, 602, 603]],
  [3, [603, 604, 605]],
  [4, [604, 605, 606]],
  [5, [606, 607, 608]],
  [6, [607, 608, 609]],
]);

function campaign_monster_list_5(floor, rand = default_rand) {
  const dice = rand(3);
  const ids = MONSTER_IDS_BY_FLOOR.get(floor);
  return ids ? ids[dice] : 0;
}
campaign_monster_list_family.register(5, campaign_monster_list_5);

function campaign_quest_5() {
  return 1;
}
campaign_quest_family.register(5, campaign_quest_5);

const STORY_LINES_BY_PROGRESS = [
  [
    '远征奴隶凭借【林地秘印】穿过至高森林外围的迷雾帷幕，悄无声息地踏上了盘根错节的树冠栈道',
    '身姿矫健的木精灵秘术射手与巡林客正在林间巡弋，翡翠色的长发在月光下泛着微光',
    '她们对伪装成自然气息的魔王眷属毫无戒备，任由侵入者深入古树腹地',
    '{master}麾下的远征队顺着流淌灵泉的藤蔓长廊稳步向前推进',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第二层是德鲁伊结社照料的灵药温室与育苗庭院',
    '年轻的女守林人与采药人正在采集生命古树滴落的甘露，空气中弥漫着浓郁的草木芬芳',
    '奴隶趁着夜色将魔界催情兰的孢子混入了灌溉整座圣所的灵泉水道之中',
    '饮下泉水的精灵少女们很快双颊绯红，胸口莫名发胀发热，连拉弓的手指都开始微微颤抖',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第三层是环绕古树主干的月影回廊与驯兽猎场',
    '原本由魔物使与德鲁伊驯养的森林魔兽，在吸入魔化花粉后纷纷陷入躁动的发情期',
    '几名试图安抚魔兽的精灵游侠反被扑倒在柔软的苔藓地上，狩衣凌乱、娇喘连连',
    '{master}麾下的远征队趁乱穿过回廊，顺手收缴了哨所储藏的精灵秘银与金币',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第四层是汇聚森林灵脉的生命月井祭坛',
    '高阶自然女祭司们正试图净化水体，却因体内充沛的生命力与魔界花粉剧烈共鸣而当场催发出滚烫的母乳',
    '看着洁白祭袍胸前洇开的大片湿痕，纯洁的精灵祭司们羞愤欲绝、战意全失',
    '奴隶果断出手击晕祭司，在月井核心刻下了逆转灵脉的魔王支配印记！',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第五层古树内殿已经彻底化作了流淌蜜露与乳香的温柔乡',
    '平日里孤高冷傲的高等精灵与守林人们软倒在藤蔓花床间，顺从地任由魔力改造着她们的体质',
    '通往顶层母树树洞寝宫的翡翠藤梯缓缓垂落，刚刚被吵醒的树精大德鲁伊就在上方',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '抵达第六层母树核心/翡翠藤床。翠绿长卷发、琥珀金垂眼的丰腴美人【树精大德鲁伊 / 椿】正揉着惺忪的睡眼从藤蔓摇篮中坐起身来',
    '这位冬眠刚醒就被迫营业的大德鲁伊虽然说话慢吞吞的，但在瞧见侵入者身上携带的魔界植物孢子时，琥珀色的眼眸顿时亮了起来',
    '「呼啊……明明还没到立春呢……不过你身上带着很罕见的魔界植物种子呢，留下来给妾身当花肥好不好呀～？」',
    '夺取古树圣所与树精大德鲁伊椿的最终决战正式打响！',
    '水晶球映出的报告到这就结束了。',
  ],
];

async function campaign_story_5() {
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
campaign_story_family.register(5, campaign_story_5);

const ENDING_LINES = [
  '「嗯啊……魔界的花粉居然这么霸道……妾身胸口的树汁蜜乳都要止不住溢出来了啦……！」',
  '随着护身荆棘被彻底击碎，逆流的月井魔力涌入树精大德鲁伊椿丰腴的G杯娇躯，浓郁的奶香与花香瞬间弥漫整座树洞',
  '原本就犯困的椿无力地软倒在翡翠藤蔓摇篮里，温和的琥珀金眼眸中满是迷乱与顺从的水雾',
  '{master}的远征奴隶索性连人带藤蔓摇篮一起用封魔藤缚紧，并将古树秘库中积攒的 15,000 G 精灵贡金与 5,500 G 灵药嫁妆尽数打包！',
  '这位兼具【母乳体质】与【发情体质】的树精大德鲁伊「椿」，迷迷糊糊地被抬进了魔王城地牢……',
];

async function campaign_ending_5() {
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
  await reward_and_capture_campaign_boss(5);
  return 1;
}
campaign_ending_family.register(5, campaign_ending_5);

module.exports = {
  campaign_name_5,
  campaign_exist_5,
  campaign_set_5,
  campaign_room_5,
  campaign_room_extra_5,
  campaign_trap_5,
  campaign_equip_select_5,
  campaign_monster_list_5,
  campaign_quest_5,
  campaign_story_5,
  campaign_ending_5,
};
