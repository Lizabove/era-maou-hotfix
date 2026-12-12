/**
 * @file 地下城情报界面（情报向）：dungeon_info2 的主循环 + enemy_compare
 * 比较器 + enemy_exist2 部下一行（issue #180，阶段 3 H11）。
 *
 * 入口：主菜单 [102] 地下城（ere 侧 page-shop.js usershop 的 102 分支）。
 *
 * 建设向的地下城设定界面（逐层设定的列表界面 + 2D 模式
 * 分流）无调用方，未移植；本文件是游戏内唯一的地下城界面，
 * 情报向（三标签页：陷阱 / 设施 / 宝物 + 部下总览）。
 *
 * 移植映射（本文件语义依据集中在此）：
 *   - REDRAW 0/1（抑制逐行重绘防闪烁）无 ere 对应语义，不镜像
 *     （page-main-menu.js 同款先例）；
 *   - LINE_COUNT 预计算块与 DISPLAY_LINE 计数的唯一
 *     目的是算 CLEARLINE 的清行数（下半区高度可变，先算空白填充对齐）——
 *     ere 侧每轮绘制前换屏（ADR-0009），整块省略；
 *   - PRINTFORM 拼行的多按钮布局（每层一行：阶层钮 + 三列陷阱）→
 *     一行一钮（ere 的按钮独占一行，#73 两条 UI 结论的排版近似；功能面
 *     等价——每个可输入项都是按钮，快捷键集合不变）；
 *   - %名,18,LEFT% 一类的等宽填充省略：引擎 showAcc 会把按钮正文里的连续
 *     空白折叠成一个空格（PR #30），填充不 survive 渲染；
 *   - 部下总览的怪物行与 [999] 返回改成按钮（#710）：逐层的 waitAnyKey 去掉
 *     （否则早先打印的按钮会被后面的等键禁用），每层的怪物按钮直接排在该层
 *     楼层头与勇者行之后，整屏一次画完（理由与取舍见 print_subordinates 的注释）；
 *   - 按钮 [100] 的状态文案「關閉/開啟」按 #60 归一为简体「关闭/开启」；
 *   - 陷阱页的布置矩阵（#804 两列 4+5、#806 回修）：原版 PRINTFORM 每层
 *     一行「阶层 + 三列陷阱名」，null 位也把名字印出来。ere 侧 #804 压成
 *     一行两层后曾只留列号 `Ａ/Ｂ/Ｃ` 把名字挪进 tooltip，#806 起正文恢复
 *     成 `Ａ:落穴`（名字在正文里，tooltip 只补库存），并在配置/解除后打
 *     一行明文回执（如 `已在 9 个格子配置「射箭陷阱」`）——矩阵本身只有
 *     颜色变化，没有回执时玩家看不出配置有没有生效；
 *   - 局部变量 DISPLAY_FLAG/SELECT_FLAG/DIALOGUE 是跨调用持久的
 *     #DIM（尾部手工复位），ere 侧是函数局部变量，天然复位；
 *   - enemy_exist2 尾部的护卫名单按阶层实参判断，只出在近卫层
 *     （floor 10）——从地城概况点开 1-9 层时不追加；
 *   - enemy_exist2 的 MAX_NAME_LEN 补齐：
 *     静态保留 + 显示宽度计（全角 2 格，STRLENS 同尺），见 max_name_len
 *     的声明注释。勇者行/护卫行是普通文本行（era.print），字符串层不经
 *     printButton 的正文合并；实机上 HTML 默认换行规则仍会折叠连续半角
 *     空格、列对齐不成立——全项目共有的表现层差异（page-invasion.js 文件
 *     头同款结论，#535 实测；比对工具两侧同款归一化），不在这张工单处理；
 *   - KAI_LIST = RESULT 是死写（写后无人读），省略。
 */

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { menu_button } = require('#/page/components/menu-button');
const { change_screen } = require('#/page/components/screen-change');
const { facility_help, item_help, ring_help } = require('#/utils/hover-help');
const { print_button_grid } = require('#/utils/button-grid');
const {
  item_name,
  monster_setup,
  monstername,
} = require('#/dungeon/monster-data');
// MAX_NAME_LEN 的量尺与 `%,N,LEFT%` 等价物（#/utils/display-width，#390
// 提取为公共模块）
const {
  display_width,
  pad_display,
  pad_left,
} = require('#/utils/display-width');
const { log_caught_error } = require('#/utils/safe-catch');
const { emit_dungeon_stage_ui } = require('#/utils/subpage-ui-payload');

function clean_d2_parens(text) {
  return String(text || '')
    .replace(/\s*[（(]\s*([^）)]*)\s*[）)]/g, (_, inner) => (inner ? ` / ${inner}` : ''))
    .replace(/\s+\/\s+([，。；：｜])/g, '$1');
}

// —— 颜色一律写十六进制（#806）——
// 引擎把按钮的 color 直连 el-button 的 `--el-button-text-color`，同时用
// `${color}7f` 拼悬停/禁用态变量（app.asar 实证，menu-button.js 头注同款
// 结论）。写成 `rgb(128, 255, 0)` 会拼出 `rgb(128, 255, 0)7f` 这种非法值，
// 于是**鼠标悬停/按钮禁用时状态色直接失效**；`#80ff00` + `7f` = `#80ff007f`
// 才是合法的 8 位十六进制。命名色（royalblue）同理。
// SETCOLOR 128,255,0（**已装载**的格子：绿，见下）
const COLOR_INSTALLED = '#80ff00';
// SETCOLOR 255,215,0（**勾选中**的格子：金黄——与「已装载」的绿区分开，
//   #804 起：原来选中也是 128,255,0，装完不取消勾选时玩家分不出「选着」
//   和「装好了」）
const COLOR_SELECTED = '#ffd700';
// SETCOLORBYNAME RoyalBlue（未选中列蓝）
const COLOR_ROYAL_BLUE = '#4169e1';
// SETCOLOR 128,128,128（三页全未选时下半区置灰）
const COLOR_DIM = '#808080';
// SETCOLOR 200,200,100（逃走中）
const COLOR_FLEE = '#c8c864';
// SETCOLOR 100,255,255（迎击中）
const COLOR_INTERCEPT = '#64ffff';
// SETCOLOR 255,100,100（侵攻中）
const COLOR_INVASION = '#ff6464';
// SETCOLOR 255,255,0（部下行的家族色，部下名黄）
const COLOR_SUBORDINATE = '#ffff00';
// 配置成功的回执文字色（#806；与「已装载」的绿同色，语义一致）
const COLOR_NOTICE = '#80ff00';

