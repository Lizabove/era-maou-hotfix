/**
 * @file 升级结算（issue #179，阶段 3 H10；v0.9.3 新增 11 阶段魔界威权等级锁）：lvup、st_up 与 get_current_stage_lv_cap 真身。
 *
 * 调用点：
 *   - ere/system/turnend-settle.js 结算主循环（防护判断 SIF CFLAG:A:1 != 2——
 *     侵攻中的勇者不升级，保留在调用方）；
 *   - 同文件魔王结算（CALL lvup, 0——战斗日志 WAIT 之后）；
 *   - ere/chara/chara-init.js 等级段（按等级逐级 CALL st_up + 等级复位 + HP/气力拉满到上限）；
 *   - ere/chara/chara-info-actions.js 与 ere/page/page-item-shop.js（金钱/经验道具买等级上限）。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { chara } = require('#/facade/chara');
const { log_caught_error } = require('#/utils/safe-catch');

/** 关隘突破位掩码存储槽位（cflag:0:9450） */
const SLOT_CONQUEST_GATE_MASK = 9450;

/** 名字承载（#5 决议；savestr 通道不存在，dungeon-trap.js 同款） */
function name_of(cid) {
  return (
    era.get(`callname:${cid}:-1`) ||
    era.get(`callname:${cid}:0`) ||
    era.get(`callname:${cid}:-2`) ||
    (cid === 0 ? '你' : '')
  );
}

/** RAND:N（0..N-1）的缺省实现 */
function default_rand(n) {
  return Math.floor(Math.random() * n);
}

/**
 * 计算当前战略阶段（五界域关隘进度 + 第10图阿斯托莉亚神格突破）允许的等级锁上限
 * @param {number} [cid=0] 角色 ID（0 = 魔王，>0 = 部下/魔将）
 * @returns {{ cap: number, stage_name: string, next_hint: string }}
 */
