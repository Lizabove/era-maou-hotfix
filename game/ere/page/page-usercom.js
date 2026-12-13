/**
 * @file 调教指令菜单：SHOW_USERCOM（绘制）与 USERCOM（输入分发）的处理器
 * （issue #44；指令按钮 #45 挂载、#213 换紧凑序号与升格标签、#214 挂
 * 子菜单按钮组、自定义 COM 菜单与 USERCOM 全分支分发）。
 *
 * == 指令方格的两条渲染路径（#214 起，按 FLAG:5 位 34 分流） ==
 *
 *   - ON（FLAG:5 位 34 = 1）：show_commenu 的自定义菜单——标签先过
 *     get_adv_com 升格（TRAIN_NAME/trainalias 取名，64 合成分支读
 *     TRAINNAME 静态名），编号印 L_IDX 紧凑序号。开局默认即 ON
 *     （开局置 FLAG:5 = 17179934199，位 34 = 1，见 event-first.js；
 *     golden 两份样本的方格样式（升格名）为此态）。设置页的
 *     [18]「显示高级调教指令的名称」（翻转 FLAG:5 位 34）是开关本体，
 *     随设定票。
 *   - OFF：内建样式的指令列表（train 循环步骤 2，system-flow.md）——
 *     TRAINNAME 静态名 + 同样的位次编号（#211：编号按「全部非空
 *     TRAINNAME 条目中的位次」解释），**不升格**（设置页 [18] 的选项
 *     语义反证：内建态不显示高级名，否则该选项无意义），由
 *     draw_builtin_comlist 承载（#45/#213 的既有职责，标签自 #214 起
 *     按内建语义取静态名）。
 *
 * == 清除语义（不移植 CLEAR_TO_POINT） ==
 *
 * 原版位 34 开启时先画一遍内建列表，再由 CLEAR_TO_POINT 清掉刚画的那段、
 * 改画自定义菜单。ere 侧没有「预画内建列表」这一步，两条路径都只画一次
 * 方格——CLEAR_TO_POINT 无可清对象，不移植（内建列表的闪现过程玩家不可见）。
 * 旧方格的去留由每回合 SHOW_STATUS 开头的换屏决定（ADR-0009），本页不清屏。
 *
 * == #801 → 0.5.0 二元化：显示进阶 / 最近执行栏 ==
 *
 *   - **[909]「显示进阶」**（过滤行，FLAG:25 位 6）：开启后**只额外列出「只差实行值」
 *     的那批指令**（`train-loop.js` 的 `scan_near_miss`），标注「（差一点）」。
 *     体位不合、拘束、野外等**硬挡不会列出**——旧的「全部已实现指令都画成灰条」
 *     已被 0.5.0 需求 4 撤掉：干不了的干脆不出现，避免信息墙。
 *     单条的「为什么不行」仍可查：`explain_command_text()` 挂在 `<topic>` 里，
 *     理由与门**同源**（`system/train/com-explain.js` 按 `scan_usable_commands`
 *     的同一顺序复判，`able-reason.js` 的 `deny` 通道采集）。
 *   - **新解锁高亮**：本回合可执行集与上一回求差，差集中的指令按钮画成亮绿
 *     （`FRESH_COMMAND_COLOR`），让「我刚变强，多了一条」看得见。求差带语境键
 *     （target/player/assi/assiplay）：交代助手 [902] / 对换调教 [912] 切过去
 *     再切回来不高亮，新一场调教的第一屏也不高亮（2026-10-25 修，见
 *     `train-ui-state.js` 的 `fresh_since`）。
 *   - **最近执行 3 条**（按钮 200/201/202）：画在指令网格与设置分割线之间。
 *     记录点在 `train-loop.js` 的 `execute_command_round`（成功结算的回合才记），
 *     点击由 `train-loop.js` 的输入检查翻译回指令号并走同一条回合链。
 *     去重/清空语义见 `system/train/train-ui-state.js` 文件头。
 *
 * 指令按钮的编号/标签规则（#45/#213 确立）：编号印 L_IDX（com-index
 * 映射，升格前的位次、与可用性无关）、自定义菜单的标签先过升格。方格与
 * 子菜单按每行 3 列的按钮网格排（原版 PRINTC 的列数，#717 恢复）；正文
 * 不带 [编号] 前缀（PR #30 通则，引擎 showAcc 自动拼）。
 *
 * p_c（#212）：TSTR:90 承载上次的指令名，静态名表优先、
 * 定制名（trainalias）只补空——见 p_c 的三级回落。
 *
 * SHOW_CHARA_INFO 与 STAIN_INFO 已随 #390 换真身。
 * USERCOM 各分支的 RETURN 1/0 均无效果（重绘回合画面是唯一效果），
 * ere 侧 emit 同构（返回值无消费者）。
 * 「上次的调教指令」的淡紫色（0xDDA0DD）不移植（有意偏离：着色）。
 */

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const game_train = require('#/facade/game-train');
const { on } = require('#/system/event/registry');
const { begin, STATE } = require('#/system/flow/begin-signal');
const {
  read_train_name,
  resolve_insert_action_name,
} = require('#/system/train/train-name');
const { com_id, com_index, com_menu_order } = require('#/system/train/com-index');
const { get_adv_com } = require('#/system/train/com-adv');
const {
  com_able_family,
  com_family,
  DECLARED_TRAIN_IDS,
} = require('#/system/train/com-family');
const {
  comseq_register,
  comseq_show,
  comseq_train,
} = require('#/system/train/com-register');
const { explain_command_text } = require('#/system/train/com-explain');
const {
  RECENT_BASE,
  fresh_since,
  recent_ids,
  set_hint,
  take_hint,
} = require('#/system/train/train-ui-state');
const { show_chara_info } = require('#/page/page-chara-info-show');
const { stain_info } = require('#/page/components/stain-info');
const { condom_settings } = require('#/system/train/com-condom');
const { COLORS: TEXT_COLORS, reset_styles } = require('#/utils/text-style');
const { print_button_grid } = require('#/utils/button-grid');
const { command_help, topic_help } = require('#/utils/hover-help');
const {
  ACTIVE_COMMAND_COLOR,
  command_is_active,
  COMMAND_EQUIP,
} = require('#/system/train/active-command-state');
const {
  emit_train_commands_ui,
  resolve_modern_tab,
} = require('#/utils/train-ui-payload');
const { log_caught_error } = require('#/utils/safe-catch');
const { chara_callname } = require('#/utils/callname-utils');

/** MASTER：魔王主角，恒为角色 0（CONTEXT.md） */
const MASTER = 0;

