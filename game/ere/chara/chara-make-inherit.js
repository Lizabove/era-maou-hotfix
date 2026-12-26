/**
 * @file 后代素质继承：调度骨架、三条继承规则 + v0.6.3 专属女主母亲血统真传与上位素质遗传（issue #332 建壳，#384 落真身，v0.6.3 扩充）。
 *
 * 移植说明（有意偏离既有行为，均注明依据）：
 *
 *   - **素质编号走 Talent.yml 的序号**：按 yml/Talent.yml 的 id 落序号
 *     （私处封印 273、恋母情结 140、恋父情结 141、萝莉控 142、正太控 143、
 *     母性 155、父性 156、人妻 157、男人婆 79、讨厌男人 82、未熟 135、
 *     娇小 100、男人 122、扶她 121）。EX_TALENT:2（后代）与 EX_TALENT:1 另有前缀。
 *
 *   - 子代属性只写 child。代养离巢时 TARGET 不一定是子代。
 *
 *   - **PAIRS 常量表以普通数组承载**，成对展平后按长度的一半遍历。表尾两对
 *     `60,150` 与 `82,143` 保留既有数据——表内 79/82 与 143 同时出现两次不是
 *     手误，重复对只会在第一次命中时决定清哪一侧，第二次再看时已有一侧为 0。
 *
 *   - 随机数经 rand 参数逐层透传（#117：ere 无全局随机序列），缺省均匀随机。
 *
 *   - 【v1.3.3】新增 `maternal_combat_legacy`：女儿的「战斗特性」继承不再受
 *     固定血统表 4 项上限约束，母亲持有的战斗技能 / 元素能力者 / 精英特技 /
 *     12 项通用战斗关键词全数真传（见 MATERNAL_COMBAT_TALENT_RANGES）。
 */

const era = require('#/era-electron');
const { chara } = require('#/facade/chara');
const { is_random_hero_slot } = require('#/chara/chara-category');
const {
  SLOT_CHILD_MOTHER_ID,
  display_of,
  ensure_identity,
  maternal_profile,
  record_birth,
} = require('#/chara/lineage-identity');

function default_rand(n) {
  return Math.floor(Math.random() * n);
}

/** PAIRS —— 互斥素质对（展平） */
const PAIRS = [
  10, 12, 11, 13, 14, 16, 15, 17, 17, 18, 20, 23, 21, 23, 22, 23, 20, 63, 21,
  63, 22, 63, 23, 24, 25, 26, 27, 28, 30, 31, 32, 33, 35, 36, 40, 41, 42, 43,
  44, 45, 50, 51, 61, 62, 62, 64, 70, 71, 79, 80, 79, 81, 79, 82, 79, 122, 80,
  81, 80, 82, 81, 82, 99, 100, 101, 102, 103, 104, 105, 106, 103, 122, 104, 122,
  107, 108, 111, 112, 109, 110, 109, 114, 109, 116, 119, 109, 119, 116, 119,
  114, 119, 110, 122, 109, 122, 110, 122, 114, 122, 116, 122, 119, 110, 114,
  110, 116, 114, 116, 121, 122, 153, 154, 99, 263, 153, 122, 154, 122, 130, 122,
  155, 122, 157, 122, 60, 150, 82, 143,
];

/**
 * v0.7.7 语义互斥素质对总表（左侧为保留优先项，右侧为同框时被清除的冲突项）。
 * 覆盖性格、态度、贞操观、心智防线、洁癖、快感观、身材、胸围、肤色、肌肉/虚弱等全维度。
 */
