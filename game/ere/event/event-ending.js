/**
 * @file 结局演出：#118 实现 ending_1 与 ending_3/4/5/end10_55 的接入
 *     （阶段 1 第三条贯通路径的 S6——游戏第一次可通关）；#173（H4）实现
 *     ending_2（游戏第一次能输）；#404（N20）补齐 ending_3/4/5 的横幅、
 *     char_gift 的献上流程、ending_n 的 Normal End 演出与
 *     ending_input / inconseq_select 两个选项分发。
 *
 * 说明（有意偏离，均注明依据）：
 *   - ending_1 是中场结局不是游戏终止（#112 判断条件）：默认路径继续游戏，
 *     玩家选 [1] 才 QUIT（era.quit()，引擎 API）；「演出已出现」的判定
 *     取 FLAG:82 == 1，只在继续路径置位（QUIT 分支不置）；
 *   - ending_2 是真 GAMEOVER（#173 判断条件）：演出后**不再直接 QUIT**——
 *     2026-10-22 起改为三选一出口（读取存档 / 回到标题画面 / 退出游戏），
 *     见函数内注释；不置任何「演出已出现」旗标。QUIT 仍是默认最后一档，
 *     端到端断言仍可用「quit 抛出」。
 *   - [0]/[1] 选项用 printButton（原为 PRINTL [0] - … + INPUT）：引擎
 *     showAcc 自动拼 [快捷键] 正文，按钮正文不写 [编号] 前缀（PR #30
 *     实机教训，工单「两个容易做错的点」之二），但**正文里的 `- ` 保留**，
 *     它是显示文本的一部分（page-ability-up.js 同款），渲染即
 *     `[0] - …`；ending_2 的 INPUT 无按钮（纯确认，无选项），
 *     era.input() 直收；
 *     **#572 起覆盖 char_gift 的全部菜单**，唯一**有独立结果**的例外是
 *     发色子菜单——`RESULT == 11` 受理未显示的编号，消费点保留
 *     `useRule: false`（`RESULT >= 8 → PERSONAL = 160` 同样受理未显示
 *     编号，但与 [0] 慈爱同值、玩法上零影响，按钮化后不可达，保留结构）；
 *   - $INPUT_LOOP 的无效输入只重问不重画；
 *   - `CALL ADDCHARA_EX, CHARANUM-1` → add_chara_ex(35)（ere 以角色号
 *     直接寻址，#21）；`A = CHARANUM-1` 的全局传参媒介改为 ere 显式
 *     传参（#5 决议第六条），不再镜像；
 *   - ending_2 的 %SAVESTR:TARGET% → callname:TARGET:-1（SAVESTR 无引擎
 *     通道，#171 的 #5 决议承载；取 TARGET 指针不取队长，见函数内注释）；
 *   - char_gift 的「FLAG:87/89/91 = 1 → CALL → = 2」状态机保留
 *     （置位是防重复触发的判断条件，不是演出），演出本体自 #404 起为真身；
 *   - ending_n 的 14 行横幅是 PRINTFORMW 逐行读键，其后的 FORCEWAIT
 *     紧跟在首行读键之后——**连续两次等待**，保留；
 *   - end10_55 的八行演出自 #404 起为真身（此前只做 EX_FLAG:2810 += 5）。
 *   - 【2026-10-20 天界终章 · 大纲 A + 入口甲】新增两个演出（本文件尾）：
 *     `heaven_rescue()`（第 3 幕：阶段 55 之后接上救援战下半，满 50000 触发、
 *     幂等）与 `ending_heaven_final()`（五幕终章 + 非硬核模式的 98 号通关档 +
 *     结束/继续）。ending_5 末尾把嘉德线推到 501，开 `[5] 天神宫` 的窗。
 */

const era = require('#/era-electron');
const { emit_story_scene_ui } = require('#/utils/subpage-ui-payload');
const { log_caught_error } = require('#/utils/safe-catch');
// 【实绩 2026-10-24 P2】结局图鉴
const { call_handler } = require('#/system/event-bus-lite');
// 结算日由模式与功勋商店的「双百王权」共同决定。
const { era_day_limit } = require('#/system/merit-rules');
const { with_music } = require('#/page/components/scene-music');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { return_garde } = require('#/event/garde-rescue');
const { grant_jade_once, mark_ending } = require('#/event/ending-state');
const { race_age_generate } = require('#/chara/chara-body');
const { add_chara_ex } = require('#/chara/chara-ex');
const { char_init } = require('#/chara/chara-init');
const { chara } = require('#/facade/chara');
const { apply_preset_stats } = require('#/chara/preset-stats');
const { char_make, name_reset } = require('#/chara/char-make');
const { get_look_info } = require('#/chara/look-info');
const { party_char_del } = require('#/dungeon/dungeon-party');
const { show_chara_info } = require('#/page/page-chara-info-show'); // #390 起真身
// 通关档槽号（98）与备注前缀：与 page-save-load.js 的存读档界面同源，
// 二周目入口（page/page-newgame-plus.js）按同一对常量识别。
// load_game 供 ending_2 的 GAMEOVER 菜单直接读档（2026-10-22）
const {
  CLEAR_SLOT,
  CLEAR_COMMENT_PREFIX,
  load_game,
} = require('#/page/page-save-load');
// GAMEOVER 菜单的「回到标题画面」= 发 BEGIN TITLE（主循环里 TITLE 可进）
const { begin, STATE } = require('#/system/flow/begin-signal');
const { chara_callname } = require('#/utils/callname-utils');

/**
 * ending_1：人间界征服的中场结局（GOOD END）。
 *
 * 横幅 → 菲娅（角色 35）入队与初始化 → 询问是否继续 → 置 FLAG:82。
 * 选 [1] 才 QUIT，选 [0] 继续游戏（阶段 3 的接续前提）。
 *
 * QUIT 是 throw 型控制流（#148，普查报告 G5）：引擎 quit() 发关窗 IPC 后
 * 抛 Error("quit")，异常炸穿整个调用链（装载循环按 message 静默放行），
 * 故 QUIT 路径上置 FLAG:82 与收尾 PRINTW 均不可达——quit()
 * 之后不写任何语句。夹具同款 throw（era-fixture.js），测试可证。
 *
 * @returns {Promise<number>} 0 = 继续游戏。QUIT 路径不返回（异常炸穿，见上）。
 */
async function ending_1() {
  try {
    emit_story_scene_ui('结局 / 魔王纪年');
  } catch (err) {
    log_caught_error('event/event-ending:ending_1:story_scene', err);
  }
  // 横幅（DRAWLINE + 制表框 8 行 + 空行 2，含全角空格的手工对齐，
  // 逐字保留）
  era.drawLine();
  era.print('┌─────────────────────────────┐');
  era.print('|　　　　　　　　魔王终于再次掌握了世界　　　　　　　　　　|');
  era.print('|　魔物们冲入皇宫，将还在熟睡中的年幼公主拖下床，抓了起来　|');
  era.print('|　　　　　　而且，魔王还对人类提出了这样的要求　　　　　　|');
  era.print('|　　　　　命令人类继续派出勇者到地下城来讨伐自己　　　　　|');
  era.print('|　　　　　因为这样很有趣，哈哈哈哈。魔王这么说着　　　　　|');
  era.print('|　　　　这些女孩实际上已经不是勇者，而是魔王的祭品　　　　|');
  era.print('└─────────────────────────────┘');
  era.print('');
  era.print('');

  // 【2026-11-29 二周目防洗点兜底】若菲娅（角色 35）已在名册中（如二周目继承），
  // 严禁再次 addCharacter(35) / apply_preset_stats(35) / char_init(35)，否则会直接洗点回 Lv.1 预设。
  const fia_owned = in_party(35);
  if (!fia_owned) {
    // ADDCHARA 35（菲娅）→ add_chara_ex → char_init。
    // add_chara_ex 分发 EX_TALENT:104 = 菲娅（#21 已实现）
    era.addCharacter(35);
    await add_chara_ex(35);
    // 【2026-10-24 等级 C + 攻防全补】预设的等级与攻防四项不落表（`CFlag.yml` 空表），
    // 由 `chara/preset-stats.js` 单补：Chara35.yml = 1 / 15·15·15·15。
    apply_preset_stats(35);
    await char_init(35);
  } else {
    era.print(
      `*人类皇族公主${name_of(35) || '菲娅'}早已在你的队伍中（保留全部已有等级、属性与调教数据，不再重复初始化）*`,
    );
  }

  // WAIT
  await era.waitAnyKey();
  era.drawLine();
  // 询问
  era.print('人间界已经陷落了，不过世上还有很多其它地方，要继续游戏吗？');
  // [0] 继续 / [1] 退出（printButton 的偏离说明见文件头）
  era.printButton('- 世界这么大，我想再去看看！', 0);
  era.printButton('- 我……已经……不想做魔王了……', 1);

  // $INPUT_LOOP：选 1 → QUIT；非 0 的其它值重问
  for (;;) {
    const result = await era.input();
    if (result === 1) {
      call_handler('ach:codex_end', 'realm_human');
      try { if (era.saveGlobal) await era.saveGlobal(); } catch (_) {}
      era.quit();
    }
    if (result !== 0) {
      continue; // GOTO INPUT_LOOP（重问不重画）
    }
    break;
  }
  // FLAG:82 = 1（人间界已陷落）——「演出已出现」的判断条件（#112）
  era_flag.human_realm_fallen = 1;
  // PRINTW *人类皇族公主菲娅，被你抓获了*（若二周目已在队则改为保留提示）
  era.print(
    fia_owned
      ? `*人类皇族公主${name_of(35) || '菲娅'}早已归属于魔王麾下，人间界再度臣服于你的王座*`
      : '*人类皇族公主菲娅，被你抓获了*',
  );
  await era.waitAnyKey();
  return 0;
}