// %TRAINNAME:64%・%TRAINNAME:L_I% 的复合动作分隔（lang-table.js 整串
// 豁免本字面量：・ 是既有指令名的分隔样式，归一成 · 会对不上指令名）
const COMPOUND_SEP = '・';

/**
 * 「显示进阶」（原「打开全部指令」）的开关位（`FLAG:25` 位 6，按钮 **[909]**）。
 *
 * 位 0-4 是五系过滤器、位 5 是「显示实行值不足的指令」（`page-config.js:39-48`
 * 的六项），位 6 之前**没有任何读写者**（全库 grep `flag:25` 只有本文件与
 * `page-config.js`），故取位 6：
 *   - 五系过滤器清位使用 `~mask`，保留位 5/6 等其他偏好；
 *   - 不碰位 5 的二次判定（`train-loop.js` 的 `EXEC_FILTER_BIT`）；
 *   - 随 `FLAG:25` 进存档（玩家的显示偏好跨场保留，符合「设置」的语义）。
 *
 * 【#801】开启后：**所有已实现的指令**都画出来（不看 usable），不可行的
 * 置灰；灰按钮仍可点——点下去打印「不能实行的理由」（见 USERCOM 的
 * `explain_command_text` 分支）。
 */
const SHOW_ALL_BIT = 6;

/** 置灰按钮的颜色（与五系过滤器的「已开启」同色系；仅置灰，不 disabled） */
const BLOCKED_COLOR = '#7F7F7F';

/**
 * **升格 / 插入系行动**的按钮色：爱心粉红。
 *
 * 依据 AM `TRAIN/USERCOM.ERB:144-147`：
 * ```erb
 * ;指令名が通常と違う場合には色を変える
 * SIF TRAIN_NAME_SELECT(LCOUNT) != TRAIN_NAME_STANDARD(LCOUNT)
 *     SETCOLOR DEF_COLOR("爱心粉紅色")
 * ```
 * 命中条件（两选一）：
 *   ① 升格命中：`get_adv_com(id) !== id`（按钮标签取的是升格号的名字）；
 *   ② **插入系独立行动**：`INSERT_ACTION_IDS`（120 插入Ｇ点蹂躏 / 121 插入子宫口蹂躏）——
 *      2026-10-23 操作者拍板 B 把它们从「升格目标」转正为可直选指令，仍保留粉 + `⭐`
 *      作为「这是插入中才成立的特殊动作」的提示（AM 里它们的名字带体位前缀、同样变色）。
 * 操作者口径：这类行动要在**插入之后**才出现（判据在 able：`is_v_inserted`）。
 */
const ASCENDED_COLOR = '#FF69B4';

/**
 * 【0.5.0 需求 4】「本次新变可用」的高亮色：亮绿。
 *
 * 与既有三色分工：灰＝不可用（只在旧的「全部指令」里，现已改成只画差一点的）、
 * 粉＝升格/插入系、紫＝当前已选中的那条；绿＝**这一回合新解锁的**（与上一次
 * 进入菜单时的可执行集求差）。新手最需要看见的就是「我刚变强，多了一条」。
 */
const FRESH_COMMAND_COLOR = '#7CFC00';

/**
 * 【2026-10-25 修】本屏「新解锁」集合。
 *
 * 求差交给 train-ui-state 的 `fresh_since`：它带着语境键（target/player/
 * assi/assiplay），交代助手 [902] / 对换调教 [912] 切过去再切回来时不会把
 * 整面菜单染成「新解锁」（操作者报的「点完交代助手再回来一片绿」）；新一场
 * 调教的第一屏也不高亮（基线在 `reset_train_ui` 清空）。
 *
 * 另把「只靠实行值 +1000 加成才进表」的指令剔出去——那些其实还做不了
 * （开关 FLAG:25 位 5 打开时才会出现），不能拿亮绿当成「你变强了」。
 * @param {number[]} usable 本屏可执行指令（扫描层结论）
 * @returns {Set<number>}
 */
function fresh_commands(usable) {
  const ctx = [
    era_flag.target,
    era_flag.player,
    era_flag.assi,
    era_flag.assiplay,
  ].join('|');
  const fresh = fresh_since(usable, ctx);
  const { bonus_only_ids } = require('#/system/train/train-loop');
  for (const id of bonus_only_ids()) fresh.delete(id);
  return fresh;
}

/** 升格 / 插入系行动按钮的后缀标记（操作者 2026-10-23 口径） */
const ASCENDED_MARK = '★';

/**
 * 插入系独立行动的指令号（AM `TRAIN.csv` 66/67 的对应物）。
 * 它们**不再**是 `get_adv_com` 的升格目标，改为可直选条目（见 `TrainCommand.yml`）。
 */
const INSERT_ACTION_IDS = new Set([120, 121]);

/**
 * 全指令六大派系底色映射表（与底部 [904]~[908] 过滤开关同色联动）：
 *   ① 爱抚与侍奉系：#FFB6C1（浅樱粉，对应 [904] 爱抚系过滤）
 *   ② 器具与道具系：#6495ED（矢车菊蓝，对应 [905] 器具系过滤）
 *   ③ V系与前部深入系：#FFA500（琥珀暖橙，对应 [906] 私处性交系过滤）
 *   ④ A系与后庭开发系：#DB7093（苍紫罗兰红，对应 [907] 肛门性交系过滤）
 *   ⑤ SM与硬核重口系：#FF6347（番茄赤红，对应 [908] ＳＭ系过滤）
 *   ⑥ 场景、药剂与衣装辅助：#FFFFFF（纯白，不受五系过滤屏蔽）
 */
