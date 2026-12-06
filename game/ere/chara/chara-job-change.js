/**
 * @file 转职：角色信息页的「转职」按钮、资格判定与转职流程
 * （issue #393，N9）。
 *
 * 调用点：ere/page/page-chara-info.js（「转职」按钮与按下后的动作）。
 *
 * 移植说明（有意偏离既有行为，均注明依据）：
 *
 *   - **按钮正文不写 `[{NUM}]` 前缀**：引擎的 `printButton` 自动拼
 *     `[快捷键] `（`showAcc` 默认真），手写前缀会渲染成 `[0] [0] 转职`
 *     （#170 的 PR #30 实录）。`NUM` 只作 `accelerator` 实参（同
 *     chara-name-edit.js 的处置）。按钮正文尾部的全角空格保留（渲染层会把
 *     连续空白折叠成一个半角空格）。
 *
 *   - **色值写法：`era.setColor('#646464')` 着灰、`era.setColor('')`
 *     复位**：SDK `setColor` 的空参即恢复默认色
 *     （era-electron.js:537-541），灰值与 event-execution.js:120、
 *     chara-name-edit.js:109 同款（#175 先例）。
 *
 *   - **职业菜单用 `printMultiColumns` + `printButton`**：本项目通例是
 *     「行首编号升级为真按钮」（见 page-chara-info.js 文件头），布局交给
 *     多列网格（monsterplay_list
 *     同款三格一行），菜单行尾不排对齐空格：布局由多列网格宽度承担，
 *     行尾空格只会被渲染层折叠。
 *
 *   - **素质名走名字表运行时查询**（`talentname:n`）：
 *     硬编码中文标签等于另开一份可能与
 *     `yml/Talent.yml` 不一致的真相源（get-specialtalent.js 同款结论）。
 *
 *   - **`monster_name` 的返回值并入一次 `era.print`**：
 *     ere 侧的 `monster_name` 是返回字符串的纯函数
 *     （monster-data.js:190），不是会打印的过程。
 *
 *   - **怪物持有列表用 `monsterplay_list()` 真身**
 *     （#342，ere/dungeon/monster-play.js）。
 *
 *   - **「无效输入重输」一支与「勋章不足」一支在 ere 侧结构性不可达**：
 *     引擎 `input()` 只回传本轮已打印
 *     按钮的快捷键（`useRule` 默认开，#130 镜像进夹具），越界值进不了
 *     游戏逻辑，而 `[10]`/`[11]` 只在勋章够时才会打印、于是那支的
 *     勋章判断也恒假。两支保留为防御性 `continue`
 *     （`MEDAL_REQUIRED` 一个常量两处共用），不构造只有夹具能触发的
 *     用例。
 *
 *   - **跨域写一律经属主域门面**（#66/#70 决定，逐条登记在案）：
 *     状态 CFLAG:1 走
 *     `chara().invasion.状态`（invasion）、攻防 CFLAG:11/12 走
 *     `chara().dungeon.攻击力/防御力`（dungeon）、体力气力 BASE:0/1 走
 *     `chara().dungeon.体力/气力`（dungeon）、契约怪物 CFLAG:570 走
 *     `chara().system.从属怪物`（system）。读仍可用裸寻址（
 *     kojo-dungeon-ravish.js:66 的先例）。
 */

// 【悬赏 2026-10-24 P1】事件上报
const { quest_report } = require('#/system/quest-bus');
const era = require('#/era-electron');
// 【2026-10-27】恶堕阶职的回合结算被动要写钱与读 TARGET
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { KIND, get_look_info } = require('#/chara/look-info');
const { monster_name } = require('#/dungeon/monster-data');
const { monsterplay_list } = require('#/dungeon/monster-play');
const { chara } = require('#/facade/chara');
const { chara_callname } = require('#/utils/callname-utils');
const { NBSP } = require('#/utils/display-width'); // #577：对齐补位 NBSP 化
const { log_caught_error } = require('#/utils/safe-catch');

/** 判定返回值：魔王（你）的职业不可变 */
const JOB_CHANGE_KING = 1;
/** 判定返回值：侵攻中的勇者 */
const JOB_CHANGE_HERO = 2;
/** 判定返回值：等级不足 50 */
const JOB_CHANGE_LOW_LEVEL = 3;
/** 判定返回值：处于不可转职的状态 */
const JOB_CHANGE_BLOCKED = 4;

/** 上位职（魔界将军 / 魔导神官）所需的勋章数（菜单追加与选中校验两处同值） */
const MEDAL_REQUIRED = 10;

/** 职业素质区间的下界（选项 0-12 → 素质 200-212） */
const JOB_TALENT_BASE = 200;
/** 职业素质区间的上界（开区间：偏移 0-12 共 13 格） */
const JOB_TALENT_COUNT = 28; // 覆盖 200..227（含 0.5.4 新增的 213..222 DND 职业）

/** 常识改变【战斗】重设后的模数（talent:281 按此取模循环） */
const COMMON_SENSE_BATTLE_MOD = 3;
/** 常识改变【日常】重设后的模数（talent:283 按此取模循环） */
const COMMON_SENSE_DAILY_MOD = 6;
/** 「日常」档的兽奸过滤位（等于 5 且没养狗时跳过一档） */
const COMMON_SENSE_DAILY_BEAST = 5;
/** 兽奸过滤判断条件里的狗（item:22 = 野良犬）持有数 */
const DOG_ITEM = 22;

/** 转职后重新设定的体力/气力上限（体力与气力两行同值） */
const JOB_MAX_BASE = 2000;
/** 上位职的额外上限 */
const JOB_ELITE_BONUS = 500;

/** 神官 / 巫女的「治癒」素质 */
const T_HEAL = 117;
/** 战士 / 骑士 / 魔物使的「鼓舞」素质 */
const T_INSPIRE = 118;
/** 神官 / 巫女转职后同时写入的高信仰值 */
const HIGH_FAITH = 20;
/** 常识改变【战斗】素质（转职清零与档位循环都写它） */
const COMMON_SENSE_BATTLE_TALENT = 281;
/** 常识改变【日常】素质（档位循环时写它） */
const COMMON_SENSE_DAILY_TALENT = 283;
/** 肉便器素质（转职后进「常识改变」菜单的开关） */
const JOB_BENKI_TALENT = 204;
/** 魔界将军素质（上位职判断条件的一支） */
const JOB_ELITE_TALENT_A = 210;
/** 魔导神官素质（上位职判断条件的另一支） */
const JOB_ELITE_TALENT_B = 211;

/** 恶堕阶职存档槽位 */
const SLOT_DARK_JOB = 9320;
const SLOT_DARK_ROUTE = 9321;

/** 三条恶堕路线流派（cflag:cid:9321 = 1/2/3）：兼具头衔风格与实际机制差异 */
const DARK_ROUTES = {
  1: {
    id: 1,
    acc: 31,
    name: '爱慕圣宠风',
    short: '羁绊续航',
    effect_short: '调教好感+20/恭顺+60；每回合抚慰魔王体气+80',
  },
  2: {
    id: 2,
    acc: 32,
    name: '淫乱魔染风',
    short: '宝珠魅惑',
    effect_short: '调教欲情+90；每回合削弱迷宫内入侵勇者气力6%',
  },
  3: {
    id: 3,
    acc: 33,
    name: '恶堕臣服风',
    short: '战力岁币',
    effect_short: '实战攻防+10%；调教屈服+80；每回合献上岁币+150G',
  },
};

