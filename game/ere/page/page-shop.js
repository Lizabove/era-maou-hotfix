/**
 * @file 商店轮（据点主界面）：STATE.SHOP 的处理器。
 *
 * 循环结构：进入 SHOP 状态时先跑 EVENTSHOP 事件链一次，随后循环
 * 「show_shop 绘制 → 等输入 → usershop 分发」——这一轮收进本模块导出的
 * 处理器 run_shop，由 main-loop.js 的 STATE_HANDLERS 接驳。
 *
 * BOUGHT（购入品指针，#395 起落表：yml/Flag.yml「购入品指针」/
 * ere-utils/era-flag.js 的 bought）：show_shop 开头按 BOUGHT 分流、整个
 * 接管本轮（0-53 跑 item_shop、≥ 54 跑 item_shop_trap，都不再画主菜单）。
 * #396 起 ≥ 54 一侧是真身（page/page-shop-trap.js）、#399 起 0-53 一侧也是
 * （page/page-item-shop.js），usershop 的店内购物段（997-999 且
 * BOUGHT >= 0）三支到齐——退出商店的出口与进入商店的入口必须同一张工单
 * 完成，否则玩家会被困在商店界面里。
 *
 * **购买流程也归本文件的输入分发**：店内输入 0-99（販売アイテム数）进商品
 * 购买与购买回调、其余才交菜单分发——EraElectron 没有这条内建引擎路径
 * （guide 的 system-flow:60-64 与 config.md「販売アイテム数」条是该语义的
 * 两处记载），故本文件的 usershop 开头补上这一段（page-item-shop.js 的
 * purchase），两个商店共用。
 */

const era = require('#/era-electron');
const { with_music } = require('#/page/components/scene-music');
const {
  SCENE,
  set_scene,
  with_scene,
} = require('#/page/components/scene-background');
const { relation_debugprint } = require('#/chara/chara-family');

const { begin, STATE } = require('#/system/flow/begin-signal');
const { on, emit, TIER } = require('#/system/event/registry');
const { maounet } = require('#/system/cross-save-sharing');
const { chara_sale } = require('#/system/stronghold/sale');
const {
  draw_main_menu,
  reset_out_of_range_pointers,
  count_selectable_slaves,
  show_panel_page, // 【0.5.0 需求 2】信息面板独立页
} = require('#/page/page-main-menu');
// 【2026-10-29 真机崩修】`is_trainable` / `is_assistable` 一直**没被 import**：
// usershop 里 297/299/303/305/398/425 六处直接裸调，进「处刑 / 活体改造」页即
// `ReferenceError: is_trainable is not defined`（`page-shop.js:398`）。
// 两个函数本来就在 `page-select-target.js` 里并且已导出（`module.exports` 有它们），
// 只是这一行只解构了 select_target / select_assi。`node --check` 与源码闸都看不见
// 这种「跨模块未解构」——它只在真机走到那条分支时炸。
const {
  select_target,
  select_assi,
  is_trainable,
  is_assistable,
} = require('#/page/page-select-target');
const { invasion } = require('#/page/page-invasion');
const { dungeon_info2, enemy_exist2 } = require('#/page/page-dungeon-info2');
// 【#802】处刑等叙述场景的着色上下文
const { with_style } = require('#/utils/text-style');
const { infrastructure } = require('#/page/page-infrastructure');
const { bank_page, bank_ptj_menu, ptj_page } = require('#/page/page-bank');
const { run_lulum_ledger } = require('#/page/page-ledger');
const { with_ledger_scope } = require('#/system/ledger');
const { run_halfday_hub } = require('#/page/page-halfday-hub');
const { item_shop_trap } = require('#/page/page-shop-trap');
const { item_shop_siege, upgrade_siege_weapon } = require('#/page/page-shop-siege');
const {
  clear_shop,
  item_shop,
  purchase,
  get_shop_filter,
  set_shop_filter,
  reset_shop_filter,
  clear_shop_notice,
  SHOP_ITEM_COUNT,
} = require('#/page/page-item-shop');
const { monster_shop } = require('#/page/page-monster-shop');
// 【0.5.0 需求 5】首访引导（第一次进某界面时瑟兰念一句）
const { first_visit } = require('#/system/first-visit');
// 【0.5.0 需求 6】引导主线（记账 + 播段 + 发钱）
const {
  note_by_acc,
  safe_tick: guide_tick,
  pending: guide_pending_step,
  consume: guide_consume,
  skip_all_guide,
  GUIDE_ACC,
  GUIDE_SKIP_ACC,
} = require('#/system/guide-main');
const { ability_up } = require('#/page/page-ability-up');
const { intercept } = require('#/page/page-intercept');
const { tailor_main } = require('#/page/page-tailor');
const { save_game, load_game } = require('#/page/page-save-load');
const { config_menu } = require('#/page/page-config');
const { tutorial_menu } = require('#/page/page-tutorial');
const { quest_menu } = require('#/page/page-quest');
const { achievement_menu } = require('#/page/page-achievement');
const { MAIN_TUTORIAL_ACC } = require('#/data/help-topic-catalog');
const {
  chara_info,
  chara_info_individual_wrapped,
} = require('#/page/page-chara-info');
const { game } = require('#/facade/game');
const era_flag = require('#/era-utils/era-flag');
const { secret_labo } = require('#/page/page-shop-labo');
const { change_screen } = require('#/page/components/screen-change');
// SHOW_FLOOR 的怪物行与近卫名单（#548）：怪物名与 %SAVESTR% 的承载
const { item_name, monstername } = require('#/dungeon/monster-data');
const { chara_callname } = require('#/utils/callname-utils');
const { batch_execution } = require('#/event/event-execution-batch');
const { pad_display } = require('#/utils/display-width'); // #577：对齐补位 NBSP 化

/** 已加入角色数上限 */
const MAX_CHARANUM = 90;

/**
 * EVENTSHOP 链的普通档处理器：每次进入 SHOP 状态时执行一次。
 *
 * 普通档注册进事件链（#46 起 EVENTSHOP 是多定义事件：口上系统在
 * kojo/kojo-system.js 挂 #PRI 档置口上总开关，先于本处理器跑——分档语义
 * 见 system/event/registry.js）。
 */