/**
 * ending_2：魔王城陷落——真 GAMEOVER。
 *
 * 与 ending_1 的中场结局写法不同：横幅 → 勇者封印播报（PRINTFORMW）→
 * 空行（行尾两个半角空格，逐字保留）→ GAMEOVER 分隔行 → **出路菜单**。
 *
 * 2026-10-22 改：原版是「INPUT（仪式性确认）→ QUIT」，实机表现为玩家卡在
 * 一个只能关窗口的画面。现在给三条出路：
 *   读取存档（`load_game`，成功即转场 SHOP_AFTER_LOAD）/ 回到标题画面
 *   （`begin(STATE.TITLE)`）/ 退出游戏（`era.quit()`）。
 *
 * 调用点在 ere/dungeon/dungeon.js（FLOOR >= 9 且 TALENT:122 == 0
 * 的真勇者踏破第 9 层）。尾跳转语义：调用方不再执行后续，ere 侧以
 * 调用后的 return 0 收尾（#172）——真身抛 quit / BeginSignal 后该行不可达
 * （#148 的 throw 型控制流，与 ending_1 的 QUIT 路径同一机制）。
 *
 * @returns {Promise<void>} 三条出路都抛（quit() 或 BeginSignal），不返回
 */
async function ending_2(opts = {}) {
  const is_invasion_defeat = Boolean(
    opts && opts.is_invasion_defeat && opts.killer_name,
  );
  // DRAWLINE
  era.drawLine();
  // 横幅（制表框 4 行，含全角空格的手工对齐，逐字保留）
  era.print('┌─────────────────────────────┐');
  if (is_invasion_defeat) {
    era.print('|　　　　　　在惨烈的远征死斗中，魔王的野望彻底折戟　　　　　|');
    era.print('|　　　　　　魔王将打倒自己的强敌的模样铭记于心　　　　　　|');
    era.print('|　　　带着一丝不甘与执念，再次陷入了封印的沉睡之中　　　　|');
  } else {
    era.print('|　　　　　　新的女勇者，终于攻陷了魔王的地下城　　　　　　|');
    era.print('|　　　　　　魔王将打倒自己的勇者的模样铭记于心　　　　　　|');
    era.print('|　　　带着一丝不易察觉的微笑，再次陷入了封印的沉睡之中　　|');
  }
  era.print('└─────────────────────────────┘');

  // PRINTFORMW *勇者%SAVESTR:TARGET%封印了魔王……*。SAVESTR 无引擎
  // 通道（#171：app.asar 无 savestr 表），名字承载按 #5 决议读
  // callname:TARGET:-1。若调用方显式传入击倒者名称（如硬核前线守将或地城队长），优先使用。
  const target_name =
    (opts && opts.killer_name) || (era.get(`callname:${era_flag.target}:-1`) ?? '');
  if (is_invasion_defeat) {
    era.print(`*${target_name}封印了魔王，将暗黑纪元画上了句号*`);
  } else {
    era.print(`*勇者${target_name}封印了魔王，被后人歌颂为传说中的勇者*`);
  }
  await era.waitAnyKey(); // PRINTFORMW 的读键

  // PRINTL（两个尾随半角空格的行——与 ending_1 的纯空 PRINTL 不同，
  // 逐字保留）
  era.print('  ');
  // GAMEOVER 分隔行
  era.print(
    '-------------------------------GAMEOVER---------------------------------',
  );

  // INPUT——确认用，结果不被消费（QUIT 之后无读者）
  //
  // 【2026-10-22 改】原版是「INPUT 仪式性确认 → 立刻 QUIT」：实机上就是玩家被
  //   钉在一个只能关窗口的画面（操作者实机卡死）。改为三选一的出路：
  //   [0] 读取存档 —— 与标题同款 `load_game()`：读档成功后它自己发
  //       BEGIN SHOP_AFTER_LOAD（begin 抛信号），本函数不再返回；按「返回」
  //       则回到本菜单。
  //   [1] 回到标题画面 —— 发 BEGIN TITLE。TITLE 在主循环的 STATE_HANDLERS
  //       里是可进状态（main-loop.js），标题本身就有「旧的奴隶=读档 /
  //       新的猎物=新游戏」两个入口，等于回到了主菜单。
  //   [2] 退出游戏 —— 保留原来的 era.quit()。
  //   读档/新游戏都会整体替换 engine 的 data（loadData 是 `data = 解析结果`，
  //   resetData 是重建），所以这里不需要先关掉调教窗口。
  // v1.0.7 败亡执念轮回转生：按本局存活天数与征服界域结算保底魔玉（Day<15 给 0 玉防开局送死刷玉）
  const is_hardcore = (era.get('exflag:9031') || 0) === 3;
  const day_now = era_flag.day_count || 0;
  let defeat_jade = day_now >= 15 ? 2 : 0;
  if ((era.get('flag:82') || 0) !== 0) defeat_jade += 2;
  if ((era.get('flag:87') || 0) !== 0) defeat_jade += 2;
  if ((era.get('flag:89') || 0) !== 0) defeat_jade += 2;
  const jade_hint =
    defeat_jade > 0
      ? `结算败亡保底魔玉 +${defeat_jade} 枚并直入功勋商店`
      : '存活满15天起给保底魔玉，当前可直接携已有魔玉转生';

  for (;;) {
    era.drawLine();
    era.print('要怎么做？');
    era.printButton('读取存档', 0);
    era.printButton('回到标题画面', 1);
    era.printButton('退出游戏', 2);
    if (!is_hardcore) {
      era.printButton(`铭刻败亡执念，轮回转生（${jade_hint}）`, 3);
    } else {
      era.print('（硬核模式禁止败亡转生与二周目继承，请读取存档、返回标题或退出游戏）');
    }
    const choice = await era.input();
    if (choice === 0) {
      await load_game(); // 读成功即离开（begin 抛信号）；返回 = 没读，重画本菜单
      continue;
    }
    if (choice === 1) {
      begin(STATE.TITLE); // 抛 BeginSignal，主循环接住后重进标题
      return; // 不可达（begin 只抛不返回）
    }
    if (choice === 3) {
      if (is_hardcore) {
        era.print('【硬核模式禁止继承】硬核模式禁止败亡转生与二周目继承。');
        await era.waitAnyKey();
        continue;
      }
      mark_ending('defeat');
      if (defeat_jade > 0) {
        const paid = await settlement_jade(defeat_jade);
        era.print(paid
          ? `【败亡执念结算】你的不甘凝结为 ${defeat_jade} 枚魔玉，已刻入跨周目功勋录！`
          : '本周目的保底魔玉已结算，不再重复领取。');
        await era.waitAnyKey();
      }
      if (
        typeof era.getCharactersInTrain === 'function' &&
        era.getCharactersInTrain().length > 0
      ) {
        try {
          era.endTrain();
        } catch (_) {}
      }
      if (!(await era.saveData(CLEAR_SLOT, CLEAR_COMMENT_PREFIX))) {
        era.print('结算档保存失败，未开启二周目。');
        await era.waitAnyKey();
        continue;
      }
      const started = await require('#/page/page-newgame-plus').start_second_run();
      if (started) {
        begin(STATE.SHOP);
        return;
      }
      begin(STATE.TITLE);
      return;
    }
    // QUIT：引擎 quit() 发关窗 IPC 后抛 Error("quit")（throw 型，#148）
    // ——本函数与地下城调用链的后续语句全部不可达。quit() 之后不写任何语句。
    era.quit();
  }
}

