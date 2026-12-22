/**
 * @file 黑方片（22 / K9）关键节点多轮长演出。
 *
 * 挂载于 `kojo-k9-diamond.js :: kojo_message_com_9()` 常规分支前。
 * 进度位掩码复用 `portcflag:22:黑方片·城务日常进度`（id 60）高位 bit 6..9（不与日常 bit 0..5 冲突）。
 */
'use strict';

const era = require('#/era-electron');
const { adapt_female_maou_string } = require('#/utils/text-style');

const CID = 22;
const MASK_KEY = 'portcflag:22:黑方片·城务日常进度';

const SETPIECES = {
  first_greatsword_pride: {
    bit: 6,
    triggerDesc: 'com === 0 首次爱抚且未屈服 (mark:2 < 2)',
    lines: [
      '灯光昏黄，黑方片虽被术式束住双腕，背脊仍绷得笔直。一听门响，她立刻扬起下巴瞪向你。',
      '「哼，趁我没拿大剑关在屋里占便宜算什么本事？松开绳子出去打一场！」',
      '你没理她的叫阵，上前一步按住她锻炼得紧实有力的腰腹，指腹一偏，重重掐在腰窝软肉上。',
      '「好疼！喂，手劲怎么这么重！」',
      '上一秒还气势汹汹的东门悍将当场缩了半尺，怕疼的底色一露，眼角立刻泛起委屈湿意。',
      '「别笑！战场上挨刀我都没皱眉，刚才纯属你专挑刁钻地方偷袭，我一时没防备罢了！」',
      '见她死活护着前身不肯松懈，你干脆换了方向，指尖绕过圆臀轻轻抵上那处隐秘褶皱一按。',
      '「等、等一下！后面绝对不行！」',
      '只碰了一下外缘，她紧实的腹肌与腿部肌肉竟跟着猛地一抽，整个人从脸颊红到脖子根。',
      '「少得意忘形！这种阴损手段顶多唬住我一回，早晚连本带利讨回来！」',
    ],
  },
  yield_tsundere_crack: {
    bit: 7,
    triggerDesc: '屈服 (mark:2 >= 3) 且尚未恋慕/淫乱时的亲密接触',
    lines: [
      '你的指尖刚划过她后腰，黑方片便猛地一哆嗦，双膝本能地死死并紧，偏还要梗着脖子嘴硬。',
      '「哼，才没认输。你那点花样我都摸透了。」',
      '你没有碰她害羞死守的前面，反而直接按住她结实的臀瓣分开，沾了润滑的指尖径直抵进敏感后庭慢揉。',
      '「笨蛋……不许往后头塞！那里怎么会这么奇怪……」',
      '原本硬撑的肌肉悍将瞬间破防，紧致后穴诚实地一阵阵收紧吸咬，逼得她健美的腰腹跟着发软抽搐。',
      '「别转了，腿都要站不住了……我眼睛红只是屋里太闷，才不是被你弄舒服的！」',
      '你故意停在最敏感的浅处不进不退，冷眼看她自己难耐地微微晃腰。她喉间一紧，羞耻得把脸埋进臂弯。',
      '「真是的，前面我还没松口呢，怎么后面反倒先不听使唤了……」',
      '「……喂，要揉就痛快点，别半吊子吊着人胃口！」',
      '嘴上还在逞强，她却老老实实塌下腰背，连呼吸都彻底乱了拍子。',
    ],
  },
  love_tomboy_confess: {
    bit: 8,
    triggerDesc: '恋慕 (talent:22:85 === 1) 首次爱抚或亲吻 (com === 0 或 com === 6)',
    lines: [
      '你的指尖刚碰上她脸颊，黑方片没像从前那样拍开，反而攥紧拳头抵在膝上，呼出的气又热又急。',
      '「喂，先别动，也别笑话我。」',
      '她深吸一口气，抬头直视着你，平日总爱炸毛的锐气散了个干净。',
      '「当年逃婚参军就是发誓不当谁的摆设，走过那么多地方，头一回真想留在一个人身边哪儿也不去。」',
      '说完她脸颊烧透，却没移开目光，反倒抓过你的手按在自己脸上：「别装傻啊笨蛋！往后我就改口叫魔王大人了。」',
      '见你点头应下，她像是跨过最后一道坎，忽然倾身凑近，笨拙却直球地吻上你的唇角。',
      '「唔……别光我主动啊。」',
      '嘴上害羞得发结巴，她灵活温热的舌尖却出人意料地老道，细细描摹过你唇缝便大胆勾了进来，缠得极紧极软。',
      '一吻稍离，她红着脸喘气，眼里却亮得惊人：「魔王大人，既然认准你了，往后可不许嫌我脾气直、把我推开。」',
      '「要亲还是想折腾后面……今晚都随你。」',
    ],
  },
  lust_wild_crave: {
    bit: 9,
    triggerDesc: '淫乱 (talent:22:76 === 1) 亲密接触 (com === 0/5/20)',
    lines: [
      '你才刚在榻边落座，黑方片便一把扣住你手腕扯到身前，眼底早没了初见时的抗拒，只剩直白的贪欢。',
      '「哼，怎么才来啊，魔王大人？」',
      '她呼吸急促，索性翻身趴在榻沿，把锻炼得紧实圆润的臀部高高撅起，回过头红着眼眶瞪你。',
      '「白天在演武场塞着那东西练剑，每迈一步后头都在发抖吸咬……憋到现在浑身都软了，你居然还慢吞吞的！」',
      '你掌心拍过她绷紧的臀肉，引来一声短促颤喘。她嘴上仍在硬撑，紧致后庭却已经诚实地微微一张一合。',
      '「快点拔出来……或者换更粗更硬的顶进来啊♡」',
      '见你故意停手逗她，她气急败坏地转身拉低你，灵活温热的舌尖从唇角一路舔弄下来，卖力讨好着你的每一寸反应。',
      '「以前还嫌你手重，现在轻飘飘的根本不过瘾！魔王大人，别藏着掖着了，快点把我后头彻底填满♪」',
      '那股冲锋陷阵般的悍劲此刻全化成了赤裸索求，她喘着热气重新塌下腰肢贴紧你。',
      '「今晚可不许敷衍过去♡把我这股瘾彻底喂饱再说！」',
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

  if (com === 0 && mark2 < 2 && !is_love && !is_lust && !has_bit(SETPIECES.first_greatsword_pride.bit)) {
    return SETPIECES.first_greatsword_pride;
  }
  if (mark2 >= 3 && !is_love && !is_lust && (com === 0 || com === 5) && !has_bit(SETPIECES.yield_tsundere_crack.bit)) {
    return SETPIECES.yield_tsundere_crack;
  }
  if (is_love && (com === 0 || com === 6) && !has_bit(SETPIECES.love_tomboy_confess.bit)) {
    return SETPIECES.love_tomboy_confess;
  }
  if (is_lust && (com === 0 || com === 5 || com === 20) && !has_bit(SETPIECES.lust_wild_crave.bit)) {
    return SETPIECES.lust_wild_crave;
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
