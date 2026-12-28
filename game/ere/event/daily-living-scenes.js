/**
 * @file 据点日常剧情池（2026-10-24 日常剧情加厚 · A 类）：A3 同屋闲聊 +
 *   A5 反抗者的夜动静（工位 2 唯一落点）。
 *
 * == 挂载点 ==
 *
 * 本模块装载时向 `event/daily-scenes.js` 注册四场日常：
 * 午后为同屋闲聊、修罗场与劝降剧场；夜间为反抗动静、寝宫门外争宠。
 * 各场均参与对应时段的候选调度，不保证触发。
 * 公开入口最外层 try/catch 兜底，日常剧情是增益层，异常绝不上抛。
 *
 * == A3 同屋闲聊（低频重复） ==
 *
 *   - 门 1：`era_flag.day_count % 3 === 0` 才判定（其余日静默返回）；
 *   - 门 2：当日已演过不再演，冷却位 `global:dsc_chat_last` 存上次
 *     day_count（两段键无条件写、无需建桶，era.get 缺省 0）；
 *   - 候选池：名册中任意两个不同角色，都满足 cid>0、存活
 *     （base:{cid}:0 > 0）、在据点待机（cflag:{cid}:1 == 0）；
 *     角色 0（魔王）不进池。池不足两人静默；
 *   - 演法：抽一对，旁白开场收尾 + 两人各一两句短台词（共 3-6 行），
 *     题材按两人状态择优（多条命中取随机）：
 *       1 两人都带爱慕（talent:85）→ 聊魔王，互相打趣；
 *       2 一人淫乱（talent:76）一人普通 → 普通那个被带偏又害羞；
 *       3 一人带反抗刻印（mark:3 > 0）→ 冷言冷语，另一个打圆场；
 *       4 一人妊娠（talent:153）→ 被照顾；
 *       5 一人快乐刻印 ≥2（mark:1）→ 精神焕发被吐槽；
 *       6 两人 cflag:505（勇者击破数）> 0 → 聊旧战伤药（方案表允许的
 *         简化近似：用击破数当「上过阵」的凭据，不读侵攻历史）；
 *       7 夜间各自做活的安静场面（纯旁白，兜底池）；
 *       8 饭菜/天气/伤药（纯通用，兜底池）。
 *     1-6 无一命中时在 7/8 里掷一枚。
 *
 * == A5 反抗者的夜动静（低频重复） ==
 *
 *   - 候选：名册中带反抗刻印（mark:3 ≥ 2）的角色，同 A3 的存活/待机
 *     过滤（看守的报告只发生在据点里，侵攻中/不在的人无从报起）；
 *   - 冷却 5 日：`portcflag:{cid}:日常反抗动静` 存上次演出日（day_count），
 *     该键已在 yml/PortCFlag.yml 登记（id 23，池接线者预留）；
 *   - 冷却过了再掷 `rand(3) === 0` 才演（低频）；掷空不清冷却，次日再掷；
 *   - 演法：看守来报夜里动静的 2-4 行小场面，收在魔王的一句处置犹豫上；
 *     一次夜间至多演一人。纯演出，不改刻印不改状态。
 *
 * == 口上口径 ==
 *
 * 直接引语只给十一名有专属口上的角色（17 玛奥 k5 / 20 金红桃 k7 /
 * 21 银黑桃 k8 / 22 黑方片 k9 / 23 白梅花 k10 / 24 莉莉 k11 /
 * 31 琼 k901 / 32 普林希斯 k902 / 33 嘉德 k903 / 34 葵希罗 k34 / 35 菲娅 k19），
 * 各角色自称/称呼/口癖以各口上文件既有正文为准（k903 的「本宫」、k11 的
 * 「姐姐」、k34 的「您」、k19 的「主人」「的说」、k901 的「您」软糯请求式、
 * k902 写死「本小姐」傲娇龙姬等）；无专属口上的角色一律走旁白转述，
 * 不给引号台词。台词与旁白不写死角色名，一律 `chara_callname` 取名。
 *
 * 文案红线：破折号零、冒号引导零、无「不是A而是B」、无排比腔、
 * 无开发腔词；场景只做演出，不动经济与数值。
 */

'use strict';

const era = require('#/era-electron');
const { SCENE, with_scene } = require('#/page/components/scene-background');
const era_flag = require('#/era-utils/era-flag');
const { with_style } = require('#/utils/text-style');
const { chara_callname } = require('#/utils/callname-utils');
const { register } = require('#/event/daily-scenes');
const { apply_daily_favor } = require('#/event/daily-intimacy-gate');
const { log_caught_error } = require('#/utils/safe-catch');

/** 素质号：恋慕/爱慕（event-endcheck.js:189 口径「TALENT:85 恋慕」） */
const TALENT_LOVE = 85;
/** 素质号：淫乱 */
const TALENT_LEWD = 76;
/** 素质号：妊娠 */
const TALENT_PREG = 153;
/** 刻印号：快乐 */
const MARK_JOY = 1;
/** 刻印号：反抗 */
const MARK_REBEL = 3;
/** A3 周期：每 3 日判定一次 */
const CHAT_EVERY = 3;
/** A5 冷却天数 */
const RESTLESS_COOLDOWN = 5;
/** A5 反抗刻印门槛 */
const RESTLESS_MARK_MIN = 2;
/** A3 当日防重冷却位（两段键，无需建桶） */
const CHAT_LAST_KEY = 'global:dsc_chat_last';
/** A5 冷却位（按角色挂 portcflag；yml/PortCFlag.yml id 23） */
const restless_key = (cid) => `portcflag:${cid}:日常反抗动静`;

/** 读缺省 0（#13：读未声明键返回 undefined） */
const get0 = (k) => era.get(k) || 0;
/** RAND:N 的缺省随机源（测试注入定值序） */
const default_rand = (n) => Math.floor(Math.random() * n);
/** 随机取一条（sabbath_day 先例的 pick） */
const pick = (list, rand) => list[rand(list.length)];

/**
 * 据点候选池：名册中 cid>0、存活（体力 base:0 > 0）、在据点待机
 * （cflag:1 == 0）的角色；角色 0（魔王）不进池。
 * @returns {number[]}
 */
function standby_roster() {
  const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
  return added.filter(
    (cid) =>
      cid > 0 &&
      get0(`base:${cid}:0`) > 0 &&
      get0(`cflag:${cid}:1`) === 0 &&
      get0(`cflag:${cid}:1710`) < 400 &&
      get0(`cflag:${cid}:1802`) < 1 &&
      get0(`cflag:${cid}:9392`) === 0,
  );
}

/* ════════════════════ A3 同屋闲聊 ════════════════════ */

/**
 * 有专属口上的九人语气库。键含义：
 *   love 闲聊魔王；lewd 起歪话头；shy 被带偏害羞；rebel 冷言冷语；
 *   peace 打圆场；preg 妊娠被照顾；care 照顾人；joy 精神焕发；
 *   tease 吐槽；war 聊旧战旧伤；daily 饭菜/天气/伤药。
 * 各条以 kojo/kojo-k*.js 既有正文的语气为准（自称、称呼、省略号停顿）。
 */
