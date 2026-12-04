/**
 * @file 开局设置 first_setting（issue #463 起全量实现；[ARCHIVED] 丽塔/卡拉原版废案已封存）。
 *
 * 旧引擎里这是一个可反复重选的总菜单：玩家可任意顺序
 * 多次修改各问答案，最后点 [100] 决定退出；未点开的问维持零值
 * 默认。ask_initial_slave（#50）已确立「强制逐问作答、不做总菜单」的偏离并经
 * 审查实现——这张工单新增的问项延续同一形式，不追加总菜单：各问单独用一个
 * 重问循环强制作答，first_setting() 按固定顺序问完。
 *
 * 【2026-10-21 封存 2D 地城模式】原来的第五问 ask_dungeon_mode（#181 / H12，
 * 写 FLAG:502）已撤出编排，函数整体注释留档——**不开隐藏入口、不接受盲打 4**。
 * 依据：该模式在魔王 0.320 被上游作者封印（資料/パッチREADME/2014/
 * readme_ver_320.txt:112-116）、野外战斗函数已被上游删除（
 * LABO_DUNGEON_MAP.ERB:1-3 让读者去找 0.310 以前的版本），本作照原文落地后
 * 是「选了就必输」——勇者无阻走到地图中心 (16,16) 即 ENDING_2 真 GAMEOVER。
 * 拍板结论见 _port/decisions.json 的「2D地城-封存-2026-10-21」。
 *
 * CFLAG:0:16 = -1（初吻对象）在四个魔王性别分支与函数入口写的
 * 都是同一个值——挪到 first_setting() 只写一次，语义不变（不引入新行为）。
 *
 * que2mk 恒 RETURN 0（这张工单一并实现）：
 * `IF !RESULT`恒真，其后以 `ELSEIF RESULT` 开头的假支路
 * （$INPUT_LOOP2）不可达，不移植。
 *
 * [ARCHIVED] 丽塔/卡拉原版废案已封存（见 docs/archive/原版未实装废案-223-777-150-211.md）。
 */

const era = require('#/era-electron');
const { game } = require('#/facade/game');
const { chara } = require('#/facade/chara');

/**
 * que2mk：恒定函数，非占位——真实翻译源码。
 */
function que2mk() {
  return 0;
}

/**
 * 「魔王性别」一问：first_setting 的 RESULT == 0 子问的移植。
 *
 * 无重试豁免——旧引擎本身无效输入即落回总菜单重绘、不作答；本切片强制作答
 * （同 ask_initial_slave 的既有偏离），故循环至有效值。
 *
 * @returns {Promise<number>} 玩家的选择（0 男性/1 女性/2 扶她/3 少年）
 */
async function ask_maou_sex() {
  for (;;) {
    era.print('魔王性别：');
    era.printButton('男性', 0);
    era.printButton('女性', 1);
    era.printButton('扶她', 2);
    era.printButton('少年', 3);
    const result = await era.input();
    if (result === 0) {
      chara(0).chara.处女 = 0;
      chara(0).train.童贞 = 1;
      chara(0).chara.男人 = 1;
      chara(0).chara.扶她 = 0;
      chara(0).chara.娇小 = 0;
      chara(0).train.未熟 = 0;
    } else if (result === 1) {
      chara(0).chara.处女 = 1;
      chara(0).train.童贞 = 0;
      chara(0).chara.男人 = 0;
      chara(0).chara.扶她 = 0;
      chara(0).chara.娇小 = 0;
      chara(0).train.未熟 = 0;
    } else if (result === 2) {
      chara(0).chara.处女 = 1;
      chara(0).train.童贞 = 1;
      chara(0).chara.男人 = 0;
      chara(0).chara.扶她 = 1;
      chara(0).chara.娇小 = 0;
      chara(0).train.未熟 = 0;
    } else if (result === 3) {
      chara(0).chara.处女 = 0;
      chara(0).train.童贞 = 1;
      chara(0).chara.男人 = 1;
      chara(0).chara.扶她 = 0;
      chara(0).chara.娇小 = 1;
      chara(0).train.未熟 = 1;
    } else {
      continue;
    }
    return result;
  }
}

