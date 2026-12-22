/**
 * @file 橙品异闻半预设勇者池（5 大类 × 10 位 = 50 位）。
 *
 * 定位：
 *   - 在随机勇者摇出 7% 橙品（rarity_tier === 4）且为女性时，以 40% 概率
 *     （占全随机勇者 2.8%）从中不重复抽取一位半预设橙品强敌；
 *   - 仅使用安全泛用名/公版名 + 意象称号，零商业 IP 全名，且与随机名字库零重叠；
 *   - 强制锁定洁净底线（处女=1、清空初始 V/A/性交经验、剔除破防/OOC 负面素质），
 *     同时保留次要技能与数值的随机浮动，并复用 17 套通用性格口上。
 */
'use strict';

const era = require('#/era-electron');
const {
  char_body_generate_wapped,
  char_bust_regenerate_wapped,
  race_age_generate,
} = require('#/chara/chara-body');

const ORANGE_EE_RATE_IN_ORANGE = 40; // 7% 橙品 × 40% = 2.8% 总爆率

const ORANGE_EE_GROUPS = Object.freeze({
  myth: '神话童话重构',
  fantasy: '经典西幻传奇',
  motif: '东方意象巡礼',
  folklore: '志怪和风剑客',
  gothic: '哥特秘仪猎人',
});

const GUARD_STRIP_TALENTS = Object.freeze([
  31, // 看轻贞操
  33, // 开放
  36, // 不知羞耻
  46, // 药物上瘾
  47, // 喜欢精液
  57, // 漏尿癖
  60, // 容易自慰
  70, // 接受快感
  72, // 容易上瘾
  74, // 自慰狂
  75, // 性爱狂
  76, // 淫乱
  77, // 后穴狂
  78, // 弄乳狂
  80, // 性倒错
  89, // 露出狂
  157, // 妊娠/孕态标记
  231, // 淫乳
  232, // 淫壶
  233, // 淫肛
]);

const ALL_JOB_IDS = Object.freeze([
  200, 201, 202, 203, 204, 205, 206, 207, 208, 209,
  210, 211, 212, 213, 214, 215, 216, 217, 218, 219, 221, 222, 223,
]);

const ALL_PERSONALITY_IDS = Object.freeze([
  160, 161, 162, 163, 164, 165, 166, 167, 168, 169,
  170, 171, 172, 173, 174, 175, 176, 177, 178, 179,
  385, 386, 387, 388,
]);

const BUST_IDS = Object.freeze([109, 110, 114, 116, 119]);
const BODY_IDS = Object.freeze([99, 100, 263]);
const SKIN_IDS = Object.freeze([244, 253, 255]);

/**
 * 50 位橙品异闻半预设勇者（全部使用女性合法通用性格，不含男性专属 174）。
 * race 遵循 look-info.js RACE_MAP（0人类/1精灵/3吸血鬼/6天使/7暗精灵/9魔族）。
 * hair_color 遵循 look-info.js HAIR_COLOR_ALT_MAP（1金/2栗/3黑/4红/5银/6蓝/7绿/8紫/9白/10暗金/11粉/12亚麻/13水蓝/14薰衣草紫/15酒红/16翡翠）。
 */