const CMD_CATEGORY_COLOR = new Map([
  // ① 爱抚与侍奉系 (#FFB6C1 浅樱粉)
  ...[0, 1, 3, 4, 5, 6, 7, 8, 150].map((id) => [id, '#FFB6C1']),
  ...[30, 31, 32, 33, 35, 38, 151, 152, 153, 154, 209, 210, 211, 212, 213, 214, 216].map((id) => [id, '#FFB6C1']),
  ...[60, 61, 66, 68, 71, 73].map((id) => [id, '#FFB6C1']),
  ...[122, 135, 158, 159, 217].map((id) => [id, '#FFB6C1']),
  // ② 器具与道具系 (#6495ED 矢车菊蓝)
  ...[10, 11, 12, 13, 14, 15, 16, 17, 19, 164, 165].map((id) => [id, '#6495ED']),
  ...[146, 147, 148].map((id) => [id, '#6495ED']),
  // ③ V 系与前部深入系 (#FFA500 琥珀暖橙)
  ...[20, 21, 22, 23, 24, 120, 121, 136, 166, 167].map((id) => [id, '#FFA500']),
  ...[34, 160, 161, 162].map((id) => [id, '#FFA500']),
  ...[62, 63, 64, 65].map((id) => [id, '#FFA500']),
  ...[139, 140, 141, 142, 143, 144, 145].map((id) => [id, '#FFA500']),
  // ④ A 系与后庭开发系 (#DB7093 苍紫罗兰红)
  ...[26, 27, 28, 29, 137].map((id) => [id, '#DB7093']),
  ...[2, 9, 169].map((id) => [id, '#DB7093']),
  ...[25, 36, 37, 155, 156, 157, 215].map((id) => [id, '#DB7093']),
  // ⑤ SM 与硬核重口系 (#FF6347 番茄赤红)
  ...[40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 163].map((id) => [id, '#FF6347']),
  ...[80, 81, 82, 83, 85, 87, 88, 89, 90, 138].map((id) => [id, '#FF6347']),
  ...[100, 101, 102, 103, 104, 105, 106, 107, 108, 109].map((id) => [id, '#FF6347']),
  ...[200, 201, 202, 203, 204, 205, 206, 207].map((id) => [id, '#FF6347']),
  ...[149].map((id) => [id, '#FF6347']),
  // ⑥ 场景、药剂与衣装辅助 (#FFFFFF 纯白)
  ...[18, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 72, 74, 110, 168, 218].map((id) => [id, '#FFFFFF']),
]);

function get_command_category_color(id) {
  return CMD_CATEGORY_COLOR.get(id) || '#FFFFFF';
}

/** 该按钮是否要按「升格 / 插入系行动」加星标 */
function is_ascended_button(id, shown_id) {
  return shown_id !== id || INSERT_ACTION_IDS.has(id);
}

/** 不可用灰色优先；持续态紫色与新解锁亮绿次之；常规状态按六大派系着色（与底部过滤按钮同色系联动）。 */
function command_button_config(
  id,
  blocked,
  shown_id = id,
  fresh = false,
  display_name = '',
) {
  const active = command_is_active(id);
  const config = {
    title: command_help(
      shown_id,
      blocked,
      active,
      COMMAND_EQUIP[id] !== undefined,
      id,
      display_name,
    ),
  };
  if (blocked) config.color = BLOCKED_COLOR;
  else if (fresh) config.color = FRESH_COMMAND_COLOR;
  else if (active) config.color = ACTIVE_COMMAND_COLOR;
  else {
    const cat_color = get_command_category_color(id);
    if (cat_color && cat_color !== '#FFFFFF') {
      config.color = cat_color;
    }
  }
  return config;
}

/** 「显示进阶」开启时按钮的高亮色（金；与过滤器的「灰=已开启」区分开） */
const SHOW_ALL_ON_COLOR = '#FFD700';

/** @returns {boolean} 「显示进阶」是否开启（FLAG:25 位 6） */
function show_all_commands() {
  return (((game_train.指令过滤 | 0) >> SHOW_ALL_BIT) & 1) === 1;
}

/** 翻转「显示进阶」（落尾重绘即反馈，与五系过滤器同风格）。 */
function toggle_show_all_commands() {
  game_train.指令过滤 = (game_train.指令过滤 | 0) ^ (1 << SHOW_ALL_BIT);
}

/**
 * FLAG:5 位 34：显示高级调教指令名（自定义 COM 菜单开关，设置页的
 * [18]）。FLAG:5 的开局值 17179934199 > 2^32，JS 位运算符会先截成
 * int32（位 34 恒丢），用除法取位。
 * @returns {boolean}
 */
function show_advanced_names() {
  const settings = era.get('flag:5') || 0;
  return Math.floor(settings / 2 ** 34) % 2 === 1;
}

/**
 * p_c：上次的调教指令名 → TSTR:90。
 * 三级回落：TRAINNAME（静态名表 traincommandname）→ TRAIN_NAME
 * （trainalias 定制覆盖层）→ 全角空格。TSTR:90 的承载是 yml/TStr.yml 的
 * 扩展普通表（#5 建模项定论，引擎探针见 test/tstr-train-table.test.js）；
 * 进调教时的清空由 train-loop.js 初始化段手动完成。
 */
function p_c() {
  const local = era_flag.prevcom;
  // TSTR:90 = TRAINNAME:LOCAL（TRAINNAME ＝ 静态名表）。升格进入的高级指令号
  // 不在表内，引擎读未声明序号的名字会直接抛错，表外编号按空名处理
  let name = '';
  if (local === 149) {
    name = read_train_name(149, true);
  } else if (DECLARED_TRAIN_IDS.includes(local)) {
    name = era.get(`traincommandname:${local}`) ?? '';
  }
  // 静态名空 → TRAIN_NAME:LOCAL（定制覆盖层，train_name_init 播种）
  if (name.length < 1) {
    name = read_train_name(local);
  }
  // 仍空 → 全角空格（占位非空串——显示宽度 ≥ 1）
  if (name.length < 1) {
    name = '　';
  }
  era.set('tstr:90', name);
}

/**
 * show_commenu 的方格标签：升格后的号取名字。
 * 64 的合成分支（RESULT == 64 且 L_I != 64）读 TRAINNAME 静态名（两段
 * 拼接）；其余读 TRAIN_NAME（trainalias 覆盖层）。纯函数抽出便于断言。
 *
 * @param {number} adv get_adv_com 的返回值（升格后的号；未升格 = 原号）
 * @param {number} id 当前指令号（L_I，升格前）
 * @returns {string} 按钮正文
 */
function command_button_label(adv, id) {
  if (adv === 64 && id !== 64) {
    // %TRAINNAME:64%・%TRAINNAME:L_I%（静态名两段拼接）。
    // ・ 是复合动作的分隔样式（沿用训练名表的语序），与
    // SHOW_STATUS 的射精行同款处置（lang-table 整串豁免，见 COMPOUND_SEP）
    return `${era.get('traincommandname:64') ?? ''}${COMPOUND_SEP}${
      era.get(`traincommandname:${id}`) ?? ''
    }`;
  }
  // %TRAIN_NAME:RESULT%（trainalias 覆盖层）
  // 【2026-10-17 定稿】**不做任何兜底**。菜单名只认 `trainalias`（由
  //   `train_name_init` 从 `TRAIN_NAME_TABLE` 播种）—— 那张表就是**可直选白名单**：
  //   不在表里的号（164 肛用振动棒 / 168 筋弛缓剂 等）就该不出现。
  //   COM74 已经直接加进 `TRAIN_NAME_TABLE`，走正常通道即可。
  if (adv === 120 || adv === 121) {
    return resolve_insert_action_name(adv, id);
  }
  return read_train_name(adv);
}