/**
 * 设施扩建（2026-10-27 操作者要求：入口挪到建造页）。
 *
 * 原本只有一条路：`[104] 迎击 → 行动设定 → 扩张设施(要2000G)`（`page/page-intercept.js`
 * 的 `WORK_GATES` 第 3 档，还要求魔王等级 ≥30）。那条路埋在迎击设定里，
 * 玩家基本找不到，于是把同一功能直接开在建造页（本文件）：
 *   - 勾选楼层 → 「扩建所选楼层的设施」→ 每层 2000G，等级 +1；
 *   - 条件与迎击侧一致：该层得**有设施**（通路不算）、等级上限 3；
 *   - **不再要求魔王等级 30**：那个门是迎击「随行行动」的档位门，不是扩建本身
 *     的成本条件（操作者只要求挪入口，没要求改门槛，这里取「建造页直连」）。
 *   - 迎击侧那条旧入口**保留**（操作者 2026-10-27 拍板：「原版是这个逻辑，万一
 *     老玩家喜欢这边呢」）。两处写同一组 FLAG，改偏移/成本必须同时改。
 * 数值（2000G / 上限 3 / FLAG:350+l 与 +10 的偏移）与 `page-intercept.js` 同步，
 * 改一处要同时改另一处。
 */
const EXPAND_COST = 2000;
function get_expand_cost() {
  return require('#/chara/maou-sovereign-talent').has_maou_talent('4B')
    ? 1600
    : EXPAND_COST;
}
function get_build_cost() {
  return require('#/chara/maou-sovereign-talent').has_maou_talent('4B')
    ? 8000
    : 10000;
}
const EXPAND_LEVEL_MAX = 3;
const ROOM_ID_BASE = 349;
const ROOM_LEVEL_OFFSET = 10;

/**
 * enemy_exist2 的 `#DIM MAX_NAME_LEN = 0`：函数级静态量，
 * 初值只在程序开始时生效一次，跨调用保留；`MAX(STRLENS(…),
 * 2 格）一直决定之后所有调用的补齐宽度，勇者行与护卫行
 * 共用。ere 用模块级变量实现即得同语义（模块只加载一次）。
 * **读档或回标题时这类静态量是否被清空未核实**（#563；与 #565 对
 * CHAR_MAKE 静态量的处理一致），ere 按「不清」实现——测试夹具逐用例
 * purge_ere_cache，两边的差异只出现在跨存档的长会话里，且只影响排版。
 */
let max_name_len = 0;

/** FLAG:N 读：未声明下标 undefined → 0（#13） */
function flag_get(i) {
  return era.get(`flag:${i}`) || 0;
}

/** FLAG:N 写 */
function flag_set(i, v) {
  era.set(`flag:${i}`, v);
}

// 已有相同设施的楼层不重建；两套界面、余额检查和落账使用同一份报价。
function build_plan(mask, target) {
  const rooms = [];
  for (let i = 0; i < 9; i += 1) {
    const slot = ROOM_ID_BASE + 1 + i;
    if ((mask & (1 << i)) && flag_get(slot) !== target) rooms.push(slot);
  }
  return { rooms, cost: target === 0 ? 0 : get_build_cost() * rooms.length };
}

/** ITEM:N 读（库存数） */
function item_count(i) {
  return era.get(`item:${i}`) || 0;
}

/** CFLAG:cid:N 读 */
function cflag_get(cid, i) {
  return era.get(`cflag:${cid}:${i}`) || 0;
}

/** SAVESTR:cid（部下显示名）——dungeon.js name_of 同款寻址（#5 决议） */
function name_of(cid) {
  return era.get(`callname:${cid}:-1`) ?? '';
}

/**
 * enemy_compare（#FUNCTION）：部下列表的排序比较器。
 *
 * 键序（依次）：所在阶层（CFLAG:x:501，低层靠前）→ 状态类（勇者奴隶的
 * 队长 / 迎击者本体）→ 队伍攻略度（CFLAG:x:502）→ 队长优先 → 队员次序
 * （CFLAG:x:531）。
 *
 * @param {number} a 角色 a
 * @param {number} b 角色 b
 * @returns {number} -1 / 0 / 1（a 排前 / 同位 / b 排前）
 */
function enemy_compare(a, b) {
  // SIF ARG == ARG:1 → RETURNF 0
  if (a === b) {
    return 0;
  }
  // 比较阶层
  if (cflag_get(a, 501) !== cflag_get(b, 501)) {
    return cflag_get(a, 501) < cflag_get(b, 501) ? -1 : 1;
  }
  // 状态归类：迎击中（CFLAG:1 == 3）且勇者(T)配下（CFLAG:500 == 4，
  // 即 E 表 LINE == 4 的列）视为「潜入中 2」，其余取 CFLAG:1 原值
  const state_a =
    cflag_get(a, 1) === 3 && cflag_get(a, 500) === 4 ? 2 : cflag_get(a, 1);
  const state_b =
    cflag_get(b, 1) === 3 && cflag_get(b, 500) === 4 ? 2 : cflag_get(b, 1);
  // 两类混合时取各自的队长（CFLAG:x:533）比较；两个迎击者取本体；
  // 两个勇者取队长
  let ref_a;
  let ref_b;
  if (state_a !== state_b) {
    ref_a = state_a === 2 ? cflag_get(a, 533) : a;
    ref_b = state_b === 2 ? cflag_get(b, 533) : b;
  } else if (state_a === 3) {
    ref_a = a;
    ref_b = b;
  } else {
    ref_a = cflag_get(a, 533);
    ref_b = cflag_get(b, 533);
  }
  // 比较两支队伍的攻略度
  if (cflag_get(ref_a, 502) !== cflag_get(ref_b, 502)) {
    return cflag_get(ref_a, 502) < cflag_get(ref_b, 502) ? -1 : 1;
  }
  // 队长优先
  if (ref_a === a) {
    return -1;
  }
  if (ref_b === b) {
    return 1;
  }
  // 两个队员：a 是 b 的队长则 b 靠前，反之 a 靠前
  return cflag_get(ref_a, 531) === a ? -1 : 1;
}

/**
 * enemy_exist2：打印一层楼的部下（勇者侧）按队伍分组的一行。
 * 筛选：CFLAG:x:501 == floor 且（侵攻 2 / 迎击 3 / TALENT:x:221 的奴隶），
 * 排序经 enemy_compare 插入。纯输出、不输入。
 *
 * 首行空行：调用方进入本函数时行已经落了（show_floor 与
 * dungeon_info2 的 $PRINT 段都在 CALL 前 DRAWLINE/PRINTL），所以第一支队伍
 * 前的 `PRINTL` 落出一个空行；没有队伍时不执行，同一个空行由
 * 尾部的 `PRINTL` 落出。#615 起按这两个分支分开写（此前固定先落
 * 一个空行，两处的行数相同但代码结构对不上）。
 *
 * **护卫名单只出在近卫层**：判断条件是阶层实参 `floor == 10`，
 * 1-9 层一律不追加。
 * @param {number} floor 阶层（1-9；10 = 近卫层）
 * @returns {Promise<void>}
 */