const VOICE = {
  17: {
    // 玛奥（K5）：边境农家红发小辣椒，嘴硬直爽，自称「我」，称「你/魔王大人」
    love: '「少瞎说！我只是瞧见魔王大人衣摆沾了灰，顺手替他掸两下罢了。」',
    lewd: '「喂，你脸红什么呀……商队话本后半截我也就扫了两眼，谁当真了！」',
    shy: '「住嘴啦笨蛋！再瞎起哄我拿木勺敲你了！」',
    rebel: '「哼，少假惺惺的。找着空子我照样翻墙回村！」',
    peace: '「行啦行啦，碗先搁这儿，先吃两口再吵！」',
    preg: '「今天嘴淡，想啃点酸梅……别告诉我姐。」',
    care: '「你坐着别晃！提水烧火这点活我早干顺手了。」',
    joy: '「今早那批杂粮饼一点没糊，连柴火都好劈了。」',
    tease: '「哟，今儿个没板着脸啊？太阳打西边出来了？」',
    war: '「药膏还剩半罐，抹上虽蛰得慌，总比留疤强。」',
    daily: '「明早我来和面烤饼，你去盯着灶膛，别让哥布林把锅烧穿了。」',
  },
  20: {
    // 金红桃（K7）：原圣灵骑士团总长，从容毒舌贵妇感，自称「我」，称「魔王大人/你」
    love: '「啊啦啊啦，魔王大人嘴上冷得像北门玄冰，挑茶的眼光倒是刁钻得很呢。」',
    lewd: '「呵呵，昨晚的梦啊……讨厌啦，凑这么近干什么，白日里可不兴讲。」',
    shy: '「讨厌啦，真是不知收敛，别拿这种话打趣我。」',
    rebel: '「呵呵，旧主的事早翻篇了。想看我低头，还早着呢。」',
    peace: '「啊啦，火气这么大可不好看。先喝盏热茶？」',
    preg: '「身子重了些，走路慢下来了。茶要趁热，别带硫磺味哦。」',
    care: '「靠垫垫在腰后头吧，这种精细活总不能指望魔物。」',
    joy: '「呵呵，今日没沾上火把油烟，看你都顺眼两分。」',
    tease: '「啊啦，笑得藏不住了，昨夜得了什么赏赐？」',
    war: '「北之砦留下的旧伤一阴天就发紧，抹点药膏也就过去了。」',
    daily: '「这壶茶总算没水垢味了。明天照这个火候再煮一壶。」',
  },
  21: {
    // 银黑桃（K8）：原南之砦忍众首领，假小子直球爽利，零「您」零第三人称自称
    love: '「魔王大人昨晚又批军报到半夜，哨兵换班都没抬头……哼，我可没在等。」',
    lewd: '「啧，别拿那种不正经的段子糊弄我。族里修行可不教这些！」',
    shy: '「闭嘴！再拿那种眼神盯我，我翻上梁去了！」',
    rebel: '「茶是苦的，日子也是。少废话。」',
    peace: '「行了，气性这么大管什么用？先喝口水。」',
    preg: '「……酸梅汤少了一碗。别的我不挑。」',
    care: '「水碗和干布搁这儿了，别放串位。就帮这一回。」',
    joy: '「南墙风顺，哥布林也没打呼噜，难得清净。」',
    tease: '「走路都带风？捡着好铁片了？算了，我不问。」',
    war: '「南之砦山风留下的老毛病，算不上伤。」',
    daily: '「今天的菌子汤没膻油味，勉强能喝。再盛半碗。」',
  },
  22: {
    // 黑方片（K9）：商贾千金逃婚大剑士，直爽军营调，自称「我」（禁本小姐），零「您」
    love: '「喂，魔王大人昨天巡校场多看了我两眼……咳，我只是顺手数了数！」',
    lewd: '「少拿这种荤话试探我！我一个抡大剑的，谁稀罕听这个！」',
    shy: '「住口！脸红是炉火烤的！再笑拿木剑比划比划！」',
    rebel: '「别冲我笑，膈应。要打去校场拿真家伙碰！」',
    peace: '「板着脸能瞪出花来？坐下喝口热茶消消火。」',
    preg: '「肚子里这小家伙力气倒大……别扶，我自己能走。」',
    care: '「台阶灰我顺手扫了。你歇着，别添乱。」',
    joy: '「今早把矮人虚高三成的矿砂账砍下来了，痛快！」',
    tease: '「哼歌都跑调了，昨夜偷喝果酒了吧？」',
    war: '「肩上这道是东之砦劈魔像蹭的，早结硬痂了。」',
    daily: '「看这云脚，傍晚准下雨。外头披风赶紧收了吧。」',
  },
  23: {
    // 白梅花（K10）：27岁眼镜魔导士，学术腔知性贪欢，自称「人家」，零「您」
    love: '「嘻嘻，人家只是记录魔王大人的作息规律，可不是特意在走廊等人的哦。」',
    lewd: '「夜深人静时心率加快很正常嘛……怎么，你不敢往下听？」',
    shy: '「咳！理论归理论，谁让你拿人家当样本的！」',
    rebel: '「嘻嘻，别误会。人家只是暂且按兵不动。」',
    peace: '「情绪波动太大会扰乱魔力回路的。先喝半杯茶吧。」',
    preg: '「走三步歇一步倒好，正好把西塔回廊的铭文核了一遍。」',
    care: '「最厚那只靠垫搬过来了。就当顺手做个照护记录。」',
    joy: '「今天的星象演算一遍就通，连镜片都没蒙灰。」',
    tease: '「走路都快转出法阵了，哪条术式让你这么得意？」',
    war: '「西之砦那回差点折在壕沟里，如今闻见药草味反倒亲切。」',
    daily: '「藏书室潮气重，卷轴边都卷了，趁没雨赶紧拿出来晒晒。」',
  },
  24: {
    // 莉莉（K11）：农家大姐，护妹实诚爱干净，自称「我/姐姐」，称「魔王大人/你」
    love: '「魔王大人昨晚多盛了半碗麦饭，看着胃口不错，我心里也踏实些。」',
    lewd: '「呀……大白天的讲这种话，害我手里帕子都差点掉水里。」',
    shy: '「别打趣我了……我哪接得住你这些话。」',
    rebel: '「玛奥在这儿，我就不会走。可要我低头，没那么容易。」',
    peace: '「茶凉了伤胃，先润润嗓子，有话慢慢说。」',
    preg: '「慢点走没事的，地砖滑，我扶着廊柱就成。」',
    care: '「热水和巾子备好了，刚用皂角漂过，干净着呢。」',
    joy: '「今儿日头足，晒好的床单带着皂角香，心里亮堂。」',
    tease: '「笑得藏不住了，厨房炖了什么合胃口的菜？」',
    war: '「当初拎着旧剑闯地牢，磕碰都是自己拿布条缠的。」',
    daily: '「这锅汤火候正好，等会儿给玛奥留一碗，免得她又啃冷饼。」',
  },
  31: {
    // 琼（K901）：海边精灵圣女，敬语严整，大海女神/潮汐/净水意象，自称「我/琼」，称「您/阁下」
    love: '「……阁下今日眉间松了些。只要您安稳，城里的风浪便算平息了。」',
    lewd: '「……那些失礼的念头，琼如今也难以压下。请容我静坐片刻。」',
    shy: '「……请别再望着我了。净水祷词都要念错了。」',
    rebel: '「……大海女神不曾回应。事已至此，多怨无益。」',
    peace: '「……都歇口气吧。热茶还温着。」',
    preg: '「……不必搀扶，琼自己能行。多谢照拂。」',
    care: '「……取了净水与布巾，先擦擦额角吧。」',
    joy: '「……今早默念潮汐祷词时，心里难得没有发紧。」',
    tease: '「……方才听你轻哼了一段，比昨日轻快多了。」',
    war: '「……我未曾握剑，只在入城那日见过撤回的伤兵。」',
    daily: '「……雨点敲在石窗上，倒像故乡圣殿外的涨潮声。」',
  },
  32: {
    // 普林希斯（K902）：古龙皇女，坦率冷静，禁「本小姐」禁「记账/账本」，自称「我/普林希斯」
    love: '「阁下待我坦荡，既不轻慢，也不作伪。古龙认准了强者，便不会生二心。」',
    lewd: '「龙族对血脉与欢愉从不遮掩，只是这类私事，不必拿来闲谈。」',
    shy: '「……别碰我角根。龙血往上涌，我怕收不住力道。」',
    rebel: '「败者有败者的分寸，但古龙不需要同情。」',
    peace: '「收手吧。内里相斗只会让外人看笑话。喝茶。」',
    preg: '「腹中幼崽血脉旺盛，动静大了些，无妨。」',
    care: '「水放石台边即可，我还不至于端不稳杯盏。多谢。」',
    joy: '「今日高塔风硬云薄，正适合舒展龙翼。」',
    tease: '「步子这么轻快，打赢演武还是得赏了？」',
    war: '「旧鳞下的伤痕是昔年搏杀的印记，早不疼了。」',
    daily: '「风向转潮了，入夜必有大雨，早些收衣服吧。」',
  },
  33: {
    // 嘉德（K903）：天界主神候补天使，骄矜毒舌爱表现，自称「本宫」，称「你/魔王大人」
    love: '「本宫肯屈尊替魔王大人留意茶水冷暖，已是破天荒的恩典了呢♪」',
    lewd: '「凡人夜里那些粗鄙消遣，本宫不过略知一二……怎么，想求教？」',
    shy: '「放肆！本宫只是随口点评，谁准你这么笑的！」',
    rebel: '「本宫肯接你这盏粗茶，是赏你颜面，休得寸进尺。」',
    peace: '「吵吵嚷嚷成何体统。本宫今日心情尚可，不计较了。」',
    preg: '「从前只当血脉是神谕差事，如今倒真被你们步步护着。」',
    care: '「拿去吧，这碗热汤是本宫让人温的，别浪费♪」',
    joy: '「高窗透进的光正好，连羽翼绒毛都顺滑不少♪」',
    tease: '「哦？笑成这样，昨夜得了什么好赏赐呀♪」',
    war: '「当年本宫亲临阵前，这点微末擦伤算不得什么。」',
    daily: '「汤火候勉强入口，就是碗太小气。再给本宫盛一碗。」',
  },
  34: {
    // 葵希罗（K34）：狂王影武者替身，满级抖S疯批乐子人，绝不卑微，禁「您/主人」
    love: '「哈，也就那个铁面魔王接得住我的杀意。待在这城里，比替狂王挡刀痛快。」',
    lewd: '「聊两句夜里的事就缩脖子？魔城里胆子都这么小？」',
    shy: '「嗤，省省力气吧，我可不会脸红。」',
    rebel: '「别摆说教架子。谁驯服谁还不一定。」',
    peace: '「要打去演武场拆魔像，干瞪眼多没意思。」',
    preg: '「怀着个小怪物确实碍事……不过谁敢惹我照样拧断脖子。」',
    care: '「水搁桌上了。我只是懒得看你晕在我眼前。」',
    joy: '「刚才三刀劈碎两具魔像靶子，骨头总算松快了。」',
    tease: '「笑成这样，昨夜把谁折腾哭了？说说看。」',
    war: '「疤多说明活得久。狂王当年没少拿我填死地。」',
    daily: '「汤还算热，盐少了点。能填肚子就够。」',
  },
  35: {
    // 菲娅（K904）：10岁幼公主，纯洁非色情日常陪伴口径，胆怯软弱，自称「我/菲娅」，极少「的说」
    love: '「主人今天没有赶菲娅走……刚才擦银壶，手都没抖。」',
    lewd: '「唔……姐姐们说的大人话，菲娅听不太懂。」',
    shy: '「呜……我不是故意偷听的，这就去帮后厨洗菜！」',
    rebel: '「石廊里太暗了……可我知道自己走不掉。」',
    peace: '「别吵了好不好……这块麦芽糖分你一半。」',
    preg: '「姐姐小心门槛呀，大殿石阶很高，容易绊倒。」',
    care: '「热水罐抱过来了，垫在脚边会暖和很多。」',
    joy: '「今早起得早，院墙根那株小草冒新芽了呢。」',
    tease: '「姐姐笑起来真好看，比画册里还要亮。」',
    war: '「以前听见警钟会发抖，现在待在城里没那么怕了。」',
    daily: '「雨停了的话，菲娅想去窗边看看云散了没有的说。」',
  },
  37: {
    // 露露姆（K905）：498岁上位魅魔老女仆长，侍奉五百年前故主本人，自称「露露姆」，称「您/魔王大人」
    love: '「守了空城四百九十八年，如今回廊里终于又听见魔王大人的脚步声了。」',
    lewd: '「咳……这本《调教典》只是替刚苏醒的您整理的手册，才不是闲书呀。」',
    shy: '「咿呀！四百多年没近身侍奉，手忙脚乱也是难免的！」',
    rebel: '「再对魔王大人使性子，今晚可就不留蜜糖饼给你了哦。」',
    peace: '「五百年前留下的旧瓷杯经不起摔，先喝口热红茶压压火吧。」',
    preg: '「小腹沉甸甸的，走路连尾巴都得收紧，生怕撞翻茶壶。」',
    care: '「热巾子和软垫备齐了，起居杂务交给老管事就好。」',
    joy: '「魔王大人刚才夸这壶红茶合心意，扫走廊都觉得脚下生风。」',
    tease: '「瞧你眉飞色舞的，莫不是昨夜得了魔王大人的偏宠？」',
    war: '「平日虽只管城务，真有不长眼的闯进来，魔术可不会手软。」',
    daily: '「刚出炉的蜜糖饼捂在食盒里，最大那块当然留给魔王大人。」',
  },
};

/**
 * 无专属口上的角色一律旁白转述（不进引号），键含义同 VOICE。
 * @type {Record<string, (n: string) => string>}
 */
const FALLBACK = {
  love: (n) => `${n}压低嗓音应了一句，话里绕不开魔王的名字。`,
  lewd: (n) => `${n}起了个带钩子的话头，说到一半自己先掩嘴笑了。`,
  shy: (n) => `${n}连忙摆手岔开话，脸颊却先透出红意。`,
  rebel: (n) => `${n}硬邦邦顶回一句，背脊绷得笔直。`,
  peace: (n) => `${n}没再接茬，只顺手把炭盆往两人中间挪了半寸。`,
  preg: (n) => `${n}扶着腰在石凳上坐稳，慢吞吞把毛毯拢紧。`,
  care: (n) => `${n}起身去拎热茶壶，回来时顺手挟了一只厚靠垫。`,
  joy: (n) => `${n}步子迈得轻快，嘴里断断续续哼着小调。`,
  tease: (n) => `${n}斜睨一眼，没拆穿，只跟着嗤笑出声。`,
  war: (n) => `${n}卷起衣袖露出一道旧疤，口吻倒是轻描淡写。`,
  daily: (n) => `${n}随口应了一声，拿筷尖轻轻磕了磕碗沿。`,
};

