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
const { can_trigger_castle_daily } = require('#/event/daily-intimacy-gate');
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
      era0(`cflag:${cid}:1802`) < 1 &&
      era0(`cflag:${cid}:9392`) === 0 &&
      can_trigger_castle_daily(cid),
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
    era.print('据点厨房飘出一股麦饼焦香。莉莉卷起袖子按面团，玛奥蹲在灶口添柴，眼睛直往案板上瞄。');
    era.print('「玛奥，火小点，文火烤才会外酥里软。」');
    era.print('「当我是小孩吗？村里哪回烤饼不是我生火……不过闻着倒挺像老家。」');
    era.print('两姐妹撕开刚出炉的麦饼分着啃完，盘底连渣都没剩。');
  }),
  // 2. 身体检查 (17 玛奥[妹] + 24 莉莉[姐])
  with_req([17, 24], async () => {
    era.drawLine();
    era.print('午后卧房里，莉莉合上门拉住玛奥衣角。');
    era.print('「把衣领松开给姐姐瞧瞧。昨晚魔王大人……没下手太狠吧？」');
    era.print('「真没事啦，姐！那家伙凶是凶，也没真往死里折腾我。」');
    era.print('莉莉盯着妹妹锁骨上淡红的指印咬住下唇，替她揉了揉发酸的后腰：「受委屈了可不准瞒着姐姐。」');
  }),
  // 3. 深夜被窝耳语 (17 玛奥[妹] + 24 莉莉[姐])
  with_req([17, 24], async () => {
    era.drawLine();
    era.print('夜深了，石室油灯将熄，玛奥和莉莉挤在同一床被子里。');
    era.print('「莉莉姐，睡着没？一闭眼总觉得还在村口大槐树底下。」');
    era.print('「没呢。玛奥，你提到魔王大人时嗓门都在发软，是不是真动心了？」');
    era.print('「胡说！」玛奥把发烫的脸埋进枕头，手却攥紧了姐姐的指尖。');
  }),
  // 4. 院落散步 (17 玛奥[妹] + 24 莉莉[姐])
  with_req([17, 24], async () => {
    era.drawLine();
    era.print('清晨天井落下一束冷光。莉莉提壶给石阶旁的野草浇水，玛奥抱臂靠在石柱边。');
    era.print('「快看，石缝里居然长出老家那种小花了。」');
    era.print('「野草有什么稀奇……行吧，你喜欢的话我每天顺路帮着浇。」');
    era.print('莉莉抬手替妹妹拢好吹乱的红发，玛奥别扭地扭开脸，没躲。');
  }),
  // 5. 揉肩敷药 (17 玛奥[妹] + 24 莉莉[姐])
  with_req([17, 24], async () => {
    era.drawLine();
    era.print('傍晚从迷宫回来，莉莉坐在床沿捶腿，玛奥端着温水和草药膏推门进来。');
    era.print('「别乱动，我把腿上淤青给你揉开。」');
    era.print('「嘶……轻点呀玛奥，下手还是这么没轻重！」');
    era.print('玛奥放轻手劲把药膏推匀，姐妹俩对视一眼，都忍不住笑出声。');
  }),
  // 6. 双人释然 (17 玛奥[妹] + 24 莉莉[姐])
  with_req([17, 24], async () => {
    era.drawLine();
    era.print('走廊拐角，玛奥和莉莉正并排擦长椅。');
    era.print('「莉莉姐，要是往后都得留在这儿，你怪不怪我连累你？」');
    era.print('莉莉停下抹布揉了揉妹妹脑袋：「傻话。只要咱们姐妹在一块，哪儿都能过下去。」');
  }),
];

