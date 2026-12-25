/**
 * @file 牢房审讯与心理攻防系统：针对城内未陷落俘虏（state === 0）的出身、契机、负债与信仰弱点进行攻心破防。
 *
 * 调用入口：`ere/page/page-chara-info.js` 角色详情页按钮 `[21] 牢房审讯·攻心（耗半日）`。
 *
 * 规则（2026-10-28 v0.6.3 半日回合化与阶段数值重平衡版）：
 *   - 自己人（37 露露姆 + 魔王直属后代 EX_TALENT:2，除非被铁石心肠贬为阶下囚）彻底排除，绝不进审讯室；玛奥(17)与莉莉(24)未陷落时允许正常审讯
 *   - 11 位具名特殊战俘（20~23, 31~35）在 [1]~[5] 全部拥有贴合各自人设与口癖的专属审讯演出
 *   - 1~16 号随机勇者保持通用审讯模板
 *   - 每次正式执行审讯（选项 1~6）均【消耗 1 个半日（返回 1 触发 STATE.TURNEND）】、扣除魔王 20% 最大气力（至少 150 点）、
 *     扣除俘虏 50% 体力上限（怀柔除外），并进入 5 天冷却期（cflag:cid:9310）
 *   - 宝珠与好感产出按俘虏当前顺从等级（ABL:10）动态缩放，且直加顺从等级仅对顺从 < Lv2 的初期顽固俘虏生效
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { change_screen } = require('#/page/components/screen-change');
const { SCENE, with_scene } = require('#/page/components/scene-background');
const { get_look_info } = require('#/chara/look-info');
const {
  get_exclusive_profile,
  get_origin_faction,
  is_inner_circle,
  is_same_origin_faction,
  is_summoned_monster,
} = require('#/chara/chara-category');
const { karma } = require('#/chara/chara-stats');
const { chara } = require('#/facade/chara');
const { chara_callname } = require('#/utils/callname-utils');
const { self_call } = require('#/kojo/kojo-text');
const { with_style } = require('#/utils/text-style');
const { log_caught_error } = require('#/utils/safe-catch');

const SLOT_LAST_DAY = 9310;
const SLOT_COUNT = 9311;
const COOLDOWN_DAYS = 5;

/**
 * 11 位具名特殊战俘在审讯室 [1]~[5] 的专属反应台词库。
 * 键：1=利诱, 2=录像羞辱, 3=渎圣, 4=亲友威压, 5=怀柔赐汤。
 */
/**
 * 十阶异界远征位面首领（cflag:cid:9387 = 1..10）在审讯室 [1]~[5] 的专属攻心台词库
 */