const SEMANTIC_CONFLICT_PAIRS = [
  [12, 10], // 刚强 vs 胆怯
  [13, 11], // 坦率 vs 反抗心
  [18, 13], // 傲娇 vs 坦率
  [14, 16], // 老实 vs 自大
  [15, 17], // 高姿态 vs 低姿态
  [18, 17], // 傲娇 vs 低姿态
  [20, 23], // 克制 vs 好奇心
  [21, 23], // 冷漠 vs 好奇心
  [22, 23], // 缺乏感情 vs 好奇心
  [20, 63], // 克制 vs 献身的
  [21, 63], // 冷漠 vs 献身的
  [22, 63], // 缺乏感情 vs 献身的
  [23, 24], // 好奇心 vs 保守的
  [25, 26], // 乐观的 vs 悲观的
  [27, 28], // 戒备森严 vs 爱表现
  [30, 31], // 看重贞操 vs 看轻贞操
  [32, 33], // 压抑 vs 开放
  [30, 33], // 看重贞操 vs 开放
  [20, 33], // 克制 vs 开放
  [24, 33], // 保守的 vs 开放
  [27, 33], // 戒备森严 vs 开放
  [34, 31], // 抵抗 vs 看轻贞操
  [34, 33], // 抵抗 vs 开放
  [35, 36], // 害羞 vs 不知羞耻
  [35, 33], // 害羞 vs 开放
  [40, 41], // 害怕疼痛 vs 耐痛
  [42, 43], // 容易湿 vs 不易湿
  [45, 44], // 抗药性 vs 药毒耐性
  [56, 46], // 忍耐排泄 vs 大便失禁
  [57, 56], // 漏尿癖 vs 忍耐排泄
  [50, 51], // 学得快 vs 学得慢
  [62, 61], // 洁癖 vs 污臭钝感
  [62, 64], // 洁癖 vs 污臭无视
  [64, 61], // 污臭无视 vs 污臭钝感
  [150, 60], // 从不自慰 vs 容易自慰
  [74, 150], // 自慰狂 vs 从不自慰
  [151, 63], // 绝不侍奉 vs 献身的
  [356, 151], // 奉仕天性 vs 绝不侍奉
  [70, 71], // 接受快感 vs 否定快感
  [34, 70], // 抵抗 vs 接受快感
  [32, 70], // 压抑 vs 接受快感
  [0, 75], // 处女 vs 性爱狂
  [75, 30], // 性爱狂 vs 看重贞操
  [85, 76], // 爱慕 vs 淫乱
  [81, 79], // 双性恋 vs 男人婆
  [81, 82], // 双性恋 vs 讨厌男人
  [80, 79], // 倒错的 vs 男人婆
  [80, 82], // 倒错的 vs 讨厌男人
  [79, 82], // 男人婆 vs 讨厌男人
  [263, 99], // 小人体型 vs 魁梧
  [263, 100], // 小人体型 vs 娇小
  [100, 99], // 娇小 vs 魁梧
  [102, 101], // 阴蒂敏感 vs 阴蒂钝感
  [104, 103], // 私处敏感 vs 私处钝感
  [106, 105], // 肛门敏感 vs 肛门钝感
  [108, 107], // 乳房敏感 vs 乳房钝感
  [111, 112], // 容易恢复 vs 不易恢复
  [133, 134], // 早泄 vs 迟漏
  [153, 154], // 怀孕 vs 育儿中
  [155, 156], // 母性 vs 父性
  [248, 256], // 肌肉型 vs 虚弱
  [255, 253], // 白皙 vs 褐色肌肤
  [260, 259], // 额头天眼 vs 独眼
  [378, 31], // 精神洁癖 vs 看轻贞操
  [378, 33], // 精神洁癖 vs 开放
  [378, 36], // 精神洁癖 vs 不知羞耻
  [378, 60], // 精神洁癖 vs 容易自慰
  [378, 64], // 精神洁癖 vs 污臭无视
  [378, 70], // 精神洁癖 vs 接受快感
  [378, 72], // 精神洁癖 vs 倒贴
  [76, 378], // 淫乱 vs 精神洁癖
  [379, 378], // 闷骚禁欲 vs 精神洁癖
  [381, 31], // 心智壁垒 vs 看轻贞操
  [381, 33], // 心智壁垒 vs 开放
  [381, 73], // 心智壁垒 vs 容易陷落
];

/**
 * 确定性（零随机数消耗）清理角色身上的互斥素质冲突。
 * 在角色生成收尾、诱饵覆写、战役俘虏生成、素质觉醒、秘密实验室改造及读档迁移时统一调用。
 *
 * @param {number} cid 角色 ID
 * @returns {number} cid
 */
