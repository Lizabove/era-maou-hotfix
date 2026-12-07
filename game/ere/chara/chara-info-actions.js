/**
 * @file 角色信息个别画面的动作函数：能力提升/换装资格判定、拘束台解放、金钱
 * 回复体力气力、金钱购买等级、传送召回。
 *
 * 调用方：本域 page-chara-info.js 的动作分发（case 10/11/12/13/14/15），
 * 以及外部 ere/chara/chara-pregnancy.js 的 ninsin_reach_term（临盆迎击
 * 角色请求传送召回）。
 *
 * 硬约束七（MOD 重名歧义）落在这三个函数：chara_info_callback、
 * chara_info_recover_hp、chara_info_up_level 在 MOD「一键升级」目录里各有
 * 一份同名定义，而调用按名字直呼，执行哪一份取决于装载顺序。逐字节比对
 * 两份定义的结论（实测，推翻 #381/#391 的初步判断）：
 *   - is_able_to_ability_up / is_able_to_cloth / chara_info_restore_state /
 *     chara_info_recover_hp：两版逐字节相同（`diff` 零差异）；
 *   - chara_info_callback：两版函数体逐字节相同（起始位置不同只是因为
 *     前一个函数（up_level）长度不同）；
 *   - chara_info_up_level：**两版内容真正不同**。基础版每次固定购买 1 级；
 *     MOD 版（目录名「一键升级」）改成批量购买 0/1/5/10/100/500/1000 级。
 * 真正的歧义只在 chara_info_up_level 一处，而 `MOD/` 与 `魔改新增/` 已由
 * #329 决定整体排除在阶段 5 之外、留给阶段 6（「MOD/ 到底加不加载」仍是
 * 阶段 6 待决的开放问题，见 #101 阶段 6 行）。装载顺序无法实测，按硬约束七
 * 「不许猜」的二选一，这张工单选择显式划界：只移植阶段 5 范围内的基础
 * 版本，MOD 版「一键升级」批量购买变体不在本工单实现，留给阶段 6 处理
 * MOD/ 加载问题时一并决定。
 */

const era = require('#/era-electron');
const era_exflag = require('#/era-utils/era-exflag');
const era_flag = require('#/era-utils/era-flag');
const { chara } = require('#/facade/chara');
const { party_del } = require('#/dungeon/dungeon-party');
const { change_screen } = require('#/page/components/screen-change');
const { emit_generic_subpage_ui } = require('#/utils/subpage-ui-payload');
const { log_caught_error } = require('#/utils/safe-catch');
const {
  lvup,
  calc_lvup_base_req,
  get_current_stage_lv_cap,
} = require('#/dungeon/dungeon-lvup');

function name_of(cid) {
  return era.get(`callname:${cid}:-1`) ?? '';
}

/**
 * is_able_to_ability_up：能力提升资格判定。
 * CFLAG:ARG:1 = 角色状态（0 可调教/2 侵攻中/3 迎击中/7 苗床）；
 * CFLAG:0:9 = 魔王等级；BASE:ARG:0 = 体力。
 * @param {number} cid 角色 ID
 * @returns {boolean}
 */
function is_able_to_ability_up(cid) {
  const state = era.get(`cflag:${cid}:1`) || 0; // CFLAG:1 状态
  const master_lv = era.get('cflag:0:9') || 0; // CFLAG:0:9 魔王等级
  const hp = era.get(`base:${cid}:0`) || 0; // BASE:0 体力
  return (
    (state === 0 ||
      (master_lv >= 20 && state === 2) ||
      state === 7 ||
      (master_lv >= 20 && state === 3)) &&
    hp >= 1
  );
}

/**
 * is_able_to_cloth：更换服装资格判定。
 * @param {number} cid 角色 ID
 * @returns {boolean}
 */
function is_able_to_cloth(cid) {
  const state = era.get(`cflag:${cid}:1`) || 0;
  const hp = era.get(`base:${cid}:0`) || 0;
  return state === 0 && hp >= 1;
}

/**
 * chara_info_restore_state：状态复位（迎击中先离队再清状态）。
 *
 * ere 侧没有任何调用点——为把本文件六个函数移植完整而实现，待将来出现
 * 调用点时接入。
 * @param {number} cid 角色 ID
 */
function chara_info_restore_state(cid) {
  if ((era.get(`cflag:${cid}:1`) || 0) === 3) {
    party_del(cid);
  }
  chara(cid).invasion.状态 = 0;
}

/**
 * chara_info_recover_hp：花钱回满体力气力。
 *
 * @param {number} cid 角色 ID
 * @returns {Promise<void>}
 */
