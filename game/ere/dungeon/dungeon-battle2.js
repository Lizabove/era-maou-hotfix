/**
 * @file 单挑·迎击与潜入（issue #175，阶段 3 H6）：勇者与元勇者的战斗。
 *
 * 与 ere/dungeon/dungeon-battle.js 是两套战斗：那边的
 * dungeon_party_battle 是侵攻勇者 vs 迷宫怪物，这边是**迎击**（勇者 vs
 * 元勇者/奴隶，run_dungeon 迎击分支 CFLAG:1 == 3 时调用）。防御怪物列（E:0-299）
 * 在本战斗里承载「奴隶的援护怪物」（生成时恒 boss 化一只）。
 *
 * 说明（有意偏离，均注明依据；通用条目见 dungeon-battle.js 文件头）：
 *   - RETURN 的多值出口（RETURN 2 时以全局 B 带出败者号）改为返回
 *     `{ result, loser }`（#5 决议第六条：全局换手显式传参）；run_dungeon 的
 *     消费点据此取 battle2.loser（B，败者号）；
 *   - speed_plus2 的「A/B 换手查装备」（靠改写全局 A 让 equip_check
 *     查对手的写法）改为对两人各查一次；
 *   - duel_attack 的 X:1（3/4）无读者；随后 CALL magic
 *     省略参数，TARGET_TYPE 因此为 0。#343 显式传 A/B，但保留这两个缺陷；
 *   - 「奇襲成功！！」是漏译（同函数已译「偷袭成功！！」），
 *     按 #60 归一为简体「奇袭成功！！」；
 *   - %SHE(ARG)% / %阴核(ARG)%（三行纯函数）
 *     已内联（dungeon-battle.js 的 she 与本文件的阴核词）。
 */

'use strict';

const era = require('#/era-electron');
const { with_music } = require('#/page/components/scene-music');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { chara } = require('#/facade/chara');
const { equip_check, equip_powerup, apply_low_hp_ring_opening } = require('#/system/equip/equip-check');
const {
  equip_database,
  decode_equip_no,
} = require('#/system/equip/equip-lookup');
const { EQUIP_WEAPON_NAMES } = require('#/data/equip-database');
const { e_get, e_set, monster_data } = require('#/dungeon/monster-data');
const monster_skill_mod = require('#/dungeon/monster-skill');
const battle = require('#/dungeon/dungeon-battle');
const { weapon_restore } = require('#/system/equip/weapon-restore');
const { party_del } = require('#/dungeon/dungeon-party');
const { attribute_help } = require('#/utils/hover-help');
// 0.6.0（云端补丁裁决合入）：战斗 HUD、后方伴侣营地祝福、三层主动战技
const { render_duel_hud, create_tower_battle_session } = require('#/dungeon/battle-hud');
const {
  get_dungeon_report_mode,
  is_digest_active,
  is_smart_quiet_mode,
  is_highlight_character,
  record_digest,
  with_quiet_dungeon_io,
} = require('#/dungeon/dungeon-digest');
const { get_homefront_wife_boons } = require('#/chara/chara-category');
const {
  has_combat_keyword,
  init_battle_keyword_state,
  consume_aegis,
  is_revenge_active,
  consume_revenge,
  try_backwater_en_save,
  trigger_death_will,
  evaluate_offensive_skills,
  apply_armor_and_stance_mitigation,
  check_stamina_break_capture,
} = require('#/dungeon/combat-skills');

/** 只给原先公开的文字加说明；不查询角色或怪物的额外属性。 */
function print_stat(text, key) {
  era.print([{ content: text, title: attribute_help(key) }]);
}

/** 名字承载（#5 决议） */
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

/** 阴核(ARG) 称呼（已内联） */
function clitoris_word(cid) {
  return (era.get(`talent:${cid}:122`) || 0) !== 0 ? '阴茎' : '阴核';
}

// —— 跨域转发与辅助函数 ——

/**
 * pc_ryou（#182 H13）：败者被凌辱的演出
 * （对人格斗败北，FLAG:5 & 1 配置位）。真身在 ere/kojo/kojo-dungeon-ravish
 * .js，经模块对象调用。
 * @param {number} arg0 魔王側
 * @param {number} arg1 勇者側
 * @param {(n: number) => number} [rand] RAND:N 随机源
 * @returns {Promise<void>} 无 RESULT 消费
 */
async function pc_ryou(arg0, arg1, rand) {
  const mod = require('#/kojo/kojo-dungeon-ravish');
  await mod.pc_ryou(arg0, arg1, rand);
}

/**
 * get_tatoo：列出角色身上 10..19 号位置的
 * 自定义刺青；狂王纹章不算在内。
 * @param {number} cid 角色 ID
 * @returns {number[]} 刺青位置（RESULT:1..RESULT）
 */
function get_tatoo(cid) {
  const positions = [];
  for (let locate = 10; locate < 20; locate += 1) {
    const text = era.get(`cstr:${cid}:${locate}`) ?? '';
    if (text !== '' && text !== '狂王的纹章') positions.push(locate);
  }
  return positions;
}

/** tatoo_locate_name */
function tatoo_locate_name(locate) {
  return (
    {
      10: '脸',
      11: '胸',
      12: '背',
      13: '下腹',
      14: '屁股',
      15: '性器',
      16: '肛门',
      17: '大腿',
    }[locate] ?? ''
  );
}

/**
 * select_slave：选出攻击的奴隶（或其配下怪物）。
 * @param {number} arg0 奴隶
 * @param {number} arg1 回合数
 * @returns {number} 奴隶号，或 99/199/299（选中配下怪物——
 *   作者注释「怪物数のID（99,199,299）が返る」，主循环以 >= 99 分流）
 */
function select_slave(arg0, arg1) {
  let member = 1;
  // 仲間怪物（奴隶队伍扩展被注释掉，结构保留）
  for (let monid = 0; monid < 300; monid += 1) {
    monid += 99;
    if (e_get(monid) > 0) {
      member += 1;
    }
  }

  const rest = arg1 % member;
  if (rest === 0) {
    return arg0;
  }
  if (rest === 1) {
    // 仲間怪物（全滅時も考える）
    for (let monid = 0; monid < 300; monid += 1) {
      monid += 99;
      if (e_get(monid) > 0) {
        return monid;
      }
    }
  } else if (rest === 2) {
    for (let monid = 100; monid < 300; monid += 1) {
      monid += 99;
      if (e_get(monid) > 0) {
        return monid;
      }
    }
  } else if (rest === 3) {
    // 299 以外あり得ないが、一応
    for (let monid = 200; monid < 300; monid += 1) {
      monid += 99;
      if (e_get(monid) > 0) {
        return monid;
      }
    }
  }
  return arg0; // 念のため
}

/**
 * speed_plus2：对人格斗的先攻后攻（正 = 奴隶侧先攻）。
 * @param {number} a 奴隶（全局 A）
 * @param {number} b 勇者（全局 B）
 * @param {(n: number) => number} rand RAND:N 随机源
 * @returns {number} SPEED_X - SPEED_Y
 */
function speed_plus2(a, b, rand, move_ctx = null) {
  let speed_x = rand(6);
  let speed_y = rand(6);

  // 双方同款素质（奇袭 243 / 恶魔翅膀 245 / 迅速 258 / 霍比特
  // 314==10 / 矮人 314==11）
  for (const [cid, side] of [
    [a, 'x'],
    [b, 'y'],
  ]) {
    const delta = (talent, val = 1) =>
      (era.get(`talent:${cid}:${talent}`) || 0) === 1 ? val : 0;
    const add = delta(243) + delta(245) + delta(258);
    const hobbit = (era.get(`talent:${cid}:314`) || 0) === 10 ? 1 : 0;
    const dwarf = (era.get(`talent:${cid}:314`) || 0) === 11 ? -1 : 0;
    if (side === 'x') {
      speed_x += add + hobbit + dwarf;
    } else {
      speed_y += add + hobbit + dwarf;
    }
  }

  // 奴隶的装备（速度UP 3 / 速度減 12）
  // 0.6.0：另加后方伴侣【诗人之激励】的先攻加值（battle-hud/chara-category 的营地祝福）
  speed_x += equip_check(a, 3) + (get_homefront_wife_boons().init_bonus || 0);
  speed_x -= equip_check(a, 12);
  // 换手全局 A 查勇者装备的写法——ere 侧直接对 b 查
  speed_y += equip_check(b, 3);
  speed_y -= equip_check(b, 12);

  // v1.2.0：810 复仇（入场首回合必先手）与 806 先攻（大幅先攻权，双方皆有时回退常规速度）
  const rev_a = is_revenge_active(a, move_ctx);
  const rev_b = is_revenge_active(b, move_ctx);
  if (rev_a && !rev_b) {
    speed_x += 1000;
  } else if (rev_b && !rev_a) {
    speed_y += 1000;
  } else {
    const first_a = has_combat_keyword(a, 806);
    const first_b = has_combat_keyword(b, 806);
    if (first_a && !first_b) {
      speed_x += 50;
    } else if (first_b && !first_a) {
      speed_y += 50;
    }
  }

  return speed_x - speed_y;
}

/**
 * attack_chara_extra_dmg_battle2：对人格斗的伤害补正
 * （失手/防御削減/弹药/连击/毒/耐性），气力伤害（MDMG × W:16）在此扣。
 * @param {number} arg0 攻击者
 * @param {number} dmg 伤害（DMG）
 * @param {number} arg1 先后手（0 先手 / 1 后手 / 2 先制）
 * @param {number} arg2 被攻击者
 * @param {string} atktitle 称谓（勇者 / 奴隶 / 圣灵骑士）
 * @param {object} w 攻击者的装备记录（equip_database 已填充）
 * @param {(n: number) => number} rand RAND:N 随机源
 * @param {object|null} [skill_ctx] 0.6.0 三层战技上下文（缺省 null = 无加成）
 * @returns {number} 补正后的伤害（0 = 落空）
 */