const KNIGHTS_SCENES = [
  // 1. 战术晨练（20 金红桃 + 21 银黑桃 + 22 黑方片 + 23 白梅花 全员）
  with_req([20, 21, 22, 23], async () => {
    era.drawLine();
    era.print('演武场上，四位圣灵骑士旧将一早便聚齐。银黑桃横刃格开金红桃重斩，黑方片在侧翼拉满弓弦，白梅花在场边递着布巾。');
    era.print('「招式没生锈嘛，黑桃。在魔王城反倒操练得更利索了？」金红桃挑眉。');
    era.print('「少废话，拔剑。」银黑桃冷着脸压低重心，「输的今晚给大伙烧热水。」');
  }),
  // 2. 擦甲与涂药（22 黑方片 + 23 白梅花）
  with_req([22, 23], async () => {
    era.drawLine();
    era.print('营房内，卸了重甲的黑方片龇牙咧嘴按着肩头，白梅花拿药膏帮她推拿后背。');
    if ((era.get('exp:22:73') || 0) === 0 && (era.get('mark:22:2') || 0) === 0) {
      era.print('「忍着点呀方片姐，旧伤不揉开，明天拿什么跟魔王叫板？」');
    } else {
      era.print('「忍着点呀方片姐，魔王大人昨晚下手重了些，人家替你揉开。」');
    }
    era.print('「痛痛痛！白梅花你轻点！我回头非跟魔王算这笔药费不可！」黑方片红着脸叫嚷。');
  }),
  // 3. 淫纹与刻印暗比（20 金红桃 + 21 银黑桃）
  with_req([20, 21], async () => {
    era.drawLine();
    era.print('内室屏风后，金红桃与银黑桃刚沐浴更衣，目光落在彼此小腹与腿侧若隐若现的印记上。');
    era.print('「小腹都蔓延到第三道了，魔王大人对你倒挺上心。」银黑桃哼了一声。');
    era.print('「彼此彼此。」金红桃坦荡挺胸，「你胸口那两枚红印也没比我浅多少。」');
  }),
  // 4. 贵族茶点（21 银黑桃 + 22 黑方片 + 23 白梅花）
  with_req([21, 22, 23], async () => {
    era.drawLine();
    era.print('午后圆桌旁，黑方片端详着瓷杯里的红茶：「地牢里泡出来的，水温倒还算合格。」');
    era.print('白梅花端上黄油酥饼眨眨眼：「嘴上嫌弃，杯子可一口没放下呢。」');
    era.print('银黑桃抿了一口清茶，没插话，顺手又拿了块酥饼。');
  }),
  // 5. 狂王与旧要塞（20 金红桃 + 21 银黑桃）
  with_req([20, 21], async () => {
    era.drawLine();
    era.print('深夜长廊，金红桃与银黑桃并肩靠在石栏边。');
    era.print('「当年在狂王麾下守要塞，睁眼就是兵器战报，谁料得到自己不过是枚弃子。」');
    era.print('「旧账别翻了。」银黑桃抱臂看远处魔云，「眼下这位虽然霸道好色，起码没拿咱们当耗材。」');
    era.print('两柄佩剑斜靠在石柱旁，夜风灌过回廊，带起一阵铁甲轻响。');
  }),
  // 6. 讨论魔王手段（20 金红桃 + 22 黑方片 + 23 白梅花）
  with_req([20, 22, 23], async () => {
    era.drawLine();
    era.print('休息室内，三位骑士凑在桌边压低了嗓门。');
    era.print('「你们发没发现，魔王大人近来手法越来越刁钻？简直像背过魅魔典籍。」黑方片耳根发红。');
    era.print('「何止背过，说不定女仆长就在背后手把手教呢。」白梅花掩唇轻笑。');
    era.print('金红桃摇摇头：「管魔王大人跟谁学的，反正咱们这身子早就栽进去了。」');
  }),
  // 7. 调教次晨互看（20 金红桃 + 21 银黑桃 + 22 黑方片 + 23 白梅花 全员）
  with_req([20, 21, 22, 23], async () => {
    era.drawLine();
    era.print('清晨走廊里，四位女骑士先后推门出来，步子全都带着掩不住的酸软。');
    era.print('四人迎面撞上，齐齐僵住半秒。');
    era.print('「看什么看！昨晚又不止我一个叫了那么久！」黑方片恼羞成怒扯紧披风。');
    era.print('银黑桃干咳一声扭头就走，金红桃和白梅花忍着笑跟在后头去领早饭。');
  }),
  // 8. 骑士宣誓（20 金红桃 + 21 银黑桃 + 22 黑方片 + 23 白梅花 全员）
  with_req([20, 21, 22, 23], async () => {
    era.drawLine();
    era.print('大厅正中，四柄佩剑重重搭在一处。');
    era.print('「旧约已随四方要塞一同作废。」金红桃沉声开口。');
    era.print('「往后我们的剑与身躯，只为魔王一人而战。」');
    era.print('四人各自收剑归鞘，不再回头看往日徽记。');
  }),
];

