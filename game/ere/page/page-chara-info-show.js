/**
 * @file 角色信息画面的主分发（show_chara_info）与它的两个十六进制帮手。
 *
 * 页码分支（page 形参）：
 *   -2 贡品时 / -1 调教时 / 0 首页 / 1 状态 / 2 外观 / 3 素质条件
 *   / 4 个人志（2026-10-27 起可达，入口在 page-chara-info.js 的 [998] 后页）。
 * **进入即换 TARGET、退出即恢复**（进入换入目标、退出恢复为进入前的
 * 值）：look_info 等被调段按 TARGET 取语尾口上，不换的话
 * 调用方（如开局形象确认的 -2 页）会拿魔王的口上编号打出一排语尾占位、
 * 战役路径则会沿用上一次调教对象的口上（#565 返工第 2 条引擎实测）；
 * 换手用 try/finally，献祭分支的 continue/return 也走恢复。
 * 显式 cid 形参承载目标角色（换入与换出的目标值相等——
 * 包装层存的就是进入时的 TARGET）。
 *
 * 实现取舍（各条注明依据）：
 *   - 记录进入时的行数 / 末尾「不足 27 行补空行」按 `era.getLineCount()`
 *     直译（引擎有该 API），补的是**从进入本函数起**的行数；
 *   - 献祭完成分支（状态位 = STATE_SACRIFICED）的三个无通道点：
 *       · 取窗口背景色决定横幅用白字还是黑字——引擎没有
 *         背景色的读取通道，改以 `background` 形参承载（缺省 `0x000000`，
 *         即本作默认背景），`hex_to_dec` / `color_judgment_wor_b` 两个函数
 *         本身保留实现并用例直驱；
 *       · 加粗开关——引擎无字体样式通道，整段不镜像；
 *       · 输入回环的就地清行重绘——项目通例不做（page-chara-info.js
 *         文件头同款），列表用 `for(;;)` 重画；
 *     `directToHomePage` 标记只在本函数里写、无人读，故不落表，改为
 *     返回值 `1` 传达「直接回首页」——show_chara_info 的三个调用点都
 *     丢弃返回值，行为等价；
 *   - 献祭后的重画用外层 `for(;;)` 承载（`shadow` 就是进入时的
 *     cid，重新开始等价于原地重画）；
 *   - 序号世界改角色 ID 世界（项目通例）：名单循环遍历
 *     `era.getAddedCharacters()`，打印与接受的都是角色 ID；名单行的快捷键
 *     与同屏的固定编号（六个条件键 [1000]-[1005]、返回 [999]）共存——后代
 *     ID 因此必须落在固定编号之上（chara-pregnancy.js 的 FIRST_CHILD_ID =
 *     100000，issue #560 的决定；静态检查见 test/child-id-collision.test.js），
 *     而预设 ID 在固定编号**之下**，撞号面只剩「预设 ID × 同屏固定按钮」：
 *   - **名单轮的 `[100] 返回` 改 [999]（#586）**：预设 100「怪物的女儿」能以
 *     ID 100 加入，与返回键的 [100] 撞号后这个角色选不中。选点与备选修法的
 *     理由见 LIST_RETURN 的注释；出口轮不打角色行，保留 [100]。
 *   - page 4（个人志·魔王城档案）2026-10-27 起实现：page-chara-info.js 的
 *     `case 102` 把 `sub_page` 放到 <4，两处互相印证（原「结构性不可达、
 *     随 #638 删除」的结论作废）。
 */

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { equip_get } = require('#/system/equip/equip-lookup');
const { show_info_exp } = require('#/page/page-info-exp');
const { show_juel } = require('#/page/page-ablup');
const { change_screen } = require('#/page/components/screen-change');
const {
  show_block,
  show_info_title,
} = require('#/page/components/chara-info-title');
const {
  show_info_abl,
  show_info_mark,
} = require('#/page/components/chara-info-abl-mark');
const { show_data, KARMA_BANDS } = require('#/page/components/chara-data');
const { show_talent } = require('#/page/components/chara-talents');
const {
  show_appearance,
  show_ring,
} = require('#/page/components/chara-appearance');
const { show_talent_condition } = require('#/page/page-chara-talent-condition');
const { get_job_name } = require('#/page/page-select-target');
const { template_no_of } = require('#/chara/chara-pregnancy');
const { look_info } = require('#/chara/look');
const { get_exclusive_profile, is_inner_circle, is_summoned_monster } = require('#/chara/chara-category');
const { get_look_info } = require('#/chara/look-info');
const { party_char_del } = require('#/dungeon/dungeon-party');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const { chara_callname } = require('#/utils/callname-utils');
const { heart, pick_tier, self_call } = require('#/kojo/kojo-text');
const { NBSP, pad_display, pad_left } = require('#/utils/display-width');
const { install: install_text_style, with_style } = require('#/utils/text-style');
const { log_caught_error } = require('#/utils/safe-catch');

const default_rand = (n) => Math.floor(Math.random() * n);

/** CFLAG:1（状态位）的「已献祭」档（写点在 page-shop-labo.js 的献祭召唤分支） */
const STATE_SACRIFICED = 11;
/** CFLAG:1 的「勇者」档（名单里这一档能点开贡品详情） */
const STATE_HERO = 2;
/** 状态位为 0/7/8 时列出的是「可献祭」的角色 */
const SACRIFICABLE_STATES = [0, 7, 8];

/** 献祭满足度的六个分项 CFLAG 下标 */
const SACRIFICE_FLAGS = [800, 801, 802, 803, 804, 805];
/** 满值（合计达到 30 计满） */
const SACRIFICE_FULL = 30;
/** 献祭完成演出的分割线长度（16 个 `-`） */
const BANNER_DASH = 16;
/** 献祭列表的六个条件 kind */
const SACRIFICE_KINDS = [
  '种族',
  '性格',
  '成为勇者的契机',
  '成为勇者前的生活',
  '头发颜色',
  '瞳色',
];
/** 个人志页（page 4）的四段小标题色 / 加成绿 / 心境色 */
const BANNER_COLOR = '#ffd787';
const BUFF_COLOR = '#88ff88';
const HEART_COLOR = '#ff8c69';
/** 列表行的状态配色（三档 + 已献祭的琥珀色） */
const LIST_COLORS = new Map([
  [2, '#d62020'], // rgb(214,32,32)
  [7, '#40d640'], // rgb(64,214,64)
  [8, '#804000'], // rgb(128,64,0)
]);
/** 已献祭星标的琥珀色（rgb(255,200,0)） */
const SACRIFICED_COLOR = '#ffc800';
/** 名单区块补白到 27 行 */
const MIN_LINES = 27;
/**
 * 名单轮的「返回」编号。**#586 起有意改用** 999：
 * 预设 ID 上界 777 < 999 < 本页条件键的下界 1000，既避开全部预设 ID，也避开
 * 后代 ID 段（≥ FIRST_CHILD_ID = 100000）；它同时是项目其余列表页「返回」的
 * 通用编号，且那些页面同样与角色行同屏（page-chara-info.js 的退出名册、
 * sale.js、chara-marriage.js、page-ability-up.js）——本页
 * 只是并入既有惯例，不是新造编号。
 *
 * 为什么必须离开 100：名单轮的角色行以**角色 ID** 作快捷键（项目通例，见
 * 文件头「序号世界改角色 ID 世界」），而预设 100「怪物的女儿」能以 ID 100
 * 加入——生命摇篮 `char_create`（chara-custom.js）在输入不落进 1-16 /
 * 21-30 / 37-60 三段时直接当预设编号，
 * 在 yml/Chara100.yml 在库时 `era.addCharacter(100)` 即成功；
 * 该轮的输入是自由输入（菜单全是纯文本、之前还有一次等键清空白名单，
 * docs/research/plaintext-options.md 的 B 类；该输入同样落进「透传当
 * 预设编号」的放行分支，预设来源见 test/chara-outer.test.js）。死亡苏生的
 * `resulection()`（page-shop-labo.js）是第二条理论入口（输入 199 → 预设
 * 100），但它的前置 flag:1099 死亡登记要求该角色先加入过，属二次路径。
 * 两枚按钮同编号时，`result === 100` 的返回分支先命中，这个角色就选不中
 * （#586）。
 *
 * 为什么不改角色行的编号：给行快捷键加偏移（显示与输入分离）会让**整屏**行的
 * 编号都变成非 ID 的合成数，与名册/批量处刑/目标选择三页「显示 ID、输入 ID」
 * 的既有惯例不一致，还要多一层输入映射；固定编号只是本页 UI 的取值，改它
 * 的代价最小。
 *
 * 出口轮**不打角色行**，它的
 * `[100]` 不动。本常量只服务名单轮；静态检查见
 * test/child-id-collision.test.js 的「预设 ID × 同屏固定按钮」核对。
 */
const LIST_RETURN = 999;

/**
 * hex_to_dec：`0xRRGGBB` 拆成三段十进制。
 *
 * 颜色整数先转成 6 位十六进制串再逐位取值（非十六进制位按 0 处理），
 * 三段按十六进制位权合成（×16）。
 * @param {number} hex 颜色整数（窗口背景色）
 * @param {number[]} dec 输出数组（写 dec[0..2]）
 */
function hex_to_dec(hex, dec) {
  const text = (hex >>> 0)
    .toString(16)
    .toUpperCase()
    .padStart(6, '0')
    .slice(-6);
  const digits = [...text].map((ch) => {
    const value = Number.parseInt(ch, 16);
    return Number.isNaN(value) ? 0 : value;
  });
  dec[0] = digits[0] * 16 + digits[1];
  dec[1] = digits[2] * 16 + digits[3];
  dec[2] = digits[4] * 16 + digits[5];
}