function get_dark_route_id(cid) {
  let r = era.get(`cflag:${cid}:${SLOT_DARK_ROUTE}`) || 0;
  if (r < 1 || r > 3) {
    r = talent(cid, 85) !== 0 ? 1 : talent(cid, 76) !== 0 ? 2 : 3;
  }
  return r;
}

function get_dark_route_info(cid) {
  return DARK_ROUTES[get_dark_route_id(cid)] || DARK_ROUTES[3];
}

/**
 * 八大恶堕专属阶职配置表（ID 1..8，菜单快捷键 21..28）。
 *   - name: 详情页与个人志显示的完整阶职名（4~5字）
 *   - short_name: 名册 8 列宽对齐用的 4 字简称
 *   - base_talent: 底层同步置 1 的原版职业素质（保证全部既有事件/技能兼容）
 *   - skill_talent: 附赠的战斗技能素质
 *   - bonus_talents: 额外解锁的魅惑/威压等被动素质
 *   - stats: [攻, 防, 基础攻, 基础防]
 *   - max_hp: 体力与气力上限基数
 *   - titles: { 1: 恋慕圣宠线头衔, 2: 淫乱魔染线头衔, 3: 屈服臣服线头衔 }
 *   - match_jobs: 推荐匹配的原职业素质列表
 *   - match_origins: 推荐匹配的过去出身编号列表（TALENT:315）
 *   - passive_desc: 调教与地城迎击被动说明
 */
const DARK_JOBS = {
  1: {
    id: 1,
    acc: 21,
    name: '背德圣女',
    short_name: '背德圣女',
    base_talent: 202, // 神官
    skill_talent: 242,
    bonus_talents: [T_HEAL, 282, 91], // 治愈 + 弃教 + 魅惑
    stats: [38, 46, 38, 46],
    max_hp: 2600,
    titles: {
      1: '侍魔之圣母',
      2: '渎神之白百合',
      3: '染黑之修女',
    },
    match_jobs: [202, 206, 211, 214],
    match_origins: [2, 11, 12, 28, 29, 31, 42, 51, 55, 103],
    passive_desc: '调教恭顺/耻情宝珠+30%；地城迎击防御+25%、每回合回血并动摇勇者信仰',
    ceremony: '曾向神明献上贞洁祷词的双唇，如今虔诚地亲吻着魔王的脚背。纯白圣衣染上深渊的暗纹，背德的圣咏在魔殿中回荡！',
  },
  2: {
    id: 2,
    acc: 22,
    name: '暗黑姬骑士',
    short_name: '暗黑姬骑',
    base_talent: 205, // 骑士
    skill_talent: 249, // 铁壁
    bonus_talents: [T_INSPIRE, 93], // 鼓舞 + 威压感
    stats: [46, 44, 46, 44],
    max_hp: 2700,
    titles: {
      1: '誓约之黑蔷薇',
      2: '雌伏之姬将军',
      3: '折剑之女武神',
    },
    match_jobs: [200, 205, 210, 214, 218, 219],
    match_origins: [8, 19, 22, 24, 25, 29, 30, 36, 48, 54, 59, 106],
    passive_desc: '调教屈服宝珠+35%；地城迎击攻防+25%、享受勋章双倍加成并震慑来袭勇者',
    ceremony: '昔日守护王国的银甲被重铸为贴合曲线的漆黑魔铠。她单膝跪在王座前，将骑士的荣耀与身心一并奉于魔王麾下！',
  },
  3: {
    id: 3,
    acc: 23,
    name: '魅魔导师',
    short_name: '魅魔导师',
    base_talent: 201, // 魔法师
    skill_talent: 241,
    bonus_talents: [91, 92], // 魅惑 + 迷之魅力
    stats: [48, 36, 48, 36],
    max_hp: 2600,
    titles: {
      1: '惑心之魔导姬',
      2: '淫纹之大贤者',
      3: '禁书之魔女',
    },
    match_jobs: [201, 211, 216, 219, 222],
    match_origins: [1, 13, 14, 23, 27, 35, 37, 44, 46, 58],
    passive_desc: '调教欲情宝珠+40%、习得宝珠+30%；地城迎击攻击+25%并释放催情魔雾削弱勇者气力',
    ceremony: '小腹上的魔力回路泛起妖艳的绯光，原本严谨的奥术咒文化作了勾魂夺魄的魔界秘术！',
  },
  4: {
    id: 4,
    acc: 24,
    name: '影之侍寝者',
    short_name: '影侍寝者',
    base_talent: 207, // 忍者
    skill_talent: 251,
    bonus_talents: [92], // 迷之魅力
    stats: [46, 38, 46, 38],
    max_hp: 2500,
    titles: {
      1: '贴身之夜影姬',
      2: '媚毒之忍雌',
      3: '暗夜侍奉者',
    },
    match_jobs: [203, 207, 218, 221],
    match_origins: [6, 15, 31, 34, 38, 41, 52, 54, 105],
    passive_desc: '调教习得宝珠+35%、恭顺+25%；迎击攻击+20%，每回合搜刮勇者行囊献上额外金币',
    ceremony: '隐于暗影的利刃彻底化为侍奉君王的柔荑，无论在寝宫床笫还是迷宫暗处，她都将是您最顺从的影子。',
  },
  5: {
    id: 5,
    acc: 25,
    name: '魔宫倾城',
    short_name: '魔宫倾城',
    base_talent: 206, // 巫女
    skill_talent: 250,
    bonus_talents: [T_HEAL, 91, 92], // 治愈 + 魅惑 + 迷之魅力
    stats: [38, 42, 38, 42],
    max_hp: 2600,
    titles: {
      1: '魔王独宠之贵妃',
      2: '酒池肉林之妖姬',
      3: '笼中之金丝雀',
    },
    match_jobs: [204, 206, 213, 215, 217, 223],
    match_origins: [5, 8, 22, 26, 32, 34, 51, 53, 56, 60, 95, 98, 102, 104],
    passive_desc: '调教欲情/恭顺宝珠+35%、好感额外增长；每回合抚慰魔王恢复体力气力并魅惑勇者',
    ceremony: '轻纱曼舞间尽显倾国之姿，她彻底抛却了过往的矜持，成为了整座魔王城最令人神魂颠倒的绝色宠姬！',
  },
  6: {
    id: 6,
    acc: 26,
    name: '深渊魔弓手',
    short_name: '深渊猎姬',
    base_talent: 208, // 弓手
    skill_talent: 252,
    bonus_talents: [91], // 魅惑
    stats: [48, 36, 48, 36],
    max_hp: 2500,
    titles: {
      1: '贯穿恋心之妖精',
      2: '堕落森之猎姬',
      3: '折翼之风语者',
    },
    match_jobs: [208, 221],
    match_origins: [4, 16, 17, 33, 38, 39, 49, 54, 57],
    passive_desc: '调教耻情宝珠+35%；地城迎击攻击+30%，魔矢附带蚀心魅惑削弱勇者斗志',
    ceremony: '精灵古木长弓染上了深渊的紫焰，曾用来射杀魔物的箭簇，如今只为替魔王猎取新的猎物而挽弓！',
  },
  7: {
    id: 7,
    acc: 27,
    name: '淫靡魔物使',
    short_name: '淫靡兽使',
    base_talent: 212, // 魔物使
    skill_talent: 265,
    bonus_talents: [T_INSPIRE, 91],
    stats: [44, 42, 44, 42],
    max_hp: 2600,
    titles: {
      1: '统御百兽之魔妃',
      2: '魔兽宠爱之母体',
      3: '魔界饲育员',
    },
    match_jobs: [209, 212, 221, 222],
    match_origins: [3, 10, 16, 33, 39, 43, 45, 50, 57],
    passive_desc: '调教欲情/屈服宝珠+35%；迎击攻防+20%（携带契约魔兽时额外+15%）',
    ceremony: '她熟稔地抚摸着魔兽狰狞的鳞甲，气息与魔界生物彻底交融，成为了统御迷宫群兽的妖艳女主宰！',
  },
  8: {
    id: 8,
    acc: 28,
    name: '堕天战姬',
    short_name: '堕天战姬',
    base_talent: 210, // 魔界将军
    skill_talent: 240,
    bonus_talents: [T_INSPIRE, T_HEAL, 91, 92, 93],
    stats: [52, 50, 52, 50],
    max_hp: 2800,
    titles: {
      1: '侍奉深渊之女武神',
      2: '嗜虐与欢愉之战姬',
      3: '黑翼之征伐者',
    },
    match_jobs: [200, 205, 210, 211, 214, 219],
    match_origins: [8, 12, 22, 23, 25, 29, 44, 55, 101, 102, 106],
    passive_desc: '全调教宝珠+40%；统帅级恶堕阶职，迎击攻防+30%并兼得将军与神官双重勋章加成',
    ceremony: '漆黑的堕天羽翼在她背后展开，兼具无上武力与绝世媚态的魔王军最高统帅于此刻诞生！',
  },
  9: {
    id: 9,
    acc: 29,
    name: '魔宫内政妃',
    short_name: '魔宫内政',
    base_talent: 223, // 女仆长（通用；露露姆 37 保留专属 213 魔界女仆长，不破坏后方伴侣免战身份）
    skill_talent: 250,
    bonus_talents: [T_HEAL, 91], // 治愈 + 魅惑
    stats: [32, 38, 32, 38],
    max_hp: 2500,
    titles: {
      1: '魔城贤内助',
      2: '寝宫蜜语姬',
      3: '王座侍奉妃',
    },
    match_cids: [17, 24, 35, 37],
    match_jobs: [206, 213, 215, 223],
    match_origins: [3, 21, 32, 34, 47, 95, 104, 107],
    passive_desc: '保留后方免战光环；在城每回合自动恢复魔王体气+120、全城伤员回血6%、产出岁币+180G；调教恭顺/欲情+130、好感+15',
    ceremony: '她将魔王城的后勤账册与寝宫钥匙郑重收进怀中，从此既是守候大后方的贤内助，也是独属王座的贴身宠妃！',
  },
};


