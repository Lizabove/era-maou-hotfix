/**
 * @file 处刑系统大加厚核心模块（v0.6.3）：
 *   1. 「身份 × 陷落心理（刚强/屈服/淫乱/★恋慕求救）× 临刑刀下留人赦免」三段式演出剧场；
 *   2. `[8] 活体改造与劳役刑（不除名·耗半日）`（挤奶厂催乳改造、魔界暗街赤裸游街、活体人彘拘束匣、淫纹苗床窟改造）；
 *   3. `[102] 巡视示众台 / 解锁回收示众奴隶（耗半日）`。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { change_screen } = require('#/page/components/screen-change');
const { get_look_info } = require('#/chara/look-info');
const {
  get_exclusive_profile,
  get_origin_faction,
} = require('#/chara/chara-category');
const { n_breast_grow } = require('#/chara/chara-pregnancy');
const { archive_slot_of, she } = require('#/event/event-execution-common');
const { video_maturo2 } = require('#/system/stronghold/sell-video');
const { chara } = require('#/facade/chara');
const { chara_callname } = require('#/utils/callname-utils');
const { self_call } = require('#/kojo/kojo-text');
const { with_style } = require('#/utils/text-style');
const { log_caught_error } = require('#/utils/safe-catch');

const SLOT_SPARED_ONCE = 9340; // 一生限 1 次临刑刀下留人红利标记
const SLOT_PERM_LACTATE = 9342; // 永久母乳体质锁定（防断奶重置）
const SLOT_LIVING_DOLL = 9343; // 活体人彘/魔导拘束匣标记（永久禁出战/迎击/打工）
const SLOT_PILLORY_START_DAY = 9345; // 绑上示众台的起始天数（避开 9344 后方伴侣职责模式槽位）

function default_rand(n) {
  return Math.floor(Math.random() * n);
}

function get0(key) {
  return era.get(key) || 0;
}

/**
 * 判断地下城 1~9 层是否已建造「502 人类牧场（含榨乳设备）」。
 * @returns {boolean}
 */
function has_human_ranch_facility() {
  for (let floor = 1; floor <= 9; floor += 1) {
    if ((era.get(`flag:${floor + 349}`) || 0) === 502) {
      return true;
    }
  }
  return false;
}

/**
 * 11 位具名专属女主在【恋慕(85)】状态下被押上刑台时的专属「误以为是新玩法 ➔ 察觉杀意哭喊求救 ➔ 绝笔/获救」台词库。
 */
