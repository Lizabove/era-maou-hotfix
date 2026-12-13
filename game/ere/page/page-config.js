/**
 * @file 玩家设定画面（issue #463）。
 *
 * 颜色不镜像：过滤开关与过滤状态原本用 SETCOLOR 深灰标记「已过滤」，
 * 本项目画面组件不复刻纯视觉状态（同 LIFE_BAR/立绘先例）。过滤状态里
 * 颜色是唯一状态载体，改用「〇/×」文字标记保留可读信息，不静默丢弃。
 *
 * 按钮不能拼接：printButton 独占一行，「不换行输出 + 状态函数接着打印」
 * 拼一行的写法在这里行不通。凡状态展示依赖独立函数的选项
 * （[13]/[21]/[27]/[29]），改造成 `*_text()` 纯文本 helper 供行内按钮拼接；
 * 状态文本没有第二个调用方，不再保留独立打印包装。
 *
 * 每个选择循环每轮绘制前换屏（ADR-0009）：画面上只有当前这一屏的菜单。
 */

// 【悬赏 2026-10-24 P1】事件上报
const { quest_report } = require('#/system/quest-bus');
const era = require('#/era-electron');
const { call_handler } = require('#/system/event-bus-lite');
const { music_menu } = require('#/page/page-bgm');
const {
  isekai_roster_menu,
  isekai_config_status_text,
} = require('#/page/page-isekai-roster');
const era_flag = require('#/era-utils/era-flag');
const era_global = require('#/era-utils/era-global');
const era_modsave = require('#/era-utils/era-modsave');
const era_exflag = require('#/era-utils/era-exflag');
const { change_screen } = require('#/page/components/screen-change');
const { config_age_setting } = require('#/page/page-config-age');
const { get_look_info, KIND } = require('#/chara/look-info');
const { game } = require('#/facade/game');
const { chara } = require('#/facade/chara');

/** GETBIT(X, n)：FLAG:5 用到位 32-36，位运算在 JS 里按 32 位截断会溢出，改算术运算 */
function getbit(v, n) {
  return Math.floor(v / 2 ** n) % 2;
}

/** INVERTBIT X, n（返回新值；写回由调用方，原因同上） */
function invertbit(v, n) {
  return getbit(v, n) ? v - 2 ** n : v + 2 ** n;
}

/** 5 类过滤的中文标签（config_filter_setting/filter_status_text 共用） */
const FILTER_LABELS = [
  '爱抚系过滤',
  '器具系过滤',
  '私处性交系过滤',
  '肛门性交系过滤',
  'SM系过滤',
  // 位 5：AM `CONFIG("実行判定过滤器")` —— 开着的指令若**只被实行值门挡住**，
  // 仍显示在菜单里（二次判定时给实行值 +1000，见 train-loop.js 的 scan_usable_commands）。
  '显示实行值不足的指令',
];

/**
 * config_filter_setting：调教指令过滤开关（FLAG:25 位 0-4，
 * game.train.指令过滤）。
 *
 * 每轮绘制前换屏：切换后的新菜单独占一屏，不与上一轮叠加（ADR-0009）。
 */
async function config_filter_setting() {
  for (;;) {
    await change_screen();
    const v = game.train.指令过滤;
    for (let i = 0; i < FILTER_LABELS.length; i++) {
      // 字符串用 + 拼接而非模板串：ESLint no-irregular-whitespace 默认跳过普通
      // 字符串字面量、不跳过模板字面量，本行的全角空格填充需要避开这条差异
      era.printButton(
        FILTER_LABELS[i] +
          '　' +
          (i <= 1 ? '　' : '') +
          ' 当前：' +
          (getbit(v, i) ? 'ON' : 'OFF'),
        i,
      );
    }
    era.drawLine();
    era.printButton('返回', 100);
    const result = await era.input();
    if (result === 100) {
      return 0;
    }
    if (result >= 0 && result < FILTER_LABELS.length) {
      game.train.指令过滤 = invertbit(v, result);
    }
  }
}

/**
 * filter_status_text：过滤状态单行摘要。文本内联进 [13] 按钮行（见文件头
 * 「按钮不能拼接」），本函数是唯一文本载体，颜色不镜像（改〇/× 文字标记）。
 */
function filter_status_text() {
  const v = game.train.指令过滤;
  const SHORT_LABELS = ['爱抚', '器具', '私处类', '肛门类', 'SM系'];
  return SHORT_LABELS.map(
    (label, i) => label + (getbit(v, i) ? '×' : '〇') + '　',
  ).join('');
}

