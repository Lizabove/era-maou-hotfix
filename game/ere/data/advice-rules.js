/**
 * @file 露露姆「今日推荐」的规则表与台词。
 *
 * 轻量效用模型：每条规则给 0-100 分，取最高；分差小于 15 的算并列，
 * 按「日 + 时段」确定性轮换（不掷随机数，可复现、可静态审计）。
 *
 * 台词里 {pct} / {money} 会在渲染时替换。
 */

'use strict';

let _era = null;
function get_era() {
  if (_era === null) {
    try {
      _era = require('#/era-electron');
    } catch (_) {
      _era = false;
    }
  }
  return _era || null;
}

/** 已征服界域是否存在稳定度 < 40（exflag:9030 bit4..7 任一置位） */
function has_governor_turmoil(c) {
  if (typeof c.governorTurmoil === 'boolean') return c.governorTurmoil;
  const era = get_era();
  if (!era || typeof era.get !== 'function') return false;
  try {
    return ((era.get('exflag:9030') || 0) & 0xf0) !== 0;
  } catch (_) {
    return false;
  }
}

/** 双周满月窗口：(day_count + 1) % 14 === 13（满月前夜）或 0（满月当日） */
function is_full_moon_window(c) {
  if (typeof c.fullMoonWindow === 'boolean') return c.fullMoonWindow;
  const day = Number(c.day) || 0;
  const phase = (day + 1) % 14;
  return phase === 13 || phase === 0;
}

/** 地下城中是否存在周刷橙品传奇勇者（cflag:cid:1 === 2 && cflag:cid:9319 === 4） */
function has_weekly_orange_hero(c) {
  if (typeof c.hasWeeklyOrangeHero === 'boolean') return c.hasWeeklyOrangeHero;
  const era = get_era();
  if (!era || typeof era.get !== 'function' || typeof era.getAddedCharacters !== 'function') {
    return false;
  }
  try {
    const chars = era.getAddedCharacters() || [];
    for (const cid of chars) {
      if (cid === 0) continue;
      if ((era.get(`cflag:${cid}:1`) || 0) === 2 && (era.get(`cflag:${cid}:9319`) || 0) === 4) {
        return true;
      }
    }
  } catch (_) {
    return false;
  }
  return false;
}

/** 并列轮换的容许分差 */
const BAND = 15;
/** 分数达到这个值算「紧急」，直接压过一切（也跳过轮换） */
const URGENT = 90;
/**
 * 开局「先读调教典」的强化天数：
 * 前 5 天内只要还有章节没读，就把调教典顶到推荐位（迎击紧急除外——那是要输了）。
 */
const TUTORIAL_BOOST_DAYS = 5;

/**
 * 规则表。`score(ctx)` 返回 0-100；0 = 这条不适用。
 * `acc` 必须与主菜单的按钮号一致（见 page-main-menu.js 的 panel）。
 */
