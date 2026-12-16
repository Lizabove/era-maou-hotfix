/**
 * @file 魔界银行 + 打工 MOD 的逻辑层（G4；MW 素材源
 * `D:\BaiduNetdiskDownload\魔王` 的 `ERB/MOD/MAKAIGINKOU v2.03v1` 与
 * `ERB/MOD/PartTimeJob`，只读）。
 *
 * 逐函数对位（源侧一律给 `文件:行`）：
 *   - `interest()`            ← `MOD/MAKAIGINKOU v2.03v1/INTEREST.ERB:1-166`
 *     （日息结算 :5、有欠款标记 :7-11、还款倒计时 :13-17、催告与逾期强征
 *     :19-31、MONEY<0 的神秘男子支 :33-165——后者不移植，见偏离 6）
 *   - `deposit_money()`       ← `MAKAI_BANK.ERB:16-34`
 *   - `withdraw_money()`      ← `MAKAI_BANK.ERB:35-53`
 *   - `ptj_scan()`            ← `MOD/PartTimeJob/PTJ.ERB:8-18`（职种积极性扫描）
 *   - `ptj_label()`           ← `PTJ.ERB:19-32`（按钮正文；`[{NUM}]` 前缀归调用方）
 *   - `PTJ_JOBS`              ← `PTJ.ERB:34-59`（`PTJ_NAME_SWITCH`，繁体源转简体）
 *   - `ptj_shift()`           ← `PTJ.ERB` 全体只做"积极性"这一层，**结算公式源侧
 *     没有**（见下「结算口径」）
 *
 * == 变量通道 ==
 *   - `exflag:9001` 存款 / `9002` 上次结息日 / `9003` 欠款 / `9004` 有欠款标记 /
 *     `9005` 还款倒计时——访问器 `era-utils/era-exflag.js:355-428`，语义登记
 *     `yml/ExFlag.yml:167-197`；
 *   - `cflag:cid:120` 卖春积极性——`facade/chara-patch.js:16-29`；
 *   - `cflag:cid:1721-1729`（按角色独立的职种 401-409 积极性，2026-11-06 操作者拍板 B）；
 *   - 贷款额度的威望读 `exflag:99`（`era_exflag.prestige`）。
 *
 * == 结算口径（`ptj_shift`，2026-11-06 操作者拍板 B + 职种适正乘区 + 基数下调 50%） ==
 *   - `基数 = CFLAG:9 * 25 + 50`（原基数 `等级 * 50 + 100` 下调 50%，用于平衡新加入的职种适正乘区）
 *   - `报酬 = floor(基数 * 积极性(1-5) * 职种系数 * 职种适正(0.7~2.0) * 熟练度倍率(1.0~1.5) * 霸权6A(1.0/1.2))`
 *   - `体力 = -500`
 *   - 积极性顺从门槛（Option B）：
 *     · 0~2 等级：无门槛（顺从 Lv0~1 即可强押出工）
 *     · 3 等级：需顺从 >= Lv2（且反抗刻印 < Lv3）
 *     · 4 等级：需顺从 >= Lv3（且反抗刻印 < Lv3）
 *     · 5 等级：需顺从 >= Lv5，或已持有【爱慕(85)】/【淫乱(76)】/【魔之刻印(220)】，或为自己人（露露姆/亲生魔裔）
 */

'use strict';

// 【悬赏 2026-10-24 P1】事件上报
const { quest_report } = require('#/system/quest-bus');
const era = require('#/era-electron');
const { chara } = require('#/facade/chara');
const { maternal_profile } = require('#/chara/lineage-identity');
const { karma } = require('#/chara/chara-stats');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { log_caught_error } = require('#/utils/safe-catch');

/**
 * 打工熟练度：每角色 × 每职种一个 cflag 槽（2026-10-23 操作者拍板①）。
 * 1700-1709 ↔ 职种 400-409；1710-1719 预留给「派遣中」状态；
 * 1720-1729 ↔ 每角色独立职种积极性（400 仍走 cflag:120，401-409 走 1721-1729）。
 */
const PTJ_MASTERY_SLOT_BASE = 1700;
const PTJ_DILIGENCE_SLOT_BASE = 1720;
/** 熟练度上限 */
const PTJ_MASTERY_MAX = 100;
/** 满熟练的工资加成（拍板 50%） */
const PTJ_MASTERY_PAY_BONUS = 0.5;

/**
 * 职种 → 每班给的经验（2026-10-23 操作者拍板）。
 * 400 保持已上线的口径（等级×2）；其余每班 1 点。408 宗教改给善恶值，
 * 409 研究只涨熟练度（折扣见下），两者不在本表。
 */
const PTJ_JOB_EXP = Object.freeze({
  400: [
    { id: 74, gain: (level) => level * 2 }, // 卖淫经验
    { id: 70, gain: () => 1 }, // 拍摄经验（风俗当差少量积累）
  ],
  401: [{ id: 76, gain: () => 1 }], // 斗技胜利经验
  402: [
    { id: 71, gain: () => 1 }, // 歌唱经验
    { id: 72, gain: () => 1 }, // 舞蹈经验
  ],
  403: [{ id: 61, gain: () => 1 }], // 料理经验
  404: [{ id: 73, gain: () => 1 }], // 调教会话经验
  405: [{ id: 80, gain: () => 1 }], // 战斗经验
  406: [{ id: 33, gain: () => 1 }], // 施虐快乐经验
  407: [{ id: 112, gain: () => 1 }], // 家政经验（2026-10-23 新开，yml/Exp.yml）
});

/** 宗教：每班 +1 善恶值（正负按「行善」取正；2026-10-23 拍板）。 */
const PTJ_KARMA_JOB = 408;
const PTJ_KARMA_GAIN = 1;

/** 研究：熟练度换算知识类道具折扣（满熟练 30% off） */
const PTJ_RESEARCH_JOB = 409;
const PTJ_RESEARCH_DISCOUNT = 0.3;
/** 吃研究折扣的知识系道具（39 魔界知识 / 42 调合知识 / 45 淫纹刻绘 / 52 技巧等级 / 54 淫魔知识 / 56 魔虫知识） */
const PTJ_KNOWLEDGE_ITEMS = Object.freeze([39, 42, 45, 52, 54, 56, 57, 92, 93, 94, 95]);

/** 熟练度槽号 */
function ptj_mastery_slot(job) {
  return PTJ_MASTERY_SLOT_BASE + (job - PTJ_SLOT_START);
}

/**
 * 某角色某职种的熟练度（0-100；越界职种返回 0）。
 * @param {number} cid
 * @param {number} job
 * @returns {number}
 */
function ptj_mastery(cid, job) {
  if (!Number.isInteger(job) || job < PTJ_SLOT_START || job >= PTJ_SLOT_END) {
    return 0;
  }
  return era.get(`cflag:${cid}:${ptj_mastery_slot(job)}`) || 0;
}

/** 每班涨多少熟练度（积极性 1-5 → 1/1/2/2/3） */
function ptj_mastery_gain(level) {
  return Math.max(1, Math.ceil(level / 2));
}

/** 熟练度带来的工资乘区（0 → 1.0；100 → 1.5） */
function ptj_mastery_factor(cid, job) {
  return 1 + (ptj_mastery(cid, job) / PTJ_MASTERY_MAX) * PTJ_MASTERY_PAY_BONUS;
}

/**
 * 研究折扣：取所有已加入角色里最高的「研究」熟练度，换算成折扣率。
 * 100 熟练 = 7 折；0 = 原价。
 * @returns {number} 0.7-1
 */
function ptj_knowledge_discount() {
  let best = 0;
  for (const cid of era.getAddedCharacters()) {
    const value = ptj_mastery(cid, PTJ_RESEARCH_JOB);
    if (value > best) best = value;
  }
  return 1 - (best / PTJ_MASTERY_MAX) * PTJ_RESEARCH_DISCOUNT;
}

/** 这个道具吃不吃研究折扣 */
function ptj_discount_applies(item_id) {
  return PTJ_KNOWLEDGE_ITEMS.includes(item_id);
}

// —————————————————————— 职种适正（2026-11-06 操作者拍板） ——————————————————————

/**
 * 第一类：专属角色与特殊人物（17, 20..24, 31..37, 150, 223, 777）的职种适正表。
 * 未列出的工种默认为 1.0（○普通）。
 */
