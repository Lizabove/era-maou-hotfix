/**
 * @file 白梅花（cid 23 / K10）魔王城专属 3 选 1 日常剧场（6 幕）。
 *
 * 挂载于 `event/daily-scenes.js` 晨间日常分发器。
 * 持久化键：`portcflag:23:白梅花·城务日常进度`（id 62，bit 0..5）、
 *           `portcflag:23:白梅花·城务日常冷却日`（id 63）。
 * 在城门控：仅在 23 白梅花已入队且 cflag:23:1 === 0（已捕获在城待机）时触发。
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { with_style } = require('#/utils/text-style');
const { register } = require('#/event/daily-scenes');
const { can_trigger_castle_daily, apply_daily_favor } = require('#/event/daily-intimacy-gate');

const CID = 23;
const MASK_KEY = 'portcflag:23:白梅花·城务日常进度';
const LAST_DAY_KEY = 'portcflag:23:白梅花·城务日常冷却日';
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

function grant_club_rewards(rewards = {}) {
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
    era.print(`【结算】白梅花：${parts.join(' / ')}`);
  }
}

const SCENES = [
  {
    id: 'mana_circuit_heat',
    bit: 0,
    title: '西塔结界与发烫的魔力回路',
    slot: 'night',
    minDays: 2,
    requireFallen: false,
    intro: [
      '书房案头摊着西塔结界阵图，几道淡蓝术纹正滋滋发亮。白梅花拿袖口擦掉镜片上的炉灰雾，朝你招手。',
      '「别光看着呀，魔王。外环回路太紧，借你指尖搭一下共鸣，几息就好。」',
      '两指刚一相贴，滞留节点的余流骤然倒灌进她腕脉。她整个人一颤，镜片瞬间蒙上白雾，桌下双膝下意识并得死紧。',
      '「才、才不是奇怪反应！只是魔力回流过载……先别松手，帮人家稳住流向。」',
    ],
    choices: [
      {
        label: '扣紧指节反向加压灌入魔力',
        title: '不按她说的稳流，反手往她经脉深处多送三分魔力。',
        lines: [
          '你反手扣住她指节，把一股更重的魔力顺着经脉直接压了进去。',
          '「等、等等！谁让你往深处送的！」她腰背绷紧，腿软得半靠在书案边，呼吸全乱了。',
          '「明知道人家体质对魔力共鸣敏感，还故意拿这种手法试探，真是好狡猾……」',
          '「再不收手，今晚结界图可画不完了。」她斜睨过来，嘴上警告却没抽手。',
        ],
        rewards: { juels: { 5: 95, 7: 85 }, exps: { 23: 2 }, favor: 32 },
      },
      {
        label: '直接抽手冷眼看她硬撑',
        title: '收回魔力，静静看她发抖的指尖和并紧的膝盖。',
        lines: [
          '你干脆抽回手，目光掠过她桌面下夹紧的双膝：「魔力过载会站不稳？」',
          '「胡说！我可是活了二十七年的正经研究者！」她啪地按住阵图，随即反手攥住你的手腕，压低声线挑衅，「嘛，既然你非要打破砂锅问到底，敢不敢把门栓扣上亲自验算？」',
          '你没搭腔，她哼了一声松开手，低头重新蘸墨。',
        ],
        rewards: { juels: { 8: 95, 5: 90 }, exps: { 23: 2 }, favor: 30 },
      },
      {
        label: '摘下她起雾的眼镜放案边',
        title: '取下蒙雾镜架，省得她看不清阵图。',
        lines: [
          '你伸手取下她鼻梁上起雾的眼镜搁在墨瓶旁，微凉指背顺手贴过她发烫的颊侧。',
          '没了镜片遮挡，她眼神有些迷蒙，下意识蹭了下你的掌心：「……手心倒是凉的。」',
          '过了两息，她又低笑出声：「光给脸颊降温可不够哦，烧得最厉害的地方明明在下头。先把阵图晾着吧，魔王？」',
          '「画完再说。」你把眼镜重新递回她手里。',
        ],
        rewards: { juels: { 4: 95, 5: 85 }, exps: { 21: 1, 23: 2 }, favor: 34 },
      },
    ],
  },
  {
    id: 'secret_lab_notes',
    bit: 1,
    title: '藏在书堆里的私密观察手记',
    slot: 'afternoon',
    minDays: 4,
    requireFallen: false,
    intro: [
      '西塔藏书室潮气重，白梅花正把几卷发霉的古魔导卷轴摊开晾晒，木桌角那摞手稿忽然一歪。',
      '你伸手扶住书堆，一张对折的薄纸从皮夹底层滑落桌面。上面用工整字迹密密麻麻记着一列对照表，写的竟是她自己双重感官同时受激的失控时长。',
      '她啪地拿巴掌拍死那页纸，脸上腾地烧透：「你看到哪一行了！这是为了监控魔力波动才记的严肃一手数据！」',
      '见你神色如常、半点没有嫌恶的意思，她咬了咬唇，又把折页拎起来晃了晃。',
    ],
    choices: [
      {
        label: '冷声念出最露骨那行备注',
        title: '把刚才瞥见的三分钟阈值原样复述出来。',
        lines: [
          '「两处同时受激撑不过三分钟。实测还是保守估算？」',
          '她顾不上学者体面，探身一把拿手掌捂住你的嘴：「住口啦！那是一个人独处时记的粗略草稿！」',
          '发觉两人挨得极近，她反而不退了，透过镜片眯起眼：「既然魔王质疑精度，今晚换我记你的反应，看谁先求饶？」',
          '你拨开她的手：「先把发霉卷轴晒完。」',
        ],
        rewards: { juels: { 8: 100, 5: 90 }, exps: { 23: 2 }, favor: 30 },
      },
      {
        label: '问她是不是缺个对照组样本',
        title: '顺着她的学术腔反将一军。',
        lines: [
          '「一个人测会有误差。缺对照组？」',
          '她眼里的试探一下化成兴味，搁下鹅毛笔勾住你的指节往前一带：「这可是你主动送上门的，待会儿招架不住不许溜。」',
          '「第一项写着被你盯着看心跳就会乱。来，自己按着确认准不准？」',
          '她拉着你的手往自己身前带了半寸，声线又软又挑衅。',
        ],
        rewards: { juels: { 5: 100, 7: 85 }, exps: { 21: 1, 23: 2 }, favor: 34 },
      },
      {
        label: '把折页推回去让她收好',
        title: '不多置评，只扶正歪斜的图谱。',
        lines: [
          '你把散落的卷轴理齐，顺手把折页推回她手边：「自己收好，别让哥布林扫进废纸堆。」',
          '她指腹摩挲着纸边，刚才那股强装镇定的劲头散了些：「从前总觉得拆成冷冰冰的数据，就能假装自己没那么难熬。」',
          '「可看你半点不嫌弃，这些记录倒显得没意思了。今晚把纸笔收起来，换你陪人家重写一页？」',
          '你没点头也没摇头，只转身去关发潮的木窗。',
        ],
        rewards: { juels: { 4: 95, 6: 85 }, exps: { 23: 2 }, favor: 36 },
      },
    ],
  },
  {
    id: 'twenty_seven_tease',
    bit: 2,
    title: '别拿二十七岁当小姑娘',
    slot: 'afternoon',
    minDays: 6,
    requireFallen: false,
    intro: [
      '午后书房木门被啪地推开。白梅花快步走到案前，把一颗彩纸包的蜂蜜水果糖拍在公文正中。',
      '「你新招的杂役眼神是不是有问题？人家刚巡完西塔回来，他居然把我当成迷路的见习生，塞颗糖哄我别怕黑！」',
      '见你目光落回糖果、神色间带了点若有似无的玩味，她推了推眼镜，索性绕过桌角欺身撑住椅背把你圈在原处。',
      '「哼哼，你也觉得人家好欺负吗？看来不亲自让你见识见识二十七岁大人的厉害，你是真打算把人家当小丫头哄了呀，魔王。」',
    ],
    choices: [
      {
        label: '伸手按住她手腕揭穿她发抖',
        title: '不退反进，直接指出她撑着椅背的指尖发烫。',
        lines: [
          '你抬眼迎上去，指尖顺势搭上她撑着椅背的手腕：「二十七岁的大人，脉搏跳这么急？」',
          '「什、什么呀，那是刚调完魔力阵留下的余热！」她脸颊刷地烧红，却硬撑着没退半步。',
          '「好狡猾的家伙，明明是我来讨公道，怎么三言两语反倒被你牵着走……今晚关上门，可别怪人家把成年人的手段全使出来。」',
          '你松开手腕，她哼了一声把糖果抓回兜里。',
        ],
        rewards: { juels: { 5: 95, 8: 90 }, exps: { 23: 2 }, favor: 36 },
      },
      {
        label: '剥开糖纸把糖塞回她手里',
        title: '面不改色地把糖果剥好递回去，继续踩她雷区。',
        lines: [
          '你慢条斯理剥开彩纸，把蜂蜜糖放进她摊开的掌心：「既然给都给了，吃了别浪费。」',
          '她眼底那点挑衅瞬间冻住，推了推眼镜冷笑一声：「好啊，拿颗糖打发二十七岁的女人，魔王还真会挑人惹。」',
          '她把糖啪地拍回公文上，转身拉开门大步离开，门板震得窗框发响。',
        ],
        rewards: { juels: { 4: 90, 5: 95 }, exps: { 21: 1, 23: 2 }, favor: 38 },
      },
      {
        label: '靠回椅背冷淡请她示范',
        title: '好整以暇地往后一靠，看这位嘴硬学者敢不敢真动手。',
        lines: [
          '你舒展肩背靠回木椅，淡淡抬眸：「那就示范看看。」',
          '她膝盖往前一顶，指尖顺着你手腕内侧慢悠悠滑过一寸：「哟，口气不小嘛。人家比城里其他姑娘多攒了二十多年耐心，还天生多出一份本钱。」',
          '「现在把书房门反锁起来，你猜最后谁先求饶？」',
          '见你神色不动，她轻笑一声直起身，顺手收起糖纸：「今晚公文早点批完，别让我等太久。」',
        ],
        rewards: { juels: { 5: 110, 6: 85 }, exps: { 21: 1, 23: 2 }, favor: 34 },
      },
    ],
  },
  {
    id: 'fogged_glasses_potion',
    bit: 3,
    title: '起雾的镜片与失控的冷静药剂',
    slot: 'night',
    minDays: 8,
    requireFallen: false,
    intro: [
      '深夜研究室门缝飘出甜腻辛辣的药雾。推开门，炼金天平还歪在一边，铜锅正咕嘟冒着白烟。',
      '白梅花坐在高脚凳上，镜片蒙满白雾，双腿不安分地并拢又挪动，连呼吸都发乱。',
      '原想熬镇静药压住体内燥热，偏偏天平被魔物碰歪、她自己又手抖滴错催发液，药效彻底倒转。',
      '见你想转身去端冷水，她一把攥住你的袖边，指尖烫得发抖：「别走呀……药配反了，冷水压不住的。比魔药管用的解法就在眼前，你忍心丢下人家？」',
    ],
    choices: [
      {
        label: '熄火开窗只握住她手腕降温',
        title: '先关铜炉散药雾，再按住她脉门替她压躁动。',
        lines: [
          '你反手熄掉酒精火苗推开木窗，拉过圆凳坐下握住她发烫的手腕。',
          '「平时一个人关在屋里熬一熬就能过去，今天怎么越压越难受……」她把额头抵在你肩侧，尾音发颤。',
          '「怪事，你一坐过来，脑子里那股乱劲倒听话了一半。以后别费劲熬药了，直接找你借凉气好不好？」',
          '「先把天平校回原位。」你松开手起身。',
        ],
        rewards: { juels: { 4: 100, 5: 95 }, exps: { 23: 2 }, favor: 40 },
      },
      {
        label: '顺势凑近问她到底要什么解法',
        title: '步步紧逼，逼这位爱拿术语遮掩的学者亲口讨要。',
        lines: [
          '你顺着她的拉扯俯身凑近：「什么解法，自己说清楚。」',
          '「明明什么都知道，还故意逼人家亲口说，真是坏心眼。」她松开袖边勾住你的手指，引向自己发烫的颈侧。',
          '「人家这身体本来就容易积攒燥热，药剂又把火候添了三成。今晚门都关好了，魔王别回房睡了吧，留下来把这股火泄干净？」',
          '她眼底带着二十七岁女人的直白挑衅，拉着你没打算松手。',
        ],
        rewards: { juels: { 5: 115, 8: 95 }, exps: { 21: 1, 23: 2 }, favor: 38 },
      },
      {
        label: '甩开袖角叫她自己喝冷水硬扛',
        title: '冷面抽身，不吃她这套借药撒娇的把戏。',
        lines: [
          '你抽回被攥住的袖角，把墙角冷水壶往实验台上一顿：「配错剂量自己收拾，喝完冷静再睡。」',
          '她盯着晃动的水壶愣了两息，气得摘下起雾的眼镜往桌上一搁：「……冷血的魔王。行，我自己熬，明天别指望我替你修西塔结界！」',
          '你带上门离开，屋里很快传来重重翻书的闷响。',
        ],
        rewards: { juels: { 8: 105, 6: 85 }, exps: { 23: 2 }, favor: 36 },
      },
    ],
  },
  {
    id: 'dual_first_verify',
    bit: 4,
    title: '双重初次的秘密验算',
    slot: 'night',
    minDays: 10,
    requireFallen: true,
    intro: [
      '夜深起居室只留一盏魔法提灯，案头研究手记已被合上推到一旁。',
      '白梅花坐在床沿朝你招手，镜片后那双眼睛没了白天的学究冷意，两颊泛着薄红。',
      '你刚走近，她便主动牵起你的指尖，毫不避讳地往自己发烫的小腹下方带去。',
      '掌心隔着布料触到一处紧绷昂扬的异样轮廓，脉动正顺着指腹往上传。',
      '「从前在家时，我连独处都得把房门反锁三道，生怕让人撞见这具天生多出一份本钱的身子。」',
      '她偏头笑得坦荡又带钩子，指腹摩挲你的手背：「可你每次碰上来眼神都亮得很。」',
      '「既然如此，今晚灯下就不藏着了。全城独一份的双倍快乐，魔王大人要不要一寸寸验算清楚？」',
    ],
    choices: [
      {
        label: '顺着她的手直接按实轮廓',
        title: '不退不避，掌心稳稳覆上去摩挲试探。',
        lines: [
          '你顺着她的牵引将掌心彻底按实，指腹顺着早已苏醒的轮廓不疾不徐地摩挲。',
          '「等、等等，一上来就找这么准也太犯规了吧！」她指尖抠紧你肩头，呼吸瞬间断成细碎短气。',
          '「两边一起发烫根本压不住呀……不过只要是魔王大人，两份初次都交给你慢慢验算也行♡」',
          '她把发烫的额头抵在你颈侧，低声催你手别停。',
        ],
        rewards: { juels: { 5: 55, 6: 40 }, exps: { 21: 1, 23: 2 }, favor: 11 },
      },
      {
        label: '冷淡点破她其实两头都是雏儿',
        title: '故意拿她的双重初次戳破她的熟女架子。',
        lines: [
          '你反手扣住她领路的手腕，淡淡开口：「嘴上摆满理论，其实两头都是雏儿吧。」',
          '她整个人一僵，从容坏笑当场碎成羞恼：「好狡猾，干嘛偏挑这时候拆穿人家！」',
          '「嘛，活到二十七岁才遇上能彻底放开的人，心急点怎么了？前面和后面都快烧起来了，魔王大人光动嘴皮子可糊弄不过去。」',
          '她索性勾住你后颈，自己动着腰蹭上你的掌心。',
        ],
        rewards: { juels: { 5: 55, 8: 45 }, exps: { 23: 2 }, favor: 10 },
      },
      {
        label: '托住她下巴说这身子归你管',
        title: '直白宣示独占，接下这份特殊体质。',
        lines: [
          '你抬手托住她下巴，迎着她的目光淡淡道：「不怪异。这具身子以后全归我管。」',
          '她怔了两秒，平时爱打圆场的俏皮话全堵在喉口，眼眶微微发红：「小时候听惯了避之唯恐不及的议论，还以为这辈子只能锁在屋里自己熬呢。」',
          '很快她又翘起唇角，拉着你一同倒向床榻：「那往后双份欢愉只留给你一个人，魔王大人可不许半途喊累哦♡」',
        ],
        rewards: { juels: { 4: 55, 5: 45 }, exps: { 21: 1, 23: 3 }, favor: 12 },
      },
    ],
  },
  {
    id: 'midnight_lab_reversal',
    bit: 5,
    title: '攻守易形的深夜研究室',
    slot: 'night',
    minDays: 12,
    requireFallen: true,
    intro: [
      '午夜研究室壁炉余烬正暖。你刚要问魔力笔记写完没有，白梅花先一步反手拨下了木门插销。',
      '她慢条斯理摘下眼镜搁在书架边，走到你跟前扶住双肩，压低嗓音带着二十七岁大人的坏笑。',
      '「平时老被你占尽上风，弄得人家连喘气的空当都没有，太不公平了吧？」',
      '「今晚换个玩法，轮到人家来主导这场私密实验，魔王大人敢不敢配合呀♡」',
    ],
    choices: [
      {
        label: '靠回椅背任她放手主导',
        title: '摊手坐稳，看这位学姐能玩出什么花样。',
        lines: [
          '你往后靠进宽大木椅，神色平静：「随你。」',
          '她跨坐到你膝侧，指尖沿下颌滑落：「别以为装乖我就会手软，攒了这么久的反击方案今晚要试个遍。」',
          '嘴上端着学术腔，她自己却先急促喘起来，双腿夹紧你的腰侧：「虽然人家自己也烧得慌，但今晚绝对要先听见魔王大人求饶♡」',
          '她俯身轻咬你的耳垂，彻底拉开了夜戏。',
        ],
        rewards: { juels: { 6: 50, 5: 45 }, exps: { 21: 2, 23: 2 }, favor: 11 },
      },
      {
        label: '冷声断言她撑不过三息就会先软',
        title: '故意激她的好胜心，看她如何加码。',
        lines: [
          '「你这体质，撑得过三息不先求饶？」',
          '她眯起眼，两手撑住书桌把你圈在身前：「少拿哄小丫头的口气小看人家。平时是我让着你，今天倒要看看谁先喘不过气！」',
          '「人家天生多出一份本钱，今晚保管把魔王大人伺候得服服帖帖的♪」',
          '嘴上嚣张，她扣住你十指按上桌面时指尖却早已发颤。',
        ],
        rewards: { juels: { 5: 55, 8: 40 }, exps: { 23: 3 }, favor: 10 },
      },
      {
        label: '反手扣住她手腕定下上下半场',
        title: '上半场归她折腾，下半场换你彻底讨债。',
        lines: [
          '你反手扣住她作乱的手腕，指腹压住跳动的脉搏：「上半场归你，下半场归我。」',
          '她低笑出声，顺势往你怀里靠深半分：「不愧是魔王大人，半点亏都不肯吃。不过这个提议正合人家心意。」',
          '「先欺负得你手忙脚乱，再被你彻底按着弄软……贪心一点的话，人家确实两样都想要呀♡」',
          '她反扣你的手指拽向长榻，迫不及待开了场。',
        ],
        rewards: { juels: { 4: 50, 5: 50 }, exps: { 21: 2, 23: 3 }, favor: 12 },
      },
    ],
  },
];

async function run_daily_club_castle(rand = (n) => Math.floor(Math.random() * n), slot = null) {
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
    grant_club_rewards(picked.rewards);
    await era.waitAnyKey();
  });
  return true;
}

register('白梅花城务日常(午)', (rand) => run_daily_club_castle(rand, 'afternoon'), { slot: 'afternoon', interactive: true, priority: 70, group: 'castle', key: '白梅花城务日常', focusCid: CID });
register('白梅花城务日常(夜)', (rand) => run_daily_club_castle(rand, 'night'), { slot: 'night', interactive: true, priority: 55, group: 'castle', key: '白梅花城务日常', focusCid: CID });

module.exports = { SCENES, run_daily_club_castle, grant_club_rewards };
