/**
 * @file 外观信息式中函数（issue #389，N5）：`get_look_info(cid, kind)`。
 *
 * 本文件只承载这一个纯计算函数：它被 `ere/chara/look.js`（同主题的其余
 * 五个函数）与八个外部模块消费，且 **被 ere/dungeon/dungeon-lovers.js 反向
 * 依赖**——LOOK_INFO_LOVE 要用 dungeon-lovers 的 LOVER_NAMES，若两者同处一个
 * 模块即成 require 环（CJS 下先启动的一方拿到空 exports）。拆成叶子模块是
 * 消环的办法，不是分层主张。
 *
 * == 与 kojo-dungeon-bitch-log.js 旧子集的关系（这张工单的「调用面不留两份」）==
 *
 * #185（H16）在 `ere/kojo/kojo-dungeon-bitch-log.js` 里实现过本函数的 11 个
 * kind 子集（#383/#391 各补过一个）。#389 把那份实现整体搬到这里、补齐其余
 * kind，并让 kojo 侧改成 require——两份实现就此消失，全项目只剩这一份。
 * 子集原有的 11 个 kind 的返回值逐字未变（有测试锁），搬家不搬语义。
 *
 * == 三处等价判定 ==
 *
 *   - **"魅力点" CASE 29 用 PRINT 而非赋值**：旧写法是
 *     `SIF 男人||扶她 PRINT 自己的鸡鸡` / `SIF 不是两者 PRINT 私处`，
 *     LOCALS 保持空串。式中函数调用 PRINT 在本引擎里没有对应形式（era.print
 *     是异步且会切行），但**两者对调用方的可见效果相同**——调用方一律把
 *     返回值拼进同一句输出，PRINT 的内容先落进同一条输出流、空
 *     LOCALS 什么也不补。故本实现直接**返回**该串，与旧子集一致。
 *   - **"种族12" 旧写法是 GOTO 两个标号**（`$INFO_种族` /
 *     `$INFO_种族2`），效果等于按 TALENT:220 二选一递归调用；本实现按
 *     递归写，与旧子集一致。
 *   - **"原种族" 的 CASEELSE 是 `ARGS = "种族"; RESTART`**
 *     （RESTART = 回到本函数开头重执行）。重入时只改了
 *     ARGS，等价于递归调 "种族" 分支，同样按递归写。
 *
 * == 两处等价改写（不影响返回值）==
 *
 *   - `CASE 2 TO 20` / `CASE 20 TO 50` 这类**闭区间重叠**：CASE 是
 *     先匹配先取，故 20 归前者。here 用 `<=` 链表达同一顺序。
 *   - `TOSTR(v, "$${0}")`＝ 字面量 `$` 拼段号，本实现写 `` `$${v}` ``
 *     ——注意 AGENTS.md 的 `${` 转义约定：模板串里 `$$` 才是字面 `$`。
 *
 * == 未实现的旁支 ==
 *
 * 无。本函数全文实现。
 */

'use strict';

const era = require('#/era-electron');
const { get_preset_by_key } = require('#/data/isekai-rosters/index');

/** 语言中立的回退字串 'ERROR'：未登记的 kind 与各 CASEELSE 的默认值 */
const ERROR = 'ERROR';

/** 定义时的 kind 名（`ELSEIF ARGS == "<名>"` 的实参） */
const KIND = {
  HAIR_COLOR_ALT: '发色（颜色）',
  HAIR_COLOR: '头发颜色',
  HAIR_STYLE_STATE: '头发状态',
  HAIR_LENGTH: '头发长度',
  HAIR_CUT: '头发修剪方式',
  HAIR_STYLE: '发型',
  EYES: '目',
  EYE_COLOR: '瞳色',
  LIPS: '唇',
  BODY: '体型',
  NIPPLE: '乳头',
  PUBIC: '阴毛状态',
  CHARM_POINT: '魅力点',
  HABIT: '癖',
  RACE: '种族',
  RACE2: '种族2',
  RACE12: '种族12',
  PREV_JOB: '成为勇者前的生活',
  HERO_REASON: '成为勇者的契机',
  PENIS: '阴茎的状态',
  JOB: '职业',
  PERSONALITY: '性格',
  MARRIAGE_HISTORY: '婚史',
  FAMILY: '家族',
  ORIGIN_RACE: '原种族',
  NOW_RACE: '现种族',
  COMMON_SENSE_BATTLE: '常识篡改【战斗】',
  COMMON_SENSE_DAILY: '常识篡改【日常】',
};

/** 素质下标（yml/Talent.yml 的名字表；统一取下标的字面量） */
const T_扶她 = 121;
const T_男人 = 122;
const T_精英 = 220;
const T_常识改变战斗 = 281;
const T_常识改变日常 = 283;
const T_头发颜色 = 300;
const T_头发状态 = 301;
const T_头发长度 = 302;
const T_头发修剪方式 = 303;
const T_发型 = 304;
const T_目 = 305;
const T_瞳色 = 306;
const T_唇 = 307;
const T_体型 = 308;
const T_乳头 = 309;
const T_阴毛状态 = 310;
const T_魅力点 = 312;
const T_癖 = 313;
const T_种族 = 314;
const T_成为勇者前的生活 = 315;
const T_成为勇者的契机 = 316;
const T_阴茎的状态 = 318;
const T_种族2 = 319;
const T_家族构成 = 320;
const T_原种族 = 321;
const T_现种族 = 322;
const T_父亲种族 = 323;
const T_母亲种族 = 324;

