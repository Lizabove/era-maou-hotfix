/**
 * @file 道具商店（issue #399 / N15 段 3）。
 *
 * == 购买流程（EraElectron 没有内置的商品列表命令与购买回调，本文件自备） ==
 *
 * 商店列出 ITEMSALES 不为 0 的商品（名字 + 价格），点编号即买。点中之后
 * 普通商品依次做五步；即用服务不预入库，只在选人并生效后按实价结算。
 *
 *   1. 检查 ITEMSALES:BOUGHT 与 ITEMPRICE:BOUGHT（不满足则无声退回输入）；
 *   2. BOUGHT = 选中编号；
 *   3. ITEM:BOUGHT += 1（先给货）；
 *   4. MONEY -= ITEMPRICE:BOUGHT（先扣钱）；
 *   5. 调 event_buy（买/退都在这上面做——记账用的单价与扣款用的 ITEMPRICE
 *      同值，逐条与 yml/Item.yml 的 price 对过）。
 *
 * 本文件把它拆成两块：
 *
 *   - `print_shopitem()`＝列货（绘制半）；
 *   - `purchase(item_id)`＝上面五步（含 ITEMSALES/MONEY 两个校验、先给货
 *     先扣钱、再调 `event_buy`），由商店轮的输入分发调用（`BOUGHT >= 0`
 *     时编号 0-99 的输入走这里，其余交 page-shop.js 的 usershop——可购
 *     编号上限 100，见 SHOP_ITEM_COUNT）。
 *
 * == 有意偏离（逐条注明依据） ==
 *
 * 1. **TFLAG:15（进店时暂存所持金）改放模块内暂存**。据点期没有 tflag
 *    表（beginTrain 建、endTrain 删；page-shop-trap.js 的实测），
 *    写二段直接抛 key error。它只在一次购买交互内被读写（取消时把 MONEY
 *    还原到进店时的值），不需要进存档，故放在模块级的 `temp_money`；
 *    item_shop 每次绘制都会重置它，即「每进一次商店重新保存一次」。
 * 2. **ISASSI 判断条件精简**（三处 `ISASSI:COUNT == 1` 检查）。ISASSI
 *    是角色 CSV 的独立字段，本作全部 Chara CSV 都没写、也没有任何赋值
 *    路径（与 #339 在 stronghold/sale.js 的查实同一结论），故
 *    「在岗助手持调合/秘密知识」两段恒不达：`M` 只由魔王自己的素质决定。
 *    保留这些条件会读一个没有落点的变量，精简为注释。
 * 3. **输入循环由 ere 侧承担**。商店的输入改由 page-shop.js 的商店轮 +
 *    本文件内部的 `await era.input()` 循环承担，重绘时机定为「整屏重绘」
 *    （与 #396 陷阱商店同样的偏离，玩家可见差异是商店头两段一并重画）。
 */

'use strict';

// 【悬赏 2026-10-24 P1】事件上报
const { quest_report } = require('#/system/quest-bus');
const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { trap_price } = require('#/dungeon/dungeon-trap');
// 【0.5.0 商店五级解锁】累计消费 + 分级表（需求 3）
const { add_spend, is_locked, progress_text } = require('#/system/shop-unlock');
const { game } = require('#/facade/game');
const { chara } = require('#/facade/chara');
const { item_detox } = require('#/system/equip/item-detox');
const {
  filter_medicine_targets,
  get_medicine_need_summary,
  evaluate_medicine_target,
} = require('#/system/equip/medicine-target-filter');
const { life_list, resolve_life_list_cid } = require('#/page/page-life-list');
const { change_screen } = require('#/page/components/screen-change');
const { chara_callname } = require('#/utils/callname-utils');
const { pad_display } = require('#/utils/display-width'); // #577：对齐补位 NBSP 化
const { print_button_grid } = require('#/utils/button-grid');
const { item_help } = require('#/utils/hover-help');
// 淫纹刻绘（本移植新增的授予入口，见 `YIN_MARK_ITEM`）
const { choose_yin_site, engrave_yin, can_engrave, yin_timer } = require('#/system/train/wish-mark');
// 【2026-10-23】研究职种的熟练度 → 知识系道具折扣（拍板）
const {
  ptj_discount_applies,
  ptj_knowledge_discount,
} = require('#/system/bank-ptj');
// 【2026-10-23】经验值道具买完当场升级（见 use_exp_item 的注释）
const { lvup, get_current_stage_lv_cap } = require('#/dungeon/dungeon-lvup');
const { log_caught_error } = require('#/utils/safe-catch');
const { emit_shop_ui } = require('#/utils/subpage-ui-payload');
const { with_deferred_flush } = require('#/utils/text-style');

/**
 * 金额单位：价格与状态行按「数值 + pts.」显示（位置在后，如
 * 「(所持金：800 pts.)」）。游戏自写的文案（如「加上2025点金钱」）带的是
 * 字面量「点」，与本常数无关。
 */
const MONEY_UNIT = 'G';

/** 标签行染色的颜色名 */
const LIGHT_SALMON = 'LightSalmon';

/** 单帧跨屏商店提示（change_screen 重绘时不丢失，消费一次即清空） */
let pending_shop_notice = null;

const PURCHASE_SPECIAL_NOTICE = {
  54: '已掌握【淫魔知识】，可在本页选购淫魔的陷阱。',
  56: '已掌握【魔虫知识】，部分陷阱得到强化。',
  57: '已掌握【工程知识】，可建造重型魔导攻城器械。',
};

/**
 * 写入商店单帧反馈提示，供下一次重绘时在货架上方展示。
 * @param {string} text 提示文本
 * @param {string} [color='#80ff00'] 高亮色
 */
function set_shop_notice(text, color = '#80ff00') {
  pending_shop_notice = text ? { text, color } : null;
}

/** 退出商店或切入其他商店标签页时清空残留的单帧提示。 */
function clear_shop_notice() {
  pending_shop_notice = null;
}

/** 消费并输出一次待展示的商店反馈提示。 */
function flush_shop_notice() {
  if (!pending_shop_notice) return;
  const { text, color } = pending_shop_notice;
  pending_shop_notice = null;
  era.print([{ content: `▶ ${text}`, color }]);
}

/** 生成单件购买成交后的反馈文案。 */
function purchased_notice(bought, price) {
  if (PURCHASE_SPECIAL_NOTICE[bought]) {
    return PURCHASE_SPECIAL_NOTICE[bought];
  }
  if (bought >= 92 && bought <= 95) {
    return `已购置 1 台【${item_name(bought)}】（花费 ${price} ${MONEY_UNIT}）。`;
  }
  return `已购买【${item_name(bought)}】（花费 ${price} ${MONEY_UNIT}）。`;
}

/**
 * 商店的「在售商品」分类过滤（点两个「一览」标题切换）。
 *   - 'all'：两段都列；
 *   - 'normal'：只列可反复使用的调教道具（知识、装备、尿道件都算这一类）；
 *   - 'consumable'：只列买来会用掉的消耗品。
 * 只过滤下面的**在售列表**，上方「持有道具」两段是库存速览，不跟着变。
 */
let shop_filter = 'all';

/** 消耗品：买来会用掉/数量减少的道具号（其余在售品归「调教道具」一侧） */
const CONSUMABLE_IDS = new Set([
  24, 25, 26, 27, 28, 29, 30, 31, 33, 34, 35, 40, 41, 44, 45, 46,
]);

/** 两个过滤按钮的编号（避开商品 0-99 与切店 997-999） */
const FILTER_CONSUMABLE_ACC = 995;
const FILTER_NORMAL_ACC = 996;

/** @returns {'all'|'normal'|'consumable'} 当前过滤 */
function get_shop_filter() {
  return shop_filter;
}

/** @param {'all'|'normal'|'consumable'} value */
function set_shop_filter(value) {
  shop_filter = value;
}

/** 退出/切店时复位（再进店从「全部」开始） */
function reset_shop_filter() {
  shop_filter = 'all';
}

/** TALENT 读数缺省处理（#13：未声明下标读回 undefined，按 0 计） */
function talent(cid, idx) {
  return era.get(`talent:${cid}:${idx}`) || 0;
}

/**
 * 在售标志段：clear_shop 清全段，page-shop.js 的 EVENTSHOP 链只清 0-99。
 * 上界是开区间 300。
 */
const SALES_COUNT = 300;

/**
 * clear_shop：把可购道具位清空（ITEMSALES:0-299 = 0）。
 *
 * 本文件不调用它；调用点全在 page-shop.js：show_shop 每轮重绘前一次，
 * usershop 退出（999）与切换商店（998/997）时各一次，见该文件的注释。
 */
function clear_shop() {
  for (let i = 0; i < SALES_COUNT; i += 1) {
    era.set(`itemsales:${i}`, 0);
  }
}

/** 初始在售位的上界（开区间 24） */
const BASE_SALES_COUNT = 24;

/** 围裙、电极接头、拘束衣スーツ（已在 0-23 段内，有意再写一遍） */
const EXTRA_NON_CONSUMABLES = [19, 21, 23];

/** ビデオカメラ・搾乳器・肛珠（写在「已持有下架」**之前**） */
const ALWAYS_NON_CONSUMABLES = [6, 17, 20];

/** 消耗系道具（无前置条件的一段） */
const CONSUMABLES = [24, 25, 34, 35];

/** ビデオテープ（要持有摄像机 ITEM:6） */
const VIDEO_TAPE = 28;

/** 调合知识（TALENT:MASTER:55）点亮的药品系 */
const BLEND_ITEMS = [26, 27, 29, 31, 40, 41];

/** 营养剂：与药品系同条件，两处条件有意不合并（既有行为） */
const NUTRITION = 30;