const CAMPAIGN_BOSS_INTERROGATE_SCENES = {
  1: {
    1: ['看到桌上沉甸甸的金币，胆小的药师娘白露吓得连连摆手，翠绿麻花辫乱晃：「不、不用这么多钱的！我的草药不值这么多……您别拿钱买我的命好不好……」'],
    2: ['水晶球里的羞耻画面让白露整张小脸瞬间烧得通红，她捂住眼睛却从指缝里偷看，身上紧张得飘出阵阵催情花香：「呜哇……把那种地方拍得那么清楚……光、光是看着我下面都开始流汗了……」'],
    3: ['当你用深渊魔力震碎她随身的邪教香囊时，白露反而松了口气，眼角挂着泪珠小声说：「那、那是邪教徒强行挂在我身上的锁魂袋……谢谢您帮我弄坏它……」'],
    4: ['一提起她留在森林外围的药庐与晒药架，白露急得眼泪啪嗒啪嗒往下掉：「求求您别烧我的药草圃！白露很听话的，您让我做什么我都乖乖照做！」'],
    5: ['白露双手捧着热气腾腾的奶油浓汤，小口喝着，怯生生的绿眸里满是感动：「呜……在神殿的时候他们只准我喝露水保持体香，这是我今年喝过最暖和的汤了……」'],
  },
  2: {
    1: ['一看到金灿灿的钱袋，代理修女长克拉拉的狐狸眼瞬间变成了金币形状，立刻伸手拢到怀里：「哎呀，魔王大人真是敞亮人！这笔款项人家这就给您按最高VIP待遇入账♪」'],
    2: ['看着水晶球里的调教录像，克拉拉先是红了脸，随即职业病发作地嘀咕起来：「啧啧，这运镜、这声效，要是刻成留影石卖给北境那些闷骚贵族，起码能净赚五百枚金币吧……」'],
    3: ['当你用魔力侵染她的修道院账册与圣徽时，克拉拉心疼得直抽冷气：「别别别！圣徽脏了无所谓，那本假账要是被魔力烧穿了，人家攒了三年的私房钱可就对不上数啦！」'],
    4: ['看到你拿出她在北境各城镇秘密购置的小金库地契，克拉拉当场举双手投降：「算您狠！别查封人家的养老金库，人家签终身卖身契还不行吗！」'],
    5: ['克拉拉美滋滋地喝完热汤，换上柔软的丝绸睡袍转了个圈：「不愧是大资本家魔王大人，员工福利就是比教会强！今晚要不要人家去给您暖床算个总账呀♪」'],
  },
  3: {
    1: ['看到桌上成色极佳的魔界金币，沙海王女奈菲尔翠绿的桃花眼瞬间亮了起来：「哼哼，算你懂行，知道请本王女出场得拿真金白银来砸！」'],
    2: ['水晶球里的画面让见多识广的艳舞王女也忍不住夹紧了小麦色的修长双腿，呼吸渐促：「这、这种让人腰都快断掉的顶法……比绿洲赌场最刺激的秘戏还要过火……」'],
    3: ['当你将深渊魔印烙在她的沙海王族金饰上时，奈菲尔娇躯一颤，软软地伏在桌面：「唔……连护身金铃都发起烫来了……你这大金主玩得还真花呀……」'],
    4: ['提起黄金沙海王宫里等着她寄钱救急的妹妹与老臣，奈菲尔收起轻佻的笑意，咬了咬丰唇：「只要你肯按月替本王女给沙海寄救济金，妾身这具身子就归你包养了！」'],
    5: ['奈菲尔端起热汤优雅地品尝着，金卷发下的眉眼弯弯：「味道真不错～看在这碗热汤和丝绸睡袍的份上，今晚妾身免费给您加演一场贴身艳舞好了♪」'],
  },
  4: {
    1: ['薇薇安从法师袍袖子里探出半个银发脑袋，死鱼眼瞄了瞄金币：「……如果能折算成等价的高纯度秘银与炼金试剂，本塔主可以考虑开放五分钟的对话权限。」'],
    2: ['水晶球里的激烈交合画面让这位社恐宅女塔主当场头顶冒烟，A罩杯的平板胸口剧烈起伏：「数、数据溢出了！人类与魔族的体液交换怎么会产生这么恐怖的多巴胺读数……快关掉！」'],
    3: ['当你用魔力轻轻触碰她后颈的人偶核心铭文时，薇薇安像被踩了尾巴的猫一样浑身过载发抖：「呜咿～！别、别直接往人偶核心里灌深渊魔力啊，三倍敏感回路要烧坏了！」'],
    4: ['看到星辉魔导塔里她耗时十年搭建的手办柜与实验器材清单，薇薇安瞬间慌了神：「不许动本塔主的炼金器材和限量版魔导人偶！我、我乖乖配合你们的身体测试就是了！」'],
    5: ['薇薇安捧着温热的浓汤小口抿着，149cm的小巧人偶身躯渐渐放松下来：「……不用自己动手做饭也不用应付外人，其实当你的专属实验品好像还挺舒服的。」'],
  },
  5: {
    1: ['树精大德鲁伊椿看着桌上的金币，歪了歪长着翠绿嫩芽的脑袋：「亮晶晶的石头呢……不过不能吃也不能当肥料，魔王大人还是留着给城里的孩子们买糖吃吧♪」'],
    2: ['水晶球里的画面让椿丰满白皙的脸庞染上红晕，G罩杯的硕大胸乳竟不由自主地渗出甜润奶汁：「哎呀呀……这么激烈的授粉仪式，看得妾身胸口都涨得发疼了呢……」'],
    3: ['当你将魔界气息注入她的伴生古树枝条时，椿捂住发烫的小腹发出一声甜腻的鼻音：「唔嗯……魔界的肥料太猛烈了，妾身身上的花苞都要提前乱开了啦……」'],
    4: ['一听到古树圣所里那些刚发芽的小树苗与林间幼兽，椿立刻温顺地垂下眼帘：「请别惊扰森林里的孩子们……椿留在这里，每天给魔王大人产奶喝好不好？」'],
    5: ['椿捧着热汤幸福地眯起琥珀色眼眸：「好暖和呀……喝完肚子暖洋洋的，感觉又能给魔王大人酿出更甜的树汁奶水了呢♪」'],
  },
  6: {
    1: ['塞壬歌姬梅露辛看着满桌金币，得意地叉起腰：「哼哼！才三千金币的打赏就想包下深海顶流歌姬的专场？看在你这么诚心的份上，人家就给你签个To签吧♪」'],
    2: ['看着水晶球里深喉口交与颜射的画面，梅露辛吓得捂住自己娇嫩的嗓子，水蓝双马尾直晃：「呜哇！把那么粗的东西塞进嗓子眼……会唱不出海豚音的啦！不过……看起来好像有点好吃？」'],
    3: ['当你用深渊共鸣压制住她的海妖音叉时，梅露辛双腿一软跌坐在椅子上：「啊……连人家的发声腔体都跟着您的魔力一起震动起来了……声音要变得淫荡了啦……」'],
    4: ['看到珊瑚殿歌剧院的拆迁计划书，梅露辛一下子急得扑到桌前：「别拆人家的出道舞台呀！人家答应每天在您的寝宫开私人脱衣演唱会还不行吗！」'],
    5: ['梅露辛欢快地喝光热汤，舔了舔水润的唇瓣：「好喝！嗓子润得刚刚好，魔王大人今晚想听清纯风还是色气喘息风的安可曲呀♪」'],
  },
  7: {
    1: ['血族女伯爵伊丽莎白高傲地扬起小下巴，眼角余光却偷偷往金币袋上瞟：「哼，区区凡俗黄铜……不、不对，成色居然这么纯？那本伯爵就勉为其难替你保管在棺材里吧！」'],
    2: ['水晶球里吞食白浊精液的画面让这位因为晕血而常年饥渴的小伯爵猛地咽了口唾沫，猩红眼眸直勾勾地盯着屏幕：「咕……不用见血就能直接吸取那么浓稠的生命精气……本伯爵的虎牙都有点痒了……」'],
    3: ['当你拿出一瓣大蒜晃了晃，又用魔力封住她的棺材盖时，伊丽莎白吓得缩成一团眼泪汪汪：「呜哇！拿走拿走！本伯爵不摆架子了，别把那种臭烘烘的植物放进我的天鹅绒棺材里！」'],
    4: ['看到鸦阁古堡里她珍藏的几百册绝版恋爱小说与蝙蝠抱枕清单，伊丽莎白瞬间破功红了脸：「不许公开本伯爵的藏书目录！我、我乖乖听你的话就是了！」'],
    5: ['伊丽莎白端起特调的温热甜汤与蔓越莓饮小口喝着，双螺旋银发轻轻晃动：「哼……算你懂事，知道本伯爵喜欢甜口……今晚就准许你抱本伯爵睡觉好了。」'],
  },
  8: {
    1: ['半龙督军赫尔薇尔看都没看桌上的金币一眼，冰蓝高马尾下的竖瞳金眸冷淡依旧：「白龙脊的军人只认军令，不认贿赂。」'],
    2: ['从未经历过风月之事的冷面女督军一看到水晶球里的后背位交合画面，视线瞬间僵住，身后的龙尾紧张得绷得笔直：「为、为什么要抓着尾巴根从后面做那种事……简直毫无战术尊严可言！」'],
    3: ['当你隔空用魔力轻轻拂过她尾椎的龙鳞时，赫尔薇尔冷峻的面具瞬间崩裂，趴在桌上咬唇闷哼：「唔噫……卑鄙……不准用魔力挠我的尾巴根……」'],
    4: ['看到白龙脊要塞残存部下们的战俘安置名单，赫尔薇尔沉默良久，缓缓单膝跪地垂下龙角：「……只要能保住部下们的性命，赫尔薇尔这具身体与尾巴，任凭魔王大人处置。」'],
    5: ['赫尔薇尔双手接过热汤默默饮尽，冷若冰霜的俏脸柔和了几分，身后的龙尾轻轻摆了摆：「……多谢款待。比白龙脊雪山上的行军干粮好喝多了。」'],
  },
  9: {
    1: ['异端审问官乌列尔正气凛然地推开金币，E罩杯的饱满胸口因激动而起伏：「收起你腐化人心的魔界金钱！本审判官的贞洁与信仰绝非黄金可以估价！」'],
    2: ['看着水晶球中天使堕落雌伏的画面，乌列尔嘴上念着驱魔祷词，双腿却不由自主地死死夹紧磨蹭，呼吸粗重滚烫：「何、何等不知羞耻的异端酷刑……若那根魔根插在本审判官身上，我一定也能忍受住这般极乐试炼的……咕呜……」'],
    3: ['当你将深渊淫纹烙在她的苦修鞭与圣典上时，乌列尔竟浑身战栗着迎来了一场轻微的高潮：「哈啊……连戒律鞭都染上魔王大人的味道了……这是何等甜美又背德的苦修啊……」'],
    4: ['提起天界审判庭准备将她定罪为「失贞堕天使」的公文，乌列尔狂热的蓝眸剧烈动摇：「天界既然已将我视作弃子……那本审判官便彻底留在这深渊里，用肉体践行新的试炼吧！」'],
    5: ['乌列尔捧着热汤与柔软睡袍，原本紧绷狂热的眼神浮现出一丝罕见的迷茫与温柔：「明明是深渊的魔王，却不用酷刑而是赐予我热汤……您比天界那些冷酷的审判长仁慈太多了。」'],
  },
  10: {
    1: ['半神女武神阿斯托莉亚淡然一笑，璀璨金瞳扫过桌上的金币：「本座在星界英灵殿守着诸神遗宝过了一千年，凡间的黄金于我不过是发光的沙砾罢了。」'],
    2: ['看着水晶球中昔日高傲强者婉转承欢的影像，阿斯托莉亚非但没有移开目光，反而饶有兴致地托起香腮，F罩杯的雪白胸乳微微起伏：「能将心高气傲的强者调教得如此痴迷食髓……本座倒有些期待你的手段了。」'],
    3: ['当你将霸道绝伦的魔王威压注入她折断的星界神枪时，阿斯托莉亚闷哼一声，暗金长发滑落肩头：「唔……连残存的半神法则都被你的魔力强行覆写了吗……不愧是击败本座的男人。」'],
    4: ['看到星界英灵殿中那些随她守望千年的古老英灵残魂得以安息的报告，阿斯托莉亚长长舒了一口气，眼神彻底柔和下来：「千年的守殿职责既已圆满，阿斯托莉亚余下的漫长岁月，便交由你来支配了。」'],
    5: ['阿斯托莉亚端起热汤优雅饮下，披上丝绸睡袍后冲你露出雍容而迷人的微笑：「一千年没尝过有人亲手端来的热汤了……今晚就来本座房里吧，不必让女武神等太久。」'],
  },
};

