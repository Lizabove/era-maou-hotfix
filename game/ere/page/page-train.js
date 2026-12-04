/**
 * @file 调教状态画面：SHOW_STATUS 的处理器＋参数条画面 print_palam 的移植
 * （issue #44；#74 起整页为画面组件、参数条换引擎原生进度条；#722 起每轮
 * 换屏后绘制，ADR-0009）。
 *
 * 骨架范围：SHOW_STATUS 的子调用里 SHOW_EQUIP_1/2（#390 实现）与
 * PRINT_CLOTHTYPE（#215 实现）都已换真身（J5 #215 服装与 TEQUIP 建模）；
 * LIFE_BAR/VITAL_BAR（#212，组件在
 * ere/page/components/chara-bars.js）与射精/母乳/触手槽条段（#212 就地
 * 实现）已写真身。其余直线代码（日期行、目标行、绝顶计数、
 * MAXBASE 修正）按表保留。
 *
 * #74 的两条换表现层（比对都在旁边看着——本画面在黄金样本覆盖内）：
 *   - 参数条：手绘 10 格字符条退役，printMultiColumns 的 progress 格承载。
 *     语义值（参数名 + palam 原值）在条内/条后文字里，归一化器零解析直取
 *     （progress 格的条内/条后文字即全部语义）；percentage 纯表现。
 *   - 整页＝一屏：每轮 SHOW_STATUS 先换屏（整屏清空）再绘制。调教循环的
 *     每一轮回到指令菜单都是一屏的开始（ADR-0009）——上一轮的指令结算、
 *     口上叙述留在同一屏里供玩家逐行读完，下一轮换屏时画面只留当前这一屏
 *     的状态、参数与指令列表。
 */

const era = require('#/era-electron');
const { on } = require('#/system/event/registry');
const { change_screen } = require('#/page/components/screen-change');
const {
  life_bar,
  print_base_bar,
  vital_bar,
} = require('#/page/components/chara-bars');
const era_flag = require('#/era-utils/era-flag');
const {
  show_equip_1,
  show_equip_2,
} = require('#/page/components/chara-equip-status');
const { chara_callname, chara_name } = require('#/utils/callname-utils');
const { pad_left } = require('#/utils/display-width'); // #577：对齐补位 NBSP 化
// PRINT_CLOTHTYPE 自 #215（J5）起为真身（ere/page/page-clothtype.js 的
// 串构造：SHOW_STATUS 的【…】包裹段消费）
const { clothtype_text } = require('#/page/page-clothtype');
// PALAMLV/palam_level 自 #45 起集中在 era-utils/palam-level.js（SOURCE_CHECK
// 一族共用）；此处再导出 palam_level 供既有用例继续从本模块取用
const { PALAMLV, palam_level } = require('#/era-utils/palam-level');
// 【#802】每回合清空文本着色上下文（UI 边界，见 text-style.js）
const { reset_styles } = require('#/utils/text-style');
const {
  SCENE,
  resolve_training_scene,
  set_scene,
} = require('#/page/components/scene-background');
const {
  clear_character_portrait,
  set_character_avatar,
} = require('#/page/components/character-portrait');
const { emit_train_status_ui } = require('#/utils/train-ui-payload');
const { log_caught_error } = require('#/utils/safe-catch');

/**
 * 调教页的体力/气力条宽度（格）。默认 16 会把右侧占满，表情框没地方放。
 * 13 格 ≈ 1040px，右边界落在逻辑 x≈1070，右上方腾出 200×200 的表情框位。
 * ⚠ 只影响调教页；主菜单与角色信息页仍用默认 16。
 */
const TRAIN_BAR_WIDTH = 13;