const RULES = [
  {
    id: 'intercept',
    acc: 104,
    name: '迎击',
    score: (c) => {
      if (c.heroMaxFloor >= 8) return 95;
      if (c.heroMaxFloor >= 7) return 92;
      return 0;
    },
  },
  {
    id: 'expedition_unlock',
    acc: 109,
    name: '向着世界之外',
    score: (c) => (c.humanRealmFallen && !c.expeditionIntroSeen ? 93 : 0),
  },
  {
    id: 'invasion',
    acc: 109,
    name: '侵略',
    score: (c) => {
      if (c.staminaRatio < 0.6) return 0;
      return Math.round(55 + (45 * (c.staminaRatio - 0.6)) / 0.4);
    },
  },
  {
    id: 'train',
    acc: 100,
    name: '调教',
    score: (c) => {
      if (!c.target) return 0;
      if (c.targetHpRatio < 0.3) return 0; // 她累了，先别折腾
      // 魔王气力不足时，调教绝顶可直接吸取淫气回充并超载至 150%，优先推荐调教回魔！
      if (c.staminaRatio <= 0.6) return 82;
      if (c.targetIsUnawakenedBoss) return 78;
      if (c.targetObedience < 5 || c.trainCount < 5) return 58;
      return 42;
    },
  },
  {
    id: 'rest',
    acc: 199,
    name: '休息',
    score: (c) => {
      let s = 0;
      if (c.staminaRatio <= 0.5) {
        // 若当前没有可调教对象或对象体力见底，则推荐休息
        const can_train_recharge = c.target && c.targetHpRatio >= 0.35;
        const base = can_train_recharge ? 55 : 75;
        s = Math.round(base + (25 * (0.5 - c.staminaRatio)) / 0.5);
      }
      if (c.target && c.targetHpRatio < 0.3) s += 20;
      return Math.min(s, 100);
    },
  },
  {
    id: 'quest',
    acc: 997,
    name: '悬赏',
    score: (c) => (c.money < 3000 ? 48 : 0),
  },
  {
    id: 'ability',
    acc: 105,
    name: '能力值提升',
    score: (c) => (c.juel > 0 ? 44 : 0),
  },
  {
    id: 'dungeon',
    acc: 102,
    name: '地下城',
    score: (c) => (c.emptyFloors > 0 && c.heroMaxFloor < 6 ? 38 : 0),
  },
  {
    id: 'coronate_ready',
    acc: 115,
    name: '万界加冕',
    score: (c) => (c.canCoronate ? 88 : 0),
  },
  {
    id: 'siege_unlock',
    acc: 107,
    name: '工程知识与攻城器械',
    score: (c) => (c.canUnlockSiege ? 86 : 0),
  },
  {
    id: 'governor_turmoil',
    acc: 109,
    name: '总督府动荡预警',
    score: (c) => (has_governor_turmoil(c) ? 91 : 0),
  },
  {
    id: 'weekly_orange_hero',
    acc: 104,
    name: '周刷橙卡来袭提醒',
    score: (c) => (has_weekly_orange_hero(c) ? 90 : 0),
  },
  {
    id: 'full_moon_preview',
    acc: 109,
    name: '双周满月预告',
    score: (c) => (is_full_moon_window(c) ? 85 : 0),
  },
  {
    id: 'tutorial',
    acc: 998,
    name: '魔王调教典',
    score: (c) => (c.tutorialUnread > 0 ? 30 : 0),
  },
];

