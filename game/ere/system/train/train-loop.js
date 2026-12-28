/**
 * @file 调教回合循环与调教域状态处理器（STATE.TRAIN / STATE.AFTERTRAIN，
 * issue #44——继事件链（#6）与分发族（#7）之后的第三套结构）。
 *
 * 引擎只提供 beginTrain/endTrain（建调教域表与结算 gotjewel），不提供
 * 回合循环本身——循环由本模块手写。EVENTTRAIN/EVENTCOM/EVENTCOMEND 的
 * 函数体在 ere/event/ 下各自模块（事件链挂接），画面在 ere/page/ 下
 * ——本模块只承载「谁驱动、回调顺序、SELECTCOM 从哪来」。
 *
 * 回调顺序（顺序错了不报错、只会静默改变游戏行为，test/train-loop.test.js
 * 固定）：
 *
 *   调教开始初始化
 *     1. ASSIPLAY:0 = 0 / PREVCOM:0 = -1 / NEXTCOM:0 = -1（flag 保留区槽位）
 *     2. era.beginTrain(全部已加入角色)：建调教域表、入列、tflag 清 0。
 *        【已知差异】引擎在此只把 STAIN 一并清 0，不清全部角色的
 *        GOTJUEL/TEQUIP/EX/PALAM/SOURCE，也不置 STAIN 的初始值——STAIN
 *        初值（0,0,2,1,8）在 run_train 手动补齐，其余差异随各自首个消费
 *        者票（指令实现时）核对补偿。UP/DOWN/LOSEBASE/CUP/CDOWN 由
 *        delta/deltabase 表 + nextTurnInTrain 结算承载。
 *     3. EVENTTRAIN 事件链
 *   回合循环（每回合）
 *     4. SHOW_STATUS 事件链
 *     5. 探测可执行性检查族，列出可执行指令（com_able_family，未定义即
 *        可执行——whenMissing: 1）。**指令按钮的渲染是待办**（这张工单
 *        零指令，菜单只挂 [999]，见 page/page-usercom.js）
 *     6. SHOW_USERCOM 事件链
 *     7. UP/DOWN/LOSEBASE/CUP/CDOWN 初始化——对应表已在上一回合末的
 *        nextTurnInTrain 结算清零，此步无独立动作；首回合的表由
 *        beginTrain 建为零
 *     8. 等待输入（era.input()——玩家输入的是紧凑序号 L_IDX，先过
 *        com-index 映射层转回 Train.csv 编号 L_I，#211 实证/#213 实现）
 *     9. 输入检查：映射有效且命中可执行指令 → SELECTCOM = L_I（flag 槽位）；
 *        映射无效（999 出口、子菜单号、乱数）→ USERCOM 事件链
 *    10. 全部角色 NOWEX 清零（exkeys 枚举，逐格置 0）
 *    11. EVENTCOM 事件链
 *    12. 对应指令处理器（com_family 分发）。未实现 → 「重新要求输入」
 *        语义：丢弃本次输入回循环头，不结算、不进 EVENTCOMEND。EVENTCOM
 *        先于该判定是本模块的解读（引擎未明文），#45 已核——执行链尾是
 *        SOURCE_CHECK→EVENTCOMEND，缺失路径无观察差异，维持本序（详见
 *        issue #45 留言）。**指令处理器返回 0 → 回合取消**：SOURCE 不清零、
 *        PREVCOM 不推进，指令自身的副作用（着衣位等）保留——自带子菜单
 *        的指令（COM110/111 等）全部出口返回 0，正是不作为通常指令推进
 *        回合的写法。#44/#213 期已实现的指令（COM0 等）一律返回 1，取消
 *        路径无消费者；语义随 #228（J18·COM110）实现修正——实测输出里
 *        「上次的调教指令」在 COM110 执行前后同为接吻（PREVCOM 未推）。
 *        J20（#230）补全库首批真实取消路径：COM201-206 的「暂时放过」与
 *        子指令失败支（此前 0 与 missing 由同一字段 not_executed 承载，
 *        验收结论分立为 missing/cancelled——开发期要分得出「我们还没做」
 *        和「游戏本来就取消了这一回合」）。
 *    12.5 SOURCE_CHECK 事件链（指令处理器之后、结算之前；函数体在
 *        event/source-check.js，#45——源→参数换算、绝顶、刻印、结算展示）
 *    13. 指令执行后（仅返回非 0 的回合，见 12 的取消语义）：
 *        PREVCOM = SELECTCOM（引擎不自动推进 PREVCOM，由本循环赋值；高级
 *        COM 回填 SELECTCOM 后亦须保留该号——SOURCE_CHECK 跑了才推，取消
 *        回合不推）→ era.nextTurnInTrain()（结算：delta→palam、nowex→ex、
 *        deltabase→base 并清 source/delta/nowex；#45 起 SOURCE_CHECK 对
 *        palam/base 当场结算、delta/deltabase 清零，本步对已结算行为成为
 *        无操作——防双重累加的职责划分见 source-check.js 文件头）→
 *        EVENTCOMEND 事件链
 *    14. 回到 4
 *
 *    步骤 10-13 抽成 execute_command_round（#214）：正常输入路径与指令
 *    序列执行走同一条链。自动连播（run_calltrain）**不含 SHOW_STATUS/
 *    SHOW_USERCOM**（那是玩家交互步骤），也不重判可执行性——序列由调用
 *    方预验证（每条探测时 PREVCOM = 前一条）。SELECTCOM 的序列数组不进
 *    表：全库唯一写点就是调用方自己，无引擎外读者，序列直接传参（值不
 *    进存档，run_calltrain 是瞬时同步过程，无跨存档语义）。
 *
 *   非指令输入（含 999）→ USERCOM 事件链（999 = 调教结束 → 转 AFTERTRAIN
 *   状态，page/page-usercom.js）；链内转场的暂存目标作为本状态处理器的
 *   返回值交给主循环
 *
 * STATE.AFTERTRAIN 处理器：EVENTEND 事件链（函数体在 event/event-end.js，
 * 尾部转 TURNEND 状态）→ era.endTrain()（gotjewel 结算进 jewel、删调教域
 * 表；游戏侧 JUEL_CHECK 结算与引擎侧 endTrain 的 gotjuel→juel 不得双重
 * 累加——职责划分见 juel-check.js，#47 定案）。
 */

