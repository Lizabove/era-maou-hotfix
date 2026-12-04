/**
 * @file 战役 8「白龙脊要塞」：战役 8 的 11 个注册函数（0.6.2 远征猎场扩展）。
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

const NAME_BOLD = '白龙脊要塞 ';
const NAME_REGULAR = '-FORTRESS・of・FROSTWYRM・SPINE-';

function campaign_name_8() {
  era.print([
    { content: NAME_BOLD, fontWeight: 'bold' },
    { content: NAME_REGULAR },
  ]);
  return 0;
}
campaign_name_family.register(8, campaign_name_8);

function campaign_exist_8(slot) {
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
    `[第${slot}图|推荐 ${ 'Lv.400' }｜${status_tag}] ${NAME_BOLD}${NAME_REGULAR} （首领：赫尔薇尔|上位素质：[子宫性感][私处敏感][铁壁][淫壶]）`,
    slot,
    {
      title: `战役8（推荐等级 Lv.400|通行咒印：凛冬龙印|前置：${get_campaign_realm_req_text(slot)}）：盛产古龙血脉术士/重装圣武士/斗姬（特产上位素质：[子宫性感][私处敏感][铁壁][淫壶]）；每层享3选1深渊赐福，第6层首通生擒【冷面寡言却怕摸尾巴的「半龙重装督军」】「赫尔薇尔」并获 23,000 G，重复通关可抓获上位素质精锐俘虏！`,
    },
  );
  return 1;
}
campaign_exist_family.register(8, campaign_exist_8);

async function campaign_set_8() {
  era_flag.hero_campaign_active = 8;
  const master = chara_callname(0) || era.get('callname:0:-2') || '魔王';
  const lines = [
    '极北冰风谷世界之脊、白龙脊要塞。修筑于远古白龙骸骨与万年冰川之上的北方军事重镇',
    '镇守要塞的最高统帅「赫尔薇尔」是一名冰蓝高马尾、竖瞳金眸的半龙重装女督军，正面攻防坚若铁壁，唯独甲裙下那条覆鳞龙尾的尾根是她碰一下就会脱力的致命敏感带',
    '要塞外围被极寒龙威屏障笼罩，唯有铭刻【凛冬龙印】的精锐眷属方能顶着暴风雪潜入瓮城',
    '{master}透过水晶球注视着那位身披重甲，冷面寡言的半龙女督军',
    '只要在交锋中抓住她极力掩藏的龙尾弱点，这位不可一世的北境重装统帅连同 23,000 G 要塞军饷都将彻底臣服于魔王膝下……',
  ].map((s) => s.replace(/\{master\}/g, master));
  for (const line of lines) {
    await with_style('narrative', async () => {
      era.print(line);
      await era.waitAnyKey();
    });
  }
  return 1;
}
campaign_set_family.register(8, campaign_set_8);

function campaign_room_8(floor) {
  return floor > 3 ? 502 : 0;
}
campaign_room_family.register(8, campaign_room_8);

function campaign_room_extra_8(floor) {
  let extra = 0;
  if (floor > 4) extra += 1;
  if (floor > 5) extra += 2;
  return extra;
}
campaign_room_extra_family.register(8, campaign_room_extra_8);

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

function campaign_trap_8(trap_num) {
  return TRAP_ID_BY_NUM.get(trap_num) ?? 0;
}
campaign_trap_family.register(8, campaign_trap_8);

const RING_BY_FLOOR = new Map([
  [3, 313],
  [4, 314],
  [5, 319],
]);

function campaign_equip_select_8(floor) {
  return RING_BY_FLOOR.get(floor) ?? 0;
}
campaign_equip_select_family.register(8, campaign_equip_select_8);

const MONSTER_IDS_BY_FLOOR = new Map([
  [1, [600, 601, 602]],
  [2, [601, 602, 603]],
  [3, [603, 604, 605]],
  [4, [604, 605, 606]],
  [5, [606, 607, 608]],
  [6, [607, 608, 609]],
]);

function campaign_monster_list_8(floor, rand = default_rand) {
  const dice = rand(3);
  const ids = MONSTER_IDS_BY_FLOOR.get(floor);
  return ids ? ids[dice] : 0;
}
campaign_monster_list_family.register(8, campaign_monster_list_8);

function campaign_quest_8() {
  return 1;
}
campaign_quest_family.register(8, campaign_quest_8);

const STORY_LINES_BY_PROGRESS = [
  [
    '远征奴隶凭借【凛冬龙印】穿过呼啸的极北暴风雪，悄然潜入了白龙脊要塞第一层钢铁瓮城',
    '身披厚重毛皮披风与秘银铠甲的女圣武士和边疆女剑士正在城头巡逻，呼出的白气在寒风中凝结',
    '她们无论如何也想不到，魔王军的精锐已经越过冰川天险潜入了要塞内部',
    '{master}麾下的远征队沿着通往地热内城的甬道稳步挺进',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第二层是引冰山底部熔岩供暖的符文锻炉与军械工坊',
    '汗流浃背的矮人女铁匠与见习女武斗家正在锤炼精金武器，滚烫的蒸汽弥漫在工坊四周',
    '奴隶趁其不备，将浓缩的魔界发情龙息晶石投入了要塞中央供暖的蒸汽锅炉之中',
    '随着粉红色的灼热蒸汽顺着管道吹遍全城，工坊内的女铁匠与女战士们顿时满面潮红、呼吸粗重起来',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第三层是供要塞精锐切磋武艺的冰晶演武场',
    '正在捉对厮杀的女剑斗士与古老龙裔术士吸入蒸汽后，只觉小腹深处燃起了一团难以扑灭的邪火',
    '原本凌厉的剑招变得绵软无力，金属胸甲与紧身衬裙下的娇躯因极度的敏感而频频颤抖',
    '{master}麾下的远征队轻松制伏了演武场守军，并接管了要塞的军饷金库',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第四层是陈列着远古白龙骸骨的战争议事厅',
    '镇守中枢的龙脉女骑士们试图唤醒龙骨图腾御敌，却被奴隶提前刻在龙骨上的魔王血脉烙印反噬',
    '强大的上位龙威直击她们的小腹与子宫，令这群不可一世的女武神当场双膝一软跪倒在地！',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第五层霜冠内城的防线已经全面崩溃',
    '平日里视疼痛与严寒如无物的北地女将们，此刻在【子宫性感】与龙息魔雾的侵蚀下卸甲弃剑、娇喘吁吁',
    '通往世界之脊最高处冰晶龙座的大门轰然洞开',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '抵达第六层世界之脊/冰晶龙座。冰蓝高马尾、竖瞳金眸的【半龙重装督军 / 赫尔薇尔】正手握重型龙骑剑傲立于冰崖之巅，甲裙后方健美的覆鳞龙尾警惕地微微绷紧',
    '即便全城守军皆已沦陷，这位冷面寡言的半龙督军依然凭借强悍的半龙体魄与铁壁重甲稳守阵线',
    '「……越界者，死。白龙脊要塞一步不退。」赫尔薇尔惜字如金地横剑当胸，凛冽的寒冰剑气席卷全场',
    '征服白龙脊要塞与半龙督军赫尔薇尔的最终决战正式打响！',
    '水晶球映出的报告到这就结束了。',
  ],
];

async function campaign_story_8() {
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
campaign_story_family.register(8, campaign_story_8);

const ENDING_LINES = [
  '「唔嗯……？！放、放手……别攥那里……军人怎么可能因为被摸了尾巴根就……啊、使不上力气了……！」',
  '激战之中，{master}的远征奴隶敏锐地欺近身侧，一把攥住了赫尔薇尔藏在重甲后方最敏感的龙尾根部！',
  '刚才还刀枪不入的冷面半龙重装督军全身如同过电般剧烈一颤，手中重剑当场脱手插进冰面，修长的双腿一软跪倒在冰晶王座前',
  '远征奴隶顺势用精金拘束锁链扣住她发烫的龙尾与手腕，并将要塞军库中的 23,000 G 北地军饷与 7,200 G 督军俸禄尽数收缴！',
  '这位冷面寡言却怕摸尾巴的半龙重装督军「赫尔薇尔」，满脸通红地作为极北之战的最大战利品被押入了魔王城地牢……',
];

async function campaign_ending_8() {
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
  await reward_and_capture_campaign_boss(8);
  return 1;
}
campaign_ending_family.register(8, campaign_ending_8);

module.exports = {
  campaign_name_8,
  campaign_exist_8,
  campaign_set_8,
  campaign_room_8,
  campaign_room_extra_8,
  campaign_trap_8,
  campaign_equip_select_8,
  campaign_monster_list_8,
  campaign_quest_8,
  campaign_story_8,
  campaign_ending_8,
};