/** 发型长度档（闭区间） */
const HAIR_LENGTH_SHORT_MAX = 100;
const HAIR_LENGTH_MID_MAX = 200;
const HAIR_LENGTH_LONG_MAX = 300;

/** 体型档 */
const BODY_SLIM_MAX = 100;
const BODY_NORMAL_MAX = 200;
const BODY_PLUMP_MAX = 300;

/** 阴毛状态档 */
const PUBIC_MAX = 500;

/** 结婚对象的性别码（`CASE 0,4,8` / `CASE 1,5,7`） */
const HUSBAND_KINDS = [0, 4, 8];
const FUTA_WIFE_KINDS = [1, 5, 7];

/** 家族构成码的位数（十进制编码） */
const FAMILY_CHILD_DIGITS = [100, 1000];
const FAMILY_SIBLING_DIGITS = [100000, 1000000, 10000000, 100000000];
const FAMILY_MARRIAGE_PLACE = 1000000000;

/** 「职业」扫描的素质区间（`FOR LOCAL, 200, 229`——上界开区间） */
const JOB_RANGE = { start: 200, end: 229 };
/** 「性格」扫描的素质区间（两段 `FOR … 179` / `… 19`） */
const PERSONALITY_RANGE = { start: 160, end: 179 };
const PERSONALITY_EXT_RANGE = { start: 385, end: 389 };
const PERSONALITY_FALLBACK_RANGE = { start: 10, end: 19 };

/**
 * 各 CASE 表的字面量映射（字面量集中在此）。
 * 与 `SELECTCASE`/`CASEELSE` 同构：命中取表、未命中取 fallback。
 */
const HAIR_COLOR_ALT_MAP = {
  1: '金色',
  2: '栗色',
  3: '黑色',
  4: '红色',
  5: '银色',
  6: '蓝色',
  7: '绿色',
  8: '紫色',
  9: '白色',
  10: '暗金色',
  11: '粉色',
  12: '亚麻色',
  13: '水蓝色',
  14: '薰衣草紫',
  15: '酒红色',
  16: '翡翠色',
};

const HAIR_COLOR_MAP = {
  1: '金发',
  2: '栗发',
  3: '黑发',
  4: '红发',
  5: '银发',
  6: '蓝发',
  7: '绿发',
  8: '紫发',
  9: '白发',
  10: '暗金发',
  11: '粉发',
  12: '亚麻发',
  13: '水蓝发',
  14: '薰衣草紫发',
  15: '酒红发',
  16: '翡翠绿发',
};

const HAIR_STATE_MAP = {
  1: '直发',
  2: '卷发',
  3: '内卷发',
  4: '外卷发',
  5: '天然卷',
  6: '大波浪',
};

const HAIR_CUT_MAP = {
  1: '基本剪法',
  2: '齐剪',
  3: '层剪',
  4: '碎发',
  5: '斜刘海',
  6: '遮眉长刘海',
  7: '空气刘海',
};

const HAIR_STYLE_MAP = {
  1: '自然',
  2: '中分',
  3: '不均分',
  4: '长束发',
  5: '马尾',
  6: '侧马尾',
  7: '垂发辫',
  8: '双马尾',
  9: '顶束发',
  10: '侧束发',
  11: '鱼骨辫',
  12: '卷发',
  13: '姬发式',
  14: '双麻花辫',
  15: '单丸子头',
  16: '双团子头',
  17: '狼尾短发',
  18: '优雅盘发',
  19: '公主半扎发',
  20: '遮眼斜长发',
};

const EYES_MAP = {
  1: '细长眼',
  2: '大眼',
  3: '深邃眼',
  4: '吊眼',
  5: '水汪汪眼',
  6: '标准眼',
  7: '三白眼',
  8: '下垂眼',
  9: '丹凤眼',
  10: '杏仁眼',
  11: '半睁慵懒眼',
  12: '猫眼',
  13: '桃花眼',
  14: '清冷瑞凤眼',
};

const EYE_COLOR_MAP = {
  1: '蓝色',
  2: '棕色',
  3: '灰色',
  4: '金色',
  5: '红色',
  6: '黑色',
  7: '紫晶色',
  8: '翠绿色',
  9: '琥珀色',
  10: '桃粉色',
  11: '银白色',
  12: '深青色',
  13: '金银异色',
  14: '红蓝异色',
};

const LIPS_MAP = {
  1: '肉感的',
  2: '薄的',
  3: '丰润的',
  4: '标准',
  5: '樱瓣般娇嫩的',
  6: '涂着诱人唇彩的',
  7: '菱角分明的',
  8: '水润微启的',
};

const NIPPLE_MAP = { 1: '粉红色', 2: '褐色', 3: '标准', 4: '凹陷', 5: '樱桃般立挺的', 6: '小巧敏感的' };