/**
 * color_judgment_wor_b：按背景三段的均值挑白字还是黑字。
 *
 * 均值取 `dec[0..2]`，写回的是 `dec[1..3]`——读写错开一位，结果仍是
 * 三通道同值。
 *
 * @param {number[]} dec 颜色三段（就地改写）
 * @returns {void}
 */
function color_judgment_wor_b(dec) {
  const average = Math.trunc((dec[0] + dec[1] + dec[2]) / 3);
  const value = average <= 128 ? 255 : 0;
  dec[1] = value;
  dec[2] = value;
  dec[3] = value;
}

function cflag(cid, index) {
  return era.get(`cflag:${cid}:${index}`) || 0;
}

/** 六个分项之和 */
function sacrifice_score(cid) {
  return SACRIFICE_FLAGS.reduce((sum, index) => sum + cflag(cid, index), 0);
}

/** 一排分割线（16 个 `-`） */
function dashes() {
  return '-'.repeat(BANNER_DASH);
}

/**
 * 献祭完成分支。**只由 `cflag:1 == STATE_SACRIFICED` 进入**，写点在
 * page-shop-labo.js 的献祭召唤分支（#398 的范围）。
 *
 * @param {number} cid 角色 ID（即 shadow）
 * @param {number} background 背景色（引擎无读取通道，缺省黑）
 * @returns {Promise<boolean>} true = 外层重画一次
 */
async function sacrifice_flow(cid, background) {
  const shadow = cid;
  era.print('已献祭的肉便器数量');
  SACRIFICE_FLAGS.forEach((index, kind) => {
    // 六项：数量（条件值） + 对应的外观信息
    era.print(
      `${SACRIFICE_KINDS[kind]}相同\u3000\u3000……${cflag(cid, index)}（${get_look_info(cid, SACRIFICE_KINDS[kind])}）`,
    );
  });
  era.print(
    `合计\u3000\u3000\u3000\u3000……${sacrifice_score(cid)} / ${SACRIFICE_FULL}`,
  );

  if (sacrifice_score(cid) >= SACRIFICE_FULL) {
    // 献祭完成演出（背景色与加粗的替代见文件头）
    // 三句各是「空两行 + 文案 + 等键」（文案不换行）
    // 演出三句是剧情叙述，包进 narrative 上下文；其后的横幅仍走原 setColor 块
    await with_style('narrative', async () => {
      era.println();
      era.println();
      await era.printAndWait('——此刻正是献祭完成之时！');
      era.println();
      era.println();
      await era.printAndWait(`${NBSP.repeat(16)}向这伟力的降临献上喝彩！`);
      era.println();
      era.println();
      await era.printAndWait(`${NBSP.repeat(32)}为至高无双的魔王尽瘁效忠！`);
      era.println();
      era.println();
      era.println();
    });
    const dec = [0, 0, 0];
    hex_to_dec(background, dec);
    color_judgment_wor_b(dec);
    era.setColor(`rgb(${dec[1]},${dec[2]},${dec[3]})`); // 染色
    era.setAlign('center'); // 居中
    // 横幅第一行：分割线 + ` 魔王之影 『 … 』 ` + 分割线 +
    // 尾随两个空格 + 两个换行——头一个 \n 收行，第二个是
    // 两行横幅之间的真空行（#615）
    era.print(
      `${dashes()} 魔王之影 『 ${chara_callname(shadow)} 』 ${dashes()}  `,
    );
    era.println(); // 第二个 \n：横幅之间的真空行
    // 横幅第二行：分割线 + `< 完 全 召 唤 >` + 分割线与尾随两个空格——
    // 三段是同一显示行（#615：此前被拆成三行）
    era.print(`${dashes()}< 完 全 召 唤 >${dashes()}  `);
    era.setAlign('left'); // 左对齐
    era.setColor(); // 复原颜色
    // 三处跨域写一律走属主域门面（#71 决定；属主见 ownership/cflag-ownership.yml
    // "1"（invasion）/"700"（chara）/"820"（chara）与 flag-ownership.yml "80"）
    chara(shadow).invasion.状态 = 0;
    chara(shadow).chara.收藏 = 1;
    chara(shadow).chara.寿命 = 666666;
    await era.waitAnyKey(); // 等键（三处赋值已在上方三行各自标注）
    era.println(); // 第一个 \n
    era.println(); // 第二个 \n
    return true; // 重画（外层循环继续）
  }

  // 未满 30：给两个出口（各是「空两行 + 文案」）
  // 两枚都是**真按钮**（PR #53 通则，#530 补齐本文件剩余几处）：引擎的 input
  // 只接受本轮打印过的按钮快捷键，纯文本的 ` [N] 文字 ` 行玩家敲不进编号。
  // 正文不写 `[N]`（引擎按 showAcc 自动拼，自带会显示成 `[10] [ 10] …`）。
  era.println();
  era.println();
  era.printButton('查看符合条件的奴隶或勇者', 10); // `[ 10]` 的补位交给引擎排版
  // 第二句「空两行 + 返回文本」：首个 \n 只结束 [10] 那一行
  // （ere 的 printButton 自成一行），余下的一个是真空白；两枚按钮之间只有
  // 一个空行，末尾的返回文本之后不换行
  era.println();
  era.printButton('返回', 100);
  const choice = await era.input(); // 输入
  if (choice === 100) {
    return false; // 返回首页
  }
  if (choice !== 10) {
    return true; // 其余输入：重新开始
  }

  // 名单轮循环。每轮绘制前换屏：画面上只有当前这一屏（ADR-0009）
  let page = 0;
  for (;;) {
    await change_screen();
    era.println();
    era.drawLine({ isSolid: true }); // 实线分割线
    era.print(`当前总祭品数： ${sacrifice_score(shadow)} /${SACRIFICE_FULL}`);
    era.println();
    for (const id of era.getAddedCharacters()) {
      if (
        id === shadow ||
        get_look_info(id, SACRIFICE_KINDS[page]) !==
          get_look_info(shadow, SACRIFICE_KINDS[page])
      ) {
        continue;
      }
      // 名单行做成真按钮（PR #53 通则：`[N] 文字` + 键盘输入的惯用法
      // 升级为 era.printButton）——引擎的 input 只接受本轮打印过的按钮快捷键，
      // 纯文本行玩家敲不进编号，这一支就成了死路。
      const state = cflag(id, 1);
      const color = cflag(id, 700) ? SACRIFICED_COLOR : LIST_COLORS.get(state);
      const label = `${pad_display(chara_callname(id), 12)} （${get_look_info(id, SACRIFICE_KINDS[page])}） ${pad_display(get_job_name(id), 6)} LV${pad_left(String(cflag(id, 9)), 3)} ${cflag(id, 700) ? '[☆]' : ''}`;
      // 编号前缀由引擎按 showAcc 自动拼（正文不写 `[N]`，AGENTS.md 那条硬约束）
      era.printButton(label, id, color === undefined ? undefined : { color });
    }
    // 空两行 + 文本行 + 空一行
    era.println();
    era.println();
    era.print('切换条件类型：');
    // 文本尾的两个换行里，首个只收文本行（ere 的 print 自成一行），
    // 余下的一个才是真空行
    era.println();
    // 六个条件按钮（编号即 kind 下标 + 1000）
    for (const [index, kind] of SACRIFICE_KINDS.entries()) {
      era.printButton(kind, 1000 + index);
    }
    era.println();
    era.println();
    // ` [100] 返回 ` 的编号 #586 起改 999（LIST_RETURN 的注释）——真按钮
    // （#530）。**这一轮的白名单非空**：名单行与六个条件键都在上面打印过了，
    // 纯文本行必然被引擎拒收（夹具当场抛「输入不合法」，见
    // test/chara-info-show.test.js 的 #530 用例）。
    era.printButton('返回', LIST_RETURN);
    // 返回文本之后不补空行（输入停在这一行）

    const result = await era.input();
    if (result === LIST_RETURN) {
      return true; // 重画（外层循环继续）
    }
    if (result >= 1000 && result <= 1005) {
      page = result % 10;
      continue; // 重画名单
    }
    if (result >= 1 && era.getAddedCharacters().includes(result)) {
      // 名单里点了某个角色
      const picked_state = cflag(result, 1);
      if (picked_state === STATE_HERO) {
        await show_chara_info(result, -2);
        // 贡品信息页整屏输出没有收尾等键，补上再重画名单
        //（ADR-0009：换屏前的输出先经按键确认）
        await era.waitAnyKey();
        continue; // 重画名单
      }
      if (!SACRIFICABLE_STATES.includes(picked_state)) {
        // 其余状态一律不可操作（这一分支里另有一层
        // `cflag == 2` 的重复条件，恒假——上面已经拦过
        // STATE_HERO，只实现可达分支）
        era.print(`该状态不可操作：${picked_state}`);
        // 提示后等键再重画名单（ADR-0009：换屏前的输出先经按键确认）
        await era.waitAnyKey();
        continue; // 重画名单
      }
      // 献祭确认
      era.println();
      era.print(
        `确定要将 ${chara_callname(result)} 献祭？（*将永远失去这个奴隶）`,
      );
      era.println();
      // 两个选项也是真按钮（#530）：本轮白名单为空时它们「碰巧」能用（自由
      // 输入），一旦上面多打一枚按钮就成了死路——按通则一律按钮化
      era.printButton('献祭', 1);
      era.println();
      era.printButton('终止', 0);
      const confirm = await era.input();
      if (confirm === 1) {
        era.print(`${chara_callname(result)} 成为了祭品之一`);
        await era.waitAnyKey();
        sacrifice_chara(shadow, result, page);
      }
      continue; // 重画名单
    }
    // 其余输入：回环重问
  }
}