/**
 * RAND:N / RAND(min, max)（0..N-1 / min..max-1）的缺省实现
 * （dungeon-lvup.js 同款）。
 */
function default_rand(n) {
  return Math.floor(Math.random() * n);
}

/** 角色姓名（NAME:x / SAVESTR:x 在 ere 侧的共同读数源，#5 决议） */
function name_of(cid) {
  return era.get(`callname:${cid}:-1`) ?? '';
}

/**
 * char_gift 的三个 ARG 档。head/tail 与角色名拼出播报文案，
 * 其余三串各是询问、按钮与种族文案。
 */
const CHAR_GIFT_TABLE = {
  1: {
    no_chara: 31,
    head: '精灵族圣女',
    tail: '被精灵族作为贡品献了上来……',
    ask: '要收下精灵族圣女作为贡品吗？',
    pick: '去要圣女',
    race: '精灵族',
  },
  5: {
    no_chara: 32,
    head: '龙族公主',
    tail: '被龙族长老作为贡品献了上来……',
    ask: '要收下龙族公主作为贡品吗？',
    pick: '去要公主',
    race: '龙族',
  },
  6: {
    no_chara: 33,
    head: '天使族的下任主神',
    tail: '被天使族作为贡品献了上来……',
    ask: '要收下天使族下任主神作为贡品吗？',
    pick: '去要主神候补',
    race: '天使族',
  },
};

/** 性格档位表（[0]..[7] → TALENT 编号） */
const CHAR_GIFT_PERSONAL = [160, 161, 162, 163, 164, 166, 172, 173];

/**
 * char_gift：三领域征服结局的「献上」
 * 流程——预设角色（圣女/公主/主神候补）或随机生成的贡品少女，最后定人选。
 *
 * 三个输入循环（loop 0/1/2）在 ere 侧合并为一个状态循环，
 * 语义逐条对应（含两处易漏的细节）：
 *   - 行数快照只在整段入口捕一次，从末轮跳回 loop 0
 *     时**不重捕**——`era.clear(getLineCount() - line_count_0)` 因此会连同
 *     上一轮的画面一起清；
 *   - `PERSONAL = 160` 的复位在 loop 1 入口之前，只在从 loop 0 落进 loop 1
 *     时执行；从末轮跳回 loop 1 时**不复位**（保留上一轮的选择）。
 *
 * `A = CHARANUM - 1` 按 #21 扁平化为「刚加入的角色的 ID」（= 预设号）；
 * 角色名读 callname 的 -1 槽——引擎侧的 callname 是 addCharacter 时才写的，
 * 故文案的拼接放在入队之后（静态名表与入队时序无关，取值相同）。
 *
 * @param {number} arg 献上档（1 = 精灵族圣女 / 5 = 龙族公主 /
 *   6 = 下任主神；其余 THROW INVALID ARGUMENT）
 * @param {(n: number) => number} [rand] RAND(1, 17) 的随机源（透传 char_make）
 * @returns {Promise<number|undefined>} 收下时 0，自选路线的「收下她吧」无值
 * @throws {Error} arg 不在三档内
 */
async function char_gift(arg, rand = default_rand) {
  const gift = CHAR_GIFT_TABLE[arg];
  if (gift === undefined) {
    // ELSE / THROW INVALID ARGUMENT
    throw new Error('INVALID ARGUMENT');
  }
  const { no_chara, head, tail, ask, pick, race } = gift;

  // 【2026-10-20 二周目全带】角色 33（嘉德/下任主神）可能在通关档里已经入队：
  // 二周目再打天界征服时，`char_gift(6)` 不能再 `addCharacter(33)` 一次
  // （会重复角色/覆盖 CFLAG）。已在队就直接跳过赠送流程，由调用方照常置
  // FLAG:91 / route_33，天界线仍然成立。
  if (era.getAddedCharacters().includes(no_chara)) {
    era.print(`${name_of(no_chara)}已经在你的队伍里了（保留全部已有等级、属性与调教数据，不再重复初始化）。`);
    await era.waitAnyKey();
    return 0;
  }

  // 行数快照 = LINECOUNT（整段入口捕一次，跳回 loop 0 不重捕）
  const line_count_0 = era.getLineCount();
  // PERSONAL = 160 的初值；state 从 loop0 落到 loop1 时复位
  let personal = 160;
  let haircolor = 0; // #DIM HAIRCOLOR（loop 1 重入不重置）
  let a = 0; // 角色 ID（显式传参，替代全局 A）
  let line_count_2 = 0; // loop 2 的行数快照
  let state = 0; // 0 = loop 0（预设角色）/ 1 = loop 1（随机角色）/ 2 = loop 2（性格发色菜单）
  for (;;) {
    if (state === 0) {
      // CLEARLINE LINECOUNT-L_LINECOUNT:0
      await era.clear(era.getLineCount() - line_count_0);
      // 添加预设角色 + add_chara_ex + char_init
      era.addCharacter(no_chara);
      await add_chara_ex(no_chara);
      // 【2026-10-24 等级 C + 攻防全补】预设不落表，由 `chara/preset-stats.js` 单补。
      // 一行覆盖三档：31 琼 / 32 普林希斯 / 33 嘉德（三份 yml 都是 1 级 / 四维 15，
      // 表里各有一行；表外角色是 no-op）。
      apply_preset_stats(no_chara);
      a = no_chara; // A = CHARANUM - 1（#21：角色号即预设号）
      await char_init(a);
      // 贡品播报（head/tail 与角色名拼接，见函数头）
      era.print('*****************************************');
      era.print(`${head}${name_of(no_chara)}${tail}`);
      era.print('*****************************************');
      // 贡品播报与 PRINTW（空行 + 读键）
      era.print('');
      await era.waitAnyKey();
      // show_chara_info(a, -2)（#390 真身）
      await show_chara_info(a, -2);
      // 询问
      era.print(ask);
      era.printButton('收下她吧', 0);
      era.printButton('另外挑选', 1);
      const result = await era.input();
      if (result === 0) {
        // 询问与「收下预设角色」支（无返回值）
        return undefined;
      }
      // 退掉预设角色
      await drop_gift_chara(a);
      // PERSONAL = 160（只在落进 loop 1 时执行）
      personal = 160;
      state = 1;
      continue;
    }

    if (state === 1) {
      // 筛选 1..16 中尚未在场的空闲通用槽位，严禁覆盖或误删玩家已有角色
      const occupied = new Set(
        typeof era.getAddedCharacters === 'function' ? era.getAddedCharacters() || [] : [],
      );
      const free_slots = [];
      for (let s = 1; s <= 16; s += 1) {
        if (!occupied.has(s)) free_slots.push(s);
      }
      if (free_slots.length === 0) {
        era.print('魔城牢房（通用槽位）已满，无法另外挑选其他战俘！');
        await era.waitAnyKey();
        state = 0;
        continue;
      }
      const rand_chara = free_slots[rand(free_slots.length)];
      era.addCharacter(rand_chara);
      await add_chara_ex(rand_chara);
      a = rand_chara;
      // 发色：沿用上一轮的 HAIRCOLOR，0 时落 1（跨域写走门面）
      chara(a).chara.头发颜色 = haircolor;
      if (chara(a).chara.头发颜色 === 0) {
        chara(a).chara.头发颜色 = 1;
      }
      // loop 2 的行数快照 = LINECOUNT
      line_count_2 = era.getLineCount();
      state = 2;
      continue;
    }

    // state === 2：loop 2（性格发色菜单）
    // CLEARLINE LINECOUNT-L_LINECOUNT:2
    await era.clear(era.getLineCount() - line_count_2);
    era.print('请设定偏好的性格和发色。');
    // %TALENTNAME:PERSONAL% 与 get_look_info(a, '头发颜色')
    // 原是纯文本选项（PR #53 通则升格按钮，正文不写 [编号]）。
    era.printButton(`性格：  ${era.get(`talentname:${personal}`) ?? ''}`, 0);
    era.printButton(`发色：  ${get_look_info(a, '头发颜色')}`, 1);
    era.drawLine(); // 菜单块（PRINTL 三行 + DRAWLINE + 决定行）
    era.printButton('决定', 100);
    const result = await era.input(); // 菜单的 INPUT

    if (result === 0) {
      // 性格子菜单（三行 PRINTL 选项）。正文里的
      // `- ` 是显示文本的一部分（编号只是引擎按 showAcc 拼的前缀），#572
      // 审查返工：不能丢。
      era.print('请选择偏好的性格。');
      era.printButton('- 慈爱', 0);
      era.printButton('- 自信家', 1);
      era.printButton('- 懦弱', 2);
      era.printButton('- 高贵', 3);
      era.printButton('- 冷静', 4);
      era.printButton('- 恶女', 5);
      era.printButton('- 智慧', 6);
      era.printButton('- 庇护者', 7);
      const picked = await era.input();
      if (picked >= 8) {
        personal = 160;
      } else if (picked >= 0) {
        personal = CHAR_GIFT_PERSONAL[picked]; // 上面的 0..7 映射
      } else {
        personal = 160; // （负数同样落回 160）
      }
      continue; // GOTO INPUT_LOOP_2
    }

    if (result === 1) {
      // 发色子菜单（两行 PRINTL 选项）
      era.print('请选择发色。');
      era.printButton('金发', 1);
      era.printButton('栗发', 2);
      era.printButton('黑发', 3);
      era.printButton('红发', 4);
      era.printButton('银发', 5);
      era.printButton('青发', 6);
      era.printButton('绿发', 7);
      era.printButton('紫发', 8);
      era.printButton('白发', 9);
      era.printButton('暗金发', 10);
      // `RESULT == 11` 受理一个界面上不显示的编号（11 号发色），
      // 收紧白名单会锁死它——保留 useRule: false 留住这条路径（#572；
      // 先例：ere/event/event-museum.js）。
      const picked = await era.input({ useRule: false });
      // `RESULT >= 1 && RESULT <= 10 || RESULT == 11`：该层运算符序列是
      // 「`&&` … `||`」，`||` 之后没有 `&&`，左折叠与 C 式分组得到同一棵树——
      // 两种读法在一切取值上同值，故按显式括号保留结构（#517）
      if ((picked >= 1 && picked <= 10) || picked === 11) {
        chara(a).chara.头发颜色 = picked;
        haircolor = picked;
      }
      continue; // GOTO INPUT_LOOP_2
    }

    if (result !== 100) {
      continue; // ELSE / GOTO INPUT_LOOP_2
    }

    // RESULT == 100 → 落出循环
    // CALL CHAR_MAKE, PERSONAL, ARG → CFLAG:RESULT:1 = 0 → A = RESULT
    const made = await char_make(a, personal, arg, rand);
    a = made;
    chara(a).invasion.状态 = 0;
    // 種族年齢再設定（FLAG:5 位 12/13 时；由 #385 落在
    // ere/chara/chara-body.js）
    const settings = era.get('flag:5') || 0;
    if (((settings >> 12) & 1) !== 0 || ((settings >> 13) & 1) !== 0) {
      // 種族年齢再設定：race_age_generate(CFLAG:A:451, TALENT:A:314)
      // → CFLAG:A:452 = RESULT。落进 CFLAG:452 的是**函数返回值**（种族年龄），
      // 不是入参 CFLAG:451（人类换算年龄）；随机源按仓库约定透传（#385 的真身
      // 在 ere/chara/chara-body.js）
      chara(a).chara.种族年龄 = race_age_generate(
        era.get(`cflag:${a}:451`) || 0,
        era.get(`talent:${a}:314`) || 0,
        rand,
      );
    }
    // 定人选播报
    era.print('*****************************************');
    era.print(`${race}挑选少女${name_of(a)}作为贡品……`);
    era.print('*****************************************');
    era.print(''); // PRINTW（定人选播报）
    await era.waitAnyKey();
    // show_chara_info(a, -2)（同上，#390 真身）
    await show_chara_info(a, -2);
    // 询问（纯文本选项 → 按钮）
    era.print('要收下这名少女作为贡品吗？');
    era.printButton('就是她了', 0);
    era.printButton('再换一个', 1);
    era.printButton(pick, 2);
    const final_result = await era.input();
    if (final_result === 0) {
      return 0; // 收下
    }
    // [2] 回到预设角色；其余回到随机角色
    await drop_gift_chara(a);
    state = final_result === 2 ? 0 : 1;
  }
}