const HOLY_SCENES = [
  // 1. 晨祷（31 琼 + 33 嘉德）
  with_req([31, 33], async () => {
    era.drawLine();
    era.print('礼拜室内，精灵圣女琼双手合十跪在圣像前低声念诵大海女神的祷词。嘉德抱臂悬在半空。');
    era.print('「琼，脊背挺直。天界的礼数容不得半点松懈。」');
    era.print('「是，嘉德大人。只要大海女神仍垂怜此地，琼愿一直跪着祈祷。」');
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
    era.print('深夜祈祷室里，嘉德盯着掌心渐深的魔力印记，脸色阴沉。');
    era.print('「天界众神究竟在看什么？竟任由魔王如此亵渎。」');
    era.print('琼端来温水轻声劝道：「大海女神教导我们先护住眼前人。嘉德大人，先喝口水吧。」');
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
    era.print('总务室里，露露姆翻开厚账本，普林希斯端坐案前，黑眸平静地看着那串数字。');
    era.print('「普林希斯殿下，本月您吃掉了三车烤牛肉和八桶烈酒，折算金币的话……」');
    era.print('「古龙食量本就如此。」普林希斯坦然应声，「待我魔力复原，龙巢宝石任你挑。」');
  }),
  // 2. 甜点顺毛（32 普林希斯 + 37 露露姆）
  with_req([32, 37], async () => {
    era.drawLine();
    era.print('露露姆端来刚出炉的焦糖苹果派，搁在正闭目养神的普林希斯手边。');
    era.print('「加了三勺蜂蜜，女仆长秘方哦♪」');
    era.print('普林希斯睁开黑眸嗅了嗅，干脆切下一块送进嘴里：「甜度刚好，多谢款待。」');
  }),
  // 3. 龙鳞擦拭（32 普林希斯 + 37 露露姆）
  with_req([32, 37], async () => {
    era.drawLine();
    era.print('露露姆跪坐在普林希斯身后，拿羊毛刷仔细清理她背上的鳞甲与龙角。');
    era.print('「纯血古龙的鳞片真亮呢，照着灯跟金子一样。」');
    era.print('「角根那里放慢些。」普林希斯低声道，「那里受力太重会发痒。」');
  }),
  // 4. 影武者做家务（34 葵希罗 + 37 露露姆）
  with_req([34, 37], async () => {
    era.drawLine();
    era.print('走廊里，露露姆抱出一摞刚晒干的床单，想顺手拉葵希罗搭把手。');
    era.print('「葵希罗小姐力气大，帮老臣把这几床被套抖开叠平吧♪」');
    era.print('葵希罗连手都没伸，反手拔出细剑挑断床单边上一根线头，嗤笑：「找我折床单？女仆长，你是不是搞错了什么？」');
    era.print('「我绝不侍奉任何主子，家务活你自己留着玩。」她说完插剑入鞘，大摇大摆晃进了演武场。');
  }),
  // 5. 金库防盗（32 普林希斯 + 34 葵希罗 + 37 露露姆）
  with_req([32, 34, 37], async () => {
    era.drawLine();
    era.print('金库大门前，普林希斯审视着地面的警戒阵纹：「太粗糙了，至少该补两道重力陷阱。」');
    era.print('葵希罗靠着石柱把玩细剑，斜睨通风口：「装什么陷阱？真有毛贼敢摸进来，留给我练手正好。」');
    era.print('露露姆叹着气往账册里添了行修缮预算：「两位手下留情，别先把金库门拆了呀。」');
  }),
  // 6. 谈论魔王（32 普林希斯 + 34 葵希罗 + 37 露露姆）
  with_req([32, 34, 37], async () => {
    era.drawLine();
    era.print('深夜茶水间，三人各自端着杯子歇脚。');
    era.print('「主君批完公文把宵夜全吃光了呢♪」露露姆笑得满足。');
    era.print('普林希斯抿了口茶：「阁下昨晚顺手摸了我的龙角，倒也没越矩。」');
    era.print('葵希罗晃着烈酒杯嗤笑：「你们俩真够乖的。我倒盼着那怪物下手再狠点，不然多无聊。」');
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
    era.print('总务账房内，算盘珠子噼啪响成一片。');
    era.print('克拉拉指着羊皮卷笑道：「这批攻城器械走极北黑金渠道打了八五折，顺手拆借还赚回三千金币利息哦♪」');
    era.print('黑方片瞪大眼：「你拨算盘比挥大剑还狠！难怪魔王夸你是活财神。」');
    era.print('露露姆干脆盖下红章：「省下的军费正好添置新茶具和宵夜。」');
  }),
  // 4. 账房修女与沙海舞姬的生意经（1002 克拉拉 + 1003 奈菲尔）
  with_req([1002, 1003], async () => {
    era.drawLine();
    era.print('黄金赌场包厢内，克拉拉与奈菲尔凑在一起清点金币匣。');
    era.print('奈菲尔晃着脚踝金铃：「妾身在台上跳一曲蜃楼舞，闯进来的冒险者连买命钱都乖乖掏出来♪」');
    era.print('克拉拉眯起狐狸眼：「奈菲尔姐姐台前惑心，人家后台放贷抽成，金库想不爆满都难！」');
  }),
];