function resolve_talent_conflicts(cid) {
  if (cid === undefined || cid === null || cid < 0) return cid;
  const t = (idx) => era.get(`talent:${cid}:${idx}`) || 0;
  const set_t = (idx, val) => era.set(`talent:${cid}:${idx}`, val);
  const is_love = t(85) !== 0;
  const is_lewd = t(76) !== 0;
  const is_fallen = is_love || is_lewd;

  // ── 1. 专属角色历史预设与旧档脏素质定向校准 ──
  if (cid === 17 || cid === 23) {
    if (t(480)) set_t(480, 0);
    if (!t(383)) set_t(383, 1);
  }
  if (cid === 35 && !t(383)) set_t(383, 1);
  if (cid === 36 && t(2)) set_t(2, 0);
  if (cid === 17 || cid === 24) {
    if (t(253) && t(255)) set_t(255, 0);
  } else if (cid === 21) {
    if (t(164)) set_t(164, 0);
    if (t(378)) {
      set_t(378, 0);
      set_t(379, 1);
    }
  } else if (cid === 22) {
    if (t(175)) set_t(175, 0);
  } else if (cid === 31) {
    if (t(378) && t(379)) set_t(378, 0);
  } else if (cid === 32) {
    // 原版 Chara32 为 13(坦率)/17(低姿态)/31(看轻贞操)/33(开放)/164(冷静)/253(褐色肌肤)
    if (t(253) && t(255)) set_t(255, 0);
    if (t(17) && t(15)) set_t(15, 0);
    if (t(17) && t(18)) set_t(18, 0);
    if (t(31) && t(30)) set_t(30, 0);
    if (t(164) && t(163)) set_t(163, 0);
  } else if (cid === 33) {
    if (t(253) && t(255)) set_t(253, 0);
    if (t(173)) set_t(173, 0);
  } else if (cid === 34) {
    // 原版 Chara34 保留 2/11/16/25/33/166，口上已在 kojo-system.js 钉死 134
  } else if (cid === 35) {
    if (t(175)) set_t(175, 0);
  } else if (cid === 36) {
    if (t(33) && t(21)) set_t(21, 0);
    if (t(33) && t(27)) set_t(27, 0);
  }

  // ── 2. 男性（122）互斥女性专属身体素质 ──
  if (t(122)) {
    for (const fem_t of [
      0, 75, 78, 79, 103, 104, 109, 110, 114, 116, 119, 121, 130, 153, 154,
      155, 157, 231, 232, 234, 273, 358,
    ]) {
      if (t(fem_t)) set_t(fem_t, 0);
    }
  }

  // 预设可能在随机履历生成之后补上处女。兼顾旧档，只清随机生成的
  // 对象（100：称呼，103：野狗）；性转、再生前的真实履历和初吻均保留。
  if (t(0) && is_random_hero_slot(cid)) {
    const { train, stronghold } = chara(cid);
    // 生命摇篮补录也用 100（自定义姓名）和 103，不能在读档时误删玩家的选择。
    const custom_record =
      era.get(`portcflag:${cid}:生命摇篮创建`) === 1 &&
      (train.初体验对象 === 103 || (train.初体验对象 === 100 && !!train.初体验对象名));
    if (
      !custom_record &&
      !stronghold.已性转 &&
      !stronghold.处女膜已再生 &&
      [100, 103].includes(train.初体验对象)
    ) {
      train.初体验对象 = 0;
      train.初体验对象名 = '';
    }
  }

  // ── 3. 胸围五档唯一（119 超乳 > 114 爆乳 > 110 巨乳 > 109 贫乳 > 116 绝壁） ──
  const BUST_ORDER = [119, 114, 110, 109, 116];
  let kept_bust = 0;
  for (const b_id of BUST_ORDER) {
    if (t(b_id)) {
      if (!kept_bust) {
        kept_bust = b_id;
      } else {
        set_t(b_id, 0);
      }
    }
  }

  // ── 4. 性格口上组（160..179 与 385..388）唯一：专属性格优先，其余保留一个 ──
  const EXCLUSIVE_KOJO_TALENTS = [165, 167, 168, 169, 170, 171, 179];
  const KOJO_TALENTS = [];
  for (let k = 160; k <= 179; k += 1) KOJO_TALENTS.push(k);
  KOJO_TALENTS.push(385, 386, 387, 388);
  let kept_kojo = 0;
  for (const ek of EXCLUSIVE_KOJO_TALENTS) {
    if (t(ek)) {
      kept_kojo = ek;
      break;
    }
  }
  for (const k of KOJO_TALENTS) {
    if (t(k)) {
      if (!kept_kojo) {
        kept_kojo = k;
      } else if (k !== kept_kojo) {
        set_t(k, 0);
      }
    }
  }

  // ── 5. 常规战斗职阶组唯一（204 肉便器 / 213 女仆长 / 220 精英不互斥） ──
  const COMBAT_JOBS = [
    214, 215, 216, 217, 218, 219, 221, 222, 200, 201, 202, 203, 205, 206, 207,
    208, 211, 212,
  ];
  const jobs = COMBAT_JOBS.filter(t);
  if (jobs.length > 1) {
    // 旧册封曾只叠加职业。仅在双职和配套素质都还在时采信路线；
    // 主动转职会清掉旧职业，绝不能按路线号凭空补回。
    const path = CHILD_EDUCATION[era.get(`cflag:${cid}:${SLOT_CHILD_PATH}`)];
    const keep_path = jobs.length === 2 && path && jobs.includes(path.job) && t(path.skill) &&
      era.get(`ex_talent:${cid}:2`) && !era.get(`cflag:${cid}:${SLOT_CHILD_SLAVE_DEMOTED}`) &&
      !era.get(`cflag:${cid}:9320`) && ![204, 209, 210, 213, 223].some(t);
    const kept_job = keep_path ? path.job : jobs[0];
    for (const job of jobs) if (job !== kept_job) set_t(job, 0);
  }

  // ── 6. 逐对语义互斥收敛 ──
  const NAMED_PRESET_KEEP = {
    17: new Set([11, 15, 16, 18, 35, 62, 87, 253]),
    20: new Set([15, 25, 35, 62, 63, 181]),
    21: new Set([12, 20, 21, 30, 62, 63, 255]),
    22: new Set([12, 18, 23, 35, 248]),
    23: new Set([16, 23, 24, 25, 32, 33, 62, 255]),
    24: new Set([12, 23, 35, 62, 63, 118, 253]),
    31: new Set([14, 20, 24, 30, 35, 63, 255]),
    32: new Set([12, 13, 17, 25, 31, 33, 62, 63, 164, 253, 378, 381]),
    33: new Set([11, 15, 16, 18, 23, 27, 28, 34, 70, 255]),
    34: new Set([2, 11, 12, 13, 15, 16, 20, 21, 25, 27, 33, 36, 60, 64, 70, 81, 83, 87, 91, 93, 151, 166]),
    35: new Set([10, 17, 23, 35, 63, 87, 88, 255]),
  };
  for (const [keep_id, drop_id] of SEMANTIC_CONFLICT_PAIRS) {
    if (!t(keep_id) || !t(drop_id)) continue;
    if (NAMED_PRESET_KEEP[cid] && NAMED_PRESET_KEEP[cid].has(drop_id) && drop_id !== 253 && drop_id !== 255) continue;
    // 特殊豁免 1：露露姆（37）保留 244(恶魔肌肤) + 255(白皙) 魅魔四件套（见 DEV_HANDOFF.md）
    if (cid === 37 && keep_id === 255 && drop_id === 244) continue;
    // 特殊豁免 2：普林希斯（32）初始预设带 62(洁癖)+63(献身的)，不触碰；若已陷落爱慕，[20/21/22, 63] 优先保留 63(献身的)
    if (is_love && drop_id === 63 && (keep_id === 20 || keep_id === 21 || keep_id === 22)) {
      set_t(keep_id, 0);
      continue;
    }
    // 特殊豁免 3：若已陷落淫乱，开放(33)/看轻贞操(31)/不知羞耻(36)/接受快感(70) 优先于保守克制贞操抵抗
    if (
      is_lewd &&
      ((drop_id === 33 && [20, 24, 27, 30, 32, 34, 35, 378, 381].includes(keep_id)) ||
        (drop_id === 31 && [30, 34, 378, 381].includes(keep_id)) ||
        (drop_id === 36 && [35, 378].includes(keep_id)) ||
        (drop_id === 70 && [32, 34, 378].includes(keep_id)))
    ) {
      set_t(keep_id, 0);
      continue;
    }
    set_t(drop_id, 0);
  }

  return cid;
}

