/**
 * @file 据点日常剧情池 A4：孕期小剧场（2026-10-24 日常剧情加厚）。
 *
 * 触发与扫描口径（自管触发，注册进 daily-scenes 后由晨间链每日调一次）：
 *   - 逐名册（cid>0）：（TALENT:153 妊娠 或 TALENT:154 育儿中）且 CFLAG:110
 *     出産日有值。产后一档落在育儿期，只认 153 会永远够不着（正常生产的
 *     当晚 153 清零、154 置位，110 要到产后第五夜 child_care_depart 里的
 *     n_reset_status 才清）；育儿期其余各日没有档位命中，等于不给 154 加
 *     每日场景（换日链的播报块已每日一行，event-nextday.js 尾段）。
 *   - 角色 0（魔王）跳过；CFLAG:1 == 9（被狂王带走）者跳过（人不在据点，
 *     该支的生产走 system/ntr.js 的 ntr_child_birth，叙事另有其主）。
 *
 * 四档（对换日链播报那一行字补成段；那边的字在夜里，这边在晨间）：
 *   bit0 临月  出産日前三日命中，前两日留作顺延重试窗（窗在临产前日关闭）
 *   bit1 前夜  出産日前一日（单日窗口，错过即弃，次晨由生产档接手）
 *   bit2 生产  出産日当日。纯叙事，收在母子平安上；生育经验 exp:60 的
 *          写入是既有系统的事（chara-pregnancy.js ninsin_reach_day），
 *          这里不碰任何结算
 *   bit3 产后  出産日后五日（单日窗口，当夜育儿结束、出産日清零）
 *
 * 防重：portcflag:{cid}:日常孕产掩码（yml/PortCFlag.yml id 24），各档只演
 * 一次、演过即记位。一次晨间至多演一人：同晨命中多于一人时 rand 抽一，
 * 其余不记位，窗口未关者（临月窗两日）次日自然重试，单日窗口错过的档
 * 只此一遭。
 *
 * 避让：葵希罗（34）在狂王线胜利（route_34 == 10）时，她的妊娠确认与
 * 生产段由专属事件接管（event-k34.js 的 exp:60 快照检测，在主线监测链
 * 每日调、生产的翌晨触发）——本模块对她的生产档只记位不演，免得同一场
 * 生产连着两天演两套。她不在队或 route_34 非 10 时仍由本模块照常演出。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { with_style } = require('#/utils/text-style');
const { chara_callname } = require('#/utils/callname-utils');
const { register } = require('#/event/daily-scenes');
const { log_caught_error } = require('#/utils/safe-catch');

/** 防重掩码的 portcflag 键（yml/PortCFlag.yml id 24） */
const MASK_KEY = '日常孕产掩码';

/** 葵希罗。狂王线胜利时她的生产叙事归 event-k34.js */
const K34 = 34;

/** 爱慕（talent:cid:85）：临月一档按它分软硬两种语气 */
const TALENT_LOVE = 85;

function default_rand(n) {
  return Math.floor(Math.random() * n);
}

function mask_of(cid) {
  return era.get(`portcflag:${cid}:${MASK_KEY}`) || 0;
}

// ── 四段正文（只演出，不结算） ──

/** 临月（带爱慕者）：身重的一天，语气软 */
async function scene_reach_soft(name) {
  era.print(`${name}挺着肚子在房间里挪动，走几步就要扶一下桌沿。`);
  era.print('她坐下之前先用手撑住椅子，再慢慢把自己放进去。');
  era.print('她朝你招招手，把你的手拉过去贴在肚子上，那里轻轻动了一下。');
  await era.waitAnyKey();
  era.print(`「最近孩子安静多了。大概是住得挤，转不开身了。」`);
  await era.waitAnyKey();
}

/** 临月（其余）：身重的一天，语气平实 */
async function scene_reach_plain(name) {
  era.print(`${name}扶着腰在走廊里挪动，走几步就要停下来歇一歇。`);
  era.print('上台阶的时候她抓住栏杆，半天才挪完三级。');
  await era.waitAnyKey();
  era.print(`「……动得少了。这几天就该生了吧。」`);
  era.print('说完她不再开口，扶着腰慢慢走远了。');
  await era.waitAnyKey();
}

/** 前夜：紧张的一晚 */
async function scene_eve(name) {
  era.print(`这一晚${name}屋里的灯亮到很晚，隔着门都听得见翻身的声音。`);
  await era.waitAnyKey();
  era.print('「……您也还没睡吗。」');
  era.print('又过了一阵，屋里才静下来。');
  await era.waitAnyKey();
}

