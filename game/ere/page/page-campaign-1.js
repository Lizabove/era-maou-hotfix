/**
 * @file 战役1「赤蛮咒森」：战役 1 的 13 个编号函数（#469）。
 *
 * 本文件向 page-campaign.js（CAMPAIGN_NAME/EXIST/SET）与各域文件
 * （dungeon.js 等）声明的 DispatchFamily 注册战役 1 的实现，只 register(1,
 * fn)，不参与 family 的声明——与 kojo/kojo-kN-*.js 向 kojo-dungeon-after.js
 * 声明的族注册同构（该文件头有先例说明）。注册是顶层副作用，必须由
 * system/flow/main-loop.js 显式 require 才会触发。
 *
 * * 战役 1 的迷宫等级（RETURN 45）已在
 * ere/dungeon/monster-data.js 真身实现（按 FLAG:400 手写 if/else，非
 * DispatchFamily），不在本文件重复。战役 1 的怪物追加登记不实现：
 * 唯一潜在调用方在 ere 里零调用点，本身不可达（issue #469 实测范围评论）。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const {
  campaign_name_family,
  campaign_exist_family,
  campaign_set_family,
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

/** RAND:N（0..N-1）的缺省实现 */
function default_rand(n) {
  return Math.floor(Math.random() * n);
}

/** 战役名两段展示文本（FONTBOLD 段 + FONTREGULAR 段） */
const NAME_BOLD = '赤森谜路 ';
const NAME_REGULAR = '-ROAD・to・CRIMSON・FOREST-';

/**
 * campaign_name_1：战役名展示（菜单头部，随 campaign_menu 调用）。
 * @returns {number} RETURN 0
 */
function campaign_name_1() {
  era.print([
    { content: NAME_BOLD, fontWeight: 'bold' },
    { content: NAME_REGULAR },
  ]);
  return 0;
}
campaign_name_family.register(1, campaign_name_1);

/**
 * campaign_exist_1：战役选择菜单的列表项。
 *
 * 移植说明：旧引擎里 `PRINT [1] ` 与 CAMPAIGN_NAME_1 拼在同一行；本移植
 * 按钮化（PR #53 通则，见 page-campaign.js 文件头），FONTBOLD 加粗在按钮
 * 场景丢失（printButton 的 content 只接受纯字符串）。
 * @param {number} slot 战役槽位号（来自 SELECT_CAMPAIGN 的 FOR 循环，本
 *   函数固定注册在槽位 1，形参只用于 printButton 的第二实参）
 * @returns {number} RETURN 1
 */
function campaign_exist_1(slot) {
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
    `[第${slot}图|推荐 ${ 'Lv.50' }｜${status_tag}] ${NAME_BOLD}${NAME_REGULAR} （首领：白露|上位素质：[发情体质][容易湿][魅惑]）`,
    slot,
    {
      title: `战役1（推荐等级 Lv.50|通行咒印：荒野猎印|前置：${get_campaign_realm_req_text(slot)}）：盛产巫女/巡林客/魔物使（特产上位素质：[发情体质][容易湿][魅惑]）；每层享3选1深渊赐福，第6层首通生擒【被邪教推上神坛的「活体香炉」药师娘】「白露」并获 5,500 G，重复通关可抓获上位素质精锐俘虏！`,
    },
  );
  return 1;
}
campaign_exist_family.register(1, campaign_exist_1);

/**
 * campaign_set_1：选中战役后的初始设置。
 * @returns {number} RETURN 1
 */
async function campaign_set_1() {
  era_flag.hero_campaign_active = 1; // FLAG:400 = 1
  const master = chara_callname(0) || era.get('callname:0:-2') || '魔王'; // %SAVESTR:MASTER%
  const lines = [
    '极东之地、赤森谜路。魔王的支配无法触及的迷雾药森',
    `${master}听到了一条有趣的传言`,
    '赤森深处的古老神殿中，邪教团将一名天生体液自带奇异催情花香的采药少女奉为了「活体香炉」',
    '狂信徒们借由她散发的秘香维持着抵御外敌的狂热结界，却将少女本人锁在神坛中央日夜供奉',
    `${master}拥有驾驭与解放那种特异体质的真正力量`,
    '派遣铭刻【荒野猎印】的眷属奴隶潜入赤森、击溃邪教护卫',
    '用不了多久，那座神坛上的「活体香炉」连同邪教积攒的贡金，都将成为魔王城的囊中之物吧……',
  ];
  for (const line of lines) {
    await with_style('narrative', async () => {
      era.print(line);
      await era.waitAnyKey();
    });
  }
  return 1;
}
campaign_set_family.register(1, campaign_set_1);

/**
 * campaign_room_1：楼层设施。4 层以上是人类牧场（502）。
 * @param {number} floor 阶层
 * @returns {number} 房间类型（0 = 无设施）
 */