/**
 * config_virgin_conceded_setting：陷落之后处女主动献身发生方式三态菜单，
 * 写 era_flag.virgin_conceded_mode（FLAG:38 = 选项值-1）。
 *
 * FLAG:38 无归属条目、且与属主 system 的 FLAG:37 同属合并区间「37-38」
 * （ownership/flag-ownership.yml），从 page 域裸写会被域检查判定为新增跨域
 * 裸写（tools/domain-ledger.mjs 已冻结、不接受新条目）——改走 era_flag 具名
 * 访问器（yml/Flag.yml 已登记，见 #468 的 arcana_fort_stage 先例）。
 *
 * 无效输入清一行后重新等待（行为保留）。
 */
async function config_virgin_conceded_setting() {
  era.printButton('从不发生', 0);
  era.printButton('每人一次', 1);
  era.printButton('持续触发', 2);
  era.drawLine();
  era.printButton('返回', 100);
  for (;;) {
    const result = await era.input();
    if (result >= 0 && result <= 2) {
      era_flag.virgin_conceded_mode = result - 1;
      return 0;
    }
    if (result === 100) {
      return 0;
    }
    await era.clear(1);
  }
}

/**
 * virgin_conceded_status_text：三态文案（从不发生/每人一次/持续触发）。
 * 文本内联进 [21] 按钮行，本函数是唯一文本载体。
 */
function virgin_conceded_status_text() {
  const v = era_flag.virgin_conceded_mode;
  if (v <= -1) {
    return '从不发生';
  }
  if (v === 0) {
    return '每人一次';
  }
  return '持续触发';
}

/**
 * config_penis_you_setting：魔王的阴茎状态设定，写
 * chara(0).chara.阴茎的状态（TALENT:0:318，与 ask_penis_size 共用门面）。
 *
 * 单次输入，无重试循环——非 999、非 0-4 的输入直接落到函数尾、无效输入
 * 静默无操作（既有行为，不补校验）。
 *
 * 确认回显是「打印 + 等键」一条显示行——等键保证玩家在下一次整页重绘
 * 清屏前看到结果；ere 侧用 printAndWait 承载该语义，单纯的 print 会在
 * config_menu 下一轮 redraw 里一闪即逝。
 */
async function config_penis_you_setting() {
  // 标题行自成一行——正文不带尾换行（多写 `\n` 会多出空行，#615）
  era.print('魔王的兵器是如意金箍棒，可大也可小！');
  era.printButton('- 普通', 0);
  era.printButton('- 巨根', 1);
  era.printButton('- 短小包茎', 2);
  era.printButton('- 包茎', 3);
  era.printButton('- 马阴茎', 4);
  era.drawLine();
  era.printButton('- 返回', 999);
  const result = await era.input();
  if (result === 999) {
    return 0;
  }
  if (result >= 0 && result <= 4) {
    const PENIS_LABELS = [
      '《普通》',
      '《巨根》',
      '《短小包茎》',
      '《包茎》',
      '《马阴茎》',
    ];
    // 「打印 + 等键」是一条显示行（printAndWait = print + 等键），
    // 正文不带尾换行（#615）
    await era.printAndWait(`你的鸡鸡状态：${PENIS_LABELS[result]}`);
    chara(0).chara.阴茎的状态 = result;
  }
  return 0;
}

/**
 * adventurer_gender_status_text：冒险者性别限制的档位文案。该设定是公共
 * 存档变量，#547 落 yml/Global.yml id 3（era_global.adventurer_gender）：
 * EVENTFIRST 链开局重置 -1，[27] 六档循环。文本内联进 [27] 按钮行，
 * 本函数是唯一文本载体。
 */
function adventurer_gender_status_text() {
  switch (era_global.adventurer_gender) {
    case -1:
      return '女多男少';
    case 0:
      return '只有女性';
    case 1:
      return '只有男性';
    case 2:
      return '男多女少';
    case 3:
      return '男女持平';
    case 4:
      return '全是扶她';
    default:
      return '';
  }
}

/**
 * prostitution_effect_status_text：卖淫对奴隶售价影响的档位文案。该设定
 * 是存档变量，#547 落 yml/ModSave.yml id 0（era_modsave.prostitution_effect）：
 * 0 负面（未初始化即 0，文案自带「（默认设置）」）、1 正面、2 无影响。
 * 文本内联进 [29] 按钮行，本函数是唯一文本载体。
 */