/**
 * 转职时附赠的战斗技能素质：职业素质 → 战斗技能素质。
 * 肉便器（204）与两个上位职（210/211）不在表内——既有分支里它们
 * 不获赠技能，是**有意的空档**，不是漏移植。
 */
const JOB_SKILLS = new Map([
  [200, 240],
  [201, 241],
  [202, 242],
  [203, 243],
  [205, 249],
  [206, 250],
  [207, 251],
  [208, 252],
  [212, 265],
  [214, 242],
  [215, 241],
  [216, 257],
  [217, 258],
  [218, 248],
  [219, 241],
  [221, 265],
  [222, 250],
]);

/** 职业素质 → [攻,防,基础攻,基础防]（同值职业合并一行） */
const JOB_PARAMS = new Map([
  [200, [20, 20, 20, 20]], // 战士
  [205, [20, 20, 20, 20]], // 骑士
  [201, [15, 15, 15, 15]], // 魔法师
  [206, [15, 15, 15, 15]], // 巫女
  [202, [15, 20, 15, 20]], // 神官
  [207, [15, 20, 15, 20]], // 忍者
  [203, [20, 15, 20, 15]], // 盗贼
  [208, [20, 15, 20, 15]], // 弓手
  [212, [20, 15, 20, 15]], // 魔物使
  [210, [40, 40, 40, 40]], // 魔界将军
  [211, [40, 40, 40, 40]], // 魔导神官
  [213, [30, 30, 30, 30]], // 魔界女仆长（露露姆专属）
  [223, [24, 24, 24, 24]], // 女仆长（通用）
  [214, [22, 22, 18, 15]], // 圣骑士
  [215, [15, 15, 20, 20]], // 吟游诗人
  [216, [15, 16, 22, 18]], // 炼金术士
  [217, [16, 14, 18, 24]], // 舞娘
  [218, [24, 18, 14, 22]], // 武斗家
  [219, [22, 16, 22, 18]], // 魔剑士
  [221, [20, 16, 16, 22]], // 游侠
  [222, [16, 14, 24, 18]], // 邪术师
]);

/** 未列职业的缺省参数（肉便器与苗床落这一支） */
const JOB_PARAMS_DEFAULT = [15, 15, 15, 15];

/**
 * 素质名的运行时查询（引擎静态表 talent 的列名 `talentname:n`）。
 * @param {number} idx 素质下标
 * @returns {string}
 */
function talentname(idx) {
  return era.get(`talentname:${idx}`) ?? '';
}

/**
 * 角色某个素质的读数（`talent:${cid}:${idx}`；未声明的序号引擎返回 undefined，
 * 缺省按 0 处理）。
 * @param {number} cid 角色 ID
 * @param {number} idx 素质下标
 * @returns {number}
 */
function talent(cid, idx) {
  return era.get(`talent:${cid}:${idx}`) || 0;
}

/**
 * 获取角色当前的恶堕专属阶职配置对象（未转恶堕职则返回 null）。
 * @param {number} cid 角色 ID
 */
function get_dark_job_info(cid) {
  if (!cid || cid <= 0) return null;
  const code = era.get(`cflag:${cid}:${SLOT_DARK_JOB}`) || 0;
  return DARK_JOBS[code] || null;
}

/**
 * 获取角色的【色气头衔】文本（不含括号；若无头衔则返回空串）。
 *   - 若已转职为恶堕专属阶职（`cflag:9320 > 0`），按 `cflag:9321`（或自动按爱慕/淫乱/屈服）返回对应专属头衔；
 *   - 若尚未转恶堕阶职但已陷落（爱慕/淫乱）或屈服刻印 Lv3，则根据其当前状态生成过渡恶堕头衔。
 * @param {number} cid 角色 ID
 * @returns {string}
 */
function get_corrupted_title(cid) {
  if (!cid || cid <= 0) return '';
  const info = get_dark_job_info(cid);
  const love = talent(cid, 85) !== 0;
  const lust = talent(cid, 76) !== 0;
  const sub_mark = era.get(`mark:${cid}:2`) || 0;
  let route = era.get(`cflag:${cid}:${SLOT_DARK_ROUTE}`) || 0;
  if (route < 1 || route > 3) {
    route = love ? 1 : lust ? 2 : 3;
  }
  if (info) {
    return info.titles[route] || info.titles[1];
  }
  if (love && lust) return '身心沉沦之宠姬';
  if (love) return '献身魔王之眷属';
  if (lust) return '食髓知味之妖花';
  if (sub_mark >= 3) return '屈服烙印之俘虏';
  return '';
}

