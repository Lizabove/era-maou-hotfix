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
      '你才刚往她身侧凑近半步，露露姆便把手里叠好的茶巾往托盘边一放，下巴微微抬起，摆出一副早就料到的架势。',
      '「魔王大人，既然要谈亲近，规矩可得先讲清楚。露露姆好歹也在魔界活了快五百年，这种事轮不到您乱来，得按部就班，从安抚情绪开始……」',
      '话音还没落稳，你的指腹已经顺着她的肩线轻轻滑下来，停在锁骨边那寸微凉的皮肤上。',
      '……',
      '不到三秒，她整个人僵成了木头。藏在身后的桃心尾猛地绷直，尾尖啪嗒磕在桌沿上，发出很轻的一声脆响。',
      '「等、等一下！您怎么说碰就碰，连声招呼都不打的？」',
      '她下意识缩了缩肩膀，手抬到半空却没真把你推开，耳尖红得藏不住，眼神飘向旁边的烛台，硬着头皮给自己找补。',
      '「刚、刚才那一下不算数。是这屋里穿堂风太凉，您手心又热，露露姆一时没防备才抖了一下，可不是怕了您。」',
      '她抿了抿唇，小声嘀咕着把肩侧滑落的发丝往耳后拢了拢，又飞快地拿眼角瞥了你一眼：「要是您非要练手……那、那就先把动作放慢一点，别老往这种痒的地方碰啊。」',
    ],
  },

  first_kiss: {
    bit: 9,
    triggerDesc: 'com === 6 初吻',
    lines: [
      '你靠过来的时候，露露姆其实还以为你要吩咐什么琐事，连记事的小本子都差点顺手从围裙袋里摸出来。',
      '直到你的唇真正印上来，柔软地贴住她的嘴角，她攥着床单的手指骤然一紧，整个人像是被定身咒钉在了原地。',
      '……',
      '一秒，两秒。身后那对小翅膀毫无章法地轻轻一颤，连呼吸都慢了半拍。',
      '等终于反应过来自己四百九十八年里头一回和人接吻，她慌忙往后退开半寸，抬手捂住嘴唇，眼里满是没回过神的空白。',
      '「魔、魔王大人……您刚才那是，真亲上来了？」',
      '她盯着地板上的砖缝发了会儿呆，脸颊从耳根一路烧到眼尾，忽然又像想起什么似的挺直脊背，声音却比平时低了一大截。',
      '「没、没什么大不了的。对魅魔来说，接吻本来就是再寻常不过的礼节……露露姆才没有慌，只是您突然靠这么近，换谁都会愣一下吧。」',
      '嘴上说得理直气壮，她捂着嘴的手指却怎么也不肯放下，隔着指缝悄悄偷瞄你，见你也在看她，又慌忙把视线挪开，只剩耳尖悄悄泛着红。',
      '「下、下一次要是还想这样的话，能不能提前跟露露姆说一声啊。」',
    ],
  },

  love_milestone_touch: {
    bit: 10,
    triggerDesc: 'talent:37:85 === 1 恋慕确认后首次 com === 0 或 com === 6',
    lines: [
      '当你再次轻轻碰触她时，露露姆没有像从前那样急着躲闪，也没有搬出那些一本正经的规矩来挡话。',
      '她只是顺着你的动作微微偏过脸，任由几缕发丝从肩头滑落，把脸颊安安静静地贴进你掌心。',
      '「主人，您还记得刚来魔王城那阵子吗？我那时候总爱端着前辈的架子，天天在您耳边念叨这不对、那不合规矩。」',
      '她低声笑了一下，眉眼弯得很柔和，往常总是端得笔直的脊背，这会儿也彻底松弛下来，带着点说不出的坦然。',
      '「其实啊，那会儿露露姆比您还要心虚。活了快五百年，真正跟谁交过心的事却一件也没有，只好拿老资格给自己壮胆。」',
      '……',
      '她抬手覆在你的手背上，指尖轻轻摩挲着你的指节，声音放得很轻，却比以往任何时候都笃定。',
      '「最早留在这座城里，确实是为了守住当年定下的旧约。可陪在您身边久了，看着您一点点把日子撑起来，我才发现自己早就舍不得走了。」',
      '「以后露露姆不装懂了，也不摆什么前辈的谱了。留在这里，单纯是因为我想陪着主人。要是您现在不嫌烦的话……能再多抱我一会儿吗？」',
    ],
  },

  combo_kiss_to_caress: {
    bit: 11,
    triggerDesc: 'era_flag.prevcom === 6 && com === 0 刚接吻完紧接着爱抚的跨回合连招',
    lines: [
      '上一个吻才刚分开没两秒，露露姆还微张着唇平复心跳，连呼吸都没理顺，你的指尖便已经顺着她的下颌滑到了耳廓边缘。',
      '她整个人轻轻一抖，下意识按住你作乱的手腕，声音里带着还没散去的哑意，又气又急地瞪了你一眼。',
      '「魔王大人，您这也太不讲道理了吧？刚才那一下才刚亲完，怎么手这就顺势摸过来了！」',
      '指腹贴上的耳根已经一片滚烫，红意顺着脖颈悄悄往下蔓延，连带着她的语气都跟着发虚。',
      '「好歹也给露露姆留口喘气的工夫呀……前面嘴上还没缓过劲来，您手下又接着逗，存心让人应付不过来是不是？」',
      '……',
      '话虽然说得像在控诉，她扣在你腕上的手指却根本没使劲，反倒随着你指尖的轻揉一点点松了开来。',
      '她别过脸去，把半张泛红的脸颊悄悄藏进肩后的阴影里，嘴里还在小声数落，可那点强撑出来的尾音早就软了下来。',
      '「真是的，亲也亲过了，摸也摸到了……您要是就喜欢看露露姆手足无措的样子，干脆直说好了，我又不会真的躲开。」',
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
