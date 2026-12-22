/**
 * @file 白梅花（23 / K10）关键节点多轮长演出。
 *
 * 挂载于 `kojo-k10-club.js :: kojo_message_com_10()` 常规分支前。
 * 进度位掩码复用 `portcflag:23:白梅花·城务日常进度`（id 62）高位 bit 6..9（不与日常 bit 0..5 冲突）。
 */
'use strict';

const era = require('#/era-electron');
const { adapt_female_maou_string } = require('#/utils/text-style');

const CID = 23;
const MASK_KEY = 'portcflag:23:白梅花·城务日常进度';

const SETPIECES = {
  first_secret_tease: {
    bit: 6,
    triggerDesc: 'com === 0 首次爱抚且未屈服 (mark:2 < 2)',
    lines: [
      '你的指尖顺着她纤细腰线滑向腿根白虎小腹，触到的却不是寻常女子的平坦柔润，而是一根紧绷挺翘、青涩发烫的异样轮廓。',
      '「哼哼，手怎么突然停住了？」',
      '白梅花慢条斯理推了推鼻梁上的眼镜，带着二十七岁学者审视样本般的笃定坏笑，反而握住你手腕往那处按实一分。',
      '「看清人家瞒了二十多年的秘密，连魔王也会愣神吗？大陆独一份的体质就在手里，敢不敢亲自做回触诊？」',
      '你没有如她所料地退开，反手扣死她手腕，拇指径直按上顶端渗出清液的敏感处不轻不重地一捻。',
      '「等、等一下！」',
      '从未被人碰过的童贞敏感处骤然受激，她引以为傲的从容瞬间碎成狼狈短喘，镜片顷刻蒙上一层薄雾。',
      '「谁准你真下这么狠的手乱揉呀！那里两头都是初次，根本经不住你这么慢悠悠地试探……」',
      '你冷淡贴近她耳侧，问她满肚子学术理论怎么连手都在抖。她咬紧下唇，脸上红得发烧。',
      '「真是……好狡猾的家伙。刚才只是打个比方，先放手啦！」',
    ],
  },
  yield_dual_crack: {
    bit: 7,
    triggerDesc: '屈服 (mark:2 >= 3) 且尚未恋慕/淫乱时的亲密接触',
    lines: [
      '你把白梅花按在榻沿，一手快撸着她从未射精的扶她肉棒、在濒临爆发的刹那死死捏住根部寸止，另一手则毫不留情地顶开紧致白虎蜜穴深按。',
      '「停手！别两头一起弄！」',
      '她死死咬牙想维持学者体面，镜片却早被热雾彻底糊满，连纤瘦脊背都控制不住地剧烈弓起。',
      '「这只是魔力逆流加神经反射叠加……不对，前头卡着不让射、后头又一直在深处刮，数据全乱套了！」',
      '你故意放慢一侧、加重另一侧，前方的胀痛与后穴的湿热酸麻同时炸开，她双腿发软彻底撑不住身子。',
      '「站不住了……扶住人家！」',
      '你揽住她滑落的腰肢，手上寸止与深探却半点不停。她无力攀住你肩头，原本一板一眼的学术腔全碎成哭喘。',
      '「什么公式、什么术式全白了！前头胀得快炸开，下头又湿得一塌糊涂……求你松开根部让我射出来吧！」',
      '冷静外壳彻底崩解，她仰着通红的脸难耐地蹭着你掌心，眼尾满是委屈又沉迷的湿意。',
      '「既然摸透了人家的弱点，就负起责来……别再折磨我了，快让两头一起去吧！」',
    ],
  },
  love_accept_dual: {
    bit: 8,
    triggerDesc: '恋慕 (talent:23:85 === 1) 首次爱抚或亲吻 (com === 0 或 com === 6)',
    lines: [
      '烛火摇曳，你的指腹刚贴上她颈侧，白梅花便轻颤了一下，抬手摘下蒙雾的眼镜搁在榻边。',
      '「才碰这么一下，心跳就快得算不过来了。」',
      '少了镜片遮挡，她眉眼间褪去平日的疏离与狡黠，主动拉起你的手按向自己悄悄昂扬发烫的双重敏感处。',
      '「小时候因这具身体被家里嫌恶送进学院，我一直把自己锁在研究室里，以为这辈子只能偷偷熬过去。」',
      '她倾身贴近，鼻尖轻蹭你的颊侧，声音又软又坦荡：「可你看清秘密时半点嫌恶都没有，眼里反而亮得惊人。」',
      '「被魔王大人这样毫无忌讳地迷恋着，人家才头一回庆幸自己生来如此。」',
      '你揽住她纤瘦腰身，掌心顺着光滑白虎小腹温柔摩挲。她双臂绕上你颈后，笑得既温柔又带钩子。',
      '「拆了人家二十七年的心防，往后可别想抽身哦。这两份初次，全都是只留给你一个人的。」',
      '湿软的吻随即落在你唇角，带着不容抗拒的缠绵慢慢印实。',
      '「今晚还长着呢♡魔王大人想先疼爱前面还是后面，都随你挑嘛。」',
    ],
  },
  lust_role_reversal: {
    bit: 9,
    triggerDesc: '淫乱 (talent:23:76 === 1) 亲密接触 (com === 0/5/20)',
    lines: [
      '你的指尖刚碰上她腰侧，白梅花却反手精准扣住你手腕，借巧劲将你直接推靠在了榻沿。',
      '「哼哼，老被你占先机太不公平了吧？」',
      '她跨坐上来，居高临下推了推鼻梁上的眼镜，带着二十七岁大人的嚣张坏笑压低声线。',
      '「今晚换人家来主导反向采样♪平时那些学术体面全扔一边，我要亲口记下魔王大人招架不住的频率。」',
      '她一边一本正经地口述你加快的心跳，一边早已迫不及待地涂满润滑，扶着自己发烫挺立的本钱抵近磨蹭。',
      '「怎么，光听人家说说呼吸就乱了？」',
      '你冷笑一声不退反进，趁她刚贴合上来，精准扣住她敏感顶端重重一夹一拧。',
      '「呀……等等！哪有实验样本反过来偷袭主讲人的！」',
      '刚才还势在必得的攻势瞬间溃不成军，她镜片蒙雾、腰肢一软直接栽进你怀里，喘得连话都说不全。',
      '「真是好狡猾……算了，不管是欺负你还是被魔王大人狠狠按着弄射，今晚人家两样都想要♡」',
    ],
  },
};