/**
 * 「退掉当前贡品」三连：party_char_del → removeCharacter（DELCHARA）→
 * name_reset（#21 扁平化下目标就是刚加入的 ID）。
 * @param {number} cid 要退掉的角色 ID
 */
async function drop_gift_chara(cid) {
  party_char_del(cid);
  era.removeCharacter(cid);
  await name_reset();
}

/**
 * ending_3：精灵领域征服的中场结局。
 *
 * 横幅 → WAIT → FLAG:87 = 1 → char_gift(1)（精灵族圣女·角色 31）→ FLAG:87 = 2。
 *
 * @param {(n: number) => number} [rand] 随机源（透传 char_gift/char_make）
 * @returns {Promise<number>} 恒 return 0
 */
async function ending_3(rand) {
  // 横幅 + WAIT（DRAWLINE、制表框 4 行、空行、WAIT、DRAWLINE 逐字保留；
  // 横幅与 WAIT 之间是真正的空行，不产出行）
  era.drawLine();
  era.print('┌─────────────────────────────┐');
  era.print('|　　　　　　　　魔王终于征服了精灵族的领域　　　　　　　　|');
  era.print('|　　　　于是，魔王向精灵族的长老提出了这样的要求　　　　　|');
  era.print('|　　　　　　　　要求献上秘藏的精灵族圣女　　　　　　　　　|');
  era.print('└─────────────────────────────┘');
  await era.waitAnyKey();
  era.drawLine();
  // FLAG:87 的 1 → 2 状态机（置位是防重复触发的判断条件）与 return 0
  era_flag.elf_realm_conquered = 1;
  await char_gift(1, rand);
  era_flag.elf_realm_conquered = 2;
  return 0;
}

/**
 * ending_4：龙之山脉征服的中场结局。
 * 同 ending_3 的结构（char_gift(5)：龙族公主·角色 32，FLAG:89）。
 *
 * @param {(n: number) => number} [rand] 随机源（透传）
 * @returns {Promise<number>} 恒 return 0
 */
async function ending_4(rand) {
  // 横幅 + WAIT（同 ending_3 的形式，逐字保留）
  era.drawLine();
  era.print('┌─────────────────────────────┐');
  era.print('|　　　　　　　　　魔王终于征服了龙族的山脉　　　　　　　　|');
  era.print('|　　　　　于是，魔王向龙族的长老提出了这样的要求　　　　　|');
  era.print('|　　　　　　　要求献上有着最悠久血统的龙族公主　　　　　　|');
  era.print('└─────────────────────────────┘');
  await era.waitAnyKey();
  era.drawLine();
  // FLAG:89 的 1 → 2 与 return 0（char_gift(5)：龙族公主·角色 32）
  era_flag.dragon_realm_conquered = 1;
  await char_gift(5, rand);
  era_flag.dragon_realm_conquered = 2;
  return 0;
}

/**
 * ending_5：天界征服的中场结局。
 * 同 ending_3 的结构（char_gift(6)：下任主神·角色 33，FLAG:91）。
 *
 * @param {(n: number) => number} [rand] 随机源（透传）
 * @returns {Promise<number>} 恒 return 0
 */
async function ending_5(rand) {
  // 横幅 + WAIT（同 ending_3 的形式，逐字保留）
  era.drawLine();
  era.print('┌─────────────────────────────┐');
  era.print('|　　　　　　　　　　魔王终于征服了天界　　　　　　　　　　|');
  era.print('|　　　　　　　　于是，魔王向天界提出了要求　　　　　　　　|');
  era.print('|　　　　　　　命令献上被选为下一代主神的天使　　　　　　　|');
  era.print('└─────────────────────────────┘');
  await era.waitAnyKey();
  era.drawLine();
  // FLAG:91 的 1 → 2 与 return 0（char_gift(6)：下任主神·角色 33）
  era_flag.heaven_conquered = 1;
  await char_gift(6, rand);
  era_flag.heaven_conquered = 2;
  // 【2026-10-20 天界终章·入口甲】天界征服后，嘉德去天界宫继位；
  // 把嘉德线推到 501（`page-invasion.js` 的 [5] 天神宫开窗区间 501-539）。
  // 不写 500：500 是 endcheck_godness_sky_temple 的空档，501 起才是可派发窗口。
  // **只在嘉德真的入队时开窗**：上面的 char_gift(6) 允许玩家「再换一个」把
  // 嘉德退掉（drop_gift_chara），没有嘉德的队伍里再播一整条「去天界宫救
  // 嘉德」的线是剧情错乱——见 `_handoff/inbox/天界终章-落地.md` 的
  // 「全带副作用 / 角色前提」一节。
  if (era.getAddedCharacters().includes(33)) {
    era_exflag.route_33 = 501;
  }
  return 0;
}

async function settlement_jade(amount) {
  const paid = grant_jade_once(amount, require('#/system/achievement-bus').jade_add);
  if (era.saveGlobal) await era.saveGlobal();
  return paid;
}