const EXCLUSIVE_JOB_APTITUDE = Object.freeze({
  // 37 露露姆：守城 498 年的纯血上位魅魔女仆长
  37: Object.freeze({ 403: 2.0, 400: 1.5, 402: 1.5, 404: 1.5, 401: 0.7, 405: 0.7 }),
  // 35 菲娅：王都深宫掳获的人类皇室年幼公主（拍板研究 ×2.0）
  35: Object.freeze({ 409: 2.0, 407: 1.5, 402: 1.5, 401: 0.7, 406: 0.7, 405: 0.7 }),
  // 17 玛奥：边境村落的红发村娘（擅长料理便当与家政）
  17: Object.freeze({ 403: 2.0, 405: 1.5, 400: 1.5, 409: 0.7, 407: 0.7, 404: 0.7 }),
  // 24 莉莉：寻妹闯城的农家姐姐（勤快顾家的乡下长姐）
  24: Object.freeze({ 403: 2.0, 405: 2.0, 401: 1.5, 409: 0.7, 407: 0.7, 402: 0.7 }),
  // 20 金红桃：圣灵骑士团北门统领『红桃Ａ』（狂王亲卫队长兼情妇）
  20: Object.freeze({ 400: 2.0, 406: 2.0, 401: 1.5, 404: 1.5, 409: 0.7, 407: 0.7 }),
  // 21 银黑桃：圣灵骑士团南门统领『黑桃Ａ』（暗部出身的银发女忍）
  21: Object.freeze({ 406: 2.0, 401: 1.5, 405: 1.5, 402: 0.7, 400: 0.7, 408: 0.7 }),
  // 22 黑方片：圣灵骑士团东门统领『方片Ａ』（军人世家出身的女战士）
  22: Object.freeze({ 401: 2.0, 405: 1.5, 406: 1.5, 409: 0.7, 407: 0.7, 404: 0.7 }),
  // 23 白梅花：圣灵骑士团西门统领『梅花Ａ』（隐士出身的学者魔法师）
  23: Object.freeze({ 409: 2.0, 407: 2.0, 404: 1.5, 401: 0.7, 405: 0.7 }),
  // 31 琼：精灵古树的秘藏圣女
  31: Object.freeze({ 408: 2.0, 405: 1.5, 403: 1.5, 404: 1.5, 401: 0.7, 406: 0.7 }),
  // 32 普林希斯：古龙血脉的傲娇皇女（爱记账算账）
  32: Object.freeze({ 404: 2.0, 401: 2.0, 407: 1.5, 406: 1.5, 403: 0.7, 400: 0.7 }),
  // 33 嘉德：天界诸神选定的下任主神候补
  33: Object.freeze({ 408: 2.0, 402: 1.5, 404: 1.5, 403: 0.7, 405: 0.7 }),
  // 34 葵希罗：狂王座下的蓝发红眼影武者替身
  34: Object.freeze({ 406: 2.0, 401: 2.0, 405: 1.5, 402: 0.7, 404: 0.7, 408: 0.7 }),
  // 36 狂王：统帅王都军团的霸主
  36: Object.freeze({ 401: 2.0, 406: 2.0, 405: 1.5, 404: 1.5, 403: 0.7, 402: 0.7 }),
  // [ARCHIVED] 原版未实装废案：150 柯迪莉亚 / 223 丽塔 / 777 卡拉已封存
  // 150: Object.freeze({ 408: 2.0, 401: 1.5, 405: 1.5, 400: 0.7 }),
  // 223: Object.freeze({ 402: 2.0, 408: 1.5, 400: 1.5, 406: 0.7 }),
  // 777: Object.freeze({ 409: 2.0, 407: 1.5, 400: 1.5, 401: 0.7 }),
});

/**
 * 第二类：十阶异界远征位面首领（cflag:cid:9387 = 1..10）的职种适正表。
 */
const CAMPAIGN_BOSS_APTITUDE = Object.freeze({
  // 1阶 白露：活体香炉采药药师娘
  1: Object.freeze({ 409: 2.0, 400: 1.5, 403: 1.5, 408: 1.5, 401: 0.7, 406: 0.7 }),
  // 2阶 克拉拉：腹黑账房代理修女长
  2: Object.freeze({ 408: 2.0, 404: 2.0, 407: 1.5, 400: 1.5, 401: 0.7, 405: 0.7 }),
  // 3阶 奈菲尔：拜金艳舞姬第一王女
  3: Object.freeze({ 402: 2.0, 400: 2.0, 403: 1.5, 409: 0.7, 407: 0.7, 406: 0.7 }),
  // 4阶 薇薇安：社恐宅女魔导人偶塔主
  4: Object.freeze({ 409: 2.0, 407: 2.0, 404: 1.5, 402: 0.7, 401: 0.7, 400: 0.7 }),
  // 5阶 椿：冬眠树精大德鲁伊
  5: Object.freeze({ 405: 2.0, 403: 1.5, 400: 1.5, 408: 1.5, 401: 0.7, 406: 0.7, 409: 0.7 }),
  // 6阶 梅露辛：重度偶像病塞壬海妖歌姬
  6: Object.freeze({ 402: 2.0, 400: 1.5, 409: 0.7, 407: 0.7, 406: 0.7 }),
  // 7阶 伊丽莎白：家里蹲喝果汁看小说的末代血族女伯爵
  7: Object.freeze({ 407: 2.0, 404: 1.5, 402: 1.5, 401: 0.7, 405: 0.7, 403: 0.7 }),
  // 8阶 赫尔薇尔：白龙脊半龙重装女督军
  8: Object.freeze({ 401: 2.0, 406: 2.0, 405: 1.5, 402: 0.7, 400: 0.7 }),
  // 9阶 乌列尔：苦修走火入魔的狂信炽天使异端审问官
  9: Object.freeze({ 406: 2.0, 408: 2.0, 401: 1.5, 400: 1.5, 409: 0.7, 402: 0.7 }),
  // 10阶 阿斯托莉亚：独守星界英灵殿千年的星界半神女武神
  10: Object.freeze({ 401: 2.0, 404: 2.0, 408: 1.5, 406: 1.5, 403: 0.7, 400: 0.7 }),
});

/**
 * 第三类：召唤魔物从者按魔物种族（TALENT:319 race2）的预设适正表。
 */
const MONSTER_RACE2_APTITUDE = Object.freeze({
  // 1: 202 精英狗头人（犬耳亚人精锐）
  1: Object.freeze({ 406: 2.0, 401: 1.5, 405: 1.5, 403: 1.5, 409: 0.7, 407: 0.7, 404: 0.7 }),
  // 2: 201 精英史莱姆（凝胶史莱姆娘）
  2: Object.freeze({ 403: 2.0, 400: 1.5, 409: 1.5, 404: 0.7, 407: 0.7, 402: 0.7 }),
  // 3: 203 精英蚁怪（地下虫巢兵蚁魔物娘）
  3: Object.freeze({ 406: 2.0, 403: 2.0, 401: 1.5, 405: 1.5, 402: 0.7, 408: 0.7, 404: 0.7 }),
  // 4: 204 精英芽怪（深渊花妖魔物娘）
  4: Object.freeze({ 400: 2.0, 405: 2.0, 403: 1.5, 402: 1.5, 401: 0.7, 406: 0.7, 409: 0.7 }),
  // 5 / 11: 205 精英海妖 / 触手（暗海软体触手歌姬）
  5: Object.freeze({ 402: 2.0, 400: 1.5, 406: 1.5, 409: 0.7, 407: 0.7, 404: 0.7 }),
  11: Object.freeze({ 402: 2.0, 400: 1.5, 406: 1.5, 409: 0.7, 407: 0.7, 404: 0.7 }),
  // 6: 206 精英小仙子（磷光妖精娘）
  6: Object.freeze({ 402: 2.0, 407: 1.5, 409: 1.5, 401: 0.7, 406: 0.7, 405: 0.7 }),
  // 7: 207 巨人酋长（险峰巨岩女酋长）
  7: Object.freeze({ 401: 2.0, 406: 1.5, 405: 1.5, 409: 0.7, 407: 0.7, 403: 0.7 }),
  // 8 / 9: 208 精英恶魔 / 209 精英妖魔（纯血上位魔族）
  8: Object.freeze({ 400: 2.0, 402: 1.5, 403: 1.5, 408: 1.5, 405: 0.7 }),
  9: Object.freeze({ 400: 2.0, 402: 1.5, 403: 1.5, 408: 1.5, 405: 0.7 }),
  // 10 / 12: 210 猎犬首领（魔兽猎犬统领）
  10: Object.freeze({ 405: 2.0, 401: 2.0, 406: 1.5, 409: 0.7, 407: 0.7, 404: 0.7 }),
  12: Object.freeze({ 405: 2.0, 401: 2.0, 406: 1.5, 409: 0.7, 407: 0.7, 404: 0.7 }),
});

/**
 * 第四类：随机勇者按入城前履历（TALENT:315 成为勇者前的生活）归类的 8 大背景流派适正表。
 */
