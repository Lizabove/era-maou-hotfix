/**
 * @file 葵希罗（34）口上事件：狂王死后余波 / 妊娠 / 生产（2026-10-23 第三批）。
 *
 * 触发：她已在据点、且狂王线走的是胜利（`route_34 === 10`）。
 * 每日由 `event/event-endcheck.js` 的 `run_endcheck()` 调一次。
 *
 * 防重：`portcflag:34:k34_*`（yml/PortCFlag.yml 6-11），不用 cflag 202-204
 * 那组（K7 的助手状态在用）。
 *
 * 台词口径：逆来顺受、没主见、话少；不比较狂王、不评价魔王、不提要求。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { with_style } = require('#/utils/text-style');

const DOUBLE = 34;

const pf = (name) => era.get(`portcflag:${DOUBLE}:${name}`) || 0;
const set_pf = (name, v) => era.set(`portcflag:${DOUBLE}:${name}`, v);

/**
 * 一次性的余波/妊娠/生产事件。
 * @returns {Promise<void>}
 */
async function k34_daily() {
  if (!era.getAddedCharacters().includes(DOUBLE)) return;
  const r34 = era_flag.route_34 || 0;
  if (r34 !== 10 && r34 !== 11) return; // 狂王还没被打倒（10=刚胜 / 11=END15_1已播）

  // ① 空王座独白（接 END15_1 结尾“还在地牢里”）
  if (pf('k34王座独白') === 0) {
    set_pf('k34王座独白', 1);
    await with_style('narrative', async () => {
      era.println();
      era.drawLine();
      era.print('狂王的王座还留在那里，没有人坐。');
      era.print('葵希罗站在阶下，看了很久。');
      era.print('「他以前就坐在这里……现在空了。」');
      await era.waitAnyKey();
      era.print('「我不知道该做什么。您说，我就做。」');
      era.print('她转过身来，细长红眼很安静。');
      await era.waitAnyKey();
    });
    return;
  }

  // ①b 狂王残党寄来的旧影像（一次性；不是“她被人看”，是她看自己）
  if (pf('k34旧影像') === 0) {
    set_pf('k34旧影像', 1);
    await with_style('narrative', async () => {
      era.println();
      era.drawLine();
      era.print('据点门口放着一个旧水晶球，没有署名。');
      era.print('葵希罗拿起来，看了一眼就停住了。');
      era.print('影像里是她——蓝发、红眼，坐在狂王旁边。');
      await era.waitAnyKey();
      era.print('「这个……是我。」');
      era.print('「不对。是他做出来的另一个我。」');
      await era.waitAnyKey();
      era.print('「他死了，这东西还在被人传来传去。」');
      era.print('她把水晶球放回你手里。');
      era.print('「您要留着吗。留着也好。」');
      await era.waitAnyKey();
    });
    return;
  }

  // ② 妊娠确认（TALENT:153 妊娠）
  if ((era.get(`talent:${DOUBLE}:153`) || 0) !== 0 && pf('k34妊娠确认') === 0) {
    set_pf('k34妊娠确认', 1);
    await with_style('narrative', async () => {
      era.println();
      era.drawLine();
      era.print('葵希罗把手放在小腹上，过了一会儿才开口。');
      era.print('「……有了。」');
      era.print('「我不知道该怎么办。您说留下，我就留下。」');
      await era.waitAnyKey();
    });
  }

  // ③ 生产（xp:60 生育经验增加 → 演一次）
  const exp = era.get(`exp:${DOUBLE}:60`) || 0;
  // 快照存 exp+1：0 = 还没初始化（存档里字段就是 0），避免“初值 0”被当成
  // 已初始化、导致第一次生产永远检测不到。
  const snapshot = pf('k34生育经验快照');
  if (snapshot === 0) {
    set_pf('k34生育经验快照', exp + 1);
    return;
  }
  if (exp + 1 > snapshot) {
    set_pf('k34生育经验快照', exp + 1);
    if (pf('k34生产确认') === 0) {
      set_pf('k34生产确认', 1);
      await with_style('narrative', async () => {
        era.println();
        era.drawLine();
        era.print('孩子生下来了。');
        era.print('葵希罗抱着襁褓，低头看了很久。');
        era.print('「……长得不像他。」');
        await era.waitAnyKey();
        era.print('「也不像我。」');
        era.print('「这样也好。您要看看吗。」');
        await era.waitAnyKey();
      });
    }
  }
}

module.exports = { k34_daily };