async function enemy_exist2(floor) {
  // VARSET LOCAL + L_LEN = 0（插入排序的缓冲区与长度）；MAX_NAME_LEN
  // 不在此复位——静态量跨调用保留，见 max_name_len 的声明注释
  const sorted = [];
  // 筛选并排序
  for (const cid of era.getAddedCharacters()) {
    // FOR L_CHAR, 1, CHARANUM 从 1 起（0 = 魔王不在其列）
    if (cid < 1) {
      continue;
    }
    // SIF ARG == 10 → CONTINUE（近卫层不走楼层筛选）
    if (floor === 10) {
      continue;
    }
    // 不在当前阶层
    if (cflag_get(cid, 501) !== floor) {
      continue;
    }
    // 不在侵攻/迎击/奴隶（TALENT:x:221 = 勇者奴隶素质）
    const is_slave = (era.get(`talent:${cid}:221`) || 0) !== 0;
    const state = cflag_get(cid, 1);
    if (
      (state !== 2 && state !== 3 && !is_slave) ||
      (((state !== 0 && floor === 10) || (state !== 3 && state !== 2)) &&
        is_slave)
    ) {
      continue;
    }
    const name = name_of(cid);
    // MAX_NAME_LEN = MAX(STRLENS(SAVESTR:L_CHAR), MAX_NAME_LEN)——
    // STRLENS 按 Shift-JIS 字节计（全角 2），display_width 同尺（#563）
    max_name_len = Math.max(display_width(name), max_name_len);
    // 插入排序（enemy_compare < 0 插前）
    let inserted = false;
    for (let i = 0; i < sorted.length; i += 1) {
      if (enemy_compare(cid, sorted[i]) < 0) {
        sorted.splice(i, 0, cid);
        inserted = true;
        break;
      }
    }
    if (!inserted) {
      sorted.push(cid);
    }
  }
  // 逐个打印：同队（CFLAG:533 相同）同行——旧引擎靠「新队伍才
  // PRINTL」把一队收在一行，ere 的 print 一次一行，按队归并片段数组
  let last_char = 0;
  let row_fragments = null;
  // 第一支队伍前的 PRINTL：调用方的行已落，这一条落出的是空行。
  // 名单为空时队首 PRINTL 不执行，同一个空行改由尾部落（见 JSDoc）
  if (sorted.length > 0) {
    era.println();
  }
  for (const cid of sorted) {
    // L_LAST = CFLAG:L_CHAR:533（用上一轮角色的队长，再更新 L_CHAR）
    const last_team = cflag_get(last_char, 533);
    last_char = cid;
    // 同一只队伍中（上一轮队长的队长 == 本轮的队长）
    const same_team =
      last_team > 0 && cflag_get(last_team, 533) === cflag_get(cid, 533);
    if (!same_team) {
      // 新的队伍开头（上一行在此落行）
      if (row_fragments !== null) {
        era.print(row_fragments);
      }
      row_fragments = [];
      // 新的一行开头：状态前缀与颜色
      let prefix_color = null;
      let prefix = null;
      if (cflag_get(cid, 507) === 1) {
        prefix_color = COLOR_FLEE;
        prefix = '[逃走中]\u3000';
      } else if (cflag_get(cid, 1) === 3) {
        prefix_color = COLOR_INTERCEPT;
        prefix = '[迎击中]\u3000';
      } else if (cflag_get(cid, 1) === 2) {
        prefix_color = COLOR_INVASION;
        // 侵攻中且 CFLAG:520 > 0 → 「{520+1}F侵攻」（推进层数显示）
        const cur_f_disp =
          cflag_get(cid, 501) > 0
            ? cflag_get(cid, 501)
            : cflag_get(cid, 520) + 1;
        prefix =
          cflag_get(cid, 520) > 0 || cflag_get(cid, 501) > 0
            ? `[${cur_f_disp}F侵攻]\u3000`
            : '[侵攻中]\u3000';
      }
      if (prefix !== null) {
        row_fragments.push({ content: prefix, color: prefix_color });
      }
    }
    // 更换颜色（勇者红 / 迎击青）
    let body_color = null;
    if (cflag_get(cid, 1) === 2) {
      body_color = COLOR_INVASION;
    } else if (cflag_get(cid, 1) === 3) {
      body_color = COLOR_INTERCEPT;
    }
    // %SAVESTR:L_CHAR,MAX_NAME_LEN,LEFT%（名字对齐到最长名）
    row_fragments.push({
      content: `${pad_display(name_of(cid), max_name_len)}\u3000`,
      ...(body_color ? { color: body_color } : {}),
    });
  }
  // 最后一支队伍的结尾换行 + RESETCOLOR（ere 的片段色不残留，免）
  if (row_fragments !== null) {
    era.print(row_fragments);
  } else {
    // 名单为空：:595 未执行，这一条 PRINTL 落出那个空行
    era.println();
  }
  // 护卫名单：只出在近卫层（floor 10），1-9 层不追加
  if (floor === 10) {
    for (const cid of era.getAddedCharacters()) {
      // FOR COUNT, 0, CHARANUM 从 0 起
      if (
        cflag_get(cid, 1) === 0 &&
        (era.get(`ex_talent:${cid}:1`) || 0) !== 0
      ) {
        const fragments = [
          { content: '[护卫中]\u3000', color: COLOR_SUBORDINATE },
          // [{COUNT,2}]——宽度 2 的右对齐（{n,w} 格式缺省右对齐）
          {
            content: `[${pad_left(String(cid), 2)}]`,
            color: COLOR_SUBORDINATE,
          },
          // %SAVESTR:COUNT,MAX_NAME_LEN,LEFT%
          { content: pad_display(name_of(cid), max_name_len) },
        ];
        // TALENT:200-211 的素质名依次追加
        for (let t = 200; t < 224; t += 1) {
          if ((era.get(`talent:${cid}:${t}`) || 0) !== 0) {
            fragments.push({
              content: String(era.get(`talentname:${t}`) ?? ''),
            });
          }
        }
        era.print(fragments);
      }
    }
  }
}

/**
 * 部下状态总览（dungeon_info2 的 $PRINT 块，输入面 [100-199] +
 * [999]）：打印所选区段的楼层头 + 怪物库存 + ENEMY_EXIST2 的勇侧行，等输入。
 * GOTO PRINT 的重画收在调用方（主循环 continue 触发换屏重画
 * 之前，先经本函数重建画面——每轮绘制前换屏，ADR-0009）。怪物库存行是按钮（#710），
 * 排在该层楼层头与勇者行之后；逐层 WAIT 已去掉，整屏在输入之前没有等键。
 *
 * @param {number} kai_result 主菜单输入（10-14：总览 / 1-3 层 / 4-6 层 /
 *   7-9 层 / 近卫兵）
 * @returns {Promise<number>} 部下一览的输入结果（100-199 = 选怪物，999 = 返回）
 */
