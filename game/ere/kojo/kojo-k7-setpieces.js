/**
 * @file 金红桃（20 / K7）关键节点多轮长演出。
 *
 * 挂载于 `kojo-k7-heart.js :: kojo_message_com_7()` 常规分支前。
 * 进度位掩码复用 `portcflag:20:金红桃·城务日常进度`（id 56）高位 bit 6..9（不与日常 bit 0..5 冲突）。
 */
'use strict';

const era = require('#/era-electron');
const { adapt_female_maou_string } = require('#/utils/text-style');

const CID = 20;
const MASK_KEY = 'portcflag:20:金红桃·城务日常进度';

const SETPIECES = {
  first_noble_clash: {
    bit: 6,
    triggerDesc: 'com === 0 首次爱抚且未屈服 (mark:2 < 2)',
    lines: [
      '房门合上时，金红桃端坐在床沿，背脊挺得笔直，抬眼仰视着走近的你，唇角挂着贵族式的从容淡笑。',
      '「啊啦啊啦，终于想起地牢里还有我这号人了？」',
      '你没有搭腔，上前一步直接扣住她下颌迫使她抬头。她没躲，眼角泪痣在灯影里轻晃，反倒顺口把旧主搬了出来。',
      '「呵呵，就这点试探人的小家子气？狂王大人可从不磨磨蹭蹭的，魔王费劲攻破北门，手段倒比我想的粗糙不少。」',
      '你面色不改，掌心滑至她丰满胸口上缘，指节毫不留情地朝锁骨内侧重重一捏。',
      '「痛……慢着！」',
      '方才的贵妇笑脸瞬间破功，她倒抽冷气猛地缩肩，怕疼的娇气底色藏不住地冒了出来。',
      '「你手劲怎么这么野蛮，存心把我捏青吗？真是够了，就算成了阶下囚，我也受不了这种粗鲁路数。」',
      '见你只冷淡盯着她发红的肩窝，她立刻醒悟自己失了体面，强把下巴抬回去。',
      '「……少得意，魔王。把爪子放轻点再说。」',
    ],
  },
  yield_shadow_crack: {
    bit: 7,
    triggerDesc: '屈服 (mark:2 >= 3) 且尚未恋慕/淫乱时的亲密接触',
    lines: [
      '你反手将她按倒在床沿，掌心直接托住她丰润的腰臀往下压实。金红桃浑身一震，嘴上还没来得及冷笑，腿心已先一步泛起湿粘热意。',
      '「别碰那里……放手！」',
      '她抬手推你肩头，五指却发软使不出劲。你冷眼看着她慌乱的模样，指腹毫不客气地分开湿软褶皱，径直往深处顶进去。',
      '「住口……别拿那种眼神打量我！我曾经可是狂王大人的亲卫队长，怎么能被你几下弄得浑身发软……」',
      '你顺着她的话头冷声反问一句，问狂王当年碰她时，有没有逼她这么湿、这么紧地咬着不放。',
      '「别提那个名字！」',
      '屈辱与旧主对照的冲击瞬间把她的贵族体面震裂，她仰起颈项大口喘气，眼眶泛红却怎么也合不拢发颤的双腿。',
      '「讨厌……太深了，旧主从来没这么粗暴地顶到这里过……别再往里按了，求你……」',
      '你停住动作，静静等她咽下那声带哭腔的讨饶。她死死咬住丰润下唇，终于彻底泄了劲。',
      '「……行吧，随便你折腾。只是身体不争气罢了，我的心才没这么容易归你，魔王。」',
    ],
  },
  love_vow_new_lord: {
    bit: 8,
    triggerDesc: '恋慕 (talent:20:85 === 1) 首次爱抚或亲吻 (com === 0 或 com === 6)',
    lines: [
      '你的指腹覆上她颊侧，金红桃这次没再躲闪，反而微微仰脸贴进你掌心，眼尾泪痣沾着湿热红潮。',
      '「啊啦，魔王大人今晚怎么难得这么稳得住？」',
      '她握住你的手腕，亲手把你的掌心往下引，贴上自己早就发软发湿的腿根，神情透着彻底改换门庭后的孤注一掷。',
      '「要是还在介意狂王那点旧账，现在可以彻底放宽心了。那个人从来没把我顶到这种深度，也没让我这么下流地夹着求饶过。」',
      '你微微加重力道，指尖探入深处重重一按。她喉间滚出短促甜喘，非但没退，反而主动挺腰迎合。',
      '「嗯……对，就是这样把旧痕全洗掉才痛快。」',
      '「以前守在他身边不过是尽一份贵族本分，如今站在这里的人是我，从身到心都只认魔王大人一个。」',
      '你垂眸盯住她，问她不怕外人骂她背叛旧主。她轻笑一声，十指扣紧你的指缝。',
      '「外人爱嚼什么舌根随他们去。只要魔王大人今晚把我按实了、别冷落我，这点醋我就不算白吃。」',
      '「来吧，再深一点……让我把只属于你的滋味记个透彻。」',
    ],
  },
  lust_allure_lead: {
    bit: 9,
    triggerDesc: '淫乱 (talent:20:76 === 1) 后首次亲密触发 (com === 0、5 或 20)',
    lines: [
      '烛火一晃，你才刚坐上榻沿，金红桃便慵懒地翻身跨坐到你腿上，丰满身段毫无保留地贴实过来。',
      '「啊啦，魔王大人怎么不动了？」',
      '她俯下身，眼角泪痣在暖光下透着艳色，优雅的贵族嗓音此刻故意压得又低又坏，慢悠悠晃起腰肢磨蹭。',
      '「呵呵，矜持和体面关起门来最碍事了。既然你把北门总长调教成这副贪欢德行，今晚就换我来骑着榨干你吧♡」',
      '你反手扣住她丰润腰臀往下一按，她立刻发出一声满足的娇哼，双腿反剪住你腰侧不留半点退路。',
      '「讨厌啦，这么急着顶到底吗？」',
      '她一边拿从容端庄的贵妇腔调打趣，一边狠狠把腰沉到最深处，湿热紧致的内壁贪婪地咬住不放。',
      '「再顶深一点呀，魔王大人……再狠一点，旧主那点影子可就要彻底洗得一干二净了哦♡」',
      '湿软的吻随即落在你耳廓与颈侧，她笑得游刃有余又肆无忌惮，每一记慢摇都带着要把你彻底榨空的劲头。',
      '「夜还长着呢♪今晚别想早早收场，乖乖把力气全交给我吧。」',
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

  if (com === 0 && mark2 < 2 && !is_love && !is_lust && !has_bit(SETPIECES.first_noble_clash.bit)) {
    return SETPIECES.first_noble_clash;
  }
  if (mark2 >= 3 && !is_love && !is_lust && (com === 0 || com === 5) && !has_bit(SETPIECES.yield_shadow_crack.bit)) {
    return SETPIECES.yield_shadow_crack;
  }
  if (is_love && (com === 0 || com === 6) && !has_bit(SETPIECES.love_vow_new_lord.bit)) {
    return SETPIECES.love_vow_new_lord;
  }
  if (is_lust && (com === 0 || com === 5 || com === 20) && !has_bit(SETPIECES.lust_allure_lead.bit)) {
    return SETPIECES.lust_allure_lead;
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