/** 【调合知识】素质编号（TALENT:MASTER:55） */
const BLEND_TALENT = 55;
/** 【秘密知識】素质编号（TALENT:MASTER:325） */
const SECRET_TALENT = 325;
/** 【魅力鳞甲】素质编号（TALENT:MASTER:91，ラブダイナミックス的下架条件） */
const LOVE_DYNAMICS_TALENT = 91;

/**
 * 秘密アイテム（33）—— AM 是 `WG电池`：原版 `CSV/Item.csv:35` 写作
 * `;33,WG电池,100000,;キャラの寿命を延ばす`，**开头那个 `;` 把它注释掉了**。
 * 本 MOD 把它启用（门 = 秘密知識 TALENT:MASTER:325）。本表原本跟着 AM 一起
 * 没有 33 ⇒ `ITEMPRICE:33` 缺号回落 0，而 `USE_REFUNDS[33]` 是 100000 ——
 * 那就是「白拿 10 万」（本轮残留①）。已按 AM 原值把 33 补进 `yml/Item.yml`。
 */
const SECRET_ITEM = 33;

/** 各消耗品的持有上限（持有 >= 99 下架） */
const STOCK_LIMITED = [24, 25, 26, 27, 28, 34, 35];
const STOCK_LIMIT = 99;

/**
 * 尿道系工具（32 尿道导管 / 43 尿道探针 / 36 尿道振动棒）。
 *
 * **本移植新增**：魔王原版没有尿道系（`Item.csv` 本身就跳过 32/33/36）。
 * 三条工具是可重复使用的**非消耗品**，无前置素质条件、持有即下架
 * （与 0-23 段的非消耗品同规则）。33 号不可用 —— 上面的 `SECRET_ITEM`
 * 已引用它。详见 `system/train/com-urethra.js` 的文件头。
 */
const URETHRA_TOOLS = [32, 43, 36];

/**
 * 淫纹刻绘（**本移植新增**，操作者 2026-10-16 修订决策②「淫纹也做」的授予入口）。
 *
 * AM 的淫纹授予源是它独有的「**愿望系统**」（`EVENT_WISH`，花愿望点数）——
 * 本作没有愿望系统，按决策⑦「机制倾向魔王」**改由商店道具授予**：
 * 买一件 → 选一个角色 → 该角色被刻上一级淫纹（首次即 Lv2，上限 5）。
 * 与 `USE_ITEMS` 家族同规则（买了立刻选「让谁使用」），可重复购买直到满级。
 * 数值与规则见 `system/train/wish-mark.js`（AM `EVENT_WISH.ERB` / `SYSTEM.ERB`）。
 *
 * 价格 30000 是**本移植自定**（AM 的愿望点数没有可直接换算的价格；取与
 * 「魅力鳞甲/【魔界知识】100000」「【调合知识】40000」同一量级的服务价）。
 */
const YIN_MARK_ITEM = 45;

/** 好感测定仪（持有即下架） */
const LOVE_METER = 37;
/** ラブダイナミックス */
const LOVE_DYNAMICS = 38;
/** 秘密知识道具 */
const SECRET_KNOWLEDGE_ITEM = 39;
/** 调合知识道具 */
const BLEND_KNOWLEDGE_ITEM = 42;
/** 技巧等级道具 */
const TECHNIQUE_ITEM = 52;
/** 经验值道具 */
const EXP_ITEM = 53;

/** 技巧等级上限（`ABL:MASTER:12 >= 10`） */
const TECHNIQUE_MAX = 10;

/**
 * 肛用振动棒（47）＝**买一次就解锁的持有型道具**，不是消耗品。
 *
 * 依据：AM 的道具门是 `@COM_ABLE33` 的 `SIF ITEM:肛用振動棒 == 0 → RETURN 0`，
 * 而 `@COM33`（`COMF33_アナルバイブ.ERB:95-182`）只是**着脱 toggle** ——
 * 装上/拔出都不扣持有数，持有 1 件即可永久使用。
 *
 * 操作者 2026-10-21 口径：「买了就解锁，买了之后从商店里消失，只需要买一次」。
 * ⇒ 两条落点：
 *   ① `saleitem_check` —— 持有即下架（不再恒置 `ITEMSALES:47 = 1`），并把
 *      老档囤到的多件钳回 1（那段每次绘制都跑，不依赖再买一次）；
 *   ② `event_buy` —— 成交后把持有数**钉成 1** 并当场下架。
 * 与 32/36/43（尿道系工具）同属「持有即下架」族，差别只在多一道钳位。
 */
const ANAL_VIBE_ITEM = 47;

/** 难度档（FLAG:5）里不出售ラブダイナミックス的两档 */
const HARD_LEVELS = [3, 4];

/**
 * 魔王的调合知识是否成立（M 的初值）。
 *
 * 遍历全部角色的助手段判的是
 * `CFLAG:COUNT:1 >= 1 && ISASSI:COUNT == 1`（在岗的助手）持有调合/秘密
 * 知识——ISASSI 在本作恒 0（文件头第 2 条），三段恒不达，故 M 只看魔王。
 * @param {number} talent_id 素质编号（调合知识 / 秘密知识）
 * @returns {boolean}
 */
function master_has(talent_id) {
  return talent(0, talent_id) !== 0;
}

/**
 * saleitem_check：点亮本商店的在售位。
 *
 * 置位顺序即覆盖顺序（后写覆盖先写）：初始 0-23 → 三件非消耗品 → 营养剂
 * （调合知识）→ 三件无条件非消耗品 → 已持有的非消耗品下架 → 消耗品与
 * 录像带 → 药品系（调合知识）→ 秘密アイテム（秘密知识）→ 消耗品持有
 * 上限 → 器材与素质道具的逐个条件。
 *
 * @returns {number} 0（无显式返回值）
 */
function saleitem_check() {
  // 初始在售
  for (let i = 0; i < BASE_SALES_COUNT; i += 1) {
    era.set(`itemsales:${i}`, 1);
  }
  // 围裙、电极接头、拘束衣スーツ（0-23 段已含，有意再写一遍）
  for (const id of EXTRA_NON_CONSUMABLES) {
    era.set(`itemsales:${id}`, 1);
  }
  // 【2026-10-18 操作者拍板】上架两件与调教指令绑定的道具：
  //   46 筋弛缓剂 **500pt**（COM168 的持有门是这轮加的，消耗品、可反复购买）
  //   47 肛用振动棒 **5000pt**（COM164，装着型、**不消耗**）
  //   ⚠ 它们都 **> BASE_SALES_COUNT(24)**，不在「初始 0-23 在售」的循环里，
  //   所以必须在这里显式置 1；价格走 `Item.yml` 的 `price`（引擎读成 `itemprice:<id>`）。
  era.set('itemsales:46', 1);
  // 47 不是消耗品：**持有即下架、只卖一次**（见 `ANAL_VIBE_ITEM` 的注释）。
  // 2026-10-21 修：旧写法恒 `= 1`，于是买完还在货架上、可以反复买，
  // 持有数一路涨到 2、3 件 —— 玩家会把它当成可囤的消耗品。
  // 老档里已经囤到多件的，在这里收敛成 1（本作没有任何地方读它的计数：
  // `has_anal_toy()` 只判 >0，`anal_toy_count()` 数是 2/20/3 三件、不含 47）。
  if ((era.get(`item:${ANAL_VIBE_ITEM}`) || 0) > 1) {
    era.set(`item:${ANAL_VIBE_ITEM}`, 1);
  }
  era.set(
    `itemsales:${ANAL_VIBE_ITEM}`,
    (era.get(`item:${ANAL_VIBE_ITEM}`) || 0) > 0 ? 0 : 1,
  );
  // 价格**显式写一遍**：`itemprice` 跟存档走（老档里 46 还是 AM 原值 2000），
  // 光改 `Item.yml` 的 `price` 对已经存在的存档不生效 ⇒ 在这里兜底覆盖。
  era.set('itemprice:46', 750);
  era.set('itemprice:47', 7500);
  for (const [k, v] of Object.entries({ ...SIMPLE_LEDGER, ...PLURAL_PRICES, ...USE_REFUNDS })) {
    const id_num = Number(k);
    if (id_num >= 0 && id_num <= 47 && id_num !== 33 && id_num !== 45) {
      era.set(`itemprice:${id_num}`, v);
    }
  }

  // 营养剂：调合知识（主人或助手的素质）
  era.set(`itemsales:${NUTRITION}`, 0);
  if (master_has(BLEND_TALENT)) {
    era.set(`itemsales:${NUTRITION}`, 1);
  }

  // 三件无条件非消耗品
  for (const id of ALWAYS_NON_CONSUMABLES) {
    era.set(`itemsales:${id}`, 1);
  }

  // 已持有的非消耗品下架（持有 >= 1 即下架，且异常多件囤积自动钳位回 1）
  for (let i = 0; i < BASE_SALES_COUNT; i += 1) {
    const owned = era.get(`item:${i}`) || 0;
    if (owned > 1) {
      era.set(`item:${i}`, 1);
    }
    if (owned >= 1) {
      era.set(`itemsales:${i}`, 0);
    }
  }

  // 消耗品与录像带
  for (const id of CONSUMABLES) {
    era.set(`itemsales:${id}`, 1);
  }
  if (era.get('item:6') || 0) {
    era.set(`itemsales:${VIDEO_TAPE}`, 1);
  }

  // 尿道系工具（本移植新增）：非消耗品，无前置条件，持有 >= 1 即下架并钳位
  for (const id of URETHRA_TOOLS) {
    const owned = era.get(`item:${id}`) || 0;
    if (owned > 1) {
      era.set(`item:${id}`, 1);
    }
    era.set(`itemsales:${id}`, owned >= 1 ? 0 : 1);
  }

  // 淫纹刻绘（本移植新增的授予入口，见 `YIN_MARK_ITEM` 的注释）：
  // 它是**服务**不是持有品 ⇒ 恒上架（可反复购买直到满级 5），不受持有数影响。
  era.set(`itemsales:${YIN_MARK_ITEM}`, 1);

  // 药品系道具：同「调合知识」条件
  for (const id of [...BLEND_ITEMS, NUTRITION]) {
    era.set(`itemsales:${id}`, 0);
  }
  if (master_has(BLEND_TALENT)) {
    for (const id of BLEND_ITEMS) {
      era.set(`itemsales:${id}`, 1);
    }
    // 营养剂在药品系那段之外单独置 1（既有行为，有意不合并）
    era.set(`itemsales:${NUTRITION}`, 1);
  }

  // 秘密アイテム
  era.set(`itemsales:${SECRET_ITEM}`, 0);
  if (master_has(SECRET_TALENT)) {
    era.set(`itemsales:${SECRET_ITEM}`, 1);
  }

  // 消耗品持有上限
  for (const id of STOCK_LIMITED) {
    if ((era.get(`item:${id}`) || 0) >= STOCK_LIMIT) {
      era.set(`itemsales:${id}`, 0);
    }
  }

  // 好感测定仪（持有即下架）
  era.set(`itemsales:${LOVE_METER}`, 1);
  if (era.get(`item:${LOVE_METER}`) || 0) {
    era.set(`itemsales:${LOVE_METER}`, 0);
  }

  // ラブダイナミックス（已持有素质 或 HARD/POWERFUL 难度 → 下架）
  era.set(`itemsales:${LOVE_DYNAMICS}`, 1);
  if (talent(0, LOVE_DYNAMICS_TALENT) === 1) {
    era.set(`itemsales:${LOVE_DYNAMICS}`, 0);
  }
  const difficulty = era.get('flag:5') || 0;
  if (HARD_LEVELS.includes(difficulty)) {
    era.set(`itemsales:${LOVE_DYNAMICS}`, 0);
  }

  // 秘密知识道具
  era.set(`itemsales:${SECRET_KNOWLEDGE_ITEM}`, 1);
  if (talent(0, SECRET_TALENT) === 1) {
    era.set(`itemsales:${SECRET_KNOWLEDGE_ITEM}`, 0);
  }

  // 调合知识道具
  era.set(`itemsales:${BLEND_KNOWLEDGE_ITEM}`, 1);
  if (talent(0, BLEND_TALENT) === 1) {
    era.set(`itemsales:${BLEND_KNOWLEDGE_ITEM}`, 0);
  }

  // 技巧等级道具（上限 10，且不超过堕とした人数 + 2）
  era.set(`itemsales:${TECHNIQUE_ITEM}`, 1);
  const technique = era.get('abl:0:12') || 0;
  if (technique >= TECHNIQUE_MAX || technique > (era.get('flag:30') || 0) + 1) {
    era.set(`itemsales:${TECHNIQUE_ITEM}`, 0);
  }

  // 经验值道具（无条件）
  era.set(`itemsales:${EXP_ITEM}`, 1);

  // 【0.5.0 需求 3】五级解锁：**未解锁的那一级整片不出现**（不是灰掉）。
  // 放在本函数最后统一收口——前面二十几段各自置 1/0，这里只负责「按级别再关一次」，
  // 之后的任何早期 return 都不会绕过它。表外编号恒不锁（保旧行为，见 shop-tiers.js）。
  for (let id = 0; id <= 56; id += 1) {
    if (is_locked(id)) {
      era.set(`itemsales:${id}`, 0);
    }
  }
}

