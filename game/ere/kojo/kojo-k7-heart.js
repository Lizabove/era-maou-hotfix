/* eslint-disable no-irregular-whitespace, no-dupe-else-if */
/**
 * @file 金红桃口上 K7：EVENTTRAIN 存在标志 + 主体（issue #238）。
 *
 * == 简易助手口上（NO:ASSI 直判） ==
 *
 * 三名可对话助手按 NO:ASSI 直接判角色号（21 银黑桃 / 22 黑方片 /
 * 23 白梅花，白梅花另有 TALENT:ASSI:121 检查），各自 CFLAG:202/203/204
 * 三阶（初次 → 爱或淫乱单条 → 双线合流）。黑方片「二回目以降
 * （CFLAG:203==2 && FLAG:7==2）」分支结尾不写 return：emit 不消费事件
 * 处理器的返回值（registry.js 只暂存 BeginSignal），与其余同构分支的
 * 显式 return 1 输出相同。
 *
 * == 文本内嵌三目与插值（转换时未识别，人工修复） ==
 *
 * 「TIME == 0 ? 今日 # 今夜」与「RAND:2 == 0 ? 菊花 # 小穴」
 * （另有一处整句三目）是旧引擎文本内嵌三目记号，按原样保留、运行时
 * 当文本输出。`{CFLAG:10}` 同款：FORM 字符串内的数值插值同样未转换。
 * TIME 取 era_flag.time（0=上午/1=下午，page-main-menu.js 先例）。
 */

'use strict';
const { maybe_opener } = require('#/kojo/openers');
const { is_assiplay, player_rod_mode } = require('#/kojo/player-anatomy');
const P2C_SEEN = new Map();
function pick_p2c_branch(key, rand_n, altCount) {
  // 50% 权重走 0（保留原版 ERB 经典句），50% 权重均分给新增的 1..altCount 变体，且防连续抽中同一分支
  const last = P2C_SEEN.get(key) || -1;
  let pick = rand_n(100) < 50 ? 0 : 1 + rand_n(altCount);
  if (pick === last && altCount >= 1) {
    pick = pick === 0 ? 1 + rand_n(altCount) : (altCount > 1 ? 1 + ((pick) % altCount) : 0);
  }
  P2C_SEEN.set(key, pick);
  return pick;
}

const target = { lazy: true };

const era = require('#/era-electron');
const { try_play_setpiece: try_play_k7_setpiece } = require('#/kojo/kojo-k7-setpieces');
const { is_fallen } = require('#/kojo/kojo-fallen');
const { sell_maturo_k0 } = require('#/system/stronghold/sell-maturo');
const { on, TIER } = require('#/system/event/registry');
const era_flag = require('#/era-utils/era-flag');
const { PALAMLV } = require('#/era-utils/palam-level');
const {
  kojo_append_after_family,
  kojo_message_com_family,
  self_kojo_family,
  kojo_message_palamcng_family,
  kojo_message_markcng_family,
  benki_koujo_family,
  enterenemy_koujo_family,
  dungeon_victory_family,
  dungeon_attack_family,
  ntr_koujo_family,
  exucution_koujo_family,
  museum_koujo_family,
  banishment_koujo_family,
  public_exucution_koujo_family,
  grotesque_koujo_family,
  gobi_koujo_family,
} = require('#/kojo/kojo-system');
const {
  gohoubi_after_koujo_family,
  osioski_koujo_family,
  gohoubi_request_koujo_family,
} = require('#/kojo/kojo-dungeon-after');
const {
  ryouzyoku_kojo_family,
  ryouzyoku_after_kojo_family,
} = require('#/kojo/kojo-dungeon-ravish');
const { heart, allow_legacy_resist_first, mark_first_played, has_body_gap } = require('#/kojo/kojo-text');
// 本项目新增 play（COM136–159）的 K7（金红桃）专属口上。见该模块文件头。
const { kojo_newplay_7 } = require('#/kojo/kojo-newplay-k7');
const {
  kojo_thicken_7,
  kojo_append_after_7,
} = require('#/kojo/kojo-k7-thicken');
const { peek_aftertrain_s } = require('#/event/event-aftertrain');
const { chara } = require('#/facade/chara'); // 【2026-10-22】169 分支要 kojo.自己扒开后穴（cflag:340）的门面访问器
const { game } = require('#/facade/game');
const { chara_callname, chara_name } = require('#/utils/callname-utils');
const { piercing_state } = require('#/system/train/piercing-state');

/** 读未声明的序号返回 undefined 而非 0（#13），口上条件一律 || 0 保底处理 */
const era0 = (k) => era.get(k) || 0;
/** RAND:N 的默认随机源（本文件的 on() 事件处理器不经分发注入 rand） */
const rand_n = (n) => Math.floor(Math.random() * n);
/** MASTER 恒为角色 0（K1 kojo-k1-confident.js 同款先例） */
const MASTER = 0;

// EVENTTRAIN #PRI 档：存在标志 + 总开关补 0
on(
  'EVENTTRAIN',
  () => {
    game.kojo.口上存在_7 = 1; // FLAG:107 = 1（K7 口上存在标志）
    if (game.kojo.口上开关 === 0) {
      game.kojo.口上开关 = 2;
    }
  },
  TIER.PRI,
);

// EVENTEND #LATER 档：调教结束清存在标志
on(
  'EVENTEND',
  () => {
    game.kojo.口上存在_7 = 0;
  },
  TIER.LATER,
);

/**
 * EVENTTRAIN NORMAL 档：调教开始时的口上。
 *
 * 检查：FLAG:7 <= 0 跳过、TALENT:167 != 1 跳过；此后按
 * CFLAG:201 状态机推进：初调教（0）→ 魔族化仅一次（<5 且未魔族化）→
 * NTR 再捕获（>=1 && CFLAG:650==1）→ 屈服刻印 Lv1/2/3（各一次）→
 * 淫乱（含魔族化分支）→ 爱慕（含魔族化分支）→ 崩坏 → 简易助手分支
 * （TALENT:MASTER:122==0 或 ASSI<0 或无名助手 → K7_KOJO2）。
 */
on('EVENTTRAIN', async () => {
  if (era0('flag:7') <= 0) {
    return 0;
  }
  if (era0(`talent:${era_flag.target}:167`) != 1) {
    return 0;
  }

  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const player_name = chara_callname(era_flag.player); // %SAVESTR:PLAYER%
  const assi = era_flag.assi; // NO:ASSI（ere 角色 ID 直接对应）
  const assi_name = chara_callname(assi); // %SAVESTR:ASSI%

  // 初調教時 CFLAG:201
  if (era0(`cflag:${target}:201`) == 0) {
    era.drawLine();
    // 魔族
    if (era0(`talent:${target}:314`) == 9) {
      await era.printAndWait(
        `「呵、呵呵……嘛、就算变成了魔族，我也不会认输的……」`,
      );
      await era.printAndWait(
        `${player_name}为了让${target_name}更容易沦陷，把她扔进实验室进行了魔族化的改造。`,
      );
      await era.printAndWait(
        `${target_name}表面上看似很平静，实际上受到了难以置信的打击。`,
      );
      await era.printAndWait(
        `「哈、啊，混账魔王！啊、啊啊啊啊！一声招呼也不打就对我做出这种可恨的事情！你一定会后悔的！」`,
      );
      await era.printAndWait(
        `魔族的强韧肌肤，瞳孔也变成魔族的黄色，长出了尖尖的翅膀和尾巴～${target_name}的情绪和反应都基本上在预料中、改造完全成功了。`,
      );
      await era.printAndWait(
        `「什、什么啊！你在盯着看什么呢……？真让人恶心！离我远一点，不要靠近我……！」`,
      );
      era.set(`cflag:${target}:201`, 1);
      era.set(`cflag:${target}:370`, 1); // 魔族スイッチ１
    } else {
      // 人間
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「啊啦啊啦，终于来见我了吗？魔王」`);
      await era.printAndWait(`${target_name}轻哼一声，带着不屑从被窝里爬起来`);
      await era.printAndWait(
        `抓到她后都不让她洗澡，所以看起来有点脏兮兮的。尽管如此，漂亮的金发也让人感到美丽，这昏暗的监狱甚至也让人感到了高贵。闪闪发亮的眼中显示出坚定的目光，看向${player_name}。`,
      );
      await era.printAndWait(
        `「关于你抓到的那些勇者变成什么样……以前只是听说过一些传闻罢了」`,
      );
      await era.printAndWait(`「而实际上变成什么样子了……现在也亲眼确认了」`);
      await era.printAndWait(
        `是在说抓住${target_name}的${player_name}麾下仆从之事吧，然后${target_name}吞了吞口水。吞口水的声音连这边都能听得到。`,
      );
      await era.printAndWait(
        `${target_name}深深吸了一口气，用呼喊般的口气，对${player_name}大声的宣告了。`,
      );
      await era.printAndWait(
        `「如果觉得吾像是那种……奴隶……最低级的家伙、被消遣的那种差劲的东西，那就大错特错了！吾绝对不会向你屈服的！」`,
      );
      await era.printAndWait(
        `思量着方才刺耳的宣言。${player_name}皱起了眉头。而${target_name}露出一副满不在乎的神气样子。`,
      );
      await era.print('');
      await era.printAndWait(
        `然而过去也有数不清的勇者说过这句话，${player_name}感到了强烈的即视感。`,
      );
      await era.printAndWait(
        `${target_name}这个小妞还想负隅顽抗、${player_name}可以大展身手随心所欲的用自己喜欢的方法开发了，她的命运已经被决定了。`,
      );
      await era.printAndWait(
        `考虑着那样的事${player_name}的嘴角露出了愉悦的笑容。调教开始……`,
      );
    }
    era.set(`cflag:${target}:201`, 1);
    await era.print('');
    await era.printAndWait(
      `话说回来${target_name}的人物简介那里似乎写着「初体验的对象：狂王」的样子。`,
    );
    await era.printAndWait(
      `关于这一点，经过盘问和暗访后得知，她好像是狂王的爱人。`,
    );
    await era.printAndWait(
      `这真是越来越让人感到愉悦了，把狂王的东西夺走竭尽凌辱，只是想象一下就感觉心中雀跃不已。`,
    );
    await era.printAndWait(
      `夺走那颗心让她变成自己的爱人，或者叫怪物去侵袭她，让她怀上野兽的孩子也不错吧。`,
    );
    await era.printAndWait(
      `索性把狂王的恋人给变成只会享乐的母猪，这样也蛮不错的……`,
    );
    return 1;
  } else if (
    // 魔族化（１回のみ）初回調教後魔族化、陥落前
    era0(`cflag:${target}:201`) < 5 &&
    era0(`cflag:${target}:370`) == 0 &&
    era0(`talent:${target}:314`) == 9 &&
    era0(`talent:${target}:85`) == 0 &&
    era0(`talent:${target}:76`) == 0
  ) {
    await era.printAndWait(`「竟然……竟然把我变成魔族什么的！」`);
    await era.printAndWait(
      `${player_name}为了让${target_name}方便陷落，把她推进实验室进行了魔族化改造。`,
    );
    await era.printAndWait(
      `${target_name}表面上看似很平静，实际上受到了难以置信的打击。`,
    );
    await era.printAndWait(
      `「把我变成肮脏的魔族会让你感到满足？差劲！那个恶心的笑……真让人厌恶」`,
    );
    await era.printAndWait(
      `魔族的强韧肌肤，瞳孔也变成魔族的黄色，长出了尖尖的翅膀和尾巴${target_name}的情绪和反应基本上在预料中、改造完全成功了。`,
    );
    await era.printAndWait(
      `「啊……要是这种姿态被狂王大人看见的话……已经想去死了啦……！」`,
    );
    await era.printAndWait(
      `令人吃惊${target_name}好像还有逃出去的意志和企图。${player_name}似乎感到很有趣，带着微笑开始了调教……`,
    );
    era.set(`cflag:${target}:370`, 2); // 魔族スイッチ２
    return 1;
  } else if (
    era0(`cflag:${target}:201`) >= 1 &&
    era0(`cflag:${target}:650`) == 1
  ) {
    // NTR再捕獲
    era.drawLine();
    if (era0(`talent:${target}:85`)) {
      // 爱慕
      await era.printAndWait(
        `「啊、魔王大人……哇、我……又像以前那样对您刀剑相向了啊……您、请您原谅……」`,
      );
      await era.printAndWait(`${target_name}把头贴在地面上下跪请罪`);
      await era.printAndWait(
        `「不仅是这样，身体也又接受了狂王……那样……那样的事情……对不起、对不起……」`,
      );
      await era.printAndWait(
        `不停地道歉，非常惶恐。只是把手放在${target_name}的肩上，也吓得她身躯一震。`,
      );
      await era.printAndWait(`「您、您能原谅我吗！……万分感谢！万分感谢！」`);
      await era.printAndWait(
        `${target_name}抬起头，涕泪涟涟把美丽的脸庞都弄难看了。${player_name}一边苦笑着一边帮她拭去脸上的脏污。`,
      );
      await era.printAndWait(
        `不过因为全身上下都是狂王遗留的秽物，${target_name}身体的清洗是必须要做的……`,
      );
      era.set(`cflag:${target}:650`, 0); // NTRスイッチ解除
    } else if (era0(`talent:${target}:76`)) {
      // 淫乱
      await era.printAndWait(`「啊呼……嗨嗨、魔王大人啊……我回来了哦♪」`);
      await era.printAndWait(
        `${target_name}一边打着呵欠，一边冲${player_name}随意的打着招呼、毫不客气。`,
      );
      await era.printAndWait(`「我还被魔王大人宠爱着嘛～～？」`);
      await era.printAndWait(
        `明明整个身体都被狂王狠狠的侵犯凌辱了，还对着${player_name}扭捏献媚。让${player_name}不由得叹了口气。`,
      );
      await era.printAndWait(
        `「现在我又变回魔王大人的专用小穴奴隶啦……像以前那样侵犯我吧～${heart(1)}」`,
      );
      era.set(`cflag:${target}:650`, 0); // NTRスイッチ解除
    } else {
      await era.printAndWait(
        `「哈啊……又被你抓住了啊、真是失策……诶？你看了那个水晶球？」`,
      );
      await era.printAndWait(`${target_name}的脸唰的红了。`);
      await era.printAndWait(
        `「嘛！嘛！怎么回事嘛！明明约定说不会让别人看见那个水晶球的内容！」`,
      );
      await era.printAndWait(
        `「……哎呀、你那个表情是什么嘛？在抱怨我和狂王大人「爱的记忆」吗？哎呀、要惩罚我吗……」`,
      );
      await era.printAndWait(`${target_name}难为情的开始了调教……`);
      era.set(`cflag:${target}:650`, 0); // NTRスイッチ解除
    }
    return 1;
  } else if (era0(`cflag:${target}:201`) < 2 && era0(`mark:${target}:2`) == 1) {
    // 屈服刻印Lv1
    era.drawLine();
    await era.printAndWait(`「呵呵……你的手段差劲透了……真叫人失望」`);
    await era.printAndWait(
      `虽然在上次调教受到了屈辱的对待，不过${target_name}比想象中的更能忍受嘛。`,
    );
    await era.printAndWait(`「和狂王大人的技术没得比啦，你」`);
    await era.printAndWait(`时间还有的是、为了让这个小妞更屈服，继续调教吧……`);
    era.set(`cflag:${target}:201`, 2);
    return 1;
  } else if (era0(`cflag:${target}:201`) < 3 && era0(`mark:${target}:2`) == 2) {
    // 屈服刻印Lv2
    era.drawLine();
    await era.printAndWait(`「呵呵……又来了……调教我就让你那么乐在其中吗？」`);
    await era.printAndWait(
      `${target_name}露出厌烦的样子皱着眉，瞪着${player_name}`,
    );
    await era.printAndWait(
      `「上次的调教，好像有谁很不成体统呢」，在${target_name}耳边低声私语，她的脸唰的红了。`,
    );
    await era.printAndWait(
      `「呼、你在开玩笑吧！和你做那种事只会感觉到恶心而已！」`,
    );
    await era.printAndWait(
      `${maybe_opener('lashes', target, 0.15)}「啊啊啊……真想早点从这里逃走，回到狂王大人温暖的怀抱里去，那才叫心情舒畅！」`,
    );
    era.set(`cflag:${target}:201`, 3);
    return 1;
  } else if (
    era0(`cflag:${target}:201`) < 4 &&
    era0(`mark:${target}:2`) == 3 &&
    era0(`talent:${target}:85`) == 0
  ) {
    // 屈服刻印Lv3
    era.drawLine();
    await era.printAndWait(`「不要……已、已经不想再来这里了……」`);
    await era.printAndWait(
      `${target_name}面容十分憔悴，仅仅看到${player_name}的脸就已经害怕的后退了`,
    );
    await era.printAndWait(
      `${player_name}嘲笑着她的样子，命令${target_name}脱光衣服，金红桃艰难的鼓起一点勇气瞪着你。`,
    );
    await era.printAndWait(
      `「那样的行为算是什么。这种事情……应该是和喜欢的人在一起，被喜欢的人温柔对待的事！你离我远点！」`,
    );
    await era.printAndWait(
      `${player_name}扭着${target_name}的胳膊强行用舌头撬开她的嘴唇、她一边胆怯着反抗，一边感受这滋味。`,
    );
    await era.printAndWait(
      `「不要！这样的……不承认……不会承认……啊啊啊……快点……放开……真是……啊啊！」`,
    );
    await era.printAndWait(
      `${target_name}被压住双手，强行推到在床上。身体感到疼痛，发出了喘息声。`,
    );
    await era.printAndWait(`「啊啊，救救我……狂王大人……啊啊……啊……」`);
    era.set(`cflag:${target}:201`, 4);
    return 1;
  } else if (
    era0(`cflag:${target}:201`) < 5 &&
    era0(`talent:${target}:85`) == 0 &&
    era0(`talent:${target}:76`) == 1 &&
    era0(`talent:${target}:314`) != 9
  ) {
    // 淫乱
    era.drawLine();
    await era.printAndWait(
      `${target_name}慵懒的披着单薄的床单坐在床上，向${player_name}打招呼了。`,
    );
    const visit_count = era0(`cflag:${target}:10`); // CFLAG:TARGET:10 = 会面次数
    await era.printAndWait(
      `「又来了啊……像这样和我见面……嗯，已经${visit_count}次了呢」`,
    );
    await era.printAndWait(
      `${target_name}无法控制嘴角的笑意，像个小女孩一样哧哧的笑了起来。`,
    );
    await era.printAndWait(`「呐……我……更想在你的怀抱里呢……啊哈……${heart(1)}」`);
    await era.printAndWait(
      `${target_name}用舌头舔着嘴唇，做出了妓女一样明显欲求不满的动作，向${player_name}靠近了。`,
    );
    await era.printAndWait(
      `光是掀开床单一股萎靡的淫臭气味就散发了出来、大概是在${player_name}还没有来的时候自慰了很多次。`,
    );
    await era.printAndWait(`「脑袋里已经……无时无刻不在想着做爱了……${heart(1)}」`);
    if (era0(`talent:${target}:0`) == 1) {
      await era.printAndWait(`嘴唇碰在一起的那一瞬间，她像是被烫到一样缩了一下肩膀。`);
      await era.printAndWait(`「即便如此，居然让我特意变成处女……你这个人……」`);
      await era.printAndWait(`${target_name}有点难为情`);
    }
    era.set(`cflag:${target}:201`, 5);
    return 1;
  } else if (
    era0(`talent:${target}:314`) == 9 &&
    era0(`cflag:${target}:201`) < 6 &&
    era0(`talent:${target}:85`) == 0 &&
    era0(`talent:${target}:76`) == 1
  ) {
    // 淫乱+魔族化
    era.drawLine();
    if (era0(`cflag:${target}:370`) == 1) {
      // 調教前から魔族
      await era.printAndWait(
        `${player_name}进入房间、感觉就像是进到了什么魅魔的巢穴一样。`,
      );
      await era.printAndWait(`「啊哈……是魔王大人啊……${heart(1)}」`);
      await era.printAndWait(
        `${target_name}好像不知不觉释放出了淫魔的魔力，粉红色的瘴气聚集到了肉眼能观测到的浓度。`,
      );
      await era.printAndWait(
        `「求求您快来侵犯我……脑子里已经一塌糊涂了……已经没有肉棒就活不下去了……」`,
      );
      await era.printAndWait(
        `从魔族的瞳孔中扑簌扑簌，流下大颗的眼泪，意外的看到了金红桃发情到丧失理智的样子。`,
      );
      await era.printAndWait(
        `现在${target_name}说想要被男人干什么，这也是字面意思吧，真是完全落陷了${player_name}脸上露出了难抑的笑容。`,
      );
      await era.printAndWait(
        `误解了那个笑容的意思，${target_name}马上饥渴的扑了过来`,
      );
      await era.printAndWait(
        `「啊啊……我的小穴啊……好难受啊……请快来……快来侵犯我${heart(1)}」`,
      );
      era.set(`cflag:${target}:201`, 6);
      return 1;
    } else if (era0(`cflag:${target}:370`) == 2) {
      // 初回調教後に魔族
      await era.printAndWait(
        `${player_name}进入房间、感觉就像是进到了什么魅魔的巢穴一样。`,
      );
      await era.printAndWait(`「啊哈……是魔王大人啊……${heart(1)}」`);
      await era.printAndWait(
        `${target_name}好像不知不觉释放出了淫魔的魔力，粉红色的瘴气到了肉眼能察觉到的浓度。`,
      );
      await era.printAndWait(
        `「快来侵犯我……脑子里已经一塌糊涂了……已经没有肉棒就活不下去了……」`,
      );
      await era.printAndWait(
        `从魔族的瞳孔中扑簌扑簌，流下大颗的眼泪，看到了金红桃发情到丧失理智的样子。`,
      );
      await era.printAndWait(
        `现在${target_name}说想要被男人干什么这也是字面意思吧，真是完全落陷了，${player_name}脸上露出了笑容。`,
      );
      await era.printAndWait(
        `误解了那个笑容的意思${target_name}马上饥渴的扑了过来`,
      );
      await era.printAndWait(
        `「啊啊……我的小穴啊……好难受啊……请快来……快来侵犯我${heart(1)}」`,
      );
      era.set(`cflag:${target}:201`, 6);
      return 1;
    } else {
      // 陥落後に魔族
      await era.printAndWait(
        `「嗯……呼……唔……啊哈……魔、魔王大人……欢迎光临${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}不久前被改造成了魔族，变得随心所欲、现在正用魔族的尾巴卖力的自慰着。`,
      );
      await era.printAndWait(
        `并没有直接的插进去，而是用尾巴巧妙又激烈的刺激着小穴。沉浸在快感中，连身上的羽毛都一颤一颤的很有感觉。`,
      );
      await era.printAndWait(
        `「真是的……啊啊……差点……咿、咿呀……啊啊啊真是……哈……要去了……啊啊啊啊${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}淫魔一般的魔力在房间里漂浮扩散着，这是她发情过度而产生的魔力。`,
      );
      await era.printAndWait(
        `「我……已经准备好了……所以……快……快来干我……${heart(1)}」`,
      );
      era.set(`cflag:${target}:201`, 6);
      return 1;
    }
  } else if (
    era0(`cflag:${target}:201`) < 7 &&
    era0(`talent:${target}:85`) == 1 &&
    era0(`talent:${target}:314`) != 9 &&
    era0(`talent:${target}:76`) == 0
  ) {
    // 爱慕（忠誠を誓うように、服従気味）
    era.drawLine();
    await era.printAndWait(
      `「啊啊……魔王大人……我${target_name}向您宣誓永远效忠……」`,
    );
    await era.printAndWait(
      `${target_name}到现在为止受到了各种残酷的调教，终于坚持不住，对${player_name}完全屈服了。`,
    );
    await era.printAndWait(`用着下仆一样的口吻、趴着亲吻着${player_name}的脚`);
    await era.printAndWait(
      `「从今天开始我就是魔王大人的下仆了……请随您喜欢使用我吧……${heart(1)}」`,
    );
    await era.printAndWait(`抬起头来，一脸陶醉的表情。${target_name}迷失了。`);
    await era.printAndWait(`宣誓结束之后，房间里的空气忽然松了下来。`);
    await era.printAndWait(
      `「诶？狂王……大人？哎呀呀、讨厌啦，我的主人只有魔王大人一个人啦」`,
    );
    if (era0(`talent:${target}:0`) == 1) {
      await era.printAndWait(
        `${target_name}的瞳孔，现在能看到的东西，已经只有${player_name}了。`,
      );
      await era.printAndWait(`「还特意去修复了处女膜什么的……真是……好难为情啊」`);
      await era.printAndWait(`${target_name}像少女一样难为情的害羞呢`);
    } else {
      await era.printAndWait(
        `${target_name}那个瞳孔能看到的东西，已经只有${player_name}了。`,
      );
    }
    era.set(`cflag:${target}:201`, 7);
    return 1;
  } else if (
    era0(`talent:${target}:314`) == 9 &&
    era0(`cflag:${target}:201`) < 8 &&
    era0(`talent:${target}:85`) == 1 &&
    era0(`talent:${target}:76`) == 0
  ) {
    // 爱慕+魔族化
    era.drawLine();
    if (era0(`cflag:${target}:370`) == 1) {
      // 調教前から魔族
      await era.printAndWait(`「啊、魔王……大人……哇、我……」`);
      await era.printAndWait(
        `${target_name}呼吸急促红着脸等待着。样子有点奇怪。`,
      );
      await era.printAndWait(
        `「已经被改造成魔族的我……我已经不能回到狂王大人、家……那里去了……不、不想回去了……」`,
      );
      await era.printAndWait(
        `「我已经是魔王大人的东西了……不管做什么都可以……请让我留在魔王大人这里吧……」`,
      );
      await era.printAndWait(
        `原本令人吃惊的近乎高傲的自尊心，已经全部舍弃了。${target_name}从床上爬着下来，一直到${player_name}的脚下才停了下来。`,
      );
      await era.printAndWait(
        `「多么羞耻的调教都无所谓，什么样的命令也没关系，请把我作为忠实的仆人随意使用吧……！」`,
      );
      await era.printAndWait(
        `${target_name}不知所措的样子让人感到十分可怜。${player_name}微笑着在她的头上标记了绝度服从的刻印。`,
      );
      await era.printAndWait(
        `「啊……谢谢、谢谢……我余生都是魔王大人的东西……${heart(1)}」`,
      );
      era.set(`cflag:${target}:201`, 8);
      return 1;
    } else if (era0(`cflag:${target}:370`) == 2) {
      // 調教後に魔族
      await era.printAndWait(`「啊、魔王……大人……哇、我……」`);
      await era.printAndWait(
        `${target_name}呼吸急促红着脸等待着。样子有点奇怪。`,
      );
      await era.printAndWait(
        `「不但身体沾满污秽，还被改造成了魔族……我已经不能回到狂王大人、家……那里去了……不、不想回去了……」`,
      );
      await era.printAndWait(
        `「我已经是魔王大人的东西了……不管做什么都可以……请让我留在魔王大人这里吧……」`,
      );
      await era.printAndWait(
        `原本令人吃惊的近乎高傲的自尊心，已经全部舍弃了。${target_name}从床上爬着下来，一直到${player_name}的脚前停了下来。`,
      );
      await era.printAndWait(
        `「多么羞耻的调教都无所谓，什么样的命令也没关系，请把我作为忠实的仆人随意使用吧……！」`,
      );
      await era.printAndWait(
        `${target_name}不知所措的样子让人感到十分可怜。${player_name}微笑着在她的头上标记了绝度服从的刻印。`,
      );
      await era.printAndWait(
        `「啊……谢谢谢谢……我的余生都是魔王大人的东西……${heart(1)}」`,
      );
      era.set(`cflag:${target}:201`, 8);
      return 1;
    } else {
      // 陥落後に魔族
      await era.printAndWait(
        `「魔王大人啊……当一个魔族真是快乐的让人停不下来啊♪」`,
      );
      await era.printAndWait(
        `${target_name}发出呻吟般娇艳欲滴的声音，慢慢的靠向${player_name}。比起平时，现在她的样子怪怪的。`,
      );
      await era.printAndWait(
        `「今后也会全心全意的为魔王大人服务${heart(1)} 总之今天嘛……让我好好的侍奉您吧${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}尾巴像是小狗一样来回摇晃着，背翼也像是要展翅高飞一样，明显的感到愉悦。`,
      );
      await era.printAndWait(
        `「啊……在交合中感觉身心都和魔王大人在一起了呢……」`,
      );
      await era.printAndWait(`……总之今天${target_name}变得怪怪的……`);
      era.set(`cflag:${target}:201`, 8);
      return 1;
    }
  } else if (
    era0(`talent:${target}:9`) == 1 &&
    era0(`cflag:${target}:201`) < 9
  ) {
    // 崩坏
    era.drawLine();
    await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「呼啊……啊……啊啊……」`);
    await era.printAndWait(`真是够了${target_name}精神完完全全的崩溃了。`);
    await era.printAndWait(
      `不管是和她搭话、摇晃肩膀还是殴打她，都没有一点反应……`,
    );
    era.set(`cflag:${target}:201`, 9);
    return 1;
  } else if (era0(`talent:${target}:9`) == 1) {
    // 崩坏してたら二回目以降へ飛ぶ
    return k7_kojo2(); // CALL K7_KOJO2
  } else if (assi < 0) {
    // 助手の有無をチェック（いない場合は二回目以降へ飛ぶ）
    return k7_kojo2(); // CALL K7_KOJO2
  } else if (era0(`talent:0:122`) == 0) {
    // 你が男じゃなかったら二回目以降（MASTER 恒角色 0）
    return k7_kojo2(); // CALL K7_KOJO2
  } else if (assi == 21) {
    // 助手银黑桃
    era.drawLine();
    if (era0(`cflag:${target}:202`) == 0) {
      // 初めて
      if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`cflag:${target}:201`) >= 5
      ) {
        await era.printAndWait(
          `「啊啊啊……真是够了，被你看到了我这个样子……啊嗯……唔、我该怎么办……？」`,
        );
        await era.printAndWait(
          `${assi_name}紧紧的抱住${target_name}，${player_name}完全阻止不了她们激烈的亲吻，交换唾液。`,
        );
        await era.printAndWait(
          `「真是够了！嗯哈……嗯呜呜……真是……为什么这样的事……嗯、啊、你怎么、喜欢这样啊……这、真让人为难！」`,
        );
        await era.printAndWait(
          `『嗯啊，${target_name}队长、虽然是在这里，但是我要向您告白……我一直都喜欢您』`,
        );
        await era.printAndWait(
          `${target_name}因为意想不到的告白，连耳根都红透了……`,
        );
        era.set(`cflag:${target}:202`, 2);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`cflag:${target}:201`) >= 5
      ) {
        await era.printAndWait(
          `「哎呀……你直到刚才都在被魔王大人的精液灌得满满的吧……表情真的好淫乱啊……哇、喂喂、突然抱住我什么的……真是够了？！」`,
        );
        await era.printAndWait(
          `${assi_name}紧紧的抱住${target_name}，${player_name}完全阻止不了她们激烈的亲吻，交换唾液。`,
        );
        await era.printAndWait(
          `「真是够了！呼唔……啾啾……唔啊哇哇哇……原来你喜欢百合诶、有点吃惊啊……诶？从前就一直喜欢我了？……呵呵，感觉还不错呗」`,
        );
        await era.printAndWait(
          `『${target_name}队长成了魔王大人的东西的话，不管是什么样的深渊，我都陪着队长一起堕落在其中吧』`,
        );
        await era.printAndWait(
          `${target_name}因为意想不到的告白，连耳根都红透了……`,
        );
        era.set(`cflag:${target}:202`, 2);
      } else {
        await era.printAndWait(
          `「哈？你居然投降了魔王军吗……居然还是那副姿态……真是够了！喂你做什么……快放开我！」`,
        );
        await era.printAndWait(
          `${assi_name}紧紧的抱住${target_name}，${player_name}完全阻止不了她激烈的亲吻。`,
        );
        await era.printAndWait(
          `「真是够了！嗯嗯啊咿呀！停、什么啊……嗯、很久以前就一直喜欢我了……？那、那是、说谎吧……」`,
        );
        await era.printAndWait(
          `『不是的！绝对不是谎言……我听说你被关押在这做俘虏，就一直在等待这个机会了』`,
        );
        await era.printAndWait(`『我一直爱着你』`);
        await era.printAndWait(
          `${target_name}因为意想不到的告白，受到了巨大的打击……`,
        );
        era.set(`cflag:${target}:202`, 1);
      }
      return 1;
    } else if (
      // 二回目以降（爱＆淫乱取得時，银黑桃→金红桃）
      // `CFLAG:202 == 1 && FLAG:7 == 2 && TALENT:85 == 1 || TALENT:76 == 1`
      // 同层混写：旧引擎的 && 与 || 同优先级、左结合，读作
      // `(三项 && ) || 淫乱`——`||` 之后没有 `&&`，两种读法同值（#517）。
      // 本文件另两处同形（202/203/204 三阶）。
      (era0(`cflag:${target}:202`) == 1 &&
        era0('flag:7') == 2 &&
        era0(`talent:${target}:85`) == 1) ||
      era0(`talent:${target}:76`) == 1
    ) {
      if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`『听说您已经变成魔王大人的奴隶了，笑♪』`);
        await era.printAndWait(
          `${target_name}陷落了，难看的匍匐在${player_name}的脚下。那个身姿，连${assi_name}也嘲弄着。`,
        );
        await era.printAndWait(`「讨厌……啊、请不要再看了……」`);
        await era.printAndWait(
          `『呵呵、我一点也不在乎、队长、尽情和您喜欢的魔王大人做爱吧』`,
        );
        await era.printAndWait(`「哎呀、这样好么？你不是一直爱着我吗？」`);
        await era.printAndWait(
          `『当然现在也爱队长啊、因为是魔王大人，所以同时爱着队长的话、完全没有问题！』`,
        );
        await era.printAndWait(
          `${target_name}露出了惊讶的表情。${player_name}大笑着看着这个难以理解的状况，享受着。`,
        );
        await era.printAndWait(`「我知道了，魔王大人希望这样的话也没关系」`);
        era.set(`cflag:${target}:202`, 2);
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `『虽然从魔王大人那里听说了相当有趣的事情，不过您的变化还真是大呢，队长』`,
        );
        await era.printAndWait(
          `「哎呀……${assi_name}嘛？呵呵……我现在是魔王大人的一只雌犬了，不过魔王大人允许的话，也可以给你抱一抱呢${heart(1)}」`,
        );
        await era.printAndWait(
          `「嗯哼哼、这次尝试和你用更淫乱的方法「亲吻」也不错呢～」`,
        );
        await era.printAndWait(
          `${target_name}露出了淫乱的微笑、过去那个身姿被彻底的改变了。${assi_name}只能苦笑。`,
        );
        await era.printAndWait(`『（这……也许这就是这个人的本性吧……）』`);
        era.set(`cflag:${target}:202`, 2);
      }
      return 1;
    } else if (era0(`cflag:${target}:202`) == 2 && era0('flag:7') == 2) {
      // 二回目以降
      if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「你的心情我是明白了，但是我是魔王大人的东西……哼、啊、不行呃……」`,
        );
        await era.printAndWait(
          `『放心吧，这是魔王大人允许的。啊～、果然队长您真是太可爱了……我……我已经忍不住了……！』`,
        );
        await era.printAndWait(
          `${target_name}被${assi_name}狠狠的拥抱着露出了困惑的表情……`,
        );
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「呵呵呵、你这么喜欢我的话……把我的身体弄得乱七八糟也没有关系哦${heart(1)}」`,
        );
        await era.printAndWait(
          `『${target_name}队长……哈哈、这样……这样淫乱的堕落了……！』`,
        );
        await era.printAndWait(
          `${target_name}张开双腿谄媚的淫乱姿态，让${assi_name}看着不禁躁动了起来……`,
        );
      }
      return 1;
    } else {
      await era.printAndWait(
        `「啊啊啊……唔、真、真的喜欢我的话……拜托手下留情吧……」`,
      );
      await era.printAndWait(
        `『哼哼哼、不要紧！我会用自己的全部技巧让您绝顶不断～♪』`,
      );
      await era.printAndWait(
        `虽然${target_name}发出恳求的声音、但这反而让${assi_name}越来越有干劲了……`,
      );
      return 1;
    }
  } else if (assi == 22) {
    // 助手黑方片
    era.drawLine();
    if (era0(`cflag:${target}:203`) == 0) {
      // 初めて
      if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`cflag:${target}:201`) >= 5
      ) {
        await era.printAndWait(
          `「你现在……也是魔王大人的东西了？……啊啊、总觉得有一点嫉妒呢」`,
        );
        await era.printAndWait(
          `言语不和啊，${player_name}在一旁站着观察着：${assi_name}冷冷的瞪着${target_name}。woooooow～～～了解她们的关系了`,
        );
        await era.printAndWait(
          `「不过，魔王大人最优秀的下仆不是你、而是我哦！」`,
        );
        await era.printAndWait(`『队长、你被魔王大人改变的也相当多呢……』`);
        await era.printAndWait(
          `一如既往的带着奇怪的高傲感和自尊心，大概${assi_name}因此稍微安心了一点（害羞）……`,
        );
        era.set(`cflag:${target}:203`, 2);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`cflag:${target}:201`) >= 5
      ) {
        await era.printAndWait(
          `「别一直抱着魔王大人不放啊……喂喂，你到底要和魔王大人来几次啊？！」`,
        );
        await era.printAndWait(
          `${target_name}看着曾经的同伴堕落的姿态，露出很开心的样子。`,
        );
        await era.printAndWait(
          `看着${assi_name}堕入淫乱的深渊，${target_name}也渐渐发情了，呼吸逐渐粗重了起来。`,
        );
        await era.printAndWait(
          `『啊啊、我在被魔王大人狠狠的侵犯……呼呼……已经离不开魔王大人的肉棒了${heart(1)}』`,
        );
        await era.printAndWait(
          `「你也相当……算啦，反正我也比较喜欢现在的你，没差啦」`,
        );
        era.set(`cflag:${target}:203`, 2);
      } else {
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「呵呵、你就是魔王的助手吗。那双手握着阴茎要比握着武器更适合你嘛」`,
        );
        await era.printAndWait(
          `${assi_name}的表情变得很恼怒，故意狠狠的用手揉弄着${target_name}的巨乳、在她耳边低语着什么。`,
        );
        await era.printAndWait(
          `「嗬咿呀！痛！痛死了！啊、说什么……？「你也会陷落」怎么可能？这种愚蠢的事情……！」`,
        );
        await era.printAndWait(
          `『我过去的队长啊、你马上就会知道了，你只不过是一只肮脏的雌犬』`,
        );
        await era.printAndWait(
          `${target_name}的视线对上黑方片，看到${assi_name}那双嗜虐的眼睛、不由得低头沉默了……`,
        );
        era.set(`cflag:${target}:203`, 1);
      }
      return 1;
    } else if (
      // 二回目以降（爱＆淫乱取得時）
      (era0(`cflag:${target}:203`) == 1 &&
        era0('flag:7') == 2 &&
        era0(`talent:${target}:85`) == 1) ||
      era0(`talent:${target}:76`) == 1
    ) {
      if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「啊、${assi_name}、诶、你也在魔王大人的……」`);
        await era.printAndWait(
          `『看吧，我当时说的话应验了吧、${target_name}队长』`,
        );
        await era.printAndWait(`「嗯？」`);
        await era.printAndWait(
          `听到意想不到的话，${target_name}瞬间凝固。然后恢复正常盯着${assi_name}。`,
        );
        await era.printAndWait(
          `『你也和我一样成为魔王大人的奴隶了，从现在开始就是魔王大人的亲卫队了哦♪』`,
        );
        await era.printAndWait(`「……这、应该说谢谢呢？」`);
        await era.printAndWait(
          `『呵呵、在床上的话就另当别论了，为了成为魔王大人最喜爱的奴隶我什么侍奉都会做的${heart(1)}』`,
        );
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「明白了，那就由魔王大人来决定谁侍奉的更好吧！${heart(1)}」`,
        );
        await era.printAndWait(`看来两个人之间缔结了新的友情……`);
        era.set(`cflag:${target}:203`, 2);
      } else if (era0(`talent:${target}:76`) == 1) {
        const time_word = era_flag.time === 0 ? '今日' : '今夜'; // TIME 三目
        await era.printAndWait(
          `「呼……${time_word}${assi_name}来和我一起玩3p吗？」`,
        );
        await era.printAndWait(
          `${target_name}露出一脸飘飘然的表情，跟${player_name}一起和${assi_name}打了招呼。`,
        );
        await era.printAndWait(
          `『啊啊、${target_name}、真是漂亮的表情。魔王大人已经看到你这副可爱的样子了吗？』`,
        );
        await era.printAndWait(
          `「嗯嗯、是的哦……不管是小穴还是肛门都已经稀里哗啦的湿透了哦${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}一边淫乱的笑着一边把手放在股间摩擦着。`,
        );
        await era.printAndWait(
          `『哎呀哎呀、${target_name}，今后我就承认你是魔王大人的淫穴队长吧♪』`,
        );
        await era.printAndWait(
          `「啊哈……淫穴队长……多么好听的名字呢${heart(1)} ……没问题啦，就交给我和我的小穴了${heart(1)}」`,
        );
        era.set(`cflag:${target}:203`, 2);
      }
      return 1;
    } else if (era0(`cflag:${target}:203`) == 2 && era0('flag:7') == 2) {
      // 二回目以降（结尾不写 return：emit 不消费处理器返回值，见文件头）
      if (era0(`talent:${target}:85`) == 1) {
        const time_word = era_flag.time === 0 ? '今日' : '今夜'; // TIME 三目
        await era.printAndWait(
          `「哎呀、${time_word}是三个人一起享受吧${heart(1)}」`,
        );
        await era.printAndWait(`『那么，首先让作为奴隶的我为魔王大人服务吧』`);
        await era.printAndWait(
          `${target_name}和${assi_name}对${player_name}作为奴隶的侍奉服务开始了……`,
        );
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「哈啊……来啊……${assi_name}。我快受不了了，一起来满满的灌注给我吧……${heart(1)}」`,
        );
        await era.printAndWait(
          `一边发出甜腻的献媚声音，${target_name}一边分开自己的身体诱惑着${assi_name}。`,
        );
        await era.printAndWait(
          `『哼哼哼、队长摆出这样的姿态真是无法拒绝的邀请啊～♪』`,
        );
      }
    } else {
      await era.printAndWait(
        `「比我弱小的家伙，不管对我做什么我都不会在意的……呼」`,
      );
      await era.printAndWait(
        `『是这样吗？被我做着这样的事，「弱小」？还在说着什么了不起的话啊、「队长」』`,
      );
      await era.printAndWait(
        `因为被挑衅了，${assi_name}抓住${target_name}的巨乳尽情的拧捏，${target_name}发出了痛苦的声音……`,
      );
      return 1;
    }
  } else if (assi == 23) {
    // 助手白梅花
    if (era0(`talent:${assi}:121`) == 0) {
      return 0;
    }
    era.drawLine();
    if (era0(`cflag:${target}:204`) == 0) {
      // 初めて
      if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`cflag:${target}:201`) >= 5
      ) {
        await era.printAndWait(
          `${maybe_opener('gaze', target, 0.15)}「你也被魔王大人疼爱着么……是那股间东西的原因吗？」`,
        );
        await era.printAndWait(
          `『嗯～～～魔王大人非常喜欢这淫乱的东西呢，一直被充分的疼爱着呢♪』`,
        );
        await era.printAndWait(
          `${target_name}的语调中有着明显的嫉妒情绪，随着${assi_name}股间耷拉着的阴茎和淫乱的话语，下体逐渐变湿润了。`,
        );
        const time_word = era_flag.time === 0 ? '今日' : '今夜'; // TIME 三目
        await era.printAndWait(
          `「${time_word}既然你被魔王大人疼爱着的话……嘛，也罢，没关系……」`,
        );
        await era.printAndWait(
          `但是${target_name}的眼睛已经不能从${assi_name}的阴茎移开了。`,
        );
        era.set(`cflag:${target}:204`, 2);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`cflag:${target}:201`) >= 5
      ) {
        await era.printAndWait(
          `「你也变成魔王大人的肉欲玩具了吗……啊呀、那个可爱的阴茎能让魔王大人满足么？」`,
        );
        await era.printAndWait(
          `『呼呼呼、那是我和魔王大人两个人的秘密哦、${target_name}队长♪』`,
        );
        await era.printAndWait(
          `「虽然从圣灵堡垒的某处偶然听到了你是扶她的消息，没想到能在这种地方「品尝」到扶她的滋味……♪」`,
        );
        await era.printAndWait(
          `${target_name}看着${assi_name}的阴茎变得兴奋起来了。`,
        );
        await era.printAndWait(
          `${target_name}想到今后会被${assi_name}的阴茎侵犯，说不定是满怀期待呢……`,
        );
        era.set(`cflag:${target}:204`, 2);
      } else {
        await era.printAndWait(
          `「什么啊、你居然在这里取悦魔王？${assi_name}！以前就觉得你奇怪了，没想到是这样的人！」`,
        );
        await era.printAndWait(
          `${target_name}因为旧部下的背叛，信念和声音都不禁动摇了。${assi_name}哎呀着耸了耸肩，用裤裆里的东西压在了${target_name}的身体上。`,
        );
        await era.printAndWait(
          `「唔嗷！扶、扶她……？虽然在狂王大人那里听说了，没想到真的是这样……诶？这样的话……啊、放肆……你在做什么……？」`,
        );
        await era.printAndWait(
          `『没想到、呵呵，${target_name}队长会变成犯人这种事情我也没有想过呢，不过没关系，让我带队长前往愉悦的天国吧♪』`,
        );
        await era.printAndWait(
          `${target_name}的面色变得铁青、今后会发出怎样的悲鸣呢？真令人期待……`,
        );
        era.set(`cflag:${target}:204`, 1);
      }
      return 1;
    } else if (
      // 二回目以降（爱＆淫乱取得時）
      (era0(`cflag:${target}:204`) == 1 &&
        era0('flag:7') == 2 &&
        era0(`talent:${target}:85`) == 1) ||
      era0(`talent:${target}:76`) == 1
    ) {
      if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `『队长也成为魔王大人的东西了呢。呼呼呼、做为纪念就在魔王大人面前侵犯你好了${heart(1)}』`,
        );
        await era.printAndWait(`「不、不要……那样的话我会因羞耻而死的」`);
        await era.printAndWait(
          `『都到现在了还在说什么呢？在魔王大人面前被我侵犯那么多次了，用那么让人讨厌的眼神看着我……那难道不是在引诱我吗？』`,
        );
        await era.printAndWait(
          `${maybe_opener('gaze', target, 0.15)}「不、不一样！不是这样的！魔王大人！魔王大人也会憎恨我被别人侵犯吧？」`,
        );
        await era.printAndWait(
          `${target_name}在拼命的寻求帮助、但${player_name}只是在一旁笑笑而已。`,
        );
        await era.printAndWait(
          `『放心吧，如果是魔王大人的命令，我也不会违背的、所以不行的话我不会上的啦，大概吧♪』`,
        );
        era.set(`cflag:${target}:204`, 2);
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「哈哈……呐、${assi_name}、拜托你咯、我的小穴和肛门都想要你的肉棒呢，想要绝顶！」`,
        );
        await era.printAndWait(
          `『魔王大人真是厉害呢，能把那个${target_name}队长调教到如此淫乱的程度』`,
        );
        await era.printAndWait(
          `${assi_name}看着${target_name}凌乱的姿态不由的发出赞叹。那个${target_name}四肢都贴在地上，抬起屁股左右晃着祈求两人的肉棒。`,
        );
        await era.printAndWait(
          `「不要只站在那里看啊……啊啊……拜托了！拜托了！${heart(1)}」`,
        );
        await era.printAndWait(
          `『魔王大人、怎么处理呢？我觉得就这么放着也蛮有意思呢♪』`,
        );
        await era.printAndWait(
          `看着${target_name}那副可怜的发情姿态、${assi_name}愉悦的笑了……`,
        );
        era.set(`cflag:${target}:204`, 2);
      }
      return 1;
    } else if (era0(`cflag:${target}:204`) == 2 && era0('flag:7') == 2) {
      // 二回目以降
      if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「啊啊……我的身体……光是看着……就变得这么有感觉了……♪」`,
        );
        await era.printAndWait(
          `${target_name}看着${player_name}和${assi_name}排着队的阴茎变得十分的兴奋。`,
        );
        await era.printAndWait(
          `『现在的你多么的富有魅力你恐怕不明白吧，让人想狠狠的随意摆布、玩弄你呢』`,
        );
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「啊真是的……魔王大人、${assi_name}好想要阴茎……两个人一起随便你们侵犯我的哪里吧${heart(1)}」`,
        );
        const pose_a = `${target_name}四肢都贴在地上，抬起屁股左右晃着祈求两人的肉棒。`;
        const pose_b = `${target_name}躺在地上分开大腿，用手指插进小穴和肛门狠狠的搅动着，引诱着${player_name}和${assi_name}。`;
        await era.printAndWait(`${rand_n(2) === 0 ? pose_a : pose_b}`); // （RAND:2 三目：整句二选一）
        const time_word = era_flag.time === 0 ? '今日' : '今夜'; // TIME 三目
        const hole_word = rand_n(2) === 0 ? '菊花' : '小穴'; // RAND:2 三目
        await era.printAndWait(
          `『啊魔王大人……${time_word}${target_name}队长的${hole_word}就让我侵犯吧♪』`,
        );
      }
      return 1;
    } else {
      await era.printAndWait(
        `「呼、呵呵……你这种人的阴茎……啊、啊我是不会输的……」`,
      );
      await era.printAndWait(`她微颤的长睫轻轻垂下。『真的吗？好像比起我个人，你对阴茎更有兴趣嘛♪』`);
      await era.printAndWait(
        `好像要证明这句话的正确性、${target_name}的眼睛不时的看向${assi_name}股间的阴茎……`,
      );
      return 1;
    }
  } else {
    // 口上のある助手が居ない場合は、通常の二回目以降の口上へ飛ぶ
    return k7_kojo2(); // CALL K7_KOJO2
  }
  return 0;
});

/**
 * k7_kojo2：调教开始口上的二回目以降（崩坏 / 反抗刻印Lv3 /
 * 屈服刻印Lv0-3 / 淫乱 / 爱慕，各含着衣分支 + 魔族/それ以外分支）。
 * 未省略角色位的 MARK:N / TALENT:N 一律按旧引擎 TARGET 简写展开（#232）。
 */
async function k7_kojo2() {
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const player_name = chara_callname(era_flag.player); // %SAVESTR:PLAYER%
  const assi_name = chara_callname(era_flag.assi); // %SAVESTR:ASSI%

  if (era0(`talent:${target}:9`) == 1 && era0('flag:7') == 2) {
    // 崩坏
    era.drawLine();
    await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「……啊～啊～」`);
    await era.printAndWait(
      `精神完全的崩溃了的${target_name}，无论${player_name}弄什么都毫无反应……`,
    );
    return 1;
  } else if (era0(`mark:${target}:3`) == 3 && era0('flag:7') == 2) {
    // 反抗刻印Lv3
    era.drawLine();
    await era.printAndWait(
      `${target_name}露出憎恨的目光，对${player_name}怒目而视。`,
    );
    await era.printAndWait(`「如果不想受伤，就赶快从这个房间滚出去！」`);
    if (rand_n(3) == 1) {
      await era.printAndWait(
        `仔细看的话，${target_name}不知什么时候偷偷藏了吃饭用的刀叉呢！`,
      );
      if (era_flag.assi > 0) {
        await era.printAndWait(
          `${assi_name}慌忙的一边殴打${target_name}，一边抢夺着刀叉。`,
        );
        await era.printAndWait(
          `${assi_name}提出要狠狠的对${target_name}进行惩罚……`,
        );
      } else {
        await era.printAndWait(
          `${player_name}一把扭过${target_name}的手，夺走刀叉。`,
        );
        await era.printAndWait(`看来今天的惩罚要特别严厉才行……`);
      }
    }
    return 1;
  } else if (era0(`mark:${target}:2`) == 0 && era0('flag:7') == 2) {
    // 屈服刻印Lv0
    era.drawLine();
    await era.printAndWait(`「诶呀、又来了？呵呵，你的调教没什么大不了的」`);
    await era.printAndWait(`${target_name}不屑的看着${player_name}………`);
    return 1;
  } else if (era0(`mark:${target}:2`) == 1 && era0('flag:7') == 2) {
    // 屈服刻印Lv1
    era.drawLine();
    await era.printAndWait(`「还没有放弃么，真是麻烦？」`);
    await era.printAndWait(`${target_name}带着有点腻了的表情从床上爬了起来……`);
    return 1;
  } else if (era0(`mark:${target}:2`) == 2 && era0('flag:7') == 2) {
    // 屈服刻印Lv2
    era.drawLine();
    await era.printAndWait(`「又要让我用手么，真是恶心……快点弄完就算了……」`);
    await era.printAndWait(`${target_name}带着疲惫的表情从床上爬了起来。`);
    await era.printAndWait(
      `随着${player_name}越来越靠近，${target_name}的脸渐渐红了，呼吸也渐渐浑浊了起来……`,
    );
    return 1;
  } else if (
    // 屈服刻印Lv3＋爱/淫乱無し
    era0(`mark:${target}:2`) == 3 &&
    era0(`talent:${target}:85`) == 0 &&
    era0(`talent:${target}:76`) == 0 &&
    era0('flag:7') == 2
  ) {
    era.drawLine();
    await era.printAndWait(`「啊啊……又来了吗……再这样下去的话，我……啊啊啊」`);
    await era.printAndWait(
      `${target_name}看到${player_name}的身影，害怕的抱紧自己的身体向后退着，直到碰到墙壁才缓缓站起来。`,
    );
    // 同一行输出：无后缀 PRINTFORM 不换行，末行 PRINTW 才收行；
    // ELSEIF 两支是同一行的另两支。前缀提到语句外共用——各支自己的
    // 语句只列本支，前缀留在里面会多出一段不属于本支的插值记号（#621）
    const approach_front_639 = `${player_name}慢慢的靠近了${target_name}`;
    if (
      era0(`talent:${target}:302`) >= 1 &&
      era0(`talent:${target}:302`) <= 100
    ) {
      await era.printAndWait(
        `${player_name}慢慢的靠近了${target_name}抓过她的金发嗅着。`,
      );
    } else if (
      era0(`talent:${target}:302`) >= 101 &&
      era0(`talent:${target}:302`) <= 200
    ) {
      await era.printAndWait(approach_front_639 + `抓过她长顺的金发嗅着。`);
    } else if (era0(`talent:${target}:302`) >= 201) {
      await era.printAndWait(approach_front_639 + `抓过她的金色短发嗅着。`);
    }
    await era.printAndWait(
      `${target_name}被做了这样的事，也只能闭着眼睛默默忍受着。然后${player_name}把她推到。`,
    );
    await era.printAndWait(`「至、至少……把灯关了再……」`);
    return 1;
  } else if (era0(`talent:${target}:76`) == 1 && era0('flag:7') == 2) {
    // 淫乱
    era.drawLine();
    if (era0('flag:37') != 0) {
      // 服分岐優先（着衣設定無しの場合は進む）
      if (era0(`cflag:${target}:40`) & 28 && era0(`cflag:${target}:41`) == 1) {
        // 普段着・スカートタイプ（模板未填写：此装束无台词，保持空输出）
      } else if (
        era0(`cflag:${target}:40`) & 28 &&
        era0(`cflag:${target}:41`) == 101
      ) {
        // 普段着・ズボンタイプ（同上）
      } else if (
        era0(`cflag:${target}:40`) & 28 &&
        era0(`cflag:${target}:41`) == 209
      ) {
        // メイド服
        await era.printAndWait(
          `「哈哈哈、狂王大人也喜欢这样的衣服呢。穿着这个衣服的我究竟是多少人的女仆呢……啊啊、今天的话，是魔王大人的女仆呢哈哈」`,
        );
        await era.printAndWait(
          `看来穿女仆装是${target_name}的爱好呢，超短的裙子、简单的在腰上围好围裙。`,
        );
        await era.printAndWait(
          `连衣裙的上半身紧紧的配合着身体线条，好像炫耀似的凸显着那个巨乳。`,
        );
        await era.printAndWait(
          `「啊啊、主人啊～嗯${heart(1)} 色情的女仆${target_name}在这……好好惩罚一下我吧${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}对你露出妩媚的神态、诱惑着你……`);
        return 1;
      } else if (
        era0(`cflag:${target}:40`) & 28 &&
        era0(`cflag:${target}:41`) == 203
      ) {
        // 妓女のドレス
        await era.printAndWait(
          `${target_name}穿着白色镂空花纹的妓女服饰，在裙边有着漂亮的花纹，非常可爱。`,
        );
        await era.printAndWait(
          `但整体的设计是非常下流的，衣服的缝隙一直开到了腰间。`,
        );
        await era.printAndWait(
          `「呵呵、真是非常棒的礼服啊${heart(1)} 不过穿成这样要与魔王大人做爱的话，会有点难受吧${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}的手在股间摩擦着，诱惑一般，向${player_name}露出衣服的缝隙，展示着内裤。`,
        );
        await era.printAndWait(`那条穿在身上的内裤已经湿透了。`);
        await era.printAndWait(
          `「呐、这条内裤，由魔王大人来给我褪下吧${heart(1)}」`,
        );
        return 1;
      } else if (
        era0(`cflag:${target}:40`) & 28 &&
        era0(`cflag:${target}:41`) == 254
      ) {
        // バニースーツ
        await era.printAndWait(
          `「一跳一跳一跳的～～～、像小兔子一样跳～${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}穿着红色兔女郎装，跳着跳着突然转过身、快乐的笑着，靠近了${player_name}。`,
        );
        await era.printAndWait(
          `「小兔子呐～非常想要魔王大人的「胡萝卜」呢～${heart(1)}」`,
        );
        await era.printAndWait(
          `淫乱的兔女郎抱着${player_name}，双手在魔王的双腿间揉动着，眼睛亮闪闪的看着${player_name}。`,
        );
        await era.printAndWait(
          `「这个地方有大大的胡萝卜先生呢～${heart(1)} 呵呵、快给小兔子吧♪」`,
        );
        return 1;
      }
    }
    if (era0(`talent:${target}:314`) == 9) {
      // 魔族
      if (rand_n(3) == 0) {
        await era.printAndWait(`「嘛……要来抱一抱我吗？」`);
        await era.printAndWait(
          `${target_name}对着${player_name}一边露出媚态，一边慢慢的靠了过来。`,
        );
        await era.printAndWait(
          `「啊啊嗯……不要逃嘛……今天就全部交给我吧……呵……呼～${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}抱着${player_name}的手臂、用热情的……嗯，是发情的目光看着${player_name}。`,
        );
        await era.printAndWait(
          `「呼呼……我的身体全都是魔王大人的东西哦……${heart(1)}」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `「哼哼哼……魔王大人也想要我的小穴了呢……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}在床上分开双腿、用双手扒开阴部，让尾巴不停的在蜜裂上滑动着。`,
        );
        await era.printAndWait(
          `有意识的用魅魔力量制造出甜蜜的香气，${target_name}袭击了过来。`,
        );
        await era.printAndWait(`「快……快来……快来侵犯我吧魔王大人～～${heart(1)}」`);
      } else {
        await era.printAndWait(
          `「哈哈……魔王大人……来到我这里，我就要负起一名淫乱魔族主人的责任哦……♪」`,
        );
        await era.printAndWait(
          `${target_name}只是看着${player_name}就发情了，双眼都湿润了起来。`,
        );
        await era.printAndWait(
          `「现在……和以前比起来，不管胸部还是臀部都像小穴一样一碰就快感四溢……不过只要魔王大人喜欢这副好色的身体我就没有关系哦……哈啊啊啊啊啊啊${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}被${player_name}拥抱着，吐露出融化般的声音……`,
        );
      }
    } else {
      // それ以外
      if (rand_n(3) == 0) {
        await era.printAndWait(`「嘛……要来抱一抱我吗？」`);
        await era.printAndWait(
          `${target_name}对着${player_name}一边露出媚态，一边慢慢的靠了过来。`,
        );
        await era.printAndWait(
          `「啊啊嗯……不要逃嘛……今天就全部交给我吧……呵……呼${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}抱着${player_name}的手臂、用热情的……嗯，是发情的目光看着`,
        );
        await era.printAndWait(
          `「呼呼……我的身体全都是魔王大人的东西哦……${heart(1)}」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `「哼哼哼……魔王大人也想要我的小穴了呢……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}在床上分开双腿、用双手扒开阴部，让尾巴不停的在蜜裂上滑动着。`,
        );
        await era.printAndWait(`「快……快来……快来侵犯我吧魔王大人～～${heart(1)}」`);
      } else {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「魔王大人……快点来对我进行淫乱的调教啊……♪」`);
        await era.printAndWait(
          `${target_name}搂着${player_name}的胳膊，出神的笑着。`,
        );
        await era.printAndWait(
          `「只要魔王大人喜欢这副好色的身体我就没有关系哦……哈啊啊啊啊啊啊${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}被${player_name}搂着腰，吐露出荡漾的声音……`,
        );
      }
    }
    return 1;
  } else if (era0(`talent:${target}:85`) == 1 && era0('flag:7') == 2) {
    // 爱慕
    era.drawLine();
    if (era0('flag:37') != 0) {
      // 服分岐優先
      if (era0(`cflag:${target}:40`) & 28 && era0(`cflag:${target}:41`) == 1) {
        // 普段着・スカートタイプ（模板未填写：此装束无台词，保持空输出）
      } else if (
        era0(`cflag:${target}:40`) & 28 &&
        era0(`cflag:${target}:41`) == 101
      ) {
        // 普段着・ズボンタイプ（同上）
      } else if (
        era0(`cflag:${target}:40`) & 28 &&
        era0(`cflag:${target}:41`) == 209
      ) {
        // メイド服
        await era.printAndWait(
          `「还是和以前一样不擅长穿这种和女佣一样的衣服啊……」`,
        );
        await era.printAndWait(
          `看来穿女仆装是${target_name}的爱好呢，超短的裙子、简单的在腰上围好围裙。`,
        );
        await era.printAndWait(
          `连衣裙的上半身紧紧的配合着身体线条，好像炫耀似的凸显着那个巨乳。`,
        );
        await era.printAndWait(`「只为魔王大人提供的特殊侍奉来咯♪」`);
        await era.printAndWait(
          `${target_name}莞尔一笑轻提起裙边鞠了一躬，那个发乎自然的动作，不仅仅是一流的教育就能训练，出的。`,
        );
        await era.printAndWait(
          `再想到这个少女超一流的性侍奉技巧，你满足的点了点头……`,
        );
        return 1;
      } else if (
        era0(`cflag:${target}:40`) & 28 &&
        era0(`cflag:${target}:41`) == 203
      ) {
        // 妓女のドレス
        await era.printAndWait(
          `「最开始穿上这么下流的衣服因为太羞耻了差点晕倒，不过魔王大人喜欢的话就没关系」`,
        );
        await era.printAndWait(
          `${target_name}穿着白色镂空花纹的妓女服饰，在裙边有着漂亮的花纹，非常可爱。`,
        );
        await era.printAndWait(
          `但整体的设计是非常下流的，衣服的缝隙一直开到了腰间。`,
        );
        await era.printAndWait(
          `「啊、不行啊、这不是几乎全都露出来了吗……啊呜……这种、手根本挡不住啊……嗯啊啊啊！……唔、真是太羞耻啦啊」`,
        );
        await era.printAndWait(
          `虽然不行不行的摇着头，不过从${target_name}双手试图遮挡的小缝隙中看，内裤已经逐渐的湿透了……`,
        );
        return 1;
      } else if (
        era0(`cflag:${target}:40`) & 28 &&
        era0(`cflag:${target}:41`) == 254
      ) {
        // バニースーツ
        const time_word = era_flag.time === 0 ? '今日' : '今夜'; // TIME 三目
        await era.printAndWait(
          `${target_name}穿着红色的兔女郎装${time_word}进行侍奉。`,
        );
        await era.printAndWait(
          `你从桌上取了一支烟叼着，叫${target_name}过来。`,
        );
        await era.printAndWait(`「啊、嗯、是要吸烟了么？」`);
        await era.printAndWait(
          `${target_name}从胸部暴露的双峰间取出魔石打火机为你点上了烟。`,
        );
        await era.printAndWait(
          `你吸了一口烟，把${target_name}抱在怀里、嘴对嘴的喂她吸了一口烟。`,
        );
        await era.printAndWait(
          `「嗯咳咳！咕咳咳咳……呼咳咳啊咳咳唔咳咳！……对、对不起还是不习惯这样……」`,
        );
        await era.printAndWait(
          `呜咽着的${target_name}看向你、随即湮没在云雾之中……`,
        );
        return 1;
      }
    }
    if (era0(`talent:${target}:314`) == 9) {
      // 魔族
      if (rand_n(3) == 0) {
        const time_word2 = era_flag.time === 0 ? '今日' : '今宵'; // TIME 三目
        await era.printAndWait(
          `「啊……我的魔王大人、${time_word2}也和往常一样来了啊……」`,
        );
        await era.printAndWait(
          `${target_name}用拜伏的姿势向${player_name}打了招呼。`,
        );
        await era.printAndWait(
          `${target_name}有了自己的房间，自己搞着卫生、床单也被允许用干净的东西代替。`,
        );
        await era.printAndWait(`今后就在这个房间和${target_name}交合了。`);
        await era.printAndWait(
          `「那么这边……我这身躯就随魔王大人喜欢抱着吧……${heart(1)}」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `「魔王大人……为了我的调教让您挪足大驾光临、实在是辛苦、麻烦您了」`,
        );
        await era.printAndWait(
          `${target_name}用拜伏的姿势向${player_name}打了招呼。`,
        );
        await era.printAndWait(
          `连翅膀和尾巴也垂着，对${player_name}表示出了完全的敬意。`,
        );
        await era.printAndWait(
          `「现在已经做好了准备。让魔王大人更喜欢「上」这个地方${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}是说台词的时候发了情吗，脸越来越红了……`,
        );
      } else {
        await era.printAndWait(
          `「光是魔王大人的拥抱就已经让我感到如此幸福了……」`,
        );
        await era.printAndWait(`${target_name}和${player_name}进行着贴面舞。`);
        await era.printAndWait(
          `${target_name}带着陶醉的表情，把头埋进${player_name}的胸前、尾巴也缠住了脚。`,
        );
        await era.printAndWait(
          `「但是……魔王大人知道让我更加幸福的「方法」哦……哼哼哼♪」`,
        );
      }
    } else {
      // それ以外
      if (rand_n(3) == 0) {
        const time_word2 = era_flag.time === 0 ? '今日' : '今宵'; // TIME 三目
        await era.printAndWait(
          `「啊……我的魔王大人、${time_word2}也和往常一样来了啊……」`,
        );
        await era.printAndWait(
          `${target_name}用拜伏的姿势向${player_name}打了招呼。`,
        );
        await era.printAndWait(
          `${target_name}有了自己的房间，自己搞着卫生、床单也被允许用干净的东西代替。`,
        );
        await era.printAndWait(`今后就在这个房间和${target_name}交合了。`);
        await era.printAndWait(
          `「那么这边……我这身躯就随魔王大人喜欢抱着吧……${heart(1)}」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `「魔王大人……为了我的调教让您挪足大驾光临、实在是辛苦、麻烦您了」`,
        );
        await era.printAndWait(
          `${target_name}用拜伏的姿势向${player_name}打了招呼。`,
        );
        await era.printAndWait(
          `「现在已经做好了准备。让魔王大人更喜欢「上」这个地方${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}是说台词的时候发了情吗，脸都红了……`,
        );
      } else {
        await era.printAndWait(
          `「光是魔王大人的拥抱就已经让我感到如此幸福了……」`,
        );
        await era.printAndWait(`${target_name}和${player_name}进行着贴面舞。`);
        await era.printAndWait(
          `${target_name}带着陶醉的表情，把头埋进${player_name}的胸前、尾巴也缠住了脚。`,
        );
        await era.printAndWait(
          `「但是……魔王大人知道让我更加幸福的「方法」哦……哼哼哼♪」`,
        );
      }
    }
    return 1;
  }
  return 0;
}

/**
 * EVENTEND NORMAL 档：调教结束时的口上。
 *
 * 检查：FLAG:7 <= 0 跳过、TALENT:167 != 1
 * 跳过、BASE:0 <= 0（角色死亡）跳过。此后按崩坏 → 反抗刻印Lv3+爱无 →
 * 屈服刻印Lv1以下/Lv2/Lv3+爱无 → 淫乱/爱慕（各按体力 BASE:0 ≥/≤ 500
 * 分档）取首个命中。BASE:0 省略角色位按旧引擎 TARGET 简写展开。
 */
on('EVENTEND', async () => {
  const target = era_flag.target;
  if (era0('flag:7') <= 0) {
    return 0;
  }
  if (era0(`talent:${target}:167`) != 1) {
    return 0;
  }
  if (era0(`base:${target}:0`) <= 0) {
    // キャラ死亡時は口上をスキップ
    return 0;
  }

  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const player_name = chara_callname(era_flag.player); // %SAVESTR:PLAYER%

  if (era0(`talent:${target}:9`) == 1 && era0('flag:7') == 2) {
    // 崩坏
    era.drawLine();
    await era.printAndWait(`「不……讨厌……怪物的孩子不要生下来……不要……」`);
    await era.printAndWait(
      `${target_name}脸上混着泪水与口水目光呆滞的躺在地上……`,
    );
    return 1;
  } else if (
    era0(`mark:${target}:3`) == 3 &&
    era0(`talent:${target}:76`) == 0 &&
    era0(`talent:${target}:85`) == 0
  ) {
    // 反抗刻印Lv3+爱无
    era.drawLine();
    await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「可……可恨至极……！」`);
    await era.printAndWait(
      `${target_name}的指甲在地上「吱吱」的抓着，带着恶鬼般的表情看着${player_name}………`,
    );
    return 1;
  } else if (
    era0(`mark:${target}:2`) <= 1 &&
    era0(`talent:${target}:76`) == 0 &&
    era0(`talent:${target}:85`) == 0
  ) {
    // 屈服刻印Lv1以下+爱无
    era.drawLine();
    await era.printAndWait(`「额……结束了吗……？」`);
    await era.printAndWait(
      `${target_name}擦了擦嘴角、把脸背向${player_name}………`,
    );
    return 1;
  } else if (
    era0(`mark:${target}:2`) == 2 &&
    era0(`talent:${target}:76`) == 0 &&
    era0(`talent:${target}:85`) == 0
  ) {
    // 屈服刻印Lv2+爱无
    era.drawLine();
    await era.printAndWait(`「呼呼……终于结束了，请你快回去……」`);
    await era.printAndWait(`${target_name}擦着眼角、用床单将身体包裹起来……`);
    return 1;
  } else if (
    era0(`mark:${target}:2`) == 3 &&
    era0(`talent:${target}:76`) == 0 &&
    era0(`talent:${target}:85`) == 0
  ) {
    // 屈服刻印Lv3+爱无
    era.drawLine();
    await era.printAndWait(`「已经……如果再这样下去……我就……呼……呼……」`);
    await era.printAndWait(`${target_name}伏在床上剧烈的呼吸着。`);
    await era.printAndWait(`「狂王大人救救我……」`);
    return 1;
  } else if (
    era0(`talent:${target}:76`) == 1 &&
    era0(`base:${target}:0`) >= 500
  ) {
    // 淫乱(体力500以上)
    era.drawLine();
    await era.printAndWait(
      `「啊啊真是的……我感觉一点也不够啊……呐……难道是对我的身体厌倦了吗？」`,
    );
    await era.printAndWait(`${target_name}相当不满的嘟着嘴。`);
    await era.printAndWait(`「下次……要更加激烈的……啊？」`);
    return 1;
  } else if (
    era0(`talent:${target}:76`) == 1 &&
    era0(`base:${target}:0`) <= 500
  ) {
    // 淫乱(体力500未満)
    era.drawLine();
    await era.printAndWait(
      `「呼啊呼啊……如果再抱我一下……就满足了……${heart(1)}」`,
    );
    await era.printAndWait(
      `被汗水和各种其他体液沾满的${target_name}横倒在一旁。`,
    );
    await era.printAndWait(`「呐……下次什么时候侵犯我呢……？」`);
    return 1;
  } else if (
    era0(`talent:${target}:85`) == 1 &&
    era0(`base:${target}:0`) >= 500
  ) {
    // 爱慕(体力500以上)
    era.drawLine();
    await era.printAndWait(`「今天……只是这样就可以了吗……？」`);
    await era.printAndWait(`${target_name}有点担心的窥探着你的表情。`);
    await era.printAndWait(`「更……更肆无忌惮一点的做也没关系哦……」`);
    return 1;
  } else if (
    era0(`talent:${target}:85`) == 1 &&
    era0(`base:${target}:0`) <= 500
  ) {
    // 爱慕(体力500未満)
    era.drawLine();
    await era.printAndWait(
      `${maybe_opener('breath', target, 0.15)}「哈呼……您是这么的爱我啊……实在是万分感谢${heart(1)}」`,
    );
    await era.printAndWait(`${target_name}把脸贴在你的手上回味着。`);
    await era.printAndWait(`「我是魔王大人的东西，让我更加的和您在一起吧……」`);
    return 1;
  }
  return 0;
});

/**
 * kojo_message_com_7：指令口上族。
 *
 * 头部七道检查（实测，K7 顺序逐文件不同）：
 *   1. ASSI > 0 && ASSIPLAY（助手调教）→ 跳过；
 *   2. TEQUIP:45 && SELECTCOM != 45（口塞）→ 跳过；
 *   3. TFLAG:899（失神）→ 跳过；
 *   4. TEQUIP:89（兽奸）→ **岔去本文件真身 DOG_KOJO_7**；
 *   5. TEQUIP:55（死斗场）→ **岔去本文件真身 COLOSSEUM_KOJO_7**；
 *   6. TALENT:9 == 1（崩坏）→ 跳过；
 *   7. TEQUIP:90（触手）→ 跳过。
 *
 * SELECTCOM 分支覆盖（按本文件顺序）：0/1/2/3/5/6/7/8/9/10/11/12/13/14/15/16/
 * 19/20/21/22/23/26/27/28/29/30/31/32/33/34/35/36/37/40/41/42/43/44/45/46/
 * 55/56/123/125/126/127/69/124/80/87，各支未省略角色位的 TALENT/CFLAG 一律
 * 展开 TARGET。CFLAG:301-400 是各指令的计数器状态机（初回写入、二回目以降
 * 按素质/刻印分档取首个命中）。
 *
 * @param {(n: number) => number} [rand] RAND:N 的随机源
 * @returns {Promise<number>} 0（TRYCALLFORM 不读返回值）
 */

// === Wave 2A: 女魔王三态体格分流（female / dildo 早退表，penis 保持原分支） ===
const FEMALE_PLAYER_COM_TABLE = {
  "30": {
    "lewd": [
      [
        "「呵呵，{ADDR}这里已经湿润得不成样子了呢……请放松，让我用指腹好好疼爱这颗花核吧{heart}」",
        "{T}眉眼含笑地贴近{P}腿心，纤细指尖顺着滑腻花瓣灵巧揉按，勾起阵阵轻颤。"
      ]
    ],
    "love": [
      [
        "「遵命，这就用指尖温柔地伺候{ADDR}……若觉得轻重不合心意，请随时告诉我{heart}」",
        "{T}神情柔和地俯身，白嫩指腹在{P}湿润的花瓣间细细打圈爱抚。"
      ]
    ],
    "serve": [
      [
        "「顺着花核周围这样轻柔打圈就可以吗？……看您的神情，似乎很受用呢。」",
        "{T}脸颊微红，手指轻巧而克制地在{P}腿心游走。"
      ]
    ],
    "resist": [
      [
        "「居然要我亲手触碰女子的私密之处……真是失礼的要求。我照做便是，请别捉弄我。」",
        "{T}微微垂眸掩去羞赧，指尖生涩地轻触着{P}的腿心。"
      ]
    ]
  },
  "32": {
    "lewd": [
      [
        "「用这对胸乳紧贴着{ADDR}湿热的花瓣轻压厮磨，连我的心口也跟着一阵阵发麻{heart}」",
        "{T}优雅地俯下身，以丰润柔软的双峰裹住{P}腿心，缓缓上下贴蹭研磨。"
      ]
    ],
    "love": [
      [
        "「我的胸口能贴着{ADDR}最柔软的地方为您解乏，实在令人满心欢喜{heart}」",
        "{T}露出温柔的浅笑，轻缓地晃动上身，让双峰细腻地摩挲过{P}的花核。"
      ]
    ],
    "serve": [
      [
        "「用胸乳去贴蹭腿心……虽然有些难为情，但我会尽力让动作柔和些的。」",
        "{T}耳根染上绯红，小心翼翼地将胸前软肉贴上{P}湿润的花瓣。"
      ]
    ],
    "resist": [
      [
        "「拿胸口贴着那种地方磨蹭，实在有失体统……请不要按着我的肩头往下压。」",
        "{T}紧抿双唇强忍羞意，动作僵硬地以胸乳轻蹭{P}的腿间。"
      ]
    ]
  },
  "33": {
    "lewd": [
      [
        "「两处花唇紧紧相贴，湿滑得几乎要融在一起了……{ADDR}，请尽情依靠在我身上吧{heart}」",
        "{T}眼波流转，舒展修长双腿与{P}紧密交叠，腰肢柔缓而缠绵地前后厮磨。"
      ]
    ],
    "love": [
      [
        "「像这样与{ADDR}肌肤相贴、在股间彼此研磨，感觉彼此的心也贴得更近了呢{heart}」",
        "{T}含情脉脉地凝视{P}，随着呼吸平稳地摇动腰臀，让湿润花唇温柔摩擦。"
      ]
    ],
    "serve": [
      [
        "「股间贴得这般紧，滑腻得连我自己都有些站不稳了……这样起伏可以吗？」",
        "{T}微红着脸撑住身侧，顺从地让两人的花瓣彼此贴合滑动。"
      ]
    ],
    "resist": [
      [
        "「两个女子如此交叠腿心互相摩擦……真是荒唐。请容我慢慢来，别催得太急。」",
        "{T}低垂眉眼遮住颊边潮红，拘谨地随着{P}的动作轻晃腰身。"
      ]
    ]
  },
  "69": {
    "lewd": [
      [
        "「呵呵，我的舌尖侍奉与{ADDR}的爱抚，不如比比谁先忍不住出声……输了可不许赖账呀{heart}」",
        "{T}从容跨坐到{P}上方，一边承受腿心的湿热挑弄，一边俯身细细吸吮{P}的花核。"
      ]
    ],
    "love": [
      [
        "「能一边感受{ADDR}的亲吻，一边用唇舌回馈您……嗯、请慢一点，我快分心了{heart}」",
        "{T}轻颤着腰肢俯下身去，温热舌尖温柔地舔舐着{P}湿润的花瓣。"
      ]
    ],
    "serve": [
      [
        "「一边被您舔着那里、一边还要伺候您的腿心……唔，实在很难专心呢……啾……」",
        "{T}强稳住发软的腰身，努力用舌尖在{P}花瓣间细细游走。"
      ]
    ],
    "resist": [
      [
        "「摆出这般羞耻的姿势互相贴近……唔！请别突然加重舌尖的动作，我会咬到的。」",
        "{T}羞得耳尖滴血，身体紧绷地伏在{P}腿间笨拙舔舐。"
      ]
    ]
  },
  "80": {
    "lewd": [
      [
        "「唔嗯……被{ADDR}按着后脑深深埋进湿热腿心，连呼吸都染上您的芬芳，真是莫大的赏赐{heart}」",
        "{T}顺从地任由{P}扣住后脑，将唇舌深深贴合花径，卖力地搅动吸吮。"
      ]
    ],
    "love": [
      [
        "「唔咕……{ADDR}若想更深一些也无妨，我会乖乖忍住喘息、把里面伺候妥帖的{heart}」",
        "{T}双眸蒙上薄薄水雾，乖巧地迎合按压，伸长舌尖深入花径细致舔舐。"
      ]
    ],
    "serve": [
      [
        "「唔呜……按得太紧了，稍微留一点换气的空隙吧……我会认真深舔的。」",
        "{T}被压着头颅紧贴{P}腿间，只能尽力用舌尖在湿润花瓣深处来回舔弄。"
      ]
    ],
    "resist": [
      [
        "「唔唔！请松手……把我的脸死死按在腿心深处，实在太过粗暴了！」",
        "{T}双手抵着{P}大腿试图撑开些许距离，却被按得动弹不得。"
      ]
    ]
  },
  "123": {
    "lewd": [
      [
        "「请安心享用我双峰与唇舌的双重侍奉吧，{ADDR}……嗯啾、花核已经翘起来了呢{heart}」",
        "{T}用丰润胸乳轻压{P}腿心厮磨，同时俯低臻首，软舌灵活地舔吮着娇嫩花核。"
      ]
    ],
    "love": [
      [
        "「胸口贴着您，唇瓣也轻轻含住这里……啾噜……希望这份温柔能让{ADDR}彻底放松{heart}」",
        "{T}眉眼温顺，胸前软肉与温热唇舌默契配合，细心伺候着{P}的腿间。"
      ]
    ],
    "serve": [
      [
        "「同时用胸乳磨蹭和唇舌舔舐，需要格外专注呢……嗯啾，这样可还妥帖？」",
        "{T}轻喘着协调动作，双峰轻压的同时用舌尖一点点描摹花瓣。"
      ]
    ],
    "resist": [
      [
        "「又要贴着胸口、又要低头舔吮……真是贪心的要求。请别太着急。」",
        "{T}脸颊绯红，强忍羞耻地配合着胸口与唇舌的侍奉。"
      ]
    ]
  },
  "124": {
    "lewd": [
      [
        "「嗯啾……{ADDR}花径深处又暖又软，让我用舌尖一点点探进去搅动吸吮吧{heart}」",
        "{T}专注地捧住{P}丰润腿根，将灵活的舌尖深深探入湿热花径，连连吮吸。"
      ]
    ],
    "love": [
      [
        "「啾噜……把{ADDR}深处涌出的蜜水全都承接下来，对我而言再幸福不过了{heart}」",
        "{T}温柔地贴紧{P}腿心，深长而细腻地舔舐着花径内壁。"
      ]
    ],
    "serve": [
      [
        "「要将舌尖探进这么深的地方吗……嗯啾……请稳住腰身，我怕弄疼了您。」",
        "{T}微微蹙眉却未退缩，努力伸长舌尖探入{P}湿润的花径深处。"
      ]
    ],
    "resist": [
      [
        "「唔……连最深处都要我用舌头去舔吗，满脸都是湿意，太叫人难堪了……」",
        "{T}闭着双眸强忍羞怯，生涩地将舌尖往花径里试探。"
      ]
    ]
  },
  "125": {
    "lewd": [
      [
        "「能一边用唇舌伺候{ADDR}的花瓣，一边抚慰自己发烫的腿心，这下可真是两头都舍不得松开呀{heart}」",
        "{T}伏在{P}腿间卖力吸吮花核，另一只手在自己湿透的花唇间轻柔揉弄，喘息愈发娇软。"
      ]
    ],
    "love": [
      [
        "「听着{ADDR}的轻喘，我自己也忍不住动了手……请原谅我的失态，嗯啾{heart}」",
        "{T}面色绯红，一边细心舔舐{P}腿心，一边纤指轻揉着自己敏感的花核。"
      ]
    ],
    "serve": [
      [
        "「一边伺候您一边触碰自己，实在让人羞得抬不起头……唔，手指竟有些停不下来……」",
        "{T}低垂眼睫，舌尖轻舔{P}花瓣的同时，另一只手在自己腿间缓缓滑动。"
      ]
    ],
    "resist": [
      [
        "「竟要我在您面前边舔边自慰……真是过分的命令。请不要一直盯着我看。」",
        "{T}羞耻得双肩轻颤，仍咬唇照办，边舔边生涩地轻抚自己。"
      ]
    ]
  },
  "126": {
    "lewd": [
      [
        "「指腹在花瓣间细细揉开，唇舌再牢牢含住花核吸吮……{ADDR}，别忍着声音哦{heart}」",
        "{T}从容地用手指拨开湿润花唇轻揉按压，同时俯身用舌尖反复舔吮娇嫩花核。"
      ]
    ],
    "love": [
      [
        "「手指与舌尖一齐侍奉，想把{ADDR}伺候得舒舒服服的……嗯啾、这里很敏感对吧{heart}」",
        "{T}温柔地用指腹在花瓣边沿打圈，唇瓣轻贴花核细细吮吸。"
      ]
    ],
    "serve": [
      [
        "「既要用手指轻揉，又要顾着唇舌吸吮……嗯啾，请告诉我这样配合是否合意？」",
        "{T}聚精会神地手口并用，动作柔和而有条理。"
      ]
    ],
    "resist": [
      [
        "「手口并用去伺候私处，指尖全沾湿了……请容我慢一些。」",
        "{T}红着耳根垂下眼帘，手指与唇舌略显僵硬地在{P}腿间忙碌。"
      ]
    ]
  },
  "127": {
    "lewd": [
      [
        "「嗯啾……啾噗……让我抿紧唇瓣把{ADDR}的花核连同蜜水一并吸个痛快吧{heart}」",
        "{T}双唇牢牢贴紧{P}的花核与花瓣，猛地收颊真空吮吸，水声在静室里清晰回荡。"
      ]
    ],
    "love": [
      [
        "「啾噜……用力吸吮的时候，{ADDR}的腰都跟着软下来了呢，请彻底交给我吧{heart}」",
        "{T}捧稳{P}的大腿，唇瓣紧裹花核持续真空吸吮，舌尖还在唇内轻点挑逗。"
      ]
    ],
    "serve": [
      [
        "「要像这样抿紧嘴唇使劲吸吮吗……嗯啾、啾噗……力度没有太重吧？」",
        "{T}鼓起双颊认真吸吮着{P}的花核，发出细碎湿润的水声。"
      ]
    ],
    "resist": [
      [
        "「发出这么羞人的吮吸声，实在叫人无地自容……唔、啾……」",
        "{T}涨红了脸颊，勉强抿唇贴住{P}的花核轻轻吸吮。"
      ]
    ]
  }
};
const DILDO_PLAYER_COM_TABLE = {
  "30": {
    "lewd": [
      [
        "「系在{ADDR}腰间的假阳具被我握得滑溜溜的，每一次上下搓揉，绑带都会替您传去欢愉呢{heart}」",
        "{T}笑意温婉地握住假阳具，涂匀滑润水液后细腻套弄，指尖轻抚过腰侧绑带。"
      ]
    ],
    "love": [
      [
        "「只要是戴在{ADDR}身上的道具，我都会像珍宝一样细心用手伺候好的{heart}」",
        "{T}柔和地握住光滑的假阳具，轻缓而稳妥地上下推揉，留意着{P}的神情。"
      ]
    ],
    "serve": [
      [
        "「握着这根假阳具上下摩擦，隔着绑带底座能传达到快感吗？……我会把握好分寸的。」",
        "{T}端详着道具，动作规矩地顺着硅胶表面缓缓套弄。"
      ]
    ],
    "resist": [
      [
        "「让我用手去搓弄一根系在腰上的假玩具……真是奇特的癖好。」",
        "{T}微微蹙眉，手指生硬地握住假阳具上下推了几下。"
      ]
    ]
  },
  "32": {
    "lewd": [
      [
        "「让我用这对胸乳把{ADDR}腰间的假阳具牢牢裹住，连带着绑带底座一起压得您发颤吧{heart}」",
        "{T}俯身将饱满双峰合拢夹紧假阳具，柔滑地上下起伏磨蹭。"
      ]
    ],
    "love": [
      [
        "「冷润的硅胶很快就被胸口捂暖了……{ADDR}，这样夹着磨蹭可还舒心{heart}」",
        "{T}温柔地捧起双乳裹住假阳具，平稳而体贴地上下滑动。"
      ]
    ],
    "serve": [
      [
        "「用胸乳夹住这根道具上下摩擦……有些打滑，我会尽量夹稳的。」",
        "{T}面颊泛红，细心调整双峰将假阳具夹在中央缓缓磨动。"
      ]
    ],
    "resist": [
      [
        "「拿胸口去夹一根冰凉的假阳具，实在叫人哭笑不得……请别压得太狠。」",
        "{T}紧抿着唇，略显僵硬地用双峰夹着道具轻蹭。"
      ]
    ]
  },
  "33": {
    "lewd": [
      [
        "「湿润的花唇与大腿紧贴着{ADDR}的假阳具来回滑动，每一下都能让绑带底座狠狠抵进您腿心呢{heart}」",
        "{T}媚眼如丝地并拢修长双腿，夹紧假阳具柔缓而有力地前后磨蹭。"
      ]
    ],
    "love": [
      [
        "「隔着这根道具与{ADDR}贴身厮磨，连我自己腿根都烫得厉害呢{heart}」",
        "{T}温柔地合拢腿心夹住假阳具，顺着光滑轮廓平稳地前后晃动腰肢。"
      ]
    ],
    "serve": [
      [
        "「拿大腿和花瓣夹着假阳具来回磨蹭……滑得有些把持不住呢，请稳住腰身。」",
        "{T}脸颊绯红，顺从地用腿间湿润肌肤贴着道具滑动。"
      ]
    ],
    "resist": [
      [
        "「用大腿夹着这般坚硬的道具反复摩擦，未免太折腾人了……」",
        "{T}垂眸忍耐着腿根传来的异样磨擦感，动作生涩地前后轻晃。"
      ]
    ]
  },
  "69": {
    "lewd": [
      [
        "「呵呵，一边承受{ADDR}的舌尖爱抚，一边含吮您腰间的假阳具，真是别有一番滋味……嗯啾{heart}」",
        "{T}跨坐上方，腰肢随着腿心刺激轻颤，同时俯首将假阳具前端含入口中细细舔吮。"
      ]
    ],
    "love": [
      [
        "「嗯……{ADDR}的舌尖好灵巧，我都快含不住这根道具了……啾噜{heart}」",
        "{T}轻喘着贴近{P}腰间，温柔地用唇舌裹住假阳具前端来回吞吐。"
      ]
    ],
    "serve": [
      [
        "「一边被您舔舐腿心，一边还要低头含吮假阳具……唔，实在顾不过来呢。」",
        "{T}努力稳住身形，唇瓣包裹着道具顶端小心地舔弄。"
      ]
    ],
    "resist": [
      [
        "「维持这种羞耻姿态含着假玩具……唔！请别趁机在下面使坏。」",
        "{T}耳根通红，略显僵硬地低头轻含着假阳具前端。"
      ]
    ]
  },
  "80": {
    "lewd": [
      [
        "「唔咕……被{ADDR}按着后脑将假阳具直顶喉口，硬实光滑的道具填满口腔，竟让我如此沉醉{heart}」",
        "{T}温顺地放松咽喉，任由{P}扶着她的头颅，将腰间假阳具一次次深顶进嘴里。"
      ]
    ],
    "love": [
      [
        "「唔嗯……道具抵到最深处有些发酸，但只要{ADDR}尽兴，我会乖乖含到底的{heart}」",
        "{T}眼角泛泪却神情柔顺，配合着腰间绑带的晃动勉力吞咽假阳具。"
      ]
    ],
    "serve": [
      [
        "「唔咳……假阳具实在太硬了，抵着喉咙不好吞咽，请稍微放慢一些。」",
        "{T}被按住后脑难以退开，只得尽量张开双唇承受道具的深入。"
      ]
    ],
    "resist": [
      [
        "「唔唔！把这么硬的道具往喉咙里强塞，实在太粗鲁了……请停手！」",
        "{T}双手紧抓{P}腰侧绑带，因呼吸受阻而双颊泛红。"
      ]
    ]
  },
  "123": {
    "lewd": [
      [
        "「用双峰牢牢夹住假阳具，再用唇舌细细吸吮探出的顶端，{ADDR}隔着绑带可还受用{heart}」",
        "{T}端庄地托起胸乳夹紧道具，俯身用温热舌尖绕着假阳具前端反复舔吮。"
      ]
    ],
    "love": [
      [
        "「啾……胸口与嘴唇一同伺候着这根道具，希望能替{ADDR}传去更多欢愉{heart}」",
        "{T}面带浅笑，双峰柔缓上下磨蹭的同时，双唇轻含着假阳具顶端。"
      ]
    ],
    "serve": [
      [
        "「既要用胸夹稳道具，又要低头舔吮前端……嗯啾，这样配合还可以吗？」",
        "{T}仔细协调着胸口与唇舌的动作，不敢有丝毫马虎。"
      ]
    ],
    "resist": [
      [
        "「对着一根假道具又是夹胸又是亲吻，真是叫人难为情……」",
        "{T}微蹙秀眉，克制地用双峰夹住道具，唇尖轻碰前端。"
      ]
    ]
  },
  "124": {
    "lewd": [
      [
        "「嗯咕……啾噜……把{ADDR}腰上的假阳具一直吞到绑带边缘，咽喉被填满的感觉真叫人着迷{heart}」",
        "{T}扶稳{P}的腰际，从容而深入地将整根假阳具吞进喉间，反复大口含吮。"
      ]
    ],
    "love": [
      [
        "「唔嗯……为您把道具含到最深处，心里满是甘愿与欢喜呢……啾{heart}」",
        "{T}眼波温柔，缓缓将假阳具含入咽喉深处，轻柔而卖力地吞吐着。"
      ]
    ],
    "serve": [
      [
        "「要吞进这么深吗……唔嗯……硅胶抵着喉口有些发胀，我会尽量适应的。」",
        "{T}深吸一口气，一点点将假阳具含得更深，认真地上下滑动唇瓣。"
      ]
    ],
    "resist": [
      [
        "「唔咳……太深了，这根道具又硬又长，实在吞不下去那么多……」",
        "{T}眼角沁出泪光，双手扶着绑带边缘勉强撑住。"
      ]
    ]
  },
  "125": {
    "lewd": [
      [
        "「唇舌含吮着{ADDR}的假阳具，指尖抚慰着自己湿透的腿心，身体热得几乎要融化了……嗯啾{heart}」",
        "{T}卖力含吮道具前端，另一只手探入自己腿间轻快揉弄，娇喘顺着唇角溢出。"
      ]
    ],
    "love": [
      [
        "「一边伺候着{ADDR}腰间的道具，一边自己取悦自己……真是失礼，可我实在按捺不住{heart}」",
        "{T}脸颊绯红，温顺地舔吮假阳具，另一手在自己花瓣间轻柔滑动。"
      ]
    ],
    "serve": [
      [
        "「含着道具还要自己抚弄下面……唔、嗯啾……请不要那样一直看着我。」",
        "{T}羞赧地垂着眼睫，口中吮吸假阳具的同时，手指在自己腿心缓缓游走。"
      ]
    ],
    "resist": [
      [
        "「要我含着假玩具同时自慰，未免太羞辱人了……唔……」",
        "{T}双颊滚烫，却仍不得不照着指令边舔道具边轻抚自己。"
      ]
    ]
  },
  "126": {
    "lewd": [
      [
        "「纤手握住中段平稳套弄，唇舌再牢牢含吮前端……{ADDR}，绑带都在跟着轻颤了呢{heart}」",
        "{T}手口并用，掌心握着假阳具光滑处上下搓揉，唇瓣则紧贴顶端连连吸吮。"
      ]
    ],
    "love": [
      [
        "「手和嘴一齐动起来，一定能把这份快感好好传给{ADDR}的……啾噜{heart}」",
        "{T}细心地扶稳道具根部，一边轻揉一边用舌尖绕着假阳具前端细细舔舐。"
      ]
    ],
    "serve": [
      [
        "「一手稳住道具摩擦，嘴里同时吸吮前端……嗯啾，这个步调您还满意吗？」",
        "{T}神情认真地配合着手口动作，硅胶表面很快被浸得水亮。"
      ]
    ],
    "resist": [
      [
        "「手口并用去伺候一根硅胶玩具，真是荒诞至极……」",
        "{T}抿着唇暗自叹气，手指与嘴唇仍规矩地在假阳具上动作。"
      ]
    ]
  },
  "127": {
    "lewd": [
      [
        "「嗯啾……啾噗……抿紧唇瓣把这根假阳具吸得死紧，每一寸都被我裹得水光淋漓呢{heart}」",
        "{T}紧紧抿唇裹住假阳具，双颊微陷使劲真空吮吸，顺着光滑道具表面滑动出响亮水声。"
      ]
    ],
    "love": [
      [
        "「啾噜……像这样使劲吸吮着，感觉{ADDR}的腰都软了几分呢{heart}」",
        "{T}温柔而专注地紧裹道具前端真空吸吮，动作牵动着腰侧绑带轻晃。"
      ]
    ],
    "serve": [
      [
        "「要把假阳具含紧了用力吸吮吗……嗯啾、啾噗……脸颊都有些发酸了呢。」",
        "{T}双唇贴合光滑的道具表面，努力做出真空吮吸的动作。"
      ]
    ],
    "resist": [
      [
        "「对着一根假道具发出这么响亮的吮吸声，实在太丢脸了……唔……」",
        "{T}耳根烧得通红，勉强收紧双唇在道具顶端轻吸了几下。"
      ]
    ]
  }
};

async function speak_rod_alt(com_id, target, target_name, player_name, rand_n) {
  const mode = player_rod_mode();
  if (mode === 'penis') return false;
  const entry = mode === 'dildo' ? DILDO_PLAYER_COM_TABLE[com_id] : FEMALE_PLAYER_COM_TABLE[com_id];
  if (!entry) return false;
  const is_lewd = era.get(`talent:${target}:76`) == 1;
  const is_love = era.get(`talent:${target}:85`) == 1;
  const is_serve = (era.get(`abl:${target}:16`) || 0) >= 3 || (era.get(`mark:${target}:2`) || 0) >= 2;
  const tier_key = is_lewd ? 'lewd' : is_love ? 'love' : is_serve ? 'serve' : 'resist';
  const pool = entry[tier_key] || entry.resist;
  if (!pool || !pool.length) return false;
  const pick = pool[rand_n(pool.length)];
  const addr = is_lewd || is_love ? "魔王大人" : "你";
  for (const raw of pick) {
    const line = raw
      .replace(/\{T\}/g, target_name)
      .replace(/\{P\}/g, player_name)
      .replace(/\{ADDR\}/g, addr)
      .replace(/\{heart\}/g, '♡');
    await era.printAndWait(line);
  }
  return true;
}

async function kojo_message_com_7(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const player_name = chara_callname(era_flag.player); // %SAVESTR:PLAYER%
  const master_name = chara_name(MASTER); // %NAME:MASTER%
  const master = MASTER; // ABL:MASTER:12 等省略前缀写法的展开

  // 助手调教时跳过
  // 【2026-10-19 放行 COM47】拘束衣「穿上」路径的门要助手在场
  // （`com-sm.js:1819-1837`：`assiplay !== 0 && assi >= 1`），若在此一律早退，
  // 本函数 47 分支的「刚穿上」一支永远够不着。只对 47 放行，其余指令照旧静默。
  // （同款热修参 `kojo-k4-stoic.js:568-572`。）
  // 【2026-10-20 放行 COM60/65/66/68/71】这五条由**助手本人**执行：它们的 able
  // 全部要求 `player === assi`（`com-assistant.js` 的 able60:780 / able65:923 /
  // able66:943 / able68:958 / able71:1013）⇒ 执行时 ASSIPLAY **恒为 1**，
  // 若在此一律早退，`kojo_newplay_7` 给它们写的专属口上永远够不着。
  // 正文**没有**这五条的 `selectcom` 分支（全文件 0 处），且 `kojo_newplay_7`
  // 命中即 `return 1` ⇒ 放行不会让正文再出一遍。
  if (
    era_flag.assi > 0 &&
    era_flag.assiplay &&
    era_flag.selectcom !== 47 &&
    era_flag.selectcom !== 60 &&
    era_flag.selectcom !== 65 &&
    era_flag.selectcom !== 66 &&
    era_flag.selectcom !== 68 &&
    era_flag.selectcom !== 71
  ) {
    return 0;
  }
  // 口塞着用时跳过（SELECTCOM == 45 自己说话不算）
  if (era0(`tequip:${target}:45`) && era_flag.selectcom !== 45) {
    return 0;
  }
  // 失神时跳过
  if (game.train.失神) {
    return 0;
  }
  // 兽奸PLAY中是专用口上——岔去本文件真身
  if (era0(`tequip:${target}:89`) && (typeof selectcom !== "undefined" ? selectcom : era_flag.selectcom) != 89) {
    await dog_kojo_7(rand_n);
    return 0;
  }
  // 死斗场中是专用口上——岔去本文件真身
  if (era0(`tequip:${target}:55`)) {
    await colosseum_kojo_7(rand_n);
    return 0;
  }
  // 崩坏时跳过
  if (era0(`talent:${target}:9`) == 1) {
    return 0;
  }
  // 触手调教中跳过 —— **触手系 102–109 除外**。
  // 那九条的实现本来就要 `tequip:90` 生效才走得到（`com-tentacle.js` 的
  // `able102-109` 全部以 `tequip(target, 90) === 0 → return 0` 开头）；
  // 若在这里一并早退，本文件给它们写的口上永远够不着。
  // 口径同 K4 的热修（`kojo-k4-stoic.js:568-572`）。
  // 【2026-10-20 放行 COM100/101】召唤/解除触手本体会置/清 `tequip:90`
  // （`com-tentacle.js:267-289` 的 `com100`）⇒ **召唤成功那一次** `tequip:90`
  // 已经置位，若这里从 102 才放行，本层 COM100 那一支永远够不着；
  // 101（触手插入）的专属口上写在本层 `PLAY` 里、正文亦无该号分支
  // （`kojo_newplay_7` 命中即 `return 1`）⇒ 一并放行、不会重复出词。
  if (
    era0(`tequip:${target}:90`) &&
    !((era_flag.selectcom >= 100 && era_flag.selectcom <= 109) || era_flag.selectcom == 208)
  ) {
    return 0;
  }
  // —— 本项目新增 play（COM136–159）的 K7 专属口上 ——
  if (await try_play_k7_setpiece(target, era_flag.selectcom)) {
    return 0;
  }

  if (await kojo_newplay_7(rand_n)) {
    return 0;
  }

  // —— 原版指令的口上加厚层（K7 正文与 newplay 均未覆盖的指令；命中即接管）——
  if (await kojo_thicken_7(rand_n)) {
    return 0;
  }

  // ============================================================
  // —— 触手族（COM102–110）2026-10-19 补口上 ——
  //
  // **方向以实现为准**（`system/train/com-tentacle.js`）：触手是**调教者召唤
  // 并操控**的（B 正文 `${player_name()}操控着异形的触手`），被侵犯的一律是
  // `target`。台词一侧永远是被摆布的那一边。
  //
  // 触手系 101–109 的尾 JUMP（13/14/15/16/17/44/46）**不改写 SELECTCOM**
  // （`com-tentacle.js:6-16`）⇒ 本组 `selectcom == 102…` 与既有 `== 13`
  // （肛门虫玩具）互不相干。
  //
  // **ON / OFF**：口上跑在指令之后（`event/source-check.js:3537`）⇒ `tequip`
  // 对应位**已置位 = 刚插进去**、**未置位 = 刚拔出来**。
  //
  // **槽位**（全库统一号、兄弟层共用同一语义；`_slot-registry --claim` 全绿）：
  // 102→472/473、103→474/475、104→476/477、105→478/479、106→480/481、
  // 107→482/483、108→484/485、109→486/487、110→488。
  //
  // **语感**（铁律 7：以本文件正文为准）：自称「我」；称调教者「魔王大人」；
  // 黏人、情热、拖长音，「…」+「♪」+ `${heart(1)}`；低档仍带着**亲卫队队长
  // 的高慢**——不喊骂人话，而是用「呵呵」「真是有创意啊」这种**俯视式嘲讽**，
  // 并且会拿调教者的手法开涮（同 `:1684`「呵呵、你这种人也想爱抚我？」、
  // `:1837`「你在做什么呢？简直就像一只小蚯蚓在蠕动一样」）。
  // **低档不预设亲昵**：2/3 档不出现「亲爱的魔王大人」，只到「我」与「你」。
  // 阶梯与本体同构：0 未做 → 1 初回 → 2 抗拒 → 3 身子先认 → 4 屈服刻印Lv3 →
  // 5 爱慕(85) → 6 淫乱(76)；`口上开关 == 2` 时旁路上限、每次出声。
  // ============================================================

  // —— 肛交触手（COM102）→ JUMP COM13，tequip:13 ——
  if (era_flag.selectcom == 102 && era0(`tequip:${target}:13`)) {
    if (era0(`cflag:${target}:472`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「啊啊……好大……一下子就全都进来了……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}仰起脖子，被撑开的后穴一收一收地绞着那条触手……`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「呜……魔王大人……那种东西也放进我身体里……」`);
        await era.printAndWait(
          `${target_name}抓着${player_name}的衣角，指尖一直在收紧……`,
        );
      } else {
        await era.printAndWait(`「等、等一下！那种东西……不要……！」`);
        await era.printAndWait(
          `${target_name}被人从背后压住，只能眼睁睁看着它推进来……`,
        );
      }
      // CFLAG:472  = 1（变量语义：CFLAG 族，472；COM102 初回）
      era.set(`cflag:${target}:472`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:472`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「再来……再深一点……我里面还想被撑开……♪」`);
        await era.printAndWait(
          `${target_name}自己把腰往后送，毫不掩饰地想让${player_name}看清楚……`,
        );
        // CFLAG:472  = 6（变量语义：CFLAG 族，472）
        era.set(`cflag:${target}:472`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:472`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「魔王大人……好深……我、我快要……啊啊……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}回头去找${player_name}的眼睛，眼眶已经有点湿了……`,
        );
        // CFLAG:472  = 5（变量语义：CFLAG 族，472）
        era.set(`cflag:${target}:472`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:472`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……啊啊……那里……咕……我、我没说不喜欢……」`);
        await era.printAndWait(
          `${target_name}把脸埋在臂弯里，声音闷得听不清……`,
        );
        // CFLAG:472  = 4（变量语义：CFLAG 族，472）
        era.set(`cflag:${target}:472`, 4);
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (era0(`cflag:${target}:472`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……！不要动……这样很奇怪啊……」`);
        await era.printAndWait(
          `${target_name}的肩膀绷得很紧，握成拳的手一直没松开……`,
        );
        // CFLAG:472  = 3（变量语义：CFLAG 族，472）
        era.set(`cflag:${target}:472`, 3);
      } else if (
        era0(`mark:${target}:2`) <= 1 &&
        (era0(`cflag:${target}:472`) <= 1 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「呵呵、用这种东西来对付我？真是有创意啊……」`);
        await era.printAndWait(
          `${target_name}嘴上不肯输，眉头却是皱着的……`,
        );
        // CFLAG:472  = 2（变量语义：CFLAG 族，472）
        era.set(`cflag:${target}:472`, 2);
      }
      return 0;
    }
  } else if (era_flag.selectcom == 102 && era0(`tequip:${target}:13`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (era0(`cflag:${target}:473`) <= 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「啊……就这么拔出去了……我还想要嘛……♪」`);
      await era.printAndWait(
        `${target_name}不满地扭了扭腰，眼睛直勾勾地看着${player_name}………`,
      );
      // CFLAG:473  = 3（变量语义：CFLAG 族，473）
      era.set(`cflag:${target}:473`, 3);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:473`) <= 1 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「……呜……魔王大人……空下来了……」`);
      await era.printAndWait(
        `${target_name}靠着${player_name}的肩膀，半天没动……`,
      );
      // CFLAG:473  = 2（变量语义：CFLAG 族，473）
      era.set(`cflag:${target}:473`, 2);
    } else if (era0(`cflag:${target}:473`) == 0 || era0('flag:7') == 2) {
      await era.printAndWait(`「……呼……总算结束了……」`);
      await era.printAndWait(
        `${target_name}扶着墙站直，刻意不去看${player_name}………`,
      );
      // CFLAG:473  = 1（变量语义：CFLAG 族，473）
      era.set(`cflag:${target}:473`, 1);
    }
    return 0;
  }

  // —— 触手凌辱阴蒂（COM103）→ JUMP COM14，tequip:14 ——
  if (era_flag.selectcom == 103 && era0(`tequip:${target}:14`)) {
    if (era0(`cflag:${target}:474`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「啊哈……那些细细的枝子……在那边拨弄……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}的腿根抖了一下，腰自己抬了起来……`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「……啊！魔王大人……那里……别让那种东西碰……」`);
        await era.printAndWait(
          `${target_name}想把膝盖并起来，却早被撑开了……`,
        );
      } else {
        await era.printAndWait(`「咿……！什么东西……别碰那里……！」`);
        await era.printAndWait(
          `${target_name}整个人弹了一下，脸一下子红透了……`,
        );
      }
      // CFLAG:474  = 1（变量语义：CFLAG 族，474；COM103 初回）
      era.set(`cflag:${target}:474`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:474`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「再来……再挠一挠……我快忍不住了……♪」`);
        await era.printAndWait(
          `${target_name}的腰追着触手跑，叫得一点遮掩都没有……`,
        );
        // CFLAG:474  = 6（变量语义：CFLAG 族，474）
        era.set(`cflag:${target}:474`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:474`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「魔王大人……看着……我这里……已经被弄得……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}自己分开了腿，让${player_name}看得更清楚……`,
        );
        // CFLAG:474  = 5（变量语义：CFLAG 族，474）
        era.set(`cflag:${target}:474`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:474`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「啊……嗯……别、别一直看着那里……」`);
        await era.printAndWait(
          `${target_name}掩着脸，只有腰在随着触手轻轻起伏……`,
        );
        // CFLAG:474  = 4（变量语义：CFLAG 族，474）
        era.set(`cflag:${target}:474`, 4);
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (era0(`cflag:${target}:474`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「唔……那里……真的不行啊……」`);
        await era.printAndWait(
          `${target_name}咬着下唇，脚尖在地面上来回蹭……`,
        );
        // CFLAG:474  = 3（变量语义：CFLAG 族，474）
        era.set(`cflag:${target}:474`, 3);
      } else if (
        era0(`mark:${target}:2`) <= 1 &&
        (era0(`cflag:${target}:474`) <= 1 || era0('flag:7') == 2)
      ) {
        if (era0(`abl:${master}:12`) > 5) {
          await era.printAndWait(`「嗯……就这样？还挺温柔的呢」`);
          await era.printAndWait(
            `${target_name}歪着头，像是在教人怎么做……`,
          );
        } else {
          await era.printAndWait(`「呵……你就想用这种东西弄我？」`);
          await era.printAndWait(
            `${target_name}的表情里没有半点被打动的样子……`,
          );
        }
        // CFLAG:474  = 2（变量语义：CFLAG 族，474）
        era.set(`cflag:${target}:474`, 2);
      }
      return 0;
    }
  } else if (era_flag.selectcom == 103 && era0(`tequip:${target}:14`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (era0(`cflag:${target}:475`) <= 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「啊……走了……再多来一会儿嘛……♪」`);
      await era.printAndWait(
        `${target_name}不满地哼了一声，腿还软着……`,
      );
      // CFLAG:475  = 3（变量语义：CFLAG 族，475）
      era.set(`cflag:${target}:475`, 3);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:475`) <= 1 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「……嗯……这就结束了吗……」`);
      await era.printAndWait(
        `${target_name}低下头，把腿轻轻并拢……`,
      );
      // CFLAG:475  = 2（变量语义：CFLAG 族，475）
      era.set(`cflag:${target}:475`, 2);
    } else if (era0(`cflag:${target}:475`) == 0 || era0('flag:7') == 2) {
      await era.printAndWait(`「……总算拿开了……」`);
      await era.printAndWait(
        `${target_name}迅速把裙摆拉好，不让人再看见……`,
      );
      // CFLAG:475  = 1（变量语义：CFLAG 族，475）
      era.set(`cflag:${target}:475`, 1);
    }
    return 0;
  }

  // —— 触手凌辱乳头（COM104）→ JUMP COM15，tequip:15 ——
  if (era_flag.selectcom == 104 && era0(`tequip:${target}:15`)) {
    if (era0(`cflag:${target}:476`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「啊啊……乳头也不放过呢……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}的乳尖被细触手缠住，很快就硬挺起来了……`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「呜……魔王大人……那里……别这样……」`);
        await era.printAndWait(
          `${target_name}缩起肩，被拨一下就轻轻抖一下……`,
        );
      } else {
        await era.printAndWait(`「你、你干什么……别碰那种地方……！」`);
        await era.printAndWait(
          `${target_name}想护住胸口，手却被缠着抬不起来……`,
        );
      }
      // CFLAG:476  = 1（变量语义：CFLAG 族，476；COM104 初回）
      era.set(`cflag:${target}:476`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:476`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「再掐一下……对、就是那里……♪」`);
        await era.printAndWait(
          `${target_name}自己挺起胸，把乳尖送到触手跟前……`,
        );
        // CFLAG:476  = 6（变量语义：CFLAG 族，476）
        era.set(`cflag:${target}:476`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:476`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「魔王大人……我的胸口……好热……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}的呼吸又浅又急，肩膀跟着颤……`,
        );
        // CFLAG:476  = 5（变量语义：CFLAG 族，476）
        era.set(`cflag:${target}:476`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:476`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……唔……嗯……」`);
        await era.printAndWait(
          `${target_name}把声音咽了回去，脸颊却越来越红……`,
        );
        // CFLAG:476  = 4（变量语义：CFLAG 族，476）
        era.set(`cflag:${target}:476`, 4);
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (era0(`cflag:${target}:476`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「别……别扯……会疼的……」`);
        await era.printAndWait(
          `${target_name}扭着肩膀想躲，脸上写满了不情愿……`,
        );
        // CFLAG:476  = 3（变量语义：CFLAG 族，476）
        era.set(`cflag:${target}:476`, 3);
      } else if (
        era0(`mark:${target}:2`) <= 1 &&
        (era0(`cflag:${target}:476`) <= 1 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「呵、这种东西也想让我有反应？」`);
        await era.printAndWait(
          `${target_name}冷笑了一声，可耳根还是红了……`,
        );
        // CFLAG:476  = 2（变量语义：CFLAG 族，476）
        era.set(`cflag:${target}:476`, 2);
      }
      return 0;
    }
  } else if (era_flag.selectcom == 104 && era0(`tequip:${target}:15`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (era0(`cflag:${target}:477`) <= 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「啊……怎么放开了……再缠一会儿嘛……♪」`);
      await era.printAndWait(
        `${target_name}低头看着自己还立着的乳尖，一点都不藏……`,
      );
      // CFLAG:477  = 3（变量语义：CFLAG 族，477）
      era.set(`cflag:${target}:477`, 3);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:477`) <= 1 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「……嗯……魔王大人……还有一点麻……」`);
      await era.printAndWait(
        `${target_name}按住胸口，抬眼看了${player_name}一下……`,
      );
      // CFLAG:477  = 2（变量语义：CFLAG 族，477）
      era.set(`cflag:${target}:477`, 2);
    } else if (era0(`cflag:${target}:477`) == 0 || era0('flag:7') == 2) {
      await era.printAndWait(`「……呼……松开了……」`);
      await era.printAndWait(
        `${target_name}把衣服拢好，动作快得有些刻意……`,
      );
      // CFLAG:477  = 1（变量语义：CFLAG 族，477）
      era.set(`cflag:${target}:477`, 1);
    }
    return 0;
  }

  // —— 触手榨乳（COM105）→ JUMP COM16，tequip:16 ——
  if (era_flag.selectcom == 105 && era0(`tequip:${target}:16`)) {
    if (era0(`cflag:${target}:478`) == 0 && allow_legacy_resist_first(target)) {
      if (era0(`abl:${target}:1`) >= 3) {
        await era.printAndWait(`「……啊……吸得好用力……」`);
        await era.printAndWait(
          `${target_name}的胸口一被覆上，整个人就软了半截……`,
        );
      } else {
        await era.printAndWait(`「别、别吸……哪有东西出来啊……！」`);
        await era.printAndWait(
          `${target_name}弓着背想躲，吸盘却贴得死死的……`,
        );
      }
      // CFLAG:478  = 1（变量语义：CFLAG 族，478；COM105 初回）
      era.set(`cflag:${target}:478`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:478`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「吸吧……全都要吸出来才行哦……♪」`);
        await era.printAndWait(
          `${target_name}自己把胸往吸盘上压，乳尖被吸得发红……`,
        );
        // CFLAG:478  = 6（变量语义：CFLAG 族，478）
        era.set(`cflag:${target}:478`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:478`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「魔王大人……我的胸口……被吸得胀胀的……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}按着胸口，指尖陷进了软肉里……`,
        );
        // CFLAG:478  = 5（变量语义：CFLAG 族，478）
        era.set(`cflag:${target}:478`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:478`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……唔……别吸了……那里已经……」`);
        await era.printAndWait(
          `${target_name}别过头，胸前的反应却骗不了人……`,
        );
        // CFLAG:478  = 4（变量语义：CFLAG 族，478）
        era.set(`cflag:${target}:478`, 4);
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (era0(`cflag:${target}:478`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「痛……！吸得太用力了……！」`);
        await era.printAndWait(
          `${target_name}拍打着那只吸盘，拍不动就改去推……`,
        );
        // CFLAG:478  = 3（变量语义：CFLAG 族，478）
        era.set(`cflag:${target}:478`, 3);
      } else if (
        era0(`mark:${target}:2`) <= 1 &&
        (era0(`cflag:${target}:478`) <= 1 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「你把我当成什么了……真是难看的趣味呢」`);
        await era.printAndWait(
          `${target_name}冷冷地看着${player_name}，眼里全是嫌弃……`,
        );
        // CFLAG:478  = 2（变量语义：CFLAG 族，478）
        era.set(`cflag:${target}:478`, 2);
      }
      return 0;
    }
  } else if (era_flag.selectcom == 105 && era0(`tequip:${target}:16`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (era0(`cflag:${target}:479`) <= 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「啊……不吸了吗……人家还胀着呢……」`);
      await era.printAndWait(
        `${target_name}托着自己的胸，故意晃了晃……`,
      );
      // CFLAG:479  = 3（变量语义：CFLAG 族，479）
      era.set(`cflag:${target}:479`, 3);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:479`) <= 1 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「……呜……魔王大人……就这样放着吗……」`);
      await era.printAndWait(
        `${target_name}捂着胸口，气息还没匀过来……`,
      );
      // CFLAG:479  = 2（变量语义：CFLAG 族，479）
      era.set(`cflag:${target}:479`, 2);
    } else if (era0(`cflag:${target}:479`) == 0 || era0('flag:7') == 2) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「……痛死了……都肿了……」`);
      await era.printAndWait(
        `${target_name}低头看着胸前的红印，好一会儿没说话……`,
      );
      // CFLAG:479  = 1（变量语义：CFLAG 族，479）
      era.set(`cflag:${target}:479`, 1);
    }
    return 0;
  }

  // —— 触手紧缚（COM106）→ JUMP COM44，tequip:44 ——
  if (era_flag.selectcom == 106 && era0(`tequip:${target}:44`)) {
    if (era0(`cflag:${target}:480`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「啊……动不了了……这个姿势……好棒……♪」`);
        await era.printAndWait(
          `${target_name}被吊在半空，脚尖离地只有一点点……`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「魔王大人……绑得好紧……」`);
        await era.printAndWait(
          `${target_name}试着动了动，触手只是更牢地贴上来……`,
        );
      } else {
        await era.printAndWait(`「放、放开我！动不了了啊！」`);
        await era.printAndWait(
          `${target_name}挣得整张脸都红了，触手纹丝不动……`,
        );
      }
      // CFLAG:480  = 1（变量语义：CFLAG 族，480；COM106 初回）
      era.set(`cflag:${target}:480`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:480`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「再紧一点……我喜欢这样被捆着……♪」`);
        await era.printAndWait(
          `${target_name}在束缚里调整着腰的位置，把身子摆成更好看的形状……`,
        );
        // CFLAG:480  = 6（变量语义：CFLAG 族，480）
        era.set(`cflag:${target}:480`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:480`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……魔王大人……这样绑着……我逃不掉了……」`);
        await era.printAndWait(
          `${target_name}抬眼看着${player_name}，没有一点求饶的意思……`,
        );
        // CFLAG:480  = 5（变量语义：CFLAG 族，480）
        era.set(`cflag:${target}:480`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:480`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……绑就绑吧……反正也挣不开……」`);
        await era.printAndWait(
          `${target_name}放弃了挣扎，只是把脸转向一边……`,
        );
        // CFLAG:480  = 4（变量语义：CFLAG 族，480）
        era.set(`cflag:${target}:480`, 4);
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (era0(`cflag:${target}:480`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「勒得痛……松、松一点……」`);
        await era.printAndWait(
          `${target_name}扭着身子，皮肤上已经勒出了一道道红痕……`,
        );
        // CFLAG:480  = 3（变量语义：CFLAG 族，480）
        era.set(`cflag:${target}:480`, 3);
      } else if (
        era0(`mark:${target}:2`) <= 1 &&
        (era0(`cflag:${target}:480`) <= 1 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「用这种方法……真是有够下作的」`);
        await era.printAndWait(
          `${target_name}别过头，声音却有点发虚……`,
        );
        // CFLAG:480  = 2（变量语义：CFLAG 族，480）
        era.set(`cflag:${target}:480`, 2);
      }
      return 0;
    }
  } else if (era_flag.selectcom == 106 && era0(`tequip:${target}:44`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (era0(`cflag:${target}:481`) <= 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「解开啦……真可惜……下次要绑久一点哦♪」`);
      await era.printAndWait(
        `${target_name}揉着被勒过的手腕，笑得很是享受……`,
      );
      // CFLAG:481  = 3（变量语义：CFLAG 族，481）
      era.set(`cflag:${target}:481`, 3);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:481`) <= 1 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「……嗯……身上还留着印子呢……」`);
      await era.printAndWait(
        `${target_name}摸着自己的手臂，一时站不太稳……`,
      );
      // CFLAG:481  = 2（变量语义：CFLAG 族，481）
      era.set(`cflag:${target}:481`, 2);
    } else if (era0(`cflag:${target}:481`) == 0 || era0('flag:7') == 2) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……终于松开了……」`);
      await era.printAndWait(
        `${target_name}一落地就靠着墙，肩膀还在抖……`,
      );
      // CFLAG:481  = 1（变量语义：CFLAG 族，481）
      era.set(`cflag:${target}:481`, 1);
    }
    return 0;
  }

  // —— 触手灌肠（COM107）→ JUMP COM46，tequip:46 ——
  if (era_flag.selectcom == 107 && era0(`tequip:${target}:46`)) {
    if (era0(`cflag:${target}:482`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「啊啊……灌进来了……肚子里面好烫……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}的小腹鼓起了一块，还在轻轻抽动……`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「呜……魔王大人……肚子……胀得难受……」`);
        await era.printAndWait(
          `${target_name}按住小腹，腿抖得几乎站不住……`,
        );
      } else {
        await era.printAndWait(`「等……等一下！那种粗的东西……！」`);
        await era.printAndWait(
          `${target_name}被人死死按着，只能看着它一寸寸推进来……`,
        );
      }
      // CFLAG:482  = 1（变量语义：CFLAG 族，482；COM107 初回）
      era.set(`cflag:${target}:482`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:482`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「灌吧……里面全都灌满……♪」`);
        await era.printAndWait(
          `${target_name}挺着腰把触手吞得更深，小腹又鼓了一圈……`,
        );
        // CFLAG:482  = 6（变量语义：CFLAG 族，482）
        era.set(`cflag:${target}:482`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:482`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「魔王大人……我……快要忍不住了……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}夹着腿，脸已经红透了……`,
        );
        // CFLAG:482  = 5（变量语义：CFLAG 族，482）
        era.set(`cflag:${target}:482`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:482`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……咕……别、别再灌了……」`);
        await era.printAndWait(
          `${target_name}按着小腹，腰却已经在不受控地颤……`,
        );
        // CFLAG:482  = 4（变量语义：CFLAG 族，482）
        era.set(`cflag:${target}:482`, 4);
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (era0(`cflag:${target}:482`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「胀……！太胀了……！」`);
        await era.printAndWait(
          `${target_name}死命忍着，额头上全是汗……`,
        );
        // CFLAG:482  = 3（变量语义：CFLAG 族，482）
        era.set(`cflag:${target}:482`, 3);
      } else if (
        era0(`mark:${target}:2`) <= 1 &&
        (era0(`cflag:${target}:482`) <= 1 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「真是……低级的趣味呢……」`);
        await era.printAndWait(
          `${target_name}咬着嘴唇，羞愤得不肯抬头……`,
        );
        // CFLAG:482  = 2（变量语义：CFLAG 族，482）
        era.set(`cflag:${target}:482`, 2);
      }
      return 0;
    }
  } else if ((era_flag.selectcom == 46 || era_flag.selectcom == 107) && era0(`tequip:${target}:46`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (era0(`cflag:${target}:483`) <= 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「啊啊……全都出来了……好痛快……♪」`);
      await era.printAndWait(
        `${target_name}整个人瘫了下去，还在轻轻地喘……`,
      );
      // CFLAG:483  = 3（变量语义：CFLAG 族，483）
      era.set(`cflag:${target}:483`, 3);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:483`) <= 1 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……呜……别看我……别看那边……」`);
      await era.printAndWait(
        `${target_name}用尽力气把脸埋起来，耳朵红透了……`,
      );
      // CFLAG:483  = 2（变量语义：CFLAG 族，483）
      era.set(`cflag:${target}:483`, 2);
    } else if (era0(`cflag:${target}:483`) == 0 || era0('flag:7') == 2) {
      await era.printAndWait(`「……出、出去……别再看了……」`);
      await era.printAndWait(
        `${target_name}缩成一团，连抬头的力气都没有了……`,
      );
      // CFLAG:483  = 1（变量语义：CFLAG 族，483）
      era.set(`cflag:${target}:483`, 1);
    }
    return 0;
  }

  // —— 触手口辱（COM108）→ 真身，tequip:98 ——
  // 嘴里堵着东西 ⇒ 台词只留喉音与断句，不做长句。
  if (era_flag.selectcom == 108 && era0(`tequip:${target}:98`)) {
    if (era0(`cflag:${target}:484`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「唔……唔嗯……♪」`);
        await era.printAndWait(
          `${target_name}自己把脸凑上去，喉咙一收一收地吞着……`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「唔……！呜……」`);
        await era.printAndWait(
          `${target_name}抬眼看着${player_name}，眼角已经湿了……`,
        );
      } else {
        await era.printAndWait(`「唔唔！唔……！」`);
        await era.printAndWait(
          `${target_name}的嘴被撑得合不上，推拒的手落在了自己脸上……`,
        );
      }
      // CFLAG:484  = 1（变量语义：CFLAG 族，484；COM108 初回）
      era.set(`cflag:${target}:484`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:484`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔嗯……还要……唔……♪」`);
        await era.printAndWait(
          `${target_name}把脸往前送，喉咙深处传出一声闷响……`,
        );
        // CFLAG:484  = 6（变量语义：CFLAG 族，484）
        era.set(`cflag:${target}:484`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:484`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……唔唔……呜……」`);
        await era.printAndWait(
          `${target_name}含着东西，眼泪顺着脸颊滑下来……`,
        );
        // CFLAG:484  = 5（变量语义：CFLAG 族，484）
        era.set(`cflag:${target}:484`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:484`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……咕……」`);
        await era.printAndWait(
          `${target_name}闭上了眼，肩膀塌下去，像是认了……`,
        );
        // CFLAG:484  = 4（变量语义：CFLAG 族，484）
        era.set(`cflag:${target}:484`, 4);
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (era0(`cflag:${target}:484`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔！唔唔……！」`);
        await era.printAndWait(
          `${target_name}的指甲掐进了${player_name}的手臂里……`,
        );
        // CFLAG:484  = 3（变量语义：CFLAG 族，484）
        era.set(`cflag:${target}:484`, 3);
      } else if (
        era0(`mark:${target}:2`) <= 1 &&
        (era0(`cflag:${target}:484`) <= 1 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔唔……唔！」`);
        await era.printAndWait(
          `${target_name}被呛出了泪，喉咙里全是咽不下去的声音……`,
        );
        // CFLAG:484  = 2（变量语义：CFLAG 族，484）
        era.set(`cflag:${target}:484`, 2);
      }
      return 0;
    }
  } else if (era_flag.selectcom == 108 && era0(`tequip:${target}:98`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (era0(`cflag:${target}:485`) <= 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「呼……哈……怎么拿出来了……再来嘛……♪」`);
      await era.printAndWait(
        `${target_name}抹了一下嘴角，还在往${player_name}手上凑……`,
      );
      // CFLAG:485  = 3（变量语义：CFLAG 族，485）
      era.set(`cflag:${target}:485`, 3);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:485`) <= 1 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「咳……咳……魔王大人……」`);
      await era.printAndWait(
        `${target_name}低着头，声音哑得不像话……`,
      );
      // CFLAG:485  = 2（变量语义：CFLAG 族，485）
      era.set(`cflag:${target}:485`, 2);
    } else if (era0(`cflag:${target}:485`) == 0 || era0('flag:7') == 2) {
      await era.printAndWait(`「咳！咳……哈……」`);
      await era.printAndWait(
        `${target_name}弯下腰，干呕了好几下才缓过来……`,
      );
      // CFLAG:485  = 1（变量语义：CFLAG 族，485）
      era.set(`cflag:${target}:485`, 1);
    }
    return 0;
  }

  // —— 触手凌辱阴茎（COM109）→ JUMP COM17，tequip:17 ——
  // 可用条件（`com-tentacle.js:234-239`）要求 TALENT:121（扶她）或 122（男）
  // ⇒ 这一支只会落在有阴茎的对象身上，分两句写：男身 / 扶她身。
  if (era_flag.selectcom == 109 && era0(`tequip:${target}:17`)) {
    if (era0(`cflag:${target}:486`) == 0 && allow_legacy_resist_first(target)) {
      if (era0(`talent:${target}:122`) == 1) {
        await era.printAndWait(`「唔……！那种东西……别碰……！」`);
        await era.printAndWait(
          `${target_name}的阴茎被带着肉瘤的触手一卷，整个人先弓了起来……`,
        );
      } else {
        await era.printAndWait(`「咿……！那里……！为什么我会有这种东西……！」`);
        await era.printAndWait(
          `${target_name}腿间多出来的那根被缠住，下面已经湿了一片……`,
        );
      }
      // CFLAG:486  = 1（变量语义：CFLAG 族，486；COM109 初回）
      era.set(`cflag:${target}:486`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:486`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「撸啊……别停……♪」`);
        await era.printAndWait(
          `${target_name}自己挺着腰，往那一圈圈肉瘤里送……`,
        );
        // CFLAG:486  = 6（变量语义：CFLAG 族，486）
        era.set(`cflag:${target}:486`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:486`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「魔王大人……我……要出来了……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}抓着${player_name}的袖子，膝盖抖得厉害……`,
        );
        // CFLAG:486  = 5（变量语义：CFLAG 族，486）
        era.set(`cflag:${target}:486`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:486`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……唔……别、别弄了……」`);
        await era.printAndWait(
          `${target_name}别开脸，可腰已经在往那只触手上贴……`,
        );
        // CFLAG:486  = 4（变量语义：CFLAG 族，486）
        era.set(`cflag:${target}:486`, 4);
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (era0(`cflag:${target}:486`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「住手……！别碰那里……！」`);
        await era.printAndWait(
          `${target_name}想把腿并起来，反被撑得更开……`,
        );
        // CFLAG:486  = 3（变量语义：CFLAG 族，486）
        era.set(`cflag:${target}:486`, 3);
      } else if (
        era0(`mark:${target}:2`) <= 1 &&
        (era0(`cflag:${target}:486`) <= 1 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「呵……你就这么想看我这副样子吗」`);
        await era.printAndWait(
          `${target_name}咬着牙冷笑，脖子上的筋却绷了起来……`,
        );
        // CFLAG:486  = 2（变量语义：CFLAG 族，486）
        era.set(`cflag:${target}:486`, 2);
      }
      return 0;
    }
  } else if (era_flag.selectcom == 109 && era0(`tequip:${target}:17`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (era0(`cflag:${target}:487`) <= 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「啊……停了……我还想再要嘛……♪」`);
      await era.printAndWait(
        `${target_name}自己伸手握上去，眼睛还看着${player_name}………`,
      );
      // CFLAG:487  = 3（变量语义：CFLAG 族，487）
      era.set(`cflag:${target}:487`, 3);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:487`) <= 1 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「……哈……魔王大人……」`);
      await era.printAndWait(`${target_name}喘着气，腿还在轻轻打颤……`);
      // CFLAG:487  = 2（变量语义：CFLAG 族，487）
      era.set(`cflag:${target}:487`, 2);
    } else if (era0(`cflag:${target}:487`) == 0 || era0('flag:7') == 2) {
      await era.printAndWait(`「……哈……哈……」`);
      await era.printAndWait(
        `${target_name}跪在地上，好一会儿才把气息压下去……`,
      );
      // CFLAG:487  = 1（变量语义：CFLAG 族，487）
      era.set(`cflag:${target}:487`, 1);
    }
    return 0;
  }

  // —— 穿脱衣服（COM110）→ 真身 `system/train/com-cloth.js:498` ——
  // 这一条与触手族**互斥**（`com_able110` 见到 tequip:90 就拒绝），
  // 语义是「调教者动手给她换/脱」，不是她自己换。
  if (era_flag.selectcom == 110) {
    if (era0(`cflag:${target}:488`) == 0 && allow_legacy_resist_first(target)) {
      await era.printAndWait(`「……要、要脱吗……」`);
      await era.printAndWait(
        `被${player_name}碰到衣服的那一刻，${target_name}的肩膀明显僵了一下……`,
      );
      // CFLAG:488  = 1（变量语义：CFLAG 族，488；COM110 初回）
      era.set(`cflag:${target}:488`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:488`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「想脱就脱吧……反正你是想看的吧♪」`);
        await era.printAndWait(
          `${target_name}自己把肩带拉了下来，动作用不着人催……`,
        );
        // CFLAG:488  = 6（变量语义：CFLAG 族，488）
        era.set(`cflag:${target}:488`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:488`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「魔王大人想看的话……我自己来……」`);
        await era.printAndWait(
          `${target_name}低着头，手指在扣子上试了好几次才对上……`,
        );
        // CFLAG:488  = 5（变量语义：CFLAG 族，488）
        era.set(`cflag:${target}:488`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:488`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……别看着……」`);
        await era.printAndWait(
          `${target_name}用手挡着，可到底没有退开……`,
        );
        // CFLAG:488  = 4（变量语义：CFLAG 族，488）
        era.set(`cflag:${target}:488`, 4);
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (era0(`cflag:${target}:488`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「别、别乱碰我的衣服……」`);
        await era.printAndWait(
          `${target_name}往后缩了半步，眼睛却不敢抬起来……`,
        );
        // CFLAG:488  = 3（变量语义：CFLAG 族，488）
        era.set(`cflag:${target}:488`, 3);
      } else if (
        era0(`mark:${target}:2`) <= 1 &&
        (era0(`cflag:${target}:488`) <= 1 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「你在干什么……别动手动脚的」`);
        await era.printAndWait(
          `${target_name}拍开了${player_name}的手一下，到底没能拦住……`,
        );
        // CFLAG:488  = 2（变量语义：CFLAG 族，488）
        era.set(`cflag:${target}:488`, 2);
      }
      return 0;
    }
  }

  // ============================================================
  // —— 自助舔舐（COM135）/ 自由局部调教（COM150）2026-10-19 补口上 ——
  //
  // **方向以实现为准**：
  // 135（`system/train/com-advanced.js:3665 message_b135`、`:3686 com135`）是
  // **对象用自己的嘴去够自己的下体**（正文「拿下自己的头、放到阴部处舔舐」；
  // `talent:121` 扶她时指令名印「自我口交」、否则「自助舔阴」），调教者只是
  // **旁观与催促** ⇒ 台词一侧永远是「被看着做」的那一边，不写「她去服侍谁」。
  // `order135()`（`:3512`）只是实行值判定（`实行值33`，`tequip:53` 时 +10），
  // 与台词无关，本层不重复算。
  //
  // 150（`system/train/com-tentacle.js:345 com150`）是**按对象自己的癖好调教**：
  // 指令名 = `fetish(cid)`（`cstr:<cid>:7`，见 `:75`）+「调教」，
  // 来源值档位由 `abl:4 局部感觉` 与 `abl:40 局部中毒` 分档（`:357-364`）。
  // ⚠ **不许写死任何一种癖好** —— `cstr:7` 是玩家在工房自由输入的字符串
  // （`page-shop-labo.js:2393-2394`），插进台词会出病句 ⇒ 只写「被照着自己
  // 那处癖好对待」的通用反应。
  //
  // **本组没有 ON / OFF 两套**（这两条不是「插着 / 拔掉」类指令，无 tequip
  // 状态机），只按对象状态分档；阶梯与本文件其余分支同构
  // （0 未做 → 1 初回 → 2 抗拒（mark:2 ≤ 1）→ 3 身子先认（mark:2 == 2）→
  // 4 屈服刻印Lv3（mark:2 == 3）→ 5 爱慕(85) → 6 淫乱(76)）；
  // `flag:7 == 2` 时旁路上限、每次出声。
  // **语感按本文件正文**（铁律 7）：自称「我」、称调教者「魔王大人」，
  // 黏人、情热、拖长音（「…」+「♪」+ `${heart(1)}`）；**低档不预设亲昵** ——
  // 2/3 档只到「我」与「你」，用「呵呵」式**俯视嘲讽**而不是骂人话。
  //
  // **槽位**（`_audit/probes/_slot-registry.cjs --claim 442 443 445 446 447 448`
  // 全绿，均为净空段）：K6 135→442、150→443；K7 135→445、150→446；
  // K8 135→447、150→448（三份正文各占一段，性格改写时不会读到别人的进度）。
  // 这两个号在 `facade/chara-kojo.js` 里**没有对应 getter**（门面是生成物，
  // 本工单只许改本文件）⇒ 一律 `era0()` / `era.set()` 直读直写；
  // **不要**改写成 `kojo.xxx = v` —— 那只挂在实例上、不进 CFLAG，
  // 每次都会重播初回（与触手族同一教训）。
  // ============================================================

  // —— 自助舔舐（COM135）——
  if (era_flag.selectcom == 135) {
    if (era0(`cflag:${target}:445`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「呵呵……要我自己来吗……好啊♪ 自己的味道，我可是比谁都清楚的哦${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}把脑袋从颈子上取下来捧在手里，舌头顺着自己的胯间一路往下，一点也不慌……`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「魔王大人……要我自己做这种事吗……呜……真是拿你没办法呢${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}红着脸把脑袋取下来捧在手里，凑到自己腿间，却还是伸出了舌头……`,
        );
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「……唔……不过是这样而已……看着吧……」`);
        await era.printAndWait(
          `${target_name}软软地把头摘下来，嘴上不屑，舌头却已经碰到了自己……`,
        );
      } else {
        await era.printAndWait(
          `「呵呵……真是有创意啊……让我自己舔自己……你也想得出来……」`,
        );
        await era.printAndWait(
          `${target_name}冷着眼不动，被按住后颈才一点点把脑袋取了下来……`,
        );
      }
      // CFLAG:445  = 1（变量语义：CFLAG 族，445；COM135 初回）
      era.set(`cflag:${target}:445`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:445`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊……还要……还要更深一点……我停不下来了……♪${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}不用人催就把脑袋摘下来捧在手里，舌头追着自己不肯放开，喉咙里全是水声……`,
        );
        // CFLAG:445  = 6（变量语义：CFLAG 族，445）
        era.set(`cflag:${target}:445`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:445`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「魔王大人……看着这样的我……呜……我……变得好奇怪了……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}一直望着${player_name}，一边舔着自己，一边故意把捧着的头举得更高……`,
        );
        // CFLAG:445  = 5（变量语义：CFLAG 族，445）
        era.set(`cflag:${target}:445`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:445`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……唔……随你便……我照做就是了……」`);
        await era.printAndWait(
          `${target_name}把脸扭开，手却已经自己把脑袋摘了下来，动作比刚才顺了许多……`,
        );
        // CFLAG:445  = 4（变量语义：CFLAG 族，445）
        era.set(`cflag:${target}:445`, 4);
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (era0(`cflag:${target}:445`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「我没有……是舌头……舌头自己伸过去的……！」`);
        await era.printAndWait(
          `${target_name}的腰在自己都没察觉的时候抬了起来，舌头也慢了一拍……`,
        );
        // CFLAG:445  = 3（变量语义：CFLAG 族，445）
        era.set(`cflag:${target}:445`, 3);
      } else if (
        era0(`mark:${target}:2`) <= 1 &&
        (era0(`cflag:${target}:445`) <= 1 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「呵呵……你在催我做什么呢……真是有趣……」`);
        await era.printAndWait(
          `${target_name}勉强把脑袋摘下来，舌头刚碰到就弹开，眼神冷得吓人……`,
        );
        // CFLAG:445  = 2（变量语义：CFLAG 族，445）
        era.set(`cflag:${target}:445`, 2);
      }
      return 0;
    }
  }

  // —— 自由局部调教（COM150）——
  // 指令名由实现印（`${fetish}调教`）；动态读取 `cstr:<cid>:7`（空值回落「那里」）。
  if (era_flag.selectcom == 150) {
    const fetish = String(era.get(`cstr:${target}:7`) || '').trim() || '那里';
    if (era0(`cflag:${target}:446`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「啊……对……就是${fetish}……再用力些……♪ 我早就等着你来碰了${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}不等吩咐就把${fetish}送到${player_name}手边，指哪儿翘哪儿……`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「魔王大人……那样碰${fetish}的话……我……会忍不住的……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}被碰到${fetish}的瞬间肩膀一缩，却没把手拍开……`,
        );
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「……唔……随便你碰${fetish}……反正我也不会开口求你的……」`);
        await era.printAndWait(
          `${target_name}平躺着不动，只有被碰到${fetish}时脚趾蜷了一下……`,
        );
      } else {
        await era.printAndWait(
          `「呵呵……又是这种小把戏……你以为碰${fetish}我就会有反应吗……」`,
        );
        await era.printAndWait(
          `${target_name}把腿并得死紧，被按着膝盖掰开时才明白过来要做什么……`,
        );
      }
      // CFLAG:446  = 1（变量语义：CFLAG 族，446；COM150 初回）
      era.set(`cflag:${target}:446`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:446`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「不够……还不够……${fetish}……再往深处一点……♪${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}抓着${player_name}的手腕往${fetish}压，自己先动了起来……`,
        );
        // CFLAG:446  = 6（变量语义：CFLAG 族，446）
        era.set(`cflag:${target}:446`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:446`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「魔王大人……${fetish}……我一直……都在等着……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}小声地说完，把脸转向墙壁，腰却朝着${player_name}的方向挪了半寸……`,
        );
        // CFLAG:446  = 5（变量语义：CFLAG 族，446）
        era.set(`cflag:${target}:446`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:446`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「……唔……随你碰${fetish}吧……反正我拦不住你……」`);
        await era.printAndWait(
          `${target_name}不再并腿，被碰到${fetish}只是咬住下唇，没有出声……`,
        );
        // CFLAG:446  = 4（变量语义：CFLAG 族，446）
        era.set(`cflag:${target}:446`, 4);
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (era0(`cflag:${target}:446`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「我没有……只是……只是${fetish}自己发烫而已……！」`);
        await era.printAndWait(
          `${target_name}嘴上这么说，被碰到${fetish}的时候皮肤却先起了细小的战栗……`,
        );
        // CFLAG:446  = 3（变量语义：CFLAG 族，446）
        era.set(`cflag:${target}:446`, 3);
      } else if (
        era0(`mark:${target}:2`) <= 1 &&
        (era0(`cflag:${target}:446`) <= 1 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「呵呵……碰${fetish}……你以为我会有什么反应吗……」`,
        );
        await era.printAndWait(
          `${target_name}把身体缩成一团，被碰到${fetish}时整个人都绷了起来……`,
        );
        // CFLAG:446  = 2（变量语义：CFLAG 族，446）
        era.set(`cflag:${target}:446`, 2);
      }
      return 0;
    }
  }

  // ============================================================
  // —— 阴茎互捅（COM122）2026-10-19 补口上 ——
  //
  // **方向以实现为准**：122（`system/train/com-advanced.js:1206 com122`、
  // `:1193 message_b122`）是**调教者与对象各自用阴茎相互摩擦**
  // （正文「用勃起的阴茎相互摩擦着…」；对象 PALAM:3 过 Lv 时
  // 「用已经湿掉的阴茎摩擦着自己的阴茎…」）—— **对等摩擦，不是插入**，
  // 不写谁插谁。与 109（`com-tentacle.js` 触手凌辱阴茎，单向被弄）、
  // 31（口交，单向被侍奉）不是同一件事。
  //
  // 门 `able122`（`com-advanced.js:167-182`）：对象须 `talent:121` 扶她 或
  // `talent:122` 男人；调教者须 121/122 或佩戴绑带式（`has_pband()`）；
  // `tequip:90/89/88/55` 与各类 guard 一律拦下 ⇒ 这一支**只会落在有阴茎的
  // 对象身上**，初回分两句写：男身 / 扶她身。
  // `order122()`（`:1028`）只是实行值判定，与台词无关，本层不重复算。
  //
  // **本层没有 ON / OFF 两套**（这条不是「插着 / 拔掉」类指令，无 tequip
  // 状态机），只按对象状态分档；阶梯与本文件其余分支同构
  // （0 未做 → 1 初回 → 2 抗拒（mark:2 ≤ 1）→ 3 身子先认（mark:2 == 2）→
  // 4 屈服刻印Lv3（mark:2 == 3）→ 5 爱慕(85) → 6 淫乱(76)）；
  // `flag:7 == 2` 时旁路上限、每次出声。
  // **语感按本文件正文**（铁律 7）：自称「我」、高档次称调教者
  // 「魔王大人」、黏人、拖长音（「…」+「♪」+ `${heart(1)}`）；
  // **低档不预设亲昵** —— 2/3 档只到「我」与「你」，用「呵呵」式
  // **俯视嘲讽**而不是骂人话。
  //
  // **槽位**（`_audit/probes/_slot-registry.cjs --claim 449 489 516` 全绿，
  // 均为净空段）：K6 122→449、K7 122→**489**、K8 122→516（三份正文各占一段，
  // 性格改写时不会读到别人的进度）。该号在 `facade/chara-kojo.js` 里
  // **没有对应 getter**（门面是生成物，本工单只许改本文件）⇒ 一律
  // `era0()` / `era.set()` 直读直写；**不要**改写成 `kojo.xxx = v` ——
  // 那只挂在实例上、不进 CFLAG，每次都会重播初回（与触手族同一教训）。
  // ============================================================

  // —— 阴茎互捅（COM122）——
  if (era_flag.selectcom == 122) {
    if (era0(`cflag:${target}:489`) == 0 && allow_legacy_resist_first(target)) {
      if (era0(`talent:${target}:122`) == 1) {
        // 男身
        await era.printAndWait(
          `「……唔……！要我用这根，跟你的贴在一起磨……？呵呵、还真是个奇怪的命令呢……」`,
        );
        await era.printAndWait(
          `${target_name}嘴上还在笑，胯下那根却先立了起来；两根贴到一处的时候，笑声断了一下……`,
        );
      } else {
        // 扶她身
        await era.printAndWait(
          `「……咿……！为什么我会有这种东西……还、还要跟你互相蹭……呜……」`,
        );
        await era.printAndWait(
          `${target_name}腿间多出来的那一根露在外面，两根刚蹭到一处，腿就软了一下……`,
        );
      }
      // CFLAG:489  = 1（变量语义：CFLAG 族，489；COM122 初回）
      era.set(`cflag:${target}:489`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:489`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊……魔王大人……好烫……我的也是……硬得发疼……再磨一会儿……求你了……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}自己把腰送上去，两根黏在一起来回蹭，谁也不用谁带……`,
        );
        // CFLAG:489  = 6（变量语义：CFLAG 族，489）
        era.set(`cflag:${target}:489`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:489`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「魔王大人……我的这个……和您的贴在一起……呜……好奇怪……明明不该是这种感觉的……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}低头看着两根蹭在一块，脸一直红到耳根，却始终没有退开……`,
        );
        // CFLAG:489  = 5（变量语义：CFLAG 族，489）
        era.set(`cflag:${target}:489`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:489`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……哼……随你高兴好了……反正我拦不住你……」`);
        await era.printAndWait(
          `${target_name}别开脸，腰却顺着${player_name}抽送的快慢摆动，比嘴诚实得多……`,
        );
        // CFLAG:489  = 4（变量语义：CFLAG 族，489）
        era.set(`cflag:${target}:489`, 4);
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (era0(`cflag:${target}:489`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('shoulder', target, 0.15)}「唔……！别、别贴过来……那种地方……又不会有什么感觉的……」`,
        );
        await era.printAndWait(
          `${target_name}嘴上这么说，两根一碰，腿根先绷紧了……`,
        );
        // CFLAG:489  = 3（变量语义：CFLAG 族，489）
        era.set(`cflag:${target}:489`, 3);
      } else if (
        era0(`mark:${target}:2`) <= 1 &&
        (era0(`cflag:${target}:489`) <= 1 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「呵呵……碰那种地方……你以为我会有什么反应吗……」`);
        await era.printAndWait(
          `${target_name}把身子拧向一边，被追着贴上来的时候，喉咙里漏出一声没压住的喘……`,
        );
        // CFLAG:489  = 2（变量语义：CFLAG 族，489）
        era.set(`cflag:${target}:489`, 2);
      }
      return 0;
    }
  }

  // ============================================================
  // —— 淋浴（COM18）/ 拘束衣穿着（COM47）/ 践踏（COM48）/
  //    肛门电极（COM49）2026-10-19 补口上 ——
  //
  // **方向与状态机一律以实现为准**：
  //   · 18（`system/train/com-toy.js:518 com18`；`:547`
  //     `set_tq(target, 18, 1 - tq(target, 18))`）—— **两态开关**。
  //     `message_b`（`:1498-1515`）印在**取反之前**；口上跑在指令**之后**
  //     ⇒ `tequip:18` 已置＝**刚开**、已清＝**刚关**。
  //   · 47（`system/train/com-sm.js:888 com47`；`:896` 脱下 / `:906` 穿上）
  //     —— **两态**，方向是**调教者给对象套上束缚衣**（被绑的是对象这边，
  //     `com47` 把 `tequip:47` 装在 TARGET 身上）。
  //   · 48（`com-sm.js:930 com48`）—— **一次性**，方向是**调教者用脚踩对象**：
  //     `message_b48`（`com-sm.js:2089-2093`）逐字是
  //     「${player_name}把${tname}的…阴茎、用脚踩着…」
  //     ⇒ 台词一侧永远是**被踩**的那一边，**不写「她去踩谁」**。
  //     ⚠ 同族的 `event_seitsu_ashikoki`（`:975-1010`）那句
  //     「${player}的阴茎被践踏着」与 `message_b48` **方向相反**（实现内部
  //     不一致，见交付回报「不确定处」）；本层以每次都会印的 `message_b48`
  //     为准，不跟那句走。
  //   · 49（`com-sm.js:1034 com49`；`:1116` toggle）—— **两态**，肛门电极
  //     的插入 / 拔出；`tequip:49` 已置＝刚插入、已清＝刚拔出。
  //
  // 档位梯子照本文件那把尺（`talent:76`→6 / `talent:85`→5 /
  // `mark:2==3`→4 / `mark:2==2`→3 / 其余→2，初回 `counter==0` 写 1）；
  // `flag:7 == 2` 时旁路上限、每次出声（本文件既有写法）。
  // **语感按本文件正文**（铁律 7）：自称「我」、句尾拖长音（「…」+「♪」）+
  // `${heart(1)}`，高档次称「魔王大人」，低档用「呵呵」式**俯视嘲讽**
  // 而不是骂人话。**低档不预设亲昵** —— 2/3 档只到「我」与「你」，
  // 不出现「魔王大人」、不带任何亲热词。
  //
  // **槽位**（`_audit/probes/_slot-registry.cjs --claim 136 137 138 139`
  // 全绿，均在净空段 132-150 内）：K7 18→136、47→137、48→138、49→139。
  // 这几个号在 `facade/chara-kojo.js` 里**没有对应 getter**（门面是生成物，
  // 本工单只许改本文件）⇒ 一律 `era0()` / `era.set()` 直读直写；
  // **不要**改写成 `kojo.xxx = v` —— 那只挂在实例上、不进 CFLAG，
  // 每次都会重播初回（与触手族同一教训）。
  // ============================================================

  // —— 淋浴（COM18，两态）——
  if (era_flag.selectcom == 18) {
    if (era0(`tequip:${target}:18`)) {
      // —— 刚开（`tequip:18` 已置）——
      if (era0(`cflag:${target}:136`) == 0) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「呵呵……那就麻烦你把我洗干净吧♪ 哪里都要洗到哦${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}仰起脸迎着水流，湿透的发丝贴在颈侧，还故意往水柱底下凑了凑……`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「魔王大人……水温……我觉得刚刚好……谢谢您……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}低着头站在水下，肩背绷得笔直，被水一浇才慢慢松开……`,
          );
        } else if (era0(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`「……唔……正好……我也懒得自己动手……快点吧……」`);
          await era.printAndWait(
            `${target_name}闭着眼任水从头顶浇下来，睫毛上挂着水珠，一句话也不多说……`,
          );
        } else {
          await era.printAndWait(
            `「呵呵……你要动手？我可不记得什么时候允许过你这种事……」`,
          );
          await era.printAndWait(
            `${target_name}抬手挡了一下，被水浇得睁不开眼，到底还是被按在了水柱底下……`,
          );
        }
        // CFLAG:136  = 1（变量语义：CFLAG 族，136；COM18 初回）
        era.set(`cflag:${target}:136`, 1);
        return 0;
      } else {
        if (
          era0(`talent:${target}:76`) == 1 &&
          (era0(`cflag:${target}:136`) <= 5 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(
            `「啊……再多冲一会儿……那里……我自己够不到的……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}把腰往前送，水顺着脊背往下淌，喉咙里漏出黏腻的一声……`,
          );
          // CFLAG:136  = 6（变量语义：CFLAG 族，136）
          era.set(`cflag:${target}:136`, 6);
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          (era0(`cflag:${target}:136`) <= 4 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(
            `「魔王大人……亲手替我洗……这种事……我……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}盯着${player_name}的手，被水汽熏红的脸一直没转开……`,
          );
          // CFLAG:136  = 5（变量语义：CFLAG 族，136）
          era.set(`cflag:${target}:136`, 5);
        } else if (
          era0(`mark:${target}:2`) == 3 &&
          (era0(`cflag:${target}:136`) <= 3 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(`「……哼……随你洗吧……反正我也拦不住……」`);
          await era.printAndWait(
            `${target_name}把脸扭到一边，被水冲过肩头时，肩膀塌了一下……`,
          );
          // CFLAG:136  = 4（变量语义：CFLAG 族，136）
          era.set(`cflag:${target}:136`, 4);
        } else if (
          era0(`mark:${target}:2`) == 2 &&
          (era0(`cflag:${target}:136`) <= 2 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(`「唔……！水……水有点烫……你是故意的吧……」`);
          await era.printAndWait(
            `${target_name}缩了一下脖子，皮肤被水烫得发红，却也没往后退……`,
          );
          // CFLAG:136  = 3（变量语义：CFLAG 族，136）
          era.set(`cflag:${target}:136`, 3);
        } else if (
          era0(`mark:${target}:2`) <= 1 &&
          (era0(`cflag:${target}:136`) <= 1 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「呵呵……别乱碰……我可没说要让你摸……」`);
          await era.printAndWait(
            `${target_name}别开脸任水浇着，被碰到时整个人都绷紧了……`,
          );
          // CFLAG:136  = 2（变量语义：CFLAG 族，136）
          era.set(`cflag:${target}:136`, 2);
        }
        return 0;
      }
    } else {
      // —— 刚关（`tequip:18` 已清）——
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:136`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……怎么停了……我还没洗完呢……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}还站在原地滴水，回过身来时，眼神有点黏人……`,
        );
        // CFLAG:136  = 6（变量语义：CFLAG 族，136）
        era.set(`cflag:${target}:136`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:136`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「魔王大人……已经好了吗……我身上还在滴水呢……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}抱着手臂站在水汽里，发梢的水一滴一滴落在地上……`,
        );
        // CFLAG:136  = 5（变量语义：CFLAG 族，136）
        era.set(`cflag:${target}:136`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:136`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……停了就停了吧……」`);
        await era.printAndWait(
          `${target_name}甩了甩湿掉的头发，没有再看${player_name}………`,
        );
        // CFLAG:136  = 4（变量语义：CFLAG 族，136）
        era.set(`cflag:${target}:136`, 4);
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (era0(`cflag:${target}:136`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……哈……总算停了……」`);
        await era.printAndWait(
          `${target_name}吐出一口气，湿漉漉地站在那里，脸还是红的……`,
        );
        // CFLAG:136  = 3（变量语义：CFLAG 族，136）
        era.set(`cflag:${target}:136`, 3);
      } else if (
        era0(`mark:${target}:2`) <= 1 &&
        (era0(`cflag:${target}:136`) <= 1 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「呵呵……把我淋成这样……你满意了？」`);
        await era.printAndWait(
          `${target_name}把湿透的衣服拢了拢，别过头去不再说话……`,
        );
        // CFLAG:136  = 2（变量语义：CFLAG 族，136）
        era.set(`cflag:${target}:136`, 2);
      }
      return 0;
    }
  }

  // —— 拘束衣穿着（COM47，两态）——
  if (era_flag.selectcom == 47) {
    if (era0(`tequip:${target}:47`)) {
      // —— 刚穿上（`tequip:47` 已置）——
      if (era0(`cflag:${target}:137`) == 0) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「呵呵……绑紧一点……我跑不掉的哦${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}自己把双臂伸进袖子里，还回头催了一句，一点也不见慌……`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「魔王大人……这样的话……我就动不了了……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}乖乖把手臂举起来，被袖子裹住的时候，脸一下子红了……`,
          );
        } else if (era0(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`「……唔……绑吧……反正我也挣不开……」`);
          await era.printAndWait(
            `${target_name}把手背到身后，任带子一圈圈缠上来，只是咬了下唇……`,
          );
        } else {
          await era.printAndWait(
            `「呵呵……这种东西……你以为套上就能困住我？」`,
          );
          await era.printAndWait(
            `${target_name}挣了两下，还是被按着把手臂塞进了袖子里……`,
          );
        }
        // CFLAG:137  = 1（变量语义：CFLAG 族，137；COM47 初回）
        era.set(`cflag:${target}:137`, 1);
        return 0;
      } else {
        if (
          era0(`talent:${target}:76`) == 1 &&
          (era0(`cflag:${target}:137`) <= 5 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……再紧一点……贴着皮肉……我喜欢这个……${heart(1)}」`);
          await era.printAndWait(
            `${target_name}在袖子里动了动手指，带子一收紧，喉咙里就漏出一声……`,
          );
          // CFLAG:137  = 6（变量语义：CFLAG 族，137）
          era.set(`cflag:${target}:137`, 6);
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          (era0(`cflag:${target}:137`) <= 4 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(`「魔王大人……手臂……被绑到背后了……${heart(1)}」`);
          await era.printAndWait(
            `${target_name}试着挣了一下，袖子纹丝不动，只好把脸低下去……`,
          );
          // CFLAG:137  = 5（变量语义：CFLAG 族，137）
          era.set(`cflag:${target}:137`, 5);
        } else if (
          era0(`mark:${target}:2`) == 3 &&
          (era0(`cflag:${target}:137`) <= 3 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(`「……哼……随你绑……反正我挣不开……」`);
          await era.printAndWait(
            `${target_name}不再挣了，垂着眼站在那里，姿势倒像是认了……`,
          );
          // CFLAG:137  = 4（变量语义：CFLAG 族，137）
          era.set(`cflag:${target}:137`, 4);
        } else if (
          era0(`mark:${target}:2`) == 2 &&
          (era0(`cflag:${target}:137`) <= 2 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(`「唔……！袖子……手臂动不了了……！」`);
          await era.printAndWait(
            `${target_name}扭着肩膀试了好几次，越是挣，带子收得越紧……`,
          );
          // CFLAG:137  = 3（变量语义：CFLAG 族，137）
          era.set(`cflag:${target}:137`, 3);
        } else if (
          era0(`mark:${target}:2`) <= 1 &&
          (era0(`cflag:${target}:137`) <= 1 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(`「呵呵……松开……这算什么……」`);
          await era.printAndWait(
            `${target_name}被裹在袖子里踢了两下腿，眼睛已经红了……`,
          );
          // CFLAG:137  = 2（变量语义：CFLAG 族，137）
          era.set(`cflag:${target}:137`, 2);
        }
        return 0;
      }
    } else {
      // —— 刚脱下（`tequip:47` 已清）——
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:137`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……解开做什么……我还没……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}揉着被勒红的手腕，语气里带着明摆着的不情愿……`,
        );
        // CFLAG:137  = 6（变量语义：CFLAG 族，137）
        era.set(`cflag:${target}:137`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:137`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……魔王大人……已经可以了吗……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}把手放下来，肩膀像是一下子轻了，又像有点失落……`,
        );
        // CFLAG:137  = 5（变量语义：CFLAG 族，137）
        era.set(`cflag:${target}:137`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:137`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……解开了……哼……」`);
        await era.printAndWait(
          `${target_name}活动着手臂，别开脸，没让${player_name}看到表情……`,
        );
        // CFLAG:137  = 4（变量语义：CFLAG 族，137）
        era.set(`cflag:${target}:137`, 4);
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (era0(`cflag:${target}:137`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……啊……手臂麻了……」`);
        await era.printAndWait(
          `${target_name}垂着手臂站了一会儿，才慢慢把手指伸直……`,
        );
        // CFLAG:137  = 3（变量语义：CFLAG 族，137）
        era.set(`cflag:${target}:137`, 3);
      } else if (
        era0(`mark:${target}:2`) <= 1 &&
        (era0(`cflag:${target}:137`) <= 1 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……总算松开了……」`);
        await era.printAndWait(
          `${target_name}把袖子甩到一边，退开两步，胸口起伏得厉害……`,
        );
        // CFLAG:137  = 2（变量语义：CFLAG 族，137）
        era.set(`cflag:${target}:137`, 2);
      }
      return 0;
    }
  }

  // —— 践踏（COM48，一次性）——
  // 方向：`message_b48` 逐字是「${player_name}把${tname}的…阴茎、用脚踩着…」
  // ⇒ 调教者踩对象，对象是被踩的一边。
  if (era_flag.selectcom == 48) {
    if (era0(`cflag:${target}:138`) == 0) {
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「呵呵……踩吧……用力踩……我早就等着了${heart(1)}」`);
        await era.printAndWait(
          `${target_name}自己把腰往${player_name}的脚底送，仰着头喘，一点也不像是被逼的……`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「魔王大人……用脚……踩我那里吗……呜……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}看着落下来的鞋底，没有躲，只把眼睛闭上了……`,
        );
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「……唔……踩就踩……我不会出声的……」`);
        await era.printAndWait(
          `${target_name}仰躺着不动，被踩住的瞬间，脚趾蜷了一下……`,
        );
      } else {
        await era.printAndWait(
          `「呵呵……用脚踩？你的嗜好还真是一言难尽呢……」`,
        );
        await era.printAndWait(
          `${target_name}往后缩，脚踝却被按住，鞋底压下来的时候整个人都僵了……`,
        );
      }
      // CFLAG:138  = 1（变量语义：CFLAG 族，138；COM48 初回）
      era.set(`cflag:${target}:138`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:138`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「啊……再用力……踩坏它算了……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}自己挺起腰迎上去，被踩得说不出整句，眼尾全是湿的……`,
        );
        // CFLAG:138  = 6（变量语义：CFLAG 族，138）
        era.set(`cflag:${target}:138`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:138`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「魔王大人……被您踩着……我居然……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}用手背挡住脸，腰却贴着鞋底没有挪开……`,
        );
        // CFLAG:138  = 5（变量语义：CFLAG 族，138）
        era.set(`cflag:${target}:138`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:138`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……哼……随你踩……反正我说不出拒绝……」`);
        await era.printAndWait(`${target_name}咬着牙不出声，膝盖却在发抖……`);
        // CFLAG:138  = 4（变量语义：CFLAG 族，138）
        era.set(`cflag:${target}:138`, 4);
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (era0(`cflag:${target}:138`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「唔……！别碾……那里……！」`);
        await era.printAndWait(`${target_name}的腰猛地一弹，又被人按了回去……`);
        // CFLAG:138  = 3（变量语义：CFLAG 族，138）
        era.set(`cflag:${target}:138`, 3);
      } else if (
        era0(`mark:${target}:2`) <= 1 &&
        (era0(`cflag:${target}:138`) <= 1 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「呵呵……把脚拿开……别用那种东西碰我……」`);
        await era.printAndWait(
          `${target_name}扭着身子想躲开，鞋底一压下来就整张脸都白了……`,
        );
        // CFLAG:138  = 2（变量语义：CFLAG 族，138）
        era.set(`cflag:${target}:138`, 2);
      }
      return 0;
    }
  }

  // —— 肛门电极（COM49，两态）——
  if (era_flag.selectcom == 49) {
    if (era0(`tequip:${target}:49`)) {
      // —— 刚插入（`tequip:49` 已置）——
      if (era0(`cflag:${target}:139`) == 0) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「呵呵……插进来吧……我这里早就等着了${heart(1)}」`);
          await era.printAndWait(
            `${target_name}自己把腰抬起来，异物一进去，喉咙里就滚出一声黏的……`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「魔王大人……那种东西……要放进我里面吗……呜……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}缩了一下，还是把腰沉下去，手指抓着床沿不敢松开……`,
          );
        } else if (era0(`abl:${target}:3`) >= 3) {
          await era.printAndWait(`「……唔……塞就塞……别指望我叫出声……」`);
          await era.printAndWait(
            `${target_name}深吸一口气，硬是把那口气咽了回去……`,
          );
        } else {
          await era.printAndWait(`「呵呵……把那种东西塞进来……你想得倒是周到……」`);
          await era.printAndWait(
            `${target_name}拼命夹紧，被掰开的时候，眼泪先掉了下来……`,
          );
        }
        // CFLAG:139  = 1（变量语义：CFLAG 族，139；COM49 初回）
        era.set(`cflag:${target}:139`, 1);
        return 0;
      } else {
        if (
          era0(`talent:${target}:76`) == 1 &&
          (era0(`cflag:${target}:139`) <= 5 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(`「……电流……再强一点……我里面……麻了……${heart(1)}」`);
          await era.printAndWait(
            `${target_name}的腰不受控地抖，声音都变了调，却还在讨更多……`,
          );
          // CFLAG:139  = 6（变量语义：CFLAG 族，139）
          era.set(`cflag:${target}:139`, 6);
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          (era0(`cflag:${target}:139`) <= 4 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(`「魔王大人……里面……在跳……${heart(1)}」`);
          await era.printAndWait(
            `${target_name}把脸埋进臂弯，臀却朝着${player_name}的方向抬了一点……`,
          );
          // CFLAG:139  = 5（变量语义：CFLAG 族，139）
          era.set(`cflag:${target}:139`, 5);
        } else if (
          era0(`mark:${target}:2`) == 3 &&
          (era0(`cflag:${target}:139`) <= 3 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(`「……哼……随你通电……我忍着就是了……」`);
          await era.printAndWait(
            `${target_name}把牙关咬得死紧，指尖把布料攥出了褶……`,
          );
          // CFLAG:139  = 4（变量语义：CFLAG 族，139）
          era.set(`cflag:${target}:139`, 4);
        } else if (
          era0(`mark:${target}:2`) == 2 &&
          (era0(`cflag:${target}:139`) <= 2 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(`「唔……！有东西在里面……动……！」`);
          await era.printAndWait(
            `${target_name}的腰自己缩了一下，被按住以后又慢慢松开……`,
          );
          // CFLAG:139  = 3（变量语义：CFLAG 族，139）
          era.set(`cflag:${target}:139`, 3);
        } else if (
          era0(`mark:${target}:2`) <= 1 &&
          (era0(`cflag:${target}:139`) <= 1 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(`「呵呵……拿出去……别把那种东西留在我身体里……」`);
          await era.printAndWait(
            `${target_name}夹着腿想把它挤出来，被人按住了腰动弹不得……`,
          );
          // CFLAG:139  = 2（变量语义：CFLAG 族，139）
          era.set(`cflag:${target}:139`, 2);
        }
        return 0;
      }
    } else {
      // —— 刚拔出（`tequip:49` 已清）——
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:139`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……拔出来做什么……我还没……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}的腰还悬着，里头空了以后，反而更难耐似的扭了一下……`,
        );
        // CFLAG:139  = 6（变量语义：CFLAG 族，139）
        era.set(`cflag:${target}:139`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:139`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……魔王大人……已经结束了吗……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}慢慢把身子放平，呼吸还没匀过来……`,
        );
        // CFLAG:139  = 5（变量语义：CFLAG 族，139）
        era.set(`cflag:${target}:139`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:139`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……拔了……哼……」`);
        await era.printAndWait(
          `${target_name}缓了一会儿才并上腿，一句话也没多说……`,
        );
        // CFLAG:139  = 4（变量语义：CFLAG 族，139）
        era.set(`cflag:${target}:139`, 4);
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (era0(`cflag:${target}:139`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……啊……终于拿出来了……」`);
        await era.printAndWait(
          `${target_name}整个人松下去，腰臀间还一阵阵轻微痉挛着……`,
        );
        // CFLAG:139  = 3（变量语义：CFLAG 族，139）
        era.set(`cflag:${target}:139`, 3);
      } else if (
        era0(`mark:${target}:2`) <= 1 &&
        (era0(`cflag:${target}:139`) <= 1 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「呵呵……总算拿走了……」`);
        await era.printAndWait(
          `${target_name}立刻缩到一边，眼睛红得厉害，看都不看那东西一眼……`,
        );
        // CFLAG:139  = 2（变量语义：CFLAG 族，139）
        era.set(`cflag:${target}:139`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 0) {
    if (era0(`cflag:${target}:301`) == 0) {
      mark_first_played();
      if (era0(`mark:${target}:2`) >= 2) {
        await era.printAndWait(
          `「嗯……呼、唔……嗯……不能再温柔一点吗？……啊……嗯……啊嗯」`,
        );
        await era.printAndWait(
          `${target_name}的身体因为被爱抚扭动着，吐出叹息般的呻吟……`,
        );
      } else {
        if (era0(`abl:${master}:12`) > 5) {
          await era.printAndWait(`「嗯啊……只是感觉有些痒而已……快点把手拿开」`);
          await era.printAndWait(
            `${target_name}的身体扭动着，想从${player_name}的爱抚中逃走……`,
          );
        } else {
          await era.printAndWait(`「要做什么……？呵呵、你这种人也想爱抚我？」`);
          await era.printAndWait(
            `${target_name}因为${player_name}笨拙的爱抚技巧而嘲笑着……`,
          );
        }
      }
      // CFLAG:301  = 1（变量语义：CFLAG 族，301）
      era.set(`cflag:${target}:301`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:301`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「再激烈一些……我的身体啊……啊嗯……想要更多的……啊哈……嗯啊啊啊！」`,
        );
        await era.printAndWait(
          `${target_name}的身体因为爱抚不住的扭动着，就像是在跳淫荡的舞蹈一样。`,
        );
        await era.printAndWait(`她已经敏感到了令人吃惊的地步。`);
        if (
          rand_n(2) == 0 &&
          (era0(`stain:${target}:0`) < 2 ||
            era0(`stain:${target}:0`) == 16 ||
            era0(`stain:${target}:0`) == 17 ||
            era0(`talent:${master}:64`) ||
            era_flag.assiplay) &&
          era0(`tequip:${target}:45`) == 0 &&
          era0(`cflag:${target}:16`) != -1
        ) {
          await era.printAndWait(
            `「啊咿……嗯啊……嗯呼……嗯……啊呼……更……更进一步也不要紧哦？」`,
          );
          await era.printAndWait(
            `${target_name}和${player_name}激烈的接吻着摩擦着身体，进一步要求你的爱抚、`,
          );
          await era.printAndWait(
            `「嗯啊……呼啊呼啊……进入……进入我身体也没有关系哦，不管是胸部还是小穴都已经饥渴难耐了${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「啊……我的奶子好难受……更多的揉弄它吧……啊……嗯呼呜呜……啊……啊咿～${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}每次被爱抚身体都疯狂的扭动着，毫不顾忌的大声淫叫……`,
          );
        }
        // CFLAG:301  = 6（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:301`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「呼……再更多的给我、身体……啊嗯……抚摸我的身体把……啊嗯……啊……啊呼${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}被${player_name}抚摸着，因为过于刺激连表情都出神了，只盼望着${player_name}进一步行动。`,
        );
        if (
          rand_n(2) == 0 &&
          (era0(`stain:${target}:0`) < 2 ||
            era0(`stain:${target}:0`) == 16 ||
            era0(`stain:${target}:0`) == 17 ||
            era0(`talent:${master}:64`) ||
            era_flag.assiplay) &&
          era0(`tequip:${target}:45`) == 0 &&
          era0(`cflag:${target}:16`) != -1
        ) {
          await era.printAndWait(
            `「呼嗯……嗯……吸……呼……更激烈的和我接吻吧……嗯吸……嗯呼呼${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}和${target_name}的舌头互相纠缠着，挑逗着敏感地带。`,
          );
          await era.printAndWait(`「嗯呼……啊……那、那里、更加的……我……啊啊♪」`);
        } else {
          await era.printAndWait(
            `「亲爱的魔王大人啊……啊啊……更多的爱我吧……${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}紧抱着${target_name}的身体、抚摸着敏感地带、手在蜜裂处挑逗着……`,
          );
        }
        // CFLAG:301  = 5（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:301`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「啊啊……那里……那里是……咕……呜……啊……啊嗯！」`);
        await era.printAndWait(
          `${target_name}因为${player_name}的爱抚身体激烈的抖动着。`,
        );
        await era.printAndWait(
          `已经屈服了的${target_name}无论被${player_name}抚摸任何地方也无法拒绝。`,
        );
        if (
          rand_n(2) == 0 &&
          (era0(`stain:${target}:0`) < 2 ||
            era0(`stain:${target}:0`) == 16 ||
            era0(`stain:${target}:0`) == 17 ||
            era0(`talent:${master}:64`) ||
            era_flag.assiplay) &&
          era0(`tequip:${target}:45`) == 0 &&
          era0(`cflag:${target}:16`) != -1
        ) {
          await era.printAndWait(
            `「呼啊……啊……我、我……这样……嗯……嗯呼……嗯呜呜……呼啊」`,
          );
          await era.printAndWait(
            `压住了${target_name}的嘴唇、也只留下了呻吟和喘息的空间……`,
          );
        } else {
          await era.printAndWait(
            `「啊啊……啊嗯……啊……我……不行了……啊、呵、呵、呜咿！」`,
          );
          await era.printAndWait(
            `${target_name}在${player_name}的手臂中挣扎着，很可爱的样子……`,
          );
        }
        // CFLAG:301  = 4（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 4);
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (era0(`cflag:${target}:301`) <= 2 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「嗯……呼、呼唔……嗯……不能再温柔一点吗？……啊……嗯……啊嗯」`,
          );
        } else {
          await era.printAndWait(
            `「啊……呼嗯……竟然对我做这种事……啊嗯……我可是很介意的……嗯！我不会原谅你了……啊！」`,
          );
        }
        await era.printAndWait(
          `${target_name}的身体因为被爱抚扭动着，吐出叹息般的呻吟……`,
        );
        // CFLAG:301  = 3（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 3);
      } else if (
        era0(`mark:${target}:2`) <= 1 &&
        (era0(`cflag:${target}:301`) <= 1 || era0('flag:7') == 2)
      ) {
        if (era0(`abl:${master}:12`) > 5) {
          await era.printAndWait(`「嗯啊……只是感觉有些痒而已……快点把手拿开」`);
          await era.printAndWait(
            `${target_name}的身体扭动着，想从${player_name}的爱抚中逃走……`,
          );
        } else {
          await era.printAndWait(
            `「你在做什么呢？简直就像一只小蚯蚓在蠕动一样」`,
          );
          await era.printAndWait(
            `${target_name}嘲笑着${player_name}笨拙的爱抚技巧……`,
          );
        }
        // CFLAG:301  = 2（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 1) {
    if (era0(`cflag:${target}:302`) == 0 && allow_legacy_resist_first(target)) {
      if (era0(`talent:${target}:0`) == 1) {
        await era.printAndWait(
          `「啊啊！翻开什么的！……哎哎、感觉好奇怪……你，你居然把我的……处女膜再生了吗……咕呜……」`,
        );
        await era.printAndWait(
          `${target_name}因为被${player_name}扒开蜜裂而满脸通红的害羞着……`,
        );
      } else {
        if (era0(`abl:${master}:12`) > 5) {
          await era.printAndWait(`「啊呜……咕……嗯嗯……舌头……在我的里面……啊啊啊！」`);
          await era.printAndWait(
            `${target_name}因为${player_name}的舔阴扭动着腰身呻吟着……`,
          );
        } else {
          await era.printAndWait(
            `「嗯……嗯呼呼……好难为情啊、喏、好好舔啊要是舒服了我就原谅你♪」`,
          );
          await era.printAndWait(
            `${target_name}边笑，边接受了${player_name}的舔阴……`,
          );
        }
      }
      // CFLAG:302  = 1（变量语义：CFLAG 族，302）
      era.set(`cflag:${target}:302`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:302`) <= 4 || era0('flag:7') == 2)
      ) {
        const _p2c = pick_p2c_branch('k7_c1_76', rand_n, 2);
        if (_p2c === 0) {
          await era.printAndWait(
            `「再激烈一点……狠狠的吮吸玩弄我的小穴吧～${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}因为蜜裂被人舔咬咀嚼着，整个人都因为快感呆滞了，口水垂下。`,
          );
          await era.printAndWait(
            `「啊啊……啊……好棒……好棒……舌头在最深处${heart(1)} 真、真是太棒了……更多的舔、玩弄我的小穴吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的每次喘息呻吟都伴随着爱液四溅……`,
          );
        } else if (_p2c === 1) {
          await era.printAndWait(`「啊啦，魔王大人舔得这么卖力，我的腿都要合不拢了呢……再往深处来一点吧${heart(1)}」`);
          await era.printAndWait(`${target_name}慵懒地扬起下巴，纤指穿过你的发丝轻轻往下按，毫不掩饰眼底的愉悦。`);
        } else {
          await era.printAndWait(`「呵呵，这么迷恋我的味道吗？那就别客气，把溢出来的蜜汁一滴不剩都尝干净吧${heart(1)}」`);
          await era.printAndWait(`${target_name}大方敞开双腿迎合着你的唇舌，随着舔舐微微弓起纤腰。`);
        }
        // CFLAG:302  = 5（变量语义：CFLAG 族，302）
        era.set(`cflag:${target}:302`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:302`) <= 3 || era0('flag:7') == 2)
      ) {
        const _p2c = pick_p2c_branch('k7_c1_85', rand_n, 2);
        if (_p2c === 0) {
          await era.printAndWait(
            `「啊嗯……嗯……不要舔啊……那样……啊啊……会弄脏魔王大人的嘴……嗯……啊、啊呜啊啊啊啊！」`,
          );
          await era.printAndWait(
            `${target_name}的蜜裂被尽情的舔舐着。爱液一股一股的冒出来滋润了${player_name}的嘴。`,
          );
          await era.printAndWait(
            `「不行了……已、又要去了……啊……啊啊啊……嗯……啊咿～${heart(1)}」`,
          );
        } else if (_p2c === 1) {
          await era.printAndWait(`「讨厌啦，让堂堂魔王大人伏在腿间伺候我，心里既羞耻又甜得发慌呢${heart(1)}」`);
          await era.printAndWait(`${target_name}轻笑着轻抚你的头顶，双腿却因敏感的刺激微微发颤。`);
        } else {
          await era.printAndWait(`「真是拿你没办法呀，每次被你这样细细舔弄，我连端庄的架子都端不住了${heart(1)}」`);
          await era.printAndWait(`${target_name}羞赧地遮住微红的眼角，顺从地任你品尝不断溢出的蜜液。`);
        }
        // CFLAG:302  = 4（变量语义：CFLAG 族，302）
        era.set(`cflag:${target}:302`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:302`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「哈……啊……啊……咕……嗯呼啊！」`);
        await era.printAndWait(
          `${target_name}的蜜裂被激烈的舔舐着，阴唇都翻了出来。`,
        );
        await era.printAndWait(`「我、我这……这样下去……啊啊……啊……嗯……咕呜呜！」`);
        // CFLAG:302  = 3（变量语义：CFLAG 族，302）
        era.set(`cflag:${target}:302`, 3);
      } else if (era0(`cflag:${target}:302`) <= 1 || era0('flag:7') == 2) {
        if (era0(`abl:${master}:12`) > 5) {
          await era.printAndWait(`「啊啊……这样的！小穴最里面……舌头……啊啊啊！」`);
          await era.printAndWait(
            `${target_name}因为${player_name}的舔阴扭动着腰身呻吟着……`,
          );
        } else {
          await era.printAndWait(
            `「嗯……嗯呼呼……好难为情啊、喏、好好舔啊要是舒服了我就原谅你♪」`,
          );
          await era.printAndWait(
            `${target_name}边笑，边接受了${player_name}的舔阴……`,
          );
        }
        // CFLAG:302  = 2（变量语义：CFLAG 族，302）
        era.set(`cflag:${target}:302`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 2) {
    if (era0(`cflag:${target}:303`) == 0) {
      mark_first_played();
      const k7_m3 = era0(`mark:${target}:3`);
      const k7_m2 = era0(`mark:${target}:2`);
      const k7_married = era0(`cflag:${target}:609`) !== 0 || era0(`talent:${target}:157`) !== 0;
      if (era0(`talent:${target}:76`) == 1 && k7_m3 < 2) {
        await era.printAndWait(
          `「连身后那处都想亲手碰一碰吗，魔王大人……既然是您，我不会躲开的。请顺着您的心意来吧${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}耳尖透红，却坦然塌下腰背，主动将紧致的后庭迎向${player_name}的指尖。`,
        );
      } else if ((era0(`talent:${target}:85`) == 1 || k7_married) && k7_m3 < 2) {
        await era.printAndWait(
          `「魔王大人，您要碰的地方……是后面吗？那里我还从没让人触碰过，实在有些难为情。」`,
        );
        await era.printAndWait(
          `${target_name}抿紧唇角，指尖微微攥住床单，却没有退开半分，只低声补了一句。`,
        );
        await era.printAndWait(
          `「……不过，既然是魔王大人，我愿意试着交托给您。请轻一点，好吗${heart(1)}」`,
        );
      } else if (k7_m2 >= 2 && k7_m3 < 2) {
        await era.printAndWait(
          `「等等，你的手指怎么往后面去了……那里并不是该被碰的地方。别、别这么突然，先慢一点。」`,
        );
        await era.printAndWait(
          `${target_name}眉头微蹙，声音里带着几分窘迫，紧绷的臀线却终究没有推开${player_name}的手。`,
        );
      } else if (has_body_gap(target, 2)) {
        await era.printAndWait(
          `「别处已经被你弄得站都站不稳了，现在居然还想碰我后面……你未免太得寸进尺了！」`,
        );
        await era.printAndWait(
          `${target_name}原本发软的肩背瞬间绷直，指腹一擦过陌生的后庭，她的呼吸顿时乱了半拍。`,
        );
      } else if (era0(`abl:${target}:3`) >= 3) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「啊啊……啊……不、不行啊……不能再被这样玩弄了……啊……呜咿！」`,
        );
        await era.printAndWait(
          `${target_name}被开发了的肛门，接受着${player_name}的爱抚、感受到了极大的快感……`,
        );
      } else if (era0(`abl:${master}:12`) > 5) {
        await era.printAndWait(
          `「咕呜……呜呜呜呜……真、真让人感觉恶心……啊啊……再、再也不想这样了……」`,
        );
        await era.printAndWait(
          `${target_name}因为肛门被爱抚邹着眉头，似乎在忍耐着那个奇妙的感觉……`,
        );
      } else {
        await era.printAndWait(
          `「啊啊！好痛啊！痛死人了！快点给我停下来停下来啊！」`,
        );
        await era.printAndWait(
          `${target_name}因为肛门被爱抚痛苦的发出悲鸣，从${player_name}的手中逃走……`,
        );
      }
      // CFLAG:TARGET:303  = 1（变量语义：CFLAG 族，TARGET:303）
      era.set(`cflag:${target}:303`, 1);
      return 0;
    } else {
      const P =
        (era0(`palam:${target}:3`) || 0) + (era0(`delta:${target}:3`) || 0); // P = PALAM:3 + UP:3

      if (
        era0(`talent:${target}:76`) == 1 &&
        P >= PALAMLV[2] &&
        (era0(`cflag:${target}:303`) <= 6 || era0('flag:7') == 2)
      ) {
        const _p2c = pick_p2c_branch('k7_c2_76_wet', rand_n, 2);
        if (_p2c === 0) {
          await era.printAndWait(
            `「呼唔啊啊……肛门好有感觉啊……啊嗯啊啊啊啊！这个！这个真是不错啊！……啊啊${heart(1)}」`,
          );
          if (era0(`abl:${target}:3`) >= 3) {
            await era.printAndWait(
              `「呼啊啊……啊……啊……嗯……咕嗞咕嗞的！我的肛门变得乱七八糟了啊啊啊${heart(1)}」`,
            );
          }
          await era.printAndWait(
            `${target_name}的肛门因为充分的润滑了，${player_name}的手指咕嗞咕嗞的轻易插了进去……`,
          );
        } else if (_p2c === 1) {
          await era.printAndWait(`「啊啦，连后庭都被魔王大人调教得这么听话，手指一滑进来就舒畅得直发抖呢${heart(1)}」`);
          await era.printAndWait(`${target_name}回眸浅笑，主动放松后穴迎合着你指节的抽插。`);
        } else {
          await era.printAndWait(`「呵呵，既然已经润得这么透彻了，魔王大人就不必客气，再往深处搅一搅吧${heart(1)}」`);
          await era.printAndWait(`${target_name}伏低身段塌下腰肢，任由你肆意玩弄彻底软化的后穴。`);
        }
        // CFLAG:303  = 7（变量语义：CFLAG 族，303）
        era.set(`cflag:${target}:303`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        P < PALAMLV[2] &&
        (era0(`cflag:${target}:303`) <= 5 || era0('flag:7') == 2)
      ) {
        const _p2c = pick_p2c_branch('k7_c2_76_dry', rand_n, 2);
        if (_p2c === 0) {
          await era.printAndWait(
            `「啊嗯……不行啊魔王大人……请稍微慢一点……啊？啊……嗯咕……啊呜！」`,
          );
          await era.printAndWait(
            `是因为润滑还不够吗？${target_name}发出了痛苦的呻吟声……`,
          );
        } else if (_p2c === 1) {
          await era.printAndWait(`「嘶……魔王大人也太心急了，这儿还没完全润开呢，明知道我最怕疼的嘛。」`);
          await era.printAndWait(`${target_name}微蹙眉头轻哼一声，却仍强忍着紧涩慢慢放松配合你。`);
        } else {
          await era.printAndWait(`「先在外面多揉一会儿好不好？等我彻底松软下来，你想怎么折腾都可以哦${heart(1)}」`);
          await era.printAndWait(`${target_name}回过头朝你无奈浅笑，指尖微微抓紧了床单。`);
        }
        // CFLAG:303  = 6（变量语义：CFLAG 族，303）
        era.set(`cflag:${target}:303`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        P >= PALAMLV[2] &&
        (era0(`cflag:${target}:303`) <= 4 || era0('flag:7') == 2)
      ) {
        const _p2c = pick_p2c_branch('k7_c2_85_wet', rand_n, 2);
        if (_p2c === 0) {
          await era.printAndWait(
            `「啊啊啊啊！我的屁股……嗯……啊嗯……发出奇怪的声音了……呜、真是太令人羞耻了！」`,
          );
          if (era0(`abl:${target}:3`) >= 3) {
            await era.printAndWait(
              `「哈啊啊……啊……啊……嗯……好舒服……但是……啊啊……嗯好羞耻啊${heart(1)}」`,
            );
          }
          await era.printAndWait(
            `${target_name}的肛门因为充分的润滑了，${player_name}的手指咕嗞咕嗞的轻易插了进去……`,
          );
        } else if (_p2c === 1) {
          await era.printAndWait(`「讨厌啦，连这么隐秘的地方都被你摸得又软又热……不过既然是魔王大人，我也就认了${heart(1)}」`);
          await era.printAndWait(`${target_name}耳根泛红，顺着你轻柔的动作缓缓吐气放松。`);
        } else {
          await era.printAndWait(`「明明以前连想都不敢想这种事，现在只要听着你的声音，后穴竟也会自己迎合起来呢${heart(1)}」`);
          await era.printAndWait(`${target_name}微微偏过脸掩饰羞意，乖巧地承接你指尖的探索。`);
        }
        // CFLAG:303  = 5（变量语义：CFLAG 族，303）
        era.set(`cflag:${target}:303`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        P < PALAMLV[2] &&
        (era0(`cflag:${target}:303`) <= 3 || era0('flag:7') == 2)
      ) {
        const _p2c = pick_p2c_branch('k7_c2_85_dry', rand_n, 2);
        if (_p2c === 0) {
          await era.printAndWait(
            `「啊、我的屁股……啊啊……能、再稍微再弄湿一点吗……嗯……啊嗯……！」`,
          );
          await era.printAndWait(
            `是因为润滑还不够吗？${target_name}发出了痛苦的呻吟声……`,
          );
        } else if (_p2c === 1) {
          await era.printAndWait(`「魔王大人，慢一点……还有点干涩呢，我怕疼，先轻柔地帮我润一润好吗？」`);
          await era.printAndWait(`${target_name}轻咬下唇忍着不适，仍努力配合着不让身体僵硬。`);
        } else {
          await era.printAndWait(`「真是的，稍微体贴一下人嘛……我又不会躲开，多给我一点准备时间好不好？」`);
          await era.printAndWait(`${target_name}眼中带着几分娇嗔与依赖，顺从地等待你放缓动作。`);
        }
        // CFLAG:303  = 4（变量语义：CFLAG 族，303）
        era.set(`cflag:${target}:303`, 4);
      } else if (
        P >= PALAMLV[2] &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:303`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「啊啊……啊……不、不行……再这样玩弄的话……啊……嗯咕！」`);
        await era.printAndWait(
          `${target_name}被充分开发的肛门很轻松的就用手指插了进去，因为${player_name}的爱抚、产生了相当的快感。`,
        );
        await era.printAndWait(
          `「连这么肮脏的地方都要玩弄吗……啊……啊啊……啊啊啊啊啊啊！」`,
        );
        await era.printAndWait(
          `故意激烈的玩弄起来，${target_name}的脸色随着涌出的快感变红了……`,
        );
        // CFLAG:303  = 3（变量语义：CFLAG 族，303）
        era.set(`cflag:${target}:303`, 3);
      } else if (era0(`cflag:${target}:223`) <= 1 || era0('flag:7') == 2) {
        if (era0(`abl:${master}:12`) > 5) {
          await era.printAndWait(
            `「反正，做这种事情也只会让人感到厌恶而言……啊啊、停、停下来……」`,
          );
          await era.printAndWait(
            `${target_name}因为肛门被爱抚邹着眉头，似乎在忍耐着那个奇妙的感觉……`,
          );
        } else {
          await era.printAndWait(
            `「变态！真是脏死了太肮脏了！不要再玩弄那样的地方了！」`,
          );
          await era.printAndWait(
            `${target_name}因为肛门被爱抚痛苦的发出悲鸣，从${player_name}的手中逃走了……`,
          );
        }
        // CFLAG:303  = 2（变量语义：CFLAG 族，303）
        era.set(`cflag:${target}:303`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 3) {
    if (era0(`cflag:${target}:304`) == 0) {
      mark_first_played();
      await era.printAndWait(`「咕……嗯……啊、看到我自慰而感到兴奋了吗……？」`);
      if (
        era0(`talent:${target}:76`) == 1 ||
        era0(`talent:${target}:85`) == 1
      ) {
        await era.printAndWait(
          `「啊啊……没关系……变成这样的小穴……全部都看见吧……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}一边在你面前自慰着，一边吐出热烈的呻吟声……`,
        );
      } else {
        await era.printAndWait(`「咔、真是最差劲了！咕……呜呜……咕～！」`);
        await era.printAndWait(
          `${target_name}一边露出快要哭出来的表情一边被迫自慰着……`,
        );
      }
      // CFLAG:TARGET:304  = 1（变量语义：CFLAG 族，TARGET:304）
      era.set(`cflag:${target}:304`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`talent:${target}:0`) == 1 &&
        (era0(`cflag:${target}:304`) <= 8 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「呵呵……我的处女膜很好的再生了啊、魔王大人～${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}扒开自己的小穴，叽咕叽咕的自慰着。`,
        );
        await era.printAndWait(
          `「随魔王大人高兴，不管多少次处女也可以被魔王大人夺走哦……呵呵呵${heart(1)}」`,
        );
        // CFLAG:304  = 9（变量语义：CFLAG 族，304）
        era.set(`cflag:${target}:304`, 9);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:31`) >= 3 &&
        (era0(`cflag:${target}:304`) <= 7 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「啊啊嗯……自慰最棒了${heart(1)} 啊啊手完全停不下来${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的手疯狂的自慰着，像潮吹一样爱液到处飞溅。`,
          );
          await era.printAndWait(
            `「啊嗯……在魔王大人的调教下，我已经变成这么淫乱的女人了啊……啊啊啊${heart(1)}」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「哈啊哈啊……我每天晚上都会这样自慰${heart(1)} 啊啊……啊嗯……这……太棒了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}轻车熟路的用各种手势自慰着，一边说着猥琐的话，一边呻吟一边疯狂自慰。`,
          );
          await era.printAndWait(
            `「啊啊……啊嗯……啊啊……哈啊哈啊……魔王大人魔王大人啊……我的小穴好想被侵犯，好想要大肉棒插进来，想要的不得了！${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「哈唔……自慰最高……啊啊${heart(1)} ……整个人都要飞起来了……呵啊……哈啊啊啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的情欲已经完全显露在眼神中，被${player_name}看着，完全沉浸在了自慰的快感中。`,
          );
          await era.printAndWait(
            `「咿啊……咿嗯嗯……唔啊啊……啊啊～${heart(1)} 咿啊哈啊……自慰实在太棒了……啊啊……唔啊啊……啊呼啊……${heart(1)}」`,
          );
          await era.printAndWait(
            `谁能想到那个自慰狂的姿态会是从前那个心高气傲的亲卫队队长呢……`,
          );
        }
        // CFLAG:304  = 8（变量语义：CFLAG 族，304）
        era.set(`cflag:${target}:304`, 8);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:31`) < 3 &&
        (era0(`cflag:${target}:304`) <= 6 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「嗯……啊啊嗯……啊呼……啊啊……比起自慰更想用魔王大人的手来……嗯呼呼……嗯……啊啊嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}虽然嘴上抱怨着，但是自慰的手并没有停下来。`,
          );
          await era.printAndWait(
            `「啊啊嗯……嗯、哈啊嗯……啊啊～啊……不、已经要不行了……啊啊嗯${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「哈啊……手淫好舒服啊……嗯……啊嗯……啊、呜咿、魔王大人快看我♪」`,
          );
          await era.printAndWait(
            `${target_name}像是炫耀一样分开双腿，手在蜜裂处抽动着。已经湿透了的蜜裂发出淫靡猥琐的声音。`,
          );
          await era.printAndWait(
            `「啊啊嗯……嗯……啊……啊呼……在我的手淫下兴奋起来了吧……需要的时候可以随时使用我的身体哦${heart(1)} 嗯啊啊哈哼啊${heart(1)}」`,
          );
        }
        // CFLAG:304  = 7（变量语义：CFLAG 族，304）
        era.set(`cflag:${target}:304`, 7);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`talent:${target}:0`) == 1 &&
        (era0(`cflag:${target}:304`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊哈……我知道了，不过好不容易再生的，处女膜要是弄破了怎么办啊……嗯……啊啊嗯${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}一边疑虑着摆弄起了自己的私处。`);
        await era.printAndWait(
          `「啊……嗯……嗯呼……啊啊……这、也真是让人着急难受……嗯啊嗯！」`,
        );
        // CFLAG:304  = 6（变量语义：CFLAG 族，304）
        era.set(`cflag:${target}:304`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:31`) >= 3 &&
        (era0(`cflag:${target}:304`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「啊嗯${heart(1)} 啊……啊啊嗯${heart(1)} 自慰真是太舒服了……啊嗯啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}分开双腿一边向${player_name}展示着，一边激烈的自慰。`,
          );
          await era.printAndWait(
            `「请、请看着……我想着魔王大人自慰已经快要高潮了……啊呜啊哈${heart(1)}」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「是、魔王大人命令的话不管多少次我都能自慰给您看${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}微微一笑张开双腿，手在蜜裂处玩弄着，自慰的快感充斥全身。`,
          );
          await era.printAndWait(
            `「哈啊……啊嗯啊啊……怎么样？感觉兴奋了吗？啊嗯……啊真是抱歉嗯嗯${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「我、我居然这么的喜欢上了手淫……嗯……呼……啊嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}一边发出魅惑的声音。手激烈的动了起来。`,
          );
          await era.printAndWait(
            `「啊啊……更多……想获得更多的快感……啊啊……啊嗯……啊哈嗯${heart(1)}」`,
          );
        }
        // CFLAG:304  = 5（变量语义：CFLAG 族，304）
        era.set(`cflag:${target}:304`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:31`) < 3 &&
        (era0(`cflag:${target}:304`) <= 3 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「虽、虽然很羞耻……但如果魔王大人想看的话……啊嗯……啊啊……啊哈……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}两腿分的大开激烈，自慰着。淫靡的气味飘了过来，勾起了${player_name}的欲望。`,
          );
          await era.printAndWait(
            `「嗯……呼呼……魔王大人也差不多想要了吧……啊嗯……嗯……啊啊嗯${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「相比我自己手淫……还是魔王大人的拥抱更好……但如果是命令……还是会去做了……♪」`,
          );
          await era.printAndWait(
            `${target_name}红着脸继续自慰着。噗叽噗叽的淫猥声音回响着。`,
          );
          await era.printAndWait(
            `「呼啊呼啊……啊啊嗯……我会一直做下去的${heart(1)}」`,
          );
        }
        // CFLAG:304  = 4（变量语义：CFLAG 族，304）
        era.set(`cflag:${target}:304`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:31`) >= 1 &&
        (era0(`cflag:${target}:304`) <= 2 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊啊嗯……嗯……我、让我做这种事……居然也会感觉到舒服什么的……啊啊！」`,
          );
          await era.printAndWait(
            `${target_name}的眼中因为快乐湿润了，手指的动作也越来越激烈。`,
          );
          await era.printAndWait(
            `「哈啊哈啊……啊嗯……不、不要看……不要看！啊……啊嗯……啊啊！」`,
          );
        } else {
          await era.printAndWait(
            `「呼啊……啊……嗯……啊啊嗯……请、请原谅我吧……不能再做下去了……嗯……啊嗯！」`,
          );
          await era.printAndWait(
            `${target_name}一边掉着眼泪一边自慰。手已经不能停下来了。`,
          );
          await era.printAndWait(
            `「啊……为什么……这种快感无法停止……啊啊……呼……嗯嗯～！」`,
          );
        }
        // CFLAG:304  = 3（变量语义：CFLAG 族，304）
        era.set(`cflag:${target}:304`, 3);
      } else if (era0(`cflag:${target}:304`) <= 1 || era0('flag:7') == 2) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊啊嗯……嗯……变、变态……你、你不要看啊……啊……咕呜！」`,
          );
          await era.printAndWait(`${target_name}的手为难的动着……`);
        } else {
          await era.printAndWait(
            `「啊……为什么我非得做这样的事……不、不要看我！」`,
          );
          await era.printAndWait(
            `${target_name}在${player_name}的命令下不得已自慰着……`,
          );
        }
        // CFLAG:304  = 2（变量语义：CFLAG 族，304）
        era.set(`cflag:${target}:304`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 5) {
    if (era0(`cflag:${target}:306`) == 0) {
      mark_first_played();
      if (
        era0(`talent:${target}:130`) == 1 &&
        era0(`palam:${target}:5`) > PALAMLV[3] &&
        era0(`tequip:${target}:16`) == 0 &&
        era0(`tequip:${target}:15`) == 0
      ) {
        if (
          era0(`talent:${target}:76`) == 1 ||
          era0(`talent:${target}:85`) == 1
        ) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「啊……我的母乳……请……请喝吧……${heart(1)}」`);
          await era.printAndWait(
            `${target_name}的乳头被吮吸着，出神的抚摸着${player_name}的头……`,
          );
        } else {
          await era.printAndWait(
            `「呜啊啊……这这是！是母乳……好难受……呜……再这样揉动就要流出来了！」`,
          );
        }
      } else {
        if (
          era0(`talent:${target}:76`) == 1 ||
          era0(`talent:${target}:85`) == 1
        ) {
          await era.printAndWait(
            `「啊……怎么样我引以为傲的巨乳……嗯……啊哈嗯${heart(1)}」`,
          );
          await era.printAndWait(`「再更多的揉动也不要紧哦……${heart(1)}」`);
        } else if (era0(`abl:${master}:12`) > 5) {
          await era.printAndWait(
            `「啊呜……这讨厌的感觉是什么？你就是用这样的手段让其他人沦陷了吗……可恶！」`,
          );
          await era.printAndWait(
            `${target_name}吐出滚烫的喘息，就这样被${player_name}改变着……`,
          );
        } else {
          await era.printAndWait(
            `「呀……好、好痛啊……！捏的太用力的……咕……停、快停下来！啊啊！」`,
          );
          await era.printAndWait(
            `${player_name}很用力的揉动着${target_name}的巨乳，让她痛苦不已……`,
          );
        }
      }
      // CFLAG:TARGET:306  = 1（变量语义：CFLAG 族，TARGET:306）
      era.set(`cflag:${target}:306`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:130`) == 1 &&
        era0(`palam:${target}:5`) > PALAMLV[3] &&
        era0(`tequip:${target}:16`) == 0 &&
        era0(`tequip:${target}:15`) == 0
      ) {
        if (
          era0(`talent:${target}:76`) == 1 &&
          (era0(`cflag:${target}:306`) <= 4 || era0('flag:7') == 2)
        ) {
          const _p2c = pick_p2c_branch('k7_c5_m76', rand_n, 2);
          if (_p2c === 0) {
            await era.printAndWait(
              `「我的母乳全部喝下去吧！请喝下去哦${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}的表情因为母乳被吮吸而陶醉在愉悦中了……`,
            );
          } else if (_p2c === 1) {
            await era.printAndWait(`「啊啦，喝得这么香甜，魔王大人可真像个贪吃的大孩子呢……来，这边也胀满了哦${heart(1)}」`);
            await era.printAndWait(`${target_name}含笑托起丰满的胸脯往你唇边送，任由你肆意吮吸。`);
          } else {
            await era.printAndWait(`「别光含着不使劲呀，吸得越重，里头涌出来的乳汁就越甜美哦${heart(1)}」`);
            await era.printAndWait(`${target_name}眯起双眸轻声撩拨，指尖温柔地顺着你的发梢滑过。`);
          }
          // CFLAG:306  = 5（变量语义：CFLAG 族，306）
          era.set(`cflag:${target}:306`, 5);
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          (era0(`cflag:${target}:306`) <= 3 || era0('flag:7') == 2)
        ) {
          const _p2c = pick_p2c_branch('k7_c5_m85', rand_n, 2);
          if (_p2c === 0) {
            await era.printAndWait(`「啊……我的母乳……请……再多喝一点吧……${heart(1)}」`);
            await era.printAndWait(
              `${target_name}的乳头被吮吸着，出神的抚摸着${player_name}的头……`,
            );
          } else if (_p2c === 1) {
            await era.printAndWait(`「呵呵，这样被魔王大人依赖着吮吸胸口，心里暖融融的……慢慢喝，全都是你的哦${heart(1)}」`);
            await era.printAndWait(`${target_name}慈爱又羞怯地将你轻揽入怀，任由乳汁滋润你的唇舌。`);
          } else {
            await era.printAndWait(`「只要能让魔王大人放松片刻，你想喝多久都可以……别咬太重就是了${heart(1)}」`);
            await era.printAndWait(`${target_name}微微低头注视着你，眼底满是化不开的柔情。`);
          }
          // CFLAG:306  = 4（变量语义：CFLAG 族，306）
          era.set(`cflag:${target}:306`, 4);
        } else if (
          era0(`abl:${target}:1`) >= 3 &&
          (era0(`cflag:${target}:306`) <= 2 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(
            `「啊……啊啊……母乳被吸着……感到了……呼、呜、啊啊啊……」`,
          );
          await era.printAndWait(`${target_name}因为母乳被吮吸的快感呆滞了……`);
          // CFLAG:306  = 3（变量语义：CFLAG 族，306）
          era.set(`cflag:${target}:306`, 3);
        } else if (era0(`cflag:${target}:306`) <= 1 || era0('flag:7') == 2) {
          await era.printAndWait(
            `「呜啊啊……这这是！是母乳……好难受……呜……再这样刺激就要流出来了！」`,
          );
          await era.printAndWait(
            `${player_name}把乳头吸入口中，${target_name}的母乳流了出来……`,
          );
          // CFLAG:306  = 2（变量语义：CFLAG 族，306）
          era.set(`cflag:${target}:306`, 2);
        }
      } else {
        if (
          era0(`talent:${target}:76`) == 1 &&
          (era0(`cflag:${target}:306`) <= 4 || era0('flag:7') == 2)
        ) {
          const _p2c = pick_p2c_branch('k7_c5_76', rand_n, 2);
          if (_p2c === 0) {
            await era.printAndWait(
              `${maybe_opener('breath', target, 0.15)}「啊啊嗯！更加激烈的……揉我的胸部吧${heart(1)} 啊啊啊！这样晃动着${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}的巨乳被抓住肆意的玩弄着。${target_name}只剩下了快感`,
            );
            await era.printAndWait(
              `「呼唔啊啊啊啊……我……巨乳真是太好了……哼这么舒服……啊、啊哈啊啊啊${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}的乳头只是被轻轻一提整个人都痉挛了……`,
            );
          } else if (_p2c === 1) {
            await era.printAndWait(`「啊啦，魔王大人揉得这么专心，是不是觉得这对胸脯比谁都称手呀？再使点劲也没关系哦${heart(1)}」`);
            await era.printAndWait(`${target_name}慵懒地挺起胸口迎合着你的掌心，呼吸随着揉捏渐渐急促。`);
          } else {
            await era.printAndWait(`「呵呵，光揉软肉哪够解馋，指尖顺道欺负一下顶端的乳尖嘛${heart(1)}」`);
            await era.printAndWait(`${target_name}主动覆上你的手背带着你游走，眼角泛起动人的红晕。`);
          }
          // CFLAG:306  = 5（变量语义：CFLAG 族，306）
          era.set(`cflag:${target}:306`, 5);
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          (era0(`cflag:${target}:306`) <= 3 || era0('flag:7') == 2)
        ) {
          const _p2c = pick_p2c_branch('k7_c5_85', rand_n, 2);
          if (_p2c === 0) {
            await era.printAndWait(
              `「是……我的胸部也是魔王大人的东西……请随您喜好玩弄吧${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}微微一笑把身体倾了过去让${player_name}随意玩弄那对巨乳。`,
            );
            await era.printAndWait(
              `「啊啊……啊嗯……呼啊啊……好舒服……这……这真是太……啊嗯……嗯嗯呼啊啊嗯${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}表情荡漾的在${player_name}的双臂中……`,
            );
          } else if (_p2c === 1) {
            await era.printAndWait(`「讨厌啦，手这么不老实，才刚靠过来就直奔胸口……不过魔王大人喜欢的话，尽管多揉一会儿吧${heart(1)}」`);
            await era.printAndWait(`${target_name}浅笑着倾身贴近你，任由那份沉甸甸的柔软填满你的掌心。`);
          } else {
            await era.printAndWait(`「被你这样温柔地捧着揉捏，整个人都跟着软下来了……今晚可不许再去碰别人哦，魔王大人${heart(1)}」`);
            await era.printAndWait(`${target_name}微微仰起脸望向你，语气里带着几分成熟女人的撒娇与醋意。`);
          }
          // CFLAG:306  = 4（变量语义：CFLAG 族，306）
          era.set(`cflag:${target}:306`, 4);
        } else if (
          era0(`abl:${target}:1`) >= 3 &&
          (era0(`cflag:${target}:306`) <= 2 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(
            `${player_name}狠狠的揉捏着${target_name}的巨乳、按理说平常只会引起痛苦，但对现在的${target_name}而言只能感受到无上的快感。`,
          );
          await era.printAndWait(
            `「哈……哈……我的胸部会这么有感觉……嗯……呜呜啊……呜、不能拉长啊……咿啊～！」`,
          );
          await era.printAndWait(
            `乳头被提拉伸长、${target_name}发出沉重的呻吟……`,
          );
          // CFLAG:306  = 3（变量语义：CFLAG 族，306）
          era.set(`cflag:${target}:306`, 3);
        } else if (era0(`cflag:${target}:306`) <= 1 || era0('flag:7') == 2) {
          if (era0(`abl:${master}:12`) > 5) {
            await era.printAndWait(
              `「啊啊啊……！真是……真是讨厌的手……啊啊……呼啊……嗯……呜咿！」`,
            );
            await era.printAndWait(
              `${target_name}大口的喘着滚烫的粗气，巨乳在${player_name}的手中改变着形状……`,
            );
          } else {
            await era.printAndWait(
              `「呀……好、好痛啊……！捏的太用力的……咕……停、快停下来！啊啊！」`,
            );
            await era.printAndWait(
              `${player_name}很用力的揉动着${target_name}的巨乳，让她痛苦不已……`,
            );
          }
          // CFLAG:306  = 2（变量语义：CFLAG 族，306）
          era.set(`cflag:${target}:306`, 2);
        }
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 6) {
    if (era0(`cflag:${target}:307`) == 0 && game.train.初吻与自我口上) {
      await era.printAndWait(`两人的嘴唇分开的时候，她好一会儿都没有说出话来。`);
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      era.set(`cflag:${target}:307`, 1);
      return 0;
    } else if (era0(`cflag:${target}:307`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `${target_name}和${player_name}抱在一起，互相亲吻。`,
        );
        await era.printAndWait(
          `「哈呜……嗯……嗯啾……啾……嗯……呼……咿唔……啊嗯、哈……嗯啾……${heart(1)}」`,
        );
        await era.printAndWait(
          `舌头纠缠着互相交换着唾液，整整十分钟后才缓缓离开。`,
        );
        await era.printAndWait(`「哈哈……呵呵、感觉还不够呢……」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「是……我喜欢和魔王大人接吻哦♪啾啾……嗯……啾呜……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}抱着${player_name}的头亲吻着嘴唇、舌头互相纠缠着。`,
        );
        await era.printAndWait(
          `「是……咕呜……啾……嗯……啾……呜嗯……嗯咕……嗯……啾～${heart(1)}」`,
        );
        await era.printAndWait(
          `舌头互相纠缠到麻木，唾液也交换太多次喝光了，像是媚药一样流进${player_name}的胃中。`,
        );
        await era.printAndWait(
          `「嗯……嗯唔……呼啊……我的嘴唇除了魔王大人以外谁也不能接受了……♪」`,
        );
      } else if (has_body_gap(target, 6)) {
        await era.printAndWait(
          `「身体别处被你摆弄得发软也就罢了，连嘴唇都要趁机夺走吗……别贴得这么近！」`,
        );
        await era.printAndWait(
          `${target_name}侧过脸想避开，却终究没能挣脱，被覆上唇瓣时眼底闪过一丝措手不及的慌乱。`,
        );
      } else {
        await era.printAndWait(`「嗯……居然……啊、竟然和你的嘴唇……呜呜」`);
        await era.printAndWait(`${target_name}哭着擦了很多次嘴角……`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      era.set(`cflag:${target}:307`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:307`) <= 4 || era0('flag:7') == 2)
      ) {
        const _p2c = pick_p2c_branch('k7_c6_76', rand_n, 2);
        if (_p2c === 0) {
          await era.printAndWait(
            `「啊啊……嗯……接下来是……品尝唾液……${heart(1)} 啊嗯……啊～${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}主动张开嘴伸出不规矩的舌头期待的接着从${player_name}舌头顺着滴下来的唾液。`,
          );
          await era.printAndWait(
            `「嗯咕……嗯唔嗯呵呵……啊……魔王大人的唾液真是美味呢，连头脑要不清醒了……嗯……啾啾${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}就那样咬住了${player_name}的舌头吮吸起来……`,
          );
        } else if (_p2c === 1) {
          await era.printAndWait(`「啊啦，这么浅的吻可满足不了我哦，魔王大人把舌头再伸进来一点嘛${heart(1)}」`);
          await era.printAndWait(`${target_name}轻笑着捧住你的脸颊，热情地将唇舌缠得密不透风。`);
        } else {
          await era.printAndWait(`「呵呵，唇齿交缠得连换气都顾不上了呢……不过我最喜欢被你这样吻得晕头转向了${heart(1)}」`);
          await era.printAndWait(`${target_name}稍稍退开半寸舔过唇角，眼神迷离地再度吻了上来。`);
        }
        // CFLAG:307  = 5（变量语义：CFLAG 族，307）
        era.set(`cflag:${target}:307`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:307`) <= 3 || era0('flag:7') == 2)
      ) {
        const _p2c = pick_p2c_branch('k7_c6_85', rand_n, 2);
        if (_p2c === 0) {
          await era.printAndWait(
            `「想要接吻吗，没有问题哦……我已经是魔王大人的东西了……」`,
          );
          await era.printAndWait(
            `陶醉的笑着，捏着${target_name}的下巴，${player_name}夺去了她的唇。`,
          );
          await era.printAndWait(
            `「嗯！咕……啾……啾……嗯呜……嗯呼${heart(1)} 呜……今天真是激烈啊……啊嗯${heart(1)}」`,
          );
          await era.printAndWait(`然后整整五分钟都在品尝${target_name}的嘴唇……`);
        } else if (_p2c === 1) {
          await era.printAndWait(`「呵呵，每次和魔王大人接吻，那些烦心事就一下子烟消云散了呢……再来一下好不好？」`);
          await era.printAndWait(`${target_name}温柔地闭上眼，微微仰起头迎上你落下的亲吻。`);
        } else {
          await era.printAndWait(`「讨厌啦，吻得这么深，嘴唇都要被你亲肿了……不过我一点也不讨厌哦${heart(1)}」`);
          await era.printAndWait(`${target_name}轻抚着你的肩头低声轻笑，唇瓣间还留着湿润的水泽。`);
        }
        // CFLAG:307  = 4（变量语义：CFLAG 族，307）
        era.set(`cflag:${target}:307`, 4);
      } else if (
        era0(`abl:${target}:10`) >= 2 &&
        (era0(`cflag:${target}:307`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `${target_name}稍微显得顺从了一些，接吻也不怎么抵抗了。`,
        );
        await era.printAndWait(
          `「嗯……啊呜……嗯嗯啾……啾……嗯……哈……已、已经足够了吧……？」`,
        );
        await era.printAndWait(
          `${target_name}的眼睛湿润了，是因为屈辱的缘故吧……`,
        );
        // CFLAG:307  = 3（变量语义：CFLAG 族，307）
        era.set(`cflag:${target}:307`, 3);
      } else if (era0(`cflag:${target}:307`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「嗯！咕……不、不行……果然接吻还是……啊……嗯……唔唔唔～！」`,
        );
        await era.printAndWait(
          `抓着${target_name}的下巴强行的接吻了。这种屈辱让${target_name}禁不住流下了眼泪……`,
        );
        // CFLAG:307  = 2（变量语义：CFLAG 族，307）
        era.set(`cflag:${target}:307`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 7) {
    if (era0(`cflag:${target}:308`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「呵呵、我淫乱的小穴，想要看的话尽管看吧……♪」`);
        await era.printAndWait(
          `${target_name}不知羞耻的敞开双腿，炫耀一般的用舌头舔着嘴唇。`,
        );
        await era.printAndWait(
          `随着${player_name}的视线，有了强烈的反应，爱液从小穴中满溢而出。`,
        );
        await era.printAndWait(
          `「我淫乱的小穴……如果魔王大人喜欢的话，品尝一下也未尝不可哦${heart(1)}」`,
        );
        if (era0(`talent:${target}:0`) == 1) {
          await era.printAndWait(
            `「为了这种事特意把我变回处女……魔王大人还真是个浪漫主义者呢……」`,
          );
        }
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「好的、请。请看我那里面的……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}高兴的笑着掰开外阴。爱液慢慢从小穴里流了出来。`,
        );
        await era.printAndWait(`「想怎么使用玩弄……就随魔王大人喜欢了……」`);
        if (era0(`talent:${target}:0`) == 1) {
          await era.printAndWait(
            `「啊啊、经由魔王大人的手修复的处女膜……看见了吗……？」`,
          );
        }
      } else {
        await era.printAndWait(
          `「为、为什么我要做这样的事……真是……太屈辱了……！」`,
        );
        await era.printAndWait(
          `${target_name}一边悔恨的咬着牙，一边慢慢张开大腿。`,
        );
        await era.printAndWait(
          `「被使用摩擦过的阴唇变得肥大了？才，才没有这样的事情呢！好、好过分！」`,
        );
        if (era0(`talent:${target}:0`) == 1) {
          await era.printAndWait(
            `${target_name}的处女膜被很好的再生了，这让金红桃感到很不舒服……`,
          );
        }
      }
      // CFLAG:TARGET:308  = 1（变量语义：CFLAG 族，TARGET:308）
      era.set(`cflag:${target}:308`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:308`) <= 4 || era0('flag:7') == 2)
      ) {
        const _p2c = pick_p2c_branch('k7_c7_76', rand_n, 2);
        if (_p2c === 0) {
          await era.printAndWait(`「怎么样？我的淫乱小穴……♪」`);
          await era.printAndWait(
            `${target_name}不知羞耻的敞开双腿，炫耀一般的用舌头舔着嘴唇。`,
          );
          await era.printAndWait(
            `随着${player_name}的视线，有了强烈的反应，爱液从小穴中满溢而出。`,
          );
          await era.printAndWait(
            `「我淫乱的小穴……如果魔王大人喜欢的话，品尝一下也未尝不可哦${heart(1)}」`,
          );
        } else if (_p2c === 1) {
          await era.printAndWait(`「啊啦，魔王大人看得眼睛都不眨一下呢……再凑近点看也无妨，里头早就为你湿透了哦${heart(1)}」`);
          await era.printAndWait(`${target_name}从容地用指尖拨开秘唇，带着几分得意展示着泛光的软肉。`);
        } else {
          await era.printAndWait(`「光用眼睛欣赏未免太可惜了吧？既然我都乖乖敞开了，接下来就看魔王大人的兴致咯${heart(1)}」`);
          await era.printAndWait(`${target_name}微仰着脸朝你盈盈一笑，腿间随着呼吸渗出清亮蜜液。`);
        }
        if (era0(`talent:${target}:0`) == 1) {
          await era.printAndWait(
            `「为了这种事特意把我变回处女……魔王大人还真是个浪漫主义者呢……」`,
          );
        }
        // CFLAG:306  = 5（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:308`) <= 3 || era0('flag:7') == 2)
      ) {
        const _p2c = pick_p2c_branch('k7_c7_85', rand_n, 2);
        if (_p2c === 0) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「是、我的那里请看个一清二楚吧……反正我是魔王大人的东西……啊啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}开心的笑着掰开外阴。爱液慢慢从小穴里流了出来。`,
          );
          await era.printAndWait(
            `「习惯了这种淫乱行为的我……随魔王大人怎么样都行了……」`,
          );
          await era.printAndWait(
            `${target_name}神情恍惚的扒开小穴向${player_name}展示着……`,
          );
        } else if (_p2c === 1) {
          await era.printAndWait(`「真是拿你没办法，偏偏喜欢看我这副害臊的模样……好了，这下看够了吗，魔王大人？」`);
          await era.printAndWait(`${target_name}双颊微红，却仍优雅而坦荡地替你分开双腿与秘唇。`);
        } else {
          await era.printAndWait(`「能让我心甘情愿展露这一面的，世上也就只有你一个人了哦……别光顾着看呀${heart(1)}」`);
          await era.printAndWait(`${target_name}柔声轻语，指尖微微用力将湿润的花瓣撑得更开。`);
        }
        if (era0(`talent:${target}:0`) == 1) {
          await era.printAndWait(
            `「还有我的处女……请魔王大人再次夺走吧……${heart(1)}」`,
          );
        }
        // CFLAG:306  = 4（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 4);
      } else if (
        era0(`abl:${target}:17`) >= 3 &&
        (era0(`cflag:${target}:308`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊啊……被您这样看着真是心情舒畅呢……啊啊我的脑袋好像变得奇怪了……？」`,
        );
        await era.printAndWait(
          `${target_name}扒开小穴，对着${player_name}像是展示一样挺着身体，把腰部抬起来玩弄着自己的小穴。`,
        );
        await era.printAndWait(
          `「啊啊……下面被全部看光了……我、我的小穴……是、是……淫乱不堪的小穴，请观赏！」`,
        );
        await era.printAndWait(`${target_name}完全陶醉在了露出的快感中`);
        if (era0(`talent:${target}:0`) == 1) {
          await era.printAndWait(
            `${target_name}的处女膜被很好的再生了，这让金红桃感到很不舒服……`,
          );
        }
        // CFLAG:306  = 3（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 3);
      } else if (era0(`cflag:${target}:306`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「只要做一次以后都是一样的……谎言……啊啊、不、不要看我啊！」`,
        );
        await era.printAndWait(
          `${target_name}用手扒开小穴，还不习惯的脸转向一旁，勉勉强强的对${player_name}看着。`,
        );
        await era.printAndWait(
          `「已、已经、可以了吗？……咦、诶，照着说这些话就可以停下来……吗」`,
        );
        await era.printAndWait(
          `${target_name}听着${player_name}在耳边说着猥琐下流的话语。`,
        );
        await era.printAndWait(
          `「我、这是我的小穴……是、是个糟糕的小穴、总是想要肉棒的淫乱小穴，因为经常的自慰，所以变成了这个样子！」`,
        );
        await era.printAndWait(
          `${target_name}因为太过于屈辱，终于无法忍耐流出的眼泪……`,
        );
        if (era0(`talent:${target}:0`) == 1) {
          await era.printAndWait(
            `${target_name}的处女膜被很好的再生了，这让金红桃感到很不舒服……`,
          );
        }
        // CFLAG:306  = 2（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 2);
      }
      return 0;
    }
  }

  // 【2026-10-22】169 自己扒开后穴（AM `COMF14_Ａくぱぁさせる` 的移植指令）
  // 结构照本文件 `selectcom == 7`（自己扒开）：初回三档 → CFLAG=1；二回目以降
  // 按 76/85 分档 → CFLAG=5。槽位 CFLAG:TARGET:340（`facade/chara-kojo.js` 的
  // 自己扒开后穴）。语感照本文件正文：自称「我」、称「魔王大人」、高慢黏人，
  // 句尾「…」「♪」+ `${heart(1)}`（参本文件 `selectcom == 7` 的
  // 「呵呵、我淫乱的小穴，想要看的话尽管看吧…♪」）。
  // 低档不预设亲昵：普通档只到「屈辱」，不给「魔王大人」以外的爱称。
  if (era_flag.selectcom === 169) {
    const kojo = chara(target).kojo;
    if (kojo.自己扒开后穴 == 0) {
      mark_first_played();
      // 初めて
      if (era0(`talent:${target}:76`) == 1) {
        // 淫乱
        await era.printAndWait(
          `「呵呵……连后面都要看个仔细吗？真拿魔王大人没办法呢……喏、我自己掰开给你看吧♪」`,
        );
        await era.printAndWait(
          `${target_name}用两根手指把自己的后穴向两边掰开，还故意把腰往后送，像是在炫耀一样的笑着……`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        // 爱慕
        await era.printAndWait(
          `「魔王大人想看的话……我掰开就是了。只是……请不要一直盯着看啊……」`,
        );
        await era.printAndWait(
          `${target_name}红着脸，指尖一点一点把后穴掰了开来，视线却始终没有从${player_name}身上移开……`,
        );
      } else if (has_body_gap(target, 169)) {
        await era.printAndWait(
          `「别处早已被你折腾得没了力气，现在还要我亲手掰开后面给你看……你非要让我这么难堪吗！」`,
        );
        await era.printAndWait(
          `${target_name}双颊涨得通红，咬紧下唇僵持了片刻，指尖发抖地照做了，目光却死死别向一旁。`,
        );
      } else {
        // それ以外（爱無し）
        await era.printAndWait(
          `「为、为什么要我自己掰开那种地方……！这种事……真是太屈辱了……」`,
        );
        await era.printAndWait(
          `${target_name}悔恨地咬着嘴唇，最后还是用发抖的手指把后穴掰开给${player_name}看……`,
        );
      }
      // CFLAG:TARGET:340  = 1（变量语义：CFLAG 族，TARGET:340）
      kojo.自己扒开后穴 = 1;
      return 0;
    }
    // 二回目以降
    if (kojo.自己扒开后穴 <= 4 || game.kojo.口上开关 === 2) {
      if (era0(`talent:${target}:76`) == 1) {
        // 淫乱
        await era.printAndWait(
          `「怎么样？我连后面都掰开来给你看了……♪ 魔王大人可要好好记住哦${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}熟练地把后穴掰到最大，一边晃着腰一边回头望着${player_name}………`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        // 爱慕
        await era.printAndWait(
          `「嗯……魔王大人想看的吧……那我再掰开一点……啊啊……这样……可以吗……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}顺从地把后穴掰开来，眼神一直黏在${player_name}身上，指尖还微微发颤……`,
        );
      } else {
        // 【2026-10-23 补】普通状态复述分支（R01）。语感照首次普通支：
        //   「真拿魔王大人没办法」式的半抱怨、悔恨咬牙、自称「我」。
        await era.printAndWait(
          `「又、又要看……真拿魔王大人没办法呢……喏，这样总行了吧……」`,
        );
        await era.printAndWait(
          `${target_name}悔恨地咬着下唇，还是把后穴掰开给${player_name}看……`,
        );
      }
      // CFLAG:340  = 5（变量语义：CFLAG 族，340）
      kojo.自己扒开后穴 = 5;
    }
    return 0;
  }

  if (era_flag.selectcom == 8) {
    if (era0(`cflag:${target}:309`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「啊哈嗯……在我的小穴里搅拌吧，弄得乱七八糟吧……哼嗯啊哈啊啊${heart(1)}」`,
        );
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`talent:${target}:85`) == 1
      ) {
        await era.printAndWait(
          `「请……进入到更深的地方……无需顾虑我……嗯啊嗯……啊啊${heart(1)}」`,
        );
      } else if (era0(`abl:${master}:12`) > 5) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「啊啊……手指进到里面啊……嗯啊……要高潮了！……啊啊……要变得奇怪了呀……啊啊！」`,
        );
      } else {
        await era.printAndWait(`「啊咕！痛！说了痛啊！啊、早点拔出去！」`);
      }
      // CFLAG:TARGET:309  = 1（变量语义：CFLAG 族，TARGET:309）
      era.set(`cflag:${target}:309`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:309`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊嗯……小穴已经非常想要了呢……啊啊唔嗯${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}在${player_name}手指的搅拌下，小穴不住的收缩着。`,
        );
        await era.printAndWait(
          `「已、已经……我的小穴已经受不了了……想要魔王大人的肉棒……嗯啊嗯好难受……${heart(1)}」`,
        );
        // CFLAG:309  = 5（变量语义：CFLAG 族，309）
        era.set(`cflag:${target}:309`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:309`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「哼啊嗯呼啊嗯！我的小穴是魔王大人专用的东西，魔王大人可以随时使用……啊嗯哼啊啊${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}的阴道里黏黏糊糊、一缩一缩的。`);
        await era.printAndWait(`「啊啊……啊嗯……啊哈暗……请随心所欲吧……${heart(1)}」`);
        // CFLAG:309  = 4（变量语义：CFLAG 族，309）
        era.set(`cflag:${target}:309`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:309`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「嗯嗯！请、请再温柔一点……啊、轻一点……啊……啊啊～呜！」`,
        );
        await era.printAndWait(`${target_name}因为阴道壁被扣动着而发出悲鸣。`);
        await era.printAndWait(`「呜、太过分了！……嗯啊嗯啊啊……咕好痛苦！」`);
        // CFLAG:309  = 3（变量语义：CFLAG 族，309）
        era.set(`cflag:${target}:309`, 3);
      } else if (era0(`cflag:${target}:309`) <= 1 || era0('flag:7') == 2) {
        if (era0(`abl:${master}:12`) > 5) {
          await era.printAndWait(
            `「啊嗯……咕！这……这样的……你这家伙真的是太色情了……嗯唔……啊！」`,
          );
          await era.printAndWait(
            `${target_name}的阴道壁被手指侵犯着，腰开始慢慢动了起来……`,
          );
        } else {
          await era.printAndWait(`「停！很痛啊！快给我住手！」`);
          await era.printAndWait(
            `${target_name}因为被${player_name}玩弄着阴道而发出了悲鸣……`,
          );
        }
        // CFLAG:309  = 2（变量语义：CFLAG 族，309）
        era.set(`cflag:${target}:309`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 9) {
    if (era0(`cflag:${target}:310`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「啊啊啊～我的肛门感觉好荡漾啊……更多……更多的～♪」`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「啊啊……好难为情啊、啊、请、请不要舔……嗯……啊啊嗯！」`,
        );
      } else {
        await era.printAndWait(
          `「啊啊！为、为什么要舔那样的地方呢！讨、讨厌啊！」`,
        );
      }
      // CFLAG:TARGET:310  = 1（变量语义：CFLAG 族，TARGET:310）
      era.set(`cflag:${target}:310`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:310`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('shoulder', target, 0.15)}「呜嗯啊呼好开心啊哈哈${heart(1)} 舔肛真是太棒了……啊啊啊……太舒服了……我……啊嗯${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}肛门被舔着，发出了快要融化般的声音。`,
        );
        await era.printAndWait(
          `「啊嘿……舔肛什么的最棒了……啊啊……更……要更多……啊嗯啊哈……哈啊啊${heart(1)}」`,
        );
        // CFLAG:310  = 5（变量语义：CFLAG 族，310）
        era.set(`cflag:${target}:310`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:310`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊哈……我的屁股也是……魔王大人的东西了……啊啊……嗯唔……啊哈……啊啊啊！」`,
        );
        await era.printAndWait(
          `${target_name}的肛门被舔着，声音渐渐的从高亢尖锐变得柔和下来，像融化了一般。`,
        );
        await era.printAndWait(
          `「啊呜……里面全部……都请品尝吧${heart(1)} 啊嗯啊哈呜啊啊～呜${heart(1)}」`,
        );
        // CFLAG:310  = 4（变量语义：CFLAG 族，310）
        era.set(`cflag:${target}:310`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:310`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「那、那种像狗一样……舔我的屁股什么的……嗯……啊啊！」`,
        );
        await era.printAndWait(
          `${target_name}被${player_name}压住肛门，狠狠的舔着。`,
        );
        await era.printAndWait(
          `「啊啊！对、对不起请原谅我！嗯！啊啊！啊！啊呜呜呜呜～！」`,
        );
        // CFLAG:310  = 3（变量语义：CFLAG 族，310）
        era.set(`cflag:${target}:310`, 3);
      } else if (era0(`cflag:${target}:310`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「住、住手不要再舔了……还……咿、还在做……不要继续了……啊啊～呜！啊呜……天啊！」`,
        );
        await era.printAndWait(
          `${target_name}肛门的每一根经脉都被舔舐着，${target_name}痛苦的哀鸣着……`,
        );
        // CFLAG:310  = 2（变量语义：CFLAG 族，310）
        era.set(`cflag:${target}:310`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 10) {
    if (era0(`cflag:${target}:311`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「还要……我的小穴还想要更多的！啊呜啊啊～${heart(1)}」`,
        );
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`talent:${target}:85`) == 1
      ) {
        await era.printAndWait(
          `「啊啊……这样的振动、好难受……啊……啊呼……嗯呜～唔${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「什、什么啊、我居然因此有感觉了……啊！咕、呜咿！」`,
        );
      }
      // CFLAG:TARGET:311  = 1（变量语义：CFLAG 族，TARGET:311）
      era.set(`cflag:${target}:311`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:311`) <= 4 || era0('flag:7') == 2)
      ) {
        const _p2c = pick_p2c_branch('k7_c10_76', rand_n, 2);
        if (_p2c === 0) {
          await era.printAndWait(
            `「还要……我的小穴还想要更多的！啊呜啊啊～${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}主动的把振动宝石放在自己身上。每当振动宝石碰到阴蒂的时候都会提起一阵高声的娇叫。`,
          );
          await era.printAndWait(
            `「这种振动不行啊……啊啊啊${heart(1)} 这样的玩具我还要${heart(1)}」`,
          );
        } else if (_p2c === 1) {
          await era.printAndWait(`「啊啦，这颗小宝石震得人心尖直发麻呢……魔王大人再按紧一点，别光逗着我玩呀${heart(1)}」`);
          await era.printAndWait(`${target_name}轻轻仰起脖颈，随着细密震颤发出慵懒而娇媚的喘息。`);
        } else {
          await era.printAndWait(`「呵呵，真是件讨喜的玩具……不过等它把我弄湿透了，魔王大人可要亲自接手哦${heart(1)}」`);
          await era.printAndWait(`${target_name}眼波流转，纤腰随着宝石的游走不住轻颤。`);
        }
        // CFLAG:311  = 5（变量语义：CFLAG 族，311）
        era.set(`cflag:${target}:311`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:311`) <= 3 || era0('flag:7') == 2)
      ) {
        const _p2c = pick_p2c_branch('k7_c10_85', rand_n, 2);
        if (_p2c === 0) {
          await era.printAndWait(
            `顺着滑腻的汗水，嗡鸣震颤的跳蛋紧贴着阴蒂时。「啊啊……这种振动好有感觉……啊……啊呼……嗯～呜${heart(1)}」`,
          );
          await era.printAndWait(
            `振动宝石集中压在${target_name}的阴蒂上，发出了及其淫荡的呻吟。`,
          );
          await era.printAndWait(
            `「哈、哈……啊啊……这个感觉是什么啊……忍不住了……要去了啊啊……${heart(1)}」`,
          );
        } else if (_p2c === 1) {
          await era.printAndWait(`「讨厌啦，直接压在最敏感的地方震个不停，我连话都快说不连贯了……魔王大人真坏${heart(1)}」`);
          await era.printAndWait(`${target_name}微微蹙眉轻喘，手指紧紧扣住你的臂弯寻找支撑。`);
        } else {
          await era.printAndWait(`「虽然震得很舒服，但比起这颗小宝石，我果然还是更贪恋魔王大人的指尖呢${heart(1)}」`);
          await era.printAndWait(`${target_name}脸颊泛红地轻声低语，身子在震颤中缓缓软成一滩春水。`);
        }
        // CFLAG:311  = 4（变量语义：CFLAG 族，311）
        era.set(`cflag:${target}:311`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:311`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「已经……喜欢上这种感觉了……啊啊……啊呜！呜呜……咕……啊咿呀呀！」`,
        );
        await era.printAndWait(
          `${target_name}很老实的接受着振动宝石的「爱抚」，发出阵阵淫叫。`,
        );
        await era.printAndWait(
          `「啊啊……我这么……有……有感觉什……什么的……啊啊呜……咕～咿咿！」`,
        );
        // CFLAG:311  = 3（变量语义：CFLAG 族，311）
        era.set(`cflag:${target}:311`, 3);
      } else if (era0(`cflag:${target}:311`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「哈哈……这没什么大不了的嘛……真是……啊呼……只是稍微有点难受而已……啊咕呜呜！」`,
        );
        await era.printAndWait(
          `虽然说着这样的话，但是${target_name}的反应非常敏感吗……`,
        );
        // CFLAG:311  = 2（变量语义：CFLAG 族，311）
        era.set(`cflag:${target}:311`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 11 && era0(`tequip:${target}:11`)) {
    if (era0(`cflag:${target}:312`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「难得再生的处女膜……嘛算了，蠕虫也算是合口味啊……咕咿～呜！」`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「……魔王大人想这么做的话，我是没有拒绝的权利的……嗯呜咕呜呜！」`,
          );
        } else {
          await era.printAndWait(
            `「破瓜的痛楚居然会以这样的形式再次感受到……啊啊啊这样的蠕虫啊！」`,
          );
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「唔呼呼……用蠕虫玩还是第一次呢……会是什么感觉呢？……啊啊啊……嗯呜……哈嗯呜！」`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `${maybe_opener('shoulder', target, 0.15)}「啊嗯呜……蠕虫什么的也没关系，只要魔王大人喜欢的话……嗯咕呜！」`,
          );
        } else {
          await era.printAndWait(
            `「咕呜！蠕虫在……我的那里……呜咿！不要……太恶心了！快点把这个拿走诶诶诶诶！」`,
          );
        }
      }
      // CFLAG:312  = 1（变量语义：CFLAG 族，312）
      era.set(`cflag:${target}:312`, 1);
      return 0;
    } else {
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「难得再生的处女膜……嘛算了，蠕虫也算是合口味啊……咕咿～呜！」`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「……魔王大人想这么做的话，我是没有拒绝的权利的……嗯呜咕呜呜！」`,
          );
        } else {
          await era.printAndWait(
            `「破瓜的痛楚居然会以这样的形式再次感受到……啊啊啊这样的蠕虫啊！」`,
          );
        }
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:312`) <= 4 || era0('flag:7') == 2)
      ) {
        const _p2c = pick_p2c_branch('k7_c11_on_76', rand_n, 2);
        if (_p2c === 0) {
          await era.printAndWait(
            `「哇啊${heart(1)} 又是蠕虫吗${heart(1)} 小穴要被搞得乱七八糟了${heart(1)}」`,
          );
          await era.printAndWait(
            `蠕虫像阴茎一样深入到${target_name}蜜壶的深处、${target_name}发出了无比高昂的呻吟声。`,
          );
        } else if (_p2c === 1) {
          await era.printAndWait(`「啊啦，又把这不老实的小家伙放进来了……在里头扭来扭去的，痒得人浑身发软呢${heart(1)}」`);
          await era.printAndWait(`${target_name}轻笑着微挺腰肢，毫不抗拒地接纳了壶虫在深处的钻动。`);
        } else {
          await era.printAndWait(`「呵呵，魔王大人真是会想花样，不过这种奇异的充实感，我倒也不讨厌哦${heart(1)}」`);
          await era.printAndWait(`${target_name}眉眼弯弯地吐出一口热气，感受着体内的持续蠕动。`);
        }
        if (era0(`abl:${target}:2`) >= 3) {
          await era.printAndWait(
            `「啊啊……下贱的蠕虫……在重要的地方！啊咿${heart(1)} 被这么搅动着${heart(1)} 啊啊再这样下去要疯了${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「啊啊呜……啊……蠕虫在……在小穴里面动了${heart(1)} 啊咕呼……啊嗯啊啊啊${heart(1)}」`,
          );
        }
        // CFLAG:312  = 5（变量语义：CFLAG 族，312）
        era.set(`cflag:${target}:312`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:312`) <= 3 || era0('flag:7') == 2)
      ) {
        const _p2c = pick_p2c_branch('k7_c11_on_85', rand_n, 2);
        if (_p2c === 0) {
          await era.printAndWait(
            `「啊啊……我的那里变得……嗯……请不要责备我……啊啊啊啊呜咿咦咦咿呀${heart(1)}」`,
          );
          await era.printAndWait(
            `蠕虫插到了${target_name}蜜壶的最里面为止。然后蠕虫像是发疯了一样在蜜壶里动着。`,
          );
        } else if (_p2c === 1) {
          await era.printAndWait(`「明知道我平时最爱干净，魔王大人还偏爱用这种小东西逗我……真是拿你没办法呀${heart(1)}」`);
          await era.printAndWait(`${target_name}无奈地轻叹一声，随即被体内的蠕动激得浑身一颤。`);
        } else {
          await era.printAndWait(`「它在最深处动个不停，腿都要站不稳了……魔王大人扶我一下好不好？」`);
          await era.printAndWait(`${target_name}双颊飞红，带着几分娇弱与信赖靠进了你怀里。`);
        }
        if (era0(`abl:${target}:2`) >= 3) {
          await era.printAndWait(
            `「嗯啊嗯……啊啊呜我、我已经要去了……啊、啊啊${heart(1)} 啊啊～${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「咕、这样下去……呜……咕呜、坏掉了……我的小穴要坏掉了！」`,
          );
        }
        // CFLAG:312  = 4（变量语义：CFLAG 族，312）
        era.set(`cflag:${target}:312`, 4);
      } else if (
        era0(`abl:${target}:2`) >= 3 &&
        (era0(`cflag:${target}:312`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「啊……我、我居然被这种卑劣的蠕虫……咕呜、咿！这种感觉是什么……啊啊！咕咿咦咦呜！」`,
        );
        await era.printAndWait(
          `蠕虫轻易的进入了${target_name}被开发完全的小穴。然后蠕虫在里面快乐的动了起来。`,
        );
        await era.printAndWait(
          `「啊啊啊！不、不要……要、要去了……咕……呜咿咿咿咿咿！」`,
        );
        // CFLAG:312  = 3（变量语义：CFLAG 族，312）
        era.set(`cflag:${target}:312`, 3);
      } else if (era0(`cflag:${target}:312`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「又、又是蠕虫……讨、讨厌……小穴里满满的感觉奇怪……啊……啊啊～呜！」`,
        );
        await era.printAndWait(
          `蠕虫被硬生生的塞进了${target_name}蜜壶的最深处……`,
        );
        // CFLAG:312  = 2（变量语义：CFLAG 族，312）
        era.set(`cflag:${target}:312`, 2);
      }
      return 0;
    }
  } else if (era_flag.selectcom == 11 && era0(`tequip:${target}:11`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (era0(`cflag:${target}:372`) < 3 || era0('flag:7') == 2)
    ) {
      const _p2c = pick_p2c_branch('k7_c11_off_76', rand_n, 2);
      if (_p2c === 0) {
        await era.printAndWait(`「啊啊嗯……其实一直放在里面也可以嘛……${heart(1)}」`);
        await era.printAndWait(
          `突然从${target_name}的蜜裂中抽出蠕虫，发出了稀咕稀咕的声音……`,
        );
      } else if (_p2c === 1) {
        await era.printAndWait(`「啊啦，这么快就拿出来了吗？空荡荡的怪难受的，魔王大人打算亲自补上吗${heart(1)}」`);
        await era.printAndWait(`${target_name}轻舔唇角，眼含秋波地向你发出直白邀请。`);
      } else {
        await era.printAndWait(`「呵呵，里头已经被它搅得又湿又暖了，现在正是最好享用的时候哦，魔王大人${heart(1)}」`);
        await era.printAndWait(`${target_name}舒展着微微泛红的身体，懒洋洋地朝你伸出手。`);
      }
      // CFLAG:372  = 3（变量语义：CFLAG 族，372）
      era.set(`cflag:${target}:372`, 3);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:372`) < 2 || era0('flag:7') == 2)
    ) {
      const _p2c = pick_p2c_branch('k7_c11_off_85', rand_n, 2);
      if (_p2c === 0) {
        await era.printAndWait(`「结束了……哈……哈……啊啊……${heart(1)}」`);
        await era.printAndWait(
          `突然从${target_name}的蜜裂中抽出蠕虫，发出了稀咕稀咕的声音……`,
        );
      } else if (_p2c === 1) {
        await era.printAndWait(`「呼，总算取出来了……折腾得我浑身发软，魔王大人过来抱一会儿补偿我吧。」`);
        await era.printAndWait(`${target_name}轻吐一口气，神情柔软地靠向你身旁。`);
      } else {
        await era.printAndWait(`「比起那种滑溜溜的小玩意，下次还是让魔王大人亲自疼爱我吧${heart(1)}」`);
        await era.printAndWait(`${target_name}眼角微润，带着几分撒娇意味低声说道。`);
      }
      // CFLAG:372  = 2（变量语义：CFLAG 族，372）
      era.set(`cflag:${target}:372`, 2);
    } else if (era0(`cflag:${target}:372`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(`「啊～啊唔……啊～」`);
      await era.printAndWait(
        `突然从${target_name}的蜜裂中抽出蠕虫，发出了稀咕稀咕的声音……`,
      );
      // CFLAG:372  = 1（变量语义：CFLAG 族，372）
      era.set(`cflag:${target}:372`, 1);
    }
    return 0;
  }

  if (era_flag.selectcom == 12) {
    if (era0(`cflag:${target}:313`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「哈、哈……啊呜……好激烈的振动啊……我要上瘾了${heart(1)}」`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「嗯呜……好激烈的振动……啊……啊呜……我要变成魔王大人的玩具了${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「什么啊、这个像玩具一样的手杖……呜咿咿？！」`);
        await era.printAndWait(`${target_name}因为意想不到的刺激发出了悲鸣……`);
      }
      // CFLAG:313  = 1（变量语义：CFLAG 族，313）
      era.set(`cflag:${target}:313`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:313`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('gaze', target, 0.15)}「啊啊魔王大人……快把那个振动杖给我想要舒服起来${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}好像迷上了振动杖的味道了，仅仅看到振动杖眼睛就湿润了起来。`,
        );
        await era.printAndWait(
          `「呼啊啊啊${heart(1)} ……哼振动起来了……在我的小穴激烈的振动起来了呜啊啊呜啊哈啊啊啊啊${heart(1)}」`,
        );
        await era.printAndWait(
          `猛烈的把振动杖紧紧贴在阴部，${target_name}的口水都流了下来。${player_name}在一旁看着那个丢人的姿态……`,
        );
        // CFLAG:313  = 5（变量语义：CFLAG 族，313）
        era.set(`cflag:${target}:313`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:313`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「请……请用那个手杖让我舒服起来……♪」`);
        await era.printAndWait(
          `${target_name}坦率的分开双腿，被振动杖刺激着发出阵阵呻吟。`,
        );
        await era.printAndWait(
          `「啊啊……啊～呜！太舒服了${heart(1)} 嗯嗯啊啊啊……还要更多……狠狠的玩弄我${heart(1)}」`,
        );
        await era.printAndWait(
          `情绪高涨，${target_name}像是要获得更多快乐一样主动的扭动着腰……`,
        );
        // CFLAG:313  = 4（变量语义：CFLAG 族，313）
        era.set(`cflag:${target}:313`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:313`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「请用那个玩具随意的玩弄我……啊啊呜……嗯……啊唉！啊……咿啊啊！」`,
        );
        await era.printAndWait(
          `${player_name}慢慢的用振动杖在${target_name}的股间刺激着。很快${target_name}无法忍受这种快感发出了呻吟。`,
        );
        await era.printAndWait(
          `「啊啊……咕……嗯……哈啊嗯！我、我要去了……啊啊啊啊啊！哈、咕呜！」`,
        );
        // CFLAG:313  = 3（变量语义：CFLAG 族，313）
        era.set(`cflag:${target}:313`, 3);
      } else if (era0(`cflag:${target}:313`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「呼……咕……这、这算什么啊……根本一点也不舒服……嗯……啊嗯……一点也不……呜！」`,
        );
        await era.printAndWait(
          `${target_name}在振动杖的持续刺激下做出可爱的反应……`,
        );
        // CFLAG:313  = 2（变量语义：CFLAG 族，313）
        era.set(`cflag:${target}:313`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 13 && era0(`tequip:${target}:13`)) {
    if (era0(`cflag:${target}:314`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「啊啊……肛门虫进入什么的……还是第一次这样${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}第一次感受这样的快感身体不住的颤抖着……`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「是……我的屁股！请把这个蠕虫放进去！……啊啊啊啊！」`,
        );
        await era.printAndWait(
          `${target_name}一边露出陶醉的表情，一边老老实实地把屁股献给给蠕虫……`,
        );
      } else {
        if (era0(`abl:${target}:3`) >= 3) {
          await era.printAndWait(
            `「嗯咕？！怎么这样，这样……我的屁股里……居然被这种肮脏的蠕虫……被、被侵犯着……呜、咿呀呜呀呀呀呀！」`,
          );
          await era.printAndWait(
            `${target_name}被开发的肛门轻易的把蠕虫整个吞了进去……`,
          );
        } else {
          await era.printAndWait(
            `「啊啊啊！屁股？！虫子深入到屁股里面了啊……要发疯了！停、快停下来！」`,
          );
          await era.printAndWait(
            `${target_name}还未被开发的肛门被强硬的插进了蠕虫，发出了悲鸣……`,
          );
        }
      }
      // CFLAG:TARGET:314  = 1（变量语义：CFLAG 族，TARGET:314）
      era.set(`cflag:${target}:314`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:314`) <= 6 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「呼哇啊啊啊啊……我可爱的肛门虫酱……啊嗯……在里面随意折腾吧……啊啊呼嗯${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}的肛门时松时紧的夹着肛门虫像是在品尝蠕虫一样。`,
        );
        await era.printAndWait(
          `「啊啊嗯……我的肛门、肛门……变成蠕虫酱的巢穴了呢${heart(1)}」`,
        );
        // CFLAG:314  = 6（变量语义：CFLAG 族，314）
        era.set(`cflag:${target}:314`, 6);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:314`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「啊啊啊被蠕虫侵犯好难受啊……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}的肛门因为蠕虫动来动去而缩了一下……`,
        );
        // CFLAG:314  = 6（变量语义：CFLAG 族，314）
        era.set(`cflag:${target}:314`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:314`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「啊……蠕虫进到我的屁穴里面来了……是感觉到周围有淫乱的屁穴啊……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}一边流着口水一边感受着被肛门虫蹂躏的快感。`,
        );
        await era.printAndWait(`「咕呜……啊啊……这、这……要受不了了……呜${heart(1)}」`);
        // CFLAG:314  = 5（变量语义：CFLAG 族，314）
        era.set(`cflag:${target}:314`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:314`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊……蠕虫进来了……魔王大人的蠕虫啊……啊啊啊啊啊${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}一边露出陶醉的表情，一边老老实实地把屁股献给给蠕虫……`,
        );
        // CFLAG:314  = 4（变量语义：CFLAG 族，314）
        era.set(`cflag:${target}:314`, 4);
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:314`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊……屁穴被蠕虫侵犯什么的……为什么我……我会遇到这种事情……啊……啊咕……呼啊嗯」`,
        );
        await era.printAndWait(
          `蠕虫轻易的进入${target_name}的肛门、快感源源不断的产生……`,
        );
        // CFLAG:314  = 3（变量语义：CFLAG 族，314）
        era.set(`cflag:${target}:314`, 3);
      } else if (era0(`cflag:${target}:314`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「又、又来了！蠕虫很恶心啊！」`);
        await era.printAndWait(
          `${target_name}还未被开发的肛门被强硬的插进了蠕虫，发出了悲鸣……`,
        );
        // CFLAG:314  = 2（变量语义：CFLAG 族，314）
        era.set(`cflag:${target}:314`, 2);
      }
      return 0;
    }
  } else if (era_flag.selectcom == 13 && era0(`tequip:${target}:13`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (era0(`cflag:${target}:374`) < 4 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        `「咕哈……接下来、是我的肛门，想要肉棒……啊${heart(1)}」`,
      );
      await era.printAndWait(
        `慢慢的把蠕虫从${target_name}的肛门里拔出来、黏黏糊糊的肠液滴落下来……`,
      );
      // CFLAG:374  = 4（变量语义：CFLAG 族，374）
      era.set(`cflag:${target}:374`, 4);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:374`) < 3 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「哈、哈……明明屁穴还想要更多……♪」`);
      await era.printAndWait(
        `慢慢的把蠕虫从${target_name}的肛门里拔出来、黏黏糊糊的肠液滴落下来……`,
      );
      // CFLAG:374  = 3（变量语义：CFLAG 族，374）
      era.set(`cflag:${target}:374`, 3);
    } else if (
      era0(`abl:${target}:3`) >= 3 &&
      (era0(`cflag:${target}:374`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「啊……屁穴……还……啊啊……」`);
      await era.printAndWait(
        `慢慢的把蠕虫从${target_name}的肛门里拔出来、黏黏糊糊的肠液滴落下来……`,
      );
      // CFLAG:374  = 2（变量语义：CFLAG 族，374）
      era.set(`cflag:${target}:374`, 2);
    } else if (era0(`cflag:${target}:374`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(`「咕啊……咕啊～呼啊～啊啊……要、要坏掉了……」`);
      await era.printAndWait(`慢慢的把蠕虫从${target_name}的肛门里拔出来……`);
      // CFLAG:374  = 1（变量语义：CFLAG 族，374）
      era.set(`cflag:${target}:374`, 1);
    }
    return 0;
  }

  if (era_flag.selectcom == 14 && era0(`tequip:${target}:14`)) {
    if (era0(`cflag:${target}:315`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `${maybe_opener('gaze', target, 0.15)}「要、要是把这个夹上的话……敏感的阴蒂一定会因为太舒服了发了疯吧？」`,
        );
        await era.printAndWait(
          `「啊……啊啊……嗯……啊哈……啊啊啊啊啊啊啊啊${heart(1)}」`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「啊……嗯啊被这么色情的东西夹住的话……我……我会……呼啊……啊啊${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「哈啊！嗯……这、就算这样……咕呜……我、我也不会认输的……呜……啊啊！」`,
        );
      }
      // CFLAG:315  = 1（变量语义：CFLAG 族，315）
      era.set(`cflag:${target}:315`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:315`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊咿${heart(1)} 阴蒂……啊啊咿咿呀咿咿啊哇啊${heart(1)}」`,
        );
        await era.printAndWait(
          `紧紧的夹住了阴蒂，${target_name}感受着疼痛与快感的双重刺激。`,
        );
        await era.printAndWait(
          `「啊啊呜咿咿！要、马上要去了……啊啊呜啊啊啊啊啊～${heart(1)}」`,
        );
        // CFLAG:315  = 5（变量语义：CFLAG 族，315）
        era.set(`cflag:${target}:315`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:315`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊嗯啊……阴蒂感觉好舒服……啊啊嗯啊啊啊${heart(1)}」`,
        );
        await era.printAndWait(
          `紧紧的夹住了阴蒂，${target_name}感受着疼痛与快感的双重刺激。`,
        );
        await era.printAndWait(`「啊啊嗯……好、好舒服……啊啊嗯……嗯……哈咕！」`);
        // CFLAG:315  = 4（变量语义：CFLAG 族，315）
        era.set(`cflag:${target}:315`, 4);
      } else if (
        era0(`abl:${target}:0`) >= 3 &&
        (era0(`cflag:${target}:315`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「哈啊……我、我……居然只是这样就有感觉了……啊……啊呜……咿、咿呀……！」`,
        );
        await era.printAndWait(`${target_name}被阴蒂夹毫不留情地欺负着……`);
        // CFLAG:315  = 3（变量语义：CFLAG 族，315）
        era.set(`cflag:${target}:315`, 3);
      } else if (era0(`cflag:${target}:315`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「啊咕呜……太、太紧了……求你取……取掉、好难受……刺激太强了……呜！求你关掉……啊啊啊！」`,
        );
        await era.printAndWait(`强烈的刺激让${target_name}的膝盖不住地抖动……`);
        // CFLAG:315  = 2（变量语义：CFLAG 族，315）
        era.set(`cflag:${target}:315`, 2);
      }
      return 0;
    }
  } else if (era_flag.selectcom == 14 && era0(`tequip:${target}:14`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (era0(`cflag:${target}:375`) < 3 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「啊啊嗯……其实一直夹着也不错呢${heart(1)}」`);
      // CFLAG:375  = 3（变量语义：CFLAG 族，375）
      era.set(`cflag:${target}:375`, 3);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:375`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「啊……啊啊啊……已、已经可以取掉了吗……？」`);
      // CFLAG:375  = 2（变量语义：CFLAG 族，375）
      era.set(`cflag:${target}:375`, 2);
    } else if (era0(`cflag:${target}:375`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「哈啊呜嗯啊啊……呜咕呜咕……都已经变肿了……」`);
      await era.printAndWait(`${target_name}`);
      // CFLAG:375  = 1（变量语义：CFLAG 族，375）
      era.set(`cflag:${target}:375`, 1);
    }
    return 0;
  }

  if (era_flag.selectcom == 15 && era0(`tequip:${target}:15`)) {
    if (era0(`cflag:${target}:316`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「咿呀啊！这、这么……好厉害……的感觉……啊啊啊……啊啊嗯啊啊${heart(1)}」`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「唔呼……呼哇啊啊啊啊……我的乳头……这个玩具……唔唔啊啊！啊唔啊啊啊${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「什么咿呀啊！这种东西……在我美丽的胸上……唔唔啊啊啊啊～！」`,
        );
      }
      // CFLAG:316  = 1（变量语义：CFLAG 族，316）
      era.set(`cflag:${target}:316`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:316`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊咿${heart(1)} 啊啊${heart(1)} 一直这样就好了……唔嗯……乳头……快感涌上来了……啊啊唔${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}完全勃起的乳头被夹子夹着，持续不断的受着刺激……`,
        );
        // CFLAG:316  = 4（变量语义：CFLAG 族，316）
        era.set(`cflag:${target}:316`, 4);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:316`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「居然对这种玩具这么有感觉……对不起、魔王大人啊啊……啊啊唔唔啊……我的身体变成了这样……唔！」`,
        );
        await era.printAndWait(
          `${target_name}完全勃起的乳头被夹子夹着，持续不断的受着刺激……`,
        );
        // CFLAG:316  = 3（变量语义：CFLAG 族，316）
        era.set(`cflag:${target}:316`, 3);
      } else if (era0(`cflag:${target}:316`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「咕唔……太、太过分了啦……太过分了……啊嗯唔唔！……快、快感什么的……完全没有感觉到……！」`,
        );
        await era.printAndWait(
          `${target_name}完全勃起的乳头被夹子夹着，持续不断的受着刺激……`,
        );
        // CFLAG:316  = 2（变量语义：CFLAG 族，316）
        era.set(`cflag:${target}:316`, 2);
      }
      return 0;
    }
  } else if (era_flag.selectcom == 15 && era0(`tequip:${target}:15`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (era0(`cflag:${target}:376`) < 3 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「呼、呼……已经要取下来了……？」`);
      await era.printAndWait(`${target_name}的乳头通红好像肿胀的要破开一样……`);
      // CFLAG:376  = 3（变量语义：CFLAG 族，376）
      era.set(`cflag:${target}:376`, 3);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:376`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        `「咕呜……啊啊……只有魔王大人的嘴能治愈我的乳头哦……」`,
      );
      await era.printAndWait(`${target_name}的乳头通红好像肿胀的要破开一样……`);
      // CFLAG:376  = 2（变量语义：CFLAG 族，376）
      era.set(`cflag:${target}:376`, 2);
    } else if (era0(`cflag:${target}:376`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(`「呼～呼～这样的……手段太令人厌恶了……」`);
      await era.printAndWait(`${target_name}的乳头通红好像肿胀的要破开一样……`);
      // CFLAG:376  = 1（变量语义：CFLAG 族，376）
      era.set(`cflag:${target}:376`, 1);
    }
    return 0;
  }

  if (era_flag.selectcom == 16 && era0(`tequip:${target}:16`)) {
    if (era0(`cflag:${target}:317`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「啊啊好厉害啊……原来母乳榨取是这么……这么有感觉的事吗呜咿咿咿${heart(1)}」`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「哈咿……把我的母乳卖了……能贴补一些钱把……啊啊被挤出来了啊啊${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「什、什么……母乳……是母乳……被挤出来了……啊啊……唔咿咿咿咿咿咿！」`,
        );
      }
      // CFLAG:317  = 1（变量语义：CFLAG 族，317）
      era.set(`cflag:${target}:317`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:317`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「呼哇……啊啊……被挤得好舒服啊……这种感觉！想要一直戴着这个东西……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}像是奶牛一样母乳从巨乳中呼呼的流出、很快装满了一瓶……`,
        );
        // CFLAG:317  = 4（变量语义：CFLAG 族，317）
        era.set(`cflag:${target}:317`, 4);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:317`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊……再更多的榨取我的母乳吧！啊啊……把容器装满吧呜咿咿……啊啊啊……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}从被榨取母乳的行为中得到了快感……`,
        );
        // CFLAG:317  = 3（变量语义：CFLAG 族，317）
        era.set(`cflag:${target}:317`, 3);
      } else if (era0(`cflag:${target}:317`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「唔……呜……我的母乳……已经被挤出这么多了……可以……可以停下来了吧……」`,
        );
        await era.printAndWait(`${target_name}的巨乳被咕嘟咕嘟的榨取着母乳……`);
        // CFLAG:317  = 2（变量语义：CFLAG 族，317）
        era.set(`cflag:${target}:317`, 2);
      }
      return 0;
    }
  } else if (era_flag.selectcom == 16 && era0(`tequip:${target}:16`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (era0(`cflag:${target}:377`) < 3 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        `「咕嗯嗯……反正我的母乳也会自己流出来……一天到晚戴着也没关系吧.${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}带着淫乱的表情说着，好像是真心这样想的……`,
      );
      // CFLAG:377  = 3（变量语义：CFLAG 族，377）
      era.set(`cflag:${target}:377`, 3);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:377`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「啊嗯……已经好了吗……？」`);
      await era.printAndWait(`${target_name}似乎还想要再稍微多榨取一些……`);
      // CFLAG:377  = 2（变量语义：CFLAG 族，377）
      era.set(`cflag:${target}:377`, 2);
    } else if (era0(`cflag:${target}:377`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(`「这、这种……像对待家畜一样……」`);
      await era.printAndWait(`${target_name}因为过于屈辱流下了眼泪……`);
      // CFLAG:377  = 1（变量语义：CFLAG 族，377）
      era.set(`cflag:${target}:377`, 1);
    }
    return 0;
  }

  if (era_flag.selectcom == 19 && era0(`tequip:${target}:19`)) {
    if (era0(`cflag:${target}:320`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「啊哈哈……咿咿唔唔啊……原来我的肛门会因为放进那样的玩具变得这么舒服啊～${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}一边呻吟着一边放松了菊花……`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「哈啊……我的屁穴……请全部放进来吧${heart(1)}」`);
        await era.printAndWait(`${target_name}因为未知的快感呻吟着……`);
      } else {
        if (era0(`abl:${target}:3`) >= 3) {
          await era.printAndWait(
            `「啊咕呜……把这种像是玩具一样的东西插进……我……啊唔……啊啊啊～！」`,
          );
          await era.printAndWait(
            `${target_name}被开发的肛门轻松的吞入了整串肛珠……`,
          );
        } else {
          await era.printAndWait(
            `「啊啊！我的屁股绝对放不进去这种东西！呜！不要快把它拿走快拿走！」`,
          );
          await era.printAndWait(
            `${target_name}尚未完全开发的肛门被强行插进肛珠，发出了悲鸣……`,
          );
        }
      }
      // CFLAG:TARGET:320  = 1（变量语义：CFLAG 族，TARGET:320）
      era.set(`cflag:${target}:320`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:320`) <= 6 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「哈啊……快点让我的肛门舒服起来……快点放进去嘛……啊啊${heart(1)} ……啊嗯${heart(1)} ……啊哈啊啊${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}的肛门每插入一个珠子就发出一阵激烈的淫叫声……`,
        );
        // CFLAG:320  = 7（变量语义：CFLAG 族，320）
        era.set(`cflag:${target}:320`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:320`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「嗯……嗯呼……哈嗯……快一点……全部塞进去嘛！」`);
        await era.printAndWait(
          `${target_name}发出了满足的呻吟、两腿大大的分开……`,
        );
        // CFLAG:320  = 6（变量语义：CFLAG 族，320）
        era.set(`cflag:${target}:320`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:320`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「呼哇……哈、啊啊啊……好棒啊……哈啊哈啊……再多放进去一些嘛……${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}撒着娇求你再多塞进去一些珠子……`);
        // CFLAG:320  = 5（变量语义：CFLAG 族，320）
        era.set(`cflag:${target}:320`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:320`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「呜、啊……啊啊……满满……全部都塞进来了吗……啊啊……哈啊哈啊……嗯……啊啊！」`,
        );
        await era.printAndWait(
          `${target_name}的肛门每塞进一个珠子都发出呻吟……`,
        );
        // CFLAG:320  = 4（变量语义：CFLAG 族，320）
        era.set(`cflag:${target}:320`, 4);
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:320`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「咕呜……唔唔唔……请稍微慢一点放进去……啊……啊啊！」`);
        await era.printAndWait(
          `${target_name}被开发的肛门轻松的吞入了整串肛珠……`,
        );
        // CFLAG:320  = 3（变量语义：CFLAG 族，320）
        era.set(`cflag:${target}:320`, 3);
      } else if (era0(`cflag:${target}:320`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「啊呜咿咿啊啊！不要……不要这样啊！不能再继续放了啊……啊啊啊啊啊！」`,
        );
        await era.printAndWait(
          `${target_name}尚未完全开发的肛门被强行插进肛珠，发出了悲鸣……`,
        );
        // CFLAG:320  = 2（变量语义：CFLAG 族，320）
        era.set(`cflag:${target}:320`, 2);
      }
      return 0;
    }
  } else if (era_flag.selectcom == 19 && era0(`tequip:${target}:19`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      era0(`abl:${target}:3`) >= 3 &&
      (era0(`cflag:${target}:379`) <= 6 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        `${maybe_opener('cheek', target, 0.15)}「啊哈哇哇哇……肛门唔咕唔咕啊啊……好强烈唔啊啊啊……啊唔咿咿咿咿……哇哇哇哇哇……这、这太……激烈了唔唔唔……${heart(1)}」`,
      );
      await era.printAndWait(
        `一口气抽出屁股里的所有肛珠，${target_name}因为过于强烈的快感快乐的翻了白眼，口水流个不停……`,
      );
      // CFLAG:379  = 6（变量语义：CFLAG 族，379）
      era.set(`cflag:${target}:379`, 6);
    } else if (
      era0(`talent:${target}:76`) == 1 &&
      (era0(`cflag:${target}:379`) < 4 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「啊啊！肛门要坏掉了坏掉了……啊呜咿咿咿咿咿呜！」`);
      await era.printAndWait(
        `一口气抽出全部肛珠，强烈的刺激让${target_name}不由发出了悲鸣……`,
      );
      // CFLAG:379  = 5（变量语义：CFLAG 族，379）
      era.set(`cflag:${target}:379`, 5);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      era0(`abl:${target}:3`) >= 3 &&
      (era0(`cflag:${target}:379`) <= 4 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        `「啊啊啊……啊呜啊咿咿咿咿咿呜……太刺激了太刺激了啊啊啊啊啊${heart(1)}」`,
      );
      await era.printAndWait(
        `一口气抽出了屁股里的所有肛珠，${target_name}因为多度的快感，肛门蠕动颤抖着，肠液不住的流淌……`,
      );
      // CFLAG:379  = 4（变量语义：CFLAG 族，379）
      era.set(`cflag:${target}:379`, 4);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:379`) < 3 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        `「啊啊……啊……呜咿咿咿呜呜……屁、屁股要坏掉了……已经不行了……」`,
      );
      await era.printAndWait(
        `肛珠一口气被拔出，${target_name}的眼泪不受控制流了下来……`,
      );
      // CFLAG:379  = 3（变量语义：CFLAG 族，379）
      era.set(`cflag:${target}:379`, 3);
    } else if (
      era0(`abl:${target}:3`) >= 3 &&
      (era0(`cflag:${target}:379`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「呜啊、停、停下！呜……呜啊啊啊啊啊啊啊！」`);
      await era.printAndWait(
        `一口气抽出全部肛珠，强烈的刺激让${target_name}发出了阵阵娇喘……`,
      );
      // CFLAG:379  = 2（变量语义：CFLAG 族，379）
      era.set(`cflag:${target}:379`, 2);
    } else if (era0(`cflag:${target}:379`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(`「唔！停下！快停下！啊！咿！啊啊啊啊～！」`);
      await era.printAndWait(
        `一口气抽出全部肛珠，强烈的刺激让${target_name}尖叫着……`,
      );
      // CFLAG:379  = 1（变量语义：CFLAG 族，379）
      era.set(`cflag:${target}:379`, 1);
    }
    return 0;
  }

  if (era_flag.selectcom == 20) {
    if (era0(`cflag:${target}:321`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「啊啊嗯～还真是不客气啊……咕、啊……呼呼……这疼痛……真是受不了啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}压住了${target_name}那具丰满的肉体、品尝了处女的肉体。`,
          );
          await era.printAndWait(
            `${target_name}的秘裂流出鲜血，这种痛苦反而让${target_name}感到了更强烈的快感。`,
          );
          await era.printAndWait(
            `「啊……啊呼啊嗯嗯${heart(1)} 我……如果一直都这么舒服的话，不管多少次处女都可以交出去呢${heart(1)}」`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「啊……嗯……呼、插进来了……啊啊啊……呼……啊啊嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被${player_name}紧紧的按在地上、在阴茎插进去的时候不住的颤抖着。`,
          );
          await era.printAndWait(
            `阴茎在蜜壶里一路突破，再次夺走了处女膜、${target_name}吐露的感动的呻吟。`,
          );
          await era.printAndWait(
            `「啊啊啊～！……魔王大人……魔王大人……我永远都是你的东西了${heart(1)} 啊啊！不要离开我！」`,
          );
        } else {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「不会吧！……我的处女膜居然再生了……处女要再次被夺走……可恶！」`,
          );
          await era.printAndWait(
            `${player_name}的阴茎一路突破了处女膜，插进${target_name}的最深处。`,
          );
          await era.printAndWait(
            `「咕啊嗯！……又再次尝到了这种痛苦……真是……到底……可恶！」`,
          );
          await era.printAndWait(
            `${target_name}被夺走了处女，因为痛苦咬紧的嘴唇……`,
          );
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「呼呼……嗯……啊啊${heart(1)} 我果然……爱死魔王大人的肉棒了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的蜜壶最深处被${player_name}的肉棒贯穿了，难以言喻的快感让${target_name}发出了呻吟。`,
          );
          await era.printAndWait(
            `「来吧……我的身体请随意品尝……啊啊……魔王大人啊……${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}因为那句撒娇的话而鼓起干劲、交合声和${target_name}的喘息声刺激着${player_name}的耳朵……`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「哈……哈……嗯……呼哈……哇、居然这么有感觉……啊啊……啊嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}那丰满的身体在${player_name}的怀里感到安心、无力的瘫软着。`,
          );
          await era.printAndWait(
            `${player_name}的阴茎每次抽送都会在秘崩中溅起爱液、${target_name}甘美的呻吟在耳边回响。`,
          );
          await era.printAndWait(
            `「啊啊嗯……呼呼……啊啊嗯${heart(1)} 啊啊……不错啊啊……请抱紧我${heart(1)}」`,
          );
        } else if (has_body_gap(target, 20)) {
          await era.printAndWait(
            `「外围被你弄得发软是一回事，真要面对面做到这一步，我也不会轻易低头……动作别那么粗鲁！」`,
          );
          await era.printAndWait(
            `${target_name}绷着神色迎上${player_name}的视线，可随着陌生的侵入缓缓深入，她紧扣身侧的指节还是微微发颤。`,
          );
        } else {
          if (era0(`cflag:${target}:10`) == 1) {
            await era.printAndWait(
              `「啊咕！……突、突然要侵犯我什么的……啊啊啊！……真是太过分了……啊啊！」`,
            );
            await era.printAndWait(
              `为了让${target_name}搞清自己已经不是亲卫队长、而是魔王的女奴、${player_name}在第一次调教时就毫不留情的侵犯了她。`,
            );
            await era.printAndWait(`「哈……哈……唔……咕呜！」`);
            if (era0(`abl:${master}:12`) > 5) {
              await era.printAndWait(
                `「就、就算这样……也没什么大不了的……啊……啊啊！啊嗯！」`,
              );
              await era.printAndWait(
                `这副被狂王疼爱的${target_name}的丰满身体，${player_name}每动一次都表现出敏感的反应。`,
              );
              await era.printAndWait(
                `「哈、早点弄完走开吧……这种事情……啊啊咕呜呜……啊嗯！」`,
              );
              await era.printAndWait(
                `${target_name}这副迷人的身体已经是${player_name}的东西了，日后慢慢的侵犯她吧……`,
              );
            } else {
              await era.printAndWait(`「呼、也没什么大不了的……嗯……嗯……嗯唔唔」`);
              await era.printAndWait(
                `这副被狂王疼爱的${target_name}的丰满身体被${player_name}侵犯了。${target_name}每动一次都发出闷哼的声音。`,
              );
              await era.printAndWait(`「以为用这种姿势……嗯……呼……唔……嗯……咕！」`);
              await era.printAndWait(
                `${target_name}被侵犯着，脸上的富余的表情逐渐瓦解了……`,
              );
            }
          } else {
            if (era0(`abl:${master}:12`) > 5) {
              await era.printAndWait(`「唔……咕……在深处……啊……啊啊……嗯咕呜！」`);
              await era.printAndWait(
                `${target_name}的阴道深处被${player_name}的阴茎侵犯着。${target_name}在发出悲鸣的一瞬间咬紧嘴唇，忍耐着。`,
              );
              await era.printAndWait(
                `「哈啊哈啊……就、就这种程度也想让我屈服吗……嗯……服……嗯嗯嗯！」`,
              );
              await era.printAndWait(
                `在${target_name}身上慢慢的摇晃着，看来比预想的要能忍耐啊，不过这就是调教的乐趣嘛……`,
              );
            } else {
              await era.printAndWait(
                `「呜咕……哈啊哈啊……呼、真的有放进来吗？也没什么大不了的吗……啊……呜、不要动！」`,
              );
              await era.printAndWait(
                `按住${target_name}阴茎激烈的抽送着、${target_name}露出厌恶的表情，不时的骂着。`,
              );
              await era.printAndWait(
                `「嗯……咕呜……只、只有这种程度吗我一点感觉都没有……啊啊！你真的在侵犯我吗？……嗯咕唔唔！」`,
              );
              await era.printAndWait(
                `因为很痛${target_name}发出了悲鸣。不过这种事情不必介意、${target_name}只是一个奴隶而已……`,
              );
            }
          }
        }
      }
      // CFLAG:321  = 1（变量语义：CFLAG 族，321）
      era.set(`cflag:${target}:321`, 1);
      return 0;
    } else {
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「啊嗯……不用客气……哈、啊……唔呼……这种痛感……真是不好忍受啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}按住${target_name}丰满的身体、‘品尝’着处女的滋味。`,
          );
          await era.printAndWait(
            `${target_name}秘裂流出血来，但这种痛感对现在的${target_name}只是煽动快感的来源罢了。`,
          );
          await era.printAndWait(
            `「啊……啊哈啊嗯${heart(1)} 突然觉得……如果是这种心情，多被夺走几次处女也不错呢${heart(1)}」`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「啊……嗯……插、插入进来了……啊啊……唔……啊嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被${player_name}紧紧的按着，感受到阴茎进入的快感而颤抖了起来。`,
          );
          await era.printAndWait(
            `在阴茎缓缓进入蜜壶夺走处女的瞬间、${target_name}吐露了动人的呻吟。`,
          );
          await era.printAndWait(
            `「啊～啊啊～！……魔王大人……魔王大人……我变成你的东西了${heart(1)} 啊～！永远不会分开了！」`,
          );
        } else {
          await era.printAndWait(
            `在安静的室内，双腿被分开正面迎入滚烫柱身间。「咕啊！……居然把我的处女膜再生……又夺走了……咕～唔！」`,
          );
          await era.printAndWait(
            `${player_name}的阴茎撕破处女膜进到了${target_name}深处。`,
          );
          await era.printAndWait(`「咕呜！……居然又一次感到这种痛楚……呜……咕……！」`);
          await era.printAndWait(
            `${target_name}被按住，感到被夺走处女的痛楚而咬紧的嘴唇……`,
          );
        }
        return 0;
      }

      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`talent:${target}:75`) == 1 &&
        (era0(`cflag:${target}:321`) <= 8 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「啊嗯！嗯……再激烈一点想要再激烈一点啊啊～！${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的蜜壶深处被${player_name}的阴茎贯穿、${target_name}吐露出诱人的呻吟。${player_name}更激烈的抽插了起来。`,
          );
          await era.printAndWait(
            `「呼啊呼啊${heart(1)} 咕啾咕啾的${heart(1)} 咕啾咕啾的侵犯我的小穴吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的蜜壶随着被侵犯而越来越有感觉，湿乎乎的皱褶包裹着${player_name}的阴茎、互相寻求着快乐。`,
          );
          await era.printAndWait(
            `「咕嗯嗯啊……啊啊～啊嗯啊嗯……啊啊啊啊啊啊${heart(1)}」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊啊……嗯、好急人……我明明想要更激烈一点……啊嗯啊啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}慢慢的动着腰，搅动着${target_name}的蜜壶。`,
          );
          await era.printAndWait(
            `${target_name}急不可待的上下动着腰，催促着${player_name}。`,
          );
          await era.printAndWait(
            `「求你了……激烈的侵犯我的小穴吧……啊啊啊——停不下来啊！」`,
          );
          await era.printAndWait(
            `因为${target_name}那像痴女一样的祈求，${player_name}苦笑着鼓起了干劲。`,
          );
          await era.printAndWait(
            `「嗯呀……十分感谢……小穴小穴好舒服${heart(1)} 最喜欢魔王大人的肉棒了${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「啊啊${heart(1)} 这个姿势是……认真的侵犯我呢${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被不停的插着，漏出了陶醉的声音。丰满的身体开始散发出了淫靡的香味。`,
          );
          await era.printAndWait(
            `「快点快点……咕噜咕噜的侵犯我的小学${heart(1)} 让我发狂吧${heart(1)}」`,
          );
          await era.printAndWait(
            `苦笑道「你已经是小穴狂了」的${player_name}更激烈的抽送起了阴茎。`,
          );
          await era.printAndWait(
            `「咕咦……这样就好${heart(1)} 小穴最棒了${heart(1)}」`,
          );
        }
        // CFLAG:321  = 9（变量语义：CFLAG 族，321）
        era.set(`cflag:${target}:321`, 9);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`talent:${target}:75`) == 1 &&
        (era0(`cflag:${target}:321`) <= 7 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「如果知道是这么舒服的话……能更早……成为魔王大人的东西就好了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}就像是什么被解放了一样一边叫着一边抱着${player_name}。`,
          );
          await era.printAndWait(
            `${player_name}的被抱着的后背、就像想想的那样指甲插了进来。连那个痛处都感觉很舒服的${player_name}激烈的不停抽送着。`,
          );
          await era.printAndWait(
            `「啊啊啊嗯啊啊……啊嗯继续……继续抱我……啊嗯啊啊啊……${heart(1)}」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊咕！最喜欢连深处都被疼爱了${heart(1)} 啊啊啊……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被不停的插着，因为从上面被激烈插入的蜜壶而发出野兽般的声音。`,
          );
          await era.printAndWait(
            `「哦哦哦哦${heart(1)} 插进来了，插进来了啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}为了更好的品味着蜜壶、抓住${target_name}的脚腕压向地面，更快的动了起来。`,
          );
          await era.printAndWait(
            `「呀啊啊${heart(1)} 啊啊啊啊……要、要坏掉了……要坏掉了啊……哦哦啊嗯哦${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「嗯哈哈嗯啊……嗯咕……${heart(1)} 里面好舒服……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}一边被侵犯着蜜壶，一边被${player_name}紧紧地抱着。汗液在身体上散发出煽情的气味。`,
          );
          await era.printAndWait(
            `「啊嗯啊啊……魔王大人肉棒和我的子宫啾啾的接吻了……啊啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被${player_name}插入到了深处，前后动着腰、发出着悲鸣似的娇喘……`,
          );
        }
        // CFLAG:321  = 8（变量语义：CFLAG 族，321）
        era.set(`cflag:${target}:321`, 8);
      } else if (
        era0(`talent:${target}:75`) == 1 &&
        (era0(`cflag:${target}:321`) <= 6 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「呼……呼……快、快动起来！请动起来……哦、哦！求你了！」`,
          );
          await era.printAndWait(
            `${player_name}插入着${target_name}的蜜壶就那样不动，享受着阴茎被包裹的感觉时，${target_name}发出了祈求的声音。`,
          );
          await era.printAndWait(
            `「不要，不要这样！你要负起把、把我变得奇怪的责任……啊啊啊啊啊～！」`,
          );
          await era.printAndWait(
            `对于性爱狂的${target_name}来说，继续保持这样就像是拷问一样吧、${player_name}默默地笑着，慢慢的动起了腰……`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊啊恩……哈哈……啊啊啊……肉棒好舒服啊呀啊呀呀呀呀呀！」`,
          );
          await era.printAndWait(
            `随着${player_name}抽送阴茎，${target_name}发出了野兽般的悲鸣。`,
          );
          await era.printAndWait(
            `蜜壶包裹着${player_name}的阴茎、交换着无上的快乐。`,
          );
          await era.printAndWait(`「我……这样……这样！嗯啊啊啊啊……嗯啊啊啊啊啊啊」`);
        } else {
          await era.printAndWait(
            `「啊嗯啊啊啊……我才不是输给了肉棒啊啊嗯啊啊呀！」`,
          );
          await era.printAndWait(
            `蜜壶的深处被阴茎插入、${target_name}颤抖的伸出来、发出微弱的悲鸣。`,
          );
          await era.printAndWait(
            `「啊啊啊——！啊……啊哈！不行……输给肉棒……啊咦咦咦咦咦咦！」`,
          );
          await era.printAndWait(
            `「已经是性爱狂了，事到如今还这样」${player_name}一边苦笑着，一边愉快地侵犯着${target_name}的蜜壶……`,
          );
        }
        // CFLAG:321  = 7（变量语义：CFLAG 族，321）
        era.set(`cflag:${target}:321`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:321`) <= 5 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「啊啊嗯！嗯……好、好深……啊啊……嗯……忍不了啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}蜜壶深处被${player_name}的阴茎贯穿、${target_name}发出了感动的声音。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `「啊嗯……啊……啊哈${heart(1)} 可以哦……继续把我小穴侵犯的乱七八糟的吧${heart(1)}」`,
            );
            await era.printAndWait(
              `${player_name}因为这句话而鼓起了干劲、水声和${target_name}的喘息声舒服地刺激着${player_name}的耳朵……`,
            );
          } else {
            await era.printAndWait(
              `「哈哈……嗯啊！好舒服${heart(1)} 更多的调教我的小穴吧${heart(1)}」`,
            );
          }
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊啊……这么温柔的动作是不行的啊！我明明更喜欢激烈的方式……嗯啊啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}慢慢的动着腰，搅拌着${target_name}的蜜壶。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `让${target_name}焦急不已的动作、让淫乱的蜜壶敏感的反应着。`,
            );
            await era.printAndWait(
              `「嗯啊嗯……啊……啊啊……嗯！哈哈……啊嗯啊……啊嗯……${heart(1)}」`,
            );
            await era.printAndWait(
              `「啊啊啊${heart(1)} 啊嗯……慢也可以，就这样继续动吧${heart(1)}」`,
            );
          } else {
            await era.printAndWait(
              `「嗯……咕……啊啊……更激烈的动起来！我讨厌这样……着急……啊啊嗯${heart(1)}」`,
            );
          }
        } else {
          await era.printAndWait(
            `「啊啊恩……这个姿势的话全都被看见了${heart(1)}啊啊嗯啊啊啊啊啊～${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被不停的插着，因为从上面被激烈插入的蜜壶而发出喘息。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `「啊啊！好深啊！啊嗯啊啊${heart(1)} 小穴全部被侵犯了……嗯啊……啊呀啊啊啊啊啊啊${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}因为蜜壶深处被挖掘而发出了悲鸣一样的喘息……`,
            );
          } else {
            await era.printAndWait(
              `「啊嗯！好激烈啊${heart(1)} 这个好棒，要变成喜欢肉棒的奴隶了啊${heart(1)}」`,
            );
          }
        }
        // CFLAG:321  = 6（变量语义：CFLAG 族，321）
        era.set(`cflag:${target}:321`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:321`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「哈啊……哈啊……嗯……嗯啊……感觉到了……感觉到了魔王大人的爱了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}把丰满的身体安心的托付给${player_name}、就那样保持着这个姿势。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `随着${player_name}的阴茎抽送，秘裂都会飞出爱液、${target_name}甜美的声音在旁边回响着。`,
            );
            await era.printAndWait(
              `「啊啊嗯……哈哈……啊啊嗯${heart(1)} 啊啊……好棒……请继续抱我吧${heart(1)}」`,
            );
          } else {
            await era.printAndWait(
              `「啊啊……嗯……我没关系的……更加……激烈的……爱我吧${heart(1)}」`,
            );
          }
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「嗯哈哈……啊嗯……啊啊${heart(1)} 好棒……啊嗯更多……更多${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}因为有感觉而紧紧地抱住${player_name}。汗液在身体上散发出煽情的气味。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `「啊啊……继续……继续爱我吧${heart(1)} 激烈的……好棒啊啊啊啊啊${heart(1)}」`,
            );
            await era.printAndWait(
              `输给${target_name}祈求的${player_name}开始了激烈的抽送。${target_name}发出了愉快的声音……`,
            );
          } else {
            await era.printAndWait(
              `「嗯咕……好激烈……好激烈啊……啊啊啊……但是……这样就好……啊啊！」`,
            );
          }
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「嗯啊这么舒服的话……嗯啊嗯……啊啊${heart(1)}」`);
          await era.printAndWait(
            `${target_name}被不停的插着，因为从上面被激烈插入的蜜壶而发出喘息。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `「啊嗯${heart(1)} 啊啊啊${heart(1)} 插到深处来了${heart(1)}」`,
            );
            await era.printAndWait(
              `有感觉的${target_name}的腿一下伸了出来、${player_name}抓住脚腕压在了地上，更快的动了起来。`,
            );
            await era.printAndWait(
              `「啊啊啊啊${heart(1)} 嗯啊……这样停不下来啊……啊啊啊——啊啊啊啊……${heart(1)}」`,
            );
          } else {
            await era.printAndWait(
              `「啊啊！啊！我的哪里……啊嗯……已经变成魔王大人的形状了${heart(1)}」`,
            );
          }
        }
        // CFLAG:321  = 5（变量语义：CFLAG 族，321）
        era.set(`cflag:${target}:321`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (era0(`cflag:${target}:321`) <= 3 || era0('flag:7') == 2)
      ) {
        if (era0(`abl:${master}:12`) > 5) {
          await era.printAndWait(`「啊……啊啊恩！……咕……哈哈……嗯啊啊嗯！」`);
          await era.printAndWait(
            `${target_name}随着${player_name}插进蜜壶而发出了喘息声，享受着因快感而苦闷着的${target_name}的${player_name}更激烈地抽送了起来。`,
          );
          if (rand_n(2) == 0) {
            await era.printAndWait(
              `「啊啊！太、太激烈了！饶、饶了我吧……呀啊啊啊啊——！」`,
            );
          } else {
            await era.printAndWait(
              `「这样的话我嗯啊呀……啊啊啊嗯！咦……已、已经忍耐……啊啊啊——！」`,
            );
          }
          await era.printAndWait(
            `${target_name}的蜜壶每次被插入都会飞溅出爱液、${player_name}的腰一定到绝顶为止都不会停下来吧……`,
          );
        } else {
          await era.printAndWait(`「不可能……我……这么有感觉什么的、啊啊啊啊！」`);
          await era.printAndWait(
            `${target_name}终于对${player_name}的腰的动作有感觉了，蜜壶每次被插进来都会啾啾的包裹回去。`,
          );
          if (rand_n(2) == 0) {
            await era.printAndWait(
              `「啊啊啊！啊嗯……不行……不行了……啊咦……呀啊啊啊啊！我、我要……不、不行了啊啊！」`,
            );
          } else {
            await era.printAndWait(
              `「啊咕！不行不行……这么插进来的话要不行了……啊嗯嗯……啊啊啊——！」`,
            );
          }
          await era.printAndWait(
            `${player_name}一边笑着，一边品味着包裹过来的${target_name}蜜壶的感触……`,
          );
        }
        // CFLAG:321  = 4（变量语义：CFLAG 族，321）
        era.set(`cflag:${target}:321`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:321`) <= 2 || era0('flag:7') == 2)
      ) {
        if (era0(`abl:${master}:12`) > 5) {
          await era.printAndWait(
            `「哈啊哈啊……嗯咕……！我能老师的被抱着……啊嗯……并不是因为感觉……嗯！很舒服……嗯啊……」`,
          );
          await era.printAndWait(
            `虽然${target_name}随着${player_name}轻轻的突刺而发出了喘息，但一点都没有承认自己有感觉。`,
          );
          await era.printAndWait(
            `「来、来吧……快点……嗯啊嗯……快点……射……出来……啊啊啊啊啊……也可以啊」`,
          );
        } else {
          await era.printAndWait(`「哈哈……嗯！咕……你不可能让我去的……啊……嗯咕！」`);
          await era.printAndWait(
            `${target_name}被${player_name}压着，不停地侵犯着。已经不可能逃走了。`,
          );
          await era.printAndWait(
            `「嗯！呵呵呵、现在这样就可以了……啊啊！那、哪里！」`,
          );
        }
        // CFLAG:321  = 3（变量语义：CFLAG 族，321）
        era.set(`cflag:${target}:321`, 3);
      } else if (era0(`cflag:${target}:321`) <= 1 || era0('flag:7') == 2) {
        if (era0(`abl:${master}:12`) > 5) {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「啊啊……又是这样……咕咕啊啊！」`);
          await era.printAndWait(
            `${player_name}压住${target_name}、把阴茎差劲了小穴深处。${target_name}不自觉的发出的悲鸣，慢慢的变成了闷哼的喘息声。`,
          );
          await era.printAndWait(`「嗯啊嗯啊……嗯咕……嗯……嗯啊咕……啊……嗯咕——！」`);
        } else {
          await era.printAndWait(`「嗯啊嗯啊……所以就打算侵犯我么？」`);
          await era.printAndWait(
            `${player_name}压住${target_name}激烈的抽送着阴茎、${target_name}一脸讨厌的表情骂了回来。`,
          );
          await era.printAndWait(
            `「这么没自信的腰想让我有感觉什么的……嗯……还早100年呢……嗯咕」`,
          );
        }
        // CFLAG:321  = 2（变量语义：CFLAG 族，321）
        era.set(`cflag:${target}:321`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 21) {
    if (era0(`cflag:${target}:322`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「啊啊嗯……从后面被侵犯……处女被夺走什么的……啊嗯……啊啊嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被${player_name}从后面把阴茎插进来的感觉从后背传了上来。`,
          );
          await era.printAndWait(
            `插进蜜壶、处女再次失去的瞬间，蜜壶好像要融化一样引导着${player_name}的阴茎开始动了起来。`,
          );
          await era.printAndWait(
            `「啊啊啊嗯……我的小穴在说它想要肉棒${heart(1)} 快点${heart(1)} 快插进来${heart(1)} 把我侵犯的乱七八糟的吧！」`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「啊啊……啊啊嗯……慢、慢慢的插入……品味我处女膜的感觉吧……啊啊啊！」`,
          );
          await era.printAndWait(
            `${target_name}因为被${player_name}从后面插入阴茎的感觉而颤抖着。`,
          );
          await era.printAndWait(
            `阴茎挖掘着${target_name}的蜜壶、处女再次被夺走的瞬间、${target_name}漏出了感动的声音。`,
          );
          await era.printAndWait(
            `「啊啊啊——！……魔王大人……我……我${target_name}成为你的东西了${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「这样……咕……咕……和先给狂王大人时一样的姿势……啊……啊啊啊啊！」`,
          );
          await era.printAndWait(
            `${player_name}抓住${target_name}丰满的屁股、阴茎一口气插破了处女摸，直到${target_name}的深处。`,
          );
          await era.printAndWait(`「啊啊！不要……不要啊……不要玷污我的回忆！」`);
          await era.printAndWait(
            `${target_name}因为处女被夺走而放声哭泣着……`,
          );
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「啊啊嗯……！激烈的激烈的好棒${heart(1)} 啊嗯啊啊啊嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}抓住${target_name}的腰、一次次的用腰撞击着她丰满的屁股。`,
          );
          await era.printAndWait(
            `每次插入蜜汁都会飞溅出来、${target_name}的嘴里发出了下流的娇喘。`,
          );
          await era.printAndWait(
            `「啊嗯啊啊嗯哈……肉棒${heart(1)} 肉棒好舒服啊${heart(1)} 继续侵犯我的小穴吧${heart(1)}」`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「呵呵呵……想要征服我的屁股呢……啊啊……好啊……好啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被抓住屁股，撒娇似的说道。满是蜜汁的屁股被分开，阴茎一口气插了进去。`,
          );
          await era.printAndWait(
            `「嗯啊啊${heart(1)} 啊啊啊啊——！嗯……比平时更深……啊啊啊！」`,
          );
          await era.printAndWait(
            `被插到深处的${target_name}的秘裂紧紧地舒服的包裹了上来……`,
          );
        } else if (has_body_gap(target, 21)) {
          await era.printAndWait(
            `「趁我别处发软就从背后压上来，算什么本事……放手，至少别用这种看不见你脸的姿势！」`,
          );
          await era.printAndWait(
            `${target_name}双手撑住身前想稳住重心，腰肢却在陌生的贯穿下骤然一沉，连强撑的声线都透出了颤意。`,
          );
        } else {
          if (era0(`cflag:${target}:10`) == 1) {
            await era.printAndWait(`「我从后面、啊！被侵犯什么的……咕啊啊啊！」`);
            await era.printAndWait(
              `为了让${target_name}明白自己已经不是亲卫队长而是牝奴隶、${player_name}最初的调教就是侵犯她。`,
            );
            await era.printAndWait(`「哈……哈……唔……咕！」`);
            if (era0(`abl:${master}:12`) > 5) {
              await era.printAndWait(`「啊啊……好深……好深……啊咕啊啊啊！」`);
              await era.printAndWait(
                `抓住被狂王不知插过多少次的${target_name}那丰满的屁股、${player_name}毫不留情地抽送着。`,
              );
              await era.printAndWait(
                `「快、快离开……快离开！我……啊啊！呀……啊啊——！」`,
              );
              await era.printAndWait(
                `${player_name}因为这敏感的反应而笑着、${player_name}继续从后面侵犯着她……`,
              );
            } else {
              await era.printAndWait(`「嗯……咕……没、没什么大不了的呢……嗯！」`);
              await era.printAndWait(
                `抓住被狂王不知插过多少次的${target_name}那丰满的屁股、${player_name}毫不留情地抽送着。`,
              );
              await era.printAndWait(
                `「哈咕！只是单纯的激烈的插进来话……啊咕！……我是不可能有感觉的……啊啊！」`,
              );
              await era.printAndWait(
                `${target_name}虽然被侵犯着，对${player_name}强硬的态度却还没有崩溃……`,
              );
            }
          } else {
            if (era0(`abl:${master}:12`) > 5) {
              await era.printAndWait(`「啊啊……好深……好深……啊咕啊啊啊！」`);
              await era.printAndWait(
                `抓住被狂王不知插过多少次的${target_name}那丰满的屁股、${player_name}毫不留情地插了进去。`,
              );
              await era.printAndWait(
                `「快、快离开……快离开！我……啊啊！呀……啊啊——！」`,
              );
              await era.printAndWait(
                `${player_name}因为这敏感的反应而笑着、${player_name}继续从后面侵犯着她……`,
              );
            } else {
              await era.printAndWait(`「嗯……咕……没、没什么大不了的呢……嗯！」`);
              await era.printAndWait(
                `抓住被狂王不知插过多少次的${target_name}那丰满的屁股、${player_name}毫不留情地插了进去。`,
              );
              await era.printAndWait(
                `「哈咕！只是单纯的激烈的插进来话……啊咕！……我是不可能有感觉的……啊啊！」`,
              );
              await era.printAndWait(
                `${target_name}虽然被侵犯着，对${player_name}强硬的态度却还没有崩溃……`,
              );
            }
          }
        }
      }
      // CFLAG:322  = 1（变量语义：CFLAG 族，322）
      era.set(`cflag:${target}:322`, 1);
      return 0;
    } else {
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「啊啊嗯……从后面被侵犯……处女被夺走什么的……啊嗯……啊啊嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被${player_name}从后面把阴茎插进来的感觉从后背传了上来。`,
          );
          await era.printAndWait(
            `插进蜜壶、处女再次失去的瞬间，蜜壶好像要融化一样引导着${player_name}的阴茎开始动了起来。`,
          );
          await era.printAndWait(
            `「啊啊啊嗯……我的小穴在说它想要肉棒${heart(1)} 快点${heart(1)} 快插进来${heart(1)} 把我侵犯的乱七八糟的吧！」`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「啊啊……啊啊嗯……慢、慢慢的插入……品味我处女膜的感觉吧……啊啊啊！」`,
          );
          await era.printAndWait(
            `${target_name}因为被${player_name}从后面插入阴茎的感觉而颤抖着。`,
          );
          await era.printAndWait(
            `阴茎挖掘着${target_name}的蜜壶、处女再次被夺走的瞬间、${target_name}漏出了感动的声音。`,
          );
          await era.printAndWait(
            `「啊啊啊——！……魔王大人……我……我${target_name}成为你的东西了${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「这样……咕……咕……和先给狂王大人时一样的姿势……啊……啊啊啊啊！」`,
          );
          await era.printAndWait(
            `${player_name}抓住${target_name}丰满的屁股、阴茎一口气插破了处女摸，直到${target_name}的深处。`,
          );
          await era.printAndWait(`「啊啊！不要……不要啊……不要玷污我的回忆！」`);
          await era.printAndWait(
            `顺着掌心的热度，在看不见神情的后背位中双手抓紧床单时，${target_name}因为处女被夺走而大声哭喊着……`,
          );
        }
        return 0;
      }

      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`talent:${target}:75`) == 1 &&
        (era0(`cflag:${target}:322`) <= 8 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「激烈的好舒服${heart(1)} 啊哦哦嗯哦啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}抓住${target_name}的腰、一次次的用腰撞击着她丰满的屁股。`,
          );
          await era.printAndWait(
            `每次插入蜜汁都会飞溅出来、${target_name}的嘴固定在「哦」的形状，发出了娇喘。`,
          );
          await era.printAndWait(
            `「哦哦啊啊${heart(1)} 哦哦哦……哪里哦哦哦哦哦${heart(1)} 啊哦哦哦哦哦${heart(1)}」`,
          );
          await era.printAndWait(
            `看着完全变成野兽一样的性爱狂${target_name}，${player_name}苦笑的继续侵犯着……`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「小穴${heart(1)} 小穴好舒服${heart(1)} 继续用肉棒侵犯小穴吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}一边被侵犯着丰满的屁股，一边喊着下流的语言。就算是亲卫队长这样也已经废了吧，这么想着的${player_name}继续动着腰。`,
          );
          await era.printAndWait(
            `「嗯啊啊啊啊${heart(1)} 啊呀啊啊${heart(1)} 肉棒好棒${heart(1)}」`,
          );
          await era.printAndWait(
            `发出格外高亢的声音的${target_name}流出了唾液。带着那样恍惚的样子的${target_name}继续被${player_name}侵犯着。`,
          );
          await era.printAndWait(
            `「哈啊啊啊${heart(1)} 啊啊啊……好……好棒肉棒好棒……我已经只要肉棒就能活下去了${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「嗯啊！啊嗯……激烈的肉棒好棒${heart(1)} 好喜欢肉棒${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}随着后面的抽查而晃动着巨乳。看着那淫乱的姿态，${player_name}越来越快的动起了腰。`,
          );
          await era.printAndWait(
            `「嗯啊……变得更激烈了！肉棒肉棒肉棒最喜欢了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}像弄错了什么一样喊着下流的话，就那样继续被${player_name}侵犯着……`,
          );
        }
        // CFLAG:322  = 9（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 9);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`talent:${target}:75`) == 1 &&
        (era0(`cflag:${target}:322`) <= 7 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `${player_name}分开${target_name}满是蜜汁的屁股，一口气把阴茎插了进去。`,
          );
          await era.printAndWait(
            `「啊啊啊、嗯！肉棒好深${heart(1)} 啊啊啊……接下来想要更激烈点啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}如${target_name}希望的那样开始激烈的抽送。不停地被插到深处的${target_name}的蜜壶包裹着，提高着双方的快感。`,
          );
          await era.printAndWait(
            `「啊啊啊${heart(1)} 我、啊嗯……好幸福啊……被魔王大人抱好幸福啊！啊啊啊啊……${heart(1)}」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊呢啊${heart(1)} 啊啊啊……啊嗯……咕啊${heart(1)} 从后面被抱……最棒了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}随着后面的抽查而晃动着巨乳，发出着尖锐的叫声。`,
          );
          await era.printAndWait(
            `「啊啊……${heart(1)} 哈哈……唔啊啊啊${heart(1)} 继续继续${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的蜜壶随着阴茎的插入而包裹上来，像是要吸住阴茎不让离开一样。`,
          );
          await era.printAndWait(
            `「继续疼爱我……爱我、不可以拔出去哦！啊啊啊啊嗯啊啊嗯${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「啊嗯啊嗯${heart(1)} 这么激烈的话刚刚好！啊嗯啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}抓住${target_name}的腰、为了双方的快感而专心的反复抽送着。`,
          );
          await era.printAndWait(
            `「啊嗯啊啊啊哈……${heart(1)} 要坏掉了我要坏掉了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的秘裂飞溅出汁液弄湿了两人的腿。`,
          );
          await era.printAndWait(
            `感慨着自己调教出了一匹野兽的${player_name}继续侵犯着${target_name}………`,
          );
        }
        // CFLAG:322  = 8（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 8);
      } else if (
        era0(`talent:${target}:75`) == 1 &&
        (era0(`cflag:${target}:322`) <= 6 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「哈哈……求、求你了……不、不要、停、下了……唔……咕！」`,
          );
          await era.printAndWait(
            `${target_name}被插到了子宫口附近就那样向${player_name}恳求着。`,
          );
          await era.printAndWait(
            `「哦哦、哦想要把我玩坏那样侵犯我！输给肉棒了啊啊啊啊！」`,
          );
          await era.printAndWait(
            `微笑着看着${target_name}凌乱的样子，${player_name}慢慢的开始动起了腰……`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「被侵犯的这么爽不感觉对不起狂王么？」被轻轻这么说道的${target_name}将错就错的就那样高声叫了出来。`,
          );
          await era.printAndWait(
            `「啊啊啊啊嗯！啊啊啊没错！我已经没有肉棒就活不下去了！这样是不好的！啊啊！」`,
          );
          await era.printAndWait(
            `${maybe_opener('gaze', target, 0.15)}「全部全部都是你的错！是把我调教成这样的你的错……啊啊啊哈哈啊！」`,
          );
          await era.printAndWait(
            `每次被插蜜壶都会流出蜜汁、${target_name}漏出了被${player_name}无情的征服的样子……`,
          );
        } else {
          await era.printAndWait(
            `「咕嗯……啊啊啊……更多更多的侵犯我吧……肉帮肉棒好像要啊！」`,
          );
          await era.printAndWait(
            `${target_name}从后面被激烈的抽送着，一边抖动着巨乳一边发出着娇喘。`,
          );
          await era.printAndWait(
            `「啊嗯啊啊……！停不下来啊……太舒服都快要变成笨蛋了……啊啊……！」`,
          );
          await era.printAndWait(
            `蜜壶随着被插而流出的蜜汁顺着大腿在床上慢慢的扩大……`,
          );
        }
        // CFLAG:322  = 7（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:322`) <= 5 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「啊啊啊嗯……！激烈的来了${heart(1)} 啊嗯啊啊呀${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}抓住${target_name}的腰、一次次的用腰撞击着她丰满的屁股。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `一次次被插入的秘裂溢出蜜汁、${target_name}的嘴里发出了下流的娇喘。`,
            );
            await era.printAndWait(
              `「啊嗯啊嗯哈……小穴好舒服！魔王大人的肉棒好舒服！啊啊——啊嗯啊啊……我快要变成小穴了${heart(1)}」`,
            );
          } else {
            await era.printAndWait(
              `「呀啊${heart(1)} 好激烈啊啊啊！让人停不下来啊${heart(1)}」`,
            );
          }
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「魔王大人……继续侵犯我的小穴吧${heart(1)} 让小穴变得更舒服吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}左右摇晃着丰满的屁股祈求着${player_name}。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `「你也在享受吞下肉棒榨取清液的我小穴紧紧包裹的温热吧？」`,
            );
            await era.printAndWait(
              `边舔着嘴唇边说出的下流的话诱惑着${player_name}、被诱惑的${player_name}开始从后面激烈的侵犯着${target_name}。`,
            );
            await era.printAndWait(
              `「啊啊嗯！这样！这样好舒服！啊啊……好棒啊${heart(1)} 啊啊嗯！」`,
            );
          } else {
            await era.printAndWait(
              `${player_name}抓着她的腰，插进了${target_name}的蜜壶的深处。`,
            );
            await era.printAndWait(
              `「嗯啊！深深的进来了${heart(1)} 啊嗯啊啊嗯最棒了${heart(1)}」`,
            );
          }
        } else {
          await era.printAndWait(
            `「哈嗯！啊嗯……肉棒好激烈${heart(1)} 继续……啊、啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}随着从后面被插而晃动着巨乳，如果抓住那对巨乳掐住乳沟的话，会发出什么样的叫声呢？`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `「啊嗯啊啊嗯啊啊${heart(1)} 肉棒插到了子宫口啊啊啊小穴黏糊糊的要融化了了啊……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}一边发出下流的呻吟一边继续被${player_name}侵犯着……`,
            );
          } else {
            await era.printAndWait(
              `「激烈好棒！我小穴的形状要变成阴茎的形状了啊${heart(1)}」`,
            );
          }
        }
        // CFLAG:322  = 6（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:322`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「啊啊啊、嗯！插到里面来了${heart(1)} 啊啊啊……好满啊……${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}分开了${target_name}被蜜汁沾满的屁股、一口气把阴茎插了进去。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `「哇啊啊啊啊${heart(1)} 啊啊……嗯……忍不了啊……啊嗯啊啊嗯${heart(1)}」`,
            );
            await era.printAndWait(
              `被插到深处的${target_name}秘裂啾啾地包裹上来，蜜壶像是洗着阴茎一样蠢动着……`,
            );
          } else {
            await era.printAndWait(
              `「嗯……啊……啊啊……嗯啊……嗯！就算是把我弄坏……那样激烈也没关系……啊啊……${heart(1)}」`,
            );
          }
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「嗯啊嗯……啊嗯……啊……啊啊嗯${heart(1)}」`);
          await era.printAndWait(
            `${target_name}从后面被插入而摇晃着巨乳、漏出了喘息声。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `「嗯哈${heart(1)} 我的哪里记住了魔王大人的形状了……啊嗯啊啊嗯……完美的嵌合起来了${heart(1)} 哇啊啊啊啊${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}被插到深处的蜜壶咬住了阴茎，给予着让人无法忍耐的快乐。`,
            );
            await era.printAndWait(
              `沉迷在调教出如此淫乱的身体的感慨里${player_name}继续激烈的抽送着……`,
            );
          } else {
            await era.printAndWait(
              `「啊……啊啊啊${heart(1)} 请把我的那里变成魔王大人的形状吧${heart(1)} 嗯啊啊啊啊${heart(1)}」`,
            );
          }
        } else {
          await era.printAndWait(
            `「啊嗯啊哦${heart(1)} 好、激烈、啊啊……我要坏掉了啊！」`,
          );
          await era.printAndWait(
            `${player_name}抓住${target_name}的腰、为了变得更舒服而专心的反复抽插着。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `「哈嗯……啊啊……被这么做的话害羞的声音嗯啊哇咕！」`,
            );
            await era.printAndWait(
              `从后边被激烈侵犯的${target_name}的蜜壶好像混入空气似地发出了「扑哧扑哧」的声音。`,
            );
            await era.printAndWait(
              `「啊啊……慢、慢一点……请慢一点……呀啊！啊啊！不、不要这么激烈啊！」`,
            );
            await era.printAndWait(
              `看到了${target_name}羞耻的姿态的${player_name}继续故意发出声音动着腰……`,
            );
          } else {
            await era.printAndWait(
              `「啊啊……我的腰好像不是我的一样……啊嗯${heart(1)} 啊啊嗯${heart(1)}」`,
            );
          }
        }
        // CFLAG:322  = 5（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (era0(`cflag:${target}:322`) <= 3 || era0('flag:7') == 2)
      ) {
        if (era0(`abl:${master}:12`) > 5) {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「啊啊啊！哪里哪里被插的话……嗯啊啊啊！」`);
          await era.printAndWait(
            `${player_name}每插一次${target_name}都会有敏感的反应。包裹过来的${target_name}肉壶粘得不得了。`,
          );
          await era.printAndWait(
            `${player_name}动着腰，细致的摩擦着${target_name}的腔壁。`,
          );
          await era.printAndWait(
            `「啊啊啊……忍不了了啊……嗯啊啊……这么……有感觉……啊啊嗯……啊啊啊——！」`,
          );
        } else {
          await era.printAndWait(
            `「啊啊！嗯！咕啊唔……还、还早得很……这么单调的动作……啊啊嗯！」`,
          );
          await era.printAndWait(
            `${player_name}把阴茎插进了黏糊糊包裹过来的${target_name}蜜壶。`,
          );
          await era.printAndWait(
            `享受着仅凭那样就用敏感反应来回应的${target_name}那混乱的身姿、${player_name}继续反复地抽送着。`,
          );
          await era.printAndWait(
            `「啊！啊！啊啊！……这样……我我……啊呀啊啊啊啊啊！」`,
          );
        }
        // CFLAG:322  = 4（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:322`) <= 2 || era0('flag:7') == 2)
      ) {
        if (era0(`abl:${master}:12`) > 5) {
          await era.printAndWait(`「嗯咕……快、快点动吧……看、看什么看……嗯！」`);
          await era.printAndWait(
            `${player_name}把手插到${target_name}丰满的屁股间掰了开来、${player_name}的阴茎插进了${target_name}的秘裂。`,
          );
          await era.printAndWait(
            `因此而可爱的颤抖的屁股。一想到这是自己的东西${player_name}就兴奋了起来、然后感到兴奋的${player_name}开始了激烈的抽送。`,
          );
          await era.printAndWait(
            `「啊嗯！啊！啊啊啊！还在想终于开始动了……好、好激烈……呀啊啊啊啊！」`,
          );
        } else {
          await era.printAndWait(`「嗯咕咕……嗯唔……咕……啊咕咕咕！」`);
          await era.printAndWait(
            `${target_name}被${player_name}抓住腰从后面激烈的插了进来，是因为不想因为激烈的运动而忍耐不了发出悲鸣吧，她咬住自己的手腕忍耐着。`,
          );
          await era.printAndWait(`「嗯咕……嗯唔唔……唔！咕……呜呜呜呜呜呜！」`);
        }
        // CFLAG:322  = 3（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 3);
      } else if (era0(`cflag:${target}:322`) <= 1 || era0('flag:7') == 2) {
        if (era0(`abl:${master}:12`) > 5) {
          await era.printAndWait(`「哈……哈……嗯咕……嗯……咕——！」`);
          await era.printAndWait(
            `抓住不知被狂王插过多少次的${target_name}那丰满的屁股、${player_name}毫不留情地插了进去。`,
          );
          await era.printAndWait(`随着从后面被插${target_name}的巨乳摇动着。`);
          await era.printAndWait(`「啊咕……唔……咕……还挺能干的吗……啊啊啊嗯！」`);
        } else {
          await era.printAndWait(
            `抓住不知被狂王插过多少次的${target_name}那丰满的屁股、${player_name}毫不留情地插了进去。`,
          );
          await era.printAndWait(
            `「哈呢啊嗯！不要插得那么深！很痛啊！啊啊！」`,
          );
          await era.printAndWait(
            `${target_name}因为那粗暴的动作而悲鸣着。为了更多的听到这个声音的${player_name}开始了更激烈的抽送。`,
          );
          await era.printAndWait(
            `「嗯啊唔！明、明明说了……不、不要这样……啊啊噶！」`,
          );
        }
        // CFLAG:322  = 2（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 22) {
    if (era0(`cflag:${target}:323`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「啊啊……啊嗯……哈啊……插进来了……魔王大人的肉棒……啊啊啊啊啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}因为被${player_name}的阴茎插入的感觉而挺直了背。`,
          );
          await era.printAndWait(
            `蜜壶把阴茎全部吞下，再次失去处女的瞬间，蜜壶好像要融化了一样包裹着${player_name}的阴茎。`,
          );
          await era.printAndWait(
            `「啊哈啊啊啊……肉棒肉棒动起来了${heart(1)} 我已经不是处女了${heart(1)}」`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「哈……哈啊……魔王大人……魔王大人……啊……啊啊……全部……全部插进来了……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}因为被${player_name}抱着，处女被再次夺走的感觉而一脸陶醉。`,
          );
          await era.printAndWait(
            `利用自身的重量把阴茎迎入蜜壶深处，感觉着沾着破瓜之血的阴茎的${target_name}与${player_name}接着吻。`,
          );
          await era.printAndWait(
            `「嗯啾啾……啾……哈……好幸福……好幸福啊……魔王大人……${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `${maybe_opener('shoulder', target, 0.15)}「我的……啊……咕哈嗯！啊啊啊啊！处女又被夺走了……啊啊啊！」`,
          );
          await era.printAndWait(
            `${target_name}无法${player_name}的手腕中逃开。`,
          );
          await era.printAndWait(`「啊啊！不、不要这么摇晃！啊啊啊啊啊——！」`);
          await era.printAndWait(
            `在滚烫的吐息间，面对面坐进怀里被滚烫柱身由下顶入时，${target_name}因为处女被夺走而大声的哭泣着……`,
          );
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「啊哈啊……深深的进来了……啊……啊嗯……啊哈${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的蜜壶被阴茎深深的插入，${target_name}发出了甜美的声音。`,
          );
          await era.printAndWait(
            `「啊啊嗯啊啊啊哈${heart(1)} 魔王大人……嗯啾啾……嗯啊啊嗯唔……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}因为感动而对${player_name}不停地落下接吻之雨……`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「哈哈……魔王大人……啊啊……嗯……啊嗯插到伸出来了……啊啊……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}因为蜜壶的深处被阴茎插入而高兴地笑着，开始${player_name}接吻。`,
          );
          await era.printAndWait(
            `「嗯啾……啾……嗯啊${heart(1)} 还想要继续接吻……啊啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}一边和${target_name}的舌头交缠在一起、一边开始动起了腰……`,
          );
        } else {
          if (era0(`cflag:${target}:10`) == 1) {
            await era.printAndWait(`「快、快离开……咕咕！」`);
            await era.printAndWait(
              `为了让${target_name}明白自己已经不是亲卫队长而是牝奴隶、${player_name}最初的调教就是侵犯她。`,
            );
            if (era0(`abl:${master}:12`) > 5) {
              await era.printAndWait(`「全部插入……啊啊啊啊——！」`);
              await era.printAndWait(
                `就这样抱着不知道被狂王抱过多少次的${target_name}的腰、${player_name}毫不留情的激烈抽送着。`,
              );
              await era.printAndWait(
                `「咕唔哈……啊啊……！快、快离开……！我对你呀……啊啊……！」`,
              );
              await era.printAndWait(
                `${player_name}因为从下往上的突刺而敏感的反应着，享受着那个身姿的${player_name}继续不停地反复抽送着……`,
              );
            } else {
              await era.printAndWait(
                `「哈啊……全、全都插进来……啊啊……不、不要动了，很懂啊……啊啊」`,
              );
              await era.printAndWait(
                `就这样抱着不知道被狂王抱过多少次的${target_name}的腰、${player_name}强行抽送着。`,
              );
              await era.printAndWait(
                `「啊嗯！咕……这么顶上来的话我……啊啊啊……哈啊哈啊……啊咕！」`,
              );
              await era.printAndWait(
                `${target_name}咬着嘴唇忍耐着${player_name}的动作……`,
              );
            }
          } else {
            if (era0(`abl:${master}:12`) > 5) {
              await era.printAndWait(`「全部插入……啊啊啊啊——！」`);
              await era.printAndWait(
                `就这样抱着不知道被狂王抱过多少次的${target_name}的腰、${player_name}毫不留情的激烈抽送着。`,
              );
              await era.printAndWait(
                `「咕唔哈……啊啊……！快、快离开……！我对你呀……啊啊……！」`,
              );
              await era.printAndWait(
                `${player_name}因为从下往上的突刺而敏感的反应着，享受着那个身姿的${player_name}继续不停地反复抽送着……`,
              );
            } else {
              await era.printAndWait(
                `「哈啊……全、全都插进来……啊啊……不、不要动了，很懂啊……啊啊」`,
              );
              await era.printAndWait(
                `就这样抱着不知道被狂王抱过多少次的${target_name}的腰、${player_name}强行抽送着。`,
              );
              await era.printAndWait(
                `「啊嗯！咕……这么顶上来的话我……啊啊啊……哈啊哈啊……啊咕！」`,
              );
              await era.printAndWait(
                `${target_name}咬着嘴唇忍耐着${player_name}的动作……`,
              );
            }
          }
        }
      }
      // CFLAG:323  = 1（变量语义：CFLAG 族，323）
      era.set(`cflag:${target}:323`, 1);
      return 0;
    } else {
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「啊啊……啊嗯……啊啊……插进来了……魔王大人的肉棒……啊啊啊啊啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}因为被${player_name}的阴茎插入的感觉而挺直了背。`,
          );
          await era.printAndWait(
            `蜜壶把阴茎全部吞下，再次失去处女的瞬间，蜜壶好像要融化了一样包裹着${player_name}的阴茎。`,
          );
          await era.printAndWait(
            `「啊哈啊啊啊……肉棒肉棒动起来了${heart(1)} 我已经不是处女了${heart(1)}」`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「哈……哈啊……魔王大人……魔王大人……啊……啊啊……全部……全部插进来了……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}因为被${player_name}抱着，处女被再次夺走的感觉而一脸陶醉。`,
          );
          await era.printAndWait(
            `利用自身的重量把阴茎迎入蜜壶深处，感觉着沾着破瓜之血的阴茎的${target_name}与${player_name}接着吻。`,
          );
          await era.printAndWait(
            `「嗯啾啾……啾……哈……好幸福……好幸福啊……魔王大人……${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「我的……啊……咕哈嗯！啊啊啊啊！处女被你夺走了什么的……啊啊啊！」`,
          );
          await era.printAndWait(
            `${target_name}无法${player_name}的手腕中逃开。`,
          );
          await era.printAndWait(`「啊啊！不、不要这么摇晃！啊啊啊啊啊——！」`);
          await era.printAndWait(
            `顺着掌心的热度，相拥端坐着让肉棒顺着体重深深嵌入时，${target_name}因为处女被夺走而大声的哭泣着……`,
          );
        }
        return 0;
      }

      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`talent:${target}:75`) == 1 &&
        (era0(`cflag:${target}:323`) <= 8 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「啊哇啊啊啊${heart(1)} 肉棒……肉棒全部在我里面……${heart(1)}」`,
          );
          await era.printAndWait(
            `因为${target_name}的蜜壶被阴茎插入到了深处，${target_name}发出了甜美的声音……`,
          );
          await era.printAndWait(
            `「我一个人独占什么的……啊啊这是最棒的幸福了……啊嗯啊啊啊啊嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}一边像少女那样微笑着，一边淫靡的动着腰品味着快乐……`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊啊啊……魔王大人……肉棒继续插进来啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}抱着${player_name}，腰前后左右的旋转扭动着。`,
          );
          await era.printAndWait(
            `「啊啊嗯……想要更激烈的动作想的不得了……啊！啊啊嗯、哈嗯${heart(1)} 啊啊好啊继续向上顶进来吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}配合${target_name}的动作动着腰、聆听着${target_name}野兽一样的喘息声……`,
          );
        } else {
          await era.printAndWait(
            `「魔王大人……啊啊啊……继续侵犯我啊……啊嗯停不下来啊……」`,
          );
          await era.printAndWait(
            `${target_name}张开双手抱了过来、然后将丰满双乳软绵绵地贴在${player_name}胸前。`,
          );
          await era.printAndWait(
            `${player_name}一边享受着那个触感，一边用手抱住${target_name}的腰、用力向上顶着。`,
          );
          await era.printAndWait(
            `「啊嗯！啊……啊啊！就是就是想要这个啊${heart(1)} 啊嗯啊啊啊……啊啊……${heart(1)}」`,
          );
        }
        // CFLAG:323  = 9（变量语义：CFLAG 族，323）
        era.set(`cflag:${target}:323`, 9);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`talent:${target}:75`) == 1 &&
        (era0(`cflag:${target}:323`) <= 7 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「啊哈……啊嗯${heart(1)} 肉棒在和我的子宫口接吻啊${heart(1)} 嗯唔呼……嗯啾啾……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的蜜壶深处被阴茎插入，一边左右动着腰一边和${player_name}接吻。`,
          );
          await era.printAndWait(
            `「啾啾……嗯啾${heart(1)} 呼啊……啊哈嗯！${heart(1)} 明、明明还想接吻、腰这样动是犯规的啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}因为蜜壶被向上突刺而身体后仰、就那样和${player_name}抱在一起开始享受了起来……`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊啊啊！我已经离不开魔王大人了……啊啊啊啊嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的两脚紧紧地缠住${player_name}的腰、丰满的胸部的柔软触感让${player_name}感觉很舒服。`,
          );
          await era.printAndWait(
            `「哈嗯……干脆把我的手脚切掉，当成获得飞机杯来用吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}就那样紧贴着，一边扭着腰一边说出下流的请求。在那个身姿中${player_name}感觉到了爱……`,
          );
        } else {
          await era.printAndWait(`「啊啊……爱你……爱你啊${heart(1)}」`);
          await era.printAndWait(
            `身体紧贴过来的${target_name}身上淫靡的气味更浓了。那气味让${player_name}更加兴奋，阴茎更硬了。`,
          );
          await era.printAndWait(
            `「哈嗯！我感觉到魔王大人的肉棒更硬了，啊啊……继续顶上来！把我弄得乱七八糟的吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}和${target_name}互相紧紧地抱在一起动着腰、舌头缠绕在一起、品味着快乐……`,
          );
        }
        // CFLAG:323  = 8（变量语义：CFLAG 族，323）
        era.set(`cflag:${target}:323`, 8);
      } else if (
        era0(`talent:${target}:75`) == 1 &&
        (era0(`cflag:${target}:323`) <= 6 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「哈啊哈啊嗯啊！肉棒肉棒把肚子里填满了……啊啊啊嗯啊咕！」`,
          );
          await era.printAndWait(
            `${target_name}用手臂抱着${player_name}，扭动着腰贪求着快乐。`,
          );
          await era.printAndWait(`「哦哦啊哦……让人忍不了啊……啊啊嗯啊啊哈」`);
          await era.printAndWait(
            `${target_name}过于兴奋而${player_name}的耳边漏出了喘息声……`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `${player_name}用手抚摸着${target_name}的屁股，前后扭动着腰。`,
          );
          await era.printAndWait(
            `「咕啊哈哈哈……啊啊！我也、也唔……啊嗯嗯啊……嗯啾……啾……嗯呼……♪」`,
          );
          await era.printAndWait(
            `${target_name}忍不住和${player_name}的嘴唇贴在一起，舌头缠绕了起来。`,
          );
          await era.printAndWait(
            `「嗯呼……嗯……啾啾……嗯啾啾……啾……嗯哈……继续抱我吧……♪」`,
          );
        } else {
          await era.printAndWait(
            `就那样抱着${target_name}抱起来很舒服的腰、${player_name}上下动着腰侵犯着蜜壶。`,
          );
          await era.printAndWait(
            `「咕哈哈嗯啊哈！我竟然这么有感觉什么的……啊啊啊啊……嗯咕……嗯啾啾……咕啊……啊啊啊啊……」`,
          );
          await era.printAndWait(
            `${player_name}和${target_name}接吻时漏出了甜美的声音，就那样舌头纠缠在一起，那双眼睛已经完全被情欲支配了。`,
          );
          await era.printAndWait(`「啾啾……我……我……啊啊啊啊嗯！啊、哇、更多！」`);
        }
        // CFLAG:323  = 7（变量语义：CFLAG 族，323）
        era.set(`cflag:${target}:323`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:323`) <= 5 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「啊哈……嗯插得好深啊……啊……啊嗯……啊啊嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的蜜壶深处被阴茎插入，${target_name}发出了甜美的喘息声。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `「魔王大人……魔王大人……嗯啾啾……啾……嗯啾啾……呼啊……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}因为感动而对${player_name}不停地落下接吻之雨……`,
            );
          } else {
            await era.printAndWait(
              `「哈啊哈啊、啊、啊啊啊……我的小穴要被重构成魔王大人的形状了啊……${heart(1)}」`,
            );
          }
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊啊嗯${heart(1)} 魔王大人魔王大人……啊嗯啊嗯啊啊嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}抱着${player_name}前后左右的扭动着腰。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `「嗯啾啾嗯啾啾啾……嗯呼……呼、嗯啾……嗯呼……啊啊嗯……肉棒插到深处来了${heart(1)}」`,
            );
            await era.printAndWait(
              `一边接吻一边用腰向上顶着，黏膜和黏膜缠在一起，上面下面都吸在一起。这份快乐是${player_name}与${target_name}所共有的……`,
            );
          } else {
            await era.printAndWait(
              `「哈嗯啊啊${heart(1)} 继续调教我的小穴吧${heart(1)}」`,
            );
          }
        } else {
          await era.printAndWait(
            `「嗯咕……嗯……啊啊啊嗯${heart(1)} 不、不要离开啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}环绕双臂抱了过来、那丰满的胸部压在${player_name}身上、勃起的乳头在胸口上摩擦着……`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            if (rand_n(2) == 0) {
              await era.printAndWait(
                `「呵呵呵、当然是故意这么用力的过来的……啊啊、让我的胸部更有感觉吧……${heart(1)}」`,
              );
            } else {
              await era.printAndWait(
                `「啊啊嗯……哈啊哈啊……好棒啊${heart(1)} 好棒啊${heart(1)} 就这样彻底的侵犯我的小穴吧${heart(1)}」`,
              );
            }
            await era.printAndWait(
              `${player_name}用手臂抱着${target_name}的腰、开始激烈的向上顶着……`,
            );
          } else {
            await era.printAndWait(
              `「啊啊！这么被抱着的话……我的胸部也好舒服……啊啊啊${heart(1)}」`,
            );
          }
        }
        // CFLAG:323  = 6（变量语义：CFLAG 族，323）
        era.set(`cflag:${target}:323`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:323`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「嗯哈啊嗯……魔王大人的全都在我里面……啊……啊嗯哈${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}因为蜜壶的深处被阴茎插入而一边高兴地笑着，一边开始和${player_name}接吻。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `「嗯啾……啾……嗯啊${heart(1)} 还想继续接吻啊……啊啊啊${heart(1)}」`,
            );
            await era.printAndWait(
              `${player_name}和${target_name}舌头缠绕在一起、开始动起了腰……`,
            );
          } else {
            await era.printAndWait(
              `「嗯啾啾啾……啊嗯……继续……继续接吻吧……嗯啾${heart(1)}」`,
            );
          }
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊啊啊……请按照喜好侵犯我吧……魔王大人……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的双腿紧紧地抱住${player_name}的腰、丰满的胸部压在${player_name}身上、勃起的乳头在胸口上摩擦着感觉很舒服。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `「啊……嗯呼啊……我的腰擅自……啊嗯动起来了，啊啊好害羞啊啊啊${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}就那样紧贴着，腰下流的扭动着，品味着${player_name}的阴茎……`,
            );
          } else {
            await era.printAndWait(
              `「啊嗯……哈啊……咕！好激烈……好激烈啊……啊啊啊……${heart(1)}」`,
            );
          }
        } else {
          await era.printAndWait(`「啊啊……爱你啊……嗯啊嗯嗯哈${heart(1)}」`);
          await era.printAndWait(
            `被${target_name}身体紧贴的抱着的${player_name}，因为淫靡的香味，好像快要射精了一样。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `「呵呵呵、这样的表情……魔王大人……啊啊……把我弄得更加乱七八糟的吧……啊嗯啊啊啊${heart(1)}」`,
            );
            await era.printAndWait(
              `和${target_name}互相抱在一起的${player_name}向上顶着腰、舌头缠绕在一起、品尝着快乐……`,
            );
          } else {
            await era.printAndWait(
              `「啊哈啊……请在我肚子里满满的射精吧……啊啊嗯${heart(1)}」`,
            );
          }
        }
        // CFLAG:323  = 5（变量语义：CFLAG 族，323）
        era.set(`cflag:${target}:323`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (era0(`cflag:${target}:323`) <= 3 || era0('flag:7') == 2)
      ) {
        if (era0(`abl:${master}:12`) > 5) {
          await era.printAndWait(
            `抱着${target_name}抱起来很舒服的腰、${player_name}一边前后扭动着腰一边接着吻。`,
          );
          await era.printAndWait(
            `「嗯啾……啾……呼啊……哈啊……嗯……继续……嗯啾啾……啊……哈……哈啊啊……♪」`,
          );
          await era.printAndWait(
            `不知什么时候${target_name}不再抵抗和${player_name}接吻，舌头缠在一起，被着侵犯蜜壶漏出了喘息声……`,
          );
        } else {
          await era.printAndWait(
            `抱着${target_name}抱起来很舒服的腰、${player_name}上下动着腰侵犯着蜜壶。`,
          );
          await era.printAndWait(
            `「哈啊哈！不要……再继续的话我……要变的奇怪了……啊啊啊啊——！」`,
          );
          await era.printAndWait(
            `${target_name}虽然嘴上不停的抵抗着，却沉溺在了${player_name}给予的快乐里……`,
          );
        }
        // CFLAG:323  = 4（变量语义：CFLAG 族，323）
        era.set(`cflag:${target}:323`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:323`) <= 2 || era0('flag:7') == 2)
      ) {
        if (era0(`abl:${master}:12`) > 5) {
          await era.printAndWait(
            `就那样抱着${target_name}抱起来很舒服的腰、${player_name}上下动着腰侵犯着蜜壶。`,
          );
          await era.printAndWait(
            `「哈啊哈啊！嗯……咕……啊！哈啊哈啊……啊……不、不行啊……再继续的话……啊嗯！」`,
          );
          await era.printAndWait(
            `习惯了被侵犯的${target_name}动着腰配合着${player_name}………`,
          );
        } else {
          await era.printAndWait(
            `就那样抱着${target_name}抱起来很舒服的腰、${player_name}上下动着腰侵犯着蜜壶。`,
          );
          await era.printAndWait(`「啊咕……咕……还、还差得远呢……啊……啊嗯咕唔！」`);
          await era.printAndWait(
            `${target_name}被${player_name}抱着，忍耐着被侵犯……`,
          );
        }
        // CFLAG:323  = 3（变量语义：CFLAG 族，323）
        era.set(`cflag:${target}:323`, 3);
      } else if (era0(`cflag:${target}:323`) <= 1 || era0('flag:7') == 2) {
        if (era0(`abl:${master}:12`) > 5) {
          await era.printAndWait(
            `抓着不知道被狂王抱过多少次的${target_name}的腰、${player_name}毫不留情的激烈抽送着。`,
          );
          await era.printAndWait(`「啊啊！太、太激烈了啊……啊咕……咕……啊……啊咕！」`);
          await era.printAndWait(
            `因为${player_name}从下往上的突刺而敏感的反映着，享受着那个身姿的${player_name}继续反复抽送着……`,
          );
        } else {
          await era.printAndWait(
            `抓着不知道被狂王抱过多少次的${target_name}的腰、${player_name}毫不留情的激烈抽送着。`,
          );
          await era.printAndWait(`「啊嗯！咕……唔……没什么了不起的……啊咕！」`);
          await era.printAndWait(
            `${target_name}咬着嘴唇忍耐着${player_name}的动作……`,
          );
        }
        // CFLAG:323  = 2（变量语义：CFLAG 族，323）
        era.set(`cflag:${target}:323`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 23) {
    if (era0(`cflag:${target}:324`) == 0) {
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `顺着战栗的脊背，背靠在胸膛前被双臂揽住腰腹由下顶入时。「哈啊哈啊……魔王大人的肉棒插到深处来了……啊啊啊最喜欢的肉棒全都插进来了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}陶醉在从背后被${player_name}抱着的感觉里、因为把处女奉献给${player_name}的感动而颤抖着。`,
          );
          await era.printAndWait(
            `「咕啊……哈啊哈啊……啊嗯${heart(1)} 就是这样……我是魔王大人的东西所以请按照您的喜好随意侵犯吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}慢慢的向上顶着腰、开始侵犯${target_name}的蜜壶……`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `${target_name}自己分开双腿、用手把${player_name}的阴茎引导向了秘裂插了进去，因为失去处女的感觉而颤抖着。`,
          );
          await era.printAndWait(
            `「啊啊嗯……魔王大人${heart(1)} 魔王大人的进来了啊${heart(1)} 啊啊……啊……好深${heart(1)}」`,
          );
          await era.printAndWait(
            `看着因为处女膜被贯穿，蜜壶深处被侵犯而发出欢喜的声音的${target_name}、${player_name}开始向上抽送了起来。`,
          );
          await era.printAndWait(
            `「啊啊啊……哈……啊啊嗯……我是魔王大人的东西啊${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「啊啊！不要这么分开我的脚啊！咕唔……哈、啊、插进来了啊……啊呀！」`,
          );
          await era.printAndWait(
            `${player_name}抓住${target_name}的大腿向上挺着腰、一口气夺走了处女。`,
          );
          await era.printAndWait(`「哈咕！唔啊……啊啊！不、不要啊！」`);
          await era.printAndWait(
            `${target_name}因为处女被再次夺走的疼痛而大声哭泣着……`,
          );
        }

        if (era0(`tequip:${target}:57`)) {
          await era.print('');

          if (era0(`abl:${target}:17`) >= 1) {
            if (era0(`talent:${target}:76`) == 1) {
              await era.printAndWait(
                `「哈啊啊${heart(1)} 魔王大人粗大的肉棒插进来了……啊啊${heart(1)} 」`,
              );
              await era.printAndWait(
                `${target_name}看到镜子中流着血的自己那秘裂和${player_name}的阴茎而兴奋了起来……`,
              );
            } else if (era0(`talent:${target}:85`) == 1) {
              await era.printAndWait(
                `「啊啊啊${heart(1)} 好高兴啊……这样流血……奉上我的纯洁……啊啊${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}因为大镜中映出的破瓜之血而兴奋着……`,
              );
            } else {
              await era.printAndWait(
                `「哈啊哈啊……我的哪里……啊啊！又被血染红了……啊啊……」`,
              );
              await era.printAndWait(
                `${target_name}满脸通红的颤抖、并不仅仅是因为大镜中映出的痴态而害羞吧……`,
              );
            }
          } else {
            if (era0(`talent:${target}:76`) == 1) {
              await era.printAndWait(
                `「哈唔……我的血把魔王大人的肉棒弄脏了……如果可以的话打扫的工作也请交给我吧${heart(1)}」`,
              );
              await era.printAndWait(
                `看着大镜中映出的自己的痴态、${target_name}对镜子中的${player_name}眨了眨眼……`,
              );
            } else if (era0(`talent:${target}:85`) == 1) {
              await era.printAndWait(`「好、好害羞啊……啊啊、破瓜之血这么……」`);
              await era.printAndWait(
                `看着大镜中再次失去处女的身姿，${target_name}的脸染上了因为害羞的红色……`,
              );
            } else {
              await era.printAndWait(`「啊……啊啊……流了这么多血……咕……呜呜！」`);
              await era.printAndWait(
                `看着大镜中映出的可怜的样子，${target_name}流出了悔恨的泪水……`,
              );
            }
          }
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「啊啊啊……虽然看不见魔王大人的脸……这样也不错啊${heart(1)} 啊啊啊嗯哈啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}一边因为蜜壶深处被插入而发出了喘息，一边前后左右的扭动着腰。`,
          );
          await era.printAndWait(
            `「来吧……也玩弄我的胸部和阴蒂吧${heart(1)} 请玩弄它们吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}引导着${player_name}的手、追求着更高的快感……`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「啊啊……被魔王大人用这么害羞的姿势侵犯${heart(1)} 啊啊啊${heart(1)} 好有感觉啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}就那样抓住${target_name}的双腿，随着身后的摇动${target_name}的口中漏出了甜美的声音。`,
          );
          await era.printAndWait(
            `「啊啊……哈啊哈啊……啊嗯……继续侵犯我吧……啊啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}一开始刺激${target_name}的巨乳和秘裂，就又传来了好听的声音……`,
          );
        } else {
          if (era0(`cflag:${target}:10`) == 1) {
            await era.printAndWait(
              `为了让${target_name}明白自己已经不是亲卫队长而是牝奴隶、${player_name}最初的调教就是侵犯她。`,
            );
            await era.printAndWait(
              `「啊啊！快、快离开！我这个样子……被狂王大人以外……啊啊！」`,
            );
            if (era0(`abl:${master}:12`) > 5) {
              await era.printAndWait(
                `「不要这样分开我的腿啊！啊……咕唔——！全、全部插进来了啊！」`,
              );
              await era.printAndWait(
                `${player_name}大大的分开${target_name}的双腿、从后面一口气插了进去。`,
              );
              await era.printAndWait(
                `「哇！啊啊啊——！不要不要！救救我狂王大人！」`,
              );
              await era.printAndWait(
                `${target_name}因为从后面被揉着胸部，向上插着而敏感的反应着，发出了悲鸣……`,
              );
            } else {
              await era.printAndWait(`「呜咕……！还、还差得远呢……啊……哇啊啊！」`);
              await era.printAndWait(
                `${player_name}大大的分开${target_name}的双腿、从后面慢慢的插了进去。`,
              );
              await era.printAndWait(
                `「哈啊哈啊……这样完全没什么大不了的……啊咕……咕……」`,
              );
              await era.printAndWait(
                `${target_name}因为从后面被揉着胸部，蜜壶被向上顶着而发出了模糊不清的悲鸣……`,
              );
            }
          } else {
            if (era0(`abl:${master}:12`) > 5) {
              await era.printAndWait(
                `「不要这样分开我的腿啊！啊……咕唔——！全、全部插进来了啊！」`,
              );
              await era.printAndWait(
                `${player_name}大大的分开${target_name}的双腿、从后面一口气插了进去。`,
              );
              await era.printAndWait(
                `「哇啊！啊啊啊……！好、好深啊……咕呜呜……啊啊……！」`,
              );
              await era.printAndWait(
                `${target_name}因为从后面被揉着胸部，向上插着而敏感的反应着，发出了悲鸣……`,
              );
            } else {
              await era.printAndWait(`「呜咕……！还、还差得远呢……啊……哇啊啊！」`);
              await era.printAndWait(
                `${player_name}大大的分开${target_name}的双腿、从后面慢慢的插了进去。`,
              );
              await era.printAndWait(
                `「哈啊哈啊……不再稍微认真一点的话……嗯！咕！……我是不会陷落的……啊啊！」`,
              );
              await era.printAndWait(
                `${target_name}因为从后面被揉着胸部，蜜壶被向上顶着而发出了模糊不清的悲鸣……`,
              );
            }
          }
          if (era0(`tequip:${target}:57`)) {
            await era.print('');

            if (era0(`abl:${target}:17`) >= 1) {
              if (era0(`talent:${target}:76`) == 1) {
                await era.printAndWait(
                  `「哈嗯……快看快看……我的小穴被肉棒插进来了，魔王大人的肉棒${heart(1)}」`,
                );
                await era.printAndWait(
                  `${target_name}因为大镜中自己的痴态而喘息着……`,
                );
              } else if (era0(`talent:${target}:85`) == 1) {
                await era.printAndWait(
                  `「啊啊啊……我是如此的被魔王大人疼爱啊……啊啊好高兴……好高兴啊${heart(1)}」`,
                );
                await era.printAndWait(
                  `${target_name}因为大镜中映出的自己的痴态而娇喘着……`,
                );
              } else {
                await era.printAndWait(
                  `「啊、啊啊……不要……我的哪里全部被看到了……呀啊咦……呀啊啊啊！」`,
                );
                await era.printAndWait(
                  `${target_name}一想到大镜中映出的自己的痴态，秘裂就不禁更紧了……`,
                );
              }
            } else {
              if (era0(`talent:${target}:76`) == 1) {
                await era.printAndWait(
                  `「啊啊${heart(1)} 魔王大人手下流的玩弄着我的身体……啊啊啊……」`,
                );
                await era.printAndWait(
                  `${target_name}因为大镜中映出的自己的痴态，耳朵都变红了……`,
                );
              } else if (era0(`talent:${target}:85`) == 1) {
                await era.printAndWait(
                  `「好、好害羞啊……啊……啊啊！啊唔！不、不要这么插啊！」`,
                );
                await era.printAndWait(
                  `${target_name}因为大镜中映出的自己痴态而满脸通红的高声娇喘着……`,
                );
              } else {
                await era.printAndWait(
                  `「咕……不要……不要啊……我不想看啊……啊啊啊……」`,
                );
                await era.printAndWait(
                  `${target_name}把视线从大镜中映出的自己的痴态哪里移开了……`,
                );
              }
            }
          }
        }
      }
      // CFLAG:324  = 1（变量语义：CFLAG 族，324）
      era.set(`cflag:${target}:324`, 1);
      return 0;
    } else {
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「哈啊哈啊……魔王大人的肉棒插到深处来了……啊啊啊最喜欢的肉棒全部插到我里面来了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}一边陶醉在被${player_name}从后面抱住的感觉里，一边因把处女奉献给${player_name}的感动而颤抖着。`,
          );
          await era.printAndWait(
            `「咕哈……哈哈……啊嗯${heart(1)} 就是这样……我是魔王大人的东西所以请按照您的喜好随意侵犯吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}慢慢的向上顶着腰、开始侵犯${target_name}的蜜壶……`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `${target_name}自己分开双腿、用手把${player_name}的阴茎引导向了秘裂插了进去，因为失去处女的感觉而颤抖着。`,
          );
          await era.printAndWait(
            `「啊啊嗯……魔王大人${heart(1)} 魔王大人的进来了啊${heart(1)} 啊啊……啊……好深${heart(1)}」`,
          );
          await era.printAndWait(
            `看着因为处女膜被贯穿，蜜壶深处被侵犯而发出欢喜的声音的${target_name}、${player_name}开始向上抽送了起来。`,
          );
          await era.printAndWait(
            `「啊啊啊……哈……啊啊嗯……我是魔王大人的东西啊${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「啊啊！不要这么分开我的脚啊！咕唔……哈、啊、插进来了啊……啊呀！」`,
          );
          await era.printAndWait(
            `${player_name}抓住${target_name}的大腿向上挺着腰、一口气夺走了处女。`,
          );
          await era.printAndWait(`「哈咕！唔啊……啊啊！不、不要啊！」`);
          await era.printAndWait(
            `${target_name}因为处女被再次夺走的疼痛而大声哭泣着……`,
          );
        }

        if (era0(`tequip:${target}:57`)) {
          await era.print('');

          if (era0(`abl:${target}:17`) >= 1) {
            if (era0(`talent:${target}:76`) == 1) {
              await era.printAndWait(
                `${maybe_opener('gaze', target, 0.15)}「哈啊啊${heart(1)} 魔王大人粗大的肉棒插进来了……啊啊${heart(1)} 」`,
              );
              await era.printAndWait(
                `${target_name}看到镜子中流着血的自己那秘裂和${player_name}的阴茎而兴奋了起来……`,
              );
            } else if (era0(`talent:${target}:85`) == 1) {
              await era.printAndWait(
                `「啊啊啊${heart(1)} 好高兴啊……这样流血……奉上我的纯洁……啊啊${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}因为大镜中映出的破瓜之血而兴奋着……`,
              );
            } else {
              await era.printAndWait(
                `「哈啊哈啊……我的哪里……啊啊！又被血染红了……啊啊……」`,
              );
              await era.printAndWait(
                `${target_name}满脸通红的颤抖、并不仅仅是因为大镜中映出的痴态而害羞吧……`,
              );
            }
          } else {
            if (era0(`talent:${target}:76`) == 1) {
              await era.printAndWait(
                `「哈唔……我的血把魔王大人的肉棒弄脏了……如果可以的话打扫的工作也请交给我吧${heart(1)}」`,
              );
              await era.printAndWait(
                `看着大镜中映出的自己的痴态、${target_name}对镜子中的${player_name}眨了眨眼……`,
              );
            } else if (era0(`talent:${target}:85`) == 1) {
              await era.printAndWait(`「好、好害羞啊……啊啊、破瓜之血这么……」`);
              await era.printAndWait(
                `看着大镜中再次失去处女的身姿，${target_name}的脸染上了因为害羞的红色……`,
              );
            } else {
              await era.printAndWait(`「啊……啊啊……流了这么多血……咕……呜呜！」`);
              await era.printAndWait(
                `看着大镜中映出的可怜的样子，${target_name}流出了悔恨的泪水……`,
              );
            }
          }
        }
        return 0;
      }

      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`talent:${target}:75`) == 1 &&
        (era0(`cflag:${target}:324`) <= 8 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「肉棒插到深处来了……啊啊啊肉棒最喜欢了${heart(1)} 啊啊啊……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}因为蜜壶的深处被插入而发出高兴的声音，前后左右的扭动着腰。`,
          );
          await era.printAndWait(
            `「啊啊啊最喜欢的肉棒插到深处${heart(1)} 啊哈嗯${heart(1)} 就、就是这样，继续插进来吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}因为${target_name}不成体统的声音苦笑着，两人都互相贪求着快乐而动起了腰……`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「魔王大人……我好舒服${heart(1)} 舒服的脑袋里面都快要变的奇怪了啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}自己大大的分开双腿，让阴茎侵犯着蜜壶。${player_name}随意的蹂躏着蜜壶。`,
          );
          await era.printAndWait(
            `「肉棒肉棒好舒服${heart(1)} 把我侵犯到坏掉吧${heart(1)} 啊哈哈啊哈啊嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `脑袋已经完全融化了的${target_name}随着阴茎的抽送而发出了下流的词语和喘息。`,
          );
          await era.printAndWait(
            `「啊哈子宫要坏掉了……我的子宫要被肉棒击溃了啊${heart(1)} 啊啊啊啊……${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「啊啊啊啊啊啊${heart(1)} 把我的小穴也好阴蒂也好胸部也好……都弄得乱七八糟的吧……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被${player_name}进攻着三点而不停地发出野兽一样的呻吟。`,
          );
          await era.printAndWait(
            `「哈啊嗯啊啊啊哈嗯${heart(1)} 我太有感觉了啊嗯啊啊……要不行了啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}用手指按下乳头撵动阴蒂，随着阴蒂转动而飞溅出了爱液。然后随着忽然向上用阴茎攻击着子宫，从${target_name}的嘴中溢出了娇喘。`,
          );
          await era.printAndWait(
            `「啊啊啊啊嗯啊啊哈啊……啊咦咦咦咦咦咦咦咦咦咦${heart(1)} 啊哦哦……哦……哦哦哦哦哦哦哦……${heart(1)}」`,
          );
        }
        // CFLAG:324  = 9（变量语义：CFLAG 族，324）
        era.set(`cflag:${target}:324`, 9);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`talent:${target}:75`) == 1 &&
        (era0(`cflag:${target}:324`) <= 7 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「啊哈啊${heart(1)} 肉棒满满的插进我的小穴里来了啊${heart(1)} 啊啊啊啊哦啊啊啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `随着${player_name}抱着${target_name}的双腿激烈的向上插着，从${target_name}的口中漏出了野兽般的喘息声。`,
          );
          await era.printAndWait(
            `然后一边被玩弄着肥大的乳头一边扭动着腰、${target_name}发出了更高亢的声音。`,
          );
          await era.printAndWait(
            `「啊哈啊啊啊啊啊！啊啊${heart(1)} 啊哈啊啊啊啊啊${heart(1)} 胸部……胸部也好舒服啊啊啊啊啊啊${heart(1)}」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「哈啊……继续抱我吧……我太有感觉真的好像要飞起来了一样……啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `为了回报${target_name}的愿望的${player_name}从后面抱住她、向上挺着腰。`,
          );
          await era.printAndWait(
            `「咦呀啊${heart(1)} 好厉害的要来了要来了${heart(1)} 啊啊啊啊啊啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `每次被向上顶着${target_name}被开发了的蜜壶都好像要融化了一样、缠绕着${player_name}的阴茎。`,
          );
          await era.printAndWait(
            `「啊啊嗯${heart(1)} 这样这样好舒服啊！啊哈啊啊咦啊啊啊${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「啊啊${heart(1)} 我的身体已经不行了，只是被魔王大人抱着就好像快要坏掉了那样有感觉${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}因为被${player_name}爱抚着身体，从后面插着而发出甜美的喘息。`,
          );
          await era.printAndWait(
            `然后为了更高的快感而自己动着腰，贪求着${player_name}的阴茎。`,
          );
          await era.printAndWait(
            `「哈嗯……继续继续${heart(1)} 啊啊子宫口要坏掉了要坏掉了${heart(1)} 哈！啊嗯嗯嗯啊啊啊啊啊${heart(1)}」`,
          );
        }
        // CFLAG:324  = 8（变量语义：CFLAG 族，324）
        era.set(`cflag:${target}:324`, 8);
      } else if (
        era0(`talent:${target}:75`) == 1 &&
        (era0(`cflag:${target}:324`) <= 6 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「哈啊哈啊……啊哈嗯${heart(1)} 肉棒插到深处来了……哈、哈……哈咕——！」`,
          );
          await era.printAndWait(
            `${target_name}被从下面插着蜜壶侵犯着，发出了野兽一样的声音。`,
          );
          await era.printAndWait(
            `「啊嗯……请抓住胸部啊${heart(1)} 啊咦咦咦咦咦！把我弄得乱七八糟的吧！」`,
          );
          await era.printAndWait(
            `体内被${player_name}蹂躏着的${target_name}发出了欢喜的绝叫……`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「哦啊啊……继续插我的小穴……哈嗯啊啊！啊啊嗯啊啊嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}就那样被${player_name}从后面抱着，爱抚着乳房和阴蒂，发出着娇喘。`,
          );
          await era.printAndWait(
            `「唔呀咦咦……这样最棒了啊呀啊啊呀啊啊啊啊！啊啊啊啊啊嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}因为被给予的快感脑袋都要融化掉了，就那样发出了不清醒的呻吟……`,
          );
        } else {
          await era.printAndWait(
            `「啊嗯啊嗯啊嗯继续插进来${heart(1)} 把我弄坏吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}大大的张开双腿扭着腰、接受着${player_name}的突刺。`,
          );
          await era.printAndWait(
            `「哈嗯嗯……呀啊${heart(1)} 好棒肉棒好棒${heart(1)}」`,
          );
          await era.printAndWait(
            `已经是性爱狂的${target_name}发出着野兽一样的叫声继续被${player_name}侵犯着……`,
          );
        }
        // CFLAG:324  = 7（变量语义：CFLAG 族，324）
        era.set(`cflag:${target}:324`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:324`) <= 5 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「虽然看不见魔王大人的脸果然好寂寞……但是肉棒插到深处的感觉好棒${heart(1)} 啊啊啊……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的蜜壶被插到深处而发出着喘息，腰前后左右扭动着。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `「快来吧……玩弄我的胸部和阴蒂吧${heart(1)} 请玩弄它们吧${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}引导着${player_name}的手、追求者进一步的快感……`,
            );
          } else {
            await era.printAndWait(
              `「啊啊嗯啊嗯啊啊嗯${heart(1)} 我的小穴里好满……啊嗯好舒服啊${heart(1)}」`,
            );
          }
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊啊嗯啊嗯啊啊嗯${heart(1)} 魔王大人……让我更加舒服吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}自己大大的分开双腿，把阴茎引导进了小穴。那触感让${player_name}禁不住漏出了喘息。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `「哈啊哈啊……哇啊啊啊嗯${heart(1)} 小穴里……被肉棒填满了啊${heart(1)}」`,
            );
            await era.printAndWait(
              `${player_name}无意识的抓住${target_name}的巨乳，从后面挺着腰。`,
            );
            await era.printAndWait(
              `「呀啊嗯${heart(1)} 要、要来了啊……啊啊继续……继续侵犯我${heart(1)}」`,
            );
          } else {
            await era.printAndWait(
              `${maybe_opener('breath', target, 0.15)}「呼啊啊啊啊啊啊${heart(1)} 魔王大人也很舒服吧？啊嗯！那就变得更舒服吧${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}的腰前后扭动着，开始奉仕${player_name}………`,
            );
          }
        } else {
          await era.printAndWait(
            `「啊啊啊啊啊啊${heart(1)} 把我的小穴也好阴蒂也好胸部也好……都弄得乱七八糟的吧，快要在这从背后抱紧的抽送里失神了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被${player_name}进攻着三点而不停地发出野兽一样的呻吟。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `「啊啊嗯……就、就这样侵犯我的小穴吧……${heart(1)} 求、求你了啊……啊啊啊${heart(1)}」`,
            );
            await era.printAndWait(
              `大概是在回应${target_name}的愿望、${player_name}开始向上挺着腰侵犯着蜜壶……`,
            );
          } else {
            await era.printAndWait(
              `「咕哈哈哈哈啊……啊嗯啊啊啊嗯${heart(1)} 这样拉乳头的话……要裂开了啊！啊啊但是好舒服${heart(1)} 呼啊啊啊啊啊啊${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}的巨乳就像玩具那样被${player_name}不停玩弄着。然后随着被玩弄，秘裂紧紧包裹着${player_name}的阴茎……`,
            );
          }
        }
        // CFLAG:324  = 6（变量语义：CFLAG 族，324）
        era.set(`cflag:${target}:324`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:324`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「啊啊……这个姿势被侵犯${heart(1)} 啊啊啊${heart(1)} 太有感觉了啊${heart(1)}」`,
          );
          await era.printAndWait(
            `随着${player_name}抱着${target_name}的双腿从后面晃着腰，${target_name}的嘴中漏出了甜美的声音。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `然后随着巨乳和阴蒂被玩弄，扭动着腰部的${target_name}发出了更甜美的声音。`,
            );
            await era.printAndWait(
              `「哈嗯${heart(1)} 呼啊、啊、呼啊啊啊啊啊……最棒了啊……${heart(1)}」`,
            );
          } else {
            await era.printAndWait(
              `「啊啊……哈啊哈啊……啊啊嗯……继续自由的使用我吧……啊啊啊${heart(1)}」`,
            );
            await era.printAndWait(
              `${player_name}开始刺激${target_name}的巨乳和秘裂之后，传来了更动听的声音……`,
            );
          }
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊啊嗯……这个姿势的话看不见魔王大人的脸所以我不太喜欢……啊啊所以至少请好好的抱我吧……♪」`,
          );
          await era.printAndWait(
            `为了回应${target_name}的那个愿望，${player_name}从后面抱着她、挺起了腰。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `「啊啊嗯！嗯啊啊啊嗯${heart(1)} 好、好厉害的要来了……啊啊啊啊啊${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}从后面被插着，被开发了的蜜壶好像要融化了一样、缠绕着${player_name}的阴茎。`,
            );
            await era.printAndWait(
              `「啊啊嗯${heart(1)} 好、好深啊……要、要来了啊……啊啊啊${heart(1)}」`,
            );
          } else {
            await era.printAndWait(
              `「啊哈嗯……嗯啊啊啊啊……好棒啊${heart(1)} 就这样用我舒服起来吧${heart(1)}」`,
            );
          }
        } else {
          await era.printAndWait(
            `「啊啊嗯啊嗯啊哈${heart(1)} 哈啊哈啊……我的身体……请继续随意使用吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}把身体托付给${player_name}、陶醉在被从下往上突刺的快感里。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `然后还想要更多快感的${target_name}开始自己动起了腰。`,
            );
            await era.printAndWait(
              `「啊啊啊啊啊啊${heart(1)} 好、好棒啊……${heart(1)} 好……好舒服${heart(1)} 啊嗯啊啊啊啊嗯${heart(1)}」`,
            );
            await era.printAndWait(
              `那动作虽然开始只是配合${player_name}的动作、但是为了追求更高的快感而渐渐变快了……`,
            );
          } else {
            await era.printAndWait(
              `「啊啊……啊${heart(1)} 呼、啊、呼啊啊啊啊……我的里面变得咕啾咕啾的了啊……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}身体发着抖、继续被${player_name}侵犯着……`,
            );
          }
        }
        // CFLAG:324  = 5（变量语义：CFLAG 族，324）
        era.set(`cflag:${target}:324`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (era0(`cflag:${target}:324`) <= 3 || era0('flag:7') == 2)
      ) {
        if (era0(`abl:${master}:12`) > 5) {
          await era.printAndWait(
            `「哈啊哈啊……我被玩弄到这种地步什么的……啊啊……啊嗯……呼啊啊啊啊啊」`,
          );
          await era.printAndWait(
            `${target_name}从下面被插入侵犯着蜜壶，不自觉地发出了甜美的喘息。`,
          );
          await era.printAndWait(
            `「哈啊哈啊……啊咦……不要抓我的胸部啊……啊啊那、那里也不行……呼哇啊啊啊啊啊！」`,
          );
          await era.printAndWait(
            `${target_name}像${player_name}手弹奏的乐器一样发出这声响……`,
          );
        } else {
          await era.printAndWait(
            `「啊啊！这样……啊嗯哈啊哈啊……啊嗯咕！我……我……啊啊！」`,
          );
          await era.printAndWait(
            `${target_name}因为${player_name}粗暴的突刺而发出了痛苦的呻吟，然而偶尔那声音中也会混入甘甜的音色。`,
          );
          await era.printAndWait(
            `「哈啊哈啊！这种程度的话我……嗯啊不行啊不要碰胸部和哪里啊！」`,
          );
          await era.printAndWait(
            `${target_name}因为巨乳、阴蒂、蜜壶三点被玩弄而不自觉的发出绝叫……`,
          );
        }
        // CFLAG:324  = 4（变量语义：CFLAG 族，324）
        era.set(`cflag:${target}:324`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:324`) <= 2 || era0('flag:7') == 2)
      ) {
        if (era0(`abl:${master}:12`) > 5) {
          await era.printAndWait(`「啊哦咕唔……啊！哈啊哈啊……嗯……咕！」`);
          await era.printAndWait(
            `${target_name}被${player_name}的手大大的分开双腿，从后面激烈的侵犯着。`,
          );
          await era.printAndWait(
            `「啊啊……再、再继续这样的话我！嗯啊嗯咕……啊啊啊！」`,
          );
          await era.printAndWait(
            `继续被${player_name}从后面摘取乳头和阴蒂而继续娇喘着……`,
          );
        } else {
          await era.printAndWait(
            `「啊啊嗯咕……更加注意一下我的身体状况来动行吗？」`,
          );
          await era.printAndWait(
            `${player_name}抱着${target_name}激烈的向上挺着腰。`,
          );
          await era.printAndWait(
            `「啊嗯！咕啊！你真是毫不留情啊……啊嗯啊！胸部被这么抓的话……咕！」`,
          );
          await era.printAndWait(
            `${target_name}的腰被抓住，想要逃走也只是让${player_name}更享受而已……`,
          );
        }
        // CFLAG:324  = 3（变量语义：CFLAG 族，324）
        era.set(`cflag:${target}:324`, 3);
      } else if (era0(`cflag:${target}:324`) <= 1 || era0('flag:7') == 2) {
        if (era0(`abl:${master}:12`) > 5) {
          await era.printAndWait(
            `「不要把两腿分的这么开啊！啊……咕呜呜——！全、全都插进来了啊！」`,
          );
          await era.printAndWait(
            `${player_name}大大的分开${target_name}的双腿、从后面一口气插了进去。`,
          );
          await era.printAndWait(
            `「哇啊！啊啊啊……！好、好深啊……咕呜呜……啊啊……！」`,
          );
          await era.printAndWait(
            `${target_name}从后面被揉则胸向上插着而敏感的反映着，发出着悲鸣……`,
          );
        } else {
          await era.printAndWait(`「呜咕……！还、还差得远呢……啊……哇啊啊！」`);
          await era.printAndWait(
            `${player_name}大大的分开${target_name}的双腿、从后面慢慢的插了进去……`,
          );
          await era.printAndWait(
            `「哈啊哈啊……不再稍微认真一点的话……嗯！咕！……我是不会陷落的……啊啊！」`,
          );
          await era.printAndWait(
            `${target_name}因为从后面被揉着胸部，蜜壶被向上顶着而发出了模糊不清的悲鸣……`,
          );
        }
        // CFLAG:324  = 2（变量语义：CFLAG 族，324）
        era.set(`cflag:${target}:324`, 2);
      }

      if (era0(`tequip:${target}:57`)) {
        await era.print('');

        if (era0(`abl:${target}:17`) >= 1) {
          if (era0(`talent:${target}:76`) == 1) {
            await era.printAndWait(
              `「哈嗯……快看快看……我的小穴被肉棒插进来了，魔王大人的肉棒${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}因为大镜中自己的痴态而喘息着……`,
            );
          } else if (era0(`talent:${target}:85`) == 1) {
            await era.printAndWait(
              `「啊啊啊……我是如此的被魔王大人疼爱啊……啊啊好高兴……好高兴啊${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}因为大镜中映出的自己的痴态而娇喘着……`,
            );
          } else {
            await era.printAndWait(
              `「啊、啊啊……不要……我的哪里全部被看到了……呀啊咦……呀啊啊啊！」`,
            );
            await era.printAndWait(
              `${target_name}一想到大镜中映出的自己的痴态，秘裂就不禁更紧了……`,
            );
          }
        } else {
          if (era0(`talent:${target}:76`) == 1) {
            await era.printAndWait(
              `「啊啊${heart(1)} 魔王大人手下流的玩弄着我的身体……啊啊啊……」`,
            );
            await era.printAndWait(
              `${target_name}因为大镜中映出的自己的痴态，耳朵都变红了……`,
            );
          } else if (era0(`talent:${target}:85`) == 1) {
            await era.printAndWait(
              `「好、好害羞啊……啊……啊啊！啊唔！不、不要这么插啊！」`,
            );
            await era.printAndWait(
              `${target_name}因为大镜中映出的自己痴态而满脸通红的高声娇喘着……`,
            );
          } else {
            await era.printAndWait(`「咕……不要……不要啊……我不想看啊……啊啊啊……」`);
            await era.printAndWait(
              `${target_name}把视线从大镜中映出的自己的痴态哪里移开了……`,
            );
          }
        }
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 26) {
    if (era0(`cflag:${target}:327`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        if (era0(`abl:${target}:3`) >= 3) {
          await era.printAndWait(
            `「哈啊哈啊……请给我肉棒……从肛门插进来！侵犯我吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}叫喊着下流的话诱惑着${player_name}。${player_name}苦笑着，一口气贯穿了肛门。`,
          );
          await era.printAndWait(
            `「噶哈……哈哈${heart(1)} 现在我要飞起来了……啊啊啊嗯啊哈啊啊嗯${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「啊嗯……我也会继续开放肛门的，所以毫不留情的用肉棒侵犯我吧${heart(1)}」`,
          );
          await era.printAndWait(
            `听到${target_name}的话，${player_name}一口气插进了未开发的肛门。`,
          );
          await era.printAndWait(
            `「呀啊啊啊啊！真、真的毫不留情……啊啊最喜欢魔王大人了……${heart(1)}」`,
          );
        }
      } else if (era0(`talent:${target}:85`) == 1) {
        if (era0(`abl:${target}:3`) >= 3) {
          await era.printAndWait(
            `「是、是的……我的屁股是魔王大人的东西，请按照您的喜好的好好侵犯吧${heart(1)}……啊嗯啊啊嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被充分开发的肛门轻易吞下了${player_name}的阴茎。`,
          );
          await era.printAndWait(
            `「唔啊啊啊……我连屁股都被魔王大人征服了……啊啊啊啊啊${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「是、是的……我的屁股是魔王大人的东西，请按照您的喜好的好好侵犯吧${heart(1)}……嗯啊啊嗯！好、好紧……咕！」`,
          );
          await era.printAndWait(
            `${target_name}未开发的肛门慢慢地吞下了${player_name}的阴茎。`,
          );
          await era.printAndWait(
            `${target_name}痛苦的咬着嘴唇忍耐着，看到那样的脸的${player_name}开始了激烈的抽送……`,
          );
        }
      } else if (has_body_gap(target, 26)) {
        await era.printAndWait(
          `「前面已经被你折腾成那样了，现在居然还要强闯我从未开垦过的后面……快停下，那里绝对不行！」`,
        );
        await era.printAndWait(
          `${target_name}本已发软的腿根瞬间并紧，察觉热物抵住陌生的后庭，脸上强装的镇定顿时破了功。`,
        );
      } else {
        if (era0(`abl:${target}:3`) >= 3) {
          await era.printAndWait(
            `「唔、啊……啊啊……我屁股这么简单的就被插进来了什么的……嗯……啊嗯咕唔！」`,
          );
          await era.printAndWait(
            `${target_name}被充分开发的肛门轻易吞下了${player_name}的阴茎。`,
          );
          await era.printAndWait(`${player_name}微微一笑，开始动起了腰……`);
        } else {
          await era.printAndWait(
            `「呜咕……不要啊！屁股不要啊……额……呀……插进我里面来了……啊啊咕咕——！」`,
          );
          await era.printAndWait(
            `${target_name}未开发的肛门被${player_name}的阴茎插了进去。`,
          );
          await era.printAndWait(`${target_name}的悲鸣在耳边响起……`);
        }
      }
      // CFLAG:TARGET:327  = 1（变量语义：CFLAG 族，TARGET:327）
      era.set(`cflag:${target}:327`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:327`) <= 6 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「哈啊哈啊……请给我肉棒……从肛门插进来！侵犯我吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}叫喊着下流的话诱惑着${player_name}。${player_name}苦笑着，一口气贯穿了肛门。`,
          );
          await era.printAndWait(
            `「噶哈……哈哈${heart(1)} 现在我要飞起来了……啊啊啊嗯啊哈啊啊嗯${heart(1)}」`,
          );
          await era.printAndWait(`被贯穿到最深处、她整个人弓着背抖了起来。`);
        } else {
          await era.printAndWait(
            `${player_name}把${target_name}的双腿大大的分开、一口气贯穿了完成开发的肛门。`,
          );
          await era.printAndWait(
            `「咕哈嗯${heart(1)} 好棒好棒${heart(1)} 侵犯侵犯我的肛门吧${heart(1)}」`,
          );
          await era.printAndWait(
            `被侵犯肛门、${target_name}的脸想要融化一样。看到这个样子的${player_name}开始了更激烈的抽送。`,
          );
          await era.printAndWait(
            `「哈嗯！好、激烈好激烈啊${heart(1)}啊啊继续……继续${heart(1)}」`,
          );
        }
        // CFLAG:327  = 7（变量语义：CFLAG 族，327）
        era.set(`cflag:${target}:327`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:327`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「啊啊……请用那粗大的阳具侵犯我的肛门，彻底的开发它吧${heart(1)}」`,
        );
        await era.printAndWait(
          `被那样的${target_name}诱惑着，${player_name}把阴茎差劲了未开发的肛门。被包裹的稍微有点疼。`,
        );
        await era.printAndWait(
          `「啊哈嗯${heart(1)} 被这样彻底的侵犯的话……肛门就能开发出来了呢……${heart(1)}」`,
        );
        // CFLAG:327  = 6（变量语义：CFLAG 族，327）
        era.set(`cflag:${target}:327`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:327`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「是、是的……我的屁股是魔王大人的东西，请按照您的喜好的好好侵犯吧${heart(1)}……啊嗯啊啊嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被充分开发的肛门轻易吞下了${player_name}的阴茎。`,
          );
          await era.printAndWait(
            `「唔啊啊啊……我连屁股都被魔王大人征服了……啊啊啊啊啊${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「嗯嗯啊……啊啊肛门被侵犯${heart(1)} 让我有我的身体是魔王大人的东西啊啊嗯${heart(1)} 的实感${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}因为被${player_name}侵犯肛门而发出了娇喘，那个声音里混入了对${player_name}的爱。`,
          );
          await era.printAndWait(
            `「啊哈啊嗯……啊啊${heart(1)} 啊啊……${heart(1)} 继续征服我吧${heart(1)} 啊啊……${heart(1)}」`,
          );
        }
        // CFLAG:327  = 5（变量语义：CFLAG 族，327）
        era.set(`cflag:${target}:327`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:327`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「我的屁股是魔王大人的动……啊啊！请您彻底的侵犯吧${heart(1)}……咕啊！好、好紧……咕！」`,
        );
        await era.printAndWait(
          `${target_name}未开发的肛门慢慢地吞下了${player_name}的阴茎。`,
        );
        await era.printAndWait(
          `${target_name}痛苦的咬着嘴唇忍耐着，看到那样的脸的${player_name}开始了激烈的抽送……`,
        );
        // CFLAG:327  = 4（变量语义：CFLAG 族，327）
        era.set(`cflag:${target}:327`, 4);
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:327`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「唔、啊……啊啊……我的肛门不是你的……嗯啊……啊咕！」`,
        );
        await era.printAndWait(
          `${target_name}被充分开发的肛门轻易吞下了${player_name}的阴茎。`,
        );
        await era.printAndWait(`「不、不行啊！不要……不要动啊啊啊啊啊！」`);
        // CFLAG:327  = 3（变量语义：CFLAG 族，327）
        era.set(`cflag:${target}:327`, 3);
      } else if (era0(`cflag:${target}:327`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「呜咕……不要啊！屁股不要啊……额……呀……插进我里面来了……啊啊咕咕——！」`,
        );
        await era.printAndWait(
          `${target_name}未开发的肛门被${player_name}的阴茎插了进去。`,
        );
        await era.printAndWait(
          `「啊啊！快、快拔出去拔出去啊……好、好痛啊……啊啊啊！」`,
        );
        // CFLAG:327  = 2（变量语义：CFLAG 族，327）
        era.set(`cflag:${target}:327`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 27) {
    if (era0(`cflag:${target}:328`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        if (era0(`abl:${target}:3`) >= 3) {
          await era.printAndWait(
            `「啊啊……被魔王大人……侵犯肛门让人停不下来啊……啊啊啊……啊啊嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被开发了的肛门从后面被侵犯而发出了喘息声。`,
          );
          await era.printAndWait(
            `「从后面……被侵犯感觉好强烈好舒服${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「啊啊……魔王大人的肉棒进来了……咕呜呜……唔咕呜呜呜！」`,
          );
          await era.printAndWait(
            `${player_name}抓住${target_name}的腰，一口气插进了未开发的肛门，开始动起了腰。`,
          );
          await era.printAndWait(
            `「哈、哈……啊啊啊……好、好紧啊……啊嗯……啊……啊啊啊！」`,
          );
        }
      } else if (era0(`talent:${target}:85`) == 1) {
        if (era0(`abl:${target}:3`) >= 3) {
          await era.printAndWait(
            `「怎么样……我的屁股是为了让魔王大人侵犯而开发的哦${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}用妩媚的声音诱惑着${player_name}。然后${player_name}抓住${target_name}的腰一口气贯穿了被开发了的肛门。`,
          );
          await era.printAndWait(
            `「啊啊啊啊嗯啊啊啊嗯${heart(1)} 屁股太舒服了……啊嗯啊啊啊嗯${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「啊啊……请好好地……侵犯我的肛门吧${heart(1)}……啊啊啊啊啊……好、好紧……嗯！」`,
          );
          await era.printAndWait(
            `${player_name}抓住${target_name}的腰，把阴茎慢慢差劲了未开发的肛门。`,
          );
          await era.printAndWait(
            `开心着看着从后面被插入的肛门的样子。${player_name}为了延长那份快乐而开始了缓慢的抽送……`,
          );
        }
      } else if (has_body_gap(target, 27)) {
        await era.printAndWait(
          `「从背后按住我还不够，居然连后庭都不肯放过……前面我都快撑不住了，后面怎么可能受得了！」`,
        );
        await era.printAndWait(
          `${target_name}回过头怒视着${player_name}，可发软的腰身根本挣不开钳制，只能眼睁睁感受身后被一点点撑开。`,
        );
      } else {
        if (era0(`abl:${target}:3`) >= 3) {
          await era.printAndWait(
            `「从、从后面……哈嗯！啊、屁、屁股被侵犯什么的……啊啊啊啊……进、进来了……全都进来了啊……啊啊——！」`,
          );
          await era.printAndWait(
            `${player_name}抓住${target_name}的腰，一口气把阴茎插进了开发完成的肛门。`,
          );
          await era.printAndWait(`${target_name}后仰着发出了娇喘……`);
        } else {
          await era.printAndWait(
            `「这样从后面……咦咦咦咦咦！不要不要！肛、肛门不行啊！啊啊咕呜呜？！」`,
          );
          await era.printAndWait(
            `${player_name}抓住${target_name}的腰把阴茎插进了未开发的肛门，随趴着承受的后穴抽送而失控痉挛。`,
          );
          await era.printAndWait(`${target_name}后仰着发出了悲鸣……`);
        }
      }
      // CFLAG:TARGET:328  = 1（变量语义：CFLAG 族，TARGET:328）
      era.set(`cflag:${target}:328`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:328`) <= 6 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「啊啊！肛门被侵犯让人受不了啊……啊啊啊……啊啊嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被开发了的肛门从后面被侵犯而发出了喘息声。`,
          );
          await era.printAndWait(
            `听着那声音的${player_name}开始了激烈的抽送。`,
          );
          await era.printAndWait(
            `「啊嗯啊嗯啊啊啊嗯……${heart(1)} 肛门被强奸最棒了……啊啊……${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「哈啊哈啊……啊嗯啊啊……啊啊嗯！肛门好棒肛门好棒啊……啊啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}抓住${target_name}的腰、继续激烈的侵犯着肛门。`,
          );
          await era.printAndWait(
            `从后面被侵犯的${target_name}那淫乱的肛门黏膜伸展着咬住了${player_name}的阴茎。`,
          );
          await era.printAndWait(
            `「啊哈！你在看哪里啊！啊继续认真的动起腰来侵犯我啊${heart(1)}」`,
          );
        }
        // CFLAG:328  = 7（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:328`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊……魔王大人的肉棒进来了……咕唔唔……咕呜呜呜呜！」`,
        );
        await era.printAndWait(
          `${player_name}抓住${target_name}的腰，一口气插进了未开发的肛门，开始动起了腰。`,
        );
        await era.printAndWait(
          `${target_name}这样的女人被压住侵犯肛门让人感到征服欲被满足了。`,
        );
        await era.printAndWait(`「哈哈……啊呀……好、好近啊……啊啊啊啊啊啊啊啊啊！」`);
        // CFLAG:328  = 6（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:328`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊啊……我的魔王大人专用肛门……请继续……侵、侵犯吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}就那样呗${target_name}诱惑着抓住了她的腰，一口气贯穿了被开发了的肛门。`,
          );
          await era.printAndWait(
            `「啊嗯咦咦咦！这、这样……一口气……啊啊……啊啊啊啊啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `在${target_name}的肛门的舒服包裹下、${player_name}开始了抽送……`,
          );
        } else {
          await era.printAndWait(
            `「啊啊啊！啊！啊啊！太、太激烈了啊……我、我要……坏掉了……啊嗯啊啊咦${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}抓住${target_name}的腰、继续激烈的侵犯着肛门。`,
          );
          await era.printAndWait(
            `从后面被侵犯的${target_name}那淫乱的肛门黏膜伸展着咬住了${player_name}的阴茎。`,
          );
          await era.printAndWait(
            `「啊啊哇、哇、啊嗯！我、我的……屁、屁股要不行了啊${heart(1)}」`,
          );
        }
        // CFLAG:328  = 5（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:328`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `迎着逼近的压迫，在四肢着地的姿势下菊穴被连根贯穿时。「啊啊、请继续侵犯我的肛门吧${heart(1)}……啊啊啊啊啊……好、好紧……嗯！」`,
        );
        await era.printAndWait(
          `${player_name}抓住${target_name}的腰，把阴茎慢慢插进了未开发的肛门，随身后撞击臀瓣而弓起脊背。`,
        );
        await era.printAndWait(
          `开心着看着从后面被插入的肛门的样子。${player_name}为了延长那份快乐而开始了缓慢的抽送。`,
        );
        await era.printAndWait(
          `「哈啊哈啊${heart(1)} 啊啊啊……这么慢的话……我、我……咦咦咦啊嗯${heart(1)}」`,
        );
        // CFLAG:328  = 4（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 4);
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:328`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊又要、侵、侵犯肛门……啊啊啊啊……进、进来了……全部都进来了……啊啊——！」`,
        );
        await era.printAndWait(
          `${player_name}抓住${target_name}的腰，一口气把阴茎插进了了开发完成的肛门。`,
        );
        await era.printAndWait(
          `「呼啊、啊、啊啊啊啊……肛门……我的肛门好奇怪啊……嗯啊啊啊啊啊啊——」`,
        );
        // CFLAG:328  = 3（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 3);
      } else if (era0(`cflag:${target}:328`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「啊嗯咦啊啊！不要不要！肛、肛门不行的啊！啊啊呜呜？！」`,
        );
        await era.printAndWait(
          `${player_name}抓住${target_name}的腰，把阴茎插进了未开发的肛门，臀瓣在身后一次次重击下泛起诱人的红晕。`,
        );
        await era.printAndWait(`「不要啊！还很紧的啊！好痛啊……啊啊啊嗯啊呀！」`);
        // CFLAG:328  = 2（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 28) {
    if (era0(`cflag:${target}:329`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        if (era0(`abl:${target}:3`) >= 3) {
          await era.printAndWait(
            `「啊哈嗯${heart(1)} 肛门被侵犯好难受啊……啊啊啊……啊嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}因为开发完全的肛门被刺穿，发出了呻吟。`,
          );
          await era.printAndWait(
            `双手抱着${player_name}的脖子激烈的亲吻着，沉浸在被${player_name}侵犯的喜悦中……`,
          );
        } else {
          await era.printAndWait(
            `「啊啊肉棒在我的肛门小穴里……啊啊到最深处了${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}抱着${target_name}的腰、一口气捅进金红桃还未被开发完全的肛门里，猛烈的冲击把金红桃顶了起来。`,
          );
          await era.printAndWait(
            `${target_name}露出因为疼痛而有些为难的表情、勉强的接受了${player_name}的动作……`,
          );
        }
      } else if (era0(`talent:${target}:85`) == 1) {
        if (era0(`abl:${target}:3`) >= 3) {
          await era.printAndWait(
            `「啊啊嗯……屁股，在屁股里面、进去了！啊啊啊啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被${player_name}抱住，从肛门顶了上去，沉浸在疯狂的快感之中。`,
          );
          await era.printAndWait(
            `随着腰部动作越来越快${target_name}的屁股大幅度的晃动了起来……`,
          );
        } else {
          await era.printAndWait(
            `「哈啊啊……啊啊啊……进到屁股里面了啊啊……啊啊……啊嗯啊啊……」`,
          );
          await era.printAndWait(
            `${player_name}温柔的抱着${target_name}的腰、阴茎从未开发的肛门里缓缓的插了进去。`,
          );
          await era.printAndWait(
            `${target_name}露出非常痛苦的表情，拼命的抱紧了${player_name}………`,
          );
        }
      } else if (has_body_gap(target, 28)) {
        await era.printAndWait(
          `「面对面抱着我，却往后面送进来……别处早被你挑得浑身发软，连推开你的力气都快没了！」`,
        );
        await era.printAndWait(
          `${target_name}双手抵在${player_name}胸前想拉开距离，身体一沉下来却只觉身后又紧又胀，眼眶不由泛了红。`,
        );
      } else {
        if (era0(`abl:${target}:3`) >= 3) {
          await era.printAndWait(
            `「啊、快放开我！我、咿呀啊啊！那里是屁股啊嗯！啊、啊哈！」`,
          );
          await era.printAndWait(
            `${player_name}抱住${target_name}的腰，阴茎一鼓作气插进了金红桃已经开放完全的肛门。`,
          );
          await era.printAndWait(
            `抱着${target_name}，从趴在肩上的地方传来了娇声呻吟……`,
          );
        } else {
          await era.printAndWait(
            `「啊、快放开我！放开我！……啊啊啊！全部插进屁股了……咕啊呜！」`,
          );
          await era.printAndWait(
            `${player_name}抱着${target_name}的腰，阴茎从还未完全开发的肛门插了进去。`,
          );
          await era.printAndWait(
            `${target_name}的身体发着抖，传出了异常痛苦的呻吟……`,
          );
        }
      }
      // CFLAG:TARGET:329  = 1（变量语义：CFLAG 族，TARGET:329）
      era.set(`cflag:${target}:329`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:329`) <= 6 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊啊嗯……啊……啊……啊哈${heart(1)} 肛门被侵犯着，忍不住了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}因为被开发完全的肛门被刺穿，发出了呻吟。`,
          );
          await era.printAndWait(
            `双手抱着${player_name}的脖子激烈的亲吻着，沉浸在被${player_name}侵犯的喜悦中。`,
          );
          await era.printAndWait(
            `「啾啾……啊哈${heart(1)} 哈啊哈啊……${heart(1)} 嗯啊啊……${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「啊啊嗯${heart(1)} 再深一些、再激烈一些${heart(1)} 啊啊肛门奸最棒了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}用力抱住${player_name}因为肛门被侵犯的快感发出了满足的喘息声。`,
          );
          await era.printAndWait(
            `随着腰部动作越来越快${target_name}的屁股大幅度的晃动了起来……`,
          );
          await era.printAndWait(
            `「啊啊……肛门感觉好烫${heart(1)} 啊啊我要去了！${heart(1)}」`,
          );
        }
        // CFLAG:329  = 7（变量语义：CFLAG 族，329）
        era.set(`cflag:${target}:329`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:329`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「啊嗯，大肉棒全部进去了……${heart(1)}」`);
        await era.printAndWait(
          `${player_name}抱着${target_name}的腰、一口气捅进金红桃还未被开发完全的肛门里，猛烈的冲击把金红桃顶了起来。`,
        );
        await era.printAndWait(
          `${target_name}虽然还没有习惯肛交，但是为了追求快感主动的摇晃着身体。`,
        );
        await era.printAndWait(`「哈啊哈啊……嗯啊啊嗯啊……啊恩嗯！」`);
        // CFLAG:329  = 6（变量语义：CFLAG 族，329）
        era.set(`cflag:${target}:329`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:329`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「屁股屁股全部进去了……啊啊啊啊哈～${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}抱着${player_name}一边主动摇晃着屁股，一边沉浸在快乐里满足的呻吟着。`,
          );
          await era.printAndWait(
            `随着腰部动作越来越快${target_name}的屁股大幅度的晃动了起来……`,
          );
          await era.printAndWait(
            `「哈啊哈啊……啊嗯啊嗯、啊哈～${heart(1)} 屁股被干着快要融化了${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「啊嗯……啊……啊啊嗯${heart(1)} 嗯啾啾……啾……呼啊……呼啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}在肛门被侵犯的同时，与${player_name}亲吻着。`,
          );
          await era.printAndWait(
            `随着腰部被激烈的抽插着，亲吻也逐渐热烈起来。`,
          );
          await era.printAndWait(
            `「嗯啾……啾好爽${heart(1)}……哈啊哈啊……啊啊嗯${heart(1)} 屁股想要更多……${heart(1)}」`,
          );
        }
        // CFLAG:329  = 5（变量语义：CFLAG 族，329）
        era.set(`cflag:${target}:329`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:329`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「啊嗯啊啊插进屁股里了……咕、咿、咿呀啊……」`);
        await era.printAndWait(
          `${player_name}温柔的抱着${target_name}的腰、阴茎从未开发的肛门里缓缓的插了进去。`,
        );
        await era.printAndWait(
          `${target_name}露出非常痛苦的表情，拼命的抱紧了${player_name}。`,
        );
        await era.printAndWait(
          `「嗯啊……啊啊……啊嗯……好、好艰辛啊……嗯啊、啊啊嗯！」`,
        );
        // CFLAG:329  = 4（变量语义：CFLAG 族，329）
        era.set(`cflag:${target}:329`, 4);
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:329`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「啊咕……肉棒插入到最里面了……啊啊啊嗯！」`);
        await era.printAndWait(
          `${player_name}抱着${target_name}的腰，阴茎一鼓作气插进了金红桃已经开放完全的肛门。`,
        );
        await era.printAndWait(
          `${target_name}的肛门被快感俘虏，紧紧的夹着阴茎、${target_name}快乐的娇声呻吟着。`,
        );
        await era.printAndWait(
          `「啊啊啊……哈哈……啊，不行……不行啊……这，这样的……哼啊啊啊！」`,
        );
        // CFLAG:329  = 3（变量语义：CFLAG 族，329）
        era.set(`cflag:${target}:329`, 3);
      } else if (era0(`cflag:${target}:329`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「啊不行不行！快放开我……哈、放开……啊啊啊！哈、哈啊！」`,
        );
        await era.printAndWait(
          `${player_name}抱着${target_name}的腰，阴茎从还未完全开发的肛门插了进去。`,
        );
        await era.printAndWait(
          `「啊啊、至、至少……好痛苦……再、再温柔一点啊……呜呜啊啊啊！」`,
        );
        // CFLAG:329  = 2（变量语义：CFLAG 族，329）
        era.set(`cflag:${target}:329`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 29) {
    if (era0(`cflag:${target}:330`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        if (era0(`abl:${target}:3`) >= 3) {
          await era.printAndWait(
            `「啊啊嗯……好深、好棒、肉棒在里面……啊嗯啊嗯啊咿呀${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}自己把双腿分开、露出开发完毕的肛门主动吞入${player_name}的阴茎。`,
          );
          await era.printAndWait(
            `${player_name}猛烈的抽插着${target_name}发出欢愉的声音。`,
          );
        } else {
          await era.printAndWait(
            `「啊啊啊哈嗯……肛门扩张了……肛门被魔王大人的大肉棒扩张了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}自己把双腿分开、露出还没有被完全开发的肛门，艰难的吞入${player_name}的阴茎。`,
          );
          await era.printAndWait(
            `${player_name}一边激烈的抽动着，一边愉悦的看着她那张苦闷的脸喘息着……`,
          );
        }
      } else if (era0(`talent:${target}:85`) == 1) {
        if (era0(`abl:${target}:3`) >= 3) {
          await era.printAndWait(
            `「啊啊嗯……分开双腿被侵犯着屁股什么的……啊嗯竟然是这么舒服的事情么${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的两腿分开、被侵犯着肛门，享受着快感呻吟着。`,
          );
          await era.printAndWait(
            `${player_name}伸出双手爱抚着${target_name}丰满的胸部和湿润的小穴……`,
          );
        } else {
          await era.printAndWait(
            `「啊嗯……啊嗯……啊啊……进来了……啊嗯……啊哈啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}分开${target_name}的双腿、阴茎从未开发的肛门中缓缓挺入。`,
          );
          await era.printAndWait(
            `${target_name}混杂着痛苦的表情，爱抚着丰满的胸部和湿润的小穴……`,
          );
        }
      } else if (has_body_gap(target, 29)) {
        await era.printAndWait(
          `「把我架在怀里分开双腿，还要从下面顶进后面……别处已经够敏锐了，那里真的承受不住！」`,
        );
        await era.printAndWait(
          `${target_name}脊背贴着${player_name}胸膛微微发抖，身后从未习惯的异物感让她连呼吸都屏住了。`,
        );
      } else {
        if (era0(`abl:${target}:3`) >= 3) {
          await era.printAndWait(
            `「呜啊！啊、你那样插进屁股的话……啊！啊啊啊！不行不要啊！」`,
          );
          await era.printAndWait(
            `${player_name}强行分开${target_name}的双腿从开发好，肛门中用力的插了进去。`,
          );
          await era.printAndWait(
            `${target_name}被从下面来的冲击弄得娇声连连……`,
          );
        } else {
          await era.printAndWait(
            `「啊啊……屁股那里放不进去你的东西啊……啊啊啊～！」`,
          );
          await era.printAndWait(
            `${player_name}强行分开${target_name}的双腿从还没有开发，肛门中用力的插了进去。`,
          );
          await era.printAndWait(
            `${target_name}疯狂的扭动着腰，发出高亢的悲鸣声……`,
          );
        }
      }
      // CFLAG:TARGET:330  = 1（变量语义：CFLAG 族，TARGET:330）
      era.set(`cflag:${target}:330`, 1);

      if (era0(`tequip:${target}:57`)) {
        await era.print('');

        if (era0(`abl:${target}:17`) >= 1) {
          if (era0(`talent:${target}:76`) == 1) {
            await era.printAndWait(
              `「啊啊！看到了${heart(1)} 魔王大人的肉棒，肉棒在我的菊花里${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}喘着粗气，看着自己的痴态在大镜子上反映出来……`,
            );
          } else if (era0(`talent:${target}:85`) == 1) {
            await era.printAndWait(
              `「啊啊看到了那样的……魔王大人的东西在屁股里！啊啊啊嗯啊～${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}看着自己的痴态在大镜子上反映出来，害羞的发出娇叫声……`,
            );
          } else {
            await era.printAndWait(`「啊啊……屁股被这样侵犯了……啊、我……啊啊啊！」`);
            await era.printAndWait(
              `${target_name}看到大镜子上反映出自己的痴态，不禁夹紧了肛门小穴……`,
            );
          }
        } else {
          if (era0(`talent:${target}:76`) == 1) {
            await era.printAndWait(`「我的肛门……肉棒从肛门里刺进来啦……」`);
            await era.printAndWait(
              `${target_name}看到大镜子里自己的痴态，脸红到耳根……`,
            );
          } else if (era0(`talent:${target}:85`) == 1) {
            await era.printAndWait(`「啊真是……我的屁股，进去了……啊啊咦啊！」`);
            await era.printAndWait(
              `${target_name}看着自己的痴态映在镜子里，呻吟声渐渐变高昂了……`,
            );
          } else {
            await era.printAndWait(`「啊啊！不、不想看到这个样子……」`);
            await era.printAndWait(
              `${target_name}从镜子中看到自己的痴态，闭上眼睛把头转了过去……`,
            );
          }
        }
      }
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:330`) <= 6 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊啊嗯……好深、好棒、肉棒在里面……啊嗯啊嗯啊咿呀${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}自己把双腿分开、露出开发完毕的肛门主动吞入${player_name}的阴茎。`,
          );
          await era.printAndWait(
            `${player_name}猛烈的抽插着${target_name}发出欢愉的声音。`,
          );
          await era.printAndWait(
            `「啊啊${heart(1)} 啊${heart(1)} 啊～嗯！好棒啊！更激烈的用肉棒侵犯我的肛门小穴吧${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「啊啊～！肛门奸最棒了${heart(1)} 啊啊嗯……啊啊啊啊嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}把${target_name}被开发完全的肛门狠狠的干着，肉棒和肛门像是紧紧粘合在一起，从后面剧烈的向上顶着。`,
          );
          await era.printAndWait(
            `${target_name}一边淫荡的呻吟着一边被侵犯着肛门。`,
          );
          await era.printAndWait(
            `「啊嗯呵呵……好……好舒服啊${heart(1)} 太棒了${heart(1)} 更加激烈的侵犯我的肛门吧${heart(1)}」`,
          );
        }
        // CFLAG:330  = 7（变量语义：CFLAG 族，330）
        era.set(`cflag:${target}:330`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:330`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「嗯嗯${heart(1)} 狠狠的侵犯我吧……我的肛门小穴是魔王大人专用的泄欲工具${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}自己把双腿分开、露出还没有被完全开发的肛门，艰难的吞入${player_name}的阴茎。`,
        );
        await era.printAndWait(
          `${player_name}一边激烈的抽动着，一边愉悦的看着她那张苦闷的脸喘息着。`,
        );
        await era.printAndWait(
          `「啊啊……就是、就是这样，肛门、啊！搅动着……刺痛着，狠狠的开发我的肛门小穴吧${heart(1)}」`,
        );
        // CFLAG:330  = 6（变量语义：CFLAG 族，330）
        era.set(`cflag:${target}:330`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:330`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊哈哈啊${heart(1)} 好！好棒啊${heart(1)} 再激烈一点${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}把${target_name}被开发完全的肛门狠狠的干着，肉棒和肛门像是紧紧粘合在一起，从后面剧烈的向上顶着。`,
          );
          await era.printAndWait(
            `${target_name}一边淫荡的呻吟着一边被侵犯着肛门。`,
          );
          await era.printAndWait(
            `「呼呼……呼啊……啊、呼啊啊啊啊${heart(1)} 屁股……好舒服……啊～啊啊～${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「啊啊！好舒服啊啊……屁股被侵犯着，侵犯着${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}张大了双腿、在被侵犯的快感中喘息着。`,
          );
          await era.printAndWait(
            `${player_name}伸出手爱抚着${target_name}丰满的胸部和湿润的小穴`,
          );
          await era.printAndWait(
            `「哈嗯……啊啊啊${heart(1)} 咕、感觉好棒……啊嗯啊啊、魔王大人啊${heart(1)}」`,
          );
        }
        // CFLAG:330  = 5（变量语义：CFLAG 族，330）
        era.set(`cflag:${target}:330`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:330`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊嗯……啊嗯……啊啊……进来了……啊嗯……啊哈啊啊${heart(1)}」`,
        );
        await era.printAndWait(
          `${player_name}分开了${target_name}的双腿、阴茎从未开发的肛门中缓缓挺入。`,
        );
        await era.printAndWait(
          `${target_name}混杂着痛苦的表情，爱抚着丰满的胸部和湿润的小穴`,
        );
        await era.printAndWait(`她只能睁大眼睛、连呼吸都忘了。`);
        // CFLAG:330  = 4（变量语义：CFLAG 族，330）
        era.set(`cflag:${target}:330`, 4);
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:330`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「呜啊！啊、你那样插进屁股的话……啊！啊啊啊！不行不要啊！」`,
        );
        await era.printAndWait(
          `${player_name}强行分开${target_name}的双腿从开发好，肛门中用力的插了进去。`,
        );
        await era.printAndWait(`${target_name}被从下面来的冲击弄得娇声连连……`);
        // CFLAG:330  = 3（变量语义：CFLAG 族，330）
        era.set(`cflag:${target}:330`, 3);
      } else if (era0(`cflag:${target}:330`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「啊啊……屁股那里放不进去你的东西啊……啊啊啊～！」`,
        );
        await era.printAndWait(
          `${player_name}强行分开${target_name}的双腿从还没有开发，肛门中用力的插了进去。`,
        );
        await era.printAndWait(
          `${target_name}疯狂的扭动着腰，发出尖锐的悲鸣声……`,
        );
        // CFLAG:330  = 2（变量语义：CFLAG 族，330）
        era.set(`cflag:${target}:330`, 2);
      }

      if (era0(`tequip:${target}:57`)) {
        await era.print('');

        if (era0(`abl:${target}:17`) >= 1) {
          if (era0(`talent:${target}:76`) == 1) {
            await era.printAndWait(
              `「啊啊！看到了${heart(1)} 魔王大人的肉棒，肉棒在我的菊花里${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}喘着粗气，看着自己的痴态在大镜子上反映出来……`,
            );
          } else if (era0(`talent:${target}:85`) == 1) {
            await era.printAndWait(
              `「啊啊看到了，魔王大人的东西在屁股里！啊啊啊嗯啊～～${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}看着自己的痴态在大镜子上反映出来，害羞的发出娇叫声……`,
            );
          } else {
            await era.printAndWait(`「啊啊……屁股被这样侵犯了……啊、我……啊啊啊！」`);
            await era.printAndWait(
              `${target_name}看到大镜子上反映出自己的痴态，不禁夹紧了肛门小穴……`,
            );
          }
        } else {
          if (era0(`talent:${target}:76`) == 1) {
            await era.printAndWait(`「我的肛门……肉棒从肛门里刺进来啦……」`);
            await era.printAndWait(
              `${target_name}看着自己的痴态映在镜子里，呻吟声渐渐变高昂了……`,
            );
          } else if (era0(`talent:${target}:85`) == 1) {
            await era.printAndWait(`「啊真是……我的屁股，进去了……啊啊咦啊！」`);
            await era.printAndWait(
              `${target_name}看到大镜子里自己的痴态，脸红到耳根……`,
            );
          } else {
            await era.printAndWait(`「啊啊！不、不想看到这个样子……」`);
            await era.printAndWait(
              `${target_name}从镜子中看到自己的痴态，闭上眼睛把头转了过去……`,
            );
          }
        }
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 30) {
    if (player_rod_mode() !== 'penis') {
      if (await speak_rod_alt(30, target, target_name, player_name, rand_n)) return 0;
    }
    if (era0(`cflag:${target}:331`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「呵呵、这么硬的勃起了什么的……嗯啊${heart(1)} 就让你这样子射出来吧${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}用妖魅的眼神看着，舔了舔嘴唇，把${player_name}的阴茎撸动着……`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「遵命……这就把魔王大人肉棒伺候的舒舒服服的……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}坦率的遵从你的命令，用纤细而白嫩的手把${player_name}的肉棒撸动着……`,
        );
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「这样做就好了吗……？啊啊……真是让人心情舒畅……」`);
        await era.printAndWait(
          `${target_name}脸上一片绯红，为${player_name}处理着性欲……`,
        );
      } else {
        await era.printAndWait(`「我到底在做什么啊……啊啊……为什么这么硬呢？！」`);
        await era.printAndWait(
          `${target_name}露出厌恶的表情把脸扭向一边，用拙劣的手法，套弄着${player_name}的阴茎……`,
        );
      }
      // CFLAG:TARGET:331  = 1（变量语义：CFLAG 族，TARGET:331）
      era.set(`cflag:${target}:331`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:331`) <= 5 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「啊啊……果然用手欺负阴茎让人停不下来啊……啊嗯啊${heart(1)} 啊啊啊……我的手好像变成小穴了一样啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}感受着手里乱跳的${player_name}阴茎触感。`,
          );
          await era.printAndWait(
            `「本来就想着这根健壮的肉棒一直让我很舒服……让我更多的奉仕一下吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}就那样带着陶醉的表情，手上的动作越来越激烈……`,
          );
        } else {
          await era.printAndWait(
            `「肉棒咕噜咕噜咕噜……${heart(1)} 啊啊……看起来好舒服的样子${heart(1)} 连我好像也变得奇怪了一样${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的瞳孔完全染上了淫乱的颜色、把${player_name}的阴茎握在手中玩弄着漏出喘息。`,
          );
          await era.printAndWait(
            `「来吧……我手很舒服的话就从肉棒里多多的把精液射出来吧${heart(1)}」`,
          );
          await era.printAndWait(`${target_name}的手的动作越来越开了……`);
        }
        // CFLAG:331  = 7（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:331`) <= 5 || era0('flag:7') == 2)
      ) {
        const _p2c = pick_p2c_branch('k7_c30_76', rand_n, 2);
        if (_p2c === 0) {
          await era.printAndWait(
            `「啊啊啊……停不下来啊、停不下来啊${heart(1)} 让肉棒更硬吧……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}闪着下流的光的舌头舔了一下嘴唇，继续撸着${player_name}的阴茎……`,
          );
        } else if (_p2c === 1) {
          await era.printAndWait(`「啊啦，握在手里跳得这么欢实，魔王大人是在期待我再加快一点吗${heart(1)}」`);
          await era.printAndWait(`${target_name}眼波潋滟，掌心贴合着敏感的柱身不紧不慢地上下套弄。`);
        } else {
          await era.printAndWait(`「呵呵，看你这副强忍着的表情真让人移不开眼……别硬撑了，交给我来照顾吧${heart(1)}」`);
          await era.printAndWait(`${target_name}指尖灵巧地打圈抚过顶端，把溢出的清液细细抹匀。`);
        }
        // CFLAG:331  = 6（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:331`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「魔王大人、求你了啊……请给我您的感情吧……啊啊……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}像白痴一样张着嘴流着口水，专心的不停的撸着。`,
          );
          await era.printAndWait(
            `「一句……明明只要一句命令……我就会用嘴来服侍您了……啊啊${heart(1)} 啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `想要继续看那张可怜的脸的${player_name}让她继续着手淫……`,
          );
        } else {
          await era.printAndWait(
            `「嗯……啊嗯……一直都把我弄得这么舒服……谢谢你${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}一边说着「道谢」的话，一边用手指摩擦着${player_name}的阴茎。`,
          );
          await era.printAndWait(
            `「我最喜欢的魔王大人的……啊啊……好棒啊……${heart(1)}」`,
          );
          await era.printAndWait(
            `现在也是想要把${target_name}的阴茎吞下去一样的继续撸着……`,
          );
        }
        // CFLAG:331  = 5（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:331`) <= 3 || era0('flag:7') == 2)
      ) {
        const _p2c = pick_p2c_branch('k7_c30_85', rand_n, 2);
        if (_p2c === 0) {
          await era.printAndWait(
            `「怎么样魔王大人、有舒服的地方话我会更照顾哪里的……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的瞳孔湿润着带着出神的表情继续撸着${player_name}的阴茎……`,
          );
        } else if (_p2c === 1) {
          await era.printAndWait(`「呵呵，以前这双手只握过剑柄，现在用来伺候魔王大人，倒也越来越得心应手了呢${heart(1)}」`);
          await era.printAndWait(`${target_name}温柔浅笑，手腕稳稳发力为你细致揉搓。`);
        } else {
          await era.printAndWait(`「轻重还合适吗？要是哪儿特别舒服，魔王大人尽管开口告诉我哦${heart(1)}」`);
          await era.printAndWait(`${target_name}专注地注视着你的神情，十指轻柔而有耐心。`);
        }
        // CFLAG:331  = 4（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 4);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:331`) <= 2 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「快、快一点射精吧……」`);
          await era.printAndWait(
            `${target_name}满脸通红的撸着${player_name}的阴茎……`,
          );
        } else {
          await era.printAndWait(
            `「竟然这么精神吗……呀！我明白的、我会好好撸的所以不要变得这这么大啊！」`,
          );
          await era.printAndWait(
            `${target_name}因为羞耻心而满脸通红的撸着${player_name}的阴茎……`,
          );
        }
        // CFLAG:331  = 3（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 3);
      } else if (era0(`cflag:${target}:331`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「快、快一点射精就好了啊……」`);
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `${target_name}一边因为讨厌而带着扭曲的表情一边笨拙地用手撸着${player_name}的阴茎……`,
          );
        } else {
          await era.printAndWait(
            `${target_name}背过脸，撸着${player_name}的阴茎……`,
          );
        }
        // CFLAG:331  = 2（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 31) {
    if (era0(`cflag:${target}:332`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「啊啊……我可以这样吮吸最喜欢的魔王大人肉棒什么的……咕唔噗……啾……${heart(1)}」`,
        );
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「这多幸福啊${heart(1)} 啊嗯继续勃起吧……嗯啾啾……啾……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}从心底高兴地笑着，吮吸着${player_name}的阴茎……`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「是的……我的嘴是为了把魔王大人舔干净而存在的${heart(1)} 请不用客气随意使用${heart(1)}」`,
        );
        await era.printAndWait(
          `「啊呜……嗯啾……啾啾啾……啊啊……好吃……真好吃啊${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}因为对${player_name}的阴茎进行口腔奉仕而从心底里觉得幸福……`,
        );
      } else if (has_body_gap(target, 31)) {
        await era.printAndWait(
          `「别处被你弄得一团糟还不够，现在还要我跪下来用嘴伺候吗……别得寸进尺了，我可没答应过这种事！」`,
        );
        await era.printAndWait(
          `${target_name}涨红了脸别开视线，僵持半晌后还是紧抿着唇凑近，生涩的动作里满是压不住的羞愤。`,
        );
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `「唔……啊呜……呜咕……唔啾……并、并不是变得坦率了什么的……哈啊哈啊……嗯……嗯咕……啾……而是不得不干吧？」`,
        );
        await era.printAndWait(
          `${target_name}虽然留着屈辱的而泪水，但还是继续口腔奉仕${player_name}的阴茎……`,
        );
      } else {
        await era.printAndWait(
          `「我、我……做这种事什么的……唔……唔……唔……啾……啾……嗯……我明白了，不能继续坚持绝不奉仕了吧？」`,
        );
        await era.printAndWait(
          `${target_name}带着因为屈辱而扭曲的表情，口腔奉仕着${player_name}的阴茎……`,
        );
      }
      // CFLAG:TARGET:332  = 1（变量语义：CFLAG 族，TARGET:332）
      era.set(`cflag:${target}:332`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:332`) <= 3 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「啊啊……我可以这样吮吸最喜欢的肉棒什么的……咕唔噗……啾……${heart(1)}」`,
          );
          await era.printAndWait(
            `「这多幸福啊${heart(1)} 啊嗯继续勃起吧……嗯啾啾……啾……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}从心底高兴地笑着，吮吸着${player_name}的阴茎……`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊呜唔咕${heart(1)} 嗯啾……肉棒${heart(1)} 肉棒${heart(1)} ……啊啊啊……最棒的美味啊……啾${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的鼻子发出着粗俗的声音，吮吸着${player_name}的阴茎。`,
          );
          await era.printAndWait(
            `「啊啊啊啊……嗯啾……嗯啾嗯啾${heart(1)} 多多的把精液射出来吧……亲给我美味的精液啊${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「啊啊……果然在肉棒面前……嗯啾啾……是不可能不听从魔王大人的命令的……啾啪啾啪……的啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}跪着继续着对${player_name}的阴茎的口腔奉仕、那身姿就像乡下的妓女一样低级。`,
          );
          await era.printAndWait(
            `「为了这根肉棒的话我……嗯啾啾……啾噗……什么……什么都愿意干啊${heart(1)}」`,
          );
        }
        // CFLAG:332  = 5（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) == 3 &&
        (era0(`cflag:${target}:332`) <= 3 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「是的……我的嘴是为了把魔王大人的，清理干净而尊在的……」`,
          );
          await era.printAndWait(
            `「啊呜……嗯啾……啾啾啾……啊啊……好吃……真好吃啊，甘愿在这埋首腿间的侍奉中彻底沉沦了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}因为对${player_name}的阴茎进行口腔奉仕而从心底里觉得幸福……`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「魔王大人……请用我的嘴来消解欲求不满吧${heart(1)} 嗯啾……啾……啾……啾${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}精心的使用着舌头和嘴唇，温柔的刺激着${player_name}的阴茎、就像插进了又黏又热的黏胶里一样。`,
          );
          await era.printAndWait(
            `「嗯啾啾……嗯啾……啾……嗯啾……来吧……在我的嘴里多多射精出来吧${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `顺着战栗的脊背，张开温润双唇将滚烫柱身含入口中吸吮时。「嗯啾……啾……啾……咕啾${heart(1)} 啊啊……真美味啊……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}带着快要融化一样的表情热心地吮吸着${player_name}的阴茎。`,
          );
          await era.printAndWait(
            `「请继续命令我吧……这样的话……啊咕……啾……嗯啾……呼啊${heart(1)} 不管哪里我都会舔的啊${heart(1)}」`,
          );
        }
        // CFLAG:332  = 4（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 4);
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:332`) <= 2 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「好过分啊、让我口腔奉仕来确定自己的优越性什么的……不觉得很浅薄么？」`,
          );
          await era.printAndWait(
            `「啊嗯……嗯啾嗯嗯……啾啾……啊咕……嗯咕……哈啊哈啊……真是胆小啊……啊啊」`,
          );
          await era.printAndWait(`${target_name}的口腔奉仕越来越激烈了……`);
        } else {
          await era.printAndWait(
            `「我、我并不是喜欢做这种事……嗯啾啾……嗯咕嗯咕」`,
          );
          await era.printAndWait(
            `${target_name}大概是已经习惯口腔奉仕了，相当深的含下了${player_name}的阴茎……`,
          );
        }
        // CFLAG:332  = 3（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 3);
      } else if (era0(`cflag:${target}:332`) <= 1 || era0('flag:7') == 2) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊啊……为什么我要做这种事……好、好吧……我会好到的舔的……嗯嗯咕……嗯……啾……嗯」`,
          );
          await era.printAndWait(
            `${target_name}因为屈辱而带着扭曲的表情，口腔奉仕着${player_name}的阴茎……`,
          );
        } else {
          await era.printAndWait(
            `「就算让我做这种事我也不会变成你的东西的……嗯啾……啾」`,
          );
          await era.printAndWait(
            `${target_name}虽然因为屈辱而留下了眼泪但还是继续着口腔奉仕……`,
          );
        }
        // CFLAG:332  = 2（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 32) {
    if (player_rod_mode() !== 'penis') {
      if (await speak_rod_alt(32, target, target_name, player_name, rand_n)) return 0;
    }
    if (era0(`cflag:${target}:333`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「啊啊魔王大人的肉棒太精神了……好像要把我的胸部烫伤了一样${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}一边高兴地笑着一边继续着乳交奉仕……`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「是的……我的这对巨乳……是为了奉仕魔王大人而存在的啊${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}一边陶醉的笑着一边继续着乳交奉仕……`,
        );
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「这、这样就可以了吧？啊啊……胸部被玷污了……！」`);
        await era.printAndWait(
          `${target_name}虽然皱着眉但还是继续着乳交奉仕……`,
        );
      } else {
        await era.printAndWait(
          `「我、我的胸部才不是为了做这种事而存在的……咕……唔」`,
        );
        await era.printAndWait(`${target_name}一边哭着一边进行着乳交奉仕……`);
      }
      // CFLAG:TARGET:333  = 1（变量语义：CFLAG 族，TARGET:333）
      era.set(`cflag:${target}:333`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:332`) <= 5 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊嗯呼${heart(1)} ……魔王大人的肉棒……在我的胸部里面变得这么舒服了啊……啊啊……真可爱啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}用嘴里垂下的唾液来代替润滑液，继续着乳交奉仕、完全勃起的乳头摩擦着，发出了淫乱的声音。`,
          );
          await era.printAndWait(
            `「啊哈嗯……果然侍奉肉棒让人停不下来啊……啊啊……啊嗯……恩……啊啊啊${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「来吧……因为我自豪的胸部而变得舒服的话，就这样满满的射出来也没关系呦${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}舔着嘴唇，垂下唾液，大大的乳房噗噜噗噜的变着形，奉仕着阴茎。`,
          );
          await era.printAndWait(
            `时而用完全勃起的乳头摩擦着阴茎的${target_name}品味着快感。`,
          );
          await era.printAndWait(
            `「啊哈啊……我的胸部变成性器了……${heart(1)} 夹着肉棒就有感觉了啊${heart(1)}」`,
          );
        }
        // CFLAG:333  = 6（变量语义：CFLAG 族，333）
        era.set(`cflag:${target}:333`, 6);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:332`) <= 4 || era0('flag:7') == 2)
      ) {
        const _p2c = pick_p2c_branch('k7_c32_76', rand_n, 2);
        if (_p2c === 0) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「啊啊魔王大人的肉棒太精神了……好像要把我的胸部烫伤了一样${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}一边高兴地笑着一边继续着乳交奉仕。`,
          );
          await era.printAndWait(
            `「在我自豪的胸部里……射出像要烫伤我一样热的精液吧${heart(1)}」`,
          );
        } else if (_p2c === 1) {
          await era.printAndWait(`「啊啦，整根都被我这对胸脯吞进去藏好了呢……怎么样，暖和又柔软吧，魔王大人${heart(1)}」`);
          await era.printAndWait(`${target_name}得意地微微仰脸，丰满胸乳紧夹着柱身上下起伏。`);
        } else {
          await era.printAndWait(`「呵呵，既然这么喜欢埋在里面，那就别忍着，尽情把热意都交给我吧${heart(1)}」`);
          await era.printAndWait(`${target_name}双手往中间一拢，用饱满的曲线将你紧紧裹住摩擦。`);
        }
        // CFLAG:333  = 5（变量语义：CFLAG 族，333）
        era.set(`cflag:${target}:333`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:333`) <= 3 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊啊啊……如果您用我自豪的胸部……变得舒服起来的话……我会很高兴的啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的巨乳夹着${player_name}的阴茎蠢动着。乳头像要爆炸一样勃起着，只是稍微一碰${target_name}就漏出了喘息声。`,
          );
          await era.printAndWait(
            `「嗯啊${heart(1)}……哈啊哈啊……忍耐不了啊……被魔王大人侵犯胸部的感觉${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「嗯……啊嗯${heart(1)} 啊啊……我……喜欢奉仕……请坦率的说出您的感想吧」`,
          );
          await era.printAndWait(
            `${target_name}一边陶醉着一边用巨乳夹住${player_name}的阴茎摩擦着。用勃起的不能再勃起，乳头摩擦着阴茎的${target_name}下流的喘息着。`,
          );
          await era.printAndWait(
            `「哈嗯……啊嗯……啊啊……我……我是淫乱的女人……只是这样触摸着……就快要去了${heart(1)}」`,
          );
        }
        // CFLAG:333  = 4（变量语义：CFLAG 族，333）
        era.set(`cflag:${target}:333`, 4);
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:333`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「啊啊……我、我的胸部这么……嗯……嗯……啊啊！」`);
        await era.printAndWait(
          `${target_name}感觉自己巨乳中间那根滚烫的${player_name}肉棒一抖一抖的……`,
        );
        // CFLAG:333  = 3（变量语义：CFLAG 族，333）
        era.set(`cflag:${target}:333`, 3);
      } else if (era0(`cflag:${target}:333`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「这、这样就满足了吧……把我的胸部弄脏就可以了吧……！」`,
        );
        await era.printAndWait(`${target_name}虽然哭着但还是继续着乳交奉仕……`);
        // CFLAG:333  = 2（变量语义：CFLAG 族，333）
        era.set(`cflag:${target}:333`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 33) {
    if (player_rod_mode() !== 'penis') {
      if (await speak_rod_alt(33, target, target_name, player_name, rand_n)) return 0;
    }
    if (era0(`cflag:${target}:334`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「啊啊啊${heart(1)} 这样夹着肉棒好幸福啊${heart(1)} 啊啊啊嗯啊哈${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}一边发出着高兴的声音一边继续对${player_name}的阴茎进行股间性交奉仕……`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「啊啊……魔王大人的话明明什么时候都可以侵犯我下流的哪里……嗯……啊……啊嗯${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}的嘴里垂下唾液，高兴地进行着股间性交奉仕……`,
        );
      } else {
        await era.printAndWait(
          `「啊啊！不要这样勃起啊！咦……啊啊……就、就那么舒服么……？」`,
        );
        await era.printAndWait(
          `${target_name}厌恶的皱着眉，用股间夹着${player_name}阴茎、上下动着腰……`,
        );
      }
      // CFLAG:TARGET:334  = 1（变量语义：CFLAG 族，TARGET:334）
      era.set(`cflag:${target}:334`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`talent:${target}:0`) == 1 &&
        (era0(`cflag:${target}:334`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊嗯……恩……啊、啊啊嗯……呐……我不小心就这样把肉棒插进去的话你会生气吗？」`,
        );
        await era.printAndWait(
          `${target_name}恶作剧一样的笑着，不停地用丰满的大腿加紧${player_name}的阴茎。`,
        );
        await era.printAndWait(
          `「我、我明白……是为了让魔王大人高兴才让我的处女膜再生的……哈啊哈啊……${heart(1)}」`,
        );
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「但是我能忍到什么地步……我也不知道……」`);
        // CFLAG:334  = 6（变量语义：CFLAG 族，334）
        era.set(`cflag:${target}:334`, 6);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:334`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊啊……这根肉棒要把握弄疯了啊……啊啊${heart(1)} 让我更有感觉吧${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}丰满的大腿夹着${player_name}的阴茎、用自己的爱液当做润滑液持续着股间性交奉仕。`,
        );
        await era.printAndWait(
          `「啊啊……好热……好热啊……这肉棒真让人……受不了啊……${heart(1)}」`,
        );
        // CFLAG:334  = 5（变量语义：CFLAG 族，334）
        era.set(`cflag:${target}:334`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`talent:${target}:0`) == 1 &&
        (era0(`cflag:${target}:334`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「哈啊哈啊……特意把我变回处女吊我的胃口……好可恶啊……啊……嗯啊啊嗯${heart(1)}」`,
        );
        await era.printAndWait(
          `虽然嘴上这么说着，${target_name}的秘裂溢出着蜜汁、粘糊糊的包裹着${player_name}的阴茎。`,
        );
        await era.printAndWait(
          `「因为我现在想要……魔王大人的……魔王大人的想要的不得了啊${heart(1)}」`,
        );
        // CFLAG:334  = 4（变量语义：CFLAG 族，334）
        era.set(`cflag:${target}:334`, 4);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:334`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「我是……啊啊……想要得到魔王大人的怜悯的淫乱女人……啊啊……所以这个奉仕如果做得好的话……亲给我奖励……啊啊嗯${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}悲惨的祈求着${player_name}。那份努力让人不自觉的想要给予她「饵料」。`,
        );
        await era.printAndWait(`但是，直到极限为止的「缓刑」也是一种快乐……`);
        // CFLAG:334  = 3（变量语义：CFLAG 族，334）
        era.set(`cflag:${target}:334`, 3);
      } else if (era0(`cflag:${target}:334`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「不、不要用这种下流的眼神来看我啊……嗯啊嗯！赶、赶紧射精就好了啊……嗯！」`,
        );
        await era.printAndWait(
          `${target_name}厌恶的皱着眉，用大腿夹着${player_name}的阴茎、上下动着腰……`,
        );
        // CFLAG:334  = 2（变量语义：CFLAG 族，334）
        era.set(`cflag:${target}:334`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 34) {
    if (era0(`cflag:${target}:335`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「呵呵呵、我的处女不管多少次都会献给魔王大人的……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}用秘裂摩擦着${player_name}的阴茎、粘糊糊的爱液被做润滑液发出了咕啾咕啾的声音。`,
          );
          await era.printAndWait(
            `「哈啊哈啊……讨厌、明明打算挑逗一下的，但是我这边先忍不下去了啊……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}微微一笑，就那样一口气沉下了腰，阴茎被插进了蜜壶的深处。`,
          );
          await era.printAndWait(
            `「啊哈啊……！啊啊啊啊……！忍、忍不了啊……破瓜之痛和小穴的快感混合在一起……我要上瘾了啊${heart(1)}」`,
          );
          await era.printAndWait(
            `失去处女的${target_name}的表情已经是一只雌性的野兽了、${player_name}苦笑着，为了调教这只野兽而开始向上挺起了腰……`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「是的……我遵从魔王大人的命令将处女奉献给您……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}陶醉的笑着用手指撑开秘裂对准${player_name}的阴茎、慢慢的沉下了腰。`,
          );
          await era.printAndWait(
            `「啊啊……现在……处女膜在和魔王大人接吻啊${heart(1)} 呵呵呵、就这样直到深处……一口气${heart(1)}」`,
          );
          await era.printAndWait(
            `「噗」地一声${target_name}的蜜壶深处接受了阴茎。`,
          );
          await era.printAndWait(
            `「咕啊……啊……啊啊啊啊……好、好有效啊……${heart(1)}」`,
          );
          await era.printAndWait(`接下来，秘裂流出了破瓜之血……`);
        } else {
          await era.printAndWait(
            `「「自己献上处女」什么的、这命令是开玩笑吧……咕！」`,
          );
          await era.printAndWait(
            `${target_name}皱着眉慢慢沉下了腰。被多次使用过蜜壶的处女膜被顶破时传来一阵撕裂般的钝痛。`,
          );
          await era.printAndWait(
            `再次失去处女的${target_name}、因为感觉很复杂所以动作很笨拙。`,
          );
          await era.printAndWait(`「嗯咕……动、动就可以了吧？啊啊啊啊！」`);
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「呵呵呵、我在上面什么的……会好好榨取魔王大人的${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}一边舔着嘴唇一边前后扭动着腰。`,
          );
          await era.printAndWait(
            `「你看${heart(1)} 你看${heart(1)} 这样随便我懂……啊嗯……会怎么样……我可不知道哦${heart(1)}」`,
          );
          await era.printAndWait(
            `就那样带着陶醉的表情为了榨取${player_name}的精液、${target_name}开始认真的动起了腰……`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「啊啊……跨在魔王大人身上明明很害羞的……但是、没有办法呢」`,
          );
          await era.printAndWait(
            `${target_name}害羞的跨坐在${player_name}身上，自己沉下了腰。`,
          );
          await era.printAndWait(
            `一口气把阴茎吞入肉壶的深处，腰开始慢慢动了起来。`,
          );
          await era.printAndWait(
            `「嗯……嗯${heart(1)} 啊啊……我好舒服啊……啊啊啊${heart(1)}」`,
          );
        } else if (has_body_gap(target, 34)) {
          await era.printAndWait(
            `「腿都已经被你弄得发软了，还要我自己坐上去动吗……别指望我会顺着你的意思讨好你！」`,
          );
          await era.printAndWait(
            `${target_name}扶住${player_name}的肩膀强撑着稳住身形，沉下腰的那一刻却还是没藏住眼底的慌乱与羞耻。`,
          );
        } else {
          if (era0(`abl:${master}:12`) > 5) {
            await era.printAndWait(
              `「如果你觉得我是为了你而动的话就大错特错了……啊！啊啊！这、这么插的话是不行的啊！」`,
            );
            await era.printAndWait(
              `${player_name}抓住${target_name}的腰，突然开始了向上突刺。`,
            );
            await era.printAndWait(`「咦！啊啊！不、不要……啊啊啊……咕唔！」`);
            await era.printAndWait(
              `看到${target_name}的「舞蹈」，${player_name}一边笑着一边开始品味着蜜壶……`,
            );
          } else {
            await era.printAndWait(
              `「如果你觉得我是为了你而动的话就大错特错了……嗯嗯……呵呵呵……来吧来吧好好地动起来吧♪」`,
            );
            await era.printAndWait(
              `${target_name}在${player_name}上面坐着，一边轻松的舔着嘴唇一边俯视着。`,
            );
            await era.printAndWait(
              `${player_name}抓住${target_name}的腰开始咕噜咕噜的向上插着。`,
            );
            await era.printAndWait(`「啊啊嗯……还差得远呢……来吧继续插吧……♪」`);
          }
        }
      }
      // CFLAG:TARGET:335  = 1（变量语义：CFLAG 族，TARGET:335）
      era.set(`cflag:${target}:335`, 1);
      return 0;
    } else {
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「呵呵呵、我的处女不管多少次都会献给魔王大人的……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}用秘裂摩擦着${player_name}的阴茎、粘糊糊的爱液被做润滑液发出了咕啾咕啾的声音。`,
          );
          await era.printAndWait(
            `「哈啊哈啊……讨厌、明明打算挑逗一下的，但是我这边先忍不下去了啊……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}微微一笑，就那样一口气沉下了腰，阴茎被插进了蜜壶的深处。`,
          );
          await era.printAndWait(
            `「啊哈啊……！啊啊啊啊……！忍、忍不了啊……破瓜之痛和小穴的快感混合在一起……我要上瘾了啊${heart(1)}」`,
          );
          await era.printAndWait(
            `失去处女的${target_name}的表情已经是一只雌性的野兽了、${player_name}苦笑着，为了调教这只野兽而开始向上挺起了腰……`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「是的……我遵从魔王大人的命令将处女奉献给您……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}陶醉的笑着用手指撑开秘裂对准${player_name}的阴茎、慢慢的沉下了腰。`,
          );
          await era.printAndWait(
            `「啊啊……现在……处女膜在和魔王大人接吻啊${heart(1)} 呵呵呵、就这样直到深处……一口气${heart(1)}」`,
          );
          await era.printAndWait(
            `「噗」地一声${target_name}的蜜壶深处接受了阴茎。`,
          );
          await era.printAndWait(
            `「咕啊……啊……啊啊啊啊……好、好有效啊……${heart(1)}」`,
          );
          await era.printAndWait(`接下来，秘裂流出了破瓜之血……`);
        } else {
          await era.printAndWait(
            `「「自己献上处女」什么的、这命令是开玩笑吧……咕！」`,
          );
          await era.printAndWait(
            `${target_name}皱着眉慢慢沉下了腰。被多次使用过蜜壶的处女膜被顶破时传来一阵撕裂般的钝痛。`,
          );
          await era.printAndWait(
            `再次失去处女的${target_name}、因为感觉很复杂所以动作很笨拙。`,
          );
          await era.printAndWait(`「嗯咕……动、动就可以了吧？啊啊啊啊！」`);
        }
        return 0;
      }

      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`talent:${target}:75`) == 1 &&
        (era0(`cflag:${target}:335`) <= 8 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「啊哈嗯……魔王大人的肉棒${heart(1)} 全部、全部、是我的东西啊${heart(1)}」`,
          );
          await era.printAndWait(`${target_name}一边舔着嘴唇一边前后扭着腰。`);
          await era.printAndWait(
            `「魔王大人的肉棒${heart(1)} 最喜欢的肉棒${heart(1)} 我谁都不给啊${heart(1)}」`,
          );
          await era.printAndWait(
            `一边发出欢喜的声音一边要把${player_name}的精液全部榨出来的、${target_name}开始认真的动起了腰……`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊啊嗯我正在品味魔王大人的肉棒的味道魔王大人不要动啊${heart(1)} 啊啊嗯啊！啊哈嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的腰前后左右的扭动着，品味着龟头和子宫口一次次的接吻的快乐。`,
          );
          await era.printAndWait(
            `秘裂不停地流出爱液，彻底开发的蜜壶包裹着${player_name}的阴茎。`,
          );
          await era.printAndWait(
            `「哈啊……${heart(1)} 哈啊……${heart(1)} 肉棒好棒${heart(1)} 呀啊啊啊啊${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「啊啊啊${heart(1)} 肉棒好棒${heart(1)} 肉棒插得好舒服${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}和${target_name}的手抓在一起、蜜壶和阴茎也更加深深的联系在一起。`,
          );
          await era.printAndWait(
            `随着抽送而发出咕啾咕啾的声音，秘裂里废除的爱液打湿了两人的身体。`,
          );
          await era.printAndWait(
            `「啊哈嗯${heart(1)} 好棒！好棒啊${heart(1)} 继续插小穴啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}下流的声音回应着${player_name}的腰的激烈突刺。`,
          );
          await era.printAndWait(
            `「咦啊啊啊啊${heart(1)} 哦哦${heart(1)} 小穴小穴好舒服${heart(1)} 啊啊肉棒最棒啊${heart(1)}」`,
          );
        }
        // CFLAG:335  = 9（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 9);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`talent:${target}:75`) == 1 &&
        (era0(`cflag:${target}:335`) <= 7 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「跨在魔王大人上面……啊嗯……收下肉棒什么的${heart(1)} 我是多么幸福的人啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}高兴地跨在${player_name}身上，自己落下腰动了起来。`,
          );
          await era.printAndWait(
            `让阴茎插进蜜壶深处动着的${target_name}不断地发出淫乱的声音`,
          );
          await era.printAndWait(
            `「啊啊好幸福啊${heart(1)} 肉棒全部插进来好幸福啊${heart(1)} 啊啊好舒服啊${heart(1)}」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「啊啊哈嗯……肉棒好舒服……好舒服啊${heart(1)}」`);
          await era.printAndWait(
            `${player_name}和${target_name}像是为了共享快乐一样牵着手，挺着腰。`,
          );
          await era.printAndWait(
            `「呀嗯${heart(1)} 肉棒插到我的子宫……啊嗯！来了啊${heart(1)}」`,
          );
          await era.printAndWait(
            `被强烈快乐炙烤着的${target_name}把双手紧紧地握了回来。因那微痛感而倍感舒心的${player_name}为了追求更强的快乐而加快了动作……`,
          );
        } else {
          await era.printAndWait(
            `「啊嗯啊啊嗯啊哈啊${heart(1)} 用肉棒贯穿子宫吧！啊啊啊啊啊啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被不停的向上插着，身体就像在暴风雨的大海中被玩弄的小船一样弹跳着，发出这淫乱的声音。`,
          );
          await era.printAndWait(
            `「啊嗯${heart(1)} 啊啊嗯${heart(1)} 啊啊啊啊……${heart(1)} 继续插进来把我插死吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}像是要用最后一击将子宫击溃而扭动着腰。`,
          );
          await era.printAndWait(
            `「啊啊哦咦……死了要死了我要死了啊啊啊啊啊啊${heart(1)}」`,
          );
        }
        // CFLAG:335  = 8（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 8);
      } else if (
        era0(`talent:${target}:75`) == 1 &&
        (era0(`cflag:${target}:335`) <= 6 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「啊啊嗯啊啊……啊嗯！继续插进来！把我的小穴弄得乱七八糟的吧！」`,
          );
          await era.printAndWait(
            `${player_name}像抓缰绳一样握住${target_name}的手开始向上插着。`,
          );
          await era.printAndWait(
            `${target_name}的蜜壶笨拙的缠绕着阴茎，腰的动作越来越快了。`,
          );
          await era.printAndWait(
            `「啊啊啊……小穴好舒服！插到子宫了好舒服啊！啊啊啊哦啊啊啊啊！」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊啊啊嗯啊嗯啊哦嗯……子宫口咕噜咕噜的子宫被穿透了啊……啊啊啊哈嗯」`,
          );
          await era.printAndWait(
            `${target_name}在${player_name}上面跳着淫乱的舞蹈。`,
          );
          await era.printAndWait(
            `「啊哈好棒好舒服！小穴好舒服啊！我已经离不开这里了啊！」`,
          );
          await era.printAndWait(
            `已经完全变成性爱狂的${target_name}一边突出卑琐的台词，一边在${player_name}上面贪求着快乐……`,
          );
        } else {
          await era.printAndWait(
            `「啊哈嗯啊啊啊啊啊嗯！小穴更想要肉棒了啊！呼哇啊啊啊啊啊……」`,
          );
          await era.printAndWait(
            `${target_name}的眼神已经因情欲而彻底放松，沉溺在快乐的肉体关系里了。`,
          );
          await era.printAndWait(
            `「啊啊啊嗯啊哦……咕嗯……我不退治这个让我变得不行的肉棒可不行啊……啊啊啊！」`,
          );
          await era.printAndWait(
            `${target_name}舔了一下嘴唇，为了追求更高的快感而动起了腰……`,
          );
        }
        // CFLAG:335  = 7（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:335`) <= 5 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `顺着掌心的热度，双手撑在胸前主动摆动腰臀上下吞吐时。「哈啊哈啊……我在上面的话……就真的全部都收下了呦${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}一边舔着嘴唇一边开始前后扭动着腰。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `「魔王大人的精液全部都是我的东西${heart(1)} 一滴都不会给别人的啊${heart(1)}」`,
            );
            await era.printAndWait(
              `就那样带着陶醉的表情为了把${player_name}的精液全榨出来、${target_name}开始认真的动起了腰……`,
            );
          } else {
            await era.printAndWait(
              `「啊嗯嗯……啊哦嗯${heart(1)} 魔王大人的肉棒看起来很兴奋啊${heart(1)} 啊啊……就这样插进来吧${heart(1)}」`,
            );
          }
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊啊嗯我正在品味魔王大人的肉棒的味道魔王大人不要动啊${heart(1)} 啊啊嗯啊！啊哈嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的腰前后左右的扭动着，品味着龟头和子宫口一次次的接吻的快乐。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `秘裂不停地流出爱液，彻底开发的蜜壶包裹着${player_name}的阴茎。`,
            );
            await era.printAndWait(
              `「哈啊${heart(1)} 哈啊${heart(1)} 魔王大人觉得舒服的话什么时候射都可以哦${heart(1)} 啊啊啊啊嗯！」`,
            );
            await era.printAndWait(
              `${target_name}挑衅的笑着，${player_name}向上挺着腰、挖掘着子宫口。`,
            );
            await era.printAndWait(
              `「呀咦——？！对、对不起啊真、真的要去了的是我啊${heart(1)} 所以啊——！」`,
            );
          } else {
            await era.printAndWait(
              `「哈嗯${heart(1)} 果然……魔王大人的肉棒最棒了……呼啊啊啊啊${heart(1)}」`,
            );
          }
        } else {
          await era.printAndWait(
            `「哈嗯啊啊……啊啊啊嗯……小穴好舒服${heart(1)} 最喜欢被肉棒插了啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}和${target_name}的手抓在一起、蜜壶和阴茎也更加深深的联系在一起。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `随着抽送而发出咕啾咕啾的声音，秘裂里废除的爱液打湿了两人的身体。`,
            );
            await era.printAndWait(
              `「啊哈嗯${heart(1)} 好棒！好棒啊${heart(1)} 继续插小穴啊${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}的娇喘，${player_name}用腰的突刺回应着。`,
            );
            await era.printAndWait(
              `「啊啊啊哦嗯${heart(1)} 好棒好棒啊${heart(1)} 子宫被顶着……要变的奇怪了啊${heart(1)}」`,
            );
          } else {
            await era.printAndWait(
              `「啊啊……想要就这样一直……以后也一直……和魔王大人做爱啊……啊啊${heart(1)} 啊啊啊嗯${heart(1)}」`,
            );
          }
        }
        // CFLAG:335  = 6（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:335`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「跨在魔王大人上面明明很害羞……但是这样……啊啊啊！」`,
          );
          await era.printAndWait(
            `${target_name}虽然很害羞但还是跨在${player_name}上面自己落下了腰动了起来。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `让阴茎插进蜜壶深处动着的${target_name}不断娇喘着`,
            );
            await era.printAndWait(
              `「但是但是……明明很害羞却这么舒服啊${heart(1)} 让人停不下来啊${heart(1)}」`,
            );
          } else {
            await era.printAndWait(
              `「嗯啊……啊啊嗯！哈啊哈啊……这、这样插的话、话、是犯规的啊！啊啊啊啊！」`,
            );
          }
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「哈、呼……啊啊嗯……恩……好、好棒……啊……啊啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}和${target_name}像是为了共享快乐一样牵着手，挺着腰。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `「啊啊……啊嗯${heart(1)} 太舒服了……好像要飞起来一样${heart(1)} 呼哇啊啊啊啊${heart(1)}」`,
            );
            await era.printAndWait(
              `大概是因为相性很好${target_name}的手握了回去。感觉那个触感很舒服的${player_name}为了品味快乐而更快的动了起来……`,
            );
          } else {
            await era.printAndWait(
              `「啊嗯啊${heart(1)} 继续……继续……让我的哪里……更舒服……吧${heart(1)}」`,
            );
          }
        } else {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「啊啊啊啊……明、明明应该让我来动……哈嗯……魔王大人的动作太激烈了……咦啊呀……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被不停的向上插着，身体就像在暴风雨的大海中被玩弄的小船一样弹跳着，发出着娇喘。`,
          );

          if (era0(`abl:${target}:2`) >= 3) {
            await era.printAndWait(
              `「啊嗯${heart(1)} 啊啊嗯${heart(1)} 啊啊啊啊……${heart(1)} 我、我一直都像这样啊${heart(1)}」`,
            );
            await era.printAndWait(
              `${player_name}像是要用最后一击将子宫击溃而扭动着腰。`,
            );
            await era.printAndWait(
              `「啊啊啊咦……不、不行了！已经不行了啊${heart(1)}」`,
            );
          } else {
            await era.printAndWait(
              `「啊哈啊……已、已经不行了……这、这么激烈……啊啊……受不了了……啊啊啊嗯！」`,
            );
          }
        }
        // CFLAG:335  = 5（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (era0(`cflag:${target}:335`) <= 3 || era0('flag:7') == 2)
      ) {
        if (era0(`abl:${master}:12`) > 5) {
          await era.printAndWait(
            `「啊啊嗯啊啊……啊嗯♪ 这么插进来不、不行……不行啊啊嗯啊啊啊啊——！」`,
          );
          await era.printAndWait(
            `迎着近处的目光，双手撑在胸前主动摆动腰臀上下吞吐时，${player_name}像抓缰绳一样握住${target_name}的手开始向上插着。`,
          );
          await era.printAndWait(
            `${target_name}被开发了的蜜壶黏糊糊的缠绕着阴茎、${target_name}的腰的速度也越来越快。`,
          );
          await era.printAndWait(
            `「啊啊感觉到了啊……我……我……这么有感觉什么的……啊啊啊……啊啊哈——！」`,
          );
        } else {
          await era.printAndWait(
            `「呼哇啊啊啊啊♪……啊……才、才不是的、现在才不是有感觉……哈哦！这、这么插进来的话是不行的啊啊啊啊！」`,
          );
          await era.printAndWait(
            `伴着细碎的水声，跨坐在腰间扶住胸膛将滚烫柱身缓缓吞入时，${player_name}像抓缰绳一样握住${target_name}的手开始向上插着。`,
          );
          await era.printAndWait(
            `${target_name}被开发了的蜜壶黏糊糊的缠绕着阴茎。`,
          );
          await era.printAndWait(
            `「啊啊嗯……嗯……啊……啊啊嗯！哈啊哈啊、完、完全没感觉啊……啊！啊啊啊！开玩笑！开玩笑的啦！所以温柔一点啊！啊啊啊啊——！」`,
          );
        }
        // CFLAG:335  = 4（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:335`) <= 2 || era0('flag:7') == 2)
      ) {
        if (era0(`abl:${master}:12`) > 5) {
          await era.printAndWait(
            `「啊啊……不、不要动啊！我、我会懂的……嗯嗯、啊哈！」`,
          );
          await era.printAndWait(
            `${player_name}一抓住${target_name}的腰、${target_name}就慌忙自己动起了腰。`,
          );
          await era.printAndWait(
            `大大的屁股上下摇动着，能清楚地看到秘裂被阴茎抽送着。`,
          );
          await era.printAndWait(
            `「哈啊哈啊……啊啊不要这么盯着看啊……嗯！也不要向上顶啊！啊啊啊啊——！」`,
          );
        } else {
          await era.printAndWait(
            `「哈啊哈啊……一点点的话动一动也没关系……嗯嗯！」`,
          );
          await era.printAndWait(
            `${target_name}的腰上下动着，品味着${player_name}的阴茎。`,
          );
          await era.printAndWait(`「嗯嗯……这样会更舒服一点……啊嗯……啊哈♪」`);
          await era.printAndWait(
            `配合着腰的动作，${target_name}的嘴中稍微漏出了甜美的声音……`,
          );
        }
        // CFLAG:335  = 3（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 3);
      } else if (era0(`cflag:${target}:335`) <= 1 || era0('flag:7') == 2) {
        if (era0(`abl:${master}:12`) > 5) {
          await era.printAndWait(
            `${player_name}抓住${target_name}的腰，鼓起干劲插了进去。`,
          );
          await era.printAndWait(
            `「咦……！还、还不行……我的哪里……啊啊不行啊……嗯啊啊嗯啊咦……！」`,
          );
          await era.printAndWait(
            `${target_name}因为蜜壶深处被插入而颤抖着腰。`,
          );
          await era.printAndWait(
            `「啊啊嗯！不、不要动……只、只是插进来的话……咦……咦——！」`,
          );
        } else {
          await era.printAndWait(
            `「呼……呼……来吧，好好动起来吧……你是想让我陷落对吧？」`,
          );
          await era.printAndWait(
            `${target_name}坐在${player_name}上面带着余裕一边舔着嘴唇一边俯视着。`,
          );
          await era.printAndWait(
            `${player_name}抓住${target_name}的腰开始向上插着。`,
          );
          await era.printAndWait(
            `「啊嗯啊啊嗯……来吧来吧，加油吧……啊嗯……啊啊嗯！」`,
          );
        }
        // CFLAG:335  = 2（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 35) {
    if (era0(`cflag:${target}:336`) == 0 && allow_legacy_resist_first(target)) {
      if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `「哈啊哈啊……我会把你的身体洗干净的……请稍微老实一点吧」`,
        );
        await era.printAndWait(`「啊啊、连一条毛巾都不让我用……好下流啊……」`);
      } else {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「明明难得洗一次澡，还要把你洗干净什么的……」`);
        await era.printAndWait(`「啊嗯……不、不要碰我的身体啊！」`);
      }
      // CFLAG:TARGET:336  = 1（变量语义：CFLAG 族，TARGET:336）
      era.set(`cflag:${target}:336`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:336`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「嗯……啊嗯……啊呼……魔王大人……想要射的话就这样满满的射出来也没关系哦……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}的丰满的大腿沾满泡沫，夹着${player_name}的阴茎。`,
        );
        await era.printAndWait(
          `「这里的话不管变得多脏我都会立刻洗干净的……所以……呐……${heart(1)}」`,
        );
        // CFLAG:336  = 5（变量语义：CFLAG 族，336）
        era.set(`cflag:${target}:336`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:336`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊……我会把魔王大人的身体全部洗干净的……您不动手也可以哦？」`,
        );
        await era.printAndWait(
          `${target_name}那丰满的身体擦洗着${player_name}、确实是包括边边角角把身体全部都洗干净了。`,
        );
        await era.printAndWait(
          `「让人停不下来啊……我最幸福的时刻就是奉仕魔王大人的时候啊${heart(1)}」`,
        );
        // CFLAG:336  = 4（变量语义：CFLAG 族，336）
        era.set(`cflag:${target}:336`, 4);
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:336`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「这里也是不洗干净不行吧……也不要用那种下流的表情笑啊！」`,
        );
        await era.printAndWait(
          `${target_name}一边抱怨着，一边用满是肥皂泡的手爱抚着${player_name}………`,
        );
        // CFLAG:336  = 3（变量语义：CFLAG 族，336）
        era.set(`cflag:${target}:336`, 3);
      } else if (era0(`cflag:${target}:336`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「来、好好的把手伸出来……哈啊哈啊……嗯……呼……唔……」`);
        await era.printAndWait(
          `${target_name}大概是因为洗澡的热气而身体发烫，漏出了灼热的吐息……`,
        );
        // CFLAG:336  = 2（变量语义：CFLAG 族，336）
        era.set(`cflag:${target}:336`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 36) {
    if (era0(`cflag:${target}:337`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        if (era0(`abl:${target}:3`) >= 3) {
          await era.printAndWait(
            `「呜……自己跨坐在上面用屁股把肉棒吞到底了……哈啊哈啊……魔王大人的肉棒……让我的肛门好舒服啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}下流的扭动着腰，贪求着肛门被侵犯的快感。`,
          );
          await era.printAndWait(
            `「啊哈嗯……啊啊啊……咦……果然肛门里还是要插肉棒啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}一边喘息着一边继续上下动着腰……`,
          );
        } else {
          await era.printAndWait(
            `「呀……顺着体重坐下来的时候直肠深处都被顶开了……哈啊哈啊……魔王大人的肉棒……让我的肛门好舒服啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}微微一笑沉下了腰、未开发的肛门将${player_name}的阴茎埋了进去。`,
          );
          await era.printAndWait(`「啊啊……好厉害……好、好紧……好紧啊……啊啊啊啊！」`);
          await era.printAndWait(`${target_name}的肛门被扩张到了极限……`);
        }
      } else if (era0(`talent:${target}:85`) == 1) {
        if (era0(`abl:${target}:3`) >= 3) {
          await era.printAndWait(
            `「啊啊……请好好感受我的肛门吧${heart(1)}……啊啊啊嗯啊哈${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}开发完成的肛门轻易地接受了${player_name}的阴茎。`,
          );
          await era.printAndWait(
            `神情满是陶醉的${target_name}腰肢一被抓住，就露出了满是期待的表情。`,
          );
          await era.printAndWait(
            `「嗯……插、插进来了……魔王大人请把我的屁股弄得乱七八糟的吧，快要在这后穴主动吞吐里失神了${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「啊啊……请好好感受我的肛门吧${heart(1)}……啊啊啊嗯啊哈${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}未开发的肛门接受着${player_name}的阴茎。`,
          );
          await era.printAndWait(
            `温柔的抚摸着一脸痛苦的样子${target_name}的腰、${target_name}突然笑了起来。`,
          );
          await era.printAndWait(`「啊啊……没必要这样关心我……啊啊啊啊哈嗯！」`);
        }
      } else {
        if (era0(`abl:${target}:3`) >= 3) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「啊啊……屁股被这么简单就插进来了什么的……啊啊啊……嗯嗯唔——！」`,
          );
          await era.printAndWait(
            `${target_name}的开发完成的肛门轻易接受并紧紧包裹着${player_name}的阴茎。`,
          );
          await era.printAndWait(`「哈啊哈啊……要动起来了……啊啊……啊咕」`);
        } else {
          await era.printAndWait(
            `「咕呼……让我自己插进屁股里什么的……咕唔！不、不要开玩笑啊！」`,
          );
          await era.printAndWait(
            `${target_name}的未开发的肛门紧紧包裹着${player_name}的阴茎。`,
          );
          await era.printAndWait(`「啊……啊啊……这样的话、动、动不了了……」`);
        }
      }
      // CFLAG:TARGET:337  = 1（变量语义：CFLAG 族，TARGET:337）
      era.set(`cflag:${target}:337`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:337`) <= 6 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「啊啊嗯${heart(1)} 肉棒好舒服啊${heart(1)} 肛门要融化了啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}下流的扭动着腰，贪求着肛门被侵犯的快感。`,
          );
          await era.printAndWait(
            `「啊嗯啊啊嗯${heart(1)} 我也要动起来了啊……啊啊啊啊～！」`,
          );
          await era.printAndWait(`${target_name}一边喘息着一边上下动着腰……`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `${player_name}抓住${target_name}的腰开始向上顶着。`,
          );
          await era.printAndWait(
            `「嗯呼……肛门太舒服了……啊嗯${heart(1)} 这么插的话会从肛门里面敲到子宫啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的腰不停的上下动着，扭动着身体发出着娇喘。`,
          );
          await era.printAndWait(
            `「啊啊${heart(1)} 啊啊嗯${heart(1)} 肛门好棒${heart(1)} 最喜欢肛交了啊${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「呼哇啊啊啊……肛门要融化了……嗯啊嗯啊哈嗯${heart(1)} 啊啊啊停不下来了最棒了啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}一边浮现出淫乱的笑容一边在${player_name}的腰，上面跳着淫乱的舞蹈。`,
          );
          await era.printAndWait(
            `「啊哈嗯${heart(1)} 继续……继续侵犯吧……把肛门弄得乱七八糟的吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}因为那诱惑性的姿态而舔了舔嘴唇，更激烈的挺着腰侵犯着肛门……`,
          );
        }
        // CFLAG:337  = 7（变量语义：CFLAG 族，337）
        era.set(`cflag:${target}:337`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:337`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「啊啊……还、还是……很紧呢……嗯啊嗯${heart(1)}」`);
        await era.printAndWait(
          `${target_name}虽然一脸痛苦、但未开发的肛门还是埋下了${player_name}的阴茎。`,
        );
        await era.printAndWait(`「嗯！……过、果然……魔王大人的肉棒……啊啊哈！」`);
        await era.printAndWait(`${target_name}的肛门被扩张到了极限……`);
        // CFLAG:337  = 6（变量语义：CFLAG 族，337）
        era.set(`cflag:${target}:337`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:337`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「啊啊……请好好感受我的肛门吧${heart(1)}……啊啊啊嗯啊哈${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}开发完成的肛门轻易地接受了${player_name}的阴茎。`,
          );
          await era.printAndWait(
            `神情满是陶醉的${target_name}腰肢一被抓住，就露出了满是期待的表情。`,
          );
          await era.printAndWait(
            `「嗯……插、插进来了……魔王大人请把我的屁股弄得乱七八糟的吧，身体已记住这骑在上方肛交的滋味了${heart(1)}」`,
          );
          await era.printAndWait(`她正等着，连腰都自己抬了起来。`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊啊哈${heart(1)} 好舒服啊……好舒服啊啊嗯啊哈嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的肛门把${player_name}的阴茎直到根部都吞了进去。`,
          );
          await era.printAndWait(
            `一边享受着秘裂因为快感而漏出爱液的淫靡的光景、${player_name}一边挺着腰。`,
          );
          await era.printAndWait(
            `「啊啊啊啊嗯${heart(1)} 明、明明应该让我来动……嗯啊嗯咦${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「肛门这么有感觉什么的${heart(1)} 我、我……啊啊嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `在安静的室内，双手撑在身前用后穴包裹着火热阳物上下摇晃时，${player_name}像抓缰绳一样握住${target_name}的手、腰反复的激烈向上抽送着。`,
          );
          await era.printAndWait(
            `「啊哈啊啊嗯啊啊……咦、再、再继续的话……啊啊啊啊嗯……要、要融化了啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的完成开发的肛门随着被插而不停地包裹着${player_name}的阴茎……`,
          );
        }
        // CFLAG:337  = 5（变量语义：CFLAG 族，337）
        era.set(`cflag:${target}:337`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:337`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「肛门里……被魔王大人填满了……${heart(1)} 啊嗯好紧！」`,
        );
        await era.printAndWait(
          `${target_name}未开发的肛门接受着${player_name}的阴茎。`,
        );
        await era.printAndWait(
          `温柔的抚摸着一脸痛苦的样子${target_name}的腰、${target_name}突然笑了起来。`,
        );
        await era.printAndWait(`「啊啊……没必要这样关心我……啊啊啊啊哈嗯！」`);
        // CFLAG:337  = 4（变量语义：CFLAG 族，337）
        era.set(`cflag:${target}:337`, 4);
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:337`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「嗯啊嗯啊啊！我、我的肛门……这么呀啊……啊啊啊！」`,
        );
        await era.printAndWait(
          `${target_name}的开发完成的肛门轻易接受并紧紧包裹着${player_name}的阴茎。`,
        );
        await era.printAndWait(
          `${player_name}抓住${target_name}的腰开始不停的向上插着。`,
        );
        await era.printAndWait(
          `「啊啊啊啊！不行……不行……这么做的话我……我……啊啊哈啊！」`,
        );
        // CFLAG:337  = 3（变量语义：CFLAG 族，337）
        era.set(`cflag:${target}:337`, 3);
      } else if (era0(`cflag:${target}:337`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「啊咕……好、好紧啊……不、不要太激烈的动啊……啊啊啊！」`,
        );
        await era.printAndWait(
          `${target_name}的未开发的肛门紧紧包裹着${player_name}的阴茎。`,
        );
        await era.printAndWait(`「哈咕！不、不要这么插啊！啊啊啊啊——！」`);
        // CFLAG:337  = 2（变量语义：CFLAG 族，337）
        era.set(`cflag:${target}:337`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 37) {
    if (era0(`cflag:${target}:338`) == 0 && allow_legacy_resist_first(target)) {
      if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `「啊啊……屈辱啊这样……但是……不能抗命……嗯啾……啾……啾……」`,
        );
        await era.printAndWait(
          `${target_name}虽然屈辱的留下了眼泪，还是用舌头舔在${player_name}的肛门上……`,
        );
      } else {
        await era.printAndWait(
          `「啊啊……好恶心……好恶心啊……嗯……嗯啊……啾……嗯……嗯咕……」`,
        );
        await era.printAndWait(
          `${target_name}一边流着屈辱的泪水一边舔着${player_name}的肛门……`,
        );
      }
      // CFLAG:TARGET:338  = 1（变量语义：CFLAG 族，TARGET:338）
      era.set(`cflag:${target}:338`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:338`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊哈啊……可以舔魔王大人的屁股什么的${heart(1)} 嗯啾啾啪啾啾嗯唔啾${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}故意发出着下流的声音，舔着${player_name}的肛门。`,
        );
        await era.printAndWait(
          `「啊哈啊啊……这样肛门奉仕……我的身体也发热变得奇怪起来了${heart(1)} 嗯啾啾嗯啾嗯啾♪」`,
        );
        // CFLAG:338  = 5（变量语义：CFLAG 族，338）
        era.set(`cflag:${target}:338`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:338`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊嗯……把脸埋在屁股中间用舌尖侍奉的话……哈啊哈啊……魔王大人的屁股……真美味啊……嗯啾啾嗯啾啾啾${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}一边流下着唾液一边用舌头像钻头一样钻进${player_name}的肛门。`,
        );
        await era.printAndWait(`「嗯咕……嗯啾啾啾啪……啾咕啾啾……${heart(1)}」`);
        // CFLAG:338  = 4（变量语义：CFLAG 族，338）
        era.set(`cflag:${target}:338`, 4);
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:338`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「哈啊哈啊……嗯啾……啾……啾……不继续……是不行的吧……嗯啾……啾」`,
        );
        await era.printAndWait(
          `${target_name}虽然感觉很屈辱但还是继续奉仕着${player_name}的肛门……`,
        );
        // CFLAG:338  = 3（变量语义：CFLAG 族，338）
        era.set(`cflag:${target}:338`, 3);
      } else if (era0(`cflag:${target}:338`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「已……已经受不了了……嗯啾……啾……啾……」`);
        await era.printAndWait(
          `${target_name}一边流着屈辱的泪水一边舔着${player_name}的肛门……`,
        );
        // CFLAG:338  = 2（变量语义：CFLAG 族，338）
        era.set(`cflag:${target}:338`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 40) {
    if (era0(`cflag:${target}:341`) == 0 && allow_legacy_resist_first(target)) {
      await era.printAndWait(
        `${maybe_opener('shoulder', target, 0.15)}「啊呀？！快、快停下！这种用来对付小孩子的恶作剧的教育方式！啊呀！咦！」`,
      );
      // CFLAG:TARGET:341  = 1（变量语义：CFLAG 族，TARGET:341）
      era.set(`cflag:${target}:341`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:341`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊咦……啊嗯！啊啊啊！继续……继续打我的屁股吧${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}每次被打屁股都左右摇动着腰，爱液咕噜咕噜的往外冒着。`,
        );
        await era.printAndWait(
          `「被魔王大人欺负的受不了了……啊啊继续虐待我吧……${heart(1)}」`,
        );
        // CFLAG:TARGET:341  = 5（变量语义：CFLAG 族，TARGET:341）
        era.set(`cflag:${target}:341`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:341`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊……我是魔王大人的东西……所以请疼爱我的……嗯！啊嗯！屁股吧${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}每次被打屁股都会左右摇动诱惑着${player_name}。`,
        );
        await era.printAndWait(
          `「啊嗯！咦！啊哈！啊啊啊啊啊啊……让人停不下来啊${heart(1)}」`,
        );
        // CFLAG:TARGET:341  = 4（变量语义：CFLAG 族，TARGET:341）
        era.set(`cflag:${target}:341`, 4);
      } else if (
        era0(`mark:${target}:0`) == 3 &&
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:341`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊！啊嗯！咦咦——！求你了！求你原谅我吧！啊咦咦咦咦咦咦！」`,
        );
        await era.printAndWait(
          `${target_name}就那样双手被按住，一次次的打着屁股，发出着悲鸣。`,
        );
        await era.printAndWait(`想要逃走但还是无法从${player_name}哪里逃开……`);
        // CFLAG:TARGET:341  = 3（变量语义：CFLAG 族，TARGET:341）
        era.set(`cflag:${target}:341`, 3);
      } else if (era0(`cflag:${target}:341`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「不！不要！快停下啊！咦！阿姨！我又不是小孩子啊！」`,
        );
        await era.printAndWait(`${target_name}的屁股被打得通红通红的……`);
        // CFLAG:TARGET:341  = 2（变量语义：CFLAG 族，TARGET:341）
        era.set(`cflag:${target}:341`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 41) {
    if (era0(`cflag:${target}:342`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「啊嗯……啊啊啊！我、我……不要这么痛啊！咦嗯！啊啊啊啊！」`,
        );
        await era.printAndWait(
          `${target_name}随着被鞭打而抱着身子拼死躲避着……`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「啊啊……如果魔王大人想这么做的话……我会老实的接受鞭打的……」`,
        );
        await era.printAndWait(
          `${target_name}带着好像放弃了什么的感觉接受着鞭打……`,
        );
      } else {
        await era.printAndWait(
          `「啊啊啊！咦！不、不要啊！这样的话会留下伤痕……啊呀啊啊啊啊啊！」`,
        );
        await era.printAndWait(`${target_name}随着被鞭打而发出了悲鸣……`);
      }
      // CFLAG:TARGET:342  = 1（变量语义：CFLAG 族，TARGET:342）
      era.set(`cflag:${target}:342`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (era0(`cflag:${target}:342`) <= 8 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「呼哇啊啊……让人停不下来啊……魔王大人的鞭子……啊嗯……这么有感觉什么的……啊啊……咦${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}因为被鞭打，股间垂下了爱液……`);
        // CFLAG:TARGET:342  = 9（变量语义：CFLAG 族，TARGET:342）
        era.set(`cflag:${target}:342`, 9);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:342`) <= 7 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊……总感觉被鞭子欺负……的感觉变得舒服起来了……啊嗯啊咦……咦——！」`,
        );
        await era.printAndWait(`${target_name}被鞭打而发出了像是娇喘的悲鸣……`);
        // CFLAG:TARGET:342  = 8（变量语义：CFLAG 族，TARGET:342）
        era.set(`cflag:${target}:342`, 8);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:342`) <= 6 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊嗯……啊啊啊！我、我……不要这么痛啊！咦嗯！啊啊啊啊！」`,
        );
        await era.printAndWait(
          `${target_name}随着被鞭打而抱着身子拼死躲避着……`,
        );
        // CFLAG:TARGET:342  = 7（变量语义：CFLAG 族，TARGET:342）
        era.set(`cflag:${target}:342`, 7);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (era0(`cflag:${target}:342`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「继续……继续鞭打我吧……啊啊……这就是魔王大人的爱呢……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}就那样带着恍惚的表情继续接受着${player_name}的鞭子……`,
        );
        // CFLAG:TARGET:342  = 6（变量语义：CFLAG 族，TARGET:342）
        era.set(`cflag:${target}:342`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:342`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊哈……啊嗯……咕……我慢慢理解了被魔王大人鞭打的快感了……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}微微一笑，继续接受着${player_name}的鞭子……`,
        );
        // CFLAG:TARGET:342  = 5（变量语义：CFLAG 族，TARGET:342）
        era.set(`cflag:${target}:342`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:342`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊……如果魔王大人想这么做的话……我会老实的接受鞭打的……」`,
        );
        await era.printAndWait(
          `${target_name}带着好像放弃了什么的感觉接受着鞭打……`,
        );
        // CFLAG:TARGET:342  = 4（变量语义：CFLAG 族，TARGET:342）
        era.set(`cflag:${target}:342`, 4);
      } else if (
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:342`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「被……鞭打的地方一阵一阵的发痛……嗯……我……要变的奇怪了……啊啊啊！」`,
        );
        await era.printAndWait(
          `${target_name}好像理解了被鞭打的快感、${player_name}的手也开始发烫……`,
        );
        // CFLAG:TARGET:342  = 3（变量语义：CFLAG 族，TARGET:342）
        era.set(`cflag:${target}:342`, 3);
      } else if (era0(`cflag:${target}:335`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「求你了……停下……快停下……被鞭子打了的话就没法躺着睡觉了……啊咕咦咦——！」`,
        );
        await era.printAndWait(
          `${player_name}无视${target_name}的祈求，毫不留情的又追加了一击……`,
        );
        // CFLAG:TARGET:342  = 2（变量语义：CFLAG 族，TARGET:342）
        era.set(`cflag:${target}:342`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 42) {
    if (era0(`cflag:${target}:343`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「啊啊！不、不行啊！虽说用我让你来变舒服的做什么都可以……这、这么痛的……咦——！」`,
        );
        await era.printAndWait(`${target_name}随着被针刺着而发出着悲鸣……`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「嗯咕……魔王大人想要的话……不管怎么伤害我的身体都没关系……」`,
        );
        await era.printAndWait(`${target_name}带着放弃了的表情低语着……`);
      } else {
        await era.printAndWait(`「这、这样犯规了啊！不、不不啊啊啊啊！」`);
        await era.printAndWait(
          `${target_name}只是被针轻轻的扎了一下就发出了悲鸣……`,
        );
      }
      // CFLAG:TARGET:343  = 1（变量语义：CFLAG 族，TARGET:343）
      era.set(`cflag:${target}:343`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (era0(`cflag:${target}:343`) <= 8 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊嗯……针尖刺进去的瞬间整个人都像过电一样麻了……哈啊哈啊……魔王大人……继续用针刺我吧……啊啊……啊啊啊……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}好像觉醒了被${player_name}用针刺的快感……`,
        );
        // CFLAG:TARGET:343  = 9（变量语义：CFLAG 族，TARGET:343）
        era.set(`cflag:${target}:343`, 9);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:343`) <= 7 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「啊咕！我的肌肤上这种伤……啊啊啊啊！啊咕嗯……啊呜——！」`,
        );
        await era.printAndWait(`${target_name}随着针刺而扭动着身体发出悲鸣……`);
        // CFLAG:TARGET:343  = 8（变量语义：CFLAG 族，TARGET:343）
        era.set(`cflag:${target}:343`, 8);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:343`) <= 6 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊！啊啊啊！这、这么……疼的不要啊！咦咕啊啊啊啊啊！」`,
        );
        await era.printAndWait(
          `${target_name}因为针刺而发出着悲鸣。好像就快要失禁了……`,
        );
        // CFLAG:TARGET:343  = 7（变量语义：CFLAG 族，TARGET:343）
        era.set(`cflag:${target}:343`, 7);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (era0(`cflag:${target}:343`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「哦哦哦哦……继续……继续扎我……感觉到了魔王大人深深的爱了……啊啊啊啊${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}的身体被数根针插着，流着血、但是那个姿态的${target_name}也很美……`,
        );
        // CFLAG:TARGET:343  = 6（变量语义：CFLAG 族，TARGET:343）
        era.set(`cflag:${target}:343`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:343`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊……哈啊哈啊……继续……继续刺伤我吧……啊……咦咦——！」`,
        );
        await era.printAndWait(`${target_name}随着被针刺而发出着娇喘……`);
        // CFLAG:TARGET:343  = 5（变量语义：CFLAG 族，TARGET:343）
        era.set(`cflag:${target}:343`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:343`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊……在我的身体上……咦！留下魔王大人的伤痕……印记吧……啊咦——！」`,
        );
        await era.printAndWait(`${target_name}随着被针刺而发出着悲鸣……`);
        // CFLAG:TARGET:343  = 4（变量语义：CFLAG 族，TARGET:343）
        era.set(`cflag:${target}:343`, 4);
      } else if (
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:343`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「嗯啊啊！……不……不要……疼！啊啊……哈……嗯啊……啊啊……嗯啊啊啊嗯！」`,
        );
        await era.printAndWait(
          `${target_name}虽然因为针刺而发出着悲鸣，但有时也会听见妖艳的声音……`,
        );
        // CFLAG:TARGET:343  = 3（变量语义：CFLAG 族，TARGET:343）
        era.set(`cflag:${target}:343`, 3);
      } else if (era0(`cflag:${target}:343`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「啊啊！咦！饶、饶……饶了我吧……啊啊啊啊啊！」`);
        await era.printAndWait(`${target_name}随着被针刺着而发出着悲鸣……`);
        // CFLAG:TARGET:343  = 2（变量语义：CFLAG 族，TARGET:343）
        era.set(`cflag:${target}:343`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 43 && era0(`tequip:${target}:43`)) {
    if (era0(`cflag:${target}:344`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「呵呵呵……是想把眼睛看不见的我弄得乱七八糟的呢……♪」`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「啊啊……这样让我觉得很不安……请不要放开我的手啊……」`,
        );
      } else {
        await era.printAndWait(
          `「眼罩……呢、不喜欢这样啊、不会就这样把我吊起来吧？」`,
        );
      }
      // CFLAG:TARGET:344  = 1（变量语义：CFLAG 族，TARGET:344）
      era.set(`cflag:${target}:344`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (era0(`cflag:${target}:344`) <= 8 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「啊啊……我……只是戴上眼罩而已……就这么……兴奋……啊啊啊啊${heart(1)}」`,
        );
        // CFLAG:TARGET:344  = 9（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 9);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:344`) <= 7 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「哈啊哈啊……让人心跳不已停不下来啊……♪」`);
        // CFLAG:TARGET:344  = 8（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 8);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:344`) <= 6 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「呵呵呵、要怎样让我高兴呢……？」`);
        // CFLAG:TARGET:344  = 7（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 7);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (era0(`cflag:${target}:344`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「把眼睛看不见的我……弄得乱七八糟的吧……♪」`);
        // CFLAG:TARGET:344  = 6（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:344`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊……什么都看不见就这样被你随意玩弄……让人停不下来啊……」`,
        );
        // CFLAG:TARGET:344  = 5（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:344`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「是的……我不管被魔王大人都可以……」`);
        // CFLAG:TARGET:344  = 4（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 4);
      } else if (
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:344`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「到底要对眼睛看不见的我……做什么事呢……」`);
        // CFLAG:TARGET:344  = 3（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 3);
      } else if (era0(`cflag:${target}:344`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「有点害怕……」`);
        // CFLAG:TARGET:344  = 2（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 2);
      }
      return 0;
    }
  } else if (era_flag.selectcom == 43 && era0(`tequip:${target}:43`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (era0(`cflag:${target}:380`) < 3 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「呵呵呵、已经非常兴奋了……♪」`);
      // CFLAG:380  = 3（变量语义：CFLAG 族，380）
      era.set(`cflag:${target}:380`, 3);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:380`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        `「啊啊……明明继续就那样眼睛被遮住着被魔王大人抱就好了……」`,
      );
      // CFLAG:380  = 2（变量语义：CFLAG 族，380）
      era.set(`cflag:${target}:380`, 2);
    } else if (era0(`cflag:${target}:380`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(`「呼……什、什么事都没有」`);
      // CFLAG:380  = 1（变量语义：CFLAG 族，380）
      era.set(`cflag:${target}:380`, 1);
    }
    return 0;
  }

  if (era_flag.selectcom == 44 && era0(`tequip:${target}:44`)) {
    if (era0(`cflag:${target}:345`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「呵呵呵、就这样自由被夺取着侵犯……这么常见的固定的模式让人停不下来啊……♪」`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「啊啊……这样让我感觉我变成壳魔王大人的东西……让人停不下来啊……」`,
        );
      } else {
        await era.printAndWait(`「啊啊！因为会留下痕迹所以不要绑的太近啊！」`);
      }
      // CFLAG:TARGET:345  = 1（变量语义：CFLAG 族，TARGET:345）
      era.set(`cflag:${target}:345`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (era0(`cflag:${target}:345`) <= 8 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「啊啊……啊啊啊……我的绳化妆……请继续看吧……哈啊哈啊……这是为了被侵犯而化的妆……${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}已经完全陷入发情状态了……`);
        // CFLAG:TARGET:345  = 9（变量语义：CFLAG 族，TARGET:345）
        era.set(`cflag:${target}:345`, 9);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:345`) <= 7 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊……被绑着……感觉子宫在抽动……啊啊……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}因为被绳子紧紧地束缚着而发出着娇喘……`,
        );
        // CFLAG:TARGET:345  = 8（变量语义：CFLAG 族，TARGET:345）
        era.set(`cflag:${target}:345`, 8);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:345`) <= 6 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊……请激烈的侵犯被绑住的我吧……嗯……啊啊${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}因为被绳子绑住而发出灼热的吐息……`,
        );
        // CFLAG:TARGET:345  = 7（变量语义：CFLAG 族，TARGET:345）
        era.set(`cflag:${target}:345`, 7);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (era0(`cflag:${target}:345`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊……只是这样被绑着而已我……就这么舒服了……啊啊……啊啊啊啊……」`,
        );
        await era.printAndWait(`${target_name}已经完全陷入发情状态了……`);
        // CFLAG:TARGET:345  = 6（变量语义：CFLAG 族，TARGET:345）
        era.set(`cflag:${target}:345`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:345`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「是的……再紧点……绑的再紧点吧……啊……啊啊啊……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}因为被绳子紧紧地束缚着而发出着娇喘……`,
        );
        // CFLAG:TARGET:345  = 5（变量语义：CFLAG 族，TARGET:345）
        era.set(`cflag:${target}:345`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:345`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊啊……不止我的心，连身体也困住什么的……啊啊……啊啊啊啊……」`,
        );
        await era.printAndWait(`${target_name}因为被绳子绑住而陶醉着……`);
        // CFLAG:TARGET:345  = 4（变量语义：CFLAG 族，TARGET:345）
        era.set(`cflag:${target}:345`, 4);
      } else if (
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:345`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「啊啊……嗯……哈啊哈啊……这么紧……啊……啊啊！」`);
        await era.printAndWait(`${target_name}因为被绳子穿过，束缚而喘息着……`);
        // CFLAG:TARGET:345  = 3（变量语义：CFLAG 族，TARGET:345）
        era.set(`cflag:${target}:345`, 3);
      } else if (era0(`cflag:${target}:345`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「啊咕……已、已经够紧了……所以不要再紧……咦！」`);
        await era.printAndWait(
          `${target_name}被紧紧地束缚着，漏出了痛苦的喘息……`,
        );
        // CFLAG:TARGET:345  = 2（变量语义：CFLAG 族，TARGET:345）
        era.set(`cflag:${target}:345`, 2);
      }
      return 0;
    }
  } else if (era_flag.selectcom == 44 && era0(`tequip:${target}:44`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (era0(`cflag:${target}:385`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「明明就那样被绑住被放置也很不错呢……呵呵呵」`);
      await era.printAndWait(`${target_name}眯着眼睛陶醉的笑着……`);
      // CFLAG:385  = 2（变量语义：CFLAG 族，385）
      era.set(`cflag:${target}:385`, 2);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:385`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「对我的束缚已经够了吗……？」`);
      await era.printAndWait(`${target_name}好像还没玩够……`);
      // CFLAG:385  = 2（变量语义：CFLAG 族，385）
      era.set(`cflag:${target}:385`, 2);
    } else if (era0(`cflag:${target}:385`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(`「啊啊……果然留下痕迹了啊……」`);
      await era.printAndWait(`${target_name}拼命的抚摸着被束缚的痕迹……`);
      // CFLAG:385  = 1（变量语义：CFLAG 族，385）
      era.set(`cflag:${target}:385`, 1);
    }
    return 0;
  }

  if (era_flag.selectcom == 45 && era0(`tequip:${target}:45`)) {
    if (era0(`cflag:${target}:346`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「不想听见我的喘息声吗……？啊……嗯……嗯咕……」`);
        // 同一行输出：无后缀 PRINTFORM 不换行，末行 PRINTW
        // 才收行；ELSE 支是同一行的另一支，前缀提到语句外共用（#621）
        const mouth_front_5105 = `${target_name}因为嘴被塞住而稍稍不满的`;
        if (era0(`tequip:${target}:43`)) {
          await era.printAndWait(
            `${target_name}因为嘴被塞住而稍稍不满的动了起来……`,
          );
        } else {
          await era.printAndWait(
            mouth_front_5105 + `用眼睛凝视着${player_name}………`,
          );
        }
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「啊啊……请更多的拘束我吧……嗯……嗯咕……嗯呼呼……♪」`);
        // 同型（ELSE 支）
        const mouth_front_5114 = `${target_name}好像期待着什么就那样`;
        if (era0(`tequip:${target}:43`)) {
          await era.printAndWait(
            `${target_name}好像期待着什么就那样动了起来……`,
          );
        } else {
          await era.printAndWait(
            mouth_front_5114 + `用眼睛凝视着${player_name}………`,
          );
        }
      } else {
        await era.printAndWait(
          `「不、不要啊……这个好像其他人也用过……嗯！嗯咕……！」`,
        );
        // 同型（ELSE 支）
        const mouth_front_5123 = `${target_name}的嘴被口枷塞住，`;
        if (era0(`tequip:${target}:43`)) {
          await era.printAndWait(`${target_name}的嘴被口枷塞住，左右摇着头……`);
        } else {
          await era.printAndWait(mouth_front_5123 + `瞪着${player_name}………`);
        }
      }
      // CFLAG:TARGET:346  = 1（变量语义：CFLAG 族，TARGET:346）
      era.set(`cflag:${target}:346`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (era0(`cflag:${target}:346`) <= 8 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「哈啊哈啊……戴上口枷变的呼吸苦难……非常舒服啊……${heart(1)} 嗯……嗯咕……」`,
        );
        await era.printAndWait(
          `${target_name}一被带上口枷就露出了陶醉的表情……`,
        );
        // CFLAG:TARGET:346  = 9（变量语义：CFLAG 族，TARGET:346）
        era.set(`cflag:${target}:346`, 9);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:346`) <= 7 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「嗯啊……我说不定……喜欢上被戴上口枷了♪ 嗯……嗯咕……」`,
        );
        await era.printAndWait(
          `${target_name}一被带上口枷就露出了陶醉的表情……`,
        );
        // CFLAG:TARGET:346  = 8（变量语义：CFLAG 族，TARGET:346）
        era.set(`cflag:${target}:346`, 8);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:346`) <= 6 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「虽然我的喘息声音可能确实有点大……嗯咕……」`);
        // 同型（ELSE 支）
        const mouth_front_5147 = `${target_name}因为嘴被塞住而稍稍不满的`;
        if (era0(`tequip:${target}:43`)) {
          await era.printAndWait(
            `${target_name}因为嘴被塞住而稍稍不满的动了起来……`,
          );
        } else {
          await era.printAndWait(
            mouth_front_5147 + `用眼睛凝视着${player_name}………`,
          );
        }
        // CFLAG:TARGET:346  = 7（变量语义：CFLAG 族，TARGET:346）
        era.set(`cflag:${target}:346`, 7);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (era0(`cflag:${target}:346`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「连我说话……都需要魔王大人的许可呢……好棒……嗯……嗯咕……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}一被带上口枷就露出了陶醉的表情……`,
        );
        // CFLAG:TARGET:346  = 6（变量语义：CFLAG 族，TARGET:346）
        era.set(`cflag:${target}:346`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:346`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「哈啊哈啊……喘不过气让人停不下来啊……嗯咕……嗯～♪」`,
        );
        await era.printAndWait(
          `${target_name}一被带上口枷就露出了陶醉的表情……`,
        );
        // CFLAG:TARGET:346  = 5（变量语义：CFLAG 族，TARGET:346）
        era.set(`cflag:${target}:346`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:346`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「啊啊……我的嘴被塞住了♪……嗯……嗯咕……♪」`);
        // 同型（ELSE 支）
        const mouth_front_5167 = `${target_name}好像期待着什么就那样`;
        if (era0(`tequip:${target}:43`)) {
          await era.printAndWait(
            `${target_name}好像期待着什么就那样动了起来……`,
          );
        } else {
          await era.printAndWait(
            mouth_front_5167 + `用眼睛凝视着${player_name}………`,
          );
        }
        // CFLAG:TARGET:346  = 4（变量语义：CFLAG 族，TARGET:346）
        era.set(`cflag:${target}:346`, 4);
      } else if (
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:346`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「啊咕……嗯……嗯咕……嗯……额呼……」`);
        await era.printAndWait(
          `${target_name}一被带上口枷就露出了陶醉的表情……`,
        );
        // CFLAG:TARGET:346  = 3（变量语义：CFLAG 族，TARGET:346）
        era.set(`cflag:${target}:346`, 3);
      } else if (era0(`cflag:${target}:346`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「啊咕……嗯……嗯咕……嗯……嗯嗯！」`);
        // 同型（ELSE 支）
        const mouth_front_5182 = `${target_name}的嘴被口枷塞住`;
        if (era0(`tequip:${target}:43`)) {
          await era.printAndWait(`${target_name}的嘴被口枷塞住左右摇着头……`);
        } else {
          await era.printAndWait(mouth_front_5182 + `瞪着${player_name}………`);
        }
        // CFLAG:TARGET:346  = 2（变量语义：CFLAG 族，TARGET:346）
        era.set(`cflag:${target}:346`, 2);
      }
      return 0;
    }
  } else if (era_flag.selectcom == 45 && era0(`tequip:${target}:45`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (era0(`cflag:${target}:386`) < 3 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「哈呼……啊、这么多口水……好害羞啊……」`);
      // CFLAG:386  = 3（变量语义：CFLAG 族，386）
      era.set(`cflag:${target}:386`, 3);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:386`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「嗯啊啊……咳咳咳……对、对不起、我没关系的……」`);
      // CFLAG:386  = 2（变量语义：CFLAG 族，386）
      era.set(`cflag:${target}:386`, 2);
    } else if (era0(`cflag:${target}:386`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(`「咕哈……哈啊哈啊……再、再也不要这样了……」`);
      // CFLAG:386  = 1（变量语义：CFLAG 族，386）
      era.set(`cflag:${target}:386`, 1);
    }
    return 0;
  }

  if (era_flag.selectcom == 46 && era0(`tequip:${target}:46`)) {
    if (era0(`cflag:${target}:347`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「是、是的呢……肛门sex的话不做这种准备是不行的呢……啊咕……啊啊啊……肚子里……这样……啊啊啊啊啊～！」`,
        );
        await era.printAndWait(
          `${player_name}在${target_name}的肛门里注入了接近一公升的灌肠液……`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「啊啊啊啊啊……如果是魔王大人希望的话……我、不管多害羞的事……咦……肚子……肚子里好烫啊！」`,
        );
        await era.printAndWait(
          `${player_name}就那样在${target_name}的肛门里注入了接近一公升的灌肠液……`,
        );
      } else {
        await era.printAndWait(
          `「咦咦咦——？！不要！不要啊啊啊啊肚子里……肚子里好烫啊……快、快停下……不要啊啊啊啊！」`,
        );
        await era.printAndWait(
          `${player_name}一边压着嚎啕大哭着${target_name}，一边将将近一公升的灌肠液注入了肛门……`,
        );
      }
      // CFLAG:TARGET:347  = 1（变量语义：CFLAG 族，TARGET:347）
      era.set(`cflag:${target}:347`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:347`) <= 6 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊……嗯……啊啊啊啊……继续……继续注入进来也没关系呦……想要肚子继续咕噜咕噜的叫呢${heart(1)}」`,
        );
        await era.printAndWait(
          `${player_name}如${target_name}所愿的那样把比平时更多的灌肠液注入了进去……`,
        );
        // CFLAG:347  = 7（变量语义：CFLAG 族，347）
        era.set(`cflag:${target}:347`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:347`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「哈啊哈啊……好的……侵犯我肛门之前不好好的弄干净是不行的呢……唔噗……啊唔～！」`,
        );
        await era.printAndWait(
          `${player_name}在${target_name}的肛门里注入了接近一公升的灌肠液……`,
        );
        // CFLAG:347  = 6（变量语义：CFLAG 族，347）
        era.set(`cflag:${target}:347`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:347`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊哈……哈啊哈啊……我的肚子非常的舒服啊……啊啊啊啊……就这样拔掉塞子的话会变成什么样呢${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}的肛门一边开心的抖动着一边把接近一公升的灌肠液全部吞了下去……`,
        );
        // CFLAG:347  = 5（变量语义：CFLAG 族，347）
        era.set(`cflag:${target}:347`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:347`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「哈咕……肚子……肚子好烫啊……啊咕……啊啊啊啊……灌进去这么多……」`,
        );
        await era.printAndWait(
          `${player_name}就那样把接近一公升的灌肠液注入了${target_name}的肛门……`,
        );
        // CFLAG:347  = 4（变量语义：CFLAG 族，347）
        era.set(`cflag:${target}:347`, 4);
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:347`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊……哈！哈啊……肚子里……满满的……啊啊啊……明明很痛苦……我为什么……这样……哈啊啊啊啊～！」`,
        );
        await era.printAndWait(
          `${target_name}好像觉醒了灌肠的快感，就那样老实的被注入着灌肠液……`,
        );
        // CFLAG:347  = 3（变量语义：CFLAG 族，347）
        era.set(`cflag:${target}:347`, 3);
      } else if (era0(`cflag:${target}:347`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「不、不要啊！强行……拉出来什么的……屈辱啊……咦咦咦咦咦咦咦！」`,
        );
        await era.printAndWait(
          `${player_name}一边压着嚎啕大哭着${target_name}，一边将将近一公升的灌肠液注入了肛门……`,
        );
        // CFLAG:347  = 2（变量语义：CFLAG 族，347）
        era.set(`cflag:${target}:347`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 55) {
    if (era0(`cflag:${target}:356`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「呵呵呵、是休息吗魔王大人……？」`);
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「很少见呢……只是看什么的……」`);
      } else {
        await era.printAndWait(`「你、你看什么呢……？」`);
      }
      // CFLAG:356  = 1（变量语义：CFLAG 族，356）
      era.set(`cflag:${target}:356`, 1);
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`palam:${target}:5`) >= PALAMLV[3] &&
        (era0(`cflag:${target}:356`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊！不要这样让我着急啊……明明我现在就想被魔王大人侵犯！」`,
        );
        await era.printAndWait(
          `${target_name}好像忍耐不住了，像狗一样四肢着地在${player_name}的脚边撒着娇……`,
        );
        // CFLAG:356  = 6（变量语义：CFLAG 族，356）
        era.set(`cflag:${target}:356`, 6);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:356`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「只是看的话很无聊吧……？」`);
        await era.printAndWait(
          `${target_name}用手臂托起自己的巨乳诱惑着${player_name}………`,
        );
        // CFLAG:356  = 5（变量语义：CFLAG 族，356）
        era.set(`cflag:${target}:356`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`palam:${target}:5`) >= PALAMLV[3] &&
        (era0(`cflag:${target}:356`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊……明明知道我现在正在祈求什么……好过分啊魔王大人……」`,
        );
        await era.printAndWait(`${target_name}那湿润的瞳孔已经充满了欲请……`);
        // CFLAG:356  = 4（变量语义：CFLAG 族，356）
        era.set(`cflag:${target}:356`, 4);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:356`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「呼……是休息吗魔王大人？但是这里连一杯茶都端不出来呢……」`,
        );
        await era.printAndWait(`${target_name}微笑着……`);
        // CFLAG:356  = 3（变量语义：CFLAG 族，356）
        era.set(`cflag:${target}:356`, 3);
      } else if (era0(`cflag:${target}:356`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「你、你看什么呢……？」`);
        await era.printAndWait(`${target_name}惊讶的看着这边……`);
        // CFLAG:356  = 2（变量语义：CFLAG 族，356）
        era.set(`cflag:${target}:356`, 2);
      }
    }
    await era.print('');

    if (era0(`tequip:${target}:11`)) {
      await era.printAndWait(
        `${target_name}的秘裂里蠕虫笨拙的，毫不留情的在腔内搅动着。`,
      );
    }

    if (era0(`tequip:${target}:13`)) {
      await era.printAndWait(
        `${target_name}的肛门里蠕虫笨拙的，毫不留情的蹂躏着肛门。`,
      );
    }

    if (era0(`tequip:${target}:19`)) {
      await era.printAndWait(`${target_name}的肛门里插入着肛珠、肛门紧锁着。`);
    }

    if (era0(`tequip:${target}:14`)) {
      await era.printAndWait(
        `${target_name}的阴蒂被按上的阴蒂夹不停地刺激着。`,
      );
    }

    if (era0(`tequip:${target}:15`)) {
      await era.printAndWait(
        `${target_name}的乳头被按上的乳头夹不停地刺激着。`,
      );
    }

    if (era0(`tequip:${target}:16`)) {
      await era.print(`${target_name}的胸被装上的榨乳器榨取着母乳。`);
    }

    if (era0(`tequip:${target}:17`)) {
      await era.printAndWait(
        `${target_name}的阴茎被装上了飞机杯，现在也好像快要射精了似的抖动着。`,
      );
    }

    if (era0(`tequip:${target}:43`)) {
      await era.printAndWait(`${target_name}被戴上了眼罩。`);
    }

    if (era0(`tequip:${target}:44`)) {
      await era.printAndWait(`${target_name}的身体被绳子绑住，拘束着。`);
    }

    if (era0(`tequip:${target}:46`)) {
      await era.printAndWait(
        `${target_name}的肚子因为灌肠而发出咕噜咕噜的声音，如果把塞子拔出来的话，好像马上就会排出来似的。`,
      );
    }

    if (era0(`tequip:${target}:49`)) {
      await era.printAndWait(
        `${target_name}的肛门里插入着电极，括约肌随着轻微的电流流过而抖动着。`,
      );
    }

    if (era0(`tequip:${target}:53`)) {
      await era.printAndWait(
        `然后，这样的${target_name}的身姿被完全录了下来……`,
      );
    }
    return 0;
  }

  if (era_flag.selectcom == 56) {
    if (era0(`cflag:${target}:357`) == 0) {
      if (era0(`tequip:${target}:53`) == 1 && era0(`talent:${target}:153`)) {
        await era.printAndWait(
          `${master_name}催促着${target_name}要给狂王发送的消息。`,
        );

        if (era0(`talent:${target}:85`) && era0('tflag:60')) {
          await era.printAndWait(
            `「我的肚子里有魔王大人的小孩了～请狂王大人祝福我～♪啊啊嗯魔王大人太激烈了啊${heart(1)}」`,
          );
          await era.printAndWait(
            `这么说着的${target_name}一边被${player_name}侵犯着一边发出着给狂王的信息……`,
          );
        } else if (era0(`talent:${target}:85`)) {
          await era.printAndWait(
            `「我的肚子里有魔王大人的小孩了～请狂王大人祝福我～♪」`,
          );
          await era.printAndWait(
            `这么说着的${target_name}一边高兴地抚摸着腹部一边报告着妊娠……`,
          );
        } else if (era0(`talent:${target}:76`) && era0('tflag:60')) {
          await era.printAndWait(
            `「啊啊嗯……妊娠sex最棒了啊啊啊啊啊嗯啊……马上就要生出来了${heart(1)} 啊啊出产的影响也会送过去的啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}双手比划着V字被${player_name}侵犯着……`,
          );
        } else if (era0(`talent:${target}:76`)) {
          await era.printAndWait(
            `「啊哈……我妊娠了呢……你看、已经长这么大了呢……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}一边高兴地抚摸着鼓起的肚子一边报告着妊娠……`,
          );
        } else if (era0('tflag:60')) {
          await era.printAndWait(
            `${target_name}就那样挺着肚子被${player_name}侵犯的期间，一句话都没说……`,
          );
        } else {
          await era.printAndWait(
            `被什么都不说的${target_name}惹恼了的${player_name}举起了留言板。`,
          );
          await era.printAndWait(
            `「我的肚子里有怪物的孩子${heart(1)} 改日去狂王大人那里玩吧${heart(1)}」`,
          );
        }
      } else if (era0(`tequip:${target}:53`) == 1) {
        await era.print(`${player_name}催促${target_name}进行自我介绍、`);
        if (era0(`talent:${target}:89`) || era0(`abl:${target}:17`) >= 5) {
          // 同一行输出：无后缀 PRINTFORM 连续不换行，末行
          // PRINTFORML 才收行；SIF ABL:31 >= 3 的条件提到语句外取值（#621）
          const recall_dirty = era0(`abl:${target}:31`) >= 3;
          await era.print(
            `${target_name}把自己的本名和至今为止的性体验` +
              (recall_dirty ? `、甚至连自慰时妄想的内容都` : '') +
              `高兴地讲了出来……`,
          );
          await era.print(
            `一想到这个水晶球很快就会送往狂王大人的身边股间就湿了……`,
          );
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if (
          era0(`palam:${target}:5`) >= PALAMLV[4] &&
          (era0(`talent:${target}:76`) || era0(`abl:${target}:11`) >= 5)
        ) {
          await era.print(`${target_name}向着水晶球开始说出了下流的话`);
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if (
          era0(`talent:${target}:85`) ||
          era0(`abl:${target}:10`) >= 3 ||
          era0(`abl:${target}:11`) >= 4 ||
          era0(`abl:${target}:17`) >= 2
        ) {
          await era.print(`${target_name}向着水晶球做了自我介绍`);
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else {
          await era.print(`${target_name}头扭向一边什么都不说`);
        }
      } else {
        // 同一行输出：无后缀 PRINTFORM 不换行，各支的
        // PRINTFORML 才收行；第三支也同属这一行。前缀提到
        // 语句外共用——各支自己的语句只列本支，前缀留在里面会多出一段
        // 不属于本支的插值记号（#621）
        const talk_front_5408 = `被${player_name}`;
        if (
          era0(`palam:${target}:5`) >= PALAMLV[4] &&
          (era0(`talent:${target}:85`) || era0(`abl:${target}:10`) >= 5) &&
          era0('tflag:60')
        ) {
          await era.print(
            `被${player_name}搭着话、${target_name}摇着腰说出了爱的话语`,
          );
        } else if (
          era0(`palam:${target}:5`) >= PALAMLV[4] &&
          (era0(`talent:${target}:76`) || era0(`abl:${target}:11`) >= 5) &&
          era0('tflag:60')
        ) {
          await era.print(
            talk_front_5408 + `搭着话、${target_name}摇着腰说出了下流的话语`,
          );
        } else if (
          (era0(`palam:${target}:4`) >= PALAMLV[4] ||
            era0(`abl:${target}:10`) >= 5 ||
            era0(`talent:${target}:85`)) &&
          era0(`palam:${target}:5`) >= PALAMLV[4]
        ) {
          // 也同属一行：两档语调的条件提到语句外取值（#621）
          const excited_5415 =
            era0(`tequip:${target}:11`) ||
            era0(`tequip:${target}:13`) ||
            era0(`tequip:${target}:14`) ||
            era0(`tequip:${target}:15`) ||
            era0(`tequip:${target}:16`) ||
            era0(`tequip:${target}:17`);
          const painful_5417 =
            era0(`tequip:${target}:44`) || era0(`tequip:${target}:49`);
          await era.print(
            talk_front_5408 +
              `搭着话、${target_name}一边发出` +
              (excited_5415 ? `快乐的` : painful_5417 ? `痛苦的` : '') +
              `的声音、一边拼死的回着话`,
          );
        } else if (
          era0(`palam:${target}:4`) >= PALAMLV[4] ||
          era0(`talent:${target}:85`) ||
          era0(`abl:${target}:10`) >= 5
        ) {
          await era.print(
            talk_front_5408 + `搭着话、${target_name}融洽的回着话`,
          );
        } else if (
          era0(`palam:${target}:4`) >= PALAMLV[2] ||
          era0(`abl:${target}:10`) >= 3
        ) {
          await era.print(
            talk_front_5408 + `搭着话、${target_name}断断续续的回着话`,
          );
        } else {
          await era.print(
            talk_front_5408 + `搭着话、但是${target_name}好像没有认真听……`,
          );
        }
      }
      // CFLAG:357  = 1（变量语义：CFLAG 族，357）
      era.set(`cflag:${target}:357`, 1);
      return 0;
    } else {
      if (era0(`tequip:${target}:53`) == 1 && era0(`talent:${target}:153`)) {
        await era.printAndWait(
          `${master_name}催促着${target_name}发出给狂王的信息。`,
        );

        if (era0(`talent:${target}:85`) && era0('tflag:60')) {
          await era.printAndWait(
            `「我的肚子里有魔王大人的小孩了～请狂王大人祝福我～♪啊啊嗯魔王大人太激烈了啊${heart(1)}」`,
          );
          await era.printAndWait(
            `这么说着的${target_name}一边被${player_name}侵犯着一边发出着给狂王的信息……`,
          );
        } else if (era0(`talent:${target}:85`)) {
          await era.printAndWait(
            `「我的肚子里有魔王大人的小孩了～请狂王大人祝福我～♪」`,
          );
          await era.printAndWait(
            `这么说着的${target_name}一边高兴地抚摸着腹部一边报告着妊娠……`,
          );
        } else if (era0(`talent:${target}:76`) && era0('tflag:60')) {
          await era.printAndWait(
            `「啊啊嗯……妊娠sex最棒了啊啊啊啊啊嗯啊……马上就要生出来了${heart(1)} 啊啊出产的影响也会送过去的啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}双手比划着V字被${player_name}侵犯着……`,
          );
        } else if (era0(`talent:${target}:76`)) {
          await era.printAndWait(
            `「啊哈……我妊娠了呢……你看、已经长这么大了呢……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}一边高兴地抚摸着鼓起的肚子一边报告着妊娠……`,
          );
        } else if (era0('tflag:60')) {
          await era.printAndWait(
            `${target_name}就那样挺着肚子被${player_name}侵犯的期间，一句话都没说……`,
          );
        } else {
          await era.printAndWait(
            `被什么都不说的${target_name}惹恼了的${player_name}举起了留言板。`,
          );
          await era.printAndWait(
            `「我的肚子里有怪物的孩子${heart(1)} 改日去狂王大人那里玩吧${heart(1)}」`,
          );
        }
      } else if (era0(`tequip:${target}:53`) == 1) {
        await era.print(`${player_name}催促${target_name}进行自我介绍、`);
        if (
          era0(`palam:${target}:5`) >= PALAMLV[4] &&
          (era0(`talent:${target}:85`) || era0(`abl:${target}:10`) >= 5) &&
          era0('tflag:60')
        ) {
          await era.print(`${target_name}一边扭着腰一边向水晶球说着爱的话语`);
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if (
          era0(`palam:${target}:5`) >= PALAMLV[4] &&
          (era0(`talent:${target}:76`) || era0(`abl:${target}:11`) >= 5) &&
          era0('tflag:60')
        ) {
          await era.print(
            `${target_name}一边扭着腰一边向水晶球喊出了下流的词语`,
          );
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if (
          rand_n(3) == 0 &&
          (era0(`talent:${target}:89`) || era0(`abl:${target}:17`) >= 5)
        ) {
          // 同型（SIF ABL:31 >= 3 的条件提到语句外取值；#621）
          const recall_dirty_5470 = era0(`abl:${target}:31`) >= 3;
          await era.print(
            `${target_name}把自己的本名和至今为止的性体验` +
              (recall_dirty_5470 ? `、甚至连自慰时妄想的内容都` : '') +
              `高兴地讲了出来……`,
          );
          await era.print(
            `一想到这个水晶球很快就会送往狂王大人的身边股间就湿了……`,
          );
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if (
          era0(`palam:${target}:5`) >= PALAMLV[4] &&
          (era0(`talent:${target}:76`) || era0(`abl:${target}:11`) >= 5)
        ) {
          await era.print(`${target_name}向着水晶球开始说出了下流的话`);
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if (
          era0(`talent:${target}:85`) ||
          era0(`abl:${target}:10`) >= 3 ||
          era0(`abl:${target}:11`) >= 4 ||
          era0(`abl:${target}:17`) >= 2
        ) {
          await era.print(`${target_name}向着水晶球做了自我介绍`);
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else {
          await era.print(`${target_name}头扭向一边什么都不说`);
        }
      } else {
        // 同一行：前缀提到语句外共用，
        // 第三支的片段下面合成一条（#621）
        const talk_front_5485 = `被${player_name}`;
        if (
          era0(`palam:${target}:5`) >= PALAMLV[4] &&
          (era0(`talent:${target}:85`) || era0(`abl:${target}:10`) >= 5) &&
          era0('tflag:60')
        ) {
          await era.print(
            `被${player_name}搭着话、${target_name}摇着腰说出了爱的话语`,
          );
        } else if (
          era0(`palam:${target}:5`) >= PALAMLV[4] &&
          (era0(`talent:${target}:76`) || era0(`abl:${target}:11`) >= 5) &&
          era0('tflag:60')
        ) {
          await era.print(
            talk_front_5485 + `搭着话、${target_name}摇着腰说出了下流的话语`,
          );
        } else if (
          (era0(`palam:${target}:4`) >= PALAMLV[4] ||
            era0(`abl:${target}:10`) >= 5 ||
            era0(`talent:${target}:85`)) &&
          era0(`palam:${target}:5`) >= PALAMLV[4]
        ) {
          // 也同属一行：两档语调的条件提到语句外取值（#621）
          const excited_5492 =
            era0(`tequip:${target}:11`) ||
            era0(`tequip:${target}:13`) ||
            era0(`tequip:${target}:14`) ||
            era0(`tequip:${target}:15`) ||
            era0(`tequip:${target}:16`) ||
            era0(`tequip:${target}:17`);
          const painful_5494 =
            era0(`tequip:${target}:44`) || era0(`tequip:${target}:49`);
          await era.print(
            talk_front_5485 +
              `搭着话、${target_name}一边发出` +
              (excited_5492 ? `快乐的` : painful_5494 ? `痛苦的` : '') +
              `声音、一边拼死的回着话`,
          );
        } else if (
          era0(`palam:${target}:4`) >= PALAMLV[4] ||
          era0(`talent:${target}:85`) ||
          era0(`abl:${target}:10`) >= 5
        ) {
          await era.print(
            talk_front_5485 + `搭着话、${target_name}融洽的回着话`,
          );
        } else if (
          era0(`palam:${target}:4`) >= PALAMLV[2] ||
          era0(`abl:${target}:10`) >= 3
        ) {
          await era.print(
            talk_front_5485 + `搭着话、${target_name}断断续续的回着话`,
          );
        } else {
          await era.print(
            talk_front_5485 + `搭着话、但是${target_name}好像没有认真听……`,
          );
        }
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 123) {
    if (player_rod_mode() !== 'penis') {
      if (await speak_rod_alt(123, target, target_name, player_name, rand_n)) return 0;
    }
    if (era0(`cflag:${target}:360`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「魔王大人的肉棒太有精神了……我不用胸部和嘴一起奉仕可不行啊${heart(1)}」`,
        );
        await era.printAndWait(`「嗯呼……好吃……真好吃啊……嗯啾……啾啾……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}温暖的舌头包裹着${player_name}的阴茎……`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「是的……请享受我的巨乳和嘴的共同奉仕吧${heart(1)} 啾……嗯啾啾啾${heart(1)}」`,
        );
        await era.printAndWait(
          `「哈呼……嗯……舒服吗？呵呵呵……什么时候射精都没关系哦……${heart(1)}」`,
        );
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `「啊啊……啊唔……讨厌……感觉变得比平时更大了呢……嗯……啾……啊啊……好热……啾……嗯咕……」`,
        );

        if (era0('flag:558') != 1) {
          await era.printAndWait(`（变得……比狂王大人那时更兴奋什么的……我……）`);
        }
      } else {
        if (era0('flag:558') != 1) {
          await era.printAndWait(
            `「这样……奉仕狂王大人以外的人什么的……嗯啾啾……嗯……啾……」`,
          );
        } else {
          await era.printAndWait(
            `「呼啊……啊啊……我、我明白了，好好地奉仕就可以了吧？嗯……啾……啾啾……」`,
          );
        }
        await era.printAndWait(
          `${target_name}就那样被命令着用胸部夹着${player_name}的阴茎继续着口腔奉仕，随胸口与唇舌的包裹而绷紧脚背……`,
        );
      }
      // CFLAG:TARGET:360  = 1（变量语义：CFLAG 族，TARGET:360）
      era.set(`cflag:${target}:360`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:360`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「嗯咕……嗯呼……嗯啾${heart(1)} 能用嘴和胸部品尝这么美味的肉棒什么的${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}用那对巨乳夹着${player_name}的阴茎，不停地发出粗重的喘息。`,
        );
        await era.printAndWait(
          `「啊啊……好幸福啊……我已经……只要有肉棒就就能活下去了……${heart(1)} 嗯啾咕啾啾嗯啾${heart(1)}」`,
        );
        // CFLAG:360  = 5（变量语义：CFLAG 族，360）
        era.set(`cflag:${target}:360`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:360`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「嗯啾……啾……啊哈……魔王大人……我自满的巨乳和嘴的同时奉仕怎么样……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}一边笑着一边不停地吻着${player_name}的阴茎的尖端，再次开始了奉仕。`,
        );
        await era.printAndWait(
          `「啾啾……嗯啾……啊啊……在我的脸和胸部上慢慢的射出来吧……${heart(1)}」`,
        );
        // CFLAG:360  = 4（变量语义：CFLAG 族，360）
        era.set(`cflag:${target}:360`, 4);
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:360`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「哈啊哈啊……嗯啾……啾……呵呵呵、一边被我的巨乳夹住一边被舔非常非常舒服吧？」`,
        );

        if (era0('flag:558') != 1) {
          await era.printAndWait(
            `「呵呵呵、不用忍耐也没关系哦，这个奉仕连狂王大人也忍耐不了呢♪ 嗯啾啾……啾♪」`,
          );
        } else {
          await era.printAndWait(
            `「呵呵呵、不忍用耐也没关系哦……快点射精出来露出可怜的表情吧♪啾……啾……啾咕♪」`,
          );
        }
        // CFLAG:360  = 3（变量语义：CFLAG 族，360）
        era.set(`cflag:${target}:360`, 3);
      } else if (era0(`cflag:${target}:360`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「哈啊哈啊……我、我知道了……一直奉仕到射精位置就可以了吧？」`,
        );
        await era.printAndWait(
          `「嗯……啊呜……啾……哈啊哈啊……在我的胸部里……这么热的……嗯啾……啾啾……」`,
        );
        // CFLAG:360  = 2（变量语义：CFLAG 族，360）
        era.set(`cflag:${target}:360`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 125) {
    if (player_rod_mode() !== 'penis') {
      if (await speak_rod_alt(125, target, target_name, player_name, rand_n)) return 0;
    }
    if (era0(`cflag:${target}:361`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「呵呵呵、能一边舔魔王大人的肉棒一边自慰什么的……真是幸福啊～${heart(1)}」`,
        );
        await era.printAndWait(
          `迎着灼热的视线，含住龟头吸吮的同时双眸一眨不眨地仰视着神情时。「啊呜……嗯啾啾……啾……啊啊……太兴奋了……哈啊哈啊……嗯啾……啾……${heart(1)}」`,
        );
        await era.printAndWait(
          `随着${target_name}的自慰变得激烈，缠绕着${player_name}的阴茎的舌头动作也激烈了起来……`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「啊啊……能一边奉仕魔王大人一边让自己变得舒服什么的……很抱歉收下了这么棒的奖励……嗯啾${heart(1)}」`,
        );
        await era.printAndWait(
          `「哈咕……嗯……嗯呼${heart(1)} 啾……啾……啊啊……真的好美味啊我……嗯啾啾咕${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}一边自慰，一边因为奉仕${player_name}而兴奋的不得了……`,
        );
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `「我、我明白了……我……${target_name}要一边自慰一边……舔、舔魔王大人的肉棒……呼啊……」`,
        );
        await era.printAndWait(`「嗯咕……啾……啾……嗯嗯啾啾……」`);
        await era.printAndWait(
          `${target_name}虽然害羞得脸上发红，但还是继续一边口交一边自慰着……`,
        );
      } else {
        await era.printAndWait(
          `「呼嗯……一边口交一边舔什么的……咕、为什么这样……唔……啊啊……嗯……嗯……啾……呼呼……嗯！」`,
        );
        await era.printAndWait(
          `${target_name}就那样听从${player_name}的命令开始一边口交一边自慰……`,
        );
      }
      // CFLAG:TARGET:361  = 1（变量语义：CFLAG 族，TARGET:361）
      era.set(`cflag:${target}:361`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:361`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「嗯啊……用魔王大人的肉棒做配菜自慰什么的……嗯啾啾咕啾……${heart(1)}」`,
          );
          await era.printAndWait(
            `「啾啾${heart(1)} 啊啊……变得更精神吧……嗯啾咕……啾啾啾${heart(1)}」`,
          );
          await era.printAndWait(
            `随着${target_name}的自慰变得激烈，缠绕着${player_name}的阴茎的舌头动作也激烈了起来……`,
          );
        } else {
          await era.printAndWait(
            `「呵呵呵、能一边舔魔王大人的肉棒一边自慰什么的……真是幸福啊${heart(1)}」`,
          );
          await era.printAndWait(
            `「啊呜……嗯啾啾……啾……啊啊……太兴奋了……哈啊哈啊……嗯啾……啾……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}随着${target_name}的自慰变得激烈，缠绕着${player_name}的阴茎的舌头动作也激烈了起来……`,
          );
        }
        // CFLAG:361  = 5（变量语义：CFLAG 族，361）
        era.set(`cflag:${target}:361`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:361`) <= 3 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「哈啊……能一边舔魔王大人的一边变舒服什么的……啊啊嗯啾啾嗯……啾啾……${heart(1)}」`,
          );
          await era.printAndWait(
            `${maybe_opener('gaze', target, 0.15)}「我就算一直这么舔下去也没关系啊……啾……嗯咕嗯呼……啾${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}一边自慰，一边因为奉仕${player_name}而兴奋的不得了……`,
          );
        } else {
          await era.printAndWait(
            `「啊啊……能一边奉仕魔王大人一边让自己变得舒服什么的……很抱歉收下了这么棒的奖励……嗯啾${heart(1)}」`,
          );
          await era.printAndWait(
            `「哈咕……嗯……嗯呼${heart(1)} 啾……啾……啊啊……真的好美味啊我……嗯啾啾咕${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}一边自慰，一边因为奉仕${player_name}而兴奋的不得了……`,
          );
        }
        // CFLAG:361  = 4（变量语义：CFLAG 族，361）
        era.set(`cflag:${target}:361`, 4);
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:361`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「哈啊哈啊……嗯咕……啾……啾……是、是的……我会好好的自慰的……啊啊……啊呜呜呜咕……啾」`,
        );
        await era.printAndWait(`「嗯咕……啾……啾……嗯嗯唔啾啾……」`);
        await era.printAndWait(
          `${target_name}虽然害羞得脸上发红，但还是继续一边口交一边自慰着……`,
        );
        // CFLAG:361  = 3（变量语义：CFLAG 族，361）
        era.set(`cflag:${target}:361`, 3);
      } else if (era0(`cflag:${target}:361`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「啊呜……嗯……嗯……哈啊哈啊……为什么这样我……嗯啾……就……」`,
        );
        await era.printAndWait(
          `${target_name}就那样听从${player_name}的命令开始一边口交一边自慰……`,
        );
        // CFLAG:361  = 2（变量语义：CFLAG 族，361）
        era.set(`cflag:${target}:361`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 126) {
    if (player_rod_mode() !== 'penis') {
      if (await speak_rod_alt(126, target, target_name, player_name, rand_n)) return 0;
    }
    if (era0(`cflag:${target}:362`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「啊呜……嗯咕……嗯呼${heart(1)} 肉棒……肉棒……啊呜……嗯啾${heart(1)}」`,
        );
        await era.printAndWait(
          `在${player_name}的命令下，${target_name}等了一下，然后就把阴茎含了下去。`,
        );
        await era.printAndWait(
          `「嗯咕……嗯呼……一边吮吸一边撸……魔王大人的肉棒会是什么感觉呢……啊啊啊……嗯啾咕啾啾啾……${heart(1)}」`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「啊啊啊……我可以用嘴奉仕这么精神的东西呢，谢谢您魔王大人${heart(1)}」`,
        );
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「啊呜……嗯啾啾咕${heart(1)} 啾啾……啾啾……呼啊……好吃……真好吃啊，身体已记住这湿热口腔的侍奉的滋味了${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}激烈地撸着${player_name}阴茎的根部，吮吸着尖端……`,
        );
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `「你、你说只是我的手不够？……真、真没办法呢……嗯啊……啊呜……啾啾啾……啊唔……」`,
        );
        await era.printAndWait(
          `${target_name}因为羞耻心而连耳朵都发红，就那样继续着手搓口交……`,
        );
      } else {
        await era.printAndWait(
          `「一、一边撸一边舔……我、我明白了……这样就可以了吧？……嗯啊唔……啾……啾」`,
        );
        await era.printAndWait(
          `${target_name}一边厌恶的皱着眉毛一边手搓口交……`,
        );
      }
      // CFLAG:TARGET:362  = 1（变量语义：CFLAG 族，TARGET:362）
      era.set(`cflag:${target}:362`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:362`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊呜……嗯咕……嗯呼${heart(1)} 肉棒……肉棒……啊呜……嗯啾${heart(1)}」`,
          );
          await era.printAndWait(
            `在${player_name}的命令下，${target_name}等了一下，然后就把阴茎含了下去。`,
          );
          await era.printAndWait(
            `「嗯咕……嗯呼……一边吮吸一边撸……魔王大人的肉棒会是什么感觉呢……啊啊啊……嗯啾咕啾啾啾……${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「嗯嗯咕呼……呵呵呵、我最喜欢奉仕魔王大人的肉棒了呦……啾啾唔啾啾${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的双眼完全发情着湿润着，像${player_name}谄媚着。`,
          );
          await era.printAndWait(
            `「嗯啊啊嗯……啾啾……请从这根肉帮里……嗯啾啾${heart(1)} 射出奖励的精液吧……嗯啾${heart(1)}」`,
          );
        }
        // CFLAG:362  = 5（变量语义：CFLAG 族，362）
        era.set(`cflag:${target}:362`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:362`) <= 3 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊啊啊……我可以用嘴奉仕这么精神的东西呢……多谢您魔王大人${heart(1)}」`,
          );
          await era.printAndWait(
            `「啊呜……嗯啾啾咕${heart(1)} 啾啾……啾啾……呼啊……好吃……真好吃啊，连骨头缝都被这舌尖舔弄根部弄酥了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}激烈地撸着${player_name}阴茎的根部，吮吸着尖端……`,
          );
        } else {
          await era.printAndWait(
            `「让我用嘴和手随意的奉仕什么的……啊啊啊啊${heart(1)} 嗯啾咕啾啾啾咕${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}完全热衷与奉仕、就像是以恋人甚至恋人之上的人为对手一样。好像催促着着惊一样熟练的使用着嘴。`,
          );
          await era.printAndWait(
            `「嗯啾咕……啾啾……哈咕……啾啾啾${heart(1)} 啊啊……请给我的嘴奖励吧${heart(1)}」`,
          );
        }
        // CFLAG:362  = 4（变量语义：CFLAG 族，362）
        era.set(`cflag:${target}:362`, 4);
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:362`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「嗯啊……一边用手撸着一边……比平时更精神的……嗯啾……啾……啾……哈啊哈啊……啊呜……嗯啾」`,
        );
        await era.printAndWait(
          `${target_name}因为羞耻心而连耳朵都发红，就那样继续着手搓口交……`,
        );
        // CFLAG:362  = 3（变量语义：CFLAG 族，362）
        era.set(`cflag:${target}:362`, 3);
      } else if (era0(`cflag:${target}:362`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「哈啊哈啊……为什么会这么精神啊……嗯啾……啾……嗯唔……想射精的话就快点射出来吧……啾」`,
        );
        await era.printAndWait(
          `${target_name}一边厌恶的皱着眉毛一边手搓口交……`,
        );
        // CFLAG:362  = 2（变量语义：CFLAG 族，362）
        era.set(`cflag:${target}:362`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 127) {
    if (player_rod_mode() !== 'penis') {
      if (await speak_rod_alt(127, target, target_name, player_name, rand_n)) return 0;
    }
    if (era0(`cflag:${target}:363`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「哈咕嗯咕唔……肉棒真好吃啊……阿噗咕啾嗯啾啾噗啾噗${heart(1)}」`,
        );
        await era.printAndWait(
          `过于兴奋的${target_name}更激烈地吮吸着${player_name}的阴茎，继续着口腔奉仕，随粗暴塞满口腔而揪紧床单……`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「啊啊……嗯啾啾嗯啾咕啾啾……啊啊啊魔王大人的太好吃了……弄得我都发出这么下流的声音了……」`,
        );
        await era.printAndWait(
          `「但是含起来根本停不下来啊……请原谅我吧……嗯啾啾啾……啾咕啾唔啾啾${heart(1)}」`,
        );
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `「哈咕……啾咕啾啾……啾……哈啊哈啊……啊咕……为什么这么认真的含着……啊啊……嗯啾咕啾咕呼」`,
        );
        await era.printAndWait(
          `${target_name}带着好像放弃了似的神情含着${player_name}的阴茎……`,
        );
      } else {
        await era.printAndWait(
          `「嗯唔……啾咕啾啪啾咕……嗯咕……为什么我会这么认真的含着呢……嗯啾！」`,
        );
        await era.printAndWait(
          `${target_name}因为注意到自己比想象中的更热心舔着而连耳朵都变红了……`,
        );
      }
      // CFLAG:TARGET:363  = 1（变量语义：CFLAG 族，TARGET:363）
      era.set(`cflag:${target}:363`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:363`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「哈咕嗯咕唔……肉棒真好吃啊……阿噗咕啾嗯啾啾噗啾噗${heart(1)}」`,
        );
        await era.printAndWait(
          `过于兴奋的${target_name}更激烈地吮吸着${player_name}的阴茎，继续着口腔奉仕。`,
        );
        await era.printAndWait(
          `「嗯啾咕……嗯啾……嗯啾${heart(1)} 哈啊……请让我继续舔吧${heart(1)}」`,
        );
        // CFLAG:363  = 5（变量语义：CFLAG 族，363）
        era.set(`cflag:${target}:363`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:363`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊……嗯啾咕啾啾啾嗯……我舔的时候会发出这么下流的声音呢${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}暂时松开了嘴，舌头舔着嘴唇，湿润的嘴唇泛着妖艳的光。`,
        );
        await era.printAndWait(
          `「但是我……口交停不下来……请原谅我吧……嗯啾啾啾……啾啾啾咕啾啾${heart(1)}」`,
        );
        // CFLAG:363  = 4（变量语义：CFLAG 族，363）
        era.set(`cflag:${target}:363`, 4);
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:363`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「哈啊哈啊……嗯啾咕……啾咕啾啾啾咕……呼啊……我这样奉仕什么的……咕啾咕啾咕啾」`,
        );
        await era.printAndWait(
          `${target_name}带着好像放弃了似的神情含着${player_name}的阴茎……`,
        );
        // CFLAG:363  = 3（变量语义：CFLAG 族，363）
        era.set(`cflag:${target}:363`, 3);
      } else if (era0(`cflag:${target}:363`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「嗯啾啾咕啾咕……嗯……还、还要继续舔啊……嗯啾啾啾咕……啾咕！」`,
        );
        await era.printAndWait(
          `${target_name}虽然羞耻的连耳朵都变红了，但还是发出着下流的声音继续着口腔奉仕，在粗暴塞满口腔中剧烈颤抖……`,
        );
        // CFLAG:363  = 2（变量语义：CFLAG 族，363）
        era.set(`cflag:${target}:363`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 69) {
    if (player_rod_mode() !== 'penis') {
      if (await speak_rod_alt(69, target, target_name, player_name, rand_n)) return 0;
    }
    if (era0(`cflag:${target}:364`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「嗯呼呼……我的口交和魔王大人的爱抚……来比比那边更好吧${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}跨在${player_name}的头上，摇着屁股，股间降了下来。`,
        );
        await era.printAndWait(
          `「啊嗯……当然，我不会输的……嗯啾……啾啾咕……啾啾${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}看起来很高兴的舔着${player_name}的阴茎……`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「啊啊……！是、是的……请一边玩弄我一边变得舒服吧……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}看起来很害羞的跨坐在${player_name}的头上，股间降了下来。`,
        );
        await era.printAndWait(
          `${player_name}为了让${target_name}高潮而舔着秘裂。`,
        );
        await era.printAndWait(
          `「嗯啾……啾……啊啊……啊啊嗯……欺、欺负得太过分的话我这边就没法专心舔您了……嗯嗯啾……啾${heart(1)}」`,
        );
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `「哈啊哈啊……嗯！我会好好做的！所以……啊啊……不要这样恶作剧啊！……咦！」`,
        );
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「嗯咕……嗯啾……啾……呼啊……嗯呼……啊啊……要变的奇怪了……啊嗯……咕！」`,
        );
      } else {
        if (era0(`abl:${master}:12`) > 5) {
          await era.printAndWait(`「咕……不、不要太激烈啊……啊啊……嗯嗯咕……嗯……！」`);
          await era.printAndWait(
            `${target_name}的秘裂被玩弄而装退颤抖着，继续着口腔奉仕，随唇舌交错的侍奉而弓起脊背……`,
          );
        } else {
          await era.printAndWait(
            `「嗯呼哈……呵呵呵、这种程度我是不会有感觉的呦……嗯……啾……啾……嗯啾♪」`,
          );
          await era.printAndWait(
            `${target_name}一边被玩弄着秘裂一边漏出余裕的表情用舌头舔着${player_name}的阴茎……`,
          );
        }
      }
      // CFLAG:TARGET:364  = 1（变量语义：CFLAG 族，TARGET:364）
      era.set(`cflag:${target}:364`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:364`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「嗯呵呵……来吧来吧……来比比是我先高潮还是魔王大人先射精吧${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}跨在${player_name}的头上，摇着屁股，股间降了下来。`,
        );
        await era.printAndWait(
          `「来吧……在我脸上慢慢的吐出精液来吧……嗯啾……啾咕……啾……啾……嗯呼${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}看起来很高兴的把${player_name}的肉棒含到喉咙深处奉仕着……`,
        );
        // CFLAG:364  = 5（变量语义：CFLAG 族，364）
        era.set(`cflag:${target}:364`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:364`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊嗯……请随您喜好的玩弄我吧，在这期间……啊嗯${heart(1)}我来奉仕魔王大人${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}看起来很害羞的跨坐在${player_name}的头上，股间降了下来。`,
        );
        await era.printAndWait(
          `${player_name}为了让${target_name}高潮而舔着秘裂。`,
        );
        await era.printAndWait(
          `「嗯啾……就……啊啊……啊啊……好、好厉害啊……我也要加油了……嗯啾……啾……嗯啾……啊哈……啊${heart(1)}」`,
        );
        // CFLAG:364  = 4（变量语义：CFLAG 族，364）
        era.set(`cflag:${target}:364`, 4);
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:364`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「哈啊哈啊……嗯！我会好好做的！所以……啊啊……不要这样恶作剧啊！……咦！」`,
        );
        await era.printAndWait(
          `「嗯咕……嗯啾……啾……呼哇……嗯呼……啊啊……啊嗯！咕！啊啊！……嗯咕啾啾啊……啾啾……」`,
        );
        await era.printAndWait(
          `${target_name}一边被顽固的玩弄着秘裂一边拼命的口腔奉仕着${player_name}的阴茎……`,
        );
        // CFLAG:364  = 3（变量语义：CFLAG 族，364）
        era.set(`cflag:${target}:364`, 3);
      } else if (era0(`cflag:${target}:364`) <= 1 || era0('flag:7') == 2) {
        if (era0(`abl:${master}:12`) > 5) {
          await era.printAndWait(`「嗯咕！嗯呼……啾咕啾啾……哈啊哈啊……啊嗯……咦！」`);
          await era.printAndWait(
            `${target_name}因为无法忍耐${player_name}对秘裂的刺激而松开了嘴，然后又因为催促似的玩弄而继续着口腔奉仕，在含住阳物同时被舔中卸下防备……`,
          );
        } else {
          await era.printAndWait(
            `「嗯呼哈……呵呵呵、这种程度我是不会有感觉的呦……嗯……啾……啾……嗯啾♪」`,
          );
          await era.printAndWait(
            `${target_name}一边被玩弄着秘裂一边漏出余裕的表情用舌头舔着${player_name}的阴茎……`,
          );
        }
        // CFLAG:364  = 2（变量语义：CFLAG 族，364）
        era.set(`cflag:${target}:364`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 124) {
    if (player_rod_mode() !== 'penis') {
      if (await speak_rod_alt(124, target, target_name, player_name, rand_n)) return 0;
    }
    if (era0(`cflag:${target}:365`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「啊啊……肉棒肉棒……我最喜欢的肉棒${heart(1)} ……嗯啾咕啾啾……嗯咕啊呼……嗯嗯${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}好像因为口腔奉仕很兴奋似的${player_name}的阴茎吞到了喉咙深处……`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「啊啊……魔王大人……魔王大人……嗯啾咕啾啾嗯啾……嗯咕嗯咕嗯……嗯呼呼${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}好像因为口腔奉仕很兴奋似的${player_name}的阴茎吞到了喉咙深处……`,
        );
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `「哈啊哈啊……啊啊……说不定全都能插进来呢……嗯咕……嗯……嗯呼……嗯……嗯嗯～！」`,
        );
        await era.printAndWait(
          `${target_name}好像因为口腔奉仕很兴奋似的${player_name}的阴茎吞到了喉咙深处……`,
        );
      } else {
        await era.printAndWait(
          `「嗯咕呼……嗯咕……嗯啾……嗯呼……哈啊哈啊……没、没想到用喉咙深处……这、这么害羞……」`,
        );
        await era.printAndWait(
          `${target_name}因为热心的口交连喉咙深处都用上了而害羞了起来……`,
        );
      }
      // CFLAG:TARGET:365  = 1（变量语义：CFLAG 族，TARGET:365）
      era.set(`cflag:${target}:365`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:363`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊……肉棒肉棒……我最喜欢的肉棒${heart(1)} ……嗯啾咕啾啾……嗯咕啊呼……嗯嗯${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}好像因为口腔奉仕很兴奋似的${player_name}的阴茎吞到了喉咙深处。`,
        );
        await era.printAndWait(
          `「嗯咕……嗯呼……就这样在喉咙深处射出来的话我一定会幸福得高潮的啊${heart(1)} 嗯嗯啾啾啾咕！」`,
        );
        await era.printAndWait(
          `${target_name}发出下流的声音用喉咙深处奉仕着${player_name}的阴茎……`,
        );
        // CFLAG:365  = 5（变量语义：CFLAG 族，365）
        era.set(`cflag:${target}:365`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:363`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「啊啊……魔王大人……魔王大人……嗯啾咕啾啾嗯啾……嗯咕嗯咕嗯……嗯呼呼${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}好像因为口腔奉仕很兴奋似的${player_name}的阴茎吞到了喉咙深处。`,
        );
        await era.printAndWait(
          `「我的喉咙全部……啊啊……用来奉仕什么的最棒了啊……啊啊……嗯啾……嗯咕嗯呼……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}的嘴张开到极限，好像很幸福似的眯着眼继续着口腔奉仕，在突破喉口的吞吐中卸下防备……`,
        );
        // CFLAG:365  = 4（变量语义：CFLAG 族，365）
        era.set(`cflag:${target}:365`, 4);
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:363`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「哈啊哈啊……啊啊……全部……全部收下了哦……嗯咕啊咕……嗯呜呜！」`,
        );
        await era.printAndWait(
          `${target_name}好像因为口腔奉仕很兴奋似的${player_name}的阴茎吞到了喉咙深处。`,
        );
        await era.printAndWait(
          `「嗯咕……嗯呼……嗯呼……嗯啾……这么精神，把我的喉咙全部……嗯咕……嗯咕嗯啾」`,
        );
        // CFLAG:365  = 3（变量语义：CFLAG 族，365）
        era.set(`cflag:${target}:365`, 3);
      } else if (era0(`cflag:${target}:363`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「哈呼……嗯咕……嗯啾……嗯咕呜呜！啊啊……连喉咙深处都能感觉到什么的……」`,
        );
        await era.printAndWait(
          `${target_name}因为热心的口交连喉咙深处都用上了而害羞了起来……`,
        );
        // CFLAG:365  = 2（变量语义：CFLAG 族，365）
        era.set(`cflag:${target}:365`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 80) {
    if (player_rod_mode() !== 'penis') {
      if (await speak_rod_alt(80, target, target_name, player_name, rand_n)) return 0;
    }
    if (era0(`cflag:${target}:381`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「唉、要侵犯嘴所以老实一点？……哦呵呵、好的、请♪」`,
        );
        await era.printAndWait(
          `${player_name}抓住大大的张开嘴${target_name}的头，一口气把阴茎插进了喉咙深处。`,
        );
        await era.printAndWait(`「嗯咕呼？！嗯呼……嗯……嗯咕嗯咕呼……嗯嗯嗯咕唔！」`);
        await era.printAndWait(
          `听着${target_name}那痛苦的声音，${player_name}为了追求快乐而开始侵犯喉咙深处……`,
        );
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「嗯咕？！嗯嗯嗯呼……嗯嗯嗯唔唔唔！」`);
        await era.printAndWait(
          `侵犯着${target_name}直到喉咙深处的${player_name}大腿不停地撞过去，而${player_name}无视那样继续把阴茎插进喉咙深处抽送着。`,
        );
        await era.printAndWait(
          `${target_name}翻着白眼，只是让牙齿不碰到阴茎就已经竭尽全力了……`,
        );
      } else {
        await era.printAndWait(
          `「嗯咕唔？！嗯咕嗯唔……嗯咕……咕哈……咳咳……这样不行啊……不要爱……嗯咕唔？！」`,
        );
        await era.printAndWait(
          `${player_name}压住抗议着的${target_name}的头、开始彻底的侵犯着她的喉咙深处……`,
        );
      }
      // CFLAG:TARGET:381  = 1（变量语义：CFLAG 族，TARGET:381）
      era.set(`cflag:${target}:381`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:381`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「哦呵呵、又要侵犯嘴里……喉咙深处了呢……好的、请♪」`,
          );
          await era.printAndWait(
            `${player_name}抓住大大的张开嘴${target_name}的头，一口气把阴茎插进了喉咙深处。`,
          );
          await era.printAndWait(
            `「嗯咕呼？！嗯呼……嗯……嗯咕嗯咕呼……嗯嗯嗯咕唔！」`,
          );
          await era.printAndWait(
            `听着${target_name}那痛苦的声音，${player_name}为了追求快乐而开始侵犯喉咙深处……`,
          );
        } else {
          await era.printAndWait(
            `「嗯咕呼……嗯……嗯……嗯呼${heart(1)} 嗯呼嗯嗯嗯唔${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的喉咙深处被侵犯这发出了灼热的吐息，漏出了甜美的声音。看来是相当喜欢阴茎吧。`,
          );
          await era.printAndWait(
            `「嗯咕……继续侵犯我的喉咙……只用喉咙好像就快要去了……嗯咕${heart(1)}」`,
          );
          await era.printAndWait(
            `不自觉的抚摸着说出这种可爱的话的${target_name}的头、${player_name}继续动着腰……`,
          );
        }
        // CFLAG:381  = 5（变量语义：CFLAG 族，381）
        era.set(`cflag:${target}:381`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:381`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「好、好的……请彻底的侵犯我的喉咙深处吧……嗯啊啊……嗯咕……嗯……嗯……嗯呼${heart(1)}」`,
        );
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `${player_name}把阴茎插进${target_name}的喉咙深处，把喉咙塞到快要窒息的程度，然后再慢慢的拔出来。`,
          );
          await era.printAndWait(
            `「咳咳……咳咳……我、我的喉咙……继续侵犯吧……嗯唔？！嗯咕……嗯呼！」`,
          );
          await era.printAndWait(
            `${player_name}享受着喉咙被侵犯而翻着白眼的${target_name}的表情继续动着腰……`,
          );
        } else {
          await era.printAndWait(
            `${player_name}抓住${target_name}的头，像是再用耻骨殴打鼻子那样插入着喉咙深处。`,
          );
          await era.printAndWait(`「嗯咕嗯呼！嗯咕……嗯呜呜……嗯呼${heart(1)}」`);
          await era.printAndWait(
            `看着因为这样粗暴的行为而发出甜美的声音${target_name}，${player_name}苦笑着为了迎接绝顶而继续动着腰……`,
          );
        }
        // CFLAG:381  = 4（变量语义：CFLAG 族，381）
        era.set(`cflag:${target}:381`, 4);
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:381`) <= 2 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「嗯咕呼！嗯！嗯咕……呼呼……嗯咕！嗯咕啊咕～！」`,
          );
          await era.printAndWait(
            `${player_name}时快时慢的侵犯着${target_name}的喉咙深处。`,
          );
          await era.printAndWait(
            `${target_name}翻着白眼，只是让牙齿不碰到阴茎就已经竭尽全力了……`,
          );
        } else {
          await era.printAndWait(`「嗯咕？！嗯嗯呼……嗯嗯嗯咕唔！」`);
          await era.printAndWait(
            `被侵犯着喉咙深处的${target_name}的大腿不停地抖动着，但${player_name}无视那个像要把喉咙深处擦掉一层一样抽送着阴茎。`,
          );
          await era.printAndWait(
            `${target_name}翻着白眼，只是让牙齿不碰到阴茎就已经竭尽全力了……`,
          );
        }
        // CFLAG:381  = 3（变量语义：CFLAG 族，381）
        era.set(`cflag:${target}:381`, 3);
      } else if (era0(`cflag:${target}:381`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「嗯咕嗯啊……嗯咕……噗哈……咳咳……不、不要再这样了……嗯咕唔？！」`,
        );
        await era.printAndWait(
          `${player_name}压住抗议的${target_name}的头、开始彻底侵犯她的喉咙深处。`,
        );
        await era.printAndWait(
          `有时牙齿会碰到阴茎，原因大概是因为强行插进喉咙深处引起的呕吐吧。`,
        );
        await era.printAndWait(
          `「呕……咳咳……咕呜呜咳……求、求你了……我可以普通的舔那之上就……嗯咕——！」`,
        );
        await era.printAndWait(
          `${player_name}直到${target_name}变得更听话为止一直侵犯着她的喉咙深处……`,
        );
        // CFLAG:381  = 2（变量语义：CFLAG 族，381）
        era.set(`cflag:${target}:381`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 87) {
    const p = piercing_state.p; // 跨 CALL TRAIN_MESSAGE_B 存活的全局单字母变量 p（com87() 写入，见 piercing-state.js）

    if (era0(`cflag:${target}:348`) == 0) {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(`她偷偷看了一眼旁边的助手、脸上烧得厉害。`);
      } else if (era0(`talent:${target}:76`) == 1) {
        if (era0(`cflag:${target}:7`) & p) {
          await era.printAndWait(
            `${target_name}因为皮肤第一次被打孔而痛的不禁皱着眉。`,
          );

          if (p == 1) {
            await era.printAndWait(
              `「啊啊……敏感度上升了啊……来吧拉一下试试吧……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}的完全勃起，两个乳头上的环闪闪发着光……`,
            );
          } else if (p == 2) {
            await era.printAndWait(
              `「哦呵呵、在这里装上漂亮的宝石的话就能摄影了呢……♪」`,
            );
            await era.printAndWait(
              `${target_name}的肚脐上附有宝石的环闪闪发着光……`,
            );
          } else if (p == 4) {
            await era.printAndWait(
              `「看见这个的话马上就能明白我是有多么淫乱了呢」`,
            );
            await era.printAndWait(
              `${target_name}一边左右拉开阴唇上的环一边笑着……`,
            );
          } else if (p == 8) {
            if (era0(`talent:${target}:121`) || era0(`talent:${target}:122`)) {
              await era.printAndWait(`「哦呵呵……肉棒变得这么棒了呢……♪」`);
              await era.printAndWait(
                `${target_name}舔了舔嘴唇，撸着阴茎炫耀着上面的环……`,
              );
            } else {
              await era.printAndWait(
                `「啊啊……这个阴蒂上的环是魔王大人的隶属之印呢……${heart(1)}」`,
              );
              await era.printAndWait(`${target_name}的阴蒂勃起着笑着……`);
            }
          } else if (p == 16) {
            await era.printAndWait(`「这么样魔王大人……适合我吗？」`);
            await era.printAndWait(
              `${target_name}下流的射出舌头、炫耀着舌尖上的环……`,
            );
          } else if (p == 32) {
            await era.printAndWait(
              `「呐，不来和我接吻，确认一下环的情况吗？」`,
            );
            await era.printAndWait(
              `${target_name}舔了舔嘴唇，唇上的环闪闪发着光……`,
            );
          } else if (p == 64) {
            await era.printAndWait(
              `「如果知道我在这种地方穿上环，狂王大人会是什么表情呢？」`,
            );
            await era.printAndWait(`${target_name}的鼻子上的环闪闪发着光……`);
          }
        } else {
          await era.printAndWait(
            `${target_name}露出了好像被夺走了什么重要的东西一样的表情……`,
          );
        }
      } else if (era0(`talent:${target}:85`) == 1) {
        if (era0(`cflag:${target}:7`) & p) {
          await era.printAndWait(
            `${target_name}因为皮肤第一次被打孔而痛的不禁皱着眉。`,
          );

          if (p == 1) {
            await era.printAndWait(
              `「啊啊……用乳头收下环什么的……谢谢您魔王大人${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}的勃起乳头上特大号的环闪闪发着光……`,
            );
          } else if (p == 2) {
            await era.printAndWait(
              `「哦呵呵、这是时尚呢。这样王都好像也会流行起来呢♪」`,
            );
            await era.printAndWait(`${target_name}抚摸着肚脐周围确认这情况……`);
          } else if (p == 4) {
            await era.printAndWait(
              `「啊啊……已经只能让魔王大人看了啊……${heart(1)}」`,
            );
            await era.printAndWait(
              `虽然${target_name}害羞的挡住了股间，${player_name}还是让她把手让开，欣赏着阴唇上的闪闪发光的环……`,
            );
          } else if (p == 8) {
            if (era0(`talent:${target}:121`) || era0(`talent:${target}:122`)) {
              await era.printAndWait(
                `「啊啊……啊……我的……我快要变成肉棒笨蛋了啊♪」`,
              );
              await era.printAndWait(
                `${target_name}兴奋的勃起着，摇动的肉棒上环卡啦卡啦的响着……`,
              );
            } else {
              await era.printAndWait(
                `「呵呵呵……这个环是我从属于魔王大人的证明啊……啊啊啊${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}虽然满脸通红，但还是为了让环能清楚地被看见而分开了双腿……`,
              );
            }
          } else if (p == 16) {
            await era.printAndWait(
              `「呐、真的在舌头上穿上环接吻就会更舒服吗……？」`,
            );
            await era.printAndWait(
              `${target_name}不安的看了看舌尖，祈求着接吻……`,
            );
          } else if (p == 32) {
            await era.printAndWait(
              `「呵呵呵、合适吗？……嗯？很合适？你说很可爱？啊啊、好开心啊……」`,
            );
            await era.printAndWait(`${target_name}因为唇环被夸奖而陶醉着……`);
          } else if (p == 64) {
            await era.printAndWait(
              `「呐、真的合适吗？如果很可笑的话就太过分了……」`,
            );
            await era.printAndWait(`${target_name}不安的问着关于鼻环的感想……`);
          }
        } else {
          await era.printAndWait(
            `${target_name}露出了好像被夺走了什么重要的东西一样的表情……`,
          );
        }
      } else {
        if (era0(`cflag:${target}:7`) & p) {
          await era.printAndWait(
            `${target_name}因为皮肤第一次被打孔而痛的不禁皱着眉。`,
          );

          if (p == 1) {
            await era.printAndWait(
              `「啊啊！在我美丽的肌肤上装这么下流的东西！……绝、绝饶不了你……！」`,
            );
            await era.printAndWait(
              `${target_name}的敏感的乳头因为被环穿过而完全勃起着……`,
            );
          } else if (p == 2) {
            await era.printAndWait(`「这个环是你选的？真是没品位啊……」`);
            await era.printAndWait(`${target_name}对环的设计好像不满意……`);
          } else if (p == 4) {
            await era.printAndWait(
              `「快、快点去下来！带着这种东西的话……我没法回到狂王大人哪里去啊……！」`,
            );
            await era.printAndWait(
              `${target_name}两边的阴唇都挂上了设计很下流的环。`,
            );
            await era.printAndWait(
              `理所当然地进行了${target_name}的手无法取下来的加工……`,
            );
          } else if (p == 8) {
            if (era0(`talent:${target}:121`) || era0(`talent:${target}:122`)) {
              await era.printAndWait(`「不要……不……不……不要这样啊……！」`);
              await era.printAndWait(
                `被在强行长出来的阴茎上穿上环的${target_name}好像快要疯了……`,
              );
            } else {
              await era.printAndWait(
                `「呜咕……呜……咦……这种东西……这种东西一点都都不可能会舒服吧……唔唔」`,
              );
              await era.printAndWait(
                `安装在${target_name}的阴蒂上的环给予着${target_name}强烈的刺激。`,
              );
              await era.printAndWait(
                `因为屈辱和疼痛而流出着大颗的眼泪的${target_name}瞪着${player_name}………`,
              );
            }
          } else if (p == 16) {
            await era.printAndWait(`「不、不要……别碰我！呜咕……呜呜……！」`);
            await era.printAndWait(
              `${player_name}为了检查环的位置的愈合情况而拉出了${target_name}的舌头。`,
            );
            await era.printAndWait(`「呜咕……咕……」`);
            await era.printAndWait(
              `看到因疼痛而哭泣着的${target_name}舌头上的穿环好好愈合着、${player_name}放开了${target_name}………`,
            );
          } else if (p == 32) {
            await era.printAndWait(
              `「嗯、被装上这种东西的话吃什么东西都会变得很辛苦……能不能快点取下来？」`,
            );
            await era.printAndWait(
              `听到${player_name}的、「这样的话就给你混入精液的流食吧？」的提案的${target_name}生气的连耳朵都红了……`,
            );
          } else if (p == 64) {
            await era.printAndWait(
              `「我见过异国之人戴过类似的装饰……如果不是被你装上就好了！」`,
            );
            await era.printAndWait(
              `${target_name}看来因为鼻环而稍微有点不高兴……`,
            );
          }
        } else {
          await era.printAndWait(
            `${target_name}露出了「可恶的东西终于取下来了」的安心的表情……`,
          );
        }
      }
      // CFLAG:TARGET:348  = 1（变量语义：CFLAG 族，TARGET:348）
      era.set(`cflag:${target}:348`, 1);
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:348`) <= 3 || era0('flag:7') == 2)
      ) {
        if (era0(`cflag:${target}:7`) & p) {
          await era.printAndWait(
            `${target_name}因为肌肤被开洞的疼痛而不禁皱起了眉。`,
          );

          if (p == 1) {
            await era.printAndWait(
              `「啊啊……敏感度上升了啊……来吧拉一下试试吧……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}的完全勃起，两个乳头上的环闪闪发着光……`,
            );
          } else if (p == 2) {
            await era.printAndWait(
              `「哦呵呵、在这里装上漂亮的宝石的话就能摄影了呢……♪」`,
            );
            await era.printAndWait(
              `${target_name}的肚脐上附有宝石的环闪闪发着光……`,
            );
          } else if (p == 4) {
            await era.printAndWait(
              `「看见这个的话马上就能明白我是有多么淫乱了呢」`,
            );
            await era.printAndWait(
              `${target_name}一边左右拉开阴唇上的环一边笑着……`,
            );
          } else if (p == 8) {
            if (era0(`talent:${target}:121`) || era0(`talent:${target}:122`)) {
              await era.printAndWait(`「哦呵呵……肉棒变得这么棒了呢……♪」`);
              await era.printAndWait(
                `${target_name}舔了舔嘴唇，撸着阴茎炫耀着上面的环……`,
              );
            } else {
              await era.printAndWait(
                `「啊啊……这个阴蒂上的环是魔王大人的隶属之印呢……${heart(1)}」`,
              );
              await era.printAndWait(`${target_name}的阴蒂勃起着笑着……`);
            }
          } else if (p == 16) {
            await era.printAndWait(`「这么样魔王大人……适合我吗？」`);
            await era.printAndWait(
              `${target_name}下流的射出舌头、炫耀着舌尖上的环……`,
            );
          } else if (p == 32) {
            await era.printAndWait(
              `「呐，不来和我接吻，确认一下环的情况吗？」`,
            );
            await era.printAndWait(
              `${target_name}舔了舔嘴唇，唇上的环闪闪发着光……`,
            );
          } else if (p == 64) {
            await era.printAndWait(
              `「如果知道我在这种地方穿上环，狂王大人会是什么表情呢？」`,
            );
            await era.printAndWait(`${target_name}的鼻子上的环闪闪发着光……`);
          }
        } else {
          await era.printAndWait(
            `${target_name}露出了好像被夺走了什么重要的东西一样的表情……`,
          );
        }
        // CFLAG:348  = 4（变量语义：CFLAG 族，348）
        era.set(`cflag:${target}:348`, 4);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:348`) <= 2 || era0('flag:7') == 2)
      ) {
        if (era0(`cflag:${target}:7`) & p) {
          await era.printAndWait(
            `${target_name}咬着嘴唇忍耐着肌肤被开洞的疼痛。`,
          );

          if (p == 1) {
            await era.printAndWait(
              `「啊啊……用乳头收下环什么的……谢谢您魔王大人${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}的勃起乳头上特大号的环闪闪发着光……`,
            );
          } else if (p == 2) {
            await era.printAndWait(
              `「哦呵呵、这是时尚呢。这样王都好像也会流行起来呢♪」`,
            );
            await era.printAndWait(`${target_name}抚摸着肚脐周围确认这情况……`);
          } else if (p == 4) {
            await era.printAndWait(
              `「啊啊……已经只能让魔王大人看了啊……${heart(1)}」`,
            );
            await era.printAndWait(
              `虽然${target_name}害羞的挡住了股间，${player_name}还是让她把手让开，欣赏着阴唇上的闪闪发光的环……`,
            );
          } else if (p == 8) {
            if (era0(`talent:${target}:121`) || era0(`talent:${target}:122`)) {
              await era.printAndWait(
                `「啊啊……啊……我的……我快要变成肉棒笨蛋了啊♪」`,
              );
              await era.printAndWait(
                `${target_name}兴奋的勃起着，摇动的肉棒上环卡啦卡啦的响着……`,
              );
            } else {
              await era.printAndWait(
                `「呵呵呵……这个环是我从属于魔王大人的证明啊……啊啊啊${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}虽然满脸通红，但还是为了让环能清楚地被看见而分开了双腿……`,
              );
            }
          } else if (p == 16) {
            await era.printAndWait(
              `「呐、真的在舌头上穿上环接吻就会更舒服吗……？」`,
            );
            await era.printAndWait(
              `${target_name}不安的看了看舌尖，祈求着接吻……`,
            );
          } else if (p == 32) {
            await era.printAndWait(
              `「呵呵呵、合适吗？……嗯？很合适？你说很可爱？啊啊、好开心啊……」`,
            );
            await era.printAndWait(`${target_name}因为唇环被夸奖而陶醉着……`);
          } else if (p == 64) {
            await era.printAndWait(
              `「呐、真的合适吗？如果很可笑的话就太过分了……」`,
            );
            await era.printAndWait(`${target_name}不安的问着关于鼻环的感想……`);
          }
        } else {
          await era.printAndWait(
            `${target_name}露出了好像被夺走了什么重要的东西一样的表情……`,
          );
        }
        // CFLAG:348  = 3（变量语义：CFLAG 族，348）
        era.set(`cflag:${target}:348`, 3);
      } else if (era0(`cflag:${target}:348`) <= 1 || era0('flag:7') == 2) {
        if (era0(`cflag:${target}:7`) & p) {
          await era.printAndWait(
            `${target_name}因为肌肤被开洞的疼痛而不禁悲鸣了起来。`,
          );

          if (p == 1) {
            await era.printAndWait(
              `「啊啊！在我美丽的肌肤上装这么下流的东西！……绝、绝饶不了你……！」`,
            );
            await era.printAndWait(
              `${target_name}的敏感的乳头因为被环穿过而完全勃起着……`,
            );
          } else if (p == 2) {
            await era.printAndWait(`「这个环是你选的？真是没品位啊……」`);
            await era.printAndWait(`${target_name}对环的设计好像不满意……`);
          } else if (p == 4) {
            await era.printAndWait(
              `「快、快点去下来！带着这种东西的话……我没法回到狂王大人哪里去啊……！」`,
            );
            await era.printAndWait(
              `${target_name}两边的阴唇都挂上了设计很下流的环。`,
            );
            await era.printAndWait(
              `理所当然地进行了${target_name}的手无法取下来的加工……`,
            );
          } else if (p == 8) {
            if (era0(`talent:${target}:121`) || era0(`talent:${target}:122`)) {
              await era.printAndWait(`「不要……不……不……不要这样啊……！」`);
              await era.printAndWait(
                `被在强行长出来的阴茎上穿上环的${target_name}好像快要疯了……`,
              );
            } else {
              await era.printAndWait(
                `「呜咕……呜……咦……这种东西……这种东西一点都都不可能会舒服吧……唔唔」`,
              );
              await era.printAndWait(
                `安装在${target_name}的阴蒂上的环给予着${target_name}强烈的刺激。`,
              );
              await era.printAndWait(
                `因为屈辱和疼痛而流出着大颗的眼泪的${target_name}瞪着${player_name}………`,
              );
            }
          } else if (p == 16) {
            await era.printAndWait(`「不、不要……别碰我！呜咕……呜呜……！」`);
            await era.printAndWait(
              `${player_name}为了检查环的位置的愈合情况而拉出了${target_name}的舌头。`,
            );
            await era.printAndWait(`「呜咕……咕……」`);
            await era.printAndWait(
              `看到因疼痛而哭泣着的${target_name}舌头上的穿环好好愈合着、${player_name}放开了${target_name}………`,
            );
          } else if (p == 32) {
            await era.printAndWait(
              `「嗯、被装上这种东西的话吃什么东西都会变得很辛苦……能不能快点取下来？」`,
            );
            await era.printAndWait(
              `听到${player_name}的、「这样的话就给你混入精液的流食吧？」的提案的${target_name}生气的连耳朵都红了……`,
            );
          } else if (p == 64) {
            await era.printAndWait(
              `「我见过异国之人戴过类似的装饰……如果不是被你装上就好了！」`,
            );
            await era.printAndWait(
              `${target_name}看来因为鼻环而稍微有点不高兴……`,
            );
          }
        } else {
          await era.printAndWait(
            `${target_name}${target_name}露出了「可恶的东西终于取下来了」的安心的表情……`,
          );
        }
        // CFLAG:348  = 2（变量语义：CFLAG 族，348）
        era.set(`cflag:${target}:348`, 2);
      }
    }
    return 0;
  }
}

/**
 * dog_kojo_7：兽奸PLAY专用口上（`TEQUIP:89` 生效时由 `kojo_message_com_7` 岔入）。
 *
 * == 语感（K7 = 金红桃，取自本文件自己的正文）==
 *
 * - **自称「我」**（全文件 1005 处；`kojo-k7-heart.js:1684`「呵呵、你这种人也
 *   想爱抚我？」、`:12738`「没有魔王大人的命令的话…明明不能做」），
 *   兽奸这一层她自称**「魔王大人的一只雌犬」**（`:687`）。
 * - **称呼调教者「魔王大人」**（全文件 400 处；`:12717`/`:12747`/`:12814`）。
 *   早期抗拒时才用「你」（`:1684`/`:12793`），不用玛奥的「主人」（K5「主人」387 处，
 *   K7 只有 7 处、且都是「我的主人只有魔王大人一个人」这种第三人称指代，`:470`）。
 * - **句尾**：拖长音「…」「——」+ 轻语气词「哦 / 吧 / 呢 / 哟 / ♪」（`:1716`
 *   「更进一步也不要紧哦？」、`:12729`「我就要袭击过去了呦…」、`:12702`「♪」），
 *   高潮处「啊哈 / 呵呵 / 啊嗯」（`:12805`「啊啊嗯…继续让我变得舒服吧」）。
 * - **态度**：原「魔王亲卫队队长」的高贵（`:12300`「被称呼为亲卫队队长的时候的
 *   高贵已经一点碎片都不剩了」）→ 淫乱期主动求、炫耀（`:713`「把我的身体弄得
 *   乱七八糟也没有关系哦」、`:687`）。
 * - **兽**：K7 正文里就是**野狗**（`:12707`「啊啊…野狗的…想要野狗的肉棒！」、
 *   `:12709`「一边想象着被野狗侵犯一边疯狂的自慰着」）。
 *
 * == 六档基调（沿用 K5 `DOG` 的既定语义，`kojo-k5-thicken.js:1798-1817`）==
 *
 * 比普通调教**更沉**：**抗拒 → 认命 → 麻木 → 反过来迎合**。
 * `2` 求救挣扎（还想着有人来救）／`3` 认命（不喊了，只咬牙）／
 * `4` 麻木（身体自己反应、她为此厌恶自己）／`5` 只肯在他面前哭（把他当唯一依靠）／
 * `6` 接受并沉溺（不再当它是惩罚）／`7` 反过来迎合（主动配合、炫耀自己受得住）。
 * COM43 的 `8/9/10` 是同一曲线在「眼罩」这条更长的阶梯上的延续。
 *
 * == 本层结构 ==
 *
 * 移植时 155 处 `PRINTFORMW` 全部是空串（有结构、没内容）。本次**只填空串**，
 * 状态机（`cflag:${target}:301-357`/`444` 的读写、`mark:2`/`talent` 判据、
 * `// CFLAG:xxx = N` 注释、`return 0`）与分支顺序**一字未动**。
 * 台词不用 `{T}`/`{ADDR}` 占位（本函数没有 `fill` 通道），直接按 K7 自称
 * 「我」+ 称呼「魔王大人」写，心之器用本文件自己的 `${heart(1)}`。
 * 原版只有 `PRINT`（无 W）的空行（本函数 6 处 `await era.print('')`）保持原样，
 * 不在本次范围内。
 *
 * SELECTCOM 覆盖：`0/1/5/6/9/21/27/30/31/34/37/43/56`（13 条）。
 *
 * @param {(n: number) => number} [rand] RAND:N 的随机源
 * @returns {Promise<number>} 0
 */
async function dog_kojo_7(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;

  if (era_flag.selectcom == 0) {
    if (era0(`cflag:${target}:301`) == 0) {
      if (era0(`mark:${target}:2`) >= 2) {
        await era.printAndWait(`「唔……魔王大人、要摸就摸吧……反正、反正我早就不干净了……啊……」`);
      } else {
        await era.printAndWait(`「住手……！别在那些野狗面前碰我……！我、我可是魔王大人亲卫队的队长……！」`);
      }
      // CFLAG:301  = 1（变量语义：CFLAG 族，301）
      era.set(`cflag:${target}:301`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (era0(`cflag:${target}:301`) <= 6 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「魔王大人摸的话……我、我还撑得住哦${heart(1)}……比那些野狗的手……舒服太多了呢……」`);
        // CFLAG:301  = 7（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:301`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「啊……魔王大人的手……我、我已经离不开这只手了${heart(1)}」`);
        // CFLAG:301  = 6（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:301`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……魔王大人……只有您的手……能让我不叫出声来……」`);
        // CFLAG:301  = 5（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:301`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……唔……明明只是被摸而已……为什么我的腰会自己抬起来……真恶心……」`);
        // CFLAG:301  = 4（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 4);
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (era0(`cflag:${target}:301`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……嗯。随便您吧……我、已经不打算再喊了……」`);
        // CFLAG:301  = 3（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 3);
      } else if (
        era0(`mark:${target}:2`) <= 1 &&
        (era0(`cflag:${target}:301`) <= 1 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「不要……！谁来……谁来救救我……魔王大人、求您把它们赶走……！」`);
        // CFLAG:301  = 2（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 1) {
    if (era0(`cflag:${target}:302`) == 0) {
      if (era0(`talent:${target}:0`) == 1) {
        await era.printAndWait(`「那、那里连魔王大人都还没碰过……被那种舌头舔的话……不行、绝对不行……！」`);
      } else {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「又要舔……？哈……魔王大人就那么想看我被野狗弄过的样子吗……」`);
      }
      // CFLAG:302  = 1（变量语义：CFLAG 族，302）
      era.set(`cflag:${target}:302`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (era0(`cflag:${target}:302`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……魔王大人、再深一点……里面、里面还想要${heart(1)}」`);
        // CFLAG:302  = 6（变量语义：CFLAG 族，302）
        era.set(`cflag:${target}:302`, 6);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:302`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……脏的……那里刚刚才被野狗弄过……魔王大人、别舔那种地方……啊……」`);
        // CFLAG:302  = 5（变量语义：CFLAG 族，302）
        era.set(`cflag:${target}:302`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:302`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「啊……！为、为什么……明明觉得恶心……为什么我的腰会自己迎上去……」`);
        // CFLAG:302  = 4（变量语义：CFLAG 族，302）
        era.set(`cflag:${target}:302`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:302`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……唔。舔吧。我不会再叫了。」`);
        // CFLAG:302  = 3（变量语义：CFLAG 族，302）
        era.set(`cflag:${target}:302`, 3);
      } else if (era0(`cflag:${target}:302`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「不要……！求求了，别让它用舌头……那样的话我、我会疯掉的……！」`);
        // CFLAG:302  = 2（变量语义：CFLAG 族，302）
        era.set(`cflag:${target}:302`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 5) {
    if (era0(`cflag:${target}:306`) == 0) {
      if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「魔王大人……我的胸口……已经只认得您的手了……啊、请、请温柔一点……」`);
      } else {
        await era.printAndWait(`「别碰……！那里的牙印还没消……魔王大人是想提醒我、我已经是畜生了吗……！」`);
      }
      // CFLAG:TARGET:306  = 1（变量语义：CFLAG 族，TARGET:306）
      era.set(`cflag:${target}:306`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (era0(`cflag:${target}:306`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「魔王大人、揉吧……这对奶子现在就是为您长的哦${heart(1)}」`);
        // CFLAG:306  = 6（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 6);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:306`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……魔王大人……捏着这里的时候，我、我就只想靠着您了……」`);
        // CFLAG:306  = 5（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:306`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……那里……明明被那些野狗咬过……为什么被您碰却这么烫……」`);
        // CFLAG:306  = 4（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 4);
      } else if (
        era0(`abl:${target}:1`) >= 3 &&
        (era0(`cflag:${target}:306`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……嗯。您要揉就揉吧……我不会再躲了。」`);
        // CFLAG:306  = 3（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 3);
      } else if (era0(`cflag:${target}:306`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「住手……！被、被那么多人看着……亲卫队队长的胸口……！呜……！」`);
        // CFLAG:306  = 2（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 6) {
    if (era0(`cflag:${target}:307`) == 0 && game.train.初吻与自我口上) {
      if (era0(`talent:${target}:136`) == 1) {
        await era.printAndWait(`「唔……魔王大人、亲我吧……把那些野狗的味道……全部盖掉吧${heart(1)}」`);
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「唔……嗯……魔王大人的嘴唇……比刚才那些东西的好太多了${heart(1)}」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「唔……魔王大人……我、我明明不该在这种时候觉得安心的……唔……」`);
      } else {
        await era.printAndWait(`「唔……！放、放开……！您亲我的时候手在做什么……！」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      era.set(`cflag:${target}:307`, 1);
      return 0;
    } else if (era0(`cflag:${target}:307`) == 0) {
      if (era0(`talent:${target}:136`) == 1) {
        await era.printAndWait(`「唔嗯……魔王大人……再来一次……我、我还想要${heart(1)}」`);
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「嗯……啾……呵呵、您尝到的都是野狗的味道吧？那也没关系……唔……${heart(1)}」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「唔……魔王大人……让我、让我把嘴里的东西吐掉再……唔嗯……」`);
      } else {
        await era.printAndWait(`「唔……唔……！别、别把舌头伸进来……我嘴里、我嘴里都是……！」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      era.set(`cflag:${target}:307`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (era0(`cflag:${target}:307`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……魔王大人……只要您肯亲我、我就什么都不在乎了${heart(1)}」`);
        // CFLAG:307  = 6（变量语义：CFLAG 族，307）
        era.set(`cflag:${target}:307`, 6);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:307`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「唔……魔王大人……您亲我的时候，我才能不哭出来……」`);
        // CFLAG:307  = 5（变量语义：CFLAG 族，307）
        era.set(`cflag:${target}:307`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:307`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……唔、嗯……我的手、我的手为什么不把您推开……」`);
        // CFLAG:307  = 4（变量语义：CFLAG 族，307）
        era.set(`cflag:${target}:307`, 4);
      } else if (
        era0(`abl:${target}:10`) >= 2 &&
        (era0(`cflag:${target}:307`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……嗯。您想亲就亲吧。」`);
        // CFLAG:307  = 3（变量语义：CFLAG 族，307）
        era.set(`cflag:${target}:307`, 3);
      } else if (era0(`cflag:${target}:307`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「唔……！别用那张刚被野狗弄过的嘴……碰我……！」`);
        // CFLAG:307  = 2（变量语义：CFLAG 族，307）
        era.set(`cflag:${target}:307`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 9) {
    if (era0(`cflag:${target}:310`) == 0) {
      if (era0(`talent:${target}:136`) == 1) {
        await era.printAndWait(`「舔吧……魔王大人想舔哪里都行哦……那里现在也是魔王大人的了${heart(1)}」`);
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「啊……那里……好吧，反正我全身上下都被您看光了${heart(1)}」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「那、那种地方……魔王大人、为什么会想舔那种地方……唔……」`);
      } else {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「不要……！那里不行的……！刚刚才被那些东西……！住手、住手啊……！」`);
      }
      // CFLAG:TARGET:310  = 1（变量语义：CFLAG 族，TARGET:310）
      era.set(`cflag:${target}:310`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (era0(`cflag:${target}:310`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「呜……好、好舒服……魔王大人、再多一点${heart(1)}」`);
        // CFLAG:310  = 6（变量语义：CFLAG 族，310）
        era.set(`cflag:${target}:310`, 6);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:310`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「魔王大人……别、别舔那里……我会、我会变得奇怪的……」`);
        // CFLAG:310  = 5（变量语义：CFLAG 族，310）
        era.set(`cflag:${target}:310`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:310`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……唔、好羞耻……为什么被舔这里会……我的脚趾自己蜷起来了……」`);
        // CFLAG:310  = 4（变量语义：CFLAG 族，310）
        era.set(`cflag:${target}:310`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:310`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……随您吧。我已经……不打算抵抗了。」`);
        // CFLAG:310  = 3（变量语义：CFLAG 族，310）
        era.set(`cflag:${target}:310`, 3);
      } else if (era0(`cflag:${target}:310`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「呜……不要……！谁来……谁来帮帮我……！」`);
        // CFLAG:310  = 2（变量语义：CFLAG 族，310）
        era.set(`cflag:${target}:310`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 21) {
    if (era0(`cflag:${target}:322`) == 0) {
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:136`) == 1) {
          await era.printAndWait(`「来吧……魔王大人……就算是第一次、我也会好好忍住的哦${heart(1)}」`);
        } else if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「唔……我明明是第一次……可是身体已经在等着了……魔王大人、请……」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「那、那种姿势……魔王大人、我、我还是第一次……请温柔一点……」`);
        } else {
          await era.printAndWait(`「不要……！那种姿势……我还是、我还是第一次……！别过来……！」`);
        }
      } else {
        if (era0(`talent:${target}:136`) == 1) {
          await era.printAndWait(`「魔王大人、来吧……从后面的话我早就习惯了哦${heart(1)}」`);
        } else if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「唔……又是从后面……好吧，反正我很清楚该怎么让您满意${heart(1)}」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「啊……魔王大人……从后面的话……请不要让我看到您的脸……」`);
        } else {
          await era.printAndWait(`「又、又要从后面……！为什么您总要……呜……不要……！」`);
        }
      }
      // CFLAG:322  = 1（变量语义：CFLAG 族，322）
      era.set(`cflag:${target}:322`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (era0(`cflag:${target}:322`) <= 6 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「来吧，魔王大人……从后面就好……我、我还撑得住哦${heart(1)}」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「啊哈……这次就让您看看……我到底能承受多少呢${heart(1)}」`);
        } else {
          await era.printAndWait(`「不用管我……像对那些野狗一样用力也没关系哦${heart(1)}」`);
        }
        // CFLAG:322  = 7（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:322`) <= 5 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「呜……魔王大人、再、再深一点……我还想要${heart(1)}」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「啊……好舒服……后面、后面已经完全是魔王大人的形状了${heart(1)}」`);
        } else {
          await era.printAndWait(`「嗯啊……请、请不要停下来……我要、我要去了${heart(1)}」`);
        }
        // CFLAG:322  = 6（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:322`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「魔王大人……抓着我的腰……别、别放开我……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「嗯……魔王大人……我、我只有您了……」`);
        } else {
          await era.printAndWait(`「……魔王大人、我忍不住了……请、请抱着我……」`);
        }
        // CFLAG:322  = 5（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (era0(`cflag:${target}:322`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「……呜、好涨……明明刚才那些野狗弄过……为什么您进来更烫……」`);
        // CFLAG:322  = 4（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:322`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……嗯。进来吧。我不喊了。」`);
        // CFLAG:322  = 3（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 3);
      } else if (era0(`cflag:${target}:322`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「不要……！今天已经……已经被那些东西弄过那么多次了……！放过我……！」`);

        // CFLAG:322  = 2（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 27) {
    if (era0(`cflag:${target}:328`) == 0) {
      if (era0(`talent:${target}:136`) == 1) {
        await era.printAndWait(`「那里也来吧……魔王大人的话、哪里都可以哦${heart(1)}」`);
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「唔……那里也要……好吧，反正前面后面我都已经被用惯了${heart(1)}」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「那、那里……魔王大人、那里真的不行的……可是……」`);
      } else {
        await era.printAndWait(`「不要……！那里连那些野狗都……！住手、住手啊……！」`);
      }
      // CFLAG:TARGET:328  = 1（变量语义：CFLAG 族，TARGET:328）
      era.set(`cflag:${target}:328`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:328`) <= 6 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「来吧……魔王大人、我的后面早就准备好了哦${heart(1)}」`);
        } else {
          await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「啊哈……您想看的话、我就自己把腰抬起来${heart(1)}」`);
        }
        // CFLAG:328  = 7（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:328`) <= 5 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「呜……后面、后面还要……魔王大人、再用力一点${heart(1)}」`);
        } else {
          await era.printAndWait(`「唔嗯……好深……魔王大人、我要被您弄坏了${heart(1)}」`);
        }
        // CFLAG:328  = 6（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:328`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「……魔王大人、慢慢来……我会忍住的……嗯……」`);
        } else {
          await era.printAndWait(`「啊……那里、那里不行……可是……可是请别停……」`);
        }
        // CFLAG:328  = 5（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:328`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……唔、好胀……明明觉得很脏……身体却在欢迎它……」`);
        // CFLAG:328  = 4（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 4);
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:328`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……进来吧。我不会再叫了。」`);
        // CFLAG:328  = 3（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 3);
      } else if (era0(`cflag:${target}:328`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「不要……！那里真的不行……！我求您了……！」`);
        // CFLAG:328  = 2（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 30) {
    if (era0(`cflag:${target}:331`) == 0) {
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「呵呵……魔王大人、今天让我来服侍您吧……您什么都不用做哦${heart(1)}」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「这、这种时候还要我做这个……好吧，我、我试试……」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「……唔、手、手在抖……但是我会做好的……」`);
      } else {
        await era.printAndWait(`「为什么……！为什么连这种事都要我做……！我、我可是……！」`);
      }
      // CFLAG:TARGET:331  = 1（变量语义：CFLAG 族，TARGET:331）
      era.set(`cflag:${target}:331`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:331`) <= 6 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「魔王大人、看好了……我会让您舒服到说不出话的哦${heart(1)}」`);
        } else {
          await era.printAndWait(`「呵呵……我的手艺、比那些野狗舔的更好吧？${heart(1)}」`);
        }
        // CFLAG:331  = 7（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:331`) <= 5 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「嗯……还要吗……魔王大人、我、我可以一直做下去${heart(1)}」`);
        } else {
          await era.printAndWait(`「啊……它在我手里变大了……好开心${heart(1)}」`);
        }
        // CFLAG:331  = 6（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:331`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「这样……可以吗……魔王大人、请、请告诉我……」`);
        } else {
          await era.printAndWait(`「唔……我、我做得不好的话……请骂我……」`);
        }
        // CFLAG:331  = 5（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:331`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……唔、弄、弄脏了……为什么我却不想停下来……」`);
        // CFLAG:331  = 4（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 4);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:331`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……嗯。我照做就是了。」`);
        // CFLAG:331  = 3（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 3);
      } else if (era0(`cflag:${target}:331`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「不、不要……！我不要碰那种东西……！谁来……谁来救我……！」`);
        // CFLAG:331  = 2（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 31) {
    if (era0(`cflag:${target}:332`) == 0) {
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「唔……魔王大人、我这就用嘴……请、请全部给我吧${heart(1)}」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……！在那种东西之后……好吧，我、我含就是了……」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「咕……唔……我尽量、尽量不咬到……」`);
      } else {
        await era.printAndWait(`「唔……！不要……！嘴里、嘴里刚刚才被……！放开我……！」`);
      }
      // CFLAG:TARGET:332  = 1（变量语义：CFLAG 族，TARGET:332）
      era.set(`cflag:${target}:332`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:332`) <= 6 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……魔王大人、想射几次都可以哦……我会全部喝下去的${heart(1)}」`);
        // CFLAG:332  = 7（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:332`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……好大……魔王大人、我、我会好好含住的${heart(1)}」`);
        // CFLAG:332  = 6（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 6);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:332`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「嗯啾……魔王大人……我、我这样做对吗……」`);
        // CFLAG:332  = 5（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:332`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.print('');
        await era.printAndWait(`「……唔、咕……好苦……可是、可是我不想把脸移开……」`);
        // CFLAG:332  = 4（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 4);
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:332`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.print('');
        await era.printAndWait(`「……唔。含就是了。」`);
        // CFLAG:332  = 3（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 3);
      } else if (era0(`cflag:${target}:332`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「唔……！不要……！我、我已经受够了……唔……！」`);
        // CFLAG:332  = 2（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 34) {
    if (era0(`cflag:${target}:335`) == 0) {
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:136`) == 1) {
          await era.printAndWait(`「魔王大人……我自己来……第一次也、我也想自己动哦${heart(1)}」`);
        } else if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「唔……我明明还是第一次……为什么会想坐上去……魔王大人、请看着……」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「坐、坐在上面……那种事我做不来的……魔王大人、别看我……」`);
        } else {
          await era.printAndWait(`「不要……！绝对不要在上面……！我、我可是……！呜……！」`);
        }
      } else {
        if (era0(`talent:${target}:136`) == 1) {
          await era.printAndWait(`「魔王大人、今天由我来动……您只要躺着就好哦${heart(1)}」`);
        } else if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「呵呵……让我来……我想看看您被我弄到出声的样子${heart(1)}」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「唔……好吧……既然您这么想看、我、我就坐上去……」`);
        } else {
          await era.printAndWait(`「不要……！为什么连这种事都要我……！呜……不要……！」`);
        }
      }
      // CFLAG:TARGET:335  = 1（变量语义：CFLAG 族，TARGET:335）
      era.set(`cflag:${target}:335`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (era0(`cflag:${target}:335`) <= 6 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「啊哈……魔王大人、我自己动的话更舒服哦${heart(1)}」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「看着吧……这就是被野狗调教出来的身体${heart(1)}」`);
        } else {
          await era.printAndWait(`「不、不用您动……今天就交给我吧……我会让您满足的${heart(1)}」`);
        }
        // CFLAG:335  = 7（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:335`) <= 5 || era0('flag:7') == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「嗯……啊……好深……我自己、我自己把它吞进去了${heart(1)}」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「呜……魔王大人、我停不下来了……怎么办${heart(1)}」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「唔……腰、腰自己动起来了……好舒服${heart(1)}」`);
        } else {
          await era.printAndWait(`「啊……里面、顶到里面了……魔王大人……${heart(1)}」`);
        }
        // CFLAG:335  = 6（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:335`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.print('');
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「……魔王大人、我、我这样动对吗……请、请教我……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「嗯……我、我忍不住了……请、请抱着我的腰……」`);
        } else {
          await era.printAndWait(`「……啊、好羞耻……可是、可是我不想下来……」`);
        }
        // CFLAG:335  = 5（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (era0(`cflag:${target}:335`) <= 3 || era0('flag:7') == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「……唔、为什么……明明是被逼的……为什么腰会自己动……」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「……好舒服……不、不对……我、我怎么会觉得舒服……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「……啊、我、我只是在完成命令而已……嗯……」`);
        } else {
          await era.printAndWait(`「……唔、好丢脸……请、请不要看我的脸……」`);
        }
        // CFLAG:335  = 4（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:335`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.print('');
        await era.printAndWait(`「……嗯。我坐上去就是了。」`);
        // CFLAG:335  = 3（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 3);
      } else if (era0(`cflag:${target}:335`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「不要……！我不要在上面……！呜……谁来……谁来救我……！」`);
        // CFLAG:335  = 2（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 37) {
    if (era0(`cflag:${target}:338`) == 0) {
      if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「唔……用后面……好吧，我、我来就是了……」`);
      } else {
        await era.printAndWait(`「那、那种事……？！不要……！那里不是用来……！呜……！」`);
      }
      // CFLAG:TARGET:338  = 1（变量语义：CFLAG 族，TARGET:338）
      era.set(`cflag:${target}:338`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:338`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……魔王大人、请、请用我的后面……我已经准备好了${heart(1)}」`);
        // CFLAG:338  = 6（变量语义：CFLAG 族，338）
        era.set(`cflag:${target}:338`, 6);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:338`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「呜……好、好烫……魔王大人、我、我忍着……」`);
        // CFLAG:338  = 5（变量语义：CFLAG 族，338）
        era.set(`cflag:${target}:338`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:338`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.print('');
        // CFLAG:338  = 4（变量语义：CFLAG 族，338）
        era.set(`cflag:${target}:338`, 4);
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:338`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……嗯。随您怎么用。」`);
        // CFLAG:338  = 3（变量语义：CFLAG 族，338）
        era.set(`cflag:${target}:338`, 3);
      } else if (era0(`cflag:${target}:338`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「不要……！那里真的……！求您了……！」`);
        // CFLAG:338  = 2（变量语义：CFLAG 族，338）
        era.set(`cflag:${target}:338`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 43 && era0(`tequip:${target}:43`)) {
    if (era0(`cflag:${target}:344`) == 0) {
      if (era0(`talent:${target}:136`) == 1) {
        await era.printAndWait(`「看不见也没关系……魔王大人的话、做什么都可以哦${heart(1)}」`);
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「呵呵……反正看不见、我也就不用装出讨厌的样子了${heart(1)}」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「眼、眼罩……那种东西戴上之后……魔王大人、请别走开……」`);
      } else {
        await era.printAndWait(`「不要……！看不见的话……那种东西会在哪里……！呜……！」`);
      }
      // CFLAG:TARGET:344  = 1（变量语义：CFLAG 族，TARGET:344）
      era.set(`cflag:${target}:344`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (era0(`cflag:${target}:344`) <= 9 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「魔王大人、把眼罩再拉紧一点……这样我脑子里就只剩您了哦${heart(1)}」`);
        // CFLAG:TARGET:344  = 10（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 10);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (era0(`cflag:${target}:344`) <= 8 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「啊哈……反正看不见、被谁碰都没关系……不过，我只要魔王大人${heart(1)}」`);
        // CFLAG:TARGET:344  = 9（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 9);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:344`) <= 7 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……看不见也不要紧了……因为、因为身体早就记住您了哦${heart(1)}」`);
        // CFLAG:TARGET:344  = 8（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 8);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:344`) <= 6 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「呵呵……看不见的话、就更容易想象成魔王大人了${heart(1)}」`);
        // CFLAG:TARGET:344  = 7（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 7);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (era0(`cflag:${target}:344`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「魔王大人……牵着我的手……只要拉着我、我就不怕了……」`);
        // CFLAG:TARGET:344  = 6（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:344`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……看不见……好可怕……魔王大人、请出声让我知道您在……」`);
        // CFLAG:TARGET:344  = 5（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:344`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……唔……在黑暗里、身体的感觉变得好奇怪……」`);
        // CFLAG:TARGET:344  = 4（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 4);
      } else if (
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:344`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……嗯。戴上就戴上吧。」`);
        // CFLAG:TARGET:344  = 3（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 3);
      } else if (era0(`cflag:${target}:344`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「不要……！蒙住眼睛的话……！我会、我会被吓疯的……！」`);
        // CFLAG:TARGET:344  = 2（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 2);
      }
      return 0;
    }
  } else if (era_flag.selectcom == 43 && era0(`tequip:${target}:43`) == 0) {
    if (
      era0(`talent:${target}:136`) == 1 &&
      (era0(`cflag:${target}:338`) < 3 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「唔……！眼罩被拿下来了……魔王大人、您怎么能就这样停下……我、我还想要哦${heart(1)}」`);
      // CFLAG:444  = 4（变量语义：CFLAG 族，444）
      era.set(`cflag:${target}:444`, 4);
    } else if (
      era0(`talent:${target}:76`) == 1 &&
      (era0(`cflag:${target}:338`) < 3 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「……唔、能看见了……好吧，反正看见了也一样、我哪里都去不了……」`);
      // CFLAG:444  = 3（变量语义：CFLAG 族，444）
      era.set(`cflag:${target}:444`, 3);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:338`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「啊……看得见了……魔王大人……刚才、刚才看不见的时候我、我有点害怕……」`);
      // CFLAG:444  = 2（变量语义：CFLAG 族，444）
      era.set(`cflag:${target}:444`, 2);
    } else if (era0(`cflag:${target}:444`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(`「呼……呼……终于拿下来了……哈……您、您还想用那种东西把我蒙到什么时候……」`);
      // CFLAG:444  = 1（变量语义：CFLAG 族，444）
      era.set(`cflag:${target}:444`, 1);
    }
    return 0;
  }

  if (era_flag.selectcom == 56) {
    if (era0(`cflag:${target}:357`) == 0) {
      if (era0(`tequip:${target}:53`)) {
        if (era0(`talent:${target}:136`) == 1) {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「魔王大人、您想听什么……我什么都能说哦……反正水晶球那边也在看着吧？${heart(1)}」`);
        } else if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「呵呵……要在水晶球前面聊天吗？好啊、我正好想让人看看我现在的样子${heart(1)}」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「……魔王大人、要把我说话的样子录下来吗……那、那我说不好……」`);
        } else {
          await era.printAndWait(`「……事到如今还有什么好说的……还、还要录下来……您到底想干什么……」`);
        }
      }
      // CFLAG:357  = 1（变量语义：CFLAG 族，357）
      era.set(`cflag:${target}:357`, 1);
      return 0;
    } else {
      if (era0(`tequip:${target}:53`)) {
        if (
          era0(`talent:${target}:136`) == 1 &&
          (era0(`cflag:${target}:357`) <= 4 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(`「魔王大人……只要您肯和我说话、我就觉得……还能撑下去……录着也没关系哦${heart(1)}」`);
          // CFLAG:357  = 5（变量语义：CFLAG 族，357）
          era.set(`cflag:${target}:357`, 5);
        } else if (
          era0(`talent:${target}:76`) == 1 &&
          (era0(`cflag:${target}:357`) <= 3 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(`「……唔、水晶球那边在看着……可我的身体、身体却已经完全不在意了……」`);
          // CFLAG:357  = 4（变量语义：CFLAG 族，357）
          era.set(`cflag:${target}:357`, 4);
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          (era0(`cflag:${target}:357`) <= 2 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(`「……嗯。您说什么就是什么。反正都被录下来了。」`);
          // CFLAG:357  = 3（变量语义：CFLAG 族，357）
          era.set(`cflag:${target}:357`, 3);
        } else if (era0(`cflag:${target}:357`) <= 1 || era0('flag:7') == 2) {
          await era.printAndWait(`「求求您……别录了……放了我……我什么都不会说的……求您了……」`);
          // CFLAG:357  = 2（变量语义：CFLAG 族，357）
          era.set(`cflag:${target}:357`, 2);
        }
      }
      return 0;
    }
  }

  return 0;
}

/**
 * kojo_message_palamcng_7：参数变动触发口上。
 *
 * 六道头部检查：ASSI&&ASSIPLAY / TEQUIP:45 / TFLAG:899 /
 * TALENT:9==1 / TEQUIP:89 / TEQUIP:90 / TEQUIP:55，与 KOJO_MESSAGE_COM_7
 * 头部同源但顺序与项数不同（源实测）。此后按 CFLAG:221-229 各初次达标
 * 逐段触发（润滑/欲情/耻情/恐怖/C绝顶/V绝顶/A绝顶/B绝顶/处女丧失），
 * P/A 为源局部变量（PALAM+UP 当量、UP:11+UP:12 当量），不是 ELSEIF 互斥
 * 链，逐段独立重新赋值。
 *
 * @returns {Promise<number>} 0
 */
async function kojo_message_palamcng_7() {
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const player_name = chara_callname(era_flag.player); // %SAVESTR:PLAYER%
  const master = MASTER; // ABL:MASTER:12 等省略前缀写法的展开

  if (era_flag.assi > 0 && era_flag.assiplay) {
    return 0;
  }

  if (era0(`tequip:${target}:45`)) {
    return 0;
  }

  if (game.train.失神) {
    return 0;
  }

  if (era0(`talent:${target}:9`) == 1) {
    return 0;
  }

  if (era0(`tequip:${target}:89`)) {
    return 0;
  }

  if (era0(`tequip:${target}:90`)) {
    return 0;
  }

  if (era0(`tequip:${target}:55`)) {
    return 0;
  }

  let P = (era0(`palam:${target}:3`) || 0) + (era0(`delta:${target}:3`) || 0); // P = PALAM:3 + UP:3
  if (P > PALAMLV[2] && era0(`cflag:${target}:221`) == 0) {
    if (is_fallen(target)) {
      if (era_flag.selectcom == 50) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「啊啊……润滑液粘糊糊的啊……」`);
        await era.printAndWait(`——润滑度初次超过LV2了。`);
      } else {
        await era.printAndWait(`「啊啊……我因为魔王大人都变得这么湿了♪」`);
        await era.printAndWait(`——润滑度初次超过LV2了。`);
      }
    } else {
      if (era_flag.selectcom == 50) {
        await era.printAndWait(
          `「呀哦？！唔、因为润滑液而发出这种程度的声音什么的……真不爽……」`,
        );
        await era.printAndWait(`——润滑度初次超过LV2了。`);
      } else {
        await era.printAndWait(`「啊……啊啊……不、不要再摸了……不要了……啊啊嗯！」`);
        await era.printAndWait(`——润滑度初次超过LV2了。`);
      }
    }
    // CFLAG:TARGET:221  = 1（变量语义：CFLAG 族，TARGET:221）
    era.set(`cflag:${target}:221`, 1);
  }

  P = (era0(`palam:${target}:5`) || 0) + (era0(`delta:${target}:5`) || 0); // P = PALAM:5 + UP:5
  if (P > PALAMLV[2] && era0(`cflag:${target}:222`) == 0) {
    if (is_fallen(target)) {
      if (era_flag.selectcom == 51) {
        await era.printAndWait(
          `${target_name}大概是因为媚药生效了，脸颊变得越来越红。`,
        );
        await era.printAndWait(
          `「即使不用这种东西我也是魔王大人的东西啊……连我的感觉都……啊啊……${heart(1)}」`,
        );
        await era.printAndWait(`——欲情初次超过LV2了。`);
      } else {
        await era.printAndWait(`「我、我……想要……魔、魔王大人……啊啊啊……」`);
        await era.printAndWait(`——欲情初次超过LV2了。`);
      }
    } else {
      if (era_flag.selectcom == 51) {
        await era.printAndWait(
          `${target_name}大概是因为媚药生效了，脸颊变得越来越红。`,
        );
        await era.printAndWait(
          `「卑、卑鄙的家伙……不用药就不能支配女人什么的……这算什么魔王大人啊……！」`,
        );
        await era.printAndWait(`——欲情初次超过LV2了。`);
      } else {
        await era.printAndWait(`「啊啊……不、不要碰我……再继续的话我……嗯！」`);
        await era.printAndWait(`——欲情初次超过LV2了。`);
      }
    }
    // CFLAG:222  = 1（变量语义：CFLAG 族，222）
    era.set(`cflag:${target}:222`, 1);
  }

  P = (era0(`palam:${target}:8`) || 0) + (era0(`delta:${target}:8`) || 0); // P = PALAM:8 + UP:8
  if (P > PALAMLV[2] && era0(`cflag:${target}:223`) == 0) {
    if (is_fallen(target)) {
      await era.printAndWait(
        `「啊啊我明明是这样的爱着魔王大人……让我这么害羞什么的……」`,
      );
      await era.printAndWait(`——耻情初次超过LV2了。`);
    } else {
      await era.printAndWait(`「不要啊……更害羞的事的话……啊啊啊！」`);
      await era.printAndWait(`——耻情初次超过LV2了。`);
    }
    // CFLAG:223  = 1（变量语义：CFLAG 族，223）
    era.set(`cflag:${target}:223`, 1);
  }

  P = (era0(`palam:${target}:10`) || 0) + (era0(`delta:${target}:10`) || 0); // P = PALAM:10 + UP:10
  if (P > PALAMLV[2] && era0(`cflag:${target}:224`) == 0) {
    if (is_fallen(target)) {
      await era.printAndWait(`「才、才没有觉得害怕呢……来、来吧，继续调教吧……」`);
      await era.printAndWait(`虽然这么说着，${target_name}还是微微的颤抖着……`);
      await era.printAndWait(`——恐怖初次超过LV2了。`);
    } else {
      await era.printAndWait(`「这种事、没、没什么的……！」`);
      await era.printAndWait(`虽然这么说着，${target_name}还是微微的颤抖着……`);
      await era.printAndWait(`——恐怖初次超过LV2了。`);
    }
    // CFLAG:224  = 1（变量语义：CFLAG 族，224）
    era.set(`cflag:${target}:224`, 1);
  }

  if (era0(`nowex:${target}:0`) > 0 && era0(`cflag:${target}:225`) == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(`「啊啊……我、我……已经……不行……啊咕呜呜咦！」`);
      await era.printAndWait(
        `${target_name}好像因为对阴蒂断断续续的刺激而快要高潮了，扭着腰娇喘着。`,
      );
      await era.printAndWait(
        `「啊啊……${heart(1)} 我、我……被魔王大人……去了……去了去了去了了了了了${heart(1)}」`,
      );
      await era.printAndWait(`${target_name}的脸泛着红晕发出着绝顶的声音。`);
      await era.printAndWait(`「啊……哈啊哈啊……我……去了呢……」`);
      await era.printAndWait(`${target_name}还颤着腰，沉浸在绝顶后的阵阵发软里。`);
      await era.printAndWait(
        `「啊啊啊……我……第一次在魔王大人面前阴蒂高潮了啊……${heart(1)}」`,
      );
    } else {
      await era.printAndWait(
        `「不要！不要再继续了！不要……啊啊啊……咕、咦——！」`,
      );
      await era.printAndWait(
        `${target_name}好像因为对阴蒂断断续续的刺激而快要高潮了。`,
      );
      await era.printAndWait(
        `双脚下流张开嘴里发出不像样声音的那个身姿就像是贫民窟的妓女一样。`,
      );
      await era.printAndWait(
        `「咦啊咦……不、不要再继续了饶了我吧……啊啊啊！咦……呀……呀……咕！」`,
      );
      await era.printAndWait(
        `虽然${target_name}咬着嘴唇忍耐高潮，${player_name}发出了最后一击。`,
      );
      await era.printAndWait(
        `「嗯啊啊！啊啊啊啊咦……呼哇啊啊啊去了去了去了去了——！」`,
      );
      await era.printAndWait(
        `${target_name}发出震耳欲聋的绝顶的叫声，${player_name}微笑着为了让她冷静下来而温柔着抚摸着她。`,
      );

      if (era0(`abl:${master}:12`) > 5) {
        await era.printAndWait(`「我、我……这么简单就去了什么的……啊咦……咦」`);
        await era.printAndWait(
          `${target_name}被绝顶后的酥麻抽干了力气，直不起腰，全身瘫软着……`,
        );
      } else {
        await era.printAndWait(`「被你这么烂的技术弄高潮什么的……屈辱啊……」`);
        await era.printAndWait(
          `虽然${target_name}骂着人、但是在刚攀上绝顶、直不起腰又满脸通红的姿态下这么说，反倒让人觉得很滑稽……`,
        );
      }
    }
    // CFLAG:225  = 1（变量语义：CFLAG 族，225）
    era.set(`cflag:${target}:225`, 1);
  }

  if (era0(`nowex:${target}:1`) > 0 && era0(`cflag:${target}:226`) == 0) {
    if (era0(`talent:${target}:76`) == 1) {
      await era.printAndWait(
        `「啊……啊啊……小穴……继续把我的小穴弄得乱七八糟的${heart(1)} 唔呀${heart(1)} 吧${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}大概是快高潮了，大大分开双腿、让${player_name}插进更深的地方。`,
      );
      await era.printAndWait(
        `「啊啊！就是那里！继续插我的小穴……咦——！那里好舒服${heart(1)}」`,
      );
      await era.printAndWait(
        `嘴里流着口水、悲惨地只追求快感的${target_name}，身姿已经完全像一匹野兽一样了。`,
      );
      await era.printAndWait(
        `「哈啊哈啊${heart(1)} 啊啊小穴去了去了……啊啊啊去了去了了了了了了了${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}翻着白眼绝顶了。这应该是在${player_name}面前的第一次私处绝顶……`,
      );
    } else if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        `「啊啊！魔王大人……我、我的……哪里……小、小、小穴快要去了……所以……继续${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}追求着绝顶的秘裂啾啾，不停收缩着。柔软的哪里贪婪的包裹着，产生着快乐。`,
      );
      await era.printAndWait(
        `「是、是的……我……因为魔王大人而去了${heart(1)} ……被魔王大人把小穴弄去了${heart(1)} 啊啊啊！去了去了去了去了了了了了${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}狠狠的后仰着，发出绝顶的叫声。大概是因为被看到在${player_name}面前的第一次完全高潮非常害羞的原因，脸颊都变红了。`,
      );
      await era.printAndWait(
        `「哈啊哈啊……我、我……被魔王大人弄高潮了……好幸福啊……${heart(3)}」`,
      );
    } else {
      await era.printAndWait(`「不、不要啊……我被这种事情弄的舒服……嗯咕呜呜！」`);
      await era.printAndWait(
        `${target_name}的秘裂收缩着，柔软的内部贪婪的包裹着，好像是绝顶的前兆。`,
      );
      await era.printAndWait(
        `注意到那个的${target_name}狠狠地咬着嘴唇拼死忍耐着，但在被开发了的身体面前这并没有用。`,
      );

      if (era0(`abl:${master}:12`) > 5) {
        await era.printAndWait(
          `「咕哈……啊啊……快、快停下啊……我、我要……去、去了什么的……咦啊咦……咦、啊啊啊——！」`,
        );
        await era.printAndWait(
          `接下来的刺激让${target_name}后仰着，腰微微颤抖了起来。`,
        );
        await era.printAndWait(
          `「对不起狂王大人啊啊啊！去了……去了去了去了了了了了！」`,
        );
        await era.printAndWait(
          `${target_name}在${player_name}面前第一次私处绝顶了。`,
        );
        await era.printAndWait(
          `「被憎恨的对手弄高潮的感想如何」耳边被这么说道的${target_name}不甘心的低下了头……`,
        );
      } else {
        await era.printAndWait(
          `「啊！啊啊！好痛……就算这么痛也……嗯咕……啊哪里是……啊咦啊呀、不行……不要让我去啊！」`,
        );
        await era.printAndWait(
          `${target_name}因为接下来的刺激而发出悲鸣，腰微微颤抖、决定的身体后仰着。`,
        );
        await era.printAndWait(
          `「啊……咦……不要啊！被魔王大人以外的人弄去了！啊啊啊……去了！去了！去——！」`,
        );
        await era.printAndWait(
          `${target_name}在${player_name}面前第一次私处绝顶了。`,
        );
        await era.printAndWait(
          `「用这么烂……这么疼的技巧……让我去了什么的……哈啊……哈啊……哈啊……」`,
        );
        await era.printAndWait(`${target_name}的下半身被爱液弄湿了……`);
      }
    }
    // CFLAG:TARGET:226  = 1（变量语义：CFLAG 族，TARGET:226）
    era.set(`cflag:${target}:226`, 1);
  } else if (
    era0(`nowex:${target}:1`) > 0 &&
    era0(`cflag:${target}:226`) == 1
  ) {
    if (era0(`talent:${target}:75`) == 1 && era0('tflag:60') == 1) {
      await era.printAndWait(
        `「啊啊嗯啊啊哈${heart(1)} 被肉棒填的好满${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}接近绝顶的秘裂不停地包裹着${player_name}的阴茎。`,
      );
      await era.printAndWait(
        `「啊啊！要用肉棒去了啊${heart(1)} 用最喜欢的肉棒去了啊${heart(1)}」`,
      );
      await era.printAndWait(
        `「嗯！啊嘎啊啊啊啊！啊啊${heart(1)} 去了去了去了去了去了了了了了了了${heart(1)}」`,
      );
      await era.printAndWait(`${target_name}像野兽一样叫喊着绝顶了……`);
    } else if (era0(`talent:${target}:76`) == 1 && era0('tflag:60') == 1) {
      await era.printAndWait(
        `「啊啊嗯啊啊哈${heart(1)} 果然魔王大人的肉棒最棒了啊${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}接近绝顶的秘裂不停地包裹着${player_name}的阴茎。`,
      );
      await era.printAndWait(
        `「嗯啊嗯……好深啊${heart(1)}……连我的最深处都被肉棒征服了啊……啊嗯嗯啊啊哈……」`,
      );
      await era.printAndWait(
        `「嗯！啊啊继续插哪里${heart(1)} 啊！啊啊${heart(1)} 去了去了去了去了去了了了了了了了${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}像野兽一样叫喊着绝顶的身姿，被称呼为亲卫队队长的时候的高贵已经一点碎片都不剩了……`,
      );
    } else if (era0(`talent:${target}:85`) == 1 && era0('tflag:60') == 1) {
      await era.printAndWait(
        `「嗯……啊……啊啊……哈……嗯……呼、啊啊……嗯……啊啊嗯……魔王大人……魔王大人……${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}撒着娇的秘裂不停地包裹着，取悦着${player_name}的阴茎。`,
      );
      await era.printAndWait(
        `「是、是的……魔王大人……我、我要……被魔王大人弄……去、去了……嗯啊嗯！」`,
      );
      await era.printAndWait(
        `${target_name}带着呆滞的表情一边这么说着，一边包裹着在小穴中蠢动的${player_name}的阴茎。`,
      );
      await era.printAndWait(
        `「啊啊……我、我要……去了……被魔王大人抱着去了${heart(1)} 啊啊啊……哈……啊啊啊啊啊啊啊啊啊～${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}绝顶着，对${player_name}露出了幸福的表情……`,
      );
    } else if (era0('tflag:60') == 1) {
      await era.printAndWait(
        `「哈啊哈啊……即、即使被你抱……我也不会去的！……嗯咕……啊哦！」`,
      );
      await era.printAndWait(
        `嘴上说着强势话语的${target_name}，秘裂深深地被${player_name}的阴茎插入着。`,
      );
      await era.printAndWait(`「啊……啊啊……哈、嗯……啊咕——！」`);
      await era.printAndWait(
        `「咦！啊！不要插哪里啊！啊……嗯……咦……去了去了去了了了！」`,
      );

      if (era0(`abl:${master}:12`) > 5) {
        await era.printAndWait(
          `${target_name}的弱点被顶到，马上就绝顶了，精疲力竭的躺在了${player_name}怀里。`,
        );
        await era.printAndWait(`「哈啊哈啊……我、我被弄得这么……乱七八糟的……」`);
      } else {
        await era.printAndWait(
          `大概是调教的成果，${target_name}的秘裂不停的收缩着迎来了绝顶。`,
        );
        await era.printAndWait(
          `「快、快松手……被你这种只有激烈的sex弄去了什么的……」`,
        );
      }
    }
  }

  if (era0(`nowex:${target}:2`) > 0 && era0(`cflag:${target}:227`) == 0) {
    if (era0(`talent:${target}:76`) == 1) {
      await era.printAndWait(
        `${maybe_opener('breath', target, 0.15)}「啊啊啊啊！我的肛门……啊咦咦咦……啊啊……变得好痒……嗯啊啊嗯${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}大概是快要肛门决定了，肛门收缩着，丰满的屁股颤抖着。`,
      );
      await era.printAndWait(
        `于是${player_name}向${target_name}的肛门发出了最后一击。`,
      );
      await era.printAndWait(
        `「啊啊啊啊……咦${heart(1)} 去了去了去了去了了了了${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}的第一次肛门绝顶展示在了${player_name}面前……`,
      );
    } else if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        `「是的……我的……肛门……肛门好像要去了……啊啊啊${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}丰满的屁股颤抖着，宣扬着自己快要肛门绝顶的事。`,
      );
      await era.printAndWait(
        `那可爱的身姿让${player_name}不由得从无情的角度贯穿了${target_name}的肛门。`,
      );
      await era.printAndWait(
        `「啊啊……哈……啊啊……去了要去了……我要用肛门去了……啊……啊啊啊～～～${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}因为第一次的肛门绝顶被所爱的${player_name}看到而幸福的笑了……`,
      );
    } else {
      await era.printAndWait(
        `「啊啊！快、快停下啊！即使做这种事……啊啊！也只会感觉很难受啊……啊啊啊！」`,
      );
      await era.printAndWait(
        `${target_name}虽然拼命否定者，但肛门接近绝顶而激烈的收缩，丰满的屁股颤抖。`,
      );
      await era.printAndWait(
        `于是${player_name}从无情的角度继续插着${target_name}的肛门。`,
      );

      if (era0(`abl:${master}:12`) > 5) {
        await era.printAndWait(
          `「啊！啊啊！……咦……不……不要……啊啊要去要去了……咦不要再……继续了啊！」`,
        );
        await era.printAndWait(
          `随着${player_name}玩弄肛门，${target_name}不停地娇喘着，然后……`,
        );
        await era.printAndWait(
          `「啊啊……！已、已经、不行不行不行……咦……！去了去了……啊啊啊肛门去了了了了了！」`,
        );
        await era.printAndWait(
          `在${player_name}眼前激烈的绝顶。感到十分屈辱的${target_name}只能流着眼泪。`,
        );
        await era.printAndWait(`「啊啊……明明都没让狂王大人碰过我的屁股……」`);
      } else {
        await era.printAndWait(
          `「啊咕？！那、哪里……很紧……的……不……不要……啊啊啊啊！」`,
        );
        await era.printAndWait(
          `随着${player_name}玩弄肛门，${target_name}不停地娇喘着，然后……`,
        );
        await era.printAndWait(
          `「啊啊！被弄着这么乱七八糟的……啊啊……咦、已经……咦……去了……去了去了了了了了了！」`,
        );
        await era.printAndWait(
          `在${player_name}眼前激烈的绝顶。感到十分屈辱的${target_name}只能流着眼泪。`,
        );
        await era.printAndWait(`「啊啊……对不起狂王大人……」`);
      }
    }
    // CFLAG:227  = 1（变量语义：CFLAG 族，227）
    era.set(`cflag:${target}:227`, 1);
  } else if (
    era0(`nowex:${target}:2`) > 0 &&
    era0(`cflag:${target}:227`) == 1
  ) {
    if (era0(`talent:${target}:76`) == 1) {
      await era.printAndWait(
        `「啊啊啊～${heart(1)} 肛门小穴好棒啊${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}已经彻底变成肛门的快乐俘虏了。无休止的快乐的最后，迎来了肛门绝顶。`,
      );
      await era.printAndWait(
        `「嗯啊……啊咕呜呜呜……去了${heart(1)} 肛门小穴去了了了了了……${heart(1)}」`,
      );
      await era.printAndWait(
        `不停地摇动着丰满的屁股的${target_name}品味着肛门绝顶……`,
      );
    } else if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        `「啊啊！是、是的……我的……屁股已经到极限了……啊啊……是的……要……要去了……啊啊啊${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}无法反抗肛门的快乐。害羞的将快要绝顶的事报告给${player_name}。`,
      );
      await era.printAndWait(
        `「啊！去了${heart(1)} 用肛门用肛门去了${heart(1)} 被最爱的魔王大人弄去了${heart(1)}」`,
      );
      await era.printAndWait(
        `不停地摇动着丰满的屁股的${target_name}肛门绝顶了……`,
      );
    } else {
      await era.printAndWait(
        `「咦！再继续玩弄肛门的话！不、不要啊……饶、饶不了你……呀啊啊啊！」`,
      );
      await era.printAndWait(
        `${target_name}虽然因为马上就要肛门绝顶而不想再继续被玩弄但是${player_name}的手没有停下。`,
      );

      if (era0(`abl:${master}:12`) > 5) {
        await era.printAndWait(
          `「啊啊！求你了肛门高潮什么的不要不要啊！……咦……啊啊啊啊！去了去了去了了了了！」`,
        );
        await era.printAndWait(
          `${target_name}在${player_name}手中被强行的肛门绝顶了……`,
        );
      } else {
        await era.printAndWait(
          `「这么！激烈的话！啊啊……我就要……啊咦！去了去了去了去了了了了！」`,
        );
        await era.printAndWait(
          `${target_name}在${player_name}手中被强行的肛门绝顶了……`,
        );
      }
    }
  }

  if (era0(`nowex:${target}:3`) > 0 && era0(`cflag:${target}:228`) == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        `「啊啊……被这么温柔的对待的话……我……嗯！啊嗯${heart(1)} 会用胸部去的……啊啊${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}沉浸在胸部被爱抚的感觉里。丰满的乳房上通红的乳头膨胀着勃起着。`,
      );
      await era.printAndWait(
        `「啊啊……是的啊……我的胸部是魔王大人的东西啊……请随意使用……咦——！」`,
      );
      await era.printAndWait(
        `${target_name}的乳头被啾的按下去，发出着不知道是悲鸣还是娇喘的声音。`,
      );
      await era.printAndWait(
        `「是的……就这样把我……把我弄得更加乱七八糟的吧……啊！咦咦……去了去了去了了了了了${heart(1)}」`,
      );
      await era.printAndWait(
        `不停的乳房爱抚的最后、${target_name}在${player_name}面前第一次用乳房绝顶了……`,
      );
    } else {
      await era.printAndWait(
        `「啊啊……嗯……哈啊哈啊……及时做这种事……嗯……我也不会舒服的……啊哈！」`,
      );
      await era.printAndWait(
        `和${target_name}的话完全相反，乳头完全勃起着用软糖一样的弹力回应着爱抚、然后${target_name}后仰着第一次用乳头绝顶了。`,
      );
      await era.printAndWait(
        `「啊啊啊……再、再继续玩弄我的话……啊啊啊啊唔唔！啊啊——！」`,
      );
      await era.printAndWait(
        `「……哈啊哈啊……不、不要再玩弄哪里了……嗯……哈唔……还很敏感啊……啊啊啊啊……」`,
      );
    }
    // CFLAG:TARGET:228  = 1（变量语义：CFLAG 族，TARGET:228）
    era.set(`cflag:${target}:228`, 1);
  }

  const A =
    (era0(`delta:${target}:11`) || 0) + (era0(`delta:${target}:12`) || 0); // A = UP:11 + UP:12
  if (era0('tflag:3') == 1 && era0(`cflag:${target}:229`) == 0) {
    if (era0('tflag:20') == 1) {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (A < 500 || era0('tflag:150') == 1)
      ) {
        await era.printAndWait(`「」`);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (A < 500 || era0('tflag:150') == 1)
      ) {
        await era.printAndWait(`「」`);
      } else {
        await era.printAndWait(`「」`);
      }
    } else {
      if (era0(`talent:${target}:76`) == 1) {
        await era.print(`【处女丧失】`);
        await era.printAndWait(`「哈啊哈啊……怎么样？我的处女play？」`);
        await era.printAndWait(`${target_name}恶作剧一样的笑着。`);
        await era.printAndWait(
          `「下次「被强行夺走处女的悲鸣的小女孩play」也可以考虑呢♪」`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.print(`【处女丧失】`);
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「明明不用特意做这种事……我也是魔王大人的东西……」`,
        );
        await era.printAndWait(
          `${target_name}的股间流出虚伪的破瓜之血、然后${target_name}有点寂寞的笑了……`,
        );
      } else {
        await era.print(`【处女丧失】`);
        await era.printAndWait(
          `「呵呵呵……不管多少次夺走我的处女，第一次也已经奉献给狂王大人了……」`,
        );
        await era.printAndWait(
          `${target_name}一边流着眼泪一边嘀嘀咕咕的说着什么……`,
        );
      }
    }
    // CFLAG:TARGET:229  = 1（变量语义：CFLAG 族，TARGET:229）
    era.set(`cflag:${target}:229`, 1);
  }
}

/**
 * kojo_message_markcng_7：刻印变动触发口上。
 *
 * 六道头部检查：TEQUIP:45 / TFLAG:899 / TEQUIP:89 / TEQUIP:90 /
 * TALENT:9==1 / TEQUIP:55（ASSI&&ASSIPLAY 检查注释掉，未生效）。
 * 此后 CFLAG:297-300 各刻印 Lv3 初次达标时各触发一次（苦痛/快乐/屈服/
 * 反抗），均为独立 IF、非互斥链。
 *
 * @returns {Promise<number>} 0
 */
async function kojo_message_markcng_7() {
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const player_name = chara_callname(era_flag.player); // %SAVESTR:PLAYER%

  if (era0(`tequip:${target}:45`)) {
    return 0;
  }

  if (game.train.失神) {
    return 0;
  }

  if (era0(`tequip:${target}:89`)) {
    return 0;
  }

  if (era0(`tequip:${target}:90`)) {
    return 0;
  }

  if (era0(`talent:${target}:9`) == 1) {
    return 0;
  }

  if (era0(`tequip:${target}:55`)) {
    return 0;
  }

  if (era0('tflag:22') == 3 && era0(`cflag:${target}:297`) == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        `「啊咕……唔……没、没关系的……这疼痛可是魔王大人给予的……」`,
      );
      await era.printAndWait(
        `${target_name}好像把被毫不客气给予的强烈疼痛也当做重要的羁绊了……`,
      );
    } else {
      await era.printAndWait(`「呜咕……我、我为什么会遇到这种……咕……呜呜……」`);
      await era.printAndWait(`${target_name}因为过分的苦痛而留下了眼泪……`);
    }
    // CFLAG:297  = 1（变量语义：CFLAG 族，297）
    era.set(`cflag:${target}:297`, 1);
  }

  if (era0('tflag:23') == 3 && era0(`cflag:${target}:298`) == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        `「啊啊啊……感受到魔王大人的爱了啊……请给我……更多……更多吧${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}从身体到脑髓都被刻入了强烈的快感……`,
      );
    } else {
      await era.printAndWait(
        `「啊咦……这、这么舒服……还、还是第一次啊……呼哇啊啊啊啊……」`,
      );
      await era.printAndWait(
        `${target_name}因为被刻下了强烈的快感而漏出了下流的表情……`,
      );
    }
    // CFLAG:298  = 1（变量语义：CFLAG 族，298）
    era.set(`cflag:${target}:298`, 1);
  }

  if (era0('tflag:24') == 3 && era0(`cflag:${target}:299`) == 0) {
    await era.printAndWait(
      `「哈啊哈啊……我已经被逼到变成这个样子了……已经无法反抗了……」`,
    );
    await era.printAndWait(
      `${target_name}看${player_name}的眼神好像见到新主人的母狗一样……`,
    );
    // CFLAG:299  = 1（变量语义：CFLAG 族，299）
    era.set(`cflag:${target}:299`, 1);
  }

  if (era0('tflag:21') == 3 && era0(`cflag:${target}:300`) == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        `「我明明尽心到这种地步……却这样对待我……饶不了你……」`,
      );
      await era.printAndWait(
        `好像有点太嚣张了。${player_name}做的事好像超过了${target_name}的愤怒的极限、今后的调教会变得棘手吧……`,
      );
    } else {
      await era.printAndWait(
        `「不要再碰我了！肮脏的东西！果然你是……比畜生还低等的存在！」`,
      );
      await era.printAndWait(
        `${player_name}的调教好像超越了${target_name}的愤怒的极限、今后的调教会变得棘手吧……`,
      );
    }
    // CFLAG:300  = 1（变量语义：CFLAG 族，300）
    era.set(`cflag:${target}:300`, 1);
  }
}

/**
 * self_kojo_k7：事件口上（EVENT_AFTERTRAIN 等处调用）。
 *
 * 无头部检查，直接按 TFLAG:13（自慰事件类别，TFLAG:13==1 崩坏对照支内嵌
 * Q 分支：0 默认/1 助手/2 野狗）、TFLAG:60（朝口交，随衣装 メイド服/
 * 妓女のドレス/バニースーツ 分岔）等触发条件分段处理，段间彼此独立
 * （非统一 ELSEIF 链）。CFLAG:262-296 覆盖百合PLAY/朝口交/调教后性交/
 * 夜袭/妊娠发觉/生产。
 *
 * @param {(n: number) => number} [rand] RAND:N 的随机源
 * @param {number} [q] 自慰妄想对象（0 主人 / 1 助手 / 2 野狗）
 * @returns {Promise<number>} 0
 */
async function self_kojo_k7(rand, q) {
  const Q = q;
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n)); // 本函数 A 类变体池的随机源
  const s = peek_aftertrain_s(); // TFLAG:13==4 支的 SIF s >= 3 需要（跨模块全局 S）
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const player_name = chara_callname(era_flag.player); // %SAVESTR:PLAYER%
  const assi_name = chara_callname(era_flag.assi); // %SAVESTR:ASSI%
  const master_name = chara_name(MASTER); // %CALLNAME:MASTER%
  const cstr2 = era.get(`cstr:${target}:2`) || ''; // %CSTR:2%（孩子生父的自定义称呼，K3 先例）

  if (game.train.初吻与自我口上 == 1) {
    if (era0(`talent:${target}:9`) == 1) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「啊哈啊……啊哈啊哈……啊哇哇啊……」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「啊哈……啊哇……啊……魔王大人……啊哈啊……啊……」`);
      } else {
        await era.printAndWait(`「哇……啊哇……哈啊……啊啊……哈……啊哈啊啊……」`);
      }
      await era.printAndWait(`${target_name}像坏掉的玩具一样疯狂的自慰着……`);
    } else if (Q == 1) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「嗯……啊啊……哈啊哈啊……都是女性也……很不错啊……♪」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「啊……${assi_name}……再……再摸一次……哈啊……嗯……♪」`);
      } else {
        await era.printAndWait(`「女人之间……原来是这样的啊……啊嗯……哈啊……记住了呢……♪」`);
      }
      await era.printAndWait(
        `${target_name}像是在寻找${assi_name}的残渣一样把手指伸向了秘处……`,
      );
    } else if (Q == 2) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「啊啊……野狗的……想要野狗的肉棒！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「啊……啊……野狗的……那个……进到最里面来了……啊啊……！」`);
      } else {
        await era.printAndWait(`「哈啊……哈啊……被野狗弄的感觉……已经忘不掉了啊……啊……！」`);
      }
      await era.printAndWait(
        `${target_name}一边想象着被野狗侵犯一边疯狂的自慰着……`,
      );
    } else {
      if (
        era0(`talent:${target}:76`) &&
        (era0(`cflag:${target}:261`) < 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「啊啊……魔王大人不在的话闲的不得了……嗯……嗯……啊嗯」`,
        );
        await era.printAndWait(
          `${target_name}大概是因为被调教了的身体很寂寞，自然地把手放到股间开始了自慰。`,
        );
        await era.printAndWait(
          `「嗯哈啊哈啊……嗯……啊嗯……魔王大人那样激烈的……喜欢……啊啊啊嗯${heart(1)}」`,
        );
        await era.printAndWait(
          `自慰越来越投入、溢出的爱液弄脏了床单。最后身体不由得想后仰着绝顶了。`,
        );
        await era.printAndWait(
          `「哈啊……哈啊……再不……再不快点来的话……我就要袭击过去了呦……${heart(1)}」`,
        );
        // CFLAG:261  = 4（变量语义：CFLAG 族，261）
        era.set(`cflag:${target}:261`, 4);
      } else if (
        era0(`talent:${target}:85`) &&
        (era0(`cflag:${target}:261`) < 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「嗯……啊嗯……嗯……没有魔王大人的命令的话……明明不能做……不行……果然停不下来！」`,
        );
        await era.printAndWait(
          `${target_name}的被彻底调教了的身体一旦着了火就无法简单的熄灭。`,
        );
        await era.printAndWait(
          `一边咬着床单、一边回想着刚才调教的内容的${target_name}反复地自慰着。`,
        );
        await era.printAndWait(
          `「啊啊……魔王大人${heart(1)} 我……明明想成为更加属于魔王大人的东西${heart(1)}」`,
        );
        // CFLAG:261  = 3（变量语义：CFLAG 族，261）
        era.set(`cflag:${target}:261`, 3);
      } else if (
        era0(`abl:${target}:31`) >= 3 &&
        (era0(`cflag:${target}:261`) < 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「嗯呼……嗯呼……啊……啊啊……手、手指……全部进来了吗……？」`,
        );
        await era.printAndWait(
          `${target_name}把两手的手指一根根，插进自己的秘裂。`,
        );
        await era.printAndWait(
          `「啊啊！虽然手指什么的果然不够……但是停不下来啊！」`,
        );
        await era.printAndWait(
          `${target_name}在床上酷本的自慰持续了好几个小时……`,
        );
        // CFLAG:261  = 2（变量语义：CFLAG 族，261）
        era.set(`cflag:${target}:261`, 2);
      } else if (era0(`cflag:${target}:261`) < 1 || era0('flag:7') == 2) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「嗯……咕……哈啊哈啊……嗯……啊嗯……啊啊……比起用手指……更……」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「嗯……啊嗯……哈啊……不够啊……这种程度……根本不够啊……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「咕……嗯……明明就在隔壁的房间……啊啊……魔王大人……」`);
        } else {
          await era.printAndWait(`「哈啊……嗯……已经……一个人也停不下来了啊……啊……」`);
        }
        if (rand_n(3) == 0) {
          await era.printAndWait(`「不得不抚慰自己什么的真悲惨啊……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「一个人做这种事……真是……没出息呢……」`);
        } else {
          await era.printAndWait(`「啊哈……这就是被丢下的女人的样子啊……」`);
        }
        // CFLAG:261  = 1（变量语义：CFLAG 族，261）
        era.set(`cflag:${target}:261`, 1);
      }
    }
  }

  if (game.train.初吻与自我口上 == 2) {
    if (era0(`talent:${target}:9`) == 1) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「啊呼……嗯……呜呜……啊……啊啊啊……」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「啊……嗯……唔唔……啊嗯……啊……哈……啊啊……」`);
      } else {
        await era.printAndWait(`「呜呜……唔……啊呼……啊……啊啊嗯……啊……」`);
      }
      await era.printAndWait(
        `${assi_name}和已经坏掉的${target_name}享受着颓废的百合play……`,
      );
      // CFLAG:262  = 6（变量语义：CFLAG 族，262）
      era.set(`cflag:${target}:262`, 6);
    } else if (
      era0(`talent:${target}:76`) &&
      (era0(`cflag:${target}:262`) < 5 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        `「呵呵呵、你特意留下就是说……要做对吧${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}舔了舔嘴唇，抱着${assi_name}不停地反复接吻着。`,
      );
      await era.printAndWait(
        `「来……咱们一起享受吧？啊啊……嗯……就是这样……继续摸我的胸部……啊嗯……${heart(1)}」`,
      );
      await era.printAndWait(
        `${assi_name}把${target_name}压倒、慢慢的玩弄着那丰满的身体。`,
      );
      await era.printAndWait(
        `「啊啊嗯……啊啊……啊啊嗯……啊啊……继续……继续让我变得舒服吧${heart(1)}」`,
      );
      // CFLAG:262  = 5（变量语义：CFLAG 族，262）
      era.set(`cflag:${target}:262`, 5);
    } else if (
      era0(`talent:${target}:85`) &&
      (era0(`cflag:${target}:262`) < 4 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        `「这、这种事魔王大人不可能……诶、魔王大人许可了……怎么这样……啊啊啊！」`,
      );
      await era.printAndWait(
        `${target_name}就那样被${assi_name}玩弄着，张开身体挖掘要害。`,
      );
      await era.printAndWait(
        `「嗯啊……啊啊——！哈啊哈啊……不行啊……可以随便使用我的明明只有魔王大人……嗯哈咦哈咦${heart(1)}」`,
      );
      await era.printAndWait(
        `${assi_name}舔了舔嘴唇，开始享受起了${target_name}的丰满的身体……`,
      );
      // CFLAG:262  = 4（变量语义：CFLAG 族，262）
      era.set(`cflag:${target}:262`, 4);
    } else if (
      era0(`abl:${target}:33`) >= 3 &&
      (era0(`cflag:${target}:262`) < 3 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「嗯……好棒啊……来吧……♪」`);
      await era.printAndWait(
        `${target_name}在床上张开身体诱惑着${assi_name}。好像是找到了女子之间的快感而很高兴的样子。`,
      );
      await era.printAndWait(
        `「哈啊哈啊……啊嗯……恩……好棒啊……摸哪里都没关系哦……呀嗯……嗯……没错我那不干净的地方也……啊啊嗯！」`,
      );
      await era.printAndWait(
        `${target_name}被${assi_name}的卓越的技术玩弄着，身心都慢慢的快要融化了……`,
      );
      // CFLAG:262  = 3（变量语义：CFLAG 族，262）
      era.set(`cflag:${target}:262`, 3);
    } else if (
      era0(`abl:${target}:22`) >= 3 &&
      (era0(`cflag:${target}:262`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        `「哈啊哈啊……你这种做法没那么无聊……啊嗯……真是的……不用那么僵硬也……」`,
      );
      await era.printAndWait(`「我不会从这里逃走的……」`);
      await era.printAndWait(
        `${assi_name}一边在寂寞的笑着的${target_name}脸上落下亲吻之雨、一边开始使用身体互相抚慰着……`,
      );
      // CFLAG:262  = 2（变量语义：CFLAG 族，262）
      era.set(`cflag:${target}:262`, 2);
    } else if (era0(`cflag:${target}:262`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(
        `${maybe_opener('profile', target, 0.15)}「那个人已经走了你还特意留在这里是因为这种原因啊……好吧……即使成为安慰你的道具也……啊……嗯！」`,
      );
      await era.printAndWait(
        `${target_name}坦率的吧身体托付给${assi_name}。${assi_name}稍微有些失望的开始享受起了${target_name}………`,
      );
      // CFLAG:262  = 1（变量语义：CFLAG 族，262）
      era.set(`cflag:${target}:262`, 1);
    }
  }

  if (game.train.初吻与自我口上 == 3) {
    if (era0(`talent:${target}:9`) == 1) {
      await era.printAndWait(`「啊唔……嗯……唔……悠棒……悠棒……♪」`);
      await era.printAndWait(`${target_name}就那样一脸呆滞的继续舔着阴茎……`);
    } else if (
      era0(`talent:${target}:76`) == 1 &&
      (era0(`cflag:${target}:263`) < 3 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        `「啊呜……嗯嗯啾啾啾唔${heart(1)} 嗯咕唔……嗯嗯嗯咕……啾啾啾${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}更加贪婪的舔着射完精变得老实了的${player_name}的阴茎，把精液全部舔了下来，为了让它恢复舌头的动作变得更激烈了。`,
      );
      await era.printAndWait(`「嗯啾咕……嗯啾啾啪啾啾啾……就${heart(1)}」`);
      await era.printAndWait(
        `${target_name}大概是彻底肉棒上瘾了，无视${player_name}已经起床了继续舔着……`,
      );
      // CFLAG:263  = 3（变量语义：CFLAG 族，263）
      era.set(`cflag:${target}:263`, 3);
    } else if (
      era0(`talent:${target}:85`) &&
      (era0(`cflag:${target}:263`) < 3 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        `「嗯……嗯啾……啾……啾……啾${heart(1)} 啊哇、早上好我的魔王大人${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}完成了扫除口交、手温柔的抚摸着${player_name}的阴茎促进着回复。`,
      );
      await era.printAndWait(
        `「收下了最浓的早上第一发真是对不起……看起来还很精神，我就继续早上的处理了${heart(1)}」`,
      );
      await era.printAndWait(
        `「擅自自己榨取这算什么……」想这样吐槽的${player_name}放弃了，就那样放任着${target_name}的口腔奉仕……`,
      );
      // CFLAG:263  = 3（变量语义：CFLAG 族，263）
      era.set(`cflag:${target}:263`, 3);
    } else if (
      era0(`abl:${target}:16`) >= 5 &&
      (era0(`cflag:${target}:263`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「啊嗯……嗯呼呼……请让我继续奉仕吧……♪」`);
      await era.printAndWait(
        `${target_name}一边微笑着一边用舌头缠上了${player_name}的阴茎。`,
      );
      await era.printAndWait(
        `「哈啊哈啊……又变得精神起来了呢……真没办法呢，就让我负起责任处理一下吧♪」`,
      );
      // CFLAG:263  = 2（变量语义：CFLAG 族，263）
      era.set(`cflag:${target}:263`, 2);
    } else if (era0(`cflag:${target}:263`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(
        `「嗯咕……嗯……啾……啊呜……嗯咕……啊啊起床了呢……我那个……就收下你早上的第一发了！」`,
      );
      await era.printAndWait(
        `${target_name}一边因为羞耻而满脸通红一边继续着扫除口交……`,
      );
      // CFLAG:263  = 1（变量语义：CFLAG 族，263）
      era.set(`cflag:${target}:263`, 1);
    }
  }

  if (game.train.初吻与自我口上 == 4) {
    if (
      era0(`abl:${target}:2`) >= 4 &&
      (era0(`cflag:${target}:264`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        `「继续……继续和我做……啊咦咦${heart(1)} 啊啊……呜啊啊啊啊${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}紧紧抱住${player_name}、享受着那互相寻求快乐的性爱。`,
      );
      await era.printAndWait(
        `「啊啊啊……哈哈……啊嗯！是呢……我只最喜欢做爱的母狗呢${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}因为无法忍耐强力的快感而喊出了至今为止都说不出口的真心话。`,
      );
      await era.printAndWait(
        `${player_name}微笑着扭动着腰，连${target_name}的脑袋里面都被搅动起来了。`,
      );
      if (s >= 3) {
        await era.printAndWait(
          `然后${target_name}的蜜壶里面因为被中出了${s}次都起泡沫了。`,
        );
      }
      await era.printAndWait(
        `「啊啊……啊啊……啊啊……不要离开……不要离开我……啊啊……${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}就那样带着恍惚的表情嘟嘟囔囔的说着什么……`,
      );
      // CFLAG:264  = 2（变量语义：CFLAG 族，264）
      era.set(`cflag:${target}:264`, 2);
    } else if (era0(`cflag:${target}:264`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(
        `「啊嗯！恩……啊啊……是、是的……继续侵犯……啊、啊嗯……讨厌……总觉得比平时还要温柔啊……啊啊啊……${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}因为${player_name}的腰的温柔动作而有些不知所措，和平时稍微有点不同的快感让${target_name}的腰都快要融化了。`,
      );
      await era.printAndWait(
        `「啊嗯……呼、啊……啊啊嗯……这样也感觉很舒服呢……啊啊……继续${heart(1)}」`,
      );
      await era.printAndWait(
        `看着${target_name}那快要融化一样的表情，${player_name}加深着两人的快乐。`,
      );
      await era.printAndWait(
        `然后从${target_name}股间${s}回份的精液流了出来……`,
      );
      // CFLAG:264  = 1（变量语义：CFLAG 族，264）
      era.set(`cflag:${target}:264`, 1);
    }
  }

  if (game.train.初吻与自我口上 == 5) {
    if (era0(`cflag:${target}:265`) < 1 || era0('flag:7') == 2) {
      if (
        era0(`talent:${target}:9`) == 1 &&
        (era0(`cflag:${target}:265`) < 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「哈唔～啊呜～呜呜～」`);
        await era.printAndWait(
          `坏掉的${target_name}为让自己的主人抱自己而跑到了${master_name}的房间来了……`,
        );
        // CFLAG:265  = 2（变量语义：CFLAG 族，265）
        era.set(`cflag:${target}:265`, 2);
      } else {
        await era.printAndWait(`「呵呵呵、今夜我是第一个来的呢……♪」`);
        await era.printAndWait(
          `注意到的时候拿着枕头的${target_name}已经进到了${master_name}的房间里。`,
        );
        await era.printAndWait(
          `「呐、陪着你、可以吗？不会拒绝吧？拒绝的话……我会哭哦？」`,
        );
        await era.printAndWait(
          `${master_name}一边苦笑着一边把${target_name}抱到了床上……`,
        );
      }
      // CFLAG:265  = 1（变量语义：CFLAG 族，265）
      era.set(`cflag:${target}:265`, 1);
    }
  }

  if (game.train.初吻与自我口上 == 6) {
    if (era0(`talent:${target}:9`) == 1) {
      await era.printAndWait(`「呵呵呵……世界看起来是这么闪闪发光呢……」`);
      await era.printAndWait(
        `坏掉的${target_name}最终也没有恢复，就那样坏掉着被卖掉了……`,
      );
    } else if (era0(`talent:${target}:85`) && era0(`mark:${target}:3`) < 3) {
      await era.printAndWait(
        `「是的，我明白的……我为了魔王大人……为了……魔王大人……被、被卖掉了……」`,
      );
      await era.printAndWait(`然后${target_name}和${master_name}永别了。`);
      await era.printAndWait(
        `狂王的爱人在任务中败北，落入了魔王的手里、最后被卖给奴隶商人。她自己的人生规划中是没有这种路线的吧。`,
      );
      await era.printAndWait(
        `也不清楚她有没有在被卖之前获得过作为奴隶的幸福。`,
      );
      await era.printAndWait(
        `浮现在坐在奴隶商人的马车的她心里，想法到底是什么样的，这件事魔王已经一生都没办法理解，没办法知道了。`,
      );
      await era.printAndWait(`买主翻开账本、用手指点了点她的名字。`);
      await era.printAndWait(`「下辈子出生的时候……希望我不是我……」`);
    } else if (era0(`mark:${target}:3`) == 3) {
      await era.printAndWait(`「还以为回到地面上的这个瞬间是最后的机会呢……」`);
      await era.printAndWait(
        `${target_name}逃脱失败，被卫兵抓了回来。${master_name}带着稍微有些遗憾的表情看着${target_name}。`,
      );
      if (rand_n(3) == 0) {
        await era.printAndWait(`「哼……想杀我就杀吧……诶？你说啥了就没法收钱了……怎么这样……！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「哼……要杀就快点杀啊……诶……不杀？……为什么……！」`);
      } else {
        await era.printAndWait(`「想杀就杀吧……别用那种眼神看我……你到底想怎样啊……！」`);
      }
      await era.printAndWait(
        `「果然是以自杀为目的的自暴自弃」${target_name}最后听到${master_name}这样嘟囔着……`,
      );
    } else if (era0(`talent:${target}:76`)) {
      await era.printAndWait(
        `「对、对我的身体厌倦了吗！不、不要啊……我不想从你身边离开啊！」`,
      );
      await era.printAndWait(
        `${target_name}像是分手的恋人一样说道，明明只是牝奴隶而已。`,
      );
      await era.printAndWait(
        `被冷静的目光看着的${target_name}忽然放松了肩膀、老实的坐上了马车。`,
      );
      await era.printAndWait(`「这么对待别人的话被怨恨的……魔王大人……」`);
    } else {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「怎么这样……我变成低俗的魔族的奴隶……玩具什么的……求你了……让我什么都可以请不要这样……！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「不要……我……是狂王大人的……诶……已经……不是了啊……啊啊……！」`);
      } else {
        await era.printAndWait(`「奴隶……玩具……不……不要啊……谁来……谁来救救我……！」`);
      }
      await era.printAndWait(
        `${target_name}虽然拼命的祈求着，却还是被装上了奴隶商人的马车……`,
      );
    }
    if (era0(`talent:${target}:122`) != 1) {
      await sell_maturo_k0(target, { rand }); // CALL SELL_MATURO_K0
    }
  }

  if (game.train.初吻与自我口上 == 11) {
    if (era0(`cflag:${target}:271`) == 0) {
      if (era0(`talent:${target}:9`) == 1) {
        await era.printAndWait(
          `「骗、骗人……骗人骗人骗人……我怀孕了什么的……怀上了怪物的孩子什么的……不要不要啊啊啊啊啊啊啊啊啊啊！」`,
        );
        await era.printAndWait(
          `${target_name}被看到不停地打着自己的肚子而被压住，打上了镇静剂。`,
        );
        await era.printAndWait(
          `虽然肚子里的孩子没有流产、但${target_name}的精神没能承受住妊娠的事实……`,
        );
      } else if (
        era0(`talent:${target}:85`) &&
        era0(`cflag:${target}:102`) == 1
      ) {
        await era.printAndWait(`「那个……魔王大人……今天有令人高兴的报告……」`);
        await era.printAndWait(
          `${target_name}一边抚摸着肚子一边怯生生的向${master_name}报告。`,
        );
        await era.printAndWait(
          `「我、怀孕了。毫无疑问是魔王大人……您的孩子哦${heart(1)}」`,
        );
      } else if (
        era0(`talent:${target}:76`) &&
        era0(`cflag:${target}:102`) == 1
      ) {
        await era.printAndWait(`「啊、魔王大人……稍微有点事要报告」`);
        await era.printAndWait(
          `${target_name}抱着${master_name}的手腕用比平时更激烈的方式撒着娇。`,
        );
        await era.printAndWait(
          `「我、已经怀孕了。当然，是魔王大人的孩子、但是请毫无顾忌的抱我吧」`,
        );
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「因为魔王大人的孩子的话我觉得不管做什么都不会流产呢……呵呵呵♪」`,
        );
      } else if (era0(`cflag:${target}:102`) == 2) {
        await era.printAndWait(
          `「那个……魔王大人……我看来好像因为${cstr2}的子种怀孕了……」`,
        );
        await era.printAndWait(
          `${target_name}一边摩挲着腹部一边向${master_name}报告了妊娠。`,
        );
        await era.printAndWait(
          `「虽然不知道会生出什么样的孩子所以有些害怕……不过我一定会生下来的♪」`,
        );
      } else if (era0(`cflag:${target}:102`) == 3) {
        await era.printAndWait(
          `「那个……魔王大人……我看来好像因为${cstr2}的子种怀孕了……」`,
        );
        await era.printAndWait(
          `${target_name}一边摩挲着腹部一边向${master_name}报告了妊娠。`,
        );
        await era.printAndWait(
          `「虽然不知道会生出什么样的孩子所以有些害怕……不过我一定会生下来的♪」`,
        );
      } else if (
        era0(`cflag:${target}:102`) == 5 &&
        era0(`talent:${target}:136`) &&
        era0(`cflag:${target}:1`) != 9
      ) {
        await era.printAndWait(
          `「呵呵呵、魔王大人、我……看起来已经怀上了野狗大人的孩子了呢……♪」`,
        );
        await era.printAndWait(
          `${target_name}高兴地把妊娠的事报告给了${player_name}、今后要稍微注意一点了。`,
        );
        await era.printAndWait(
          `「啊啊……生出来的孩子也像野狗大人一样做一只优秀的野狗话我会很高兴的♪」`,
        );
      } else if (era0(`cflag:${target}:102`) == 7) {
        if (rand_n(3) == 0) {
          if (rand_n(3) == 0) {
            await era.printAndWait(`「哎、哎呀……怀上了狂王大人的孩子什么的」`);
          } else if (rand_n(2) == 0) {
            await era.printAndWait(`「哎呀……狂王大人的孩子……在我的肚子里……呵呵……」`);
          } else {
            await era.printAndWait(`「狂王大人的……血脉……在我这里……哎呀哎呀……」`);
          }
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「狂王大人的……孩子……哎呀……这真是……讽刺呢……」`);
        } else {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「呵呵……狂王的孩子……要生在这种地方啊……呵呵……」`);
        }
        await era.printAndWait(
          `「如果能稍微早一点的话就能坦率的感到高兴了呢……」`,
        );
      } else {
        await era.printAndWait(`「我……怀孕了……这是骗人的吧……」`);
      }
      // CFLAG:271  = 1（变量语义：CFLAG 族，271）
      era.set(`cflag:${target}:271`, 1);
    } else {
      if (era0(`talent:${target}:9`) == 1) {
        await era.printAndWait(
          `「骗、骗人……骗人骗人骗人……我怀孕了什么的……怀上了怪物的孩子什么的……不要不要啊啊啊啊啊啊啊啊啊啊！」`,
        );
        await era.printAndWait(
          `${target_name}被看到不停地打着自己的肚子而被压住，打上了镇静剂。`,
        );
        await era.printAndWait(
          `虽然肚子里的孩子没有流产、但${target_name}的精神没能承受住妊娠的事实……`,
        );
      } else if (
        era0(`talent:${target}:85`) &&
        era0(`cflag:${target}:102`) == 1
      ) {
        await era.printAndWait(`「那个……魔王大人……今天有令人高兴的报告……」`);
        await era.printAndWait(
          `${target_name}一边抚摸着肚子一边怯生生的向${master_name}报告。`,
        );
        await era.printAndWait(
          `「我、怀孕了。毫无疑问是魔王大人……您的孩子哦${heart(1)}」`,
        );
      } else if (
        era0(`talent:${target}:76`) &&
        era0(`cflag:${target}:102`) == 1
      ) {
        await era.printAndWait(`「啊、魔王大人……稍微有点事要报告」`);
        await era.printAndWait(
          `${target_name}抱着${master_name}的手腕用比平时更激烈的方式撒着娇。`,
        );
        await era.printAndWait(
          `「我、已经怀孕了。当然，是魔王大人的孩子、但是请毫无顾忌的抱我吧」`,
        );
        await era.printAndWait(
          `「因为魔王大人的孩子的话我觉得不管做什么都不会流产呢……呵呵呵♪」`,
        );
      } else if (era0(`cflag:${target}:102`) == 2) {
        await era.printAndWait(
          `「那个……魔王大人……我看来好像因为${cstr2}的子种怀孕了……」`,
        );
        await era.printAndWait(
          `${target_name}一边摩挲着腹部一边向${master_name}报告了妊娠。`,
        );
        await era.printAndWait(
          `「虽然不知道会生出什么样的孩子所以有些害怕……不过我一定会生下来的♪」`,
        );
      } else if (era0(`cflag:${target}:102`) == 3) {
        await era.printAndWait(
          `「那个……魔王大人……我看来好像因为${cstr2}的子种怀孕了……」`,
        );
        await era.printAndWait(
          `${target_name}一边摩挲着腹部一边向${master_name}报告了妊娠。`,
        );
        await era.printAndWait(
          `「虽然不知道会生出什么样的孩子所以有些害怕……不过我一定会生下来的♪」`,
        );
      } else if (
        era0(`cflag:${target}:102`) == 5 &&
        era0(`talent:${target}:136`) &&
        era0(`cflag:${target}:1`) != 9
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「呵呵呵、魔王大人、我……看起来已经怀上了野狗大人的孩子了呢……♪」`,
        );
        await era.printAndWait(
          `${target_name}高兴地把妊娠的事报告给了${player_name}、今后要稍微注意一点了。`,
        );
        await era.printAndWait(
          `「啊啊……生出来的孩子也像野狗大人一样做一只优秀的野狗话我会很高兴的♪」`,
        );
      } else if (era0(`cflag:${target}:102`) == 7) {
        await era.printAndWait(`「哎、哎呀……怀上了狂王大人的孩子什么的」`);
        await era.printAndWait(
          `「如果能稍微早一点的话就能坦率的感到高兴了呢……」`,
        );
      } else {
        await era.printAndWait(`「我……怀孕了……这是骗人的吧……」`);
      }
      // CFLAG:271  = 1（变量语义：CFLAG 族，271）
      era.set(`cflag:${target}:271`, 1);
    }
  }

  if (game.train.初吻与自我口上 == 12) {
    if (era0(`cflag:${target}:272`) == 0) {
      if (era0(`talent:${target}:9`) == 1) {
        await era.printAndWait(
          `「啊啊——！杀了！杀了他啊啊啊啊！我要杀了他啊啊啊啊啊啊！」`,
        );
        await era.printAndWait(`崩坏了的${target_name}不停地哭泣哀嚎着……`);
      } else if (
        era0(`talent:${target}:85`) &&
        era0(`cflag:${target}:102`) == 1
      ) {
        await era.printAndWait(`「呵呵呵、生下了你的孩子……我好幸福啊……」`);
        await era.printAndWait(`${target_name}抱起你的孩子幸福的笑了……`);
      } else {
        if (rand_n(3) == 0) {
          if (rand_n(3) == 0) {
            await era.printAndWait(`「哈啊哈啊……终于生出来了……」`);
          } else if (rand_n(2) == 0) {
            await era.printAndWait(`「啊啊……生下来了……魔王大人……生下来了啊……」`);
          } else {
            await era.printAndWait(`「哈啊……终于……终于结束了……啊啊……」`);
          }
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「啊……啊……出来了……终于……啊啊……」`);
        } else {
          await era.printAndWait(`「哈啊……好痛……好痛啊……可是……嗯……出来了啊……」`);
        }
      }
      // CFLAG:272  = 1（变量语义：CFLAG 族，272）
      era.set(`cflag:${target}:272`, 1);
    } else {
      if (era0(`talent:${target}:9`) == 1) {
        await era.printAndWait(
          `「啊啊——！杀了！杀了他啊啊啊啊！我要杀了他啊啊啊啊啊啊！」`,
        );
        await era.printAndWait(`崩坏了的${target_name}不停地哭泣哀嚎着……`);
      } else if (
        era0(`talent:${target}:85`) &&
        era0(`cflag:${target}:102`) == 1
      ) {
        await era.printAndWait(`「呵呵呵、生下了你的孩子……我好幸福啊……」`);
        await era.printAndWait(`${target_name}抱起你的孩子幸福的笑了……`);
      } else {
        await era.printAndWait(`「哈啊哈啊……终于生出来了……」`);
      }
      // CFLAG:272  = 1（变量语义：CFLAG 族，272）
      era.set(`cflag:${target}:272`, 1);
    }
  }

  if (game.train.初吻与自我口上 == 13) {
    if (era0(`talent:${target}:85`) || era0(`talent:${target}:76`)) {
      if (era0(`talent:${target}:153`)) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「啊啦，是不是来看我变大的肚子来了？」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「啊啦……魔王大人也来摸摸看吗？这里面可是您的孩子哦」`);
        } else {
          await era.printAndWait(`「呵呵……肚子大得连衣服都穿不下了呢……真是的」`);
        }
        await era.printAndWait(
          `${target_name}抚摸着因为接近临盆而大大的膨胀起来的肚子……`,
        );
      } else if (era0(`talent:${target}:154`)) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「呵呵呵、这孩子精神过头得有些麻烦哦」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「啊啦啊啦……又踢了……魔王大人、您也来哄哄啊」`);
        } else {
          await era.printAndWait(`「真是的……一点都不像您那么老实呢……呵呵」`);
        }
        await era.printAndWait(`${target_name}哄着孩子……`);
      }
    }
    // CFLAG:273  = 1（变量语义：CFLAG 族，273）
    era.set(`cflag:${target}:273`, 1);
  }

  if (game.train.初吻与自我口上 == 14) {
    if (era0(`talent:${target}:85`) || era0(`talent:${target}:76`)) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「啊啊、我可爱的孩子离开了……」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「孩子……被带走了……啊啊……连名字都还没……」`);
      } else {
        await era.printAndWait(`「啊啊……这样啊……我……又变成一个人了啊……」`);
      }
    }
    // CFLAG:274  = 1（变量语义：CFLAG 族，274）
    era.set(`cflag:${target}:274`, 1);
  }

  // 寿命延长（TFLAG:13 = 15）：唯一的真调用点 page-shop-labo.js:1550
  // （买寿命后 CALL SELF_KOJO）。全库缺口（22 份都没有接），K2 已补 6 条，
  // 本份同补 6 条、按 talent:85 / 76 / 兜底 三档；这一支不置位、不开新槽。
  if (game.train.初吻与自我口上 == 15) {
    if (era0(`talent:${target}:85`)) {
      await era.printAndWait(
        `「寿命……延长了……啊啊、这样就能在魔王大人身边……更久更久地待下去了呢……${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}把空掉的勋章盒子抱在怀里，一直笑着……`,
      );
    } else if (era0(`talent:${target}:76`)) {
      await era.printAndWait(
        `「啊哈……命变长了啊……那就能被魔王大人多抱好多年了呢……♪」`,
      );
      await era.printAndWait(
        `${target_name}高兴得扭了扭腰、已经在盘算今晚的事了。`,
      );
    } else {
      await era.printAndWait(`「用勋章换来的……这条命……真是……滑稽啊……」`);
      await era.printAndWait(
        `${target_name}摸着自己的胸口、像是在确认那里还剩下什么……`,
      );
    }
  }

  if (game.train.初吻与自我口上 == 999) {
    if (era0(`talent:${target}:85`)) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「死在这里也……是命运吧……」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「啊啊……在这里结束……也好……比起被卖到别处去……」`);
      } else {
        await era.printAndWait(`「魔王大人……最后……还能待在您身边……太好了……」`);
      }
    } else {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「我不想死在……这里……啊……」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「还……还不想死啊……在这种地方……啊啊……」`);
      } else {
        await era.printAndWait(`「狂王大人……救……啊啊……不行……了啊……」`);
      }
    }
  }

  if (game.train.初吻与自我口上 == 998) {
    if (era0(`talent:${target}:85`)) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「魔王大人……谢谢你捡了我、谢谢你养到我这么老……」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「魔王大人……这一生……我过得很好了……真的……」`);
      } else {
        await era.printAndWait(`「谢谢您……下辈子……也让我待在您身边吧……」`);
      }
    } else {
      await era.printAndWait(`「哈……最后连一句话也没能说出来呢……」`);
    }
  }

  // TFLAG:13 = 0（跨域写走门面 game.train.初吻与自我口上，ere/facade/game-train.js）
  game.train.初吻与自我口上 = 0;

  return 0;
}

/**
 * dungeon_ryouzyoku_k7：迷宫败北凌辱口上（列首触发）。
 * @returns {Promise<number>} 0
 */
async function dungeon_ryouzyoku_k7() {
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%

  if (era0(`talent:${target}:0`) == 1) {
    await era.printAndWait(`「能夺走我处女的幸运儿会是谁呢？」`);
    await era.printAndWait(`${target_name}虽然败北了却还是露出着余裕的态度……`);
  } else {
    await era.printAndWait(`「呵呵呵、窝在这种地方输了呢……来吧，随便侵犯吧」`);
    await era.printAndWait(`${target_name}虽然败北了却还是露出着余裕的态度……`);
  }

  return 0;
}

/**
 * dungeon_ryouzyoku_after_k7：迷宫凌辱结束后口上。
 * @returns {Promise<number>} 0
 */
async function dungeon_ryouzyoku_after_k7() {
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%

  if (era0(`talent:${target}:0`) == 1) {
    await era.printAndWait(
      `${maybe_opener('breath', target, 0.15)}「哦唔！因为我的处女是再生处女膜的假货而不出手是什么意思？！」`,
    );
    // 同一行输出：无后缀 PRINT 不换行，末行 PRINTFORMW 才
    // 收行。EXP:1 不满档时「作为代替」悬空留给下一句 PRINT，
    // 自成一行——两支都只输出一次，把 else 支写在前面是为了让合成
    // 语句留在后面（普查按组内最后覆盖的那条语句判定，#621）
    const anal_exp_8003 = era0(`exp:${target}:1`) > 20;
    if (!anal_exp_8003) {
      await era.print(`作为代替`);
    } else {
      await era.printAndWait(
        `作为代替${target_name}的肛门被彻底侵犯，逆流出了分不清是精液还是粘液的液体。`,
      );
      await era.printAndWait(`「啊嗯……只侵犯肛门……你们真的很喜欢这种玩法呢……」`);
    }

    if (era0(`exp:${target}:22`) > 20) {
      await era.printAndWait(`她已经没有了躲开的意思。`);
      await era.printAndWait(
        `${target_name}的脸上被浇满了怪物们的精液和粘液，变成了像面膜一样的状态。`,
      );
      await era.printAndWait(
        `「明明全都让我喝掉就好了……为什么大家都要浇在脸上呢……？」`,
      );
    }

    if (era0(`exp:${target}:20`) > 20) {
      await era.printAndWait(`她伸出舌头、把嘴角挂着的东西舔了进去。`);
      await era.printAndWait(`「唔呵呵……人类的所无法相比的浓稠……真好吃啊♪」`);
      await era.printAndWait(
        `${target_name}把精液和粘液晕倒嘴里咕噜咕噜的咀嚼着……`,
      );
    }
  } else {
    await era.printAndWait(
      `「呵呵呵……果然这样太激烈了……稍微有些直不起腰来了……」`,
    );
    await era.printAndWait(
      `${target_name}想要站起来，但因为激烈的凌辱而像刚出生，小鹿一样腰腿不停的颤抖着。`,
    );

    if (era0(`exp:${target}:0`) > 20) {
      await era.printAndWait(`「啊啊……真的好激烈啊……我好想快上瘾了啊……♪」`);
      await era.printAndWait(
        `从${target_name}的腔口里你流出了分不清是怪物们的精液还是粘液的液体。`,
      );
    }

    if (era0(`exp:${target}:1`) > 20) {
      await era.printAndWait(
        `${target_name}的肛门被彻底侵犯，逆流出了分不清是精液还是粘液的液体。`,
      );
      await era.printAndWait(`「啊嗯……只侵犯肛门……你们真的很喜欢这种玩法呢……」`);
    }

    if (era0(`exp:${target}:22`) > 20) {
      await era.printAndWait(`她闭着眼睛、任由那些东西顺着脸颊往下淌。`);
      await era.printAndWait(
        `${target_name}的脸上被浇满了怪物们的精液和粘液，变成了像面膜一样的状态。`,
      );
      await era.printAndWait(
        `「明明全都让我喝掉就好了……为什么大家都要浇在脸上呢……？」`,
      );
    }

    if (era0(`exp:${target}:20`) > 20) {
      await era.printAndWait(`她咽下去之后，还意犹未尽的舔了舔嘴唇。`);
      await era.printAndWait(`「唔呵呵……人类的所无法相比的浓稠……真好吃啊♪」`);
      await era.printAndWait(
        `${target_name}把精液和粘液晕倒嘴里咕噜咕噜的咀嚼着……`,
      );
    }
  }

  return 0;
}

/**
 * benki_koujo_k7：肉便器口上。角色即 A（benki_koujo_family 分派前置
 * `TARGET = A`，抵达时 era_flag.target 已是该角色，同 K1 的
 * `const a = target` 别名同款先例）。FLAG:62（本项目门面
 * game.train.肉便器行动）0-5 六档，各自 淫乱/爱慕/侍奉精神Lv5+/それ以外
 * 四支。
 * @returns {Promise<number>} 0
 */
async function benki_koujo_k7() {
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%

  // D 类加厚（ntr / colosseum / benki）：同处变体池的随机源，原句固定在池内第 1 支
  const rand_n = (n) => Math.floor(Math.random() * n);
  if (game.train.肉便器行动 == 0) {
    if (era0(`talent:${target}:76`) == 1) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「啊啊……被这种污秽的肉棒侵犯让人根本停不下来啊……${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「啊啊嗯……这种脏兮兮的东西……我居然……${heart(1)}」`);
      }
    } else if (era0(`talent:${target}:85`)) {
      await era.printAndWait(
        `「嗯……啊嗯……啊啊……可以自由使用我的身体的明明只有魔王大人……嗯……啊嗯」`,
      );
    } else if (era0(`abl:${target}:16`) >= 5) {
      await era.printAndWait(
        `「哈啊哈……啊嗯！温柔一点、请不要这么粗暴的对待我的身体……嗯……啊嗯！」`,
      );
    } else {
      await era.printAndWait(
        `「好、好脏……好臭！不……不要啊啊啊啊啊……咦……咦——！」`,
      );
    }
  } else if (game.train.肉便器行动 == 1) {
    if (era0(`talent:${target}:76`) == 1) {
      await era.printAndWait(
        `「啊啊啊……女子之间最棒了啊……嗯啊啊嗯……请继续侵犯我吧……♪」`,
      );
    } else if (era0(`talent:${target}:85`)) {
      await era.printAndWait(`「啊……啊啊啊……不要……不要啊……嗯咦……嗯咕……嗯咕呜呜！」`);
      await era.printAndWait(`${target_name}被强行压住喝着小便……`);
    } else if (era0(`abl:${target}:16`) >= 5) {
      await era.printAndWait(
        `「哈啊哈啊……嗯……是的、姐、姐姐大人……我会好好奉仕的……所以请不要再打了……」`,
      );
    } else {
      await era.printAndWait(
        `「啊啊……！我、被做这种事……别以为就这样……不……不要啊……！」`,
      );
    }
  } else if (game.train.肉便器行动 == 2) {
    if (era0(`talent:${target}:76`) == 1) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「啊啊嗯啊嗯啊啊嗯♪野狗的肉棒最棒了啊……啊啊啊${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「啊啊嗯……野狗的……啊啊……好棒……${heart(1)}」`);
      }
    } else if (era0(`talent:${target}:85`)) {
      await era.printAndWait(
        `「对不起魔王大人……我的身体被野狗侵犯变得污秽了啊……咦……啊咦」`,
      );
    } else if (era0(`abl:${target}:16`) >= 5) {
      await era.printAndWait(
        `「咕……啊……啊啊……咦……啊啊啊！啊嗯啊……啊啊……再继续的话……我要……啊啊——！」`,
      );
    } else {
      await era.printAndWait(
        `「咦……只有被野兽侵犯……啊啊！不要！不要啊啊啊啊啊！」`,
      );
    }
  } else if (game.train.肉便器行动 == 3) {
    if (era0(`talent:${target}:76`) == 1) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「哈啊哈啊……双穴同时被插最棒了啊……${heart(1)} 啊嗯……精液要流出来了……♪」`,
        );
      } else {
        await era.printAndWait(`「哈啊……两边都……啊啊嗯……我、我要不行了……${heart(1)}」`);
      }
    } else if (era0(`talent:${target}:85`)) {
      await era.printAndWait(
        `「这么污秽的我……可以得到魔王大人的宠爱吗……啊啊啊啊……」`,
      );
    } else if (era0(`abl:${target}:16`) >= 5) {
      await era.printAndWait(
        `「哈啊哈啊……下半身快没有感觉了啊……嗯啊啊……啊嗯……」`,
      );
    } else {
      await era.printAndWait(`「我会老实的、所以请再温柔一点吧……呜呜呜……」`);
    }
  } else if (game.train.肉便器行动 == 4) {
    if (era0(`talent:${target}:76`) == 1) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「啊啊嗯……请继续将精液射在肉便器的${target_name}里吧${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「啊啊……请、请射进来吧……便器的我……${heart(1)}」`);
      }
    } else if (era0(`talent:${target}:85`)) {
      await era.printAndWait(`「啊啊……不要射在里面啊……这样的话我会怀孕的……」`);
    } else if (era0(`abl:${target}:16`) >= 5) {
      await era.printAndWait(
        `「哈啊哈啊……这、这样就满足了吗？啊啊……哈啊哈啊……」`,
      );
    } else {
      await era.printAndWait(`「啊啊啊啊……为什么只有我这样……」`);
    }
  } else if (game.train.肉便器行动 == 5) {
    if (era0(`talent:${target}:76`) == 1) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「啊啊嗯！不止肛门，也请使用小穴吧！小穴好寂寞啊！」`,
        );
      } else {
        await era.printAndWait(`「啊嗯……肛门……还要……请继续使用……${heart(1)}」`);
      }
    } else if (era0(`talent:${target}:85`)) {
      await era.printAndWait(
        `「不净的血被侵犯……而感到高兴什么的……我……啊啊啊……」`,
      );
    } else if (era0(`abl:${target}:16`) >= 5) {
      await era.printAndWait(
        `「啊嗯……我、我是……屁股……肛门会有感觉的变态便器啊……唔唔唔」`,
      );
    } else {
      await era.printAndWait(
        `「啊啊啊啊……我的肛门要……坏……坏掉了啊……啊啊……啊啊啊啊……」`,
      );
    }
  }

  return 0;
}

/**
 * dungeon_victory_k7：迷宫战斗胜利口上。
 * @param {(n: number) => number} [rand] RAND:N 的随机源
 * @returns {Promise<number>} 0
 */
async function dungeon_victory_k7(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const a = target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%

  if (rand_n(3) == 0) {
    await era.printAndWait(`「成为了不错的消遣呢」`);
  } else if (rand_n(2) == 0) {
    await era.printAndWait(`「在我的强大面前没有什么解决不了的」`);
  } else {
    await era.printAndWait(`「嘛、理所当然的结果呢」`);
  }

  if (
    (era0(`base:${a}:0`) * 100) / era0(`maxbase:${a}:0`) < 50 ||
    (era0(`base:${a}:1`) * 100) / era0(`maxbase:${a}:1`) < 50
  ) {
    await era.printAndWait(`「果然胡来的稍微有些过分了呢……」`);
    await era.printAndWait(`${target_name}坐了下来休息着……`);
  } else {
    await era.printAndWait(`「呼、真是没有像样的对手呢」`);
  }

  return 0;
}

/**
 * dungeon_attack_k7：迷宫战斗攻击口上。CFLAG:1==2（状态）
 * 与其余分两档，各自随机三选一。
 * @param {(n: number) => number} [rand] RAND:N 的随机源
 * @returns {Promise<number>} 0
 */
async function dungeon_attack_k7(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;

  if (era0(`cflag:${target}:1`) == 2) {
    if (rand_n(3) == 0) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「觉悟吧！」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「参上！」`);
    } else {
      await era.printAndWait(`「吃我一记！」`);
    }
  } else {
    if (rand_n(3) == 0) {
      await era.printAndWait(`「你也会被魔王大人抱吗～？」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「来吧来吧，早点投降吧！」`);
    } else {
      await era.printAndWait(`「你想赢我？」`);
    }
  }

  return 0;
}

/**
 * colosseum_kojo_7：死斗场专用口上（TEQUIP:55 时由
 * kojo_message_com_7 头部检查岔入）。SELECTCOM 覆盖：55/56/31/5/21/27/51。
 * `ITEM:PBAND` 里的 PBAND 是内建非角色变量
 * （默认 4），开局脚本赋值 4 且未再改写，恒等于 `ITEM:4`（4 号假阳具；同
 * system/train/com-hardcore.js 的 `const PBAND = 4` 先例），故按 `item:4`
 * 直译，非字符串具名寻址。
 * @returns {Promise<number>} 0
 */
async function colosseum_kojo_7() {
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const assi = era_flag.assi;
  const assi_name = chara_callname(assi); // %SAVESTR:ASSI%

  if (era_flag.selectcom == 55 || era_flag.selectcom == 200) {
    if (era0(`base:${target}:1`) <= 0) {
      await era.printAndWait(`${target_name}连站起来的气力都没有了……`);
    } else {
      await era.printAndWait(
        `${target_name}因为死斗场里热闹的气氛和被对战对手盯着而害怕的发着抖……`,
      );
    }
    return 0;
  }

  if (era_flag.selectcom == 56 || (era_flag.selectcom >= 201 && era_flag.selectcom <= 207)) {
    if (era0(`base:${target}:1`) <= 0) {
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        await era.printAndWait(`「怎么这样，这不是游戏吗……？」`);
        await era.printAndWait(
          `${target_name}被${assi_name}打倒在地、舔着死斗场的地面……`,
        );
      } else {
        await era.printAndWait(`「咦！咦……不、不要靠近我啊……啊……啊啊啊啊！」`);
        await era.printAndWait(`${target_name}被折腾着，彻底没有了气力……`);
      }
    } else {
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        await era.printAndWait(`「呐、呐……真的会手下留情吧？只是游戏对吧？」`);
        await era.printAndWait(
          `${assi_name}咧嘴笑着，望向失去力量的${target_name}………`,
        );
      } else {
        await era.printAndWait(
          `「这个等级的怪物的话我明明能一边哼着歌一边杀掉的……！」`,
        );
        await era.printAndWait(
          `失去力量的${target_name}带着一脸后悔的扭曲表情和怪物对峙着……`,
        );
      }
    }
    return 0;
  }

  if (era_flag.selectcom == 31) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(`「哈啊……哈啊……嗯……嗯唔……嗯啾……嗯咕……嗯啾啾……」`);
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「绝……绝饶不了你……嗯咕？！」`);
      // 同一行输出：两条无后缀 PRINT 连续不换行，末行
      // PRINTFORMW 才收行；两条 SIF 的条件提到语句外取值，片段文本留在
      // 输出语句里（#621）
      const assi_has_penis_8255 =
        era0(`talent:${assi}:121`) == 1 || era0(`talent:${assi}:122`) == 1;
      const assi_dildo_8257 = !assi_has_penis_8255 && era0('item:4') == 1;
      await era.printAndWait(
        `${assi_name}因为` +
          (assi_has_penis_8255 ? `肉棒` : '') +
          (assi_dildo_8257 ? `假阴茎` : '') +
          `被${target_name}舔着而露出了心旷神怡的额表情……`,
      );
    } else {
      await era.printAndWait(`「嗯……好臭……好臭……嗯咕……啾……」`);
      await era.printAndWait(
        `${target_name}吞下了发出着令人作呕的气味的阴茎……`,
      );
    }
    return 0;
  }

  if (era_flag.selectcom == 5) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(`「哈啊哈啊……嗯……啊啊……好、好痛啊……啊唔！」`);
      await era.printAndWait(`${target_name}被${assi_name}抓住了胸部。`);
      await era.printAndWait(
        `然后${assi_name}为了让观众们看而开始揉起了丰满的胸部……`,
      );
    } else {
      await era.printAndWait(`「啊啊……好、好痛啊……啊咦咦咦咦！」`);
      await era.printAndWait(
        `${target_name}因为丰满的胸部想要被握碎了一样的揉着而发出了悲鸣。`,
      );
      await era.printAndWait(`那苦闷的声音让死斗场的观众们欢呼声更高了……`);
    }
    return 0;
  }

  if (era_flag.selectcom == 21) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(`「啊啊……！咦……咦……！我、我……这样……啊啊……！」`);
      // 同型（两档助手性器；#621）
      const assi_has_penis_8290 =
        era0(`talent:${assi}:121`) == 1 || era0(`talent:${assi}:122`) == 1;
      const assi_dildo_8292 = !assi_has_penis_8290 && era0('item:4') == 1;
      await era.printAndWait(
        `${assi_name}一边听着${target_name}的悲鸣一边用` +
          (assi_has_penis_8290 ? `肉棒` : '') +
          (assi_dildo_8292 ? `假阴茎` : '') +
          `继续毫不留情的蹂躏着${target_name}的小穴。`,
      );
      await era.printAndWait(`随着${target_name}发出的悲鸣，观众们沸腾着……`);
    } else if (era0('tflag:400') == 206) {
      await era.printAndWait(
        `「咦……！咕咦……噶……唔哦……咕哦哦哦哦……咯……咦……！」`,
      );
      await era.printAndWait(
        `悲惨的${target_name}发出着被踩死的青蛙一样的声音，就那样被巨魔插着。`,
      );
      await era.printAndWait(`观众们站了起来、沸腾着……`);
    } else {
      await era.printAndWait(`「先、先再弄湿一点啊……啊……啊啊！哇……咦……呜咕！」`);
      await era.printAndWait(
        `${target_name}因为被怪物从后面侵犯而不停地悲鸣着。`,
      );
      await era.printAndWait(`观众们站了起来、沸腾着……`);
    }
    return 0;
  }

  if (era_flag.selectcom == 27) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(
        `「啊哦……啊啊……如果你有人类的心的话……就稍微温柔一点……啊啊啊……咦……啊咕！」`,
      );
      // 同型（两档助手性器；#621）
      const assi_has_penis_8317 =
        era0(`talent:${assi}:121`) == 1 || era0(`talent:${assi}:122`) == 1;
      const assi_dildo_8319 = !assi_has_penis_8317 && era0('item:4') == 1;
      await era.printAndWait(
        `${assi_name}一边听着${target_name}的悲鸣一边用` +
          (assi_has_penis_8317 ? `肉棒` : '') +
          (assi_dildo_8319 ? `假阴茎` : '') +
          `继续毫不留情的蹂躏着${target_name}的小穴。`,
      );
      await era.printAndWait(`随着${target_name}发出的悲鸣，观众们沸腾着……`);
    } else if (era0('tflag:400') == 206) {
      await era.printAndWait(
        `「咳咳……肛门要……坏掉了啊……啊啊啊啊……咕咦咦咦咦咦——！」`,
      );
      await era.printAndWait(
        `悲惨的${target_name}发出着被踩死的青蛙一样的声音，用肛门接受着巨魔巨大的阴茎。`,
      );
      await era.printAndWait(
        `肛门好像被彻底破坏了一样扩张着，终于${target_name}口吐白沫了。`,
      );
      await era.printAndWait(`观众们看到${target_name}这个样子，沸腾了……`);
    } else {
      await era.printAndWait(`「啊啊……！坏掉了要坏掉了啊……啊咦……！」`);
      await era.printAndWait(
        `${target_name}因为被怪物从后面侵犯肛门而不停地悲鸣着。`,
      );
      await era.printAndWait(`观众们站了起来、沸腾着……`);
    }
    return 0;
  }

  if (era_flag.selectcom == 51) {
    await era.printAndWait(
      `「咦……这个史莱姆是……一坨……媚药……啊……啊啊……咕……啊啊啊嗯！」`,
    );
    return 0;
  }

  return 0;
}

/**
 * ntr_koujo_k7：狂王 NTR 口上。CFLAG:650 首次触发标记
 * （首触发标记，与后续分支互不排斥）之后按 P（分派方式编号，1-7 常规
 * + 20 生产专场）取一支，CFLAG:651-657 各自记录首次触发。
 *
 * @param {(n: number) => number} [rand] RAND:N 的随机源（未使用，随调用
 *   约定保留）
 * @param {number} P NTR 分派方式编号
 * @returns {Promise<number>} 0
 */
async function ntr_koujo_k7(rand, P) {
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const player_name = chara_callname(era_flag.player); // %SAVESTR:PLAYER%

  if (era0(`cflag:${target}:650`) == 0) {
    // CFLAG:650  = 1（变量语义：CFLAG 族，650）
    era.set(`cflag:${target}:650`, 1);
  }

  if (P == 1) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      await era.printAndWait(
        `${target_name}被分开着双腿绑住了脚腕，在她身边能看见吊起她的狂王。`,
      );
      // 同一行输出：两条互斥的无后缀 PRINT（狂王的巨根 /
      // 特大号按摩棒）与 PRINTFORMW 收行段同属一行；FLAG:500
      // 的条件提到语句外取值（#621）
      const king_penis_8361 = era0('flag:558') != 1;
      await era.printAndWait(
        (king_penis_8361 ? `然后，狂王的巨根` : `然后，特大号按摩棒`) +
          `慢慢的插进了${target_name}的秘裂。在镜头里能看见${target_name}的蜜壶被深深的贯穿了。`,
      );
      await era.printAndWait(
        `「本来应该献给魔王大人的处女被夺走了……对不起……对不起……啊啊——！」`,
      );
      await era.printAndWait(
        `听到哭叫着的${target_name}的声音，狂王细致地动着腰侵犯着${target_name}的蜜壶。`,
      );
      await era.printAndWait(
        `然后${target_name}绝顶的时候，狂王回过头看向这边，向着摄像头微微一笑，水晶球的影像就关闭了……`,
      );
    } else {
      await era.printAndWait(`「啊啊嗯……狂王大人连我第二个处女都夺走了啊……♪」`);
      await era.printAndWait(
        `水晶球中的${target_name}带着对恋人撒娇一样的表情被狂王抱住侵犯着。`,
      );
      await era.printAndWait(
        `「唔呵呵、那个魔王在考虑什么啊……啊嗯……把我的处女膜再生了……啊啊……再次被狂王大人夺走我的处女好幸福啊♪」`,
      );
      // 同型（两条互斥的性器名 + 收行；#621）
      const king_penis_8374 = era0('flag:558') != 1;
      await era.printAndWait(
        (king_penis_8374 ? `狂王的巨根` : `特大号按摩棒`) +
          `深深的插入了${target_name}的蜜壶、破瓜之血顺着大腿流了下来……`,
      );
    }
    // CFLAG:651  = 1（变量语义：CFLAG 族，651）
    era.set(`cflag:${target}:651`, 1);
  } else if (P == 2) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      await era.printAndWait(
        `「啊嗯……唔……啊啊……！肛门……咦！啊……啊嗯……啊啊……啊啊——！」`,
      );

      if (era0(`abl:${target}:3`) >= 3) {
        // 同型（无后缀 PRINT 连写，末行 PRINTFORMW 收行）
        const king_penis_8389 = era0('flag:558') != 1;
        await era.printAndWait(
          `${target_name}被开发了的肛门轻易地吞下了` +
            (king_penis_8389 ? `狂王的巨根` : `特大号按摩棒`) +
            `、${target_name}开始发出了呻吟声。`,
        );
        await era.printAndWait(
          `「啊啊……哈啊哈啊……啊嗯……啊啊……不、不行啊……啊啊……明明……不能有感觉……啊咦！」`,
        );
        await era.printAndWait(
          `水晶球的影像收录了${target_name}的肛门被用各种各样的体位侵犯直到绝顶……`,
        );
      } else {
        // 同型（PRINTFORMW 收行）
        const king_penis_8399 = era0('flag:558') != 1;
        await era.printAndWait(
          `${target_name}的肛门吞下了` +
            (king_penis_8399 ? `狂王的巨根` : `特大号按摩棒`) +
            `、${target_name}因为强烈的苦痛而悲鸣着。`,
        );
        await era.printAndWait(`「啊啊……快停下……快停下啊……狂王……大人！」`);
        await era.printAndWait(
          `水晶球的影像收录了${target_name}的肛门被用各种各样的体位侵犯直到气绝……`,
        );
      }
    } else {
      await era.printAndWait(
        `「呼哇啊啊啊……啊嗯……啊啊嗯……被狂王大人侵犯肛门好棒啊……♪」`,
      );
      // 同型（PRINTFORMW 收行）
      const king_penis_8410 = era0('flag:558') != 1;
      await era.printAndWait(
        (king_penis_8410 ? `狂王的巨根` : `特大号按摩棒`) +
          `插进了${target_name}的肛门、${target_name}发出娇喘取悦着狂王……`,
      );
    }
    // CFLAG:652  = 1（变量语义：CFLAG 族，652）
    era.set(`cflag:${target}:652`, 1);
  } else if (P == 3) {
    if (era0(`talent:${target}:136`)) {
      await era.printAndWait(
        `「啊啊嗯${heart(1)} 狗大人的肉棒……最棒了啊……啊啊啊${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}被周围的观众嘲笑着，沉浸在了被狗侵犯的快感里……`,
      );
    } else if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      await era.printAndWait(
        `「哈啊哈啊……咦……嗯……啊……啊啊……这样处置我什么的……啊……啊啊——！」`,
      );
      await era.printAndWait(
        `${target_name}被周围的观众嘲笑着，因为被狗侵犯而流下了眼泪。`,
      );
      await era.printAndWait(
        `水晶球的影像里，她的胎内被狗不停的大量射精直到气绝……`,
      );
    } else {
      await era.printAndWait(
        `「处、处罚什么的、怎么这样！……啊……咦……咦……狗的肉棒啊……啊……啊啊啊——！」`,
      );
      await era.printAndWait(
        `狂王的亲卫队长被兽奸，样子让周围的观众们欢呼着……`,
      );
    }
    // CFLAG:653  = 1（变量语义：CFLAG 族，653）
    era.set(`cflag:${target}:653`, 1);
  } else if (P == 4) {
    if (era0(`talent:${target}:75`) == 1) {
      await era.printAndWait(
        `「嗯吼哦哦哦哦哦${heart(1)} 小穴小穴好舒服啊${heart(1)}」`,
      );
      // 同一行输出：无后缀 PRINT 连写，末行
      // PRINTFORMW 收行（#621）
      const king_penis_8438 = era0('flag:558') != 1;
      await era.printAndWait(
        `虽然因为完全变成性爱狂的${target_name}而困惑着，但还是用` +
          (king_penis_8438 ? `他的巨根` : `特大号按摩棒`) +
          `不停地侵犯着${target_name}的蜜壶。然后随着抽送${target_name}发出着野兽一样的呻吟声。`,
      );
      await era.printAndWait(
        `「哦哦哦哦吼……继续……继续侵犯我吧狂王大人啊啊……${heart(1)} 啊啊……${heart(1)}」`,
      );
      await era.printAndWait(
        `水晶球的影像收录了${target_name}被侵犯好几个小时，最后气绝了……`,
      );
    } else if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      await era.printAndWait(
        `「啊啊……嗯……哈啊……这么……温柔的抱我抱我什么的优……我……已经……啊……啊啊！」`,
      );
      // 同型（PRINTFORMW 收行）
      const king_penis_8449 = era0('flag:558') != 1;
      await era.printAndWait(
        (king_penis_8449 ? `狂王的巨根` : `特大号按摩棒`) +
          `不停的侵犯着${target_name}的蜜壶、${target_name}发出了甜美的呻吟。`,
      );
      await era.printAndWait(
        `「哈……啊……啊啊……我……啊嗯是的……我就这样每天被魔王大人……啊嗯啊啊啊……${heart(1)}」`,
      );
      await era.printAndWait(
        `水晶球的影像收录了${target_name}被狂王抱着，绝顶了好几次的样子……`,
      );
    } else {
      await era.printAndWait(
        `「啊嗯啊……太、太激烈了啊、啊嗯啊……啊……呼哇啊啊啊……」`,
      );
      // 同型（PRINTFORMW 收行）
      const king_penis_8459 = era0('flag:558') != 1;
      await era.printAndWait(
        (king_penis_8459 ? `狂王的巨根` : `特大号按摩棒`) +
          `不停地侵犯着${target_name}的蜜穴、${target_name}呻吟着。`,
      );
      await era.printAndWait(
        `「啊啊用狂王大人的爱……把污秽的我净化吧……啊啊嗯啊哈啊啊啊」`,
      );
      await era.printAndWait(
        `水晶球的影像收录了${target_name}被狂王抱着绝顶的样子……`,
      );
    }
    // CFLAG:654  = 1（变量语义：CFLAG 族，654）
    era.set(`cflag:${target}:654`, 1);
  } else if (P == 5) {
    if (era0(`talent:${target}:75`) == 1) {
      await era.printAndWait(
        `「啊啊啊啊……肉帮肉棒好多肉棒……啊啊啊啊……继续侵犯我吧${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}被令人窒息的淫臭刺激着性爱狂的本能，叫喊着下流的话被侵犯着。`,
      );
      await era.printAndWait(
        `「啊啊……啊哈……唔呼……来吧你也……你也……使用我的身体的那里都没关系呦${heart(1)}」`,
      );
    } else if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      await era.printAndWait(
        `${maybe_opener('gaze', target, 0.15)}「啊咕……好、激烈……！嗯……呼哇……啊啊……我要继续奉仕肉棒了啊……啊啊啊……啊嗯……啊啊嗯${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}一边被插着两穴，一边舔着伸出来的不知道多少根阴茎。`,
      );
      await era.printAndWait(
        `「嗯咕唔……嗯啾……就……啾……啊咕……哈呼……嗯……不论那根肉棒都好棒啊……${heart(1)}」`,
      );
    } else {
      await era.printAndWait(
        `「哈啊哈啊……啊嗯……啊……啊啊——！这样、这样好厉害啊♪」`,
      );
      await era.printAndWait(
        `${target_name}的两穴被反复侵犯，黏糊糊的精液从秘裂和肛门里逆流了出来。`,
      );
      await era.printAndWait(
        `水晶球的影像到全身被精液挂满的${target_name}的样子就完了……`,
      );
    }
    // CFLAG:655  = 1（变量语义：CFLAG 族，655）
    era.set(`cflag:${target}:655`, 1);
  } else if (P == 6) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      await era.printAndWait(
        `「我、我是背叛狂王大人、像肮脏的魔王起誓忠诚的东西……但是从今天开始我会作为大家的公共厕所献上一生……${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}只是因为那个台词就兴奋地咕噜咕噜的颤抖起来。然后抬高屁股像是在诱惑什么的左右摇动着。`,
      );
      await era.printAndWait(
        `「啊啊嗯……大家的精液和小便都请尽情的撒在我身上啊……啊……啊啊万分感谢${heart(1)}」`,
      );
      await era.printAndWait(
        `抽签抽到了诶一个的男人从后面用阴茎贯穿了${target_name}。只是这样${target_name}就发出了好像高潮了一样的声音。`,
      );
      await era.printAndWait(
        `然后水晶球的影像一直持续到了成为了公共厕所的${target_name}吮吸精液、喝干小便全身都是脏东西的地方……`,
      );
    } else {
      await era.printAndWait(
        `「呵呵呵、今天的我是公共厕所哦……请使用我的身体发散大家的性欲吧……♪」`,
      );
      await era.printAndWait(
        `${target_name}舔了舔嘴唇，分开双腿诱惑着周围强壮的男人们。`,
      );
      await era.printAndWait(
        `听说能抱原亲卫队长的${target_name}的士兵们，聚集到了${target_name}这里。`,
      );
      await era.printAndWait(
        `然后水晶球的影像一直持续到了成为了公共厕所的${target_name}吮吸精液、喝干小便全身都是脏东西的地方……`,
      );
    }
    // CFLAG:656  = 1（变量语义：CFLAG 族，656）
    era.set(`cflag:${target}:656`, 1);
  } else if (P == 7) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      await era.printAndWait(
        `「啊啊……果然我还是忘不了狂王大人啊……魔王大人就请忘了我，用那些被称作勇者的下等女人做对手吧……嗯」`,
      );
      await era.printAndWait(
        `${target_name}和狂王舌头缠绕在一起接吻着，就像是恋人一样。`,
      );
      await era.printAndWait(`「啊啊……狂王大人……今天也请疼爱我吧……」`);
      await era.printAndWait(
        `然后水晶球的影像在狂王和${target_name}交合的样子持续数十分钟后唐突的关闭了……`,
      );
    } else {
      await era.printAndWait(
        `「啊啊……我果然是狂王大人的爱人啊……心里是这么的满足♪」`,
      );
      await era.printAndWait(
        `${target_name}笑了一下，和狂王舌头缠绕在一起接吻着，就像是恋人一样。`,
      );
      await era.printAndWait(`「能疼爱我……谢谢您……狂王大人……♪」`);
      await era.printAndWait(
        `然后水晶球的影响在狂王和${target_name}再次接吻的地方结束了……`,
      );
    }
    // CFLAG:657  = 1（变量语义：CFLAG 族，657）
    era.set(`cflag:${target}:657`, 1);
  } else if (P == 20) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      if (era0(`cflag:${target}:102`) == 1) {
        await era.printAndWait(
          `「啊啊！这孩子是魔王大人的孩子、求你了！还给我！还给我狂王大人！」`,
        );
        await era.printAndWait(
          `看着拼命喊着的${target_name}，狂王微微一笑，把${target_name}生出来的孩子踢飞了。`,
        );
        await era.printAndWait(`「咦！为什么、为什么要做这种事！」`);
      } else {
        await era.printAndWait(
          `「啊啊啊……我、我的出产秀怎么样啊魔王大人${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}通过镜头向${player_name}说道。`);
        await era.printAndWait(
          `「接下来也……会被狂王大人不停的播种，多多的生孩子出来哦${heart(1)}」`,
        );
      }
    } else {
      await era.printAndWait(`${target_name}通过镜头向${player_name}说道。`);
      await era.printAndWait(`「哈……咦、我的肚子是啊……魔王大人的玩具啊♪」`);
      await era.printAndWait(
        `${target_name}被狂王在耳边说了什么，继续开始说道。`,
      );
      await era.printAndWait(
        `「今后也会为狂王大人不停地怀孕，多多的生孩子出来的～♪」`,
      );
    }
  }

  return 0;
}

/**
 * exucution_koujo_k7：处刑口上。TFLAG:16 四档，均无头部检查。
 * @returns {Promise<number>} 0（源无显式 RETURN，隐式落空）
 */
async function exucution_koujo_k7() {
  // 处刑四档各补两层：A 同处多变体（原句固定第 1 支）；B 关系追加。原句未动。
  const target = era_flag.target;
  const rand_n = (n) => Math.floor(Math.random() * n);
  const mark2 = era.get(`mark:${target}:2`) || 0;

  if (era0('tflag:16') == 4) {
    // A：肉便器刑
    if (rand_n(4) == 0) {
      await era.printAndWait(
        `「肉、肉便器？……我、我……要为怪物一直生孩子到死为止？……不、不要……放开我！我不要那样啊啊啊啊！」`,
      );
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`「啊哈……啊哇哇……不要……那种事……不要啊……！」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「我……我还想……再和魔王大人……啊……啊哈……」`);
    } else {
      await era.printAndWait(`「呜……身体、身体在抖……停不下来……」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「魔王大人……我会……我会一直想着您的……啊哈……」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「啊……啊哈……身体、已经……湿了……呜……」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……啊啊……我、我不挣了……哈……」`);
    } else {
      await era.printAndWait(`「不要……！啊哇……我不要……！」`);
    }
  } else if (era0('tflag:16') == 5) {
    // A：士兵化
    if (rand_n(4) == 0) {
      await era.printAndWait(`「下达命令……主人……」`);
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「啊……脑子里……啊哈……有东西在……」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「我……我是谁……啊……啊啊……」`);
    } else {
      await era.printAndWait(`「命令……请、请说……啊哈……」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「主人……最后的……啊……请让我、看着您……」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「命令……啊啊……身体、已经会自己动了……」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……是的……啊……我听……」`);
    } else {
      await era.printAndWait(`「不要……啊哈……我不要……」`);
    }
  } else if (era0('tflag:16') == 6) {
    // A：示众
    if (rand_n(4) == 0) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「我居然被怪物们当做慰安妇……」`);
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`「啊……大家……都在看……啊哈……」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「不要看……啊……好羞……可是……」`);
    } else {
      await era.printAndWait(`「啊哈……看吧……反正……我已经……」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「魔王大人……您看着我……我就、啊……不怕……」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「被看着……啊……身体……更热了……」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……看吧……啊……我不躲……」`);
    } else {
      await era.printAndWait(`「呜……不要……不要看我……」`);
    }
  } else if (era0('tflag:16') == 7) {
    // A：消去记忆后释放
    if (rand_n(4) == 0) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「咦……这里、是哪里呢？我……我为什么会在这里……？」`);
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`「忘……忘掉……？啊……那、那我会……」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「啊哈……什么都不记得……好轻松……」`);
    } else {
      await era.printAndWait(`「呜……好像、有什么重要的东西……想不起来了……」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「如果忘了……再见到魔王大人……还会心动吗……」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「忘了……身体还会记得吗……啊哈……」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……忘吧……啊……我不在乎了……」`);
    } else {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「咦……我……是谁呢……」`);
    }
  }
  return 0;
}

/**
 * museum_koujo_k7：博物馆展示口上。TFLAG:500 分档。
 * 档位 2（蝋人形化）原版无台词、不设分支（本层保持不设）；档 3-9 原为空槽
 * （只输出空行），本次按 K7 语感补词：3 人体模型人偶 / 4 球形关节人偶 /
 * 5 金属像 / 6 冰像 / 7 宝石像 / 8 家具 / 9 绘画。
 * 档位语义见 `ere/event/event-museum.js`（博物馆口上 === n 分支）。
 * @returns {Promise<number>} 0
 */
async function museum_koujo_k7(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));

  if (era0('tflag:500') == 0) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「啊……奇、奇怪，身体……身体动不了了……咕……啊……啊啊啊啊啊啊……啊……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「啊……脚、脚从下面开始硬了……啊……啊啊……」`);
    } else {
      await era.printAndWait(`「大家……都在看……我、我现在是什么表情……」`);
    }
  } else if (era0('tflag:500') == 1) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「要把活着的我制作成标本……？不、不要……请停止……不要啊啊啊啊！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「活生生地……被剖开……啊、好冷……好冷啊……」`);
    } else {
      await era.printAndWait(`「为什么要把我挂在墙上……我、我不想被一直看着……」`);
    }
  } else if (era0('tflag:500') == 2) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「烫……啊啊、好烫……然后就、什么都不烫了……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「我的脸……就这样被留下来了……啊啊……」`);
    } else {
      await era.printAndWait(`「蜡……灌进来了……连叫都叫不出声音……」`);
    }
  } else if (era0('tflag:500') == 3) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「唔……身体里面被塞得满满的、一点缝都不剩了……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「里面被塞得满满的……连呼吸的地方都没剩下……」`);
    } else {
      await era.printAndWait(`「这个姿势……我、我从来都没这样站过……」`);
    }
  } else if (era0('tflag:500') == 4) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「手、手肘会往奇怪的方向弯过去……好恶心……好恶心啊……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「关节……咔哒、咔哒地……好恶心……好恶心啊……」`);
    } else {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「手肘往奇怪的方向弯……啊啊、我的手不是我的了……」`);
    }
  } else if (era0('tflag:500') == 5) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「金属的味道……从舌头上、一直渗到脑子里去了……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「金属的味道……舌头都变成铁了……」`);
    } else {
      await era.printAndWait(`「敲我的时候，声音是空的……我是不是也空掉了……」`);
    }
  } else if (era0('tflag:500') == 6) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「冷……好冷……眼泪都冻在眼角、流不下去了……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「冷……冷到眼泪都冻住了……啊啊……」`);
    } else {
      await era.printAndWait(`「能从里面看见外面……可是没有一个人听得见我……」`);
    }
  } else if (era0('tflag:500') == 7) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「从里面能看见外面……可是、谁也听不到我说话……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「闪闪的……我这样的人、也能这么亮吗……」`);
    } else {
      await era.printAndWait(`「被摆在正中间……往后的客人只记得我的光了吧……」`);
    }
  } else if (era0('tflag:500') == 8) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「放东西的地方……已经、只剩下我这一个了……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「椅子……那我以后就是放东西的地方了……」`);
    } else {
      await era.printAndWait(`「每天都有人坐……啊啊、我也会被坐坏的吧……」`);
    }
  } else if (era0('tflag:500') == 9) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「画得不错呢……这个表情、可是连我自己都没见过哦……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「画得真好……挂在墙上、我就永远是这个表情了……」`);
    } else {
      await era.printAndWait(`「啊……画里的人、连眨眼都不用……」`);
    }
  }
}

/**
 * banishment_koujo_k7：流放口上。TFLAG:510 五档。
 * @returns {Promise<number>} 0
 */
async function banishment_koujo_k7(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%

  // 【D 批】流放口上：0 号那一段「下落」原样保留（五句全在），
  // 1-4 号按 76 淫乱 / 85 爱慕 / 兜底 三档加厚，各档内 2-3 支变体，
  // 原句固定在兜底支的第一支。

  if (era0('tflag:510') == 0) {
    await era.printAndWait(`「回不去了……狂王大人那里……已经回不去了……」`);
    await era.printAndWait(`失去了力量${target_name}之后去了哪里谁也不知道。`);
    await era.printAndWait(`有一种说法是边乞讨边流浪，最后乘着船在一次暴风雨中遇难了。`);
    await era.printAndWait(`还有一个说法是根本没有被流放，给魔王做了一辈子小杂活。`);
    await era.printAndWait(`无论如何${target_name}在那以后都没有再出现在历史舞台上……`);
  } else if (era0('tflag:510') == 1) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「呵……变成男人了……可这身子还记得被您抱的滋味呢……」`);
      } else {
        await era.printAndWait(`「男人的身体……哦呵呵……那我可要用它好好疼您一回了……」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「不要……变成男人……我就……不能再被您抱了吧……」`);
      } else {
        await era.printAndWait(`「我当了那么久的公主……现在连这个都不是了……」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「连自己是女人这件事、都开始记不清了……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「胸……平了……呵……真干净啊……」`);
      } else {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「嗓子的声音……变了……连我自己都听着陌生呢……」`);
      }
    }
    await era.printAndWait(`${target_name}摸着自己的喉咙，笑得有点苦。`);
  } else if (era0('tflag:510') == 2) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「忘了你是谁……可这身体还记得怎么迎合你呢……奇怪吧……」`);
      } else {
        await era.printAndWait(`「连名字都忘了……那就请你重新给我起一个吧……」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「不要……我连魔王大人都要忘了……那种事……」`);
      } else {
        await era.printAndWait(`「记忆没了……我就什么都没了……你懂吗……」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「你是谁……？我、我连自己叫什么都想不起来了……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「脑子的里面……在发白……像雾一样……」`);
      } else {
        await era.printAndWait(`「啊……刚才……我想到什么了……已经忘了……」`);
      }
    }
    await era.printAndWait(`她偏着头看你，眼里第一次没有你的影子。`);
  } else if (era0('tflag:510') == 3) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「喵……喵呜……」（她试着叫你的名字，出来的是这个声音）`);
      } else {
        await era.printAndWait(`「呜……呜……」（她蹭着你的裤脚，尾巴绕了半圈）`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「……呜……」（她抬头看你，眼睛里还是人的委屈）`);
      } else {
        await era.printAndWait(`「……」（她张了张嘴，什么声音都没有出来）`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「吱……吱吱……」（她已经连人话都说不出来了）`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「吱！」（她跳上了桌子，把那件空了的外衣踩在脚下）`);
      } else {
        await era.printAndWait(`「呜……呜……」（她把脸埋进尾巴里，不再看你）`);
      }
    }
    await era.printAndWait(`小小的身体抖了一下，然后就再也没有抬起头。`);
  } else if (era0('tflag:510') == 4) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「田里……啊、对了……晚上还要回来伺候您呢……」`);
      } else {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「明天……要去田里……然后……然后要去见你……」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「田里……？我……我怎么会想起这个……您呢……您在哪儿……」`);
      } else {
        await era.printAndWait(`「那种日子……我已经不会过了……都是您教我的啊……」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「啊……对了，我明天还要去田里……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「镰刀……我该拿哪一把来着……」`);
      } else {
        await era.printAndWait(`「啊……好像……忘了什么很重要的事……」`);
      }
    }
    await era.printAndWait(`她一边说着田里的事，一边往城门的方向走，没有回头。`);
  }
}

/**
 * public_exucution_koujo_k7：公开处刑口上。TFLAG:520 三档。
 * @returns {Promise<number>} 0
 */
async function public_exucution_koujo_k7() {
  if (era0('tflag:520') == 0) {
    await era.printAndWait(
      `「嘎咕……老实说……咳咳咳……牙齿被打折断……脸的形状……变得很奇怪啊……咕呜……咕呜」`,
    );
  } else if (era0('tflag:520') == 1) {
    await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「这里……这个绞刑台是我最后的舞台吗……」`);
  } else if (era0('tflag:520') == 2) {
    await era.printAndWait(`「看吧……看个够吧……这就是、曾经站在魔王大人身边的那个女人哦……」`);
  }
  return 0;
}

/**
 * grotesque_koujo_k7：猎奇口上。TFLAG:530 七档，全空。
 * @returns {Promise<number>} 0
 */
async function grotesque_koujo_k7() {
  if (era0('tflag:530') == 0) {
    await era.printAndWait('');
  } else if (era0('tflag:530') == 1) {
    await era.printAndWait('');
  } else if (era0('tflag:530') == 2) {
    await era.printAndWait('');
  } else if (era0('tflag:530') == 3) {
    await era.printAndWait('');
  } else if (era0('tflag:530') == 4) {
    await era.printAndWait('');
  } else if (era0('tflag:530') == 5) {
    await era.printAndWait('');
  } else if (era0('tflag:530') == 6) {
    await era.printAndWait('');
  }
  return 0;
}

/**
 * enterenemy_koujo_k7：来袭口上。角色即 A（同 benki_koujo_k7
 * 的 `TARGET = A` 先例）。
 * @returns {Promise<number>} 0
 */
async function enterenemy_koujo_k7() {
  const target = era_flag.target;
  const a = target;

  if (era0(`talent:${a}:76`) == 1) {
    await era.printAndWait(`「想被怪物们轮奸一下呢～♪」`);
  } else if (era0(`talent:${a}:85`) == 1) {
    await era.printAndWait(
      `「啊啊……魔王大人。现、现在就去见你了……${heart(1)}」`,
    );
  } else {
    await era.printAndWait(`「一开始就派我讨伐魔王就好了！」`);
  }
}

/**
 * gohoubi_request_koujo_k7：迎击奖励请求口上。角色即 A，
 * 由 gohoubi_request_koujo_family 分派时以 `cid` 注入（K1
 * gohoubi_request_koujo_k1(cid) 同款先例）。CFLAG:A:504 十档，无头部检查。
 * @param {number} cid 请求奖励的角色 ID（单字母全局变量 A）
 * @returns {Promise<number>} undefined（无 RETURN，调用方 whenMissing 缺省处理）
 */
async function gohoubi_request_koujo_k7(cid) {
  const cid_name = chara_callname(cid); // %SAVESTR:A%

  if (era0(`cflag:${cid}:504`) == 0) {
    await era.printAndWait(`「说道奖励当然想要钱了」`);
  } else if (
    era0(`cflag:${cid}:504`) == 1 ||
    era0(`cflag:${cid}:504`) == 2 ||
    era0(`cflag:${cid}:504`) == 3
  ) {
    // 同一行输出：三条无后缀 PRINT 互斥
    //（犬/豚/马），PRINTFORMW 收行；档位条件提到语句外取值（#621）
    const beast_kind_8680 = era0(`cflag:${cid}:504`);
    await era.printAndWait(
      `「奖励？我想尝试和` +
        (beast_kind_8680 == 1 ? `犬` : beast_kind_8680 == 2 ? `豚` : `马`) +
        `性交看看」`,
    );
    await era.printAndWait(`${cid_name}要求了兽奸的奖励`);
  } else if (era0(`cflag:${cid}:504`) == 4) {
    await era.printAndWait(`「和我接吻的约定、我就有动力了哦」`);
  } else if (era0(`cflag:${cid}:504`) == 5) {
    await era.printAndWait(`「奖励我想和魔王大人做爱呢」`);
  } else if (era0(`cflag:${cid}:504`) == 6) {
    await era.printAndWait(`「魔王大人的精液想喝～～♪」`);
    await era.printAndWait(`${cid_name}要求你的精液做报酬`);
  } else if (era0(`cflag:${cid}:504`) == 7) {
    await era.printAndWait(`「想和各种各样不同的魔物开一场性交派对呢！」`);
    await era.printAndWait(`${cid_name}要求了乱交的报酬`);
  } else if (era0(`cflag:${cid}:504`) == 8) {
    await era.printAndWait(`「尿液……魔王大人的尿液想喝」`);
    await era.printAndWait(`${cid_name}要求了尿液做报酬`);
  } else if (era0(`cflag:${cid}:504`) == 9) {
    await era.printAndWait(`「偶尔也想享受一下童贞」`);
    await era.printAndWait(`${cid_name}要求了童贞狩猎作为奖励`);
  }
}

/**
 * gohoubi_after_koujo_k7：迎击奖励结算后口上。
 * **TFLAG:18 改经 choice 参数传递**（kojo-dungeon-after.js 头注结论，
 * TFLAG:18 在调教外是本链专用的奖惩选择序号，ere 侧无该写入通道）。
 * choice 0=放置PLAY/1=勲章授与/2=按 CFLAG:A:504 十档分岔。
 * @param {number} cid 角色 ID（单字母全局 A）
 * @param {number} choice 奖赏选择序号（TFLAG:18）
 * @returns {Promise<number>} undefined（源无 RETURN）
 */
async function gohoubi_after_koujo_k7(cid, choice) {
  if (choice == 0) {
    await era.printAndWait(`「如此也要继续努力……！」`);
  } else if (choice == 1) {
    await era.printAndWait(`「收集勋章能换到什么吗？」`);
  } else if (choice == 2) {
    if (era0(`cflag:${cid}:504`) == 0) {
      await era.printAndWait(`「用钱把房间装饰的漂漂亮亮的」`);
    } else if (era0(`cflag:${cid}:504`) == 1) {
      if (era0(`talent:${cid}:0`) == 1) {
        await era.printAndWait(`「啊啊嗯，狗狗还是插屁股最爽了${heart(1)}」`);
      } else {
        await era.printAndWait(`「啊啊嗯，和狗做爱最棒了${heart(1)}」`);
      }
    } else if (era0(`cflag:${cid}:504`) == 2) {
      if (era0(`talent:${cid}:0`) == 1) {
        await era.printAndWait(`「啊啊嗯，被猪插屁眼好爽${heart(1)}」`);
      } else {
        await era.printAndWait(`「啊呼呼～和猪性交真是太棒了${heart(1)}」`);
      }
    } else if (era0(`cflag:${cid}:504`) == 3) {
      if (era0(`talent:${cid}:0`) == 1) {
        await era.printAndWait(`「啊啊啊，马的大阴茎真是太爽了${heart(1)}」`);
      } else {
        await era.printAndWait(`「噢噢哦♪和马做爱真是太爽了${heart(1)}」`);
      }
    } else if (era0(`cflag:${cid}:504`) == 4) {
      await era.printAndWait(
        `「呼呼${heart(1)} 魔王大人的吻最棒了，还想再要呢♪」`,
      );
    } else if (era0(`cflag:${cid}:504`) == 5) {
      if (era0(`abl:${cid}:2`) > era0(`abl:${cid}:3`)) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「啊嗯，嗯呼${heart(1)} 啊嗯！更……再温柔一点！好爽！真是太爽了${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「啊呜啊啊${heart(1)} 哼！再温柔一点……嗯哼！肛门被张开了${heart(1)} 太棒了！真是太棒了${heart(1)}」`,
        );
      }
    } else if (era0(`cflag:${cid}:504`) == 6) {
      await era.printAndWait(
        `「现在喝到的美味是葡萄酒也比不上的呐，魔王大人的精液${heart(1)}」`,
      );
    } else if (era0(`cflag:${cid}:504`) == 7) {
      if (era0(`talent:${cid}:0`) == 1) {
        await era.printAndWait(
          `「啊啊……能举办这样的淫乱宴会，果然成为魔王大人的下仆是正确的选择呢${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「啊啊……能举办这样的淫乱宴会，果然成为魔王大人的下仆是正确的选择呢${heart(1)}」`,
        );
      }
    } else if (era0(`cflag:${cid}:504`) == 8) {
      await era.printAndWait(
        `「现在喝到的美味是葡萄酒也比不上的呐，魔王大人的尿液${heart(1)}」`,
      );
    } else if (era0(`cflag:${cid}:504`) == 9) {
      if (era0(`abl:${cid}:2`) > era0(`abl:${cid}:3`)) {
        await era.printAndWait(
          `「啊哈哈啊……真是让女人们哭泣的巨大肉棒呢，来吧${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「来用我的肛门小穴让你毕业童贞哦${heart(1)}」`);
      }
    } else {
      // CFLAG:504 超出 0–9 时无台词槽，不输出
    }
  }
}

/**
 * osioki_koujo_k7：迎击惩罚结算后口上。TFLAG:18 同款改经
 * choice 参数传递（见 gohoubi_after_koujo_k7 头注、kojo-dungeon-after.js
 * 头注结论）。choice 0-9 十档。
 * @param {number} cid 角色 ID（单字母全局 A）
 * @param {number} choice 处罚选择序号（TFLAG:18）
 * @returns {Promise<number>} undefined（源无 RETURN）
 */
async function osioki_koujo_k7(cid, choice) {
  if (choice == 0) {
    await era.printAndWait(`「诶、请让我回监牢里去」`);
  } else if (choice == 1) {
    if (era0(`abl:${cid}:21`) >= 3) {
      await era.printAndWait(`「噢啊哦嗷嗷！噼里啪啦的要晕过去了${heart(1)}」`);
    } else {
      await era.printAndWait(
        `「不、不要啊！这么高的电压会死的！呜嗷！咿咿呀呀！」`,
      );
    }
  } else if (choice == 2) {
    if (era0(`abl:${cid}:17`) >= 4) {
      await era.printAndWait(
        `「公开自慰最棒啦啊啊啊${heart(1)} 想看的话靠得更近一点也可以哦♪」`,
      );
    } else {
      await era.printAndWait(`「真是……屈辱啊……」`);
    }
  } else if (choice == 3) {
    if (era0(`abl:${cid}:17`) >= 6) {
      await era.printAndWait(`「啊哈呼……被看到了，被人看着在……啊啊${heart(1)}」`);
    } else {
      await era.printAndWait(
        `「咕呜……为什么，为什么要让我做这种事……？咿呀啊啊啊……」`,
      );
    }
  } else if (choice == 4) {
    if (era0(`abl:${cid}:21`) >= 3) {
      await era.printAndWait(
        `「啊啊嗯！快用鞭子！狠狠的、无情的更多的惩罚我吧，惩罚我吧！」`,
      );
    } else {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「咕！啊咕啊！请、请您原谅我吧！啊啊！」`);
    }
  } else if (choice == 5) {
    if (era0(`talent:${cid}:88`) == 1 || era0(`talent:${cid}:76`) == 1) {
      await era.printAndWait(`「啊咕噜咕嘟咕嘟……小便的味道好好啊${heart(1)}」`);
    } else {
      await era.printAndWait(`「已经够了……请停下来吧……请您停下来吧……」`);
    }
  } else if (choice == 6) {
    await era.printAndWait(`「好臭啊……」`);
  } else if (choice == 7) {
    await era.printAndWait(`「肚子饿得前胸贴后背啦……」`);
  } else if (choice == 8) {
    await era.printAndWait(
      `「呼啊……呼啊……拜托了，我都这样张开双腿邀请你们了，不要装作看不见啊呜呜……呜」`,
    );
    await era.printAndWait(
      `「啊啊！拜托了！快回来！随便谁都行不要抛下我啊！」`,
    );
  } else if (choice == 9) {
    await era.printAndWait(`「下次一定～」`);
  }
}

/**
 * gobi_koujo_k7：语尾口上。ARG:0 取 1-5 五档固定语尾，
 * 其余随机三选一。
 *
 * #570 起返回语尾文字、不打印（PRINT 不换行，由调用方拼进同一行）。
 *
 * @param {number} arg0 语尾编号（ARG:0）
 * @param {(n: number) => number} [rand] RAND:N 的随机源
 * @returns {string} 语尾文字
 */
function gobi_koujo_k7(arg0, rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const arg_0 = arg0;

  if (arg_0 == 1) {
    return `哇～${heart(1)}`;
  } else if (arg_0 == 2) {
    return `什么啊！`;
  } else if (arg_0 == 3) {
    return `哦……`;
  } else if (arg_0 == 4) {
    return `真是……唉。`;
  } else if (arg_0 == 5) {
    return `唉……`;
  } else {
    if (rand_n(3) == 0) {
      return `哦。`;
    } else if (rand_n(2) == 0) {
      return `啊。`;
    } else {
      return `没办法了。`;
    }
  }
}

// 注册进分发族（TRYCALLFORM KOJO_MESSAGE_COM_7 的等价物；重复注册抛错）
kojo_message_com_family.register(7, kojo_message_com_7);
kojo_append_after_family.register(7, kojo_append_after_7);
self_kojo_family.register(7, self_kojo_k7);
kojo_message_palamcng_family.register(7, kojo_message_palamcng_7);
kojo_message_markcng_family.register(7, kojo_message_markcng_7);
gohoubi_after_koujo_family.register(7, gohoubi_after_koujo_k7);
osioski_koujo_family.register(7, osioki_koujo_k7);
gohoubi_request_koujo_family.register(7, gohoubi_request_koujo_k7);
ryouzyoku_kojo_family.register(7, dungeon_ryouzyoku_k7);
ryouzyoku_after_kojo_family.register(7, dungeon_ryouzyoku_after_k7);
gobi_koujo_family.register(7, gobi_koujo_k7);
benki_koujo_family.register(7, benki_koujo_k7);
enterenemy_koujo_family.register(7, enterenemy_koujo_k7);
dungeon_victory_family.register(7, dungeon_victory_k7);
dungeon_attack_family.register(7, dungeon_attack_k7);
ntr_koujo_family.register(7, ntr_koujo_k7);
exucution_koujo_family.register(7, exucution_koujo_k7);
museum_koujo_family.register(7, museum_koujo_k7);
banishment_koujo_family.register(7, banishment_koujo_k7);
public_exucution_koujo_family.register(7, public_exucution_koujo_k7);
grotesque_koujo_family.register(7, grotesque_koujo_k7);

module.exports = {
  kojo_message_com_7,
  dog_kojo_7,
  colosseum_kojo_7,
  k7_kojo2,
  self_kojo_k7,
  kojo_message_palamcng_7,
  kojo_message_markcng_7,
  dungeon_ryouzyoku_k7,
  dungeon_ryouzyoku_after_k7,
  benki_koujo_k7,
  dungeon_victory_k7,
  dungeon_attack_k7,
  ntr_koujo_k7,
  exucution_koujo_k7,
  museum_koujo_k7,
  banishment_koujo_k7,
  public_exucution_koujo_k7,
  grotesque_koujo_k7,
  enterenemy_koujo_k7,
  gohoubi_request_koujo_k7,
  gohoubi_after_koujo_k7,
  osioki_koujo_k7,
  gobi_koujo_k7,
};
