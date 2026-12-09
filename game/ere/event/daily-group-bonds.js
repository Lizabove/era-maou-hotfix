/**
 * @file 据点多人日常羁绊小剧场体系（2026-10-26 拍板 2A+3A，v0.7.7 严格按单幕出场角色校验在场状态）。
 *
 * 五大剧情组深度多人互动：
 *   1. 姐妹羁绊（玛奥 17 × 莉莉 24）
 *   2. 四圣灵骑士团（金红桃 20 × 银黑桃 21 × 黑方片 22 × 白梅花 23，按单幕实际出场骑士校验）
 *   3. 圣神信仰与王权（琼 31 × 嘉德 33 × 菲娅 35，按单幕实际出场角色校验，含 [31, 35] 双人幕）
 *   4. 龙姬与魔王城总务（普林希斯 32 × 露露姆 37 × 葵希罗 34，按单幕实际出场角色校验）
 *   5. 据点大澡堂与茶会（多女主混编，共 6 幕）
 *
 * 挂载点：晨间 run_all 注册制场景分发，冷却机制为每 2 天判定，严格按单幕 req 成员全部在城待机匹配轮换。
 * 3A 数值联动：演出后全员回复 200 点气力、减免 50 点苦痛点数、彼此相性提升 +5。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { chara_callname } = require('#/utils/callname-utils');
const { register } = require('#/event/daily-scenes');
const { call_handler } = require('#/system/event-bus-lite');

const default_rand = (n) => Math.floor(Math.random() * n);
const era0 = (k) => era.get(k) || 0;

/** 为单幕函数挂载必须全部在城待机的角色 ID 列表 req */
function with_req(req, fn) {
  fn.req = req;
  return fn;
}

/**
 * 将角色标识解析为当前在籍的角色 ID：
 * - 普通角色 ID (< 1000)：原样返回
 * - 远征位面首领标记 (1001..1010)：查找 cflag:cid:9387 === (tag - 1000) 的在城首领 ID
 */
function resolve_bond_cid(tag) {
  if (tag >= 1001 && tag <= 1010) {
    const stage = tag - 1000;
    const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
    for (const cid of added) {
      if (cid > 0 && cid < 200 && Number(era0(`cflag:${cid}:9387`)) === stage) {
        return cid;
      }
    }
    return 0;
  }
  return tag;
}

function resolve_req_cids(cids) {
  if (!Array.isArray(cids)) return [];
  return cids.map(resolve_bond_cid);
}

/** 检查一组角色是否全部在名册、存活且在据点待机（cflag:1 === 0，排除侵攻中/被绑架/离队；魔王 0 不参与） */
function is_group_ready(cids) {
  if (!Array.isArray(cids) || cids.length === 0) return false;
  const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
  const resolved = resolve_req_cids(cids);
  return resolved.every(
    (cid) =>
      cid > 0 &&
      added.includes(cid) &&
      era0(`base:${cid}:0`) > 0 &&
      era0(`cflag:${cid}:1`) === 0 &&
      era0(`cflag:${cid}:1710`) < 400 &&
      era0(`cflag:${cid}:9392`) === 0,
  );
}

/** 3A 良性数值联动：气力回复、相性增加、减免苦痛 */
function apply_bonds_reward(raw_cids) {
  const cids = resolve_req_cids(raw_cids).filter((c) => c > 0);
  for (const cid of cids) {
    const maxMp = era0(`maxbase:${cid}:1`) || 1000;
    const curMp = era0(`base:${cid}:1`);
    era.set(`base:${cid}:1`, Math.min(maxMp, curMp + 200));

    const pain = era0(`juel:${cid}:9`);
    if (pain > 50) {
      era.set(`juel:${cid}:9`, pain - 50);
    }
  }
  for (let i = 0; i < cids.length; i += 1) {
    for (let j = i + 1; j < cids.length; j += 1) {
      const a = cids[i];
      const b = cids[j];
      const r1 = era0(`relation:${a}:${b}`) || 100;
      const r2 = era0(`relation:${b}:${a}`) || 100;
      if (r1 < 150) era.set(`relation:${a}:${b}`, r1 + 5);
      if (r2 < 150) era.set(`relation:${b}:${a}`, r2 + 5);
    }
  }
  era.print([
    {
      content: ' [羁绊加深：大家的身心得到了放松，气力回复，彼此的信赖提升了♪]',
      color: '#63e390',
    },
  ]);
}

// ══════════════════════════════════════════════════════════════════
// 剧场剧本库（每幕显式绑定 req 出场角色，未全部在城绝不触发）
// ══════════════════════════════════════════════════════════════════