const UNIQUE_INTERROGATE_SCENES = {
  17: {
    1: [
      '玛奥怔怔地看着滚落到赤足边的金币，想起村里破败的农舍与常年紧巴巴的生计，手指不由自主地蜷缩起来。',
      '「这、这么多金币……足够村里买上好几年的麦种，姐姐也不用再替人缝补到半夜了……您真的愿意把它们分给我吗？」',
    ],
    2: [
      '看着水晶球里投射出的靡丽画面，从未见过这等阵仗的农家少女瞬间从耳根红到了脖颈，慌忙用双手捂住脸颊。',
      '「呜哇……那、那种羞死人的事情怎么可以录下来呀……！快关掉，求求您别再让玛奥看了……！」',
    ],
    3: [
      '当你用深渊魔力将她贴身佩戴的乡间祈福木符染成暗紫色时，玛奥惊呼一声，眼角泛起无助的泪花。',
      '「连、连和姐姐一起在村口祠堂求来的平安符都变成魔族的颜色了……神明大人是不是已经听不见玛奥的祈祷了呀……」',
    ],
    4: [
      '当看到密函上清晰画着故乡边境村落的地图与姐姐莉莉的名字时，玛奥的脸色瞬间惨白如纸，扑通一声跪倒在铁栏前。',
      '「不要伤害村子里的大家，更不要动莉莉姐姐……！玛奥会听话的，不管魔王大人要玛奥做什么都可以……！」',
    ],
    5: [
      '玛奥小心翼翼地捧起那碗热气腾腾的奶油浓汤，暖意顺着冻僵的指尖传遍全身，眼眶一下子红了。',
      '「好暖和……明明您是大家都害怕的魔王，为什么会给玛奥喝这么好喝的汤……呜，胃里热乎乎的，连逃跑的力气都没了……」',
    ],
  },
  20: {
    1: [
      '金红桃睨了一眼桌上的金币，嘴角原本挂着贵族与亲卫队长的不屑冷笑，却在听见你许诺不动她北门旧部抚恤金时神色微僵。',
      '「哼，区区钱财……既然是为了安顿北方要塞那些残兵，这笔钱我替他们接下了。」',
    ],
    2: [
      '水晶球里淫靡的喘息声在审讯室里回荡，一向以成熟妖艳自居的金红桃呼吸逐渐变得粗重，丰满的胸口剧烈起伏。',
      '「呵呵……比狂王那个只懂粗暴发泄的家伙，您的手段倒是细腻得让人害怕呢……别用那种看透一切的眼神盯着我看……！」',
    ],
    4: [
      '听到你提起北方要塞溃散的部下与狂王对她的弃之不顾，金红桃眼底最后一丝对旧主的执念彻底动摇了。',
      '「够了……别再提那个薄情的男人了！只要您兑现承诺善待我的旧部，金红桃这条命……从今往后为您所用便是。」',
    ],
    5: [
      '金红桃拢了拢你赐下的柔软丝绸睡袍，捧着热汤轻抿了一口，金发下的蓝色眼眸复杂地注视着你。',
      '「在狂王身边，战败者只会沦为弃子……可您却给阶下囚端来热汤。您是打算把连狂王都没能真正捂热的心，也一并夺走吗？」',
    ],
  },
  21: {
    1: [
      '银黑桃冷冷地扫过桌上的钱袋，抱起双臂偏过头：「暗部不需要多作解释的赏金……不过既然你执意放在这里，我不会跟军费过不去。」',
    ],
    2: [
      '看着水晶球里连钢铁意志都融化在快感中的画面，向来冷静寡言的银黑桃耳根罕见地泛起一抹潮红，指节攥得发白。',
      '「不知廉耻的魔界妖术……！不、不要把镜头放大了，快收起来……我的呼吸才没有乱！」',
    ],
    4: [
      '当你将其他圣灵骑士要塞的战况与旧部名册推到她面前时，银黑桃一直挺直的脊背终于缓缓弯了下来。',
      '「……连南方要塞的暗桩都被你摸清了吗。我明白了，只要不动她们，我认输。」',
    ],
    5: [
      '银黑桃警惕地嗅了嗅热汤确认没有下毒，才小口喝了下去，紧绷的冰冷眉眼在热气中柔和了几分。',
      '「……没有掺媚药。你这魔王行事倒是比传闻中坦荡……谢了。」',
    ],
  },
  22: {
    1: [
      '黑方片的眼睛在看到那袋金灿灿的金币时瞬间亮了一下，随即又满脸通红地大声嚷嚷起来：',
      '「哈？！三千金币就想收买圣灵骑士团的东门大将？！……等、等等，先别拿走！有了这笔钱就能给大剑换魔银握柄还能买甜面包了……我、我收下总行了吧！」',
    ],
    2: [
      '水晶球里的画面刚一播放，黑方片就像被踩了尾巴的猫一样跳了起来，整张脸红得快要冒烟。',
      '「哇啊啊啊你给本小姐看什么下流东西啊！那、那种奇怪的声音是怎么发出来的……不许看我的脸，我才没有觉得身体发热呢！」',
    ],
    4: [
      '看到东方要塞被俘士兵与孤儿院的名单，一向嘴硬要强的黑方片顿时蔫了下来，咬着嘴唇低下了头。',
      '「啧……拿部下威胁人算什么好汉……好啦好啦！我乖乖听你的话就是了，绝对不准为难他们哦！」',
    ],
    5: [
      '闻到奶油浓汤的香味，黑方片的肚子不争气地「咕噜」叫了一声，她羞得满脸通红，端起碗三两口就喝了个精光。',
      '「呜……居然这么好喝……喂，魔王，看在一碗热汤的份上，今天本小姐就不跟你吵架了！」',
    ],
  },
  23: {
    1: [
      '白梅花轻轻推了推鼻梁上的眼镜，看着桌上的金币低声叹息：「修道院与观星塔的藏书确实需要经费修缮……这笔金币，白梅花暂且记在您的恩情账上了。」',
    ],
    2: [
      '镜片上映出水晶球里交缠沉沦的影像，素来知性端庄的白梅花呼吸一滞，扶着眼镜的手指微微发抖。',
      '「这、这完全违背了生理学与神学常理……为什么被那样对待，脸上却会露出如此幸福的表情……呜，镜片起雾了……」',
    ],
    3: [
      '当你将她随身的修道院星盘与教典注入深渊魔力时，白梅花颤声诵念的祈祷词卡在了喉咙里。',
      '「星辰的轨迹……竟然在顺从您的魔力偏转……难道从我踏入西门的那一刻起，神明就已经将我推向您的怀抱了吗……」',
    ],
    4: [
      '看着西门修道院与昔日同僚的讯息，白梅花闭上双眼，长长的睫毛轻轻颤动：「既然星象已定，为了不连累无辜之人，白梅花愿意顺从您的安排。」',
    ],
    5: [
      '白梅花双手捧着温热的瓷碗，镜片后的眼眸里漾起一抹温柔的波澜：「在冰冷的牢房里还能喝到这样用心的热汤……魔王大人，您比教廷书卷里记载的要温柔太多了。」',
    ],
  },
  24: {
    1: [
      '莉莉看着那袋足以让她们姐妹在村里安稳度日的金币，紧握旧剑的手指渐渐松了开来。',
      '「只要有这些金币，我和玛奥就再也不用受冻挨饿了……这、这是您赏给我们的安家费吗？」',
    ],
    2: [
      '水晶球里映出少女在魔王怀中娇啼沉沦的画面，保守害羞的莉莉瞬间羞红了脸，双腿不自觉地紧紧并拢。',
      '「别、别放了……！如果我和玛奥以后也要在您身下变成那样……光是想一想，脑子都要坏掉了……」',
    ],
    3: [
      '当你将她为寻找妹妹而一路虔诚祈祷的护身符浸染上深渊气息时，莉莉脸色苍白地跌坐在地。',
      '「原来把我和玛奥都引向这座魔王城的，竟然不是神明的指引吗……呜，如果顺从魔王大人就能陪在玛奥身边，就算背弃信仰也无所谓了……」',
    ],
    4: [
      '一听到妹妹玛奥的名字与故乡的安危，这位为了寻妹孤身闯入魔窟的姐姐瞬间放弃了所有抵抗，含泪跪伏在地。',
      '「求求您不要欺负玛奥……！我是姐姐，任何责罚和调教都冲我来吧，只要能让莉莉留在玛奥身边，我什么都听您的！」',
    ],
    5: [
      '莉莉捧着热汤小口喝着，感受到久违的暖意，紧绷的肩膀终于垮了下来：「谢谢您，魔王大人……原来玛奥一直待在这么温暖的地方吗……姐姐好像有点明白她为什么不想逃走了。」',
    ],
  },
  31: {
    1: [
      '琼看着桌上的金币，翠绿的眼眸轻轻垂下：「精灵之森不通行人类的货币……但若您愿将这笔物资折算为放过森林古树的宽赦，琼愿意领受。」',
    ],
    2: [
      '水晶球中赤裸交合的画面让长居秘境古树的精灵圣女羞得双耳通红，细长的尖耳不受控制地轻轻乱颤。',
      '「主、主神在上……世间竟有如此靡丽放纵的交合之术……请别再放了，琼的身体……好奇怪……」',
    ],
    3: [
      '当你将精灵古树的圣叶冠冕染上暗紫色的魔界印记时，琼拼命呼唤自然精灵的祷词彻底石沉大海。',
      '「怎么会……连古树的低语都听不见了……在这座魔王城里，难道唯有魔王大人的气息才是唯一的神谕吗……」',
    ],
    4: [
      '看到精灵领域的长老与同胞名册，本就作为贡品献身的琼毫不犹豫地向你深深俯首。',
      '「琼既然已被长老院献作贡品，便绝不会反悔连累族人……请魔王大人息怒，琼的身心皆任凭您发落。」',
    ],
    5: [
      '琼捧着温热的浓汤，尖尖的精灵耳尖微微泛红：「原以为落入魔界只会遭受残酷的折磨……谢谢您的仁慈，魔王大人，这碗汤的味道很温柔。」',
    ],
  },
  32: {
    1: [
      '看到那一袋成色极佳，闪闪发光的纯金金币，拥有古龙血脉的普林希斯瞳孔瞬间放大，龙尾在身后兴奋地晃了两下，又强装镇定地干咳一声：',
      '「咕……！居然拿成色这么纯的赤金金币在龙族眼前晃……本小姐才没有流口水！只、只是勉为其难替你收进本小姐的小金库里保管而已！」',
    ],
    2: [
      '看着水晶球里连高傲勇者都彻底雌伏的画面，普林希斯整张脸涨得通红，头顶的龙角都开始发烫。',
      '「哼、哼！本小姐可是高贵的古龙皇女，才、才不会发出那种丢脸的叫声呢……喂，不许笑！快把水晶球关掉啦！」',
    ],
    4: [
      '当你提起龙之山脉的长老与幼龙栖息地时，普林希斯一下子收起了张牙舞爪的架势，咬着嘴唇低下头。',
      '「不许动龙之山脉的大家！本小姐既然作为贡品来了这里，就不会当逃兵……我听你的话还不行嘛！」',
    ],
    5: [
      '普林希斯捧着热汤喝了一大口，舒服得眯起黑眸，身后的龙尾轻轻拍了拍地面：「唔～手艺还凑合嘛！看在你这么懂事孝敬本小姐的份上，本小姐今天就乖乖听你一次！」',
    ],
  },
  33: {
    1: [
      '嘉德居高临下地瞥了一眼桌上的金币，冷哼一声：「呵，区区凡间黄白之物，也想买动天界下任主神？……不过，既然是你这下界物种进献给本宫的贡金，本宫便勉强收下了。」',
    ],
    2: [
      '水晶球中淫靡绝顶的光景映入眼帘，素来圣洁高傲的大天使瞬间羞愤得双颊绯红，背后的羽翼一阵剧烈颤抖。',
      '「放、放肆！竟敢拿这种污秽不堪的画面污本宫的眼……！可恶，为什么这水晶球里的魔力波动会让本宫的呼吸也跟着乱了……快撤下去！」',
    ],
    3: [
      '当你亲手将她胸前的天界圣徽浸入深渊魔力，化作漆黑的堕天纹章时，嘉德紧咬红唇，等待中的天界神罚却始终没有降临。',
      '「呵……呵呵……这就是把本宫当作弃子献出来的天界评议会吗……连圣光都背弃了本宫，你这魔王满意了吧……」',
    ],
    4: [
      '看到天界十字军残部与下层小天使的动向报告，嘉德冷艳的眉宇间掠过一丝痛色，缓缓收敛了周身的圣光。',
      '「冲着本宫来便是，不必拿那些小家伙立威……本宫既已入你魔殿，自然不会赖账。」',
    ],
    5: [
      '嘉德怔怔地看着推到面前的热汤与丝绸睡袍，高傲昂起的下巴微微放低，端起瓷碗轻抿了一口。',
      '「……算你还有几分眼力，知道本宫畏寒。哼，别以为一碗热汤就能让本宫向你摇尾乞怜……不过，味道倒还不坏。」',
    ],
  },
  34: {
    1: [
      '葵希罗低头看了一眼钱袋，安静地把它收进怀里：「……给我的吗？以前当影武者的时候，没有领过饷银。谢谢。」',
    ],
    2: [
      '水晶球的光芒映在葵希罗红色的瞳孔里，她一动不动地看完了整段影像，素净的脸颊浮起一层浅浅的红晕。',
      '「……里面的人，看起来很舒服。如果这是您希望我学会的侍奉方式……我会照着做的。」',
    ],
    4: [
      '当你提起狂王昔日的旧城与她作为替身的过去时，葵希罗轻轻摇了摇头，蓝发垂在肩头。',
      '「我本来就没有故乡，也没有亲人……现在被您抓住了，您就是我的新主人。不用威胁我，我不会逃的。」',
    ],
    5: [
      '葵希罗双手捧着温热的瓷碗，安静地把热汤一口口喝完，空洞的红瞳里多了一丝活人的温度。',
      '「……很暖和。以前只有替他挡剑受伤的时候，才能喝到热的药汤……您没有让我挡剑，也给我喝，好奇怪。」',
    ],
  },
  35: {
    1: [
      '菲娅眨巴着大眼睛看着桌上亮闪闪的金币，怯生生地伸出小手指戳了戳：',
      '「呜……菲娅以前在王宫里也没见过这种暗金色的魔界硬币……给菲娅的话，可不可以向厨房换软乎乎的草莓蛋糕吃的说……？」',
    ],
    2: [
      '水晶球刚亮起来没几秒，年幼的公主就吓得小脸通红，慌忙用两只小手捂住眼睛，却又忍不住从指缝里偷偷瞄。',
      '「呜哇哇……！那、那个姐姐为什么没穿衣服还叫得那么奇怪呀……！魔王大人是大色狼，菲娅还小，不可以看这种东西的说……！」',
    ],
    4: [
      '一看到密函上王都皇宫的徽记，菲娅顿时吓得眼泪汪汪，小手死死拽住你的衣角摇晃起来。',
      '「呜呜……不要派魔物去吓父王和母后……！菲娅会乖乖呆在魔王城里听话的，绝对不哭不闹了，求求魔王大人了的说……」',
    ],
    5: [
      '闻到甜甜的热奶油浓汤香气，刚从睡梦中被掳来一直担惊受怕的小公主眼睛一下子亮了起来，小口小口地吹着热气喝光了。',
      '「呼～好甜好好喝哦……原来魔王大人不是要把菲娅吃掉的大怪兽呀……肚子里暖洋洋的，菲娅都有点想睡觉了的说……」',
    ],
  },
};