/** %ITEMNAME:id%（Item.yml 登记名） */
function item_name(id) {
  return era.get(`itemname:${id}`) ?? '';
}

/** %ITEMPRICE:id%（Item.yml 的 price，缺号回落 0）；知识类吃研究折扣 */
const SIEGE_DEFAULT_PRICES = { 57: 100000, 92: 15000, 93: 35000, 94: 80000, 95: 120000 };
function item_price(id) {
  let base = era.get(`itemprice:${id}`) || SIEGE_DEFAULT_PRICES[id] || 0;
  try {
    if (
      (id === 57 || (id >= 92 && id <= 95)) &&
      require('#/system/expedition-boss-perks').has_expedition_perk(2, false)
    ) {
      base = Math.max(1, Math.floor(base * 0.85));
    }
  } catch (_) {
    log_caught_error('page/page-item-shop:item_price', _);
  }
  try {
    if (
      id >= 60 &&
      id <= RING_ITEM &&
      require('#/chara/maou-sovereign-talent').has_maou_talent('4B')
    ) {
      base = Math.max(1, Math.floor(base * 0.8));
    }
  } catch (_) {
    log_caught_error('page/page-item-shop:item_price', _);
  }
  if (!ptj_discount_applies(id)) return base;
  // 研究熟练度越高越便宜（满 100 = 7 折）；显示与扣款共用这一处
  return Math.floor(base * ptj_knowledge_discount());
}

/**
 * 一段「持有道具」网格（第一段 / 第二段）。
 *
 * 排布：持有 0 个的道具不占格，每格 `[正文补到 width 显示宽度]`，
 * 每满 5 格换行，段尾未满行再补一次换行；一段一格都没有时不补（0 % 5 == 0）。
 *
 * @param {number} start 段起点（含）
 * @param {number} end 段终点（不含）
 * @param {(id: number) => string} text 格子正文（两段的宽度与后缀不同）
 * @param {number} width 格子正文的填充宽度
 * @param {number[]} [skip] 段内跳过的序号（第二段跳过 29-31）
 * @returns {string[]} 逐行文本（每行一次 print）
 */
function item_grid_rows(start, end, text, width, skip = [], with_help = false) {
  const rows = [];
  let row = with_help ? [] : '';
  let column = 0;
  for (let id = start; id < end; id += 1) {
    if (skip.includes(id)) {
      continue;
    }
    const count = era.get(`item:${id}`) || 0;
    if (count === 0) {
      continue;
    }
    const content = `[${pad_display(text(id), width)}]`;
    if (with_help) row.push({ content, title: item_help(id) });
    else row += content;
    column += 1;
    if (column % GRID_COLUMNS === 0) {
      rows.push(row);
      row = with_help ? [] : '';
    }
  }
  if (column % GRID_COLUMNS > 0) {
    rows.push(row);
  }
  return rows;
}

/** 每行几格 */
const GRID_COLUMNS = 5;

/** 第一段的格子宽度（10 字符左对齐） */
const FIRST_GRID_WIDTH = 10;
/** 第二段的格子宽度（20 字符左对齐） */
const SECOND_GRID_WIDTH = 20;

/** 第一段的上界（开区间 38 —— 含 37 好感测定仪，持有型非消耗品） */
const FIRST_GRID_END = 38;

/**
 * 第一段（非消耗品段）里被跳过的序号 24-36。
 *
 * 这一段扫 0 到 38：24-36 属第二段，故用「区间 + 例外」摘掉；37 好感测定仪
 * 是**持有型非消耗品**（买了不消失、持有即下架，见 `LOVE_METER`），它落在
 * 24-43 的 id 区间里却该显示在第一段，于是被留在扫描面内。
 */
const FIRST_GRID_SKIP = [24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36];

/** 第二段的上界（开区间 44 —— 覆盖 36 尿道振动棒 / 43 尿道探针） */
const SECOND_GRID_START = 24;
const SECOND_GRID_END = 44;
/** 第二段里被跳过的序号：29-31 与 37（37 归第一段，不重复画） */
const SECOND_GRID_SKIP = [29, 30, 31, LOVE_METER];

/**
 * 列货：把在售商品（ITEMSALES 不为 0，标签 + 价格）列成按钮，accelerator ＝
 * 道具序号——点中即进购买流程（page-shop.js 的购物段把 0-99 的输入交给
 * purchase）。
 *
 * 扫描面是引擎的 itemkeys（Item.yml 的登记序号全集，dev-guides/09-static.md
 * 「itemkeys」条），按序号升序；**价格用 ITEMPRICE**（购买流程的校验与
 * 扣款都用它，见文件头），单位取配置的 `pts.`（MONEY_UNIT）。按钮不禁用：
 * 买不起的商品也能点，回应是无声退回输入（引擎「判定失败 → 重新输入」
 * 的既定行为）——用 disabled 表达买不起会把这个无声语义变成不可达。
 * @param {'all'|'normal'|'consumable'} [filter] 分类过滤（缺省全部；陷阱商店
 *   复用本函数时传缺省，不受道具店过滤影响）
 */
