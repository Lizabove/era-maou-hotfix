/**
 * @file 战役 6「塞壬珊瑚殿」：战役 6 的 11 个注册函数（0.6.2 远征猎场扩展）。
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

const NAME_BOLD = '塞壬珊瑚殿 ';
const NAME_REGULAR = '-PALACE・of・SIREN・REEF-';

function campaign_name_6() {
  era.print([
    { content: NAME_BOLD, fontWeight: 'bold' },
    { content: NAME_REGULAR },
  ]);
  return 0;
}
campaign_name_family.register(6, campaign_name_6);

function campaign_exist_6(slot) {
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
    `[第${slot}图|推荐 ${ 'Lv.300' }｜${status_tag}] ${NAME_BOLD}${NAME_REGULAR} （首领：梅露辛|上位素质：[擅用舌头][容易湿][吸精体质][歌姫]）`,
    slot,
    {
      title: `战役6（推荐等级 Lv.300|通行咒印：深海潮印|前置：${get_campaign_realm_req_text(slot)}）：盛产塞壬歌姬/风暴牧师/海盗千金（特产上位素质：[擅用舌头][容易湿][吸精体质][歌姫]）；每层享3选1深渊赐福，第6层首通生擒【靠海豚音炸鱼的「偶像病塞壬歌姬」】「梅露辛」并获 17,500 G，重复通关可抓获上位素质精锐俘虏！`,
    },
  );
  return 1;
}
campaign_exist_family.register(6, campaign_exist_6);

async function campaign_set_6() {
  era_flag.hero_campaign_active = 6;
  const master = chara_callname(0) || era.get('callname:0:-2') || '魔王';
  const lines = [
    '剑湾风暴海沟之下、塞壬珊瑚殿。由避水结界与发光珊瑚筑起的海底歌剧院与潮汐神殿',
    '统领珊瑚殿的头牌塞壬歌姬「梅露辛」患有重度偶像病，虽然一飙高音就会变成物理炸鱼的海豚音，却依然坚信全大陆都是她的狂热歌迷',
    '唯有铭刻【深海潮印】的眷属奴隶能够无视深海重压与海流漩涡，潜入这座流光溢彩的水晶回音殿',
    '{master}在水晶球前饶有兴致地注视着海底歌剧院的闪亮舞台',
    '把这位自诩深海第一偶像的塞壬歌姬「梅露辛」连同 17,500 G 门票金库一起绑回魔王城开私人演唱会，想必一定趣味盎然吧……',
  ].map((s) => s.replace(/\{master\}/g, master));
  for (const line of lines) {
    await with_style('narrative', async () => {
      era.print(line);
      await era.waitAnyKey();
    });
  }
  return 1;
}
campaign_set_family.register(6, campaign_set_6);

function campaign_room_6(floor) {
  return floor > 3 ? 502 : 0;
}
campaign_room_family.register(6, campaign_room_6);

function campaign_room_extra_6(floor) {
  let extra = 0;
  if (floor > 4) extra += 1;
  if (floor > 5) extra += 2;
  return extra;
}
campaign_room_extra_family.register(6, campaign_room_extra_6);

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

function campaign_trap_6(trap_num) {
  return TRAP_ID_BY_NUM.get(trap_num) ?? 0;
}
campaign_trap_family.register(6, campaign_trap_6);

const RING_BY_FLOOR = new Map([
  [3, 313],
  [4, 314],
  [5, 319],
]);

function campaign_equip_select_6(floor) {
  return RING_BY_FLOOR.get(floor) ?? 0;
}
campaign_equip_select_family.register(6, campaign_equip_select_6);

const MONSTER_IDS_BY_FLOOR = new Map([
  [1, [600, 601, 602]],
  [2, [601, 602, 603]],
  [3, [603, 604, 605]],
  [4, [604, 605, 606]],
  [5, [606, 607, 608]],
  [6, [607, 608, 609]],
]);

function campaign_monster_list_6(floor, rand = default_rand) {
  const dice = rand(3);
  const ids = MONSTER_IDS_BY_FLOOR.get(floor);
  return ids ? ids[dice] : 0;
}
campaign_monster_list_family.register(6, campaign_monster_list_6);

function campaign_quest_6() {
  return 1;
}
campaign_quest_family.register(6, campaign_quest_6);

const STORY_LINES_BY_PROGRESS = [
  [
    '远征奴隶借由【深海潮印】分开湍急的海底暗流，悄然踏入了遍布沉船遗物的珊瑚外殿',
    '身穿轻薄纱衣的唱诗班歌女与佩着弯刀的海盗千金正在珠光长廊间巡视，丝毫未觉侵入者的到来',
    '穹顶之外是深邃幽蓝的剑湾海沟，殿内却温暖湿润如仲夏之夜',
    '{master}麾下的远征队循着悠扬的歌声向珊瑚殿深处潜行',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第二层是扩音海螺环绕的珍珠歌厅与排练水榭',
    '数十名年轻貌美的歌姬与吟游诗人正在练习惑控水手的咏叹调，朱唇微启、舌尖灵动',
    '奴隶潜入回音槽后方，将刻有魔界暗示音波的魔晶石嵌入了主共鸣海螺之中',
    '随着共鸣声波扩散，歌厅内的少女们只觉喉咙干渴发烫，原本清亮的歌声渐渐染上了引人遐思的娇媚鼻音',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第三层是引海底火山地热汇成的温水海泉浴场',
    '卸下武装的风暴女牧师与首席舞娘们正在飘满海兰花瓣的温泉中沐浴，湿透的肌肤在夜明珠下白得晃眼',
    '{master}麾下的远征队将浓缩的淫魔潮汐露滴入泉眼，令池水化作催发极度敏感与湿润的媚汤',
    '浴池中的美人们很快浑身酥软地倚在珊瑚礁石旁，连抬起手指的力气都快要失去',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第四层是镇守珊瑚殿中枢的风暴祭坛与海神柱廊',
    '察觉异样的风暴女祭司们试图吟唱寒冰与雷霆神术，却发现只要一张口吟唱，舌尖与小腹就会涌起难以忍受的吸吮渴求',
    '奴隶趁势突破柱廊防线，将整座塞壬珊瑚殿的避水大阵彻底改写为魔界支配结界！',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第五层是堆满历代沉船黄金与巡演门票收入的沉船金窖',
    '奴隶在堆积如山的财宝箱上布好空间传送阵，沿途偶遇的伴舞歌姬与女海盗早已在魔音与热泉的双重侵蚀下跪地臣服',
    '通往顶层潮汐主舞台的巨型珠贝大门缓缓开启',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '抵达第六层潮汐王座/水晶主舞台。水蓝双马尾、闪亮蓝眸的【偶像病塞壬歌姬 / 梅露辛】正握着海螺麦克风站在聚光贝壳中央摆出偶像招牌姿势',
    '看到一路打进内殿的魔王军远征奴隶，这位重度偶像病的塞壬歌姬居然以为是没买到票硬闯后台的狂热粉丝团',
    '「哼哼～就算你们是为了抢人家的前排握手券才打进来的，没买应援棒的坏粉丝也得先听完人家全力全开的深海海豚音独唱才行☆！」',
    '征服塞壬珊瑚殿与偶像歌姬梅露辛的最终决战正式打响！',
    '水晶球映出的报告到这就结束了。',
  ],
];

async function campaign_story_6() {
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
campaign_story_family.register(6, campaign_story_6);

const ENDING_LINES = [
  '「呀啊啊……海豚音飙太高把避水结界震裂了……嗓子和身体深处都好烫……这、这一定是安可舞台的特殊演出事故啦……！」',
  '伴随着水幕屏障轰然溃散，共鸣海螺中回荡的魔王支配音波彻底击穿了偶像塞壬梅露辛的防线',
  '水蓝双马尾的塞壬歌姬浑身湿透地滑落在珠贝舞台下，灵巧的小舌微吐喘息，嘴里还在迷迷糊糊地念叨着握手会与签名照',
  '{master}的远征奴隶上前为她戴上禁魔项圈，并将沉船金窖中的 17,500 G 巡演财宝与 6,200 G 偶像打赏金一并传送回城！',
  '这位兼具【歌姫】【擅用舌头】与【吸精体质】的偶像病塞壬歌姬「梅露辛」，正式成为了魔王城地牢的新藏品……',
];

async function campaign_ending_6() {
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
  await reward_and_capture_campaign_boss(6);
  return 1;
}
campaign_ending_family.register(6, campaign_ending_6);

module.exports = {
  campaign_name_6,
  campaign_exist_6,
  campaign_set_6,
  campaign_room_6,
  campaign_room_extra_6,
  campaign_trap_6,
  campaign_equip_select_6,
  campaign_monster_list_6,
  campaign_quest_6,
  campaign_story_6,
  campaign_ending_6,
};