/**
 * 判断角色是否满足解锁【恶堕专属阶职】的条件：
 * 已陷落（爱慕/淫乱）、或屈服刻印 >= 3、或善恶值 <= -100（堕落/邪恶）、或已持有恶堕阶职。
 * @param {number} cid 角色 ID
 * @returns {boolean}
 */
/**
 * 检查玩家兵营里是否至少持有 1 只可契约的魔物兵（防止 monsterplay_list 空列表卡死 input）。
 */
function has_any_monster_troop() {
  for (let item_id = 100; item_id <= 184; item_id += 1) {
    if ((era.get(`item:${item_id}`) || 0) > 0) return true;
  }
  return false;
}

function can_unlock_dark_jobs(cid) {
  if (cid <= 0) return false;
  if (talent(cid, 85) !== 0 || talent(cid, 76) !== 0) return true;
  if ((era.get(`mark:${cid}:2`) || 0) >= 3 && (era.get(`abl:${cid}:10`) || 0) >= 3) return true;
  if ((era.get(`cflag:${cid}:${SLOT_DARK_JOB}`) || 0) > 0) return true;
  return false;
}

/**
 * check_able_to_job_change：角色能否转职。
 *
 * 四道检查依次短路，返回值即拒绝理由。
 *
 * 【2026-10-27 合入云端补丁「恶堕专属转职」】门槛由「等级 50」下放为
 * **等级 20 或已陷落**（爱慕 85 / 淫乱 76 / 屈服刻印 2 级 3 / 已持恶堕阶职）——
 * 恶堕阶职要走这条路，否则新转职系统在高等级前完全不可达。
 *
 * @param {number} arg 角色号
 * @returns {0|1|2|3|4} 0 = 可以；1 = 魔王；2 = 侵攻中的勇者；
 *   3 = 等级未满 20 且未陷落；4 = 处于不可转职的状态
 */
function check_able_to_job_change(arg) {
  if (arg === 0) return JOB_CHANGE_KING;
  if ((era.get(`cflag:${arg}:1`) || 0) === 2) return JOB_CHANGE_HERO;
  const lv = era.get(`cflag:${arg}:9`) || 0;
  const fallen =
    talent(arg, 85) !== 0 ||
    talent(arg, 76) !== 0 ||
    (era.get(`mark:${arg}:2`) || 0) >= 3 ||
    (era.get(`cflag:${arg}:${SLOT_DARK_JOB}`) || 0) > 0;
  if (talent(arg, 220) !== 0 && !fallen) return JOB_CHANGE_LOW_LEVEL;
  if (lv < 20 && !fallen) return JOB_CHANGE_LOW_LEVEL;
  const state = era.get(`cflag:${arg}:1`) || 0;
  if (state !== 0 && state !== 7) return JOB_CHANGE_BLOCKED;
  return 0;
}

/**
 * show_button_job_change：渲染「转职」按钮。
 *
 * @param {number} num 按钮的快捷键编号
 * @param {number} arg 目标角色号
 * @returns {number} 恒 0（调用点不读返回值）
 */
function show_button_job_change(num, arg) {
  if ((era.get(`cflag:${arg}:1`) || 0) === 9) return 0;
  const able = check_able_to_job_change(arg);
  if (able === JOB_CHANGE_HERO) return 0;
  if (able !== 0) {
    era.setColor('#646464');
  }
  const dark_info = get_dark_job_info(arg);
  const label = dark_info ? '转职·封号 ' : '转职　';
  const hint =
    able === 0
      ? '转职与恶堕封号：满 20 级或已陷落（爱慕/淫乱/屈服Lv3）即可转职，并可解锁八大【恶堕专属阶职与色气头衔】！'
      : able === JOB_CHANGE_KING
        ? '魔王的职业不能改。'
        : able === JOB_CHANGE_LOW_LEVEL
          ? '需要达到 Lv.20，或已陷落（爱慕/淫乱/屈服刻印 Lv.3）才能转职。'
          : '当前状态不能转职（要先恢复成城内待机状态）。';
  era.printButton(label, num, { title: hint });
  era.setColor('');
  return 0;
}

/**
 * 转职菜单的「职业号 → 职业名」（十一个基础职，按菜单展示顺序排列）。
 * 这十一个名字是菜单文案字面量；转职成功的播报才走 `talentname()` 查表，
 * 两处数据源分工不同。
 */
const JOB_MENU = [
  [0, '战士'],
  [1, '魔法师'],
  [2, '神官'],
  [3, '盗贼'],
  [4, '肉便器'],
  [5, '骑士'],
  [6, '巫女'],
  [7, '忍者'],
  [8, '弓手'],
  [9, '苗床'],
  [12, '魔物使'],
];

/** 菜单每行三格（基础职三个一行排布） */
const JOB_MENU_COLUMNS = 3;

/**
 * 判断某项恶堕阶职是否为该角色的本命推荐（匹配原职业或出身）。
 */
function is_recommended_dark_job(cid, dark_job) {
  if (Array.isArray(dark_job.match_cids) && dark_job.match_cids.includes(cid)) {
    return true;
  }
  for (const t of dark_job.match_jobs) {
    if (talent(cid, t) !== 0) return true;
  }
  const origin = talent(cid, 315);
  return dark_job.match_origins.includes(origin);
}

/**
 * 转职菜单渲染：基础十一项 + 上位职两项 + 【八大恶堕专属阶职与色气头衔】。
 * @param {number} arg 目标角色号
 */