function get_random_hero_bg_aptitude(prev_job) {
  // ① 学者/奥术/炼金/匠人出身
  if ([1, 17, 23, 27, 35, 37, 40, 44, 46, 58].includes(prev_job)) {
    return { 409: 2.0, 407: 2.0, 404: 1.5, 401: 0.7, 405: 0.7 };
  }
  // ② 教会/神职出身
  if ([2, 11, 12, 13, 14, 28, 42, 45, 50, 55, 101, 103].includes(prev_job)) {
    return { 408: 2.0, 404: 1.5, 407: 1.5, 401: 0.7, 400: 0.7 };
  }
  // ③ 军旅/武斗出身
  if ([19, 24, 25, 29, 30, 36, 48, 49, 59, 106].includes(prev_job)) {
    return { 401: 2.0, 406: 1.5, 405: 1.5, 409: 0.7, 402: 0.7 };
  }
  // ④ 暗部/黑道/看守出身
  if ([6, 10, 31, 38, 41, 52, 53, 105].includes(prev_job)) {
    return { 406: 2.0, 401: 1.5, 400: 1.5, 408: 0.7, 404: 0.7 };
  }
  // ⑤ 欢场/艺能出身
  if ([5, 26, 32, 51, 56, 60].includes(prev_job)) {
    if (prev_job === 5) {
      return { 400: 2.0, 402: 1.5, 403: 1.5, 409: 0.7, 406: 0.7 };
    }
    return { 402: 2.0, 400: 1.5, 403: 1.5, 409: 0.7, 406: 0.7 };
  }
  // ⑥ 家政/平民手艺出身
  if ([15, 18, 20, 21, 34, 47].includes(prev_job)) {
    return { 403: 2.0, 400: 1.5, 404: 1.5, 401: 0.7, 409: 0.7 };
  }
  // ⑦ 乡野/猎牧出身
  if ([3, 4, 16, 33, 39, 43, 54, 57, 107].includes(prev_job)) {
    return { 405: 2.0, 403: 1.5, 401: 1.5, 402: 0.7, 407: 0.7 };
  }
  // ⑧ 贵族/名门出身
  if ([8, 22, 98, 102, 104].includes(prev_job)) {
    return { 404: 2.0, 402: 1.5, 407: 1.5, 403: 0.7, 405: 0.7, 400: 0.7 };
  }
  return null;
}

/**
 * 根据角色当前战斗职业（TALENT:200..222）推导对应的本命工种槽号。
 * @param {number} cid
 * @returns {number} 400..409（无匹配返回 0）
 */
function get_class_specialty_job(cid) {
  const has = (t) => (era.get(`talent:${cid}:${t}`) || 0) !== 0;
  if (has(201) || has(216) || has(222)) return 409; // 魔法师/死灵师/炼金术士 → 研究
  if (has(202) || has(208) || has(214)) return 408; // 僧侣/巫女/圣女 → 宗教
  if (has(203) || has(207)) return 406; // 盗贼/忍者 → 狱卒
  if (has(211) || has(217)) return 405; // 猎人/召唤师 → 驯兽师
  if (has(212) || has(215)) return 402; // 偶像/吟游诗人 → 演艺
  if (has(213) || has(223)) return 403; // 魔界女仆长 / 女仆长 → 女仆
  if (has(204) || has(209) || has(218)) return 400; // 肉便器/苗床/娼妇 → 风俗
  if (has(200) || has(205) || has(206) || has(210)) return 401; // 战士/骑士/武斗家/狂战士 → 斗姬
  return 0;
}

/**
 * 构建某角色的完整 10 职种适正映射（400..409 → 0.7 | 1.0 | 1.5 | 2.0）。
 * @param {number} cid
 * @returns {Record<number, number>}
 */
function build_chara_aptitude_map(cid, seen = new Set()) {
  const map = {
    400: 1.0,
    401: 1.0,
    402: 1.0,
    403: 1.0,
    404: 1.0,
    405: 1.0,
    406: 1.0,
    407: 1.0,
    408: 1.0,
    409: 1.0,
  };
  if (cid <= 0 || seen.has(cid)) return map;
  seen.add(cid);

  // 1. 十阶异界远征首领（cflag:9387 = 1..10）优先匹配
  const boss_stage = era.get(`cflag:${cid}:9387`) || 0;
  if (boss_stage >= 1 && boss_stage <= 10 && CAMPAIGN_BOSS_APTITUDE[boss_stage]) {
    Object.assign(map, CAMPAIGN_BOSS_APTITUDE[boss_stage]);
    return map;
  }

  // 2. 专属角色与特殊人物（17, 20..24, 31..37；150/223/777 已封存）
  if (EXCLUSIVE_JOB_APTITUDE[cid]) {
    Object.assign(map, EXCLUSIVE_JOB_APTITUDE[cid]);
    return map;
  }

  // 2.5 异界勇者名册（按 cstr:cid:95 查表可选 ptj_aptitude 字段）
  const isekai_key = era.get(`cstr:${cid}:95`) || '';
  if (isekai_key) {
    const isekai_preset = require('#/data/isekai-rosters/index').get_preset_by_key(isekai_key);
    if (isekai_preset && isekai_preset.ptj_aptitude) {
      Object.assign(map, isekai_preset.ptj_aptitude);
      return map;
    }
  }

  // 3. 魔王亲生后代（ex_talent:2 !== 0）与 100 号怪物的女儿
  if ((era.get(`ex_talent:${cid}:2`) || 0) !== 0 || cid === 100) {
    const mother = maternal_profile(cid);
    if (mother?.pending || seen.has(mother?.live)) return map;
    if (mother?.cid > 0) {
      // 出生时冻结母系适性。仅旧档且身份可信时才沿在场母系回溯。
      const mom_map = mother.aptitude ||
        (mother.live > 0 ? build_chara_aptitude_map(mother.live, seen) : null);
      if (!mom_map) return map;
      for (const k of PTJ_JOB_LIST) {
        // 继承母亲的王牌与擅长，且克服母亲的 0.7 短板（保底 1.0）
        if (mom_map[k] === 1.5 || mom_map[k] === 2) map[k] = mom_map[k];
      }
    } else {
      map[405] = 2.0;
      map[403] = 1.5;
    }
    // 魔王血统额外赋予狱卒与宗教至少 1.5 适正
    map[406] = Math.max(map[406], 1.5);
    map[408] = Math.max(map[408], 1.5);
    return map;
  }

  // 4. 召唤魔物从者（talent:220 !== 0 或 201..210）
  const race2 = era.get(`talent:${cid}:319`) || 0;
  if (
    ((era.get(`talent:${cid}:220`) || 0) !== 0 || (cid >= 201 && cid <= 210)) &&
    MONSTER_RACE2_APTITUDE[race2]
  ) {
    Object.assign(map, MONSTER_RACE2_APTITUDE[race2]);
    return map;
  }

  // 5. 随机勇者（按 talent:315 成为勇者前的生活 + 现职 + 个人确定性种子）
  const prev_job = era.get(`talent:${cid}:315`) || 0;
  const bg_apt = get_random_hero_bg_aptitude(prev_job);
  const cls_job = get_class_specialty_job(cid);
  if (bg_apt) {
    Object.assign(map, bg_apt);
    if (cls_job >= 400 && cls_job <= 409 && map[cls_job] < 1.5) {
      map[cls_job] = 1.5;
    }
  } else {
    // 出身不明/乞丐/贫民：按现职赋 ★2.0，再用确定性种子给 1 项 ◎1.5 与 1 项 △0.7
    const primary = cls_job >= 400 && cls_job <= 409 ? cls_job : 400 + ((cid * 7 + prev_job) % 10);
    map[primary] = 2.0;
    const secondary = 400 + ((cid * 3 + prev_job + 3) % 10);
    if (secondary !== primary) map[secondary] = 1.5;
    const weak = 400 + ((cid * 5 + prev_job + 7) % 10);
    if (weak !== primary && weak !== secondary) map[weak] = 0.7;
  }
  // 个人随机微调：根据角色编号与出身种子，为随机勇者额外挑 1 个普通(1.0)工种提拔为 ◎擅长(1.5)
  const bonus_slot = 400 + ((cid * 11 + prev_job * 3 + 5) % 10);
  if (map[bonus_slot] === 1.0) {
    map[bonus_slot] = 1.5;
  }
  return map;
}

/**
 * 查询某角色在指定打工职种上的适正倍率（0.7 / 1.0 / 1.5 / 2.0）。
 * @param {number} cid
 * @param {number} slot 400..409
 * @returns {number}
 */
function ptj_job_aptitude(cid, slot) {
  if (!Number.isInteger(slot) || slot < PTJ_SLOT_START || slot >= PTJ_SLOT_END) {
    return 1.0;
  }
  const map = build_chara_aptitude_map(cid);
  return map[slot] ?? 1.0;
}

/**
 * 返回某角色在指定职种上的适正短标签（供 UI 按钮与详情展示）。
 * @param {number} cid
 * @param {number} slot
 * @returns {string}
 */
function ptj_aptitude_tag(cid, slot) {
  const apt = ptj_job_aptitude(cid, slot);
  if (apt >= 2.0) return '★王牌×2.0';
  if (apt >= 1.5) return '◎擅长×1.5';
  if (apt < 1.0) return `△外行×${apt.toFixed(1)}`;
  return '○普通×1.0';
}

/**
 * 汇总某角色的 ★王牌 与 ◎擅长 职种概要（供选人列表与表头一眼识别）。
 * @param {number} cid
 * @returns {string}
 */
function ptj_specialty_summary(cid) {
  const map = build_chara_aptitude_map(cid);
  const aces = [];
  const goods = [];
  for (const job of PTJ_JOB_LIST) {
    const v = map[job] ?? 1.0;
    if (v >= 2.0) aces.push(PTJ_JOBS[job]);
    else if (v >= 1.5) goods.push(PTJ_JOBS[job]);
  }
  const parts = [];
  if (aces.length > 0) parts.push(`★${aces.join('·')}(×2.0)`);
  if (goods.length > 0) parts.push(`◎${goods.join('·')}(×1.5)`);
  return parts.length > 0 ? parts.join(' ／ ') : '○全工种均衡(×1.0)';
}

