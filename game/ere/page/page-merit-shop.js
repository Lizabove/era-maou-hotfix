/**
 * @file 功勋商店（2026-10-24 真机反馈四轮重做；2026-10-25 二期审计 1A+2A+3A 调价改名与新特权；
 *       2026-11-28 全量审计重构：草稿事务化 + 前端强禁用兜底 + 宿命俘虏可增可减 + 安全返回标题）。
 * 多周目启程前的功勋商店。
 *
 * 【设计口径（操作者拍板）】魔玉卖的是**继承权与规则改写**，不卖数值垫子：
 *   ・继承区（每轮勾选）：钱/角色/道具/魔物/设施与布防/威望/
 *     侵攻度/位面真名——全套占 14 点轮回预算；不勾的域在重置前清回初始；
 *   ・规则区（买断，global:merit_own，之后每次开局自动生效；本页内预选可撤回，启程后原子落盘）；
 *   ・素质区（买断）：开门素质——每次开局给在队全员（含新招宿命俘虏）盖章；
 *   ・宿命俘虏：成功招募才占本轮预算，支持 +1/-1 自由增减。
 * 仅新买断扣永久魔玉；扣后每枚对应本轮 1 点预算。预算不写入存档，不结转。
 *
 * 流程位置：page-newgame-plus 的 start_second_run——通关档校验通过后、
 * 域清除/进度重置之前。侵攻度快照由调用方在 loadData 后先行捕获。
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { jade, spend_jade } = require('#/system/achievement-bus');
const {
  merit_owned,
  merit_purchased,
  merit_set_own,
  stamp_merit_talents,
  merit_apply_passives,
} = require('#/system/merit-rules');
const { print_button_grid } = require('#/utils/button-grid');
const { log_caught_error } = require('#/utils/safe-catch');
const { emit_merit_shop_ui } = require('#/utils/subpage-ui-payload');

const CANCEL_ACC = 0;
const CHARA_FILTER_ACC = 20;
const RESET_ACC = 998;
const RETURN_ACC = 999;

/** 核心剧情固定角色号（筛选器快捷预设 [902] 使用） */
const CORE_STORY_CIDS = new Set([17, 20, 21, 22, 23, 24, 31, 32, 33, 34, 35, 36, 37]);

/** 继承角色人数阶梯计费（0人=0 / 1~5人=1 / 6~15人=2 / 16+人=3） */
function calc_chara_inherit_cost(count) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  if (n <= 0) return 0;
  if (n <= 5) return 1;
  if (n <= 15) return 2;
  return 3;
}

/** 返回通关档全部可继承角色 ID（cid > 0，升序） */
function get_inheritable_roster() {
  const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
  return added.filter((cid) => cid > 0).sort((a, b) => a - b);
}

/** 判断角色是否为核心剧情角色（固定剧情角色或十阶远征唯一首领） */
function is_core_story_chara(cid) {
  if (CORE_STORY_CIDS.has(cid)) return true;
  return (era.get(`cflag:${cid}:9387`) || 0) > 0;
}

/** 判断角色是否已陷落（爱慕 85 或 淫乱 76） */
function is_fallen_chara(cid) {
  return (era.get(`talent:${cid}:85`) || 0) === 1 || (era.get(`talent:${cid}:76`) || 0) === 1;
}

/** 读取角色简短标签（用于细选名册列表展示） */
function format_roster_entry_label(cid) {
  const name = era.get(`callname:${cid}:-1`) || `角色#${cid}`;
  const lv = era.get(`cflag:${cid}:9`) || 0;
  const aff = era.get(`cflag:${cid}:2`) || 0;
  const tags = [];
  if (cid === 37) tags.push('默认补回');
  if (era.get(`talent:${cid}:85`) === 1) tags.push('爱慕');
  else if (era.get(`talent:${cid}:76`) === 1) tags.push('淫乱');
  if ((era.get(`cflag:${cid}:9387`) || 0) > 0) tags.push('首领');
  const tagText = tags.length > 0 ? ` [${tags.join('·')}]` : '';
  return `#${cid} ${name} Lv.${lv} 好感${aff}${tagText}`;
}

/** 继承区（每轮勾选；角色继承按人数阶梯 1/2/3 点计费，全套满编合计 14 点预算） */
const INHERITS = [
  { key: 'money', btn: 1, name: '旧朝金库 / 继承金钱', desc: '通关档的金库余额原样带入新周目', cost: 1 },
  { key: 'chara', btn: 2, name: '后宫随行 / 继承角色', desc: '可按人细分勾选；阶梯计费 1~5人=1点 / 6~15人=2点 / 16+人=3点', cost: 3 },
  { key: 'items', btn: 3, name: '刑具封存 / 继承道具', desc: '调教道具、药剂与陷阱的库存持有物原样保留', cost: 1 },
  { key: 'monsters', btn: 4, name: '旧部魔军 / 继承魔物', desc: '召唤囤下的魔物兵库存全量保留', cost: 1 },
  { key: 'facilities', btn: 5, name: '不朽迷宫 / 继承设施', desc: '九层地下城的设施、已装陷阱与魔导戒指布防原样保留', cost: 2 },
  { key: 'prestige', btn: 6, name: '余威犹存 / 继承威望', desc: '魔王威望带入新周目，商店街税率与贷款额度直接顶档', cost: 2 },
  { key: 'invade', btn: 7, name: '前线疆图 / 继承侵攻度', desc: '四大界域的侵攻度原样带走，省去重新推图', cost: 2 },
  { key: 'boss_awaken', btn: 8, name: '位面真名 / 首领二阶觉醒', desc: '十阶远征首领的一阶生擒权能与二阶真名解放状态跨周目原样保留，开局即享双阶位面权能', cost: 2 },
];

