/**
 * @file 葵希罗（34 / K34）关键节点多轮长演出。
 *
 * 挂载于 `kojo-k34-double.js :: kojo_message_com_34()` 常规分支前。
 * 进度位掩码复用 `portcflag:34:葵希罗·城务日常进度`（id 70）高位 bit 6..9（不与日常 bit 0..5 冲突）。
 * 第 4 幕 `lust_predator_dual_hunt` 按 `talent:34:121 === 1` 动态分流扶她雄伟档与纯女高攻百合双态。
 */
'use strict';

const era = require('#/era-electron');
const { adapt_female_maou_string } = require('#/utils/text-style');

const CID = 34;
const MASK_KEY = 'portcflag:34:葵希罗·城务日常进度';

const SETPIECES = {
  first_cannonfodder_amusement: {
    bit: 6,
    triggerDesc: '初入城未屈服 (mark:2 < 2)，戳破弃子身份并用威压与疯批乐子人心态试探魔王',
    lines: [
      '寝殿烛火被穿堂风压得歪斜，刚被押入魔城的葵希罗却大咧咧靠在石柱旁，把这间监室当成自家后院。',
      '「魔王城就这点排场？摆出审讯架势，真当自己抓着狂王的心腹大将了？」',
      '她低笑着缓步逼近，沉重威压毫无保留地砸下来，明明身处敌巢，那股嚣张狠劲却丝毫不输魔界之主。',
      '「省省吧，魔王。我早知道自己是狂王扔出来挡刀的炮灰弃子，那老东西巴不得我死在半路上呢。」',
      '眉眼间不见半点怨气，只燃着看穿一切、唯恐天下不乱的疯劲。',
      '「命早不算稀罕货了，替蠢货卖命多无聊。倒不如掂量掂量你这魔王，够不够格给我找点乐子？」',
      '不等你开口，她欺身逼近，微凉指尖直接戳在你胸口，温热吐息放肆地扑在耳畔。',
      '「别拿驯狗的眼神看我。我葵希罗绝不侍奉任何主子，想压住我，就真刀真枪硬碰硬。」',
      '你面无表情，反手攥住她手腕狠狠一拧，直接将人按向石壁，指骨收得死紧，半点没留情。',
      '「哈，手劲真够狠！行啊，那我就好好陪你玩玩，看最后谁把谁按在身下求饶。」',
    ],
  },
  crack_worthy_rival_selfplay: {
    bit: 7,
    triggerDesc: '动摇期 (mark:2 >= 2 且未恋慕/淫乱)，见你接住锋芒后倦怠尽散，当面自慰挑衅',
    lines: [
      '几番硬碰硬的交锋下来，葵希罗眼底那层散漫倦意彻底散了，此刻正靠在榻边喘息，兴致越烧越旺。',
      '「真没料到啊，魔王。本以为没人接得住我这身戾气，你倒好，居然敢把我逼到这份上。」',
      '她舔掉唇角干皮，半点没有落入下风的羞恼，反倒向后一仰，大大方方敞开修长紧实的双腿。',
      '「光站着看戏不无聊吗？睁大眼瞧好了。」',
      '毫无半点遮掩，她的手指直接探进早已被激战撩得湿软泥泞的腿心，当着你的面慢条斯理揉弄起来。',
      '「看见没？跟你过了几招，下面就已经湿成这样了。你那副铁面克制的架子，还能端多久？」',
      '随着指尖越探越深，黏腻水声在安静的殿内清晰炸开，她却死死盯着你，笑得恶劣又放肆。',
      '「呼吸都乱了还不扑过来？等我自己先玩到高潮，你这魔王的脸面可就挂不住咯。」',
      '你冷着脸上前一步，铁钳般扣住她作乱的手腕按死在榻面，另一手径直取代她的指尖狠狠碾进那片湿热。',
      '「这才像话！别留力，拿出能压死我的狠劲来，看你到底能不能把这头怪物按服！」',
    ],
  },
  love_burn_shadow_throne: {
    bit: 8,
    triggerDesc: '恋慕线 (talent:85 === 1)，撕碎狂王替身旧壳，反客为主把高配锋芒与独占欲全押给你',
    lines: [
      '深夜的王座厅空旷阴冷，葵希罗把那张画着狂王纹章的旧通缉令撕成碎屑，带着灼人笑意朝你步步逼近。',
      '「什么狂王替身，什么挡刀弃子，今天全烧干净。站在这儿的只有葵希罗。」',
      '话音未落，她凭着怪物般的蛮力反客为主，一把将你按进王座旁的宽大软榻，跨坐上来封死全部退路。',
      '「别躲，魔王。怕我发疯的蠢货满街都是，敢正面硬接我全套杀意、还把我逼得发痒的，全大陆就你一个。」',
      '她十指强硬扣死你的手腕压过头顶，温热身躯严丝合缝压下来，往日骇人的压迫感此刻全化作凶狠的独占欲。',
      '「既然是你亲手把我这团死火点着了，就别想全身而退。这副能把狂王按在地上碾的战力，往后全归你。」',
      '她低头狠狠咬破你的下唇，不等血腥味散开，湿滑灵活的舌尖便长驱直入，蛮横地掠夺你的呼吸。',
      '「记牢了，魔王大人，我可不是摇尾乞怜的乖巧玩偶。我是要跟你并肩掀翻世界、在榻上也要把你榨干的共犯。」',
      '随着腰身沉下，紧贴的肌肤摩擦出阵阵战栗，你反手掐住她的后颈把人按向自己，两人呼吸在撕咬中彻底失控。',
      '「对，就这么死死掐着别撒手！今晚这王座归你，你从头到脚每一声喘息，全都只准属于我葵希罗。」',
    ],
  },
  lust_predator_dual_hunt: {
    bit: 9,
    triggerDesc: '淫乱线 (talent:76 === 1)，按 talent:34:121 双态分流扶她巨型逆推与纯女高攻百合狩猎狂宴',
    futaLines: [
      '殿内沉香混着浓烈情欲翻涌，彻底放开本性的葵希罗一把将你掀翻在榻上，毫不客气地跨坐压制。',
      '「今晚可别指望我老实躺平挨操，魔王大人♡」',
      '她胯间那根远超常人规格、青筋虬结的雄伟巨物已昂扬抵上腿心，炙热柱身光是贴着碾磨便激得小腹发紧。',
      '「刚抵在外面就抖成这样？我这副高配身板可不是白长的，待会儿一寸寸顶进去，千万别先晕过去啊♡」',
      '她咧嘴坏笑，铁掌按死你的腰胯不许躲闪，挺腰沉身，将粗硕硬物硬生生挤开紧致软肉，毫不留情一插到底。',
      '「就是这张脸！看你这铁面魔王被我撑得说不出话、浑身绷紧发颤，比砍翻千军万马痛快多了♡」',
      '满级施虐欲彻底爆发，她扣着你的腰大开大合凶狠抽插，每次重击都精准碾过最深处的敏感点，撞出阵阵浊响。',
      '「别咬牙硬撑了，叫出来听听！里面绞得这么死，明明正贪婪地吞着我的东西呢♡」',
      '狂风暴雨般的顶弄冲垮全部防线，她俯身一口咬住你的肩头，伴随着畅快低笑在最深处倾泻出浓稠白浊。',
      '「这才第一回合呢♡」她伸舌痴迷舔净溅在唇边的腥热浊液，故意抹开在颊侧狂笑，「这种怪物交锋的味道真让人发疯，再来！」',
    ],
    femaleLines: [
      '寝殿热浪翻涌，纯女之身的葵希罗散发着比猛兽更凶悍的侵略性，反手将你压倒，用膝盖强硬顶开你的双腿。',
      '「别因为没了那根东西就小瞧我，魔王大人♡」',
      '她咧开施虐狂特有的恶劣坏笑，一路俯身滑到腿心，柔韧湿软的舌尖如毒蛇般精准卷上最敏感的核肉。',
      '「这就受不住弓腰了？我这条舌头连最硬的骨头都能舔化，今晚定要把你的理智拆个稀巴烂♡」',
      '灵巧舌尖时而绕着敏感处高速打转，时而狠狠吮吸刮擦，配合探入深处肆意抠挖的两根手指，瞬间将你拖进快感旋涡。',
      '「发抖还越贴越紧？堂堂魔王被我用一张嘴和两根手指摆弄得溃不成军，说出去多有意思♡」',
      '眼见你呼吸彻底失控，她翻身跨坐上来，将早已湿透发烫的秘处重重压上你的敏感带，肆无忌惮地剧烈研磨。',
      '「把你的力气全交出来！克制也好喘息也好，今晚我一点不剩全要榨干♡」',
      '黏腻汁水在剧烈摩擦中四溅横流，她按着你的胸口疯狂摆动腰肢，硬生生将你逼进一浪高过一浪的颤栗高潮。',
      '「这才像我的猎物嘛♡」她舔掉唇角湿液，居高临下扯出疯笑，「软成一滩水还瞪着我？正好，下一轮马上开始！」',
    ],
  },
};

