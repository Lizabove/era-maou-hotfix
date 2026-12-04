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
      get0(`cflag:${cid}:1`) === 0,
  );
}

/* ════════════════════ A1 好感里程碑请安 ════════════════════ */

/**
 * 九名专属口上角色的请安台词。state：love 爱慕 / lewd 淫乱 / plain 无。
 * 口癖对齐 daily-living-scenes.js 的 VOICE 库（同语料出处）。
 */
const GREET_VOICE = {
  17: {
    love: '「呐，早上好……今天的粥我多熬了一会儿，您尝尝看？」',
    lewd: '「呐……昨夜的话我不是随口说的。您要是不当真，我就再说一遍。」',
    plain: '「呐，那个……一直没正经说过。谢谢您收留我。就这么一句，我说完啦。」',
  },
  20: {
    love: '「哟，起得挺早啊您……嗯？没什么，就是想看看您醒着的样子。」',
    lewd: '「早啊您……梦里可没少闹腾吧？瞧这耳根红的。」',
    plain: '「……行了行了，别用那种眼神看我。谢字我说了，就这一回。」',
  },
  21: {
    love: '「哼，我可没有特意来请安……路过，顺路而已。粥放桌上了。」',
    lewd: '「呵，一大早就这样盯着我看……想做什么，直说。」',
    plain: '「谁要谢你……只是这顿早饭，我替你也盛了一份，别多想。」',
  },
  22: {
    love: '「呐～您昨夜睡得好吗？我数着更声等到天亮哦？」',
    lewd: '「呐～夜里一个人睡不着的时候，我会想您想到咬被子哦～」',
    plain: '「呐……那个，谢谢你。说完啦，别笑～」',
  },
  23: {
    love: '「嘻嘻，人家给您问安来啦……嗯，今天也想一直看着您。」',
    lewd: '「嘻嘻，人家昨夜梦见了什么，凑近点，附耳告诉你～」',
    plain: '「人家……人家就是路过！嗯，还有，谢谢您。」',
  },
  24: {
    love: '「魔王大人早安……姐姐今天早起替您熬了热粥，趁热尝尝看好吗？」',
    lewd: '「魔、魔王大人早安……昨晚被您抱得那么紧，姐姐到现在腿还有点发软呢……」',
    plain: '「早安……我是来送早饭的。谢谢您一直照顾玛奥和我。」',
  },
  33: {
    love: '「本宫来瞧瞧您醒了没有～♪ 嗯，气色尚可，本宫就放心了。」',
    lewd: '「本宫一夜无梦……嗯～你若是不信，可以亲自查证哦？」',
    plain: '「本宫不惯着说谢字……今日的茶，本宫亲手斟，你受着便是。」',
  },
  34: {
    love: '「……早。您醒了。就好。」',
    lewd: '「……昨夜，梦见了您。就这样。」',
    plain: '「……谢谢。三个字，都给您。」',
  },
  35: {
    love: '「主人早安……那个，我今天，想一直跟着您的说。」',
    lewd: '「主人……早上的被窝，好冷的说……可以、可以过去吗？」',
    plain: '「主人……我一直、一直很感激的说……嗯，说出来了。」',
  },
  31: {
    // 琼（K901）：软糯请求式，省略号，称「您」
    love: '「……早安。今天的第一句祷告，为您念的。……请不要笑话我。」',
    lewd: '「……昨夜的事，我还没有想明白。……但也没有想躲开。就是这样。」',
    plain: '「……谢谢您收留我。话只有一句，心意是真的。」',
  },
  32: {
    // 普林希斯（K902）：自称写死「本小姐」，龙族姿态，傲娇龙姬
    love: '「本小姐来道早安。……别多想，龙起得早，是习性。」',
    lewd: '「一大早就这副眼神盯着本小姐看……哼，晚上看本小姐怎么咬你！」',
    plain: '「谢字本小姐不会说。……不过这一趟押送，你的手不算重。记下了。」',
  },
  37: {
    // 露露姆（K905）：软糯魅魔小娇妻，自称「露露姆」，称「魔王大人」
    love: '「早安呀，魔王大人♪ 早饭和红茶露露姆都已经端到桌上了，今天也请尽情使唤您的专属小魅魔哦。」',
    lewd: '「魔、魔王大人早安……昨晚被您疼爱过的地方到现在还热乎乎的，今天晚上还可以继续教露露姆么♪」',
    plain: '「魔王大人早安♪ 账本和房间露露姆都已经收拾妥当啦，能留在您身边照顾您的起居，露露姆真的很开心呢。」',
  },
};