function print_shopitem(mode) {
  // 【2026-10-25 操作者要求】不再用「调教道具一览 / 消耗型一览」两个过滤按钮
  // （原 996/995），改成**主菜单那样的分段**：把在售的道具按「调教道具」与
  // 「消耗品」两段直接铺开，各带一行白字标题。玩家一眼能看全，少两次点击。
  const ids = (era.get('itemkeys') || []).slice().sort((a, b) => a - b);
  const normal = [];
  const consumable = [];
  const uiNormal = [];
  const uiConsumable = [];
  const money = era_flag.money || 0;
  for (const id of ids) {
    if (!(era.get(`itemsales:${id}`) || 0)) continue;
    if (mode === 'trap' && (id < 54 || (id >= 92 && id <= 95))) continue;
    if (mode === 'siege' && id !== 57 && (id < 92 || id > 95)) continue;
    const name = item_name(id);
    const price = item_price(id);
    const baseTooltip = item_help(id) || '';
    const need = USE_ITEMS.includes(id) ? get_medicine_need_summary(id) : null;
    const tooltip =
      need && need.tooltipLine
        ? baseTooltip
          ? `${baseTooltip}\n${need.tooltipLine}`
          : need.tooltipLine
        : baseTooltip;
    const cellLabel =
      need && need.count > 0
        ? `${name}（${price}${MONEY_UNIT} · ${need.count}人需要）`
        : `${name}（${price}${MONEY_UNIT}）`;
    const cell = [id, cellLabel, { title: tooltip }];
    const uiEntry = {
      acc: id,
      id,
      name,
      price,
      priceText: `${price}${MONEY_UNIT}`,
      owned: era.get(`item:${id}`) || 0,
      affordable: money >= price,
      tooltip,
      ...(need ? { note: need.badgeText } : {}),
    };
    if (CONSUMABLE_IDS.has(id)) {
      consumable.push(cell);
      uiConsumable.push(uiEntry);
    } else {
      normal.push(cell);
      uiNormal.push(uiEntry);
    }
  }
  const section = (title, list) => {
    if (list.length === 0) return;
    era.print([{ content: `${'\u3000'}▌${title}`, fontWeight: 'bold' }]);
    print_button_grid(list, 3);
  };
  if (normal.length === 0 && consumable.length === 0) {
    era.print('（这一类的货现在没有摆在架上）');
    return [];
  }
  const is_trap_mode =
    mode === 'trap' ||
    (era_flag.bought || 0) >= 54 ||
    (normal.length > 0 && normal.every(([id]) => id >= 54));
  const normalTitle =
    mode === 'siege'
      ? '攻城器械与工程学'
      : is_trap_mode
        ? '迷宫陷阱与知识'
        : '调教道具';
  section(normalTitle, normal);
  section('消耗品', consumable);
  const uiSections = [];
  if (uiNormal.length > 0) uiSections.push({ title: normalTitle, items: uiNormal });
  if (uiConsumable.length > 0) uiSections.push({ title: '消耗品', items: uiConsumable });
  return uiSections;
}

/**
 * TFLAG:15（进店时暂存所持金）的 ere 落点：据点期没有 tflag 表，改用
 * 模块内暂存（文件头第 1 条）。item_shop 每次绘制都重置它，购买流程的
 * 普通商品取消路径（event_buy/buy_plural 的退还）读它。
 */
let temp_money = 0;

/** TFLAG:15 的读数（测试与 event_buy 的退还路径用） */
function get_temp_money() {
  return temp_money;
}

/**
 * TFLAG:15 = MONEY（进店时暂存所持金）：两个商店在各自绘制时各存一次
 * （文件头第 1 条）。
 */
function snapshot_money() {
  temp_money = era_flag.money;
}

/**
 * item_shop：道具商店的绘制半 + 提示行。
 *
 * 由 page-shop.js 的 show_shop（BOUGHT 0-53 时跳过主菜单直接进店）调用，
 * 整个接管本轮。购买本身不在这里：ere 侧的购买落在 page-shop.js 商店轮的
 * 输入分发（文件头第 3 条）。
 *
 * @returns {Promise<number>} 0（无显式返回值）
 */
async function item_shop() {
  // 每轮绘制前换屏：画面上只有当前这一屏（ADR-0009）
  await change_screen();
  with_deferred_flush(() => {
  // 本屏的分隔线走实线（page-shop-trap.js 同款近似）
  era.print('黑市商人');
  era.print('《可以购买用于调教的物品》');
  era.drawLine({ isSolid: true }); // 实线分隔
  // 日期行（DAY+1 日 午前|午后）
  era.print(
    `${era_flag.day_count + 1}日${era_flag.time === 0 ? ' 午前' : ' 午后'}`,
  );
  era.print(`[所持金：${era_flag.money}点]`);
  // 【0.5.0 需求 3】解锁进度一行：让「攒钱开门」变成看得见的目标
  era.print(progress_text());

  // 标签行染色（LightSalmon）
  era.print([
    { content: `[技巧Lv:${era.get('abl:0:12') || 0}]`, color: LIGHT_SALMON },
  ]);
  // 【2026-10-25 操作者要求】原 996「调教道具一览」过滤按钮已删——
  //   列货改成下方两段直铺（调教道具 / 消耗品），不再需要切分类。
  // 第一段（持有道具，0-23 与 37）
  for (const row of item_grid_rows(
    0,
    FIRST_GRID_END,
    (id) => item_name(id),
    FIRST_GRID_WIDTH,
    FIRST_GRID_SKIP,
    true,
  )) {
    era.print(row);
  }

  // 【2026-10-25】原 995「消耗型调教道具一览」过滤按钮已删：列货改成两段直铺
  // 第二段（消耗型道具，24-43 去掉 29-31 与 37）
  for (const row of item_grid_rows(
    SECOND_GRID_START,
    SECOND_GRID_END,
    (id) => `${item_name(id)}(所持：${era.get(`item:${id}`) || 0})`,
    SECOND_GRID_WIDTH,
    SECOND_GRID_SKIP,
    true,
  )) {
    era.print(row);
  }

  era.drawLine({ isSolid: true });
  saleitem_check();
  snapshot_money(); // TFLAG:15 = MONEY（文件头第 1 条）

  // 列货（见 print_shopitem）：两段直铺，各带白字标题（调教道具 / 消耗品）
  flush_shop_notice();
  const uiShopSections = print_shopitem() || [];

  // 提示行
  era.print('《请输入要购买的道具的编号》');
  era.drawLine({ isSolid: true });
  // 页脚两键打在同一行、不换行（见 CONTEXT.md「输出 API 的排版与对齐」），
  // printButton 自成一行（打完即收行），不再补空行。
  era.setAlign('center'); // 居中
  era.printButton('- 陷阱', 998, {
    align: 'center',
    title: '切换至迷宫陷阱与魔导戒指货架（选购地下城防线陷阱，淫魔知识与魔虫知识）。',
  });
  era.printButton('- 攻城器械', 996, {
    align: 'center',
    title: '切换至攻城器械子页（需先习得工程知识）。',
  });
  era.printButton('- 返回', 999, {
    align: 'center',
    title: '离开商店返回魔王城主菜单（购物不消耗半日时段）。',
  });
  era.setAlign('left');
  try {
    emit_shop_ui(progress_text(), uiShopSections);
  } catch (err) {
    log_caught_error('page/page-item-shop:emit_shop_ui', err);
  }
  });

  return 0;
}

// ================================================================
// 购买流程（event_buy 族）
// ================================================================

/**
 * 販売アイテム数（可购编号上限，标准值 100）：0-99 的输入进购买流程、
 * 其余交 page-shop.js 的 usershop。
 */
const SHOP_ITEM_COUNT = 100;

/** 复数购买的道具（`BOUGHT == …` 九项） */
const PLURAL_ITEMS = [24, 25, 26, 27, 28, 34, 35, 53, 55];
/** 复数购买的第二段条件 `BOUGHT >= 60 && BOUGHT != 90`（陷阱与戒指） */
const PLURAL_RANGE_START = 60;
const PLURAL_EXCLUDE = 90;
const RING_ITEM = 91; // 货架号；实际库存是 ITEM:300，成交前不预扣
const RING_LIMIT = 99;
/**
 * 当场使用型道具（买了立刻选「让谁使用」）。
 *
 * ⚠ **2026-10-16 修正（操作者实机报的缺陷）**：`32 尿道导管` 原本混在这张表里 ✗。
 *   它是**持有型道具**（买了就一直留在持有栏、调教时用，见 `com-urethra.js` 的
 *   `ITEM:32` 门与 TEQUIP:146），**不是买时指定对象**的消耗品。
 *   证据三处：
 *     ① `USE_EFFECTS`（本文件「当场使用型道具的效果表」）里**没有 32** —— 说明它根本没有「使用效果」；
 *     ② `USE_REFUNDS` 里**也没有 32** —— 它的注释自己写着「32 号无退项」，
 *        即前人**已经发现**它在这张表里格格不入，却只是在退款处绕过，没问它为什么在；
 *     ③ 同族的 `36 尿道振动棒` / `43 尿道探针`**本来就不在**这张表里 —— 只有 32 掉进来。
 *   症状：买了以后弹「要让谁使用尿道导管？」，玩家以为要立刻点一个角色。
 *   ⇒ 从本表移除 32，让它走下面的普通购买路径（`item:32 += 1`，进持有栏）。
 *   **不动 29/30/31/33/40/41** —— 那几件确有 `USE_EFFECTS` 与 `USE_REFUNDS`，是真正的当场使用型。
 */
const USE_ITEMS = [29, 30, 31, 33, 40, 41, YIN_MARK_ITEM];

/**
 * 复数购买的单价表（`BOUGHT == n → A = …` 逐条）。与 yml/Item.yml 的
 * price 同值（本文件头：记账的 A 与扣款的 ITEMPRICE 必须一致）。
 */
const PLURAL_PRICES = {
  24: 150,
  25: 300,
  26: 3000,
  27: 1500,
  28: 750,
  34: 7500,
  35: 1050,
  53: 1000,
  55: 5000,
};

/**
 * 简单确认路径的记账额（`BOUGHT == n → EX_FLAG:4444 -= …` 逐条）。
 * 同样与 yml/Item.yml 的 price 同值（v0.6.9 常规调教道具与消耗品温和上调 1.5 倍）。
 */
const SIMPLE_LEDGER = {
  0: 300,
  1: 750,
  2: 3000,
  3: 7500,
  4: 3000,
  5: 6000,
  6: 10500,
  7: 3000,
  8: 4500,
  9: 1500,
  10: 300,
  11: 3000,
  12: 6000,
  13: 7500,
  14: 4500,
  15: 12000,
  16: 45000,
  17: 2250,
  18: 7500,
  19: 15000,
  20: 10500,
  21: 75000,
  22: 4500,
  23: 15000,
  32: 2250, // 尿道导管
  36: 3000, // 尿道振动棒
  37: 1500, // 好感测定仪
  43: 1500, // 尿道探针
  46: 750, // 筋弛缓剂
  47: 7500, // 肛用振动棒
};