/**
 * show_commenu：自定义 COM 菜单的方格渲染。
 * 循环规则：遍历非空 TRAINNAME（= DECLARED_TRAIN_IDS 升序，恰为全部非空
 * 静态名），L_IDX 在 COM_ABLE 检查**之前**自增（位次与可用性无关、稳定
 * ——#211 实证）；COM_ABLE 过滤（前置 RESULT = 1 即「未定义即视为可执行」）；
 * 标签过 get_adv_com 升格、编号印位次。COM_ABLE 的检查每回合跑两遍
 * （train-loop 步骤 5 的预扫描 + 本循环），是既有结构。
 *
 * 【0.5.0】`show_all` = 「显示进阶」：不再把全部指令画成灰条，只画「只差实行值」的那批；
 * 旧的「所有已实现
 * 且有名字的指令都画出来**，不可行的用灰色（`BLOCKED_COLOR`）。灰按钮
 * **不是 `disabled`**——玩家点得下去，输入回到 USERCOM 后打印理由
 * （`explain_command_text`）。
 *
 * @param {number[]} usable 本回合可执行指令（train-loop 的扫描结论）
 * @param {boolean} [show_all] 是否强制显示全部（FLAG:25 位 6）
 * @returns {Promise<void>}
 */
async function show_commenu(usable = [], show_all = false) {
  const items = [];
  const uiCommands = [];
  let emptyNearMissNote = '';
  // 【0.5.0 需求 4】本次新解锁 = 本回可执行集 − 上一回可执行集（语境见 fresh_commands）
  const fresh = fresh_commands(usable);
  // 只靠加成进表的（其实做不了）不算可执行：它们要画，但要灰、不染绿
  const bonus_only = require('#/system/train/train-loop').bonus_only_ids();
  // 【#805】按**菜单顺序**遍历（分类分段、段内由易到难），不再按声明空间升序
  // 【0.5.0 需求 4】「显示进阶」不再画全部灰按钮：只画「只差实行值」的那批
  //（`scan_near_miss` 已滤掉体位/拘束/野外等硬挡，见 train-loop 的注释）
  let order = com_menu_order();
  let near = null;
  if (show_all) {
    near = await require('#/system/train/train-loop').scan_near_miss();
    order = order.filter((id) => usable.includes(id) || near.includes(id));
  }
  if (show_all && (!near || near.length === 0)) {
    // 空列表要给说明，否则玩家会以为菜单坏了（0.5.0 需求 4）
    emptyNearMissNote = '（眼下没有「差一点」的指令：没有只被实行值挡住的项）';
    era.print(emptyNearMissNote, {
      color: TEXT_COLORS.warn,
    });
  }
  for (const id of order) {
    // 【2026-10-17 修】**必须与 `scan_usable_commands` 的过滤保持一致**。
    //   这条自定义菜单路径原先只看 `com_able`，而**体位互斥 / 拘束 / 手腿可用 /
    //   野外 PLAY / 训练过滤器**这些「硬挡」全在 `train-loop.js` 的
    //   `scan_usable_commands` 里（`hard_blocked`）—— `able21`/`able23` 本身
    //   并**不含** `position_blocks`。后果：菜单把 [21] 背后位照画出来，
    //   玩家点下去 `usable.includes(21)` 为假 ⇒ 走 `USERCOM` ⇒ 静默回重绘
    //   ⇒ 「显示了但点了没反应」（操作者报的原话）。
    //   ⇒ 直接用 `usable`（扫描层的结论）过滤，两条渲染路径从此同源。
    //   【#801】`show_all` 打开时这一层过滤让位给「画出来 + 置灰」。
    if (!show_all && !usable.includes(id)) {
      continue;
    }
    // ① 没有实现 → 不可点（不是「不可行」，是根本没做），两条路径都不画
    if (show_all && !com_family.has(id)) {
      continue;
    }
    const able = await com_able_family.call(id, { whenMissing: 1 });
    if (!show_all && able === 0) {
      continue; // SIF RESULT == 0 CONTINUE
    }
    const adv = await get_adv_com(id); // 取升格号
    let label = command_button_label(adv, id);
    // 【0.5.0】开了「显示进阶」后，`trainalias` 白名单之外但有静态名的
    //   已实现指令也补画出来（如 164 肛用振动棒 / 168 筋弛缓剂）——
    //   否则「强制显示全部」会漏掉它们。**只在 show_all 时兜底**：
    //   常规菜单仍严格按 2026-10-17 的「trainalias 即直选白名单」口径。
    if (show_all && String(label).trim().length === 0) {
      label = era.get(`traincommandname:${id}`) ?? '';
    }
    // 【P0 热修 2026-10-17】同 draw_builtin_comlist：标签为空不画（空标题按钮点了会崩）
    if (String(label).trim().length === 0) {
      continue;
    }
    // 【2026-10-23 操作者口径】升格命中（`adv !== id`）或插入系独立行动（120/121）
    //   → 名字后面缀 `⭐`，与粉色一起作为「这是特殊/升格动作」的提示
    //   （AM 只换名+粉色，本站再加一个符号）。
    const display_name = label;
    if (is_ascended_button(id, adv)) {
      label += ASCENDED_MARK;
    }
    // ② 置灰判定：扫描层判过「不可执行」、门直接返回 0，或只是靠加成混进
    //    表的那批 —— 与点击时 `explain_command_text` 的结论同源（同一批门函数）
    const blocked =
      able === 0 || !usable.includes(id) || bonus_only.has(id);
    if (show_all && blocked) label += '（差一点）';
    const acc = com_index(id);
    const cfg = command_button_config(
      id,
      blocked,
      adv,
      fresh.has(id),
      display_name,
    );
    items.push([acc, label, cfg]);
    uiCommands.push({
      acc,
      comId: id,
      shownId: adv,
      label,
      category: resolve_modern_tab(id, get_command_category_color(id)),
      color: cfg.color || '',
      blocked,
      fresh: fresh.has(id),
      active: command_is_active(id),
      ascended: is_ascended_button(id, adv),
      tooltip: cfg.title || '',
    });
  }
  // 每行 3 格 = 原版 PRINTCPERLINE()（emuera.config 每行 3 个）的列数，
  // #717 恢复
  print_button_grid(items, 3);
  return { commands: uiCommands, emptyNearMissNote };
  // 网格行循环后不补空行——方格与分割线之间只有一个空行，那一个来自下一段
  // 的 println（排版语义见 CONTEXT.md「输出 API 的排版与对齐」）。
}