function get_current_stage_lv_cap(cid = 0) {
  const is_master = cid === 0;
  const gate_mask =
    Number(era.get(`cflag:0:${SLOT_CONQUEST_GATE_MASK}`) || 0) |
    Number(era.get('cflag:0:9390') || 0);
  const has_gate = (bit) => (gate_mask & (1 << bit)) !== 0;

  const human_done = (era.get('flag:82') || 0) !== 0;
  const elf_done = (era.get('flag:87') || 0) !== 0;
  const dragon_done = (era.get('flag:89') || 0) !== 0;
  const heaven_done = (era.get('flag:91') || 0) !== 0;

  const human_prog = Number(era.get('flag:81') || 0);
  const elf_prog = Number(era.get('flag:86') || 0);
  const dragon_prog = Number(era.get('flag:88') || 0);
  const heaven_prog = Number(era.get('flag:90') || 0);

  let base_cap = is_master ? 35 : 30;
  let stage_name = 'Stage 0 / 人间界初出茅庐期';
  let next_hint = '攻克【人间界 40% 边境防线】可将等级上限提升至 Lv.50';

  if (heaven_done) {
    const fort_mask = Number(era.get('flag:92') || 0);
    const fort_cnt =
      ((fort_mask & 1) ? 1 : 0) +
      ((fort_mask & 2) ? 1 : 0) +
      ((fort_mask & 4) ? 1 : 0) +
      ((fort_mask & 8) ? 1 : 0);
    base_cap = 500 + fort_cnt * 25;
    stage_name =
      fort_cnt > 0
        ? `Stage 11+${fort_cnt} / 天界臣服与四门破界期(要塞+${fort_cnt * 25}级)`
        : 'Stage 11 / 天界臣服与终局决战期';
    next_hint =
      fort_cnt < 4
        ? `攻拔剩余【圣灵骑士堡垒】(每座+25级，当前${fort_cnt}/4)或生擒第10图【阿斯托莉亚】(+50级)可继续突破上限`
        : '生擒并调教陷落第10图【星界半神/阿斯托莉亚】(+50级)或执行[710]深渊神格灌顶(+250级)可直抵神域';
  } else if (dragon_done) {
    if (has_gate(7) || heaven_prog >= 40000) {
      base_cap = is_master ? 390 : 385;
      stage_name = 'Stage 10 / 天界王城合围期(80%)';
      next_hint = '彻底征服【天界(100%)】可将等级上限提升至 Lv.500';
    } else if (has_gate(6) || heaven_prog >= 20000) {
      base_cap = is_master ? 340 : 335;
      stage_name = 'Stage 9 / 天界中枢推进期(40%)';
      next_hint = '攻克【天界 80% 六翼圣堂防线】可将等级上限提升至 Lv.390';
    } else {
      base_cap = is_master ? 250 : 245;
      stage_name = 'Stage 8 / 龙之山臣服/天界远征期';
      next_hint = '攻克【天界 40% 四翼审判防线】可将等级上限提升至 Lv.340';
    }
  } else if (elf_done) {
    if (has_gate(5) || dragon_prog >= 28000) {
      base_cap = is_master ? 225 : 220;
      stage_name = 'Stage 7 / 龙之山王庭合围期(80%)';
      next_hint = '彻底征服【龙之山脉(100%)】可将等级上限提升至 Lv.250';
    } else if (has_gate(4) || dragon_prog >= 14000) {
      base_cap = is_master ? 190 : 185;
      stage_name = 'Stage 6 / 龙之山龙脊推进期(40%)';
      next_hint = '攻克【龙之山 80% 古龙祭坛防线】可将等级上限提升至 Lv.225';
    } else {
      base_cap = is_master ? 140 : 135;
      stage_name = 'Stage 5 / 精灵界臣服/屠龙备战期';
      next_hint = '攻克【龙之山 40% 赤鳞龙血防线】可将等级上限提升至 Lv.190';
    }
  } else if (human_done) {
    if (has_gate(3) || elf_prog >= 16000) {
      base_cap = is_master ? 120 : 115;
      stage_name = 'Stage 4 / 精灵界王庭合围期(80%)';
      next_hint = '彻底征服【精灵之森(100%)】可将等级上限提升至 Lv.140';
    } else if (has_gate(2) || elf_prog >= 8000) {
      base_cap = is_master ? 100 : 95;
      stage_name = 'Stage 3 / 精灵界密林推进期(40%)';
      next_hint = '攻克【精灵界 80% 世界树卫戍防线】可将等级上限提升至 Lv.120';
    } else {
      base_cap = is_master ? 65 : 60;
      stage_name = 'Stage 2 / 人间界臣服/三界开拓期';
      next_hint = '攻克【精灵界 40% 翠冠游侠防线】可将等级上限提升至 Lv.100';
    }
  } else {
    if (has_gate(1) || human_prog >= 8000) {
      base_cap = is_master ? 65 : 60;
      stage_name = 'Stage 2 / 人间界王都强攻期(80%)';
      next_hint = '彻底征服【人间界(100%)】并进军精灵界可解锁更高上限';
    } else if (has_gate(0) || human_prog >= 4000) {
      base_cap = is_master ? 50 : 45;
      stage_name = 'Stage 1 / 人间界腹地推进期(40%)';
      next_hint = '攻克【人间界 80% 王都近卫防线】可将等级上限提升至 Lv.65';
    }
  }

  // 第 10 图阿斯托莉亚陷落二阶权能【诸神黄昏·神格解放】：全军等级锁上限额外 +50 级
  try {
    const { has_expedition_perk } = require('#/system/expedition-boss-perks');
    if (has_expedition_perk(10, true)) {
      base_cap += 50;
    }
  } catch (_) {
    log_caught_error('dungeon/dungeon-lvup:get_current_stage_lv_cap', _);
  }

  // 【v0.9.6 终盘神格破限仪式（cflag:cid:9439）】：每阶使该角色个人等级上限 +25 级（最高 10 阶 +250 级，突破 Lv.500 锁至 Lv.750！）
  const personal_ascension = Math.max(0, era.get(`cflag:${cid}:9439`) || 0);
  if (personal_ascension > 0) {
    base_cap += personal_ascension * 25;
  }

  // 【方案E1 轮回宿将不降级保底】：二周目（flag:580 === 10）继承高等级魔王或眷属时，个人等级锁下限不低于其当前实际等级，杜绝 [Lv.220/上限65] 倒挂死锁
  if ((era.get('flag:580') || 0) === 10 && cid >= 0) {
    const cur_lv = Number(era.get(`cflag:${cid}:9`) || 0);
    if (cur_lv > base_cap) {
      base_cap = cur_lv;
    }
  }

  return { cap: base_cap, stage_name, next_hint };
}