/** `実行判定过滤器` 开关位（FLAG:25 位 5，见 page-config.js） */
const EXEC_FILTER_BIT = 5;
/** AM `TFLAG:実行値BOUNS = 1000` 的那个 1000（`TRAIN/USERCOM.ERB:114`） */
const EXEC_BONUS = 1000;

const era = require('#/era-electron');
const { emit } = require('#/system/event/registry');
const {
  COM_MISSING,
  com_able_family,
  com_family,
  DECLARED_TRAIN_IDS,
} = require('#/system/train/com-family');
const { set_exec_bonus } = require('#/system/train/com-order-com');
// 【2026-10-22 A1 批 1】执行前的补充实行值门（AM 有门、本作原先没接的那批）
const {
  extra_exec_gate_ok,
  extra_exec_gate_pass,
} = require('#/system/train/exec-value-extra');
// 【0.5.0 需求 4 补丁 2026-10-25】函数体内判定段的静默探测（未达实行值的行动不显示）
const exec_gate = require('#/system/train/exec-gate');
// 【悬赏 2026-10-24 P1】成功回合的上报（调教计数 / 指令套集 / 助手同场）
// 【实绩 2026-10-24 P2】图鉴/计数上报
const { codex_report_cmd } = require('#/system/achievement-bus');
const { quest_report, quest_report_cmd } = require('#/system/quest-bus');
// 【#801】不可行指令的理由（灰按钮 / 最近栏点击 → 系统提示行）
const { explain_command_text } = require('#/system/train/com-explain');
// 【#801】最近执行栏（按钮 200-202）与一次性系统提示的瞬时状态
const {
  recent_at,
  recent_index,
  record_recent,
  reset_train_ui,
  set_hint,
} = require('#/system/train/train-ui-state');
// 【#802】文本着色：打印层拦截（幂等；注入未完成时安全地不装）
const { install: install_text_style, reset_styles, with_style } = require('#/utils/text-style');
const { is_bound, restraint_blocks, hands_blocked, legs_blocked } = require('#/system/train/restraint');
// 【⑦ DEF-7-06】野外PLAY 的禁行门（AM 五段黑名单；移植侧原先 `no_outdoor()`
//   只在 3 处被调、各族的 scene_blocked 集合都不含 54）
const { outdoor_blocked } = require('#/system/train/play-limit');
// 【操作者决策⑤】训练过滤器的覆盖面补齐（AM `FUNCTION_COM.ERB:3788-3839` 的 genre 表
//   并进本作 `FLAG:25` 的 6 档；「按魔王口径补进去」——保留档位与标签，补覆盖面）
const { genre_filter_blocks } = require('#/system/train/filter-genre');
// 【操作者 2026-10-16 修订决策②】3P 部位互斥（AM `COMABLE_DEF.ERB:419-561` 的
//   `FORBIDCOM` 门的本作等价物；映射与判定在 com-assistant.js）
const { site_conflict } = require('#/system/train/com-assistant');
// 【操作者 2026-10-16 修订决策②】体位互斥（AM `COMABLE_DEF.ERB:78-89` 的四组）
const { position_blocks, set_group: set_position_group, clear_pulled_out } = require('#/system/train/position-state');
const { game } = require('#/facade/game');
// 【0.8.6 修复】失神回数（899）按角色落 cflag 分槽；调教开场需复位（见 run_train）
const passout_state = require('#/system/train/passout-state');
const { log_caught_error } = require('#/utils/safe-catch');

/** 取位（与 page-config.js:29 同式，本文件原本没有） */
function getbit(v, n) {
  return ((v | 0) >> n) & 1;
}
const { com_id } = require('#/system/train/com-index');
const era_flag = require('#/era-utils/era-flag');
// 【操作者决策⑥】AM `TRAIN/AFTERTRA.ERB:474-504`「使い込まれ素質の自動取得」
const { well_used_talents } = require('#/system/train/well-used-talents');
// 收尾协议真身（官方 0.1.5 起从本文件搬出，修 #782：除名必须排在 endTrain 之后）
const { run_aftertrain: run_aftertrain_impl } = require('#/system/train/train-end');
// 局部快感（SOURCE:18）的写入端补齐（原作与本作都只写了读出）
const { apply_oral_local_source } = require('#/system/train/source-oral');

/**
 * 探测可执行性检查族，得出本回合可执行的指令编号（升序）。
 *
 * 条件：返回 0 = 不可执行；空间内未实现 → 1（可执行）。遍历域 =
 * **可直选空间**（Train.csv 的 101 个号，只走非空指令名）——分发空间
 * 的另外 20 个高级 COM 不可直选，不进扫描（#213）。
 *
 * @returns {Promise<number[]>} 可执行指令的编号列表（L_I 侧）
 */