function print_job_menu(arg) {
  const name = chara_callname(arg);
  const cur_dark = get_dark_job_info(arg);
  const cur_title = get_corrupted_title(arg);
  const cur_route = get_dark_route_info(arg);
  const medals = era.get(`exp:${arg}:81`) || 0;
  const cur_lv = era.get(`cflag:${arg}:9`) || 1;

  try {
    require('#/system/event-bus-lite').call_handler('ui:emit_generic_subpage', {
      subpage: 'job-change',
      title: `${name} / 转职与恶堕授勋`,
      includeGold: false,
      chips: [
        `Lv.${cur_lv}`,
        `当前职业：${get_look_info(arg, '职业')}`,
        cur_dark ? `头衔：〖${cur_title}〗` : '未晋升恶堕阶职',
        `路线：${cur_route.name}`,
        `勋章：${medals}枚`,
      ],
      quickActions: [{ acc: 999, label: '返回档案', isExit: true }],
    });
  } catch (_) {
    /* 无头测试兼容 */
  }

  era.drawLine();
  era.print(
    ` ▌【${name} 的转职与恶堕授勋】 Lv.${cur_lv}｜职业：${get_look_info(arg, '职业')}${
      cur_dark ? `｜头衔：〖${cur_title}〗` : ''
    }｜勋章：${medals}枚`,
  );
  if (cur_dark) {
    era.print(` 　当前阶职被动：${cur_dark.passive_desc}`);
    era.print(` 　当前路线【${cur_route.name}】：${cur_route.effect_short}`);
  }
  era.print(' ── 【基础职业（转职后等级归 1，重设基础攻防）】 ──');

  const entries = [...JOB_MENU];
  const push_row = (row) => {
    era.printMultiColumns(
      row.map(([num, label]) => ({
        type: 'button',
        accelerator: num,
        content: label,
        config: {
          align: 'left',
          width: 8,
          title: `转职为【${label}】：等级归 1，清除恶堕阶职标记，并按该职业重设基础攻防与战斗技能。`,
        },
      })),
    );
  };
  for (let i = 0; i < entries.length; i += JOB_MENU_COLUMNS) {
    push_row(entries.slice(i, i + JOB_MENU_COLUMNS));
  }
  if (medals >= MEDAL_REQUIRED) {
    push_row([
      [10, '魔界将军'],
      [11, '魔导神官'],
    ]);
  }

  if (can_unlock_dark_jobs(arg)) {
    era.drawLine();
    era.print([
      {
        content: ` ── 【恶堕路线流派（当前：${cur_route.name}｜随时免费切换，即时生效）】 ──`,
        color: '#ffb86c',
      },
    ]);
    era.printMultiColumns(
      Object.values(DARK_ROUTES).map((rt) => ({
        type: 'button',
        accelerator: rt.acc,
        content: `${rt.name}${rt.id === cur_route.id ? '[当前]' : ''}·${rt.short}`,
        config: {
          align: 'left',
          width: 12,
          disabled: rt.id === cur_route.id,
          title: `切换为【${rt.name}】：${rt.effect_short}`,
        },
      })),
    );
    era.print(` 　说明：${cur_route.effect_short}`);

    era.drawLine();
    era.print([
      {
        content: ` ── 【九大恶堕专属阶职（不掉级，不满20级直升20级｜悬停看完整被动）】 ──`,
        color: '#ff87d7',
      },
    ]);
    const dj_list = Object.values(DARK_JOBS);
    for (let i = 0; i < dj_list.length; i += 2) {
      const pair = dj_list.slice(i, i + 2);
      era.printMultiColumns(
        pair.map((dj) => {
          const rec = is_recommended_dark_job(arg, dj);
          const is_cur = Boolean(cur_dark && cur_dark.id === dj.id);
          const preview_title = dj.titles[cur_route.id] || dj.titles[1];
          const tag = is_cur ? '[当前]' : rec ? '[★推荐]' : '';
          return {
            type: 'button',
            accelerator: dj.acc,
            content: `${dj.name}${tag} 〖${preview_title}〗`,
            config: {
              align: 'left',
              width: 18,
              disabled: is_cur,
              title: `晋升【${dj.name}】（攻${dj.stats[0]}/防${dj.stats[1]}｜体气保底${dj.max_hp}）：头衔〖${preview_title}〗｜${dj.passive_desc}`,
            },
          };
        }),
      );
    }
  } else {
    era.drawLine();
    era.print([
      {
        content:
          ' ── 【恶堕专属阶职（未解锁：需获得【爱慕】或【淫乱】，或屈服刻印Lv3且顺从≥3）】 ──',
        color: '#777777',
      },
    ]);
  }
  era.drawLine();
  era.printButton('返回角色档案', 999, { title: '结束转职并返回角色详情页。' });
}

/**
 * chara_info_job_change：按钮被按下后的转职流程。
 *
 * @param {number} arg 目标角色号
 * @returns {Promise<number>} 0 = 已处理；2 = 侵攻中的勇者（按钮本不该显示）
 */