/** 开局不变量常数（MONEY == EX_FLAG:4444 + 8766） */
const LEGIT_MONEY_BASE = 8766;

/**
 * 即用型商品的基础价（沿用旧表名，实际扣款以含折扣的 item_price 为准）。
 */
const USE_REFUNDS = {
  29: 750,
  30: 1500,
  31: 4500,
  33: 100000,
  40: 3000,
  41: 3000,
  [YIN_MARK_ITEM]: 30000,
};

/**
 * 普通商品先给货扣款；即用服务不占用同编号的宝库库存。
 *
 * 两个校验不通过时**无声退回输入**（guide 的 system-flow「判定失败 →
 * 重新输入」）：本函数直接返回，商店轮重绘同一屏。按钮侧的输入通道只会
 * 送达已打印按钮的快捷键，故这两个校验只能经直调观察（同 #130 的约定）。
 *
 * @param {number} item_id 玩家选中的道具序号（RESULT/BOUGHT）
 * @returns {Promise<number>} event_buy 的返回值（1 = 已成交、0 = 取消）
 */
/** 退出/取消时按来路商店（普通 0 / 陷阱 200 / 攻城器械 300）返回对应子菜单锚点 */
function shop_tab_anchor(prev_bought, bought) {
  if (prev_bought >= 300 || (prev_bought >= 92 && prev_bought <= 95)) {
    return 300;
  }
  if (prev_bought >= 54) {
    return 200;
  }
  if (prev_bought >= 0) {
    return 0;
  }
  if (bought === 57 || (bought >= 92 && bought <= 95)) {
    return 300;
  }
  if (bought >= 54) {
    return 200;
  }
  return 0;
}

async function purchase(item_id) {
  if (!(era.get(`itemsales:${item_id}`) || 0)) {
    set_shop_notice('该商品当前未在货架上（尚未解锁或已购满）。', '#ffcc66');
    return 0; // 判定失败（不在售）
  }
  const price = item_price(item_id);
  if (era_flag.money < price) {
    set_shop_notice(
      `所持金不足：购买【${item_name(item_id)}】需要 ${price} ${MONEY_UNIT}，当前仅 ${era_flag.money} ${MONEY_UNIT}。`,
      '#ff8888',
    );
    return 0; // 判定失败（钱不够）
  }
  const prev_bought = era_flag.bought;
  era_flag.bought = item_id; // BOUGHT 设定
  if (!USE_ITEMS.includes(item_id) && item_id !== RING_ITEM) {
    era.add(`item:${item_id}`, 1);
    era_flag.money -= price;
    add_spend(price);
  }
  const ok = await event_buy(item_id, prev_bought);
  if (ok === 1) {
    // 【悬赏】买下一件货（仅确认成交后才记单，防止取消退款白刷悬赏）
    await quest_report((item_id >= 59 && item_id <= 89) || item_id === 55 ? 'buy_trap' : 'buy_item');
  }
  return ok;
}

/**
 * event_buy：购买回调。三支按固定顺序：复数购买 → 当场使用 → 简单确认。
 *
 * @param {number} bought 购买的道具序号（BOUGHT）
 * @param {number} [prev_bought=0] 进入购买前的商店子菜单指针
 * @returns {Promise<number>} 1 = 成交 / 0 = 取消
 */
async function event_buy(bought, prev_bought = 0) {
  // 複数持てるアイテム
  // 末段 `BOUGHT >= 60 && BOUGHT != 90` 与前面八个 `||` 同层混写：左折叠
  // （&& 与 || 同优先级）应读作 `(九项 || BOUGHT >= 60) && BOUGHT != 90`；
  // 九项都 < 60、BOUGHT == 90 又不在九项里，左折叠与 C 式分组在一切取值上
  // 同值，故这里按显式括号保留结构（#517）。
  if (
    PLURAL_ITEMS.includes(bought) ||
    (bought >= PLURAL_RANGE_START && bought <= RING_ITEM && bought !== PLURAL_EXCLUDE)
  ) {
    return buy_plural(bought, prev_bought);
  }
  // その場で使うアイテム
  if (USE_ITEMS.includes(bought)) {
    // 宝库和商店共用物品号。选人阶段不改库存或账本，避免退款被计作收入。
    clear_shop_notice();
    const used_ok = await use_item(bought);
    if (!used_ok) {
      era_flag.bought = shop_tab_anchor(prev_bought, bought);
      return 0;
    }
    if (!pending_shop_notice) {
      set_shop_notice(`已完成【${item_name(bought)}】的购买与使用。`);
    }
    return 1;
  }

  // 購入確認（0 好的 / 1 不要，其余重问；#572 起两项升格为按钮，
  // 「其余」由引擎按白名单拒收，重问支不可达，结构保留）
  //
  // 2026-10-22：**不换屏**（操作者口径：换屏就看不见所持金了）。商品按钮仍在
  // 白名单里，所以循环里只认 0/1（以及商品屏的「返回」999 = 不要），其余当误点
  // 重印一次按钮、不结算。
  // 单件确认型道具：在玩家点「好的」确认前暂不预扣金钱与预发道具，确认成交后再落账
  const single_price = item_price(bought);
  era.set(`item:${bought}`, (era.get(`item:${bought}`) || 0) - 1);
  era_flag.money += single_price;
  add_spend(-single_price);
  await change_screen();
  era.print(`[当前所持金：${era_flag.money} ${MONEY_UNIT} | 商品单价：${single_price} ${MONEY_UNIT}]`);
  era.drawLine();
  const bought_desc = item_help(bought);
  if (bought_desc) {
    era.print([{ content: `道具说明：${bought_desc.replace(/\n/g, ' ')}`, color: '#ffd787' }]);
  }
  for (;;) {
    era.print(`确定购买${item_name(bought)}？`);
    era.printButton('- 好的', 0); // （正文保留 `- `）
    era.printButton('- 不要', 1);
    const result = await era.input();
    if (result === 1 || result === 999) {
      set_shop_notice(`已取消购买【${item_name(bought)}】，未扣款。`, '#b0b0b0');
      era_flag.bought = shop_tab_anchor(prev_bought, bought);
      return 0;
    }
    if (result === 0) {
      era.add(`item:${bought}`, 1);
      era_flag.money -= single_price;
      add_spend(single_price);
      break;
    }
    era.print('（请点下面的「好的」或「不要」；点商品不会成交）');
  }

  // 《购买了…》
  era.print(`《购买了${item_name(bought)}》`);
  // 逐条的记账额（0-23 与 37）
  const ledger = SIMPLE_LEDGER[bought];
  if (ledger !== undefined) {
    era_exflag.legit_money -= ledger;
  }

  // 肛用振动棒（47）：**一次性解锁**（2026-10-21 按操作者口径修）。
  //   它是装着型道具、装上/拔出都不扣持有数（AM `COMF33:95-182` 的 toggle），
  //   所以持有 1 件就够；旧版买完还留在货架上、能反复买，持有数涨到 2、3 件。
  //   这里把成交后的持有数钉成 1 并当场下架（`saleitem_check` 下一轮也不会
  //   再点亮）；老档里已经囤到多件的由 `saleitem_check` 的钳位收敛（那处
  //   每次绘制都会跑，不依赖再买一次）。
  if (bought === ANAL_VIBE_ITEM) {
    era.set(`item:${bought}`, 1);
    era.set(`itemsales:${bought}`, 0);
    era.print('* 肛用振动棒已解锁，今后可在调教中随时装上 *');
  }

  // 素質アイテム・ラブダイナミックス（38）
  if (bought === 38) {
    era_exflag.legit_money -= 100000;
    era.print(
      `《${chara_callname(0)}掌握了【${era.get('talentname:91') ?? ''}】》`,
    );
    chara(0).chara.魅惑 = 1;
    era.set(`item:${bought}`, 0);
  }
  // 素質アイテム【秘密知識】（39）
  if (bought === 39) {
    era_exflag.legit_money -= item_price(bought);
    chara(0).stronghold.魔界知识 = 1;
    era.set(`item:${bought}`, 0);
  }
  // 素質アイテム【调合知识】（42）
  if (bought === 42) {
    era_exflag.legit_money -= item_price(bought);
    chara(0).stronghold.调合知识 = 1;
    era.set(`item:${bought}`, 0);
  }
  // 素質アイテム【技巧LV】（52）：难度档的倍率段整段不启用，
  // 现行实现只有一条 technique_of_master_up 调用
  if (bought === 52) {
    technique_of_master_up();
  }
  // 素質アイテム【淫魔知识】（54）：买完 ITEMSALES:54 熄灭——玩家
  // 自此只能在陷阱商店买淫魔的陷阱（BOUGHT 停在 54，下一轮跳陷阱商店）
  if (bought === 54) {
    era_exflag.legit_money -= item_price(bought);
    chara(0).stronghold.淫魔知识 = 1;
    era.set(`item:${bought}`, 0);
    era.set(`itemsales:${bought}`, 0);
    era.print('* 可以购买淫魔的陷阱了 *');
  }
  // 素質アイテム【魔虫知识】（56）
  if (bought === 56) {
    era_exflag.legit_money -= item_price(bought);
    chara(0).stronghold.魔虫知识 = 1;
    era.set(`item:${bought}`, 0);
    era.set(`itemsales:${bought}`, 0);
    era.print('* 一些陷阱被强化了 *');
  }
  // 素質アイテム【工程知识】（57）：解锁[996]攻城器械制造并跳入攻城器械页
  if (bought === 57) {
    era_exflag.legit_money -= item_price(bought);
    era.set('talent:0:384', 1);
    era.set(`item:${bought}`, 0);
    era.set(`itemsales:${bought}`, 0);
    era_flag.bought = 300;
    era.print('* 掌握了【工程知识】，可以制造重型魔导攻城器械了 *');
  }
  // 攻城器械（92..95）：计入合法资金账目并保持在攻城器械子页
  if (bought >= 92 && bought <= 95) {
    era_exflag.legit_money -= item_price(bought);
    const max_map = { 92: 3, 93: 3, 94: 2, 95: 1 };
    const max_cnt = max_map[bought] || 1;
    if ((era.get(`item:${bought}`) || 0) >= max_cnt) {
      era.set(`item:${bought}`, max_cnt);
      era.set(`itemsales:${bought}`, 0);
    }
    era_flag.bought = 300;
    era.print(`* 魔城攻城器械库新增了 1 台【${item_name(bought)}】（当前持有 ${era.get(`item:${bought}`)}/${max_cnt}） *`);
  }

  set_shop_notice(purchased_notice(bought, single_price));
  await era.waitAnyKey();
  return 1;
}

