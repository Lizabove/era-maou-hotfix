/**
 * @file 据点日常剧情池（2026-10-24 日常剧情加厚 · A 类）：A1 好感里程碑请安 +
 *   A2 定线次晨小剧场（工位 1 落点，主工位代笔，结构与语感对齐兄弟模块）。
 *
 * == 挂载点 ==
 *
 * 经 `event/daily-scenes.js` 注册制分发器进 `run_event_newday()` 晨间段尾
 * （晨间三件之后、主线监测之前），每日一次。装载期自注册两场：
 * `register('好感里程碑', …)` 先、`register('定线次晨', …)` 后。
 * 公开入口最外层 try/catch 兜底，异常绝不上抛。
 *
 * == A1 好感里程碑请安 ==
 *
 *   - 候选：名册 cid>0、存活（base:0 > 0）、据点待机（cflag:1 == 0）；
 *   - 门槛：好感 cflag:2 跨 2000 / 5000 / 10000，位掩码
 *     portcflag:{cid}:日常好感里程碑（bit0/bit1/bit2）记「贺过」；
 *   - 本次新跨过的门槛中随机抽一人演一段晨间请安（一次晨间至多一人），
 *     演后把该角色**所有**新跨门槛的位一并记上（ occasion 同一个早晨，
 *     不分两天各演一次）；未抽中者不记位，次日自然重试；
 *   - 内容按她的状态分三支：带【爱慕】亲近自然、带【淫乱】大胆黏人、
 *     两者皆无则拘谨道谢；
 *   - 校准位 bit3（值 8）：旧档第一次见到该角色时，把已跨过的门槛直接
 *     记成「贺过」、不演——否则旧档升到过 10000 好感的人会在装上本模块
 *     的第一个早晨挤成一串请安。之后新跨的门槛照常触发。
 *
 * == A2 定线次晨小剧场 ==
 *
 *   - 快照对比：portcflag:{cid}:日常素质快照 存昨日素质态
 *     （爱慕?1:0)+(淫乱?1:0)*2（0-3）；今晨重算 cur，新增的位且
 *     portcflag:{cid}:日常定线已演 对应位未记 → 演「成型次晨」一段
 *     （爱慕/淫乱各两变体，rand 掷一），每角色每素质一次；
 *   - 演后快照更新为 cur、已演位记上。同一晚两个素质一起新增时只演
 *     爱慕一段、两位一并记上（同一个早晨演两段定型戏太挤，取舍写明）；
 *   - cur 比 prev 少位（实验室互换或事件清素质）只更新快照，不演；
 *   - 校准位 日常定线已演 bit3（值 8）：旧档第一次见到该角色时把快照
 *     对齐到当前、不演（已有爱慕/淫乱多时的角色不补演）。
 *
 * == 口上口径 ==
 *
 * 直接引语只给十一名有专属口上的角色（17 玛奥 k5 / 20 金红桃 k7 /
 * 21 银黑桃 k8 / 22 黑方片 k9 / 23 白梅花 k10 / 24 莉莉 k11 /
 * 31 琼 k901 / 32 普林希斯 k902 / 33 嘉德 k903 / 34 葵希罗 k34 / 35 菲娅 k19），
 * 自称/称呼/口癖以各口上文件既有正文为准；无专属口上的角色走旁白转述。
 *
 * 文案红线：破折号零、冒号引导零、无「不是A而是B」、无排比腔、
 * 无开发腔词；场景只做演出，不动经济与数值。
 */

'use strict';

const era = require('#/era-electron');
const { with_style } = require('#/utils/text-style');
const { chara_callname } = require('#/utils/callname-utils');
const { register } = require('#/event/daily-scenes');
const { log_caught_error } = require('#/utils/safe-catch');

/** 素质号：爱慕 / 淫乱（event-endcheck.js 定线口径同源） */
const TALENT_LOVE = 85;
const TALENT_LEWD = 76;

/** A1 门槛与掩码位 */
const MILESTONES = [
  { at: 2000, bit: 1 },
  { at: 5000, bit: 2 },
  { at: 10000, bit: 4 },
];
const MILESTONE_CAL_BIT = 8; // 校准位：旧档首见不补演
const milestone_key = (cid) => `portcflag:${cid}:日常好感里程碑`;

/** A2 快照 / 已演位 */
const SNAP_CAL_BIT = 8; // 校准位：旧档首见不补演
const snap_key = (cid) => `portcflag:${cid}:日常素质快照`;
const line_done_key = (cid) => `portcflag:${cid}:日常定线已演`;

