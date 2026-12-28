/**
 * @file 装备佩戴检查与角色强化：equip_check、equip_powerup。
 *
 */

'use strict';

const era = require('#/era-electron');
const { equip_database } = require('#/system/equip/equip-lookup');

/**
 * equip_check：算出角色两枚装饰（CFLAG:551/552）里、效果列等于
 * 效果号 的装备强度合计。效果号走显式参数（W:8 = 效果号、W:3 = 比对列、
 * W:2 = 累计列）；调用点的效果号见各处注释：回合结算 4/13/5/13/6/10/14/
 * 9/15，weapon_restore 2/11/7/8。
 *
 * 空槽 -1 与未装备（引擎缺省 0 = 装饰戒指、效果 0）都不贡献强度；武装
 * （CFLAG:550）不参与——只查两枚装饰。
 *
 * @param {number} cid 角色（< 0 时恒 0）
 * @param {number} effect_no 效果号（W:8）
 * @returns {number} RESULT：强度合计（无匹配为 0）
 */
function equip_check(cid, effect_no) {
  // SIF A < 0 RETURN 0
  if (cid < 0) {
    return 0;
  }

  let total = 0; // LOCAL = 0
  // 两枚装饰槽同构（CFLAG:A:551 → CFLAG:A:552）
  for (const slot of [551, 552]) {
    const w = { 存储编号: era.get(`cflag:${cid}:${slot}`) || 0 };
    if (equip_database(w) && w.效果 === effect_no) {
      // SIF W:3 == W:8 → LOCAL += W:2
      total += w.强度;
    }
  }
  return total;
}

/**
 * has_equip_effect：判断角色两枚装饰槽（CFLAG:551/552）中是否佩戴了指定效果号的戒指。
 * 与 equip_check 不同，此函数不依赖强度 > 0（+0 戒指同样生效）。
 *
 * @param {number} cid 角色（< 0 时恒 false）
 * @param {number} effect_no 效果号（W:3）
 * @returns {boolean}
 */
function has_equip_effect(cid, effect_no) {
  if (cid === undefined || cid === null || cid < 0) {
    return false;
  }
  for (const slot of [551, 552]) {
    const w = { 存储编号: era.get(`cflag:${cid}:${slot}`) || 0 };
    if (equip_database(w) && w.效果 === effect_no) {
      return true;
    }
  }
  return false;
}

/**
 * apply_low_hp_ring_opening：残血戒指（效果号 21）开战触发逻辑。
 * 进入战斗时将佩戴者体力向下压制到残血（320 点，紧邻 300 投降/被俘线；若最大体力 ≤ 320 则取 35%）。
 * 只向下压、不抬血，且不动气力以免误触铁壁或 TALENT:280 秒投降。
 *
 * @param {number} cid 角色 ID
 * @param {{ silent?: boolean }} [opts]
 * @returns {{ triggered: boolean, before: number, after: number }}
 */
function apply_low_hp_ring_opening(cid, opts = {}) {
  if (cid === undefined || cid === null || cid < 0 || !has_equip_effect(cid, 21)) {
    return { triggered: false, before: 0, after: 0 };
  }
  const cur_hp = era.get(`base:${cid}:0`) || 0;
  const max_hp = era.get(`maxbase:${cid}:0`) || cur_hp;
  const target_hp = max_hp > 320 ? 320 : Math.max(1, Math.floor(max_hp * 0.35));
  if (cur_hp > target_hp) {
    era.set(`base:${cid}:0`, target_hp);
    if (!opts.silent) {
      const name =
        era.get(`callname:${cid}:-1`) ||
        era.get(`callname:${cid}:0`) ||
        era.get(`callname:${cid}:-2`) ||
        (cid === 0 ? '你' : '');
      era.print(`【残血戒指】诅咒发作，${name}开战即陷入残血濒危状态（体力 ${cur_hp} → ${target_hp}）！`);
    }
    return { triggered: true, before: cur_hp, after: target_hp };
  }
  return { triggered: false, before: cur_hp, after: cur_hp };
}