/**
 * 献祭一名角色：状态清零、装备回收、队伍与名字复位、编号表前移。
 * @param {number} shadow 献祭对象（即本函数的 cid）
 * @param {number} target_id 被献祭的角色 ID
 * @param {number} page 当前条件下标（用来累加 CFLAG:shadow:(800+page)）
 */
function sacrifice_chara(shadow, target_id, page) {
  chara(target_id).invasion.状态 = 0; // （跨域写走属主域门面）
  era.set(`cflag:${shadow}:${800 + page}`, cflag(shadow, 800 + page) + 1);
  // 序号世界的下标前移（编号小于 shadow 时 shadow--）；ID 世界不适用，
  //   见文件头「序号世界改角色 ID 世界」
  era_flag.target = target_id; // 记下被献祭者（name_reset 等按 TARGET 取人）
  for (const slot of [550, 551, 552]) {
    // 三件装备回收（读 CFLAG:slot、equip_get 回收、槽位置 -1）
    equip_get({ 存储编号: cflag(target_id, slot) });
    era.set(`cflag:${target_id}:${slot}`, -1);
  }
  era_flag.mark_hero_removed(template_no_of(target_id));
  // 前回目标/助手（FLAG:1/FLAG:2）的下标前移——ID 世界不适用
  era_flag.target = era.get('flag:1') || 0; // TARGET = FLAG:1
  party_char_del(target_id); // 队伍移除
  try {
    const { call_handler } = require('#/system/event-bus-lite');
    call_handler('ach:codex_chara', target_id);
    call_handler('ach:codex_talents', target_id);
  } catch (_) {
    require('#/utils/safe-catch').log_caught_error('page/page-chara-info-show:sacrifice_codex', _);
  }
  era.removeCharacter(target_id); // 删除角色
  // name_reset（读 TARGET）。**惰性 require**：char-make.js 是
  // rand_chara_make 的宿主，它 require 本模块（形象确认段），顶层再 require
  // 回去会成环——只有献祭分支用得到，就在用到处取。
  require('#/chara/char-make').name_reset();
  game.event.处刑勇者数 += 1; // （跨域写走属主域门面）
}

/**
 * 第 5 页（page === 4）：个人志·魔王城档案。
 *
 * 2026-10-27 合并自云端补丁（`page-chara-info-show.js` 的
 * `show_personal_chronicle`）：一屏收齐「入城履历 / 战力评估 / 信仰与善恶 /
 * 职司熟练度 / 近期心境写生」五块。全部数据都从既有存储读出，本函数
 * **不写任何存档字段**，因此对存档零副作用。
 *
 * 与 look_info 的分工：本页给「档案式」汇总（客观视角），口上视角的六档
 * 自我陈述仍走 `chara/look.js` 的 `look_info`（`intro_tier`）。
 *
 * @param {number} cid 角色 ID
 */