on(
  'EVENTSHOP',
  () => {
    // 指针越界钳制（判断条件的 ID 语义移植说明见
    // page-main-menu.js 的 reset_out_of_range_pointers）。
    reset_out_of_range_pointers();

    // 清道具上架位（ITEMSALES:0-99 全部置 0）。Item 表已随 #38 落表，
    // item* 寻址的直接崩溃支（PR #34）已消除；注意清零范围 0..99 覆盖开局
    // EVENTFIRST 链置 1 的 53 号——先清干净，在售位随后由商店侧重新点亮。
    for (let i = 0; i < 100; i += 1) {
      era.set(`itemsales:${i}`, 0);
    }

    // BOUGHT = -1（#395 起落表：flag:10029，与 EVENTFIRST 链的初始化
    // 同一变量，见文件头 BOUGHT 段）。
    era_flag.bought = -1;
  },
  TIER.NORMAL,
);

/**
 * show_shop：绘制一轮主菜单。
 */
async function show_shop() {
  // SAVESTR:0 = 你（魔王的存档名字串）：#5 决议由内置 callname:0:-1
  // 承载（Chara0.yml 的名前同为「你」）。ere 侧没有它的读者——需要魔王名
  // 时一律走 name_of(0)/chara_callname，所以这里不做「每轮重写回你」的
  // 维护（#548 清单订正：名字按钮 498/499 也不读它）。

  // clear_shop（清 ITEMSALES:0-299）：每轮重绘前都清一遍，商店本体
  // （item_shop / item_shop_trap）随后各自重新点亮——清与亮分居两处是
  // 既有结构（商店轮内还各有一次清，见 usershop 的 997/998/999）。
  clear_shop();

  // BOUGHT 0-53 → item_shop（道具商店）：#399 起真身
  // （page/page-item-shop.js）。整个接管本轮——日期修正与主菜单都不执行；
  // 玩家 [999] 退出后（bought → -1）的下一次重绘由主菜单的换屏收掉商店
  // 那段（同 #396 陷阱商店的机制）。
  if (era_flag.bought >= 0 && era_flag.bought < 54) {
    set_scene(SCENE.SHOP);
    await item_shop();
    return; // 本轮没画主菜单（show_shop 无返回值，调用方不取）
  }

  // BOUGHT >= 54 → item_shop_trap（陷阱商店）：#396 起真身
  // （page/page-shop-trap.js）。BOUGHT 停在 54-91 的情形有两处：商店内切
  // 陷阱商店（998），以及刚买下 54 号【淫魔知识】（BOUGHT 停在 54，成交
  // 后即转入陷阱商店）。
  if (
    era_flag.bought >= 300 ||
    era_flag.bought === 57 ||
    (era_flag.bought >= 92 && era_flag.bought <= 95)
  ) {
    set_scene(SCENE.SHOP);
    await item_shop_siege();
    return;
  }
  if (era_flag.bought >= 54) {
    set_scene(SCENE.SHOP);
    await item_shop_trap();
    return; // 同上
  }

  // 防御性日期修正：月/日小于 1 时钳成 1。EVENTFIRST 链只初始化
  // DAY:1 = 1、DAY 与 DAY:2 留 0（#22 的决定），玩家看到的开局因此是
  // 「第 0 年 1 月 1 日（第 1 日）」——修正只发生在 SHOP 侧，勿挪去初始
  // 化侧（#22 验收移交的提醒）。
  if (era_flag.month < 1) {
    era_flag.month = 1;
  }
  if (era_flag.date < 1) {
    era_flag.date = 1;
  }

  // 主菜单绘制在 page/page-main-menu.js。#723 起主菜单每一屏开始时换屏
  // （ADR-0009：先整屏清空再绘制，画面上只有主菜单本身）——前一阶段的
  // 输出（调教、过天事件、子页面）都已在玩家按键确认后被清掉；换屏不
  // 补等键，缺确认的路径由测试夹具的未读输出检查报出、在那段输出末尾
  // 补。重绘只发生在玩家交互之后：本函数只在 run_shop 的循环里被调，
  // 输入先行（ADR-0003 的约定落点）。
  await change_screen();
  // 【2026-10-25 修】引导主线改到**主菜单这一屏**播。
  //   原先在 usershop 里播 ⇒ 玩家读完那几句，紧接着目标页面的 change_screen
  //   就把它们清掉了（真机实测：点完能力显示以后再也见不到瑟兰）。
  //   这里播完再清一次、然后画菜单，字留在玩家眼前，菜单也不会被顶出屏幕。
  // 【2026-10-25】引导主线：有待播的段就**单独画一屏**，输入交给主循环
  // （994 = 继续）。不在 show_shop 里嵌套等键——真机上那次等待收不到键，
  // 表现就是「引导永远停在第一段」。
  const guide_pending = guide_pending_step();
  if (guide_pending) {
    // 初登场那一段带动作锚点：换页后先打一行括号体，接住上一屏「她刚站到门口」
    if (guide_pending.stage) era.print(guide_pending.stage);
    for (const line of guide_pending.lines) era.print(line);
    era.print(`　（露露姆把攒下的 ${guide_pending.reward} 点安家费塞进了您的账袋。）`);
    if (guide_pending.hint) era.print(`　（${guide_pending.hint}）`, { color: '#9aa0a6' });
    era.drawLine();
    era.printButton('收下安家费，继续', GUIDE_ACC, {
      title: '领取本段安家费并继续新手引导。',
    });
    era.printButton('跳过新手引导', GUIDE_SKIP_ACC, {
      title: '老手模式：一键跳过全部引导与《魔王调教典》，直接领满安家费与读典津贴。',
    });
    return;
  }
  await draw_main_menu();
}

/**
 * usershop：主菜单输入分发（issue #24；100 分支随 #44 补全）。
 *
 * 整条 IF/ELSEIF 链顺序固定，**没有 ELSE**——认不出的输入（含被检查
 * 拦下的 100/496/497，A == 0 时）落到函数尾返回，回循环重绘，不提示、
 * 不报错。
 *
 * 指令分支全部真身化（#391-#548 逐票接通；999 调试菜单与 400 隐入口随
 * #638 删除——缺内容的入口按 #574「去掉入口」处理，见函数体注释）。
 *
 * @param {number} result 玩家输入（era.input() 的返回值）
 */
