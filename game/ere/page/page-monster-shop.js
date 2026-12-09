/**
 * @file 怪物商店（召唤魔物从者）：monster_shop 族（issue #399 / N15 段 3）。
 *
 * 调用点：page/page-shop.js 的 usershop 120「召唤」分支
 * （CHARANUM < MAX_CHARANUM 时）。
 *
 * == 有意偏离（逐条注明依据） ==
 *
 * 1. **TFLAG:100/101/102 改落模块内状态**。据点期没有 tflag 表
 *    （beginTrain 建、endTrain 删；page-shop-trap.js:24-31 的实测），
 *    写二段直接抛 key error。三个槽的语义：TFLAG:100/101
 *    = 怪物种族的两个档（1-4/6/7 同值；5/8/9 各自映射到第二档），
 *    TFLAG:102 = 选中的商品编号。它们只在一次召唤交互内被写读、
 *    不进存档（每次进店置 0），故放在模块级的
 *    `shop_state`。
 * 2. **`[2] 异界勇者名册` 接线**：原 `[IF DEBUG]` 遗留支路 `CHARA_SIM_SHOP`
 *    与已删除的 `page-chara-shop.js` 已废除，现统一由 `page-isekai-roster.js`
 *    承接多 IP 异界勇者浏览、自然混入开关与定向召唤（旧 `[2]` 号位正式盘活）。
 * 3. **`PRINTFORML` 的换行排版按显示宽度近似**：本屏的种族一览
 *    与商品一览（`,22,LEFT%` + `,5,RIGHT%`）都按原文字面量排版；
 *    商品一览两格一行（`SIF LOCAL%2 == 0 → PRINTL`）。
 * 4. **第二条金钱检查恒不达**（`MONEY < ITEMPRICE:RESULT * 135`
 *    与它上一条逐字相同、只多一个 `&& TALENT:A:122`），照 #391 的
 *    既有标准精简：上一条已把整个条件吃掉。select_monster 里也有这一对。
 * 5. **`PRINTW` / `CLEARLINE`**：PRINTW = print + waitAnyKey 显式组合
 *    （PRINTW 的既有约定）；CLEARLINE（「表示外の
 *    数字なら戻す」）在 ere 侧没有对应动作——本屏幕的重绘由商店轮的循环
 *    承担，局部清行不镜像（page-ability-up.js 同款）。
 * 6. **选项升格为按钮**（#572 / #710）：入口菜单、性别、
 *    种族、召唤确认与成交确认改
 *    `era.printButton`（PR #53 通则，正文不写 [编号] 前缀；第 3 条的列排版
 *    因此变成「一按钮一行」，差异按 CONTEXT.md 的条款登记）。#710 起商品
 *    一览与可选祭品一览的格行改成按钮网格、同轮的 `[999] 返回` 一并改按钮
 *    （只给返回打按钮会把格行的编号锁死，整轮必须一起改）。
 */

'use strict';

const era = require('#/era-electron');
const { emit_generic_subpage_ui } = require('#/utils/subpage-ui-payload');
const {
  MONSTER_CRESTS,
  collect_dungeon_troop_races,
} = require('#/utils/visual-asset-map');
const { with_deferred_flush } = require('#/utils/text-style');
const { isekai_roster_menu } = require('#/page/page-isekai-roster');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { chara } = require('#/facade/chara');
const { char_make, name_reset } = require('#/chara/char-make');
const { add_chara_ex } = require('#/chara/chara-ex');
const { party_char_del } = require('#/dungeon/dungeon-party');
const { show_chara_info } = require('#/page/page-chara-info-show');
const { clear_shop } = require('#/page/page-item-shop');
const { change_screen } = require('#/page/components/screen-change');
const { print_button_grid } = require('#/utils/button-grid');
const { topic_help } = require('#/utils/hover-help');
const { chara_callname } = require('#/utils/callname-utils');
const { pad_display, pad_left } = require('#/utils/display-width'); // #577：对齐补位 NBSP 化
const { log_caught_error } = require('#/utils/safe-catch');

