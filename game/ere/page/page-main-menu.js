/**
 * @file 据点主菜单（菜单骨架：状态行 + 六个功能入口 + 四个子面板 + 指令面板）。
 *
 * 这张工单（#23）范围：状态行（读真实变量）、六个功能入口（能显示、能
 * 点选；点选的分发已落 #24）、防御性修正（照实移植）。#395 补全指令面板
 * 的渲染（[100]-[888]，分发本体在 page-shop.js 的 usershop）与两个内容
 * 子面板（draw_have_items/draw_have_traps）。作用域外，仍留注释：BGM 段
 * 自 #69 起接通（见 draw_main_menu 首段）。
 *
 * **本地补强（非上游工单）**：draw_maou_bars（魔王体力／气力／威望条，
 * 常驻顶部）与 draw_couple_row（当前调教目标／助手的名牌 498/499 与目标
 * 的体力气力条）——后者是原注释里「随角色数据工单」的留空段，分发侧
 * 498/499 早已在 page-shop.js 接好，本次只补渲染。
 *
 * #73 起排版助手集中到 page/components/menu-button.js（两条 UI 结论的
 * 唯一权威落点）。#723 起主菜单每轮「换屏 + 绘制」（ADR-0009，换屏入口
 * page/components/screen-change.js）；随 #724 删除画面组件，本文件只保留
 * 绘制函数，清屏与重画节奏由调用方（page-shop.js 的商店轮）掌握。
 */

const era = require('#/era-electron');
const {
  menu_button_row,
  MENU_BUTTON_DIM_COLOR,
} = require('#/page/components/menu-button');
const { display_dungeon_daily } = require('#/page/page-dungeon-daily');
const { chara } = require('#/facade/chara');
const { ptj_dispatch_state } = require('#/system/bank-ptj');
const { chara_callname } = require('#/utils/callname-utils');
const {
  life_bar,
  print_base_bar,
  vital_bar,
} = require('#/page/components/chara-bars');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { NBSP, pad_display } = require('#/utils/display-width'); // #577：对齐补位 NBSP 化
const { print_button_grid } = require('#/utils/button-grid');
// 【0.5.0 主菜单分层】顺序表 + 分组 + 占回合入口（`data/menu-sections.js`）
const { PANEL_ORDER, TURN_ACTIONS, SECTIONS } = require('#/data/menu-sections');
// 【0.5.0 需求 6】引导主线当前指向的入口（有则给按钮加 ★）
const { target_acc: guide_target_acc, step: guide_step } = require('#/system/guide-main');
const {
  SCENE,
  set_scene,
} = require('#/page/components/scene-background');
const { detach_overlay } = require('#/page/components/character-portrait');
const { MAIN_TUTORIAL_ACC } = require('#/data/help-topic-catalog');
// 【0.5.0 需求 2】信息面板改成独立一页：真机 DOM 实测一屏只有 28 行
//（fontSize 24 → 行高 36px，可视 1024px），内嵌面板要占 4-6 行，会把
//「主要行动」顶出屏幕。
const { change_screen } = require('#/page/components/screen-change');
const { emit_hub_ui } = require('#/utils/hub-ui-payload');
const { log_caught_error } = require('#/utils/safe-catch');
const { with_deferred_flush } = require('#/utils/text-style');

/** 面板标题（独立页用） */
const PANEL_TITLES = {
  0: '魔城综合宝库（调教道具 / 炼金素材 / 淫魔精粹 / 能力种子服用 / 军械库）',
  1: '持有陷阱',
  4: '地城概况',
  5: '地城日常',
};

/**
 * 信息面板独立页（0.5.0 需求 1/2）：点 [500]/[501]/[504]/[505] 才进，[999] 返回。
 * v0.7.4 升级：kind === 0 时整合【魔城综合宝库】，支持直接查看炼金素材、花费【🔮淫魔精粹】、
 * 当场选人服用能力种子/秘药（400..423）、一键收缴俘虏行囊及查看军械库武器防具。
 * @param {number} kind 0 物品 / 1 陷阱 / 4 地城概况 / 5 地城日常
 */
async function show_panel_page(kind) {
  for (;;) {
    await change_screen();
    era.drawLine({ isSolid: true });
    era.print([
      { content: `${FULL_WIDTH_SPACE}▌${PANEL_TITLES[kind] || '信息'}`, fontWeight: 'bold' },
    ]);
    era.drawLine();
    draw_panel(kind);
    if (kind === 0) {
      require('#/page/page-treasury').draw_treasury_sections();
    }
    era.drawLine();
    era.printButton('返回主菜单', 999);
    if (kind === 0) {
      try {
        const treasuryPayload = require('#/page/page-treasury').build_treasury_stage_payload();
        require('#/system/event-bus-lite').call_handler('ui:emit_treasury_stage', treasuryPayload);
      } catch (err) {
        log_caught_error('page/page-main-menu:treasury_ui', err);
      }
    } else {
      try {
        require('#/system/event-bus-lite').call_handler('ui:emit_generic_subpage', {
          subpage: `panel-${kind}`,
          title: PANEL_TITLES[kind] || '信息总览',
          quickActions: [{ acc: 999, label: '返回据点', isExit: true }],
        });
      } catch (err) {
        log_caught_error('page/page-main-menu:panel_ui', err);
      }
    }
    const result = await era.input();
    if (result === 999) return;
    if (kind === 0) {
      await require('#/page/page-treasury').handle_treasury_input(result);
    }
  }
}

// 原文排版里的全角空格（UNICODE 0x3000）。以转义书写并集中定义：ESLint
// 的 no-irregular-whitespace 拦裸写，prettier 会把字符串里的裸全角空格当
// 可删空白吃掉。
const FULL_WIDTH_SPACE = '\u3000';

/**
 * 【2026-10-25】★ 提示行的颜色（琥珀）。操作者反馈「玩家未必知道那颗星是叫你点它」，
 * 于是主菜单在有引导目标时多打一行说明；用与按钮不同的颜色把它和指令区分开。
 */
const GUIDE_HINT_COLOR = '#FFC46B';

/** FLAG:36 → 子面板绘制函数（其余值回落物品/技能；#395 四支全部真身） */
function draw_panel(active_panel) {
  if (active_panel === 1) {
    draw_have_traps();
    return;
  }
  if (active_panel === 4) {
    draw_dungeon_overview();
    return;
  }
  if (active_panel === 5) {
    draw_dungeon_daily();
    return;
  }
  draw_have_items();
}

// menu_button 自 #73 起集中到 page/components/menu-button.js（本文件原是
// 它的唯一发明方；近似依据与两条 UI 结论的说明都在那边）。