/**
 * 内建渲染路径（train 循环步骤 2 的等价承载，#45/#213 的既有职责）：
 * TRAINNAME 静态名 + L_IDX 位次编号，不升格（见文件头「两条渲染路径」）。
 *
 * 【#801】`show_all` 打开时改遍历 `DECLARED_TRAIN_IDS`（有实现的才画），
 * 不可行的置灰——与自定义菜单同一套「画出来 + 置灰」语义。
 *
 * @param {number[]} usable 可执行指令表（train-loop 的 COM_ABLE 预扫描）
 * @param {boolean} [show_all] 是否强制显示全部（FLAG:25 位 6）
 * @returns {Promise<void>}
 */
async function draw_builtin_comlist(usable, show_all = false) {
  // 【0.5.0 需求 4】「差一点」集合与「新解锁」集合（与自定义菜单同一套口径）
  const near_ids = show_all
    ? await require('#/system/train/train-loop').scan_near_miss()
    : null;
  const fresh = fresh_commands(usable);
  // 只靠加成进表的（其实做不了）：非 show_all 时它们本就在 usable 里，
  // 必须按不可用画；show_all 时同理（否则「差一点」那批会显示成普通按钮）
  const bonus_only = require('#/system/train/train-loop').bonus_only_ids();
  // 【P0 热修 2026-10-17】标签为空的一律不画。
  //   症状：调教菜单里出现「[124] 」这种**空白按钮**，点下去脚本错误卡死。
  //   成因：`traincommandname:<id>` 取不到名字（该号不在 TrainCommand.yml，
  //   例如高级 COM 的 120/121/123-134/208 —— `com-family.js:78-84` 明写这些
  //   「不在 TrainCommand.yml、只能经 get_adv_com 升格抵达」），而这里 `?? ''`
  //   把它渲染成一个空标题按钮。没有名字的指令本来就不是给玩家直选的 ⇒ 跳过。
  const ids = show_all
    ? // 【0.5.0 需求 4】显示进阶保留当前可执行指令，并追加「只差实行值」的那批
      com_menu_order().filter(
        (id) =>
          com_family.has(id) &&
          (usable.includes(id) || (near_ids !== null && near_ids.includes(id))),
      )
    : // 【#805】内建路径也按菜单顺序画：usable 是扫描层的升序 id，重排一次
      usable.slice().sort((a, b) => com_index(a) - com_index(b));
  const items = [];
  const uiCommands = [];
  let emptyNearMissNote = '';
  if (show_all && (!near_ids || near_ids.length === 0)) {
    emptyNearMissNote = '（眼下没有「差一点」的指令：没有只被实行值挡住的项）';
    era.print(emptyNearMissNote, {
      color: TEXT_COLORS.warn,
    });
  }
  for (const id of ids) {
    const blocked = (show_all && !usable.includes(id)) || bonus_only.has(id);
    // 【2026-10-23】内建路径**不换名**（这条路径的既定口径），但仍要给
    //   升格行动一个可见提示：粉 + `⭐`。升格与否用 get_adv_com 现算。
    const adv = await get_adv_com(id);
    const ascended = is_ascended_button(id, adv);
    let label = era.get(`traincommandname:${id}`) ?? '';
    if (String(label).trim().length === 0) continue;
    let uiLabel = label;
    let display_name = label;
    if (ascended) {
      const advLabel = command_button_label(adv, id);
      if (String(advLabel).trim().length > 0) {
        uiLabel = advLabel;
        display_name = advLabel;
      }
      label += ASCENDED_MARK;
      uiLabel += ASCENDED_MARK;
    }
    if (show_all && blocked) {
      label += '（差一点）';
      uiLabel += '（差一点）';
    }
    const acc = com_index(id);
    const cfg = command_button_config(
      id,
      blocked,
      adv,
      fresh.has(id),
      display_name,
    );
    items.push([acc, label, cfg]);
    uiCommands.push({
      acc,
      comId: id,
      shownId: adv,
      label: uiLabel,
      category: resolve_modern_tab(id, get_command_category_color(id)),
      color: cfg.color || '',
      blocked,
      fresh: fresh.has(id),
      active: command_is_active(id),
      ascended: is_ascended_button(id, adv),
      tooltip: cfg.title || '',
    });
  }
  print_button_grid(items, 3);
  return { commands: uiCommands, emptyNearMissNote };
}

// —— 过滤按钮的染色（RGB 值 → CSS 色）——
// 开启（FLAG:25 对应位 = 1）一律灰 100,100,100；未开启各系色，唯独
// 爱抚系（904）未开启时不染色（渲染层默认色，config 不传 color）
//
// 【2026-10-23 严重缺陷修复：子菜单号与指令号撞车】
//   子菜单/过滤/开关原先用 **100-112**，而指令按钮的编号是 **L_IDX**
//   （`com-index.js`：TRAIN_MENU_ORDER 的下标，0 起）。这一版可直选指令已有
//   **141 条** ⇒ L_IDX 跑到 100-140，**100-112 整段被指令占满**：
//     102 = 兽奸PLAY、100 = 卡牌九式、101 = 使役…（见下表）
//   输入侧 `train-loop` 先过 `com_id(idx)`（L_IDX → 指令），于是**点子菜单
//   得到的是那条指令**：点「交代助手」(102) 实际跑的是 **兽奸PLAY**，
//   交代助手因此成了**死点**（操作者 2026-10-23 报的就是这条）。
//   修法：把这一段子菜单号整体让到 **900-912**（L_IDX 目前最大 140，
//   990-999 与最近栏 200-202 本来就不冲突）⇒ 不再有交集。
const FILTER_GRAY = '#646464';
const FILTER_COLORS = {
  904: '#FFB6C1', // 爱抚与侍奉系 255,182,193（LightPink 浅樱粉）
  905: '#6495ED', // 器具系 100,149,237（CornflowerBlue）
  906: '#FFA500', // 私处性交系 255,165,0（Orange）
  907: '#DB7093', // 肛门性交系 219,112,147（PaleVioletRed）
  908: '#FF6347', // ＳＭ系 255,99,71（Tomato）
};
/** 过滤按钮表：[按钮号, 文案, FLAG:25 位掩码] */
const FILTER_BUTTONS = [
  [904, '爱抚系过滤', 1],
  [905, '器具系过滤', 2],
  [906, '私处性交系过滤', 4],
  [907, '肛门性交系过滤', 8],
  [908, 'SM系过滤', 16],
];

/**
 * 交代助手[902] / 对换调教[912] 的显示与分发条件（渲染与分发用同一判断
 * 条件）。ASSI:1 = flag:10013（EVENTTRAIN 记录的助手，era_flag.assi_
 * record）；CFLAG:0 = 调教状态（2 = 可交易/对换，enter-enemy.js 注释与
 * page-select-target.js 先例）。
 * @returns {{can_handover: boolean, can_swap: boolean}}
 */