/**
 * 判断角色是否可进行牢房审讯：非魔王、非自己人（37 露露姆 / 魔王后代，除非被铁石心肠贬为奴隶）、
 * 处于城内待机（state === 0）、且尚未陷落。
 *
 * 【2026-10-29 口径变更】17 玛奥 / 24 莉莉 的拦截**已撤销**：v0.6.8 云端补丁
 * 把那条硬编码当「幻觉限制」删掉，操作者在交接列目里选 **A（采纳）** ——
 * 两人被俘且未陷落时允许正常审讯、走各自专属台词。先前 2026-10-28「拍板 2B」
 * 只用于**自己人**（露露姆/魔王后代），当初把 17/24 一并圈进去是一刀切的误伤。
 * （2026-10-29 的 maou_cid0 补丁又把这句旧注释带了回来，此处按拍板改回。）
 * @param {number} cid 角色 ID
 * @returns {boolean}
 */
function can_interrogate(cid) {
  if (cid <= 0) return false;
  // 若是魔王后代但已被铁石心肠贬为阶下囚（cflag:cid:9355 === 1），允许进审讯室
  const demoted_child =
    (era.get(`ex_talent:${cid}:2`) || 0) !== 0 &&
    (era.get(`cflag:${cid}:9355`) || 0) === 1;
  if (is_inner_circle(cid) && !demoted_child) return false;
  if (is_summoned_monster(cid)) return false; // 召唤魔物从者并非地牢战俘，不进审讯室
  const state = era.get(`cflag:${cid}:1`) || 0;
  if (state !== 0) return false;
  const love = (era.get(`talent:${cid}:85`) || 0) !== 0;
  const lust = (era.get(`talent:${cid}:76`) || 0) !== 0;
  return !love && !lust;
}

/**
 * 获取当前自然日序号（恒 >= 1，避免 day_count === 0 时与未记录 0 混淆）。
 * @returns {number}
 */
function get_today_num() {
  return (era_flag.day_count || 0) + 1;
}

/**
 * 检查当前角色审讯是否处于 5 天冷却中。
 * @param {number} cid 角色 ID
 * @returns {{on_cd: boolean, days_left: number}}
 */
function check_cooldown(cid) {
  const last_day = era.get(`cflag:${cid}:${SLOT_LAST_DAY}`) || 0;
  const current_day = get_today_num();
  if (last_day <= 0 || last_day > current_day) return { on_cd: false, days_left: 0 };
  const cd_days = COOLDOWN_DAYS;
  const passed = current_day - last_day;
  if (passed < cd_days) {
    return { on_cd: true, days_left: cd_days - passed };
  }
  return { on_cd: false, days_left: 0 };
}

/**
 * 获取魔王施展攻心需要消耗的气力（当前最大气力的 20%，至少 150 点）。
 * @returns {number}
 */
function get_mp_cost() {
  const max_mp = era.get('maxbase:0:1') || 1000;
  const has_coercion = (era.get('talent:0:93') || 0) !== 0;
  const mult = has_coercion ? 0.17 : 0.2;
  return Math.max(120, Math.floor(max_mp * mult));
}

/**
 * 按俘虏当前顺从等级（ABL:10）计算宝珠与好感产出缩放倍率，对齐原版 ablup.js 各阶段升级所需点数。
 * Lv0 -> 0.20, Lv1 -> 0.35, Lv2 -> 0.55, Lv3 -> 0.80, Lv4+ -> 1.00
 * @param {number} cid
 * @returns {number}
 */
function get_stage_scale(cid) {
  const ob = Math.min(4, Math.max(0, era.get(`abl:${cid}:10`) || 0));
  return [0.2, 0.35, 0.55, 0.8, 1.0][ob];
}

/**
 * 检索城内目前最高观赏价值的录像信息及平滑倍率。
 * @returns {{has_video: boolean, best_title: string, best_value: number, val_mult: number}}
 */
function get_best_castle_video() {
  const has_ball = (era.get('item:6') || 0) > 0;
  if (!has_ball) {
    return { has_video: false, best_title: '', best_value: 0, val_mult: 1 };
  }

  let best_val = 0;
  let best_tit = '';

  const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
  for (const cid of added) {
    const val = chara(cid).stronghold.录像价值 || 0;
    const tit = chara(cid).stronghold.录像标题 || '';
    if (val > best_val) {
      best_val = val;
      best_tit = tit;
    }
  }

  const stock = era_exflag.crystal_ball_stock || 0;
  if (best_val <= 0 && stock > 0) {
    best_val = 2000 + stock * 500;
    best_tit = '魔王城的秘藏调教实录';
  }

  const archive0 = era.get('videoarchive:0') || '';
  if (best_val <= 0 && archive0 !== '') {
    best_val = 3000;
    best_tit = archive0;
  }

  const val_mult =
    best_val > 0
      ? Number(Math.min(2.5, 1.0 + best_val / 3000).toFixed(2))
      : 1;

  return {
    has_video: best_val > 0,
    best_title: best_tit || '前辈勇者的沉沦绝顶特写',
    best_value: best_val,
    val_mult,
  };
}