/** 规则区（买断；效果见 merit-rules.js 头注） */
const RULES = [
  { key: 'vip', btn: 11, name: '议会贵宾', desc: '悬赏告示板每批免费换批上限从 3 次升至 6 次', cost: 3 },
  { key: 'regulars', btn: 12, name: '议会常客', desc: '悬赏告示板关闭一星入门池，只刷高赏金的二星差事', cost: 4 },
  { key: 'heroes', btn: 13, name: '英杰云集', desc: '来袭勇者基础等级抬到 20，捕获赏金与威胁同步提升', cost: 6 },
  { key: 'golden', btn: 14, name: '黄金商路', desc: '地下城商店街每日结算税金翻倍', cost: 6 },
  { key: 'era', btn: 15, name: '双百王权', desc: '主线百日大考结算大限从 100 天延至 200 天', cost: 8 },
  { key: 'patron', btn: 16, name: '议会金主', desc: '悬赏现金赏金与里程碑嘉奖永久 ×1.5，取代旧 ×1.2 且不叠加', cost: 10 },
  { key: 'unleash', btn: 17, name: '言出法随 / 百无禁忌', desc: '调教指令的实行值判定自动通过，扩张、服装等物理门照旧', cost: 15 },
  { key: 'blackmarket', btn: 18, name: '黑市通行证', desc: '开局直接解锁商店全部五级货架，无需再刷累计消费门槛', cost: 6 },
  { key: 'scholar', btn: 19, name: '渊博魔王', desc: '开局魔王本人自动习得【魔界知识】【调合知识】【淫魔知识】【魔虫知识】【工程知识】', cost: 8 },
];

/** 素质区（买断；每次开局给在队全员盖章） */
const STAMPS = [
  { key: 'maso', btn: 21, name: '耽溺指尖之印', desc: '开局在队全员自带【自慰狂】', cost: 4 },
  { key: 'nymph', btn: 22, name: '渴求交合之印', desc: '开局在队全员自带【性爱狂】', cost: 4 },
  { key: 'anal', btn: 23, name: '后庭盛开之印', desc: '开局在队全员自带【尻穴狂】', cost: 4 },
  { key: 'milk', btn: 24, name: '乳海沉沦之印', desc: '开局在队全员自带【弄乳狂】', cost: 4 },
  { key: 'lewd', btn: 25, name: '媚骨天成之印', desc: '开局在队全员自带【淫乱】', cost: 6 },
  { key: 'beloved', btn: 26, name: '一见倾心之印', desc: '开局在队全员自带【爱慕】且初始好感度保底 2000', cost: 6 },
];

const ALL_PERMANENT = [...RULES, ...STAMPS];

const RECRUIT = {
  btn: 30,
  dec_btn: 31,
  key: 'recruit',
  name: '宿命俘虏 / 无名勇者',
  desc: '开局当场生成一名随机勇者候补，可换人、可改性格与发色',
  cost: 2,
  cap: 3,
};

const BUDGET_HINT = '只有买断扣永久魔玉。继承和招募只占本轮预算；下次按永久余额重置，不累积。';

/** 勇者空位数（支持 1..16 与 41..88 全 64 槽；细选继承时按实际保留名单动态释放被剔除槽位） */
function free_hero_slots(sel = null, selected_charas = null) {
  if (sel && !sel.chara) return 64;
  try {
    const {
      get_free_random_hero_slots,
      is_random_hero_slot,
      is_special_hero_occupant,
    } = require('#/chara/chara-category');
    if (sel?.chara && selected_charas instanceof Set) {
      let occupied = 0;
      for (const cid of selected_charas) {
        if (is_random_hero_slot(cid) && !is_special_hero_occupant(cid)) {
          occupied += 1;
        }
      }
      return Math.max(0, 64 - occupied);
    }
    if (sel?.chara && Array.isArray(selected_charas)) {
      let occupied = 0;
      for (const cid of selected_charas) {
        if (is_random_hero_slot(cid) && !is_special_hero_occupant(cid)) {
          occupied += 1;
        }
      }
      return Math.max(0, 64 - occupied);
    }
    return get_free_random_hero_slots(true).length;
  } catch (_) {
    const added = selected_charas
      ? [...selected_charas]
      : era.getAddedCharacters
        ? era.getAddedCharacters()
        : [];
    let n = 0;
    for (let slot = 1; slot <= 16; slot += 1) {
      if (!added.includes(slot)) n += 1;
    }
    return n;
  }
}

/** 计算角色继承当前实际占用点数（兼容未传明细时按通关档总人数计算） */
function current_chara_inherit_cost(sel, selected_charas = null) {
  if (!sel?.chara) return 0;
  if (selected_charas instanceof Set) return calc_chara_inherit_cost(selected_charas.size);
  if (Array.isArray(selected_charas)) return calc_chara_inherit_cost(selected_charas.length);
  return calc_chara_inherit_cost(get_inheritable_roster().length);
}

function inherit_only_cost(sel, selected_charas = null) {
  let total = 0;
  for (const it of INHERITS) {
    if (!sel[it.key]) continue;
    if (it.key === 'chara') {
      total += current_chara_inherit_cost(sel, selected_charas);
    } else {
      total += it.cost;
    }
  }
  return total;
}

function buyout_only_cost(draft_buy) {
  let total = 0;
  for (const r of ALL_PERMANENT) {
    if (draft_buy[r.key]) total += r.cost;
  }
  return total;
}

function budget_used(sel, recruits, selected_charas = null) {
  return inherit_only_cost(sel, selected_charas) + recruits * RECRUIT.cost;
}

function preview(sel, draft_buy, recruits, selected_charas = null) {
  const held = jade();
  const spent = buyout_only_cost(draft_buy);
  const balance = held - spent;
  const used = budget_used(sel, recruits, selected_charas);
  return { held, spent, balance, used, remain: balance - used };
}

/** 结合持久层与当前草稿态，查询某条买断项当前是否处于启用态 */
function is_active_eff(key, draft_buy, draft_state) {
  if (draft_state[key] === 1 || draft_state[key] === 2) {
    return draft_state[key] === 1;
  }
  if (draft_buy[key]) {
    return true;
  }
  return merit_owned(key);
}

/** 在草稿态下设置某条买断项的启停（自动维护媚骨 lewd 与倾心 beloved 互斥） */
function set_eff_state(key, next_state, draft_buy, draft_state) {
  draft_state[key] = next_state;
  if (next_state === 1 && key === 'lewd' && is_active_eff('beloved', draft_buy, draft_state)) {
    draft_state.beloved = 2;
  } else if (next_state === 1 && key === 'beloved' && is_active_eff('lewd', draft_buy, draft_state)) {
    draft_state.lewd = 2;
  }
}

