/**
 * @file exflag 表的具名访问器初稿（tools/gen-wrapper.js 自 yml/ExFlag.yml 生成）。
 *
 * 生成区（GENERATED 标记之间）由脚本维护，重生成加 --force；
 * 标记之外是手写区：变量语义补注、业务方法，重新生成不会触碰（#11 决议）。
 * 变量语义与来源写进手写区补注（AGENTS.md「变量语义必须注释」）。
 */

const era = require('#/era-electron');

// GENERATED START —— tools/gen-wrapper.js 自 yml/ExFlag.yml 生成，勿手改；重新生成（--force）只替换本标记之间
const era_exflag = {
  /**
   * 上届魔王（exflag:0）
   * @returns {number}
   */
  get prev_maou() {
    return era.get('exflag:0') || 0;
  },
  /**
   * @param {number} v
   */
  set prev_maou(v) {
    era.set('exflag:0', v);
  },
  /**
   * 继任魔王（exflag:3）
   * @returns {number}
   */
  get next_maou() {
    return era.get('exflag:3') || 0;
  },
  /**
   * @param {number} v
   */
  set next_maou(v) {
    era.set('exflag:3', v);
  },
  /**
   * 勇者击破位域（exflag:95）
   * @returns {number}
   */
  get defeated_heroes_bits() {
    return era.get('exflag:95') || 0;
  },
  /**
   * @param {number} v
   */
  set defeated_heroes_bits(v) {
    era.set('exflag:95', v);
  },
  /**
   * 威望（exflag:99）
   * @returns {number}
   */
  get prestige() {
    return era.get('exflag:99') || 0;
  },
  /**
   * @param {number} v
   */
  set prestige(v) {
    era.set('exflag:99', v);
  },
  /**
   * 天神宫侵攻度（exflag:101）
   * @returns {number}
   */
  get shrine_invasion() {
    return era.get('exflag:101') || 0;
  },
  /**
   * @param {number} v
   */
  set shrine_invasion(v) {
    era.set('exflag:101', v);
  },
  /**
   * 天神宫阶段（exflag:102）
   * @returns {number}
   */
  get shrine_stage() {
    return era.get('exflag:102') || 0;
  },
  /**
   * @param {number} v
   */
  set shrine_stage(v) {
    era.set('exflag:102', v);
  },
  /**
   * 嘉德口上会话（exflag:103）
   * @returns {number}
   */
  get kojo_gade_session() {
    return era.get('exflag:103') || 0;
  },
  /**
   * @param {number} v
   */
  set kojo_gade_session(v) {
    era.set('exflag:103', v);
  },
  /**
   * 菲娅口上会话（exflag:104）
   * @returns {number}
   */
  get kojo_fia_session() {
    return era.get('exflag:104') || 0;
  },
  /**
   * @param {number} v
   */
  set kojo_fia_session(v) {
    era.set('exflag:104', v);
  },
  /**
   * 丽塔口上会话（exflag:223）
   * @returns {number}
   */
  get kojo_rita_session() {
    return era.get('exflag:223') || 0;
  },
  /**
   * @param {number} v
   */
  set kojo_rita_session(v) {
    era.set('exflag:223', v);
  },
  /**
   * 非作弊资金（exflag:4444）
   * @returns {number}
   */
  get legit_money() {
    return era.get('exflag:4444') || 0;
  },
  /**
   * @param {number} v
   */
  set legit_money(v) {
    era.set('exflag:4444', v);
  },
  /**
   * 一周目主线（exflag:2801）
   * @returns {number}
   */
  get first_run_deadline() {
    return era.get('exflag:2801') || 0;
  },
  /**
   * @param {number} v
   */
  set first_run_deadline(v) {
    era.set('exflag:2801', v);
  },
  /**
   * 资金作弊结局（exflag:2802）
   * @returns {number}
   */
  get money_cheat_ending() {
    return era.get('exflag:2802') || 0;
  },
  /**
   * @param {number} v
   */
  set money_cheat_ending(v) {
    era.set('exflag:2802', v);
  },
  /**
   * 失控奴隶号（exflag:2803）
   * 【2026-10-22 封存】失控事件整段删除后已无写点（原写点：debug_check 与
   * daily endcheck_main）——旧存档里可能残留非 0 值，读取方照旧按 0 兜底。
   * @returns {number}
   */
  get runaway_slave_id() {
    return era.get('exflag:2803') || 0;
  },
  /**
   * @param {number} v
   */
  set runaway_slave_id(v) {
    era.set('exflag:2803', v);
  },
  /**
   * 魔王失控结局（exflag:2804）
   * 【2026-10-22 封存】同上，已无写点与读者；声明保留供旧存档读写。
   * @returns {number}
   */
  get maou_runaway_ending() {
    return era.get('exflag:2804') || 0;
  },
  /**
   * @param {number} v
   */
  set maou_runaway_ending(v) {
    era.set('exflag:2804', v);
  },
  /**
   * 玛奥线（exflag:2805）
   * @returns {number}
   */
  get route_17() {
    return era.get('exflag:2805') || 0;
  },
  /**
   * @param {number} v
   */
  set route_17(v) {
    era.set('exflag:2805', v);
  },
  /**
   * 莉莉线（exflag:2806）
   * @returns {number}
   */
  get route_24() {
    return era.get('exflag:2806') || 0;
  },
  /**
   * @param {number} v
   */
  set route_24(v) {
    era.set('exflag:2806', v);
  },
  /**
   * 菲娅线（exflag:2807）
   * @returns {number}
   */
  get route_35() {
    return era.get('exflag:2807') || 0;
  },
  /**
   * @param {number} v
   */
  set route_35(v) {
    era.set('exflag:2807', v);
  },
  /**
   * 琼线（exflag:2808）
   * @returns {number}
   */
  get route_31() {
    return era.get('exflag:2808') || 0;
  },
  /**
   * @param {number} v
   */
  set route_31(v) {
    era.set('exflag:2808', v);
  },
  /**
   * 普林希斯线（exflag:2809）
   * @returns {number}
   */
  get route_32() {
    return era.get('exflag:2809') || 0;
  },
  /**
   * @param {number} v
   */
  set route_32(v) {
    era.set('exflag:2809', v);
  },
  /**
   * 嘉德线（exflag:2810）
   * @returns {number}
   */
  get route_33() {
    return era.get('exflag:2810') || 0;
  },
  /**
   * @param {number} v
   */
  set route_33(v) {
    era.set('exflag:2810', v);
  },
  /**
   * 黑方片线（exflag:2811）
   * @returns {number}
   */
  get route_22() {
    return era.get('exflag:2811') || 0;
  },
  /**
   * @param {number} v
   */
  set route_22(v) {
    era.set('exflag:2811', v);
  },
  /**
   * 白梅花线（exflag:2812）
   * @returns {number}
   */
  get route_23() {
    return era.get('exflag:2812') || 0;
  },
  /**
   * @param {number} v
   */
  set route_23(v) {
    era.set('exflag:2812', v);
  },
  /**
   * 金红桃线（exflag:2813）
   * @returns {number}
   */
  get route_20() {
    return era.get('exflag:2813') || 0;
  },
  /**
   * @param {number} v
   */
  set route_20(v) {
    era.set('exflag:2813', v);
  },
  /**
   * 银黑桃线（exflag:2814）
   * @returns {number}
   */
  get route_21() {
    return era.get('exflag:2814') || 0;
  },
  /**
   * @param {number} v
   */
  set route_21(v) {
    era.set('exflag:2814', v);
  },
  /**
   * 葵希罗线（exflag:2815）
   * @returns {number}
   */
  get route_34() {
    return era.get('exflag:2815') || 0;
  },
  /**
   * @param {number} v
   */
  set route_34(v) {
    era.set('exflag:2815', v);
  },
  /**
   * 露露姆线（exflag:2821，族 21）
   * @returns {number}
   */
  get route_37() {
    return era.get('exflag:2821') || 0;
  },
  /**
   * @param {number} v
   */
  set route_37(v) {
    era.set('exflag:2821', v);
  },
  /**
   * 反叛结局（exflag:2816）
   * @returns {number}
   */
  get rebellion_ending() {
    return era.get('exflag:2816') || 0;
  },
  /**
   * @param {number} v
   */
  set rebellion_ending(v) {
    era.set('exflag:2816', v);
  },
  /**
   * 天界终章阶段（exflag:2817）
   * 0 = 天神宫未打完 / 1 = 救援战已演完、等 500 天 / 2 = 终章已播（一周目通关）
   * @returns {number}
   */
  get heaven_finale_stage() {
    return era.get('exflag:2817') || 0;
  },
  /**
   * @param {number} v
   */
  set heaven_finale_stage(v) {
    era.set('exflag:2817', v);
  },
  /**
   * 魔改开关位图（exflag:9000）
   * @returns {number}
   */
  get mod_switch_bits() {
    return era.get('exflag:9000') || 0;
  },
  /**
   * @param {number} v
   */
  set mod_switch_bits(v) {
    era.set('exflag:9000', v);
  },
  /**
   * 银行存款（exflag:9001）
   * @returns {number}
   */
  get bank_deposit() {
    return era.get('exflag:9001') || 0;
  },
  /**
   * @param {number} v
   */
  set bank_deposit(v) {
    era.set('exflag:9001', v);
  },
  /**
   * 银行计息日（exflag:9002）
   * @returns {number}
   */
  get bank_interest_day() {
    return era.get('exflag:9002') || 0;
  },
  /**
   * @param {number} v
   */
  set bank_interest_day(v) {
    era.set('exflag:9002', v);
  },
  /**
   * 银行欠款（exflag:9003）
   * @returns {number}
   */
  get bank_debt() {
    return era.get('exflag:9003') || 0;
  },
  /**
   * @param {number} v
   */
  set bank_debt(v) {
    era.set('exflag:9003', v);
  },
  /**
   * 银行欠款标记（exflag:9004）
   * @returns {number}
   */
  get bank_debt_flag() {
    return era.get('exflag:9004') || 0;
  },
  /**
   * @param {number} v
   */
  set bank_debt_flag(v) {
    era.set('exflag:9004', v);
  },
  /**
   * 银行还款倒计时（exflag:9005）
   * @returns {number}
   */
  get bank_deadline() {
    return era.get('exflag:9005') || 0;
  },
  /**
   * @param {number} v
   */
  set bank_deadline(v) {
    era.set('exflag:9005', v);
  },
  /**
   * 水晶球库存（exflag:9010）
   * @returns {number}
   */
  get crystal_ball_stock() {
    return era.get('exflag:9010') || 0;
  },
  /**
   * @param {number} v
   */
  set crystal_ball_stock(v) {
    era.set('exflag:9010', v);
  },
  /**
   * 水晶球投放数（exflag:9011）
   * @returns {number}
   */
  get crystal_ball_deployed() {
    return era.get('exflag:9011') || 0;
  },
  /**
   * @param {number} v
   */
  set crystal_ball_deployed(v) {
    era.set('exflag:9011', v);
  },
  /**
   * 水晶球流行度（exflag:9012）
   * @returns {number}
   */
  get crystal_ball_popularity() {
    return era.get('exflag:9012') || 0;
  },
  /**
   * @param {number} v
   */
  set crystal_ball_popularity(v) {
    era.set('exflag:9012', v);
  },
  /**
   * 水晶球过时倒计时（exflag:9013）
   * @returns {number}
   */
  get crystal_ball_expire() {
    return era.get('exflag:9013') || 0;
  },
  /**
   * @param {number} v
   */
  set crystal_ball_expire(v) {
    era.set('exflag:9013', v);
  },
  /**
   * 打工职种积极性：斗姬（exflag:9014，职种槽 401）
   * @returns {number}
   */
  get job_level_401() {
    return era.get('exflag:9014') || 0;
  },
  /**
   * @param {number} v
   */
  set job_level_401(v) {
    era.set('exflag:9014', v);
  },
  /**
   * 打工职种积极性：演艺（exflag:9015，职种槽 402）
   * @returns {number}
   */
  get job_level_402() {
    return era.get('exflag:9015') || 0;
  },
  /**
   * @param {number} v
   */
  set job_level_402(v) {
    era.set('exflag:9015', v);
  },
  /**
   * 打工职种积极性：女仆（exflag:9016，职种槽 403）
   * @returns {number}
   */
  get job_level_403() {
    return era.get('exflag:9016') || 0;
  },
  /**
   * @param {number} v
   */
  set job_level_403(v) {
    era.set('exflag:9016', v);
  },
  /**
   * 打工职种积极性：教师（exflag:9017，职种槽 404）
   * @returns {number}
   */
  get job_level_404() {
    return era.get('exflag:9017') || 0;
  },
  /**
   * @param {number} v
   */
  set job_level_404(v) {
    era.set('exflag:9017', v);
  },
  /**
   * 打工职种积极性：驯兽师（exflag:9018，职种槽 405）
   * @returns {number}
   */
  get job_level_405() {
    return era.get('exflag:9018') || 0;
  },
  /**
   * @param {number} v
   */
  set job_level_405(v) {
    era.set('exflag:9018', v);
  },
  /**
   * 打工职种积极性：狱卒（exflag:9019，职种槽 406）
   * @returns {number}
   */
  get job_level_406() {
    return era.get('exflag:9019') || 0;
  },
  /**
   * @param {number} v
   */
  set job_level_406(v) {
    era.set('exflag:9019', v);
  },
  /**
   * 打工职种积极性：图书管理员（exflag:9020，职种槽 407）
   * @returns {number}
   */
  get job_level_407() {
    return era.get('exflag:9020') || 0;
  },
  /**
   * @param {number} v
   */
  set job_level_407(v) {
    era.set('exflag:9020', v);
  },
  /**
   * 打工职种积极性：宗教（exflag:9021，职种槽 408）
   * @returns {number}
   */
  get job_level_408() {
    return era.get('exflag:9021') || 0;
  },
  /**
   * @param {number} v
   */
  set job_level_408(v) {
    era.set('exflag:9021', v);
  },
  /**
   * 打工职种积极性：研究（exflag:9022，职种槽 409）
   * @returns {number}
   */
  get job_level_409() {
    return era.get('exflag:9022') || 0;
  },
  /**
   * @param {number} v
   */
  set job_level_409(v) {
    era.set('exflag:9022', v);
  },
};
// GENERATED END