/** v0.6.3 可跨代遗传的上位素质与特技清单 */
const HERITABLE_APEX_TALENTS = [
  91, // 魅惑
  92, // 谜之魅力
  130, // 母乳体质
  181, // 倾城
  185, // 歌姫
  188, // 斗姬
  348, // 吸精体质
  349, // 子宫性感
  350, // 发情体质
  352, // 腸液分泌体質
  357, // 芳醇体香
  359, // 魔性媚音
  383, // 童颜
];

/**
 * 【v1.3.3】母系战斗传承的扫表区间（女儿的「战斗特性」不再有数量上限）。
 *
 * 旧版女儿必定拿到的战斗类素质只有 HEROINE_MATERNAL_TRAITS /
 * BOSS_MATERNAL_TRAITS 里写死的那 1～4 项，玩家看到的上限就是「最多继承 4 个」。
 * 现在额外追一趟**不设数量上限**的血脉真传：母亲实际持有的下列战斗类素质
 * 全数传给女儿——母亲有几项就传几项，不再砍到 4 项。
 *
 * - `240..263` 战斗技能（战术～俊足～小人体型；跳 244..247 恶魔xx / 254 魔之刻印）
 * - `268` 精锐英杰（生母持有即 100% 必传）
 * - `275..279` 五系元素能力者
 * - `470..488` 精英特技（母亲自身持有才传）
 * - `EX_TALENT 802..813` 12 项通用战斗关键词（魔攻／先攻／嗜血…）
 */
const MATERNAL_COMBAT_TALENT_RANGES = [
  [240, 263],
  [268, 268],
  [275, 279],
  [470, 488],
];

/** 与 chara_make_inherit 主体同样的跳过位（恶魔xx / 魔之刻印） */
const MATERNAL_COMBAT_TALENT_SKIP = new Set([244, 245, 246, 247, 254]);

/** 12 项通用战斗关键词的 EX_TALENT 槽位区间 */
const MATERNAL_COMBAT_KEYWORD_FROM = 802;
const MATERNAL_COMBAT_KEYWORD_TO = 813;