function draw_shop(sel, draft_buy, draft_state, recruits, notice = '', selected_charas = new Set()) {
  const roster = get_inheritable_roster();
  const { held, spent, balance, used, remain } = preview(sel, draft_buy, recruits, selected_charas);
  const freeSlots = free_hero_slots(sel, selected_charas);
  const maxRecruitable = Math.min(RECRUIT.cap, freeSlots);
  const charaSelCount = sel.chara ? selected_charas.size : 0;
  const charaCurCost = sel.chara ? calc_chara_inherit_cost(charaSelCount) : calc_chara_inherit_cost(roster.length);

  era.drawLine({ isSolid: true });
  era.print('功勋商店 / 轮回血契与旧日功勋');
  era.print(`永久魔玉：${held} 枚 | 预选买断：${spent} 枚 | 买断后剩 ${balance} 枚`);
  era.print(`本轮预算剩 ${remain} / ${balance} 点（已预留 ${used} 点）`);
  era.print(BUDGET_HINT);
  era.drawLine();
  era.print('── 轮回继承 / 每轮勾选，不勾项重置回初始（角色支持按人细选与阶梯计费）──');
  print_button_grid(
    INHERITS.map((it) => {
      const checked = Boolean(sel[it.key]);
      const displayCost = it.key === 'chara' ? charaCurCost : it.cost;
      const canClick = checked || remain >= Math.min(displayCost, it.key === 'chara' ? 1 : it.cost);
      const label =
        it.key === 'chara' && checked
          ? `${it.name} (${charaSelCount}/${roster.length}人) / ${displayCost}点预算 √已选`
          : `${it.name} / ${displayCost}点预算${checked ? ' √已选' : canClick ? '' : ' (不足)'}`;
      return [
        it.btn,
        label,
        {
          disabled: !canClick,
          title: `${it.name} / 本轮占 ${displayCost} 点预算，不扣魔玉 / 状态：${checked ? '已勾选（再点取消）' : canClick ? '未勾选' : '预算不足'}|效果：${it.desc}`,
        },
      ];
    }),
    2,
  );
  era.printButton(
    `筛选随行名册（当前保留 ${charaSelCount}/${roster.length} 人 · 阶梯费 ${sel.chara ? charaCurCost : 0} 点预算）`,
    CHARA_FILTER_ACC,
    {
      disabled: roster.length === 0,
      title: '按人细分勾选要继承的角色，支持快捷筛选（全选/仅核心剧情/仅已陷落/清空）。阶梯计费：1~5人=1点、6~15人=2点、16+人=3点。',
    },
  );
  era.print('── 王权法则 / 一次买断，已购可 0 玉切换启停，未启程前可再点撤回 ──');
  print_button_grid(
    RULES.map((r) => {
      const permBought = merit_purchased(r.key);
      const inDraftBuy = Boolean(draft_buy[r.key]);
      const active = is_active_eff(r.key, draft_buy, draft_state);
      const canClick = permBought || inDraftBuy || remain >= r.cost;
      const tag = permBought
        ? active
          ? ' √启用'
          : ' ○暂停'
        : inDraftBuy
          ? ` √待买断/${r.cost}玉`
          : canClick
            ? ` / ${r.cost}玉`
            : ` / ${r.cost}玉(不足)`;
      const state_tip = permBought
        ? active
          ? '已永久买断并启用，点击 0 玉暂停'
          : '已永久买断当前暂停，点击 0 玉启用'
        : inDraftBuy
          ? `已预选买断（消耗 ${r.cost} 玉，启程时统一扣减），再点可取消`
          : canClick
            ? `点击预选买断（消耗 ${r.cost} 枚魔玉，启程时统一扣减）`
            : `买断需 ${r.cost} 枚魔玉，扣除本轮预留后可用 ${remain} 枚`;
      return [
        r.btn,
        `${r.name}${tag}`,
        { disabled: !canClick, title: `${r.name} / ${state_tip}|效果：${r.desc}` },
      ];
    }),
    3,
  );
  era.print('── 刻印铸型 / 一次买断，媚骨与倾心互斥，未启程前可再点撤回 ──');
  print_button_grid(
    STAMPS.map((st) => {
      const permBought = merit_purchased(st.key);
      const inDraftBuy = Boolean(draft_buy[st.key]);
      const active = is_active_eff(st.key, draft_buy, draft_state);
      const canClick = permBought || inDraftBuy || remain >= st.cost;
      const tag = permBought
        ? active
          ? ' √启用'
          : ' ○暂停'
        : inDraftBuy
          ? ` √待买断/${st.cost}玉`
          : canClick
            ? ` / ${st.cost}玉`
            : ` / ${st.cost}玉(不足)`;
      const state_tip = permBought
        ? active
          ? '已永久买断并启用，点击 0 玉暂停'
          : '已永久买断当前暂停，点击 0 玉启用'
        : inDraftBuy
          ? `已预选买断（消耗 ${st.cost} 玉，启程时统一扣减），再点可取消`
          : canClick
            ? `点击预选买断（消耗 ${st.cost} 枚魔玉，启程时统一扣减）`
            : `买断需 ${st.cost} 枚魔玉，扣除本轮预留后可用 ${remain} 枚`;
      return [
        st.btn,
        `${st.name}${tag}`,
        { disabled: !canClick, title: `${st.name} / ${state_tip}|效果：${st.desc}` },
      ];
    }),
    3,
  );
  era.print('── 宿命候补 / 招募成功才占本轮预算 ──');
  const canAddRecruit = recruits < maxRecruitable && remain >= RECRUIT.cost;
  const canDecRecruit = recruits > 0;
  print_button_grid(
    [
      [
        RECRUIT.btn,
        `${RECRUIT.name} (+1) / ${RECRUIT.cost}点预算` +
          (recruits > 0 ? ` / 已选${recruits}/${maxRecruitable}` : ` / 至多${maxRecruitable}名`),
        {
          disabled: !canAddRecruit,
          title: `${RECRUIT.name} / 每名占 ${RECRUIT.cost} 点本轮预算，当前已选 ${recruits}/${maxRecruitable} 名|效果：${RECRUIT.desc}`,
        },
      ],
      [
        RECRUIT.dec_btn,
        `减少宿命俘虏 (-1)${recruits > 0 ? ` / 释放${RECRUIT.cost}点预算` : ''}`,
        {
          disabled: !canDecRecruit,
          title: '减少 1 名已预选的宿命俘虏候补并立即释放对应的本轮预算。',
        },
      ],
    ],
    2,
  );
  if (notice) {
    era.print([{ content: `▶ ${notice}`, color: '#80ff00' }]);
  }
  era.drawLine();
  era.printButton('启程', RETURN_ACC, {
    disabled: remain < 0,
    title: `启程买断扣 ${spent} 枚永久魔玉，剩 ${balance} 枚。继承和招募预留 ${used} 点本轮预算，下次重置。开局后自动存至 99 号档。`,
  });
  era.printButton('清空本轮选择', RESET_ACC, {
    title: '一键撤销本轮预选的全部继承项、待买断项与宿命俘虏。',
  });
  era.printButton('取消并返回标题', CANCEL_ACC, {
    title: '放弃本次配置并返回标题画面，不扣除任何魔玉。',
  });

  try {
    emit_merit_shop_ui({
      mode: 'merit',
      currencyLabel: '永久魔玉',
      gold: `${held} 枚`,
      subtitleChips: [
        `买断扣 ${spent} 枚`,
        `买断后剩 ${balance} 枚`,
        `本轮预算剩 ${remain} / ${balance} 点`,
      ],
      bonusSummary: notice || BUDGET_HINT,
      tabs: [
        { acc: 990, label: '功勋商店', active: true },
        { acc: RETURN_ACC, label: '启程' },
        { acc: RESET_ACC, label: '清空勾选' },
        { acc: CANCEL_ACC, label: '返回标题', isExit: true },
      ],
      ownedSummary: [],
      sections: [
        {
          title: '轮回继承 / 仅占本轮预算，不勾项重置回初始（角色可细选并按人数阶梯计费）',
          items: [
            ...INHERITS.map((it) => {
              const checked = Boolean(sel[it.key]);
              const displayCost = it.key === 'chara' ? charaCurCost : it.cost;
              const canClick = checked || remain >= Math.min(displayCost, it.key === 'chara' ? 1 : it.cost);
              return {
                acc: it.btn,
                name: it.key === 'chara' && checked ? `${it.name} (${charaSelCount}/${roster.length}人)` : it.name,
                owned: 0,
                priceText: checked
                  ? `已勾选 / ${displayCost} 点预算（再点取消）`
                  : canClick
                    ? `${displayCost} 点预算`
                    : `${displayCost} 点（预算不足）`,
                note: it.desc,
                affordable: canClick,
                disabled: !canClick,
                isActive: checked,
                tooltip: `${it.name} / 本轮占 ${displayCost} 点预算，不扣魔玉 | ${it.desc}`,
              };
            }),
            {
              acc: CHARA_FILTER_ACC,
              name: '筛选随行名册（细选继承角色）',
              owned: charaSelCount,
              priceText: `当前 ${charaSelCount}/${roster.length} 人 · ${sel.chara ? charaCurCost : 0} 点`,
              note: '逐人勾选或快捷筛选；1~5人=1点 / 6~15人=2点 / 16+人=3点',
              affordable: roster.length > 0,
              disabled: roster.length === 0,
              isActive: charaSelCount > 0,
              tooltip: '打开随行名册筛选子菜单，只带走想保留的角色并释放其余槽位。',
            },
          ],
        },
        {
          title: '王权法则 / 一次买断，未启程可撤回，已购可 0 玉切换启停',
          items: RULES.map((r) => {
            const permBought = merit_purchased(r.key);
            const inDraftBuy = Boolean(draft_buy[r.key]);
            const active = is_active_eff(r.key, draft_buy, draft_state);
            const canClick = permBought || inDraftBuy || remain >= r.cost;
            return {
              acc: r.btn,
              name: r.name,
              owned: 0,
              priceText: permBought
                ? active
                  ? '已启用 / 0 玉暂停'
                  : '已暂停 / 0 玉启用'
                : inDraftBuy
                  ? `待买断 / ${r.cost} 玉（再点取消）`
                  : canClick
                    ? `${r.cost} 玉买断`
                    : `${r.cost} 玉（可用不足）`,
              note: r.desc,
              affordable: canClick,
              disabled: !canClick,
              isUpgrade: true,
              isActive: active,
              tooltip: `${r.name} | ${r.desc}`,
            };
          }),
        },
        {
          title: '刻印铸型 / 一次买断，媚骨与倾心互斥，未启程可撤回',
          items: STAMPS.map((st) => {
            const permBought = merit_purchased(st.key);
            const inDraftBuy = Boolean(draft_buy[st.key]);
            const active = is_active_eff(st.key, draft_buy, draft_state);
            const canClick = permBought || inDraftBuy || remain >= st.cost;
            return {
              acc: st.btn,
              name: st.name,
              owned: 0,
              priceText: permBought
                ? active
                  ? '已启用 / 0 玉暂停'
                  : '已暂停 / 0 玉启用'
                : inDraftBuy
                  ? `待买断 / ${st.cost} 玉（再点取消）`
                  : canClick
                    ? `${st.cost} 玉买断`
                    : `${st.cost} 玉（可用不足）`,
              note: st.desc,
              affordable: canClick,
              disabled: !canClick,
              isUpgrade: true,
              isActive: active,
              tooltip: `${st.name} | ${st.desc}`,
            };
          }),
        },
        {
          title: '宿命候补 / 招募成功才占本轮预算（支持增减）',
          items: [
            {
              acc: RECRUIT.btn,
              name: `${RECRUIT.name} (+1)`,
              owned: recruits,
              priceText:
                recruits >= RECRUIT.cap
                  ? `已达上限 (${recruits}/${RECRUIT.cap})`
                  : recruits >= freeSlots
                    ? `空位已满 (${recruits}/${freeSlots})`
                    : remain < RECRUIT.cost
                      ? `${RECRUIT.cost} 点（预算不足）`
                      : `${RECRUIT.cost} 点预算 / 名（已选 ${recruits}/${maxRecruitable}）`,
              note: RECRUIT.desc,
              affordable: canAddRecruit,
              disabled: !canAddRecruit,
              isActive: recruits > 0,
              tooltip: `${RECRUIT.name} / 每名占 ${RECRUIT.cost} 点预算，不扣魔玉 | ${RECRUIT.desc}`,
            },
            {
              acc: RECRUIT.dec_btn,
              name: '减少宿命俘虏 (-1)',
              owned: 0,
              priceText:
                recruits > 0
                  ? `释放 ${RECRUIT.cost} 点预算（当前 ${recruits} 名）`
                  : '当前未选',
              note: '减少 1 名本轮预选的随机勇者候补',
              affordable: canDecRecruit,
              disabled: !canDecRecruit,
              isActive: false,
              tooltip: '减少 1 名已预选的宿命俘虏并释放对应的本轮预算。',
            },
          ],
        },
      ],
    });
  } catch (err) {
    log_caught_error('page/page-merit-shop:ui', err);
  }
}