/** A3 各题材的开场旁白（两变体，落位时掷一） */
const CHAT_OPEN = {
  love: [
    (a, b) => `午后无事，${a}和${b}坐在石檐下剥豆子，话头绕着绕着就落到了你身上。`,
    (a, b) => `晚饭前的空当，${a}和${b}凑在廊下闲谈，没两句便提起了你的名字。`,
  ],
  lewd: [
    (a, b) => `${a}压低嗓子起了个话头，${b}起初还一本正经听着。`,
    (a, b) => `后院晾衣绳边，${a}凑近${b}耳畔，丢出一句只给一人听的私话。`,
  ],
  rebel: [
    (a, b) => `${a}靠着石柱望向城门，冷冰冰一句把场子冻住了。`,
    (a, b) => `${b}递过去的粗陶茶碗，${a}接是接了，脸色半分没松。`,
  ],
  preg: [
    (a, b) => `${a}在廊下避风处坐着晒日头，${b}搬了条矮凳凑过去。`,
    (a, b) => `${a}这几日步子慢了许多，${b}看在眼里没声张。`,
  ],
  joy: [
    (a, b) => `${a}今早哼着小调迈进偏厅，${b}抬眼把她上下扫了一遍。`,
    (a, b) => `${a}脚步轻快得反常，${b}眯眼瞧了两息没吭声。`,
  ],
  war: [
    (a, b) => `石桌上摊着两罐金疮药，${a}和${b}各守一罐，谁也不嫌气味冲鼻。`,
    (a, b) => `天色转阴，${a}和${b}的旧伤隐隐发紧，两人围着炭盆扯起了旧战。`,
  ],
  daily: [
    (a, b) => `灶上炖着一锅菌子汤，${a}和${b}守着火光有一搭没一搭地说话。`,
    (a, b) => `石院被急雨冲得发亮，${a}和${b}蹲在屋檐下避雨闲扯。`,
  ],
};

/** A3 各题材的收尾旁白（两变体，落位时掷一） */
const CHAT_CLOSE = {
  love: [
    (a, b) => `两人对望一眼，各自敛了笑声，谁也没再往下深说。`,
    (a, b) => `石阶上的豆壳堆了小半碟，你的名字被她们翻来覆去念叨了好几遍。`,
  ],
  lewd: [
    (a, b) => `${b}拎着篮子快步走开，${a}留在原地笑得肩膀直抖。`,
    (a, b) => `这场私语直到${b}红着脸转身躲进偏厅才算收尾。`,
  ],
  rebel: [
    (a, b) => `${b}陪着枯坐了片刻，没再多劝，天黑前各自回房。`,
    (a, b) => `话头断在半空，${b}只默默把炭盆往${a}脚边推近了些。`,
  ],
  preg: [
    (a, b) => `两人断断续续说着闲话，檐下斜影慢慢拖长。`,
    (a, b) => `${b}替${a}把毛毯压实，说话声也不自觉放低了几分。`,
  ],
  joy: [
    (a, b) => `${a}被盯得发窘，干咳一声，脚下的步子却依旧轻快。`,
    (a, b) => `${b}摇了摇头，低头抿了口茶，没再戳破她的好心情。`,
  ],
  war: [
    (a, b) => `聊到最后两人都笑出了声，旧账留在战场上，人总归还活着。`,
    (a, b) => `炭盆噼啪爆出一星火星，药罐盖子扣回原位，谁也没再提从前。`,
  ],
  daily: [
    (a, b) => `汤碗见了底，话头也就此打住，两人各自起身去忙活。`,
    (a, b) => `雨点敲着瓦檐，这顿闲扯一直拖到炉底炭火燃成白灰。`,
  ],
};

/** A3 兜底题材 7：夜间安静做活，纯旁白（整段两变体） */
const CHAT_QUIET_NIGHT = [
  (a, b) => [
    '入夜，偏厅只留一盏魔晶灯。',
    `${a}低头密密缝着披风开线的边角，${b}把白日晒干的药草分装进陶罐。`,
    '屋里无人开口，只有炭盆偶尔爆出一点轻响。',
    '灯油添过一回，两道人影静静落在石墙上。',
  ],
  (a, b) => [
    '后半夜的活计向来无声。',
    `${a}借着微光把几卷旧册子理齐，${b}将明早生火用的干柴码到灶边。`,
    '偶尔一人抬头，另一人恰好望过来，便各自垂眼继续手里的活。',
    '灯盏熄灭后，走廊外头只剩巡逻骷髅兵远去的骨响。',
  ],
];

/**
 * 按两人的状态挑闲聊题材（1-6 命中取随机，全落空在 7/8 里掷一枚）。
 * @param {number} a 角色 A
 * @param {number} b 角色 B
 * @param {(n: number) => number} rand
 * @returns {number} 题材号 1-8
 */
function pick_chat_topic(a, b, rand) {
  const both = (f) => f(a) && f(b);
  const exactly_one = (f) => Boolean(f(a)) !== Boolean(f(b));
  const is_love = (c) => get0(`talent:${c}:${TALENT_LOVE}`) > 0;
  const is_lewd = (c) => get0(`talent:${c}:${TALENT_LEWD}`) > 0;
  const is_rebel = (c) => get0(`mark:${c}:${MARK_REBEL}`) > 0;
  const is_preg = (c) => get0(`talent:${c}:${TALENT_PREG}`) > 0;
  const is_joy = (c) => get0(`mark:${c}:${MARK_JOY}`) >= 2;
  const is_vet = (c) => get0(`cflag:${c}:505`) > 0;

  const is_noble = (c) =>
    [8, 22, 25, 49, 53, 56, 59, 98, 101, 102, 104, 106].includes(get0(`talent:${c}:315`));
  const is_saint = (c) =>
    [2, 11, 12, 28, 29, 31, 42, 51, 55, 103].includes(get0(`talent:${c}:315`)) ||
    get0(`talent:${c}:202`) > 0 ||
    get0(`talent:${c}:206`) > 0 ||
    get0(`talent:${c}:214`) > 0;
  const has_dark_job = (c) => get0(`cflag:${c}:9320`) > 0;
  const is_kin = Boolean(detect_kinship(a, b) && detect_kinship(a, b).is_blood);

  const eligible = [];
  if (both(is_love)) eligible.push(1);
  if (exactly_one(is_lewd)) eligible.push(2);
  if (exactly_one(is_rebel)) eligible.push(3);
  if (exactly_one(is_preg)) eligible.push(4);
  if (exactly_one(is_joy)) eligible.push(5);
  if (both(is_vet)) eligible.push(6);
  if (exactly_one(is_noble)) eligible.push(9); // 9: 贵族高门与平民的出身反差闲聊
  if (both(is_saint) || (exactly_one(is_saint) && (is_love(a) || is_love(b)))) eligible.push(10); // 10: 昔日圣职者的动摇夜话
  if (is_kin) eligible.push(11); // 11: 血亲眷属同城私语
  if (has_dark_job(a) || has_dark_job(b)) eligible.push(12); // 12: 恶堕专属阶职心得交流
  if (eligible.length > 0) return eligible[rand(eligible.length)];
  return 7 + rand(2);
}

/**
 * 让角色开口：有专属口上的走语气库，其余旁白转述。
 * @param {number} cid 角色
 * @param {string} key 语气键（见 VOICE 注释）
 */
function speak(cid, key) {
  const bank = VOICE[cid];
  if (bank && bank[key]) {
    era.print(bank[key]);
    return;
  }
  era.print(FALLBACK[key](chara_callname(cid)));
}

/**
 * 渲染一场同屋闲聊（旁白开场收尾 + 两人各一两句短台词，共 3-6 行）。
 *
 * 开场/收尾旁白按「事主在前」写（起话头的、带刻印的、妊娠的那位是第一
 * 顺位），所以 2/3/4/5 四个题材先把两人按角色分位再落名，台词与旁白的
 * 人称才对得上；1/6/8 无分位，按抽取顺序即可。
 *
 * @param {number} topic 题材号 1-8
 * @param {number} a 角色 A
 * @param {number} b 角色 B
 * @param {(n: number) => number} rand
 */
async function render_chat(topic, a, b, rand) {
  // 角色分位：roles[0] 是旁白与台词都排在前面的「事主」位
  let roles;
  switch (topic) {
    case 2:
      roles =
        get0(`talent:${a}:${TALENT_LEWD}`) > 0
          ? [a, b]
          : [b, a];
      break;
    case 3:
      roles =
        get0(`mark:${a}:${MARK_REBEL}`) > 0 ? [a, b] : [b, a];
      break;
    case 4:
      roles =
        get0(`talent:${a}:${TALENT_PREG}`) > 0 ? [a, b] : [b, a];
      break;
    case 5:
      roles =
        get0(`mark:${a}:${MARK_JOY}`) >= 2 ? [a, b] : [b, a];
      break;
    default:
      roles = [a, b];
  }
  const n1 = chara_callname(roles[0]);
  const n2 = chara_callname(roles[1]);

  // [第一位的语气键, 第二位的语气键, 旁白键]
  const key_set = {
    1: ['love', 'love', 'love'],
    2: ['lewd', 'shy', 'lewd'],
    3: ['rebel', 'peace', 'rebel'],
    4: ['preg', 'care', 'preg'],
    5: ['joy', 'tease', 'joy'],
    6: ['war', 'war', 'war'],
    8: ['daily', 'daily', 'daily'],
  }[topic];

  await with_style('narrative', async () => {
    era.println();
    era.drawLine();

    if (topic === 7) {
      // 夜间安静做活：纯旁白，两拍
      const lines = pick(CHAT_QUIET_NIGHT, rand)(n1, n2);
      era.print(lines[0]);
      era.print(lines[1]);
      await era.waitAnyKey();
      era.print(lines[2]);
      era.print(lines[3]);
      await era.waitAnyKey(); // ADR-0009 段尾读键（event-k34 先例）
      return;
    }
    if (topic === 9) {
      const noble = [8, 22, 25, 49, 53, 56, 59, 98, 101, 102, 104, 106].includes(get0(`talent:${a}:315`)) ? a : b;
      const common = noble === a ? b : a;
      const nn = chara_callname(noble);
      const nc = chara_callname(common);
      era.print(`午后茶歇，出身高门的${nn}端着粗陶茶碗直皱眉，旁边的${nc}没忍住笑出了声。`);
      await era.waitAnyKey();
      era.print(`${nn}硬着头皮说只是不惯这股焦苦茶味，${nc}干脆掰了半块烤麦饼塞进她手里，教她怎么蘸着热汤吃。`);
      era.print(`等半块饼下肚，${nn}也没再提要换细瓷杯的事。`);
      await era.waitAnyKey();
      return;
    }
    if (topic === 10) {
      era.print(`晚钟落定，${n1}与${n2}在石廊下收拢着旧日戴过的圣徽与念珠。`);
      await era.waitAnyKey();
      era.print(`提起从前森严的戒律，再想想如今在魔王城里的日夜，两人对望一眼，谁也没先把话说破。`);
      era.print(`旧物件被一并装回木匣，扣上了铜锁。`);
      await era.waitAnyKey();
      return;
    }
    if (topic === 11) {
      era.print(`夜露渐重，身为至亲的${n1}与${n2}并肩坐在榻边互相梳通长发。`);
      await era.waitAnyKey();
      era.print(`${n1}替${n2}把被角压实，低声叮嘱她明早进殿候命时少出岔子。`);
      era.print(`烛芯轻轻一跳，两人吹灭灯盏，屋里很快静了下来。`);
      await era.waitAnyKey();
      return;
    }
    if (topic === 12) {
      const dark_c = get0(`cflag:${a}:9320`) > 0 ? a : b;
      const other_c = dark_c === a ? b : a;
      const nd = chara_callname(dark_c);
      const no = chara_callname(other_c);
      const djob = safe_job_label(dark_c);
      era.print(`偏殿露台上，已授衔【${djob}】的${nd}指尖摩挲着你赐下的魔纹徽记，朝${no}扬了扬下巴。`);
      await era.waitAnyKey();
      era.print(`${nd}凑近${no}耳畔，压低嗓子讲着地城迎击与殿内伺候的门道。`);
      era.print(`${no}听得颊边发红，却一字不落地记了下来。`);
      await era.waitAnyKey();
      return;
    }

    era.print(pick(CHAT_OPEN[key_set[2]], rand)(n1, n2));
    await era.waitAnyKey();
    speak(roles[0], key_set[0]);
    speak(roles[1], key_set[1]);
    await era.waitAnyKey();
    era.print(pick(CHAT_CLOSE[key_set[2]], rand)(n1, n2));
    await era.waitAnyKey(); // ADR-0009 段尾读键（event-k34 先例）
  });
}

