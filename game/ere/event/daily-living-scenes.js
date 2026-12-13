/**
 * @file 据点日常剧情池（2026-10-24 日常剧情加厚 · A 类）：A3 同屋闲聊 +
 *   A5 反抗者的夜动静（工位 2 唯一落点）。
 *
 * == 挂载点 ==
 *
 * 经 `event/daily-scenes.js` 注册制分发器进 `run_event_newday()` 晨间段尾
 * （晨间三件之后、主线监测之前），每日一次。本模块装载期自注册两场：
 * `register('同屋闲聊', …)` 先、`register('反抗动静', …)` 后。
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
 *       1 两人都带爱慕（talent:85）→ 聊您/魔王，互相打趣；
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
 *     一次晨间至多演一人。纯演出，不改刻印不改状态。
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
      get0(`cflag:${cid}:9392`) === 0,
  );
}

/* ════════════════════ A3 同屋闲聊 ════════════════════ */

/**
 * 有专属口上的九人语气库。键含义：
 *   love 闲聊您/魔王；lewd 起歪话头；shy 被带偏害羞；rebel 冷言冷语；
 *   peace 打圆场；preg 妊娠被照顾；care 照顾人；joy 精神焕发；
 *   tease 吐槽；war 聊旧战旧伤；daily 饭菜/天气/伤药。
 * 各条以 kojo/kojo-k*.js 既有正文的语气为准（自称、称呼、省略号节奏）。
 */