const UNIQUE_BELOVED_EXECUTION_LINES = {
  17: {
    trust:
      '玛奥乖巧地任由魔物卫兵扣住手腕，红发下的眼眸还带着几分羞怯的笑意：「呐，魔王大人……今天把玛奥带到这么可怕的房间里，又是想玩什么新的调教游戏呀？」',
    plea:
      '然而当封死魔力的漆黑死印烙入胸口，冰冷的刑具真正逼近咽喉时，玛奥的脸色瞬间惨白，拼命朝王座上的你伸出颤抖的手指：「骗、骗人的吧……魔王大人！玛奥一直都有乖乖听话呀，家里烤好的麦饼还在等您回去吃呢……求求您快叫他们停下，救救玛奥……！」',
    farewell:
      '「原来……魔王大人已经厌倦玛奥了呀……没关系的，只要是魔王大人的愿望，玛奥连性命都可以给您……下辈子，玛奥还要做您的新娘……」',
    rescued:
      '玛奥浑身瘫软地扑进你怀里放声大哭，滚烫的泪水浸透了你的衣襟：「呜啊啊啊……吓死玛奥了……我就知道魔王大人不会不要玛奥的！这辈子玛奥再也不离开您半步了……！」',
  },
  20: {
    trust:
      '金红桃顺从地跪坐在刑台中央，丰润的红唇勾起一抹妩媚的浅笑：「呵呵，把您的专属亲卫队长绑上刑场……魔王大人今天准备的前戏，还真是格外刺激呢♡」',
    plea:
      '直到真正的处决杀气锁定全身，金红桃脸上的从容瞬间碎裂，不可置信地仰望高台：「等一下……这股魔力不是调教术式……！为什么？我明明已经连狂王都背叛，把整颗心都献给您了……主人，别开这种残酷的玩笑，快救我出去……！」',
    farewell:
      '「呵呵……曾被狂王当成弃子，最后又死在最深爱的魔王手里……这就是我金红桃的宿命吗？能死在您的命令下，倒也不算太坏呢……再见了，我的挚爱……」',
    rescued:
      '劫后余生的金红桃失禁般地瘫倒在你怀中，死死搂住你的脖颈剧烈颤抖：「坏心眼的主人……刚才那一瞬间，我的心真的要碎掉了……往后无论您怎么折磨我，都绝不准再放开我的手了……」',
  },
  21: {
    trust:
      '银黑桃安静地任由锁链缠上四肢，白皙的耳根微微泛红：「……居然选在处刑室里进行拘束调教，你的恶趣味还真是越来越过分了。要动手就快点吧。」',
    plea:
      '当致命的刑具骤然收紧时，向来冷静的银发女忍瞳孔骤缩，第一次发出失态的悲鸣：「不、不对……这是真的处刑烙印？！为什么……我明明已经发誓只做你一个人的影与剑了……看着我啊，你不是答应过不会抛下我的吗？救我……！」',
    farewell:
      '「……原来身为忍者的我，最后的结局也是兔死狗烹吗……但唯独对你，我怎么也恨不起来……永别了，我唯一的君主……」',
    rescued:
      '被你抱下刑台的银黑桃死死咬住你的肩头，滚烫的眼泪无声滑落：「笨蛋……大笨蛋……要是敢再丢下我，就算追到冥府我也绝不原谅你……」',
  },
  22: {
    trust:
      '黑方片大咧咧地晃了晃手腕上的锁链，红着脸冲王座嚷嚷：「喂——魔王！干嘛突然拿这么凶的铁链绑我啊？事先说好，要是把我弄痛了，今晚可要赔我双份的夜宵和拥抱哦！」',
    plea:
      '话音未落，刺骨的绝命寒意穿透全身，黑方片的笑容僵在脸上，眼泪瞬间夺眶而出：「等、等等……这不是闹着玩的？！喂！我是黑方片啊！是你最听话的东门大将啊！我做错什么了我改还不行吗……魔王大人，别杀我，快来救我啊……！」',
    farewell:
      '「呜……大骗子……明明说过最喜欢我的……可是就算你这么坏，我到死也还是最喜欢你了啦……笨蛋魔王……」',
    rescued:
      '黑方片像只受惊的小兽一样死死挂在你身上嚎啕大哭：「哇啊啊啊你吓死我了！我还以为你真的不要我了……呜呜，以后让我做什么我都听，再也别吓我了……！」',
  },
  23: {
    trust:
      '白梅花顺从地扶了扶眼镜，镜片后的眼眸漾着温柔的笑意：「在处刑台上观测心跳加速的临床反应吗？真是大胆的课题呢，人家随时准备好配合魔王大人了哦♪」',
    plea:
      '当封印生命的术式点亮时，白梅花的镜片咔嚓裂开一道缝隙，理性的面具彻底崩塌：「计、计算错误……这是真正的致死处刑？！怎、怎么会……人家连灵魂和知识都全部献给你了呀！魔王大人，快中止术式……救救人家，人家还不想死……！」',
    farewell:
      '「原来……在您的棋局里，梅花已经到了退场的时刻吗……能在生命的最后一页写满您的名字，也是最幸福的结局了吧……晚安，魔王大人……」',
    rescued:
      '白梅花摘下碎裂的眼镜，浑身发软地埋在你胸前泣不成声：「呜……什么理性分析全都骗人的……在以为要失去你的那一秒，人家的脑子里只剩下害怕了……」',
  },
  24: {
    trust:
      '莉莉羞红着脸任由锁链扣紧丰满的胸脯，小声嗔怪道：「真是的，当着这么多卫兵的面把姐姐绑在这种地方……你今天又想怎么欺负姐姐呀？」',
    plea:
      '当真正的行刑号角吹响时，莉莉脸色骤变，难以置信地望向高台哭喊起来：「等、等一下！这不是平时的调教……？！魔王大人，我是莉莉呀！要是连姐姐都死在这里，玛奥该怎么办……求求您看在往日的情分上，救救我……！」',
    farewell:
      '「呜……替我照顾好玛奥……哪怕到了最后，姐姐也没办法怨恨夺走我一切的您……请您一定要幸福啊……」',
    rescued:
      '被你紧拥入怀的莉莉哭得浑身抽搐，双手死死抓紧你的胸口：「呜呜……太可怕了……姐姐还以为再也见不到你和玛奥了……坏人，以后我要一辈子粘着你赔罪……！」',
  },
  31: {
    trust:
      '精灵圣女琼温顺地合拢双手跪上刑台，翠绿的眼眸深情地仰望着你：「……若是魔王大人喜欢在这样的祭坛上拥抱琼，琼愿意将身心都毫无保留地献给您。」',
    plea:
      '可当毁灭生机的死印刺入肌肤时，琼尖尖的精灵耳剧烈颤抖，泪水顺着脸颊滚落：「……魔王大人？这、这是处决罪人的死印……琼明明已经背弃了古树神明，将您奉为唯一的信仰了呀……求您垂怜，不要推开琼，救救琼……！」',
    farewell:
      '「……原来背叛神明的圣女，最终也会被心爱的主人献祭吗……即便如此，琼最后的祷词，依然是祈求您的荣耀永恒……」',
    rescued:
      '琼泪流满面地跪伏在你怀中，虔诚地亲吻着你的手指：「……感谢您的慈悲……从这一刻起，琼这条捡回来的性命与灵魂，生生世世都是您的所有物……」',
  },
  32: {
    trust:
      '龙皇女普林希斯虽然被锁在刑架上，身后的龙尾却还在亲昵地轻轻摇晃：「哼，居然挑这么阴森的地方跟本小姐幽会……看在是你要求的份上，本小姐今天就陪你玩玩好了！」',
    plea:
      '当封死龙血的锁链真正勒进血肉时，普林希斯金色的竖瞳猛地睁大，带着哭腔大喊起来：「痛、好痛……！喂！这根本不是玩闹的锁链！你疯了吗？！本小姐已经把龙族的终身契约都给你了，你答应过要宠我一辈子的！快过来解开啊，救命啊……！」',
    farewell:
      '「骗子……全天下最大的骗子……把本小姐的心骗走了，最后还要本小姐的命……这笔账，本小姐到死都不会忘的……笨蛋……」',
    rescued:
      '普林希斯死死咬住嘴唇扑进你怀里，龙尾把你的腰缠得紧紧的，眼泪啪嗒啪嗒往下掉：「呜哇啊啊啊……！不准再开这种玩笑了！本小姐命令你现在就抱紧我，一万年都不准放手……！」',
  },
  33: {
    trust:
      '大天使嘉德微微扬起粉雕玉琢的下巴，哪怕被锁上刑台也带着娇纵的笑意：「呵呵，想用这种罪人刑台来玷污本宫的神圣之躯吗？真是拿你这重口味的伴侣没办法呢♪」',
    plea:
      '然而当真正的灭魂魔阵在脚下亮起时，嘉德背后的洁白六翼瞬间吓得炸开，声音颤抖得不成样子：「等、等等！这魔阵是真的要杀掉本宫？！为什么……本宫连天界王座都不要了，一心一意留在这里陪你……你不心疼本宫了吗？快停下魔阵，来救本宫呀……！」',
    farewell:
      '「呵……舍弃了天界，最终却死在最迷恋的下界魔王手中……真是笨透了的堕天使呢……永别了，让本宫体会到爱欲的坏家伙……」',
    rescued:
      '嘉德像个受尽委屈的小女孩一样缩在你怀里放声痛哭，洁白的羽翼紧紧将你包裹：「呜呜……混账！把本宫吓成这副不体面的样子……今晚你要是不彻夜哄着本宫，本宫绝对饶不了你……！」',
  },
  34: {
    trust:
      '蓝发红瞳的葵希罗安静地走上刑台，乖巧地将手腕伸进铁铐里：「……只要是您的命令，无论在哪里侍奉，我都听从。」',
    plea:
      '当冰冷的处决烙印亮起时，一向毫无波澜的红瞳里第一次浮现出剧烈的慌乱，她朝着王座伸出指尖：「……主人？您说过，我是『葵希罗』，不是随时可以丢掉的影子……难道连您，也不要我了吗……如果可以的话，我想活着留在您身边……」',
    farewell:
      '「……谢谢您，曾经叫过我的名字。能死在真正爱着的主人手里，比作为别人的影子死去，已经幸福太多了……」',
    rescued:
      '葵希罗紧紧贴在你的胸口，听着你的心跳，眼角滑下一滴滚烫的泪珠：「……原来您没有丢下我。从今往后，这条命只为了您而呼吸。」',
  },
  35: {
    trust:
      '小公主菲娅被抱上高高的刑台时还好奇地眨巴着大眼睛，冲着你甜甜地笑：「魔王大人～今天为什么要把菲娅绑在这么高的台子上呀？做完游戏之后，会有草莓蛋糕奖励菲娅吗的说？」',
    plea:
      '可当狰狞的魔物行刑官举起刑具，刺骨的杀意笼罩下来时，菲娅吓得小脸毫无血色，哇地一声哭喊出来：「呜哇啊啊啊……好可怕！这、这不是游戏对不对？！魔王大人！菲娅很乖很听话的，菲娅最喜欢魔王大人了……不要杀菲娅，快来抱菲娅下去呀的说……！」',
    farewell:
      '「呜……好痛、好黑哦……魔王大人不要菲娅了……可是菲娅到最后，还是最喜欢魔王大人了的说……晚安……」',
    rescued:
      '菲娅小手死死搂住你的脖子，哭得上气不接下气，小脑袋拼命往你怀里钻：「呜哇啊啊啊……吓死菲娅了的说！菲娅以后一定会更乖乖听话的，请永远把菲娅留在魔王大人怀里好不好……」',
  },
};

