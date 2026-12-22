/**
 * @file 莉莉（24 / K11）关键节点多轮长演出。
 *
 * 挂载于 `kojo-k11-lily.js :: kojo_message_com_11()` 常规分支前。
 * 进度位掩码复用 `portcflag:24:莉莉·城务日常进度`（id 52）高位 bit 6..9（不与日常 bit 0..5 冲突）。
 */
'use strict';

const era = require('#/era-electron');
const { adapt_female_maou_string } = require('#/utils/text-style');

const CID = 24;
const MAO_CID = 17;
const MASK_KEY = 'portcflag:24:莉莉·城务日常进度';

const SETPIECES = {
  first_resist_guard: {
    bit: 6,
    triggerDesc: 'com === 0 首次爱抚且未屈服 (mark:2 < 2)',
    lines: [
      '你刚伸手，莉莉便猛地往床铺里退了半步，双臂死死护在沉甸甸的胸前。',
      '「别过来！先把话讲清楚，玛奥到底在哪儿？她平时连村口黑路都不敢走，别欺负她！」',
      '你没答话，顺势逼近，双手直接托住她那对饱满沉手的丰乳往里一拢。她原本闭眼等着挨打，冷不防胸口被整个包住揉开，整个人瞬间僵住。',
      '「唔……手拿开！别碰这儿！」',
      '她咬着下唇，指尖颤巍巍去掰你的手腕，可沉重的胸肉在掌心里溢得满满当当，每揉一下都带着止不住的晃动。',
      '「要撒气冲我来就是！我当姐姐的皮实，你要怎么折腾我都认，只要别碰玛奥……」',
      '话放得倔强，膝盖却不自觉并拢发抖，连耳根都烧红了一片。',
      '「别捏尖儿！我绝不认输！」',
    ],
  },
  love_soap_confess: {
    bit: 7,
    triggerDesc: '恋慕 (talent:24:85 === 1) 首次爱抚或亲吻 (com === 0 或 com === 6)',
    lines: [
      '你的指尖刚碰上莉莉的脸颊，她便主动偏头贴近，刚拿新肥皂洗过的清爽香气混着体香散开。',
      '「别误会，魔王大人。我是看玛奥白天累坏了，当姐姐的总得替她分担。」',
      '话虽这么说，她却拉过你的双手，径直按进自己那对沉甸甸的丰满乳肉里，深邃的沟壑立刻把你的指节整个吞了进去。',
      '「过来前人家拿草木皂把胸口、脖颈连指缝都搓得干干净净。怎么样，不呛人吧？」',
      '你顺势捏住她柔软的乳肉往中间一挤，她喉咙里漏出一声短促的轻哼，身子立刻软了半截。',
      '「玛奥那丫头平得硌手，哪有我这边分量足……抱在怀里、夹在胸口，肯定还是姐姐更舒服吧？」',
      '说完她自己先羞红了脸，却半步没退，反而挺起胸膛往你掌心贴得更紧。',
      '「既然特意洗干净来了，今晚就别客气，全留在姐姐这儿吧。」',
    ],
  },
  sister_night_talk: {
    bit: 8,
    triggerDesc: '玛奥在城待机 (cflag:17:1 === 0) 且姐妹已相认、莉莉已陷落时的亲密间隙',
    lines: [
      '夜深了，油灯捻得很暗。一门之隔的外廊隐约还能听见巡逻脚步，莉莉却压低嗓门往你怀里钻。',
      '「魔王大人，白天我瞧见玛奥后颈红了一大片，问她还支支吾吾瞒着我。」',
      '她嘴上数落妹妹不省心，手却主动把你的掌心引到自己胸前，任由你揉弄那对沉甸甸的软肉。',
      '「那丫头脸皮厚，整天往你屋里凑，我当姐姐的哪能干看着？」',
      '你的手指顺着乳沟往下滑过腰窝，莉莉猛地咬住自己手背，生怕喉咙里那声呜咽漏出门缝被隔壁听见。',
      '「轻点！玛奥就住这层呢！」',
      '嘴上提着妹妹，她却把饱满的胸脯死死压在你臂弯里，眼神湿漉漉地瞪着你。',
      '「不许再想那个小丫头了。今晚隔着这道门，只许看着姐姐一个人，行不行？」',
    ],
  },
  lust_take_lead: {
    bit: 9,
    triggerDesc: '淫乱 (talent:24:76 === 1) 后首次触发',
    lines: [
      '木门刚合上，莉莉便反手落下门闩，转过身时眼波流转，再没了从前躲闪的慌张。',
      '「魔王大人，别摆出吓人的架势啦。事到如今再推推拒拒，倒显得我矫情。」',
      '她直接跨坐到你身侧，俯下身用那对硕大柔软的丰乳蹭过你手臂，带起一阵洗浴后的清淡皂香。',
      '「以前什么都不懂，只能闭眼硬挨。现在姐姐也摸出门道了。」',
      '她捉住你的手按在自己心口，又引着你的掌心顺着乳肉饱满的弧度慢慢揉开，嘴角带起一抹又娇又贪的笑。',
      '「听好了，今晚换姐姐伺候你。把玛奥那份也算上，胸口、嘴里，你想往哪儿倾泻我都兜着。」',
      '说完她贴近你耳畔轻喘一声，饱满的胸脯彻底贴紧你的胸膛。',
      '「别发愣啦。今晚时间长着呢，不把你榨得干干净净，姐姐可不放人。」',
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
  const mao_ready =
    era.getAddedCharacters().includes(MAO_CID) &&
    (era.get(`cflag:${MAO_CID}:1`) || 0) === 0 &&
    (era.get(`cflag:${CID}:21`) || 0) > 0;

  if (com === 0 && mark2 < 2 && !is_love && !is_lust && !has_bit(SETPIECES.first_resist_guard.bit)) {
    return SETPIECES.first_resist_guard;
  }
  if (is_love && (com === 0 || com === 6) && !has_bit(SETPIECES.love_soap_confess.bit)) {
    return SETPIECES.love_soap_confess;
  }
  if (is_lust && (com === 0 || com === 5 || com === 20) && !has_bit(SETPIECES.lust_take_lead.bit)) {
    return SETPIECES.lust_take_lead;
  }
  if ((is_love || is_lust) && mao_ready && (com === 0 || com === 5 || com === 6) && !has_bit(SETPIECES.sister_night_talk.bit)) {
    return SETPIECES.sister_night_talk;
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