/**
 * 随行名册细选子菜单（支持分页逐人切换 + 快捷预设 + 阶梯预算实时校验）。
 * @param {Set<number>} selected_charas
 * @param {number} max_chara_budget 当前可供角色继承占用的最大预算点数
 * @returns {Promise<void>}
 */
async function select_inherit_roster_menu(selected_charas, max_chara_budget) {
  const PAGE_SIZE = 20;
  let page = 0;
  let notice = '';

  for (;;) {
    const roster = get_inheritable_roster();
    const maxPage = Math.max(0, Math.ceil(roster.length / PAGE_SIZE) - 1);
    if (page > maxPage) page = maxPage;
    const slice = roster.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
    const curCount = selected_charas.size;
    const curCost = calc_chara_inherit_cost(curCount);

    await require('#/page/components/screen-change').change_screen();
    era.drawLine({ isSolid: true });
    era.print('【筛选随行名册 / 继承角色细选】');
    era.print(`当前已选：${curCount}/${roster.length} 人 | 阶梯费用：${curCost} 点预算（可用上限 ${max_chara_budget} 点）`);
    era.print('计费规则：0 人 = 0 点 ｜ 1~5 人 = 1 点 ｜ 6~15 人 = 2 点 ｜ 16+ 人 = 3 点');
    if (roster.includes(37) && !selected_charas.has(37)) {
      era.print('※ 提示：未勾选露露姆（#37），二周目开局将自动补回初始状态露露姆。');
    }
    era.drawLine();
    print_button_grid(
      [
        [901, `全选全部 (${roster.length}人/${calc_chara_inherit_cost(roster.length)}点)`],
        [902, '仅留核心剧情角色'],
        [903, '仅留已陷落(爱慕/淫乱)'],
        [904, '清空全部 (0人/0点)'],
      ],
      2,
    );
    era.drawLine();
    if (slice.length === 0) {
      era.print('通关档中没有可继承的角色。');
    } else {
      for (const cid of slice) {
        const checked = selected_charas.has(cid);
        era.printButton(
          `${checked ? '√ ' : '○ '}${format_roster_entry_label(cid)}`,
          1000 + cid,
        );
      }
    }
    if (notice) {
      era.print([{ content: `▶ ${notice}`, color: '#80ff00' }]);
      notice = '';
    }
    era.drawLine();
    print_button_grid(
      [
        [990, '上一页', { disabled: page <= 0 }],
        [991, '下一页', { disabled: page >= maxPage }],
        [999, `确认返回（已选 ${curCount} 人 · ${curCost} 点）`],
      ],
      3,
    );

    const pick = await era.input();
    if (pick === 999) return;
    if (pick === 990) {
      if (page > 0) page -= 1;
      continue;
    }
    if (pick === 991) {
      if (page < maxPage) page += 1;
      continue;
    }
    const applyPreset = (ids, label) => {
      const nextCost = calc_chara_inherit_cost(ids.length);
      if (nextCost > max_chara_budget) {
        notice = `【${label}】共 ${ids.length} 人需 ${nextCost} 点预算，超出当前可用上限 ${max_chara_budget} 点，请先逐人取消或释放其他预算。`;
        return;
      }
      selected_charas.clear();
      for (const id of ids) selected_charas.add(id);
      notice = `已应用【${label}】：保留 ${selected_charas.size} 人（占 ${nextCost} 点预算）。`;
    };
    if (pick === 901) {
      applyPreset(roster, '全选全部');
      continue;
    }
    if (pick === 902) {
      applyPreset(roster.filter(is_core_story_chara), '仅留核心剧情角色');
      continue;
    }
    if (pick === 903) {
      applyPreset(roster.filter(is_fallen_chara), '仅留已陷落');
      continue;
    }
    if (pick === 904) {
      selected_charas.clear();
      notice = '已清空随行名册（0 人 · 0 点预算）。';
      continue;
    }
    if (pick > 1000) {
      const cid = pick - 1000;
      if (!roster.includes(cid)) continue;
      if (selected_charas.has(cid)) {
        selected_charas.delete(cid);
        notice = `已取消继承 ${format_roster_entry_label(cid)}（当前 ${selected_charas.size} 人 · ${calc_chara_inherit_cost(selected_charas.size)} 点）。`;
      } else {
        const nextCost = calc_chara_inherit_cost(selected_charas.size + 1);
        if (nextCost > max_chara_budget) {
          notice = `再勾选 1 人后共 ${selected_charas.size + 1} 人，需 ${nextCost} 点预算，超出当前可用上限 ${max_chara_budget} 点。`;
          continue;
        }
        selected_charas.add(cid);
        notice = `已勾选继承 ${format_roster_entry_label(cid)}（当前 ${selected_charas.size} 人 · ${nextCost} 点）。`;
      }
    }
  }
}