/**
 * A3 同屋闲聊：每 3 日判定一次，据点待机两人凑一对闲谈。
 * 公开入口，最外层兜底。
 * @param {(n: number) => number} [rand] 随机源（[0,n) 整数；缺省均匀随机，
 *   测试注入定值序）
 * @returns {Promise<void>}
 */
async function dsc_chat(rand = default_rand, slot = 'afternoon') {
  try {
    const day = era_flag.day_count || 0;
    // 门 1：每 3 日判定一次
    if (day % CHAT_EVERY !== 0) return false;
    // 门 2：当日已演过不再演
    if (get0(CHAT_LAST_KEY) === day) return false;

    const pool = standby_roster();
    if (pool.length < 2) return false;

    // 抽一对不重复的角色
    const i = rand(pool.length);
    let j = rand(pool.length - 1);
    if (j >= i) j += 1;
    const a = pool[i];
    const b = pool[j];

    let topic = pick_chat_topic(a, b, rand);
    // 时段防穿帮：非夜晚不演晚钟(10)/夜深(11)，清晨不演午后茶歇(9)
    if (slot !== 'night' && (topic === 10 || topic === 11)) {
      topic = 0;
    }
    if (slot === 'morning' && topic === 9) {
      topic = 0;
    }
    await render_chat(topic, a, b, rand);
    // 演过才落冷却位（两段键无条件写、无需建桶）
    era.set(CHAT_LAST_KEY, day);
    return true;
  } catch (_) {
    /* 增益层兜底：闲聊演不成不算事故 */
    log_caught_error('event/daily-living-scenes:dsc_chat', _);
    return false;
  }
}

/* ════════════════════ A5 反抗者的夜动静 ════════════════════ */

/** 看守来报的几种夜动静（两到四行场面的第一行） */
const RESTLESS_REPORTS = [
  (n) => `看守来报，${n}昨夜在后廊站到三更，一直盯着院门方向。`,
  (n) => `看守来报，${n}夜里咬牙磨得咯吱响，隔着石墙都能听见。`,
  (n) => `看守来报，${n}以为四下无人，对着铁窗低声念了半宿旧词。`,
  (n) => `看守来报，${n}把干粮掰碎撒在鼠洞口，说是先混个脸熟，改日借路。`,
];

/** 魔王听完那一拍 */
const RESTLESS_MIDS = [
  () => '你听完，没让人退下。',
  () => '灯影里你沉默片刻，目光未离案头军报。',
  () => '这样的回报，这几日已经听过几回。',
  () => '你合上卷宗，指节在石案上轻叩了一下。',
];

/** 收在处置裁决上 */
const RESTLESS_VERDICTS = [
  () => '「先看着。」',
  () => '「再晾两日。」你冷声落下四个字。',
  () => '「不必惊动，加一道巡哨便是。」',
  () => '你抬眼吩咐看守把那段石廊的灯换亮些，其余一字未提。',
];

/**
 * 渲染一场反抗者的夜动静（2-4 行，收在魔王的冷峻裁决上）。
 * @param {number} cid 角色
 * @param {(n: number) => number} rand
 */
/** 11 位具名特殊战俘在反抗期（MARK:3 >= 2）的专属夜动静汇报 */
const UNIQUE_RESTLESS_REPORTS = {
  17: [
    (n) => `看守来报，${n}昨夜缩在草垫上闷头哭到半夜，梦里一直小声喊着「莉莉姐姐」。`,
    (n) => `看守来报，${n}趁夜深拿发卡去捅牢门锁孔，听见巡哨脚步又慌忙缩回墙根。`,
  ],
  20: [
    (n) => `看守来报，${n}昨夜倚着铁窗望了一宿北边夜空，指尖在石砖上抠出了浅痕。`,
    (n) => `看守来报，${n}撕下破披风的一角重新缠紧手腕，关在牢里仍端着亲卫队长的架势。`,
  ],
  21: [
    (n) => `看守来报，${n}昨夜倒挂在牢房横梁上闭目调息整宿，半点声息未漏。`,
    (n) => `看守来报，${n}趁巡夜换班默数守卫步点，手指一直在石壁上比划脱身路线。`,
  ],
  22: [
    (n) => `看守来报，${n}半夜对着空牢房挥拳踢腿练了两个时辰，嘴里咬牙切齿念着你的名号。`,
    (n) => `看守来报，${n}把铁链拽得哗啦作响，喊哑了嗓子才气呼呼趴回草垫睡死过去。`,
  ],
  23: [
    (n) => `看守来报，${n}昨夜借着铁窗微光，拿石子在地上反复推演结界薄弱点与脱逃概率。`,
    (n) => `看守来报，${n}摘下眼镜擦了半宿，低声念着西之砦的静心术式抵御魔气。`,
  ],
  24: [
    (n) => `看守来报，${n}昨夜一直贴着石壁听隔壁动静，生怕妹妹玛奥在里头受委屈。`,
    (n) => `看守来报，${n}把旧发带绕紧在手腕上，咬着嘴唇反复念叨绝不能在妹妹面前露怯。`,
  ],
  31: [
    (n) => `看守来报，${n}昨夜跪在冰冷石板上向大海女神低声祈祷到天明，膝盖冻得发青也没挪步。`,
    (n) => `看守来报，${n}夜里摩挲着随身干花轻叹，那双清冷的蓝眸里仍透着不肯低头的倔强。`,
  ],
  32: [
    (n) => `看守来报，${n}昨夜拿龙牙硬咬玄铁锁链，嘴角磨出血丝也没松口。`,
    (n) => `看守来报，${n}在石壁上用爪尖划出一道道深痕，冷声称古龙皇女绝不向弱者屈膝。`,
  ],
  33: [
    (n) => `看守来报，${n}昨夜试图催动残存神力灼烧禁魔手铐，洁白羽翼震落了几片染血翎羽。`,
    (n) => `看守来报，${n}整夜端坐在石床正中闭目养神，沦为阶下囚仍端着主神候补的架子。`,
  ],
  34: [
    (n) => `看守来报，${n}昨夜像一道没喘气的黑影坐在暗处，红瞳整宿未曾合眼。`,
    (n) => `看守来报，${n}无声卸开了半边脚镣，走到铁门前却自己停手，又把铁环扣了回去。`,
  ],
  35: [
    (n) => `看守来报，${n}昨夜抱着枕头小声抽泣到半夜，迷糊间喊着父王与母后。`,
    (n) => `看守来报，${n}夜里怕黑，把整个人缩进薄被发抖，见着看守却硬咬着牙不肯求饶。`,
  ],
};

async function render_restless(cid, rand) {
  const n = chara_callname(cid);
  const custom_pool = UNIQUE_RESTLESS_REPORTS[cid];
  await with_style('narrative', async () => {
    era.println();
    era.drawLine();
    era.print(pick(custom_pool || RESTLESS_REPORTS, rand)(n));
    await era.waitAnyKey();
    era.print(pick(RESTLESS_MIDS, rand)());
    era.print(pick(RESTLESS_VERDICTS, rand)());
    await era.waitAnyKey();
  });
}

/**
 * A5 反抗者的夜动静：反抗刻印 ≥2 的角色，冷却 5 日、掷中才演，
 * 一次夜间至多一人。纯演出，不改刻印不改状态。公开入口，最外层兜底。
 * @param {(n: number) => number} [rand] 随机源（[0,n) 整数；缺省均匀随机，
 *   测试注入定值序）
 * @returns {Promise<void>}
 */
async function restless_night(rand = default_rand) {
  try {
    const day = era_flag.day_count || 0;
    for (const cid of standby_roster()) {
      // 门 1：反抗刻印门槛
      if (get0(`mark:${cid}:${MARK_REBEL}`) < RESTLESS_MARK_MIN) continue;
      // 门 2：冷却 5 日（portcflag 存上次演出日）
      if (day - get0(restless_key(cid)) < RESTLESS_COOLDOWN) continue;
      // 门 3：掷中才演（掷空不清冷却，次日再掷）
      if (rand(3) !== 0) continue;
      await render_restless(cid, rand);
      era.set(restless_key(cid), day);
      return true; // 一次夜晚至多演一人
    }
    return false;
  } catch (_) {
    /* 增益层兜底：夜动静演不成不算事故 */
    log_caught_error('event/daily-living-scenes:restless_night', _);
    return false;
  }
}

/* ════════════════════ 0.5.3 扩展：修罗场、争宠与“恶堕前辈劝降新人”剧场 ════════════════════ */

const { family_get, search_family } = require('#/chara/chara-family');
const { get_look_info } = require('#/chara/look-info');
const { get_exclusive_profile,
  get_origin_faction, is_inner_circle, is_same_origin_faction, is_summoned_monster } = require('#/chara/chara-category');
const { chara } = require('#/facade/chara');
const { change_screen } = require('#/page/components/screen-change');
const era_exflag = require('#/era-utils/era-exflag');

const THEATER_LAST_KEY = 'global:dsc_theater_last';
const THEATER_CHARA_DAY_SLOT = 9315; // cflag:cid:9315 记录主动剧场触发日

/**
 * 判断角色是否已陷落（爱慕 85 或 淫乱 76）。
 * @param {number} cid
 * @returns {boolean}
 */
function is_fallen(cid) {
  return (
    get0(`talent:${cid}:${TALENT_LOVE}`) > 0 ||
    get0(`talent:${cid}:${TALENT_LEWD}`) > 0
  );
}