/**
 * 处刑第一段与第二段演出：押上刑场时的【身份 × 心理阶段描写】+ 恋慕奴隶【临刑刀下留人 / 铁石心肠】二选一裁决。
 * @param {number} cid 待处刑角色 ID
 * @param {string} category_label 处刑大类名称（如「公开处刑」「猎奇处刑」「活体肉便器改造」「工作室永久加工」）
 * @returns {Promise<{spared: boolean}>} spared=true 表示玩家选择了刀下留人（已赦免生还并消耗半日）
 */
/**
 * 十阶异界远征位面首领（cflag:cid:9387 = 1..10）在【恋慕(85)】状态下被押上刑台时的专属台词库。
 */
const BOSS_BELOVED_EXECUTION_LINES = {
  1: {
    trust:
      '白露乖巧地任由铁链扣住纤细的手腕，翠绿麻花辫下的双眸还带着羞怯的信赖：「那个……魔王大人今天把白露带到刑房里，是想测试新调配的催情香雾吗？」',
    plea:
      '直到冰冷刺骨的死印烙上胸口，白露小脸瞬间煞白，带着浓烈花香的泪水大颗滚落：「呜哇啊啊……这不是试药……是真的要杀掉白露？！白露明明每天都有乖乖给您晒香囊、暖被窝呀……魔王大人救命，白露好怕……！」',
    farewell:
      '「原来……白露身上的香味已经让魔王大人闻腻了吗……谢谢您曾把我从邪教神坛上救下来，下辈子白露再给您做一朵不会凋谢的小花吧……」',
    rescued:
      '被你抱下刑台的白露哭得浑身发软，死死揪着你的胸口衣襟不肯松手：「呜呜呜……吓死白露了……只要不被魔王大人丢掉，白露什么都愿意做……！」',
  },
  2: {
    trust:
      '克拉拉笑眯眯地晃了晃手腕上的锁链，金色狐狸眼冲高台上的你眨了眨：「哎呀，老板今天怎么兴致这么重口味？事先说好哦，这种特殊拘束PLAY可是要算双倍加班费的♪」',
    plea:
      '当斩断生机的处刑术式轰然启动时，克拉拉的职业假笑彻底碎裂，慌乱地朝你伸出手大喊：「等、等一下！这违背咱们的终身合同了吧？！人家从来没贪污过您的金库，连整颗心都白送给您了呀！老板、夫君大人，快叫停，这笔账我不算了，救救我……！」',
    farewell:
      '「哈哈……精明了一辈子，最后居然在最深爱的男人手里赔上了性命……不过死在您手里，这笔买卖人家居然一点都不后悔呢……再见了，我的大债主……」',
    rescued:
      '劫后余生的克拉拉毫无形象地挂在你脖子上放声大哭：「呜哇啊啊您这个大奸商！吓死人家了……这辈子的违约金人家用身体给您抵一万年，再也不准吓我了……！」',
  },
  3: {
    trust:
      '奈菲尔慵懒地扭动着小麦色的腰肢任由锁链缠身，脚踝金铃轻响：「呵呵，大金主今天想在处刑台上欣赏妾身的束缚艳舞吗？真是会玩呢♡」',
    plea:
      '可当致命的寒芒抵住咽喉时，奈菲尔翠绿的桃花眼猛地睁大，声音带着哭腔颤抖起来：「骗人的吧……这不是舞台道具？！魔王大人，妾身连沙海王女的尊严都为您丢掉了，每天只为您一个人跳舞呀……别杀妾身，快带妾身回寝宫好不好……！」',
    farewell:
      '「原来在魔界的欢场里，舞姬的落幕是用鲜血染红的吗……能在死前为您跳完最后一支舞，也是奈菲尔的荣幸了……永别了，我唯一的心上人……」',
    rescued:
      '奈菲尔浑身脱力地瘫软在你怀里，泪水打湿了小麦色的脸庞：「呜呜……坏心眼的大金主……刚才妾身真的以为再也见不到您了，今晚一定要抱紧妾身赔罪……！」',
  },
  4: {
    trust:
      '薇薇安缩着149cm的娇小身子被锁在刑架上，银发下的紫色眼眸有些害羞地瞄着你：「主、主人今天要在这种地方给本塔主做极限感官压力测试吗……别调太高倍率哦……」',
    plea:
      '当销毁核心的处决魔阵亮起时，薇薇安的人偶躯体剧烈颤栗，第一次发出了撕心裂肺的哭喊：「警、警告！这是核心销毁程序？！为什么……本塔主明明把底层认主铭文全都改成您的名字了，除了您身边我哪儿都不想去啊！主人快停下，别把薇薇安拆掉……！」',
    farewell:
      '「核心温度正在归零……原来被最喜欢的人亲手报废，比躲在魔导塔里孤独一辈子还要痛……谢谢您曾给过薇薇安温度……晚安，主人……」',
    rescued:
      '薇薇安像只淋湿的小猫一样死死钻进你怀里，滚烫的眼泪浸透了你的衣领：「呜哇啊啊……核心差点就吓得死机了！不准报废本塔主，一辈子都不准丢下我……！」',
  },
  5: {
    trust:
      '树精大德鲁伊椿温顺地任由锁链捆住丰腴的身躯，琥珀色眼眸里还带着宠溺的笑意：「哎呀，魔王大人今天想玩这么刺激的绑缚游戏呀？别把妾身头顶的花瓣弄掉哦♪」',
    plea:
      '直到焚毁生机的黑炎逼近身前，椿头顶的绿叶瞬间枯萎卷曲，泪水涌出眼眶：「等、等一下……这股火焰会烧死根须的！魔王大人，椿已经把根完全扎在您的心上了呀，为什么要烧掉椿……求求您熄灭火焰，椿还想每天喂您喝甜奶呀……！」',
    farewell:
      '「原来……枯叶归根的季节已经到了吗……能化作滋养魔王大人王座的春泥，椿也算是开花结果了吧……要保重身体啊，我最爱的孩子……」',
    rescued:
      '被你救下刑台的椿用丰满温软的怀抱死死搂住你，泣不成声：「呜呜……吓死妾身了……只要您还需要椿，椿的根须就永远不会离开您半步……！」',
  },
  6: {
    trust:
      '梅露辛被绑上刑架时还在努力维持偶像微笑，水蓝双马尾轻轻晃动：「锵、锵锵～今天的舞台布景居然是暗黑处刑室风吗？制作人魔王大人的创意真是太超前啦♪」',
    plea:
      '当封喉的死印锁紧声带时，梅露辛的偶像面具瞬间崩塌，涕泪横流地朝王座哭喊：「呜哇啊啊……这不是演出事故……是真的处刑？！为什么呀！人家明明已经为了您退出深海演艺圈，发誓只给您一个人唱歌了！魔王大人快救救梅露辛，人家还不想迎来毕业谢幕啊……！」',
    farewell:
      '「原来……这就是梅露辛最后的谢幕演出吗……只要台下唯一的观众还是魔王大人，梅露辛就算流干最后一滴眼泪也会微笑着唱完的……再见了，我最爱的制作人……」',
    rescued:
      '梅露辛扑进你怀里哭得上气不接下气，小手死死抓着你的胸口：「呜啊啊啊大坏蛋制作人！这种整蛊节目一点都不好玩……人家这辈子都要赖在您的专属舞台上不走了……！」',
  },
  7: {
    trust:
      '伊丽莎白被锁在刑台上，银白双螺旋卷发下的小脸微红，露着小虎牙嘴硬道：「哼，把本伯爵绑在这种地方，你是想玩什么审讯吸血鬼的羞耻剧场吗？」',
    plea:
      '当足以湮灭血族真祖的灭魂大阵点亮时，伊丽莎白猩红的瞳孔骤然紧缩，带着哭腔失声尖叫：「骗、骗人的吧……这是真祖灭绝术式？！笨蛋魔王！本伯爵明明已经把初拥的血契刻给你了，没有你我连棺材都不敢睡啊！快把法阵关掉，来抱本伯爵下去啊……！」',
    farewell:
      '「哼……本伯爵活了几百年，最后居然因为太相信一个笨蛋魔王而灰飞烟灭……不过能死在你手里，总比烂在空棺材里强……永别了，我唯一的眷侣……」',
    rescued:
      '伊丽莎白挂在你怀里哭得像个迷路的孩子，小虎牙咬着你的衣领死不松口：「呜哇啊啊你这混蛋魔王！吓得本伯爵眼泪都止不住了……罚你一辈子都不准再放开本伯爵的手……！」',
  },
  8: {
    trust:
      '半龙督军赫尔薇尔沉默地任由锁链缚住四肢，身后的冰蓝龙尾还温顺地轻轻摆动：「……若是主君想在刑室里尝试新的调教，赫尔薇尔自当卸下防备奉陪。」',
    plea:
      '当斩龙重刃悬于颈上，真正的杀意锁死退路时，这位向来刀山火海都不皱眉的半龙女武神瞬间红了眼眶，声音剧烈发颤：「主、主君……这不是调教？！我明明已经把半龙族一生的逆鳞与忠诚全都交到你手里了……是我哪里护卫不力吗？求你别斩断我们之间的契约，救我……！」',
    farewell:
      '「……军令如山。既是主君亲手降下的赐死，赫尔薇尔绝不闪避……只恨不能再替你挡下下一场战火了……愿主君武运昌隆……」',
    rescued:
      '被你一把揽入怀中的赫尔薇尔再也压抑不住泪水，龙尾死死缠紧你的腰际颤抖不止：「……谢谢你没有丢下我……赫尔薇尔这条命，永远只为你一人而战……」',
  },
  9: {
    trust:
      '乌列尔跪在刑架中央，金发下的蓝眸闪烁着狂热的潮红：「啊啊……吾主魔王今天终于要在真正的处刑台上赐予乌列尔至高的肉体苦修了吗♡」',
    plea:
      '然而当彻底抹杀灵魂的深渊死印落下时，乌列尔脸上的狂喜瞬间化为极致的恐惧，泪如雨下地仰望王座：「不、不对……死了的话就再也无法侍奉吾主了？！魔王大人！乌列尔连天界的信仰都为您背弃了，求您不要将乌列尔从您的天堂里驱逐出去……救救您最虔诚的信徒吧……！」',
    farewell:
      '「原来……以罪人之躯殉道于新神脚下，便是乌列尔最终的救赎吗……赞美吾主魔王，愿我的灵魂化作您王座下的基石……」',
    rescued:
      '乌列尔瘫软在你脚边泣不成声，狂热而虔诚地亲吻着你的手指：「呜呜……感谢吾主赐予重生的神迹！乌列尔生生世世都是您最卑微顺从的圣女与奴隶……！」',
  },
  10: {
    trust:
      '星界半神阿斯托莉亚从容地任由封神锁链扣上皓腕，璀璨金瞳里带着宠溺的浅笑：「用锁住神明的刑架来助兴吗？也罢，只要是吾爱的兴致，本座今晚便舍命陪君子。」',
    plea:
      '可当真正弑神的毁灭锋芒刺破神格护盾时，这位守望空殿千年的女武神瞳孔剧震，泪水第一次滑落绝美的脸庞：「等一下……你是认真的？！吾爱！是我错信了打破我千年孤寂的你吗……本座好不容易才体会到被人拥抱的温度，不要把我再推回冰冷的虚无里……救我……！」',
    farewell:
      '「千年守望换来一场飞蛾扑火的幻梦吗……也罢，能死在唯一征服本座身心的霸主手里，阿斯托莉亚无怨无悔……永别了，吾爱……」',
    rescued:
      '阿斯托莉亚卸下全部半神威仪，紧紧埋在你怀中剧烈颤抖落泪：「……不准再试探本座的心了……失去了你，就算拥有永恒的神格也只是地狱……紧紧抱住我，吾爱……」',
  },
};