/**
 * 功勋商店主交互循环（草稿事务化：本函数内绝不提前扣玉、绝不写 global.sav）。
 * @returns {Promise<null | {
 *   inherit: Record<string, boolean>,
 *   inherit_charas: number[],
 *   recruit: number,
 *   buyouts: string[],
 *   state_overrides: Record<string, number>,
 *   inherit_cost: number,
 *   buyout_cost: number,
 * }>} 返回 null 表示玩家主动取消并返回标题。
 */
async function merit_shop(initialNotice = '') {
  const sel = {};
  const selected_charas = new Set();
  const draft_buy = {};
  const draft_state = {};
  let recruits = 0;
  let notice = initialNotice;

  for (;;) {
    await require('#/page/components/screen-change').change_screen();
    draw_shop(sel, draft_buy, draft_state, recruits, notice, selected_charas);
    notice = '';
    const result = await era.input();

    if (result === CANCEL_ACC) {
      return null;
    }

    if (result === RESET_ACC) {
      for (const k of Object.keys(sel)) delete sel[k];
      selected_charas.clear();
      for (const k of Object.keys(draft_buy)) delete draft_buy[k];
      for (const k of Object.keys(draft_state)) delete draft_state[k];
      recruits = 0;
      notice = '已清空本轮全部预选继承项、待买断项与宿命俘虏。';
      continue;
    }

    if (result === CHARA_FILTER_ACC) {
      const roster = get_inheritable_roster();
      if (roster.length === 0) {
        notice = '当前通关档中没有可继承的角色。';
        continue;
      }
      const { remain } = preview(sel, draft_buy, recruits, selected_charas);
      const curCharaCost = sel.chara ? calc_chara_inherit_cost(selected_charas.size) : 0;
      const maxCharaBudget = Math.max(0, remain + curCharaCost);
      await select_inherit_roster_menu(selected_charas, maxCharaBudget);
      sel.chara = selected_charas.size > 0;
      const maxSlots = Math.min(RECRUIT.cap, free_hero_slots(sel, selected_charas));
      let clamp_msg = '';
      if (recruits > maxSlots) {
        recruits = maxSlots;
        clamp_msg = `（勇者空位仅余 ${maxSlots} 个，宿命俘虏已同步下调至 ${recruits} 名）`;
      }
      notice = sel.chara
        ? `随行名册已更新：保留 ${selected_charas.size}/${roster.length} 人（占 ${calc_chara_inherit_cost(selected_charas.size)} 点预算）。${clamp_msg}`
        : '未勾选任何随行角色，已自动取消【后宫随行 / 继承角色】。';
      continue;
    }

    if (result === RETURN_ACC) {
      const { remain } = preview(sel, draft_buy, recruits, selected_charas);
      if (remain < 0) {
        notice = `本轮预算超出 ${-remain} 点，请先取消部分勾选项。`;
        continue;
      }
      const maxSlots = Math.min(RECRUIT.cap, free_hero_slots(sel, selected_charas));
      if (recruits > maxSlots) {
        recruits = maxSlots;
        notice = `当前勇者空位仅余 ${maxSlots} 个，宿命俘虏已自动调整为 ${recruits} 名，请确认后再次启程。`;
        continue;
      }
      const buyouts = ALL_PERMANENT.filter((r) => draft_buy[r.key]).map((r) => r.key);
      return {
        inherit: { ...sel },
        inherit_charas: sel.chara ? [...selected_charas].sort((a, b) => a - b) : [],
        recruit: recruits,
        buyouts,
        state_overrides: { ...draft_state },
        inherit_cost: inherit_only_cost(sel, selected_charas),
        buyout_cost: buyout_only_cost(draft_buy),
      };
    }

    const it = INHERITS.find((x) => x.btn === result);
    if (it) {
      const { remain } = preview(sel, draft_buy, recruits, selected_charas);
      if (!sel[it.key]) {
        if (it.key === 'chara') {
          const roster = get_inheritable_roster();
          const fullCost = calc_chara_inherit_cost(roster.length);
          if (remain < fullCost) {
            notice =
              remain >= 1 && roster.length > 0
                ? `全选 ${roster.length} 名角色需 ${fullCost} 点预算，本轮仅剩 ${remain} 点；请点 [20] 筛选随行名册（1~5人=1点 / 6~15人=2点）。`
                : `勾选【${it.name}】至少需 1 点预算，本轮仅剩 ${remain} 点。`;
            continue;
          }
          selected_charas.clear();
          for (const cid of roster) selected_charas.add(cid);
          sel.chara = roster.length > 0;
          const maxSlots = Math.min(RECRUIT.cap, free_hero_slots(sel, selected_charas));
          let clamp_msg = '';
          if (recruits > maxSlots) {
            recruits = maxSlots;
            clamp_msg = `（原档勇者空位仅余 ${maxSlots} 个，宿命俘虏已同步下调至 ${recruits} 名）`;
          }
          notice = `已勾选继承全部 ${selected_charas.size} 名角色（占 ${fullCost} 点预算），可点 [20] 筛选随行名册。${clamp_msg}`;
          continue;
        }
        if (remain < it.cost) {
          notice = `勾选【${it.name}】需 ${it.cost} 点预算，本轮仅剩 ${remain} 点。`;
          continue;
        }
        sel[it.key] = true;
        notice = `已勾选继承项【${it.name}】，占用本轮预算 ${it.cost} 点，不扣魔玉。`;
      } else {
        sel[it.key] = false;
        if (it.key === 'chara') {
          selected_charas.clear();
          notice = `已取消继承项【${it.name}】，清空随行名册并释放对应预算。`;
        } else {
          notice = `已取消继承项【${it.name}】，释放 ${it.cost} 点本轮预算。`;
        }
      }
      continue;
    }

    const rule = ALL_PERMANENT.find((x) => x.btn === result);
    if (rule) {
      if (merit_purchased(rule.key)) {
        const cur_active = is_active_eff(rule.key, draft_buy, draft_state);
        const next_state = cur_active ? 2 : 1;
        set_eff_state(rule.key, next_state, draft_buy, draft_state);
        notice = `【${rule.name}】已切换为${next_state === 1 ? '启用' : '暂停'}（0 玉切换，启程后生效）。`;
        continue;
      }
      if (draft_buy[rule.key]) {
        delete draft_buy[rule.key];
        delete draft_state[rule.key];
        notice = `已取消预选买断【${rule.name}】，不再预扣 ${rule.cost} 枚永久魔玉。`;
        continue;
      }
      const { remain } = preview(sel, draft_buy, recruits, selected_charas);
      if (remain < rule.cost) {
        notice = `买断【${rule.name}】需 ${rule.cost} 枚魔玉，扣除本轮预留后可用 ${remain} 枚。`;
        continue;
      }
      draft_buy[rule.key] = true;
      set_eff_state(rule.key, 1, draft_buy, draft_state);
      notice = `已预选买断【${rule.name}】（${rule.cost} 玉），启程后统一扣减并永久生效，再点可撤回。`;
      continue;
    }

    if (result === RECRUIT.btn) {
      const { remain } = preview(sel, draft_buy, recruits, selected_charas);
      const maxSlots = Math.min(RECRUIT.cap, free_hero_slots(sel, selected_charas));
      if (recruits >= RECRUIT.cap) {
        notice = `宿命俘虏至多携带 ${RECRUIT.cap} 名。`;
        continue;
      }
      if (recruits >= maxSlots) {
        notice = `勇者空位不足（当前仅余 ${maxSlots} 个空位），无法继续追加候补。`;
        continue;
      }
      if (remain < RECRUIT.cost) {
        notice = `追加 1 名宿命俘虏需 ${RECRUIT.cost} 点预算，本轮仅剩 ${remain} 点。`;
        continue;
      }
      recruits += 1;
      notice = `已追加宿命俘虏 1 名，当前 ${recruits}/${maxSlots} 名（预留 ${recruits * RECRUIT.cost} 点预算），可点 [31] 减少。`;
      continue;
    }

    if (result === RECRUIT.dec_btn) {
      if (recruits <= 0) {
        notice = '当前尚未选择宿命俘虏。';
        continue;
      }
      recruits -= 1;
      notice = `已减少 1 名宿命俘虏，当前 ${recruits}/${RECRUIT.cap} 名（释放 ${RECRUIT.cost} 点预算）。`;
      continue;
    }
  }
}