function prostitution_effect_status_text() {
  if (era_modsave.prostitution_effect === 0) {
    return '【负面】让奴隶的售价下降（默认设置）';
  }
  if (era_modsave.prostitution_effect === 1) {
    return '【正面】让奴隶的售价上升';
  }
  return '【无影响】不会影响奴隶售价';
}

function draw_config_page(page) {
  era.drawLine();
  const v5 = game.dungeon.游戏设定;
  // 字符串用 + 拼接而非模板串：ESLint no-irregular-whitespace 默认跳过普通
  // 字符串字面量、不跳过模板字面量，本函数大量全角空格填充需要避开这条差异
  if (page === 0) {
    era.printButton(
      '勇者投降后的凌辱　　　　　当前：' +
        (!getbit(v5, 0)
          ? '禁止'
          : getbit(v5, 16)
            ? '每次询问旁观'
            : '自动简报（默认，免弹窗）'),
      0,
    );
    era.printButton(
      '勇者强化　　　　　　　　　当前：' +
        (getbit(v5, 1) ? '新的勇者会随游戏天数按比例增强' : '勇者等级维持'),
      1,
    );
    era.printButton(
      '怀孕分娩功能　　　　　　　当前：' + (getbit(v5, 2) ? 'ON' : 'OFF'),
      2,
      { title: '有效记录先做受孕初判，再于换日确认。可在角色档案「状态经验」查看当前条件和药效。' },
    );
    era.printButton(
      '勇者自动处刑功能　　　　　当前：' + (getbit(v5, 3) ? 'ON' : 'OFF'),
      3,
    );
    era.printButton(
      // 【2026-10-25 文案订正】位 4 = 「无敌人开关」：置 1 = 关闭（勇者只跟怪物
      //   练兵、不开打），置 0 = 开启（小怪会主动拦勇者）。原先把「训练」的
      //   说明挂在「开启」一侧，与实际正好相反。
      '怪物迎击　　　　　　　    当前：' +
        (getbit(v5, 4) ? '关闭（只练兵、不拦截）' : '开启（小怪会主动拦勇者）'),
      4,
    );
    era.printButton(
      '地牢战报模式　　　　　　　当前：' +
        (!getbit(v5, 5) || getbit(v5, 18)
          ? '极速总账（探索与战斗全折叠）'
          : getbit(v5, 17)
            ? '经典全量轮播（跑图+战斗逐条播）'
            : '智能简报（默认，跑图折叠/保留战斗）'),
      5,
    );
    era.printButton(
      '自动补充陷阱　　　　　　　当前：' + (getbit(v5, 6) ? 'ON' : 'OFF'),
      6,
    );
    era.printButton(
      'NTR功能　 　　　　　　　　当前：' + (getbit(v5, 7) ? 'ON' : 'OFF'),
      7,
    );
    era.printButton(
      '素质分类显示　　　　　　　当前：' + (getbit(v5, 8) ? 'ON' : 'OFF'),
      8,
    );
    era.printButton(
      '战斗演出样式　　　　　　　当前：' +
        (getbit(v5, 9)
          ? '一屏紧凑文字（无HUD/免回车）'
          : '魔塔战斗HUD（默认，动态浮窗）'),
      9,
    );
    era.printButton(
      '怀孕迎击与临产调教　  当前：' + (getbit(v5, 10) ? '允许' : '禁止'),
      10,
    );
    era.printButton(
      '服装系统 　　　　　　　　当前：' + (game.system.着衣系统 ? 'ON' : 'OFF'),
      11,
    );
    era.printButton(
      '濒死时自动结束调教 　　　当前：' +
        (game.system.濒死自动结束调教 ? 'ON' : 'OFF'),
      12,
    );
    era.printButton(
      '调教时的过滤　　　　　　 当前：' + filter_status_text(),
      13,
    );
  } else {
    const af = era_flag.adventurer_flags;
    era.printButton(
      '自我介绍式的角色信息　　 当前：' + (getbit(v5, 11) ? 'ON' : 'OFF'),
      14,
    );
    era.printButton(
      '显示角色的年龄/三围　　  当前：' +
        (getbit(v5, 12) ? 'ON' : 'OFF') +
        '/' +
        (getbit(v5, 15) ? 'ON' : 'OFF'),
      15,
    );
    era.printButton(
      '解除勇者收录限制   　 　 当前：' + (getbit(v5, 32) ? 'ON' : 'OFF'),
      16,
    );
    era.printButton(
      '新探索模式         　 　 当前：' + (getbit(v5, 33) ? 'ON' : 'OFF'),
      17,
    );
    era.printButton(
      '显示高级调教指令的名称   当前：' + (getbit(v5, 34) ? 'ON' : 'OFF'),
      18,
    );
    era.printButton(
      '你那宝贝兵器的现状 　　　当前：' + get_look_info(0, KIND.PENIS),
      19,
    );
    era.printButton(
      '自动提升角色能力         当前：' +
        (getbit(v5, 35) ? 'ON' : 'OFF') +
        (getbit(v5, 36) ? ' (仅主要)' : ''),
      20,
    );
    era.printButton(
      '陷落之后处女主动献身　　 当前：' + virgin_conceded_status_text(),
      21,
    );
    // [22] 男冒险者许可：该菜单文字本就是注释态（未公开的隐藏
    // 分支），但分发仍受理 22——不渲染按钮，只留分发
    era.printButton(
      '勇者出现时显示素质　　 当前：' + (getbit(af, 1) ? 'ON' : 'OFF'),
      23,
    );
    era.printButton(
      '勇者的恋爱发展　　　　　 当前：' + (getbit(af, 2) ? '允许' : '禁止'),
      24,
    );
    era.printButton(
      '勇者任务公告栏  　　　 当前：' + (getbit(af, 3) ? '禁止' : '允许'),
      25,
    );
    // [26] 铁石心肠 = EX_FLAG:9000 位 1。原版是 MOD_SWITCH 的第 2 项（位表见
    // MOD_SWITCH.ERB:5-7：位 0 魔界银行 / 位 1 铁石心肠 / 位 2 打工）。
    // 位 0、位 2 的外挂内容（魔界银行、打工系统）确不移植；但**位 1 是主线
    // 开关**——移植侧 event-execution-batch.js:142、event-execution.js:52、
    // page-chara-number-swap.js:128 都在读它，决定带 EX_TALENT:1（近卫）的角色
    // 能否进处刑列表 / 处刑 / 换号。原版靠 MODLIST 切换，入口一并删掉后该位
    // 恒 0、近卫永久不可处刑，故这里单把位 1 接回来。位 0 / 位 2 的外挂仍不接。
    // [28] 立绘开关仍判不移植（#542），不入本页。
    era.printButton(
      '铁石心肠（后代可处刑/可迎击） 当前：' +
        ((era_exflag.mod_switch_bits & 2) !== 0 ? 'ON' : 'OFF'),
      26,
    );
    era.printButton(
      '出现冒险者的性别限制　　 当前：' + adventurer_gender_status_text(),
      27,
    );
    era.printButton(
      '卖淫对奴隶售价的影响　　 当前：' + prostitution_effect_status_text(),
      29,
    );
    const video_policy_labels = ['每次询问', '总是出售', '总是私藏'];
    const milk_policy_labels = ['每次询问', '总是出售', '总是装瓶自留'];
    era.printButton(
      '调教录像结算偏好　　　　 当前：' +
        (video_policy_labels[era_exflag.get_video_policy()] || '每次询问'),
      33,
    );
    era.printButton(
      '调教母乳结算偏好　　　　 当前：' +
        (milk_policy_labels[era_exflag.get_milk_policy()] || '每次询问'),
      34,
    );
    const pace_mode_labels = [
      '自动轮播·标准(0.8s)',
      '自动轮播·慢速(1.5s)',
      '自动轮播·快速(0.35s)',
      '手动逐行(侵略同款·右键快进)',
    ];
    era.printButton(
      '播报与滚动节奏　　　　　 当前：' +
        (pace_mode_labels[era_global.carousel_pace_mode] || pace_mode_labels[0]),
      35,
    );
    // [30]「失控事件开关」已随失控事件整体封存（2026-10-22，操作者要求）：
    // 两段等级爆炸判定已从 EVENTTURNEND 删除，这个开关已无作用，按钮与分发
    // 一并撤掉（旧存档里的 modsave:1 仍保留声明，只是没人读）。
  }
  // [31] 音乐设置 —— 【2026-10-22】挪到列表末尾；【2026-10-23 操作者口径】
  // 它跟「上一页/返回/下一页」不是一类东西，不再和导航键贴在一起：
  // 这里作为本页最后一项紧跟设定项，导航行之前由 config_menu 补分割线。
  era.printButton('音乐设置 / 场景试听 / 配乐署名', 31);
  era.printButton('异界勇者名册与自然混入　　 当前：' + isekai_config_status_text(), 32);
}

