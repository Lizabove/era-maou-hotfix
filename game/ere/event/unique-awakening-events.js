/**
 * @file 十二位专属角色与十阶远征首领上位 AM/YM 素质动态觉醒系统（v1.5-B 去AI味重构版）。
 *
 * 严格贴合每位专属角色的真实种族、出身、口癖与自称：
 *   - 31 琼：海边精灵圣殿圣女（金发蓝眸、大海女神信仰、千年高贵敬语，自称「我/琼」）
 *   - 32 普林希斯：古龙血脉皇女（褐色肌、黑发黑眸、坦率冷静，自称「我/普林希斯」）
 *   - 33 嘉德：天界下任主神候补·天使族（粉发羽翼，自称「本宫」）
 *   - 35 菲娅：人间界王族年幼公主（皇室炼金/魔导幼主，自称「我」）
 *   - 17 玛奥：边境村落红发农家少女·村娘Ａ（褐色小麦肌，口癖「呐」，自称「我」）
 *   - 24 莉莉：寻妹入城的农家姐姐·村娘Ｂ（褐色肌，自称「我/人家/莉莉」）
 *   - 20 金红桃：圣灵骑士北门统领（成熟妩媚大姐，自称「我」，称「魔王大人/你」）
 *   - 21 银黑桃：圣灵骑士南门统领（银发女忍者，自称「我」，称「你」）
 *   - 22 黑方片：圣灵骑士东门统领（逃婚参军大剑士，自称「我」，称「你/魔王大人」）
 *   - 23 白梅花：圣灵骑士西门统领（戴眼镜栗发学者型魔法师，自称「人家/我」）
 *   - 34 葵希罗：狂王座下蓝发红眼影武者替身（满级抖S恶女，自称「我/葵希罗」）
 *   - 37 露露姆：独守空城四百九十八年的魅魔女仆长（自称「露露姆」，称「魔王大人/您」）
 */

'use strict';

const era = require('#/era-electron');
const { chara_callname } = require('#/utils/callname-utils');
const { resolve_talent_conflicts } = require('#/chara/chara-make-inherit');
const { call_handler } = require('#/system/event-bus-lite');

const tal = (cid, idx) => era.get(`talent:${cid}:${idx}`) || 0;
const set_tal = (cid, idx, v = 1) => {
  era.set(`talent:${cid}:${idx}`, v);
  resolve_talent_conflicts(cid);
};
const cflag = (cid, idx) => era.get(`cflag:${cid}:${idx}`) || 0;
const mark = (cid, idx) => era.get(`mark:${cid}:${idx}`) || 0;
const exp = (cid, idx) => era.get(`exp:${cid}:${idx}`) || 0;

/**
 * 构建十阶异界远征位面首领的二阶觉醒演出数据（供触发与回想屋共用，避免重复文本）
 * @param {number} stage 1..10
 * @param {string} name 角色显示名
 */