const VOICE = {
  17: {
    // 玛奥：温柔体贴，句首「呐」，会替人着想
    love: '「呐，魔王大人其实很怕吵的……你小声一点，他听得到啦。」',
    lewd: '「呐，我听说商队带来的话本里，后半夜的章节都写着呢……你要听吗？」',
    shy: '「呀……我、我只是随口一提……你不要盯着人家看啦。」',
    rebel: '「……也许吧。也许我哪天就走了。你别记着我。」',
    peace: '「呐，先把茶喝了。有话，喝完再说，好不好？」',
    preg: '「呐，今天想吃点带酸味的……一点点点，不麻烦的。」',
    care: '「好，都交给我……你只管把手放在肚子上，安安心心的。」',
    joy: '「呐，今天做什么都顺手……你说怪不怪，连柴都好劈了。」',
    tease: '「怪，真怪……不过这样挺好，比绷着脸强。」',
    war: '「呐，伤药我那儿还有最后一罐……省着点用，下一场仗不知道在哪。」',
    daily: '「呐，明早想吃烤饼……我来和面，你来烧火，就这么定了。」',
  },
  20: {
    // 金红桃：大胆轻佻，句中省略号多，尾巴「哦」
    love: '「您啊，嘴上凶，夜里却记得给灯添油哦……啊，这话你可别传出去。」',
    lewd: '「昨晚我做了个梦，梦里三成的细节啊……算了，你还小，不能听。」',
    shy: '「喂喂，大白天的你正经一点啦……真是的，脸红什么。」',
    rebel: '「您问这个做什么……啊，抱歉，习惯了带笑说话，忘了你现在不爱看。」',
    peace: '「行啦，这院里赌气的又不止一个，来，陪我坐会儿。」',
    preg: '「嘴上嫌你们烦……茶还是要热的，谢啦。」',
    care: '「行行行，我知道了，热水热汤热毯子，一样不落，娘娘。」',
    joy: '「嗯～今天看谁都可爱两分，包括你，受宠若惊吧？」',
    tease: '「受宠若惊了受宠若惊了……不过你这好心情，是从哪儿捡来的？」',
    war: '「我这副身子骨，坏的地方比你受过的伤还多……都是老本行留下的。」',
    daily: '「咸了就对了，下饭……你这手艺见长啊。」',
  },
  21: {
    // 银黑桃：傲娇嘴硬，「呵呵」冷笑，称「魔王大人」
    love: '「魔王大人又把话说到一半就去批文书了……哼，我可什么都没等。」',
    lewd: '「呵呵，最近的被褥真厚……厚得让人想做点坏事呢。开玩笑的，半开玩笑。」',
    shy: '「你、你这张嘴啊……跟谁学的！别过来！」',
    rebel: '「哼，茶是苦的，日子也是。问了也是白问。」',
    peace: '「呵，气性倒不小……行行行，是我不该多嘴。」',
    preg: '「……酸梅汤少了。就少这一样，别的不挑。」',
    care: '「酸梅汤的事包在我身上……先说好，只此一件。」',
    joy: '「呵呵，今日天朗气清，看什么都顺眼……连你都不那么碍眼了。」',
    tease: '「……你捡到钱了？没有的话，就是别的什么好事。我不问。」',
    war: '「呵呵，你还记得城门那一仗？我到现在还得着那阵风留下的咳嗽。」',
    daily: '「今天的汤咸了……哼，就咸一点点。再给我盛一碗。」',
  },
  22: {
    // 黑方片：粘人直率，句首「呐」，语尾「~」
    love: '「呐～您昨天多看了我两眼，我数着的哦？」',
    lewd: '「呐～你有没有觉得，最近夜里特别长？长得让人心痒～」',
    shy: '「呜～你这个人，怎么听两句就当真了啊～」',
    rebel: '「呐，别对我笑。我看着刺眼。」',
    peace: '「呐～生气会长皱纹的哦，喝茶喝茶～」',
    preg: '「呐，他今天踢了我两下……你摸不摸？算了，还是别摸了～」',
    care: '「呐～台阶我来扫，你去坐着，坐着就行～」',
    joy: '「呐～我今早哼着歌把水缸挑满了哦，一根扁担都不觉得重～」',
    tease: '「～哼歌跑调了呢。是谁昨晚偷喝了半盏果酒呀～」',
    war: '「呐，肩膀上这道，是逃的时候蹭在墙上蹭的……丢人吧～」',
    daily: '「呐～你说这雨会下到晚上吗？晾着的被子我可要收了～」',
  },
  23: {
    // 白梅花：自称「人家」，轻快，「嘻嘻」
    love: '「嘻嘻，人家觉得啊，您笑起来的时候，屋里都会亮一点～」',
    lewd: '「嘻嘻，人家昨夜梦见了什么才不告诉你，总之脸烫得像发烧～」',
    shy: '「呀！不、不听了不听了，人家去晒被子了！」',
    rebel: '「嘻嘻……骗你的，我什么都没原谅。一点都没有。」',
    peace: '「好啦好啦，人家给你添半杯，添完就当翻篇～」',
    preg: '「嘻嘻，人家现在走三步歇一步，倒把整个院子看仔细了～」',
    care: '「那人家去把靠垫拿来！最厚的那只！」',
    joy: '「嘻嘻，人家今天光是走路都想转圈圈，你说怪不怪～」',
    tease: '「转圈圈会摔的哦。摔了可没人扶。」',
    war: '「人家这条命啊，是当年趴在壕沟里捡回来的，如今闻见药味还想笑～」',
    daily: '「嘻嘻，人家今早把最后一块伤药敷了，胳膊总算肯听话了～」',
  },
  24: {
    // 莉莉：自称「姐姐/我」，温柔包容的农家大姐，被调侃时会脸红局促
    love: '「魔王大人昨晚多添了半碗饭呢……看到您胃口好，姐姐心里也跟着踏实了。」',
    lewd: '「呀……姐、姐姐才没有想那种羞人的事……你别用那种眼神盯着我看呀。」',
    shy: '「什、什么嘛……连姐姐的脸都让你说红了……」',
    rebel: '「只要玛奥还在这里，姐姐就会一直陪着她……但要我真心低头，还没那么容易。」',
    peace: '「好啦好啦……茶都要凉了，先喝口热茶消消气吧。」',
    preg: '「请轻一点扶着我……姐姐现在的身子可得小心照看着呢。」',
    care: '「我去给你拿条厚毯子……别乱动，热水也交给我来端吧。」',
    joy: '「今天阳光真暖和，连晒好的被子都是香喷喷的，心情也跟着好起来了呢。」',
    tease: '「呵呵，心情好就写在脸上啦，耳根都红透了哦。」',
    war: '「当初提着旧剑一个人闯进迷宫的时候，伤口都是自己包扎的……现在倒有人替我操心了。」',
    daily: '「这碗汤炖得刚刚好，配着刚烤好的麦饼能多吃半碗呢。」',
  },
  33: {
    // 嘉德：自称「本宫」，公主腔，「♪」
    love: '「本宫从前可没想过，会有替凡人温茶的一天呢～♪」',
    lewd: '「本宫听说，凡人夫妻之间有些……嗯～很有意思的消遣哦？」',
    shy: '「胡、胡说些什么呢！本宫只是转述！转述而已！」',
    rebel: '「本宫喝你的茶，是给你脸面。别得寸进尺。」',
    peace: '「哼，同是天涯……算了，本宫不与你计较，续杯吗？」',
    preg: '「本宫从前只把生孩子当差事……如今倒好，连脚步都被人护着。」',
    care: '「哼，本宫出手，还能委屈了你不成……汤要趁热，去吧。」',
    joy: '「本宫今日胃口大开，厨房怕是要哀嚎了～♪」',
    tease: '「哦～？厨房哀嚎事小，你先把嘴角擦一擦，都翘到眼角了。」',
    war: '「本宫当年破阵，是踏着别人的盾过去的……说出去可不像公主干的事，嗯？」',
    daily: '「汤是好汤，就是碗小了些……本宫要再添一碗，有意见吗？」',
  },
  34: {
    // 葵希罗：极简短句，省略号起头，顺从，称「您」
    love: '「……您今天，笑了。」',
    lewd: '「……夜里，一个人睡，有点空。」',
    shy: '「……听不懂。不想懂。」',
    rebel: '「……我没说话。别装作我说了。」',
    peace: '「……茶凉了。我去换。」',
    preg: '「……小心一点，总是好的。」',
    care: '「……我来端。你坐着。」',
    joy: '「……今天的活，做得快。」',
    tease: '「……快得不像你。」',
    war: '「……伤好了。疤还在。」',
    daily: '「……汤是热的。够了。」',
  },
  35: {
    // 菲娅：幼态软糯，称「主人」，口癖「的说」
    love: '「主人的斗篷……我偷偷留了一角的余温……的说。」',
    lewd: '「主人的手……啊、没、没什么，我什么都没想的说……」',
    shy: '「呜……我、我要去帮厨了！就现在！」',
    rebel: '「我才不是这里的人……只是走不掉而已……」',
    peace: '「别、别吵了嘛……我把点心分你一半的说……」',
    preg: '「我今天想吃什么……啊，这个真的可以说吗？说了就要做的说……」',
    care: '「我去把热水灌上……要、要加两片姜的说！」',
    joy: '「我今早醒得可早了！太阳还没起来我就起来了的说！」',
    tease: '「太阳都没起来，你是怎么知道它还没起来的说？」',
    war: '「旧伤一到变天就隐隐地疼……不过已经好很多了的说。」',
    daily: '「雨停了的话……我想去院里看看那株小苗有没有歪的说……」',
  },
  37: {
    // 露露姆（K905）：软糯魅魔小娇妻，自称「露露姆」，称「魔王大人」，懂性知识却害羞
    love: '「嘿嘿，魔王大人的枕头今天也是露露姆亲手晒软乎的哦，闻起来全是阳光和他的味道呢♪」',
    lewd: '「那、那个……要是夜里小肚子发烫睡不着的话，只要去求魔王大人抱一抱就好了哦……」',
    shy: '「咿呀！你、你别盯着露露姆的胸口看啦，我只是把书上写的背出来而已嘛！」',
    rebel: '「唔……要是对魔王大人使小性子的话，露露姆烤好的曲奇可不分给你吃了哦。」',
    peace: '「来嘛来嘛，露露姆刚泡好了红茶、还烤了柠檬蛋挞，先吃一点甜的消消气好不好♪」',
    preg: '「呜哇……小肚子里揣着魔王大人的宝宝，连桃心尾巴都不敢乱晃了呢♪」',
    care: '「快坐下歇着吧，热毛巾和靠垫露露姆都给你拿过来啦，家务活本来就是我的拿手好戏嘛♪」',
    joy: '「今天魔王大人夸露露姆泡的茶好喝呢，开心得翅膀都想扑腾两下啦♪」',
    tease: '「嘿嘿，看你眉眼都弯成月牙了，是不是昨晚被魔王大人疼爱过啦？」',
    war: '「虽然露露姆平时在据点里管账，可真有不长眼的勇者闯进来，我的魔术也不会客气的哦♪」',
    daily: '「今天的点心是亲手做的提拉米苏和巧克力蛋糕哦，给魔王大人留了最大的一块呢♪」',
  },
  31: {
    // 琼（K901）：精灵族圣女，软糯请求式，省略号起句，称「您」，信仰是刻度
    love: '「……您又笑了。今天的事，就都不算太坏了。」',
    lewd: '「……那样的事……我如今，也不是不懂了。只是还不敢说出口。」',
    shy: '「……请不要看着我。让我安静一会儿，就好。」',
    rebel: '「……神不曾救我。到了这一步，再怨也没有意思了。」',
    peace: '「……都少说一句吧。茶还热着，先喝。」',
    preg: '「……不必扶，我自己可以。……不过，还是谢谢您。」',
    care: '「……热水我带来了。先擦一擦，会舒服一些的。」',
    joy: '「……今天的祷告，念着念着就哼起来了。我自己都吓了一跳。」',
    tease: '「……哼得不算好听。……不过，比昨天强了。」',
    war: '「……我没有上过阵。只是被献上来的路上，见过打仗回来的队伍。」',
    daily: '「……今天的雨，落在窗上的声音很好听。这样的日子，从前不敢多看。」',
  },
  32: {
    // 普林希斯（K902）：龙族公主，自称写死「本小姐」，古龙自尊，短句，硬在姿态
    love: '「你待本小姐，倒还算有几分真心。……记下了，记在账上。」',
    lewd: '「……想听本小姐说什么？做梦。这一笔，本小姐不记。」',
    shy: '「胡、胡说什么！本小姐只是耳朵尖，听不得这些罢了！」',
    rebel: '「本小姐记下的每一笔都还没讨回来。别指望我笑着过日子。」',
    peace: '「够了。两条龙相争，便宜的是看客。……喝茶。」',
    preg: '「肚子里这个小家伙，倒是比谁都理直气壮。……路上让着些。」',
    care: '「水放下就好。本小姐又没有断手断脚。……谢了。」',
    joy: '「今日天好。龙喜欢晴天，你不知道么。」',
    tease: '「高兴成这样，捡着金币了？……也好，账上给你记一笔好话。」',
    war: '「鳞上这些旧伤，比你的年纪都长。……不疼了，别盯着看。」',
    daily: '「明日的雨。龙的骨头比你们的庙还灵。……收衣服去吧。」',
  },
};