function select_setpiece(target, com) {
  if (target !== CID) return null;
  const mask = era.get(MASK_KEY) || 0;
  const has_bit = (b) => (mask & (1 << b)) !== 0;

  const is_love = (era.get(`talent:${CID}:85`) || 0) === 1;
  const is_lust = (era.get(`talent:${CID}:76`) || 0) === 1;
  const mark2 = era.get(`mark:${CID}:2`) || 0;

  if (com === 0 && mark2 < 2 && !is_love && !is_lust && !has_bit(SETPIECES.first_secret_tease.bit)) {
    return SETPIECES.first_secret_tease;
  }
  if (mark2 >= 3 && !is_love && !is_lust && (com === 0 || com === 5) && !has_bit(SETPIECES.yield_dual_crack.bit)) {
    return SETPIECES.yield_dual_crack;
  }
  if (is_love && (com === 0 || com === 6) && !has_bit(SETPIECES.love_accept_dual.bit)) {
    return SETPIECES.love_accept_dual;
  }
  if (is_lust && (com === 0 || com === 5 || com === 20) && !has_bit(SETPIECES.lust_role_reversal.bit)) {
    return SETPIECES.lust_role_reversal;
  }
  return null;
}

async function try_play_setpiece(target, com) {
  const sp_item = select_setpiece(target, com);
  if (!sp_item) return false;
  const mask = era.get(MASK_KEY) || 0;
  era.set(MASK_KEY, mask | (1 << sp_item.bit));
  for (const line of sp_item.lines) {
    await era.printAndWait(adapt_female_maou_string(line));
  }
  return true;
}

module.exports = { SETPIECES, select_setpiece, try_play_setpiece };