/** 魔物从者的最大理论在籍总上限（征服天界后） */
const FOLLOWER_LIMIT_MAX = 12;
/** 单一种类魔物从者最多可同时在籍数 */
const MAX_PER_SPECIES = 2;
/** 精英魔物分阶表（低阶 / 中阶 / 高阶） */
const ELITE_LOW_IDS = new Set([201, 202]);
const ELITE_MID_IDS = new Set([203, 204, 206]);
const ELITE_HIGH_IDS = new Set([205, 207, 208, 209, 210]);
/** 魔物从者的素质编号（`TALENT:COUNT:220`，召喚済み标记） */
const FOLLOWER_TALENT = 220;
/** 种族2 的素质编号（`CSVTALENT(LCOUNT,319,0)`） */
const RACE_TALENT = 319;
/** 召唤费（1500） */
const SUMMON_FEE = 1500;
/** 献祭的金钱倍率（`ITEMPRICE:RESULT * 135`） */
const SACRIFICE_RATE = 135;
/** 商品段（`FOR LCOUNT,201,280`——上界开区间） */
const MONSTER_IDS = { start: 201, end: 280 };
/** 每行格数（两个一览的按钮网格） */
const COLUMNS = 2;
/** 祭品一览的名字字段宽（`%ITEMNAME:LCOUNT,22,LEFT%`） */
const SACRIFICE_NAME_WIDTH = 22;
/** 祭品数量的字段宽（`%TOSTR(MONS:LCOUNT:2),7,RIGHT%`） */
const SACRIFICE_COUNT_WIDTH = 7;
/** 性别选择的选项上限（`RESULT > 3`） */
const SEX_MAX = 3;
/** 种族选择的选项上限（`RESULT > 9`） */
const RACE_MAX = 9;

/**
 * 怪物商店的交互内状态（TFLAG:100/101/102，见文件头第 1 条）。
 * `race`/`race2` 是种族映射出的两档，`chosen` 是选中的商品编号。
 */
const shop_state = { race: 0, race2: 0, chosen: 0 };

/** TALENT 读数缺省处理（#13：未声明下标读回 undefined，按 0 处理） */
function talent(cid, idx) {
  return era.get(`talent:${cid}:${idx}`) || 0;
}

/** %ITEMNAME:id%（Item.yml 登记名） */
function item_name(id) {
  return era.get(`itemname:${id}`) ?? '';
}

/** %ITEMPRICE:id%（Item.yml 的 price，缺号回落 0——`SIF ITEMPRICE:LCOUNT == 0` 的条件） */
function item_price(id) {
  return era.get(`itemprice:${id}`) || 0;
}

/**
 * CSVTALENT(n, idx, 0)：角色预设在 yml/CharaN.yml 里的素质表读数。
 * 与 CSVNAME 族同一处置（chara-name.js / chara-self-call.js 的先例）：
 * 取 `era.get('chara:'+n)` 的整份预设对象后按可选链读，不走三段静态寻址
 * （引擎的 getVar 没有四段写法）。
 * @param {number} no 角色预设编号
 * @param {number} idx 素质编号
 * @returns {number}
 */
function csv_talent(no, idx) {
  const preset = era.get(`chara:${no}`);
  return Number(preset?.talent?.[idx] ?? preset?.talent?.[String(idx)] ?? 0);
}

/** 反推角色的模板预设编号（兼容动态分配的 2 号位同种魔物 ID） */
function template_of(cid) {
  if (cid < 100000) return cid;
  return Math.trunc((cid - 100000) / 100) + 1;
}

/** 统计当前在籍的召唤魔物从者总数（不含魔王亲生后代） */
function count_active_followers() {
  let cnt = 0;
  for (const cid of era.getAddedCharacters()) {
    if (cid > 0 && talent(cid, FOLLOWER_TALENT) && !(era.get(`ex_talent:${cid}:2`) || 0)) {
      cnt += 1;
    }
  }
  return cnt;
}

/** 统计某一种类（201..210）当前已在籍的魔物从者数量 */
function count_species_followers(template_id) {
  let cnt = 0;
  for (const cid of era.getAddedCharacters()) {
    if (
      cid > 0 &&
      talent(cid, FOLLOWER_TALENT) &&
      !(era.get(`ex_talent:${cid}:2`) || 0) &&
      template_of(cid) === template_id
    ) {
      cnt += 1;
    }
  }
  return cnt;
}

/** 为新召唤的魔物从者分配角色 ID（首名优先用预设号 201..210，第 2 名用动态块 120000+） */
function allocate_follower_slot(template_id) {
  const added = new Set(era.getAddedCharacters());
  if (!added.has(template_id)) return template_id;
  let cid = 100000 + (template_id - 1) * 100;
  while (added.has(cid)) cid += 1;
  return cid;
}

/**
 * 随界域征服进度动态计算魔物从者在籍总上限（旧档超限仅拦截新召唤，不删旧人）：
 *   开局 1 / 人间 40% 2 / 征服人间 4 / 征服精灵 6 / 征服龙山 8 / 征服天界 12
 * @returns {number}
 */
function get_follower_limit() {
  if ((era.get('flag:91') || 0) >= 1) return 12;
  if ((era.get('flag:89') || 0) >= 1) return 8;
  if ((era.get('flag:87') || 0) >= 1) return 6;
  if ((era.get('flag:82') || 0) !== 0) return 4;
  if ((era.get('flag:81') || 0) >= 4000) return 2;
  return 1;
}