const CHARM_POINT_MAP = {
  1: '皮肤',
  2: '眼角',
  3: '鼻梁',
  4: '嘴角',
  5: '泪痣',
  6: '锁骨',
  7: '小臂',
  8: '手腕',
  9: '手',
  10: '手指',
  11: '肚脐',
  12: '美乳',
  13: '腰线',
  14: '臀部线条',
  15: '腿部线条',
  16: '膝盖',
  17: '脚踝',
  18: '脚跟',
  19: '背脊',
  20: '耳朵',
  21: '性器',
  22: '头发的光泽',
  23: '丰满的屁股',
  24: '长睫毛',
  25: '虎牙',
  26: '眉毛',
  27: '指甲',
  28: '寝癖',
  30: '桃心状的尾巴尖',
  31: '精致修长的尖耳',
  32: '泛着魔力微光的瞳孔',
  33: '匀称紧实的腹肌线条',
  34: '锁骨下的契约秘纹',
  35: '泣声般甜美的嗓音',
  36: '饱满挺翘的蜜桃臀',
  37: '白皙修长的天鹅颈',
  38: '笑起来浅浅的酒窝',
  39: '微微上挑的妩媚眼尾',
  40: '柔软紧致的大腿内侧',
  41: '挺拔傲人的胸脯曲线',
  42: '小巧可爱的恶魔角',
  43: '晶莹剔透的雪白足弓',
  44: '带着淡淡幽香的发丝',
  45: '光滑细腻的蝴蝶骨',
  46: '粉嫩敏感的耳垂',
  47: '握剑磨出薄茧的纤手',
  48: '盈盈一握的柳腰',
  49: '圣洁凛然的气质',
  50: '勾魂摄魄的媚眼',
};

/** 魅力点 CASE 29：男人/扶她看自己的，其余看私处 */
const CHARM_POINT_PENIS = '自己的鸡鸡';
const CHARM_POINT_VULVA = '私处';

const HABIT_MAP = {
  1: '舔嘴唇',
  2: '往后看',
  3: '摸头发',
  4: '用腿夹住手',
  5: '抱手臂',
  6: '手指交握',
  7: '抖腿',
  8: '打拍子',
  9: '仰视对方',
  10: '歪脖子',
  11: '叹气',
  12: '动作夸张',
  13: '频繁眨眼',
  14: '鼓腮',
  15: '咬紧牙关',
  16: '遮住嘴',
  17: '摸耳朵',
  18: '懒散',
  19: '咂嘴',
  20: '咬指甲',
  21: '挠鼻子',
  22: '扶额',
  23: '握拳',
  24: '用手指人',
  25: '说口头禅',
  26: '扭腰',
  27: '闭上一只眼',
  28: '眯眼',
  29: '歪嘴',
  30: '碎碎念',
  31: '总往角落躲',
  32: '估算物体长度',
  33: '说话越说越近',
  34: '舔手背',
  35: '紧张时尾巴会乱晃',
  36: '拔剑前习惯先亲吻剑柄',
  37: '思考时用指尖绕发梢',
  38: '看到宝箱就会两眼放光',
  39: '害羞时耳尖会红透乱动',
  40: '被夸奖就会偷偷挺胸',
  41: '施法前喜欢念中二咏唱',
  42: '睡觉时喜欢死死抱住枕头',
  43: '算账时会掰着手指小声数',
  44: '听到色色的话会夹紧双腿',
  45: '紧张时会下意识捏紧裙角',
  46: '遇到强敌会兴奋地舔犬齿',
  47: '祈祷时会虔诚地合十闭目',
  48: '独处时会小声哼唱古谣',
  49: '撒谎时视线会往左上方飘',
  50: '困倦时会揉眼睛打小哈欠',
  51: '无聊时会拿匕首转圈抛接',
  52: '害羞时会双手捂脸从指缝偷看',
  53: '喝醉后会抱着身边的人撒娇',
  54: '看到甜食就会迈不动步子',
  55: '思考战术时会在掌心画阵图',
  56: '被盯着看就会羞得低下头',
};

const RACE_MAP = {
  0: '人类',
  1: '精灵',
  2: '狼人',
  3: '吸血鬼',
  4: '无头骑士',
  5: '龙族',
  6: '天使',
  7: '暗精灵',
  8: '堕天使',
  9: '魔族',
  10: '霍比特人',
  11: '矮人',
  12: '人造人（霍姆克鲁斯）',
  13: '树精（德鲁伊）',
  14: '塞壬（海妖）',
  15: '半龙人',
  16: '炽天使',
  17: '星界半神',
}; // （"种族" 与 "原种族" 共用同一张表）

const RACE2_MAP = {
  1: '兽人',
  2: '史莱姆',
  3: '昆虫',
  4: '植物',
  5: '触手',
  11: '触手',
  6: '妖精',
  7: '巨人',
  8: '魔族',
  9: '魔族',
  10: '魔兽',
  12: '魔兽',
};

