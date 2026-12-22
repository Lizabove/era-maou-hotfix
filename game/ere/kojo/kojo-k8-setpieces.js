/**
 * @file 银黑桃（21 / K8）关键节点多轮长演出。
 *
 * 挂载于 `kojo-k8-spade.js :: kojo_message_com_8()` 常规分支前。
 * 进度位掩码复用 `portcflag:21:银黑桃·城务日常进度`（id 58）高位 bit 6..9（不与日常 bit 0..5 冲突）。
 */
'use strict';

const era = require('#/era-electron');
const { adapt_female_maou_string } = require('#/utils/text-style');

const CID = 21;
const MASK_KEY = 'portcflag:21:银黑桃·城务日常进度';

const SETPIECES = {
  first_barrier_clash: {
    bit: 6,
    triggerDesc: 'com === 0 首次爱抚且未屈服 (mark:2 < 2)',
    lines: [
      '结界房灯影低暗。银黑桃盘腿坐在床沿，指尖暗试两次结印都没激起灵光，干脆抱臂冲你冷哼一声。',
      '「哼，忍术被封是麻烦点，可这点阵仗比起族里的地狱修行差远了。」',
      '你没接她的硬话，上前扣住她一侧手腕把人按回床面，另一手径直探向腿心，隔着湿意精准压上那颗敏感阴蒂轻轻一拨。',
      '「喂、手往哪儿放！」',
      '原本稳如铁石的坐姿瞬间崩掉，她腰腹猛地一弓，腿心竟在眨眼间湿得一塌糊涂。',
      '「少得意！我只是没提防你换这种下三滥路数……可恶，早知道当年就该去旁听两节女忍课！」',
      '话一出口她立刻咬住牙关，脸热得直往脖颈烧，偏过头死死瞪着石墙不敢看你。',
      '你指腹又在肿胀的敏点上慢碾半圈，她浑身一抖，险些夹紧双腿把你的手锁死。',
      '「适可而止吧！这种不入流的把戏休想让我低头。」',
      '「……啧，要干什么快点，别磨磨蹭蹭的！」',
    ],
  },
  yield_trip_crack: {
    bit: 7,
    triggerDesc: '屈服 (mark:2 >= 3) 且尚未恋慕/淫乱时的亲密接触',
    lines: [
      '你的指尖刚触到她后颈，银黑桃便控制不住地一哆嗦，却仍强装镇定地松开双臂朝你凑近半步。',
      '「跟微风一样，连痒都算不上。有本事靠过来痛快点。」',
      '话音未落，她藏在身侧的手肘猛拐你肋下，另一手直锁你腕脉。可惜连日动摇早已拖慢了她的锐气。',
      '你顺势扣住她手腕一引，脚尖一勾，将这位忍众首领干脆利落地绊倒在榻上，顺手拿忍绳将她双腕反束按实。',
      '「慢着、脚下怎么……刚才不算，是我没站稳！」',
      '你没理会她的狡辩，直接按住她早已发红充血的阴蒂来回死磨，冷声命她把南之砦的布防哨位从头报一遍。',
      '「哈啊……谁会报！南墙七处死角……不行，别专磨那一点，要喷出来了！」',
      '她咬紧牙关想端住假小子首领的硬气，下身却哗啦湿透，每报出一个字都带着藏不住的颤音与痉挛。',
      '「停手……数乱了，脑子全白了！你这家伙比族里教官还狠……」',
      '「……啧，算你赢了。可别以为这就让我服了你！」',
    ],
  },
  love_nukenin_vow: {
    bit: 8,
    triggerDesc: '恋慕 (talent:21:85 === 1) 首次爱抚或亲吻 (com === 0 或 com === 6)',
    lines: [
      '你刚伸出手，银黑桃却后撤半步，脊背挺得笔直，干脆利落地在你面前单膝跪下。',
      '「王家旧契和族规我都一笔勾销了。当脱忍也没什么大不了，我从不回头。」',
      '她抬头直视着你，平日那股锐利尖刺退得干干净净，只剩忍者定主从契约时的决绝坦荡。',
      '「呐，既然认你作新主，称呼总得定下来。魔王大人，还是主君？挑一个顺耳的。」',
      '你没急着选，拉她起身按进怀里，指尖顺势探向她腿心，那里早已湿滑得一塌糊涂。',
      '「等、等等！先定称呼再动手啊！」',
      '被当场撞破背地里早忍得发烫，她羞得一把攥紧你手腕，嘴硬的声线彻底发虚。',
      '「别笑！从小只练暗杀没上过女忍课，夜里憋不住自己揉两下……又不是我愿意的，全怪你把这身子弄得这么敏感。」',
      '她深吸一口气，压下浑身发颤的生涩，主动把额头抵上你的额角。',
      '「魔王大人也好，主君也罢……今夜归你了。待会儿，记得轻一点。」',
    ],
  },
  lust_mask_off: {
    bit: 9,
    triggerDesc: '淫乱 (talent:21:76 === 1) 亲密接触 (com === 0/5/20)',
    lines: [
      '房门刚落锁，你稳坐榻边一言不发，只抬眼朝床心示意了一下。银黑桃呼吸一滞，却没像从前那样炸毛逃走。',
      '「哼，装什么冷面魔王。想看我当面验修直说不就行了。」',
      '她索性跨坐上床沿，咬着下唇主动分开双腿，在你的注视下把手指按上早已肿胀发红的敏感阴蒂。',
      '「别以为我看不出你在憋什么坏水。白天在房梁上巡哨都忍不住发湿，罪魁祸首不就是你吗♪」',
      '你依旧静静看着不插手。羞愤把她脸颊烧得通红，可指尖越揉越快，湿粘水声在静室里清晰得藏不住。',
      '「可恶……别光盯着看呀，魔王大人！」',
      '她喘得腰背弓起，脚趾死死蜷紧，明明羞得恨不得钻地缝，手指却根本停不下来，腿心一阵阵抽搐发软。',
      '「不行了、再自己揉下去要直接喷在你面前了……快点过来按住我啊！」',
      '见你终于起身逼近，她一把勾住你后颈拉到眼前，直球又急切地贴上你的唇角。',
      '「今晚谁也别想先喊停♡既然把我逼成这副德行，就亲手把我喂饱吧！」',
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

  if (com === 0 && mark2 < 2 && !is_love && !is_lust && !has_bit(SETPIECES.first_barrier_clash.bit)) {
    return SETPIECES.first_barrier_clash;
  }
  if (mark2 >= 3 && !is_love && !is_lust && (com === 0 || com === 5) && !has_bit(SETPIECES.yield_trip_crack.bit)) {
    return SETPIECES.yield_trip_crack;
  }
  if (is_love && (com === 0 || com === 6) && !has_bit(SETPIECES.love_nukenin_vow.bit)) {
    return SETPIECES.love_nukenin_vow;
  }
  if (is_lust && (com === 0 || com === 5 || com === 20) && !has_bit(SETPIECES.lust_mask_off.bit)) {
    return SETPIECES.lust_mask_off;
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
