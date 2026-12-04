/**
 * @file 角色专属衣橱系统（Wardrobe System，2026-10-27 v0.5.8 审计修正版）。
 *
 * 解决调教后全裸无法换回原有服装（如露露姆初始女仆装）以及每次换装必须花钱重新购买的痛点：
 *   1. 初始职业服装自动入库（露露姆的女仆装、圣骑士的骑士铠、神官的长袍等）；
 *   2. 凡曾经穿过、获得过或在裁缝店购买过的时装与特别服饰，永久收录进角色的「专属衣橱」；
 *   3. 采用 `cstr:cid:9350`（主时装）与 `cstr:cid:9351`（特别服饰）逗号分隔串持久化，解除 10 件上限（不再写占与子代/魔物从者撞车的 `cflag:cid:9350..9359`）；
 *   4. 在衣橱中可随时【免费换穿】已拥有的所有时装与特别配饰，支持一键【穿戴整齐】、【彻底全裸】、【仅穿贴身内衣】。
 */

'use strict';

const era = require('#/era-electron');
const { chara } = require('#/facade/chara');
const { EXTRA_PRESET } = require('#/chara/preset-stats');
const { MAIN2_TABLE, SPECIAL_TABLE } = require('#/page/page-clothtype');
const { wearing_cloth_able, wearing_cloth_all } = require('#/system/train/cloth');

const WARDROBE_CSTR_MAIN = 9350;
const WARDROBE_CSTR_SPECIAL = 9351;

/**
 * 获取角色的已解锁上装/全身服装 ID 列表（无容量上限）。
 * @param {number} cid 角色 ID
 * @returns {number[]} 服装编号数组
 */
function get_unlocked_clothes(cid) {
  const set = new Set();

  // 基础通用日常装
  set.add(1);   // 日常裙装
  set.add(101); // 日常裤装

  // 当前穿着的上衣
  const current_cloth = era.get(`cflag:${cid}:41`) || 0;
  if (current_cloth > 0) set.add(current_cloth);

  // 专属角色（EXTRA_PRESET）与十阶远征首领（cflag:9387/9381）的初始原装服饰永久视为解锁
  if (EXTRA_PRESET[cid]?.cloth > 0 && MAIN2_TABLE[EXTRA_PRESET[cid].cloth]) {
    set.add(EXTRA_PRESET[cid].cloth);
  }
  const boss_stage = era.get(`cflag:${cid}:9387`) || era.get(`cflag:${cid}:9381`) || 0;
  const BOSS_DEFAULT_OUTFITS = {
    1: [104],
    2: [226, 213, 207],
    3: [234],
    4: [103, 206],
    5: [104, 102],
    6: [234, 30],
    7: [208],
    8: [105],
    9: [207],
    10: [232],
  };
  if (boss_stage >= 1 && boss_stage <= 10 && BOSS_DEFAULT_OUTFITS[boss_stage]) {
    for (const oc of BOSS_DEFAULT_OUTFITS[boss_stage]) set.add(oc);
  }

  // 魔王本人默认拥有混沌护甲、漆黑礼仪军服、长袍与军服
  if (cid === 0) {
    set.add(253); // 混沌护甲
    set.add(232); // 漆黑礼仪军服
    set.add(206); // 长袍
    set.add(106); // 军服
  }

  // 露露姆默认拥有女仆装、睡衣与蕾丝透光女仆装
  if (cid === 37) {
    set.add(209); // 女仆装
    set.add(131); // 睡衣
    set.add(225); // 蕾丝透光女仆装
  }

  // 根据职业素质（200..222）与出身（315）自动赋予初始职业服装
  const origin = era.get(`talent:${cid}:315`) || 0;
  if ((era.get(`talent:${cid}:200`) || 0) !== 0) set.add(2);   // 战士：护胸＆裙甲
  if ((era.get(`talent:${cid}:201`) || 0) !== 0) set.add(206); // 魔法师：长袍
  if ((era.get(`talent:${cid}:202`) || 0) !== 0) set.add(207); // 神官：神官服
  if ((era.get(`talent:${cid}:203`) || 0) !== 0) set.add(103); // 盗贼：冒险服
  if ((era.get(`talent:${cid}:205`) || 0) !== 0) set.add(105); // 骑士：骑士铠
  if ((era.get(`talent:${cid}:206`) || 0) !== 0) set.add(104); // 巫女：巫女装束
  if ((era.get(`talent:${cid}:207`) || 0) !== 0) set.add(110); // 忍者：忍者装束
  if ((era.get(`talent:${cid}:208`) || 0) !== 0) set.add(103); // 弓手：冒险服
  if ((era.get(`talent:${cid}:210`) || 0) !== 0) set.add(253); // 魔界将军：混沌护甲
  if ((era.get(`talent:${cid}:211`) || 0) !== 0) set.add(206); // 魔导神官：长袍
  if ((era.get(`talent:${cid}:213`) || 0) !== 0) set.add(209); // 魔界女仆长：女仆装
  if ((era.get(`talent:${cid}:223`) || 0) !== 0) set.add(209); // 女仆长：女仆装
  if ((era.get(`talent:${cid}:214`) || 0) !== 0) set.add(105); // 圣骑士：骑士铠
  if ((era.get(`talent:${cid}:215`) || 0) !== 0) set.add(30);  // 吟游诗人：演出服
  if ((era.get(`talent:${cid}:216`) || 0) !== 0) set.add(206); // 炼金术士：长袍
  if ((era.get(`talent:${cid}:217`) || 0) !== 0) set.add(234); // 舞娘：异域金铃舞裙
  if ((era.get(`talent:${cid}:218`) || 0) !== 0) set.add(214); // 武斗家：旗袍
  if ((era.get(`talent:${cid}:219`) || 0) !== 0) set.add(5);   // 魔剑士：紧身衣＆裙甲
  if ((era.get(`talent:${cid}:221`) || 0) !== 0) set.add(103); // 游侠：冒险服
  if ((era.get(`talent:${cid}:222`) || 0) !== 0) set.add(206); // 邪术师：长袍

  if ([1, 20, 23].includes(origin)) set.add(20); // 学生/贵族学院
  if ([8, 22, 53].includes(origin)) set.add(201); // 贵族千金连衣裙
  if ([28, 42, 51].includes(origin)) set.add(207); // 教会/唱诗班：神官服
  if ([19, 25, 30].includes(origin)) set.add(25); // 军服

  // 读取无上限 CSTR:9350
  const raw_str = era.get(`cstr:${cid}:${WARDROBE_CSTR_MAIN}`);
  if (typeof raw_str === 'string' && raw_str.trim().length > 0) {
    for (const part of raw_str.split(',')) {
      const id = Number(part.trim());
      if (Number.isFinite(id) && id > 0) set.add(id);
    }
  }

  return Array.from(set).filter((id) => MAIN2_TABLE[id] !== undefined);
}