// 6. 堕天圣堂与极夜花宴组（图9乌列尔 1009 / 图7伊丽莎白 1007 / 图6梅露辛 1006 / 图3奈菲尔 1003 × 嘉德 33 / 琼 31 / 金红桃 20）
const EXPEDITION_SANCTUM_SCENES = [
  // 1. 堕天圣堂的夜谈（31 琼 + 33 嘉德 + 1009 乌列尔）
  with_req([31, 33, 1009], async () => {
    era.drawLine();
    era.print('深夜回廊下，三位圣职者难得聚在一处。');
    era.print('乌列尔双手合十，脸颊泛红：「无论苦修还是魔王大人的责罚，只要能让灵魂战栗，便是福音。」');
    era.print('嘉德抖了抖羽翼冷哼：「你在审判庭可没这么狂热！本宫只是顺应强者法则罢了。」');
    era.print('琼替两人斟满花茶，轻声道：「先喝杯热茶压压心火吧。」');
  }),
  // 2. 苦修圣袍与圣女祈祷（31 琼 + 1009 乌列尔）
  with_req([31, 1009], async () => {
    era.drawLine();
    era.print('晨光刚落进礼拜堂，琼正替乌列尔缝补扯破的衣襟。');
    era.print('「乌列尔大人每回领完试炼回来，袍子都破得厉害……」琼小声叹气。');
    era.print('乌列尔庄严挺胸，嗓音却发颤：「那是魔王赐予本审判官的试炼印记，下次请直接改活扣！」');
  }),
  // 3. 蔓越莓红酒与夜宴安可（20 金红桃 + 1006 梅露辛 + 1007 伊丽莎白）
  with_req([20, 1006, 1007], async () => {
    era.drawLine();
    era.print('晚宴厅烛火摇曳，梅露辛站在长桌旁试唱新编的魔界小夜曲。');
    era.print('伊丽莎白晃着高脚杯：「哼，这伴奏勉强配得上本伯爵的夜宴品味。」');
    era.print('金红桃凑近一闻，掩唇轻笑：「原来血族女伯爵杯里装的是蔓越莓甜汁？要不要我再给你续一杯？」');
    era.print('伊丽莎白瞬间涨红脸露出小虎牙：「闭嘴！」梅露辛在旁笑得直拍桌。');
  }),
  // 4. 魅魔温泉的歌舞竞艳（20 金红桃 + 1003 奈菲尔 + 1006 梅露辛）
  with_req([20, 1003, 1006], async () => {
    era.drawLine();
    era.print('水雾弥漫的温泉池畔，奈菲尔随着水波扭腰起舞，梅露辛以塞壬颤音和鸣。');
    era.print('金红桃倚在汉白玉池壁边抚掌：「沙海舞姬配深海歌姬，今晚魔王大人可要挑花眼了。」');
  }),
];

