/**
 * @file 引导式主线（0.5.0 需求 6）：玛奥被扔进牢里之后，露露姆一路把玩家牵到三大核心系统。
 *
 * == 设计口径（双层剥离 + 双 UI 兼容）==
 *   · 露露姆台词（lines）：100% 戏内人设，不出现 [编号]、按钮、图标、系统窗、方位排布，也不提前剧透中后期界域。
 *   · 系统指引（hint）：独立淡灰小字行，使用新旧双版 UI 均成立的纯中文入口名与语义词（「星标高亮入口」「半日耗时标记」）。
 *   · 奖励合计 15000（= 原开局资金），十段顺序与位图、存档兼容字段均保持原样。
 *
 * == 存储 ==
 *   `flag:580` 进度（0=未开始，n=n 段已播完）
 *   `flag:581` 作业完成位（见 `BIT`）
 *   `flag:582` 当前高亮入口号（0=无；据点入口据此高亮）
 */
const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { register_handler } = require('#/system/event-bus-lite');
const { log_caught_error } = require('#/utils/safe-catch');

const STEP_FLAG = 580;
const DONE_FLAG = 581;
const TARGET_FLAG = 582;

/** 引导屏上「继续」按钮的号（避开 0-99 的购买段与 900+ 的页面号） */
const GUIDE_ACC = 994;

/** 老手一键跳过引导与读典的按钮号 */
const GUIDE_SKIP_ACC = 993;

/**
 * 老手模式：一键跳过新手引导与 15 章《魔王调教典》，直接发放剩余全部安家费（15,000G）与读典零花钱（7,500G），并静默首访提示。
 * @returns {{guide_gold: number, tuto_gold: number, total: number}}
 */
function skip_all_guide() {
  const era_exflag = require('#/era-utils/era-exflag');
  const { CHAPTERS } = require('#/data/help-topic-catalog');
  const ch_count = Array.isArray(CHAPTERS) && CHAPTERS.length > 0 ? CHAPTERS.length : 15;
  const full_tuto_mask = (1 << ch_count) - 1;
  const cur_step = step();
  let guide_gold = 0;
  for (let i = cur_step; i < STEPS.length; i += 1) {
    guide_gold += STEPS[i].reward || 0;
  }
  const tuto_mask = era.get('flag:506') || 0;
  let unread_ch = 0;
  for (let ch = 0; ch < ch_count; ch += 1) {
    if (((tuto_mask >> ch) & 1) === 0) unread_ch += 1;
  }
  const tuto_gold = unread_ch * 500;
  const total = guide_gold + tuto_gold;

  try {
    era_flag.money = (era_flag.money || 0) + total;
    era_exflag.legit_money = (era_exflag.legit_money || 0) + total;
  } catch (_) {
    log_caught_error('system/guide-main:skip_all_guide', _);
  }

  era.set(`flag:${STEP_FLAG}`, STEPS.length);
  era.set(`flag:${DONE_FLAG}`, 0xff);
  era.set(`flag:${TARGET_FLAG}`, 0);
  era.set('flag:506', full_tuto_mask);
  // 标记已一键跳过（让悬赏板不再强塞 0 号首单「初次调教」，但保留 flag:510=0 不占用完成次数）
  era.set('flag:583', 1);
  // 跳过引导后立即按完整三槽重抽悬赏告示（避免开局 flag:500 残留值导致只剩 1 槽）
  try {
    const { draw_board, graduated } = require('#/system/quest-bus');
    if (!graduated() && !(era.get('flag:503') || 0)) {
      draw_board();
    }
  } catch (_) {
    log_caught_error('system/guide-main:skip_all_guide', _);
  }
  // 按 ENTRIES 位定义批量置位 global:first_visit_mask，静默所有界面首访提示
  try {
    const { mark_all_seen } = require('#/system/first-visit');
    mark_all_seen();
  } catch (_) {
    log_caught_error('system/guide-main:skip_all_guide', _);
  }

  return { guide_gold, tuto_gold, total };
}

/** 作业位（一位一件事，按需合并） */
const BIT = {
  INFO: 1, // 看过信息类界面（角色详情 / 物品 / 地城概况）
  TRAIN: 2, // 完成过一回合调教
  REST: 4, // 休息过一次
  DUNGEON: 8, // 打开过地城概况
  INVASION: 16, // 打开过侵略页
  QUEST: 32, // 打开过悬赏板
  GROW: 64, // 打开过能力值提升
  QUEST_TAKE: 128, // 在悬赏板上真的接下一单
};

/**
 * 十段引导：lines 为露露姆戏内台词，hint 为独立系统指引条（双版 UI 通用）。
 * 奖励合计 15000（= 原开局资金）。
 */