// ── 落地（start_second_run 在重置前后分段调用） ──────────────────

/**
 * 未勾选的继承项 → 对应域清回初始。**必须在 reset_run_progress 之前调**
 * （在 loadData(98) 载入的全量上做减法）。
 * @param {object} sel merit_shop 返回的 inherit 集合
 * @param {number[]|null} [inherit_charas=null] 细选保留的角色 ID 列表（null 表示保留全部）
 */
function apply_inheritance_choices(sel, inherit_charas = null) {
  if (!sel.money) {
    // 与一周目新档同值（event-first.js 的初始对），并同步清零魔界银行存款与负债
    era_flag.money = 15000;
    era_exflag.legit_money = 6234;
    era_exflag.bank_deposit = 0;
    era_exflag.bank_debt = 0;
    era_exflag.bank_debt_flag = 0;
    era_exflag.bank_deadline = 0;
    era_exflag.bank_interest_day = 0;
  }
  const keepAll = sel.chara && !Array.isArray(inherit_charas);
  const keepNone = !sel.chara || (Array.isArray(inherit_charas) && inherit_charas.length === 0);
  if (keepNone) {
    for (const cid of era.getAddedCharacters()) {
      if (cid > 0) era.removeCharacter(cid);
    }
    era_flag.target = -1;
    era_flag.assi = -1;
    era.set('flag:1', -1);
    era.set('flag:2', -1);
    era_flag.target_record = -1;
    era_flag.assi_record = -1;
    era.set('cflag:0:9396', 0); // 新班底不继承上一局的「亲自上阵」
    // 角色线值随人走（2805-2816 与 2821 露露姆线；2810/2817 由 reset 另清，重复无害）
    for (let f = 2805; f <= 2816; f += 1) era.set(`exflag:${f}`, 0);
    era.set('exflag:2821', 0);
    era.set('cflag:0:9367', 0);
    era.set('cflag:0:9381', 0);
    // 未继承角色时清零一周目亡者死亡/复活标记（flag:1000..1099），防止旧周目亡者泄漏到二周目研究所
    for (let f = 1000; f <= 1099; f += 1) era.set(`flag:${f}`, 0);
  } else {
    if (!keepAll) {
      const keepSet = new Set(inherit_charas);
      for (const cid of [...era.getAddedCharacters()]) {
        if (cid > 0 && !keepSet.has(cid)) {
          era.removeCharacter(cid);
          if (cid >= 1 && cid <= 99) {
            era.set(`flag:${1000 + cid}`, 0);
          }
        }
      }
      const present = new Set(era.getAddedCharacters());
      if (era_flag.target > 0 && !present.has(era_flag.target)) era_flag.target = -1;
      if (era_flag.assi > 0 && !present.has(era_flag.assi)) era_flag.assi = -1;
      if ((era.get('flag:1') || 0) > 0 && !present.has(era.get('flag:1'))) era.set('flag:1', -1);
      if ((era.get('flag:2') || 0) > 0 && !present.has(era.get('flag:2'))) era.set('flag:2', -1);
      if (era_flag.target_record > 0 && !present.has(era_flag.target_record)) era_flag.target_record = -1;
      if (era_flag.assi_record > 0 && !present.has(era_flag.assi_record)) era_flag.assi_record = -1;
    }
    const mgr = era.get('cflag:0:9367') || 0;
    if (mgr > 0 && !era.getAddedCharacters().includes(mgr)) {
      era.set('cflag:0:9367', 0);
    }
  }
  if (!sel.items) {
    for (let i = 0; i < 100; i += 1) era.set(`item:${i}`, 0);
  }
  if (!sel.monsters) {
    for (let i = 100; i < 200; i += 1) era.set(`item:${i}`, 0);
  }
  if (!sel.facilities) {
    for (let f = 350; f < 369; f += 1) era.set(`flag:${f}`, 0);
    // 已装载的九层陷阱（300-328）与魔导戒指（340-348）随迷宫防线一并复位
    for (const base of [300, 310, 320]) {
      for (let l = 0; l < 9; l += 1) era.set(`flag:${base + l}`, -1);
    }
    for (let l = 0; l < 9; l += 1) era.set(`flag:${340 + l}`, -1);
    era.set('cflag:0:9361', 1);
    era.set('cflag:0:9362', 1);
    era.set('cflag:0:9363', 1);
    era.set('cflag:0:9364', 0);
    era.set('cflag:0:9365', 0);
    // 同步清理工坊主管与建造/委任残留标记
    era.set('cflag:0:9367', 0);
    era.set('cflag:0:9368', 0);
    era.set('cflag:0:9369', 0);
    era.set('cflag:0:9377', 0);
  }
  if (!sel.prestige) {
    era_exflag.prestige = 70; // 一周目播种值（event-first）
  }
  // 二周目重置四界治理槽位与总督驻守状态（WO-G1）
  require('#/system/stronghold/realm-governance').reset_governance_on_ng_plus();
  // 侵攻度由调用方在 reset 之后按快照恢复（reset 会清零）
}