/**
 * 指针越界钳制：主菜单绘制与 EVENTSHOP 链共用的防错处理。
 *
 * 判断条件按 ID 语义移植：ere 侧角色寻址一律用角色 ID（cflag 寻址、
 * 分发注册表同此，#21），「越界」即「不在已加入列表」——序号世界里
 * 「> 角色数 - 1」与它等价，ID 世界里后者才正确（如已加入 [0,31] 时
 * ID 31 合法而 31 > 角色数 - 1 会误杀）。-1（未选中）不在列表里，落进
 * 重置分支也只是 -1 → -1 的空操作，与「只钳上界」的行为一致。
 */
function reset_out_of_range_pointers() {
  const added = era.getAddedCharacters();
  // TARGET 不在已加入列表 → TARGET = -1
  if (!added.includes(era_flag.target)) {
    era_flag.target = -1;
  }
  // ASSI 不在已加入列表 → ASSI = -1
  if (!added.includes(era_flag.assi)) {
    era_flag.assi = -1;
  }
  // 旧自动档可能把同一人存进两席。仅清理无效记录，避免回合结算再次还原。
  const last_target = era.get('flag:1');
  const last_assi = era.get('flag:2');
  if (last_target > 0 && !added.includes(last_target)) era.set('flag:1', -1);
  if (last_assi > 0 && (last_assi === last_target || !added.includes(last_assi))) {
    era.set('flag:2', -1);
  }
  if (era_flag.target_record > 0 && !added.includes(era_flag.target_record)) {
    era_flag.target_record = -1;
  }
  if (era_flag.assi_record > 0 &&
      (era_flag.assi_record === era_flag.target_record || !added.includes(era_flag.assi_record))) {
    era_flag.assi_record = -1;
  }
}

/**
 * draw_main_menu 的防御性修正全集：编号越界、目标与助手指向同一人、
 * 或所指角色处于不可选中态（CFLAG:x:1 != 0）时重置。对已知缺陷的保底
 * 处理，逐项保留。
 *
 * 角色静态表迁移（#35）完成前实机加不进任何角色，本函数在实机路径上恒把
 * 指针钳回 -1——这是预期，勿为看到效果伪造角色。
 */
function apply_bug_guards() {
  reset_out_of_range_pointers();
  // ASSI == TARGET → ASSI = -1（同一人不能既当目标又当助手）
  if (era_flag.assi === era_flag.target) {
    era_flag.assi = -1;
  }
  // TARGET >= 1 且 CFLAG:TARGET:1 != 0 → TARGET = -1（CFLAG:x:1 的
  // 1 = 不可选中态；角色 0 是魔王，不在其列。读未声明序号得 undefined，
  // 包装层风格 || 0 处理缺值，#13）
  if (
    era_flag.target >= 1 &&
    ((era.get(`cflag:${era_flag.target}:1`) || 0) !== 0 ||
      ptj_dispatch_state(era_flag.target).active)
  ) {
    if ((era.get('flag:1') || 0) === era_flag.target) {
      era.set('flag:1', -1);
    }
    era_flag.target = -1;
  }
  // ASSI >= 1：同上
  if (
    era_flag.assi >= 1 &&
    ((era.get(`cflag:${era_flag.assi}:1`) || 0) !== 0 ||
      ptj_dispatch_state(era_flag.assi).active ||
      (era.get(`cflag:${era_flag.assi}:9343`) || 0) === 1)
  ) {
    if ((era.get('flag:2') || 0) === era_flag.assi) {
      era.set('flag:2', -1);
    }
    era_flag.assi = -1;
  }
}

/**
 * A：可选的奴隶数（主菜单 A/B 计数段之 A）。
 *
 * 判断条件：已加入角色中 CFLAG:x:1 == 0（未占用）且 x != 0（排除魔王
 * 自己）的计数。渲染指令面板前算出，usershop（page-shop.js）的
 * 100/496/497 检查也读它；渲染与分发两次求值之间无写入路径，分发时
 * 重算等价。
 *
 * ere 侧按角色 ID 寻址（#21），计数语义不变。B（CFLAG:x:0 > 0 的已调教
 * 计数）由下方 [106] 贩卖奴隶入口消费。
 *
 * @returns {number}
 */
function count_selectable_slaves() {
  return era
    .getAddedCharacters()
    .filter(
      (id) =>
        id !== 0 &&
        (era.get(`cflag:${id}:1`) || 0) === 0 &&
        !ptj_dispatch_state(id).active,
    ).length;
}

/**
 * 状态行：顶部双线 + 一行右对齐粗体的年月日/时段/所持金。
 * 数值全部读真实变量（包装层，#23 验收）。第 N 年的 N = DAY/365 的整数
 * 除法（DAY 非负 → Math.floor 等价）；「第 N 日」显示 DAY+1。
 */
function draw_status_line() {
  // 顶部双线（全宽 ═）。引擎 drawLine 的 content 是分隔线中央的标签
  // 文字、不是线型字符（app.asar 实证：el-divider 的 border-style 只有
  // solid/dashed），故以 isSolid 近似双线、默认虚线近似单线；逐字比对归 #9。
  era.drawLine({ isSolid: true });

  era.setAlign('right'); // 仅本行右对齐
  const fragments = [
    {
      // 行首两枚全角空格，随后
      // 第{DAY/365}年+全角空格+{DAY:1}月{DAY:2}日（第{DAY+1}日）
      content: `${FULL_WIDTH_SPACE}${FULL_WIDTH_SPACE}第${Math.floor(era_flag.day_count / 365)}年${FULL_WIDTH_SPACE}${era_flag.month}月${era_flag.date}日（第${era_flag.day_count + 1}日）`,
      fontWeight: 'bold', // 整行粗体，片段级携带
    },
  ];
  // DAY:2 == 15 → 追加黄色《满月》（'yellow' 是合法 CSS 颜色名，文本
  // 片段的 color 直通 span 样式，app.asar 实证）
  if (require('#/system/equip/weapon-restore').is_full_moon_window(era_flag.day_count)) {
    fragments.push({
      content: '《满月》',
      color: 'yellow',
      fontWeight: 'bold',
    });
  }
  // TIME == 0 → 上午、否则 → 下午（前导的半角空格是有意保留的版式）；
  // 随后两枚全角空格 + (所持金：{MONEY} pts.) + 两枚全角空格
  fragments.push({
    content: ` ${era_flag.time === 0 ? '上午' : '下午'}${FULL_WIDTH_SPACE}${FULL_WIDTH_SPACE}(金币：${era_flag.money} G)${FULL_WIDTH_SPACE}${FULL_WIDTH_SPACE}`,
    fontWeight: 'bold',
  });
  era.print(fragments);
  era.setAlign('left'); // 还原，后续行左对齐
}

/**
 * 指令面板不可用项的占位格：灰色 [---] 文本，不可点、仍占一格——各列对齐
 * 不因可用性漂移。
 * @returns {{content: string, config: {color: string}}} 文本占位格
 */