async function usershop(result) {
  // 【v0.8.4-r1 隐藏作弊码】主界面键入 maouforever（不渲染按钮入口，忽略大小写与首尾空白）进入纯净燃料加速台；
  // 其余非数字文本输入直接忽略并重绘主界面，避免误入下方数值分支。
  if (typeof result === 'string') {
    if (result.trim().toLowerCase() === 'maouforever') {
      await run_cheat_console();
    }
    return;
  }
  // 【0.5.0 需求 2】行数尺：只在启动参数带 `--dsh-line-ruler` 时可用（隐藏调试屏，
  // 默认不打印按钮、正常游玩零影响）。用来数「这一屏到底放得下几行」。
  if (result === 995 && (process.argv || []).includes('--dsh-line-ruler')) {
    await change_screen();
    for (let i = 1; i <= 60; i += 1) {
      era.print(`行数尺 ${i}　1203456789`);
    }
    await era.waitAnyKey();
    return;
  }
  // 【2026-10-25】引导屏的「继续」：推进一段、发钱，下一轮重绘即主菜单
  if (result === GUIDE_ACC) {
    guide_consume();
    return;
  }
  if (result === GUIDE_SKIP_ACC) {
    const skipped = skip_all_guide();
    await era.printAndWait(
      `「明白啦♪ 既然魔王大人早已熟知魔界法则，露露姆就不多嘴啦！剩余安家费 ${skipped.guide_gold} G 与调教典津贴 ${skipped.tuto_gold} G（合计 ${skipped.total} G）已全额奉上，祝您武运昌隆❤」`,
    );
    return;
  }
  // 【0.5.0 需求 5】首访引导：仅在主菜单态（bought < 0）触发主菜单按钮首访，
  // 避免商店内点 [996] 攻城器械 / [998] 陷阱 时误触主菜单 [996] 实绩 / [998] 调教典首访。
  if (era_flag.bought < 0) {
    await first_visit(result);
    note_by_acc(result);
  }
  // 购买分派（販売アイテム数 = 100）：店内输入 0-99 一律进购买流程、
  // **不进下方的菜单分发**（guide 的 config.md「販売アイテム数」条）。
  if (
    era_flag.bought >= 0 &&
    result >= 392 &&
    result <= 395
  ) {
    await upgrade_siege_weapon(result - 300);
    return;
  }
  if (result >= 0 && result < SHOP_ITEM_COUNT) {
    const purchased_ok = await purchase(result);
    if (purchased_ok === 1 && era_flag.bought === 300 && result === 57) {
      await first_visit(1996);
    }
    return;
  }

  // 【2026-10-25 操作者要求】995/996 两个分类过滤钮已从商店界面删掉
  //（列货改成「调教道具 / 消耗品」两段直铺）。这里保留**空响应**：老存档或
  // 手输这两个号不再有任何视觉反馈（原本会切过滤并重绘），也不会掉进购买流程。
  if (
    era_flag.bought >= 0 &&
    era_flag.bought < 54 &&
    (result === 995)
  ) {
    return;
  }

  // 店内购物段（RESULT 997-999 && BOUGHT >= 0 → 清购物标志 / 切商店）。
  // #395 给 BOUGHT 落了表、#396 接上陷阱商店、#399 接上道具商店，整段自此
  // 三支都是真身——判断条件与出口行为固定，三支的 **return 写法各不相同**，
  // 逐支说明：
  //   - 999 没有独立的返回语句、落到函数尾：清完购物标志回到主菜单，
  //     **不进调试菜单**（旧移植按「调用之后输入值不变」错落到 7788 的
  //     调试菜单分支，#562 实机发现；语义依据见 #592 的完成评论）；
  //   - 998/997 是切换商店：只置 BOUGHT 与清账后 return，重画归商店轮
  //     （两个商店各自绘制前换屏，抢先直画会被清掉未经确认的屏，#724）；
  //   - BOUGHT >= 0 的其它输入直接 return：购物态下主菜单指令全部失效，
  //     只有 997/998/999 三个键有反应。
  // 三处 clear_shop（清 ITEMSALES:0-299）自 #399 起是真身——show_shop
  // 每轮进店也清一次，此处是退出/切店时两次清账（既有行为）。
  const clear_shop_tab = () => {
    clear_shop();
    reset_shop_filter();
    clear_shop_notice();
  };
  if (result === 999 && era_flag.bought >= 0) {
    clear_shop_tab();
    era_flag.bought = -1;
    return; // 支的出口：回主菜单（#592）
  } else if (result === 998 && era_flag.bought >= 0) {
    era_flag.bought = 200;
    clear_shop_tab();
    // 切完由商店轮的下一轮绘制（show_shop 的 BOUGHT 支）重画——两个商店
    // 各自在绘制前换屏（#724），这里不再抢先直画：直画的屏与循环重画之间
    // 没有输入，换屏会把未经确认的直画内容清掉
    return;
  } else if (result === 996 && era_flag.bought >= 0) {
    await first_visit(1996);
    era_flag.bought = 300;
    clear_shop_tab();
    return;
  } else if (result === 997 && era_flag.bought >= 0) {
    era_flag.bought = 1;
    clear_shop_tab();
    return; // 重画同上，归商店轮
  } else if (era_flag.bought >= 0) {
    return; // 购物态下其它输入无反应，回循环重绘
  }

  // A（可选奴隶数）：主菜单渲染（page-main-menu.js）也算过同一份，
  // 100/496/497 三个分支的检查读它；渲染与分发两次求值之间无写入路径，
  // 分发时重算等价。没有可选奴隶时 A 为 0，100/496/497 进不去——这是既定
  // 行为，勿为让占位可见而放宽检查（#24 派单核实事实 #4）。
  const selectable_count = count_selectable_slaves();

  if (result === 100 && selectable_count > 0) {
    // 进调教（#44 补全）。先校验当前 target / assi 是否仍在城可调教（防全部派去打工/人彘/拘束时残留上次调教对象）
    if (era_flag.target > 0 && is_trainable(era_flag.target) !== 0) {
      era_flag.target = -1;
      if (game.event.上次调教对象 > 0 && is_trainable(game.event.上次调教对象) !== 0) {
        game.event.上次调教对象 = -1;
      }
    }
    if (era_flag.assi > 0 && is_assistable(era_flag.assi) !== 0) {
      const prev_assi = era_flag.assi;
      const why_code = is_assistable(prev_assi);
      era_flag.assi = -1;
      if (game.event.上次助手 > 0 && is_assistable(game.event.上次助手) !== 0) {
        game.event.上次助手 = -1;
      }
      if (why_code === 6) {
        era.set('cflag:0:9396', 1);
        era.print(
          `当前助手 ${chara_callname(prev_assi)} 体力不足 500（剩余 ${era.get(`base:${prev_assi}:0`) || 0}），已自动卸下助手位转为魔王亲自上阵，以免进场 1 回合强退。`,
        );
      }
    }
    if (era_flag.target <= 0) {
      // 目标未选 → select_target()（真身见 page-select-target.js）；
      // 返回 0（取消/列表为空）则整次调教作罢
      const selected = await select_target();
      if (selected === 0) {
        return;
      }
    }
    // 助手选择循环：仅当尚未选定助手且未显式选择「魔王亲自上阵」（cflag:0:9396 !== 1）时弹出
    let select_assi_loop = true;
    while (select_assi_loop) {
      select_assi_loop = false;
      if (
        era_flag.assi === 0 ||
        (era_flag.assi < 0 && (era.get('cflag:0:9396') || 0) !== 1)
      ) {
        const assi_candidates = era
          .getAddedCharacters()
          .filter((cid) => cid !== 0 && is_assistable(cid) === 0).length;
        if (assi_candidates >= 1) {
          // select_assi()（真身见 page-select-target.js，#395）
          const assi_result = await select_assi();
          // 返回 2（「我先想想」）→ 取消整次调教
          if (assi_result === 2) {
            return;
          }
        }
        // ASSI == 0 时置 -1（select_assi 的两个真实分支恒把 ASSI 置为 -1
        // 或有效 ID，此处是防御性缺省处理，结构保留）
        if (era_flag.assi === 0) {
          era_flag.assi = -1;
        }
        // 测试覆盖备注：这里的 TARGET === ASSI 在当前过滤链下结构性不可达——
        // assi_candidates 的筛选式与 is_assistable（page-select-target.js）
        // 都显式排除 cid === TARGET，真实 select_assi() 选中结果不可能等于
        // TARGET；未调用时（0 个候选）ASSI 维持在进块前的 <= 0，TARGET 此时恒
        // >= 1，也不相等。下方循环尾检查用的是同一判断条件，但它可在 ASSI
        // 预先已为有效值且恰好等于 TARGET 时命中（跳过本块直接进这），这一处
        // 则不行——保留为防御性代码，不补测试（改它不可观测）。
        if (era_flag.target === era_flag.assi) {
          // 目标与助手同人 → 助手作废，回循环头重查
          era_flag.assi = -1;
          select_assi_loop = true;
          continue;
        }
      }
      // ASSI >= 1 且 TARGET == ASSI → ASSI = -1（循环外尾检查）
      if (era_flag.assi >= 1 && era_flag.target === era_flag.assi) {
        era_flag.assi = -1;
      }
    }
    // 育儿室判定：CFLAG:MASTER:1 == 10 → 打印报文后返回
    if ((era.get('cflag:0:1') || 0) === 10) {
      era.print('育儿室中的你不能进行调教……'); // 魔王呼名恒为「你」
      await era.waitAnyKey(); // 报文后等一键
      return;
    }
    // TARGET >= 1 且 TARGET != ASSI → begin(STATE.TRAIN)（#44 接通：
    // 信号上抛，主循环进 TRAIN 状态——train-loop.js）
    if (era_flag.target >= 1 && era_flag.target !== era_flag.assi) {
      begin(STATE.TRAIN);
    }
    // begin() 抛出后到不了这里；检查不成立时（理论上不可达）落到链尾
  } else if (result === 101) {
    // 能力显示：chara_info()，返回 1 才 begin(STATE.TURNEND)（出口之一，
    // #391 起真身）
    if ((await with_scene(SCENE.LIBRARY, () => chara_info())) === 1) {
      begin(STATE.TURNEND);
    }
  } else if (result === 102) {
    // 地下城 / 场子：dungeon_info2()（#180 起真身：ere/page/
    // page-dungeon-info2.js 的三标签页情报界面）。
    // 【2026-10-21 封存 2D 地城模式】原文按 FLAG:502 在 2D 模式下改跳
    // DUNGEON_INFO_MAP（DUNGEON_SETUP.ERB:8-11），本项目从未移植那个界面；
    // 模式封存后 102 恒走本界面，不再分流。按钮文案恒「地下城」
    // （page-main-menu.js 的 [102] 段）。
    await with_ledger_scope('shop_build', '地下城布防与修建', () =>
      with_scene(SCENE.DUNGEON, () => dungeon_info2()),
    );
  } else if (result === 103) {
    // 处刑：batch_execution()——#543 起真身（ere/event/
    // event-execution-batch.js，批量处刑；会话内自带调教窗口以提供口上
    // 通道的 tflag 表，见该文件头）
    // 【#802】处刑演出是叙述大块，整块走 narrative；v0.6.5 起处刑不再消耗半日时段
    await with_scene(SCENE.INTERROGATE, () => with_style('narrative', () => batch_execution()));
    if (era_flag.target > 0 && is_trainable(era_flag.target) !== 0) {
      era_flag.target = -1;
    }
  } else if (result === 104) {
    // 迎击：intercept()（#397 起真身，page/page-intercept.js），返回前
    // 自己完成出击决定与 gohoubi_request，回到这里只需重绘
    await with_scene(SCENE.DUNGEON, () => intercept());
  } else if (result === 105) {
    // 能力值提升：ability_up()（#397 起真身，page/page-ability-up.js）。
    // 出售资格复核在 ability_up_core 的 [999] 支内部（读的是 CORE 期间的
    // TARGET），这里不再重复调用 check_sellassiable（#395 时代先落的那句
    // 已知尾接缝随真身实现撤掉）
    await with_scene(SCENE.LIBRARY, () => ability_up());
  } else if (result === 106) {
    // 贩卖奴隶（#339 真身）
    await with_ledger_scope('sale', '贩卖奴隶', () =>
      with_scene(SCENE.SHOP, () => chara_sale()),
    );
  } else if (result === 107) {
    // 购物：BOUGHT = 1，下一轮 show_shop 据此跳道具商店（show_shop 的
    // 0-53 支，#399 起本体是真身 page/page-item-shop.js）
    era_flag.bought = 1;
  } else if (result === 108) {
    // 换装：tailor_main()（#397 起真身，page/page-tailor.js）。买成后
    // tailor_core 把 TARGET 置 -1，故返回后把 TARGET 还原为「前回调教
    // 目标」（flag:1）
    await with_ledger_scope('shop_build', '换装与裁缝采购', () =>
      with_scene(SCENE.SHOP, () => tailor_main()),
    );
    const prev_target_108 = era.get('flag:1') || 0;
    era_flag.target =
      prev_target_108 > 0 && is_trainable(prev_target_108) === 0
        ? prev_target_108
        : -1;
  } else if (result === 109) {
    // 侵略：invasion()（#117 起真身：魔力出兵窄路径，ere/page/
    // page-invasion.js），返回 1 才 begin(STATE.TURNEND)（出口之一——
    // begin 上抛信号，由主循环接站）
    if (
      (await with_ledger_scope('quest', '出征与远征战利品', () =>
        invasion(),
      )) === 1
    ) {
      begin(STATE.TURNEND);
    }
  } else if (result === 110 && (era.get('talent:0:325') || 0) === 1) {
    // 实验室：检查 TALENT:0:325 == 1（魔王的魔界知识，与 draw_have_items
    // 的知识标签判定同源）。talent 表未落 yml/ 时读值 undefined → || 0 →
    // 检查不成立（#38 落表后随初始素质生效）
    // #398 起真身：page/page-shop-labo.js
    await with_scene(SCENE.LAB, () => secret_labo());
  } else if (result === 111) {
    // 设施·设备：检查 FLAG:83 || FLAG:84（肉便器 / 展品数，与
    // draw_dungeon_overview 的统计同源）
    await with_scene(SCENE.CASTLE, () => infrastructure(selectable_count));
  } else if (result === 112) {
    await with_scene(SCENE.BANK, () => bank_ptj_menu());
  } else if (result === 113) {
    await with_ledger_scope('bank', '魔界银行存取', () =>
      with_scene(SCENE.BANK, () => bank_page()),
    );
  } else if (result === 114) {
    await with_ledger_scope('ptj', '外派打工', () =>
      with_scene(SCENE.GUILD, () => ptj_page()),
    );
  } else if (result === 115) {
    // [115] 审讯·内殿（费时）：集中处理牢房审讯、后宫剧场、孕育血脉、婚礼、远征督战与诱饵鸣钟
    if (
      (await with_ledger_scope('dungeon_after', '审讯与内殿事务', () =>
        with_scene(SCENE.HAREM, () => run_halfday_hub()),
      )) === 1
    ) {
      begin(STATE.TURNEND);
    }
  } else if (result === 116) {
    await with_scene(SCENE.CASTLE, () => run_lulum_ledger());
  } else if (result === 199) {
    // 休息（#395 起真身）：内联文本 + FLAG:9 += 5（发税日收入加成）+
    // begin(STATE.TURNEND)（出口之一——这张工单的到站标记：引擎里第一次
    // 能把回合推过去）。begin 立即上抛，其后不留代码（同 [109] 的处理）。
    // 【2026-10-25 文案订正】FLAG:9 是**收入**加成（tax.js 把它加进 MONEY），
    //   不是让玩家多交钱；原来那行「（税金+5%）」读起来像罚款，改成进账口径。
    era.print('你专心于内政，稍作了休息……（下次发税日进账+5%）');
    game.stronghold.税金修正 += 5;
    begin(STATE.TURNEND);
  } else if (result === 200) {
    // 保存：save_game()（真身见 page/page-save-load.js，#136；返回后回
    // 循环重绘主菜单——读档界面若换过数据，重绘即新状态）
    await save_game();
  } else if (result === 300) {
    // 读取：load_game()（标题画面共用，#136）；读档成功后 era.loadData
    // 已整体替换数据表，回循环重绘的主菜单读新值
    await load_game();
  } else if (result === 777) {
    // 设定。#463 起为真身（page/page-config.js 全量移植）
    await config_menu();
  } else if (result === 888) {
    // 通信
    await maounet();
  } else if (result === MAIN_TUTORIAL_ACC) {
    await with_scene(SCENE.LIBRARY, () => tutorial_menu());
  } else if (result === 997) {
    // 悬赏告示板（2026-10-24 P1）：主菜单语境 997 空闲（店内 997 是另一屏）
    await with_scene(SCENE.QUEST, () => quest_menu());
  } else if (result === 996) {
    // 功勋录（2026-10-24 P3）：主菜单语境 996 空闲（店内 996 是分类过滤钮）
    await with_scene(SCENE.LIBRARY, () => achievement_menu());
  } else if (result === 496 && selectable_count > 0) {
    // 调教目标：select_target()（真身见 page-select-target.js；此处忽略
    // 返回值——只开选择画面）
    await select_target();
  } else if (result === 497 && selectable_count > 0) {
    // 助手：select_assi()（真身见 page-select-target.js，同 496 只开选择画面）
    await select_assi();
  } else if (result === 495) {
    // 魔王本人名按钮：chara_info_individual_wrapped(0)
    if ((await chara_info_individual_wrapped(0)) === 1) {
      begin(STATE.TURNEND);
    }
  } else if (result === 498) {
    // 目标名按钮：chara_info_individual_wrapped(target)（返回 1 则触发回合结束）
    if ((await chara_info_individual_wrapped(era_flag.target)) === 1) {
      begin(STATE.TURNEND);
    }
  } else if (result === 499) {
    // 助手名按钮：同上，实参 ASSI
    if ((await chara_info_individual_wrapped(era_flag.assi)) === 1) {
      begin(STATE.TURNEND);
    }
  } else if (result === 500) {
    // 面板：置 FLAG:36（标亮用）后进**独立页**（0.5.0 需求 2：主菜单一屏 28 行，
    // 内嵌面板会把「主要行动」顶出屏幕）
    era.set('flag:36', 0);
    await show_panel_page(0);
  } else if (result === 501) {
    era.set('flag:36', 1);
    await show_panel_page(1);
  } else if (result === 504) {
    era.set('flag:36', 4);
    await show_panel_page(4);
  } else if (result === 505) {
    era.set('flag:36', 5);
    await show_panel_page(5);
  } else if (result > 520 && result <= 530) {
    // 阶层信息：result - 520 即阶层 → show_floor()（10 层为近卫）
    await show_floor(result - 520);
  } else if (result === 120) {
    // [ARCHIVED] 原版卡拉隐藏召唤废案已封存；已加入角色数 < MAX_CHARANUM 时进入
    // monster_shop()（含魔物召唤与异界勇者名册，page/page-monster-shop.js），满员打印「奴隶太多了！」
    if (era.getAddedCharacters().length < MAX_CHARANUM) {
      await with_scene(SCENE.SUMMON, () => monster_shop());
    } else {
      era.print('奴隶太多了！'); // 打印后等一键
      await era.waitAnyKey();
    }
  }
  // 调试菜单入口（作者的调试工具）自 #542 判不移植、#638 起随占位
  // 机制一并删除：主菜单不印 [999] 按钮，引擎的输入白名单（#130）本就
  // 送不到这里；店内的 999 在上面的购物段早退（#592），也不会落到链尾

  // 链外尾检查：未被链上分支提前 return 的输入再查一次 7788。链上的
  // 提前 return 都在 100 分支内（取消与育儿室两处），其余分支落到这里时
  // result 必非 7788，判定等价。
  if (result === 7788) {
    await relation_debugprint();
  }
  // 认不出 / 被检查拦下的输入一律落到这里，回 show_shop 重绘（run_shop
  // 的下一轮循环）；各分支返回值的差异不影响重绘，无需区分。
}