/** 到期未满足通关条件。读档取消只重画末尾菜单，不重演或重新发奖。 */
async function ending_n() {
  // DRAWLINE + 首行 PRINTFORMW
  era.drawLine();
  // 逐行 PRINTFORMW（每行一次读键；中间的空 PRINTL 行不读）
  const lines = [
    `自从魔王被解开封印已经过了整整${era_day_limit()}天。`, // （其后 FORCEWAIT，连读）
    '尽管各界源源不断地派遣勇者讨伐魔王，',
    '但都要么成为了魔王的收藏品，',
    '要么被倒卖到大陆各个龌龊的角落，',
    '要么成为了魔王力量的一部分，帮助魔王为祸人间。',
    '',
    '虽然未能在期限内彻底踏平四界与天界神座，',
    '但这块大陆的人们渐渐也习惯于魔王地下城的存在，想要寻找财富或者冒险……',
    '……各种心思的女孩子们，依然在源源不断地走进这个魔窟。',
    '...',
    '...',
    '期限已届，未能一统万界的魔王霸业就此画上休止符。',
    '达成了【Normal End / 百日的魔王】。',
  ];
  for (const [i, line] of lines.entries()) {
    if (line !== '') {
      era.print(line);
      await era.waitAnyKey();
    } else {
      era.print(line); // 空行：PRINTFORML（不读键）
    }
    // FORCEWAIT 紧跟首行的读键（连读两次），只在首行之后
    if (i === 0) {
      await era.waitAnyKey();
    }
  }
  call_handler('ach:codex_end', 'normal');
  mark_ending('normal');
  let norm_jade = 2;
  if ((era.get('flag:82') || 0) !== 0) norm_jade += 2;
  if ((era.get('flag:87') || 0) !== 0) norm_jade += 2;
  if ((era.get('flag:89') || 0) !== 0) norm_jade += 2;
  const paid = await settlement_jade(norm_jade);
  const is_hardcore = (era.get('exflag:9031') || 0) === 3;
  const saved = !is_hardcore && paid && await era.saveData(CLEAR_SLOT, CLEAR_COMMENT_PREFIX);
  era.print(paid
    ? `【百日历练结算】获保底魔玉 +${norm_jade} 枚！`
    : '本周目的保底魔玉已结算，不再重复领取。');
  if (is_hardcore) {
    era.print('硬核模式禁止二周目继承，不写入 98 号通关存档。');
  } else if (!paid) {
    era.print('本次不覆盖现有的 98 号存档。');
  } else {
    era.print(saved ? '本周目结算档已保存至 98 号存档。' : '结算档保存失败，无法开启二周目。');
  }
  await era.waitAnyKey();
  await ending_input(1000, saved);
}

/**
 * ending_input：结局线的选项分发 + 后果写入。
 *
 * `arg / 1000`（向零截断）决定分档：1 = Normal End 的
 * 结束/继续、7 = 菲娅线的 three-way、16 = 姐妹双飞 end。
 * 1 档在每次输入前重画按钮，避免读档页返回时按钮已被引擎清空。
 *
 * 分档 7/16 只有测试直驱：全库活调用点只有 ending_n（恒 1 档）。
 * 原默认档（各角色线档）的后果写在 FLAG 侧无人读、活调用点走不到，
 * 自 #649 起整档删除；未分档线号静默返回。
 *
 * @param {number} arg 选项档（千位以上是分档，见上）
 * @param {boolean} [saved] 是否有可供直接转生的结算档
 * @returns {Promise<void>} QUIT 路径不返回（异常炸穿，见 ending_1 的说明）
 */
async function ending_input(arg, saved = true) {
  // arg / 1000（整数除法向零截断）
  const local = Math.trunc(arg / 1000);
  const can_start = saved && (era.get('exflag:9031') || 0) !== 3;
  for (;;) {
    if (local === 1) {
      era.printButton('前往标题画面', 1);
      era.printButton('读取存档', 2);
      era.printButton('退出游戏', 3);
      if (can_start) era.printButton('携魔玉直入功勋商店，开启二周目转生', 4);
    }
    const result = await era.input(); // 分档菜单的 INPUT
    let handled = true;
    if (local === 1) {
      // Normal End（百日未通关惩罚结算）：[1] 回标题开下周目 / [2] 读档 / [3] 退出
      if (result === 1) {
        if (era.print && era.print._s) {
          begin(STATE.TITLE);
        } else {
          era.quit();
        }
      } else if (result === 2) {
        await load_game(); // 读成功由 begin 转场；只有取消会返回
        continue;
      } else if (result === 3) {
        era.quit();
      } else if (result === 4) {
        if (!can_start) {
          handled = false;
          continue;
        }
        const started = await require('#/page/page-newgame-plus').start_second_run();
        if (started) {
          begin(STATE.SHOP);
          return;
        }
        begin(STATE.TITLE);
        return;
      } else {
        handled = false; // 无效输入，重问
      }
    } else if (local === 7) {
      // 菲娅线
      if (result === 1) {
        // 两个 SIF 各护一行 PRINTW
        if (era_exflag.route_35 === 3) {
          era.print('菲娅公主线start~');
          await era.waitAnyKey();
        }
        if (era_exflag.route_35 === 13) {
          era.print('菲娅魔女线start~');
          await era.waitAnyKey();
        }
        era_exflag.route_35 = era_exflag.route_35 + 100;
        era_exflag.first_run_deadline = era_exflag.first_run_deadline + 2;
      } else if (result === 2) {
        era.print('嘛……那祝你其他线好运咯');
        await era.waitAnyKey();
        era_exflag.route_35 = era_exflag.route_35 + 100;
      } else if (result === 3) {
        era.print('嗯，那就给你先存个档，明天再问吧');
        await era.waitAnyKey();
      } else {
        handled = false; // 无效输入，重问
      }
    } else if (local === 16) {
      // 双飞 end（未完成内容：两个选项都只写 2805）
      if (result === 1) {
        era.print('此处剧情尚未做好');
        await era.waitAnyKey();
        era_exflag.route_17 = era_exflag.route_17 + 100; // EX_FLAG:2805
      } else if (result === 2) {
        era.print('你跳过了本故事线');
        await era.waitAnyKey();
        era_exflag.route_17 = era_exflag.route_17 + 100;
      } else if (result === 3) {
        era.print('好的，明天见');
        await era.waitAnyKey();
      } else {
        handled = false; // 无效输入，重问
      }
    } else {
      // 未分档的线号（5/6/8-14 各角色线）：无活调用点，原 CASEELSE 整档已删
      // （#649）——落进来静默返回，不印文本、不写任何 flag 侧
    }
    if (handled) {
      return;
    }
  }
}

/**
 * inconseq_select：菲娅线「因果选择」
 * （点头/摇头、好吃/不好吃、喝不喝魔药）的后果文本。只有 arg == 7 一档有
 * 内容，其余静默。
 *
 * 调用点：菲娅线数据段 2 / 5 / 22（ere/data/ending-scripts.js）。
 * @param {number} arg 后果档（只认 7）
 * @returns {Promise<void>}
 */
async function inconseq_select(arg) {
  const result = await era.input(); // 读选择（点头/摇头…）
  if (arg !== 7) {
    return; // CASEELSE 空档
  }
  // %NAME:MASTER% 的承载（#5 决议：NAME/SAVESTR 同源，走 callname 的 -1 槽）
  const master = era.get('callname:0:-1') || era.get('callname:0:-2') || era.get('callname:0:0') || '你';
  const texts = {
    1: [
      '「哇～魔王大人最好了～那，菲娅先去房间里了哦～♪」',
      '菲娅蹦蹦跳跳的走掉了，看起来很开心的样子，',
      '看起来已经完全适应这里的生活了。',
    ],
    2: [
      '「啊唔唔……魔王大人今天很忙吗……这样啊……」',
      '「那，菲娅会乖乖的等着的哦……」',
      '看起来已经完全适应这里的生活了。',
    ],
    3: ['「……啊～那样的话太好了」', '菲娅看起来很开心的样子。'],
    4: [
      '「这，这样啊……虽然努力的练习过了……果然还是不行吗……」',
      '菲娅看起来很沮丧的样子。',
    ],
    5: [
      '药水并不多，只一小口就全部喝干净了，',
      '并没有觉得有什么不适，……总觉得身体热了起来，',
      '大概是搞成了媚药一类的东西吧，不过，也没什么不好的',
      `${master}就这样顺势的，把菲娅按倒在床上，扯开了衣服，露出了幼小的身体……`,
    ],
    6: [
      '「不，不要喝吗……？」',
      '「诶？即使不用这种东西，菲娅也是魔王大人的……怎，怎么这样……这种事……太犯规了啦……」',
      '听见话语的菲娅愣了一下，豆大的泪珠涌出了眼眶，顺着白皙的脸颊滑了下来，',
      `小小的身体扑在${master}的身上，大声的哭了起来，`,
      `${master}轻抚着菲娅的头，安慰着，`,
      '虽然有点不像自己的风格，不过偶尔这样也不坏呢……',
    ],
    7: [
      '打开瓶子以后，趁着菲娅不注意，统统的都让她喝了下去。',
      '「咕咳咳……？！魔，魔王大人……突然就这么粗暴的……」',
      '「呼啊啊……身体……怎么……好热呢……❤」',
      '看着皮肤泛着粉红色的菲娅，只是把她揽到怀里这样的动作，就使菲娅娇喘连连，',
      '大概是搞成了媚药一类的东西吧，只是普通的抚摸，就让内裤已经彻底湿透了，敏感度也增加了的样子，',
      `${master}就这样顺势的让菲娅趴在自己身上，扯开了衣服，露出了幼小的身体……`,
    ],
  };
  for (const line of texts[result] ?? []) {
    // 每条 PRINTFORMW：打印 + 读键
    era.print(line);
    await era.waitAnyKey();
  }
}