const SISTER_SCENES = [
  // 1. 故乡做饭 (17 玛奥[妹] + 24 莉莉[姐])
  with_req([17, 24], async () => {
    era.drawLine();
    era.print('据点的简易厨房里飘出一阵熟悉的麦香。');
    era.print('莉莉正温柔地卷着袖子把揉好的面团按成薄饼，妹妹玛奥板着小脸在灶台前添柴火，眼神却不住往案板上瞟。');
    era.print('「玛奥，火候稍微小一点点就好……老家的烤饼就是要文火慢煨才会外酥里软的。」');
    era.print('「呐，莉莉姐姐以为我是小孩子吗？村里哪次烤饼不是我帮忙生火的……不过，闻起来倒是和以前一模一样啦。」');
    era.print('两姐妹靠在炉火边分吃了一块热腾腾的麦饼，幽暗的地下城里多了一丝人间的暖意。');
  }),
  // 2. 身体检查 (17 玛奥[妹] + 24 莉莉[姐])
  with_req([17, 24], async () => {
    era.drawLine();
    era.print('午后安静的卧房里，莉莉轻手轻脚地把门合上，心疼地拉住了妹妹玛奥的衣角。');
    era.print('「玛奥，把上衣稍微解开一点……让姐姐看看。昨天魔王大人……没有太粗暴吧？」');
    era.print('「呐、呐，莉莉姐姐，真没事的啦……魔王大人虽然有时候凶巴巴的，但其实很疼我啦。」');
    era.print('莉莉看着玛奥胸口和锁骨上淡淡的红痕，眼眶红红地咬着嘴唇，小心翼翼地替妹妹揉了揉酸软的后腰。');
    era.print('「傻妹妹，要是受了委屈一定要跟姐姐说……姐姐就算拼上性命也会护着你的。」');
  }),
  // 3. 深夜被窝耳语 (17 玛奥[妹] + 24 莉莉[姐])
  with_req([17, 24], async () => {
    era.drawLine();
    era.print('夜深了，地牢的石室里只剩下一盏微弱的油灯。玛奥与姐姐莉莉挤在同一张温暖的被窝里。');
    era.print('「呐，莉莉姐姐睡着了吗？一闭上眼，总觉得像还在村口的大槐树底下呢。」');
    era.print('「还没睡呢……玛奥，你心里是不是已经喜欢上魔王大人了？姐姐听你提起他的时候，声音都在发软呢。」');
    era.print('玛奥把滚烫的脸颊埋进枕头里，小手悄悄握紧了姐姐温暖的指尖，两人依偎着沉沉睡去。');
  }),
  // 4. 院落散步 (17 玛奥[妹] + 24 莉莉[姐])
  with_req([17, 24], async () => {
    era.drawLine();
    era.print('清晨的地下城天井落下一束清冷的光。莉莉提着浇水壶给石阶旁的野草浇水，玛奥抱着双臂靠在石柱边陪伴着。');
    era.print('「玛奥快看，这里的石缝里居然也长出故乡那样的小花来了呢。」');
    era.print('「呐，草就是草，有什么好看的……不过，要是莉莉姐姐喜欢，我每天顺路帮你照看就是了。」');
    era.print('莉莉笑着抬手帮妹妹玛奥把被晨风吹乱的红发拢到耳后，玛奥别扭地转过头，嘴角却偷偷翘了起来。');
  }),
  // 5. 揉肩敷药 (17 玛奥[妹] + 24 莉莉[姐])
  with_req([17, 24], async () => {
    era.drawLine();
    era.print('傍晚从迷宫回廊归来，莉莉坐在床沿捶着酸痛的大腿，玛奥端着温水和毛巾快步走进来。');
    era.print('「呐，姐姐先别乱动。我拿了舒筋的草药膏，帮你把腿上的淤青揉开。」');
    era.print('「嘶……稍微轻点呀玛奥，你这丫头下手还是这么风风火火的……不过，揉完确实暖烘烘的。」');
    era.print('玛奥仔细地把药膏推匀在姐姐的大腿和脚踝上，姐妹俩对视一眼，忍不住一起噗嗤笑了出来。');
  }),
  // 6. 双人释然 (17 玛奥[妹] + 24 莉莉[姐])
  with_req([17, 24], async () => {
    era.drawLine();
    era.print('走廊拐角处，玛奥和莉莉正并排擦拭着长椅。');
    era.print('「呐，莉莉姐姐……要是咱们一辈子都留在这里侍奉魔王大人，你会怪我把你连累进来吗？」');
    era.print('莉莉擦椅子的动作顿了顿，温柔地摸了摸玛奥的脑袋。');
    era.print('「傻丫头，只要能和玛奥一直在一起，在哪里都是咱们的家……况且，现在的魔王大人对咱们姐妹俩也很好呀。」');
  }),
];