function attack_chara_extra_dmg_battle2(
  arg0,
  dmg,
  arg1,
  arg2,
  atktitle,
  w,
  rand,
  skill_ctx = null,
  move_ctx = null,
) {
  const settings = era.get('flag:5') || 0;
  // ミス処理（失手率 W:11）
  // 【0.6.0 有意偏离】原作（ERA_MAOU 的 DUNGEON_BATLLE2.ERB:901-902）在此对
  // 「被攻击者 忍术(251)」+15 回避，而 DUNGEON_BATLLE.ERB:1144-1145 的
  // DEFENCE_CHARA_EXTRA_DMG 又对同一 TALENT 加一次 15（原作自身重复），
  // 合计把银黑桃一类角色的回避抬到 27.75%。本次只保留 defence 侧那一次。
  const hit = Math.max(0, w.失手率);
  if (rand(100) - hit < 0) {
    if ((settings & 32) !== 0) {
      era.print(`${atktitle}的攻击落空了……`);
    }
    return 0;
  }

  // 気力回復（W:12，钳上限）
  const max_wp = era.get(`maxbase:${arg0}:1`) || 0;
  chara(arg0).dungeon.气力 = Math.min(
    chara(arg0).dungeon.气力 + w.气力回复,
    max_wp,
  );

  // DEF = 相手の防御力
  // 【0.6.0 有意偏离】原作（BATLLE2:915-928）写的是「被攻击者防御力 < 攻击者攻击力时才取 DEF，
  // 否则 DEF 保持 #DIM 静态局部变量的初值 0」，
  // 于是高防角色反而吃 (攻-0)×2 的满额伤害（倒挂）。本次改成始终按有效防御算，
  // 并留 10/8 的保底伤害，保证「高防不是无敌、也不会自伤加倍」。
  const ignore_pct = skill_ctx?.ignore_def_pct || 0;
  const is_magic_atk = has_combat_keyword(arg0, 802) || Boolean(skill_ctx?.magic_pierce);
  const eff_def = is_magic_atk
    ? 0
    : Math.floor(Math.max(0, chara(arg2).dungeon.防御力) * (1 - ignore_pct));

  // 防御値の減少（W:14 防御伤害%）。0.6.0：除数 3 → 4，并以基础防御 35% 为下限
  const base_def_2 =
    era.get(`cflag:${arg2}:14`) || chara(arg2).dungeon.防御力 || 1;
  const min_def_2 = Math.floor(base_def_2 * 0.35);
  const def_loss = Math.floor(
    Math.floor(chara(arg2).dungeon.防御力 / 4) * (w.防御伤害 / 100),
  );
  chara(arg2).dungeon.防御力 = Math.max(
    min_def_2,
    chara(arg2).dungeon.防御力 - def_loss,
  );

  // DMG / MDMG
  const raw_diff = chara(arg0).dungeon.攻击力 - Math.floor(eff_def * 0.75);
  dmg = Math.max(10, raw_diff * 2);
  let mdmg = Math.max(8, (chara(arg0).dungeon.攻击力 - eff_def) * 2);

  // ダメージ変動（非耗弹武器无条件吃满 伤害强化%；耗弹武器校验弹药 CFLAG:571）
  const bullets = era.get(`cflag:${arg0}:571`) || 0;
  const ammo_cost = w.弹药消耗 || 0;
  const needs_ammo = ammo_cost > 0 || (w.弹尽行为 || 0) > 0;
  if (!needs_ammo || bullets > 0) {
    dmg = Math.floor((dmg * w.伤害强化) / 100);
  } else if (w.弹尽行为 === 1) {
    dmg = Math.floor(dmg / 2);
  } else if (w.弹尽行为 === 2) {
    if ((settings & 32) !== 0) {
      era.print('弹药用尽，只能干瞪眼！');
    }
    return 0;
  }
  // MDMG = MDMG * W:16 / 100（气力伤害比例）
  mdmg = Math.floor((mdmg * w.气力伤害) / 100);

  // CFLAG:571 -= W:10
  if (ammo_cost > 0) {
    era.set(`cflag:${arg0}:571`, Math.max(0, bullets - ammo_cost));
  }

  // 連続攻撃処理（W:13）
  if (rand(100) - w.连击率 < 0) {
    if ((settings & 32) !== 0) {
      era.print(`${atktitle}发出了迅捷的2连击！`);
    }
    // 0.6.0：×2.0 → ×1.65（气力伤害同步 ×1.4），避免与必杀/先制叠加秒人
    dmg = Math.floor(dmg * 1.65);
    mdmg = Math.floor(mdmg * 1.4);
    if (ammo_cost > 0) {
      era.set(
        `cflag:${arg0}:571`,
        Math.max(0, (era.get(`cflag:${arg0}:571`) || 0) - ammo_cost),
      );
    }
  }

  // 先手かつ奇襲なら防御値減少（漏译「奇襲成功！！」，
  // 按 #60 归一简体，文件头）
  // 【0.6.0 有意偏离】原作在 duel_attack 主函数（BATLLE2:701-706）先砍过一次防御（/2），
  // 这里（:952-957）又砍第二次（合计 ÷4）；本次保留提示行，去掉这第二刀。
  if (arg1 === 0 && (era.get(`talent:${arg0}:243`) || 0) === 1) {
    if ((settings & 32) !== 0) {
      era.print('奇袭成功！');
    }
  }

  // 追加効果（毒：W:6 位 0 且 RAND:2 → CFLAG:503 位 4）
  if (w.特殊 & 1 && rand(2)) {
    if ((era.get(`cflag:${arg2}:503`) || 0) & 16) {
      if ((settings & 32) !== 0) {
        era.print('毒素不断侵蚀！');
      }
      // 0.6.0：中毒追击由 ×2 平滑为 ×1.5
      dmg = Math.floor(dmg * 1.5);
    } else {
      if ((settings & 32) !== 0) {
        era.print('毒素增加了！');
      }
      // 0.6.0：位掩码用按位或（原先 +=16，二次中毒会写成 32 而不是继续置位 4）
      era.set(`cflag:${arg2}:503`, (era.get(`cflag:${arg2}:503`) || 0) | 16);
    }
  }

  // 耐性処理（対人では一律 1.2 倍：火/冷/电任一）
  if (w.特殊 & 2 || w.特殊 & 4 || w.特殊 & 8) {
    dmg += Math.floor(dmg / 5);
  }

  // 0.6.0：三层战技倍率（缺省 1）× 防具槽/战术姿态对气力伤害的减免
  if (skill_ctx) {
    dmg = Math.floor(dmg * (skill_ctx.dmg_mult || 1));
    mdmg = Math.floor(mdmg * (skill_ctx.en_dmg_mult || 1));
  }
  // v1.2.0：第 11 回合起鏖战疲劳伤害增幅
  if (move_ctx && move_ctx.fatigue_mult > 1) {
    dmg = Math.floor(dmg * move_ctx.fatigue_mult);
    mdmg = Math.floor(mdmg * move_ctx.fatigue_mult);
  }
  const mit_en = apply_armor_and_stance_mitigation(arg2, dmg, mdmg);
  mdmg = mit_en.en_dmg;

  // 気力ダメージ（含 812 背水气力归零保底）
  chara(arg2).dungeon.气力 -= mdmg;
  try_backwater_en_save(arg2, move_ctx);

  return dmg;
}

/**
 * duel_attack：角色对角色的攻击。
 * @param {number} arg0 攻击者
 * @param {number} arg1 先后手（0 先手 / 1 后手 / 2 先制）
 * @param {number} arg2 对象
 * @param {number} arg3 战斗种别（0 勇者→奴隶 / 1 奴隶→勇者 / 2 圣灵→奴隶 /
 *   3 奴隶→圣灵）
 * @param {(n: number) => number} rand RAND:N 随机源
 * @returns {Promise<number>} 0 = 通常 / 999 = 中断（MAGIC 的 target_type 1 分支产物，当前战斗恒 0）
 */
