/**
 * @file 金红桃（cid 20 / K7）魔王城专属 3 选 1 日常剧场（6 幕）。
 *
 * 挂载于 `event/daily-scenes.js` 晨间日常分发器。
 * 持久化键：`portcflag:20:金红桃·城务日常进度`（id 56，bit 0..5）、
 *           `portcflag:20:金红桃·城务日常冷却日`（id 57）、
 *           `portcflag:20:金红桃·相处天数`。
 * 在城门控：仅在 20 金红桃已入队且 cflag:20:1 === 0（已捕获在城待机）时触发。
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { with_style } = require('#/utils/text-style');
const { register } = require('#/event/daily-scenes');
const { can_trigger_castle_daily, apply_daily_favor } = require('#/event/daily-intimacy-gate');

const CID = 20;
const MASK_KEY = 'portcflag:20:金红桃·城务日常进度';
const LAST_DAY_KEY = 'portcflag:20:金红桃·城务日常冷却日';
const PTJ_ACTIVE_KEY = `cflag:${CID}:1710`;

const JUEL_NAMES = {
  4: '恭顺宝珠',
  5: '欲情宝珠',
  6: '屈服宝珠',
  7: '习得宝珠',
  8: '耻情宝珠',
};

const EXP_NAMES = {
  21: '侍奉快乐经验',
  23: '爱情经验',
};

function grant_heart_rewards(rewards = {}) {
  const parts = [];
  const max_abl = Math.max(
    era.get(`abl:${CID}:10`) || 0,
    era.get(`abl:${CID}:11`) || 0,
  );
  const scale =
    max_abl <= 1 ? 0.25 : max_abl === 2 ? 0.45 : max_abl === 3 ? 0.65 : max_abl === 4 ? 0.85 : 1.0;

  if (rewards.juels) {
    for (const [jid, raw] of Object.entries(rewards.juels)) {
      const val = Math.max(10, Math.round(raw * scale));
      era.add(`juel:${CID}:${jid}`, val);
      parts.push(`${JUEL_NAMES[jid] || `宝珠#${jid}`} +${val}`);
    }
  }
  if (rewards.exps) {
    for (const [eid, val] of Object.entries(rewards.exps)) {
      era.add(`exp:${CID}:${eid}`, val);
      parts.push(`${EXP_NAMES[eid] || `经验#${eid}`} +${val}`);
    }
  }
  if (rewards.favor) {
    const favRes = apply_daily_favor(CID, rewards.favor);
    if (favRes.applied > 0) {
      parts.push(`好感度 +${favRes.applied}${favRes.capped ? '（已达未陷落日常上限）' : ''}`);
    } else if (favRes.capped) {
      parts.push('好感度已达日常上限（需亲手调教继续深化）');
    }
  }
  if (parts.length > 0) {
    era.print(`【结算】金红桃：${parts.join(' / ')}`);
  }
}

const SCENES = [
  {
    id: 'north_gate_sandtable',
    bit: 0,
    title: '沙盘上的北门布防',
    slot: 'night',
    minDays: 2,
    requireFallen: false,
    intro: [
      '夜里议事厅只点着两盏魔导灯。金红桃立在北之砦沙盘前，拿细木杖慢悠悠拨开谷口那排黑棋。',
      '她顺手拂去袖边沾到的一点壁炉浮灰，抬眼冲你轻笑：「啊啦，北门墙头那几盏魔导火把该换油了，熏得人发梢全是焦味。」',
      '木杖尖随即敲在沙盘东侧的浅沟上：「顺带一提，你当初绕去断粮道那步偏师险得很。我要是早半刻钟把预备队压过来，你那队人全得折在山沟里。」',
      '「怎么，魔王不打算露一手，让我瞧瞧你原本藏了什么后手？」',
    ],
    choices: [
      {
        label: '落子直点吊桥绞盘',
        title: '不作废话，直接往沙盘中线拍下两枚白棋。',
        lines: [
          '你取过两枚白棋，啪地按在浅沟背后的山脊与城门吊桥上：「偏师只是饵。」',
          '「呵呵，拿一整队兵当诱饵骗我分兵，够狠的。」她盯住棋势沉默片刻，拿木杖推倒自己补在谷口的黑棋。',
          '「行吧，这局我认栽。不过把底牌摊给我看，你就不怕我记着下回用？」',
          '你面色未改：「你没下回了。」',
          '她轻笑一声，把木杖搁回沙盘边沿：「真是冷淡呢。」',
        ],
        rewards: { juels: { 7: 120, 4: 90 }, exps: { 23: 2 }, favor: 40 },
      },
      {
        label: '冷淡点破她守得太死板',
        title: '直言她只顾正面仪仗，才把侧翼白白让了出来。',
        lines: [
          '「正面战鼓一响就亲自压阵，贵族那套仪仗打法太死板。」',
          '她笑意当场收了三分，木杖在沙盘框上敲出脆响：「讨厌啦，说得好像正经守城还错了似的。狂王大人当年演武，可从不兴这种专钻暗沟的野路子。」',
          '你没接话，只抬眼静静盯住她。她话头一滞，哼了一声把散棋扫进木盒：「算了，成王败寇，跟魔王讲规矩本就是我多嘴。」',
        ],
        rewards: { juels: { 8: 105, 6: 95 }, exps: { 23: 2 }, favor: 36 },
      },
      {
        label: '把魔城外防木棋推给她',
        title: '不谈旧账，直接命她重排西廊哨岗。',
        lines: [
          '你把桌角代表魔城外围的粗木棋推到她手边：「既然看得准，西廊换防归你排。」',
          '「啊啦，真敢开口。」她挑起眉，指尖迅速拨开两枚挨得过密的哨棋，「夜里巡逻路线重了半条廊，西侧崖壁反倒空着。」',
          '「草图明早搁你案头。雇我当参谋可不便宜，魔王记得把偏厅那壶带水垢的茶水先换了。」',
          '「准了。」你转身离开沙盘。',
        ],
        rewards: { juels: { 4: 115, 6: 85 }, exps: { 21: 1, 23: 2 }, favor: 42 },
      },
    ],
  },
  {
    id: 'rose_tea_etiquette',
    bit: 1,
    title: '红茶与玫瑰露的洁癖',
    slot: 'afternoon',
    minDays: 5,
    requireFallen: false,
    intro: [
      '午后偏厅石窗半开。金红桃刚把拭剑油布收进木匣，连洗了两遍手，揭开城里配发的粗陶茶壶时眉头一下拧死。',
      '「真是够了，壶壁积了这么厚一层硫磺水垢，茶罐里全是碎末。魔王城平时就拿这种东西待客？」',
      '她一脸嫌弃地把粗陶壶推到案角，自顾自掏出随身锡罐和一小瓶玫瑰露，提滚水把两只白瓷杯里外烫透。',
      '滤出琥珀色茶汤、点进两滴玫瑰露后，她嘴上还在挑剔，第一杯却先搁到了你手边。',
    ],
    choices: [
      {
        label: '浅尝一口只评火候',
        title: '端杯抿了一口，简短点头认可。',
        lines: [
          '你端起白瓷杯抿了一口：「不涩。」',
          '「呵呵，废话。水要滚、杯要净、玫瑰露多一滴都发腻。」她端起自己那杯慢悠悠啜着。',
          '「你整天埋在魔城那些陈年杂务里，喝惯了大锅浓茶，舌头怕是都钝了。」',
          '「往后午后想喝口干净的，自己过来便是。」',
        ],
        rewards: { juels: { 4: 120, 7: 90 }, exps: { 23: 2 }, favor: 40 },
      },
      {
        label: '把带水垢的粗陶壶推回她面前',
        title: '故意拿城里的旧陶壶碰她的瓷碟，看她破功。',
        lines: [
          '你没碰白瓷杯，反手把案角那只挂着硫磺垢的粗陶壶推回她手边，瓷碟磕出一声钝响。',
          '「……你故意的吧？」她脸上的淡笑瞬间裂开，拎起锡罐和玫瑰露利落地塞回木匣，「既然魔王偏爱这股硫磺味，那这壶好茶我可不敢高攀了。」',
          '她端走自己那杯茶，头也不回地出了偏厅。',
        ],
        rewards: { juels: { 8: 110, 5: 95 }, exps: { 23: 2 }, favor: 36 },
      },
      {
        label: '丢张采买批条让她自己置办',
        title: '拍下一张空白签押，省得再听她挑刺。',
        lines: [
          '你喝完半杯茶，从袖中抽出一张盖好魔印的采买批条按在桌上：「细瓷和无烟炭，你自己列单。」',
          '「啊啦，倒比我想的爽快。」她拈起批条扫了一眼，顺手替你续满茶汤。',
          '「细瓷要胎薄不串味的，滤网得用细铜丝。既然你肯认这份体面，往后偏厅的茶水归我管。」',
          '你颔首起身，她已经在批条背面写起了炭火斤两。',
        ],
        rewards: { juels: { 4: 115, 6: 90 }, exps: { 21: 2, 23: 2 }, favor: 42 },
      },
    ],
  },
  {
    id: 'inner_castle_ledger',
    bit: 2,
    title: '内城账册与旧部津贴',
    slot: 'afternoon',
    minDays: 8,
    requireFallen: false,
    intro: [
      '偏厅长桌上码着两摞木皮账册。金红桃执着红墨鹅毛笔翻过几页，把一张折得方正的清单推到桌心。',
      '「啊啦，这批防线补给账挺有意思。草料和箭矢全按满额报销，发到哨卡的实数却少了两成，转编旧部的月例也被刮了一截。」',
      '她放下笔，指尖敲了敲清单末尾那行俘虏名册：「顺带一提，我几个旧部还关在下层潮湿牢房里，再捂下去关节都要废了。」',
      '「账目猫腻我都拿红笔圈出来了。怎么样，雇我当参谋，这笔买卖划算吗？」',
    ],
    choices: [
      {
        label: '把内城补给账全推给她',
        title: '不问多余的话，直接交权让她追账。',
        lines: [
          '你翻过两页红圈，合上账册推回她案头：「往后补给账归你核。牢房的人按军规迁去中层。」',
          '「呵呵，连句试探都没有？就不怕我借机给旧部多划两笔私房钱？」',
          '「多划一文，从你茶钱里扣。」',
          '她失笑一声，把错账单单独抽出来理齐：「行，明天我就叫库房管事过来对质，连本带利替你追回来。」',
        ],
        rewards: { juels: { 4: 90, 7: 110 }, exps: { 23: 2 }, favor: 35 },
      },
      {
        label: '冷声问她是否在替旧部讨价还价',
        title: '拿她与旧部的瓜葛直接施压，试她的底线。',
        lines: [
          '你按住那张俘虏名册，嗓音冷淡：「核账是顺手，替北门旧部求情才是正题吧。」',
          '她眼里的笑意一下冷了下来，背脊挺得笔直：「魔王大可不必把人想得这么不堪。按功发饷、不克扣降卒，连狂王手下的军需官都不敢明目张胆坏这条规矩。」',
          '「你要是连这点账都容不下，这摞册子自己慢慢看便是。」她合上墨水瓶，起身福了个敷衍的贵族礼便往门外走。',
        ],
        rewards: { juels: { 5: 85, 4: 95 }, exps: { 23: 2 }, favor: 32 },
      },
      {
        label: '拎起账册命她现在同去库房',
        title: '不留空话，当场带她去库房开箱对质。',
        lines: [
          '你夹起红圈密布的账册起身：「走吧，现在去库房开箱。」',
          '「哎呀，这雷厉风行的性子倒是痛快。」她立刻起身跟上，沿着石廊报出三批蹊跷的入库编号。',
          '「待会儿你只管坐主位，黑脸我来唱。对付这群爱刮油水的滑头，我闭着眼都能治得服帖。」',
          '半个时辰后，库房管事满头大汗签字画押，克扣的箭矢与津贴当场补齐。',
          '走出库房时，她侧目瞥你一眼：「瞧见没？有我搭把手，省心不少吧。」',
        ],
        rewards: { juels: { 6: 90, 7: 100 }, exps: { 21: 2, 23: 2 }, favor: 38 },
      },
    ],
  },
  {
    id: 'shoulder_ointment_pain',
    bit: 3,
    title: '卸甲后的肩伤擦药',
    slot: 'night',
    minDays: 11,
    requireFallen: false,
    intro: [
      '演武场操练刚散，休息室里飘着股冲鼻的药酒味。金红桃卸了护肩坐在木桌旁，正拧开白瓷瓶。',
      '见你进门，她立刻放平眉心，照旧挂上那副从容笑脸：「啊啦，带操时示范了两趟格挡，旧伤稍微泛酸，抹点活血药酒就好。」',
      '可辛辣药酒刚沾上右肩，她嘴角的笑啪地僵死，猛地倒抽一口冷气，肩头往后一缩，差点把瓷瓶碰翻。',
      '「痛、痛痛痛……这破药酒怎么这么烈，跟拿细针往肉里扎一样！」',
    ],
    choices: [
      {
        label: '接过药棉直接按实揉开',
        title: '不等她客套，按住酸胀的肩头一把推匀药酒。',
        lines: [
          '你按住瓷瓶接过药棉，直接压在她右肩伤处用力推开。',
          '「慢、慢点！你手劲怎么这么狠，存心把我捏青吗！」她疼得眼角泛红，却被你另一手稳稳按住肩窝躲不开。',
          '等药力散开、刺痛退成一阵发麻的热意，她才咬着牙缓过气：「真是够了，比军营里那群粗手粗脚的军医还野蛮。」',
          '你把盖好的瓷瓶搁回桌心：「下次少硬撑。」',
          '「……用不着你教训。」她拉拢衣襟别过脸，脸颊发烫。',
        ],
        rewards: { juels: { 4: 100, 6: 80 }, exps: { 23: 2 }, favor: 38 },
      },
      {
        label: '抱臂冷眼看她自己折腾',
        title: '一言不发盯着这位铁壁总长被几滴药酒逼得狼狈。',
        lines: [
          '你停在两步外没伸手，只静静看着她举着药棉不敢往下贴。',
          '「看什么看！战场上盯着阵型哪顾得上疼，卸了甲怕一回药酒蜇人犯法吗？」她被盯得恼羞成怒，啪地把瓶塞摁回去。',
          '「出去！这件事敢往演武场传半个字，我跟你没完！」',
        ],
        rewards: { juels: { 8: 110, 5: 75 }, exps: { 23: 2 }, favor: 34 },
      },
      {
        label: '丢一盒温和草药膏在桌上',
        title: '收走那瓶烈药酒，换一盒不蜇人的药膏给她。',
        lines: [
          '你把那瓶烈性药酒塞严拿走，从侧柜取出一盒温和草药膏搁在她手边：「用这个。」',
          '她拈起盒盖闻了闻，眉间松开几分：「哎呀，倒还知道备着不蜇人的东西。」',
          '「以前在北门受伤，每次换药都得在部下面前咬牙装没事。没想到落在魔王城里，反倒不用死撑这份面子了。」',
          '「抹完早点歇着。」你交代完便带上了门。',
        ],
        rewards: { juels: { 4: 95, 7: 85 }, exps: { 21: 2, 23: 2 }, favor: 40 },
      },
    ],
  },
  {
    id: 'burn_old_seal',
    bit: 4,
    title: '焚毁旧徽记与新誓约',
    slot: 'night',
    minDays: 14,
    requireFallen: true,
    intro: [
      '入夜偏厅只剩壁炉里的松木炭烧得噼啪作响。金红桃坐在矮椅上，指尖慢慢转着一枚掌心大小的旧铜印。',
      '印面上刻着狂王亲卫队长的纹章，边缘已被摩挲得发亮。',
      '听见门响，她偏头望过来，眼角泪痣在火光里一晃：「啊啦，魔王大人来得正好，这出收尾戏正缺个看客。」',
      '她没有半分迟疑，手腕一扬，把最后一枚旧主封蜡印章径直丢进了赤红的炭火心。',
      '木柄瞬间蹿起橘红火舌，铜面迅速被烟火熏黑。她拍了拍手上的细灰，站起身直视着你。',
      '「旧账翻篇了，留着那玩意儿反倒碍眼。」',
      '「从今往后，我心里只认这一座城。替魔王大人守门户，可比守着过去那些虚名痛快多了。」',
    ],
    choices: [
      {
        label: '沉默看着旧印化灰',
        title: '不表态也不劝慰，只静静陪她看到木柄燃尽。',
        lines: [
          '你拉过矮椅坐下，盯着火舌把木柄吞成一截白灰，全程没说一句话。',
          '「呵呵，我还以为魔王大人至少会问一句，我真不心疼从前那些年？」',
          '「烧都烧了，问来无用。」',
          '她听完低笑出声，拎起火边温着的锡壶替你斟了半杯热茶：「说得也是。真丢进火里才发觉，手轻快得很呢。」',
          '「来吧，趁热喝。明早城防排班我还得找你拍板呢。」',
        ],
        rewards: { juels: { 4: 50, 7: 30 }, exps: { 23: 2 }, favor: 9 },
      },
      {
        label: '冷声问她怕不怕人骂背主',
        title: '故意拿“背叛旧主的女人”踩她的雷区。',
        lines: [
          '你抬眼盯着她：「亲手烧了旧主印章，就不怕城内外戳你脊梁骨？」',
          '她眼里的笑意瞬间冷成寒霜，反而往前逼近半步盯住你：「魔王大人拿这种话试我，未免太刻薄了些。」',
          '「我把旧主卖给你的时候，就已经没打算留退路。外人爱怎么嚼舌根随他们去，唯独你没资格拿这个拿捏我。」',
          '屋里静了两息，她才重新露出带刺的笑，指尖轻轻点在你手背上：「还是说，你其实是吃旧主的醋了？」',
          '「……少胡扯。」你反手压住她不安分的手指。',
        ],
        rewards: { juels: { 8: 45, 5: 30 }, exps: { 23: 2 }, favor: 8 },
      },
      {
        label: '把魔城内政新印丢进她掌心',
        title: '旧的烧了，直接赐下新名分。',
        lines: [
          '你从袖中滑出一枚新刻的黑曜石私印，啪地落进她摊开的掌心：「北门防务与内城账目，以后用这枚盖。」',
          '她捏紧微凉的石印顿了两秒，唇角慢慢舒展开：「啊啦……魔王大人这一手，可比说十句漂亮话都管用。」',
          '「既然收了你的印，往后这笔账可就彻底绑死在一块了。你可别半途嫌我管得太宽哦。」',
          '炭火噼啪炸响，她将新印仔细收进贴身暗袋。',
        ],
        rewards: { juels: { 6: 40, 4: 40 }, exps: { 21: 2, 23: 2 }, favor: 10 },
      },
    ],
  },
  {
    id: 'tipsy_jealous_night',
    bit: 5,
    title: '微醺夜话与成熟吃醋',
    slot: 'night',
    minDays: 17,
    requireFallen: true,
    intro: [
      '晚宴散后书房安静下来，门外响起三声不紧不慢的轻叩。',
      '金红桃倚在门框边，一手拎着半瓶莓果酒，另一手晃着两只高脚杯，两颊带着酒后的薄红。',
      '「晚上好呀，魔王大人。顺路来报一下北门换防的细目……顺便讨个清静地方把这半瓶喝完。」',
      '她把酒瓶搁在你的文书边，斜靠桌沿仰眼睨着你：「说起来，这几天你往别处跑得可真勤。宴席上跟别的姑娘聊得那么起劲，连正眼都舍不得分给我？」',
    ],
    choices: [
      {
        label: '合上文书只斟半杯酒',
        title: '不辩解，直接把今晚余下的时间空给她。',
        lines: [
          '你合上军报，拎起酒瓶替两只杯子各斟半杯：「说完了就坐。」',
          '「呵呵，我就喜欢你这么干脆。」她接过杯子与你轻碰一声，仰头啜了一口。',
          '「城里女孩子多，我自然不会像小丫头那样哭闹。只是魔王大人心里最靠前的位置，可得一直给我留着。」',
          '她搬过椅子挨着桌沿坐下，慢条斯理地挑起宴席上的趣事聊起来。',
        ],
        rewards: { juels: { 4: 50, 5: 35 }, exps: { 23: 3 }, favor: 10 },
      },
      {
        label: '冷淡说城务忙没空陪饮',
        title: '故意不接她的醋意，把酒瓶推回桌沿。',
        lines: [
          '你没碰酒杯，只把桌上的军报翻开一页：「今晚还有两份城防单要核，你自便。」',
          '金红桃晃杯的手停在半空，随即笑吟吟地把软木塞按回瓶口：「啊啦，既然魔王大人这么忙，那我就不在这儿碍眼了。」',
          '她拎起酒瓶和高脚杯，踩着稳当的步子转身出门，顺手把门带得严严实实。',
        ],
        rewards: { juels: { 8: 45, 5: 40 }, exps: { 23: 3 }, favor: 9 },
      },
      {
        label: '扣住她手腕把人拉近案边',
        title: '懒得听她绕弯子，直接用动作压住她的试探。',
        lines: [
          '你伸手扣住她晃着酒杯的手腕，微微用力将她拉到案边站定：「专门拎酒上门，就为了借防务绕弯子？」',
          '她酒杯一晃，差点洒出两滴果酒，那副游刃有余的贵妇腔终于破了一角，仰眼望你时带着几分羞恼：「讨厌啦……拆穿得这么直白做什么。」',
          '「没错，我就是吃醋了。魔王大人既然听明白了，今晚这半瓶酒，你总得陪我喝到见底才准放我走吧？」',
          '你松开手腕，端起她递来的高脚杯一饮而尽。',
        ],
        rewards: { juels: { 6: 35, 4: 45 }, exps: { 21: 2, 23: 2 }, favor: 10 },
      },
    ],
  },
];

async function run_daily_heart_castle(rand = (n) => Math.floor(Math.random() * n), slot = null) {
  if (!era.getAddedCharacters().includes(CID)) return false;
  if ((era.get(`cflag:${CID}:1`) || 0) !== 0) return false;
  if (!can_trigger_castle_daily(CID)) return false;
  if ((era.get(PTJ_ACTIVE_KEY) || 0) !== 0) return false;
  if ((era.get(`cflag:${CID}:1802`) || 0) >= 1 || (era.get(`cflag:${CID}:9392`) || 0) > 0) return false;
  if ((era.get(`mark:${CID}:3`) || 0) > 1) return false;

  const base_hp = era.get(`base:${CID}:体力`) || 0;
  const max_hp = era.get(`maxbase:${CID}:体力`) || 1;
  if (base_hp < max_hp * 0.3) return false;

  const day = era_flag.day_count || 0;
  const last_day = era.get(LAST_DAY_KEY) || -10;
  if (day - last_day < 3) return false;

  const mask = era.get(MASK_KEY) || 0;
  const is_fallen =
    (era.get(`talent:${CID}:85`) || 0) === 1 ||
    (era.get(`talent:${CID}:76`) || 0) === 1;

  const pool = SCENES.filter((s) => {
    if (slot && (s.slot || 'afternoon') !== slot) return false;
    if ((mask & (1 << s.bit)) !== 0) return false;
    if (s.requireFallen && !is_fallen) return false;
    return true;
  });

  if (pool.length === 0) return false;
  if (rand(100) >= 65) return false;

  const scene = pool[rand(pool.length)];
  era.set(MASK_KEY, mask | (1 << scene.bit));
  era.set(LAST_DAY_KEY, day);

  await with_style('narrative', async () => {
    era.drawLine();
    era.print(`【魔王城日常 / ${scene.title}】`);
    for (const line of scene.intro) {
      era.print(line);
    }
    era.print('');
    let choice = 1;
    for (;;) {
      for (let i = 0; i < scene.choices.length; i += 1) {
        const c = scene.choices[i];
        era.printButton(c.label, i + 1, { title: c.title });
      }
      const inp = await era.input();
      if (inp === 1 || inp === 2 || inp === 3) {
        choice = inp;
        break;
      }
      era.print('（请输入有效的选项序号 1 / 2 / 3）');
    }
    era.drawLine();
    const picked = scene.choices[choice - 1];
    for (const line of picked.lines) {
      era.print(line);
    }
    grant_heart_rewards(picked.rewards);
    await era.waitAnyKey();
  });
  return true;
}

register('金红桃城务日常(午)', (rand) => run_daily_heart_castle(rand, 'afternoon'), { slot: 'afternoon', interactive: true, priority: 70, group: 'castle', key: '金红桃城务日常', focusCid: CID });
register('金红桃城务日常(夜)', (rand) => run_daily_heart_castle(rand, 'night'), { slot: 'night', interactive: true, priority: 55, group: 'castle', key: '金红桃城务日常', focusCid: CID });

module.exports = { SCENES, run_daily_heart_castle, grant_heart_rewards };