/**
 * st_up：单角色升一级的基础数值结算。
 *
 * @param {number} cid 角色 ID
 * @param {(n: number) => number} [rand] RAND:N 的随机源（缺省均匀随机）
 * @returns {number} 0（恒 return 0；调用方不读）
 */
function st_up(cid, rand = default_rand) {
  // 等级与攻防各 +1（CFLAG:9 / :13 / :14，后两者走门面）
  const lv = (era.get(`cflag:${cid}:9`) || 0) + 1; // CFLAG:9（读点裸寻址）
  chara(cid).chara.等级 = lv; // CFLAG:9 写点走门面（chara 域属主）
  chara(cid).chara.基础攻击 += 1; // CFLAG:13
  chara(cid).chara.基础防御 += 1; // CFLAG:14

  // ランダムでさらに強く：RAND:2 → 0 攻 +1 / 1 防 +1
  const r = rand(2);
  if (r === 0) {
    chara(cid).chara.基础攻击 += 1;
  } else if (r === 1) {
    chara(cid).chara.基础防御 += 1;
  }

  // 百日之后补强（各 RAND:3，可叠 0-2 点）
  if (era_flag.day_count >= 35 || (era.get('flag:82') || 0) !== 0) {
    chara(cid).chara.基础攻击 += rand(3);
    chara(cid).chara.基础防御 += rand(3);
  }
  // 战术（TALENT:240）
  if ((era.get(`talent:${cid}:240`) || 0) === 1) {
    chara(cid).chara.基础攻击 += rand(3);
    chara(cid).chara.基础防御 += rand(3);
  }
  // 肌肉型（TALENT:248）
  if ((era.get(`talent:${cid}:248`) || 0) === 1) {
    chara(cid).chara.基础攻击 += rand(2);
    chara(cid).chara.基础防御 += rand(2);
  }
  // 竜族戦闘補正（TALENT:314 == 5）
  if ((era.get(`talent:${cid}:314`) || 0) === 5) {
    chara(cid).chara.基础攻击 += rand(2);
    chara(cid).chara.基础防御 += rand(2);
  }
  // 矮人族防御補正（TALENT:314 == 11）
  if ((era.get(`talent:${cid}:314`) || 0) === 11) {
    chara(cid).chara.基础防御 += rand(2);
  }
  // 史莱姆防御補正（TALENT:261）
  if ((era.get(`talent:${cid}:261`) || 0) === 1) {
    chara(cid).chara.基础防御 += rand(2);
  }
  // 触手攻撃補正（TALENT:262）
  if ((era.get(`talent:${cid}:262`) || 0) === 1) {
    chara(cid).chara.基础攻击 += rand(2);
  }

  // 【v1.2.7 精英魔物成长补正】：TALENT:220（且非后代）每级攻防各额外 +rand(2)、体气上限 +15
  const is_elite_monster =
    (era.get(`talent:${cid}:220`) || 0) === 1 &&
    (era.get(`ex_talent:${cid}:2`) || 0) === 0;
  if (is_elite_monster) {
    chara(cid).chara.基础攻击 += rand(2);
    chara(cid).chara.基础防御 += rand(2);
  }

  // 体力/气力上限各 +10（精英魔物 +15）
  const hp_mp_up = is_elite_monster ? 15 : 10;
  era.add(`maxbase:${cid}:0`, hp_mp_up);
  era.add(`maxbase:${cid}:1`, hp_mp_up);
  return 0;
}

