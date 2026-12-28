/**
 * @file 调教结束事件 EVENTEND 的处理器（issue #44，#LATER 档真身）。
 *
 * STATE.AFTERTRAIN 的主体（train-loop.js 的 run_aftertrain 发起链、收尾
 * era.endTrain）。直线赋值与判定按原样保留；死亡删除分支内的
 * begin(STATE.TURNEND) 会当场结束本函数（#6 语义：BEGIN 结束当前函数、
 * 链继续），其后的善恶值/时常发情/气力回复/珠结算/指针还原一并跳过。
 *
 * 真身一览：self_check / aftertrain_cloth / re_clothed /
 * name_reset / karma（各自工单）；charadead_check 与 party_char_del 自
 * #548（S7）起为真身（ere/event/event-aftertrain.js 与
 * ere/dungeon/dungeon-party.js）。
 * event_maou_tenshin 自 #400（N16）起为真身（ere/event/event-nextday.js）。
 * 一次性珠结算（run_juel_check）已随 #47 实现
 * （system/train/juel-check.js，含与 era.endTrain 的职责划分定案）。
 */

const era = require('#/era-electron');
const { karma } = require('#/chara/chara-stats');
const { on, TIER } = require('#/system/event/registry');
const { begin, STATE } = require('#/system/flow/begin-signal');
const { event_maou_tenshin } = require('#/event/event-nextday');
const { run_juel_check, juel_check_main } = require('#/system/train/juel-check');
const { sell_video } = require('#/system/stronghold/sell-video');
const era_flag = require('#/era-utils/era-flag');
// aftertrain_cloth / re_clothed 自 #215（J5）起为真身（train 域的
// ere/system/train/cloth.js——EVENTEND 在 endTrain 之前发（run_aftertrain
// 的既有次序），TFLAG:45 的读写落在火车表内，原生成立）
const { aftertrain_cloth, re_clothed } = require('#/system/train/cloth');
const { sell_fightmoney, sell_milk } = require('#/system/stronghold/sale');
// charadead_check 自 #548（S7）起为真身（ere/event/event-aftertrain.js）
const { charadead_check, self_check } = require('#/event/event-aftertrain');
// 【官方 0.1.5 / #782】死亡分支的「登记」入口：本文件不再当场除名
// （除名延到 run_aftertrain 的 endTrain 之后冲账，见该模块文件头）。
// name_reset / party_char_del / template_no_of 随之移进 train-end.js，
// 本文件不再需要它们。
const { defer_train_death } = require('#/system/train/train-end');
const { log_caught_error } = require('#/utils/safe-catch');

/**
 * 【2026-10-25 拍板 ②A】对象交代换下来的人：补一次调教后结算。
 *
 * AM 的做法（`ABLUP.ERB:159-167`）：本场 TARGET 换过人 ⇒ 先把 TARGET 指向
 * 助手再跑一次 AFTERTRAIN，最后才还原「调教开始时的对象」。本作把这段拆成
 * 本函数：死亡登记 → 调教后检查（self_check）→ 衣装 → 时常发情蓄积 → 善恶值。
 *
 * 母乳（tflag:35）已在主结算段按本场各参与者会话快照逐一消费并清零，
 * 本函数不再重复调用 sell_milk()，杜绝归属错乱或升级能力后二次发奶。
 *
 * @param {number} cid 换下来的旧对象
 * @returns {Promise<void>}
 */
async function settle_extra(cid) {
  const prev_target = era_flag.target;
  era_flag.target = cid;
  try {
    const dead = await charadead_check();
    if (dead !== 0) return; // 已登记除名（指针被死亡分支清掉）
    let trained = false;
    try {
      const swap_mod = require('#/system/train/target-swap');
      trained =
        typeof swap_mod.was_trained === 'function' && swap_mod.was_trained(cid);
    } catch (_) {
      trained = false;
    }
    if (trained && typeof juel_check_main === 'function') {
      juel_check_main(cid);
    }
    await self_check();
    if (
      (era.get('flag:37') || 0) !== 0 &&
      (era.get(`base:${cid}:0`) || 0) > 0
    ) {
      await aftertrain_cloth(cid);
      await re_clothed(cid);
    }
    if ((era.get('flag:75') || 0) === 0 && !era.get(`talent:${cid}:271`)) {
      const lubrication = era.get(`palam:${cid}:3`) || 0;
      if (lubrication >= 10000) {
        era.add(`cflag:${cid}:81`, Math.floor(lubrication / 10000));
      } else {
        era.set(`cflag:${cid}:81`, 0);
      }
      const desire = era.get(`palam:${cid}:5`) || 0;
      if (desire >= 10000) {
        era.add(`cflag:${cid}:82`, Math.floor(desire / 10000));
      } else {
        era.set(`cflag:${cid}:82`, 0);
      }
    }
    if (era.get(`ex:${cid}:1`)) {
      era.print('（私处绝顶使善恶值：-1）');
      await era.waitAnyKey();
      karma(cid, -1);
    }
    if (era.get(`ex:${cid}:2`)) {
      era.print('（肛门绝顶使善恶值：-2）');
      await era.waitAnyKey();
      karma(cid, -2);
    }
  } finally {
    era_flag.target = prev_target;
  }
}