/**
 * end10_55：天神宫结局演出（嘉德救援战）。
 *
 * 窄路径不可达（EX_FLAG:101 天神宫侵攻度无写入点，#102 查明；判断条件
 * EX_FLAG:102 由口上 K902 置位——本演出也不置它，重复触发的抑制
 * 归剧情线，不动）。嘉德线进度 EX_FLAG:2810 += 5 照做。
 *
 * @returns {Promise<void>} 无显式返回
 */
async function end10_55() {
  // 演出（八行 PRINTFORMW，逐字保留）
  era.drawLine();
  const lines = [
    '当你突破层层包围、攻入天界宫广场时、首先看到的却是嘉德被六个人包围在其中的身影',
    '你大手一挥、大量魔物一拥而上、与广场中的天界十字军战到了一起。',
    '而你则突入了六个审判者的包围圈',
    '当你靠近了嘉德、你才发现、嘉德早已遍体鳞伤。身上不知道散布着多少伤口，丝丝鲜血早已染红了嘉德破碎的衣服、',
    '「呵……呵呵……本……本宫居然……居然被同胞刀剑相向……然……然后被魔王所救什么的……真……真是狼狈啊……」',
    '嘉德不停地喘息着。鲜血随着嘉德垂着的指尖滴落。',
    '而且则是轻哼一声、从腰间拔出魔剑指向周围仅剩的六个审判者',
    '战斗、一触即发。',
  ];
  for (const line of lines) {
    era.print(line);
    await era.waitAnyKey();
  }
  // EX_FLAG:2810 += 5（嘉德线的天神宫段进度）
  era_exflag.route_33 = era_exflag.route_33 + 5;
}

/**
 * 天神宫侵攻度满值：与 `page-invasion.js` 的 `add_region_progress` 封顶同值
 * （天神宫单独按 50000 封顶）。
 */
const SHRINE_FULL = 50000;

/** 嘉德（角色 33，K903）的称呼寄存器：爱慕（TALENT:85）才叫「魔王大人」，
 * 否则是 `kojo-k903-garde.js` 正文里的「你这下界物种」。判据与
 * `kojo-newplay-k903.js` 的 `addr` 同一处。 */
function gaude_address() {
  return (era.get('talent:33:85') || 0) === 1 ? '魔王大人' : '你这下界物种';
}

/** 角色是否在队（GETCHARA 的在场判定，#21 扁平化 = 列表包含） */
function in_party(cid) {
  return era.getAddedCharacters().includes(cid);
}

/**
 * heaven_rescue：天神宫救援战（天界终章 · 第 3 幕）。
 *
 * 侵攻度满 50000（FLAG:101 与 EX_FLAG:101 取大）后，首通演出只播一次。
 * 已通关再放走嘉德，仍须等次日 END10_54 演过才归队，不重播首通或降级终章。
 *
 * 调用点两处（都是「结算/日切之后」的位置，不会在调教回合里插播）：
 *   - `page-invasion.js` 的 `invasion_check()`：出兵结算尾，打完当回合就播；
 *   - `event-endcheck.js` 的 `run_endcheck()`：每日一次的兜底（存档被改、
 *     或进度经别的路径顶满时，最迟次日仍会播）。
 *
 * 演出 = 现有阶段 55 的八行（**委托 `end10_55()`，不复制正文**，单一真源）
 * + 新增的救援战下半（与本函数同票写入）。收尾把嘉德线推到 **560**
 * （原设计里 `endcheck_godness_sky_temple` 想跳到的段位）并置阶段旗 1。
 *
 * 为什么是 560 而不是 550：族 10 的 END 分派按 `线值 / 10` 取小节——
 * 550 会拼出 `END10_55`、把救援战八行**再播一遍**；560 拼出 `END10_56`，
 * 数据表里没有这一段（`whenMissing: 0` 静默落空），不会重播。
 *
 * @returns {Promise<number>} 1 = 本次首通或救回嘉德；0 = 没有新的结算
 */
async function heaven_rescue() {
  if (era_exflag.shrine_progress() < SHRINE_FULL) return 0;
  const prev_route_33 = era_exflag.route_33 || 0;
  const was_rampage_escaped = prev_route_33 >= 540 && prev_route_33 < 560;
  if (prev_route_33 === 540) return 0; // 已离队，仍要等次日的 54 幕
  const cleared = era_exflag.heaven_finale_stage >= 1;
  const has_33 = in_party(33);
  if (cleared && has_33) return 0;
  if (!has_33) {
    if (!was_rampage_escaped || !(await return_garde())) return 0;
    if (cleared) {
      era_exflag.route_33 = 560;
      return 1;
    }
  }

  const garde_fallen_in_castle =
    has_33 &&
    (era.get('cflag:33:1') || 0) !== 2 &&
    ((era.get('talent:33:85') || 0) === 1 || (era.get('talent:33:76') || 0) === 1) &&
    !was_rampage_escaped;

  if (garde_fallen_in_castle) {
    era.drawLine();
    const fallen_lines = [
      '当你的魔军踏破层层天门，彻底攻入天神宫中枢广场时，早已身心归属于你的次期主神嘉德正并肩立于你的王座之侧。',
      '负隅顽抗的六名天界审判者与十字军残部试图结阵反扑，却在嘉德凛冽的神威与你的魔剑锋芒联手碾压下瞬间土崩瓦解。',
      '「哼……冥顽不灵的旧日评议会，也敢在魔王大人与本宫面前妄谈天条？」',
      '嘉德展开羽翼居高临下地俯视着跪伏一地的天界神官，随后转过头向你露出一抹倾国倾城的温顺浅笑：',
      '「天神宫的残余抵抗势力已经彻底肃清了。从今往后，这至高神座与本宫的一切，都完完全全归属于您一人。」',
    ];
    for (const line of fallen_lines) {
      era.print(line);
      await era.waitAnyKey();
    }
  } else if (!was_rampage_escaped) {
    era.drawLine();
    const march_lines = [
      '当你率领魔军突破层层天门，攻入天界宫中央广场时，随军出征的嘉德正与你并肩立于阵前。',
      '你大手一挥，大量魔物一拥而上，与广场中的天界十字军战作一团。',
      '而六个全副武装的天界审判者则径直结阵迎上前，将枪刃对准了昔日的次期主神嘉德与你。',
      '「呵……本宫不过是随魔王重返天界宫一趟，评议会就急着派审判者来清理门户了吗？」',
      '嘉德冷笑一声展开洁白羽翼，与你一同踏入六个审判者的包围圈。',
      '你轻哼一声，从腰间拔出魔剑指向四周的审判者。',
      '战斗、一触即发。',
      '广场上的喊杀声，忽然矮了一截。',
      '六个审判者改了阵型，把你们两个一起圈在了中间。',
      '「……六个。」嘉德偏过头瞥了你一眼，「本宫自己，能对付四个。」',
      '「剩下两个，交给你。」她说得像在下令。',
      '你没有回话，只是把背靠上了她的背。',
      '嘉德的肩膀僵了一下，随即低低地笑出声：「——本宫可没让你靠过来。」',
      '审判者的剑落下来了。在你们两人的联手反击下，六名审判者接连溃败，最后一个审判者连人带剑被魔剑的剑压碾进了石砖。',
      '天界十字军手里的枪，一杆接一杆地垂了下去。神殿的评议员面色铁青地退回了神殿里，把门紧紧关上。',
      '那天之后，天界宫的门一直关着——他们不打了，也不认输，只是在等。',
    ];
    for (const line of march_lines) {
      era.print(line);
      await era.waitAnyKey();
    }
  } else {
    // 暴走离队线（540..559）：八行救援战上半（内含 EX_FLAG:2810 += 5）
    await end10_55();
    // —— 救援战下半（阶段 55 停在「战斗、一触即发」，从这里接上）——
    const lines = [
      '广场上的喊杀声，忽然矮了一截。',
      '六个审判者不再围着嘉德——他们改了阵型，把你们两个一起圈在了中间。',
      '「……六个。」嘉德的呼吸还没匀，「本宫自己，能对付四个。」',
      '「剩下两个，交给你。」她说得像在下令。',
      '你没有回话，只是把背靠上了她的背。',
      '嘉德的肩膀僵了一下，随即低低地笑出声：「——本宫可没让你靠过来。」',
      '「本宫还没狼狈到，要你挡在前面。」',
      '审判者的剑落下来了。第一剑、第二剑、第三剑。',
      '你替她挡下第四剑——剑锋从你的肋下穿过去，热得像烧红的铁。',
      '「……谁准你替本宫挨的。」嘉德的声音冷了半度。',
      '下一刻，她抢到你面前，替你接下了第五剑。',
      '「扯平了。」她背对着你说。',
      '「还有一剑。」',
      '最后一个审判者的剑在半空停住，然后连人带剑，被魔剑的剑压碾进了石砖。',
      '广场安静下来了。',
      '天界十字军手里的枪，一杆接一杆地垂了下去。',
      '神殿的门开了。',
      '「……真是，感人的一幕。」',
      '白色的帽兜、白色的神官服。站在门口的评议员，和当初在广场上拦她的，是同一件衣服。',
      '「可惜，嘉德。」他往前走了三步，「你从头到尾，都只是一件东西。」',
      '嘉德把魔剑从石砖里拔出来，笑着看他：「说下去。本宫今天心情不错。」',
      '评议员没有再说话。他只是退回了神殿里，把门带上。',
      '那天之后，天界宫的门一直关着——他们不打了，也不认输，只是在等。',
    ];
    for (const line of lines) {
      era.print(line);
      await era.waitAnyKey();
    }
  }
  // 阶段旗 + 天神宫征服阶段置 4；若嘉德正在走城内个人恋慕/淫乱线（1..499），保留其个人线进度不被 560 覆盖
  era_exflag.heaven_finale_stage = 1;
  if ((era_exflag.shrine_stage || 0) < 4) {
    era_exflag.shrine_stage = 4;
  }
  if (prev_route_33 === 0 || prev_route_33 >= 500) {
    era_exflag.route_33 = 560;
  } else {
    era_exflag.route_33 = prev_route_33;
  }
  return 1;
}

