/**
 * @file 魔界诱饵与定向通缉令系统（魔界诱饵 · 定向捕获令扩展，v0.6.3 严苛成本与半日回合版）。
 *
 * 挂载入口：
 *   1. `ere/page/page-invasion.js` 的 `start_campaign` 与 `post_conquest_menu` 菜单按钮 `[88]`；
 *   2. `ere/chara/chara-make.js` 的 `chara_make` 尾段（新生成非后代随机勇者时自动应用诱饵设定并扣减生效次数）。
 *
 * 存档存储槽位（借用角色 0 魔王自身的 CFLAG 空闲高段 9300..9308，随存档自动持久化且无需修改静态表）：
 *   - cflag:0:9300 = 剩余生效人数（0 = 未激活，>0 = 剩余定向生成次数）
 *   - cflag:0:9301 = 目标种族（0 = 不限，100 = 人类，其余对应 TALENT:314 种族码 1..11）
 *   - cflag:0:9302 = 出身倾向组（0 = 不限，1 = 王室高门，2 = 圣洁教会，3 = 魔导学院，4 = 歌姬舞娘，5 = 侍女熟女）
 *   - cflag:0:9303 = 指定发色（0 = 不限，1..20 对应 TALENT:300）
 *   - cflag:0:9304 = 指定瞳色（0 = 不限，1..16 对应 TALENT:306）
 *   - cflag:0:9305 = 指定发型（0 = 不限，1..20 对应 TALENT:304）
 *   - cflag:0:9306 = 身材与胸围偏好（0 = 不限，1 = 娇小贫乳，2 = 标准美乳，3 = 丰满巨乳，4 = 极品爆乳）
 *   - cflag:0:9307 = 纯洁与弱点筛选（0 = 不限，1 = 必为纯洁未婚，2 = 高傲刚强系，3 = 温柔顺从系，4 = 必带债务/软肋）
 *   - cflag:0:9308 = 重金通缉加成标记（1 = 来袭勇者初始携带资金翻倍）
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { change_screen } = require('#/page/components/screen-change');
const { get_look_info } = require('#/chara/look-info');
const { char_body_generate_wapped, race_age_generate } = require('#/chara/chara-body');
const { chara_callname } = require('#/utils/callname-utils');
const { resolve_talent_conflicts } = require('#/chara/chara-make-inherit');
const {
  get_free_random_hero_slots,
  get_random_hero_pool_cap,
  is_random_hero_slot,
  is_special_hero_occupant,
} = require('#/chara/chara-category');
const { log_caught_error } = require('#/utils/safe-catch');

const SLOT_CHARGES = 9300;
const SLOT_RACE = 9301;
const SLOT_ORIGIN_GROUP = 9302;
const SLOT_HAIR_COLOR = 9303;
const SLOT_EYE_COLOR = 9304;
const SLOT_HAIR_STYLE = 9305;
const SLOT_BODY_BUST = 9306;
const SLOT_TRAIT_MODE = 9307;
const SLOT_RICH_BONUS = 9308;

const FILTER_SLOTS = [
  SLOT_RACE,
  SLOT_ORIGIN_GROUP,
  SLOT_HAIR_COLOR,
  SLOT_EYE_COLOR,
  SLOT_HAIR_STYLE,
  SLOT_BODY_BUST,
  SLOT_TRAIT_MODE,
];

const default_rand = (n) => Math.floor(Math.random() * n);

function get_cfg(slot) {
  return era.get(`cflag:0:${slot}`) || 0;
}

function set_cfg(slot, val) {
  era.set(`cflag:0:${slot}`, val);
}

function count_locked_filters() {
  return FILTER_SLOTS.filter((s) => get_cfg(s) !== 0).length;
}

const RACE_OPTIONS = [
  { code: 0, label: '不限（随缘）' },
  { code: 100, label: '人类', race_val: 0 },
  { code: 1, label: '精灵', race_val: 1 },
  { code: 7, label: '暗精灵', race_val: 7 },
  { code: 5, label: '龙族', race_val: 5 },
  { code: 6, label: '天使', race_val: 6 },
  { code: 8, label: '堕天使', race_val: 8 },
  { code: 3, label: '吸血鬼', race_val: 3 },
  { code: 2, label: '狼人', race_val: 2 },
  { code: 4, label: '无头骑士', race_val: 4 },
  { code: 10, label: '霍比特人', race_val: 10 },
  { code: 11, label: '矮人', race_val: 11 },
];

const ORIGIN_GROUPS = [
  {
    code: 0,
    label: '不限（随机出身）',
    jobs: [],
    reasons: [],
  },
  {
    code: 1,
    label: '王室贵胄/高门千金（贵族/没落贵族千金/王宫禁卫见习/歌剧首席/船长独女）',
    jobs: [8, 22, 25, 49, 53, 56, 59],
    reasons: [7, 8, 9, 21, 30, 31, 44, 52, 59],
  },
  {
    code: 2,
    label: '圣洁教会/戒律骑士（圣女/修女/巫女/巡礼圣武士/审判局密探/修道院歌女）',
    jobs: [2, 11, 12, 28, 29, 31, 42, 51, 55],
    reasons: [1, 3, 4, 10, 16, 17, 25, 33, 43, 54],
  },
  {
    code: 3,
    label: '魔导学院/知性才女（魔导学院优等生/炼金学徒/高塔抄写员/古语学者/龙裔术士）',
    jobs: [1, 13, 14, 23, 27, 35, 37, 44, 46, 58],
    reasons: [5, 15, 19, 27, 28, 34, 39, 42, 47, 55],
  },
  {
    code: 4,
    label: '舞台歌姬/欢场丽人（吟游诗人/酒馆看板娘/王立首席舞娘/占星舞女/黑市鉴宝师）',
    jobs: [5, 26, 32, 43, 47, 52, 56, 60],
    reasons: [2, 11, 12, 22, 29, 41, 49, 53, 56],
  },
  {
    code: 5,
    label: '温婉侍女/边境历战（破产抵债女仆/替兄从军少女/主妇/迷雾巡林客/德鲁伊守林人）',
    jobs: [16, 18, 21, 24, 33, 34, 36, 39],
    reasons: [6, 7, 14, 21, 24, 26, 32, 33, 45],
  },
];

const HAIR_COLOR_LABELS = {
  0: '不限',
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

const EYE_COLOR_LABELS = {
  0: '不限',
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

const HAIR_STYLE_LABELS = {
  0: '不限',
  1: '自然散落',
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
  13: '姬发式（齐刘海）',
  14: '双麻花辫',
  15: '单丸子头',
  16: '双团子头',
  17: '狼尾短发',
  18: '优雅盘发',
  19: '公主半扎发',
  20: '遮眼斜长发',
};

const BODY_BUST_LABELS = {
  0: '不限',
  1: '纤细娇小/贫乳萝莉',
  2: '标准匀称/美乳少女',
  3: '丰满诱人/巨乳御姐',
  4: '极品肉感/爆乳尤物',
};

const TRAIT_MODE_LABELS = {
  0: '不限',
  1: '纯洁无瑕（必为未婚清白之身）',
  2: '高傲刚强系（高贵/自信/冷静，适合挫败征服）',
  3: '温柔顺从系（慈爱/怯懦/庇护者，容易软化）',
  4: '身负软肋系（必带债务或替友背锅，极易审讯拿捏）',
};

/**
 * 返回主菜单/侵攻菜单按钮上简短的诱饵状态提示串。
 * @returns {string}
 */