const PREV_JOB_MAP = {
  0: '不明',
  1: '学生',
  3: '农民',
  4: '渔民',
  5: '娼妓',
  6: '小偷',
  7: '乞丐',
  8: '贵族',
  9: '贫民',
  10: '守墓人',
  13: '预言家',
  14: '占卜师',
  15: '商人',
  16: '采药人',
  17: '隐士',
  18: '面包师',
  19: '军人',
  20: '奴隶',
  // ── 2026-10-26 拍板 3A：DND-like 奇幻出身扩充（22-60）──
  22: '没落贵族的千金',
  23: '魔导学院的优等生',
  24: '边境佣兵团的剑士',
  25: '王宫禁卫军的见习',
  26: '云游四方的吟游诗人',
  27: '炼金工房的学徒',
  28: '教会孤儿院的养女',
  29: '苦行巡礼的圣武士',
  30: '地下斗技场的剑斗士',
  31: '异端审判局的密探',
  32: '冒险者酒馆的看板娘',
  33: '迷雾森林的巡林客',
  34: '破产商会的抵债女仆',
  35: '被逐出师门的野魔女',
  36: '替兄从军的边疆少女',
  37: '奥术高塔的抄写学徒',
  38: '幽暗地域逃亡的卓尔',
  39: '德鲁伊结社的守林人',
  40: '矮人锻炉的符文铁匠',
  41: '港城盗贼公会的开锁匠',
  42: '星界修道院的苦修武僧',
  43: '巡回马戏团的驯兽师',
  44: '古老龙裔血脉的术士',
  45: '邪教献祭仪式的幸存者',
  46: '王立图书院的古语学者',
  47: '半身人酒庄的酿酒师',
  48: '赎罪军团的死囚先锋',
  49: '银月城邦的秘术射手',
  50: '狂野部族的图腾萨满',
  51: '修道院唱诗班的歌女',
  52: '黑市拍卖行的鉴宝师',
  53: '海盗船长的独生女',
  54: '边境哨塔的斥候兵',
  55: '被教会除名的堕落神官',
  56: '王立歌剧院的首席舞娘',
  57: '魔兽猎人公会的追猎者',
  58: '古老遗迹的掘宝学徒',
  59: '边境领主的贴身侍卫',
  60: '流浪剧团的占星舞女',
  // ── 后代与魔界/王城专属出身（90-107）──
  90: '淫乱的产物',
  91: '堕落的结果',
  92: '爱的结晶',
  93: '交欢的副产品',
  94: '魔族的孽种',
  95: '魔界原生的上位魅魔',
  96: '五百年前便侍奉魔王的旧臣',
  97: '深渊诞生的纯血魔族',
  98: '魔界公爵领的贵女',
  99: '迷宫魔力凝聚的眷属',
  100: '栖息于魔界深渊的精锐魔物',
  101: '天界选定的下任主神',
  102: '古龙血脉的皇女',
  103: '精灵古树的秘藏圣女',
  104: '王都深宫的幼公主',
  105: '狂王座下的影武者替身',
  106: '圣灵骑士团的四柱统领',
  107: '边境村落的农家少女',
};

/** 修道女/巫女/圣女/主妇四档按性别分叉 */
const PREV_JOB_SISTER = [2, '修士', '修女'];
const PREV_JOB_MIKO = [11, '巫者', '巫女'];
const PREV_JOB_SAINT = [12, '圣者', '圣女'];
const PREV_JOB_HOUSEWIFE = [21, '主夫', '主妇'];

/** 男性角色专属前职业映射（避免男性冒险者/后代抽到舞娘、看板娘、千金等女性向称谓） */
const PREV_JOB_MALE_MAP = {
  5: '男妓',
  22: '没落贵族的公子',
  28: '教会孤儿院的养子',
  32: '冒险者酒馆的跑堂少年',
  34: '破产商会的抵债男仆',
  35: '被逐出师门的野法师',
  36: '替父从军的边疆少年',
  51: '修道院唱诗班的歌童',
  53: '海盗船长的独生子',
  56: '王立歌剧院的首席舞者',
  60: '流浪剧团的占星艺人',
  98: '魔界公爵领的贵公子',
  102: '古龙血脉的皇子',
  103: '精灵古树的秘藏圣者',
  107: '边境村落的农家少年',
};

const HERO_REASON_MAP = {
  0: '不明',
  1: '命运的引导',
  2: '为了钱',
  3: '受到了上天启示',
  4: '因使命感而热血沸腾',
  5: '对日常感到厌倦',
  6: '经历无尽悲伤后',
  7: '拯救故乡',
  8: '复仇',
  9: '国王的任命',
  10: '赎罪',
  11: '自暴自弃',
  12: '纯属意外',
  13: '被命令了',
  14: '无可奈何',
  15: '测试自己的力量',
  16: '为了和平',
  17: '为了正义',
  18: '梦见自己有所作为',
  19: '获得了力量',
  20: '旅行的结果',
  // ── 2026-10-26 拍板 3A：DND-like 冒险契机扩充（21-60）──
  21: '替家族偿还巨额高利贷',
  22: '听信了吟游诗人的英雄史诗',
  23: '拔出了村口没人能拔出的古剑',
  24: '追寻失踪的青梅竹马',
  25: '被腐败的教会高层强行征召',
  26: '想要寻药治好亲人的魔障绝症',
  27: '渴望亲眼见识传说中的魔王真容',
  28: '魔导学院毕业试炼迷路进了魔界',
  29: '贪图魔界议会悬赏的巨额赏金',
  30: '为了证明女性也能成为一代剑圣',
  31: '逃避贵族的政治联姻离家出走',
  32: '被黑心冒险者小队骗进地牢当诱饵',
  33: '为了守护边境孤儿院的孩子们',
  34: '寻找失落在迷宫深处的古代魔导书',
  35: '单纯迷路误闯进了地下城入口',
  36: '与大魔鬼签下了无法违背的灵魂契约',
  37: '被旧日邪神的梦境低语日夜驱使',
  38: '追查灭门血案的幕后黑手',
  39: '因研读禁忌死灵书被魔法议会通缉',
  40: '为了解除铭刻在身上的恶毒诅咒',
  41: '在港城酒馆的赌局里输光了全部路费',
  42: '误触古代遗迹的传送阵掉进魔界',
  43: '奉命护送封印在体内的教会圣遗物',
  44: '渴望将自己的名字写进冒险者编年史',
  45: '为了攒够赎金替被俘的同伴赎身',
  46: '听从了妖精荒野女王的戏谑神谕',
  47: '为了搜集炼制贤者之石的深渊魔材',
  48: '在比武招亲中连败十场被迫出门历练',
  49: '被伪造的藏宝图骗进了魔王领地',
  50: '立誓要集齐天下名剑的剑痴执念',
  51: '想在魔界寻找失传的终极料理食材',
  52: '替怯战的贵族少爷顶名应征讨伐军',
  53: '听说地下城里有能让人永葆青春的秘宝',
  54: '被狂热的圣战布道洗脑而志愿参军',
  55: '为了向看不起自己的师门证明实力',
  56: '想为自己的吟游诗集采风收集素材',
  57: '追捕逃入魔界边境的通缉要犯',
  58: '受到先祖英灵在梦中的反复托付',
  59: '为了夺回被魔物抢走的家传宝物',
  60: '单纯向往刀尖舔血的刺激冒险生活',
  // ── 魔界与专属女主契机（90-104）──
  90: '父母的嘱咐',
  91: '憧憬魔王',
  92: '为了出人头地',
  93: '为了报恩',
  94: '被恶魔诱惑',
  95: '信守四百九十八年的旧约',
  96: '生来便属于魔王城',
  97: '渴望强者的魔力滋养',
  98: '受魔王祭坛的召唤契约感召',
  99: '折服于魔王大人的绝对威压',
  100: '追随魔界至高王座的号令',
  101: '作为战败的贡品献入魔界',
  102: '率军交战兵败被俘',
  103: '孤身握着旧剑潜入地牢寻妹',
  104: '解除魔王封印时被魔力卷入地牢',
};