/**
 * ending_heaven_final：天界终章（大纲 A · 嘉德线；到期时由
 * `event-endcheck.js` 的 `run_endcheck` 调起，**优先于 ending_n**）。
 *
 * 前置：EX_FLAG:2817 == 1（救援战已演完，见 heaven_rescue）。五幕：
 *   1. 救援战之后的对峙 → 神殿的继承仪式启动；
 *   2. 评议会摊牌：「天界需要的不是最强的天神，是听话的天神」；
 *   3. 嘉德的选择——**甲：拒绝继承，砸碎仪式，跟魔王走**（操作者 2026-10-20
 *      拍板，不给玩家二选一按钮）；
 *   4. 天界交接：评议会倒台、十字军停战、最年轻的那个审判者接过冠冕；
 *   5. 终章收束：四界旗帜、按已收角色出现的同框、制作名单。
 *
 * [1] 结束本周目 / [2] 继续游戏。非硬核模式在选项前写 98 号档。
 * 2817 = 2 表示天界终章已播；普通或败亡结算另记继承资格。
 *
 * 角色口径（与大纲的一处订正，2026-10-20 落地时查明）：**角色 33 就是嘉德**
 * （`yml/Chara33.yml` 名前「嘉德」，K903 口上、嘉德线 EX_FLAG:2810 都是她），
 * 也就是 ending_5 里「被选为下一代主神的天使」。大纲把「嘉德」与「下任主神
 * （角色 33）」当成两个人写；落地按一个人写：她拒绝继位，天界由仪式里最
 * 年轻的那个审判者接冠冕（无名、不建角色卡）。
 *
 * @returns {Promise<number>} 1 = 本次播完；0 = 前置不满足或已播过
 */
