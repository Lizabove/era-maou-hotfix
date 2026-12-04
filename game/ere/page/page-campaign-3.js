/**
 * @file 战役 3「黄金沙海后宫」：战役 3 的 11 个注册函数（0.5.6 远征猎场扩展）。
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

const NAME_BOLD = '黄金沙海后宫 ';
const NAME_REGULAR = '-HAREM・of・GOLDEN・MIRAGE-';

function campaign_name_3() {
  era.print([
    { content: NAME_BOLD, fontWeight: 'bold' },
    { content: NAME_REGULAR },
  ]);
  return 0;
}
campaign_name_family.register(3, campaign_name_3);

function campaign_exist_3(slot) {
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
    `[第${slot}图|推荐 ${ 'Lv.150' }｜${status_tag}] ${NAME_BOLD}${NAME_REGULAR} （首领：奈菲尔|上位素质：[巨乳][魅惑][擅用舌头][V性向]）`,
    slot,
    {
      title: `战役3（推荐等级 Lv.150|通行咒印：惑控魔印|前置：${get_campaign_realm_req_text(slot)}）：盛产王女/首席舞娘/暗精灵（特产上位素质：[巨乳][魅惑][擅用舌头][V性向]）；每层享3选1深渊赐福，第6层首通生擒【王庭破产出来接私活的「拜金艳舞姬」】「奈菲尔」并获 10,500 G，重复通关可抓获上位素质精锐俘虏！`,
    },
  );
  return 1;
}
campaign_exist_family.register(3, campaign_exist_3);

async function campaign_set_3() {
  era_flag.hero_campaign_active = 3;
  const master = chara_callname(0) || era.get('callname:0:-2') || '魔王';
  const lines = [
    '南方大沙漠深处、黄金沙海后宫。建立在蜃楼绿洲之上的奢靡王室行宫与地下娱乐城',
    '因沙海王庭挥霍无度导致国库亏空，第一王女「奈菲尔」不得不蒙着金丝面纱在绿洲夜宴厅跳艳舞接私活替王室还债',
    '行宫外围笼罩着唯有佩戴【惑控魔印】方能穿行的海市蜃楼迷阵',
    '{master}决定派遣得力眷属潜入这座流淌着蜜酒与金币的绿洲后宫',
    '无论是绿洲金库里的 10,500 G 赌资，还是那位把国库亏空甩锅给魔王的拜金艳后「奈菲尔」，都将尽数归于魔王麾下……',
  ].map((s) => s.replace(/\{master\}/g, master));
  for (const line of lines) {
    await with_style('narrative', async () => {
      era.print(line);
      await era.waitAnyKey();
    });
  }
  return 1;
}
campaign_set_family.register(3, campaign_set_3);

function campaign_room_3(floor) {
  return floor > 3 ? 502 : 0;
}
campaign_room_family.register(3, campaign_room_3);

function campaign_room_extra_3(floor) {
  let extra = 0;
  if (floor > 4) extra += 1;
  if (floor > 5) extra += 2;
  return extra;
}
campaign_room_extra_family.register(3, campaign_room_extra_3);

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

function campaign_trap_3(trap_num) {
  return TRAP_ID_BY_NUM.get(trap_num) ?? 0;
}
campaign_trap_family.register(3, campaign_trap_3);

const RING_BY_FLOOR = new Map([[3, 313], [4, 314], [5, 319]]);

function campaign_equip_select_3(floor) {
  return RING_BY_FLOOR.get(floor) ?? 0;
}
campaign_equip_select_family.register(3, campaign_equip_select_3);

const MONSTER_IDS_BY_FLOOR = new Map([[1, [600, 601, 602]], [2, [601, 602, 603]], [3, [603, 604, 605]], [4, [604, 605, 606]], [5, [606, 607, 608]], [6, [607, 608, 609]]]);

function campaign_monster_list_3(floor, rand = default_rand) {
  const dice = rand(3);
  const ids = MONSTER_IDS_BY_FLOOR.get(floor);
  return ids ? ids[dice] : 0;
}
campaign_monster_list_family.register(3, campaign_monster_list_3);

function campaign_quest_3() {
  return 1;
}
campaign_quest_family.register(3, campaign_quest_3);

const STORY_LINES_BY_PROGRESS = [
  [
    '远征奴隶穿过灼热的风沙与蜃楼结界，踏入了铺满波斯织毯的绿洲外宫',
    '喷泉池中流淌着冰镇的葡萄美酒，身着薄纱的异国舞娘们正赤足在金砖地面上练习舞步',
    '腰间的金铃随着纤腰摆动发出清脆的声响，空气中弥漫着昂贵的龙涎香与玫瑰气息',
    '{master}麾下的远征队悄无声息地混入侍女队伍，向内宫进发',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第二层是镶嵌着万枚金叶的玫瑰香氛大浴池',
    '几名皮肤白皙的落难公爵千金与丰满的暗精灵贵妇正在侍女的服侍下涂抹香膏',
    '她们一边慵懒地享乐，一边炫耀着各自随身携带的巨额私房嫁妆',
    '奴隶记下了后宫内院的巡防路线，顺手收走了更衣室里的黄金通行令牌',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第三层是守卫森严的地下黄金回廊与珍宝阁',
    '一箱箱闪烁着耀眼光芒的金币，王冠与宝石堆积如山，足够买下数座人类城池',
    '{master}麾下的远征队迅速击败了看守宝库的弯刀卫兵，在金库大门上烙下了魔王军的空间传送坐标',
    '只需彻底击溃顶层的后宫之主，这里的万贯家财便可直接传送回魔王城！',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第四层是彻夜狂欢的丝绸夜宴厅',
    '数十名绝色歌姬与舞娘在灯火下曼舞，宾客与卫兵们早已醉得东倒西歪',
    '奴隶在夜宴的酒坛中撒入了魔界催眠散，整座宴会厅很快倒成一片',
    '唯有几位身份尊贵的王室千金被奴隶顺手锁进了偏殿，等待战后一并接收',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第五层是通往黄金天幕寝殿的空中花园',
    '精锐的沙海皇家女近卫试图结阵阻拦，却在{master}麾下的远征队凌厉的攻势下节节败退、薄甲碎裂',
    '花园尽头的黄金大门缓缓开启，馥郁的异域奇香与清脆的金铃声扑面而来',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '抵达第六层黄金天幕寝殿。金发侧马尾、褐色健康肌肤配翠绿桃花眼的【拜金艳舞姬 / 奈菲尔】正斜倚在宝石软榻之上',
    '华丽的金丝面纱下是一张艳光四射的娇颜，匀称丰满的褐色娇躯仅由几缕金链与轻纱半遮半掩',
    '「大胆狂徒，不买VIP前排票就敢擅闯妾身的黄金寝殿？近卫何在，把她的钱袋和人一起留下！」',
    '夺取黄金沙海金库与第一王女奈菲尔的最终一战正式打响！',
    '水晶球映出的报告到这就结束了。',
  ],
];

async function campaign_story_3() {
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
campaign_story_family.register(3, campaign_story_3);

const ENDING_LINES = [
  '「慢、慢着！妾身可是沙海王室的第一王女奈菲尔！只要魔王城包吃包住还给零花钱……妾身跟你们走就是了嘛！」',
  '随着最后一名皇家护卫倒下，褐色肌肤的拜金艳舞姬奈菲尔被您的奴隶轻而易举地按倒在柔软的黄金软榻上',
  '听说魔王城的金库比早已破产的沙海王庭阔绰十倍后，这位王女殿下的抵抗顿时变成了半推半就的妩媚娇嗔',
  '黄金回廊的传送阵轰然启动，10,500 G 绿洲赏金连同她随身携带的 5,500 G 私人珠宝箱与奈菲尔本人一并被送进了{master}的地牢……',
];

async function campaign_ending_3() {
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
  await reward_and_capture_campaign_boss(3);
  return 1;
}
campaign_ending_family.register(3, campaign_ending_3);

module.exports = {
  campaign_name_3,
  campaign_exist_3,
  campaign_set_3,
  campaign_room_3,
  campaign_room_extra_3,
  campaign_trap_3,
  campaign_equip_select_3,
  campaign_monster_list_3,
  campaign_quest_3,
  campaign_story_3,
  campaign_ending_3,
};
