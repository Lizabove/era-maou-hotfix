/**
 * @file 攻城器械商店子页（v0.9.3）：item_shop_siege、saleitem_check_siege 与攻城器械全局加成计算。
 *
 * 进店路径：
 *   - 道具商店 / 陷阱商店底部的 `[996] - 攻城器械` 按钮（置 `era_flag.bought = 300`）；
 *   - 购买 `57 号【工程知识】`（100,000 pts.，享菲娅研究折扣最高 7 折与克拉拉黑金账本 85 折）后自动转入本页。
 *
 * 四大重型魔导攻城器械（需掌握【工程知识】`talent:0:384`，唯一判定口径）：
 *
 * ⚠ 曾误把 `talent:0:341` 也当作工程知识——`Talent.yml:570` 的 `341` 是「乳内妊娠」，
 *   与工程学无关（女魔王路线可能带着它 ⇒ 白送攻城器械解锁）。v0.9.3 本地复核已剔除。
 *   - `[92] 破城冲车`（15,000 pts.，上限 3 台）：每台使单次出兵基础 `SINKOU` +600；要塞事件强攻魔物减员降低 50%。
 *   - `[93] 魔导投石机`（35,000 pts.，上限 3 台）：每台使单次出兵最终 `SINKOU` +15%（3台+45%）；开战前削减敌方精锐/守将 15%/台（最高45%）初始防御力。
 *   - `[94] 弑神破界弩`（80,000 pts.，上限 2 台）：每台使对精灵界/龙之山/天界/天神宫的出兵 `SINKOU` +25%（2台+50%），且每回合追加 1,500 点/台 破魔贯穿真伤。
 *   - `[95] 次元远征飞艇`（120,000 pts.，唯一）：异界远征全队推进气力消耗降低 35%，且每轮远征第 1 层额外获赠 1 次深渊赐福加选机会。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { print_shopitem, snapshot_money } = require('#/page/page-item-shop');
const { change_screen } = require('#/page/components/screen-change');
const { pad_display } = require('#/utils/display-width');
const { item_help } = require('#/utils/hover-help');
const { has_expedition_perk } = require('#/system/expedition-boss-perks');
const { emit_shop_stage_ui } = require('#/utils/subpage-ui-payload');
const { log_caught_error } = require('#/utils/safe-catch');
const { with_deferred_flush } = require('#/utils/text-style');

const LIGHT_SALMON = 'LightSalmon';
const ENGINEERING_ITEM_ID = 57;
const ENGINEERING_TALENT_ID = 384;

const SIEGE_ITEMS = Object.freeze([
  {
    id: 92,
    name: '破城冲车',
    price: 15000,
    limit: 3,
    summary: '基础侵攻+600/台/要塞强攻减员减半',
  },
  {
    id: 93,
    name: '魔导投石机',
    price: 35000,
    limit: 3,
    summary: '最终侵攻+15%/台/开战削敌15%护甲/台',
  },
  {
    id: 94,
    name: '弑神破界弩',
    price: 80000,
    limit: 2,
    summary: '三界与神宫侵攻+25%/台/每回合+1500真伤/台',
  },
  {
    id: 95,
    name: '次元远征飞艇',
    price: 120000,
    limit: 1,
    summary: '远征气力消耗-35% / 首层双赐福刻印',
  },
]);

const SIEGE_LIMIT_MAP = Object.freeze({
  92: 3,
  93: 3,
  94: 2,
  95: 1,
});

function has_engineering_knowledge() {
  return (era.get(`talent:0:${ENGINEERING_TALENT_ID}`) || 0) === 1;
}

/**
 * 计算当前已购置攻城器械提供的全部战略与战术加成
 * （若第 4 图塔主薇薇安已陷落，激活【超导攻城齐射】，器械数值效果 ×1.8！）
 * @param {number} [region_area=81] 侵攻地区 FLAG 下标 (81/86/88/90/101)
 */
const SIEGE_UPGRADE_SLOTS = Object.freeze({
  92: 9432,
  93: 9433,
  94: 9434,
  95: 9435,
});

const SIEGE_MK_LABELS = Object.freeze(['Mk.I 标准型', 'Mk.II 重装魔导型', 'Mk.III 深渊终极型']);
const SIEGE_MK_MULTS = Object.freeze([1.0, 1.35, 1.75]);
const SIEGE_UPGRADE_COSTS = Object.freeze([35000, 75000]);

