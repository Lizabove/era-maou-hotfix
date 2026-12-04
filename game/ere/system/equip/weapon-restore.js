/**
 * @file 装备复原（攻击/防御力的再计算）：weapon_restore。
 *
 * 攻击/防御的「装备效果（7/8）加成」在本函数结算、不在回合结算里做
 * （turnend-settle.js 的对应段说明）。cflag:11/12 属主 dungeon、
 * base:0 同（跨域写走门面）；cflag:9/13/14、talent、exp、maxbase 只读。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { chara } = require('#/facade/chara');
const { equip_check } = require('#/system/equip/equip-check');

/**
 * weapon_restore：按装备效果与素质重算角色的攻击力/防御力
 * （CFLAG:11/12），铁壁（TALENT:249）低气力时另回体力。
 *
 * 写序保持逐步赋值、中间写不合并——回合结算的全量写入断言按
 * 此序核对。
 *
 * @param {number} cid 角色
 */
function weapon_restore(cid) {
  // 装备効果（W:8 = 2 装備強化）：攻/防 = 基础值 × (RESULT + 10) / 10
  const power = equip_check(cid, 2) + 10;
  chara(cid).dungeon.攻击力 = (era.get(`cflag:${cid}:13`) || 0) * power; // CFLAG:A:13 基础攻击
  chara(cid).dungeon.攻击力 = Math.floor(chara(cid).dungeon.攻击力 / 10);
  chara(cid).dungeon.防御力 = (era.get(`cflag:${cid}:14`) || 0) * power; // CFLAG:A:14 基础防御
  chara(cid).dungeon.防御力 = Math.floor(chara(cid).dungeon.防御力 / 10);

  // 鉄壁（TALENT:249）：气力 < 40% 时按等级（CFLAG:9）加成并回体力
  if (
    Math.floor(
      ((era.get(`base:${cid}:1`) || 0) * 100) /
        (era.get(`maxbase:${cid}:1`) || 0),
    ) < 40 &&
    era.get(`talent:${cid}:249`)
  ) {
    const level = era.get(`cflag:${cid}:9`) || 0; // CFLAG:A:9 等级
    chara(cid).dungeon.攻击力 += level;
    chara(cid).dungeon.防御力 += level;
    chara(cid).dungeon.体力 += level * 10; // BASE:A:0 += CFLAG:A:9 * 10
    if (chara(cid).dungeon.体力 > (era.get(`maxbase:${cid}:0`) || 0)) {
      chara(cid).dungeon.体力 = era.get(`maxbase:${cid}:0`) || 0;
    }
  }

  // 装备効果（W:8 = 11 装備劣化）：攻/防 ÷ (RESULT + 1)
  const decay = equip_check(cid, 11) + 1;
  chara(cid).dungeon.攻击力 = Math.floor(chara(cid).dungeon.攻击力 / decay);
  chara(cid).dungeon.防御力 = Math.floor(chara(cid).dungeon.防御力 / decay);

  // 装备効果（W:8 = 7 攻撃変動）：攻 += RESULT * 10
  const atk_up = equip_check(cid, 7);
  if (atk_up > 0) {
    chara(cid).dungeon.攻击力 += atk_up * 10;
  }

  // 装备効果（W:8 = 8 防御変動）：防 += RESULT * 10
  const def_up = equip_check(cid, 8);
  if (def_up > 0) {
    chara(cid).dungeon.防御力 += def_up * 10;
  }

  // 勲章による上位職（EXP:81 勲章数）
  if (era.get(`talent:${cid}:210`)) {
    // 魔界将军：攻击偏重
    chara(cid).dungeon.攻击力 += (era.get(`exp:${cid}:81`) || 0) * 2;
    chara(cid).dungeon.防御力 += era.get(`exp:${cid}:81`) || 0;
  } else if (era.get(`talent:${cid}:211`)) {
    // 魔导神官：防御偏重
    chara(cid).dungeon.攻击力 += era.get(`exp:${cid}:81`) || 0;
    chara(cid).dungeon.防御力 += (era.get(`exp:${cid}:81`) || 0) * 2;
  }


  // 【0.5.8 战斗防具系统】防具（CFLAG:553）基础防御力与强化加成
  const armor_stored = era.get(`cflag:${cid}:553`) || 0;
  if (armor_stored > 0) {
    const { equip_database } = require('#/system/equip/equip-lookup');
    const armor_w = { 存储编号: armor_stored };
    if (equip_database(armor_w)) {
      const def_base = armor_w.防御力 || (armor_w.识别号 >= 60 ? (armor_w.识别号 - 59) * 4 : 6);
      const enhance_bonus = (armor_w.强度 || 0) * 3;
      chara(cid).dungeon.防御力 += def_base + enhance_bonus;
    }
  }

  // 【2026-10-27 合入云端补丁】恶堕专属阶职的战力倍率与勋章补足
  //（cflag:cid:9320 = 1..8，写入点在 chara/chara-job-change.js 的授勋分支）
  const dark_job = era.get(`cflag:${cid}:9320`) || 0;
  if (dark_job > 0) {
    const medals = era.get(`exp:${cid}:81`) || 0;
    // 恶堕阶职共享勋章攻防加成（底层不是将军/神官时补足；堕天战姬另叠防御侧）
    if (!era.get(`talent:${cid}:210`) && !era.get(`talent:${cid}:211`)) {
      chara(cid).dungeon.攻击力 += medals * 2;
      chara(cid).dungeon.防御力 += medals * 2;
    } else if (dark_job === 8) {
      chara(cid).dungeon.防御力 += medals * 2;
    }
    // 阶职专属攻防倍率（百分比）
    const atk_mult =
      dark_job === 8 ? 130 : dark_job === 6 ? 130 : dark_job === 3 ? 125 : dark_job === 2 ? 125 : dark_job === 9 ? 115 : 120;
    const def_mult =
      dark_job === 8 ? 130 : dark_job === 1 ? 125 : dark_job === 2 ? 125 : dark_job === 5 ? 125 : dark_job === 9 ? 120 : 115;
    chara(cid).dungeon.攻击力 = Math.floor((chara(cid).dungeon.攻击力 * atk_mult) / 100);
    chara(cid).dungeon.防御力 = Math.floor((chara(cid).dungeon.防御力 * def_mult) / 100);
    // 淫靡魔物使（7）携带契约魔兽时额外 +15%
    if (dark_job === 7 && (era.get(`cflag:${cid}:570`) || 0) > 0) {
      chara(cid).dungeon.攻击力 = Math.floor((chara(cid).dungeon.攻击力 * 115) / 100);
      chara(cid).dungeon.防御力 = Math.floor((chara(cid).dungeon.防御力 * 115) / 100);
    }
    // 恶堕路线 3（恶堕臣服风）：实战攻防额外 +10%
    if ((era.get(`cflag:${cid}:9321`) || 0) === 3) {
      chara(cid).dungeon.攻击力 = Math.floor((chara(cid).dungeon.攻击力 * 110) / 100);
      chara(cid).dungeon.防御力 = Math.floor((chara(cid).dungeon.防御力 * 110) / 100);
    }
  }

  // 【v0.8.1 魔王霸权天赋】7A 黑曜战旗（地城迎击驻防攻防+12%）与 7B 破界锋镝（异界远征出战攻防+12%）
  const has_maou_talent = (code) => Boolean(require('#/system/event-bus-lite').call_handler('maou-talent:has', code));
  const st = era.get(`cflag:${cid}:1`) || 0;
  if (cid > 0 && st === 3 && has_maou_talent('7A')) {
    chara(cid).dungeon.攻击力 = Math.floor(
      (chara(cid).dungeon.攻击力 * 112) / 100,
    );
    chara(cid).dungeon.防御力 = Math.floor(
      (chara(cid).dungeon.防御力 * 112) / 100,
    );
  } else if (cid > 0 && st === 12 && has_maou_talent('7B')) {
    chara(cid).dungeon.攻击力 = Math.floor(
      (chara(cid).dungeon.攻击力 * 112) / 100,
    );
    chara(cid).dungeon.防御力 = Math.floor(
      (chara(cid).dungeon.防御力 * 112) / 100,
    );
  }

  // 14 日双周满月 3 天窗口：夜裔共鸣（×1.50）与兽血共鸣（×1.25）
  if (is_full_moon_window(era_flag.day_count)) {
    const race_t = era.get(`talent:${cid}:314`) || 0;
    const is_nightborn = race_t === 2 || race_t === 3;
    const is_beastblood =
      !is_nightborn &&
      (Boolean(era.get(`talent:${cid}:124`)) ||
        (Boolean(era.get(`talent:${cid}:220`)) &&
          [1, 9, 10, 12].includes(era.get(`talent:${cid}:319`) || 0)));
    if (is_nightborn) {
      chara(cid).dungeon.攻击力 = Math.floor(
        (chara(cid).dungeon.攻击力 * 150) / 100,
      );
      chara(cid).dungeon.防御力 = Math.floor(
        (chara(cid).dungeon.防御力 * 150) / 100,
      );
    } else if (is_beastblood) {
      chara(cid).dungeon.攻击力 = Math.floor(
        (chara(cid).dungeon.攻击力 * 125) / 100,
      );
      chara(cid).dungeon.防御力 = Math.floor(
        (chara(cid).dungeon.防御力 * 125) / 100,
      );
    }
  }
}

/**
 * 14 日双周满月正日判定：(day_count + 1) % 14 === 0（第 14/28/42/56/70/84/98 日）。
 */
function is_full_moon_day(day_count = era_flag.day_count || 0) {
  const d = Number(day_count) || 0;
  return d >= 0 && (d + 1) % 14 === 0;
}

/**
 * 14 日双周满月 3 天狂化窗口判定（满月前 1 天、当天、后 1 天）。
 */
function is_full_moon_window(day_count = era_flag.day_count || 0) {
  const d = Number(day_count) || 0;
  return d >= 12 && [13, 0, 1].includes((d + 1) % 14);
}

module.exports = { weapon_restore, is_full_moon_day, is_full_moon_window };