async function chara_info_recover_hp(cid) {
  const max_hp = era.get(`maxbase:${cid}:0`) || 0;
  const hp = era.get(`base:${cid}:0`) || 0;
  const max_mp = era.get(`maxbase:${cid}:1`) || 0;
  const mp = era.get(`base:${cid}:1`) || 0;
  const cost = Math.trunc(((max_hp - hp) * 10) / 3 + ((max_mp - mp) * 5) / 3);

  if (era_flag.money < cost) {
    await era.printAndWait(`需要 ${cost} G，金币不够`);
    return;
  }

  era.print(`要使用金钱恢复${name_of(cid)}的体力和气力吗？`);
  era.print(
    `恢复${max_hp - hp}点体力和${max_mp - mp}点气力，需花费金钱${cost}G`,
  );
  era.printButton('立即恢复', 0);
  era.printButton('还是算了', 1);
  const result = await era.input();
  if (result === 1) {
    return; // 还是算了
  }
  if (result === 0) {
    await era.printAndWait(`花费${cost}G，恢复了${name_of(cid)}的体力与气力`);
    era_flag.money -= cost;
    era_exflag.legit_money -= cost;
    chara(cid).dungeon.体力 = max_hp;
    chara(cid).dungeon.气力 = max_mp;
  }
  // 白名单外的输入到不了游戏，不模拟重试循环
}

/**
 * 计算从当前等级连续购买 `levels` 级所需的累计经验与总金币（逐级按阶段单价与 4A 魔界税制 -12% 精确累加）。
 *
 * @param {number} cid 角色 ID
 * @param {number} levels 计划提升的级数（>= 1）
 * @param {number} lv_cap 当前允许购买的等级上限
 * @returns {{ levels: number, from_lv: number, to_lv: number, need: number, cost: number, has_4a: boolean }}
 */
function calc_batch_lvup_plan(cid, levels, lv_cap) {
  const start_lv = era.get(`cflag:${cid}:9`) || 0;
  let sim_lv = start_lv;
  let sim_exp = era.get(`exp:${cid}:80`) || 0;
  const has_4a = require('#/chara/maou-sovereign-talent').has_maou_talent('4A');
  const target_steps = Math.max(0, Math.min(Math.floor(levels || 0), Math.max(0, lv_cap - start_lv)));
  let total_need = 0;
  let total_cost = 0;
  let actual_steps = 0;
  for (let i = 0; i < target_steps; i += 1) {
    const req = calc_lvup_base_req(sim_lv);
    const need_i = Math.max(0, req - sim_exp);
    sim_exp = Math.max(0, sim_exp - req);
    const unit_price = sim_lv >= 200 ? 8.5 : sim_lv >= 80 ? 6 : 3.5;
    const cost_i = Math.floor(need_i * unit_price * (has_4a ? 0.88 : 1.0));
    total_need += need_i;
    total_cost += cost_i;
    sim_lv += 1;
    actual_steps += 1;
  }
  return {
    levels: actual_steps,
    from_lv: start_lv,
    to_lv: sim_lv,
    need: total_need,
    cost: total_cost,
    has_4a,
  };
}

/**
 * 计算当前金币在等级上限内最多可连续购买的级数及对应总价。
 *
 * @param {number} cid 角色 ID
 * @param {number} lv_cap 当前允许购买的等级上限
 * @param {number} money 当前持有金币
 */
function calc_max_affordable_lvup_plan(cid, lv_cap, money) {
  const start_lv = era.get(`cflag:${cid}:9`) || 0;
  let sim_lv = start_lv;
  let sim_exp = era.get(`exp:${cid}:80`) || 0;
  const has_4a = require('#/chara/maou-sovereign-talent').has_maou_talent('4A');
  const max_steps = Math.max(0, lv_cap - start_lv);
  let total_need = 0;
  let total_cost = 0;
  let affordable = 0;
  for (let i = 0; i < max_steps; i += 1) {
    const req = calc_lvup_base_req(sim_lv);
    const need_i = Math.max(0, req - sim_exp);
    const next_exp = Math.max(0, sim_exp - req);
    const unit_price = sim_lv >= 200 ? 8.5 : sim_lv >= 80 ? 6 : 3.5;
    const cost_i = Math.floor(need_i * unit_price * (has_4a ? 0.88 : 1.0));
    if (total_cost + cost_i > money) {
      break;
    }
    sim_exp = next_exp;
    total_need += need_i;
    total_cost += cost_i;
    sim_lv += 1;
    affordable += 1;
  }
  return {
    levels: affordable,
    from_lv: start_lv,
    to_lv: sim_lv,
    need: total_need,
    cost: total_cost,
    has_4a,
  };
}