/**
 * 【方案C1】同类攻城器械多台编制的边际递减折算（第1台 100%，第2台 60%，第3台 30%）。
 * @param {number} count 持有台数
 * @returns {number} 有效折算台数（0 / 1.0 / 1.6 / 1.9）
 */
function calc_effective_siege_units(count) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  if (n <= 0) return 0;
  if (n === 1) return 1.0;
  if (n === 2) return 1.6;
  return 1.9;
}

function get_siege_mk_tier(item_id) {
  const slot = SIEGE_UPGRADE_SLOTS[item_id];
  if (!slot) return 0;
  return Math.min(2, Math.max(0, era.get(`cflag:0:${slot}`) || 0));
}

function get_siege_bonuses(region_area = 81) {
  const ram = Math.min(3, era.get('item:92') || 0);
  const catapult = Math.min(3, era.get('item:93') || 0);
  const ballista = Math.min(2, era.get('item:94') || 0);
  const airship = Math.min(1, era.get('item:95') || 0);

  const mk_ram = get_siege_mk_tier(92);
  const mk_cat = get_siege_mk_tier(93);
  const mk_bal = get_siege_mk_tier(94);
  const mk_air = get_siege_mk_tier(95);

  const eff_ram = calc_effective_siege_units(ram);
  const eff_cat = calc_effective_siege_units(catapult);
  const eff_bal = calc_effective_siege_units(ballista);

  const vivian_awakened = has_expedition_perk(4, true);
  const mult = vivian_awakened ? 1.8 : 1.0;

  // 【方案C1 + A2升阶反哺】固定侵攻加值移至乘算后结算，且享受 Mk.I(×1.0) / Mk.II(×1.35) / Mk.III(×1.75) 升阶放大
  const flat_sinkou = Math.round(eff_ram * 600 * SIEGE_MK_MULTS[mk_ram] * mult);
  const is_higher_realm = region_area !== 81;
  const cat_pct = eff_cat * 15 * SIEGE_MK_MULTS[mk_cat];
  const bal_pct = is_higher_realm ? eff_bal * 25 * SIEGE_MK_MULTS[mk_bal] : 0;
  const air_pct = airship > 0 ? (mk_air === 1 ? 10 : mk_air >= 2 ? 20 : 0) : 0;
  const sinkou_pct_bonus = Math.round((cat_pct + bal_pct + air_pct) * mult);
  const enemy_def_shred_pct = Math.min(
    75,
    Math.round(eff_cat * 15 * SIEGE_MK_MULTS[mk_cat] * mult),
  );
  const true_dmg_per_round = Math.round(
    eff_bal * 1500 * SIEGE_MK_MULTS[mk_bal] * mult,
  );

  return {
    ram,
    catapult,
    ballista,
    airship,
    mk_ram,
    mk_cat,
    mk_bal,
    mk_air,
    vivian_awakened,
    mult,
    flat_sinkou,
    sinkou_pct_bonus,
    fort_loss_halved: ram > 0,
    enemy_def_shred_pct,
    true_dmg_per_round,
    has_airship: airship > 0,
  };
}

/**
 * 【方案A2 + C1联动】升级已购置的攻城器械品阶（Mk.I ➔ Mk.II ➔ Mk.III），消化中后期巨额资金并反哺破界侵攻威力。
 * @param {number} item_id 92..95
 */
async function upgrade_siege_weapon(item_id) {
  const s = SIEGE_ITEMS.find((x) => x.id === item_id);
  const slot = SIEGE_UPGRADE_SLOTS[item_id];
  if (!s || !slot) return 0;
  const owned = era.get(`item:${item_id}`) || 0;
  if (owned <= 0) {
    await era.printAndWait(`尚未购置【${s.name}】，请先购置至少 1 台基础器械后再进行魔导改装升阶！`);
    return 0;
  }
  const cur_tier = get_siege_mk_tier(item_id);
  if (cur_tier >= 2) {
    await era.printAndWait(`【${s.name}】已达最高品阶【${SIEGE_MK_LABELS[2]}】！`);
    return 0;
  }
  const cost = SIEGE_UPGRADE_COSTS[cur_tier];
  if (era_flag.money < cost) {
    await era.printAndWait(
      `所持金不足：将【${s.name}】升阶至【${SIEGE_MK_LABELS[cur_tier + 1]}】需要 ${cost} 点，当前仅 ${era_flag.money} 点。`,
    );
    return 0;
  }
  const era_exflag = require('#/era-utils/era-exflag');
  era_flag.money -= cost;
  era_exflag.legit_money -= cost;
  era.set(`cflag:0:${slot}`, cur_tier + 1);
  await era.printAndWait(
    `【深渊军工改装完成】已消耗 ${cost} 点军费将全编制的【${s.name}】升阶为【${SIEGE_MK_LABELS[cur_tier + 1]}】（单台效能提升至 ${Math.round(SIEGE_MK_MULTS[cur_tier + 1] * 100)}%，大幅反哺四界侵攻与攻坚威力）！`,
  );
  return 1;
}