/** 每条规则的台词（2 个变体，按种子取一个） */
const LINES = Object.freeze({
  intercept: [
    '★ 露露姆推荐：勇者已经摸到深层啦！快去 [104] 迎击 派贴身部下拦住她，别让她碰王座厅的大门❤',
    '★ 露露姆推荐：再放她往下走就到家门口了，点 [104] 迎击 派人把她生擒下来吧♪',
  ],
  expedition_unlock: [
    '★ 露露姆推荐：恭喜征服人间界❤ [109] 侵略 已为您敞开『向着世界之外』远征猎场的大门，快去看看吧♪',
    '★ 露露姆推荐：人间界已经臣服啦❤ 快点开 [109] 侵略，派受训部下挑战十阶梯『向着世界之外』吧♪',
  ],
  invasion: [
    '★ 露露姆推荐：气力充盈到{pct}%啦❤ 趁现在去 [109] 侵略 出兵征伐，把强敌抓回魔城吧♪',
    '★ 露露姆推荐：魔力正旺呢（{pct}%），快点开 [109] 侵略 推进前线征伐，让露露姆看看您的威风❤',
  ],
  rest: [
    '★ 露露姆推荐：气力只剩{pct}%啦……先点 [199] 休息 歇个半天，还能攒下发税日的税收加成哦❤',
    '★ 露露姆推荐：她累得快喘不上气啦，您也该歇歇，点 [199] 休息 让露露姆给您捏捏肩吧♪',
  ],
  train: [
    '★ 露露姆推荐：去 [100] 调教 疼爱她吧❤ 先涂【润滑液】再温柔爱抚能压低反感，高潮还能为您超载回充150%气力♪',
    '★ 露露姆推荐：去 [100] 调教 把她揉软弄湿、吸满超载魔力，或是去 [115] 审讯室 攻心破防，随时都能率军出征啦❤',
  ],
  quest: [
    '★ 露露姆推荐：账上只剩{money}点了……去 [997] 悬赏 挑单差事做完，当场就有赏金和炼金素材咯♪',
    '★ 露露姆推荐：缺钱或缺炼金灵材的话，去 [997] 悬赏 接张单子吧，露露姆帮您算过，报酬超丰厚❤',
  ],
  ability: [
    '★ 露露姆推荐：攒下的宝珠都堆成小山啦，去 [105] 能力值提升 升升顺从和敏感度，还能直接提升她的出战战力哦❤',
    '★ 露露姆推荐：宝珠不用会发霉的，点 [105] 能力值提升 把她们调教成又乖巧又能打的王牌战姬吧♪',
  ],
  dungeon: [
    '★ 露露姆推荐：地下城还有空着的楼层呢，去 [102] 地下城 盖座商店街或黄金赌场，勇者来了正好搜刮她的盘缠♪',
    '★ 露露姆推荐：趁着还没强敌摸进来，去 [102] 地下城 把空楼层的设施和陷阱布置一下吧❤',
  ],
  coronate_ready: [
    '★ 露露姆推荐：四界与四要塞已尽数臣服❤ 快去 [115] 王座厅 举行『万界加冕盛典』，无需苦等第100天即可加冕通关并保存98号周目档哦♪',
    '★ 露露姆推荐：万界霸业已成❤ 随时可以点开 [115] 王座厅 鸣响终局加冕钟声，全后宫都在城头等您检阅呢♪',
  ],
  siege_unlock: [
    '★ 露露姆推荐：金库已有{money}点啦❤ 快去 [107] 购物 买下【工程知识】，就能开启 [996] 攻城器械 制造冲车与破界弩横扫高阶界域咯♪',
    '★ 露露姆推荐：金币充裕（{money} G）！去 [107] 购物 进陷阱店或攻城店购入57号【工程知识】（菲娅研究与克拉拉账本还能打折），解锁重型攻城器械吧❤',
  ],
  governor_turmoil: [
    '★ 露露姆推荐：已征服界域稳定度跌破40啦！快去 [109] 侵略 → [7] 四界总督府 任免总督或宣抚，免得前线侵攻吃-25%惩罚♪',
    '★ 露露姆推荐：四界总督府传回动荡急报！速往 [109] 侵略 → [7] 四界总督府 稳住辖区，别让出征战力白吃-25%减成❤',
  ],
  weekly_orange_hero: [
    '★ 露露姆推荐：地下城刷出橙品传奇勇者啦！快去 [104] 迎击 拦截生擒，抓回来调教至爱慕/淫乱就能直接追平魔王等级❤',
    '★ 露露姆推荐：稀世橙卡勇者正闯迷宫呢！赶紧点 [104] 迎击 把她活捉回城，调教至爱慕或淫乱即刻追平您的等级♪',
  ],
  full_moon_preview: [
    '★ 露露姆推荐：双周满月攻坚窗到啦！夜裔（人狼/吸血鬼×1.50）与兽血（兽耳/魔兽×1.25）主力快出征，法系淫乱记得留城吃安息日宝珠♪',
    '★ 露露姆推荐：满月将临，人狼/吸血鬼×1.50与兽耳/魔兽×1.25迎来爆发期！快点 [109] 侵略，法系淫乱留城还能拿安息日宝珠❤',
  ],
  tutorial: [
    '★ 露露姆推荐：枕边账本还有几章没读呢，去 [998] 翻两页，读完露露姆还给您发零花钱哦❤',
    '★ 露露姆推荐：有拿不准的地方就去 [998] 翻翻露露姆写的《魔王调教典》吧♪',
  ],
});

function fill(line, ctx) {
  return line
    .replace(/\{pct\}/gu, String(Math.round(ctx.staminaRatio * 100)))
    .replace(/\{money\}/gu, String(ctx.money));
}

module.exports = { BAND, LINES, RULES, TUTORIAL_BOOST_DAYS, URGENT, fill };