/**
 * 加成扫描的强制开关（0.5.0 需求 4）：
 *   null  = 按玩家开关（FLAG:25 位 6，既有行为）
 *   true  = 强制跑加成扫描（算「只差实行值」的集合）
 *   false = 强制不跑（算「严格可执行」的集合）
 * 只由 `scan_near_miss()` 临时改写，用完在 finally 里复位。
 */
let bonus_mode = null;

/**
 * 【2026-10-25 修】上一次扫描里「只靠 +1000 加成才进 `usable`」的指令号。
 *
 * 开关「显示实行值不足的指令」（FLAG:25 位 5，AM 実行判定過濾器）打开时，
 * 加成二次判定会把**其实还做不了**的指令塞进 `usable` ——菜单于是把它们当
 * 正常按钮画出来，还可能在求差时被染成亮绿（操作者报的「其实干不了的指令
 * 会置绿」）。渲染层用这个集合把它们仍按「不可用」处置：置灰、不参与亮绿。
 * 输入侧不变（仍走 `usable`，点下去打明细，维持既有交互）。
 */
let scanned_bonus = new Set();

/** @returns {Set<number>} 上一次扫描的「只靠加成进表」集合（副本） */
function bonus_only_ids() {
  return new Set(scanned_bonus);
}

async function scan_usable_commands() {
  const usable = [];
  const failed = [];
  const bonus_added = [];
  const cid = era_flag.target;
  // 拘束体位的**体位黑名单**（AM `COMABLE_DEF.ERB:286-338` 的 7 张）：
  // 被绑成某种姿势时，相应体位指令不可选。AM 是在每个 `@COM_ABLE` 里经
  // `COMABLE_DEF` 判的；移植侧各 able 是各族分散的，故收在**菜单扫描**这一处
  // （与下面的「実行判定过滤器」同一层，对应 AM `TRAIN/USERCOM.ERB` 的扫描循环）。
  const bound = is_bound(cid);
  const hard_blocked = new Set();
  for (const id of DECLARED_TRAIN_IDS) {
    // 【P0 热修 2026-10-17】两道门，专治「菜单里出现空白按钮、点了脚本错误卡死」：
    //   ① `com_family` 没有实现 —— 点下去必落空（`call` 的 whenMissing 各调用点语义
    //      不同，有的直接拿到 undefined 往下算 ⇒ 崩）。
    //   ② **静态名表 `traincommandname` 里没有这个号** —— 菜单按钮的文字来自
    //      `read_train_name` 的三级回落，全都取不到时回落成「全角空格」⇒ 玩家看到
    //      的就是**空白按钮**。没有静态名的号本来就不是给玩家直选的（120/121 这类
    //      升格专用号只有台词、没有指令名）。
    //   文档 §七十四 早就写着「高级 COM 不可直选、菜单扫描到不了」——这里是补实现。
    if (!com_family.has(id)) {
      continue;
    }
    // ② 已经在 `draw_builtin_comlist` / `show_commenu` 的渲染层过滤了「没有静态名
    //    就不画」（那道判据才是症状源头）；这里不再用 `traincommandname` 判——该数据
    //    路径在部分状态下取不到值，放在扫描层会误挡。
    if (bound && restraint_blocks(id, cid)) {
      hard_blocked.add(id);
      failed.push(id);
      continue;
    }
    // 【操作者 2026-10-16 修订决策②】体位互斥（AM `COMABLE_DEF.ERB:78-89` 的四组）。
    //   正插在某个体位里时，特定的几组体位指令不可选（**部分互斥**，不是任意换位都禁）——
    //   AM 的本意是「换位要先拆」，本作没有「抜く」指令，故玩家需经一个不被挡的组走两步。
    //   与拘束黑名单同样收在菜单扫描这一处，且**同样不参与第二遍实行值加成**
    //   （体位不合不是「值不够」，加 1000 也不该放行）。
    if (position_blocks(id, cid)) {
      hard_blocked.add(id);
      failed.push(id);
      continue;
    }
    // 【操作者 2026-10-16 修订决策②】3P 部位互斥：这条指令要占的「洞口」若正被
    //   另一位参与者占着（且不是自己原来那位）⇒ 物理上不成立，直接拒
    //   （AM `COMABLE_DEF.ERB:419-561` 的 `FORBIDCOM` 门；本作按三洞口模型等价实现）。
    //   同样进 hard_blocked、同样不参与第二遍实行值加成。
    if (site_conflict(id)) {
      hard_blocked.add(id);
      failed.push(id);
      continue;
    }
    // 【操作者决策⑤】训练过滤器（`FLAG:25`）的覆盖面补齐：AM 的 genre 表
    //   （Ｖ調教/Ａ調教/尿道調教/逆挿入/道具調教/ハード調教）并进本作 6 档后，
    //   **本作原有按族 able 没盖到的那些号**在这里补齐。命中即硬挡，
    //   同样**不参与第二遍实行值加成**（被过滤器挡不是「值不够」）。
    if (genre_filter_blocks(id)) {
      hard_blocked.add(id);
      failed.push(id);
      continue;
    }
    // 【⑦ DEF-5-04/05】AM `COMABLE_DEF.ERB:275` 的「**对象的手不能用则拒**」
    //   （`COND("指の使用")` ← `GETBIT(TEQUIP:拘束, 20)`，判的是 TARGET 侧）。
    //   移植侧 `limb_state(cid).can_use_hands` 早就算好了却**零消费者** ⇒
    //   被绑住时其实什么都不屏蔽。这里接上：名单见 `restraint.js` 的
    //   `HAND_BLOCKED_COMMANDS`（AM 的可达名单按名字逐条对到本作，7 个）。
    //   同样硬挡、不参与第二遍实行值加成。
    if (hands_blocked(id, cid)) {
      hard_blocked.add(id);
      failed.push(id);
      continue;
    }
    // 【⑦ DEF-5-08】AM `COND("脚の使用")` 的对应门（拉米亚已无对应种族，只剩拘束 bit21）。
    //   名单见 `restraint.js` 的 `LEG_BLOCKED_COMMANDS`（155/156/157 Ａ系逆性交 +
    //   158/159 推倒系）—— 这 5 条原先**完全不读**拘束/腿状态，
    //   足吊/床/Ｍ字開脚 时 AM 挡、移植侧放行（验证者订正过的真实缺失面）。
    if (legs_blocked(id, cid)) {
      hard_blocked.add(id);
      failed.push(id);
      continue;
    }
    // 【⑦ DEF-7-06】野外PLAY 的禁行门：AM 那张五段拒行黑名单
    //   （道具/ＳＭ族、奉仕与触手、逆性交、硬核与尿道、拳交系、PLAY 舞台类）
    //   在移植侧**只在 3 处被调**，各族的 `scene_blocked` 集合都不含 54 ⇒
    //   野外PLAY 里约 40 条指令原本全部可执行。这里集中补上。
    if (outdoor_blocked(id, cid)) {
      hard_blocked.add(id);
      failed.push(id);
      continue;
    }
    const able = await com_able_family.call(id, { whenMissing: 1 });
    if (able === 0) {
      failed.push(id);
      continue;
    }
    // 【0.5.0 需求 4 补丁 2026-10-25】实行值门不只在 able 里：
    //   ① `exec-value-extra.js` 的 EXTRA_EXEC_GATES（2026-10-23/24 从 able 挪到
    //      「执行前统一判定」的那批）；
    //   ② 指令函数体内的判定段（`service_order` / `check_reverse_sex` /
    //      `push_judge_tail` / `order122…135` / `am_gate_ok`）。
    //   两者原先都不参与扫描 ⇒ 未达线的行动照旧画在菜单里，点下去才打明细并取消
    //   （操作者报的「未达实行值的行动不显示没实现」就是这个）。这里补两道静默判定。
    //   归入 failed、**不进 hard_blocked**：第二遍加成扫描仍能把它们放回来，
    //   `scan_near_miss` 的差集因此正好是「差一点」的那批（[909] 显示进阶）。
    if (!(await extra_exec_gate_pass(id))) {
      failed.push(id);
      continue;
    }
    if (exec_gate.has_probe(id)) {
      const gate = await exec_gate.probe(id);
      if (gate && !gate.pass) {
        failed.push(id);
        continue;
      }
    }
    usable.push(id);
  }
  // 被体位黑名单挡掉的不参与「実行判定过滤器」的第二遍 —— 那是给**实行值不足**
  // 留的出口，体位不合不是「值不够」，加 1000 也不该放行。
  // —— AM `実行判定过滤器` 的二次判定（`TRAIN/USERCOM.ERB:110-124`）——
  // 第一次判为不可执行的，若开关开着，就置 `TFLAG:実行値BOUNS = 1000` 再判一次：
  // 「只被实行值门挡住」的指令因而仍会显示。加成扫完必须清零。
  if (failed.length && bonus_mode !== false && (bonus_mode === true || getbit(game.train.指令过滤, EXEC_FILTER_BIT))) {
    set_exec_bonus(EXEC_BONUS);
    try {
      for (const id of failed) {
        if (hard_blocked.has(id)) continue;
        const able = await com_able_family.call(id, { whenMissing: 1 });
        if (able === 0) continue;
        // 【0.5.0 需求 4 补丁】加成扫同样要过两道实行值门——否则「只差实行值」
        //   的那批永远进不了加成一档集，[909] 的差集会漏掉它们。
        if (!(await extra_exec_gate_pass(id))) continue;
        if (exec_gate.has_probe(id)) {
          const gate = await exec_gate.probe(id);
          if (gate && !gate.pass) continue;
        }
        usable.push(id);
        bonus_added.push(id); // 只靠加成进表 ⇒ 渲染层仍按不可用处理
      }
    } finally {
      set_exec_bonus(0);
    }
  }
  scanned_bonus = new Set(bonus_added);
  usable.sort((a, b) => a - b);
  return usable;
}