/** 生产：临盆到落草，收在母子平安（纯叙事，不做任何结算） */
async function scene_birth(name) {
  era.print('生产的动静从半夜开始，天快亮的时候才停下来。');
  era.print('那间屋子的灯亮了一整夜，守在外面的人谁也没有合眼。');
  era.print('孩子哭出声的时候，屋里屋外都松了一口气。');
  await era.waitAnyKey();
  era.print(`${name}抱着襁褓，脸色苍白，声音却很稳。`);
  era.print('「您听，哭得多有力气。母子都平安。」');
  await era.waitAnyKey();
}

/** 产后：下床走动，恢复的头几天 */
async function scene_after(name) {
  era.print(`${name}扶着墙慢慢走了一圈，脚步还有些虚，人却精神了不少。`);
  era.print('孩子睡在里侧的褥子上，她走两步就要回头看一眼。');
  await era.waitAnyKey();
  era.print('「走两步就累。不过比起前几天，已经好太多了。」');
  await era.waitAnyKey();
}

/** 档位名到正文的路由 */
const SCENE_BODY = {
  reach_soft: scene_reach_soft,
  reach_plain: scene_reach_plain,
  eve: scene_eve,
  birth: scene_birth,
  after: scene_after,
};

/**
 * 晨间扫描：至多演一人。签名与注册器契约一致（rand 由分发器注入）。
 * @param {(n: number) => number} [rand] RAND 源
 * @returns {Promise<void>}
 */
async function daily_pregnancy_scenes(rand = default_rand) {
  try {
    const day = era_flag.day_count || 0;
    const cands = [];
    for (const cid of era.getAddedCharacters() || []) {
      if (!(cid > 0)) continue; // 角色 0（魔王）不受孕
      const pregnant = (era.get(`talent:${cid}:153`) || 0) !== 0;
      const nursing = (era.get(`talent:${cid}:154`) || 0) !== 0;
      if (!pregnant && !nursing) continue;
      const due = era.get(`cflag:${cid}:110`) || 0;
      if (!due) continue; // 没有出産日（尚未落定）不演
      const st = era.get(`cflag:${cid}:1`) || 0;
      if (st === 2 || st === 8 || st === 9 || st === 12 || st === 13 || st === 14 || st === -1) continue; // 侵攻敌军/示众/被狂王带走/远征/总督/堡垒镇守/已除名跳过
      const mask = mask_of(cid);
      // 临月：前三日命中，前两日留作顺延重试（四档窗口两两错开，
      // 一人一晨至多落进一档）
      if (
        !(mask & 1) &&
        pregnant &&
        (day === due - 3 || day === due - 2)
      ) {
        const soft = (era.get(`talent:${cid}:${TALENT_LOVE}`) || 0) !== 0;
        cands.push({ cid, bit: 1, kind: soft ? 'reach_soft' : 'reach_plain' });
      }
      // 前夜
      if (!(mask & 2) && pregnant && day === due - 1) {
        cands.push({ cid, bit: 2, kind: 'eve' });
      }
      // 生产：K34 狂王线胜利时生产叙事归 event-k34.js（翌晨触发），
      // 这里只记位不演
      if (!(mask & 4) && pregnant && day === due) {
        if (cid === K34 && (era_flag.route_34 || 0) === 10) {
          era.set(`portcflag:${cid}:${MASK_KEY}`, mask | 4);
          continue;
        }
        cands.push({ cid, bit: 4, kind: 'birth' });
      }
      // 产后（当夜育儿结束、出産日清零，单日窗口）
      if (!(mask & 8) && day === due + 5) {
        cands.push({ cid, bit: 8, kind: 'after' });
      }
    }
    if (cands.length === 0) return false;
    let pick = rand(cands.length);
    if (!(pick >= 0) || pick >= cands.length) pick = 0; // 注入源越界兜底
    const hit = cands[pick];
    // 先记位再演：演出中途异常也不至于晨晨重试同一段
    era.set(`portcflag:${hit.cid}:${MASK_KEY}`, mask_of(hit.cid) | hit.bit);
    const name = chara_callname(hit.cid) || '她';
    await with_style('narrative', async () => {
      era.println();
      era.drawLine();
      await SCENE_BODY[hit.kind](name);
    });
    return true;
  } catch (_) {
    /* 增益层兜底：孕期小剧场绝不上抛打断晨间链 */
    log_caught_error('event/daily-pregnancy-scenes:daily_pregnancy_scenes', _);
    return false;
  }
}

register('孕期小剧场', daily_pregnancy_scenes, { slot: 'morning', interactive: false, priority: 100, group: 'milestone', key: '孕期小剧场' });

module.exports = { daily_pregnancy_scenes };