function bait_status_badge() {
  const charges = get_cfg(SLOT_CHARGES);
  if (charges <= 0) {
    return '未布置';
  }
  const origin = ORIGIN_GROUPS.find((g) => g.code === get_cfg(SLOT_ORIGIN_GROUP)) || ORIGIN_GROUPS[0];
  const short_origin = origin.code === 0 ? '任意出身' : origin.label.split('（')[0];
  return `生效中：余${charges}人|${short_origin}`;
}

/**
 * 在 chara_make 生成非后代随机勇者后调用：若诱饵生效，则按玩家定制的靶向覆写角色特征并扣减 1 次。
 * @param {number} cid 角色 ID
 * @param {(n: number) => number} [rand] 随机源
 * @param {boolean} [force=false] 是否强制应用（即使剩余次数为 0 也应用一次，用于菜单 [12] 立即引诱）
 */
function apply_bait_to_chara(cid, rand = default_rand, force = false) {
  const charges = get_cfg(SLOT_CHARGES);
  if (!force && charges <= 0) {
    return;
  }
  // 仅对普通勇者生成生效；同一模板内的特殊角色按来源排除。
  if (!is_random_hero_slot(cid) || is_special_hero_occupant(cid) || era.get(`ex_talent:${cid}:2`)) {
    return;
  }

  const race_cfg = get_cfg(SLOT_RACE);
  const origin_cfg = get_cfg(SLOT_ORIGIN_GROUP);
  const hair_color = get_cfg(SLOT_HAIR_COLOR);
  const eye_color = get_cfg(SLOT_EYE_COLOR);
  const hair_style = get_cfg(SLOT_HAIR_STYLE);
  const body_bust = get_cfg(SLOT_BODY_BUST);
  const trait_mode = get_cfg(SLOT_TRAIT_MODE);
  const rich_bonus = get_cfg(SLOT_RICH_BONUS);

  // 1. 种族锁定
  if (race_cfg !== 0) {
    const target_race = race_cfg === 100 ? 0 : race_cfg;
    era.set(`talent:${cid}:314`, target_race);
    era.set(`talent:${cid}:321`, target_race);
    const hAge = era.get(`cflag:${cid}:451`) || 0;
    if (hAge > 0) {
      era.set(`cflag:${cid}:452`, race_age_generate(hAge, target_race, rand));
    }
    if (target_race === 2) era.set(`talent:${cid}:124`, 1); // 狼人动物耳
    if (target_race === 5) era.set(`talent:${cid}:264`, 1); // 龙族角
  }

  // 2. 出身与契机锁定
  if (origin_cfg > 0) {
    const group = ORIGIN_GROUPS.find((g) => g.code === origin_cfg);
    if (group && group.jobs.length > 0) {
      const is_pure = (era.get(`talent:${cid}:0`) || 0) === 1 || trait_mode === 1;
      const jobs_pool = is_pure
        ? group.jobs.filter((j) => j !== 5 && j !== 21)
        : group.jobs;
      const pool = jobs_pool.length > 0 ? jobs_pool : group.jobs;
      const picked_job = pool[rand(pool.length)];
      era.set(`talent:${cid}:315`, picked_job);
      if (group.reasons.length > 0) {
        era.set(`talent:${cid}:316`, group.reasons[rand(group.reasons.length)]);
      }
      // 同步出身配套的信仰、技能或适度随身资金（避免套利倒赚）
      if ([2, 11, 12, 23, 27, 32].includes(picked_job)) {
        era.set(`cflag:${cid}:152`, 80 + rand(21));
        era.set(`talent:${cid}:242`, 1); // 法术
      }
      if ([8, 22, 33].includes(picked_job)) {
        era.set(`cflag:${cid}:580`, (era.get(`cflag:${cid}:580`) || 0) + 600);
      }
      if ([24, 37].includes(picked_job)) {
        era.set(`talent:${cid}:242`, 1);
      }
      if ([29, 25].includes(picked_job)) {
        era.add(`exp:${cid}:71`, 15);
        era.add(`exp:${cid}:72`, 15);
      }
    }
  }

  // 3. 发色锁定
  if (hair_color >= 1 && hair_color <= 20) {
    era.set(`talent:${cid}:300`, hair_color);
  }

  // 4. 瞳色锁定
  if (eye_color >= 1 && eye_color <= 16) {
    era.set(`talent:${cid}:306`, eye_color);
  }

  // 5. 发型锁定
  if (hair_style >= 1 && hair_style <= 20) {
    era.set(`talent:${cid}:304`, hair_style);
    if (hair_style === 13) {
      // 姬发式配长发+齐剪
      era.set(`talent:${cid}:302`, 220);
      era.set(`talent:${cid}:303`, 2);
      era.set(`talent:${cid}:301`, 1);
    } else if (hair_style === 17) {
      era.set(`talent:${cid}:302`, 50);
    } else if ([4, 7, 8, 11, 14, 18, 19].includes(hair_style)) {
      era.set(`talent:${cid}:302`, 220);
    }
  }

  // 6. 身材与胸围偏好
  if (body_bust >= 1 && body_bust <= 4) {
    // 先清体型与胸围互斥素质
    for (const t_id of [99, 100, 109, 110, 114, 116, 119]) {
      era.set(`talent:${cid}:${t_id}`, 0);
    }
    if (body_bust === 1) {
      era.set(`talent:${cid}:100`, 1); // 娇小
      era.set(`talent:${cid}:109`, 1); // 贫乳
      era.set(`talent:${cid}:308`, 40); // 纤细
    } else if (body_bust === 2) {
      era.set(`talent:${cid}:308`, 150); // 标准
      era.set(`talent:${cid}:312`, 12); // 魅力点：美乳
    } else if (body_bust === 3) {
      era.set(`talent:${cid}:110`, 1); // 巨乳
      era.set(`talent:${cid}:308`, 240); // 丰满
    } else if (body_bust === 4) {
      era.set(`talent:${cid}:114`, 1); // 爆乳
      era.set(`talent:${cid}:308`, 280); // 丰满
    }
    try {
      char_body_generate_wapped(cid, rand);
    } catch (_) {
      /* 兜底 */
      log_caught_error('invasion/invasion-bait:apply_bait_to_chara', _);
    }
  }

  // 7. 纯洁度与性格/弱点筛选
  if (trait_mode === 1) {
    // 必为纯洁未婚
    if ((era.get(`talent:${cid}:122`) || 0) === 0) {
      era.set(`talent:${cid}:0`, 1);
      era.set(`talent:${cid}:330`, 1);
    }
    era.set(`talent:${cid}:157`, 0); // 非人妻
    era.set(`cflag:${cid}:601`, 0); // 未婚
    era.set(`cflag:${cid}:15`, 0); // 初体验未经历
    era.set(`cflag:${cid}:16`, -1); // 初吻未经历
    era.set(`cstr:${cid}:3`, '');
    era.set(`cstr:${cid}:4`, '');
    for (const e_id of [0, 1, 4, 5, 6, 60, 62, 74]) {
      era.set(`exp:${cid}:${e_id}`, 0);
    }
    if ([5, 7, 20, 21].includes(era.get(`talent:${cid}:315`))) {
      era.set(`talent:${cid}:315`, 3);
    }
    const fam = era.get(`talent:${cid}:320`) || 0;
    if (fam > 0) {
      const sibs = Math.trunc((fam % 1000000000) / 100000) * 100000;
      era.set(`talent:${cid}:320`, sibs + (fam % 10));
    }
  } else if (trait_mode === 2) {
    // 高傲刚强系
    for (let i = 160; i < 180; i += 1) era.set(`talent:${cid}:${i}`, 0);
    for (let i = 385; i <= 388; i += 1) era.set(`talent:${cid}:${i}`, 0);
    const proud_pool = [161, 163, 164];
    era.set(`talent:${cid}:${proud_pool[rand(proud_pool.length)]}`, 1);
    era.set(`talent:${cid}:12`, 1); // 刚强
    era.set(`talent:${cid}:15`, 1); // 高姿态
  } else if (trait_mode === 3) {
    // 温柔顺从系
    for (let i = 160; i < 180; i += 1) era.set(`talent:${cid}:${i}`, 0);
    for (let i = 385; i <= 388; i += 1) era.set(`talent:${cid}:${i}`, 0);
    const soft_pool = [160, 162, 173];
    era.set(`talent:${cid}:${soft_pool[rand(soft_pool.length)]}`, 1);
    era.set(`talent:${cid}:13`, 1); // 坦率
    era.set(`talent:${cid}:63`, 1); // 献身的
  } else if (trait_mode === 4) {
    // 必带债务或软肋
    era.set(`cflag:${cid}:582`, -(1500 + rand(2000)));
    era.set(`talent:${cid}:316`, rand(2) === 0 ? 21 : 22);
  }

  if (rich_bonus === 1) {
    era.set(`cflag:${cid}:580`, (era.get(`cflag:${cid}:580`) || 0) * 2 + 1000);
  }

  resolve_talent_conflicts(cid);

  if (!force && charges > 0) {
    set_cfg(SLOT_CHARGES, charges - 1);
    if (charges - 1 === 0) {
      set_cfg(SLOT_RICH_BONUS, 0);
    }
  }
}