const KNIGHTS_SCENES = [
  // 1. 战术晨练（20 金红桃 + 21 银黑桃 + 22 黑方片 + 23 白梅花 全员）
  with_req([20, 21, 22, 23], async () => {
    era.drawLine();
    era.print('要塞演武场上，四位圣灵骑士团的昔日统领早早齐聚一堂。');
    era.print('银黑桃握着细剑轻巧格开金红桃的重斩，黑方片在侧翼挽着弓虚扣弦线，白梅花嘻嘻哈哈地在场边递上擦汗软巾。');
    era.print('「招式一点没生锈呢，黑桃。看来在魔王大人手里，身手反而被操练得更敏捷了？」金红桃戏谑道。');
    era.print('「少废话。拔你的剑，红桃。今天算战术切磋，输的人负责今晚给大伙端水。」银黑桃冷冷回敬。');
  }),
  // 2. 擦甲与涂药（22 黑方片 + 23 白梅花）
  with_req([22, 23], async () => {
    era.drawLine();
    era.print('营房内，卸下一身沉重甲胄的圣灵骑士正在歇息。');
    era.print('黑方片大小姐龇牙咧嘴地按着肩膀上的酸痛，白梅花正拿着药膏帮她推拿后背。');
    if ((era.get('exp:22:73') || 0) === 0 && (era.get('mark:22:2') || 0) === 0) {
      era.print('「哎呀，方片姐姐忍耐一下嘛，要塞决战受的暗伤要是不揉开，明天可没法跟魔王大人叫板了哦。」');
    } else {
      era.print('「哎呀，方片姐姐忍耐一下嘛，魔王大人昨晚下手确实有点重，人家帮你揉开就好啦。」');
    }
    era.print('「呜……白梅花你轻点！本小姐回去非要跟魔王好好算算这笔医药费不可！」黑方片红着脸叫嚷道。');
  }),
  // 3. 淫纹与刻印暗比（20 金红桃 + 21 银黑桃）
  with_req([20, 21], async () => {
    era.drawLine();
    era.print('内室屏风后，金红桃与银黑桃沐浴更衣，视线不约而同地落在了彼此身上。');
    era.print('从小腹到大腿内侧，魔王留下的屈服与欢愉印记在两人温热的肌肤上若隐若现。');
    era.print('「红桃的小腹上已经蔓延到第三道契约纹了呢，真是深得魔王大人宠爱呀。」银黑桃似笑非笑。');
    era.print('「彼此彼此，黑桃你胸口那对被烙红的记号，也没比我少到哪里去哦。」金红桃坦荡地挺了挺胸口。');
  }),
  // 4. 贵族茶点（21 银黑桃 + 22 黑方片 + 23 白梅花）
  with_req([21, 22, 23], async () => {
    era.drawLine();
    era.print('午后的小圆桌旁，黑方片挑剔地看着瓷杯里的红茶。');
    era.print('「虽然是地牢里泡出来的茶，但水温居然控制得不错，勉强算合格吧。」');
    era.print('白梅花端上一盘烤得金黄的黄油酥饼，眨了眨眼：「嘻嘻，方片姐姐嘴上嫌弃，手上的茶杯可是一口都没放下呢。」');
    era.print('银黑桃品了一口清茶，嘴角难得勾起一丝放松的浅笑。');
  }),
  // 5. 狂王与旧要塞（20 金红桃 + 21 银黑桃）
  with_req([20, 21], async () => {
    era.drawLine();
    era.print('深夜的长廊上，金红桃与银黑桃并肩靠在石栏边。');
    era.print('「以前在狂王麾下守要塞的时候，每天一睁眼除了兵器就是战报，谁想过自己只是一枚随时能丢的弃子呢。」');
    era.print('「……过去的事不必再提。现在的魔王虽然是个色鬼，但至少，他把咱们的人当人看。」');
    era.print('两柄佩剑靠在一起，昔日要塞的阴霾在夜风中渐渐消散。');
  }),
  // 6. 讨论魔王手段（20 金红桃 + 22 黑方片 + 23 白梅花）
  with_req([20, 22, 23], async () => {
    era.drawLine();
    era.print('休息室内，几位圣灵骑士围坐在一起低声闲聊。');
    era.print('「我说啊……你们有没有觉得魔王大人最近的手法越来越厉害了？简直像专门读过魅魔典籍一样。」黑方片面红耳赤。');
    era.print('「嘻嘻，何止是读过，说不定背后就是女仆长在手把手调教魔王大人呢。」白梅花捂嘴轻笑。');
    era.print('金红桃笑着摇了摇头：「不管是跟谁学的，咱们这具身子啊，反正早就认主咯。」');
  }),
  // 7. 调教次晨互看（20 金红桃 + 21 银黑桃 + 22 黑方片 + 23 白梅花 全员）
  with_req([20, 21, 22, 23], async () => {
    era.drawLine();
    era.print('晨光熹微，四位女骑士从各自的房门里走出来，脚步都带着显而易见的酸软。');
    era.print('四人撞在一起，目光交汇间，全都不由自主地红了脸。');
    era.print('「看什么看……昨晚又不止本小姐一个人叫了那么久！」黑方片恼羞成怒地拉了拉披风。');
    era.print('四人相视数秒，忽然不约而同地轻笑出声，彼此的心意不言自明。');
  }),
  // 8. 骑士宣誓（20 金红桃 + 21 银黑桃 + 22 黑方片 + 23 白梅花 全员）
  with_req([20, 21, 22, 23], async () => {
    era.drawLine();
    era.print('四位女骑士齐聚在大厅正中，佩剑搭在一起，神色肃穆而坚定。');
    era.print('「以四圣灵之名，往昔的契约已随要塞一同陷落。」');
    era.print('「从今往后，我们的剑与身躯，只为新魔王一人而战。」');
    era.print('银黑桃、金红桃、黑方片与白梅花相视点头，将崭新的忠诚铭刻在心底。');
  }),
];