/**
 * 将角色过去职业（TALENT:315）归入五大出身反差组：
 *   1 = 王室高门/贵族千金
 *   2 = 圣洁教会/修女圣女巫女
 *   3 = 骑士武人/将门战姬
 *   4 = 魔导学院/学者炼金
 *   5 = 歌姬舞娘/市井其它
 * @param {number} cid
 * @returns {{ group: number, label: string }}
 */
function get_origin_group(cid) {
  const f = get_origin_faction(cid);
  const CODE_TO_GROUP = {
    demon_kin: 9,
    arcana_knights: 6,
    royal_noble: 1,
    church: 2,
    academy: 4,
    village: 7,
    shadow_guild: 8,
    adventurer: 5,
  };
  return { group: CODE_TO_GROUP[f.code] || 5, label: f.label };
}

/**
 * 检测两名角色之间的血缘或义亲关系。
 * 返回：{ is_blood: boolean, type_code: number, label: string, senior_first: [number, number] } | null
 */
function detect_kinship(a, b) {
  if (a <= 0 || b <= 0 || a === b) return null;
  // 位面首领（cflag:9387 >= 1）仅允许与自身亲生魔裔子女触发母女剧场，绝不与城内其他角色乱认亲姐妹
  const boss_a = get0(`cflag:${a}:9387`) >= 1;
  const boss_b = get0(`cflag:${b}:9387`) >= 1;
  const child_a = get0(`ex_talent:${a}:2`) !== 0 || get0(`talent:${a}:220`) !== 0;
  const child_b = get0(`ex_talent:${b}:2`) !== 0 || get0(`talent:${b}:220`) !== 0;
  if ((boss_a || boss_b) && !child_a && !child_b) return null;
  let rel = 0;
  try {
    rel = family_get(a, b);
  } catch (_) {
    rel = 0;
  }
  // 1=兄, 2=姊, 3=弟, 4=妹, 5=父, 6=母, 7=儿, 8=娘
  if (rel === 6) {
    // b 是 a 的母亲
    return { is_blood: true, type_code: 6, label: '母女', senior_first: [b, a] };
  }
  if (rel === 8) {
    // b 是 a 的女儿
    return { is_blood: true, type_code: 8, label: '母女', senior_first: [a, b] };
  }
  const is_canon_sisters =
    (a === 17 && b === 24) ||
    (a === 24 && b === 17) ||
    (a === 20 && b === 21) ||
    (a === 21 && b === 20) ||
    (a === 22 && b === 23) ||
    (a === 23 && b === 22) ||
    child_a ||
    child_b;
  if (rel === 2) {
    return {
      is_blood: is_canon_sisters,
      type_code: is_canon_sisters ? 2 : 9,
      label: is_canon_sisters ? '亲姐妹' : '同门义姐妹',
      senior_first: [b, a],
    };
  }
  if (rel === 4) {
    return {
      is_blood: is_canon_sisters,
      type_code: is_canon_sisters ? 4 : 9,
      label: is_canon_sisters ? '亲姐妹' : '同门义姐妹',
      senior_first: [a, b],
    };
  }
  if (rel > 0) {
    return { is_blood: true, type_code: rel, label: '血脉至亲', senior_first: [a, b] };
  }
  // 特殊固定姐妹组（如金红桃20/银黑桃21、黑方片22/白梅花23，或带 165村娘Ａ妹妹 / 171村娘Ｂ姐姐 素质）
  if (
    (a === 20 && b === 21) ||
    (a === 21 && b === 20) ||
    (a === 22 && b === 23) ||
    (a === 23 && b === 22)
  ) {
    const older = Math.min(a, b);
    const younger = Math.max(a, b);
    return { is_blood: true, type_code: 2, label: '亲姐妹', senior_first: [older, younger] };
  }
  try {
    if (search_family(a, 'BLOOD') === b || search_family(b, 'BLOOD') === a) {
      return { is_blood: true, type_code: 2, label: '血脉至亲', senior_first: [a, b] };
    }
  } catch (_) {
    /* ignore */
    log_caught_error('event/daily-living-scenes:detect_kinship', _);
  }
  // 次优检测：同种族且同出身的同门义姐妹
  const race_a = get0(`talent:${a}:314`);
  const race_b = get0(`talent:${b}:314`);
  const job_a = get0(`talent:${a}:315`);
  const job_b = get0(`talent:${b}:315`);
  if (job_a > 0 && job_a === job_b && race_a === race_b) {
    return { is_blood: false, type_code: 9, label: '同门义姐妹', senior_first: [a, b] };
  }
  return null;
}

/**
 * 专属角色争宠台词库（门外争宠修罗场使用）
 */
const RIVAL_VOICE = {
  17: '「喂，今晚轮到我替魔王大人铺床了！你往门里挤什么挤？」',
  20: '「啊啦，真巧呢。魔王大人今晚约好听我报北门防务，先来后到总该懂吧？」',
  21: '「哼，谁稀罕争这个！我只是顺路送茶……别拿点心盘怼我！」',
  22: '「今天是我先站门外的！就算是你，我也不让！」',
  23: '「嘻嘻，人家连今晚的观测记录都备齐了，自然该我先见魔王大人。」',
  24: '「那个……我刚补好魔王大人的披风，今晚能先让我进去吗？」',
  31: '「……今夜琼想留在您身侧。这一回，请恕我不能相让。」',
  32: '「既已定下先来后到，便没有半途退让的道理。今夜归我。」',
  33: '「本宫亲自屈尊到此，难道还要在门外干等？趁早退下♪」',
  34: '「哈，门外排起队了？让开，今晚魔王的乐子归我。」',
  35: '「呜……这杯热牛奶是菲娅端过来的，不可以抢走……」',
  37: '「寝殿规矩向来归露露姆管，今夜当然该由老臣先伺候魔王大人歇息。」',
};

/**
 * 专属角色劝降新人台词库（恶堕前辈劝降新人使用）
 */
const PERSUADE_VOICE = {
  17: '「别绷得跟木头似的！当初我也骂得比你凶，顺着魔王大人脾气来反倒省心。」',
  20: '「呵呵，你这副硬撑的模样真像从前的我。等尝过魔王大人的手段，就明白了。」',
  21: '「少瞪我！与其给狂王当弃子，不如留在魔王大人麾下痛快。别白受罪。」',
  22: '「别板着死人脸了！魔王大人伙食足、规矩直爽，低头一点不亏！」',
  23: '「按我推算，硬扛毫无胜算。趁早放下矜持向魔王大人低头才是最优解哦。」',
  24: '「听句实诚话，在城里硬顶只会吃苦头……顺着魔王大人低个头吧。」',
  31: '「……从前我也夜夜向大海女神祈祷。可如今令我心安的，早已是阁下了。」',
  32: '「收起无谓的倔强吧。古龙认强者为主从不耻辱，早些认清现实。」',
  33: '「呵呵，死撑的样子真难看。听本宫一句劝，学会取悦魔王大人总比发霉强♪」',
  34: '「啧，装什么正经？在这城里要么比魔王更狠，要么干脆认栽找乐子。」',
  35: '「不用太害怕的……主人虽不爱笑，只要乖乖听话就不会赶你走。」',
  37: '「别发抖啦，露露姆侍奉魔王大人近五百年，乖乖顺从比你想的体面得多。」',
};

/**
 * 11 位具名特殊战俘作为【被劝降的新人 (junior_cid)】时的专属动摇与反驳台词库
 */
const JUNIOR_PERSUADE_REACTION = {
  17: '「连你都替魔王说话了？我才不会变成你那副没出息的样子！」',
  20: '「啊啦，昔日的战士竟甘心做说客？收起劝词，我还没打算低头。」',
  21: '「……真难看。少废话，我可没那么容易动摇。」',
  22: '「少拿歪理糊弄我！我才不会被几顿饱饭收买……大概吧。」',
  23: '「精神防线被改写到这种程度了吗……可人家还没打算交筹码。」',
  24: '「连你都低头了吗……难道我这一趟闯进来，真的一点转机都没有？」',
  31: '「大海女神在上……为何听她这么说，琼心底竟会发颤？」',
  32: '「多说无益。你甘心臣服是你的事，我普林希斯没到折腰的地步。」',
  33: '「荒谬！本宫乃天界主神候补，岂会听你胡言乱语！」',
  34: '「哈，替魔王跑腿说教？叫你主子亲自来碰碰看。」',
  35: '「呜……姐姐看起来一点都不怕……乖乖听话，真的不会挨骂吗？」',
};

/**
 * 特殊同门/宿命组合的专属对手戏（当 [senior_cid, junior_cid] 命中时追加输出）
 */
function get_pair_persuade_dialogue(s, j) {
  if (s === 17 && j === 24) {
    return [
      '玛奥隔着铁栏攥住莉莉发凉的手腕，把脸贴到姐姐手背上：',
      '「莉莉姐姐，别再攥着旧剑了……魔王大人没亏待我。留下来陪我，咱们再也不分开好不好？」',
      '莉莉低头看着妹妹发亮的眼睛，紧绷的肩线一寸寸垮了下来：「玛奥……连你都这么说，叫我怎么狠得下心走啊……」',
    ];
  }
  if (s === 24 && j === 17) {
    return [
      '莉莉隔着栏杆理了理玛奥乱糟糟的红短发，声音压得很轻：',
      '「玛奥，别硬顶嘴了。姐姐替你试过深浅，乖乖听魔王大人的话，至少咱们俩都平安。」',
    ];
  }
  if ([20, 21, 22, 23].includes(s) && [20, 21, 22, 23].includes(j)) {
    return [
      `昔日并肩守着四方要塞的圣灵骑士同袍，如今一人已是魔王城内的得宠眷属，另一人却困在铁栏之后。`,
      `听着旧日同僚毫不避讳的现身说法，${chara_callname(j)}紧攥着栏杆的指节发白，一时竟找不出反驳的话。`,
    ];
  }
  if ((s === 31 && j === 33) || (s === 33 && j === 31)) {
    return [
      `同为神明阵营出身的两人隔栏相对，看着昔日守礼自持的同伴如今坦然谈起魔王的规矩，${chara_callname(j)}攥紧袖口，心底最后一点矜持晃了晃。`,
    ];
  }
  if ((s === 32 && j === 35) || (s === 35 && j === 32)) {
    return [
      `同具皇族血脉的两人四目相对，看着昔日矜贵的王室同道如今落落大方替魔王说项，${chara_callname(j)}垂下眼帘，半晌没接上话。`,
    ];
  }
  return null;
}

/**
 * 剧场一：【恶堕前辈调教/劝降新人】（带玩家 3 选 1 微裁决）
 * @param {number} senior_cid 已陷落前辈 ID
 * @param {number} junior_cid 未陷落新人 ID
 * @returns {Promise<number>}
 */
function safe_job_label(cid) {
  try {
    const { get_corrupted_title } = require('#/chara/chara-job-change');
    const c_title = get_corrupted_title(cid);
    if (c_title) return c_title;
  } catch (_) {}
  if ((era.get(`talent:${cid}:85`) || 0) === 1) return '魔宫专宠侍姬';
  if ((era.get(`talent:${cid}:76`) || 0) === 1) return '深渊淫魔宠姬';
  const raw = get_look_info(cid, '职业');
  if (raw && raw !== '无' && raw !== 'ERROR') return raw;
  return '魔宫宠姬';
}