async function play_execution_persona_prelude(cid, category_label = '处刑') {
  if (cid <= 0) return { spared: false };
  const name = chara_callname(cid);
  const master = chara_callname(0);
  const excl = get_exclusive_profile(cid);
  const faction = get_origin_faction(cid);
  const job_title =
    (excl && excl.title) ||
    get_look_info(cid, '成为勇者前的生活') ||
    faction.label;
  const self_pronoun = self_call(cid) || '我';

  const is_beloved = get0(`talent:${cid}:85`) !== 0;
  const is_lewd = get0(`talent:${cid}:76`) !== 0;
  const is_broken = get0(`talent:${cid}:9`) !== 0;
  const is_sub = get0(`mark:${cid}:2`) >= 2 || get0(`abl:${cid}:10`) >= 3;
  const is_defiant =
    get0(`mark:${cid}:3`) >= 2 ||
    get0(`talent:${cid}:11`) !== 0 ||
    get0(`talent:${cid}:12`) !== 0 ||
    get0(`talent:${cid}:15`) !== 0;

  era.drawLine();
  era.print(` ❖ 【${category_label} / 刑场押送与心境特写：${name}（${job_title}）】 ❖`);

  if (is_beloved) {
    const boss_stage = get0(`cflag:${cid}:9387`);
    const uniq = UNIQUE_BELOVED_EXECUTION_LINES[cid] || BOSS_BELOVED_EXECUTION_LINES[boss_stage];
    await with_style('narrative', async () => {
      if (uniq) {
        await era.printAndWait(` ${uniq.trust}`);
        await era.printAndWait(` ${uniq.plea}`);
      } else {
        await era.printAndWait(
          ` 曾身为【${job_title}】、如今却早已对你倾尽芳心的${name}，起初还温顺羞怯地任由卫兵将她绑上刑架——她望着高台上的${master}，满心以为这又是心爱主人安排的刺激角色扮演。`,
        );
        await era.printAndWait(
          ` 然而当封绝生机的处决烙印真正刺入肌肤，冰冷刺骨的杀意笼罩四肢时，${name}猛地瞪大泪眼，难以置信地望向王座，拼命伸出被铁链锁紧的双手哭喊着你的名字：`,
        );
        await era.printAndWait(
          ` 「骗、骗人的吧……${master}！${self_pronoun}明明连身为【${job_title}】的过去都舍弃了，每天都那么乖巧地爱着您、侍奉您呀……快叫他们停下好不好？您一定会来救${self_pronoun}的对不对……？！」`,
        );
      }
    });

    const already_spared = get0(`cflag:${cid}:${SLOT_SPARED_ONCE}`) === 1;
    era.drawLine();
    era.print([
      {
        content: ` 【魔王的终极临刑裁决 —— 面对深爱着你的 ${name} 绝望的求救】`,
        color: '#ffd787',
        fontWeight: 'bold',
      },
    ]);
    era.printButton(
      `冷眼旁观，降下最终处刑裁决（铁石心肠 / 继续行刑，威望+10、勋章经验+2）`,
      0,
      {
        title: `无视 ${name} 的哭喊继续执行处刑；聆听她临终前毫无怨恨的绝笔口上，额外获得 10 点魔王威望与 2 点勋章经验。`,
      },
    );
    era.printButton(
      `刀下留人！在行刑前一刻走下王座将她抱下刑台（临刑赦免生还${
        already_spared ? ' · 已触发过赦免红利' : ' / 死里逃生吊桥效应：好感+200、恭顺/屈服+2500'
      }）`,
      1,
      {
        title:
          '当场中止处刑并将她抱回寝宫（消耗 1 个半日时段，角色因受惊体力归 1）；每位爱慕角色一生限触发 1 次吊桥效应大爆发（好感度+200、恭顺与屈服宝珠各+2500，顺从Lv4+觉醒【献身的】）。',
      },
    );

    let decision = 0;
    for (;;) {
      const inp = await era.input();
      if (inp === 0 || inp === 1) {
        decision = inp;
        break;
      }
    }
    era.drawLine();

    if (decision === 1) {
      await with_style('narrative', async () => {
        await era.printAndWait(
          ` 就在致命刑具即将落下的千钧一发之际，你骤然自王座起身，一挥手震碎了锁住${name}的冰冷刑枷，在众魔物敬畏的目光中亲自走上刑台，将吓得浑身瘫软失禁的她一把揽入怀中！`,
        );
        if (uniq) {
          await era.printAndWait(` ${uniq.rescued}`);
        } else {
          await era.printAndWait(
            ` 「呜哇啊啊啊……${master}……！${self_pronoun}就知道您舍不得杀掉${self_pronoun}……！」死里逃生的${name}死死抱住你的脖颈放声痛哭，滚烫的泪水与劫后余生的狂喜彻底击穿了她灵魂最深处的防线。`,
          );
        }
      });

      chara(cid).patch.待处刑标签 = 0;
      chara(cid).invasion.新人 = 0;
      chara(cid).dungeon.体力 = 1;
      chara(cid).dungeon.气力 = 1;
      era.add(`cflag:${cid}:10`, 50);

      if (!already_spared) {
        era.set(`cflag:${cid}:${SLOT_SPARED_ONCE}`, 1);
        era.add(`cflag:${cid}:2`, 200);
        era.add(`juel:${cid}:4`, 2500);
        era.add(`juel:${cid}:6`, 2500);
        let extra_msg = '';
        if (get0(`abl:${cid}:10`) >= 4 && get0(`talent:${cid}:63`) === 0) {
          era.set(`talent:${cid}:63`, 1);
          extra_msg = '，并当场觉醒了【献身的】素质';
        }
        await era.printAndWait(
          ` ★ 刀下留人（消极致吊桥效应）！${name} 对您的依恋达到了极致：好感度+200，恭顺宝珠+2500，屈服宝珠+2500${extra_msg}！（体力耗尽归 1）`,
        );
      } else {
        await era.printAndWait(
          ` / 已将 ${name} 从刑台赦免带回寝宫（消耗半日，体力归 1；该角色此前已触发过临刑赦免红利）。`,
        );
      }
      return { spared: true };
    }

    // 选择了 [0] 铁石心肠 · 继续处刑
    await with_style('narrative', async () => {
      await era.printAndWait(
        ` 面对${name}泣血般的哀求，王座上的你神色漠然地挥下了裁决的手掌。看清你眼底毫无动摇的冷酷后，${name}伸向半空的手指缓缓垂落，绝望的泪水中竟绽开一抹凄美而顺从的微笑：`,
      );
      if (uniq) {
        await era.printAndWait(` ${uniq.farewell}`);
      } else {
        await era.printAndWait(
          ` 「原来……${master}已经不需要${self_pronoun}了呀……没关系的，哪怕是死在您的命令下，这具身子与灵魂直到最后一刻也只属于您一个人……再见了，${self_pronoun}最深爱的魔王大人……」`,
        );
      }
    });
    era_exflag.prestige = (era_exflag.prestige || 0) + 10;
    chara(0).event.勋章经验 += 2;
    era.print(' ★ 铁石心肠裁决：泣血的恋心化作纯粹魔力，魔王威望+10，勋章经验+2！');
    return { spared: false };
  }

  // 非恋慕：按【淫乱 / 崩坏或屈服 / 刚强反抗】×【出身身份】输出一段极具代入感的刑场前奏
  await with_style('narrative', async () => {
    if (is_lewd) {
      await era.printAndWait(
        ` 曾身为【${job_title}】的${name}被赤裸押上刑台时，早已被调教成淫乱母畜的躯体竟在冰冷铁链的摩擦下泛起了诡异的潮红。`,
      );
      await era.printAndWait(
        ` 「哈啊……连死前的刑罚都这么刺激吗……请尽情使用${self_pronoun}这具不知廉耻的肉体，直到最后一刻也把${self_pronoun}弄得高潮迭起吧……❤」`,
      );
    } else if (is_broken || is_sub) {
      await era.printAndWait(
        ` 昔日身为【${job_title}】的骄傲早已在魔王城的调教中消磨殆尽，${name}眼神空洞而顺从地跪在刑台中央，没有丝毫挣扎地垂下了脖颈。`,
      );
      await era.printAndWait(
        ` 「……无论活着还是死去，${self_pronoun}都无法违逆魔王大人的意志了……请动手吧。」`,
      );
    } else if (is_defiant) {
      await era.printAndWait(
        ` 即便四肢被沉重的封魔锁链死死扣在刑架上，出身【${job_title}】的${name}依然咬破嘴唇、用饱含屈辱与不甘的目光死死盯着王座上的你：`,
      );
      await era.printAndWait(
        ` 「你这邪魔外道……！就算毁掉我这具躯壳，我也绝不会向你摇尾乞怜……唔啊啊啊！」`,
      );
    } else {
      await era.printAndWait(
        ` 曾为【${job_title}】的${name}被魔物卫兵押上刑台，听着四周回荡的冷酷铁链声，她徒劳地颤抖挣扎着，绝望的悲鸣在处刑室上方回荡。`,
      );
    }
  });
  return { spared: false };
}