/**
 * 无专属口上的角色一律旁白转述（不进引号），键含义同 VOICE。
 * @type {Record<string, (n: string) => string>}
 */
const FALLBACK = {
  love: (n) => `${n}也应了一句，说的是您的好话，声音不大。`,
  lewd: (n) => `${n}起了个话头，说到一半自己先笑了。`,
  shy: (n) => `${n}摆了摆手，耳根却先红了。`,
  rebel: (n) => `${n}把话顶了回去，肩线绷得很直。`,
  peace: (n) => `${n}没有接话，只把炭盆往两人中间挪了挪。`,
  preg: (n) => `${n}扶着腰慢慢坐下，把毯子拢了拢。`,
  care: (n) => `${n}起身去端热水，回来时顺手带了只靠垫。`,
  joy: (n) => `${n}脚步轻快，哼着不成调的曲子。`,
  tease: (n) => `${n}看了两眼，没拆穿，只跟着笑。`,
  war: (n) => `${n}卷起袖子，露出一条旧疤，语气轻描淡写。`,
  daily: (n) => `${n}应了一声，把碗沿磕了磕。`,
};

/** A3 各题材的开场旁白（两变体，落位时掷一） */
const CHAT_OPEN = {
  love: [
    (a, b) => `午后无事，${a}和${b}坐在檐下剥豆子，话头不知不觉绕到了您身上。`,
    (a, b) => `晚饭前的空当，${a}和${b}凑在一处说话，说着说着就说到了您。`,
  ],
  lewd: [
    (a, b) => `${a}起了个话头，声音压得低低的，${b}起初还认真听着。`,
    (a, b) => `晾衣绳边，${a}凑近${b}，说了句只给一个人听的话。`,
  ],
  rebel: [
    (a, b) => `${a}靠在廊柱上望着院子，一句话把气氛钉住了。`,
    (a, b) => `${b}递过去的茶，${a}接是接了，脸色没松。`,
  ],
  preg: [
    (a, b) => `${a}在廊下晒太阳，${b}搬了小凳坐到旁边。`,
    (a, b) => `${a}这几日的脚步慢了下来，${b}看得仔细。`,
  ],
  joy: [
    (a, b) => `${a}今早哼着歌进门，${b}抬眼就把她从头到脚打量了一遍。`,
    (a, b) => `${a}脚步轻快得反常，${b}看了两眼没吭声。`,
  ],
  war: [
    (a, b) => `伤药摊在桌上，${a}和${b}一人守着一罐，谁也不觉得稀奇。`,
    (a, b) => `变天了，${a}和${b}的旧伤都在隐隐作祟，两人坐在火盆边说起了从前。`,
  ],
  daily: [
    (a, b) => `灶上的汤咕嘟作响，${a}和${b}围着火说话。`,
    (a, b) => `连日的雨把院子洗得发亮，${a}和${b}蹲在屋檐下看水。`,
  ],
};