const HOLY_SCENES = [
  // 1. 晨祷（31 琼 + 33 嘉德）
  with_req([31, 33], async () => {
    era.drawLine();
    era.print('静谧的礼拜室内，圣女琼双手合十跪在圣像前低声念诵祷词。');
    era.print('大天使嘉德抱臂悬浮在一旁，纯白的羽翼洒下淡淡微光。');
    era.print('「琼，祷告的时候背部要挺得更直一些，天界的规矩可容不得半点懈怠。」');
    era.print('「是……嘉德大人教训得是。只要能为这座城洗去几分罪孽，琼愿意一直跪在这里。」');
  }),
  // 2. 羽翼养护（33 嘉德 + 35 菲娅）
  with_req([33, 35], async () => {
    era.drawLine();
    era.print('阳光透过气窗洒在嘉德纯白无瑕的大翅膀上。菲娅小公主踮着脚尖，两眼放光地凑了上去。');
    era.print('「哇！大天使姐姐的翅膀摸起来比王宫里的天鹅绒还要软乎的说！」');
    era.print('嘉德羽毛被摸得一阵发颤，耳根通红却依然端着架子：「菲、菲娅！不可对下任主神如此无礼……唔，别摸根部那里的软毛……」');
  }),
  // 3. 信仰动摇与问心（31 琼 + 33 嘉德）
  with_req([31, 33], async () => {
    era.drawLine();
    era.print('深夜的祈祷室里，嘉德看着自己掌心渐渐被魔力浸染的痕迹，神色阴郁。');
    era.print('「天界的众神到底在看什么……为什么任由纯洁的躯体被魔王一次次亵渎……」');
    era.print('琼端着温水轻轻走来，柔声劝慰：「嘉德大人，神明或许不在天界，而在我们救助彼此的每时每刻……请喝口水吧。」');
  }),
  // 4. 菲娅捉迷藏（31 琼 + 33 嘉德 + 35 菲娅）
  with_req([31, 33, 35], async () => {
    era.drawLine();
    era.print('走廊里传来菲娅银铃般的欢笑声。小公主拽着裙角一路小跑。');
    era.print('「嘉德姐姐！琼姐姐！快来找我呀，找到菲娅的话，菲娅就分给你们一块魔力奶糖的说！」');
    era.print('高贵的大天使与圣洁的圣女对视一眼，无奈而宠溺地叹了口气，跟在小公主身后快步走去。');
  }),
  // 5. 圣水与魔力茶会（31 琼 + 33 嘉德 + 35 菲娅）
  with_req([31, 33, 35], async () => {
    era.drawLine();
    era.print('小圆桌旁，三人围坐品尝着地下城清泉煮沸的清茶。');
    era.print('菲娅鼓着腮帮子咬着酥饼，琼细心地替她擦去嘴角的饼屑。');
    era.print('嘉德端起茶杯轻抿一口：「虽是魔界之水，但也算清冽纯净……罢了，本宫就勉强夸赞一句吧。」');
  }),
  // 6. 堕落与救赎（31 琼 + 33 嘉德 + 35 菲娅）
  with_req([31, 33, 35], async () => {
    era.drawLine();
    era.print('更衣室内，三人换下被汗水浸透的长袍。');
    era.print('看着嘉德腰间和琼胸口处泛着情欲光泽的魔纹，菲娅眨了眨大眼睛。');
    era.print('「姐姐们身上的花纹好漂亮的说，魔王大人是在画藏宝图吗？」');
    era.print('嘉德瞬间羞得满脸通红，把菲娅的小脑袋一把抱进怀里不许她看：「菲娅，小孩子不许胡乱打听！」');
  }),
  // 7. 精灵花环与草药课（31 琼 + 35 菲娅，天界未陷落前两人专属）
  with_req([31, 35], async () => {
    era.drawLine();
    era.print('中庭的花圃旁，圣女琼正用柔韧的月光草替小公主菲娅编织花环。');
    era.print('「菲娅殿下别乱动哦，把这朵白雏菊别在耳畔，就像精灵森林里的晨曦一样可爱。」');
    era.print('「嘿嘿，琼姐姐的手最巧啦！等魔王大人忙完过来，菲娅要把花环戴给魔王大人看的说♪」');
  }),
  // 8. 睡前故事与安眠祷告（31 琼 + 35 菲娅，天界未陷落前两人专属）
  with_req([31, 35], async () => {
    era.drawLine();
    era.print('晨曦微露，琼坐在小床边，轻声为刚睡醒还裹着软被的菲娅哼唱精灵族的晨祷歌。');
    era.print('「琼姐姐的声音暖洋洋的……菲娅还想再赖床听一会儿的说……」');
    era.print('琼温柔地替小公主理顺睡乱的银色长发，祈愿她今天也有愉快安宁的一天。');
  }),
];

const DRAGON_SCENES = [
  // 1. 伙食对账（32 普林希斯 + 37 露露姆）
  with_req([32, 37], async () => {
    era.drawLine();
    era.print('总务室里，露露姆正拿着厚厚的大账本，桃心尾巴在身后一甩一甩。');
    era.print('普林希斯抱着手臂昂起龙角，鼓着小脸坐在桌案对面。');
    era.print('「龙族公主殿下，本月您一共吃掉了三整车秘制烤牛肉和八桶龙息烈酒哦，折算成金币的话……」');
    era.print('「等本小姐恢复了力量，把龙巢里的稀世宝石堆满你的宝库都不成问题！」普林希斯大声反驳。');
  }),
  // 2. 甜点顺毛（32 普林希斯 + 37 露露姆）
  with_req([32, 37], async () => {
    era.drawLine();
    era.print('普林希斯正趴在长椅上生闷气，露露姆端着刚出炉的焦糖苹果派笑盈盈地走近。');
    era.print('「香喷喷的苹果派烤好咯，魔界女仆长特制秘方，加了整整三勺蜂蜜呢♪」');
    era.print('普林希斯的龙鼻子动了动，傲娇的眼神瞬间化开：「哼……既然是你诚心送来的，本小姐就勉为其难消灭一块好了！」');
  }),
  // 3. 龙鳞擦拭（32 普林希斯 + 37 露露姆）
  with_req([32, 37], async () => {
    era.drawLine();
    era.print('露露姆跪坐在普林希斯身后，拿着柔软的羊毛刷替龙公主仔细刷理背后的金鳞与小金角。');
    era.print('「普林希斯大人的鳞片真漂亮呢，像阳光照在金币上一样闪闪发光。」');
    era.print('「那是自然，纯血古龙的鳞甲举世无双……唔，角根那里再刷慢一点，有点痒。」普林希斯别扭地享受着。');
  }),
  // 4. 影武者做家务（34 葵希罗 + 37 露露姆）
  with_req([34, 37], async () => {
    era.drawLine();
    era.print('走廊里，露露姆正在手把手教葵希罗怎么把床单折得整整齐齐。');
    era.print('习惯了握短剑的影武者笨拙地捏着布角，眼神前所未有地认真。');
    era.print('「葵希罗小姐别用力太猛哦，床单不是刺杀目标，要像抚摸小猫一样轻轻按平♪」');
    era.print('葵希罗眨了眨眼，动作小心翼翼地放轻：「……受教了。比斩下狂王的头颅……还要难。」');
  }),
  // 5. 金库防盗（32 普林希斯 + 34 葵希罗 + 37 露露姆）
  with_req([32, 34, 37], async () => {
    era.drawLine();
    era.print('金库大门前，普林希斯正指着地面的魔法阵指手画脚。');
    era.print('「这里的警戒阵纹画得太粗糙了！龙族防盗至少要布下三重熔岩喷泉和七道重力陷阱！」');
    era.print('葵希罗从暗影中浮现，默默记下标记：「收到。暗杀通道已同步封堵。」露露姆在一旁满意地点头记账。');
  }),
  // 6. 谈论魔王（32 普林希斯 + 34 葵希罗 + 37 露露姆）
  with_req([32, 34, 37], async () => {
    era.drawLine();
    era.print('茶水间内，三人围坐在一起。');
    era.print('「魔王大人昨晚批公文到深夜呢，露露姆端去的夜宵全被他吃光啦♪」露露姆满眼冒桃心。');
    era.print('普林希斯轻哼一声：「那家伙昨晚又趁本小姐打瞌睡摸我的龙角，看在红茶好喝的份上本小姐才没喷火烧他。」');
    era.print('葵希罗默默喝着热茶，眼神安宁：「魔王大人……比狂王温暖。」');
  }),
];