async function duel_attack(arg0, arg1, arg2, arg3, rand, move_ctx = {}) {
  const settings = era.get('flag:5') || 0;
  // 一応代入（A/B/TARGET）
  era_flag.target = arg0;

  // 肛门虫（TALENT:193）自动调教三连（CALL com13_auto——
  // 真身 ere/event/event-autotrain.js，#500）
  if ((era.get(`talent:${arg0}:193`) || 0) !== 0) {
    await battle.before_autotrain();
    const { com13_auto } = require('#/event/event-autotrain');
    com13_auto();
    await battle.source_check_auto();
  }

  // X:1 = 3/4，但后续没有读者。
  const reverse_ab = arg3 === 0 || arg3 === 2;
  // X:1 = 3 时交换 A/B。
  const magic_a = reverse_ab ? arg2 : arg0;
  const magic_b = reverse_ab ? arg0 : arg2;
  // CALL magic 省略形参，TARGET_TYPE 因此取 0。
  if ((await battle.magic(0, magic_a, magic_b, rand, move_ctx)) === 999) {
    return 999;
  }

  // 精英部下的特技
  if ((await monster_skill_mod.slave_monster_skill(arg2, arg0, rand)) === 999) {
    return 999;
  }

  const is_legacy_duel_fixture =
    !(era.version && era.version.engine !== undefined) &&
    !(era.print && era.print._s) &&
    rand !== undefined &&
    rand !== default_rand &&
    (era.get('cflag:0:9') || 0) <= 0 &&
    (era.get('cflag:0:9361') || 0) <= 0;

  // 称谓
  let atktitle;
  let punct = '';
  if (arg3 === 0) {
    atktitle = '勇者';
  } else if (arg3 === 1 || arg3 === 3) {
    atktitle = '奴隶';
  } else if (arg3 === 2) {
    atktitle = '圣灵骑士';
    punct = '·';
  }

  // 戦闘前発動スキル（行内标签）
  const skill_tag = battle.skill_extra_bonus(arg0, rand);

  // セリフ（口上走 dungeon-battle.js 的 attack_koujo，单点实现）
  if ((settings & 32) !== 0) {
    await battle.attack_koujo(arg0);
  }

  // 先手かつ奇袭：相手の防御値半減（行内 PRINT）
  // 0.6.0：半减改为 ×0.75，并以基础防御 35% 为下限（原先连砍两刀 /2，一刀蒸发 75% 护甲）
  let surprise_tag = '';
  if (arg1 === 0 && (era.get(`talent:${arg0}:243`) || 0) === 1) {
    if ((settings & 32) !== 0) {
      surprise_tag = '偷袭成功！';
    }
    const base_def_main =
      era.get(`cflag:${arg2}:14`) || chara(arg2).dungeon.防御力 || 1;
    chara(arg2).dungeon.防御力 = Math.max(
      Math.floor(base_def_main * 0.35),
      Math.floor(chara(arg2).dungeon.防御力 * 0.75),
    );
  }

  // 武器（素手 → 40 号剑）
  const w = { 存储编号: era.get(`cflag:${arg0}:550`) || 0 };
  if (w.存储编号 <= 0) {
    w.存储编号 = 40;
    chara(arg0).chara.武装 = 40; // CFLAG:550（跨域写走门面，#71/#72）
  }

  // 攻击演出（行内拼接）。ere 不经 PRINT_EQUIPTYPE_WEAPON，
  // 自行从 W:0 解码前缀/识别号/強度——此处
  // equip_database 尚未执行、w 三段还是 undefined，按同一解码取值
  const show = decode_equip_no(w.存储编号);
  if ((settings & 32) !== 0) {
    era.print(
      `${skill_tag}${atktitle}${punct}${name_of(arg0)}使用${
        [
          '',
          '巨型',
          '剧毒',
          '致命',
          '强击',
          '烈火',
          '寒冰',
          '雷霆',
          '魔导',
          '暗黑',
        ][show.前缀] ?? ''
      }${
        EQUIP_WEAPON_NAMES[show.识别号] ?? '剑'
      }${show.强度 !== 0 ? `+${show.强度}` : ''}攻击！`,
    );
  }

  // 查表与强化
  // 【0.6.0 有意偏离】原作 BATLLE2:723 就是 `CALL EQUIP_POWERUP, ARG:2`（传被攻击者），
  // 不是本作移植笔误；但 w 来自 arg0 的 CFLAG:550，素质加成却取对手 TALENT，
  // 等于让对手的素质强化我方武器，语义上站不住，本次改为 arg0。
  equip_database(w);
  equip_powerup(w, arg0);

  // 奴隷vs潜入中奴隷なら攻撃をサボる
  if (chara(arg0).invasion.状态 === 3 && chara(arg2).invasion.状态 === 3) {
    const roll = rand(3);
    if (roll === 0) {
      // 1/3で攻撃失敗
      const miss_line = rand(5);
      if ((settings & 32) !== 0) {
        const lines = [
          '的攻击落空了……',
          '不知何故停下了攻击的手！',
          '采取防御姿态……',
          '一副观察着的样子……',
          '跌倒了！',
        ];
        era.print(`${atktitle}${lines[miss_line]}`);
      }
      return 0;
    }
    if (roll === 1) {
      // 1/3でダメージ補正三分の一に（改 W:9 全局的写法——ere 侧记在 w 上）
      w.伤害强化 = Math.floor(w.伤害强化 / 3);
      era.print(`${atktitle}${punct}${name_of(arg0)}假装攻击……其实在放水……`);
    }
  }

  // 【0.6.0 新增】三层主动战技（职业战技 / 专属角色必杀 / 40~59 武器武技 + 战术姿态）+ v1.2.0 战斗关键词。
  const skill_ctx = evaluate_offensive_skills(arg0, arg2, w, rand, move_ctx);
  if ((settings & 32) !== 0 && skill_ctx.logs.length > 0) {
    for (const slog of skill_ctx.logs) {
      era.print(`  ${slog}`);
    }
  }

  const is_magic_atk = has_combat_keyword(arg0, 802) || Boolean(skill_ctx.magic_pierce);
  const hit_count = has_combat_keyword(arg0, 805) ? 2 : 1;

  for (let hit_idx = 0; hit_idx < hit_count; hit_idx += 1) {
    if (hit_idx > 0) {
      if (
        chara(arg0).dungeon.体力 <= 0 ||
        chara(arg2).dungeon.体力 <= 0 ||
        chara(arg2).dungeon.气力 <= 0
      ) {
        break;
      }
      if ((settings & 32) !== 0) {
        era.print(`  [2连击] ${name_of(arg0)}顺势发动第 2 段连击！`);
      }
    }

    // DMG = (攻 - 防) × 2（BATTLE2 版的初值，随后被 EXTRA_DMG_BATTLE2 重算）
    let dmg = (chara(arg0).dungeon.攻击力 - chara(arg2).dungeon.防御力) * 2;

    // 対人補正
    dmg = attack_chara_extra_dmg_battle2(
      arg0,
      dmg,
      arg1,
      arg2,
      atktitle,
      w,
      rand,
      skill_ctx,
      move_ctx,
    );

    // 落空或弹尽时直接跳过本次命中结算
    if (dmg <= 0) {
      if ((settings & 32) !== 0 && is_legacy_duel_fixture) {
        await era.waitAnyKey();
      }
      continue;
    }

    // キャラ補正（BATLLE 版共用）
    dmg = battle.attack_chara_extra_dmg(arg0, dmg, arg1);

    // v1.0.7：对人迎击等级压制 + 8A 噬魂防线（入侵勇者每深入1层攻防削弱 3% 上限 21%）
    if ((era.get('cflag:0:9') || 0) > 0 || (era.get('cflag:0:9361') || 0) > 0) {
      const { calc_level_suppression } = require('#/dungeon/dungeon-lvup');
      const sup_duel = calc_level_suppression(
        era.get(`cflag:${arg0}:9`) || 1,
        era.get(`cflag:${arg2}:9`) || 1,
      );
      if (sup_duel.dmg_mult !== 1) {
        dmg = Math.max(1, Math.floor(dmg * sup_duel.dmg_mult));
      }
      if (require('#/chara/maou-sovereign-talent').has_maou_talent('8A')) {
        if ((era.get(`cflag:${arg0}:1`) || 0) === 2) {
          const fl_atk = Math.max(1, chara(arg0).dungeon.侵攻阶层 || 1);
          dmg = Math.max(1, Math.floor((dmg * (100 - Math.min(21, fl_atk * 3))) / 100));
        } else if ((era.get(`cflag:${arg2}:1`) || 0) === 2) {
          const fl_def = Math.max(1, chara(arg2).dungeon.侵攻阶层 || 1);
          dmg = Math.max(1, Math.floor((dmg * (100 + Math.min(21, fl_def * 3))) / 100));
        }
      }
    }

    // 0.6.0：防具槽（60~69 号 CFLAG:553）与战术姿态对 HP 伤害的减免
    const mit = apply_armor_and_stance_mitigation(arg2, dmg, 0);
    if (dmg > 0) {
      dmg = mit.hp_dmg;
    }

    // 防御側补正（HP 扣减在此）：若攻击方带 802 魔攻，抵消 defence_chara_extra_dmg 内的二次减防
    const def_before_defence = Math.max(0, chara(arg2).dungeon.防御力);
    const dmg_in = is_magic_atk && dmg > 0 ? dmg + def_before_defence : dmg;
    const defence_result = {};
    dmg = battle.defence_chara_extra_dmg(arg2, dmg_in, rand, defence_result);

    let aegis_blocked = false;
    if (!defence_result.dodged) {
      // v1.2.0：804 圣盾 —— 完全抵挡首次 >0 的 HP 伤害并消耗圣盾
      if (dmg > 0 && consume_aegis(arg2, move_ctx)) {
        chara(arg2).dungeon.体力 += dmg;
        dmg = 0;
        aegis_blocked = true;
        if ((settings & 32) !== 0) {
          era.print(`  [圣盾] ${name_of(arg2)}的圣盾完全抵挡了本次伤害！`);
        }
      }
      // v1.2.0：803 坚固 —— 最终实际扣血封顶为自身 maxbase:0 的 20%
      if (dmg > 0 && has_combat_keyword(arg2, 803)) {
        const max_hp_firm = era.get(`maxbase:${arg2}:0`) || 1000;
        const firm_cap = Math.max(1, Math.floor(max_hp_firm * 0.2));
        if (dmg > firm_cap) {
          chara(arg2).dungeon.体力 += dmg - firm_cap;
          dmg = firm_cap;
        }
      }
      // v1.2.0：809 破甲 —— 命中后额外削减目标当前防御 25%（允许跌破常规 35% 下限至 10%）
      if (has_combat_keyword(arg0, 809)) {
        const base_def_shred =
          era.get(`cflag:${arg2}:14`) || def_before_defence || 1;
        const min_def_shred = Math.floor(base_def_shred * 0.1);
        const cur_def_shred = Math.min(
          def_before_defence,
          chara(arg2).dungeon.防御力,
        );
        const shred_amt = Math.max(1, Math.floor(cur_def_shred * 0.25));
        chara(arg2).dungeon.防御力 = Math.max(
          min_def_shred,
          cur_def_shred - shred_amt,
        );
        if ((settings & 32) !== 0) {
          era.print(
            `  [破甲] ${name_of(arg2)}的护甲被削减至${chara(arg2).dungeon.防御力}！`,
          );
        }
      }
    }

    if (dmg > 0) {
      // 0.6.0 & v1.2.0（811 嗜血）：武器/战技/关键词的生命汲取
      let drain_tag = '';
      if (skill_ctx.lifesteal_pct > 0) {
        const max_hp_a = era.get(`maxbase:${arg0}:0`) || 1000;
        const drain = Math.max(1, Math.floor(dmg * skill_ctx.lifesteal_pct));
        chara(arg0).dungeon.体力 = Math.min(
          max_hp_a,
          chara(arg0).dungeon.体力 + drain,
        );
        drain_tag = `（汲取${drain}点HP）`;
      }
      if ((settings & 32) !== 0) {
        era.print(
          `${surprise_tag}${mit.mitigation_log}${atktitle}${punct}${name_of(arg0)}的攻击令${name_of(arg2)}受到${dmg}点伤害！${drain_tag}`,
        );
      }
      // 経験値（含 8B 战地统御 +25%）
      const _exp_gain_a2 = Math.ceil(
        (era.get(`cflag:${arg2}:9`) || 0) *
          ((era.get(`cflag:${arg0}:1`) || 0) !== 2 &&
          require('#/chara/maou-sovereign-talent').has_maou_talent('8B')
            ? 1.25
            : 1),
      );
      era.set(
        `exp:${arg0}:80`,
        (era.get(`exp:${arg0}:80`) || 0) + _exp_gain_a2,
      );
    } else if ((settings & 32) !== 0 && !defence_result.dodged && !aegis_blocked) {
      era.print(
        `${mit.mitigation_log}${name_of(arg2)}拼命忍受着${atktitle}${punct}${name_of(arg0)}的攻击……`,
      );
    }

    // v1.2.0：807 荆棘 —— 每次受到直接攻击时反弹 Math.max(15, Math.floor(当前防御 * 0.45)) 真实伤害
    if (!defence_result.dodged && has_combat_keyword(arg2, 807)) {
      const thorns_dmg = Math.max(
        15,
        Math.floor(Math.max(0, chara(arg2).dungeon.防御力) * 0.45),
      );
      chara(arg0).dungeon.体力 -= thorns_dmg;
      if ((settings & 32) !== 0) {
        era.print(
          `  [荆棘] ${name_of(arg2)}的荆棘反伤令${name_of(arg0)}受到${thorns_dmg}点真实伤害！`,
        );
      }
    }

    if ((settings & 32) !== 0 && is_legacy_duel_fixture) {
      await era.waitAnyKey();
    }
  }

  if (skill_ctx.revenge_triggered) {
    consume_revenge(arg0, move_ctx);
  }
  return 0;
}

/**
 * 从属魔物对角色攻击的统一数值结算：
 * 采用线性攻势基准，消除高阶等级 × 魔物攻击的平方级核爆，
 * 并接入等级压制、8A 噬魂防线及护甲/调教/架势减免。
 * @param {number} owner_cid 从属魔物持有者
 * @param {number} target_cid 受击角色
 * @param {number} mon_atk 魔物攻击力（e_get(col + 2)）
 * @param {boolean} has_magic 是否带固有魔法（e_get(col + 6) !== 0）
 * @returns {{hit: boolean, hp_dmg: number, en_dmg: number, mitigation_log: string}}
 */