/**
 * 全部入列角色的 NOWEX 清零（循环步骤 10）。
 * 枚举经引擎寻址的 'exkeys'（Exp 名字表的全部序号），NOWEX 与 EX 同构。
 */
function clear_nowex_all() {
  const ex_keys = era.get('exkeys') || [];
  for (const cid of era.getCharactersInTrain()) {
    for (const key of ex_keys) {
      era.set(`nowex:${cid}:${key}`, 0);
    }
  }
}

/**
 * 执行一个调教回合（循环步骤 10-13，#214 抽出）：正常输入路径与指令
 * 序列执行共用。**不含**输入检查与 SELECTCOM 设定（调用方先置 selectcom）。
 *
 * @param {number} result SELECTCOM（Train.csv 编号 L_I）
 * @returns {Promise<{missing: boolean, cancelled?: boolean, pending?: string}>}
 *   missing = 指令未实现（「重新要求输入」语义，调用方丢弃本回合；
 *   债务信号，族票实现齐后消失）；
 *   cancelled = 指令返回 0（回合取消：副作用保留但不结算，调用方回
 *   循环头重绘——与 missing 对调用方表现相同，但性质不同：cancelled 是游戏的
 *   正确行为，永远存在。两者必须分立：测试断言与问题归因都
 *   靠这个区分「我们还没做」与「游戏本来就取消了这一回合」）；
 *   pending = 链内暂存的转场目标（转场优先，调用方须立即上抛）
 */
