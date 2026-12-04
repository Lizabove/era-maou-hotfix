/**
 * @file 战役 4「星辉魔导塔」：战役 4 的 11 个注册函数（0.5.6 远征猎场扩展）。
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

const NAME_BOLD = '星辉魔导塔 ';
const NAME_REGULAR = '-TOWER・of・STARLIGHT・ARCANA-';

function campaign_name_4() {
  era.print([
    { content: NAME_BOLD, fontWeight: 'bold' },
    { content: NAME_REGULAR },
  ]);
  return 0;
}
campaign_name_family.register(4, campaign_name_4);

function campaign_exist_4(slot) {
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
    `[第${slot}图|推荐 ${ 'Lv.200' }｜${status_tag}] ${NAME_BOLD}${NAME_REGULAR} （首领：薇薇安|上位素质：[快速学习][魔术][魔法耐性]）`,
    slot,
    {
      title: `战役4（推荐等级 Lv.200|通行咒印：奥术秘印|前置：${get_campaign_realm_req_text(slot)}）：盛产魔导首席/炼金术士/高等精灵（特产上位素质：[快速学习][魔术][魔法耐性]）；每层享3选1深渊赐福，第6层首通生擒【把自己改造成魔导人偶的「社恐宅女塔主」】「薇薇安」并获 13,000 G，重复通关可抓获上位素质精锐俘虏！`,
    },
  );
  return 1;
}
campaign_exist_family.register(4, campaign_exist_4);

async function campaign_set_4() {
  era_flag.hero_campaign_active = 4;
  const master = chara_callname(0) || era.get('callname:0:-2') || '魔王';
  const lines = [
    '悬浮于魔力灵脉之上的最高奥术学府、星辉魔导塔',
    '现任塔主「薇薇安」因极度社恐讨厌出门应酬，干脆闭门不出将自身肉体改造成了「痛觉与快感神经放大三倍」的活体霍姆克鲁斯魔导人偶',
    '由于整座高塔被星辉奥术矩阵笼罩，唯有铭刻【奥术秘印】的眷属方能逆向潜入传送阵',
    '{master}透过水晶球注视着塔顶实验室里那位顶着黑眼圈熬夜研究禁术的银发宅女塔主',
    '当她引以为傲的人偶魔力回路被切断电源并改写为支配魔纹时，必定会展现出最有趣的反差表情吧……',
  ].map((s) => s.replace(/\{master\}/g, master));
  for (const line of lines) {
    await with_style('narrative', async () => {
      era.print(line);
      await era.waitAnyKey();
    });
  }
  return 1;
}
campaign_set_family.register(4, campaign_set_4);

function campaign_room_4(floor) {
  return floor > 3 ? 502 : 0;
}
campaign_room_family.register(4, campaign_room_4);

function campaign_room_extra_4(floor) {
  let extra = 0;
  if (floor > 4) extra += 1;
  if (floor > 5) extra += 2;
  return extra;
}
campaign_room_extra_family.register(4, campaign_room_extra_4);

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

function campaign_trap_4(trap_num) {
  return TRAP_ID_BY_NUM.get(trap_num) ?? 0;
}
campaign_trap_family.register(4, campaign_trap_4);

const RING_BY_FLOOR = new Map([[3, 313], [4, 314], [5, 319]]);

function campaign_equip_select_4(floor) {
  return RING_BY_FLOOR.get(floor) ?? 0;
}
campaign_equip_select_family.register(4, campaign_equip_select_4);

const MONSTER_IDS_BY_FLOOR = new Map([[1, [600, 601, 602]], [2, [601, 602, 603]], [3, [603, 604, 605]], [4, [604, 605, 606]], [5, [606, 607, 608]], [6, [607, 608, 609]]]);

function campaign_monster_list_4(floor, rand = default_rand) {
  const dice = rand(3);
  const ids = MONSTER_IDS_BY_FLOOR.get(floor);
  return ids ? ids[dice] : 0;
}
campaign_monster_list_family.register(4, campaign_monster_list_4);

function campaign_quest_4() {
  return 1;
}
campaign_quest_family.register(4, campaign_quest_4);

const STORY_LINES_BY_PROGRESS = [
  [
    '远征奴隶借由【奥术秘印】骗过底层传送阵的识别，悄然踏入了星辉魔导塔第一层讲堂',
    '身穿修身魔导学院制服的少女学徒们正抱着厚重的魔导书匆匆走过，丝毫没发现侵入者的气息',
    '她们言谈间满是对世俗武夫与魔族的轻蔑，浑然不知灭顶之灾已经降临',
    '{master}麾下的远征队沿着螺旋浮空阶梯稳步向上推进',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第二层是昼夜运转的炼金术实验工坊',
    '几名年轻的女炼金术士正聚精会神地提纯高浓度魔力药剂，空气中飘散着奇异的甜香',
    '奴隶趁其不备将魔界催情草的粉末混入了通风管道的炼金蒸汽之中',
    '工坊内的女学徒们很快面红耳赤地解开了领口，原本严谨的实验记录写得歪歪扭扭',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第三层是收藏着无数禁忌典籍的星象大图书馆',
    '梳着一丝不苟姬发式的高等精灵图书管理员与禁书抄写员，正借助放大水晶研读古籍',
    '奴隶在图书馆核心的共鸣水晶上刻下魔王的精气印记，令所有查阅魔导书的少女脑海中直接回荡起靡靡低语',
    '几名优等生羞愤地捂住发烫的耳朵，却怎么也切断不了魔力的共鸣',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第四层是负责为整座高塔供能的奥术灵脉中枢',
    '高阶宫廷女魔导师们试图吟唱防御咒文，却发现体内的魔力回路只要一运转就会化作酥麻的快感流遍全身',
    '{master}麾下的远征队趁机击破中枢守卫，将整座星辉魔导塔的法阵彻底逆转为魔界支配大阵！',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第五层是唯有学院首席与导师方能踏足的冥想回廊',
    '平日里冷若冰霜的魔导高材生们此刻在逆转法阵的侵蚀下软倒在地，华丽的丝绒法袍凌乱不堪',
    '通往顶层炼金人偶实验室的浮空升降梯已经解锁，万年留级的死宅塔主就在上方',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '抵达第六层顶峰/星辉人偶工坊。银发姬发式、半睁着紫色死鱼眼的娇小塔主【社恐宅女塔主 / 薇薇安】正裹着宽大法袍悬浮在魔导维持舱中央',
    '被打断熬夜实验的银发人偶少女烦躁地抓了抓头发，连接在她娇小身躯上的数十根魔力导管随之亮起刺目的奥术雷光',
    '「呜哇……不请自来的现充入侵者最讨厌了！别逼本塔主启动自研的最高阶广域歼灭术式啊！」',
    '攻略星辉魔导塔与宅女塔主薇薇安的最终决战正式开启！',
    '水晶球映出的报告到这就结束了。',
  ],
];

async function campaign_story_4() {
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
campaign_story_family.register(4, campaign_story_4);

const ENDING_LINES = [
  '「呜啊啊……主供能法阵断电了……人偶躯体的三倍感官神经怎么开始自己乱跳了……别、别戳本塔主的充电接口呀……！」',
  '伴随着魔力导管纷纷崩断，把自己改造成活体霍姆克鲁斯的银发宅女塔主薇薇安浑身酥麻地瘫软在法阵中央',
  '刚才还靠着浮空法阵逞强的娇小塔主，断电后就像只受惊的猫咪一样缩成一团，紫色死鱼眼里泛起了羞耻的泪光',
  '{master}的远征奴隶将她从法阵里一把拎起扣上封魔颈环，并将魔导塔金库中的 13,000 G 研究经费与 5,000 G 炼金私房钱尽数打包！',
  '这位把自己改造成高感魔导人偶的社恐宅女塔主，如今作为最棒的战利品被押送进了魔王城地牢……',
];

async function campaign_ending_4() {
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
  await reward_and_capture_campaign_boss(4);
  return 1;
}
campaign_ending_family.register(4, campaign_ending_4);

module.exports = {
  campaign_name_4,
  campaign_exist_4,
  campaign_set_4,
  campaign_room_4,
  campaign_room_extra_4,
  campaign_trap_4,
  campaign_equip_select_4,
  campaign_monster_list_4,
  campaign_quest_4,
  campaign_story_4,
  campaign_ending_4,
};