/**
 * 模块 A：`[8] 活体改造与劳役刑（不除名 · 角色存活并获得永久上位素质 · 消耗半日 TURNEND）`
 * @param {number} cid 目标角色 ID
 * @param {(n: number) => number} [rand_n]
 * @returns {Promise<number>} 1 = 已执行改造（消耗半日），0 = 取消返回
 */
async function run_living_modification_menu(cid, rand_n = default_rand) {
  if (cid <= 0) return 0;
  const name = chara_callname(cid);
  const excl = get_exclusive_profile(cid);
  const job_title =
    (excl && excl.title) ||
    get_look_info(cid, '成为勇者前的生活') ||
    '冒险者';
  const is_beloved = get0(`talent:${cid}:85`) !== 0;
  const is_lewd = get0(`talent:${cid}:76`) !== 0;
  const has_ranch = has_human_ranch_facility();
  const milk_cost = has_ranch ? 4000 : 8000;
  const parade_cost = 3000;
  const doll_cost = 15000;
  const seedbed_cost = 12000;
  const has_demon_knowledge = get0('talent:0:325') === 1;
  const already_doll = get0(`cflag:${cid}:${SLOT_LIVING_DOLL}`) === 1;

  for (;;) {
    await change_screen();
    era.drawLine({ isSolid: true });
    era.print([
      {
        content: ` ▌【活体改造与劳役处刑室 / 对象：${name}（${job_title}）】`,
        color: '#ff87d7',
        fontWeight: 'bold',
      },
    ]);
    era.print(
      ' 　※ 规则说明：以下 4 项均为【活体保留处刑（角色不会从名单消失）】，执行后永久改变体质并【消耗 1 个半日时段】！',
    );
    era.print(
      ` 　※ 当前持有资金：${era_flag.money} G　|　地下城人类牧场：${has_ranch ? '【已建成（挤奶厂费用减半）】' : '未建造'}　|　【魔界知识】：${has_demon_knowledge ? '【已掌握】' : '未掌握（四级商店购入）'}`,
    );
    era.drawLine();

    era.printButton(
      `送往魔界挤奶厂/催乳肉体改造（花费 ${milk_cost} G ➔ 胸围+1档、永久获【母乳体质】【乳房敏感/淫乳】）`,
      1,
      {
        disabled: era_flag.money < milk_cost,
        title: `花费 ${milk_cost} G（地下城已建人类牧场时半价）；将 ${name} 送入榨乳流水线改造，胸围膨胀 1 档，永久获得【母乳体质】【乳房敏感】（若已有且B感觉≥Lv4则觉醒【淫乳】），体力扣至 50。`,
      },
    );
    era.printButton(
      `魔界暗街/赤裸游街示众（花费 ${parade_cost} G ➔ 威望+3、耻情+1800、屈服+1200、消反抗）`,
      2,
      {
        disabled: era_flag.money < parade_cost,
        title: `花费 ${parade_cost} G 仪仗费；剥光衣物戴上扩音羞耻木牌绕魔界街区游行一整天，魔王威望+3、耻情宝珠+1800、屈服宝珠+1200，露出癖<Lv2时+1。`,
      },
    );
    era.printButton(
      already_doll
        ? '活体人彘 / 魔导拘束匣改造（该角色已完成拘束匣改造）'
        : `活体人彘 / 魔导拘束匣改造（需【魔界知识】+ ${doll_cost} G ➔ 永久禁出战/打工，获【子宫性感】【接受快感】【容易湿】）`,
      3,
      {
        disabled: already_doll || !has_demon_knowledge || era_flag.money < doll_cost,
        title:
          '需魔王持有【魔界知识】并花费 15,000 G；以秘法封断四肢行动能力装入寝宫丝绒拘束匣，永久不可迎击/远征/打工，但永久获得【容易湿】【接受快感】【子宫性感】及恐怖/屈服宝珠各+3000！',
      },
    );
    era.printButton(
      `淫纹苗床窟/深层腺体改造（需【魔界知识】+ ${seedbed_cost} G ➔ 永久获【吸精体质】【发情体质】【肠液分泌体质】）`,
      4,
      {
        disabled: !has_demon_knowledge || era_flag.money < seedbed_cost,
        title:
          '需魔王持有【魔界知识】并花费 12,000 G；送入深渊虫母与触手共生窟重塑生殖腔与肠道分泌腺，永久获得【吸精体质】【发情体质】【肠液分泌体质】！',
      },
    );
    era.drawLine();
    era.printButton('返回处刑菜单', 100);

    const sel = await era.input();
    if (sel === 100) return 0;

    if (sel === 1 && era_flag.money >= milk_cost) {
      era_flag.money -= milk_cost;
      era_exflag.legit_money -= milk_cost;
      era.drawLine();
      await with_style('narrative', async () => {
        await era.printAndWait(
          ` 你下令将原为【${job_title}】的${name}押送至魔界挤奶厂的榨乳流水线，与成排的魔界乳牛并排固定在冰冷的金属榨乳架上。`,
        );
        await era.printAndWait(
          ` 随着高浓度催乳魔药注入体内，史莱姆内衬的强力吸乳器死死吸附在双峰前端，${name}的乳房以肉眼可见的速度充血胀大，白浊甜腻的母乳伴随着屈辱的悲鸣源源不断地被抽入集乳罐中！`,
        );
        if (is_beloved) {
          await era.printAndWait(
            ` 「呜……胸部好胀、要被吸空了……魔王大人，既然是为了您改造的乳房，至少第一口挤出来的母乳……请一定要由您亲自喝下去呀……❤」`,
          );
        } else if (is_lewd) {
          await era.printAndWait(
            ` 「哈啊……乳头被吸得停不下来了……脑子都要跟着母乳一起被榨干了呀……❤」`,
          );
        } else {
          await era.printAndWait(
            ` 「住、住手……我可是【${job_title}】，怎么能像家畜一样被榨取母乳……呜啊啊啊！」`,
          );
        }
      });

      const had_milk = get0(`talent:${cid}:130`) !== 0;
      const had_sens = get0(`talent:${cid}:108`) !== 0;
      n_breast_grow(cid, rand_n);
      era.set(`talent:${cid}:130`, 1); // 母乳体质
      era.set(`talent:${cid}:108`, 1); // 乳房敏感
      era.set(`cflag:${cid}:${SLOT_PERM_LACTATE}`, 1); // 锁定永久泌乳
      let lewd_bust_msg = '';
      if (had_milk && had_sens && get0(`abl:${cid}:1`) >= 4 && get0(`talent:${cid}:231`) === 0) {
        era.set(`talent:${cid}:231`, 1); // 淫乳
        lewd_bust_msg = '，并进一步觉醒了上位素质【淫乳】';
      }
      era.add(`exp:${cid}:54`, 25); // 喷乳经验
      era.add(`juel:${cid}:9`, 1200); // 苦痛
      era.add(`juel:${cid}:6`, 1200); // 屈服
      era.add(`juel:${cid}:14`, 1000); // 快B
      chara(cid).dungeon.体力 = 50;
      chara(cid).patch.待处刑标签 = 0;
      era.set(`cflag:${cid}:9341`, 1);
      const title = `魔界乳畜${name}`;
      era.set(`cstr:${cid}:30`, title);
      era.set('tstr:30', title);
      era.set(`videoarchive:${archive_slot_of(cid)}`, title);
      video_maturo2(cid);
      try {
        const { call_handler } = require('#/system/event-bus-lite');
        await call_handler('quest:report', 'execute');
        await call_handler('quest:state_daily');
      } catch (_) {
        log_caught_error('event/execution-persona-theater:run_living_modification_menu', _);
      }
      await era.printAndWait(
        ` ★ 挤奶厂催乳改造完成（消耗 ${milk_cost} G）！${name} 胸围膨胀一档，永久获得【母乳体质】与【乳房敏感】${lewd_bust_msg}，喷乳经验+25，苦痛与屈服宝珠+1200！（体力降至 50）`,
      );
      return 1;
    }

    if (sel === 2 && era_flag.money >= parade_cost) {
      era_flag.money -= parade_cost;
      era_exflag.legit_money -= parade_cost;
      era.drawLine();
      await with_style('narrative', async () => {
        await era.printAndWait(
          ` 你命魔物卫兵剥去${name}全身遮蔽的衣物，在她颈间挂上铭刻着『昔日【${job_title}】/ 现魔王专属败犬』的扩音羞耻木牌，牵着锁链走上魔王城商业街与占领区广场游行示众！`,
        );
        await era.printAndWait(
          ` 沿途成百上千的魔族市民与昔日人类俘虏指指点点，肆无忌惮的视线如同实质般舔舐着${she(cid)}赤裸的胴体。`,
        );
        if (is_beloved) {
          await era.printAndWait(
            ` 尽管羞耻得浑身发烫，${name}却始终在人群高处寻找着你的身影：「只要能让大家都知道这具身体属于魔王大人……这点羞耻，我一定会为您忍耐下来的……❤」`,
          );
        } else {
          await era.printAndWait(
            ` 在震耳欲聋的哄笑与口哨声中，${name}引以为傲的自尊被碾得粉碎，双腿之间竟因过度的羞耻与恐惧渗出了晶莹的蜜液。`,
          );
        }
      });

      era_exflag.prestige = (era_exflag.prestige || 0) + 3;
      era.add(`exp:${cid}:110`, 15); // 露出经验
      era.add(`juel:${cid}:8`, 1800); // 耻情之珠
      era.add(`juel:${cid}:6`, 1200); // 屈服之珠
      const cur_exp_abl = get0(`abl:${cid}:17`);
      if (cur_exp_abl < 2) {
        era.set(`abl:${cid}:17`, cur_exp_abl + 1);
      }
      const reb = get0(`mark:${cid}:3`);
      if (reb > 0 && get0(`abl:${cid}:10`) >= 2) {
        era.set(`mark:${cid}:3`, reb - 1);
      }
      const cur_hp = get0(`base:${cid}:0`) || 500;
      chara(cid).dungeon.体力 = Math.max(50, Math.floor(cur_hp * 0.2));
      chara(cid).patch.待处刑标签 = 0;
      era.set(`cflag:${cid}:9342`, 1);
      const title = `游街败犬${name}`;
      era.set(`cstr:${cid}:30`, title);
      era.set('tstr:30', title);
      era.set(`videoarchive:${archive_slot_of(cid)}`, title);
      video_maturo2(cid);
      try {
        const { call_handler } = require('#/system/event-bus-lite');
        await call_handler('quest:report', 'execute');
        await call_handler('quest:state_daily');
      } catch (_) {
        log_caught_error('event/execution-persona-theater:run_living_modification_menu', _);
      }
      await era.printAndWait(
        ` ★ 赤裸游街示众完成（消耗 ${parade_cost} G）！魔王威望+3，${name} 露出经验+15、耻情宝珠+1800、屈服宝珠+1200！`,
      );
      return 1;
    }

    if (sel === 3 && !already_doll && has_demon_knowledge && era_flag.money >= doll_cost) {
      era_flag.money -= doll_cost;
      era_exflag.legit_money -= doll_cost;
      era.drawLine();
      await with_style('narrative', async () => {
        await era.printAndWait(
          ` 你亲自施展禁忌的【魔界秘术】，以暗黑魔银针彻底封断了${name}四肢的运动神经，随后将这具失去一切反抗与逃跑能力的柔软躯体，安放在铺满天鹅绒、仅露出精致首级与滚烫三穴的魔导拘束匣中！`,
        );
        if (is_beloved) {
          await era.printAndWait(
            ` 沦为活体人彘玩物的${name}非但没有恐惧，反而用迷离的泪眼深情地凝视着你：「这样一来，我就再也不用去战场上和您分开了……请把我永远摆在您的床头，随时随地疼爱我吧……❤」`,
          );
        } else {
          await era.printAndWait(
            ` 失去四肢知觉的感官被百倍集中到了躯干与秘处，${name}在极度的恐惧与战栗中彻底沦为了只为承受快感而存在的寝宫活体秘宝。`,
          );
        }
      });

      era.set(`cflag:${cid}:${SLOT_LIVING_DOLL}`, 1);
      era.set(`talent:${cid}:42`, 1); // 容易湿
      era.set(`talent:${cid}:70`, 1); // 接受快感
      era.set(`talent:${cid}:349`, 1); // 子宫性感
      era.add(`exp:${cid}:50`, 3); // 异常经验
      era.add(`juel:${cid}:10`, 3000); // 恐怖之珠
      era.add(`juel:${cid}:6`, 3000); // 屈服之珠
      chara(cid).dungeon.体力 = 1;
      chara(cid).patch.待处刑标签 = 0;
      era.set(`cflag:${cid}:9343`, 1);
      const title = `匣中人彘${name}`;
      era.set(`cstr:${cid}:30`, title);
      era.set('tstr:30', title);
      era.set(`videoarchive:${archive_slot_of(cid)}`, title);
      video_maturo2(cid);
      try {
        const { call_handler } = require('#/system/event-bus-lite');
        await call_handler('quest:report', 'execute');
        await call_handler('quest:state_daily');
      } catch (_) {
        log_caught_error('event/execution-persona-theater:run_living_modification_menu', _);
      }
      await era.printAndWait(
        ` ★ 活体人彘/魔导拘束匣改造完成（消耗 ${doll_cost} G）！${name} 永久失去出战与打工能力，觉醒【容易湿】【接受快感】【子宫性感】，异常经验+3，恐怖与屈服宝珠各+3000！`,
      );
      return 1;
    }

    if (sel === 4 && has_demon_knowledge && era_flag.money >= seedbed_cost) {
      era_flag.money -= seedbed_cost;
      era_exflag.legit_money -= seedbed_cost;
      era.drawLine();
      await with_style('narrative', async () => {
        await era.printAndWait(
          ` 你将${name}送入地下城最深处的【淫纹苗床窟】，无数分泌着催情粘液的魔界触手与虫母幼体顺着她的私处与后庭钻入体内，对生殖腔与肠道分泌腺进行彻底的魔界同化改造！`,
        );
        await era.printAndWait(
          ` 当小腹浮现出妖异的暗紫色魔界淫纹时，${name}的前后双穴已化作会自动蠕动索取精液的极品名器！`,
        );
      });

      era.set(`talent:${cid}:348`, 1); // 吸精体质
      era.set(`talent:${cid}:350`, 1); // 发情体质
      era.set(`talent:${cid}:352`, 1); // 肠液分泌体质
      era.add(`exp:${cid}:50`, 2); // 异常经验
      era.add(`exp:${cid}:32`, 15); // V扩张经验
      era.add(`exp:${cid}:33`, 15); // A扩张经验
      era.add(`juel:${cid}:5`, 1500); // 欲情之珠
      era.add(`juel:${cid}:6`, 1500); // 屈服之珠
      chara(cid).dungeon.体力 = 50;
      chara(cid).patch.待处刑标签 = 0;
      era.set(`cflag:${cid}:9342`, 1);
      const title = `淫纹苗床${name}`;
      era.set(`cstr:${cid}:30`, title);
      era.set('tstr:30', title);
      era.set(`videoarchive:${archive_slot_of(cid)}`, title);
      video_maturo2(cid);
      try {
        const { call_handler } = require('#/system/event-bus-lite');
        await call_handler('quest:report', 'execute');
        await call_handler('quest:state_daily');
      } catch (_) {
        log_caught_error('event/execution-persona-theater:run_living_modification_menu', _);
      }
      await era.printAndWait(
        ` ★ 淫纹苗床窟改造完成（消耗 ${seedbed_cost} G）！${name} 永久觉醒上位素质【吸精体质】【发情体质】【肠液分泌体质】，欲情与屈服宝珠各+1500！`,
      );
      return 1;
    }
  }
}