const STEPS = [
  {
    wait: 0,
    reward: 500,
    target: 0,
    stage: '（露露姆扶着门框，肩膀还在轻轻起伏。）',
    lines: [
      '「呼……呼……魔王大人！您终于醒来了！我在上头等了好多好多年，听见地牢这边有动静才跑下来的。」',
      '「我叫露露姆，虽然按恶魔的岁数已经四百九十八岁了，但一直守着这座您已经不在的空城没出过门……寝室的床铺我每天都会帮您晒软乎，红茶也温在炉子上，就盼着您醒来♪」',
      '「您被封印之后，只留下我跟这座空荡荡的九层地下城……」',
      '「我们如果想东山再起需要牢牢记住这几件事呀：去调教俘虏吸取精气，顺便把她们练成能打的部下；建设好地下城设施、布置陷阱抓捕来犯的勇者，发兵打下四界获得更多奴隶并突破实力♪」',
      '「您需要知道的事，我都记在这本《魔王调教典》里了。我已经给 能力显示页签 标上一颗 ★，您先点进去看看玛奥和露露姆的情况吧♪」',
    ],
    hint: '指引：前往「能力显示」查看玛奥与露露姆的档案（查看信息不消耗时段，星标高亮入口即当前推荐目标）。',
  },
  {
    wait: BIT.INFO,
    reward: 1000,
    target: 101,
    lines: [
      '「欢迎回来，魔王大人♪ 都看清楚了吧？地牢里那姑娘现在戒心还重，顺从和各处感觉都还是白纸一张呢。」',
      '「教您一招一眼辨认猎物成色的小秘密：名册里勇者的名字会泛出白、蓝、紫、橙四种光彩——蓝色容易调教陷落，紫色是天生战斗精锐，罕见的橙色则是又强又容易臣服的稀世宝贝！」',
      '「至于露露姆虽然把床笫知识背得滚瓜烂熟，可自己其实还是没被碰过的处女之身……拿我当助手还是直接试手都任凭您❤ 不过进屋之前，先去领份差事赚点赏钱吧。」',
    ],
    hint: '指引：下一步前往「悬赏」查看霸业主线与议会差事。',
  },
  {
    wait: 0,
    reward: 1500,
    target: 997,
    lines: [
      '「进调教室之前，先陪露露姆跑一趟告示板♪ 上头挂着魔城的霸业进程，底下则是议会发来的日常差事。」',
      '「我已经托熟人打过招呼，头一张差事就是『初次调教』，只要陪女孩子玩上一次就算做成，赏金和灵材会自动送进您的金库❤」',
      '「先去把这张首单接下来，咱们马上就能进调教室啦！」',
    ],
    hint: '指引：进入星标高亮的「悬赏」，接下第一张差事「初次调教」后返回。',
  },
  {
    wait: BIT.QUEST_TAKE,
    reward: 1000,
    target: 997,
    lines: [
      '「差事接得漂亮♪ 那张『初次调教』不用专门回来交，只要真进屋调教完一回合退出来，赏钱就会直接入账。」',
      '「顺带跟您说清城里的作息规矩：每天只有上午和下午两个时段，只有进屋调教、出兵侵略、处理内殿大事和回房休息会耗掉半天；逛铺子、查账本、排班布防这些琐事全都不耽误时辰！」',
      '「另外城里每个人都没办法分身呀，派去守塔、打工或采矿的姑娘就没法同时兼着别处差事啦♪ 走吧，进去陪玛奥玩上一回合，露露姆在门外候着您❤」',
    ],
    hint: '指引：前往「调教」完成一回合调教（带半日耗时标记的行动执行后会推进半天时段）。',
  },
  {
    wait: BIT.TRAIN,
    reward: 1500,
    target: 100,
    lines: [
      '「辛苦啦，魔王大人❤ 初次调教的手感和首单赏钱都收到了吧？刚才在屋里，您应该也体会到咱们魔族的天赋了。」',
      '「女孩子每次在调教室绝顶高潮时，生命精气都会被您吸进来，一次就能回补一百五到两百五点气力，还能把气力蓄到超载状态，同场满三次绝顶更能凝结珍贵的淫魔精粹❤」',
      '「刚攒下来的宝珠可别放着呀！在魔界里向来是『调教越深、上阵越猛』，把顺从、欲望、侍奉和敏感度提上去，不光能解锁更羞人的高阶动作，她上阵作战的本事也会成倍往上涨哦♪」',
    ],
    hint: '指引：前往「能力值提升」（不消耗时段），可用一键加点快速消耗宝珠。',
  },
  {
    wait: BIT.GROW,
    reward: 1500,
    target: 105,
    lines: [
      '「加完之后看着踏实多了吧♪ 等以后把抓来的硬骨头训到爱慕或者淫乱、再点亮专属觉醒，出门征战简直像切菜一样轻松。」',
      '「刚才上午调教吸饱了超载气力，第一天的下午正好精神抖擞出门打仗！不过带兵出征前，先巡一眼家里的九层迷宫最安稳，免得前脚出门后脚被勇者拆了家底。」',
      '「顺道还能瞧瞧地下的炼金工坊，这趟巡视不耽误时辰，咱们看一眼就出发♪」',
    ],
    hint: '指引：前往「地下城」巡查九层布防，可在其中进入「炼金工坊与采集园」（不消耗时段）。',
  },
  {
    wait: BIT.DUNGEON,
    reward: 2000,
    target: 102,
    lines: [
      '「九层地下城看过心里就有数啦♪ 前几层适合摆上商店街、赌场和魅魔温泉，再立一条放行教条让勇者进来逛街消费，等她兜里盘缠全漏光了，再到深层拿陷阱和主力关门抓人♪」',
      '「里头的炼金工坊与采集园也很省事，温室和矿脉每天都会自己产素材，派几位闲着的新战俘去当苦力，大釜就能每天多炼出不少药水和装备❤」',
      '「眼下正是第一天下午，气力充沛得很，趁热率兵去外头人间界打响第一战吧♪」',
    ],
    hint: '指引：前往「侵略」选择人间界出征一次（确认出兵后消耗半日时段）。',
  },
  {
    wait: BIT.INVASION,
    reward: 2000,
    target: 109,
    lines: [
      '「首战顺利回来啰♪ 顺带提一嘴最重要的成长规矩：咱们刚醒来，力量还受往昔的残余封印压着，眼下魔王和部下上限只有三十五级和三十级，但多打出来的经验全都稳稳当当地存着呢。」',
      '「每当您攻破敌境的关键关隘或彻底平定一方领土，封印就会节节解开，当场还会降下全军升阶犒赏，让大伙直升并补满状态❤ 先把眼下的人间界打下来，后面还有更广阔的疆域等着您！」',
      '「忙完这上午调教、下午出征，现在正好回房喘口气吧！歇上一回既能让全城自然回满体气，下一次发税日的最终进项还能多加半成哦♪」',
    ],
    hint: '指引：前往「休息」结束今天并触发换日结算（消耗半日时段）。',
  },
  {
    wait: BIT.REST,
    reward: 2000,
    target: 199,
    lines: [
      '「睡得舒服么，魔王大人？每天走完上午和下午这两个时段，像这样稳稳进一次换日，勇者闯塔迎击、工坊产出、姑娘们的日常互动还有悬赏账本就会一并算清。」',
      '「以后每天收尾时，露露姆还会顺手给您报出一张简明的魔城损益总账，让您金库进了多少银子、抓了几个新人、战线推到哪儿全都一目了然♪」',
    ],
    hint: '指引：收下本段安家费后进入最后一节说明。',
  },
  {
    wait: 0,
    reward: 2000,
    target: 0,
    lines: [
      '「好啦，一万五千点的开局安家费已经一分不差全进您口袋啰❤ 平时多出的闲钱可以去道具商店逛逛器具和陷阱，也可以去宝物库清点战俘行囊与精粹。」',
      '「等哪天您彻底平定外患、立稳万界霸业，随时都能在审讯/内殿举行加冕盛典，不用干等到第一百天♪」',
      '「要是一时忘了哪条细节，随时翻开《魔王调教典》，十五章每章还能白拿五百点呢。那么接下来，是要去工坊排班、去商店买件玩具，还是把露露姆拉进房里伺候呀？全听您吩咐哦❤」',
    ],
    hint: '指引：新手引导已完成。随时可查阅「调教典」领取各章津贴，所有操作详情均可在对应入口悬停查看。',
  },
];

