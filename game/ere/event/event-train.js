/**
 * @file 调教开始事件 EVENTTRAIN 的处理器（issue #44，#PRI 档真身）。
 *
 * EVENTTRAIN 是事件函数（口上模块后续会往链上挂自己的定义）；本处理器
 * 是 #PRI 档定义，注册于模块顶层。直线赋值逐项落表，test/event-train.test.js
 * 对写入做全量断言（意外写入当场暴露）。
 */

const era = require('#/era-electron');
const { on, TIER } = require('#/system/event/registry');
const era_flag = require('#/era-utils/era-flag');
const { train_name_init } = require('#/system/train/train-name');
// 体位组清除（`clear_group` 的第 1 参是 cid，与 set_group 的签名一致）
const { clear_group: clear_position_group } = require('#/system/train/position-state');
const { pritrain_message } = require('#/event/event-beforetrain');
const { log_caught_error } = require('#/utils/safe-catch');

// EVENTTRAIN（#PRI 档）
on(
  'EVENTTRAIN',
  async () => {
    // 主人公の射精を0に（BASE:2 = 射精槽；MASTER 恒角色 0）
    era.set('base:0:2', 0);
    // いちおう調教対象と助手も（ASSI >= 0 才写）
    era.set(`base:${era_flag.target}:2`, 0);
    if (era_flag.assi >= 0) {
      era.set(`base:${era_flag.assi}:2`, 0);
    }
    // BASE:TARGET:3 = 0（母乳槽）
    era.set(`base:${era_flag.target}:3`, 0);
    // BASE:MASTER:4 = 0（触手射精槽）
    era.set('base:0:4', 0);

    // REPEAT 200：TFLAG:0..199 清 0（引擎建表时已清过一遍静态条目，
    // 这里照写第二层清零）
    for (let i = 0; i < 200; i += 1) {
      era.set(`tflag:${i}`, 0);
    }

    // 調教者は誰か：ASSIPLAY == 0 → PLAYER = MASTER，否则 ASSI
    // （ASSIPLAY 在 BEGIN TRAIN 时由引擎清 0——train-loop.js 的初始化段）
    if (era_flag.assiplay === 0) {
      era_flag.player = 0;
    } else {
      era_flag.player = era_flag.assi;
    }

    // 记录目标与助手，以备人物切换：ASSI:1 / TARGET:1（flag 槽位）
    era_flag.assi_record = era_flag.assi;
    era_flag.target_record = era_flag.target;

    // 【2026-10-25】对象交代的会话名单：开局对象先入列，换人时再追加
    try {
      require('#/system/train/target-swap').begin_session(era_flag.target);
    } catch (_) {
      /* 增益层 */
      log_caught_error('event/event-train:top', _);
    }

    // 时常发情ボーナス：TALENT:TARGET:271（时常发情）→ 润滑与欲情
    // 从 3000 起步（PALAM:3 润滑 / PALAM:5 欲情）
    if (era.get(`talent:${era_flag.target}:271`)) {
      era.set(`palam:${era_flag.target}:3`, 3000);
      era.set(`palam:${era_flag.target}:5`, 3000);
    }

    // 【2026-10-29 拍板 B】发情体质（TALENT:350）：**每次调教开始，欲情 +50**。
    // AM 原文 `TRAIN/SETFLAG_EVENT.ERB:4077` ——
    //     `SIF TALENT:ARG:発情体質 → TCVAR:ARG:欲情 += 50`
    // 它在 AM 的 `@CALC` 系列里，是「调教开始时对初始欲情的修正」（与同一段的
    // 谦虚/强气/感情缺乏 等逐条并列）。本作没有 TCVAR，锚点只能取 EVENTTRAIN（开局一次）。
    // 在此之前 350 只被授予、**没有任何读者**（死点写入，2026-10-29 核查确认）。
    if (era.get(`talent:${era_flag.target}:350`)) {
      era.add(`palam:${era_flag.target}:5`, 50);
    }

    // 死斗场の収入初期化：TFLAG:402 = 0（200 循环外，独立写入）
    era.set('tflag:402', 0);

    // train_name_init（#212 真身：TRAIN_NAME 定制名表一次性播种，
    // 幂等检查在内部——ere/system/train/train-name.js）
    train_name_init();

    // 【2026-10-17 修】进调教时清空「当前体位组」（`portcflag:<cid>:体位组`）。
    //   那条槽只在 `execute_command_round` 末尾由 `set_position_group` 写、
    //   **从没有人清** ⇒ 它是**跨调教残留**的：上一场插在某个体位里，退出后
    //   槽里还是那个组号，下次一进调教 ⇒ `able74`（按「插着」判）立刻为真
    //   ⇒ 菜单第一次渲染就冒出 [拔出来]，玩家点了什么也不会发生。
    //   AM 的 `TEQUIP:体位` 是调教域变量、每次进调教自然重置；这里补上同样的语义。
    clear_position_group(era_flag.target);
    if (era_flag.assi > 0) {
      clear_position_group(era_flag.assi);
    }
    // 【2026-10-25 被推倒模式】清 tflag:903-906 与 tequip:158/159/216
    try {
      require('#/system/train/pushdown-mode').reset_state(era_flag.target, era_flag.assi);
      require('#/system/train/continuous-kiss').reset_all();
    } catch (_) {
      /* 增益层 */
      log_caught_error('event/event-train:top', _);
    }

    // pritrain_message（真身）
    await pritrain_message();

    // 【2026-10-25 助手系统】开场准备（AM `EVENT_ASSI_AUTO "調教開始"`）：
    // 剥光 / 润滑 / 媚药 / 摄像。增益层，异常不带崩调教。
    try {
      await require('#/system/train/assi-job').start_jobs();
    } catch (_) {
      /* 增益层 */
      log_caught_error('event/event-train:top', _);
    }
  },
  TIER.PRI,
);