/**
 * 计算某角色当前可设定的最高打工积极性等级（0..5，2026-11-06 操作者拍板 B）：
 *   - 自己人（37 露露姆 / 亲生魔裔 ex_talent:2）或已持有【爱慕(85)】/【淫乱(76)】/【魔之刻印(220)】➔ 5等级
 *   - 顺从 Lv5 ➔ 5等级（若反抗刻印 Lv3 且未陷落，封顶 3等级）
 *   - 顺从 Lv3~4 ➔ 4等级（若反抗刻印 Lv3，封顶 2等级）
 *   - 顺从 Lv2 ➔ 3等级（若反抗刻印 Lv3，封顶 2等级）
 *   - 顺从 Lv0~1 ➔ 2等级（刚入狱俘虏可强押干 1~2 档基础差事）
 * @param {number} cid
 * @returns {number} 2..5
 */
function ptj_max_diligence(cid) {
  if (cid <= 0) return 5;
  if (
    cid === 37 ||
    (era.get(`ex_talent:${cid}:105`) || 0) !== 0 ||
    (era.get(`ex_talent:${cid}:2`) || 0) !== 0 ||
    (era.get(`talent:${cid}:85`) || 0) !== 0 ||
    (era.get(`talent:${cid}:76`) || 0) !== 0 ||
    (era.get(`talent:${cid}:220`) || 0) !== 0
  ) {
    return 5;
  }
  const obed = era.get(`abl:${cid}:10`) || 0;
  const rebel = era.get(`mark:${cid}:3`) || 0;
  if (rebel >= 3) {
    return obed >= 5 ? 3 : 2;
  }
  if (obed >= 5) return 5;
  if (obed >= 3) return 4;
  if (obed >= 2) return 3;
  return 2;
}

// —————————————————————— 派遣（第二步） ——————————————————————

/** 派遣状态槽：1710 职种 / 1711 剩余班次 / 1712 待入账金额 / 1713 已完成班次 */
const PTJ_DISPATCH_JOB_SLOT = 1710;
const PTJ_DISPATCH_LEFT_SLOT = 1711;
const PTJ_DISPATCH_PENDING_SLOT = 1712;
const PTJ_DISPATCH_DONE_SLOT = 1713;
/** 派遣上限（天）——操作者 2026-10-23 拍板 7 天 */
const PTJ_DISPATCH_MAX_DAYS = 7;
/** 一天两个时段 = 两个班次 */
const PTJ_SHIFTS_PER_DAY = 2;

/**
 * 某角色的派遣状态。
 * @param {number} cid
 * @returns {{active: boolean, job: number, shifts_left: number, days_left: number, pending: number, done: number}}
 */
function ptj_dispatch_state(cid) {
  const job = era.get(`cflag:${cid}:${PTJ_DISPATCH_JOB_SLOT}`) || 0;
  const shifts_left = era.get(`cflag:${cid}:${PTJ_DISPATCH_LEFT_SLOT}`) || 0;
  return {
    // 只要职种槽还在就算「派遣中」——最后一班结算时会先把余班写成 0，
    // 再用 finish 读状态；若这里要求 shifts_left > 0，最后一班就结算不掉。
    active: job >= PTJ_SLOT_START && job < PTJ_SLOT_END,
    job,
    shifts_left,
    days_left: Math.ceil(shifts_left / PTJ_SHIFTS_PER_DAY),
    pending: era.get(`cflag:${cid}:${PTJ_DISPATCH_PENDING_SLOT}`) || 0,
    done: era.get(`cflag:${cid}:${PTJ_DISPATCH_DONE_SLOT}`) || 0,
  };
}

/**
 * 派遣开始：人离开据点，按「天」折算班次（1 天 = 2 班）。
 * 派遣期间不能调教/当助手/迎击（调用点：page-select-target、page-intercept）。
 *
 * @param {number} cid 角色号
 * @param {number} job 职种槽号
 * @param {number} days 天数（1-7）
 * @returns {{ok: boolean, reason?: string, shifts?: number, job?: number}}
 */
function ptj_dispatch_start_shifts(cid, job, shifts) {
  const max_shifts = PTJ_DISPATCH_MAX_DAYS * PTJ_SHIFTS_PER_DAY;
  if (!Number.isInteger(shifts) || shifts < 1 || shifts > max_shifts) {
    return { ok: false, reason: 'bad_days' };
  }
  if (ptj_slot_value(cid, job) <= 0) {
    return { ok: false, reason: 'no_diligence' };
  }
  if (ptj_dispatch_state(cid).active) {
    return { ok: false, reason: 'already' };
  }
  // 状态不自由（侵攻中/拘束/育儿/闭关特训等）不能派出去
  if ((era.get(`cflag:${cid}:9392`) || 0) > 0) {
    return { ok: false, reason: 'busy' };
  }
  if ((era.get(`talent:${cid}:376`) || 0) !== 0 && [402, 403, 405, 406, 408].includes(job)) {
    return { ok: false, reason: 'living_doll' };
  }
  if ((era.get(`cflag:${cid}:9343`) || 0) === 1) {
    return { ok: false, reason: 'living_doll' };
  }
  if ((era.get(`cflag:${cid}:1`) || 0) !== 0) {
    return { ok: false, reason: 'busy' };
  }
  if (chara(cid).dungeon.体力 < PTJ_STAMINA_COST) {
    return { ok: false, reason: 'no_stamina' };
  }
  era.set(`cflag:${cid}:${PTJ_DISPATCH_JOB_SLOT}`, job);
  era.set(`cflag:${cid}:${PTJ_DISPATCH_LEFT_SLOT}`, shifts);
  era.set(`cflag:${cid}:${PTJ_DISPATCH_PENDING_SLOT}`, 0);
  era.set(`cflag:${cid}:${PTJ_DISPATCH_DONE_SLOT}`, 0);
  if (era_flag.target === cid) era_flag.target = -1;
  if ((era.get('flag:1') || 0) === cid) era.set('flag:1', -1);
  if (era_flag.assi === cid) era_flag.assi = -1;
  if ((era.get('flag:2') || 0) === cid) era.set('flag:2', -1);
  return { ok: true, shifts, job };
}

function ptj_dispatch_start(cid, job, days) {
  if (!Number.isInteger(days) || days < 1 || days > PTJ_DISPATCH_MAX_DAYS) {
    return { ok: false, reason: 'bad_days' };
  }
  return ptj_dispatch_start_shifts(cid, job, days * PTJ_SHIFTS_PER_DAY);
}

/**
 * 结束派遣并入账（到期、累倒、手工召回共用）。
 * @param {number} cid
 * @param {'done'|'tired'|'recall'} reason
 * @returns {{job: number, income: number, done: number}}
 */
async function ptj_dispatch_finish(cid, reason) {
  const state = ptj_dispatch_state(cid);
  if (!state.active) {
    return { job: 0, income: 0, done: 0 };
  }
  const income = state.pending;
  if (income > 0) {
    era_flag.money += income;
    era_exflag.legit_money += income;
  }
  // 【悬赏】一次派遣走完（需至少完成 1 班才计入派遣完成与打工悬赏，防 0 秒秒退刷任务）
  if (state.done > 0) {
    await quest_report('dispatch_done');
    await quest_report('ptj');
  }
  era.set(`cflag:${cid}:${PTJ_DISPATCH_JOB_SLOT}`, 0);
  era.set(`cflag:${cid}:${PTJ_DISPATCH_LEFT_SLOT}`, 0);
  era.set(`cflag:${cid}:${PTJ_DISPATCH_PENDING_SLOT}`, 0);
  return { job: state.job, income, done: state.done, reason };
}

/**
 * 每日（每时段）结算一个派遣中的角色：体力够就做一班，不够就累倒回来。
 * 由 `system/turnend-settle.js` 逐角色调用；返回结算摘要供调用点播报。
 *
 * @param {number} cid
 * @returns {Promise<{state:'none'|'working'|'returned'|'tired', job?:number, income?:number, done?:number}>}
 */
async function ptj_dispatch_settle(cid) {
  const state = ptj_dispatch_state(cid);
  if (!state.active) return { state: 'none' };
  if (state.shifts_left <= 0) {
    const result = await ptj_dispatch_finish(cid, 'done');
    return { state: 'returned', ...result };
  }
  if (chara(cid).dungeon.体力 < PTJ_STAMINA_COST) {
    const result = await ptj_dispatch_finish(cid, 'tired');
    return { state: 'tired', ...result };
  }
  const shift = await ptj_shift(cid, state.job, { pending: true });
  if (!shift.ok) {
    const result = await ptj_dispatch_finish(cid, 'tired');
    return { state: 'tired', ...result };
  }
  const intel_dropped = !!shift.intel_dropped;
  const left = state.shifts_left - 1;
  const done = state.done + 1;
  era.set(`cflag:${cid}:${PTJ_DISPATCH_LEFT_SLOT}`, left);
  era.set(`cflag:${cid}:${PTJ_DISPATCH_DONE_SLOT}`, done);
  if (left <= 0) {
    const result = await ptj_dispatch_finish(cid, 'done');
    // 单班（半日）外派（done === 1）回城入账后固定恢复待机，不触发多日自动续派
    if (
      result.done >= PTJ_SHIFTS_PER_DAY &&
      ptj_has_policy(PTJ_POLICY_AUTO_RENEW) &&
      ptj_roster_get(cid).enabled &&
      ptj_automaton_status(cid) === 'ready'
    ) {
      const next_job = ptj_effective_job(cid);
      const next_days = ptj_effective_days(cid);
      if (next_job >= PTJ_SLOT_START) {
        const max_lv = ptj_max_diligence(cid);
        const cur_lv = ptj_slot_value(cid, next_job);
        if (ptj_has_policy(PTJ_POLICY_AUTO_DILIGENCE) && cur_lv < max_lv) {
          ptj_set_slot(cid, next_job, max_lv);
        } else if (cur_lv <= 0) {
          ptj_set_slot(cid, next_job, Math.min(max_lv, 1));
        }
        const started = ptj_dispatch_start(cid, next_job, next_days);
        if (started.ok) {
          return {
            state: 'renewed',
            ...result,
            intel_dropped,
            next_job,
            next_days,
            next_shifts: started.shifts,
          };
        }
      }
    }
    return { state: 'returned', ...result, intel_dropped };
  }
  return { state: 'working', job: state.job, left, done, intel_dropped };
}