async function execute_command_round(result) {
  // 10. 全角色 NOWEX 清零
  clear_nowex_all();
  // 11. EVENTCOM 事件链（函数体在 event/event-com.js）
  const com_pending = await emit('EVENTCOM');
  if (com_pending !== undefined) {
    return { missing: false, pending: com_pending };
  }
  // 12. 对应指令处理器；未实现 → 重新要求输入（见文件头）；返回 0 →
  // 回合取消（不结算、不进 EVENTCOMEND、PREVCOM 不推——文件头第 12 步的
  // 取消语义，子菜单指令全出口返回 0）
  //
  // 【2026-10-22 A1 批 1】AM 有 `@COM_ORDER_COM###` 门、本作原先没接的那批，
  //   在执行前统一判一次（与 com24/25 逆强奸同一时机：点下去先算实行值）。
  //   表在 system/train/exec-value-extra.js。
  if (!(await extra_exec_gate_ok(result))) {
    return { missing: false, cancelled: true };
  }
  const _ck_mod = require('#/system/train/continuous-kiss');
  _ck_mod.on_before_command(result);
  const _ue_mod = require('#/system/train/equip-unequip-state');
  _ue_mod.clear_equip_unequip();
  clear_pulled_out();
  const _ue_cid = era_flag.target;
  const _ue_prev = _ue_mod.is_equip_tool(result) ? (era.get(`tequip:${_ue_cid}:${result}`) || 0) : 0;
  const _prev_play_room =
    (era.get(`tequip:${_ue_cid}:55`) ? 4 : 0) |
    (era.get(`tequip:${_ue_cid}:58`) ? 2 : 0) |
    (era.get(`tequip:${_ue_cid}:54`) ? 1 : 0);
  const com_result = await com_family.call(result, {
    whenMissing: COM_MISSING,
  });
  const _next_play_room =
    (era.get(`tequip:${_ue_cid}:55`) ? 4 : 0) |
    (era.get(`tequip:${_ue_cid}:58`) ? 2 : 0) |
    (era.get(`tequip:${_ue_cid}:54`) ? 1 : 0);
  if (_next_play_room !== _prev_play_room) {
    try {
      const {
        resolve_training_scene,
        set_scene,
      } = require('#/page/components/scene-background');
      set_scene(resolve_training_scene(_ue_cid));
    } catch (err) {
      log_caught_error('system/train/train-loop:sync_play_scene', err);
    }
  }
  if (com_result && com_result !== COM_MISSING && _ue_prev > 0 && (era.get(`tequip:${_ue_cid}:${result}`) || 0) === 0) {
    _ue_mod.set_equip_unequip(_ue_cid, result, _ue_prev);
  }
  if (com_result === COM_MISSING) {
    return { missing: true };
  }
  if (com_result === 0) {
    return { missing: false, cancelled: true };
  }
  _ck_mod.on_after_command(era_flag.selectcom || result);
  // 【操作者 2026-10-16 修订决策②】体位互斥的状态记录：本回合成功执行的这条若是
  //   四组体位之一，就把「当前插在哪一组」记下来（AM `TEQUIP:体位` 的语义，
  //   见 `system/train/position-state.js`）。取消回合在上面已返回，此处只记成功回合。
  set_position_group(era_flag.selectcom || result);
  // 【0.5.0 需求 6】引导主线的「做过一次调教」作业：只记成功结算的回合
  //（取消/未实现在上面已 return，不会误记）
  try {
    require('#/system/guide-main').note(require('#/system/guide-main').BIT.TRAIN);
  } catch (_) {
    /* 增益层 */
    log_caught_error('system/train/train-loop:execute_command_round', _);
  }
  // 【#801 需求②】记进「最近执行的指令」栏（最多 3 条、按指令去重）。
  //   记**成功结算的回合**：取消回合（返回 0）在上面已 return，不记。
  //   用 `era_flag.selectcom` 而不是形参 `result` —— 高级 COM 可能在本回合
  //   回填 SELECTCOM（与下面 PREVCOM 的取法同源）。
  //   **只记「可直选空间」里的号**：高级 COM（67/69/70/84/111/120-134/208）
  //   不在 `DECLARED_TRAIN_IDS`、没有 L_IDX，最近栏点了也执行不了
  //   （`usable` 里永远没有它），记进去只会挤掉真正想重刷的那一条。
  if (DECLARED_TRAIN_IDS.includes(era_flag.selectcom)) {
    record_recent(era_flag.selectcom);
  }
  // 【2026-10-22 操作者口径 C，方案 1：拉长曲线】
  //   每成功执行一条指令：CFLAG:0:22（调教者的经验）+1；
  //   技巧 = max(现有, 1 + floor(经验 / 40))，上限 10（与商店 TECHNIQUE_MAX 同档）。
  //   ⇒ 新档技巧 1（event-first.js 的 A 方案）；40 条指令到 Lv2、120 条到 Lv4、
  //     200 条到 Lv6、400 条到 Lv10。
  //   阈值取 40（原 20）是因为技巧是 `source-check.js:523-527` 的**全局快感乘区**
  //   （0.5→2.0）：20 条/级时中盘就到 Lv5（×2.0），一天能把人调满；
  //   40 条/级把 Lv5 推到约 160 条指令，节奏回到「原版略快」。
  //   写在这里是因为它是**所有指令共用的收口**（被取消/未实现的回合在上面已返回）。
  {
    const player = era_flag.player;
    era.add(`cflag:${player}:22`, 1);
    const skill_exp = era.get(`cflag:${player}:22`) || 0;
    const skill_from_exp = Math.min(10, 1 + Math.floor(skill_exp / 40));
    if ((era.get(`abl:${player}:12`) || 0) < skill_from_exp) {
      era.set(`abl:${player}:12`, skill_from_exp);
    }
  }
  // 【悬赏 2026-10-24 P1】成功回合三连报：计数题（调教 N 次）、套集题
  //   （前戏三件套/水晶球/3P/触手系）、助手同场题。取消/未实现的回合在
  //   上面已返回，到这里的都是成功回合。
  await quest_report('train_round');
  await quest_report_cmd(era_flag.selectcom);
  if (result !== era_flag.selectcom) {
    await quest_report_cmd(result);
  }
  codex_report_cmd(era_flag.selectcom); // 【实绩】指令图鉴
  if (result !== era_flag.selectcom) {
    codex_report_cmd(result);
  }
  if (era_flag.assiplay) {
    await quest_report('assist_train');
  }
  // 12.4 局部快感（SOURCE:18 → PALAM:15）的写入端。原作与本作都只写了**读出**
  //   （source-check.js:928 add_up(15, src(18))）、没人写 source 18 ⇒ 量表恒 0。
  //   这里按「她用口伺候」的指令补值（表见 system/train/source-oral.js 文件头）。
  //   必须排在 SOURCE_CHECK 之前 —— 结算器要读到本回合刚加的源值。
  apply_oral_local_source(era_flag.target, result);
  // 12.5 SOURCE_CHECK 事件链（指令处理器之后、结算之前；函数体在
  // event/source-check.js，#45）。源 → delta/palam 的换算、绝顶、刻印、
  // 结算展示都在链上；未注册时静默通过（空链语义）
  const source_pending = await emit('SOURCE_CHECK');
  if (source_pending !== undefined) {
    return { missing: false, pending: source_pending };
  }
  // 【2026-10-25 助手系统】回合收尾（AM `EVENT_ASSI_AUTO "お掃除"`）：
  // 助手经验 + 清洁。只对成功回合记（取消/未实现在上面已返回）。
  try {
    await require('#/system/train/assi-job').round_jobs();
    // 【2026-10-25 拍板 ①B】对象交代后，旁观的旧对象每回合被动涨欲情/恥情
    require('#/system/train/target-swap').round_tick();
  } catch (_) {
    /* 增益层 */
    log_caught_error('system/train/train-loop:execute_command_round', _);
  }
  // 回合末尿意轴自然蓄积（挪至成功执行指令之后，第 1 回合开场前不白涨；
  // 刚排空的当回合不立刻回涨：调教者执行 149 / 目标执行 85 或本回合刚失禁时跳过）
  {
    const done_com = era_flag.selectcom;
    const { calc_target_urine_gain } = require('#/system/train/urine-state');
    const seen = new Set();
    // 静默退场者仍在引擎训练表内，只保留退场前的数值。
    const resting = require('#/system/train/target-swap').silent_bystander_cid();
    for (const cid of [era_flag.player, ...era.getCharactersInTrain()]) {
      if (resting > 0 && cid === resting) continue;
      if (seen.has(cid)) continue;
      seen.add(cid);
      const u_max = era.get(`maxbase:${cid}:11`) || 0;
      if (u_max <= 0) continue;
      if (cid === era_flag.player && done_com === 149) continue;
      if (cid === era_flag.target && done_com === 85) continue;
      if (cid === era_flag.target && (era.get('tflag:9387') || 0) > 0) continue;
      if (cid === era_flag.target && done_com === 146 && era.get(`tequip:${cid}:146`)) continue;
      const u_cur = era.get(`base:${cid}:11`) || 0;
      const has_diuretic = Boolean(era.get(`tequip:${cid}:22`));
      const u_gain =
        cid === era_flag.player
          ? has_diuretic
            ? 2000
            : 600
          : calc_target_urine_gain(cid, done_com);
      era.set(`base:${cid}:11`, Math.min(u_max, u_cur + u_gain));
    }
  }
  // 13. PREVCOM = SELECTCOM（高级 COM 可能在本回合回填 SELECTCOM，不能
  // 误存调用前的 result）→ 结算 → EVENTCOMEND（取消回合已在 12 处返回，
  // 到不了这里）
  era_flag.prevcom = era_flag.selectcom;
  for (const cid of era.getCharactersInTrain()) {
    for (const k of [0, 1, 2, 3, 4, 5, 6, 7, 8, 13, 17]) {
      if (!Number.isFinite(era.get(`ex:${cid}:${k}`))) {
        era.set(`ex:${cid}:${k}`, 0);
      }
    }
  }
  // 对齐 AM SETFLAG_EVENT.ERB:2192：单回合尿道探针（tequip:147）在回合末清零，并重置卸除瞬态
  for (const cid of era.getCharactersInTrain()) {
    if (era.get(`tequip:${cid}:147`)) era.set(`tequip:${cid}:147`, 0);
  }
  require('#/system/train/urethra-state').clear_urethra_unequip();
  require('#/system/train/equip-unequip-state').clear_equip_unequip();
  clear_pulled_out();
  era.nextTurnInTrain();
  const comend_pending = await emit('EVENTCOMEND');
  if (comend_pending !== undefined) {
    return { missing: false, pending: comend_pending };
  }
  return { missing: false };
}