/**
 * saleitem_check_siege：点亮攻城器械子页的在售商品位
 */
function saleitem_check_siege() {
  for (let i = 0; i < 100; i += 1) {
    era.set(`itemsales:${i}`, 0);
  }
  era.set(`itemprice:${ENGINEERING_ITEM_ID}`, 100000);
  for (const s of SIEGE_ITEMS) {
    era.set(`itemprice:${s.id}`, s.price);
  }

  if (!has_engineering_knowledge()) {
    era.set(`itemsales:${ENGINEERING_ITEM_ID}`, 1);
    return 0;
  }

  for (const s of SIEGE_ITEMS) {
    const owned = era.get(`item:${s.id}`) || 0;
    if (owned < s.limit) {
      era.set(`itemsales:${s.id}`, 1);
    }
  }
  return 0;
}

async function item_shop_siege() {
  await change_screen();
  with_deferred_flush(() => {
  era.print('《可以购置【工程知识】并建造用于界域征伐与异界远征的重型攻城器械》');
  era.drawLine({ isSolid: true });
  era.print(
    `${era_flag.day_count + 1}日${era_flag.time === 0 ? ' 午前' : ' 午后'}`,
  );
  era.print(`[所持金：${era_flag.money}点]`);

  const eng_ok = has_engineering_knowledge();
  const bonuses = get_siege_bonuses(86);
  era.print([
    {
      content: `[工程学状态：${eng_ok ? '已掌握【工程知识】' : '未掌握（需先购置【57】工程知识，菲娅研究熟练度最高享7折）'}]`,
      color: LIGHT_SALMON,
      title:
        '【工程知识】（57号道具/对应魔王素质[工程知识]）：购入后永久解锁四大重型魔导攻城器械的建造权限；派菲娅去[114]从事魔导研究可享最高7折优惠，生擒第2图首领克拉拉再享85折叠加优惠。',
    },
  ]);

  era.print([
    {
      content: '[现役攻城器械编制]',
      color: LIGHT_SALMON,
      title:
        '四大重型魔导攻城器械的当前编制与上限（破城冲车限3台、魔导投石机限3台、弑神破界弩限2台、次元远征飞艇限1艘；第4图首领薇薇安陷落后全器械效果×1.8）。',
    },
  ]);
  const cell_spans = [];
  SIEGE_ITEMS.forEach((s, idx) => {
    const cnt = era.get(`item:${s.id}`) || 0;
    const mk = get_siege_mk_tier(s.id);
    const mk_tag = mk === 1 ? ' Mk.II' : mk >= 2 ? ' Mk.III' : '';
    if (idx > 0) cell_spans.push({ content: ' ' });
    cell_spans.push({
      content: `[${pad_display(`${s.name}${mk_tag}(${cnt}/${s.limit})`, 22)}]`,
      title: `${item_help(s.id) || s.summary}（当前品阶：${SIEGE_MK_LABELS[mk]}；同类多台按 100%/60%/30% 边际递减，固定加值在乘区后追加）`,
    });
  });
  era.print(cell_spans);
  if (
    bonuses.ram > 0 ||
    bonuses.catapult > 0 ||
    bonuses.ballista > 0 ||
    bonuses.airship > 0
  ) {
    era.print([
      {
        content: ` ★ 当前器械军威加成：基础出兵+${bonuses.flat_sinkou}点 | 异界出兵乘区+${bonuses.sinkou_pct_bonus}% | 破甲削防-${bonuses.enemy_def_shred_pct}% | 每回合真伤+${bonuses.true_dmg_per_round}${bonuses.vivian_awakened ? '（★薇薇安【超导攻城齐射×1.8】已激活）' : ''}`,
        title:
          '当前已购置攻城器械在[109]侵略与[向着世界之外]远征中自动生效的汇总增益；若生擒并调教陷落第4图首领【星辉魔导院长/薇薇安】，将激活二阶权能【超导攻城齐射】，令所有攻城器械数值效果放大至1.8倍！',
      },
    ]);
  }

  era.drawLine({ isSolid: true });
  saleitem_check_siege();
  snapshot_money();

  require('#/page/page-item-shop').flush_shop_notice();
  const uiSiegeSections = print_shopitem('siege') || [];
  const uiUpgradeItems = [];

  if (eng_ok) {
    const upg_candidates = SIEGE_ITEMS.filter(
      (s) => (era.get(`item:${s.id}`) || 0) > 0 && get_siege_mk_tier(s.id) < 2,
    );
    if (upg_candidates.length > 0) {
      era.drawLine();
      era.print([
        {
          content: '【深渊军工 / 攻城器械品阶改装（Mk.I ➔ Mk.II ➔ Mk.III / 消化军费反哺破界威力）】',
          color: LIGHT_SALMON,
        },
      ]);
      for (const s of upg_candidates) {
        const cur_t = get_siege_mk_tier(s.id);
        const next_t = cur_t + 1;
        const upg_cost = SIEGE_UPGRADE_COSTS[cur_t];
        uiUpgradeItems.push({
          acc: 300 + s.id,
          id: 300 + s.id,
          name: `改装升阶【${s.name}】`,
          price: upg_cost,
          priceText: `${upg_cost} G`,
          note: `${SIEGE_MK_LABELS[cur_t]} ➔ ${SIEGE_MK_LABELS[next_t]}`,
          owned: era.get(`item:${s.id}`) || 0,
          affordable: era_flag.money >= upg_cost,
          disabled: era_flag.money < upg_cost,
          isUpgrade: true,
          tooltip: `消耗 ${upg_cost} 点军费将【${s.name}】升阶至${SIEGE_MK_LABELS[next_t]}（效能×${SIEGE_MK_MULTS[next_t]}）。`,
        });
        era.printButton(
          `改装升阶【${s.name}】（${SIEGE_MK_LABELS[cur_t]} ➔ ${SIEGE_MK_LABELS[next_t]}|效能×${SIEGE_MK_MULTS[next_t]}|费用：${upg_cost} G）`,
          300 + s.id,
          {
            disabled: era_flag.money < upg_cost,
            title: `消耗 ${upg_cost} 点军费将该类器械全编制升阶至【${SIEGE_MK_LABELS[next_t]}】，大幅提升单次出兵侵攻乘区与固定加值（飞艇升阶额外附加全界域 +10%/+20% 侵攻乘区）。`,
          },
        );
      }
    }
  }

  era.print('《请输入要购买或改装升阶的攻城器械编号》');
  era.drawLine({ isSolid: true });
  era.setAlign('center');
  era.printButton('- 普通物品', 997, {
    title: '切换至黑市普通物品货架（选购调教道具、消耗品、药剂与基础学识典籍）。',
  });
  era.printButton('- 陷阱', 998, {
    title: '切换至迷宫陷阱与魔导戒指货架（选购地下城防线陷阱，淫魔知识与魔虫知识）。',
  });
  era.printButton('- 返回', 999, {
    title: '离开商店返回魔王城主菜单（购物不消耗半日时段）。',
  });
  era.setAlign('left');
  try {
    const hasSiegeBonus =
      bonuses.ram > 0 ||
      bonuses.catapult > 0 ||
      bonuses.ballista > 0 ||
      bonuses.airship > 0;
    const bonusSummary = hasSiegeBonus
      ? `当前器械军威加成：基础出兵+${bonuses.flat_sinkou}点 | 异界出兵乘区+${bonuses.sinkou_pct_bonus}% | 破甲削防-${bonuses.enemy_def_shred_pct}% | 每回合真伤+${bonuses.true_dmg_per_round}${bonuses.vivian_awakened ? '（★薇薇安×1.8已激活）' : ''}`
      : '';
    emit_shop_stage_ui({
      mode: 'siege',
      sections: uiSiegeSections,
      upgradeItems: uiUpgradeItems,
      bonusSummary,
    });
  } catch (err) {
    log_caught_error('page/page-shop-siege:emit_shop_stage_ui', err);
  }
  });

  return 0;
}

module.exports = {
  ENGINEERING_ITEM_ID,
  ENGINEERING_TALENT_ID,
  SIEGE_ITEMS,
  SIEGE_LIMIT_MAP,
  SIEGE_UPGRADE_SLOTS,
  SIEGE_MK_LABELS,
  SIEGE_MK_MULTS,
  SIEGE_UPGRADE_COSTS,
  calc_effective_siege_units,
  get_siege_mk_tier,
  has_engineering_knowledge,
  get_siege_bonuses,
  upgrade_siege_weapon,
  saleitem_check_siege,
  item_shop_siege,
};
