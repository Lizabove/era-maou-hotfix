const { is_non_combatant_wife, get_homefront_wife_boons, get_free_random_hero_slots } = require('#/chara/chara-category');
const {
  has_expedition_perk,
  is_combat_perk_active,
  get_active_expedition_perk_badges,
} = require('#/system/expedition-boss-perks');
const { get_siege_bonuses } = require('#/page/page-shop-siege');
const {
  SLOT_CONQUEST_GATE_MASK,
  st_up,
  get_current_stage_lv_cap,
} = require('#/dungeon/dungeon-lvup');
/**
 * @file 侵略画面：invasion() 的四条出兵路线与地上征服后菜单 + kyoten_event()
 *     的据点事件横幅 + invasion_event() 的 RAND:10 分发与三个中途事件 +
 *     invasion_check() 的结局判定（issue #117 魔力出兵；issue #118 结局判定
 *     本体与 ENDING_1 接入；issue #468 地上征服后菜单渲染与派发、campaign_menu
 *     接通；issue #503 怪物出兵 / 勇者掠夺两条路线；issue #504 勇者出兵路线与
 *     FORT / CHALLENGE 两分支；issue #505 地区续接与 start_campaign 的地区泛化）。
 *
 * 移植说明（有意偏离，均注明依据）：
 *   - CLEARLINE 局部重绘不镜像：ere 控制台是滚动视图，画面每次进入
 *     整屏重画（page-select-target 同款先例）；两个输入循环对无效输入
 *     只重问不重画，行为保留；
 *   - [999]/[1000] 旧版同行显示（叙述接等键，不换行）；ere 侧按钮是块级
 *     元素，拆成两个 printButton 各占一行，功能等价；
 *   - BARSTR 文本条 → era 原生进度条格（printMultiColumns 的 progress 格，
 *     page-train 先例）：barWidth 16 保住条后数值列（引擎缺省 24 会被
 *     el-col-0 吞掉，M155 的教训）；进度条标签按 AREA 取自 CAMPAIGN_REGIONS，
 *     为对齐 BAR 而在标签两侧写的全角空格一并丢弃（只留「侵攻度」
 *     「精灵族领域的侵攻度」这样的正文，与 #117 起的写法一致）；本路径无
 *     黄金样本（#108 接受），逐字锁随 #109 决定后补。SEIEI 战斗体的
 *     HP/气力条同款（`print_progress_line`）；
 *   - invasion_event() 的 RAND:10 分发**自 #503 起掷骰真分发**：#117 只
 *     做魔力路线时，三分支对 INV_TYPE == 1 一律「打印首档传闻后 RETURN -1」，
 *     掷不掷骰结果相同，故当时归约成直接调 SEIEI 分支。[0]/[3] 实现后
 *     INV_TYPE 取 0/3：CHALLENGE 的 `!= 0 && != 2 && != 3` 链对两者都放行；
 *     FORT 的 `FLAG:SINDO || INV_TYPE != 0 && ...` 按**同优先级左结合**（见
 *     invasion_event_fort 的注释）读成 `((FLAG:SINDO || INV_TYPE != 0) &&
 *     INV_TYPE != 2) && INV_TYPE != 3`——对 2/3 恒不早退、对 0 才看
 *     FLAG:SINDO，两条路线照样可达（已征服的 [3] 也进）。两分支真的可达，
 *     归约的依据当场失效，因此恢复真分发（#504 起三分支的行为体全部实现）；
 *   - **SINKOU 的按引用改写**：中途事件把 SINKOU 按引用参数传进传出，
 *     FORT/CHALLENGE 的强攻/潜入/绕路按比例削减它。ere 侧把
 *     `{sinkou, yusya_i}` 打包成 state 传进传出，`start_campaign()` 在调用
 *     后写回局部量再进侵攻結果共通；
 *   - **PRINTDATA / PRINTDATAL 的抽取**：等概率随机文本块由注入的 rand
 *     抽取、上界 = 块数（`printdata()`）——ere 侧无全局 RAND 序列（#117
 *     决议）；
 *   - [2] 出兵路线自 #504 起是真身（出兵流程 + 结果段）。结果段与
 *     #503 处理 [0]/[3] 时同一理由：不接就会掉进 [1] 的魔力结果段（打印
 *     「魔力爆发」并给魔王经验），是错误行为而不仅是缺功能；
 *   - **地区泛化（#505）**：`AREA`/`SINDO` 由 `CAMPAIGN_REGIONS` 表给出，
 *     各处按 AREA 分派的位置全部读表：出兵菜单标签、累加、四条结果段的
 *     地区名/已征服分支/进度条、invasion_ryouzyoku() 的地区号、kyoten_event()
 *     的实参。侵攻度读写 FLAG 侧（`flag:${AREA}`），**天神宫除外**：AREA=101
 *     的累加由 `add_region_progress` 双写 FLAG:101 与 EX_FLAG:101（2026-10-20
 *     天界终章 · 入口甲补齐 EX 侧写点，见该函数头注）；[0] 的已征服分支列
 *     全五个地区。FLAG:101/102
 *     与 K1/K2 的「口上存在标志」同槽（yml/Flag.yml 保留区外的 1xx 段），
 *     累加会覆盖口上标志、读 FLAG:102 会把口上的存在当成「已征服」——#102
 *     查明、ExFlag.yml 头注登记，写侧的重叠保留、由用例钉住；
 *   - [2] 候选条件的第三条：带队者必须是助手可的角色（CFLAG:0 == 2），
 *     其余一律排除，由 `brute_rejected` 的注释与用例钉住；
 *   - SEIEI 战斗体的两处退场检查都判（领军勇者，精锐部队）——「魔王侧
 *     获得胜利」的判断条件是精锐部队倒下，不是魔王被打残；
 *
 *   - kyoten_event() 的 ARG 2/3/4 三分支只有判定骨架：推进赋值整体被注释，
 *     不输出任何内容、不推进，状态字维持原样。三分支随地区续接（#505）可达：
 *     出兵结算尾的 AREA 可取 86/88/90，侵攻度有写入路径。状态字（FLAG:94/95/96）
 *     没有写点：94 号被挪作「人数上限阶梯」的判断条件，CHALLENGE 用的是
 *     EX_FLAG:95 位域；
 *
 *   - FORT 的 [3] 绕路支（勇者掠夺路线）掷 RAND:10：九成平安无事（体力
 *     ×9/10、直接 RETURN 0）、一成埋伏（RETURN 1），与怪物路线同构；
 *
 *
 *   - FORT/CHALLENGE 的 `LOCAL:3`（领军勇者的种族号）与 `LOCAL:12`（复现
 *     职业）都是局部量数组的元素，不是位运算；CHALLENGE 的职业在选区时
 *     就掷定下（早于位域检查的早退），顺序照此；
 *
 *   - SEIEI 战斗体的先制检查用 `SINKOU/2048+1`、伤害式用 `SINKOU/1024+1`
 *     ——两处除数不同是不对称的既有行为，有意不统一；
 *
 *   - 精锐部队的清退在扁平化（#21）下直接用角色号 18/19——
 *     `getAddedCharacters()` 是按角色号升序的名单、取不回「最后加入的一位」
 *   - RESTART 按「回到当前函数开头重新执行」语义（局部量不重置）处理：
 *     invasion() 的开头是按 FLAG:82 分派的征服后菜单，故用 RESTART 常量把
 *     信号透传给 invasion() 的外层循环，由那里重走「分派 → 菜单」（先例：
 *     page-chara-info-show.js 的返回 true 外层重画）；
 *   - %SAVESTR:MASTER%（魔王存档名）经 callname:0:-1 承载（#5 决议，
 *     utils/callname-utils），新档 =「你」；
 *   - 地上征服后菜单（post_conquest_menu，#468）：[0] 复用 start_campaign()
 *     （结算与返回值完全一致）；[4] ARCANA_FORT 接真身（#470，invasion 域跨域
 *     调用不受限）；[1]/[2]/[3]/[5] 自 #505 起按 CAMPAIGN_REGIONS 取
 *     AREA/SINDO 后汇入同一个 start_campaign()；
 *
 *   - [5] 天神宫的渲染与派发共用同一道 route_33 > 500 检查：按钮只在窗口
 *     内渲染，派发拒收窗口外的值，玩家看不到「可选却进不去」的按钮；
 *
 *   - [1001]（AGENT_MENU）是复制改名事故（#103 判定）、不排期——缺内容的
 *     入口随 #638 一并删除：键入 1001 落到 >=6 的拒收支重问；
 *
 *   - FORT 与 CHALLENGE 的选项按钮化（PR #53 的「子画面选项按钮化」通则）：
 *     引擎白名单先一步挡下未渲染的值，`!INRANGE(RESULT,1,3)` 等三处重问支
 *     在真引擎里不可达——结构保留作防御（page-intercept 的等级门同款
 *     处置）；
 *
 *   - barWidth / 连续空白：`怪物数量减少了10\%` 的 `\%` 是打印语法的转义，
 *     值是字面量 `10%`；叙述 + 等键的两段式输出按既有惯例并入一次 print
 *     （退场检查的三条溃败文案、FORT/CHALLENGE 的多处两段式）。
 *
 */

const era = require('#/era-electron');
const { with_music } = require('#/page/components/scene-music');
const { SCENE, with_scene } = require('#/page/components/scene-background');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { campaign_menu, show_campaign_boss_pokedex } = require('#/page/page-campaign');
// 【2026-10-27】魔界诱饵・XP 定向通缉令（真身：ere/invasion/invasion-bait.js）
const { bait_status_badge, invasion_bait_menu } = require('#/invasion/invasion-bait');
// 【2026-10-25】魔王当前的状态与地城概况共用（page-main-menu 的 draw_maou_status）
const { draw_maou_status } = require('#/page/page-main-menu');
const { change_screen } = require('#/page/components/screen-change');
const { life_list_item, resolve_life_list_cid } = require('#/page/page-life-list');
const { roster_numbers, sort_by_number } = require('#/chara/chara-portcflag');
const {
  claim_realm_conquest_gift,
  ending_1,
  ending_3,
  ending_4,
  ending_5,
  heaven_rescue,
} = require('#/event/event-ending');
const { get_enemy, MAX_CHARANUM } = require('#/event/enter-enemy');
const { karma } = require('#/chara/chara-stats');
const { add_chara_ex } = require('#/chara/chara-ex');
const { char_make, name_reset } = require('#/chara/char-make');
const { e_get, monster_data } = require('#/dungeon/monster-data');
const { party_char_del } = require('#/dungeon/dungeon-party');
const { arcana_fort } = require('#/invasion/invasion-arcana-fort');
// 狂王线（2026-10-23）：狂王城独立剧情副本
const { kyouou_castle } = require('#/event/event-kyouou');
const { invasion_ryouzyoku } = require('#/invasion/invasion-ravish');
const { prompt_special_crystal_record } = require('#/system/stronghold/sell-video');

const KYOTEN_REALM_NAMES = {
  1: '人间界',
  2: '精灵族的领域',
  3: '龙之山脉',
  4: '天界',
};

/** 侵略战地/阶段突破/魔王英姿通用随军水晶录制提示（无水晶或无魔力源时静默跳过）。 */
async function prompt_invasion_crystal({
  kind,
  region_name,
  detail,
  sinkou = 0,
  stage_num = 1,
}) {
  if (kind === 'ravish') {
    const public_gold = Math.min(8000, Math.max(1200, Math.floor((sinkou || 0) / 2)));
    return prompt_special_crystal_record({
      prompt_line: `前线魔物军团的凌辱狂欢正酣，是否用随军录像水晶记录下这幕战地实况？`,
      private_label: `随军水晶摄录并私藏（消耗1份魔力源，入影像水晶球棚重温）`,
      public_label: `摄录并刻录母晶流通（消耗1份魔力源，入棚 + 可投放库存+1 + 版权收益 ${public_gold} G）`,
      private_title: `【私藏·战地】${region_name}·${detail}凌辱实录`,
      public_title: `【战地实录】${region_name}·${detail}凌辱纪实`,
      who: `${region_name}前线（${detail}）`,
      tags: ['侵略纪实', '战场凌辱', '魔物玩弄', region_name],
      private_flavor: `随军魔晶将硝烟中肆虐的魔物狂欢逐帧封存，你将其收归寝宫暗格，留待战后独赏。`,
      public_flavor: `这颗充满冲击力的战地实录母晶迅速送往魔城工坊复制，引得四方好事者争相传阅。`,
      public_gold,
    });
  }
  if (kind === 'stage') {
    const public_gold = 2000 + Math.max(1, Number(stage_num) || 1) * 1000;
    return prompt_special_crystal_record({
      prompt_line: `魔王军刚刚达成【${region_name}·${detail}】的阶段突破，是否启动随军录像水晶铭刻这一历史时刻？`,
      private_label: `水晶铭刻并私藏（消耗1份魔力源，入影像水晶球棚重温）`,
      public_label: `刻录宣威母晶（消耗1份魔力源，入棚 + 可投放库存+1 + 威望+1 + 收益 ${public_gold} G）`,
      private_title: `【私藏·破关】${region_name}·${detail}`,
      public_title: `【阶段突破】${region_name}·${detail}`,
      who: `${region_name}·${detail}`,
      tags: ['侵略纪实', '阶段突破', region_name],
      private_flavor: `黑底红纹战旗插上防线的震撼画面被魔晶完整锁入，静静化作征伐记忆里的一枚勋章。`,
      public_flavor: `捷报影像被刻录成宣威母晶送回魔城，四境势力很快便会目睹这道不可阻挡的攻城狂潮。`,
      public_gold,
      public_prestige: 1,
    });
  }
  const is_gauntlet = String(detail || '').includes('破界决战');
  const public_gold = is_gauntlet ? 5000 : 2500;
  const public_prestige = is_gauntlet ? 2 : 1;
  return prompt_special_crystal_record({
    prompt_line: `魔王大人亲临阵前大显神威（${detail}），是否用录像水晶拍下这绝佳的魔王英姿？`,
    private_label: `水晶收录并私藏（消耗1份魔力源，入影像水晶球棚重温）`,
    public_label: `刻录魔王宣威母晶（消耗1份魔力源，入棚 + 可投放库存+1 + 威望+${public_prestige} + 收益 ${public_gold} G）`,
    private_title: `【私藏·魔王英姿】${region_name}·${detail}`,
    public_title: `【魔王英姿】${region_name}·${detail}`,
    who: `${chara_nickname(0)}（${region_name}）`,
    tags: is_gauntlet
      ? ['侵略纪实', '魔王英姿', '破界决战', region_name]
      : ['侵略纪实', '魔王英姿', region_name],
    private_flavor: `晶核忠实记录了魔王亲临阵前、一锤定音的绝世风姿，你将这颗私藏影像收入寝宫。`,
    public_flavor: `魔王亲征的威武身影随母晶传遍魔城内外，全军士气与威望随之节节攀升！`,
    public_gold,
    public_prestige,
  });
}
const { chara } = require('#/facade/chara');
const { ptj_dispatch_state } = require('#/system/bank-ptj');
const { is_pending_removal } = require('#/event/event-execution-common');
const { apply_preset_stats } = require('#/chara/preset-stats');
const { chara_callname, chara_nickname } = require('#/utils/callname-utils');
const { is_chara_owned, snapshot_chara, restore_chara } = require('#/utils/chara-snapshot');
// 【悬赏 2026-10-24 P1】事件上报
const { quest_report } = require('#/system/quest-bus');
const { NBSP, pad_left } = require('#/utils/display-width'); // #577：对齐补位 NBSP 化
const { with_style } = require('#/utils/text-style');
const { emit_invasion_ui, emit_story_scene_ui } = require('#/utils/subpage-ui-payload');
const { log_caught_error } = require('#/utils/safe-catch');
const { equip_database } = require('#/system/equip/equip-lookup');
const { equip_powerup, apply_low_hp_ring_opening } = require('#/system/equip/equip-check');

/**
 * RESTART 语义的 ere 侧信号（control-flow.md:376-377「回到当前函数开头重新
 * 执行」；`#DIM` 局部量不随 RESTART 重置见 user-defined-variables.md 的
 * 局部变量一节）。invasion() 的开头按 FLAG:82 分派，
 * 所以信号一路透传到 invasion() 的外层循环——那里重走「FLAG:82 分派 →
 * 菜单」，与 RESTART 语义等价（含「征服后菜单的 [0] 出发时回到征服后
 * 菜单」这一写法）。
 */
const RESTART = Symbol('restart');

/** 每页角色数（`#DIM NUM_PAGE = 26`） */
const NUM_PAGE = 26;

/** 出兵菜单的怪物门槛（`MON_NUM < 600`） */
const MONSTER_THRESHOLD = 600;

/** 进度条的条宽（< 24，否则引擎 el-col-0 吞掉条后数值列，见文件头） */
const BAR_WIDTH = 16;

/**
 * 出兵目标的地区表（RESULT → AREA/SINDO 下标对，连同各处按 AREA
 * 分派所需的派生值）。键是地上征服后菜单的输入值 RESULT；
 * [4] 是 ARCANA_FORT 单独一支，不在本表。
 *
 * `area`/`sindo` 沿用同名 `#DIM` 局部量的命名（AREA/SINDO 本就是对应
 * FLAG 下标的名字）；
 * `campaign_label` 是出兵菜单的进度条标签、`result_label` 是结果段的
 * 标签、`name` 是结果段里的地区名、`ravish_area` 是 invasion_ryouzyoku()
 * 的地区号、`kyoten_arg` 是 kyoten_event() 的实参（**没有天神宫分支**，
 * 故为 null）。
 *
 * 侵攻度读写 FLAG 侧（`flag:${AREA}`），天神宫例外——`add_region_progress`
 * 对 AREA=101 双写 FLAG:101 与 EX_FLAG:101，`region_progress()` 对天神宫
 * 走 `era_exflag.shrine_progress()`（两槽取较大值）。写侧 FLAG:101/102 与
 * K1/K2 的「口上存在标志」同槽（yml/Flag.yml 保留区外的 1xx 段）——累加会
 * 覆盖口上标志、读 FLAG:102 会把口上的存在当成「已征服」。这个重叠随 #102
 * 登记保留、不另迁槽位。
 */
const AREA_MAX_PROGRESS = {
  81: 10000,
  86: 20000,
  88: 35000,
  90: 50000,
  101: 50000,
};

function region_max_progress(region) {
  if (!region) return 10000;
  if (typeof region === 'number') return AREA_MAX_PROGRESS[region] || 10000;
  return region.max_progress || AREA_MAX_PROGRESS[region.area] || 10000;
}

/**
 * 单次侵攻战利品平方根软上限折算（v0.9.3）
 */
function calc_soft_capped_spoils(raw_gold, area = 81) {
  const base_thresholds = {
    81: 15000,
    86: 25000,
    88: 35000,
    90: 50000,
    101: 60000,
  };
  const clara_t1 = has_expedition_perk(2, false);
  const mult = clara_t1 ? 1.35 : 1.0;
  const threshold = Math.floor((base_thresholds[area] || 15000) * mult);
  if (raw_gold <= threshold) return raw_gold;
  const overflow = Math.floor(Math.sqrt((raw_gold - threshold) * 2500) * mult);
  return threshold + overflow;
}

const CAMPAIGN_REGIONS = {
  0: {
    area: 81,
    sindo: 82,
    max_progress: 10000,
    name: '人间界',
    campaign_label: '侵攻度',
    result_label: '侵攻度',
    ravish_area: 1,
    kyoten_arg: 1,
  },
  1: {
    area: 86,
    sindo: 87,
    max_progress: 20000,
    name: '精灵族的领域',
    campaign_label: '精灵族领域的侵攻度',
    result_label: '精灵族的领域　侵攻度',
    ravish_area: 2,
    kyoten_arg: 2,
  },
  2: {
    area: 88,
    sindo: 89,
    max_progress: 35000,
    name: '龙之山脉',
    campaign_label: '龙之山脉的侵攻度',
    result_label: '龙之山脉　侵攻度',
    ravish_area: 3,
    kyoten_arg: 3,
  },
  3: {
    area: 90,
    sindo: 91,
    max_progress: 50000,
    name: '天界',
    campaign_label: '天界的侵攻度',
    result_label: '天界　侵攻度',
    ravish_area: 4,
    kyoten_arg: 4,
  },
  5: {
    area: 101,
    sindo: 102,
    max_progress: 50000,
    name: '天神宫',
    campaign_label: '天神宫的侵攻度',
    result_label: '天神宫　侵攻度',
    ravish_area: 5,
    kyoten_arg: 5,
  },
};

/** 人间界：未征服时 invasion() 直接进的那一支（出兵菜单的 ELSE，AREA=81） */
const HUMAN_WORLD = CAMPAIGN_REGIONS[0];

/**
 * [0] 怪物路线的已征服分支（强制征收 ×10 + 封顶）适用的五个地区；不在列的
 * 地区落 ELSE 战利品分支、不封顶。
 */
const MONSTER_CONQUERED_AREAS = [81, 86, 88, 90, 101];

/**
 * 侵攻度的读点：一律读 FLAG 侧（`flag:${region.area}`），与累加同表。
 *
 * **天神宫（AREA=101）例外**：它有两个落点——FLAG:101 与 EX_FLAG:101 由
 * `add_region_progress` 双写，而 FLAG:101 与 K1 口上的「口上存在_1」同槽，
 * 口上侧会把它改写成 1/0（#102 登记的撞位）。故天神宫的读点走
 * `era_exflag.shrine_progress()`（两者取较大值，单一真源在 era-exflag.js），
 * 其余地区仍读 `flag:${area}`。
 *
 * 地址是模板串：AREA 本来就是按地区取的变量，domain-check 的属主判定对
 * 动态下标不适用（tools/domain-check.mjs 头注的「动态下标静态无法判定
 * 属主，只计数不判定」）。
 *
 * @param {object} region 地区条目
 * @returns {number} 该地区的侵攻度（未声明下标按 0 处理，见 issue #13）
 */
function region_progress(region) {
  if (region.area === 101) {
    return era_exflag.shrine_progress();
  }
  return era.get(`flag:${region.area}`) || 0;
}

/**
 * 侵攻度累加 + 封顶。写 FLAG:AREA（AREA=101 时即 FLAG:101——与 K1 口上的
 * 存在标志同槽，这个重叠随 #102 登记保留：天神宫的出兵会覆盖该标志，
 * 读 FLAG:102 会把口上的存在当成「已征服」）。
 *
 * **天神宫（AREA=101）双写**（2026-10-20 天界终章 · 入口甲）：
 *   - FLAG:101：出兵 UI 的进度条、五个地区通用账；
 *   - EX_FLAG:101：天神宫侵攻度的原定槽（`era-exflag.js` 的 shrine_invasion），
 *     也是 `endcheck_godness_sky_temple` / 终章判定要看的那一格——只写
 *     FLAG 侧会让「UI 涨了、剧情看不到」（#102 的三个死点之一）。
 * 累加的基数取 `era_exflag.shrine_progress()`（两槽较大值），于是 K1 口上
 * 把 FLAG:101 写回 1 的那次不会把天神宫进度打回 1 + 本次增量。
 *
 * @param {object} region 地区条目
 * @param {number} gained 本次增量（SINKOU，掠夺路线是 SINKOU / 20）
 */
/**
 * 侵攻等级补正（v1.0.7 防膨胀平方根曲线）：
 * 50 级前每级 +1%，50 级后按平方根平滑递增，保留成长正反馈同时消除 Lv.400+ x8.0 指数爆炸。
 * @param {number} lv 角色等级
 * @param {number} [slope=12] 50级后平方根斜率（魔王 12 / 魔将勇者 10）
 * @returns {number} 百分比倍率（100 = x1.00）
 */
function calc_lv_invasion_bonus(lv, slope = 12) {
  const safe_lv = Math.max(0, Math.floor(Number(lv) || 0));
  if (safe_lv <= 50) return 100 + safe_lv;
  return 150 + Math.floor(Math.sqrt(safe_lv - 50) * slope);
}

/**
 * 界域纵深防线阻抗与单次推进软上限（v1.0.7）：
 * 保证每张主线大地图正常练度需 6~7 次推平（魔将主力满配极限 5 次），绝不 1~2 拳轰穿；
 * 溢出军势按平方根转化为关隘破甲威压（overcharge_atk_bonus）反哺守将决战。
 * @param {object} region 地区条目
 * @param {number} raw_gained 原始推进增量
 * @param {number} inv_type 出兵模式（0=怪海 1=魔力 2=魔将 3=掠夺）
 * @returns {{ eff_gained: number, overflow: number, overflow_atk_bonus: number, max_prog: number }}
 */
function calc_effective_progress_gain(region, raw_gained, inv_type) {
  const max_prog = region_max_progress(region);
  const raw = Math.max(0, Math.floor(Number(raw_gained) || 0));
  let soft_ratio = 0.14;
  let hard_ratio = 0.18;
  if (inv_type === 2) {
    soft_ratio = 0.15;
    hard_ratio = 0.22;
  } else if (inv_type === 3) {
    soft_ratio = 0.04;
    hard_ratio = 0.06;
  }
  const soft_cap = Math.max(1, Math.floor(max_prog * soft_ratio));
  const hard_cap = Math.max(soft_cap, Math.floor(max_prog * hard_ratio));
  if (raw <= soft_cap) {
    return { eff_gained: raw, overflow: 0, overflow_atk_bonus: 0, max_prog };
  }
  const excess = raw - soft_cap;
  const bonus = Math.floor(Math.sqrt(excess * (hard_cap - soft_cap) * 0.12));
  const eff_gained = Math.min(hard_cap, soft_cap + bonus);
  const overflow = Math.max(0, raw - eff_gained);
  const overflow_atk_bonus =
    overflow > 0 ? Math.min(120, Math.max(5, Math.floor(Math.sqrt(overflow) * 0.45))) : 0;
  return { eff_gained, overflow, overflow_atk_bonus, max_prog };
}

/** exflag:9037 每界 4-bit 围城削甲位移表（0..10 层，每层 -5% DEF，上限 -50%） */
const REALM_SHRED_SHIFT = Object.freeze({
  81: 0,
  86: 4,
  88: 8,
  90: 12,
  101: 16,
});

/** 各界 99.99% 溢出侵攻力余数累积槽（cflag:0:9456..9460） */
const REALM_OVERFLOW_REM_CFLAG = Object.freeze({
  81: 9456,
  86: 9457,
  88: 9458,
  90: 9459,
  101: 9460,
});

function load_war_prep_module() {
  try {
    return require('#/page/page-war-prep');
  } catch (_) {
    return null;
  }
}

function get_war_prep_summary_safe() {
  const wp = load_war_prep_module();
  if (wp && typeof wp.get_war_prep_summary === 'function') {
    try {
      return String(wp.get_war_prep_summary() || '');
    } catch (_) {
      return '';
    }
  }
  return '';
}

function consume_war_prep_buffs_safe() {
  const wp = load_war_prep_module();
  if (wp && typeof wp.consume_war_prep_buffs === 'function') {
    try {
      const raw = wp.consume_war_prep_buffs();
      if (raw && typeof raw === 'object') {
        return {
          armor_oil: Boolean(raw.armor_oil),
          calm_water: Boolean(raw.calm_water),
          aegis_potion: Boolean(raw.aegis_potion),
          heal_flask: Boolean(raw.heal_flask),
        };
      }
    } catch (_) {
      /* 兜底 */
    }
  }
  return {
    armor_oil: false,
    calm_water: false,
    aegis_potion: false,
    heal_flask: false,
  };
}

function get_unrest_penalty_safe() {
  try {
    const gov = require('#/system/stronghold/realm-governance');
    if (gov && typeof gov.get_unrest_invasion_penalty === 'function') {
      const res = gov.get_unrest_invasion_penalty();
      if (res && typeof res === 'object') {
        return {
          unrest_cnt: Math.max(0, Number(res.unrest_cnt) || 0),
          progress_mult: Number(res.progress_mult) > 0 ? Number(res.progress_mult) : 1,
          loss_mult: Number(res.loss_mult) > 0 ? Number(res.loss_mult) : 1,
          temple_dr_pct: Math.max(0, Math.min(80, Number(res.temple_dr_pct) || 0)),
        };
      }
    }
  } catch (_) {
    /* 兜底 */
  }
  return { unrest_cnt: 0, progress_mult: 1, loss_mult: 1, temple_dr_pct: 0 };
}

function is_realm_conquered(region) {
  if (!region) return false;
  if (region.area === 101) {
    return (
      (era_exflag.heaven_finale_stage || 0) >= 1 ||
      (era_exflag.shrine_stage || 0) >= 4
    );
  }
  return (era.get(`flag:${region.sindo}`) || 0) !== 0;
}

function is_final_boss_ready(region) {
  if (!region) return false;
  if (is_realm_conquered(region) || !REALM_FINAL_BOSS_ROSTERS[region.area]) {
    return false;
  }
  const cur = region_progress(region);
  const max_p = region_max_progress(region);
  if (cur >= max_p - 1) return true;
  // 兼容旧版换日敌军反攻把 99.99% 硬锁(max-1)误扣 1..99 点的既有存档（如 9998/10000）
  const rem_slot = REALM_OVERFLOW_REM_CFLAG[region.area];
  const has_siege_lock =
    get_realm_siege_shred_stacks(region.area) > 0 ||
    (rem_slot && (era.get(`cflag:0:${rem_slot}`) || 0) > 0);
  return cur >= max_p - 99 || (has_siege_lock && cur >= max_p - 100);
}

function get_realm_siege_shred_stacks(area) {
  const shift = REALM_SHRED_SHIFT[area];
  if (shift === undefined) return 0;
  const bits = Number(era.get('exflag:9037') || 0);
  return Math.min(10, (bits >>> shift) & 0xf);
}

function set_realm_siege_shred_stacks(area, stacks) {
  const shift = REALM_SHRED_SHIFT[area];
  if (shift === undefined) return;
  const clamped = Math.max(0, Math.min(10, Math.floor(Number(stacks) || 0)));
  const bits = Number(era.get('exflag:9037') || 0);
  const next = (bits & ~(0xf << shift)) | (clamped << shift);
  era.set('exflag:9037', next);
}

function add_realm_siege_overflow(region, overflow_points) {
  const max_prog = region_max_progress(region);
  const step = Math.max(300, Math.floor(max_prog * 0.05));
  const cur_stacks = get_realm_siege_shred_stacks(region.area);
  const rem_slot = REALM_OVERFLOW_REM_CFLAG[region.area];
  const prev_rem = rem_slot ? Number(era.get(`cflag:0:${rem_slot}`) || 0) : 0;
  const total_ovf = prev_rem + Math.max(0, Math.floor(Number(overflow_points) || 0));
  const gained_stacks = Math.floor(total_ovf / step);
  const next_stacks = Math.min(10, cur_stacks + gained_stacks);
  const next_rem = next_stacks >= 10 ? 0 : total_ovf % step;
  if (rem_slot) {
    era.set(`cflag:0:${rem_slot}`, next_rem);
  }
  set_realm_siege_shred_stacks(region.area, next_stacks);
  return {
    cur_stacks,
    new_stacks: next_stacks,
    added_stacks: Math.max(0, next_stacks - cur_stacks),
    rem: next_rem,
    step,
  };
}

function add_region_progress(region, gained, opts = {}) {
  const base =
    region.area === 101
      ? era_exflag.shrine_progress()
      : era.get(`flag:${region.area}`) || 0;
  let max_prog = region_max_progress(region);
  // 【方案C1】天神宫 80%（40,000/50,000）四圣灵结界门控：未拔除全部 4 座圣灵骑士堡垒（flag:92 === 15）前，天神宫侵攻度锁在 40,000
  const fort_mask = era.get('flag:92') || 0;
  const is_live_campaign =
    (era.get('cflag:0:9') || 0) > 0 ||
    Boolean(era.version && era.version.engine !== undefined);
  if (region.area === 101 && fort_mask !== 15 && is_live_campaign && base + gained > 40000) {
    max_prog = Math.max(base, 40000);
    const fort_cnt =
      ((fort_mask & 1) ? 1 : 0) +
      ((fort_mask & 2) ? 1 : 0) +
      ((fort_mask & 4) ? 1 : 0) +
      ((fort_mask & 8) ? 1 : 0);
    era.print(
      `【四圣灵护界大阵 / 终局结界阻断】天神宫侵攻度已推至 40,000 / 50,000（80%）！神殿中枢被东西南北四座【圣灵骑士堡垒】的法则锁链护持，须先在 [109] -> [4] 拔除全部 4 座圣灵骑士堡垒（当前已拔除 ${fort_cnt}/4 座），方能轰碎最后 10,000 点神圣结界直取天阙！`,
    );
  }
  // v1.2.0 界域 99.99% -> 100% 硬锁 + 溢出侵攻力累计换算为 exflag:9037 围城削甲层数
  const full_max = region_max_progress(region);
  const hard_lock_cap = full_max - 1;
  const extra_ovf = Math.max(0, Math.floor(Number(opts.extra_overflow) || 0));
  if (
    !opts.bypass_boss_lock &&
    !is_realm_conquered(region) &&
    max_prog >= full_max &&
    (base + gained >= full_max || base >= hard_lock_cap)
  ) {
    const capped_lock = Math.min(hard_lock_cap, Math.max(base, Math.min(base + gained, hard_lock_cap)));
    era.set(`flag:${region.area}`, capped_lock);
    if (region.area === 101) {
      era.set('exflag:101', capped_lock);
    }
    const boss_entry_hint =
      era_flag.human_realm_fallen !== 0
        ? `[109] 侵略 -> ${region.name} -> [6] 决战关底大将`
        : '[109] 侵略 -> [6] 决战关底大将';
    const overflow_from_cap = Math.max(0, base + gained - hard_lock_cap) + extra_ovf;
    if (overflow_from_cap > 0) {
      const shred = add_realm_siege_overflow(region, overflow_from_cap);
      const next_hint =
        shred.new_stacks < 10
          ? `，距下层削甲还差 ${Math.max(1, shred.step - shred.rem)} 点`
          : '，已达削甲上限';
      era.print(
        `【破界硬锁 99.99% / 围城削甲】${region.name}外围防线已全部瓦解，关底大将正在最终要塞死守！本次溢出侵攻力 ${overflow_from_cap} 点转化为围城削甲（当前 ${shred.new_stacks}/10 层，关底全员 DEF -${shred.new_stacks * 5}%${next_hint}）。请前往 ${boss_entry_hint} 正式破界！`,
      );
    } else {
      const cur_s = get_realm_siege_shred_stacks(region.area);
      era.print(
        `【破界硬锁 99.99%】${region.name}已兵临城下（当前围城削甲 ${cur_s}/10 层，关底全员 DEF -${cur_s * 5}%），请前往 ${boss_entry_hint} 正式破界！`,
      );
    }
    return;
  }
  const capped = Math.min(base + gained, max_prog);
  era.set(`flag:${region.area}`, capped); // 封顶
  if (region.area === 101) {
    era.set('exflag:101', capped); // 天神宫：EX 侧同值双写（封顶一致）
  }
}

/** RAND:N（0..N-1）的缺省随机源（同族模块同款；各函数以 rand 为注入名） */
function default_rand(n) {
  return Math.floor(Math.random() * n);
}

/** GETBIT(X, n)：FLAG:5 用到位 32+，位运算在 JS 里按 32 位截断会溢出，改算术 */
function getbit(value, bit) {
  return Math.floor((value || 0) / 2 ** bit) % 2;
}

/**
 * `TIMES 整数, 小数` 的等价物：乘完截断小数部分。旧引擎的双精度与 JS
 * 同为 IEEE 754，两边逐位同值（sengen_video 的 ×1.20/×1.60、sengen_video_bonus
 * 的 ×1.10/×1.20/×0.80 共十二处）。
 * @param {number} value 整数原值
 * @param {number} factor 小数倍率
 * @returns {number} 截断后的整数
 */
function times(value, factor) {
  return Math.floor(value * factor);
}

/**
 * 数值型 INPUT 的读数（本文件九处：sengen_video 内的六处，
 * post_conquest_menu 与 start_campaign 各一处菜单读数，以及 #503 的
 * pick_hero 一处列表选人）。
 *
 * 引擎 `era.input()` 与旧引擎的 `INPUT` 有两处差异（镜像见
 * test/helpers/era-fixture.js 的 #151/G6，`getNumber(val)` 即 `Number(val)`、
 * 解析失败原样返回）：
 *   - **空输入归一成 0**——`INPUT` 没有默认值时会在引擎层原地重问，
 *     游戏层永远看不到空值；ere 侧区分不出「空」与「显式键入 0」，两者都走
 *     `RESULT == 0` 那一支；
 *   - **非数字串原样回传**（字符串），而 `INPUT` 侧的 `RESULT` 恒为数值——不归一
 *     就会让 `count` 变成 NaN：`count > stock` 恒假、直接被当合法数量收下，
 *     随后 `EX_FLAG:9011 += count` 把 NaN 写进存档变量。
 *
 * @returns {Promise<number>} 输入值；空输入与非数字一律归一到 0
 */