/** A3 各题材的收尾旁白（两变体，落位时掷一） */
const CHAT_CLOSE = {
  love: [
    (a, b) => `两人对视一眼，都笑了，谁也没有把话再往下说。`,
    (a, b) => `檐下的豆壳堆了小半碟，关于您的话题被翻来覆去说了好几遍。`,
  ],
  lewd: [
    (a, b) => `${b}落荒似的走开，${a}在原地笑得直不起腰。`,
    (a, b) => `这场闲话，到${b}红着脸跑掉为止。`,
  ],
  rebel: [
    (a, b) => `${b}陪着坐了一会儿，没再追问，天色暗下来之前各自散了。`,
    (a, b) => `话没有接下去，${b}把炭盆往${a}那边挪了挪。`,
  ],
  preg: [
    (a, b) => `两人有一搭没一搭地说着，日头把影子拉得长长的。`,
    (a, b) => `${b}把毯子往${a}膝上拢了拢，说话声也跟着放轻。`,
  ],
  joy: [
    (a, b) => `${a}被看得不好意思了，哼歌声却没停。`,
    (a, b) => `${b}摇了摇头，嘴角却也跟着翘了起来。`,
  ],
  war: [
    (a, b) => `说到后来都笑了起来，伤是旧的，人是眼前的。`,
    (a, b) => `火盆里的炭哔剥响了两声，两个人的旧疤替她们把话说完了。`,
  ],
  daily: [
    (a, b) => `碗见了底，话也到了头，两个人各自去忙。`,
    (a, b) => `雨声里这顿闲话说得很长，久到炭都烧透了。`,
  ],
};