function build_boss_awaken_entry(stage, name) {
  const TABLE = {
    1: {
      title: '【远征首领二阶觉醒 / 百花蚀心】',
      lines: [
        `${name}靠在榻边轻轻喘息，翠绿麻花辫沾着细汗贴在颊侧，原本一受惊就缩成一团的肩膀慢慢松了下来。`,
        '不再是受惊时的本能自保，她身上那股百花药香缓缓漫过石廊，把地牢里浮躁的怨气一点点压平。',
        '「白露的香味变甜了……往后就留着白露替您安抚城里吧。」',
        `${name}的二阶位面权能【百花蚀心】正式觉醒（每半日自动消解全城俘虏40%反感宝珠，审讯室每日额外+1次免金币审讯），并获得了【芳醇体香】与【易绝顶】！`,
      ],
      talents: [357, 354],
    },
    2: {
      title: '【远征首领二阶觉醒 / 黄金买路令】',
      lines: [
        `${name}伏在案边理顺栗色碎发，往日拨算盘时那点精明算计收敛了大半，手里却稳稳捧着一册暗金封皮的私密账本与买路密令。`,
        '这位曾架空银翼修道院的账房干脆利落地把黑金门路一并交到你掌心，连半句讨价还价都没留。',
        '「最大的赢利还是把自己赔给您了。黑金门路全归魔王大人。」',
        `${name}的二阶位面权能【黄金买路令】正式觉醒（要塞亲自潜入买通守卫100%必成，每半日自动入账国库1%放贷利息），并获得了【奉仕天性】与【M性向】！`,
      ],
      talents: [356, 238],
    },
    3: {
      title: '【远征首领二阶觉醒 / 倾城倒戈】',
      lines: [
        `脚踝金铃轻颤一声，${name}斜倚在软毯上，小麦色肩头挂着薄汗，灿金长卷发散落一地。`,
        '曾在绿洲欢场周旋于权贵之间的沙海王女，这回不再谈价钱，只把王室秘传的惑心舞步献给了王座。',
        '「金子抵不上您给的痛快。妾身这支舞只替您招揽军势。」',
        `${name}的二阶位面权能【倾城倒戈】正式觉醒（勇者统兵或掠夺结算额外策反+4名肉便器并补充150魔物兵力），并获得了【荡唇】与【娇喘体质】！`,
      ],
      talents: [353, 355],
    },
    4: {
      title: '【远征首领二阶觉醒 / 超导攻城齐射】',
      lines: [
        `${name}揪紧你的衣袖，银色姬发式凌乱散开，紫眸里还留着回路过载后的迷糊劲。`,
        '校准完三倍敏感的人偶神经后，这位社恐魔导塔主把自身霍姆克鲁斯核心接进了魔城所有重型攻城器械。',
        '「别误会，本塔主只是顺手调了参数。」',
        `${name}的二阶位面权能【超导攻城齐射】正式觉醒（所有已购置攻城器械触发双重魔导齐射，带兵加成倍率×1.5），并获得了【C性向】与【易绝顶】！`,
      ],
      talents: [236, 354],
    },
    5: {
      title: '【远征首领二阶觉醒 / 世界树母胎】',
      lines: [
        `${name}头顶的翠绿嫩芽悄然绽出一朵绯红小花，空气中浮起温润的阳光花蜜与乳香，琥珀色眼眸弯得柔和。`,
        '借着你的魔力扎根魔城深处，这位三百岁的树精德鲁伊将整座要塞化作了滋养全军的丰饶林地。',
        '「根须已经和魔城连在一处了，累了就回来歇脚。」',
        `${name}的二阶位面权能【世界树母胎】正式觉醒（每半日全军额外恢复35%体力与气力，要塞减员惩罚减半），并获得了【母乳体质】与【雌性本能】！`,
      ],
      talents: [130, 358],
      perm_lactate: true,
    },
    6: {
      title: '【远征首领二阶觉醒 / 狂热安可曲】',
      lines: [
        `${name}水蓝色双马尾散在枕畔，平日拿海豚音炫技的喉咙此刻染上微哑的余颤，却仍紧紧勾着你的肩颈。`,
        '收起浮夸的舞台架子后，塞壬歌姬把一族最核心的声波破甲战歌献给了她认定的头号听众。',
        '「安可曲往后只替魔王大人伴奏哦♪」',
        `${name}的二阶位面权能【狂热安可曲】正式觉醒（我方统帅会心一击率跃升至50%，暴击时震慑敌军使其反击伤害减半），并获得了【魔性媚音】与【接吻魔】！`,
      ],
      talents: [359, 371],
    },
    7: {
      title: '【远征首领二阶觉醒 / 不死血棺契约】',
      lines: [
        `${name}缩在披风阴影里，银白双螺旋卷发滑过脸颊，小虎牙轻抵你的唇角，急切地汲取着带魔力的津液。`,
        '这位天生晕血的血族女伯爵以深吻替代鲜血，在魔军统帅身上烙下了不灭的真祖血棺契约。',
        '「本伯爵认准了你，哪能让你的人随便死在外面。」',
        `${name}的二阶位面权能【不死血棺契约】正式觉醒（统帅濒死或气力归零时触发1次血棺替身吸取敌军2500HP满血复活），并获得了【精爱味觉】与【依存体质】！`,
      ],
      talents: [372, 382],
    },
    8: {
      title: '【远征首领二阶觉醒 / 龙血重装冲锋】',
      lines: [
        `一向冷硬的半龙女督军${name}单膝跪在榻前，覆着白鳞的龙尾却诚实地绕上你的腰侧，金眸沉静而灼热。`,
        '随着她依龙族古礼交出尾椎逆鳞的支配权，白龙脊的铁壁重甲化作了攻守一体的重装冲锋。',
        '「逆鳞交给你了。白龙脊铁骑只为阁下冲阵。」',
        `${name}的二阶位面权能【龙血重装冲锋】正式觉醒（遭遇战开战即将我方统帅60%防御力直接附加至攻击力面板），并获得了【B性向】与【雌性本能】！`,
      ],
      talents: [237, 358],
    },
    9: {
      title: '【远征首领二阶觉醒 / 苦修快感逆转】',
      lines: [
        `曾以严苛著称的炽天使审问官${name}跪伏在榻前，金发散乱，背后羽翼在剧烈的痛楚与颤栗中绷紧又软落。`,
        '她将苦修派的痛楚转嫁术式彻底改写，化作了令魔军愈战愈勇的背德加护。',
        '「一切伤痛皆是您的试炼，乌列尔领受了。」',
        `${name}的二阶位面权能【苦修快感逆转】正式觉醒（我方统帅受击免疫气力损伤，并将所受伤害的50%转化为自身额外攻击力），并获得了【受虐狂】与【极度受虐】！`,
      ],
      talents: [88, 373],
    },
    10: {
      title: '【远征首领二阶觉醒 / 诸神黄昏神格解放】',
      lines: [
        `独守星界英灵殿千年的半神女武神${name}放下了手中神枪，暗金长卷发铺过榻沿，金瞳不再疏离。`,
        '她以半神神格立下伴侣誓约，压制诸界的神代威权随之解封，化作庇佑魔城的军神加护。',
        '「总算等来折断本座神枪的人。这身神格归你了。」',
        `${name}的二阶位面权能【诸神黄昏/神格解放】正式觉醒（全军等级锁上限额外+50级，每半日全军自动获得魔王等级×8点战斗经验），并获得了【易绝顶】与【依存体质】！`,
      ],
      talents: [354, 382],
    },
  };
  return TABLE[stage] || null;
}