// —— 手写区（重新生成不会触碰）——
//
// 本表寻址是 `exflag:N`（也接受 `exflag:中文名`，见 yml/ExFlag.yml 表头），
// 以此处为准。逐条语义与证据见 yml/ExFlag.yml 内注释（人工产物，#113），
// 本包装层不再复述。
//
// 威望（prestige，寻址 exflag:99）的两个关键量点：
//   - 开局播种 70（ere/event/event-first.js 的 EVENTFIRST）；
//   - 每次侵略结算 +2（ere/page/page-invasion.js）；出兵效率按区间打折。
//
// 口上分发（ere/kojo/kojo-system.js）的 EX 口上存在判定以动态下标读取
// EX_FLAG:(LOCAL-900)，不能落到某个固定语义访问器。这个方法只供该分发入口使用。
//
// 2026-10-20 手补：exflag:2817（heaven_finale_stage，天界终章阶段）直接写在
// 生成区里——生成器 tools/gen-wrapper.js 已不在仓库内，手工按 id 升序插在同一
// 位置；上层真源仍是 yml/ExFlag.yml（重生成时以它为准即可还原）。
//
// 天神宫侵攻度的**单一读点**（shrine_progress）：
//   FLAG:101 与 EX_FLAG:101 是同一份进度的两处落点——`page-invasion.js` 的
//   `add_region_progress` 双写（#102 之后，2026-10-20 天界终章入口票补的
//   EX 侧写点），而 FLAG:101 与 K1 口上的「口上存在_1」（`facade/game-kojo.js`）
//   同槽，口上侧在 K1 角色进队/离队时会把它写成 1/0。取两者较大值，进度就
//   不会因为那条口上写入被抹回 1（撞位本身按 #102 登记保留，不动口上侧）。
era_exflag.shrine_progress = () =>
  Math.max(era.get('flag:101') || 0, era_exflag.shrine_invasion);

