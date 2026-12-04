/**
 * @file 尿道系装备卸除口上（146 尿道导管 / 148 尿道振动棒与拉珠）。
 *
 * 仅在 `urethra-state.js` 标记本回合为真实卸除时由 `kojo-system.js` 调用，
 * 避免拔出导管/振动棒时误播装载台词，同时完全不影响正常装载与 090 覆盖率门禁。
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const passout_state = require('#/system/train/passout-state');
const { chara_callname } = require('#/utils/callname-utils');
const { get_urethra_unequip } = require('#/system/train/urethra-state');

const g = (k) => era.get(k) || 0;

function pick(list, rand) {
  if (!list || list.length === 0) return '';
  const fn = typeof rand === 'function' ? rand : (n) => Math.floor(Math.random() * n);
  return list[fn(list.length) % list.length];
}

function tier_of(cid) {
  const love = g(`talent:${cid}:85`) || g(`talent:${cid}:153`);
  const lewd = g(`talent:${cid}:76`);
  const sub = g(`talent:${cid}:327`) || g(`talent:${cid}:77`);
  const obey = g(`abl:${cid}:10`);
  const u_sense = g(`abl:${cid}:5`);
  const u_mania = g(`talent:${cid}:334`) || g(`talent:${cid}:332`);
  if (love && (lewd || sub || u_mania)) return 7;
  if (lewd || u_mania) return 6;
  if (love) return 5;
  if (obey >= 3 || sub) return 4;
  if (u_sense >= 2 || g(`palam:${cid}:5`) >= 3000) return 3;
  return 2;
}

const CATHETER_OFF_LINES = {
  2: [
    '「唔……！终于拔出来了……别再把那种管子插进去了……」',
    '「好酸、好怪……快拿走，别让我再看见那根管子……」',
    '「哈啊……总算抽走了，里面空落落的又发烫，太难受了……」',
  ],
  3: [
    '「呜……管子滑出来的时候，里面怎么一阵发麻……别看我……」',
    '「明明拔出来该松一口气的，下面却还在微微发颤，真讨厌……」',
    '「唔嗯……抽走那一瞬间差点又漏出来了，请别盯着那里看……」',
  ],
  4: [
    '「呼……多谢把管子取出来，刚才一直绷着不敢乱动。」',
    '「终于抽走了……里头还有些发酸，我稍微缓一口气就好。」',
    '「拿出来后轻松多了，接下来有什么吩咐请直说吧。」',
  ],
  5: [
    '「嗯……慢慢拔出来的感觉好轻柔，辛苦你这么小心照看我了♥」',
    '「管子抽走后有点空荡荡的，不过能这样依赖你，心里很踏实♥」',
    '「哈啊……拔出来时磨得有点发痒，能再抱抱我吗♥」',
  ],
  6: [
    '「啊嗯……这就拔出来了吗？管子滑过内壁的时候麻得人腰都软了♥」',
    '「呜啊……拔走以后里面好空，感觉马上又要合不拢了，再来点别的吧♥」',
    '「哈啊……抽出来时带出的湿意好烫，这根管子下次还能再玩吗♥」',
  ],
  7: [
    '「嗯……你亲手插进去、又亲手替我拔出来，连这份松弛感都属于你♥」',
    '「管子抽走后里面还在轻轻收缩呢，随时都准备着再迎接你♥」',
  ],
};

const VIBE_OFF_LINES = {
  2: [
    '「啊……！终于停下来了……里面还在嗡嗡发麻，腿完全站不稳……」',
    '「呜……拔出来那一刻好胀，求你别再把会震的东西塞进那种地方了……」',
    '「哈啊、哈啊……总算拿走了，小腹抖得停不下来……」',
  ],
  3: [
    '「唔啊……！拔出来时刮得太重了，下面怎么合不上了……」',
    '「明明一直在求你拿出来，真抽空了却觉得里面痒得厉害……」',
    '「呜嗯……震动停了，可那股麻意还赖在深处散不掉……」',
  ],
  4: [
    '「呼……拔出来的时候稍微有点胀，不过我已经缓过来了。」',
    '「震动总算停了……下面还有点发软，请稍等我平复一下呼吸。」',
    '「拿出来后轻松了些，里面留着的余麻大概一会儿就能退掉。」',
  ],
  5: [
    '「嗯啊……拔出来那一瞬好酸软，腿都发抖了，扶我一下好吗♥」',
    '「终于拿出来了……里面热烘烘的，你刚才那样捉弄我真坏♥」',
    '「呼……虽然震得人头晕，但一想到是你握着开关，倒也不觉得怕了♥」',
  ],
  6: [
    '「啊哈♥ 拔出来的时候磨得最舒服了，下面都张开合不拢了呢♥」',
    '「唔嗯……怎么这就抽走了？里面还空荡荡地痒着，快换更粗的进来吧♥」',
    '「哈啊♥ 震得整个人都快化掉了，拔走这一瞬差点直接泄出来♥」',
  ],
  7: [
    '「啊嗯……抽出来后空落落的，那处窄口现在满心都在等着你亲自填满呢♥」',
    '「震动停下来了，可深处还在为你一缩一缩地颤着，摸摸看吧♥」',
  ],
};

const BEADS_OFF_LINES = {
  2: [
    '「呀啊……！一颗一颗拉出来太难受了……别、别拉那么快！」',
    '「呜……球体接连滑过尿口的感觉太怪了，浑身都在发抖……」',
  ],
  3: [
    '「唔啊、一粒一粒扯出来时里面全被刮麻了……不行，要漏出来了……」',
    '「明明该觉得难堪的，拉珠滑出那一瞬间腰却自己软了下去……」',
  ],
  4: [
    '「唔……一颗接一颗抽出来的时候好胀，终于全部取干净了。」',
    '「呼……拉珠滑出去那几下太刺激了，让我缓一缓吧。」',
  ],
  5: [
    '「啊嗯……一粒粒拉出来时酥酥麻麻的，你拉得刚刚好呢♥」',
    '「呜……最后一颗滑出来的时候差点叫出声，别笑话我呀♥」',
  ],
  6: [
    '「呀啊♥ 一口气全拉出来太爽了，尿口被撑得一张一合根本停不住♥」',
    '「哈啊……每滑出一颗就抖一下，里面现在湿得一塌糊涂了♥」',
  ],
  7: [
    '「啊嗯♥ 拉珠全抽干净了，被彻底撑松的这里，接下来就交给你了♥」',
    '「一粒粒滑出来时的酸麻全记在身子里了，什么时候再玩一次呢♥」',
  ],
};

/**
 * 播报 146 导管或 148 尿道振动棒/拉珠的卸除口上。
 * @param {number} com 146 或 148
 * @param {(n: number) => number} [rand]
 * @returns {Promise<number>} 1=已输出 / 0=被状态门跳过
 */
async function emit_urethra_unequip_kojo(com, rand) {
  const cid = era_flag.target;
  if ((era.get('flag:7') || 0) <= 0) return 0;
  if (passout_state.get(cid) > 0) return 0;
  if (g(`tequip:${cid}:45`)) return 0; // 口球静音
  if (g(`tequip:${cid}:89`) || g(`tequip:${cid}:55`)) return 0;

  const tier = tier_of(cid);
  const snap = get_urethra_unequip();
  const is_beads = com === 148 && snap.caliber <= 2;
  const pool =
    com === 146
      ? CATHETER_OFF_LINES[tier] || CATHETER_OFF_LINES[2]
      : is_beads
        ? BEADS_OFF_LINES[tier] || BEADS_OFF_LINES[2]
        : VIBE_OFF_LINES[tier] || VIBE_OFF_LINES[2];

  const line = pick(pool, rand);
  if (!line) return 0;
  const t = chara_callname(cid);
  if (com === 146) {
    await era.printAndWait(`${t}轻颤着吐出一口气。${line}`);
  } else {
    await era.printAndWait(`${t}双腿微颤着缓过神来。${line}`);
  }
  return 1;
}

module.exports = {
  emit_urethra_unequip_kojo,
};