function dim_slot() {
  return { content: '[---]', config: { color: MENU_BUTTON_DIM_COLOR } };
}

/**
 * 威望条的显示上限。与「地城日常」面板的钳制位同值（EX_FLAG:99 平时
 * ≤ 100，只有从不切到该面板时才可能超出，超出部分条不再增长、以缀文
 * 显示实际值）。
 */
const PRESTIGE_BAR_MAX = 100;

/**
 * draw_maou_bars：魔王（角色 0）的体力／气力／威望条。地城概况与侵略页共用。
 *
 * 三条各自独占一行：引擎的 progress 格在 barWidth ≥ 24 时会把条后文字列
 * 整列藏掉（chara-bars.js 文件头的硬约束），三条挤一行会窄到看不见
 * (cur/max) 数值，故不做并排。
 */
function draw_maou_bars() {
  life_bar(0);
  vital_bar(0);
  const prestige = era_exflag.prestige || 0;
  print_base_bar(
    '威望',
    Math.min(prestige, PRESTIGE_BAR_MAX),
    PRESTIGE_BAR_MAX,
    {
      value_width: 4,
      suffix: prestige > PRESTIGE_BAR_MAX ? `（实${prestige}）` : '',
    },
  );
}

/**
 * draw_maou_status：标题行 + 魔王三条状态（体力／气力／威望）。
 *
 * 地城概况顶部与侵略页共用同一块：侵略要花魔王的气力、威望还直接影响
 * 出兵效率，玩家在出兵前需要看到这两个数（2026-10-25 操作者要求）。
 */
function draw_maou_status() {
  era.print([{ content: `${FULL_WIDTH_SPACE}▌魔王当前的状态`, fontWeight: 'bold' }]);
  draw_maou_bars();
}

/**
 * draw_couple_row：当前调教目标／助手的名牌（498/499，点进个别信息页）
 * 与两人各自的状态条（体力／气力，条内带「目标／助手」前缀）。
 *
 * 未选定时（指针 < 1 或不在已加入列表）出灰色文本占位格——仍占一格、
 * 不可点（页面上有按钮时引擎拒收白名单外输入，占位格不会误触 498/499
 * 的分发支）。
 */
function draw_couple_row() {
  const added = era.getAddedCharacters();
  const name_cell = (cid, accelerator) => {
    if (cid < 1 || !added.includes(cid)) {
      return {
        content:
          accelerator === 498
            ? '▌当前目标：未指定'
            : '▌当前助手：亲自上阵（无）',
        config: { color: MENU_BUTTON_DIM_COLOR },
      };
    }
    const color = require('#/utils/hero-rarity').get_hero_name_color(cid);
    const cfg = { helpKey: 'character' };
    if (color) cfg.color = color;
    return [accelerator, `▌${chara_callname(cid)}`, cfg];
  };
  print_button_grid(
    [name_cell(era_flag.target, 498), name_cell(era_flag.assi, 499)],
    2,
  );
  // 【2026-10-25 操作者真机验收】主菜单顶部改显示**调教目标**的体力／气力
  // （这两条是这个界面最常看的）；魔王自己的三条挪去了「地城概况」页。
  // 助手的两条仍不画——三组全摆会把按钮顶出屏幕（实测一屏 31 行 @22px）。
  if (era_flag.target >= 1) {
    life_bar(era_flag.target, '目标 ');
    vital_bar(era_flag.target, '目标 ');
  }
}

/**
 * 绘制据点主菜单。
 *
 * 本函数只输出、不清屏，整屏清空归调用方的换屏（#723 起 page-shop.js 的
 * show_shop 每轮 change_screen 后调到这里，ADR-0009）。重绘只发生在玩家
 * 交互之后——调用点在 page-shop.js 的商店轮。逐行重绘抑制（防闪烁用）
 * 在 ere 无对应语义，不镜像。
 */
/**
 * draw_sections：按 `data/menu-sections.js` 的分层把指令面板画成分段网格。
 *
 * 下标约定：`panel` 的第 i 项对应 `PANEL_ORDER[i]`。不可用的入口 push 的是
 * 不带编号的 `[---]` 占位格，但**仍占一格**，所以下标稳定；长度不一致说明
 * 有人加了按钮却没登记顺序表，此时退回旧的单一网格——宁可少一层，不许丢按钮。
 *
 * ⏳ 前缀只加在 `TURN_ACTIONS` 里的入口（确认占一个时段的），用来回答新手
 * 最常见的问题：「点一下会不会白白过掉半天」（0.5.0 需求 1b）。
 *
 * @param {Array} panel 指令面板条目（按钮三元组或占位格）
 * @param {{acc:number, line:string, urgent:boolean}|null} [advice] 今日推荐（无则为 null）
 */
function draw_sections(panel, advice = null) {
  const guide_acc = guide_target_acc();
  // 【2026-10-25】★ 有两个来源：引导主线指向的入口，或露露姆的今日推荐。
  // 两者互斥（引导未走完只出引导、走完后只出推荐）。
  const star_acc = guide_acc !== 0 ? guide_acc : advice ? advice.acc : 0;
  if (panel.length !== PANEL_ORDER.length) {
    // 兜底：顺序表与页面不同步，退回旧版单网格（不丢按钮，只是不分层）
    print_button_grid(panel, 3);
    print_advice_line(advice, guide_acc);
    return;
  }
  const home = new Map();
  for (const sec of SECTIONS) {
    for (const acc of sec.accs) home.set(acc, sec.title);
  }
  for (const sec of SECTIONS) {
    const items = [];
    panel.forEach((item, i) => {
      if (home.get(PANEL_ORDER[i]) !== sec.title) return;
      if (!Array.isArray(item)) {
        // 【2026-10-25】分段网格里**不画占位格**：占位格原本是为了让「单一网格」
        // 的各列与入口顺序对齐；分段之后每段自成一组、对齐没有意义，留着只是
        // 空耗行（一屏 31 行 @22px，省一行是一行）。
        return;
      }
      const [acc, label, cfg] = item;
      // 【0.5.0】占时段的入口用**文字后缀**标记，不用 ⏳：真机上 ⏳ 走的是彩色
      // emoji 字体，画出来像个红色叉号，跟「出错了」撞脸（04:40 截图实证）。
      let shown = TURN_ACTIONS.includes(acc) ? `${label}（费时）` : label;
      // 【0.5.0 需求 6】引导主线 / 今日推荐指向哪一枚，就给它加 ★
      if (acc === star_acc) shown = `★${shown}`;
      const merged_cfg = {
        ...(cfg || {}),
        ...(sec.color && !(cfg && cfg.color) ? { color: sec.color } : {}),
      };
      items.push([acc, shown, merged_cfg]);
    });
    if (items.length === 0) continue;
    // 【2026-10-25 操作者要求】大类之间画分割线（第一段前面不画）
    if (sec.divided) era.drawLine();
    era.print([
      {
        content: `${FULL_WIDTH_SPACE}▌${sec.title}`,
        fontWeight: 'bold',
        ...(sec.color ? { color: sec.color } : {}),
      },
    ]);
    print_button_grid(items, 3);
  }
  print_advice_line(advice, guide_acc);
  // 调试用（`--dsh-guide-debug` 启动才出现）：把引导状态直接打在菜单底部
  if ((process.argv || []).includes('--dsh-guide-debug')) {
    era.print(`[guide] step=${guide_step()} target=${guide_acc}`);
  }
  // 【2026-10-25】推荐系统的调试口：每条规则的当前得分（默认不出）
  if ((process.argv || []).includes('--dsh-advice-debug')) {
    try {
      for (const line of require('#/system/lulum-advice').debug_lines()) {
        era.print(line);
      }
    } catch (_) {
      /* 调试层 */
      log_caught_error('page/page-main-menu:draw_sections', _);
    }
  }
  // 【0.5.0 需求 2】行数尺入口：只在 `--dsh-line-ruler` 启动时出现（默认不画）
  if ((process.argv || []).includes('--dsh-line-ruler')) {
    print_button_grid([[995, '行数尺', { title: '数一屏放得下几行（调试用）' }]], 3);
  }
}