async function show_personal_chronicle(cid) {
  const name = chara_callname(cid);
  const race = get_look_info(cid, '种族12');
  const job = get_look_info(cid, '职业');
  const personality = get_look_info(cid, '性格');
  const prev_job = get_look_info(cid, '成为勇者前的生活');
  const reason = get_look_info(cid, '成为勇者的契机');
  const lv = cflag(cid, 9);
  // 装备加成后的实战值（CFLAG:11/12）与基础值（13/14）
  const atk_base = cflag(cid, 13);
  const def_base = cflag(cid, 14);
  const atk_eff = cflag(cid, 11) || atk_base;
  const def_eff = cflag(cid, 12) || def_base;
  const exp_battle = era.get(`exp:${cid}:80`) || 0;
  const medals = era.get(`exp:${cid}:81`) || 0;
  const trained = cflag(cid, 10);
  const fav = cflag(cid, 2);
  const karma_val = cflag(cid, 151);
  const karma_label = (KARMA_BANDS.find((b) => karma_val > b.over) || { text: '中立' }).text;
  const faith_val = cflag(cid, 152);
  const state = cflag(cid, 1);
  const floor = cflag(cid, 501);

  // 状态串与 page-chara-info.js 的 show_chara_act 同源同义（改动请同步）
  const gov_realm = era.get(`portcflag:${cid}:77`) || 0;
  const gov_name = { 1: '人间', 2: '精灵', 3: '龙脉', 4: '天界' }[gov_realm];
  const fort_gate =
    state === 14
      ? require('#/invasion/invasion-arcana-fort').get_fort_garrison_gate_of(cid)
      : null;
  const STATE_LABELS = {
    0:
      cflag(cid, 9392) > 0
        ? (era.get(`portcflag:${cid}:特训·代训课题`) || 0) > 0
          ? '[特训中] 暗室托教代训中'
          : '[闭关中] 暗室高阶闭关中'
        : cflag(cid, 1710) >= 400
          ? '魔界打工介绍所外派驻勤中'
          : cflag(cid, 1802) >= 1
            ? '魔导采集园驻扎采集中'
            : '魔王城待机（可调教）',
    2: `作为勇者侵攻地下城第 ${floor || 1} 层`,
    3: `作为魔王军驻守迎击第 ${floor || 1} 层`,
    7: '实验室苗床安置中',
    8: '地下拘束台固定中',
    9: '外派 / NTR 事件中',
    10: '魔王城育儿室照料后代中',
    12: `作为魔王军征战异界远征第 ${floor || 1} 层`,
    13: gov_name ? `四界总督府【${gov_name}界】总督驻守中` : '四界总督府驻守中',
    14: fort_gate ? `圣灵骑士【${fort_gate.name}】分兵镇守中` : '圣灵骑士堡垒分兵镇守中',
  };

  if (cid === 0) {
    const prestige = era.get('exflag:99') || 0;
    const exec_cnt = game.event.处刑勇者数 || 0;
    const treasury = era.get('flag:10004') || 0;
    const mq_stage = cflag(0, 9385);
    const trap_lv = era.get('flag:85') || 0;
    const cauldron_lv = cflag(0, 9361) || 1;
    const calc_realm_pct = (prog_flag, win_flag, win_val = 1, max_prog = 10000) => {
      if ((era.get(`flag:${win_flag}`) || 0) >= win_val) return 100;
      return Math.min(100, Math.floor(((era.get(`flag:${prog_flag}`) || 0) * 100) / max_prog));
    };
    const inv_human = calc_realm_pct(81, 82, 1, 10000);
    const inv_elf = calc_realm_pct(86, 87, 2, 20000);
    const inv_dragon = calc_realm_pct(88, 89, 2, 35000);
    const inv_heaven = calc_realm_pct(90, 91, 2, 50000);
    const exp_stage = require('#/system/campaign-roguelike').get_cleared_campaign_count();
    const added = (era.getAddedCharacters && era.getAddedCharacters()) || [];
    const wives = added.filter(
      (id) => id > 0 && (era.get(`cflag:${id}:601`) || 0) === 901,
    );
    const loves = added.filter((id) => id > 0 && (era.get(`talent:${id}:85`) || 0) === 1);
    const lusts = added.filter((id) => id > 0 && (era.get(`talent:${id}:76`) || 0) === 1);
    const monsters = added.filter((id) => id > 0 && is_summoned_monster(id));
    const lore_tags = [];
    if (era.get('talent:0:93')) lore_tags.push('【威压感】');
    if (era.get('talent:0:55')) lore_tags.push('【调合知识】');
    if (era.get('talent:0:325')) lore_tags.push('【魔界知识】');
    if (era.get('talent:0:327')) lore_tags.push('【淫魔知识】');
    if (era.get('talent:0:328')) lore_tags.push('【魔虫知识】');
    if (era.get('talent:0:384')) lore_tags.push('【工程知识】');

    era.print([{ content: ' ▌【魔王霸业与身份纪要】', color: BANNER_COLOR }]);
    era.print([
      {
        content: ` 　统御地下城与万魔军势的【${job}】${name}|种族：【${race}】|霸主格调：【${personality}】`,
        color: '#ffd787',
      },
    ]);
    era.print(
      ` 　古老渊源：${prev_job} —— 因「${reason}」而重临王座。`,
    );
    era.print(
      ` 　魔界威望：${prestige} 点 | 魔城金库：${treasury} G | 累计处刑宿敌：${exec_cnt} 人 | 霸业章节：第 ${mq_stage}/12 章`,
    );
    era.drawLine();

    era.print([{ content: ' ▌【实战战力与禁忌学识】', color: BANNER_COLOR }]);
    const {
      get_atk_def_breakdown,
      get_combat_resonance_breakdown,
      get_economy_tax_breakdown,
    } = require('#/chara/combat-aura-summary');
    const { get_homefront_wife_boons } = require('#/chara/chara-category');
    const m_atk_bd = get_atk_def_breakdown(0);
    const m_res_bd = get_combat_resonance_breakdown(0);
    const m_boons = get_homefront_wife_boons();
    const m_econ = get_economy_tax_breakdown();
    era.print([
      {
        content: ` 　当前职阶：【${job}】　迷宫/魔王等级：LV.${lv}　`,
      },
      {
        content: `实战攻击：${atk_eff}（基础 ${atk_base}）　实战防御：${def_eff}（基础 ${def_base}）`,
        title: `${m_atk_bd.tooltip}\n\n${m_res_bd.tooltip}`,
        ...(atk_eff > atk_base || def_eff > def_base ? { color: BUFF_COLOR } : {}),
      },
    ]);
    era.print(
      ` 　累计战斗经验：${exp_battle} 点　持有武勋章：${medals} 枚　魅力特征：【${get_look_info(0, '魅力点')}】|王座习惯：【${get_look_info(0, '癖')}】`,
    );
    era.print(
      ` 　已掌握禁忌学识与权能：${lore_tags.length > 0 ? lore_tags.join(' ') : '尚未在商店解锁禁忌学识（可购入调合/魔界/淫魔/魔虫/工程知识）'}`,
    );
    era.print([
      {
        content: ` 　★ 后方伴侣营地祝福：${m_boons.active_wives.length > 0 ? m_boons.active_wives.join(' / ') : '暂无生效（需玛奥/莉莉/菲娅/露露姆在城且陷落）'}`,
        color: m_boons.active_wives.length > 0 ? '#ffd787' : '#aaaaaa',
        title:
          m_boons.summary_text ||
          '玛奥（便当：全军伤害+8%/战后回血回气8%）、莉莉（护符：全军受HP与士气伤害-8%）、菲娅（祈愿：全军先攻+1）、露露姆（整备：士气崩溃活捉宝珠+50%）留守魔王城时提供常驻光环。',
      },
      {
        content: `　|　税率与威望乘区：${m_econ.prestige_tier} / ${m_econ.tax_summary}`,
        color: '#88ddff',
        title: m_econ.tooltip,
      },
    ]);
    era.drawLine();

    era.print([{ content: ' ▌【四界征服与魔城统治总览】', color: BANNER_COLOR }]);
    era.print(
      ` 　四界侵攻进度：人间界 ${inv_human}/100 | 精灵界 ${inv_elf}/100 | 龙之山脉 ${inv_dragon}/100 | 天界 ${inv_heaven}/100（世界之外远征：${exp_stage}/10 猎场）`,
    );
    era.print(
      ` 　魔城基建规模：迷宫 Lv.${lv} | 陷阱 Lv.${trap_lv} | 炼金釜 Lv.${cauldron_lv} | 城内总人口：${Math.max(0, added.length - 1)} 人`,
    );
    era.print(
      ` 　后宫与军势编制：已立正妃/魔妃 ${wives.length} 人 | 爱慕眷属 ${loves.length} 人 | 淫乱宠姬 ${lusts.length} 人 | 召唤魔物从者 ${monsters.length} 名`,
    );
    era.drawLine();

    era.print([{ content: ' ▌【魔王霸业心境志】', color: BANNER_COLOR }]);
    if ((era.get('flag:5') || 0) & 2048) {
      era.print([
        {
          content:
            wives.length > 0 || loves.length >= 3
              ? ` 　「黑曜石王座下已有${wives.length > 0 ? chara_callname(wives[0]) + '等贴心魔妃' : '众多倾心眷属'}侍奉左右，四界疆土亦在本王兵锋下颤抖。凡踏入这座迷宫的猎物，皆逃不过身心俱献的宿命。」`
              : ` 　「漫长的封印不过是一场小憩。待本王将地下城防线与魔军大势铺开，无论是来犯的勇者还是高高在上的四界圣女，终将匍匐于王座阶前。」`,
          color: HEART_COLOR,
        },
      ]);
    } else {
      era.print(
        wives.length > 0 || loves.length >= 3
          ? ` 　端坐于魔王城最深处的黑曜石王座之上，既有后宫眷属的温顺侍奉，亦握有随时碾碎入侵勇者的绝对武力，正稳步将四界纳入魔界版图。`
          : ` 　自数百年封印中苏醒的不死魔王，正条不紊地扩建地下城，招揽魔物军势并调教阶下囚，筹划着席卷人间界与三界的全面征服。`,
      );
    }
    era.drawLine();
    return;
  }

  const is_invading = state === 2;
  const inv_floor = floor || 1;
  era.print([
    {
      content: is_invading ? ' ▌【讨伐履历与身份纪要】' : ' ▌【入城履历与身份纪要】',
      color: BANNER_COLOR,
    },
  ]);
  const excl_prof = get_exclusive_profile(cid);
  if (excl_prof) {
    era.print([
      { content: ` 　专属头衔：【${excl_prof.title}】|种族：【${race}】|身份定位：${is_inner_circle(cid) ? '★魔王城直属眷属（自己人）' : is_summoned_monster(cid) ? '◈魔界召唤从者（精英魔物娘）' : '◆具名特殊核心角色'}`, color: is_summoned_monster(cid) ? '#c788ff' : '#ffd787' },
    ]);
    era.print(` 　过往身世：${excl_prof.origin_text} —— ${excl_prof.reason_text}。`);
    era.print(
      ` 　当前状态：【${STATE_LABELS[state] || '城内待命'}】|累计接受调教：${trained} 次|好感度：${fav}（${Math.trunc(fav / 10)}％）`,
    );
  } else {
    const lineage_title = require('#/chara/offspring-dynasty').get_offspring_lineage_title(cid);
    if (lineage_title) {
      era.print([
        {
          content: ` 　魔裔血脉谱系：【${lineage_title}】`,
          color: '#ffd787',
        },
      ]);
    }
    era.print(
      ` 　原为【${prev_job}】的【${race}】（性格：${personality}），因【${reason}】的契机踏入魔界。`,
    );
    era.print(
      ` 　当前状态：【${STATE_LABELS[state] || '城内待命'}】|累计接受调教：${trained} 次|好感度：${fav}（${Math.trunc(fav / 10)}％）`,
    );
  }
  if (chara(cid).stronghold.异界召唤标记 === 1) {
    const isekai_origin = era.get(`cstr:${cid}:96`) || '未知位面';
    const isekai_title = era.get(`cstr:${cid}:97`) || '异界勇者';
    era.print([
      {
        content: ` 　异界来源：【${isekai_origin}】 ${isekai_title}`,
        color: '#2ee6c5',
      },
    ]);
  } else if (String(era.get(`cstr:${cid}:95`) || '').startsWith('ee:')) {
    const ee_title = era.get(`cstr:${cid}:97`) || '橙品异闻';
    const ee_quote = era.get(`cstr:${cid}:98`) || '';
    era.print([
      {
        content: ` 　橙品异闻：${ee_title}${ee_quote ? `　${ee_quote}` : ''}`,
        color: '#f59e0b',
      },
    ]);
  }
  era.drawLine();

  era.print([{ content: ' ▌【实战战力与战历评估】', color: BANNER_COLOR }]);
  // 【2026-10-27 合入云端补丁】恶堕阶职的色气头衔与专属被动（取不到就不打）
  let p5_title = '';
  let p5_passive = '';
  try {
    const { get_corrupted_title, get_dark_job_info } = require('#/chara/chara-job-change');
    p5_title = get_corrupted_title(cid);
    const dark_info = get_dark_job_info(cid);
    if (dark_info) p5_passive = dark_info.passive_desc;
  } catch (_) {
    /* 兜底 */
    log_caught_error('page/page-chara-info-show:show_personal_chronicle', _);
  }
  const {
    get_atk_def_breakdown: get_c_atk_bd,
    get_combat_resonance_breakdown: get_c_res_bd,
    get_wife_boon_status: get_c_wife_st,
    get_expedition_boss_perk_status: get_c_boss_st,
  } = require('#/chara/combat-aura-summary');
  const c_atk_bd = get_c_atk_bd(cid);
  const c_res_bd = get_c_res_bd(cid);
  const c_wife_st = get_c_wife_st(cid);
  const c_boss_st = get_c_boss_st(cid);
  era.print([
    {
      content: ` 　当前职业：【${job}】${p5_title ? `　色气头衔：〖${p5_title}〗` : ''}　等级：LV.${lv}　`,
    },
    {
      content: `实战攻击：${atk_eff}（基础 ${atk_base}）　实战防御：${def_eff}（基础 ${def_base}）`,
      title: `${c_atk_bd.tooltip}\n\n${c_res_bd.tooltip}`,
      ...(atk_eff > atk_base || def_eff > def_base ? { color: BUFF_COLOR } : {}),
    },
  ]);
  era.print(
    ` 　累计战斗经验：${exp_battle} 点　持有武勋章：${medals} 枚　魅力特征：【${get_look_info(cid, '魅力点')}】|日常小习惯：【${get_look_info(cid, '癖')}】`,
  );
  if (p5_passive) {
    era.print([{ content: ` 　★ 恶堕阶职专属被动：${p5_passive}`, color: '#ff87d7' }]);
  }
  if (c_wife_st) {
    era.print([
      {
        content: ` 　${c_wife_st.badge}：${c_wife_st.effect_desc}（${c_wife_st.reason}）`,
        color: c_wife_st.active ? '#ffd787' : '#aaaaaa',
        title: c_wife_st.tooltip,
      },
    ]);
  }
  if (c_boss_st) {
    era.print([
      {
        content: ` 　${c_boss_st.tier1_line}`,
        color: c_boss_st.t1_on ? '#88ddff' : '#aaaaaa',
        title: c_boss_st.tooltip,
      },
    ]);
    era.print([
      {
        content: ` 　${c_boss_st.tier2_line}`,
        color: c_boss_st.t2_on ? '#ffd787' : '#aaaaaa',
        title: c_boss_st.tooltip,
      },
    ]);
  }
  era.print([
    {
      content: ` 　★ ${c_res_bd.summary_line}`,
      color: c_res_bd.active ? '#88ddff' : '#aaaaaa',
      title: c_res_bd.tooltip,
    },
  ]);
  era.drawLine();

  era.print([{ content: ' ▌【信仰与善恶天平】', color: BANNER_COLOR }]);
  const karma_desc =
    karma_val >= 80
      ? '心中仍秉持着纯洁善良的正道秩序感'
      : karma_val > -50
        ? '正邪观念已在魔界的生活中趋于模糊'
        : '身心已彻底适应魔界的混沌与弱肉强食法则';
  era.print(` 　[善恶值：${karma_val}｜${karma_label}] —— ${karma_desc}。`);
  if (faith_val >= 10 && cid !== 0) {
    const faith_desc =
      faith_val >= 80
        ? '每日仍虔诚诵念神殿祷词，试图靠信仰维持自我'
        : faith_val >= 50
          ? '祈祷时常常走神，神明的形象正被魔王的身影取代'
          : faith_val >= 25
            ? '祷词已忘却大半，只剩跪坐合十的习惯动作'
            : '旧日的信仰只剩空壳，随时可能彻底改换门庭';
    era.print(` 　[信仰心：${faith_val} / 100] —— ${faith_desc}。`);
  }
  era.drawLine();

  if (cid !== 0) {
    era.print([{ content: ' ▌【魔王城职司与副业评定】', color: BANNER_COLOR }]);
    // CFLAG:1700-1709 = 职种 400-409 的熟练度槽（chara/chara-stats.js
    // 的 PTJ_MASTERY_SLOT_BASE，改槽位请以那边为准）
    const JOB_NAMES = [
      [1700, '风俗侍奉'],
      [1701, '斗技场斗姬'],
      [1702, '歌剧演艺'],
      [1703, '女仆家政'],
      [1704, '教官指导'],
      [1705, '魔兽驯养'],
      [1706, '地牢看守'],
      [1707, '图书管理'],
      [1708, '宗教宣讲'],
      [1709, '魔导研究'],
    ];
    const masteries = JOB_NAMES.map(([slot, label]) => [label, cflag(cid, slot)]).filter(
      ([, val]) => val > 0,
    );
    masteries.sort((a, b) => b[1] - a[1]);
    if (masteries.length > 0) {
      const top_spans = [{ content: ' 　主修职司：' }];
      masteries.slice(0, 4).forEach(([label, val], idx) => {
        const rank = val >= 80 ? '首席' : val >= 50 ? '资深' : val >= 20 ? '熟手' : '见习';
        const mult = (1 + (val / 100) * 0.5).toFixed(2);
        const pct_str = (val * 0.5).toFixed(1).replace(/\.0$/, '');
        if (idx > 0) top_spans.push({ content: ' ' });
        top_spans.push({
          content: `【${label}（${val}/100 / ${rank} / 工资×${mult}）】`,
          title: `职种熟练度 ${val}/100（${rank}）➔ 派遣或从事【${label}】时，基础工资倍率 ×${mult}（+${pct_str}%，满熟练 +50%）`,
        });
      });
      era.print(top_spans);
    } else {
      era.print(' 　主修职司：尚未在魔界介绍所形成专职熟练度记录。');
    }
    const money = cflag(cid, 580);
    const debt = cflag(cid, 582);
    era.print(
      ` 　个人私蓄：${money > 0 ? `${money} G` : '身无分文'}${debt < 0 ? `（当前背负债务：${0 - debt} G）` : '（无负债）'}`,
    );
    era.drawLine();

    era.print([{ content: ' ▌【近期心境速写】', color: BANNER_COLOR }]);
    // 与口上正文同一套六档判据（kojo-text 的 pick_tier）：淫乱 / 爱慕(85) / 屈服刻印
    const tier = pick_tier(
      (era.get(`talent:${cid}:76`) || 0) === 1,
      (era.get(`talent:${cid}:85`) || 0) === 1,
      era.get(`mark:${cid}:2`) || 0,
      era.get(`abl:${cid}:11`) || 0,
    );
    if (is_invading) {
      // 地下城 1F~9F 侵攻讨伐态（cflag:cid:1 === 2）：按初次讨伐 / 二次重返 / 已陷落分流，杜绝未入狱即自称阶下囚
      if ((era.get('flag:5') || 0) & 2048) {
        let inv_line = '';
        if (cid === 24 && trained === 0 && tier <= 2) {
          inv_line = `「我是玛奥的姐姐莉莉！玛奥一定就被关在这座地下城深处……目前正在第 ${inv_floor} 层搜寻，不管挡路的是什么魔物，姐姐都绝对会把妹妹救回村子的！」`;
        } else if (tier === 2 && trained === 0) {
          inv_line = `「${self_call(cid)}乃是作为${prev_job}、为了${reason}才踏入这座魔窟的！眼下正突破地下城第 ${inv_floor} 层——魔王，洗干净脖子等着受死吧！」`;
        } else if (tier <= 3 && trained > 0) {
          inv_line = `「之前在魔城受过的屈辱，这次一定要在地下城第 ${inv_floor} 层连本带利讨回来……绝不会再沦为您的阶下囚了！」`;
        } else {
          inv_line = `「明明是以讨伐之名进入第 ${inv_floor} 层，双腿却不知不觉向着魔王大人的王座靠近……${self_call(cid)}这算是自投罗网吗${heart(1)}」`;
        }
        era.print([{ content: ` 　${inv_line}`, color: HEART_COLOR }]);
      } else {
        let inv_narr = '';
        if (cid === 24 && trained === 0 && tier <= 2) {
          inv_narr = `为了寻找失踪的妹妹玛奥，正紧握旧剑与提灯在地下城第 ${inv_floor} 层焦急搜寻，面对逼近的魔物紧绷着神经。`;
        } else if (tier === 2 && trained === 0) {
          inv_narr = `正紧握兵刃探索地下城第 ${inv_floor} 层，眼神中满是原【${prev_job}】的锐气与戒备，誓要突破魔物防线讨伐魔王。`;
        } else if (tier <= 3 && trained > 0) {
          inv_narr = `虽曾有过沦为阶下囚的屈辱经历，如今重整旗鼓杀入地下城第 ${inv_floor} 层，面对魔物与陷阱时比寻常勇者更加警惕。`;
        } else {
          inv_narr = `名义上仍在地下城第 ${inv_floor} 层行进，心神却早已被魔王夺走，与其说是来讨伐，不如说是在期待被再次擒回寝宫。`;
        }
        era.print(` 　${inv_narr}`);
      }
    } else if (excl_prof) {
      // 专属角色与魔界眷属：使用独立定制的六档第一人称自述与第三人称侧写
      if ((era.get('flag:5') || 0) & 2048) {
        era.print([{ content: ` 　${excl_prof.self_intro[tier] || excl_prof.self_intro[2]}`, color: HEART_COLOR }]);
      } else {
        era.print(` 　${excl_prof.chronicle_third[tier] || excl_prof.chronicle_third[2]}`);
      }
    } else if ((era.get('flag:5') || 0) & 2048) {
      // 原版随机勇者（口上视角）：保持原样
      const lines_by_tier = {
        2: `「${self_call(cid)}原本是作为${prev_job}、为了${reason}才踏入这里的……就算现在沦为阶下囚，也绝不会轻易向您低头。」`,
        3: `「明明还记着身为${prev_job}时的骄傲，可每次被您叫到名字，双腿就会不听使唤地发软……请别再那样盯着我看。」`,
        4: `「如今的${self_call(cid)}已经不再想逃跑的事了。不管是调教还是城里的差事，只要是您的命令，${self_call(cid)}都会乖乖做完。」`,
        5: `「回想起当初因为${reason}而成为勇者，现在倒觉得像是命运特意把${self_call(cid)}送到您身边一样……只要能陪着您，哪里都是故乡${heart(1)}」`,
        6: `「比起以前当${prev_job}时的清苦日子，还是在您身下承欢要快活百倍……今晚也请尽情享用${self_call(cid)}的身体吧${heart(1)}」`,
        7: `「过去的身份与矜持早已被您揉碎重塑了，现在的${self_call(cid)}从发丝到脚尖都是专属于魔王大人的玩物${heart(3)}」`,
      };
      era.print([{ content: ` 　${lines_by_tier[tier] || lines_by_tier[2]}`, color: HEART_COLOR }]);
    } else {
      // 原版随机勇者（客观视角）：保持原样
      const narr_by_tier = {
        2: `虽然身处魔王城，但眼神中仍保留着原【${prev_job}】的戒备与抗拒，独处时总会默默注视通往地面的方向。`,
        3: `表面上仍在勉强维持矜持，但身体已经记住了魔王的气息，在走廊偶遇时会下意识屏住呼吸、避开视线。`,
        4: `反抗的意志已被彻底磨平，习惯了魔王城的作息与规矩，听到召唤时会第一时间安静地跪坐待命。`,
        5: `看向魔王的眼神里满是温柔与依恋，把打理魔王的起居当成每天最期待的事，早已将这座魔王城视作真正的家。`,
        6: `身体已被开发得极其敏感，言行举止间散发着不加掩饰的媚态，总是找借口在魔王房门外徘徊求欢。`,
        7: `从身到心都已彻底沉沦于魔王的支配之下，把昔日身为勇者的过往当成取悦主人的勋章，一刻也离不开魔王的触碰。`,
      };
      era.print(` 　${narr_by_tier[tier] || narr_by_tier[2]}`);
    }
    era.drawLine();
  }
}