/**
 * 读取指定精英魔物模板（201..210）的分阶配置与界域解锁状态。
 * @param {number} template_id
 */
function get_elite_tier_info(template_id) {
  const human_40 =
    (era.get('flag:81') || 0) >= 4000 || (era.get('flag:82') || 0) !== 0;
  const human_done = (era.get('flag:82') || 0) !== 0;

  if (ELITE_LOW_IDS.has(template_id)) {
    return {
      tier_group: 'low',
      label: '低阶',
      unlocked: true,
      unlock_hint: '开局解锁',
      min_tier: 2, // Tier 3+
      req_count: 15,
      base_gold: 10000,
      req_mp: 2000,
    };
  }
  if (ELITE_MID_IDS.has(template_id)) {
    return {
      tier_group: 'mid',
      label: '中阶',
      unlocked: human_40,
      unlock_hint: '需攻破人间界 40% 解锁',
      min_tier: 4, // Tier 5+
      req_count: 25,
      base_gold: 40000,
      req_mp: 2500,
    };
  }
  return {
    tier_group: 'high',
    label: '高阶',
    unlocked: human_done,
    unlock_hint: '需征服人间界解锁',
    min_tier: 6, // Tier 7+
    req_count: 40,
    base_gold: 90000,
    req_mp: 3500,
  };
}

/**
 * 计算当前召唤指定精英魔物从者所需的【单只阶位门槛 + 实兵数量】【契约金】【魔王气力】：
 * - 首只基础契约金：低阶 10000G / 中阶 40000G / 高阶 90000G；
 * - 保留在籍递增（每多 1 名在籍 +15%）与同种 ×1.5 倍率；
 * - 额外消耗魔王当前气力：低阶 2000 / 中阶 2500 / 高阶 3500。
 */
function calc_summon_requirement(template_id, is_monster_guard = true) {
  const tier_info = get_elite_tier_info(template_id);
  const active_cnt = count_active_followers();
  const species_cnt = is_monster_guard ? count_species_followers(template_id) : 0;
  const same_mult = is_monster_guard && species_cnt > 0 ? 1.5 : 1.0;
  const active_mult = is_monster_guard ? 1 + active_cnt * 0.15 : 1.0;
  const req_gold = Math.round(tier_info.base_gold * active_mult * same_mult);
  return {
    tier_info,
    min_tier: tier_info.min_tier,
    req_count: tier_info.req_count,
    req_gold,
    req_mp: tier_info.req_mp,
    species_cnt,
    active_cnt,
  };
}

/**
 * show_shop_monster：召唤系列三个画面的公共头行。
 */
function show_shop_monster() {
  try {
    emit_generic_subpage_ui({
      subpage: 'summon',
      title: '魔物召唤祭坛',
      bannerCrest: MONSTER_CRESTS.demon_legion,
      troopCards: collect_dungeon_troop_races(era),
      quickActions: [{ acc: 999, label: '返回据点', isExit: true }],
    });
  } catch (err) {
    log_caught_error('page/page-monster-shop:ui', err);
  }
  // CUSTOMDRAWLINE = → 本屏的分隔线走实线（page-shop-trap.js 同款近似）
  era.print('召唤');
  era.print('《需要献祭达到阶位门槛的同类实兵怪物，并支付契约金与魔王气力来召唤精英魔物从者》');
  const _act_cnt = count_active_followers();
  const _cur_limit = get_follower_limit();
  const _gold_pct = Math.round(_act_cnt * 15);
  era.print(`（当前在籍魔物从者：${_act_cnt}/${_cur_limit} 名 [随界域进度最高 ${FOLLOWER_LIMIT_MAX} 名] | 同种限 ${MAX_PER_SPECIES} 名 | 在籍契约金递增 +${_gold_pct}%，同种第 2 名 ×1.5）`);
  era.drawLine({ isSolid: true });
  // PRINTV DAY+1 / PRINT 日 / PRINTL  午前|午后
  era.print(
    `${era_flag.day_count + 1}日${era_flag.time === 0 ? ' 午前' : ' 午后'}`,
  );
  era.print(`所持金：${era_flag.money}点 | 魔王气力：${era.get('base:0:1') || 0}/${era.get('maxbase:0:1') || 0}`);
  era.drawLine({ isSolid: true });
}

/**
 * monster_shop：召唤魔物从者的入口。
 *
 * 流程：入口菜单（[1] 召唤 / [999] 返回）→ 从者数上限检查（≥ 30 拒绝）
 * → 性别选择（1/2/3）→ 种族选择（1-9）→ select_monster → buy_monster
 * → 入队与角色生成（CHAR_MAKE）→ 确认（[0] 就它 / [1] 再换一个）。
 *
 * @param {(n: number) => number} [rand] RAND:N 随机源（透传给 CHAR_MAKE 与
 *   monster_data 的两处骰子；缺省均匀随机）
 * @returns {Promise<number>} 恒 return 0
 */