/** @returns {number} 当前进度（已播完的段数） */
function step() {
  return era.get(`flag:${STEP_FLAG}`) || 0;
}

/** @returns {number} 作业完成位 */
function done_bits() {
  return era.get(`flag:${DONE_FLAG}`) || 0;
}

/**
 * 记一次作业。
 * @param {number} bit 见 BIT
 */
function note(bit) {
  try {
    era.set(`flag:${DONE_FLAG}`, done_bits() | bit);
  } catch (_) {
    /* 增益层 */
    log_caught_error('system/guide-main:note', _);
  }
}

/** @returns {number} 当前该高亮的入口号（0 = 不高亮） */
function target_acc() {
  const i = step();
  return i < STEPS.length ? STEPS[i].target || 0 : 0;
}

/**
 * 当前有没有「该播的一段」。show_shop 用它决定这一屏画引导还是画主菜单。
 * @returns {object|null} 段落对象（含 lines / hint / reward）或 null
 */
function pending() {
  const i = step();
  if (i >= STEPS.length) return null;
  const st = STEPS[i];
  if (st.wait !== 0 && (done_bits() & st.wait) === 0) {
    if (st.wait === BIT.QUEST_TAKE && beginner_quest_done()) return st;
    return null;
  }
  if (i === 0) {
    const carry_mode = era.get('cflag:0:9398') || 0;
    const verb = carry_mode === 1 ? '抱进地牢' : carry_mode === 2 ? '拖进地牢' : '带进地牢';
    return Object.assign({}, st, {
      lines: st.lines.map((l) =>
        l.includes('带进地牢')
          ? l.replace('带进地牢', verb)
          : carry_mode === 1 || carry_mode === 2
            ? l.replace('看看玛奥', `看看被您${verb}的玛奥`)
            : l,
      ),
    });
  }
  return st;
}