/**
 * 数量选项的取值表（print_quantity_prompt 与输入校验共用）。
 *
 * @param {number} d 本次可买的最大数量
 * @param {boolean} with_half 是否带 `D/2` 那一段
 * @returns {number[]} 升序、去重、落在 [0, d]
 */
function quantity_options(d, with_half) {
  const options = new Set([0, 1, 5, 10, 20]);
  const half = Math.trunc(d / 2);
  if (with_half && half > 20) {
    options.add(half);
  }
  options.add(d);
  return [...options]
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= d)
    .sort((x, y) => x - y);
}

/**
 * 数量选择的选项按钮（**挂在当前屏下面，不换屏**）。
 *
 * ⚠ **2026-10-22 修（操作者实机报的缺陷）**：原来这里只打一行**纯文本**
 *   `[0] - [1] - [5] - [10] - [20] - [{d}] 买空钱包`：
 *   ① 那些数字**不是按钮**，引擎的输入白名单只收「本轮已打印按钮」的快捷键，
 *      于是数量根本键不进去；能"生效"的只有**恰好等于屏幕上某件商品编号**的数字
 *      （商品按钮 0-99 还挂在白名单里）——玩家在数量提示里点/打到的商品编号
 *      会被原样当成「买几个」，这就是「输入 5】 直接结算、钱还不对」的入口；
 *   ② 尾部的「买空钱包」**没有任何按钮与处理**，纯装饰，点了不会有反应。
 *   现在：每个可选数量都是真按钮（加速键＝数量），「买空钱包」就是
 *   `d` 那一档（买满本次上限），`0` 明确写「不买了（退钱）」。
 *
 * ⚠ **同日的第二版（操作者口径）**：**不换屏**——选项直接挂在商品列表下面，
 *   这样玩家挑数量时还能看见所持金与持有数。代价是商品按钮仍在白名单里，
 *   所以 `buy_plural` 的输入循环**只认本函数印出来的那些值**
 *   （`quantity_options`），其余一律当误点、提示后重印，不会当数量结算。
 *
 * **两处不同形**（保留原作的差异）：首次的选项里多一段 `D/2`（仅在 `D/2 > 20`
 * 时出现），越界后的重印没有。
 *
 * @param {number} bought 道具序号
 * @param {number} d 本次可买的最大数量
 * @param {number} a 本次结算单价
 * @param {boolean} [with_half] 是否带 `D/2` 那一段（首次 true、重印 false）
 */
function print_quantity_prompt(bought, d, a, with_half = true) {
  era.print(
    `要买多少${item_name(bought)}？（单价 ${a} 点，当前最多可买 ${d} 个，也可直接在输入框键入 1～${d} 的任意数量）`,
  );
  for (const n of quantity_options(d, with_half)) {
    if (n === 0) {
      era.printButton(bought === RING_ITEM ? '不买了' : '不买了（退钱）', 0);
    } else if (n === d) {
      // 区分「买空钱包」与「买满持有上限」
      const wallet_limited = (era_flag.money || 0) < (d + 1) * a;
      era.printButton(`买 ${n} 个（${wallet_limited ? '买空钱包' : '买满上限'}）`, n);
    } else {
      era.printButton(`买 ${n} 个`, n);
    }
  }
}

/**
 * 经验值道具（BOUGHT == 53）的使用对象选择。
 *
 * 这里是选人内循环：角色列表 + 翻页 + 选人，选中后 `EXP:RESULT:80 += E`。
 * 尾检查（`RESULT == 1000 || 1001 → 回选人循环`）在主条件之外，但两条
 * 捷径在内层已被页翻处理吃掉、其余值早被驳回，**恒不可达**，不移植
 * （逐条注明：#391 的既定处理）。
 *
 * @param {number} count 购买数量（RESULT）
 * @returns {Promise<void>}
 */
async function use_exp_item(count) {
  // 【2026-10-23 操作者口径】倍率改成 **1 元 : 10 经验**（原 `RESULT * 10`）：
  //   道具单价 1000（`yml/Item.yml` 的 53），买 10 件 = 10000 元 ⇒ **1000 经验**。
  const gained = count * 100; // E = RESULT * 100
  let no_page = 0; // #DIM NO_PAGE（缺省 0）
  for (;;) {
    // 每轮绘制前换屏：画面上只有当前这一屏（ADR-0009）
    await change_screen();
    era.drawLine();
    era.print(`要让谁使用${item_name(EXP_ITEM)}？`);
    life_list(no_page, 0);
    era.setAlign('center');
    era.printButton('- 上一页', 1000);
    era.printButton('- 下一页', 1001);
    era.setAlign('left');

    const result = await era.input();
    if (result === 1000) {
      // 上一页（首页再按无反应，退回选人）
      if (no_page > 0) {
        no_page -= 1;
        continue;
      }
      continue;
    }
    if (result === 1001) {
      // 下一页
      if ((no_page + 1) * 20 <= era.getAddedCharacters().length) {
        no_page += 1;
      }
      continue;
    }
    // 非法目标 → 重问（先将显示编号反查为真实角色 ID）
    const picked_cid =
      typeof resolve_life_list_cid === 'function'
        ? resolve_life_list_cid(result)
        : result;
    if (!era.getAddedCharacters().includes(picked_cid)) {
      continue;
    }
    // 卖却済み・臨死中的角色不可选
    if ((era.get(`cflag:${picked_cid}:1`) || 0) !== 0) {
      era.print('此人物尚不可选择');
      // 提示后等键再重画选人屏（ADR-0009：换屏前的输出先经按键确认）
      await era.waitAnyKey();
      continue;
    }
    // 阶段购买等级上限（与 [15] 提升等级 chara_info_up_level 严格对齐）
    const stage_cap_info = get_current_stage_lv_cap(picked_cid);
    const lv_cap =
      picked_cid === 0
        ? stage_cap_info.cap
        : Math.min(stage_cap_info.cap, Math.max(20, era.get('cflag:0:9') || 20));
    // 经验值到手（picked_cid == 0 即魔王，MASTER 也是 0）
    chara(picked_cid).dungeon.战斗经验 = chara(picked_cid).dungeon.战斗经验 + gained;
    era.print(`得到了${gained}点经验值`);
    const gained_lv = lvup(result, undefined, lv_cap);
    if (gained_lv > 0) {
      require('#/system/equip/weapon-restore').weapon_restore(result);
    }
    if ((era.get(`cflag:${result}:9`) || 0) >= lv_cap) {
      era.print(
        `（已达当前阶段经验道具/金钱直升上限 LV.${lv_cap}，溢出战斗经验已保留，请通过实战迎击或推进征讨解锁更高上限）`,
      );
    }
    await era.waitAnyKey();
    return;
  }
}

/**
 * buy_plural：复数购买（数量选择 → 确认 → 结算 → 三支尾处理）。
 *
 * 买空/取消/越界的四支行为：取消整笔回滚到进店快照；越界打印两种文案后
 * 重问；N≥2 先过一道确认屏；成交按 `RESULT` 结算 `ITEM`/`MONEY`/`EX_FLAG:4444`。
 *
 * ⚠ **2026-10-22 的一批修复**（操作者实机报「买陷阱时误输入 5】 就结算了、
 *   钱还不对、道具也没拿到」）：
 *   ① 数量选项改真按钮（见 print_quantity_prompt）——
 *      原来只有纯文本数字，能"生效"的数字全靠它恰好等于屏幕上某件商品的编号；
 *   ② 问数量前**换屏**——否则商品按钮（0-99）还在输入白名单里，点/打入任何
 *      商品编号都会被当成「买几个」；
 *   ③ 取消时把钱与 `legit_money` **一起**回到进店快照（原来只 `money += a`）；
 *   ④ 可持上限 off-by-one（`101 - 当前持有`，原来买不到 100 件）；
 *   ⑤ N≥2 增加一道确认屏，避免一个数字就成交。
 *
 * @param {number} bought 道具序号
 * @returns {Promise<number>} 0/1
 */
/** 复数购买取消时回滚首件预扣与累计消费，并写入取消提示及保留子菜单返回锚点。 */
function cancel_plural_purchase(bought, prev_bought = 0) {
  if (bought !== RING_ITEM) {
    era.set(`item:${bought}`, (era.get(`item:${bought}`) || 0) - 1);
    era_flag.money = get_temp_money();
    era_exflag.legit_money = get_temp_money() - LEGIT_MONEY_BASE;
    add_spend(-item_price(bought));
  }
  era_flag.bought = shop_tab_anchor(prev_bought, bought);
  set_shop_notice(`已取消购买【${item_name(bought)}】，未扣款。`, '#b0b0b0');
  return 0;
}

