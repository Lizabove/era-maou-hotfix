/**
 * @file 黑方片（cid 22 / K9）魔王城专属 3 选 1 日常剧场（6 幕）。
 *
 * 挂载于 `event/daily-scenes.js` 晨间日常分发器。
 * 持久化键：`portcflag:22:黑方片·城务日常进度`（id 60，bit 0..5）、
 *           `portcflag:22:黑方片·城务日常冷却日`（id 61）。
 * 在城门控：仅在 22 黑方片已入队且 cflag:22:1 === 0（已捕获在城待机）时触发。
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { with_style } = require('#/utils/text-style');
const { register } = require('#/event/daily-scenes');
const { can_trigger_castle_daily, apply_daily_favor } = require('#/event/daily-intimacy-gate');

const CID = 22;
const MASK_KEY = 'portcflag:22:黑方片·城务日常进度';
const LAST_DAY_KEY = 'portcflag:22:黑方片·城务日常冷却日';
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

function grant_diamond_rewards(rewards = {}) {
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
    era.print(`【结算】黑方片：${parts.join(' / ')}`);
  }
}

const SCENES = [
  {
    id: 'greatsword_oil',
    bit: 0,
    title: '演武场的暗黑大剑保养',
    slot: 'morning',
    minDays: 2,
    requireFallen: false,
    intro: [
      '清晨东廓演武场还带着露气，石台边响着粗布擦过铁脊的闷响。',
      '黑方片正给那把双手重剑抹护刃油，脚跟刚往后错半步，靴底就卡进了石板缝里。',
      '「啧，这院子的石板缝宽得能塞进指头，矮人炉子新淬的配重还偏前两指，真是处处不顺手。」',
      '她把剑柄朝你这边转了半寸：「别光杵着看，刚抹完油，敢不敢上手掂掂？」',
    ],
    choices: [
      {
        label: '双手稳稳抬起剑柄',
        title: '沉步发力，把重剑平端离石台半尺。',
        lines: [
          '你没废话，双手扣实剑柄沉腰发力，把重剑稳稳抬离石台半尺。',
          '「哟，居然没砸回石台上？算你有点底子。」她眼睛一亮，上前托住剑脊中段，「这种重家伙不能拿胳膊硬扛，得借腰胯惯性把刃送出去。」',
          '「收招手腕留三分余劲，不然震麻虎口。」',
          '你放回重剑点了下头，她哼了一声：「下回演武场见，再教你两招。」',
        ],
        rewards: { juels: { 7: 95, 4: 80 }, exps: { 23: 2 }, favor: 30 },
      },
      {
        label: '退半步叫她自己挥一招',
        title: '懒得碰这铁块，直接命她当场试剑。',
        lines: [
          '你扫了眼宽阔剑身：「太沉。你挥一招看看。」',
          '「哼，现在知道厉害了？」她抄起剑柄错步退到空地，宽刃呼地劈出一道斜弧，碎草卷出老远。',
          '收剑点地时她气息未乱：「怎么样，没白早起这一趟吧？」',
          '「石板缝下午让人填平。」你丢下一句便转身。',
          '「喂，那顺便把矮人炉子也敲打一下啊！」',
        ],
        rewards: { juels: { 4: 90, 7: 85 }, exps: { 21: 1, 23: 2 }, favor: 32 },
      },
      {
        label: '冷淡评一句擦得比新兵还啰嗦',
        title: '故意泼冷水，戳她侍弄兵刃的细心劲。',
        lines: [
          '你瞥过石台边码得齐整的油罐和磨石：「平时风风火火，擦块铁倒磨蹭半天。」',
          '她倒油的手猛地一抖，油珠差点溅上靴面：「胡说什么！刃口生锈上了战场是要掉脑袋的！」',
          '她啪地盖严油罐塞进木匣，扛起大剑黑着脸大步走出了演武场。',
        ],
        rewards: { juels: { 8: 85, 6: 75 }, exps: { 23: 2 }, favor: 26 },
      },
    ],
  },
  {
    id: 'merchant_ledger',
    bit: 1,
    title: '商贾千金的账本本能',
    slot: 'afternoon',
    minDays: 4,
    requireFallen: false,
    intro: [
      '午后议事厅摊着几叠哥布林后勤交上来的矿砂与魔晶耗材单。',
      '黑方片练完操路过门口，探头瞥见桌角那张精钢报价单，眉毛一下竖了起来。',
      '她大步跨进来抽走炭笔，刷刷三下圈出三行数字：「喂，这批矿砂成色连东之砦三等铁都不如，矮人敢要这个价，你居然真批了？」',
      '「运价翻倍不算，损耗还多报了两成！后勤那帮哥布林真把魔王城当冤大头宰啊？」',
    ],
    choices: [
      {
        label: '拿“商贾千金”四个字取笑她',
        title: '明知这是她的雷区，故意点破她的家世。',
        lines: [
          '你靠向椅背淡淡开口：「不愧是大商行的千金，算盘打得比大剑还顺手。」',
          '她啪地拍在剑柄上，脸腾地涨红：「少提那个！我离家参军就是烦透了家里那股铜臭气和包办婚约！」',
          '她把炭笔重重摔回砚台，扭头摔门而去。',
        ],
        rewards: { juels: { 8: 95, 4: 80 }, exps: { 23: 2 }, favor: 28 },
      },
      {
        label: '把剩下两页单子直接推过去',
        title: '不夸也不问，直接让她把剩下的也核完。',
        lines: [
          '你没多解释，把桌上另外两页未批的铁料与皮革单推到她手边：「一起看完。」',
          '「真拿你没办法，堂堂魔王连市价都不懂。」她拉过木凳坐下，笔尖飞快又划掉两笔重复报销的脚力钱。',
          '「冬末粗铁比开春便宜，他们拿去年旧价套你呢。下回先压两成定金再收货。」',
          '批完她把炭笔一搁：「行了，赶紧叫人去砍价，别白白便宜奸商。」',
        ],
        rewards: { juels: { 7: 100, 4: 85 }, exps: { 23: 2 }, favor: 34 },
      },
      {
        label: '只问她市面精钢底价是多少',
        title: '顺势套出实价，不扯多余闲话。',
        lines: [
          '「东之砦的底价是多少。」你直接发问。',
          '她愣了半息，随即掰着指头把矿砂成色、运费和折耗报了个一清二楚，末了才猛地反应过来自己说太顺溜。',
          '「咳，不过是小时候在家里听管事对账听腻了而已。别用那种眼神看我！」',
          '「记下了。」你提笔在单子上划掉三成报价。',
        ],
        rewards: { juels: { 4: 90, 6: 80 }, exps: { 21: 2, 23: 2 }, favor: 32 },
      },
    ],
  },
  {
    id: 'bruise_ointment',
    bit: 2,
    title: '怕疼战士的跌打药膏',
    slot: 'night',
    minDays: 6,
    requireFallen: false,
    intro: [
      '傍晚回廊没人，黑方片缩在长椅一头，小臂外侧磕出一块巴掌大的青紫。',
      '下午带操替新兵硬挡重劈时她连眉都没皱，此刻指腹刚往淤青上按药膏，却疼得直抽冷气。',
      '听见脚步声，她手一抖差点打翻药罐，匆忙把胳膊往身侧藏：「喂，走路没声的？就是蹭了一下，根本不算伤！」',
    ],
    choices: [
      {
        label: '拿过药罐直接按住淤青揉开',
        title: '不管她炸毛，抓稳小臂把药膏推匀。',
        lines: [
          '你坐到长椅边拿过药罐，扣住她手腕把药膏往青紫处一推。',
          '「痛痛痛！慢点啊你，我自己会涂……喂，轻一点！」她另一手想拍你，被你冷眼一扫又硬生生缩了回去。',
          '等薄荷药力散开，她才别过脸小声嘀咕：「哼，算你手艺还行。不许往演武场传！」',
          '「明天少拿胳膊硬扛。」你盖好药罐放回她膝头。',
        ],
        rewards: { juels: { 4: 95, 7: 90 }, exps: { 23: 2 }, favor: 36 },
      },
      {
        label: '抱臂站着看她吸凉气',
        title: '一言不发，看这位前锋悍将怎么圆场。',
        lines: [
          '你停在两步外没动，只盯着她发红的眼眶：「不疼？」',
          '「废话！这破药膏掺了薄荷脑，凉得扎人罢了！」她气呼呼拧紧瓶盖抄进怀里，「少在这儿看笑话，我回房自己抹！」',
          '她甩着垂发辫大步拐过石柱，脚步快得像在逃命。',
        ],
        rewards: { juels: { 8: 110, 5: 80 }, exps: { 23: 2 }, favor: 34 },
      },
      {
        label: '丢一卷干净棉布在她膝头',
        title: '不多废话，留下一卷绷带任她自己处置。',
        lines: [
          '你从袖里摸出一卷干净棉布搁在她膝头：「抹完缠上，别磨破皮。」',
          '她盯着那卷布卡了半拍，哼了一声抓进手里：「啰嗦得跟军医似的。这点小伤哪耽误得了明天挥剑。」',
          '「随你。」你转身继续往内厅走。',
          '「……喂！谢了啊！」身后传来一句不太情愿的大嗓门。',
        ],
        rewards: { juels: { 4: 100, 6: 85 }, exps: { 21: 1, 23: 2 }, favor: 38 },
      },
    ],
  },
  {
    id: 'kitchen_stew',
    bit: 3,
    title: '灶房炖肉与大胃王较劲',
    slot: 'afternoon',
    minDays: 8,
    requireFallen: false,
    intro: [
      '晚饭点过了半个时辰，灶房里还飘着红烧炖肉的油香。',
      '推门进去，黑方片面前并排摆着两大碗堆成小山的炖肉，腮帮子塞得鼓鼓囊囊。',
      '门一响她猛地把两只大碗往怀里一护，满脸通红：「喂，进来不知道敲门啊！练完剑饿了多吃两碗犯法吗！」',
      '瞪完你两秒，她又挠挠脸颊，抓起公筷夹了最大一块肉递过来：「看什么看，要吃自己拿碗。」',
    ],
    choices: [
      {
        label: '拿副碗筷坐对面直接吃',
        title: '不客套，接过肉块坐下开动。',
        lines: [
          '你去灶边取了空碗竹筷，在木桌对面坐下接住那块炖肉。',
          '「这才痛快！锅里还温着半锅，先放筷子算输。」她大口扒着麦饭，顺口念叨起旧事。',
          '「以前守东之砦，补给晚两天就得啃硬盐饼配冷水，咬得牙床发酸。哪像现在随时有烂糊肉吃。」',
          '她又往你碗里舀了一勺肉汤：「快吃，少发呆。」',
        ],
        rewards: { juels: { 4: 100, 7: 95 }, exps: { 23: 2 }, favor: 38 },
      },
      {
        label: '冷淡盯着她护食的动作',
        title: '不急着接肉，只拿刚才那幕逗她。',
        lines: [
          '「护碗比守东门还严实。」你淡淡丢出一句。',
          '她筷子啪地敲在碗沿，脸红到脖子根：「少得意！挥一下午重剑消耗多大你知道吗？再贫嘴这块肉我自己吃了！」',
          '她气呼呼把肉收回自己碗里，三两口扒完麦饭，端着空碗冲向水池。',
        ],
        rewards: { juels: { 8: 105, 6: 85 }, exps: { 23: 2 }, favor: 36 },
      },
      {
        label: '顺口让灶房往后多炖半锅',
        title: '简短拍板，免得她每次躲在饭点后加餐。',
        lines: [
          '你接过肉块尝了一口：「以后演武场收操，让灶房给你留一份热的。」',
          '她咀嚼的动作停了半拍，别开眼嘟囔道：「谁稀罕搞特殊……不过比啃东之砦冷干粮强多了。」',
          '「吃完早点歇着，明早还要验矿砂。」',
          '「知道啦，管得真宽。」她把另一碟配菜往你手边推了推。',
        ],
        rewards: { juels: { 4: 110, 5: 85 }, exps: { 21: 1, 23: 2 }, favor: 42 },
      },
    ],
  },
  {
    id: 'letter_home',
    bit: 4,
    title: '写给老家的报平安信',
    slot: 'night',
    minDays: 10,
    requireFallen: true,
    intro: [
      '夜深了，偏厅桌边滚着四五个揉皱的纸团，墨水瓶还敞着口。',
      '黑方片伏在案上，倒捏着羽毛笔把笔杆尾端咬得嘎吱作响，眉头拧成死结。',
      '听见脚步声，她一把拿胳膊肘压住信纸回头瞪你：「喂，走路带点响行不行！」',
      '见你站着没走，她泄了气似的挪开手肘，露出底下涂改得乱七八糟、只勉强凑出三行字的短笺。',
      '「别看了。离家这么些年连个口信都没捎回去，总得写句我还活着，免得老家那对老古董以为我饿死在外头。」',
      '她把笔往砚台上一搁，叹了口气：「可提笔就烦，那些客套词我一个字都写不下去。」',
    ],
    choices: [
      {
        label: '扫一眼信纸叫她直接写大白话',
        title: '划掉那些别扭客套，让她照平时说话写。',
        lines: [
          '你瞥过纸上生硬的寒暄：「太假。直接写吃得好、不回去相亲就行。」',
          '她愣了一瞬，扑哧笑出声，重新蘸墨落笔：「也是，我从小没跟老头子说过文绉绉的话，写太客气反倒像别人冒充的。」',
          '三两行收尾折进信封，她把信按在掌心抬头看你：「旧账翻篇了，魔王大人。往后这儿才是我自己选的地方，你可别想赶我走。」',
          '「留着便是。」',
        ],
        rewards: { juels: { 4: 55, 7: 35 }, exps: { 23: 2 }, favor: 10 },
      },
      {
        label: '冷声问她是不是后悔逃婚了',
        title: '故意拿她当年逃婚的事激她表态。',
        lines: [
          '你捏起桌角一个废纸团：「大半夜写信，后悔当年跑出来了？」',
          '她一把抢回纸团拍在桌上，脸涨得通红：「胡说什么！我当年跑路是不甘心当摆设，现在在这儿能挥剑、想骂就骂，舒坦多了！」',
          '她飞快落款封口，瞪着你硬邦邦补了一句：「哼，魔王大人少得意，我只是觉得待在你身边比回老家痛快，不行啊？」',
          '你没再接话，只看着她把信塞进信封。',
        ],
        rewards: { juels: { 8: 45, 5: 35 }, exps: { 23: 2 }, favor: 9 },
      },
      {
        label: '说后天行商走货顺路捎去',
        title: '直接给出稳妥的送信渠道。',
        lines: [
          '「后天有信得过的行商往人间界走货，写完放我案头，顺路捎去。」',
          '她咬笔杆的动作停住，小声嘀咕道：「走商队确实比驿站稳妥，不容易漏风声。」',
          '她利落地写完最后两句，拿火漆封好递过来：「那拜托你了，魔王大人。信寄出去，这桩心事就算彻底结了。」',
          '你接过信封收进袖中，吹灭了桌上多余的那盏油灯。',
        ],
        rewards: { juels: { 4: 50, 6: 40 }, exps: { 21: 2, 23: 2 }, favor: 11 },
      },
    ],
  },
  {
    id: 'moonlit_sword_coax',
    bit: 5,
    title: '月下挥剑与笨拙撒娇',
    slot: 'night',
    minDays: 12,
    requireFallen: true,
    intro: [
      '夜里演武场空无一人，黑方片收剑入鞘，抹了把额角薄汗，没像白天那样大嗓门叫阵。',
      '她把重剑斜靠在石栏边，慢吞吞坐到你身旁石阶上，肩膀挨得极近。',
      '「……喂，魔王大人，你忙活一整天，累不累？」',
      '问完她自己先别扭地哼了一声，手却探过来一把扣住你的五指，攥得死紧。',
    ],
    choices: [
      {
        label: '反手扣紧她的手没说话',
        title: '不拆穿她的别扭，任由她拉着。',
        lines: [
          '你没说话，只反手扣紧她带茧的掌心。',
          '「哼，走过来脚步都比平时沉，逞什么强。」她往你肩边又挪了半寸，「我刚练完剑身上热，借你靠一会儿又不少块肉。」',
          '演武场起了一阵夜风，她老老实实牵着你的手，隔一会儿就捏一下你的指节。',
        ],
        rewards: { juels: { 4: 55, 5: 35 }, exps: { 23: 3 }, favor: 11 },
      },
      {
        label: '冷淡点破她白天嚣张晚上黏人',
        title: '直白拆穿她的反差，看她怎么嘴硬。',
        lines: [
          '你低眼瞥向交握的双手：「白天挥剑嗓门震半座城，晚上倒挺会粘人。」',
          '她猛地转头瞪你，脸在月光下红得发黑：「笨蛋，谁黏人了！我只是顺便发发善心关心你一句！」',
          '你作势要抽手，她反而急了，两手一起把你的手腕死死按在自己膝头上：「不许抽！我就不能偶尔安静陪魔王大人坐会儿吗！」',
          '你停住动作，她才哼了一声别过脸去。',
        ],
        rewards: { juels: { 8: 50, 5: 40 }, exps: { 23: 3 }, favor: 10 },
      },
      {
        label: '起身拽她回堡里喝热汤',
        title: '出了一身汗别吹冷风，直接带回主堡。',
        lines: [
          '你拉着她的手起身：「刚出完汗，别在这儿吹风。回去喝汤。」',
          '「明明是我先问你累不累的，怎么反过来管我了。」她单手把重剑捞起来扛在肩头，另一只手却丝毫没松开。',
          '「先说好，回廊撞见哨兵我也不松手。谁爱看谁看去。」',
          '「走吧。」你带头迈下石阶。',
        ],
        rewards: { juels: { 6: 40, 4: 50 }, exps: { 21: 2, 23: 2 }, favor: 12 },
      },
    ],
  },
];

async function run_daily_diamond_castle(rand = (n) => Math.floor(Math.random() * n), slot = null) {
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
    grant_diamond_rewards(picked.rewards);
    await era.waitAnyKey();
  });
  return true;
}

register('黑方片城务日常(晨)', (rand) => run_daily_diamond_castle(rand, 'morning'), { slot: 'morning', interactive: true, priority: 65, group: 'castle', key: '黑方片城务日常', focusCid: CID });
register('黑方片城务日常(午)', (rand) => run_daily_diamond_castle(rand, 'afternoon'), { slot: 'afternoon', interactive: true, priority: 70, group: 'castle', key: '黑方片城务日常', focusCid: CID });
register('黑方片城务日常(夜)', (rand) => run_daily_diamond_castle(rand, 'night'), { slot: 'night', interactive: true, priority: 55, group: 'castle', key: '黑方片城务日常', focusCid: CID });

module.exports = { SCENES, run_daily_diamond_castle, grant_diamond_rewards };
