/**
 * @file 战役 9「天界浮空城」：战役 9 的 11 个注册函数（0.6.2 远征猎场扩展）。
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

const NAME_BOLD = '天界浮空城 ';
const NAME_REGULAR = '-CITADEL・of・CELESTIAL・ARBOREA-';

function campaign_name_9() {
  era.print([
    { content: NAME_BOLD, fontWeight: 'bold' },
    { content: NAME_REGULAR },
  ]);
  return 0;
}
campaign_name_family.register(9, campaign_name_9);

function campaign_exist_9(slot) {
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
    `[第${slot}图|推荐 ${ 'Lv.450' }｜${status_tag}] ${NAME_BOLD}${NAME_REGULAR} （首领：乌列尔|上位素质：[处女][子宫性感][肠液分泌体质][淫肛]）`,
    slot,
    {
      title: `战役9（推荐等级 Lv.450|通行咒印：天界圣印|前置：${get_campaign_realm_req_text(slot)}）：盛产炽天神侍/候补主神/星界武僧（特产上位素质：[处女][子宫性感][肠液分泌体质][淫肛]）；每层享3选1深渊赐福，第6层首通生擒【苦修走火入魔的「狂信异端审问官」】「乌列尔」并获 26,500 G，重复通关可抓获上位素质精锐俘虏！`,
    },
  );
  return 1;
}
campaign_exist_family.register(9, campaign_exist_9);

async function campaign_set_9() {
  era_flag.hero_campaign_active = 9;
  const master = chara_callname(0) || era.get('callname:0:-2') || '魔王';
  const lines = [
    '上层位面奔放之野边缘、天界浮空城。悬浮于无尽云海之上的炽天神国异端审判庭要塞',
    '统掌审判庭的炽天使审问官「乌列尔」长年以极端苦修压抑肉体凡胎的欲望，甚至走火入魔到了将痛楚与屈辱视作「神赐试炼」的狂信境地',
    '由于上层位面法则排斥一切凡间军队，唯有烙印【天界圣印】的魔王眷属方能踏过星界虹桥逆向潜入',
    '{master}透过水晶球凝视着云端之上那座戒律森严的纯白圣城',
    '一旦击溃那位死守前门处女之身却早已苦修走火入魔的审问官「乌列尔」，她压抑到极致的身心定会在魔王城地牢中绽放出最背德的狂热吧……',
  ].map((s) => s.replace(/\{master\}/g, master));
  for (const line of lines) {
    await with_style('narrative', async () => {
      era.print(line);
      await era.waitAnyKey();
    });
  }
  return 1;
}
campaign_set_family.register(9, campaign_set_9);

function campaign_room_9(floor) {
  return floor > 3 ? 502 : 0;
}
campaign_room_family.register(9, campaign_room_9);

function campaign_room_extra_9(floor) {
  let extra = 0;
  if (floor > 4) extra += 1;
  if (floor > 5) extra += 2;
  return extra;
}
campaign_room_extra_family.register(9, campaign_room_extra_9);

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

function campaign_trap_9(trap_num) {
  return TRAP_ID_BY_NUM.get(trap_num) ?? 0;
}
campaign_trap_family.register(9, campaign_trap_9);

const RING_BY_FLOOR = new Map([
  [3, 313],
  [4, 314],
  [5, 319],
]);

function campaign_equip_select_9(floor) {
  return RING_BY_FLOOR.get(floor) ?? 0;
}
campaign_equip_select_family.register(9, campaign_equip_select_9);

const MONSTER_IDS_BY_FLOOR = new Map([
  [1, [600, 601, 602]],
  [2, [601, 602, 603]],
  [3, [603, 604, 605]],
  [4, [604, 605, 606]],
  [5, [606, 607, 608]],
  [6, [607, 608, 609]],
]);

function campaign_monster_list_9(floor, rand = default_rand) {
  const dice = rand(3);
  const ids = MONSTER_IDS_BY_FLOOR.get(floor);
  return ids ? ids[dice] : 0;
}
campaign_monster_list_family.register(9, campaign_monster_list_9);

function campaign_quest_9() {
  return 1;
}
campaign_quest_family.register(9, campaign_quest_9);

const STORY_LINES_BY_PROGRESS = [
  [
    '远征奴隶借由【天界圣印】模拟出纯净的神圣波长，顺利踏过贯穿云海的星界虹桥，潜入天界浮空城外环',
    '身披天界链甲的翼人女圣骑士与星界苦修武僧正列队巡视白玉回廊，神情庄严肃穆',
    '她们丝毫没有察觉，来自魔界深渊的侵蚀之种已经悄然落入了上层位面的净土',
    '{master}麾下的远征队沿着洒满圣光的云梯向内城深处进发',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第二层是流淌着天界甘露的圣咏花园与洗礼池',
    '数十名金发碧眼的天使族见习神侍正在圣泉旁诵念戒律，洁白的双翼在阳光下纤尘不染',
    '奴隶趁其闭目祈祷之际，将魔界特制的背德催情魔露倾入了浮空城的甘露水源核心',
    '饮下圣水的天使少女们很快面红耳赤，不仅小腹深处阵阵发麻，连从未被触碰过的后庭也自发分泌出滑腻的蜜液',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第三层是审视诸界罪孽的裁决圣堂与戒律高庭',
    '平日里铁面无私的天界女审判官们，此刻正死死夹紧双腿坐在审判席上，拼命压抑着身体深处涌起的不洁冲动',
    '为了守住表面的处女贞洁，她们敏感异常的后穴与子宫反而承受了双倍的魔力冲击',
    '{master}麾下的远征队轻松制服了浑身发软的审判官，顺手洗劫了圣堂宝库中的天界圣遗物与黄金',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第四层是维持整座浮空城悬浮的曜日动力中枢',
    '高阶炽天神官试图催动圣光净化全城，却被奴隶一举击破阵眼，将魔王的亵渎印记烙入曜日核心',
    '原本纯净的金白圣光瞬间染上妖艳的桃粉色，整座浮空城的法则被彻底改写为诱发肉体堕落的魔界领域！',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第五层万神回廊已经沦为一幅圣洁与背德交织的绝景',
    '高贵的天使与候补主神们羽翼凌乱地倚靠在黄金廊柱间，湿透的圣衣再也遮不住诱人的曲线',
    '通往最高处异端最高审判庭的云端阶梯已然敞开',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '抵达第六层至高圣座/炽天审判庭。金发盘发、苍蓝眼眸的【狂信异端审问官 / 乌列尔】正展开炽天羽翼立于纯白祭坛之上，紧身审问官圣袍下捆绑着苦修用的荆棘束带',
    '在满城桃色魔雾的刺激下，这位苦修走火入魔的炽天使审问官非但没有退缩，苍蓝的眼眸中反而燃起了近乎病态的狂热战意',
    '「何等甘美又何等渎神的魔界诱惑……！来吧，魔界眷属，就让本审判官以这具无垢之躯亲自承受并净化尔等的试炼！」',
    '攻陷天界浮空城与异端审问官乌列尔的最终决战正式开启！',
    '水晶球映出的报告到这就结束了。',
  ],
];

async function campaign_story_9() {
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
campaign_story_family.register(9, campaign_story_9);

const ENDING_LINES = [
  '「哈啊、啊啊……明明本审判官还死守着神圣的处女之身……为何后庭与小腹会在魔界枷锁下涌出如此强烈的狂喜……这一定是主降下的终极苦修……！」',
  '随着裁决圣剑脱手飞出，粉金色的堕天魔光彻底浸透了乌列尔雪白的羽翼与紧绷的E杯娇躯',
  '长期靠自我鞭笞压抑本能的狂信异端审问官跪倒在祭坛之上，苍蓝眼眸里混杂着走火入魔般的虔诚狂热与彻底失守的羞耻泪光',
  '{master}的远征奴隶用封魔金环锁住她洁白的双翼，并将天界浮空城秘库中的 26,500 G 审判庭圣遗物金库与 8,000 G 赎罪券金库尽数收缴！',
  '这位兼具【处女】【子宫性感】【肠液分泌体质】与【淫肛】的狂信审问官「乌列尔」，满脸潮红地被押入了魔王城地牢……',
];

async function campaign_ending_9() {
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
  await reward_and_capture_campaign_boss(9);
  return 1;
}
campaign_ending_family.register(9, campaign_ending_9);

module.exports = {
  campaign_name_9,
  campaign_exist_9,
  campaign_set_9,
  campaign_room_9,
  campaign_room_extra_9,
  campaign_trap_9,
  campaign_equip_select_9,
  campaign_monster_list_9,
  campaign_quest_9,
  campaign_story_9,
  campaign_ending_9,
};