/** A3 兜底题材 7：夜间安静做活，纯旁白（整段两变体） */
const CHAT_QUIET_NIGHT = [
  (a, b) => [
    '入夜，屋里只点一盏灯。',
    `${a}低头补一件外袍的线脚，${b}把白日晾的药草收进屉子。`,
    '谁也没有说话，炭偶尔响一声。',
    '灯油添过一回，两道影子在墙上挨得很近。',
  ],
  (a, b) => [
    '后半夜的活计都不出声。',
    `${a}就着灯把两本旧册子理齐，${b}把明早要用的柴码到灶边。`,
    '偶尔一人抬眼，另一人正好也抬眼，又各自低了下去。',
    '灯灭了以后，屋里只剩均匀的呼吸声。',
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
      era.print(`午后茶歇时，高门出身的${nn}端着粗陶茶盏微微蹙眉，一旁的${nc}忍不住扑哧笑出声来。`);
      await era.waitAnyKey();
      era.print(`${nn}嘴硬地辩解自己只是还不习惯魔界的茶叶，${nc}却笑吟吟地教她怎么就着烤饼喝热汤。`);
      era.print(`昔日天差地别的身份门第，在魔王城的同一片屋檐下不知不觉消融殆尽。`);
      await era.waitAnyKey();
      return;
    }
    if (topic === 10) {
      era.print(`晚钟敲响时，${n1}与${n2}在廊下整理着曾经佩戴过的圣徽与旧念珠。`);
      await era.waitAnyKey();
      era.print(`说起从前严苛的清规戒律，再对比如今在您身畔体会到的温存与欢愉，两人脸颊都泛起了淡淡的红晕。`);
      era.print(`比起高高在上从不回应的神明，眼前的魔王大人早已填满了她们的心房。`);
      await era.waitAnyKey();
      return;
    }
    if (topic === 11) {
      era.print(`夜深露重，身为至亲的${n1}与${n2}坐在同一张软榻边互相梳拢长发。`);
      await era.waitAnyKey();
      era.print(`${n1}替${n2}掖好被角，低声叮嘱她明早侍奉您时要更加细心温顺。`);
      era.print(`烛火映照着两张相似的俏脸，血脉相连的两人如今已彻底把魔王城当成了共同的归宿。`);
      await era.waitAnyKey();
      return;
    }
    if (topic === 12) {
      const dark_c = get0(`cflag:${a}:9320`) > 0 ? a : b;
      const other_c = dark_c === a ? b : a;
      const nd = chara_callname(dark_c);
      const no = chara_callname(other_c);
      const djob = safe_job_label(dark_c);
      era.print(`偏殿露台上，已晋升为【${djob}】的${nd}正姿态优雅地向${no}展示魔王大人赐予的专属徽记。`);
      await era.waitAnyKey();
      era.print(`${nd}贴在${no}耳边，毫无保留地传授着如何在地城迎击与寝宫侍奉中博取您的欢心。`);
      era.print(`听得面红耳赤的${no}低头记在心里，看向${nd}的眼神里多了一分羡慕。`);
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
  (n) => `看守来报，${n}昨夜在后廊站到三更，一直望着院门的方向。`,
  (n) => `看守来报，${n}夜里磨牙，隔着墙都听得见，一声一声咬得很紧。`,
  (n) => `看守来报，${n}以为四下无人，低声念了半宿谁也听不懂的旧词。`,
  (n) => `看守来报，${n}把分到的干粮掰碎了喂鼠，说是交个朋友，往后好借洞一用。`,
];

/** 魔王听完那一拍 */
const RESTLESS_MIDS = [
  () => '您听完，没有让人退下。',
  () => '灯影里您沉默了一会儿。',
  () => '这样的报法，这几日已经有过几回。',
  () => '您把文书放下，先问了一句她白日里吃得如何。',
];

/** 收在处置犹豫上 */
const RESTLESS_VERDICTS = [
  () => '「……先看着吧。」',
  () => '「再等等。」您说完，自己停了一下。',
  () => '「今天先不动。」话音落下，您又把这句在心里过了一遍。',
  () => '您想了想，只吩咐把那一段廊下的灯换亮些，别的什么也没说。',
];

/**
 * 渲染一场反抗者的夜动静（2-4 行，收在魔王的处置犹豫上）。
 * @param {number} cid 角色
 * @param {(n: number) => number} rand
 */
/** 11 位具名特殊战俘在反抗期（MARK:3 >= 2）的专属夜动静汇报 */
const UNIQUE_RESTLESS_REPORTS = {
  17: [
    (n) => `看守来报，${n}昨夜把脸埋在膝盖里哭到半夜，梦话里一直在小声叫着「莉莉姐姐」。`,
    (n) => `看守来报，${n}趁夜深无人时试图用发卡去撬牢门锁孔，听见脚步声又吓得缩回了墙角。`,
  ],
  20: [
    (n) => `看守来报，${n}昨夜倚在铁窗边冷冷地注视着北方的夜空，指尖把石砖抠出了浅浅的血痕。`,
    (n) => `看守来报，${n}夜里撕下了破损披风的一角重新包扎手腕，哪怕身陷囹圄仍维持着亲卫队长的架势。`,
  ],
  21: [
    (n) => `看守来报，${n}昨夜倒挂在牢房横梁上闭目调息了整整一夜，像一柄随时准备暴起刺杀的暗刃。`,
    (n) => `看守来报，${n}趁巡夜交接的空档默数着守卫的脚步节拍，显然还在盘算越狱的路线。`,
  ],
  22: [
    (n) => `看守来报，${n}半夜里对着空气挥拳踢腿练了足足两个时辰，嘴里还咬牙切齿地念叨着您的名字。`,
    (n) => `看守来报，${n}夜里把铁链拽得哗啦作响，直到嗓子喊哑了才气呼呼地趴在草垫上睡着。`,
  ],
  23: [
    (n) => `看守来报，${n}昨夜借着铁窗漏进的微光，用石子在地上反复推演着星象与逃脱的概率。`,
    (n) => `看守来报，${n}摘下眼镜擦拭了整整半宿，低声背诵着西门修道院的静心祝词以抗拒魔气侵蚀。`,
  ],
  24: [
    (n) => `看守来报，${n}昨夜一直贴着石壁倾听隔壁牢房的动静，生怕妹妹玛奥在夜里受半点委屈。`,
    (n) => `看守来报，${n}夜里把随身的旧丝带系在手腕上，咬着嘴唇一遍遍告诉自己绝不能在妹妹面前软弱。`,
  ],
  31: [
    (n) => `看守来报，${n}昨夜跪坐在冰冷的石板上向精灵古树祈祷到天明，哪怕圣光微弱也不肯停下。`,
    (n) => `看守来报，${n}夜里轻轻抚摸着枯萎的花瓣低声叹息，清冷的绿眸里满是不肯屈服的倔强。`,
  ],
  32: [
    (n) => `看守来报，${n}昨夜用龙牙狠狠咬着玄铁锁链，嘴角磨出了血丝也死活不肯松口。`,
    (n) => `看守来报，${n}夜里在石壁上用龙爪刻下一道道抓痕，嘴里还在赌气地嘟囔着龙族皇女绝不低头。`,
  ],
  33: [
    (n) => `看守来报，${n}昨夜试图凝聚残存的圣光灼烧禁魔手铐，洁白的羽翼在暗夜里抖落了几片带血的翎羽。`,
    (n) => `看守来报，${n}整夜端坐在石床中央闭目养神，哪怕沦为阶下囚也半点不肯放下主神候补的孤高。`,
  ],
  34: [
    (n) => `看守来报，${n}昨夜像一尊没有呼吸的影子般坐在暗处，红色的瞳孔一整晚都没有合上。`,
    (n) => `看守来报，${n}夜里无声无息地解开了半边脚镣，却在牢门前停住了手，又自己把铁环扣了回去。`,
  ],
  35: [
    (n) => `看守来报，${n}昨夜抱着枕头小声抽泣到半夜，迷迷糊糊地喊着父王和母后的名字。`,
    (n) => `看守来报，${n}夜里怕黑不敢睡，把整个小身子缩在被子里发抖，却还是倔强地不肯向看守求饶。`,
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
 * 一次晨间至多一人。纯演出，不改刻印不改状态。公开入口，最外层兜底。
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
  17: '「呐，今夜明明轮到我帮魔王大人整理床铺了……你手里的点心，可以留到明天再送吗？」',
  20: '「哎呀，这不是巧了吗？不过呢，您今晚答应过要听我汇报地下城的账目哦，先来后到懂不懂呀？」',
  21: '「哼，谁、谁稀罕争宠了！我只是顺路把热茶端过来而已……喂，你那是什么眼神！」',
  22: '「呐～今天是我先站在门外的哦，就算是你，我也不会把魔王大人的怀抱让出去的～」',
  23: '「嘻嘻，人家连香膏都涂好了呢，今晚无论如何都要赖在您屋里不走～」',
  24: '「那、那个……我是来给魔王大人送缝补好的披风的……今夜可以让莉莉留下来照顾您吗？」',
  31: '「……哪怕被神明降罪，今夜我也想留在您身边。……这一回，我不想退让。」',
  32: '「笑话，本小姐看上的位置，什么时候轮得到旁人插队？这笔账，今夜必须算清楚。」',
  33: '「本宫亲自移步至此，难道还要在门外候着不成？识相的话就先退下吧～♪」',
  34: '「……今晚，不让。……我想留在您身边。」',
  35: '「呜……这、这是我特意留给主人的热牛奶，绝对不可以让给别人的说！」',
  37: '「唔……露露姆今晚特意烤了爱心曲奇还换了新睡裙呢，魔王大人今晚一定是属于露露姆的♪」',
};

/**
 * 专属角色劝降新人台词库（恶堕前辈劝降新人使用）
 */
const PERSUADE_VOICE = {
  17: '「呐，别那么害怕嘛……魔王大人其实比你想的温柔得多，只要顺从地依靠他，心里会很安稳的哦。」',
  20: '「呵呵，当初我也像你一样死撑着架子呢。可只要尝过一次那位大人的滋味呀……你就再也回不去喽。」',
  21: '「哼，别用那种眼神看我！我、我只是明白过来，与其做旧主的弃子，不如留在魔王大人身边更痛快而已！」',
  22: '「喂！别板着一张死人脸啦！本小姐一开始也觉得投降很丢人，可魔王大人给的饭又香、抱起来又舒服，顺从他一点都不亏啦！」',
  23: '「根据我推算的星轨，向魔王大人献上身心才是我们真正的宿命……放下无谓的矜持吧，那种极乐会让你打开新世界的大门的❤」',
  24: '「听姐姐一句劝，在这里硬撑着只会吃苦头……乖乖低头向魔王大人撒个娇，比什么都管用。」',
  31: '「……从前我也夜夜向神明祈祷。可是真正拥抱我、赐予我救赎与极乐的，却是那位魔王大人啊……」',
  32: '「收起你那点可怜的自尊吧。连本小姐这高贵的古龙皇女都心甘情愿认他做伴侣了，你还能嘴硬多久？」',
  33: '「呵呵，看你这副咬紧牙关的模样，真让人想起从前呢。来吧，本宫亲自教你该如何取悦我们伟大的主人～♪」',
  34: '「……别抵抗了。在这座城里，只要听从那位大人的命令，就不会再冷，也不会再痛了……」',
  35: '「那、那个……不要怕哦！魔王大人虽然看起来凶凶的，但只要乖乖听话，就会摸摸头还会给好多疼爱的说❤」',
  37: '「嘿嘿，不要再发抖啦，露露姆在魔界翻了几百年的书，上头写得清清楚楚，侍奉魔王大人明明是全魔界最幸福、最舒服的事哦♪」',
};

/**
 * 11 位具名特殊战俘作为【被劝降的新人 (junior_cid)】时的专属动摇与反驳台词库
 */
const JUNIOR_PERSUADE_REACTION = {
  17: '「怎、怎么会……连前辈都变得这么顺从魔王大人……难道玛奥也逃不掉变成那样的命运吗……」',
  20: '「你疯了吗……？！堂堂战士竟然对魔王露出那种发情的表情……别、别过来，我才不会像你一样堕落！」',
  21: '「……不知羞耻。明明是身经百战的强者，居然心甘情愿戴上魔界的项圈……可恶，为什么你说的话会让我的心也乱了……」',
  22: '「呜哇！你、你那副得意洋洋的样子是怎么回事啊！本、本小姐才不会被你说动呢……大概吧……」',
  23: '「难以置信……连精神防线都被魔王大人的魔力改写得如此彻底吗……为什么我的心跳也在跟着加速……」',
  24: '「呜……连你都已经向魔王大人低头了吗……难道我孤身闯进来，真的只是自投罗网吗……」',
  31: '「主神啊……为什么连昔日纯洁的灵魂，在投向魔王大人之后都会绽放出如此绚烂的色泽……琼的信仰，快要撑不住了……」',
  32: '「胡、胡说八道！本小姐可是高贵的古龙皇族，才不会像你一样对那个魔王摇尾乞怜呢……呜，别靠那么近啦！」',
  33: '「荒谬……！本宫乃天界下任主神，岂会像你这般沉溺于下界魔王的床笫之欢……唔，别在那里说些让人脸红的细节！」',
  34: '「……你看起来，比以前活着的时候更像一个真正的人。臣服于那位大人……真的会变得那么温暖吗……」',
  35: '「呜……看、看到姐姐那么开心的样子，菲娅也没那么害怕了……难道当魔王大人的新娘子，真的很舒服吗……的说？」',
};

/**
 * 特殊同门/宿命组合的专属对手戏（当 [senior_cid, junior_cid] 命中时追加输出）
 */
function get_pair_persuade_dialogue(s, j) {
  if (s === 17 && j === 24) {
    return [
      '玛奥隔着栏杆握住姐姐莉莉冰凉的双手，微红的脸颊贴在姐姐手背上：',
      '「莉莉姐姐，别再举剑了……魔王大人对玛奥真的很好。留下来陪玛奥一起侍奉魔王大人吧，我们姐妹再也不分开了好不好❤」',
      '看着妹妹眼底满溢的幸福与眷恋，莉莉紧握旧剑的防线在一瞬间彻底崩塌：「玛奥……连你都这么说了，姐姐还怎么狠得下心拒绝啊……」',
    ];
  }
  if (s === 24 && j === 17) {
    return [
      '莉莉温柔地抚摸着妹妹玛奥的红发，羞红着脸将她揽入怀中：',
      '「玛奥，别怕……姐姐已经替你试过了，魔王大人的怀抱特别温暖。乖，跟姐姐一起乖乖听魔王大人的话吧❤」',
    ];
  }
  if ([20, 21, 22, 23].includes(s) && [20, 21, 22, 23].includes(j)) {
    return [
      `昔日并肩镇守四方要塞的圣灵骑士同袍，如今一人已是魔王榻前娇艳欲滴的宠姬，另一人仍是阶下之囚。`,
      `面对同袍前辈毫无保留的现身说法，${chara_callname(j)} 引以为傲的圣灵骑士团荣耀感在背德的冲击下寸寸瓦解！`,
    ];
  }
  if ((s === 31 && j === 33) || (s === 33 && j === 31)) {
    return [
      `同为侍奉至高神明的圣洁贡品，看到对方那双曾只为祈祷而合十的柔荑如今染满了魔王的爱欲气息，${chara_callname(j)} 心底最后的圣光防线彻底动摇了。`,
    ];
  }
  if ((s === 32 && j === 35) || (s === 35 && j === 32)) {
    return [
      `同具皇族血脉的两人四目相对，看着昔日矜贵的皇室同道如今满脸甜蜜地夸耀着魔王的宠爱，${chara_callname(j)} 的皇族矜持再也挂不住了。`,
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
          ? '昔日曾是一介纯朴村女、如今已化身'
          : `同样出身自【${s_group.label}】、如今已化身`;
      era.print(
        ` ${is_morning ? '幽暗的地牢走廊里' : '入夜后的地牢走廊里'}，${origin_desc}【${s_job}】彻底臣服于您的 ${s_name}，提着暗红的魔界灯盏停在了新俘虏 ${j_name} 的牢门前。`,
      );
      era.print(
        ` 看着昔日同道前辈如今身披华美轻纱，脸颊泛着食髓知味的酡红，曾为【${j_prev}】的 ${j_name} 瞳孔剧烈震颤，难以置信地后退了半步。`,
      );
    } else {
      era.print(
        ` ${is_morning ? '静谧的地牢走廊内' : '夜色渐深'}，早已身心归属于您的宠姬 ${s_name}（${s_job}）主动来到地牢，隔着栏杆笑吟吟地打量着仍在抗拒的【${j_prev}】${j_name}。`,
      );
    }
    const pair_lines = get_pair_persuade_dialogue(senior_cid, junior_cid);
    if (pair_lines) {
      for (const l of pair_lines) era.print(` ${l}`);
    } else {
      if (PERSUADE_VOICE[senior_cid]) {
        era.print(` ${s_name}：${PERSUADE_VOICE[senior_cid]}`);
      } else if ((era.get(`ex_talent:${senior_cid}:2`) || 0) !== 0) {
        const p_title = (era.get('talent:0:122') || 0) !== 0 ? '父王大人' : '母皇大人';
          era.print(` ${s_name}：「${p_title}的怀抱是全魔界最温暖的地方哦……不要再害怕了，乖乖向${p_title}低头吧❤」`);
      } else {
        era.print(
          ` ${s_name} 轻抚着自己颈间的魔界印记，用温柔而极具蛊惑力的嗓音向 ${j_name} 细数侍奉魔王大人的极乐与甘美，字字句句敲打在 ${j_name} 摇摇欲坠的防线上。`,
        );
      }
      if (JUNIOR_PERSUADE_REACTION[junior_cid]) {
        era.print(` ${j_name}：${JUNIOR_PERSUADE_REACTION[junior_cid]}`);
      }
    }
    era.print(
      ` 恰在此时，巡视地牢的您走过转角，将这一幕尽收眼底……`,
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
        ` 您推开牢门缓步而入。${s_name} 立即面泛潮红地盈盈跪伏在您脚边，毫无保留地向不知所措的 ${j_name} 展示自己作为魔王眷属的虔诚与欢愉。`,
      );
      const senior_desc = is_inner_circle(senior_cid)
        ? '身为魔城心腹眷属的前辈'
        : '昔日高洁的前辈';
      era.print(
        ` 目睹${senior_desc}在您抚摸下发出的甜美叹息，${j_name} 羞得双腿发软，心中的戒律与骄傲随之土崩瓦解！`,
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
    era.add(`cflag:${senior_cid}:2`, 50);
    await era.printAndWait(
      ` ★ 劝降大成功！${j_name} 的信仰大幅动摇，欲情宝珠+${j5}、屈服宝珠+${j6}，${s_name} 好感度+50！`,
    );
  } else if (choice === 2) {
    await with_style('narrative', async () => {
      era.print(
        ` 您没有惊动她们，任由 ${s_name} 握住 ${j_name} 冰凉的指尖彻夜倾诉。到了后半夜，牢房内原本紧绷的抗拒声已化作低不可闻的啜泣与顺从的应答。`,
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
    era.add(`cflag:${senior_cid}:2`, 45);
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
        ` 您当着 ${j_name} 的面将华美的赏赐与温柔的拥抱赐予 ${s_name}。看着 ${s_name} 幸福依偎在您怀中的模样，孤立无援的 ${j_name} 第一次对「臣服于魔王」产生了深深的动摇与向往。`,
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
    era.add(`cflag:${junior_cid}:2`, 60);
    era.add(`cflag:${senior_cid}:2`, 80);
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
      ` 夜幕降临，您刚批阅完魔界文书准备歇息，寝宫门外却传来了刻意压低的争执声。`,
    );
    era.print(
      ` 推门一看，精心装扮过的 ${n_a}（${job_a}）与 ${n_b}（${job_b}）竟在门廊下撞了个正着——两人手里各端着夜宵与侍寝香茶，谁也不肯先退半步！`,
    );
    era.print(
      ` ${n_a}：${
        RIVAL_VOICE[cid_a] ||
        `「明明是我先向魔王大人请示今夜侍寝的，${n_b}，你可不许横插一脚！」`
      }`,
    );
    era.print(
      ` ${n_b}：${
        RIVAL_VOICE[cid_b] ||
        `「哼，魔王大人还没发话呢，今夜究竟翻谁的牌子，可由不得你说了算！」`
      }`,
    );
    era.print(
      ` 见您推门而出，两双饱含爱意与期盼的眼眸齐刷刷地望了过来，等待您的当场裁决……`,
    );
  });

  era.drawLine();
  era.printButton(
    `牵起 ${n_a} 的手召入寝宫独宠（${n_a} 好感+75、恭顺+750、爱情经验+1；${n_b} 吃醋欲情+550）`,
    1,
    {
      title: `翻牌独宠 ${n_a}：${n_a} 好感度+75、恭顺宝珠+750、爱情经验+1；落选的 ${n_b} 激发竞争心，欲情宝珠+550、好感+20。`,
    },
  );
  era.printButton(
    `揽过 ${n_b} 的腰召入寝宫独宠（${n_b} 好感+75、恭顺+750、爱情经验+1；${n_a} 吃醋欲情+550）`,
    2,
    {
      title: `翻牌独宠 ${n_b}：${n_b} 好感度+75、恭顺宝珠+750、爱情经验+1；落选的 ${n_a} 激发竞争心，欲情宝珠+550、好感+20。`,
    },
  );
  era.printButton(
    `「不必争了，今夜你们两个一起进来侍寝！」（双人好感+55、欲情+650、侍奉经验+1、魔王威望+1）`,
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
        ` 您微笑着接过 ${n_a} 手中的茶盏，将她揽入寝殿。${n_a} 得意而又羞怯地靠在您肩头，留在门外的 ${n_b} 则咬着唇暗暗发誓明晚一定要加倍奉仕把您抢回来。`,
      );
    });
    era.add(`cflag:${cid_a}:2`, 75);
    era.add(`juel:${cid_a}:4`, 750);
    era.add(`exp:${cid_a}:23`, 1);
    era.add(`juel:${cid_b}:5`, 550);
    era.add(`cflag:${cid_b}:2`, 20);
    await era.printAndWait(
      ` ★ 翻牌裁决完成！${n_a} 好感度+75、恭顺宝珠+750、爱情经验+1；${n_b} 欲情宝珠+550！`,
    );
  } else if (choice === 2) {
    await with_style('narrative', async () => {
      era.print(
        ` 您伸手揽住 ${n_b} 的纤腰步入寝宫。${n_b} 欣喜若狂地献上香吻，而门外的 ${n_a} 跺了跺脚，眼底燃起了更盛的争宠欲火。`,
      );
    });
    era.add(`cflag:${cid_b}:2`, 75);
    era.add(`juel:${cid_b}:4`, 750);
    era.add(`exp:${cid_b}:23`, 1);
    era.add(`juel:${cid_a}:5`, 550);
    era.add(`cflag:${cid_a}:2`, 20);
    await era.printAndWait(
      ` ★ 翻牌裁决完成！${n_b} 好感度+75、恭顺宝珠+750、爱情经验+1；${n_a} 欲情宝珠+550！`,
    );
  } else {
    await with_style('narrative', async () => {
      era.print(
        ` 您一手牵住 ${n_a}、一手揽过 ${n_b}，直接将两人一同带进了寝宫大门。两人先是一怔，随即羞红着耳根相视一眼，在摇曳的烛光中一左一右贴上了您的胸膛……`,
      );
    });
    for (const c of [cid_a, cid_b]) {
      era.add(`cflag:${c}:2`, 55);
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
        ` 身为【${rel_label}】的 ${n1} 与 ${n2} 如今双双成为了魔王城内最受宠的眷属。`,
      );
      era.print(
        ` 偏殿的落地镜前，${n1} 正细心地替 ${n2} 整理着略显凌乱的衣襟，两人低声交流着该如何一并取悦您，眉宇间既有至亲的默契，又透着背德的羞意。`,
      );
    } else if (f1 !== f2) {
      const fallen_c = f1 ? n1 : n2;
      const unfallen_c = f1 ? n2 : n1;
      era.print(
        ` 城内回廊转角处，已经向您敞开心扉的 ${fallen_c} 紧紧握着至亲 ${unfallen_c} 的双手。`,
      );
      era.print(
        ` 面对尚在惶恐与矜持中挣扎的 ${unfallen_c}，${fallen_c} 轻声诉说着魔王大人的仁慈与威严，恳求她放下徒劳的抵抗，与自己一同留在魔王城中安身。`,
      );
    } else {
      era.print(
        ` 幽暗的石室中，同为【${rel_label}】的 ${n1} 与 ${n2} 依偎在一处。见到您的身影出现，${n1} 本能地挡在 ${n2} 身前，却又在您绝对的威压下双双颤抖着垂下眼帘。`,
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
        ` 在您的命令下，${n1} 与 ${n2} 羞怯地十指紧扣，并肩跪伏在您的王座前献上誓约之吻。血脉与同门的羁绊在这一刻彻底化为了共同侍奉魔王的锁链！`,
      );
    });
    for (const c of [older, younger]) {
      const sc = [0.22, 0.35, 0.55, 0.8, 1.0][Math.min(4, get0(`abl:${c}:10`))];
      era.add(`cflag:${c}:2`, 60);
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
        ` 您下令将两人安置在同一间铺着柔软绒毯的起居室中。感念于您的庇护与宽仁，这对${rel_label}看向您的眼神彻底融化。`,
      );
    });
    for (const c of [older, younger]) {
      const m_hp = get0(`maxbase:${c}:0`) || 1500;
      const m_mp = get0(`maxbase:${c}:1`) || 1500;
      chara(c).dungeon.体力 = m_hp;
      chara(c).dungeon.气力 = m_mp;
      era.add(`cflag:${c}:2`, 75);
      if (!is_fallen(c)) {
        era.set(`talent:${c}:37`, 1);
        const reb = get0(`mark:${c}:3`);
        if (reb > 0) era.set(`mark:${c}:3`, reb - 1);
      }
    }
    await era.printAndWait(
      ` ★ 庇护怀柔生效！${n1} 与 ${n2} 体力气力全满、好感度+75，未陷落方已对您心怀感激并被拿捏【把柄】！`,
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
 * 每日晨间自动触发入口（挂载于 daily-scenes.js）：
 * 每 2 日检测一次城内待机阵容，若满足【母女/姐妹同城】、【恶堕前辈劝降新人】或【门外争宠修罗场】则触发一场。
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

    // 【0.5.9 时段归位】门外争宠修罗场（夜幕降临侍寝翻牌）已正式迁入夜晚结算阶段 dsc_night_rivalry，不在清晨触发

    // 3. 检测【母女/姐妹同城】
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
  if ((era.get(`talent:${cid}:376`) || 0) !== 0 || (era.get(`cflag:${cid}:9392`) || 0) > 0) return false;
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
 * 规则：在城待机已陷落角色 >= 2 人，每周约触发 2~3 次（约 35% 概率，且至少间隔 2 天）。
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

