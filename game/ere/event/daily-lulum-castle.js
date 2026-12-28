/**
 * @file 露露姆（cid 37 / K905）魔王城专属 3 选 1 日常剧场（6 幕）。
 *
 * 挂载于 `event/daily-scenes.js` 晨间日常分发器。
 * 持久化键：`portcflag:37:露露姆·城务日常进度`（id 48，bit 0..5）、
 *           `portcflag:37:露露姆·城务日常冷却日`（id 49）、
 *           `portcflag:37:露露姆·笔记`（id 47）。
 * 注意：严禁 require `daily-interactive-juels.js`，避免与 `daily-scenes.js` 形成循环依赖（[V28-B3]）。
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { with_style } = require('#/utils/text-style');
const { register } = require('#/event/daily-scenes');
const { can_trigger_castle_daily, apply_daily_favor } = require('#/event/daily-intimacy-gate');

const CID = 37;
const MASK_KEY = 'portcflag:37:露露姆·城务日常进度';
const LAST_DAY_KEY = 'portcflag:37:露露姆·城务日常冷却日';
const DAYS_KEY = 'portcflag:37:露露姆·相处天数';
const NOTES_KEY = 'portcflag:37:露露姆·笔记';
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

function grant_lulum_rewards(rewards = {}) {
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
  if (rewards.noteDelta) {
    era.add(NOTES_KEY, rewards.noteDelta);
    parts.push(`露露姆笔记 +${rewards.noteDelta}`);
  }
  if (parts.length > 0) {
    era.print(`【结算】露露姆：${parts.join(' / ')}`);
  }
}

const SCENES = [
  {
    id: 'late_night_notes',
    bit: 0,
    title: '深夜书房的旧册子',
    slot: 'night',
    minDays: 3,
    requireLove: false,
    requireLoveOrLust: false,
    intro: [
      '过了半夜，王座厅侧间的小书房门缝还漏着烛光。',
      '你推门进去，露露姆正伏在长桌边记账，手边摞着几叠木板账册。烛台旁还压着一本边角磨毛的旧皮本，墨迹未干。',
      '门轴一响，她猛地直起背，抓过最上层的账簿往旧皮本上一盖。',
      '「魔王大人？您还没歇着？」',
      '她站起身捋平围裙，硬撑出女仆长的端庄架势，耳尖却已红了一片。',
      '「城里这几日的收支都对平了，旁边温着安神茶。桌上只是备忘，真没什么好看的。」',
    ],
    choices: [
      {
        label: '替她把歪掉的账册码整齐',
        title: '顺手推正账册与墨水瓶，不追问旧本子。',
        lines: [
          '你没翻底下那本皮册，只理齐账簿，把晃荡的墨水瓶往里推了半寸。',
          '「让您动手，露露姆失职了。」她松了口气，斟满安神茶递过来，「里头只记了您解封后魔力稳没稳、爱喝几分浓的茶。」',
          '她轻敲杯壁：「明晚有空，再陪露露姆对单子好不好？」',
        ],
        rewards: { juels: { 4: 120, 7: 60 }, exps: { 21: 2 }, favor: 25, noteDelta: 1 },
      },
      {
        label: '探身去看账簿下的旧本子',
        title: '直接伸手去抽账簿底下藏的旧册子。',
        lines: [
          '你没接茶，绕过桌角伸手去抽账簿底下露出来的皮面书角。',
          '「等等！那本还不能看！」',
          '露露姆一把将册子摁进怀里，桃心尾猛地扫过桌沿，把鹅毛笔抽落在地。',
          '你停住手，目光落在她护得死紧的封皮上。',
          '「您怎么老这样突然逼近，明知道露露姆招架不住……」',
          '她抱着本子小声嘀咕：「里头抄了些侍寝礼数，实操那页还空着呢。等我誊工整了再给您看，到时候不许笑话我。」',
        ],
        rewards: { juels: { 8: 140, 4: 80 }, exps: { 23: 1 }, favor: 30, noteDelta: 2 },
      },
      {
        label: '把热茶推过去，叫她先坐下歇歇',
        title: '倒两杯安神茶，按她坐下歇五分钟。',
        lines: [
          '你没理那本旧册，自顾倒了两杯茶，把一杯推到空椅前。',
          '「这怎么使得，哪有魔王大人斟茶、女仆坐着喝的道理。」',
          '你按住她肩头把人压回椅子上，自己也在对面坐下。',
          '她局促地捧起茶杯抿了一口，语气松快了些：「整座城杂事堆成山，偶尔能有个人陪着发会儿呆，倒真不错。」',
          '「那露露姆就偷个懒啦，喝完这杯再去熄廊灯。」',
        ],
        rewards: { juels: { 4: 160, 5: 40 }, exps: { 21: 1, 23: 2 }, favor: 35, noteDelta: 1 },
      },
    ],
  },
  {
    id: 'morning_curtain',
    bit: 1,
    title: '清晨寝宫的窗帘与衣领',
    slot: 'morning',
    minDays: 5,
    requireLove: false,
    requireLoveOrLust: false,
    intro: [
      '天刚放亮，寝宫厚重的丝绒窗帘就被一把拉开，晨光直铺到床尾。',
      '露露姆端着清水和叠好的披风走到床边，见你还靠在枕上，叉腰轻咳了一声。',
      '「魔王大人，日头都上窗棂了，今天可不能赖床。」',
      '你坐到床沿套好外衣，她凑上前替你抚平衣领，低头去扣披风搭扣。',
      '「五百年前您出门前仪容就一丝不苟，如今领口歪着见属下，回头魔仆们又要背地议论露露姆失职。」',
      '她念叨得正起劲，你反手扣住她手腕，顺势往自己这边一拽。',
    ],
    choices: [
      {
        label: '靠在她肩头再赖一会儿',
        title: '把人拽到床沿坐下，直接靠在她肩窝打断说教。',
        lines: [
          '你把人带到床沿坐下，额头直接压上她肩窝。',
          '「魔王大人！衣领刚理平，这一蹭又要起褶子了！」',
          '她抬手想推，半途却停在空中，最后只搭在你背上。',
          '「真拿您没办法……五百年前哪有这么爱赖床。」',
          '她压低嗓门补了一句：「就准靠这一会儿。钟声一响必须去吃早饭，不然扣掉您的餐后甜点。」',
        ],
        rewards: { juels: { 4: 140, 5: 50 }, exps: { 23: 2 }, favor: 30, noteDelta: 1 },
      },
      {
        label: '捏住她手腕，问规矩里有没有这一条',
        title: '扣着腕子不放，拿她的宫规反将一军。',
        lines: [
          '你扣住她手腕不松，反问清晨侍奉的旧规里有没有这一项。',
          '露露姆僵在床沿，背后小翅膀乱扑两下，差点掀翻床头的铜铃。',
          '「哪有这种规矩！魔王大人别故意曲解，旧规只写了整理仪容！」',
          '她试着抽手，见你纹丝不动，耳尖立刻红透。',
          '你松开手，顺便把她挣歪的围裙带重打了个死结。',
          '她盯着那歪结愣了半晌，小声嘀咕：「今天算您过关，明早可不许再偷袭。」',
        ],
        rewards: { juels: { 8: 150, 6: 60 }, exps: { 21: 1, 23: 1 }, favor: 30, noteDelta: 2 },
      },
      {
        label: '拉她一起坐下，夸她扣得挺顺手',
        title: '随口夸一句披风烘得暖、搭扣系得齐整。',
        lines: [
          '你拉她坐到床沿，低头瞥了眼颈边服帖的搭扣，只说比自己系得齐整，料子也暖。',
          '准备了一肚子说教的露露姆当场卡壳，眨了两下眼。',
          '「突然夸这个干嘛……打理起居本来就是露露姆分内的事。」',
          '嘴上说得平淡，她又顺手把你披风下摆捋了一遍：「清晨走廊风凉，我天没亮就拿炉火烘过了。」',
          '说完她端起木盘站起身：「早茶要凉了，明早您别再突然拉人手腕就好。」',
        ],
        rewards: { juels: { 4: 130, 7: 80 }, exps: { 21: 2, 23: 1 }, favor: 35, noteDelta: 1 },
      },
    ],
  },
  {
    id: 'kitchen_midnight_snack',
    bit: 2,
    title: '深夜后厨的偏心点心',
    slot: 'night',
    minDays: 10,
    requireLove: false,
    requireLoveOrLust: false,
    intro: [
      '半夜路过西侧石廊，转角飘出一股烤黄油混焦糖的甜香。',
      '推开虚掩的后厨门，砖灶余火还红。露露姆系着洗发白的麻布围裙，正踮脚往食盒里装刚出炉的蜂蜜小饼。',
      '门轴一响，她僵了半秒，把木勺往案板后藏，桃心尾下意识卷住灶边的糖罐。',
      '「魔王大人，您怎么来了？」',
      '她拿围裙角胡乱抹了把手背的面粉：「储藏室剩了半罐新蜜，怕回潮，顺手烤些点心明早分给大家。」',
      '灶边那只垫着油纸的小瓷碟里，单摆着两块少糖烤焦脆的饼，正是你前几日提过合胃口的做法。',
    ],
    choices: [
      {
        label: '端起那碟少糖的小饼尝一块',
        title: '直接拿起少糖小饼咬开，坐实她的偏心。',
        lines: [
          '你没接储藏室的话茬，径直端起那只小瓷碟，捏起一块送进嘴里。',
          '酥皮拌了碎核桃，甜度压得正好。',
          '「等等！那碟还烫呢！」',
          '露露姆伸手想拦，见你咽下去没皱眉，抬到一半的手又垂了下去。',
          '「甜度还行吗？记得您上次嫌蜜厚，我擅自少放了半勺。」',
          '她拨弄着围裙带子，声音压低：「剩那块趁热吃了吧，凉了皮不脆。我去温半杯牛奶。」',
        ],
        rewards: { juels: { 4: 110, 8: 120 }, exps: { 21: 2, 23: 1 }, favor: 30, noteDelta: 1 },
      },
      {
        label: '顺手替她擦掉脸颊上的面粉',
        title: '用指腹抹去她颊边面粉，打破她的镇定。',
        lines: [
          '你没提瓷碟，往前一步，用拇指抹去她左颧骨上那撮白面粉。',
          '露露姆定在灶前，呼吸漏了一拍。',
          '「魔王大人？您突然伸手干嘛……我脸上脏了？」',
          '她慌忙抬手乱抹两下，反把碎粉蹭上了鼻尖。',
          '你抽了张干净厨布递过去。她接过把脸擦净，把少糖小饼往前一推：「封口费。不许跟别人说我半夜偷烤点心还弄花脸。」',
        ],
        rewards: { juels: { 4: 130, 5: 60, 8: 90 }, exps: { 23: 2 }, favor: 35, noteDelta: 1 },
      },
      {
        label: '系上备用围裙，陪她把剩下的烤完',
        title: '端过剩下的烤盘，陪她烤完最后一炉。',
        lines: [
          '你扫了眼案板上剩下的半盆面团，拿过门后的备用围裙系好。',
          '「哪能劳烦魔王大人沾油灰……」她刚想拦，你已经捏扁面团问下一步刷不刷蛋液。',
          '露露姆只好挪近半步，指着碗边小声指点刷蛋黄液别涂太满。',
          '最后两盘出炉时夜已深透，她拿油纸包好塞进你手里：「下次夜里饿了直接叫我，不用自己绕来后厨碰运气。」',
        ],
        rewards: { juels: { 4: 150, 7: 80 }, exps: { 21: 1, 23: 2 }, favor: 35, noteDelta: 2 },
      },
    ],
  },
  {
    id: 'old_portrait_oath',
    bit: 3,
    title: '黄昏走廊与旧挂画',
    slot: 'night',
    minDays: 18,
    requireLove: false,
    requireLoveOrLust: false,
    intro: [
      '黄昏斜阳穿过旧王座厅的高窗，石廊里浮着细尘。',
      '露露姆踩在矮木凳上，拿拧干的湿棉布细擦五百年前留下的旧画框。墙边矮桌上还摆着那套绝不能磕碰的五百年老茶具。',
      '察觉到你停在旁边，她把银发别到耳后，从凳上轻巧跳下来。',
      '「魔王大人。老廊少有人走，不擦画框容易受潮发霉。」',
      '她把棉布搭上水桶沿，目光落回褪色的画布：「算起来，从您当年被封印算起，这座城空了整整四百九十八年。」',
      '「头一百年还天天盼大门响，后来连数到第几年都懒得算了。」',
    ],
    choices: [
      {
        label: '问她这四百多年平时是怎么过的',
        title: '问她独守空城的四百九十八年怎么打发。',
        lines: [
          '你靠在石柱边，顺着她的话问这四百九十八年她平时怎么过。',
          '露露姆怔了一下，垂眼笑笑：「每天擦大堂，把受潮的卷轴搬出去晒。城太大，走路全是回音，久了自言自语都觉得傻。」',
          '「有一阵子我懒得生火，冷面包配凉水糊弄一天。」',
          '「所以您刚解封回城那会儿，我嘴上总念叨这不合礼数、那不够稳重，其实高兴得手脚都没处放。」',
          '说完她拎起水桶晃了晃：「旧事提两句就够了。往后城里热闹，露露姆没空对着空廊发呆咯。」',
        ],
        rewards: { juels: { 4: 160, 6: 60 }, exps: { 23: 3 }, favor: 40, noteDelta: 2 },
      },
      {
        label: '接过她的水桶，陪她把走廊擦完',
        title: '拎起木水桶，陪她把剩下几幅旧画擦完。',
        lines: [
          '你弯腰拎起她脚边沉甸甸的水桶，朝走廊深处剩下的画框扬了扬下巴。',
          '「粗活怎么能让您拎着……」她想抢，你已经侧身走到下一幅画前，拿干布拭掉底沿浮灰。',
          '廊里只剩布擦木框的轻响，夕阳把两道影子拉得很长。',
          '收尾时她走在你半步旁侧：「以后大扫除，我可不可以偷偷留两幅画，等您有空一起擦？」',
        ],
        rewards: { juels: { 4: 180, 7: 70 }, exps: { 21: 2, 23: 2 }, favor: 40, noteDelta: 2 },
      },
      {
        label: '告诉她，这座城以后不会再空着了',
        title: '正面告诉她，往后城里不会再空。',
        lines: [
          '你停在她身前，直截了当地告诉她，往后不会再留她一个人守空城。',
          '露露姆握着水桶柄的手一紧，愣了三四秒，眼眶很快浮起水光。',
          '「您怎么突然说这个……」',
          '她别过脸用手背蹭了蹭眼角，带点鼻音：「四百九十八年都熬过来了，露露姆哪有这么容易被说动。」',
          '嘴上逞强，她却往前挪了半步，伸手轻轻扯住你一角袖边。',
          '「既然魔王大人开口了，我可就当真了。走吧，晚饭汤快熬好了，今天多给您盛一碗。」',
        ],
        rewards: { juels: { 4: 170, 5: 50, 8: 70 }, exps: { 23: 4 }, favor: 45, noteDelta: 2 },
      },
    ],
  },
  {
    id: 'tea_table_jealousy',
    bit: 4,
    title: '午后茶桌的小心眼',
    slot: 'afternoon',
    minDays: 12,
    requireLove: true,
    requireLoveOrLust: false,
    intro: [
      '午后茶桌上摆着那套五百年没磕过一角的细瓷茶具，露露姆垂眼温壶，把红茶和烤焦黄的杏仁饼推到你手边。',
      '「最近城里越来越热闹了呢。前两天碰见新来的几位姑娘，巡逻换班都抢着往您书房凑。」',
      '她语调轻飘飘的，垂在椅背外的桃心尾却翘起一截，尾尖在木扶手上啪嗒啪嗒敲着。',
      '「魔王大人威望高，大家仰慕您天经地义。要是您嫌我成天在耳边絮叨，想换人汇报，早点说一声，露露姆很识趣的。」',
      '说完她端杯抿了一口，眼尾却隔着茶雾死死扫着你的脸。',
    ],
    choices: [
      {
        label: '伸手按住乱晃的尾巴',
        title: '直接拢住她暗自较劲的桃心尾，拆穿她在吃醋。',
        lines: [
          '你没顺着辩解，绕过茶杯伸手，把那截乱敲扶手的桃心尾直接攥进掌心。',
          '茶杯顿在半空，露露姆声音飘高半度：「魔王大人碰那里干嘛……我好好聊天，哪有乱晃！」',
          '尾巴半点没往回抽，反顺着你指缝绕了一圈。',
          '你问她既然这么识趣，今晚茶歇位子要不要让给别人。',
          '「才不让！」她放下杯子往前一凑，「明明是我先守在您身边的！您敢分出去，我就一直在门外敲门，敲到您哄我为止。」',
          '说完她把剩下的杏仁饼全塞进你手里，小声嘟囔明知故问。',
        ],
        rewards: { juels: { 4: 280, 8: 120 }, exps: { 23: 2 }, favor: 28, noteDelta: 1 },
      },
      {
        label: '把茶杯推回去，请她先尝',
        title: '把茶杯推到她唇边，只说别人泡不出这个火候。',
        lines: [
          '你把面前那杯红茶推回她手边，说别人汇报再快，也拿捏不准这壶茶的火候。',
          '露露姆愣了半拍，低头看着晃动的茶汤。',
          '「您这张嘴现在越来越会哄人了，五百年前哪有这么油滑。」',
          '她就着你推过去的位置抿了一口，又把杯子塞回你掌心。',
          '「看在您还有良心的份上，刚才那点酸念头就算了。记住，下午这壶茶往后只能由露露姆来泡。」',
        ],
        rewards: { juels: { 4: 240, 7: 160 }, exps: { 21: 1, 23: 2 }, favor: 26, noteDelta: 1 },
      },
      {
        label: '顺着她的话，故意问该请谁来',
        title: '故意反问该叫谁来陪茶，逼她说出真话。',
        lines: [
          '你做出思索的模样，问她既然大方，待会儿该叫哪位过来陪茶。',
          '桌对面笑意瞬间僵住，茶匙磕在瓷碟上清脆一响。',
          '「哦？魔王大人还真要挑呀？行，您去叫，露露姆这就把茶具收了，免得碍您和新欢叙旧。」',
          '人却压根没退，反绕过桌角贴到你身侧，手指勾住你袖角不松。',
          '「明知道我讲反话还往心口戳……坏心眼的主人，非要逼我亲口认吃醋才罢休？」',
          '你把她拉回椅子坐好，她才哼哼着把剩下的饼干全拨到了你们俩中间。',
        ],
        rewards: { juels: { 5: 220, 8: 200 }, exps: { 23: 1 }, favor: 24, noteDelta: 1 },
      },
    ],
  },
  {
    id: 'rainy_corridor_close',
    bit: 5,
    title: '雨夜外廊',
    slot: 'night',
    minDays: 16,
    requireLove: false,
    requireLoveOrLust: true,
    intro: [
      '秋雨细密，寝宫外廊的石栏湿了半边，风卷着潮气往檐下钻。',
      '露露姆披了件薄衫靠在廊柱旁，听见脚步声便自然地让出半个身位。',
      '「我就猜您还没睡。雨声这么吵，一个人待屋里多闷，陪我吹两分钟风？」',
      '她顺手挽住你的手臂贴靠过来，早没了从前那股端着架子的管事腔。',
      '「以前总在您面前装模作样摆前辈谱，现在想想真好笑。」',
      '她指尖绕上你袖口，尾音发软：「在主人面前，露露姆早就懒得装可靠了。外头凉，您真打算一直站这儿，不跟我进屋？」',
    ],
    choices: [
      {
        label: '脱下外衣披在她肩上',
        title: '把外衣拢到她肩头，应下她的邀请。',
        lines: [
          '你解下外衣拢在她肩头，指节擦过她吹得发凉的锁骨。',
          '露露姆一怔，把半张脸埋进带余温的领口闷声笑起来。',
          '「主人怎么总这样，明明是我先勾着您进屋，反倒被您一句话不说拿捏住了。」',
          '她攥紧衣襟，顺势拽住你手腕往寝宫门口带：「衣服借了我，今晚可不许半路溜走。」',
          '推门进屋后她反手落栓，靠进你怀里低声补了句：「今晚只许听露露姆一个人的话。」',
        ],
        rewards: { juels: { 4: 260, 5: 140 }, exps: { 23: 2 }, favor: 30, noteDelta: 1 },
      },
      {
        label: '顺势牵住她一起进屋',
        title: '反手扣住她五指，直接带进寝宫。',
        lines: [
          '你没多问，反手扣住她五指，直接把人带进亮着灯的寝宫。',
          '「魔王大人今天真干脆。看来装可怜讨暖和这招在您这儿挺管用。」',
          '刚迈过门槛她便顺脚带严木门，把雨声隔在外面，指尖在你掌心故意挠了两下。',
          '「吹凉的地方，待会儿麻烦主人一点一点捂热。放心，露露姆也会好好侍奉您的。」',
        ],
        rewards: { juels: { 5: 280, 6: 160 }, exps: { 21: 1, 23: 1 }, favor: 28, noteDelta: 1 },
      },
      {
        label: '靠在栏边，再陪她听会儿雨',
        title: '停在石栏边，多听两分钟雨再回屋。',
        lines: [
          '你停在石栏边没急着走，说城里难得清静，再听两分钟雨也无妨。',
          '露露姆打量你片刻，把整个人重心都靠了过来。',
          '「既然主人想吹风，那露露姆就勉为其难再陪一会儿。」',
          '檐角雨珠砸在石阶上溅起水花，过了好一阵，她把十指穿进你指缝扣紧。',
          '「不管是以前装游刃有余，还是现在没出息地粘着您，只要身边是您，我就安心。走吧，屋里温着安神茶。」',
        ],
        rewards: { juels: { 4: 220, 5: 200 }, exps: { 23: 2 }, favor: 28, noteDelta: 1 },
      },
    ],
  },
];

async function run_daily_lulum_castle(rand = (n) => Math.floor(Math.random() * n), slot = null) {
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
  const is_love = (era.get(`talent:${CID}:85`) || 0) === 1;
  const is_lust = (era.get(`talent:${CID}:76`) || 0) === 1;

  const pool = SCENES.filter((s) => {
    if (slot && (s.slot || 'afternoon') !== slot) return false;
    if ((mask & (1 << s.bit)) !== 0) return false;
    if (days < s.minDays) return false;
    if (s.requireLove && !is_love) return false;
    if (s.requireLoveOrLust && !is_love && !is_lust) return false;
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
    grant_lulum_rewards(picked.rewards);
    await era.waitAnyKey();
  });
  return true;
}

register('露露姆城务日常(晨)', (rand) => run_daily_lulum_castle(rand, 'morning'), { slot: 'morning', interactive: true, priority: 65, group: 'castle', key: '露露姆城务日常', focusCid: CID });
register('露露姆城务日常(午)', (rand) => run_daily_lulum_castle(rand, 'afternoon'), { slot: 'afternoon', interactive: true, priority: 70, group: 'castle', key: '露露姆城务日常', focusCid: CID });
register('露露姆城务日常(夜)', (rand) => run_daily_lulum_castle(rand, 'night'), { slot: 'night', interactive: true, priority: 55, group: 'castle', key: '露露姆城务日常', focusCid: CID });

module.exports = { SCENES, run_daily_lulum_castle, grant_lulum_rewards };