// 参数条的两列分组：左侧是身体反应，右侧是心理状态。
// 参数 ID 仍来自 yml/Palam.yml，这里只改显示顺序和标签，不改结算语义。
// 身体列优先放原作的 C/V/A/B 快感，其后是局部快感与润滑；
// 心理列按静态表 4..13 的既有顺序保留。
// **16「尿道」是本移植新增**（尿道系配套，见 yml/Palam.yml 与
// event/source-check.js 的 source_check_up_urethra），排在局部快感之后、
// 润滑之前 —— 与 source-check 那侧「每部位一条快感轴」的次序一致。
// 【B2，2026-10-16】尾部补 AM 的**按孔润泽轴** `20 Ｖ潤` / `21 Ａ潤`
//   （本作新增；原只有 M 王自己的 `3 润滑`）。放物理轴组（与 `3 润滑` 同类）。
//   ⚠ 这两条**必须**在分组表里 —— `source-axis-probe` 有一条断言钉着
//     「`Palam.yml` 里除「否定(100)」外的每个轴都要出现在参数条分组表里」✓
//     （本次就是它先报出来的：新轴没进表 ⇒ UI 上看不见 ✗）。
const PHYSICAL_PALAM_IDS = [0, 1, 2, 14, 17, 16, 15, 3, 20, 21];
const MENTAL_PALAM_IDS = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
const PHYSICAL_PALAM_LABELS = new Map([
  [0, 'C阴核'],
  [1, 'V私处'],
  [2, 'A肛门'],
  [14, 'B乳房'],
  [17, 'M口部'],
  [16, 'U尿道'],
  [15, 'F局部'],
  [3, '润滑'],
  [20, 'V润'],
  [21, 'A润'],
]);

const PALAM_COLUMN_WIDTH = 12;
const PALAM_PROGRESS_BAR_WIDTH = 14;
const PALAM_VALUE_WIDTH = 6;
const PHYSICAL_PALAM_COLOR = '#3f8dcc';
const MENTAL_PALAM_COLOR = '#a66ac7';
// 旧引擎原作 CSV/_replace.csv 列出的完整 PALAMLV 默认梯子到 LV13。
// 现有 PALAMLV 前 10 档仍是结算事实源；后四档只用于恢复原作
// PRINT_PALAM 的高值显示，不改动任何结算分支。
const PALAM_DISPLAY_THRESHOLDS = [
  ...PALAMLV,
  500_000,
  1_000_000,
  5_000_000,
  10_000_000,
];

function palam_display_level(value) {
  let level = 0;
  while (
    level + 1 < PALAM_DISPLAY_THRESHOLDS.length &&
    value >= PALAM_DISPLAY_THRESHOLDS[level + 1]
  ) {
    level += 1;
  }
  return level;
}

/**
 * 一角色的参数条画面（PRINT_PALAM 的移植）。
 *
 * 渲染规则（#74 换表现层：printMultiColumns 的 progress 格）：
 *   - 参数按 PHYSICAL_PALAM_IDS / MENTAL_PALAM_IDS 分成两列，每列宽 12；
 *   - 条内文字＝参数名，条后显式给出 `LVn 当前值/下一阈值`；
 *   - 进度条显示当前等级内的进度，恢复原作 LV0..LV13 梯子；
 *   - Palam.yml 的 100「否定」是珠侧专用，本页仍不显示。
 *
 * percentage 是**纯表现**：比对两侧归一的语义值＝条后数值（palam 原值），
 * 条形几何（字符条格数 vs 百分比）是纯表现，不进事件流——换渲染字符集
 * 不动语义值（条内/条后文字才是契约）。
 *
 * @param {number} cid 角色 ID（实参 TARGET）
 */
function print_palam(cid) {
  // 【2026-10-17 定稿】回到**最早的单格 progress 布局**（操作者：「GUI 回退回最早的版本吧，
  //   文字别改回去，文字现在是对的」）——名字继续用 6 宽缩写（C阴核/M口腔/U尿道…），
  //   名字在**条内**、`LVn 当前/下一阈值` 在**条旁**。
  const make_cell = (index, color, label) => {
    const value = era.get(`palam:${cid}:${index}`) || 0;
    const level = palam_display_level(value);
    const current_threshold = PALAM_DISPLAY_THRESHOLDS[level];
    const next_threshold = PALAM_DISPLAY_THRESHOLDS[level + 1];
    const percentage =
      next_threshold === undefined
        ? 100
        : (100 * (value - current_threshold)) /
          (next_threshold - current_threshold);
    const value_text = pad_left(String(value), PALAM_VALUE_WIDTH);
    const threshold_text =
      next_threshold === undefined ? 'MAX' : String(next_threshold);
    return {
      type: 'progress',
      percentage,
      inContent: label ?? era.get(`palamname:${index}`) ?? '',
      outContent: `LV${level}  ${value_text}/${threshold_text}`,
      config: {
        barWidth: PALAM_PROGRESS_BAR_WIDTH,
        color,
        height: 22,
        width: PALAM_COLUMN_WIDTH,
      },
    };
  };

  era.printMultiColumns([
    {
      type: 'text',
      content: '◆ 身体反应',
      config: {
        color: PHYSICAL_PALAM_COLOR,
        fontWeight: 'bold',
        width: PALAM_COLUMN_WIDTH,
      },
    },
    {
      type: 'text',
      content: '◇ 心理状态',
      config: {
        color: MENTAL_PALAM_COLOR,
        fontWeight: 'bold',
        width: PALAM_COLUMN_WIDTH,
      },
    },
  ]);

  const rows = Math.max(PHYSICAL_PALAM_IDS.length, MENTAL_PALAM_IDS.length);
  for (let row = 0; row < rows; row += 1) {
    const cells = [];
    const physical = PHYSICAL_PALAM_IDS[row];
    const mental = MENTAL_PALAM_IDS[row];
    if (physical === undefined) {
      cells.push({
        type: 'text',
        content: [{ isBlank: true }],
        config: { width: PALAM_COLUMN_WIDTH },
      });
    } else {
      cells.push(
        make_cell(
          physical,
          PHYSICAL_PALAM_COLOR,
          physical === 15 && era.get(`cstr:${cid}:7`) ? `F${era.get(`cstr:${cid}:7`)}` : PHYSICAL_PALAM_LABELS.get(physical),
        ),
      );
    }
    if (mental !== undefined) {
      cells.push(make_cell(mental, MENTAL_PALAM_COLOR));
    }
    era.printMultiColumns(cells);
  }
}