const get0 = (k) => era.get(k) || 0;
const default_rand = (n) => Math.floor(Math.random() * n);
const pick = (list, rand) => list[rand(list.length)];

/** 有专属口上的十二人（VOICE/GREET 台词库的键）；其余角色走旁白转述 */
const VOICE_CIDS = new Set([17, 20, 21, 22, 23, 24, 31, 32, 33, 34, 35, 37]);

/** 据点候选池（daily-living-scenes 同款）：cid>0、存活、待机 */
function standby_roster() {
  const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
  return added.filter(
    (cid) =>
      cid > 0 &&
      get0(`base:${cid}:0`) > 0 &&
      get0(`cflag:${cid}:1`) === 0 &&
      get0(`cflag:${cid}:1710`) < 400 &&
      get0(`cflag:${cid}:1802`) < 1 &&
      get0(`cflag:${cid}:9392`) === 0,
  );
}

/* ════════════════════ A1 好感里程碑请安 ════════════════════ */

/**
 * 九名专属口上角色的请安台词。state：love 爱慕 / lewd 淫乱 / plain 无。
 * 口癖对齐 daily-living-scenes.js 的 VOICE 库（同语料出处）。
 */
const GREET_VOICE = {
  17: {
    love: '「呐，早啊。今天的粥我多熬了会儿，快趁热尝尝？」',
    lewd: '「……昨晚的话我可没白说，你可别装糊涂。」',
    plain: '「喂，一直没正经说过，谢你留我在城里。」',
  },
  20: {
    love: '「啊啦，魔王大人起得这么早？茶温刚合适呢。」',
    lewd: '「呵呵，昨晚梦里可没少折腾呢，魔王大人。」',
    plain: '「……道谢的话我只说这一回，你听着便是。」',
  },
  21: {
    love: '「哼，别多想，我只是巡完南墙顺路放碗粥而已。」',
    lewd: '「一大早盯什么盯……想动手就直说，少拐弯抹角。」',
    plain: '「少得意，只是顺手多盛了一碗，别自作多情。」',
  },
  22: {
    love: '「早啊，魔王大人。演武场我刚巡过一圈，石板铺好了。」',
    lewd: '「昨晚没睡踏实。今晚可别想早早收场。」',
    plain: '「……谢了。别笑，我话就这么直。」',
  },
  23: {
    love: '「早安，魔王大人。今天的人家状态好得能多画两张阵图。」',
    lewd: '「呵呵，人家昨晚记了新数据，要不要凑近点看？」',
    plain: '「……刚好路过西塔而已，顺便道声谢。」',
  },
  24: {
    love: '「魔王大人早安。姐姐熬了热粥，趁热喝一碗吧。」',
    lewd: '「魔、魔王大人早……昨晚抱那么紧，腿都还发软呢。」',
    plain: '「早。谢谢你一直照看着玛奥和我。」',
  },
  33: {
    love: '「本宫特意来瞧你醒了没有♪ 嗯，气色尚可。」',
    lewd: '「哼，昨晚本宫还没尽兴呢，今晚记得补上♪」',
    plain: '「今日的茶本宫亲手斟，你受着便是。」',
  },
  34: {
    love: '「早啊，小鬼。怎么，还没睡醒就开始发愣了？」',
    lewd: '「昨晚还算痛快。今晚接着比一场？」',
    plain: '「……道谢就算了。别挡路，魔王。」',
  },
  35: {
    love: '「主人早安。今天菲娅也想一直跟在你身边。」',
    lewd: '「主人……早上风好冷，能不能再靠一会儿。」',
    plain: '「主人……谢谢你没有把菲娅赶出城堡。」',
  },
  31: {
    // 琼（K901）：端庄敬语，克制短句，称「您」
    love: '「……早安。今日第一句祷告，是为您念的。」',
    lewd: '「……昨晚多喝了杯茶。今晚什么时候松开，由您定。」',
    plain: '「……谢谢您收留我。话虽短，心意是真的。」',
  },
  32: {
    // 普林希斯（K902）：古龙皇女，自称「我/普林希斯」，坦率冷静
    love: '「早。古龙向来醒得早，我顺路来确认你在。」',
    lewd: '「早。昨晚龙血还没退干净，今晚继续。」',
    plain: '「你的手不重。普林希斯承这个情。」',
  },
  37: {
    // 露露姆（K905）：498 岁上位魅魔女仆长，称「您/魔王大人」
    love: '「早安，魔王大人。茶温正好，您刚醒先润润喉♪」',
    lewd: '「您昨晚闹太狠了……今早尾巴都还发软呢。」',
    plain: '「魔王大人早安。走廊已经清扫妥当啦。」',
  },
};