/** RAND:N（0..N-1）的缺省实现（同 page/page-dungeon-daily.js:58-61） */
function default_rand(n) {
  return Math.floor(Math.random() * n);
}

/** 还款期限（日）——`INTEREST.ERB:14` 的 `EX_FLAG:9005 = 30` */
const DEBT_DEADLINE_DAYS = 30;

/**
 * 逾期滞纳金倍率 = 15/10（`INTEREST.ERB:27` 的
 * `EX_FLAG:9003 * 15 / 10`；`MAKAI_BANK.ERB:66` 的说明写"百分之五十的滞纳金"，
 * 与代码一致：收 1.5 倍本息）。
 */
const OVERDUE_RATE = 1.5;

/** 打工一班的体力消耗（量纲＝`dungeon/ex-item.js:83-87` 的 500 治疗单位） */
const PTJ_STAMINA_COST = 500;

/** 职种槽号段（`PTJ.ERB:12` 的 `FOR LOCAL, 400, 450`，上界开区间） */
const PTJ_SLOT_START = 400;
const PTJ_SLOT_END = 450;

/**
 * 职种名表（`PTJ.ERB:37-58` 的 SELECTCASE 400-409，繁体源转简体：
 * 鬥姬→斗姬、演藝→演艺、女僕→女仆、教師→教师、馴獣師→驯兽师、
 * 獄卒→狱卒、圖書管理員→图书管理员）。
 */
const PTJ_JOBS = Object.freeze({
  400: '风俗',
  401: '斗姬',
  402: '演艺',
  403: '女仆',
  404: '教师',
  405: '驯兽师',
  406: '狱卒',
  407: '图书管理员',
  408: '宗教',
  409: '研究',
});

/**
 * 职种表的有序槽号（打工页的按钮次序 = 400, 401 … 409）。
 * `Object.keys` 对整数键按升序返回，这里显式排序，不依赖实现细节。
 */
const PTJ_JOB_LIST = Object.freeze(
  Object.keys(PTJ_JOBS)
    .map(Number)
    .sort((a, b) => a - b),
);

/**
 * 职种系数（**本移植自订，源侧无据**；操作者 2026-10-20 复审过一轮）。
 *
 *   斗姬 1.3 / 演艺 1.2 / 女仆 1.0 / 教师 1.4 / 驯兽师 1.5 /
 *   狱卒 1.6 / 图书管理员 1.2 / 宗教 1.8 / 研究 2.0 / 风俗 1.0
 */
const PTJ_JOB_RATE = Object.freeze({
  400: 1,
  401: 1.3,
  402: 1.2,
  403: 1,
  404: 1.4,
  405: 1.5,
  406: 1.6,
  407: 1.2,
  408: 1.8,
  409: 2,
});

/**
 * 贷款额度基址（**乙方案**：操作者 2026-10-20 拍板）。
 * 额度 = `LOAN_BASE + 威望 * LOAN_PRESTIGE_RATE`
 */
const LOAN_BASE = 4000;

/** 贷款额度随威望的增量（每点威望 +150，锚定千元级经济量纲） */
const LOAN_PRESTIGE_RATE = 150;

/**
 * 借款利息：欠款按 **1.15** 记。
 */
const LOAN_RATE = 1.15;

// —————————————————————— 银行 ——————————————————————

function interest(rand = default_rand) {
  const lines = [];
  const day = era_flag.day_count;

  let last = era_exflag.bank_interest_day;
  if (last === -1) {
    last = 0;
  } else if (last <= 0) {
    last = day;
  }
  let delta = day - last;
  if (delta < 0) {
    delta = 0;
  }

  const deposit = era_exflag.bank_deposit;
  const rate_thousandth = 4 + rand(5);
  const gain = Math.floor((deposit * delta * rate_thousandth) / 1000);
  era_exflag.bank_deposit = deposit + gain;

  era_exflag.bank_debt_flag = era_exflag.bank_debt <= 0 ? 0 : 1;

  if (era_exflag.bank_debt_flag === 0) {
    era_exflag.bank_deadline = DEBT_DEADLINE_DAYS;
  } else {
    era_exflag.bank_deadline -= delta;
  }

  const deadline = era_exflag.bank_deadline;
  if (deadline < 10 && deadline > 0) {
    lines.push(`距离最后还款期限只剩${deadline}天，请注意及时还款`);
  } else if (deadline <= 0) {
    lines.push('因逾期未还款，银行强制征收了欠款并收取了滞纳金');
    const returned = era_exflag.bank_deposit;
    era_flag.money += returned;
    era_exflag.legit_money += returned;
    era_exflag.bank_deposit = 0;
    const penalty = Math.floor(era_exflag.bank_debt * OVERDUE_RATE);
    era_flag.money -= penalty;
    era_exflag.legit_money -= penalty;
    era_exflag.bank_debt = 0;
    era_exflag.bank_debt_flag = 0;
  }

  era_exflag.bank_interest_day = day === 0 ? -1 : day;

  return {
    day,
    delta,
    gain,
    deposit: era_exflag.bank_deposit,
    deadline: era_exflag.bank_deadline,
    lines,
  };
}

async function deposit_money(amount) {
  const r = Math.floor(Number(amount) || 0);
  if (r === 0) {
    return { ok: false, status: 'cancel' };
  }
  if (r < 0) {
    return { ok: false, status: 'invalid' };
  }
  if (era_flag.money < r) {
    return { ok: false, status: 'short' };
  }
  era_exflag.bank_deposit += r;
  era_flag.money -= r;
  era_exflag.legit_money -= r;
  await quest_report('bank_deposit');
  return { ok: true, status: 'done', amount: r };
}

function withdraw_money(amount) {
  const r = Math.floor(Number(amount) || 0);
  if (r === 0) {
    return { ok: false, status: 'cancel' };
  }
  if (r < 0) {
    return { ok: false, status: 'invalid' };
  }
  if (era_exflag.bank_deposit < r) {
    return { ok: false, status: 'short' };
  }
  era_exflag.bank_deposit -= r;
  era_flag.money += r;
  era_exflag.legit_money += r;
  return { ok: true, status: 'done', amount: r };
}

// —————————————————————— 贷款 / 还款 ——————————————————————

function max_loan() {
  return LOAN_BASE + era_exflag.prestige * LOAN_PRESTIGE_RATE;
}

function available_loan_principal() {
  const remain = Math.max(0, max_loan() - era_exflag.bank_debt);
  return Math.max(0, Math.ceil((remain + 1) / LOAN_RATE) - 1);
}

async function take_loan(amount) {
  const r = Math.floor(Number(amount) || 0);
  if (r === 0) {
    return { ok: false, status: 'cancel' };
  }
  if (r < 0) {
    return { ok: false, status: 'invalid' };
  }
  const cap = max_loan();
  const remain = cap - era_exflag.bank_debt;
  const debt_added = Math.floor(r * LOAN_RATE);
  if (debt_added > remain) {
    return {
      ok: false,
      status: 'over_limit',
      max_loan: cap,
      remain: remain < 0 ? 0 : remain,
    };
  }
  const first = era_exflag.bank_debt <= 0;
  era_exflag.bank_debt += debt_added;
  era_flag.money += r;
  era_exflag.legit_money += r;
  await quest_report('loan');
  if (first) {
    era_exflag.bank_debt_flag = 1;
    era_exflag.bank_deadline = DEBT_DEADLINE_DAYS;
  }
  return {
    ok: true,
    status: 'done',
    amount: r,
    debt: era_exflag.bank_debt,
    debt_added,
    max_loan: cap,
    first,
  };
}