async function buy_plural(bought, prev_bought = 0) {
  const ring = bought === RING_ITEM;
  let a = ring ? item_price(bought) : PLURAL_PRICES[bought];
  if (bought >= PLURAL_RANGE_START && bought < PLURAL_EXCLUDE) {
    // 陷阱段的单价走 trap_price（价表在 DUNGEON_TRAP）
    a = trap_price(bought);
  }

  // 上限：B* 是可持数、C 是钱够买几件（＋引擎已扣的 1 件）、D 取小、
  // E 记是哪一侧吃紧（0 = 持有上限、1 = 钱）
  //
  // ⚠ 2026-10-22 修 off-by-one：`purchase()` 已经先 +1 件，所以这里的
  //   `item` 是「买完第 1 件之后」的持有数；RESULT 是**总数**（含那 1 件），
  //   于是可持上限应为 `100 - 原持有 = 101 - 当前持有`。原来写 `100 - 当前持有`
  //   会让「买到 100 件」永远差 1 件（最多只能到 99）。
  // 戒指例外：按宝库余量和货架折后价报价，避免虚假退款计作收入或触发悬赏。
  const b = ring ? RING_LIMIT - game.stronghold.装饰戒指
    : Math.max(1, 101 - (era.get(`item:${bought}`) || 0));
  const c = Math.trunc(era_flag.money / a) + (ring ? 0 : 1);
  if (ring && (b <= 0 || c <= 0 || !(a > 0))) {
    era_flag.bought = shop_tab_anchor(prev_bought, bought);
    set_shop_notice(b <= 0 ? '装饰戒指库存已满，未扣款。' : '无法购买装饰戒指，未扣款。', '#ffcc66');
    return 0;
  }
  let d;
  let e;
  if (b <= c && bought !== 53) {
    d = b;
    e = 0;
  } else {
    d = c;
    e = 1;
  }
  // 陷阱等级不能越过地下城的阶层上限
  const trap_level = game.stronghold.陷阱等级;
  const maze_level = era.get('cflag:0:9') || 0;
  if (bought === 55 && trap_level + d > maze_level) {
    d = maze_level - trap_level;
  }

  // 单独换屏，避免货架快捷键被当作购买数量。允许手输任意有效件数。
  await change_screen();
  print_quantity_prompt(bought, d, a);

  /** 输入的返回值（成交分支之后还要用它） */
  let result;
  for (;;) {
    result = await era.input({ useRule: false });
    if (typeof result === 'string' && result.trim() !== '') {
      const parsed = Number(result.trim());
      if (Number.isInteger(parsed)) {
        result = parsed;
      }
    }
    // 商品屏的「返回」也当取消（不结算）
    if (result === 999) {
      result = 0;
    }
    if (!Number.isInteger(result) || result < 0) {
      era.print(`请输入 1～${d} 之间的整数，或输入 0 取消`);
      print_quantity_prompt(bought, d, a, false);
      continue;
    }
    if (result === 0) {
      return cancel_plural_purchase(bought, prev_bought);
    }
    // 手输超过余量时明确给出可入库数量，即使仅能装入 1 枚也要重新确认。
    const partial = ring && result > b && b <= c && result <= 100;
    if (partial) {
      era.print(`库存只能再放 ${b} 枚装饰戒指，超出部分不收费。`);
      result = b;
    }
    if (result > d) {
      // 越界：两种文案（E 记的哪一侧吃紧）＋重画提示（按钮重打一遍）
      era.print(e === 0 ? '不能持有这么多' : '哪怕是魔王，也不能赊账啊');
      print_quantity_prompt(bought, d, a, false); // 的重画不带 D/2 档
      continue;
    }
    // N≥2 先确认一次（2026-10-22 加：手上一个数字就让钱花出去太容易误触——
    // 操作者这次就是「在数量提示里手滑」直接成交的）。确认选项也挂在下面、
    // 不换屏；选「不要」＝整笔回滚到进店快照。
    if (result > 1 || partial) {
      for (;;) {
        era.print(
          `确定买 ${result} 个${item_name(bought)}？（合计 ${a * result} 点）`,
        );
        era.printButton('- 好的', 0);
        era.printButton(ring ? '- 不要' : '- 不要（退钱）', 1);
        const ok = await era.input();
        if (ok === 0) {
          break; // 成交
        }
        if (ok === 1 || ok === 999) {
          return cancel_plural_purchase(bought, prev_bought);
        }
        era.print('（请点下面的「好的」或「不要」）');
      }
    }
    if (ring) {
      const amount = a * result;
      const stock = game.stronghold.装饰戒指;
      if (stock + result > RING_LIMIT || era_flag.money < amount ||
          item_price(bought) !== a || !era.get(`itemsales:${bought}`)) {
        era_flag.bought = shop_tab_anchor(prev_bought, bought);
        set_shop_notice('库存、售价或余额已变化，请重新选购。未扣款。', '#ffcc66');
        return 0;
      }
      game.stronghold.装饰戒指 = stock + result;
      era_flag.money -= amount;
      era_exflag.legit_money -= amount;
      add_spend(amount);
      set_shop_notice(`已购买【装饰戒指】×${result}（共花费 ${amount} ${MONEY_UNIT}），当前持有 ${stock + result} 枚（上限 ${RING_LIMIT}）。`);
      return 1;
    }
    if (result === 1) {
      // 买一件（钱在购买流程已扣）：一支一次等键
      era_exflag.legit_money -= a;
      era.print(`《购买了${item_name(bought)}》`);
      await era.waitAnyKey();
    } else {
      // 买 RESULT 件：购买流程已给 1 件、已扣 1 件的钱；这里也是
      // 一次等键，别在分支外再等一次（玩家会多按一键）
      era.print(`《购买了${result}个${item_name(bought)}》`);
      await era.waitAnyKey();
      era.set(`item:${bought}`, (era.get(`item:${bought}`) || 0) + result - 1);
      era_flag.money -= a * (result - 1);
      add_spend(a * (result - 1)); // 【0.5.0】复数购买的其余件也计入解锁进度
      era_exflag.legit_money -= a * result;
    }
    break;
  }

  // 経験値アイテム（53）：买完转「让谁使用」的角色选择
  if (bought === 53) {
    era.set(`item:${bought}`, 0);
    era.set(`itemsales:${bought}`, 1);
    await use_exp_item(result);
  }

  // 陷阱LV（55）
  if (bought === 55) {
    // 判定式是 `LOCAL <= CFLAG:0:9 || LOCAL <= CFLAG:MASTER:9`——两个
    // 地址是同一个角色（MASTER = 0），故等价于上一条。ELSE 支
    // （「必须先提高魔王的等级！」，退钱退款）**恒不可达**：
    // RESULT ∈ [1, D] 且 D 已被钳到 `CFLAG:0:9 - FLAG:85`，
    // 于是 LOCAL = FLAG:85 + RESULT <= CFLAG:0:9 恒成立——照 #391 的
    // 既定处理精简，不移植（保留它等于留一段没有用例能站到另一侧的代码）。
    game.stronghold.陷阱等级 = trap_level + result;
    era.print(`《陷阱上升到Lv${game.stronghold.陷阱等级}》`);
    era.set(`item:${bought}`, 0);
    era.set(`itemsales:${bought}`, 1);
  }

  if (bought === 55) {
    set_shop_notice(
      `陷阱等级已提升至 Lv${game.stronghold.陷阱等级}（本次购入 ${result} 级）。`,
    );
  } else {
    set_shop_notice(
      `已购买【${item_name(bought)}】×${result}（共花费 ${a * result} ${MONEY_UNIT}）。`,
    );
  }

  // 复数购买的尾段（经验值到手 / 陷阱等级）在返回商品屏前
  // 补一次等键：下一轮商品屏换屏会清掉本屏（ADR-0009）。取消支早已
  // return，这里只在成交后到达；分支内的等键已确认「购买了」，这次
  // 等键只收尾段的新输出，没有则引擎短路
  await era.waitAnyKey();
  return 1;
}

// ================================================================
// 当场使用型道具（use_item 族）
// ================================================================

/**
 * 使用对象选择菜单的两个翻页按钮与退出键。
 *
 * 选择面是本页的角色列表（life_list；分页与行渲染归 page-life-list.js，
 * 本函数只管逐轮重画与键位分派，即选人内循环）。
 *
 * @param {number} bought 道具序号（BOUGHT）
 * @returns {Promise<number>} 1 = 成交并已使用 / 0 = 未成交
 */