/**
 * config_menu 的输入分发，与渲染/输入获取分离（同 page-shop.js 的
 * show_shop/usershop 二分）：[22] 男冒险者许可的菜单文字本就是
 * 注释态（未公开隐藏分支），不会被任何 printButton 打印，era.input() 的
 * 按钮白名单校验（#130）永远拒收它——必须绕开 era.input() 直调本函数才能
 * 测到，与 page-shop.js 的 110/111、520-530 抽查同一必要性。
 *
 * @param {number} local 菜单编号（输入值）
 * @param {number} page 当前页（0/1）
 * @returns {Promise<number | null>} 新的 page（未变化的分支原样返回）；
 *   null 表示应退出 config_menu（[100] 分支）
 */
async function dispatch_config(local, page) {
  if (local === 31) {
    await music_menu();
  } else if (local === 32) {
    await isekai_roster_menu();
  } else if (local === 100) {
    return null;
  } else if (local === 101 || local === 102) {
    return (page + 1) % 2;
  } else if (local === 0) {
    let v = game.dungeon.游戏设定;
    if (!getbit(v, 0)) {
      v = invertbit(v, 0);
      if (getbit(v, 16)) v = invertbit(v, 16);
    } else if (!getbit(v, 16)) {
      v = invertbit(v, 16);
    } else {
      v = invertbit(v, 0);
      v = invertbit(v, 16);
    }
    game.dungeon.游戏设定 = v;
  } else if (local === 5) {
    let v = game.dungeon.游戏设定;
    const is_minimal = !getbit(v, 5) || getbit(v, 18);
    const is_full = !is_minimal && getbit(v, 17);
    if (!is_minimal && !is_full) {
      // 智能简报 -> 经典全量轮播
      if (!getbit(v, 5)) v = invertbit(v, 5);
      if (!getbit(v, 17)) v = invertbit(v, 17);
      if (getbit(v, 18)) v = invertbit(v, 18);
    } else if (is_full) {
      // 经典全量轮播 -> 极速总账
      if (getbit(v, 5)) v = invertbit(v, 5);
      if (getbit(v, 17)) v = invertbit(v, 17);
      if (!getbit(v, 18)) v = invertbit(v, 18);
    } else {
      // 极速总账 -> 智能简报（默认）
      if (!getbit(v, 5)) v = invertbit(v, 5);
      if (getbit(v, 17)) v = invertbit(v, 17);
      if (getbit(v, 18)) v = invertbit(v, 18);
    }
    game.dungeon.游戏设定 = v;
  } else if (local >= 1 && local <= 10) {
    game.dungeon.游戏设定 = invertbit(game.dungeon.游戏设定, local);
  } else if (local === 11) {
    game.system.着衣系统 = game.system.着衣系统 ? 0 : 1;
  } else if (local === 12) {
    game.system.濒死自动结束调教 = game.system.濒死自动结束调教 ? 0 : 1;
  } else if (local === 13) {
    await config_filter_setting();
  } else if (local === 14) {
    game.dungeon.游戏设定 = invertbit(game.dungeon.游戏设定, 11);
  } else if (local === 15) {
    await config_age_setting();
  } else if (local === 16) {
    game.dungeon.游戏设定 = invertbit(game.dungeon.游戏设定, 32);
  } else if (local === 17) {
    game.dungeon.游戏设定 = invertbit(game.dungeon.游戏设定, 33);
  } else if (local === 18) {
    game.dungeon.游戏设定 = invertbit(game.dungeon.游戏设定, 34);
  } else if (local === 19) {
    await config_penis_you_setting();
  } else if (local === 20) {
    let v = game.dungeon.游戏设定;
    if (!getbit(v, 35)) {
      v = invertbit(v, 35);
    } else if (!getbit(v, 36)) {
      v = invertbit(v, 36);
    } else {
      v = v - 2 ** 35 - 2 ** 36;
    }
    game.dungeon.游戏设定 = v;
  } else if (local === 21) {
    await config_virgin_conceded_setting();
  } else if (local >= 22 && local <= 25) {
    era_flag.adventurer_flags = invertbit(
      era_flag.adventurer_flags,
      local - 22,
    );
  } else if (local === 26) {
    // [26] 铁石心肠：EX_FLAG:9000 位 1 取反（原版 MOD_SWITCH.ERB:42 的
    // `INVERTBIT EX_FLAG:9000,RESULT`，此处 RESULT = 1；同款位取反写法见
    // event-execution-batch.js:547 对位 2 的 `^= 4`）
    era_exflag.mod_switch_bits ^= 2;
  } else if (local === 27) {
    // [27] 冒险者性别：-1→0→1→2→3→4→-1 六档循环（era_global 公共存档变量）
    era_global.cycle_adventurer_gender();
  } else if (local === 29) {
    // [29] 卖淫影响：0→1→2→0 三档循环（era_modsave 存档变量）
    era_modsave.cycle_prostitution_effect();
  } else if (local === 33) {
    era_exflag.set_video_policy((era_exflag.get_video_policy() + 1) % 3);
  } else if (local === 34) {
    era_exflag.set_milk_policy((era_exflag.get_milk_policy() + 1) % 3);
  } else if (local === 35) {
    era_global.carousel_pace_mode = (era_global.carousel_pace_mode + 1) % 4;
    if (typeof era.saveGlobal === 'function') {
      try {
        await era.saveGlobal();
      } catch (_) {
        // non-fatal
      }
    }
  }
  // [30] 失控事件开关的分发已删（2026-10-22 随失控事件整体封存，见
  // draw_config_page 内的封存注）。旧存档的 modsave:1 保留声明、无人读。
  return page;
}