/**
 * 菜单最后一句：引导 ★ 说明 / 露露姆今日推荐（互斥，只占一行）。
 * @param {{acc:number, line:string, urgent:boolean}|null} advice
 * @param {number} guide_acc
 */
function print_advice_line(advice, guide_acc) {
  if (guide_acc !== 0) {
    // 【2026-10-25 操作者要求】★ 的说明——玩家未必知道那颗星是「该点这个」
    era.print('★ 是露露姆请您这一步点击的入口。点进去看一眼再退回来，露露姆就接着往下讲♪', {
      color: GUIDE_HINT_COLOR,
    });
    return;
  }
  if (advice && advice.line) {
    // 紧急（迎击/快没气力）用警示黄，普通用与引导同一层的暖色
    era.print(advice.line, {
      color: advice.urgent ? '#FFD75E' : GUIDE_HINT_COLOR,
    });
  }
}

function draw_main_menu() {
  return with_deferred_flush(() => {
  set_scene(SCENE.MAIN);
  // 立绘/头像兜底清理（#P1）：调教结束走 era.endTrain() 直接回主菜单，
  // 中间没有我们的代码可以插，而 overlay 那层不归 setBack 管、不会自己消失。
  // 主菜单每轮都过这里，顺手清掉最省事。
  // （不在 set_scene 里挂钩子：scene-background ← character-portrait 已经
  //   单向依赖了，反向 require 会成环。）
  detach_overlay();
  // set_scene统一切换BGM；相同曲目的页面重绘不会重播。
  apply_bug_guards();

  draw_status_line();
  // 【2026-10-25 操作者真机验收】魔王（角色 0）的体力／气力／威望三条**不在主菜单画**，
  // 挪到「地城概况」页（`draw_dungeon_overview`）——主菜单顶部改回显示**调教目标**的
  // 体力／气力，那才是这个界面最常看的两条。

  // （0.5.0 精简：状态条与目标行之间不再画分隔线，省一行）

  // 第一组入口：调教目标（496）/ 助手（497），两枚同行（原版 MENU_BUTTON
  // 间以定宽空格隔开打在同一行，#717 恢复同行）。明暗判断条件：亮当且
  // 仅当指针 >= 1（-1 未选中、0 是魔王，都算未选中）。
  menu_button_row(
    [
      ['调教目标', 496, era_flag.target < 1, { helpKey: 'target-select' }],
      ['助手', 497, era_flag.assi < 1, { helpKey: 'assi-select' }],
    ],
    2,
  );

  // 当前目标／助手的名牌（498/499）与目标的体力气力条。原先这段留空
  // （注释写「随角色数据工单」）：选完人回主菜单看不见选的是谁。分发侧
  // 498/499 早已在 page-shop.js 接好，这里只补渲染。
  draw_couple_row();

  // （0.5.0 精简：原分隔线删除——下方五段各有标题，省一行）

  // 第二组入口：四个信息面板切换钮（500/501/504/505），四枚同行。
  // 【2026-10-25 操作者要求】给这一组单独一个白字小标题——玩家原来不知道
  //   这四个按钮是「查阅」用的、与下面四段行动是什么关系。
  const active_panel = era.get('flag:36') || 0;
  era.print([
    {
      content: `${FULL_WIDTH_SPACE}▌查阅面板（不占时段）`,
      fontWeight: 'bold',
      color: '#7EC8FF',
    },
  ]);
  menu_button_row(
    [
      ['物品/技能', 500, active_panel !== 0, { helpKey: 'items', color: '#7EC8FF' }],
      ['持有陷阱', 501, active_panel !== 1, { helpKey: 'traps', color: '#7EC8FF' }],
      ['地城概况', 504, active_panel !== 4, { helpKey: 'dungeon', color: '#7EC8FF' }],
      ['地城日常', 505, active_panel !== 5, { helpKey: 'dungeon-daily', color: '#7EC8FF' }],
    ],
    4,
  );

  // 四个子面板的分发（FLAG:36 → 专用函数，其余值 → 物品/技能）。
  // 四支自 #180/#395 起全部真身（draw_panel 内分发）。
  // 【0.5.0 需求 2】内嵌面板改成独立页（show_panel_page，由 page-shop 的
  //   500/501/504/505 分支进入）：主菜单一屏 28 行，内嵌面板要占 4-6 行，
  //   会把「主要行动」挤到屏幕外。四个切换钮仍在上面，active_panel 只用来标亮。

  // （0.5.0 精简：原「▌Commands」总标题与分隔线删除——五段标题已足够分层，省两行）

  // A/B 计数：A（可选奴隶数）已前移为 count_selectable_slaves，
  // B（被调教过的奴隶数）在下方 [106] 入口消费。
  //
  // 指令面板 20 项（[100]-[112]、[120]、[199]、[200]、[300]、[777]、[888]、[998]）
  // 按每行 3 列排（原版 PRINTLCD 每 3 个换行，#717 恢复）；不可用项以
  // 灰色 [---] 文本格占位、仍占一格，各列对齐不因可用性漂移。
  //
  // [100] 调教 —— #24 起第一个接入的入口：分发本体在 page-shop.js 的
  // usershop，调教域自 #44/#45/#47 起可用。这里原是列排版纯文本配键盘
  // 输入，ere 侧改按钮（PR #53 通则：纯文本行在实机上点不动）；正文不写
  // [100] 前缀，交给引擎的 showAcc 拼（PR #30）。A == 0 时退化为灰色
  // `[---]` 占位、不可选，以同色不可点文本呈现。
  //
  // 没有这一枚按钮，调教入口在实机上根本不存在——select_target 只能经
  // [496] 选人、选完仍回主菜单，玩家无从进入调教（实机撞见）。
  const panel = [];
  if (count_selectable_slaves() > 0) {
    panel.push([100, '调教', { helpKey: 'training' }]);
  } else {
    panel.push(dim_slot());
  }

  // [101] 能力显示 —— chara_info()（#391 起真身，page/page-chara-info.js）。
  // 检查「已加入角色数 >= 1」：魔王自身即角色 0，恒真——保留这个恒真检查，
  // 不发明可用性规则（同 [109]/[200]/[300] 的处理原则）。
  if (era.getAddedCharacters().length >= 1) {
    panel.push([101, '能力显示', { helpKey: 'character' }]);
  } else {
    panel.push(dim_slot());
  }

  // [102] 地下城 —— 指令面板里第五个接通的真身入口（#180）：
  // 分发在 page-shop.js 的 usershop（dungeon_info2 真身，ere/page/
  // page-dungeon-info2.js）。无条件渲染（不带可用性检查）。写法同 [100]：
  // 列排版文本改按钮（PR #53），正文不写 [102] 前缀（PR #30）。
  // 【2026-10-21 封存 2D 地城模式】原文案按 FLAG:502 切「地下城 / 场子」
  // （_DRAW_MAINMENU.ERB:220-226），模式封存后恒为「地下城」——不再读
  // flag:502，旧存档残留 1 也不会把按钮改成「场子」却指向普通界面。
  panel.push([102, '地下城', { helpKey: 'dungeon' }]);

  // [103] 处刑 —— batch_execution()（#543 起真身，ere/event/event-execution-batch.js）；检查 A > 0
  // （同 [100]/[104]，不发明可用性规则）。
  if (count_selectable_slaves() > 0) {
    panel.push([103, '处刑', { helpKey: 'execution' }]);
  } else {
    panel.push(dim_slot());
  }

  // [104] 迎击 —— intercept()（#397 起真身，page/page-intercept.js）；检查 A > 0。
  if (count_selectable_slaves() > 0) {
    panel.push([104, '迎击', { helpKey: 'battle' }]);
  } else {
    panel.push(dim_slot());
  }

  // [105] 能力值提升 —— ability_up()（#397 起真身，page/page-ability-up.js）。
  // 可用性判断条件整段是注释态，故无条件渲染——不补一个被关掉的
  // 检查。
  panel.push([105, '能力值提升', { helpKey: 'growth' }]);

  // [106] 贩卖奴隶。B > 0 时显示按钮；B 只看
  // CFLAG:0（是否达到出售资格），实际列表再排除濒死/影子/占用角色。
  const sellable_count = era
    .getAddedCharacters()
    .filter(
      (cid) => cid !== 0 && chara(cid).stronghold.出售与助手资格 > 0,
    ).length;
  if (sellable_count > 0) {
    panel.push([106, '贩卖奴隶', { helpKey: 'sale' }]);
  } else {
    panel.push(dim_slot());
  }

  // [107] 购物 —— #395 置位、#399 起本体也是真身：BOUGHT = 1
  // （分发在 usershop 的 107 分支），下一轮 show_shop 据此跳过主菜单、
  // 整屏画 item_shop（BOUGHT ≥ 54 时画 item_shop_trap，两个本体分别在
  // page/page-item-shop.js 与 page-shop-trap.js）。无条件渲染——没有这枚
  // 按钮，道具商店在实机上进不去（同 [200]/[300] 的 #137 教训）。
  panel.push([107, '购物', { helpKey: 'shopping' }]);

  // [108] 换装 —— tailor_main()（#397 起真身，page/page-tailor.js）；
  // 检查 A > 0 && FLAG:37 == 1（FLAG:37 未落表前未声明读值 undefined →
  // || 0 → 恒不成立，落表后随设定生效）。
  if (count_selectable_slaves() > 0 && (era.get('flag:37') || 0) === 1) {
    panel.push([108, '换装', { helpKey: 'clothes' }]);
  } else {
    panel.push(dim_slot());
  }

  // [109] 侵略 —— 指令面板里第二个接通的真身入口：分发在 page-shop.js
  // 的 usershop（#117 起 invasion 真身 + begin(STATE.TURNEND) 真转场）。
  // 无条件渲染（不像 [100] 有 A > 0 检查）——不发明可用性规则。写法同
  // [100]：列排版纯文本配键盘输入改为按钮（PR #53 通则：纯文本行在实机
  // 上点不动）；正文不写 [109] 前缀，交给引擎的 showAcc 拼（PR #30）。
  //
  // 没有这一枚按钮，整条侵略线（#117/#118/#120）在实机上入口不存在——
  // 引擎的 input() 只收已打印按钮的快捷键，键入 109 一律「输入不合法」
  // （#129 实机撞见；夹具的 set_inputs 照单全收，验不出这类缺口，防复发
  // 校验见 #130）。
  panel.push([109, '侵略', { helpKey: 'invasion' }]);

  // [110] 实验室 —— secret_labo()（#398 起真身，page/page-shop-labo.js）；
  // 检查 TALENT:0:325 == 1（魔王的魔界知识，与 usershop 110 分支的分发检查
  // 同源）。
  if ((era.get('talent:0:325') || 0) === 1) {
    panel.push([110, '实验室', { helpKey: 'laboratory' }]);
  } else {
    panel.push(dim_slot());
  }

  // [111] 设施·设备：v0.6.4 起常驻开放（内含【魔城领地·炼金工坊与采集园】及牧场/博物馆/录像架）。
  panel.push([111, '设施/设备', { helpKey: 'facilities' }]);

  // [113] 魔界银行 / [114] 打工 —— G4（MW `MOD/MAKAIGINKOU v2.03v1` +
  // `MOD/PartTimeJob`）的真身入口。
  // 【2026-10-25 操作者真机验收】原先合成一个 `[112] 魔界银行·打工`，
  //   但**银行不花时段、打工要花一个时段**，语义是两件事 ⇒ 拆号：
  //   [113] 银行（存取款・贷款・利息，不占时段）、[114] 打工（介绍所，占时段）。
  //   112 保留为兼容入口（老档/手输仍能进合并页，见 page-shop 的 112 分支）。
  // v0.8.4-r1：恢复 [113] 魔界银行（基础存款/取款，置于次要行动）与 [114] 打工
  panel.push([113, '魔界银行', { helpKey: 'bank' }]);
  panel.push([114, '打工', { helpKey: 'work' }]);
  // [115] 审讯·内殿 —— 0.6.3 集中全部耗半日子行动（审讯/剧场/孕育/结婚/远征督战/诱饵鸣钟）
  if (era.getAddedCharacters().length >= 1) {
    panel.push([115, '审讯/内殿', { helpKey: 'halfday-hub' }]);
  } else {
    panel.push(dim_slot());
  }

  // [116] 露露姆的账本 —— v1.2.4 每日流水与近7日收支明细（不占时段）
  panel.push([116, '露露姆的账本']);

  // [120] 召唤 —— monster_shop()（#399 起真身，page/page-monster-shop.js）；
  // 无条件渲染。
  panel.push([120, '召唤', { helpKey: 'monsters' }]);

  // [199] 休息（回合结束）—— #395 起真身：内联文本 + FLAG:9 +=5
  // （发税日收入加成，不是罚钱）+ begin(STATE.TURNEND)，分发在 page-shop.js 的
  // usershop。无条件渲染——做完这一枚，引擎里第一次能把回合推过去（硬约束八）。
  panel.push([199, '休息', { helpKey: 'time-economy' }]);

  // [200] 保存 / [300] 读取 —— 指令面板里第三、四个接通的真身入口：
  // 分发在 page-shop.js 的 usershop（200 → save_game、300 → load_game，
  // #136 接通）。两钮前均无检查、无条件渲染（同 [109] 的处理，不发明
  // 可用性规则）。正文不写 [200]/[300] 前缀，交给引擎的 showAcc 拼
  // （PR #30）。
  // 缺了这两枚，据点侧存/读档入口在实机上不存在——引擎的 input() 只送达
  // 已打印按钮的快捷键，#136 分发侧虽已接真身，渲染侧从未画过按钮，实机
  // 验收当场撞出（#129 同型复现，#136 的勘误评论移交 #137）。存读档是
  // 菜单中枢功能，与调教/侵略不同，按钮随分发真身一起实现。
  panel.push([200, '保存', { helpKey: 'saves' }]);
  panel.push([300, '读取', { helpKey: 'saves' }]);

  // [777] 设定 —— config_menu()（#463 起真身，page/page-config.js）；无条件渲染。
  panel.push([777, '设置', { helpKey: 'settings' }]);

  // [888] 通信 —— maounet()（真身，#350）；无条件渲染——分发真身早已
  // 接通（#350），渲染侧此前从未画过按钮，跨作品数据交换入口在实机上
  // 因此不存在（同 [200]/[300] 的 #137 教训）。
  // 入口在实机上因此不存在（同 [200]/[300] 的 #137 教训）。
  panel.push([888, '通信', { helpKey: 'communication' }]);
  panel.push([MAIN_TUTORIAL_ACC, '魔王调教典', { helpKey: 'interface' }]);
  // [997] 悬赏（2026-10-24 P1）：魔界议会告示板（page/page-quest.js）。
  // 主菜单语境下 997 空闲（店内 997/998 是另一屏上下文）。
  panel.push([997, '悬赏', { helpKey: 'quest' }]);
  // [996] 实绩（2026-10-24 P3）：功勋录（四图鉴 + 实绩墙 + 魔玉余额）
  panel.push([996, '成就', { helpKey: 'achievement' }]);
  // 【2026-10-25】露露姆的今日推荐：只推荐本屏真实存在的入口（★ 也打在同一枚上），
  // 引导未走完时不显示（菜单最后一句仍归引导的 ★ 说明）。
  let advice = null;
  try {
    const available = new Set();
    for (const item of panel) {
      if (Array.isArray(item)) available.add(item[0]);
    }
    advice = require('#/system/lulum-advice').select(available);
  } catch (_) {
    advice = null; // 增益层：推荐坏了不能把主菜单带崩
  }
  draw_sections(panel, advice);
  try {
    emit_hub_ui(panel, advice);
  } catch (err) {
    log_caught_error('page/page-main-menu:emit_hub_ui', err);
  }

  // （0.5.0 精简：底部双线删除，省一行）
  });
}