// 5. 魔导军工与黑金内政组（图4薇薇安 1004 / 图2克拉拉 1002 / 图3奈菲尔 1003 × 菲娅 35 / 白梅花 23 / 露露姆 37 / 黑方片 22）
const EXPEDITION_WORKSHOP_SCENES = [
  // 1. 攻城器械超导改造（35 菲娅 + 23 白梅花 + 1004 薇薇安）
  with_req([35, 23, 1004], async () => {
    era.drawLine();
    era.print('魔城炼金工坊里堆满了魔导投石机与破界弩的图纸。');
    era.print('薇薇安缩在宽大的斗篷里指着图纸小声吐槽：「这、这种粗放的能量回路根本是浪费魔晶……只要接上本塔主的以太超导矩阵，齐射出力至少能翻一倍半。」');
    era.print('白梅花推了推眼镜，在笔记上飞快验算：「原来如此，用霍姆克鲁斯的神经同调替代传统冷却阀吗？真是天才般的回路构想呢♪」');
    era.print('菲娅兴奋地举起冒着彩烟的烧瓶：「好耶！那菲娅来把高浓缩炼金火药灌进去咯——唔姆，大家快捂耳朵！」');
  }),
  // 2. 社恐塔主与小皇女的玩偶同盟（35 菲娅 + 1004 薇薇安）
  with_req([35, 1004], async () => {
    era.drawLine();
    era.print('午后的休息室角落里，身高相仿的菲娅与薇薇安正排排坐在软垫上。');
    era.print('菲娅把自己的毛绒小兔塞进薇薇安怀里：「薇薇安姐姐手脚冰冰的，抱着小兔一起喝热可可就不会怕生啦♪」');
    era.print('149cm的银发人偶塔主把半张小脸埋在玩偶后面，耳根微红地小声咕哝：「本、本塔主才不是怕生……不过这杯热可可的糖分参数确实还算合格。」');
  }),
  // 3. 魔城军费与黑金对账（37 露露姆 + 22 黑方片 + 1002 克拉拉）
  with_req([37, 22, 1002], async () => {
    era.drawLine();
    era.print('总务账房内，算盘珠子噼里啪啦响成一片。');
    era.print('克拉拉笑眯眯地指着羊皮卷：「露露姆女仆长、黑方片统领，这批攻城器械走人家的极北黑金渠道不仅打了八五折，顺手放出去的短期拆借还赚回了三千金币利息哦♪」');
    era.print('黑方片看得目瞪口呆：「哇，你这修女拨算盘的本事比我还狠！怪不得魔王大人夸你是活财神！」');
    era.print('露露姆开心地在账册上盖下大红章：「太棒啦！省下来的军费正好给魔王大人添置新的丝绸床单和宵夜点心♪」');
  }),
  // 4. 账房修女与沙海舞姬的生意经（1002 克拉拉 + 1003 奈菲尔）
  with_req([1002, 1003], async () => {
    era.drawLine();
    era.print('地下城黄金赌场的贵宾包厢里，克拉拉与奈菲尔正凑在一起清点金币匣。');
    era.print('奈菲尔慵懒地晃着脚踝金铃：「只要妾身在舞台上跳一曲蜃楼惑心舞，那些闯进深层的冒险者连买命钱都乖乖掏出来了呢♪」');
    era.print('克拉拉金色狐狸眼弯成月牙：「奈菲尔姐姐负责台前惑心，人家负责后台放贷抽成——咱们俩联手，魔王城的金库想不爆满都难呀！」');
  }),
];

// 6. 堕天圣堂与极夜花宴组（图9乌列尔 1009 / 图7伊丽莎白 1007 / 图6梅露辛 1006 / 图3奈菲尔 1003 × 嘉德 33 / 琼 31 / 金红桃 20）
const EXPEDITION_SANCTUM_SCENES = [
  // 1. 堕天圣堂的夜谈（31 琼 + 33 嘉德 + 1009 乌列尔）
  with_req([31, 33, 1009], async () => {
    era.drawLine();
    era.print('夜深人静的魔城回廊下，昔日天界与精灵界的三大圣职者罕见地聚在一处。');
    era.print('乌列尔双手合十，脸颊泛着虔诚的潮红：「无论是天界的苦修还是魔王大人的责罚，只要能让灵魂战栗升华，便是至高的福音……」');
    era.print('嘉德抖了抖洁白的羽翼，有些羞恼地轻哼：「乌列尔你以前在审判庭可没这么狂热！本宫只是顺应强者的法则留在他身边而已！」');
    era.print('琼温柔地为两人斟满花茶，轻声笑道：「不管最初是因为什么留下，如今我们都在这座魔城里找到了真正的归宿呢。」');
  }),
  // 2. 苦修圣袍与圣女祈祷（31 琼 + 1009 乌列尔）
  with_req([31, 1009], async () => {
    era.drawLine();
    era.print('晨光微熹的小礼拜堂里，琼正替乌列尔缝补被扯破的苦修圣袍衣襟。');
    era.print('「乌列尔大人每次去魔王大人房里领受『试炼』，衣服都会破得好厉害呢……」琼耳根微红地低声感叹。');
    era.print('乌列尔庄严地挺起E罩杯的饱满胸怀，声音却带着一丝回味的颤抖：「那是吾主魔王赐予乌列尔的荣光烙印，下次请直接改成更容易解开的搭扣吧！」');
  }),
  // 3. 蔓越莓红酒与夜宴安可（20 金红桃 + 1006 梅露辛 + 1007 伊丽莎白）
  with_req([20, 1006, 1007], async () => {
    era.drawLine();
    era.print('烛光摇曳的晚宴厅里，梅露辛正站在长桌旁试唱新编的魔界小夜曲。');
    era.print('伊丽莎白端着高脚杯优雅地晃着暗红色液体：「哼，这首曲子的伴奏还算配得上本伯爵的夜宴品味！」');
    era.print('金红桃凑近闻了闻杯子，促狭地掩唇轻笑：「呵呵，原来尊贵的血族女伯爵杯子里装的是特调蔓越莓甜汁呀？来，姐姐再给您添一杯♪」');
    era.print('伊丽莎白瞬间涨红了小脸露出虎牙：「不、不许大声说出来啦！」梅露辛在一旁笑得双马尾直晃。');
  }),
  // 4. 魅魔温泉的歌舞竞艳（20 金红桃 + 1003 奈菲尔 + 1006 梅露辛）
  with_req([20, 1003, 1006], async () => {
    era.drawLine();
    era.print('水雾缭绕的魅魔温泉池畔，奈菲尔与梅露辛正在切磋魅惑技艺。');
    era.print('奈菲尔随着水波扭动小麦色的柔韧腰肢，梅露辛则用婉转甜腻的塞壬颤音和鸣，连池水都泛起了粉红的涟漪。');
    era.print('金红桃倚在汉白玉池壁边抚掌赞叹：「一位是沙海绝色舞姬，一位是深海顶流歌姬，今晚魔王大人怕是要乐不思蜀了呢♪」');
  }),
];