const ORANGE_EASTER_EGG_ROSTER = Object.freeze([
  // === A 组：公版神话 / 童话 / 历史传奇暗黑重构（10 位）===
  {
    key: 'ee:mordred', group: 'myth', title: '[圆桌叛剑]', name: '莫德蕾德',
    race: 0, job: 219, personality: 177, hair_color: 1,
    talents: [15, 11, 30],
    enter_line: '「王座也好魔王也罢，我只认手里这把剑劈出来的道理。」',
  },
  {
    key: 'ee:ruby', group: 'myth', title: '[红帽猎手]', name: '露比',
    race: 0, job: 221, personality: 175, hair_color: 4, bust: 109, body: 100,
    talents: [23, 258, 30],
    enter_line: '「别误会，大灰狼我早就猎完了，今天换换口味。」',
  },
  {
    key: 'ee:nimue', group: 'myth', title: '[湖中圣女]', name: '妮缪',
    race: 1, job: 201, personality: 160, hair_color: 13, skin: 255,
    talents: [92, 30, 241],
    enter_line: '「湖面映出了这座城的不安，我来替它画上句点。」',
  },
  {
    key: 'ee:atalanta', group: 'myth', title: '[月神猎手]', name: '阿塔兰忒',
    race: 1, job: 208, personality: 164, hair_color: 7,
    talents: [15, 258, 30],
    enter_line: '「跑得过我的箭，你才有资格跟我谈条件。」',
  },
  {
    key: 'ee:persephone', group: 'myth', title: '[冥府新娘]', name: '珀耳塞福涅',
    race: 7, job: 222, personality: 163, hair_color: 8, bust: 110,
    talents: [15, 30, 250],
    enter_line: '「你的地下城倒挺像冥府，可惜主人差了点意思。」',
  },
  {
    key: 'ee:jeanne', group: 'myth', title: '[断罪圣女]', name: '让娜',
    race: 0, job: 214, personality: 176, hair_color: 1,
    talents: [30, 15, 12],
    enter_line: '「火焰烧不尽信念，你的城墙也拦不住我。」',
  },
  {
    key: 'ee:odette', group: 'myth', title: '[白羽剑舞]', name: '奥黛特',
    race: 0, job: 217, personality: 163, hair_color: 9, skin: 255,
    talents: [91, 30, 258],
    enter_line: '「诅咒教我学会了如何在刀尖上起舞，请多指教。」',
  },
  {
    key: 'ee:aurora', group: 'myth', title: '[荆棘醒姬]', name: '奥萝拉',
    race: 0, job: 205, personality: 388, hair_color: 1, skin: 255,
    talents: [15, 30, 111],
    enter_line: '「睡了太久筋骨都僵了，刚好拿你的魔物热热身。」',
  },
  {
    key: 'ee:brynhildr', group: 'myth', title: '[瓦尔基里]', name: '布伦希尔德',
    race: 6, job: 214, personality: 173, hair_color: 5, bust: 110,
    talents: [15, 30, 252],
    enter_line: '「英灵殿不收懦夫，让我看看你配不配做对手。」',
  },
  {
    key: 'ee:alice', group: 'myth', title: '[镜中旅者]', name: '爱丽丝',
    race: 0, job: 201, personality: 387, hair_color: 1, bust: 109, body: 100,
    talents: [23, 50, 30],
    enter_line: '「兔子洞尽头居然是魔王城，今天的茶会真热闹。」',
  },

  // === B 组：经典西幻 / CRPG 职业传奇致敬（10 位）===
  {
    key: 'ee:sylvie', group: 'fantasy', title: '[白狼游刃]', name: '希尔薇',
    race: 0, job: 219, personality: 164, hair_color: 5, skin: 255,
    talents: [111, 21, 30],
    enter_line: '「两把剑，一把砍魔物，一把砍自以为是的魔王。」',
  },
  {
    key: 'ee:celeste', group: 'fantasy', title: '[灰袍星术师]', name: '塞蕾丝',
    race: 0, job: 201, personality: 172, hair_color: 5,
    talents: [50, 241, 30],
    enter_line: '「星轨偏了三度，说明你这座地牢今晚该换主人了。」',
  },
  {
    key: 'ee:nyx', group: 'fantasy', title: '[幽暗独行]', name: '妮克丝',
    race: 7, job: 203, personality: 166, hair_color: 9, skin: 253,
    talents: [18, 258, 30],
    enter_line: '「在幽暗地域混出来的，可不会中你这种小儿科陷阱。」',
  },
  {
    key: 'ee:camilla', group: 'fantasy', title: '[赤炎战狂]', name: '卡蜜拉',
    race: 9, job: 200, personality: 161, hair_color: 4, bust: 110,
    talents: [25, 41, 30],
    enter_line: '「哈哈，总算来个能扛住我三斧头的家伙了！」',
  },
  {
    key: 'ee:isobel', group: 'fantasy', title: '[暗月修女]', name: '伊索贝尔',
    race: 0, job: 202, personality: 178, hair_color: 3, skin: 255,
    talents: [11, 30, 15],
    enter_line: '「记忆可以丢，但我要讨的债，一笔都不会忘。」',
  },
  {
    key: 'ee:fiona', group: 'fantasy', title: '[金蔷薇吟游]', name: '菲奥娜',
    race: 1, job: 215, personality: 387, hair_color: 10,
    talents: [91, 25, 28],
    enter_line: '「别急着动手呀，先听我把你落败的诗编完好不好？」',
  },
  {
    key: 'ee:cecilia', group: 'fantasy', title: '[白银誓约]', name: '塞西莉亚',
    race: 0, job: 214, personality: 176, hair_color: 5,
    talents: [30, 15, 12],
    enter_line: '「以白银之誓起誓，今日必将此地暗影斩尽。」',
  },
  {
    key: 'ee:aerilian', group: 'fantasy', title: '[古树守望]', name: '艾瑞莉安',
    race: 1, job: 212, personality: 160, hair_color: 16,
    talents: [30, 92, 241],
    enter_line: '「森林记住了你的每一次掠夺，现在轮到自然回敬了。」',
  },
  {
    key: 'ee:valeria', group: 'fantasy', title: '[猩红猎手]', name: '瓦莱莉亚',
    race: 3, job: 221, personality: 177, hair_color: 15, skin: 255,
    talents: [111, 252, 30],
    enter_line: '「同类相残最没意思，但猎杀魔王另当别论。」',
  },
  {
    key: 'ee:clarissa', group: 'fantasy', title: '[秘银炼金姬]', name: '克拉丽莎',
    race: 0, job: 216, personality: 385, hair_color: 1, body: 100,
    talents: [55, 28, 30],
    enter_line: '「哼，别把我的贤者之石跟街边药水混为一谈！」',
  },

  // === C 组：轻度东方 / 二次元意象留白（10 位）===
  {
    key: 'ee:sango', group: 'motif', title: '[潮汐军师]', name: '珊瑚',
    race: 0, job: 206, personality: 172, hair_color: 11, bust: 109, body: 100,
    talents: [30, 50, 91],
    enter_line: '「我的计算如果无误的话，魔王的失败已经确定下来了。」',
  },
  {
    key: 'ee:rinne', group: 'motif', title: '[无想剑豪]', name: '凛音',
    race: 0, job: 219, personality: 163, hair_color: 8, bust: 110,
    talents: [15, 30, 252],
    enter_line: '「杂念太多，连出鞘的资格都没有。」',
  },
  {
    key: 'ee:ayane', group: 'motif', title: '[白鹭剑姬]', name: '绫音',
    race: 0, job: 205, personality: 160, hair_color: 13, skin: 255,
    talents: [30, 50, 113],
    enter_line: '「失礼了，既然拔了剑，我便不会留手。」',
  },
  {
    key: 'ee:momiji', group: 'motif', title: '[彼岸引灯]', name: '红叶',
    race: 0, job: 222, personality: 175, hair_color: 3, bust: 109, body: 100,
    talents: [25, 23, 30],
    enter_line: '「大老远就闻到这儿阴气重，刚好顺路来拉个生意！」',
  },
  {
    key: 'ee:iluna', group: 'motif', title: '[白发古医]', name: '伊露娜',
    race: 1, job: 216, personality: 386, hair_color: 9,
    talents: [55, 21, 30],
    enter_line: '「你的地下城结构漏洞百出，我可以花三小时逐条告诉你。」',
  },
  {
    key: 'ee:lunaria', group: 'motif', title: '[苍穹星歌]', name: '露娜莉亚',
    race: 6, job: 217, personality: 173, hair_color: 5, skin: 255,
    talents: [91, 30, 25],
    enter_line: '「若歌声能抚平战火，我愿为你唱完这一曲。」',
  },
  {
    key: 'ee:rena', group: 'motif', title: '[绯红幼主]', name: '蕾娜',
    race: 3, job: 222, personality: 385, hair_color: 13, bust: 109, body: 100,
    talents: [15, 18, 30],
    enter_line: '「区区魔王也敢直视我的眼睛？先跪下来报上名号！」',
  },
  {
    key: 'ee:sakura', group: 'motif', title: '[银刃侍从长]', name: '咲良',
    race: 0, job: 203, personality: 164, hair_color: 5,
    talents: [252, 258, 30],
    enter_line: '「打扫战场和收拾失礼的魔王，都在我的职责之内。」',
  },
  {
    key: 'ee:mera', group: 'motif', title: '[红莲爆炎使]', name: '梅拉',
    race: 9, job: 201, personality: 161, hair_color: 3, bust: 109, body: 100,
    talents: [28, 23, 241],
    enter_line: '「一天只放一发就够把你这破城炸上天，看好了！」',
  },
  {
    key: 'ee:fierna', group: 'motif', title: '[千年白发徒]', name: '菲尔娜',
    race: 1, job: 201, personality: 388, hair_color: 9, bust: 109, body: 100,
    talents: [50, 21, 241],
    enter_line: '「嗯？顺路找本民间魔法书而已，魔王顺手解决了吧。」',
  },

  // === D 组：古典志怪 / 和风传闻与武家剑客（10 位）===
  {
    key: 'ee:tamamo', group: 'folklore', title: '[九尾遗脉]', name: '玉藻',
    race: 9, job: 222, personality: 166, hair_color: 1, bust: 110,
    talents: [91, 92, 250],
    enter_line: '「妾身不过想借魔王大人的地盘歇歇脚，怎么还动刀动枪的？」',
  },
  {
    key: 'ee:kaguya', group: 'folklore', title: '[蓬莱月姬]', name: '辉夜',
    race: 0, job: 201, personality: 163, hair_color: 3, skin: 255,
    talents: [15, 30, 92],
    enter_line: '「这世间难得有让我提得起兴致的城池，别太快倒下。」',
  },
  {
    key: 'ee:kaori', group: 'folklore', title: '[绯樱妖刀]', name: '霞织',
    race: 0, job: 219, personality: 178, hair_color: 4,
    talents: [15, 252, 30],
    enter_line: '「刀在哭，它在催我砍开你的王座。」',
  },
  {
    key: 'ee:mafuyu', group: 'folklore', title: '[雪原孤女]', name: '真冬',
    race: 1, job: 201, personality: 386, hair_color: 9, skin: 255,
    talents: [21, 30, 241],
    enter_line: '「风雪停之前，你不该离开这座石室。」',
  },
  {
    key: 'ee:shizuru', group: 'folklore', title: '[鞍马隐忍]', name: '静流',
    race: 0, job: 207, personality: 164, hair_color: 3,
    talents: [258, 252, 30],
    enter_line: '「你的巡逻换班慢了三息，足够我摸到王座背后。」',
  },
  {
    key: 'ee:hizuki', group: 'folklore', title: '[朱雀舞姬]', name: '绯月',
    race: 0, job: 217, personality: 161, hair_color: 4, bust: 110,
    talents: [91, 28, 30],
    enter_line: '「这一支炎舞，烧尽的可是你半座地下城。」',
  },
  {
    key: 'ee:chitose', group: 'folklore', title: '[青竹剑圣]', name: '千岁',
    race: 0, job: 205, personality: 177, hair_color: 7,
    talents: [15, 30, 12],
    enter_line: '「无门无派，只为讨教魔王城最强一剑。」',
  },
  {
    key: 'ee:shiori', group: 'folklore', title: '[百鬼画师]', name: '诗织',
    race: 0, job: 212, personality: 387, hair_color: 3,
    talents: [23, 50, 250],
    enter_line: '「哇，你手下的魔物长得好别致，能让我画完再打吗？」',
  },
  {
    key: 'ee:aoba', group: 'folklore', title: '[黑羽武僧]', name: '苍叶',
    race: 9, job: 218, personality: 177, hair_color: 3,
    talents: [258, 41, 30],
    enter_line: '「花里胡哨的魔法省省吧，接我三拳再说话！」',
  },
  {
    key: 'ee:tsubaki', group: 'folklore', title: '[椿社神主]', name: '椿姬',
    race: 0, job: 206, personality: 176, hair_color: 3,
    talents: [30, 92, 63],
    enter_line: '「秽气已经漫过山门，请随我净身伏诛。」',
  },

  // === E 组：魂系 / 维多利亚哥特 / 蒸汽秘仪猎人（10 位）===
  {
    key: 'ee:aria', group: 'gothic', title: '[灰烬守火人]', name: '艾莉娅',
    race: 0, job: 202, personality: 160, hair_color: 5, skin: 255,
    talents: [30, 92, 63],
    enter_line: '「余火将熄，愿我为你主持最后一场安魂礼。」',
  },
  {
    key: 'ee:maria', group: 'gothic', title: '[星辰钟塔剑]', name: '玛利亚',
    race: 0, job: 219, personality: 163, hair_color: 12,
    talents: [15, 252, 30],
    enter_line: '「尸体就该安分躺着，你不该窥探钟塔之上的秘密。」',
  },
  {
    key: 'ee:malena', group: 'gothic', title: '[猩红花剑]', name: '玛莲娜',
    race: 0, job: 205, personality: 177, hair_color: 4,
    talents: [15, 41, 30],
    enter_line: '「我从未尝过败绩，今天也不会例外。」',
  },
  {
    key: 'ee:selene', group: 'gothic', title: '[满月魔女]', name: '塞勒涅',
    race: 1, job: 201, personality: 164, hair_color: 6,
    talents: [92, 15, 30],
    enter_line: '「群星已定，你不过是我通往暗月途中的一块绊脚石。」',
  },
  {
    key: 'ee:victoria', group: 'gothic', title: '[发条秘探]', name: '维多利亚',
    race: 0, job: 221, personality: 172, hair_color: 2,
    talents: [50, 258, 30],
    enter_line: '「齿轮咬合误差零点一秒，你的机关已被我拆完了。」',
  },
  {
    key: 'ee:ursula', group: 'gothic', title: '[鸟嘴炼金师]', name: '乌尔苏拉',
    race: 0, job: 216, personality: 166, hair_color: 8,
    talents: [23, 55, 61],
    enter_line: '「魔王的血样可是千金难买，乖乖躺上手术台吧。」',
  },
  {
    key: 'ee:adele', group: 'gothic', title: '[深海秘学者]', name: '阿黛尔',
    race: 0, job: 222, personality: 162, hair_color: 6, skin: 255,
    talents: [50, 92, 30],
    enter_line: '「那本古卷在催我来这里……对不起，我停不下来。」',
  },
  {
    key: 'ee:katerina', group: 'gothic', title: '[黑蔷薇伯爵]', name: '卡特琳娜',
    race: 3, job: 219, personality: 163, hair_color: 3, bust: 110,
    talents: [15, 91, 30],
    enter_line: '「失礼的侵入者是我，但失礼的败者马上会是你。」',
  },
  {
    key: 'ee:beatrice', group: 'gothic', title: '[异端审问官]', name: '贝阿朵莉丝',
    race: 0, job: 214, personality: 178, hair_color: 10,
    talents: [30, 15, 11],
    enter_line: '「异端没有辩解的权利，罪状会在你倒下后宣读。」',
  },
  {
    key: 'ee:natalia', group: 'gothic', title: '[守墓人偶师]', name: '娜塔莉亚',
    race: 7, job: 212, personality: 386, hair_color: 5, bust: 109, body: 100,
    talents: [21, 92, 30],
    enter_line: '「我的孩子们都很喜欢这座地下城，能把你做成新收藏吗？」',
  },
]);