/**
 * 将草稿态的买断项与启停切换写入 global:merit_own（调用方在全部二周目流程完成后统一 saveGlobal）。
 * @param {object} cart merit_shop 返回的购物车对象
 */
function apply_merit_own_changes(cart) {
  const buyouts = Array.isArray(cart?.buyouts) ? cart.buyouts : [];
  const overrides = cart?.state_overrides && typeof cart.state_overrides === 'object' ? cart.state_overrides : {};
  for (const key of buyouts) {
    const target_state = overrides[key] === 2 ? 2 : 1;
    merit_set_own(key, target_state);
  }
  for (const [key, st] of Object.entries(overrides)) {
    if (buyouts.includes(key)) continue;
    if ((st === 1 || st === 2) && merit_purchased(key)) {
      merit_set_own(key, st);
    }
  }
}

/**
 * 启程前按价目和持有状态复核整单，不信任草稿里缓存的合计。
 * 候补生成前必须先启用被动件；出现异常时连同互斥项的启停状态一起撤回。
 */
async function settle_merit(cart, recruits, prepare, skip_commit = false) {
  if (!Number.isInteger(recruits) || recruits < 0 || recruits > RECRUIT.cap) {
    throw new Error('宿命俘虏人数无效');
  }
  const buyouts = cart?.buyouts || [];
  const overrides = Object.keys(cart?.state_overrides || {});
  const has_changes = buyouts.length > 0 || overrides.length > 0;
  const previous = new Map();
  if (has_changes) {
    for (const { key } of ALL_PERMANENT) {
      previous.set(key, merit_owned(key) ? 1 : merit_purchased(key) ? 2 : 0);
    }
    if ([...buyouts, ...overrides].some((key) => !previous.has(key))) {
      throw new Error('未知的功勋商店买断项');
    }
  }
  const draft = {};
  for (const key of buyouts) {
    if (!previous.get(key)) draft[key] = true;
  }
  const inherit = cart?.inherit || {};
  const inherit_charas =
    Array.isArray(cart?.inherit_charas) && cart.inherit_charas.length > 0
      ? cart.inherit_charas
      : null;
  const { spent, remain } = preview(inherit, draft, recruits, inherit_charas);
  if (remain < 0) throw new Error('本轮预算不足');

  let charged = false;
  try {
    apply_merit_own_changes(cart);
    const actual_recruits = prepare ? await prepare() : recruits;
    const budgetUsed = budget_used(inherit, actual_recruits, inherit_charas);
    if (skip_commit) return { actual_recruits, spent: 0, budgetUsed };
    if (spent + budgetUsed > jade()) throw new Error('本轮预算不足');
    if (spent > 0) {
      if (!spend_jade(spent)) throw new Error('永久魔玉扣款失败');
      charged = true;
    }
    if (has_changes && (await era.saveGlobal()) === false) {
      throw new Error('功勋商店全局存档失败');
    }
    return { actual_recruits, spent, budgetUsed };
  } catch (err) {
    if (charged) era.set('global:medal', jade() + spent);
    for (const [key, value] of previous) {
      const path = `global:merit_own:${key}`;
      if ((era.get(path) || 0) !== value) era.set(path, value);
    }
    throw err;
  }
}