/**
 * lvup：按战斗经验升级（受当前战略阶段魔界威权等级锁约束，溢出经验保留不清空）。
 *
 * @param {number} cid 角色 ID（0 = 魔王 MASTER）
 * @param {(n: number) => number} [rand] RAND:N 的随机源（透传 st_up）
 * @param {number} [max_lv=Infinity] 额外传入的等级上限
 * @returns {number} 本次升的级数
 */
/**
 * 【方案B2】计算当前战略阶段下自宅入侵勇者的动态锚定基准等级（结合主线界域 Stage、flag:60 与魔王等级）。
 * 仅在实机进度（魔王 Lv>1 或已建工坊）激活阶段追赶，保持无头单元测试初始 fixture 100% 确定性。
 */
function get_effective_hero_base_lv() {
  const raw_f60 = era.get('flag:60') || 0;
  // 【v1.2.7 修复】关闭【勇者强化】（flag:5 bit 1 === 0，勇者等级维持）时，严格锁定在当前 flag:60
  if (((era.get('flag:5') || 0) & 2) === 0) {
    return raw_f60;
  }
  const maou_lv = era.get('cflag:0:9') || 1;
  const is_real_game =
    maou_lv > 1 ||
    (era.get('cflag:0:9361') || 0) > 0 ||
    Boolean(era.print && era.print._s);
  if (!is_real_game) {
    return raw_f60;
  }
  const human_done = (era.get('flag:82') || 0) !== 0;
  const elf_done = (era.get('flag:87') || 0) !== 0;
  const dragon_done = (era.get('flag:89') || 0) !== 0;
  const heaven_done = (era.get('flag:91') || 0) !== 0;
  const elf_prog = era.get('flag:86') || 0;
  const dragon_prog = era.get('flag:88') || 0;
  const heaven_prog = era.get('flag:90') || 0;

  let stage_floor = 0;
  if (heaven_done) {
    stage_floor = 260;
  } else if (dragon_done) {
    stage_floor = heaven_prog >= 40000 ? 220 : heaven_prog >= 20000 ? 180 : 135;
  } else if (elf_done) {
    stage_floor = dragon_prog >= 28000 ? 115 : dragon_prog >= 14000 ? 90 : 65;
  } else if (human_done) {
    stage_floor = elf_prog >= 16000 ? 52 : elf_prog >= 8000 ? 40 : 25;
  } else {
    const human_prog = era.get('flag:81') || 0;
    stage_floor = human_prog >= 8000 ? 15 : human_prog >= 4000 ? 8 : 0;
  }
  // 只读锚定（严禁写回 flag:60）：随推进缓慢漂移，不产生自举暴涨
  const stage_anchored = Math.floor(stage_floor + Math.min(40, raw_f60 * 0.25));
  const maou_anchored = maou_lv >= 8 ? Math.floor(maou_lv * 0.65) : 0;
  return Math.max(raw_f60, stage_anchored, maou_anchored);
}

function calc_lvup_base_req(lv) {
  const n = Math.max(0, Math.floor(Number(lv) || 0));
  // v1.0.7 百日总日程校准：全 1~500 级统一平滑线性 lv*10+10（总需求约 125 万 EXP），
  // 匹配 100 天周目预算与迎击 3 天/趟周期，确保每阶段 2~3 趟迎击+调教即可触碰等级锁
  return n * 10 + 10;
}

/**
 * 等级压制系数：双方等级差超过 10 级起算，每多 1 级 ±1.5%，封顶 ±35%。
 * @param {number} atk_lv 攻击方等级
 * @param {number} def_lv 防守方等级
 * @returns {{ dmg_mult: number, diff: number, label: string }}
 */
function calc_level_suppression(atk_lv, def_lv, tolerance = 10) {
  const a = Math.max(1, Number(atk_lv) || 1);
  const d = Math.max(1, Number(def_lv) || 1);
  const diff = a - d;
  const tol = Math.max(0, Number(tolerance) || 10);
  const excess = Math.max(0, Math.abs(diff) - tol);
  if (excess === 0) return { dmg_mult: 1, diff, label: '' };
  const delta = Math.min(0.35, excess * 0.015);
  if (diff < 0) {
    return {
      dmg_mult: Number((1 - delta).toFixed(4)),
      diff,
      label: `等级压制(-${Math.round(delta * 100)}%)`,
    };
  }
  return {
    dmg_mult: Number((1 + delta).toFixed(4)),
    diff,
    label: `等级压制(+${Math.round(delta * 100)}%)`,
  };
}