/**
 * `[102] 巡视示众台 / 解锁回收示众奴隶（消耗半日 TURNEND）`：
 * 允许玩家随时把绑在 `[6] 固定示众`（`CFLAG:1 === 8`）上的奴隶解开枷锁抱回调教室。
 * @returns {Promise<number>} 1 = 已回收至少 1 人并消耗半日；0 = 未执行返回
 */
async function run_pillory_rescue_menu() {
  for (;;) {
    await change_screen();
    const pillory_ids = era
      .getAddedCharacters()
      .filter((cid) => cid > 0 && chara(cid).invasion.状态 === 8);

    era.drawLine({ isSolid: true });
    era.print([
      {
        content: ' ▌【地下城示众台巡视与枷锁回收】（不占时段）',
        color: '#ffd787',
        fontWeight: 'bold',
      },
    ]);
    era.print(
      ' 　※ 说明：在此处可将固定在示众台上（状态 8）任由怪物发泄的奴隶解开枷锁带回城内待机；若【爱慕】奴隶已在示众台受刑满 3 天以上，亲自解救将触发「获救泣诉」专属温存！',
    );
    era.drawLine();

    if (pillory_ids.length === 0) {
      era.print(' 　（当前示众台上没有任何正在受刑的奴隶）');
      era.drawLine();
      era.printButton('返回处刑主菜单', 999);
      await era.input();
      return 0;
    }

    const cur_day = era_flag.day_count || 0;
    for (const cid of pillory_ids) {
      const name = chara_callname(cid);
      const start_day = get0(`cflag:${cid}:${SLOT_PILLORY_START_DAY}`);
      const days_on = Math.max(0, cur_day - start_day);
      const total_tally =
        get0(`cflag:${cid}:661`) +
        get0(`cflag:${cid}:662`) +
        get0(`cflag:${cid}:663`) +
        get0(`cflag:${cid}:664`) +
        get0(`cflag:${cid}:665`);
      const love_tag = get0(`talent:${cid}:85`) ? ' 【★爱慕】' : '';
      era.printButton(
        `解开枷锁回收 ${name}${love_tag}（已示众 ${days_on} 天 | 累计正字涂鸦：${total_tally} 次）`,
        cid,
        {
          title: `将 ${name} 从示众台解开枷锁带回城内洗浴疗养。`,
        },
      );
    }
    era.drawLine();
    era.printButton('返回处刑主菜单', 999);

    const sel = await era.input();
    if (sel === 999) return 0;
    if (!pillory_ids.includes(sel)) continue;

    const cid = sel;
    const name = chara_callname(cid);
    const start_day = get0(`cflag:${cid}:${SLOT_PILLORY_START_DAY}`);
    const days_on = Math.max(0, cur_day - start_day);
    const total_tally =
      get0(`cflag:${cid}:661`) +
      get0(`cflag:${cid}:662`) +
      get0(`cflag:${cid}:663`) +
      get0(`cflag:${cid}:664`) +
      get0(`cflag:${cid}:665`);

    for (const slot of [661, 662, 663, 664, 665]) {
      era.set(`cflag:${cid}:${slot}`, 0);
    }
    chara(cid).invasion.状态 = 0;
    chara(cid).patch.待处刑标签 = 0;

    era.drawLine();
    if (get0(`talent:${cid}:85`) && (days_on >= 3 || total_tally >= 30)) {
      await with_style('narrative', async () => {
        await era.printAndWait(
          ` 你缓步走上污浊不堪的示众台，亲手解开了扣住${name}腰臀与四肢的沉重铁枷，并用宽大的魔王披风裹住她画满正字涂鸦，沾满白浊精液的娇躯。`,
        );
        await era.printAndWait(
          ` 已经在示众台上苦苦熬过数日凌辱的${name}怔怔地抬头看着你，下一秒便死死抓住你的衣襟泣不成声：「魔王大人……您终于来接我了……我还以为自己要永远烂在那个台子上了……只要能回到您身边，让我做什么我都愿意……❤」`,
        );
      });
      era.add(`cflag:${cid}:2`, 150);
      era.add(`juel:${cid}:4`, 1500);
      await era.printAndWait(
        ` ★ 示众台回收完成（消耗半日）！${name} 满怀感激地回到寝宫待机，好感度+150，恭顺宝珠+1500！`,
      );
    } else {
      await with_style('narrative', async () => {
        await era.printAndWait(
          ` 你命卫兵打开示众台的铁锁，将浑身酸软无力的${name}带回城内清洗干净并送回房间待机。`,
        );
      });
      await era.printAndWait(` / 已将 ${name} 从示众台回收至城内待机（消耗半日）。`);
    }
    return 1;
  }
}

module.exports = {
  SLOT_LIVING_DOLL,
  SLOT_PERM_LACTATE,
  SLOT_PILLORY_START_DAY,
  SLOT_SPARED_ONCE,
  has_human_ranch_facility,
  play_execution_persona_prelude,
  run_living_modification_menu,
  run_pillory_rescue_menu,
};
