/**
 * @file 莉莉（cid 24 / K11）魔王城专属 3 选 1 日常剧场（6 幕）。
 *
 * 挂载于 `event/daily-scenes.js` 晨间日常分发器。
 * 持久化键：`portcflag:24:莉莉·城务日常进度`（id 52，bit 0..5）、
 *           `portcflag:24:莉莉·城务日常冷却日`（id 53）、
 *           `portcflag:24:莉莉·相处天数`（id 37）。
 * 在城门控：仅在 24 莉莉已入队且 cflag:24:1 === 0（已捕获在城待机）时触发，严禁对侵攻中（cflag:24:1 === 2）幽灵触发。
 * 姐妹同框（bit 3）严格门控：17 玛奥已入队 && cflag:17:1 === 0（在城待机）&& cflag:24:21 > 0（已相认）。
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { with_style } = require('#/utils/text-style');
const { register } = require('#/event/daily-scenes');
const { can_trigger_castle_daily, apply_daily_favor } = require('#/event/daily-intimacy-gate');

const CID = 24;
const MAO_CID = 17;
const MASK_KEY = 'portcflag:24:莉莉·城务日常进度';
const LAST_DAY_KEY = 'portcflag:24:莉莉·城务日常冷却日';
const DAYS_KEY = 'portcflag:24:莉莉·相处天数';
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

function grant_lily_rewards(rewards = {}) {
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
    era.print(`【结算】莉莉：${parts.join(' / ')}`);
  }
}

const SCENES = [
  {
    id: 'library_reading_night',
    bit: 0,
    title: '书库认字夜课',
    slot: 'night',
    minDays: 3,
    requireFallen: false,
    requireMao: false,
    intro: [
      '入夜后的书库只亮着里头一盏油灯。',
      '莉莉趴在长桌边，左手掰指头数笔画，右手握炭笔在草纸上描。多添了一撇，她急得拿袖口猛蹭，纸面反而糊成一团黑灰。',
      '「哎呀，越擦越花……城里的字怎么拐这么多弯。」',
      '门轴一响，她浑身僵住，一把将草稿团起来塞进椅背缝，手指慌忙去摸垂在肩前的红双马尾。',
      '「你、你怎么这么晚来书库？我就是顺路理理书架，真没干别的！」袖口那道黑炭印明晃晃露在灯下。',
    ],
    choices: [
      {
        label: '坐下来逐字教她',
        title: '拉椅子坐下，把常用字写给她照着描。',
        lines: [
          '你没拆穿，拉过椅子坐下，抽了张白纸推到油灯底下。',
          '莉莉盯着白纸磨蹭两秒，才把藏在身后的纸抽出来铺平。',
          '「不许笑话我写得丑啊。村里顶多记个麦子账，哪见过这么多弯弯绕。」',
          '你接过炭笔，挑了五个库房单子最常见的字写开，顺口念出读音。',
          '她凑近盯着笔尖小声跟着念，写顺一个字就松开眉头：「原来拆成两边就好记了！难怪上次核对清册看半天没看懂。」',
          '灯芯啪地爆了一声，她工工整整抄了两遍，才低声道了句谢。',
        ],
        rewards: { juels: { 7: 120, 4: 90 }, exps: { 23: 2 }, favor: 40 },
      },
      {
        label: '逗她交出草稿纸',
        title: '指着她袖口的炭灰，要她交出草稿纸。',
        lines: [
          '你指了指她袖口那道黑印，伸手要看她藏起来的纸。',
          '莉莉低头一瞅，整张褐色脸蛋瞬间涨红，两手往身后一挡。',
          '「干嘛拆台呀！写得跟鸡爪刨出来似的，有什么好看的！」',
          '你只说不看也行，明天库房领皂和布的单子干脆全由她自己填。',
          '她立刻急了，把皱纸拍回桌上，扭过脸不看你：「看就看吧，本来就土气……看完把写错的圈出来，不许光笑人。」',
          '你拿炭笔圈出三个写反的偏旁，她斜眼偷瞄你的脸色，肩膀这才慢慢放平。',
        ],
        rewards: { juels: { 8: 110, 4: 80 }, exps: { 23: 2 }, favor: 35 },
      },
      {
        label: '递块布擦她袖口',
        title: '丢给她一块干净手帕擦炭灰。',
        lines: [
          '你没去翻纸，只把一块干净手帕推到她手边。',
          '莉莉看见袖口那块黑灰，心疼得直皱眉，赶紧拿帕子使劲搓：「昨天才洗干净的衣裳，一急就拿袖子当抹布使。」',
          '见你没催她交稿，她搓帕子的手慢下来，抽出一张写得最齐整的推到灯下。',
          '「老让人替我念告示太丢脸了……帮我瞧瞧这一行行吗？还过得去的话，明晚我再来练。」',
        ],
        rewards: { juels: { 4: 110, 6: 90 }, exps: { 21: 1, 23: 2 }, favor: 38 },
      },
    ],
  },
  {
    id: 'new_soap_laundry',
    bit: 1,
    title: '新肥皂与晾衣绳',
    slot: 'afternoon',
    minDays: 6,
    requireFallen: false,
    requireMao: false,
    intro: [
      '午后的后院井台边湿漉漉的，几床洗过的被单搭在麻绳上迎风甩着水点。',
      '莉莉站在石阶上拧干最后一件深色外袍，那是你前两天随手丢在廊下的。她小心避开脚下发滑的青苔，把袍子抖开挂上竹竿。',
      '「来得正好，你那件领口蹭了灰，我用草木灰皂搓干净了，晒一下午就能穿。」',
      '她擦干手，端起石桌上的木盘，里头并排放着三块库房新领的香皂。',
      '「草木的、甜花的、柑橘的，我挑半天拿不定主意，你帮着闻闻哪块好？」',
    ],
    choices: [
      {
        label: '选草木清香那块',
        title: '挑中气味最干净的草木皂，顺口夸她手脚利落。',
        lines: [
          '你扫了一眼，指了指最左边那块淡绿色的草木皂，只说不腻。',
          '莉莉立刻把那块捧到鼻尖又闻了闻：「我也觉得这块好！甜花味洗完发腻，还是草木味干爽。」',
          '你顺口提了句领口搓得比新领的还净，她手指绕起发尾，眼里亮了一瞬。',
          '「沾着灰和汗味我看着就难受，哪能让你穿着脏袍子到处走。」',
          '她用棉布把皂块包好放进篮子：「既然你喜欢这味儿，今晚洗澡我就用这块。」',
        ],
        rewards: { juels: { 4: 120, 7: 90 }, exps: { 23: 2 }, favor: 40 },
      },
      {
        label: '凑近闻她手腕皂香',
        title: '跳过木盘，直接扣住她手腕低头闻。',
        lines: [
          '你没碰木盘，直接扣住她刚擦干的手腕凑到鼻尖前。',
          '木盘差点滑手，莉莉猛地往后退半步，脚跟差点踩上湿石阶。',
          '「喂！让你选盘里的肥皂，凑过来闻我手腕干嘛！」',
          '你面不改色地说干皂闻不出真味，沾水洗过留在身上的才准。',
          '她被噎得说不出话，把木盘往石桌上一放，两手背到身后：「洗衣服用的是粗皂，哪有新皂香！存心拿我打趣。」',
          '嘴上这么骂，她转手还是把那块味道最淡的柑橘皂塞进了自己布袋里。',
        ],
        rewards: { juels: { 5: 100, 8: 110 }, exps: { 23: 2 }, favor: 35 },
      },
      {
        label: '帮她一起夹被单',
        title: '顺手把沉甸甸的湿被单扯平夹上绳子。',
        lines: [
          '你挑出柑橘那块放回她盘里，顺手抓把木夹子去扯那床滴水的厚被单。',
          '「快放下，湿被单沉得很，弄湿衣袖怎么办！」莉莉小跑着过来想抢。',
          '你没松手，三两下把折边对齐夹死，只说两个人快，省得入夜晒不透。',
          '她只好扯住另一头配合你晾完，看着满院干净被单，低声补了句：「等外袍干透，我叠好了亲自给你送回屋。」',
        ],
        rewards: { juels: { 4: 110, 6: 100 }, exps: { 21: 2, 23: 2 }, favor: 42 },
      },
    ],
  },
  {
    id: 'country_stew_pot',
    bit: 2,
    title: '后厨一锅乡下炖菜',
    slot: 'night',
    minDays: 10,
    requireFallen: false,
    requireMao: false,
    intro: [
      '傍晚起风，后厨石灶上煨着只厚底陶锅，白汽顶着锅盖突突作响，咸肉和菜根的香味飘出老远。',
      '灶边那口生锈的旧铁盖被莉莉换了下去，案板抹得发亮。她正拿木勺一点点撇掉汤面浮油。',
      '听见脚步声，她回头把滑到胸前的红马尾拨回肩后，指尖顺手绕了两圈发梢。',
      '「这时候跑后厨来干嘛？油烟熏到衣裳不好洗。」',
      '她拿干布垫着掀开半边锅盖，里头翻着土豆、甜菜根和胡萝卜，汤色炖得发白。',
      '「早起清菜筐，厨子嫌这几颗带泥要扔，我洗了三遍炖上的。乡下粗汤，你要吃不惯我去端别的？」说着脚尖却朝那摞干净陶碗挪了半步。',
    ],
    choices: [
      {
        label: '拿碗盛一勺趁热尝',
        title: '自己盛半碗趁热喝下，直接给评语。',
        lines: [
          '你直接端过灶边陶碗舀了半碗，吹两口送进嘴里。',
          '余光里，莉莉正盯着你的脸色，手里的抹布快被她拧成麻花。',
          '你咽下去，只说土豆烂得刚好，咸肉提味，一点不腥。',
          '她悬着的肩膀一下塌下来，赶紧转身拨弄灶火：「哪有那么好，就是咸肉本身够味，多焖了半个钟头。」',
          '木勺却顺势又往你碗里多捞了两块甜菜根和厚肉片：「不嫌粗陋就多喝两碗，锅里管够。」',
        ],
        rewards: { juels: { 4: 45, 7: 25 }, exps: { 23: 2 }, favor: 7 },
      },
      {
        label: '戳破她偷瞄的小动作',
        title: '当场点破她一直在偷看你脸色。',
        lines: [
          '你端着碗没急着喝，问她既然笃定城里人吃不惯，眼睛一直往你这边瞟什么。',
          '莉莉脸色一热，慌忙背过身去摆弄碗筷：「谁偷瞄了！我是怕刚出锅太烫，烫着你舌头！」',
          '你喝完第一口，说比后厨平日熬的清汤实在得多。',
          '背影顿了两秒，她慢吞吞转回来，嘴角翘着却还硬撑：「明知道我心里没底还故意逗……咸淡差一点可不许敷衍。」',
          '见你把碗底喝干，她才松口气，从调料罐里捏了点胡椒递过来。',
        ],
        rewards: { juels: { 8: 40, 4: 30 }, exps: { 23: 2 }, favor: 6 },
      },
      {
        label: '拉她坐下一起喝',
        title: '多盛一碗放到窗边木桌，让她坐下吃。',
        lines: [
          '你多盛了一碗放到窗边木桌上，示意她解下围裙坐下。',
          '莉莉摆手说后厨油烟大不成体统，见你已经动勺，这才把围裙叠好搭在椅背上坐到对面。',
          '「那我陪你喝一小碗。菜根我削得厚，不发柴。」',
          '喝到半碗，她聊起村里入冬总得早起炖一锅菜汤，刚进城时觉得石墙冷得吓人，现在灶火点起来倒也踏实。',
        ],
        rewards: { juels: { 6: 35, 4: 35 }, exps: { 21: 2, 23: 2 }, favor: 8 },
      },
    ],
  },
  {
    id: 'sisters_kitchen_spat',
    bit: 3,
    title: '姐妹抢灶台拌嘴',
    slot: 'night',
    minDays: 12,
    requireFallen: false,
    requireMao: true,
    intro: [
      '还没推开后厨木门，里头拌嘴声混着木勺敲锅沿的脆响就透了出来。',
      '案板左边摊着粗面团，右边码着切好的菜蔬。莉莉和玛奥各占半边灶台，谁也不让主火眼。',
      '「姐姐你歇着！烤锅厚麦饼顶饿又省事，炖菜磨磨蹭蹭得等到天黑！」玛奥拿擀面杖敲得案板直响。',
      '「夜里风凉，光啃干饼多噎人。再说你那急脾气，上回烤饼边都焦了一圈。」莉莉寸步不让地护着陶锅。',
      '「焦一点才香！前天补围裙我缝完半圈了，你还在那儿挑线头呢！」',
      '「那是你走的大针脚，洗两回准开线，哪有姐姐缝得耐穿！」',
      '两人余光同时扫到门口的你，两双眼睛立刻刷地转过来。',
      '「你评评理，今晚吃麦饼还是炖菜！」「别听她瞎嚷，明明热汤靠谱，对不对？」',
    ],
    choices: [
      {
        label: '站莉莉这边夸炖菜细活',
        title: '点名要喝炖菜，顺口夸莉莉针脚细。',
        lines: [
          '你往灶台扫了一眼，只说天凉想喝热汤，顺带补一句莉莉缝的衣角确实结实。',
          '莉莉下巴立刻抬起来，伸手轻轻点了点妹妹脑门：「听见没，玛奥，干活图快不行。」',
          '玛奥把擀面杖往案板上一拍：「偏心眼！大灶让你们用就是了！」',
          '嘴上冲得很，她转身就把面团搬到旁边小炉子上压薄。',
          '「我烙两张脆饼配汤总行吧，省得姐姐光喝汤饿得快！」莉莉听着忍不住笑出声。',
        ],
        rewards: { juels: { 4: 50, 7: 25 }, exps: { 23: 2 }, favor: 8 },
      },
      {
        label: '站玛奥这边说想啃麦饼',
        title: '故意说今晚想啃麦饼，惹莉莉争宠。',
        lines: [
          '你说今晚正想啃两块脆边麦饼，玛奥手脚快，省得等太久。',
          '玛奥乐得晃起擀面杖：「我就知道你懂行！麦饼才实在。」',
          '莉莉先是一愣，嘴唇一抿，快步走过来扯住你衣袖不放。',
          '「怎么也帮着这丫头说话？明明我炖的汤更养人，缝的针脚也比她齐整，不信待会儿去瞧我的针线篮！」',
          '看她急得要当场拿针线比试，你补了一句炖菜也照喝，两样都不剩。',
          '莉莉这才哼了一声松开袖子，扭身端起汤勺，嘴角已经翘了起来。',
        ],
        rewards: { juels: { 8: 45, 5: 25 }, exps: { 23: 2 }, favor: 7 },
      },
      {
        label: '提议麦饼配炖菜一起上',
        title: '定下分工，大灶炖菜小炉烙饼。',
        lines: [
          '你直接敲板：大灶煨汤，小炉烙饼，热汤泡饼刚好一顿。',
          '又补了一句，玛奥图快管结实，莉莉手细管齐整，别在灶前浪费柴火。',
          '姐妹俩对视一眼，火气顿时散了大半。',
          '玛奥抓着面团挪向小炉：「看在姐姐份上我擀薄点，好泡汤。」',
          '莉莉帮妹妹拍掉袖口的面粉，转头朝你点头：「行，你先回屋歇着，待会儿趁热端过去。」',
        ],
        rewards: { juels: { 7: 40, 4: 40 }, exps: { 21: 2, 23: 2 }, favor: 8 },
      },
    ],
  },
  {
    id: 'old_sword_vigil',
    bit: 4,
    title: '旧剑擦拭与守夜',
    slot: 'night',
    minDays: 15,
    requireFallen: true,
    requireMao: false,
    intro: [
      '深夜的东廊只剩偏间还透出一线油灯光。',
      '你推开门，看见莉莉坐在矮凳上，拿浸油的软布细细擦着那把卷刃的旧铁剑。旁边敞着一只铺了防潮麻布的木箱。',
      '那是当初她孤身闯进地牢救玛奥时拎的家伙，如今剑身已经擦得锃亮。',
      '「魔王大人还没睡呀？今晚睡不着，索性把这老家伙清干净封进箱底。」',
      '她把铁剑放进木箱摆平，指尖在冰凉的剑柄上停了一瞬。',
      '「刚进城那阵我天天把它塞在床板底下，盘算着哪天带玛奥跑路。现在想想，我留在这儿早就不是因为打不过谁了。」',
    ],
    choices: [
      {
        label: '帮她一起封箱',
        title: '合上箱盖扣紧铜扣，把木箱搬进柜子深处。',
        lines: [
          '你上前合严箱盖，按下两端铜扣，直接把木箱搬进木柜最里层。',
          '莉莉拍拍膝上的碎布毛，长舒一口气。',
          '「这剑原本是家里防野狼的，沉得要命，当年拎它走山路，我手腕肿了好几天。」',
          '她把油布叠得方方正正：「打打杀杀的我没本事，往后就在城里替你把后院和门窗照看好。」',
          '你说有她在后方守着确实省心，她耳根一红，催你油灯快干了赶紧回屋睡。',
        ],
        rewards: { juels: { 4: 50, 7: 25 }, exps: { 23: 2 }, favor: 8 },
      },
      {
        label: '调侃她当初的狠话',
        title: '翻她刚进城时举剑放狠话的旧账。',
        lines: [
          '你靠在桌沿，问她还记不记得第一天举着这把破剑说绝不低头的模样。',
          '莉莉手里的油布差点掉进箱里，抬手想捂你的嘴，伸到一半又缩回去。',
          '「魔王大人干嘛专翻旧账呀！那会儿我哪知道城里是这光景。」',
          '她扣紧箱盖，偏过头小声嘟囔：「一门心思以为玛奥被欺负了，腿肚子直打颤还要硬撑架子……丢人死了。」',
          '见你没再继续挖苦，她斜眼看你：「剑我是收起来了，往后你要再敢欺负人家，我就把你碗里的肉全夹给玛奥！」',
        ],
        rewards: { juels: { 8: 45, 4: 30 }, exps: { 23: 2 }, favor: 7 },
      },
      {
        label: '陪她坐着守会儿夜',
        title: '拖过矮凳坐下，喝完一壶温麦茶。',
        lines: [
          '你拉过矮凳坐在她旁边，说今晚不困，正好坐一会儿。',
          '莉莉把木箱往脚边挪开，倒了两杯温麦茶推过来：「白天那么忙，哪用陪我发呆。」',
          '油灯把两道影子拉在石墙上，外头夜风刮过檐角。',
          '「在村里天黑总怕野兽摸进院子，觉都睡不沉。在这儿只要灯还亮着、人都在城里，我就踏实。」',
          '她悄悄往你这边挪了半寸，指尖轻碰了下你的手背：「只要你每天平安回来，人家就在这儿替你守门。」',
        ],
        rewards: { juels: { 6: 40, 5: 30 }, exps: { 21: 1, 23: 2 }, favor: 9 },
      },
    ],
  },
  {
    id: 'rainy_corridor_wait',
    bit: 5,
    title: '雨夜廊下等门',
    slot: 'night',
    minDays: 18,
    requireFallen: true,
    requireMao: false,
    intro: [
      '傍晚骤然降下暴雨，城门外的石阶被砸得白茫茫一片。',
      '你顶着湿风跨进正门长廊，肩头和衣摆大半淋透。',
      '拐角石柱旁晃出一盏防风灯。莉莉臂弯挽着两条干毛巾，脚边矮几上摆着一壶刚冒热气的姜枣茶。',
      '见你进门，她眼睛一亮，随即微抬下巴装作碰巧路过。',
      '「雨下得真急。我顺路来插紧长廊木窗，免得雨水倒灌弄脏地砖。」',
      '话没落音，她已经凑过来把毛巾搭到你肩上，蹲下身替你拧湿透的衣角。矮几上那壶茶明明刚泡好没几分钟。',
    ],
    choices: [
      {
        label: '拆穿她特意等门',
        title: '指着刚泡好的姜枣茶，拆穿她顺路关窗的借口。',
        lines: [
          '你指了指矮几上冒白气的茶壶，问哪有人关窗还自带两条毛巾和刚煮的姜茶。',
          '莉莉拧衣角的手一僵，水珠顺着小麦色指尖滴在石板上。',
          '「拆穿这么直白干嘛……茶是后厨多煮的，毛巾顺手拿的，不能凑巧一起带吗！」',
          '说着说着自己先泄了气，站起身拿另一条毛巾往你脸上一盖，堵住你的笑。',
          '「行了行了，魔王大人就知道逗人家！天黑雨大，听着雷声发慌，出来等一等不行吗？」',
          '你顺手攥住她发凉的手腕往屋里带，她轻哼一声，没挣开。',
        ],
        rewards: { juels: { 8: 45, 5: 30 }, exps: { 23: 3 }, favor: 9 },
      },
      {
        label: '接过毛巾替她擦雨',
        title: '先拿毛巾按干她发梢沾的雨星。',
        lines: [
          '你抓过她手里的毛巾，先往她关窗时沾湿的马尾和肩头按下去。',
          '莉莉愣在原地，忘了躲：「湿透的是魔王大人自己吧，我这点雨星有什么要紧。」',
          '嘴上说不要紧，她却乖乖偏过脑袋任你按干水汽。',
          '「老是突然来这一套，叫人架子都摆不起来。」',
          '她拿回毛巾替你吸干领口潮气，端起茶杯塞进你手里：「趁热喝两口，早点回屋烤火。」',
        ],
        rewards: { juels: { 4: 55, 5: 25 }, exps: { 23: 3 }, favor: 10 },
      },
      {
        label: '拉她回屋一起喝茶',
        title: '拎起茶壶，拉着她直接回偏厅烤火。',
        lines: [
          '你脱下湿外袍搭在臂弯，一手拎茶壶，一手牵住她手腕往偏厅走。',
          '「鞋底还湿着呢，慢点呀，踩湿地毯明天又得重晒！」',
          '进了点着壁炉的屋子，她麻利地翻出干衣裳递过来，又斟满两杯姜枣茶摆在火边。',
          '「湿衣扔盆里我待会儿拿皂搓。以后再下大雨别硬淋着，不管多晚，人家都在廊口留盏灯。」',
        ],
        rewards: { juels: { 5: 45, 4: 35 }, exps: { 21: 2, 23: 2 }, favor: 10 },
      },
    ],
  },
];

async function run_daily_lily_castle(rand = (n) => Math.floor(Math.random() * n), slot = null) {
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

  const days = era.get(DAYS_KEY) || 0;
  const mask = era.get(MASK_KEY) || 0;
  const is_fallen =
    (era.get(`talent:${CID}:85`) || 0) === 1 ||
    (era.get(`talent:${CID}:76`) || 0) === 1;
  const mao_ready =
    era.getAddedCharacters().includes(MAO_CID) &&
    (era.get(`cflag:${MAO_CID}:1`) || 0) === 0 &&
    (era.get(`cflag:${CID}:21`) || 0) > 0;

  const pool = SCENES.filter((s) => {
    if (slot && (s.slot || 'afternoon') !== slot) return false;
    if ((mask & (1 << s.bit)) !== 0) return false;
    if (days < s.minDays) return false;
    if (s.requireFallen && !is_fallen) return false;
    if (s.requireMao && !mao_ready) return false;
    return true;
  });

  if (pool.length === 0) return false;
  if (days < 6 && rand(100) >= 60) return false;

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
    grant_lily_rewards(picked.rewards);
    await era.waitAnyKey();
  });
  return true;
}

register('莉莉城务日常(午)', (rand) => run_daily_lily_castle(rand, 'afternoon'), { slot: 'afternoon', interactive: true, priority: 70, group: 'castle', key: '莉莉城务日常', focusCid: CID });
register('莉莉城务日常(夜)', (rand) => run_daily_lily_castle(rand, 'night'), { slot: 'night', interactive: true, priority: 55, group: 'castle', key: '莉莉城务日常', focusCid: CID });

module.exports = { SCENES, run_daily_lily_castle, grant_lily_rewards };
