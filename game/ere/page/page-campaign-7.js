/**
 * @file 战役 7「鸦阁血堡」：战役 7 的 11 个注册函数（0.6.2 远征猎场扩展）。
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

const NAME_BOLD = '鸦阁血堡 ';
const NAME_REGULAR = '-CASTLE・of・CRIMSON・RAVEN-';

function campaign_name_7() {
  era.print([
    { content: NAME_BOLD, fontWeight: 'bold' },
    { content: NAME_REGULAR },
  ]);
  return 0;
}
campaign_name_family.register(7, campaign_name_7);

function campaign_exist_7(slot) {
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
    `[第${slot}图|推荐 ${ 'Lv.350' }｜${status_tag}] ${NAME_BOLD}${NAME_REGULAR} （首领：伊丽莎白|上位素质：[吸精体质][小恶魔][谜之魅力][淫核]）`,
    slot,
    {
      title: `战役7（推荐等级 Lv.350|通行咒印：暗夜血印|前置：${get_campaign_realm_req_text(slot)}）：盛产纯血血族贵女/卓尔刺客/邪术师（特产上位素质：[吸精体质][小恶魔][谜之魅力][淫核]）；每层享3选1深渊赐福，第6层首通生擒【晕血且怕蒜的「家里蹲末代血族女伯爵」】「伊丽莎白」并获 20,000 G，重复通关可抓获上位素质精锐俘虏！`,
    },
  );
  return 1;
}
campaign_exist_family.register(7, campaign_exist_7);

async function campaign_set_7() {
  era_flag.hero_campaign_active = 7;
  const master = chara_callname(0) || era.get('callname:0:-2') || '魔王';
  const lines = [
    '堕影冥界交界处的迷雾领地、巴洛维亚/鸦阁血堡。耸立于千丈悬崖之上的哥特式血族古堡',
    '现任古堡之主「伊丽莎白」虽是银发猩红瞳的末代纯血女伯爵，却患有严重的晕血症且极度怕蒜，平时只能喝蔓越莓汁充场面，靠吸食粘膜津液与精气维生',
    '古堡四周终年环绕着吞噬生者的致命黑雾，唯有身负【暗夜血印】的眷属方能穿透迷雾吊桥',
    '{master}透过水晶球凝视着血堡最高处那轮妖异的绯色满月',
    '当这位嘴硬傲岸的家里蹲血族女伯爵被连人带天鹅绒棺材抬进魔王城时，她的【吸精体质】将成为侍奉魔王的绝佳助力……',
  ].map((s) => s.replace(/\{master\}/g, master));
  for (const line of lines) {
    await with_style('narrative', async () => {
      era.print(line);
      await era.waitAnyKey();
    });
  }
  return 1;
}
campaign_set_family.register(7, campaign_set_7);

function campaign_room_7(floor) {
  return floor > 3 ? 502 : 0;
}
campaign_room_family.register(7, campaign_room_7);

function campaign_room_extra_7(floor) {
  let extra = 0;
  if (floor > 4) extra += 1;
  if (floor > 5) extra += 2;
  return extra;
}
campaign_room_extra_family.register(7, campaign_room_extra_7);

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

function campaign_trap_7(trap_num) {
  return TRAP_ID_BY_NUM.get(trap_num) ?? 0;
}
campaign_trap_family.register(7, campaign_trap_7);

const RING_BY_FLOOR = new Map([
  [3, 313],
  [4, 314],
  [5, 319],
]);

function campaign_equip_select_7(floor) {
  return RING_BY_FLOOR.get(floor) ?? 0;
}
campaign_equip_select_family.register(7, campaign_equip_select_7);

const MONSTER_IDS_BY_FLOOR = new Map([
  [1, [600, 601, 602]],
  [2, [601, 602, 603]],
  [3, [603, 604, 605]],
  [4, [604, 605, 606]],
  [5, [606, 607, 608]],
  [6, [607, 608, 609]],
]);

function campaign_monster_list_7(floor, rand = default_rand) {
  const dice = rand(3);
  const ids = MONSTER_IDS_BY_FLOOR.get(floor);
  return ids ? ids[dice] : 0;
}
campaign_monster_list_family.register(7, campaign_monster_list_7);

function campaign_quest_7() {
  return 1;
}
campaign_quest_family.register(7, campaign_quest_7);

const STORY_LINES_BY_PROGRESS = [
  [
    '远征奴隶借由【暗夜血印】穿透终年不散的堕影浓雾，踏过了通往鸦阁血堡的铁索吊桥',
    '哥特式黑石回廊间烛火摇曳，身着修身夜行衣的卓尔女刺客与年轻的血族侍女正悄然穿行',
    '她们嗅到了同类般的暗夜魔力波长，并未对潜入的魔王眷属生出疑心',
    '{master}麾下的远征队沿着铺满红毯的旋转石阶稳步向主堡推进',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第二层是悬挂着历代血族肖像的猩红画廊与晚宴大厅',
    '几名身着华丽晚礼服的吸血鬼贵女正摇晃着水晶高脚杯，优雅地品评着各地搜集来的魔力秘酒',
    '奴隶潜入地下酒窖，将蕴含魔王浓烈精气的魔界契约血露混入了晚宴主酒桶之中',
    '饮下美酒的血族少女们很快眼神迷离、小腹发烫，白皙的肌肤泛起不正常的诱人粉红',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第三层是收藏着禁忌死灵书与契约卷轴的暗影书斋',
    '在此研习秘术的暗夜女邪术师们，突然感到体内与生俱来的【吸精体质】被某种更高位阶的魔王威压彻底激活',
    '强烈的空虚感与敏感度在她们敏锐的神经末梢肆虐，令她们不得不扶住书架大口喘息',
    '{master}麾下的远征队趁机击倒守卫，顺手将血堡金库中的古老金币与珠宝收入囊中',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第四层是连接内堡的钟楼回廊与血族祭坛',
    '高阶血族女骑士试图拔剑拦截，却发现每当催动暗夜魔力，全身敏感带就会传来犹如电流般的酥麻快感',
    '奴隶一举击溃防线，在血堡核心的绯月祭坛上烙下了魔王的支配真名！',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '第五层是铺满黑玫瑰花瓣的血族内殿棺室',
    '一具具镶金黑檀棺椁中，平日里高不可攀的血族贵妇们正辗转反侧，发出一声声甜腻的呻吟',
    '通往最高处绯月尖塔伯爵寝殿的雕花大门已经完全敞开',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '抵达第六层绯月尖塔/伯爵寝殿。银白双螺旋卷发、猩红吊眼梢的【家里蹲末代血族女伯爵 / 伊丽莎白】正端着一杯鲜红的蔓越莓汁坐在天鹅绒棺材边装腔作势',
    '被强行从棺材里吵醒被迫营业的末代女伯爵露出两颗小虎牙，一边死死护住身后的定制软垫棺材，一边挥动血咒法杖',
    '「哼！大胆凡人，竟敢打扰本伯爵的百年清梦！只要你没带大蒜……本伯爵这就把你的精气吸干当夜宵！」',
    '攻略鸦阁血堡与末代女伯爵伊丽莎白的最终决战正式开启！',
    '水晶球映出的报告到这就结束了。',
  ],
];

async function campaign_story_7() {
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
campaign_story_family.register(7, campaign_story_7);

const ENDING_LINES = [
  '「呜哇啊啊！本伯爵高脚杯里的蔓越莓汁洒出来了……等等，别拿手指沾着魔力喂进本伯爵嘴里……身体要化掉了啦……！」',
  '随着血咒法杖铿然坠地，逆转的绯月血印彻底激活了伊丽莎白体内靠粘膜津液维生的【吸精体质】',
  '刚才还端着架子的银发双螺旋卷女伯爵浑身发软地缩回天鹅绒棺材里，猩红眼眸里满是被魔王精气喂饱后的迷醉与羞愤',
  '{master}的远征奴隶干脆合上棺材盖打上封魔银链，连人带棺材以及鸦阁血堡积攒的 20,000 G 贵族金库、7,500 G 古董陪葬金一并打包运走！',
  '这位晕血且怕蒜的家里蹲末代血族女伯爵「伊丽莎白」，连同她心爱的天鹅绒棺材一起被抬进了魔王城地牢……',
];

async function campaign_ending_7() {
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
  await reward_and_capture_campaign_boss(7);
  return 1;
}
campaign_ending_family.register(7, campaign_ending_7);

module.exports = {
  campaign_name_7,
  campaign_exist_7,
  campaign_set_7,
  campaign_room_7,
  campaign_room_extra_7,
  campaign_trap_7,
  campaign_equip_select_7,
  campaign_monster_list_7,
  campaign_quest_7,
  campaign_story_7,
  campaign_ending_7,
};