const SLOT_PRENATAL_BAPTISM = 9351;
const SLOT_CHILD_PATH = 9352;
const SLOT_CHILD_SLAVE_DEMOTED = 9355;
const CHILD_EDUCATION = {
  1: { job: 214, skill: 249 }, // 圣骑士、铁壁
  2: { job: 201, skill: 241 }, // 魔法师、魔术
  3: { job: 217, skill: 63 }, // 舞娘、献身的
};

/** 只在玩家确认新册封后切职。保留精英资格、既有技能和晋升奖励记录。 */
function apply_child_education(cid, path, first_award = true) {
  const { job, skill } = CHILD_EDUCATION[path];
  for (let id = 200; id <= 223; id++) {
    if (id !== 220 && id !== job && era.get(`talent:${cid}:${id}`)) {
      era.set(`talent:${cid}:${id}`, 0);
    }
  }
  era.set(`cflag:${cid}:9320`, 0); // 与普通转职一致，不再以旧阶职覆盖职业显示
  era.set(`cflag:${cid}:${SLOT_CHILD_PATH}`, path);
  era.set(`cflag:${cid}:${SLOT_CHILD_SLAVE_DEMOTED}`, 0);
  era.set(`ex_talent:${cid}:1`, 1);
  era.set(`talent:${cid}:${job}`, 1);
  if (first_award) era.set(`talent:${cid}:${skill}`, 1);
}

/** 12 位专属女主母亲为女儿提供的标志性血统特征覆写表 */
const HEROINE_MATERNAL_TRAITS = {
  17: { title: '玛奥之女 / 暖炉勇者血裔', hair: 4, eye: 2, talents: [63] },
  20: { title: '金红桃之女 / 绯金圣骑血裔', hair: 1, eye: 1, talents: [91, 110] },
  21: { title: '银黑桃之女 / 剑圣血裔', hair: 5, eye: 6, talents: [251, 258] },
  22: { title: '黑方片之女 / 重装战锤血裔', hair: 3, eye: 2, talents: [248, 249] },
  23: { title: '白梅花之女 / 贤者秘仪血裔', hair: 2, eye: 2, talents: [50, 241] },
  24: { title: '莉莉之女 / 治愈修女血裔', hair: 2, eye: 2, talents: [63, 110] },
  31: { title: '圣女琼之女 / 堕圣光辉皇女', hair: 1, eye: 8, talents: [117, 242] },
  32: { title: '普林希斯之女 / 混血龙皇女', hair: 3, eye: 4, talents: [264, 249, 275] },
  33: { title: '嘉德之女 / 堕天炽天姬', hair: 11, eye: 4, talents: [245, 278] },
  34: { title: '葵希罗之女 / 影月刺客皇女', hair: 6, eye: 5, talents: [251, 258] },
  35: { title: '菲娅之女 / 帝国金枝皇女', hair: 1, eye: 1, talents: [91, 118] },
  37: { title: '露露姆之女 / 魔宫真祖长公主', hair: 5, eye: 5, talents: [87, 245, 246, 110] },
};

/** 十阶异界远征位面首领（cflag:mom:9387 = 1..10）为子代提供的标志性血统特征覆写表（v0.9.5） */
const BOSS_MATERNAL_TRAITS = {
  1: { title: '白露之女 / 灵香药师血裔', hair: 7, eye: 3, talents: [216, 357] },
  2: { title: '克拉拉之女 / 金算盘圣职血裔', hair: 2, eye: 4, talents: [52, 117] },
  3: { title: '奈菲尔之女 / 黄金沙海王女', hair: 1, eye: 3, talents: [91, 181, 253] },
  4: { title: '薇薇安之女 / 星辉魔导人偶姬', hair: 5, eye: 6, talents: [50, 242, 383] },
  5: { title: '椿之女 / 古树森灵皇女', hair: 7, eye: 4, talents: [110, 117, 130] },
  6: { title: '梅露辛之女 / 沧海塞壬歌姬', hair: 13, eye: 2, talents: [185, 359] },
  7: { title: '伊丽莎白之女 / 鸦阁真祖血裔', hair: 5, eye: 5, talents: [91, 245] },
  8: { title: '赫尔薇尔之女 / 白龙脊龙血战姬', hair: 6, eye: 4, talents: [246, 249, 264] },
  9: { title: '乌列尔之女 / 堕天裁决炽天姬', hair: 1, eye: 2, talents: [110, 242, 245] },
  10: { title: '阿斯托莉亚之女 / 星界半神皇女', hair: 10, eye: 4, talents: [92, 110, 245, 277] },
};

/**
 * 根据生母角色 ID 查询母系血统配置（兼容 12 位专属女主与 10 位远征位面首领）
 * @param {number} mom_cid
 * @returns {{ title: string, hair: number, eye: number, talents: number[] } | null}
 */