async function chara_info_job_change(arg) {
  const able = check_able_to_job_change(arg); // LOCAL
  if (able !== 0) {
    // 不可转职：**反馈必须等一次按键**。本函数返回 0 后调用方会退出个别
    // 角色页回名册，名册换屏会把刚打印的字立刻清掉——2026-10-23 操作者
    // 实机报「点转职没有任何反馈」就是这条路径。
    if (able === JOB_CHANGE_KING) {
      await era.printAndWait('你的职业无法改变');
    } else if (able === JOB_CHANGE_HERO) {
      return 2; // 按钮没显示但输入仍能到达
    } else if (able === JOB_CHANGE_LOW_LEVEL) {
      await era.printAndWait(
        '需要达到 Lv.20，或令其陷落（获得【爱慕】/【淫乱】或屈服刻印 Lv.3）后才能转职！',
      );
    } else if (able === JOB_CHANGE_BLOCKED) {
      await era.printAndWait('该角色处于不可转职的状态');
    }
    return 0; // （四档反馈之后收尾）
  }

  for (;;) {
    await era.clear();
    print_job_menu(arg);
    const result = await era.input();

    if (result === 999) return 0;
    // [30] 兼容旧循环切换；[31..33] 三大恶堕路线直选（含真实机制增益）
    if ((result === 30 || (result >= 31 && result <= 33)) && can_unlock_dark_jobs(arg)) {
      const cur_r = get_dark_route_id(arg);
      const next_route = result === 30 ? (cur_r % 3) + 1 : result - 30;
      era.set(`cflag:${arg}:${SLOT_DARK_ROUTE}`, next_route);
      try {
        require('#/system/equip/weapon-restore').weapon_restore(arg);
      } catch (_) {
        /* 兜底 */
      }
      const rinfo = DARK_ROUTES[next_route];
      const has_dj = Boolean(get_dark_job_info(arg));
      const suffix = has_dj
        ? `，当前头衔已更新为：〖${get_corrupted_title(arg)}〗！`
        : '（晋升任意恶堕阶职后立即生效）！';
      await era.printAndWait(
        `★ 已将 ${chara_callname(arg)} 的恶堕路线切换为【${rinfo.name}】（${rinfo.effect_short}）${suffix}`,
      );
      continue;
    }

    // [21..29] 九大恶堕专属阶职
    if (result >= 21 && result <= 29 && can_unlock_dark_jobs(arg)) {
      const dj = DARK_JOBS[result - 20];
      if (!dj) continue;
      const prev_dark_id = era.get(`cflag:${arg}:${SLOT_DARK_JOB}`) || 0;
      if (prev_dark_id === dj.id) {
        await era.printAndWait(`${chara_callname(arg)} 已经处于【${dj.name}】阶职，无需重复授勋。`);
        continue;
      }
      // 先清理旧恶堕阶职赋予的技能素质（防横跳白嫖全套职业战技）
      if (prev_dark_id > 0 && DARK_JOBS[prev_dark_id]) {
        const old_dj = DARK_JOBS[prev_dark_id];
        if (old_dj.skill_talent) {
          era.set(`talent:${arg}:${old_dj.skill_talent}`, 0);
        }
      }

      chara(arg).invasion.状态 = 0;
      const keep_elite = talent(arg, 220);
      for (let offset = 0; offset < JOB_TALENT_COUNT; offset += 1) {
        if (JOB_TALENT_BASE + offset === 220 && keep_elite) continue;
        era.set(`talent:${arg}:${JOB_TALENT_BASE + offset}`, 0);
      }
      era.set(`talent:${arg}:${COMMON_SENSE_BATTLE_TALENT}`, 0);
      // 写入底层兼容职业素质（露露姆 37 晋升魔宫内政妃时保留专属 213 魔界女仆长，其余角色写通用 223 女仆长）
      const base_job_talent = arg === 37 && dj.id === 9 ? 213 : dj.base_talent;
      era.set(`talent:${arg}:${base_job_talent}`, 1);
      // 写入恶堕阶职槽位
      era.set(`cflag:${arg}:${SLOT_DARK_JOB}`, dj.id);
      if ((era.get(`cflag:${arg}:${SLOT_DARK_ROUTE}`) || 0) === 0) {
        const default_route =
          talent(arg, 85) !== 0 ? 1 : talent(arg, 76) !== 0 ? 2 : 3;
        era.set(`cflag:${arg}:${SLOT_DARK_ROUTE}`, default_route);
      }

      // 恶堕转职保留当前等级（若不足 20 级则直接提拔至 20 级）
      const cur_lv = era.get(`cflag:${arg}:9`) || 1;
      chara(arg).chara.等级 = Math.max(cur_lv, 20);

      // 赋予战斗技能与专属魅惑/威压素质
      if (dj.skill_talent) {
        era.set(`talent:${arg}:${dj.skill_talent}`, 1);
      }
      for (const bt of dj.bonus_talents) {
        era.set(`talent:${arg}:${bt}`, 1);
      }

      // 提升基础攻防：仅在角色首次晋升恶堕阶职（cflag:9322 == 0）时给予 +10 突破奖励，后续切换阶职按阶职基线与原值取高，彻底杜绝无限连点刷 +1000 攻防
      const first_dark_promo = (era.get(`cflag:${arg}:9322`) || 0) === 0;
      if (first_dark_promo) {
        era.set(`cflag:${arg}:9322`, 1);
      }
      const old_atk = era.get(`cflag:${arg}:13`) || 15;
      const old_def = era.get(`cflag:${arg}:14`) || 15;
      const bonus_add = first_dark_promo ? 10 : 0;
      const new_base_atk = Math.max(dj.stats[2], old_atk + bonus_add);
      const new_base_def = Math.max(dj.stats[3], old_def + bonus_add);
      chara(arg).chara.基础攻击 = new_base_atk;
      chara(arg).chara.基础防御 = new_base_def;
      chara(arg).dungeon.攻击力 = new_base_atk;
      chara(arg).dungeon.防御力 = new_base_def;

      // 提升体力与气力上限：各自独立与阶职保底取高（保底只升不降；首次授勋回满，后续切换保持当前体力气力不免费回满）
      const old_hp = era.get(`base:${arg}:0`) || 1;
      const old_mp = era.get(`base:${arg}:1`) || 0;
      const old_max_hp = era.get(`maxbase:${arg}:0`) || JOB_MAX_BASE;
      const old_max_mp = era.get(`maxbase:${arg}:1`) || JOB_MAX_BASE;
      const new_max_hp = Math.max(old_max_hp, dj.max_hp);
      const new_max_mp = Math.max(old_max_mp, dj.max_hp);
      chara(arg).dungeon.体力上限 = new_max_hp;
      era.set(`maxbase:${arg}:1`, new_max_mp);
      chara(arg).dungeon.体力 = first_dark_promo ? new_max_hp : Math.min(new_max_hp, old_hp);
      chara(arg).dungeon.气力 = first_dark_promo ? new_max_mp : Math.min(new_max_mp, old_mp);

      // 若转职淫靡魔物使且尚无使役魔兽，允许立即契约一只魔兽
      const title_str = get_corrupted_title(arg);
      era.drawLine();
      era.print(` ❖ 【恶堕授勋仪式完成】 ❖`);
      era.print(` ${dj.ceremony}`);
      era.print(
        ` ★ ${chara_callname(arg)} 觉醒为恶堕专属阶职【${dj.name}】，获赐色气头衔 〖${title_str}〗！`,
      );
      era.print(
        ` ★ 基础攻击提升至 ${new_base_atk}，基础防御提升至 ${new_base_def}，体力上限 ${new_max_hp} / 气力上限 ${new_max_mp}！`,
      );
      era.print(` ★ 激活专属被动：${dj.passive_desc}`);

      if (dj.id === 7 && (era.get(`cflag:${arg}:570`) || 0) === 0) {
        if (has_any_monster_troop()) {
          era.print(' 请选择想要契约的魔兽：');
          monsterplay_list();
          const monster = await era.input();
          chara(arg).system.从属怪物 = monster;
          era.print(` 与 ${monster_name(monster)} 缔结了深渊主从契约！`);
        } else {
          era.print(' （当前魔物兵营暂无可契约的魔兽，待日后拥有魔物兵时可再行契约）');
        }
      }

      try {
        require('#/system/equip/weapon-restore').weapon_restore(arg);
      } catch (_) {
        /* 兜底 */
        log_caught_error('chara/chara-job-change:chara_info_job_change', _);
      }
      await quest_report('job_change');
      await era.waitAnyKey();
      return 0;
    }

    if (result < 12 && result > 9) {
      if ((era.get(`exp:${arg}:81`) || 0) < MEDAL_REQUIRED) {
        era.print('*勋章不足*');
        continue; // GOTO INPUT_LOOP
      }
    } else if (result === 12) {
      // 魔物使い：无额外检查
    } else if (result < 0 || result > 9) {
      continue; // GOTO INPUT_LOOP
    }

    // 职业变更的实现：状态复位 → 清恶堕阶职标记 → 十三格职业素质全清 →
    // 常识改变复位 → 目标格置 1 → 等级归 1
    era.set(`cflag:${arg}:${SLOT_DARK_JOB}`, 0); // 走普通职就不再算恶堕职
    chara(arg).invasion.状态 = 0; // CFLAG:1 = 0（invasion 域）
    const keep_elite = talent(arg, 220);
      for (let offset = 0; offset < JOB_TALENT_COUNT; offset += 1) {
        if (JOB_TALENT_BASE + offset === 220 && keep_elite) continue;
        era.set(`talent:${arg}:${JOB_TALENT_BASE + offset}`, 0);
      }
    era.set(`talent:${arg}:${COMMON_SENSE_BATTLE_TALENT}`, 0);
    const local = result + JOB_TALENT_BASE; // LOCAL = RESULT+200
    era.set(`talent:${arg}:${local}`, 1);
    chara(arg).chara.等级 = 1; // CFLAG:9 = 1

    // 战斗技能（表内九项；肉便器与两个上位职不获赠技能）
    const skill = JOB_SKILLS.get(local);
    if (skill !== undefined) {
      era.set(`talent:${arg}:${skill}`, 1);
    } else if (local === JOB_TALENT_BASE + 9) {
      // 苗床：不设技能，改把状态重设为 7（覆盖前面的清零）
      chara(arg).invasion.状态 = 7;
    }

    // 職ごとの基礎パラメーター（十三格只有一个命中，等价于按 local 查表）
    const [attack, defense, base_attack, base_defense] =
      JOB_PARAMS.get(local) ?? JOB_PARAMS_DEFAULT;
    chara(arg).dungeon.攻击力 = attack; // CFLAG:11
    chara(arg).dungeon.防御力 = defense; // CFLAG:12
    chara(arg).chara.基础攻击 = base_attack; // CFLAG:13
    chara(arg).chara.基础防御 = base_defense; // CFLAG:14

    // 上限重设与回满（maxbase 属 dungeon 域；0 有门面入口，
    // 1 的生成器尚未产出，见 chara-dungeon.js 手写区注释）
    let max_base = JOB_MAX_BASE;
    if (local === JOB_ELITE_TALENT_A || local === JOB_ELITE_TALENT_B) {
      max_base += JOB_ELITE_BONUS; // 魔界将军 / 魔导神官
    }
    chara(arg).dungeon.体力上限 = max_base; // MAXBASE:0
    era.set(`maxbase:${arg}:1`, max_base); // MAXBASE:1
    chara(arg).dungeon.体力 = max_base; // BASE:0 = MAXBASE:0
    chara(arg).dungeon.气力 = max_base; // BASE:1 = MAXBASE:1

    era.print(`${chara_callname(arg)}转职为${talentname(local)}了！`);

    if (talent(arg, JOB_BENKI_TALENT) === 1) {
      await job_change_benki(arg); // 肉便器：常识改变菜单
    }

    // 神官でも巫女でもない場合、神を冒涜するか選べる
    if (
      talent(arg, 202) === 0 &&
      talent(arg, 206) === 0 &&
      (talent(arg, 250) || talent(arg, 242)) &&
      talent(arg, 282) === 0
    ) {
      era.print('要弃教吗');
      era.printMultiColumns([
        {
          type: 'button',
          accelerator: 0,
          content: '弃教',
          config: { align: 'left', width: 6 },
        },
        {
          type: 'button',
          accelerator: 1,
          content: '不弃教',
          config: { align: 'left', width: 6 },
        },
      ]);
      const answer = await era.input();
      if (answer === 0) {
        era.set(`talent:${arg}:282`, 1);
        era.print('*已经弃教了*');
      }
    }

    // 神官と巫女は治癒を持つ／戦士と騎士魔物使いは鼓舞を持つ
    if (talent(arg, 202) === 1 || talent(arg, 206) === 1) {
      era.set(`talent:${arg}:${T_HEAL}`, 1);
      era.set(`cflag:${arg}:152`, HIGH_FAITH); // 高い信仰値を持つ
    } else if (
      talent(arg, 200) === 1 ||
      talent(arg, 205) === 1 ||
      talent(arg, 212)
    ) {
      era.set(`talent:${arg}:${T_INSPIRE}`, 1);
    }

    if (talent(arg, 212)) {
      if (has_any_monster_troop()) {
        era.print('请选择想要契约的魔兽');
        monsterplay_list();
        const monster = await era.input();
        chara(arg).system.从属怪物 = monster; // CFLAG:570（system 域）
        era.print(`与${monster_name(monster)}缔结契约了`);
      } else {
        era.print('（当前魔物兵营暂无可契约的魔兽）');
      }
    }
    // 【悬赏】转职完成
    await quest_report('job_change');
    // 转职成功同样是「先给结果再换屏」：返回 0 后回名册会清屏，不等键
    // 的话连「XX转职为YY了！」都看不到（2026-10-23 同一次实机报修）。
    await era.waitAnyKey();
    return 0; // （契约魔兽段之后收尾）
  }
}

