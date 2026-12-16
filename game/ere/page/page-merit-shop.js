/**
 * @file 功勋商店（2026-10-24 真机反馈四轮重做；2026-10-25 二期审计 1A+2A+3A 调价改名与新特权；
 *       2026-11-28 全量审计重构：草稿事务化 + 前端强禁用兜底 + 宿命俘虏可增可减 + 安全返回标题）。
 * 二周目开局的一次性兑换页。
 *
 * 【设计口径（操作者拍板）】魔玉卖的是**继承权与规则改写**，不卖数值垫子：
 *   ・继承区（每轮勾选、启程后原子结算）：钱/角色/道具/魔物/设施与布防/威望/
 *     侵攻度/位面真名——全套 14 枚/轮；不勾的域在重置前清回初始；
 *   ・规则区（买断，global:merit_own，之后每次开局自动生效；本页内预选可撤回，启程后原子落盘）；
 *   ・素质区（买断）：开门素质——每次开局给在队全员（含新招宿命俘虏）盖章；
 *   ・宿命俘虏（每轮消耗）：随机候补生成器（rand_chara_make 交互流程），支持 +1/-1 自由增减。
 *
 * 流程位置：page-newgame-plus 的 start_second_run——通关档校验通过后、
 * 域清除/进度重置之前。侵攻度快照由调用方在 loadData 后先行捕获。
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { jade, jade_add } = require('#/system/achievement-bus');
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
const RESET_ACC = 998;
const RETURN_ACC = 999;

/** 继承区（每轮勾选；启程后统一结算，全套合计 14 枚） */
const INHERITS = [
  { key: 'money', btn: 1, name: '旧朝金库 / 继承金钱', desc: '通关档的金库余额原样带入新周目', cost: 1 },
  { key: 'chara', btn: 2, name: '后宫随行 / 继承角色', desc: '名册全员连同等级、好感、素质与调教进度一并带走', cost: 3 },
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

const g_medal = jade; // 魔玉读写统一走 achievement-bus（模板键）
const medal_add = jade_add;

/** 勇者空位数（支持 1..16 与 41..88 全 64 槽，且若未勾选 [2] 后宫随行则开局必有 64 个空位） */
function free_hero_slots(sel = null) {
  if (sel && !sel.chara) return 64;
  try {
    const { get_free_random_hero_slots } = require('#/chara/chara-category');
    return get_free_random_hero_slots(true).length;
  } catch (_) {
    const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
    let n = 0;
    for (let slot = 1; slot <= 16; slot += 1) {
      if (!added.includes(slot)) n += 1;
    }
    return n;
  }
}

function inherit_only_cost(sel) {
  let total = 0;
  for (const it of INHERITS) {
    if (sel[it.key]) total += it.cost;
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

function planned_total(sel, draft_buy, recruits) {
  return inherit_only_cost(sel) + buyout_only_cost(draft_buy) + recruits * RECRUIT.cost;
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

function draw_shop(sel, draft_buy, draft_state, recruits, notice = '') {
  const jadeHeld = g_medal();
  const planned = planned_total(sel, draft_buy, recruits);
  const remain = jadeHeld - planned;
  const freeSlots = free_hero_slots(sel);
  const maxRecruitable = Math.min(RECRUIT.cap, freeSlots);

  era.drawLine({ isSolid: true });
  era.print('功勋商店 / 轮回血契与旧日功勋');
  era.print(
    `魔玉：${jadeHeld} 枚 | 本轮预选合计：${planned} 枚 | 启程后余：${remain} 枚（启程并完成开局后统一扣玉落盘）`,
  );
  era.drawLine();
  era.print('── 轮回继承 / 每轮勾选，不勾项重置回初始 ──');
  print_button_grid(
    INHERITS.map((it) => {
      const checked = Boolean(sel[it.key]);
      const canClick = checked || remain >= it.cost;
      return [
        it.btn,
        `${it.name} / ${it.cost}玉${checked ? ' √已选' : canClick ? '' : ' (不足)'}`,
        {
          disabled: !canClick,
          title: `${it.name} / 消耗 ${it.cost} 枚魔玉 / 状态：${checked ? '已勾选（再点取消）' : canClick ? '未勾选' : '魔玉不足'}|效果：${it.desc}`,
        },
      ];
    }),
    2,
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
            : `魔玉不足（需 ${r.cost} 枚，当前剩余预算 ${remain} 枚）`;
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
            : `魔玉不足（需 ${st.cost} 枚，当前剩余预算 ${remain} 枚）`;
      return [
        st.btn,
        `${st.name}${tag}`,
        { disabled: !canClick, title: `${st.name} / ${state_tip}|效果：${st.desc}` },
      ];
    }),
    3,
  );
  era.print('── 宿命候补 / 支持自由增减 ──');
  const canAddRecruit = recruits < maxRecruitable && remain >= RECRUIT.cost;
  const canDecRecruit = recruits > 0;
  print_button_grid(
    [
      [
        RECRUIT.btn,
        `${RECRUIT.name} (+1) / ${RECRUIT.cost}玉` +
          (recruits > 0 ? ` / 已选${recruits}/${maxRecruitable}` : ` / 至多${maxRecruitable}名`),
        {
          disabled: !canAddRecruit,
          title: `${RECRUIT.name} / 每名消耗 ${RECRUIT.cost} 枚魔玉，当前已选 ${recruits}/${maxRecruitable} 名|效果：${RECRUIT.desc}`,
        },
      ],
      [
        RECRUIT.dec_btn,
        `减少宿命俘虏 (-1)${recruits > 0 ? ` / 退还${RECRUIT.cost}玉预算` : ''}`,
        {
          disabled: !canDecRecruit,
          title: '减少 1 名已预选的宿命俘虏候补并立即释放对应魔玉预算。',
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
    title: '按当前预选的继承项、买断项与宿命俘虏开启新一轮征程；开局全部落地并自动存至 99 号档后统一扣玉。',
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
      currencyLabel: '魔玉',
      gold: `${jadeHeld} 枚`,
      subtitleChips: [
        `本轮已选 ${planned} 枚`,
        remain >= 0 ? `启程后余 ${remain} 枚` : `超支 ${-remain} 枚`,
      ],
      bonusSummary:
        notice ||
        '全部勾选与待买断项均可在启程前自由撤回；启程并完成二周目开局后统一扣玉并自动存至 99 号档。',
      tabs: [
        { acc: 990, label: '功勋商店', active: true },
        { acc: RETURN_ACC, label: '启程' },
        { acc: RESET_ACC, label: '清空勾选' },
        { acc: CANCEL_ACC, label: '返回标题', isExit: true },
      ],
      ownedSummary: [],
      sections: [
        {
          title: '轮回继承 / 每轮勾选，不勾项重置回初始',
          items: INHERITS.map((it) => {
            const checked = Boolean(sel[it.key]);
            const canClick = checked || remain >= it.cost;
            return {
              acc: it.btn,
              name: it.name,
              owned: 0,
              priceText: checked
                ? `已勾选 / ${it.cost} 玉（再点取消）`
                : canClick
                  ? `${it.cost} 玉`
                  : `${it.cost} 玉（魔玉不足）`,
              note: it.desc,
              affordable: canClick,
              disabled: !canClick,
              isActive: checked,
              tooltip: `${it.name} / 消耗 ${it.cost} 枚魔玉 | ${it.desc}`,
            };
          }),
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
                    : `${r.cost} 玉（魔玉不足）`,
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
                    : `${st.cost} 玉（魔玉不足）`,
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
          title: '宿命候补 / 开局随机生成勇者候补（支持增减）',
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
                      ? `${RECRUIT.cost} 玉（魔玉不足）`
                      : `${RECRUIT.cost} 玉 / 名（已选 ${recruits}/${maxRecruitable}）`,
              note: RECRUIT.desc,
              affordable: canAddRecruit,
              disabled: !canAddRecruit,
              isActive: recruits > 0,
              tooltip: `${RECRUIT.name} / 每名 ${RECRUIT.cost} 枚魔玉，可点右侧按钮减少 | ${RECRUIT.desc}`,
            },
            {
              acc: RECRUIT.dec_btn,
              name: '减少宿命俘虏 (-1)',
              owned: 0,
              priceText:
                recruits > 0
                  ? `释放 ${RECRUIT.cost} 玉预算（当前 ${recruits} 名）`
                  : '当前未选',
              note: '减少 1 名本轮预选的随机勇者候补',
              affordable: canDecRecruit,
              disabled: !canDecRecruit,
              isActive: false,
              tooltip: '减少 1 名已预选的宿命俘虏并释放对应魔玉预算。',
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
 * 功勋商店主交互循环（草稿事务化：本函数内绝不提前扣玉、绝不写 global.sav）。
 * @returns {Promise<null | {
 *   inherit: Record<string, boolean>,
 *   recruit: number,
 *   buyouts: string[],
 *   state_overrides: Record<string, number>,
 *   inherit_cost: number,
 *   buyout_cost: number,
 * }>} 返回 null 表示玩家主动取消并返回标题。
 */
async function merit_shop() {
  const sel = {};
  const draft_buy = {};
  const draft_state = {};
  let recruits = 0;
  let notice = '';

  for (;;) {
    await require('#/page/components/screen-change').change_screen();
    draw_shop(sel, draft_buy, draft_state, recruits, notice);
    notice = '';
    const result = await era.input();

    if (result === CANCEL_ACC) {
      return null;
    }

    if (result === RESET_ACC) {
      for (const k of Object.keys(sel)) delete sel[k];
      for (const k of Object.keys(draft_buy)) delete draft_buy[k];
      for (const k of Object.keys(draft_state)) delete draft_state[k];
      recruits = 0;
      notice = '已清空本轮全部预选继承项、待买断项与宿命俘虏。';
      continue;
    }

    if (result === RETURN_ACC) {
      const total = planned_total(sel, draft_buy, recruits);
      const held = g_medal();
      if (total > held) {
        notice = `魔玉不足：当前预选合计 ${total} 枚，持有 ${held} 枚（超支 ${total - held} 枚），请先取消部分勾选项。`;
        continue;
      }
      const maxSlots = Math.min(RECRUIT.cap, free_hero_slots(sel));
      if (recruits > maxSlots) {
        recruits = maxSlots;
        notice = `当前勇者空位仅余 ${maxSlots} 个，宿命俘虏已自动调整为 ${recruits} 名，请确认后再次启程。`;
        continue;
      }
      const buyouts = ALL_PERMANENT.filter((r) => draft_buy[r.key]).map((r) => r.key);
      return {
        inherit: { ...sel },
        recruit: recruits,
        buyouts,
        state_overrides: { ...draft_state },
        inherit_cost: inherit_only_cost(sel),
        buyout_cost: buyout_only_cost(draft_buy),
      };
    }

    const it = INHERITS.find((x) => x.btn === result);
    if (it) {
      const remain = g_medal() - planned_total(sel, draft_buy, recruits);
      if (!sel[it.key]) {
        if (remain < it.cost) {
          notice = `魔玉不足：勾选【${it.name}】需 ${it.cost} 枚，当前剩余预算 ${remain} 枚。`;
          continue;
        }
        sel[it.key] = true;
        let clamp_msg = '';
        if (it.key === 'chara') {
          const maxSlots = Math.min(RECRUIT.cap, free_hero_slots(sel));
          if (recruits > maxSlots) {
            recruits = maxSlots;
            clamp_msg = `（原档勇者空位仅余 ${maxSlots} 个，宿命俘虏已同步下调至 ${recruits} 名）`;
          }
        }
        notice = `已勾选继承项【${it.name}】（${it.cost} 玉），启程后统一结算。${clamp_msg}`;
      } else {
        sel[it.key] = false;
        notice = `已取消继承项【${it.name}】，释放 ${it.cost} 枚魔玉预算。`;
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
        notice = `已取消预选买断【${rule.name}】，释放 ${rule.cost} 枚魔玉预算。`;
        continue;
      }
      const remain = g_medal() - planned_total(sel, draft_buy, recruits);
      if (remain < rule.cost) {
        notice = `魔玉不足：买断【${rule.name}】需 ${rule.cost} 枚，当前剩余预算 ${remain} 枚。`;
        continue;
      }
      draft_buy[rule.key] = true;
      set_eff_state(rule.key, 1, draft_buy, draft_state);
      notice = `已预选买断【${rule.name}】（${rule.cost} 玉），启程后统一扣减并永久生效，再点可撤回。`;
      continue;
    }

    if (result === RECRUIT.btn) {
      const remain = g_medal() - planned_total(sel, draft_buy, recruits);
      const maxSlots = Math.min(RECRUIT.cap, free_hero_slots(sel));
      if (recruits >= RECRUIT.cap) {
        notice = `宿命俘虏至多携带 ${RECRUIT.cap} 名。`;
        continue;
      }
      if (recruits >= maxSlots) {
        notice = `勇者空位不足（当前仅余 ${maxSlots} 个空位），无法继续追加候补。`;
        continue;
      }
      if (remain < RECRUIT.cost) {
        notice = `魔玉不足：追加 1 名宿命俘虏需 ${RECRUIT.cost} 枚，当前剩余预算 ${remain} 枚。`;
        continue;
      }
      recruits += 1;
      notice = `已追加宿命俘虏 1 名，当前 ${recruits}/${maxSlots} 名（合计 ${recruits * RECRUIT.cost} 玉），可点 [31] 减少。`;
      continue;
    }

    if (result === RECRUIT.dec_btn) {
      if (recruits <= 0) {
        notice = '当前尚未选择宿命俘虏。';
        continue;
      }
      recruits -= 1;
      notice = `已减少 1 名宿命俘虏，当前 ${recruits}/${RECRUIT.cap} 名（释放 ${RECRUIT.cost} 玉预算）。`;
      continue;
    }
  }
}

// ── 落地（start_second_run 在重置前后分段调用） ──────────────────

/**
 * 未勾选的继承项 → 对应域清回初始。**必须在 reset_run_progress 之前调**
 * （在 loadData(98) 载入的全量上做减法）。
 * @param {object} sel merit_shop 返回的 inherit 集合
 */
function apply_inheritance_choices(sel) {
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
  if (!sel.chara) {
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
 * 原子提交功勋商店魔玉扣减与 global.sav 落盘（按实际成功生成的宿命俘虏数量扣费）。
 * @param {object} cart merit_shop 返回值
 * @param {number} actual_recruits 实际成功生成的宿命俘虏数量
 * @returns {Promise<number>} 实际扣除的魔玉总数
 */
async function commit_merit_transaction(cart, actual_recruits = 0) {
  const inherit_cost =
    typeof cart?.inherit_cost === 'number'
      ? cart.inherit_cost
      : inherit_only_cost(cart?.inherit || {});
  const buyout_cost = typeof cart?.buyout_cost === 'number' ? cart.buyout_cost : 0;
  const recruit_cost = Math.max(0, Number(actual_recruits) || 0) * RECRUIT.cost;
  const final_cost = Math.max(0, inherit_cost + buyout_cost + recruit_cost);

  if (final_cost > 0) {
    medal_add(-final_cost);
  }
  const has_own_change =
    (Array.isArray(cart?.buyouts) && cart.buyouts.length > 0) ||
    (cart?.state_overrides && Object.keys(cart.state_overrides).length > 0);
  if (final_cost > 0 || has_own_change) {
    try {
      await era.saveGlobal();
    } catch (err) {
      log_caught_error('page/page-merit-shop:commit_merit_transaction', err);
    }
  }
  return final_cost;
}

/**
 * 买断件与候补的落地（reset_run_progress **之后**调）。
 * 顺序修正：先落买断位与被动件 → 生成宿命俘虏 → 全员（含新招俘虏）统一刻印盖章 → 原子扣玉并落盘。
 * @param {object} cart merit_shop 的返回值
 * @param {{recruit_gen?: () => Promise<number>, skip_commit?: boolean}} [inject] 测试注入
 * @returns {Promise<{actual_recruits: number, spent: number}>}
 */
async function apply_merit_purchases(cart, inject = {}) {
  apply_merit_own_changes(cart);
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
        era.print(`勇者的位子已经满了，该名候补未占用 ${RECRUIT.cost} 枚魔玉。`);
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

  const spent = inject.skip_commit ? 0 : await commit_merit_transaction(cart, actual_recruits);
  return { actual_recruits, spent };
}

module.exports = {
  merit_shop,
  apply_inheritance_choices,
  apply_merit_own_changes,
  commit_merit_transaction,
  apply_merit_purchases,
  INHERITS,
  RULES,
  STAMPS,
  RECRUIT,
  CANCEL_ACC,
  RESET_ACC,
  RETURN_ACC,
};