era_exflag.get = (index) => era.get(`exflag:${index}`) || 0;
era_exflag.set = (index, value) => era.set(`exflag:${index}`, value);

// —— 打工职种积极性（P1 · 职种丙；槽 401-409 ↔ exflag:9014-9022）——
//
// MW 侧职种积极性存在 `EX_CFLAG:ARG:400-449`（`MOD/PartTimeJob/PTJ.ERB:13`），
// 本作没有 ex_cflag 表。槽 400（风俗）用 `MOD_SWITCH.ERB:51-58` 的位 3 映射
// 落到 `cflag:120` 卖春积极性（老路，见 `system/bank-ptj.js` 的
// `ptj_slot_value`）；401-409 在 P1 里新开 **9 个 EX_FLAG 槽**，
// 号段 9014-9022 由操作者 2026-10-20 批准（申领记录见
// `_handoff/inbox/P1-落地.md`）。
//
// **全局槽、不分角色**：MW 是逐角色表（`EX_CFLAG:角色:槽`），本作这 9 槽是
// 全局的 ⇒ 同一职种的积极性对全体角色生效。这是 P1 拍板时接受的简化
// （要逐角色得再开一段 `cflag` 或新表，须先问操作者）。
//
// 下表把源侧槽号钉在 id 上，读写一律走具名访问器（不许写裸下标，
// `_audit/probes/bank-ptj-probe.cjs` 钉着）。

