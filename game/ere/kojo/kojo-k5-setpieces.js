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
const { mark_first_played } = require('#/kojo/kojo-text');

const CID = 17;
const LILY_CID = 24;
const MASK_KEY = 'portcflag:17:玛奥·城务日常进度';
const LOVE_NO_LILY_LINE =
  '「还有，别看我胸口平就小瞧人……胸口大有什么了不起，真到了床上，比谁夹得更紧、更能咬着你不放，我可绝不输给任何人！」';

function is_lily_ready() {
  return (
    era.getAddedCharacters().includes(LILY_CID) &&
    (era.get(`cflag:${LILY_CID}:1`) || 0) === 0 &&
    (era.get(`cflag:${LILY_CID}:21`) || 0) > 0
  );
}

const SETPIECES = {
  first_resist_touch: {
    bit: 6,
    triggerDesc: 'com === 0 首次爱抚且未屈服 (mark:2 < 2)',
    lines: [
      '把玛奥按在石床沿上时，她像炸毛的野猫一样弓起背，肘尖往你肋下顶。',
      '「撒手！真有本事拿武器打一架，摸来摸去算什么东西！」',
      '你没理她的叫骂，掌心直接覆上她平坦的胸口揉按了两下。她愣了半拍，反倒嗤笑出声，挺起胸膛挑衅。',
      '「省省吧！我这胸口平得跟案板似的，天生没感觉，你捏破天也没用！」',
      '你手上没停，指尖却骤然撤离胸口，顺着肋骨一路滑过小腹，精准停在大腿内侧与腿心交界处轻刮了一记。',
      '「呃！」刚才还嚣张的骂声断在半空，玛奥整条脊背猛地弹起来，双膝死死往里一夹。',
      '「混蛋！手往哪儿溜呢！」',
      '她咬着下唇瞪你，耳垂红得发亮，嘴里还在逞强：「别拿这种下三滥的招数阴人，等我脱身非把你指头掰断不可！」',
    ],
  },
  yield_soften_touch: {
    bit: 7,
    triggerDesc: '屈服动摇期 (mark:2 >= 2 && talent:17:85 === 0 && talent:17:76 === 0) 且 com === 0 或 com === 5',
    lines: [
      '这次你根本没碰她毫无反应的胸口，直接把人按在镜前，手指隔着一寸空气在腿根与小腹来回打转。',
      '「喂……你手老在那块儿晃什么！」',
      '玛奥想把你的手腕推开，五指搭上来却软绵绵的，半点力气没使出来。',
      '你偏不往最敏感的那处落指，只在腿心外沿反复摩挲寸止，顺势捏住她下巴逼她抬头看镜子里泛红的自己。',
      '「别逼我看镜子！谁让你停在边上磨蹭的……」',
      '她呼吸越喘越乱，膝盖夹着你的手腕轻轻发抖，嘴硬的劲头终于绷不住了。',
      '「混蛋魔王，要碰就干脆点往下按，吊着人算什么本事！」',
      '话一出口她自己先羞得偏过头，却没把夹住你手腕的双腿松开半分。',
    ],
  },
  love_chosen_night: {
    bit: 8,
    triggerDesc: '恋慕后 (talent:17:85 === 1) 首次 com === 0 或非初吻 com === 6',
    lines: [
      '夜风透进石窗，玛奥没往被褥深处缩，反而主动膝行凑过来，反手把你的掌心直接按在自己小腹与腿心之间。',
      '「主人，胸口那边我本来就钝，你别白费功夫，直接碰下面。」',
      '她抬头直勾勾盯着你，带着乡下丫头特有的直白与不服输。',
      '「我可不是被你关在这儿的，留下来是我自己点头选的路。」',
      '你的指尖刚在敏感处轻碾两下，她便低哼一声塌下腰，手指却死死攥住你手腕不许停。',
      '「还有，平时别老盯着姐姐那边看……胸口大有什么了不起，真到了床上，比谁夹得更紧、更能咬着你不放，我可一点不输她！」',
      '她说完脸颊红透，干脆转过身趴在床沿翘起腰，回头朝你瞪了一眼。',
      '「行了，魔王大人，光听我说不算数，你现在就亲自验验货！」',
    ],
  },
  combo_kiss_to_caress: {
    bit: 9,
    triggerDesc: 'era_flag.prevcom === 6 && com === 0 刚接吻完紧接着爱抚的跨回合连招',
    lines: [
      '刚被堵住嘴亲得喘不过气，玛奥唇角还挂着水光，你的手已经顺着她颈侧滑过腰窝，直直落进腿心。',
      '「喂！刚亲完手就往下摸，属狗的吗！」',
      '她骂得又急又脆，声音却带着被吻哑的颤音，整张脸红得藏不住。',
      '「嘴上那口气都没喘匀呢，你手往哪儿钻……别老搓那一点啊！」',
      '刚才还能拿平胸嘲讽你，这会儿指尖抵在真正要命的软肉上，她双腿瞬间没了力气，只能死死夹住你的手腕。',
      '「哈……慢点！刚堵完嘴又来这招，存心不让我骂人是吧！」',
      '嘴里还在泼辣讨价还价，腰肢却诚实地顺着你指尖的动作微微挺起，连躲都忘了躲。',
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
  if (com === 0 && (era.get(`cflag:${CID}:301`) || 0) === 0 && mark2 < 2 && !has_bit(SETPIECES.first_resist_touch.bit)) {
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
  if (sp === SETPIECES.first_resist_touch && (era.get(`cflag:${CID}:301`) || 0) === 0) {
    era.set(`cflag:${CID}:301`, 1);
  }
  mark_first_played();
  const lines =
    sp === SETPIECES.love_chosen_night && !is_lily_ready()
      ? sp.lines.map((line) => (line.includes('别老盯着姐姐那边看') ? LOVE_NO_LILY_LINE : line))
      : sp.lines;
  for (const line of lines) {
    await era.printAndWait(adapt_female_maou_string(line));
  }
  return true;
}

module.exports = { SETPIECES, select_setpiece, try_play_setpiece };