/** 保留直接结算接口：返回实际扣除的永久魔玉，不含本轮预算。 */
async function commit_merit_transaction(cart, actual_recruits = 0) {
  return (await settle_merit(cart, actual_recruits)).spent;
}

/**
 * 买断件与候补的落地（reset_run_progress **之后**调）。
 * 顺序修正：先落买断位与被动件 → 生成宿命俘虏 → 全员（含新招俘虏）统一刻印盖章 → 原子扣玉并落盘。
 * @param {object} cart merit_shop 的返回值
 * @param {{recruit_gen?: () => Promise<number>, skip_commit?: boolean}} [inject] 测试注入
 * @returns {Promise<{actual_recruits: number, spent: number, budgetUsed: number}>}
 */
async function apply_merit_purchases(cart, inject = {}) {
  return settle_merit(cart, cart?.recruit ?? 0, () => prepare_merit_start(cart, inject), inject.skip_commit);
}

async function prepare_merit_start(cart, inject) {
  merit_apply_passives(); // 英杰云集/渊博魔王等开局被动件

  let actual_recruits = 0;
  if (cart?.recruit) {
    const gen =
      inject.recruit_gen ||
      (async () => await require('#/chara/chara-make').rand_chara_make(undefined, undefined, true));
    for (let i = 0; i < cart.recruit; i += 1) {
      era.print(`【功勋商店】第 ${i + 1}/${cart.recruit} 名宿命俘虏候补被带到了你面前……`);
      await era.waitAnyKey();
      const ok = (await gen()) !== 0;
      if (ok) {
        actual_recruits += 1;
      } else {
        era.print(`勇者的位子已经满了，该名候补不占本轮预算，释放 ${RECRUIT.cost} 点。`);
        await era.waitAnyKey();
      }
    }
  }

  // 若本轮勾选了【前线疆图 / 继承侵攻度】，重置后重新初始化已继承界域的治理基线
  if (cart?.inherit?.invade) {
    require('#/system/stronghold/realm-governance').ensure_governance_init();
  }
  // 素质开门盖章放在宿命俘虏生成之后，确保新招候补也能吃到已启用的刻印铸型
  stamp_merit_talents();

  return actual_recruits;
}

module.exports = {
  merit_shop,
  select_inherit_roster_menu,
  calc_chara_inherit_cost,
  get_inheritable_roster,
  free_hero_slots,
  apply_inheritance_choices,
  apply_merit_own_changes,
  commit_merit_transaction,
  apply_merit_purchases,
  INHERITS,
  RULES,
  STAMPS,
  RECRUIT,
  CANCEL_ACC,
  CHARA_FILTER_ACC,
  RESET_ACC,
  RETURN_ACC,
};