/** 职种槽 401 对应的 exflag 下标（9022 - 409 + job 即基址 9013） */
const PTJ_JOB_SLOT_BASE = 9013;

/**
 * 职种槽号 → exflag 下标（401→9014 … 409→9022）。
 * @param {number} job 职种槽号（401-409）
 * @returns {number} exflag 下标（槽号越界时**不做校验**，调用方用下面的 job_level）
 */
era_exflag.ptj_job_slot = (job) => PTJ_JOB_SLOT_BASE + (job - 400);

/**
 * 读职种积极性（槽号 401-409，越界/非法返回 0）。
 * @param {number} job 职种槽号（401-409）
 * @returns {number} 0-5
 */
era_exflag.job_level = (job) => {
  if (!(job >= 401 && job <= 409)) {
    return 0;
  }
  return era_exflag.get(era_exflag.ptj_job_slot(job));
};

/**
 * 写职种积极性（槽号 401-409，越界静默忽略）。
 * @param {number} job 职种槽号（401-409）
 * @param {number} v 0-5
 * @returns {void}
 */
era_exflag.set_job_level = (job, v) => {
  if (!(job >= 401 && job <= 409)) {
    return;
  }
  era_exflag.set(era_exflag.ptj_job_slot(job), v);
};

// —— 打工自动机全局策略（exflag:9023-9024）——
Object.defineProperty(era_exflag, 'ptj_default_days', {
  get() {
    return era_exflag.get(9023);
  },
  set(v) {
    era_exflag.set(9023, v);
  },
  enumerable: true,
});

