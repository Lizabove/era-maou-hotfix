/**
 * @file 葵希罗（34）口上事件：狂王死后余波 / 妊娠 / 生产（2026-10-23 第三批）。
 *
 * 触发：她已在据点、且狂王线走的是胜利（`route_34 === 10`）。
 * 每日由 `event/event-endcheck.js` 的 `run_endcheck()` 调一次。
 *
 * 防重：`portcflag:34:k34_*`（yml/PortCFlag.yml 6-11），不用 cflag 202-204
 * 那组（K7 的助手状态在用）。
 *
 * 台词口径：满级抖S疯批狂王替身，无所谓生死、看戏乐子人，零卑微敬语。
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
      era.print('狂王城的正殿已经清空，只剩高台那张石椅还摆在原处。');
      era.print('葵希罗踩着台阶走上去，用靴尖踢了踢扶手，嗤笑出声。');
      era.print('「那老东西以前天天摆着谱坐在这儿，结果还不是说没就没了。」');
      await era.waitAnyKey();
      era.print('「怎么，魔王，你也打算让我站阶下听候发落？那可太无聊了。」');
      era.print('她转过身，细长红眼亮得带刺，丝毫没有阶下囚的自觉。');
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
      era.print('据点门前不知被谁搁了一枚旧水晶球，没留半个字。');
      era.print('葵希罗随手抛起来接住，瞥见里头晃动的画面，眉梢挑高了半分。');
      era.print('晶球里映着她从前的影子，蓝发披散，正端坐在狂王身侧充门面。');
      await era.waitAnyKey();
      era.print('「啧，狂王那帮残党还挺怀旧。」');
      era.print('「拿我当挡刀的耗材用完就算了，人都死了还要把旧影像寄过来恶心人。」');
      await era.waitAnyKey();
      era.print('「你打算留着当战利品，还是现在让我捏碎？」');
      era.print('她把水晶球往你手里一抛，笑得满不在乎。');
      era.print('「留着也行，回头摆在床头当乐子。」');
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
      era.print('葵希罗单手按在小腹上，沉默片刻，忽然低低笑了一声。');
      era.print('「……有了。」');
      era.print('「别摆出那种表情啊，魔王。既然怀上了你的种，我倒要看看能生出个什么怪物来。」');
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
        era.print('孩子平安落了地。');
        era.print('葵希罗单臂托着襁褓，低头端详了一会儿，眼底闪过一丝少见的兴味。');
        era.print('「……哼，长得半点不像狂王那老东西。」');
        await era.waitAnyKey();
        era.print('「倒是有几分你我混在一起的狠劲。」');
        era.print('「还傻站着干嘛，魔王？过来抱抱看。」');
        await era.waitAnyKey();
      });
    }
  }
}

module.exports = { k34_daily };