// SHOW_STATUS 的绝顶计数段：EX:0-5 的方括号行，有任一非零才成行
function print_ex_counters(cid) {
  // 未声明读值 undefined → || 0（#13）；EX 全零（零指令空转）时整段静默
  const ex = Array.from(
    { length: 6 },
    (_, i) => era.get(`ex:${cid}:${i}`) || 0,
  );
  const parts = [];
  // EX:0：阴茎（TALENT:121 扶她 / 122 男人）或阴蒂
  if (ex[0] > 0) {
    const organ =
      era.get(`talent:${cid}:122`) || era.get(`talent:${cid}:121`)
        ? '阴茎'
        : '阴蒂';
    parts.push(`[${organ}绝顶：${ex[0]}次]\u00A0\u00A0`);
  }
  // EX:1 私处
  if (ex[1] > 0) {
    parts.push(`[私处绝顶：${ex[1]}次]\u00A0\u00A0`);
  }
  // EX:2 肛门
  if (ex[2] > 0) {
    parts.push(`[肛门绝顶：${ex[2]}次]\u00A0\u00A0`);
  }
  // EX:3 乳房
  if (ex[3] > 0) {
    parts.push(`[乳房绝顶：${ex[3]}次]\u00A0\u00A0`);
  }
  // EX:4（%CSTR:7% = 癖好名，未落表读空）
  if (ex[4] > 0) {
    parts.push(
      `[${era.get(`cstr:${cid}:7`) ?? ''}绝顶：${ex[4]}次]\u00A0\u00A0`,
    );
  }
  // EX:7 尿道绝顶 & EX:8 口部绝顶
  const ex7 = era.get(`ex:${cid}:7`) || 0;
  if (ex7 > 0) {
    parts.push(`[尿道绝顶：${ex7}次]\u00A0\u00A0`);
  }
  const ex8 = era.get(`ex:${cid}:8`) || 0;
  if (ex8 > 0) {
    parts.push(`[口部绝顶：${ex8}次]\u00A0\u00A0`);
  }
  // EX:5：阴茎侧「射精（喷乳）」（TALENT:130 母乳体质）/「射精」，
  // 否则「喷乳」
  if (ex[5] > 0) {
    if (era.get(`talent:${cid}:122`) || era.get(`talent:${cid}:121`)) {
      parts.push(
        era.get(`talent:${cid}:130`)
          ? `[射精（喷乳）：${ex[5]}次]\u00A0\u00A0`
          : `[射精：${ex[5]}次]\u00A0\u00A0`,
      );
    } else {
      parts.push(`[喷乳：${ex[5]}次]\u00A0\u00A0`);
    }
  }
  if (parts.length > 0) {
    // SIF EX 任一非零 → 拼行输出（各段尾自带双空格，逐字一致，比对归 #48）
    era.print(parts.join(''));
  }
}