// 7. 龙皇武巅与灵树茶会组（图10阿斯托莉亚 1010 / 图8赫尔薇尔 1008 / 图5椿 1005 / 图1白露 1001 × 普林希斯 32 / 银黑桃 21 / 玛奥 17 / 莉莉 24）
const EXPEDITION_VALKYRIE_SCENES = [
  // 1. 龙皇与半神的校场演武（32 普林希斯 + 1008 赫尔薇尔 + 1010 阿斯托莉亚）
  with_req([32, 1008, 1010], async () => {
    era.drawLine();
    era.print('魔城演武场上激起阵阵气浪，阿斯托莉亚的长枪与普林希斯，赫尔薇尔的龙威正面交锋后同时收势。');
    era.print('阿斯托莉亚拭去额角微汗，金瞳赞许地颔首：「古龙王族的霸气与白龙脊的铁壁，难怪他能率领你们踏平诸界。」');
    era.print('普林希斯双手叉腰得意扬眉：「那是当然！不过你的破界枪术也挺厉害的嘛，下次本小姐再跟你打过！」');
    era.print('赫尔薇尔抱剑行礼：「能与半神女武神及古龙皇女同列军阵，是赫尔薇尔之幸。」');
  }),
  // 2. 龙尾保养与冷面武者（21 银黑桃 + 32 普林希斯 + 1008 赫尔薇尔）
  with_req([21, 32, 1008], async () => {
    era.drawLine();
    era.print('武具整备室里，普林希斯正拿着精油刷子帮赫尔薇尔打理冰蓝色的龙尾鳞片。');
    era.print('「听本小姐的，尾椎根部这几片逆鳞要用温水敷过才不会在对战时发麻……唔，虽然那家伙每次都会故意抓这里就是了！」');
    era.print('赫尔薇尔冷艳的脸庞瞬间红到耳根：「……多谢皇女殿下指点。」一旁擦拭忍刀的银黑桃深有同感地点了点头。');
  }),
  // 3. 药草温室的百花下午茶（17 玛奥 + 24 莉莉 + 1001 白露 + 1005 椿）
  with_req([17, 24, 1001, 1005], async () => {
    era.drawLine();
    era.print('阳光充足的药草温室里，玛奥与莉莉端来了刚出炉的蜂蜜麦饼，白露与椿则泡好了百花安神茶。');
    era.print('白露捧着茶杯小声说：「有莉莉姐姐和玛奥姐姐陪着晒草药，温室里一点都不让人害怕了呢……」');
    era.print('椿笑眯眯地把白露和玛奥一起揽进G罩杯的温软怀抱里：「呼啊……闻着麦饼香和花香，妾身又要睡个香甜的午觉啦♪」');
  }),
  // 4. 树精大姐姐的午后膝枕（1001 白露 + 1005 椿）
  with_req([1001, 1005], async () => {
    era.drawLine();
    era.print('温室藤蔓吊床上，刚配置完伤药的白露正枕在椿丰腴柔软的大腿上打盹。');
    era.print('椿用带着阳光花香的手指轻轻抚摸着白露翠绿的麻花辫，白露在睡梦中安心地蹭了蹭，呼吸里满是清甜的药香。');
  }),
];