async function monster_shop(rand) {
  // TFLAG:100/101/102 = 0（文件头第 1 条）
  shop_state.race = 0;
  shop_state.race2 = 0;
  shop_state.chosen = 0;

  // 第一层入口：[1] 召唤精英魔物从者 / [2] 异界勇者名册（正式盘活原版 [2] 号位）
  for (;;) {
    await change_screen();
    with_deferred_flush(() => {
      try {
        emit_generic_subpage_ui({
          subpage: 'summon',
          title: '召唤祭坛 / 魔物与异界名册',
          crestCards: [
            {
              acc: 1,
              title: '魔物军团祭坛',
              subtitle: '献祭地下城实兵召唤魔物从者',
              image: MONSTER_CRESTS.demon_legion,
            },
            {
              acc: 2,
              title: '异界勇者名册',
              subtitle: '浏览多 IP 异界勇者与定向召唤',
              image: MONSTER_CRESTS.hero_roster,
            },
          ],
          quickActions: [{ acc: 999, label: '返回据点', isExit: true }],
        });
      } catch (err) {
        log_caught_error('page/page-monster-shop:entry_ui', err);
      }
      era.drawLine({ isSolid: true });
      era.print('召唤');
      era.drawLine();
      era.printButton('召唤精英魔物从者', 1, {
        title: '消耗同类低阶魔物与契约金，召唤可控参战的精英魔物从者。',
      });
      era.printButton('异界勇者名册', 2, {
        title: '浏览与开关多 IP 异界勇者预设包，调整自然混入概率或消耗金钱/淫魔精粹定向召唤至 1F。',
      });
      era.drawLine({ isSolid: true });
      era.printButton('返回', 999);
    });
    const entryRes = await era.input();
    if (entryRes === 999) {
      clear_shop();
      return 0;
    }
    if (entryRes === 2) {
      await isekai_roster_menu(rand);
      continue;
    }
    if (entryRes === 1) {
      const follower_count = count_active_followers();
      const cur_limit = get_follower_limit();
      if (follower_count >= cur_limit) {
        era.print(`召唤的魔物从者已达当前界域编制上限（${follower_count}/${cur_limit}名），推进界域征服进度可扩张从者编制。`);
        await era.waitAnyKey();
        continue;
      }
      break;
    }
  }

  // 性别选择
  let sex_coin = 0;
  for (;;) {
    await change_screen();
    show_shop_monster();
    era.print('请选择要召唤的魔物从者的性别');
    // 列排版的纯文本选项与返回一并升格为按钮（#572）
    era.printButton('男性', 1);
    era.printButton('女性', 2);
    era.printButton('扶她', 3);
    era.drawLine({ isSolid: true });
    era.printButton('返回', 999);
    const result = await era.input();
    if (result === 999) {
      clear_shop();
      return 0;
    }
    if (result > SEX_MAX) {
      continue; // （CLEARLINE 1 后回标签）
    }
    sex_coin = result;
    if (result === 0) {
      continue;
    }
    break;
  }

  // 种族选择
  for (;;) {
    // 每轮绘制前换屏：画面上只有当前这一屏（ADR-0009）
    await change_screen();
    show_shop_monster();
    // 三行列排版的纯文本选项与返回一并升格为按钮（#572）
    era.printButton('兽人类', 1);
    era.printButton('史莱姆类', 2);
    era.printButton('昆虫类', 3);
    era.printButton('植物类', 4);
    era.printButton('触手类', 5);
    era.printButton('妖精类', 6);
    era.printButton('巨人类', 7);
    era.printButton('魔人类', 8);
    era.printButton('魔兽类', 9);
    era.drawLine({ isSolid: true });
    era.printButton('返回', 999);
    era.print('\u3000请选择魔物从者的种类');
    const result = await era.input();
    if (result === 999) {
      clear_shop();
      return 0;
    }
    if (result > RACE_MAX) {
      continue;
    }
    if ((await select_monster(result, rand)) === 0) {
      continue; // SIF RESULT == 0 → GOTO INPUT_LOOP
    }
    break;
  }

  // $ADD_CHARA：入队、生成、确认
  for (;;) {
    // 每轮绘制前换屏：画面上只有当前这一屏（ADR-0009）——「再换一个」
    // 会把上一张角色卡整屏换掉
    await change_screen();
    const template_id = shop_state.chosen; // CHARA = TFLAG:102（预设编号 201..210）
    const a = allocate_follower_slot(template_id);
    if (a === template_id) {
      era.addCharacter(a);
    } else {
      era.addCharacter([a, template_id]);
    }
    await add_chara_ex(template_id);
    try {
      require('#/chara/chara-portcflag').init_portcflag(a);
    } catch (_) {
      /* ignore */
      log_caught_error('page/page-monster-shop:monster_shop', _);
    }
    // 手选性别交给生成管线，在经验、外貌与身体数据生成之前生效。
    await char_make(a, 0, 0, rand, sex_coin, template_id); // CALL CHAR_MAKE; A = RESULT
    chara(a).invasion.状态 = 0; // CFLAG:A:1 = 0
    // 善良値調整
    if ((era.get(`cflag:${a}:151`) || 0) < -100) {
      chara(a).chara.善恶值 = -100;
    }

    era.print('*****************************************');
    era.print(`${chara_callname(a)}回应了你的召唤……`);
    era.print('*****************************************');
    await era.waitAnyKey(); // PRINTW
    // CALL SHOW_CHARA_INFO, A, -2（#390 起真身；-2 = 贡品信息页。rand 一路透传：标题的身体数据生成吃随机）
    await show_chara_info(a, -2, rand);
    era.print(`确定要召唤${chara_callname(a)}么？`);
    era.print('');
    era.print('');
    // [0] 就是 他/她 了  [1] 再换一个（花费1500）→ 按钮（#572）
    const gender_word = talent(a, 122) !== 0 ? '他' : '她';
    era.printButton(`就是${gender_word}了`, 0);
    era.printButton('再换一个（花费1500）', 1);

    const result = await era.input();
    if (result !== 1) {
      return 0; // （[0] 与其余输入都落到函数尾）
    }
    // 再换一个：退人退钱再走一遍 $ADD_CHARA
    if (era_flag.money < SUMMON_FEE) {
      era.print('金钱不够！');
      await era.waitAnyKey();
      return 0;
    }
    await party_char_del(a); // CALL PARTY_CHAR_DEL, A
    era.removeCharacter(a); // DELCHARA A
    era_flag.money -= SUMMON_FEE;
    era_exflag.legit_money -= SUMMON_FEE;
    name_reset(); // CALL NAME_RESET
  }
}