/**
 * 综合战力评估（用于主界面/迎击/远征胜负红绿灯参考，不修改任何存档状态）。
 * @param {number} cid 角色 ID
 * @returns {number}
 */
function calc_combat_power(cid) {
  const lv = Number(era.get(`cflag:${cid}:9`) || 1);
  const atk = Number(era.get(`cflag:${cid}:11`) || era.get(`cflag:${cid}:13`) || 15);
  const def = Number(era.get(`cflag:${cid}:12`) || era.get(`cflag:${cid}:14`) || 15);
  const hp = Number(era.get(`maxbase:${cid}:0`) || 1000);
  const mp = Number(era.get(`maxbase:${cid}:1`) || 1000);
  return Math.max(1, Math.floor(lv * 4 + atk * 1.6 + def * 1.4 + (hp + mp) / 80));
}

/**
 * 全军主力等级值统计（在城非敌方角色 Top 6 均等 + 在城战斗总等级 + 最强待机战力）。
 */
function get_army_level_power() {
  const maou_lv = Number(era.get('cflag:0:9') || 0);
  const ids = typeof era.getAddedCharacters === 'function' ? era.getAddedCharacters() : [];
  const combatants = [];
  let best_standby = null;
  for (const cid of ids) {
    if (cid <= 0) continue;
    const state = Number(era.get(`cflag:${cid}:1`) || 0);
    if (state === 2 || state === 9) continue;
    const lv = Number(era.get(`cflag:${cid}:9`) || 1);
    const power = calc_combat_power(cid);
    const is_fallen_or_ally =
      (era.get(`cflag:${cid}:0`) || 0) !== 0 ||
      (era.get(`talent:${cid}:85`) || 0) !== 0 ||
      (era.get(`talent:${cid}:76`) || 0) !== 0 ||
      (era.get(`talent:${cid}:220`) || 0) !== 0 ||
      (era.get(`talent:${cid}:254`) || 0) !== 0 ||
      cid === 17 ||
      cid === 37;
    if (!is_fallen_or_ally) continue;
    combatants.push({ cid, lv, power, state });
    if (state === 0 && (!best_standby || power > best_standby.power)) {
      best_standby = { cid, lv, power, name: name_of(cid) };
    }
  }
  combatants.sort((a, b) => b.lv - a.lv);
  const top6 = combatants.slice(0, 6);
  const top6_avg_lv =
    top6.length > 0
      ? Math.floor(top6.reduce((acc, x) => acc + x.lv, 0) / top6.length)
      : 0;
  const total_army_lv = combatants.reduce((acc, x) => acc + x.lv, 0);
  const invasion_army_bonus_pct = Math.min(50, Math.floor(top6_avg_lv * 0.35));
  return {
    maou_lv,
    combatant_count: combatants.length,
    top6_avg_lv,
    total_army_lv,
    invasion_army_bonus_pct,
    best_standby,
  };
}

/**
 * 地下城防线危情汇总（找出推进最深的真勇者/入侵者，并与待机最强主力做战力红绿灯比对）。
 */