/**
 * show_floor：显示楼层状态（主菜单阶层按钮 [521]-[530] 的阶层信息）。
 *
 * 结构（近卫层跳过设施与部下段）：
 *   - 1-9 层：楼层头与设施后缀合一行（一次 print；有设施时模板串拼
 *     「 - 」，后缀名自带尾部全角空格补位）→
 *     设施四格（FLAG 299+阶层+{0,10,20,40}，不含 +30 段；格上有库存道具
 *     才出 [道具名]，四格合一行）→
 *     enemy_exist2 的勇侧行（含护卫名单，见下）→ 空行 → 怪物库存十格 →
 *     空行 + 读键（printAndWait）；
 *   - 10 层：近卫兵头 → 本层的护卫名单（!CFLAG:1 && EX_TALENT:1 一行一人，
 *     [名] —— + TALENT:200-211 素质名）→ 分隔线 → 怪物库存（190 号段）。
 *
 * **近卫层以外不追加护卫名单**：enemy_exist2 的护卫名单按阶层实参判断、
 * 只出在第 10 层，从本画面进 1-9 层时不追加 `[护卫中]…` 行；第 10 层的
 * 名单由本条分支自己打印。首行的空行由 enemy_exist2 落（调用方的行已落）。
 *
 * 怪物行：数量左对齐两位（pad_display）拼「只+名」（monstername 的拼接名，
 * 含改造前缀——真身 #176）。
 *
 * @param {number} arg 阶层（1-10，越界钳制）
 * @returns {Promise<void>} 调用方不消费返回值
 */