async function number_input(config) {
  const value = config ? await era.input(config) : await era.input();
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

/**
 * `FORMAT {值,N}` 的定宽：位数不足补半角空格（右对齐；数字是半角，
 * 与全角算两格的规则无关）。
 * @param {number} value 数值
 * @param {number} width 显示位数
 * @returns {string}
 */
function pad_number(value, width) {
  return pad_left(String(value), width);
}

// kyoten_event 的星号横幅（含全角空格的手工对齐）
const BANNER_STAR =
  '*******************************************************************************************';
const BANNER_BLANK =
  '*********　　　　　　　　　　　　　　　　　　　　　　　　　　　　　　　　　　　　**********';
const KYOTEN_BANNERS = {
  占领了村庄:
    '*********　　　　　　　　　　　　　　　占领了村庄　　　　　　　　　　　　　　　　**********',
  占领了港口:
    '*********　　　　　　　　　　　　　　　占领了港口　　　　　　　　　　　　　　　　**********',
  攻陷了堡垒:
    '*********　　　　　　　　　　　　　　　攻陷了堡垒　　　　　　　　　　　　　　　　**********',
  占领了街道:
    '*********　　　　　　　　　　　　　　　占领了街道　　　　　　　　　　　　　　　　**********',
  占领了城市:
    '*********　　　　　　　　　　　　　　　占领了城市　　　　　　　　　　　　　　　　**********',
  人间界的军队占领了村庄:
    '*********　　　　　　　　　　　　人间界的军队占领了村庄　　　　　　　　　　　　　**********',
  人间界的军队占领了港口:
    '*********　　　　　　　　　　　　人间界的军队占领了港口　　　　　　　　　　　　　**********',
  人间界的军队攻陷了堡垒:
    '*********　　　　　　　　　　　　人间界的军队攻陷了堡垒　　　　　　　　　　　　　**********',
  人间界的军队占领了街道:
    '*********　　　　　　　　　　　　人间界的军队占领了街道　　　　　　　　　　　　　**********',
  人间界的军队占领了城市:
    '*********　　　　　　　　　　　　人间界的军队占领了城市　　　　　　　　　　　　　**********',
};

/**
 * 一行「标签 + 进度条 + 数值」（BARSTR/BAR 的等价物，偏离说明见文件头）。
 * @param {string} label 行首标签
 * @param {number} value 当前进度
 * @param {number} max 满刻度
 */
function print_progress_line(label, value, max) {
  era.printMultiColumns([
    {
      type: 'progress',
      percentage: max > 0 ? Math.min(100, (100 * value) / max) : 0,
      inContent: label,
      outContent: ` ${value}/${max}`,
      config: { barWidth: BAR_WIDTH },
    },
  ]);
}

/**
 * kyoten_event 四个分支共用的状态推进链（人间界分支与另外三个分支的
 * 十档判定结构相同）：命中档给下一档号，未命中返回原档。ELSEIF 链化成一串
 * 提前 return，语义与「命中即止」相同。
 *
 * @param {number} progress 该领域的侵攻度
 * @param {number} stage 该领域的侵略事件状态字
 * @returns {number} 下一档；等于 stage 即未命中任何档
 */
function kyoten_next_stage(progress, stage) {
  if (progress >= 2000 && stage === 0) return 1;
  if (progress >= 4000 && stage === 1) return 2;
  if (progress >= 6000 && stage === 2) return 3;
  if (progress >= 8000 && stage === 3) return 4;
  if (progress >= 10000 && stage === 4) return 5;
  if (progress <= 500 && stage === 1) return 0;
  if (progress <= 2000 && stage === 2) return 1;
  if (progress <= 4000 && stage === 3) return 2;
  if (progress <= 6000 && stage === 4) return 3;
  if (progress <= 8000 && stage === 5) return 4;
  return stage;
}

/**
 * kyoten_event：据点事件横幅。
 *
 * arg == 1（人间界）的完整状态机：侵攻度跨 2000/4000/6000/8000/10000 逐档
 * 推进 FLAG:93，回落到 500/2000/4000/6000/8000 以下时逐档回退，命中的档打
 * 七行横幅并写回状态字。
 *
 * arg == 2/3/4（精灵/龙/天界）三分支只有判定骨架：推进赋值整体被注释、状态字
 * 恒 0，不输出任何内容、也不推进——状态字维持原样，出兵结算的侵攻度照算。
 * 三分支随地区续接（#505）可达：出兵结算尾的 AREA 可取 86/88/90，侵攻度有
 * 写入路径。三分支的状态字（FLAG:94/95/96）没有写点：94 号被挪作「人数上限
 * 阶梯」的判断条件，CHALLENGE 用的是 EX_FLAG:95 位域。
 *
 * @param {number} arg 地区编号：1=人间界、2=精灵、3=龙、4=天界（0 与 5 及以上空转）
 * @returns {Promise<0>} 恒 RETURN 0
 */
const MILESTONE_ARMY_BOOST_TABLE = {
  // v1.0.7：严格单调递增（4→6→8→10→12→14→16→18→20→22→26→30，全12档合计+186级，80%效率硬核校准）
  0: { label: '人间界 40% 边境重甲防线', lv_add: 4, stat_add: 4, hp_add: 100 },
  1: { label: '人间界 80% 王都近卫防线', lv_add: 6, stat_add: 5, hp_add: 120 },
  100: { label: '人间界 100% 彻底臣服', lv_add: 8, stat_add: 6, hp_add: 150 },
  2: { label: '精灵之森 40% 翠冠游侠防线', lv_add: 10, stat_add: 8, hp_add: 180 },
  3: { label: '精灵之森 80% 世界树卫戍防线', lv_add: 12, stat_add: 10, hp_add: 220 },
  101: { label: '精灵之森 100% 彻底臣服', lv_add: 14, stat_add: 12, hp_add: 260 },
  4: { label: '龙之山脉 40% 赤鳞龙血防线', lv_add: 16, stat_add: 14, hp_add: 300 },
  5: { label: '龙之山脉 80% 古龙祭坛防线', lv_add: 18, stat_add: 16, hp_add: 340 },
  102: { label: '龙之山脉 100% 彻底臣服', lv_add: 20, stat_add: 18, hp_add: 380 },
  6: { label: '天界 40% 四翼权天使防线', lv_add: 22, stat_add: 22, hp_add: 450 },
  7: { label: '天界 80% 六翼座天使防线', lv_add: 26, stat_add: 25, hp_add: 500 },
  103: { label: '天界 100% 彻底臣服', lv_add: 30, stat_add: 30, hp_add: 600 },
  8: { label: '天神宫 40% 外苑圣堂防线', lv_add: 20, stat_add: 25, hp_add: 500 },
  9: { label: '天神宫 80% 至高圣座防线', lv_add: 25, stat_add: 30, hp_add: 600 },
  104: { label: '天神宫 100% 彻底臣服', lv_add: 30, stat_add: 30, hp_add: 600 },
};

async function grant_conquest_milestone_army_boost(milestone_key, rand = default_rand) {
  const cfg = MILESTONE_ARMY_BOOST_TABLE[milestone_key];
  if (!cfg) return;
  const bit_idx = milestone_key >= 100 ? 10 + (milestone_key - 100) : milestone_key;
  const mask = Number(era.get(`cflag:0:${SLOT_CONQUEST_GATE_MASK}`) || 0);
  if ((mask & (1 << bit_idx)) !== 0) return;
  era.set(`cflag:0:${SLOT_CONQUEST_GATE_MASK}`, mask | (1 << bit_idx));

  const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
  const medal_add = milestone_key >= 100 ? 2 : 1;
  let boosted_count = 0;

  for (const cid of added) {
    const state = era.get(`cflag:${cid}:1`) || 0;
    // 惠及魔王本体及所有城内角色（排除地城侵攻中的野生勇者 state===2 与被狂王俘虏在外的角色 state===9），取消已陷落门槛
    const is_in_castle = cid === 0 || (state !== 2 && state !== 9);
    if (!is_in_castle) continue;

    const cap = get_current_stage_lv_cap(cid).cap;
    for (let i = 0; i < cfg.lv_add; i += 1) {
      if ((era.get(`cflag:${cid}:9`) || 0) < cap) {
        st_up(cid, rand);
      }
    }
    chara(cid).chara.基础攻击 += cfg.stat_add;
    chara(cid).chara.基础防御 += cfg.stat_add;
    chara(cid).dungeon.攻击力 = chara(cid).chara.基础攻击;
    chara(cid).dungeon.防御力 = chara(cid).chara.基础防御;
    era.add(`maxbase:${cid}:0`, cfg.hp_add);
    era.add(`maxbase:${cid}:1`, cfg.hp_add);
    era.set(`base:${cid}:0`, era.get(`maxbase:${cid}:0`));
    era.set(`base:${cid}:1`, era.get(`maxbase:${cid}:1`));
    if (cid > 0) {
      era.add(`exp:${cid}:81`, medal_add);
      try {
        require('#/system/equip/weapon-restore').weapon_restore(cid);
      } catch (_) {
        /* 兜底 */
      }
    }
    boosted_count += 1;
  }

  if (milestone_key >= 100) {
    era.add('maxbase:0:0', 1000);
    era.add('maxbase:0:1', 1000);
    era.set('base:0:0', era.get('maxbase:0:0'));
    era.set('base:0:1', era.get('maxbase:0:1'));
  }

  const new_maou_cap = get_current_stage_lv_cap(0).cap;
  const new_sub_cap = get_current_stage_lv_cap(1).cap;
  era.drawLine();
  await era.printAndWait(`【魔界威权晋升 / 攻克${cfg.label}全军犒赏】`);
  await era.printAndWait(
    ` ★ 魔界威权等级锁突破：魔王等级上限升至 Lv.${new_maou_cap} | 麾下魔将等级上限升至 Lv.${new_sub_cap}！`,
  );
  await era.printAndWait(
    ` ★ 破城全军升阶犒赏：包含魔王在内的 ${boosted_count} 名城内角色全员直升 +${cfg.lv_add} 级，额外永久提升 攻防 +${cfg.stat_add}、体力与气力上限 +${cfg.hp_add}，城内角色全员授勋 +${medal_add}（并当场回满状态）！`,
  );
  if (milestone_key >= 100) {
    await era.printAndWait(
      ` ★ 【魔王本源复苏】彻底征服${cfg.label.replace(' 100% 彻底臣服', '')}，深渊本源之力回流！魔王永久提升 最大体力 +1000、最大气力 +1000！`,
    );
  }
  era.drawLine();
}

function format_kyoten_banner(title) {
  if (KYOTEN_BANNERS[title]) return KYOTEN_BANNERS[title];
  const total_pad = Math.max(2, 36 - title.length);
  const left_pad = Math.floor(total_pad / 2);
  const right_pad = total_pad - left_pad;
  return '*********' + '\u3000'.repeat(left_pad) + title + '\u3000'.repeat(right_pad) + '**********';
}

const KYOTEN_REALM_DATA = {
  1: {
    area_flag: 81,
    max_progress: 10000,
    stage_cflag: null,
    stages: [
      {
        stage: 1,
        forward_banner: '占领了村庄',
        recapture_banner: '人间界的军队占领了村庄',
        war_scene: [
          '黑压压的魔物先锋如决堤的冥河般漫过边境木栅，简陋的哨塔在狼骑兵与食人魔的撞击下轰然解体。',
          '泥泞的麦田被浓烟与火光吞没，敲响警钟的民兵连长矛都未能举起便被扑倒在血泊之中。',
          '哭喊着四散奔逃的村民与年轻妇孺被魔族督军甩出的荆棘铁网成片兜住，在皮鞭的脆响中戴上木枷，如待宰的羔羊般被驱赶向深渊大军的粮草后营……',
        ],
      },
      {
        stage: 2,
        forward_banner: '占领了港口',
        recapture_banner: '人间界的军队占领了港口',
        war_scene: [
          '翻涌着黑焰的魔导炮火将整座海湾染成暗红，妄图扬帆逃离的王国商船与军舰在海怪触手的缠绕下接连断成两截。',
          '海风中弥漫着焦木与铁锈的腥甜，死守码头的重甲海军在魔族大军的合围中全线崩溃，染血的银翼海锚旗被狠狠踩进满是碎石的栈桥。',
          '躲在船舱底层的富商女眷与见习修女们被粗暴地拖拽上岸，在绝望的啜泣声中被烙上魔界奴隶纹章，连同满船的金银绸缎一并沦为魔王军的战利品……',
        ],
      },
      {
        stage: 3,
        forward_banner: '攻陷了堡垒',
        recapture_banner: '人间界的军队攻陷了堡垒',
        war_scene: [
          '号称永不陷落的灰岩要塞在破城冲车与深渊魔力的昼夜轰击下终于崩裂出巨大的豁口，狂暴的魔物潮水顺着坍塌的瓮城汹涌灌入！',
          '狭窄的石砌回廊化作令人窒息的修罗场，精疲力竭的王国十字军被成群的魔兽撕碎防线，折断的圣剑与破碎的盾牌铺满了整条阶梯。',
          '负隅顽抗的要塞女骑士们在力竭倒地后被当场剥去染血的胸甲，双手反剪锁在硝烟弥漫的校场石柱上，在一众魔族将士贪婪而残酷的哄笑声中迎来了屈辱的战俘生涯……',
        ],
      },
      {
        stage: 4,
        forward_banner: '占领了街道',
        recapture_banner: '人间界的军队占领了街道',
        war_scene: [
          '通往王都的洁白石板大道已被魔族铁蹄踏得粉碎，两侧华丽的贵族庄园与大圣堂在冲天火光中化作焦黑的断壁残垣。',
          '昔日高高在上的王都贵族卫队在魔王军的锋芒下望风而逃，街道旁到处是被遗弃的华贵马车与散落的珠宝。',
          '平日里养尊处优的公爵千金与宫廷贵妇们衣衫凌乱地从燃烧的宅邸中被揪出，冰冷的铁链串起她们纤细的脖颈，在漫天飘落的黑灰中一步一跌地走向魔军大营……',
        ],
      },
      {
        stage: 5,
        forward_banner: '占领了城市',
        recapture_banner: '人间界的军队占领了城市',
        war_scene: [
          '随着王宫正门在震耳欲聋的轰鸣声中彻底粉碎，象征人类至高王权的黄金穹顶被漆黑的魔王军旗彻底笼罩！',
          '最后的皇家近卫军团在王座厅前流尽了最后一滴血，整座王都回荡着魔物震天的咆哮与钟楼崩塌的哀鸣。',
          '辉煌的千年王城自此彻底沦为魔界的地上牧场，成百上千名被集中关押在王宫广场的圣职者，女眷与王室侍女瑟缩在森冷的魔威之下，等待着新主宰的裁决与调教……',
        ],
      },
    ],
  },
  2: {
    area_flag: 86,
    max_progress: 20000,
    stage_cflag: 9451,
    stages: [
      {
        stage: 1,
        forward_banner: '踏平了迷雾前哨林地',
        recapture_banner: '精灵族抵抗军夺回了迷雾前哨林地',
        war_scene: [
          '萦绕千年的精灵迷雾被魔王军的业火强行焚散，参天古木在战斧与黑炎的肆虐下发出凄厉的断裂声。',
          '隐蔽在树冠间的精灵哨所接连坠落，引以为傲的丛林冷箭在重甲魔物的冲锋面前显得苍白无力。',
          '数名从树冠跌落的年轻精灵哨兵被魔狼死死按在枯叶堆中，翠绿的轻纱猎装被利爪撕裂，修长的尖耳在粗暴的擒拿与喘息声中染上了绝望的绯红……',
        ],
      },
      {
        stage: 2,
        forward_banner: '攻克了银月树冠哨塔',
        recapture_banner: '精灵族抵抗军夺回了银月树冠哨塔',
        war_scene: [
          '拱卫森之腹地的银月哨塔群在魔导投石机的轰击下化作漫天火雨，连接树冠的藤蔓吊桥被飞行魔物尽数斩断！',
          '孤立无援的银月游侠部队在狭窄的木制平台上被屠戮殆尽，清冷的月光映照着满地折断的精金长弓。',
          '幸存的高等精灵女射手们被带有魔力封锁的荆棘藤蔓紧紧捆缚在焦黑的树干上，昔日高傲圣洁的眼眸里只剩下看着同胞沦为魔军玩物的颤栗与屈辱……',
        ],
      },
      {
        stage: 3,
        forward_banner: '攻陷了翡翠林间城寨',
        recapture_banner: '精灵族抵抗军夺回了翡翠林间城寨',
        war_scene: [
          '由活体巨木构筑的翡翠城寨在深渊腐蚀魔力的侵蚀下迅速枯萎崩解，守护结界化作漫天碎裂的翠绿光屑！',
          '成群的魔物冲入失去庇护的精灵聚落，静谧的林间圣殿被战火，浓烟与绝望的哀嚎彻底填满。',
          '世代侍奉自然神灵的精灵巫女们在祭坛前被成群扑倒，洁白的祭司长裙沾满泥污与黑血，在魔族将领冷酷的检阅下被串成一列押往魔城地牢……',
        ],
      },
      {
        stage: 4,
        forward_banner: '占领了生命之泉圣域',
        recapture_banner: '精灵族抵抗军夺回了生命之泉圣域',
        war_scene: [
          '流淌着纯净魔力的生命之泉已被暗紫色的深渊瘴气彻底污染，环绕泉眼的汉白玉回廊在激战中碎裂成残垣。',
          '誓死保卫圣泉的世界树皇家卫队全军覆没，漂浮在水面上的银叶战旗被腥臭的魔血染得暗沉发黑。',
          '饮下浊泉而浑身发软，魔力溃散的精灵贵族少女们无力地瘫倒在岸边，任由凶悍的魔兵将冰冷的奴隶项圈扣上她们雪白的天鹅颈……',
        ],
      },
      {
        stage: 5,
        forward_banner: '攻占了世界树王庭',
        recapture_banner: '精灵族抵抗军夺回了世界树王庭',
        war_scene: [
          '支撑整片精灵界苍穹的世界树根系在魔王军的铁蹄下剧烈震颤，高耸入云的黄金叶冠燃起了永不熄灭的暗黑魔火！',
          '传承万载的精灵王庭宣告彻底覆灭，曾经不可一世的森之民在绝对的暴力面前被彻底敲碎了脊梁。',
          '从王庭深处搜捕出的精灵王族与高阶祭司们被集中关押在枯萎的古树广场中央，整片精灵之森自此化作滋养魔界大军的堕落苗床……',
        ],
      },
    ],
  },
  3: {
    area_flag: 88,
    max_progress: 35000,
    stage_cflag: 9452,
    stages: [
      {
        stage: 1,
        forward_banner: '占领了赤岩山麓关隘',
        recapture_banner: '龙族反抗军夺回了赤岩山麓关隘',
        war_scene: [
          '险峻的赤岩峡谷在魔族攻城巨兽的践踏下地动山摇，凭险据守的亚龙人步兵方阵被狂暴的魔力洪流正面撕裂！',
          '滚落的巨石与沸腾的龙血将山道染成刺目的暗红，厚重的龙骨拒马在冲车撞击下寸寸崩断。',
          '折断了双翼的龙人女战士们被沉重的玄铁锁链死死钉在岩壁之上，即便口中仍在发出不甘的低吼，敏感的龙尾根部却已在魔兵粗暴的拖拽下剧烈战栗……',
        ],
      },
      {
        stage: 2,
        forward_banner: '攻克了熔岩龙骨吊桥',
        recapture_banner: '龙族反抗军夺回了熔岩龙骨吊桥',
        war_scene: [
          '横跨沸腾火口千丈深渊的远古龙骨吊桥被魔王军强行夺占，数头妄图从空中俯冲阻击的飞龙被破界魔弩当场射穿胸膛、哀鸣着坠入岩浆！',
          '灼热的硫磺浓烟笼罩了整条天险，龙族督军引以为傲的立体防线在魔军不计伤亡的猛攻下土崩瓦解。',
          '被困在桥头堡内的龙族巫女与龙骑统领们在耗尽最后一丝龙息后被成批生擒，引以为傲的坚硬龙鳞甲被铁锤生生敲碎，押上驶向魔城的囚车……',
        ],
      },
      {
        stage: 3,
        forward_banner: '攻陷了万龙巢穴要塞',
        recapture_banner: '龙族反抗军夺回了万龙巢穴要塞',
        war_scene: [
          '依附火山巨洞开凿的万龙巢穴要塞被魔王军攻破正门，震耳欲聋的喊杀声与龙吟哀鸣在空旷的岩窟内反复回荡！',
          '堆积如山的龙族秘宝与黄金被魔物大军肆意劫掠，死守孵化场的重装龙卫在血战中被尽数斩落重剑。',
          '为了护住龙蛋而放弃闪避的雌性高阶龙人们被魔族精锐用缚龙索五花大绑，在滚烫的火山岩地上被强行压制跪伏，屈辱地接受败北者的烙印……',
        ],
      },
      {
        stage: 4,
        forward_banner: '摧毁了古龙图腾祭坛',
        recapture_banner: '龙族反抗军重建了古龙图腾祭坛',
        war_scene: [
          '矗立在雪线之上的太古龙神图腾柱在魔王的威压下轰然断折，维系龙族血脉加护的圣火被黑泥彻底浇灭！',
          '失去图腾庇护的龙之山脉陷入彻骨的死寂，残存的龙族长老卫队在绝望的冲锋中成片倒在血染的冰原上。',
          '侍奉龙神祭坛的纯血龙巫女们被粗暴地扯碎祭礼羽衣，锁骨与小腹被刻下漆黑的魔界奴印，在寒风中瑟瑟发抖地沦为魔军将士的战利品……',
        ],
      },
      {
        stage: 5,
        forward_banner: '踏平了苍穹龙帝王座',
        recapture_banner: '龙族反抗军夺回了苍穹龙帝王座',
        war_scene: [
          '龙之山脉最高峰的苍穹王座在深渊雷霆的轰击下化为齑粉，不可一世的太古龙族自此被彻底踩在魔王的铁靴之下！',
          '漫山遍野的龙巢插满了魔王军的黑底红纹战旗，幸存的群龙纷纷收拢双翼，匍匐在地发出臣服的哀鸣。',
          '高贵的龙族王女与血脉继承者们被特制的禁魔锁链捆缚双手，在万千魔物的欢呼声中沿着染血的山道被押解下山，整座龙之山脉彻底化作魔界的混沌龙域……',
        ],
      },
    ],
  },
  4: {
    area_flag: 90,
    max_progress: 50000,
    stage_cflag: 9453,
    stages: [
      {
        stage: 1,
        forward_banner: '占领了云海接引圣门',
        recapture_banner: '天界十字军夺回了云海接引圣门',
        war_scene: [
          '流淌着圣歌的黄金云海被沸腾的深渊黑雾粗暴撕开，镇守天界南门的纯白圣柱在魔导轰击下接连崩塌坠落！',
          '洁白的羽毛混杂着殷红的鲜血如暴雪般从高空飘落，初阵的下级天使队列在凶残的魔物狂潮冲击下瞬间溃不成军。',
          '被撕裂光翼的见习女天使们惊叫着跌入污浊的黑泥之中，圣洁的白金战裙被魔爪扯碎，在绝望的悲鸣声中被成批套上堕落枷锁……',
        ],
      },
      {
        stage: 2,
        forward_banner: '攻克了极光断罪回廊',
        recapture_banner: '天界十字军夺回了极光断罪回廊',
        war_scene: [
          '横贯天界第一重天的极光回廊被魔族重装军团正面踏碎，琉璃穹顶在震耳欲聋的爆炸声中化作万千锋利的碎片！',
          '手持圣枪的女武神防线在魔军无穷无尽的冲杀下节节败退，神圣的赞美诗被魔物刺耳的狂笑与铁器交击声彻底掩盖。',
          '力竭被俘的审判庭女骑士们被倒吊在断裂的琉璃廊柱上，曾经审视凡人的冷傲双眸此刻盛满了屈辱的泪水，任由深渊魔气侵蚀她们纯洁的躯体……',
        ],
      },
      {
        stage: 3,
        forward_banner: '攻陷了浮空圣堂要塞',
        recapture_banner: '天界十字军夺回了浮空圣堂要塞',
        war_scene: [
          '拱卫天界中枢的浮空圣堂要塞被破界飞艇与飞行魔军四面合围，维系浮空法阵的圣晶核在狂暴的魔力冲击下轰然炸裂！',
          '整座浮空城塞剧烈倾斜下沉，成百上千名天界卫队在崩塌的圣殿废墟中失去了抵抗能力。',
          '平日里不染纤尘的高阶权天使与唱诗班圣女们被魔军从坍塌的祈祷室中成群拖出，洁白的双翼被烙上滚烫的魔纹，在黑焰映照下沦为等待调教的阶下囚……',
        ],
      },
      {
        stage: 4,
        forward_banner: '踏平了白金天国大道',
        recapture_banner: '天界十字军夺回了白金天国大道',
        war_scene: [
          '直通至高圣座的白金天国大道已被魔族大军的铁蹄与血污彻底染黑，道路两旁的历代英灵雕像被逐一推倒砸碎！',
          '最后的六翼座天使近卫军团在绝望的死战中全员折翼，璀璨的金色圣血顺着白金台阶汇聚成溪。',
          '遍体鳞伤的天使统领们被沉重的深渊锁链贯穿琵琶骨，像战利品一般被钉在通往神殿的凯旋门两侧，目睹着魔军浩浩荡荡地开向天界心脏……',
        ],
      },
      {
        stage: 5,
        forward_banner: '攻占了至高黄金圣堂',
        recapture_banner: '天界十字军夺回了至高黄金圣堂',
        war_scene: [
          '至高黄金圣堂的七重封印被魔王亲手捏碎，高悬天穹万载的圣光十字在深渊暗日面前彻底黯淡熄灭！',
          '整个天界在魔王军的铁蹄下颤栗臣服，曾经庄严神圣的云上神国自此化作充斥着欲望与堕落喘息的暗黑淫界。',
          '无数被剥夺神圣光环的高阶天使与圣堂修女跪伏在倾塌的神像废墟前，亲吻着魔王军将士染血的战靴，宣誓向新的深渊主宰献上身心与永恒的忠诚……',
        ],
      },
    ],
  },
  5: {
    area_flag: 101,
    max_progress: 50000,
    stage_cflag: 9454,
    stages: [
      {
        stage: 1,
        forward_banner: '踏平了神宫外苑星桥',
        recapture_banner: '天神宫狂信军夺回了神宫外苑星桥',
        war_scene: [
          '连接天界与天神宫的星屑长桥在魔王军锋矢阵的突击下寸寸崩裂，狂王麾下的洗脑十字军前锋被撕开了一道血淋淋的缺口！',
        ],
      },
      {
        stage: 2,
        forward_banner: '攻克了神罚圣裁前殿',
        recapture_banner: '天神宫狂信军夺回了神罚圣裁前殿',
        war_scene: [
          '刻满神罚铭文的圣裁前殿被魔导重炮轰塌半边穹顶，被狂王用禁术操控的傀儡圣骑士们在黑焰中接连倒下！',
        ],
      },
      {
        stage: 3,
        forward_banner: '摧毁了赎罪苦修回廊',
        recapture_banner: '天神宫狂信军夺回了赎罪苦修回廊',
        war_scene: [
          '弥漫着诡异熏香的赎罪回廊被魔王军彻底踏平，囚禁在回廊两侧的圣殿修女们在惊恐与迷乱中被魔军尽数接管！',
        ],
      },
      {
        stage: 4,
        forward_banner: '攻陷了神宫内殿禁苑',
        recapture_banner: '天神宫狂信军夺回了神宫内殿禁苑',
        war_scene: [
          '拱卫天神宫核心的最后一道禁苑结界轰然破碎，狂王布下的近卫天使军团在魔王军的铁蹄下彻底灰飞烟灭！',
        ],
      },
      {
        stage: 5,
        forward_banner: '占领了天神宫至高圣座',
        recapture_banner: '天神宫狂信军夺回了天神宫至高圣座',
        war_scene: [
          '天神宫至高圣座的大门被魔王军彻底轰开，整座神宫已经在深渊魔威的笼罩下化作魔王的囊中之物！',
        ],
      },
    ],
  },
};

function set_realm_progress_raw(area_flag, value) {
  const clamped = Math.max(0, Math.floor(value));
  if (area_flag === 101) {
    era.set('flag:101', clamped);
    era_exflag.shrine_invasion = clamped;
  } else {
    era.set(`flag:${area_flag}`, clamped);
  }
}

async function kyoten_event(arg, options = {}) {
  const realm = KYOTEN_REALM_DATA[arg];
  if (!realm) return 0;

  const progress =
    arg === 5
      ? era_exflag.shrine_progress()
      : era.get(`flag:${realm.area_flag}`) || 0;
  const scale = realm.max_progress / 10000;
  const scaled_progress = Math.floor(progress / scale);
  const rand = options.rand || default_rand;

  // 多级连跳时按旧阶层 -> 目标阶层逐阶循环结算，避免高兵力跳阶时漏发中间阶层的战争描写与 40%/80% 关隘犒赏
  for (;;) {
    const stage =
      arg === 1
        ? era_flag.human_realm_event_stage
        : Number(era.get(`cflag:0:${realm.stage_cflag}`) || 0);
    const next = kyoten_next_stage(scaled_progress, stage);
    if (next === stage) {
      break;
    }

    const is_forward = stage < next;
    if (is_forward && options.allow_gate_boss && (next === 2 || next === 4)) {
      const gate_bit = (arg - 1) * 2 + (next === 2 ? 0 : 1);
      const mask = Number(era.get(`cflag:0:${SLOT_CONQUEST_GATE_MASK}`) || 0);
      if ((mask & (1 << gate_bit)) === 0) {
        const gate_cfg = MILESTONE_ARMY_BOOST_TABLE[gate_bit];
        const gate_label = gate_cfg ? gate_cfg.label : '关隘防线';
        const leader_cid =
          (options.inv_type === 2 || options.inv_type === 3) &&
          Number(options.leader_cid) > 0
            ? Number(options.leader_cid)
            : 0;
        era.drawLine();
        await era.printAndWait(`【关隘守将拦截 / ${gate_label}】`);
        await era.printAndWait(
          `敌方关隘主力正在${gate_label}死守防线！${chara_callname(leader_cid)}亲率大军迎战守将，唯有正面击溃方可破关解锁魔界威权等级锁！`,
        );
        const gate_state = {
          sinkou: Math.max(0, Number(options.sinkou) || 0),
          yusya_i: leader_cid,
        };
        const battle_res = await seiei_battle(realm.area_flag, gate_state, rand, {
          is_gate_boss: true,
          is_late_gate: next === 4,
          gate_label,
          no_captive: true,
          overcharge_atk_bonus: Number(options.overcharge_atk_bonus) || 0,
        });
        if (battle_res !== 0) {
          const cap_before_gate =
            Math.floor(realm.max_progress * (next === 2 ? 0.4 : 0.8)) - 1;
          set_realm_progress_raw(realm.area_flag, cap_before_gate);
          era.drawLine();
          await era.printAndWait(
            `【关隘阻击】未能击溃${gate_label}守将，大军暂退至防线外围整备（侵攻度暂驻于 ${cap_before_gate}/${realm.max_progress}，本次经验与战利品完整保留；可回城调教、购置攻城器械或换主力再来破关）！`,
          );
          era.drawLine();
          break;
        }
      }
    }

    const stage_obj = realm.stages[(is_forward ? next : stage) - 1];
    const banner = format_kyoten_banner(
      is_forward ? stage_obj.forward_banner : stage_obj.recapture_banner,
    );

    era.print(BANNER_STAR);
    era.print(BANNER_STAR);
    era.print(BANNER_BLANK);
    era.print(banner);
    era.print(BANNER_BLANK);
    era.print(BANNER_STAR);
    era.print(BANNER_STAR);

    if (arg === 1) {
      era_flag.human_realm_event_stage = next;
    } else {
      era.set(`cflag:0:${realm.stage_cflag}`, next);
    }

    if (is_forward && stage_obj.war_scene) {
      await with_style('narrative', async () => {
        for (const line of stage_obj.war_scene) {
          era.print(line);
        }
        await era.waitAnyKey();
      });
      if (next === 2 || next === 4) {
        const gate_bit = (arg - 1) * 2 + (next === 2 ? 0 : 1);
        await grant_conquest_milestone_army_boost(gate_bit);
      }
      if (!options.skip_crystal_prompt) {
        await prompt_invasion_crystal({
          kind: 'stage',
          region_name: KYOTEN_REALM_NAMES[arg] || '前线',
          detail: stage_obj.forward_banner,
          stage_num: next,
        });
      }
    }
  }
  return 0;
}

// 推进档（stage → next）与夺回档（stage → next-1）的横幅键
function forward_key(next_stage) {
  return ['占领了村庄', '占领了港口', '攻陷了堡垒', '占领了街道', '占领了城市'][
    next_stage - 1
  ];
}
function recapture_key(stage) {
  return [
    '人间界的军队占领了村庄',
    '人间界的军队占领了港口',
    '人间界的军队攻陷了堡垒',
    '人间界的军队占领了街道',
    '人间界的军队占领了城市',
  ][stage - 1];
}

/**
 * invasion_event：侵略中途事件的 RAND:10 分发。
 *
 * `LOCAL = RAND:10` 后三分：9 → invasion_event_fort、
 * 8 → invasion_event_challenge、其余 0-7 → invasion_event_seiei。三条都
 * 是 JUMP（尾调用），被跳函数的返回值就是本函数的返回值。**#503 起是
 * 真分发**（归约依据失效的经过见文件头）。
 *
 * 五参是 `AREA, SINDO, INV_TYPE, SINKOU(#DIM REF), YUSYA_I`——三分支都会
 * 读 SINKOU，FORT/CHALLENGE 还会改写它（两分支的强攻/潜入/绕路各自按比例削
 * 减）。ere 侧把 SINKOU 与 YUSYA_I 打包成 `state` 传进传出，等价于 `#DIM
 * REF`（返回后由调用方写回局部量）。
 *
 * @param {number} area 侵攻地区 FLAG 下标（81）
 * @param {number} sindo 征服标记 FLAG 下标（82）
 * @param {number} inv_type 出兵类别（0/1/2/3）
 * @param {{sinkou: number, yusya_i: number}} state 以引用语义共享的局部量
 *   （`#DIM REF SINKOU` 与 `#DIM YUSYA_I`）
 * @param {(n: number) => number} [rand] RAND:N 随机源（RAND:10 的上界）
 * @returns {Promise<number>} 0/-1 = 继续侵攻（契约是「0 继续、
 *   1 结束」，三分支照此返回）；>0 = 侵攻中止（调用方透传）
 */
async function invasion_event(
  area,
  sindo,
  inv_type,
  state,
  rand = default_rand,
) {
  const local = rand(10); // LOCAL = RAND:10
  if (local === 9) {
    return await invasion_event_fort(area, sindo, inv_type, state, rand);
  }
  if (local === 8) {
    return await invasion_event_challenge(area, sindo, inv_type, state, rand);
  }
  return await invasion_event_seiei(area, sindo, inv_type, state, rand);
}

/** FLAG:5 位 7（128）：狂王俘虏线的开关（`FLAG:5 & 128`，31 位内位运算直接可用） */
function captive_route() {
  return ((era.get('flag:5') || 0) & 128) !== 0;
}

/**
 * inv_death_check：精锐部队战斗的退场判定。
 *
 * 两段：先判 ARG:1（精锐部队）的三条死线 → RETURN 2（魔王侧获胜）；再判
 * ARG:0（领军勇者）的四条 → RETURN 1（侵攻中止）。玩家的位 7 开关
 * （FLAG:5 & 128）决定退场状态：开 = 被狂王带走（CFLAG:1 = 9），关 = 逃回
 * 本国（CFLAG:1 = 0）。
 *
 * 战斗体内有两处调用点（精锐部队反击前、反击后），都传（领军勇者，精锐
 * 部队）：先判精锐部队的三条死线，「魔王侧获得胜利」的判断条件是精锐部队
 * 退场，不是魔王被打残。
 *
 * @param {number} arg0 领军勇者
 * @param {number} arg1 精锐部队
 * @returns {Promise<number>} 2 = 精锐部队退场；1 = 魔王侧退场；0 = 继续
 */
async function inv_death_check(arg0, arg1, opts = {}) {
  // 勇者死亡判定（判 arg1）
  const elite_hp = era.get(`base:${arg1}:0`) || 0;
  if (elite_hp <= 0) {
    era.print(
      `${chara_nickname(arg1)}被${chara_callname(arg0)}率领的魔王军消灭了……`,
    );
    era.println(); // PRINTL
    return 2;
  }
  if (elite_hp <= 100) {
    era.print(
      `${chara_nickname(arg1)}被${chara_callname(arg0)}率领的魔王军击溃了……`,
    );
    era.println();
    return 2;
  }
  if ((era.get(`base:${arg1}:1`) || 0) <= 0) {
    era.print(`被魔王军包围的${chara_nickname(arg1)}失去战斗的意志投降了……`);
    era.println();
    return 2;
  }

  // 魔王側の生き残りを判定（判 arg0；四条 ELSEIF，顺序照旧）
  const hero_hp = era.get(`base:${arg0}:0`) || 0;
  const hero_mp = era.get(`base:${arg0}:1`) || 0;
  // 被狂王俘虏过（TALENT:280）且气力见底 → 抛下武器投降
  const allow_captive = !opts.no_captive && arg0 !== 0 && captive_route();
  if (
    hero_mp <= 1000 &&
    (era.get(`talent:${arg0}:280`) || 0) !== 0 &&
    allow_captive
  ) {
    era.print(
      `被狂王俘虏过的${chara_callname(arg0)}丧失了战意，抛下武器投降了。`,
    );
    era.print(`${chara_nickname(arg1)}俘获了${chara_callname(arg0)}………`); // PRINTFORMW
    await era.waitAnyKey();
    chara(arg0).invasion.状态 = 9; // （CFLAG(ARG:0) 的第 1 位）= 9
    era.drawLine();
    return 1;
  }
  // 三条「魔王军被打散」的写法，各自的收尾文案按位 7 二分。
  // `PRINTFORM X，` 接 `PRINTFORMW Y` 在同一显示行，ere 侧并入一次
  // print + 等键（同显示行归并先例）。
  if (opts.hardcore_maou_death && arg0 === 0) {
    if (hero_hp <= 0 || hero_mp <= 0) {
      return 1;
    }
    return 0;
  }
  const collapse =
    hero_hp <= 0
      ? {
          head: `魔王军被${chara_nickname(arg1)}消灭了，`,
          captured: `${chara_callname(arg0)}也被俘虏了……`,
          escaped: `${chara_callname(arg0)}孤身逃了回来……`,
        }
      : hero_hp <= 300
        ? {
            head: `魔王军被${chara_nickname(arg1)}击溃了，`,
            captured: `${chara_callname(arg0)}也被俘虏了……`,
            escaped: `${chara_callname(arg0)}从乱军中逃了回来……`,
          }
        : hero_mp <= 0
          ? {
              head: `被${chara_nickname(arg1)}包围的魔王军失去战斗的意志投降了，`,
              captured: `${chara_callname(arg0)}被投降的部下献给了${chara_nickname(arg1)}…………`,
              escaped: `${chara_callname(arg0)}没脸见人地逃了回来……`,
            }
          : null;
  if (collapse === null) {
    return 0; // 四条都不命中
  }
  const taken = allow_captive;
  era.print(collapse.head + (taken ? collapse.captured : collapse.escaped));
  await era.waitAnyKey(); // 等 PRINTFORMW 的 WAIT
  chara(arg0).invasion.状态 = taken ? 9 : 0;
  era.drawLine();
  return 1;
}

/** 精锐部队的两个预设角色号（`ADDCHARA 18` 防御型 / `ADDCHARA 19` 攻击型） */
const SEIEI_DEFENDER = 18;
const SEIEI_ATTACKER = 19;

/** 战斗回合数（`REPEAT 21`）：第 21 次循环由 `TIME_I > 19` 截住 */
const SEIEI_ROUNDS = 21;
/** 战线崩溃的判断条件（`IF TIME_I > 19`） */
const SEIEI_TIMEOUT_AT = 19;

/**
 * 精锐部队战斗体。
 *
 * 回合制：勇者侧先制（防御判定 + 1/5 会心一击）→ inv_death_check →
 * 精锐侧反击（防御判定）→ inv_death_check。`REPEAT 21` 的第 21 次直接走
 * 超时（战线崩溃、给 SINKOU/10 经验、RETURN 1）。
 *
 * @param {number} area 侵攻地区 FLAG 下标（81）
 * @param {{sinkou: number, yusya_i: number}} state 共享局部量
 * @param {(n: number) => number} rand RAND:N 随机源
 * @returns {Promise<number>} 0 = 精锐部队被打倒（战斗体走完）；1 = 侵攻中止
 */
async function seiei_battle(area, state, rand, opts = {}) {
  return await with_music('battle', () => seiei_battle_body(area, state, rand, opts));
}

function has_combat_kw(cid, tid) {
  return (era.get(`ex_talent:${cid}:${tid}`) || 0) > 0;
}

function count_enemy_astoria_layers(enemy_cid, enemy_aegis_stacks) {
  let cnt = Math.max(0, Number(enemy_aegis_stacks) || 0);
  const bit503 = era.get(`cflag:${enemy_cid}:503`) || 0;
  if (bit503 & 4) cnt += 1;
  if (bit503 & 8) cnt += 1;
  if (bit503 & 128) cnt += 1;
  if (bit503 & 256) cnt += 1;
  for (let tid = 802; tid <= 813; tid += 1) {
    if ((era.get(`ex_talent:${enemy_cid}:${tid}`) || 0) > 0) {
      cnt += 1;
    }
  }
  return cnt;
}

async function trigger_hardcore_maou_sealed_gameover(enemy_name, battle_label) {
  era.drawLine();
  era.print('╔══════════════════════════════════════════════════════════════╗');
  era.print('║              【硬核模式 · 魔王真身被封印】                   ║');
  era.print('╚══════════════════════════════════════════════════════════════╝');
  await era.printAndWait(
    `在${battle_label}的死斗中，${chara_callname(0)}耗尽了最后一丝生机与魔力，轰然单膝跪地……`,
  );
  await era.printAndWait(
    `${enemy_name}趁势催动圣光封印大阵，无数炽白锁链贯穿漆黑王座，将重创的魔王彻底封入永恒冰封的结界深处！`,
  );
  await era.printAndWait(
    '失去真身坐镇的魔界大军顷刻土崩瓦解，暗黑纪元至此画上句号……',
  );
  const { ending_2 } = require('#/event/event-ending');
  await ending_2({
    killer_name: enemy_name,
    battle_label,
    is_invasion_defeat: true,
  });
}

async function seiei_battle_body(area, state, rand, opts = {}) {
  const yusya = state.yusya_i;
  const sinkou = state.sinkou;
  const custom_enemy = opts.custom_enemy || null;
  const is_hardcore_maou_death =
    Number(era.get('exflag:9031') || 0) === 3 &&
    yusya === 0 &&
    Boolean(opts.is_gate_boss || opts.is_final_boss);

  if (!opts.skip_intro) {
    era.print('………');
    await era.waitAnyKey();
    era.print('……');
    await era.waitAnyKey();
    era.print('…');
    await era.waitAnyKey();
  }
  const enemy_title = custom_enemy
    ? custom_enemy.name
    : opts.gate_label
      ? `${opts.gate_label}守将`
      : '精锐部队';
  const hud_title = opts.hud_title
    ? opts.hud_title
    : opts.gate_label
      ? `关隘决战 / ${opts.gate_label}`
      : '侵略遭遇战 / 狂王精锐部队拦截';
  const settle_tag = opts.is_final_boss
    ? '破界决战结算'
    : opts.gate_label
      ? '关隘决战结算'
      : '侵略遭遇战结算';
  const enemy_settle_name = custom_enemy
    ? custom_enemy.name
    : opts.gate_label
      ? enemy_title
      : '狂王精锐部队';
  const left_role = yusya === 0 ? '魔王亲征' : '魔王军统帅';
  era.print(`${enemy_title}出现了！`);
  await era.waitAnyKey();
  era.print(
    yusya === 0
      ? `${chara_callname(0)}亲率魔王军与${enemy_title}展开了正面决战！`
      : `你的勇者${chara_callname(yusya)}率领着魔王军和${enemy_title}展开了战斗！`,
  );
  await era.waitAnyKey();
  if (!custom_enemy) {
    era.print('（怪物的战斗力将被添加到攻击力和体力和气力上）');
    await era.waitAnyKey();
  }

  let time_i = 0;
  const seiei = rand(2) === 0 ? SEIEI_DEFENDER : SEIEI_ATTACKER;
  const seiei_owned = is_chara_owned(seiei);
  const saved_seiei = seiei_owned ? snapshot_chara(seiei) : null;
  if (!seiei_owned) {
    era.addCharacter(seiei);
  }
  await add_chara_ex(seiei);
  apply_preset_stats(seiei);
  state._saved_seiei = saved_seiei;

  // 清空临时关键词槽 802..813，再按关隘或关底配置挂载
  for (let tid = 802; tid <= 813; tid += 1) {
    era.set(`ex_talent:${seiei}:${tid}`, 0);
  }

  // 勇者基礎レベル補正（FLAG:60 = 勇者基础等级校正）
  const bonus = 10 * (era.get('flag:60') || 0);
  chara(seiei).dungeon.攻击力 += era.get('flag:60') || 0;
  chara(seiei).dungeon.防御力 += era.get('flag:60') || 0;
  era.set(`maxbase:${seiei}:0`, (era.get(`maxbase:${seiei}:0`) || 0) + bonus);
  era.set(`maxbase:${seiei}:1`, (era.get(`maxbase:${seiei}:1`) || 0) + bonus);
  chara(seiei).dungeon.体力 += bonus;
  chara(seiei).dungeon.气力 += bonus;

  const cur_prog = area === 101 ? era_exflag.shrine_progress() : era.get(`flag:${area}`) || 0;
  const max_prog = region_max_progress(area);
  const is_late_gate =
    typeof opts.is_late_gate === 'boolean'
      ? opts.is_late_gate
      : cur_prog >= Math.floor(max_prog * 0.75);

  // v1.2.0：五界域 40%/80% 关隘守将重塑（拉开攻防与体气差异，并挂载对应 ex_talent:802..813 关键词）
  const WAYPOINT_GARRISON_STATS = {
    81: is_late_gate
      ? { lv: 44, hp: 4400, en: 3400, atk: 110, def: 74, keywords: [806] }
      : { lv: 28, hp: 3100, en: 2400, atk: 84, def: 58, keywords: [] },
    86: is_late_gate
      ? { lv: 110, hp: 10200, en: 13800, atk: 215, def: 165, keywords: [803, 808] }
      : { lv: 80, hp: 6200, en: 8800, atk: 168, def: 108, keywords: [802] },
    88: is_late_gate
      ? { lv: 210, hp: 27500, en: 16500, atk: 335, def: 385, keywords: [803, 807] }
      : { lv: 165, hp: 19500, en: 12000, atk: 265, def: 295, keywords: [807] },
    90: is_late_gate
      ? { lv: 375, hp: 48000, en: 52000, atk: 615, def: 510, keywords: [804, 805] }
      : { lv: 295, hp: 35000, en: 38000, atk: 495, def: 420, keywords: [804] },
    101: is_late_gate
      ? { lv: 485, hp: 76000, en: 82000, atk: 810, def: 770, keywords: [804, 803, 808] }
      : { lv: 440, hp: 60000, en: 68000, atk: 745, def: 620, keywords: [802, 806] },
  };

  if (custom_enemy) {
    era.set(`callname:${seiei}:-1`, custom_enemy.name);
    era.set(`callname:${seiei}:-2`, custom_enemy.name);
    era.set(`cflag:${seiei}:9`, custom_enemy.lv);
    const shred_stacks = Math.max(0, Math.min(10, Number(custom_enemy.siege_shred_stacks) || 0));
    const shredded_def = Math.max(
      1,
      Math.floor((custom_enemy.def * (100 - shred_stacks * 5)) / 100),
    );
    chara(seiei).dungeon.攻击力 = custom_enemy.atk;
    chara(seiei).dungeon.防御力 = shredded_def;
    era.set(`maxbase:${seiei}:0`, custom_enemy.hp);
    era.set(`maxbase:${seiei}:1`, custom_enemy.en);
    chara(seiei).dungeon.体力 =
      custom_enemy.carry_hp !== undefined
        ? Math.max(1, Math.min(custom_enemy.hp, custom_enemy.carry_hp))
        : custom_enemy.hp;
    chara(seiei).dungeon.气力 =
      custom_enemy.carry_en !== undefined
        ? Math.max(1, Math.min(custom_enemy.en, custom_enemy.carry_en))
        : custom_enemy.en;
    if (Array.isArray(custom_enemy.keywords)) {
      for (const kw of custom_enemy.keywords) {
        era.set(`ex_talent:${seiei}:${kw}`, 1);
      }
    }
    if (shred_stacks > 0) {
      era.print(
        `【围城削甲生效】${custom_enemy.name}承受 ${shred_stacks} 层围城炮火压制，护甲 -${shred_stacks * 5}%（DEF ${custom_enemy.def} -> ${shredded_def}）！`,
      );
    }
  } else {
    const wp_cfg = WAYPOINT_GARRISON_STATS[area];
    if (wp_cfg) {
      const f60_add = Math.min(30, era.get('flag:60') || 0);
      const hp_add = Math.min(300, bonus);
      era.set(`cflag:${seiei}:9`, wp_cfg.lv);
      chara(seiei).dungeon.攻击力 = wp_cfg.atk + f60_add;
      chara(seiei).dungeon.防御力 = wp_cfg.def + f60_add;
      era.set(`maxbase:${seiei}:0`, wp_cfg.hp + hp_add);
      era.set(`maxbase:${seiei}:1`, (wp_cfg.en || wp_cfg.hp) + hp_add);
      chara(seiei).dungeon.体力 = wp_cfg.hp + hp_add;
      chara(seiei).dungeon.气力 = (wp_cfg.en || wp_cfg.hp) + hp_add;
      if (Array.isArray(wp_cfg.keywords)) {
        for (const kw of wp_cfg.keywords) {
          era.set(`ex_talent:${seiei}:${kw}`, 1);
        }
      }
    }
  }

  const enemy_init_def = Math.max(1, chara(seiei).dungeon.防御力);
  const enemy_max_hp = Math.max(1, era.get(`maxbase:${seiei}:0`) || chara(seiei).dungeon.体力);
  const enemy_max_en = Math.max(1, era.get(`maxbase:${seiei}:1`) || chara(seiei).dungeon.气力);

  // 快照战前攻防与体气，避免战斗中的临时削甲/增益在战后永久污染基础属性
  const orig_yusya_atk = chara(yusya).dungeon.攻击力;
  const orig_yusya_def = chara(yusya).dungeon.防御力;
  const orig_yusya_mp = chara(yusya).dungeon.气力;
  const overcharge_atk_bonus = Math.max(0, Number(opts.overcharge_atk_bonus) || 0);
  if (overcharge_atk_bonus > 0) {
    chara(yusya).dungeon.攻击力 += overcharge_atk_bonus;
    chara(yusya).dungeon.防御力 += overcharge_atk_bonus;
    era.print(
      `【魔王超载魔力加持】${chara_callname(yusya)}本战攻防额外 +${overcharge_atk_bonus}！`,
    );
  }
  if (opts.ally_carry_hp !== undefined) {
    chara(yusya).dungeon.体力 = Math.max(1, opts.ally_carry_hp);
  }
  if (opts.ally_carry_en !== undefined) {
    chara(yusya).dungeon.气力 = Math.max(1, opts.ally_carry_en);
  }
  if (yusya === 0 && opts.ally_carry_en === undefined) {
    const maou_max_mp_pre = era.get('maxbase:0:1') || 1000;
    const mp_floor = Math.floor(maou_max_mp_pre * 0.75);
    if (orig_yusya_mp >= 600 && chara(0).dungeon.气力 < mp_floor) {
      chara(0).dungeon.气力 = mp_floor;
    }
  }
  if (sinkou > 0) {
    chara(yusya).dungeon.体力 += sinkou;
    chara(yusya).dungeon.气力 += sinkou;
  }

  // 拳皇接力【复仇】与【死志】入场增益
  if (opts.ally_revenge_buff) {
    const rev_atk = Math.max(10, Math.floor(chara(yusya).dungeon.攻击力 * 0.35));
    const rev_def = Math.max(5, Math.floor(chara(yusya).dungeon.防御力 * 0.2));
    chara(yusya).dungeon.攻击力 += rev_atk;
    chara(yusya).dungeon.防御力 += rev_def;
    era.print(
      `【复仇】目睹同伴倒下，${chara_callname(yusya)}战意沸腾，本战攻击 +${rev_atk}、防御 +${rev_def}！`,
    );
  }
  if (opts.ally_deathwish_buff) {
    const dw_atk = Math.max(10, Math.floor(chara(yusya).dungeon.攻击力 * 0.25));
    chara(yusya).dungeon.攻击力 += dw_atk;
    era.print(
      `【死志继承】承接前任临终斗志，${chara_callname(yusya)}本战攻击 +${dw_atk}！`,
    );
  }

  // v1.2.0 一次性战前军需消耗与生效
  const prep_buffs =
    opts.war_prep_buffs !== undefined
      ? opts.war_prep_buffs
      : consume_war_prep_buffs_safe();
  let ally_aegis_stacks = has_combat_kw(yusya, 804) ? 1 : 0;
  let enemy_aegis_stacks = has_combat_kw(seiei, 804) ? 1 : 0;
  let heal_flask_ready = Boolean(prep_buffs && prep_buffs.heal_flask);
  const armor_oil_on = Boolean(prep_buffs && prep_buffs.armor_oil);
  const calm_water_on = Boolean(prep_buffs && prep_buffs.calm_water);

  if (calm_water_on) {
    const cw_gain = Math.max(150, Math.floor((era.get(`maxbase:${yusya}:1`) || 1000) * 0.3));
    chara(yusya).dungeon.气力 += cw_gain;
    era.print(
      `【战前军需·静心泉水】${chara_callname(yusya)}开场气力 +${cw_gain}，且首回合免疫气力汲取！`,
    );
  }
  if (prep_buffs && prep_buffs.aegis_potion) {
    ally_aegis_stacks += 1;
    era.print(`【战前军需·圣盾药剂】${chara_callname(yusya)}获得 1 层圣盾庇护！`);
  }
  apply_low_hp_ring_opening(yusya);
  if (armor_oil_on) {
    era.print(`【战前军需·破甲剑油】前 2 回合攻击无视敌军 40% 防御力！`);
  }
  if (heal_flask_ready) {
    era.print(`【战前军需·应急血瓶】已就绪：体力低于 30% 时自动回复 35% 最大体力！`);
  }

  // 后方动荡对天神宫终局战的额外减伤反噬
  const unrest_pen = get_unrest_penalty_safe();
  const temple_dr_pct = area === 101 ? unrest_pen.temple_dr_pct : 0;
  if (temple_dr_pct > 0) {
    era.print(
      `【后方动荡反噬】后方 ${unrest_pen.unrest_cnt} 界动荡拖累补给，${enemy_title}获得 ${temple_dr_pct}% 额外减伤！`,
    );
  }

  // 攻城器械与远征首领开战钩子（战斗型二阶权能经 is_combat_perk_active 收束）
  const siege = get_siege_bonuses(area);
  let blood_coffin_used = false;
  let uriel_next_turn_atk = 0;
  let solo_revenge_used = false;
  let hardcore_sealed_triggered = false;

  if (siege.enemy_def_shred_pct > 0) {
    chara(seiei).dungeon.防御力 = Math.max(
      1,
      Math.trunc((chara(seiei).dungeon.防御力 * (100 - siege.enemy_def_shred_pct)) / 100),
    );
    era.print(
      `【魔导投石机齐射】重型投石机轰塌敌阵防线，削减${chara_nickname(seiei)} ${siege.enemy_def_shred_pct}% 初始防御力！`,
    );
  }
  if (is_combat_perk_active(8, true, yusya)) {
    const def_to_atk = Math.trunc(chara(yusya).dungeon.防御力 * 0.6);
    chara(yusya).dungeon.攻击力 += def_to_atk;
    era.print(
      `【赫尔薇尔/龙血重装冲锋】${chara_callname(yusya)}将 60% 防御力（+${def_to_atk}）转化为破军攻击力！`,
    );
  }

  const ally_max_hp_eff = Math.max(1, (era.get(`maxbase:${yusya}:0`) || 2000) + sinkou);
  const { render_duel_hud, create_tower_battle_session } = require('#/dungeon/battle-hud');
  const brief_seiei_on = (((era.get('flag:5') || 0) >> 9) & 1) !== 0;
  const seiei_session = !brief_seiei_on
    ? create_tower_battle_session({
        mode: 'duel',
        leader_cid: yusya,
        enemy_cid: seiei,
        title: hud_title,
        team_banner: opts.team_banner || '',
        left_label: left_role,
        right_label: enemy_title,
        delay_ms: 800,
      })
    : null;
  if (seiei_session && seiei_session.is_live_gui) {
    seiei_session.start();
  }

  // 内部辅助：结算敌方对我方的一次攻击
  async function execute_enemy_strike(round, suppress_pct = 0) {
    const helveil_wall = is_combat_perk_active(8, false, yusya);
    const uriel_t2 = is_combat_perk_active(9, true, yusya);
    const enemy_magic = has_combat_kw(seiei, 802);
    const enemy_pierce = has_combat_kw(seiei, 809);
    const enemy_double = has_combat_kw(seiei, 805);
    const enemy_drain = has_combat_kw(seiei, 808);
    const enemy_vamp = has_combat_kw(seiei, 811);
    const enemy_desp = has_combat_kw(seiei, 812);
    const ally_sturdy = has_combat_kw(yusya, 803);
    const ally_thorns = has_combat_kw(yusya, 807);

    let eff_guard = chara(yusya).dungeon.防御力;
    if (enemy_magic) eff_guard = Math.trunc(eff_guard * 0.65);
    if (enemy_pierce) eff_guard = Math.trunc(eff_guard * 0.7);

    if (eff_guard < chara(seiei).dungeon.攻击力) {
      if (ally_aegis_stacks > 0) {
        ally_aegis_stacks -= 1;
        era.print(
          `【圣盾】璀璨护盾完全抵消了${chara_nickname(seiei)}的攻击（剩余圣盾 ${ally_aegis_stacks} 层）！`,
        );
        return;
      }
      if (!helveil_wall) {
        const def_floor = Math.max(1, Math.floor(orig_yusya_def * 0.45));
        const decay_num = ally_sturdy ? 5 : 2;
        const decay_den = ally_sturdy ? 6 : 3;
        chara(yusya).dungeon.防御力 = Math.max(
          def_floor,
          Math.trunc((chara(yusya).dungeon.防御力 * decay_num) / decay_den),
        );
      }
      if (enemy_pierce) {
        chara(yusya).dungeon.防御力 = Math.max(1, Math.trunc(chara(yusya).dungeon.防御力 * 0.85));
      }
      const damage = Math.max(1, chara(seiei).dungeon.攻击力 - eff_guard);
      if ((era.get(`talent:${yusya}:251`) || 0) === 0 && !uriel_t2) {
        chara(yusya).dungeon.攻击力 = Math.max(
          Math.max(1, Math.floor(orig_yusya_atk * 0.5)),
          chara(yusya).dungeon.攻击力 - Math.trunc(damage / 100),
        );
      }
      let enemy_dmg = Math.max(1, Math.trunc(damage * 4));
      if (suppress_pct > 0) {
        enemy_dmg = Math.max(1, Math.trunc((enemy_dmg * (100 - suppress_pct)) / 100));
      }
      if (enemy_desp && chara(seiei).dungeon.体力 < enemy_max_hp * 0.4) {
        enemy_dmg = Math.trunc(enemy_dmg * 1.4);
        era.print(`【背水】${chara_nickname(seiei)}残血爆发，攻击伤害 +40%！`);
      }
      if (ally_sturdy) {
        enemy_dmg = Math.max(1, Math.trunc(enemy_dmg * 0.75));
      }
      if (enemy_double) {
        const extra_hit = Math.max(1, Math.trunc(enemy_dmg * 0.55));
        enemy_dmg += extra_hit;
        era.print(`【2连击】${chara_nickname(seiei)}追击一刀，追加 ${extra_hit} 点伤害！`);
      }
      chara(yusya).dungeon.体力 -= enemy_dmg;

      // 气力扣除（含 魔攻+20%、蚀心+25%、静心泉水首回抗抽蓝、乌列尔二阶减半并×2转下回合攻击）
      let en_loss = enemy_dmg;
      if (enemy_magic) en_loss += Math.trunc(enemy_dmg * 0.2);
      if (enemy_drain) en_loss += Math.trunc(enemy_dmg * 0.25);
      if (calm_water_on && round === 0) {
        en_loss = 0;
        era.print(`【静心泉水】首回合护持心神，完全免疫本次气力汲取！`);
      } else if (en_loss > 0 && uriel_t2) {
        en_loss = Math.max(1, Math.trunc(en_loss / 2));
        const conv_atk = en_loss * 2;
        uriel_next_turn_atk += conv_atk;
        era.print(
          `【乌列尔/苦修快感逆转】气力受损减半（-${en_loss}），下回合额外攻击 +${conv_atk}！`,
        );
      }
      if (en_loss > 0) {
        chara(yusya).dungeon.气力 -= en_loss;
      }

      era.print(
        `${chara_nickname(seiei)}发起进攻使${chara_callname(yusya)}率领的魔王军受到了${enemy_dmg}点伤害！`,
      );
      if (enemy_vamp) {
        const e_heal = Math.max(1, Math.trunc(enemy_dmg * 0.2));
        chara(seiei).dungeon.体力 = Math.min(enemy_max_hp, chara(seiei).dungeon.体力 + e_heal);
        era.print(`【嗜血】${chara_nickname(seiei)}吸取生命回复 ${e_heal} 体力！`);
      }
      if (ally_thorns) {
        const refl = Math.max(1, Math.trunc(enemy_dmg * 0.2));
        chara(seiei).dungeon.体力 = Math.max(1, chara(seiei).dungeon.体力 - refl);
        era.print(`【荆棘】${chara_callname(yusya)}反震 ${refl} 点伤害给${chara_nickname(seiei)}！`);
      }
      // 应急血瓶（体力 <30% 自动回 35% 最大体力）
      if (heal_flask_ready && chara(yusya).dungeon.体力 < ally_max_hp_eff * 0.3) {
        heal_flask_ready = false;
        const flask_heal = Math.max(200, Math.trunc(ally_max_hp_eff * 0.35));
        chara(yusya).dungeon.体力 = Math.min(ally_max_hp_eff, Math.max(0, chara(yusya).dungeon.体力) + flask_heal);
        era.print(
          `【战前军需·应急血瓶】危机触发！自动回复 ${chara_callname(yusya)} ${flask_heal} 点体力！`,
        );
      }
      // 单挑【复仇】首次半血触发
      if (
        !solo_revenge_used &&
        !opts.is_final_boss &&
        has_combat_kw(yusya, 810) &&
        chara(yusya).dungeon.体力 > 0 &&
        chara(yusya).dungeon.体力 < ally_max_hp_eff * 0.5
      ) {
        solo_revenge_used = true;
        const add_a = Math.max(10, Math.trunc(chara(yusya).dungeon.攻击力 * 0.25));
        chara(yusya).dungeon.攻击力 += add_a;
        era.print(`【复仇】${chara_callname(yusya)}负伤激怒，攻击力额外 +${add_a}！`);
      }
      if (seiei_session && seiei_session.is_live_gui) {
        await seiei_session.tick(round + 1);
      } else {
        await era.waitAnyKey();
      }
    } else {
      if (!helveil_wall) {
        const decay_num = ally_sturdy ? 5 : 2;
        const decay_den = ally_sturdy ? 6 : 3;
        chara(yusya).dungeon.防御力 = Math.max(
          1,
          Math.trunc((chara(yusya).dungeon.防御力 * decay_num) / decay_den),
        );
      }
      era.print(
        `${chara_callname(yusya)}率领的魔王军承受着${chara_nickname(seiei)}的攻击。`,
      );
      if (seiei_session && seiei_session.is_live_gui) {
        await seiei_session.tick(round + 1);
      }
    }
  }

  try {
    for (let round = 0; round < SEIEI_ROUNDS; round += 1) {
      if (time_i > SEIEI_TIMEOUT_AT) {
        if (seiei_session && seiei_session.is_live_gui) {
          await seiei_session.finish(`[${settle_tag}] 战线超时崩溃，${chara_callname(yusya)}率部撤退！`);
        }
        era.print('………');
        await era.waitAnyKey();
        era.print('……');
        await era.waitAnyKey();
        era.print('…');
        await era.waitAnyKey();
        era.print('没有时间了，战线已经不可能再维持下去了！');
        era.print(`${chara_callname(yusya)}的部队开始了后退，怪物们在后退中溃散着。`);
        era.print('最终活着回来的怪物不到十只……');
        era.println();
        const gained = Math.trunc(sinkou / 10);
        chara(yusya).dungeon.战斗经验 += gained;
        era.print(`${chara_callname(yusya)}获得了${gained}点经验值！`);
        await era.waitAnyKey();
        state._last_ally_hp = chara(yusya).dungeon.体力;
        state._last_ally_en = chara(yusya).dungeon.气力;
        state._last_enemy_hp = chara(seiei).dungeon.体力;
        state._last_enemy_en = chara(seiei).dungeon.气力;
        await seiei_cleanup(seiei, state._saved_seiei);
        return 1;
      }

      if (seiei_session && seiei_session.is_live_gui) {
        await seiei_session.tick(round + 1);
      } else {
        await render_duel_hud(yusya, seiei, {
          title: hud_title,
          team_banner: opts.team_banner || '',
          turn: round + 1,
          max_turn: SEIEI_TIMEOUT_AT + 1,
          left_label: left_role,
          right_label: enemy_title,
          extra_troop: sinkou,
        });
      }

      // 回合初钩子：弑神破界弩真伤 + Map 9 乌列尔一阶【异端断罪火刑】
      if (siege.true_dmg_per_round > 0) {
        chara(seiei).dungeon.体力 = Math.max(1, chara(seiei).dungeon.体力 - siege.true_dmg_per_round);
        era.print(
          `【弑神破界弩】贯穿圣障，对${chara_nickname(seiei)}造成 ${siege.true_dmg_per_round} 点破魔真实伤害！`,
        );
      }
      if (is_combat_perk_active(9, false, yusya)) {
        const burn_hp = Math.max(50, Math.trunc(chara(seiei).dungeon.体力 * 0.15));
        chara(seiei).dungeon.体力 = Math.max(1, chara(seiei).dungeon.体力 - burn_hp);
        chara(seiei).dungeon.防御力 = Math.max(1, Math.trunc(chara(seiei).dungeon.防御力 * 0.8));
        era.print(
          `【乌列尔/异端断罪火刑】业火灼烧${chara_nickname(seiei)}，造成 ${burn_hp} 点真伤并融化 20% 护甲！`,
        );
      }

      // 【先攻(806)】首回合判定：敌有先攻而我无先攻且无白露首回麻痹时，敌方先抢攻一次
      const ally_first_strike = has_combat_kw(yusya, 806);
      const enemy_first_strike = has_combat_kw(seiei, 806);
      const bailu_stun = is_combat_perk_active(1, false, yusya) && round === 0;
      if (round === 0 && enemy_first_strike && !ally_first_strike && !bailu_stun) {
        era.print(`【先攻】${chara_nickname(seiei)}抢占先手，率先发起突袭！`);
        await execute_enemy_strike(round, 0);
        const pre_chk = await inv_death_check(yusya, seiei, {
          no_captive: Boolean(opts.no_captive || opts.is_final_boss),
          hardcore_maou_death: is_hardcore_maou_death,
        });
        if (pre_chk === 1) {
          if (has_combat_kw(yusya, 813)) {
            const dw_dmg = Math.max(100, Math.trunc(ally_max_hp_eff * 0.25));
            chara(seiei).dungeon.体力 = Math.max(1, chara(seiei).dungeon.体力 - dw_dmg);
            era.print(`【死志】${chara_callname(yusya)}倒下前引爆残躯，对敌方造成 ${dw_dmg} 点临终绝击！`);
          }
          state._last_ally_hp = chara(yusya).dungeon.体力;
          state._last_ally_en = chara(yusya).dungeon.气力;
          state._last_enemy_hp = chara(seiei).dungeon.体力;
          state._last_enemy_en = chara(seiei).dungeon.气力;
          if (seiei_session && seiei_session.is_live_gui) {
            await seiei_session.finish(`[${settle_tag}] ${chara_callname(yusya)}不敌${enemy_settle_name}败退！`);
          }
          await seiei_cleanup(seiei, state._saved_seiei);
          if (is_hardcore_maou_death) {
            hardcore_sealed_triggered = true;
            if (seiei_session) seiei_session.restore();
            await trigger_hardcore_maou_sealed_gameover(enemy_settle_name, hud_title);
          }
          return 1;
        }
      }

      // 魔王军进攻
      const sinkou_atk_bonus = Math.floor(sinkou / 15);
      let strike = Math.floor(
        (chara(yusya).dungeon.攻击力 + sinkou_atk_bonus) * (1 + sinkou / 2500),
      );
      if (uriel_next_turn_atk > 0) {
        strike += uriel_next_turn_atk;
        era.print(`【乌列尔/苦修爆发】转化积累的苦痛，本回合攻击额外 +${uriel_next_turn_atk}！`);
        uriel_next_turn_atk = 0;
      }

      const ally_magic = has_combat_kw(yusya, 802);
      const ally_pierce = has_combat_kw(yusya, 809);
      const ally_double = has_combat_kw(yusya, 805);
      const ally_drain = has_combat_kw(yusya, 808);
      const ally_vamp = has_combat_kw(yusya, 811);
      const ally_desp = has_combat_kw(yusya, 812);
      const enemy_sturdy = has_combat_kw(seiei, 803);
      const enemy_thorns = has_combat_kw(seiei, 807);

      const siren_pierce = is_combat_perk_active(6, false, yusya) && round < 2;
      const melusine_t2 = is_combat_perk_active(6, true, yusya);
      const astoria_t1 = is_combat_perk_active(10, false, yusya);

      // 计算敌方有效防御（受破甲剑油/魔攻/破甲/梅露辛一阶影响）
      let eff_enemy_def = chara(seiei).dungeon.防御力;
      if (armor_oil_on && round < 2) {
        eff_enemy_def = Math.trunc(eff_enemy_def * 0.6);
      }
      if (ally_magic) {
        eff_enemy_def = Math.trunc(eff_enemy_def * 0.65);
      }
      if (ally_pierce) {
        eff_enemy_def = Math.trunc(eff_enemy_def * 0.7);
      }
      if (siren_pierce) {
        eff_enemy_def = Math.trunc(eff_enemy_def * 0.3);
      }

      const is_guard_broken =
        siren_pierce ||
        eff_enemy_def < strike ||
        chara(seiei).dungeon.防御力 <= Math.floor(enemy_init_def * 0.5);

      if (siren_pierce || eff_enemy_def < strike) {
        if (siren_pierce) {
          era.print('【梅露辛/海豚音破甲共振】高频魔音震裂敌军甲胄，无视防御阈值强制破防！');
        }
        if (armor_oil_on && round < 2) {
          era.print('【破甲剑油】剑锋附着腐蚀魔油，无视敌方 40% 防御！');
        }

        // 阿斯托莉亚一阶：先统计敌方护盾/增益/关键词层数，剥除1层圣盾或削15%气力，并按层数+20%终伤
        let astoria_mult = 1;
        if (astoria_t1) {
          const layers = count_enemy_astoria_layers(seiei, enemy_aegis_stacks);
          if (layers > 0) {
            astoria_mult = 1 + 0.2 * layers;
            if (enemy_aegis_stacks > 0) {
              enemy_aegis_stacks -= 1;
              era.print(
                `【阿斯托莉亚/破界神威】洞悉敌军 ${layers} 层护持，最终伤害 +${layers * 20}% 并当场剥除 1 层圣盾！`,
              );
            } else {
              const shred_en = Math.max(100, Math.trunc(chara(seiei).dungeon.气力 * 0.15));
              chara(seiei).dungeon.气力 = Math.max(0, chara(seiei).dungeon.气力 - shred_en);
              era.print(
                `【阿斯托莉亚/破界神威】洞悉敌军 ${layers} 层护持，最终伤害 +${layers * 20}% 并削减敌军 ${shred_en} 点气力！`,
              );
            }
          }
        }

        if (enemy_aegis_stacks > 0) {
          enemy_aegis_stacks -= 1;
          era.print(
            `【圣盾】${chara_nickname(seiei)}周身圣盾碎裂，抵消了本次攻击（剩余 ${enemy_aegis_stacks} 层）！`,
          );
          if (seiei_session && seiei_session.is_live_gui) {
            await seiei_session.tick(round + 1);
          }
        } else {
          // 梅露辛二阶：攻击破防或气力<50%目标时会心率+40%并额外削气力
          const melusine_cond =
            melusine_t2 &&
            (is_guard_broken || chara(seiei).dungeon.气力 < enemy_max_en * 0.5);
          const crit_rate = melusine_cond ? 60 : 20;
          const crit = rand(100) < crit_rate;

          const def_decay_num = enemy_sturdy ? 3 : 1;
          const def_decay_den = enemy_sturdy ? 4 : 2;
          chara(seiei).dungeon.防御力 = Math.max(
            1,
            Math.trunc((chara(seiei).dungeon.防御力 * def_decay_num) / def_decay_den),
          );
          if (ally_pierce) {
            chara(seiei).dungeon.防御力 = Math.max(1, Math.trunc(chara(seiei).dungeon.防御力 * 0.85));
          }

          const damage = Math.max(1, strike - eff_enemy_def);
          if ((era.get(`talent:${seiei}:251`) || 0) === 0) {
            chara(seiei).dungeon.攻击力 = Math.max(
              1,
              chara(seiei).dungeon.攻击力 - Math.trunc(damage / 100),
            );
          }
          let total_dmg = damage * (crit ? 4 : 2);
          const w_inv = { 存储编号: era.get(`cflag:${yusya}:550`) || 0 };
          if (w_inv.存储编号 <= 0) w_inv.存储编号 = 40;
          if (equip_database(w_inv)) {
            equip_powerup(w_inv, yusya);
            const w_pct = Number(w_inv.伤害强化 || 100);
            if (w_pct > 0 && w_pct !== 100) {
              total_dmg = Math.max(1, Math.trunc((total_dmg * w_pct) / 100));
            }
          }
          if (round === 0 && ally_first_strike && !enemy_first_strike) {
            total_dmg = Math.trunc(total_dmg * 1.2);
          }
          if (ally_desp && chara(yusya).dungeon.体力 < ally_max_hp_eff * 0.4) {
            total_dmg = Math.trunc(total_dmg * 1.4);
            era.print(`【背水】${chara_callname(yusya)}背水一战，攻击伤害 +40%！`);
          }
          if (astoria_mult > 1) {
            total_dmg = Math.trunc(total_dmg * astoria_mult);
          }
          if (enemy_sturdy) {
            total_dmg = Math.max(1, Math.trunc(total_dmg * 0.75));
          }
          if (temple_dr_pct > 0) {
            total_dmg = Math.max(1, Math.trunc((total_dmg * (100 - temple_dr_pct)) / 100));
          }
          if (ally_double) {
            const extra_hit = Math.max(1, Math.trunc(total_dmg * 0.55));
            total_dmg += extra_hit;
            era.print(`【2连击】${chara_callname(yusya)}瞬身追击，追加 ${extra_hit} 点伤害！`);
          }

          let enemy_en_dmg = total_dmg;
          if (ally_magic) enemy_en_dmg += Math.trunc(total_dmg * 0.2);
          if (ally_drain) enemy_en_dmg += Math.trunc(total_dmg * 0.25);
          if (melusine_cond) {
            const extra_en = Math.max(150, Math.trunc(total_dmg * 0.35));
            enemy_en_dmg += extra_en;
            era.print(
              `【梅露辛/狂热安可曲】趁敌破防/气力低迷，会心率+40%并额外震碎敌军 ${extra_en} 点气力！`,
            );
          }

          chara(seiei).dungeon.体力 -= total_dmg;
          chara(seiei).dungeon.气力 -= enemy_en_dmg;
          if (crit) {
            era.print('迅猛的一击！');
          }
          era.print(
            `${chara_callname(yusya)}率领魔王军的攻击使${chara_nickname(seiei)}受到了${total_dmg}点伤害！`,
          );

          if (ally_vamp) {
            const kw_vamp = Math.max(1, Math.trunc(total_dmg * 0.2));
            chara(yusya).dungeon.体力 = Math.min(ally_max_hp_eff, chara(yusya).dungeon.体力 + kw_vamp);
            era.print(`【嗜血】${chara_callname(yusya)}吸取生命回复 ${kw_vamp} 体力！`);
          }
          if (enemy_thorns) {
            const refl = Math.max(1, Math.trunc(total_dmg * 0.2));
            chara(yusya).dungeon.体力 = Math.max(1, chara(yusya).dungeon.体力 - refl);
            era.print(`【荆棘】${chara_nickname(seiei)}护甲反刺，反弹 ${refl} 点伤害！`);
          }
          if (is_combat_perk_active(7, false, yusya)) {
            const vamp_hp = Math.trunc(total_dmg * 0.25);
            chara(yusya).dungeon.体力 = Math.min(ally_max_hp_eff, chara(yusya).dungeon.体力 + vamp_hp);
            const maou_max_mp = era.get('maxbase:0:1') || 1000;
            const mp_gain = Math.trunc(maou_max_mp * 0.15);
            const cur_maou_mp = chara(0).dungeon.气力;
            if (cur_maou_mp < maou_max_mp) {
              chara(0).dungeon.气力 = Math.min(maou_max_mp, cur_maou_mp + mp_gain);
            }
            era.print(
              `【伊丽莎白 / 真祖鲜血虹吸】吸取精血恢复统帅 ${vamp_hp} 体力，并跨界恢复魔王 ${mp_gain} 气力！`,
            );
          }
          if (seiei_session && seiei_session.is_live_gui) {
            await seiei_session.tick(round + 1);
          } else {
            await era.waitAnyKey();
          }
        }
      } else {
        const def_decay_num = enemy_sturdy ? 3 : 1;
        const def_decay_den = enemy_sturdy ? 4 : 2;
        chara(seiei).dungeon.防御力 = Math.max(
          1,
          Math.trunc((chara(seiei).dungeon.防御力 * def_decay_num) / def_decay_den),
        );
        era.print(`${chara_nickname(seiei)}承受着${chara_callname(yusya)}的攻击。`);
        if (seiei_session && seiei_session.is_live_gui) {
          await seiei_session.tick(round + 1);
        }
      }

      // 第一次退场判定
      const first_check = await inv_death_check(yusya, seiei, {
        no_captive: Boolean(opts.no_captive || opts.is_final_boss),
        hardcore_maou_death: is_hardcore_maou_death,
      });
      if (first_check === 2) {
        if (has_combat_kw(seiei, 813)) {
          const e_dw = Math.max(100, Math.trunc(enemy_max_hp * 0.25));
          chara(yusya).dungeon.体力 = Math.max(1, chara(yusya).dungeon.体力 - e_dw);
          era.print(`【死志】${chara_nickname(seiei)}倒下前引爆残躯，对我方造成 ${e_dw} 点临终反扑！`);
        }
        let gained = Math.max(100, Math.trunc(sinkou / 5));
        const is_full_moon = (era.get('flag:12') || 0) >= 14 && (era.get('flag:12') || 0) <= 16;
        const is_underdog = (era.get(`cflag:${yusya}:9`) || 1) < (era.get(`cflag:${seiei}:9`) || 1);
        if (is_combat_perk_active(10, true, yusya) && (is_full_moon || is_underdog)) {
          gained *= 2;
          era.print(
            `【阿斯托莉亚/神格解放】${is_full_moon ? '满月加护' : '越级克敌'}生效，本战经验翻倍（+${gained}）！`,
          );
        }
        chara(yusya).dungeon.战斗经验 += gained;
        try {
          require('#/event/line-expedition-bosses').on_boss_battle_or_advisor(yusya);
        } catch (_) {}
        state._last_ally_hp = chara(yusya).dungeon.体力;
        state._last_ally_en = chara(yusya).dungeon.气力;
        state._last_enemy_hp = 0;
        state._last_enemy_en = 0;
        if (seiei_session && seiei_session.is_live_gui) {
          await seiei_session.finish(`★ [${settle_tag}] ${chara_callname(yusya)}击溃了${enemy_settle_name}（经验+${gained}）！`);
        }
        era.print(`${chara_callname(yusya)}获得了${gained}点经验值！`);
        await era.waitAnyKey();
        await seiei_cleanup(seiei, state._saved_seiei);
        break;
      }
      if (first_check === 1) {
        if (has_combat_kw(yusya, 813)) {
          const dw_dmg = Math.max(100, Math.trunc(ally_max_hp_eff * 0.25));
          chara(seiei).dungeon.体力 = Math.max(1, chara(seiei).dungeon.体力 - dw_dmg);
          era.print(`【死志】${chara_callname(yusya)}倒下前引爆残躯，对敌方造成 ${dw_dmg} 点临终绝击！`);
        }
        state._last_ally_hp = chara(yusya).dungeon.体力;
        state._last_ally_en = chara(yusya).dungeon.气力;
        state._last_enemy_hp = chara(seiei).dungeon.体力;
        state._last_enemy_en = chara(seiei).dungeon.气力;
        if (seiei_session && seiei_session.is_live_gui) {
          await seiei_session.finish(`[${settle_tag}] ${chara_callname(yusya)}不敌${enemy_settle_name}败退！`);
        }
        await seiei_cleanup(seiei, state._saved_seiei);
        if (is_hardcore_maou_death) {
          hardcore_sealed_triggered = true;
          if (seiei_session) seiei_session.restore();
          await trigger_hardcore_maou_sealed_gameover(enemy_settle_name, hud_title);
        }
        return 1;
      }

      // 敌方反击
      if (bailu_stun) {
        era.print(
          `【白露/迷香迟滞】催情花香弥漫阵前，${chara_nickname(seiei)}首回合意识恍惚，无法组织有效反击！`,
        );
      } else {
        const suppress_pct = round === 0 && ally_first_strike && !enemy_first_strike ? 20 : 0;
        await execute_enemy_strike(round, suppress_pct);
      }

      // Map 7 伊丽莎白二阶【不死血棺契约】（经 is_combat_perk_active 收束）
      if (
        !blood_coffin_used &&
        is_combat_perk_active(7, true, yusya) &&
        (chara(yusya).dungeon.体力 <= (is_hardcore_maou_death ? 0 : 300) ||
          chara(yusya).dungeon.气力 <= 0)
      ) {
        blood_coffin_used = true;
        chara(seiei).dungeon.体力 = Math.max(1, chara(seiei).dungeon.体力 - 2500);
        chara(yusya).dungeon.体力 = Math.max(2500, era.get(`maxbase:${yusya}:0`) || 2000);
        chara(yusya).dungeon.气力 = Math.max(1500, era.get(`maxbase:${yusya}:1`) || 1500);
        era.print(
          `【伊丽莎白 / 不死血棺契约】天鹅绒血棺骤然展开，吸取敌军 2,500 点生命使${chara_callname(yusya)}满血复苏！`,
        );
      }

      const second_check = await inv_death_check(yusya, seiei, {
        no_captive: Boolean(opts.no_captive || opts.is_final_boss),
        hardcore_maou_death: is_hardcore_maou_death,
      });
      if (second_check === 2) {
        let gained = Math.max(100, Math.trunc(sinkou / 5));
        const is_full_moon = (era.get('flag:12') || 0) >= 14 && (era.get('flag:12') || 0) <= 16;
        const is_underdog = (era.get(`cflag:${yusya}:9`) || 1) < (era.get(`cflag:${seiei}:9`) || 1);
        if (is_combat_perk_active(10, true, yusya) && (is_full_moon || is_underdog)) {
          gained *= 2;
          era.print(
            `【阿斯托莉亚/神格解放】${is_full_moon ? '满月加护' : '越级克敌'}生效，本战经验翻倍（+${gained}）！`,
          );
        }
        chara(yusya).dungeon.战斗经验 += gained;
        try {
          require('#/event/line-expedition-bosses').on_boss_battle_or_advisor(yusya);
        } catch (_) {}
        state._last_ally_hp = chara(yusya).dungeon.体力;
        state._last_ally_en = chara(yusya).dungeon.气力;
        state._last_enemy_hp = 0;
        state._last_enemy_en = 0;
        if (seiei_session && seiei_session.is_live_gui) {
          await seiei_session.finish(`★ [${settle_tag}] ${chara_callname(yusya)}击溃了${enemy_settle_name}！`);
        }
        await seiei_cleanup(seiei, state._saved_seiei);
        break;
      }
      if (second_check === 1) {
        if (has_combat_kw(yusya, 813)) {
          const dw_dmg = Math.max(100, Math.trunc(ally_max_hp_eff * 0.25));
          chara(seiei).dungeon.体力 = Math.max(1, chara(seiei).dungeon.体力 - dw_dmg);
          era.print(`【死志】${chara_callname(yusya)}倒下前引爆残躯，对敌方造成 ${dw_dmg} 点临终绝击！`);
        }
        state._last_ally_hp = chara(yusya).dungeon.体力;
        state._last_ally_en = chara(yusya).dungeon.气力;
        state._last_enemy_hp = chara(seiei).dungeon.体力;
        state._last_enemy_en = chara(seiei).dungeon.气力;
        if (seiei_session && seiei_session.is_live_gui) {
          await seiei_session.finish(`[${settle_tag}] ${chara_callname(yusya)}不敌${enemy_settle_name}败退！`);
        }
        await seiei_cleanup(seiei, state._saved_seiei);
        if (is_hardcore_maou_death) {
          hardcore_sealed_triggered = true;
          if (seiei_session) seiei_session.restore();
          await trigger_hardcore_maou_sealed_gameover(enemy_settle_name, hud_title);
        }
        return 1;
      }
      time_i += 1;
    }
  } finally {
    chara(yusya).dungeon.攻击力 = orig_yusya_atk;
    chara(yusya).dungeon.防御力 = orig_yusya_def;
    if (!hardcore_sealed_triggered && !opts.preserve_ally_vitals && yusya === 0) {
      const maou_max_hp = era.get('maxbase:0:0') || 1000;
      if (chara(0).dungeon.体力 < Math.floor(maou_max_hp * 0.2)) {
        chara(0).dungeon.体力 = Math.max(100, Math.floor(maou_max_hp * 0.2));
      }
      if (chara(0).dungeon.气力 > orig_yusya_mp) {
        chara(0).dungeon.气力 = orig_yusya_mp;
      }
    }
    if (seiei_session) {
      seiei_session.restore();
    }
  }
  void area;
  return 0;
}

/**
 * 精锐部队退场（三处重复段）：`SEIEI_I =
 * CHARANUM - 1` 后 PARTY_CHAR_DEL → DELCHARA → NAME_RESET。扁平化（#21）
 * 下 `CHARANUM - 1` 不成立，直接用它的角色号（#487 的教训）。
 * @param {number} seiei 精锐部队的角色号（18 或 19）
 */
async function seiei_cleanup(seiei, saved_seiei = null) {
  if (saved_seiei) {
    restore_chara(seiei, saved_seiei);
    return;
  }
  party_char_del(seiei);
  era.removeCharacter(seiei);
  name_reset();
}

/** v1.2.0 五界关底拳皇式团队决战阵容表（1v1 / 2v2 / 3v3） */
const REALM_FINAL_BOSS_ROSTERS = Object.freeze({
  81: {
    title: '人间界破界决战 / 王都最终防线',
    team_size: 1,
    enemies: [
      { name: '皇家近卫统领', lv: 52, hp: 5600, en: 4600, atk: 122, def: 96, keywords: [806, 809] },
    ],
  },
  86: {
    title: '精灵界破界决战 / 世界树王庭',
    team_size: 2,
    enemies: [
      { name: '游侠先锋', lv: 112, hp: 9600, en: 10800, atk: 205, def: 145, keywords: [806, 802] },
      { name: '圣女琼', lv: 125, hp: 13800, en: 16500, atk: 240, def: 195, keywords: [804, 808, 803] },
    ],
  },
  88: {
    title: '龙之山脉破界决战 / 苍穹龙帝王座',
    team_size: 3,
    enemies: [
      { name: '古龙先锋卫', lv: 205, hp: 22000, en: 15000, atk: 325, def: 350, keywords: [807] },
      { name: '古龙中坚卫', lv: 225, hp: 26000, en: 18000, atk: 360, def: 390, keywords: [803, 807] },
      { name: '龙姬普林希斯', lv: 245, hp: 33000, en: 24000, atk: 425, def: 440, keywords: [803, 811, 812] },
    ],
  },
  90: {
    title: '天界破界决战 / 至高黄金圣堂',
    team_size: 3,
    enemies: [
      { name: '天界先锋卫', lv: 365, hp: 42000, en: 45000, atk: 550, def: 490, keywords: [804] },
      { name: '天界中坚卫', lv: 395, hp: 49000, en: 52000, atk: 605, def: 535, keywords: [804, 805] },
      { name: '大天使嘉德', lv: 425, hp: 62000, en: 68000, atk: 695, def: 600, keywords: [804, 802, 805] },
    ],
  },
  101: {
    title: '天神宫破界决战 / 至高神殿三将',
    team_size: 3,
    enemies: [
      { name: '至高神殿圣卫·裁决', lv: 475, hp: 66000, en: 72000, atk: 760, def: 690, keywords: [802, 806, 809] },
      { name: '至高神殿圣卫·律法', lv: 495, hp: 74000, en: 78000, atk: 815, def: 760, keywords: [804, 803, 808] },
      { name: '至高神殿主将·天枢', lv: 520, hp: 88000, en: 92000, atk: 890, def: 830, keywords: [804, 805, 812] },
    ],
  },
});

const KOF_SLOT_TITLES = Object.freeze(['先锋', '中坚', '大将']);

function build_kof_team_banner(ally_team, ally_idx, enemies, enemy_idx) {
  const ally_parts = ally_team.map((cid, i) => {
    const slot_name = KOF_SLOT_TITLES[i] || `第${i + 1}棒`;
    const cname = chara_callname(cid);
    if (i < ally_idx) return `[${slot_name}·${cname}·退]`;
    if (i === ally_idx) return `▶ [${slot_name}·${cname}·出战]`;
    return `[${slot_name}·${cname}·待命]`;
  });
  const enemy_parts = enemies.map((e, i) => {
    if (i < enemy_idx) return `[${e.name}·退]`;
    if (i === enemy_idx) return `▶ [${e.name}·出战]`;
    return `[${e.name}·待命]`;
  });
  return `我方小队：${ally_parts.join(' ')}  VS  敌方阵列：${enemy_parts.join(' ')}`;
}

async function pick_kof_team(roster, region) {
  const { format_status_tags } = require('#/dungeon/battle-hud');
  const max_slots = roster.team_size;
  const selected = [];
  const is_hardcore = Number(era.get('exflag:9031') || 0) === 3;

  for (;;) {
    await change_screen();
    era.drawLine();
    era.print(`【${roster.title} · 拳皇车轮战编队（最多 ${max_slots} 名，人手不足可少选）】`);
    const shred_stacks = get_realm_siege_shred_stacks(region.area);
    era.print(
      `敌方阵列（围城削甲 ${shred_stacks}/10 层，全员 DEF -${shred_stacks * 5}%）：${roster.enemies
        .map((e, i) => `${i + 1}.${e.name}(Lv.${e.lv} 攻${e.atk}/防${Math.max(1, Math.floor((e.def * (100 - shred_stacks * 5)) / 100))})`)
        .join('  ->  ')}`,
    );
    era.drawLine();
    if (selected.length === 0) {
      era.print('当前出战队列：（尚未选择）');
    } else {
      era.print(
        '当前出战队列：' +
          selected
            .map((cid, i) => `[${KOF_SLOT_TITLES[i] || `第${i + 1}棒`}] ${chara_callname(cid)}(Lv.${era.get(`cflag:${cid}:9`) || 1})`)
            .join('  ->  '),
      );
    }
    era.drawLine();

    const added = (era.getAddedCharacters && era.getAddedCharacters()) || [];
    const candidates = [];
    if ((era.get('base:0:0') || 0) >= 1 && !selected.includes(0)) {
      candidates.push(0);
    }
    for (const cid of added) {
      if (cid === 0 || selected.includes(cid)) continue;
      if (!brute_rejected(cid)) {
        candidates.push(cid);
      }
    }

    if (selected.length < max_slots) {
      era.print(`请点选第 ${selected.length + 1} 棒出战人员（${KOF_SLOT_TITLES[selected.length] || '出战'}）：`);
      for (const cid of candidates) {
        const lv = era.get(`cflag:${cid}:9`) || 1;
        const hp = chara(cid).dungeon.体力;
        const en = chara(cid).dungeon.气力;
        const atk = chara(cid).dungeon.攻击力;
        const def = chara(cid).dungeon.防御力;
        const tags = format_status_tags(cid, true);
        const hc_warn = cid === 0 && is_hardcore ? ' [硬核注意：战败即封印GO]' : '';
        era.printButton(
          `${chara_callname(cid)} (Lv.${lv} 体${hp}/气${en} 攻${atk}/防${def}) ${tags}${hc_warn}`,
          cid,
        );
      }
    } else {
      era.print('出战队列已满，请确认出战或清空重选。');
    }
    era.drawLine();
    if (selected.length > 0) {
      era.printButton('- 确认队列，发起破界决战！', 900);
      era.printButton('- 清空重选', 800);
    }
    era.printButton('- 返回出兵菜单', 999);

    const choice = await number_input();
    if (choice === 999) return null;
    if (choice === 800 && selected.length > 0) {
      selected.length = 0;
      continue;
    }
    if (choice === 900 && selected.length > 0) {
      return selected;
    }
    if (selected.length < max_slots && candidates.includes(choice)) {
      selected.push(choice);
    }
  }
}

async function run_realm_final_boss_gauntlet(region, rand = default_rand) {
  const roster = REALM_FINAL_BOSS_ROSTERS[region.area];
  if (!roster) return RESTART;

  const team = await pick_kof_team(roster, region);
  if (!team || team.length === 0) {
    return RESTART;
  }

  const shred_stacks = get_realm_siege_shred_stacks(region.area);
  const prep_buffs = consume_war_prep_buffs_safe();
  const enemies = roster.enemies.map((e) => ({ ...e, siege_shred_stacks: shred_stacks }));

  era.drawLine();
  await era.printAndWait(`【${roster.title} · 正式开战】`);
  await era.printAndWait(
    `我方队列：${team.map((cid, i) => `${KOF_SLOT_TITLES[i] || `第${i + 1}棒`} ${chara_callname(cid)}`).join(' -> ')}`,
  );
  await era.printAndWait(
    `敌方阵列：${enemies.map((e) => e.name).join(' -> ')}（围城削甲 ${shred_stacks}/10 层，DEF -${shred_stacks * 5}%）`,
  );

  let ally_idx = 0;
  let enemy_idx = 0;
  let ally_carry_hp;
  let ally_carry_en;
  let enemy_carry_hp;
  let enemy_carry_en;
  let next_ally_revenge = false;
  let next_ally_deathwish = false;
  let bout_no = 0;

  // 记录参战各成员战前气力快照，战后兜底还原
  const team_orig_mp = new Map();
  for (const cid of team) {
    team_orig_mp.set(cid, chara(cid).dungeon.气力);
  }

  while (ally_idx < team.length && enemy_idx < enemies.length) {
    bout_no += 1;
    const cur_ally = team[ally_idx];
    const cur_enemy = enemies[enemy_idx];
    const banner = build_kof_team_banner(team, ally_idx, enemies, enemy_idx);

    const bout_state = {
      sinkou: Math.max(400, Math.floor((era.get(`cflag:${cur_ally}:9`) || 1) * 15)),
      yusya_i: cur_ally,
    };
    const res = await seiei_battle(region.area, bout_state, rand, {
      is_final_boss: true,
      no_captive: true,
      skip_intro: bout_no > 1,
      preserve_ally_vitals: true,
      hud_title: `${roster.title}（第 ${bout_no} 场）`,
      team_banner: banner,
      custom_enemy: {
        ...cur_enemy,
        carry_hp: enemy_carry_hp,
        carry_en: enemy_carry_en,
      },
      ally_carry_hp,
      ally_carry_en,
      ally_revenge_buff: next_ally_revenge && has_combat_kw(cur_ally, 810),
      ally_deathwish_buff: next_ally_deathwish,
      war_prep_buffs: bout_no === 1 ? prep_buffs : {
        armor_oil: false,
        calm_water: false,
        aegis_potion: false,
        heal_flask: false,
      },
    });
    next_ally_revenge = false;
    next_ally_deathwish = false;

    if (res === 0) {
      // 我方胜出：保留残余体气迎战下一名敌将
      ally_carry_hp = Math.max(1, Number(bout_state._last_ally_hp) || chara(cur_ally).dungeon.体力);
      ally_carry_en = Math.max(1, Number(bout_state._last_ally_en) || chara(cur_ally).dungeon.气力);
      enemy_idx += 1;
      enemy_carry_hp = undefined;
      enemy_carry_en = undefined;
      if (enemy_idx < enemies.length) {
        await era.printAndWait(
          `【车轮接力】${chara_callname(cur_ally)}（残余 HP:${ally_carry_hp} / 气力:${ally_carry_en}）击破敌将，继续迎战下一名守将【${enemies[enemy_idx].name}】！`,
        );
      }
    } else {
      // 我方落败：敌方保留残余体气迎战我方下一棒
      enemy_carry_hp = Math.max(1, Number(bout_state._last_enemy_hp) || cur_enemy.hp);
      enemy_carry_en = Math.max(1, Number(bout_state._last_enemy_en) || cur_enemy.en);
      const fallen_had_deathwish = has_combat_kw(cur_ally, 813);
      ally_idx += 1;
      ally_carry_hp = undefined;
      ally_carry_en = undefined;
      if (ally_idx < team.length) {
        next_ally_revenge = true;
        if (fallen_had_deathwish) {
          next_ally_deathwish = true;
          const next_cid = team[ally_idx];
          const n_max_hp = era.get(`maxbase:${next_cid}:0`) || 2000;
          const n_max_en = era.get(`maxbase:${next_cid}:1`) || 1500;
          ally_carry_hp = Math.min(n_max_hp, chara(next_cid).dungeon.体力 + Math.floor(n_max_hp * 0.25));
          ally_carry_en = Math.min(n_max_en, chara(next_cid).dungeon.气力 + Math.floor(n_max_en * 0.25));
          await era.printAndWait(
            `【死志接力】${chara_callname(cur_ally)}将斗志托付给下一棒！${chara_callname(next_cid)}回复 25% 体气并获得 +25% 攻击增益！`,
          );
        }
        await era.printAndWait(
          `【车轮接力】${chara_callname(team[ally_idx])}挺身接棒，迎战残余状态下的【${cur_enemy.name}】（HP:${enemy_carry_hp} / 气力:${enemy_carry_en}）！`,
        );
      }
    }
  }

  // 战后体气兜底（非硬核死局）
  for (const cid of team) {
    const mhp = era.get(`maxbase:${cid}:0`) || 1000;
    const mmp = era.get(`maxbase:${cid}:1`) || 1000;
    chara(cid).dungeon.体力 = Math.max(Math.floor(mhp * 0.2), Math.min(mhp, chara(cid).dungeon.体力));
    chara(cid).dungeon.气力 = Math.max(
      Math.floor(mmp * 0.2),
      Math.min(team_orig_mp.get(cid) || mmp, chara(cid).dungeon.气力),
    );
  }

  if (enemy_idx >= enemies.length) {
    // 全部歼灭：正式突破 100%！
    const full_max = region_max_progress(region);
    set_realm_progress_raw(region.area, full_max);
    set_realm_siege_shred_stacks(region.area, 0);
    const rem_slot = REALM_OVERFLOW_REM_CFLAG[region.area];
    if (rem_slot) era.set(`cflag:0:${rem_slot}`, 0);

    era.drawLine();
    await era.printAndWait(
      `★ 【破界决战大捷】我方队列全歼${region.name}关底大将阵列，${region.name}侵攻度正式突破 100%（${full_max}/${full_max}）！`,
    );
    era.drawLine();
    await prompt_invasion_crystal({
      kind: 'maou_glory',
      region_name: region.name,
      detail: '破界决战大捷',
      sinkou: full_max,
    });

    if (region.kyoten_arg !== null) {
      await kyoten_event(region.kyoten_arg, {
        allow_gate_boss: false,
        leader_cid: team[Math.min(ally_idx, team.length - 1)],
        sinkou: full_max,
        inv_type: 2,
        rand,
        skip_crystal_prompt: true,
      });
    }
    await invasion_check();
    if (region.area === 101) {
      await grant_conquest_milestone_army_boost(104, rand);
    }
    return 1;
  }

  era.drawLine();
  await era.printAndWait(
    `【破界决战受挫】我方出战队列全员力竭撤退，${region.name}暂维持于 99.99%（${region_max_progress(region) - 1}/${region_max_progress(region)}）。可继续出兵叠加围城削甲，或在 [5] 战前整备 调整装备与军需后再度决战！`,
  );
  era.drawLine();
  return 1;
}

/**
 * invasion_event_seiei：精英部队事件。
 *
 * 三分支共用的头部：FLAG:SINDO != 0（已征服）→ RETURN -1；否则按
 * 侵攻度打三档传闻文本——**三档的 INV_TYPE 条件不同**：首档
 * `FLAG:AREA == 0` 无 INV_TYPE 条件，后两档要求
 * `INV_TYPE != 1`，所以魔力路线只打首档、[0]/[2]/[3] 三路三档都可能打。
 * 打完 `SIF INV_TYPE != 2 → RETURN -1`：只有 [2] 路线进战斗体。
 *
 * @param {number} area 侵攻地区 FLAG 下标（81）
 * @param {number} sindo 征服标记 FLAG 下标（82）
 * @param {number} inv_type 出兵类别（0/1/2/3）
 * @param {{sinkou: number, yusya_i: number}} state 共享局部量
 * @param {(n: number) => number} [rand] RAND:N 随机源（RAND:FLAG:AREA 与
 *   RAND:2/RAND:5 的上界）
 * @returns {Promise<number>} -1 = 继续侵攻（非 [2] 路线恒此值）；0 = 战斗体
 *   走完（含「精锐部队没有出现」）；1 = 侵攻中止
 */
async function invasion_event_seiei(
  area,
  sindo,
  inv_type,
  state,
  rand = default_rand,
) {
  // SIF FLAG:SINDO != 0 → RETURN -1
  if ((era.get(`flag:${sindo}`) || 0) !== 0) {
    return -1;
  }
  const progress = era.get(`flag:${area}`) || 0; // FLAG:AREA
  // FLAG:AREA == 0：狂王组织精锐部队的传闻（PRINTFORMW → 等键）
  if (progress === 0) {
    era.drawLine();
    era.print('根据传闻狂王为了应对魔王军的入侵已开始组织起了精锐部队。');
    await era.waitAnyKey();
    era.drawLine();
  } else if (progress >= 1 && progress < 5000 && inv_type !== 1) {
    // 侵攻度 1-4999（后两档都带 FLAG:SINDO == 0，已由上面的早退
    // 保证；每条 PRINTFORMW 各自等键）
    era.drawLine();
    era.print('狂王组织的精锐部队似乎已经开始行动了。');
    await era.waitAnyKey();
    era.print('如果不尽快采取行动的话……');
    await era.waitAnyKey();
    era.drawLine();
  } else if (progress >= 1 && progress < 10000 && inv_type !== 1) {
    // 侵攻度 5000-9999
    era.drawLine();
    era.print(
      '根据斥候打探的消息，狂王的精锐部队似乎已经在前方的城镇中布下了防线。',
    );
    await era.waitAnyKey();
    era.print('而且精锐部队的真正目的就是要捕捉魔王麾下的勇者……');
    await era.waitAnyKey();
    era.drawLine();
  }
  // SIF INV_TYPE != 2 → RETURN -1
  if (inv_type !== 2) {
    return -1;
  }

  // IF FLAG:AREA >= 5000 && FLAG:SINDO == 0 && INV_TYPE == 2（纯 `&&` 链；
  // FLAG:SINDO == 0 已由上面的早退保证）
  if (progress >= 5000 && !state.will_trigger_gate_boss) {
    const roll = rand(progress); // LOCAL = RAND:FLAG:AREA
    if (roll > 2000) {
      return await seiei_battle(area, state, rand, {
        overcharge_atk_bonus: state.overcharge_atk_bonus || 0,
      });
    }
    // 精锐部队并没有出现
    era.print('………');
    await era.waitAnyKey();
    era.print('……');
    await era.waitAnyKey();
    era.print('…');
    await era.waitAnyKey();
    era.print('传闻中的精锐部队并没有出现……');
    await era.waitAnyKey();
  } else {
    // INV_TYPE == 2 但侵攻度还没到 5000：同一套「没有出现」
    era.print('………');
    await era.waitAnyKey();
    era.print('……');
    await era.waitAnyKey();
    era.print('…');
    await era.waitAnyKey();
    era.print('传闻中的精锐部队并没有出现……');
    await era.waitAnyKey();
  }
  return 0;
}

/**
 * FORT 的五个地区表：地点、敌方部队、要塞名，以及
 * `LOCAL:3`（`TALENT:YUSYA_I:种族 == n`——决定潜入支的 100% 成功档）。
 * 未列出的 AREA 三串留空、`LOCAL:3` 保持 0（LOCAL 的初值）。
 */
const FORT_AREAS = {
  81: { place: '人间界', troop: '人类军队', fort: '城堡', race: 0 },
  86: { place: '精灵森林', troop: '精灵族战士', fort: '精灵城寨', race: 1 },
  88: { place: '龙之山脉', troop: '龙族战士', fort: '战争堡垒', race: 5 },
  90: { place: '天界', troop: '天界卫队', fort: '天使要塞', race: 6 },
  93: { place: '天神宫', troop: '十字军', fort: '天使要塞', race: 6 },
};

/**
 * invasion_event_fort：侵略中途事件（要塞）。
 *
 * 入口检查对 INV_TYPE == 2/3 恒放行、对 0 看 FLAG:SINDO、对 1 恒早退
 * （读法与依据见 #503 的 M10789）。行为体按 INV_TYPE 三支：0 固定走强攻、
 * 2 三选项（强攻/潜入/绕路）、3 两选项（偷偷潜入/绕路）。
 *
 * **`SINKOU` 按引用改写**（`#DIM REF SINKOU`）：强攻减员、潜入失败、
 * 绕路减员都直接改 `state.sinkou`，调用方读回后用于侵攻結果共通。
 *
 * @param {number} area 侵攻地区 FLAG 下标（81）
 * @param {number} sindo 征服标记 FLAG 下标（82）
 * @param {number} inv_type 出兵类别（0/2/3）
 * @param {{sinkou: number, yusya_i: number}} state 共享局部量
 * @param {(n: number) => number} [rand] RAND:N 随机源（各处 RAND:10）
 * @returns {Promise<number>} 0 = 继续侵攻；-1 = 检查早退（继续侵攻）；
 *   1 = 侵攻中止
 */
async function invasion_event_fort(
  area,
  sindo,
  inv_type,
  state,
  rand = default_rand,
) {
  // `SIF FLAG:SINDO || INV_TYPE != 0 && INV_TYPE != 2 && INV_TYPE != 3`
  // —— 旧引擎里 `&&` 与 `||` **同优先级、左结合**（operators.md 的优先级表
  // 把两者排在同一行；com-sex.js:1837 / train-message.js:251 同款读法），
  // 因此原式等价于 `((FLAG:SINDO || INV_TYPE != 0) && INV_TYPE != 2)
  // && INV_TYPE != 3`，而不是 C 式「&& 优先」的 `FLAG:SINDO || (...)`：
  // 2/3 两值恒不早退（已征服也进要塞事件），1 恒早退，0 才看 FLAG:SINDO。
  if (
    ((era.get(`flag:${sindo}`) || 0) !== 0 || inv_type !== 0) &&
    inv_type !== 2 &&
    inv_type !== 3
  ) {
    return -1;
  }

  const yusya = state.yusya_i;
  // 未列出的 AREA：`LOCAL:3` 保持初值 0（恒假）→ 这里用 -1 保证
  // `talent:314 === race` 永不成立（TALENT:314 是非负值），不能写 0——
  // 那会让种族 0（人类）在未知地区恒吃 100% 潜成功（#505 地区泛化时会生效）
  const info = FORT_AREAS[area] ?? {
    place: '',
    troop: '',
    fort: '',
    race: -1,
  };
  const native = (era.get(`talent:${yusya}:314`) || 0) === info.race; // LOCAL:3

  // 选项（PRINTFORML 的 `[n]` 改 printButton，引擎自动拼前缀）
  let choice; // L_CHOICE
  if (inv_type === 2) {
    era.print(`魔王军浩浩荡荡地向${info.place}进发着。`);
    era.print(
      `早有准备的${info.troop}在必经之路上建起了一座${info.fort}，集结了大量的${info.troop}。`,
    );
    era.print(
      `${info.fort}看起来防御坚固防备森严，于是${chara_nickname(yusya)}决定……`, // PRINTFORMW
    );
    await era.waitAnyKey();
    era.printButton('全军强攻', 1);
    era.printButton('亲自潜入', 2);
    era.printButton('绕路', 3);
    choice = await fort_choice([1, 2, 3]); // $INPUT_LOOP
  } else if (inv_type === 3) {
    era.print(
      `${chara_nickname(yusya)}向${info.place}进发着，却在必经之路上遇到了${info.troop}建起的一座${info.fort}。`,
    );
    era.print(
      `${info.fort}看起来防御坚固防备森严，于是${chara_nickname(yusya)}决定……`, // PRINTFORMW
    );
    await era.waitAnyKey();
    era.printButton('偷偷潜入', 1);
    era.printButton('绕路', 2);
    // `L_CHOICE = RESULT + 1`——选项号加一后与 [2] 路线共用下面的分支
    choice = (await fort_choice([1, 2])) + 1; // $INPUT_LOOP2
  } else {
    era.print(`魔王军浩浩荡荡地向${info.place}进发着。`);
    era.print(
      `早有准备的${info.troop}在必经之路上建起了一座${info.fort}，集结了大量的${info.troop}。`,
    );
    era.print(
      `${info.fort}看起来防御坚固防备森严，于是魔王军发起了强攻。`, // PRINTFORMW
    );
    await era.waitAnyKey();
    choice = 1;
  }

  era.drawLine();
  const fort_loss_halved =
    has_expedition_perk(5, true) || get_siege_bonuses(area).fort_loss_halved;
  // [1] 全军强攻（RAND:10 三档：>= 6 成功 / >= 2 惨胜 / 其余 惨败；赫尔薇尔一阶保底 >=2 绝不惨败）
  if (choice === 1) {
    const raw_roll = rand(10);
    const roll = has_expedition_perk(8, false) ? Math.max(2, raw_roll) : raw_roll;
    if (roll >= 6) {
      era.print(
        `魔王军向着${info.fort}发起了最为猛烈的进攻，在付出较小的代价后攻破了${info.fort}的一角。`,
      );
      era.print(
        `${info.fort}中的${info.troop}仓皇外逃，被${info.fort}外的魔王军尽数剿灭、`,
      );
      era.print(`获胜的魔王军高呼万岁，继续向${info.place}进发。`);
      era.print(''); // PRINTFORML（空行）
      fort_hero_reward(inv_type, state, 5); // EXP:SINKOU/5
      const loss_pct_1 = fort_loss_halved ? 5 : 10;
      era.print(`怪物数量减少了${loss_pct_1}%`);
      state.sinkou = Math.trunc((state.sinkou * (100 - loss_pct_1)) / 100);
      await era.waitAnyKey(); // WAIT
      return 0;
    }
    if (roll >= 2) {
      era.print(`魔王军向着${info.fort}发起了最为猛烈的进攻。`);
      era.print(
        `${info.fort}的防御极其坚固，${info.troop}凭借着掩体不断地攻击，让魔王军损失惨重。`,
      );
      if (inv_type === 2) {
        era.print(
          `${chara_nickname(yusya)}不得不亲自上阵，这才逆转了局面，攻下了${info.fort}。`,
        );
      } else {
        era.print(`在付出巨大的代价后，魔王军才攻下了${info.fort}。`);
      }
      era.print(`侥幸获胜的魔王军继续向${info.place}进发。`);
      era.print('');
      if (inv_type === 2) {
        fort_hero_reward(inv_type, state, 5);
        chara(yusya).dungeon.体力 = Math.trunc(chara(yusya).dungeon.体力 / 2);
        era.print(`${chara_callname(yusya)}的体力减少了一半！`);
        // 注意：这里的 PRINTFORML 后没有 WAIT，等键由后面的 WAIT 承担
      }
      const loss_pct_2 = fort_loss_halved ? 25 : 50;
      era.print(`怪物数量减少了${loss_pct_2}%`);
      state.sinkou = Math.trunc((state.sinkou * (100 - loss_pct_2)) / 100);
      await era.waitAnyKey(); // WAIT
      return 0;
    }
    era.print(`魔王军向着${info.fort}发起了最为猛烈的进攻。`);
    era.print(`${info.fort}的防御极其坚固，令魔王军久攻不下，陷入僵局。`);
    era.print(`打破僵局的是一支突然出现在魔王军背后的${info.troop}援军。`);
    era.print('腹背受敌的魔王军一触即溃，随即被里应外合的两支军队尽数歼灭。');
    if (inv_type === 2) {
      era.print(`率领魔王军的${chara_nickname(yusya)}孤身一人逃了回来。`);
      era.println(); // PRINTL
      chara(yusya).dungeon.体力 = Math.trunc(
        (chara(yusya).dungeon.体力 * 3) / 10,
      );
      era.print(`${chara_callname(yusya)}的体力减少了70%！`);
    } else {
      era.println();
    }
    era.print('侵攻中止。'); // PRINTFORMW
    await era.waitAnyKey();
    chara(yusya).invasion.状态 = 0; // CFLAG:YUSYA_I:1 = 0
    return 1;
  }

  // [2] 亲自潜入（INV_TYPE 2 与 3 两套结算）
  if (choice === 2 && inv_type === 2) {
    const roll = rand(10);
    // 天使/恶魔翼（TALENT:245）或精灵族（种族 6）/魔族（种族 8）→ 100%
    if (has_wing(yusya)) {
      era.print(
        `${chara_nickname(yusya)}趁着夜色从空中潜入了${info.fort}，在躲过多支巡逻队后终于打开了${info.fort}的大门。`,
      );
      era.print(
        `早已等待多时的魔王军迅速杀入了${info.fort}内，没有遇到顽强的抵抗便控制了整个${info.fort}。`,
      );
      era.print(
        `当天空出现第一缕阳光时，${info.fort}内已经只剩下了魔王军和魔王军的俘虏了。`,
      );
      era.print(`获胜的魔王军高呼万岁，继续向${info.place}进发。`);
      era.print('');
      fort_hero_reward(inv_type, state, 5);
      era_flag.meat_toilet_count += 5; // FLAG:83 += 5
      era.print('人间牧场肉便器数量+5。');
      await era.waitAnyKey(); // WAIT
      return 0;
    }
    if (has_expedition_perk(2, true)) {
      era.print(
        `【克拉拉/黄金买路令】克拉拉早已用黑金买通了${info.fort}的守门军官，吊桥在夜色中悄无声息地放下！`,
      );
    }
    if (roll >= 5 || native || has_expedition_perk(2, true)) {
      // 潜入成功 50%
      era.print(`${chara_nickname(yusya)}乔装打扮成功混进了${info.fort}里。`);
      era.print(
        `当天夜里，${chara_nickname(yusya)}杀死了大门的守卫，将等候多时的魔王军引入${info.fort}内。`,
      );
      era.print(`${info.fort}内的${info.troop}还没有组织起反抗便被消灭殆尽。`);
      era.print(`获胜的魔王军高呼万岁，继续向${info.place}进发。`);
      era.print('');
      fort_hero_reward(inv_type, state, 5);
      era_flag.meat_toilet_count += 5;
      era.print('人间牧场肉便器数量+5。');
      await era.waitAnyKey(); // WAIT
      return 0;
    }
    if (roll >= 2 || !captive_route()) {
      // 失败逃窜 30%
      era.print(
        `${chara_nickname(yusya)}乔装打扮试图混进${info.fort}里，但被大门的守卫识破。`,
      );
      era.print(`${chara_nickname(yusya)}杀出一条血路，勉强逃回了魔王军。`);
      era.print('魔王军不得已只好发动强攻，在鏖战后最终惨胜。');
      era.print(`侥幸获胜的魔王军，继续向${info.place}进发。`);
      era.print('');
      chara(yusya).dungeon.体力 = 1;
      era.print(`${chara_callname(yusya)}的体力仅剩1点`);
      state.sinkou = Math.trunc((state.sinkou * 7) / 10);
      era.print('怪物数量减少了30%');
      await era.waitAnyKey(); // WAIT
      return 0;
    }
    // 失败被捕 20%
    era.print(
      `${chara_nickname(yusya)}乔装打扮试图混进${info.fort}里，但却被大门的守卫识破。`,
    );
    era.print(
      `在一番激烈战斗后${chara_nickname(yusya)}还是被${info.troop}生擒。`,
    );
    era.print(`失去指挥官的魔王军随即被出城迎击的${info.troop}击溃。`);
    era.print('');
    era.print(`${chara_nickname(yusya)}被俘虏，侵攻中止。`); // PRINTFORMW
    await era.waitAnyKey();
    chara(yusya).invasion.状态 = 9;
    return 1;
  }
  if (choice === 2 && inv_type === 3) {
    const roll = rand(10);
    if (has_wing(yusya)) {
      era.print(
        `${chara_nickname(yusya)}趁着夜色从空中穿过了${info.fort}。`, // PRINTFORMW
      );
      await era.waitAnyKey();
      return 0;
    }
    if (roll >= 5 || native || has_expedition_perk(2, true)) {
      era.print(
        `${chara_nickname(yusya)}乔装打扮成功通过了${info.fort}。`, // PRINTFORMW
      );
      await era.waitAnyKey();
      return 0;
    }
    if (roll >= 2 || !captive_route()) {
      era.print(
        `${chara_nickname(yusya)}乔装打扮试图混进${info.fort}里，但被大门的守卫识破。`,
      );
      era.print(`${chara_nickname(yusya)}杀出一条血路，勉强逃了回去。`); // PRINTFORMW
      await era.waitAnyKey();
      // 两段之间是纯空白行（不产生输出），ere 侧不打空行
      chara(yusya).dungeon.体力 = 1;
      chara(yusya).invasion.状态 = 0;
      return 1;
    }
    era.print(
      `${chara_nickname(yusya)}乔装打扮试图混进${info.fort}里，但却被大门的守卫识破。`,
    );
    era.print(
      `在一番激烈战斗后${chara_nickname(yusya)}还是被${info.troop}生擒。`, // PRINTFORMW
    );
    await era.waitAnyKey();
    // 两段之间是纯空白行（不产生输出），ere 侧不打空行
    chara(yusya).invasion.状态 = 9;
    return 1;
  }

  // [3] 绕路（INV_TYPE == 2：RAND:10，九成平安 / 一成埋伏）
  if (choice === 3 && inv_type === 2) {
    const roll = rand(10);
    if (roll > 0) {
      era.print(
        `魔王军绕开${info.fort}向${info.place}进发，因为路途遥远地形复杂损失了一些人马。`,
      );
      era.println();
      state.sinkou = Math.trunc((state.sinkou * 9) / 10);
      era.print('怪物数量减少了10%'); // PRINTFORMW
      await era.waitAnyKey();
      return 0;
    }
    era.print(`魔王军绕开${info.fort}向${info.place}进发，但却遇到了埋伏。`);
    era.print(`在一番血战后，魔王军击退了伏军继续向${info.place}进发。`);
    era.println();
    state.sinkou = Math.trunc((state.sinkou * 5) / 10);
    era.print('怪物数量减少了50%'); // PRINTFORMW
    await era.waitAnyKey();
    return 0;
  }
  // [3] 绕路（INV_TYPE == 3）：RAND:10，九成平安无事（体力 ×9/10，直接
  // RETURN 0）/ 一成埋伏（RETURN 1），与怪物路线（INV_TYPE == 2）同构。
  if (choice === 3 && inv_type === 3) {
    if (rand(10) > 0) {
      era.print(
        `${chara_nickname(yusya)}绕开${info.fort}向${info.place}进发，因为路途遥远地形复杂耗费了一些体力。`,
      );
      chara(yusya).dungeon.体力 = Math.trunc(
        (chara(yusya).dungeon.体力 * 9) / 10,
      );
      return 0;
    }
    era.print(
      `${chara_nickname(yusya)}绕开${info.fort}向${info.place}进发，但却遇到了埋伏。`,
    );
    if (captive_route()) {
      era.print(
        `在一番激烈战斗后${chara_nickname(yusya)}还是被活捉了。`, // PRINTFORMW
      );
      await era.waitAnyKey();
      chara(yusya).invasion.状态 = 9;
    } else {
      era.print(
        `在一番激烈战斗后${chara_nickname(yusya)}终于逃了回来。`, // PRINTFORMW
      );
      await era.waitAnyKey();
      chara(yusya).invasion.状态 = 0;
    }
    return 1;
  }
  return 0;
}

/**
 * FORT [2]/[3] 路线的输入：只认给定选项号，其余重问（整屏重绘，见文件
 * 头）。选项已渲染成按钮，引擎白名单先一步挡下未渲染的值，故重问支在
 * 真引擎里不可达（与 page-intercept 的等级门同款处置，结构保留作防御）。
 * @param {number[]} allowed 合法选项号
 * @returns {Promise<number>} 选中的选项号
 */
async function fort_choice(allowed) {
  for (;;) {
    const result = await number_input();
    if (allowed.includes(result)) {
      return result;
    }
  }
}

/**
 * FORT [2] 路线的经验段（四处的同一形状）。
 * 只有 INV_TYPE == 2 给经验，且用的是**减员前**的 SINKOU。四处都是
 * `EXP:…` 接 `PRINTFORML`（不等键）——等键在各分支末尾的 WAIT，
 * 所以这里不 wait。
 * @param {number} inv_type 出兵类别
 * @param {{sinkou: number, yusya_i: number}} state 共享局部量
 * @param {number} divisor 除数（四处都是 SINKOU/5）
 */
function fort_hero_reward(inv_type, state, divisor) {
  if (inv_type !== 2) {
    return;
  }
  const gained = Math.trunc(state.sinkou / divisor);
  chara(state.yusya_i).dungeon.战斗经验 += gained;
  era.print(`${chara_callname(state.yusya_i)}获得了${gained}点经验值！`);
}

/**
 * 「带队奴隶有天使/恶魔翼」（FORT 与 CHALLENGE 同款的
 * `TALENT:恶魔翅膀 || TALENT:种族 == 6 || TALENT:种族 == 8`）。
 * 恶魔翅膀 = TALENT:245、种族 = TALENT:314（yml/Talent.yml）；种族 6 是**天使**、
 * 8 是魔族（对照 CHALLENGE 地区表的 `race` 列：天界/天神宫两组都是 6）。
 * @param {number} cid 角色 ID
 * @returns {boolean}
 */
function has_wing(cid) {
  const race = era.get(`talent:${cid}:314`) || 0;
  return (era.get(`talent:${cid}:245`) || 0) !== 0 || race === 6 || race === 8;
}

/**
 * CHALLENGE 的五个地区表：称呼、地点与「复现职业」
 * （`LOCAL:12`，开挂取胜时 `ADDCHARA LOCAL:12`）。
 *
 * AREA 81 的职业固定 9；其余四表是 `LOCAL:12 = RAND:2 ? a # b`——
 * **掷骰发生在选区时**（早于 `SIF EX_FLAG:95 & bit → RETURN -1`），所以
 * 职业要在取表时立刻定下：挪到使用处再掷会把 RAND:2 与随后的 DATALIST
 * 抽取对调（job 的 a = 真值支、b = 假值支）。
 */
const CHALLENGE_AREAS = {
  81: {
    place: '人间界',
    spot: '一座河边的桥',
    foe: '女骑士',
    leave: '骑上战马一骑绝尘离开了',
    skill: '剑术非常高超',
    race: -1,
    job: 9,
    bit: 1,
  },
  86: {
    place: '精灵森林',
    spot: '一条密林中的狭道',
    foe: '月之祭司',
    leave: '遁入密林之中消失了',
    skill: '箭术无比精准',
    race: 1,
    job: [12, 16],
    bit: 2,
  },
  88: {
    place: '龙之山脉',
    spot: '一座山谷间的吊桥',
    foe: '龙族巫女',
    leave: '吟唱了传送咒语凭空消失了',
    skill: '龙语魔法无比犀利',
    race: 5,
    job: [10, 14],
    bit: 4,
  },
  90: {
    place: '天界',
    spot: '一座天界的虹桥',
    foe: '女武神',
    leave: '振起洁白的羽翼飞走了',
    skill: '圣力极其雄厚',
    race: 6,
    job: [1, 5],
    bit: 8,
  },
  93: {
    place: '天神宫',
    spot: '一座天界的虹桥',
    foe: '十字军',
    leave: '振起洁白的羽翼飞走了',
    skill: '圣力极其雄厚',
    race: 6,
    job: [1, 5],
    bit: 16,
  },
};

/**
 * 人数上限的快照（CHALLENGE 的七分支，与 enter_enemy / get_enemy
 * 里的两段是同一段判定，三处各自保留一份）。命中任一分支时
 * `LOCAL = 0`——开挂取胜（要求 `LOCAL >= 2`）随之降级成开挂失败。
 * @returns {boolean} true = 人数已满
 */
function hero_cap_reached() {
  const charanum = era.getAddedCharacters().length;
  const f = (n) => era.get(`flag:${n}`) || 0;
  if (f(82) === 0 && charanum > 60) {
    return true;
  }
  if (f(87) === 0 && f(89) === 0 && f(91) === 0 && charanum > 65) {
    return true;
  }
  if (
    f(87) * f(89) === 0 &&
    f(89) * f(91) === 0 &&
    f(91) * f(87) === 0 &&
    charanum > 70
  ) {
    return true; // （原式三对乘积，加括号，无优先级歧义）
  }
  if ((f(87) === 0 || f(89) === 0 || f(91) === 0) && charanum > 75) {
    return true;
  }
  if (f(92) < 15 && charanum > 80) {
    return true;
  }
  if (f(94) === 0 && charanum > 90) {
    return true;
  }
  return charanum >= MAX_CHARANUM;
}

/**
 * 被叫阵的敌人被抓住之后，落在哪个角色号上。
 *
 * 【2026-10-27 修】原来直接 `era.addCharacter(job)`，而 `CHALLENGE_AREAS` 给的
 * job 恒是 1/5/9/10/12/14/16 之一（勇者 16 位里的固定号）。只要那个号**已经在队**
 * （玩家自己育成过、甚至正是这次派出去的那位），引擎的 `addCharacter` 会先把它从
 * `data.no` 里剔掉、重置它的全部数据表，再按预设重新填（`background.js` 的
 * addCharacter）——玩家派出去的勇者就被**就地改造成刚抓到的女武神**，人等于没了。
 * 这与 `event/enter-enemy.js` 的「同号加入会重建现有角色」是同一个坑（那边早已改成
 * 只从空位里抽，见 `get_enemy`）。这里同样只挑空位：
 *   1. 先试 `CHALLENGE_AREAS` 指定的预设号（空着就用它，保持原本的立绘/名字池）；
 *   2. 全被占了就退到当前进度允许的任意空位；
 *   3. 编制已满 → 返回 0，调用点取消捕获，绝不覆盖在队角色。
 * @param {number|number[]} job 地区表里的预设号（或其数组）
 * @param {(n: number) => number} rand 随机源
 * @returns {number} 可用的角色号；0 = 勇者位已满
 */
function pick_capture_slot(job, rand) {
  const free = get_free_random_hero_slots(true);
  const preferred = Array.isArray(job) ? job : [job];
  for (const id of preferred) {
    if (free.includes(id)) {
      return id;
    }
  }
  if (free.length === 0) {
    return 0;
  }
  return free[rand(free.length)];
}

/**
 * invasion_event_challenge：侵略中途事件（被勇者叫阵单挑）。
 *
 * 入口检查是纯 `&&` 链，对 0/2/3 放行、对 1 早退（无优先级歧义）。
 * 地区的位域检查（`SIF EX_FLAG:95 & bit → RETURN -1`）保证每块地盘的
 * 「被叫阵」只发生一次；开挂取胜支把该位置起（`EX_FLAG:95 = LOCAL:20`）。
 *
 * `SINKOU` 按引用改写（`#DIM REF SINKOU`）：只有 `[3] 无视，全军进攻`
 * 的「损失一般」档会改成 ×4/5。
 *
 * @param {number} area 侵攻地区 FLAG 下标（81）
 * @param {number} sindo 征服标记 FLAG 下标（82）
 * @param {number} inv_type 出兵类别（0/2/3）
 * @param {{sinkou: number, yusya_i: number}} state 共享局部量
 * @param {(n: number) => number} [rand] RAND:N 随机源（RAND:2/4/10 的上界）
 * @returns {Promise<number>} 0 = 继续侵攻；-1 = 检查早退（继续侵攻）；
 *   1 = 侵攻中止
 */
async function invasion_event_challenge(
  area,
  sindo,
  inv_type,
  state,
  rand = default_rand,
) {
  // SIF INV_TYPE != 0 && INV_TYPE != 2 && INV_TYPE != 3 → RETURN -1
  if (inv_type !== 0 && inv_type !== 2 && inv_type !== 3) {
    return -1;
  }
  const yusya = state.yusya_i;
  const info = CHALLENGE_AREAS[area] ?? {
    place: '',
    spot: '',
    foe: '',
    leave: '',
    skill: '',
    race: 0,
    job: 0,
    bit: 0,
  };
  // `LOCAL:12 = RAND:2 ? a # b`——掷骰在选区时就发生
  const job = Array.isArray(info.job)
    ? rand(2) !== 0
      ? info.job[0]
      : info.job[1]
    : info.job;
  const kill_bits = (era_exflag.defeated_heroes_bits || 0) | info.bit; // LOCAL:20
  // 等四条 `SIF EX_FLAG:95 & bit → RETURN -1`（每块地盘只来一次）
  if (((era_exflag.defeated_heroes_bits || 0) & info.bit) !== 0) {
    return -1;
  }

  // 三条 INV_TYPE 各自的登场（PRINTDATA/PRINTDATAL 的随机抽取走 rand）
  let choice; // L_CHOICE
  if (inv_type === 2) {
    era.print(
      `魔王军浩浩荡荡地向${info.place}进发着，却在${info.spot}前停下了脚步。`,
    );
    era.print(`原来是一名${info.foe}在大军的前方挡住了道路。`);
    for (const line of printdata(rand, [
      [
        '『哎呀真是好多人啊，人家好紧张呢～』',
        '『快去叫亲爱的魔王大人出来，人家要和他比试比试呢』',
      ],
      ['『今天运气真是不错哦～』', '『叫魔王出来，他的脑袋是我的了！』'],
      [
        '『这就是魔王军啊，与其说是军队倒不如说是哪里冒出来的犯罪团伙呢～』',
        '『快去叫你们的魔王出来，就说有人来取他的性命了』',
      ],
      [
        '『咦？传闻中的魔王军呢』',
        '『听说你们的魔王很厉害，不知道能否有幸过两手呢』',
      ],
    ])) {
      era.print(line);
    }
    era.print(`毫无紧张感的${info.foe}这样说着。`);
    era.print(
      `面对${info.foe}的挑衅，${chara_nickname(yusya)}决定……`, // PRINTFORMW
    );
    await era.waitAnyKey();
    era.printButton('召唤魔王应战', 1);
    era.printButton('亲自上前处理', 2);
    era.printButton('无视，全军进攻', 3);
    choice = await fort_choice([1, 2, 3]); // $INPUT_LOOP
    if (choice === 1) {
      era.print(`魔王回应了${chara_nickname(yusya)}召唤前来迎战${info.foe}。`);
    } else if (choice === 2) {
      era.print(`${chara_nickname(yusya)}决定亲自迎战${info.foe}。`);
    } else {
      era.print(
        `在${chara_nickname(yusya)}一声令下，魔王军缓缓前进，展开了对${info.foe}战斗。`,
      );
    }
  } else if (inv_type === 3) {
    era.print(
      `${chara_nickname(yusya)}向${info.place}进发着，却在${info.spot}前被一名突然出现的${info.foe}拦下了脚步。`,
    );
    for (const line of printdata(rand, [
      [
        '『哎呀～是亲爱魔王大人的手下呢』',
        '『既然魔王大人不肯出来，人家只好和你比试比试了呢』',
      ],
      ['『今天运气真是不错哦～可怜的魔族，你的脑袋是我的了！』'],
      ['『闻到魔物的味道就过来了，看我发现了什么有趣的东西呢……有遗言么？』'],
      [
        '『咦？是魔王手下的那个谁呢』',
        '『既然魔王那么厉害，想必你也不简单吧。来过两手吧』',
      ],
    ])) {
      era.print(line);
    }
    // 这里是纯空白行，ere 侧不打空行
    await era.waitAnyKey(); // WAIT
    choice = 2;
  } else {
    era.print(
      `魔王军浩浩荡荡地向${info.place}进发着，却在${info.spot}前停下了脚步。`,
    );
    era.print(`原来是一名${info.foe}在大军的前方挡住了道路。`);
    for (const line of printdata(rand, [
      ['『哎呀真是好多人啊，人家好紧张呢～』'],
      ['『今天运气真是不错哦～可悲的魔族，你们的脑袋是我的了！』'],
      ['『啊～哪里冒出来的犯罪团伙呢～这就来取你们的性命了』'],
      ['『咦？传闻中的魔王军呢。既然撞上了就怪你们运气不佳好了』'],
    ])) {
      era.print(line);
    }
    era.print(`毫无紧张感的${info.foe}这样说着。`);
    // 两段之间是纯空白行（不产生输出），ere 侧不打空行
    choice = 3;
    era.print(
      `在意识到敌人只有一个人后，魔王军向敢于挑衅的${info.foe}发起了猛烈的进攻。`, // PRINTFORMW
    );
    await era.waitAnyKey();
  }

  // [1] 召唤魔王应战
  if (choice === 1) {
    if (era_flag.money >= 3000) {
      // 道具二选一（钱不够就直接落到堂堂正正）
      era.print('但对方看起来也不是省油的灯、未必能稳操胜券、');
      era.print('好在魔王身上携带了些一次性魔法道具、');
      era.print('虽然价格昂贵但威力巨大、');
      era.print('魔王考虑着是否要在决斗中使用这些道具……');
      era.printButton('使用秘宝道具', 1);
      era.printButton('堂堂正正一决胜负', 2);
      choice = await fort_choice([1, 2]); // $INPUT_LOOP2
    } else {
      choice = 2;
    }
    const roll = rand(10);
    // 人数上限七分支：命中即 LOCAL = 0 → 开挂取胜不成立
    const full = hero_cap_reached();
    const local = full ? 0 : roll;
    // 先检查容量再使用道具；满员不是掷骰失败，不应白扣 3000 G。
    const capture_slot = choice === 1 && !full ? pick_capture_slot(job, rand) : 0;
    if (choice === 1 && capture_slot === 0) {
      era.print(`然而${info.foe}趁乱挣脱了束缚、${info.leave}。`);
      era.print('当前没有可用的勇者位，这一趟没能带回新的俘虏，未花费金钱。');
      await era.waitAnyKey();
      return 0;
    }
    // 开挂取胜
    if (choice === 1 && local >= 2) {
      era.print(`魔王和${info.foe}的战斗开始了。`);
      // 的 PRINTFORM 与 PRINTDATAL 的第一行同显示行（归并见文件头）
      const items = printdata(rand, [
        [
          `魔王趁${info.foe}不备，向${info.foe}扔出了高级泥沼卷轴。`,
          `${info.foe}陷入了泥沼中，动弹不得，被魔王抓住了。`,
        ],
        [
          `魔王趁${info.foe}不备，向${info.foe}扔出了强效麻痹药水。`,
          `药瓶正中的${info.foe}在药水的作用下动弹不得，被魔王抓住了。`,
        ],
        [
          `魔王趁${info.foe}不备，向${info.foe}祭起了邪能封印壶。`,
          `${info.foe}猝不及防被吸进了封印壶内，被魔王抓住了。`,
        ],
      ]);
      era.print(`在试探数合之后，${items[0]}`); // 首行
      for (const line of items.slice(1)) {
        era.print(line); // 同一 DATALIST 的后续行
      }
      era.print(''); // PRINTFORML（空行）
      era.print(`魔王军高呼魔王万岁，继续向${info.place}进发。`); // PRINTFORMW
      await era.waitAnyKey();
      // 生成一名对应种族职业的勇者（落在刚挑好的空位 capture_slot 上）
      era.addCharacter(capture_slot); // ADDCHARA LOCAL:12
      await add_chara_ex(capture_slot);
      await char_make(capture_slot, 0, info.race, rand); // CHARA_MAKE(…, LOCAL:10)
      chara(capture_slot).invasion.状态 = 0; // CFLAG:A:1 = 0
      era.print(`${chara_nickname(capture_slot)}被魔王抓住了。金钱-3000`); // PRINTFORMW
      await era.waitAnyKey();
      era_flag.money -= 3000;
      era_exflag.legit_money -= 3000;
      era_exflag.defeated_heroes_bits = kill_bits;
      era_exflag.prestige = era_exflag.prestige + 1;
      await prompt_invasion_crystal({
        kind: 'maou_glory',
        region_name: info.place,
        detail: `智擒${info.foe}`,
      });
      return 0;
    }
    // 开挂失败
    if (choice === 1) {
      era.print(`魔王和${info.foe}的战斗开始了。`);
      // 的 PRINTFORM 与 PRINTDATAL 的第一行同显示行（归并见文件头）
      const items = printdata(rand, [
        [`魔王趁${info.foe}不备，向${info.foe}扔出了高级泥沼卷轴。`],
        [`魔王趁${info.foe}不备，向${info.foe}扔出了强效麻痹药水。`],
        [`魔王趁${info.foe}不备，向${info.foe}祭起了邪能封印壶。`],
      ]);
      era.print(`在试探数合之后，${items[0]}`); // （三选一整行）
      era.print(`然而${info.foe}提前察觉了魔王的动作，躲闪掉了。`);
      era.print(`在鄙夷地看了魔王一眼后，${info.foe}${info.leave}。`);
      era.print(
        `虽然被人鄙视了，但腼着脸的魔王命令魔王军继续向${info.place}前进。`,
      );
      era.print('');
      era.print('金钱-3000。'); // PRINTFORMW
      await era.waitAnyKey();
      era_flag.money -= 3000;
      era_exflag.legit_money -= 3000;
      return 0;
    }
    // 不开挂取胜
    if (local < 2) {
      era.print(`魔王和${info.foe}的战斗开始了、`);
      era.print(`尽管${info.foe}的${info.skill}、`);
      era.print('但还是敌不过魔王的邪恶魔法、');
      era.print('很快就成为了一具尸体。');
      era.print(`魔王军高呼魔王万岁、继续向${info.place}进发。`);
      era.print('');
      era.print('魔王魔力减少50%、魔王经验+500'); // PRINTFORMW
      await era.waitAnyKey();
      chara(0).dungeon.气力 = Math.trunc(chara(0).dungeon.气力 / 2); // BASE:MASTER:1
      chara(yusya).dungeon.战斗经验 += 500; // EXP:YUSYA_I:80
      await prompt_invasion_crystal({
        kind: 'maou_glory',
        region_name: info.place,
        detail: `力斩${info.foe}`,
      });
      return 0;
    }
    // 不开挂失败
    era.print(`魔王和${info.foe}的战斗开始了、`);
    era.print(`${info.foe}的${info.skill}、`);
    era.print('魔王左支右绌、招架不住、');
    era.print(`被${info.skill}抓住空隙、达成了重伤。`);
    era.print('魔王军士气动摇、救下昏迷的魔王匆匆逃回魔王城。');
    era.print('');
    era.print('魔王体力魔力清空、侵攻中止'); // PRINTFORMW
    await era.waitAnyKey();
    chara(0).dungeon.体力 = 0; // BASE:MASTER:0
    chara(0).dungeon.气力 = 0; // BASE:MASTER:1
    return 1;
  }

  // [2] 亲自上前处理（Map 3 奈菲尔一阶【蜃楼惑心舞】：胜率从 20% 提升至 80% 且免除体力折半惩罚）
  if (choice === 2) {
    const roll = rand(10);
    const nefer_dance = has_expedition_perk(3, false);
    const win_threshold = nefer_dance ? 8 : 2;
    if (roll < win_threshold) {
      if (nefer_dance) {
        era.print(`【奈菲尔/蜃楼惑心舞】曼妙舞影扰乱了${info.foe}的视线，令其剑势门户大开！`);
      }
      era.print(`${chara_nickname(yusya)}与${info.foe}开始了战斗。`);
      era.print(
        `虽然${info.foe}${info.skill}，但却被${chara_nickname(yusya)}抓住机会打伤了。`,
      );
      era.print(`${info.foe}心有不甘地${info.leave}。`);
      era.print(
        inv_type === 2
          ? `魔王军高呼万岁，继续向${info.place}进发。`
          : `${chara_nickname(yusya)}继续向${info.place}进发。`,
      );
      era.print('');
      if (nefer_dance) {
        era.print(`${chara_nickname(yusya)}经验+500（蜃楼惑心舞免除体力折损）`);
        await era.waitAnyKey();
        chara(yusya).dungeon.战斗经验 += 500;
      } else {
        era.print(`${chara_nickname(yusya)}经验+500，体力-50%`); // PRINTFORMW
        await era.waitAnyKey();
        chara(yusya).dungeon.战斗经验 += 500;
        chara(yusya).dungeon.体力 = Math.trunc(chara(yusya).dungeon.体力 / 2);
      }
      return 0;
    }
    if (roll < 6) {
      // 奴隶不分胜负 40%
      era.print(`${chara_nickname(yusya)}与${info.foe}开始了战斗。`);
      era.print(
        `虽然${info.foe}${info.skill}，但${chara_nickname(yusya)}也不遑多让。`,
      );
      era.print(`在大战几百回合之后，${info.foe}心有不甘地${info.leave}。`);
      // 两段之间是纯空白行（不产生输出），ere 侧不打空行
      era.print(
        inv_type === 2
          ? `魔王军高呼万岁，继续向${info.place}进发。`
          : `${chara_nickname(yusya)}继续向${info.place}进发。`,
      );
      era.print('');
      era.print(`${chara_nickname(yusya)}体力-90%`); // PRINTFORMW
      await era.waitAnyKey();
      chara(yusya).dungeon.体力 = Math.trunc(chara(yusya).dungeon.体力 / 10);
      return 0;
    }
    // 奴隶失败 40%
    era.print(`${chara_nickname(yusya)}与${info.foe}激烈交战起来。`);
    era.print(
      `${info.foe}的${info.skill}，没过多久，${chara_nickname(yusya)}就被${info.foe}打晕了过去。`,
    );
    era.print(`${info.foe}轻蔑的一笑，${info.leave}。`);
    if (inv_type === 2) {
      era.print('失去指挥官的魔王军只好撤退了。');
    } else if (captive_route() && (era.get(`flag:${sindo}`) || 0) === 0) {
      // `(FLAG:5 & 128) && !FLAG:SINDO`——纯 `&&` 链，无优先级歧义
      era.print(`晕过去的${chara_nickname(yusya)}成为了狂王的俘虏。`);
      chara(yusya).invasion.状态 = 9;
    } else {
      era.print(
        `不知道过了多久后才苏醒过来的${chara_nickname(yusya)}原路返回了。`,
      );
      chara(yusya).invasion.状态 = 0;
    }
    return 1;
  }

  // [3] 无视，全军进攻（RAND:2：真值 = 撤退）
  if (rand(2) !== 0) {
    era.print('然而由于地形狭窄魔王军的数量优势无法发挥、');
    era.print(`并且${info.foe}的${info.skill}、`);
    era.print('在损失了大批魔物之后、');
    era.print(`${info.foe}轻蔑的一笑、${info.leave}。`);
    era.print('魔王军元气大伤只好撤退了。');
    era.print('');
    era.print('侵攻中止。'); // PRINTFORMW
    await era.waitAnyKey();
    return 1;
  }
  era.print('然而由于地形狭窄魔王军的数量优势无法发挥、');
  era.print(`并且${info.foe}的${info.skill}、`);
  era.print('导致损失了不少魔物、');
  era.print(`最后${info.foe}体力不支、${info.leave}。`);
  era.print(`付出了不少代价的魔王军、继续向${info.place}进发。`);
  era.print('');
  era.print('魔物数量-20%。'); // PRINTFORMW
  await era.waitAnyKey();
  state.sinkou = Math.trunc((state.sinkou * 4) / 5);
  return 0;
}

/**
 * PRINTDATA / PRINTDATAL 的随机抽取（等概率选中一组，逐行返回）。
 *
 * PRINTDATA 与 PRINTDATAL 各含若干
 * DANTA/DATALIST/DATAFORM 块，引擎「等概率随机选择一个显示」——一次
 * `RAND:块数`。ere 侧无全局 RAND 序列（#117 决议），改用注入的 rand，
 * 上界 = 块数（两种命令同款）。
 *
 * @param {(n: number) => number} rand 随机源
 * @param {string[][]} blocks 候选块（每块若干行）
 * @returns {string[]} 选中块的行
 */
function printdata(rand, blocks) {
  return blocks[rand(blocks.length)];
}

/** medal_bonus 的十一档补正（降序 IF 链：命中即返，不再往下判） */
const MEDAL_TIERS = [
  { over: 500, bonus: 160 },
  { over: 250, bonus: 150 },
  { over: 150, bonus: 140 },
  { over: 100, bonus: 130 },
  { over: 60, bonus: 120 },
  { over: 40, bonus: 110 },
  { over: 30, bonus: 105 },
  { over: 20, bonus: 104 },
  { over: 15, bonus: 103 },
  { over: 10, bonus: 102 },
  { over: 5, bonus: 101 },
];

/**
 * medal_bonus：勋章补正（EXP 第 81 位分档）。
 *
 * 十一档降序判定，命中即打印角色呼名 +「的勋章补正」+ 一个全角
 * 空格 + `x1.xx`（U+3000 对齐）并等键，返回 100-160 的百分比。未达首档
 * （≤5 枚）返回 100 且不打任何输出。
 *
 * 实参 cid 是角色 ID：缺省调用传 0（魔王）；[3] 路线传勇者号（#503 接
 * 真），[2] 路线传领军勇者。
 *
 * @param {number} [cid] 角色 ID（EXP 与 CALLNAME 的下标）
 * @returns {Promise<number>} 补正百分比（100-160）
 */
async function medal_bonus(cid = 0) {
  const medals = chara(cid).event.勋章经验; // EXP:cid:81
  const tier = MEDAL_TIERS.find((t) => medals > t.over);
  if (tier === undefined) {
    return 100; // LOCAL = 100（无补正档）
  }
  // 等：%CALLNAME:ARG% 取自呼び名（callname:cid:-2）。全角空格不能进
  // 模板串（no-irregular-whitespace），按既有先例拼普通字符串字面量
  era.print(
    chara_nickname(cid) + '的勋章补正　x' + (tier.bonus / 100).toFixed(2),
  );
  await era.waitAnyKey(); // PRINTFORMW 的 WAIT
  return tier.bonus;
}

/**
 * sengen_video_bonus：投放量的随机加成。
 *
 * RESULT 是**按引用回传**的实参（`TIMES RESULT, …` 直接改写调用方的
 * RESULT），ere 侧改成返回值由调用方接。MODE 0（普通）先跳 `$MODE_0`
 * 段，只掷两枚；MODE 1（奸商）先掷三枚加成再落同一段——
 * **判定顺序即 RAND 消费顺序，不可交换**。
 * MODE 1 只会变大（`RESULT <= M → RESULT = M` 保底），
 * MODE 0 可能缩水到 0（×0.80 截断），调用方据此走「投放失败」分支。
 *
 * @param {number} result 投放数（RESULT 的传入值）
 * @param {number} [mode] 0 = 普通，1 = 奸商（MODE 的默认值 0）
 * @param {(n: number) => number} [rand] 随机源（RAND:2/3/4 的上界）
 * @returns {number} 加成后的投放数（回写的 RESULT）
 */
function sengen_video_bonus(result, mode = 0, rand = default_rand) {
  const base = result; // M = RESULT
  let placed = result;
  if (mode !== 0) {
    // 奸商加成段（MODE == 0 时被跳过）
    placed = times(placed, 1.1);
    if (rand(2) === 0) placed = times(placed, 1.2);
    if (rand(3) === 0) placed = times(placed, 1.2);
    if (rand(4) === 0) placed = times(placed, 1.2);
  }
  // $MODE_0 段，两种 MODE 共用
  if (rand(2) === 0) placed = times(placed, 1.2);
  if (rand(3) === 0) placed = times(placed, 0.8);
  // 提示与保底（四条 SIF 的先后即输出次序）
  if (placed > base && mode === 1) {
    era.print('奸商们制作更多的版本提升了投放效果。');
  }
  if (mode === 1 && placed <= base) {
    placed = base;
  }
  if (placed > base && mode === 0) {
    era.print('在投放过程中似乎传出了不同的版本，投放效果提升了。');
  }
  if (placed < base) {
    era.print('似乎有些水晶球投放不是太成功。');
  }
  return placed;
}

// 已获得的库存不等于当前正在流行；展示、手动输入和支付都按同一条件判定。
function has_active_promotion() {
  return era_exflag.crystal_ball_deployed > 0 &&
    era_exflag.crystal_ball_popularity > 0 &&
    era_exflag.crystal_ball_expire > 0;
}

/**
 * sengen_video：水晶球投放菜单（post_conquest_menu 的 [1000]，进入后
 * RETURN 0）。
 *
 * 四档操作：投放、雇奸商代理投放（付 5000G/枚 或 1 枚勋章）、花钱增强
 * 流行效果、花钱延长流行时间；[999] 退出。
 *
 * 循环写法沿用文件头的既有取舍：回主菜单重画整屏、子画面只重问不重画；
 * 选项 `PRINTL [n] …` 改 printButton（引擎自动拼 `[n] `，正文不得自带前缀，
 * PR #30）；`{值,N}` 走 pad_number。
 *
 * 两处行为在此登记：
 *   - 犒赏段的两条按钮渲染条件（`(M*5000) < MONEY`、`M < EXP:0:81`）与
 *     接受条件同式，但支付发生在**加成之后**、判断条件用的是 `M`（= 投入数）：
 *     `M*5000 == MONEY` 或 `M == 勋章数` 时按钮不渲染，而引擎白名单会拒收
 *     未渲染的 [1]/[2]，玩家只能重问；
 *   - 效果增强与时长延长在随机段之后各有一道封顶（×2 / +5）与一道保底
 *     （时长的 `(9013 - M) < 1 → M + 1`，即最小也涨 1 天）。
 *
 * 三处由引擎行为带出的说明（都不是行为偏离）：
 *   - 六处数值读数走 number_input()：空输入与非数字归一到 0，见该函数的
 *     JSDoc（引擎侧空输入会被重问掉，游戏层看不到空值）；
 *   - 菜单每轮至少打印 `[999]`，所以 `STOCK == 0 && RESULT != 999` 与落尾
 *     的空 ELSE 在真引擎里都不可达——白名单外的手工键入送不到游戏层，两
 *     支都按原样保留；
 *   - 顶栏的 `\t\t` 与前导空格是既有的对齐写法（同 page-chara-shop.js 的
 *     `\t\t` 先例）；引擎输出走 HTML 会折叠连续空白，列对齐在实机上不成
 *     立，这是全项目共有的一条表现层差异。
 *
 * @param {(n: number) => number} [rand] 随机源（增强段的 RAND:2/5 与
 *   SENGEN_VIDEO_BONUS 的上界）
 * @returns {Promise<0>} 两条出口都 RETURN 0
 */
async function sengen_video(rand = default_rand) {
  // $INPUT_LOOP（画在循环头：GOTO INPUT_LOOP 即重画）
  menu: for (;;) {
    // 每轮绘制前换屏：画面上只有当前这一屏（ADR-0009）
    await change_screen();
    const stock =
      era_exflag.crystal_ball_stock - era_exflag.crystal_ball_deployed;
    era.drawLine();
    // 可用于投放的水晶球{STOCK,3}部\t\t已投放{EX_FLAG:9011,3}部
    era.print(
      `可用于投放的水晶球${pad_number(stock, 3)}部\t\t已投放${pad_number(
        era_exflag.crystal_ball_deployed,
        3,
      )}部`,
    );
    const active = has_active_promotion();
    if (active) {
      era.print(
        `${NBSP.repeat(8)}正流行的有${pad_number(
          era_exflag.crystal_ball_popularity,
          3,
        )}部\t\t${pad_number(era_exflag.crystal_ball_expire, 2)}天后将过时`,
      );
    } else {
      era.print(' 目前没有投放中的水晶球');
    }
    era.drawLine();
    if (stock > 0) {
      era.printButton('投放水晶球', 1);
      era.printButton('派奸商投放水晶球', 2);
      if (active) {
        era.printButton('增强流行效果', 3);
        era.printButton('延长流行时间', 4);
      }
    } else {
      era.print('当前没有可以用于投放的水晶球');
    }
    let cult_open = false;
    try {
      cult_open = require('#/system/stronghold/maou-cult').is_cult_unlocked();
    } catch (_) {}
    if (cult_open) {
      era.printButton('转入魔界布道投放（提升魔王教团信仰与旧神动摇）', 5);
    }
    era.drawLine();
    era.printButton('离开', 999);

    const result = await number_input();
    if (result === 5 && cult_open) {
      await require('#/system/stronghold/maou-cult').deploy_cult_crystals(rand);
      continue;
    }
    if (stock <= 0 && result !== 999) continue;
    if ((result === 3 || result === 4) && !has_active_promotion()) continue;

    if (result === 1) {
      // 投放
      era.drawLine();
      era.print('通过投放拍摄的影像，激起反抗魔王的决心。');
      era.drawLine();
      era.print(`请输入要投放的数量（可用 ${stock} 部，输入 0 返回）`);
      era.printButton('返回菜单', 0);
      // $INPUT_LOOP_TMP0（0 = 回菜单，自由数字输入必须关闭 useRule 防止误绑菜单按钮白名单）
      let count;
      for (;;) {
        count = await number_input({ useRule: false });
        if (count === 0) {
          continue menu; // GOTO INPUT_LOOP
        }
        if (count < 0 || !Number.isInteger(count)) {
          era.print('请输入 0 或正整数');
          continue;
        }
        if (count > stock) {
          era.print('超出数量，请重新输入');
          continue; // GOTO INPUT_LOOP_TMP0
        }
        break;
      }
      era_exflag.crystal_ball_deployed += count; // EX_FLAG:9011 += RESULT
      // sengen_video_bonus 的返回值即回写后的投放数
      const placed = sengen_video_bonus(count, 0, rand);
      if (placed >= 1) {
        era.print(`成功投放${placed}部水晶球`);
        await era.waitAnyKey(); // PRINTFORMW 的 WAIT
        era_exflag.crystal_ball_popularity += placed;
        era_exflag.crystal_ball_expire += placed;
      } else {
        era.print('投放，似乎失败了。');
        await era.waitAnyKey(); // PRINTFORMW 的 WAIT
      }
      // 分支出口已各自等键（PRINTFORMW 的 WAIT），回菜单换屏前无未读输出
      continue; // GOTO INPUT_LOOP
    }

    if (result === 2) {
      // 奸商代理投放
      era.drawLine();
      era.print('通过奸商代理投放拍摄的影像，或许更能激起反抗魔王的决心。');
      era.print('但需要收取代理酬劳，每部5000G或是1枚勋章。');
      era.drawLine();
      era.print(`请输入要投放的数量（可用 ${stock} 部，输入 0 返回）`);
      era.printButton('返回菜单', 0);
      // $INPUT_LOOP_TMP1（自由数字输入关闭 useRule，防止误绑菜单按钮白名单）
      let count;
      for (;;) {
        count = await number_input({ useRule: false });
        if (count === 0) {
          continue menu; // GOTO INPUT_LOOP
        }
        if (count < 0 || !Number.isInteger(count)) {
          era.print('请输入 0 或正整数');
          continue;
        }
        if (count > stock) {
          era.print('超出可投放数量，请重新输入');
          continue; // GOTO INPUT_LOOP_TMP1
        }
        // 两种酬劳都付不起：重问
        if (count > chara(0).event.勋章经验 && count * 5000 > era_flag.money) {
          era.print('没有足够的奖赏来打动奸商');
          continue; // GOTO INPUT_LOOP_TMP1
        }
        break;
      }
      era_exflag.crystal_ball_deployed += count; // EX_FLAG:9011 += RESULT
      // 奸商模式的 sengen_video_bonus；犒赏段消费的
      // M 就是调用前的投入数（M 是全局量，赋值后一直留到调用方）
      const base = count;
      const placed = sengen_video_bonus(count, 1, rand);
      if (placed >= 1) {
        era.print(`成功投放${placed}部水晶球`);
        await era.waitAnyKey(); // PRINTFORMW 的 WAIT
        era_exflag.crystal_ball_popularity += placed;
        era_exflag.crystal_ball_expire += placed;
        if (base * 5000 <= era_flag.money) {
          era.printButton('犒赏金币', 1);
        }
        if (base <= chara(0).event.勋章经验) {
          era.printButton('犒赏勋章', 2);
        }
        // $INPUT_LOOP_TMP2（与前置余额门槛对齐为 <=，避免刚好够付时无按钮卡死）
        for (;;) {
          const pay = await number_input();
          if (pay === 1 && base * 5000 <= era_flag.money) {
            era.print(`犒赏了奸商${base * 5000}G`);
            era_flag.money -= base * 5000; // MONEY -= (M * 5000)
            era_exflag.legit_money -= base * 5000; // EX_FLAG:4444 -=
            break;
          }
          if (pay === 2 && base <= chara(0).event.勋章经验) {
            era.print(`犒赏了奸商${base}枚勋章`);
            chara(0).event.勋章经验 -= base; // EXP:0:81 -= M
            break;
          }
          // ELSE → GOTO INPUT_LOOP_TMP2
        }
      } else {
        era.print('投放，似乎失败了。');
        await era.waitAnyKey(); // PRINTFORMW 的 WAIT
      }
      continue; // GOTO INPUT_LOOP
    }

    if (result === 3) {
      // 增强流行效果
      era.drawLine();
      era.print('通过奸商代理投放拍摄的影像，增强投放的效果。');
      era.print('将收取50000G或是5枚勋章。');
      era.drawLine();
      era.print('请选择要支付方式');
      if (era_flag.money > 50000) {
        era.printButton('支付金币', 1);
      }
      if (chara(0).event.勋章经验 > 5) {
        era.printButton('支付勋章', 2);
      }
      era.printButton('离开', 999);
      let pay;
      for (;;) {
        pay = await number_input();
        if (pay === 999 || !has_active_promotion()) continue menu;
        if (pay === 1 && era_flag.money > 50000) break;
        if (pay === 2 && chara(0).event.勋章经验 > 5) break;
      }
      // 按原倍率和截断顺序试算。低流行度可能取整后完全不变，不能收费。
      const before = era_exflag.crystal_ball_popularity;
      let grown = times(before, 1.2);
      if (rand(5) === 0) grown = times(grown, 1.6);
      if (rand(2) === 0) grown = times(grown, 1.2);
      grown = Math.min(grown, before * 2);
      if (grown <= before) {
        await era.printAndWait('本次未能提高流行度，未收取金币或勋章。');
        continue menu;
      }
      if (pay === 1) {
        era_flag.money -= 50000;
        era_exflag.legit_money -= 50000;
        era.print('犒赏了奸商50000G');
      } else {
        chara(0).event.勋章经验 -= 5;
        era.print('犒赏了奸商5枚勋章');
      }
      era_exflag.crystal_ball_popularity = grown;
      era.print('因为剪辑出了更多的版本，投放效果增强了');
      // 支付与效果播报在回菜单换屏前经按键确认（ADR-0009）
      await era.waitAnyKey();
      continue; // GOTO INPUT_LOOP
    }

    if (result === 4) {
      // 延长流行时间
      era.drawLine();
      era.print('通过增加投放量延长流行时间。');
      era.print('将收取50000G。');
      era.drawLine();
      if (era_flag.money > 50000) {
        era.printButton('支付', 1);
      }
      era.printButton('算了', 999);
      // $INPUT_LOOP_TMP4
      for (;;) {
        const pay = await number_input();
        if (!has_active_promotion()) continue menu;
        if (pay === 1 && era_flag.money > 50000) {
          era.print('支付了50000G');
          era_flag.money -= 50000;
          era_exflag.legit_money -= 50000;
          break;
        }
        if (pay === 999) {
          continue menu; // GOTO INPUT_LOOP
        }
        // ELSE → GOTO INPUT_LOOP_TMP4
      }
      // ×1.20，1/5 再 ×1.60，1/2 再 ×1.20，封顶 +5、保底 +1
      const before = era_exflag.crystal_ball_expire; // M = EX_FLAG:9013
      let grown = times(before, 1.2); // TIMES EX_FLAG:9013, 1.20
      if (rand(5) === 0) grown = times(grown, 1.6);
      if (rand(2) === 0) grown = times(grown, 1.2);
      if (grown > before + 5) grown = before + 5;
      if (grown - before < 1) grown = before + 1;
      era_exflag.crystal_ball_expire = grown;
      era.print('流行时间延长了');
      // 支付与播报在回菜单换屏前经按键确认（ADR-0009）
      await era.waitAnyKey();
      continue; // GOTO INPUT_LOOP
    }

    if (result === 999) {
      return 0; // （[999] 的 RETURN 0 与紧随其后落尾的空 ELSE 同值）
    }
    // 其余值落在空 ELSE 上：落尾即隐式 RETURN 0，同样退出菜单。
    // 真引擎里同样不可达（菜单每轮都打印 [999]，白名单外的手工键入送不到
    // 游戏层），两支都按原结构保留
    return 0;
  }
}

/**
 * @invasion_check：结局判定（#118 本体）。
 *
 * 四组 ELSEIF（顺序照旧，命中一组即止）：各领域侵攻度满 10000 且未征服
 * → 对应结局演出 + EX_FLAG:99 += 10 + PRINTL 声望+10。演出本体全部在
 * ere/event/event-ending.js（`ending_1` / `ending_3` / `ending_4` /
 * `ending_5`，都是真身）。
 *
 * 四组的可达性随 #505 变化：人间界组是阶段 1 的贯通终点；精灵/龙/天界
 * 三组自 #505 起可达——地区续接开出了 FLAG:86/88/90 的写入路径
 * （`add_region_progress`，出兵结算），把某个领域顶到 10000 且对应征服
 * 标记仍为 0 就会触发（三组的标记由各自 ENDING_x 置 1）。#118 时写的
 * 「窄路径不可达（对应无写入点）」对这三组已失效。
 *
 * 天神宫自 2026-10-20（天界终章 · 入口甲）起**在检查之列**：满 10000 且
 * 救援战还没演过（EX_FLAG:2817 == 0）→ `heaven_rescue()`。条件与幂等都在
 * 那个函数里（`era_exflag.shrine_progress() < 10000` / `heaven_finale_stage
 * >= 1` 两级早退），本处只负责「结算尾问一声」，不判第二次。
 *
 * 「结算尾 → invasion_check → ENDING_x」这条链有三条用例守着：人间界的
 * ENDING_1 由 test/page-invasion.test.js 的既有用例（窄路径跨 10000）覆盖，
 * 精灵组由「[1] 魔力结果段的已征服封顶」用例的第三条世界覆盖（地区续接把
 * FLAG:86 顶到 10000 → ENDING_3 + CHAR_GIFT 收下圣女），演出本体另有
 * test/event-ending.test.js 的表驱动用例。
 *
 * @returns {Promise<void>}
 */
/** 二周目继承侵攻度但未随行对应界域女主时的待补领位掩码槽（与 page-newgame-plus.js 同源） */
const SLOT_NGPLUS_MISSING_REALM_GIFTS = 9469;

const REALM_GIFT_DEFS = [
  { realmIdx: 0, bit: 1, cid: 35, label: '人间界公主·菲娅', area: 81, max: 10000 },
  { realmIdx: 1, bit: 2, cid: 31, label: '精灵圣女·琼', area: 86, max: 20000 },
  { realmIdx: 2, bit: 4, cid: 32, label: '龙族公主·普林希斯', area: 88, max: 35000 },
  { realmIdx: 3, bit: 8, cid: 33, label: '天使下任主神·嘉德', area: 90, max: 50000 },
];

/** 获取当前待补领的界域专属角色清单（自动剔除已在队角色，并兼容老二周目缺菲娅存档） */
function get_missing_realm_gifts() {
  const added = new Set(era.getAddedCharacters ? era.getAddedCharacters() : []);
  let mask = era.get(`cflag:0:${SLOT_NGPLUS_MISSING_REALM_GIFTS}`) || 0;
  let dirty = false;
  for (const def of REALM_GIFT_DEFS) {
    if ((mask & def.bit) !== 0 && added.has(def.cid)) {
      mask &= ~def.bit;
      dirty = true;
    }
  }
  if (dirty) {
    era.set(`cflag:0:${SLOT_NGPLUS_MISSING_REALM_GIFTS}`, mask);
  }
  const out = REALM_GIFT_DEFS.filter((def) => (mask & def.bit) !== 0);
  // 老二周目存档兜底：人间界已征服、菲娅未在队、未死亡记录、非展品（flag:84 === 0）
  if (
    !out.some((d) => d.realmIdx === 0) &&
    era_flag.human_realm_fallen !== 0 &&
    !added.has(35) &&
    (era.get('flag:1035') || 0) === 0 &&
    (era.get('flag:84') || 0) === 0
  ) {
    out.unshift(REALM_GIFT_DEFS[0]);
  }
  return out;
}

/** 传召已征服界域的待补领贡品菜单（不占时段） */
async function claim_missing_realm_gifts_menu(rand = default_rand) {
  for (;;) {
    const missing = get_missing_realm_gifts();
    if (missing.length === 0) {
      await era.printAndWait('当前没有待补领的已征服界域贡品。');
      return;
    }
    await change_screen();
    era.drawLine({ isSolid: true });
    era.print('【传召已征服界域贡品 / 补领未随行专属俘虏】（不占时段）');
    era.drawLine();
    for (const def of missing) {
      era.printButton(`- 补领：${def.label}`, def.realmIdx + 1);
    }
    era.drawLine();
    era.printButton('- 返回', 999);
    const pick = await number_input();
    if (pick === 999) return;
    const hit = missing.find((d) => d.realmIdx + 1 === pick);
    if (!hit) continue;
    await claim_realm_conquest_gift(hit.realmIdx, rand);
    const mask = era.get(`cflag:0:${SLOT_NGPLUS_MISSING_REALM_GIFTS}`) || 0;
    era.set(`cflag:0:${SLOT_NGPLUS_MISSING_REALM_GIFTS}`, mask & ~hit.bit);
  }
}

async function invasion_check() {
  // 人间界：FLAG:81 >= 10000 && FLAG:82 == 0 → ENDING_1
  if (
    era_flag.human_realm_invasion >= 10000 &&
    era_flag.human_realm_fallen === 0
  ) {
    await ending_1();
    era_exflag.prestige = era_exflag.prestige + 10; // EX_FLAG:99 += 10
    era.print('威望+10'); // PRINTL
    await grant_conquest_milestone_army_boost(100);
    return;
  }
  // 精灵领域：FLAG:86 >= 20000 && FLAG:87 == 0 → ENDING_3
  if (
    era_flag.elf_realm_invasion >= 20000 &&
    era_flag.elf_realm_conquered === 0
  ) {
    await ending_3();
    era_exflag.prestige = era_exflag.prestige + 10;
    era.print('威望+10'); // PRINTL
    await grant_conquest_milestone_army_boost(101);
    return;
  }
  // 龙之山脉：FLAG:88 >= 35000 && FLAG:89 == 0 → ENDING_4
  if (
    era_flag.dragon_realm_invasion >= 35000 &&
    era_flag.dragon_realm_conquered === 0
  ) {
    await ending_4();
    era_exflag.prestige = era_exflag.prestige + 10;
    era.print('威望+10'); // PRINTL
    await grant_conquest_milestone_army_boost(102);
    return;
  }
  // 天界：FLAG:90 >= 50000 && FLAG:91 == 0 → ENDING_5
  if (era_flag.heaven_invasion >= 50000 && era_flag.heaven_conquered === 0) {
    await ending_5();
    era_exflag.prestige = era_exflag.prestige + 10;
    era.print('威望+10'); // PRINTL
    await grant_conquest_milestone_army_boost(103);
    return;
  }
  // B1 补触：二周目继承侵攻度但未随行专属角色（或老二周目缺菲娅）时，再次出兵满 100% 自动补发
  const missing_gifts = get_missing_realm_gifts();
  for (const def of missing_gifts) {
    if ((era.get(`flag:${def.area}`) || 0) >= def.max) {
      await claim_realm_conquest_gift(def.realmIdx);
      const mask = era.get(`cflag:0:${SLOT_NGPLUS_MISSING_REALM_GIFTS}`) || 0;
      era.set(`cflag:0:${SLOT_NGPLUS_MISSING_REALM_GIFTS}`, mask & ~def.bit);
      return;
    }
  }
  // 天神宫：侵攻度满 50000 且救援战未演 → HEAVEN_RESCUE
  await heaven_rescue();
}

/**
 * 威望修正（魔力分支内的一份；怪物分支同构，两处共用本函数，#503 起
 * [0] 也走这里）。五档；0-20 档侵攻失败
 * （早退，返回 true 表示已 RETURN），21-40 档的提示是 PRINTW
 * （`PRINTW 侵攻战斗力减少`）——**要等键**，其余三档是 PRINTl/PRINTL（不等键）。
 * 等键使本函数变成 async（#503 审查发现：原先两行打印后直接返回，#117 起的
 * 存量偏差，[0] 也走这条档位后一并修正）。
 *
 * @param {number} sinkou 档前侵攻点
 * @returns {Promise<{sinkou: number, failed: boolean}>} 档后侵攻点 / 是否失败早退
 */
async function apply_prestige_tier(sinkou) {
  const prestige = era_exflag.prestige; // EX_FLAG:99 威望
  if (prestige <= 20 && prestige >= 0) {
    // 岌岌可危：SINKOU = 0，PRINTW 侵攻失败，RETURN 1
    era.print('威望值是【岌岌可危】');
    return { sinkou: 0, failed: true };
  }
  if (prestige <= 40 && prestige > 20) {
    // 动荡不安：÷4（PRINTW 的等键落在「侵攻战斗力减少」之后）
    era.print('威望值是【动荡不安】');
    era.print('侵攻战斗力减少');
    await era.waitAnyKey();
    return { sinkou: Math.floor(sinkou / 4), failed: false };
  }
  if (prestige <= 60 && prestige > 40) {
    // 略受质疑：×(100 + (p-60)*2) / 100（p-60 为负，打折）
    era.print('威望值是【略受质疑】');
    return {
      sinkou: Math.trunc((sinkou * (100 + (prestige - 60) * 2)) / 100),
      failed: false,
    };
  }
  if (prestige <= 80 && prestige > 60) {
    // 相安无事：无修正
    era.print('威望值是【相安无事】');
    return { sinkou, failed: false };
  }
  if (prestige > 80) {
    // 广受爱戴：×(100 + (min(p,120)-80)) / 100（加成，v0.8.0 修复威望>100 掉档归零问题）
    const eff_p = Math.min(120, prestige);
    era.print('威望值是【广受爱戴】');
    return {
      sinkou: Math.trunc((sinkou * (100 + (eff_p - 80))) / 100),
      failed: false,
    };
  }
  // 威望 < 0：无匹配档，不作修正
  return { sinkou, failed: false };
}

/**
 * invasion：侵略画面入口，按 FLAG:82 分派。
 *
 * 返回 0 = 取消（不消耗回合，回主菜单）；返回 1 = 回合已耗（调用方
 * page-shop 的 [109] 分支据此 BEGIN TURNEND）。
 *
 * 外层 `for (;;)` 承载 RESTART：菜单与其下各层
 * 把 RESTART 信号原样返回，这里重走入口分派——与「回到函数开头重新执行」
 * 等价（RESTART 常量的说明见上）。
 *
 * @param {(n: number) => number} [rand] RAND:N 随机源（透传到出兵路线）
 * @returns {Promise<number>} 0 / 1
 */
async function invasion(rand = default_rand) {
  for (;;) {
    const result =
      era_flag.human_realm_fallen !== 0
        ? await post_conquest_menu(rand) // IF FLAG:82：地上征服后菜单（#468）
        : await start_campaign(rand); // ELSE：目标区域默认人间界
    // 【悬赏】出兵一次（仅在实际完成出兵并消耗半日 result === 1 时上报，点返回/取消不误触发）
    if (result === 1) {
      await quest_report('campaign');
    }
    if (result !== RESTART) {
      return result;
    }
  }
}

/**
 * post_conquest_menu：地上征服后的地区选择菜单（#468）。
 *
 * 五条状态行（人间界固定「已征服」；精灵/龙之山/天界随各自 FLAG:87/89/91
 * 征服标记切换标签；天神宫随 route_33 开窗或 shrine_stage >= 4 切换，两
 * 条件都不满足时不渲染；圣灵骑士堡垒没有状态行，仅按钮文案随
 * FLAG:92 == 15 切换）+ 六个可选分支（[0] 与 [1]/[2]/[3]/[5] 都转
 * start_campaign()，区别只在地区实参——[1]/[2]/[3]/[5] 自 #505 起是真身；
 * [4] 转 arcana_fort() 真身，#470）+ [9] campaign_menu() + [999] 退出 +
 * [1000] sengen_video() + 已删除的 [1001] 分支（随 #638 去掉，
 * 键入 1001 落到拒收支——见文件头）。
 *
 * @param {(n: number) => number} [rand] RAND:N 随机源（转 start_campaign）
 * @returns {Promise<number|typeof RESTART>} 0 / 1；RESTART = 出兵路线里
 *   的 RESTART，由 invasion() 的外层循环重走入口分派
 */
async function post_conquest_menu(rand = default_rand) {
  // 每轮绘制前换屏：画面上只有当前这一屏（ADR-0009）——invasion() 的
  // RESTART 重入与本函数首绘都从这里开始
  await change_screen();
  // v0.6.4：初次征服人间界进入本页时，触发露露姆介绍「向着世界之外（远征猎场）」的首次引导剧情
  await require('#/system/campaign-roguelike').play_lulum_expedition_first_event();
  // 【2026-10-25】出兵前先看魔王自己的状态（与地城概况同一块）：
  // 气力是出兵成本、威望影响出兵效率，征服后菜单里同样要能看到。
  draw_maou_status();
  era.drawLine();
  // 五条状态行（BARSTR 偏离说明见文件头；圣灵骑士堡垒没有状态行，
  // 只有按钮，见下方 [4] 的注释）
  print_progress_line(
    '地上的魔界领土侵攻度',
    era_flag.human_realm_invasion,
    10000,
  );
  print_progress_line(
    era_flag.elf_realm_conquered >= 1
      ? '黑暗精灵的领土侵攻度'
      : '精灵族的领域侵攻度',
    era_flag.elf_realm_invasion,
    20000,
  );
  print_progress_line(
    era_flag.dragon_realm_conquered >= 1
      ? '混沌龙之山侵攻度'
      : '龙之山脉侵攻度',
    era_flag.dragon_realm_invasion,
    35000,
  );
  print_progress_line(
    era_flag.heaven_conquered >= 1 ? '堕天使的淫界侵攻度' : '天界侵攻度',
    era_flag.heaven_invasion,
    50000,
  );
  // route_33 的开窗区间（501-539 与 541-559，540 是区间里的空档）。窗口
  // 开着时 [5] 可点；派发对一切 route_33 > 500 放行（含 540 空档与 ≥560），
  const shrine_unlocked =
    era_exflag.route_33 > 500 ||
    era_exflag.shrine_stage >= 4 ||
    (era_exflag.heaven_finale_stage || 0) >= 1 ||
    era_flag.heaven_conquered === 2;
  const route_33_open =
    (era_exflag.route_33 >= 501 && era_exflag.route_33 < 540) ||
    (era_exflag.route_33 >= 541 && era_exflag.route_33 < 560) ||
    (era_flag.heaven_conquered === 2 &&
      (era_exflag.heaven_finale_stage || 0) < 1 &&
      (era_exflag.shrine_stage || 0) < 4);
  if (route_33_open) {
    print_progress_line('天神宫侵攻度', era_exflag.shrine_progress(), 50000);
  } else if (era_exflag.shrine_stage >= 4) {
    print_progress_line(
      '淫乱意志的神宫侵攻度',
      era_exflag.shrine_progress(),
      50000,
    );
  }
  const active_perks = get_active_expedition_perk_badges();
  if (active_perks.length > 0) {
    era.print([
      {
        content: ` 已激活位面首领权能：${active_perks.join(' / ')}`,
        title:
          '十阶异界远征首领双阶机制权能：生擒入牢即激活【一阶权能】（显示为[已生擒]），将其调教至爱慕或淫乱后额外觉醒【二阶权能】（显示为[已陷落/双阶全开]）。鼠标悬停在各首领权能名上可查看具体效果！',
      },
    ]);
  }
  const lv_cap_info = get_current_stage_lv_cap(0);
  era.print([
    {
      content: ` 当前魔界威权等级锁：魔王 Lv.${lv_cap_info.cap} / 部下 Lv.${get_current_stage_lv_cap(1).cap}（${lv_cap_info.stage_name}）`,
      title: `11阶段【魔界威权等级锁】：${lv_cap_info.next_hint}|每次首次攻破各界40%/80%关隘或100%彻底征服，都会解锁下一档等级上限并触发【破城全军升阶犒赏】（全军直升3~10级、加攻防体气并回满状态），溢出战斗经验完整保留。`,
    },
  ]);
  era.drawLine();
  era.print('地面上已被你征服了，你指挥着你的军队准备进攻其他领土……');
  const boss_ready_tag = (region) =>
    is_final_boss_ready(region) ? '【破界决战就绪：进后按 [6]】' : '';
  era.printButton('- 巡视地上的魔界领土（已征服）', 0);
  era.printButton(
    era_flag.elf_realm_conquered >= 1
      ? '- 巡视黑暗精灵的领土（已征服）'
      : `- 入侵精灵族的领域${boss_ready_tag(CAMPAIGN_REGIONS[1])}`,
    1,
  );
  era.printButton(
    era_flag.dragon_realm_conquered >= 1
      ? '- 巡视混沌龙之山（已征服）'
      : `- 入侵龙之山脉${boss_ready_tag(CAMPAIGN_REGIONS[2])}`,
    2,
  );
  era.printButton(
    era_flag.heaven_conquered >= 1
      ? '- 巡视堕天使的淫界（已征服）'
      : `- 入侵天界${boss_ready_tag(CAMPAIGN_REGIONS[3])}`,
    3,
  );
  // FLAG:92（arcana_fort_stage）是位掩码，不是线性阶段数：&1 东 &2 南
  // &4 西 &8 北（arcana_fort 自身按 |= 逐门置位），
  // 15 = 四门全破；这里只判「是否全部攻陷」，不代表推进到第几关
  era.printButton(
    era_flag.arcana_fort_stage === 15
      ? '- 巡视圣灵骑士的卖春堡垒（已征服）'
      : '- 攻略圣灵骑士的堡垒',
    4,
  );
  // [5] 的渲染与派发同一道检查（shrine_unlocked）：窗口开着才渲染，
  // 标签随剧情阶段切换；派发拒收窗口外的键入（见下方派发检查）。
  if (shrine_unlocked) {
    if (era_exflag.shrine_stage >= 4) {
      era.printButton('- 巡视堕落神宫（已征服）', 5);
    } else if (era_exflag.shrine_stage >= 1) {
      era.printButton(`- 天神宫广场${boss_ready_tag(CAMPAIGN_REGIONS[5])}`, 5);
    } else if (route_33_open) {
      era.printButton(`- 攻略天神宫${boss_ready_tag(CAMPAIGN_REGIONS[5])}`, 5);
    }
  }
  // 狂王城：四门全破并审问过金红桃后出现（FLAG:225）；已定线（胜/败/反叛）后收起
  if (era_flag.crazylord_castle === 1 && era_flag.route_34 < 10) {
    era.printButton('- 攻略狂王城', 6);
  }
  // 四界总督府（WO-G1）：已征服至少人间界即可进入
  {
    const gov = require('#/system/stronghold/realm-governance');
    gov.ensure_governance_init();
    const conquered_ids = [1, 2, 3, 4].filter(gov.is_realm_conquered);
    const has_rebel = conquered_ids.some((r) => gov.get_stability(r) < 20);
    const has_unrest = conquered_ids.some((r) => gov.get_stability(r) < 40);
    const gov_tag = has_rebel ? ' 【叛乱警报】' : has_unrest ? ' 【动荡】' : '';
    era.printButton(`- 四界总督府 / 界域治理与法令${gov_tag}`, 7, {
      title: '管理已征服界域的稳定度、任免总督、切换法令，以及发动铁血平叛或怀柔宣抚。',
    });
  }
  era.printButton('- 向着世界之外', 9, { title: '进入逐阶开放的远征猎场：派遣自己培养的部下出征，每层可自选深渊赐福，击败守军生擒位面首领。' }); // 旧文本作「向著」，#60 归一为简体
  era.printButton('- 远征位面首领图鉴与个人面板（不占时段）', 8, { title: '不占时段；查看已开放远征猎场的位面首领人设，外貌与完整档案面板。' });
  const missing_gifts = get_missing_realm_gifts();
  if (missing_gifts.length > 0) {
    era.printButton(
      `- 传召已征服界域贡品 / 补领未随行专属俘虏（待领：${missing_gifts.map((d) => d.label).join('、')}）`,
      10,
      { title: '不占时段；二周目继承侵攻度但未随行对应专属角色时，可在此直接补领。' },
    );
  }
  era.printButton(
    '- 突袭狂王亲卫猎杀队（高危强敌 115%~135% / 高额悬赏 · 败则被狂王俘虏）',
    11,
    {
      title:
        '派遣一名可领兵部下孤军突袭狂王亲卫猎杀队（无怪海护航，敌方战力动态锚定我方 115%~135%）：胜者获重金、勋章、淫魔精粹、敌情密函与大量经验；开启狂王线时战败将被掳往狂王城！',
    },
  );
  era.drawLine();
  era.printButton('- 退出', 999);
  // [1000] 的分子/分母走具名门面（#502 起；此前的「无门面、直读」注释
  // 已过时，era-exflag.js 的 crystal_ball_deployed/stock 早已备好）
  era.printButton(
    `向城里投放水晶球[${era_exflag.crystal_ball_deployed}/${era_exflag.crystal_ball_stock}]`,
    1000,
  );
  // 【2026-10-27】魔界诱饵・XP 定向通缉令（真身：invasion/invasion-bait.js）
  era.printButton(`魔界诱饵/特征悬赏通缉令[${bait_status_badge()}]`, 88, { title: '不占时段；按种族、出身阶层、发色、瞳色、发型、身材与弱点定制接下来进城或当场引诱的勇者特征。' });

  try {
    const regions = [
      { label: '人间界', cur: era_flag.human_realm_invasion, max: 10000 },
      { label: '精灵界', cur: era_flag.elf_realm_invasion, max: 20000 },
      { label: '龙之山脉', cur: era_flag.dragon_realm_invasion, max: 35000 },
      { label: '天界', cur: era_flag.heaven_invasion, max: 50000 },
    ];
    if (route_33_open || era_exflag.shrine_stage >= 4) {
      regions.push({ label: '天神宫', cur: era_exflag.shrine_progress(), max: 50000 });
    }
    emit_invasion_ui({
      title: '侵略作战 / 诸界版图',
      lvCapText: `威权上限 Lv.${lv_cap_info.cap}`,
      regions,
      quickActions: [
        { acc: 7, label: '四界总督府' },
        { acc: 9, label: '向着世界之外', accent: 'primary' },
        { acc: 8, label: '首领图鉴' },
        ...(missing_gifts.length > 0 ? [{ acc: 10, label: '补领贡品' }] : []),
        { acc: 88, label: '魔界诱饵' },
        { acc: 999, label: '返回据点', isExit: true },
      ],
    });
  } catch (err) {
    log_caught_error('page/page-invasion:post_conquest_menu:emit_invasion_ui', err);
  }

  // $INPUT_LOOP2：无效输入重问不重画（GOTO，见文件头）
  for (;;) {
    const result = await number_input();
    if (result === 999) {
      return 0;
    }
    if (result === 88) {
      if ((await invasion_bait_menu(rand)) === 1) return 1;
      return RESTART;
    }
    if (result === 1000) {
      // 调 sengen_video → 返回征服后侵略主菜单重绘（RESTART）
      await sengen_video();
      return RESTART;
    }
    // 的 ELSEIF RESULT == 1001 分支随 #638 删除（#103：
    // 复制改名事故、不排期，缺内容的入口去掉），键入 1001 落到
    // 下方的 >=6 拒收支继续重问
    if (result === 7) {
      const gov_res = await require('#/page/page-governance').governance_menu(rand);
      if (gov_res === 1) return 1;
      return RESTART;
    }
    if (result === 8) {
      await show_campaign_boss_pokedex(0, rand);
      return RESTART;
    }
    if (result === 9) {
      return await campaign_menu(rand);
    }
    if (result === 10 && missing_gifts.length > 0) {
      await claim_missing_realm_gifts_menu(rand);
      return RESTART;
    }
    if (result === 11) {
      const raid_region =
        [CAMPAIGN_REGIONS[1], CAMPAIGN_REGIONS[2], CAMPAIGN_REGIONS[3], CAMPAIGN_REGIONS[5]].find(
          (r) => r && !is_realm_conquered(r),
        ) || HUMAN_WORLD;
      const raid_res = await run_kyouou_vanguard_raid(raid_region, rand);
      return raid_res === 1 ? 1 : RESTART;
    }
    if (result === 5 && !shrine_unlocked) {
      // [5] 的派发检查与按钮渲染同款（route_33 > 500）：
      // 窗口外键入 5 按无效输入重问
      continue;
    }
    if (result === 6) {
      // 狂王城：按钮与派发同一道检查
      if (era_flag.crazylord_castle !== 1 || era_flag.route_34 >= 10) {
        continue;
      }
      return await with_style('narrative', () => kyouou_castle(rand));
    }
    if (result >= 6 || result < 0) {
      continue;
    }

    // 地区选择：RESULT → AREA/SINDO 下标对（CAMPAIGN_REGIONS），
    // 五条分支此后都落到同一个 $START1
    if (result === 0) {
      // 人间界：复用出兵流程；其内部的 RESTART（出兵路线里的
      // [999] 返回等）原样透传，由 invasion() 的外层循环回到入口分派
      const r0 = await start_campaign(rand, HUMAN_WORLD);
      return r0;
    }
    if (result === 4) {
      // CALL ARCANA_FORT：RETURN 1（打了一仗、回合已耗）→ 本函数
      // 同样 RETURN 1，由调用方 BEGIN TURNEND；0（撤退/无候选/已全破）→ 0
      // 【#802】圣域战是叙述大块（战斗旁白+口上），整块走 narrative
      return await with_style('narrative', () => arcana_fort());
    }
    if (
      result === 5 &&
      era_exflag.shrine_stage >= 3 &&
      (era_exflag.shrine_progress() >= 50000 ||
        (era_exflag.heaven_finale_stage || 0) >= 1)
    ) {
      era_exflag.shrine_stage = era_exflag.shrine_stage + 1;
    }
    // 精灵/龙/天界/天神宫：取各自的 AREA/SINDO（天神宫的
    // 副作用已在上一步应用），此后都汇入 $START1
    const r1 = await start_campaign(rand, CAMPAIGN_REGIONS[result]);
    return r1;
  }
}

/**
 * 掠夺路线的派遣资格条件（五条 filter）。
 *
 * 自注「選択基準は迎撃に準じる」——与迎击设定的派遣条件同源，
 * 但**少两条**（迎击设定的七条版有近卫兵与后代两条 EX_TALENT 检查，
 * 这里没有），所以不复用 page-intercept.js 的 reject_reason。
 * 五条依次为：濒死 → 魔王自己 → 非待机 → 未驯服 → 孕妇且未开「孕妇可
 * 出征」位。条件只有这一处真相，列表计数与列表渲染共用。
 *
 * @param {number} cid 角色 ID
 * @returns {boolean} true = 不可派遣
 */
function raid_rejected(cid) {
  if (is_non_combatant_wife(cid)) return true;
  if (is_pending_removal(cid)) return true;
  if ((era.get(`cflag:${cid}:9343`) || 0) === 1) return true;
  if (ptj_dispatch_state(cid).active) return true;
  if ((era.get(`base:${cid}:0`) || 0) < 1) return true; // 体力为 0
  if (cid === 0) return true; // COUNT == 0（魔王自己）
  if (chara(cid).invasion.状态 !== 0) return true; // CFLAG:1 != 0
  // 未驯服：CFLAG:0（出售与助手资格）为 0 且无魔之刻印（TALENT:254）且非召唤精英魔物（TALENT:220）
  if (
    (era.get(`cflag:${cid}:0`) || 0) === 0 &&
    (era.get(`talent:${cid}:254`) || 0) === 0 &&
    (era.get(`talent:${cid}:220`) || 0) === 0 &&
    !(cid >= 201 && cid <= 210) &&
    cid !== 100
  ) {
    return true;
  }
  // 孕妇（TALENT:153）且未开「怀孕时的迎击・临月调教」位（FLAG:5 位 10，
  // 配置页的 [10] 开关）
  if (
    (era.get(`talent:${cid}:153`) || 0) === 1 &&
    getbit(era.get('flag:5'), 10) === 0
  ) {
    return true;
  }
  return false;
}

/**
 * 勇者出兵（[2]）路线的派遣资格条件（两段共用的六条 filter）。
 * 条件只有这一处真相，列表计数与列表渲染共用。
 *
 * 六条依次为：魔王自己 → 濒死 → 非助手可（CFLAG:0 != 2）→ 非待机非苗床
 * （CFLAG:1 不属于 {0, 7}）→ 不爱慕也不淫乱 → 孕妇且未开「孕妇可出征」位。
 *
 * 带队的必须是助手可的角色（CFLAG:0 == 2 才放行），不满足的一律排除。
 *
 * @param {number} cid 角色 ID
 * @returns {boolean} true = 不可派遣
 */
function brute_rejected(cid) {
  if (cid === 0) return true;
  if (is_non_combatant_wife(cid)) return true; // COUNT == 0（魔王自己）
  if (is_pending_removal(cid)) return true;
  if ((era.get(`cflag:${cid}:9343`) || 0) === 1) return true;
  if (ptj_dispatch_state(cid).active) return true;
  if ((era.get(`base:${cid}:0`) || 0) < 1) return true; // 体力为 0
  const status = era.get(`cflag:${cid}:1`) || 0; // CFLAG:1
  if (status !== 0 && status !== 7) return true; // 待机 / 苗床之外一律淘汰
  // 取消助手资格(CFLAG:0===2)硬门槛：已陷落(爱慕85/淫乱76)、原生魔族(220)或已缔结契约(254)均可领兵出征
  const can_lead =
    (era.get(`talent:${cid}:85`) || 0) === 1 ||
    (era.get(`talent:${cid}:76`) || 0) === 1 ||
    (era.get(`talent:${cid}:220`) || 0) === 1 ||
    (era.get(`talent:${cid}:254`) || 0) === 1;
  if (!can_lead) {
    return true;
  }
  // 孕妇（TALENT:153）且未开「怀孕时的迎击・临月调教」位（FLAG:5 位 10）
  if (
    (era.get(`talent:${cid}:153`) || 0) === 1 &&
    getbit(era.get('flag:5'), 10) === 0
  ) {
    return true;
  }
  return false;
}

/**
 * 两条出兵路线的勇者选择（[3] 与 [2] 的选人段）。
 *
 * 两段是**同一段代码的复制**：标题、页窗、
 * 三个按钮、输入分发全部相同，只有候选条件不同——由 `rejected` 注入，条件本身
 * 各有各的一处真相（raid_rejected / brute_rejected）。
 *
 * `FOR COUNT, LIST_POS, CHARANUM` 在「角色号」上扫，ere 侧改成已加入
 * 角色 ID 的升序表（#21 扁平化的既有做法，见文件头的移植说明），
 * 按候选列表偏移分页，每页至多 NUM_PAGE 行，不复用上一页的角色号游标。
 *
 * NO_PAGE/LIST_POS/PREV_PAGE/PREV_LIST_POS 是 invasion() 一侧的 #DIM 局部量：
 * RESTART 不重置它们（control-flow.md:376-377 的回函数头重执行 +
 * user-defined-variables.md 的「局部变量在 RESTART 时不重置」），故由调用方
 * 持有、本函数读写。
 *
 * @param {{no_page: number, list_pos: number, prev_page: number,
 *   prev_list_pos: number}} state 跨 RESTART 保留的翻页游标
 * @param {(cid: number) => boolean} rejected 候选条件（true = 不列）
 * @returns {Promise<number|typeof RESTART>} 选中的角色 ID；RESTART = [999]
 *   返回或没有候选
 */
async function pick_hero(state, rejected) {
  // LIST_POS/PREV_PAGE/PREV_LIST_POS 清零、LOCAL = 0、YUSYA_I = 0
  state.list_pos = 0;
  state.prev_page = 0;
  state.prev_list_pos = 0;
  const added = era.getAddedCharacters();
  const numbers = roster_numbers();
  const candidates = sort_by_number(added.filter((cid) => !rejected(cid)), numbers);
  // MAX_PAGE = ⌈YUSYA_I / NUM_PAGE⌉ - 1
  const max_page = Math.ceil(candidates.length / NUM_PAGE) - 1;
  // 没有候选人：PRINTW + RESTART
  if (candidates.length === 0) {
    era.print('没有勇者可进行侵攻。');
    await era.waitAnyKey();
    return RESTART;
  }
  // $INPUT_LOOP_TMPO3
  for (;;) {
    state.no_page = Math.max(0, Math.min(state.no_page, max_page));
    // 每轮绘制前换屏：画面上只有当前这一屏（ADR-0009）
    await change_screen();
    // 标题（CUSTOMDRAWLINE = 的空分割线不镜像，见文件头）
    const boons = get_homefront_wife_boons();
    era.print(
      `派遣谁去侵攻呢？（非战斗伴侣${boons.active_wives.length > 0 ? boons.active_wives.join('、') : ''}留守后方提供营地支援）`,
    );
    if (boons.tags.length > 0) {
      era.print(`★ 后方伴侣支援：${boons.tags.join(' | ')}`);
    }
    era.drawLine();
    // 列表（窗口外的命中项只跳过、不渲染）
    let rows = 0; // L_LCOUNT：旧引擎按 LINECOUNT 差算，ere 侧按渲染行数代
    for (const cid of candidates.slice(
      state.no_page * NUM_PAGE,
      (state.no_page + 1) * NUM_PAGE,
    )) {
      life_list_item(cid);
      state.list_pos = cid;
      rows += 1;
    }
    // 不足一整页时补空行
    if (rows < NUM_PAGE + 1) {
      for (let i = 0; i < NUM_PAGE - rows; i += 1) {
        era.print('');
      }
    }
    // 三个按钮（PRINTLC 左对齐补位、不换行 → printButton，引擎自动
    // 拼 [编号]；语义见 CONTEXT.md「输出 API 的排版与对齐」）
    era.drawLine();
    era.printButton('- 上一页', 1000); // PRINTLC
    era.printButton('- 返 回', 999); // PRINTLC（两个空格，引擎折叠成一个）
    era.printButton('- 下一页', 1001); // PRINTLC

    const result = await number_input(); // INPUT

    if (result === 999) {
      return RESTART;
    }
    if (result === 1000) {
      // 上一页（到底不动，GOTO 回循环头重画）
      if (state.no_page > 0) {
        state.no_page -= 1;
      }
      continue;
    }
    if (result === 1001) {
      // 下一页（到末页不动）
      if (state.no_page < max_page) {
        state.no_page += 1;
      }
      continue;
    }
    const picked_cid = resolve_life_list_cid(result, numbers);
    // 越界（CHARANUM 在 ID 世界不能直接换成「已加入数」：编制可以
    // 稀疏，数量会误伤合法的 ID —— 改判「是不是已加入角色」）
    if (picked_cid < 0 || !added.includes(picked_cid)) {
      continue;
    }
    if (rejected(picked_cid)) {
      continue; // 选中项不合法则重问
    }
    return picked_cid; // YUSYA_I = RESULT
  }
}

/**
 * 结果段·怪物路线（[0] 专用）。
 *
 * 战利品 = SINKOU × 10：已征服的土地（FLAG:SINDO != 0）是「强制征收」且先
 * 按 100000 封顶，未征服是「战利品」且**不封顶**（ELSE 分支没有 MIN，两分支的
 * 差别是既有行为）。已征服分支的地区见 MONSTER_CONQUERED_AREAS——五个地区
 * 都在列。
 *
 * 5% 抓捕的顺序是「等键 → get_enemy → 返回 0 才有犒赏行」。
 *
 * @param {object} region 出兵目标（CAMPAIGN_REGIONS 的条目）
 * @param {number} inkou 侵攻点（SINKOU）
 * @param {(n: number) => number} rand RAND:N 随机源
 */
async function monster_result_section(region, inkou, rand) {
  const conquered = (era.get(`flag:${region.sindo}`) || 0) !== 0;
  let sinkou = inkou;
  era.drawLine();
  const raw_mon_gold = Math.min(sinkou, 10000 * 10) * 10;
  const final_mon_gold = calc_soft_capped_spoils(raw_mon_gold, region.area);
  if (MONSTER_CONQUERED_AREAS.includes(region.area) && conquered) {
    sinkou = Math.min(sinkou, 10000 * 10);
    era.print(`强制征收了${final_mon_gold}点！`); // PRINTFORMW
    await era.waitAnyKey();
    era_flag.money += final_mon_gold;
    era_exflag.legit_money += final_mon_gold;
  } else {
    era.print(`得到了${final_mon_gold}点的战利品！`); // PRINTFORMW
    await era.waitAnyKey();
    era_flag.money += final_mon_gold;
    era_exflag.legit_money += final_mon_gold;
  }
  // 侵攻度条 + DRAWLINE + WAIT（进度条一律读 FLAG:AREA）
  era.drawLine();
  print_progress_line(region.result_label, region_progress(region), region_max_progress(region));
  era.drawLine();
  await era.waitAnyKey(); // WAIT
  // CALL INVASION_RYOUZYOKU, <地区号>, SINKOU（#470 的真身）
  // 【#802】侵略凌辱场景是叙述大块，整块走 narrative
  const ravish_meta = {};
  await with_style('narrative', () => invasion_ryouzyoku(region.ravish_area, sinkou, rand, ravish_meta));
  if (ravish_meta.monsters && ravish_meta.monsters.length > 0) {
    await prompt_invasion_crystal({
      kind: 'ravish',
      region_name: region.name,
      detail: ravish_meta.monsters.slice(0, 2).join('与'),
      sinkou,
    });
  }
  // 5% 概率抓到负隅顽抗的勇者（GET_ENEMY 返回 0 = 人数上限早退）
  if (rand(100) < 5) {
    era.print('好像抓到了负隅顽抗的勇者……'); // PRINTFORMW
    await era.waitAnyKey();
    if ((await get_enemy(rand)) === 0) {
      era.print('犒赏士兵，捕获到的勇者被赏赐给部下了。'); // PRINTFORMW
      await era.waitAnyKey();
    }
  }
}

/**
 * 结果段·掠夺路线（[3] 专用）。
 *
 * 掠夺额 = SINKOU（**不是**怪物路线的 ×10），经验是 SINKOU/20；善恶值先减
 * 5（`CALL KARMA, YUSYA_I, -5`，真身 ere/chara/chara-stats.js）。已
 * 征服/未征服的封顶差别与 [0] 同款，但这一段的已征服分支列全了
 * 五个地区（含 101），故只判 FLAG:SINDO。三段 PRINTFORM/PRINT/PRINTW
 * 在同一显示行，ere 侧并入一次 print + 等键
 * （monster-data.js 的同显示行归并先例），地区名取 region.name。
 *
 * @param {object} region 出兵目标（CAMPAIGN_REGIONS 的条目）
 * @param {number} yusya_i 领军勇者（角色 ID）
 * @param {number} inkou 侵攻点（SINKOU）
 */
async function raid_result_section(region, yusya_i, inkou) {
  const conquered = (era.get(`flag:${region.sindo}`) || 0) !== 0;
  let sinkou = inkou;
  era.print(
    `${chara_callname(yusya_i)}得到了魔王的力量！${region.name}被掠夺了。（善恶值：-5）`,
  ); // （PRINTFORM + PRINT 地区名 + PRINTW）
  await era.waitAnyKey();
  karma(yusya_i, -5); // CALL KARMA, YUSYA_I, -5
  if (conquered) {
    // （已征服）：封顶 100000 + 强行征收到
    sinkou = Math.min(sinkou, 10000 * 10);
    era.print(`强行征收到了${sinkou}点！`); // PRINTFORMW
    await era.waitAnyKey();
  } else {
    // （未征服）
    era.print(`获得了${sinkou}点的战利品！`); // PRINTFORMW
    await era.waitAnyKey();
  }
  era_flag.money += sinkou; // MONEY += SINKOU
  era_exflag.legit_money += sinkou; // EX_FLAG:4444 +=
  const exp_gain = Math.floor(sinkou / 20); // SINKOU / 20
  chara(yusya_i).dungeon.战斗经验 += exp_gain; // EXP:YUSYA_I:80
  try {
    require('#/event/line-expedition-bosses').on_boss_battle_or_advisor(yusya_i);
  } catch (_) {}
  era.print(`${chara_callname(yusya_i)}获得了${exp_gain}点经验值！`);
  await era.waitAnyKey();
  if (has_expedition_perk(3, true)) {
    era_flag.meat_toilet_count += 4;
    era.add('item:140', 150);
    era.print('【奈菲尔/倾城倒戈】艳舞策反敌方守军，额外转化肉便器+4、补充下等恶魔兵力+150！');
  }
  // 侵攻度条 + DRAWLINE + WAIT（进度条一律读 FLAG:AREA）
  era.drawLine();
  print_progress_line(region.result_label, region_progress(region), region_max_progress(region));
  era.drawLine();
  await era.waitAnyKey(); // WAIT
}

/**
 * 结果段·勇者出兵路线（[2] 专用）。
 *
 * 战利品 = SINKOU × 5（[0] 是 ×10、[3] 是 ×1），经验是 SINKOU/2；善恶值先
 * 减 50（`CALL KARMA, YUSYA_I, -50`，全作最重的一档）。已征服/未征服的
 * 封顶差别与 [0] 同款，这一段也列全了五个地区（含 101），
 * 故只判 FLAG:SINDO。三段 PRINTFORM/PRINT/PRINTW 在同一
 * 显示行，ere 侧并入一次 print + 等键（monster-data.js 的同显示行归并先例），
 * 地区名取 region.name。
 *
 * 七档性格旁白按 `TALENT:YUSYA_I:160-166` 顺序判定，七档都不命中
 * 时打一个空行（PRINTL）。
 *
 * @param {object} region 出兵目标（CAMPAIGN_REGIONS 的条目）
 * @param {number} yusya_i 领军勇者（角色 ID）
 * @param {number} inkou 侵攻点（SINKOU）
 * @param {(n: number) => number} rand RAND:N 随机源（凌辱旁白与 9% 抓捕）
 */
async function brute_result_section(region, yusya_i, inkou, rand) {
  const conquered = (era.get(`flag:${region.sindo}`) || 0) !== 0;
  let sinkou = inkou;
  era.print(
    `${chara_callname(yusya_i)}带着怪物到达了${region.name}，尽可能地施暴着。（善良值：-50）`,
  ); // （PRINTFORM + PRINT 地区名 + PRINTW）
  await era.waitAnyKey();
  karma(yusya_i, -50); // CALL KARMA, YUSYA_I, -50
  // 七档性格旁白（降序 ELSEIF，命中即止）
  const personality = [
    [
      160,
      `${chara_callname(yusya_i)}在侵略的时候依旧全程保持着慈爱的笑容，她终于明白到一切都是为了${chara_callname(0)}而存在的……`,
    ],
    [
      161,
      `${chara_callname(yusya_i)}身先士卒，第一个飞跳入战场里，而且最后毫发无损。`,
    ],
    [162, `${chara_callname(yusya_i)}是优秀的指挥官，带领着怪物们侵略了。`],
    [
      163,
      `${chara_callname(yusya_i)}穿着${chara_callname(0)}赐予的被诅咒的铠甲，高声大笑着率领怪物们突击了……`,
    ],
    [
      164,
      `${chara_callname(yusya_i)}冷哼着耻笑跪求饶命的草民，随手将他们交给饥饿的巨兽了。`,
    ],
    [
      165,
      `${chara_callname(yusya_i)}一边发出异样的笑声，一边用手中的火把将四周都点燃了……`,
    ],
    [
      166,
      `${chara_callname(yusya_i)}把侵略时所抢夺的金银财宝都献给了${chara_callname(0)}………`,
    ],
  ].find(([talent]) => (era.get(`talent:${yusya_i}:${talent}`) || 0) !== 0);
  if (personality === undefined) {
    era.println(); // ELSE → PRINTL
  } else {
    // 七档性格旁白是地文叙述，包进 narrative 上下文（数值行仍走打印层规则）
    await with_style('narrative', async () => {
      era.print(personality[1]); // PRINTFORMW 的等键
      await era.waitAnyKey();
    });
  }
  const raw_brute_gold = Math.min(sinkou, 10000 * 10) * 5;
  const final_brute_gold = calc_soft_capped_spoils(raw_brute_gold, region.area);
  if (conquered) {
    sinkou = Math.min(sinkou, 10000 * 10);
    era.print(`强制征收了${final_brute_gold}点！`); // PRINTFORMW
    await era.waitAnyKey();
    era_flag.money += final_brute_gold;
    era_exflag.legit_money += final_brute_gold;
    const { calc_lvup_base_req } = require('#/dungeon/dungeon-lvup');
    const hero_req_exp = calc_lvup_base_req(era.get(`cflag:${yusya_i}:9`) || 1);
    const brute_exp_cap = Math.max(800, Math.floor(hero_req_exp * 2.5));
    const exp_gain = Math.min(Math.trunc(sinkou / 2), brute_exp_cap);
    chara(yusya_i).dungeon.战斗经验 += exp_gain;
    try {
      require('#/event/line-expedition-bosses').on_boss_battle_or_advisor(yusya_i);
    } catch (_) {}
    era.print(`${chara_callname(yusya_i)}获得了${exp_gain}点经验值！`);
    await era.waitAnyKey();
  } else {
    era.print(`得到了${final_brute_gold}点的战利品！`); // PRINTFORMW
    await era.waitAnyKey();
    era_flag.money += final_brute_gold;
    era_exflag.legit_money += final_brute_gold;
    const { calc_lvup_base_req } = require('#/dungeon/dungeon-lvup');
    const hero_req_exp = calc_lvup_base_req(era.get(`cflag:${yusya_i}:9`) || 1);
    const brute_exp_cap = Math.max(800, Math.floor(hero_req_exp * 2.5));
    const exp_gain = Math.min(Math.trunc(sinkou / 2), brute_exp_cap);
    chara(yusya_i).dungeon.战斗经验 += exp_gain;
    try {
      require('#/event/line-expedition-bosses').on_boss_battle_or_advisor(yusya_i);
    } catch (_) {}
    era.print(`${chara_callname(yusya_i)}获得了${exp_gain}点经验值！`);
    await era.waitAnyKey();
  }
  if (has_expedition_perk(3, true)) {
    era_flag.meat_toilet_count += 4;
    era.add('item:140', 150);
    era.print('【奈菲尔/倾城倒戈】艳舞策反敌方守军，额外转化肉便器+4、补充下等恶魔兵力+150！');
  }
  // 侵攻度条 + DRAWLINE + WAIT（进度条一律读 FLAG:AREA）
  era.drawLine();
  print_progress_line(region.result_label, region_progress(region), region_max_progress(region));
  era.drawLine();
  await era.waitAnyKey(); // WAIT
  // CALL INVASION_RYOUZYOKU, <地区号>, SINKOU
  // 【#802】同 [0]：侵略凌辱场景整块走 narrative
  const ravish_meta = {};
  await with_style('narrative', () => invasion_ryouzyoku(region.ravish_area, sinkou, rand, ravish_meta));
  if (ravish_meta.monsters && ravish_meta.monsters.length > 0) {
    await prompt_invasion_crystal({
      kind: 'ravish',
      region_name: region.name,
      detail: ravish_meta.monsters.slice(0, 2).join('与'),
      sinkou,
    });
  }
  // 9% 概率抓到负隅顽抗的勇者（比 [0] 的 5% 高；GET_ENEMY 之后
  // 无条件 `EX_FLAG:99 += 1`，与 [0] 的「只在该行之下」不同）
  if (rand(100) < 9) {
    era.print('好像抓到了负隅顽抗的勇者……'); // PRINTFORMW
    await era.waitAnyKey();
    const captured = await get_enemy(rand);
    era_exflag.prestige = era_exflag.prestige + 1; // EX_FLAG:99 += 1
    if (captured === 0) {
      era.print('犒赏士兵，捕获到的勇者被赏赐给部下了。'); // PRINTFORMW
      await era.waitAnyKey();
    }
  }
}

/**
 * start_campaign：出兵流程——菜单 + 四条路线
 * + 共通补正 + 中途事件 + 侵攻結果共通
 * + 结果段 + 结算尾。
 *
 * 四条路线：[0] 怪物出兵（#503）、[1] 魔力出兵（#117）、
 * [2] 勇者出兵（#504）、[3] 勇者掠夺（#503）。四条真身
 * 共走后面的共通段。
 *
 * `region` 是出兵目标（CAMPAIGN_REGIONS 的条目，#505）：窄路径（未征服）由
 * invasion() 传默认的人间界，征服后菜单由 [0]/[1]/[2]/[3]/[5] 各传各的——
 * 与「先设 AREA/SINDO、再落 $START1」同构。
 *
 * 外层 `for (;;)` 是 `$START1` 复刻：[2]/[3] 的 RESTART（没有候选、
 * [999] 返回）在这里 `continue` 重画整屏出兵菜单——与「回到
 * invasion() 开头」在窄路径下等价；从征服后菜单进来时，RESTART 会回到
 * 征服后菜单，故把 RESTART 信号返回给 invasion() 承接。
 *
 * 返回 0 = 取消（不消耗回合，回主菜单）；返回 1 = 回合已耗（调用方
 * page-shop 的 [109] 分支据此 BEGIN TURNEND）。
 *
 * @param {(n: number) => number} [rand] RAND:N 随机源（[0]/[2] 的 MONSTER_DATA、
 *   [3] 的 medal_bonus 经共通段，以及 invasion_event 的分发与三分支）
 * @param {object} [region] 出兵目标（缺省人间界，见 HUMAN_WORLD）
 * @returns {Promise<number|typeof RESTART>} 0 / 1 / RESTART
 */

/**
 * 【v0.7.2 专属女主与调教臣服统帅乘区】：
 * 仅在实机（era.print._s 存在）或角色已陷落且具备调教等级时提供高额出征乘区，不影响无头旧探针基线
 */
function calc_trained_leader_mult(cid) {
  if (!cid || cid <= 0) return 100;
  if (!era.print || !era.print._s) return 100;
  const is_fallen =
    (era.get(`talent:${cid}:85`) || 0) === 1 ||
    (era.get(`talent:${cid}:76`) || 0) === 1;
  const is_unique = [17, 20, 21, 22, 23, 24, 31, 32, 33, 34, 35, 37].includes(cid);
  const abl_sum =
    (era.get(`abl:${cid}:10`) || 0) +
    (era.get(`abl:${cid}:11`) || 0) +
    (era.get(`abl:${cid}:16`) || 0) +
    (era.get(`abl:${cid}:0`) || 0) +
    (era.get(`abl:${cid}:1`) || 0) +
    (era.get(`abl:${cid}:2`) || 0) +
    (era.get(`abl:${cid}:3`) || 0) +
    (era.get(`abl:${cid}:6`) || 0);
  let pct = 100 + Math.min(80, abl_sum * 3);
  if (is_fallen) pct += 25;
  if (is_unique && is_fallen) pct = Math.floor(pct * 1.6);
  return pct;
}

async function start_campaign(rand = default_rand, region = HUMAN_WORLD) {
  // 的地区分派已由调用方完成（AREA/SINDO 来自 region）；
  // 的 ELSE 是缺省人间界那一支
  const { area, sindo } = region;
  // 的 #DIM 局部量里，NO_PAGE（= 0）与三条翻页
  // 游标跨 RESTART 保留（局部量不重置，见 user-defined-variables.md）：窄路径
  // 的 RESTART 在本函数的 `$START1` 循环里 `continue`，游标自然保住；已征服
  // 来路那条 RESTART 会绕回 invasion() 重进本函数、游标被重建。**这一差异实测
  // 不可观测**（#505 复审用探针跑过两版：pick_hero 每次进入都清零
  // LIST_POS/PREV_*，页窗又只按计数判，两版画出的列表逐行相同），故不为
  // 此改 RESTART 的承接结构（「不要动路线本身」）
  const page_state = {
    no_page: 0,
    list_pos: 0,
    prev_page: 0,
    prev_list_pos: 0,
  };
  let sinkou = 0; // SINKOU = 0
  let inv_type = 0; // INV_TYPE = RESULT
  let yusya_i = 0; // #DIM YUSYA_I（[0]/[1] 路线不赋值，恒 0）
  let overcharge_atk_bonus = 0; // 魔王超载气力倾注给魔将的实战攻防加持

  // $START1（[3] 的 RESTART 回到这里重画整屏）。每轮绘制前换屏（ADR-0009）
  start1_loop: for (;;) {
    await change_screen();
    // 怪物数量 = ITEM:100..189 之和（[0]/[2] 路线的 600 门槛）
    let mon_num = 0;
    for (let i = 100; i < 190; i += 1) {
      mon_num += era.get(`item:${i}`) || 0;
    }
    // 画面绘制：魔王状态 / 侵攻度 / 怪物数量 / 出兵选项
    era.drawLine();
    // 【2026-10-25】魔王当前的状态（与地城概况同一块）：出兵要烧气力、威望
    // 还影响出兵效率，放最上面才看得见。原来单独画的一条「你的气力」由这块
    // 里的气力条承担（同源 BASE:0:1 / MAXBASE:0:1，另带 ★气力０★ 标记）。
    draw_maou_status();
    era.drawLine();
    // 侵攻度条按 AREA 换标签，读点一律是 FLAG 侧（见 region_progress）
    print_progress_line(region.campaign_label, region_progress(region), region_max_progress(region));
    const camp_lv_cap = get_current_stage_lv_cap(0);
    era.print([
      {
        content: ` 当前魔界威权等级锁：魔王 Lv.${camp_lv_cap.cap} / 部下 Lv.${get_current_stage_lv_cap(1).cap}（${camp_lv_cap.stage_name}）`,
        title: `11阶段【魔界威权等级锁】：${camp_lv_cap.next_hint}|每次首次攻破本界40%/80%关隘或100%彻底征服，都会解锁下一档等级上限并触发【破城全军升阶犒赏】（全军直升3~10级、加攻防体气并回满状态），溢出经验完整保留。`,
      },
    ]);
    era.drawLine();
    era.print(`你的怪物数量 ${mon_num}只`);
    era.drawLine();
    if (mon_num < MONSTER_THRESHOLD) {
      era.print('[-] - 怪物兵力不足（至少需要 600 只方可发动怪海进攻或率军进攻）');
    } else {
      era.printButton('- 发动魔物怪海进军（资金/俘虏/战报）', 0, {
        title:
          '调动半数魔物兵力发起怪海进军（实际仅折损 25% 兵力，冲车或椿一阶再减半）：享 100% 攻城器械加成、推进侵攻度、掠夺战利品并有概率生擒勇者。',
      });
    }
    era.printButton('- 使用魔王的魔力（稳健推进/魔王经验）', 1, {
      title:
        '消耗魔王气力远程轰击前线：零兵损零风险并获魔王经验，但无战利品与俘虏、攻城器械推进加值折半(50%)；跨 40%/80% 关隘时由魔王亲征迎战守将。',
    });
    if (mon_num >= MONSTER_THRESHOLD) {
      era.printButton(
        '- 派遣魔将率领精锐大军出征（主力决战/重度战报/高收益）',
        2,
        {
          title:
            '派遣城内已陷落/魔族/契约魔将统领精锐出征（仅折损 10% 兵力，冲车/椿再减半）：自动倾注魔王超载气力加持全军并保留 100% 基础气力，享 120% 步炮协同攻城器械、重度战报、高战利品与高生擒率。',
        },
      );
    }
    era.printButton('- 派遣勇者轻装突袭掠夺（零兵损/资金/经验/20%推进）', 3, {
      title:
        '派遣一名已驯服部下借魔王气力轻装突袭（零魔物折损）：享 100% 攻城器械加成、触发叫阵与要塞事件，稳定赚取金币与统帅经验并推进 20% 侵攻度。',
    });
    era.printButton(
      '- 突袭狂王亲卫猎杀队（高危强敌 115%~135% / 高额悬赏 · 败则被狂王俘虏）',
      4,
      {
        title:
          '派遣一名可领兵部下孤军突袭狂王亲卫猎杀队（无怪海护航，敌方战力动态锚定我方 115%~135%）：胜者获重金、勋章、淫魔精粹、敌情密函、经验与 16% 侵攻度；开启狂王线时战败将被掳往狂王城！',
      },
    );
    const can_final_boss = is_final_boss_ready(region);
    const unrest_preview = get_unrest_penalty_safe();
    if (unrest_preview.unrest_cnt > 0) {
      era.print(
        `【后方动荡拖累】当前有 ${unrest_preview.unrest_cnt} 座已征服界域处于动荡状态：推进 ×${unrest_preview.progress_mult.toFixed(2)} / 兵损 ×${unrest_preview.loss_mult.toFixed(2)}${area === 101 && unrest_preview.temple_dr_pct > 0 ? ` / 天神宫守军减伤 +${unrest_preview.temple_dr_pct}%` : ''}。`,
      );
    }
    const war_prep_summary = get_war_prep_summary_safe();
    if (war_prep_summary) {
      era.print(`【战前整备】${war_prep_summary}`);
    }
    era.printButton('- 战前整备（换装 / 军师 / 一次性军需，不占时段）', 5, {
      title:
        '不占时段；出征前快速换装、指派随行军师激活远征二阶权能，或采购一次性战前军需。',
    });
    if (can_final_boss) {
      const shred_now = get_realm_siege_shred_stacks(area);
      const roster_now = REALM_FINAL_BOSS_ROSTERS[area];
      era.print(
        `【破界决战就绪】${region.name}已达 99.99% 硬锁，当前围城削甲 ${shred_now}/10 层（关底全员 DEF -${shred_now * 5}%）。`,
      );
      era.printButton(
        `- 决战关底大将（破界决战，消耗半日 | ${roster_now.team_size}v${roster_now.team_size} 车轮战）`,
        6,
        {
          title:
            '点选己方先锋/中坚/大将队列与关底大将阵列展开拳皇式车轮战，全歼敌方后正式突破 100% 并触发征服奖励与捕获剧情。',
        },
      );
    }
    era.drawLine();
    // [0.5.8] 向着世界之外挪回原门（征服人间界后解锁），不在初级出兵页出现
    era.printButton(`- 魔界诱饵/特征悬赏通缉令 [${bait_status_badge()}]`, 88, { title: '不占时段；按种族、出身阶层、发色、瞳色、发型、身材与弱点定制接下来进城或当场引诱的勇者特征。' });
    era.printButton('- 返回', 999);

    try {
      emit_invasion_ui({
        title: `侵略作战 / ${region.campaign_label || '出兵'}`,
        lvCapText: `威权上限 Lv.${camp_lv_cap.cap}`,
        monsterCount: mon_num,
        regions: [
          {
            label: region.campaign_label || '当前界域',
            cur: region_progress(region),
            max: region_max_progress(region),
          },
        ],
        quickActions: can_final_boss
          ? [
              { acc: 6, label: '决战关底大将', accent: 'primary' },
              { acc: 1, label: '魔力出兵' },
              { acc: 88, label: '魔界诱饵' },
              { acc: 999, label: '返回', isExit: true },
            ]
          : [
              { acc: 1, label: '魔力出兵', accent: 'primary' },
              { acc: 88, label: '魔界诱饵' },
              { acc: 999, label: '返回', isExit: true },
            ],
      });
    } catch (err) {
      log_caught_error('page/page-invasion:start_campaign:emit_invasion_ui', err);
    }

    // $INPUT_LOOP：无效输入重问不重画（GOTO INPUT_LOOP，见文件头）
    for (;;) {
      const result = await number_input();
      if (result === 999) {
        return 0;
      }
      if (result === 9 && era_flag.human_realm_fallen !== 0) {
        if ((await campaign_menu(rand)) === 1) return 1;
        continue start1_loop;
      }
      if (result === 5) {
        const wp = load_war_prep_module();
        if (wp && typeof wp.war_prep_menu === 'function') {
          await wp.war_prep_menu(rand);
        } else {
          era.print('战前整备模块尚未就绪。');
          await era.waitAnyKey();
        }
        continue start1_loop;
      }
      if (result === 6 && can_final_boss) {
        const kof_res = await run_realm_final_boss_gauntlet(region, rand);
        if (kof_res === RESTART) {
          continue start1_loop;
        }
        return 1;
      }
      if (result === 88) {
        if ((await invasion_bait_menu(rand)) === 1) return 1;
        continue start1_loop;
      }
      if (result === 4) {
        const raid_res = await run_kyouou_vanguard_raid(region, rand);
        if (raid_res === RESTART) {
          continue start1_loop;
        }
        return 1;
      }
      if (result >= 4 || result < 0) {
        continue;
      }
      if ((result === 0 || result === 2) && mon_num < MONSTER_THRESHOLD) {
        continue;
      }
      inv_type = result; // INV_TYPE = RESULT（0/1/2/3）
      // 离开出兵菜单进入出征执行/战果段前切出 subpage，清掉残留的顶栏快捷按钮
      try {
        emit_story_scene_ui(`侵略作战 / ${region.name}`);
      } catch (err) {
        log_caught_error('page/page-invasion:start_campaign:emit_story_scene_ui', err);
      }
      break;
    }

    // SINKOU = 0（A/B 是 MONSTER_DATA 的队列坐标，仅怪物路线用）
    sinkou = 0;

    if (inv_type === 0) {
      // ===== [0] 怪物出兵 =====
      // 逐个持有怪物调 MONSTER_DATA 取战斗力，怪物数先减半再累加
      const siege_0 = get_siege_bonuses(area);
      const loss_div_0 =
        (has_expedition_perk(5, false) ? 2 : 1) * (siege_0.fort_loss_halved ? 2 : 1);
      for (let i = 100; i < 190; i += 1) {
        if ((era.get(`item:${i}`) || 0) < 1) continue;
        monster_data(i, 0, 0, -1, -1, rand); // CALL MONSTER_DATA, MON_ID, 0, 0
        let mon_atk = e_get(2) + e_get(3) + e_get(4); // E:2/E:3/E:4
        if (e_get(5) !== 0) mon_atk += e_get(1); // 特殊
        if (e_get(6) !== 0) mon_atk += e_get(1); // 魔法
        const stock_0 = era.get(`item:${i}`) || 0;
        const halved = Math.trunc(stock_0 / 2);
        // 战力仍按半数魔物核算，实际战损下调为 25%（椿一阶/冲车各再减半，受后方动荡倍率放大）
        const unrest_0 = get_unrest_penalty_safe();
        const actual_loss_0 = Math.min(
          stock_0,
          Math.trunc((stock_0 * unrest_0.loss_mult) / (4 * loss_div_0)),
        );
        era.set(`item:${i}`, Math.max(0, stock_0 - actual_loss_0));
        sinkou += mon_atk * (Math.trunc(halved / 9) + 1);
      }
      sinkou = Math.trunc(sinkou / 20);
      // 威望修正（与魔力分支同构，共用一套五档）
      const tier = await apply_prestige_tier(sinkou);
      sinkou = tier.sinkou;
      if (tier.failed) {
        era.print('侵攻失败'); // PRINTW
        await era.waitAnyKey();
        return 1; // 与魔力分支同款的早退（不结算、不消耗后续流程）
      }
      if (require('#/chara/maou-sovereign-talent').has_maou_talent('9B')) {
        sinkou = Math.trunc(sinkou * 1.2);
      }
      era.print('怪物的战斗力　' + sinkou + '点'); // PRINTFORMW
      await era.waitAnyKey();
    } else if (inv_type === 2) {
      // ===== [2] 勇者带三分之一的怪物出兵 =====
      const picked = await pick_hero(page_state, brute_rejected);
      if (picked === RESTART) {
        // 没有候选 / [999] 返回（与 [3] 同一段复制，处置同）
        if (era_flag.human_realm_fallen !== 0) {
          return RESTART;
        }
        continue;
      }
      yusya_i = picked; // YUSYA_I = RESULT
      // 逐个持有怪物调 MONSTER_DATA（第三参是 YUSYA_I），
      // 派出数按三分之一截断参与原战力公式，未派出的余数留回库存
      const siege_2 = get_siege_bonuses(area);
      const loss_div_2 =
        (has_expedition_perk(5, false) ? 2 : 1) * (siege_2.fort_loss_halved ? 2 : 1);
      for (let i = 100; i < 190; i += 1) {
        if ((era.get(`item:${i}`) || 0) < 1) continue;
        monster_data(i, 0, yusya_i, -1, -1, rand); // CALL MONSTER_DATA, MON_ID, 0, YUSYA_I
        let mon_atk = e_get(2) + e_get(3) + e_get(4);
        if (e_get(5) !== 0) mon_atk += e_get(1); // 特殊
        if (e_get(6) !== 0) mon_atk += e_get(1); // 魔法
        const stock = era.get(`item:${i}`) || 0;
        const third = Math.trunc(stock / 3);
        // 战力按 1/3 精锐编队核算，实际常规战损降至 10%（椿一阶与冲车各再减半，受后方动荡倍率放大）
        const unrest_2 = get_unrest_penalty_safe();
        const actual_cost = Math.min(
          stock,
          Math.trunc((stock * unrest_2.loss_mult) / (10 * loss_div_2)),
        );
        sinkou += mon_atk * (Math.trunc(third / 9) + 1);
        era.set(`item:${i}`, Math.max(0, stock - actual_cost));
      }
      sinkou = Math.trunc(sinkou / 20);
      era.print('怪物的战斗力　' + sinkou + '点'); // PRINTFORMW
      await era.waitAnyKey();
      // 【超载气力转化出口】若魔王处于超载态（气力 > 上限），只消耗超载部分加持大军，完整保留魔王 100% 基础气力
      const maou_cur_mp = chara(0).dungeon.气力;
      const maou_max_mp = era.get('maxbase:0:1') || 0;
      if (maou_max_mp > 0 && maou_cur_mp > maou_max_mp) {
        const overcharge_mp = maou_cur_mp - maou_max_mp;
        chara(0).dungeon.气力 = maou_max_mp;
        const overcharge_sinkou = Math.max(10, Math.floor(overcharge_mp / 15));
        overcharge_atk_bonus = Math.max(10, Math.floor(overcharge_mp / 50));
        sinkou += overcharge_sinkou;
        era.print(
          `【魔王超载魔力加持】倾注 ${overcharge_mp} 点超载气力灌注大军（保留魔王 100% 基础气力），基础战力 +${overcharge_sinkou}点，统帅本战攻防 +${overcharge_atk_bonus}！`,
        );
        await era.waitAnyKey();
      }
      // 勇者补正（CFLAG:YUSYA_I:9 = 等级；这里是三格全角空格）
      const brute_bonus = calc_lv_invasion_bonus(chara(yusya_i).chara.等级, 10); // TMP2_I
      era.print(
        '勇者补正　　　x' +
          Math.floor(brute_bonus / 100) +
          '.' +
          String(brute_bonus % 100).padStart(2, '0'),
      ); // PRINTFORMW
      await era.waitAnyKey();
      sinkou = Math.trunc((sinkou * brute_bonus) / 100);
      const leader_pct = calc_trained_leader_mult(yusya_i);
      if (leader_pct > 100) {
        era.print(`魔将调教补正　x${(leader_pct / 100).toFixed(2)}`);
        await era.waitAnyKey();
        sinkou = Math.trunc((sinkou * leader_pct) / 100);
      }
      // 勋章补正（传勇者号——#502 的 medal_bonus 签名接实参）
      sinkou = Math.trunc((sinkou * (await medal_bonus(yusya_i))) / 100);
      if (require('#/chara/maou-sovereign-talent').has_maou_talent('9B')) {
        sinkou = Math.trunc(sinkou * 1.2);
      }
    } else if (inv_type === 3) {
      // ===== [3] 勇者掠夺 =====
      const picked = await pick_hero(page_state, raid_rejected);
      if (picked === RESTART) {
        // 没有候选 / [999] 返回：RESTART 回
        // invasion() 开头重走 FLAG:82 分派。未征服时落点是 $START1
        // （就是本函数的循环头，`continue` 连 #DIM 翻页游标一起保住）；
        // 已征服时（从征服后菜单 [0] 进来）落点是征服后菜单，本函数到不了，
        // 把信号透传给 invasion() 的外层循环——那里的三元就是入口分派。
        if (era_flag.human_realm_fallen !== 0) {
          return RESTART;
        }
        continue;
      }
      yusya_i = picked; // YUSYA_I = RESULT
      // 掠夺的战力来源是魔王之力（BASE:0:1），薇薇安一阶【以太节能回路】使气力仅耗 25%
      sinkou = Math.floor(chara(0).dungeon.气力 / 25);
      chara(0).dungeon.气力 = has_expedition_perk(4, false)
        ? Math.floor((chara(0).dungeon.气力 * 3) / 4)
        : Math.floor(chara(0).dungeon.气力 / 2);
      era.print('魔王的力量　' + sinkou + '点'); // PRINTFORMW
      await era.waitAnyKey();
      // 勇者补正（CFLAG:YUSYA_I:9 = 等级）
      const hero_bonus = calc_lv_invasion_bonus(chara(yusya_i).chara.等级, 10); // TMP2_I
      era.print(
        '勇者补正　x' +
          Math.floor(hero_bonus / 100) +
          '.' +
          String(hero_bonus % 100).padStart(2, '0'),
      ); // PRINTFORMW
      await era.waitAnyKey();
      sinkou = Math.floor((sinkou * hero_bonus) / 100);
      const leader_pct = calc_trained_leader_mult(yusya_i);
      if (leader_pct > 100) {
        era.print(`魔将调教补正　x${(leader_pct / 100).toFixed(2)}`);
        await era.waitAnyKey();
        sinkou = Math.floor((sinkou * leader_pct) / 100);
      }
      // 勋章补正（传勇者号——#502 的 medal_bonus 签名接实参）
      sinkou = Math.floor((sinkou * (await medal_bonus(yusya_i))) / 100);
      if (require('#/chara/maou-sovereign-talent').has_maou_talent('9B')) {
        sinkou = Math.floor(sinkou * 1.2);
      }
    } else {
      // ===== [1] 魔力出兵 =====
      // SINKOU = BASE:0:1 / 25；薇薇安一阶【以太节能回路】使气力仅耗 25%
      sinkou = Math.floor(chara(0).dungeon.气力 / 25);
      chara(0).dungeon.气力 = has_expedition_perk(4, false)
        ? Math.floor((chara(0).dungeon.气力 * 3) / 4)
        : Math.floor(chara(0).dungeon.气力 / 2);
      // 威望修正（失败档早退：PRINTW 侵攻失败 → RETURN 1）
      const tier = await apply_prestige_tier(sinkou);
      sinkou = tier.sinkou;
      if (tier.failed) {
        era.print('侵攻失败');
        await era.waitAnyKey();
        return 1;
      }
      if (require('#/chara/maou-sovereign-talent').has_maou_talent('9B')) {
        sinkou = Math.floor(sinkou * 1.2);
      }
      // PRINTFORMW 战斗力（行首对齐的全角空格在字符串字面量里——模板串
      // 会被 no-irregular-whitespace 拦下）
      era.print('战斗力　' + sinkou + '点');
      await era.waitAnyKey();
    }
    break; // 路线走完，进共通段
  }

  // ===== 共通処理 =====
  // 魔王补正（v1.0.7：每级 +1.5%，强化魔王等级在侵攻中的权重）
  const raw_maou_lv = era.get('cflag:0:9') || 0;
  const maou_bonus = calc_lv_invasion_bonus(raw_maou_lv, 12);
  era.print(
    '魔王补正　　　x' +
      Math.floor(maou_bonus / 100) +
      '.' +
      String(maou_bonus % 100).padStart(2, '0'),
  );
  await era.waitAnyKey();
  sinkou = Math.floor((sinkou * maou_bonus) / 100);
  // 全军主力军势补正（v1.0.7：城内 Top 6 主力均等 × 0.8%，上限 +120%）
  if (raw_maou_lv > 0 || (era.get('cflag:0:9361') || 0) > 0) {
    const { get_army_level_power } = require('#/dungeon/dungeon-lvup');
    const army_pwr = get_army_level_power();
    if (army_pwr.invasion_army_bonus_pct > 0) {
      const army_mult = 100 + army_pwr.invasion_army_bonus_pct;
      era.print(
        `全军军势补正(主力均等Lv.${army_pwr.top6_avg_lv})　x${Math.floor(army_mult / 100)}.${String(army_mult % 100).padStart(2, '0')}`,
      );
      await era.waitAnyKey();
      sinkou = Math.floor((sinkou * army_mult) / 100);
    }
  }
  // 知识补正（魔王的素质，新档均无）
  if ((era.get('talent:0:325') || 0) === 1) {
    era.print('魔界知识补正　x1.50');
    await era.waitAnyKey();
    sinkou = Math.floor((sinkou * 150) / 100);
  }
  if ((era.get('talent:0:327') || 0) === 1) {
    era.print('淫魔知识补正　x1.20');
    await era.waitAnyKey();
    sinkou = Math.floor((sinkou * 120) / 100);
  }
  if ((era.get('talent:0:328') || 0) === 1) {
    era.print('魔虫知识补正　x1.10');
    await era.waitAnyKey();
    sinkou = Math.floor((sinkou * 110) / 100);
  }
  // 勋章补正（#502 起真身：EXP:0:81 分档，本世界 > 5 枚时真有数值差）
  sinkou = Math.floor((sinkou * (await medal_bonus())) / 100);
  // 【方案C1 + A2升阶反哺 + 路线分工】魔力出兵折半(50%)，魔将带兵步炮协同满额强化(120%)，其余路线标准(100%)
  const siege_b = get_siege_bonuses(area);
  if (siege_b.flat_sinkou > 0 || siege_b.sinkou_pct_bonus > 0) {
    const siege_scale = inv_type === 1 ? 0.5 : inv_type === 2 ? 1.2 : 1.0;
    const eff_pct = Math.floor(siege_b.sinkou_pct_bonus * siege_scale);
    const eff_flat = Math.floor(siege_b.flat_sinkou * siege_scale);
    const siege_tag =
      inv_type === 1
        ? '（魔力远射折半）'
        : inv_type === 2
          ? '（魔将步炮协同×1.2）'
          : '';
    sinkou = Math.floor((sinkou * (100 + eff_pct)) / 100);
    sinkou += eff_flat;
    era.print(
      `攻城器械补正${siege_tag}　x${((100 + eff_pct) / 100).toFixed(2)} / +${eff_flat}点`,
    );
    await era.waitAnyKey();
  }
  const war_supply_charges = era.get('cflag:0:9436') || 0;
  if (war_supply_charges > 0) {
    era.set('cflag:0:9436', war_supply_charges - 1);
    sinkou = Math.floor(sinkou * 1.25);
    era.print(`深渊魔导齐射整备　x1.25（剩余 ${war_supply_charges - 1} 次）`);
    await era.waitAnyKey();
  }
  const unrest_common = get_unrest_penalty_safe();
  if (unrest_common.unrest_cnt > 0 && unrest_common.progress_mult < 1) {
    sinkou = Math.max(1, Math.floor(sinkou * unrest_common.progress_mult));
    era.print(
      `后方动荡拖累(${unrest_common.unrest_cnt}界)　x${unrest_common.progress_mult.toFixed(2)}`,
    );
    await era.waitAnyKey();
  }
  // PRINTFORMW 合计
  era.print('合计　' + sinkou + '点');
  await era.waitAnyKey();

  // CALL INVASION_EVENT；SIF RESULT > 0 → RETURN RESULT。
  // SINKOU 按引用传入传出（`#DIM REF SINKOU`）：FORT/CHALLENGE 的
  // 强攻/潜入/绕路会按比例削减它，改动经 state 回到这里。
  // 中途事件（要塞／叫阵／精锐部队）整段是剧情叙述（含『』台词），
  // 包进 narrative 上下文着色；按钮与短提示行由打印层规则保持白色。
  // 预判本次推进是否即将跨越尚未攻克的 40%/80% 关隘，若是则在 kyoten_event 必打关隘守将战，避免同回合重复抽到随机精锐战
  let will_trigger_gate_boss = false;
  if (region.kyoten_arg !== null) {
    const pre_prog = region_progress(region);
    const max_p = region_max_progress(region);
    const raw_est_gain = inv_type === 3 ? Math.trunc(sinkou / 5) : sinkou;
    const est_gain = calc_effective_progress_gain(region, raw_est_gain, inv_type).eff_gained;
    const est_after = Math.min(max_p, pre_prog + est_gain);
    const g_mask = Number(era.get(`cflag:0:${SLOT_CONQUEST_GATE_MASK}`) || 0);
    const b40 = (region.kyoten_arg - 1) * 2;
    const b80 = b40 + 1;
    if (
      (est_after >= Math.floor(max_p * 0.4) && (g_mask & (1 << b40)) === 0) ||
      (est_after >= Math.floor(max_p * 0.8) && (g_mask & (1 << b80)) === 0)
    ) {
      will_trigger_gate_boss = true;
    }
  }

  const event_state = {
    sinkou,
    yusya_i,
    overcharge_atk_bonus,
    will_trigger_gate_boss,
  };
  const event_result = await with_style('narrative', () =>
    invasion_event(area, sindo, inv_type, event_state, rand),
  );
  sinkou = event_state.sinkou;
  yusya_i = event_state.yusya_i;
  if (event_result > 0) {
    return event_result;
  }

  // ===== 侵攻結果共通 =====
  // 掠夺路线按 20%（SINKOU / 5）推进侵攻度；其余路线全额。
  // 累加与封顶一律写 FLAG:AREA（天神宫因此写 FLAG:101，见 add_region_progress）
  const raw_gained = inv_type === 3 ? Math.trunc(sinkou / 5) : sinkou;
  const prog_pack = calc_effective_progress_gain(region, raw_gained, inv_type);
  if (prog_pack.overflow > 0) {
    overcharge_atk_bonus += prog_pack.overflow_atk_bonus;
    era.print(
      `【纵深防线阻抗】受限于${region.name}纵深补给线与堡垒群阻滞，本轮实推侵攻度 ${prog_pack.eff_gained} / ${prog_pack.max_prog}（溢出军势 ${prog_pack.overflow} 转化为关隘破甲威压 +${prog_pack.overflow_atk_bonus}）`,
    );
  }
  add_region_progress(region, prog_pack.eff_gained, {
    extra_overflow: prog_pack.overflow,
  });

  // ===== 结果段：按 INV_TYPE 四分支 =====
  if (inv_type === 0) {
    await monster_result_section(region, sinkou, rand);
  } else if (inv_type === 2) {
    await brute_result_section(region, yusya_i, sinkou, rand);
  } else if (inv_type === 3) {
    await raid_result_section(region, yusya_i, sinkou);
  } else {
    // ===== 魔力结果段 =====
    // 演出两段（爆发 + 威力分档文本）是剧情叙述，包进 narrative 上下文
    await with_style('narrative', async () => {
      // %SAVESTR:MASTER%的魔力爆发出来了！
      era.print(`${chara_callname(0)}的魔力爆发出来了！`);
      await era.waitAnyKey();
      // 威力分档的演出文本
      const burst =
        sinkou < 100
          ? `${sinkou}点魔力形成飓风，将大树吹倒了！`
          : sinkou < 300
            ? `${sinkou}点魔力形成火焰，将平原焚烧殆尽！`
            : sinkou < 600
              ? `${sinkou}点魔力形成雷霆，将附近的村庄彻底摧毁！`
              : sinkou < 900
                ? `${sinkou}点魔力形成洪水，将城镇淹没！`
                : sinkou < 1200
                  ? `${sinkou}点魔力形成剧毒气体，令骑士团窒息！`
                  : `${sinkou}点魔力形成纯粹能量，将城市吞没！`;
      era.print(burst);
      await era.waitAnyKey();
    });
    era.drawLine();
    // 经验值段（未征服走 ELSE 分支，已征服走各自分支的
    // 100000 封顶——五个地区的两分支只差封顶，经验同为 SINKOU/2）。战斗
    // 经验是 dungeon 域属主，跨域写走门面
    let exp_sinkou = sinkou;
    if ((era.get(`flag:${region.sindo}`) || 0) !== 0) {
      exp_sinkou = Math.min(exp_sinkou, 10000 * 10);
    }
    // v1.0.7：魔力出兵经验与当前分段升级曲线对齐（单发封顶约为当前升级需求的 2.2 倍，既不卡死中后期成长也不一口气连跳5级）
    const { calc_lvup_base_req } = require('#/dungeon/dungeon-lvup');
    const maou_req_exp = calc_lvup_base_req(era.get('cflag:0:9') || 1);
    const exp_cap = Math.max(600, Math.floor(maou_req_exp * 2.2));
    const exp_gain = Math.min(Math.floor(exp_sinkou * 0.65), exp_cap);
    era.print(`${chara_callname(0)}得到了${exp_gain}点经验值！`);
    await era.waitAnyKey();
    chara(0).dungeon.战斗经验 += exp_gain; // EXP:0:80（魔王的侵略经验）
    era.drawLine();
    // 侵攻度条（读点一律是 FLAG 侧，见 region_progress）
    print_progress_line(region.result_label, region_progress(region), region_max_progress(region));
  }

  // ===== 结算尾 =====
  era.drawLine();
  await era.waitAnyKey(); // WAIT
  era_exflag.prestige = era_exflag.prestige + 2; // EX_FLAG:99 += 2
  // KYOTEN_EVENT 按 AREA 分派（81/86/88/90 → ARG 1/2/3/4）；
  // 天神宫不在列（kyoten_arg = null）——不调用
  if (region.kyoten_arg !== null) {
    await kyoten_event(region.kyoten_arg, {
      allow_gate_boss: true,
      leader_cid: yusya_i,
      sinkou,
      inv_type,
      overcharge_atk_bonus,
      rand,
    });
  }
  // CALL INVASION_CHECK（结局判定，#118 本体：FLAG:81 满时在此触发
  // ENDING_1，演出含 [0] 继续 / [1] 退出的询问——选 0 继续后回落到这里）
  await invasion_check();
  return 1;
}

/**
 * Stage 3（半主动高危博弈）：构建动态锚定我方部下 115%~135% 战力的狂王亲卫猎杀队。
 *
 * @param {number} cid 出战部下角色 ID
 * @param {number} area 战区 FLAG 编号
 * @param {(n: number) => number} [rand]
 */
function build_kyouou_vanguard_enemy(cid, area, rand = default_rand) {
  try {
    require('#/system/equip/weapon-restore').weapon_restore(cid);
  } catch (_) {
    /* 测试环境或未初始化武器表时按现有面板计算 */
  }
  const scale_pct = 115 + rand(21); // 115..135
  const ally_atk = Math.max(20, chara(cid).dungeon.攻击力 || 20);
  const ally_def = Math.max(15, chara(cid).dungeon.防御力 || 15);
  const ally_max_hp = Math.max(
    1000,
    era.get(`maxbase:${cid}:0`) || chara(cid).dungeon.体力 || 1000,
  );
  const ally_max_en = Math.max(
    800,
    era.get(`maxbase:${cid}:1`) || chara(cid).dungeon.气力 || 800,
  );
  const ally_lv = Math.max(10, era.get(`cflag:${cid}:9`) || 10);

  const atk = Math.max(
    55,
    Math.round(Math.max(ally_atk, ally_def * 0.98) * (scale_pct / 100)),
  );
  const def = Math.max(
    35,
    Math.round(Math.max(ally_def, ally_atk * 0.78) * (Math.min(128, scale_pct) / 100)),
  );
  const hp = Math.max(1800, Math.round(ally_max_hp * (scale_pct / 100)));
  const en = Math.max(1400, Math.round(ally_max_en * (scale_pct / 100)));
  const lv = Math.max(15, Math.round(ally_lv * (scale_pct / 100)));

  const prefix = era_flag.route_34 >= 10 ? '狂王残党·' : '狂王亲卫·';
  const squad_pick = rand(3);
  const squad_meta =
    squad_pick === 0
      ? { title: `${prefix}破阵猎手`, keywords: [809, 808] } // 破甲 + 蚀心
      : squad_pick === 1
        ? { title: `${prefix}圣锁捕奴队`, keywords: [805, 804] } // 2连击 + 圣盾
        : { title: `${prefix}绯红审讯官`, keywords: [802, 812] }; // 魔攻 + 背水

  void area;
  return {
    name: squad_meta.title,
    lv,
    atk,
    def,
    hp,
    en,
    keywords: squad_meta.keywords,
    scale_pct,
  };
}

/**
 * Stage 3（半主动高危博弈）：突袭狂王亲卫猎杀队。
 * - 动态锚定所选部下 115%~135% 战力，无怪海兵力护航；
 * - 胜：重金、勋章 +2、淫魔精粹 +2、敌情密函 +1、大量战斗经验，若战区未征服则推进 16% 侵攻度；
 * - 败：开启狂王线（FLAG:5 & 128）时直接进入狂王俘虏/NTR 线（cflag:cid:1 = 9）；关闭时重伤退回城内。
 *
 * @param {object} region 目标战区
 * @param {(n: number) => number} [rand]
 * @returns {Promise<number|typeof RESTART>} 1 = 消耗半日已结算；RESTART = 取消返回
 */
async function run_kyouou_vanguard_raid(region = HUMAN_WORLD, rand = default_rand) {
  const page_state = {
    no_page: 0,
    list_pos: 0,
    prev_page: 0,
    prev_list_pos: 0,
  };

  for (;;) {
    const picked = await pick_hero(page_state, brute_rejected);
    if (picked === RESTART) {
      return RESTART;
    }

    const enemy = build_kyouou_vanguard_enemy(picked, region.area, rand);
    const cname = chara_callname(picked);
    const ally_lv = era.get(`cflag:${picked}:9`) || 1;
    const ally_atk = chara(picked).dungeon.攻击力 || 0;
    const ally_def = chara(picked).dungeon.防御力 || 0;
    const ally_hp = chara(picked).dungeon.体力 || 0;
    const ally_en = chara(picked).dungeon.气力 || 0;

    const reward_gold = Math.max(15000, Math.min(80000, Math.round(12000 + enemy.lv * 260)));
    const reward_exp = Math.max(1200, Math.round(enemy.lv * 45));
    const reward_medals = 2;
    const reward_essence = 2;
    const can_add_prog = region && !is_realm_conquered(region);
    const reward_prog = can_add_prog
      ? Math.max(1200, Math.round(region_max_progress(region) * 0.16))
      : 0;

    await change_screen();
    era.drawLine();
    era.print([
      {
        content: `【高危突袭简报】目标：${enemy.name}（动态配装锚定 ${enemy.scale_pct}%）`,
        color: '#ff9966',
        fontWeight: 'bold',
      },
    ]);
    era.print(
      ` 我方先锋：${cname}（Lv.${ally_lv}｜攻 ${ally_atk} / 防 ${ally_def}｜体 ${ally_hp} / 气 ${ally_en}｜无怪海护航）`,
    );
    era.print(
      ` 敌方猎杀队：${enemy.name}（Lv.${enemy.lv}｜攻 ${enemy.atk} / 防 ${enemy.def}｜体 ${enemy.hp} / 气 ${enemy.en}）`,
    );
    era.print(
      ` 凯旋悬赏：军费 +${reward_gold} G｜勋章 +${reward_medals}｜淫魔精粹 +${reward_essence}｜敌情弱点密函 +1｜战斗经验 +${reward_exp}${reward_prog > 0 ? `｜${region.name}侵攻度 +${reward_prog}` : ''}`,
    );
    era.drawLine();
    if (captive_route()) {
      era.print([
        {
          content:
            ' [高危警告] 当前已开启【狂王俘虏/NTR线】！此战孤军深入且敌方战力高出我方 15%~35%，若体力≤300 或气力归零战败，【' +
            cname +
            '】将被当场生擒掳往狂王城（cflag:1=9），次夜起传回水晶球影像！',
          color: '#ff6666',
          fontWeight: 'bold',
        },
      ]);
    } else {
      era.print([
        {
          content:
            ' [高危警告] 当前未开启狂王俘虏线，此战敌方战力高出我方 15%~35%，战败将令【' +
            cname +
            '】重伤退回城内。',
          color: '#ffbb55',
        },
      ]);
    }
    era.drawLine();
    era.printButton('孤军强袭！迎战猎杀队（消耗半日）', 1);
    era.printButton('改选其他部下', 2);
    era.printButton('取消撤回（不占时段）', 0);

    let confirm = 0;
    for (;;) {
      confirm = await number_input();
      if (confirm === 0 || confirm === 1 || confirm === 2) break;
    }
    if (confirm === 0) return RESTART;
    if (confirm === 2) continue;

    try {
      emit_story_scene_ui(`高危突袭 / ${enemy.name}`);
    } catch (err) {
      log_caught_error('page/page-invasion:run_kyouou_vanguard_raid:emit_story_scene_ui', err);
    }

    const battle_res = await seiei_battle(
      region.area,
      { yusya_i: picked, sinkou: 0 },
      rand,
      {
        custom_enemy: enemy,
        hud_title: `高危突袭 / ${enemy.name}`,
        skip_intro: true,
        no_captive: false,
      },
    );

    if (battle_res === 0) {
      era_flag.money += reward_gold;
      era_exflag.legit_money += reward_gold;
      era.add('exp:0:81', reward_medals);
      era.add('cflag:0:9430', reward_essence);
      era.add('cflag:0:9425', 1);
      chara(picked).dungeon.战斗经验 += reward_exp;
      if (can_add_prog && reward_prog > 0) {
        add_region_progress(region, reward_prog);
      }
      await era.printAndWait(
        `★ 【高危突袭大捷】${cname}孤军斩破【${enemy.name}】！获军费 +${reward_gold} G、勋章 +${reward_medals}、淫魔精粹 +${reward_essence}、敌情密函 +1、战斗经验 +${reward_exp}${reward_prog > 0 ? `，${region.name}侵攻度 +${reward_prog}` : ''}！`,
      );
      return 1;
    }

    if (chara(picked).invasion.状态 === 9) {
      await era.printAndWait([
        {
          content: `【战败被俘】${cname}在【${enemy.name}】围攻下力竭落网，被强行押解往狂王城！次夜起将传回狂王城水晶球影像；后续可待其被派回地下城时重新生擒，或攻打圣灵骑士堡垒解救。`,
          color: '#ff6666',
        },
      ]);
      return 1;
    }

    chara(picked).invasion.状态 = 0;
    const max_hp = era.get(`maxbase:${picked}:0`) || 1000;
    chara(picked).dungeon.体力 = Math.max(
      1,
      Math.min(chara(picked).dungeon.体力, Math.floor(max_hp * 0.2)),
    );
    await era.printAndWait(
      `【突袭失利】${cname}不敌【${enemy.name}】，负伤突围撤回魔王城（体力已降至重伤状态）。`,
    );
    return 1;
  }
}

module.exports = {
  AREA_MAX_PROGRESS,
  REALM_FINAL_BOSS_ROSTERS,
  build_kyouou_vanguard_enemy,
  run_kyouou_vanguard_raid,
  get_realm_siege_shred_stacks,
  set_realm_siege_shred_stacks,
  run_realm_final_boss_gauntlet,
  calc_soft_capped_spoils,
  grant_conquest_milestone_army_boost,
  KYOTEN_REALM_DATA,
  brute_rejected,
  inv_death_check,
  pick_capture_slot,
  invasion: (...args) => with_scene(SCENE.INVASION, () => invasion(...args)),
  invasion_check,
  invasion_event,
  invasion_event_challenge,
  invasion_event_fort,
  invasion_event_seiei,
  kyoten_event,
  medal_bonus,
  post_conquest_menu,
  sengen_video,
  sengen_video_bonus,
  start_campaign,
};