function safe_prev_label(cid) {
  const prev = get_look_info(cid, '成为勇者前的生活');
  if (prev && prev !== '无' && prev !== 'ERROR') return prev;
  const prof = get_exclusive_profile(cid);
  if (prof && prof.title && prof.title !== '无') return prof.title;
  const raw = get_look_info(cid, '职业');
  if (raw && raw !== '无' && raw !== 'ERROR') return raw;
  return '名门贵女';
}

async function run_senior_persuade_scene(senior_cid, junior_cid) {
  const s_name = chara_callname(senior_cid);
  const j_name = chara_callname(junior_cid);
  const s_group = get_origin_group(senior_cid);
  const j_group = get_origin_group(junior_cid);
  const same_origin = is_same_origin_faction(senior_cid, junior_cid);
  const s_job = safe_job_label(senior_cid);
  const j_prev = safe_prev_label(junior_cid);
  const is_morning = (era_flag.time || 0) === 0;

  era.drawLine();
  era.print([
    {
      content: ` ❖ 【魔王城${is_morning ? '晨间' : '夜'}剧场 / 恶堕前辈劝降新人】 ❖`,
      color: '#ff87d7',
    },
  ]);
  await with_style('narrative', async () => {
    if (same_origin) {
      const origin_desc =
        senior_cid === 17 && is_fallen(senior_cid)
          ? '昔日曾是边境村姑、如今已是'
          : `同样出身【${s_group.label}】、如今已是`;
      era.print(
        ` ${is_morning ? '幽暗的地牢石廊里' : '入夜后的地牢石廊里'}，${origin_desc}【${s_job}】的 ${s_name} 提着暗红魔晶灯，停在新俘虏 ${j_name} 的牢门外。`,
      );
      era.print(
        ` 望着昔日同道如今从容立在栏外，曾为【${j_prev}】的 ${j_name} 脸色骤变，下意识往后退了半步。`,
      );
    } else {
      era.print(
        ` ${is_morning ? '安静的地牢石廊里' : '夜色渐沉'}，已归顺于你的 ${s_name}（${s_job}）自行来到牢门前，隔着铁栏打量仍在抵触的【${j_prev}】${j_name}。`,
      );
    }
    const pair_lines = get_pair_persuade_dialogue(senior_cid, junior_cid);
    if (pair_lines) {
      for (const l of pair_lines) era.print(` ${l}`);
    } else {
      if (PERSUADE_VOICE[senior_cid]) {
        era.print(` ${s_name}：${PERSUADE_VOICE[senior_cid]}`);
      } else if ((era.get(`ex_talent:${senior_cid}:2`) || 0) !== 0) {
        const p_title = (era.get('talent:0:122') || 0) !== 0 ? '父王大人' : '母后大人';
        era.print(` ${s_name}：「${p_title}向来赏罚分明，别白费力气硬扛了，早点顺从吧。」`);
      } else {
        era.print(
          ` ${s_name} 抬手抚过颈侧魔纹，不紧不慢向 ${j_name} 细数留在城里的利害与甜头，每一句都敲在对方动摇的底线上。`,
        );
      }
      if (JUNIOR_PERSUADE_REACTION[junior_cid]) {
        era.print(` ${j_name}：${JUNIOR_PERSUADE_REACTION[junior_cid]}`);
      }
    }
    era.print(
      ` 巡视地牢的你恰好行至石廊拐角，脚步一顿，冷眼看着栏内栏外。`,
    );
  });

  era.drawLine();
  const j_obey = get0(`abl:${junior_cid}:10`);
  const j_scale = [0.22, 0.35, 0.55, 0.8, 1.0][Math.min(4, j_obey)];
  era.printButton(
    `推门入内，命 ${s_name} 当着 ${j_name} 的面亲身示范侍奉礼仪（${j_name} 信仰-25、欲情/屈服宝珠增加${
      same_origin ? '｜★同门羁绊动摇加成' : ''
    }）`,
    1,
    {
      title:
        '当面示范侍魔之乐：新人信仰值-25、顺从Lv0时升至Lv1、并按当前顺从阶梯获得欲情与屈服宝珠（同出身1.5倍），前辈好感度+50。',
    },
  );
  era.printButton(
    `隔窗默许 ${s_name} 彻夜耳语攻心，瓦解其心理防线（${j_name} 获得【把柄】、反抗刻印-1、恭顺宝珠增加）`,
    2,
    {
      title:
        '彻夜攻心劝诱：新人获得【把柄】素质、反抗刻印-1、并按当前阶梯获得恭顺与屈服宝珠（同出身1.5倍），前辈好感度+45。',
    },
  );
  era.printButton(
    `当着新人的面重赏宠爱 ${s_name}（消耗 1,500 G ➔ ${j_name} 屈服刻印提升、好感+60，${s_name} 好感+80）`,
    3,
    {
      flush: true, // 三个选项一次显示，不依赖下一次输入刷新
      title:
        '耗 1,500 G 恩威并施：新人屈服刻印+1（最高至Lv2）、顺从Lv0时升至Lv1、好感度+60、恭顺宝珠增加，前辈好感度+80。',
    },
  );

  // 旧的快进输入返回时会清空已登记的快捷键，显式重建三选一规则。
  const choice = await era.input({ rule: '[123]' });
  const mult = (same_origin ? 1.5 : 1.0) * j_scale;
  era.drawLine();

  if (choice === 1) {
    await with_style('narrative', async () => {
      era.print(
        ` 你推开铁门步入牢中。${s_name} 立刻俯身跪伏在你脚边，当着僵在原地的 ${j_name} 垂首示弱，一丝不苟地演示起殿内侍奉礼数。`,
      );
      const senior_desc = is_inner_circle(senior_cid)
        ? '魔城心腹眷属'
        : '昔日高洁的前辈';
      era.print(
        ` 眼见${senior_desc}在你手下乖顺低眉，${j_name} 呼吸一乱，撑了许久的傲气顿时裂开一道口子。`,
      );
    });
    const cur_faith = get0(`cflag:${junior_cid}:152`);
    if (cur_faith > 0) {
      era.set(`cflag:${junior_cid}:152`, Math.max(0, cur_faith - 25));
    }
    const cur_obey = get0(`abl:${junior_cid}:10`);
    if (cur_obey < 1) {
      era.set(`abl:${junior_cid}:10`, 1);
    }
    const j5 = Math.max(120, Math.floor(850 * mult));
    const j6 = Math.max(150, Math.floor(1100 * mult));
    era.add(`juel:${junior_cid}:5`, j5); // 欲情
    era.add(`juel:${junior_cid}:6`, j6); // 屈服
    apply_daily_favor(senior_cid, 50);
    await era.printAndWait(
      ` ★ 劝降大成功！${j_name} 的信仰大幅动摇，欲情宝珠+${j5}、屈服宝珠+${j6}，${s_name} 好感度+50！`,
    );
  } else if (choice === 2) {
    await with_style('narrative', async () => {
      era.print(
        ` 你站在阴影里未发一言，任由 ${s_name} 隔栏低语到后半夜。等换班钟响起时，牢里生硬的顶撞声早已歇下，只剩几声含糊的低应。`,
      );
    });
    era.set(`talent:${junior_cid}:37`, 1); // 弱点/把柄
    const reb = get0(`mark:${junior_cid}:3`);
    if (reb > 0) {
      era.set(`mark:${junior_cid}:3`, reb - 1);
    }
    const j4 = Math.max(140, Math.floor(950 * mult));
    const j6 = Math.max(120, Math.floor(800 * mult));
    era.add(`juel:${junior_cid}:4`, j4); // 恭顺
    era.add(`juel:${junior_cid}:6`, j6); // 屈服
    apply_daily_favor(senior_cid, 45);
    await era.printAndWait(
      ` ★ 攻心成功！${j_name} 被前辈彻底说动，获得了【把柄】素质，恭顺宝珠+${j4}、屈服宝珠+${j6}！`,
    );
  } else {
    if (era_flag.money >= 1500) {
      era_flag.money -= 1500;
      era_exflag.legit_money -= 1500;
    }
    await with_style('narrative', async () => {
      era.print(
        ` 你当着 ${j_name} 的面掷下重赏，抬手将 ${s_name} 揽到身侧。隔着冰冷铁栏望着这一幕，${j_name} 攥紧的手指慢慢松了劲。`,
      );
    });
    const cur_sub = get0(`mark:${junior_cid}:2`);
    let mark_upgraded = false;
    if (cur_sub < 3) {
      era.set(`mark:${junior_cid}:2`, cur_sub + 1);
      mark_upgraded = true;
    } else {
      era.add(`juel:${junior_cid}:6`, 1200);
    }
    const cur_obey = get0(`abl:${junior_cid}:10`);
    if (cur_obey < 1) {
      era.set(`abl:${junior_cid}:10`, 1);
    }
    const j4 = Math.max(120, Math.floor(850 * mult));
    apply_daily_favor(junior_cid, 60);
    apply_daily_favor(senior_cid, 80);
    era.add(`juel:${junior_cid}:4`, j4);
    await era.printAndWait(
      mark_upgraded
        ? ` ★ 恩威并施！${j_name} 的屈服刻印提升至 LV.${era.get(`mark:${junior_cid}:2`)}，恭顺宝珠+${j4}，好感度+60；${s_name} 好感度+80！`
        : ` ★ 恩威并施！${j_name} 的屈服刻印已满级（LV.3），额外获得屈服宝珠+1200、恭顺宝珠+${j4}，好感度+60；${s_name} 好感度+80！`,
    );
  }
  return 0;
}

/**
 * 剧场二：【门外争宠修罗场】（两名已陷落角色在魔王寝宫门外争风吃醋，玩家当场翻牌裁决）
 * @param {number} cid_a
 * @param {number} cid_b
 * @returns {Promise<number>}
 */