function campaign_room_1(floor) {
  return floor > 3 ? 502 : 0;
}
campaign_room_family.register(1, campaign_room_1);

/**
 * campaign_room_extra_1：楼层设施扩张位域。5 层以上 +1（位 0，
 * 搾乳设备），6 层以上再 +2（位 1，种付奴隶）。
 * @param {number} floor 阶层
 * @returns {number} 扩张位域（0-3）
 */
function campaign_room_extra_1(floor) {
  let extra = 0;
  if (floor > 4) {
    extra += 1;
  }
  if (floor > 5) {
    extra += 2;
  }
  return extra;
}
campaign_room_extra_family.register(1, campaign_room_extra_1);

/** campaign_trap_1 的 TRAP_NUM → TRAP_ID 映射表 */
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

/**
 * campaign_trap_1：楼层陷阱槽的具体陷阱 ID。
 * @param {number} trap_num FLAG 槽号
 * @returns {number} 陷阱 ID（未登记的槽号恒 0）
 */
function campaign_trap_1(trap_num) {
  return TRAP_ID_BY_NUM.get(trap_num) ?? 0;
}
campaign_trap_family.register(1, campaign_trap_1);

/** campaign_equip_select_1 的楼层 → 戒指 ID 映射表 */
const RING_BY_FLOOR = new Map([
  [3, 313], // 死の指輪
  [4, 314], // 衰弱の指輪
  [5, 319], // 試練の指輪
]);

/**
 * campaign_equip_select_1：楼层指轮宝箱的道具号。
 * @param {number} floor 阶层
 * @returns {number} 道具号（未登记的楼层恒 0）
 */
function campaign_equip_select_1(floor) {
  return RING_BY_FLOOR.get(floor) ?? 0;
}
campaign_equip_select_family.register(1, campaign_equip_select_1);

/**
/** campaign_monster_list_1 的楼层 → 三选一怪物 ID 表
 * （DICE = RAND:3 的下标 0/1/2 对应 IF/ELSEIF/ELSE 三支）。
 */
const MONSTER_IDS_BY_FLOOR = new Map([
  [1, [600, 601, 602]],
  [2, [601, 602, 603]],
  [3, [603, 604, 605]],
  [4, [604, 605, 606]],
  [5, [606, 607, 608]],
  [6, [607, 608, 609]],
]);

/**
 * campaign_monster_list_1：楼层出现怪物（随机三选一）。
 * @param {number} floor 阶层
 * @param {(n: number) => number} [rand] RAND:N 随机源
 * @returns {number} 怪物 ID（未登记的楼层恒 0）
 */
function campaign_monster_list_1(floor, rand = default_rand) {
  // DICE = RAND:3——无条件掷（即使楼层不在表内也照掷），保持 PRNG
  // 序列逐位确定（dungeon-battle.js 文件头同款纪律）
  const dice = rand(3);
  const ids = MONSTER_IDS_BY_FLOOR.get(floor);
  return ids ? ids[dice] : 0;
}
campaign_monster_list_family.register(1, campaign_monster_list_1);

/**
 * campaign_quest_1：楼层踏破判定。
 *
 * 按楼层（CFLAG 的 501 下标）分 6 个 IF/ELSEIF 分支，但每支都是空
 * 语句（旧注释「今回はギミック無し」——本战役未设置楼层专属机关），
 * 与恒 RETURN 1 等价，不逐支复刻空分支。
 * @returns {number} RETURN 1（恒成功；六个分支体全空，楼层读数不产生效果）
 */
function campaign_quest_1() {
  return 1;
}
campaign_quest_family.register(1, campaign_quest_1);