/**
 * 永久解锁一件主服装入角色衣橱（无数量上限）。
 * @param {number} cid 角色 ID
 * @param {number} cloth_id 服装编号
 */
function unlock_clothing(cid, cloth_id) {
  if (!cloth_id || cloth_id <= 0 || !MAIN2_TABLE[cloth_id]) return;
  const list = get_unlocked_clothes(cid);
  if (!list.includes(cloth_id)) {
    list.push(cloth_id);
  }
  era.set(`cstr:${cid}:${WARDROBE_CSTR_MAIN}`, list.join(','));
}

/**
 * 获取角色已解锁的特别服装/配饰（CFLAG:42）列表。
 * @param {number} cid 角色 ID
 * @returns {number[]}
 */
function get_unlocked_special_clothes(cid) {
  const set = new Set();
  const cur_sp = era.get(`cflag:${cid}:42`) || 0;
  if (cur_sp > 0) set.add(cur_sp);
  if (EXTRA_PRESET[cid]?.special_cloth > 0) {
    set.add(EXTRA_PRESET[cid].special_cloth);
  }
  if (cid === 0) {
    set.add(12);  // 斗篷
    set.add(81);  // 宝冠
    set.add(2);   // 大衣
  }
  if (cid === 37) {
    set.add(1);   // 围裙
    set.add(101); // 黑丝袜
  }
  const raw_str = era.get(`cstr:${cid}:${WARDROBE_CSTR_SPECIAL}`);
  if (typeof raw_str === 'string' && raw_str.trim().length > 0) {
    for (const part of raw_str.split(',')) {
      const id = Number(part.trim());
      if (Number.isFinite(id) && id > 0) set.add(id);
    }
  }
  return Array.from(set).filter((id) => SPECIAL_TABLE[id] !== undefined);
}

/**
 * 永久解锁一件特别服装/配饰入角色衣橱。
 * @param {number} cid 角色 ID
 * @param {number} special_id 特别服装编号（CFLAG:42）
 */
function unlock_special_clothing(cid, special_id) {
  if (!special_id || special_id <= 0 || !SPECIAL_TABLE[special_id]) return;
  const list = get_unlocked_special_clothes(cid);
  if (!list.includes(special_id)) {
    list.push(special_id);
  }
  era.set(`cstr:${cid}:${WARDROBE_CSTR_SPECIAL}`, list.join(','));
}