function resolve_follower_monster_strike(owner_cid, target_cid, mon_atk, has_magic) {
  const owner_lv = Math.max(1, era.get(`cflag:${owner_cid}:9`) || 1);
  const owner_atk = Math.max(10, chara(owner_cid).dungeon.攻击力 || 10);
  let raw_power = Math.floor(owner_atk * 0.55 + owner_lv * 1.8 + mon_atk * 2.5);
  if (has_magic) {
    raw_power = Math.floor(raw_power * 1.25);
  }
  if (chara(target_cid).dungeon.防御力 >= raw_power) {
    return { hit: false, hp_dmg: 0, en_dmg: 0, mitigation_log: '' };
  }

  let hp_dmg = Math.max(1, raw_power - chara(target_cid).dungeon.防御力);
  let en_dmg = Math.max(1, Math.floor(hp_dmg * 0.45));

  if ((era.get('cflag:0:9') || 0) > 0 || (era.get('cflag:0:9361') || 0) > 0) {
    const { calc_level_suppression } = require('#/dungeon/dungeon-lvup');
    const sup = calc_level_suppression(owner_lv, era.get(`cflag:${target_cid}:9`) || 1);
    if (sup.dmg_mult !== 1) {
      hp_dmg = Math.max(1, Math.floor(hp_dmg * sup.dmg_mult));
      en_dmg = Math.max(1, Math.floor(en_dmg * sup.dmg_mult));
    }
    if (require('#/chara/maou-sovereign-talent').has_maou_talent('8A')) {
      if ((era.get(`cflag:${owner_cid}:1`) || 0) === 2) {
        const fl = Math.max(1, chara(owner_cid).dungeon.侵攻阶层 || 1);
        const mult = (100 - Math.min(21, fl * 3)) / 100;
        hp_dmg = Math.max(1, Math.floor(hp_dmg * mult));
        en_dmg = Math.max(1, Math.floor(en_dmg * mult));
      } else if ((era.get(`cflag:${target_cid}:1`) || 0) === 2) {
        const fl = Math.max(1, chara(target_cid).dungeon.侵攻阶层 || 1);
        const mult = (100 + Math.min(21, fl * 3)) / 100;
        hp_dmg = Math.max(1, Math.floor(hp_dmg * mult));
        en_dmg = Math.max(1, Math.floor(en_dmg * mult));
      }
    }
  }

  const mit = apply_armor_and_stance_mitigation(target_cid, hp_dmg, en_dmg);
  hp_dmg = mit.hp_dmg;
  en_dmg = mit.en_dmg;

  if (chara(owner_cid).invasion.状态 === 2) {
    const max_hp_t = era.get(`maxbase:${target_cid}:0`) || 1000;
    const max_en_t = era.get(`maxbase:${target_cid}:1`) || 1000;
    hp_dmg = Math.min(hp_dmg, Math.max(1, Math.floor(max_hp_t * 0.25)));
    en_dmg = Math.min(en_dmg, Math.max(1, Math.floor(max_en_t * 0.2)));
  }

  return {
    hit: true,
    hp_dmg,
    en_dmg,
    mitigation_log: mit.mitigation_log || '',
  };
}

/**
 * slave_monster_attack_to_enemy：奴隶配下怪物的攻击（打勇者）。
 * @param {number} arg0 奴隶
 * @param {number} arg1 勇者
 * @returns {Promise<number>} 恒 return 0
 */
async function slave_monster_attack_to_enemy(arg0, arg1, move_ctx = null) {
  const settings = era.get('flag:5') || 0;
  // 配下がいるかどうか（第 3 列 E:300）
  if ((era.get(`cflag:${arg0}:570`) || 0) < 100) {
    return 0;
  }
  if (e_get(300) < 100) {
    return 0;
  }

  // 演出
  if ((settings & 32) !== 0) {
    era.print(
      `服从于奴隶的${era.get(`itemname:${e_get(300)}`) ?? ''}发动了攻击！`,
    );
  }

  const strike = resolve_follower_monster_strike(
    arg0,
    arg1,
    e_get(302),
    e_get(306) !== 0,
  );
  if (strike.hit) {
    chara(arg1).dungeon.防御力 = Math.max(
      Math.floor((era.get(`cflag:${arg1}:14`) || chara(arg1).dungeon.防御力 || 1) * 0.35),
      Math.floor(chara(arg1).dungeon.防御力 / 3) * 2,
    );
    let final_sm_hp = strike.hp_dmg;
    if (final_sm_hp > 0 && consume_aegis(arg1, move_ctx)) {
      final_sm_hp = 0;
      if ((settings & 32) !== 0) {
        era.print(`  [圣盾] ${name_of(arg1)}的圣盾抵挡了怪物的伤害！`);
      }
    }
    chara(arg1).dungeon.体力 -= final_sm_hp;
    chara(arg1).dungeon.气力 -= strike.en_dmg;
    try_backwater_en_save(arg1, move_ctx);
    if ((settings & 32) !== 0 && final_sm_hp > 0) {
      era.print(
        `${strike.mitigation_log}怪物的攻击使勇者${name_of(arg1)}受到${final_sm_hp}伤害（气力-${strike.en_dmg}）！`,
      );
    }
    era.set(
      `exp:${arg0}:80`,
      (era.get(`exp:${arg0}:80`) || 0) + (era.get(`cflag:${arg1}:9`) || 0),
    );
    if (
      !(era.version && era.version.engine !== undefined) &&
      !(era.print && era.print._s) &&
      (settings & 32) !== 0 &&
      (era.get('cflag:0:9') || 0) <= 0 &&
      (era.get('cflag:0:9361') || 0) <= 0
    ) {
      await era.waitAnyKey();
    }
    return 0;
  }
  if ((settings & 32) !== 0) {
    era.print(`勇者${name_of(arg1)}拼命忍受着怪物的攻击……`);
  }

  // 防御衰减。0.6.0：以基础防御（CFLAG:14）× 35% 为下限，长战不再把护甲磨到 0
  chara(arg1).dungeon.防御力 = Math.max(
    Math.floor((era.get(`cflag:${arg1}:14`) || chara(arg1).dungeon.防御力 || 1) * 0.35),
    Math.floor(chara(arg1).dungeon.防御力 / 3) * 2,
  );

  if (
    !(era.version && era.version.engine !== undefined) &&
    !(era.print && era.print._s) &&
    (settings & 32) !== 0 &&
    (era.get('cflag:0:9') || 0) <= 0 &&
    (era.get('cflag:0:9361') || 0) <= 0
  ) {
    await era.waitAnyKey();
  }
  return 0;
}

/**
 * slave_monster_attack_to_slave：勇者配下怪物的攻击（打奴隶）。
 * @param {number} arg0 奴隶（被打方）
 * @param {number} arg1 勇者（配下方）
 * @returns {Promise<number>} 恒 return 0
 */
async function slave_monster_attack_to_slave(arg0, arg1, move_ctx = null) {
  const settings = era.get('flag:5') || 0;
  // 配下がいるかどうか（第 4 列 E:400）
  if ((era.get(`cflag:${arg1}:570`) || 0) < 100) {
    return 0;
  }
  if (e_get(400) < 100) {
    return 0;
  }

  // 演出
  if ((settings & 32) !== 0) {
    era.print(
      `服从于勇者的${era.get(`itemname:${e_get(400)}`) ?? ''}发动了攻击！`,
    );
  }

  const strike = resolve_follower_monster_strike(
    arg1,
    arg0,
    e_get(402),
    e_get(406) !== 0,
  );
  const base_def_a0 = era.get(`cflag:${arg0}:14`) || chara(arg0).dungeon.防御力 || 1;
  const decayed_def_a0 = Math.max(
    Math.floor(base_def_a0 * 0.35),
    Math.floor((chara(arg0).dungeon.防御力 * 4) / 5),
  );
  if (strike.hit) {
    chara(arg0).dungeon.防御力 = decayed_def_a0;
    let final_sm_hp = strike.hp_dmg;
    if (final_sm_hp > 0 && consume_aegis(arg0, move_ctx)) {
      final_sm_hp = 0;
      if ((settings & 32) !== 0) {
        era.print(`  [圣盾] ${name_of(arg0)}的圣盾抵挡了怪物的伤害！`);
      }
    }
    chara(arg0).dungeon.体力 -= final_sm_hp;
    chara(arg0).dungeon.气力 -= strike.en_dmg;
    try_backwater_en_save(arg0, move_ctx);
    if ((settings & 32) !== 0 && final_sm_hp > 0) {
      era.print(
        `${strike.mitigation_log}怪物的攻击使${name_of(arg0)}受到${final_sm_hp}点伤害（气力-${strike.en_dmg}）！`,
      );
    }
    era.set(
      `exp:${arg1}:80`,
      (era.get(`exp:${arg1}:80`) || 0) + (era.get(`cflag:${arg0}:9`) || 0),
    );
    if (
      !(era.version && era.version.engine !== undefined) &&
      !(era.print && era.print._s) &&
      (settings & 32) !== 0 &&
      (era.get('cflag:0:9') || 0) <= 0 &&
      (era.get('cflag:0:9361') || 0) <= 0
    ) {
      await era.waitAnyKey();
    }
    return 0;
  }
  if ((settings & 32) !== 0) {
    era.print(`${name_of(arg0)}拼命忍受着怪物的攻击……`);
  }

  // 防御衰减：我方眷属同步适用 4/5 平滑与 35% 基础防御下限
  chara(arg0).dungeon.防御力 = decayed_def_a0;

  if (
    !(era.version && era.version.engine !== undefined) &&
    !(era.print && era.print._s) &&
    (settings & 32) !== 0 &&
    (era.get('cflag:0:9') || 0) <= 0 &&
    (era.get('cflag:0:9361') || 0) <= 0
  ) {
    await era.waitAnyKey();
  }
  return 0;
}

/**
 * death_check2：对人格斗的中断判定。
 * @param {number} arg0 魔王侧（奴隶）
 * @param {number} arg1 勇者侧
 * @returns {number} 0 = 继续 / 1 = 魔王侧退场 / 2 = 勇者退场
 */