const PENIS_MAP = { 1: '巨根', 2: '短小包茎', 3: '包茎', 4: '马阴茎' };

/** 常识改变【战斗】：0-11 全档有文案，CASEELSE 回「不改变」 */
const COMMON_SENSE_BATTLE_MAP = {
  0: '不改变',
  1: '奉侍战斗',
  2: '跪地求饶',
  3: '视战败受缚为无上奖赏',
  4: '把魔物当成亲密伴侣',
  5: '无法对魔王军举起武器',
  6: '挨打时会发出甜腻娇喘',
  7: '主动卸除防具迎敌',
  8: '替魔物掩护并背刺同伴',
  9: '渴望在战场上被当众玩弄',
  10: '将地城陷阱视为游乐设施',
  11: '身心皆为魔王的忠实爪牙',
};
const COMMON_SENSE_BATTLE_DEFAULT = '不改变';

/** 常识改变【日常】：同上 */
const COMMON_SENSE_DAILY_MAP = {
  0: '不改变',
  1: '服侍乞丐',
  2: '野外露出',
  3: '痴态公开',
  4: '公众便器',
  5: '兽奸狂热',
  6: '视穿戴拘束具为体面正装',
  7: '以不穿内衣在城内走动为常',
  8: '将侍奉魔王的起居视为最高荣耀',
  9: '每天不向魔王汇报身体状况就会不安',
  10: '彻底遗忘故乡的廉耻观念',
  11: '把魔王城当成唯一真正的归宿',
};
const COMMON_SENSE_DAILY_DEFAULT = '不改变';

/**
 * 角色的素质读数（`TALENT:ARG:n`；未声明的序号引擎返回 undefined，默认 0）。
 * @param {number} cid 角色 ID
 * @param {number} idx 素质下标
 * @returns {number}
 */
function talent(cid, idx) {
  return era.get(`talent:${cid}:${idx}`) || 0;
}

/**
 * `%TALENTNAME:n%` 的等价物（引擎静态表 talent 的列名）。
 * @param {number} idx 素质下标
 * @returns {string}
 */
function talentname(idx) {
  return era.get(`talentname:${idx}`) ?? '';
}

/**
 * `%ITEMNAME:n%` 的等价物（引擎静态表 item 的列名）。
 * @param {number} idx 物品下标
 * @returns {string}
 */
function itemname(idx) {
  return era.get(`itemname:${idx}`) ?? '';
}

/**
 * 闭区间判定（`INRANGE(v, a, b)`）。
 * @param {number} v 值
 * @param {number} low 下界
 * @param {number} high 上界
 * @returns {boolean}
 */
function inrange(v, low, high) {
  return v >= low && v <= high;
}

/**
 * 「婚史」族与「家族」族共用的配偶称呼
 * （三处 SELECTCASE 逐字相同）。
 * @param {number} kind 配偶性别码（整数部分取 LOCAL:2 / 1000000000）
 * @returns {string}
 */
function spouse_word(kind) {
  if (HUSBAND_KINDS.includes(kind)) return '丈夫';
  if (FUTA_WIFE_KINDS.includes(kind)) return '扶她妻子';
  return '妻子';
}

/**
 * 「家族」的兄弟姐妹/子女段（七段同构：一位数=1 时不带数量，
 * >1 时 `TOSTR(LOCAL:1, " 娘x{0}")` 式的带数量写法）。
 * @param {number} count 该类的数量（家族构成码的一位）
 * @param {string} single 数量为 1 时的后缀
 * @param {string} label 数量 >1 时的类别字
 * @returns {string}
 */
function family_suffix(count, single, label) {
  if (count === 1) return ` ${single}`;
  if (count > 0) return ` ${label}x${count}`;
  return '';
}

/**
 * 只读名册，不从外观查询反向加载角色生成流程。旧槽残留的 key 不能单独作为身份依据。
 * @param {number} cid 角色 ID
 * @returns {object | null}
 */