function handover_guard_ok() {
  const assi_record = era.get('flag:10013') || 0;
  return {
    // ASSI > 0 && ASSI:1 > 0
    can_handover: era_flag.assi > 0 && assi_record > 0,
    // (TARGET == MASTER || CFLAG:0 >= 2) && ASSI:1 > 0
    can_swap:
      (era_flag.target === MASTER ||
        (era.get(`cflag:${era_flag.target}:0`) || 0) >= 2) &&
      assi_record > 0,
  };
}

/**
 * 「最近执行的指令」栏（#801 需求②）：指令网格与设置分割线之间的快捷区。
 *
 * 操作者的用法是「一次调教里在两条要刷的指令之间来回点」，所以：
 *   - 最多 3 条、**按指令去重**（连点同一条不会把它自己挤成三格）；
 *   - 用的是 200/201/202 的专用号（**不能复用指令自己的 L_IDX**——
 *     引擎规定两次 `era.input` 之间按钮号必须唯一，见 `train-ui-state.js` 文件头）；
 *   - 点击由 `train-loop.js` 的输入检查翻译回指令号并走**同一条回合链**
 *     （`execute_command_round`），效果与在网格里点它完全一致（含衰减）。
 *
 * 本回合已不可行的条目同样置灰（点下去打印理由）——与网格同一套语义。
 *
 * @param {number[]} usable 本回合可执行指令
 * @returns {Promise<void>}
 */
async function draw_recent_bar(usable) {
  const ids = recent_ids();
  if (ids.length === 0) return [];
  const bonus_only = require('#/system/train/train-loop').bonus_only_ids();
  const items = [];
  const uiRecent = [];
  for (let i = 0; i < ids.length; i += 1) {
    const id = ids[i];
    const adv = await get_adv_com(id);
    let label = command_button_label(adv, id);
    if (String(label).trim().length === 0) continue;
    const display_name = label;
    const ascended = is_ascended_button(id, adv);
    if (ascended) label += ASCENDED_MARK; // 同网格的粉色 + ⭐
    const blocked = !usable.includes(id) || bonus_only.has(id);
    const acc = RECENT_BASE + i;
    const cfg = command_button_config(id, blocked, adv, false, display_name);
    items.push([acc, label, cfg]);
    uiRecent.push({
      acc,
      comId: id,
      shownId: adv,
      label,
      blocked,
      active: command_is_active(id),
      ascended,
      color: cfg.color || '',
      tooltip: cfg.title || '',
    });
  }
  if (items.length === 0) return [];
  era.print('<最近执行的指令>');
  print_button_grid(items, 3);
  return uiRecent;
}