// SHOW_STATUS 的 MAXBASE 修正段：射精槽（BASE:2）上限缺省
// 10000、早泄（TALENT:133）压到 5000；三处（目标/主人/助手）条件各有微差
// （助手档是 ELSEIF MAXBASE:2 != 0 && TALENT:133，与另两处的 != 5000 不同，
// 三处检查的写法差异是既有行为）
function fix_maxbase(cid, assi_variant = false) {
  const gauge = era.get(`maxbase:${cid}:2`) || 0;
  if (gauge === 0) {
    era.set(`maxbase:${cid}:2`, 10000);
  } else if ((assi_variant || gauge !== 5000) && era.get(`talent:${cid}:133`)) {
    era.set(`maxbase:${cid}:2`, 5000);
  }
}

/**
 * SHOW_STATUS 的绘制内容（直线段，只输出、不清屏——换屏归调用方）。
 * @param {number} target 调教目标角色 ID
 */
async function draw_status_screen(target) {
  set_scene(resolve_training_scene(target));
  // 表情头像（#P1）：**必须写在 set_scene 之后** —— set_scene 内部就是
  // era.setBack，会把它那一层抢回去；头像走 setOverlay，不受影响，但顺序
  // 仍按「先背景后人物」放，免得以后有人把头像改成 setBack 时踩坑。
  // 调教页只放右上角头像、不放全身立绘：参数条横到 x≈1280、数值列到 ≈1400，
  // 全身图（contain 后 720×1080 起于 x=1200）会压住右列指令按钮。
  // 实测预览：_audit/archive/p1-mao-portrait/gui-preview/training-avatar-only.png
  set_character_avatar(target);
  // DRAWLINE
  era.drawLine();
  // {DAY+1}日 (午前/午后)（TIME：0=午前）
  era.print(
    `${era_flag.day_count + 1}日${era_flag.time === 0 ? '(午前)' : '（午后）'}`,
  );

  // %SAVESTR:TARGET% 调教中   调教者:（助手调教=粉色助手名+（助手），
  // 否则浅蓝的主人姓名；无助手参与时再补「  助手:名」；行尾三个空格保留）
  const header = [
    { content: `${chara_callname(target)} 调教中\u00A0\u00A0\u00A0调教者：` },
  ];
  if (era_flag.assiplay !== 0) {
    // SETCOLOR 0xFF1493 → #ff1493（片段 color 直通渲染层，CSS 色串）
    header.push({ content: chara_callname(era_flag.assi), color: '#ff1493' });
    header.push({ content: ' （助手）' });
  } else {
    // SETCOLOR 0x87CEFA → #87cefa；PRINTS NAME:MASTER（姓名 = callname:-2）
    header.push({ content: chara_name(0), color: '#87cefa' });
  }
  if (era_flag.assi > 0 && era_flag.assiplay === 0) {
    header.push({
      content: `\u00A0\u00A0助手：${chara_callname(era_flag.assi)}`,
    });
  }
  header.push({ content: '   ' }); // PRINT（行尾三空格）
  era.print(header);

  // show_equip_2 —— 调教装备显示（#390 真身：九个位一次铺完，
  // 原先逐族点亮的临时实现随之作废）
  show_equip_2(target);
  // life_bar / vital_bar（#212 真身，ere/page/components/chara-bars.js）
  // #P1 立绘：调教页把两条缩到 13 格（默认 16），右侧腾地方给表情框。
  // 实测：16 格时条右边界在逻辑 x≈1262；缩到 13 后 ≈1070。
  life_bar(target, '', TRAIN_BAR_WIDTH);
  vital_bar(target, '', TRAIN_BAR_WIDTH);

  // 調教時ステータス画面に服装表示を捻じ込んでみた：PRINT 【 /
  // 服装显示行：PRINT 【 / clothtype_text / PRINT 】三段拼一行、PRINTL（空）收行；
  // ere 合成一次 print（#215 真身：ere/page/page-clothtype.js；FLAG:37
  // 着衣模式的检查在 clothtype_text 内部，关闭时显示全裸——状态屏恒出
  // 【】行）
  era.print(`【${clothtype_text(target)}】`);

  // 绝顶计数（直线段，保留实现）
  print_ex_counters(target);

  // PRINT_PALAM TARGET 的移植（参数条——指令菜单之外
  // 玩家唯一的反馈，工单报出保留）
  print_palam(target);

  // MAXBASE 修正（目标/主人/助手三处；助手档条件差异见函数头）
  fix_maxbase(target);
  fix_maxbase(0);
  if (era_flag.assi >= 0) {
    fix_maxbase(era_flag.assi, true);
  }

  // 射精/母乳/触手槽条段（#212 实现）。检查素质：121 扶她/
  // 122 男人（阴茎侧）、130 母乳体质、135 未熟。三处射精检查的 135 分支
  // 写法各异，逐处保留：
  //   - 主人：(TALENT:135 || (TALENT:135 && BASE:2 >= 2000)) == 0
  //     经布尔化简（A || A&&B ≡ A）恒等于 !TALENT:135——主人独缺
  //     「≥2000 也放行」分支；
  //   - 助手/目标：TALENT:135 == 0 || (TALENT:135 &&
  //     BASE:2 >= 2000)——有 ≥2000 分支。
  // 名字后的全角对齐衬垫（STRLENSU < 4 补全角空格）是字符条排版，progress
  // 格不镜像（见 chara-bars.js 文件头）。SETCOLOR 的名字着色（主人浅蓝/
  // 助手粉）为纯表现，不移植（与头行着色同类的有意偏离）。
  // TEQUIP:35/36/37 缀「避孕套使用中」——注意省略角色位的 tequip 地址恒指
  // TARGET（不是各段自己的角色），三段读的都是 tequip:TARGET:3x（#212
  // 返工修正：首版写成二段 tequip:3x，读回的是「角色 3x 的整行对象」/
  // undefined——避孕套恒显或恒不显，见返工报告）。

  // 射精（主人）：TARGET != MASTER（自调教不显示）
  // 【2026-10-17 修】「未熟」判定加年龄兜底：`talent:135` 是**生成时按年龄盖的章**，
  //   早年生过 ≤14 的角色年龄抬上来后它会**残留**（`chara-body.js char_age_generate`
  //   原先只写不擦，同批已补对称清理）⇒ 老档里 `talent:0:135 = 1` 但 `cflag:0:451 = 21`。
  //   这里以年龄为准：**人类年龄 > 14 就不算未熟**，免得射精条被一条陈旧标记整段吞掉。
  const master_age = era.get('cflag:0:451') || 0;
  const master_umijuku = (era.get('talent:0:135') || 0) !== 0 && master_age <= 14;
  if (
    (era.get('talent:0:121') || era.get('talent:0:122')) &&
    !master_umijuku &&
    target !== 0
  ) {
    print_base_bar(
      `射精（${chara_name(0)}）`,
      era.get('base:0:2') || 0,
      era.get('maxbase:0:2') || 0,
      {
        suffix: era.get(`tequip:${target}:35`) ? '避孕套使用中' : '',
      },
    );
  }

  // 射精（助手）：仅助手调教时（IF ASSIPLAY）
  if (
    era_flag.assiplay !== 0 &&
    (era.get(`talent:${era_flag.assi}:121`) ||
      era.get(`talent:${era_flag.assi}:122`)) &&
    (!era.get(`talent:${era_flag.assi}:135`) ||
      (era.get(`base:${era_flag.assi}:2`) || 0) >= 2000)
  ) {
    print_base_bar(
      `射精（${chara_callname(era_flag.assi)}）`,
      era.get(`base:${era_flag.assi}:2`) || 0,
      era.get(`maxbase:${era_flag.assi}:2`) || 0,
      { suffix: era.get(`tequip:${target}:36`) ? '避孕套使用中' : '' },
    );
  }

  // 射精（目标）
  if (
    (era.get(`talent:${target}:121`) || era.get(`talent:${target}:122`)) &&
    (!era.get(`talent:${target}:135`) ||
      (era.get(`base:${target}:2`) || 0) >= 2000)
  ) {
    print_base_bar(
      `射精（${chara_callname(target)}）`,
      era.get(`base:${target}:2`) || 0,
      era.get(`maxbase:${target}:2`) || 0,
      { suffix: era.get(`tequip:${target}:37`) ? '避孕套使用中' : '' },
    );
  }

  // 母乳（主人，TALENT:130 母乳体质）：MAXBASE:3 缺省补 10000
  if (era.get('talent:0:130')) {
    if (!(era.get('maxbase:0:3') > 0)) {
      era.set('maxbase:0:3', 10000);
    }
    print_base_bar(
      `母乳（${chara_callname(0)}）`,
      era.get('base:0:3') || 0,
      era.get('maxbase:0:3') || 0,
    );
  }

  // 母乳（助手）：检查 IF ASSI > 0（注意与射精段的 ASSI >= 0 不同，
  // 两处检查写法不一致是既有行为）
  if (era_flag.assi > 0 && era.get(`talent:${era_flag.assi}:130`)) {
    if (!(era.get(`maxbase:${era_flag.assi}:3`) > 0)) {
      era.set(`maxbase:${era_flag.assi}:3`, 10000);
    }
    print_base_bar(
      `母乳（${chara_callname(era_flag.assi)}）`,
      era.get(`base:${era_flag.assi}:3`) || 0,
      era.get(`maxbase:${era_flag.assi}:3`) || 0,
    );
  }

  // 母乳（目标）
  if (era.get(`talent:${target}:130`)) {
    if (!(era.get(`maxbase:${target}:3`) > 0)) {
      era.set(`maxbase:${target}:3`, 10000);
    }
    print_base_bar(
      `母乳（${chara_callname(target)}）`,
      era.get(`base:${target}:3`) || 0,
      era.get(`maxbase:${target}:3`) || 0,
    );
  }

  // 射精（犬）（TEQUIP:89 兽奸 PLAY）：BASE:MASTER:4 槽，缺省补 10000
  if (era.get(`tequip:${target}:89`)) {
    if (!(era.get('maxbase:0:4') > 0)) {
      era.set('maxbase:0:4', 10000);
    }
    print_base_bar(
      '射精（犬）',
      era.get('base:0:4') || 0,
      era.get('maxbase:0:4') || 0,
    );
  }

  // 射精（触手）（TEQUIP:90）
  if (era.get(`tequip:${target}:90`)) {
    if (!(era.get('maxbase:0:4') > 0)) {
      era.set('maxbase:0:4', 10000);
    }
    print_base_bar(
      '射精（触手）',
      era.get('base:0:4') || 0,
      era.get('maxbase:0:4') || 0,
    );
  }

  // 尿意（调教者与目标，同步 M3 特殊计量槽口径）
  {
    const p_cid = era_flag.player;
    const p_max = era.get(`maxbase:${p_cid}:11`) || 10000;
    const p_cur = era.get(`base:${p_cid}:11`) || 0;
    print_base_bar(
      `尿意（${p_cid === 0 ? chara_name(0) : chara_callname(p_cid)}）`,
      p_cur,
      p_max,
      { suffix: p_cur >= 5000 ? '可浴尿' : '' },
    );
    if (target !== p_cid) {
      const t_max = era.get(`maxbase:${target}:11`) || 10000;
      const t_cur = era.get(`base:${target}:11`) || 0;
      const prev_c = era_flag.prevcom || 0;
      if (
        t_cur >= 3000 ||
        era.get(`tequip:${target}:22`) ||
        era.get(`talent:${target}:57`) ||
        prev_c === 52 ||
        prev_c === 85 ||
        (prev_c >= 139 && prev_c <= 148)
      ) {
        print_base_bar(`尿意（${chara_callname(target)}）`, t_cur, t_max, {
          suffix: t_cur >= 8000 ? '极限' : t_cur >= 5000 ? '急迫' : '',
        });
      }
    }
  }

  // 射精（死斗场・怪物）（TEQUIP:55）
  if (era.get(`tequip:${target}:55`)) {
    if (!(era.get('maxbase:0:4') > 0)) {
      era.set('maxbase:0:4', 10000);
    }
    print_base_bar(
      '射精（死斗场/怪物）',
      era.get('base:0:4') || 0,
      era.get('maxbase:0:4') || 0,
    );
  }

  // show_equip_1 —— 使用中道具一览（#390 真身）
  show_equip_1(target);
}

on('SHOW_STATUS', async () => {
  // 【#802】UI 边界：状态栏不继承上一段对白的颜色（同 page-usercom 的
  //   SHOW_USERCOM 开头；理由见 text-style.js 的 reset_styles）
  reset_styles();
  // 每轮换屏（ADR-0009）：回到指令菜单是一屏的开始，整屏清空后绘制
  // 状态画面。上一次菜单选择之后的结算展示、口上叙述必须已经被玩家按键
  // 确认过——缺等键的路径由测试夹具的未读输出检查（unread_output_clears）
  // 报出，并在那段输出的末尾补等键；换屏入口里不补——菜单输入的回显
  // 本身就算一次新输出，入口里等键会让每次菜单选择后都多一次按键。
  await change_screen();
  await draw_status_screen(era_flag.target);
  try {
    emit_train_status_ui(era_flag.target);
  } catch (err) {
    log_caught_error('page/page-train:emit_train_status_ui', err);
  }
});

module.exports = {
  palam_level,
  print_palam,
};
