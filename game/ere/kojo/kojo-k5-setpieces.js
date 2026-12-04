/**
 * @file 玛奥（17 / K5）关键节点与跨回合连招多轮长演出。
 *
 * 挂载于 `kojo-k5-mao.js :: kojo_message_com_5()` 常规分支前。
 * 进度位掩码复用 `portcflag:17:玛奥·城务日常进度`（id 50）高位 bit 6..9（不与日常 bit 0..5 冲突）。
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { adapt_female_maou_string } = require('#/utils/text-style');

const CID = 17;
const MASK_KEY = 'portcflag:17:玛奥·城务日常进度';

const SETPIECES = {
  first_resist_touch: {
    bit: 6,
    triggerDesc: 'com === 0 首次爱抚且未屈服 (mark:2 < 2)',
    lines: [
      '玛奥被你按在石床边上时，整个人像炸了毛的野猫一样瞬间绷得笔直。',
      '「喂，把你的脏手拿开！老老实实打一架行不行，摸来摸去算什么本事！」',
      '她嘴上骂得又快又冲，可你的指尖刚擦过她腰侧的软肉，她整条脊背就猛地往后缩了一下。',
      '「少、少拿这种眼神看着我！谁怕你了，我这是在防备你偷袭！」',
      '那头短红发随着她急促的喘气微微晃动，耳尖已经悄悄染上了一层薄红，偏偏眼神还瞪得死死的。',
      '你没有理会她的虚张声势，掌心顺着她绷紧的手臂慢慢滑上去，指腹轻轻摩挲着那层粗糙的薄茧。',
      '「别碰……我都说了别碰了！你再敢乱动一下，信不信我一口咬断你的指头！」',
      '嘴上放着狠话，她咬住下唇的力气却出卖了自己，连带着膝盖都在不知不觉间往里并紧了些。',
      '「……哼，等我找到机会逃出去，今天这笔账迟早连本带利讨回来！」',
    ],
  },
  yield_soften_touch: {
    bit: 7,
    triggerDesc: '屈服动摇期 (mark:2 >= 2 && talent:17:85 === 0 && talent:17:76 === 0) 且 com === 0 或 com === 5',
    lines: [
      '这次你的手伸过去时，玛奥没有像前几天那样立刻甩开，只是肩膀条件反射地缩了缩。',
      '「等、等等……别碰这儿啊，痒得要命，你手怎么这么凉。」',
      '她嘴里还在别扭地嘀咕着，抬起来挡在你手腕上的五指却松松垮垮的，半点推拒的力气都没使出来。',
      '你顺势贴着她的腕骨往下抚摸，指尖顺着锁骨滑过时，她喉咙里溢出一声很轻的叹息。',
      '「真是的，一天到晚就知道欺负人……我又没说不让你碰，你轻点行不行。」',
      '小麦色的脸颊悄悄泛起一阵热意，她别过头盯着墙角的石缝，怎么都不肯往你这边看。',
      '以前她总是把拳头攥得死紧，现在那双手却只是虚虚地搭在膝盖上，任由你的掌心一点点安抚着她紧绷的肩背。',
      '「喂，再摸下去我可真生气了……算了，随你便吧，反正每次吵也吵不过你。」',
      '她嘴上还在抱怨不停，身体却诚实地往你掌心靠了半分，连原本竖起来的防备都悄悄塌了一角。',
    ],
  },
  love_chosen_night: {
    bit: 8,
    triggerDesc: '恋慕后 (talent:17:85 === 1) 首次 com === 0 或非初吻 com === 6',
    lines: [
      '夜风从窗缝里吹进来，玛奥却没像往常那样往被窝深处躲，反而主动凑近了你的手边。',
      '「主人，你今天的手心怎么有点凉啊，是不是又在书房里批那些破文件坐太久了？」',
      '她一边嘴上碎碎念着，一边反手把你的手指握进自己暖呼呼的掌心，顺着指节轻轻揉了两下。',
      '「别老用那种好像欠了我什么的眼神看我……留在这座魔王城里，是我自己点头选的路。」',
      '那双亮晶晶的眼睛直直望进你眼里，带着乡下姑娘特有的坦荡和护短，半点不肯含糊。',
      '「当初要真不愿意，我早就翻墙跑回村里种地去了，哪轮得到你天天在这儿管东管西。」',
      '你笑着伸手揉了揉她一头乱糟糟的红发，她立刻顺势把脑袋往你掌心蹭了蹭，耳根却悄悄热了起来。',
      '「……咳，我是说，既然我人都在这儿了，以后魔王大人要是遇到什么麻烦，尽管往我身上靠就是了。」',
      '说完她自己先不好意思起来，抓起被角往身前一扯，小声嘟囔着让你快点把手收回去，眼神却比刚才还黏人。',
    ],
  },
  combo_kiss_to_caress: {
    bit: 9,
    triggerDesc: 'era_flag.prevcom === 6 && com === 0 刚接吻完紧接着爱抚的跨回合连招',
    lines: [
      '刚被你亲完的嘴唇还残留着一点微麻的刺痛，玛奥连气都没喘匀，就感觉你的手又顺着锁骨滑了下来。',
      '「喂！你这人怎么一点喘息的工夫都不给留，刚才亲完这会儿又上手，属狗的吗！」',
      '她嘴上骂得又急又脆，可整张脸连带着耳根早就红得像熟透的番茄，说话都比平时快了半拍。',
      '「嘴巴上那点热气还没散呢……你别老盯着我嘴唇看，手也别乱摸啊！」',
      '虽然嘴里还在泼辣地讨价还价，她却没有真的把你的手腕甩开，只是拿手指戳了戳你的胳膊。',
      '你的指尖划过她小麦色的脖颈，能清晰感觉到那里的脉搏正咚咚地跳得飞快。',
      '「真是拿你没办法……刚才亲都亲过了，现在摸两下我也懒得跟你计较了，就这一次啊！」',
      '她偏过脑袋用肩头挡住半张发烫的脸，小声吸了口气，终究还是任由你的掌心停在了自己腰侧。',
    ],
  },
};

function select_setpiece(target, com, kiss_seen) {
  if (target !== CID) return null;
  const mask = era.get(MASK_KEY) || 0;
  const has_bit = (b) => (mask & (1 << b)) !== 0;

  const is_love = (era.get(`talent:${CID}:85`) || 0) === 1;
  const is_lust = (era.get(`talent:${CID}:76`) || 0) === 1;
  const mark2 = era.get(`mark:${CID}:2`) || 0;

  if (is_love && (com === 0 || (com === 6 && kiss_seen > 0)) && !has_bit(SETPIECES.love_chosen_night.bit)) {
    return SETPIECES.love_chosen_night;
  }
  if (com === 0 && (era.get(`cflag:${CID}:1000`) || 0) === 0 && mark2 < 2 && !has_bit(SETPIECES.first_resist_touch.bit)) {
    return SETPIECES.first_resist_touch;
  }
  if (mark2 >= 2 && !is_love && !is_lust && (com === 0 || com === 5) && !has_bit(SETPIECES.yield_soften_touch.bit)) {
    return SETPIECES.yield_soften_touch;
  }
  if (era_flag.prevcom === 6 && com === 0 && !has_bit(SETPIECES.combo_kiss_to_caress.bit)) {
    return SETPIECES.combo_kiss_to_caress;
  }
  return null;
}

async function try_play_setpiece(target, com, kiss_seen = 0) {
  const sp = select_setpiece(target, com, kiss_seen);
  if (!sp) return false;
  const mask = era.get(MASK_KEY) || 0;
  era.set(MASK_KEY, mask | (1 << sp.bit));
  for (const line of sp.lines) {
    await era.printAndWait(adapt_female_maou_string(line));
  }
  return true;
}

module.exports = { SETPIECES, select_setpiece, try_play_setpiece };