function select_setpiece(target, com) {
  if (target !== CID) return null;
  if (com === 0 && (era.get(`cflag:${CID}:9000`) || 0) === 0) return null;
  const mask = era.get(MASK_KEY) || 0;
  const has_bit = (bit) => (mask & (1 << bit)) !== 0;

  const mark2 = era.get(`mark:${CID}:2`) || 0;
  const is_love = (era.get(`talent:${CID}:85`) || 0) === 1;
  const is_lust = (era.get(`talent:${CID}:76`) || 0) === 1;

  if (
    (com === 0 || com === 5 || com === 20) &&
    mark2 < 2 &&
    !is_love &&
    !is_lust &&
    !has_bit(SETPIECES.first_cannonfodder_amusement.bit)
  ) {
    return SETPIECES.first_cannonfodder_amusement;
  }
  if (
    mark2 >= 2 &&
    !is_love &&
    !is_lust &&
    (com === 0 || com === 3 || com === 5 || com === 20) &&
    !has_bit(SETPIECES.crack_worthy_rival_selfplay.bit)
  ) {
    return SETPIECES.crack_worthy_rival_selfplay;
  }
  if (
    is_love &&
    (com === 0 || com === 5 || com === 20) &&
    !has_bit(SETPIECES.love_burn_shadow_throne.bit)
  ) {
    return SETPIECES.love_burn_shadow_throne;
  }
  if (
    is_lust &&
    (com === 0 || com === 5 || com === 20 || com === 24 || com === 34) &&
    !has_bit(SETPIECES.lust_predator_dual_hunt.bit)
  ) {
    return SETPIECES.lust_predator_dual_hunt;
  }
  return null;
}

async function try_play_setpiece(target, com) {
  const sp = select_setpiece(target, com);
  if (!sp) return false;
  const mask = era.get(MASK_KEY) || 0;
  era.set(MASK_KEY, mask | (1 << sp.bit));
  const lines = Array.isArray(sp.lines)
    ? sp.lines
    : (era.get(`talent:${CID}:121`) || 0) === 1
      ? sp.futaLines
      : sp.femaleLines;
  for (const line of lines) {
    await era.printAndWait(adapt_female_maou_string(line));
  }
  return true;
}

module.exports = { SETPIECES, select_setpiece, try_play_setpiece };