/**
 * config_menu：玩家设定主菜单，两页翻页，[100] 返回。
 *
 * 导航行（[102]上一页/[100]返回/[101]下一页）原来是三段输出拼在同一行；
 * 引擎的 printButton 独占一行（AGENTS.md 已确认的渲染层约束），改竖排
 * 三个按钮，功能（编号与文案）不变，只是不再横排——同 LIFE_BAR/立绘
 * 先例，视觉排布不镜像。
 *
 * 【2026-10-23 操作者口径】导航行是「翻页/退出」，和上面的设定项、
 * 音乐设置不是一类，绘制时用一条分割线隔开。
 */
async function config_menu() {
  let page = 0;
  for (;;) {
    // 每轮绘制前换屏：画面上只有当前这一屏（ADR-0009）
    await change_screen();
    try {
      call_handler('ui:emit_generic_subpage', {
        subpage: 'config',
        title: '游戏设置',
        includeGold: false,
        quickActions: [{ acc: 100, label: '返回据点', isExit: true }],
      });
    } catch (_) {}
    draw_config_page(page);
    // 导航行与上面的设定项、音乐设置分开：它们是两类不同的操作
    //（2026-10-23 操作者口径）。
    era.drawLine();
    era.printButton('上一页', 102);
    era.printButton('返回', 100);
    era.printButton('下一页', 101);
    const local = await era.input();
    const snap_before = JSON.stringify([
      game.dungeon.游戏设定,
      game.system.着衣系统,
      game.system.濒死自动结束调教,
      era_flag.adventurer_flags,
      era_exflag.mod_switch_bits,
      era_exflag.train_output_policy,
      era_global.adventurer_gender,
      era_global.isekai_spawn_rate,
      era_global.isekai_enabled_packs,
      era_global.carousel_pace_mode,
      era_modsave.prostitution_effect,
      era.get('flag:501'),
      era.get('flag:503'),
      era.get('flag:504'),
    ]);
    const next_page = await dispatch_config(local, page);
    const snap_after = JSON.stringify([
      game.dungeon.游戏设定,
      game.system.着衣系统,
      game.system.濒死自动结束调教,
      era_flag.adventurer_flags,
      era_exflag.mod_switch_bits,
      era_exflag.train_output_policy,
      era_global.adventurer_gender,
      era_global.isekai_spawn_rate,
      era_global.isekai_enabled_packs,
      era_global.carousel_pace_mode,
      era_modsave.prostitution_effect,
      era.get('flag:501'),
      era.get('flag:503'),
      era.get('flag:504'),
    ]);
    // 【悬赏】动过设定页的一项（子菜单取消未改动或导航/返回不算）
    if (
      local !== 100 &&
      local !== 101 &&
      local !== 102 &&
      (snap_before !== snap_after || local === 31)
    ) {
      await quest_report('config_change');
    }
    if (next_page === null) {
      return 0;
    }
    page = next_page;
  }
}

module.exports = {
  config_filter_setting,
  filter_status_text,
  config_virgin_conceded_setting,
  virgin_conceded_status_text,
  config_penis_you_setting,
  adventurer_gender_status_text,
  prostitution_effect_status_text,
  config_menu,
  dispatch_config,
};
