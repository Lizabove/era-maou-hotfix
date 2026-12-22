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
const { she } = require('#/event/event-execution-common');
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
      '玛奥任卫兵扣住手腕，红发下带着几分试探的笑：「喂，魔王大人，又想玩什么新把戏？」',
    plea:
      '封死魔力的死印落下，她脸色一下惨白：「骗人的吧……麦饼还温着呢！快叫停啊！」',
    farewell:
      '「……嫌我烦了？行吧。下辈子我还缠着你。」',
    rescued:
      '玛奥瘫软下来抓紧你衣襟，眼泪止不住：「吓死我了……再也不离你半步。」',
  },
  20: {
    trust:
      '金红桃跪坐刑台，丰润红唇微勾：「啊啦，把总长绑这儿，前戏挺别致嘛。」',
    plea:
      '真正杀气锁住全身，她笑意骤裂：「这不是玩笑！我都背叛狂王了，快叫停！」',
    farewell:
      '「呵呵，先被旧主弃，再死在你手里。也算痛快。」',
    rescued:
      '她瘫进你怀里死死搂住脖颈：「坏心眼……以后绝不准松手。」',
  },
  21: {
    trust:
      '银黑桃任锁链缠上手腕：「挑这儿拘束？你恶趣味真重。快点。」',
    plea:
      '致命刑具收紧，她瞳孔骤缩：「不对，这是真的？！看着我，不是说好不抛下我吗！」',
    farewell:
      '「……兔死狗烹。偏偏恨不起你。」',
    rescued:
      '她咬住你肩头，眼泪无声滑落：「笨蛋……敢丢下我，追到冥府也不饶你。」',
  },
  22: {
    trust:
      '黑方片晃了晃手腕铁链嚷道：「喂，魔王！弄痛我今晚双份夜宵！」',
    plea:
      '绝命寒意透骨，她笑脸僵死：「等等，不是闹着玩？！我改还不行吗，救我！」',
    farewell:
      '「大骗子……到死还是最喜欢你啦。」',
    rescued:
      '她挂在你身上大哭：「吓死我了！以后全听你的，别吓我了。」',
  },
  23: {
    trust:
      '白梅花扶了扶眼镜笑：「刑台测心跳？大胆课题。人家奉陪。」',
    plea:
      '术式点亮，镜片咔嚓裂开：「计算错了，真会死！魔王大人快停下！」',
    farewell:
      '「……退场了吗。最后一页写着你的名字，够了。」',
    rescued:
      '她摘下碎镜埋在你胸前发抖：「理性全是假的……只剩害怕了。」',
  },
  24: {
    trust:
      '莉莉红着脸任锁链扣紧：「当着卫兵绑这儿……你又想怎么欺负我？」',
    plea:
      '行刑号角响起，她脸色骤变：「等等，不是调教！我死了玛奥怎么办，救我！」',
    farewell:
      '「……替我照顾好玛奥。姐姐不恨你。」',
    rescued:
      '莉莉死死抓紧你胸口哭喘：「太可怕了……以后一辈子粘着你赔罪。」',
  },
  31: {
    trust:
      '精灵圣女琼合拢双手跪上刑台，水润蓝眸仰望你：「祭坛也好，琼愿献上身心。」',
    plea:
      '死印刺入肌肤，她尖耳发颤泪水滚落：「琼已背弃大海女神奉您为主了……求您救我！」',
    farewell:
      '「……最后的祷词，仍祈您荣耀永恒。」',
    rescued:
      '琼伏低亲吻你指尖：「感谢慈悲。这条命生生世世归您。」',
  },
  32: {
    trust:
      '古龙皇女普林希斯龙尾轻晃：「挑阴森地方幽会？行，我陪你玩。」',
    plea:
      '锁链勒紧龙血，她漆黑双眸骤睁：「不对！龙契都给你了，快解开！」',
    farewell:
      '「……骗子。普林希斯记下这笔仇了。」',
    rescued:
      '她龙尾缠紧你腰际：「不准再试探了。抱紧我。」',
  },
  33: {
    trust:
      '主神候补嘉德扬起下巴轻笑：「拿刑台玷污本宫？重口味♪」',
    plea:
      '灭魂阵亮起，她羽翼炸开：「真要杀本宫？天界都不要了，快停下！」',
    farewell:
      '「……舍弃天界却死在你手里。真笨呢。」',
    rescued:
      '她缩进你怀里羽翼裹紧：「混账！今晚不彻夜赔罪饶不了你。」',
  },
  34: {
    trust:
      '蓝发红瞳的葵希罗踢开脚边铁链，咧嘴冷笑：「玩刑台？行啊，看谁先撑不住。」',
    plea:
      '真杀气压下来时，她红瞳骤亮反倒绷紧腰背：「喂，动真格的？来啊，别半途收手。」',
    farewell:
      '「……哈，输给唯一够格的怪物，不亏。」',
    rescued:
      '铁链松开的瞬间她反手揪住你衣领舔唇：「好啊。敢这么玩我，今晚连本带利咬回来。」',
  },
  35: {
    trust:
      '小公主菲娅眨眼看你：「绑这么高呀？做完游戏有蛋糕吗？」',
    plea:
      '寒意罩下时她吓得哭喊：「好可怕！这不是游戏对不对，主人快抱我下去！」',
    farewell:
      '「……好黑好痛。菲娅还是最喜欢主人。」',
    rescued:
      '菲娅死死搂住你脖子抽噎：「吓死了……请永远留菲娅在身边。」',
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
      '直到冰冷死印烙上胸口，白露脸色煞白：「不是试药，真要杀白露？！魔王大人救命！」',
    farewell:
      '「白露身上的香味闻腻了吗……下辈子再做一朵花给您。」',
    rescued:
      '被你抱下刑台的白露哭得浑身发软，死死揪着你的胸口衣襟不肯松手：「呜呜呜……吓死白露了……只要不被魔王大人丢掉，白露什么都愿意做……！」',
  },
  2: {
    trust:
      '克拉拉笑眯眯地晃了晃手腕上的锁链，金色狐狸眼冲高台上的你眨了眨：「哎呀，老板今天怎么兴致这么重口味？事先说好哦，这种特殊拘束PLAY可是要算双倍加班费的♪」',
    plea:
      '术式启动，克拉拉假笑碎裂：「这违背终身合同！账我不算了，老板快叫停！」',
    farewell:
      '「哈哈……死在您手里，这笔买卖我倒不亏。再见了，老板。」',
    rescued:
      '劫后余生的克拉拉毫无形象地挂在你脖子上放声大哭：「呜哇啊啊您这个大奸商！吓死人家了……这辈子的违约金人家用身体给您抵一万年，再也不准吓我了……！」',
  },
  3: {
    trust:
      '奈菲尔慵懒地扭动着小麦色的腰肢任由锁链缠身，脚踝金铃轻响：「呵呵，大金主今天想在处刑台上欣赏妾身的束缚艳舞吗？真是会玩呢♡」',
    plea:
      '寒芒抵喉，奈菲尔碧眼骤睁：「不是道具？！别杀妾身，带妾身回寝宫！」',
    farewell:
      '「能在死前为您跳完最后一支舞，也是奈菲尔的荣幸。」',
    rescued:
      '奈菲尔浑身脱力地瘫软在你怀里，泪水打湿了小麦色的脸庞：「呜呜……坏心眼的大金主……刚才妾身真的以为再也见不到您了，今晚一定要抱紧妾身赔罪……！」',
  },
  4: {
    trust:
      '薇薇安缩着149cm的娇小身子被锁在刑架上，银发下的紫色眼眸有些害羞地瞄着你：「主、主人今天要在这种地方给本塔主做极限感官压力测试吗……别调太高倍率哦……」',
    plea:
      '销毁魔阵亮起，她剧震哭喊：「警告！这是销毁程序！主人别拆掉薇薇安！」',
    farewell:
      '「核心温度归零……谢谢您曾给过薇薇安温度。晚安，主人。」',
    rescued:
      '薇薇安死死钻进你怀里，温热泪水浸透衣领：「不准报废本塔主，别丢下我！」',
  },
  5: {
    trust:
      '树精大德鲁伊椿温顺地任由锁链捆住丰腴的身躯，琥珀色眼眸里还带着宠溺的笑意：「哎呀，魔王大人今天想玩这么刺激的绑缚游戏呀？别把妾身头顶的花瓣弄掉哦♪」',
    plea:
      '黑炎逼近，她头顶绿叶瞬间卷曲：「会烧死根须的！快灭掉，别烧椿！」',
    farewell:
      '「……枯叶归根了。化作春泥也不错，保重啊。」',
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
      '可当毁灭锋芒刺破护盾，她泪水滑落：「你是认真的？好不容易体会到被人拥抱的暖意，别推我回虚无……救我！」',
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
          ` 曾身为【${job_title}】的${name}起初还以为卫兵绑她上刑架只是你安排的新花样。`,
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
        content: ` 【魔王的终极临刑裁决：面对深爱着你的 ${name} 求救】`,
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
            ` 「${master}……！${self_pronoun}就知道您舍不得！」死里逃生的${name}抱住你脖颈痛哭。`,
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
          ` ★ 刀下留人（消极致吊桥效应）！${name} 对你的依恋达到了极致：好感度+200，恭顺宝珠+2500，屈服宝珠+2500${extra_msg}！（体力耗尽归 1）`,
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
          ` 你施展禁忌【魔界秘术】，以暗黑魔银针封断了${name}四肢运动神经，将她安放在铺满天鹅绒、仅露首级与三穴的魔导拘束匣中！`,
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