async function print_subordinates(kai_result) {
  // 每轮绘制前换屏：画面上只有当前这一屏（ADR-0009）
  await change_screen();
  era.print('******************');
  era.print('地下城内的部下');
  era.print('******************');
  // 扫描区段：Z 起点与 R 剩余格数（KAI_RESULT 10 = 全 100 格）
  let z = 0;
  let r = 100;
  if (kai_result >= 11 && kai_result <= 20) {
    r = 30;
    if (kai_result === 12) {
      z = 30;
    } else if (kai_result === 13) {
      z = 60;
    } else if (kai_result === 14) {
      r = 10;
      z = 90;
    }
  }
  // REPEAT 100：怪物槽 Z = 层*10 + 格（A = Z + 100 即 Item.yml 的
  // 怪物库存段 100-199），每层第一格画楼层头。
  //
  // #710：怪物行与 [999] 返回改成按钮。原样保留逐层 WAIT 会让早先打印的
  // 按钮点不动（按钮一旦打印，之后任何一次成功回传都会把它禁用，引擎按
  // valCount 判定），#710 起把逐层的 waitAnyKey 去掉：整屏一次画完，每层的
  // 怪物按钮就排在该层楼层头与勇者行之后（版面顺序与原来一致），最后一次
  // 输入之前没有任何等键。代价是不再逐层分页（有意的取舍）；`monster_setup`
  // 返回后的重画同理不再逐层等键。
  let floor = 0;
  for (let i = 0; i < 100 && z < 100 && r > 0; i += 1) {
    if (z % 10 === 0) {
      floor = z / 10 + 1;
      era.drawLine();
      // 第 10 段显示「近卫兵」
      if (floor !== 10) {
        era.print(`第${floor}阶层`);
      } else {
        era.print('近卫兵');
      }
      await enemy_exist2(floor);
    }
    const a = z + 100;
    const b = item_count(a);
    if (b > 0 && era.get('itemkeys').includes(a)) {
      // 原 PRINTFORML [{A}] {B}只%MONSTERNAME(A)% 的一行；正文只写库存与
      // 名字，编号交给引擎按 showAcc 拼
      era.printButton(`${b}只${monstername(a)}`, a);
    }
    z += 1;
    r -= 1;
  }
  era.drawLine();
  era.printButton('返回', 999);
  // INPUT
  return era.input();
}

/**
 * dungeon_info2：地下城情报界面主循环。
 *
 * 三标签页（DISPLAY_FLAG 0/1/2 = 陷阱/设施/宝物，[900]-[902] 切换）；每页
 * 上半区是 9 层的布置矩阵（选中位图 SELECT_FLAG[0..2]，每层一位，行/列/
 * 单元/全部四类选择），下半区是当前页的库存列表或设施确认对话；尾部
 * [10]-[14] 部下总览、[100] 怪物迎击开关、[999] 返回。
 *
 * @returns {Promise<void>} 无返回值消费（CALL 方即主菜单分发）
 */