async function show_floor(arg) {
  arg = Math.min(Math.max(arg, 1), 10); // 钳到 1-10
  era.drawLine();
  if (arg <= 9) {
    // 楼层头与设施后缀合行（无对应设施则不带后缀）
    const facility = era.get(`flag:${arg + 349}`) || 0;
    const facility_names = {
      500: '商店街\u3000',
      501: '沼泽\u3000\u3000',
      502: '人类牧场',
      503: '冰室\u3000\u3000',
      504: '热砂\u3000\u3000',
      505: '迷宫\u3000\u3000',
      506: '博物馆\u3000',
      507: '娼馆街\u3000',
      508: '黄金赌场',
      509: '魔导工坊',
      510: '魅魔温泉',
      511: '暗黑竞技台',
    };
    era.print(
      facility in facility_names
        ? `第${arg}阶层 - ${facility_names[facility]}`
        : `第${arg}阶层`,
    );
    era.drawLine();
    // 设施四格（+0/+10/+20/+40，不含 +30）
    const install_fragments = [];
    for (const slot of [0, 10, 20, 40]) {
      // 槽位上的道具号；有库存才显示
      const item = era.get(`flag:${299 + arg + slot}`) || 0;
      if (item > 0 && (era.get(`item:${item}`) || 0) > 0) {
        install_fragments.push(`[${item_name(item)}]`);
      }
    }
    if (install_fragments.length > 0) {
      era.print(install_fragments.join('')); // 四格合一行
      era.drawLine(); // 有设施行才补这条线
    }
    // enemy_exist2()（#180 真身）+ 空行。护卫名单只出在近卫层（1-9 层
    // 一律不追加），与从部下一览进来的行为一致
    await enemy_exist2(arg);
    era.println();
  } else {
    // 近卫层：近卫兵头 + 护卫名单（设施/四格/enemy_exist2 三段整段不走）
    era.print('近卫兵'); // 单行标题，不补空行
    era.drawLine();
    for (const cid of era.getAddedCharacters()) {
      // 遍历已加入角色：未在勇者阵营（CFLAG:1 状态 0）但是近卫
      // （EX_TALENT:1）
      if (
        (era.get(`cflag:${cid}:1`) || 0) === 0 &&
        (era.get(`ex_talent:${cid}:1`) || 0) !== 0
      ) {
        const fragments = [{ content: `[${chara_callname(cid)}] —— ` }];
        // TALENT:200-211 的素质名依次追加
        for (let t = 200; t < 224; t += 1) {
          if (era.get(`talent:${cid}:${t}`)) {
            fragments.push({
              content: String(era.get(`talentname:${t}`) ?? ''),
            });
          }
        }
        era.print(fragments); // 一人一行
      }
    }
    era.drawLine();
  }
  // 该层怪物库存十格（槽 = (arg-1)*10+100）
  const base_slot = (arg - 1) * 10 + 100;
  for (let i = 0; i < 10; i += 1) {
    const count = era.get(`item:${base_slot + i}`) || 0;
    // 暴走结算可能留下未声明编号的库存，读取名字前必须检查声明。
    if (count > 0 && era.get('itemkeys').includes(base_slot + i)) {
      era.print(
        `${pad_display(String(count), 2)}只${monstername(base_slot + i)}`,
      );
    }
  }
  // 先落一个空行再等键（同 kojo-dungeon-ravish.js 的同款用法）
  await era.printAndWait('');
}