/** 无专属口上角色的请安走旁白转述 */
const GREET_FALLBACK = {
  love: (n) => `${n}把早膳摆到你手边，说今天先听你吩咐，说完自己先笑了。`,
  lewd: (n) => `${n}凑得比平日近了半步，道早安的时候尾音拖得很长。`,
  plain: (n) => `${n}在门口站了半晌，把一句道谢翻来覆去说了三遍才说囫囵。`,
};

/** 请安的开场旁白（三支各两变体） */
const GREET_OPEN = {
  love: [
    (n) => `天刚亮，${n}已经候在廊下了，见你出来，眉眼松了松。`,
    (n) => `${n}端着东西在门口站了一会儿，听见动静就迎了上来。`,
  ],
  lewd: [
    (n) => `${n}堵在你晨起的路上，看那架势多半是故意的。`,
    (n) => `你一睁眼，${n}就坐在床沿，不知道看了你多久。`,
  ],
  plain: [
    (n) => `${n}在门口探头探脑好一阵，被你叫住了才进来。`,
    (n) => `${n}磨蹭到你放下手里的东西，才小声开了口。`,
  ],
};

/** 请安的收尾旁白 */
const GREET_CLOSE = [
  '说完她行了一礼，脚步轻快地退了出去，院里的动静照旧。',
  '晨光从门缝里斜进来，她退下去的时候，背影比来时松快不少。',
];

/**
 * A1 好感里程碑请安：新跨门槛者中抽一人，一段请安，至多一人。
 * @param {(n: number) => number} [rand] RAND 源
 */
async function milestone_greeting(rand = default_rand) {
  try {
    const cands = [];
    for (const cid of standby_roster()) {
      const favor = get0(`cflag:${cid}:2`);
      let mask = get0(milestone_key(cid));
      if (!(mask & MILESTONE_CAL_BIT)) {
        // 校准：旧档首见，把已跨的门槛记成贺过，不演
        let calibrated = MILESTONE_CAL_BIT;
        for (const m of MILESTONES) {
          if (favor >= m.at) calibrated |= m.bit;
        }
        era.set(milestone_key(cid), calibrated);
        continue;
      }
      let fresh = 0;
      for (const m of MILESTONES) {
        if (favor >= m.at && !(mask & m.bit)) fresh |= m.bit;
      }
      if (fresh) cands.push({ cid, fresh });
    }
    if (cands.length === 0) return false;
    const hit = cands[rand(cands.length)];
    const love = get0(`talent:${hit.cid}:${TALENT_LOVE}`) > 0;
    const lewd = get0(`talent:${hit.cid}:${TALENT_LEWD}`) > 0;
    const state = lewd && !love ? 'lewd' : love ? 'love' : 'plain';
    const n = chara_callname(hit.cid) || '她';
    await with_style('narrative', async () => {
      era.println();
      era.drawLine();
      era.print(pick(GREET_OPEN[state], rand)(n));
      await era.waitAnyKey();
      const bank = GREET_VOICE[hit.cid];
      if (bank && bank[state]) {
        era.print(bank[state]);
      } else if (get0(`ex_talent:${hit.cid}:2`) !== 0) {
        const CHILD_GREET = {
          love: `「${(era.get('talent:0:122') || 0) !== 0 ? '父王大人' : '母后大人'}早安❤ ${n}今天一睁眼就想见到您，早膳已经替您温好啦♪」`,
          lewd: `「${(era.get('talent:0:122') || 0) !== 0 ? '父王大人' : '母后大人'}早安……昨晚被您疼爱过的地方还热乎乎的，今晚还要继续教导${n}哦❤」`,
          plain: `「${(era.get('talent:0:122') || 0) !== 0 ? '父王大人' : '母后大人'}早安！身为您的直属血脉，${n}今天也会努力为您分忧的！」`,
        };
        era.print(CHILD_GREET[state]);
      } else {
        era.print(GREET_FALLBACK[state](n));
      }
      era.print(pick(GREET_CLOSE, rand));
      await era.waitAnyKey();
    });
    // 演后把该角色所有新跨门槛的位一并记上（同一个早晨的 occasion）
    const lowest_bit = hit.fresh & -hit.fresh;
    era.set(milestone_key(hit.cid), get0(milestone_key(hit.cid)) | lowest_bit);
    return true;
  } catch (_) {
    /* 增益层兜底：请安演不成不算事故 */
    log_caught_error('event/daily-milestone-scenes:milestone_greeting', _);
    return false;
  }
}