/**
 * 免费换穿衣橱中的一件主时装。
 * @param {number} cid 角色 ID
 * @param {number} cloth_id 服装编号
 */
function free_equip_clothing(cid, cloth_id) {
  if (cloth_id <= 0) return;
  chara(cid).train.上衣类型 = cloth_id; // CFLAG:41
  chara(cid).train.上衣上状态 = 0;      // CFLAG:45
  chara(cid).train.上衣下状态 = 0;      // CFLAG:46
  era.set(`cflag:${cid}:43`, 0);
  era.set(`cflag:${cid}:44`, 0);
  wearing_cloth_all(cid);
  wearing_cloth_able(cid);
  unlock_clothing(cid, cloth_id);
}

/**
 * 免费佩戴或卸下特别服装/配饰（CFLAG:42；贞操带上锁时禁止更换）。
 * @param {number} cid 角色 ID
 * @param {number} special_id 0 表示卸下
 * @returns {boolean}
 */
function free_equip_special_clothing(cid, special_id) {
  if ((era.get(`cflag:${cid}:49`) || 0) !== 0) {
    return false;
  }
  chara(cid).chara.特别服装类型 = special_id;
  chara(cid).train.特别服装状态 = 0;
  wearing_cloth_able(cid);
  if (special_id > 0) unlock_special_clothing(cid, special_id);
  return true;
}

/**
 * 一键穿戴整齐：恢复默认日常装与完整内衣，清理负值污损。
 * @param {number} cid 角色 ID
 */
function dress_neatly(cid) {
  const current = era.get(`cflag:${cid}:41`) || 0;
  const unlocked = get_unlocked_clothes(cid);
  const preferred =
    current > 0
      ? current
      : cid === 0
        ? 253
        : cid === 37
          ? 209
          : EXTRA_PRESET[cid]?.cloth || unlocked.find((x) => x !== 1 && x !== 101) || 1;
  chara(cid).train.上衣类型 = preferred;
  chara(cid).train.上衣上状态 = 0;
  chara(cid).train.上衣下状态 = 0;
  era.set(`cflag:${cid}:43`, 0);
  era.set(`cflag:${cid}:44`, 0);
  era.set(`cflag:${cid}:45`, 0);
  era.set(`cflag:${cid}:46`, 0);
  wearing_cloth_all(cid);
  wearing_cloth_able(cid);
  unlock_clothing(cid, preferred);
}

/**
 * 一键彻底全裸：卸下所有上装、下装、内衣与非上锁特别服装。
 * @param {number} cid 角色 ID
 */
function strip_all(cid) {
  const locked_chastity =
    (era.get(`cflag:${cid}:42`) || 0) === 79 &&
    (era.get(`cflag:${cid}:49`) || 0) !== 0;
  era.set(`cflag:${cid}:40`, locked_chastity ? 64 : 0);
}

/**
 * 一键仅穿贴身内衣：脱去外衣，保留胸罩与内裤（若佩戴上锁贞操带则保留位 64）。
 * @param {number} cid 角色 ID
 */
function underwear_only(cid) {
  const locked_chastity =
    (era.get(`cflag:${cid}:42`) || 0) === 79 &&
    (era.get(`cflag:${cid}:49`) || 0) !== 0;
  era.set(`cflag:${cid}:40`, locked_chastity ? 67 : 3); // 1(内裤) + 2(胸罩) [+ 64(上锁贞操带)]
  chara(cid).train.内裤状态 = 0;
  chara(cid).stronghold.胸罩状态 = 0;
}

/**
 * record_wardrobe_unlock：把一件主服装记进角色衣橱（0.5.8 战役招奴/首领配装的调用名）。
 *
 * page-campaign.js 以 `record_wardrobe_unlock(cid, outfit)` 记录远征奴隶与生擒首领
 * 的初始华服；云端包漏发同名函数（只有 unlock_clothing），直接改调用方会同时改动
 * 三处调用点。这里按「记录 = 永久解锁」的语义补一个显式别名，行为与 unlock_clothing
 * 完全一致，不新增存档位、不改数据结构。
 *
 * @param {number} cid 角色 ID
 * @param {number} cloth_id 服装编号
 */
function record_wardrobe_unlock(cid, cloth_id) {
  unlock_clothing(cid, cloth_id);
}

module.exports = {
  dress_neatly,
  free_equip_clothing,
  free_equip_special_clothing,
  get_unlocked_clothes,
  get_unlocked_special_clothes,
  record_wardrobe_unlock,
  strip_all,
  underwear_only,
  unlock_clothing,
  unlock_special_clothing,
};