/**
 * STATE.SHOP 的处理器：EVENTSHOP 链一次 + 「show_shop 绘制 → 等输入 →
 * usershop 分发」的循环。正常情况下永不返回（菜单是游戏的中枢，经 begin
 * 转场离开，如 100 分支的 begin(STATE.TRAIN)——#44 已接入，begin() 的
 * BeginSignal 从本循环自然上抛、由主循环接站；本模块不写 try/catch，
 * 不会吞信号，#6 硬约束）。
 *
 * @param {object} [options]
 * @param {boolean} [options.skip_eventshop] 跳过 EVENTSHOP 链——
 *   STATE.SHOP_AFTER_LOAD（读档后的进入路径）专用：技能
 *   system-flow.md:51-53「读档后不执行 EVENTSHOP」。读档回来的世界
 *   以存档数据为准，EVENTSHOP 链的两个动作（指针越界钳制 + 清 100 个
 *   道具上架位）都是「新进商店轮」的初始化，重放会给读入的数据盖掉
 *   存档时的在售状态。
 */
async function run_shop({ skip_eventshop = false } = {}) {
  if (!skip_eventshop) {
    // EVENTSHOP 链（普通档是本文件的处理器；口上总开关的 #PRI 档在
    // kojo/kojo-system.js——#PRI 先跑，见 EVENTSHOP 注册处的说明）
    await emit('EVENTSHOP');
  }
  // 商店轮每轮「换屏 + 绘制」（ADR-0009）：换屏在 show_shop 的主菜单支，
  // 道具/陷阱商店支由各商店自行换屏（#724）
  for (;;) {
    await show_shop();
    // 引擎侧：玩家点按钮（printButton 的快捷键）或直接键入编号；
    // era.input() 的返回值交 usershop 分发。
    await usershop(await era.input({ useRule: false }));
    // 分发完回 show_shop 重绘：面板切换类分支（500 等）的反馈就是这一次
    // 重绘；无效输入同路，无提示。
  }
}