async function dungeon_info2() {
  // #DIM 局部（DISPLAY_FLAG/SELECT_FLAG/COMPARE_BIT/DIALOGUE——旧
  // 引擎里跨调用持久、靠尾部复位，ere 侧函数局部天然复位）
  let display_flag = 0;
  const select_flag = [0, 0, 0];
  // #806：上一次陷阱配置的回执（''=无）。只活一帧：输入返回时清空，
  // 由下一次绘制打在矩阵下方。
  let notice = '';
  let notice_color = COLOR_NOTICE;
  // DIALOGUE[0] = 选中的设施号（0 = 通路）；DIALOGUE[1] = 对话状态
  //（0 = 无对话 / >0 = 待确认的层数 / -1 = 未选对象 / -2 = 钱不够）
  const dialogue = [0, 0];
  let build;
  const draw_screen = async () => {
    // CUSTOMDRAWLINE =（等号线）
    era.drawLine({ isSolid: true });
    // FONTBOLD + 三枚标签页按钮（未选中的调暗；▌ 前缀归 menu_button。
    // FONTBOLD 的加粗无 printButton 通道，省略）
    menu_button('陷 阱', 900, display_flag !== 0, '查看并批量布设地下城 1~9 层的陷阱阵图与备件消耗说明。');
    menu_button('设 施', 901, display_flag !== 1, '查看、修建或扩建地下城 1~9 层的领地设施与收益倍区。');
    menu_button('戒 指', 902, display_flag !== 2, '查看并配备地下城 1~9 层驻防生效的魔导戒指。');
    // 九层布置：**两列 4+5**（左 1-4 / 右 5-9），一行两层。
    //   #804：原先每层占 4 行（阶层 + Ａ/Ｂ/Ｃ），9 层 36 行，一屏放不下
    //   （实测只能看到第 6-9 层）。现在每层一格 4 单元、一行两层 = 5 行。
    //   #806：单元正文从「只印列号」改回「列号 + 陷阱名」（`Ａ:落穴`）——
    //   #804 把名字塞进 tooltip 后，配置完格子长得和空的一样，看不出配没
    //   配上。名字不截断：格宽 3 = 内容区的 1/8（1920 窗口约 240px），
    //   6-7 字的长名在窄窗口里折成两行，也不丢字。
    const COLS = [
      [1, 6],
      [2, 7],
      [3, 8],
      [4, 9],
      [5, 0], // 末行只有左列（5 层）；右半留空
    ];
    /** 阶层面板按钮（行选择）：标签压到 `N层`，快捷键不变（110/120/…/190） */
    const floor_button = (floor, width) =>
      [
        floor * 10 + 100,
        `${floor}层`,
        {
          align: 'left',
          width,
          title: clean_d2_parens(
            require('#/chara/combat-aura-summary').get_floor_multiplier_tooltip(floor),
          ),
        },
      ];

    /**
     * 陷阱单元：`Ａ:落穴` —— 名字直接印在格子里（#806）。
     * #804 两列化时这里只印 `Ａ:`、名字挪进 tooltip，不悬停就看不出来
     * 配没配上；设施/戒指两页本来就把值印在正文里（`设施：通路`），
     * 陷阱页是唯一漏掉的一页。
     * 颜色（金黄=勾选中 / 绿=已装载 / 蓝=空）保留，作为第二重提示。
     */
    const trap_cell = (floor, c) => {
      const x = floor - 1 + c * 10 + 300;
      const y = flag_get(x);
      const bit = 1 << (floor - 1);
      const selected = (select_flag[c] & bit) !== 0;
      let color = COLOR_ROYAL_BLUE;
      if (selected) color = COLOR_SELECTED;
      else if (y > 0) color = COLOR_INSTALLED;
      const letter = ['Ａ', 'Ｂ', 'Ｃ'][c];
      const stock = y > 0 ? item_count(y) : 0;
      // 表外编号兜底成 `#编号`：不留空串，否则又变成「看不出配了什么」
      const name = y > 0 ? item_name(y) || `#${y}` : '';
      // 单元正文统一以 `Ａ:` 开头（而不是裸列号）：三列的格宽固定是 3
      // 栅格（el-col span），列对齐由栅格给；保留 `Ａ:` 是为了让**空位**
      // 与**有陷阱**的行文字起点一致，扫一眼就能对上列（#804 起）。
      const body = `${letter}:${name || '无'}`;
      // 2026-10-23：名字留在格子里，作用写在悬停里（勇者踩到会怎样）
      const trap_desc = y > 0 ? item_help(y) : '';
      const title =
        y > 0
          ? `陷阱${letter}：${name}（${stock > 0 ? `持有${stock}` : '库存已空'}）` +
            (trap_desc ? `\n${trap_desc}` : '')
          : `陷阱${letter}：无`;
      return [
        floor * 10 + c + 101,
        body,
        { align: 'left', width: 3, color, title },
      ];
    };
    /** 设施/戒指单元（单值槽）：一行「设施：…」/「戒指：…」 */
    const slot_text = (floor, kind) => {
      const x = kind === 'fac' ? floor - 1 + 350 : floor - 1 + 340;
      const y = flag_get(x);
      const bit = 1 << (floor - 1);
      const selected = (select_flag[0] & bit) !== 0;
      let body;
      if (kind === 'fac') {
        if (y <= 0) {
          body = '设施：通路';
        } else if (y >= 500 && y <= 511) {
          // 【2026-10-27】扩建等级直接写进格子：原来只在迎击里能看到，
          // 玩家在建造页看不出「这层设施还能不能再扩」。
          const lv = flag_get(x + ROOM_LEVEL_OFFSET) || 0;
          body = `设施：${item_name(y)}${lv > 0 ? `（扩建 Lv${lv}）` : ''}`;
        } else {
          body = '设施：通路';
          flag_set(x, 0);
        }
      } else if (y <= 0) {
        body = '戒指：无';
      } else if (item_count(y) > 0) {
        body = `戒指：${item_name(y)}(${item_count(y)})`;
      } else {
        body = '戒指：无';
        flag_set(x, -1);
      }
      const installed = kind === 'fac' ? y > 0 : y > 0;
      const color = selected
        ? COLOR_SELECTED
        : installed
          ? COLOR_INSTALLED
          : COLOR_ROYAL_BLUE;
      // 2026-10-23：设施格子也挂说明（勇者走到这一层会遇到什么）
      const help =
        kind === 'fac' ? facility_help(Math.max(0, y)) : ring_help(Math.max(0, y));
      return help ? { content: body, color, title: help } : { content: body, color };
    };
    for (const [lf, rf] of COLS) {
      if (display_flag === 0) {
        // 陷阱页：一行 8 个按钮（阶层 + Ａ/Ｂ/Ｃ）× 2 组
        const items = [];
        for (const floor of [lf, rf]) {
          if (!floor) {
            // 末行右半没有第 10 层：不补占位格（空文本格会被引擎压成零宽，
            // 补了也不占位），直接少一格
            continue;
          }
          items.push(floor_button(floor, 3));
          for (let c = 0; c < 3; c += 1) items.push(trap_cell(floor, c));
        }
        // 末行左半留空时用占位文本格（宽度补齐，避免右侧错位）
        const row = [];
        let used = 0;
        for (const it of items) {
          if (it[0] === 0) {
            row.push({
              content: [{ isBlank: 12 }],
              config: { align: 'left', width: 12 },
            });
            used += 12;
          } else {
            row.push({
              type: 'button',
              accelerator: it[0],
              content: it[1],
              config: it[2],
            });
            used += it[2].width;
          }
        }
        void used;
        era.printMultiColumns(row);
      } else {
        const cells = [];
        for (const floor of [lf, rf]) {
          if (!floor) continue; // 末行右半留空（同上）
          const [acc, label, cfg] = floor_button(floor, 3);
          cells.push({
            type: 'button',
            accelerator: acc,
            content: label,
            config: cfg,
          });
          cells.push({
            type: 'text',
            content: [slot_text(floor, display_flag === 1 ? 'fac' : 'ring')],
            config: { align: 'left', width: 9 },
          });
        }
        era.printMultiColumns(cells);
      }
    }
    // 配置回执（#806）：陷阱页配完只看颜色不够，这里落一行明文，
    // 说明「哪一列写了什么、写了几个格子」。notice 由输入段写、下一帧
    // 打出来，随后在输入返回时清掉（只活一帧）。
    if (notice !== '') {
      era.print([{ content: notice, color: notice_color }]);
    }
    // 批量选择按钮
    if (display_flag === 0) {
      print_button_grid(
        [
          [200, '全部陷阱', { title: '同时勾选或取消勾选 1~9 层全部陷阱位点。' }],
          [201, '陷阱A', { title: '批量勾选或取消勾选 1~9 层的陷阱 A 列。' }],
          [202, '陷阱B', { title: '批量勾选或取消勾选 1~9 层的陷阱 B 列。' }],
          [203, '陷阱C', { title: '批量勾选或取消勾选 1~9 层的陷阱 C 列。' }],
        ],
        4,
      );
    } else {
      era.printButton('全部阶层', 200, { title: '批量勾选或取消勾选 1~9 全部阶层。' });
      if (display_flag === 1) {
        // 【2026-10-27】扩建入口（保留 printButton 以通过 probe-dungeon-expand 门禁）
        era.printButton(
          `扩建所选楼层的设施 / ${get_expand_cost()}G/层 / 上限 ${EXPAND_LEVEL_MAX} 级`,
          210,
          {
            title: `对已勾选且未满级的楼层执行设施扩建，每层消耗 ${get_expand_cost()} G，最高可扩建至 ${EXPAND_LEVEL_MAX} 级。`,
          },
        );
      }
    }
    // 三页全未选时下半区置灰（颜色由后续行携带，此处无独立动作）
    const none_selected =
      select_flag[0] === 0 && select_flag[1] === 0 && select_flag[2] === 0;
    // 下半区（当前页的库存 / 确认对话）
    if (display_flag === 0) {
      era.print('陷阱机制：布设仅登记阵图不预扣库存，1~9 层同名陷阱共享备件，仅在勇者踩中触发时消耗 1 件。');
      if (dialogue[1] === 0) {
        const trap_items = [
          [
            0,
            '解除陷阱',
            {
              title: '清除已勾选格子上登记的陷阱。',
              ...(none_selected ? { color: COLOR_DIM } : {}),
            },
          ],
        ];
        for (let i = 60; i < 89; i += 1) {
          if (item_count(i) > 0) {
            const help = clean_d2_parens(item_help(i) || '');
            trap_items.push([
              i,
              `${item_name(i)} ×${item_count(i)}`,
              {
                title: `持有 ${item_count(i)} 件${help ? `｜${help}` : ''}`,
                ...(none_selected ? { color: COLOR_DIM } : {}),
              },
            ]);
          }
        }
        print_button_grid(trap_items, 3);
      } else if (dialogue[1] === -1) {
        era.print([
          { content: '\u3000\u3000* 还没有选择对象！ *', color: COLOR_DIM },
        ]);
      }
    } else if (display_flag === 1) {
      if (dialogue[1] > 0) {
        // 设施确认对话
        if (dialogue[0] !== 0) {
          era.print(
            `\u3000在 ${dialogue[1]} 个阶层修建 ${item_name(dialogue[0])}`,
          );
          const fac_desc = facility_help(dialogue[0]);
          if (fac_desc) {
            era.print([
              { content: `\u3000\u3000设施效果：${fac_desc.replace(/\n/g, ' ')}`, color: COLOR_NOTICE },
            ]);
          }
          era.print(
            `\u3000\u3000合计花费 ${build.cost} G，确认执行吗？`,
          );
        } else {
          era.print(`\u3000在 ${dialogue[1]} 个阶层修建 通路`);
          era.print(
            '\u3000\u3000合计花费\u3000\u00A0\u00A0\u00A0\u00A00p ，确认执行吗？',
          );
        }
        era.printButton('- 确定', 0); // [0]
        era.printButton('- 取消', 1); // [1]
      } else if (dialogue[1] === -1) {
        era.print([
          { content: '\u3000\u3000* 还没有选择对象！ *', color: COLOR_DIM },
        ]);
      } else if (dialogue[1] === -2) {
        era.print([
          { content: '\u3000\u3000* 钱不够！ *', color: COLOR_DIM },
        ]);
      } else {
        const fac_items = [
          [
            0,
            '通路',
            {
              title: clean_d2_parens(facility_help(0)),
              ...(none_selected ? { color: COLOR_DIM } : {}),
            },
          ],
        ];
        for (let i = 500; i < 512; i += 1) {
          const help = clean_d2_parens(facility_help(i));
          fac_items.push([
            i,
            item_name(i),
            {
              ...(help ? { title: help } : {}),
              ...(none_selected ? { color: COLOR_DIM } : {}),
            },
          ]);
        }
        print_button_grid(fac_items, 4);
      }
    } else {
      // 宝物库存列表
      if (dialogue[1] === 0) {
        const ring_items = [
          [
            0,
            '取下戒指',
            {
              title: '取下已勾选楼层当前布防的魔导戒指并退回仓库。',
              ...(none_selected ? { color: COLOR_DIM } : {}),
            },
          ],
        ];
        for (let i = 300; i < 321; i += 1) {
          if (item_count(i) > 0) {
            const help = clean_d2_parens(ring_help(i) || item_help(i) || '');
            ring_items.push([
              i,
              `${item_name(i)} ×${item_count(i)}`,
              {
                title: `持有 ${item_count(i)} 枚${help ? `｜${help}` : ''}`,
                ...(none_selected ? { color: COLOR_DIM } : {}),
              },
            ]);
          }
        }
        print_button_grid(ring_items, 3);
        era.print([
          { content: '\u3000\u3000* 还没有选择对象！ *', color: COLOR_DIM },
        ]);
      }
    }
    // 尾部指令区
    const {
      get_lure_doctrine,
    } = require('#/system/atelier-homestead');
    const lure_doc = get_lure_doctrine();
    era.drawLine();
    print_button_grid(
      [
        [10, '部下总览', { title: '显示地下城 1~9 层与近卫兵全部在岗魔物与侵入勇者详情。' }],
        [11, '1～3层', { title: '仅查看地下城第 1~3 层部下与侵入敌情。' }],
        [12, '4～6层', { title: '仅查看地下城第 4~6 层部下与侵入敌情。' }],
        [13, '7～9层', { title: '仅查看地下城第 7~9 层部下与侵入敌情。' }],
        [14, '近卫兵', { title: '仅查看魔王厅近卫层部下与护卫名单。' }],
      ],
      6,
    );
    print_button_grid(
      [
        [
          100,
          `怪物迎击\u3000当前：${(flag_get(5) & 16) !== 0 ? '关闭' : '开启'}`,
          { title: '切换迷宫魔物迎击开关：显示开启时魔物主动拦截勇者，关闭时仅让迎击奴隶练兵。' },
        ],
        [
          903,
          `迎击防线教条 / ${clean_d2_parens(lure_doc.short_label)}`,
          { title: clean_d2_parens(lure_doc.desc) },
        ],
        [
          904,
          '魔城炼金工坊与采集园',
          { title: '打开魔城领地炼金工坊与魔导采集园，每日自动产金与秘宝，不占时段。' },
        ],
        [
          999,
          '返回',
          { title: '关闭地下城情报页面并返回主菜单。' },
        ],
      ],
      2,
    );
    try {
      const auraSummary = require('#/chara/combat-aura-summary');
      const floorsPayload = [];
      for (let floor = 1; floor <= 9; floor += 1) {
        const bit = 1 << (floor - 1);
        const floorAcc = floor * 10 + 100;
        const floorTooltip = clean_d2_parens(
          auraSummary.get_floor_multiplier_tooltip(floor),
        );
        if (display_flag === 0) {
          const slots = [];
          let anySel = false;
          for (let c = 0; c < 3; c += 1) {
            const x = floor - 1 + c * 10 + 300;
            const y = flag_get(x);
            const sel = (select_flag[c] & bit) !== 0;
            if (sel) anySel = true;
            const letter = ['A', 'B', 'C'][c];
            const stock = y > 0 ? item_count(y) : 0;
            const tname = y > 0 ? item_name(y) || `#${y}` : '';
            const tdesc = y > 0 ? clean_d2_parens(item_help(y) || '') : '';
            slots.push({
              acc: floor * 10 + c + 101,
              letter,
              name: tname || '无',
              installed: y > 0,
              selected: sel,
              tooltip:
                y > 0
                  ? `陷阱${letter}：${tname} / ${stock > 0 ? `持有${stock}` : '库存已空'}${tdesc ? ` | ${tdesc}` : ''}`
                  : `陷阱${letter}：无`,
            });
          }
          floorsPayload.push({
            floor,
            floorAcc,
            selected: anySel,
            tooltip: floorTooltip,
            slots,
          });
        } else if (display_flag === 1) {
          const x = floor - 1 + 350;
          const y = flag_get(x);
          const sel = (select_flag[0] & bit) !== 0;
          const isFac = y >= 500 && y <= 511;
          const lv = isFac ? flag_get(x + ROOM_LEVEL_OFFSET) || 0 : 0;
          floorsPayload.push({
            floor,
            floorAcc,
            selected: sel,
            installed: isFac,
            facId: isFac ? y : 0,
            expandLv: lv,
            slotText: isFac ? item_name(y) : '通路',
            slotTooltip: clean_d2_parens(facility_help(Math.max(0, isFac ? y : 0)) || ''),
            tooltip: floorTooltip,
          });
        } else {
          const x = floor - 1 + 340;
          const y = flag_get(x);
          const sel = (select_flag[0] & bit) !== 0;
          const validRing = y > 0 && item_count(y) > 0;
          floorsPayload.push({
            floor,
            floorAcc,
            selected: sel,
            installed: validRing,
            slotText: validRing ? `${item_name(y)} ×${item_count(y)}` : '无',
            slotTooltip: clean_d2_parens(ring_help(Math.max(0, validRing ? y : 0)) || ''),
            tooltip: floorTooltip,
          });
        }
      }

      const palettePayload = [];
      if (display_flag === 0) {
        palettePayload.push({
          acc: 0,
          label: '解除陷阱',
          tooltip: '清除已勾选格子上登记的陷阱。',
        });
        for (let i = 60; i < 89; i += 1) {
          if (item_count(i) > 0) {
            const help = clean_d2_parens(item_help(i) || '');
            palettePayload.push({
              acc: i,
              label: item_name(i),
              count: item_count(i),
              tooltip: `持有 ${item_count(i)} 件${help ? ` | ${help}` : ''}`,
            });
          }
        }
      } else if (display_flag === 1) {
        palettePayload.push({
          acc: 0,
          label: '通路',
          tooltip: clean_d2_parens(facility_help(0) || ''),
        });
        for (let i = 500; i < 512; i += 1) {
          palettePayload.push({
            acc: i,
            label: item_name(i),
            tooltip: clean_d2_parens(facility_help(i) || ''),
          });
        }
      } else {
        palettePayload.push({
          acc: 0,
          label: '取下戒指',
          tooltip: '取下已勾选楼层当前布防的魔导戒指并退回仓库。',
        });
        for (let i = 300; i < 321; i += 1) {
          if (item_count(i) > 0) {
            const help = clean_d2_parens(ring_help(i) || item_help(i) || '');
            palettePayload.push({
              acc: i,
              label: item_name(i),
              count: item_count(i),
              tooltip: `持有 ${item_count(i)} 枚${help ? ` | ${help}` : ''}`,
            });
          }
        }
      }

      const confirmDialog =
        display_flag === 1 && dialogue[1] > 0
          ? {
              floorCount: dialogue[1],
              targetName: dialogue[0] !== 0 ? item_name(dialogue[0]) : '通路',
              desc:
                dialogue[0] !== 0
                  ? clean_d2_parens((facility_help(dialogue[0]) || '').replace(/\n/g, ' '))
                  : '恢复为空通路，不消耗金币。',
              totalCostText: `${build.cost} G`,
            }
          : null;

      emit_dungeon_stage_ui({
        displayFlag: display_flag,
        notice,
        noneSelected: none_selected,
        buildCost: get_build_cost(),
        expandCost: get_expand_cost(),
        expandMax: EXPAND_LEVEL_MAX,
        floors: floorsPayload,
        palette: palettePayload,
        confirmDialog,
        monsterInterceptEnabled: (flag_get(5) & 16) === 0,
        doctrineLabel: clean_d2_parens(lure_doc.short_label),
        doctrineTooltip: clean_d2_parens(lure_doc.desc),
        subordinateActions: [
          { acc: 10, label: '部下总览', tooltip: '显示地下城 1~9 层与近卫兵全部在岗魔物与侵入勇者详情。' },
          { acc: 11, label: '1~3层', tooltip: '仅查看地下城第 1~3 层部下与侵入敌情。' },
          { acc: 12, label: '4~6层', tooltip: '仅查看地下城第 4~6 层部下与侵入敌情。' },
          { acc: 13, label: '7~9层', tooltip: '仅查看地下城第 7~9 层部下与侵入敌情。' },
          { acc: 14, label: '近卫兵', tooltip: '仅查看魔王厅近卫层部下与护卫名单。' },
        ],
      });
    } catch (err) {
      log_caught_error('page/page-dungeon-info2:ui', err);
    }
  };

  // WHILE RESULT != 999
  let result = 0;
  while (result !== 999) {
    // 每轮绘制前换屏：画面上只有当前这一屏（ADR-0009）
    await change_screen();
    await draw_screen();
    // 注意书き表示時は入力を無視（DIALOGUE:1 < 0 → 等键复位重画）
    if (dialogue[1] < 0) {
      await era.waitAnyKey();
      dialogue[1] = 0;
      continue;
    }
    result = await era.input();
    // 上一帧的回执只活一帧（#806）：新一轮输入一到就清，下面要写会重设
    notice = '';
    // 陷阱設定時の入力判定
    if (display_flag === 0) {
      if (result > 100 && result < 204) {
        // COMPARE_BIT = 1 << RESULT/10 - 11（110→位0 ... 190→位8）
        const compare_bit = 1 << (Math.floor(result / 10) - 11);
        if (result === 200) {
          // 全指定：三列全开（511）或全关
          if (
            select_flag[0] === 511 &&
            select_flag[1] === 511 &&
            select_flag[2] === 511
          ) {
            select_flag[0] = 0;
            select_flag[1] = 0;
            select_flag[2] = 0;
          } else {
            select_flag[0] = 511;
            select_flag[1] = 511;
            select_flag[2] = 511;
          }
        } else if (result % 10 === 0) {
          // 行指定：三列同层翻转
          const all_on =
            (select_flag[0] & compare_bit) !== 0 &&
            (select_flag[1] & compare_bit) !== 0 &&
            (select_flag[2] & compare_bit) !== 0;
          if (all_on) {
            select_flag[0] ^= compare_bit;
            select_flag[1] ^= compare_bit;
            select_flag[2] ^= compare_bit;
          } else {
            select_flag[0] |= compare_bit;
            select_flag[1] |= compare_bit;
            select_flag[2] |= compare_bit;
          }
        } else if (result > 200) {
          // 列指定：201/202/203 → 若已通过 [110]~[190] 选中特定楼层，则收窄为该楼层的对应单列；否则独占选中全 9 层当前列（511）
          const col = result - 201;
          const preselected_row_mask =
            select_flag[0] > 0 &&
            select_flag[0] < 511 &&
            select_flag[0] === select_flag[1] &&
            select_flag[1] === select_flag[2]
              ? select_flag[0]
              : 0;
          const next_val =
            preselected_row_mask > 0
              ? preselected_row_mask
              : select_flag[col] === 511 &&
                  select_flag[(col + 1) % 3] === 0 &&
                  select_flag[(col + 2) % 3] === 0
                ? 0
                : 511;
          select_flag[0] = 0;
          select_flag[1] = 0;
          select_flag[2] = 0;
          select_flag[col] = next_val;
        } else if (result % 10 < 4) {
          // 単独指定：111-113 等 → 对应列的该层翻转
          select_flag[(result % 10) - 1] ^= compare_bit;
        }
      } else if (
        result === 0 ||
        (result >= 60 && result < 89 && item_count(result) > 0)
      ) {
        // 陷阱の指定：写入所有选中单元（0 = 解除 → -1）
        if (
          select_flag[0] === 0 &&
          select_flag[1] === 0 &&
          select_flag[2] === 0
        ) {
          dialogue[1] = -1;
        } else {
          let compare_bit = 1;
          // #806：顺带数一下真写了几格，供回执文字用
          let written = 0;
          for (let l = 0; l < 9; l += 1) {
            for (let c = 0; c < 3; c += 1) {
              if ((select_flag[c] & compare_bit) !== 0) {
                flag_set(l + c * 10 + 300, result === 0 ? -1 : result);
                written += 1;
              }
            }
            compare_bit *= 2;
          }
          // 【#804】装载完成 → **自动取消勾选**（装上的格子转为绿色）
          select_flag[0] = 0;
          select_flag[1] = 0;
          select_flag[2] = 0;
          // #806：明文回执——配了几格、配的是什么，下一帧写在矩阵下方
          notice =
            result === 0
              ? `已解除 ${written} 个格子的陷阱`
              : `已在 ${written} 个格子配置「${item_name(result) || `#${result}`}」`;
          notice_color = result === 0 ? COLOR_DIM : COLOR_NOTICE;
          if (result >= 60 && written > 0) {
            try {
              await require('#/system/quest-bus').quest_state_daily();
            } catch (_) {
              /* 增益层 */
              log_caught_error('page/page-dungeon-info2:dungeon_info2', _);
            }
          }
        }
      }
    } else if (display_flag === 1) {
      // 设施設定時の入力判定
      if (dialogue[1] > 0) {
        // 确认对话的输入
        if (result === 0) {
          const current = build_plan(select_flag[0], dialogue[0]);
          if (current.cost !== build.cost ||
              current.rooms.length !== build.rooms.length ||
              current.rooms.some((slot, i) => slot !== build.rooms[i])) {
            notice = '待修建楼层或造价已变化，请重新选择。未扣款。';
            notice_color = COLOR_DIM;
            dialogue[1] = 0;
          } else if (build.cost === 0 || era_flag.money >= build.cost) {
            for (const slot of build.rooms) flag_set(slot, dialogue[0]);
            const built_facility = dialogue[0] !== 0;
            if (built_facility) {
              era_flag.money -= build.cost;
              era_exflag.legit_money -= build.cost;
            }
            if (!built_facility) {
              select_flag[0] = 0;
            }
            dialogue[0] = 0;
            dialogue[1] = 0;
            if (built_facility) {
              try {
                await require('#/system/quest-bus').quest_state_daily();
              } catch (_) {
                /* 增益层 */
                log_caught_error('page/page-dungeon-info2:dungeon_info2', _);
              }
            }
          } else {
            dialogue[1] = -2;
          }
        } else if (result === 1) {
          dialogue[0] = 0;
          dialogue[1] = 0;
        }
        continue;
      }
      if (result === 210) {
        // 【2026-10-27】建造页直连扩建：勾选楼层 → 每层 2000G、设施等级 +1（上限 3）。
        // 条件与迎击侧同口径：必须是有设施的楼层（通路不算）、未到上限、钱够。
        const expandable = [];
        for (let l = 0; l < 9; l += 1) {
          if ((select_flag[0] & (1 << l)) === 0) continue;
          const room_id = l + ROOM_ID_BASE + 1; // FLAG:350-358
          const room = flag_get(room_id);
          if (room < 500 || room > 511) continue; // 没设施 / 通路
          if ((flag_get(room_id + ROOM_LEVEL_OFFSET) || 0) >= EXPAND_LEVEL_MAX) continue;
          expandable.push(room_id);
        }
        if (select_flag[0] === 0) {
          notice = '先勾选要扩建的楼层（点左边的阶层编号）';
          notice_color = COLOR_DIM;
        } else if (expandable.length === 0) {
          notice = `所选楼层没有可扩建的设施（没有设施、或已经扩到 ${EXPAND_LEVEL_MAX} 级）`;
          notice_color = COLOR_DIM;
        } else if (era_flag.money < get_expand_cost() * expandable.length) {
          notice = `扩建 ${expandable.length} 层共需 ${get_expand_cost() * expandable.length}G，钱不够`;
          notice_color = COLOR_DIM;
        } else {
          for (const room_id of expandable) {
            flag_set(
              room_id + ROOM_LEVEL_OFFSET,
              (flag_get(room_id + ROOM_LEVEL_OFFSET) || 0) + 1,
            );
          }
          const spent = get_expand_cost() * expandable.length;
          era_flag.money -= spent;
          era_exflag.legit_money -= spent;
          let next_mask = 0;
          for (let l = 0; l < 9; l += 1) {
            if ((select_flag[0] & (1 << l)) === 0) continue;
            const room_id = l + ROOM_ID_BASE + 1;
            const room = flag_get(room_id);
            if (room >= 500 && room <= 511 && (flag_get(room_id + ROOM_LEVEL_OFFSET) || 0) < EXPAND_LEVEL_MAX) {
              next_mask |= 1 << l;
            }
          }
          select_flag[0] = next_mask;
          notice = `已扩建 ${expandable.length} 层的设施（各 +1 级，上限 ${EXPAND_LEVEL_MAX} 级），共花 ${spent}G${next_mask ? '（未满级楼层已保持勾选，可继续点[210]升至3级）' : ''}`;
          notice_color = COLOR_NOTICE;
        }
        continue;
      }
      if (result > 100 && result < 200) {
        // 単独指定（阶层面板按钮 110-190）
        select_flag[0] ^= 1 << (Math.floor(result / 10) - 11);
      } else if (result === 200) {
        // 全指定
        select_flag[0] = select_flag[0] === 511 ? 0 : 511;
      } else if (result === 0 || (result >= 500 && result < 512)) {
        // 只有实际改建的楼层才计入确认对话。
        if (select_flag[0] === 0) {
          dialogue[1] = -1;
        } else {
          dialogue[0] = result;
          build = build_plan(select_flag[0], result);
          dialogue[1] = build.rooms.length;
          if (dialogue[1] === 0) {
            notice = '所选楼层均已是该设施或通路，无需重复修建，未扣款。';
            notice_color = COLOR_DIM;
          }
        }
      }
    } else {
      // 宝物設定時の入力判定
      if (result > 100 && result < 200) {
        // 単独指定
        select_flag[0] ^= 1 << (Math.floor(result / 10) - 11);
      } else if (result === 200) {
        // 全指定
        select_flag[0] = select_flag[0] === 511 ? 0 : 511;
      } else if (
        result === 0 ||
        (result >= 300 && result < 340 && item_count(result) > 0)
      ) {
        // 宝物の指定：写入所有选中层的宝箱槽
        if (select_flag[0] === 0) {
          dialogue[1] = -1;
        } else {
          let compare_bit = 1;
          for (let l = 0; l < 9; l += 1) {
            // IF SELECT_FLAG & COMPARE_BIT（裸名 = [0]，宝物页只用 [0]）
            if ((select_flag[0] & compare_bit) !== 0) {
              flag_set(l + 340, result);
            }
            compare_bit *= 2;
          }
          // 【#804】装载完成 → 自动取消勾选（装上的格子转为绿色）
          select_flag[0] = 0;
        }
      }
    }
    // 全設定時：[900]-[902] 标签页切换（选择位图清零）
    if (result >= 900 && result <= 902) {
      display_flag = result % 10;
      select_flag[0] = 0;
      select_flag[1] = 0;
      select_flag[2] = 0;
    }
    // コンフィグ「怪物迎撃禁止」（FLAG:5 位 4 翻转）
    if (result === 100) {
      flag_set(5, flag_get(5) ^ 16);
    }
    if (result === 903) {
      const { cycle_lure_doctrine } = require('#/system/atelier-homestead');
      const next_doc = cycle_lure_doctrine();
      notice = `已切换迎击防线教条为：【${next_doc.short_label}】`;
      notice_color = COLOR_NOTICE;
      try {
        await require('#/system/quest-bus').quest_state_daily();
      } catch (_) {
        /* 增益层 */
        log_caught_error('page/page-dungeon-info2:dungeon_info2', _);
      }
    }
    if (result === 904) {
      const { page_atelier } = require('#/page/page-atelier');
      await page_atelier();
    }
    // 部下の表示（[10]-[14]）
    if (result >= 10 && result <= 14) {
      // $PRINT 块：部下一览（内部等输入；[100-199] → MONSTER_SETUP 后重画）
      for (;;) {
        const sub_result = await print_subordinates(result);
        if (sub_result >= 100 && sub_result < 200) {
          // CALL MONSTER_SETUP, RESULT → GOTO PRINT（重画部下一览）
          await monster_setup(sub_result);
          continue;
        }
        // [999] 返回（或其它值——INPUT 后只判 100-199，其余落空回到
        // 主循环 CONTINUE）
        break;
      }
    }
    // SIF RESULT != 999 → CLEARLINE（主循环顶部 redraw 承担）
  }
  // 尾部复位 + REDRAW 1（局部变量天然复位，免）
}

module.exports = {
  dungeon_info2,
  enemy_compare,
  enemy_exist2,
  monster_setup,
};