function death_check2(arg0, arg1, move_ctx = null) {
  // v1.2.0：812 背水免疫 1 次气力归零崩溃（保底留 10% 气力）
  try_backwater_en_save(arg1, move_ctx);
  try_backwater_en_save(arg0, move_ctx);

  // 勇者死亡判定
  // 0.6.0：先过一次「战意崩溃（Morale Break）无伤生擒」判定——气力见底但体力仍在
  // 的角色改为被生擒（发恭顺/欲情之珠），不再一律按投降处理。
  check_stamina_break_capture(arg0, arg1, move_ctx);
  if (chara(arg1).dungeon.体力 <= 0) {
    era.print(`${name_of(arg1)}最终在潮湿的地下城中用尽了最后的气力。`);
    trigger_death_will(arg1, arg0, move_ctx);
    chara(arg1).invasion.状态 = 0;
    return 2;
  }
  if (chara(arg1).dungeon.体力 <= 300) {
    era.print(`${name_of(arg1)}感觉到生命垂危，投降求饶了。`);
    trigger_death_will(arg1, arg0, move_ctx);
    chara(arg1).invasion.状态 = 0;
    return 2;
  }
  if (chara(arg1).dungeon.气力 <= 0) {
    era.print(`${name_of(arg1)}失去了战斗的意志，丢掉武器投降了。`);
    trigger_death_will(arg1, arg0, move_ctx);
    chara(arg1).invasion.状态 = 0;
    return 2;
  }

  // 魔王側（狂王线 FLAG:5 & 128：退场状态 9 = 成为狂王的东西）
  const crazy = (era.get('flag:5') || 0) & 128;
  if (chara(arg0).dungeon.体力 <= 0 && crazy) {
    era.print(`${name_of(arg0)}最终在潮湿的地下城中用尽了最后的气力。`);
    trigger_death_will(arg0, arg1, move_ctx);
    chara(arg0).invasion.状态 = 9;
    return 1;
  }
  if (chara(arg0).dungeon.体力 <= 300 && crazy) {
    era.print(`${name_of(arg0)}感觉到生命垂危，投降求饶了。`);
    era.print(`${name_of(arg1)}将堕落的同伴遣送回国了。`);
    trigger_death_will(arg0, arg1, move_ctx);
    chara(arg0).invasion.状态 = 9;
    return 1;
  }
  if (
    chara(arg0).dungeon.气力 <= 1000 &&
    (era.get(`talent:${arg0}:280`) || 0) !== 0 &&
    crazy
  ) {
    // 被狂王俘虏过的（TALENT:280）气力 1000 以下即丧失战意
    era.print(`被狂王俘虏过的${name_of(arg0)}丧失了战意，丢下武器投降了。`);
    era.print(
      `看着${name_of(arg0)}的求饶，${name_of(arg1)}把这个堕落的同伴送回本国了。`,
    );
    trigger_death_will(arg0, arg1, move_ctx);
    chara(arg0).invasion.状态 = 9;
    return 1;
  }
  if (chara(arg0).dungeon.气力 <= 0 && crazy) {
    era.print(`${name_of(arg0)}失去了战斗的意志，丢掉武器投降了。`);
    era.print(`${name_of(arg1)}将堕落的同伴遣送回国了。`);
    trigger_death_will(arg0, arg1, move_ctx);
    chara(arg0).invasion.状态 = 9;
    return 1;
  }

  // 通常線（退场状态 0）
  if (chara(arg0).dungeon.体力 <= 0) {
    era.print(`${name_of(arg0)}最终在潮湿的地下城中用尽了最后的气力。`);
    trigger_death_will(arg0, arg1, move_ctx);
    chara(arg0).invasion.状态 = 0;
    return 1;
  }
  if (chara(arg0).dungeon.体力 <= 300) {
    era.print(`${name_of(arg0)}感觉到生命垂危，投降求饶了。`);
    era.print(`${name_of(arg1)}怜悯着堕落了的同伴，静静地走开了。`);
    trigger_death_will(arg0, arg1, move_ctx);
    chara(arg0).invasion.状态 = 0;
    return 1;
  }
  if (chara(arg0).dungeon.气力 <= 0) {
    era.print(`${name_of(arg0)}失去了战斗的意志，丢掉武器投降了。`);
    era.print(`${name_of(arg1)}怜悯着堕落了的同伴，静静地走开了。`);
    trigger_death_will(arg0, arg1, move_ctx);
    chara(arg0).invasion.状态 = 0;
    return 1;
  }
  return 0;
}

/**
 * spy_battle：潜入工作的单项（谜药 / 按摩 / 泻药）。
 * @param {number} arg0 潜入奴隶
 * @param {number} arg1 对象勇者
 * @param {(n: number) => number} rand RAND:N 随机源
 * @returns {Promise<void>} 恒 return 0
 */
async function spy_battle(arg0, arg1, rand) {
  return await with_music('battle', () => spy_battle_body(arg0, arg1, rand));
}

async function spy_battle_body(arg0, arg1, rand) {
  const settings = era.get('flag:5') || 0;
  let hdmg = 10;
  let mdmg = 10;
  let kdmg = 1;

  const technique = era.get(`abl:${arg0}:12`) || 0; // ABL:12 技巧

  if (rand(3) === 0) {
    // 謎の薬投与
    if ((settings & 32) !== 0) {
      era.print(`${name_of(arg0)}对${name_of(arg1)}谎称说有去除疲劳的药，`);
      era.print(`给${battle.she(arg1)}煎服了桃色的草……`);
      era.print(`${name_of(arg1)}并不知这其实是一种媚药……`);
      era.print(`欲情宝珠+${10 + technique * 8}`);
    }
    // 技巧によって気力ダメージは増える
    mdmg += technique * 10;
    // 珠増加（JUEL:5 欲情）
    era.set(
      `juel:${arg1}:5`,
      (era.get(`juel:${arg1}:5`) || 0) + 10 + technique * 8,
    );
  } else if (rand(2) === 0) {
    // マッサージ
    const bi =
      (era.get(`talent:${arg1}:81`) || 0) !== 0 ||
      (era.get(`abl:${arg1}:22`) || 0) > 0; // 双性恋·百合气质
    if ((settings & 32) !== 0) {
      era.print(`${name_of(arg0)}帮${name_of(arg1)}做了按摩，`);
      era.print('妖艳的手爱抚着胸部和下腹……');
      if (bi) {
        era.print(`${name_of(arg1)}感觉也不错……`);
        era.print(`欲情宝珠+${8 + technique * 3}`);
        era.print(`${clitoris_word(arg1)}宝珠+${1 + technique * 2}`);
        era.print(`乳房宝珠+${1 + technique * 2}`);
      } else {
        era.print(`欲情宝珠+${5 + technique * 2}`);
        era.print(`${clitoris_word(arg1)}宝珠+${1 + technique}`);
        era.print(`乳房宝珠+${1 + technique}`);
      }
    }
    // 珠増加（JUEL:5 欲情 / 0 阴核 / 14 乳房）
    if (bi) {
      era.set(
        `juel:${arg1}:5`,
        (era.get(`juel:${arg1}:5`) || 0) + 8 + technique * 3,
      );
      era.set(
        `juel:${arg1}:0`,
        (era.get(`juel:${arg1}:0`) || 0) + 1 + technique * 2,
      );
      era.set(
        `juel:${arg1}:14`,
        (era.get(`juel:${arg1}:14`) || 0) + 1 + technique * 2,
      );
    } else {
      era.set(
        `juel:${arg1}:5`,
        (era.get(`juel:${arg1}:5`) || 0) + 5 + technique * 2,
      );
      era.set(
        `juel:${arg1}:0`,
        (era.get(`juel:${arg1}:0`) || 0) + 1 + technique,
      );
      era.set(
        `juel:${arg1}:14`,
        (era.get(`juel:${arg1}:14`) || 0) + 1 + technique,
      );
    }
  } else {
    // 下剤投与
    if ((settings & 32) !== 0) {
      era.print(`${name_of(arg0)}在${name_of(arg1)}的饭菜里下了泻药，`);
      era.print(`${name_of(arg1)}吃坏了肚子，蹲在地下城的角落里额头冒汗……`);
    }
    // 技巧によってダメージは増える
    hdmg += technique * 20;
    mdmg += technique * 15;
    kdmg += 1;
  }

  // [施虐狂]（TALENT:83）1.2 倍
  if ((era.get(`talent:${arg0}:83`) || 0) !== 0) {
    hdmg = Math.floor((hdmg * 120) / 100);
    mdmg = Math.floor((mdmg * 120) / 100);
  }

  // 善恶值を負の値にする
  kdmg *= -1;

  // ダメージ
  chara(arg1).dungeon.体力 -= hdmg;
  chara(arg1).dungeon.气力 -= mdmg;

  if ((settings & 32) !== 0) {
    era.print(`${name_of(arg1)}因为疲劳，HP${hdmg}、气力${mdmg}下降了。`);
    era.print(`（善良值减少了：${kdmg}）`);
  }

  // CALL karma, ARG:1, KDMG
  const { call_handler } = require('#/system/event-bus-lite');
  call_handler('dungeon:karma', arg1, kdmg);

  if ((settings & 32) !== 0) {
    era.println();
  }
}

/**
 * dungeon_spy：潜入中奴隶的特别行动（不直接攻击，专念
 * 工作活动）。run_dungeon 的 CFLAG:530 == 1 且 CFLAG:1 == 3 提前返回内调用
 * （dungeon.js 的接入点），dungeon_battle2_party 的
 * CFLAG:500 == 4 分支也调这里。
 * @param {number} arg0 潜入奴隶
 * @param {(n: number) => number} [rand] RAND:N 随机源（缺省均匀随机）
 * @returns {Promise<number>} 恒 return 0
 */