/**
 * select_follower：魔物召唤商品筛选与采购核。
 *
 * @param {object} options
 * @param {number} options.arg0 种族选择的输入
 * @param {() => void} options.show 头行绘制（show_shop_monster）
 * @param {boolean} options.guard 段内与在售位的两道检查
 * @param {(n: number) => number} [options.rand] RAND:N 随机源
 * @returns {Promise<number>} 1 = 买定、0 = 退回种族选择
 */
async function select_follower({ arg0, show, guard, rand }) {
  // SELECTCASE ARG:0：种族两档的映射（TFLAG:100/101）
  const mapping = {
    1: [1, 1],
    2: [2, 2],
    3: [3, 3],
    4: [4, 4],
    5: [5, 11],
    6: [6, 6],
    7: [7, 7],
    8: [8, 9],
    9: [10, 12],
  };
  const mapped = mapping[arg0];
  if (mapped === undefined) {
    return 0; // CASEELSE → RETURN 0
  }
  [shop_state.race, shop_state.race2] = mapped;

  for (;;) {
    // 每轮绘制前换屏：画面上只有当前这一屏（ADR-0009）
    await change_screen();
    show();
    era.print(
      '需要献祭达到指定阶位门槛（Tier）的同类实兵怪物达到规定数量，并支付契约金与魔王当前气力。',
    );
    era.print('目录解锁：低阶开局可用；中阶需攻破人间界 40%；高阶需征服人间界。');

    const items = [];
    let shown = 0;
    for (let id = MONSTER_IDS.start; id < MONSTER_IDS.end; id += 1) {
      if (item_price(id) === 0) {
        continue;
      }
      const sp_cnt = guard ? count_species_followers(id) : (era.getAddedCharacters().includes(id) ? MAX_PER_SPECIES : 0);
      if (sp_cnt >= MAX_PER_SPECIES) {
        era.set(`itemsales:${id}`, 0);
        continue;
      }
      const race2 = csv_talent(id, RACE_TALENT);
      if (race2 !== shop_state.race && race2 !== shop_state.race2) {
        era.set(`itemsales:${id}`, 0);
        continue;
      }
      const { tier_info, min_tier, req_count, req_gold, req_mp } = calc_summon_requirement(id, guard);
      if (guard && !tier_info.unlocked) {
        era.set(`itemsales:${id}`, 0);
        items.push({
          content: `[未解锁] ${item_name(id)}（${tier_info.label} · ${tier_info.unlock_hint}）`,
          config: { color: '#888888' },
        });
        continue;
      }
      const count_tag = guard ? ` [在籍：${sp_cnt}/${MAX_PER_SPECIES}]` : '';
      items.push([
        id,
        `${item_name(id)}[${tier_info.label}]${count_tag} 需Tier${min_tier + 1}+×${req_count} (${req_gold}G / 气力${req_mp})`,
        {
          title: `召唤选项（${tier_info.label}，同种最多在籍 ${MAX_PER_SPECIES} 名，当前在籍 ${sp_cnt} 名）。需同种族 Tier ${min_tier + 1}+ 实兵累计 ${req_count} 只、契约金 ${req_gold}G、魔王气力 ${req_mp} 点。`,
        },
      ]);
      era.set(`itemsales:${id}`, 1); // 購入可能フラグ
      shown += 1;
    }
    print_button_grid(items, COLUMNS);

    era.drawLine({ isSolid: true });
    // #710：返回与商品格整轮一起按钮化。
    era.printButton('返回', 999);
    era.print(shown === 0 ? '当前阶段没有可召唤的魔物从者' : '请选择要召唤的魔物从者');

    const result = await era.input();
    if (result === 999) {
      return 0;
    }
    if (guard) {
      if (result < MONSTER_IDS.start || result > MONSTER_IDS.end) {
        continue;
      }
      if ((era.get(`itemsales:${result}`) || 0) === 0) {
        continue;
      }
    }
    const req_info = calc_summon_requirement(result, guard);
    if (guard && !req_info.tier_info.unlocked) {
      era.print(`${item_name(result)}尚未解锁（${req_info.tier_info.unlock_hint}）。`);
      await era.waitAnyKey();
      continue;
    }
    if (guard && count_active_followers() >= get_follower_limit()) {
      era.print(`召唤的魔物从者已达当前界域编制上限（${get_follower_limit()}名），无法继续召唤。`);
      await era.waitAnyKey();
      continue;
    }
    if ((guard && req_info.species_cnt >= MAX_PER_SPECIES) || (!guard && era.getAddedCharacters().includes(result))) {
      era.print(`该魔物从者在场数量已达上限（最多 ${MAX_PER_SPECIES} 名），无法继续召唤。`);
      await era.waitAnyKey();
      continue;
    }
    // 钱不够则重问
    if (era_flag.money < req_info.req_gold) {
      era.print(
        `虽然魔物从者都不是物质的女孩，但必要的契约金钱（${req_info.req_gold}点）总是要准备的吧～贫穷的魔王大人哦！`,
      );
      await era.waitAnyKey();
      continue;
    }
    // 魔王当前气力不足拦截
    const cur_maou_mp = era.get('base:0:1') || 0;
    if (cur_maou_mp < req_info.req_mp) {
      era.print(
        `魔王当前气力不足（当前 ${cur_maou_mp}，召唤${req_info.tier_info.label}精英魔物需要 ${req_info.req_mp} 点气力），请先休整恢复后再召唤。`,
      );
      await era.waitAnyKey();
      continue;
    }

    shop_state.chosen = result; // TFLAG:102 = RESULT
    if ((await buy_follower({ show, rand, guard })) === 0) {
      continue; // SIF RESULT == 0 → GOTO INPUT_LOOP
    }
    return 1;
  }
}