// 7. 龙皇武巅与灵树茶会组（图10阿斯托莉亚 1010 / 图8赫尔薇尔 1008 / 图5椿 1005 / 图1白露 1001 × 普林希斯 32 / 银黑桃 21 / 玛奥 17 / 莉莉 24）
const EXPEDITION_VALKYRIE_SCENES = [
  // 1. 龙皇与半神的校场演武（32 普林希斯 + 1008 赫尔薇尔 + 1010 阿斯托莉亚）
  with_req([32, 1008, 1010], async () => {
    era.drawLine();
    era.print('校场气浪炸开，阿斯托莉亚的长枪与普林希斯、赫尔薇尔正面交锋后同时收势。');
    era.print('阿斯托莉亚颔首：「古龙王族与白龙脊的铁壁，难怪魔王能踏平诸界。」');
    era.print('普林希斯拍拍手灰：「你的破界枪术也不差，改日再打过。」');
    era.print('赫尔薇尔抱剑行礼：「能与二位同列军阵，荣幸之至。」');
  }),
  // 2. 龙尾保养与冷面武者（21 银黑桃 + 32 普林希斯 + 1008 赫尔薇尔）
  with_req([21, 32, 1008], async () => {
    era.drawLine();
    era.print('武具整备室里，普林希斯拿精油刷帮赫尔薇尔打理尾鳞。');
    era.print('「尾根逆鳞得用温水敷过才不发麻。虽然阁下每次偏爱抓这儿。」');
    era.print('赫尔薇尔耳根瞬间发红：「……多谢皇女殿下指点。」一旁擦刀的银黑桃闷笑一声没抬头。');
  }),
  // 3. 药草温室的百花下午茶（17 玛奥 + 24 莉莉 + 1001 白露 + 1005 椿）
  with_req([17, 24, 1001, 1005], async () => {
    era.drawLine();
    era.print('药草温室阳光正好，玛奥与莉莉端来蜂蜜麦饼，白露与椿泡好安神花茶。');
    era.print('白露捧着茶杯小声说：「有两位姐姐陪着晒药，温室一点都不吓人了。」');
    era.print('椿一把把白露和玛奥揽进丰软怀里：「闻着麦饼花香，妾身又要犯困啦♪」');
  }),
  // 4. 树精大姐姐的午后膝枕（1001 白露 + 1005 椿）
  with_req([1001, 1005], async () => {
    era.drawLine();
    era.print('温室藤蔓吊床上，刚配完伤药的白露枕在椿大腿上打盹。');
    era.print('椿慢悠悠顺着白露的绿麻花辫，她睡梦里往暖处蹭了蹭，呼吸带着清甜药香。');
  }),
];

const BATH_SCENES = [
  // 1. 大澡堂搓背
  async (cids) => {
    era.drawLine();
    era.print('大浴池热气腾腾，几位姑娘浸在泉水里舒展筋骨。');
    era.print(`${chara_callname(cids[0])}拿丝瓜布替${chara_callname(cids[1])}搓背，水声哗啦作响。`);
    era.print('「水温正好，骨头都酥开了，再多泡会儿吧。」');
  },
  // 2. 厨房夜宵
  async (cids) => {
    era.drawLine();
    era.print('清晨储藏室传出窸窣动静。');
    era.print(`${chara_callname(cids[0])}推柜清点食材，正好撞见摸来找奶酪的${chara_callname(cids[1])}。`);
    era.print('两人大眼瞪小眼僵了两秒，干脆各掰一半干酪蹲在门口分着吃了。');
  },
  // 3. 走廊互助
  async (cids) => {
    era.drawLine();
    era.print(`长廊台阶前，${chara_callname(cids[0])}抱着一摞换洗衣物，${chara_callname(cids[1])}快步上前分走一半。`);
    era.print('「谢了。这城里看着冷清，有伴照应着倒顺手不少。」');
  },
  // 4. 前辈开导
  async (cids) => {
    era.drawLine();
    era.print(`庭院长椅上，${chara_callname(cids[0])}拍了拍刚入城不久的${chara_callname(cids[1])}手背。`);
    era.print('「别死拧着。摸清魔王脾气后，日子好过得多。」');
    era.print(`${chara_callname(cids[1])}咬着唇点点头，攥紧的指节松开几分。`);
  },
  // 5. 酒馆小酌
  async (cids) => {
    era.drawLine();
    era.print('晨间休息室壁炉生着旺火，几位姑娘端着温果茶小酌。');
    era.print(`几杯下肚，${chara_callname(cids[0])}靠在${chara_callname(cids[1])}肩头嘀咕起旧事，杯盏相碰叮当作响。`);
  },
  // 6. 晨光梳妆
  async (cids) => {
    era.drawLine();
    era.print('梳妆镜前，姑娘们互相打理头发。');
    era.print(`${chara_callname(cids[0])}拿木梳替${chara_callname(cids[1])}顺开蓬乱发丝，系上水蓝丝带。`);
    era.print('「行了，精神多了。」两人收起梳子各自出门当值。');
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