on('SHOW_USERCOM', async (usable = []) => {
  // 【#802】UI 边界：菜单不继承上一段对白的颜色（口上块里的 printAndWait 会把
  //   上下文带过回合边界，见 text-style.js 的 reset_styles 注释）
  reset_styles();
  const show_all = show_all_commands();
  // 【#801】系统提示行：上一次点灰按钮（或手输不可行指令）的理由。
  //   只挂一屏 —— take_hint 读一次即清空，避免连续几屏都顶着同一条旧提示。
  //   位置在指令网格**之前**：SHOW_STATUS 的参数条之后、菜单最上方。
  let hint = take_hint();
  if (hint) {
    // 【#802】系统提示类（黄），与白回执分开
    era.print(hint, { color: TEXT_COLORS.warn });
  }
  // 指令方格：FLAG:5 位 34 开 → 自定义菜单（show_commenu），
  // 否则内建路径（draw_builtin_comlist）——两条路径都是净追加
  // （清除语义见文件头「清除语义」节）
  let cmdResult;
  if (show_advanced_names()) {
    // 把扫描层的 usable 透传给自定义菜单 —— 否则它只看 able、
    // 会把被体位互斥/拘束等硬挡的号也画出来（点了没反应）
    cmdResult = await show_commenu(usable, show_all);
  } else {
    cmdResult = await draw_builtin_comlist(usable, show_all);
  }
  // 【#801 需求②】最近执行 3 条：指令网格之下、设置分割线之上
  const recentItems = await draw_recent_bar(usable);
  era.println(); // PRINTL（空行）
  era.drawLine(); // DRAWLINE
  // RESETCOLOR —— 无 ere 对应语义，不镜像
  // —— 子菜单按钮组（原版 PRINTC 流式打印：满 3 收行，[903] 与 [990]
  // 之后硬收行——分三段网格逐段复刻原行分组，#717 恢复三列；过滤钮的
  // 现色/灰色经单格 config 带进网格）——
  const submenu = [
    [900, '查看能力', { title: '不消耗回合；查看当前调教目标的素质、能力、刻印、经验与宝珠详情。' }],
    [901, '查看污秽', { title: '不消耗回合；查看双方口、手、胸、阴茎、私处、肛门附着的污秽（污秽越重对口侍与奉仕系指令实行值扣分越多）。' }],
  ];
  const guards = handover_guard_ok();
  if (guards.can_handover) {
    submenu.push([902, era_flag.assiplay ? '魔王亲自上阵' : '换助手上阵', { title: era_flag.assiplay ? '不消耗回合；切回由魔王本人亲自执行调教（ASSIPLAY=0）。' : '不消耗回合；切换由助手执行调教（ASSIPLAY=1），后续指令改按助手的技巧、施虐属性与性别身体计算并累积助手经验。' }]); // （ASSI > 0 && ASSI:1 > 0）
  }
  // 【2026-10-25 助手系统】工作指示（AM `ASSI_CHANGE_お仕事指示`）：
  // 开场准备（润滑/媚药/摄像/剥光）与每回合清洁，可指定数量 = 助手等级。
  if (era_flag.assi > 0) {
    submenu.push([913, '助手的工作指示', { title: '不消耗回合；给当前助手指定开场准备（润滑液/媚药/水晶球录像/剥光）与每回合清洁。能同时指定的项数 = 助手等级（[900] 查看能力里看「助手」）。' }]);
  }
  if (guards.can_swap) {
    submenu.push([912, '对换调教', { title: '需当前目标已具备助手资格；把被调教者与调教者对调（逆调教：原来的对象反过来欺负您），不退出调教室。' }]); // （(TARGET==MASTER||CFLAG:0>=2) && ASSI:1>0）
  }
  // 【2026-10-25 拍板 A】对象交代（AM 训练菜单 CHOICE 470）：
  //   把**被调教者**换成助手，原对象退到助手位旁观（她在场参与的指令照旧生效）。
  //   门与数值口径见 system/train/target-swap.js 文件头。
  {
    const swap_mod = require('#/system/train/target-swap');
    const silent_cid = swap_mod.silent_bystander_cid();
    const partner = silent_cid || era_flag.assi;
    if (partner > 0 && era_flag.target > 0) {
      const verdict = swap_mod.guard();
      const exhausted = (era.get(`base:${era_flag.target}:1`) || 0) <= 0;
      if (verdict.ok) {
        submenu.push([
          914,
          silent_cid > 0 ? `换回${chara_callname(silent_cid)}` : '享受一下助手',
          {
            title: '不消耗回合。上场者须有体力和气力。气力耗尽或没有助手资格的一方退场休息，不参与后续回合；其余人转为助手。拘束、录像或单人推倒时不能换人。',
          },
        ]);
      }
      if (!hint && (exhausted || (era.get(`base:${partner}:1`) || 0) <= 0)) {
        hint = verdict.ok
          ? '[914] 当前对象气力耗尽，可以换人。退场后不参与后续回合。'
          : `[914] ${verdict.reason}。`;
        era.print(hint, { color: TEXT_COLORS.warn });
      }
    }
  }
  submenu.push([903, '安全套设置', { title: '需持有【安全套】；指定魔王/助手/对象射精时自动消耗1只安全套，100%阻断怀孕判定并获得【套套内精液】（解锁指令[151]）。' }]);
  if (require('#/system/train/continuous-kiss').is_kissing(era_flag.target)) {
    submenu.push([
      918,
      '停止接吻',
      { title: '不消耗回合；松开双唇，结束【一有破绽就接吻】持续状态。' },
    ]);
  }
  print_button_grid(submenu, 3);
  // 过滤组（[904]-[908]）+ [990]：原版 [990] 紧随 [908] 不换行、满 3 才收
  //（默认态渲染成 [107][108][990] 同行）
  const filters = [];
  // 【0.5.0 需求 4】原「打开全部指令」改成「显示进阶」：不再把全部已实现指令
  //   画成灰条（那是信息墙），只额外列出「只差实行值」的那批并标注「（差一点）」。
  //   位不变（FLAG:25 位 6），老存档里的开关状态照常生效。
  filters.push([
    909,
    show_all ? '显示进阶：开' : '显示进阶：关',
    { ...(show_all ? { color: SHOW_ALL_ON_COLOR } : {}), title: '开启后在菜单中额外列出「仅因实行值不足而未解锁」的指令（标注为差一点），点击灰钮可在顶部查看具体实行值算式与分差。' },
  ]);
  for (const [acc, label, mask] of FILTER_BUTTONS) {
    const on = (game_train.指令过滤 & mask) !== 0;
    const off_color = FILTER_COLORS[acc];
    filters.push([
      acc,
      label,
      { ...(on
        ? { color: FILTER_GRAY }
        : off_color !== undefined
          ? { color: off_color }
          : {}), title: `切换【${label.replace('过滤', '')}】指令在菜单中的显示与隐藏（灰色代表已屏蔽该系指令，再点一次恢复显示）。` },
    ]);
  }
  filters.push([990, '保存调教菜单', { helpKey: 'sequence' }]); // （ENDIF 后无条件，缩进无语义）
  print_button_grid(filters, 3);
  // 尾部（[991]/[992] 有登录菜单才有 + [999] 调教结束）：[990] 的硬收行
  // 之后自成一段；网格行之间与页脚之后都不补空行（语义与勘误见
  // CONTEXT.md「输出 API 的排版与对齐」）
  const footer = [];
  if (game_train.指令菜单长度 > 0) {
    footer.push([991, '查看调教菜单', { title: '不消耗回合；查看已在[990]中登记的自动调教指令序列内容。' }]);
    footer.push([992, '执行调教菜单', { title: '对已登记的指令序列进行整条可用性预检，全部可执行时按顺序连续自动运行。' }]);
  }
  footer.push([999, '调教结束', { title: '结束本次调教并消耗1个时段；将本场累积的各项参数（PALAM）折算为能力提升宝珠（受否定宝珠抵消）并触发调教后自慰与事件结算。' }]); // （正文不带 [999] 前缀，引擎自动拼）
  print_button_grid(footer, 3);
  // prevcom > -1 → p_c（置 TSTR:90）→ ＜上次的调教指令：…＞
  // （名字来自 TSTR:90：静态名 → 定制名 → 全角空格的三级回落，见 p_c）
  if (era_flag.prevcom > -1) {
    p_c();
    era.print(`<上次的调教指令：${era.get('tstr:90') ?? ''}＞`);
  }
  try {
    const uiFilters = [
      {
        acc: 909,
        label: '显示进阶',
        mask: 1 << SHOW_ALL_BIT,
        enabled: show_all,
        isShowAll: true,
        color: show_all ? SHOW_ALL_ON_COLOR : '',
        tooltip:
          '开启后在菜单中额外列出「仅因实行值不足而未解锁」的指令（标注为差一点），点击灰钮可在顶部查看具体实行值算式与分差。',
      },
      ...FILTER_BUTTONS.map(([acc, label, mask]) => ({
        acc,
        label,
        mask,
        enabled: (game_train.指令过滤 & mask) !== 0,
        isShowAll: false,
        color: FILTER_COLORS[acc] || '',
        tooltip: `切换【${label.replace('过滤', '')}】指令在菜单中的显示与隐藏（灰色代表已屏蔽该系指令，再点一次恢复显示）。`,
      })),
    ];
    const uiSubMenus = [
      ...submenu.map(([acc, label, cfg]) => ({
        acc,
        label,
        tooltip: (cfg && cfg.title) || '',
      })),
      {
        acc: 990,
        label: '保存调教菜单',
        tooltip: topic_help('sequence') || '',
      },
      ...footer.map(([acc, label, cfg]) => ({
        acc,
        label,
        tooltip: (cfg && cfg.title) || '',
      })),
    ];
    emit_train_commands_ui({
      commands: cmdResult ? cmdResult.commands : [],
      recentItems: recentItems || [],
      filters: uiFilters,
      subMenus: uiSubMenus,
      showAll: show_all,
      hintText: hint || '',
      emptyNearMissNote: cmdResult ? cmdResult.emptyNearMissNote : '',
      prevComName: era_flag.prevcom > -1 ? era.get('tstr:90') || '' : '',
    });
  } catch (err) {
    log_caught_error('page/page-usercom:emit_train_commands_ui', err);
  }
});