const BATH_SCENES = [
  // 1. 大澡堂搓背
  async (cids) => {
    era.drawLine();
    era.print('热气腾腾的地下城大浴池里泛着迷离的水雾。几位姑娘浸泡在温热的泉水中舒展身躯。');
    era.print(`${chara_callname(cids[0])}拿着丝瓜布替${chara_callname(cids[1])}仔细搓去肩背的疲惫，滑腻的肌肤在热水滋润下泛着诱人的粉红。`);
    era.print('「水温刚刚好呢，紧绷的骨头一下子全酥开了……今天就在池子里多泡一会儿吧。」');
  },
  // 2. 厨房夜宵
  async (cids) => {
    era.drawLine();
    era.print('清晨的储藏室里传出窸窸窣窣的声响。');
    era.print(`${chara_callname(cids[0])}推开柜门清点食材，正好撞见偷偷摸来找奶酪和早点的${chara_callname(cids[1])}。`);
    era.print('两人大眼瞪小眼对视了数秒，忽然忍不住一起捂住嘴吃吃地笑了起来，悄悄分吃了点心。');
  },
  // 3. 走廊互助
  async (cids) => {
    era.drawLine();
    era.print(`长廊台阶前，${chara_callname(cids[0])}抱着厚厚的一叠换洗衣物，${chara_callname(cids[1])}快步上前替她分担了一半重量。`);
    era.print('「谢谢……地下城虽然昏暗，但有大家互相照应着，日子好像也没那么难熬了呢。」');
  },
  // 4. 前辈开导
  async (cids) => {
    era.drawLine();
    era.print(`庭院的长椅上，${chara_callname(cids[0])}握着新来不久的${chara_callname(cids[1])}冰凉的小手柔声开导着。`);
    era.print('「别怕，刚来的时候大家都很迷茫抗拒……只要顺着魔王大人，日子会渐渐安稳下来的。」');
    era.print('温暖的话语像春风化雨，渐渐拂平了新同伴眼底的恐慌与无措。');
  },
  // 5. 酒馆小酌
  async (cids) => {
    era.drawLine();
    era.print('晨间的休息室里点着暖融融的壁炉。几位姑娘小口啜饮着温热的果茶与甘露。');
    era.print(`酒过三巡，${chara_callname(cids[0])}脸颊微醺地靠在${chara_callname(cids[1])}肩头吐露着心底的秘密，空气中满是温存微醺的香气。`);
  },
  // 6. 晨光梳妆
  async (cids) => {
    era.drawLine();
    era.print('晨曦初现的梳妆镜前，姑娘们互相打理着长发与衣领。');
    era.print(`${chara_callname(cids[0])}拿起木梳轻轻帮${chara_callname(cids[1])}梳顺有些蓬乱的发丝，系上了一朵漂亮的水蓝色丝带。`);
    era.print('镜子里倒映着两张容光焕发的娇美容颜，彼此会心一笑，迎接着新的一天。');
  },
];

// ══════════════════════════════════════════════════════════════════
// 每日主驱动
// ══════════════════════════════════════════════════════════════════


// 【三时段归位】按各幕正文时段词标注 slot（morning / afternoon / night）
const _assign_slots = (arr, slots) => {
  for (let i = 0; i < arr.length; i += 1) {
    if (arr[i]) arr[i].slot = slots[i] || 'afternoon';
  }
};
_assign_slots(SISTER_SCENES, ['afternoon', 'afternoon', 'night', 'morning', 'night', 'afternoon']);
_assign_slots(KNIGHTS_SCENES, ['afternoon', 'afternoon', 'afternoon', 'afternoon', 'night', 'afternoon', 'morning', 'afternoon']);
_assign_slots(HOLY_SCENES, ['afternoon', 'afternoon', 'night', 'afternoon', 'afternoon', 'afternoon', 'morning', 'morning']);
_assign_slots(DRAGON_SCENES, ['afternoon', 'afternoon', 'afternoon', 'afternoon', 'afternoon', 'night']);
_assign_slots(EXPEDITION_WORKSHOP_SCENES, ['afternoon', 'afternoon', 'night', 'afternoon']);
_assign_slots(EXPEDITION_SANCTUM_SCENES, ['night', 'morning', 'night', 'afternoon']);
_assign_slots(EXPEDITION_VALKYRIE_SCENES, ['afternoon', 'afternoon', 'afternoon', 'afternoon']);
_assign_slots(BATH_SCENES, ['afternoon', 'morning', 'afternoon', 'afternoon', 'morning', 'morning']);

async function run_group_bonds_daily(rand = default_rand, slot = null) {
  // 门 1：每 2 天判定一次
  if (era_flag.day_count % 2 !== 0) {
    return false;
  }
  // 门 2：当日防重
  const last_day = era0('global:dsc_bonds_last');
  if (last_day === era_flag.day_count) {
    return false;
  }

  const slot_ok = (fn) => !slot || (fn.slot || 'afternoon') === slot;

  // 收集所有具备演出条件的专属剧情组（严格按单幕 req 全部在城待机 + 时段过滤）
  const candidates = [];

  // 1. 姐妹组（17 玛奥 × 24 莉莉）
  const valid_sister = SISTER_SCENES.filter((fn) => is_group_ready(fn.req) && slot_ok(fn));
  if (valid_sister.length > 0) {
    candidates.push(async () => {
      const raw_slot = era0('global:bonds_sister_slot');
      const scene = valid_sister[raw_slot % valid_sister.length];
      await scene();
      era.set('global:bonds_sister_slot', raw_slot + 1);
      apply_bonds_reward(scene.req);
    });
  }

  // 2. 四骑士组
  const valid_knights = KNIGHTS_SCENES.filter((fn) => is_group_ready(fn.req) && slot_ok(fn));
  if (valid_knights.length > 0) {
    candidates.push(async () => {
      const raw_slot = era0('global:bonds_knights_slot');
      const scene = valid_knights[raw_slot % valid_knights.length];
      await scene();
      era.set('global:bonds_knights_slot', raw_slot + 1);
      apply_bonds_reward(scene.req);
    });
  }

  // 3. 圣神组
  const valid_holy = HOLY_SCENES.filter((fn) => is_group_ready(fn.req) && slot_ok(fn));
  if (valid_holy.length > 0) {
    candidates.push(async () => {
      const raw_slot = era0('global:bonds_holy_slot');
      const scene = valid_holy[raw_slot % valid_holy.length];
      await scene();
      era.set('global:bonds_holy_slot', raw_slot + 1);
      apply_bonds_reward(scene.req);
    });
  }

  // 4. 龙姬与女仆组
  const valid_dragon = DRAGON_SCENES.filter((fn) => is_group_ready(fn.req) && slot_ok(fn));
  if (valid_dragon.length > 0) {
    candidates.push(async () => {
      const raw_slot = era0('global:bonds_dragon_slot');
      const scene = valid_dragon[raw_slot % valid_dragon.length];
      await scene();
      era.set('global:bonds_dragon_slot', raw_slot + 1);
      apply_bonds_reward(scene.req);
    });
  }

  // 5. 远征首领跨界域羁绊组
  const all_expedition_scenes = [
    ...EXPEDITION_WORKSHOP_SCENES,
    ...EXPEDITION_SANCTUM_SCENES,
    ...EXPEDITION_VALKYRIE_SCENES,
  ];
  const valid_expedition = all_expedition_scenes.filter((fn) => is_group_ready(fn.req) && slot_ok(fn));
  if (valid_expedition.length > 0) {
    candidates.push(async () => {
      const raw_slot = era0('global:bonds_expedition_slot');
      const scene = valid_expedition[raw_slot % valid_expedition.length];
      await scene();
      const catHit = CHRONICLE_BOND_CATALOG.find((x) => x.scene === scene);
      if (catHit) call_handler('ach:codex_bond', catHit.id);
      era.set('global:bonds_expedition_slot', raw_slot + 1);
      apply_bonds_reward(scene.req);
    });
  }

  // 若有专属候选组，挑一组上演
  if (candidates.length > 0) {
    const chosen = candidates[rand(candidates.length)];
    await chosen();
    era.set('global:dsc_bonds_last', era_flag.day_count);
    return true;
  }

  // 兜底泛用组：按时段过滤 BATH_SCENES
  const valid_bath = BATH_SCENES.filter((fn) => slot_ok(fn));
  if (valid_bath.length === 0) return false;
  const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
  const ready = added.filter((c) => is_group_ready([c]) && c > 0);
  if (ready.length >= 2) {
    const c1 = ready[rand(ready.length)];
    const remain = ready.filter((c) => c !== c1);
    const c2 = remain[rand(remain.length)];
    const pslot = rand(valid_bath.length);
    await valid_bath[pslot]([c1, c2]);
    apply_bonds_reward([c1, c2]);
    era.set('global:dsc_bonds_last', era_flag.day_count);
    return true;
  }
  return false;
}