async function run_harem_rivalry_scene(cid_a, cid_b) {
  const n_a = chara_callname(cid_a);
  const n_b = chara_callname(cid_b);
  const job_a = safe_job_label(cid_a);
  const job_b = safe_job_label(cid_b);

  era.drawLine();
  era.print([
    {
      content: ` ❖ 【魔王寝宫门外 / 争宠修罗场】 ❖`,
      color: '#ff87d7',
    },
  ]);
  await with_style('narrative', async () => {
    era.print(
      ` 夜深了，你刚搁下魔界文书，寝殿门外便漏进两道刻意压低的争执声。`,
    );
    era.print(
      ` 拉开门扉，${n_a}（${job_a}）与 ${n_b}（${job_b}）正端着夜宵和茶盏堵在门廊下，寸步不让。`,
    );
    era.print(
      ` ${n_a}：${
        RIVAL_VOICE[cid_a] ||
        `「明明是我先候在门外的，${n_b}，别往里挤！」`
      }`,
    );
    era.print(
      ` ${n_b}：${
        RIVAL_VOICE[cid_b] ||
        `「魔王大人还没发话，轮得到你替主君做主？」`
      }`,
    );
    era.print(
      ` 见你冷眼立在门内，两人立刻收了声，齐齐望过来等你发落。`,
    );
  });

  era.drawLine();
  era.printButton(
    `点名留 ${n_a} 入殿（${n_a} 好感+75、恭顺+750、爱情经验+1；${n_b} 吃醋欲情+550）`,
    1,
    {
      title: `召 ${n_a} 独侍：${n_a} 好感度+75、恭顺宝珠+750、爱情经验+1；门外的 ${n_b} 醋意大起，欲情宝珠+550、好感+20。`,
    },
  );
  era.printButton(
    `伸手带 ${n_b} 进屋（${n_b} 好感+75、恭顺+750、爱情经验+1；${n_a} 吃醋欲情+550）`,
    2,
    {
      title: `留 ${n_b} 侍夜：${n_b} 获好感度+75、恭顺宝珠+750、爱情经验+1；落空的 ${n_a} 不甘示弱，欲情宝珠+550、好感+20。`,
    },
  );
  era.printButton(
    `「吵够了就一起进来。」（双人好感+55、欲情+650、侍奉经验+1、魔王威望+1）`,
    3,
    {
      title:
        '双姝一并召入寝宫：两人好感度各+55、欲情宝珠+650、恭顺宝珠+500、侍奉快乐经验+1，魔王威望+1。',
    },
  );

  const choice = await era.input();
  era.drawLine();

  if (choice === 1) {
    await with_style('narrative', async () => {
      era.print(
        ` 你接过 ${n_a} 手里的茶盏，冷淡朝她抬了下下巴，反手合上了寝殿木门。门外只剩 ${n_b} 咬着唇盯着门缝，半晌没挪步。`,
      );
    });
    apply_daily_favor(cid_a, 75);
    era.add(`juel:${cid_a}:4`, 750);
    era.add(`exp:${cid_a}:23`, 1);
    era.add(`juel:${cid_b}:5`, 550);
    apply_daily_favor(cid_b, 20);
    await era.printAndWait(
      ` ★ 今夜留用 ${n_a}：好感度+75、恭顺宝珠+750、爱情经验+1；${n_b} 欲情宝珠+550！`,
    );
  } else if (choice === 2) {
    await with_style('narrative', async () => {
      era.print(
        ` 你越过茶盘扣住 ${n_b} 手腕把人拉进殿内。${n_b} 顺势贴近你身侧，而廊下的 ${n_a} 跺了下脚，脸色顿时沉了下来。`,
      );
    });
    apply_daily_favor(cid_b, 75);
    era.add(`juel:${cid_b}:4`, 750);
    era.add(`exp:${cid_b}:23`, 1);
    era.add(`juel:${cid_a}:5`, 550);
    apply_daily_favor(cid_a, 20);
    await era.printAndWait(
      ` ★ 裁定 ${n_b} 入殿：好感度+75、恭顺宝珠+750、爱情经验+1；${n_a} 欲情宝珠+550！`,
    );
  } else {
    await with_style('narrative', async () => {
      era.print(
        ` 你没多费口舌，直接示意两人一并进屋。${n_a} 与 ${n_b} 怔了一瞬，互瞪一眼却谁也没退，很快一左一右靠进你身侧。`,
      );
    });
    for (const c of [cid_a, cid_b]) {
      apply_daily_favor(c, 55);
      era.add(`juel:${c}:5`, 650);
      era.add(`juel:${c}:4`, 500);
      era.add(`exp:${c}:21`, 1);
    }
    era_exflag.prestige = (era_exflag.prestige || 0) + 1;
    await era.printAndWait(
      ` ★ 双姝共侍！${n_a} 与 ${n_b} 的好感度各+55、欲情宝珠+650、侍奉快乐经验+1，魔王威望+1！`,
    );
  }
  return 0;
}

/**
 * 剧场三：【母女/姐妹同城共侍与庇护事件】
 * @param {number} cid_a
 * @param {number} cid_b
 * @param {{ is_blood: boolean, type_code: number, label: string, senior_first: [number, number] }} rel_info
 * @returns {Promise<number>}
 */
async function run_family_bond_scene(cid_a, cid_b, rel_info) {
  const [older, younger] = rel_info.senior_first;
  const n1 = chara_callname(older);
  const n2 = chara_callname(younger);
  const f1 = is_fallen(older);
  const f2 = is_fallen(younger);
  const rel_label = rel_info.label;

  era.drawLine();
  era.print([
    {
      content: ` ❖ 【魔王城羁绊剧场 / ${rel_label}同城（${n1} ＆ ${n2}）】 ❖`,
      color: '#ff87d7',
    },
  ]);

  await with_style('narrative', async () => {
    if (f1 && f2) {
      era.print(
        ` 同为【${rel_label}】的 ${n1} 与 ${n2} 如今都已归入你麾下。`,
      );
      era.print(
        ` 偏殿铜镜前，${n1} 正替 ${n2} 拢正衣襟，两人压低嗓音商量今晚进殿的规矩，话尾藏着几分不自在的羞意。`,
      );
    } else if (f1 !== f2) {
      const fallen_c = f1 ? n1 : n2;
      const unfallen_c = f1 ? n2 : n1;
      era.print(
        ` 石廊转角处，早已归顺的 ${fallen_c} 攥紧了至亲 ${unfallen_c} 的手腕。`,
      );
      era.print(
        ` 见 ${unfallen_c} 仍满脸戒备，${fallen_c} 压低声音细数城中铁律与安身之法，劝她别再做无谓挣扎。`,
      );
    } else {
      era.print(
        ` 幽暗石室里，身为【${rel_label}】的 ${n1} 与 ${n2} 靠坐在一处。见你步入石门，${n1} 下意识把 ${n2} 护到身后，却在沉重威压下双双垂下了眼。`,
      );
    }
  });

  era.drawLine();
  era.printButton(
    `命这对${rel_label}十指相扣，当场立下共侍魔王的誓约（双方好感+60、欲情/屈服宝珠增加，未陷落者反抗-1）`,
    1,
    {
      title:
        '立下共侍誓约：双方好感度+60、按阶梯获得欲情与屈服宝珠；未陷落一方顺从Lv0时升至Lv1且反抗刻印-1。',
    },
  );
  era.printButton(
    `赐予双人软榻与安家赏金，准许她们同屋起居（消耗 1,500 G ➔ 双方体力气力回满、好感+75、未陷落者获【把柄】）`,
    2,
    {
      title:
        '耗 1,500 G 同屋庇护：双方体力与气力完全恢复、好感度+75；未陷落一方获得【把柄】素质且反抗刻印-1。',
    },
  );
  era.printButton(
    `命 ${n1} 贴身督导 ${n2} 学习魔王城的侍奉规矩（双方恭顺/习得宝珠增加、信仰动摇）`,
    3,
    {
      title:
        '年长/顺从方贴身教导：双方按阶梯获得恭顺与习得宝珠，且各自信仰值削减 20 点。',
    },
  );

  const choice = await era.input();
  era.drawLine();

  if (choice === 1) {
    await with_style('narrative', async () => {
      era.print(
        ` 在你冷声敕令下，${n1} 与 ${n2} 十指相扣，并肩跪伏在王座台阶前立下共侍誓约。旧日羁绊就此成了套在两人颈上的同一条锁链。`,
      );
    });
    for (const c of [older, younger]) {
      const sc = [0.22, 0.35, 0.55, 0.8, 1.0][Math.min(4, get0(`abl:${c}:10`))];
      apply_daily_favor(c, 60);
      era.add(`juel:${c}:5`, Math.max(120, Math.round(750 * sc)));
      era.add(`juel:${c}:6`, Math.max(120, Math.round(750 * sc)));
      if (!is_fallen(c)) {
        const ob = get0(`abl:${c}:10`);
        if (ob < 1) era.set(`abl:${c}:10`, 1);
        const reb = get0(`mark:${c}:3`);
        if (reb > 0) era.set(`mark:${c}:3`, reb - 1);
      }
    }
    await era.printAndWait(
      ` ★ 共侍誓约达成！${n1} 与 ${n2} 好感度各+60，欲情与屈服宝珠增加，反抗心大幅消融！`,
    );
  } else if (choice === 2) {
    if (era_flag.money >= 1500) {
      era_flag.money -= 1500;
      era_exflag.legit_money -= 1500;
    }
    await with_style('narrative', async () => {
      era.print(
        ` 你下令拨出一间铺着厚毯的石室，准许两人同住。收下赏金与门匙，这对${rel_label}紧绷的肩头总算松了下来。`,
      );
    });
    for (const c of [older, younger]) {
      const m_hp = get0(`maxbase:${c}:0`) || 1500;
      const m_mp = get0(`maxbase:${c}:1`) || 1500;
      chara(c).dungeon.体力 = m_hp;
      chara(c).dungeon.气力 = m_mp;
      apply_daily_favor(c, 75);
      if (!is_fallen(c)) {
        era.set(`talent:${c}:37`, 1);
        const reb = get0(`mark:${c}:3`);
        if (reb > 0) era.set(`mark:${c}:3`, reb - 1);
      }
    }
    await era.printAndWait(
      ` ★ 庇护怀柔生效！${n1} 与 ${n2} 体力气力全满、好感度+75，未陷落方已欠下人情并被拿捏【把柄】！`,
    );
  } else {
    await with_style('narrative', async () => {
      era.print(
        ` 在 ${n1} 手把手的贴身示范与耳提面命下，${n2} 顺从地学着摆出恭敬侍奉的姿态，原本残留的戒备在亲近之人的引导下迅速瓦解。`,
      );
    });
    for (const c of [older, younger]) {
      const sc = [0.22, 0.35, 0.55, 0.8, 1.0][Math.min(4, get0(`abl:${c}:10`))];
      era.add(`juel:${c}:4`, Math.max(140, Math.round(850 * sc)));
      era.add(`juel:${c}:7`, Math.max(100, Math.round(600 * sc)));
      const f_val = get0(`cflag:${c}:152`);
      if (f_val > 0) era.set(`cflag:${c}:152`, Math.max(0, f_val - 20));
    }
    await era.printAndWait(
      ` ★ 贴身教导完成！${n1} 与 ${n2} 的恭顺宝珠与习得宝珠增加！`,
    );
  }
  return 0;
}

/**
 * 午后互动候选（挂载于 daily-scenes.js）：逢第 4 的倍数日且至少两人在城待机，
 * 从符合条件的劝降新人、母女或姐妹同城事件中选一场，当日不重复。
 * @param {(n: number) => number} [rand]
 */