function repay_loan(amount) {
  const r = Math.floor(Number(amount) || 0);
  if (r === 0) {
    return { ok: false, status: 'cancel' };
  }
  if (r < 0) {
    return { ok: false, status: 'invalid' };
  }
  if (era_flag.money < r) {
    return { ok: false, status: 'short' };
  }
  const debt = era_exflag.bank_debt;
  if (r <= debt) {
    era_exflag.bank_debt = debt - r;
    era_flag.money -= r;
    era_exflag.legit_money -= r;
    if (era_exflag.bank_debt === 0) {
      era_exflag.bank_debt_flag = 0;
      era_exflag.bank_deadline = DEBT_DEADLINE_DAYS;
    }
    return {
      ok: true,
      status: 'done',
      amount: r,
      paid: r,
      extra: 0,
      debt: era_exflag.bank_debt,
    };
  }
  const extra = r - debt;
  era_exflag.bank_deposit += extra;
  era_flag.money -= r;
  era_exflag.legit_money -= r;
  era_exflag.bank_debt = 0;
  era_exflag.bank_debt_flag = 0;
  era_exflag.bank_deadline = DEBT_DEADLINE_DAYS;
  return {
    ok: true,
    status: 'overpay',
    amount: r,
    paid: debt,
    extra,
    debt: 0,
  };
}

// —————————————————————— 打工 ——————————————————————

/**
 * 职种槽的积极性读值（按角色独立存储：400 ↔ cflag:cid:120，401..409 ↔ cflag:cid:1721..1729）。
 *
 * @param {number} cid 角色号
 * @param {number} slot 职种槽号（400-449）
 * @returns {number} 积极性原值（0 = 没有/禁止）
 */
function ptj_slot_value(cid, slot) {
  if (slot === 400) {
    return chara(cid).patch.卖春积极性;
  }
  if (slot >= 401 && slot <= 409) {
    if (cid > 0) {
      const c_slot = PTJ_DILIGENCE_SLOT_BASE + (slot - PTJ_SLOT_START);
      const val = era.get(`cflag:${cid}:${c_slot}`);
      if (val !== undefined) return val || 0;
      return 0;
    }
    return era_exflag.job_level(slot);
  }
  return 0;
}

/**
 * 写职种槽的积极性（受角色顺从门槛 `ptj_max_diligence(cid)` 制约，且按角色独立写入 `cflag:cid:1721..1729`）。
 *
 * @param {number} cid 角色号
 * @param {number} slot 职种槽号
 * @param {number} level 0-5
 * @returns {number} 写入后的读回值
 */
function ptj_set_slot(cid, slot, level) {
  const raw = Math.max(0, Math.floor(Number(level) || 0));
  const cap = cid > 0 ? ptj_max_diligence(cid) : 5;
  const v = Math.min(cap, raw);
  if (slot === 400) {
    chara(cid).patch.卖春积极性 = v;
  } else if (slot >= 401 && slot <= 409) {
    if (cid > 0) {
      const c_slot = PTJ_DILIGENCE_SLOT_BASE + (slot - PTJ_SLOT_START);
      era.set(`cflag:${cid}:${c_slot}`, v);
    }
    era_exflag.set_job_level(slot, v);
  }
  return ptj_slot_value(cid, slot);
}

/**
 * 职种系数（`PTJ_JOB_RATE` 的读点；未登记的槽按 1.0）。
 * @param {number} slot 职种槽号
 * @returns {number}
 */
function ptj_job_rate(slot) {
  return PTJ_JOB_RATE[slot] ?? 1;
}

/**
 * 班次基数：`等级 * 25 + 50`（2026-11-06 操作者拍板：原基数 `等级 * 50 + 100` 下调 50%，配合新增的【职种适正】乘区）。
 * @param {number} cid 角色号
 * @returns {number}
 */
function ptj_base_income(cid) {
  const lv = Math.max(0, chara(cid).chara.等级);
  // Lv.100 以内保持线性+平方根成长；Lv.100 以上进入终盘边际递减软上限，防止 Lv.480 时单班基数膨胀失控
  const eff_lv = lv <= 100 ? lv : 100 + Math.floor(Math.sqrt(lv - 100) * 12);
  return 70 + eff_lv * 9 + Math.floor(Math.sqrt(lv) * 26);
}

/**
 * 预计收入（页面显示用，与 `ptj_shift` 的结算严格同一处公式）。
 * 【v0.9.6 方案A2 + 终盘累进军费分成软顶】：
 *   1. 将适正加成、熟练度加成与霸权6A由连乘改为加权乘区；
 *   2. 单班毛收入超过 12,000 G 的部分按魔界行会累进分成折算（12000 + sqrt(raw - 12000) * 85），
 *      使 Lv.480 满熟练狱卒单班稳定在 ~3.1 万 G（3天6班 ~18.9 万 G），彻底根除千万级通胀溢出。
 * @param {number} cid 角色号
 * @param {number} slot 职种槽号
 * @param {number} level 积极性
 * @returns {number}
 */
function ptj_expected_income(cid, slot, level) {
  let sov_bonus = 0;
  try {
    if (require('#/chara/maou-sovereign-talent').has_maou_talent('6A')) {
      sov_bonus = 0.15;
    }
  } catch (_) {
    log_caught_error('system/bank-ptj:ptj_expected_income', _);
  }
  const apt_bonus = ptj_job_aptitude(cid, slot) - 1.0;
  const mas_bonus = ptj_mastery_factor(cid, slot) - 1.0;
  const combined_bonus = Math.max(0.5, 1 + apt_bonus + mas_bonus + sov_bonus);
  const raw = Math.floor(
    ptj_base_income(cid) * level * ptj_job_rate(slot) * combined_bonus,
  );
  if (raw <= 8500) return raw;
  return 8500 + Math.floor(Math.sqrt(raw - 8500) * 56);
}

/**
 * 积极性扫描（`PTJ.ERB:8-18` 的 `SHOW_PTJ_BUTTON_LEVEL` 前半段）。
 *
 * @param {number} cid 角色号
 * @returns {{ count: number, pos: number, level: number }}
 */
function ptj_scan(cid) {
  let count = 0;
  let pos = 0;
  let level = 0;
  for (let slot = PTJ_SLOT_START; slot < PTJ_SLOT_END; slot += 1) {
    const value = ptj_slot_value(cid, slot) % 10;
    if (value > 0) {
      count += 1;
      if (value > pos) {
        pos = slot;
        level = ptj_slot_value(cid, slot);
      }
    }
  }
  return { count, pos, level };
}

/**
 * 等级文案（`PTJ.ERB:25-31`）：`0 → 没有`、`1 → 普通`、其余 `{值}等级`。
 *
 * @param {number} level 积极性原值
 * @returns {string}
 */
function level_text(level) {
  if (level === 0) {
    return '没有';
  }
  if (level === 1) {
    return '普通';
  }
  return `${level}等级`;
}

/**
 * 按钮正文（返回当前最高收益/已设积极性的职种标签）。
 *
 * @param {number} cid 角色号
 * @returns {string}
 */
function ptj_label(cid) {
  let best_slot = 0;
  let best_lv = 0;
  for (const slot of PTJ_JOB_LIST) {
    const lv = ptj_slot_value(cid, slot);
    if (lv > best_lv || (lv > 0 && slot >= 401 && best_slot === 400)) {
      best_lv = lv;
      best_slot = slot;
    }
  }
  if (best_slot > 0 && best_lv > 0) {
    return `${PTJ_JOBS[best_slot]}积极性 - ${level_text(best_lv)}`;
  }
  return `风俗积极性 - ${level_text(ptj_slot_value(cid, 400))}`;
}

/**
 * 做一班。派遣结算传 `{ pending: true }`：钱先进派遣待入账槽，回来时一次入账。
 * @param {number} cid
 * @param {number} [job]
 * @param {{pending?: boolean}} [options]
 */