/** 道具名（Item.yml 登记名） */
function item_name(id) {
  return era.get(`itemname:${id}`) ?? '';
}

/**
 * 5 列一行的道具网格步进（draw_have_items 两段 + draw_have_traps 一段
 * 共用，结构相同，仅遍历的 id 范围不同）。
 * 持有数 > 0 才占列；列数到 5 时先补一个全角空格（FULL_WIDTH_SPACE）
 * 换行，再继续本次判定——即使本格是空位也会触发换行（判断条件在遍历
 * 前置检查，不在打印之后）。
 *
 * @param {{ line: string, column: number }} state 跨调用累积的当前行文本
 *   与已占列数（调用方在段边界处自行决定是否清空——draw_have_items 的
 *   item91 特例会带着未清空的 line 进入第二段，见该函数头注）
 * @param {number} id 道具 ID
 */
function append_item_slot(state, id) {
  if (state.column >= 5) {
    era.print(`${state.line}${FULL_WIDTH_SPACE}`);
    state.line = '';
    state.column = 0;
  }
  const count = era.get(`item:${id}`) || 0;
  if (count <= 0) {
    return;
  }
  if (state.column === 0) {
    state.line += NBSP.repeat(2);
  }
  state.line += `${FULL_WIDTH_SPACE}${pad_display(`${item_name(id)}(${count})`, 18)}`;
  state.column += 1;
}