/** 无专属口上角色的请安走旁白转述 */
const GREET_FALLBACK = {
  love: (n) => `${n}把早膳摆到您手边，说今天想先听您吩咐，说完自己先笑了。`,
  lewd: (n) => `${n}凑得比平日近了半步，道早安的时候尾音拖得很长。`,
  plain: (n) => `${n}在门口站了半晌，把一句道谢翻来覆去说了三遍才说囫囵。`,
};

/** 请安的开场旁白（三支各两变体） */
const GREET_OPEN = {
  love: [
    (n) => `天刚亮，${n}已经候在廊下了，见您出来，眼睛先弯了。`,
    (n) => `${n}端着东西在门口站了一会儿，听见动静就迎了上来。`,
  ],
  lewd: [
    (n) => `${n}堵在您晨起的路上，看那架势多半是故意的。`,
    (n) => `您一睁眼，${n}就坐在床沿，不知道看了您多久。`,
  ],
  plain: [
    (n) => `${n}在门口探头探脑好一阵，被您叫住了才进来。`,
    (n) => `${n}磨蹭到您放下手里的东西，才小声开了口。`,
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
          love: `「${(era.get('talent:0:122') || 0) !== 0 ? '父王大人' : '母皇大人'}早安❤ ${n}今天一睁眼就想见到您，早膳已经替您温好啦♪」`,
          lewd: `「${(era.get('talent:0:122') || 0) !== 0 ? '父王大人' : '母皇大人'}早安……昨晚被您疼爱过的地方还热乎乎的，今晚还要继续教导${n}哦❤」`,
          plain: `「${(era.get('talent:0:122') || 0) !== 0 ? '父王大人' : '母皇大人'}早安！身为您的直属血脉，${n}今天也会努力为您分忧的！」`,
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
    (n) => `昨夜之后，${n}有些不一样了。今早她来得比谁都早，把您的外袍刷得干干净净，一边刷一边偷偷看您的脸色。`,
    (n) => `${n}端着水盆进来，走到一半停住，脸上飞快地红了一层，盆沿被指节叩了叩。`,
  ],
  lewd: [
    (n) => `${n}今早的精神好得过了头，屋里屋外转了两圈，最后凑到您耳边压低了声音。`,
    (n) => `${n}咬着发梢把早膳摆好，摆完却不走，指尖在桌沿上轻轻敲着。`,
  ],
};

/** 定型次晨的台词（爱慕/淫乱各两变体） */
const LINE_VOICE = {
  love: [
    (n) => `「……我对您的心思，藏不住了。」`,
    (n) => `「那个……从昨夜起，我看您的时候，心里就多了点东西。您知道就好。」`,
  ],
  lewd: [
    (n) => `「昨夜的事，我到现在还在想。您晚上有空吗？」`,
    (n) => `「……我如今是一天也离不得这个了。您可要对我负责。」`,
  ],
};

/** 无专属口上角色的定型次晨收尾旁白 */
const LINE_FALLBACK = {
  love: (n) => `${n}把话说了一半就低头去了，耳根却红透了，手里的活计做得比哪天都仔细。`,
  lewd: (n) => `${n}说完自己先笑了，眼神黏在您身上，直到您应了一声才心满意足地退开。`,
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
