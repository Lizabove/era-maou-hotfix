/**
 * @file 新游戏初始化事件 EVENTFIRST 的处理器（issue #22，真身）。
 *
 * 实现策略（工单 #22 的判断条件：不做它，主菜单还能不能正确显示？）：
 *   - 直线赋值逐项落表。flag/cflag/item 是引擎内嵌表（app.asar 的 data
 *     初始化：abl/base/cflag/cstr/equip/exp/flag/item/juel/love/mark/
 *     maxbase/relation/source/talent），未声明下标写入即落、可回读——
 *     #13 的「静默建变量」在写入侧是可用的通道，读侧仍须缺省处理；
 *   - 落不进去的不装样子写（表未声明，写了即静默 no-op），注释说明去向：
 *     [ARCHIVED] 丽塔/卡拉原版废案已封存（FLAG:26/27 已随 #138
 *     数组化实现，EX_FLAG 已随 #113 落表并接入，BOUGHT 已随 #395 落表并
 *     接入；PBAND 已随 #552 结清——读取处直接用常量 4，不落表）；
 *   - 约二十处附属初始化大部分不实现：可达路径上的各打一行占位（含源
 *     函数名，可检索可断言），不可达分支体内的调用不打印；
 *   - 被开局设置钉在默认值的分支体：村娘分支（FLAG:501）
 *     已随 #50 实现（addCharacter 17、CFLAG 一组、搬运/拖拽二选一、囚禁播报
 *     与自己的 SHOP 转场出口，全部按角色 ID 寻址；FLAG:501 由
 *     first-setting.js 的初期奴隶一问产生）；[ARCHIVED] 丽塔/卡拉原版废案已封存。
 *
 * 出口：begin(STATE.SHOP)。主菜单渲染归 #23，主循环进入 SHOP 时
 * 的检查报错（报出状态）即这张工单的到站标记。
 */

const era = require('#/era-electron');
// 【功勋商店 2026-10-24】买断件在一周目新档同样生效（eraAV 式）
const { merit_apply_passives, stamp_merit_talents } = require('#/system/merit-rules');
const { on } = require('#/system/event/registry');
const { begin, STATE } = require('#/system/flow/begin-signal');
// 【0.5.0 需求 6】引导主线：开场剧情一收就播第一段（不给玩家「先乱点」的机会）
const { safe_tick: guide_tick } = require('#/system/guide-main');
const { first_setting } = require('#/event/first-setting');
const { add_chara_ex, ex_talentname_init } = require('#/chara/chara-ex');
const { chara_name_init } = require('#/chara/chara-name-list');
const { chara_name_define } = require('#/chara/chara-name'); // #565 起接入
const { char_body_generate_wapped } = require('#/chara/chara-body'); // #385 起真身
const { rand_chara_make } = require('#/chara/chara-make'); // #565 起接入
const { char_make_inport } = require('#/chara/char-make'); // 转发层（#494 同款注入）
const { init_portcflag } = require('#/chara/chara-portcflag');
const { game } = require('#/facade/game');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const era_global = require('#/era-utils/era-global');
// 【2026-10-21 封存 2D 地城模式】原三处 require 随模式封存撤除——地图生成
// 不再发生，DA/DB/DC 三张表也不会被建/写（模块 ere/dungeon/labo.js 与
// labo-map.js 原样保留，只是无人 require）：
//   const { geo_test, db_set } = require('#/dungeon/labo'); // 2D 模式分支（#181 H12）
//   const { set_vil } = require('#/dungeon/labo-map');

// 注册在模块顶层（往注册表塞函数，不碰 era.*——引擎允许；era.* 只在处理器
// 函数体内调用，#6 的两条硬规则之二）。普通档：源 EVENTFIRST 的其他
// 定义随各自所属票接入。
/**
 * 露露姆初登场（2026-10-25）：牢房播报 / 开场叙述之后、引导第一段之前，
 * 用四句叙述交代「她是怎么来的」——她本来守在楼上的王座间，听见地牢这边
 * 有动静才一路跑下来。两条开局分支共用，措辞不点名玛奥，随机勇者分支
 * 同样成立。逐句按键，与文件里其余叙述同款。
 */
async function lulum_entrance() {
  era.print('（石廊那头，忽然响起一串小跑的脚步声。）');
  await era.waitAnyKey();
  era.print('（声音一路滚下台阶，越来越近，在牢门外停住了。）');
  await era.waitAnyKey();
  era.print('门被推开一条缝，银发的魅魔探进半个脑袋，怀里抱着一本厚得吓人的书。');
  await era.waitAnyKey();
  era.print('她把书往怀里紧了紧，小声说：「这是露露姆自己写的《魔王调教典》，为了帮助刚醒来的您，您该知道的事都在里面……」');
  await era.waitAnyKey();
  era.print('她看清是你，脸上的喜色已经藏不住了。');
  await era.waitAnyKey();
}