/**
 * 在当前存档中挑选一位尚未登场的橙品异闻半预设模板。
 * @param {(n: number) => number} rand_n
 * @returns {object|null}
 */
function pick_orange_easter_egg(rand_n) {
  const used = new Set();
  for (const other of era.getAddedCharacters()) {
    const k = String(era.get(`cstr:${other}:95`) || '');
    if (k.startsWith('ee:')) {
      used.add(k);
    }
  }
  const avail = ORANGE_EASTER_EGG_ROSTER.filter((tpl) => !used.has(tpl.key));
  if (avail.length === 0) {
    return null;
  }
  return avail[rand_n(avail.length)];
}

/**
 * 将橙品异闻半预设模板叠加到一名女性橙品随机勇者身上，并执行防 OOC 洁净底线锁。
 * 保留既有战斗技能/次要素质/数值浮动，仅锚定名称、称号、种族、职阶、性格与核心人设素质。
 * @param {number} cid
 * @param {object} tpl
 * @param {(n: number) => number} [rand_n]
 * @returns {void}
 */
function apply_orange_easter_egg(cid, tpl, rand_n) {
  if (!tpl) return;

  // 1. 名称、唯一去重键、异闻称号与战前宣言
  era.set(`callname:${cid}:-1`, tpl.name);
  era.set(`callname:${cid}:-2`, tpl.name);
  era.set(`cstr:${cid}:1`, tpl.name);
  era.set(`cstr:${cid}:90`, tpl.name);
  era.set(`cstr:${cid}:95`, tpl.key);
  era.set(`cstr:${cid}:97`, tpl.title);
  era.set(`cstr:${cid}:98`, tpl.enter_line);

  // 2. 职阶与性格互斥清洗 + 锚定
  for (const jid of ALL_JOB_IDS) {
    era.set(`talent:${cid}:${jid}`, 0);
  }
  era.set(`talent:${cid}:${tpl.job}`, 1);

  for (const pid of ALL_PERSONALITY_IDS) {
    era.set(`talent:${cid}:${pid}`, 0);
  }
  era.set(`talent:${cid}:${tpl.personality}`, 1);

  // 3. 种族与发色/体型外貌锚点
  era.set(`talent:${cid}:314`, tpl.race);
  era.set(`talent:${cid}:321`, tpl.race);
  era.set(`cflag:${cid}:314`, tpl.race);
  era.set(`talent:${cid}:300`, tpl.hair_color);

  if (tpl.bust) {
    for (const bid of BUST_IDS) era.set(`talent:${cid}:${bid}`, 0);
    era.set(`talent:${cid}:${tpl.bust}`, 1);
  }
  if (tpl.body) {
    for (const bid of BODY_IDS) era.set(`talent:${cid}:${bid}`, 0);
    era.set(`talent:${cid}:${tpl.body}`, 1);
  }
  if (tpl.skin) {
    for (const sid of SKIN_IDS) era.set(`talent:${cid}:${sid}`, 0);
    era.set(`talent:${cid}:${tpl.skin}`, 1);
  }
  if (tpl.body) {
    char_body_generate_wapped(cid, rand_n);
  } else if (tpl.bust) {
    char_bust_regenerate_wapped(cid, rand_n);
  }
  const hAge = era.get(`cflag:${cid}:451`) || 0;
  if (hAge > 0) {
    era.set(`cflag:${cid}:452`, race_age_generate(hAge, tpl.race, rand_n));
  }

  // 4. 防 OOC 洁净底线锁：强制处女、清空初始性经历、剔除破防负面素质
  era.set(`talent:${cid}:0`, 1);
  era.set(`exp:${cid}:0`, 0);
  era.set(`exp:${cid}:1`, 0);
  era.set(`exp:${cid}:5`, 0);
  era.set(`exp:${cid}:60`, 0);
  era.set(`exp:${cid}:62`, 0);
  era.set(`cflag:${cid}:15`, 0);
  era.set(`cstr:${cid}:3`, '');
  era.set(`cflag:${cid}:16`, -1);
  for (const bad of GUARD_STRIP_TALENTS) {
    era.set(`talent:${cid}:${bad}`, 0);
  }

  // 5. 锚定核心正向性格/能力素质
  for (const tid of tpl.talents || []) {
    era.set(`talent:${cid}:${tid}`, 1);
  }

  // 6. 上报异闻勇者图鉴（1=已遭遇·浅亮；后续俘获/收编时升级为 2=已收编·金标）
  try {
    require('#/system/event-bus-lite').call_handler('ach:codex_ee_hero', tpl.key, 1);
  } catch (_) {
    /* 图鉴增益层容错 */
  }
}

module.exports = {
  ORANGE_EE_RATE_IN_ORANGE,
  ORANGE_EE_GROUPS,
  ORANGE_EASTER_EGG_ROSTER,
  GUARD_STRIP_TALENTS,
  pick_orange_easter_egg,
  apply_orange_easter_egg,
};