on(
  'EVENTEND',
  async () => {
    era.print('调教结束了。');
    await era.waitAnyKey();

    // 复位前先记下本场结束时的在场 TARGET 及其实时会话快照（含 tflag:35 榨乳量），
    // 供后续按角色独立结算母乳与补结算判断
    let swap_mod = null;
    try {
      swap_mod = require('#/system/train/target-swap');
      swap_mod.note_event_end?.(era_flag.target);
    } catch (_) {
      log_caught_error('event/event-end:note_event_end', _);
    }

    // 角色復位（读 train 循环暂存的 T:10/11/12）。
    // MASTER = T:10 —— ere 侧 MASTER 不是变量而是常量约定（恒角色 0，
    // CONTEXT.md），暂存值亦恒 0，此行为空操作、不落槽位
    era_flag.target = era_flag.target_backup; // TARGET = T:11
    if (era_flag.assi) {
      era_flag.assi = era_flag.assi_backup; // SIF ASSI → ASSI = T:12
    }
    if (swap_mod?.has_swapped?.() && era_flag.target > 0) {
      swap_mod.load_session_tflags?.(era_flag.target);
    }

    // 失神時の口上非表示の回復（TFLAG:860 → FLAG:7）
    const faint_flag = era.get('tflag:860') || 0;
    if (faint_flag === 1) {
      era.set('flag:7', 1);
      era.set('tflag:860', 0);
    } else if (faint_flag === 2) {
      era.set('flag:7', 2);
      era.set('tflag:860', 0);
    }

    // 今回の調教対象と助手を記録（FLAG:1 = 前回调教目标、
    // FLAG:2 = 前回助手——TARGET:1/ASSI:1 是 train 循环的记录值）
    era.set('flag:1', era_flag.target_record);
    era.set('flag:2', era_flag.assi_record);

    // 調教後に死んでいる可能性をチェック（#548 起真身：
    // ere/event/event-aftertrain.js。RESULT 0 = 存活 / 1 = 已死；魔王自己
    // 死亡且无候补时在真身内 QUIT，throw 直接炸穿本链）
    const charadead_result = await charadead_check();

    // 生きていれば調教後行為のチェック（IF RESULT == 0）
    if (charadead_result === 0) {
      await self_check();
      era.drawLine();
    }

    // 三笔卖出结算（母乳与死斗场 #335、录像 #336 起全为真身）。
    // 若发生过对象交代，按本场实际参与者各自消费对应的会话榨乳快照，全部在能力升级前完成一次结算。
    if (swap_mod?.has_swapped?.() && typeof swap_mod.take_session_milk === 'function') {
      const milk_targets = [];
      const seen = new Set();
      for (const cid of [era_flag.target, ...(swap_mod.other_participants?.() || [])]) {
        if (cid > 0 && !seen.has(cid)) {
          seen.add(cid);
          milk_targets.push(cid);
        }
      }
      for (const cid of milk_targets) {
        const units = swap_mod.take_session_milk(cid);
        if (units > 0) await sell_milk(cid, units);
      }
      era.set('tflag:35', 0);
    } else {
      await sell_milk();
    }
    await sell_video(era_flag.target, era_flag.assi);
    await sell_fightmoney();

    // 生きていて着衣モードなら調教後の衣類の処理（FLAG:37 =
    // 着衣系统，开局置 1；#215 真身——调教内调用，TFLAG:45
    // 直读直清）
    if (
      (era.get('flag:37') || 0) !== 0 &&
      (era.get(`base:${era_flag.target}:0`) || 0) > 0
    ) {
      await aftertrain_cloth(era_flag.target);
      // 衣類の再着衣
      await re_clothed(era_flag.target);
    }

    // 調教後に死ぬか臨死状態なら珠を獲得せずに、ターゲットを
    // 空にしてターン終了
    const target = era_flag.target;
    const target_stamina = era.get(`base:${target}:0`) || 0;
    const target_willpower = era.get(`base:${target}:1`) || 0;
    if (target_stamina < 1 && target !== 0) {
      // 【官方 0.1.5 / #782】原先这里当场 `era.removeCharacter(target)` +
      //   `name_reset()` —— 那时引擎还没 `endTrain()`，收尾要遍历调教列结算珠，
      //   访问已删角色的珠表就会崩。现在只**登记**（标记 / 清指针 / 退队 / 清珠），
      //   真正的除名延到 `run_aftertrain` 的 `endTrain()` 之后冲账
      //   （见 ere/system/train/train-end.js 文件头的三条顺序约束）。
      defer_train_death(target);
      begin(STATE.TURNEND); // —— 结束本函数，其后结算整段跳过
    } else if ((target_stamina < 1 || target_willpower < 1) && target === 0) {
      // 魔王换人的处理（调教目标 == 魔王且倒下：濒死/气力尽）——
      // 本体在 ere/event/event-nextday.js，#400（N16）接入
      await event_maou_tenshin();
    }

    // 善恶值増減（EX:1 私处绝顶 / EX:2 肛门绝顶，零指令下恒 0）
    if (era.get(`ex:${era_flag.target}:1`)) {
      era.print('（私处绝顶使善恶值：-1）'); // PRINTW
      await era.waitAnyKey(); // PRINTW 的读键
      karma(era_flag.target, -1); // CALL KARMA, TARGET, -1
    }
    if (era.get(`ex:${era_flag.target}:2`)) {
      era.print('（肛门绝顶使善恶值：-2）');
      await era.waitAnyKey();
      karma(era_flag.target, -2);
    }

    // 时常发情（非「时常发情」体质时，润滑/欲情各按万分比蓄积
    // 进 CFLAG:81/82；不足 10000 则清零）
    if (
      (era.get('flag:75') || 0) === 0 &&
      !era.get(`talent:${era_flag.target}:271`)
    ) {
      // 润滑（PALAM:3）
      const lubrication = era.get(`palam:${era_flag.target}:3`) || 0;
      if (lubrication >= 10000) {
        era.add(`cflag:${era_flag.target}:81`, Math.floor(lubrication / 10000));
      } else {
        era.set(`cflag:${era_flag.target}:81`, 0);
      }
      // 欲情（PALAM:5）
      const desire = era.get(`palam:${era_flag.target}:5`) || 0;
      if (desire >= 10000) {
        era.add(`cflag:${era_flag.target}:82`, Math.floor(desire / 10000));
      } else {
        era.set(`cflag:${era_flag.target}:82`, 0);
      }
    }

    // 调教奴隶的气力回复（FLAG:400 开、TALENT:85 爱慕加成）
    let recover = 0;
    if (
      (era.get('flag:400') || 0) !== 0 &&
      era.get(`talent:${era_flag.target}:85`)
    ) {
      era.print('*因奴隶的爱而恢复了气力*');
      recover = 700;
    } else if ((era.get('flag:400') || 0) !== 0) {
      era.print('*因调教奴隶而恢复了气力*');
      recover = 500;
    }
    // BASE:0:1 = 魔王（角色 0）的气力；若已处于超载态则保留超载池不倒扣
    const max_willpower = era.get('maxbase:0:1') || 0;
    const cur_wp = era.get('base:0:1') || 0;
    const over_wp = era.get('cflag:0:9431') || 0;
    if (cur_wp < max_willpower && over_wp <= 0) {
      era.set('base:0:1', Math.min(max_willpower, cur_wp + recover));
    }

    // 何点数を得られたか（一次性珠结算，#47 实现——普通 CALL
    // 非引擎回调；结算本体与 era.endTrain 的职责划分见 juel-check.js
    // 文件头：gotjuel 已在结算尾部清零，链后的 endTrain 只删表、不加算）
    await run_juel_check();

    // 【2026-10-25 拍板 ②A】对象交代：换下来的旧对象也补一次调教后结算
    // （AM `ABLUP.ERB:159-167` 的双 AFTERTRAIN；名单在 target-swap.js 里记）。
    try {
      const swap_mod = require('#/system/train/target-swap');
      for (const cid of swap_mod.other_participants()) {
        await settle_extra(cid);
      }
    } catch (_) {
      /* 增益层：补结算坏了不能拖垮主结算 */
      log_caught_error('event/event-end:top', _);
    }

    // 切换回原来的目标与助手（train 循环记录的 TARGET:1/ASSI:1）
    era_flag.assi = era_flag.assi_record;
    era_flag.target = era_flag.target_record;

    // 能力値の上昇はメイン画面で行わせる → 回合结算
    begin(STATE.TURNEND);
  },
  TIER.LATER,
);
