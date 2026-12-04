'use strict';
/**
 * @file 插入类的「液体追加」共用尾巴 —— AM `COMF60_インサート総合.ERB` 的
 *       V / A 两段逐字对位（2026-10-22 操作者拍板 A：体位类也按原作补）。
 *
 * 原作用是「干涩插入时，疼痛越高沁出的爱液/肠液越多」：
 *   V（AM `:1666` / `:1708`）：`SOURCE:0:Ｖ液体追加 += 100 * MIN(PALAM_LV(疼痛), 5)`
 *   A（AM `:1717` / `:1747`）：`SOURCE:0:Ａ液体追加 += MAX((GET_PALAMLV(疼痛) + SIZE_使用中) * 100, 100)`
 *
 * 对位到本作：`source:19` = Ｖ液体追加、`source:20` = Ａ液体追加
 * （`yml/Source.yml`）；结算时它们各自加进 `delta:20 Ｖ潤` / `delta:21 Ａ潤`
 * （`event/source-check.js:3314-3315`）——**注意不是** `PALAM:3 润滑`
 * （那条只由 `source:10 液体追加` 涨，见 `com1` / `com4` 女性支）。
 *
 * `size` = AM 的 `SIZE_使用中`（插入物尺寸）。本作没有通用的 SIZE 表，
 * 调用方按情形给：手指/一般 = 1，振动棒类 = 2，拳交 = 3；缺省 1（AM 的
 * `MAX(..., 100)` 保证最低也是 +100，所以 size 只影响额外档）。
 */

const era = require('#/era-electron');
const { palam_level } = require('#/era-utils/palam-level');

/** SOURCE 读数（本作的源表路径是 `source:<cid>:<idx>`） */
const src = (cid, i) => era.get(`source:${cid}:${i}`) || 0;
/** SOURCE 写回 */
const set_src = (cid, i, v) => era.set(`source:${cid}:${i}`, v);

/**
 * V 侧液体追加（AM `:1666` / `:1708`）。
 * @param {number} cid 目标角色
 * @returns {void}
 */
function add_v_liquid(cid) {
  set_src(cid, 19, src(cid, 19) + 100 * Math.min(palam_level(src(cid, 6)), 5));
}

/**
 * A 侧液体追加（AM `:1717` / `:1747`）。
 * @param {number} cid 目标角色
 * @param {number} [size] 插入物尺寸（AM `SIZE_使用中`），缺省 1
 * @returns {void}
 */
function add_a_liquid(cid, size = 1) {
  set_src(
    cid,
    20,
    src(cid, 20) + Math.max((palam_level(src(cid, 6)) + size) * 100, 100),
  );
}

module.exports = { add_a_liquid, add_v_liquid };