/**
 * show_chara_info：角色信息画面的总入口。
 *
 * @param {number} cid 角色 ID
 * @param {number} [page] 页码（-2 贡品 / -1 调教 / 0-3 各页 / 4 个人志）
 * @param {(n: number) => number} [rand] 随机源（交给身体数据生成）
 * @param {number} [background] 背景色（仅献祭分支用）
 * @returns {Promise<number>} 常规路径返回 0（「直接回首页」以返回值 1
 *   传达，见文件头；调用方当前都丢弃返回值）
 */
async function show_chara_info(
  cid,
  page = -1,
  rand = default_rand,
  background = 0x000000,
) {
  // 打印层拦截（着色 + 方括号悬停）幂等：main.js 启动时已装，这里再兜一次，
  // 保证从据点/标题页直接进角色页时，素质与刻印的悬停一定生效。
  install_text_style();
  // 进入即换 TARGET、退出恢复（try/finally 覆盖全部出口）——被调段
  // （look_info 的语尾等）按 TARGET 取口上
  const target_pool = era_flag.target;
  era_flag.target = cid;
  try {
    return await show_chara_info_body(cid, page, rand, background);
  } finally {
    era_flag.target = target_pool;
  }
}

/**
 * show_chara_info 的主体——TARGET 换手在包装层（进入换入、退出换出），
 * 函数体不碰 era_flag.target。
 */