/**
 * job_change_benki：肉便器转职后的「常识改变」菜单。
 *
 * 两项各自循环加一取模（战斗 3 档、日常 6 档），日常那档带兽奸过滤：
 * 数值走到 5 且没养狗时跳过 5 直接回绕。菜单渲染用「按钮格 ＋ 当前值文本格」
 * 的网格行复刻 `[N] 标题  -  取值` 的单行排版。
 *
 * @param {number} arg 角色号
 * @returns {Promise<number>} 0 = 选了 [999] 終了
 */
async function job_change_benki(arg) {
  for (;;) {
    era.print('将常识变成性爱。');
    era.printMultiColumns([
      {
        type: 'button',
        accelerator: 0,
        content: '篡改战斗常识',
        config: { align: 'left', width: 8 },
      },
      {
        type: 'text',
        content: `${NBSP.repeat(2)}-${NBSP.repeat(2)}${get_look_info(arg, KIND.COMMON_SENSE_BATTLE)}`,
        config: { align: 'left', width: 8 },
      },
    ]);
    era.printMultiColumns([
      {
        type: 'button',
        accelerator: 1,
        content: '篡改生活常识',
        config: { align: 'left', width: 8 },
      },
      {
        type: 'text',
        content: `${NBSP.repeat(2)}-${NBSP.repeat(2)}${get_look_info(arg, KIND.COMMON_SENSE_DAILY)}`,
        config: { align: 'left', width: 8 },
      },
    ]);
    era.printButton('结束', 999);

    const result = await era.input();

    if (result === 999) return 0;
    if (result === 0) {
      // 战斗常识：0 → 1 → 2 → 0
      const next =
        ((era.get(`talent:${arg}:${COMMON_SENSE_BATTLE_TALENT}`) || 0) + 1) %
        COMMON_SENSE_BATTLE_MOD;
      era.set(`talent:${arg}:${COMMON_SENSE_BATTLE_TALENT}`, next);
    } else if (result === 1) {
      // 日常常识：兽奸过滤后 0-5 循环
      let next =
        (era.get(`talent:${arg}:${COMMON_SENSE_DAILY_TALENT}`) || 0) + 1;
      if (
        next === COMMON_SENSE_DAILY_BEAST &&
        (era.get(`item:${DOG_ITEM}`) || 0) === 0
      ) {
        next += 1; // 没养狗就跳过「兽奸」那一档
      }
      era.set(
        `talent:${arg}:${COMMON_SENSE_DAILY_TALENT}`,
        next % COMMON_SENSE_DAILY_MOD,
      );
    }
    // 其余输入无限重问（ere 侧结构性不可达，见文件头）
  }
}

/**
 * 回合结束结算恶堕专属阶职的【调教宝珠加成】与【地城迎击魅惑被动】。
 * 挂载于 `ere/system/turnend-settle.js` 的角色循环内。
 * @param {number} cid 角色 ID
 */