async function dsc_theater(rand = default_rand) {
  try {
    const day = era_flag.day_count || 0;
    if (day % 4 !== 0) return false;
    if (get0(THEATER_LAST_KEY) === day) return false;

    const pool = standby_roster();
    if (pool.length < 2) return false;

    const fallen_list = pool.filter((c) => is_fallen(c));
    const unfallen_list = pool.filter((c) => !is_fallen(c) && !is_inner_circle(c) && !is_summoned_monster(c));

    // 候选剧场收集
    const candidates = [];

    // 1. 检测【恶堕前辈劝降新人】
    if (fallen_list.length >= 1 && unfallen_list.length >= 1) {
      // 优先找同出身组的一对
      let matched_pair = null;
      for (const s of fallen_list) {
        const sg = get_origin_group(s).group;
        const j_match = unfallen_list.find((j) => get_origin_group(j).group === sg);
        if (j_match) {
          matched_pair = [s, j_match];
          break;
        }
      }
      if (!matched_pair) {
        matched_pair = [pick(fallen_list, rand), pick(unfallen_list, rand)];
      }
      candidates.push(() => run_senior_persuade_scene(matched_pair[0], matched_pair[1]));
    }

    // 2. 检测【母女/姐妹同城】。门外争宠由夜间的 dsc_night_rivalry 单独处理。
    for (let i = 0; i < pool.length; i += 1) {
      for (let j = i + 1; j < pool.length; j += 1) {
        const kin = detect_kinship(pool[i], pool[j]);
        if (kin && kin.is_blood) {
          const a = pool[i];
          const b = pool[j];
          candidates.push(() => run_family_bond_scene(a, b, kin));
          break;
        }
      }
    }

    if (candidates.length === 0) return false;
    const chosen = pick(candidates, rand);
    await chosen();
    era.set(THEATER_LAST_KEY, day);
    return true;
  } catch (_) {
    /* 日常增益层兜底 */
    log_caught_error('event/daily-living-scenes:dsc_theater', _);
    return false;
  }
}

/**
 * 判断当前角色在角色详情页是否可点击 `[22] 后宫剧场`。
 * @param {number} cid
 * @returns {boolean}
 */
function can_run_theater(cid) {
  if (cid <= 0) return false;
  if ((era.get(`talent:${cid}:376`) || 0) !== 0 || (era.get(`cflag:${cid}:1802`) || 0) >= 1 || (era.get(`cflag:${cid}:9392`) || 0) > 0) return false;
  if (get0(`cflag:${cid}:1`) !== 0) return false;
  const pool = standby_roster().filter((x) => x !== cid);
  return pool.length >= 1;
}

/**
 * 在角色详情页渲染 `[22] 后宫剧场` 按钮。
 * @param {number} num 快捷键（默认 22）
 * @param {number} cid 角色 ID
 */
function show_button_theater(num, cid) {
  if (!can_run_theater(cid)) return;
  const today_key = (era_flag.day_count || 0) + 1;
  const done_today = get0(`cflag:${cid}:${THEATER_CHARA_DAY_SLOT}`) === today_key;
  era.printButton(
    done_today ? '后宫剧场（今日已演）' : '后宫剧场/争宠/劝降（耗半日）',
    num,
    {
      title:
        '消耗半日主动触发【恶堕前辈劝降新人】、【寝宫门外争宠修罗场】或【母女/姐妹同城共侍】互动剧场（每名角色每日限主动触发 1 次）。',
    },
  );
}

/**
 * 角色详情页点击 `[22] 后宫剧场` 后的交互菜单。
 * @param {number} cid 当前查看的角色 ID
 */
async function run_chara_theater_menu(cid) {
  if (!can_run_theater(cid)) return 0;
  const today_key = (era_flag.day_count || 0) + 1;
  if (get0(`cflag:${cid}:${THEATER_CHARA_DAY_SLOT}`) === today_key) {
    await era.printAndWait(
      `${chara_callname(cid)} 今日已经参与过一场魔王城剧场互动了，请明日再来。`,
    );
    return 0;
  }

  const others = standby_roster().filter((x) => x !== cid);
  const fallen_others = others.filter((x) => is_fallen(x));
  const unfallen_others = others.filter((x) => !is_fallen(x) && !is_inner_circle(x) && !is_summoned_monster(x));
  const me_fallen = is_fallen(cid);

  // 查找与当前角色有血缘或同门义亲的搭档
  let kin_partner = null;
  let kin_info = null;
  for (const o of others) {
    const k = detect_kinship(cid, o);
    if (k && k.is_blood) {
      kin_partner = o;
      kin_info = k;
      break;
    }
  }
  if (!kin_partner) {
    for (const o of others) {
      const k = detect_kinship(cid, o);
      if (k) {
        kin_partner = o;
        kin_info = k;
        break;
      }
    }
  }

  await change_screen();
  era.drawLine({ isSolid: true });
  era.print([
    {
      content: ` ▌【魔王城互动剧场 / 围绕 ${chara_callname(cid)} 展开的事件】`,
      color: '#ff87d7',
    },
  ]);
  era.drawLine();

  const can_persuade_as_senior = me_fallen && unfallen_others.length > 0;
  const can_persuade_as_junior = !me_fallen && !is_inner_circle(cid) && !is_summoned_monster(cid) && fallen_others.length > 0;
  const can_rivalry = me_fallen && fallen_others.length > 0;
  const can_kin = Boolean(kin_partner && kin_info);

  if (can_persuade_as_senior) {
    const target_j =
      unfallen_others.find(
        (x) => get_origin_group(x).group === get_origin_group(cid).group,
      ) || unfallen_others[0];
    era.printButton(
      `【前辈调教新人（耗半日）】派 ${chara_callname(cid)} 前往牢房劝降未陷落新人 ${chara_callname(target_j)}`,
      1,
      {
        title:
          '开启【恶堕前辈劝降新人】剧场：由已陷落前辈向牢中新人示范侍魔之乐，大幅削减新人信仰与反抗（同门或同出身享 1.5 倍心防动摇加成）。',
      },
    );
  } else if (can_persuade_as_junior) {
    const target_s =
      fallen_others.find(
        (x) => get_origin_group(x).group === get_origin_group(cid).group,
      ) || fallen_others[0];
    era.printButton(
      `【前辈调教新人（耗半日）】派已陷落前辈 ${chara_callname(target_s)} 入牢向 ${chara_callname(cid)} 传授侍魔之乐`,
      1,
      {
        title:
          '开启【恶堕前辈劝降新人】剧场：派城内已陷落前辈入牢劝降当前角色，大幅削减其信仰与反抗（同门或同出身享 1.5 倍心防动摇加成）。',
      },
    );
  }

  if (can_rivalry) {
    const rival = fallen_others[0];
    era.printButton(
      `【门外争宠修罗场（耗半日）】触发 ${chara_callname(cid)} 与 ${chara_callname(rival)} 在魔王寝宫门外的争风吃醋裁决`,
      2,
      {
        title:
          '开启【寝宫门外争宠修罗场】剧场：两名已陷落宠姬在房门外争风吃醋，可当场翻牌独宠一人或双双召入寝宫共侍。',
      },
    );
  }

  if (can_kin) {
    era.printButton(
      `【${kin_info.label}同城剧场（耗半日）】触发 ${chara_callname(cid)} 与 ${chara_callname(kin_partner)} 的专属共侍/庇护事件`,
      3,
      {
        title:
          '开启【母女/姐妹/同门同城】羁绊剧场：针对有血缘或同门关系的两人触发共侍誓约，同屋庇护或贴身督导。',
      },
    );
  }

  if (!can_persuade_as_senior && !can_persuade_as_junior && !can_rivalry && !can_kin) {
    era.print(' 当前城内待机角色组合暂不满足劝降，争宠或血亲同城条件。');
  }

  era.drawLine();
  era.printButton('返回角色/剧场列表（不占时段）', 999, { title: '关闭后宫剧场选单并返回上一级页面。' });

  const sel = await era.input();
  if (sel === 999) return 0;

  if (sel === 1 && (can_persuade_as_senior || can_persuade_as_junior)) {
    era.set(`cflag:${cid}:${THEATER_CHARA_DAY_SLOT}`, today_key);
    if (can_persuade_as_senior) {
      const target_j =
        unfallen_others.find(
          (x) => get_origin_group(x).group === get_origin_group(cid).group,
        ) || unfallen_others[0];
      await run_senior_persuade_scene(cid, target_j);
    } else {
      const target_s =
        fallen_others.find(
          (x) => get_origin_group(x).group === get_origin_group(cid).group,
        ) || fallen_others[0];
      await run_senior_persuade_scene(target_s, cid);
    }
    return 1;
  }

  if (sel === 2 && can_rivalry) {
    era.set(`cflag:${cid}:${THEATER_CHARA_DAY_SLOT}`, today_key);
    await run_harem_rivalry_scene(cid, fallen_others[0]);
    return 1;
  }

  if (sel === 3 && can_kin) {
    era.set(`cflag:${cid}:${THEATER_CHARA_DAY_SLOT}`, today_key);
    await run_family_bond_scene(cid, kin_partner, kin_info);
    return 1;
  }

  return 0;
}


const NIGHT_RIVALRY_LAST_KEY = 'global:dsc_night_rivalry_last';

/**
 * 夜晚结算阶段自动触发：【魔王寝宫门外 · 争宠修罗场】
 * 规则：至少两名已陷落角色在城待机，至少间隔 4 晚；轮到此候选时有 25% 概率通过抽选。
 * @param {(n: number) => number} [rand]
 */
async function dsc_night_rivalry(rand = default_rand) {
  try {
    const day = era_flag.day_count || 0;
    const last_day = get0(NIGHT_RIVALRY_LAST_KEY);
    if (last_day > 0 && day - last_day < 4) return false;
    // 约 25% 概率（至少间隔 4 晚）
    if (rand(20) >= 5) return false;

    const pool = standby_roster();
    const fallen_list = pool.filter((c) => is_fallen(c));
    if (fallen_list.length < 2) return false;

    const idx1 = rand(fallen_list.length);
    let idx2 = rand(fallen_list.length - 1);
    if (idx2 >= idx1) idx2 += 1;
    const a = fallen_list[idx1];
    const b = fallen_list[idx2];
    era.set(NIGHT_RIVALRY_LAST_KEY, day);
    await run_harem_rivalry_scene(a, b);
    return true;
  } catch (_) {
    /* 夜晚争宠兜底 */
    log_caught_error('event/daily-living-scenes:dsc_night_rivalry', _);
    return false;
  }
}

module.exports = {
  dsc_night_rivalry,
  can_run_theater,
  detect_kinship,
  dsc_chat,
  dsc_theater,
  restless_night,
  run_chara_theater_menu: (...args) => with_scene(SCENE.HAREM, () => run_chara_theater_menu(...args)),
  run_family_bond_scene,
  run_harem_rivalry_scene,
  run_senior_persuade_scene,
  show_button_theater,
};

// ── 自注册（A3 先于 A5，后接修罗场与劝降剧场；装载期即入池） ──
register('同屋闲聊', (rand) => dsc_chat(rand, 'afternoon'), { slot: 'afternoon', interactive: false, priority: 45, group: 'living', key: '同屋闲聊' });
register('反抗动静', restless_night, { slot: 'night', interactive: false, priority: 45, group: 'living', key: '反抗动静' });
register('修罗场与劝降剧场', dsc_theater, { slot: 'afternoon', interactive: true, priority: 50, group: 'living', key: '修罗场与劝降剧场' });
register('寝宫门外争宠', dsc_night_rivalry, { slot: 'night', interactive: true, priority: 65, group: 'living', key: '寝宫门外争宠' });