/**
 * 检定并触发指定专属角色的上位素质觉醒剧情
 * @param {number} cid 角色 ID
 * @returns {Promise<boolean>} 是否触发了觉醒
 */
async function check_unique_awakenings(cid) {
  if (!cid || cid <= 0) return false;
  const name = chara_callname(cid);
  const favor = cflag(cid, 2);
  const is_fallen = tal(cid, 85) || tal(cid, 76);

  // ── 31 琼（海边精灵圣殿圣女）──
  if (cid === 31) {
    if (!tal(31, 354) && (favor >= 1500 || mark(31, 2) >= 2 || exp(31, 2) >= 3)) {
      era.drawLine();
      era.print('【专属觉醒 / 圣痕融化】');
      era.print(`${name}扶着床沿缓缓跪坐下去，法衣前襟被冷汗打湿，蓝眸蒙上一层散不开的薄雾。`);
      era.print('她双手仍下意识并拢在胸前，默念到大海女神的祷词却在唇边断了气口。');
      era.print('「对不起，小腹实在绷不住……请您别看我。」');
      era.print(`接连不断的战栗彻底改写了这具克制已久的身体，${name}觉醒了【易绝顶】！`);
      set_tal(31, 354, 1);
      era.drawLine();
      await era.waitAnyKey();
      return true;
    }
    if (!tal(31, 372) && is_fallen && exp(31, 20) >= 10) {
      era.drawLine();
      era.print('【专属觉醒 / 圣女堕落】');
      era.print(`${name}仰起泛红的脸颊，喉间轻轻滚动了一下，将唇畔残留的温热咽了下去。`);
      era.print('曾在海边圣殿恪守净礼的精灵圣女，如今连擦拭嘴角的动作都透着几分舍不得。');
      era.print('「比圣殿的净水更让人安心……琼回不去了。」');
      era.print(`在亲密洗礼下，${name}觉醒了【精爱味觉】！`);
      set_tal(31, 372, 1);
      era.drawLine();
      await era.waitAnyKey();
      return true;
    }
  }

  // ── 32 普林希斯（古龙血脉皇女）──
  if (cid === 32) {
    if (!tal(32, 355) && (favor >= 1500 || mark(32, 1) >= 2 || exp(32, 2) >= 5)) {
      era.drawLine();
      era.print('【专属觉醒 / 龙姬娇啼】');
      era.print(`${name}偏过头咬住下唇，褐色颊侧泛起一层热意，头顶龙角${tal(32, 246) ? '与身后的龙尾' : ''}跟着轻轻发颤。`);
      era.print('她原本想照古龙规矩冷声撑住体面，喉间却先一步漏出一声压不住的低哑轻喘。');
      era.print('「角根别按了，龙血烧起来我收不住声。」');
      era.print(`即便理智仍在维持冷静，敏感的喉间却已诚实回应，${name}觉醒了【娇喘体质】！`);
      set_tal(32, 355, 1);
      era.drawLine();
      await era.waitAnyKey();
      return true;
    }
  }

  // ── 33 嘉德（天界下任主神候补 · 天使族）──
  if (cid === 33) {
    if (!tal(33, 373) && (mark(33, 3) >= 2 || exp(33, 30) >= 15 || mark(33, 1) >= 3)) {
      era.drawLine();
      era.print('【专属觉醒 / 神翼折服】');
      era.print(`钦定的下任主神候补${name}俯卧在榻上，粉发大波浪散落肩头，背后羽翼在严苛责弄下无力地垂在床沿。`);
      era.print('原本令她咬牙切齿的痛楚与压迫，反倒顺着敏感的翼根一路烧进骨缝。');
      era.print('「竟敢这样对本宫……别停，再用力点♪」');
      era.print(`高傲神威在被支配的震颤中彻底倒转，${name}觉醒了【受虐狂】与【极度受虐】！`);
      set_tal(33, 88, 1);
      set_tal(33, 373, 1);
      era.drawLine();
      await era.waitAnyKey();
      return true;
    }
  }

  // ── 35 菲娅（人间界王族年幼公主）──
  if (cid === 35) {
    if (!tal(35, 371) && (exp(35, 23) >= 15 || (favor >= 1000 && mark(35, 2) >= 1))) {
      era.drawLine();
      era.print('【专属觉醒 / 幼主索吻】');
      era.print(`${name}在与魔王热烈的唇舌交缠中呼吸急促，银发下的澄澈金眸泛起迷醉的水雾。`);
      era.print('被松开唇瓣的瞬间，这位年幼的人类王女不仅没有后退，反而娇憨地踮起脚尖环住魔王的脖颈，仰起通红的小嘴主动索吻。');
      era.print('「唔姆……魔王大人的亲吻……比皇宫里的蜂蜜糖还要甜……再亲菲娅一次，好不好嘛♪」');
      era.print(`在甘美唾液的缠绵中，${name}觉醒了【接吻魔】！`);
      set_tal(35, 371, 1);
      era.drawLine();
      await era.waitAnyKey();
      return true;
    }
    if (!tal(35, 354) && (favor >= 2000 || is_fallen)) {
      era.drawLine();
      era.print('【专属觉醒 / 魔力共鸣】');
      era.print(`${name}体内潜藏的王室魔导天赋在魔王的引导下与极乐快感产生共鸣，稚嫩雪白的每一寸肌肤都化为了敏感的接收器！`);
      era.print(`只要指尖划过敏锐的花蕾，${name}便带着甜腻的啼叫登上次次失神的绝顶巅峰！`);
      era.print(`${name}觉醒了【易绝顶】与【娇喘体质】！`);
      set_tal(35, 354, 1);
      set_tal(35, 355, 1);
      era.drawLine();
      await era.waitAnyKey();
      return true;
    }
  }

  // ── 17 玛奥（边境村落红发农家少女 · 村娘Ａ）──
  if (cid === 17) {
    if (!tal(17, 355) && favor >= 2000 && exp(17, 2) >= 3) {
      era.drawLine();
      era.print('【专属觉醒 / 傲娇融化】');
      era.print(`${name}攥紧你的衣摆不肯松手，红短发沾着薄汗贴在褐色颊侧，嘴上还在硬顶，呼吸却早乱了套。`);
      era.print('「呐，不许笑！心跳怎么吵成这样啊……」');
      era.print('平时最爱虚张声势的红发农家姑娘，此刻乖乖把额头抵在了你肩头。');
      era.print(`${name}收起了【虚张声势】与【刚强】的硬壳，觉醒了【娇喘体质】与【依存体质】！`);
      set_tal(17, 380, 0);
      set_tal(17, 12, 0);
      set_tal(17, 16, 0);
      set_tal(17, 11, 0);
      set_tal(17, 355, 1);
      set_tal(17, 382, 1);
      era.drawLine();
      await era.waitAnyKey();
      return true;
    }
  }

  // ── 24 莉莉（农家姐姐 · 村娘Ｂ）──
  if (cid === 24) {
    if (!tal(24, 356) && (favor >= 2000 || exp(24, 21) >= 20)) {
      era.drawLine();
      era.print('【专属觉醒 / 温柔献身】');
      era.print(`你抬手拂过她散落的红发发梢，${name}小麦色的脸颊染上一片暖红，原本紧绷的背脊慢慢软进你怀里。`);
      era.print('「只要能守在魔王大人身边，做什么都行。」');
      era.print(`${name}觉醒了【奉仕天性】、【雌性本能】与【依存体质】！`);
      set_tal(24, 356, 1);
      set_tal(24, 358, 1);
      set_tal(24, 382, 1);
      era.drawLine();
      await era.waitAnyKey();
      return true;
    }
  }

  // ── 20 金红桃（圣灵骑士北门统领）──
  if (cid === 20) {
    if (!tal(20, 354) && (favor >= 2500 || is_fallen)) {
      era.drawLine();
      era.print('【专属觉醒 / 欢愉至境】');
      era.print(`${name}慵懒地倚在你肩侧，金发凌乱垂落，眼角那颗泪痣在灯影下泛着湿润光泽。`);
      era.print('「啊啦啊啦，旧日那点体面全让你揉散了呢。」');
      era.print(`${name}觉醒了【易绝顶】、【精爱味觉】与【接吻魔】！`);
      set_tal(20, 354, 1);
      set_tal(20, 372, 1);
      set_tal(20, 371, 1);
      era.drawLine();
      await era.waitAnyKey();
      return true;
    }
  }

  // ── 21 银黑桃（圣灵骑士南门统领 · 银发女忍）──
  if (cid === 21) {
    if (!tal(21, 374) && (favor >= 2000 || exp(21, 32) >= 15)) {
      era.drawLine();
      era.print('【专属觉醒 / 暗影嗜虐】');
      era.print(`向来冷硬干脆的银发女忍${name}按住你的手腕，眼神亮得惊人，把忍众拿捏弱点的精准手法全用在了床榻之间。`);
      era.print('「别动，今晚换我来验验你的耐力。」');
      era.print(`${name}觉醒了【极度施虐】与【A性向】！`);
      set_tal(21, 374, 1);
      set_tal(21, 235, 1);
      era.drawLine();
      await era.waitAnyKey();
      return true;
    }
  }

  // ── 22 黑方片（圣灵骑士东门统领 · 大剑士）──
  if (cid === 22) {
    if (!tal(22, 236) && (favor >= 2000 || is_fallen)) {
      era.drawLine();
      era.print('【专属觉醒 / 坚甲融情】');
      era.print(`平日挥剑利落的大剑士${name}双膝发软地靠在榻沿，紧实的脊背微微起伏，偏过头不肯让你看她的脸。`);
      era.print('「少得意！我只是扛不住你老碰那里。」');
      era.print(`${name}觉醒了【C性向】与【雌性本能】！`);
      set_tal(22, 236, 1);
      set_tal(22, 358, 1);
      era.drawLine();
      await era.waitAnyKey();
      return true;
    }
  }

  // ── 23 白梅花（圣灵骑士西门统领 · 学者型魔法师）──
  if (cid === 23) {
    if (!tal(23, 373) && (favor >= 2000 || exp(23, 30) >= 15)) {
      era.drawLine();
      era.print('【专属觉醒 / 知性沉沦】');
      era.print(`栗发魔法学者${name}的镜片蒙上一层薄雾，呼吸急促得握不住手里的羽毛笔，却仍固执地仰头盯着你。`);
      era.print('「唔呼呼，魔王大人把人家的理论全推翻了呢。」');
      era.print(`${name}觉醒了【受虐狂】、【极度受虐】与【易绝顶】！`);
      set_tal(23, 88, 1);
      set_tal(23, 373, 1);
      set_tal(23, 354, 1);
      era.drawLine();
      await era.waitAnyKey();
      return true;
    }
  }

  // ── 34 葵希罗（狂王座下的满级抖S影武者替身）──
  if (cid === 34) {
    if (!tal(34, 356) && (favor >= 2000 || is_fallen || exp(34, 21) >= 20)) {
      era.drawLine();
      era.print('【专属觉醒 / 影偶生心】');
      era.print(`蓝发影武者${name}反手扣住你的肩，红眼里闪着危险又兴味盎然的光，唇角扬起一抹毫不遮掩的笑。`);
      era.print('「能把我硬按回去的怪物只有你一个。行，我认下你了。」');
      era.print(`${name}彻底认定了唯一的共犯与对手，觉醒了【奉仕天性】、【易绝顶】与【依存体质】！`);
      set_tal(34, 356, 1);
      set_tal(34, 354, 1);
      set_tal(34, 382, 1);
      era.drawLine();
      await era.waitAnyKey();
      return true;
    }
  }

  // ── 37 露露姆（四百九十八岁银发魅魔女仆长）──
  if (cid === 37) {
    if (!tal(37, 356) && (favor >= 1800 || exp(37, 21) >= 20 || exp(37, 2) >= 5)) {
      era.drawLine();
      era.print('【专属觉醒 / 旧约真髓】');
      era.print(`${name}跪坐在床沿替你理好衣襟，银色双马尾滑落肩前，身后的尾尖悄悄绕上你的手腕。`);
      era.print('独守空城四百九十八年写就的《魔王调教典》，如今终于在故主本人面前化作了切身本能。');
      era.print('「书上写得再细也比不上您亲自来。露露姆离不开您了♪」');
      era.print(`${name}觉醒了【奉仕天性】、【接吻魔】与【依存体质】！`);
      set_tal(37, 356, 1);
      set_tal(37, 371, 1);
      set_tal(37, 382, 1);
      era.drawLine();
      await era.waitAnyKey();
      return true;
    }
  }

  // ── 十阶异界远征位面首领（cflag:cid:9387 = 1..10）：二阶位面权能解放 & 上位素质觉醒 ──
  const boss_stage = cflag(cid, 9387);
  if (boss_stage >= 1 && boss_stage <= 10 && is_fallen && !cflag(cid, 9389)) {
    const cfg = build_boss_awaken_entry(boss_stage, name);
    if (cfg) {
      era.drawLine();
      era.print(cfg.title);
      for (const line of cfg.lines) {
        era.print(line);
      }
      for (const tid of cfg.talents) {
        set_tal(cid, tid, 1);
      }
      if (cfg.perm_lactate) {
        era.set(`cflag:${cid}:9342`, 1);
      }
      era.set(`cflag:${cid}:9389`, 1);
      call_handler('ach:codex_boss_awaken', boss_stage);
      era.drawLine();
      await era.waitAnyKey();
      return true;
    }
  }

  return false;
}

/**
 * 遍历全队检测觉醒
 */
async function check_unique_awakenings_all() {
  const added = era.getAddedCharacters();
  for (const cid of added) {
    if ([17, 20, 21, 22, 23, 24, 31, 32, 33, 34, 35, 37].includes(cid) || cflag(cid, 9387) >= 1) {
      await check_unique_awakenings(cid);
    }
  }
}

/**
 * 供【万界回想屋 · 霸业编年史】无损回放指定远征首领的二阶位面真名解放演出
 * @param {number} stage 1..10
 * @param {string} [custom_name]
 */
function get_boss_awaken_theater(stage, custom_name) {
  const DEFAULT_NAMES = {
    1: '白露', 2: '克拉拉', 3: '奈菲尔', 4: '薇薇安', 5: '椿',
    6: '梅露辛', 7: '伊丽莎白', 8: '赫尔薇尔', 9: '乌列尔', 10: '阿斯托莉亚',
  };
  const name = custom_name || DEFAULT_NAMES[stage] || '位面首领';
  return build_boss_awaken_entry(stage, name);
}

module.exports = {
  check_unique_awakenings,
  check_unique_awakenings_all,
  get_boss_awaken_theater,
};