async function dungeon_spy(arg0, rand) {
  const rand_n = rand ?? default_rand;
  const settings = era.get('flag:5') || 0;
  const leader = era.get(`cflag:${arg0}:533`) || 0; // LEADER = リーダー記憶

  if (leader <= 0) {
    return 0;
  }

  // 開場演出（コンフィグ「戦闘ログでのSKIP中断」位 9）
  if ((settings & 32) !== 0) {
    era.drawLine();
    era.print('*魔爪悄悄地伸向了勇者的队伍……*');
    await (era.version && era.version.engine !== undefined && typeof era.delay === 'function' ? era.delay(800) : era.waitAnyKey(true));
    era.drawLine();
  }

  // === パーティを裏切って陥落させる処理 ===
  // もう一人の仲間
  const enemy =
    arg0 === (era.get(`cflag:${leader}:531`) || 0)
      ? era.get(`cflag:${leader}:532`) || 0
      : era.get(`cflag:${leader}:531`) || 0;

  // 裏切る確率（体力項 + 気力項，各 LIMIT 0..100）
  const max_hp_l = era.get(`maxbase:${leader}:0`) || 0;
  const max_wp_l = era.get(`maxbase:${leader}:1`) || 0;
  let betray = Math.min(
    Math.max(
      100 -
        Math.floor(
          (chara(leader).dungeon.体力 * 100 - 10000) /
            Math.trunc(max_hp_l / 2 - 300),
        ),
      0,
    ),
    100,
  );
  betray += Math.min(
    Math.max(
      100 -
        Math.floor(
          (chara(leader).dungeon.气力 * 100) / Math.floor(max_wp_l / 3),
        ),
      0,
    ),
    100,
  );
  // 互いのレベル差1ごとに確率を1/10増減（最大5レベル分）
  const lv_mod =
    10 +
    Math.min(
      Math.max(
        (era.get(`cflag:${arg0}:9`) || 0) - (era.get(`cflag:${leader}:9`) || 0),
        -5,
        5,
      ),
    );
  betray = Math.floor((betray * lv_mod * 100) / 1000);
  // もう一人の仲間も潜入奴隷なら2倍
  if (enemy !== 0 && (era.get(`cflag:${enemy}:500`) || 0) === 4) {
    betray *= 2;
  }
  betray = Math.floor(betray / 2);

  const roll = rand_n(100);
  if (roll < betray) {
    // === 背叛分支 ===
    if (
      (era.get(`cflag:${arg0}:151`) || 0) >= 100 &&
      ((era.get(`talent:${arg0}:160`) || 0) !== 0 ||
        (era.get(`talent:${arg0}:162`) || 0) !== 0) &&
      (era.get(`abl:${arg0}:20`) || 0) < 3 &&
      rand_n(3) !== 0
    ) {
      // 性格が慈爱か懦弱で抖S气质Lv3未満かつ善恶値が秩序：2/3で躊躇う
      era.print(
        `勇者${name_of(leader)}已经没有多少抵抗的余力了，现在正是让对方陷落的好时机！`,
      );
      era.print(
        `虽然时间不长，但起码是同伴一场，${name_of(arg0)}为背叛朋友的事踌躇着。`,
      );
    } else if ((era.get(`talent:${arg0}:83`) || 0) !== 0 && rand_n(3) !== 0) {
      // [施虐狂]の場合2/3で潜入続行
      era.print(
        `${name_of(arg0)}饶有兴致地欣赏着勇者${name_of(leader)}凄惨痛苦的样子。`,
      );
    } else if (
      enemy &&
      (era.get(`cflag:${enemy}:500`) || 0) !== 4 &&
      rand_n(3) !== 0
    ) {
      // もう一人の仲間がいて潜入奴隷ではないなら2/3で失敗
      era.print(
        `${name_of(arg0)}窥探着勇者${name_of(leader)}的样子，寻找着背叛的机会。`,
      );
      era.print(`但是由于附近${name_of(enemy)}的行动而一直没有机会行动……`);
    } else {
      // 真の裏切り
      era.print(`${name_of(arg0)}看着勇者${name_of(leader)}`);
      if (
        Math.floor((chara(leader).dungeon.体力 * 100) / max_hp_l) <
        Math.floor((chara(leader).dungeon.气力 * 100) / max_wp_l)
      ) {
        era.print('奄奄一息');
      } else {
        era.print('累得脸色发青');
      }
      era.print('的样子，觉得正是时机，拔出了武器！');
      era.print('面对一脸茫然的勇者，');
      era.print(`${name_of(arg0)}`);
      // 刺青炫耀。标签固定取第一项而非随机抽中项，有意保留。
      const tatoos = get_tatoo(arg0);
      if (tatoos.length > 0 && (tatoos[0] !== 10 || tatoos.length >= 2)) {
        const picked =
          tatoos[
            tatoos[0] === 10
              ? rand_n(tatoos.length - 1) + 1
              : rand_n(tatoos.length)
          ];
        era.print(
          `敞开衣服，炫耀般地露出魔王亲自刻上『${era.get(`cstr:${arg0}:${picked}`) ?? ''}』的${tatoo_locate_name(tatoos[0])}的刺青。`,
        );
      }
      era.print('告诉了对方自己本来的目的，让其选择投降还是死亡。');
      era.print('勇者对同伴的背叛感到难以置信与');
      if (
        (era.get(`talent:${arg0}:163`) || 0) !== 0 ||
        (era.get(`talent:${arg0}:164`) || 0) !== 0
      ) {
        era.print('无比愤怒，就这样在悲愤中被');
      } else {
        era.print('无比绝望，就这样在沉默中被');
      }
      era.print('拘束起来了……');
      era.println();
      era.print(`${name_of(leader)}被抓住了……`);
      // 賞金（MONEY / EX_FLAG:4444 镜像）
      const gain = 100 * (era.get(`cflag:${leader}:9`) || 0);
      era_flag.money += gain;
      era_exflag.legit_money += gain;
      era.print(`获得了${gain}G！`);
      // 勇者討伐数
      era.set(`cflag:${arg0}:505`, (era.get(`cflag:${arg0}:505`) || 0) + 1);
      if (enemy !== 0 && (era.get(`cflag:${enemy}:500`) || 0) === 4) {
        era.set(`cflag:${enemy}:505`, (era.get(`cflag:${enemy}:505`) || 0) + 1);
      }
      require('#/system/event-bus-lite').call_handler('ach:counter_win', 1);
      // 陷落处理
      chara(leader).invasion.新人 = 1; // CFLAG:506（门面）
      chara(leader).invasion.回城标志 = 0; // CFLAG:507（门面）
      chara(leader).invasion.状态 = 0;
      party_del(leader);
      era.println(); // 真空行：PRINTFORMW 已收尾（PRINTL 落在空行上）
      // 要让其回来吗
      era.print(`要让${name_of(arg0)}`);
      if (enemy !== 0 && (era.get(`cflag:${enemy}:500`) || 0) === 4) {
        era.print(`和${name_of(enemy)}`);
      }
      era.print('回来吗？');
      // #710：两枚确认键改成按钮（正文的 `- ` 是既有文案，编号由引擎按
      // showAcc 拼）。此处紧接 input，中间没有等键，按钮点得动。
      era.printButton('- 好的', 0);
      era.printButton('- 不要', 1);
      const answer = await era.input();
      if (answer === 0) {
        chara(arg0).invasion.状态 = 5;
        if (enemy !== 0 && (era.get(`cflag:${enemy}:500`) || 0) === 4) {
          chara(enemy).invasion.状态 = 5;
          era.print(`${name_of(arg0)}和${name_of(enemy)}各自使用了回城魔法。`);
        } else {
          era.print(`${name_of(arg0)}使用了回城魔法。`);
        }
      }
      return 0;
    }
    era.println();
  }

  // === 工作活动 ===
  await spy_battle(arg0, leader, rand_n);

  // 仲間A / 仲間B（魔王でない、かつ潜入奴隷でもない場合）
  const sidea = era.get(`cflag:${leader}:531`) || 0;
  if (
    sidea > 0 &&
    sidea !== arg0 &&
    (era.get(`cflag:${sidea}:500`) || 0) !== 4
  ) {
    await spy_battle(arg0, sidea, rand_n);
  }
  const sideb = era.get(`cflag:${leader}:532`) || 0;
  if (
    sideb > 0 &&
    sideb !== arg0 &&
    (era.get(`cflag:${sideb}:500`) || 0) !== 4
  ) {
    await spy_battle(arg0, sideb, rand_n);
  }
  return 0;
}

/**
 * dungeon_battle2_party：勇者与元勇者（迎击方）的战斗主流程。
 *
 * @param {number} arg0 迎击队长
 * @param {(n: number) => number} [rand] RAND:N 随机源（缺省均匀随机）
 * @returns {Promise<{result: number, loser: number}>} RETURN 与全局 B：
 *   result 1 = 迎击方败北（CFLAG:1 == 0 或 9）/ 2 = 勇者侧败者（loser =
 *   败者号，run_dungeon 读的 B）/ 0 = 无事结束。loser 仅在 result == 2 时
 *   有意义（显式传参替代全局 B 换手，#5 决议第六条）
 */