function get_isekai_preset_of(cid) {
  if (cid == null || cid <= 0 || !era.get(`cflag:${cid}:999`)) return null;
  return get_preset_by_key(era.get(`cstr:${cid}:95`));
}

/**
 * `get_look_info(cid, kind)`（式中函数，#FUNCTIONS）。
 *
 * 调用点一律是式中函数形式（写在表达式里取值），本实现
 * 是纯函数：只有读取与字符串拼接，无输出、无状态写入。
 *
 * @param {number} cid 角色 ID
 * @param {string} kind 参照内容（各分支名见本文件 KIND 表）
 * @returns {string} 对应文字；未登记的 kind 返回空串（ELSE 支）
 */
function get_look_info(cid, kind) {
  switch (kind) {
    case KIND.HAIR_COLOR_ALT:
      // 发色（形容词形；与 "头发颜色" 是两个 kind，各一张表）
      return HAIR_COLOR_ALT_MAP[talent(cid, T_头发颜色)] ?? '黑色';
    case KIND.HAIR_COLOR:
      return HAIR_COLOR_MAP[talent(cid, T_头发颜色)] ?? '黑发';
    case KIND.HAIR_STYLE_STATE:
      return (
        HAIR_STATE_MAP[talent(cid, T_头发状态)] ??
        (cid === 0 ? '直发' : ERROR)
      );
    case KIND.HAIR_LENGTH: {
      // `CASE 1 TO 100` / `101 TO 200` / `201 TO 300`
      const v = talent(cid, T_头发长度);
      if (v >= 1 && v <= HAIR_LENGTH_SHORT_MAX) return '短';
      if (v >= 101 && v <= HAIR_LENGTH_MID_MAX) return '半长';
      if (v >= 201 && v <= HAIR_LENGTH_LONG_MAX) return '长';
      return cid === 0 ? '长' : ERROR;
    }
    case KIND.HAIR_CUT:
      return (
        HAIR_CUT_MAP[talent(cid, T_头发修剪方式)] ??
        (cid === 0 ? '自然披散' : ERROR)
      );
    case KIND.HAIR_STYLE:
      return (
        HAIR_STYLE_MAP[talent(cid, T_发型)] ??
        (cid === 0 ? '披肩长发' : ERROR)
      );
    case KIND.EYES:
      return EYES_MAP[talent(cid, T_目)] ?? (cid === 0 ? '三白眼' : ERROR);
    case KIND.EYE_COLOR:
      return (
        EYE_COLOR_MAP[talent(cid, T_瞳色)] ?? (cid === 0 ? '深紫色' : ERROR)
      );
    case KIND.LIPS:
      return LIPS_MAP[talent(cid, T_唇)] ?? (cid === 0 ? '薄而冷峻的' : ERROR);
    case KIND.BODY: {
      const v = talent(cid, T_体型);
      if (v >= 1 && v <= BODY_SLIM_MAX) return '纤细';
      if (v >= 101 && v <= BODY_NORMAL_MAX) return '标准';
      if (v >= 201 && v <= BODY_PLUMP_MAX) return '丰满';
      return cid === 0 ? '标准' : ERROR;
    }
    case KIND.NIPPLE:
      return NIPPLE_MAP[talent(cid, T_乳头)] ?? (cid === 0 ? '普通' : ERROR);
    case KIND.PUBIC: {
      // `CASE 2 TO 20` 等六段闭区间（20/50/…/200 归前一段）
      const v = talent(cid, T_阴毛状态);
      if (v === 1) return '白虎';
      if (v >= 2 && v <= 20) return '胎毛';
      if (v > 20 && v <= 50) return '新长的';
      if (v > 50 && v <= 100) return '稀薄';
      if (v > 100 && v <= 150) return '标准';
      if (v > 150 && v <= 200) return '浓密';
      if (v > 200 && v <= PUBIC_MAX) return '硬毛';
      return cid === 0 ? '稀薄' : ERROR;
    }
    case KIND.CHARM_POINT: {
      const v = talent(cid, T_魅力点);
      if (v === 29) {
        // CASE 29 是唯一以 PRINT 出值的分支（本文件头已判等价）
        return talent(cid, T_扶她) === 1 || talent(cid, T_男人) === 1
          ? CHARM_POINT_PENIS
          : CHARM_POINT_VULVA;
      }
      return (
        CHARM_POINT_MAP[v] ??
        (cid === 0 ? '令人战栗的魔王威压与深渊魔眼' : ERROR)
      );
    }
    case KIND.HABIT:
      return (
        HABIT_MAP[talent(cid, T_癖)] ??
        (cid === 0 ? '斜倚黑曜石王座俯视阶下囚' : ERROR)
      );
    case KIND.RACE: {
      // （标号 $INFO_种族）
      const v = talent(cid, T_种族);
      if (cid === 0 && v === 0) return '魔神（不死魔王）';
      if (v !== 9) {
        const isekai_preset = get_isekai_preset_of(cid);
        if (isekai_preset && isekai_preset.race_label) return isekai_preset.race_label;
      }
      return RACE_MAP[v] ?? (cid === 0 ? '魔神（不死魔王）' : ERROR);
    }
    case KIND.RACE2: {
      // （标号 $INFO_种族2）
      const v = talent(cid, T_种族2);
      if (cid === 0 && v === 0) return '魔神（不死魔王）';
      return RACE2_MAP[v] ?? `$${v}`; // CASEELSE = TOSTR(v, "$${0}")
    }
    case KIND.RACE12:
      // TALENT:220 为真走 种族2，否则走 种族
      return get_look_info(cid, talent(cid, T_精英) ? KIND.RACE2 : KIND.RACE);
    case KIND.PREV_JOB: {
      // ：四档按性别分叉（男人走前一列）
      const v = talent(cid, T_成为勇者前的生活);
      if (cid === 0 && v === 0) return '统御魔界的古老支配者';
      // 95 为露露姆(Chara37)专属出身，运行期兜底拦截误抽到 95 的旧档精英魔物
      if (
        v === 95 &&
        cid !== 37 &&
        (talent(cid, T_精英) === 1 || (cid >= 200 && cid !== 222))
      ) {
        return PREV_JOB_MAP[96 + (Math.abs(cid) % 5)];
      }
      const male = talent(cid, T_男人) !== 0;
      for (const [code, male_word, female_word] of [
        PREV_JOB_SISTER,
        PREV_JOB_MIKO,
        PREV_JOB_SAINT,
        PREV_JOB_HOUSEWIFE,
      ]) {
        if (v === code) return male ? male_word : female_word;
      }
      if (male && PREV_JOB_MALE_MAP[v]) {
        return PREV_JOB_MALE_MAP[v];
      }
      return (
        PREV_JOB_MAP[v] ?? (cid === 0 ? '统御魔界的古老支配者' : ERROR)
      );
    }
    case KIND.HERO_REASON: {
      const v = talent(cid, T_成为勇者的契机);
      if (cid === 0 && v === 0) return '村女玛奥解除了封印';
      // 95 为露露姆(Chara37)专属「信守四百九十八年的旧约」，运行期严禁其他角色串台
      if (v === 95 && cid !== 37) {
        return HERO_REASON_MAP[96 + (Math.abs(cid) % 5)];
      }
      return (
        HERO_REASON_MAP[v] ??
        (cid === 0 ? '村女玛奥解除了封印' : ERROR)
      );
    }
    case KIND.PENIS:
      // ：CASEELSE 是「普通」（不是 ERROR）
      return PENIS_MAP[talent(cid, T_阴茎的状态)] ?? '普通';
    case KIND.JOB: {
      // 【2026-10-27 合入云端补丁】恶堕专属阶职优先于底层兼容职业（CFLAG:9320 = 1..8）。
      // 名字表与 chara-job-change.js 的 DARK_JOBS 同源；此处不 require 那边
      //（job-change 顶层就 require 本文件，反过来引会成装载期的环）。
      const dark_code = era.get(`cflag:${cid}:9320`) || 0;
      if (dark_code > 0) {
        const DARK_JOB_NAMES = {
          1: '背德圣女',
          2: '暗黑姬骑士',
          3: '魅魔导师',
          4: '影之侍寝者',
          5: '魔宫倾城',
          6: '深渊魔弓手',
          7: '淫靡魔物使',
          8: '堕天战姬',
          9: '魔宫内政妃',
        };
        if (DARK_JOB_NAMES[dark_code]) return DARK_JOB_NAMES[dark_code];
      }
      // ：扫 200..228 取**最后一个**真值档
      let found = -1;
      for (let tc = JOB_RANGE.start; tc < JOB_RANGE.end; tc += 1) {
        // 子代的精英资格可与职业并存，不遮住已经选定的职业。
        if (tc === T_精英 && found >= 0 && era.get(`ex_talent:${cid}:2`)) continue;
        if (talent(cid, tc)) found = tc;
      }
      if (found >= 0) {
        const isekai_preset = get_isekai_preset_of(cid);
        if (isekai_preset && isekai_preset.job_label && found === isekai_preset.job) {
          return isekai_preset.job_label;
        }
        return talentname(found);
      }
      if (cid === 0) return '魔王';
      if (cid === 35) return '王族幼公主';
      return '无';
    }
    case KIND.PERSONALITY: {
      // ：先扫 160..178，全空再扫 385..388（娇蛮/三无/天然/慵懒），再扫 10..18；都取最后一个真值档
      let found = -1;
      for (
        let tc = PERSONALITY_RANGE.start;
        tc < PERSONALITY_RANGE.end;
        tc += 1
      ) {
        if (talent(cid, tc)) found = tc;
      }
      if (found < 0) {
        for (
          let tc = PERSONALITY_EXT_RANGE.start;
          tc < PERSONALITY_EXT_RANGE.end;
          tc += 1
        ) {
          if (talent(cid, tc)) found = tc;
        }
      }
      if (found < 0) {
        for (
          let tc = PERSONALITY_FALLBACK_RANGE.start;
          tc < PERSONALITY_FALLBACK_RANGE.end;
          tc += 1
        ) {
          if (talent(cid, tc)) found = tc;
        }
      }
      return found >= 0 ? talentname(found) : cid === 0 ? '唯我独尊' : '不明';
    }
    case KIND.MARRIAGE_HISTORY: {
      if (cid === 0) {
        const added = (era.getAddedCharacters && era.getAddedCharacters()) || [];
        const wives = added.filter(
          (id) => id > 0 && (era.get(`cflag:${id}:601`) || 0) === 901,
        );
        if (wives.length === 1) {
          return `已迎娶魔妃${era.get(`callname:${wives[0]}:-1`) || ''}`;
        }
        if (wives.length > 1) {
          return `已迎娶${era.get(`callname:${wives[0]}:-1`) || ''}等${wives.length}位魔妃`;
        }
      }
      // （TALENT:320 压缩家族码；与「婚史」分支共用编码、算式不同）
      const UNIQUE_MARRIAGE_MAP = {
        0: '未立正妃（魔宫之主）',
        17: '未婚',
        20: '未婚（狂王秘密情妇）',
        21: '未婚',
        22: '未婚',
        23: '未婚',
        24: '未婚',
        31: '未婚（圣洁奉神）',
        32: '未婚（龙族皇女）',
        33: '未婚（神圣纯洁）',
        34: '无',
        35: '未婚（深宫幼公主）',
        37: '未婚（为魔王守身498年）',
      };
      const family = talent(cid, T_家族构成);
      if (family === 0 && UNIQUE_MARRIAGE_MAP[cid]) return UNIQUE_MARRIAGE_MAP[cid];
      if (family % 10 === 0 && family !== 0) return '婚史保密';
      if (family === 0) return '无';
      const marriage = Math.trunc((family % 100000) / 10000);
      const kind = Math.trunc((family % 10000000000) / FAMILY_MARRIAGE_PLACE);
      switch (marriage) {
        case 0:
          return `${(era.get(`cflag:${cid}:601`) || 0) !== 0 ? '原' : ''}未婚`;
        case 1:
          return `已与${spouse_word(kind)}结婚`;
        case 2:
          return `已与原${spouse_word(kind)}离婚`;
        case 3:
          return `已与原${spouse_word(kind)}复婚`;
        case 4:
          return `已与原${spouse_word(kind)}离婚后重新结婚`;
        case 5:
          return '未亡人';
        default:
          return '秘密';
      }
    }
    case KIND.FAMILY: {
      const father = talent(cid, T_父亲种族);
      const mother = talent(cid, T_母亲种族);
      if (father > 0 && mother > 0) {
        // 双亲指定（>1000 是素质、否则是物品图鉴号）
        const parent_word = (code, suffix) => {
          if (code > 1000) return `${talentname(code - 1000)}${suffix}`;
          return `${itemname(code)}${suffix}`;
        };
        return (
          parent_word(father, '的父亲，') + parent_word(mother, '的母亲，')
        );
      }
      const UNIQUE_FAMILY_MAP = {
        0: '历代不死魔王之血脉（统率魔城众眷属）',
        17: '相依为命的亲姐姐莉莉',
        20: '旁支贵族（孤身效忠狂王）',
        21: '旧骑士世家（孤身镇守南门）',
        22: '圣灵骑士团收养的战孤',
        23: '神殿修道院抚养的孤女',
        24: '相依为命的亲妹妹玛奥',
        31: '精灵古树长老院与森之同胞',
        32: '龙之山脉古龙王族血亲',
        33: '天界至高神座直属圣眷',
        34: '抹去姓名的影武者（孤身一人）',
        35: '人类王都皇室双亲与宗亲',
        37: '世代侍奉魔界王座的上位魅魔一族',
      };
      const family = talent(cid, T_家族构成);
      if (family === 0 && UNIQUE_FAMILY_MAP[cid]) return UNIQUE_FAMILY_MAP[cid];
      if (family % 10 === 0) return '家族保密';
      let out = '';
      const marriage = Math.trunc(family / 10000) % 10;
      const kind = Math.trunc(family / FAMILY_MARRIAGE_PLACE) % 10;
      // 夫の有無（LOCAL:1 == 1 与 == 3 两支同体）
      if (marriage === 1 || marriage === 3) out += spouse_word(kind);
      // 娘/儿/姊/兄/妹/弟六段，位序见文件头注释的十进制编码
      const names = [
        ['娘', '娘', FAMILY_CHILD_DIGITS[0]],
        ['儿', '儿', FAMILY_CHILD_DIGITS[1]],
        ['姊', '姊', FAMILY_SIBLING_DIGITS[0]],
        ['兄', '兄', FAMILY_SIBLING_DIGITS[1]],
        ['妹', '妹', FAMILY_SIBLING_DIGITS[2]],
        ['弟', '弟', FAMILY_SIBLING_DIGITS[3]],
      ];
      for (const [single, label, place] of names) {
        out += family_suffix(Math.trunc(family / place) % 10, single, label);
      }
      return out === '' ? '孤身一人' : out;
    }
    case KIND.ORIGIN_RACE: {
      // ：CASEELSE 是 `ARGS = "种族"; RESTART`（本文件头已判等价）
      const isekai_preset = get_isekai_preset_of(cid);
      if (isekai_preset && isekai_preset.race_label) return isekai_preset.race_label;
      return RACE_MAP[talent(cid, T_原种族)] ?? get_look_info(cid, KIND.RACE);
    }
    case KIND.NOW_RACE: {
      const v = talent(cid, T_现种族);
      return inrange(v, 100, 220) && era.get('itemkeys').includes(v)
        ? itemname(v)
        : cid === 0
          ? '不死魔王'
          : ERROR;
    }
    case KIND.COMMON_SENSE_BATTLE:
      return (
        COMMON_SENSE_BATTLE_MAP[talent(cid, T_常识改变战斗)] ??
        COMMON_SENSE_BATTLE_DEFAULT
      );
    case KIND.COMMON_SENSE_DAILY:
      return (
        COMMON_SENSE_DAILY_MAP[talent(cid, T_常识改变日常)] ??
        COMMON_SENSE_DAILY_DEFAULT
      );
    default:
      // ELSE → LOCALS =（空串）
      return '';
  }
}

module.exports = {
  KIND,
  get_isekai_preset_of,
  get_look_info,
};