/**
 * 「肉棒尺寸」一问：first_setting 的 RESULT == 1 子问的移植。
 * 仅当魔王性别 ≠ 女性时由 first_setting() 调用（IF MAOUSEX != 1）。
 *
 * @returns {Promise<number>} 玩家的选择，已写入
 *   chara(0).chara.阴茎的状态（TALENT:0:318，与配置页的
 *   config_penis_you_setting 共用门面）
 */
async function ask_penis_size() {
  for (;;) {
    era.print('肉棒尺寸：');
    era.printButton('普通阴茎', 0);
    era.printButton('巨根', 1);
    era.printButton('短小包茎', 2);
    era.printButton('包茎', 3);
    era.printButton('马阴茎', 4);
    const result = await era.input();
    if (result >= 0 && result <= 4) {
      chara(0).chara.阴茎的状态 = result;
      return result;
    }
  }
}

/**
 * 「狂王性别」一问：first_setting 的 RESULT == 2 子问的移植。
 *
 * game.system.狂王性别（FLAG:500）属主 system——event 域裸写会被域检查
 * 判定为新增跨域裸写（tools/domain-ledger.mjs 已冻结、不接受新条目），
 * 走具名访问器；event-first.js:15 的既有裸写是登记在案的先例，不追加。
 *
 * @returns {Promise<number>} 玩家的选择（0 男性/1 女性/2 扶她）
 */
async function ask_kuangwang_sex() {
  // 是两条 PRINTL（两行两 Row）；一次 print 一条，不用内部 \n 并成
  // 一行——那样显示行数虽同、引擎行计数只有 1（CONTEXT.md 的 Row 定义，#615）
  era.print('狂王（替身）的性别：');
  era.print('狂王是支配这个地区的领主');
  era.print('继承了曾经封印你的勇者的血统，打算把你再次封印');
  for (;;) {
    era.printButton('男性', 0);
    era.printButton('女性', 1);
    era.printButton('扶她 [默认]', 2);
    const result = await era.input();
    if (result >= 0 && result <= 2) {
      game.system.狂王性别 = result;
      return result;
    }
  }
}

/**
 * 「初期奴隶」一问：first_setting 的 RESULT == 3 子问的移植。
 *
 * 这一问在总菜单里是一个子分支：无效输入不落笔、
 * 控制流回总菜单重绘。本切片没有总菜单，等价改写为「重问本题」的循环；
 * 差异（可经 [100] 决定跳过此问、留下 FLAG:501 未置）已记录：跳过时
 * 零值与显式 0 同义，本切片强制作答，两值仍都可达。
 *
 * 选项渲染遵循按钮约定（PR #30）：正文不写 [编号] 前缀，引擎 showAcc 会
 * 自动拼 `[快捷键] 正文`；accelerator 按**显示顺序**编号（村娘=1、随机=2）。
 *
 * @returns {Promise<number>} 玩家的选择（0 随机 / 1 村娘），已写入 flag:509
 */
async function ask_initial_slave() {
  // PRINTL [0] 随机  [1] 村娘 —— 纯文本 + INPUT 改按钮（先例：
  // page-title.js 的 [0]/[1]）；ere 按钮独占一行，同行排版归 #9。旧引擎里无效
  // 输入经 GOTO INPUT_LOOP 回总菜单重绘，本切片等价为重渲染本题再问。
  // 【2026-10-25 操作者口径】村娘是推荐且默认选项：**画在上面**并标注
  //   [推荐且默认]，随机排在下面；**编号按显示顺序**（村娘=1、随机=2），
  //   免得出现「上 1 下 0」的别扭画面。`FLAG:509` 的语义不动
  //   （0 随机 / 1 村娘），输入号在下面翻译一次。
  for (;;) {
    era.print('初期奴隶：');
    era.printButton('村女 [推荐且默认]', 1);
    era.printButton('随机', 2);
    const result = await era.input();
    if (result === 1 || result === 2) {
      const choice = result === 1 ? 1 : 0; // 1=村女 / 2=随机 → FLAG:509 的 1/0
      // 【2026-10-24 拍板 1A】原写 flag:501——与悬赏告示卡位二（quest-bus
      //   F_CARD=500 → 500/501/502）撞车：选村娘把卡位二顶成 1，悬赏板
      //   首刷少一张；抽卡又覆写本题记录。挪 509（拍板单 1A）。
      era.set('flag:509', choice);
      return choice;
    }
  }
}