/**
 * draw_have_items（#395 起真身）：物品/技能面板（FLAG:36 == 0）。
 *
 * 头行：技巧 Lv（ABL:MASTER:12）+ 所持知识四枚标签
 * （TALENT:MASTER:55/325/327/328，对应调合/魔界/淫魔/魔虫）。几项内容在
 * 同一输出行上、一次 print 拼出（不逐项换行）。
 *
 * 旧道具枚举段整段是注释态（死码），不移植。
 *
 * 两段 5 列网格（ids 0-58 与 ids 300-339）+ 装饰的戒指（item 91）特例：
 * 戒指文本不换行，与第二网格的首个道具共享同一输出行（无戒指时该行就是
 * 第二网格自己的首行）。append_item_slot 维护跨段共享的 { line, column }
 * 累积态，保留这个接续关系（戒指文本与第二网格首行共享同一显示行）。
 */
function draw_have_items() {
  const knowledge_tags = [
    [55, '【调合知识】　'],
    [325, '【魔界知识】　'],
    [327, '【淫魔知识】'],
    [328, '【魔虫知识】'],
    [384, '【工程知识】'],
  ]
    .filter(([id]) => (era.get(`talent:0:${id}`) || 0) === 1)
    .map(([, label]) => label)
    .join('');
  era.print(
    `${FULL_WIDTH_SPACE}技巧Lv： Lv${era.get('abl:0:12') || 0}${FULL_WIDTH_SPACE}${FULL_WIDTH_SPACE}所持知识： ${knowledge_tags} `,
  );

  const state = { line: '', column: 0 };
  for (let id = 0; id <= 58; id += 1) {
    append_item_slot(state, id);
  }
  era.print(`${state.line}  `);

  state.line = '';
  state.column = 0;
  const ring_count = era.get('item:91') || 0;
  if (ring_count > 0) {
    state.line = `${item_name(91)}(${ring_count}) `;
  }
  for (let id = 300; id <= 339; id += 1) {
    append_item_slot(state, id);
  }
  era.print(`${state.line}  `);
}