on('USERCOM', async (result) => {
  // REDRAW 1 —— 不移植；RETURN 1/0 均无效果（见文件头）
  // 【2026-10-25 被推倒模式 §5.4】被推倒进行中禁止 [902]/[912]/[913]/[914]
  if (
    (result === 902 || result === 912 || result === 913 || result === 914) &&
    require('#/system/train/pushdown-mode').active()
  ) {
    set_hint('被推倒中无法切换或指示助手，请先点 [915] 回归主导');
    return;
  }
  const guards = handover_guard_ok();
  if (result === 900) {
    // 能力表示（#390 真身：ARG:1 缺省 -1，即调教时的信息）
    await show_chara_info(era_flag.target);
    return;
  }
  if (result === 901) {
    // 污秽表示（#390 真身）
    await stain_info();
    return;
  }
  if (result === 902 && guards.can_handover) {
    // 交代助手：视角/助手按 TARGET 归属三态切换
    const target = era_flag.target;
    const target_record = era.get('flag:10012') || 0; // TARGET:1
    const assi_record = era.get('flag:10013') || 0; // ASSI:1
    if (target === MASTER) {
      // PLAYER = PLAYER==TARGET:1 ? ASSI:1 : TARGET:1，ASSI = PLAYER
      era_flag.player =
        era_flag.player === target_record ? assi_record : target_record;
      era_flag.assi = era_flag.player;
    } else if (target === target_record) {
      // PLAYER = PLAYER==MASTER ? ASSI:1 : MASTER，ASSI = ASSI:1
      era_flag.player = era_flag.player === MASTER ? assi_record : MASTER;
      era_flag.assi = assi_record;
    } else {
      // PLAYER = PLAYER==MASTER ? TARGET:1 : MASTER，ASSI = TARGET:1
      era_flag.player = era_flag.player === MASTER ? target_record : MASTER;
      era_flag.assi = target_record;
    }
    // ASSIPLAY = PLAYER != MASTER ? 1 : 0
    era_flag.assiplay = era_flag.player !== MASTER ? 1 : 0;
    require('#/system/train/continuous-kiss').clear_kiss(target);
    return;
  }
  if (result === 912 && guards.can_swap) {
    // 对换调教：TARGET ↔ PLAYER 对调，按三态归位助手位，避免再次对调时助手滞留成与目标同一人
    const target = era_flag.target;
    const target_record = era.get('flag:10012') || 0;
    const assi_record = era.get('flag:10013') || 0;
    era_flag.target = era_flag.player;
    era_flag.player = target; // SWAP TARGET, PLAYER
    if (era_flag.target === MASTER) {
      if (era_flag.player === assi_record || era_flag.player === target_record) {
        era_flag.assi = era_flag.player;
      }
    } else if (era_flag.target === target_record) {
      era_flag.assi = assi_record;
    } else if (era_flag.target === assi_record) {
      era_flag.assi = target_record;
    }
    era_flag.assiplay = era_flag.player !== MASTER ? 1 : 0;
    require('#/system/train/passout').switch_passout_context(target, era_flag.target);
    require('#/system/train/continuous-kiss').clear_kiss(target);
    require('#/system/train/continuous-kiss').clear_kiss(era_flag.target);
    return;
  }
  // 【2026-10-25 拍板 A】对象交代（[914]）：TARGET ↔ ASSI，原对象转旁观
  if (result === 914 && (era_flag.assi > 0 || require('#/system/train/target-swap').has_silent_bystander())) {
    const swap_mod = require('#/system/train/target-swap');
    const verdict = swap_mod.guard();
    if (!verdict.ok) {
      era.print(verdict.reason, { color: '#FFD75E' });
      await era.waitAnyKey();
      return;
    }
    await swap_mod.swap();
    return;
  }
  // 【2026-10-25 助手系统】工作指示（[913]）：独立一屏 + 自己的输入循环
  if (result === 913 && era_flag.assi > 0) {
    await require('#/system/train/assi-job').instruction_menu();
    return;
  }
  if (result === 903) {
    // 避孕套设定（#216 J6 真身，system/train/com-condom.js）
    await condom_settings();
    return;
  }
  if (result === 918) {
    const ck = require('#/system/train/continuous-kiss');
    if (ck.is_kissing(era_flag.target)) {
      ck.clear_kiss(era_flag.target);
      set_hint('松开了双唇，结束了【一有破绽就接吻】状态。');
    }
    return;
  }
  // 【#801 需求①】「打开全部指令」开关：翻转 FLAG:25 位 6，重绘即反馈
  if (result === 909) {
    toggle_show_all_commands();
    return;
  }
  // 仅清目标位；不能使用 31 ^ mask 截掉实行值/全部显示等高位偏好。
  for (const [acc, , mask] of FILTER_BUTTONS) {
    if (result === acc) {
      if ((game_train.指令过滤 & mask) !== 0) {
        game_train.指令过滤 &= ~mask;
      } else {
        game_train.指令过滤 |= mask;
      }
      return;
    }
  }
  if (result === 990) {
    // 调教菜单登录（com-register.js 的登记循环）
    await comseq_register();
    return;
  }
  if (result === 991 && game_train.指令菜单长度 > 0) {
    // 调教菜单表示（DRAWLINE + 显示 + DRAWLINE + WAIT）
    era.drawLine();
    await comseq_show();
    era.drawLine();
    await era.waitAnyKey();
    return;
  }
  if (result === 992 && game_train.指令菜单长度 > 0) {
    // 调教菜单实行（无 RETURN 1，落尾 RETURN 0——重绘回合画面）
    await comseq_train();
    return;
  }
  if (result === 999) {
    // 调教结束 → begin(STATE.AFTERTRAIN) 转场（事件链暂存，回合循环提交）
    begin(STATE.AFTERTRAIN);
    return;
  }
  // 【#801 需求①】灰按钮 / 手输不可行指令 → 把「不能实行的理由」挂到下一屏。
  //   能走到这里的指令号必然是**本回合不可执行**的（可执行的已在
  //   `train-loop.js` 的输入检查里被 `usable.includes()` 拦下并执行），
  //   所以这里只做解释、不执行。`com_id` 对 900-912 / 990-999 返回
  //   undefined，不会误吞子菜单输入。
  const blocked_id = com_id(result);
  if (blocked_id !== undefined) {
    const text = await explain_command_text(blocked_id);
    if (text) {
      set_hint(text);
    }
  }
  // 其余输入落到链尾、重绘回合画面（不提示——与主菜单对无效输入的处置
  // 一致）
});

module.exports = {
  ASCENDED_COLOR,
  ASCENDED_MARK,
  BLOCKED_COLOR,
  SHOW_ALL_BIT,
  command_button_label,
  draw_builtin_comlist,
  draw_recent_bar,
  show_all_commands,
  show_commenu,
  toggle_show_all_commands,
};