/**
 * STATE.TRAIN 处理器：初始化 → EVENTTRAIN → 回合循环。
 * 以链内暂存的转场目标（或上抛的 BeginSignal，如 USERCOM 之外的直发）
 * 离开，正常情况下不返回到调用方以下——返回值即下一状态，交主循环。
 *
 * @returns {Promise<string>} 下一游戏状态（STATE 枚举取值）
 */
async function run_train() {
  // —— 调教开始初始化（顺序见文件头）——
  era_flag.assiplay = 0; // ASSIPLAY:0 = 0
  era_flag.prevcom = -1; // PREVCOM:0 = -1
  era_flag.nextcom = -1; // NEXTCOM:0 = -1
  // 【#801】瞬时 UI 状态：最近执行栏与系统提示都只活一场调教（见
  //   system/train/train-ui-state.js 文件头）——开局清空
  reset_train_ui();
  // 【#802】文本着色：打印层拦截只装一次（幂等）。放在这里是因为注入早已
  //   完成（游戏已跑起来），本模块的 install 要求 era.print._s 存在。
  install_text_style();
  // TSTR:90（前回指令名）清空：ere 的 tstr 是持久普通表（yml/TStr.yml，
  // #212 探针定论——beginTrain/endTrain 的调教期表清单里没有 tstr），
  // 引擎不替调用方清它，此处手动清
  era.set('tstr:90', '');
  // 清理上一局/旧存档可能残留的未闭合调教表，确保本场 beginTrain 从干净状态建表
  if (
    typeof era.getCharactersInTrain === 'function' &&
    era.getCharactersInTrain().length > 0
  ) {
    try {
      era.endTrain();
    } catch (_) {}
  }
  // 建表 + 全部已加入角色入列（无隐式全角色入列，须显式展开；不重复
  // 初始化已入列角色——引擎语义，多次 beginTrain 不重置）
  era.beginTrain(...era.getAddedCharacters());

  // 【已知差异的补偿，#45】引擎在 beginTrain 只把 STAIN 清 0，不置初始值
  // （#44 遗留）。首个消费者是指令的污垢移动（com0 的 V/B 口），在此补齐：
  // 口/手 0、Ｐ 2、Ｖ 1、Ａ 8
  era.set('tflag:189', 0);
  era.set('tflag:9387', 0);
  era.set('tflag:9388', 0);
  era.set('tflag:9389', 0);
  require('#/system/train/passout').reset_passout_context();
  // 调教者（0）+ 场上角色：尿意轴要对玩家也初始化（`able149` 读的是 player）。
  for (const cid of [era_flag.player, ...era.getCharactersInTrain()]) {
    era.set(`stain:${cid}:2`, 2);
    era.set(`stain:${cid}:3`, 1);
    era.set(`stain:${cid}:4`, 8);
    // 【0.8.6 修复】失神回数按角色落 `cflag:<cid>:899`（passout-state.js），
    //   cflag 跨存档持久；而 AM 的 TFLAG:899 由引擎 `endTrain` 删表 / `beginTrain`
    //   建表清零 ⇒ 每场调教开场必为 0。这里补同样的开场复位，否则上一场若在
    //   失神回数=1 时结束，本场既不再累加（add 条件要 >=2 的相位）也不满足恢复
    //   判定 ⇒ 该角色永久「失神中」（0.8.5 真机：露露姆 cflag:37:899 卡死）。
    passout_state.set(0, cid);
    era.set(`cflag:${cid}:1894`, 0);
    era.set(`cflag:${cid}:1895`, 0);
    era.set(`cflag:${cid}:1896`, 0);
    // 尿意轴（maxbase:11 = 10000）：每场开场重置到门槛以下，真正落实「需有尿意」门槛
    //   调教者开场 2000（回合末 +600，约 5 回合达 5000 门；自服利尿剂当场 +5000）；
    //   对象开场 1000（漏尿癖 3000；回合末 +300，利尿剂当场 +5000 且回合末 +1500）。
    era.set(`maxbase:${cid}:11`, era.get(`maxbase:${cid}:11`) || 10000);
    const init_urine =
      cid === era_flag.player
        ? 2000
        : era.get(`talent:${cid}:57`)
          ? 3000
          : 1000;
    era.set(`base:${cid}:11`, init_urine);
    for (const k of [0, 1, 2, 3, 4, 5, 6, 7, 13, 17]) {
      era.set(`ex:${cid}:${k}`, 0);
      era.set(`nowex:${cid}:${k}`, 0);
    }
  }

  // EVENTTRAIN 事件链（函数体在 event/event-train.js；包入 narrative 上下文使开场白地文与口上双色生效）
  const init_pending = await with_style('narrative', () => emit('EVENTTRAIN'));
  if (init_pending !== undefined) {
    return init_pending;
  }

  // —— 回合循环 ——
  for (;;) {
    // 4. SHOW_STATUS（函数体在 page/page-train.js）
    const status_pending = await emit('SHOW_STATUS');
    if (status_pending !== undefined) {
      return status_pending;
    }

    // 5. 探测可执行性：可执行指令表（喂输入检查与 SHOW_USERCOM 的指令
    // 按钮渲染——按钮随首条指令票 #45 挂载）
    const usable = await scan_usable_commands();

    // 【2026-10-25 被推倒模式（§5.1）】进入 158/159 后跳过 SHOW_USERCOM，
    //   每回合由她自动抽一条主动指令执行，回合尾走 after_turn（三按钮或 917 连播）。
    {
      const push = require('#/system/train/pushdown-mode');
      if (push.active()) {
        try {
          require('#/utils/train-ui-payload').emit_train_pushdown_watermark();
        } catch (err) {
          log_caught_error('system/train/train-loop:pushdown_watermark', err);
        }
        if (!push.has_usable(usable)) {
          await push.end('no_usable');
          continue;
        }
        await push.narrate();
        const chosen = push.pick(usable);
        if (chosen < 0) {
          await push.end('no_usable');
          continue;
        }
        era_flag.selectcom = chosen;
        const round = await execute_command_round(chosen);
        if (round.pending !== undefined) {
          return round.pending;
        }
        if (round.missing || round.cancelled) {
          await push.end('cancelled');
          continue;
        }
        await push.after_turn();
        continue;
      }
    }

    // 6. SHOW_USERCOM（函数体在 page/page-usercom.js，含 [999] 调教结束；
    // 可执行指令表透传给按钮渲染）
    const usercom_draw = await emit('SHOW_USERCOM', usable);
    if (usercom_draw !== undefined) {
      return usercom_draw;
    }

    // 7. UP/DOWN/LOSEBASE/CUP/CDOWN 初始化：对应表已在上一回合末
    // nextTurnInTrain 结算清零（文件头第 7 步说明），无独立动作

    // 8. 等待输入。玩家输入的是**紧凑序号 L_IDX**（指令按钮上印的数，
    // #211 实证：按 89 跑出 COM110）——先过映射层转回 Train.csv 编号
    const idx = await era.input();
    const result = com_id(idx);

    if (result !== undefined && usable.includes(result)) {
      // 9. 输入检查通过 → SELECTCOM = L_I（紧凑序号经 com-index 映射；
      // 空间外编号（999 出口、子菜单号、乱数）在映射处得 undefined，
      // 转 USERCOM——「输入检查失败 → USERCOM」的对应语义）
      era_flag.selectcom = result;
      // 10-13. 共用回合段（run_calltrain 同链，#214）
      const round = await execute_command_round(result);
      if (round.missing || round.cancelled) {
        continue;
      }
      if (round.pending !== undefined) {
        return round.pending;
      }
      // 14. 回到 SHOW_STATUS
      continue;
    }

    // 【#801 需求②】最近执行栏（按钮 200/201/202）：翻译回指令号，走与网格
    //   点击**完全相同**的回合链（`execute_command_round`，含连打衰减）。
    //   用本回合的 `usable` 判可执行（那是本轮扫描的权威结论；第二遍实行值
    //   加成也已经在扫描层结算过）——不可行时把理由挂到下一屏的系统提示行，
    //   与灰按钮同一句话（`explain_command_text`）。
    const recent_slot = recent_index(idx);
    if (recent_slot >= 0) {
      const direct = recent_at(recent_slot);
      if (direct === undefined) {
        continue; // 空槽（正常不会发生：只画有内容的格）
      }
      if (usable.includes(direct)) {
        era_flag.selectcom = direct;
        const round = await execute_command_round(direct);
        if (round.missing || round.cancelled) {
          continue;
        }
        if (round.pending !== undefined) {
          return round.pending;
        }
        continue;
      }
      const blocked = await explain_command_text(direct);
      if (blocked !== null) {
        set_hint(blocked);
      }
      continue;
    }

    // 非指令输入（映射得 undefined）→ USERCOM（999 = 调教结束，函数体在
    // page/page-usercom.js；USERCOM 收到的是玩家的原始输入）
    const usercom_pending = await emit('USERCOM', idx);
    if (usercom_pending !== undefined) {
      return usercom_pending;
    }
    // USERCOM 的返回 0：忽略返回值、重绘回合画面（回循环头）
  }
}