/* ════════════════════ A2 定线次晨小剧场 ════════════════════ */

/** 定型次晨的开场（爱慕/淫乱各两变体，前段旁白） */
const LINE_OPEN = {
  love: [
    (n) => `昨夜之后，${n}有些不一样了。今早她来得比谁都早，把你的外袍刷得干干净净，时不时偷看你的脸色。`,
    (n) => `${n}端着水盆进来，走到一半停住，脸上飞快地红了一层，盆沿被指节叩了叩。`,
  ],
  lewd: [
    (n) => `${n}今早的精神好得过了头，屋里屋外转了两圈，最后凑到你耳边压低了声音。`,
    (n) => `${n}咬着发梢把早膳摆好，摆完却不走，指尖在桌沿上轻轻敲着。`,
  ],
};

/** 定型次晨的台词（爱慕/淫乱各两变体） */
const LINE_VOICE = {
  love: [
    (n) => `「……我对你的心思，藏不住了。」`,
    (n) => `「那个……从昨夜起，心里就多了点东西。你知道就好。」`,
  ],
  lewd: [
    (n) => `「昨夜的事我还在想。晚上有空？」`,
    (n) => `「……我如今离不得这个了。你得负责。」`,
  ],
};

/** 无专属口上角色的定型次晨收尾旁白 */
const LINE_FALLBACK = {
  love: (n) => `${n}把话说了一半就低头去了，手里的活计做得比哪天都仔细。`,
  lewd: (n) => `${n}说完自己先笑了，目光黏在你身上，直到你应了一声才退开。`,
};

/**
 * A2 定线次晨小剧场：快照对比，新增素质的次晨演一段，每素质一次。
 * @param {(n: number) => number} [rand] RAND 源
 */
async function line_morning(rand = default_rand) {
  try {
    for (const cid of standby_roster()) {
      const love = get0(`talent:${cid}:${TALENT_LOVE}`) > 0;
      const lewd = get0(`talent:${cid}:${TALENT_LEWD}`) > 0;
      const cur = (love ? 1 : 0) + (lewd ? 2 : 0);
      const prev = get0(snap_key(cid));
      const done = get0(line_done_key(cid));
      if (!(done & SNAP_CAL_BIT)) {
        // 校准：旧档首见，把快照对齐到当前，不演
        era.set(snap_key(cid), cur);
        era.set(line_done_key(cid), done | SNAP_CAL_BIT);
        continue;
      }
      const added = cur & ~prev; // 昨夜新增的素质位
      // 只演「新增且没演过」的位；全部演过（含旧档校准后的重复获得）只刷快照
      const pending = added & ~done & 3;
      if (!pending) {
        if (cur !== prev) era.set(snap_key(cid), cur); // 含回退：快照跟随现实
        continue;
      }
      // 两个素质同晚新增时只演爱慕一段，两位一并记上（取舍见文件头）
      const which = pending & 1 ? 'love' : 'lewd';
      const n = chara_callname(cid) || '她';
      await with_style('narrative', async () => {
        era.println();
        era.drawLine();
        era.print(pick(LINE_OPEN[which], rand)(n));
        await era.waitAnyKey();
        const bank = GREET_VOICE[cid];
        if (bank && VOICE_CIDS.has(cid)) {
          era.print(pick(LINE_VOICE[which], rand)(n));
        } else {
          era.print(LINE_FALLBACK[which](n));
        }
        await era.waitAnyKey();
      });
      era.set(snap_key(cid), cur);
      era.set(line_done_key(cid), done | added);
      return true; // 一次晨间至多演一人
    }
    return false;
  } catch (_) {
    /* 增益层兜底：定型次晨演不成不算事故 */
    log_caught_error('event/daily-milestone-scenes:line_morning', _);
    return false;
  }
}

module.exports = { milestone_greeting, line_morning };

// ── 自注册（A1 先于 A2；放在 module.exports 之后，装载期即入池） ──
register('好感里程碑', milestone_greeting, { slot: 'morning', interactive: false, priority: 100, group: 'milestone', key: '好感里程碑' });
register('定线次晨', line_morning, { slot: 'morning', interactive: false, priority: 100, group: 'milestone', key: '定线次晨' });
