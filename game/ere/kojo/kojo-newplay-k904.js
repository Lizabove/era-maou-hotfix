const { adapt_female_maou_string } = require('#/utils/text-style');
/* eslint-disable no-irregular-whitespace */
/**
 * @file 菲娅（K904 / EX 角色层 · 変）新增 play 专属口上 —— COM136–159。
 *
 * ⚠ **本文件复用 K19 的文案表**。K904 与 K19 是同一个角色的两个版本
 * （`ex_talent_names` 的 104 与 19 都指向菲娅；两文件正文同源），
 * 故这里直接 require `kojo-newplay-k19.js` 的 `PLAY` / `SLOT` / `LAST_VARIANT_SLOT`，
 * 只导出自己的驱动入口 `kojo_newplay_904`。
 *
 * 这不违反「逐性格手写、不做共享骨架换口音」的要求 —— 那是针对**不同性格**
 * 的要求；K19 与 K904 本来就是同一人的同源文本，分开写反而是把同一份东西
 * 抄两遍、日后改一处忘一处。
 *
 * 若日后两者需要分家（例如 K904 要写成「变」之后的差异），
 * 把 K19 的 PLAY 表复制进本文件再改即可，接入方式不变。
 *
 * == 阶梯与随机 ==
 *
 * 与 `kojo-newplay-k19.js` 完全同构：**六档**（`pick_tier`）+ 退档（`pool_for`）
 * + 同档随机不连重（`pick_variant` / `LAST_VARIANT_SLOT`）。表是同一张，故两层的
 * 分档与随机天然一致，不会改一处忘一处。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { game } = require('#/facade/game');
const { pick_tier, pick_variant, pool_for, resolve_bath_entry, resolve_first_pool } = require('#/kojo/kojo-text');
const { resolve_kojo_addr } = require('#/kojo/kojo-text');
const { chara_callname, chara_name } = require('#/utils/callname-utils');
// 复用 K19（菲娅）的文案表与槽位 —— 见文件头
const { PLAY, SLOT, URETHRA_TIERS, LAST_VARIANT_SLOT, emit_fia_bath_flush_line, emit_fia_com74_drip_line, resolve_anatomy_entry } = require('#/kojo/kojo-newplay-k19');

/** 模板替换。`{heart}` = 字面 **❤**（U+2764）——与 K19 正文惯例一致（见 `kojo-newplay-k19.js` 的 `fill`）。 */
function fill(line, names) {
  return resolve_kojo_addr(
    adapt_female_maou_string(line)
      .replace(/\{T\}/g, names.target)
      .replace(/\{P\}/g, names.player)
      .replace(/\{M\}/g, names.master)
      .replace(/\{heart\}/g, '❤'),
    names.addr,
  );
}

/**
 * K904（菲娅 · EX 角色层）新增 play 的专属口上。
 * 文案表与 K19 共用，见文件头。
 * @param {(n: number) => number} [rand] 随机源（由 `kojo_message_com_904` 注入）
 * @returns {Promise<number>} 1 = 本批指令、已出词；0 = 不是本批指令
 */
async function kojo_newplay_904(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const selectcom = era_flag.selectcom;
  const table = resolve_anatomy_entry(selectcom, resolve_bath_entry(selectcom, PLAY[selectcom]));
  if (!table) {
    return 0;
  }
  const target = era_flag.target;
  const attached =
    era.get(`talent:${target}:85`) === 1 || era.get(`talent:${target}:76`) === 1;
  const mark2 = era.get(`mark:${target}:2`) || 0;
  const names = {
    target: chara_callname(target),
    player: chara_callname(era_flag.player),
    master: chara_name(0),
    // 按圣经阶梯：屈服 Lv3 及陷落称「主人」，Lv2 称「魔王大人」，其余称「你」。
    addr: attached || mark2 >= 3 ? '主人' : mark2 === 2 ? '魔王大人' : '你',
  };
  const slot = SLOT[selectcom];
  const state = era.get(`cflag:${target}:${slot}`) || 0;
  const open = game.kojo.口上开关;
  const speak = async (lines) => {
    for (const line of lines) {
      await era.printAndWait(fill(line, names));
    }
  };
  // 初回：**整段播**（一次性里程碑，刻意不随机）
  const first_pool = state === 0 ? resolve_first_pool(table.first, target, selectcom) : null;
  if (first_pool) {
    era.set(`cflag:${target}:${slot}`, 1);
    await speak(first_pool);
    await emit_fia_bath_flush_line(target, selectcom, rand_n, names);
    await emit_fia_com74_drip_line(target, selectcom, rand_n, names);
    return 1;
  }
  // 六档判据：与 K19 / thicken 同一套纯函数
  const tier = pick_tier(
    era.get(`talent:${target}:76`) === 1,
    era.get(`talent:${target}:85`) === 1,
    era.get(`mark:${target}:2`) || 0,
  );
  if (state >= tier && open !== 2) {
    await emit_fia_bath_flush_line(target, selectcom, rand_n, names);
    await emit_fia_com74_drip_line(target, selectcom, rand_n, names);
    return 1;
  }
  const lines = pool_for(table.tiers, tier);
  if (lines) {
    const lastIdx = era.get(`cflag:${target}:${LAST_VARIANT_SLOT}`) || 0;
    const { lines: one, index } = pick_variant(lines, rand_n, lastIdx);
    await speak(one);
    era.set(`cflag:${target}:${LAST_VARIANT_SLOT}`, index);
  }
  era.set(`cflag:${target}:${slot}`, tier);
  await emit_fia_bath_flush_line(target, selectcom, rand_n, names);
  await emit_fia_com74_drip_line(target, selectcom, rand_n, names);
  return 1;
}

module.exports = { PLAY, SLOT, URETHRA_TIERS, LAST_VARIANT_SLOT, kojo_newplay_904 };