/**
 * STATE.AFTERTRAIN 处理器：EVENTEND 事件链（尾部转 TURNEND 状态，函数体
 * 在 event/event-end.js）→ era.endTrain()（gotjewel 结算 + 删调教域表）。
 *
 * endTrain 放在链后：EVENTEND 体内的 JUEL_CHECK 要读 palam/gotjuel，表先
 * 于结算删除会静默丢失（引擎三段寻址检查：角色子表不在即丢弃）。
 *
 * @returns {Promise<string>} 下一游戏状态（EVENTEND 链的暂存转场目标）
 */
async function run_aftertrain() {
  // 【#802】离开调教前清一次文本着色上下文：调教外的界面（日常/商店）不属于
  //   本轮着色范围，不该继承最后一段口上的颜色。
  reset_styles();
  // 【官方 0.1.5 / #782 起】收尾协议搬进 ere/system/train/train-end.js：
  //   EVENTEND 链 → well_used_talents()（本作决策⑥，必须在 endTrain 前）→
  //   endTrain() → 冲账死亡登记（除名只能排在引擎收尾之后）。
  // 本函数保留为**转发入口**，main-loop 的 require 与既有探针都不用改。
  return run_aftertrain_impl();
}

/**
 * scan_near_miss：「只被实行值门挡住」的指令（0.5.0 需求 4 的「显示进阶」）。
 *
 * 先强制关掉加成扫一遍得**严格可执行集**，再强制打开扫一遍得**加成一档集**，
 * 差集就是「实行值再加 1000 就能做」的那批。体位互斥 / 拘束 / 野外 / 训练过滤器
 * 这些**硬挡**在两次扫描里都一样被挡，不会混进来——这正是它和「全部指令」
 * （连硬挡一起画成灰）的关键区别。
 *
 * @returns {Promise<number[]>} 升序的指令编号
 */
async function scan_near_miss() {
  try {
    bonus_mode = false;
    const strict = await scan_usable_commands();
    bonus_mode = true;
    const with_bonus = await scan_usable_commands();
    return with_bonus.filter((id) => !strict.includes(id)).sort((a, b) => a - b);
  } finally {
    bonus_mode = null;
  }
}

module.exports = {
  bonus_only_ids,
  execute_command_round,
  run_aftertrain,
  run_train,
  scan_usable_commands,
  scan_near_miss,
};