Object.defineProperty(era_exflag, 'ptj_auto_policy', {
  get() {
    return era_exflag.get(9024);
  },
  set(v) {
    era_exflag.set(9024, v);
  },
  enumerable: true,
});

// —— 调教产出（录像/母乳）处置偏好（exflag:9038）——
// 个位：录像(0=每次询问, 1=总是出售, 2=总是私藏)
// 十位：母乳(0=每次询问, 1=总是出售, 2=总是装瓶自留)
Object.defineProperty(era_exflag, 'train_output_policy', {
  get() {
    return era_exflag.get(9038);
  },
  set(v) {
    era_exflag.set(9038, v);
  },
  enumerable: true,
});

era_exflag.get_video_policy = () => Math.max(0, era_exflag.train_output_policy || 0) % 10;
era_exflag.set_video_policy = (v) => {
  const cur = Math.max(0, era_exflag.train_output_policy || 0);
  const milk = Math.floor(cur / 10) % 10;
  era_exflag.train_output_policy = milk * 10 + (v % 3);
};
era_exflag.get_milk_policy = () => Math.floor(Math.max(0, era_exflag.train_output_policy || 0) / 10) % 10;
era_exflag.set_milk_policy = (v) => {
  const cur = Math.max(0, era_exflag.train_output_policy || 0);
  const video = cur % 10;
  era_exflag.train_output_policy = (v % 3) * 10 + video;
};

// —— 魔王布道与神权颠覆系统（exflag:9039-9048）——
for (const [prop, slot] of [
  ['cult_faith_score', 9039],
  ['cult_grace_axis', 9040],
  ['cult_dread_axis', 9041],
  ['cult_stream_power', 9042],
  ['cult_stream_expire', 9043],
  ['cult_tribute_cd', 9044],
  ['cult_policy_bits', 9045],
  ['cult_oldgods_a', 9046],
  ['cult_oldgods_b', 9047],
  ['cult_daily_exec_cap', 9048],
]) {
  Object.defineProperty(era_exflag, prop, {
    get() {
      return era_exflag.get(slot);
    },
    set(v) {
      era_exflag.set(slot, v);
    },
    enumerable: true,
  });
}

module.exports = era_exflag;