/**
 * 魔界诱饵与定向通缉令交互面板。
 * 返回 0 = 仅配置或预购名额（不消耗半日）；返回 1 = 执行了 [12] 立即引诱（消耗 1 个半日时段）。
 * @param {(n: number) => number} [rand] 随机源
 * @returns {Promise<number>} 0 / 1
 */
async function invasion_bait_menu(rand = default_rand) {
  let toast = '';
  for (;;) {
    await change_screen();
    era.drawLine({ isSolid: true });
    era.print([
      {
        content: ' ▌【魔界诱饵 / 定向通缉令】（定制来袭勇者特征 / 立即引诱将消耗半日）',
        color: '#ffd787',
        fontWeight: 'bold',
      },
    ]);
    era.print(' 　※ 规则说明：切换第 1~7 项靶向条件免费，每多锁定 1 项精准条件将按比例增加情报悬赏金；执行 [12] 立即引诱将直接消耗 1 个半日时段。');
    era.drawLine();
    if (toast !== '') {
      era.print([{ content: ` ★ ${toast}`, color: '#88ff88' }]);
      era.drawLine();
      toast = '';
    }

    const charges = get_cfg(SLOT_CHARGES);
    const locked = count_locked_filters();
    const cost_normal = 6000 + locked * 1000;
    const cost_rich = 18000 + locked * 2000;
    const cost_lure = 8000 + locked * 1000;

    const race_opt =
      RACE_OPTIONS.find((r) => r.code === get_cfg(SLOT_RACE)) || RACE_OPTIONS[0];
    const origin_opt =
      ORIGIN_GROUPS.find((g) => g.code === get_cfg(SLOT_ORIGIN_GROUP)) ||
      ORIGIN_GROUPS[0];
    const hair_c = HAIR_COLOR_LABELS[get_cfg(SLOT_HAIR_COLOR)] || '不限';
    const eye_c = EYE_COLOR_LABELS[get_cfg(SLOT_EYE_COLOR)] || '不限';
    const hair_s = HAIR_STYLE_LABELS[get_cfg(SLOT_HAIR_STYLE)] || '不限';
    const body_b = BODY_BUST_LABELS[get_cfg(SLOT_BODY_BUST)] || '不限';
    const trait_m = TRAIT_MODE_LABELS[get_cfg(SLOT_TRAIT_MODE)] || '不限';

    era.print([
      { content: ' 当前通缉令状态：' },
      charges > 0
        ? {
            content: `【生效中 / 剩余定向生成 ${charges} 名勇者】${get_cfg(SLOT_RICH_BONUS) ? '（附带重金悬赏：携带资金翻倍）' : ''}`,
            color: '#88ff88',
          }
        : { content: '【未激活（请在下方配置偏好后点击激活或立即引诱）】', color: '#aaaaaa' },
    ]);
    era.print(
      ` 当前持有资金：${era_flag.money} G　　已锁定精准条件：${locked} 项　　当前魔王威望：${era_exflag.prestige || 0} 点`,
    );
    era.drawLine();

    era.print(' 【第一步：点击下方条目循环切换您的靶向条件】');
    era.printButton(`种族锁定　　：${race_opt.label}`, 1, { title: '免费循环切换目标勇者的种族（人类/精灵/暗精灵/龙族/天使等）。' });
    era.printButton(`出身背景倾向：${origin_opt.label}`, 2, { title: '免费循环切换目标勇者的出身阶层（王室高门/圣洁教会/魔导学院/舞台歌姬/温婉侍女）。' });
    era.printButton(`指定发色偏好：${hair_c}`, 3, { title: '免费循环切换目标勇者的发色（金/黑/银/白/粉/水蓝/酒红等16色）。' });
    era.printButton(`指定瞳色偏好：${eye_c}`, 4, { title: '免费循环切换目标勇者的瞳色（蓝/金/红/紫晶/银白/金银异色等14色）。' });
    era.printButton(`指定发型偏好：${hair_s}`, 5, { title: '免费循环切换目标勇者的发型（长束发/双马尾/姬发式/优雅盘发等20款）。' });
    era.printButton(`身材胸围偏好：${body_b}`, 6, { title: '免费循环切换目标勇者的体型与胸围（纤细贫乳/标准美乳/丰满巨乳/极品爆乳）。' });
    era.printButton(`纯洁与性格项：${trait_m}`, 7, { title: '免费循环切换目标勇者的纯洁度与性格软肋（必为处女未婚/高傲刚强/温柔顺从/身负债务软肋）。' });
    era.drawLine();

    era.print(' 【第二步：发布诱饵或立即引诱目标踏入地下城】');
    era.printButton(
      `散布普通魔界诱饵（花费 ${cost_normal} G → 接下来 3 名新勇者按此条件生成）`,
      10,
      { title: `需 ${cost_normal} G（含 ${locked} 项精准条件加价）且不占时段；增加 3 名定向诱捕名额。` },
    );
    era.printButton(
      `发布重金悬赏通缉（花费 ${cost_rich} G → 接下来 8 名新勇者按此生成且携带资金翻倍）`,
      11,
    );
    era.printButton(
      `★ 立即引诱一名目标勇者进入地下城（耗半日 / 花费 ${cost_lure} G → 当场生成并推进半日！）`,
      12,
    );
    era.printButton('重置全部筛选条件为「不限」', 90, { title: '将上方 7 项靶向条件全部恢复为随缘不限（已购买的剩余诱饵名额不会清空）。' });
    if (charges > 0) {
      era.printButton('撤销当前挂起的定向诱饵名额', 98, { title: '清空当前挂起的定向诱饵剩余次数，使后续新勇者恢复完全随机生成。' });
    }
    era.drawLine();
    era.printButton('返回侵攻菜单', 999, { title: '保存当前诱饵设置并返回侵攻界面。' });

    const choice = await era.input();
    if (choice === 999) {
      if (count_locked_filters() > 0 || get_cfg(SLOT_CHARGES) > 0) {
        era.set('cflag:0:9309', 1);
        try {
          await require('#/system/quest-bus').quest_state_daily();
        } catch (_) {
          log_caught_error('invasion/invasion-bait:invasion_bait_menu', _);
        }
      }
      return 0;
    }
    if (choice === 1) {
      const idx = RACE_OPTIONS.findIndex((r) => r.code === get_cfg(SLOT_RACE));
      const next = RACE_OPTIONS[(idx + 1) % RACE_OPTIONS.length];
      set_cfg(SLOT_RACE, next.code);
      continue;
    }
    if (choice === 2) {
      set_cfg(SLOT_ORIGIN_GROUP, (get_cfg(SLOT_ORIGIN_GROUP) + 1) % ORIGIN_GROUPS.length);
      continue;
    }
    if (choice === 3) {
      set_cfg(SLOT_HAIR_COLOR, (get_cfg(SLOT_HAIR_COLOR) + 1) % 17);
      continue;
    }
    if (choice === 4) {
      set_cfg(SLOT_EYE_COLOR, (get_cfg(SLOT_EYE_COLOR) + 1) % 15);
      continue;
    }
    if (choice === 5) {
      set_cfg(SLOT_HAIR_STYLE, (get_cfg(SLOT_HAIR_STYLE) + 1) % 21);
      continue;
    }
    if (choice === 6) {
      set_cfg(SLOT_BODY_BUST, (get_cfg(SLOT_BODY_BUST) + 1) % 5);
      continue;
    }
    if (choice === 7) {
      set_cfg(SLOT_TRAIT_MODE, (get_cfg(SLOT_TRAIT_MODE) + 1) % 5);
      continue;
    }
    if (choice === 98) {
      set_cfg(SLOT_CHARGES, 0);
      set_cfg(SLOT_RICH_BONUS, 0);
      toast = '已撤销当前挂起的定向诱饵名额，后续新勇者恢复随机生成。';
      continue;
    }
    if (choice === 90) {
      for (const s of FILTER_SLOTS) {
        set_cfg(s, 0);
      }
      toast = '已将所有靶向筛选条件重置为「不限」。';
      continue;
    }
    if (choice === 10) {
      if (era_flag.money < cost_normal) {
        toast = `资金不足 ${cost_normal} G，无法散布魔界诱饵。`;
        continue;
      }
      era_flag.money -= cost_normal;
      era_exflag.legit_money -= cost_normal;
      set_cfg(SLOT_CHARGES, get_cfg(SLOT_CHARGES) + 3);
      era.set('cflag:0:9309', 1);
      try {
        await require('#/system/quest-bus').quest_state_daily();
      } catch (_) {
        log_caught_error('invasion/invasion-bait:invasion_bait_menu', _);
      }
      toast = `成功散布魔界诱饵（花费 ${cost_normal} G）！当前累计可定向诱捕 ${get_cfg(SLOT_CHARGES)} 名勇者。`;
      continue;
    }
    if (choice === 11) {
      if (era_flag.money < cost_rich) {
        toast = `资金不足 ${cost_rich} G，无法发布重金悬赏通缉。`;
        continue;
      }
      era_flag.money -= cost_rich;
      era_exflag.legit_money -= cost_rich;
      set_cfg(SLOT_CHARGES, get_cfg(SLOT_CHARGES) + 8);
      set_cfg(SLOT_RICH_BONUS, 1);
      era.set('cflag:0:9309', 1);
      try {
        await require('#/system/quest-bus').quest_state_daily();
      } catch (_) {
        log_caught_error('invasion/invasion-bait:invasion_bait_menu', _);
      }
      toast = `成功发布重金悬赏通缉（花费 ${cost_rich} G）！接下来 ${get_cfg(SLOT_CHARGES)} 名新勇者将按定制生成且携带双倍资金！`;
      continue;
    }
    if (choice === 12) {
      if (era_flag.money < cost_lure) {
        toast = `资金不足 ${cost_lure} G，无法立即引诱目标勇者。`;
        continue;
      }
      const free_slots = get_free_random_hero_slots(true);
      if (free_slots.length === 0) {
        toast = get_free_random_hero_slots(false).length
          ? `当前随机勇者编制已满（已解锁 ${get_random_hero_pool_cap()} 席），请推进征服进度或先腾出名额。`
          : '勇者槽位已全部占满，请先腾出空位。';
        continue;
      }
      const picked_cid = free_slots[rand(free_slots.length)];
      const { add_chara_ex } = require('#/chara/chara-ex');
      const { char_make } = require('#/chara/char-make');
      const { show_chara_info } = require('#/page/page-chara-info-show');
      if (!era.addCharacter(picked_cid)) {
        toast = '无法生成目标勇者，未收取引诱费用。';
        continue;
      }
      era_flag.money -= cost_lure;
      era_exflag.legit_money -= cost_lure;
      await add_chara_ex(picked_cid);
      await char_make(picked_cid, 0, 0, rand, undefined, picked_cid, { skip_bait: true });
      // 强制应用一次当前诱饵配置（不扣减常规剩余次数）
      era.set('cflag:0:9309', 1);
      apply_bait_to_chara(picked_cid, rand, true);
      try {
        await require('#/system/quest-bus').quest_state_daily();
      } catch (_) {
        log_caught_error('invasion/invasion-bait:invasion_bait_menu', _);
      }
      const hero_name = chara_callname(picked_cid);
      const hero_race = get_look_info(picked_cid, '种族');
      const hero_job = get_look_info(picked_cid, '成为勇者前的生活');
      era.drawLine();
      await era.printAndWait(
        `★ 诱饵生效（花费 ${cost_lure} G / 消耗半日）！原为【${hero_job}】的${hero_race}勇者「${hero_name}」踏入了地下城第 1 层！`,
      );
      await show_chara_info(picked_cid, -2, rand);
      await era.waitAnyKey();
      return 1;
    }
  }
}

module.exports = {
  apply_bait_to_chara,
  bait_status_badge,
  invasion_bait_menu,
};

require('#/system/event-bus-lite').register_handler('invasion:apply_bait', apply_bait_to_chara);