function get_maternal_trait_config(mom_cid, saved_boss) {
  if (!mom_cid || mom_cid <= 0) return null;
  if (HEROINE_MATERNAL_TRAITS[mom_cid]) return HEROINE_MATERNAL_TRAITS[mom_cid];
  const boss_stage = saved_boss ?? era.get(`cflag:${mom_cid}:9387`) ?? 0;
  if (boss_stage >= 1 && boss_stage <= 10 && BOSS_MATERNAL_TRAITS[boss_stage]) {
    return BOSS_MATERNAL_TRAITS[boss_stage];
  }
  return null;
}

function parent_profile(cid) {
  const token = ensure_identity(cid);
  if (!token) return { cid, token: '' };
  return {
    ...display_of(cid),
    token,
    aptitude: require('#/system/bank-ptj').build_chara_aptitude_map(cid),
  };
}

// 剧情暂离会改变 no 的顺序。仅在离开前锁定已确认的旧母系，不推断父亲。
function pin_legacy_children(mom) {
  for (const child of era.getAddedCharacters()) {
    const mother = maternal_profile(child);
    if (mother?.legacy && mother.live === mom) record_birth(child, parent_profile(mom));
  }
}

/** 在育儿交接前保存亲本；离巢时只读快照，空项按 0 处理，不回读已换人的槽。 */
function snapshot_parent(cid) {
  const profile = parent_profile(cid);
  if (!profile.token) return profile;
  const talents = {};
  const keywords = {};
  for (let i = 0; i < 500; ++i) {
    const value = era.get(`talent:${cid}:${i}`);
    if (value) talents[i] = value;
  }
  for (let i = MATERNAL_COMBAT_KEYWORD_FROM; i <= MATERNAL_COMBAT_KEYWORD_TO; ++i) {
    const value = era.get(`ex_talent:${cid}:${i}`);
    if (value) keywords[i] = value;
  }
  const blessed = era.get(`cflag:${cid}:${SLOT_PRENATAL_BAPTISM}`) === 1;
  return { ...profile, talents, keywords, blessed };
}

function parent_id(parent) {
  return typeof parent === 'number' ? parent : parent.cid;
}

function parent_talent(parent, index) {
  return typeof parent === 'number'
    ? era.get(`talent:${parent}:${index}`)
    : parent.talents?.[index] || 0;
}

/**
 * maternal_combat_legacy：母系战斗真传（v1.3.3）。
 *
 * 把生母实际持有的战斗类素质与 12 项通用战斗关键词全数传给女儿，
 * **不设数量上限**（旧版固定血统表最多 4 项，玩家反馈「太少了」）。
 * 已在血统表里给过的项会跳过（不重复计数），返回值仅用于调试/测试观察。
 *
 * @param {number} child 子代角色 ID
 * @param {number} mom 生母角色 ID（<=0 时不做任何事）
 * @returns {number} 本次新传入的项数
 */
function maternal_combat_legacy(child, mom) {
  if (!(parent_id(mom) > 0)) return 0;
  let count = 0;
  for (const [from, to] of MATERNAL_COMBAT_TALENT_RANGES) {
    for (let tid = from; tid <= to; tid += 1) {
      if (MATERNAL_COMBAT_TALENT_SKIP.has(tid)) continue;
      if (!parent_talent(mom, tid)) continue;
      if ((era.get(`talent:${child}:${tid}`) || 0) !== 0) continue;
      era.set(`talent:${child}:${tid}`, 1);
      count += 1;
    }
  }
  for (let ek = MATERNAL_COMBAT_KEYWORD_FROM; ek <= MATERNAL_COMBAT_KEYWORD_TO; ek += 1) {
    const inherited = typeof mom === 'number' ? era.get(`ex_talent:${mom}:${ek}`) : mom.keywords?.[ek];
    if (!inherited) continue;
    if ((era.get(`ex_talent:${child}:${ek}`) || 0) !== 0) continue;
    era.set(`ex_talent:${child}:${ek}`, 1);
    count += 1;
  }
  return count;
}

/**
 * chara_make_inherit：令角色 child 继承 parent_a 与 parent_b（可选）的素质。
 *
 * @param {number} child 子代角色 ID
 * @param {number} parent_a 第一亲本角色 ID
 * @param {number} [parent_b=-1] 第二亲本角色 ID
 * @param {(n: number) => number} [rand] 随机源（透传）
 * @param {{mother: object, father: object}} [origin] 生产时锁定的双亲快照
 * @returns {number} 子代角色 ID
 */