/**
 * equip_powerup：用角色素质强化 w 里的装备能力。
 * **必须在 equip_database 之后调用**（读的是查表列）；只改 w，不写
 * 任何引擎变量。素质号 → 名称见 yml/Talent.yml。
 *
 * @param {object} w 装备记录（equip_database 已填充）
 * @param {number} cid 角色
 */
function equip_powerup(w, cid) {
  // 初心者（TALENT:291）：伤害减少·失手增加
  if ((era.get(`talent:${cid}:291`) || 0) === 1) {
    w.伤害强化 -= 10;
    w.失手率 += 10;
  }

  // 恶魔尾巴（246）：伤害强化
  if ((era.get(`talent:${cid}:246`) || 0) === 1) {
    w.伤害强化 += 10;
  }

  // 恶魔眼睛（247）：气力伤害强化
  if ((era.get(`talent:${cid}:247`) || 0) === 1) {
    w.气力伤害 += 10;
  }

  // 独眼（259）：伤害强化·失手增加
  if ((era.get(`talent:${cid}:259`) || 0) === 1) {
    w.伤害强化 += 10;
    w.失手率 += 10;
  }

  // 额头天眼（260）：气力伤害强化·气力消耗
  if ((era.get(`talent:${cid}:260`) || 0) === 1) {
    w.气力伤害 += 10;
    w.气力回复 -= 10;
  }

  // 角（264）：伤害强化·气力消耗
  if ((era.get(`talent:${cid}:264`) || 0) === 1) {
    w.伤害强化 += 10;
    w.气力回复 -= 10;
  }

  // 精灵（TALENT:314 == 1）持弓箭（识别号 45）：连续加成
  if (w.识别号 === 45 && (era.get(`talent:${cid}:314`) || 0) === 1) {
    w.连击率 += 10;
  }

  // 天使（314 == 6）：气力回复
  if ((era.get(`talent:${cid}:314`) || 0) === 6) {
    w.气力回复 += 10;
  }

  // 黑暗精灵（314 == 7）：气力伤害强化
  if ((era.get(`talent:${cid}:314`) || 0) === 7) {
    w.气力伤害 += 10;
  }

  // 堕天使（314 == 8）：连续攻击
  if ((era.get(`talent:${cid}:314`) || 0) === 8) {
    w.连击率 += 10;
  }

  // 魔族（314 == 9）：防御伤害
  if ((era.get(`talent:${cid}:314`) || 0) === 9) {
    w.防御伤害 += 10;
  }

  // 火/冰/雷之能力者（275/276/277）：GETBIT W:6, 1/2/3 = & 2/4/8。
  // 已具对应属性 → 强化；无属性 → 无风险获得该属性
  if (era.get(`talent:${cid}:275`)) {
    // 火之能力者
    if (w.特殊 & 2) {
      w.伤害强化 += 10;
    } else {
      w.特殊 += 2;
    }
  }

  if (era.get(`talent:${cid}:276`)) {
    // 冰之能力者
    if (w.特殊 & 4) {
      w.连击率 += 10;
    } else {
      w.特殊 += 4;
    }
  }

  if (era.get(`talent:${cid}:277`)) {
    // 雷之能力者
    if (w.特殊 & 8) {
      w.连击率 += 5;
      w.伤害强化 += 5;
    } else {
      w.特殊 += 8;
    }
  }

  // 光之能力者（278）：按气力回复正负分流
  if (era.get(`talent:${cid}:278`)) {
    if (w.气力回复 > 0) {
      w.连击率 += 5;
      w.伤害强化 += 5;
      w.气力回复 += 5;
    } else {
      w.气力回复 += 10;
    }
  }

  // 暗之能力者（279）：按气力伤害正负分流
  if (era.get(`talent:${cid}:279`)) {
    if (w.气力伤害 > 0) {
      w.连击率 += 5;
      w.伤害强化 += 5;
      w.气力伤害 += 5;
    } else {
      w.气力伤害 += 10;
    }
  }
}

module.exports = { equip_check, equip_powerup, has_equip_effect, apply_low_hp_ring_opening };