/**
 * 简易判定两名角色是否属于同门/同出身阶层。
 */
function is_same_origin_group(cid_a, cid_b) {
  return is_same_origin_faction(cid_a, cid_b);
}

/**
 * 在角色详情页渲染 [21] 牢房审讯·攻心（耗半日）按钮。
 * @param {number} num 快捷键编号（默认 21）
 * @param {number} cid 角色 ID
 */
function show_button_interrogate(num, cid) {
  if (!can_interrogate(cid)) return;
  const { on_cd, days_left } = check_cooldown(cid);
  const mp_cost = get_mp_cost();
  era.printButton(
    on_cd ? `牢房审讯（冷却中：剩 ${days_left} 天）` : '牢房审讯/攻心（耗半日）',
    num,
    {
      title: on_cd
        ? `该俘虏尚处于上次攻心后的防线重筑与反思期（每 5 天限 1 次，还需等待 ${days_left} 天）。`
        : `【消耗半日（费时）】每次消耗魔王 20% 最大气力（当前需 ${mp_cost} 气力）与俘虏 50% 体力（5 天限 1 次）；针对未陷落俘虏的出身、负债、信仰或羁绊软肋进行心理破防。`,
    },
  );
}

/**
 * 分析目标俘虏的四大心理软肋（含 11 位专属角色的人设专属弱点映射）。
 * @param {number} cid 角色 ID
 */
function analyze_weaknesses(cid) {
  const job = era.get(`talent:${cid}:315`) || 0;
  const reason = era.get(`talent:${cid}:316`) || 0;
  const race = era.get(`talent:${cid}:314`) || 0;
  const debt = era.get(`cflag:${cid}:582`) || 0;
  const faith = era.get(`cflag:${cid}:152`) || 0;
  const rebel = era.get(`mark:${cid}:3`) || 0;
  const married =
    (era.get(`talent:${cid}:157`) || 0) !== 0 ||
    (era.get(`cflag:${cid}:601`) || 0) !== 0;

  const is_proud_personality = [15, 161, 163, 164, 172, 174, 175, 177, 380, 381].some(
    (t) => (era.get(`talent:${cid}:${t}`) || 0) !== 0,
  );

  const weak_money =
    [17, 22, 24, 32].includes(cid) ||
    debt < 0 ||
    [5, 6, 7, 9, 15, 20, 32, 34, 41, 47, 48, 52].includes(job) ||
    [2, 21, 29, 32, 41, 45, 49, 52].includes(reason);

  const has_faith_trait =
    [23, 31, 33].includes(cid) ||
    faith > 0 ||
    [2, 11, 12, 28, 29, 31, 42, 45, 50, 51, 55, 101, 103].includes(job) ||
    [3, 10, 16, 17, 25, 37, 43, 54].includes(reason) ||
    (era.get(`talent:${cid}:202`) || 0) !== 0 ||
    (era.get(`talent:${cid}:206`) || 0) !== 0 ||
    (era.get(`talent:${cid}:214`) || 0) !== 0 ||
    (era.get(`talent:${cid}:176`) || 0) !== 0 ||
    (era.get(`talent:${cid}:377`) || 0) !== 0 ||
    race === 6;

  const weak_faith = has_faith_trait;

  const weak_pride =
    [20, 21, 22, 23, 32, 33, 34, 35].includes(cid) ||
    [
      1, 8, 13, 19, 22, 23, 25, 30, 37, 44, 46, 49, 53, 56, 59, 98, 101, 102,
      104, 106,
    ].includes(job) ||
    [4, 9, 15, 28, 30, 31, 44, 48, 50, 55].includes(reason) ||
    is_proud_personality;

  const weak_bond =
    [17, 20, 21, 22, 23, 24, 31, 32, 33, 35].includes(cid) ||
    married ||
    rebel > 0 ||
    [3, 4, 16, 18, 21, 24, 28, 33, 34, 36, 39, 107].includes(job) ||
    (era.get(`talent:${cid}:178`) || 0) !== 0 ||
    (era.get(`talent:${cid}:382`) || 0) !== 0 ||
    [6, 7, 8, 13, 21, 24, 26, 33, 38, 45, 58, 59, 103].includes(reason);

  return {
    weak_money,
    weak_faith,
    weak_pride,
    weak_bond,
    debt,
    faith,
    rebel,
    has_faith_trait,
  };
}

/**
 * 牢房审讯与心理攻防交互主界面。
 * 返回 1 表示已执行审讯并消耗半日（调用方据此触发 STATE.TURNEND）；返回 0 表示未执行返回。
 * @param {number} cid 角色 ID
 * @returns {Promise<number>} 0 / 1
 */