/**
 * select_monster：种族 → 商品陈列 → buy_monster。
 * @param {number} arg0 种族选择的输入
 * @param {(n: number) => number} [rand] RAND:N 随机源（透传给 monster_data）
 * @returns {Promise<number>} 1 = 买定、0 = 退回种族选择
 */
async function select_monster(arg0, rand) {
  return select_follower({
    arg0,
    show: show_shop_monster,
    guard: true,
    rand,
  });
}

/**
 * buy_follower：魔物召唤祭品筛选与契约成交核。
 *
 * 祭品表（MONS）按「同种族（CSVTALENT 的 319 与两档任一相等）且在库
 * （ITEM:LCOUNT > 0）」收集，字段：编号 / 等级（E:501）/ 持有数 /
 * 已选数。合计等级达到商品价即成交，否则继续挑。
 *
 * @param {object} options
 * @param {() => void} options.show 头行绘制
 * @param {(n: number) => number} [options.rand] RAND:N 随机源
 * @returns {Promise<number>} 1 = 成交、0 = 取消或祭品不足
 */
async function buy_follower({ show, rand, guard = true }) {
  const target = shop_state.chosen; // TFLAG:102
  const { tier_info, min_tier, req_count, req_gold, req_mp, species_cnt } =
    calc_summon_requirement(target, guard);
  if (guard && count_active_followers() >= get_follower_limit()) {
    era.print('在籍魔物从者已达当前界域编制上限，召唤取消，金钱、气力与祭品未扣除。');
    await era.waitAnyKey();
    return 0;
  }
  if ((guard && species_cnt >= MAX_PER_SPECIES) || (!guard && era.getAddedCharacters().includes(target))) {
    era.print('该魔物从者在场数已达上限，召唤取消，金钱、气力与祭品未扣除。');
    await era.waitAnyKey();
    return 0;
  }
  if ((era.get('base:0:1') || 0) < req_mp) {
    era.print(`魔王当前气力不足（需要 ${req_mp} 点气力），召唤取消。`);
    await era.waitAnyKey();
    return 0;
  }

  // 扫描同类魔物表与库存，计算该种族表内最高 tier 与库存最高 tier
  const same_race_entries = [];
  let table_max_tier = -1;
  let stock_max_tier = -1;
  for (let id = 100; id < 200; id += 1) {
    const data = read_monster(id, rand);
    if (data.race2 === shop_state.race || data.race2 === shop_state.race2) {
      const tier = Math.trunc((id - 100) / 10);
      const stock = era.get(`item:${id}`) || 0;
      if (data.level > 0 || item_name(id)) {
        if (tier > table_max_tier) table_max_tier = tier;
      }
      if (stock > 0) {
        if (tier > stock_max_tier) stock_max_tier = tier;
        same_race_entries.push({ id, tier, level: data.level, stock });
      }
    }
  }

  // 若该种族高阶兵种表内最高 tier 不足门槛，回落到该种族库存中最高可用 tier，避免死锁
  let effective_min_tier = min_tier;
  if (table_max_tier < min_tier) {
    effective_min_tier = stock_max_tier >= 0 ? Math.min(min_tier, stock_max_tier) : Math.max(0, table_max_tier);
  }

  // 收集符合阶位门槛的同类祭品
  const offering = new Map(); // 编号 → { tier, level, stock, picked }
  let total_count = 0;
  for (const entry of same_race_entries) {
    if (entry.tier >= effective_min_tier) {
      offering.set(entry.id, {
        tier: entry.tier,
        level: entry.level,
        stock: entry.stock,
        picked: 0,
      });
      total_count += entry.stock;
    }
  }

  if (offering.size === 0) {
    era.print(`没有符合阶位门槛（同种族 Tier ${effective_min_tier + 1}+）的怪物库存作为祭品。`);
    await era.waitAnyKey();
    return 0;
  }
  if (total_count < req_count) {
    era.print(
      `*作为祭品的同种族 Tier ${effective_min_tier + 1}+ 实兵数量不足（当前 ${total_count} 只，需要 ${req_count} 只）*`,
    );
    await era.waitAnyKey();
    return 0;
  }

  let picked_count = 0;

  for (;;) {
    await change_screen();
    show();

    if (req_count - picked_count <= 0) {
      // 已凑够实兵数量：确认召唤
      era.print('现在被选择的祭品怪物');
      for (const line of sacrifice_rows(offering)) {
        era.print(line);
      }
      era.print(`已选实兵数量：${picked_count}/${req_count} 只（要求 Tier ${effective_min_tier + 1}+）`);
      era.drawLine({ isSolid: true });
      era.print(
        `要以这些怪物（共 ${picked_count} 只）为代价，加上 ${req_gold} 点金钱与 ${req_mp} 点魔王气力，来召唤 ${item_name(target)}（${tier_info.label}）吗？`,
      );
      era.printButton('好的', 0);
      era.printButton('不要', 1);

      const result = await era.input();
      if (result === 1) {
        return 0;
      }
      if (result !== 0) {
        continue;
      }
      // 最终确认后再查在场状态、金钱与气力，任何拒绝都发生在扣除之前
      if (guard && count_active_followers() >= get_follower_limit()) {
        era.print('在籍魔物从者已达当前界域编制上限，召唤取消，金钱、气力与祭品未扣除。');
        await era.waitAnyKey();
        return 0;
      }
      if ((guard && count_species_followers(target) >= MAX_PER_SPECIES) || (!guard && era.getAddedCharacters().includes(target))) {
        era.print('该魔物从者在场数已达上限，召唤取消，金钱、气力与祭品未扣除。');
        await era.waitAnyKey();
        return 0;
      }
      const cur_mp_final = era.get('base:0:1') || 0;
      if (cur_mp_final < req_mp) {
        era.print(`魔王当前气力不足（当前 ${cur_mp_final}，需要 ${req_mp}），召唤取消。`);
        await era.waitAnyKey();
        return 0;
      }
      // 成交：扣钱、扣魔王气力、扣祭品
      era_flag.money -= req_gold;
      era_exflag.legit_money -= req_gold;
      era.set('base:0:1', Math.max(0, cur_mp_final - req_mp));
      for (const [id, info] of offering) {
        if (info.picked === 0) {
          continue;
        }
        era.set(`item:${id}`, (era.get(`item:${id}`) || 0) - info.picked);
      }
      try {
        await require('#/system/quest-bus').quest_report('summon');
      } catch (_) {
        /* 增益层 */
        log_caught_error('page/page-monster-shop:buy_follower', _);
      }
      return 1;
    }

    // 还差实兵数量：列出可选祭品，继续挑
    era.print(`请选择同种族 Tier ${effective_min_tier + 1}+ 实兵怪物作为祭品`);
    era.print(`剩余需要数量：${req_count - picked_count} 只（已选 ${picked_count}/${req_count} 只）`);
    era.print('现在被选择的怪物');
    for (const line of sacrifice_rows(offering)) {
      era.print(line);
    }
    era.drawLine({ isSolid: true });
    const pick_items = [];
    for (const [id, info] of offering) {
      pick_items.push([
        id,
        `${item_name(id)} [Tier${info.tier + 1}/LV:${info.level}] ${info.stock} - ${info.picked} 只`,
        {
          title: `当前祭品：Tier ${info.tier + 1}（等级 ${info.level}），库存 ${info.stock}，已选 ${info.picked}。点击选择 1 只祭品，凑齐 ${req_count} 只后进入成交确认。`,
        },
      ]);
    }
    print_button_grid(pick_items, COLUMNS);
    era.drawLine({ isSolid: true });
    era.printButton('自动选满剩余祭品', 888);
    era.printButton('返回', 999);
    era.print('');

    const result = await era.input();
    if (result === 999) {
      return 0;
    }
    if (result === 888) {
      let need = req_count - picked_count;
      for (const [, info] of offering) {
        if (need <= 0) break;
        const avail = info.stock - info.picked;
        if (avail > 0) {
          const take = Math.min(avail, need);
          info.picked += take;
          picked_count += take;
          need -= take;
        }
      }
      continue;
    }
    if (result < 100 || result >= 200) {
      continue;
    }
    const info = offering.get(result);
    if (info === undefined) {
      continue;
    }
    if (info.stock === info.picked) {
      era.print('已经没有了');
      await era.waitAnyKey();
      continue;
    }
    info.picked += 1;
    picked_count += 1;
  }
}