/** campaign_story_1 按 FLAG:401（0-5）六档分支的剧情文本 */
const STORY_LINES_BY_PROGRESS = [
  [
    '真是奇妙的森林。奇形怪状的植物、还有与其共生进化而来的动物和昆虫',
    '并非秋季却红的发紫的巨大树叶。半裸的原住民见到{master}麾下的远征队便四下逃开了',
    '有趣的是这当中并没有年轻的女性。传言的话、所有人都会聚集到森林深处的神殿、只有小孩才能返回',
    '在森林深处进行着荒淫的派对。开得煞是妖艳的花不禁让人联想到了如此画面',
    '总之先向着那里前进吧。{master}麾下的远征队静静地继续前进了',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '森林外围墓碑林立。到处都是、被苔藓藤蔓树根常年侵蚀得无法辨识枯坟野冢',
    '护理这些坟墓的是一个看起来30来岁的女守墓人。一番交谈。她解开了自己的长袍、将身体露了出来',
    '清晰可见被破坏了的性器。伤痕累累的身体。碎裂的乳头',
    '「从森林深处回来的都是像我这样的对象。不停地生产、直到不能再用、成了废品为止、就会被抛弃」',
    '谈话结束之后，奴隶便静静地继续前进了',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '惨遭侵犯的肉便器。被成群结队的红皮兽人不断侵犯着。肚子已经怀孕到了几乎要炸开的程度',
    '看来已经是废弃品了。森林中萦绕着娇喘声和喘息声。女人似乎已经被玩坏了',
    '魔王的奴隶在林间暗中观察着。肉便器的身上被烙着「废弃品」的印记',
    '女人一直痴笑着祈求着精液。可想而知她被从森林弃出之后会是什么下场',
    '兽人射着精、将已然崩坏的笑容染白了',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '森林深处坐落着巨大的神殿。魔王的奴隶稳健地将敌人击倒、一点一点的前进着',
    '女信徒祈祷着。将腰抬得老高、头点着地面、被从后面侵犯着',
    '无论男女、都进入了兴奋异常的状态，完全没有注意到侵入者的到来',
    '奴隶抬头一看。在眼中映出的是一尊奇妙的雕像。但是，完全感觉不到任何力量',
    '也许在神殿深处的才是「本尊」。是它将奇妙的效果影响到了神殿全域',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '神殿内殿弥漫着令人头晕目眩的甘甜草木花香。根据捕获的女信徒供述，香味的源头并非死物雕像',
    '而是一名被狂信徒强行推上神坛、当作「活体香炉」供奉起来的绿发麻花辫采药少女「白露」',
    '随着向神殿深处迈进，空气中催发本能的馥郁药香越来越浓郁',
    '沿途的邪教护卫与巡林客早已被香气熏得面红耳赤、步履蹒跚，根本无力组织起像样的防线',
    '通往祭坛核心的木门已经近在咫尺',
    '水晶球映出的报告到这就结束了。',
  ],
  [
    '抵达第六层赤森祭坛。绿发麻花辫、水汪汪绿眸的【活体香炉药师娘 / 白露】正缩在铺满香草的祭坛中央瑟瑟发抖',
    '察觉到侵入者的气息，这位生性怯懦的采药少女吓得差点打翻手边的药篓，连声呼唤周围的狂信徒护卫',
    '紧接着出现的是被秘香催谷到极限的邪教战士与森林魔物使们',
    '夺取赤森神殿与「活体香炉」白露的最后一战一触即发！',
    '水晶球映出的报告到这就结束了。',
  ],
];

/**
 * campaign_story_1：按剧情进度打印对应段落。
 * @returns {Promise<number>} RETURN 1
 */
async function campaign_story_1() {
  const master = chara_callname(0) || era.get('callname:0:-2') || '魔王'; // %SAVESTR:MASTER%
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
campaign_story_family.register(1, campaign_story_1);

/** campaign_ending_1 的固定结局文本（六段） */
const ENDING_LINES = [
  '「呜哇啊啊……别、别杀我！我只是被他们硬抓来当活体香炉的采药人而已呀……！」',
  '随着邪教护卫纷纷溃散瘫软，祭坛崩塌的震动吓得绿发药师娘白露当场抱头蹲防、眼角泪花直打转',
  '她身上自带的奇异催情花香在受惊出汗后愈发馥郁，连她自己都羞红了脸颊，双腿发软地跌坐在地',
  '您的远征奴隶自然不会空手而归——她顺手用束缚绸带将瑟瑟发抖的白露连同药篓一起抱起，并将神殿深处堆积的 5,500 G 邪教贡金与 2,200 G 随身私房药资洗劫一空！',
  '这位被邪教推上神坛的「活体香炉」药师娘，就这样哭唧唧地被押上了通往魔王城的囚车',
];

/**
 * campaign_ending_1：战役 1 终局演出 + 首领【赤森邪教女王】生擒与战利品结算。
 * @returns {Promise<number>} RETURN 1
 */
async function campaign_ending_1() {
  const master = chara_callname(0) || era.get('callname:0:-2') || '魔王';
  const { reward_and_capture_campaign_boss } = require('#/page/page-campaign');
  await with_style('narrative', async () => {
    for (const line of ENDING_LINES) {
      era.print(line);
      await era.waitAnyKey();
    }
    era.print('');
    await era.waitAnyKey();
    era.print('水晶球映出的报告到这就结束了。');
    await era.waitAnyKey();
    era.print(`赤蛮咒森的结界彻底告破，${master}满意地收下了献上的战利品与新猎物……`);
    await era.waitAnyKey();
    era.print([
      { content: NAME_BOLD, fontWeight: 'bold' },
      { content: `${NAME_REGULAR}（攻略完成）` },
    ]);
    await era.waitAnyKey();
  });
  await reward_and_capture_campaign_boss(1);
  return 1;
}
campaign_ending_family.register(1, campaign_ending_1);

module.exports = {
  campaign_name_1,
  campaign_exist_1,
  campaign_set_1,
  campaign_room_1,
  campaign_room_extra_1,
  campaign_trap_1,
  campaign_equip_select_1,
  campaign_monster_list_1,
  campaign_quest_1,
  campaign_story_1,
  campaign_ending_1,
};