async function chara_interrogate(cid) {
  if (!can_interrogate(cid)) return 0;

  const name = chara_callname(cid);
  const excl = get_exclusive_profile(cid);
  const prev_job =
    (excl && excl.title) ||
    get_look_info(cid, '成为勇者前的生活') ||
    '冒险者';
  const reason =
    (excl && excl.reason_text) ||
    get_look_info(cid, '成为勇者的契机') ||
    '讨伐魔王';
  const personality = get_look_info(cid, '性格') || '普通';
  const self_pronoun = self_call(cid) || '我';
  const boss_stage = era.get(`cflag:${cid}:9387`) || 0;
  const unique_scene = UNIQUE_INTERROGATE_SCENES[cid] || CAMPAIGN_BOSS_INTERROGATE_SCENES[boss_stage] || null;

  for (;;) {
    await change_screen();
    const { on_cd, days_left } = check_cooldown(cid);
    const w = analyze_weaknesses(cid);
    const master_mp = chara(0).dungeon.气力;
    const mp_cost = get_mp_cost();
    const cur_hp = era.get(`base:${cid}:0`) || 0;
    const max_hp = era.get(`maxbase:${cid}:0`) || 1500;
    const hp_cost = Math.max(300, Math.floor(max_hp * 0.5));
    const { has_video, best_title, best_value, val_mult } =
      get_best_castle_video();

    const abl_obey = era.get(`abl:${cid}:10`) || 0;
    const mark_sub = era.get(`mark:${cid}:2`) || 0;
    const mark_reb = era.get(`mark:${cid}:3`) || 0;
    const has_weakness = (era.get(`talent:${cid}:37`) || 0) !== 0;
    const has_evil_eye =
      require('#/chara/maou-sovereign-talent').has_maou_talent('1A');
    const has_coercion = (era.get('talent:0:93') || 0) !== 0;
    const uriel_t2 =
      require('#/system/expedition-boss-perks').has_expedition_perk(9, true) &&
      (w.weak_faith || w.weak_pride);
    const scale =
      get_stage_scale(cid) *
      (has_evil_eye ? 1.35 : 1) *
      (has_coercion ? 1.15 : 1) *
      (uriel_t2 ? 2.0 : 1);

    era.print('□ 牢房攻心与审讯密室 【正式执行将消耗 1 个半日时段】');
    era.print(
      ` 审讯目标：${name}（原身份：【${prev_job}】 | 参战契机：【${reason}】 | 性格：【${personality}】）`,
    );
    era.print(
      ` 当前状态：体力 ${cur_hp}/${max_hp}（审讯需消耗 ${hp_cost} 体力） | 顺从 LV.${abl_obey} | 屈服刻印 LV.${mark_sub} | 反抗刻印 LV.${mark_reb} | 信仰：${w.faith} | 把柄：${has_weakness ? '【已掌握】' : '未掌握'}`,
    );
    const intel_count = era.get('cflag:0:9425') || 0;
    era.print(
      ` 魔王当前气力：${master_mp}（需消耗 20% 最大气力：${mp_cost} 点，耗半日，${has_evil_eye ? 3 : 5} 天限 1 次）　持有金币：${era_flag.money} G　敌情弱点密函：${intel_count} 份`,
    );
    era.print([
      {
        content: ` ★ 审讯攻心宝珠倍率：顺从LV.${abl_obey}阶段(×${get_stage_scale(cid).toFixed(2)})${has_evil_eye ? ` × 魔眼威压(+35%${(era.get(`cflag:0:${SLOT_LAST_DAY}`) || 0) !== get_today_num() ? '/今日首审0动可用' : '/今日0动已用'})` : ''}${has_coercion ? ' × 威压感(+15%)' : ''} ➔ 综合 ×${scale.toFixed(2)}${has_video ? ` | 最高录像品质加成 ×${val_mult.toFixed(2)}` : ''}`,
        color: '#ffd787',
      },
    ]);
    era.drawLine();

    era.print([{ content: ' 【审讯官的弱点情报诊断】', color: '#88ff88' }]);
    if (w.weak_money) {
      era.print(
        ` 　★ [财帛/生计软肋]：身为【${prev_job}】${w.debt < 0 ? `（背负债务 ${0 - w.debt} G）` : ''} —— 极易被【[1] 黄金与契约利诱】触动心防！`,
      );
    }
    if (w.weak_pride) {
      era.print(
        ` 　★ [高门/矜持软肋]：身为【${prev_job}】（${personality}）自视甚高 —— 极易被【[2] 播放前辈沉沦的水晶球录像】击碎自尊！`,
      );
    }
    if (w.weak_faith) {
      era.print(
        ` 　★ [虔诚/圣职软肋]：身怀信仰或神圣背景（当前信仰：${w.faith}） —— 极易被【[3] 亵渎信仰与圣印侵染】动摇精神支柱！`,
      );
    }
    if (w.weak_bond) {
      era.print(
        ` 　★ [羁绊/逆鳞软肋]：因【${reason}】而战（反抗刻印 LV.${w.rebel}） —— 极易被【[4] 拿捏故乡亲友与旧部安危】彻底瓦解反抗！`,
      );
    }
    if (!w.weak_money && !w.weak_pride && !w.weak_faith && !w.weak_bond) {
      era.print(
        ' 　/ 该俘虏履历平平，建议使用【[5] 魔王亲赐热汤与新衣（怀柔）】或【[6] 选派已陷落前辈劝降】稳步攻心。',
      );
    }
    era.drawLine();

    const hp_ok = cur_hp > hp_cost;
    const can_act = !on_cd && master_mp >= mp_cost && hp_ok;
    const can_act_gentle = !on_cd && master_mp >= mp_cost;
    if (on_cd) {
      era.print([
        {
          content: ` ※ 该俘虏尚在审讯冷却期中（还需等待 ${days_left} 天方可再次审讯）。`,
          color: '#ffaa44',
        },
      ]);
    } else if (master_mp < mp_cost) {
      era.print([
        {
          content: ` ※ 魔王当前气力不足（需要 ${mp_cost} 点气力，当前仅 ${master_mp} 点）。`,
          color: '#ff6464',
        },
      ]);
    } else if (!hp_ok) {
      era.print([
        {
          content: ` ※ 该俘虏当前体力过低（当前 ${cur_hp}，严酷审讯至少需要 ${hp_cost + 1} 体力；仅可执行 [5] 怀柔赐汤）。`,
          color: '#ffaa44',
        },
      ]);
    }

    era.printButton(
      `黄金与契约利诱（耗半日 / 花费 3,000 G）${w.weak_money ? ' 【★弱点直击】' : ''}`,
      1,
      {
        disabled: !can_act || era_flag.money < 3000,
        title:
          '消耗半日与 3,000 G 展现魔界财力与契约；命中弱点时清偿债务、赋予【把柄】、顺从<Lv2时+1，并按当前顺从阶梯获得恭顺宝珠与好感。',
      },
    );
    era.printButton(
      has_video
        ? `播放水晶球录像羞辱（耗半日 / 《${best_title}》 ${val_mult}倍冲击）${w.weak_pride ? ' 【★弱点直击】' : ''}`
        : '播放水晶球录像羞辱（需持有【水晶球】且城内已录制过调教录像）',
      2,
      {
        disabled: !can_act || !has_video,
        title: has_video
          ? `消耗半日并向其播放《${best_title}》；命中弱点时屈服刻印+1（最高Lv2）、剥除【抵抗诱惑】或赋予【接受快感】；非弱点但录像价值 ≥ 3000 G 时亦可削减反抗刻印。`
          : '必须先在商店购买【水晶球】，并在调教中使用【水晶球摄像】录制至少一部含有观赏价值的录像后方可执行。',
      },
    );
    if (w.has_faith_trait) {
      era.printButton(
        '亵渎信仰与圣印侵染（耗半日） 【★弱点直击：信仰崩溃】',
        3,
        {
          disabled: !can_act,
          title:
            '消耗半日并当面用魔界气息侵染其贴身圣印与教典；大幅削减信仰值与善恶值，信仰跌破 30 时觉醒【容易陷落】。',
        },
      );
    }
    era.printButton(
      intel_count > 0
        ? `拿捏故乡亲友与同伴下落（耗半日 / 消耗 1 份敌情弱点密函[持有：${intel_count}]）${w.weak_bond ? ' 【★弱点直击】' : ''}`
        : `拿捏故乡亲友与同伴下落（耗半日 / 暂无敌情密函，需当场花 2,500 G 命暗部急调情报）${w.weak_bond ? ' 【★弱点直击】' : ''}`,
      4,
      {
        disabled: !can_act || (intel_count < 1 && era_flag.money < 2500),
        title:
          intel_count > 0
            ? '消耗半日与 1 份【敌情弱点密函】（可从[500]宝库收缴战俘行囊、[114]打工截获或暗部搜集获取），出示其故乡亲友与旧部下落密函；命中弱点时反抗刻印-1、赋予【把柄】、顺从<Lv2时+1。'
            : '当前未持有【敌情弱点密函】；可当场拨付 2,500 G 差旅费命暗部斥候紧急搜集其故乡亲友与旧部下落密函并执行审讯（亦可在[500]宝库收缴战俘行囊或[114]打工免费获取密函）。',
      },
    );
    if (intel_count < 1) {
      era.printButton(
        '拨付 2,500 G 命魔城暗部先行搜集 1 份【敌情弱点密函】入库（不占半日时段）',
        40,
        {
          disabled: era_flag.money < 2500,
          title: '不消耗半日时段；花费 2,500 G 派魔城暗鸦斥候搜集整理 1 份【敌情弱点密函】存入宝库，供审讯[4]或战前识破敌方弱点使用。',
        },
      );
    }
    era.printButton(
      '魔王亲赐热汤与新衣（耗半日 / 花费 2,000 G / 怀柔融冰）',
      5,
      {
        disabled: !can_act_gentle || era_flag.money < 2000,
        title:
          '消耗半日与 2,000 G 撤去刑具并赐予热汤与丝绸睡袍；体力气力全满、增加好感度与恭顺宝珠、反抗刻印-1。',
      },
    );
    era.printButton(
      '选派恶堕前辈入牢劝降（耗半日 / 同门出身触发 1.5 倍心防瓦解）',
      6,
      {
        disabled: !can_act,
        title:
          '消耗半日并从城内已陷落（爱慕/淫乱）的待机角色中选派一人入牢现身说法；同门派系出身将触发 1.5 倍心防瓦解加成。',
      },
    );
    era.drawLine();
    era.printButton('返回角色页（不耗半日）', 99, { title: '离开审讯室返回角色情报页，不消耗半日时段。' });

    const choice = await era.input();
    if (choice === 99) return 0;
    if (choice === 40) {
      if (era_flag.money < 2500) {
        await era.printAndWait('资金不足 2,500 G，无法拨付暗部斥候搜集经费。');
        continue;
      }
      era_flag.money -= 2500;
      era_exflag.legit_money -= 2500;
      era.set('cflag:0:9425', (era.get('cflag:0:9425') || 0) + 1);
      await era.printAndWait(
        `已拨付 2,500 G 经费！魔城暗鸦斥候已将${name}故乡亲友与旧部动向整理为 1 份【敌情弱点密函】呈递案头（当前持有：${era.get('cflag:0:9425')} 份）。`,
      );
      continue;
    }
    if (choice === 5 ? !can_act_gentle : !can_act) continue;
    if (choice === 4 && intel_count < 1 && era_flag.money < 2500) continue;

    if (choice === 6) {
      const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
      const seniors = added
        .filter(
          (x) =>
            x > 0 &&
            x !== cid &&
            (era.get(`cflag:${x}:1`) || 0) === 0 &&
            ((era.get(`talent:${x}:85`) || 0) !== 0 ||
              (era.get(`talent:${x}:76`) || 0) !== 0),
        )
        .sort((a, b) => {
          const sa = is_same_origin_group(a, cid) ? 0 : 1;
          const sb = is_same_origin_group(b, cid) ? 0 : 1;
          return sa - sb;
        });

      if (seniors.length === 0) {
        await era.printAndWait(
          '当前城内尚无处于待机状态的已陷落（爱慕/淫乱）前辈可供派遣劝降。',
        );
        continue;
      }

      let picked_senior = seniors[0];
      if (seniors.length > 1) {
        await change_screen();
        era.print(`□ 选派入牢劝降【${name}】的已陷落前辈（耗半日）`);
        era.print(
          ' 提示：派遣与俘虏相同出身派系的前辈，将触发 1.5 倍同门心防瓦解加成！',
        );
        era.drawLine();
        for (const s_id of seniors) {
          const s_name = chara_callname(s_id);
          const s_job = get_origin_faction(s_id).label;
          const same = is_same_origin_group(s_id, cid);
          era.printButton(
            `派遣 ${s_name}（原身份：${s_job}）${same ? ' 【★同门出身 · 1.5倍心防瓦解】' : ''}`,
            s_id,
            {
              title: same
                ? `派遣同门前辈 ${s_name} 入牢现身说法，触发 1.5 倍动摇与屈服加成！`
                : `派遣 ${s_name} 入牢向新人传授侍奉魔王的欢愉。`,
            },
          );
        }
        era.drawLine();
        era.printButton('取消返回', 999, { title: '返回审讯主菜单。' });
        const s_sel = await era.input();
        if (s_sel === 999 || !seniors.includes(s_sel)) {
          continue;
        }
        picked_senior = s_sel;
      }

      chara(0).dungeon.气力 = master_mp - mp_cost;
      chara(cid).dungeon.体力 = Math.max(100, cur_hp - hp_cost);
      era.set(`cflag:${cid}:${SLOT_LAST_DAY}`, get_today_num());
      era.set(
        `cflag:${cid}:${SLOT_COUNT}`,
        (era.get(`cflag:${cid}:${SLOT_COUNT}`) || 0) + 1,
      );
      const { run_senior_persuade_scene } = require('#/event/daily-living-scenes');
      await run_senior_persuade_scene(picked_senior, cid);
      try {
        await require('#/system/quest-bus').quest_report('interrogate');
        await require('#/system/quest-bus').quest_state_daily();
      } catch (_) {
        log_caught_error('chara/chara-interrogate:chara_interrogate', _);
      }
      const today_n = get_today_num();
      if (has_evil_eye && (era.get(`cflag:0:${SLOT_LAST_DAY}`) || 0) !== today_n) {
        era.set(`cflag:0:${SLOT_LAST_DAY}`, today_n);
        await era.printAndWait('★ 【魔眼威压】今日首次地牢审讯不消耗半日行动！');
        return 0;
      }
      return 1;
    }

    // 扣除气力、俘虏体力（选项 1~4）并设置 5 天冷却起始自然日序号（>= 1）
    chara(0).dungeon.气力 = master_mp - mp_cost;
    if (choice !== 5) {
      chara(cid).dungeon.体力 = Math.max(100, cur_hp - hp_cost);
    }
    era.set(`cflag:${cid}:${SLOT_LAST_DAY}`, get_today_num());
    era.set(
      `cflag:${cid}:${SLOT_COUNT}`,
      (era.get(`cflag:${cid}:${SLOT_COUNT}`) || 0) + 1,
    );
    const settle_interrogate_quest = async () => {
      try {
        require('#/event/line-expedition-bosses').on_boss_interrogate(cid);
        await require('#/system/quest-bus').quest_report('interrogate');
        await require('#/system/quest-bus').quest_state_daily();
      } catch (_) {
        log_caught_error('chara/chara-interrogate:settle_interrogate_quest', _);
      }
      const today_n = get_today_num();
      if (has_evil_eye && (era.get(`cflag:0:${SLOT_LAST_DAY}`) || 0) !== today_n) {
        era.set(`cflag:0:${SLOT_LAST_DAY}`, today_n);
        await era.printAndWait('★ 【魔眼威压】今日首次地牢审讯不消耗半日行动！');
        return 0;
      }
      return 1;
    };

    era.drawLine();
    if (choice === 1) {
      era_flag.money -= 3000;
      era_exflag.legit_money -= 3000;
      await with_style('narrative', async () => {
        await era.printAndWait(
          `你将一袋沉甸甸的魔界金币随手抛在审讯桌上，金灿灿的钱币滚落到${name}面前。`,
        );
        if (unique_scene && unique_scene[1]) {
          for (const line of unique_scene[1]) {
            await era.printAndWait(line);
          }
        } else if (w.weak_money) {
          await era.printAndWait(
            `身为原【${prev_job}】、为了【${reason}】才铤而走险的${name}，视线瞬间被桌上的金币与契约死死钉住了。`,
          );
          await era.printAndWait(
            '「只要乖乖听话，这笔钱和你的债务都不是问题……您、您说的是真的吗？」',
          );
          await era.printAndWait(
            `${name}咬紧下唇，颤抖着伸手捧起那袋金币，原本紧绷的抵抗姿态在现实的筹码面前彻底瓦解了。`,
          );
        } else {
          await era.printAndWait(
            `「就算您用金钱收买，${self_pronoun}也不会……」${name}嘴上虽然还在推拒，但看着那袋沉甸甸的金币，语气明显弱了下去。`,
          );
        }
      });
      if (w.weak_money) {
        if (w.debt < 0) {
          era.set(`cflag:${cid}:582`, 0);
          era.print(` ★ 替${name}清偿了全部债务！`);
        }
        era.set(`talent:${cid}:37`, 1); // 把柄
        const j4 = Math.max(150, Math.round(1600 * scale));
        const fav = Math.max(30, Math.round(80 * scale));
        if (abl_obey < 2) {
          era.set(`abl:${cid}:10`, abl_obey + 1);
          era.print(` ★ 初阶心防突破！${name}的顺从提升至 LV.${abl_obey + 1}！`);
        }
        era.add(`juel:${cid}:4`, j4); // 恭顺之珠
        era.add(`cflag:${cid}:2`, fav);
        era.add(`cflag:${cid}:580`, 600);
        await era.printAndWait(
          ` ★ 弱点直击（消耗半日）！${name}获得了【把柄】素质，恭顺宝珠+${j4}，好感度+${fav}！`,
        );
      } else {
        const j4 = Math.max(80, Math.round(600 * scale));
        const fav = Math.max(15, Math.round(40 * scale));
        era.add(`juel:${cid}:4`, j4);
        era.add(`cflag:${cid}:2`, fav);
        era.add(`cflag:${cid}:580`, 400);
        await era.printAndWait(
          ` · ${name}收下了金币（消耗半日），恭顺宝珠+${j4}，好感度+${fav}。`,
        );
      }
      return await settle_interrogate_quest();
    }

    if (choice === 2) {
      await with_style('narrative', async () => {
        await era.printAndWait(
          `你催动魔力注入水晶球，幽邃的球体内部清晰投射出珍藏的调教实录《${best_title}》（观赏价值：${best_value} G ➔ 折算 ${val_mult} 倍冲击）。`,
        );
        if (unique_scene && unique_scene[2]) {
          for (const line of unique_scene[2]) {
            await era.printAndWait(line);
          }
        } else if (w.weak_pride) {
          await era.printAndWait(
            `出身自【${prev_job}】、一向心高气傲的${name}起初还想冷笑，却在看清水晶球中那靡丽羞耻的景象时瞬间涨红了脸。`,
          );
          await era.printAndWait(
            `「怎、怎么可能……连那位大人都变成了这副不知廉耻的样子……快关掉！别让${self_pronoun}看这个……！」`,
          );
          await era.printAndWait(
            '尽管她慌乱地别开视线，急促的喘息与微颤的双腿却出卖了她内心深处翻涌的羞耻与动摇。',
          );
        } else {
          await era.printAndWait(
            `${name}脸色发白地盯着水晶球里的影像，双手死死抓紧了裙摆，眼神中多了几分难以掩饰的畏惧与迷乱。`,
          );
        }
      });
      if (w.weak_pride) {
        const j5 = Math.max(100, Math.round(900 * scale * val_mult));
        const j6 = Math.max(120, Math.round(1100 * scale * val_mult));
        const j8 = Math.max(80, Math.round(750 * scale * val_mult));
        era.add(`juel:${cid}:5`, j5); // 欲情之珠
        era.add(`juel:${cid}:6`, j6); // 屈服之珠
        era.add(`juel:${cid}:8`, j8); // 耻情之珠
        if (mark_sub < 2) {
          era.set(`mark:${cid}:2`, mark_sub + 1);
          era.print(` ★ ${name}的屈服刻印提升至 LV.${mark_sub + 1}！`);
        }
        if ((era.get(`talent:${cid}:381`) || 0) !== 0) {
          era.set(`talent:${cid}:381`, 0);
          era.print(` ★ ${name}的【心智壁垒】在录像冲击下出现了裂痕并瓦解了！`);
        }
        if ((era.get(`talent:${cid}:69`) || 0) !== 0) {
          era.set(`talent:${cid}:69`, 0);
          era.print(` ★ ${name}失去了【抵抗诱惑】素质！`);
        } else {
          era.set(`talent:${cid}:70`, 1);
          era.print(` ★ ${name}觉醒了【接受快感】素质！`);
        }
        await era.printAndWait(
          ` ★ 弱点直击（消耗半日 / ${val_mult} 倍增幅）！欲情宝珠+${j5}，屈服宝珠+${j6}，耻情宝珠+${j8}！`,
        );
      } else {
        const j5 = Math.max(60, Math.round(450 * scale * val_mult));
        const j6 = Math.max(80, Math.round(600 * scale * val_mult));
        const j8 = Math.max(50, Math.round(350 * scale * val_mult));
        era.add(`juel:${cid}:5`, j5);
        era.add(`juel:${cid}:6`, j6);
        era.add(`juel:${cid}:8`, j8);
        if (best_value >= 3000) {
          if (mark_reb > 0) {
            era.set(`mark:${cid}:3`, mark_reb - 1);
            era.print(
              ` ★ 高价值调教实录极度震撼了${name}的心神，【反抗刻印】降低至 LV.${mark_reb - 1}！`,
            );
          } else if (mark_sub < 1) {
            era.set(`mark:${cid}:2`, 1);
            era.print(
              ` ★ 高价值调教实录瓦解了${name}的心理防线，【屈服刻印】提升至 LV.1！`,
            );
          }
        }
        await era.printAndWait(
          ` / （消耗半日 / ${val_mult} 倍加成）欲情宝珠+${j5}，屈服宝珠+${j6}，耻情宝珠+${j8}。`,
        );
      }
      return await settle_interrogate_quest();
    }

    if (choice === 3) {
      await with_style('narrative', async () => {
        await era.printAndWait(
          `你走到${name}面前，将她贴身珍藏的圣印与信物取下，当着她的面注入浓郁的魔界气息。`,
        );
        if (unique_scene && unique_scene[3]) {
          for (const line of unique_scene[3]) {
            await era.printAndWait(line);
          }
        } else if (w.weak_faith) {
          await era.printAndWait(
            `「请、请住手！那是赐予【${prev_job}】的圣物，怎能被魔族的力量玷污……！」`,
          );
          await era.printAndWait(
            `任凭${name}如何闭眼诵念祷词，圣印却在你的掌心化作暗紫色的纹章，神明没有降下任何回应。`,
          );
          await era.printAndWait(
            '「为什么……神明大人明明应该听得见的……」发现祈祷彻底落空的少女跌坐在地，眼神中的光芒寸寸碎裂。',
          );
        } else {
          await era.printAndWait(
            `看着随身信物被魔力侵染，${name}嘴唇微颤，彻底意识到在这座城里没有任何神明能够救她。`,
          );
        }
      });
      if (w.weak_faith) {
        const cult_bonus = (() => {
          try {
            return require('#/system/stronghold/maou-cult').get_interrogate_cult_bonus();
          } catch (_) {
            return { extra_faith_drop: 0, juel_mult: 1 };
          }
        })();
        const old_faith = w.faith > 0 ? w.faith : 60;
        const new_faith = Math.max(5, old_faith - (30 + cult_bonus.extra_faith_drop));
        era.set(`cflag:${cid}:152`, new_faith);
        karma(cid, -25);
        const j6 = Math.max(200, Math.round(2200 * scale * cult_bonus.juel_mult));
        const j4 = Math.max(120, Math.round(1100 * scale * cult_bonus.juel_mult));
        era.add(`juel:${cid}:6`, j6); // 屈服
        era.add(`juel:${cid}:4`, j4); // 恭顺
        if (new_faith <= 30) {
          era.set(`talent:${cid}:73`, 1); // 容易陷落
          era.print(` ★ 信仰防线濒临崩溃，${name}获得了【容易陷落】素质！`);
        }
        if (mark_sub < 2) {
          era.set(`mark:${cid}:2`, mark_sub + 1);
          era.print(` ★ ${name}的屈服刻印提升至 LV.${mark_sub + 1}！`);
        }
        await era.printAndWait(
          ` ★ 弱点直击（消耗半日）！${name}的信仰值跌落至 ${new_faith}，善恶值-25，屈服宝珠+${j6}，恭顺宝珠+${j4}！`,
        );
        if (new_faith <= 30) {
          try {
            await require('#/system/stronghold/maou-cult').report_interrogate_recantation(cid);
          } catch (_) {}
        }
      } else {
        const j6 = Math.max(100, Math.round(750 * scale));
        karma(cid, -10);
        era.add(`juel:${cid}:6`, j6);
        await era.printAndWait(` / （消耗半日）善恶值-10，屈服宝珠+${j6}。`);
      }
      return await settle_interrogate_quest();
    }

    if (choice === 4) {
      let used_saved_intel = false;
      if ((era.get('cflag:0:9425') || 0) > 0) {
        era.set('cflag:0:9425', Math.max(0, (era.get('cflag:0:9425') || 0) - 1));
        used_saved_intel = true;
      } else {
        era_flag.money -= 2500;
        era_exflag.legit_money -= 2500;
      }
      await with_style('narrative', async () => {
        await era.printAndWait(
          used_saved_intel
            ? `你取出一份魔城暗部截获整理的【敌情弱点密函】（剩余 ${era.get('cflag:0:9425') || 0} 份），将详尽记录着她故乡动向与昔日同伴下落的卷宗摊在${name}眼前，指尖轻轻敲击着桌面。`
            : `你当场拨付 2,500 G 差旅军费，命魔城暗鸦斥候呈上连夜搜集整理的【敌情弱点密函】，将详尽记录着她故乡动向与昔日同伴下落的卷宗摊在${name}眼前，指尖轻轻敲击着桌面。`,
        );
        if (unique_scene && unique_scene[4]) {
          for (const line of unique_scene[4]) {
            await era.printAndWait(line);
          }
        } else if (w.weak_bond) {
          await era.printAndWait(
            `原本因为【${reason}】而一直咬牙死撑的${name}，在看清密函上的字迹时瞳孔猛地收缩。`,
          );
          await era.printAndWait(
            `「别、别动他们……！${self_pronoun}本来就是为了保护他们才来到这里的……！」`,
          );
          await era.printAndWait(
            `在短暂而剧烈的挣扎后，她终于垂下高昂的头颅，顺从地跪伏在你的靴尖前：「只要您肯放过故乡，${self_pronoun}什么都依您……」`,
          );
        } else {
          await era.printAndWait(
            `感受到魔王军无孔不入的情报网与威压，${name}不由自主地打了个寒颤，反抗的力气消退了大半。`,
          );
        }
      });
      if (w.weak_bond) {
        if (mark_reb > 0) {
          era.set(`mark:${cid}:3`, mark_reb - 1);
          era.print(` ★ ${name}的【反抗刻印】降低至 LV.${mark_reb - 1}！`);
        }
        era.set(`talent:${cid}:37`, 1); // 把柄
        if (abl_obey < 2) {
          era.set(`abl:${cid}:10`, abl_obey + 1);
          era.print(` ★ 初阶心防突破！${name}的顺从提升至 LV.${abl_obey + 1}！`);
        }
        const j6 = Math.max(180, Math.round(1800 * scale));
        const j10 = Math.max(120, Math.round(1200 * scale));
        era.add(`juel:${cid}:6`, j6);
        era.add(`juel:${cid}:10`, j10); // 恐怖之珠
        await era.printAndWait(
          ` ★ 弱点直击（消耗半日）！${name}获得了【把柄】素质，屈服宝珠+${j6}，恐怖宝珠+${j10}！`,
        );
      } else {
        const j6 = Math.max(80, Math.round(650 * scale));
        const j10 = Math.max(80, Math.round(650 * scale));
        era.add(`juel:${cid}:6`, j6);
        era.add(`juel:${cid}:10`, j10);
        await era.printAndWait(` / （消耗半日）屈服宝珠+${j6}，恐怖宝珠+${j10}。`);
      }
      return await settle_interrogate_quest();
    }

    if (choice === 5) {
      era_flag.money -= 2000;
      era_exflag.legit_money -= 2000;
      await with_style('narrative', async () => {
        await era.printAndWait(
          `你命女仆撤去冰冷的审讯铁链，将一碗热气腾腾的奶油浓汤与一件柔软的丝绸睡袍推到${name}面前。`,
        );
        if (unique_scene && unique_scene[5]) {
          for (const line of unique_scene[5]) {
            await era.printAndWait(line);
          }
        } else {
          await era.printAndWait(
            `早就做好了受刑准备的${name}怔怔地看着你，捧着温热瓷碗的指尖微微泛红：`,
          );
          await era.printAndWait(
            `「明明是统治魔界的魔王，为什么要对身为阶下囚的${self_pronoun}这么温和……这样下去，连恨您的理由都要保不住了……」`,
          );
        }
      });
      const m_hp = era.get(`maxbase:${cid}:0`) || 1000;
      const m_mp = era.get(`maxbase:${cid}:1`) || 1000;
      chara(cid).dungeon.体力 = m_hp;
      chara(cid).dungeon.气力 = m_mp;
      const fav = Math.max(35, Math.round(100 * scale));
      const j4 = Math.max(120, Math.round(1200 * scale));
      era.add(`cflag:${cid}:2`, fav); // 好感度
      era.add(`juel:${cid}:4`, j4); // 恭顺
      if (mark_reb > 0) {
        era.set(`mark:${cid}:3`, mark_reb - 1);
        era.print(
          ` ★ 温和的对待软化了她的敌意，【反抗刻印】降低至 LV.${mark_reb - 1}！`,
        );
      }
      await era.printAndWait(
        ` ★ 怀柔生效（消耗半日）！${name}的体力与气力完全恢复，好感度+${fav}，恭顺宝珠+${j4}！`,
      );
      return await settle_interrogate_quest();
    }
  }
}

module.exports = {
  can_interrogate,
  chara_interrogate: (...args) => with_scene(SCENE.INTERROGATE, () => chara_interrogate(...args)),
  show_button_interrogate,
};