/**
 * MONS 的祭品行（两处同形）：`名字 LV:{等级} {已选}只`，
 * 每两格一行。
 * @param {Map<number, {level: number, stock: number, picked: number}>} offering
 * @returns {string[]}
 */
function sacrifice_rows(offering) {
  const rows = [];
  let row = '';
  let columns = 0;
  for (const [id, info] of offering) {
    if (info.picked === 0) {
      continue;
    }
    row +=
      `${pad_display(item_name(id), SACRIFICE_NAME_WIDTH)} ` +
      `LV:${info.level} ${pad_left(String(info.picked), SACRIFICE_COUNT_WIDTH)}只\u3000\u3000`;
    columns += 1;
    if (columns % COLUMNS === 0) {
      rows.push(row);
      row = '';
    }
  }
  if (row !== '') {
    rows.push(row); // SIF !LINEISEMPTY() → PRINTL
  }
  return rows;
}

/**
 * `CALL MONSTER_DATA, LCOUNT, 5` 的等价物：祭品判定要的两个数（E:501 等级、
 * E:507 种族2）。真身在 dungeon/monster-data.js 的 `monster_data`
 * （ARG:1 = 5 时只算属性、不落任何赋值）。
 * @param {number} id 怪物编号
 * @param {(n: number) => number} [rand] RAND:N 随机源（缺省均匀随机）
 * @returns {{level: number, race2: number}}
 */
function read_monster(id, rand) {
  // 延迟 require：monster-data 顶层取 page-life-list（→ page-select-target
  // → monster-play → monster-data）的环，加载期取会拿到半成品
  // （page-life-list.js:290-298 的同款处置）
  const { e_get, monster_data } = require('#/dungeon/monster-data');
  monster_data(id, 5, -1, -1, -1, rand);
  return { level: e_get(501), race2: e_get(507) };
}

/**
 * buy_monster：召唤祭品核入口。
 * @param {(n: number) => number} [rand] RAND:N 随机源（monster_data 的骰子）
 * @returns {Promise<number>} 1 = 召唤成功、0 = 取消或祭品不足
 */
async function buy_monster(rand) {
  return buy_follower({ show: show_shop_monster, rand });
}

module.exports = {
  monster_shop,
  show_shop_monster,
  select_monster,
  buy_monster,
  // 魔物召唤流程的两份底层核心函数
  select_follower,
  buy_follower,
  get_follower_limit,
  get_elite_tier_info,
  calc_summon_requirement,
  shop_state,
};
