/**
 * @file 露露姆（37 / K905）关键节点与跨回合连招多轮长演出。
 *
 * 挂载于 `kojo-k905-lulum.js :: kojo_message_com_905()` 常规 PLAY 分发前。
 * 进度位掩码复用 `portcflag:37:露露姆·城务日常进度`（id 48）高位 bit 8..11（不与日常 bit 0..5 冲突）。
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { adapt_female_maou_string } = require('#/utils/text-style');

const CID = 37;
const MASK_KEY = 'portcflag:37:露露姆·城务日常进度';

const SETPIECES = {
  first_caress: {
    bit: 8,
    triggerDesc: 'com === 0 首次爱抚',
    lines: [
      '你刚逼近半步，露露姆便搁下茶巾抬起下巴，端出上位魅魔的架势。',
      '「魔王大人，侍寝可不能乱来。露露姆活了四百九十八年，礼数得一步步教您，先从魔力疏导开始……」',
      '话没说完，你的手掌已顺着她锁骨滑落，径直擦过她敏感到极点的丰乳侧沿，另一手轻按住她尾根。',
      '不到两秒，整段说教戛然而止。她身后的桃心尾啪地抽在桌沿，随即违背意志地缠上你的手腕，本能地汲取起你掌心散出的魔力。',
      '「呀啊！等、等等！怎么连招呼都不打就碰胸口和尾根！」',
      '她双肩发颤，丰满的胸脯随着急促喘息剧烈起伏，那对敏感乳尖早已硬挺起来，嘴上却还在硬撑。',
      '「刚才不算！是您解封后的魔力太浓，尾巴自己贴上去疏导的，绝不是露露姆受不住！」',
      '她别过发红的脸，小声补了一句：「非要亲手试的话，您至少动作慢一点……别专挑这么敏感的地方揉呀。」',
    ],
  },

  first_kiss: {
    bit: 9,
    triggerDesc: 'com === 6 初吻',
    lines: [
      '你扣住她后颈压下来时，露露姆还以为你要交代城务，刚张口便被你彻底封住唇瓣。',
      '四百九十八年从未与人接过吻的魅魔瞬间定在原地，背后那对小翅膀毫无章法地乱颤起来。',
      '可上位魅魔的本能比脑子快了一步。尝到你唇齿间浓郁魔力的瞬间，她灵巧柔软的舌尖竟自己探出来，缠住你的舌头急切地吮吸起来。',
      '直到你主动退开半寸，她才回过神，拉出一缕亮晶晶的银丝，捂着嘴瞪大眼睛。',
      '「魔、魔王大人……您刚才，真的亲下来了？」',
      '她盯着石砖缝发了两秒呆，脸颊一直红到脖颈，突然强撑着挺直脊背。',
      '「没、没什么！亲吻对魅魔来说本来就是最基础的魔力交换礼节！刚才舌头乱动只是帮您疏导魔力，露露姆才没有慌！」',
      '话虽硬气，她却死死捂着发红的唇角不敢看你：「下、下回再想这样，能不能提前跟露露姆打声招呼呀。」',
    ],
  },

  love_milestone_touch: {
    bit: 10,
    triggerDesc: 'talent:37:85 === 1 恋慕确认后首次 com === 0 或 com === 6',
    lines: [
      '你的手再次落上去时，露露姆没再搬出五百年前的礼数挡驾，而是顺势贴进你掌心，发出一声极轻的叹息。',
      '「主人，刚解封那阵我总端着老女仆长的架子念叨您，其实心里比谁都虚。」',
      '她捉住你的手，先按上自己敏感挺立的丰满胸口，再缓缓引着你的指尖一路往下，停在毫无毛发遮掩的光洁软肉之上。',
      '「活了近五百年，侍奉过您起居，却从来没真正侍过寝。守着空城那四百九十八年，最初是守约，后来早就分不清是不是只为了等您回来。」',
      '你指尖刚轻轻拨开那处光洁敏感到发颤的花核，她整个人便软倒在你怀里，桃心尾死死缠紧你的小臂，贪婪地吮着你的魔力。',
      '「唔嗯……那里太敏感了，主人轻一点……」',
      '她仰起脸，再不摆五百年的女仆长架子，嗓音压得又软又低。',
      '「以后露露姆不装前辈了。今夜请别顾忌什么礼数，把等了您五百年的身子，彻底变成主人的东西吧。」',
    ],
  },

  combo_kiss_to_caress: {
    bit: 11,
    triggerDesc: 'era_flag.prevcom === 6 && com === 0 刚接吻完紧接着爱抚的跨回合连招',
    lines: [
      '唇舌才刚分开，露露姆还被吻里渡过去的浓郁魔力熏得眼尾发潮，你的手指已经精准捏住她敏感的乳尖，另一手顺着小腹滑向光洁的腿心。',
      '「呀！魔王大人，这也太犯规了！」',
      '她喘得不成句子，刚想按住你作乱的手腕，身后的桃心尾却先一步把你的手腕死死卷牢，半点不肯放开。',
      '「嘴里还没把刚才那口魔力咽下去，您手下又接着揉胸口和下面……存心让露露姆应付不过来是不是？」',
      '你指尖加重一捻，她腰肢猛地一弹，双腿夹紧，喉间漏出压不住的颤音。',
      '「嗯哈……不行，尾巴和胸口一起被欺负的话，脑子要化掉了……」',
      '嘴上还在控诉你不讲道理，她扣在你腕上的五指却彻底松开，反而顺着你掌心揉按微微挺起胸膛。',
      '「真是的……亲也亲了，摸也摸了，您既然爱看露露姆乱了阵脚，那就别停手呀。」',
    ],
  },
};

function select_setpiece(target, com) {
  if (target !== CID) return null;
  const mask = era.get(MASK_KEY) || 0;
  const has_bit = (b) => (mask & (1 << b)) !== 0;

  if ((era.get(`talent:${CID}:85`) || 0) === 1 && (com === 0 || (com === 6 && (era.get(`cflag:${CID}:9206`) || 0) === 1)) && !has_bit(SETPIECES.love_milestone_touch.bit)) {
    return SETPIECES.love_milestone_touch;
  }
  if (com === 0 && (era.get(`cflag:${CID}:1000`) || 0) === 0 && !has_bit(SETPIECES.first_caress.bit)) {
    return SETPIECES.first_caress;
  }
  if (com === 6 && (era.get(`talent:${CID}:85`) || 0) === 0 && (era.get(`cflag:${CID}:1006`) || 0) === 0 && Boolean(era.get('tflag:13')) && !has_bit(SETPIECES.first_kiss.bit)) {
    return SETPIECES.first_kiss;
  }
  if (era_flag.prevcom === 6 && com === 0 && !has_bit(SETPIECES.combo_kiss_to_caress.bit)) {
    return SETPIECES.combo_kiss_to_caress;
  }
  return null;
}

async function try_play_setpiece(target, com) {
  const sp = select_setpiece(target, com);
  if (!sp) return false;
  const mask = era.get(MASK_KEY) || 0;
  era.set(MASK_KEY, mask | (1 << sp.bit));
  for (const line of sp.lines) {
    await era.printAndWait(adapt_female_maou_string(line));
  }
  return true;
}

module.exports = { SETPIECES, select_setpiece, try_play_setpiece };