async function ptj_shift(cid, job, options = {}) {
  const scan = ptj_scan(cid);
  const slot = job == null ? scan.pos : job;
  const level = job == null ? scan.level : ptj_slot_value(cid, job);
  if ((era.get(`cflag:${cid}:9343`) || 0) === 1) {
    return { ok: false, reason: 'living_doll', job: slot, level };
  }
  if ((era.get(`cflag:${cid}:1`) || 0) === 13 || (era.get(`cflag:${cid}:9392`) || 0) > 0) {
    return { ok: false, reason: 'busy', job: slot, level };
  }
  if (slot <= 0 || level <= 0) {
    return { ok: false, reason: 'no_diligence', job: slot, level };
  }
  const stamina_before = chara(cid).dungeon.体力;
  if (stamina_before < PTJ_STAMINA_COST) {
    return {
      ok: false,
      reason: 'no_stamina',
      job: slot,
      level,
      stamina_before,
    };
  }
  const base = ptj_base_income(cid);
  const rate = ptj_job_rate(slot);
  const aptitude = ptj_job_aptitude(cid, slot);
  const mastery_before = ptj_mastery(cid, slot);
  const factor = 1 + (mastery_before / PTJ_MASTERY_MAX) * PTJ_MASTERY_PAY_BONUS;
  let sov_bonus = 0;
  try {
    if (require('#/chara/maou-sovereign-talent').has_maou_talent('6A')) {
      sov_bonus = 0.15;
    }
  } catch (_) {
    log_caught_error('system/bank-ptj:ptj_shift', _);
  }
  const combined_bonus = Math.max(
    0.5,
    1 + (aptitude - 1.0) + (factor - 1.0) + sov_bonus,
  );
  const raw_income = Math.floor(base * level * rate * combined_bonus);
  const income =
    raw_income <= 8500
      ? raw_income
      : 8500 + Math.floor(Math.sqrt(raw_income - 8500) * 56);
  chara(cid).dungeon.体力 = stamina_before - PTJ_STAMINA_COST;
  if (options.pending) {
    era.set(
      `cflag:${cid}:${PTJ_DISPATCH_PENDING_SLOT}`,
      (era.get(`cflag:${cid}:${PTJ_DISPATCH_PENDING_SLOT}`) || 0) + income,
    );
  } else {
    era_flag.money += income;
    era_exflag.legit_money += income;
  }
  // 熟练度：每班 +⌈积极性/2⌉，上限 100
  const mastery_gain = ptj_mastery_gain(level);
  const mastery_after = Math.min(PTJ_MASTERY_MAX, mastery_before + mastery_gain);
  era.set(`cflag:${cid}:${ptj_mastery_slot(slot)}`, mastery_after);
  // 职种经验（2026-10-23 拍板；400 保持等级×2 的已上线口径）
  const exp_gains = [];
  for (const rule of PTJ_JOB_EXP[slot] ?? []) {
    const gain = rule.gain(level);
    if (gain <= 0) continue;
    era.add(`exp:${cid}:${rule.id}`, gain);
    exp_gains.push({
      id: rule.id,
      name: era.get(`expname:${rule.id}`) ?? '',
      gain,
    });
  }
  // 宗教：善恶值变动（+1）
  let karma_gain = 0;
  if (slot === PTJ_KARMA_JOB) {
    karma(cid, PTJ_KARMA_GAIN);
    karma_gain = PTJ_KARMA_GAIN;
  }
  // 密函每日限截获 1 份（外派半日结算与单班结算均适用，防无限刷取）
  let intel_dropped = false;
  const today_key = (era_flag.day_count || 0) + 1;
  if ((era.get('cflag:0:9429') || 0) !== today_key) {
    era.set('cflag:0:9429', today_key);
    era.set('cflag:0:9425', (era.get('cflag:0:9425') || 0) + 1);
    intel_dropped = true;
  }
  // 【悬赏】直接调用 ptj_shift 时补报；外派模式由 ptj_dispatch_finish 统一报送
  if (!options.pending) {
    await quest_report('ptj_shift');
    await quest_report('ptj');
  }
  try {
    require('#/event/line-expedition-bosses').on_boss_ptj_shift(cid, slot);
  } catch (_) {
    log_caught_error('system/bank-ptj:boss_route_hook', _);
  }
  return {
    ok: true,
    intel_dropped,
    job: slot,
    job_name: PTJ_JOBS[slot] ?? '',
    level,
    rate,
    aptitude,
    base,
    factor,
    income,
    mastery_before,
    mastery_after,
    mastery_gain,
    exp_gains,
    karma_gain,
    stamina_before,
    stamina_after: stamina_before - PTJ_STAMINA_COST,
  };
}

/**
 * 辅助函数：将一名新捕获的随机勇者押入地牢（占用 1..16 空槽）
 * @param {(n: number) => number} [rand]
 * @returns {Promise<{captured: boolean, cid?: number, name?: string}>}
 */
async function capture_random_adventurer_to_prison(rand = default_rand) {
  const { get_free_random_hero_slots } = require('#/chara/chara-category');
  const free_slots = get_free_random_hero_slots(true);
  if (free_slots.length === 0) {
    return { captured: false };
  }
  const cid = free_slots[rand(free_slots.length)];
  const { add_chara_ex } = require('#/chara/chara-ex');
  const { call_handler } = require('#/system/event-bus-lite');
  const { chara_callname } = require('#/utils/callname-utils');
  era.addCharacter(cid);
  await add_chara_ex(cid);
  await call_handler('chara:chara_make', cid, -1, 0, rand, cid);
  chara(cid).invasion.状态 = 0; // 直接关押进据点地牢
  return {
    captured: true,
    cid,
    name: chara_callname(cid),
  };
}

// v0.8.2：魔界银行五大衍生金融业务已封存下线（保留空桩以兼容旧导出）
function max_shadow_loan() {
  return 0;
}
async function take_shadow_loan() {
  return { ok: false, status: 'cancel' };
}
function get_bond_state() {
  return { active: false, principal: 0, mature_day: 0, rate: 0, days_left: 0, expected_payout: 0 };
}
async function buy_magic_bond() {
  return { ok: false, status: 'cancel' };
}
function redeem_magic_bond_early() {
  return { ok: false };
}
async function invest_adventurer_party() {
  return { ok: false, status: 'cancel' };
}
async function collect_bad_debt() {
  return { ok: false, status: 'cancel' };
}
function get_insurance_state() {
  return { trap_insured: false, invasion_insured: false, atelier_insured: false };
}
function buy_insurance_policy() {
  return { ok: false, status: 'invalid' };
}

// —————————————————————— 打工花名册与一键续派自动机（2026-11-27） ——————————————————————

const PTJ_ROSTER_KEY_ENABLED = '打工·编入名册';
const PTJ_ROSTER_KEY_JOB = '打工·指定工种';
const PTJ_ROSTER_KEY_DAYS = '打工·指定天数';
const PTJ_VALID_DAYS = Object.freeze([1, 3, 7]);

/** 自动机策略位掩码（exflag:9024） */
const PTJ_POLICY_AUTO_DILIGENCE = 1;
const PTJ_POLICY_PROTECT_KEY_ROLES = 2;
const PTJ_POLICY_AUTO_RENEW = 4;
const PTJ_POLICY_INITIALIZED = 8;
const PTJ_POLICY_DEFAULT =
  PTJ_POLICY_AUTO_DILIGENCE | PTJ_POLICY_PROTECT_KEY_ROLES;

const PTJ_JOB_EXTRA_DESC = Object.freeze({
  400: '卖淫/拍摄经验',
  401: '斗技胜利经验',
  402: '歌唱/舞蹈经验',
  403: '料理经验',
  404: '调教会话经验',
  405: '战斗经验',
  406: '施虐快乐经验',
  407: '家政经验',
  408: '善恶值 +1/班',
  409: '知识道具最高7折',
});

function ptj_job_extra_desc(job) {
  return PTJ_JOB_EXTRA_DESC[job] || '';
}

function ptj_get_default_days() {
  const raw = Number(era_exflag.ptj_default_days || 0);
  return PTJ_VALID_DAYS.includes(raw) ? raw : 3;
}

function ptj_set_default_days(days) {
  const d = PTJ_VALID_DAYS.includes(Number(days)) ? Number(days) : 3;
  era_exflag.ptj_default_days = d;
  return d;
}

function ptj_get_policy() {
  const raw = Number(era_exflag.ptj_auto_policy || 0);
  if ((raw & PTJ_POLICY_INITIALIZED) === 0) {
    return PTJ_POLICY_DEFAULT;
  }
  return raw & 7;
}

function ptj_has_policy(bit) {
  return (ptj_get_policy() & bit) !== 0;
}

function ptj_toggle_policy(bit) {
  const cur = ptj_get_policy();
  const next = cur ^ (bit & 7);
  era_exflag.ptj_auto_policy = next | PTJ_POLICY_INITIALIZED;
  return next;
}

function ptj_roster_get(cid) {
  if (cid <= 0) return { enabled: false, job: 0, days: 0 };
  const enabled = (era.get(`portcflag:${cid}:${PTJ_ROSTER_KEY_ENABLED}`) || 0) !== 0;
  const rawJob = Number(era.get(`portcflag:${cid}:${PTJ_ROSTER_KEY_JOB}`) || 0);
  const job = PTJ_JOBS[rawJob] ? rawJob : 0;
  const rawDays = Number(era.get(`portcflag:${cid}:${PTJ_ROSTER_KEY_DAYS}`) || 0);
  const days = PTJ_VALID_DAYS.includes(rawDays) ? rawDays : 0;
  return { enabled, job, days };
}

function ptj_roster_set_enabled(cid, enabled) {
  if (cid <= 0) return false;
  const v = enabled ? 1 : 0;
  era.set(`portcflag:${cid}:${PTJ_ROSTER_KEY_ENABLED}`, v);
  return v === 1;
}

function ptj_roster_set_job(cid, job) {
  if (cid <= 0) return 0;
  const v = PTJ_JOBS[Number(job)] ? Number(job) : 0;
  era.set(`portcflag:${cid}:${PTJ_ROSTER_KEY_JOB}`, v);
  return v;
}

function ptj_roster_set_days(cid, days) {
  if (cid <= 0) return 0;
  const v = PTJ_VALID_DAYS.includes(Number(days)) ? Number(days) : 0;
  era.set(`portcflag:${cid}:${PTJ_ROSTER_KEY_DAYS}`, v);
  return v;
}

function ptj_job_allowed_for_chara(cid, job) {
  if (cid <= 0 || !PTJ_JOBS[job]) return false;
  if ((era.get(`cflag:${cid}:9343`) || 0) === 1) return false;
  if ((era.get(`talent:${cid}:376`) || 0) !== 0 && [402, 403, 405, 406, 408].includes(job)) {
    return false;
  }
  return true;
}