function chara_make_inherit(
  child,
  parent_a,
  parent_b = -1,
  rand = default_rand,
  origin,
) {
  if (!origin && parent_a < 0) return child;
  const mother = origin ? origin.mother : parent_profile(parent_a);
  const father = origin ? origin.father : { cid: parent_b, token: ensure_identity(parent_b) };
  record_birth(child, mother, father);
  if (origin) {
    // 失考的母亲不能用照护者补位；仍可继承确知的另一方。
    parent_a = mother.cid >= 0 ? mother : father;
    parent_b = mother.cid >= 0 ? father : -1;
    if (parent_id(parent_a) < 0) return child;
  }

  // 性格／性への関心／乙女心／体質／技術／潔癖度／正直度 等
  for (let index = 10; index < 153; index += 1) {
    // 特殊性癖、扶她-疯狂、母乳体质-正太控、爱慕
    if (
      (index >= 74 && index <= 78) ||
      (index >= 121 && index <= 123) ||
      (index >= 130 && index <= 143) ||
      index === 85
    ) {
      continue;
    }
    cmi_settalent(index, child, parent_a, parent_b, rand);
  }

  // 扶她 || 男人 || !处女 → 私处封印 = 0
  if (
    era.get(`talent:${child}:121`) || // TALENT:扶她
    era.get(`talent:${child}:122`) || // TALENT:男人
    !era.get(`talent:${child}:0`) // TALENT:处女
  ) {
    chara(child).chara.私处封印 = 0;
  }

  // 恋母情结等
  cmi_mom_complex(child, parent_a, rand);
  if (parent_id(parent_b) >= 0) {
    cmi_mom_complex(child, parent_b, rand);
  }

  // 戦闘技能（战术~俊足~小人体型）
  for (let index = 240; index < 264; index += 1) {
    // 恶魔xx、魔之刻印
    if ((index >= 244 && index <= 247) || index === 254) {
      continue;
    }
    cmi_settalent(index, child, parent_a, parent_b, rand);
  }

  // 能力者
  for (let index = 275; index < 280; index += 1) {
    cmi_settalent(index, child, parent_a, parent_b, rand);
  }

  // 外貌
  for (let index = 300; index < 314; index += 1) {
    cmi_settalent(index, child, parent_a, parent_b, rand);
  }

  // 精英特技——只在亲本自身有该素质时逐项继承，且不再带第二亲本
  if (parent_talent(parent_a, 220)) {
    // TALENT:精英
    for (let index = 470; index < 489; index += 1) {
      if (parent_talent(parent_a, index)) {
        cmi_settalent(index, child, parent_a, -1, rand);
      }
    }
  }
  if (parent_id(parent_b) >= 0 && parent_talent(parent_b, 220)) {
    for (let index = 470; index < 489; index += 1) {
      if (parent_talent(parent_b, index)) {
        cmi_settalent(index, child, parent_b, -1, rand);
      }
    }
  }

  // 【v0.6.3 扩充 1：专属女主血统真传与母亲 ID 记录】
  const mom = mother.cid;
  if (mom > 0) {
    const m_cfg = get_maternal_trait_config(mom, mother.boss || 0);
    if (m_cfg) {
      era.set(`talent:${child}:300`, m_cfg.hair);
      era.set(`talent:${child}:306`, m_cfg.eye);
      for (const tid of m_cfg.talents) {
        if ((tid === 110 || tid === 130 || tid === 349) && (era.get(`talent:${child}:122`) || 0) !== 0) continue;
        era.set(`talent:${child}:${tid}`, 1);
      }
    }
  }

  // 【v1.3.3 扩充 0：母系战斗真传——「战斗特性最多继承 4 个」的固定表上限已解除】
  // 母亲实际持有多少项战斗类素质/战斗关键词，女儿就继承多少项。
  maternal_combat_legacy(child, origin ? mother : mom);

  // 【v0.6.3 扩充 2：猎场特产/改造上位素质跨代遗传（普通 50% 概率，若母亲接受过魔血胎教 cflag:9351===1 则提升至 80%）】
  const blessed = mom > 0 && (origin
    ? mother.blessed
    : era.get(`cflag:${mom}:${SLOT_PRENATAL_BAPTISM}`) === 1);
  for (const tid of HERITABLE_APEX_TALENTS) {
    const has_a = parent_id(parent_a) >= 0 && parent_talent(parent_a, tid);
    const has_b = parent_id(parent_b) >= 0 && parent_talent(parent_b, tid);
    if (has_a || has_b) {
      if ((tid === 110 || tid === 130 || tid === 349) && (era.get(`talent:${child}:122`) || 0) !== 0) continue;
      const pass = blessed ? rand(5) > 0 : rand(2) !== 0;
      if (pass) {
        era.set(`talent:${child}:${tid}`, 1);
      }
    }
  }

  // 【v0.6.3 扩充 3：魔血胎教（cflag:mom:9351 === 1）先天属性与元素觉醒】
  if (blessed) {
    if (!origin) era.set(`cflag:${mom}:${SLOT_PRENATAL_BAPTISM}`, 0); // 代养已在交接时消费
    era.set(`talent:${child}:50`, 1); // 快速学习
    era.set(`talent:${child}:${275 + rand(5)}`, 1); // 随机觉醒五系元素能力者其一
    chara(child).chara.等级 = (chara(child).chara.等级 || 1) + 8;
    chara(child).chara.基础攻击 = (chara(child).chara.基础攻击 || 10) + 10;
    chara(child).chara.基础防御 = (chara(child).chara.基础防御 || 10) + 10;
    chara(child).dungeon.攻击力 = chara(child).chara.基础攻击;
    chara(child).dungeon.防御力 = chara(child).chara.基础防御;
  }

  cmi_conflict_check(child, rand); // 冲突检查

  return child;
}