async function use_item(bought) {
  /** #DIM NO_PAGE（缺省 0） */
  let no_page = 0;
  let filter_only = true;
  const PAGE_SIZE = 20;
  for (;;) {
    const { allEntries, neededEntries } = filter_medicine_targets(bought);
    const display_entries = filter_only ? neededEntries : allEntries;
    const max_page = Math.max(0, Math.ceil(display_entries.length / PAGE_SIZE) - 1);
    if (no_page > max_page) no_page = max_page;
    const page_entries = display_entries.slice(
      no_page * PAGE_SIZE,
      (no_page + 1) * PAGE_SIZE,
    );

    // 每轮绘制前换屏：画面上只有当前这一屏（ADR-0009）
    await change_screen();
    era.drawLine();
    // 道具效果一行（每种道具一句）
    const effect = USE_EFFECTS[bought];
    if (effect) {
      era.print(`${item_name(bought)}:${effect}`);
    }
    era.print(
      filter_only
        ? `【自动筛选：仅显示需要${item_name(bought)}的城内角色（共 ${neededEntries.length} 人 / 全员 ${allEntries.length} 人）】`
        : `【全部城内角色（共 ${allEntries.length} 人｜其中 ${neededEntries.length} 人需要）】`,
    );
    era.print(`要让谁使用${item_name(bought)}？`);
    era.drawLine();
    if (page_entries.length === 0) {
      era.print(
        `（当前城内没有需要【${item_name(bought)}】的角色，可点下方「返回」免扣款退出，或切换「显示全部角色」）`,
      );
    } else {
      for (const entry of page_entries) {
        const cid = entry.cid;
        const cname = cid === 0 ? `【魔王】${chara_callname(0)}` : chara_callname(cid);
        const lv = era.get(`cflag:${cid}:9`) || 1;
        era.printButton(
          `${cname}（Lv.${lv}｜${entry.statusText}）`,
          cid,
          filter_only || entry.needed ? undefined : { color: '#8c96a4' },
        );
      }
    }
    era.drawLine();
    era.setAlign('center'); // 居中
    era.printButton('- 上一页', 1000);
    era.printButton(
      filter_only
        ? `- 显示全部角色（${allEntries.length}人）`
        : `- 仅看需要角色（${neededEntries.length}人）`,
      998,
    );
    era.printButton('- 返  回', 999);
    era.printButton('- 下一页', 1001);
    era.setAlign('left');

    const result = await era.input();
    if (result === 998) {
      filter_only = !filter_only;
      no_page = 0;
      continue;
    }
    if (result === 999) {
      set_shop_notice(`已取消使用【${item_name(bought)}】，未扣款。`, '#b0b0b0');
      return 0;
    }
    if (result === 1000) {
      // 上一页（首页再按无反应：整块退回首屏重画）
      if (no_page > 0) {
        no_page -= 1;
      }
      continue;
    }
    if (result === 1001) {
      // 下一页
      if ((no_page + 1) * PAGE_SIZE < display_entries.length) {
        no_page += 1;
      }
      continue;
    }
    if (!era.getAddedCharacters().includes(result)) {
      continue;
    }
    // RESULT == 0 是魔王本人（ere 侧角色号 0 就是 MASTER）
    if ((era.get(`base:${result}:0`) || 0) < 1) {
      continue; // 売却済み・臨死中
    }
    const check = evaluate_medicine_target(bought, result);
    if (check.rejectReason) {
      era.print(check.rejectReason);
      await era.waitAnyKey();
      continue;
    }
    const price = item_price(bought);
    if (era_flag.money < price) {
      set_shop_notice('所持金不足，未扣款。', '#ff8888');
      return 0;
    }
    const applied = await apply_use_effect(bought, result);
    if (applied !== false) {
      era_flag.money -= price;
      era_exflag.legit_money -= price;
      add_spend(price);
      await quest_report('item_use');
    }
    await era.waitAnyKey(); // 每支末尾等一次键
    if (applied === false) {
      continue;
    }
    return 1;
  }
}

/** 效果说明行（道具序号 → 说明） */
const USE_EFFECTS = {
  29: '从寄生状态中恢复',
  30: '回复体力',
  31: '否定宝珠减半',
  33: '延续对象的寿命',
  40: '提高当日受孕初判和换日确认的通过率，换日后失效',
  41: '使对象开始生长阴毛',
  [YIN_MARK_ITEM]: '为未刻部位打底初刻淫纹（13处可选，1天定型；已刻部位请在能力提升页耗宝珠无冷却深化并提升宝珠获取倍率）',
};

/**
 * 生效段：逐种道具的结算。
 * @param {number} bought 道具序号
 * @param {number} cid 使用对象（角色 ID）
 */
async function apply_use_effect(bought, cid) {
  const name = chara_callname(cid);
  // 淫纹刻绘（本移植新增）：交给 system/train/wish-mark.js —— 等级、计时器、定型、
  // 按等级发素质全在那里（AM `EVENT_WISH.ERB` / `SYSTEM.ERB`）。**要 await**（内有打印）。
  if (bought === YIN_MARK_ITEM) {
    if (!can_engrave(cid)) {
      if (yin_timer(cid) > 0) {
        era.print(`《${name}的淫纹已经定型中了》`);
        era.print(`  距离下次可刻还要 ${yin_timer(cid)} 天`);
      } else {
        era.print(`《${name}的 13 处淫纹已全部打底完成》`);
        era.print(
          cid === 0
            ? '  已刻部位请在【能力提升】页的 [91] 淫纹深化 中耗淫魔精粹与金币无冷却升阶'
            : '  已刻部位请在【能力提升】页的 [91] 淫纹深化 中耗宝珠无冷却升阶',
        );
      }
      return false;
    }
    const site_id = await choose_yin_site(cid);
    if (site_id < 0) return false;
    await engrave_yin(cid, site_id);
    return;
  }
  if (bought === 29) {
    item_detox(cid);
    return;
  }
  if (bought === 30) {
    era.print(`《${name}的体力恢复了1000点》`);
    const max = era.get(`maxbase:${cid}:0`) || 0;
    chara(cid).dungeon.体力 = Math.min(chara(cid).dungeon.体力 + 1000, max);
    return;
  }
  if (bought === 31) {
    era.print(`《${name}的否定宝珠减半了》`);
    const juel = era.get(`juel:${cid}:100`) || 0;
    era.print(` 否定宝珠：${juel} -> ${Math.trunc(juel / 2)}`);
    era.set(`juel:${cid}:100`, Math.trunc(juel / 2));
    game.stronghold.每日香料购买数 = game.stronghold.每日香料购买数 + 1;
    return;
  }
  if (bought === 33) {
    era.print(`《${name}不再有寿命限制了》`);
    chara(cid).stronghold.寿命 = 0;
    return;
  }
  if (bought === 40) {
    era.print(`《${name}已使用排卵诱发剂。当日受孕初判和换日确认的通过率提高，换日后药效消失。》`);
    chara(cid).stronghold.排卵诱发剂 = 1;
    return;
  }
  if (bought === 41) {
    const hair = era.get(`talent:${cid}:311`) || 0;
    if (hair > 200) {
      era.print('……涂上之后似乎没什么效果');
      chara(cid).chara.阴毛生长极限 = 201;
    } else {
      era.print(`《${name}可以长出更多阴毛了》`);
      chara(cid).chara.阴毛生长极限 = hair + 50;
      chara(cid).stronghold.白虎 = 0; // 白虎を消す
    }
  }
}

// ================================================================
// 素質アイテム【技巧等级】処理
// ================================================================

/** 技巧等级道具的单价（`(F - FLAG:33) * 5000`） */
const TECHNIQUE_UNIT_PRICE = 5000;

/**
 * technique_of_master：按已投入的件数凑齐剩余件数。
 *
 * **无调用者**（它原属难度档倍率段，该段整段不启用）；本文件保留实现
 * （函数是文件的交付内容），用例直接驱动。`FLAG:33` 是「已投入的件数」，
 * `F` 是凑齐所需的总件数。
 *
 * @param {number} f 凑齐所需的总件数（F）
 * @returns {Promise<number>} 0 = 未成交 / 1 = 已升级
 */
async function technique_of_master(f) {
  if ((era.get('flag:33') || 0) === f - 1) {
    // 只差最后一件
    technique_of_master_up();
    return 1;
  }
  game.stronghold.技巧素质道具数 = game.stronghold.技巧素质道具数 + 1;
  era.print(''); // 空行
  const remaining = f - (era.get('flag:33') || 0);
  era.print(`为了提高技巧LV，需要 ${remaining} 个。`);
  era.print('买光剩余的吗？');
  era.printButton('- 好的', 0);
  era.printButton('- 不要', 1);
  for (;;) {
    const result = await era.input();
    if (result === 0) {
      if (era_flag.money < remaining * TECHNIQUE_UNIT_PRICE) {
        era.print('哪怕是魔王大人，也是不能赊账的');
        return 0;
      }
      era_flag.money -= remaining * TECHNIQUE_UNIT_PRICE;
      add_spend(remaining * TECHNIQUE_UNIT_PRICE); // 【0.5.0】技巧等级也计入
      era_exflag.legit_money -= remaining * TECHNIQUE_UNIT_PRICE;
      technique_of_master_up();
      return 1;
    }
    if (result === 1) {
      return 0;
    }
  }
}

/**
 * technique_of_master_up：技巧等级 +1、清已投入件数、吃掉道具。
 */
function technique_of_master_up() {
  const level = (era.get('abl:0:12') || 0) + 1;
  chara(0).system.技巧 = level;
  game.stronghold.技巧素质道具数 = 0;
  era.set('item:52', 0); // ITEM:BOUGHT = 0（本函数只服务 52 号道具）
  era_exflag.legit_money -= item_price(52); // 折扣后实付（研究熟练度）
  era.print(`《${chara_callname(0)}的技巧LV${level}了》`);
}

module.exports = {
  clear_shop,
  saleitem_check,
  item_shop,
  print_shopitem,
  get_shop_filter,
  set_shop_filter,
  reset_shop_filter,
  set_shop_notice,
  clear_shop_notice,
  flush_shop_notice,
  snapshot_money,
  purchase,
  event_buy,
  buy_plural,
  use_item,
  use_exp_item,
  // 【2026-11-06】宝库要复用「当场使用型道具」的结算本体（炼金工房产出的
  // 排卵诱发剂/筋弛缓剂等以前只有商店购买这一条消费路径，产出即死库存）。
  apply_use_effect,
  USE_EFFECTS,
  USE_ITEMS,
  YIN_MARK_ITEM,
  technique_of_master,
  technique_of_master_up,
  get_temp_money,
  SHOP_ITEM_COUNT,
};