function ptj_best_job_for_chara(cid) {
  const max_lv = ptj_max_diligence(cid);
  let best_job = 0;
  let best_score = -1;
  for (const job of PTJ_JOB_LIST) {
    if (!ptj_job_allowed_for_chara(cid, job)) continue;
    const score = ptj_expected_income(cid, job, max_lv);
    if (score > best_score) {
      best_score = score;
      best_job = job;
    }
  }
  return best_job;
}

function ptj_effective_job(cid) {
  const roster = ptj_roster_get(cid);
  if (roster.job >= PTJ_SLOT_START && ptj_job_allowed_for_chara(cid, roster.job)) {
    return roster.job;
  }
  return ptj_best_job_for_chara(cid);
}

function ptj_effective_days(cid) {
  const roster = ptj_roster_get(cid);
  return roster.days > 0 ? roster.days : ptj_get_default_days();
}

/**
 * 返回角色在打工自动机中的确定状态：
 * 'working' | 'ineligible' | 'unassigned' | 'busy' | 'protected' | 'recovering' | 'ready'
 */
function ptj_automaton_status(cid) {
  if (cid <= 0) return 'ineligible';
  if (ptj_dispatch_state(cid).active) return 'working';
  if ((era.get(`cflag:${cid}:9343`) || 0) === 1) return 'ineligible';
  const roster = ptj_roster_get(cid);
  if (!roster.enabled) return 'unassigned';
  if ((era.get(`cflag:${cid}:1`) || 0) !== 0 || (era.get(`cflag:${cid}:9392`) || 0) > 0) {
    return 'busy';
  }
  const is_target = cid === era_flag.target || (era.get('flag:1') || 0) === cid;
  const is_assi = cid === era_flag.assi || (era.get('flag:2') || 0) === cid;
  if (ptj_has_policy(PTJ_POLICY_PROTECT_KEY_ROLES) && (is_target || is_assi)) {
    return 'protected';
  }
  const job = ptj_effective_job(cid);
  if (job < PTJ_SLOT_START) return 'ineligible';
  if (chara(cid).dungeon.体力 < PTJ_STAMINA_COST) return 'recovering';
  return 'ready';
}

/**
 * 一键续派全员（严格按已编入花名册 + 自动机状态执行）。
 */
async function ptj_batch_renew_roster() {
  const { chara_callname } = require('#/utils/callname-utils');
  const auto_diligence = ptj_has_policy(PTJ_POLICY_AUTO_DILIGENCE);
  const summary = {
    roster_total: 0,
    dispatched: 0,
    already_working: 0,
    recovering: 0,
    protected_skipped: 0,
    busy_skipped: 0,
    ineligible_skipped: 0,
    expected_total: 0,
    names: [],
  };
  for (const cid of era.getAddedCharacters()) {
    if (cid <= 0) continue;
    const roster = ptj_roster_get(cid);
    if (!roster.enabled) continue;
    summary.roster_total += 1;
    const st = ptj_automaton_status(cid);
    if (st === 'working') {
      summary.already_working += 1;
      continue;
    }
    if (st === 'recovering') {
      summary.recovering += 1;
      continue;
    }
    if (st === 'protected') {
      summary.protected_skipped += 1;
      continue;
    }
    if (st === 'busy') {
      summary.busy_skipped += 1;
      continue;
    }
    if (st !== 'ready') {
      summary.ineligible_skipped += 1;
      continue;
    }
    const job = ptj_effective_job(cid);
    const days = ptj_effective_days(cid);
    const max_lv = ptj_max_diligence(cid);
    const cur_lv = ptj_slot_value(cid, job);
    if (auto_diligence && cur_lv < max_lv) {
      ptj_set_slot(cid, job, max_lv);
    } else if (cur_lv <= 0) {
      ptj_set_slot(cid, job, Math.min(max_lv, 1));
    }
    const res = ptj_dispatch_start(cid, job, days);
    if (res.ok) {
      summary.dispatched += 1;
      const lv_used = ptj_slot_value(cid, job);
      summary.expected_total +=
        ptj_expected_income(cid, job, lv_used) * days * PTJ_SHIFTS_PER_DAY;
      summary.names.push(`${chara_callname(cid)}[${PTJ_JOBS[job]}·${days}天]`);
    }
  }
  if (summary.dispatched > 0) {
    await quest_report('ptj');
  }
  return summary;
}

/**
 * 批量导入在城空闲人员入打工花名册，并按王牌/最高收益自动配岗（不覆盖已编入人员的工种）。
 */
function ptj_auto_import_idle_roster() {
  const protect = ptj_has_policy(PTJ_POLICY_PROTECT_KEY_ROLES);
  let added = 0;
  for (const cid of era.getAddedCharacters()) {
    if (cid <= 0) continue;
    if ((era.get(`cflag:${cid}:9343`) || 0) === 1) continue;
    if ((era.get(`cflag:${cid}:1`) || 0) !== 0 && !ptj_dispatch_state(cid).active) continue;
    if ((era.get(`cflag:${cid}:9392`) || 0) > 0) continue;
    if (protect && (cid === era_flag.target || (era.get('flag:1') || 0) === cid || cid === era_flag.assi || (era.get('flag:2') || 0) === cid)) continue;
    const roster = ptj_roster_get(cid);
    if (roster.enabled) continue;
    const best_job = ptj_best_job_for_chara(cid);
    if (best_job < PTJ_SLOT_START) continue;
    ptj_roster_set_enabled(cid, true);
    if (roster.job === 0) {
      ptj_roster_set_job(cid, best_job);
    }
    added += 1;
  }
  return { added };
}

/**
 * 清空打工编制开关（保留各自曾选的工种以便重新启用）。
 */
function ptj_clear_roster() {
  let cleared = 0;
  for (const cid of era.getAddedCharacters()) {
    if (cid <= 0) continue;
    if (ptj_roster_get(cid).enabled) {
      ptj_roster_set_enabled(cid, false);
      cleared += 1;
    }
  }
  return { cleared };
}

/**
 * 召回全部正在外派打工的角色并就地结算。
 */
async function ptj_batch_recall_all() {
  const { chara_callname } = require('#/utils/callname-utils');
  let count = 0;
  let total_income = 0;
  const names = [];
  for (const cid of era.getAddedCharacters()) {
    if (cid <= 0) continue;
    if (!ptj_dispatch_state(cid).active) continue;
    const done = await ptj_dispatch_finish(cid, 'recall');
    count += 1;
    total_income += done.income || 0;
    names.push(`${chara_callname(cid)}(+${done.income}G)`);
  }
  return { count, total_income, names };
}

module.exports = {
  PTJ_ROSTER_KEY_ENABLED,
  PTJ_ROSTER_KEY_JOB,
  PTJ_ROSTER_KEY_DAYS,
  PTJ_VALID_DAYS,
  PTJ_POLICY_AUTO_DILIGENCE,
  PTJ_POLICY_PROTECT_KEY_ROLES,
  PTJ_POLICY_AUTO_RENEW,
  PTJ_POLICY_INITIALIZED,
  PTJ_POLICY_DEFAULT,
  ptj_job_extra_desc,
  ptj_get_default_days,
  ptj_set_default_days,
  ptj_get_policy,
  ptj_has_policy,
  ptj_toggle_policy,
  ptj_roster_get,
  ptj_roster_set_enabled,
  ptj_roster_set_job,
  ptj_roster_set_days,
  ptj_job_allowed_for_chara,
  ptj_best_job_for_chara,
  ptj_effective_job,
  ptj_effective_days,
  ptj_automaton_status,
  ptj_batch_renew_roster,
  ptj_auto_import_idle_roster,
  ptj_clear_roster,
  ptj_batch_recall_all,

  PTJ_KNOWLEDGE_ITEMS,
  max_shadow_loan,
  take_shadow_loan,
  get_bond_state,
  buy_magic_bond,
  redeem_magic_bond_early,
  invest_adventurer_party,
  collect_bad_debt,
  get_insurance_state,
  buy_insurance_policy,
  DEBT_DEADLINE_DAYS,
  LOAN_BASE,
  LOAN_PRESTIGE_RATE,
  LOAN_RATE,
  OVERDUE_RATE,
  PTJ_JOBS,
  PTJ_JOB_LIST,
  PTJ_JOB_RATE,
  PTJ_DISPATCH_MAX_DAYS,
  PTJ_SHIFTS_PER_DAY,
  PTJ_SLOT_END,
  PTJ_SLOT_START,
  PTJ_STAMINA_COST,
  available_loan_principal,
  build_chara_aptitude_map,
  deposit_money,
  interest,
  level_text,
  max_loan,
  ptj_aptitude_tag,
  ptj_base_income,
  ptj_discount_applies,
  ptj_dispatch_finish,
  ptj_dispatch_settle,
  ptj_dispatch_start,
  ptj_dispatch_start_shifts,
  ptj_dispatch_state,
  ptj_expected_income,
  ptj_job_aptitude,
  ptj_job_rate,
  ptj_knowledge_discount,
  ptj_label,
  ptj_mastery,
  ptj_mastery_factor,
  ptj_max_diligence,
  ptj_scan,
  ptj_set_slot,
  ptj_shift,
  ptj_slot_value,
  ptj_specialty_summary,
  repay_loan,
  take_loan,
  withdraw_money,
};