async function ending_heaven_final() {
  // 已播过 / 未到时段（2801 未就绪等由调用方判，这里只守自己的阶段旗）
  if (era_exflag.heaven_finale_stage >= 2) {
    return 0;
  }
  if (era_exflag.heaven_finale_stage < 1) {
    return 0; // 救援战没演过，不跳幕
  }
  const addr = gaude_address();

  // —— 第 1 幕：对峙，神殿的仪式启动 ——
  era.drawLine();
  const act1 = [
    '评议会等了很久。',
    '这段时间里，你几乎把天界宫的广场当成了自己的前院。',
    '然后，他们终于动了。',
    '那天你走进神殿的时候，十二道光从地面浮起来，绕过广场，锁住嘉德的手腕、脚踝和翼根。',
    '「这是……『继承』的仪式？」嘉德低头看着那些光，「评议会什么时候学会这种东西了。」',
  ];
  for (const line of act1) {
    era.print(line);
    await era.waitAnyKey();
  }

  // —— 第 2 幕：评议会摊牌 ——
  era.drawLine();
  const act2 = [
    '「从上一个天神死掉的那天起。」评议员从光里走出来，「仪式不需要候选人愿意。」',
    '「它只需要候选人的魔力。」',
    '「抽干你，再灌进天界的『意志』里。你会成为很听话的天神。」',
    '「天界会有一位，永远不会再向魔王低头的天神。」',
    '光越收越紧。嘉德的翅膀在光里发抖，她一声都没有出。',
    '「你现在还觉得，」评议员看着她，「当初把你送给魔王，是评议会欠你的么？」',
  ];
  for (const line of act2) {
    era.print(line);
    await era.waitAnyKey();
  }

  // —— 第 3 幕：嘉德拒绝继承（甲）——
  era.drawLine();
  const act3 = [
    '你往前走了一步。',
    '嘉德没有回头，声音却先到了：「别过来。」',
    '「本宫还没狼狈到，要你替本宫蹚这趟浑水。」',
    '「……不过。」她笑了一下，笑得很难看，「本宫改主意了。」',
    '她抬手，把腰间的魔剑连鞘抽了出来，剑鞘直直砸进十二道光线的中心。',
    '光碎了。像被打碎的镜子，一片一片落下来。',
    '「本宫不当你们的天神。」',
    '嘉德站在碎光里，翼上的羽毛掉了一地，一字一句地说：',
    '「本宫当魔王的剑。」',
    '神殿里一片死寂。',
    '「你疯了。」评议员终于失了那副平稳，「你把自己，交给一个魔族。」',
    '「不是交。」嘉德把魔剑横过来，剑尖指着他，「是本宫自己挑的。」',
    '「当初你们把本宫送给他的时候，可没问过本宫一个字。现在本宫自己挑一次，你们不服，就再派十二个审判者来。」',
  ];
  for (const line of act3) {
    era.print(line);
    await era.waitAnyKey();
  }
  // 她被救之后照旧不坦率：把「归心」说成「使唤」
  era.print(
    `她转过身，把剑递到你面前，下巴抬得很高：「拿好了，${addr}。本宫可不是随便谁都能使的。」`,
  );
  await era.waitAnyKey();

  // —— 第 4 幕：天界交接 ——
  era.drawLine();
  const act4 = [
    '评议会倒台得比想象中快。',
    '没有人再举起枪。天界十字军把武器堆在广场中央，像堆一堆没用的铁。',
    '神殿深处，走出来一个很年轻的天使——白袍，头盔抱在怀里，是十二审判者里最年轻的那一个。',
    '「……天神之位，」她的声音在抖，「总得有人坐。」',
    '嘉德看了她很久。',
    '「那你坐。」嘉德说，「本宫当年，也是这个年纪被他们推上去的。」',
    '「记住一件事：别替他们决定谁是天神。」',
    '年轻的天使跪下去，双手接过那顶放了几百年的冠冕。',
    '天界的旗，从那天起换了人扶。',
  ];
  for (const line of act4) {
    era.print(line);
    await era.waitAnyKey();
  }

  // —— 第 5 幕：百日霸业收束 / 四界 / 名单 ——
  era.drawLine();
  const act5 = [
    '百日征伐，一朝功成。',
    '人间界的旗、精灵族的旗、龙族的旗、天界的旗，第一次并排挂在同一座城墙上。',
  ];
  // 四界 + 同框：按已收角色出现，没有就不出现（大纲第 5 幕的写法）
  if (in_party(35)) {
    act5.push(`人间界的公主${chara_callname(35)}站在最左边。`);
  }
  if (in_party(31)) {
    act5.push(`精灵族的圣女${chara_callname(31)}，把手按在那面旗的旗杆上。`);
  }
  if (in_party(32)) {
    act5.push(`龙族的公主${chara_callname(32)}懒得站，直接坐在城墙垛口上。`);
  }
  if (in_party(17)) {
    act5.push(`${chara_callname(17)}站在你右手边——她从一开始就在那里。`);
  }
  if (in_party(24)) {
    act5.push(`${chara_callname(24)}温柔地站在妹妹身侧，替你们拂去披风上的微尘。`);
  }
  const knights_in_party = [20, 21, 22, 23].filter((k) => in_party(k));
  if (knights_in_party.length > 0) {
    act5.push(
      `昔日镇守四门的圣灵骑士（${knights_in_party.map((k) => chara_callname(k)).join('、')}），如今已换上魔城亲卫的纹章按剑侍立。`,
    );
  }
  if (in_party(34)) {
    act5.push(`${chara_callname(34)}静静立在王座高台的影子里，红瞳里只映着你一个人的身影。`);
  }
  if (in_party(37)) {
    act5.push(`${chara_callname(37)}捧着写满百日霸业功勋的《魔王调教典》，桃心尾巴自豪地高高翘起。`);
  }
  const boss_cids_in_party = (era.getAddedCharacters ? era.getAddedCharacters() : []).filter(
    (c) => c > 0 && c < 200 && in_party(c) && (era.get(`cflag:${c}:9387`) || 0) >= 1,
  );
  if (boss_cids_in_party.length > 0) {
    act5.push(
      `来自异界十阶位面的昔日霸主（${boss_cids_in_party.map((c) => chara_callname(c)).join('、')}），也纷纷在城楼两侧向唯一的万界之王俯首致意。`,
    );
  }
  const daughters_in_party = (era.getAddedCharacters ? era.getAddedCharacters() : []).filter(
    (c) => c > 0 && in_party(c) && (era.get(`ex_talent:${c}:2`) || 0) > 0,
  );
  if (daughters_in_party.length > 0) {
    act5.push(
      `流淌着真祖与群星血脉的魔裔王女（${daughters_in_party.slice(0, 4).map((c) => chara_callname(c)).join('、')}${daughters_in_party.length > 4 ? '等' : ''}）欢笑着仰望城头，延续千年的魔界王朝自此薪火相传。`,
    );
  }
  act5.push(
    '嘉德站在你左手边，翼收着，剑挂在腰上，一副随时准备再打一场的样子。',
    '魔王没有成为天界的神。',
    '天界只是又多了一个，不敢再派勇者下来的理由。',
    '「本宫的天神之位，本宫自己辞了。」',
    '嘉德侧过头看你，嘴角挑起来：「本宫现在的位置，比天神好玩得多。」',
  );
  for (const line of act5) {
    era.print(line);
    await era.waitAnyKey();
  }

  // 制作名单（本工程无既有 staff 表，按大纲「5-8 行」自写）
  era.drawLine();
  era.setAlign('center');
  const staff = [
    '—— 天界终章 / 终 ——',
    '原案 / 魔王',
    '移植 / 魔王 Redux 魔改工程',
    '引擎 / EraElectron',
    '口上 / K903 嘉德',
    '感谢你玩到这里。',
  ];
  for (const line of staff) {
    era.print(line);
    await era.waitAnyKey();
  }
  era.setAlign('left');
  era.drawLine();

  // 通关标记与终局实绩先落（修复选 [1] 结束游戏 era.quit() 抛异常跳过 ach:codex_end 导致漏发第27枚魔玉的缺陷）
  era_exflag.first_run_deadline = 99; // EX_FLAG:2801：一周目完成
  era_exflag.heaven_finale_stage = 2; // EX_FLAG:2817：终章已播
  mark_ending('heaven');
  call_handler('ach:codex_end', 'normal');
  call_handler('ach:codex_end', 'heaven_final');
  try {
    const notice = await require('#/system/achievement-bus').reconcile_legacy_jade({ finale: true });
    era.print(notice);
  } catch (err) {
    log_caught_error('event/event-ending:heaven_jade', err);
    era.print('【天界终章】魔玉结算保存失败，未确认入账。请检查存档目录，保留本局存档以便重新结算。');
  }
  // 通关档（98 号槽；99 是每日自动存档，不碰；硬核模式按规则不写入 98 号二周目继承档）
  const is_hardcore = (era.get('exflag:9031') || 0) === 3;
  if (is_hardcore) {
    era.print('硬核模式已通关！（按硬核规则不写入 98 号二周目继承档。）');
  } else {
    await era.saveData(CLEAR_SLOT, CLEAR_COMMENT_PREFIX);
    era.print('通关档已保存至 98 号存档。');
  }
  await era.waitAnyKey();

  // 结尾选项：按钮必须打在上一次等键之后（引擎规则，见 ending_n 的注释）
  era.printButton('结束本周目', 1);
  era.printButton('继续游戏', 2);
  for (;;) {
    const result = await era.input();
    if (result === 1) {
      if (era.print && era.print._s) {
        begin(STATE.TITLE);
      } else {
        era.quit();
      }
    }
    if (result === 2) {
      era.print('魔王的传说，还将继续……');
      await era.waitAnyKey();
      return 1;
    }
    // 无效输入：重问（按钮仍在屏上，不重画）
  }
}

/**
 * 补领已征服界域因周回继承未随行而缺失的专属角色（B1）。
 * @param {number} realm_idx 0=人间界(35菲娅) / 1=精灵(31琼) / 2=龙脉(32普林希斯) / 3=天界(33嘉德)
 * @param {(n: number) => number} [rand]
 * @returns {Promise<boolean>} true=已完成领取流程（或角色已在队），false=无效界域
 */
async function claim_realm_conquest_gift(realm_idx, rand) {
  if (realm_idx === 0) {
    if (!in_party(35)) {
      era.addCharacter(35);
      await add_chara_ex(35);
      apply_preset_stats(35);
      await char_init(35);
      era.print('*已重新传召人间界皇族公主菲娅入城*');
      await era.waitAnyKey();
    }
    return true;
  }
  if (realm_idx === 1) {
    await char_gift(1, rand);
    return true;
  }
  if (realm_idx === 2) {
    await char_gift(5, rand);
    return true;
  }
  if (realm_idx === 3) {
    await char_gift(6, rand);
    if (in_party(33) && (era_exflag.route_33 || 0) < 501) {
      era_exflag.route_33 = 501;
    }
    return true;
  }
  return false;
}

module.exports = {
  char_gift,
  claim_realm_conquest_gift,
  end10_55,
  ending_1: (...args) => with_music('ending', async (...a) => { const r = await ending_1(...a); call_handler('ach:codex_end', 'realm_human'); return r; }),
  ending_2: (...args) => with_music('defeat', () => { try { emit_story_scene_ui('结局 / 魔王败亡'); } catch (_) {} return ending_2(...args); }),
  ending_3: (...args) => with_music('ending', async (...a) => { try { emit_story_scene_ui('结局 / 精灵界征服'); } catch (_) {} const r = await ending_3(...a); call_handler('ach:codex_end', 'realm_elf'); return r; }),
  ending_4: (...args) => with_music('ending', async (...a) => { try { emit_story_scene_ui('结局 / 龙之山征服'); } catch (_) {} const r = await ending_4(...a); call_handler('ach:codex_end', 'realm_dragon'); return r; }),
  ending_5: (...args) => with_music('ending', async (...a) => { try { emit_story_scene_ui('结局 / 天界征服'); } catch (_) {} const r = await ending_5(...a); call_handler('ach:codex_end', 'realm_heaven'); return r; }),
  ending_heaven_final: (...args) =>
    with_music('ending', async (...a) => { try { emit_story_scene_ui('终章 / 王座加冕'); } catch (_) {} const r = await ending_heaven_final(...a); call_handler('ach:codex_end', 'heaven_final'); return r; }),
  ending_input,
  ending_n: (...args) => with_music('ending', async (...a) => { try { emit_story_scene_ui('结局 / 百日的魔王'); } catch (_) {} const r = await ending_n(...a); call_handler('ach:codex_end', 'normal'); return r; }),
  heaven_rescue: (...args) => with_music('battle', () => heaven_rescue(...args)),
  inconseq_select,
};

require('#/system/event-bus-lite').register_handler('ending:ending_2', module.exports.ending_2);