function apply_dark_job_turnend_bonus(cid) {
  const dj = get_dark_job_info(cid);
  if (!dj) return;
  const state = era.get(`cflag:${cid}:1`) || 0;
  const did_train_this_turn = (era.get('cflag:0:9465') || 0) === 1;
  const is_target_or_assi =
    did_train_this_turn &&
    (era_flag.target === cid ||
      (era.get('flag:1') || -1) === cid ||
      (era.get('flag:2') || -1) === cid);

  // 1. 调教与侍奉宝珠加成：严格限定在当回合真正执行了 [100] 调教（did_train_this_turn）且作为目标或助手时触发，杜绝休息/侵略挂机膨胀
  if (is_target_or_assi) {
    const cname = chara_callname(cid);
    let bonus_msg = '';
    switch (dj.id) {
      case 1: // 背德圣女：恭顺+耻情转化
        era.add(`juel:${cid}:4`, 140);
        era.add(`juel:${cid}:8`, 140);
        bonus_msg = '恭顺宝珠+140、耻情宝珠+140';
        break;
      case 2: // 暗黑姬骑士：屈服+恭顺转化
        era.add(`juel:${cid}:6`, 160);
        era.add(`juel:${cid}:4`, 100);
        bonus_msg = '屈服宝珠+160、恭顺宝珠+100';
        break;
      case 3: // 魅魔导师：欲情+习得转化
        era.add(`juel:${cid}:5`, 180);
        era.add(`juel:${cid}:7`, 140);
        bonus_msg = '欲情宝珠+180、习得宝珠+140';
        break;
      case 4: // 影之侍寝者：习得+恭顺转化
        era.add(`juel:${cid}:7`, 160);
        era.add(`juel:${cid}:4`, 120);
        bonus_msg = '习得宝珠+160、恭顺宝珠+120';
        break;
      case 5: // 魔宫倾城：欲情+恭顺+好感增长+抚慰魔王恢复体力气力
        era.add(`juel:${cid}:5`, 150);
        era.add(`juel:${cid}:4`, 150);
        era.add(`cflag:${cid}:2`, 15);
        {
          const m_max_hp = era.get('maxbase:0:0') || 1000;
          const m_max_mp = era.get('maxbase:0:1') || 1000;
          chara(0).dungeon.体力 = Math.min(
            m_max_hp,
            (era.get('base:0:0') || 0) + 100,
          );
          const cur_m_mp = chara(0).dungeon.气力;
          if (cur_m_mp < m_max_mp) {
            chara(0).dungeon.气力 = Math.min(m_max_mp, cur_m_mp + 100);
          }
        }
        bonus_msg = '欲情宝珠+150、恭顺宝珠+150、好感+15、魔王体力/气力+100';
        break;
      case 6: // 深渊魔弓手：快感与耻情转化
        era.add(`juel:${cid}:0`, 120);
        era.add(`juel:${cid}:8`, 160);
        bonus_msg = '阴核宝珠+120、耻情宝珠+160';
        break;
      case 7: // 淫靡魔物使：欲情与屈服转化
        era.add(`juel:${cid}:5`, 160);
        era.add(`juel:${cid}:6`, 160);
        bonus_msg = '欲情宝珠+160、屈服宝珠+160';
        break;
      case 8: // 堕天战姬：全宝珠加成
        era.add(`juel:${cid}:4`, 180);
        era.add(`juel:${cid}:5`, 180);
        era.add(`juel:${cid}:6`, 180);
        bonus_msg = '恭顺/欲情/屈服宝珠各+180';
        break;
      case 9: // 魔宫内政妃：后勤羁绊与宝珠转化
        era.add(`juel:${cid}:4`, 130);
        era.add(`juel:${cid}:5`, 130);
        era.add(`cflag:${cid}:2`, 15);
        bonus_msg = '恭顺宝珠+130、欲情宝珠+130、好感+15';
        break;
      default:
        break;
    }
    // 恶堕路线调教附加（1 爱慕圣宠 / 2 淫乱魔染 / 3 恶堕臣服）
    const r_id = get_dark_route_id(cid);
    let route_train_msg = '';
    if (r_id === 1) {
      era.add(`cflag:${cid}:2`, 20);
      era.add(`juel:${cid}:4`, 60);
      route_train_msg = '｜路线【爱慕圣宠风】好感+20、恭顺+60';
    } else if (r_id === 2) {
      era.add(`juel:${cid}:5`, 90);
      route_train_msg = '｜路线【淫乱魔染风】欲情+90';
    } else if (r_id === 3) {
      era.add(`juel:${cid}:6`, 80);
      route_train_msg = '｜路线【恶堕臣服风】屈服+80';
    }
    if (bonus_msg) {
      era.print(
        ` 　✦ 【${dj.name}】恶堕阶职调教加成（${cname}）：${bonus_msg}${route_train_msg}`,
      );
    }
  }

  // 1.5 后场内政与三大路线每回合常驻增益（在城待机/迎击均生效，排除入侵勇者与被俘失踪）
  if (state === 0 || state === 1 || state === 3) {
    const r_id = get_dark_route_id(cid);
    const m_max_hp = era.get('maxbase:0:0') || 1000;
    const m_max_mp = era.get('maxbase:0:1') || 1000;
    if (dj.id === 9 && (state === 0 || state === 1)) {
      // 魔宫内政妃：在城待机每回合自动恢复魔王体气+120、产出岁币+180G、全城伤员回血6%
      chara(0).dungeon.体力 = Math.min(m_max_hp, (era.get('base:0:0') || 0) + 120);
      if (chara(0).dungeon.气力 < m_max_mp) {
        chara(0).dungeon.气力 = Math.min(m_max_mp, chara(0).dungeon.气力 + 120);
      }
      era_flag.money += 180;
      era_exflag.legit_money += 180;
      const added_all = era.getAddedCharacters ? era.getAddedCharacters() : [];
      for (const aid of added_all) {
        if (aid <= 0) continue;
        const ast = era.get(`cflag:${aid}:1`) || 0;
        if (ast === 0 || ast === 1 || ast === 3) {
          const amax = era.get(`maxbase:${aid}:0`) || 1000;
          const acur = era.get(`base:${aid}:0`) || 0;
          if (acur > 0 && acur < amax) {
            chara(aid).dungeon.体力 = Math.min(amax, acur + Math.floor(amax * 0.06));
          }
        }
      }
    }
    if (r_id === 1) {
      chara(0).dungeon.体力 = Math.min(m_max_hp, (era.get('base:0:0') || 0) + 80);
      if (chara(0).dungeon.气力 < m_max_mp) {
        chara(0).dungeon.气力 = Math.min(m_max_mp, chara(0).dungeon.气力 + 80);
      }
    } else if (r_id === 2) {
      const added_inv = era.getAddedCharacters ? era.getAddedCharacters() : [];
      for (const hid of added_inv) {
        if (hid <= 0 || (era.get(`cflag:${hid}:1`) || 0) !== 2) continue;
        const h_mp = era.get(`base:${hid}:1`) || 0;
        if (h_mp > 50) {
          chara(hid).dungeon.气力 = Math.max(50, Math.floor(h_mp * 0.94));
        }
      }
    } else if (r_id === 3) {
      era_flag.money += 150;
      era_exflag.legit_money += 150;
    }
  }

  // 2. 地城迎击魅惑被动（state === 3 迎击中）：
  //    每回合释放恶堕魅惑光环，削弱同层或迷宫内侵攻勇者（state === 2）的气力与体力，并恢复自身
  if (state === 3) {
    const my_floor = era.get(`cflag:${cid}:501`) || 0;
    const max_hp = era.get(`maxbase:${cid}:0`) || 2000;
    const max_mp = era.get(`maxbase:${cid}:1`) || 2000;
    chara(cid).dungeon.体力 = Math.min(
      max_hp,
      (era.get(`base:${cid}:0`) || 0) + Math.floor(max_hp * 0.12),
    );
    chara(cid).dungeon.气力 = Math.min(
      max_mp,
      (era.get(`base:${cid}:1`) || 0) + Math.floor(max_mp * 0.15),
    );

    const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
    for (const hid of added) {
      if (hid <= 0 || (era.get(`cflag:${hid}:1`) || 0) !== 2) continue;
      const h_floor = era.get(`cflag:${hid}:501`) || 0;
      if (my_floor === 0 || h_floor === 0 || my_floor === h_floor) {
        const cur_hp = era.get(`base:${hid}:0`) || 0;
        const cur_mp = era.get(`base:${hid}:1`) || 0;
        if (cur_hp > 100) {
          chara(hid).dungeon.体力 = Math.max(100, Math.floor(cur_hp * 0.92));
        }
        if (cur_mp > 50) {
          chara(hid).dungeon.气力 = Math.max(50, Math.floor(cur_mp * 0.88));
        }
        // 背德圣女迎击时额外动摇来袭勇者的信仰
        if (dj.id === 1 && (era.get(`cflag:${hid}:152`) || 0) > 0) {
          era.set(
            `cflag:${hid}:152`,
            Math.max(0, (era.get(`cflag:${hid}:152`) || 0) - 5),
          );
        }
        // 影之侍寝者迎击时从同层来袭勇者行囊中搜刮金币献给魔王
        if (dj.id === 4) {
          era_flag.money += 150;
          era_exflag.legit_money += 150;
        }
      }
    }
  }
}

module.exports = {
  DARK_JOBS,
  DARK_ROUTES,
  get_dark_route_id,
  get_dark_route_info,
  apply_dark_job_turnend_bonus,
  can_unlock_dark_jobs,
  get_corrupted_title,
  get_dark_job_info,
  show_button_job_change,
  check_able_to_job_change,
  chara_info_job_change,
  job_change_benki,
};
