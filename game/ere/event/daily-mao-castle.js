/**
 * @file 玛奥（cid 17 / K5）魔王城专属 3 选 1 日常剧场（6 幕）。
 *
 * 挂载于 `event/daily-scenes.js` 晨间日常分发器。
 * 持久化键：`portcflag:17:玛奥·城务日常进度`（id 50，bit 0..5）、
 *           `portcflag:17:玛奥·城务日常冷却日`（id 51）、
 *           `portcflag:17:玛奥·相处天数`（id 30）。
 * 姐妹同框（bit 4）严格门控：24 莉莉已入队 && cflag:24:1 === 0（在城待机）&& cflag:24:21 > 0（已相认）。
 * 绝对禁写 leave 17 或修改 cflag:17:1。
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { with_style } = require('#/utils/text-style');
const { register } = require('#/event/daily-scenes');
const { can_trigger_castle_daily, apply_daily_favor } = require('#/event/daily-intimacy-gate');

const CID = 17;
const LILY_CID = 24;
const MASK_KEY = 'portcflag:17:玛奥·城务日常进度';
const LAST_DAY_KEY = 'portcflag:17:玛奥·城务日常冷却日';
const DAYS_KEY = 'portcflag:17:玛奥·相处天数';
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

function grant_mao_rewards(rewards = {}) {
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
    era.print(`【结算】玛奥：${parts.join(' / ')}`);
  }
}

const SCENES = [
  {
    id: 'kitchen_wheat_cakes',
    bit: 0,
    title: '后厨麦饼',
    slot: 'night',
    minDays: 4,
    requireLove: false,
    requireLily: false,
    intro: [
      '晚饭早散了，后厨最里头的砖灶还留着一膛暗火。',
      '玛奥蹲在案板边，拿木勺把两只探头偷油渣的哥布林赶出门，回身顺手插上木栓。',
      '竹筛上摊着一摞刚铲出来的粗麦饼，底面烤焦了一小块。灶沿另摆着一只捆好麻绳的木盒，里头塞满肉干和盐萝卜。',
      '「看什么看？库里那袋粗面再不开封就发霉了。」',
      '她扯张油纸，把最匀称的两块麦饼往桌边一推。',
      '「烤多的边角料，我一个人啃不完。你要饿了就拿走，省得半夜又叫人重起灶。」',
    ],
    choices: [
      {
        label: '当场咬一口尝尝',
        title: '直接咬开麦饼评点咸淡，提升好感与恭顺。',
        lines: [
          '你撕开油纸直接咬了一大口。外皮脆，里头夹着化开的羊奶酪和葱末。',
          '水槽边刷锅的声响顿了两秒。',
          '「喂，刚出炉也不知道吹吹？烫坏嘴我可不管。」',
          '玛奥甩干手上的水回头瞪你，下巴却抬高了半寸。',
          '「乡下干重活都吃这口，顶饿。城里那些软面包，嚼两下就没影了。」',
          '你抬手点点桌上的木盒。她抓起盒绳往你手里一塞：「顺手装的，省得你出城啃冷干粮拉肚子。」',
        ],
        rewards: { juels: { 4: 45, 7: 25 }, exps: { 23: 2 }, favor: 6 },
      },
      {
        label: '调侃她特意留的',
        title: '拆穿这两块根本不是边角料，提升好感与耻情。',
        lines: [
          '你掂了掂油纸包，指着竹筛里那几块焦底的，问她边角料怎么专挑没烤糊的剩。',
          '玛奥手里的木勺哐当砸进面盆，脸一下子红到脖颈。',
          '「少管闲事！灶膛火偏，碰巧这两块没糊！」',
          '她冲过来要抢油纸，你手腕一抬，她扑了个空，气急败坏地拽住你袖口。',
          '「喂，混蛋魔王，拿刚干完活的人找乐子很有意思？」',
          '你咬下半块饼，只说盐放得准。她松开手扭过头去，闷声丢下一句算你长了舌头。',
        ],
        rewards: { juels: { 8: 40, 4: 25 }, exps: { 23: 1 }, favor: 5 },
      },
      {
        label: '一起分着吃',
        title: '掰开麦饼塞给她一半，提升好感与屈服。',
        lines: [
          '你把麦饼掰成两半直接递到她嘴边，示意她别光站着刷锅。',
          '「我锅里还有……行了，举着不累啊！」她别过脸夺过去咬了一大口，拖只矮凳坐到灶前。',
          '啃完最后一口，她把盐萝卜罐往你手边推了推：「下回想吃早说，我提前发面。」',
        ],
        rewards: { juels: { 6: 35, 4: 35 }, exps: { 21: 1, 23: 2 }, favor: 6 },
      },
    ],
  },
  {
    id: 'mending_old_sleeve',
    bit: 1,
    title: '缝补旧袖',
    slot: 'afternoon',
    minDays: 7,
    requireLove: false,
    requireLily: false,
    intro: [
      '午后的石廊没什么人走动，风从拱窗灌进来，卷起地上的浮灰。',
      '玛奥靠着石柱坐在地上，膝头摊着件洗发白的粗麻短褂。褐色指节上缠了圈碎布防扎手，正拿细铁针对齐磨破的袖口。',
      '线头打了结，她皱眉用牙咬断，重新捻着往针眼里穿，戳了两回全偏了。',
      '「什么破线，滑得跟泥鳅一样。」她压着火小声骂了句，完全没听见你停在两步外。',
    ],
    choices: [
      {
        label: '蹲下来帮她穿针',
        title: '拿过针线穿好递回去，提升好感与恭顺。',
        lines: [
          '你在她对面蹲下，直接抽走她手里的针和线。',
          '玛奥差点往后仰倒，看清是你，硬把骂人的话咽回去半截。',
          '「走路不带声的？穿个针我自己能行！」',
          '你把线头捻紧，迎着窗光一穿而过，随手丢回她膝上。',
          '她捏着针愣了两秒，指尖避开你的手，闷声补了一句：「谢了。眼神倒挺尖，下回鞋底开线也找你。」',
        ],
        rewards: { juels: { 4: 40, 7: 30 }, exps: { 23: 2 }, favor: 6 },
      },
      {
        label: '去取一匹新布料',
        title: '丢给她一卷库房细麻布，提升好感与屈服。',
        lines: [
          '你转身去库房拎了卷厚实的细麻布回来，直接放进她怀里。',
          '玛奥摸了摸布纹，立刻往外推。',
          '「拿这种好布补破袖子？你被石廊的风吹傻了吧？」',
          '你只说旧褂子再补也是磨烂，穿破布在魔王城晃悠丢的是城主的脸。',
          '她抿着嘴把布卷按住，声音压低下去：「算我欠你的。开春我在北院多给你种两垄菜抵账。」',
        ],
        rewards: { juels: { 6: 40, 4: 30 }, exps: { 23: 2 }, favor: 6 },
      },
      {
        label: '夸她针脚密实',
        title: '点出她针脚结实，顺口要个钱袋，提升好感与耻情。',
        lines: [
          '你拎起袖口看了眼，针脚走得不算好看，但细密结实，拉扯不开。',
          '玛奥一把把短褂团进怀里：「盯这么近干嘛？村里姑娘谁不会补衣服。」',
          '你顺口问她能不能顺手缝只装碎银的袋子。',
          '她翻出线轴砸在膝头上：「丑了别嫌弃！我只会打扯不烂的死结。」',
        ],
        rewards: { juels: { 8: 35, 7: 35 }, exps: { 21: 1, 23: 1 }, favor: 5 },
      },
    ],
  },
  {
    id: 'garden_wild_herbs',
    bit: 2,
    title: '园边野菜',
    slot: 'morning',
    minDays: 10,
    requireLove: false,
    requireLily: false,
    intro: [
      '昨夜下了雨，北侧荒院的墙根钻出一片带泥的嫩野草。',
      '玛奥挎着半旧的柳条篮蹲在石缝边，拿小铁铲把几株锯齿叶连根撬出来，红短发沾了两星泥点。',
      '「别踩左边！那是马齿苋，焯水拌蒜泥最解腻。」她头也不抬，抬手挡住你的靴尖。',
      '篮子里压着厚厚一层野菜，最边上还单拢着几株开小白花的止血草。',
      '「仓库里那些发光的魔法蘑菇，嚼着跟蜡块似的，还是土里长出来的实在。」',
    ],
    choices: [
      {
        label: '帮她一起挖野菜',
        title: '按她的法子挖几株嫩芽，提升好感与习得。',
        lines: [
          '你拿过她篮边那把备用小铲，顺着石缝蹲下来挖。',
          '第一铲差点把根削断，玛奥啧了一声，抢过铲子示范了两遍怎么斜着撬。',
          '「带点泥怕什么，回去井水一冲就掉。」',
          '装满大半篮，她挑出几株肥厚的嫩叶单塞进干净布袋里。',
          '你问她分开装做什么，她把袋口系死：「清火的。最近看你熬夜批单子，煮汤丢两片。」',
        ],
        rewards: { juels: { 7: 45, 4: 30 }, exps: { 23: 2 }, favor: 7 },
      },
      {
        label: '问止血草的用途',
        title: '问她不上前线挖止血草干嘛，提升好感与屈服。',
        lines: [
          '你用靴尖点点篮边那几株小白花，问她平时只待在后方，挖止血草给谁用。',
          '玛奥捏紧铲柄，目光飘向墙缝。',
          '「备着不行？魔王城里整天见血，万一谁擦破皮呢。」',
          '她嘴硬了一句，还是老老实实把捣烂晾干敷伤的法子念了一遍。',
          '「下次出城前找我拿两包，别傻扛着小伤不理。」说完她拍掉膝上的土，拎篮子就往回走。',
        ],
        rewards: { juels: { 6: 40, 4: 35 }, exps: { 21: 2, 23: 1 }, favor: 6 },
      },
      {
        label: '约好晚上拌菜吃',
        title: '直接点菜，让她今晚端上桌，提升好感与欲情。',
        lines: [
          '你扫了眼篮子，直接说今晚晚饭加一盘凉拌野菜。',
          '「堂堂魔王还馋野草？吃拉肚子别赖我！」',
          '嘴上嫌麻烦，她手里挑拣得比刚才快了一倍，专掐最嫩的菜心往篮里丢。',
          '「行吧，厨房那罐香油还剩底，今晚给你拌盘大的。」',
        ],
        rewards: { juels: { 5: 30, 4: 40 }, exps: { 23: 2 }, favor: 6 },
      },
    ],
  },
  {
    id: 'rainy_night_homesick',
    bit: 3,
    title: '雨夜屋檐',
    slot: 'night',
    minDays: 12,
    requireLove: false,
    requireLily: false,
    intro: [
      '夜雨砸在长廊石窗上，湿冷的泥土味顺着窗缝灌进来。',
      '玛奥独自靠在廊柱边，潮湿的短发贴在耳后，平素绷直的肩膀塌了下去。',
      '「这鬼雨，下起来没完没了……」',
      '她盯着外头漆黑的雨幕，声音低得差点被雨盖住：「再连下三天，村口那片麦子怕是要倒伏，东头瓦片也不知道补没补。」',
      '你的脚步声在石阶那头一响，她猛地一激灵，胡乱抹了把脸转过身。',
      '「谁在那边晃！我没发呆，出来看走廊漏不漏雨！」',
    ],
    choices: [
      {
        label: '递过干毛巾',
        title: '把干毛巾丢给她擦头，偏向体贴与恭顺。',
        lines: [
          '你没提她刚才的话，直接把手里那块干毛巾丢到她怀里。',
          '玛奥抓着毛巾愣了两秒，低头胡乱揉着湿头发。',
          '「算你有眼力见，知道这儿风大。」',
          '擦干水珠后她没急着走，把毛巾叠成方块按在胸前，小声补了一句。',
          '「以前在家下大雨，我娘也是拿粗布巾这么给我擦头的。」',
          '说完她干咳一声，扭头盯着墙上的油灯，半天没再吭声。',
        ],
        rewards: { juels: { 4: 50, 7: 20 }, exps: { 23: 1 }, favor: 8 },
      },
      {
        label: '打趣她想家',
        title: '直接点破她在念叨麦田，偏向耻情与好感。',
        lines: [
          '你停在她面前，照着她刚才的话问村口的麦田倒没倒。',
          '玛奥整张脸刷地红透，握紧拳头差点原地跳起来。',
          '「哪有！雨声这么吵你还能听岔，少给我瞎编！」',
          '喊了两句底气全泄了，她一跺脚，盯着石板缝嘟囔：「就许你们待在城里，不许我想碗家里的热汤面？」',
          '见你没再挖苦她，她咬咬嘴唇，悄悄往你身侧挪了半步挡风。',
        ],
        rewards: { juels: { 8: 45, 4: 30 }, exps: { 23: 1 }, favor: 6 },
      },
      {
        label: '陪她吹会儿风',
        title: '什么也不问，并肩靠着廊柱站一会儿，大幅提升好感。',
        lines: [
          '你没接茬，径直靠在另一侧廊柱上看着雨幕。',
          '玛奥原本架势都摆好了，见你一声不吭，反而不知道该骂什么。',
          '「魔王大人……用不着陪我吹冷风，我透口气就回房。」',
          '嘴上这么说，她的手指却轻轻勾住了你一角袖边，又多站了整整五分钟。',
        ],
        rewards: { juels: { 4: 40, 5: 20 }, exps: { 23: 2 }, favor: 10 },
      },
    ],
  },
  {
    id: 'sisters_bickering_kitchen',
    bit: 4,
    title: '后厨斗嘴',
    slot: 'afternoon',
    minDays: 14,
    requireLove: false,
    requireLily: true,
    intro: [
      '午后的后厨飘着烤面香，门里头却乒乒乓乓响个不停。',
      '你推开门，看见玛奥把袖子卷到肘弯，小麦色胳膊沾着面粉，正跟莉莉一人拽着半边木盆拔河。',
      '「姐姐你歇着！这点面我三两下就揉完，别瞎操心！」',
      '「上次你水放多了，还是姐姐盯着火候稳妥呀。」',
      '玛奥气得鼓腮，却不敢真使蛮力，生怕面糊甩到姐姐身上。争到最后，两人凑到灶边压低了嗓门。',
      '「行吧，刚出炉的肉桂卷给魔王大人留两个，热汤你端过去，别叫别人顺走了。」',
    ],
    choices: [
      {
        label: '夸她们默契好',
        title: '直接要那盘肉桂卷，提升恭顺与好感。',
        lines: [
          '你走近灶台，说闻着味就知道晚饭着落了。',
          '玛奥吓得木勺差点掉锅里：「你什么时候站门口的！我们没偷吃，这是给你留的！」',
          '莉莉掩嘴笑起来，把装卷的盘子往你手边推了推。',
          '玛奥嘟囔着姐姐就会拆台，还是拿干布垫着热盘稳稳放到你面前：「趁热吃，凉了发硬别怪我们。」',
        ],
        rewards: { juels: { 4: 50, 7: 30 }, exps: { 21: 1, 23: 1 }, favor: 8 },
      },
      {
        label: '挽袖子搭把手',
        title: '上前想端面盆结果被姐妹俩联手拦住，提升习得与侍奉快乐。',
        lines: [
          '你刚抬手要去搬案板上的面盆，刚才还吵架的姐妹俩立刻站到同一边。',
          '玛奥跨步挡在案板前，两手一拦：「魔王大人往后站！这儿全是油灰，哪能让你沾手。」',
          '莉莉也赶紧拖过椅子请你坐下，顺手塞来块刚出炉的点心。',
          '玛奥回头瞪了姐姐一眼嫌她慢半拍，转过来把茶杯往你手边一推：「这点杂活有我俩在，你坐着等吃就行。」',
        ],
        rewards: { juels: { 7: 45, 4: 35 }, exps: { 21: 2 }, favor: 7 },
      },
      {
        label: '问谁赢了灶台',
        title: '追问刚才抢盆谁赢了，提升耻情与好感。',
        lines: [
          '你抱臂靠在门框上，问她们刚才那场抢盆大战算谁赢。',
          '玛奥刚扬起下巴想吹牛，莉莉已经在旁边笑出声。',
          '「玛奥明明抢到盆了，一听说我手腕酸，又把揉面的活全揽过去啦。」',
          '「姐姐！」玛奥急得直跺脚，脸红得像灶膛炭火。',
          '「谁管她酸不酸！我是嫌她磨蹭耽误开饭，顺手接过来的！」',
        ],
        rewards: { juels: { 8: 40, 4: 40 }, exps: { 23: 1 }, favor: 6 },
      },
    ],
  },
  {
    id: 'orchard_sweet_fruit',
    bit: 5,
    title: '小院甜果',
    slot: 'afternoon',
    minDays: 16,
    requireLove: true,
    requireLily: false,
    intro: [
      '午后日头正足，小院石桌晒得发烫，水井边传来哗啦的淘洗声。',
      '玛奥端着木盘快步走来，红短发梢还挂着水珠。盘里码着一排洗亮的青李子和甜杏。',
      '「主人，井边挑了半天，这几个熟最透，你先尝一个。」',
      '她把最大那颗甜杏直接塞进你手里，顺势坐到旁边石凳上，浑身上下再没从前那股竖刺的劲。',
      '「外头进贡的果子光好看却发酸，还是南头那棵老树结得实在。」',
      '见你没立刻下口，她托着腮哼了一声，眼睛直勾勾盯着你手里的果子。',
    ],
    choices: [
      {
        label: '咬一口夸果子甜',
        title: '咬开甜杏承认她眼光准，提升恭顺与爱情。',
        lines: [
          '你咬开甜杏，果肉脆甜多汁，随口夸她挑得比库房管事强。',
          '玛奥两条腿在石凳边晃起来，得意得藏都藏不住。',
          '「废话！我在村里从小爬树，捏一下果蒂就知道甜不甜。」',
          '她又挑了颗青李子在袖边蹭干净，直接怼到你嘴边。',
          '「这个也甜，张嘴。成天批文书，不吃鲜果等着上火？」',
          '见你一口咬住，她这才笑出声，自己也叼起一颗嚼得咔嚓响。',
        ],
        rewards: { juels: { 4: 60, 5: 25 }, exps: { 23: 3 }, favor: 10 },
      },
      {
        label: '掰一半喂给她',
        title: '把甜杏掰开按进她嘴里，提升欲情与耻情。',
        lines: [
          '你把甜杏掰成两半，直接把带肉的那半按到玛奥唇边。',
          '她眨了两下眼，挺直的背一下软了半截，小麦色脸颊漫上一层红。',
          '「干嘛呀，盘里还有那么多，非分我这一半……」',
          '嘴上埋怨，人却主动探头把果肉叼进嘴里，甜汁沾在唇角，顺势舔了舔你指尖。',
          '「……行吧，主人喂的确实甜点。下回别这么突然逗我。」',
        ],
        rewards: { juels: { 5: 45, 8: 35 }, exps: { 23: 3 }, favor: 10 },
      },
      {
        label: '问她怎么这么护短',
        title: '问她怎么好东西都先紧着你，提升好感与爱情。',
        lines: [
          '你扫了眼满满一盘挑剩最好的果子，问她怎么每次都先往你这儿送。',
          '玛奥撇撇嘴，把木盘又往你怀里推了推。',
          '「不给你留给谁留？全城就你天天操心这些烂摊子。」',
          '她往你肩头靠了靠，压低嗓门，耳尖红得发亮：「再说，你是我的人……不对，我是你的人！好东西当然先紧着主人。」',
          '说完她抓起颗李子塞进嘴里使劲嚼，斜着眼偷看你的反应。',
        ],
        rewards: { juels: { 4: 50, 5: 30 }, exps: { 23: 2, 21: 1 }, favor: 9 },
      },
    ],
  },
];

async function run_daily_mao_castle(rand = (n) => Math.floor(Math.random() * n), slot = null) {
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
  const lily_ready =
    era.getAddedCharacters().includes(LILY_CID) &&
    (era.get(`cflag:${LILY_CID}:1`) || 0) === 0 &&
    (era.get(`cflag:${LILY_CID}:21`) || 0) > 0;

  const pool = SCENES.filter((s) => {
    if (slot && (s.slot || 'afternoon') !== slot) return false;
    if ((mask & (1 << s.bit)) !== 0) return false;
    if (days < s.minDays) return false;
    if (s.requireLove && !is_love) return false;
    if (s.requireLily && !lily_ready) return false;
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
    grant_mao_rewards(picked.rewards);
    await era.waitAnyKey();
  });
  return true;
}

register('玛奥城务日常(晨)', (rand) => run_daily_mao_castle(rand, 'morning'), { slot: 'morning', interactive: true, priority: 65, group: 'castle', key: '玛奥城务日常', focusCid: CID });
register('玛奥城务日常(午)', (rand) => run_daily_mao_castle(rand, 'afternoon'), { slot: 'afternoon', interactive: true, priority: 70, group: 'castle', key: '玛奥城务日常', focusCid: CID });
register('玛奥城务日常(夜)', (rand) => run_daily_mao_castle(rand, 'night'), { slot: 'night', interactive: true, priority: 55, group: 'castle', key: '玛奥城务日常', focusCid: CID });

module.exports = { SCENES, run_daily_mao_castle, grant_mao_rewards };