/**
 * draw_have_traps（#395 起真身）：持有陷阱面板（FLAG:36 == 1）。无头行，
 * 单一 5 列网格（ids 59-89，与 draw_have_items 同构，见 append_item_slot
 * 文件头）。
 */
function draw_have_traps() {
  const state = { line: '', column: 0 };
  for (let id = 59; id <= 89; id += 1) {
    append_item_slot(state, id);
  }
  era.print(`${state.line}  `);
}

/**
 * draw_dungeon_overview：地城概况信息面板（FLAG:36 == 4）。
 *
 * 头行读数（迷宫 Lv / 陷阱 Lv / 勇者初期 Lv）+ 逐层的部下/勇者/迎击/设施
 * 一览（每层一枚 [520+n] 按钮，usershop 的 521-530 分支 → show_floor
 * 阶层信息，#548 起真身）
 * + 尾部统计行。
 *
 * 计数桶用局部数组承载；隔层的两枚按钮排版归一为每层一枚——快捷键
 * 集合不变（521-530 全覆盖）；等宽字体与定宽填充不镜像（showAcc 折叠
 * 正文空白，PR #30）。
 *
 * @returns {void}
 */
function draw_dungeon_overview() {
  // 【2026-10-25 操作者真机验收】魔王（角色 0）的体力／气力／威望三条挪到这一页顶部，
  // 并且**加一行白字标题**说明这是魔王自己的状态（不然像是地城的数）。
  // 同一块现在也画在侵略页（侵略前要看到气力与威望），见 draw_maou_status。
  draw_maou_status();
  // 头行读数：CFLAG:0:9（迷宫 Lv，魔王侧）、EXP:0:80（迷宫经验）、
  // FLAG:85（陷阱 Lv）、FLAG:60+1（勇者初期 Lv 的修正量 +1）
  era.print(
    `${FULL_WIDTH_SPACE}迷宫Lv： Lv${era.get('cflag:0:9') || 0} (经验值： ${era.get('exp:0:80') || 0})\u3000\u3000陷阱Lv：Lv${era.get('flag:85') || 0}\u3000\u3000现在的勇者初期Lv： Lv${require('#/dungeon/dungeon-lvup').get_effective_hero_base_lv() + 1}`,
  );
  try {
    const { get_homefront_wife_boons } = require('#/chara/chara-category');
    const { get_economy_tax_breakdown } = require('#/chara/combat-aura-summary');
    const boons_ov = get_homefront_wife_boons();
    const econ_ov = get_economy_tax_breakdown();
    era.print([
      {
        content: `${FULL_WIDTH_SPACE}★ 后方光环：${boons_ov.active_wives.length > 0 ? boons_ov.active_wives.join(' / ') : '无（伴侣留守且陷落激活）'}`,
        color: boons_ov.active_wives.length > 0 ? '#ffd787' : '#aaaaaa',
        title:
          boons_ov.summary_text ||
          '后方伴侣（玛奥/莉莉/菲娅/露露姆）留守魔王城且陷落时，为全军提供弹药+2、战后回血回气8%、受HP与士气伤害-8%、先攻+1、士气崩溃活捉宝珠+50%光环。',
      },
      {
        content: `\u3000|\u3000当月税率：${econ_ov.tax_summary}\u3000|\u3000威望统帅：${econ_ov.prestige_tier}${econ_ov.prestige_mult_str}`,
        color: '#88ddff',
        title: econ_ov.tooltip,
      },
    ]);
    const { get_dungeon_threat_summary } = require('#/dungeon/dungeon-lvup');
    const threat_ov = get_dungeon_threat_summary();
    era.print([
      {
        content: `${FULL_WIDTH_SPACE}${threat_ov.banner_text}`,
        color: threat_ov.verdict_color,
      },
      {
        content: `\u3000|\u3000全军主力均等:Lv.${threat_ov.army.top6_avg_lv}(侵攻+${threat_ov.army.invasion_army_bonus_pct}%)`,
        color: '#88ddff',
      },
    ]);
  } catch (_) {
    log_caught_error('page/page-main-menu:draw_dungeon_overview', _);
  }
  // 统计桶清零 + 两个累计量
  const temp = new Array(100).fill(0);
  let guard_count = 0; // L_近卫（EX_TALENT:x:1 的护卫计数）
  let slave_count = 0; // L_奴隶（非侵攻非9的在场计数）
  // 逐角色统计（魔王 0 排除）
  for (const cid of era.getAddedCharacters()) {
    if (cid === 0) {
      continue;
    }
    const state = era.get(`cflag:${cid}:1`) || 0;
    if (state === 2 || state === 3) {
      if (state === 2) {
        // 1 层以下且攻略度 0 → 「迷宫外」（TEMP:10）；否则按层计数
        const floor = era.get(`cflag:${cid}:501`) || 0;
        if (floor <= 1 && (era.get(`cflag:${cid}:502`) || 0) === 0) {
          temp[10] += 1;
        } else {
          temp[floor] += 1;
        }
        temp[97] += 1; // 勇者总数
      }
      if (state === 3) {
        // 迎击按层计数（索引 +10 与勇者错开）
        temp[(era.get(`cflag:${cid}:501`) || 0) + 10] += 1;
        temp[96] += 1; // 迎击总数
      }
    }
    // 近卫（EX_TALENT:x:1）与奴隶（非侵攻非 9）累计
    guard_count += (era.get(`ex_talent:${cid}:1`) || 0) > 0 ? 1 : 0;
    slave_count += state !== 2 && state !== 9 ? 1 : 0;
  }
  // 逐层一览（Z 扫 100 个怪物槽，每 10 格一层；先算数据，再两列排版）
  // 【#804】原来每层两行（阶层按钮 + 一行长统计），9 层 18 行，一屏放不下。
  //   现在**两列 4+5**（左 1-4 / 右 5-9），每层一格：`N层` + `部/勇/迎 设施`，
  //   5 行排完；图例另起一行。
  let total_minions = 0; // C（部下总数）
  const facility_names = {
    500: '商店街',
    501: '沼泽',
    502: '人类牧场',
    503: '冰室',
    504: '热砂',
    505: '迷宫',
    506: '博物馆',
    507: '娼馆街',
    508: '黄金赌场',
    509: '魔导工坊',
    510: '魅魔温泉',
    511: '暗黑竞技台',
  };
  const floor_rows = [];
  let guard_minions = 0; // 第 10 段（近卫层）的部下数
  for (let floor = 1; floor <= 10; floor += 1) {
    // B = 该层部下数（ITEM:(Z+100) 的 10 格和）
    let floor_minions = 0;
    for (let slot = 0; slot < 10; slot += 1) {
      floor_minions += era.get(`item:${(floor - 1) * 10 + slot + 100}`) || 0;
    }
    total_minions += floor_minions;
    if (floor !== 10) {
      const facility = era.get(`flag:${floor + 349}`) || 0;
      floor_rows.push({
        floor,
        minions: floor_minions,
        hero: temp[floor],
        inter: temp[floor + 10],
        facility: facility_names[facility] ?? '无',
      });
    } else {
      guard_minions = floor_minions; // 近卫层（第 10 段）
    }
  }
  // 图例（写全称「部下 / 勇者 / 迎击 设施」并语义着色）
  era.print([
    { content: `${FULL_WIDTH_SPACE}每格格式：`, color: '#b0bec5' },
    { content: '部下', color: '#98fb98', fontWeight: 'bold' },
    { content: ' / ', color: '#788490' },
    { content: '勇者', color: '#ff5555', fontWeight: 'bold' },
    { content: ' / ', color: '#788490' },
    { content: '迎击', color: '#64ffff', fontWeight: 'bold' },
    { content: '\u3000', color: '#788490' },
    { content: '设施', color: '#ffd787', fontWeight: 'bold' },
  ]);
  // 两列 4+5：左 1-4，右 5-9
  const OVERVIEW_COLS = [
    [1, 5],
    [2, 6],
    [3, 7],
    [4, 8],
    [0, 9],
  ];
  for (const [lf, rf] of OVERVIEW_COLS) {
    const cells = [];
    for (const floor of [lf, rf]) {
      if (!floor) {
        cells.push({ type: 'text', content: '', config: { width: 12 } });
        continue;
      }
      const row = floor_rows[floor - 1];
      const floor_tip = require('#/chara/combat-aura-summary').get_floor_multiplier_tooltip(floor);
      cells.push({
        type: 'button',
        accelerator: floor + 520,
        content: `${floor}层`,
        config: { align: 'left', width: 2, title: floor_tip, color: '#7ec8ff' },
      });
      const spans = [
        {
          content: `${row.minions}`,
          color: row.minions >= 1 ? '#98fb98' : '#5c8a6e',
        },
        { content: '/', color: '#788490' },
        {
          content: `${row.hero}`,
          color: row.hero >= 1 ? '#ff5555' : '#8a5c5c',
          ...(row.hero >= 1 ? { fontWeight: 'bold' } : {}),
        },
        { content: '/', color: '#788490' },
        {
          content: `${row.inter}`,
          color: row.inter >= 1 ? '#64ffff' : '#5c7a8a',
          ...(row.inter >= 1 ? { fontWeight: 'bold' } : {}),
        },
        {
          content: ` ${row.facility}`,
          color: row.facility !== '无' ? '#ffd787' : '#788490',
          title: floor_tip,
        },
      ];
      cells.push({
        type: 'text',
        content: spans,
        config: { align: 'left', width: 10 },
      });
    }
    era.printMultiColumns(cells);
  }
  // 近卫层（第 10 段）：近卫兵 N 体（含护卫计数）+ 迷宫外的勇者 N 人
  era.printButton('近卫兵：', 530, { color: '#ffd700' });
  era.print([
    {
      content: `${guard_minions + guard_count}体`,
      color: guard_minions + guard_count > 0 ? '#98fb98' : '#5c8a6e',
    },
    {
      content: `${FULL_WIDTH_SPACE}${FULL_WIDTH_SPACE}迷宫外的勇者：`,
      color: '#b0bec5',
    },
    {
      content: `${temp[10]}人\u3000`,
      color: temp[10] > 0 ? '#ff5555' : '#8a5c5c',
    },
  ]);
  // 空行 + 统计行（肉便器/展品读 FLAG:83/84，五色语义着色）
  era.print(FULL_WIDTH_SPACE);
  era.print([
    { content: ' 部下统计：', color: '#b0bec5' },
    {
      content: `${total_minions}只`,
      color: total_minions > 0 ? '#98fb98' : '#5c8a6e',
    },
    { content: '，奴隶：', color: '#b0bec5' },
    { content: `${slave_count}人`, color: '#7ec8ff' },
    { content: '，勇者：', color: '#b0bec5' },
    {
      content: `${temp[97]}人`,
      color: temp[97] > 0 ? '#ff5555' : '#8a5c5c',
    },
    { content: '，迎击：', color: '#b0bec5' },
    {
      content: `${temp[96]}人`,
      color: temp[96] > 0 ? '#64ffff' : '#5c7a8a',
    },
    { content: '，肉便器：', color: '#b0bec5' },
    {
      content: `${era.get('flag:83') || 0}个`,
      color: (era.get('flag:83') || 0) > 0 ? '#ff77aa' : '#788490',
    },
    { content: '，展品：', color: '#b0bec5' },
    {
      content: `${era.get('flag:84') || 0}个`,
      color: (era.get('flag:84') || 0) > 0 ? '#ffd787' : '#788490',
    },
  ]);
}