/**
 * chara_info_up_level（批量提升版）：在角色详情页原地循环批量购买等级（+1/+5/+10/+50/一键满额/自定义）。
 *
 * 修正旧版每次点 1 下仅升 1 级且立刻退回角色详情页的问题，并修复魔王本人（cid === 0）
 * 在 Lv >= 20 时被误拦「不能超过魔王等级」的上限判定 bug。
 *
 * @param {number} cid 角色 ID
 * @returns {Promise<void>}
 */
async function chara_info_up_level(cid) {
  let last_notice = '';
  for (;;) {
    const lv = era.get(`cflag:${cid}:9`) || 0; // CFLAG:9 等级
    const stage_cap_info = get_current_stage_lv_cap(cid);
    const master_lv = Math.max(20, era.get('cflag:0:9') || 20);
    const lv_cap =
      cid === 0 ? stage_cap_info.cap : Math.min(stage_cap_info.cap, master_lv);

    if (lv >= lv_cap) {
      if (last_notice) {
        await era.printAndWait(
          `${last_notice}
已达到当前可购买等级上限 LV.${lv_cap}。`,
        );
      } else if (lv >= stage_cap_info.cap) {
        await era.printAndWait(
          `当前战略阶段（${stage_cap_info.stage_name}）等级锁上限为 LV.${stage_cap_info.cap}（${stage_cap_info.next_hint}）。`,
        );
      } else {
        await era.printAndWait(
          `部下通过金钱直接购买等级不能超过魔王当前等级（LV.${master_lv}；实战迎击与远征升级不受限）。`,
        );
      }
      return;
    }

    const remain = lv_cap - lv;
    const cur_exp = era.get(`exp:${cid}:80`) || 0;
    const money = era_flag.money || 0;
    const plan1 = calc_batch_lvup_plan(cid, 1, lv_cap);
    const planMax = calc_max_affordable_lvup_plan(cid, lv_cap, money);
    const has_4a = plan1.has_4a;

    await change_screen();
    era.drawLine({ isSolid: true });
    era.print([
      {
        content: `【金币批量提升等级 · ${name_of(cid)}】`,
        color: '#ffd700',
        fontWeight: 'bold',
      },
    ]);
    era.print(
      `当前等级：Lv.${lv} / 可买上限 Lv.${lv_cap}（${stage_cap_info.stage_name}${cid !== 0 && lv_cap < stage_cap_info.cap ? ` · 受魔王 Lv.${master_lv} 约束` : ''}）`,
    );
    era.print(
      `当前实战经验：${cur_exp} ｜ 持有金币：${money} G${has_4a ? ' ｜ 已享【魔界税制】买级费用 -12%' : ''}`,
    );
    if (last_notice) {
      era.print([{ content: `★ ${last_notice}`, color: '#66ff99' }]);
    }
    era.drawLine();

    const step_presets = [1, 5, 10, 50];
    for (const step of step_presets) {
      if (step > 1 && remain < step) continue;
      const plan = step === 1 ? plan1 : calc_batch_lvup_plan(cid, step, lv_cap);
      const can_afford = money >= plan.cost;
      era.printButton(
        `提升 ${plan.levels} 级（Lv.${plan.from_lv} ➔ Lv.${plan.to_lv} ｜ 需 ${plan.cost} G${can_afford ? '' : ' · 金币不足'}）`,
        step,
        {
          disabled: !can_afford,
          color: can_afford ? '#7ec8ff' : '#6e7a85',
          title: `购买 ${plan.need} 点实战经验，连升 ${plan.levels} 级至 Lv.${plan.to_lv}（花费 ${plan.cost} G）。`,
        },
      );
    }

    if (planMax.levels >= 2) {
      era.printButton(
        `一键升至当前可买最高级（+${planMax.levels} 级：Lv.${planMax.from_lv} ➔ Lv.${planMax.to_lv} ｜ 共需 ${planMax.cost} G）`,
        900,
        {
          color: '#66ff99',
          title: `按当前所持金币（${money} G）与等级上限（Lv.${lv_cap}），一次连升 ${planMax.levels} 级。`,
        },
      );
      era.printButton(
        `自定义输入提升级数（1 ~ ${planMax.levels} 级）`,
        888,
        {
          color: '#ffd700',
          title: `手动输入要提升的级数（最多 ${planMax.levels} 级）。`,
        },
      );
    } else if (planMax.levels === 0) {
      era.print([
        {
          content: `当前金币不足以提升 1 级（需要 ${plan1.cost} G，还差 ${plan1.cost - money} G）。`,
          color: '#ffb366',
        },
      ]);
    }

    era.drawLine();
    era.printButton('返回角色详情页', 999);

    try {
      emit_generic_subpage_ui({
        subpage: 'lvup',
        title: `批量提升等级 / ${name_of(cid)}`,
        chips: [
          `Lv.${lv}/${lv_cap}`,
          `金币：${money} G`,
          has_4a ? '魔界税制 -12%' : '标准买级费率',
        ],
        quickActions: [{ acc: 999, label: '返回详情', isExit: true }],
      });
    } catch (err) {
      log_caught_error('chara/chara-info-actions:chara_info_up_level:ui', err);
    }

    const result = Number(await era.input());
    if (result === 999 || result === 0 || !Number.isFinite(result)) {
      return;
    }

    let chosen_plan = null;
    if (result === 900 && planMax.levels >= 1) {
      chosen_plan = planMax;
    } else if (result === 888 && planMax.levels >= 1) {
      era.print(`请输入要提升的级数（1 ~ ${planMax.levels}，输入 0 取消）：`);
      const custom_raw = Number(await era.input({ useRule: false }));
      if (!Number.isFinite(custom_raw) || custom_raw <= 0) {
        continue;
      }
      const clamped = Math.min(planMax.levels, Math.max(1, Math.floor(custom_raw)));
      chosen_plan = calc_batch_lvup_plan(cid, clamped, lv_cap);
    } else if (step_presets.includes(result) && remain >= result) {
      const p_try = calc_batch_lvup_plan(cid, result, lv_cap);
      if (money >= p_try.cost) {
        chosen_plan = p_try;
      }
    }

    if (!chosen_plan || chosen_plan.levels <= 0) {
      continue;
    }
    if ((era_flag.money || 0) < chosen_plan.cost) {
      last_notice = `金币不足（需要 ${chosen_plan.cost} G）。`;
      continue;
    }

    era_flag.money -= chosen_plan.cost;
    era_exflag.legit_money -= chosen_plan.cost;
    chara(cid).dungeon.战斗经验 = (chara(cid).dungeon.战斗经验 || 0) + chosen_plan.need;
    const gained_lv = lvup(cid, undefined, lv_cap);
    const after_lv = era.get(`cflag:${cid}:9`) || lv;
    if (gained_lv > 0) {
      require('#/system/equip/weapon-restore').weapon_restore(cid);
    }
    last_notice = `${name_of(cid)} 耗资 ${chosen_plan.cost} G 购买经验 ${chosen_plan.need} 点，等级提升：Lv.${chosen_plan.from_lv} ➔ Lv.${after_lv}（+${gained_lv} 级）！`;
  }
}