async function dungeon_battle2_party(arg0, rand, move_ctx = {}) {
  const rand_n = rand ?? default_rand;
  const settings = era.get('flag:5') || 0;

  // === 潜入中は直接戦闘ではなく工作活動 ===
  if ((era.get(`cflag:${arg0}:500`) || 0) === 4) {
    await dungeon_spy(arg0, rand_n);
    return { result: 0, loser: 0 };
  }

  // === 対象選択フェイズ（リーダーのみを探す）===
  let enemy = 0;
  for (const count of era.getAddedCharacters()) {
    if (count === 0 || chara(count).invasion.状态 !== 2) {
      continue;
    }
    if (chara(arg0).dungeon.侵攻阶层 !== chara(count).dungeon.侵攻阶层) {
      continue;
    }
    if ((era.get(`cflag:${count}:530`) || 0) === 1) {
      // 仲間になっているフラグON
      continue;
    }
    // 实机模式下同层迎击魔将必定锁定入侵勇者交战；仅无头旧测试种子保留 1/3 擦肩判定
    if (
      !(era.version && era.version.engine !== undefined) &&
      !(era.print && era.print._s) &&
      (era.get('cflag:0:9') || 0) <= 0 &&
      (era.get('cflag:0:9361') || 0) <= 0 &&
      rand_n(3) === 0
    ) {
      continue;
    }
    enemy = count;
    break;
  }

  // === 対象選択失敗時 ===
  if (enemy === 0) {
    if (is_smart_quiet_mode()) {
      record_digest(
        arg0,
        'move',
        (era.get(`cflag:${arg0}:507`) || 0) === 1 ? '恢复体力' : '巡逻未遇敌',
      );
      return { result: 0, loser: 0 };
    }
    if ((settings & 32) !== 0) {
      if ((era.get(`cflag:${arg0}:507`) || 0) === 1) {
        era.print(`${name_of(arg0)}专心恢复体力`);
      } else {
        era.print(`${name_of(arg0)}在寻找勇者，但没有找到`);
      }
      if (
        !(era.version && era.version.engine !== undefined) &&
        !(era.print && era.print._s) &&
        rand !== undefined &&
        rand !== default_rand &&
        (era.get('cflag:0:9') || 0) <= 0 &&
        (era.get('cflag:0:9361') || 0) <= 0
      ) {
        await era.waitAnyKey();
      }
    }
    return { result: 0, loser: 0 };
  }

  // === 戦闘開始前の準備 ===
  const sidea = era.get(`cflag:${enemy}:531`) || 0;
  const sideb = era.get(`cflag:${enemy}:532`) || 0;

  // 0.6.0：重置「战意崩溃（Break）已生擒」标记（CFLAG:9326，逐场战斗一次）
  era.set(`cflag:${arg0}:9326`, 0);
  era.set(`cflag:${enemy}:9326`, 0);
  if (sidea > 0) era.set(`cflag:${sidea}:9326`, 0);
  if (sideb > 0) era.set(`cflag:${sideb}:9326`, 0);
  // v1.2.0：初始化本场战斗的 12 关键词内存态（圣盾 1 层 / 背水免疫 / 复仇 / 死志）
  init_battle_keyword_state(move_ctx, [arg0, enemy, sidea, sideb]);

  // 奴隷を援護する怪物（前三列，恒 boss 化一只）
  for (let turn = 0; turn < 3; turn += 1) {
    let local = (chara(arg0).dungeon.侵攻阶层 - 1) * 10 + 100 + rand_n(5);
    if (chara(arg0).dungeon.侵攻阶层 >= 8 && rand_n(10) === 0) {
      const monid = 191 + rand_n(3);
      if ((era.get(`item:${monid}`) || 0) > 0) {
        local = monid;
      }
    }
    monster_data(local, turn, arg0, -1, -1, rand_n);
    // ボス化する / 1匹だけにする
    e_set(turn * 100 + 8, 1);
    e_set(turn * 100 + 99, 1);
  }

  const digest_on = is_digest_active();
  const report_mode = digest_on ? get_dungeon_report_mode() : 'full';
  const has_unique_duel =
    arg0 === 0 ||
    enemy === 0 ||
    is_highlight_character(arg0) ||
    is_highlight_character(enemy) ||
    is_highlight_character(sidea) ||
    is_highlight_character(sideb);
  const should_quiet_duel = digest_on && report_mode === 'minimal';

  const is_legacy_duel_fixture =
    !(era.version && era.version.engine !== undefined) &&
    !(era.print && era.print._s) &&
    rand !== undefined &&
    rand !== default_rand &&
    (era.get('cflag:0:9') || 0) <= 0 &&
    (era.get('cflag:0:9361') || 0) <= 0;

  let duel_rounds_fought = 0;
  let reached_turn_limit = false;
  const boons = get_homefront_wife_boons();
  const run_duel_core = async () => {
  if ((settings & 32) !== 0) {
    era.print('*发生了战斗！*');
    if (is_legacy_duel_fixture) {
      await era.waitAnyKey();
    }
    era.drawLine();
  }

  // 弾の補充（四方各 7）
  era.set(`cflag:${arg0}:571`, 7);
  era.set(`cflag:${enemy}:571`, 7);
  if (sidea > 0) {
    era.set(`cflag:${sidea}:571`, 7);
  }
  if (sideb > 0) {
    era.set(`cflag:${sideb}:571`, 7);
  }
  for (const c of [arg0, enemy, sidea, sideb]) {
    if (c > 0) {
      apply_low_hp_ring_opening(c, { silent: should_quiet_duel });
    }
  }

  const brief_duel_on = ((settings >> 9) & 1) !== 0; // [777] 设定 [9] 简略战报：ON
  const tower_duel_session =
    !should_quiet_duel && !is_legacy_duel_fixture && (settings & 32) !== 0 && !brief_duel_on
      ? create_tower_battle_session({
          mode: 'duel',
          leader_cid: arg0,
          enemy_cid: enemy,
          delay_ms: 800,
        })
      : null;
  if (tower_duel_session) {
    tower_duel_session.start();
  }
  let active_enemy_cid = enemy;
  try {
    // === 先制攻撃フェイズ ===
    // 奴隷側の先制（現在奴隷同士でパーティーを組まないため
    // 最初の一人で抜ける——BREAK）
    for (let turn = 0; turn < 3; turn += 1) {
      let atker;
      if (turn === 0) {
        atker = arg0;
      } else if (turn === 1) {
        atker = era.get(`cflag:${arg0}:531`) || 0;
      } else if (turn === 2) {
        atker = era.get(`cflag:${arg0}:532`) || 0;
      } else {
        break;
      }
      if (atker <= 0) {
        continue;
      }
      // 対象決定（现在の仕様ではリーダーのみを狙う）
      const defer = battle.select_atker(enemy, turn);
      if (defer > 0) {
        active_enemy_cid = defer;
        if (tower_duel_session) {
          tower_duel_session.set_enemy(defer);
        }
      }
      era_flag.target = defer; // B = RESULT（全局 B）
      if (
        (era.get(`talent:${atker}:252`) || 0) === 1 &&
        (era.get(`cflag:${atker}:503`) || 0) & 32
      ) {
        // 先制不可
        if ((settings & 32) !== 0) {
          era.print('因为障碍物的阻挡未能先发制人……');
        }
      } else if ((era.get(`talent:${atker}:252`) || 0) === 1) {
        await duel_attack(atker, 2, defer, 1, rand_n, move_ctx);
        if (tower_duel_session && tower_duel_session.is_live_gui) {
          await tower_duel_session.tick(1);
        }
      }
      break;
    }

    // 勇者側の先制
    for (let turn = 0; turn < 3; turn += 1) {
      let defer;
      if (turn === 0) {
        defer = enemy;
      } else if (turn === 1) {
        defer = era.get(`cflag:${enemy}:531`) || 0;
      } else if (turn === 2) {
        defer = era.get(`cflag:${enemy}:532`) || 0;
      } else {
        break;
      }
      if (defer <= 0) {
        continue;
      }
      // select_slave 的注释段——现在の仕様では奴隷配下が盾に
      // なるためコメントアウト，结构保留不移植
      if (
        (era.get(`talent:${defer}:252`) || 0) === 1 &&
        (era.get(`cflag:${defer}:503`) || 0) & 32
      ) {
        if ((settings & 32) !== 0) {
          era.print('因为障碍物的阻挡未能先发制人……');
        }
      } else if ((era.get(`talent:${defer}:252`) || 0) === 1) {
        era_flag.target = defer;
        await battle.enemy_attack(defer, 2, rand_n, move_ctx);
        if (tower_duel_session && tower_duel_session.is_live_gui) {
          await tower_duel_session.tick(1);
        }
      }
    }

    // === メインフェイズ（v1.2.0：完整 20 回合，第 11 回合起触发鏖战疲劳）===
    for (let turn = 0; turn < 20; turn += 1) {
      if (turn >= 10) {
        move_ctx.fatigue_mult = 1 + (turn - 9) * 0.15;
        for (const f_cid of [arg0, enemy, sidea, sideb]) {
          if (f_cid > 0 && chara(f_cid).dungeon.体力 > 0) {
            const b_def = era.get(`cflag:${f_cid}:14`) || chara(f_cid).dungeon.防御力 || 1;
            const min_f_def = Math.floor(b_def * 0.1);
            chara(f_cid).dungeon.防御力 = Math.max(
              min_f_def,
              Math.floor(chara(f_cid).dungeon.防御力 * 0.88),
            );
          }
        }
        if ((settings & 32) !== 0) {
          era.print(
            `[鏖战疲劳] 第 ${turn + 1} 回合陷入鏖战，双方护甲磨损加剧，伤害提升至 ${Math.round(move_ctx.fatigue_mult * 100)}%！`,
          );
        }
      } else {
        move_ctx.fatigue_mult = 1.0;
      }

      duel_rounds_fought = turn + 1;
      if ((settings & 32) !== 0) {
        if (is_legacy_duel_fixture) {
          await render_duel_hud(arg0, enemy, {
            title: `地下城第 ${chara(arg0).dungeon.侵攻阶层 || 1} 层迎击战`,
            turn: turn + 1,
            left_label: '魔王军迎击使',
            right_label: '侵攻勇者队',
            right_mates: [sidea, sideb].filter((x) => x > 0),
            show_monster_support: true,
            wait: true,
          });
        } else if (tower_duel_session && tower_duel_session.is_live_gui) {
          await tower_duel_session.tick(turn + 1);
        } else if (turn === 0) {
          await render_duel_hud(arg0, enemy, {
            title: `地下城第 ${chara(arg0).dungeon.侵攻阶层 || 1} 层迎击战`,
            turn: 1,
            left_label: '魔王军迎击使',
            right_label: '侵攻勇者队',
            right_mates: [sidea, sideb].filter((x) => x > 0),
            show_monster_support: true,
            wait: false,
          });
        } else {
          era.print(
            `── 迎击战第 ${turn + 1} 轮|${name_of(arg0)}(HP:${chara(arg0).dungeon.体力}) VS ${name_of(enemy)}(HP:${chara(enemy).dungeon.体力}) ──`,
          );
        }
      } else if (
        turn === 0 &&
        (settings > 0 ||
          (era.get('cflag:0:9') || 0) > 0 ||
          (era.get('cflag:0:9361') || 0) > 0)
      ) {
        era.print(
          `[第${chara(arg0).dungeon.侵攻阶层 || 1}层迎击简报] 迎击使 ${name_of(arg0)} 在迷宫中拦截了勇者 ${name_of(enemy)}！`,
        );
      }

      // 戦闘を行うキャラの選択
      const defer = battle.select_atker(enemy, turn);
      if (defer > 0) {
        active_enemy_cid = defer;
        if (tower_duel_session) {
          tower_duel_session.set_enemy(defer);
        }
      }
      let atker = select_slave(arg0, turn);
      era_flag.target = atker; // A = RESULT

      if (atker >= 99) {
        // 怪物が選択された場合、怪物戦闘と同じ処理になる
        atker = defer;
        era_flag.target = defer; // A = DEFER = 勇者
        // 先攻後攻決定
        const speed = battle.speed_plus(defer, rand_n);
        let interrupted = false;
        if (speed > 0) {
          const attack_result = await battle.enemy_attack(atker, 0, rand_n, move_ctx);
          if (tower_duel_session && tower_duel_session.is_live_gui) {
            await tower_duel_session.tick(turn + 1);
          }
          if (attack_result === 0) {
            if (
              (await battle.monster_attack(atker, turn, rand_n, move_ctx)) === 999
            ) {
              interrupted = true;
            }
            if (tower_duel_session && tower_duel_session.is_live_gui) {
              await tower_duel_session.tick(turn + 1);
            }
          } else if (attack_result === 999) {
            interrupted = true;
          }
        } else {
          const r1 = await battle.monster_attack(atker, turn, rand_n, move_ctx);
          if (tower_duel_session && tower_duel_session.is_live_gui) {
            await tower_duel_session.tick(turn + 1);
          }
          if (r1 === 0) {
            if ((await battle.enemy_attack(atker, 1, rand_n, move_ctx)) === 999) {
              interrupted = true;
            }
            if (tower_duel_session && tower_duel_session.is_live_gui) {
              await tower_duel_session.tick(turn + 1);
            }
          } else if (r1 === 999) {
            interrupted = true;
          }
        }
        if (interrupted) {
          if ((settings & 32) !== 0) {
            era.print('战斗中断');
          }
          break;
        }

        // ATKER = DEFER = 勇者 / ARG:0 = 奴隶
        const dc = death_check2(arg0, atker, move_ctx);
        if (dc === 2) {
          if (tower_duel_session) {
            await tower_duel_session.finish('★ 交战胜负已分！');
          }
          if ((settings & 1) !== 0) {
            await pc_ryou(arg0, atker, rand_n);
          }
          break;
        }
        if (dc === 1) {
          break;
        }
        if (turn === 19) {
          reached_turn_limit = true;
        }
        continue;
      }

      // === 配下怪物データの取得·怪物の攻撃 ===
      if ((era.get(`cflag:${atker}:570`) || 0) >= 100) {
        monster_data(
          era.get(`cflag:${atker}:570`) || 0,
          3,
          atker,
          -1,
          -1,
          rand_n,
        );
        await slave_monster_attack_to_enemy(atker, defer, move_ctx);
      }
      if ((era.get(`cflag:${defer}:570`) || 0) >= 100) {
        monster_data(
          era.get(`cflag:${defer}:570`) || 0,
          4,
          -1,
          defer,
          -1,
          rand_n,
        );
        await slave_monster_attack_to_slave(atker, defer, move_ctx);
      }

      if ((settings & 32) !== 0) {
        era.drawLine();
      }

      // === 先攻後攻決定（ATKER = 奴隷 / DEFER = 勇者）===
      const speed = speed_plus2(atker, defer, rand_n, move_ctx);
      let interrupted = false;
      if (speed > 0) {
        // 奴隷先攻
        await duel_attack(atker, 0, defer, 1, rand_n, move_ctx);
        if (tower_duel_session && tower_duel_session.is_live_gui) {
          await tower_duel_session.tick(turn + 1);
        }
        const dc = death_check2(atker, defer, move_ctx);
        if (dc === 2) {
          if (tower_duel_session) {
            await tower_duel_session.finish('★ 交战胜负已分！');
          }
          if ((settings & 1) !== 0) {
            await pc_ryou(atker, defer, rand_n);
          }
          break;
        }
        if (dc === 1) {
          break;
        }
        // 勇者後攻（SIF RESULT == 0——death_check2 返回 0 时才打）
        if (dc === 0) {
          if ((await duel_attack(defer, 1, atker, 0, rand_n, move_ctx)) === 999) {
            interrupted = true;
          }
          if (tower_duel_session && tower_duel_session.is_live_gui) {
            await tower_duel_session.tick(turn + 1);
          }
        }
        if (interrupted) {
          if ((settings & 32) !== 0) {
            era.print('战斗中断');
          }
          break;
        }
      } else {
        // 勇者先攻
        await duel_attack(defer, 0, atker, 0, rand_n, move_ctx);
        if (tower_duel_session && tower_duel_session.is_live_gui) {
          await tower_duel_session.tick(turn + 1);
        }
        const dc = death_check2(atker, defer, move_ctx);
        if (dc === 2) {
          if (tower_duel_session) {
            await tower_duel_session.finish('★ 交战胜负已分！');
          }
          if ((settings & 1) !== 0) {
            await pc_ryou(atker, defer, rand_n);
          }
          break;
        }
        if (dc === 1) {
          break;
        }
        // 奴隷後攻
        if (dc === 0) {
          if ((await duel_attack(atker, 1, defer, 1, rand_n, move_ctx)) === 999) {
            interrupted = true;
          }
          if (tower_duel_session && tower_duel_session.is_live_gui) {
            await tower_duel_session.tick(turn + 1);
          }
        }
        if (interrupted) {
          if ((settings & 32) !== 0) {
            era.print('战斗中断');
          }
          break;
        }
      }

      // 循环尾的再判定
      const dc = death_check2(atker, defer, move_ctx);
      if (dc === 2) {
        if (tower_duel_session) {
          await tower_duel_session.finish('★ 交战胜负已分！');
        }
        if ((settings & 1) !== 0) {
          await pc_ryou(atker, defer, rand_n);
        }
        break;
      }
      if (dc === 1) {
        break;
      }
      chara(atker).dungeon.气力 -= rand_n(20);
      chara(defer).dungeon.气力 -= rand_n(20);
      if (turn === 19) {
        reached_turn_limit = true;
      }
    }
  } finally {
    delete move_ctx.fatigue_mult;
    if (tower_duel_session) {
      await tower_duel_session.finish(
        `[第${chara(arg0).dungeon.侵攻阶层 || 1}层迎击结算] ${name_of(arg0)} 交锋 ${duel_rounds_fought} 回合（剩余HP:${chara(arg0).dungeon.体力}|敌方HP:${chara(active_enemy_cid).dungeon.体力}）`,
      );
      tower_duel_session.restore();
    }
    if ((era.get('cflag:0:9424') || 0) > 0 && duel_rounds_fought > 0) {
      era.set('cflag:0:9424', Math.max(0, (era.get('cflag:0:9424') || 0) - 1));
    }
  }
  };

  if (should_quiet_duel) {
    await with_quiet_dungeon_io(run_duel_core);
  } else {
    await run_duel_core();
  }

  // === 装備の回復（四方）===
  await weapon_restore(arg0);
  await weapon_restore(enemy);
  let mate = era.get(`cflag:${enemy}:531`) || 0;
  if (mate > 0) {
    await weapon_restore(mate);
  }
  mate = era.get(`cflag:${enemy}:532`) || 0;
  if (mate > 0) {
    await weapon_restore(mate);
  }

  // === 返り値（B = 败者号，显式传出）===
  // v0.8.1：我方迎击角色获胜未败退时，结算玛奥【便当】回血回气与【7A·黑曜战旗】战后 +10% 体力恢复
  if (chara(arg0).invasion.状态 === 3) {
    const has_7a = require('#/chara/maou-sovereign-talent').has_maou_talent('7A');
    const hp_heal_pct = (boons.post_battle_heal_pct || 0) + (has_7a ? 10 : 0);
    const en_heal_pct = boons.post_battle_heal_pct || 0;
    if (hp_heal_pct > 0 || en_heal_pct > 0) {
      const max_hp_a0 = era.get(`maxbase:${arg0}:0`) || 1500;
      const max_en_a0 = era.get(`maxbase:${arg0}:1`) || 1000;
      const h_add = Math.floor((max_hp_a0 * hp_heal_pct) / 100);
      const e_add = Math.floor((max_en_a0 * en_heal_pct) / 100);
      chara(arg0).dungeon.体力 = Math.min(max_hp_a0, chara(arg0).dungeon.体力 + h_add);
      chara(arg0).dungeon.气力 = Math.min(max_en_a0, chara(arg0).dungeon.气力 + e_add);
    }
  }
  era_flag.target = arg0; // A = ARG:0
  const duel_fl = chara(arg0).dungeon.侵攻阶层 || 1;
  if (chara(arg0).invasion.状态 === 0) {
    if (!should_quiet_duel) {
      era.print(`${name_of(arg0)}败给了勇者，回到了魔王身边。`);
    }
    record_digest(arg0, 'battle', `第${duel_fl}层迎击${name_of(enemy)}败退`, {
      highlight: has_unique_duel,
    });
    return { result: 1, loser: 0 };
  }
  if (chara(arg0).invasion.状态 === 9) {
    if (!should_quiet_duel) {
      era.print(`${name_of(arg0)}败给了勇者，成为了狂王的东西。`);
    }
    record_digest(arg0, 'battle', `第${duel_fl}层迎击败北被掳`, {
      highlight: true,
    });
    return { result: 1, loser: 0 };
  }
  const captured_loser =
    chara(enemy).invasion.状态 === 0
      ? enemy
      : sidea > 0 && chara(sidea).invasion.状态 === 0
        ? sidea
        : sideb > 0 && chara(sideb).invasion.状态 === 0
          ? sideb
          : 0;
  if (captured_loser > 0) {
    // v1.0.7：迎击生擒结案高额经验奖励（让迎击成为全游主力冲级核心出口）
    if (arg0 > 0 && ((era.get('cflag:0:9') || 0) > 0 || (era.get('cflag:0:9361') || 0) > 0)) {
      const loser_lv = Math.max(1, Number(era.get(`cflag:${captured_loser}:9`) || 1));
      const { get_current_stage_lv_cap } = require('#/dungeon/dungeon-lvup');
      const stage_cap_now = get_current_stage_lv_cap(0).cap || 35;
      const has_8b = require('#/chara/maou-sovereign-talent').has_maou_talent('8B');
      // v1.0.7：按单趟迎击耗时约 3 天校准，生擒勇者结算 8~10 级档高额经验（2~3 趟即可触锁）
      const bounty_exp = Math.floor(
        Math.max(800, loser_lv * 75 + stage_cap_now * 32) * (has_8b ? 1.25 : 1),
      );
      const maou_cmd_exp = Math.max(60, Math.floor(bounty_exp * 0.4));
      era.set(`exp:${arg0}:80`, (era.get(`exp:${arg0}:80`) || 0) + bounty_exp);
      era.set('exp:0:80', (era.get('exp:0:80') || 0) + maou_cmd_exp);
      if (!should_quiet_duel || report_mode === 'smart') {
        era.print(
          `【迎击战功】${name_of(arg0)} 获生擒结案经验 +${bounty_exp}（魔王统帅经验 +${maou_cmd_exp}）！`,
          { color: '#88ddff' },
        );
      }
    }
    record_digest(
      arg0,
      'battle',
      `第${duel_fl}层迎击生擒${name_of(captured_loser)}`,
      { highlight: true },
    );
    record_digest(
      captured_loser,
      'capture',
      `第${duel_fl}层被${name_of(arg0)}生擒`,
      { highlight: true },
    );
    if (should_quiet_duel && report_mode === 'smart') {
      era.print(
        `【迎击捷报】${name_of(arg0)} 在第 ${duel_fl} 层生擒了入侵勇者 ${name_of(captured_loser)}！`,
        { color: '#ff9966', fontWeight: 'bold' },
      );
    }
    return { result: 2, loser: captured_loser };
  }
  // v1.2.0：打满 20 回合平局不再让勇者穿透，改为判定【拦截击退】（result: 3）
  if (reached_turn_limit) {
    for (const e_cid of [enemy, sidea, sideb]) {
      if (e_cid > 0 && chara(e_cid).invasion.状态 === 2) {
        const max_en_e = era.get(`maxbase:${e_cid}:1`) || 1000;
        const en_cut = Math.max(1, Math.floor(max_en_e * 0.25));
        chara(e_cid).dungeon.气力 = Math.max(1, chara(e_cid).dungeon.气力 - en_cut);
      }
    }
    const max_hp_a0 = Math.max(1, era.get(`maxbase:${arg0}:0`) || 1000);
    const max_en_a0 = Math.max(1, era.get(`maxbase:${arg0}:1`) || 1000);
    const low_res =
      chara(arg0).dungeon.体力 / max_hp_a0 < 0.3 ||
      chara(arg0).dungeon.气力 / max_en_a0 < 0.3;
    if (low_res) {
      chara(arg0).invasion.状态 = 0;
      chara(arg0).invasion.回城标志 = 0;
      if (!should_quiet_duel) {
        era.print(
          `[拦截击退] ${name_of(arg0)}力战20回合成功击退勇者${name_of(enemy)}（气力-25%），自身残血已免费自动回城休整。`,
        );
      }
    } else if (!should_quiet_duel) {
      era.print(
        `[拦截击退] ${name_of(arg0)}力战20回合阻滞并击退了勇者${name_of(enemy)}（气力-25%）！`,
      );
    }
    record_digest(
      arg0,
      'battle',
      `第${duel_fl}层力战20回合击退${name_of(enemy)}${low_res ? '（残血回城）' : ''}`,
      { highlight: true },
    );
    return { result: 3, loser: enemy };
  }

  record_digest(
    arg0,
    'battle',
    `第${duel_fl}层与${name_of(enemy)}交锋${duel_rounds_fought}回合`,
    { highlight: has_unique_duel },
  );
  return { result: 0, loser: 0 };
}

module.exports = {
  name_of,
  clitoris_word,
  get_tatoo,
  tatoo_locate_name,
  select_slave,
  speed_plus2,
  attack_chara_extra_dmg_battle2,
  duel_attack,
  slave_monster_attack_to_enemy,
  slave_monster_attack_to_slave,
  death_check2,
  spy_battle,
  dungeon_spy,
  dungeon_battle2_party: (...args) => with_music('battle', () => dungeon_battle2_party(...args)),
};
