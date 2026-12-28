/**
 * @file 银黑桃（cid 21 / K8）魔王城专属 3 选 1 日常剧场（6 幕）。
 *
 * 挂载于 `event/daily-scenes.js` 晨间日常分发器。
 * 持久化键：`portcflag:21:银黑桃·城务日常进度`（id 58，bit 0..5）、
 *           `portcflag:21:银黑桃·城务日常冷却日`（id 59）。
 * 在城门控：仅在 21 银黑桃已入队且 cflag:21:1 === 0（已捕获在城待机）时触发。
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { with_style } = require('#/utils/text-style');
const { register } = require('#/event/daily-scenes');
const { can_trigger_castle_daily, apply_daily_favor } = require('#/event/daily-intimacy-gate');

const CID = 21;
const MASK_KEY = 'portcflag:21:银黑桃·城务日常进度';
const LAST_DAY_KEY = 'portcflag:21:银黑桃·城务日常冷却日';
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

function grant_spade_rewards(rewards = {}) {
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
    era.print(`【结算】银黑桃：${parts.join(' / ')}`);
  }
}

const SCENES = [
  {
    id: 'south_wall_blindspots',
    bit: 0,
    title: '房梁上的南墙死角图',
    slot: 'night',
    minDays: 2,
    requireFallen: false,
    intro: [
      '夜里议事厅只点着一盏魔晶灯。梁上啪地砸下来一卷折得棱角分明的草纸，正好停在你案头。',
      '银黑桃跟着落到桌沿，靴底没带出半点风声。',
      '「南墙到内廊，一共七个灯影死角。你手下那帮哥布林哨兵靠着石柱打呼噜，隔壁骷髅兵换班的骨头声隔半条廊都能听见。」',
      '你展开草纸，红叉标得像战场阵图，连巡逻火把换油的空档都写得清清楚楚。',
      '「别误会，我只是看不惯连南之砦看门狗都比这群魔物警觉，吵得我半夜睡不着觉才顺手画的。」',
    ],
    choices: [
      {
        label: '照图改岗，不置一词',
        title: '沉默着拿起炭笔按她的红叉重排哨位。',
        lines: [
          '你没多问一句，直接提笔在羊皮值班表上把哥布林和骷髅兵的路线错开了半刻钟。',
          '「……喂，你连核都不核一遍？就不怕我在草图上给你故意留个逃跑暗门？」',
          '你抬眼淡淡扫了她一下。结界仍压着整座内廊，答案不言而喻。',
          '她被盯得哼了一声，难得没再顶嘴，只点点图角那条黑线：「西头暗渠雨季会涨水，光加魔物没用，明天叫矮人工匠钉两排铁栅栏进去。」',
        ],
        rewards: { juels: { 7: 90, 4: 80 }, exps: { 23: 2 }, favor: 30 },
      },
      {
        label: '把南墙夜巡直接丢给她',
        title: '冷淡收图，反手把南墙督查的差事压在她头上。',
        lines: [
          '你合上值班册，把草纸收进抽屉：「画得倒细。明晚起，南墙督查归你。」',
          '「哈？拿我当免费看门人使唤，你想得倒是挺美！」',
          '她脚尖一点桌角翻回高梁阴影里，只丢下来一句闷呛：「爱改不改，真摸进刺客别找我收拾残局。」',
        ],
        rewards: { juels: { 8: 85, 6: 75 }, exps: { 23: 2 }, favor: 22 },
      },
      {
        label: '命她明晚去拷打哨兵',
        title: '让这位南之砦忍众首领充当假想敌，敲打散漫魔物。',
        lines: [
          '你把草图推回桌沿：「纸面改完没用。明晚你去绕到那几只哨兵背后，不必留手。」',
          '「哦？拿我这忍众首领去考校魔物守卫，你这魔王倒挺会挑便宜。」',
          '她把草图利落地卷回腰间，眼神沉了一分：「要是把哪只骨架子吓散了，可不准怪本首领下手没轻重。」',
          '你没有接话，只重新摊开下一页文书。',
          '「……行，明天瞧好吧。」她拉开门帘晃进走廊暗影里。',
        ],
        rewards: { juels: { 4: 85, 7: 95 }, exps: { 21: 1, 23: 2 }, favor: 32 },
      },
    ],
  },
  {
    id: 'shuriken_whetstone',
    bit: 1,
    title: '磨刀石与洁癖的手里剑',
    slot: 'afternoon',
    minDays: 4,
    requireFallen: false,
    intro: [
      '庭院石阶上按忍众规矩一字排开两块素布，干湿分明，六枚手里剑摆得像量过尺子。',
      '银黑桃蹲在风口仔细刮着刃口的灰，眉头皱得能夹住铜钱：「魔城那间铁匠铺是怎么回事？硫磺味混着魔兽油脂味，隔两条回廊都熏得人脑仁疼。」',
      '你随手把一块刚取来的干净棉巾搁在台阶外沿，没再往前凑。',
      '她上下瞄了两遍布角，确认没沾杂尘，才伸手捞了过去。',
    ],
    choices: [
      {
        label: '挑枚厚的问她门道',
        title: '随口点指角落那枚铁片，听她自己显摆。',
        lines: [
          '你目光落在角落那枚刃背偏厚的铁片上：「废的？」',
          '「配重偏前，逆风飞两丈就飘。以前在族里地狱修行时，丢歪半寸就得重跑十里山崖。」',
          '她挑起一枚未开刃的练习片抛在石阶上：「手腕要是死绷着，拿来当飞镖还不如直接拿砖头砸。」',
          '你没去捡，只冷眼看她把六枚刃面重新对正间距。',
          '「……咳，不试就不试，反正你这种魔王大概也只习惯拿结界轰人。」',
        ],
        rewards: { juels: { 7: 100, 4: 80 }, exps: { 23: 2 }, favor: 32 },
      },
      {
        label: '故意用沾墨的指尖按向刃面',
        title: '明知她有洁癖，冷面伸指去蹭她刚擦亮的铁片。',
        lines: [
          '你的指尖刚逼近雪亮的刃面，手背就结结实实挨了一巴掌。',
          '「刚才批折子沾了一手墨灰，你洗手没有就往我刚开刃的兵刃上凑？拿开！」',
          '没等你开口，她一把兜起干湿两块素布，连磨刀石带水碗全抄进怀里，黑着脸头也不回地拐进了回廊。',
        ],
        rewards: { juels: { 8: 95, 6: 75 }, exps: { 23: 2 }, favor: 18 },
      },
      {
        label: '把浑水碗踢到一旁换碗净水',
        title: '一言不发，只留一碗凉水放在干布外侧。',
        lines: [
          '你没去碰那排铁片，只让人把发浑的清水碗撤走，换了一碗干净凉水放在干布外头。',
          '「……倒还算懂点规矩，知道别溅到干布上。」她没抬头，油布擦得愈发顺手。',
          '等六枚手里剑全收进布袋，她掂起那枚没开刃的练习片搁在你脚边的石台上。',
          '「拿着防身吧。虽然你多半用不上。」',
        ],
        rewards: { juels: { 4: 90, 6: 85 }, exps: { 21: 2, 23: 2 }, favor: 28 },
      },
    ],
  },
  {
    id: 'kunoichi_scroll',
    bit: 2,
    title: '从未上过的女忍选修课',
    slot: 'afternoon',
    minDays: 6,
    requireFallen: false,
    intro: [
      '藏书角堆着你五百年前被封印前留下的旧档。绕过木架，银黑桃正背对着过道蹲在地上，摊着一卷泛黄的线装秘卷。',
      '她原本拿手指顺着图谱划拉，翻到中间一页时整个人突然卡壳，哗啦一声把册子反扣在膝盖上。',
      '「哼，堂堂魔王走路也没声没响的？别误会，我是在排查封印前留下的魔界心理战情报。」',
      '你停在两步外没说话，目光安静落在她攥紧的指节上。',
      '「……前头画的明明是正经绳结和潜行身法！」',
    ],
    choices: [
      {
        label: '静静看着她强行解释',
        title: '不打断，冷眼听她用战术术语越描越黑。',
        lines: [
          '「接着说。」你淡淡吐出三个字。',
          '「那、那是近身关节锁拿术！利用对方重心不稳的瞬间……」她越解释嗓门越虚，眼神直往房梁上飘。',
          '你还是不作声，只偏了下头，示意她把翻开的那页递过来。',
          '「看什么看！这是糊弄外行人的花架子，一看就没经过实战检验！」她啪地把册子塞回木架最顶层，拍拍浮灰硬是拐开了话题，「明天记得叫魔物把这角落清扫干净！」',
        ],
        rewards: { juels: { 4: 95, 7: 100 }, exps: { 23: 2 }, favor: 36 },
      },
      {
        label: '抽走册子念出封面旧题签',
        title: '冷面抽走线装本，当着她的面把书名念了出来。',
        lines: [
          '你伸手把那本册子抽了出来，垂眸扫过封皮背脊的烫金小字：「《魅魔宫廷秘传·缠身三十六势》。」',
          '话音刚落，她一把将书夺了回去，力道大得震落两撮浮灰。',
          '「谁把这种不正经的破烂混进军略书架的！明天就扔进炼金炉烧了！」',
          '她丢下一句狠话，连自己那堆旧档都不管了，大步流星冲出了藏书角。',
        ],
        rewards: { juels: { 8: 115, 5: 85 }, exps: { 23: 2 }, favor: 30 },
      },
      {
        label: '一句点破她没上过女忍课',
        title: '冷静戳穿她的底细，不留半点台阶。',
        lines: [
          '「你没上过女忍课。」',
          '「谁稀罕学那种靠色相讨好人的低级把戏！」她眉毛竖得老高，「从小跟着长辈啃暗杀和体术，哪有闲工夫去碰那个！」',
          '你依旧站在原地没挪步，只静静盯着她等下一句。',
          '她攥着册子僵持了好几秒，才极不情愿地嘟囔了一句：「……啧，真要早知道会栽在魔王手里，当初好歹该去旁听两节的。」',
          '「再说一遍。」',
          '「没说什么！别再盯着我瞧了！」',
        ],
        rewards: { juels: { 5: 100, 6: 90 }, exps: { 21: 1, 23: 2 }, favor: 38 },
      },
    ],
  },
  {
    id: 'eaves_old_comrades',
    bit: 3,
    title: '屋檐下的旧日同僚闲话',
    slot: 'night',
    minDays: 8,
    requireFallen: false,
    intro: [
      '黄昏晚风掠过东塔楼，把远山上的魔云吹得七零八落。推开顶层石门，银黑桃正单腿架在垛口上削枯枝。',
      '「这儿吹风挺痛快。」她没回头，用下巴点了点身旁的石砖，「以前守南之砦时每晚都得盯死半片山谷，三年没在天黑前正经喘过气了。」',
      '她把指尖的木屑弹下塔楼，瞥你一眼：「结界一压下来，我想去抢功也没门。不过，我也没打算真输给那几个家伙。」',
    ],
    choices: [
      {
        label: '冷淡提起金红桃',
        title: '只报出一个名字，看她自己把当年执念抖出来。',
        lines: [
          '「金红桃。」',
          '她咔嚓一声折断枯枝：「谁大嘴巴连当年选亲卫队长的旧账都往外传？开始我确实很不爽，那家伙每天连靴面都擦得能照人影，看着就慢吞吞的爱摆谱。」',
          '你沉默片刻，等她往下讲。',
          '「别用那种眼神看我！只是比划过几次觉得那家伙临场决断稳得吓人、心里装着大局而已……咳，也就比我强了那么一点点。」',
          '她突然回过神自己夸得太顺溜，干咳两声把头扭向山外：「反正也就那样吧，谁崇拜她了。」',
        ],
        rewards: { juels: { 4: 100, 7: 90 }, exps: { 23: 2 }, favor: 38 },
      },
      {
        label: '问起另外两位圣灵骑士',
        title: '听这位同样被活捉的降将双标锐评同僚。',
        lines: [
          '「另外两个呢。」',
          '「真吃惊黑方片那脑筋直的家伙怎么当上圣灵骑士的，上回演武把东之砦校场木靶架劈塌了半边，赔了三个月酒钱。」',
          '「你自己也在城里。」',
          '「少啰嗦，那是结界阴我！至于白梅花，术法倒是没得说，就是胆子小得连喝口热汤都会呛半天，别在她背后突然喘大气。」',
          '一阵冷风兜脸刮过来，她拍拍裤灰站起来：「要起夜雾了，走了。」',
        ],
        rewards: { juels: { 4: 110, 6: 85 }, exps: { 23: 2 }, favor: 40 },
      },
      {
        label: '转身要走',
        title: '听完没多搭话，冷面拂袖准备下塔。',
        lines: [
          '你没接她的话茬，转身便推开了石门。',
          '「喂，这就走了？真是个冷淡的家伙。」她把削光的树枝丢出塔外，大步跟上来，「今晚伙房难得没全炖腥肉，听说煮了菌子汤，去晚了全给哥布林抢光。」',
          '「你先去。」',
          '「休想，你自己走快点！」',
        ],
        rewards: { juels: { 4: 95, 5: 90 }, exps: { 21: 1, 23: 2 }, favor: 36 },
      },
    ],
  },
  {
    id: 'nukenin_tea',
    bit: 4,
    title: '断绝旧族印的脱忍茶',
    slot: 'night',
    minDays: 10,
    requireFallen: true,
    intro: [
      '偏厅炭盆烧得正旺，窗外北风刮过石廊，屋里飘着一股焦苦的松木烟气。',
      '银黑桃端端正正跪坐在矮席上，短刀一下下削着王家忍众传下来的旧编号牌。最后一笔数字被削卷成木花，扑簌掉进火盆里烧出一点绿焰。',
      '「再晚一步，这礼就得重走一遍了。」',
      '她忽然想起什么似的拍了下额头，赶紧拔出短刀在炭灰上草草抹了两下：「条件简陋，净刃这步就这么凑合过吧。」',
      '木块被干脆地甩进火心，铁壶里沸腾的粗茶随即倾进两只厚粗陶碗，热气腾腾地推过桌面。',
      '「牌子烧了，打今儿起在王家那边我就是正经的『脱忍』，见着旧族人也得拔刀的那种。」',
      '她抬眼直直盯住你：「按忍众古礼，喝完这碗契约茶，我这把刀和这双眼睛往后就只认你一个主君。」',
      '炭火噼啪炸了一声，她停在那里，只等你表态。',
    ],
    choices: [
      {
        label: '端碗一口闷下',
        title: '不废话，依古礼接下这份脱忍契约。',
        lines: [
          '你端起粗陶碗，在她碗沿上沉沉一磕，仰头把滚苦的粗茶一饮而尽。',
          '茶叶梗擦过喉咙，你面色未改，只将空碗稳稳倒扣在案上。',
          '她先是一怔，随即痛快地笑出声，跟着一口把自己的碗底喝干：「痛快！忍众定契约茶，讲究的就是个干脆利落！」',
          '火盆里那块旧族木牌慢慢塌成一截白灰，她重新端正肩背，认真朝你垂下头。',
          '「契约已定。不管白日巡城还是夜里防刺，谁想摸到你背后，先问问我手里的铁片答不答应。」',
        ],
        rewards: { juels: { 4: 55, 7: 35 }, exps: { 23: 2 }, favor: 10 },
      },
      {
        label: '只问她一句后不后悔',
        title: '冷声直问这位忍者，烧掉王家牌子是否存疑。',
        lines: [
          '你没有急着动碗，只垂眸看着火盆里的焦木：「后悔吗。」',
          '她拿火钳把焦木往里压实，火星呼地蹿起半尺。',
          '「规矩是死人订的，刀是活人握的。王家和狂王早把我们当一次性棋子丢在南之砦了，留着块破牌子除了膈应自己还有什么用？」',
          '她喝了半口茶润喉，语气难得坦荡：「与其替殿上那群只顾面子的家伙卖命，不如跟着个顺眼又爽利的主君。」',
          '「顺眼？」你挑了下眉。',
          '「……算我多嘴！茶都要凉透了，你到底喝不喝？」',
        ],
        rewards: { juels: { 8: 45, 5: 35 }, exps: { 23: 2 }, favor: 9 },
      },
      {
        label: '把城防新牌丢过桌面',
        title: '收下契约，用魔城暗哨通行牌定下新名分。',
        lines: [
          '你饮尽半碗苦茶，袖间滑出一块新刻的黑木牌，冷声推过桌面。牌面上烙着魔城内环暗哨的通行魔纹。',
          '她翻看木牌边角，动作顿了两秒：「你早就笃定我会烧旧牌？什么时候刻的？」',
          '「南墙死角图那晚。」你言简意赅，「以后暗哨归你。」',
          '「……行，既然主君都这么干脆了。」她嘴角动了一下，把新木牌严严实实塞进了贴身暗袋。',
          '炭盆里的焦味渐渐散了些，她提壶替你续上小半碗热水。',
          '「丑话说前头，别让那帮魔物替我端夜宵。」',
          '「记下了。」',
        ],
        rewards: { juels: { 4: 50, 6: 40 }, exps: { 21: 2, 23: 2 }, favor: 11 },
      },
    ],
  },
  {
    id: 'midnight_noodles',
    bit: 5,
    title: '深夜热汤面与别扭的守夜',
    slot: 'night',
    minDays: 12,
    requireFallen: true,
    intro: [
      '子时刚过，案头军报还堆着半尺。半掩的石窗无声滑开，银黑桃拎着双层竹食盒翻进屋里，顺脚把窗勾回原位。',
      '盖子一揭，热气夹着葱花味冒了出来，两碗清汤素面，没飘半星魔物大锅汤的膻油。',
      '「伙房白天给哥布林熬那锅烂肉汤腥得人反胃，我实在受不了，半夜借小灶自己煮了两碗。」',
      '她把其中一碗硬邦邦推到你折子边上：「顺手多抓了一把干面罢了。别到时候饿晕在案子上，第二天城防没人拍板，麻烦的还是我。」',
    ],
    choices: [
      {
        label: '挑了一口冷声评咸淡',
        title: '面不改色地挑出一句毛病。',
        lines: [
          '你搁下炭笔挑起一筷子送进嘴里，神情淡淡：「咸了。」',
          '「爱吃不吃！半夜能凑出两碗不带膻味的清汤就不错了，你还挑三拣四。」',
          '她气呼呼地拿筷子磕了一下碗沿，自己跟着吸了一口，咀嚼动作突然停了半拍。',
          '「……咳，好像是手抖多倒了半勺。我再去兑点热水。」',
          '「不必。」你继续吃下去。',
        ],
        rewards: { juels: { 4: 55, 5: 35 }, exps: { 23: 3 }, favor: 11 },
      },
      {
        label: '冷淡瞥一眼未锁的门',
        title: '不拆穿她煮面，只点破她非要翻窗的习惯。',
        lines: [
          '「门没锁。」你朝正门方向抬了下下巴。',
          '她拆筷子的手停了一下，随即理直气壮地抬高嗓门：「当然是为了顺便测试你书房外围的警戒死角！谁跟你一样走大路晃晃悠悠。」',
          '「顺便把葱花也撇这么齐？」',
          '「闭嘴，吃你的面！再废话我把碗端走了。」',
        ],
        rewards: { juels: { 8: 50, 5: 40 }, exps: { 23: 3 }, favor: 10 },
      },
      {
        label: '放下筷子示意她留下',
        title: '不多寒暄，默许她留在房里歇口气。',
        lines: [
          '碗底见空，你搁下筷子继续翻阅下一份军报：「南墙呢。」',
          '「刚巡过一轮，天亮前出不了岔子。」',
          '她把空碗叠回竹食盒放到门边，又顺手将魔晶灯光罩转暗半格，拉过角落那张矮凳坐下来。',
          '窗外魔雾擦着塔尖呼啦吹过一阵，屋里谁也没再多说闲话。',
        ],
        rewards: { juels: { 6: 40, 4: 50 }, exps: { 21: 2, 23: 2 }, favor: 12 },
      },
    ],
  },
];

async function run_daily_spade_castle(rand = (n) => Math.floor(Math.random() * n), slot = null) {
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
    grant_spade_rewards(picked.rewards);
    await era.waitAnyKey();
  });
  return true;
}

register('银黑桃城务日常(午)', (rand) => run_daily_spade_castle(rand, 'afternoon'), { slot: 'afternoon', interactive: true, priority: 70, group: 'castle', key: '银黑桃城务日常', focusCid: CID });
register('银黑桃城务日常(夜)', (rand) => run_daily_spade_castle(rand, 'night'), { slot: 'night', interactive: true, priority: 55, group: 'castle', key: '银黑桃城务日常', focusCid: CID });

module.exports = { SCENES, run_daily_spade_castle, grant_spade_rewards };