/*
 * 【2026-10-21 封存】ask_dungeon_mode：“地下城模式”一问（first_setting 的
 * RESULT == 4 子问，#181 H12 加进、#168 结论 5）——整段注释留档，不调用。
 *
 * 原行为：与 ask_initial_slave 同形式（总菜单未移植 → 重问循环），问「地下城
 * 模式：[普通] [2D]」，选 1 写 FLAG:502 = 1，开局 event-first 据此生成
 * 2D 地图、回合结束改走地图推进与整屏重绘。
 *
 * 为什么撤：该模式在上游 0.320 被作者封印（「2Dダンジョンの封印」），野外
 * 战斗函数已从 ERB 里删除，本作只落得到一个没有战斗的骨架——勇者从地图
 * 边缘朝中心 (16,16) 每回合走一格，走到即触发 ENDING_2（真 GAMEOVER）。并且
 * 2D 专属的地下城界面（原 DUNGEON_SETUP.ERB:311-523 的 DUNGEON_INFO_MAP）
 * 从未移植，玩家连放怪物的入口都没有。故整条线封存，不做「隐藏入口」。
 *
 * 若将来要解封：本函数原样可用，但要连同 DUNGEON_INFO_MAP、野外战斗
 * （LABO_DUNGEON_MAP.ERB:187/211 的两个调用点在现有 ERB 里已无定义）、
 * 迎击单位初始坐标一起补齐，否则仍是「必输的地图」。
 *
 * @returns {Promise<number>} 玩家的选择（0 普通 / 1 2D），已写入 flag:502
 *   （dungeon 属主，走 game 门面）
 *
async function ask_dungeon_mode() {
  // PRINTL [0] 普通  [1] 2D —— 按钮化同 ask_initial_slave
  for (;;) {
    era.print('地下城模式：');
    era.printButton('普通', 0);
    era.printButton('2D', 1);
    const result = await era.input();
    if (result === 0 || result === 1) {
      game.dungeon.迷宫模式 = result; // FLAG:502 = RESULT
      return result;
    }
  }
}
*/


/**
 * first_setting：整问答的顺序编排。旧引擎里是可反复重选的总
 * 菜单，本切片按固定顺序强制逐问作答一次（偏离依据见文件头）。
 */
async function first_setting() {
  chara(0).train.初吻对象 = -1; // ，四个魔王性别分支写的都是同一个值
  que2mk(); // CALL QUE2MK，恒 0——IF !RESULT 恒真，其后的 ELSEIF 支不可达
  const maou_sex = await ask_maou_sex();
  if (maou_sex !== 1) {
    // IF MAOUSEX != 1 —— 女性跳过肉棒尺寸一问
    await ask_penis_size();
  }
  await ask_kuangwang_sex();
  await ask_initial_slave();
  // 【2026-10-21 封存 2D 地城模式】原 `await ask_dungeon_mode()` 撤除——
  // 四问到此为止。FLAG:502 从此全库无写入路径（恒 0 = 普通），也不留
  // 「盲打 4」之类的隐藏入口（文件头封存注）。
}

module.exports = {
  que2mk,
  ask_maou_sex,
  ask_penis_size,
  ask_kuangwang_sex,
  ask_initial_slave,
  // ask_dungeon_mode 已随 2D 地城模式封存（2026-10-21），函数体在文件内注释留档
  first_setting,
};