/**
 * cmi_settalent：按亲本构成选一档概率继承单项素质。
 */
function cmi_settalent(
  index,
  child,
  parent_a,
  parent_b = -1,
  rand = default_rand,
) {
  if (parent_id(parent_b) <= 0) {
    if (rand(4)) {
      era.set(
        `talent:${child}:${index}`,
        parent_talent(parent_a, index),
      );
    }
  } else if (parent_id(parent_a) === 0) {
    if (rand(3)) {
      era.set(
        `talent:${child}:${index}`,
        parent_talent(parent_b, index),
      );
    }
  } else if (rand(16)) {
    const value = rand(2)
      ? parent_talent(parent_a, index)
      : parent_talent(parent_b, index);
    era.set(`talent:${child}:${index}`, value);
  }
}

/**
 * cmi_mom_complex：按亲本的性别观与性格设置孩子的恋母/恋父一类情结。
 */
function cmi_mom_complex(child, parent, rand = default_rand) {
  const child_male = (era.get(`talent:${child}:122`) || 0) !== 0; // TALENT:男人
  const child_futa = (era.get(`talent:${child}:121`) || 0) !== 0; // TALENT:扶她

  if (parent_talent(parent, 82) && (child_male || child_futa)) {
    // 母亲讨厌男人，孩子是男人——不设情结
  } else if (parent_talent(parent, 79) && !child_male && !child_futa) {
    // 母亲讨厌女人，孩子是女人——不设情结
  } else {
    // 母性
    if (parent_talent(parent, 155) && rand(2)) {
      era.set(`talent:${child}:140`, 1); // 恋母情结
    }
    // 人妻（rand(3) 恰 == 1 才算命中，与另几处 rand(2) 的真值判定不同）
    if (parent_talent(parent, 157) && rand(3) === 1) {
      era.set(`talent:${child}:140`, 1); // 恋母情结
    }
    // 父性
    if (parent_talent(parent, 156) && rand(2)) {
      era.set(`talent:${child}:141`, 1); // 恋父情结
    }
    // 未熟或娇小 → 按亲本性别分派正太控/萝莉控
    const parent_male = (parent_talent(parent, 122) || 0) !== 0; // TALENT:男人
    const parent_futa = (parent_talent(parent, 121) || 0) !== 0; // TALENT:扶她
    if (
      (parent_talent(parent, 135) || parent_talent(parent, 100)) &&
      rand(3) === 1
    ) {
      if (parent_male || parent_futa) {
        era.set(`talent:${child}:143`, 1); // 正太控（父亲未熟娇小）
      } else {
        era.set(`talent:${child}:142`, 1); // 萝莉控（母亲未熟娇小）
      }
    }
  }
}

/**
 * cmi_conflict_check：按 PAIRS 表逐对检查互斥素质，两侧都在时随机清掉一侧。
 */
function cmi_conflict_check(child, rand = default_rand) {
  for (let pair = 0; pair < PAIRS.length / 2; pair += 1) {
    const left = PAIRS[pair * 2];
    const right = PAIRS[pair * 2 + 1];
    if (
      era.get(`talent:${child}:${left}`) &&
      era.get(`talent:${child}:${right}`)
    ) {
      if (rand(2)) {
        era.set(`talent:${child}:${left}`, 0);
      } else {
        era.set(`talent:${child}:${right}`, 0);
      }
    }
  }
  if (rand === default_rand) {
    resolve_talent_conflicts(child);
  }
  return child;
}

module.exports = {
  BOSS_MATERNAL_TRAITS,
  HERITABLE_APEX_TALENTS,
  HEROINE_MATERNAL_TRAITS,
  get_maternal_trait_config,
  SEMANTIC_CONFLICT_PAIRS,
  SLOT_CHILD_MOTHER_ID,
  SLOT_CHILD_PATH,
  SLOT_CHILD_SLAVE_DEMOTED,
  SLOT_PRENATAL_BAPTISM,
  apply_child_education,
  chara_make_inherit,
  pin_legacy_children,
  snapshot_parent,
  cmi_settalent,
  cmi_mom_complex,
  cmi_conflict_check,
  resolve_talent_conflicts,
  MATERNAL_COMBAT_TALENT_RANGES,
  maternal_combat_legacy,
};