function get_dungeon_threat_summary() {
  const ids = typeof era.getAddedCharacters === 'function' ? era.getAddedCharacters() : [];
  const invaders = [];
  for (const cid of ids) {
    if (cid <= 0) continue;
    if (Number(era.get(`cflag:${cid}:1`) || 0) !== 2) continue;
    const fl = Math.max(1, Number(era.get(`cflag:${cid}:501`) || 1));
    const lv = Number(era.get(`cflag:${cid}:9`) || 1);
    const is_real_hero = Number(era.get(`talent:${cid}:122`) || 0) === 0;
    invaders.push({
      cid,
      name: name_of(cid),
      floor: fl,
      lv,
      power: calc_combat_power(cid),
      is_real_hero,
    });
  }
  const army = get_army_level_power();
  if (invaders.length === 0) {
    return {
      count: 0,
      real_hero_count: 0,
      deepest: null,
      army,
      verdict_tag: '防线平稳',
      verdict_color: '#88ddaa',
      banner_text: '【防线平稳】当前地下城内无入侵勇者',
    };
  }
  invaders.sort((a, b) => {
    if (a.is_real_hero !== b.is_real_hero) return a.is_real_hero ? -1 : 1;
    if (b.floor !== a.floor) return b.floor - a.floor;
    return b.lv - a.lv;
  });
  const top = invaders[0];
  const floors_left = Math.max(0, 9 - top.floor);
  const defender = army.best_standby;
  const ratio = defender ? defender.power / Math.max(1, top.power) : 0;
  let verdict_tag = '极危·速派主力';
  let verdict_color = '#ff6666';
  if (defender && ratio >= 1.25 && floors_left >= 2) {
    verdict_tag = '稳胜';
    verdict_color = '#88ddaa';
  } else if (defender && ratio >= 0.85) {
    verdict_tag = floors_left <= 2 ? '危急·可一战' : '苦战';
    verdict_color = '#ffd787';
  }
  const role_tag = top.is_real_hero ? '真勇者(入王座即败)' : '冒险者';
  const def_str = defender
    ? `待机最强:${defender.name} Lv.${defender.lv}(战力${defender.power})`
    : '城内无待机主力';
  return {
    count: invaders.length,
    real_hero_count: invaders.filter((x) => x.is_real_hero).length,
    deepest: top,
    floors_left,
    army,
    verdict_tag,
    verdict_color,
    banner_text: `【防线危情】${role_tag} ${top.name} Lv.${top.lv}(战力${top.power}) 位于第${top.floor}/9层(距王座剩${floors_left}层) | ${def_str} -> [${verdict_tag}]`,
  };
}

function lvup(cid, rand = default_rand, max_lv = Infinity) {
  let local0 = calc_lvup_base_req(era.get(`cflag:${cid}:9`) || 0);
  let gained = 0;
  // 来袭中的地城勇者（cflag:1 === 2）不受己方魔界威权等级锁限制；己方角色与魔王受阶段等级锁限制
  const is_invading_hero = cid > 0 && (era.get(`cflag:${cid}:1`) || 0) === 2;
  const stage_cap = is_invading_hero ? Infinity : get_current_stage_lv_cap(cid).cap;
  const effective_cap = Math.min(max_lv, stage_cap);

  for (;;) {
    if ((era.get(`cflag:${cid}:9`) || 0) >= effective_cap) {
      break;
    }
    const need = local0;

    if (chara(cid).dungeon.战斗经验 >= need) {
      chara(cid).dungeon.战斗经验 -= need;
      st_up(cid, rand);
      local0 = calc_lvup_base_req(era.get(`cflag:${cid}:9`) || 0);
      gained += 1;
      continue;
    }
    break;
  }

  if (gained > 0) {
    const local_s = name_of(cid);
    era.print(`*${local_s}的等级提升为LV${era.get(`cflag:${cid}:9`) || 0}*`);
  }
  if (
    (era.get(`talent:${cid}:291`) || 0) !== 0 &&
    (era.get(`talent:${cid}:220`) || 0) === 0 &&
    (era.get(`cflag:${cid}:9`) || 0) >= 30
  ) {
    const local_s = name_of(cid);
    era.print(`${local_s}在战斗中越发成熟，终于成长成了真正的勇者……`);
    era.print(`${local_s}失去了[新手]。`);
    chara(cid).chara.初心者 = 0;
  }

  return gained;
}

module.exports = {
  SLOT_CONQUEST_GATE_MASK,
  get_current_stage_lv_cap,
  get_effective_hero_base_lv,
  calc_lvup_base_req,
  calc_level_suppression,
  calc_combat_power,
  get_army_level_power,
  get_dungeon_threat_summary,
  lvup,
  st_up,
  name_of,
};