/**
 * draw_dungeon_daily：地城日常信息面板（FLAG:36 == 5）。
 * 威望值（EX_FLAG:99，钳上界 100）与五档评语；尾部接 display_dungeon_daily
 * （#179 起真身——page/page-dungeon-daily.js）。
 *
 * @returns {void}
 */
function draw_dungeon_daily() {
  // 五档评语（保留 >100 超载威望不再硬截回 100；负值无评语）
  let grade = '';
  const prestige = era_exflag.prestige;
  if (prestige <= 20 && prestige >= 0) {
    grade = '【岌岌可危】';
  } else if (prestige <= 40 && prestige > 20) {
    grade = '【动荡不安】';
  } else if (prestige <= 60 && prestige > 40) {
    grade = '【略受质疑】';
  } else if (prestige <= 80 && prestige > 60) {
    grade = '【相安无事】';
  } else if (prestige > 80) {
    grade = '【广受爱戴】';
  }
  era.print(`${FULL_WIDTH_SPACE}威望值：${prestige} ${grade}`);
  // display_dungeon_daily()——#179（H10）起真身
  //（page/page-dungeon-daily.js；随机的三次消费见该文件头）
  display_dungeon_daily();
}

const { register_handler: _reg_main_menu_bus } = require('#/system/event-bus-lite');
_reg_main_menu_bus('page:show_panel_page', (...args) =>
  (module.exports.show_panel_page || show_panel_page)(...args),
);

module.exports = {
  draw_main_menu,
  draw_maou_status,
  show_panel_page,
  reset_out_of_range_pointers,
  count_selectable_slaves,
  draw_dungeon_overview,
  draw_dungeon_daily,
  draw_have_items,
  draw_have_traps,
};