/**
 * 隐藏作弊码 `maouforever` 触发的【纯净燃料加速台】（不渲染主菜单按钮，仅改纯燃料与临门一脚进度，不碰状态机开关）。
 */
async function run_cheat_console() {
  const era_exflag = require('#/era-utils/era-exflag');
  const { weapon_restore } = require('#/system/equip/weapon-restore');
  const added = () => era.getAddedCharacters().filter((id) => id > 0);
  let target_cid =
    era_flag.target > 0 && added().includes(era_flag.target)
      ? era_flag.target
      : added()[0] || 0;

  const JUEL_SLOTS = [0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 14, 15, 16, 17];
  const EXP_SLOTS = [
    0, 1, 2, 4, 5, 6, 7, 8, 10, 11, 20, 21, 22, 23, 30, 31, 32, 34, 35, 40,
    51, 52, 53, 54, 55, 59, 67, 68, 88, 110, 111, 134, 136,
  ];

  for (;;) {
    const candidates = added();
    if (target_cid <= 0 || !candidates.includes(target_cid)) {
      target_cid = candidates[0] || 0;
    }
    await change_screen();
    era.drawLine({ isSolid: true });
    era.print('【魔王永恒秘仪 / 纯净燃料加速台（maouforever）】');
    era.print(
      '说明：仅注入「纯燃料与 99% 临门一脚进度」，绝不跳关改写状态开关，所有解锁/加点/陷落/破城/抓人 100% 走原版正常流程触发。',
    );
    era.drawLine();
    era.print(
      `当前金库：${era_flag.money || 0} G | 威望：${era_exflag.prestige || 0} | 淫魔精粹：${era.get('cflag:0:9430') || 0} | 敌情密函：${era.get('cflag:0:9425') || 0}`,
    );
    if (target_cid > 0) {
      weapon_restore(target_cid);
      era.print(
        `当前选定角色：【${chara_callname(target_cid)}】（Lv.${era.get(`cflag:${target_cid}:9`) || 1} | 好感：${era.get(`cflag:${target_cid}:2`) || 0} | 体力：${era.get(`base:${target_cid}:0`) || 0}/${era.get(`maxbase:${target_cid}:0`) || 0}）`,
      );
    } else {
      era.print('当前选定角色：（暂无在城部下）');
    }
    era.drawLine();
    era.printButton(
      '注入合法军费与炼金秘材（金币 +100,000 G | 六大灵材 / 精粹 / 密函 各 +20）',
      1,
    );
    era.printButton(
      '全员体力与气力瞬间回满（全体部下 100% 回满，魔王气力超载至 150%）',
      2,
    );
    era.printButton(
      '当前角色「宝珠与好感」大礼包（各系正向宝珠 +50,000、好感度 +1,000、清空否定宝珠）',
      3,
    );
    era.printButton(
      '当前角色「全调教经验」加速包（V/A/口交/侍奉/绝顶/子宫奸/尿道等全经验 +50）',
      4,
    );
    era.printButton(
      '四界侵攻度推至「9,900 / 10,000」（临门一脚，亲自去 [109] 打最后一场触发征服与抓人）',
      5,
    );
    era.printButton(
      '麾下全军「战神附体」（全员等级 +50、永久基础攻防各 +500、体力气力上限 +2,000）',
      6,
    );
    if (candidates.length > 1) {
      era.printButton('切换当前选定的加速角色', 99);
    }
    era.drawLine();
    era.printButton('返回主菜单', 0);

    const sel = await era.input();
    if (sel === 0) {
      return;
    }
    if (sel === 1) {
      era_flag.money = (era_flag.money || 0) + 100000;
      era_exflag.legit_money = (era_exflag.legit_money || 0) + 100000;
      for (let slot = 9370; slot <= 9375; slot += 1) {
        era.set(
          `cflag:0:${slot}`,
          Math.min(999, (era.get(`cflag:0:${slot}`) || 0) + 20),
        );
      }
      era.set('cflag:0:9430', (era.get('cflag:0:9430') || 0) + 20);
      era.set('cflag:0:9425', (era.get('cflag:0:9425') || 0) + 20);
      await era.printAndWait(
        '已注入 100,000 G 合法军费，且六大炼金灵材、【淫魔精粹】与【敌情弱点密函】各 +20！（请前往 [107] 购物自然消费以解锁商店层级与实验室）',
      );
    } else if (sel === 2) {
      for (const id of era.getAddedCharacters()) {
        const max_hp = era.get(`maxbase:${id}:0`) || 1000;
        const max_mp = era.get(`maxbase:${id}:1`) || 1000;
        era.set(`base:${id}:0`, max_hp);
        if (id === 0) {
          const over_mp = Math.trunc(max_mp * 1.5);
          era.set('base:0:1', over_mp);
          era.set('cflag:0:9431', over_mp - max_mp);
        } else {
          era.set(`base:${id}:1`, max_mp);
        }
      }
      await era.printAndWait(
        '全城所有人员体力与气力已瞬间回满，魔王气力已充盈至 150%【气力超载】状态！',
      );
    } else if (sel === 3) {
      if (target_cid <= 0) {
        await era.printAndWait('当前暂无在城部下可供注入。');
        continue;
      }
      for (const j of JUEL_SLOTS) {
        era.set(
          `juel:${target_cid}:${j}`,
          (era.get(`juel:${target_cid}:${j}`) || 0) + 50000,
        );
      }
      era.set(`juel:${target_cid}:100`, 0);
      era.set(
        `cflag:${target_cid}:2`,
        (era.get(`cflag:${target_cid}:2`) || 0) + 1000,
      );
      await era.printAndWait(
        `已为【${chara_callname(target_cid)}】注入全系正向宝珠各 +50,000、好感度 +1,000 并清空否定宝珠！（请前往 [105] 点 [888] 一键加点，或进 [100] 调教做 1 回合正常结算以触发陷落与剧情）`,
      );
    } else if (sel === 4) {
      if (target_cid <= 0) {
        await era.printAndWait('当前暂无在城部下可供注入。');
        continue;
      }
      for (const e of EXP_SLOTS) {
        era.set(
          `exp:${target_cid}:${e}`,
          (era.get(`exp:${target_cid}:${e}`) || 0) + 50,
        );
      }
      await era.printAndWait(
        `已为【${chara_callname(target_cid)}】注入全系调教经验各 +50！（进 [100] 调教正常完成 1 回合结算，即可原生判定【M性向】【荡唇】【子宫口弛缓】等特殊素质觉醒）`,
      );
    } else if (sel === 5) {
      await change_screen();
      era.drawLine();
      era.print(
        '请选择要推至「9,900 / 10,000（临门一脚）」的界域（之后请亲自去 [109] 侵略出兵打最后一场以原生触发王女入狱与地牢扩编）：',
      );
      era.drawLine();
      era.printButton(
        `人间界（当前：${era_flag.human_realm_invasion || 0}/10000）➔ 推至 9,900`,
        1,
      );
      era.printButton(
        `精灵领域（当前：${era_flag.elf_realm_invasion || 0}/20000）➔ 推至 19,900`,
        2,
      );
      era.printButton(
        `龙之山脉（当前：${era_flag.dragon_realm_invasion || 0}/35000）➔ 推至 34,900`,
        3,
      );
      era.printButton(
        `天界（当前：${era_flag.heaven_invasion || 0}/50000）➔ 推至 49,900`,
        4,
      );
      era.printButton('四界侵攻度全部推至临门一脚（差100点满）', 5);
      era.drawLine();
      era.printButton('取消返回', 0);
      const r_sel = await era.input();
      if (r_sel === 1 || r_sel === 5) {
        era_flag.human_realm_invasion = Math.max(
          era_flag.human_realm_invasion || 0,
          9900,
        );
      }
      if (r_sel === 2 || r_sel === 5) {
        era_flag.elf_realm_invasion = Math.max(
          era_flag.elf_realm_invasion || 0,
          19900,
        );
      }
      if (r_sel === 3 || r_sel === 5) {
        era_flag.dragon_realm_invasion = Math.max(
          era_flag.dragon_realm_invasion || 0,
          34900,
        );
      }
      if (r_sel === 4 || r_sel === 5) {
        era_flag.heaven_invasion = Math.max(
          era_flag.heaven_invasion || 0,
          49900,
        );
      }
      if (r_sel >= 1 && r_sel <= 5) {
        await era.printAndWait(
          '选定界域侵攻度已推至 9,900 / 10,000！现在去 [109] 侵略出兵一次即可原汁原味触发征服演出与王女俘虏入城。',
        );
      }
    } else if (sel === 6) {
      for (const id of era.getAddedCharacters()) {
        era.set(`cflag:${id}:9`, (era.get(`cflag:${id}:9`) || 1) + 50);
        era.set(`cflag:${id}:13`, (era.get(`cflag:${id}:13`) || 0) + 500);
        era.set(`cflag:${id}:14`, (era.get(`cflag:${id}:14`) || 0) + 500);
        const next_hp = (era.get(`maxbase:${id}:0`) || 1000) + 2000;
        const next_mp = (era.get(`maxbase:${id}:1`) || 1000) + 2000;
        era.set(`maxbase:${id}:0`, next_hp);
        era.set(`base:${id}:0`, next_hp);
        era.set(`maxbase:${id}:1`, next_mp);
        if (id === 0) {
          const over_mp = Math.trunc(next_mp * 1.5);
          era.set('base:0:1', over_mp);
          era.set('cflag:0:9431', over_mp - next_mp);
        } else {
          era.set(`base:${id}:1`, next_mp);
        }
        weapon_restore(id);
      }
      await era.printAndWait(
        '麾下全军已完成「战神附体」强化（全员等级 +50、永久基础攻防 +500、体力气力上限 +2,000）！',
      );
    } else if (sel === 99 && candidates.length > 1) {
      await change_screen();
      era.drawLine();
      era.print('请选择要加速培养的目标角色：');
      era.drawLine();
      for (const id of candidates) {
        era.printButton(
          `${chara_callname(id)}（Lv.${era.get(`cflag:${id}:9`) || 1} | 好感：${era.get(`cflag:${id}:2`) || 0}）`,
          id,
        );
      }
      era.drawLine();
      era.printButton('取消返回', 0);
      const picked = await era.input();
      if (candidates.includes(picked)) {
        target_cid = picked;
        if (is_trainable(picked)) {
          era_flag.target = picked;
        }
      }
    }
  }
}

// usershop 一并导出（#130）：引擎的 input() 只送达已打印按钮的快捷键。
// #395 起 [101]-[888] 大部分分支已配上按钮（page-main-menu.js 的指令面板
// 段，渲染与分发全部真身）；仍无按钮的是 498/499（名字按钮随角色数据
// 工单）、52x（阶层信息，楼层总览段的 [520]-[530] 已打）与 7788（隐藏
// 调试入口，界面本就不印它）——这些分支的分发行为只能经直接调用测试，
// 不经输入通道。
module.exports = { run_shop, usershop, show_floor, run_cheat_console };