async function show_chara_info_body(cid, page, rand, background) {
  for (;;) {
    const line_count = era.getLineCount(); // 记录进入本函数时的行数
    show_info_title(cid, rand);
    if (cid > 0) {
      const erosion = era.get(`cflag:${cid}:9391`) || 0;
      const retreat_left = era.get(`cflag:${cid}:9392`) || 0;
      if (erosion > 0 || retreat_left > 0) {
        const { get_brainwash_status, get_retreat_state } = require('#/system/train-accelerator');
        const bw = get_brainwash_status(cid);
        const ret = get_retreat_state(cid);
        const parts = [];
        if (erosion > 0) {
          parts.push({ content: ` ❖ 洗脑侵蚀度：${bw.erosion}% ${bw.label}`, color: bw.color });
        }
        if (ret.active) {
          const p_name = era.get(`callname:${ret.partner_id}:-1`) || '搭档';
          if (ret.is_patrol) {
            const role_label = ret.is_mentor ? `学员：${p_name} / 执教` : `导师：${p_name} / 课题`;
            parts.push({
              content: `　|　★ [特训中]（余${ret.shifts_left}半日 / ${role_label}：【${ret.course_name || '暗室托教'}】）`,
              color: '#66ddff',
            });
          } else {
            const t_name = ret.talent_id > 0 ? era.get(`talentname:${ret.talent_id}`) : '指导闭关';
            parts.push({
              content: `　|　★ [闭关中]（余${ret.shifts_left}半日 / 搭档：${p_name} / 目标：【${t_name}】）`,
              color: '#cc88ff',
            });
          }
        }
        era.print(parts);
      }
    }
    if (cid > 0 && (page === 0 || page === -2)) {
      try {
        const { get_expedition_boss_perk_status } = require('#/chara/combat-aura-summary');
        const boss_st = get_expedition_boss_perk_status(cid);
        if (boss_st) {
          era.print([
            {
              content: ` ▌【位面首领双阶权能 / 第 ${boss_st.stage} 图】`,
              color: '#ffd787',
              title: boss_st.tooltip,
            },
            {
              content: ` ${boss_st.tier1_line}`,
              color: boss_st.t1_on ? '#88ddff' : '#aaaaaa',
              title: boss_st.tooltip,
            },
          ]);
          era.print([
            {
              content: ` 　${boss_st.tier2_line}`,
              color: boss_st.t2_on ? '#ffd787' : '#aaaaaa',
              title: boss_st.tooltip,
            },
          ]);
        }
      } catch (_) {
        log_caught_error('page/page-chara-info-show:boss_perk_banner', _);
      }
    }
    era.drawLine(); // 虚线分割行

    if (cflag(cid, 1) === STATE_SACRIFICED) {
      const restart = await sacrifice_flow(cid, background);
      if (restart) {
        // 重画一轮前换屏（ADR-0009）：献祭流程的输出已经过按键确认
        await change_screen();
        continue;
      }
      return 1; // 「直接回首页」以 1 传达（常规返回 0）
    }

    switch (page) {
      case -2:
        // 贡品/初见自我介绍信息（只读模式，不渲染 [8] 一人称重设按钮防串入处决/凌辱选单）
        await show_block(cid, { readonly: true });
        era.drawLine();
        show_talent(cid);
        era.drawLine();
        show_info_abl(cid);
        era.drawLine();
        show_info_exp(cid);
        era.drawLine();
        show_info_mark(cid);
        era.drawLine();
        show_data(cid, rand);
        await look_info(cid); // 外观数据段
        show_appearance(cid);
        era.drawLine();
        break;
      case -1:
        // 调教信息（若为刚来袭的侵攻中勇者 STATE_HERO，仅展示素质与基础能力，不刷 22 行调教习得条件与宝珠表）
        show_talent(cid);
        era.drawLine();
        show_info_abl(cid);
        era.drawLine();
        show_info_mark(cid);
        era.drawLine();
        if (cflag(cid, 1) !== STATE_HERO) {
          await era.waitAnyKey(); // 等键
          show_info_exp(cid);
          show_juel(cid); // 宝石显示段
          await era.waitAnyKey(); // 等键
          show_talent_condition(cid);
          era.drawLine();
          if (era.get('item:37') && cid !== 0) {
            era.print(
              `总计调教${era.get(`cflag:${cid}:10`) || 0}次，好感度： ${Math.trunc((era.get(`cflag:${cid}:2`) || 0) / 10)}％`,
            );
            era.drawLine();
          }
        }
        break;
      case 0:
        // 首页
        await show_block(cid);
        era.drawLine();
        show_talent(cid);
        era.drawLine();
        show_info_abl(cid);
        era.drawLine();
        show_info_mark(cid);
        era.drawLine();
        break;
      case 1:
        // 状态页
        await show_block(cid);
        era.drawLine();
        show_info_mark(cid);
        era.drawLine();
        show_info_exp(cid);
        era.drawLine();
        if (cid !== 0 && era.get('item:37')) {
          era.print(
            `总计调教${era.get(`cflag:${cid}:10`) || 0}次，好感度： ${Math.trunc((era.get(`cflag:${cid}:2`) || 0) / 10)}％`,
          );
          era.drawLine();
        }
        break;
      case 2:
        // 外观页
        show_ring(cid);
        era.drawLine();
        show_data(cid, rand);
        await look_info(cid); // 外观数据段
        show_appearance(cid);
        era.drawLine();
        break;
      case 3:
        // 素质条件页（cid === 0 魔王本人展示专属【魔王霸权天赋树与固有权能觉醒条件】）
        if (cid === 0) {
          require('#/chara/maou-sovereign-talent').show_maou_sovereign_page();
        } else {
          show_talent_condition(cid);
          era.drawLine();
          // 按 TALENTNAME 的 74 / 78 / 75 / 77 取（弄乳狂、性爱狂、
          // 尻穴狂、自慰狂——编号不是升序，顺序是既有显示契约）
          era.print(
            `※ ${era.get('talentname:74') ?? ''}、${era.get('talentname:78') ?? ''}、${era.get('talentname:75') ?? ''}、${era.get('talentname:77') ?? ''}每获得一项，其他素质的获得要求便会上升，素质获得后条件将会隐藏；`,
          );
          era.print('※ 润滑与欲情每10000积蓄一点；【威压感】需要调教致死三人');
        }
        break;
      case 4:
        // 个人志·魔王城档案页（2026-10-27 合并自云端补丁）
        await show_personal_chronicle(cid);
        break;
      case 5:
        // 专属剧情与结局条件页（12 位核心专属女主 + 10 位远征位面首领）
        require('#/page/page-chara-personal-route').show_personal_route_classic(cid);
        break;
      default:
        break;
    }

    // 不足 27 行补空行
    const used = era.getLineCount() - line_count;
    for (let count = used; count < MIN_LINES; count += 1) {
      era.println();
    }
    return 0;
  }
}

/**
 * 构造只读的第 5 页（个人志 / 个人介绍）结构化 UI 载荷，供现代壳层 PersonalChroniclePanel 渲染。
 * @param {number} cid 角色 ID
 */