register('据点多人羁绊(晨)', (rand) => run_group_bonds_daily(rand, 'morning'), { slot: 'morning', interactive: false, priority: 55, group: 'bonds', key: '据点多人羁绊' });
register('据点多人羁绊(午)', (rand) => run_group_bonds_daily(rand, 'afternoon'), { slot: 'afternoon', interactive: false, priority: 60, group: 'bonds', key: '据点多人羁绊' });
register('据点多人羁绊(夜)', (rand) => run_group_bonds_daily(rand, 'night'), { slot: 'night', interactive: false, priority: 50, group: 'bonds', key: '据点多人羁绊' });


const CHRONICLE_BOND_CATALOG = [
  { id: 1, group: "魔导军工与黑金内政组", title: "攻城器械超导改造", members: "菲娅 × 白梅花 × 薇薇安", scene: EXPEDITION_WORKSHOP_SCENES[0] },
  { id: 2, group: "魔导军工与黑金内政组", title: "社恐塔主与小皇女的玩偶同盟", members: "菲娅 × 薇薇安", scene: EXPEDITION_WORKSHOP_SCENES[1] },
  { id: 3, group: "魔导军工与黑金内政组", title: "魔城军费与黑金对账", members: "露露姆 × 黑方片 × 克拉拉", scene: EXPEDITION_WORKSHOP_SCENES[2] },
  { id: 4, group: "魔导军工与黑金内政组", title: "账房修女与沙海舞姬的生意经", members: "克拉拉 × 奈菲尔", scene: EXPEDITION_WORKSHOP_SCENES[3] },
  { id: 5, group: "堕天圣堂与极夜花宴组", title: "堕天圣堂的夜谈", members: "琼 × 嘉德 × 乌列尔", scene: EXPEDITION_SANCTUM_SCENES[0] },
  { id: 6, group: "堕天圣堂与极夜花宴组", title: "苦修圣袍与圣女祈祷", members: "琼 × 乌列尔", scene: EXPEDITION_SANCTUM_SCENES[1] },
  { id: 7, group: "堕天圣堂与极夜花宴组", title: "蔓越莓红酒与夜宴安可", members: "金红桃 × 梅露辛 × 伊丽莎白", scene: EXPEDITION_SANCTUM_SCENES[2] },
  { id: 8, group: "堕天圣堂与极夜花宴组", title: "魅魔温泉的歌舞竞艳", members: "金红桃 × 奈菲尔 × 梅露辛", scene: EXPEDITION_SANCTUM_SCENES[3] },
  { id: 9, group: "龙皇武巅与灵树茶会组", title: "龙皇与半神的校场演武", members: "普林希斯 × 赫尔薇尔 × 阿斯托莉亚", scene: EXPEDITION_VALKYRIE_SCENES[0] },
  { id: 10, group: "龙皇武巅与灵树茶会组", title: "龙尾保养与冷面武者", members: "银黑桃 × 普林希斯 × 赫尔薇尔", scene: EXPEDITION_VALKYRIE_SCENES[1] },
  { id: 11, group: "龙皇武巅与灵树茶会组", title: "药草温室的百花下午茶", members: "玛奥 × 莉莉 × 白露 × 椿", scene: EXPEDITION_VALKYRIE_SCENES[2] },
  { id: 12, group: "龙皇武巅与灵树茶会组", title: "树精大姐姐的午后膝枕", members: "白露 × 椿", scene: EXPEDITION_VALKYRIE_SCENES[3] },
];

module.exports = {
  CHRONICLE_BOND_CATALOG,
  resolve_bond_cid,
  run_group_bonds_daily,
  is_group_ready,
  apply_bonds_reward,
  SISTER_SCENES,
  KNIGHTS_SCENES,
  HOLY_SCENES,
  DRAGON_SCENES,
  EXPEDITION_WORKSHOP_SCENES,
  EXPEDITION_SANCTUM_SCENES,
  EXPEDITION_VALKYRIE_SCENES,
  BATH_SCENES,
};