/**
 * 玩家在引导屏按了「继续」：发钱、推进一段、更新高亮。
 * @returns {boolean} 是否推进了
 */
function consume() {
  const i = step();
  const st = pending();
  if (!st) return false;
  try {
    era_flag.money = (era_flag.money || 0) + st.reward;
  } catch (_) {
    /* 钱写不进去也要往下走 */
    log_caught_error('system/guide-main:consume', _);
  }
  era.set(`flag:${STEP_FLAG}`, i + 1);
  era.set(`flag:${TARGET_FLAG}`, target_acc());
  return true;
}

/** 兼容旧调用点：没有嵌套输入了，这里只报告有没有待播的段 */
async function tick() {
  return false;
}

/**
 * 从主菜单入口号推一次作业位（不发钱、只记账）。
 * @param {number} acc 主菜单入口号
 */
function note_by_acc(acc) {
  if (acc === 101 || acc === 500 || acc === 504) note(BIT.INFO);
  else if (acc === 100) note(0); // 调教入口本身不算作业（要真做一回合）
  else if (acc === 199) note(BIT.REST);
  else if (acc === 102 || acc === 505) note(BIT.DUNGEON);
  else if (acc === 109) note(BIT.INVASION);
  else if (acc === 997) note(BIT.QUEST);
  else if (acc === 105) note(BIT.GROW);
}

/**
 * 安全版 tick：任何异常都吞掉。
 * @returns {Promise<boolean>}
 */
async function safe_tick() {
  try {
    return await tick();
  } catch (_) {
    return false;
  }
}

/**
 * 旧档段号迁移（调用点在 `event/event-load.js`）。
 * @returns {boolean} 这次是否真的迁移了
 */
function migrate_legacy_load() {
  let migrated = false;
  try {
    const i = era.get(`flag:${STEP_FLAG}`) || 0;
    const bits = era.get(`flag:${DONE_FLAG}`) || 0;

    if (beginner_quest_done() && (bits & BIT.QUEST_TAKE) === 0) {
      era.set(`flag:${DONE_FLAG}`, bits | BIT.QUEST_TAKE);
      if (i === 2) {
        era.set(`flag:${STEP_FLAG}`, 3);
      }
      migrated = true;
    }

    const i2 = era.get(`flag:${STEP_FLAG}`) || 0;
    const bits2 = era.get(`flag:${DONE_FLAG}`) || 0;
    if (i2 >= 3 && (bits2 & BIT.QUEST_TAKE) === 0) {
      era.set(`flag:${DONE_FLAG}`, bits2 | BIT.QUEST_TAKE);
      era.set(`flag:${STEP_FLAG}`, i2 + 1);
      migrated = true;
    }
  } catch (_) {
    log_caught_error('system/guide-main:migrate_legacy_load', _);
  }
  return migrated;
}

/**
 * 首单「初次调教」（quest-catalog 的 0 号，max=1）是否已经做过。
 * @returns {boolean}
 */
function beginner_quest_done() {
  try {
    return (era.get('flag:510') || 0) > 0;
  } catch (_) {
    return false;
  }
}

module.exports = {
  BIT, STEPS, _STEPS: STEPS, STEP_FLAG, DONE_FLAG, TARGET_FLAG,
  step, note, note_by_acc, tick, safe_tick, target_acc, pending, consume,
  migrate_legacy_load, beginner_quest_done,
  GUIDE_ACC,
  GUIDE_SKIP_ACC,
  skip_all_guide,
};

register_handler('guide:note_key', (key) => {
  if (BIT[key]) note(BIT[key]);
});