function build_personal_chronicle_payload(cid) {
  const name = chara_callname(cid);
  const race = get_look_info(cid, '种族12');
  const job = get_look_info(cid, '职业');
  const personality = get_look_info(cid, '性格');
  const prev_job = get_look_info(cid, '成为勇者前的生活');
  const reason = get_look_info(cid, '成为勇者的契机');
  const lv = cflag(cid, 9);
  const atk_base = cflag(cid, 13);
  const def_base = cflag(cid, 14);
  const atk_eff = cflag(cid, 11) || atk_base;
  const def_eff = cflag(cid, 12) || def_base;
  const exp_battle = era.get(`exp:${cid}:80`) || 0;
  const medals = era.get(`exp:${cid}:81`) || 0;
  const trained = cflag(cid, 10);
  const fav = cflag(cid, 2);
  const karma_val = cflag(cid, 151);
  const karma_label = (KARMA_BANDS.find((b) => karma_val > b.over) || { text: '中立' }).text;
  const faith_val = cflag(cid, 152);
  const state = cflag(cid, 1);
  const floor = cflag(cid, 501);
  const isSelfIntro = Boolean((era.get('flag:5') || 0) & 2048);
  const charm = get_look_info(cid, '魅力点') || '';
  const habit = get_look_info(cid, '癖') || '';

  const gov_realm = era.get(`portcflag:${cid}:77`) || 0;
  const gov_name = { 1: '人间', 2: '精灵', 3: '龙脉', 4: '天界' }[gov_realm];
  const fort_gate =
    state === 14
      ? require('#/invasion/invasion-arcana-fort').get_fort_garrison_gate_of(cid)
      : null;
  const STATE_LABELS = {
    0:
      cflag(cid, 9392) > 0
        ? (era.get(`portcflag:${cid}:特训·代训课题`) || 0) > 0
          ? '[特训中] 暗室托教代训中'
          : '[闭关中] 暗室高阶闭关中'
        : cflag(cid, 1710) >= 400
          ? '魔界打工介绍所外派驻勤中'
          : cflag(cid, 1802) >= 1
            ? '魔导采集园驻扎采集中'
            : '魔王城待机（可调教）',
    2: `作为勇者侵攻地下城第 ${floor || 1} 层`,
    3: `作为魔王军驻守迎击第 ${floor || 1} 层`,
    7: '实验室苗床安置中',
    8: '地下拘束台固定中',
    9: '外派 / NTR 事件中',
    10: '魔王城育儿室照料后代中',
    12: `作为魔王军征战异界远征第 ${floor || 1} 层`,
    13: gov_name ? `四界总督府【${gov_name}界】总督驻守中` : '四界总督府驻守中',
    14: fort_gate ? `圣灵骑士【${fort_gate.name}】分兵镇守中` : '圣灵骑士堡垒分兵镇守中',
  };

  if (cid === 0) {
    const prestige = era.get('exflag:99') || 0;
    const exec_cnt = game.event.处刑勇者数 || 0;
    const treasury = era.get('flag:10004') || 0;
    const mq_stage = cflag(0, 9385);
    const trap_lv = era.get('flag:85') || 0;
    const cauldron_lv = cflag(0, 9361) || 1;
    const calc_realm_pct = (prog_flag, win_flag, win_val = 1, max_prog = 10000) => {
      if ((era.get(`flag:${win_flag}`) || 0) >= win_val) return 100;
      return Math.min(100, Math.floor(((era.get(`flag:${prog_flag}`) || 0) * 100) / max_prog));
    };
    const inv_human = calc_realm_pct(81, 82, 1, 10000);
    const inv_elf = calc_realm_pct(86, 87, 2, 20000);
    const inv_dragon = calc_realm_pct(88, 89, 2, 35000);
    const inv_heaven = calc_realm_pct(90, 91, 2, 50000);
    const exp_stage = require('#/system/campaign-roguelike').get_cleared_campaign_count();
    const added = (era.getAddedCharacters && era.getAddedCharacters()) || [];
    const wives = added.filter((id) => id > 0 && (era.get(`cflag:${id}:601`) || 0) === 901);
    const loves = added.filter((id) => id > 0 && (era.get(`talent:${id}:85`) || 0) === 1);
    const lusts = added.filter((id) => id > 0 && (era.get(`talent:${id}:76`) || 0) === 1);
    const monsters = added.filter((id) => id > 0 && is_summoned_monster(id));
    const lore_tags = [];
    if (era.get('talent:0:93')) lore_tags.push('威压感');
    if (era.get('talent:0:55')) lore_tags.push('调合知识');
    if (era.get('talent:0:325')) lore_tags.push('魔界知识');
    if (era.get('talent:0:327')) lore_tags.push('淫魔知识');
    if (era.get('talent:0:328')) lore_tags.push('魔虫知识');
    if (era.get('talent:0:384')) lore_tags.push('工程知识');

    const {
      get_atk_def_breakdown,
      get_combat_resonance_breakdown,
      get_economy_tax_breakdown,
    } = require('#/chara/combat-aura-summary');
    const { get_homefront_wife_boons } = require('#/chara/chara-category');
    const m_atk_bd = get_atk_def_breakdown(0);
    const m_res_bd = get_combat_resonance_breakdown(0);
    const m_boons = get_homefront_wife_boons();
    const m_econ = get_economy_tax_breakdown();

    const moodText = isSelfIntro
      ? wives.length > 0 || loves.length >= 3
        ? `「黑曜石王座下已有${wives.length > 0 ? chara_callname(wives[0]) + '等贴心魔妃' : '众多倾心眷属'}侍奉左右，四界疆土亦在本王兵锋下颤抖。凡踏入这座迷宫的猎物，皆逃不过身心俱献的宿命。」`
        : '「漫长的封印不过是一场小憩。待本王将地下城防线与魔军大势铺开，无论是来犯的勇者还是高高在上的四界圣女，终将匍匐于王座阶前。」'
      : wives.length > 0 || loves.length >= 3
        ? '端坐于魔王城最深处的黑曜石王座之上，既有后宫眷属的温顺侍奉，亦握有随时碾碎入侵勇者的绝对武力，正稳步将四界纳入魔界版图。'
        : '自数百年封印中苏醒的不死魔王，正条不紊地扩建地下城，招揽魔物军势并调教阶下囚，筹划着席卷人间界与三界的全面征服。';

    return {
      isMaster: true,
      identityHeading: '魔王霸业与身份纪要',
      race,
      personality,
      job,
      lv,
      atkEff: atk_eff,
      atkBase: atk_base,
      defEff: def_eff,
      defBase: def_base,
      combatTooltip: `${m_atk_bd.tooltip}

${m_res_bd.tooltip}`,
      expBattle: exp_battle,
      medals,
      charm,
      habit,
      originLine: `统御地下城与万魔军势的【${job}】${name}。古老渊源：${prev_job} —— 因「${reason}」而重临王座。`,
      kpis: [
        { label: '魔界威望', value: `${prestige} 点`, tone: 'gold' },
        { label: '魔城金库', value: `${Number(treasury).toLocaleString('en-US')} G`, tone: 'gold' },
        { label: '累计处刑宿敌', value: `${exec_cnt} 人` },
        { label: '霸业章节', value: `第 ${mq_stage}/12 章`, tone: 'emerald' },
      ],
      loreTags: lore_tags,
      wifeBoon: {
        active: m_boons.active_wives.length > 0,
        badge: '后方伴侣营地祝福',
        text:
          m_boons.active_wives.length > 0
            ? m_boons.active_wives.join(' / ')
            : '暂无生效（需玛奥/莉莉/菲娅/露露姆在城且陷落）',
        tooltip:
          m_boons.summary_text ||
          '玛奥、莉莉、菲娅、露露姆留守魔王城时提供常驻光环。',
      },
      economySummary: `${m_econ.prestige_tier} / ${m_econ.tax_summary}`,
      economyTooltip: m_econ.tooltip,
      realms: [
        { label: '人间界', pct: inv_human },
        { label: '精灵界', pct: inv_elf },
        { label: '龙之山脉', pct: inv_dragon },
        { label: '天界', pct: inv_heaven },
      ],
      expeditionStage: exp_stage,
      infraChips: [
        `迷宫 Lv.${lv}`,
        `陷阱 Lv.${trap_lv}`,
        `炼金釜 Lv.${cauldron_lv}`,
        `城内人口 ${Math.max(0, added.length - 1)} 人`,
      ],
      haremCounts: [
        { label: '正妃 / 魔妃', value: `${wives.length} 人` },
        { label: '爱慕眷属', value: `${loves.length} 人` },
        { label: '淫乱宠姬', value: `${lusts.length} 人` },
        { label: '魔物从者', value: `${monsters.length} 名` },
      ],
      isSelfIntro,
      moodText,
    };
  }

  const is_invading = state === 2;
  const inv_floor = floor || 1;
  const excl_prof = get_exclusive_profile(cid);
  let exclusiveTitle = '';
  let identityRole = '';
  let lineageTitle = '';
  let originLine = '';
  if (excl_prof) {
    exclusiveTitle = excl_prof.title || '';
    identityRole = is_inner_circle(cid)
      ? '魔王城直属眷属'
      : is_summoned_monster(cid)
        ? '魔界召唤从者'
        : '具名核心角色';
    originLine = `${excl_prof.origin_text} —— ${excl_prof.reason_text}。`;
  } else {
    lineageTitle = require('#/chara/offspring-dynasty').get_offspring_lineage_title(cid) || '';
    originLine = `原为【${prev_job}】的【${race}】，因【${reason}】的契机踏入魔界。`;
  }
  let isekaiLabel = '';
  if (chara(cid).stronghold.异界召唤标记 === 1) {
    const isekai_origin = era.get(`cstr:${cid}:96`) || '未知位面';
    const isekai_title = era.get(`cstr:${cid}:97`) || '异界勇者';
    isekaiLabel = `${isekai_origin} / ${isekai_title}`;
  } else if (String(era.get(`cstr:${cid}:95`) || '').startsWith('ee:')) {
    isekaiLabel = `橙品异闻 / ${era.get(`cstr:${cid}:97`) || '异闻勇者'}`;
  }

  let p5_title = '';
  let p5_passive = '';
  try {
    const { get_corrupted_title, get_dark_job_info } = require('#/chara/chara-job-change');
    p5_title = get_corrupted_title(cid) || '';
    const dark_info = get_dark_job_info(cid);
    if (dark_info) p5_passive = dark_info.passive_desc || '';
  } catch (_) {
    log_caught_error('page/page-chara-info-show:build_personal_chronicle_payload', _);
  }
  const {
    get_atk_def_breakdown: get_c_atk_bd,
    get_combat_resonance_breakdown: get_c_res_bd,
    get_wife_boon_status: get_c_wife_st,
    get_expedition_boss_perk_status: get_c_boss_st,
  } = require('#/chara/combat-aura-summary');
  const c_atk_bd = get_c_atk_bd(cid);
  const c_res_bd = get_c_res_bd(cid);
  const c_wife_st = get_c_wife_st(cid);
  const c_boss_st = get_c_boss_st(cid);

  const karma_desc =
    karma_val >= 80
      ? '心中仍秉持着纯洁善良的正道秩序感'
      : karma_val > -50
        ? '正邪观念已在魔界的生活中趋于模糊'
        : '身心已彻底适应魔界的混沌与弱肉强食法则';
  const faith =
    faith_val >= 10
      ? {
          value: faith_val,
          desc:
            faith_val >= 80
              ? '每日仍虔诚诵念神殿祷词，试图靠信仰维持自我'
              : faith_val >= 50
                ? '祈祷时常常走神，神明的形象正被魔王的身影取代'
                : faith_val >= 25
                  ? '祷词已忘却大半，只剩跪坐合十的习惯动作'
                  : '旧日的信仰只剩空壳，随时可能彻底改换门庭',
        }
      : null;

  const JOB_NAMES = [
    [1700, '风俗侍奉'],
    [1701, '斗技场斗姬'],
    [1702, '歌剧演艺'],
    [1703, '女仆家政'],
    [1704, '教官指导'],
    [1705, '魔兽驯养'],
    [1706, '地牢看守'],
    [1707, '图书管理'],
    [1708, '宗教宣讲'],
    [1709, '魔导研究'],
  ];
  const masteries = JOB_NAMES.map(([slot, label]) => [label, cflag(cid, slot)])
    .filter(([, val]) => val > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([label, val]) => {
      const rank = val >= 80 ? '首席' : val >= 50 ? '资深' : val >= 20 ? '熟手' : '见习';
      const mult = (1 + (val / 100) * 0.5).toFixed(2);
      const pct_str = (val * 0.5).toFixed(1).replace(/\.0$/, '');
      return {
        label,
        val,
        rank,
        mult,
        tooltip: `职种熟练度 ${val}/100（${rank}）➔ 从事【${label}】时基础工资倍率 ×${mult}（+${pct_str}%）`,
      };
    });

  const money = cflag(cid, 580);
  const debt = cflag(cid, 582);

  const tier = pick_tier(
    (era.get(`talent:${cid}:76`) || 0) === 1,
    (era.get(`talent:${cid}:85`) || 0) === 1,
    era.get(`mark:${cid}:2`) || 0,
    era.get(`abl:${cid}:11`) || 0,
  );
  let moodText = '';
  if (is_invading) {
    if (isSelfIntro) {
      if (cid === 24 && trained === 0 && tier <= 2) {
        moodText = `「我是玛奥的姐姐莉莉！玛奥一定就被关在这座地下城深处……目前正在第 ${inv_floor} 层搜寻，不管挡路的是什么魔物，姐姐都绝对会把妹妹救回村子的！」`;
      } else if (tier === 2 && trained === 0) {
        moodText = `「${self_call(cid)}乃是作为${prev_job}、为了${reason}才踏入这座魔窟的！眼下正突破地下城第 ${inv_floor} 层——魔王，洗干净脖子等着受死吧！」`;
      } else if (tier <= 3 && trained > 0) {
        moodText = `「之前在魔城受过的屈辱，这次一定要在地下城第 ${inv_floor} 层连本带利讨回来……绝不会再沦为您的阶下囚了！」`;
      } else {
        moodText = `「明明是以讨伐之名进入第 ${inv_floor} 层，双腿却不知不觉向着魔王大人的王座靠近……${self_call(cid)}这算是自投罗网吗${heart(1)}」`;
      }
    } else if (cid === 24 && trained === 0 && tier <= 2) {
      moodText = `为了寻找失踪的妹妹玛奥，正紧握旧剑与提灯在地下城第 ${inv_floor} 层焦急搜寻，面对逼近的魔物紧绷着神经。`;
    } else if (tier === 2 && trained === 0) {
      moodText = `正紧握兵刃探索地下城第 ${inv_floor} 层，眼神中满是原【${prev_job}】的锐气与戒备，誓要突破魔物防线讨伐魔王。`;
    } else if (tier <= 3 && trained > 0) {
      moodText = `虽曾有过沦为阶下囚的屈辱经历，如今重整旗鼓杀入地下城第 ${inv_floor} 层，面对魔物与陷阱时比寻常勇者更加警惕。`;
    } else {
      moodText = `名义上仍在地下城第 ${inv_floor} 层行进，心神却早已被魔王夺走，与其说是来讨伐，不如说是在期待被再次擒回寝宫。`;
    }
  } else if (excl_prof) {
    moodText = isSelfIntro
      ? excl_prof.self_intro[tier] || excl_prof.self_intro[2]
      : excl_prof.chronicle_third[tier] || excl_prof.chronicle_third[2];
  } else if (isSelfIntro) {
    const lines_by_tier = {
      2: `「${self_call(cid)}原本是作为${prev_job}、为了${reason}才踏入这里的……就算现在沦为阶下囚，也绝不会轻易向您低头。」`,
      3: `「明明还记着身为${prev_job}时的骄傲，可每次被您叫到名字，双腿就会不听使唤地发软……请别再那样盯着我看。」`,
      4: `「如今的${self_call(cid)}已经不再想逃跑的事了。不管是调教还是城里的差事，只要是您的命令，${self_call(cid)}都会乖乖做完。」`,
      5: `「回想起当初因为${reason}而成为勇者，现在倒觉得像是命运特意把${self_call(cid)}送到您身边一样……只要能陪着您，哪里都是故乡${heart(1)}」`,
      6: `「比起以前当${prev_job}时的清苦日子，还是在您身下承欢要快活百倍……今晚也请尽情享用${self_call(cid)}的身体吧${heart(1)}」`,
      7: `「过去的身份与矜持早已被您揉碎重塑了，现在的${self_call(cid)}从发丝到脚尖都是专属于魔王大人的玩物${heart(3)}」`,
    };
    moodText = lines_by_tier[tier] || lines_by_tier[2];
  } else {
    const narr_by_tier = {
      2: `虽然身处魔王城，但眼神中仍保留着原【${prev_job}】的戒备与抗拒，独处时总会默默注视通往地面的方向。`,
      3: `表面上仍在勉强维持矜持，但身体已经记住了魔王的气息，在走廊偶遇时会下意识屏住呼吸、避开视线。`,
      4: `反抗的意志已被彻底磨平，习惯了魔王城的作息与规矩，听到召唤时会第一时间安静地跪坐待命。`,
      5: `看向魔王的眼神里满是温柔与依恋，把打理魔王的起居当成每天最期待的事，早已将这座魔王城视作真正的家。`,
      6: `身体已被开发得极其敏感，言行举止间散发着不加掩饰的媚态，总是找借口在魔王房门外徘徊求欢。`,
      7: `从身到心都已彻底沉沦于魔王的支配之下，把昔日身为勇者的过往当成取悦主人的勋章，一刻也离不开魔王的触碰。`,
    };
    moodText = narr_by_tier[tier] || narr_by_tier[2];
  }

  return {
    isMaster: false,
    identityHeading: is_invading ? '讨伐履历与身份纪要' : '入城履历与身份纪要',
    exclusiveTitle,
    identityRole,
    lineageTitle,
    isekaiLabel,
    race,
    personality,
    stateLabel: STATE_LABELS[state] || '城内待命',
    originLine,
    kpis: [
      { label: '累计接受调教', value: `${trained} 次` },
      { label: '好感度', value: `${fav} (${Math.trunc(fav / 10)}%)`, tone: 'pink' },
      { label: '善恶评价', value: `${karma_val} / ${karma_label}` },
    ],
    job,
    lv,
    atkEff: atk_eff,
    atkBase: atk_base,
    defEff: def_eff,
    defBase: def_base,
    combatTooltip: `${c_atk_bd.tooltip}

${c_res_bd.tooltip}`,
    expBattle: exp_battle,
    medals,
    charm,
    habit,
    corruptedTitle: p5_title,
    darkPassive: p5_passive,
    wifeBoon: c_wife_st
      ? {
          active: Boolean(c_wife_st.active),
          badge: c_wife_st.badge,
          text: `${c_wife_st.effect_desc}（${c_wife_st.reason}）`,
          tooltip: c_wife_st.tooltip,
        }
      : c_boss_st
        ? {
            active: Boolean(c_boss_st.active),
            badge: c_boss_st.badge,
            text: c_boss_st.text,
            tooltip: c_boss_st.tooltip,
          }
        : null,
    resonanceLine: c_res_bd.summary_line || '',
    resonanceTooltip: c_res_bd.tooltip || '',
    karma: {
      value: karma_val,
      label: karma_label,
      desc: karma_desc,
    },
    faith,
    masteries,
    savingsText: money > 0 ? `${money} G` : '身无分文',
    hasDebt: debt < 0,
    debtText: debt < 0 ? `背负债务 ${0 - debt} G` : '无负债',
    isSelfIntro,
    moodText,
  };
}

module.exports = {
  build_personal_chronicle_payload,
  color_judgment_wor_b,
  hex_to_dec,
  show_chara_info,
  show_personal_chronicle,
};

require('#/system/event-bus-lite').register_handler('page:show_chara_info', show_chara_info);