on('EVENTFIRST', async () => {
  require('#/system/lulum-advice').reset_sticky();
  // 自建（#136 返工，非源 EVENTFIRST 的行）：存读档指针的初值
  // -1（flag:10018-10028，已登记 yml/Flag.yml 保留区）。登记后引擎
  // resetData/fillData 会为已声明序号赋 0——0 是有效槽号（0 号槽会被误
  // 高亮），初值只能靠显式写（完整论证见 era-flag.js 手写区）。旧引擎的
  // 对应：LASTSAVE_NO 的装载期初值 -1（#DIM ... = -1）与 LASTLOAD_NO 的
  // 装载期初值 -1（旧引擎在 RESETDATA/返回标题时恢复）
  // ——ere 无这两个钩子，等价落点＝新档初始化。
  for (let i = 10018; i <= 10028; i += 1) {
    era.set(`flag:${i}`, -1);
  }

  // HAIRCOLOR/CHARACTER = -1：#DIM 函数局部，写后全函数无读者，不移植。
  //
  // FLAG:26/27 = 种族年龄表。旧引擎里是 base-1000 打包整数：
  //   FLAG:26 = 232015325431115011（18 位 = 种族槽 0-5，低位是槽 0，
  //   取槽段 RACE_CLA = FLAG:26 / POWER(1000, RACE_ID) % 1000），
  //   FLAG:27 = 001001（种族槽 6-7，接 RACE_ID >= 6）。
  // 232015325431115011 ≈ 2.32e17 超出 Number.MAX_SAFE_INTEGER（≈9.01e15）约
  // 26 倍，照打包写法必失精度；BigInt 出局（JSON.stringify 遇 BigInt 抛 TypeError，
  // 存档当场写不出去）。#105 决议四：拆数组承载——按槽号索引，每个元素即
  // 该种族的 RACE_CLA（三位：百位年龄倍率档 / 十位数量级 / 个位倍数）。
  // 有意不按打包写法承载，按数组承载；消费者（身体生成
  // 与种族配置编辑器）按槽号直接取数组元素。写入走 game.chara 门面
  // （域边界由 domain-check 守，裸寻址会被拦）。
  // FLAGNAME:26 = 种族年龄表（槽 0-5，低位在前）
  // FLAGNAME:27 = 种族年龄表续（槽 6-7）
  game.chara.种族年龄设定_0 = [11, 115, 431, 325, 15, 232];
  game.chara.种族年龄设定_1 = [1, 1];

  // FLAG:558 = 2 —— 狂王初期性别：扶她（自 500 迁出避让悬赏卡位一）
  era.set('flag:558', 2);

  // CALL FIRST_SETTING —— 交互式开局设置（[ARCHIVED] 丽塔/卡拉原版废案已封存，
  // 见 first-setting.js 文件头）。开局问答按玩家选择改写狂王性别等配置，下面置的 2 只是问答前暂定值。
  await first_setting();

  // REPEAT 14：FLAG:60..73 = -1（男性冒险者用着素质展示位等）
  for (let i = 60; i < 60 + 14; i += 1) {
    era.set(`flag:${i}`, -1);
  }

  // TARGET = -1（包装层：flag:10005）。:27 BOUGHT = -1（#395 起落表：
  // flag:10029，见 yml/Flag.yml「购入品指针」——BOUGHT 是无声明即写不进任何
  // 表的 builtin 标量，新档不显式初始化会读回 fillData 补的 0（误判为「正在
  // 购物道具 0 号」），必须与 TARGET 同处显式置 -1）。
  era_flag.target = -1;
  era_flag.bought = -1;

  // FLAG:5 = 17179934199 —— 战斗日志显示设置（位打包）
  //
  // 【本移植调整 2026-10-22】原版开局值 17179934119。按操作者要求，新档
  // 默认把下面两位打开（其余位逐位与原版一致）：
  //   位 4（+16）= 怪物迎击 —— **置 1 = 关闭**（设定页 [4] 的文案是
  //       `getbit(v5,4) ? '关闭' : '开启'`，反着读；消费点 dungeon-battle.js /
  //       dungeon-battle2.js 的 `& 16`、page-dungeon-info2.js:662）
  //   位 6（+64）= 自动补充陷阱 —— 置 1 = ON（设定页 [6] 的
  //       `getbit(v5,6) ? 'ON' : 'OFF'`；消费点 dungeon-trap.js:350）
  // 17179934119 + 16 + 64 = 17179934199。
  era.set('flag:5', 17179934199);

  // DAY:1 = 1 —— 月份（包装层：flag:10001）。天数/日不初始化，
  // 留 0，勿补成 1 月 1 日（era-flag.js 手写区有注）。
  era_flag.month = 1;

  // ITEMSALES:53 = 1 —— 53 号道具开局上架。Item 表已随 #38 实现，
  // item* 寻址在静态表缺席时的直接崩溃（app.asar 的 set：`a.startsWith("item")`
  // 分支无检查，直接 `this.staticData.item.name[u]`，PR #34 实机撞见）已随
  // 表消除——引擎行为本身不变（写未声明的 item 变量仍会崩），变的是本表
  // 在场。test/variable-yml.test.js 有「表缺席即抛 reading 'name'」的
  // 回归锁。顺序上，进商店轮时 EVENTSHOP 的清零循环会把本位
  // 一并清 0，在售位由商店侧重新点亮——两层写入都保留。
  era.set('itemsales:53', 1);

  // 【2026-10-22 操作者口径 A】新档给魔王**技巧 Lv1**。
  //   理由：AM 侧初始角色自带技巧，本作魔王侧技巧只能靠商店【技巧等级】
  //   （5000/级，且上限被 `flag:30 + 1` 卡住 ⇒ 新档最多 Lv2）——
  //   「绳子要技巧」这类门在前期等于没有入手途径。给 1 点打底，
  //   后续成长走 C 方案（`system/train/train-loop.js` 的调教者经验折算）。
  //   ⚠ 调试块 `--dsh-test-grant` 里那句 `abl:0:12 = 3` 保留（覆盖本行，测试用）。
  if ((era.get('abl:0:12') || 0) < 1) {
    era.set('abl:0:12', 1);
  }

  // A=200; REPEAT 8：FLAG:200..207 = 1
  for (let i = 200; i < 200 + 8; i += 1) {
    era.set(`flag:${i}`, 1);
  }

  // PBAND = 4 —— 假阳具的道具号。PBAND 是旧引擎内建非角色变量，
  // ere 侧没有它的存储，也无需播种：读取处直接用常量 4
  // （`era.get('item:4')`，ere/kojo 八个口上文件共 25 处）（#552）。

  // FLAG:35 = 1 —— 濒死时自动结束调教：开
  // 【本移植调整 2026-10-22】原版开局置 0（关）。操作者要求新档默认开。
  // 语义（event-aftertrain.js:132 / event-comend.js）：真值时目标体力掉到
  // 濒死即把体力钳回 1 并按「存活」收场，不进入死亡删除分支。
  era.set('flag:35', 1);
  // FLAG:37 = 1 —— 着衣系统：开（主菜单读它）
  era.set('flag:37', 1);

  // INVERTBIT FLAG:8, 0/1/2 —— 原版新档翻三位 = 0b111（位 2 = 角色间恋爱/勇者的
  // 恋爱发展）。【2026-10-25 操作者拍板】**位 2 默认关**（0b011 = 3）：
  //   开局默认许可会让据点的待机角色在换日时互相撮合（dungeon-lovers 的
  //   `dungeon_town_lover_chara_enter`，玛奥×露露姆「开始交往」就是这么来的），
  //   操作者明确不接受「我的女人在牛我的女人」。想要的玩家可在设定 [24]
  //   「勇者的恋爱发展」里自己改回「许可」。
  era.set('flag:8', 3);

  // 冒險者性別 = -1 —— GLOBAL SAVEDATA（魔改使用的全局变量声明），#547 起落
  // global:3（era_global.adventurer_gender）：每次开局无条件重置 -1（跨档
  // 共享，用户经设置页 [27] 改的档位维持到下一次新游戏）；此处无
  // SAVEGLOBAL，持久化交给引擎的自动 saveGlobal 时机，不显式代劳。
  era_global.adventurer_gender = 0; // 默认「只有女性」，设置页 [27] 保留六档随时可切
  // MONEY = 15000 —— 开局持有金（包装层：flag:10004）
  //
  // 【本移植调整】原版是 10000。本项目追加了尿道系（10 条指令 + 3 件道具）
  // 与整套新 play，开局要买的东西变多；10000 在买完尿道三件（4500）后
  // 只剩 5500，够不上魔王自家玩具的量级（单件中位约 2000）。
  // 故把开局持有金上调到 15000。
  //
  // **只动这一处**：`8766` 那个开局容差常数、以及所有既有存档都不受影响
  // —— 见下面 `legit_money` 的说明（它是「开局持有金 − 容差」，跟着走即可）。
  // 【0.5.0 拍板 G】开局资金 15000 → **0**：这 15000 拆成引导主线的十段奖励
  // （`system/guide-main.js` 的 REWARDS，合计正好 15000），玩家按教学进度领回。
  // `legit_money` 仍留 6234：6234 + 8766 = 15000，发完十段后资金不变量自动对齐；
  // 发不齐时 money 只会**少于**应有值，不会触发任何「钱多得不正常」的判定。
  era_flag.money = 0;

  // EX_FLAG:4444 = 6234（金钱增减镜像，moneysys）。**#401 起播种**：
  // 原先的消费者是回合结算的 debug_check——它按
  // `MONEY == EX_FLAG:4444 + 8766`（6234 + 8766 = 15000 = 上面的开局持有金）
  // 判定「钱被改过」，不成立就炸掉宝库并把资金清零。**【2026-10-22】该判定
  // 与整个 debug_check 已封存删除**，现在 `legit_money` 只由结局追加数据读；
  // 不变量的维护照旧（各消费点成对扣减），否则结局侧会判「钱多得不正常」。
  //
  // 注意这个数**不是随手填的哨兵**：原版 `10000 - 8766 = 1234`，
  // 即「开局持有金 − 开局容差」。开局持有金一改，它必须同步跟着改，
  // 否则第一次回合结算就会判定资金异常（炸宝库 + 清零）。
  // 容差 8766 本身不动 —— 它定义在 page-item-shop.js 的 `LEGIT_MONEY_BASE`，
  // 改它会让既有存档的不变量一并失效。
  era_exflag.legit_money = 6234;

  // 【v1.2.0 三档难度选择】写入 exflag:9031（1=沙盒 / 2=标准 / 3=硬核）
  // 兼容无头测试与调试启动参数：无交互输入或带测试参数时默认 2（标准模式），不破坏既有开局不变量
  const _argv_first = process.argv || [];
  const _auto_standard =
    _argv_first.includes('--dsh-test-grant') ||
    _argv_first.some((a) => a.startsWith('--dsh-test-fia'));
  let game_mode = 2;
  if (!_auto_standard) {
    for (;;) {
      era.drawLine();
      era.print('请选择本局游戏难度模式：');
      era.printButton(
        '沙盒模式（开局 1,000,000G，无 100 天期限限制，自由体验全系统）',
        1,
      );
      era.printButton(
        '标准模式（维持标准开局资金与百日 200 动结算规则）',
        2,
      );
      era.printButton(
        '硬核模式（亲征战败被封印或勇者突破第 9 层王座厅即 Game Over，固定 100 天且禁止继承/功勋转生）',
        3,
      );
      era.drawLine();
      const mode_input = await era.input();
      if (mode_input === undefined || mode_input === null || mode_input === '') {
        game_mode = 2;
        break;
      }
      if (mode_input === 1 || mode_input === 2 || mode_input === 3) {
        game_mode = mode_input;
        break;
      }
    }
  }
  era.set('exflag:9031', game_mode);
  if (game_mode === 1) {
    era_flag.money = 1000000;
    era_exflag.legit_money = 1000000 - 8766;
    era.print('已选择【沙盒模式】：开局所持金 1,000,000G，已解除 100 天通关期限限制。');
  } else if (game_mode === 3) {
    era.print('已选择【硬核模式】：魔王亲征战败被封印即 Game Over，勇者突破第 9 层王座厅即 Game Over，固定 100 天且禁止继承与功勋转生。');
  } else {
    era.print('已选择【标准模式】：遵循标准开局资金与百日 200 动规则。');
  }
  era.drawLine();

  // ⚠⚠⚠ 测试专用入口 —— **默认关闭**，验完即删 ⚠⚠⚠
  //
  // 启动参数带 `--dsh-test-grant` 时，给新档塞上「拍 UI 验证截图」所需的资源。
  // 存在的唯一目的：让 `_codex_audit/ui-hud/shot-restraint.cjs` 能在
  // **不玩游戏**的前提下走到「绳子」的两级菜单 —— `able44` 要求
  // `abl(era_flag.player, 12) > 2`（魔王的技巧），而正常新档是 Lv0，
  // 而移植侧**没有调试面板**（`chara-custom.js:4` 明说「调试面板不移植」），
  // 习得点数又只从地下城战斗经验来（`dungeon-battle.js:1428` 的 `exp:0:80`）。
  //
  // **不带这个参数时整段不执行**，正式游玩零影响。
  // 移除方式：删掉本 `if` 块即可（无其他引用）。
  if ((process.argv || []).includes('--dsh-test-grant')) {
    era.set('item:14', 1); // 绳子
    era.set('item:6', 1); // 水晶球
    era.set('item:23', 1); // 拘束衣
    era.set('item:13', 1); // 地垫
    // 钱**必须与 legit_money 同步**：回合结算按
    // `MONEY == EX_FLAG:4444 + 8766` 判「钱被改过」，不成立就炸宝库并清零。
    era_flag.money = 20000;
    era_exflag.legit_money = 20000 - 8766; // = 11234
    era.set('abl:0:12', 3); // 魔王的技巧（`able44` 的门槛是 > 2）
    era.set('abl:0:20', 3); // 抖S气质，便于试台架系
    // 口上加厚层的**分档验证**用：给玛奥挂「爱慕」(85)，让她走 tier 5 池。
    // ⚠ 玛奥的角色号是 **17**（`yml/Chara17.yml`；`event-endcheck.js:64`
    // 也明写「玛奥（角色号 17）」）—— 不是 5，5 是**性格**编号（K5）。
    // 配 `_codex_audit/ui-hud/verify-tier.cjs` 的不带开关新档对比。
    era.set('talent:17:85', 1);
    era.print('[测试入口 --dsh-test-grant] 绳子/水晶球/拘束衣/地垫 + 金 20000 + 技巧 Lv3 + 玛奥(17)爱慕');
  }

  // ⚠⚠⚠ 测试专用入口（二）—— **默认关闭**，验完即删 ⚠⚠⚠
  //
  // 启动参数带 `--dsh-test-fia[=档]` 时，把**菲娅（yml/Chara35.yml，角色号 35）**
  // 加进新档并置为调教目标，供 `_codex_audit/ui-hud/verify-fia.cjs` 真机核对
  // **口上加厚层的文本**（mock 探针看得见「发出了什么」，看不见渲染/排版）。
  //
  // 为什么需要这条：菲娅的性格素质 **179**（→ 口上编号 119 → handler 19，见
  // `kojo-system.js` 的 `get_kojo_num`）是 `chara/chara-stats.js` 在**运行时**
  // 按经历/家族算出来的（`chara_id_output`），**不在 yml 预设里**；而开局只有
  // 玛奥（17）。挂上 179 就等于接上了菲娅这条口上线。
  //
  // 档位 = 加厚层六档（见 `kojo/kojo-k19-thicken.js` 文件头）：
  //   `--dsh-test-fia=2/3/4/5/6/7`，缺省 5（爱慕 → 会叫「主人」）。
  const fiaArg = (process.argv || []).find((a) => a.startsWith('--dsh-test-fia'));
  if (fiaArg) {
    const cid = 35; // 菲娅
    // `--dsh-test-fia=5` / `=2` / `=5,dog`（`dog` = 顺带开 `tequip:89` 兽奸态）
    const parts = String(fiaArg.split('=')[1] || '5').split(',');
    const tier = Number(parts[0] || 5);
    const withDog = parts.includes('dog');
    era.addCharacter(cid);
    await add_chara_ex(cid);
    init_portcflag(cid);
    era.set(`cflag:${cid}:420`, 1);
    era.set(`cflag:${cid}:9`, 1);
    era.set(`cflag:${cid}:1`, 0);
    era.set(`cflag:${cid}:11`, 15);
    era.set(`cflag:${cid}:12`, 15);
    era.set(`cflag:${cid}:13`, 15);
    era.set(`cflag:${cid}:14`, 15);
    era.set(`cflag:${cid}:16`, -1);
    era.set(`cflag:${cid}:450`, 31);
    char_body_generate_wapped(cid);
    // 性格素质 179 = 菲娅 → get_kojo_num(cid) = 179 - 60 = 119 → handler 19
    era.set(`talent:${cid}:179`, 1);
    // 六档判据（`kojo-text.js` 的 pick_tier）
    if (tier >= 6) era.set(`talent:${cid}:76`, 1);
    if (tier === 5 || tier >= 6) era.set(`talent:${cid}:85`, 1);
    if (tier >= 4) era.set(`mark:${cid}:2`, 3);
    else if (tier === 3) era.set(`mark:${cid}:2`, 1);
    // 置为调教目标（等价于主菜单 [496] 选人）
    era_flag.target = cid;
    era.set('flag:1', cid);
    // 可选：开兽奸态（`tequip:89`）—— 用于真机核对加厚层 `DOG`（原版此路整段静默）
    // ⚠ 可选参数 `dog`（开兽奸态）**实测不足以触发 `DOG` 层**：引擎在进调教时
    // 会把 TEQUIP 重置，`tequip:35:89` 活不到 `kojo_message_com_19` 的检查点
    // （实测：设了之后点「爱抚」，走的是原版 `selectcom == 0` 分支，不是 `DOG/0`）。
    // 参数保留只为复现这条结论；真要真机跑 `DOG`，得走游戏内的
    // 「使役魔兽PLAY / 兽奸PLAY」（需先有从属怪物 `cflag:{cid}:570`）。
    if (withDog) era.set(`tequip:${cid}:89`, 1);
    era.print(
      `[测试入口 --dsh-test-fia] 已追加菲娅(${cid}) 并置为调教目标，档=${tier}` +
        (withDog ? '（dog 参数：实测不足以触发 DOG 层，见代码注释）' : ''),
    );
  }

  // CFLAG:0:451 = 21（魔王相当于人类年龄）、EX_FLAG:99 = 70
  // （初始威望）——威望播种自 #117 起接入（包装层写入；侵略线窄路径的
  // 前置，威望 0 会让首次魔力出兵落进「岌岌可危」档直接失败）；CFLAG 照落：
  era.set('cflag:0:451', 21);
  era_exflag.prestige = 70;

  // 【2026-10-21 封存 2D 地城模式】原「IF FLAG:502 == 1 → GEO_TEST /
  // SET_VIL / DB 50×50 清零」（SYSTEM.ERB:64-73）整支撤除：开局不再有
  // 模式一问，FLAG:502 无写入路径（恒 0），旧存档即使残留 1 也不再生成
  // 地图。原文照录留档：
  //   if ((era.get('flag:502') || 0) === 1) {
  //     geo_test();                 // CALL GEO_TEST
  //     set_vil();                  // CALL SET_VIL
  //     for (let y = 0; y < 50; y += 1) {
  //       for (let x = 0; x < 50; x += 1) {
  //         db_set(y, x, 0);        // DB 50×50 清零
  //       }
  //     }
  //   }

  // chara_name_init —— 角色名初始化（#388）
  chara_name_init();
  // ex_talentname_init —— 非存档的 EX 素质名表。
  ex_talentname_init();

  // 开场叙事：居中七行（含一个两空格空行）→ 左对齐 → 等待 →
  // 分隔线。ere 的 print 自成一行，换行直接映射。
  era.setAlign('center');
  era.print('很久很久以前，某代魔王得到了不死之力，');
  era.print('虽然渐渐得到了足以掌握世界的力量，');
  const maou_pronoun = (era.get('talent:0:122') || 0) !== 0 ? '他' : '她';
  era.print(`但作为代价${maou_pronoun}受到了一定会被女性打倒的诅咒。`);
  era.print('后来却败给了传说中的女勇者，被封印起来了。');
  era.println(); // 空行（两空格）
  era.print('经过漫长的岁月，如今！封印被打破了！');
  era.print('今天，又有纯洁无垢的勇者敲响了地下城的大门……');
  era.setAlign('left');
  await era.waitAnyKey(); // WAIT
  era.drawLine(); // 分隔线

  // FLAG:509 == 1 —— 村娘分支（#50 实现；2026-10-24 拍板 1A 自 501 挪出，
  // 原槽与悬赏告示卡位二双占）。序号陷阱：此时已
  // 加入列表为 [0, 17]，分支内写的「1」全部是已加入序号 1（= 角色 ID
  // 17），ere 侧一律按角色 ID 寻址（CONTEXT.md 末节）；直接写数字 1 会写到
  // 角色 ID 1 头上，有「序号≠ID」场景的测试固定住。
  if ((era.get('flag:509') || 0) === 1) {
    // 五行叙述（各带读键）
    era.print('首先，要奖励一下唤醒了我沉睡的愚蠢女人啊……');
    await era.waitAnyKey();
    era.print('魔王俯视着被吸取了能量用于破坏封印的村女，');
    await era.waitAnyKey();
    era.print('………');
    await era.waitAnyKey();
    era.print('……');
    await era.waitAnyKey();
    era.print('…');
    await era.waitAnyKey();

    // addCharacter 17 —— 预设 yml/Chara17.yml（名字玛奥，不是「村娘」
    // ——后者只是叙述用词）。引擎检查：无预设整段短路（#35 误报通过教训），
    // 装载零告警零丢弃由 test/chara-yml.test.js 用引擎代码比对固定。
    era.addCharacter(17);
    // add_chara_ex —— 角色专属初始化分发（ere 侧直
    // 接传角色 ID）。17 号的专属初始化不存在：检查 NO >= 17 放行、
    // 动态调用落空，是分发族「空间内缺失」的合法情形（#7），返回调用
    // 点缺省 0——不是缺陷、不必实现。
    await add_chara_ex(17);
    // 自建（issue #67，追加动作）：给刚加入的角色盖数据版本戳。
    // yml/Chara17.yml 里那一列 `"portcflag"` **引擎不加载**（2026-11-09 实测：
    // 把 `数据版本` 改成 777 重载后仍读到 0、且不抛错）⇒ 本调用是这张表
    // 「数据版本」字段唯一的写入点；没有它，读到的 0 只是未初始化的默认值。
    init_portcflag(17);

    // 角色名暂存两处。#5 已决由内置 callname 承载：引擎 addCharacter(17) 已写
    // callname:17:-1（预设 name）与 callname:17:-2（预设 callname），无需
    // 再写；下方囚禁播报改读 callname:17:-1。
    // 角色名由内置 callname 承载（addCharacter 已写）；[ARCHIVED] 丽塔/卡拉原版废案已封存。

    // TARGET = 1 —— 这里写的是已加入序号 1；ere 指针槽存角色 ID
    // （#21，主菜单的钳制/计数同语义），故写 17。
    era_flag.target = 17;

    // CFLAG 一组（无下标 = 隐式指向 TARGET = 序号 1 = 角色
    // 17）。逐项语义：420 玛奥专属标记（只写不读，唯二定值点均为初始
    // 化玛奥，角色定制 CASE 17 同款）；9 等级（存档信息
    // 的 LV{CFLAG:MASTER:9}、SHOW_LIST_TRAINABLE 的 LV 列）；1 占用/调教中
    // （可选角色检查以 CFLAG:ARG:1 != 0 拒绝。注意预设 フラグ,1,1 并未落进
    // data——引擎 initCharaTable 只拷贝名字表内登记的下标，而 cflag 名字表为空
    // （yml/CFlag.yml 头注释），所以此处的 0 与默认值同值、是按原样保留的冗余
    // 写入，不是「解除占用」的必要步骤）；11-14 战斗数值
    // （迷宫陷阱「攻击力和防御力」减半/清零的是 11/12，處刑改寫「攻击/
    // 防御」减半的是 13/14，两组各 15）；16 未定状态位（-1 = 未设定，迷宫
    // 代码在 -1 时临时改写 995，开局设置对魔王同置 -1）；450 一人称
    // （自称）编号（kojo-self-call 的一个人称設定，31 = 表内编号）。
    era.set('cflag:17:420', 1); // 玛奥专属标记
    // chara_name_define（无实参；#565 起真身 ere/chara/chara-name.js）：
    // 省略的数值参数按 0 处理（技能手册：不做 TARGET 代入），L_A = 0 = 魔王
    // （cid 0 与 NO:0 同值）——走特殊角色分支，把魔王的称呼重写为预设
    // 值（与 addCharacter 装预设时的直写同值，CHARA_NAME_INIT 只建
    // 名字表、不碰称呼）、NID 写回 10000、关系称呼重建一次。村娘（cid 17）
    // 的命名不经此调用：其称呼同样来自 addCharacter 的预设直写，NID 维持不写
    chara_name_define(0);
    era.set('cflag:17:9', 1);
    era.set('cflag:17:1', 0);
    era.set('cflag:17:11', 15);
    era.set('cflag:17:12', 15);
    era.set('cflag:17:13', 15);
    era.set('cflag:17:14', 15);
    era.set('cflag:17:16', -1);
    era.set('cflag:17:450', 31);
    era.set('cflag:17:700', 1);

    // char_body_generate_wapped —— 角色身体生成（#385 起真身；
    // FLAG:26/27 种族年龄表的消费者，闸门在函数的 FLAG:5 位 12/15 检查里）
    char_body_generate_wapped(17); // A = 1（序号）→ 角色 ID 17

    // 四行角色描写（各带读键）
    era.print('因为封印被破坏时产生的魔力涌流，村女的衣服全都破碎了。');
    await era.waitAnyKey();
    era.print('村女还是少女体型，有个性的红色头发剪得短短的。');
    await era.waitAnyKey();
    era.print('还有气息，胸部静静地起伏，润泽的褐色肌肤仿佛在等待着蹂躏。');
    await era.waitAnyKey();
    era.print('就在这里尽情凌辱一番也不错，不过还是暂且……');
    await era.waitAnyKey();

    // 空行 + 搬运/拖拽二选一（纯文本列表 + 数字输入；
    // ere 改按钮，accelerator 沿用既有编号，正文不写 [编号] 前缀——PR #30）
    // + 分隔线
    era.println();
    era.printButton('抱起来搬到牢房里', 1);
    era.printButton('抓着脚踝拖到牢房里', 2);
    era.drawLine();

    // 输入循环：1 = 抱起 / 2 = 拖拽，其余重问
    let carry;
    for (;;) {
      carry = await era.input();
      if (carry === 1 || carry === 2) {
        break;
      }
    }
    era.set('cflag:0:9398', carry);
    if (carry === 1) {
      // 五行叙述
      era.print('村女比想象中要轻。少女的体香混合着农民的土地气息。');
      await era.waitAnyKey();
      era.print('身材尚不丰满，不过应该足以承受魔王的蹂躏了。');
      await era.waitAnyKey();
      era.print('许久没有尝过女人的味道，你正打算就这样带回自己房间侵犯……');
      await era.waitAnyKey();
      era.print('「姐……姐……」');
      await era.waitAnyKey();
      era.print('村女的呻吟声打消了你的邪念。');
      await era.waitAnyKey();
    } else {
      // 四行叙述
      era.print('对于这种小丫头没必要小心翼翼的……');
      await era.waitAnyKey();
      era.print('你抓着村女的脚踝一路拖进了牢房。');
      await era.waitAnyKey();
      era.print('虽然这里那里都擦伤了不过舔舔也就好了……');
      await era.waitAnyKey();
      era.print('结果她直到被扔进牢房都没有醒过来。');
      await era.waitAnyKey();
    }

    // [ARCHIVED] 丽塔/卡拉原版废案已封存。

    // 囚禁播报。把村娘名与被囚禁句拼成一行；
    // ere 的 print 独占一行，读 callname:17:-1（引擎
    // addCharacter 已写）合并输出。无缺省处理：读不到名字即预设装载失败的信
    // 号（#35 的静默降级教训），不该被掩盖。
    era.print('*****************************************');
    era.print(`村女${era.get('callname:17:-1')}被囚禁在了地牢里`);
    era.print('*****************************************');

    // WAIT
    await era.waitAnyKey();

    // 【2026-10-25 新角色露露姆】开局加入引导魅魔露露姆(37)并默认挂在助手位
    if (!era.getAddedCharacters().includes(37)) {
      era.addCharacter(37);
      await add_chara_ex(37);
      init_portcflag(37);
      char_body_generate_wapped(37);
    }
    if ((era_flag.assi || -1) < 1) {
      era_flag.assi = 37;
      era.set('flag:2', 37);
    }
    merit_apply_passives();
    stamp_merit_talents();

    // SHOP 转场 —— 村娘分支自己的出口（转场即结束当前函数，
    // 的随机路径因此不再执行；ere 侧 begin() 抛信号离开本处理器，下方代码
    // 同样被跳过）。
    // 【0.5.0】先播引导第一段（露露姆把账本推过来），再进菜单
    await lulum_entrance(); // 露露姆初登场：她从楼上跑下来（随机分支共用）
    await guide_tick();
    begin(STATE.SHOP);
  }

  // 随机分支开场（默认路径）：六行叙述（各带读键）+ 三行省略号
  era.print('首先，要奖励一下唤醒了我沉睡的愚蠢女人啊……');
  await era.waitAnyKey();
  era.print('魔王俯视着被吸取了能量用于破坏封印的冒险者');
  await era.waitAnyKey();
  era.print('………');
  await era.waitAnyKey();
  era.print('……');
  await era.waitAnyKey();
  era.print('…');
  await era.waitAnyKey();
  era.println(); // 空行（两空格，带读键）
  await era.waitAnyKey();
  era.print('…'); // 三行省略号
  era.print('……');
  era.print('………');

  // rand_chara_make（#565 起真身 ere/chara/chara-make.js）。
  // 开局是普通路径（非战役招募）：campaign_slave 缺省 false，
  // 勇者位照 RAND(1,17) 掷——掷中已占用的位就落「勇者没有
  // 出现」失败文案，不重掷。完整流程含异国判定与
  // 形象确认、收下确认的人工交互。
  //
  // `char_make_inport` 必须从转发层 ere/chara/char-make.js 作参数注入（真身
  // 反向 require 转发层会成环，见 chara-make.js 文件头）；首参缺省 1 =
  // RAND(1) 恒 0，异国判定恒真身跑（开局 FLAG:76 = 0，真身首行即返回 0 =
  // 非异国，page-campaign.js 的战役招募同款传法）。rand_n 缺省均匀随机
  // （#117 决议：ere 无全局 RAND 序列，测试经 override_math_random 注入）。
  const rand_n = (n) => Math.floor(Math.random() * n);
  await rand_chara_make(rand_n, () => char_make_inport(1, rand_n));

  // [ARCHIVED] 丽塔/卡拉原版废案已封存。

  // 【2026-10-25 新角色露露姆】开局加入引导魅魔露露姆(37)并默认挂在助手位
  if (!era.getAddedCharacters().includes(37)) {
    era.addCharacter(37);
    await add_chara_ex(37);
    init_portcflag(37);
    char_body_generate_wapped(37);
  }
  if ((era_flag.assi || -1) < 1) {
    era_flag.assi = 37;
    era.set('flag:2', 37);
  }

  // 【功勋商店 2026-10-24】买断件在一周目新档同样生效：被动规则件
  //   （英杰云集的等级基座）+ 素质开门盖章（对初始奴隶）。转场前落完。
  merit_apply_passives();
  stamp_merit_talents();

  // SHOP 转场 —— 初始化完成，转入据点主菜单。事件链内信号由 emit
  // 捕获暂存，链跑完交给主循环；主循环进入 SHOP 的检查报错（#23 未实现）
  // 是这张工单到站的预期结果。
  // 【0.5.0】先播引导第一段（露露姆把账本推过来），再进菜单
  await lulum_entrance(); // 露露姆初登场：她从楼上跑下来
  await guide_tick();
  begin(STATE.SHOP);
});
