/**
 * @file 普林希斯（cid 32 / K902）魔王城专属 3 选 1 日常剧场（6 幕）。
 *
 * 挂载于 `event/daily-scenes.js` 晨间日常分发器。
 * 持久化键：`portcflag:32:普林希斯·城务日常进度`（id 64，bit 0..5）、
 *           `portcflag:32:普林希斯·城务日常冷却日`（id 65）、
 *           `portcflag:32:普林希斯·相处天数`。
 * 在城门控：仅在 32 普林希斯已入队且 cflag:32:1 === 0（在城待机）时触发。
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { with_style } = require('#/utils/text-style');
const { register } = require('#/event/daily-scenes');
const { can_trigger_castle_daily, apply_daily_favor } = require('#/event/daily-intimacy-gate');

const CID = 32;
const MASK_KEY = 'portcflag:32:普林希斯·城务日常进度';
const LAST_DAY_KEY = 'portcflag:32:普林希斯·城务日常冷却日';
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

function grant_princeth_rewards(rewards = {}) {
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
    era.print(`（${parts.join('，')}）`);
  }
}

const SCENES = [
  {
    bit: 0,
    title: '高塔城垛夜巡与旧鳞片',
    slot: 'night',
    requireFallen: false,
    intro: [
      '夜风刮过魔王城最高处的石台，巡逻魔物刚换过班。两只哥布林正蹲在垛口边偷偷捡拾一块泛着暗光的旧龙鳞，被冷眼一瞪，吓得一溜烟钻回楼梯。',
      '普林希斯收回目光，指尖顺着西段箭垛一块松动的条石摸过去。见你上来，她停手欠身，语调平直得像在宣读古龙法典。',
      '「阁下，第三座箭垛下方的灰浆已经粉化，重锤一砸就会整块崩落。」',
      '「顺便一提，城里那帮魔物总爱捡我蜕下的旧鳞当护身符，把石台踩得满是泥印。高塔既划给我落脚，总得清净些。」',
    ],
    choices: [
      {
        label: '直接批条修垛，不管旧鳞的事',
        title: '冷淡拍板城防修缮，不搭理她的领地癖',
        lines: [
          '「明早叫矮人工匠补灰浆。」你只答了一句正事。',
          '普林希斯略微颔首：「结界挡得住流矢，挡不住雨水渗蚀。阁下肯重实墙，是明智之举。」',
          '她把那块残鳞扫下城墙，重新站回风口：「至于旧鳞，下次我直接拿龙威压一压便是。」',
        ],
        rewards: {"juels":{"4":45,"7":30},"favor":6},
      },
      {
        label: '冷淡反问她是不是把高塔当新巢穴了',
        title: '直接点破古龙刻在骨子里的占地本能',
        lines: [
          '「你把这座塔当新龙巢了。」',
          '普林希斯动作微顿，随即坦然迎上你的目光：「古龙习性如此。既然败于强者并入城认主，落脚的高处自然容不得闲杂人等乱踩。」',
          '她顿了一拍，竟认真反问：「若魔王大人介意我占着顶层石台，明早我换去偏殿檐下也可。」',
          '「不必。看牢西墙就行。」你转身下阶，身后传来她低沉平静的一声应诺。',
        ],
        rewards: {"juels":{"4":40,"5":25},"favor":8},
      },
      {
        label: '不打招呼，直接伸手攥住她的龙角根',
        title: '踩中雷区，试探古龙冷静面具下的真反应',
        lines: [
          '你绕过垛口，二话不说直接一把攥住她敏感的角根往回一按。',
          '普林希斯肩背骤然绷硬，扶在石砖上的五指猛地扣紧，碎石簌簌往下掉，喉间压不住地漏出一声低闷龙吟。',
          '「……阁下，巡防时莫要突然攥角根。」她呼吸瞬间乱了，黑眸直直盯住你，「不是疼。龙血会顺着脊背烧起来，我怕收不住爪子。」',
          '她站直身子退开半步，龙尾却诚实地在石砖上扫出一道急促弧线：「要试探我，回殿里再说。」',
        ],
        rewards: {"juels":{"5":45,"8":30},"favor":9},
      },
    ],
  },
  {
    bit: 1,
    title: '炭盆旁的龙族茶礼与洁癖',
    slot: 'afternoon',
    requireFallen: false,
    intro: [
      '偏厅炉膛炭盆留着火石余温，普林希斯蹙着眉，把公用铜壶里的水全倒进茶盂。',
      '「壶壁生锈，水里全是铁腥味，根本没法入口。」她吐字干脆，丝毫不讲客套。',
      '她取出自带的素瓷茶具，用北麓山泉的沸水里外烫洗足足三遍，才肯投茶入壶，将第一盏推到你面前。',
      '「入口之物马虎不得。魔王大人尝尝，比库房那批陈水干净得多。」',
    ],
    choices: [
      {
        label: '喝完半盏，只评一句「水行」',
        title: '简短认可，不多寒暄',
        lines: [
          '你端杯抿过半盏，搁回桌面：「水行。以后偏厅换北麓泉。」',
          '普林希斯眉梢舒展半分，端起自己的瓷杯浅啜：「古龙活得久，对入口之物挑剔惯了。」',
          '「既然长留魔城，器物净洁这点规矩，普林希斯自己打理便好。」',
        ],
        rewards: {"juels":{"4":45,"7":25},"favor":6},
      },
      {
        label: '故意拿沾了炭灰的手指去碰壶把',
        title: '明知她有洁癖，冷面踩雷看她反应',
        lines: [
          '你刚拨过炭盆，指尖沾着一层细灰，偏直接伸手去拿她刚烫洗三遍的素瓷壶把。',
          '啪的一声，你的手腕被她干脆利落地格开。',
          '「阁下手上全是火石灰。」普林希斯面无表情地把茶壶收进托盘，连半点台阶都不留，「净手之前，这壶茶不奉客。」',
          '她端起全套瓷具起身便往净水间走，背影笔直得毫无商量余地。',
        ],
        rewards: {"juels":{"4":50},"exps":{"21":1},"favor":8},
      },
      {
        label: '桌下脚尖直接踩住她垂落的龙尾',
        title: '不碰茶具，改从桌下施压破她的端庄',
        lines: [
          '你没去碰瓷壶，只在桌沿下抬脚，稳稳踩住她垂在石砖上的那截龙尾。',
          '普林希斯端杯的手猛地一抖，热茶险些泼出杯沿。她深吸一口气放下茶盏，压低声线直视你。',
          '「魔王大人，茶具刚洗净。」她耳廓透红，语气却依旧像在陈述条款，「你这样踩着尾尖磨，茶汤洒了，我又得重烫三遍。」',
          '话音虽冷静，那条尾巴却没有抽回去，反倒顺着你的脚踝慢慢缠紧了半圈。',
        ],
        rewards: {"juels":{"5":45,"8":35},"favor":9},
      },
    ],
  },
  {
    bit: 2,
    title: '演武场试招与古龙耐痛体魄',
    slot: 'afternoon',
    requireFallen: false,
    intro: [
      '正午演武场石砖晒得发烫。普林希斯收起龙威，只拿木剑站在场中，示意两名魔族护卫联手强攻。',
      '左侧护卫一记横劈砸向她肩臂，她不闪不避，硬用小臂格开，木棍震得咔嚓作响，她连眉梢都没动一下。',
      '「发力散，下盘虚。」她反手卸掉护卫兵刃，见你走近，挥手让两人退下，递来一把木剑，「阁下要亲自拆两招吗？」',
    ],
    choices: [
      {
        label: '冷淡评一句「护卫下盘太松」',
        title: '只论操练水准，不多废话',
        lines: [
          '你扫过喘粗气的两名护卫：「下盘太松。加练半个时辰。」',
          '普林希斯收剑入架，神色如常：「魔物惯靠蛮力硬砸，遇上懂卸力的骑士很容易吃亏。往后演武，普林希斯替你盯着便是。」',
          '「准。」你转身离场，她已抬手把木剑重新抛回护卫怀里。',
        ],
        rewards: {"juels":{"4":25,"7":55},"favor":6},
      },
      {
        label: '故意用怜惜口吻问她「疼不疼，歇着吧」',
        title: '精准踩中古龙最讨厌被同情的雷区',
        lines: [
          '你盯着她小臂上那道红印，刻意放缓语调问她疼不疼、要不要回偏殿敷药歇着。',
          '普林希斯脸色骤然沉下来，直直望进你眼底，连敬语都冷了两分：「阁下是在拿人类娇弱女子的标准打量古龙吗？」',
          '「皮肉挨两下算什么，我天生不惧疼痛。败于你是实力使然，若用同情轻慢败者，反倒折辱了这场胜负。」',
          '她把木剑重重插回兵器架，头也不回地转身离开演武场。',
        ],
        rewards: {"juels":{"4":50,"5":30},"favor":8},
      },
      {
        label: '接过木剑，全力朝她肩头劈去',
        title: '不留情面，实打实试她的耐痛底线',
        lines: [
          '你接过木剑，连招呼都不打，手腕一沉便照着她肩窝劈下。',
          '普林希斯眼中闪过一丝兴味，抬剑硬架住这一记重劈，木刃相撞震得虎口发麻，她却纹丝不动。',
          '「这才像样。」她借势贴近半步，呼吸微促，「对古龙不用收手。无论是兵器还是别的，阁下只管往重处落便是。」',
          '你顺势用剑脊轻轻点过她角根侧缘，她浑身一僵，终于后撤半步拉开距离：「……剑招里可没这一路，魔王大人。」',
        ],
        rewards: {"juels":{"6":45,"8":35},"favor":7},
      },
    ],
  },
  {
    bit: 3,
    title: '炭盆边拭角与失控的龙尾',
    slot: 'afternoon',
    requireFallen: false,
    intro: [
      '偏殿炭盆烘得石屋微暖。普林希斯独自坐在矮榻边，手里攥着温湿布巾，偏头慢慢擦拭龙角尖端。',
      '听见门响，她并未起身，只平静抬眼：「阁下若来议事，请容我半刻把角擦净。」',
      '你没有坐到案后，反而径直走到她身后，顺手抽走她指间湿布，掌心隔着温热布料直接按上她自己够不着的角根。',
      '刚一施力，古龙皇女平稳的呼吸瞬间断拍，身后龙尾毫无征兆地弹起，死死缠上你的手腕。',
    ],
    choices: [
      {
        label: '不放轻，一把攥紧角根往后扯',
        title: '把龙角当缰绳施压，逼出她的低吟',
        lines: [
          '你非但没收力，反而五指收拢攥实角根，不轻不重地往后一扯。',
          '「唔……阁下！」普林希斯冷静的声线当场裂开，喉间溢出一声压不住的低哑龙吟，脊背整片发烫。',
          '缠在你手腕上的龙尾骤然勒紧，却不是为了推开，反而把你的掌心往她角根按得更深。',
          '「我说过……那里受不住这种揉法。」她偏过头急促喘气，连颈侧都泛起暗红，「再这样攥着，今晚我可没法正经向你回话了。」',
        ],
        rewards: {"juels":{"4":55,"7":25},"favor":7},
      },
      {
        label: '把湿布丢回她膝上，转身去翻公文',
        title: '点到即止，冷处理留她自己平复',
        lines: [
          '「自己擦。」你把湿布放回她膝头，径直走向书案。',
          '缠在腕上的尾巴僵了一瞬才慢慢松开。普林希斯长吐一口气，低头叠好布巾：「……多谢魔王大人手下留情。」',
          '她神色很快恢复端方，只是那截尾尖仍贴着榻沿轻颤了许久。',
        ],
        rewards: {"juels":{"5":45,"6":60},"favor":8},
      },
      {
        label: '空着的手顺势拧住缠上来的龙尾根',
        title: '双点夹击，看她还怎么硬撑冷静',
        lines: [
          '你按着角根不动，另一只手干脆顺着尾节往回一滑，精准扣住尾根轻轻一捏。',
          '普林希斯浑身猛地一震，刚想出口的法典式说辞全卡死在喉咙里，五指死死揪住榻沿石棱。',
          '「它、它只是本能缠上去的！」她语速难得发急，声音哑得厉害，「角根和尾根一起按，连古龙也稳不住血气……」',
          '你松开手退后半步，她撑着矮榻喘了两息，抬头看你时眼底烧着明晃晃的火气与躁动：「魔王大人，你很清楚自己在挑衅什么。」',
        ],
        rewards: {"juels":{"5":55,"8":40},"favor":9},
      },
    ],
  },
  {
    bit: 4,
    title: '高台舒翼与古龙去留',
    slot: 'afternoon',
    requireFallen: true,
    intro: [
      '阴雨初歇，高台石面上风声极硬。普林希斯独自站在垛口前，难得将背后的古龙双翼彻底展开，迎着冷风抖落翅缘水珠。',
      '听见你的脚步，她侧过半身，翼膜并未急着收回，只平静地任风吹过。',
      '「高处风硬，舒展筋骨正好。想起从前在龙之山脉，雨季整片山谷起雾，飞鸟都懒得出巢。」',
      '她转过身直视你，语气坦荡得像在宣读铁律：「阁下即便今日撤光城外结界与守卫，普林希斯也不会走。古龙认定了更强的伴侣，便只认这一座巢穴。」',
    ],
    choices: [
      {
        label: '冷声问她「若哪天我变弱了呢」',
        title: '按古龙弱肉强食的铁律直面试探',
        lines: [
          '「古龙以强者为尊。若哪天我弱了，你走不走。」',
          '普林希斯愣了半息，随即发出一声低沉笑意，大步迈到你面前站定。',
          '「若真有那一天，说明城外有不开眼的蠢货耗伤了你。轮不到我走，普林希斯会先替你把那些碍事的东西碾碎。」',
          '她抬手按在自己心口，龙翼微敛将冷风挡在身后：「龙印和后背都交出去了，阁下别拿这种假设试我。」',
        ],
        rewards: {"juels":{"4":60},"exps":{"23":2},"favor":10},
      },
      {
        label: '伸手扣住她展开的翼膜根部往石柱压',
        title: '不废话，直接用压迫感回应她的宣誓',
        lines: [
          '你没有接她的话，直接迈步上前，双手扣住她敏感的翼根把人稳稳抵上冰凉石柱。',
          '普林希斯背脊贴上石壁，呼吸一沉，却半点没收翼反抗，反而主动昂起脖颈把喉咙和胸口一并敞开给你。',
          '「……魔王大人还是这么直接。」她指节轻轻搭上你的腰侧，坦率得毫不遮掩，「既已认主，这副身子本来就任你处置。风大，回殿里继续吧。」',
          '她龙尾一卷勾住你的手腕，反手把选择权沉甸甸抛回你掌心。',
        ],
        rewards: {"juels":{"4":50,"6":35},"exps":{"23":3},"favor":12},
      },
      {
        label: '沉默听完，只留一句「明早高台加炭盆」',
        title: '简短拍板，默认这座高台归她',
        lines: [
          '你静静看了她两息，转身往阶下走：「风硬。明早让人在石台背风处多支两口炭盆。」',
          '普林希斯站在风里收拢龙翼，快步跟上你的步子：「阁下嘴上冷淡，记性倒好。」',
          '「走吧。城防册还差最后一页没核。」',
        ],
        rewards: {"juels":{"4":45,"5":35},"exps":{"21":1,"23":1},"favor":10},
      },
    ],
  },
  {
    bit: 5,
    title: '偏殿夜话与古龙种付邀约',
    slot: 'night',
    requireFallen: true,
    intro: [
      '夜深时门扉被敲响三下。普林希斯站在廊灯下，先将一叠核对完毕的城防名册端正放到你案头。',
      '「今日巡防与库房清单均已校毕，无一错漏。」她汇报得条理分明，随后却没有告退的意思，反手把门栓落了下来。',
      '她迈前一步，龙翼微微半张，神色冷静得像在商议军务，说出口的话却直白得毫无遮掩。',
      '「正事了结了。龙血发情才刚起势，今晚我不想独守偏殿。」',
      '「普林希斯不惧疼痛，恢复得也快。阁下不必顾忌轻重，今晚还能再种付几回？」',
    ],
    choices: [
      {
        label: '一把攥住龙角，把人直接拽向内室榻边',
        title: '顺着她的坦率，以最粗暴的方式接下邀约',
        lines: [
          '你连一句废话都没回，直接探手死死攥住她的龙角当缰绳，将这位古龙皇女硬生生拽向内室床榻。',
          '角根传来的灼热拉力让普林希斯喉间闷哼出声，脚步踉跄着跌坐到榻沿，黑眸却烧得愈发坦荡炽热。',
          '「就是这股劲头……」她仰头迎着你拽住角根的手，干脆敞开怀抱与龙翼，主动挺起饱满丰盈的胸口往你掌心送，「不用怜惜，抓紧我的角、狠狠揉就是了。」',
          '你不再客气，一手死扯角根，一手重重揉进那对沉甸甸的饱满软肉里，激得她腰背骤然弓起，连呼吸都断了拍。',
          '龙尾顺势死死盘紧你的腰臀往深处拽，冷静的面具在粗暴施压下彻底烧穿，只剩古龙渴求强者贯通的直白喘息。',
          '「主人，今夜把龙血彻底喂饱之前，可别想轻易停手♡」',
        ],
        rewards: {"juels":{"4":40,"5":65},"exps":{"23":2},"favor":10},
      },
      {
        label: '冷淡敲了敲名册，问她「校对完了？」',
        title: '故意拆台泼冷水，看古龙皇女怎么接招',
        lines: [
          '你指节敲了敲案头那叠名册：「西段箭垛的灰浆单子呢。」',
          '普林希斯眉梢一挑，从袖间摸出另一张折得方正的清单压到你手背下，指腹顺势勾住你的腕骨。',
          '「早备好了，魔王大人。想拿公务搪塞我，这招可不管用。」',
          '她坦然俯身凑近，龙尾已经先一步圈住你的脚踝收紧：「账目清了，夜还长。阁下是自己动手，还是由普林希斯来主导？」',
        ],
        rewards: {"juels":{"4":55,"5":55},"exps":{"21":2,"23":2},"favor":12},
      },
      {
        label: '熄灯锁门，只吐一句「过来」',
        title: '不绕弯子，干脆拍板收下献身',
        lines: [
          '你抬手捻灭案头魔晶灯，只留炭盆一点暗红微光：「过来。」',
          '普林希斯眼中掠过一抹痛快，干脆利落解下佩饰走到榻边：「古龙一旦献身，绝不扭捏。主人今晚只管往深处要便是。」',
          '微凉龙尾顺势卷紧你的腰际，在暗影里将两人彻底扣在一处。',
        ],
        rewards: {"juels":{"5":75},"exps":{"21":2,"23":3},"favor":12},
      },
    ],
  },
];

async function run_daily_princeth_castle(rand = (n) => Math.floor(Math.random() * n), slot = null) {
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
    grant_princeth_rewards(picked.rewards);
    await era.waitAnyKey();
  });
  return true;
}

register('普林希斯城务日常(午)', (rand) => run_daily_princeth_castle(rand, 'afternoon'), { slot: 'afternoon', interactive: true, priority: 70, group: 'castle', key: '普林希斯城务日常', focusCid: CID });
register('普林希斯城务日常(夜)', (rand) => run_daily_princeth_castle(rand, 'night'), { slot: 'night', interactive: true, priority: 55, group: 'castle', key: '普林希斯城务日常', focusCid: CID });

module.exports = { SCENES, run_daily_princeth_castle, grant_princeth_rewards };