/**
 * chara_info_callback：耗费魔王气力，把出击中的角色传送召回。
 *
 * 等级差判定（cost = (对方等级*100/魔王等级)^2 * 魔王气力上限 / 10000）
 * 与气力是否足够两道检查，均不足时静默失败（打印原因后返回）。
 *
 * @param {number} cid 角色 ID
 * @returns {Promise<void>}
 */
async function chara_info_callback(cid) {
  const target_lv = era.get(`cflag:${cid}:9`) || 0;
  const master_lv = Math.max(1, era.get('cflag:0:9') || 20);
  const ratio = Math.min(80, Math.trunc((target_lv * 100) / master_lv));
  const master_max_mp = era.get('maxbase:0:1') || 0;
  const raw_cost = Math.trunc((ratio * ratio * master_max_mp) / 10000);
  const cost = require('#/chara/maou-sovereign-talent').has_maou_talent('7B')
    ? Math.trunc(raw_cost * 0.6)
    : raw_cost;
  const master_mp = chara(0).dungeon.气力;
  if (cost > master_mp) {
    await era.printAndWait(
      `${name_of(0)}的气力不足以对${name_of(cid)}发动传送魔法（需要${cost}点，当前${master_mp}点）`,
    );
    return;
  }

  era.print(`要召回出击中的${name_of(cid)}吗？`);
  era.print(`发动传送魔法需要消耗${name_of(0)}的气力${cost}点`);
  era.printButton('立即召回', 0);
  era.printButton('还是算了', 1);
  const result = await era.input();
  if (result === 1) {
    return;
  }
  if (result === 0) {
    chara(0).dungeon.气力 = master_mp - cost;
    await era.printAndWait(
      `${name_of(0)}使用魔法把${name_of(cid)}传送了回来！`,
    );
    party_del(cid);
    chara(cid).invasion.状态 = 0;
  }
}

module.exports = {
  is_able_to_ability_up,
  is_able_to_cloth,
  chara_info_restore_state,
  chara_info_recover_hp,
  calc_batch_lvup_plan,
  calc_max_affordable_lvup_plan,
  chara_info_up_level,
  chara_info_callback,
};
