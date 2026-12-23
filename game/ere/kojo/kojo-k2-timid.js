const { maybe_opener } = require('#/kojo/openers');
const { is_assiplay, player_rod_mode, target_is_male } = require('#/kojo/player-anatomy');
const { dog_ref } = require('#/kojo/dog-ref');
const target = { lazy: true };
/**
 * @file 懦弱性格口上 K2（issue #233）。
 *
 * 转译初稿 products/kojo/kojo-k2-timid.js（#107）经逐段复核后移入。
 *
 * == 状态机（CFLAG 301～400，指令执行时的台词计数） ==
 *
 * 各 SELECTCOM 分支按「初めて → 淫乱(76) → 爱慕(85) → 刻印/顺从分档 →
 * それ以外」取首个命中；FLAG:7 == 2（默认）时 CFLAG 上限被旁路、同支
 * 每次出声；FLAG:7 == 1 时逐阶段各出一次声。
 *
 * SELL_MATURO_K0 成熟出售真身已随 #338 接通。DOG_KOJO_2 有真身但 COM
 * 头部检查是静默跳过，
 * 与 K5 同款、不调专用口上。
 *
 * == DOG_KOJO_2（兽奸专用口上）已补词（2026-10-15） ==
 *
 * 原版 `魔王/ERB/EVENT_K2_気弱.ERB` 的 `@DOG_KOJO_2` 有 160 个 PRINTFORM 槽，
 * 其中 **152 个原版就是空的**（只有 SELECTCOM 0 的 8 条有词，移植层已照抄）——
 * 所以这一层是**补写**，不是回译；槽位骨架与原版逐槽对齐。
 *
 * 基调取操作者 2026-10-15 拍板的兽奸层语义：抗拒（求救・挣扎）→ 认命 →
 * 麻木（身体自己反应、她厌恶）→ 只肯在他面前崩 → 接受并沉溺 → 反过来迎合。
 * 但**按 K2 自己的曲线走**：连「麻木」都带自责与道歉（「对不起…我这种人…」），
 * 最高档的「迎合」是**怯生生地主动**（说完自己先慌），不是变成强势口吻。
 * 语感见 `kojo-newplay-k2.js:7-32`；动物一律写「野狗」（K2 自己的词，
 * 见本文件 8342/8557）。**不与他性格串词。**
 *
 * 填充器 = 槽位对照表：`_codex_audit/incomplete/_k2_dog_fill.cjs`
 * （152 条：行号 + 分支判据 + 台词，逐条可核）。
 *
 * == self_kojo_k2（调教后独处独白）加厚（2026-10-17，B 类） ==
 *
 * 92 → **200** 条，只做两件事，**没动任何逻辑**：
 *   ① 同处多变体：原有单句一律变成 `rand_n(N) === 0` 级联（本文件 834/866 的
 *      自有写法），**原句固定留在第 1 支**，后面 1-3 条是新的。多句支不删原句，
 *      只加旁白/末句的池。
 *   ② 补未覆盖状态：新增 `初吻与自我口上 === 15`（**寿命延长**）一支 ——
 *      它唯一的真调用点是 `page-shop-labo.js:1550`（买寿命后 CALL
 *      SELF_KOJO），而 22 份**全部**没接，K2 也一直静默；另补 `=== 13`
 *      内部的静默缺口（持 t85/t76、但既非 `talent:153` 也非 `talent:154`
 *      时原稿一句不说）。
 *      代码 9 / 10 **故意不接**：全工程 grep 不到对它们的赋值（引擎里没有
 *      写入点），且 k12-intellectual.js:5986/6000 读作「停经/体温」、
 *      k13-protector.js:5623/5641 读作「收拾/闭门」——两份已互相矛盾，
 *      再猜第三种语义只是加噪声。
 *   新支**不占新 CFLAG 槽**：TFLAG:13 在本函数末尾自己归 0，走一趟只出一次声，
 *   无需「首次」计数器；原有 261-274 的置位值与顺序逐条未变。
 *   语感只取本函数原文：短句 + 呜/呀/啊啊，自称 `${sc()}`，称呼「主人」/
 *   「魔王大人」，**不用波浪号**。冒烟 `_k2_self_smoke.cjs`（63/63）。
 */

const era = require('#/era-electron');
const text_style = require('#/utils/text-style');
const { sell_maturo_k0 } = require('#/system/stronghold/sell-maturo');
const { on, TIER } = require('#/system/event/registry');
const era_flag = require('#/era-utils/era-flag');
const {
  banishment_koujo_family,
  benki_koujo_family,
  dungeon_attack_family,
  dungeon_victory_family,
  enterenemy_koujo_family,
  exucution_koujo_family,
  gobi_koujo_family,
  grotesque_koujo_family,
  kojo_append_after_family,
  kojo_message_com_family,
  kojo_message_markcng_family,
  kojo_message_palamcng_family,
  museum_koujo_family,
  ntr_koujo_family,
  public_exucution_koujo_family,
  self_kojo_family,
} = require('#/kojo/kojo-system');
const {
  gohoubi_after_koujo_family,
  gohoubi_request_koujo_family,
  osioski_koujo_family,
} = require('#/kojo/kojo-dungeon-after');
const {
  ryouzyoku_kojo_family,
  ryouzyoku_after_kojo_family,
} = require('#/kojo/kojo-dungeon-ravish');
const { heart, self_call, self_call_first, allow_legacy_resist_first, mark_first_played, has_body_gap } = require('#/kojo/kojo-text');
// 本项目新增 play（COM136–159）的 K2（怯懦）专属口上。见该模块文件头。
const { kojo_newplay_2 } = require('#/kojo/kojo-newplay-k2');
const {
  kojo_thicken_2,
  kojo_append_after_2,
} = require('#/kojo/kojo-k2-thicken');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const { PALAMLV } = require('#/era-utils/palam-level');
const { peek_aftertrain_q } = require('#/event/event-aftertrain');
const { chara_callname, chara_name } = require('#/utils/callname-utils');

/**
 * 口上函数共用的读取面：随机源、当前角色名、自称、门面。
 * @param {(n: number) => number} [rand]
 */
function bind_ctx(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const assi = era_flag.assi;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const player_name = chara_callname(era_flag.player); // %SAVESTR:PLAYER%
  const assi_name = assi >= 0 ? chara_callname(assi) : ''; // %SAVESTR:ASSI%
  const master_name = chara_name(0); // %NAME:MASTER%
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  const scf = () => self_call_first(target); // %SELF_CALL_FIRST(TARGET)%
  const view = chara(target);
  const kojo = view.kojo;
  return {
    rand_n,
    target,
    assi,
    target_name,
    player_name,
    assi_name,
    master_name,
    sc,
    scf,
    view,
    kojo,
  };
}

// EVENTTRAIN #PRI 档：存在标志 + 总开关补 0
on(
  'EVENTTRAIN',
  () => {
    game.kojo.口上存在_2 = 1; // FLAG:102 = 1（K2 口上存在标志）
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
    game.kojo.口上存在_2 = 0;
  },
  TIER.LATER,
);

// eventtrain_k2：EVENTTRAIN NORMAL 档
async function eventtrain_k2(rand) {
  const _t220 = era_flag.target;
  if ((era.get(`ex_talent:${_t220}:2`) || 0) !== 0) return 0;
  if (((era.get(`talent:${_t220}:220`) || 0) !== 0 || (_t220 >= 201 && _t220 <= 210) || _t220 === 100) && (era.get(`ex_talent:${_t220}:2`) || 0) === 0) return 0;

  const {
    rand_n,
    target,
    assi,
    target_name,
    player_name,
    assi_name,
    sc,
    kojo,
  } = bind_ctx(rand);

  if (game.kojo.口上开关 <= 0) {
    return 0;
  }
  if (era.get(`talent:${target}:162`) !== 1) {
    return 0;
  }

  if ((era.get(`cflag:${target}:9387`) || 0) > 0) {
    if (kojo.初调教 === 0) kojo.初调教 = 1;
    return 0;
  }
  if (kojo.初调教 === 0) {
    era.drawLine();

    if (era.get(`talent:${target}:314`) === 1) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「谁、谁来救救我……拜托，好可怕……」`);
      await era.printAndWait(
        `${target_name}缩成一团趴在冰凉的地板上，精灵族那对细长的耳朵抖个不停。`,
      );
      await era.printAndWait(
        `瞧着她像受惊小动物似的哆嗦成一团，心底的施虐念头登时被勾了起来……`,
      );
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
    } else if (era.get(`talent:${target}:314`) === 2) {
      await era.printAndWait(`「别、别过来……不要……求你别这样……」`);
      await era.printAndWait(`人狼${target_name}被押进了房里，尾巴死死夹在腿间。`);
      await era.printAndWait(`既然是「母狗」，那自然该按对待母狗的规矩来……`);
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
    } else if (era.get(`talent:${target}:314`) === 3) {
      await era.printAndWait(`「${sc()}的力量……在这里全被封住了……怎么会这样……」`);
      await era.printAndWait(
        `唯一的依仗被封了个干净，${target_name}顿时失了底气，抱着双肩直往后缩。`,
      );
      await era.printAndWait(`「你、你别过来！……不要靠近我……求你了……」`);
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
    } else if (era.get(`talent:${target}:314`) === 4) {
      await era.printAndWait(`「呜……${sc()}的冒险……就这么完了吗……」`);
      await era.printAndWait(`无头骑士娘抱着自己的脑袋呆坐在地上，浑身没了半点力气……`);
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
    } else if (era.get(`talent:${target}:314`) === 5) {
      await era.printAndWait(`「不要……怎么会……落到这种地步……」`);
      await era.printAndWait(
        `天性怯懦的${target_name}早就没了半点龙族的骨气，死死抱住膝盖缩在床头里侧。`,
      );
      await era.printAndWait(`「你要什么我都给，求求你放我出去吧……好可怕……」`);
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
    } else if (era.get(`talent:${target}:314`) === 6) {
      await era.printAndWait(
        `「这么深的地底……${sc()}的祈祷，根本传不到天界去了……呜……」`,
      );
      await era.printAndWait(
        `少女天使低头叹了口气，一察觉你推门进来，${target_name}便吓得发出一声短促的惊叫，小脸煞白。`,
      );
      await era.printAndWait(
        `是让这张哭花的小脸在痛苦里拧成一团，还是叫它彻底融化在极乐里？倒真叫人难以抉择……`,
      );
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
    } else if (era.get(`talent:${target}:314`) === 9) {
      await era.printAndWait(`「又、又要再来一次吗？！不要……我不想再回这里了……」`);
      await era.printAndWait(
        `曾被改造成魔族的${target_name}重回故地，整个人抖得像筛糠，眼底只剩绝望。`,
      );
      await era.printAndWait(`现在，轮到身为魔王的你亲自接手调教了。`);
      await era.printAndWait(`「呜呜……要是还得再来一遍……干脆……」`);
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;

      // CFLAG:370  = 1（变量语义：CFLAG 族，370）
      kojo.魔族化 = 1;
    } else if (era.get(`talent:${target}:314`) === 10) {
      await era.printAndWait(`「早知道……当初就该直接逃回家的……呜……」`);
      await era.printAndWait(`娇小的霍比特人${target_name}抽抽搭搭地抹着眼泪，肩头一耸一耸的……`);
      await era.printAndWait(
        `敢跟魔王作对是什么下场，今天就让你好好记牢，小不点「勇者」……`,
      );
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
    } else if (era.get(`talent:${target}:314`) === 11) {
      await era.printAndWait(
        `「${sc()}本来该拦住你的……可、可是……好可怕……腿根本动不了……」`,
      );
      await era.printAndWait(
        `吓得语无伦次的矮人${target_name}缩着脖子，哪还有半分往日的活泼模样……`,
      );
      await era.printAndWait(`可惜，魔王这里从来没有宽恕二字。`);
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
    } else {
      await era.printAndWait(`「放、放过我……不要过来……求求你放过我……」`);
      await era.printAndWait(
        `自从被关进监牢，${target_name}嘴里就翻来覆去只剩这一句求饶。`,
      );
      await era.printAndWait(
        `等把你带出这间牢房，${target_name}，就用肉体的欢愉与心灵的烙印让你彻底服软，从里到外都变成魔王的所有物……`,
      );
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
      return 1;
    }
  } else if (
    kojo.初调教 < 5 &&
    kojo.魔族化 === 0 &&
    era.get(`talent:${target}:314`) === 9 &&
    ((era.get(`talent:${target}:85`) || 0) === 0) &&
    ((era.get(`talent:${target}:76`) || 0) === 0)
  ) {
    await era.printAndWait(`「为什么……为什么要把${sc()}变成这样……好可怕……」`);
    await era.printAndWait(
      `反复调教之后，${target_name}彻底变成了魔族，看着自己的身体崩塌大哭。`,
    );
    await era.printAndWait(
      `把这朵初生的魔族花苞彻底催熟绽放，正是身为魔王的职责。`,
    );
    await era.printAndWait(`「呜……${sc()}再也……再也变不回原来的自己了吗……」`);

    // CFLAG:370  = 2（变量语义：CFLAG 族，370）
    kojo.魔族化 = 2;
    return 1;
  } else if (kojo.初调教 >= 1 && kojo.NTR再捕获 === 1) {
    if (era.get(`talent:${target}:85`) || era.get(`talent:${target}:76`)) {
      era.drawLine();
      await era.printAndWait(
        `刚提起水晶球里映出的那一幕，${target_name}的脸色刷地白了。`,
      );
      await era.printAndWait(
        `「对、对不起！原谅我！……呜哇，${sc()}真的没想背叛魔王大人……不要丢下我……！」`,
      );
      await era.printAndWait(
        `${target_name}死死揪着你的衣角哭着哀求，经此一遭，她总该明白谁才是真正的主人了……`,
      );

      // CFLAG:650  = 0（变量语义：CFLAG 族，650）
      kojo.NTR再捕获 = 0;
    } else {
      era.drawLine();
      await era.printAndWait(`「对不起……对不起……别打我……」`);
      await era.printAndWait(`耳熟得很的求饶，如今倒想起道歉来了？`);
      await era.printAndWait(
        `狂王和你之间，究竟谁才是真正的主人，${target_name}也该长记性了……`,
      );

      // CFLAG:650  = 0（变量语义：CFLAG 族，650）
      kojo.NTR再捕获 = 0;
    }
    return 1;
  } else if (kojo.初调教 < 2 && (era.get(`mark:${target}:2`) || 0) === 1) {
    era.drawLine();
    await era.printAndWait(`「那、那个……不、不行！别碰我！」`);
    // CFLAG:201  = 2（变量语义：CFLAG 族，201）
    kojo.初调教 = 2;
    return 1;
  } else if (kojo.初调教 < 3 && (era.get(`mark:${target}:2`) || 0) === 2) {
    era.drawLine();
    await era.printAndWait(`「不要……真的不行……呜……」`);
    await era.printAndWait(`${target_name}嘴上推拒着，身子却没敢真往后躲……`);
    // CFLAG:201  = 3（变量语义：CFLAG 族，201）
    kojo.初调教 = 3;
    return 1;
  } else if (
    kojo.初调教 < 4 &&
    (era.get(`mark:${target}:2`) || 0) === 3 &&
    ((era.get(`talent:${target}:85`) || 0) === 0) &&
    ((era.get(`talent:${target}:76`) || 0) === 0)
  ) {
    era.drawLine();
    await era.printAndWait(`「我会乖乖听话的……所以、别弄疼我……好不好……」`);
    await era.printAndWait(`${target_name}发着抖，小声向${player_name}讨饶……`);
    // CFLAG:201  = 4（变量语义：CFLAG 族，201）
    kojo.初调教 = 4;
    return 1;
  } else if (
    kojo.初调教 < 5 &&
    ((era.get(`talent:${target}:85`) || 0) === 0) &&
    era.get(`talent:${target}:76`) === 1 &&
    era.get(`talent:${target}:314`) !== 9
  ) {
    era.drawLine();
    await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「啊……魔王大人，你终于来了……${heart(1)}」`);
    await era.printAndWait(`${target_name}红着脸小跑过来，颤巍巍却又急切地抱住了你的手臂。`);
    await era.printAndWait(
      `「那、那个……魔王大人……快点给我好不好……${sc()}的小穴……已经难受得受不了了……${heart(1)}」`,
    );
    await era.printAndWait(
      `${target_name}脸颊烧得通红，一边带着颤音讨好似的轻舔${player_name}的脸侧，一边伸手隔着衣料揉起你的胯下……`,
    );
    // CFLAG:201  = 5（变量语义：CFLAG 族，201）
    kojo.初调教 = 5;
    return 1;
  } else if (
    era.get(`talent:${target}:314`) === 9 &&
    kojo.初调教 < 6 &&
    ((era.get(`talent:${target}:85`) || 0) === 0) &&
    era.get(`talent:${target}:76`) === 1
  ) {
    era.drawLine();

    if (kojo.魔族化 === 1) {
      await era.printAndWait(
        `${target_name}四肢着地爬到脚边，发着抖扭起腰肢，湿漉漉的眼睛直勾勾盯着${player_name}的胯下。`,
      );
      await era.printAndWait(
        `「魔王大人……别嫌我笨手笨脚的……今天也让我舔干净，射很多出来好不好……${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}早就认了身为魔族的命，如今在${player_name}面前只剩满脑子求欢的念头。`,
      );
      await era.printAndWait(
        `「呜……${sc()}现在好安心……不用再怕了，只要被魔王大人疼爱就够了……${heart(1)}」`,
      );
      await era.printAndWait(
        `今后只要你开口，${target_name}随时都会乖乖张开腿迎上来……`,
      );
      // CFLAG:201  = 6（变量语义：CFLAG 族，201）
      kojo.初调教 = 6;
      return 1;
    } else if (kojo.魔族化 === 2) {
      await era.printAndWait(
        `${target_name}颤抖着伏低身子蹭到你膝前，尾巴不安分地扫着地，脸红到耳根却死死盯着${player_name}的胯下。`,
      );
      await era.printAndWait(
        `「魔、魔王大人……变成魔族以后，身体每天都热得发慌……求你现在就插进来，射满满的给我……${heart(1)}」`,
      );
      await era.printAndWait(
        `曾经哭着抗拒堕魔的${target_name}，如今却自己贴上${player_name}的腿边讨要侵犯。`,
      );
      await era.printAndWait(
        `「啊啊……${sc()}明明该觉得丢人的……可被魔王大人弄坏的感觉，实在太舒服了……${heart(1)}」`,
      );
      await era.printAndWait(
        `从今往后，${target_name}这具彻底堕落的魔族身躯任你随时取用……`,
      );
      // CFLAG:201  = 6（变量语义：CFLAG 族，201）
      kojo.初调教 = 6;
      return 1;
    } else {
      await era.printAndWait(
        `成了魔族之后，${target_name}倒像换了个人，那张总带着怯意的小脸只要瞧见${player_name}，立刻就亮了起来。`,
      );
      await era.printAndWait(`「啊……魔王、魔王大人……我一看见你，腿就发软了……」`);
      await era.printAndWait(
        `${target_name}怯生生地晃着腰臀，两只手沿着自己青色光滑的肌肤慢慢往下滑。`,
      );
      await era.printAndWait(`「${sc()}的身体……已经彻底变成魔族的形状了……嗯啊${heart(1)}」`);
      await era.printAndWait(
        `「魔王大人……不要讨厌这样的我，以后也一直把我留在身边好不好……${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}拢起漆黑的双翼，颤抖着跪伏下去，虔诚地吻上了你的足铠……`,
      );
      // CFLAG:201  = 6（变量语义：CFLAG 族，201）
      kojo.初调教 = 6;
      return 1;
    }
  } else if (
    kojo.初调教 < 7 &&
    era.get(`talent:${target}:85`) === 1 &&
    ((era.get(`talent:${target}:76`) || 0) === 0) &&
    era.get(`talent:${target}:314`) !== 9
  ) {
    era.drawLine();
    await era.printAndWait(
      `（曾经还是勇者的${sc()}……当初怕得要命，现在却只想待在魔王大人身边……）`,
    );
    await era.printAndWait(
      `「魔王大人……${sc()}不会再逃了，以后都乖乖听你的……${heart(1)}」`,
    );
    await era.printAndWait(`「求你……别把我丢下，把你的印记深深留在${sc()}身上吧……${heart(1)}」`);
    await era.printAndWait(`${target_name}揪紧你的衣摆顺势跪下，把脸贴上你的手背轻吻着……`);
    // CFLAG:201  = 7（变量语义：CFLAG 族，201）
    kojo.初调教 = 7;
    return 1;
  } else if (
    era.get(`talent:${target}:314`) === 9 &&
    kojo.初调教 < 8 &&
    era.get(`talent:${target}:85`) === 1 &&
    ((era.get(`talent:${target}:76`) || 0) === 0)
  ) {
    era.drawLine();

    if (kojo.魔族化 === 1) {
      await era.printAndWait(
        `${target_name}像怕被丢弃似的紧贴着你，双臂死死环住${player_name}的后背，怎么也不肯撒手。`,
      );
      await era.printAndWait(`「以后${sc()}哪里都不去了……就一直粘在魔王大人身边好不好……」`);
      await era.printAndWait(
        `「只要魔王大人肯要我……让我做什么都可以……${heart(1)}」`,
      );
      await era.printAndWait(
        `经你调教之后，原本惶恐不安的魔族${target_name}总算找到了能安心依靠的归宿。`,
      );
      await era.printAndWait(`「能回到魔王大人身边……真是太好了……${heart(1)}」`);
      // CFLAG:201  = 8（变量语义：CFLAG 族，201）
      kojo.初调教 = 8;
      return 1;
    } else if (kojo.魔族化 === 2) {
      await era.printAndWait(
        `${target_name}把发烫的脸埋进你胸口，两只手攥紧${player_name}的衣襟，半步都不愿挪开。`,
      );
      await era.printAndWait(`「${sc()}再也不怕变成魔族了……只要能一直待在魔王大人身边……」`);
      await era.printAndWait(
        `「呜……魔王大人的魔力一直在${sc()}身体里发烫……连心都被你装得满满的了……」`,
      );
      await era.printAndWait(
        `被你亲手改造成魔族后，她反倒卸下了所有惶恐，彻底认定了这里就是归宿。`,
      );
      await era.printAndWait(`${target_name}眼眶湿润，一双魔族的瞳孔里满是依赖与眷恋。`);
      await era.printAndWait(
        `「从今天起，不管是身子还是魂魄，${sc()}全都是魔王大人的了……不许不要我哦……${heart(1)}」`,
      );
      // CFLAG:201  = 8（变量语义：CFLAG 族，201）
      kojo.初调教 = 8;
      return 1;
    } else {
      await era.printAndWait(`「呀啊！身体暖烘烘的……这是什么呀${heart(1)}」`);
      await era.printAndWait(
        `察觉身体正一点点化作魔族，${target_name}又紧张又欢喜，手指绞在一起。`,
      );
      await era.printAndWait(
        `背后的黑翼一收一展，桃心尖的尾巴像讨食的小狗似的左右摇晃。`,
      );
      await era.printAndWait(
        `「那个……我变成魔族的样子，魔王大人喜欢吗${heart(1)} 以后也要一直疼我哦${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}收拢漆黑的双翼，乖巧地屈膝跪在你脚边。`,
      );
      await era.printAndWait(
        `「${target_name}以后就是魔王大人一个人的魔族了……求你，别丢下我……${heart(1)}」`,
      );
      // CFLAG:201  = 8（变量语义：CFLAG 族，201）
      kojo.初调教 = 8;
      return 1;
    }
  } else if (era.get(`talent:${target}:9`) === 1 && kojo.初调教 < 9) {
    era.drawLine();
    await era.printAndWait(
      `${maybe_opener('shoulder', target, 0.15)}「不要不要不要，好可怕好可怕好可怕……啊啊啊啊啊……救命啊……！」`,
    );
    await era.printAndWait(
      `${target_name}的心神彻底垮了，缩在${player_name}面前只剩无意义的尖叫与抽泣。`,
    );
    await era.printAndWait(
      `${target_name}碎成这副模样的心智，也不知往后还能不能缓过来……`,
    );
    // CFLAG:201  = 9（变量语义：CFLAG 族，201）
    kojo.初调教 = 9;
    return 1;
  } else if (era_flag.assi < 0) {
    await k2_kojo2(rand_n);
  } else if (assi === 17) {
    era.drawLine();
    if (era.get(`talent:${assi}:165`)) {
      if (kojo.简易助手_0 === 0) {
        if (era.get(`talent:${target}:9`) === 1) {
          await era.printAndWait(`『主人，这个人已经用坏掉了呢』`);
        } else if (era.get(`talent:${target}:76`) === 1 && kojo.初调教 >= 5) {
          await era.printAndWait(
            `${player_name}和${assi_name}一起走进了房间。${target_name}的眼中露出不明的神色。`,
          );
          await era.printAndWait(
            `「唔……今天，是要我跟她一起伺候主人吗……好、好害羞……${heart(1)}」`,
          );
          await era.printAndWait(
            `在满脸潮红的${target_name}眼里，身旁的少女不过是能一起分享快感的同伴。`,
          );
          await era.printAndWait(
            `「那、那个……我们一起去求主人把肉棒给我们好不好……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}红着脸趴低身子，摇着屁股像小狗似的爬了过来。`,
          );
          text_style.push_manual(text_style.COLORS.memory);
          await era.printAndWait(`『喂……主人，这个人真的是勇者吗？』`);
          text_style.pop_manual();
          await era.printAndWait(
            `你苦笑着肯定。${assi_name}媚笑着走上前，尽情地开始抽打${target_name}正在扭动的屁股。`,
          );
          await era.printAndWait(`「呜……对、对不起……人家就是不知廉耻的母狗……」`);
          text_style.push_manual(text_style.COLORS.memory);
          await era.printAndWait(
            `『完全不够……今天我才是主人！给我扭动得再卖力些！』`,
          );
          text_style.pop_manual();
          if (era.get(`talent:${assi}:76`) === 1) {
            await era.printAndWait(
              `『（啊哈……但是，你颤抖的屁股已经出卖了你呢……）』`,
            );
          }
          if (era.get(`talent:${assi}:76`) === 1) {
            await era.printAndWait(`${assi_name}回忆起自己被调教时的情形……`);
          }
        } else if (era.get(`talent:${target}:85`) === 1 && kojo.初调教 >= 7) {
          await era.printAndWait(
            `你带着${assi_name}一起走进了房间。${target_name}露出了严肃的表情。`,
          );
          await era.printAndWait(`「那个……主人……这个人是……？」`);
          text_style.push_manual(text_style.COLORS.memory);
          await era.printAndWait(`『今天可是由我来代替主人调教勇者大人你哟♪』`);
          text_style.pop_manual();

          if (era.get(`talent:${assi}:85`) === 1) {
            await era.printAndWait(
              `「这、这也太过分了……抓了${sc()}还不够，连这么小的孩子也不放过……」`,
            );
            await era.printAndWait(`${target_name}红着眼圈，声音发颤地冲你小声控诉，却又不敢真瞪你。`);
            text_style.push_manual(text_style.COLORS.memory);
            await era.printAndWait(`『啊……哈哈哈！勇者大人吃醋了么♪』`);
            text_style.pop_manual();
            await era.printAndWait(
              `一阵大笑后，${assi_name}的嘴角上翘，露出淫媚的表情。`,
            );
            text_style.push_manual(text_style.COLORS.memory);
            await era.printAndWait(
              `『对了，今天就让我来在勇者大人身上演示下魔王大人是如何爱我的吧♪』`,
            );
            text_style.pop_manual();
          } else {
            await era.printAndWait(
              `「怎、怎么会……除了${sc()}之外……主人还对别人也做过这么过分的事吗……」`,
            );
            await era.printAndWait(`${target_name}咬着下唇，委屈又慌乱地小声质问你。`);
            text_style.push_manual(text_style.COLORS.memory);
            await era.printAndWait(
              `『过分？明明那么舒服……不过，勇者大人这么可爱……连我都忍不住了呢♪』`,
            );
            text_style.pop_manual();
            await era.printAndWait(
              `${assi_name}冷笑着开始考虑该如何调教${target_name}……`,
            );
          }
        } else {
          await era.printAndWait(
            `你和${assi_name}并肩站着，饶有兴致地瞧着${target_name}吓得直往后缩。`,
          );
          text_style.push_manual(text_style.COLORS.memory);
          await era.printAndWait(`『初次见面呢勇者大人……今天可要多多关照咯』`);
          text_style.pop_manual();
          await era.printAndWait(
            `新任的助手上下打量着${target_name}，昔日勇者的体面早已碎得干干净净。`,
          );
          await era.printAndWait(
            `「难、难道……你也是被魔王抓进来的勇者吗……？」`,
          );
          await era.printAndWait(`${target_name}望向对方的眼神里满是同情与希冀。`);
          text_style.push_manual(text_style.COLORS.memory);
          await era.printAndWait(
            `『喂喂……自己都泥菩萨过江了，还想着可怜别人？脑子坏掉了吗？』`,
          );
          text_style.pop_manual();
          await era.printAndWait(
            `心思被一眼看穿，${target_name}吓得眼泪直掉，哆哆嗦嗦地从床上滑了下来……`,
          );
        }
        // CFLAG:202  = 1（变量语义：CFLAG 族，202）
        kojo.简易助手_0 = 1;
        return 1;
      } else if (kojo.简易助手_0 === 1 && game.kojo.口上开关 === 2) {
        if (era.get(`talent:${target}:9`) === 1) {
          await era.printAndWait(
            `『已经被用坏了么？……那么弄得更破烂一点也无妨吧★』`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          text_style.push_manual(text_style.COLORS.memory);
          await era.printAndWait(`『今天也来一起玩嘛勇者大人♪』`);
          text_style.pop_manual();
          await era.printAndWait(
            `你和${assi_name}瞧着${target_name}先是怯生生地皱了下眉，随即又硬着头皮挤出乖顺的笑。`,
          );
          await era.printAndWait(`「啊……啊，欢迎${assi_name}酱」`);

          if (era.get(`talent:${assi}:85`) === 1) {
            await era.printAndWait(
              `挽着你手臂的${assi_name}抬眼望去，正好撞上${target_name}发慌的目光。`,
            );
            text_style.push_manual(text_style.COLORS.memory);
            await era.printAndWait(
              `『喂喂，主人……看来上一次勇者大人很舒服呢……${heart(1)} 主人你觉得呢……？』`,
            );
            text_style.pop_manual();
            await era.printAndWait(`「啊、不要……别、别在主人面前说这个……好丢人……」`);
            text_style.push_manual(text_style.COLORS.memory);
            await era.printAndWait(
              `『哦呵呵……就让勇者大人的肉体来告诉我们答案吧♪』`,
            );
            text_style.pop_manual();
            await era.printAndWait(
              `少女露出胜利者的笑容把${target_name}压倒在地……`,
            );
          } else {
            await era.printAndWait(
              `少女单手叉在腰间，仔细地打量着${target_name}。`,
            );
            text_style.push_manual(text_style.COLORS.memory);
            await era.printAndWait(
              `『勇者大人气色不错？每晚想到主人的时候要手淫几次呀？』`,
            );
            text_style.pop_manual();
            await era.printAndWait(`「别、别说了……不要那样说……呜！」`);
            await era.printAndWait(
              `${target_name}涨红了脸想争辩些什么，但最终还是沉默了下去。`,
            );
            text_style.push_manual(text_style.COLORS.memory);
            await era.printAndWait(
              `『嘿嘿嘿……行，不说话就乖乖听着，反正身子比嘴实诚多了♪ 今天先从上次的功课复习起咯……♪』`,
            );
            text_style.pop_manual();
            await era.printAndWait(
              `${target_name}无处可逃，只能咬着唇再次乖乖挨上少女的调教……`,
            );
          }
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「啊……${assi_name}酱也一起来了吗……呜，好紧张……${heart(1)}」`);
          await era.printAndWait(
            `${target_name}羞得耳根通红，呼吸却陡然急促起来，显然对${assi_name}的调教满心期待。`,
          );
          text_style.push_manual(text_style.COLORS.memory);
          await era.printAndWait(`『哼哼哼……勇者大人今天的调教可不轻松哦♪』`);
          text_style.pop_manual();

          if (era.get(`talent:${assi}:76`) === 1) {
            await era.printAndWait(
              `「呜……太好了……今天……主人也要抱着我一起疼爱吗……♪」`,
            );
            await era.printAndWait(
              `${target_name}充满喜悦地靠在少女的怀里。相同的淫乱特质被激发出来了……？`,
            );
            text_style.push_manual(text_style.COLORS.memory);
            await era.printAndWait(
              `『哼哼，勇者大人的身体已经很熟练了么……♪ 真是令人满意的肉体呢……♪』`,
            );
            text_style.pop_manual();
            await era.printAndWait(
              `${assi_name}和${target_name}的舌头互相缠绕着，发出一阵淫靡的吸吮声……`,
            );
          } else {
            await era.printAndWait(
              `「啊……又要被欺负了吗……可是、可是我好喜欢被你们一起弄……♪」`,
            );
            text_style.push_manual(text_style.COLORS.memory);
            await era.printAndWait(
              `『啊啊啊……淫荡的程度还不够！以为这么简单就能获得奖赏吗！你这卑微的母狗！』`,
            );
            text_style.pop_manual();
            await era.printAndWait(
              `少女的毒舌喷吐着侮辱的话语，不停在${target_name}的脸颊上拍打着。`,
            );
            await era.printAndWait(`「呜……被这么骂，下面反而湿了……别、别停，继续骂我好不好……」`);
            text_style.push_manual(text_style.COLORS.memory);
            await era.printAndWait(`『像你这样的母狗还需要更严厉的惩罚！』`);
            text_style.pop_manual();
            await era.printAndWait(`${assi_name}眼里的虐意登时翻涌上来……`);
          }
        } else {
          await era.printAndWait(`「不、不要……别这样欺负我……」`);
          text_style.push_manual(text_style.COLORS.memory);
          await era.printAndWait(
            `『欺负？没有啊，没想到勇者大人居然也会喜欢这种调教呢♪』`,
          );
          text_style.pop_manual();
          await era.printAndWait(
            `${assi_name}发出一阵低沉的笑声，慢慢靠近${target_name}。`,
          );
          await era.printAndWait(`「不要……救、救命啊……魔王大人！」`);
          await era.printAndWait(
            `你苦笑着摇了摇头。${target_name}的脸色顿时变白了。`,
          );
          text_style.push_manual(text_style.COLORS.memory);
          await era.printAndWait(
            `『求救也没用哦，给我继续爬！你只是个到哪里都要爬着的奴隶！』`,
          );
          text_style.pop_manual();
          await era.printAndWait(
            `${target_name}已经吓得浑身发抖，可${assi_name}的调教才刚刚开场……`,
          );
        }
        return 1;
      }
    } else {
      await k2_kojo2(rand_n);
    }
  } else {
    await k2_kojo2(rand_n);
  }
}

// k2_kojo2
async function k2_kojo2(rand) {
  const { rand_n, target, target_name, player_name, sc, view } = bind_ctx(rand);

  if (era.get(`talent:${target}:9`) === 1 && game.kojo.口上开关 === 2) {
    era.drawLine();
    await era.printAndWait(`「不要不要不要……好可怕……啊啊啊啊啊啊！」`);
    await era.printAndWait(`${target_name}已经彻底崩溃了……`);
    return 1;
  } else if (
    (era.get(`mark:${target}:3`) || 0) === 3 &&
    game.kojo.口上开关 === 2
  ) {
    era.drawLine();

    if (view.chara.结婚对象 === 901) {
      await era.printAndWait(`「${sc()}真的……成了你的妻子了吗……呜……」`);
      await era.printAndWait(`${target_name}攥紧衣角低着头，显然还接受不了自己成了你妻子的事实……`);
    } else {
      await era.printAndWait(`「不对……不该是这样的……」`);
      await era.printAndWait(`${target_name}的眼神中充满了抗拒……`);
    }
    return 1;
  } else if (
    (era.get(`mark:${target}:2`) || 0) === 0 &&
    game.kojo.口上开关 === 2 &&
    ((era.get(`talent:${target}:76`) || 0) === 0) &&
    ((era.get(`talent:${target}:85`) || 0) === 0)
  ) {
    era.drawLine();

    if (era.get(`talent:${target}:317`) === 4) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「救救我……拜托了……谁来救救我……呜……」`);
      await era.printAndWait(`${target_name}脑海里浮现出故乡的恋人……`);
    } else if (view.chara.结婚对象 === 901) {
      await era.printAndWait(`「${sc()}只是被逼着……才当上你妻子的……」`);
      await era.printAndWait(`${target_name}红着眼眶小声嘀咕了一句，又怕惹你生气，赶紧把脸偏到一边……`);
    } else {
      await era.printAndWait(`「放过我吧……别过来……」`);
    }
    return 1;
  } else if (
    (era.get(`mark:${target}:2`) || 0) === 1 &&
    game.kojo.口上开关 === 2 &&
    ((era.get(`talent:${target}:76`) || 0) === 0) &&
    ((era.get(`talent:${target}:85`) || 0) === 0)
  ) {
    era.drawLine();

    if (era.get(`talent:${target}:317`) === 4) {
      await era.printAndWait(`「${sc()}再也……回不到那个人身边去了吗……呜……」`);
    } else if (view.chara.结婚对象 === 901) {
      await era.printAndWait(`「不、不要……别碰我……求你了……」`);
      await era.printAndWait(
        `${player_name}权当没听见，径直将发抖的新娘${target_name}揽进了怀里……`,
      );
    } else {
      await era.printAndWait(`「为什么……非要这样欺负我呢……」`);
    }
    return 1;
  } else if (
    (era.get(`mark:${target}:2`) || 0) === 2 &&
    game.kojo.口上开关 === 2 &&
    ((era.get(`talent:${target}:76`) || 0) === 0) &&
    ((era.get(`talent:${target}:85`) || 0) === 0)
  ) {
    era.drawLine();

    if (era.get(`talent:${target}:317`) === 4) {
      await era.printAndWait(`「啊、不行……要是被那个人知道……呜呜……」`);
      await era.printAndWait(`（又想起那个人了……可我已经回不去了……呜……）`);
      await era.printAndWait(`${target_name}推拒的手软绵绵的，连挣扎的力气都快没了……`);
    } else if (view.chara.结婚对象 === 901) {
      await era.printAndWait(
        `「嗯……以后要对我温柔一点好不好……${sc()}已经……全都是你的人了……」`,
      );
      await era.printAndWait(
        `${target_name}怯生生地仰头看你，小心翼翼地缩进了${player_name}怀里……`,
      );
    } else {
      await era.printAndWait(`「现在想想……当初当上勇者被抓来这里，说不定也没那么糟……」`);
    }
    return 1;
  } else if (
    (era.get(`mark:${target}:2`) || 0) === 3 &&
    game.kojo.口上开关 === 2 &&
    ((era.get(`talent:${target}:76`) || 0) === 0) &&
    ((era.get(`talent:${target}:85`) || 0) === 0)
  ) {
    era.drawLine();

    if (era.get(`talent:${target}:317`) === 4) {
      await era.printAndWait(`「嗯……只要别生气……我的身子，你想怎么碰都可以……」`);
      await era.printAndWait(`（对不起……${sc()}的心以前明明是属于你的……可我现在……）`);
      await era.printAndWait(
        `一想起故乡的恋人，${target_name}胸口就揪得生疼，眼泪无声滑了下来……`,
      );
    } else if (view.chara.结婚对象 === 901) {
      await era.printAndWait(`「呜……从今天起，${sc()}就真的只做你的妻子了……」`);
      await era.printAndWait(
        `${target_name}像是终于下了决心，红着眼眶怯生生地望向你……`,
      );
    } else {
      await era.printAndWait(`「今天也……我会乖乖听话的，主人……」`);
    }
    return 1;
  } else if (era.get(`talent:${target}:76`) === 1 && game.kojo.口上开关 === 2) {
    era.drawLine();

    if (view.chara.结婚对象 === 901) {
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `${target_name}撒娇般主动亲吻着${player_name}的脸颊。`,
        );
        await era.printAndWait(
          `「呜……你这个坏蛋……现在已经是${sc()}的丈夫了，不能不管我哦……${heart(1)}」`,
        );
        await era.printAndWait(
          `「好、好丢人……可人家下面想你的肉棒都想得发酸了……还有热乎乎的精液，也想喝……${heart(1)}」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `${target_name}红着脸跪趴下来，怯生生地把屁股高高翘起，像讨欢心的小狗一样朝你蹭过来。`,
        );
        await era.printAndWait(
          `「求、求你了……从哪里开始都行……快用你的大肉棒，把${sc()}狠狠欺负一顿吧${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}发着抖一刻也等不及，哭着向${player_name}讨要侵犯，腿间早已湿透，晃动的臀瓣间散出甜腻的热气……`,
        );
      } else {
        await era.printAndWait(
          `「呜……这么说好羞耻……可你不知廉耻的妻子${sc()}，下面已经空得受不了，好想要你的肉棒……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}抓紧${player_name}的袖口，呼吸发乱，眼泪汪汪地贴上来讨要疼爱。`,
        );
        await era.printAndWait(
          `「快点嘛……人家已经等不及了……想被你用肉棒塞得满满的……${heart(1)}」`,
        );
      }
    } else if (era.get(`talent:${target}:314`) === 9) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「魔、魔王大人……你现在是不是又在想色色的事了呀……」`);
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「其实……不管嘴巴、前面还是后面……${sc()}全都好喜欢被魔王大人弄……好羞人……${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}抱住${player_name}不停地撒娇……`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「本、本来该先向魔王大人行礼的……可我现在实在忍不住了嘛♪」`);
        await era.printAndWait(
          `「礼节什么的先放一边……快、快点插进来好不好${heart(1)}」`,
        );
        await era.printAndWait(
          `「哪怕等会儿会有点疼……可我还是好想要你的肉棒……${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}的翅膀高兴地扇动着……`);
      } else {
        await era.printAndWait(`${target_name}小跑着扑进你怀里，脸颊烧得发烫，死死搂着你的腰不放。`);
        await era.printAndWait(
          `「魔王大人……${sc()}下面热得受不了了……呜……${heart(1)}」`,
        );
        await era.printAndWait(`「今天要是不狠狠操我的话……人家真的要哭给你看了哦${heart(1)}」`);
        await era.printAndWait(
          `${target_name}的尾巴悄悄伸出，用力地缠住你的脚踝……`,
        );
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`${target_name}颤抖着贴到你身前，抓着你的衣襟把发烫的脸埋进你胸口。`);
        await era.printAndWait(
          `「魔王大人……对不起，${sc()}又变得好想要……已经忍不下去了……${heart(1)}」`,
        );
        await era.printAndWait(`「求你了……今天也用力把我弄坏吧，不然人家睡不着的……${heart(1)}」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `${target_name}羞得连脖颈都透出粉红，却乖乖趴在地上翘起臀部，颤着腰朝你凑近。`,
        );
        await era.printAndWait(
          `「呜……我不行了……魔王大人的小母狗${target_name}，已经湿透在等你疼爱了……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}彻底放下了矜持，像条发情的牝犬般红着眼眶哀求着你……`,
        );
      } else {
        await era.printAndWait(`「呜……身子想你想得都发疼了……好难受${heart(1)}」`);
        await era.printAndWait(`「快点……快点用力把${sc()}的小穴干到发软吧！」`);
        await era.printAndWait(
          `${target_name}眼眶早已蓄满水光，憋得浑身发抖，连腿都快站不稳了……`,
        );
      }
    }
    return 1;
  } else if (era.get(`talent:${target}:85`) === 1 && game.kojo.口上开关 === 2) {
    if (view.train.着衣状态 & 28 && view.train.上衣类型 === 209) {
      await era.printAndWait(`${target_name}穿着女仆装`);
    } else if (view.train.着衣状态 & 28 && view.train.上衣类型 === 203) {
      await era.printAndWait(`${target_name}穿着妓女服`);
    } else if (
      view.chara.特别服装类型 === 12 &&
      (view.train.着衣状态 & 28) === 0
    ) {
      await era.printAndWait(`${target_name}浑身赤裸着`);
    }

    if (view.chara.特别服装类型 === 91 && view.train.着衣状态 & 64) {
      await era.printAndWait(`${target_name}陶醉地看着手指上的戒指`);
    }

    if (view.chara.结婚对象 === 901) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「呜……能当你的妻子，每天都像在做梦一样……好幸福${heart(1)}」`);
        await era.printAndWait(`「今天也……像新婚夫妻那样，多抱抱我好不好……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}把${player_name}的手放到自己的两腿之间引导着……`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `「嗯、嗯${heart(1)} 以后也要一直、一直待在一起哦……${heart(1)}」`,
        );
        if (era.get(`talent:${target}:153`) !== 1) {
          await era.printAndWait(
            `「好想要你的精液……让${sc()}怀上你的宝宝，给你生好多好多孩子好不好${heart(1)}」`,
          );
        }
        await era.printAndWait(
          `${target_name}引导着你的手抚摸着自己的乳房和阴唇……`,
        );
      } else {
        if (era.get(`talent:${target}:153`) !== 1) {
          await era.printAndWait(
            `「心口胀得满满的……${heart(1)} 好想快点怀上你的孩子呀${heart(1)}」`,
          );
        }
        await era.printAndWait(
          `${target_name}死死揪着${player_name}的衣袖往怀里钻，生怕一松手你就会走掉。`,
        );
        await era.printAndWait(
          `「呜……${sc()}这么喜欢你……当妻子的心意，你有没有感受到呀？${heart(1)}」`,
        );
      }
    } else if (era.get(`talent:${target}:314`) === 9) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「呜……主人，你总算来找我了……${heart(1)}」`);
        await era.printAndWait(`${target_name}松了口气似的贴进你怀里，揪着你的衣角不放。`);
        await era.printAndWait(
          `「不管是心里还是身子，${sc()}全都被主人填得满满的……最喜欢你了${heart(1)}」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「主人……今天也要多疼疼我哦，不要冷落我……${heart(1)}」`);
        await era.printAndWait(`「紧紧抱着我……把我爱到骨子里好不好……${heart(1)}」`);
        if (era.get(`talent:${target}:153`) !== 1) {
          await era.printAndWait(`「好想为你生孩子……${heart(1)}」`);
        }
      } else {
        await era.printAndWait(`「主人……你来了呀，今天也要一直陪着我哦${heart(3)}」`);
        await era.printAndWait(`${target_name}露出了喜悦的笑容。`);
        await era.printAndWait(
          `「这副身子，我每天都有乖乖洗干净等你来碰呢${heart(1)}」`,
        );
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「那个……我是不是已经算是魔王大人这边的人了呀？」`);
        await era.printAndWait(`「……嗯，我不是开玩笑的，我是真的想一直留在你身边……」`);
        await era.printAndWait(
          `${target_name}耳尖通红，攥着裙角鼓起好大勇气才小声说完。`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「主、主人……今天也用力抱我吧……不要客气！」`);
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「只要你高兴，怎么揉怎么插都可以……我本来就是主人一个人的东西了……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}握住你的手放在自己乳房上用力揉动……`,
        );
      } else {
        await era.printAndWait(`「主人，我一直都在等你来……今天可以多抱我一会儿吗${heart(3)}」`);
        await era.printAndWait(`${target_name}眼角弯起来，怯生生地扯住你的袖子笑了。`);
      }
    }
    return 1;
  }
  return 0;
}

// eventend_k2：EVENTEND NORMAL 档
async function eventend_k2(rand) {
  const _t220 = era_flag.target;
  if ((era.get(`ex_talent:${_t220}:2`) || 0) !== 0) return 0;
  if (((era.get(`talent:${_t220}:220`) || 0) !== 0 || (_t220 >= 201 && _t220 <= 210) || _t220 === 100) && (era.get(`ex_talent:${_t220}:2`) || 0) === 0) return 0;

  const { target, target_name, sc } = bind_ctx(rand);

  if (game.kojo.口上开关 <= 0) {
    return 0;
  }
  if (era.get(`talent:${target}:162`) !== 1) {
    return 0;
  }

  if (era.get(`base:${target}:0`) <= 0) {
    return 0;
  }

  if (era.get(`talent:${target}:9`) === 1 && game.kojo.口上开关 === 2) {
    era.drawLine();
    await era.printAndWait(`「好可怕……不要了……嘿嘿、嘿嘿嘿……」`);
    await era.printAndWait(
      `${target_name}的口水滴答落下，嘴里还在嘀咕着什么……`,
    );
    return 1;
  } else if (
    (era.get(`mark:${target}:3`) || 0) === 3 &&
    ((era.get(`talent:${target}:85`) || 0) === 0)
  ) {
    era.drawLine();
    await era.printAndWait(`「好想死……」`);
    return 1;
  } else if (
    (era.get(`mark:${target}:2`) || 0) <= 1 &&
    ((era.get(`talent:${target}:85`) || 0) === 0)
  ) {
    era.drawLine();
    await era.printAndWait(`「呜……为什么要对我做这种事……好疼……」`);
    return 1;
  } else if (
    (era.get(`mark:${target}:2`) || 0) === 2 &&
    ((era.get(`talent:${target}:85`) || 0) === 0)
  ) {
    era.drawLine();
    await era.printAndWait(`「当什么勇者啊……早知道就不该来的……」`);
    return 1;
  } else if (
    (era.get(`mark:${target}:2`) || 0) === 3 &&
    ((era.get(`talent:${target}:85`) || 0) === 0) &&
    ((era.get(`talent:${target}:76`) || 0) === 0)
  ) {
    era.drawLine();
    await era.printAndWait(`「${sc()}本来……就是没人要的东西了吧……」`);
    return 1;
  } else if (
    era.get(`talent:${target}:76`) === 1 &&
    era.get(`base:${target}:0`) >= 500
  ) {
    era.drawLine();

    if (era.get(`talent:${target}:314`) === 9) {
      await era.printAndWait(`「呜……这就要结束了吗……人家下面还没吃饱呢……${heart(1)}」`);
    } else {
      await era.printAndWait(`「啊……才刚热起来呢，别这么快走嘛……再多弄一会儿好不好……」`);
    }
    return 1;
  } else if (
    era.get(`talent:${target}:76`) === 1 &&
    ((era.get(`base:${target}:0`) || 0) <= 500)
  ) {
    era.drawLine();

    if (era.get(`talent:${target}:314`) === 9) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「哈啊……好舒服……腿都软得合不拢了……${heart(1)}」`);
      await era.printAndWait(`${target_name}懒洋洋地摇动着尾巴……`);
    } else {
      await era.printAndWait(`「呜……真的好厉害……脑子都一片空白了……${heart(1)}」`);
    }
    return 1;
  } else if (
    era.get(`talent:${target}:85`) === 1 &&
    era.get(`base:${target}:0`) >= 500
  ) {
    era.drawLine();

    if (era.get(`talent:${target}:314`) === 9) {
      await era.printAndWait(`「啊……这就结束了吗……再多抱我一会儿好不好……」`);
    } else {
      await era.printAndWait(`「主人今天好温柔……再多留一会儿嘛……」`);
    }
    return 1;
  } else if (
    era.get(`talent:${target}:85`) === 1 &&
    ((era.get(`base:${target}:0`) || 0) <= 500)
  ) {
    era.drawLine();

    if (era.get(`talent:${target}:314`) === 9) {
      await era.printAndWait(
        `「呼……主人留下的热意把里面填得满满的……好安心……${heart(1)}」`,
      );
    } else {
      await era.printAndWait(`「被主人这样疼爱过……${sc()}什么都不怕了……」`);
      switch (era.get(`talent:${target}:300`)) {
        case 1: {
          await era.printAndWait(
            `${target_name}脸上还挂着高潮后的潮红，金色的长发被汗打湿，凌乱地贴在额角……`,
          );
          break;
        }
        case 2: {
          await era.printAndWait(
            `${target_name}脸上还挂着高潮后的潮红，栗色的长发被汗打湿，凌乱地贴在额角……`,
          );
          break;
        }
        case 3: {
          await era.printAndWait(
            `${target_name}脸上还挂着高潮后的潮红，黑色的长发被汗打湿，凌乱地贴在额角……`,
          );
          break;
        }
        case 4: {
          await era.printAndWait(
            `${target_name}脸上还挂着高潮后的潮红，红色的长发被汗打湿，凌乱地贴在额角……`,
          );
          break;
        }
        case 5: {
          await era.printAndWait(
            `${target_name}脸上还挂着高潮后的潮红，银色的长发被汗打湿，凌乱地贴在额角……`,
          );
          break;
        }
        case 6: {
          await era.printAndWait(
            `${target_name}脸上还挂着高潮后的潮红，蓝色的长发被汗打湿，凌乱地贴在额角……`,
          );
          break;
        }
        case 7: {
          await era.printAndWait(
            `${target_name}脸上还挂着高潮后的潮红，绿色的长发被汗打湿，凌乱地贴在额角……`,
          );
          break;
        }
        case 11: {
          await era.printAndWait(
            `${target_name}脸上还挂着高潮后的潮红，粉色的长发被汗打湿，凌乱地贴在额角……`,
          );
          break;
        }
        default: {
          await era.printAndWait(
            `${target_name}脸上还挂着高潮后的潮红，黑色的长发被汗打湿，凌乱地贴在额角……`,
          );
          break;
        }
      }
    }
    return 1;
  }
  return 0;
}

// kojo_message_com_2

// === Wave 3A: 女魔王三态体格分流表（female / dildo；penis 保持原分支不变） ===
const ROD_CFLAG_SLOT_K2 = {
  30: 331, 31: 332, 32: 333, 33: 334,
  69: 364, 80: 381,
  123: 360, 124: 365, 125: 361, 126: 362, 127: 363,
};

const ROD_BRANCH_K2 = {
  "30": {
    "female": {
      "first": {
        "lewd": [
          "「呜……原来主人也是女孩子呀♡手心贴上去又软又湿，好害羞，可摸起来让人停不下来呢♡」",
          "{T}耳根通红，纤细的手指怯生生却格外卖力地揉着{P}湿润的花唇。"
        ],
        "love": [
          "「主人的这里好柔软……我会轻一点、好好帮你揉舒服的，别嫌我笨手笨脚哦♡」",
          "{T}脸上泛起红晕，指腹小心翼翼地贴上{P}的花核轻轻画圈。"
        ],
        "warm": [
          "「像这样用手帮你可以吗……对不起，我手还在抖，没弄疼你吧……」",
          "{T}抿紧嘴唇，指尖轻颤着摩挲着{P}的秘处。"
        ],
        "resist": [
          "「不、不要……两个女孩子还要用手碰那里，好害羞……手一直在发抖……」",
          "{T}提心吊胆地伸出指尖，极其轻柔地碰了碰{P}湿润的褶皱。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「呜……主人的这里湿得一塌糊涂呢♡只是用手揉着，我自己下面也跟着发软了……真是丢死人了啦♡」",
            "{T}羞红着脸颊，手指揉搓花核的动作却越来越紧、越来越快。"
          ],
          [
            "「呜……再轻点几下这里可以吗？主人轻喘的样子好迷人♡」"
          ]
        ],
        "love": [
          [
            "「主人的秘处滑滑暖暖的……只要你觉得舒服，人家一直帮你揉着也可以哦♡」"
          ]
        ],
        "warm": [
          [
            "「指尖沾了好多蜜液……这样轻揉着，你是不是稍微舒服一点了？」"
          ]
        ],
        "resist": [
          [
            "「呜……手心全湿透了，别、别一直盯着我看啦……」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「呜……腰上绑着这根光滑的假阳具，用手握上去冰凉凉的好羞人♡可看着主人轻颤，人家就停不下来了♡」",
          "{T}双颊赤红，纤手拢住{P}腰间的假具上下轻搓，拉动着绑带微微晃动。"
        ],
        "love": [
          "「虽然是绑在腰上的假具，可轻轻推拉底座就能让主人舒服吧？我会很小心地伺候的♡」",
          "{T}温柔地握住假具，顺着光滑表面细细揉搓。"
        ],
        "warm": [
          "「要我用手搓弄这根硬邦邦的假具吗……对不起，我不知道该用多大力气……」",
          "{T}怯怯地抬眼确认{P}的表情，手下小心地上下滑动。"
        ],
        "resist": [
          "「不、不要……腰上绑着这种硬东西还要用手摸，好可怕……手在发抖……」",
          "{T}缩着肩膀，极其僵硬地握住冰凉假具轻推了两下。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「呜……把假具抹得亮晶晶的，每往下按一下，主人的腰就会颤一下呢♡人家好喜欢看你这样♡」",
            "{T}咬着下唇加快手速，借着假具底座反复按压{P}的秘处。"
          ],
          [
            "「呜……假具已经被我的手心捂暖了呢♡这样搓弄舒服吗？」"
          ]
        ],
        "love": [
          [
            "「绑带没有勒疼主人吧？我再轻一点推拉假具，让底座正好蹭在最舒服的地方哦♡」"
          ]
        ],
        "warm": [
          [
            "「假具滑溜溜的……这样顺着上下滑动，力道还可以吗？」"
          ]
        ],
        "resist": [
          [
            "「呜……对着假阳具一直搓，手腕好酸，可不可以停一下呀……」"
          ]
        ]
      }
    }
  },
  "32": {
    "female": {
      "first": {
        "lewd": [
          "「呜……要用人家的胸口去蹭主人的秘处吗♡好害羞，可是贴上去暖暖软软的好舒服♡」",
          "{T}羞怯地俯低身子，将柔软的双乳贴紧{P}湿润的花唇轻轻揉蹭。"
        ],
        "love": [
          "「用胸口贴着主人最娇嫩的地方……虽然脸烫得不行，但我会努力让你舒服的♡」",
          "{T}红着脸托起双乳，小心翼翼地包裹住{P}的腿心轻压。"
        ],
        "warm": [
          "「拿胸口去蹭那里……对不起，我胸口有点抖，没压得你难受吧？」",
          "{T}垂下眼帘，怯生生地用双乳贴着{P}缓缓晃动。"
        ],
        "resist": [
          "「不、不要……用胸口去蹭那种私密的地方，实在太羞人了啦……」",
          "{T}眼眶微红，缩着肩勉强俯身让双乳蹭过{P}的大腿根。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「呜……主人的蜜液全都沾在人家胸口上了♡乳尖蹭到花核的时候，连我都要发软了呢♡」",
            "{T}怯生生地加快胸口起伏，柔软的乳肉紧贴着{P}磨蹭。"
          ]
        ],
        "love": [
          [
            "「胸口贴着主人的地方一起发热……能这样亲近你，人家好开心♡」"
          ]
        ],
        "warm": [
          [
            "「胸口软软地压上去，你觉得还舒服吗？太轻的话请告诉我……」"
          ]
        ],
        "resist": [
          [
            "「呜……胸口湿答答的，好难为情，差不多可以了吧……」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「呜……把这根光滑的假阳具夹在胸口里磨蹭♡虽然有点凉，可夹紧以后心里直发痒呢♡」",
          "{T}羞红着脸合拢双乳，将{P}腰间的假具紧夹在深沟中轻轻上下滑动。"
        ],
        "love": [
          "「我用胸口帮主人把这根假具捂暖吧♡这样夹着上下动，底座那边舒服吗？」",
          "{T}小心地托稳双乳，温顺地顺着假具表面揉蹭。"
        ],
        "warm": [
          "「用胸口夹住硬邦邦的假具吗……有点硌人，不过我会努力配合你的……」",
          "{T}咬着嘴唇拢紧胸口，生涩地顺着光滑假具推拉。"
        ],
        "resist": [
          "「呜……冰凉硬硬的假物塞在胸口中间，好、好难受……轻一点呀……」",
          "{T}怯怯地缩了缩脖子，僵硬地合拢双乳应付。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「呜……假具在乳沟里滑来滑去的，带得绑带一晃一晃的♡主人舒服的话，人家再夹紧一点哦♡」",
            "{T}羞怯地加快起伏，双乳把光滑假具裹得严实。"
          ]
        ],
        "love": [
          [
            "「假具已经被胸口捂得暖呼呼的了♡这样夹着磨蹭，主人喜欢吗？」"
          ]
        ],
        "warm": [
          [
            "「滑溜溜的假具从胸口滑过，好痒……对不起，我继续认真夹好。」"
          ]
        ],
        "resist": [
          [
            "「呜……胸口都被硬假具蹭红了，别再往里顶了啦……」"
          ]
        ]
      }
    }
  },
  "33": {
    "female": {
      "first": {
        "lewd": [
          "「呜……和主人腿心贴着腿心一起磨蹭♡两处湿润完全贴在一起了，好羞人又好舒服♡」",
          "{T}双颊滚烫，怯生生地跨坐贴紧，将湿软的秘处抵住{P}的花唇轻轻研磨。"
        ],
        "love": [
          "「和主人这样毫无隔阂地贴紧……心跳得好快，我会顺着你的动作慢慢蹭的♡」",
          "{T}轻抱住{P}的肩头，温柔羞怯地摆动腰肢。"
        ],
        "warm": [
          "「两个人的腿心贴在一起磨……呀，太滑了，我腰差点撑不住……」",
          "{T}满脸通红，扶稳床面小心地前后轻蹭。"
        ],
        "resist": [
          "「不、不要……腿绞在一起磨那里，丢死人了……快放开我呀……」",
          "{T}羞得快哭出来，僵着身子被动地随对方摩擦。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「呜啊♡花核撞在一起的时候整个人都在发麻……主人，再贴紧人家一点好不好♡」",
            "{T}眼角含泪却满是沉溺，加快腰胯在{P}腿间磨蹭。"
          ]
        ],
        "love": [
          [
            "「我们的蜜液全都混在一起了呢♡就这样一直贴着主人，好安心……」"
          ]
        ],
        "warm": [
          [
            "「腿根滑得快合不拢了……慢一点蹭，人家要忍不住出声了……」"
          ]
        ],
        "resist": [
          [
            "「呜呜……别压得这么紧，腿心磨得好酸好麻……」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「呜……用湿透的大腿把这根假阳具夹住磨蹭♡圆头滑过花核的时候，人家腿都软了♡」",
          "{T}耳根赤红，并拢双腿把光滑假具夹在腿缝中前后滑动。"
        ],
        "love": [
          "「不放进去，只在腿心夹着假具蹭吗？这样人家就不会怕疼了，我会好好夹紧的♡」",
          "{T}乖巧地合拢腿根，借着蜜液润湿假具轻轻摆腰。"
        ],
        "warm": [
          "「用腿缝夹着这根硬假具……对不起，我夹得可能不够紧，没关系吗？」",
          "{T}怯怯地并紧双腿，试探着前后摩擦。"
        ],
        "resist": [
          "「呜……硬邦邦的假阳具在腿心磨来磨去，就算不进去也好可怕……」",
          "{T}紧紧咬着唇，僵硬地夹着假具挪动。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「呜……假具在腿缝里越滑越快，人家下面都湿成一片了♡主人绑带那边也舒服吗？」",
            "{T}怯生生地加快摆腰，大腿内侧紧裹着光滑假具。"
          ]
        ],
        "love": [
          [
            "「用腿心把假具裹得严严实实的♡每次蹭过去都能听见主人轻喘呢。」"
          ]
        ],
        "warm": [
          [
            "「假具沾满水之后好滑，我努力夹紧不让它跑偏……」"
          ]
        ],
        "resist": [
          [
            "「呜……圆头一直刮着娇嫩的地方，轻一点好不好……」"
          ]
        ]
      }
    }
  },
  "69": {
    "female": {
      "first": {
        "lewd": [
          "「呜……互相用唇舌舔彼此的秘处♡一边被主人舔着，一边亲口侍奉你，脑子都要融化了♡」",
          "{T}全身轻颤地伏在{P}身上，怯怯地伸出舌尖舔吻起{P}湿润的花唇。"
        ],
        "love": [
          "「下面被主人舔得好舒服……我也会努力用舌头好好回报你的，别停下来哦♡」",
          "{T}眼波湿润，温柔而认真地舔舐着{P}的花核。"
        ],
        "warm": [
          "「两个人互相舔……呀，你一舔我下面，我舌头就忍不住发抖了……」",
          "{T}紧抓着床单，努力稳住唇舌贴上{P}的秘处。"
        ],
        "resist": [
          "「不、不要用这种羞人的姿势……呜，下面被舔得好痒，我都快喘不过气了……」",
          "{T}满脸通红，手足无措地凑近{P}腿间轻舔。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡主人的舌头太温柔了……不行，人家也要更用力地吮吸主人这里才行♡」",
            "{T}在双重快意中细声呜咽，舌尖愈发急切地缠上花核。"
          ]
        ],
        "love": [
          [
            "「唔……一边被主人疼爱一边舔着主人，感觉整个人都快飘起来了♡」"
          ]
        ],
        "warm": [
          [
            "「啊……下面太敏感了，对不起，我刚才差点停下来了……」"
          ]
        ],
        "resist": [
          [
            "「呜呜……别突然舔得那么重，人家根本顾不上你这边啦……」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「呜……下面被主人舔着，嘴里还要含着假阳具♡两边同时被欺负，人家要晕过去了♡」",
          "{T}羞怯地启唇含住光滑假具，一边承受腿间舔舐一边细细吞吐。"
        ],
        "love": [
          "「唔嗯……下面好酥麻，嘴里含着主人的假具也觉得好踏实♡」",
          "{T}温顺地包裹住假具前后舔吮，喉间溢满细碎轻哼。"
        ],
        "warm": [
          "「下面被舔得直哆嗦，嘴里含着假具差点滑掉了……对不起……」",
          "{T}手忙脚乱地稳住身子，小心地张口含住冰凉假物。"
        ],
        "resist": [
          "「呜……下面在被舔，嘴里又塞着硬假具，连求饶的话都说不出来……」",
          "{T}眼角沁出泪珠，窘迫地含着假具轻颤。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡下面快被主人舔化了，嘴里也忍不住把假具含得越来越深了呢♡」",
            "{T}双颊通红，吞吐假具的动作随着腿间颤栗不断加快。"
          ]
        ],
        "love": [
          [
            "「唔……主人舔得太舒服了，我会乖乖把假具含得暖暖滑滑的♡」"
          ]
        ],
        "warm": [
          [
            "「啊……下面一抽，嘴里差点没含稳假具……我马上重新含好。」"
          ]
        ],
        "resist": [
          [
            "「呜呜……嘴里塞着硬物好难受，下面稍微轻一点舔好不好……」"
          ]
        ]
      }
    }
  },
  "80": {
    "female": {
      "first": {
        "lewd": [
          "「呜……主人按着我的头把脸埋进秘处♡好霸道，可被这样强迫着侍奉，心里反而湿透了♡」",
          "{T}乖顺地任由{P}扣紧后脑，张开温热的唇舌深埋进湿软花唇中舔舐。"
        ],
        "love": [
          "「主人不用抓得这么紧，只要你想要，人家随时都会乖乖把脸贴上来舔的♡」",
          "{T}眼波柔和，毫无抵抗地迎合着压迫，卖力用舌尖讨好。"
        ],
        "warm": [
          "「唔……按得好紧，鼻子快贴住了……我会好好舔的，稍微松一点点好吗……」",
          "{T}双手怯怯地扶住{P}大腿，努力探出舌尖细舔。"
        ],
        "resist": [
          "「唔！别、别按着我的头往那里压……喘不过气来了，放开我呀……」",
          "{T}惊慌地抓着{P}衣角，被紧紧按在腿间憋得满脸通红。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡整张脸都沾满主人的蜜液了……再按重一点也没关系，人家最喜欢这样服侍主人了♡」",
            "{T}闭眼顺从地迎着压迫，舌尖拼命往湿润深处钻。"
          ]
        ],
        "love": [
          [
            "「唔……主人的大腿夹得好紧，听见你喘得这么急，人家也好开心♡」"
          ]
        ],
        "warm": [
          [
            "「咳……压得稍微有点重，不过只要你舒服，我还能继续舔……」"
          ]
        ],
        "resist": [
          [
            "「呜呜……快憋死我了，至少留一点点缝隙让我换气呀……」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「呜……抓着我的头发把假阳具往喉咙里送♡好深好满，可只要主人喜欢，人家会忍住的♡」",
          "{T}眼角挂着泪珠却顺从地放松喉咙，任由{P}扣紧后脑顶入假具。"
        ],
        "love": [
          "「唔……假具好硬，顶得喉咙发酸，但我会努力接住不让主人失望的♡」",
          "{T}轻扶着{P}腰侧，怯生生地配合着深浅抽送。"
        ],
        "warm": [
          "「唔咳……假具顶得好深，我快呛到了……请稍微慢一点好不好……」",
          "{T}眼眶迅速泛红，强忍哽咽没有推开。"
        ],
        "resist": [
          "「唔！咳咳……别按着我的头硬塞这根硬假具，喉咙好疼，不要呀……」",
          "{T}泪水直打转，双手发抖地抵住{P}手腕。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡假具撞在喉口的时候眼泪都流出来了……主人尽管按着我的头动吧♡」",
            "{T}彻底顺从地敞开咽喉，唇角滑落银丝，眼神满是依赖。"
          ]
        ],
        "love": [
          [
            "「唔……虽然喉咙有点酸，可只要主人觉得痛快，人家就一点都不委屈♡」"
          ]
        ],
        "warm": [
          [
            "「咳嗯……我尽量配合你换气，别一下子顶到最底就行……」"
          ]
        ],
        "resist": [
          [
            "「呜呜……嘴角和喉咙都好疼，拿假阳具这样顶实在受不了了……」"
          ]
        ]
      }
    }
  },
  "123": {
    "female": {
      "first": {
        "lewd": [
          "「呜……一边用胸口蹭着主人，一边用舌尖舔花核♡两处一起侍奉，好害羞又好开心♡」",
          "{T}羞红着脸用双乳贴紧{P}大腿内侧轻揉，微微低头探出舌尖舔上敏感处。"
        ],
        "love": [
          "「胸口和舌头一起侍奉主人，希望你能觉得双倍舒服哦♡」",
          "{T}专注而温柔地压低身子，柔软双乳与灵巧舌尖一同伺候。"
        ],
        "warm": [
          "「胸口要贴着蹭，嘴里还要舔……对不起，我动作有点笨拙……」",
          "{T}双颊发烫，小心翼翼地同时用双乳和舌尖触碰。"
        ],
        "resist": [
          "「呜……胸口和嘴一起上，这么羞人的姿势实在做不来呀……」",
          "{T}紧咬嘴唇，浑身紧绷地伏低身子照做。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「呜……胸口一压、舌尖一舔，主人的腰就在发抖呢♡人家再加把劲好不好♡」",
            "{T}满眼依赖地加快配合，蜜液沾湿了唇瓣与胸口。"
          ]
        ],
        "love": [
          [
            "「胸口和嘴唇全都是主人的味道……能这样伺候你真幸福♡」"
          ]
        ],
        "warm": [
          [
            "「这样上下一起轻轻侍奉着，你是不是舒服一点了？」"
          ]
        ],
        "resist": [
          [
            "「呜……脖子好酸，胸口也湿透了，可以停下来了吗……」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「呜……用胸口夹着假阳具，再低头舔它的圆头♡好羞人，可人家越来越熟练了呢♡」",
          "{T}怯生生地托起双乳裹紧假具，微微垂首，舌尖沿着圆润顶端轻轻舔转。"
        ],
        "love": [
          "「胸口把假具捂暖，嘴里再把圆头舔得湿滑，主人的绑带那边一定很舒服吧♡」",
          "{T}乖巧地上下揉动双乳，唇瓣轻啄着假具顶端。"
        ],
        "warm": [
          "「双乳夹紧假具，再低头舔顶端……嗯，我努力不让它滑出去。」",
          "{T}小心地托稳胸口，探出舌尖轻舔光滑圆头。"
        ],
        "resist": [
          "「呜……夹着假阳具已经很害羞了，还要低头去舔它的圆头……」",
          "{T}耳垂通红，怯怯地伸舌轻碰了一下。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「呜……津液顺着假具流进乳沟里，滑滑的真好夹♡主人舒服吗♡」",
            "{T}红着脸加快起伏，红唇时不时含住顶端轻吮。"
          ]
        ],
        "love": [
          [
            "「这样又夹又舔，底座传过去的酥麻主人能感觉到吧♡」"
          ]
        ],
        "warm": [
          [
            "「沾湿以后顺滑多了，我照这样慢慢夹着舔，别急哦……」"
          ]
        ],
        "resist": [
          [
            "「呜……硬邦邦的假物夹在胸口里还得舔，好累呀……」"
          ]
        ]
      }
    }
  },
  "124": {
    "female": {
      "first": {
        "lewd": [
          "「呜……要把舌头探进主人最深的地方吗♡请放松腿根，人家会拼命舔进去的♡」",
          "{T}轻托住{P}臀侧，将唇紧贴花唇，竭力伸出舌尖往湿润深处钻探。"
        ],
        "love": [
          "「只要主人想要，哪怕要把脸埋得这么深，人家也心甘情愿♡」",
          "{T}温柔地贴紧{P}秘处，细致深入地舔弄着每一寸柔软。"
        ],
        "warm": [
          "「要舔到那么深的地方……我先吸一口气，若是换气太急请别怪我……」",
          "{T}羞红着脸埋下头，试探着将舌尖往深处送去。"
        ],
        "resist": [
          "「呜……按得这么深，脸都埋进去了……稍微松一点点让我喘气呀……」",
          "{T}浑身僵硬，被按在腿间艰难地伸舌应付。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡主人的深处又软又暖，把人家的舌头裹得紧紧的♡再多舔一会儿好不好？」",
            "{T}沉溺地埋首其间，舌尖在深处灵巧搅动。"
          ]
        ],
        "love": [
          [
            "「能用舌尖碰到主人最隐秘的地方，人家心里甜滋滋的♡」"
          ]
        ],
        "warm": [
          [
            "「唔……里面夹得好紧，我再顺着深处轻轻舔几下……」"
          ]
        ],
        "resist": [
          [
            "「咳……快喘不过气了，别一直往下按我的头呀……」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「呜……要把整根假阳具一口气吞进喉咙深处吗♡好满好胀，可人家想让主人开心♡」",
          "{T}眼角含泪却温顺地放松咽喉，一点点将光滑假具全数吞入。"
        ],
        "love": [
          "「假具好硬，顶到喉咙深处有点难受……但我会努力忍着全含进去的♡」",
          "{T}紧抓着{P}衣摆，怯生生地将假具咽至深处。"
        ],
        "warm": [
          "「整根假具都要吞下去吗……实在太硬了，请慢一点让我慢慢适应……」",
          "{T}蹙紧眉头，小心地一点点吞下冰凉假物。"
        ],
        "resist": [
          "「唔咳！这么硬的假阳具塞进喉咙会呛死的……快退出来一点呀……」",
          "{T}剧烈咳嗽了一声，眼眶通红地推着{P}腰侧。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡整根假具都吞进喉咙里了，鼻尖都贴到主人的绑带上了呢♡」",
            "{T}泪眼婆娑地抬眼望来，喉壁紧裹着光滑假具微微收放。"
          ]
        ],
        "love": [
          [
            "「咳嗯……已经习惯这份深度了，只要主人摸摸我的头，就不觉得苦了♡」"
          ]
        ],
        "warm": [
          [
            "「唔……喉咙里被顶得满满的，停一下让我换口气好不好……」"
          ]
        ],
        "resist": [
          [
            "「咳咳……硬假具顶得喉咙发疼，别每次都捅到最底呀……」"
          ]
        ]
      }
    }
  },
  "125": {
    "female": {
      "first": {
        "lewd": [
          "「呜……一边舔着主人的秘处，一边自己摸下面♡人家早就湿透了，实在忍不住了啦♡」",
          "{T}羞怯地舔吻着{P}的花唇，另一只手早已探进自己腿间飞快揉弄。"
        ],
        "love": [
          "「听着主人的轻喘，我下面也烫得受不了了……请看着我一边伺候你一边抚慰自己吧♡」",
          "{T}眼波湿润地仰望{P}，舌尖勤快侍奉的同时手指轻揉自己。"
        ],
        "warm": [
          "「还要当着你的面自己摸下面吗……太丢人了，手指一直在发抖……」",
          "{T}满脸通红，一边轻舔{P}的秘处，一边怯怯地触碰自己。"
        ],
        "resist": [
          "「呜……伺候你还不算，还要自己摸下面给你看……太欺负人了啦……」",
          "{T}羞得快哭出来，僵硬地把手指探向自己腿间。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡舔着主人的花核，自己手指也越揉越快……呜，好丢人，要一起去了啦♡」",
            "{T}呼吸急促，唇舌与手指同步加速。"
          ]
        ],
        "love": [
          [
            "「能一边侍奉主人一边感受这份酥麻，真是太幸福了♡」"
          ]
        ],
        "warm": [
          [
            "「啊……自己一揉下面，舌尖就跟着发软……对不起，我立刻继续舔。」"
          ]
        ],
        "resist": [
          [
            "「呜……别一直盯着我下面的手看啦，好害羞……」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「呜……嘴里含着主人的假阳具，手里还在自己下面揉弄♡丢死人了，可根本停不下来♡」",
          "{T}含住假具顶端细细吮吸，另一只手滑进自己腿间不停揉搓。"
        ],
        "love": [
          "「含着主人的假具时心里满满的，手也不由自主摸到下面去了♡」",
          "{T}眼含眷恋地吞吐着光滑假具，轻柔地安抚着自己发烫的秘处。"
        ],
        "warm": [
          "「一边舔假具一边自己摸下面……我怕会顾此失彼，伺候不好你……」",
          "{T}羞红着脸含住假具，手下生涩地揉着自己。"
        ],
        "resist": [
          "「呜……嘴里塞着假物还要自己摸下面，你存心看我出丑对不对……」",
          "{T}眼眶泛红，只得含着假具僵硬地动起手指。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡假具越含越湿滑，人家下面也水流不止了……主人看得开心吗♡」",
            "{T}边吞吐假具边细声轻哼，腿间水声不断。"
          ]
        ],
        "love": [
          [
            "「只要主人喜欢看，人家这样含着假具自我安慰也没关系哦♡」"
          ]
        ],
        "warm": [
          [
            "「唔……手下不小心一用力，嘴里差点把假具吐出来……对不起。」"
          ]
        ],
        "resist": [
          [
            "「呜呜……别一直盯着看呀，含着假具自慰已经够羞耻了……」"
          ]
        ]
      }
    }
  },
  "126": {
    "female": {
      "first": {
        "lewd": [
          "「呜……手指和舌头一起侍奉主人的秘处♡人家会把每一处娇嫩都照顾到的♡」",
          "{T}纤手轻揉着{P}湿润的花唇，温热的舌尖同时缠上花核轻舔。"
        ],
        "love": [
          "「手和嘴一起伺候主人，只要你舒服，人家怎么侍奉都愿意哦♡」",
          "{T}眉眼温顺，指腹轻柔按压与舌尖舔吮默契配合。"
        ],
        "warm": [
          "「手和嘴一起用吗……我会把指力放得很轻，不会弄疼你的。」",
          "{T}小心翼翼地伸手轻揉，同时俯低头用舌尖轻扫。"
        ],
        "resist": [
          "「呜……又要用手又要动嘴，人家好紧张，万一弄不好怎么办……」",
          "{T}怯怯地叹了口气，手指与舌尖略显笨拙地凑了上去。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「呜……指腹揉着花唇，舌尖再轻轻一勾，主人腰都软下来了呢♡」",
            "{T}羞怯地加快手口配合，唇角与指尖都沾满蜜液。"
          ]
        ],
        "love": [
          [
            "「手心和嘴唇全都是主人的暖意……请安心交给我吧♡」"
          ]
        ],
        "warm": [
          [
            "「手和舌头这样轻轻配合着，你觉得舒服吗？」"
          ]
        ],
        "resist": [
          [
            "「呜……手都沾湿了，这样认真伺候总可以了吧……」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「呜……手握着假阳具搓弄，嘴里再含住圆头舔吮♡手口一起动起来好有意思呢♡」",
          "{T}小手拢住假具下半段上下滑动，红唇顺势裹住圆润顶端细舔。"
        ],
        "love": [
          "「手和嘴一起伺候这根假具，底座传给主人的酥麻会更清楚吧♡」",
          "{T}温柔地握紧假具轻晃，舌尖耐心地沿着圆头画圈。"
        ],
        "warm": [
          "「用手握住假具再舔前端……嗯，这样手稳住了确实好舔一些。」",
          "{T}稳住假具根部轻轻推拉，同时低头润湿顶端。"
        ],
        "resist": [
          "「呜……对着一根假阳具还要手口并用，实在太羞人了……」",
          "{T}低垂着眼帘，握住光滑假具勉强低头轻舔。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「呜……手掌往下按，嘴唇再紧含住圆头往外一吮♡主人的绑带都在颤呢♡」",
            "{T}手口默契交替，把光滑假具伺候得水亮发滑。"
          ]
        ],
        "love": [
          [
            "「这样手口并用地服侍着，主人脸颊都红了呢♡我再多伺候一会儿。」"
          ]
        ],
        "warm": [
          [
            "「稳住底座慢慢来，听见你呼吸变急了呢……」"
          ]
        ],
        "resist": [
          [
            "「呜……手腕好酸，假具又滑溜溜的，别催我加快啦……」"
          ]
        ]
      }
    }
  },
  "127": {
    "female": {
      "first": {
        "lewd": [
          "「呜……要人家双唇贴紧了用力吮吸主人的花核吗♡好害羞，可人家会拼命吸紧的♡」",
          "{T}双唇严密贴合在{P}秘处，凹陷双颊发出细碎水声，用力吮吸起来。"
        ],
        "love": [
          "「我会把力道放稳，用双唇把主人的蜜液全数吸吮干净哦♡」",
          "{T}柔情地吻紧{P}秘处，双唇带着绵长的吸力缓缓吮动。"
        ],
        "warm": [
          "「吸得这么用力，会不会让你觉得太刺激呀……若是难受请拍拍我。」",
          "{T}屏住呼吸贴紧双唇，小心地加重力道吮吸。"
        ],
        "resist": [
          "「呜……吸出这么响的水声，丢死人了啦……」",
          "{T}涨红了脸，勉强收紧双颊贴着秘处吸吮了一下。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡每用力吸一口，主人腿根就会紧绷一下呢……蜜液好甜♡」",
            "{T}双颊微陷地持续吮吸，把{P}侍奉得浑身轻颤。"
          ]
        ],
        "love": [
          [
            "「只要主人觉得舒服，人家就这样一直紧贴着你吮吸哦♡」"
          ]
        ],
        "warm": [
          [
            "「吸得你腰都抬起来了……要不要我稍微放轻一点点？」"
          ]
        ],
        "resist": [
          [
            "「呜……嘴唇都吸麻了，可不可以休息一下呀……」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「呜……双颊陷下去用力吮吸这根假阳具♡连腰间绑带都被我拉紧了呢♡」",
          "{T}紧含住光滑假具，双颊深陷地往外用力吮拉，牵动底座贴紧{P}的秘处。"
        ],
        "love": [
          "「用力吸紧这根假具的话，底座就会更贴合主人吧？人家会卖力吸的♡」",
          "{T}温顺地收紧唇肉裹住假具，发出清脆的吸吮声。"
        ],
        "warm": [
          "「对着假具用力吸……脸颊好酸，不过好像真的能带动底座晃动。」",
          "{T}抿紧嘴唇裹住假具，认真地往里吸气牵动。"
        ],
        "resist": [
          "「呜……对着冰凉的假阳具拼命吸，腮帮子都快抽筋了……」",
          "{T}满脸委屈，勉强紧抿双唇对着假具吮吸了两口。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡用力吸紧再缓缓拔出，底座是不是正好压在主人最敏感的地方了♡」",
            "{T}努力鼓起吸力吞吐假具，眼底满是羞怯的讨好。"
          ]
        ],
        "love": [
          [
            "「看主人眯起眼睛的样子，就知道人家这力道刚刚好♡」"
          ]
        ],
        "warm": [
          [
            "「唔……嘴角都沾满水渍了，底座传过去的劲道还够吗？」"
          ]
        ],
        "resist": [
          [
            "「咳……脸颊实在酸得厉害，对着假具吸成这样也该够了吧……」"
          ]
        ]
      }
    }
  }
};

async function speak_rod_branch_K2(com, rod, target, target_name, player_name, rand_n, mark_first_played) {
  const entry = ROD_BRANCH_K2[com] && ROD_BRANCH_K2[com][rod];
  if (!entry) return 0;
  const slot = ROD_CFLAG_SLOT_K2[com];
  const state = (era.get(`cflag:${target}:${slot}`) || 0);
  const lewd = (era.get(`talent:${target}:76`) || 0) === 1;
  const love = (era.get(`talent:${target}:85`) || 0) === 1;
  const serve = (era.get(`abl:${target}:16`) || 0);
  const mark2 = (era.get(`mark:${target}:2`) || 0);
  const tierKey = lewd ? 'lewd' : love ? 'love' : (serve >= 3 || mark2 >= 2) ? 'warm' : 'resist';
  const tierNum = lewd ? 5 : love ? 4 : (serve >= 3 || mark2 >= 2) ? 3 : 2;
  const fmt = (s) => s.replace(/\{T\}/g, target_name).replace(/\{P\}/g, player_name);
  if (state === 0) {
    if (typeof mark_first_played === 'function') mark_first_played();
    const lines = entry.first[tierKey] || entry.first.resist;
    for (const line of lines) {
      await era.printAndWait(fmt(line));
    }
    era.set(`cflag:${target}:${slot}`, 1);
    return 0;
  }
  if (state < tierNum || (era.get('flag:7') || 0) === 2) {
    const pool = entry.repeat[tierKey] || entry.repeat.resist;
    const chosen = Array.isArray(pool[0]) ? pool[rand_n(pool.length)] : pool;
    for (const line of chosen) {
      await era.printAndWait(fmt(line));
    }
    era.set(`cflag:${target}:${slot}`, tierNum);
  }
  return 0;
}

async function kojo_message_com_2(rand) {
  const {
    rand_n,
    target,
    target_name,
    player_name,
    master_name,
    sc,
    scf,
    kojo,
  } = bind_ctx(rand);
  // 延迟读取：主启动图的 COM80–90 注册仍仅由 com-hardcore 自己负责；本模块
  // 只在 COM 口上读穿环位图。顶层 require 会让 main-loop 漏装时模块仍被间接
  // 拉进来，#274/#282 接入锁与 M1249 一起失明（#233 全量变异抓到）。
  const { piercing_state } = require('#/system/train/com-hardcore');
  let P = piercing_state.p;

  if (era.get(`tequip:${target}:55`)) {
    await colosseum_kojo_2(rand_n);
    return 0;
  }

  // 助手が調教した時に口上をスキップする
  // 【2026-10-19 放行 COM47】拘束衣「穿上」路径的门要助手在场
  // （`com-sm.js:1819-1837`：`assiplay !== 0 && assi >= 1`），若在此一律早退，
  // 本函数 47 分支的「刚穿上」一支永远够不着。只对 47 放行，其余指令照旧静默。
  // （同款热修参 `kojo-k4-stoic.js:568-572`。）
  // 【2026-10-20 放行 COM60/65/66/68/71】这五条由**助手本人**执行：它们的 able
  // 全部要求 `player === assi`（`com-assistant.js` 的 able60:780 / able65:923 /
  // able66:943 / able68:958 / able71:1013）⇒ 执行时 ASSIPLAY **恒为 1**，
  // 若在此一律早退，`kojo_newplay_2` 给它们写的专属口上永远够不着。
  // 正文**没有**这五条的 `selectcom` 分支（全文件 0 处），且 `kojo_newplay_2`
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

  if (era.get(`tequip:${target}:45`) && era_flag.selectcom !== 45) {
    return 0;
  }

  if (game.train.失神) {
    return 0;
  }

  if (era.get(`talent:${target}:9`) === 1) {
    return 0;
  }

  if (era.get(`tequip:${target}:89`) && (typeof selectcom !== "undefined" ? selectcom : era_flag.selectcom) != 89) {
    return 0;
  }

  // 【放行触手系 101-109】照 K4 的热修同款（`kojo-k4-stoic.js:568-570`）：
  // 触手系只在 TEQUIP:90 生效时才点得到（`com-tentacle.js` 的 able101-109 全判
  // `tequip:90`），若在此一律早退，正文里的 102-109 分支永远够不着。
  // 【2026-10-20 放行 COM100】召唤/解除触手本体会置/清 `tequip:90`
  // （`com-tentacle.js:267-289` 的 `com100`）⇒ **召唤成功那一次** `tequip:90`
  // 已经置位，若这里从 101 才放行，`kojo_newplay_2` 里 COM100 那支
  // （台词写的是「缠上脚踝的触手」＝刚召唤）永远够不着。
  // 100 在正文**无** `selectcom` 分支（全文件 0 处）⇒ 放行不会重复出词。
  if (
    era.get(`tequip:${target}:90`) &&
    !((era_flag.selectcom >= 100 && era_flag.selectcom <= 109) || era_flag.selectcom == 208)
  ) {
    return 0;
  }

  // —— 本项目新增 play（COM136–159）的 K2 专属口上 ——
  // 在头部检查之后、各指令分支之前。命中即出词并返回；不命中流程继续。
  if (await kojo_newplay_2(rand_n)) {
    return 0;
  }

  // —— 原版指令的口上加厚层（K2 正文与 newplay 均未覆盖的指令；命中即接管）——
  if (await kojo_thicken_2(rand_n)) {
    return 0;
  }

  if (era_flag.selectcom === 0) {
    if (kojo.爱抚 === 0) {
      mark_first_played();
      if ((era.get(`mark:${target}:2`) || 0) >= 2) {
        await era.printAndWait(`「不要……这样真的不行……可我、我动不了……」`);
      } else {
        await era.printAndWait(`「呀啊！别碰我……不要这样，快放开我！」`);
      }
      // CFLAG:301  = 1（变量语义：CFLAG 族，301）
      kojo.爱抚 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.爱抚 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「呜嗯${heart(1)}……好羞人……再、再用力揉我好不好……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}红着脸发着抖，身子却诚惶诚恐又急切地往${player_name}掌心凑……`,
        );
        // CFLAG:301  = 6（变量语义：CFLAG 族，301）
        kojo.爱抚 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.爱抚 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呼……呜……主人摸得好舒服……别把手拿开嘛……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}揪着${player_name}的袖角，一边软着腰挨抚摸，一边小声撒娇……`,
        );
        // CFLAG:301  = 5（变量语义：CFLAG 族，301）
        kojo.爱抚 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.爱抚 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜……别、别生气……再重一点我也能忍住的……啊！」`);
        // CFLAG:301  = 4（变量语义：CFLAG 族，301）
        kojo.爱抚 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 2 &&
        (kojo.爱抚 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「不、不可以……摸那里不行……呜！」`);
        // CFLAG:301  = 3（变量语义：CFLAG 族，301）
        kojo.爱抚 = 3;
      } else if (
        (era.get(`mark:${target}:2`) || 0) <= 1 &&
        (kojo.爱抚 <= 1 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「身子麻麻的……啊、好奇怪……别摸了！」`);
        // CFLAG:301  = 2（变量语义：CFLAG 族，301）
        kojo.爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 1) {
    if (kojo.舔阴 === 0 && allow_legacy_resist_first(target)) {
      if (era.get(`talent:${target}:0`) === 1) {
        await era.printAndWait(`「不要！那里……那里很脏的！别用嘴碰！」`);
        await era.printAndWait(`${target_name}吓得死死并拢双腿，抗拒着你凑近腿间……`);
      } else {
        await era.printAndWait(`「呀啊……为什么连那种地方也要舔……不要！」`);
      }
      // CFLAG:302  = 1（变量语义：CFLAG 族，302）
      kojo.舔阴 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.舔阴 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜、别停下来${heart(1)} 好羞耻可好舒服……把舌头也伸进去好不好……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}颤抖着按住${player_name}的头顶不肯松手，腰肢自己往上凑去……`,
        );
        // CFLAG:302  = 5（变量语义：CFLAG 族，302）
        kojo.舔阴 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.舔阴 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呜……主人的舌头好烫……别停下来，再多舔我一会儿嘛……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}羞得直往床单里缩，腰却顺着${player_name}的动作抬起，贪恋着那阵湿热……`,
        );
        // CFLAG:302  = 4（变量语义：CFLAG 族，302）
        kojo.舔阴 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.舔阴 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啊……不、不敢乱动……可被这样舔着，下面软得受不了……」`);
        await era.printAndWait(`${target_name}捂着通红的脸，死命忍着想往上挺腰的冲动……`);
        // CFLAG:302  = 3（变量语义：CFLAG 族，302）
        kojo.舔阴 = 3;
      } else if (kojo.舔阴 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不要……别拨开那里……会被看光的呀！」`);
        // CFLAG:302  = 2（变量语义：CFLAG 族，302）
        kojo.舔阴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 2) {
    if (kojo.肛门爱抚 === 0) {
      mark_first_played();
      const k2_m3 = era.get(`mark:${target}:3`) || 0;
      const k2_m2 = era.get(`mark:${target}:2`) || 0;
      const k2_married =
        (era.get(`cflag:${target}:609`) || 0) !== 0 ||
        (era.get(`talent:${target}:157`) || 0) !== 0;
      if (era.get(`talent:${target}:76`) === 1 && k2_m3 < 2) {
        await era.printAndWait(
          `「那、那个……前面已经被你弄得这么敏感了，现在连后面也要碰吗……好丢人，可我会乖乖放松的，你轻点伸进来好不好${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}羞得耳根通红，却发着抖抬起腰身，把紧绷的后庭主动迎上你的指尖。`,
        );
      } else if (
        (era.get(`talent:${target}:85`) === 1 || k2_married) &&
        k2_m3 < 2
      ) {
        await era.printAndWait(
          `「连、连后面也要碰吗……那里我从没让别人碰过，心里慌得直跳……可如果是主人的话，我不会躲开的。」`,
        );
        await era.printAndWait(
          `${target_name}睫毛轻颤，攥紧了床单却没有退缩，只怯生生地回过头看你。`,
        );
        await era.printAndWait(
          `「对不起，我还是忍不住发抖……主人慢慢来好不好，要是疼，我会小声告诉你的${heart(1)}」`,
        );
      } else if (k2_m2 >= 2 && k2_m3 < 2) {
        await era.printAndWait(
          `「等、等一下……手指怎么往后面去了……那里太丢人了，求你慢一点……」`,
        );
        await era.printAndWait(
          `${target_name}声音里带着哭腔与羞怯，紧绷的肩背抖个不停，却终究没敢推开你的手。`,
        );
      } else if (has_body_gap(target, 2)) {
        await era.printAndWait(
          `「前面已经被你欺负得浑身发软了……怎么连后面也不放过……那里我什么都不懂，求你别碰……」`,
        );
        await era.printAndWait(
          `${target_name}本已被先前的碰触撩得呼吸紊乱，指尖一抵上陌生的后庭，整个人立刻惊慌地绷直了脊背。`,
        );
      } else {
        await era.printAndWait(`「不要！别碰那里！那里很脏的，放开我！」`);
      }
      // CFLAG:TARGET:303  = 1（变量语义：CFLAG 族，TARGET:303）
      kojo.肛门爱抚 = 1;
      return 0;
    } else {
      P =
        (era.get(`palam:${target}:3`) || 0) +
        (era.get(`delta:${target}:3`) || 0);

      if (
        era.get(`talent:${target}:76`) === 1 &&
        P >= PALAMLV[2] &&
        (kojo.肛门爱抚 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜啊${heart(1)} 屁股里面……怎么这么烫${heart(1)} 连后面也被你弄得停不下来了${heart(1)}」`,
        );
        await era.printAndWait(
          `指尖刚探进后穴，${target_name}便红着脸发出一声又羞又甜的呜咽。`,
        );
        await era.printAndWait(`「呜……不行了……再往里搅一下，人家真的要忍不住了……${heart(1)}」`);
        // CFLAG:303  = 7（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        P < PALAMLV[2] &&
        (kojo.肛门爱抚 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「咿呀……有、有点紧……可我能忍住，别抽出去好不好${heart(1)}」`);
        await era.printAndWait(
          `${target_name}的后穴还没完全湿润，你缓缓探入指尖时，${target_name}咬着唇忍痛迎合。`,
        );
        await era.printAndWait(`「呜……再深一点……人家还想要更多……${heart(1)}」`);
        // CFLAG:303  = 6（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        P >= PALAMLV[2] &&
        (kojo.肛门爱抚 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啊……主人的手指进到后面了……好羞人，可、可是又往深处去了……」`);
        await era.printAndWait(`${target_name}的后穴紧绞着你的指节，一边发抖一边细细尝着那股异样的麻意……`);
        // CFLAG:303  = 5（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        P < PALAMLV[2] &&
        (kojo.肛门爱抚 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嗯……主人的手指好温柔……连后面都不觉得可怕了……」`,
        );
        // CFLAG:303  = 4（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 4;
      } else if (
        P >= PALAMLV[2] &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.肛门爱抚 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜啊……屁股里面麻麻的……明明该讨厌的，怎么这么舒服……」`);
        // CFLAG:303  = 3（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 3;
      } else if (kojo.首次耻情Lv2 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「不要……那里不行，屁股怪怪的……好难受……」`);
        // CFLAG:303  = 2（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 3) {
    if (kojo.自慰 === 0 && allow_legacy_resist_first(target)) {
      await era.printAndWait(`「求、求你别看……别盯着我看……太丢人了……」`);
      // CFLAG:TARGET:304  = 1（变量语义：CFLAG 族，TARGET:304）
      kojo.自慰 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`talent:${target}:0`) === 1 &&
        (kojo.自慰 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜啊……对不起……魔王大人，别这样盯着我嘛……${heart(1)}」`,
        );
        await era.printAndWait(`「${sc()}明明还是处女……怎么自己摸着就湿成这样了……」`);
        await era.printAndWait(`「呜……下面发烫得停不下来……快帮帮我嘛${heart(3)}」`);
        await era.printAndWait(
          `${target_name}羞得眼泪直打转，却仍颤抖着挺起腰，把尚未破瓜的花穴展露在${player_name}眼前……`,
        );
        // CFLAG:304  = 9（变量语义：CFLAG 族，304）
        kojo.自慰 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:31`) || 0) >= 3 &&
        (kojo.自慰 <= 7 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「啊${heart(1)} 指头……自己滑进里面去了……好羞人${heart(1)}」`,
          );
          await era.printAndWait(
            `「呜……不行了${heart(1)} 下面又酸又胀……好难受${heart(1)}」`,
          );
          await era.printAndWait(
            `「明明丢人得想钻地缝……可手根本停不下来……${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「呜……这样搓着${heart(1)} 怎么越弄越想要了……还不够${heart(1)}」`,
          );
          await era.printAndWait(
            `${maybe_opener('profile', target, 0.15)}「啊啊……水全涌出来了……把手指都弄湿了，停不下来了${heart(1)}」`,
          );
          await era.printAndWait(
            `「可、可光用手指还是好空虚${heart(1)} 我更想要魔王大人的肉棒……${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}静静瞧着满脸潮红的${target_name}哭着加快了指尖动作……`,
          );
        } else {
          await era.printAndWait(
            `「呜${heart(1)} 魔王大人……一直这么盯着人家自慰，好坏呀……${heart(1)}」`,
          );
          await era.printAndWait(
            `「其实……我每天晚上躲在被子里都在自己摸${heart(1)} 只要一想到魔王大人，下面就会湿……${heart(1)}」`,
          );
          await era.printAndWait(
            `「好羞耻……可被魔王大人看着，${target_name}反倒越摸越有感觉了……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被翻涌的快感逼得红了眼眶，边发抖边把藏在心底的羞耻话全抖了出来……`,
          );
        }
        // CFLAG:304  = 8（变量语义：CFLAG 族，304）
        kojo.自慰 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:31`) || 0) < 3 &&
        (kojo.自慰 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「呜啊${heart(1)} 明明害羞得要命……被你盯着反而更有感觉了……${target_name}是不是坏掉了${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「哈啊${heart(1)} 不行了……手指都捅到最里面去了……好烫${heart(1)}」`,
          );
          await era.printAndWait(`${target_name}激烈地用两手一起开始自慰……`);
        }
        // CFLAG:304  = 7（变量语义：CFLAG 族，304）
        kojo.自慰 = 7;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`talent:${target}:0`) === 1 &&
        (kojo.自慰 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜……自己摸根本不够嘛……主人快点来，把我的第一次收走好不好……」`,
        );
        await era.printAndWait(`${target_name}用手指拨开小穴引诱着你……`);
        // CFLAG:304  = 6（变量语义：CFLAG 族，304）
        kojo.自慰 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:31`) || 0) >= 3 &&
        (kojo.自慰 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「呜……主人喜欢看我这样摸吗……还是、还是再快一点比较好？」`,
          );
          await era.printAndWait(
            `${target_name}的小穴里流出了爱液，手指的动作更加激烈了……`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「啊……要来了……主人别移开眼，快看看${sc()}，我快受不了了！${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}忍耐着可还是无法抑制地发出了快乐的喘息声……`,
          );
        } else {
          await era.printAndWait(
            `「嗯……要去了！下面已经湿得一塌糊涂……脑子都热糊涂了……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}难耐地揉着湿透的腿间，眼眶发红地仰起脸望向你……`,
          );
        }
        // CFLAG:304  = 5（变量语义：CFLAG 族，304）
        kojo.自慰 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:31`) || 0) < 3 &&
        (kojo.自慰 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「啊……好羞人……可只要主人看着我，下面就好舒服${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「呜……不行了，脑子嗡嗡响，整个人都要变得奇怪了……${heart(1)}」`,
          );
        }
        // CFLAG:304  = 4（变量语义：CFLAG 族，304）
        kojo.自慰 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (era.get(`abl:${target}:31`) || 0) >= 1 &&
        (kojo.自慰 <= 2 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「呜……别、别生气，我照做了……${sc()}下面已经全湿了……」`);
        } else {
          await era.printAndWait(`「呜……明明只是自己摸……为什么会这么有感觉……」`);
        }
        // CFLAG:304  = 3（变量语义：CFLAG 族，304）
        kojo.自慰 = 3;
      } else if (kojo.自慰 <= 1 || game.kojo.口上开关 === 2) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「不要……别这样看着我……好丢人……呜啊！」`);
        } else {
          await era.printAndWait(`「不、不行！求你转过头去……别看那里……」`);
        }
        // CFLAG:304  = 2（变量语义：CFLAG 族，304）
        kojo.自慰 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 5) {
    if (kojo.胸爱抚 === 0) {
      mark_first_played();
      if (
        era.get(`talent:${target}:130`) === 1 &&
        era.get(`palam:${target}:5`) > PALAMLV[3] &&
        ((era.get(`tequip:${target}:16`) || 0) === 0) &&
        ((era.get(`tequip:${target}:15`) || 0) === 0)
      ) {
        if (
          era.get(`talent:${target}:85`) === 1 ||
          era.get(`talent:${target}:76`) === 1
        ) {
          await era.printAndWait(
            `「呀啊……再这么揉胸口的话${heart(1)} 奶水又要漏出来了${heart(1)}」`,
          );
          await era.printAndWait(`「呜啊${heart(1)} 憋不住了……奶水真的流出来了！」`);
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呜……奶水又要漏出来了……别、别捏那么重……」`);
          await era.printAndWait(
            `「不要……好胀好羞人……求你轻一点……」`,
          );
        }
      } else {
        if (
          era.get(`talent:${target}:85`) === 1 ||
          era.get(`talent:${target}:76`) === 1
        ) {
          await era.printAndWait(
            `「啊……好舒服……主人想怎么揉都可以，这里本来就是只给你碰的……${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`「别、别摸那里……好痒……怪难受的，放手呀！」`);
        }
      }
      // CFLAG:TARGET:306  = 1（变量语义：CFLAG 族，TARGET:306）
      kojo.胸爱抚 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:130`) === 1 &&
        era.get(`palam:${target}:5`) > PALAMLV[3] &&
        ((era.get(`tequip:${target}:16`) || 0) === 0) &&
        ((era.get(`tequip:${target}:15`) || 0) === 0)
      ) {
        if (
          era.get(`talent:${target}:76`) === 1 &&
          (kojo.胸爱抚 <= 4 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(
            `「呜啊${heart(1)} 好羞耻……可里面还胀着好多奶水……主人帮我吸出来好不好${heart(1)}」`,
          );
          await era.printAndWait(
            `「又涌出来了……胸口麻得受不了，全都溢出来了……${heart(1)}」`,
          );
          // CFLAG:306  = 5（变量语义：CFLAG 族，306）
          kojo.胸爱抚 = 5;
        } else if (
          era.get(`talent:${target}:85`) === 1 &&
          (kojo.胸爱抚 <= 3 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(
            `「主人吸得好用力${heart(1)} 奶水全被勾出来了……呜${heart(1)}」`,
          );
          await era.printAndWait(
            `${maybe_opener('lashes', target, 0.15)}「啊${heart(1)} 只要主人喜欢……全都喝光也没关系……呜，好痒${heart(1)}」`,
          );
          // CFLAG:306  = 4（变量语义：CFLAG 族，306）
          kojo.胸爱抚 = 4;
        } else if (
          (era.get(`abl:${target}:1`) || 0) >= 3 &&
          (kojo.胸爱抚 <= 2 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(
            `「呜啊……怎么光揉胸口就受不了了……脑子发晕了……♪」`,
          );
          await era.printAndWait(`「奶水喷出来了……好丢人，可、可是好舒服……」`);
          // CFLAG:306  = 3（变量语义：CFLAG 族，306）
          kojo.胸爱抚 = 3;
        } else if (kojo.胸爱抚 <= 1 || game.kojo.口上开关 === 2) {
          await era.printAndWait(`「呜……胸口好胀……你要揉的话，轻一点好不好……」`);
          await era.printAndWait(
            `「别、别再挤了……奶水溅出来好丢人……」`,
          );
          // CFLAG:306  = 2（变量语义：CFLAG 族，306）
          kojo.胸爱抚 = 2;
        }
      } else {
        if (
          era.get(`talent:${target}:76`) === 1 &&
          (kojo.胸爱抚 <= 4 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(`「呀啊……手指凉凉的，一捏上来胸口就发麻……${heart(1)}」`);
          await era.printAndWait(`「呜……乳头都硬得发酸了……再用力揉一揉嘛……${heart(1)}」`);
          // CFLAG:306  = 5（变量语义：CFLAG 族，306）
          kojo.胸爱抚 = 5;
        } else if (
          era.get(`talent:${target}:85`) === 1 &&
          (kojo.胸爱抚 <= 3 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(
            `「嗯……主人手心好暖……揉得人家浑身都软了……${heart(1)}」`,
          );
          await era.printAndWait(`${target_name}发出了愉悦的喘息声……`);
          // CFLAG:306  = 4（变量语义：CFLAG 族，306）
          kojo.胸爱抚 = 4;
        } else if (
          (era.get(`abl:${target}:1`) || 0) >= 3 &&
          (kojo.胸爱抚 <= 2 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「呜……胸口麻麻的……明明不该这样的，怎么有感觉了……」`);
          // CFLAG:306  = 3（变量语义：CFLAG 族，306）
          kojo.胸爱抚 = 3;
        } else if (kojo.胸爱抚 <= 1 || game.kojo.口上开关 === 2) {
          await era.printAndWait(`「不、不要碰那里……好可怕……拜托放开我……」`);
          // CFLAG:306  = 2（变量语义：CFLAG 族，306）
          kojo.胸爱抚 = 2;
        }
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 6) {
    if (kojo.接吻 === 0 && game.train.初吻与自我口上) {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era_flag.assiplay === 0 &&
        ((era.get(`tequip:${target}:89`) || 0) === 0) &&
        ((era.get(`tequip:${target}:90`) || 0) === 0)
      ) {
        await era.printAndWait(
          `${player_name}刚把${target_name}揽进怀里，她就红着脸踮起脚尖，羞怯又急切地把唇凑了上来。`,
        );
        await era.printAndWait(`「呜……魔王大人想怎么亲我都可以……${heart(1)}」`);
        await era.printAndWait(`${target_name}可爱地闭上了眼睛，献出了初吻。`);
        await era.printAndWait(
          `「呼……那个${heart(1)} 刚才的，其实是${sc()}的初吻哦……${heart(1)}」`,
        );
        await era.printAndWait(
          `「呜……才亲了一下，身子就热起来了……还要更多嘛${heart(1)}」`,
        );

        if (era.get(`talent:${target}:317`) === 4) {
          await era.printAndWait(
            `${target_name}脸上透着沉醉的红晕，早已把故乡的恋人抛到了九霄云外……`,
          );
        }
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era_flag.assiplay === 0 &&
        ((era.get(`tequip:${target}:89`) || 0) === 0) &&
        ((era.get(`tequip:${target}:90`) || 0) === 0)
      ) {
        if (era.get(`talent:${target}:317`) === 4) {
          await era.printAndWait(
            `「啊……能把初吻交给主人，${sc()}真的好开心……别嫌我笨拙哦……」`,
          );
          await era.printAndWait(
            `（对不起……可${sc()}的初吻和整颗心，都已经交给主人了……${heart(1)}）`,
          );
          await era.printAndWait(
            `${target_name}一边流着泪和你接吻，一边在脑海中向远方的恋人道歉着。`,
          );
          await era.printAndWait(
            `「呜……好暖和，好喜欢${heart(1)} 不要松开我，再多亲一会儿嘛${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「呜……一直留着的初吻，能交给主人真是太好了……我很紧张，你轻一点哦……」`,
          );
          await era.printAndWait(
            `${target_name}一边热情地回吻一边流下了欢喜的泪水……`,
          );
          await era.printAndWait(`略显笨拙的嘴唇反而让你兴奋起来了……`);
          await era.printAndWait(
            `「嗯……心跳得好快${heart(1)} 主人，再多亲我几下好不好${heart(1)}」`,
          );
        }
      } else if (has_body_gap(target, 6)) {
        await era.printAndWait(
          `「别、别亲过来……身子已经被你欺负得没力气了，连一直留着的初吻也要抢走吗……求你放开我……」`,
        );
        await era.printAndWait(
          `${target_name}眼眶泛红，抵在你胸前的双手却因先前的触碰而绵软无力，终究没能推开你。`,
        );
      } else {
        await era.printAndWait(`「唔唔……不要……不要啊……」`);
        await era.printAndWait(
          `${target_name}一边被你吻着一边流下了悲伤的泪水……`,
        );

        if (era.get(`talent:${target}:317`) === 4) {
          await era.printAndWait(`「对不起……我没能守住……对不起……！」`);
          await era.printAndWait(`${target_name}想起故乡的恋人，哭出声了……`);
        }
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      kojo.接吻 = 1;
      return 0;
    } else if (kojo.接吻 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「唔嗯……啾……只要魔王大人想亲，多少次都可以……${heart(3)}」`,
        );
        await era.printAndWait(
          `${target_name}红着脸发着抖，一次又一次主动凑上来吻住你的唇。`,
        );
        await era.printAndWait(`「哈啊……嘴巴里全是你的味道……头好晕，还想再亲……${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「呜……对不起，初吻没能留给主人……你不会生我的气吧……」`);
      } else if (has_body_gap(target, 6)) {
        await era.printAndWait(
          `「别、别突然凑这么近……身子本来就软得使不上劲了，还要连嘴唇一起堵住吗……我快喘不过气了……」`,
        );
        await era.printAndWait(
          `${target_name}委屈地偏过头想躲，却还是被你轻易捧住脸颊吻了上去。`,
        );
      } else {
        await era.printAndWait(`「不要……别碰我的嘴……唔呀！」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      kojo.接吻 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.接吻 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……啾……舌头伸进来也可以……别松开我嘛${heart(3)}」`,
        );
        await era.printAndWait(
          `${target_name}踮着脚死死攥住你的前襟，急切地反复索吻，呼吸都乱了拍。`,
        );
        await era.printAndWait(
          `「哈啊${heart(1)} 嘴唇麻麻的……再多亲几下，把我亲到喘不过气好不好……${heart(1)}」`,
        );
        // CFLAG:307  = 5（变量语义：CFLAG 族，307）
        kojo.接吻 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.接吻 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「主人……被你亲着好安心……想亲多少次都可以哦……${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}高兴地与你接吻了……`);
        // CFLAG:307  = 4（变量语义：CFLAG 族，307）
        kojo.接吻 = 4;
      } else if (
        (era.get(`abl:${target}:10`) || 0) >= 2 &&
        (kojo.接吻 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「只要主人不生气……亲哪里都可以……」`);
        // CFLAG:307  = 3（变量语义：CFLAG 族，307）
        kojo.接吻 = 3;
      } else if (kojo.接吻 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……别亲得这么用力……喘不过气了……」`);
        // CFLAG:307  = 2（变量语义：CFLAG 族，307）
        kojo.接吻 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 169（自己扒开后穴，CFLAG:340）
  if (era_flag.selectcom === 169) {
    if (kojo.自己扒开后穴 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「人家的……后面……也要看吗……？那……就好好地……看个够吧${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}羞得连耳朵都红了，还是把后穴自己掰了开来……`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「啊……后面吗……${sc()}的……那种地方……如果是主人想看的话……」`,
        );
        await era.printAndWait(
          `${target_name}一边发抖一边慢慢地把后穴掰开，眼泪在眼眶里打转……`,
        );
      } else if (has_body_gap(target, 169)) {
        await era.printAndWait(
          `「前面已经被你看光、碰软了还不够吗……连从来没露出来过的后面，也要我自己分开给你看……太欺负人了……」`,
        );
        await era.printAndWait(
          `${target_name}羞得连脖颈都红透了，指尖发着抖搭在臀瓣边，憋着眼泪才勉强撑开一点。`,
        );
      } else {
        await era.printAndWait(`「不、不要……后面什么的……啊啊……好害羞……好想死……」`);
        await era.printAndWait(
          `${target_name}闭着眼睛飞快地把后穴掰开了一下、又马上缩起了肩膀……`,
        );
      }
      // CFLAG:TARGET:340（槽位见 `facade/chara-kojo.js` 的 自己扒开后穴）
      kojo.自己扒开后穴 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.自己扒开后穴 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「快${heart(1)}……快点看嘛${heart(1)}……人家的后面……已经自己张开了哦${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}撅着屁股把后穴掰到最大、还扭着腰催促着你……`,
        );
        kojo.自己扒开后穴 = 5;
      } else if (kojo.自己扒开后穴 <= 3 || game.kojo.口上开关 === 2) {
        if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「主人的目光……后面……被这样看着……就停不下来了……」`,
          );
          await era.printAndWait(
            `${target_name}含着泪用力掰开、后穴一阵一阵地收缩着……`,
          );
        } else {
          await era.printAndWait(`「又、又要看……啊啊……不要啊……」`);
          await era.printAndWait(
            `${target_name}一边哭一边把后穴掰开来、手指抖得厉害……`,
          );
        }
        kojo.自己扒开后穴 = 5;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 7) {
    if (kojo.自己扒开 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「呜……好丢人……可你看，人家下面早就湿得一塌糊涂了……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}颤抖着分开花唇，清亮的爱液顺着指缝涌了出来……`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「呜……${sc()}的这里，主人想看就看吧……虽、虽然还是很害羞……」`,
        );
        await era.printAndWait(`${target_name}在你的注视下开始兴奋了起来……`);
      } else {
        await era.printAndWait(
          `「不要……这种姿势太羞耻了……我真想找个地缝钻进去……」`,
        );
        await era.printAndWait(
          `${target_name}硬着头皮掰开私处，羞耻感反倒逼出些许湿意……`,
        );
      }
      // CFLAG:TARGET:308  = 1（变量语义：CFLAG 族，TARGET:308）
      kojo.自己扒开 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.自己扒开 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「快、快点嘛${heart(1)} 别光看着了……快用大肉棒惩罚这个不听话的湿洞洞好不好${heart(1)}」`,
        );
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「呜……我真是没救了${heart(1)} 下面已经湿成这样……求你狠狠插进来吧${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}红着眼眶咬住下唇，抖着手将花瓣拨得更开，怯生生却直白地勾引着${player_name}……`,
        );
        // CFLAG:306  = 5（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.自己扒开 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「被主人这么盯着……里面热得受不了了，快点进来抱我嘛${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}羞红了脸撑开腿间，滚烫的蜜汁顺着大腿内侧滑落……`,
        );
        // CFLAG:306  = 4（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 4;
      } else if (
        (era.get(`abl:${target}:17`) || 0) >= 3 &&
        (kojo.自己扒开 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜……${sc()}下面已经变成这副模样了……光是被你盯着，腿就发软了♪」`,
        );
        await era.printAndWait(
          `被你注视着，${target_name}拨开的嫩肉一缩一缩，缓缓沁出晶亮的液体……`,
        );
        // CFLAG:306  = 3（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 3;
      } else if (kojo.胸爱抚 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「呜……又让我摆这种羞死人的姿势……别看了嘛……」`);
        await era.printAndWait(
          `${target_name}闭着眼发抖着分开双腿，花口处却不争气地渗出少许湿滑……`,
        );
        // CFLAG:306  = 2（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 8) {
    if (kojo.插入手指 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「呜啊${heart(1)} 手指顶得好深${heart(1)} ${sc()}的里面被欺负得发软了……好羞人${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}一边发着抖喘息，一边怯生生地往上挺腰迎合你的手指……`,
        );
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        era.get(`talent:${target}:85`) === 1
      ) {
        await era.printAndWait(
          `「啊……主人的手指进来了……再、再往深处搅一搅好不好，我受得了的……」`,
        );
        await era.printAndWait(`${target_name}配合地扭动着腰肢……`);
      } else {
        await era.printAndWait(`「手指进来了……不要……好怪的感觉，快拔出去！」`);
      }
      // CFLAG:TARGET:309  = 1（变量语义：CFLAG 族，TARGET:309）
      kojo.插入手指 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.插入手指 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔嗯${heart(1)} 戳到最里面了${heart(1)} 没关系的……用力欺负这个不知廉耻的小穴吧${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}一边呻吟一边像是发出邀请一般抬动着腰肢……`,
        );
        // CFLAG:309  = 5（变量语义：CFLAG 族，309）
        kojo.插入手指 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.插入手指 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜啊……快要去了……主人的手指再往深处戳一下嘛！${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}的小穴伴随着你手指的深入而颤抖着……`,
        );
        // CFLAG:309  = 4（变量语义：CFLAG 族，309）
        kojo.插入手指 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.插入手指 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「不行……手指在里面弯起来了……呜，腰自己动起来了！」`,
        );
        // CFLAG:309  = 3（变量语义：CFLAG 族，309）
        kojo.插入手指 = 3;
      } else if (kojo.插入手指 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `${maybe_opener('gaze', target, 0.15)}「明明只是手指而已……为什么身子不听使唤，自己扭起来了……」`,
        );
        // CFLAG:309  = 2（变量语义：CFLAG 族，309）
        kojo.插入手指 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 9) {
    if (kojo.舔肛 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「那里${heart(1)} 那里好脏的，不行啊${heart(1)} 可舌头一舔，屁股里面就麻得受不了${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「主人……别舔那种地方嘛，好丢人……呀啊${heart(1)} 舌尖顶进去了……${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「不要！那里很脏的……别舔……呀啊啊！」`);
      }
      // CFLAG:TARGET:310  = 1（变量语义：CFLAG 族，TARGET:310）
      kojo.舔肛 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.舔肛 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜……后面被舔得热乎乎的……整个人都要化掉了${heart(1)}」`);
        await era.printAndWait(
          `「唔嗯${heart(1)} 太羞耻了，可腰根本停不住地往你嘴边蹭……${heart(1)}」`,
        );
        // CFLAG:310  = 5（变量语义：CFLAG 族，310）
        kojo.舔肛 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.舔肛 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……主人的舌头钻到后面来了……又热又麻，好羞人……」`,
        );
        await era.printAndWait(
          `${target_name}兴奋地眯起了眼睛，感受着${player_name}的舌头……`,
        );
        // CFLAG:310  = 4（变量语义：CFLAG 族，310）
        kojo.舔肛 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.舔肛 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「主人要舔的话……我不敢躲……唔嗯！」`);
        // CFLAG:310  = 3（变量语义：CFLAG 族，310）
        kojo.舔肛 = 3;
      } else if (kojo.舔肛 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「呀啊……怎么会这样……对不起，后面居然觉得好舒服……别舔了……」`,
        );
        // CFLAG:310  = 2（变量语义：CFLAG 族，310）
        kojo.舔肛 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 10) {
    if (kojo.振动宝石 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「呜啊${heart(1)} 嗡嗡响得腿都软了${heart(1)} 可${sc()}其实……更想要主人的肉棒嘛${heart(1)}」`,
        );
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        era.get(`talent:${target}:85`) === 1
      ) {
        await era.printAndWait(`「呜……这个会发抖的小石头，顶上来酥酥麻麻的……${heart(1)}」`);
      } else {
        await era.printAndWait(
          `「这、这颗宝石怎么一直在震……不要不要！别按到那里来！」`,
        );
      }
      // CFLAG:TARGET:311  = 1（变量语义：CFLAG 族，TARGET:311）
      kojo.振动宝石 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.振动宝石 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呀啊……震得太厉害了${heart(1)} 腰根本按不住……呜，要忍不住了！${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}红着脸胡乱扭腰，发着抖把振动宝石死死按在阴蒂上不肯移开……`,
        );
        // CFLAG:311  = 5（变量语义：CFLAG 族，311）
        kojo.振动宝石 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.振动宝石 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜……嗯……主人，再帮我按紧一点好不好……啊、要去了${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}的阴蒂在宝石的剧烈振动下高潮了……`,
        );
        // CFLAG:311  = 4（变量语义：CFLAG 族，311）
        kojo.振动宝石 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.振动宝石 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呀啊！不行、震得太麻了，腰自己扭起来了！」`);
        // CFLAG:311  = 3（变量语义：CFLAG 族，311）
        kojo.振动宝石 = 3;
      } else if (kojo.振动宝石 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「呜……再这么按着不放的话，脑子要变奇怪了！」`);
        // CFLAG:311  = 2（变量语义：CFLAG 族，311）
        kojo.振动宝石 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 11 && era.get(`tequip:${target}:11`)) {
    if (kojo.壶虫 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「呜啊${heart(1)} 好吓人可又好舒服……软软的小虫子一个劲往深处钻……${heart(1)}」`,
          );
          await era.printAndWait(
            `「${sc()}的第一次……居然被虫子破开了……呜啊，怎么这么烫${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}在${target_name}的子宫深处种入了蠕虫……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「呜……拜托主人……${sc()}的第一次明明想留给你的，怎么用虫子……唔！」`,
          );
          await era.printAndWait(
            `${target_name}的身体向后仰起，努力忍受着破瓜的痛楚……`,
          );
        } else {
          await era.printAndWait(`「不要！不要塞虫子进来！好可怕啊啊啊！」`);
        }
      } else {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「咿呀${heart(1)} 钻得太深了……它在里面一扭一扭的${heart(1)} 受不了了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的身体随着蠕虫的深入而颤抖着……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「呜……虫子凉冰冰的，人家明明更想要主人热乎乎的肉棒嘛……${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`「活、活的？！它在动……不要塞进来！」`);
        }
      }
      // CFLAG:312  = 1（变量语义：CFLAG 族，312）
      kojo.壶虫 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.壶虫 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜啊${heart(1)} 虫子又钻到最里面去了……好羞人，可里面吸得停不下来${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}随着蠕虫的深入发出了淫荡的喘息……`,
        );
        // CFLAG:312  = 5（变量语义：CFLAG 族，312）
        kojo.壶虫 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.壶虫 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜……明明该怕虫子的${heart(1)} 可听见它在里面咕啾咕啾动，人家反倒期待起来了${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}期待着蠕虫更加深入……`);
        // CFLAG:312  = 4（变量语义：CFLAG 族，312）
        kojo.壶虫 = 4;
      } else if (
        (era.get(`abl:${target}:2`) || 0) >= 3 &&
        (kojo.壶虫 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呜……不行了，虫子在里面爬来爬去的……怎么会这么有感觉……」`);
        // CFLAG:312  = 3（变量语义：CFLAG 族，312）
        kojo.壶虫 = 3;
      } else if (kojo.壶虫 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不要……它在里面乱拱……好恶心、可那里麻麻的……！」`);
        // CFLAG:312  = 2（变量语义：CFLAG 族，312）
        kojo.壶虫 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 11 &&
    ((era.get(`tequip:${target}:11`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.壶虫着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「啊……拔出来了吗……里面一下子空落落的，再多留一会儿嘛……${heart(1)}」`);
      // CFLAG:372  = 3（变量语义：CFLAG 族，372）
      kojo.壶虫着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.壶虫着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「唔……小虫子滑出来的时候，刮得里面好痒……主人快进来填满我嘛${heart(1)}」`);
      // CFLAG:372  = 2（变量语义：CFLAG 族，372）
      kojo.壶虫着脱 = 2;
    } else if (kojo.壶虫着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「哈啊……总算拽出来了……可里面还残留着滑腻腻的感觉……」`);
      // CFLAG:372  = 1（变量语义：CFLAG 族，372）
      kojo.壶虫着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 12) {
    if (kojo.振动杖 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「呀啊${heart(1)} 这么大的震动棒……要直接按上来吗？${heart(1)}」`);
        await era.printAndWait(
          `「好、好吓人……可一贴上来腿就软得合不拢了……${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「呀啊！主人，这东西震得太厉害了……麻得喘不过气，可好舒服${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `${maybe_opener('gaze', target, 0.15)}「不要……别拿那种东西按在${sc()}身上……呜啊、停下来！」`,
        );
      }
      // CFLAG:313  = 1（变量语义：CFLAG 族，313）
      kojo.振动杖 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.振动杖 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜嗯……震得太凶了${heart(1)} 下面都要被震化掉了${heart(1)}」`,
        );
        await era.printAndWait(
          `「脑子嗡嗡响……主人，别放手，再按重一点好不好${heart(1)}」`,
        );
        // CFLAG:313  = 5（变量语义：CFLAG 族，313）
        kojo.振动杖 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.振动杖 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜啊！浑身都麻透了……主人别拿开嘛！${heart(1)}」`,
        );
        await era.printAndWait(
          `「啊${heart(1)} 麻意一股股往小腹冲……腰都直不起来了${heart(1)}」`,
        );
        // CFLAG:313  = 4（变量语义：CFLAG 族，313）
        kojo.振动杖 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.振动杖 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜……别、别再按了……可身子根本躲不开……」`);
        // CFLAG:313  = 3（变量语义：CFLAG 族，313）
        kojo.振动杖 = 3;
      } else if (kojo.振动杖 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「震得太厉害了……腿根本止不住发抖……」`);
        // CFLAG:313  = 2（变量语义：CFLAG 族，313）
        kojo.振动杖 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 13 && era.get(`tequip:${target}:13`)) {
    if (kojo.肛门虫 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「呜啊${heart(1)} 滑腻腻的虫子要钻进后面了吗……好羞耻，可屁股已经在发痒了${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「呜……那种虫子要塞进后面吗……主人，求你轻一点……」`,
        );
      } else {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「那、那是什么可怕的虫子……不要！别往后面塞！」`);
      }
      // CFLAG:TARGET:314  = 1（变量语义：CFLAG 族，TARGET:314）
      kojo.肛门虫 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.肛门虫 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜啊……它在屁股里乱钻${heart(1)} 咕啾咕啾的好羞人，可别拿出来${heart(1)}」`,
        );
        await era.printAndWait(
          `蠕虫钻进后穴带出阵阵黏液，${target_name}红着眼眶怯生生地晃起屁股，低声讨要更深。`,
        );
        await era.printAndWait(
          `「呜呜……我的后面怎么变得这么下流了${heart(1)} 屁股里面要高潮了啊${heart(1)}」`,
        );
        // CFLAG:314  = 7（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.肛门虫 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜……虫子还在往里爬${heart(1)} 好痒……再深一点也可以的${heart(1)}」`);
        await era.printAndWait(
          `${target_name}的后穴湿滑一片，蠕虫在紧致的肠壁间肆意翻滚钻动。`,
        );
        await era.printAndWait(
          `「啊……肚子里热得发慌${heart(1)} 虫子顶得我腿都软了……${heart(1)}」`,
        );
        // CFLAG:314  = 6（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.肛门虫 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啊、主人……后面被虫子塞得满满的，又羞人又舒服……${heart(1)}」`);
        await era.printAndWait(`蠕虫慢慢朝着${target_name}的后穴深处进发……`);
        // CFLAG:314  = 5（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.肛门虫 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人……塞进来的时候，对人家的后面温柔一点好不好……」`);
        // CFLAG:314  = 4（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 4;
      } else if (
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.肛门虫 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「后面的洞……居然有感觉了……明明这么恶心，怎么会舒服……」`,
        );
        // CFLAG:314  = 3（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 3;
      } else if (kojo.肛门虫 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「呜啊……塞进屁股里太过分了……快拿出去……」`);
        // CFLAG:314  = 2（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 13 &&
    ((era.get(`tequip:${target}:13`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.肛门虫着脱 < 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「呜……抽出来以后后面空空的${heart(1)} 下次、下次换更粗的塞进来好不好……${heart(1)}」`,
      );
      await era.printAndWait(`${target_name}淫荡地扭动着屁股……`);
      // CFLAG:374  = 4（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 4;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.肛门虫着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `${maybe_opener('profile', target, 0.15)}「哈啊……后面合不拢了……主人快看看人家嘛……${heart(1)}」`,
      );
      // CFLAG:374  = 3（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 3;
    } else if (
      (era.get(`abl:${target}:3`) || 0) >= 3 &&
      (kojo.肛门虫着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「呜……拔出来那一下刮得直发抖……可、可怎么反倒觉得有点空……」`,
      );
      // CFLAG:374  = 2（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 2;
    } else if (kojo.肛门虫着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「哈啊……哈啊……总算、总算拔出去了……」`);
      // CFLAG:374  = 1（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 14 && era.get(`tequip:${target}:14`)) {
    if (kojo.阴蒂夹 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「呜啊${heart(1)} 好怕疼……可下面发痒得受不了，快用夹子夹住我好不好${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「主人……那个夹子看着好吓人，但我会乖乖忍住的……你轻一点夹哦……」`,
        );
      } else {
        await era.printAndWait(`「那、那是夹子吗……不要！夹那里会坏掉的！」`);
      }
      // CFLAG:315  = 1（变量语义：CFLAG 族，315）
      kojo.阴蒂夹 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.阴蒂夹 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呀啊${heart(1)} 一夹紧，小豆豆就胀得发烫……${heart(1)}」`);
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「呜啊……又痛又麻的，下面早就湿成一片了……${heart(1)}」`,
        );
        // CFLAG:315  = 4（变量语义：CFLAG 族，315）
        kojo.阴蒂夹 = 4;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.阴蒂夹 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……主人，再夹紧一点点也没关系……我撑得住${heart(1)}」`);
        await era.printAndWait(`${target_name}咬着唇，在阴蒂夹传来的麻痛里爽得直抽搐……`);
        // CFLAG:315  = 3（变量语义：CFLAG 族，315）
        kojo.阴蒂夹 = 3;
      } else if (kojo.阴蒂夹 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「疼、好疼……好可怕，快摘掉呀……！」`);
        // CFLAG:315  = 2（变量语义：CFLAG 族，315）
        kojo.阴蒂夹 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 14 &&
    ((era.get(`tequip:${target}:14`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.阴蒂夹着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呀啊……刚一松开，涌上来的麻意太强了……还想要更多嘛${heart(1)}」`);
      // CFLAG:375  = 3（变量语义：CFLAG 族，375）
      kojo.阴蒂夹着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.阴蒂夹着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呼……摘下来以后小豆豆还在跳……主人，刚才其实还能再紧一点的……${heart(1)}」`);
      // CFLAG:375  = 2（变量语义：CFLAG 族，375）
      kojo.阴蒂夹着脱 = 2;
    } else if (kojo.阴蒂夹着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「哈啊……总算松开了……小豆豆又红又胀，好难受……」`);
      // CFLAG:375  = 1（变量语义：CFLAG 族，375）
      kojo.阴蒂夹着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 15 && era.get(`tequip:${target}:15`)) {
    if (kojo.乳头夹 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「呜${heart(1)} 夹在乳头上会一跳一跳的……虽然怕疼，可人家好喜欢……${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「主人想夹哪里都可以……胸口本来就已经挺起来了，快疼爱我嘛……」`,
        );
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「不要！别用那种东西夹乳头……呜呜呜！」`);
      }
      // CFLAG:316  = 1（变量语义：CFLAG 族，316）
      kojo.乳头夹 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.乳头夹 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……这么又夹又扯的${heart(1)} 胸口热得都要化掉了${heart(1)}」`,
        );
        // CFLAG:316  = 4（变量语义：CFLAG 族，316）
        kojo.乳头夹 = 4;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.乳头夹 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「乳头已经硬得发酸了……魔王大人，再多欺负我一下好不好……」`,
        );
        // CFLAG:316  = 3（变量语义：CFLAG 族，316）
        kojo.乳头夹 = 3;
      } else if (kojo.乳头夹 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「胸口又疼又麻……怎么变奇怪了……」`);
        // CFLAG:316  = 2（变量语义：CFLAG 族，316）
        kojo.乳头夹 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 15 &&
    ((era.get(`tequip:${target}:15`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.乳头夹着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呀啊……摘掉那一下麻得腿都软了……胸口好舒服${heart(1)}」`);
      // CFLAG:376  = 3（变量语义：CFLAG 族，376）
      kojo.乳头夹着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.乳头夹着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人……胸口还热乎乎的，感觉都要化掉了……」`);
      // CFLAG:376  = 2（变量语义：CFLAG 族，376）
      kojo.乳头夹着脱 = 2;
    } else if (kojo.乳头夹着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「哈啊……哈啊……乳头麻得都没知觉了……」`);
      // CFLAG:376  = 1（变量语义：CFLAG 族，376）
      kojo.乳头夹着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 16 && era.get(`tequip:${target}:16`)) {
    if (kojo.榨乳器 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呜……被吸成这样，真的要变成乳牛了……好羞耻可好舒服${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「呜……这样就像母牛一样好丢人${heart(1)} 呀啊……奶水全被吸出来了${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「不要……把${sc()}当成奶牛一样挤奶，太羞耻了……」`);
      }
      // CFLAG:317  = 1（变量语义：CFLAG 族，317）
      kojo.榨乳器 = 1;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.榨乳器 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜啊……奶水停不下来，真的变成你的小乳牛了${heart(1)}」`);
        await era.printAndWait(`「挤出来的奶水……等会儿主人要亲口尝尝看哦……${heart(1)}」`);
        // CFLAG:317  = 4（变量语义：CFLAG 族，317）
        kojo.榨乳器 = 4;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.榨乳器 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「流了好多奶水出来……胸口一抽一抽的，又胀又舒服……${heart(1)}」`,
        );
        // CFLAG:317  = 3（变量语义：CFLAG 族，317）
        kojo.榨乳器 = 3;
      } else if (kojo.榨乳器 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不要……胸口被吸得好用力……呜啊${heart(1)}」`);
        // CFLAG:317  = 2（变量语义：CFLAG 族，317）
        kojo.榨乳器 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 16 &&
    ((era.get(`tequip:${target}:16`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.榨乳器着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「哈啊${heart(1)} 瓶子里装了好多……主人，够你喝吗？」`);
      // CFLAG:377  = 3（变量语义：CFLAG 族，377）
      kojo.榨乳器着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.榨乳器着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「啊……这就拿下来了吗，人家还想再给你多挤一点呢……」`);
      // CFLAG:377  = 2（变量语义：CFLAG 族，377）
      kojo.榨乳器着脱 = 2;
    } else if (kojo.榨乳器着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「哈啊……求你……放过我吧……」`);
      // CFLAG:377  = 1（变量语义：CFLAG 族，377）
      kojo.榨乳器着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 19 && era.get(`tequip:${target}:19`)) {
    if (kojo.肛珠 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「呜啊……一颗一颗滑进来了……后面被小珠子塞得满满的，好羞耻${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「主人……看着有点吓人，但全部塞进来我也会乖乖忍住的……只要魔王大人高兴就好${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「呀啊！这一长串全要塞进后面吗？！不要、肚子好胀好痛！」`,
        );
      }
      // CFLAG:TARGET:320  = 1（变量语义：CFLAG 族，TARGET:320）
      kojo.肛珠 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.肛珠 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜嗯……小珠子一颗接一颗顶进深处了……好胀好舒服${heart(1)}」`,
        );
        await era.printAndWait(
          `「肚子里硌得慌……一动就会蹭到里面，呜${heart(1)} 腿都软了${heart(1)}」`,
        );
        await era.printAndWait(`「就先这样塞着……求你，暂时不要拔出来好不好${heart(1)}」`);
        // CFLAG:320  = 7（变量语义：CFLAG 族，320）
        kojo.肛珠 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.肛珠 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呀啊……后面被圆滚滚的珠子撑得好满……好害羞${heart(1)}」`,
        );
        await era.printAndWait(
          `「呜啊${heart(1)} 浑身都跟着发麻……肚子里面胀得满满当当的${heart(1)}」`,
        );
        // CFLAG:320  = 6（变量语义：CFLAG 族，320）
        kojo.肛珠 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.肛珠 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜啊……刚塞进去时肚子胀得发疼，可全吞进去以后，里面反而麻得好舒服……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}先是疼得蹙起眉头，缓过气后却红着眼角，怯生生地朝你露出讨好的笑……`,
        );
        // CFLAG:320  = 5（变量语义：CFLAG 族，320）
        kojo.肛珠 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.肛珠 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜……全部都吞进去了……主人，我有乖乖做好吗……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}强忍着腹部的胀痛，一边小口喘息，一边攥紧床单朝你挤出温顺的笑……`,
        );
        // CFLAG:320  = 4（变量语义：CFLAG 族，320）
        kojo.肛珠 = 4;
      } else if (
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.肛珠 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呜……屁股里好胀，一动珠子就在里面互相蹭着响……！」`);
        // CFLAG:320  = 3（变量语义：CFLAG 族，320）
        kojo.肛珠 = 3;
      } else if (kojo.肛珠 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不要……塞太多肚子会痛死的……求你别再往里推了……」`);
        // CFLAG:320  = 2（变量语义：CFLAG 族，320）
        kojo.肛珠 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 19 &&
    ((era.get(`tequip:${target}:19`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.肛珠着脱 < 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「呀啊啊${heart(1)} 一颗颗拽出来太猛了……感觉连肠子都要被扯出来了${heart(1)}」`,
      );
      // CFLAG:379  = 4（变量语义：CFLAG 族，379）
      kojo.肛珠着脱 = 4;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.肛珠着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「呜啊！一连串全扯出去了……屁股一抽一抽的停不下来！」`,
      );
      // CFLAG:379  = 3（变量语义：CFLAG 族，379）
      kojo.肛珠着脱 = 3;
    } else if (
      (era.get(`abl:${target}:3`) || 0) >= 3 &&
      (kojo.肛珠着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「全拔出来了……可后面还在发烫，怎么觉得空落落的……」`);
      // CFLAG:379  = 2（变量语义：CFLAG 族，379）
      kojo.肛珠着脱 = 2;
    } else if (kojo.肛珠着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「哈啊……哈啊……终于、终于全拔出来了……」`);
      // CFLAG:379  = 1（变量语义：CFLAG 族，379）
      kojo.肛珠着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 20) {
    if (kojo.正常位 === 0) {
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:76`) === 1) {
          if (era.get(`talent:${target}:314`) === 9) {
            await era.printAndWait(
              `「呜……${heart(1)} 好奇怪……明、明明听说第一次会很痛的……怎么浑身都发软了……${heart(1)}」`,
            );
            await era.printAndWait(
              `${maybe_opener('shoulder', target, 0.15)}「明、明白了……${heart(1)} 一定是因为身体已经记住了魔王大人，变成只听你话的肉便器，所以一点都不怕痛了……${heart(1)}」`,
            );
            await era.printAndWait(
              `阴茎在${target_name}湿热的小穴里反复进出，每一次深入都重重顶在最深处碾磨……`,
            );
            await era.printAndWait(
              `「呜嗯${heart(1)}……好、好害羞，可是请再用力顶进来……${heart(1)} 里面还空落落的，还要更多……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}羞红了脸却死死搂住${player_name}的脖子，双腿颤巍巍地缠紧腰身往下压……`,
            );
          } else {
            if (era.get(`talent:${target}:317`) === 4) {
              await era.printAndWait(`「啊${heart(1)}……嗯、哈啊……好烫……${heart(1)}」`);
              await era.printAndWait(
                `「呜……明明还有点痛，可心里好满好幸福……${heart(1)} 魔王大人的肉棒……顶、顶到最里面去了啦${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}浑身一绷向后仰起脖颈，喉间溢出一声带哭腔的短促呜咽。`,
              );
              await era.printAndWait(
                `「被、被魔王大人这么抱着占有……${heart(1)} 好羞人，可大肉棒在里面抽动着，根本停不下来……${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}眼角的泪滑落下去，脑海里已经再也想不起故乡恋人的模样了……`,
              );
            } else {
              await era.printAndWait(`「啊${heart(1)}……呜、哈……嗯……${heart(1)}」`);
              await era.printAndWait(
                `「呜……明明还有点痛，可被抱得这么紧好安心……${heart(1)} 魔王大人的肉棒……顶、顶到最深处了呀${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}绷紧身子向后弓起脊背，带着颤音发出一声细弱的惊呼。`,
              );
              await era.printAndWait(
                `「没、没关系的……${heart(1)} 虽然还有点怕，可里面已经开始发麻了……请再多动一动好不好${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}眼眶泛红地掉下泪珠，却仍主动往${player_name}怀里缩去……`,
              );
            }
          }
        } else if (era.get(`talent:${target}:85`) === 1) {
          if (era.get(`talent:${target}:314`) === 9) {
            await era.printAndWait(
              `「呼……${heart(1)} 大肉棒……顶到最里面了……好烫……${heart(1)}」`,
            );
            await era.printAndWait(
              `「这具${heart(1)} 魔族的身子，明明不会那么痛才对……可被你顶进来的时候，心跳快得要停了……${heart(1)}」`,
            );
            await era.printAndWait(
              `「主人……你的肉棒好烫、好舒服……明明是第一次，我却一点都不想松手了……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}死命搂住${player_name}不肯松开，双腿紧紧缠在腰上，像生怕一松手就会被丢下。`,
            );
            await era.printAndWait(
              `「${scf()}、${sc()}的第一次……终于交给你了${heart(1)}……好开心，主人别离开我！」`,
            );
          } else {
            if (era.get(`talent:${target}:317`) === 4) {
              await era.printAndWait(
                `「主人……好开心……${sc()}的第一次能交给你，真的好开心……${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}眼眶含着欢喜的泪水死死揪住衣襟，${player_name}见状也愈发用力地挺动起来。`,
              );
              await era.printAndWait(
                `「${sc()}以后……一直、一直都只跟着主人好不好……别丢下我……啊啊啊${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}脑海里模模糊糊闪过某个重要之人的影子，转眼就被怀里滚烫的体温冲散得无影无踪……`,
              );
            } else {
              await era.printAndWait(
                `「主人……好开心……${sc()}的第一次能交给你，我就不怕了……」`,
              );
              await era.printAndWait(
                `${target_name}满脸泪花地贴紧过来，${player_name}扣住她的腰身抽插得更起劲了。`,
              );
              await era.printAndWait(
                `双手被${player_name}反压在身侧，胸口被反复吮吸，${target_name}咬着唇忍耐着初次贯穿的撕裂痛楚。`,
              );
              await era.printAndWait(
                `「呜……好痛，可只要主人愿意要我……我就什么都不怕了，求你以后也别丢下我……」`,
              );
            }
          }
        } else {
          if (era.get(`talent:${target}:317`) === 4) {
            await era.printAndWait(`「对不起……对不起……不要再进来了……呜呜呜……」`);
            await era.printAndWait(
              `${player_name}没有理会${target_name}断断续续的哭求，按住发抖的腰胯不停抽插着。`,
            );
            await era.printAndWait(
              `${target_name}在剧痛中想起故乡的恋人，为自己的无能和软弱流下了泪水……`,
            );
          } else {
            await era.printAndWait(`「不、不要……好痛……放开我……啊啊啊！」`);
            await era.printAndWait(
              `${target_name}死死咬紧嘴唇忍着初次被撕裂的剧痛，眼泪还是止不住地滚落下来……`,
            );
          }
        }
      } else {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「呜……好害羞……可是还想要更多……抱紧我再重一点顶进来嘛${heart(1)}」`);
          await era.printAndWait(
            `${target_name}脸颊通红，双手却主动缠上${player_name}的肩背，颤抖着扭动腰肢迎合……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「主人……进来吧……紧紧抱着我，让我完全属于你好不好……${heart(1)}」`,
          );
          await era.printAndWait(`${target_name}湿漉漉地望着你，手指紧紧攥着你的衣角不肯放开……`);
        } else if (has_body_gap(target, 20)) {
          await era.printAndWait(
            `「外、外面已经被你摸得发软了……可真要正面进来，我还是好害怕……求你轻一点，别这么盯着我看……」`,
          );
          await era.printAndWait(
            `${target_name}咬着下唇缩起肩头，湿润的眼尾泛红，双腿在陌生的侵入下止不住地发抖。`,
          );
        } else {
          await era.printAndWait(`「不要……别过来……好可怕……放开我……」`);
          await era.printAndWait(
            `${target_name}像受惊的小动物般拼命摇头挣扎，却被${player_name}牢牢按住无法动弹……`,
          );
        }
      }
      // CFLAG:321  = 1（变量语义：CFLAG 族，321）
      kojo.正常位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.正常位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「啊……呜嗯……再来嘛${heart(1)} 虽然好羞人……可是不要停……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}声音发着抖，腰肢却主动贴上来迎合${player_name}的每一次撞击。`,
          );
          await era.printAndWait(
            `「再重一点${heart(1)}……好羞耻，可、可再重一点顶进来嘛${heart(1)} 肚子深处都要被撞麻了${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「这里……早就只认魔王大人了${heart(1)}……呜啊${heart(1)} 怎么欺负都可以，就算把${sc()}弄坏也没关系哦${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}颤抖着紧紧搂住${player_name}，耳边溢满羞怯又滚烫的喘息，双腿却用力缠紧腰身往下压……`,
          );
          await era.printAndWait(
            `「呜……好羞人，可我超喜欢魔王大人的肉棒……${heart(1)} 再深一点……啊、啊啊啊${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「呜嗯……面对面好害羞……可我最喜欢这个姿势了${heart(1)}」`,
          );
          await era.printAndWait(
            `「还要${heart(1)}……求你别停，再多顶我几下嘛${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}羞得把脸埋进${player_name}肩窝，双腿却诚诚恳恳地缠紧腰身往深处送……`,
          );
        }
        // CFLAG:321  = 6（变量语义：CFLAG 族，321）
        kojo.正常位 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.正常位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「主人……抱紧我……呜啊……再重一点也没关系，别松开我……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}在${player_name}身下小声娇喘着，手指死死抓着床单与衣角，听着交合的声响红透了脸。`,
          );
          await era.printAndWait(
            `「哈啊……对不起，声音漏出来了……可这个好舒服……主人别停……${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「呜……好、好深……要顶到最里面去了……${heart(1)}」`);
          await era.printAndWait(
            `${target_name}眼角挂着泪花，软绵绵地往${player_name}怀里贴近撒娇。`,
          );
          await era.printAndWait(`「主人……亲亲我好不好……看不到你亲我，我好不安……${heart(1)}」`);
        } else {
          await era.printAndWait(`「啊……最喜欢主人了！不要丢下我……${heart(1)}」`);
          if (era.get(`talent:${target}:153`) !== 1) {
            await era.printAndWait(
              `「射进来好多……${heart(1)} 如果有了主人的宝宝，你会一直留在我身边吗……${heart(1)}」`,
            );
          }
          await era.printAndWait(
            `${target_name}双腿紧紧勾住${player_name}的腰，像是要把人彻底留住……`,
          );
        }
        // CFLAG:321  = 5（变量语义：CFLAG 族，321）
        kojo.正常位 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (era.get(`abl:${target}:2`) || 0) >= 3 &&
        (kojo.正常位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜……好、好舒服……对不起，身子已经停不下来了……」`);
        // CFLAG:321  = 4（变量语义：CFLAG 族，321）
        kojo.正常位 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.正常位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「不行的……可是……已经没力气推开了……求你轻一点……」`);
        // CFLAG:321  = 3（变量语义：CFLAG 族，321）
        kojo.正常位 = 3;
      } else if (kojo.正常位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「不要……不行……好可怕，快停下来！」`);
        await era.printAndWait(
          `${target_name}拼命摇头想躲开，却被${player_name}按住双肩继续深入……`,
        );
        // CFLAG:321  = 2（变量语义：CFLAG 族，321）
        kojo.正常位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 21) {
    if (kojo.背后位 === 0) {
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:76`) === 1) {
          if (era.get(`talent:${target}:314`) === 9) {
            await era.printAndWait(
              `「呜……魔王大人${heart(1)} 这里从来没给别人碰过……好紧张，可是好想给你……${heart(1)}」`,
            );
            await era.printAndWait(
              `「把我的第一次拿走吧${heart(1)}……好羞人，可求你更用力一点欺负我……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}羞怯地伏在地板上，却主动轻晃着臀部贴近过来索求。`,
            );
            await era.printAndWait(
              `${player_name}扣住${target_name}发软的腰臀，毫不迟疑地挺身刺入……`,
            );
            await era.printAndWait(
              `「第一次就${heart(1)} 用这么羞人的姿势……${heart(1)} 魔王大人，请在我里面留下只属于你的印记吧${heart(1)}」`,
            );
          } else {
            if (era.get(`talent:${target}:317`) === 4) {
              await era.printAndWait(`${target_name}红着耳根四肢着地，颤巍巍地将臀部高高抬起。`);
              await era.printAndWait(
                `「嗯……魔王大人……虽然好害羞，可${sc()}的小穴${heart(1)} 请你随心所欲地用吧${heart(1)}」`,
              );
              await era.printAndWait(
                `${player_name}双手掰开${target_name}紧绷的臀肉，滚烫的甜腻气息顿时散开在床褥间……`,
              );
              await era.printAndWait(
                `「还、还是第一次用……${heart(1)} 谁都没给碰过……${heart(1)} 就是为了等魔王大人从后面狠狠占有我才留到现在的……${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}脑中浮现出故乡恋人模糊的脸。当${player_name}贯穿那层阻碍时，那张脸便彻底碎裂散去了……`,
              );
              await era.printAndWait(
                `「啊啊！进来了${heart(1)} 真的进来了${heart(1)} 魔王大人的肉棒塞满里面了${heart(3)}」`,
              );
            } else {
              await era.printAndWait(`${target_name}耳尖通红地趴伏下来，发着抖把臀部高高翘起。`);
              await era.printAndWait(
                `「嗯……魔王大人……好羞耻，可${sc()}的小穴${heart(1)} 请你不用客气地占有吧${heart(1)}」`,
              );
              await era.printAndWait(
                `${player_name}双手掰开${target_name}湿软的臀肉，湿热的气味随之漫开……`,
              );
              await era.printAndWait(
                `「这、这里还是第一次……${heart(1)} 呜、啊……插、插进来了${heart(1)}」`,
              );
              await era.printAndWait(
                `「啊啊！进来了${heart(1)} 顶到深处了${heart(1)} 肉棒全塞进来了${heart(3)}」`,
              );
            }
          }
        } else if (era.get(`talent:${target}:85`) === 1) {
          if (era.get(`talent:${target}:314`) === 9) {
            await era.printAndWait(
              `「只要是魔王大人的话，${sc()}都会听的……只是这个姿势……真、真的好害羞，看不到你我有点怕……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}嘴上小声怯怯地说着不好意思，臀部却乖巧地往后贴近，像是在催促${player_name}快点进来……`,
            );
            await era.printAndWait(
              `「呜……快、快点进来抱住我嘛${heart(1)} 这样撅着被你一直看……我腿都要软了${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}的声音带着快哭出来的颤音，却满是依赖与催促。${player_name}扶住她发抖的腰臀，缓缓用力挺入……`,
            );
            await era.printAndWait(
              `「啊……呜啊啊……大肉棒进来了……${sc()}的第一次给主人了${heart(1)} 以后我就是你的人了，不许不要我${heart(1)}」`,
            );
          } else {
            if (era.get(`talent:${target}:317`) === 4) {
              await era.printAndWait(
                `${target_name}顺从地趴伏下来，揪紧床单把臀部轻轻抬高。`,
              );
              await era.printAndWait(
                `「主人……好开心……${sc()}的第一次能交给你，真的好开心……${heart(1)}」`,
              );
              await era.printAndWait(`「我、我已经做好准备了……虽然有点怕痛，可主人快点进来吧……！」`);
              await era.printAndWait(
                `${target_name}眼角滑落欢喜的泪水，乖乖迎合着接受了你。`,
              );
              await era.printAndWait(
                `${target_name}心里忽然闪过某个曾经重要的人，却很快又被对主人的依恋盖了过去……`,
              );
            } else {
              await era.printAndWait(
                `${target_name}乖巧地趴伏在床褥上，红着脸将臀部抬起。`,
              );
              await era.printAndWait(
                `「嗯……主人，能把第一次交给你，${sc()}真的好开心……${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}含着安心又喜悦的泪水，温顺地接纳了你。`,
              );
            }
          }
        } else {
          if (era.get(`talent:${target}:317`) === 4) {
            await era.printAndWait(
              `「不要……不要这样……谁、谁来救救我……好痛！好可怕！」`,
            );
            await era.printAndWait(
              `${target_name}被${player_name}死死按住腰胯，只能发抖着承受接连不断的抽插。`,
            );
            await era.printAndWait(
              `${target_name}想到故乡的恋人，为自己的软弱无力流下了眼泪……`,
            );
          } else {
            await era.printAndWait(`「不、不要……别进来……好痛啊！」`);
            await era.printAndWait(`${target_name}缩起肩膀，忍着初次被撕裂的剧痛小声啜泣着。`);
          }
        }
      } else {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「呜啊${heart(1)} ${sc()}像小狗一样……从后面被魔王大人抱住了……好羞人……${heart(1)}」`,
          );
          await era.printAndWait(`「可是、可是好舒服……求你不要停下来……${heart(1)}」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「从后面吗……看不到主人的脸有点害怕……可只要你一直抓着我，我就没事……来吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}乖顺地伏在${player_name}身下，喉间溢出又软又黏的呻吟……`,
          );
        } else if (has_body_gap(target, 21)) {
          await era.printAndWait(
            `「别的地方已经被你折腾得没力气撑起身子了……现在还要按着我从背后进来吗……我连你的脸都看不到，好不安……」`,
          );
          await era.printAndWait(
            `${target_name}无力地伏在床面，发软的腰身被你稳稳扣住，委屈得直掉眼泪。`,
          );
        } else {
          await era.printAndWait(`「好可怕……不要像对待野兽一样从后面……放开我……」`);
          await era.printAndWait(
            `${target_name}发抖的腰身被${player_name}牢牢按住，紧接着便遭到了毫不留情的抽插……`,
          );
        }
      }
      // CFLAG:322  = 1（变量语义：CFLAG 族，322）
      kojo.背后位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.背后位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「呜啊……又被从后面欺负了……${heart(1)} 好害羞，可里面好热……${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}的阴茎激烈地抽插着${target_name}的小穴，带出的湿液四溅，床褥间满是甜腻的声响。`,
          );
          await era.printAndWait(
            `「啊哈……求你再多给一点${heart(1)} 里面已经装满得要溢出来了……${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「好羞耻……${heart(1)} 声音都控制不住，快要被你欺负成只听话的小母狗了……${heart(1)}」`,
          );
          await era.printAndWait(
            `「呜啊${heart(1)}……不要这么看……可、可再重一点……啊、啊啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}嘴里溢出带着哭腔的羞怯娇喘，臀部却乖乖配合着每一次撞击往后贴……`,
          );
        } else {
          await era.printAndWait(
            `「呼……${heart(1)} 小穴都要被顶坏了……可、可没关系的，只要魔王大人还愿意抱我就好……${heart(1)}」`,
          );
          await era.printAndWait(
            `「舒服得……连话都说不完整了……脑子一片空白……${heart(1)}」`,
          );
          await era.printAndWait(
            `「别停嘛${heart(1)}……好羞人可是再深一点${heart(1)}……用力顶进来吧！」`,
          );
        }
        // CFLAG:322  = 6（变量语义：CFLAG 族，322）
        kojo.背后位 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.背后位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「呜……连头都被按住了，动不了了……主人别松手哦……${heart(1)}」`);
          await era.printAndWait(
            `${target_name}被${player_name}从背后按住后颈，随着激烈的抽插发出细碎的呜咽……`,
          );
          await era.printAndWait(
            `「啊啊……${sc()}早就只属于你了${heart(1)}……不会跑的……大肉棒好烫好喜欢……${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「呜啊、好舒服！主人……再抓紧我一点，再重一点也没关系！」`);
          await era.printAndWait(
            `${target_name}死死抓着枕头，主动抬高臀部往${player_name}怀里蹭去。`,
          );
          await era.printAndWait(
            `「人家不怕被主人弄坏……只要你一直留在我身边……${sc()}还想要更多${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「弄坏了也没关系的……只要主人高兴，随时都可以要我……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}乖巧地迎合着腰身的动作，生怕自己做得不够好会让${player_name}不满。`,
          );
          await era.printAndWait(
            `「人家想一直被主人这么抱着……${heart(1)} 别松开我，再多要一点嘛${heart(1)}」`,
          );
        }
        // CFLAG:322  = 5（变量语义：CFLAG 族，322）
        kojo.背后位 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (era.get(`abl:${target}:2`) || 0) >= 3 &&
        (kojo.背后位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜……对不起，我忍不了了……请、请再用力一点……」`);
        await era.printAndWait(`${target_name}满脸通红地抬高臀部，发着抖迎合身后的撞击……`);
        // CFLAG:322  = 4（变量语义：CFLAG 族，322）
        kojo.背后位 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.背后位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「明明、明明很害怕的……可为什么里面这么发麻……对不起……」`);
        await era.printAndWait(
          `${target_name}的腰被牢牢扣住，喉间压抑不住地漏出奇怪的呻吟……`,
        );
        // CFLAG:322  = 3（变量语义：CFLAG 族，322）
        kojo.背后位 = 3;
      } else if (kojo.背后位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不要……这种姿势好可怕……别从后面按着我……」`);
        await era.printAndWait(
          `${target_name}缩着肩膀承受着侵犯，委屈的泪水顺着脸颊滑落……`,
        );
        // CFLAG:322  = 2（变量语义：CFLAG 族，322）
        kojo.背后位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 22) {
    if (kojo.对面座位 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「呜啊……面对面被魔王大人看着……${sc()}的第一次好羞人，可我不想移开眼……${heart(1)}」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「呜……魔王大人……${sc()}的第一次用面对面的姿势，能一直看着你，我就不那么怕了……${heart(1)}」`);
        } else {
          await era.printAndWait(`「不、不要……面对面的话，下面会被看得清清楚楚的……好可怕……呜……」`);
        }
      } else {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「呜啊${heart(1)} 腰、腰自己就动起来了……好羞人，主人扶住我嘛……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被${player_name}抱在怀里，脸颊烧得通红，眼中却满是羞怯的渴求……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「呼……这样抱着虽然好害羞，可贴得好近好安心……主人可以再重一点哦……」`,
          );
          await era.printAndWait(
            `${target_name}十指紧扣住${player_name}的手，生怕被松开似的一边颤抖一边迎合……`,
          );
        } else {
          await era.printAndWait(`「不要！放开我……贴这么近好可怕……不可以！」`);
          await era.printAndWait(
            `${player_name}牢牢抱住${target_name}发抖的腰，沉身用力顶了进去……`,
          );
        }
      }
      // CFLAG:323  = 1（变量语义：CFLAG 族，323）
      kojo.对面座位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.对面座位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「呼……虽然好害羞……可我最喜欢贴这么近的姿势了${heart(1)}」`);
          await era.printAndWait(
            `${maybe_opener('gaze', target, 0.15)}「里面好像完全咬合住了……${heart(1)} 好胀……请再用力往上顶顶我嘛${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}红透了耳根，却主动收紧双臂把${player_name}抱得更紧……`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「慢、慢一点动的话……${heart(1)} 是不是反而更折磨${sc()}呀……${heart(1)}」`,
          );
          await era.printAndWait(
            `「呜……总觉得里面痒痒的，还不够……${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}搂住${target_name}的腰由缓转急，很快便变成了连绵不绝的深顶。`,
          );
          await era.printAndWait(
            `「啊啊啊${heart(1)}……好厉害……果、果然还是这样重重地顶上来最舒服了，求你别停${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`「呜……${heart(1)} 亲亲我嘛……好害羞，可嘴里也空落落的……${heart(1)}」`);
          await era.printAndWait(
            `「把人家上下两张嘴……一起塞满好不好……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}红着脸贴在${player_name}耳边，用发颤的小声说着大胆的请求……`,
          );
        }
        // CFLAG:323  = 6（变量语义：CFLAG 族，323）
        kojo.对面座位 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.对面座位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「喜欢……最喜欢主人了……抱紧我嘛……${heart(1)}」`);
          await era.printAndWait(
            `${target_name}死命搂住${player_name}的脖子，像是怕掉下去似的贴紧身子扭动起来……`,
          );
          await era.printAndWait(
            `「${scf()}、${sc()}也想自己动给主人看……呜啊啊${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「呜……顶得好深……啊、嗯……${heart(1)}」`);
          await era.printAndWait(
            `${target_name}随着腰间的起伏，再也压抑不住细碎的娇喘。`,
          );
          await era.printAndWait(
            `「啊哈……主人${heart(1)} 里面……${heart(1)} 贴得好紧好舒服……${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「主人不用费力也没关系……${sc()}自己来动，所以别推开我哦……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}紧紧勾住${player_name}的脖子，带着几分笨拙又卖力地上下起伏起来……`,
          );
          await era.printAndWait(
            `「呼……大肉棒……整根都顶到最里面了……${heart(1)} 呜啊啊${heart(1)}」`,
          );
        }
        // CFLAG:323  = 5（变量语义：CFLAG 族，323）
        kojo.对面座位 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (era.get(`abl:${target}:2`) || 0) >= 3 &&
        (kojo.对面座位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜啊……对不起，腰自己就停不下来了……明明很丢人，可好舒服……」`,
        );
        await era.printAndWait(
          `${target_name}一边掉眼泪一边发抖着扭动腰肢，理智早已被涌上的快感冲垮……`,
        );
        // CFLAG:323  = 4（变量语义：CFLAG 族，323）
        kojo.对面座位 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.对面座位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「里面……好奇怪……对不起，别、别顶得这么重……」`);
        await era.printAndWait(
          `${target_name}颤抖着小声求饶，却被${player_name}按住腰窝再次重重顶入……`,
        );
        // CFLAG:323  = 3（变量语义：CFLAG 族，323）
        kojo.对面座位 = 3;
      } else if (kojo.对面座位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不要……好可怕……这样贴着不行……放开我！」`);
        await era.printAndWait(
          `${target_name}吓得紧紧抓着${player_name}的肩膀，含着泪忍受由下而上的撞击……`,
        );
        // CFLAG:323  = 2（变量语义：CFLAG 族，323）
        kojo.对面座位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 23) {
    if (kojo.背面座位 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呜啊……背对着魔王大人……${sc()}的第一次好羞耻，可是又好想要……${heart(1)}」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「呜……${sc()}的第一次……看不到魔王大人的脸，心里有点发慌……你一定要抱紧我哦${heart(1)}」`);
        } else {
          await era.printAndWait(`「不要……第一次就要背对着被进来……${sc()}、${sc()}好害怕……」`);
        }
      } else {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「呜啊${heart(1)}……虽然好紧张，可慢慢顶进来的话……好像更磨人了呢${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}羞红了脸却主动往后靠进你怀里，颤抖着迎合${player_name}的进入……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「主人的怀里好暖和……这样靠着你，被你从后面抱着揉胸口，我就一点都不怕了……」`,
          );
          await era.printAndWait(
            `${target_name}背靠在${player_name}胸前，随着腰间缓缓下沉，两人严丝合缝地贴合在一起……`,
          );
        } else {
          await era.printAndWait(`「不要……看不到后面好可怕……放开我！」`);
          await era.printAndWait(
            `${target_name}被${player_name}从身后牢牢环抱住，吓得浑身僵硬地承受着抽动……`,
          );
        }
      }
      // CFLAG:324  = 1（变量语义：CFLAG 族，324）
      kojo.背面座位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.背面座位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「啊……呜嗯……好烫……${heart(1)}」`);
          await era.printAndWait(
            `「从后面被抱着顶进来……好、好害羞，可再重一点好不好……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的小穴被滚烫的肉棒反复搅动，喉间溢出压抑不住的细碎甜喘……`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「呜啊……啊啊${heart(1)}……大肉棒的形状，小腹里面全都记住了……${heart(1)}」`,
          );
          await era.printAndWait(
            `小腹隐约顶出被贯穿的弧度，${target_name}发着抖伸手轻抚上去，压抑不住地喘息起来……`,
          );
          await era.printAndWait(
            `「呜……要被顶坏了……${heart(1)} 好羞人，可是不要停嘛${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「好、好舒服……${heart(1)} 感觉整个人都被贯穿了……${heart(1)}」`,
          );
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「${target_name}这么不乖的小穴……求你多欺负一下嘛${heart(1)}」`,
          );
        }
        // CFLAG:324  = 6（变量语义：CFLAG 族，324）
        kojo.背面座位 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.背面座位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「人家${heart(1)} 好、好舒服！主人抱紧我${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}双手揉捏着${target_name}柔软的胸口，下身也愈发用力地向上顶动。`,
          );
          await era.printAndWait(
            `「呜……不用那么克制也没关系……请、请更用力地抱紧我，不要松手${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「呜啊啊……肉棒的形状，里面已经清清楚楚记住了……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}往后紧贴着${player_name}，羞怯地扭动小腹去蹭体内的炙热……`,
          );
        } else {
          await era.printAndWait(`「${sc()}也……也想自己动给主人看……呜啊啊！」`);
          await era.printAndWait(
            `${target_name}发着抖向上抬起腰身，${player_name}顺势追击般再次深深顶入……`,
          );
        }
        // CFLAG:324  = 5（变量语义：CFLAG 族，324）
        kojo.背面座位 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (era.get(`abl:${target}:2`) || 0) >= 3 &&
        (kojo.背面座位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜……好舒服……对不起，腰自己动起来了……停不下来……」`);
        await era.printAndWait(
          `${target_name}的腰身不受控制地上下晃动，眼眶泛红地迎合着涌上的快感……`,
        );
        // CFLAG:324  = 4（变量语义：CFLAG 族，324）
        kojo.背面座位 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.背面座位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「我还不太习惯从后面被抱住……好害怕……求你轻一点……」`);
        await era.printAndWait(
          `${target_name}小声哀求着想往前躲，却被${player_name}扣回怀里再次深深顶入……`,
        );
        // CFLAG:324  = 3（变量语义：CFLAG 族，324）
        kojo.背面座位 = 3;
      } else if (kojo.背面座位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不要！看不见后面好可怕……放开我！」`);
        await era.printAndWait(
          `${player_name}从身后牢牢扣住${target_name}发抖的腰，不容抗拒地深深顶入……`,
        );
        // CFLAG:324  = 2（变量语义：CFLAG 族，324）
        kojo.背面座位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 26) {
    if (kojo.正常位肛交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「呜啊啊……后面……${heart(1)} 整根都进来了……好羞耻，可怎么这么舒服……${heart(1)}」`,
        );
        await era.printAndWait(
          `「啊……连这里也要被魔王大人彻底记住形状了呢……${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}红着脸小声笑着，后穴不自觉地缩紧夹住……`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「${sc()}后面的小穴……只要主人喜欢，碰哪里都可以……${heart(1)}」`,
        );
        await era.printAndWait(
          `「只要主人开心、不会厌烦我……用后面也可以的……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}虽然羞得耳根发烫，还是乖乖伸手掰开臀肉迎接${player_name}的进入……`,
        );
      } else if (has_body_gap(target, 26)) {
        await era.printAndWait(
          `「等、等一下！前面已经被你欺负得够惨了，怎么还要往从来没用过的后面进……那里太窄了，会疼的，求你停下……」`,
        );
        await era.printAndWait(
          `${target_name}慌乱地抓住你的手腕，发软的腰肢却无力挣脱，只能含着泪僵在原地。`,
        );
      } else {
        await era.printAndWait(`「不要！那里不行……绝对不行……好痛！啊啊啊！」`);
        await era.printAndWait(
          `哭喊着的${target_name}被牢牢按住，${player_name}毫不留情地从后穴挺身刺入……`,
        );
      }
      // CFLAG:TARGET:327  = 1（变量语义：CFLAG 族，TARGET:327）
      kojo.正常位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.正常位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `${maybe_opener('shoulder', target, 0.15)}「呜啊${heart(1)} ${sc()}居然……连后面被插进来都这么开心……好丢人……${heart(1)}」`,
          );
          await era.printAndWait(`「要、要去了……用后面也能这么舒服，人家真是个大变态呢……${heart(1)}」`);
          await era.printAndWait(
            `${target_name}羞红着脸小声吐露下流的念头，惹得${player_name}抽插得更起劲了……`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「呜……后面要被玩坏了……可、可好舒服，完全夹不住了啦${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}带着哭腔欢喜地哽咽着，缩紧的后穴把${player_name}的阴茎死死吸住。`,
          );
          await era.printAndWait(
            `「人家早就只听魔王大人的话了……连后面也全是你的，再用力顶进来嘛${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「呜啊${heart(1)}……后面的麻意一直往肚子深处钻……整个人都要化掉了${heart(1)}」`,
          );
          await era.printAndWait(
            `「好害羞……可求你以后也多疼爱后面好不好……${heart(1)}」`,
          );
          await era.printAndWait(`${target_name}眼尾湿红，羞怯又讨好地仰望着你……`);
        }
        // CFLAG:327  = 7（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.正常位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜啊${heart(1)}……后面的热意散开来了……好舒服，腿都软了${heart(1)}」`,
        );
        await era.printAndWait(`「虽然好羞耻……可请一直这么从后面欺负我吧……${heart(1)}」`);
        // CFLAG:327  = 6（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.正常位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「啊！后面里面被搅得好满……主人、好舒服呜啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `「呜哈……怎么这么舒服……脑子都要晕过去了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}眼角泛泪却露出依赖的神色，彻底沉溺在后穴传来的快感里……`,
          );
        } else {
          await era.printAndWait(
            `「后面要被撑坏了……主人、抱紧我嘛……${heart(1)}」`,
          );
          await era.printAndWait(
            `「连这里以后也只留给主人一个人……所以不要丢下我好不好${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}唇角挂着湿润的水光，紧紧揪着床单沉醉在后穴的欢愉中……`,
          );
        }
        // CFLAG:327  = 5（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.正常位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「只要主人想要……后面也可以的……呜、嗯啊？」`);
        await era.printAndWait(
          `${target_name}羞红了整张脸，一边被侵犯着后穴，一边忍不住漏出甜腻的轻喘……`,
        );
        // CFLAG:327  = 4（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 4;
      } else if (
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.正常位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「后面……好奇怪……对不起，身子一直在发抖……」`);
        await era.printAndWait(`${target_name}羞耻得抬手捂住发烫的脸颊……`);
        // CFLAG:327  = 3（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 3;
      } else if (kojo.正常位肛交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不、不要……好痛……求求你快停下……」`);
        await era.printAndWait(
          `哭叫着的${target_name}被牢牢按在身下，${player_name}径直从后穴挺入……`,
        );
        // CFLAG:327  = 2（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 27) {
    if (kojo.背后位肛交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「这次是……${heart(1)} 从后面欺负屁股洞洞吗……好羞人，可没关系哦${heart(1)}」`,
        );
        await era.printAndWait(
          `「呜啊啊……插得好深……后面里面要被你顶坏了啦${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「从、从后面进来……还要用屁股那里吗……好、好的，主人轻一点哦${heart(1)}」`);
        await era.printAndWait(`「呜……好厉害……这么羞人的地方怎么也这么麻……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}向后仰起脊背，带着颤音溢出一声欢喜的轻吟……`,
        );
      } else if (has_body_gap(target, 27)) {
        await era.printAndWait(
          `「从背后按着我往后面来吗……别处明明还没缓过劲来，那里又紧又生涩，我真的撑不住的……」`,
        );
        await era.printAndWait(
          `${target_name}把脸埋进臂弯里小声求饶，纤细的脊背因恐惧和羞耻绷成了一道弓。`,
        );
      } else {
        await era.printAndWait(`「不要！别那么用力……真的不行……好痛啊！」`);
        await era.printAndWait(
          `${target_name}被你牢牢按住腰背，从后穴狠狠贯穿了……`,
        );
      }
      // CFLAG:TARGET:328  = 1（变量语义：CFLAG 族，TARGET:328）
      kojo.背后位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.背后位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「呜啊${heart(1)} 才顶进去这么一点${heart(1)} 就已经发软了……好丢人${heart(1)}」`,
          );
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「后、后面什么时候变得这么敏感了……呜……好麻好舒服${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「呜嗯${heart(1)} 这么不知羞耻的${target_name}……求你再用力顶进后面嘛${heart(1)}」`,
          );
          await era.printAndWait(
            `「嗯啊${heart(1)}……主人的肉棒${heart(1)}……好烫、顶得太深了……呜啊啊${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「呼……后面的小穴早就为你准备好了${heart(1)} 就算不碰前面也没关系……请多欺负这里吧${heart(1)}」`,
          );
          await era.printAndWait(
            `「呜……好害羞，可请把我变成只属于主人的后穴玩具吧……${heart(1)}」`,
          );
        }
        // CFLAG:328  = 7（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.背后位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜啊${heart(1)} 只是轻轻一顶${heart(1)} 就浑身发软了……好厉害${heart(1)}」`,
        );
        await era.printAndWait(
          `「后、后面居然变得这么敏感……好羞耻，可又好舒服${heart(1)}」`,
        );
        // CFLAG:328  = 6（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.背后位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「要、要去了！原来后面也能这么舒服……主人抓紧我${heart(1)}」`,
          );
          await era.printAndWait(
            `「还、还想要更多……主人别停，继续欺负人家后面嘛${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}一下又一下用力挺动，${target_name}温热的臀肉被撞得泛红发颤……`,
          );
        } else {
          await era.printAndWait(`「后面……好舒服……舒服得脑子都要坏掉了！」`);
          await era.printAndWait(
            `「塞满了……里面全都是主人的形状，好安心好喜欢${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}的阴茎整根没入${target_name}的后庭，湿热的肠壁紧贴着抽动不断翻卷……`,
          );
        }
        // CFLAG:328  = 5（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.背后位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人的体温……从后面传过来好暖和，好舒服啊……」`);
        await era.printAndWait(
          `${target_name}的后穴下意识地缩紧，死死缠住${player_name}的阴茎不肯放……`,
        );
        // CFLAG:328  = 4（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 4;
      } else if (
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.背后位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「好舒服……对不起，后面好像都要化掉了……」`);
        await era.printAndWait(
          `${target_name}发着抖抬起臀部，${player_name}毫不犹豫地再次顶入……`,
        );
        // CFLAG:328  = 3（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 3;
      } else if (kojo.背后位肛交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「求求你……好痛……放过我吧……不要再进来了……」`);
        await era.printAndWait(
          `${player_name}无视身下细弱的哭求，用力挺进了${target_name}的后穴……`,
        );
        // CFLAG:328  = 2（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 28) {
    if (kojo.对面座位肛交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「呜啊……顶到底了……后面整根都被塞满了……${heart(1)}」`);
        await era.printAndWait(`「好害羞……可还想再吃深一点嘛${heart(3)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「这样面对面看着主人的脸……心跳好快，好喜欢你呢……」`);
        await era.printAndWait(`「暖呼呼的快感，正从后面一点点散遍全身……」`);
      } else if (has_body_gap(target, 28)) {
        await era.printAndWait(
          `「明知道我后面从来没习惯过，还要面对面抱着往下压……别、别这样看着我哭出来的样子，太丢人了……」`,
        );
        await era.printAndWait(
          `${target_name}羞愤交加地偏过通红的脸，腿根发软却不得不紧贴着你承受那份酸胀。`,
        );
      } else {
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「不、不要……顶得太深了！全、全都进到里面去了……好痛！」`,
        );
      }
      // CFLAG:TARGET:329  = 1（变量语义：CFLAG 族，TARGET:329）
      kojo.对面座位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.对面座位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「呜啊啊${heart(1)} 后面又胀又麻……好害羞，可请再用力往上顶顶我${heart(3)}」`,
          );
          await era.printAndWait(
            `${target_name}软绵绵地瘫在怀里喘气，嘴里却仍怯生生地乞求${player_name}继续顶弄……`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「不要停${heart(1)}……好羞人，可快感停不下来……${sc()}要被顶坏了啦${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}红着脸抱紧${player_name}的腰，小声讨要着更多……`,
          );
        } else {
          await era.printAndWait(
            `「呜啊……顶到最深处了……整根都吃进去了${heart(1)}」`,
          );
          await era.printAndWait(
            `「后面已经麻得快去了${heart(1)}……好丢人，可请全都塞进来吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}带着鼻音撒娇般抱紧了${player_name}……`,
          );
        }
        // CFLAG:329  = 7（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.对面座位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜啊……顶到底了……后面整根都被填满了${heart(1)}」`);
        await era.printAndWait(
          `「后面已经麻得受不了了${heart(1)}……求你别拔出去，全都塞进来吧${heart(1)}」`,
        );
        // CFLAG:329  = 6（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.对面座位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「啊……主人！抱紧我……再用力顶上来嘛${heart(1)}」`);
          await era.printAndWait(
            `${target_name}发着抖紧紧搂住${player_name}的腰，像是怕被松开似的一味往怀里贴……`,
          );
        } else {
          await era.printAndWait(`「主人……里面热乎乎的，感觉好奇怪呀……」`);
          await era.printAndWait(
            `${target_name}被${player_name}强力的顶弄折腾得浑身脱力，只能挂在肩头小声喘息……`,
          );
        }
        // CFLAG:329  = 5（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.对面座位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哈啊……主人……好喜欢你……不要离开我……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}一边承受着顶弄，一边把脸埋在${player_name}耳边小声倾诉依恋……`,
        );
        // CFLAG:329  = 4（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 4;
      } else if (
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.对面座位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「后面的小穴……好麻好舒服……对不起，好像快要去了……」`);
        // CFLAG:329  = 3（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 3;
      } else if (kojo.对面座位肛交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「又、又全部塞进来了……好痛……求你慢一点……」`);
        // CFLAG:329  = 2（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 29) {
    if (kojo.背面座位肛交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「呜啊${heart(1)} 后面居然已经这么听话了……好羞人${heart(1)}」`,
        );
        await era.printAndWait(`「整个后穴都被塞得满满的……一动就发麻……${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「主人……从后面紧紧抱住我好不好……看不到你我会害怕……」`);
        await era.printAndWait(
          `「虽然还是有点紧张……啊、呜啊……进、进来了……${heart(1)}」`,
        );
        await era.printAndWait(`「这样背靠着主人感受你在里面……心里又慌又暖和呢……」`);
      } else if (has_body_gap(target, 29)) {
        await era.printAndWait(
          `「身子前头已经被你撩得发软了，现在又把我抱在怀里往后面沉……那里还紧得厉害，请你先松一松手……」`,
        );
        await era.printAndWait(
          `${target_name}背靠在你胸前瑟瑟发抖，连扶住你手臂的指尖都泛了白。`,
        );
      } else {
        await era.printAndWait(`「啊、好痛！不要往下压了……太深了，好可怕！」`);
      }
      // CFLAG:TARGET:330  = 1（变量语义：CFLAG 族，TARGET:330）
      kojo.背面座位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.背面座位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「呜啊${heart(1)} 后面里面全都变成大肉棒的形状了${heart(1)} 求你别拔出去嘛${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的后穴阵阵收紧，像是舍不得似的死死缠住${player_name}的阴茎……`,
          );
        } else {
          await era.printAndWait(
            `「后面好舒服${heart(1)}……好羞耻，可求你再用力顶进来吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}红着耳根主动轻晃臀部，用后穴一点点吞吐着${player_name}的阴茎……`,
          );
        }
        // CFLAG:330  = 7（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.背面座位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「后面好麻好舒服${heart(1)}……虽然好害羞，可请再用力一点吧${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}羞怯地摇晃着腰臀，后穴却不自觉地主动吞吐着${player_name}的阴茎……`,
        );
        // CFLAG:330  = 6（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.背面座位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「后面……好舒服……主人抱紧我，要撑不住了呜啊啊！」`);
          await era.printAndWait(
            `${target_name}紧紧抓着${player_name}的手臂，腰臀主动上下晃动着吞吐……`,
          );
        } else {
          await era.printAndWait(`「好舒服……主人！别拔出去，一直留在里面好不好！」`);
          await era.printAndWait(
            `${target_name}的后穴阵阵痉挛收缩，拼命缠紧${player_name}的阴茎……`,
          );
        }
        // CFLAG:330  = 5（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.背面座位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「哈啊……主人……被你从后面抱着，连后面都变得好舒服呢……」`);
        await era.printAndWait(
          `${target_name}靠在怀里轻晃着臀部，后穴柔顺地吞吐着${player_name}的阴茎……`,
        );
        // CFLAG:330  = 4（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 4;
      } else if (
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.背面座位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「后面的小穴……好热好麻……呜啊，对不起，居然觉得好舒服……」`,
        );
        await era.printAndWait(
          `${target_name}被开发得越发敏感，发着抖扭动腰身沉浸在陌生的快感里……`,
        );
        // CFLAG:330  = 3（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 3;
      } else if (kojo.背面座位肛交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不要……里面胀胀的好奇怪……放开我……」`);
        // CFLAG:330  = 2（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 30) {
    const _rod_30 = player_rod_mode();
    if (_rod_30 !== 'penis') {
      return await speak_rod_branch_K2(30, _rod_30, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.手淫 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「呜……大肉棒在手心里一跳一跳的${heart(1)} 好烫……好害羞，可摸起来让人停不下来呢${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}耳根通红，纤细的手指却主动缠紧了${player_name}的阴茎……`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「主人的这里好烫……我会轻一点、好好帮你弄舒服的，别嫌我笨手笨脚哦。」`);
        await era.printAndWait(
          `${target_name}脸上泛起红晕，手指小心翼翼又紧贴着缠上${player_name}的阴茎……`,
        );
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(
          `「像这样用手帮你可以吗……对不起，我手还在抖，没弄疼你吧……」`,
        );
      } else {
        await era.printAndWait(`「不、不要……这么滚烫的东西，用手去碰好可怕……手在发抖……」`);
        await era.printAndWait(
          `${target_name}提心吊胆地伸出指尖，轻轻碰着${player_name}的阴茎……`,
        );
      }
      // CFLAG:TARGET:331  = 1（变量语义：CFLAG 族，TARGET:331）
      kojo.手淫 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.手淫 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「呜……大肉棒正在被人家握在手里套弄着……${heart(1)} 好羞人，可手心好烫${heart(1)}」`,
          );
          await era.printAndWait(
            `「啊${heart(1)}……只是用手握着，我下面就已经湿透了……${heart(1)} 真是丢死人了啦${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}羞红着脸颊，手里套弄${player_name}阴茎的动作却越来越卖力……`,
          );
        } else {
          await era.printAndWait(
            `「呜……大肉棒一直在手心里跳呢${heart(1)} 好想快点让它插进下面来呀${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}红着脸轻柔地上下套弄着${player_name}的阴茎，眼角满是羞怯的期待。`,
          );
          await era.printAndWait(
            `「想射的话，直接射在${sc()}手上也可以哦${heart(1)} 这样握着舒服吗${heart(1)}」`,
          );
        }
        // CFLAG:331  = 7（变量语义：CFLAG 族，331）
        kojo.手淫 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.手淫 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜……大肉棒好精神，在手心里一跳一跳的${heart(1)} 真想快点吃进下面去呀${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}羞怯地咬着唇，套弄${player_name}阴茎的手却越来越紧、越来越快……`,
        );
        // CFLAG:331  = 6（变量语义：CFLAG 族，331）
        kojo.手淫 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.手淫 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「主人，这样套弄舒服吗？要是太轻了，你一定要告诉我哦……」`);
          await era.printAndWait(
            `${target_name}仰起脸小心翼翼地看着你的神色，手里认真地搓揉着${player_name}的阴茎……`,
          );
        } else {
          await era.printAndWait(
            `「已经变得这么硬邦邦的了……好烫……主人，我可以偷偷亲一下吗……」`,
          );
          await era.printAndWait(
            `${target_name}满眼依恋地卖力套弄着${player_name}的阴茎，生怕哪里做得不够好……`,
          );
        }
        // CFLAG:331  = 5（变量语义：CFLAG 族，331）
        kojo.手淫 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.手淫 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人的肉棒好烫……我再多用一点力气好不好？」`);
        await era.printAndWait(
          `${target_name}带着讨好的浅笑，专心致志地上下抚弄着${player_name}的阴茎……`,
        );
        // CFLAG:331  = 4（变量语义：CFLAG 族，331）
        kojo.手淫 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.手淫 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「好热……在手心里跳得好厉害……这样弄，应该没惹你生气吧……」`);
        await era.printAndWait(
          `${target_name}虽仍有些紧张，手里却已乖巧熟练地套弄起${player_name}的阴茎……`,
        );
        // CFLAG:331  = 3（变量语义：CFLAG 族，331）
        kojo.手淫 = 3;
      } else if (kojo.手淫 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不要……好烫好可怕……手、手不敢动……」`);
        await era.printAndWait(
          `${target_name}一副快要哭出来的模样，提心吊胆地碰着${player_name}的阴茎……`,
        );
        // CFLAG:331  = 2（变量语义：CFLAG 族，331）
        kojo.手淫 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 31) {
    if (kojo.口交_奴 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「呜……要用嘴巴含住吗${heart(1)} 好、好害羞，可是没关系哦${heart(1)}」`,
        );
        await era.printAndWait(
          `「唔${heart(1)}……嗯呜${heart(1)}……又烫又浓……嘴里全都是魔王大人的味道……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}红着脸发出细弱的呜咽，笨拙又急切地伸出舌尖舔弄${player_name}的阴茎……`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「啊唔……嗯……呼……肉棒在嘴里一跳一跳的，好烫……${heart(1)}」`,
        );
        await era.printAndWait(
          `「主人的味道……好喜欢……${heart(1)} 唔嗯……唔嗯${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}乖乖跪坐在${player_name}两腿之间，双手扶着大腿认真吮吸起来……`,
        );
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(`「用嘴巴的话……我、我会照做的……」`);
        await era.printAndWait(`「只、只是轻轻舔一下的话，应该没关系吧……」`);
      } else if (has_body_gap(target, 31)) {
        await era.printAndWait(
          `「身子已经被你折腾成这样了，现在还要我跪下来用嘴含住吗……我、我从来没做过这种事，怕弄不好又惹你生气……」`,
        );
        await era.printAndWait(
          `${target_name}跪坐在你身前，腿根仍在不停发抖，犹豫了许久才怯生生地凑近过来。`,
        );
      } else {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「那里……不、不舔不行吗……好可怕……」`);
        await era.printAndWait(
          `${target_name}缩在${player_name}胯下，发着抖迟疑地伸出舌尖轻碰你的阴茎……`,
        );
      }
      // CFLAG:TARGET:332  = 1（变量语义：CFLAG 族，TARGET:332）
      kojo.口交_奴 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.口交_奴 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「呜……要用嘴帮魔王大人弄舒服吗${heart(1)} 虽、虽然好羞人，可是我很乐意哦${heart(1)}」`,
          );
          await era.printAndWait(
            `「唔${heart(1)}……嗯呜${heart(1)}……好烫……嘴里被塞得满满的好安心${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}眼尾泛红地发出细碎呜咽，熟练地用温软的舌头裹住${player_name}的阴茎……`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「呜……好丢人${heart(1)}……可只要一含住主人的肉棒${heart(1)}……脑子里就什么都装不下了……${heart(1)}」`,
          );
          await era.printAndWait(
            `「嘴巴早就习惯这根大肉棒的形状了……哈啊……好浓${heart(1)}……前端漏出来的汁水……我全咽下去哦${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}羞怯地用舌尖缠绕着前端反复舔舐，喉间发出一阵阵湿润的啜吸声……`,
          );
        } else {
          await era.printAndWait(
            `「呜哈${heart(1)}……${sc()}的嘴巴……请塞到最里面吧……唔唔${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}的肉棒整根没入${target_name}口中，深深抵住了柔软的喉口。`,
          );
          await era.printAndWait(
            `「嘴巴已经彻底记住这根大肉棒了${heart(1)}……呜嗯${heart(1)}……虽然好害羞……可想射的话直接射进嘴里吧${heart(1)}」`,
          );
        }
        // CFLAG:332  = 5（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.口交_奴 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「啊唔……嗯……呼……肉棒在嘴里跳得好厉害……主人舒服吗……${heart(1)}」`,
          );
          await era.printAndWait(
            `「主人的肉棒……好烫好喜欢……${heart(1)} 唔嗯……别推开我${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}用舌尖温柔细致地裹弄着${player_name}的阴茎，抬眼望向你时满是依赖的笑意……`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「呜哈……好硬好烫……主人的这里好精神呢……${heart(1)}」`,
          );
          await era.printAndWait(
            `「全身上下都只属于主人一个人${heart(1)}……无论用哪里都可以……想射出来就直接给我吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}湿漉漉地仰望着${player_name}，舌尖贴着柱身乖巧地打着转……`,
          );
        } else {
          await era.printAndWait(
            `「啊唔${heart(1)}……呜嗯${heart(1)}……嗯……嗯啊${heart(3)}」`,
          );
          await era.printAndWait(
            `${target_name}收起牙齿小心避开，只用温软湿滑的舌面仔细缠绕舔弄着顶端。`,
          );
          await era.printAndWait(
            `脸颊绯红的${target_name}眯起湿润的眼睛，愈发卖力地含吮起肉棒……`,
          );
        }
        // CFLAG:332  = 4（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.口交_奴 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……嗯……这样含着可以吗……没有弄疼你吧……？」`);
        await era.printAndWait(`${target_name}怯生生地仰望你的脸色，小心翼翼地用嘴轻吮着……`);
        // CFLAG:332  = 3（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 3;
      } else if (kojo.口交_奴 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不要……呜……居然要用嘴巴含住那里……好可怕……」`);
        await era.printAndWait(
          `${target_name}眼眶里泪珠直打转，怕惹你生气只能硬着头皮小口舔弄${player_name}的阴茎……`,
        );
        // CFLAG:332  = 2（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 32) {
    const _rod_32 = player_rod_mode();
    if (_rod_32 !== 'penis') {
      return await speak_rod_branch_K2(32, _rod_32, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.乳交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「呜啊……连${sc()}的胸口也要这样欺负吗……好害羞${heart(1)}」`);
        await era.printAndWait(
          `「可、可是用胸夹住什么的${heart(1)} 还没试过呢${heart(1)} 好紧张，可我会努力让你舒服的${heart(1)}」`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(
            `「呜……总算觉得${sc()}这对大胸部……派上用场了呢${heart(1)}」`,
          );
        }
        await era.printAndWait(
          `${target_name}耳尖通红地抿唇浅笑，主动托起胸口紧紧夹住${player_name}的阴茎……`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「用${sc()}的胸口也能让主人舒服的话……我就好开心了，主人别嫌我笨拙哦。」`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(`「我记得主人说过……喜欢大大的胸口呢${heart(1)}」`);
        }
        await era.printAndWait(
          `${target_name}带着几分羞怯与雀跃，柔顺地用丰盈的胸口裹住${player_name}的阴茎……`,
        );
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(`「用、用胸口夹住吗？……只、只要魔王大人不生气，我会照做的……」`);
        await era.printAndWait(`${target_name}紧张地抿着唇，小心翼翼地用胸口夹住你的阴茎……`);
      } else {
        await era.printAndWait(`「用胸口夹住那里……好、好丢人……」`);
        await era.printAndWait(
          `${target_name}羞得满脸通红，手足无措地用胸口轻夹住${player_name}的阴茎……`,
        );
      }
      // CFLAG:TARGET:333  = 1（变量语义：CFLAG 族，TARGET:333）
      kojo.乳交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.口交_奴 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「呼……大肉棒在胸口中间跳得好厉害${heart(1)}……贴着好烫好酥麻${heart(1)}」`,
          );
          await era.printAndWait(
            `「哈呜……好奇怪${heart(1)} 明明只是用胸口夹着……可下面怎么也跟着发软了${heart(1)}」`,
          );
          if (
            era.get(`talent:${target}:110`) === 1 ||
            era.get(`talent:${target}:114`) === 1 ||
            era.get(`talent:${target}:119`) === 1
          ) {
            await era.printAndWait(
              `「呜啊……胸口生得这么大真是太好了${heart(1)} 能整根包住魔王大人呢${heart(1)}」`,
            );
          }
          await era.printAndWait(
            `${target_name}羞红着脸托起胸口，愈发主动地上下摩擦着${player_name}的阴茎……`,
          );
        } else {
          await era.printAndWait(`「呜……虽然好害羞，可被这样蹭着胸口好喜欢呢${heart(1)}」`);
          await era.printAndWait(
            `「呼……感觉胸口全都被热气包住了${heart(1)} 好开心……再多动一动嘛${heart(1)}」`,
          );
          if (
            era.get(`talent:${target}:110`) === 1 ||
            era.get(`talent:${target}:114`) === 1 ||
            era.get(`talent:${target}:119`) === 1
          ) {
            await era.printAndWait(
              `${maybe_opener('gaze', target, 0.15)}「呜呼${heart(1)}……${sc()}的大胸口……又要被你弄得黏糊糊的了呢${heart(1)}」`,
            );
          }
          await era.printAndWait(
            `${target_name}咬着下唇托紧胸口，顺着${player_name}的阴茎卖力地上下滑动……`,
          );
        }
        // CFLAG:333  = 7（变量语义：CFLAG 族，333）
        kojo.乳交 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.口交_奴 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜……魔王大人很喜欢${sc()}的胸口吗${heart(1)}」`);
        await era.printAndWait(
          `「好害羞……可只要你想用胸口夹着${heart(1)} 随时都可以找人家哦${heart(1)}」`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(
            `「呜呼${heart(1)}……${sc()}的大胸口……又要被你射得热乎乎黏糊糊了呢${heart(1)}」`,
          );
        }
        await era.printAndWait(
          `${target_name}泛起羞怯又满足的红晕，温软地用胸口夹紧${player_name}的阴茎……`,
        );
        // CFLAG:333  = 6（变量语义：CFLAG 族，333）
        kojo.乳交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.乳交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「哈……主人……这样用胸口夹着舒服吗？别不说话，我会不安的……」`);
          if (
            era.get(`talent:${target}:110`) === 1 ||
            era.get(`talent:${target}:114`) === 1 ||
            era.get(`talent:${target}:119`) === 1
          ) {
            await era.printAndWait(
              `「呜啊${heart(1)} 大肉棒被夹得紧紧的，好烫呢${heart(1)}」`,
            );
          }
          await era.printAndWait(
            `「呼……${sc()}连胸口都被蹭得发烫……身子也跟着热起来了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}眉眼弯弯地仰望你，用胸口紧紧夹住${player_name}的阴茎上下轻蹭……`,
          );
        } else {
          await era.printAndWait(
            `「用${sc()}的胸口也能让主人舒服……我好开心，主人一直看着我好不好。」`,
          );
          if (
            era.get(`talent:${target}:110`) === 1 ||
            era.get(`talent:${target}:114`) === 1 ||
            era.get(`talent:${target}:119`) === 1
          ) {
            await era.printAndWait(
              `「主人以前说过……喜欢大大的胸口呢${heart(1)}」`,
            );
          }
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呼……大肉棒贴着胸口好热……好喜欢你的体温${heart(1)}」`);
          await era.printAndWait(
            `${target_name}含着依恋的笑意，用柔软的胸口温柔包住${player_name}的阴茎……`,
          );
        }
        // CFLAG:333  = 5（变量语义：CFLAG 族，333）
        kojo.乳交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.乳交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「只要主人喜欢，${sc()}的胸口随时都可以给你夹着……我好开心。」`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(`「主人说过……喜欢大大的胸口呢${heart(1)}」`);
        }
        await era.printAndWait(
          `${target_name}红着脸颊，温顺地用胸口裹紧${player_name}的阴茎……`,
        );
        // CFLAG:333  = 4（变量语义：CFLAG 族，333）
        kojo.乳交 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.乳交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「你舒服就好……只要没惹你生气，${sc()}就安心了……」`);
        await era.printAndWait(
          `${target_name}害羞地垂下眼睫，乖乖用胸口夹住${player_name}的阴茎……`,
        );
        // CFLAG:333  = 3（变量语义：CFLAG 族，333）
        kojo.乳交 = 3;
      } else if (kojo.乳交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「这样夹着……真的会舒服吗……我怕弄不好……」`);
        await era.printAndWait(
          `${target_name}手忙脚乱地托起胸口，笨拙地夹住${player_name}的阴茎……`,
        );
        // CFLAG:333  = 2（变量语义：CFLAG 族，333）
        kojo.乳交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 33) {
    const _rod_33 = player_rod_mode();
    if (_rod_33 !== 'penis') {
      return await speak_rod_branch_K2(33, _rod_33, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.股间性交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「呜啊……大肉棒已经滚烫成这样了……好害羞，可用大腿夹着也可以哦${heart(1)}」`,
        );
        await era.printAndWait(
          `「呜嗯${heart(1)}……贴着腿根来回磨蹭的热度……让人家腿都要站不稳了${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「只要主人喜欢，用腿夹着也可以……这样蹭着真的舒服吗……${heart(1)}」`,
        );
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「主人老是欺负我最怕痒的地方……」`);
      } else {
        await era.printAndWait(`「夹紧大腿……这样就可以了吗……好紧张……」`);
      }
      // CFLAG:TARGET:334  = 1（变量语义：CFLAG 族，TARGET:334）
      kojo.股间性交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`talent:${target}:0`) === 1 &&
        (kojo.股间性交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜啊……求你别再光在外面蹭来蹭去了……${heart(1)} ${sc()}好想真的被你顶进来呀……${heart(1)}」`,
        );
        await era.printAndWait(
          `「明、明明还是第一次……${heart(1)} 可被这根滚烫的肉棒一直磨着入口，我快忍不住了啦……${heart(1)}」`,
        );
        await era.printAndWait(
          `「顶偏了啦！${heart(1)} 明明就在洞口边上了……${heart(1)} 呜、真坏心眼，快点进来嘛${heart(1)}」`,
        );
        // CFLAG:334  = 6（变量语义：CFLAG 族，334）
        kojo.股间性交 = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.股间性交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜哈……大肉棒好烫……光是用大腿夹着蹭，就已经麻得受不了了${heart(1)}」`,
        );
        await era.printAndWait(
          `「呜啊啊${heart(1)}……肉棒贴着软肉来回磨蹭的热度……好羞人好舒服${heart(1)}」`,
        );
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「腿根深处……已经湿得一塌糊涂了……呜啊啊${heart(1)}」`,
        );
        // CFLAG:334  = 5（变量语义：CFLAG 族，334）
        kojo.股间性交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`talent:${target}:0`) === 1 &&
        (kojo.股间性交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「这么滚烫的大肉棒……主人什么时候才肯真正插进${sc()}里面呢……${heart(1)}」`,
        );
        await era.printAndWait(`「一直在外面蹭来蹭去……我、我好怕你是不是嫌弃我，不肯要我的第一次了……」`);
        await era.printAndWait(
          `无视她既委屈又焦急的小声呢喃，${player_name}滚烫的肉棒仍在${target_name}湿滑的腿间继续摩擦……`,
        );
        // CFLAG:334  = 4（变量语义：CFLAG 族，334）
        kojo.股间性交 = 4;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.股间性交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜……大肉棒明明都贴在洞口上了……主人怎么不插进来呢……？」`);
        await era.printAndWait(
          `${target_name}眼泪汪汪地夹紧大腿，脸上满是怕被冷落的委屈神色……`,
        );
        // CFLAG:334  = 3（变量语义：CFLAG 族，334）
        kojo.股间性交 = 3;
      } else if (kojo.股间性交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「嗯……这样夹着就行了吗……呜啊，它在腿间跳得好厉害，好可怕……」`);
        // CFLAG:334  = 2（变量语义：CFLAG 族，334）
        kojo.股间性交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 34) {
    if (kojo.骑乘位 === 0) {
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:76`) === 1) {
          if (era.get(`talent:${target}:314`) === 9) {
            await era.printAndWait(
              `「要、要人家自己坐上去吗……${sc()}还是第一次呢……好羞耻，可是又不想拒绝你……${heart(1)}」`,
            );
            await era.printAndWait(
              `「谁让是魔王大人的吩咐呢${heart(1)}……虽然腿一直在发抖，可我还是会照着你说的坐下去的……」`,
            );
            await era.printAndWait(
              `${target_name}羞得满脸通红，却还是咬着下唇主动扶住柱身，一点点沉下腰去。`,
            );
            await era.printAndWait(
              `「呜啊啊……呼……魔王大人的肉棒${heart(1)}……和${sc()}的小穴${heart(1)}……彻底连在一起了啊${heart(1)}」`,
            );
            await era.printAndWait(
              `「不行了……呜啊${heart(1)}……都还没开始动呢，里面就已经发软了${heart(1)} 啊啊啊${heart(1)}」`,
            );
          } else {
            if (era.get(`talent:${target}:317`) === 4) {
              await era.printAndWait(
                `「呜……${heart(1)} ${sc()}的第一次……本来就是留给魔王大人的呀${heart(1)}」`,
              );
              await era.printAndWait(
                `${maybe_opener('shoulder', target, 0.15)}「啊、呜……没关系的……虽然有点刺痛，可我能忍住……啊啊啊${heart(1)}」`,
              );
              await era.printAndWait(
                `不知为何${target_name}脑中掠过故乡恋人早已模糊的脸，转眼又被羞耻与燥热彻底淹没。`,
              );
              await era.printAndWait(
                `${target_name}发着抖迟疑了一拍，${player_name}便顺势托腰往下一按，殷红的血丝顺着结合处滑落。`,
              );
              await era.printAndWait(
                `「哈啊……好胀……以后这个小穴就彻底只属于魔王大人一个人了${heart(1)}」`,
              );
              await era.printAndWait(
                `「呜啊${heart(1)}……怎么掉眼泪了……不是难过啦……是终于完全交给魔王大人了，太开心了才哭的……」`,
              );
            } else {
              await era.printAndWait(
                `「呜……${heart(1)} ${sc()}的第一次……一直都是留给魔王大人的呢${heart(1)}」`,
              );
              await era.printAndWait(
                `「啊、呜……没关系的……只是有点痛，请别推开我……啊啊啊${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}发着抖一点点坐到底，痛得倒抽一口冷气，呼吸急促而艰难。`,
              );
              await era.printAndWait(
                `「哈啊……全吃进去了……以后这里就只听魔王大人的话了${heart(1)}」`,
              );
              await era.printAndWait(
                `「呜啊${heart(1)}……好害羞……可以后还要和魔王大人做更多更亲密的事哦${heart(1)}」`,
              );
            }
          }
        } else if (era.get(`talent:${target}:85`) === 1) {
          if (era.get(`talent:${target}:314`) === 9) {
            await era.printAndWait(
              `「呜……魔王大人……${sc()}本来就是属于你的，所以就算害怕我也会自己坐上去……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}强忍着紧张露出乖巧的笑，慢慢坐到了底。撕裂般的痛楚袭来时，她浑身一颤。`,
            );
            await era.printAndWait(
              `「里面……好痛……可终于和主人合为一体了……我、我好开心${heart(1)}」`,
            );
            await era.printAndWait(
              `「嗯呜……啊${heart(1)}……明明还很痛……${heart(1)} 可是一想到不能让主人失望，腰就自己动起来了${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}死死抓着你的胸襟，发抖着轻扭腰肢，一点点将整根阴茎吞入最深处。`,
            );
            await era.printAndWait(
              `「呜啊……主人的大肉棒好烫好满${heart(1)} 抱着你我就一点都不怕了${heart(1)}」`,
            );
          } else {
            if (era.get(`talent:${target}:317`) === 4) {
              await era.printAndWait(
                `「呼……${sc()}的第一次……是亲手献给……呜啊……魔王大人的……！」`,
              );
              await era.printAndWait(
                `${target_name}滚落欢喜的泪珠，随着那层阻碍被刺穿，${player_name}的整根阴茎彻底没入体内。`,
              );
              await era.printAndWait(
                `「呜啊……${sc()}的一切以后都只属于主人了……求你永远别放开我……啊啊啊！」`,
              );
              await era.printAndWait(
                `${target_name}心头恍惚掠过某个人的名字，却很快被眼前的体温冲得一干二净……`,
              );
            } else {
              await era.printAndWait(`「主人……我的全部……都交给你保管好不好……」`);
              await era.printAndWait(
                `${maybe_opener('breath', target, 0.15)}「呜……腿好软，可我这就坐下来……主人扶稳我哦${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}含着羞怯的笑意一点点沉下腰，象征处女的阻碍被缓缓顶开。`,
              );
              await era.printAndWait(
                `「进来了……全部都顶进最深处了……好满……以后无论主人想做什么都可以……」`,
              );
              await era.printAndWait(
                `${target_name}顾不上初次撕裂的疼痛，死死抓着你的手开始笨拙地晃动腰肢……`,
              );
            }
          }
        } else {
          if (era.get(`talent:${target}:317`) === 4) {
            await era.printAndWait(`「要、要我自己坐上去吗……太硬了……好可怕！」`);
            await era.printAndWait(
              `「对不起……原谅我……不要再顶上来了……呜啊、全部都进来了……好痛啊！」`,
            );
            await era.printAndWait(
              `${target_name}浑身发抖，被迫亲手将自己的第一次交给了${player_name}。`,
            );
            await era.printAndWait(
              `剧痛中${target_name}想起故乡的恋人，为自己的懦弱无力流下了眼泪……`,
            );
          } else {
            await era.printAndWait(`「不、不要……自己坐下去太可怕了……好硬……」`);
            await era.printAndWait(`「啊！全顶进来了……好痛……求你让我起来……好痛啊！」`);
            await era.printAndWait(
              `${target_name}含着眼泪，颤抖着将自己的第一次交给了${player_name}……`,
            );
          }
        }
      } else {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「呜呼${heart(1)}……虽然好害羞，可里面咬得好紧好舒服呢${heart(1)}」`,
          );
          await era.printAndWait(`「小声说……其实这样慢慢磨，根本满足不了人家啦……${heart(1)}」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「主人躺着别动……${sc()}会努力自己扭腰的，别嫌弃我笨拙哦！」`);
          await era.printAndWait(`「主人的全吃进去了……好满好暖和……${heart(1)}」`);
        } else if (has_body_gap(target, 34)) {
          await era.printAndWait(
            `「要我自己坐上去吗……刚才已经被你弄得腿直发软了，还要我亲手往下压……我、我真的撑不住自己的……」`,
          );
          await era.printAndWait(
            `${target_name}红着眼圈虚虚扶住你的肩，腰身抖得厉害，却还是不得不一点点沉了下来。`,
          );
        } else {
          await era.printAndWait(`「不要……顶到最深处了……好痛……求你别往上顶……」`);
        }
      }
      // CFLAG:TARGET:335  = 1（变量语义：CFLAG 族，TARGET:335）
      kojo.骑乘位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.骑乘位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.printAndWait(
            `「呜啊……整根大肉棒全都吞进最深处了${heart(1)}……好胀、肚子都要被顶鼓起来了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}羞红着脸主动起伏腰肢，湿热的小穴一下下吞吐着整根阴茎。`,
          );
          await era.printAndWait(
            `「呜……主人的大肉棒好厉害${heart(1)}……再从下面重重顶上来嘛${heart(1)}……弄坏了也没关系${heart(1)}」`,
          );
        } else if (rand_n(3) === 0) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「呜啊${heart(1)}……明明好羞耻……可自己动起来居然这么舒服${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的身子随着${player_name}的挺动上下起伏，腰肢发抖却贪恋地主动往下压。`,
          );
          await era.printAndWait(
            `「啊${heart(1)}……呜嗯${heart(1)}……要去了${heart(1)}……里面要受不了了……呜啊啊！」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「这根大肉棒${heart(1)}……是${sc()}最喜欢的宝贝……谁都不许抢走哦……${heart(1)}」`,
          );
          await era.printAndWait(
            `「呜呼……好烫……顶得好深好厉害${heart(1)}……脚趾都要蜷起来了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}眼尾湿红地咬着唇，满脸羞怯又沉醉地细细感受着体内的${player_name}……`,
          );
        } else {
          await era.printAndWait(
            `「已经顶到最尽头了……啊……整根大肉棒${heart(1)}……一寸不剩全都吃进去了${heart(1)}」`,
          );
          await era.printAndWait(
            `「最深处被顶得发麻……好舒服……呜${heart(1)} 要去了${heart(1)} 要去了啦……${heart(1)}」`,
          );
          await era.printAndWait(
            `「呜……这么不害臊的${sc()}，请随便欺负吧……弄坏也没关系……从下面用力顶我嘛${heart(1)}」`,
          );
        }
        // CFLAG:335  = 6（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.骑乘位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.printAndWait(
            `「主人……想射的话直接射在里面就好……求你别拔出去，我会不安的……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}抓紧你的手腕前后摇晃腰身，一次又一次主动迎合${player_name}的深顶……`,
          );
        } else if (rand_n(3) === 0) {
          await era.printAndWait(
            `「主人的大肉棒一次比一次顶得深……好满好安心……呜啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}发着抖伏低身子，一次又一次迎合着${player_name}由下而上的撞击……`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「主人从下面这么顶上来……比我自己动更有感觉呢……抱住我嘛${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}满怀依恋地伏在${player_name}身上起伏腰肢，贪恋着由下而上的每一次顶弄……`,
          );
        } else {
          await era.printAndWait(`「主人！主人……别松手，一直看着我好不好${heart(3)}」`);
          await era.printAndWait(
            `${target_name}生怕被丢下似的拼命扭动腰肢，贪恋地紧咬着${player_name}的阴茎……`,
          );
        }
        // CFLAG:335  = 5（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (era.get(`abl:${target}:2`) || 0) >= 3 &&
        (kojo.骑乘位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.printAndWait(`「对不起……腰自己停不下来了……明明好丢人，可好舒服……咿！」`);
          await era.printAndWait(
            `${target_name}蹙着眉一副快哭出来的模样，腰肢却仍止不住地扭动迎合……`,
          );
        } else if (rand_n(3) === 0) {
          await era.printAndWait(
            `「怎么会……这么舒服……对不起，身子已经不听使唤自己动起来了！」`,
          );
          await era.printAndWait(
            `${target_name}被汹涌的快感冲垮，发着抖拼命扭动腰身索求更多……`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「不要啊……好舒服，可舒服得让人好害怕……」`);
          await era.printAndWait(
            `${target_name}伏在${player_name}身上又哭又抖，身子却不受控制地迎来了高潮……`,
          );
        } else {
          await era.printAndWait(`「不行了……腰都要软掉撑不住了……可里面好麻好舒服……咿！」`);
          await era.printAndWait(
            `${target_name}彻底输给了涌上的快感，含着泪卖力地晃动腰肢……`,
          );
        }
        // CFLAG:335  = 4（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.骑乘位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「这样……像这样慢慢动腰可以吗……没惹你生气吧……？」`);
        await era.printAndWait(`${target_name}听从你的吩咐，紧张而生硬地上下挪动着腰身……`);
        // CFLAG:335  = 3（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 3;
      } else if (kojo.骑乘位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「哈……呼……这样动对不对……我、我会努力照做的……」`);
        await era.printAndWait(`${target_name}怯生生地看着你的脸色，生硬地扭动着腰肢……`);
        // CFLAG:335  = 2（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 35) {
    if (kojo.全身擦洗 === 0 && allow_legacy_resist_first(target)) {
      if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(
          `「哈……好奇怪……明明只是贴着身子帮你擦洗，怎么心跳得这么快……」`,
        );
      } else {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「嗯、嗯……抹上泡沫这样贴着蹭，可以了吗……？」`);
        await era.printAndWait(`「呜啊对不起……身子滑溜溜的差点滑倒……别、别乱摸呀！」`);
      }
      // CFLAG:TARGET:336  = 1（变量语义：CFLAG 族，TARGET:336）
      kojo.全身擦洗 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.全身擦洗 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜呼……魔王大人觉得我身上哪里最滑最软呀……是这里，还是那里呢……${heart(1)} 真的喜欢吗${heart(1)}」`,
        );
        await era.printAndWait(
          `「好害羞${heart(1)}……既然你最喜欢这里${heart(1)}……待会儿淋满白浊的话，你会更喜欢吗？」`,
        );
        // CFLAG:336  = 5（变量语义：CFLAG 族，336）
        kojo.全身擦洗 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.全身擦洗 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「主人的身子和${sc()}都洗得香喷喷的了……能一直这么贴着你真好${heart(1)}」`,
        );
        await era.printAndWait(
          `「呜啊……不行啦……在洗澡的时候手这么不老实……痒死了${heart(1)}……呜嗯${heart(1)}」`,
        );
        // CFLAG:336  = 4（变量语义：CFLAG 族，336）
        kojo.全身擦洗 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.全身擦洗 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哎呀……${sc()}的胸口又沾上泡沫了……主人帮我冲一冲好不好${heart(1)}」`,
        );
        // CFLAG:336  = 3（变量语义：CFLAG 族，336）
        kojo.全身擦洗 = 3;
      } else if (kojo.全身擦洗 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「这样擦洗就……可以了吧……呜、手别往下面滑呀！」`);
        await era.printAndWait(`「满身泡沫滑溜溜的……站不稳了……不要这样贴过来呀！」`);
        // CFLAG:336  = 2（变量语义：CFLAG 族，336）
        kojo.全身擦洗 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 36) {
    if (kojo.骑乘位肛交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「呜啊${heart(1)}……要人家自己坐下去，用后面吃进来吗……好害羞${heart(1)}」`);
        await era.printAndWait(
          `「好厉害${heart(1)} 大肉棒在后面一跳一跳的，又胀大了${heart(1)}……腿都要软了${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「主人的大肉棒……要${sc()}自己坐上去用后面含住吗……我会努力不弄疼你的${heart(1)}」`,
        );
        await era.printAndWait(
          `「主人只要舒舒服服躺着就好……呼……好烫……后面好像都要化掉了……${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「要${sc()}自己往下坐吗……后面好紧好可怕……唔嗯……」`);
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呜啊……被撑开了……后面的小穴被撑得好满……唔……！」`);
      }
      // CFLAG:TARGET:337  = 1（变量语义：CFLAG 族，TARGET:337）
      kojo.骑乘位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.骑乘位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「呜呼……${sc()}的后面已经越来越敏感了${heart(1)}……以后就只给魔王大人一个人用哦${heart(1)}」`,
          );
          await era.printAndWait(
            `「虽然好丢人，可还想要更多嘛${heart(1)} 请用大肉棒在里面留满你的印记吧${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「呜哈${heart(1)} 顶到最里面那一点了，整个人都跟着发软发麻呢${heart(1)}」`,
          );
          await era.printAndWait(
            `「而且……被你抱着心里好踏实，腰根本停不下来自己就在晃呢${heart(1)}」`,
          );
        }
        // CFLAG:337  = 7（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.骑乘位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜……${heart(1)} 要人家自己动着用后面夹紧你吗……好害羞${heart(1)}」`,
        );
        await era.printAndWait(
          `「啊${heart(1)} 后面的小穴已经彻底记住了……一坐下去就发麻${heart(1)}……好舒服${heart(1)}」`,
        );
        // CFLAG:337  = 6（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.骑乘位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「呜啊啊……好满！后面怎么这么舒服！主人原谅我，我停不下来了！」`,
          );
          await era.printAndWait(
            `${target_name}发着抖剧烈晃动腰身，红着眼圈拼命索求更多快感……`,
          );
        } else {
          await era.printAndWait(
            `「明明是后面那里……怎么会舒服得让人想哭……主人救救我，抱紧我嘛……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}一边小声哭喊着，腰臀却愈发卖力地起伏，后穴也随之紧紧收缩……`,
          );
        }
        // CFLAG:337  = 5（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.骑乘位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('gaze', target, 0.15)}「就算是后面……只要主人想要，我都会自己坐上来的${heart(1)}」`,
        );
        await era.printAndWait(`「呜啊啊……好胀，快要被撑到极限了……主人扶住我${heart(1)}」`);
        // CFLAG:337  = 4（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 4;
      } else if (
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.骑乘位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「怎么会……后面居然也这么麻……对不起，腰自己就停不下来了！」`,
        );
        // CFLAG:337  = 3（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 3;
      } else if (kojo.骑乘位肛交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不要……又顶到里面了……好胀好痛……呜呜……」`);
        // CFLAG:337  = 2（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 37) {
    if (kojo.肛门侍奉 === 0 && allow_legacy_resist_first(target)) {
      if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(`「好、好的……只要魔王大人不生气……就算舔那里我也照做……」`);
        await era.printAndWait(
          `${target_name}红着耳根强装乖巧，俯下身伸出舌尖轻舔${player_name}的后庭……`,
        );
      } else {
        await era.printAndWait(
          `「不要……好可怕……呜啊、舔那里真的不行……求你饶了我吧……」`,
        );
        await era.printAndWait(
          `${target_name}眼眶含泪，发着抖伸出舌尖小心翼翼地舔弄${player_name}的后庭……`,
        );
      }
      // CFLAG:TARGET:338  = 1（变量语义：CFLAG 族，TARGET:338）
      kojo.肛门侍奉 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.肛门侍奉 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜呼……嗯嗯……好奇怪，连这里都觉得好让人安心呢${heart(1)}」`);
        await era.printAndWait(
          `「真丢人……连舌头都变得这么不听话了${heart(1)} 好害羞，可还想再多舔一会儿嘛${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}羞红了脸，却用湿滑的舌尖将${player_name}的后庭仔仔细细舔舐干净……`,
        );
        // CFLAG:338  = 5（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.肛门侍奉 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「呼啊……只要能帮到主人，舔这里我也愿意……唔、啊呜${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}欢喜又紧张地颤着舌尖，认真舔弄着${player_name}的后庭……`,
        );
        // CFLAG:338  = 4（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.肛门侍奉 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「我、我这就舔……对不起，我还是有点发抖……」`);
        await era.printAndWait(
          `${target_name}屏住呼吸，认认真真地用舌尖舔弄着${player_name}的后庭……`,
        );
        // CFLAG:338  = 3（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 3;
      } else if (kojo.肛门侍奉 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「对不起……呜、嗯……舔那里还是好害怕……手都在抖……」`,
        );
        await era.printAndWait(
          `${target_name}含着委屈的泪水，硬着头皮伸出舌头舔弄${player_name}的后庭……`,
        );
        // CFLAG:338  = 2（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 40) {
    if (kojo.打屁股 === 0 && allow_legacy_resist_first(target)) {
      await era.printAndWait(
        `「这、这是要打我吗？！呀！好痛！好可怕！对不起我错了，快停下！」`,
      );
      // CFLAG:TARGET:341  = 1（变量语义：CFLAG 族，TARGET:341）
      kojo.打屁股 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.打屁股 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜嗯${heart(1)}……屁股被打得火辣辣的，下面却湿透了……我真是个大变态呢……请再多打几下嘛${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}在${player_name}的拍打下红透了耳根，喉间溢出一声声羞怯又欢喜的轻叫……`,
        );
        // CFLAG:TARGET:341  = 5（变量语义：CFLAG 族，TARGET:341）
        kojo.打屁股 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.打屁股 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「主人打我吧！骂我吧！只要你肯理我、别丢下这么没用的我……再重一点也可以${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}在${player_name}的巴掌下蜷起脚趾，眼角含泪却发出依恋又欢喜的喘息……`,
        );
        // CFLAG:TARGET:341  = 4（变量语义：CFLAG 族，TARGET:341）
        kojo.打屁股 = 4;
        return 0;
      } else if (
        (era.get(`mark:${target}:0`) || 0) === 3 &&
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.打屁股 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「痛……好痛啊……对不起，我会乖乖忍住的……呜啊、可是好麻！」`,
        );
        // CFLAG:TARGET:341  = 3（变量语义：CFLAG 族，TARGET:341）
        kojo.打屁股 = 3;
        return 0;
      } else if (kojo.打屁股 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不要！别打了！好痛呀！快停下！」`);
        // CFLAG:TARGET:341  = 2（变量语义：CFLAG 族，TARGET:341）
        kojo.打屁股 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 41) {
    if (kojo.鞭 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「呜……这次打算怎么责罚不听话的${target_name}呢……虽然好怕，可心里扑通扑通跳个不停${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「主人……我会乖乖挨打的，可、可不可以稍微轻一点点……呀！」`);
      } else {
        await era.printAndWait(`「快停下！不要用那个抽我！好痛！好可怕啊！」`);
      }
      // CFLAG:TARGET:342  = 1（变量语义：CFLAG 族，TARGET:342）
      kojo.鞭 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 5 &&
        (kojo.鞭 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜啊……好痛、可是好烫……求你不要停下来嘛${heart(1)}」`);
        await era.printAndWait(
          `${target_name}满是红痕的身子绷紧颤抖，喉间却溢出压抑不住的愉悦轻吟。`,
        );
        await era.printAndWait(
          `「果然还是被魔王大人狠狠责罚最有感觉……好羞人，可请继续抽我吧，不要停呀！」`,
        );
        await era.printAndWait(
          `${target_name}扭动着身子主动迎向落下的鞭影，腿间湿润的汁液随之滴落……`,
        );
        // CFLAG:TARGET:342  = 9（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.鞭 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜哈……${target_name}明明最怕痛了，现在却越挨打越兴奋……请继续责罚我吧${heart(1)}」`,
        );
        await era.printAndWait(
          `「呀啊${heart(1)}……好辣、可心里好满……呜啊啊${heart(1)}」`,
        );
        await era.printAndWait(
          `${player_name}的皮鞭接连抽落在${target_name}身上，带着哭腔的娇喘随着鞭影起落……`,
        );
        // CFLAG:TARGET:342  = 8（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.鞭 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜啊啊……又被魔王大人教训了……好羞耻，可身子发烫了${heart(1)}」`);
        await era.printAndWait(`${target_name}咬着唇忍耐皮鞭抽落的痛楚，眼尾却泛起奇异的潮红……`);
        // CFLAG:TARGET:342  = 7（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 7;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 5 &&
        (kojo.鞭 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「不要停！主人再用力一点抽我吧，只要别不要我就好！」`);
        await era.printAndWait(`「是我不够乖，请继续用鞭子教训我吧！」`);
        await era.printAndWait(
          `在${player_name}毫不留情的鞭打下，${target_name}紧夹的双腿间渗出了湿滑的爱液……`,
        );
        // CFLAG:TARGET:342  = 6（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.鞭 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呜……被打过的地方火辣辣的，身子的感觉变奇怪了呀${heart(1)}」`);
        await era.printAndWait(
          `在${player_name}的皮鞭抽打下，${target_name}红着脸不停摩擦双腿强行忍耐着……`,
        );
        // CFLAG:TARGET:342  = 5（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.鞭 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜啊……只要主人消气了就好……这点痛我能忍住，一点都不痛……」`);
        await era.printAndWait(
          `${target_name}在鞭子落下时缩紧身子，死死咬着唇强撑着不躲开……`,
        );
        // CFLAG:TARGET:342  = 4（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 4;
      } else if (
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.鞭 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「好痛……呜啊……明明背上火辣辣的，可为什么下面却又痒又热……」`);
        await era.printAndWait(
          `在${player_name}的皮鞭抽打下，${target_name}慌乱地并紧双腿磨蹭忍耐着……`,
        );
        // CFLAG:TARGET:342  = 3（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 3;
      } else if (kojo.骑乘位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「好痛！不要再抽了……对不起，真的不行了！好可怕！」`);
        await era.printAndWait(`「全身都痛得受不了了……求求你饶了我吧……」`);
        // CFLAG:TARGET:342  = 2（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 42) {
    if (kojo.针 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「呜啊……最敏感的地方好怕扎……可、可请你刺进来试试嘛${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「主人……那个亮晶晶的好吓人，求你一定要轻一点哦……」`);
      } else {
        await era.printAndWait(`「停、停下！别拿针靠近我！不要、不要不要！」`);
      }
      // CFLAG:TARGET:343  = 1（变量语义：CFLAG 族，TARGET:343）
      kojo.针 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 5 &&
        (kojo.针 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「没关系的……刺进去好尖好麻……好羞耻，可还想要更多……呜啊${heart(1)}」`);
        await era.printAndWait(
          `${target_name}细嫩的皮肤被银针轻刺破，渗出细小血珠的同时，她竟发出带着颤音的欢愉喘息……`,
        );
        // CFLAG:TARGET:343  = 9（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.针 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜啊……停、停一下……好奇怪，被针扎过的地方又麻又烫……脑袋晕乎乎的……」`,
        );
        await era.printAndWait(
          `${target_name}被针刺后泛起的麻痹与异样感弄得手足无措，眼眶湿润地发着抖……`,
        );
        // CFLAG:TARGET:343  = 8（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.针 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呀啊啊……太、太尖了……刺得好深好可怕！」`);
        await era.printAndWait(`${target_name}带着哭腔尖叫出声，浑身紧绷地承受针尖刺入的锐痛……`);
        // CFLAG:TARGET:343  = 7（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 7;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 5 &&
        (kojo.针 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜啊！明明好痛，可只要是主人扎的，身子就忍不住想要更多……！」`);
        await era.printAndWait(
          `${target_name}细嫩的皮肤被银针刺破，血珠渗出的同时，她却红着眼眶溢出了欢愉的喘息……`,
        );
        // CFLAG:TARGET:343  = 6（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.针 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜啊啊……只有主人、只有主人能把我变成这么奇怪的样子，所以别离开我！」`,
        );
        await era.printAndWait(
          `${target_name}对针刺后传来的奇异麻痒茫然失措，却死死抓着你的衣袖不肯松手……`,
        );
        // CFLAG:TARGET:343  = 5（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.针 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「没关系的……只要是主人想做的事，就算怕痛我也会乖乖忍住的……」`);
        await era.printAndWait(`${target_name}紧闭双眼发着抖，乖乖承受着针尖扎入的锐痛……`);
        // CFLAG:TARGET:343  = 4（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 4;
      } else if (
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.针 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「好奇怪……被针扎明明该哭的，可身子却热得发软……好羞耻……」`);
        await era.printAndWait(
          `${target_name}被针刺后传来的疼痛与酥麻搅得茫然失措，低着头不敢看你……`,
        );
        // CFLAG:TARGET:343  = 3（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 3;
      } else if (kojo.针 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「快拿走！不要扎我！好痛啊，求求你别过来！」`);
        await era.printAndWait(`${target_name}哭喊着往后缩，浑身发抖地承受着针尖尖锐的刺痛……`);
        // CFLAG:TARGET:343  = 2（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 43 && era.get(`tequip:${target}:43`)) {
    if (kojo.眼罩 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「呜……这是要蒙住眼睛吗……看不到魔王大人，我会紧张得发抖的呀……」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「戴上眼罩以后眼前黑漆漆的……心里好慌，主人你一定要出声让我知道你在身边哦。」`);
      } else {
        await era.printAndWait(`「不要……黑漆漆的我好害怕……求你快点摘掉好不好……」`);
      }
      // CFLAG:TARGET:344  = 1（变量语义：CFLAG 族，TARGET:344）
      kojo.眼罩 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 5 &&
        (kojo.眼罩 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `（眼前一片漆黑，心里七上八下的……可一想到马上就会被主人碰到，身子就已经忍不住发烫了……）`,
        );
        await era.printAndWait(`${target_name}在黑暗中羞怯又急切地轻轻摩擦着双腿……`);
        // CFLAG:TARGET:344  = 9（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.眼罩 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `（呜呼……明明什么都看不见好紧张，可光是戴上眼罩，下面就已经湿得一塌糊涂了……${heart(1)}）`,
        );
        await era.printAndWait(`${target_name}抿着唇一言不发，泛红的脸颊却藏不住满心羞怯的期待……`);
        // CFLAG:TARGET:344  = 8（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.眼罩 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`（黑漆漆的好不安，接下来会碰我哪里呢……可好期待呀……）`);
        await era.printAndWait(`${target_name}在黑暗中绷紧了身子，屏住呼吸既紧张又兴奋地等待着……`);
        // CFLAG:TARGET:344  = 7（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 7;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 5 &&
        (kojo.眼罩 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `（什么都看不见，心里七上八下的……只要听见主人的声音我就安心了，我已经准备好了……）`,
        );
        await era.printAndWait(`${target_name}乖乖坐在原地，羞怯地轻轻蹭着双腿等待你的触碰。`);
        // CFLAG:TARGET:344  = 6（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.眼罩 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`（呜……一蒙上眼睛，耳朵和皮肤就变得好敏感……好怕主人走开，又好期待你快点碰我……）`);
        // CFLAG:TARGET:344  = 5（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.眼罩 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`（主人别走太远哦……我已经乖乖准备好了……）`);
        // CFLAG:TARGET:344  = 4（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 4;
      } else if (
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.眼罩 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`（眼睛被蒙住了……周围好黑有点可怕，可我要乖乖听话不能乱动……）`);
        // CFLAG:TARGET:344  = 3（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 3;
      } else if (kojo.眼罩 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`（好黑……好可怕……${sc()}接下来会被怎么样……？）`);
        // CFLAG:TARGET:344  = 2（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 43 &&
    ((era.get(`tequip:${target}:43`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.眼罩着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「哈啊……终于看见魔王大人的脸了……刚才黑漆漆的，我紧张得腿都软了……」`);
      // CFLAG:380  = 3（变量语义：CFLAG 族，380）
      kojo.眼罩着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.眼罩着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「主人……眼睛被蒙住的时候什么都看不见，我好怕你突然不在了，心里寂寞得要命……」`,
      );
      // CFLAG:380  = 2（变量语义：CFLAG 族，380）
      kojo.眼罩着脱 = 2;
    } else if (kojo.眼罩着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`眼前重见光明，${target_name}长长舒了口气，露出了如释重负的表情。`);
      // CFLAG:380  = 1（变量语义：CFLAG 族，380）
      kojo.眼罩着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 44 && era.get(`tequip:${target}:44`)) {
    if (kojo.绳子 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「呜啊……绳子勒得好紧……动不了了好害羞，可心里怎么又麻又热……${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「主人……把手脚都绑起来的话，我有点害怕……你别丢下我一个人走开哦……」`);
      } else {
        await era.printAndWait(`「好可怕……动弹不得了好难受……求你快点帮我解开好不好……」`);
      }
      // CFLAG:TARGET:345  = 1（变量语义：CFLAG 族，TARGET:345）
      kojo.绳子 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 5 &&
        (kojo.绳子 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「呜啊……又被绑得动不了了……不只是身子，连心都被你拴得死死的了……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}被麻绳紧紧束缚住手脚，湿润的爱液顺着紧绷的大腿内侧滑落……`,
        );
        // CFLAG:TARGET:345  = 9（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.绳子 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……又、又要把我绑起来随意欺负了吗……好羞耻，可我已经等不及了……${heart(1)}」`,
        );
        await era.printAndWait(
          `感受到熟悉的束缚勒紧肌肤，${target_name}的眼眶不自觉地湿润泛红……`,
        );
        // CFLAG:TARGET:345  = 8（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.绳子 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜啊……又要被绑得动弹不得了吗……好紧张，可是好喜欢${heart(1)}」`);
        await era.printAndWait(`${target_name}红着脸乖乖并拢手腕，羞怯又顺从地接受了束缚……`);
        // CFLAG:TARGET:345  = 7（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 7;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 5 &&
        (kojo.绳子 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「被主人这么绑起来的话……逃也逃不掉，反而觉得好安心、更有感觉呢……${heart(1)}」`);
        // CFLAG:TARGET:345  = 6（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.绳子 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「又被绑住了……明明动不了，心跳却扑通扑通跳得好快……${heart(1)}」`,
        );
        // CFLAG:TARGET:345  = 5（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.绳子 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「手脚被绑住还是有点怕……可只要是主人守在旁边，我就没事的。」`);
        // CFLAG:TARGET:345  = 4（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 4;
      } else if (
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.绳子 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「绳子勒得紧紧的……好奇怪，${sc()}的身子怎么开始发烫了……」`);
        // CFLAG:TARGET:345  = 3（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 3;
      } else if (kojo.绳子 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「不要绑我……好可怕……求求你快点解开……」`);
        // CFLAG:TARGET:345  = 2（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 44 &&
    ((era.get(`tequip:${target}:44`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.绳子着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「哈……呜啊……绳子这就解开了吗……其实再多绑一会儿也没关系的……${heart(1)}」`);
      // CFLAG:385  = 3（变量语义：CFLAG 族，385）
      kojo.绳子着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.绳子着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「绳子虽然解开了……可${sc()}的心早就死死拴在主人身上了，哪儿也去不了呢……」`);
      // CFLAG:385  = 2（变量语义：CFLAG 族，385）
      kojo.绳子着脱 = 2;
    } else if (kojo.绳子着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`身上的束缚一松开，${target_name}揉着发红的手腕长长吐出一口气。`);
      // CFLAG:385  = 1（变量语义：CFLAG 族，385）
      kojo.绳子着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 45 && era.get(`tequip:${target}:45`)) {
    if (kojo.口塞 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「唔……唔嗯……哈……真坏心眼${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「唔……呼嗯……呜……」`);
        await era.printAndWait(
          `${target_name}的呼吸变得急促，鼻翼随着紧张与燥热轻轻翕动，湿润的眼尾紧紧盯着你……`,
        );
      } else {
        await era.printAndWait(`「唔！唔呜！不要……嗯唔嗯！」`);
      }
      // CFLAG:TARGET:346  = 1（变量语义：CFLAG 族，TARGET:346）
      kojo.口塞 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 5 &&
        (kojo.口塞 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呼……唔嗯……哈啊……嗯${heart(1)}」`);
        await era.printAndWait(`透明的津液顺着${target_name}咬紧的口塞边缘滑落，她却红着脸主动仰起脖颈贴近过来……`);
        // CFLAG:TARGET:346  = 9（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.口塞 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……呼嗯……嗯……哈${heart(1)}」`);
        await era.printAndWait(
          `${target_name}被堵住嘴后呼吸越发粗重，泛红的眼眶里满是羞怯的渴求……`,
        );
        // CFLAG:TARGET:346  = 8（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.口塞 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「呜……呼……嗯嗯……呼${heart(1)}」`);
        await era.printAndWait(`${target_name}发不出完整的字句，只能红着耳根从鼻腔溢出细碎又黏人的呜咽……`);
        // CFLAG:TARGET:346  = 7（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 7;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 5 &&
        (kojo.口塞 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜……嗯……呼嗯……唔！」`);
        await era.printAndWait(`津液沿着口塞边缘缓缓淌下，${target_name}顾不上擦拭，只是湿漉漉地望着你揪紧你的衣角……`);
        // CFLAG:TARGET:346  = 6（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.口塞 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呼……唔嗯……嗯……呜！」`);
        await era.printAndWait(
          `${target_name}被戴上口塞后呼吸急促，依恋地往你怀里靠了靠……`,
        );
        // CFLAG:TARGET:346  = 5（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.口塞 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜……嗯嗯……呼……唔……」`);
        await era.printAndWait(`${target_name}说不出话来，只能睁着湿润的眼睛发出细弱的鼻音向你撒娇……`);
        // CFLAG:TARGET:346  = 4（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 4;
      } else if (
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.口塞 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……呼……嗯……呜！」`);
        await era.printAndWait(
          `${target_name}的呼吸变得又短又急，脸颊发烫地低着头不敢看你……`,
        );
        // CFLAG:TARGET:346  = 3（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 3;
      } else if (kojo.口塞 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……呜……呼！唔嗯！」`);
        await era.printAndWait(`${target_name}吓得浑身发抖，眼泪在眼眶里直打转。`);
        // CFLAG:TARGET:346  = 2（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 45 &&
    ((era.get(`tequip:${target}:45`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.口塞着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「哈啊……哈……嘴里突然空了……主人，刚拿出来怎么……反而觉得少了点什么……${heart(1)}」`);
      // CFLAG:386  = 3（变量语义：CFLAG 族，386）
      kojo.口塞着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.口塞着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「咳……哈啊……主人……能、能听见我说话了吗……别走远呀……」`);
      // CFLAG:386  = 2（变量语义：CFLAG 族，386）
      kojo.口塞着脱 = 2;
    } else if (kojo.口塞着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(
        `口塞一取下来，${target_name}连忙扶着发酸的下巴小口喘气，眼角还挂着泪花。`,
      );
      // CFLAG:386  = 1（变量语义：CFLAG 族，386）
      kojo.口塞着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 46 && era.get(`tequip:${target}:46`)) {
    if (kojo.灌肠肛塞 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「呜、呜啊……灌、灌进来了……肚子里又凉又胀，可为什么……腿在发软啊${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「呜……好涨、好难受……主人，能、能不能握着我的手……」`);
      } else {
        await era.printAndWait(`「不要……肚子好痛……快、快停下来……求你放过我吧……」`);
      }
      // CFLAG:TARGET:347  = 1（变量语义：CFLAG 族，TARGET:347）
      kojo.灌肠肛塞 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.灌肠肛塞 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜嗯……里面在发烫……灌进去的东西……把小腹撑得好热${heart(1)}」`);
        await era.printAndWait(
          `「哈啊……不行、塞子快顶不住了……可是好羞人……别松开我啊主人${heart(1)}」`,
        );
        // CFLAG:347  = 7（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.灌肠肛塞 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「啊呜……又、又灌进来了……声音这么响，好丢人……却停不下来${heart(1)}」`,
        );
        await era.printAndWait(`「肚子里咕噜咕噜的……明明怕得发抖，腰却自己软了……」`);
        // CFLAG:347  = 6（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.灌肠肛塞 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「主人……只要你看着我，再、再多灌一点也能忍住……」`);
        await era.printAndWait(`「肚子一直在响……好丢脸……你可不许嫌弃我啊……」`);
        // CFLAG:347  = 5（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.灌肠肛塞 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「好难受……快撑不住了……但、但是主人吩咐的话……我再忍一下……」`);
        // CFLAG:347  = 4（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 4;
      } else if (
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.灌肠肛塞 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜……别、别再灌了……不对，肚子里又胀又麻……快要忍不住了啊！」`,
        );
        // CFLAG:347  = 3（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 3;
      } else if (kojo.灌肠肛塞 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「好痛、好难受……不要再往里灌了……谁来救救我……」`);
        // CFLAG:347  = 2（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 46 &&
    ((era.get(`tequip:${target}:46`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.口塞着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「啊呜……拔、拔出来的那一下……脑子全白了……主人……${heart(1)}」`,
      );
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.口塞着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……别、别看……好丢人……求你把眼睛转过去啦！」`);
    } else if (kojo.口塞着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(
        `${maybe_opener('lashes', target, 0.15)}「不要……呜哇啊……停不下来……别看我、求你别看……」`,
      );
      await era.printAndWait(`随着肛塞拔出，${target_name}彻底崩了，捂着脸一边发抖一边嚎啕大哭……`);
    }
    return 0;
  }

  if (era_flag.selectcom === 55) {
    if (kojo.放置PLAY === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(`${target_name}缩在原地，怯生生地看着被冷落的自己……`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「诶、那个……主人？是、是我做错什么了吗……」`);
        await era.printAndWait(`${target_name}不安地攥紧衣角，怯怯地望过来……`);
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「呜……怎、怎么停下来了……我、我还想要呢……」`);
        await era.printAndWait(`${target_name}双颊通红，双膝不安地磨蹭着，小声哼唧起来……`);
      } else {
        await era.printAndWait(`「……咦？停、停下了吗……」`);
        await era.printAndWait(`${target_name}不敢乱动，小心翼翼地偷瞄着周围……`);
      }
      await era.print(`「呜……${sc()}就、就在这里乖乖等着……魔王大人想起来的时候……再来就好……」`);

      if (era.get(`tequip:${target}:11`)) {
        await era.printAndWait(
          `小穴里的蠕虫没有停，仍在${target_name}体内一拱一拱地搅动着。`,
        );
      }

      if (era.get(`tequip:${target}:13`)) {
        await era.printAndWait(
          `后穴里的蠕虫依旧没歇，一下下顶弄着${target_name}的内壁。`,
        );
      }

      if (era.get(`tequip:${target}:19`)) {
        await era.printAndWait(`塞在${target_name}后穴里的肛珠仍埋在深处，每挪一下都带来异物感……`);
      }

      if (era.get(`tequip:${target}:14`)) {
        await era.printAndWait(
          `夹在私处的电动阴蒂夹还在嗡嗡震动，惹得${target_name}大腿直发抖。`,
        );
      }

      if (era.get(`tequip:${target}:15`)) {
        await era.printAndWait(`乳头上的夹子死死咬着不放，痛麻感一阵阵传进${target_name}胸口。`);
      }

      if (era.get(`tequip:${target}:16`)) {
        await era.print(
          `贴在胸口的榨乳器还在有规律地抽吸，一点点把乳汁从${target_name}身上榨出来。`,
        );
      }

      if (era.get(`tequip:${target}:17`)) {
        await era.printAndWait(
          `${target_name}的阴茎仍被飞机杯裹着套弄，充血的顶端像是快忍不住似的直发颤。`,
        );
      }

      if (era.get(`tequip:${target}:43`)) {
        await era.printAndWait(`眼罩还严严实实蒙在${target_name}脸上，漆黑一片让人更没着落。`);
      }

      if (era.get(`tequip:${target}:44`)) {
        await era.printAndWait(`绳索还死死勒在${target_name}身上，连缩起肩膀都做不到。`);
      }

      if (era.get(`tequip:${target}:46`)) {
        await era.printAndWait(
          `灌满液体的肚子在${target_name}小腹里咕噜作响，肛塞像是随时要被顶出来。`,
        );
      }

      if (era.get(`tequip:${target}:49`)) {
        await era.printAndWait(
          `后穴里的电极还在持续过电，一阵阵酥麻把${target_name}折腾得直打哆嗦。`,
        );
      }

      if (era.get(`tequip:${target}:53`)) {
        await era.printAndWait(
          `可一旁的水晶球仍在亮着，把${target_name}这副无措的模样全录了下来……`,
        );
      }
      // CFLAG:356  = 1（变量语义：CFLAG 族，356）
      kojo.放置PLAY = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(`没人搭理，${target_name}抱紧双膝，整个人越缩越小……`);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`palam:${target}:5`) >= PALAMLV[3] &&
        (kojo.放置PLAY <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜……拜、拜托了……别把我晾在这里……快过来摸摸我嘛……」`,
        );
        await era.printAndWait(
          `${target_name}怯怯地拽住${player_name}的袖口，眼眶里满是发情后的水光……`,
        );
        // CFLAG:356  = 6（变量语义：CFLAG 族，356）
        kojo.放置PLAY = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.放置PLAY <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「那个……别、别光站在那里呀……再多欺负我一下嘛……${heart(1)}」`);
        // CFLAG:356  = 5（变量语义：CFLAG 族，356）
        kojo.放置PLAY = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`palam:${target}:5`) >= PALAMLV[3] &&
        (kojo.放置PLAY <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人……你、你不要走开呀……我一个人待着会怕……」`);
        await era.printAndWait(`「${scf()}，${sc()}的身子……现在热得发慌……」`);
        // CFLAG:356  = 4（变量语义：CFLAG 族，356）
        kojo.放置PLAY = 4;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.放置PLAY <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人……你、你一直这么盯着看，我手都不知道往哪放了……」`);
        await era.printAndWait(`${target_name}红着耳根低下头，却偷偷把衣角往你这边凑了凑……`);
        // CFLAG:356  = 3（变量语义：CFLAG 族，356）
        kojo.放置PLAY = 3;
      } else if (kojo.放置PLAY <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「……真、真的什么都不做吗……好不安……」`);
        await era.printAndWait(`${target_name}缩着脖子，连呼吸都放得很轻……`);
        // CFLAG:356  = 2（变量语义：CFLAG 族，356）
        kojo.放置PLAY = 2;
      }
      await era.print(`「对不起……${sc()}一个人待着也没关系的……已经、习惯了……呜……」`);

      if (era.get(`tequip:${target}:11`)) {
        await era.printAndWait(
          `没人管束，${target_name}小穴里的蠕虫钻得更起劲了，逼得她咬紧下唇。`,
        );
      }

      if (era.get(`tequip:${target}:13`)) {
        await era.printAndWait(
          `后穴里的蠕虫还在不停蠕动，${target_name}只能死死夹紧腿硬扛。`,
        );
      }

      if (era.get(`tequip:${target}:19`)) {
        await era.printAndWait(`肛珠一直顶在${target_name}体内，连喘口气都会牵动后穴……`);
      }

      if (era.get(`tequip:${target}:14`)) {
        await era.printAndWait(
          `电动阴蒂夹一刻不停地震着，${target_name}的呼吸越来越乱。`,
        );
      }

      if (era.get(`tequip:${target}:15`)) {
        await era.printAndWait(`胸前的夹子拉扯得发红，${target_name}不敢乱动，生怕更痛。`);
      }

      if (era.get(`tequip:${target}:16`)) {
        await era.print(
          `榨乳器咔哒咔哒响个不停，把${target_name}的乳汁源源不断地吸进管子里。`,
        );
      }

      if (era.get(`tequip:${target}:17`)) {
        await era.printAndWait(
          `飞机杯还在套弄着${target_name}的阴茎，顶端涨得通红，随时要泄出来似的直抖。`,
        );
      }

      if (era.get(`tequip:${target}:43`)) {
        await era.printAndWait(`眼罩还没摘，${target_name}只能竖起耳朵，听着四周的一点动静。`);
      }

      if (era.get(`tequip:${target}:44`)) {
        await era.printAndWait(`绳子勒进皮肉里，${target_name}动弹不得，只能小声抽气。`);
      }

      if (era.get(`tequip:${target}:46`)) {
        await era.printAndWait(
          `腹中积满的液体搅得${target_name}冷汗直冒，肛塞已经快压不住那股便意了。`,
        );
      }

      if (era.get(`tequip:${target}:49`)) {
        await era.printAndWait(
          `电流一阵强过一阵，${target_name}的腰不受控制地一下下抽搐。`,
        );
      }

      if (era.get(`tequip:${target}:53`)) {
        await era.printAndWait(
          `水晶球的光芒一直没灭，把${target_name}难堪的等待全都照了进去……`,
        );
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 56) {
    if (kojo.交谈 === 0) {
      if (era.get(`tequip:${target}:53`) === 1) {
        await era.print(`${master_name}示意${target_name}对着水晶球做个自我介绍。`);
        if (
          rand_n(3) === 0 &&
          (era.get(`talent:${target}:89`) ||
            (era.get(`abl:${target}:17`) || 0) >= 5)
        ) {
          // 同一行输出：无后缀 PRINTFORM 连续不换行，
          // 末行 PRINTFORML 才收行。SIF ABL:31 >= 3 只护住
          // 那一段——条件提到语句外当取值，文本留在输出语句里（#625）
          const masturbation_note = (era.get(`abl:${target}:31`) || 0) >= 3;
          await era.print(
            `于是${target_name}红着脸把自己的本名、从前的性体验` +
              (masturbation_note ? '，连同一个人偷偷自慰时脑子里想着谁' : '') +
              `都结结巴巴却带着笑意说了出来……`,
          );
          await era.printAndWait(
            `对着水晶球说出这些话时，${target_name}的腿间已经悄悄湿透了……`,
          );
          // TFLAG:32 |= 2（变量语义：TFLAG 族，32）
          game.kojo.录像内容 |= 2;
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.print(`${target_name}羞得耳根通红，眼神却发直地对着水晶球开了口。`);
          await era.printAndWait(
            `「那、那个……大家好……${sc()}叫${target_name}，以前……还是个勇者呢……」`,
          );
          await era.printAndWait(
            `${maybe_opener('profile', target, 0.15)}「呜、可是……自从被魔王大人调教以后，${sc()}就、就变成离不了色色事情的坏孩子了……好丢人，但大家都在看呢${heart(1)}」`,
          );
          await era.printAndWait(
            `「魔王大人好坏……把${sc()}身上能碰的地方……全都欺负了个遍……可、可是好舒服呀${heart(1)}」`,
          );
          await era.printAndWait(
            `「哈啊${heart(1)}……说出来好羞耻……现在就算停下来，脑子里也全是那些事……已经没救了呢${heart(1)}」`,
          );
          // TFLAG:32 |= 2（变量语义：TFLAG 族，32）
          game.kojo.录像内容 |= 2;
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.print(`${target_name}拘谨地拢了拢头发，怯怯地望向水晶球。`);
          await era.printAndWait(
            `「大、大家好……${sc()}是……一直喜欢着${master_name}的人……说出口还有点害羞……${heart(1)}」`,
          );
          await era.printAndWait(
            `「那个……${master_name}其实很温柔的……只要待在身边，我就不会害怕了，每天都很开心……${heart(1)}」`,
          );
          await era.printAndWait(`「所以……大家不用担心我啦……」`);
          await era.printAndWait(
            `「有多受宠爱吗？呜……那、那我悄悄给大家看一点点……可不许笑话我哦……」`,
          );
          // TFLAG:32 |= 2（变量语义：TFLAG 族，32）
          game.kojo.录像内容 |= 2;
        } else if (
          era.get(`palam:${target}:5`) >= PALAMLV[4] &&
          (era.get(`talent:${target}:76`) ||
            (era.get(`abl:${target}:11`) || 0) >= 5)
        ) {
          await era.print(
            `${target_name}声音发颤地对着水晶球报出名字，腰臀却忍不住扭动起来。`,
          );
          // TFLAG:32 |= 2（变量语义：TFLAG 族，32）
          game.kojo.录像内容 |= 2;
        } else if (
          (era.get(`abl:${target}:10`) || 0) >= 3 ||
          (era.get(`abl:${target}:11`) || 0) >= 4 ||
          (era.get(`abl:${target}:17`) || 0) >= 2
        ) {
          await era.print(`${target_name}紧张地咽了口唾沫，小声对着水晶球做起自我介绍。`);
          // TFLAG:32 |= 2（变量语义：TFLAG 族，32）
          game.kojo.录像内容 |= 2;
        } else {
          await era.printAndWait(`${target_name}吓得死死低着头，攥着衣角一言不发。`);
        }
      } else {
        if (
          era.get(`palam:${target}:5`) >= PALAMLV[4] &&
          (era.get(`talent:${target}:85`) ||
            (era.get(`abl:${target}:10`) || 0) >= 5) &&
          game.event.插着不拔
        ) {
          await era.print(
            `${target_name}一边忍不住扭着腰磨蹭，一边红着眼眶对${player_name}小声说着情话。`,
          );
        } else if (
          era.get(`palam:${target}:5`) >= PALAMLV[4] &&
          (era.get(`talent:${target}:76`) ||
            (era.get(`abl:${target}:11`) || 0) >= 5) &&
          game.event.插着不拔
        ) {
          await era.print(
            `${target_name}脸颊烫得厉害，腰臀不安分地摆动着，结结巴巴地对${player_name}吐出下流话语。`,
          );
        } else if (
          (era.get(`palam:${target}:4`) >= PALAMLV[4] ||
            (era.get(`abl:${target}:10`) || 0) >= 5 ||
            era.get(`talent:${target}:85`) ||
            era.get(`talent:${target}:76`)) &&
          era.get(`palam:${target}:5`) >= PALAMLV[4]
        ) {
          // 同一行输出：无后缀 PRINTFORM/
          // PRINT 连续不换行，末行 PRINTFORML 才收行。前段工具档与
          // ELSE 三档互斥——条件提到语句外当取值，文本留在输出语句里（#625）
          const overwhelmed_by_tool =
            era.get(`tequip:${target}:11`) ||
            era.get(`tequip:${target}:13`) ||
            era.get(`tequip:${target}:14`) ||
            era.get(`tequip:${target}:15`) ||
            era.get(`tequip:${target}:16`) ||
            era.get(`tequip:${target}:17`);
          const overwhelmed_by_pain =
            era.get(`tequip:${target}:44`) || era.get(`tequip:${target}:49`);
          await era.print(
            `${target_name}咬着嘴唇拼命按捺住` +
              (overwhelmed_by_tool
                ? '发软的喘息'
                : overwhelmed_by_pain
                  ? '痛楚的呜咽'
                  : '发抖的') +
              `声音，怯生生地回应着${player_name}。`,
          );
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.print(
            `${target_name}一边羞怯地扭动着腰，一边小声对${player_name}吐露着露骨的话。`,
          );
          await era.printAndWait(`「呜……光聊天不够……下面的小嘴，也想跟你说说话呢……」`);
        } else if (
          era.get(`palam:${target}:4`) >= PALAMLV[4] ||
          era.get(`talent:${target}:85`) ||
          (era.get(`abl:${target}:10`) || 0) >= 5
        ) {
          await era.print(`${target_name}红着脸挪过来，小心翼翼地抱住了魔王的胳膊。`);
          await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「主人……你、你会一直留在我身边的，对吧……」`);
        } else if (
          era.get(`palam:${target}:4`) >= PALAMLV[2] ||
          (era.get(`abl:${target}:10`) || 0) >= 3
        ) {
          await era.print(`${target_name}缩着肩膀，唯唯诺诺地应着${player_name}的话。`);
          await era.printAndWait(`「嗯、是……我明白了，不会惹你生气的……」`);
        } else {
          await era.print(`${target_name}怯生生地垂着眼，竖起耳朵认真听着，生怕漏掉半个字……`);
        }
      }
      // CFLAG:357  = 1（变量语义：CFLAG 族，357）
      kojo.交谈 = 1;
      return 0;
    } else {
      if (era.get(`tequip:${target}:53`) === 1) {
        await era.print(`${master_name}再次催促${target_name}对着水晶球开口，`);
        if (
          era.get(`palam:${target}:5`) >= PALAMLV[4] &&
          (era.get(`talent:${target}:85`) ||
            (era.get(`abl:${target}:10`) || 0) >= 5) &&
          game.event.插着不拔
        ) {
          await era.print(
            `${target_name}脸红得快滴出血来，却还是贴着身子扭腰，对着水晶球小声诉说着爱意。`,
          );
          // TFLAG:32 |= 2（变量语义：TFLAG 族，32）
          game.kojo.录像内容 |= 2;
        } else if (
          era.get(`palam:${target}:5`) >= PALAMLV[4] &&
          (era.get(`talent:${target}:76`) ||
            (era.get(`abl:${target}:11`) || 0) >= 5) &&
          game.event.插着不拔
        ) {
          await era.print(
            `${target_name}声音发抖却越说越露骨，对着水晶球扭摆起腰臀。`,
          );
          // TFLAG:32 |= 2（变量语义：TFLAG 族，32）
          game.kojo.录像内容 |= 2;
        } else if (
          rand_n(3) === 0 &&
          (era.get(`talent:${target}:89`) ||
            (era.get(`abl:${target}:17`) || 0) >= 5)
        ) {
          // 同组的一整行（#625）
          const masturbation_note = (era.get(`abl:${target}:31`) || 0) >= 3;
          await era.print(
            `${target_name}再次红着脸，把自己的本名、过往的亲密经历` +
              (masturbation_note ? '，还有夜里一个人自慰时喊着谁的名字' : '') +
              `都轻声细语地对着水晶球坦白了……`,
          );
          await era.print(
            `话音还没落，水晶球前的${target_name}腿间就已经湿了一片……`,
          );
          // TFLAG:32 |= 2（变量语义：TFLAG 族，32）
          game.kojo.录像内容 |= 2;
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.print(`${target_name}咬着指尖羞红了脸，却主动往水晶球前凑近了些。`);
          await era.printAndWait(
            `「呜、又见面了呢……${sc()}是${target_name}……以前那副勇者的样子，早就被忘了啦……」`,
          );
          await era.printAndWait(
            `「被魔王大人天天这样那样以后，${sc()}已经……变成一碰就会发软的贪心女孩了……让大家看见好羞耻呀${heart(1)}」`,
          );
          await era.printAndWait(
            `「魔王大人太坏了……把${sc()}里里外外都摸熟了……可只要一停下来，我就难受得发抖呢${heart(1)}」`,
          );
          await era.printAndWait(
            `「哈啊${heart(1)}……别、别笑我嘛……现在满脑子都是被抱着的画面，根本停不下来呀${heart(1)}」`,
          );
          // TFLAG:32 |= 2（变量语义：TFLAG 族，32）
          game.kojo.录像内容 |= 2;
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.print(`${target_name}双手绞在身前，羞答答地看向水晶球。`);
          await era.printAndWait(
            `「那、那个……大家好……${sc()}现在……已经是${master_name}的恋人了哦……${heart(1)}」`,
          );
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「嘿嘿……魔王大人虽然看起来凶，其实对我可温柔了……只要不被丢下，每天都很幸福呢${heart(1)}」`,
          );
          await era.printAndWait(`「真的不用替我担心……我哪里也不想去啦……」`);
          await era.printAndWait(
            `「想看我们有多亲近吗？呜……好、好害羞……那你们别眨眼哦……」`,
          );
          // TFLAG:32 |= 2（变量语义：TFLAG 族，32）
          game.kojo.录像内容 |= 2;
        } else if (
          era.get(`palam:${target}:5`) >= PALAMLV[4] &&
          (era.get(`talent:${target}:76`) ||
            (era.get(`abl:${target}:11`) || 0) >= 5)
        ) {
          await era.print(
            `${target_name}小声念着羞耻的话，在水晶球前不由自主地扭起了腰。`,
          );
          // TFLAG:32 |= 2（变量语义：TFLAG 族，32）
          game.kojo.录像内容 |= 2;
        } else if (
          (era.get(`abl:${target}:10`) || 0) >= 3 ||
          (era.get(`abl:${target}:11`) || 0) >= 4 ||
          (era.get(`abl:${target}:17`) || 0) >= 2
        ) {
          await era.print(`${target_name}深吸一口气，结结巴巴地对着水晶球又介绍了一遍自己。`);
          // TFLAG:32 |= 2（变量语义：TFLAG 族，32）
          game.kojo.录像内容 |= 2;
        } else {
          await era.printAndWait(`${target_name}死死低着头，肩膀缩成一团，怎么也不敢出声。`);
        }
      } else {
        if (
          era.get(`palam:${target}:5`) >= PALAMLV[4] &&
          (era.get(`talent:${target}:85`) ||
            (era.get(`abl:${target}:10`) || 0) >= 5) &&
          game.event.插着不拔
        ) {
          await era.print(
            `${target_name}贴在${player_name}怀里轻轻扭腰，声音细细软软地说着缠人的情话。`,
          );
        } else if (
          era.get(`palam:${target}:5`) >= PALAMLV[4] &&
          (era.get(`talent:${target}:76`) ||
            (era.get(`abl:${target}:11`) || 0) >= 5) &&
          game.event.插着不拔
        ) {
          await era.print(
            `${target_name}一边羞耻地摆着腰，一边小声对${player_name}吐出越来越大胆的话。`,
          );
        } else if (
          (era.get(`palam:${target}:4`) >= PALAMLV[4] ||
            (era.get(`abl:${target}:10`) || 0) >= 5 ||
            era.get(`talent:${target}:85`) ||
            era.get(`talent:${target}:76`)) &&
          era.get(`palam:${target}:5`) >= PALAMLV[4]
        ) {
          // 同组的一整行（#625）
          const overwhelmed_by_tool =
            era.get(`tequip:${target}:11`) ||
            era.get(`tequip:${target}:13`) ||
            era.get(`tequip:${target}:14`) ||
            era.get(`tequip:${target}:15`) ||
            era.get(`tequip:${target}:16`) ||
            era.get(`tequip:${target}:17`);
          const overwhelmed_by_pain =
            era.get(`tequip:${target}:44`) || era.get(`tequip:${target}:49`);
          await era.print(
            `${target_name}死死咬着下唇，生怕漏出` +
              (overwhelmed_by_tool
                ? '羞人的娇喘'
                : overwhelmed_by_pain
                  ? '痛呼'
                  : '发颤的') +
              `声音，磕磕绊绊地回答着${player_name}。`,
          );
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.print(
            `${target_name}羞红了脸扭着腰蹭过来，声音发抖地对${player_name}说着露骨的话。`,
          );
          await era.printAndWait(`「主人……下面的小嘴都湿了，别光用上面聊天嘛……」`);
        } else if (
          era.get(`palam:${target}:4`) >= PALAMLV[4] ||
          era.get(`talent:${target}:85`) ||
          (era.get(`abl:${target}:10`) || 0) >= 5
        ) {
          await era.print(`${target_name}轻轻拽住魔王的衣角，软软地靠进怀里。`);
          await era.printAndWait(`「主人……能这样靠着你说话，我就不怕了……」`);
        } else if (
          era.get(`palam:${target}:4`) >= PALAMLV[2] ||
          (era.get(`abl:${target}:10`) || 0) >= 3
        ) {
          await era.print(`${target_name}低着头，小心翼翼地顺着${player_name}的话往下答。`);
          await era.printAndWait(`「嗯、好的……我都听你的，对不起刚才没答快……」`);
        } else {
          await era.print(`${target_name}紧张地抿着嘴，一动不动地听着，大气都不敢出……`);
        }
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 123) {
    const _rod_123 = player_rod_mode();
    if (_rod_123 !== 'penis') {
      return await speak_rod_branch_K2(123, _rod_123, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.乳夹口交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${target_name}红着脸用双乳夹紧${master_name}的阴茎，小心地张嘴含住从乳沟探出的顶端。`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(
            `「呜……${sc()}的胸这么大，怎么还是包不住呀……好害羞，可又想贴得更紧……${heart(1)}」`,
          );
        }
        await era.printAndWait(
          `「唔嗯……烫得好厉害${heart(1)} 胸口被蹭得发软，我也好舒服……${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${target_name}用胸口软软夹住${master_name}的阴茎，怯生生地亲吻着从乳沟露出的顶端。`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「呜呜${heart(1)}……明明${sc()}的胸不小了，还是露在外面……好让人心跳加速呀……${heart(1)}」`,
          );
        }
        await era.printAndWait(
          `「唔……啾${heart(1)}……主人的这里又热又硬……一边夹着一边含着，好喜欢……${heart(1)}」`,
        );
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(
          `${target_name}发抖着把${master_name}的阴茎夹在胸前，伸出舌尖小心翼翼地舔弄顶端。`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(`「呜……别、别把胸蹭得这么热呀……唔啊${heart(1)}」`);
        }
        await era.printAndWait(`「唔……啾${heart(1)}……哈啊……这样侍奉，可以吗……？」`);
      } else {
        await era.printAndWait(
          `${target_name}紧张地用胸夹住${master_name}的阴茎，闭着眼笨拙地舔着露出来的顶端。`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(`「呜……胸口好烫……不要一直磨那里……」`);
        }
        await era.printAndWait(`「唔……咳……哈啊……我、我有照做，别生气……」`);
      }
      // CFLAG:TARGET:360  = 1（变量语义：CFLAG 族，TARGET:360）
      kojo.乳夹口交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.乳夹口交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}主动挺起胸口夹紧${master_name}的阴茎，一边小声喘着一边含住顶端轻吮。`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(
            `「哈啊……明明用${sc()}整个胸裹着了，顶端还是硬邦邦地抵在嘴边呢……${heart(1)}」`,
          );
        }
        await era.printAndWait(
          `${maybe_opener('gaze', target, 0.15)}「唔……被顶得嘴角发酸，胸口也发麻……可我就是松不开呀${heart(1)}」`,
        );
        // CFLAG:360  = 5（变量语义：CFLAG 族，360）
        kojo.乳夹口交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.乳夹口交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}把${master_name}的阴茎温柔夹进乳沟，眼里含着水光，细细密密地亲着顶端。`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(
            `「呜${heart(1)}……${sc()}这么用力夹着都裹不完……主人这里，真的好大呀……${heart(1)}」`,
          );
        }
        await era.printAndWait(
          `「嗯唔${heart(1)}……它在嘴边一跳一跳的……只要能让主人舒服，怎么舔我都愿意……${heart(1)}」`,
        );
        // CFLAG:360  = 4（变量语义：CFLAG 族，360）
        kojo.乳夹口交 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.乳夹口交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}记住上次的轻重，用胸裹住${master_name}的阴茎轻轻上下推挤，同时舔着顶端。`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(`「呜嗯……胸口被蹭得发软了……可、可我不能停……${heart(1)}」`);
        }
        await era.printAndWait(`「嗯……唔${heart(1)}……呼……主人，力道还合适吗……？」`);
        // CFLAG:360  = 3（变量语义：CFLAG 族，360）
        kojo.乳夹口交 = 3;
      } else if (kojo.乳夹口交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `${target_name}缩着肩膀用胸夹住${master_name}的阴茎，战战兢兢地伸舌舔着顶端。`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(`「呜……又要夹着吗……胸口蹭得好疼呀……」`);
        }
        await era.printAndWait(`「唔……嗯……哈……别、别按我的头……」`);
        // CFLAG:360  = 2（变量语义：CFLAG 族，360）
        kojo.乳夹口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 125) {
    const _rod_125 = player_rod_mode();
    if (_rod_125 !== 'penis') {
      return await speak_rod_branch_K2(125, _rod_125, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.口交时自慰 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${target_name}一边羞红着脸用力吮吸魔王的阴茎，一边抖着手把指尖探进自己湿润的小穴。`,
        );
        await era.printAndWait(
          `「唔嗯……嘴里好满……下面也发麻了……快、快不行了，好想要你插进来${heart(1)}……求你了${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${target_name}一边努力含弄着肉棒，一边红着眼眶揉弄起自己的私处。`,
        );
        await era.printAndWait(
          `「呜嗯……明明想专心${heart(1)}……好好侍奉魔王大人的……哈啊${heart(1)}……手却停不下来，要去了……${heart(1)}」`,
        );
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(`${target_name}不敢违逆命令，红着脸一边含住肉棒，一边颤抖着把手伸向腿间。`);
        await era.printAndWait(
          `「唔……嗯呜……一边含着一边摸自己，好丢人……呜啊、手发软了……」`,
        );
      } else {
        await era.printAndWait(`${target_name}吓得眼泪打转，却还是哆哆嗦嗦地含住阴茎，另一只手僵硬地贴上私处。`);
        await era.printAndWait(
          `「唔、唔嗯……不要看我……一边做这种事……好可怕、好羞耻……」`,
        );
      }
      // CFLAG:TARGET:361  = 1（变量语义：CFLAG 族，TARGET:361）
      kojo.口交时自慰 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.口交时自慰 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}含着魔王的阴茎卖力吞吐，手指却早已熟练地钻进自己小穴里飞快搅动。`,
        );
        await era.printAndWait(
          `「唔……哈啊……嘴里和下面一起发烫……不要停，快让我去吧${heart(1)}……好想要你${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}羞得眼尾泛红，连嘴角垂下的津液都顾不上擦，腿间的手指越动越急……`,
        );
        // CFLAG:361  = 5（变量语义：CFLAG 族，361）
        kojo.口交时自慰 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.口交时自慰 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}紧紧攥着衣摆，嘴上细细吮着肉棒，另一只手怯怯地揉着早已湿透的私处。`,
        );
        await era.printAndWait(
          `「唔……对不起，主人${heart(1)}……明明该专心伺候你的……可一想到被你看着，下面就不受控制地缩紧了${heart(1)}」`,
        );
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「呜嗯${heart(1)}……一边含着魔王大人${heart(1)}一边摸自己……比平时一个人做，舒服得太吓人了${heart(1)}」`,
        );
        // CFLAG:361  = 4（变量语义：CFLAG 族，361）
        kojo.口交时自慰 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.口交时自慰 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${target_name}听话地再次含住肉棒，咬着牙配合地揉弄起自己发烫的下身。`);
        await era.printAndWait(`「唔……嗯啊……这次、好像比刚才更有感觉……我、我有做好吗……？」`);
        // CFLAG:361  = 3（变量语义：CFLAG 族，361）
        kojo.口交时自慰 = 3;
      } else if (kojo.口交时自慰 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`${target_name}低着头含住阴茎，羞耻得全身发抖，只能僵硬地动着腿间的手指。`);
        await era.printAndWait(
          `「唔……呜咽……别、别再逼我摸那里了……我真的受不了了……」`,
        );
        // CFLAG:361  = 2（变量语义：CFLAG 族，361）
        kojo.口交时自慰 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 126) {
    const _rod_126 = player_rod_mode();
    if (_rod_126 !== 'penis') {
      return await speak_rod_branch_K2(126, _rod_126, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.手搓口交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${target_name}红着脸主动握住阴茎，一边羞怯地上下套弄，一边张嘴把顶端含了进去。`,
        );
        await era.printAndWait(
          `「唔嗯……呜${heart(1)} 硬得发烫了……里面是不是攒了好多，都快忍不住了吧……${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${target_name}轻轻含住顶端，泪眼汪汪地仰起头望向你，双手拢住柱身认真搓揉起来。`,
        );
        await era.printAndWait(
          `「唔……嗯${heart(1)}……啾${heart(1)}……主人的这里好烫，手心都在发抖……${heart(1)}」`,
        );
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(
          `${target_name}小心含住顶端，两只手笨拙却卖力地顺着柱身上下套弄。`,
        );
        await era.printAndWait(`「唔……嗯呜……哈……这样搓，不会弄疼你吧……${heart(1)}」`);
      } else {
        await era.printAndWait(
          `${target_name}怕得手指发僵，只能照着吩咐含住顶端，轻轻捏着柱身上下摩挲。`,
        );
        await era.printAndWait(`「唔、唔嗯……好烫……我、我会好好照做的……${heart(1)}」`);
      }
      // CFLAG:TARGET:362  = 1（变量语义：CFLAG 族，TARGET:362）
      kojo.手搓口交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.手搓口交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}双颊发烫地贴近，双手熟练地包住阴茎飞快套弄，嘴唇紧裹着顶端吸吮。`,
        );
        await era.printAndWait(
          `「嗯呜……哈啊${heart(1)} 顶在舌尖上跳个不停……好烫，再忍下去要坏掉了吧……${heart(1)}」`,
        );
        await era.printAndWait(
          `「这样搓着再吸……舒服吗？如果快憋不住了……请全都射进我嘴里吧，好不好……${heart(1)}」`,
        );
        // CFLAG:362  = 5（变量语义：CFLAG 族，362）
        kojo.手搓口交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.手搓口交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}怯怯地抬眼偷看你的神色，嘴唇含紧顶端，双手一上一下卖力地套弄着。`,
        );
        await era.printAndWait(
          `「唔嗯……啾${heart(1)}……呼${heart(1)}……手心里全是主人的热度，好安心……${heart(1)}」`,
        );
        await era.printAndWait(
          `「呜……手和嘴都停不下来了……被主人看着的时候，越舔越发软……哈啊${heart(1)}」`,
        );
        // CFLAG:362  = 4（变量语义：CFLAG 族，362）
        kojo.手搓口交 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.手搓口交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}比上回顺手了些，嘴里含紧顶端吮吸，双手稳稳贴着柱身搓动。`,
        );
        await era.printAndWait(`「唔……嗯……呼……只要你舒服，我多搓一会儿也没关系的……${heart(1)}」`);
        // CFLAG:362  = 3（变量语义：CFLAG 族，362）
        kojo.手搓口交 = 3;
      } else if (kojo.手搓口交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `${target_name}缩着脖子低头含住顶端，两只手发着抖慢慢上下挪动。`,
        );
        await era.printAndWait(`「呜……唔嗯……手酸了……可、可我不敢停……${heart(1)}」`);
        // CFLAG:362  = 2（变量语义：CFLAG 族，362）
        kojo.手搓口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 127) {
    const _rod_127 = player_rod_mode();
    if (_rod_127 !== 'penis') {
      return await speak_rod_branch_K2(127, _rod_127, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.真空口交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${target_name}红着脸抿了抿嘴唇，深吸一口气含住阴茎，两颊凹陷着卖力吮吸起来。`,
        );
        await era.printAndWait(
          `「唔嗯……喘不过气了……可、可越吸越发软……请${heart(1)} 直接射进来吧……唔唔${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${target_name}紧紧抱住你的腿，鼓起勇气用力吮吸着阴茎，舌尖细细卷过顶端。`,
        );
        await era.printAndWait(
          `「唔……已经${heart(1)} 吞进去${heart(1)} 一大半了……唔唔嗯……${heart(1)}」`,
        );
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(
          `${target_name}照着指示用力把阴茎往嘴里吸，腮帮酸得发紧，连气都喘不匀。`,
        );
        await era.printAndWait(
          `「唔……顶、顶到喉咙口了……咳……吸太紧，快喘不上气……唔呜${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `${target_name}吓得眼泪直打转，硬着头皮把阴茎往嘴里吸，呛得直发抖。`,
        );
        await era.printAndWait(
          `「唔！咳……太、太深了……喘不过气……唔呜${heart(1)}」`,
        );
      }
      // CFLAG:TARGET:363  = 1（变量语义：CFLAG 族，TARGET:363）
      kojo.真空口交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.真空口交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}羞怯地抬眼看你一眼，随即便凑上去紧紧含住，拼命收紧两颊吸吮。`,
        );
        await era.printAndWait(
          `「唔嗯……喉咙酸酸的……但一听你喘气，我就更想用力吸了……请${heart(1)} 喂给我吧……唔唔${heart(1)}」`,
        );
        await era.printAndWait(
          `「哈啊……已经抵在最深处了……别客气，全都射进我喉咙里吧……${heart(1)}」`,
        );
        // CFLAG:363  = 5（变量语义：CFLAG 族，363）
        kojo.真空口交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.真空口交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}眼眶湿红，贴着你的腿卖力吮吸，舌头缠着顶端不肯松开。`,
        );
        await era.printAndWait(
          `「唔嗯……这次${heart(1)} 含得${heart(1)} 比刚才更深了……唔唔……${heart(1)}」`,
        );
        await era.printAndWait(
          `「主人的这里……好像和${sc()}越来越贴合了……都抵到喉咙了${heart(1)} 外面居然还有一截呢${heart(1)}」`,
        );
        // CFLAG:363  = 4（变量语义：CFLAG 族，363）
        kojo.真空口交 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.真空口交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}皱着眉努力含深了些，两颊绷紧用力吸吮，额角渗出细汗。`,
        );
        await era.printAndWait(
          `「唔……呼……这次没呛到……唔呜、吸得这么紧……${heart(1)}」`,
        );
        await era.printAndWait(`「哈啊……稍微松口气……刚才那样吸，舒服吗……？」`);
        // CFLAG:363  = 3（变量语义：CFLAG 族，363）
        kojo.真空口交 = 3;
      } else if (kojo.真空口交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `${target_name}紧闭着眼往嘴里吸，眼泪顺着眼角滚落，喉咙里发出难受的呜咽。`,
        );
        await era.printAndWait(
          `「唔……呜咕……不行、太满了……快要吐出来了……${heart(1)}」`,
        );
        // CFLAG:363  = 2（变量语义：CFLAG 族，363）
        kojo.真空口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 69) {
    const _rod_69 = player_rod_mode();
    if (_rod_69 !== 'penis') {
      return await speak_rod_branch_K2(69, _rod_69, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.六九式 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${target_name}和${player_name}交叠着互相舔弄，下身传来的快感逼得${target_name}发颤，嘴里却含得更紧。`,
        );
        await era.printAndWait(
          `「呜嗯……下面好麻……${sc()}也要把这份舒服，全都用嘴还给你……${heart(1)} 别停呀……唔嗯${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${target_name}红着脸伏在${player_name}身上，一边强忍小穴传来的酥麻，一边认真舔弄着眼前的阴茎。`,
        );
        await era.printAndWait(
          `「呜啊……主人太坏了……你舔得这么重，我都要没法专心伺候你了……唔嗯${heart(1)}」`,
        );
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(
          `${target_name}和${player_name}彼此贴近，下身一波波快感涌上来，逼得${target_name}忍不住小声求饶。`,
        );
        await era.printAndWait(
          `「唔……不、不要这么欺负下面……我嘴里还含着呢……呀啊！${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `羞耻的姿势让${target_name}浑身发僵，下身被${player_name}舔得直打哆嗦，连屁股都在发抖。`,
        );
        await era.printAndWait(
          `「呜啊……不要舔那里……太奇怪了……我、我快撑不住了……」`,
        );
      }
      // CFLAG:TARGET:364  = 1（变量语义：CFLAG 族，TARGET:364）
      kojo.六九式 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.六九式 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}羞耻地晃着腰迎合${player_name}的舌尖，同时发着抖把口中的阴茎越含越深。`,
        );
        await era.printAndWait(
          `「哈啊……下面湿透了……${sc()}也用力吸给你看好不好……${heart(1)} 别松开我的腰……唔嗯${heart(1)}${heart(1)}」`,
        );
        // CFLAG:364  = 5（变量语义：CFLAG 族，364）
        kojo.六九式 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.六九式 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}一边咬牙忍住腿间涌上的热意，一边怕被嫌弃似的，加倍卖力地舔着${player_name}。`,
        );
        await era.printAndWait(
          `「呜……主人、再这样舔下面，我的舌头真的要乱掉啦……对不起，好舒服……${heart(1)}」`,
        );
        // CFLAG:364  = 4（变量语义：CFLAG 族，364）
        kojo.六九式 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.六九式 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `下身被${player_name}反复逗弄，${target_name}的腿直打颤，连嘴里的动作都跟着乱了。`,
        );
        await era.printAndWait(
          `「唔嗯……对、对不起，不小心咬到了……下面太痒了，求你轻一点呀……${heart(1)}」`,
        );
        // CFLAG:364  = 3（变量语义：CFLAG 族，364）
        kojo.六九式 = 3;
      } else if (kojo.六九式 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `两具身体贴得太近，${target_name}羞得眼眶通红，在${player_name}的舔弄下浑身发颤。`,
        );
        await era.printAndWait(
          `「呜……不要……腰软得撑不住了……这样压着，好羞人……」`,
        );
        // CFLAG:364  = 2（变量语义：CFLAG 族，364）
        kojo.六九式 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 124) {
    const _rod_124 = player_rod_mode();
    if (_rod_124 !== 'penis') {
      return await speak_rod_branch_K2(124, _rod_124, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.深喉 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${target_name}发着抖一点点往前凑，嘴唇紧裹着阴茎，直到整根没入抵住喉咙深处。`,
        );
        await era.printAndWait(
          `「唔${heart(1)}……嗯咕……呜……（全、全吞进去了……喉咙发烫……${heart(1)}）」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `整根阴茎塞进嘴里时，${target_name}眼角立刻渗出泪花，却仍发出细碎鼻音努力吮吸。`,
        );
        await era.printAndWait(
          `「嗯咕${heart(1)}……唔呼${heart(1)}……呜嗯${heart(1)}……唔唔……！」`,
        );
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(
          `${target_name}憋红了脸，勉强把整根阴茎含进嘴里，发着抖试着用喉咙迎合魔王。`,
        );
        await era.printAndWait(`「嗯……唔咕……呜嗯……（好、好难受……可是不敢吐出来……）」`);
      } else {
        await era.printAndWait(
          `${target_name}吓得泪流满面，整根阴茎顶进咽喉时，浑身都在剧烈发抖。`,
        );
        await era.printAndWait(`「唔！嗯咕……呜呜……！」`);
      }
      // CFLAG:TARGET:365  = 1（变量语义：CFLAG 族，TARGET:365）
      kojo.深喉 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.真空口交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}眼尾泛红，主动放松喉咙，任由整根阴茎滑进最深处，两颊紧贴着吮吸。`,
        );
        await era.printAndWait(
          `「唔${heart(1)}……嗯咕……呜呼${heart(1)}……（顶在喉咙最里面……好羞人，却好满足……）」`,
        );
        await era.printAndWait(
          `（呜……${sc()}的嘴里和喉咙，全都被热乎乎的味道填满了……好烫……${heart(1)}）`,
        );
        // CFLAG:365  = 5（变量语义：CFLAG 族，365）
        kojo.深喉 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.真空口交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}死死抓着你的衣摆，忍着干呕感含住整根阴茎，喉咙一收一紧地侍奉着。`,
        );
        await era.printAndWait(
          `「唔咕${heart(1)}……嗯${heart(1)}……呼${heart(1)}……唔唔……！」`,
        );
        await era.printAndWait(
          `（虽然还是有点喘不过气……可只要主人舒服，连喉咙最深处也想给你填满……${heart(1)}）`,
        );
        // CFLAG:365  = 4（变量语义：CFLAG 族，365）
        kojo.深喉 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.真空口交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}闭紧双眼忍着眼泪，小心吞下整根阴茎，笨拙地用口腔侍奉魔王。`,
        );
        await era.printAndWait(`「嗯咕……唔……呜嗯……（快、快喘不上气了……再忍一下……）」`);
        // CFLAG:365  = 3（变量语义：CFLAG 族，365）
        kojo.深喉 = 3;
      } else if (kojo.真空口交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `${target_name}被塞得满脸通红，手无力地抵在魔王腿边，喉咙里溢出痛苦的闷哼。`,
        );
        await era.printAndWait(`「唔咕……咳呜……唔唔……！」`);
        // CFLAG:365  = 2（变量语义：CFLAG 族，365）
        kojo.深喉 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 80) {
    const _rod_80 = player_rod_mode();
    if (_rod_80 !== 'penis') {
      return await speak_rod_branch_K2(80, _rod_80, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.强制口交 === 0 && allow_legacy_resist_first(target)) {
      if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(`「唔？！咳……唔咕……嗯嗯！」`);
        await era.printAndWait(
          `${target_name}冷不防被${player_name}的阴茎顶进喉咙深处，眼泪一下涌出来，睫毛直颤……`,
        );
      } else {
        await era.printAndWait(`「唔！嗯咕……咳呜……唔唔！」`);
        await era.printAndWait(
          `${target_name}被呛得眼眶发红，津液顺着嘴角往下淌，整个人抖得像快晕过去……`,
        );
      }
      // CFLAG:TARGET:381  = 1（变量语义：CFLAG 族，TARGET:381）
      kojo.强制口交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.强制口交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……嗯咕……呜……咳唔……嗯嗯！」`);
        await era.printAndWait(
          `喉咙被粗暴顶弄着，${target_name}泪流满面，舌头却羞怯又主动地缠上了阴茎。`,
        );
        await era.printAndWait(
          `「唔咕……（再、再深一点……把${sc()}的嘴巴欺负坏也没关系……${heart(1)}）唔唔……${heart(1)}」`,
        );
        // CFLAG:381  = 5（变量语义：CFLAG 族，381）
        kojo.强制口交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.强制口交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔嗯……呜咕！咳……唔……呼……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}被按住后脑勺，吓得手指抓紧你的衣角，嘴里的舌头却舍不得推开${player_name}的阴茎，反而轻轻缠了上去……`,
        );
        // CFLAG:381  = 4（变量语义：CFLAG 族，381）
        kojo.强制口交 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.强制口交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「唔……咳……嗯咕……呜唔！」`);
        await era.printAndWait(
          `${target_name}满脸泪痕，明明呛得难受，却仍怕惹你不快似的努力用喉咙配合${player_name}……`,
        );
        // CFLAG:381  = 3（变量语义：CFLAG 族，381）
        kojo.强制口交 = 3;
      } else if (kojo.强制口交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……呜咕……咳！唔嗯？！」`);
        await era.printAndWait(
          `${target_name}吓坏了，双手乱蹬着想推开，拼命想把${player_name}的阴茎从嘴里吐出来……`,
        );
        // CFLAG:381  = 2（变量语义：CFLAG 族，381）
        kojo.强制口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 87) {
    if (kojo.穿环 === 0) {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print(`「呜……${sc()}、就在旁边看着……对不起……${sc()}这种人，不该出声的……」`);
      } else if (era.get(`talent:${target}:76`) === 1) {
        if (era.get(`cflag:${target}:7`) & P) {
          await era.printAndWait(
            `针头第一次穿过皮肉时，尖锐的痛感逼得${target_name}发出一声带着哭腔的惊呼。`,
          );

          if (P === 1) {
            await era.printAndWait(
              `「呜啊……好痛、可胸口又发烫……主人，戴上这个以后……你会更喜欢摸这里吗……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}羞红了脸，小心翼翼地挺起一点胸口，任由刚戴上的乳环轻晃……`,
            );
          } else if (P === 2) {
            await era.printAndWait(`「呜嗯……肚脐这里凉凉的……要是、要是别的地方也戴上，会更痒吗……？」`);
            await era.printAndWait(
              `${target_name}红着耳根，指尖发抖地在脐环边缘轻轻打转……`,
            );
          } else if (P === 4) {
            await era.printAndWait(
              `「哈啊……疼得眼泪都出来了……可${sc()}下面反而湿了，好讨厌这样的自己……${heart(1)}」`,
            );
            await era.printAndWait(
              `穿孔后残余的刺痛让${target_name}双腿发软，整个人止不住地发抖……`,
            );
          } else if (P === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(
                `「呜啊……那里戴上环以后，一碰就发麻……主人，这样、好看吗……${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}红着脸低头偷看阴茎上的金属环，既害羞又移不开眼……`,
              );
            } else {
              await era.printAndWait(
                `「呜嗯……又痛又麻……戴上这个以后，是不是一走路都会想起主人呀……${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}脸颊通红地偷看阴蒂上的小环，手指紧张地绞在一起……`,
              );
            }
          } else if (P === 16) {
            await era.printAndWait(
              `「唔……舌头上硬硬的……这样含着主人，会不会让你更舒服呀……${heart(1)}」`,
            );
            await era.printAndWait(`${target_name}怯怯地吐出舌尖，用刚穿上的舌环轻轻蹭过嘴唇……`);
          } else if (P === 32) {
            await era.printAndWait(`「呜……嘴唇好肿……主人，我戴这个，不会很难看吧……？」`);
            await era.printAndWait(`${target_name}羞怯地抿了抿唇，不安地偷瞄你的脸色……`);
          } else if (P === 64) {
            await era.printAndWait(`「呜……鼻尖凉凉的……好像真的变成主人的宠物了呢……」`);
            await era.printAndWait(`${target_name}红着脸，手指轻轻碰了碰鼻环又赶紧缩回来……`);
          }
        } else {
          await era.printAndWait(
            `${target_name}轻轻摸着摘环后留下的小红印，眼神里竟透出几分空落……`,
          );
        }
      } else if (era.get(`talent:${target}:85`) === 1) {
        if (era.get(`cflag:${target}:7`) & P) {
          await era.printAndWait(
            `第一次穿孔的尖痛袭来，${target_name}咬紧嘴唇，还是没忍住哭出声。`,
          );

          if (P === 1) {
            await era.printAndWait(`「呜……好痛……可这是主人留给我的记号，对吧……${heart(1)}」`);
            await era.printAndWait(
              `细小的乳环挂在${target_name}发红的乳头上轻晃，泛着冷冷的光……`,
            );
          } else if (P === 2) {
            await era.printAndWait(`「呜……连肚脐这里也要穿吗……主人喜欢的话，我、我忍着……」`);
            await era.printAndWait(`${target_name}眼眶红红的，手指小心翼翼地碰了碰脐环周围……`);
          } else if (P === 4) {
            await era.printAndWait(`「呜啊……那里、那里真的太痛了……主人，抱抱我……」`);
            await era.printAndWait(
              `阴唇穿孔的剧痛让${target_name}浑身发抖，泪水大颗大颗往下掉……`,
            );
          } else if (P === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(
                `「呜啊……痛死了……可是主人说要留记号……我、我会好好戴着的……」`,
              );
              await era.printAndWait(
                `阴茎穿上环后，${target_name}满脸是泪，却还是怯生生地朝你挤出一个笑……`,
              );
            } else {
              await era.printAndWait(
                `「呜……阴蒂上穿环好痛……可只要主人不嫌弃我，我就能忍住……」`,
              );
              await era.printAndWait(
                `阴蒂穿上环后，${target_name}含着眼泪，却乖乖靠过来朝你笑了笑……`,
              );
            }
          } else if (P === 16) {
            await era.printAndWait(`「唔……舌头好麻……这样、是不是一辈子都是主人的人了……？」`);
            await era.printAndWait(
              `${target_name}含着泪怯怯伸出舌头，给你看舌尖上那枚小环……`,
            );
          } else if (P === 32) {
            await era.printAndWait(`「呜……嘴唇有点痛……可主人替我戴的，其实……挺好看的吧……？」`);
            await era.printAndWait(`${target_name}小心地用舌尖碰了碰唇环，脸颊泛起红晕……`);
          } else if (P === 64) {
            await era.printAndWait(`「呜……鼻子上戴这个，会显得很丑吗……？主人不讨厌就好……」`);
            await era.printAndWait(`${target_name}摸着鼻环，红着眼眶怯怯地笑了……`);
          }
        } else {
          await era.printAndWait(`${target_name}摸着摘下环后空荡荡的印子，小声吸了吸鼻子……`);
        }
      } else {
        if (era.get(`cflag:${target}:7`) & P) {
          await era.printAndWait(
            `第一次被针穿破皮肤的剧痛让${target_name}吓得脸色惨白，泪流满面地尖叫出声。`,
          );

          if (P === 1) {
            await era.printAndWait(`「呜呜……好痛……为什么要做这么可怕的事……」`);
            await era.printAndWait(
              `乳头传来的尖痛让${target_name}抱紧胳膊，缩成一团哭了出来……`,
            );
          } else if (P === 2) {
            await era.printAndWait(`「好痛……肚脐好像要裂开了……不要、快拔出来……」`);
            await era.printAndWait(
              `${target_name}盯着肚脐上的冰冷金属，眼泪止不住地往下掉……`,
            );
          } else if (P === 4) {
            await era.printAndWait(`「不要……连这里也不放过吗……求你停手吧……」`);
            await era.printAndWait(
              `${target_name}痛得浑身抽搐，死死咬着嘴唇流下眼泪……`,
            );
          } else if (P === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(`「不要……好痛、快拿掉……那里怎么能穿洞啊……」`);
              await era.printAndWait(
                `看着被穿环的阴茎，${target_name}吓得浑身发抖，泪水糊了一脸……`,
              );
            } else {
              await era.printAndWait(
                `「好痛……${sc()}从没受过这么痛的事……快、快取下来好不好……」`,
              );
              await era.printAndWait(
                `看着被穿环的阴蒂，${target_name}痛得说不出整话，只剩下哭泣……`,
              );
            }
          } else if (P === 16) {
            await era.printAndWait(`「唔啊……好、好通……舌头、通死了……」`);
            await era.printAndWait(
              `舌头穿孔后连话都咬不清，${target_name}捂着嘴痛哭不止……`,
            );
          } else if (P === 32) {
            await era.printAndWait(`「呜呜……嘴唇好痛……不要再扎我了……」`);
            await era.printAndWait(`${target_name}碰都不敢碰嘴唇上的金属环，哭得直抽噎……`);
          } else if (P === 64) {
            await era.printAndWait(
              `「呜啊……连鼻子也要穿吗……好可怕……${sc()}真的要变成牲口一样了吗……」`,
            );
            await era.printAndWait(
              `${target_name}发着抖摸到鼻环，想到被牵着鼻子走的牲畜，眼泪大颗大颗砸下来……`,
            );
          }
        } else {
          await era.printAndWait(`${target_name}颤抖着捂住除环后渗血的小孔，松了口气却还在发抖……`);
        }
      }
      // CFLAG:TARGET:348  = 1（变量语义：CFLAG 族，TARGET:348）
      kojo.穿环 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print(`「……${sc()}会乖乖待着的……所以、请不要讨厌${sc()}……呜……」`);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.穿环 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (era.get(`cflag:${target}:7`) & P) {
          if (P === 1) {
            await era.printAndWait(
              `「呜嗯……又、又穿过来了……乳环一晃，胸口就麻得受不了……主人快摸摸我嘛……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}红着脸轻颤着肩头，怯生生地把胸口往你面前送了送……`,
            );
          } else if (P === 2) {
            await era.printAndWait(`「哈啊……肚脐上凉飕飕的……主人还想在别的地方也给我打洞吗……？」`);
            await era.printAndWait(
              `${target_name}低着头，指尖怯怯地拨弄着脐环，耳根红透了……`,
            );
          } else if (P === 4) {
            await era.printAndWait(
              `「呜……明明这么痛，${sc()}的腿却软了……主人，我是不是越来越奇怪了……${heart(1)}」`,
            );
            await era.printAndWait(
              `穿孔的余痛混着热意涌上来，${target_name}咬着唇止不住地轻颤……`,
            );
          } else if (P === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(
                `「呜……金属贴在那里好冰，可一动就好有感觉……主人别光看呀……${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}羞得不敢抬头，却悄悄用指尖碰了碰阴茎上的环……`,
              );
            } else {
              await era.printAndWait(
                `「哈啊……戴上这个以后，连呼吸都在蹭那里……好羞人，可我不想摘下来了……${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}缩着腿红透了脸，偷偷摸着阴蒂上的小环发愣……`,
              );
            }
          } else if (P === 16) {
            await era.printAndWait(
              `「唔……舌环冰冰的……待会儿用它舔主人的话，你会夸我吗……${heart(1)}」`,
            );
            await era.printAndWait(`${target_name}红着脸轻轻伸出舌头，给你看舌尖上发亮的小环……`);
          } else if (P === 32) {
            await era.printAndWait(`「呜……嘴唇上戴着这个，亲你的时候会不会硌到呀……？」`);
            await era.printAndWait(`${target_name}小心地舔了舔唇环，眼里带着几分期待望向你……`);
          } else if (P === 64) {
            await era.printAndWait(`「呜……牵着鼻环的话，我就只能跟着主人走了呢……」`);
            await era.printAndWait(`${target_name}羞怯地低着头，指尖反复摩挲着鼻尖上的圆环……`);
          }
        } else {
          await era.printAndWait(
            `${target_name}指尖摩挲着空下来的穿孔处，小声嘀咕着有点不习惯……`,
          );
        }
        // CFLAG:348  = 4（变量语义：CFLAG 族，348）
        kojo.穿环 = 4;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.穿环 <= 2 || game.kojo.口上开关 === 2)
      ) {
        if (era.get(`cflag:${target}:7`) & P) {
          if (P === 1) {
            await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呜嗯……又多了一枚主人的印记……只要你喜欢，疼一点也没关系……${heart(1)}」`);
            await era.printAndWait(
              `乳环贴在${target_name}发烫的胸前轻轻晃动，她忍不住抓紧了你的袖子……`,
            );
          } else if (P === 2) {
            await era.printAndWait(`「呜……肚脐这里也戴上了……主人，以后不许把我丢下哦……」`);
            await era.printAndWait(`${target_name}小心地按着脐环边缘，怯怯地抬头看你……`);
          } else if (P === 4) {
            await era.printAndWait(`「呜……好痛、眼泪停不下来……主人，快摸摸我的头吧……」`);
            await era.printAndWait(
              `${target_name}痛得浑身发颤，死死攥着你的手腕才没哭出声……`,
            );
          } else if (P === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(
                `「呜嗯……那里戴着主人的环，好害羞……可我不会自己摘掉的……」`,
              );
              await era.printAndWait(
                `${target_name}擦了擦眼泪，红着脸把身子往你怀里靠了靠……`,
              );
            } else {
              await era.printAndWait(
                `「呜……又痛又麻……一碰就想到主人，好难为情呀……」`,
              );
              await era.printAndWait(
                `${target_name}眼眶还湿着，却乖乖贴着你的手心露出了浅笑……`,
              );
            }
          } else if (P === 16) {
            await era.printAndWait(`「唔……舌头还是有点大舌头……主人，以后说话含糊了，你不许笑我哦……？」`);
            await era.printAndWait(
              `${target_name}怯生生地张开嘴，小心地把舌尖上的环展示给你看……`,
            );
          } else if (P === 32) {
            await era.printAndWait(`「呜……戴上唇环以后，看起来是不是更听话了……？」`);
            await era.printAndWait(`${target_name}抿着唇轻轻蹭过唇环，红着脸偷瞄你的反应……`);
          } else if (P === 64) {
            await era.printAndWait(`「呜……戴着鼻环的话，主人走到哪儿都能牵着我了吧……？」`);
            await era.printAndWait(`${target_name}轻轻碰了碰鼻环，低下头害羞地笑了……`);
          }
        } else {
          await era.printAndWait(`${target_name}轻轻按着除环后的小孔，低声问你是不是不要她戴了……`);
        }
        // CFLAG:348  = 3（变量语义：CFLAG 族，348）
        kojo.穿环 = 3;
      } else if (kojo.穿环 <= 1 || game.kojo.口上开关 === 2) {
        if (era.get(`cflag:${target}:7`) & P) {
          if (P === 1) {
            await era.printAndWait(`「呜呜……又要扎吗……好痛、求你轻一点……」`);
            await era.printAndWait(
              `乳头再次被穿透，${target_name}痛得缩起肩膀，眼泪扑簌簌往下掉……`,
            );
          } else if (P === 2) {
            await era.printAndWait(`「好痛……别扯那里……肚脐要被拉破了……」`);
            await era.printAndWait(
              `${target_name}捂着肚子，看着脐环不住地小声抽泣……`,
            );
          } else if (P === 4) {
            await era.printAndWait(`「不要……那里真的受不了了……放过我吧……」`);
            await era.printAndWait(
              `${target_name}疼得直发抖，只能蜷缩着身子流泪……`,
            );
          } else if (P === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(`「不要……太可怕了……求你别再往那里穿环了……」`);
              await era.printAndWait(
                `${target_name}不敢低头看阴茎上的金属环，闭着眼哭得浑身发颤……`,
              );
            } else {
              await era.printAndWait(
                `「呜……太痛了……${sc()}真的受不了……快取下来吧……」`,
              );
              await era.printAndWait(
                `${target_name}疼得死死抓紧床单，眼泪浸湿了脸颊……`,
              );
            }
          } else if (P === 16) {
            await era.printAndWait(`「唔呜……通……舌头、好通……不要……」`);
            await era.printAndWait(
              `舌尖传来的剧痛让${target_name}话都说不全，眼泪顺着下巴直往下滴……`,
            );
          } else if (P === 32) {
            await era.printAndWait(`「呜……嘴唇一直在跳着痛……好可怕……」`);
            await era.printAndWait(`${target_name}缩着脖子捂住嘴角，压抑不住地哭出声来……`);
          } else if (P === 64) {
            await era.printAndWait(
              `「呜呜……鼻子上又被穿上了……${sc()}真的变成你的牲口了吗……好怕……」`,
            );
            await era.printAndWait(
              `${target_name}摸着冰冷的鼻环，委屈又害怕地抽噎起来……`,
            );
          }
        } else {
          await era.printAndWait(`${target_name}小心翼翼地捂着摘环后的小孔，生怕再被扎一次……`);
        }
        // CFLAG:348  = 2（变量语义：CFLAG 族，348）
        kojo.穿环 = 2;
      }
    }
    return 0;
  }

  // ============================================================
  // 触手系（COM102-110）——K2 正文原先一条分支都没有（整族缺格）。
  //
  // == 方向（读实现定，不猜）==
  //   102-107 与 109 走 JUMP 到各自的「器具」真身，**不改写 SELECTCOM**
  //   （`com-tentacle.js:294-311` 的 `jump_com` 默认不 rewrite），所以分支键
  //   仍是 102-109；108 由本族真身 `com108` 自处理（`com-tentacle.js:313`）。
  //   触手是**玩家操控的一方**，动作全落在目标身上（B 文本见
  //   `com-tentacle.js:578-624` 的 B_TOGGLE 表）。
  //
  // == 着脱判定 ==
  //   照 46 的既有写法（本文件同一结构）：`tequip:N` 为 1 = 这一下是「装上」，
  //   0 = 「解开」（`com-toy.js` 的 set_tq 逐条取反；`com-sm.js:786` 的 46 同）。
  //
  // == 计数槽 ==
  //   CFLAG:132-140（本体）/ 141-149（着脱）：一个指令一槽、按指令号升序一一
  //   对应（102→132 … 110→140）。`_slot-registry.cjs --claim 132…149` 核为
  //   净空；K0-K3 共用同一组号（同 CFLAG:301 的先例）。
  //
  // == 语感（只取本文件正文）==
  //   短句 + 呜/唔/啊啊，怯；句尾多「…」，请示用「请…」。**低档不许预设
  //   亲昵**：初回一律陌生/抗拒/不知所措（对手是第一次见的异形），高档才是
  //   「为了主人在忍」。
  // ============================================================
  const t_kojo = (i) => era.get(`cflag:${target}:${132 + i}`) || 0;
  const t_set = (i, v) => era.set(`cflag:${target}:${132 + i}`, v);
  const d_kojo = (i) => era.get(`cflag:${target}:${141 + i}`) || 0;
  const d_set = (i, v) => era.set(`cflag:${target}:${141 + i}`, v);
  // COM135 / COM150 的里程碑计数器（CFLAG:211 / 212）。
  // 这两条都**不是 TEQUIP 装/解型**指令，所以不用 t_/d_ 那一对「装着中 / 放开后」
  // 阶梯，只留**一条**「初回 0 → 1，二回目以降走五阶」的计数器 —— 形制同
  // `kojo.爱抚`（CFLAG:301）的单计数器写法。
  // 取 211 / 212 的依据（**没有**顺着上面 141-149 往下加：149 已被本文件头
  // 声明的 141-149 着脱段占为 d_kojo(8) 的预留位，150 之后 151/152 又各有其主、
  // 153-189 是加厚层专批区）：跑 `_audit/probes/_slot-registry.cjs --free` 取净空段
  // 211-213，再 `--claim 211 212` 实测 **两个都「可用 ✓」**。
  // K0-K3 共用同一组号（同 CFLAG:132-148 的先例：一个角色只会命中一份 K 的口上）。
  const f135 = () => era.get(`cflag:${target}:211`) || 0;
  const f135_set = (v) => era.set(`cflag:${target}:211`, v);
  const f150 = () => era.get(`cflag:${target}:212`) || 0;
  const f150_set = (v) => era.set(`cflag:${target}:212`, v);
  // COM122 阴茎互捅的里程碑计数器（CFLAG:213）—— 与上面 211/212 同一个净空段：
  // `_audit/probes/_slot-registry.cjs --free` 出 211-213，`--claim 213` 实测「可用 ✓」。
  // 形制同 f135/f150（初回 0 → 1，二回目以降五档）；K0-K3 共用这一个号。
  const f122 = () => era.get(`cflag:${target}:213`) || 0;
  const f122_set = (v) => era.set(`cflag:${target}:213`, v);

  // IF SELECTCOM == 102（肛交触手／TEQUIP:13；CFLAG:132）
  if (era_flag.selectcom === 102 && era.get(`tequip:${target}:13`)) {
    if (t_kojo(0) === 0) {
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「呜……后面……好、好粗……进、进来了……」`);
        await era.printAndWait(
          `${target_name}的屁股被又长又粗的触手撑开，整个人吓得僵在原地……`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「唔……好痛……主人……好痛……」`);
        await era.printAndWait(`${target_name}咬着嘴唇，眼泪在眼眶里直打转，手却死死拽着你的衣角……`);
      } else {
        await era.printAndWait(
          `「呜……！不、不要……那种东西……不要放进后面……！」`,
        );
        await era.printAndWait(
          `${target_name}一边哭一边拼命往前爬，却被触手卷住腰拖了回来……`,
        );
      }
      t_set(0, 1);
      return 0;
    }
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (era.get(`abl:${target}:3`) || 0) >= 3 &&
      (t_kojo(0) <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……顶得好深……好羞人，可肚子里又热又麻……别停呀${heart(1)}」`);
      t_set(0, 6);
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (t_kojo(0) <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……撑得好胀……好丢脸，可身体怎么……不讨厌了呢……」`);
      t_set(0, 5);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (era.get(`abl:${target}:3`) || 0) >= 3 &&
      (t_kojo(0) <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人……里面在发烫……别走开，拉着我好不好……」`);
      t_set(0, 4);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (t_kojo(0) <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「呜……好粗……可、可是主人看着的话，我会乖乖忍住的……」`);
      t_set(0, 3);
    } else if (t_kojo(0) <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「呜……！痛……好痛……不要了……！」`);
      t_set(0, 2);
    }
    return 0;
  } else if (
    era_flag.selectcom === 102 &&
    ((era.get(`tequip:${target}:13`) || 0) === 0)
  ) {
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(0) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「……呜呜……抽出来了……后面空落落的，好难为情……」`);
      d_set(0, 2);
    } else if (d_kojo(0) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「……哈……哈……结束了吗……」`);
      d_set(0, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 103（触手凌辱阴蒂／TEQUIP:14；CFLAG:133）
  if (era_flag.selectcom === 103 && era.get(`tequip:${target}:14`)) {
    if (t_kojo(1) === 0) {
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「啊……呜……那里……那里被碰到了……」`);
        await era.printAndWait(
          `${target_name}的大腿猛地一抖，整个人往后缩去，脸却已经红透了……`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「呜……不要……那里……不行……」`);
        await era.printAndWait(`${target_name}夹紧了腿，把脸埋进手臂里小声呜咽……`);
      } else {
        await era.printAndWait(`「呜……！不要……别碰那里……！」`);
        await era.printAndWait(`${target_name}用手护着身子往后躲，眼泪一颗颗掉了下来……`);
      }
      t_set(1, 1);
      return 0;
    }
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (era.get(`abl:${target}:0`) || 0) >= 3 &&
      (t_kojo(1) <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……颤得停不下来……好羞耻，可那里好舒服……再蹭一下嘛${heart(1)}」`);
      t_set(1, 6);
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (t_kojo(1) <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「唔……又、又是那里……好痒……」`);
      t_set(1, 5);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (era.get(`abl:${target}:0`) || 0) >= 3 &&
      (t_kojo(1) <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「主人……让它轻一点好不好……我、我快站不住了……」`);
      t_set(1, 4);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (t_kojo(1) <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……那里……很、很敏感的……」`);
      t_set(1, 3);
    } else if (t_kojo(1) <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「呜……！不要……！」`);
      t_set(1, 2);
    }
    return 0;
  } else if (
    era_flag.selectcom === 103 &&
    ((era.get(`tequip:${target}:14`) || 0) === 0)
  ) {
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(1) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「……呜……终于松开了……腿软得合不拢，主人扶我一下嘛……」`);
      d_set(1, 2);
    } else if (d_kojo(1) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「……呼……终于……停下来了……」`);
      d_set(1, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 104（触手凌辱乳头／TEQUIP:15；CFLAG:134）
  if (era_flag.selectcom === 104 && era.get(`tequip:${target}:15`)) {
    if (t_kojo(2) === 0) {
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「呜……胸口……被缠住了……」`);
        await era.printAndWait(
          `${target_name}低着头，双臂抱紧胸口，指尖却抓不住滑腻的触手……`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「唔……乳头……不要……」`);
        await era.printAndWait(`${target_name}缩着肩膀，声音越说越小，生怕惹你不高兴……`);
      } else {
        await era.printAndWait(`「呜……！胸、胸部……不要……！」`);
        await era.printAndWait(
          `${target_name}死命用手臂护着胸口，却还是被细滑的触手从缝里钻了进去……`,
        );
      }
      t_set(2, 1);
      return 0;
    }
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (era.get(`abl:${target}:1`) || 0) >= 3 &&
      (t_kojo(2) <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……明明羞得要哭了……可再、再用力捏一下也没关系的……${heart(1)}」`);
      t_set(2, 6);
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (t_kojo(2) <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「唔……好痒……好奇怪……」`);
      t_set(2, 5);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (era.get(`abl:${target}:1`) || 0) >= 3 &&
      (t_kojo(2) <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「主人……那里被触手绕着好痒……还是主人自己碰我比较好……」`);
      t_set(2, 4);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (t_kojo(2) <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……请温柔一点……」`);
      t_set(2, 3);
    } else if (t_kojo(2) <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「呜……！不要捏……！」`);
      t_set(2, 2);
    }
    return 0;
  } else if (
    era_flag.selectcom === 104 &&
    ((era.get(`tequip:${target}:15`) || 0) === 0)
  ) {
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(2) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「……呜……松开了……可胸口还又红又立着，好丢人……」`);
      d_set(2, 2);
    } else if (d_kojo(2) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「……呜……总算放开胸口了……」`);
      d_set(2, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 105（触手榨乳／TEQUIP:16；CFLAG:135）
  if (era_flag.selectcom === 105 && era.get(`tequip:${target}:16`)) {
    if (t_kojo(3) === 0) {
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「呜……吸、吸住了……」`);
        await era.printAndWait(
          `${target_name}被带吸盘的触手吸着胸口，肩膀一颤一颤的，嘴里漏出细碎喘息……`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「唔……不要……那里不能吸……」`);
        await era.printAndWait(`${target_name}把胸口藏进手臂里，红着脸不敢抬头看你……`);
      } else {
        await era.printAndWait(`「呜……！不要……好奇怪……那种感觉……！」`);
        await era.printAndWait(
          `${target_name}死死抓着床单，眼泪一颗一颗砸了下来……`,
        );
      }
      t_set(3, 1);
      return 0;
    }
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (era.get(`abl:${target}:1`) || 0) >= 3 &&
      (t_kojo(3) <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……停不住地流出来了……好羞耻，可被吸得整个人都软了……${heart(1)}」`);
      t_set(3, 6);
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (t_kojo(3) <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……又吸……胸口要空了……」`);
      t_set(3, 5);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (era.get(`abl:${target}:1`) || 0) >= 3 &&
      (t_kojo(3) <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「主人……被吸成这样，我、我会连站都站不稳的……」`);
      t_set(3, 4);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (t_kojo(3) <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……被你看着这样吸，好难为情呀……」`);
      t_set(3, 3);
    } else if (t_kojo(3) <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「呜……！不要吸……好痛……！」`);
      t_set(3, 2);
    }
    return 0;
  } else if (
    era_flag.selectcom === 105 &&
    ((era.get(`tequip:${target}:16`) || 0) === 0)
  ) {
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(3) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「……呜……拔掉了……胸口又麻又胀，还在滴呢……」`);
      d_set(3, 2);
    } else if (d_kojo(3) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「……呜……终于放开了……」`);
      d_set(3, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 106（触手紧缚／TEQUIP:44；CFLAG:136）
  if (era_flag.selectcom === 106 && era.get(`tequip:${target}:44`)) {
    if (t_kojo(4) === 0) {
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「呜……被、被绑住了……动不了……」`);
        await era.printAndWait(
          `${target_name}的身体被无数滑腻的触手一圈圈缠紧，呼吸顿时乱了……`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「唔……好紧……主人……请不要绑得太紧……」`);
        await era.printAndWait(`${target_name}被缠到背后的手一直在抖，却不敢反抗……`);
      } else {
        await era.printAndWait(`「呜……！动、动不了……放开我……！」`);
        await era.printAndWait(
          `${target_name}吓得挣了几下，却只让触手越收越紧……`,
        );
      }
      t_set(4, 1);
      return 0;
    }
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (era.get(`abl:${target}:21`) || 0) >= 3 &&
      (t_kojo(4) <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……勒得好紧……动不了反而好心跳，再、再缠紧一点也可以……${heart(1)}」`);
      t_set(4, 6);
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (t_kojo(4) <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呜……全身都动不了了……好羞人，可这样靠着你好像也不坏……」`);
      t_set(4, 5);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (era.get(`abl:${target}:21`) || 0) >= 3 &&
      (t_kojo(4) <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人……不绑着我也不会逃的，我只想待在你身边呀……」`);
      t_set(4, 4);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (t_kojo(4) <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「唔……勒得有点痛，但既然是主人绑的……我会乖乖忍住的……」`);
      t_set(4, 3);
    } else if (t_kojo(4) <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「呜……！好难受……解开……！」`);
      t_set(4, 2);
    }
    return 0;
  } else if (
    era_flag.selectcom === 106 &&
    ((era.get(`tequip:${target}:44`) || 0) === 0)
  ) {
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(4) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「……呜……松开了……手腕勒出红印子了，主人帮我吹吹好不好……」`);
      d_set(4, 2);
    } else if (d_kojo(4) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「……呜……终于放开我了……」`);
      d_set(4, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 107（触手灌肠／TEQUIP:46；CFLAG:137）
  if (era_flag.selectcom === 107 && era.get(`tequip:${target}:46`)) {
    if (t_kojo(5) === 0) {
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「啊……呜……流、流进来了……」`);
        await era.printAndWait(
          `${target_name}的小腹被粗大触手注满液体，已经明显鼓了起来……`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「呜……好难受……肚子……」`);
        await era.printAndWait(`${target_name}颤抖着按住发胀的小腹，不停地小口喘气……`);
      } else {
        await era.printAndWait(`「呜……！不要……不要灌进来……！」`);
        await era.printAndWait(
          `${target_name}的肚子里咕噜咕噜地响着，眼泪止不住地涌了出来……`,
        );
      }
      t_set(5, 1);
      return 0;
    }
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (era.get(`abl:${target}:3`) || 0) >= 3 &&
      (era.get(`abl:${target}:21`) || 0) >= 3 &&
      (t_kojo(5) <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呜……已经满得不行了……可被灌进来的时候好热，再、再多一点……${heart(1)}」`);
      t_set(5, 6);
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (t_kojo(5) <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……又流进来了……咕噜咕噜的……」`);
      t_set(5, 5);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (era.get(`abl:${target}:3`) || 0) >= 3 &&
      (era.get(`abl:${target}:21`) || 0) >= 3 &&
      (t_kojo(5) <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人……只要你夸我一句，我一定会忍到极限的……」`);
      t_set(5, 4);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (t_kojo(5) <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……好胀……可是……」`);
      t_set(5, 3);
    } else if (t_kojo(5) <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「呜……！不行……要出来了……！」`);
      t_set(5, 2);
    }
    return 0;
  } else if (
    era_flag.selectcom === 107 &&
    ((era.get(`tequip:${target}:46`) || 0) === 0)
  ) {
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(5) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「……呜……抽出来了……不行，肚子里快压不住了……别看我呀……」`);
      d_set(5, 2);
    } else if (d_kojo(5) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「……呜……终于结束了……」`);
      d_set(5, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 108（触手口辱／TEQUIP:98；CFLAG:138）
  // 嘴巴被塞住 ⇒ 台词走「唔…」+ 括弧里的心声（口塞系同款处理）。
  if (era_flag.selectcom === 108 && era.get(`tequip:${target}:98`)) {
    if (t_kojo(6) === 0) {
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……嗯……（进、进来了……好热……）」`);
        await era.printAndWait(`${target_name}的嘴角被撑开，眼眶立刻泛起水光……`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「唔……呜……（不要……）」`);
        await era.printAndWait(`${target_name}紧闭着眼，肩膀不停发抖……`);
      } else {
        await era.printAndWait(`「唔！唔唔……！（不要……！）」`);
        await era.printAndWait(
          `${target_name}惊慌地用手推着触手，却被轻易按了回去……`,
        );
      }
      t_set(6, 1);
      return 0;
    }
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (era.get(`abl:${target}:16`) || 0) >= 3 &&
      (t_kojo(6) <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「唔……嗯……${heart(1)}」`);
      await era.printAndWait(`${target_name}的喉咙一收一收地动着……`);
      t_set(6, 6);
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (t_kojo(6) <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「唔……唔唔……（好粗……）」`);
      t_set(6, 5);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (era.get(`abl:${target}:16`) || 0) >= 3 &&
      (t_kojo(6) <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「唔……嗯……（主人给的……我会含住……）」`);
      t_set(6, 4);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (t_kojo(6) <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「唔……呜……（请……不要太勉强……）」`);
      t_set(6, 3);
    } else if (t_kojo(6) <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「唔唔……！（拔出去……！）」`);
      t_set(6, 2);
    }
    return 0;
  } else if (
    era_flag.selectcom === 108 &&
    ((era.get(`tequip:${target}:98`) || 0) === 0)
  ) {
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(6) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「……噗哈……哈啊……嘴角都湿了……」`);
      d_set(6, 2);
    } else if (d_kojo(6) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「……咳咳……呜……」`);
      d_set(6, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 109（触手凌辱阴茎／TEQUIP:17；CFLAG:139）
  // ABLE 判 `TALENT:121 扶她 || 122 男人` ⇒ 对象必有阴茎。
  if (era_flag.selectcom === 109 && era.get(`tequip:${target}:17`)) {
    if (t_kojo(7) === 0) {
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「啊……呜……那里……被缠住了……」`);
        await era.printAndWait(
          `${target_name}的阴茎被带着肉瘤的触手一圈圈卷紧，整个人顿时发软……`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「唔……不要碰那里……」`);
        await era.printAndWait(`${target_name}羞得弯下腰，想把身子缩起来藏住……`);
      } else {
        await era.printAndWait(`「呜……！不、不行……！」`);
        await era.printAndWait(
          `${target_name}死死并紧双腿，却还是被触手从缝隙里钻了进去……`,
        );
      }
      t_set(7, 1);
      return 0;
    }
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (era.get(`abl:${target}:0`) || 0) >= 3 &&
      (t_kojo(7) <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「呜……缠得好紧……好羞耻，快、快再套弄几下……我要到了……${heart(1)}」`);
      t_set(7, 6);
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (t_kojo(7) <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……又来了……好舒服……可是……」`);
      t_set(7, 5);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (era.get(`abl:${target}:0`) || 0) >= 3 &&
      (t_kojo(7) <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人……别移开眼……哪怕这么难看，也请你只看着我……」`);
      t_set(7, 4);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (t_kojo(7) <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……不要看……」`);
      t_set(7, 3);
    } else if (t_kojo(7) <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「呜……！要、要出来了……！」`);
      t_set(7, 2);
    }
    return 0;
  } else if (
    era_flag.selectcom === 109 &&
    ((era.get(`tequip:${target}:17`) || 0) === 0)
  ) {
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(7) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「……呜……放开了……可是还硬着……」`);
      d_set(7, 2);
    } else if (d_kojo(7) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「……哈……哈……放开了……」`);
      d_set(7, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 110（穿脱衣服；CFLAG:140）
  // ⚠ `com110` 是**自带输入循环的子菜单**、全出口 `return 0`
  // （`com-cloth.js` 文件头「子菜单不消耗调教回合」）⇒ train-loop 判为回合
  // 取消，SOURCE_CHECK 不跑、口上入口（`source-check.js:3537`）根本不被调用。
  // 本分支按指令票补齐（覆盖矩阵要求 110 有落点），待子菜单语义改动后生效。
  if (era_flag.selectcom === 110) {
    if (t_kojo(8) === 0) {
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「……要换衣服……那个、请转过去一下……」`);
      } else if ((era.get(`abl:${target}:17`) || 0) >= 3) {
        await era.printAndWait(`「……嗯……在你面前脱的话……」`);
        await era.printAndWait(`${target_name}的手指在衣襟上停了很久……`);
      } else {
        await era.printAndWait(`「诶……要、要在这里换吗……」`);
        await era.printAndWait(`${target_name}紧紧抱着衣服，慌慌张张地缩到屏风后面……`);
      }
      t_set(8, 1);
      return 0;
    }
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (era.get(`abl:${target}:17`) || 0) >= 3 &&
      (t_kojo(8) <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「呜……这件布料太少了，好羞人……可既然是你挑的，我穿给你看嘛……」`);
      t_set(8, 6);
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (t_kojo(8) <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……被看着换衣服……好难为情……」`);
      t_set(8, 5);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (era.get(`abl:${target}:17`) || 0) >= 3 &&
      (t_kojo(8) <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人挑的衣服……我会好好穿上的……」`);
      t_set(8, 4);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (t_kojo(8) <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……请不要一直看着……」`);
      t_set(8, 3);
    } else if (t_kojo(8) <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「……呜……请、请快一点……」`);
      t_set(8, 2);
    }
    return 0;
  }
  // IF SELECTCOM == 122（阴茎互捅；CFLAG:213）
  // **这条不是插入**：门 `able122`（`com-advanced.js:167`）只要求对象 `talent:121 扶她`
  // 或 `talent:122 男人`、玩家侧同理（或带把 `has_pband()`）⇒ 两边都有阴茎，
  // 动作是**两人对等贴着磨**。引擎正文 `message_b122`（同文件 :1193）写的是
  // 「…用已经湿掉的阴茎摩擦着自己的阴茎……」／「…和…用勃起的阴茎相互摩擦着……」。
  // 实行值门 `order122()`（同文件 :1028，阈值 20）；源值走 `src:11-14`。
  // 档位：初回 0 → 1；二回目以降五档（淫乱 6 / 爱慕 5 / 屈服刻印Lv3 4 / 屈服Lv2 3 / 其余 2）。
  // **低档一律不预设想腻、不称「主人」**；K2 的句式照本文件正文：短句＋呜/诶、不用波浪号。
  if (era_flag.selectcom === 122) {
    const mark2 = era.get(`mark:${target}:2`) || 0;
    if (f122() === 0) {
      await era.printAndWait(
        `「呜……要、要把那里贴在一起吗……？对、对不起……${sc()}的手在抖……」`,
      );
      await era.printAndWait(
        `${target_name}低着头不敢看，把两根并到一处的手一直在打颤……`,
      );
      // CFLAG:213  = 1（变量语义：CFLAG 族，213）
      f122_set(1);
      return 0;
    }
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (f122() <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……还想要……再、再磨一下……${heart(1)}」`);
      await era.printAndWait(
        `${target_name}说完自己先羞慌了，手却没松开，反而贴得更紧……`,
      );
      // CFLAG:213  = 6（变量语义：CFLAG 族，213）
      f122_set(6);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f122() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `${maybe_opener('gaze', target, 0.15)}「主人……${sc()}的、和主人的贴在一起……好奇怪……可是……${heart(1)}」`,
      );
      await era.printAndWait(`${target_name}红着眼眶，小心翼翼地自己动起了腰……`);
      // CFLAG:213  = 5（变量语义：CFLAG 族，213）
      f122_set(5);
    } else if (mark2 === 3 && (f122() <= 3 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「呜……贴着的地方……热热的……」`);
      await era.printAndWait(
        `${target_name}低着头，腰却不自觉往前凑了凑，随即又像被烫到似的僵住……`,
      );
      // CFLAG:213  = 4（变量语义：CFLAG 族，213）
      f122_set(4);
    } else if (mark2 === 2 && (f122() <= 2 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「……对、对不起……${sc()}……已经不知道该怎么办了……」`);
      await era.printAndWait(
        `${target_name}听话照做了，动作却生涩得找不准轻重，只会小幅度地挪……`,
      );
      // CFLAG:213  = 3（变量语义：CFLAG 族，213）
      f122_set(3);
    } else if (f122() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「呜……不行……这样磨的话……会、会变得很奇怪的……！」`);
      await era.printAndWait(
        `${target_name}缩着肩膀往后躲，一只手慌忙挡在两人相贴的地方……`,
      );
      // CFLAG:213  = 2（变量语义：CFLAG 族，213）
      f122_set(2);
    }
    return 0;
  }

  // IF SELECTCOM == 135（自助舔舐；CFLAG:211）
  // 门在 `com-advanced.js` 的 `able135`：只放行 `talent:314 种族 == 4`（无头骑士）、
  // 并显式排除 `talent:122 男人` ⇒ 分队只看 `talent:121 扶她`：有阴茎者是「自我口交」
  // （叼自己的阴茎），否则摘头舔自己的阴部（「自助舔阴」）。
  // 引擎正文（`message_b135`，同文件 :3667）写的是「拿下自己的头、放到阴部处舔舐」
  // ⇒ 身体动作一律按取头写，不写弯腰/折身那类柔韧系姿势。
  // 档位：初回 0 → 1；二回目以降五阶（淫乱+`abl:31 自慰中毒` 6 / 淫乱 5 /
  // 爱慕+自慰中毒 4 / 爱慕 3 / 其余 2）。**低档一律不预设想腻、不称「主人」**。
  if (era_flag.selectcom === 135) {
    const f135_penis = era.get(`talent:${target}:121`) === 1;
    if (f135() === 0) {
      if (f135_penis) {
        await era.printAndWait(`「呜……要、要我把头取下来叼着自己……？不、不要……！」`);
        await era.printAndWait(
          `${target_name}往后缩了缩，两只手无措地悬在半空，指尖一直在颈边打转……`,
        );
      } else {
        await era.printAndWait(`「呜……要我自己……舔、舔自己吗……？」`);
        await era.printAndWait(
          `${target_name}低着头半天没敢动，手悬在颈侧发颤，耳根一点点红透了……`,
        );
      }
      f135_set(1);
      return 0;
    }
    if (
      era.get(`talent:${target}:76`) === 1 &&
      era.get(`abl:${target}:31`) >= 3 &&
      (f135() <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……自己舔、居然……会这么舒服……${heart(1)}」`);
      await era.printAndWait(
        `${target_name}的舌头根本停不下来，羞红着脸把腰自己抬高了些……`,
      );
      f135_set(6);
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (f135() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……停、停不下来了……」`);
      await era.printAndWait(
        `${target_name}一边舔一边偷偷瞄你，一撞上你的目光就慌忙移开眼……`,
      );
      f135_set(5);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      era.get(`abl:${target}:31`) >= 3 &&
      (f135() <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人……我、我会努力的……」`);
      await era.printAndWait(
        `${target_name}抖着手把头摘了下来，眼泪含在眼眶里没掉下来……`,
      );
      f135_set(4);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f135() <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人……你让我做，我、我不会躲开的……」`);
      await era.printAndWait(
        `${target_name}小声应了一句，颤抖着把脑袋摘下来捧在手里……`,
      );
      f135_set(3);
    } else if (f135() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「呜……！不、不要……这种事……做不到……」`);
      await era.printAndWait(
        `${target_name}一边摇头一边往后挪，吓得把身子蜷成了一团……`,
      );
      f135_set(2);
    }
    return 0;
  }

  // IF SELECTCOM == 150（<癖好名>调教；CFLAG:212）
  // 指令名是**动态**的：`fetish(target) = cstr:<cid>:7`（`com-tentacle.js:75`；
  // 菜单名见 `train-name.js` 的 150 特例）。实现是**泛化的「被按着自己的癖好对待」**
  // ——源值走 `src:18 局部快感`，按 `abl:4 局部感觉` 与 `abl:40 局部中毒` 分档
  // （`com-tentacle.js:345-374`）。**本分支不写死任何具体癖好**（足 / 首绞 / 束缚…），
  // 动态读取 `cstr:<cid>:7`（空值回落「那里」）并自然嵌入台词。
  // 档位：初回 0 → 1；二回目以降五阶（淫乱+`abl:40 局部中毒`>=5 6 / 淫乱 5 /
  // 爱慕+局部中毒>=3 4 / 爱慕 3 / 其余 2）。
  if (era_flag.selectcom === 150) {
    const f150_name = String(era.get(`cstr:${target}:7`) || '').trim() || '那里';
    if (f150() === 0) {
      await era.printAndWait(`「呜……要碰我的${f150_name}吗……？为、为什么……」`);
      await era.printAndWait(
        `${target_name}被戳中软处，慌张地低下头，连手指都在打颤……`,
      );
      f150_set(1);
      return 0;
    }
    if (
      era.get(`talent:${target}:76`) === 1 &&
      era.get(`abl:${target}:40`) >= 5 &&
      (f150() <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……被这样按着${f150_name}……不、不行……一被这样弄就……${heart(1)}」`);
      await era.printAndWait(
        `${target_name}嘴上还在发抖想躲，身子却自己往你这边贴了过来……`,
      );
      f150_set(6);
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (f150() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……${f150_name}……再、再多一点……」`);
      await era.printAndWait(
        `${target_name}的呼吸早已乱成一团，咬着嘴唇却羞得不敢开口要更多……`,
      );
      f150_set(5);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      era.get(`abl:${target}:40`) >= 3 &&
      (f150() <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「主人……我、我的${f150_name}……请、请照着您喜欢的方式来吧……」`,
      );
      await era.printAndWait(
        `${target_name}羞得把脸埋进枕头里，声音细得几乎听不见……`,
      );
      f150_set(4);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f150() <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人……${f150_name}……我、我会忍耐的……」`);
      await era.printAndWait(
        `${target_name}闭着眼把身子交了出去，肩膀却还紧张地绷着……`,
      );
      f150_set(3);
    } else if (f150() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「呜……为、为什么会知道${f150_name}的事……」`);
      await era.printAndWait(
        `${target_name}被按着${f150_name}对待，嘴上不敢承认，身子却抖得厉害……`,
      );
      f150_set(2);
    }
    return 0;
  }

  // ============================================================
  // COM18 / 47 / 48 / 49 —— K2 原先一条分支都没有（覆盖矩阵实测缺格）。
  //
  // == 号源（214 不可用，顺延到 215-218）==
  //   任务书原定 214-217。跑 `_audit/probes/_slot-registry.cjs --claim 214` 实测
  //   **214 不可用 ✗（保留集，全角色共享）**——214 被 `kojo-k14-nobleman.js:5165`
  //   的「首次C绝顶」占着。于是 `--claim 215 216 217 218` 复核，四个全「可用 ✓」。
  //   本层取 215(18) / 216(47) / 217(48) / 218(49)，与 211-213 同一个净空段。
  //   形制同 f135/f150/f122：初回 0 → 1，二回目以降五档。K0-K3 共用这一组号。
  //
  // == 两态判定（读实现定，不猜）==
  //   18：`com-toy.js:547` 的 `set_tq(target, 18, 1 - tq(target, 18))` 逐次取反。
  //   47：`com-sm.js:895-906` 已穿着 → `set_tq(target, 47, 0)` 即返回；否则置 1。
  //   49：`com-sm.js:1116` 的 `set_tq(target, 49, 1 - tq(target, 49))` 逐次取反。
  //   ⇒ 口上跑在指令**之后**（位已落定）：「已置」＝刚打开、「已清」＝刚关掉。
  //
  // == 方向（`message_b*` 逐字核过）==
  //   18 调教者拿水冲对象；47 调教者给对象套上／解开拘束衣；
  //   48 `message_b48` 是「${player_name}把${tname}的…阴茎、用脚踩着…」
  //      ⇒ **调教者踩对象**，对象是被踩的一边（一次性、无反向）；
  //   49 调教者给对象的菊花插电极／拔电极。
  // ============================================================
  const f18 = () => era.get(`cflag:${target}:215`) || 0;
  const f18_set = (v) => era.set(`cflag:${target}:215`, v);
  const f47 = () => era.get(`cflag:${target}:216`) || 0;
  const f47_set = (v) => era.set(`cflag:${target}:216`, v);
  const f48 = () => era.get(`cflag:${target}:217`) || 0;
  const f48_set = (v) => era.set(`cflag:${target}:217`, v);
  const f49 = () => era.get(`cflag:${target}:218`) || 0;
  const f49_set = (v) => era.set(`cflag:${target}:218`, v);

  // IF SELECTCOM == 18（淋浴；CFLAG:215，两态）
  // 档位：初回 0 → 1；二回目以降五档（淫乱 6 / 爱慕 5 / 屈服刻印Lv3 4 / Lv2 3 / 其余 2）。
  // **低档一律不预设想腻、不称「主人」**。
  if (era_flag.selectcom === 18) {
    const mark2 = era.get(`mark:${target}:2`) || 0;
    if (era.get(`tequip:${target}:18`)) {
      // —— 刚开（`tequip:18` 已置）——
      if (f18() === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「啊……水、水好舒服……被这样冲着……${heart(1)}」`);
          await era.printAndWait(
            `${target_name}仰起脸迎着水流，湿透的发丝贴在颈侧，身子不自觉往水柱底下挪……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「主人……请、请帮${sc()}洗干净……」`);
          await era.printAndWait(
            `${target_name}低着头站在水下，肩背起初绷得笔直，被温水一浇才慢慢松开……`,
          );
        } else {
          await era.printAndWait(`「呜……水、水好冷……」`);
          await era.printAndWait(
            `${target_name}缩着肩膀，被水淋到脖子时抖了一下，却不敢躲开……`,
          );
        }
        // CFLAG:215  = 1（变量语义：CFLAG 族，215；COM18 初回）
        f18_set(1);
        return 0;
      }
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (f18() <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呜……再、再往下一点……那里${sc()}自己够不到……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}红着脸把腰往前送了送，水顺着脊背往下淌，喉咙里漏出细软的喘息……`,
        );
        // CFLAG:215  = 6（变量语义：CFLAG 族，215）
        f18_set(6);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (f18() <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人……亲手给${sc()}洗……这种事……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}悄悄盯着你的手，被水汽熏红的脸却一直舍不得转开……`,
        );
        // CFLAG:215  = 5（变量语义：CFLAG 族，215）
        f18_set(5);
      } else if (mark2 === 3 && (f18() <= 3 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(`「呜……随、随你洗……反正${sc()}也拦不住……」`);
        await era.printAndWait(
          `${target_name}把脸扭到一边，被水冲过肩头时，紧绷的肩膀塌了下来……`,
        );
        // CFLAG:215  = 4（变量语义：CFLAG 族，215）
        f18_set(4);
      } else if (mark2 === 2 && (f18() <= 2 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(`「呜……水、水好烫……」`);
        await era.printAndWait(
          `${target_name}缩了一下脖子，皮肤被烫得发红，却仍不敢往后退……`,
        );
        // CFLAG:215  = 3（变量语义：CFLAG 族，215）
        f18_set(3);
      } else if (f18() <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「呜……别、别拿水冲${sc()}……」`);
        await era.printAndWait(
          `${target_name}别开脸任水浇着，被碰到时整个人都绷紧了……`,
        );
        // CFLAG:215  = 2（变量语义：CFLAG 族，215）
        f18_set(2);
      }
      return 0;
    }
    // —— 刚关（`tequip:18` 已清）——
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (f18() <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……怎么、怎么停了……${sc()}还没洗完呢……${heart(1)}」`);
      await era.printAndWait(
        `${target_name}还站在原地滴水，回过身拉住你的袖口，眼神湿漉漉的……`,
      );
      // CFLAG:215  = 6（变量语义：CFLAG 族，215）
      f18_set(6);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f18() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人……已经好了吗……${sc()}身上还在滴水……${heart(1)}」`);
      await era.printAndWait(
        `${target_name}抱着手臂站在水汽里，发梢的水一滴一滴落在地上……`,
      );
      // CFLAG:215  = 5（变量语义：CFLAG 族，215）
      f18_set(5);
    } else if (mark2 === 3 && (f18() <= 3 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「……停、停就停了……」`);
      await era.printAndWait(`${target_name}甩了甩湿掉的头发，低着头没有再看你……`);
      // CFLAG:215  = 4（变量语义：CFLAG 族，215）
      f18_set(4);
    } else if (mark2 === 2 && (f18() <= 2 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「……呜……总算停了……」`);
      await era.printAndWait(
        `${target_name}轻轻吐出一口气，湿漉漉地站在那里，脸还是红的……`,
      );
      // CFLAG:215  = 3（变量语义：CFLAG 族，215）
      f18_set(3);
    } else if (f18() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「呜……湿、湿透了……」`);
      await era.printAndWait(
        `${target_name}把湿透的衣服拢了拢，怯生生地别过头去不再说话……`,
      );
      // CFLAG:215  = 2（变量语义：CFLAG 族，215）
      f18_set(2);
    }
    return 0;
  }

  // IF SELECTCOM == 47（拘束衣穿着；CFLAG:216，两态）
  // 门 `com-sm.js:1819`：`tq(47)` 已穿着时放行（= 解除），否则要 `item:23 拘束衣`
  // ＋ 助手在场且助手 `abl:20 抖S >= 2`。口上**不写「谁穿在谁身上」的措辞**。
  if (era_flag.selectcom === 47) {
    const mark2 = era.get(`mark:${target}:2`) || 0;
    if (era.get(`tequip:${target}:47`)) {
      // —— 刚穿上（`tequip:47` 已置）——
      if (f47() === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「呜……这种东西……绑、绑紧一点……${heart(1)}」`);
          await era.printAndWait(
            `${target_name}羞红着脸自己把手臂伸进袖子里，带子一圈圈收紧时，喉咙里先漏出一声轻喘……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「主人……这样的话……${sc()}就动不了了……」`);
          await era.printAndWait(
            `${target_name}乖乖把手臂举起来，被袖子裹住的时候，脸一下子红透了……`,
          );
        } else {
          await era.printAndWait(`「呜……这、这是什么……别套在${sc()}身上……」`);
          await era.printAndWait(
            `${target_name}慌忙挣了两下，还是被按着把手臂塞进了袖子里……`,
          );
        }
        // CFLAG:216  = 1（变量语义：CFLAG 族，216；COM47 初回）
        f47_set(1);
        return 0;
      }
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (f47() <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜……再、再紧一点……贴着皮肉……${sc()}喜欢这样……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}在袖子里悄悄动了动手指，带子一收紧，肩膀便软了下去……`,
        );
        // CFLAG:216  = 6（变量语义：CFLAG 族，216）
        f47_set(6);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (f47() <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「主人……手臂……被绑到背后了……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}试着挣了一下，袖子纹丝不动，只好红着脸低下头……`,
        );
        // CFLAG:216  = 5（变量语义：CFLAG 族，216）
        f47_set(5);
      } else if (mark2 === 3 && (f47() <= 3 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(`「呜……随、随你绑……反正${sc()}挣不开……」`);
        await era.printAndWait(
          `${target_name}不再挣了，垂着眼站在那里，姿势倒像是认了……`,
        );
        // CFLAG:216  = 4（变量语义：CFLAG 族，216）
        f47_set(4);
      } else if (mark2 === 2 && (f47() <= 2 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(`「呜……袖子……手、手臂动不了了……」`);
        await era.printAndWait(
          `${target_name}扭着肩膀试了好几次，越是挣扎，带子收得越紧……`,
        );
        // CFLAG:216  = 3（变量语义：CFLAG 族，216）
        f47_set(3);
      } else if (f47() <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「呜……松、松开……！」`);
        await era.printAndWait(
          `${target_name}被裹在袖子里慌乱地踢了两下腿，眼眶已经红了……`,
        );
        // CFLAG:216  = 2（变量语义：CFLAG 族，216）
        f47_set(2);
      }
      return 0;
    }
    // —— 刚脱下（`tequip:47` 已清）——
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (f47() <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……解开做什么……${sc()}还没绑够呢……${heart(1)}」`);
      await era.printAndWait(
        `${target_name}揉着被勒红的手腕，怯怯地望向你，语气里带着藏不住的不情愿……`,
      );
      // CFLAG:216  = 6（变量语义：CFLAG 族，216）
      f47_set(6);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f47() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人……已经可以了吗……${heart(1)}」`);
      await era.printAndWait(
        `${target_name}把手放下来，肩膀一下子轻了，却又有点失落地拽住你衣角……`,
      );
      // CFLAG:216  = 5（变量语义：CFLAG 族，216）
      f47_set(5);
    } else if (mark2 === 3 && (f47() <= 3 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「……解、解开了……」`);
      await era.printAndWait(
        `${target_name}活动着发酸的手臂，别开脸没让你看到表情……`,
      );
      // CFLAG:216  = 4（变量语义：CFLAG 族，216）
      f47_set(4);
    } else if (mark2 === 2 && (f47() <= 2 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「……啊……手臂……麻、麻了……」`);
      await era.printAndWait(
        `${target_name}垂着手臂站了一会儿，才慢慢把发麻的手指伸直……`,
      );
      // CFLAG:216  = 3（变量语义：CFLAG 族，216）
      f47_set(3);
    } else if (f47() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「呜……总算……松开了……」`);
      await era.printAndWait(
        `${target_name}慌忙把袖子甩到一边，退开两步，胸口起伏得厉害……`,
      );
      // CFLAG:216  = 2（变量语义：CFLAG 族，216）
      f47_set(2);
    }
    return 0;
  }

  // IF SELECTCOM == 48（践踏；CFLAG:217，一次性单向）
  // 方向：`message_b48`（`com-sm.js:2084-2094`）逐字是
  // 「${player_name}把${tname}的…阴茎、用脚踩着…」⇒ **调教者踩对象**。
  // 门 `com-sm.js:1840`：对象须 `talent:121 扶她` 或 `talent:122 男人`。
  if (era_flag.selectcom === 48) {
    const mark2 = era.get(`mark:${target}:2`) || 0;
    if (f48() === 0) {
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「呜……踩、踩吧……用力踩……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}羞红着脸自己把腰往你脚底送，仰着头喘气，一点也不像被逼的……`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「主人……用脚……踩${sc()}那里吗……」`);
        await era.printAndWait(
          `${target_name}看着落下来的鞋底，发着抖却没有躲，只是乖乖闭上了眼……`,
        );
      } else {
        await era.printAndWait(`「呜……你、你要干什么……别用脚踩那里……！」`);
        await era.printAndWait(
          `${target_name}吓得往后缩，脚踝却被按住，鞋底压下来时整个人都僵住了……`,
        );
      }
      // CFLAG:217  = 1（变量语义：CFLAG 族，217；COM48 初回）
      f48_set(1);
      return 0;
    }
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (f48() <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……哈啊……再、再用力……${heart(1)}」`);
      await era.printAndWait(
        `${target_name}自己挺起腰迎上去，被踩得说不出整句，眼尾全是泪光……`,
      );
      // CFLAG:217  = 6（变量语义：CFLAG 族，217）
      f48_set(6);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f48() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人……被你踩着……${sc()}居然会发软……好羞耻……${heart(1)}」`);
      await era.printAndWait(
        `${target_name}用手背挡住通红的脸，腰却贴着鞋底没有挪开……`,
      );
      // CFLAG:217  = 5（变量语义：CFLAG 族，217）
      f48_set(5);
    } else if (mark2 === 3 && (f48() <= 3 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「呜……随、随你踩……反正${sc()}说不出拒绝……」`);
      await era.printAndWait(`${target_name}咬着牙不敢出声，膝盖却一直在发抖……`);
      // CFLAG:217  = 4（变量语义：CFLAG 族，217）
      f48_set(4);
    } else if (mark2 === 2 && (f48() <= 2 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「呜……别、别碾……那里……」`);
      await era.printAndWait(`${target_name}的腰猛地一弹，很快又被人按了回去……`);
      // CFLAG:217  = 3（变量语义：CFLAG 族，217）
      f48_set(3);
    } else if (f48() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「呜……别用脚碰${sc()}……」`);
      await era.printAndWait(
        `${target_name}扭着身子想躲开，鞋底一压下来就吓得整张脸都白了……`,
      );
      // CFLAG:217  = 2（变量语义：CFLAG 族，217）
      f48_set(2);
    }
    return 0;
  }

  // IF SELECTCOM == 49（肛门电极；CFLAG:218，两态）
  // `com-sm.js:1116` 的 `set_tq(target, 49, 1 - tq(target, 49))` 逐次取反；
  // `message_b49`（同文件 :2097-2104）「体内的电极被拿下来了」／「菊花、被插入了电极」。
  if (era_flag.selectcom === 49) {
    const mark2 = era.get(`mark:${target}:2`) || 0;
    if (era.get(`tequip:${target}:49`)) {
      // —— 刚通电／刚插入（`tequip:49` 已置）——
      if (f49() === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呜……插、插进来吧……${sc()}的菊花……等着呢……${heart(1)}」`);
          await era.printAndWait(
            `${target_name}红着脸自己把腰抬起来，异物一滑进去，喉咙里便溢出细软的呜咽……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「主人……那种东西……要放进${sc()}里面吗……」`);
          await era.printAndWait(
            `${target_name}缩了一下，还是乖乖把腰沉下去，手指死死抓着床沿不敢松开……`,
          );
        } else {
          await era.printAndWait(`「呜……住、住手……那种东西……不许插进来……！」`);
          await era.printAndWait(
            `${target_name}拼命夹紧腿，被掰开的时候，眼泪先掉了下来……`,
          );
        }
        // CFLAG:218  = 1（变量语义：CFLAG 族，218；COM49 初回）
        f49_set(1);
        return 0;
      }
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (f49() <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜……电流……再、再强一点……${sc()}里面……麻了……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}的腰不受控地发抖，声音都变了调，却还羞怯地讨着更多……`,
        );
        // CFLAG:218  = 6（变量语义：CFLAG 族，218）
        f49_set(6);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (f49() <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人……里面……在、在跳……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}把脸埋进臂弯，腰却怯生生地朝着你的方向抬了一点……`,
        );
        // CFLAG:218  = 5（变量语义：CFLAG 族，218）
        f49_set(5);
      } else if (mark2 === 3 && (f49() <= 3 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(`「呜……随、随你通电……${sc()}忍着就是了……」`);
        await era.printAndWait(
          `${target_name}把牙关咬得死紧，指尖把床单攥出了一道道褶子……`,
        );
        // CFLAG:218  = 4（变量语义：CFLAG 族，218）
        f49_set(4);
      } else if (mark2 === 2 && (f49() <= 2 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(`「呜……有、有东西在里面……动……」`);
        await era.printAndWait(
          `${target_name}的腰自己缩了一下，被按住以后又乖乖松开了……`,
        );
        // CFLAG:218  = 3（变量语义：CFLAG 族，218）
        f49_set(3);
      } else if (f49() <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「呜……拿、拿出去……！」`);
        await era.printAndWait(
          `${target_name}夹着腿想把它挤出来，被人按住了腰动弹不得……`,
        );
        // CFLAG:218  = 2（变量语义：CFLAG 族，218）
        f49_set(2);
      }
      return 0;
    }
    // —— 刚拔出（`tequip:49` 已清）——
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (f49() <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……拔出来做什么……${sc()}还没……${heart(1)}」`);
      await era.printAndWait(
        `${target_name}的腰还悬着，里头空了以后，反而更难耐似的扭了一下……`,
      );
      // CFLAG:218  = 6（变量语义：CFLAG 族，218）
      f49_set(6);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f49() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人……已经结束了吗……${heart(1)}」`);
      await era.printAndWait(`${target_name}慢慢把身子放平，呼吸还没匀过来，手却伸过来找你的衣袖……`);
      // CFLAG:218  = 5（变量语义：CFLAG 族，218）
      f49_set(5);
    } else if (mark2 === 3 && (f49() <= 3 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「……拔、拔了……」`);
      await era.printAndWait(
        `${target_name}缓了一会儿才并上腿，低着头一句话也没多说……`,
      );
      // CFLAG:218  = 4（变量语义：CFLAG 族，218）
      f49_set(4);
    } else if (mark2 === 2 && (f49() <= 2 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「……啊……终于拿出来了……」`);
      await era.printAndWait(
        `${target_name}整个人松下去，腰臀间还一阵阵轻轻抽搐着……`,
      );
      // CFLAG:218  = 3（变量语义：CFLAG 族，218）
      f49_set(3);
    } else if (f49() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「呜……总算……结束了……」`);
      await era.printAndWait(
        `${target_name}侧过身子把脸藏起来，半天都没敢再动……`,
      );
      // CFLAG:218  = 2（变量语义：CFLAG 族，218）
      f49_set(2);
    }
    return 0;
  }
}

/**
 * dog_kojo_2：兽奸 PLAY 的专用口上（`TEQUIP:89` 生效时由 COM 头部检查岔入，
 * 路由见文件头）。13 条 SELECTCOM 分派与主状态机同编号，但走的是兽奸场景；
 * CFLAG 计数器与主 COM 共用同一存储（301 爱抚 / 302 舔阴 / 306 胸爱抚 /
 * 307 接吻 / 310 舔肛 / 322 背后位 / 328 背后位肛交 / 331 手淫 / 332 口交_奴 /
 * 335 骑乘位 / 338 肛门侍奉 / 344 眼罩开始 / 444 眼罩终了 / 357 交谈）。
 *
 * 档位语义（CFLAG 的值 = 阶梯序号，逐槽见 `_k2_dog_fill.cjs` 对照表）：
 * 2 求救・挣扎 / 3 认命（或「身体先认」）/ 4 麻木（身体自己反应、她厌恶）/
 * 5 只肯在他面前崩 / 6 接受并沉溺 / 7 反过来迎合（K2 式：**怯生生地主动**）。
 *
 * @param {(n: number) => number} [rand] RAND:N 随机源
 * @returns {Promise<number>} 0
 */
async function dog_kojo_2(rand) {
  const { rand_n, target, sc, kojo } = bind_ctx(rand);

  if (era_flag.selectcom === 0) {
    if (kojo.爱抚 === 0) {
      if ((era.get(`mark:${target}:2`) || 0) >= 2) {
        await era.printAndWait(`「呜……别、别靠这么近……我怕……」`);
      } else {
        await era.printAndWait(`「噫……！好冷……别碰那里……」`);
      }
      // CFLAG:301  = 1（变量语义：CFLAG 族，301）
      kojo.爱抚 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        (kojo.爱抚 <= 6 || game.kojo.口上开关 === 2)
      ) {
        // eslint-disable-next-line no-irregular-whitespace
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呜……狗狗的毛好软……被它这样蹭着，${sc()}居然觉得好舒服……对不起……」`);
        // CFLAG:301  = 7（变量语义：CFLAG 族，301）
        kojo.爱抚 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.爱抚 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「乖、乖孩子……呜，我现在连摸着它的头，都不觉得害怕了……」`);
        // CFLAG:301  = 6（变量语义：CFLAG 族，301）
        kojo.爱抚 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.爱抚 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「它一直在舔我的手……呜，暖暖的，其实也没那么可怕……」`);
        // CFLAG:301  = 5（变量语义：CFLAG 族，301）
        kojo.爱抚 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.爱抚 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜……这样一直摸下去，它就会老实听话吗……」`);
        // CFLAG:301  = 4（变量语义：CFLAG 族，301）
        kojo.爱抚 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 2 &&
        (kojo.爱抚 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……被它这么蹭着，身子怎么热起来了……好奇怪……」`);
        // CFLAG:301  = 3（变量语义：CFLAG 族，301）
        kojo.爱抚 = 3;
      } else if (
        (era.get(`mark:${target}:2`) || 0) <= 1 &&
        (kojo.爱抚 <= 1 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜……不要，离我远一点……我不想碰这种东西……」`);
        // CFLAG:301  = 2（变量语义：CFLAG 族，301）
        kojo.爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 1) {
    if (kojo.舔阴 === 0) {
      if (era.get(`talent:${target}:0`) === 1) {
        await era.printAndWait(`「不、不要舔……那里……连我自己都没碰过……我这种人……不配被魔王大人这样……呜……」`);
      } else {
        await era.printAndWait(`「呜……那里刚刚被野狗弄过……脏、脏的……魔王大人、请别舔那种地方……对不起……」`);
      }
      // CFLAG:302  = 1（变量语义：CFLAG 族，302）
      kojo.舔阴 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        (kojo.舔阴 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「舔、舔吧……我这种人……已经脏掉了……可是魔王大人愿意碰……我、我好高兴……${heart(1)}」`,
        );
        // CFLAG:302  = 6（变量语义：CFLAG 族，302）
        kojo.舔阴 = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.舔阴 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啊……魔王大人的舌头……好舒服……明、明明很脏的……我却……呜……${heart(1)}」`);
        // CFLAG:302  = 5（变量语义：CFLAG 族，302）
        kojo.舔阴 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.舔阴 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜……被这样舔……我、我会以为自己是被疼着的……对不起……我这种人居然……」`);
        // CFLAG:302  = 4（变量语义：CFLAG 族，302）
        kojo.舔阴 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.舔阴 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${chara_callname(target)}的腰自己往那张嘴上贴了过去，她一边小声道歉，一边恨着自己这副身子。`,
        );
        // CFLAG:302  = 3（变量语义：CFLAG 族，302）
        kojo.舔阴 = 3;
      } else if (kojo.舔阴 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不要……！魔王大人、求你别舔……呜……救救我……对不起……对不起……」`);
        // CFLAG:302  = 2（变量语义：CFLAG 族，302）
        kojo.舔阴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 5) {
    if (kojo.胸爱抚 === 0) {
      if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「啊……嗯……魔王大人的手……我、我这种人……被这样碰也可以吗……呜……」`);
      } else {
        await era.printAndWait(`「别、别摸……！那种地方……我这种人……呜……！」`);
      }
      // CFLAG:TARGET:306  = 1（变量语义：CFLAG 族，TARGET:306）
      kojo.胸爱抚 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        (kojo.胸爱抚 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「摸、摸吧……这里被野狗咬过……魔王大人还愿意摸……我、我好高兴……${heart(1)}」`);
        // CFLAG:306  = 6（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.胸爱抚 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啊……请、请再揉重一点……我、我又要变得奇怪了……呜……${heart(1)}」`);
        // CFLAG:306  = 5（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.胸爱抚 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜……魔王大人的手好温柔……我、我会忍不住哭出来的……对不起……」`);
        // CFLAG:306  = 4（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 4;
      } else if (
        (era.get(`abl:${target}:1`) || 0) >= 3 &&
        (kojo.胸爱抚 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${chara_callname(target)}的胸口自己立了起来，她红透了脸，小声说了句「对不起」。`,
        );
        // CFLAG:306  = 3（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 3;
      } else if (kojo.胸爱抚 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「不要……！别、别碰那里……呜……魔王大人、救救我……对不起……」`);
        // CFLAG:306  = 2（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 6) {
    if (kojo.接吻 === 0 && game.train.初吻与自我口上) {
      if (era.get(`talent:${target}:136`) === 1) {
        await era.printAndWait(`「唔……！这、这是我该交给魔王大人的……我这种人……可以吗……呜……」`);
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「嗯……啾……哈啊……我的初吻……明明早该被野狗叼走了……魔王大人还要吗……${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「唔……我的初吻……本来是想留给魔王大人的……现在、现在这样……呜……${heart(1)}」`);
      } else {
        await era.printAndWait(`「唔……！放、放开……为什么……为什么偏偏要把我的第一次……呜……！」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      kojo.接吻 = 1;
      return 0;
    } else if (kojo.接吻 === 0) {
      if (era.get(`talent:${target}:136`) === 1) {
        await era.printAndWait(`「唔……啾……魔、魔王大人的味道……我记住了……下次……下次也可以吗……呜……${heart(1)}」`);
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「嗯……啊……被魔王大人亲的时候……什么都想不起来了……再、再来……${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「嗯……哈啊……对不起……我、我还想再尝一次魔王大人的味道……可以吗……」`);
      } else {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「唔……咕……快、快把嘴拿开……我刚刚才被野狗……呜……！」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      kojo.接吻 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        (kojo.接吻 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……啾……不、不用魔王大人凑过来……我、我自己会过去的……呜……${heart(1)}」`);
        // CFLAG:307  = 6（变量语义：CFLAG 族，307）
        kojo.接吻 = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.接吻 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「嗯……啾……哈啊……还想要……想被亲到脑子里什么都不剩……${heart(1)}」`);
        // CFLAG:307  = 5（变量语义：CFLAG 族，307）
        kojo.接吻 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.接吻 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啊……嗯……被魔王大人亲着的时候……我、我就什么都不怕了……呜……${heart(1)}」`);
        // CFLAG:307  = 4（变量语义：CFLAG 族，307）
        kojo.接吻 = 4;
      } else if (
        (era.get(`abl:${target}:10`) || 0) >= 2 &&
        (kojo.接吻 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${chara_callname(target)}没有躲，只是把眼睛闭得紧紧的，嘴里还在反复念着对不起。`,
        );
        // CFLAG:307  = 3（变量语义：CFLAG 族，307）
        kojo.接吻 = 3;
      } else if (kojo.接吻 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……！别、别用那张嘴碰我……我刚刚才被野狗……唔唔！」`);
        // CFLAG:307  = 2（变量语义：CFLAG 族，307）
        kojo.接吻 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 9) {
    if (kojo.舔肛 === 0) {
      if (era.get(`talent:${target}:136`) === 1) {
        await era.printAndWait(`「哈……那、那里也要吗……好吧……我这种人……反正哪里都已经是魔王大人的了……呜……」`);
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「不、不用舔那里……！那里刚刚被野狗……呜……脏的……请别看……」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「唔……那里……魔王大人真的要……？我、我会羞得死掉的……呜……」`);
      } else {
        await era.printAndWait(`「住手……！那种地方……连野狗都没碰过……呜……！」`);
      }
      // CFLAG:TARGET:310  = 1（变量语义：CFLAG 族，TARGET:310）
      kojo.舔肛 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        (kojo.舔肛 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「舔、舔吧……魔王大人想舔就舔……我这种人……已经在野狗身下弄脏了……呜……${heart(1)}」`);
        // CFLAG:310  = 6（变量语义：CFLAG 族，310）
        kojo.舔肛 = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.舔肛 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啊啊……好、好舒服……那里也可以……魔王大人舔的地方……我全都喜欢……${heart(1)}」`);
        // CFLAG:310  = 5（变量语义：CFLAG 族，310）
        kojo.舔肛 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.舔肛 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜……好羞……可是魔王大人的舌头……我、我没想过要躲开……对不起……${heart(1)}」`);
        // CFLAG:310  = 4（变量语义：CFLAG 族，310）
        kojo.舔肛 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.舔肛 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${chara_callname(target)}的后面自己缩了一下，她把脸埋进手臂里，只挤出了一句「我这种人……」。`,
        );
        // CFLAG:310  = 3（变量语义：CFLAG 族，310）
        kojo.舔肛 = 3;
      } else if (kojo.舔肛 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不要……！那种地方……我、我是勇者……不该被这样……呜……救救我……对不起……」`);
        // CFLAG:310  = 2（变量语义：CFLAG 族，310）
        kojo.舔肛 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 21) {
    if (kojo.背后位 === 0) {
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(`「第、第一次……就用这种姿势……好吧……反正我早就是魔王大人的狗了……呜……」`);
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「啊……我的第一次……居然是这副样子……呜……魔王大人、请、请轻一点……${heart(1)}」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「唔……把第一次交给魔王大人……可、可不可以温柔一点……呜……${heart(1)}」`);
        } else {
          await era.printAndWait(`「不要……！别从后面……！我、我的第一次……不行……救救我……呜……！」`);
        }
      } else {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「从、从后面来吧……魔王大人抓着我腰就好……我自己会往后迎……呜……${heart(1)}」`);
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「啊……这个姿势……被野狗弄过的地方……还记得魔王大人的形状……${heart(1)}」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「唔……请抓着我的腰……别让我倒下去……我、我想看着魔王大人的手……」`);
        } else {
          await era.printAndWait(`「别、别从后面……我看不见魔王大人……这样太、太可怕了……呜……！」`);
        }
      }
      // CFLAG:322  = 1（变量语义：CFLAG 族，322）
      kojo.背后位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        (kojo.背后位 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `${chara_callname(target)}红着脸把想要的角度小声说了出来，说完自己先缩了一下肩。`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「请、请顶深一点……我这种人受得住的……在野狗下面……已经习惯了……呜……${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`「我……比野狗好用吧……？啊……我、我说了这种话……对不起……呜……${heart(1)}」`);
        }
        // CFLAG:322  = 7（变量语义：CFLAG 族，322）
        kojo.背后位 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.背后位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「啊……好深……进到最里面了……魔王大人的东西……${heart(1)}」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「再来……再用力一点……我、我已经不想忍了……呜……${heart(1)}」`);
        } else {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「哈啊……比野狗舒服太多了……我、我要把这件事记住……${heart(1)}」`);
        }
        // CFLAG:322  = 6（变量语义：CFLAG 族，322）
        kojo.背后位 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.背后位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「呜……魔王大人……抱着我……哪怕从后面，也请让我拉着你的手……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「啊……魔王大人的东西在我里面……这样就好……这样就好……呜……${heart(1)}」`);
        } else {
          await era.printAndWait(`「唔……请别停下来……魔王大人一停下来，我才会难受……对不起……」`);
        }
        // CFLAG:322  = 5（变量语义：CFLAG 族，322）
        kojo.背后位 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (era.get(`abl:${target}:2`) || 0) >= 3 &&
        (kojo.背后位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${chara_callname(target)}的里面自己咬紧了，她咬住自己的手背，眼泪掉在床单上。`,
        );
        // CFLAG:322  = 4（变量语义：CFLAG 族，322）
        kojo.背后位 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.背后位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……请、请进来吧……我忍着就好……我这种人……痛一点也无所谓的……」`);
        // CFLAG:322  = 3（变量语义：CFLAG 族，322）
        kojo.背后位 = 3;
      } else if (kojo.背后位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不要……！好痛……！出、出去……把它弄出去……魔王大人……救救我……呜啊啊……！」`);

        // CFLAG:322  = 2（变量语义：CFLAG 族，322）
        kojo.背后位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 27) {
    if (kojo.背后位肛交 === 0) {
      if (era.get(`talent:${target}:136`) === 1) {
        await era.printAndWait(`「后面也……好吧……反正我整个人都是魔王大人的……请、请来吧……呜……」`);
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「啊……那里……那里也要吗……呜……我、我会放松的……」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「唔……后面……魔王大人、请轻一点……我会努力的……呜……」`);
      } else {
        await era.printAndWait(`「不行……！那里不行……！别、别进去……呜啊啊……救救我……！」`);
      }
      // CFLAG:TARGET:328  = 1（变量语义：CFLAG 族，TARGET:328）
      kojo.背后位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.背后位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「来吧……后面早就给魔王大人让开了……你直接进来就好……呜……${heart(1)}」`);
        } else {
          await era.printAndWait(`「啊……里面自己动起来了……是、是我夹的……我这种人……对不起……${heart(1)}」`);
        }
        // CFLAG:328  = 7（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.背后位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「啊啊……后面也这么舒服……我的身体真的坏掉了……呜……${heart(1)}」`);
        } else {
          await era.printAndWait(`「再、再深一点……那里……我还想要……${heart(1)}」`);
        }
        // CFLAG:328  = 6（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.背后位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「呜……好胀……可是我一点也不想躲……魔王大人、请慢慢来……」`);
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……后面也在认魔王大人了……我这种人……唉……${heart(1)}」`);
        }
        // CFLAG:328  = 5（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.背后位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……啊……虽然难受……但我忍得住……为了魔王大人……我忍得住……」`);
        // CFLAG:328  = 4（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 4;
      } else if (
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.背后位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${chara_callname(target)}的后面自己绞紧了，指甲抠进地里，却始终没有喊停。`,
        );
        // CFLAG:328  = 3（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 3;
      } else if (kojo.背后位肛交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「别、别弄那里……！那地方……连野狗都不会碰……呜啊啊……救救我……！」`);
        // CFLAG:328  = 2（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 30) {
    if (kojo.手淫 === 0) {
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「呼……要、要我用这只手吗……好啊……我来……只是、只是有点怕做不好……」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「我、我来做……虽然不太会……唔……魔王大人、请别笑我……」`);
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(`「唔……好的……总比、总比一直听着野狗叫要好……我来吧……」`);
      } else {
        await era.printAndWait(`「为什么……！为什么要我做这种事……！请、请用你自己的手……呜……！」`);
      }
      // CFLAG:TARGET:331  = 1（变量语义：CFLAG 族，TARGET:331）
      kojo.手淫 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.手淫 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「魔、魔王大人什么都不用做……我来就好……我的手……比${dog_ref(target)}的舌头强多了吧……呜……${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`「我、我会让魔王大人舒服的……我这种人居然说出这种话……对不起……${heart(1)}」`);
        }
        // CFLAG:331  = 7（变量语义：CFLAG 族，331）
        kojo.手淫 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.手淫 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「啊啊……我的手停不下来了……魔王大人也舒服吗……${heart(1)}」`);
        } else {
          await era.printAndWait(`「魔、魔王大人又涨起来了……好贪心……可是我好高兴……${heart(1)}」`);
        }
        // CFLAG:331  = 6（变量语义：CFLAG 族，331）
        kojo.手淫 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.手淫 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「唔……我来做就好……请别动……让我好好侍奉魔王大人……${heart(1)}」`);
        } else {
          await era.printAndWait(`「我可以摸很久……只要魔王大人不嫌我笨……呜……${heart(1)}」`);
        }
        // CFLAG:331  = 5（变量语义：CFLAG 族，331）
        kojo.手淫 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.手淫 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「我、我会认真的……请再忍耐一下……呜……」`);
        // CFLAG:331  = 4（变量语义：CFLAG 族，331）
        kojo.手淫 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.手淫 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${chara_callname(target)}的手一直在抖，却没有停下来，嘴里还念着「对不起」。`,
        );
        // CFLAG:331  = 3（变量语义：CFLAG 族，331）
        kojo.手淫 = 3;
      } else if (kojo.手淫 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「不要……！为什么连这种事……我、我的手不是用来做这个的……呜……！」`);
        // CFLAG:331  = 2（变量语义：CFLAG 族，331）
        kojo.手淫 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 31) {
    if (kojo.口交_奴 === 0) {
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「唔……好大……用嘴的话……唔嗯……我、我会努力的……${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「我、我用嘴……可以吗……唔……请看着我……呜……」`);
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(`「唔……知道了……我、我尽量不咬到你……」`);
      } else {
        await era.printAndWait(`「唔……！不要……！这种东西……我不做……呜……！」`);
      }
      // CFLAG:TARGET:332  = 1（变量语义：CFLAG 族，TARGET:332）
      kojo.口交_奴 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.口交_奴 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔嗯……不、不用按我的头……我自己会吞到最深……因为我是魔王大人的狗……呜……${heart(1)}」`,
        );
        // CFLAG:332  = 7（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.口交_奴 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……咕……射在里面也可以……我、我全部都会喝掉的……${heart(1)}」`);
        // CFLAG:332  = 6（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.口交_奴 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「唔嗯……好烫……啊啊……我、我还想要……${heart(1)}」`);
        // CFLAG:332  = 5（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.口交_奴 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.print(`「唔……只要含着魔王大人的东西……`);
        await era.printAndWait(`我脑子里那些害怕的事……就全都化掉了……呜……${heart(1)}」`);
        // CFLAG:332  = 4（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.口交_奴 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.print(`「唔……咕……`);
        await era.printAndWait(`我、我尽量不磕到魔王大人……再深一点……可以吗……呜……」`);
        // CFLAG:332  = 3（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 3;
      } else if (kojo.口交_奴 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……！唔唔……不要……那种东西……别、别按我的头……呜……！」`);
        // CFLAG:332  = 2（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 34) {
    if (kojo.骑乘位 === 0) {
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(`「第、第一次就让我在上面……好吧……反正这副身子早就是魔王大人的了……呜……」`);
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「啊……我自己来……第一次……是我自己坐下去……呜……${heart(1)}」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「我、我第一次……在上面……魔王大人、请别看我现在的脸……呜……」`);
        } else {
          await era.printAndWait(`「不、不行……让我自己动什么的……我做不到……呜……！」`);
        }
      } else {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(`「魔王大人坐着就好……我、我自己会动……虽然很羞……可是请看着……呜……${heart(1)}」`);
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「啊……这个姿势……我、我喜欢……我自己来……${heart(1)}」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「让我来……我想看着魔王大人的脸……这样动……可以吗……」`);
        } else {
          await era.printAndWait(`「为什么……！为什么要我自己……这种事……我做不到……呜……！」`);
        }
      }
      // CFLAG:TARGET:335  = 1（变量语义：CFLAG 族，TARGET:335）
      kojo.骑乘位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        (kojo.骑乘位 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「今、今天换我来侍奉魔王大人……躺着别动就好……这样说……会不会太不要脸了……呜……${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「你看……我自己会动……比野狗弄得好吧……啊……我、我又说了这种话……对不起……${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`「我腰动得……怎么样……请、请说给我听好不好……呜……${heart(1)}」`);
        }
        // CFLAG:335  = 7（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.骑乘位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.printAndWait(`「啊……好深……这个姿势进得最深……${heart(1)}」`);
        } else if (rand_n(3) === 0) {
          await era.printAndWait(`「我、我自己动……停不下来了……呜……${heart(1)}」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「哈啊……魔王大人……请看着我……看着这样的我……${heart(1)}」`);
        } else {
          await era.printAndWait(`「唔……腰好酸……可是、可是我还想要……${heart(1)}」`);
        }
        // CFLAG:335  = 6（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.骑乘位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.print(`「啊……我动给魔王大人看……这、这样可以吗……」`);
        } else if (rand_n(3) === 0) {
          await era.printAndWait(`「请别把眼睛移开……就看着这样的我……呜……${heart(1)}」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「唔……好奇怪的感觉……可是、可是我不想停……${heart(1)}」`);
        } else {
          await era.printAndWait(`「抱着我的腰……我怕我会摔下去……呜……」`);
        }
        // CFLAG:335  = 5（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (era.get(`abl:${target}:2`) || 0) >= 3 &&
        (kojo.骑乘位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.printAndWait(`「唔……啊……里面自己收紧了……我、我明明不想承认的……」`);
        } else if (rand_n(3) === 0) {
          await era.printAndWait(`「啊……这个角度……不行、那里……啊啊……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `${chara_callname(target)}的腰自己动了起来，她按都按不住，只能一边道歉一边继续。`,
          );
        } else {
          await era.printAndWait(`「唔……请别看我……这、这不是我想要的样子……呜……」`);
        }
        // CFLAG:335  = 4（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.骑乘位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.print(`「唔……进来了……`);
        await era.printAndWait(`我、我扶着魔王大人的胸口……自己慢慢坐下来……呜……」`);
        // CFLAG:335  = 3（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 3;
      } else if (kojo.骑乘位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不要……！别让我自己动……！我不做……我绝对不做……呜啊啊……！」`);
        // CFLAG:335  = 2（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 37) {
    if (kojo.肛门侍奉 === 0) {
      if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……用嘴……也行……我、我知道该怎么做……」`);
      } else {
        await era.printAndWait(`「不要……！那种地方……为什么连这种事都要我做……呜……！」`);
      }
      // CFLAG:TARGET:338  = 1（变量语义：CFLAG 族，TARGET:338）
      kojo.肛门侍奉 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.肛门侍奉 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「魔、魔王大人不用动……我来就好……我的舌头，会让你舒服的……呜……${heart(1)}」`);
        // CFLAG:338  = 6（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.肛门侍奉 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……嗯……那里也可以……我、我全部都要……${heart(1)}」`);
        // CFLAG:338  = 5（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.肛门侍奉 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.print(`「唔……我、我这就来……魔王大人什么都不要想……请交给我……呜……${heart(1)}」`);
        // CFLAG:338  = 4（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.肛门侍奉 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${chara_callname(target)}凑了过去，动作生涩却没有躲，只是一直小声说着对不起。`,
        );
        // CFLAG:338  = 3（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 3;
      } else if (kojo.肛门侍奉 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……！我不要……！那种地方……请别拉我的头发……呜……！」`);
        // CFLAG:338  = 2（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 43 && era.get(`tequip:${target}:43`)) {
    if (kojo.眼罩 === 0) {
      if (era.get(`talent:${target}:136`) === 1) {
        await era.printAndWait(`「眼罩……好啊……看不见的话、就不用看见野狗了……请、请随便弄……呜……」`);
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「哈啊……看不见的话我会更敏感……魔王大人、请别欺负我……」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「唔……戴上这个，我就只能靠魔王大人的声音了……你、你一定要在啊……」`);
      } else {
        await era.printAndWait(`「不要……！看不见的话……我会被野狗的声音逼疯的……呜……！」`);
      }
      // CFLAG:TARGET:344  = 1（变量语义：CFLAG 族，TARGET:344）
      kojo.眼罩 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        (kojo.眼罩 <= 9 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「看不见也没关系……反正我这种人……身上哪里都已经是魔王大人的了……呜……${heart(1)}」`);
        // CFLAG:TARGET:344  = 10（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 10;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 5 &&
        (kojo.眼罩 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……眼前全黑……好舒服……请、请再让我什么都看不见一点……${heart(1)}」`);
        // CFLAG:TARGET:344  = 9（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.眼罩 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哈啊……看不见……魔王大人在哪里……请、请再叫我一声……${heart(1)}」`);
        // CFLAG:TARGET:344  = 8（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.眼罩 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……什么都看不见……野狗又来了……魔王大人、你、你还在吧……」`);
        // CFLAG:TARGET:344  = 7（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 7;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 5 &&
        (kojo.眼罩 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「蒙上吧……只要魔王大人牵着我……我什么都不怕……${heart(1)}」`);
        // CFLAG:TARGET:344  = 6（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.眼罩 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜……好黑……请拉着我的手……别松开……」`);
        // CFLAG:TARGET:344  = 5（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.眼罩 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……我听魔王大人的……你说戴就戴……」`);
        // CFLAG:TARGET:344  = 4（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 4;
      } else if (
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.眼罩 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${chara_callname(target)}被蒙上眼之后，呼吸一下就乱了，却还是小声说了句「没关系」。`,
        );
        // CFLAG:TARGET:344  = 3（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 3;
      } else if (kojo.眼罩 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「不要……！把那东西拿开……！我看不见会疯的……呜……！」`);
        // CFLAG:TARGET:344  = 2（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 43 &&
    ((era.get(`tequip:${target}:43`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:136`) === 1 &&
      (kojo.肛门侍奉 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「哈啊……终于能看见魔王大人了……刚才、刚才我一直在想你的脸……呜……${heart(1)}」`);
      // CFLAG:444  = 4（变量语义：CFLAG 族，444）
      kojo.兽奸眼罩 = 4;
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.肛门侍奉 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「唔……摘下来了……有点可惜……刚才那样……我、我居然觉得很舒服……${heart(1)}」`);
      // CFLAG:444  = 3（变量语义：CFLAG 族，444）
      kojo.兽奸眼罩 = 3;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.肛门侍奉 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「啊……魔王大人还在……太好了……我一直、一直在等你把它摘下来……呜……」`);
      // CFLAG:444  = 2（变量语义：CFLAG 族，444）
      kojo.兽奸眼罩 = 2;
    } else if (kojo.兽奸眼罩 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「唔……终于拿开了……我、我刚才一直在忍着不叫出来……呜……」`);
      // CFLAG:444  = 1（变量语义：CFLAG 族，444）
      kojo.兽奸眼罩 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 56) {
    if (kojo.交谈 === 0) {
      if (era.get(`tequip:${target}:53`)) {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(`「我、我是魔王大人的牝犬……名字……名字随你怎么叫……就这样……呜……」`);
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「我是……被自己的身体教会了快乐的女人……现在、现在只想被魔王大人抱着……${heart(1)}」`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「我以前是勇者……现在、现在把一切都交给魔王大人了……我叫什么，你说了算……」`);
        } else {
          await era.printAndWait(`「我是勇者……本来该、该取你性命的……如今被关在这里，连野狗都能进我的身子……呜……」`);
        }
      }
      // CFLAG:357  = 1（变量语义：CFLAG 族，357）
      kojo.交谈 = 1;
      return 0;
    } else {
      if (era.get(`tequip:${target}:53`)) {
        if (
          era.get(`talent:${target}:136`) === 1 &&
          (kojo.交谈 <= 4 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(`「第、第二次自我介绍了……我还是那句话……我是魔王大人的牝犬……呜……${heart(1)}」`);
          // CFLAG:357  = 5（变量语义：CFLAG 族，357）
          kojo.交谈 = 5;
        } else if (
          era.get(`talent:${target}:76`) === 1 &&
          (kojo.交谈 <= 3 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(`「唔……还要再说一遍吗……好吧……我是魔王大人的东西……这样说……好羞……${heart(1)}」`);
          // CFLAG:357  = 4（变量语义：CFLAG 族，357）
          kojo.交谈 = 4;
        } else if (
          era.get(`talent:${target}:85`) === 1 &&
          (kojo.交谈 <= 2 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(`「我的名字……已经不重要了……魔王大人叫我什么……我就是什么……」`);
          // CFLAG:357  = 3（变量语义：CFLAG 族，357）
          kojo.交谈 = 3;
        } else if (kojo.交谈 <= 1 || game.kojo.口上开关 === 2) {
          await era.printAndWait(`「还要我说……？我、我什么都没变……我还是不会认输的……呜……」`);
          // CFLAG:357  = 2（变量语义：CFLAG 族，357）
          kojo.交谈 = 2;
        }
      }
      return 0;
    }
  }

  return 0;
}

// kojo_message_palamcng_2
async function kojo_message_palamcng_2(rand) {
  const { rand_n, target, target_name, player_name, sc, kojo } = bind_ctx(rand);
  let P = 0;
  let A = 0;

  if (era_flag.assi > 0 && era_flag.assiplay) {
    return 0;
  }

  if (era.get(`tequip:${target}:45`)) {
    return 0;
  }

  if (game.train.失神) {
    return 0;
  }

  if (era.get(`talent:${target}:9`) === 1) {
    return 0;
  }

  if (era.get(`tequip:${target}:89`)) {
    return 0;
  }

  if (era.get(`tequip:${target}:90`)) {
    return 0;
  }

  if (era.get(`tequip:${target}:55`)) {
    return 0;
  }

  P = (era.get(`palam:${target}:3`) || 0) + (era.get(`delta:${target}:3`) || 0);
  if (P > PALAMLV[2] && kojo.首次润滑Lv2 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      if (era_flag.selectcom === 50) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「呜啊……浑身都变得黏糊糊的……可是只要是魔王大人涂的，我就不怕……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呜……滑滑的擦不掉……连站都快站不稳了……」`);
        } else {
          await era.printAndWait(`「刚涂上去凉凉的……可是被魔王大人的手一碰，下面又烫起来了……」`);
        }
        await era.printAndWait(`——润滑度初次超过LV2了。`);
      } else {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「呜……下面滑溜溜的……一动就发出好羞的声音……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「明明没涂药水……为什么自己湿成这样了……对不起，好丢脸……」`);
        } else {
          await era.printAndWait(`「啊……魔王大人一碰，水就自己流下来了……停、停不住……」`);
        }
        await era.printAndWait(`——润滑度初次超过LV2了。`);
      }
    } else {
      if (era_flag.selectcom === 50) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「呀……！冷冰冰的，黏在身上好难受……别、别再涂了……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「不要……这种黏糊糊的东西……抹在身上擦都擦不掉……呜……」`);
        } else {
          await era.printAndWait(`「呜……又凉又黏……对不起，能不能、能不能帮我擦掉……」`);
        }
        await era.printAndWait(`——润滑度初次超过LV2了。`);
      } else {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「呜、呜啊……为什么下面会自己湿掉……我明明很害怕的……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「不、不是的……我才没有想要……别看那里，求你别看……」`);
        } else {
          await era.printAndWait(`「好奇怪……我明明一直在发抖，下面怎么自己湿了……不要……」`);
        }
        await era.printAndWait(`——润滑度初次超过LV2了。`);
      }
    }
    // CFLAG:TARGET:221  = 1（变量语义：CFLAG 族，TARGET:221）
    kojo.首次润滑Lv2 = 1;
  }

  P = (era.get(`palam:${target}:5`) || 0) + (era.get(`delta:${target}:5`) || 0);
  if (P > PALAMLV[2] && kojo.首次欲情Lv2 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      if (era_flag.selectcom === 51) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呜、呜啊……药效上来了……身子烧得厉害，魔王大人抱抱我……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「哈啊……小腹里面好烫……烫得我手脚都在抖……」`);
        } else {
          await era.printAndWait(`「魔王大人……请按着我……身子自己往你怀里蹭，我管不住了……」`);
        }
        await era.printAndWait(`——欲情初次超过LV2了。`);
      } else {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「魔王大人……拜托，快抱紧我……我快忍不住了……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「呜……已经忍不下去了……魔王大人，别丢下我不管，快碰碰我……」`);
        } else {
          await era.printAndWait(`「呜……好想要……想要魔王大人的那个……呀，这种话我说不出口……」`);
        }
        await era.printAndWait(`——欲情初次超过LV2了。`);
      }
    } else {
      if (era_flag.selectcom === 51) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「不、不要……身子和下面全在发烫……你到底给我用了什么……呜……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「你、你给我喝了什么奇怪的药……浑身发软，完全不听使唤了……」`);
        } else {
          await era.printAndWait(`「好、好可怕……明明很讨厌，心口却跳得停不下来……不要过来……」`);
        }
        await era.printAndWait(`——欲情初次超过LV2了。`);
      } else {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「呜……身子怎么越来越烫……头晕乎乎的……好奇怪……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「不、不是你想的那样……我只是太害怕了才会喘气……真的……」`);
        } else {
          await era.printAndWait(`「别、别盯着我看……我只是屋里有点闷……才没有发情……」`);
        }
        await era.printAndWait(`——欲情初次超过LV2了。`);
      }
    }
    // CFLAG:222  = 1（变量语义：CFLAG 族，222）
    kojo.首次欲情Lv2 = 1;
  }

  P = (era.get(`palam:${target}:8`) || 0) + (era.get(`delta:${target}:8`) || 0);
  if (P > PALAMLV[2] && kojo.首次耻情Lv2 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呜……脸烫得像要烧起来了……魔王大人，这样太害羞了……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「呜……这么丢人的样子被魔王大人看光了……求你、求你快忘掉吧……」`);
      } else {
        await era.printAndWait(`「明明不想让你看见我这副样子……可你一盯着我，我连躲都不敢躲……」`);
      }
      await era.printAndWait(`——耻情初次超过LV2了。`);
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「不要……把眼睛移开……这样真的太丢脸了……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「别、别看这边……求你了，让我把衣服拉起来……」`);
      } else {
        await era.printAndWait(`「呜……为什么要逼我摆出这种姿势……好难为情……」`);
      }
      await era.printAndWait(`——耻情初次超过LV2了。`);
    }
    // CFLAG:223  = 1（变量语义：CFLAG 族，223）
    kojo.首次耻情Lv2 = 1;
  }

  P =
    (era.get(`palam:${target}:10`) || 0) + (era.get(`delta:${target}:10`) || 0);
  if (P > PALAMLV[2] && kojo.首次恐怖Lv2 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「呀……！好可怕……魔王大人，别生气，我发抖停不下来了……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「呜……对不起，请、请别再吓我了……我会乖乖听话的……」`);
      } else {
        await era.printAndWait(`「好可怕……可是魔王大人，就算我怕得直哭，也别丢下我一个人……」`);
      }
      await era.printAndWait(`——恐怖初次超过LV2了。`);
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「好可怕……求求你，放过我吧……我什么都不敢做了……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「不要……我、我真的受不了了……对不起，放过我吧……」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呀……又要来了……别过来，谁来救救我……」`);
      }
      await era.printAndWait(`——恐怖初次超过LV2了。`);
    }
    // CFLAG:224  = 1（变量语义：CFLAG 族，224）
    kojo.首次恐怖Lv2 = 1;
  }

  if ((era.get(`nowex:${target}:0`) || 0) > 0 && kojo.首次C绝顶 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「咦呀……！那里麻得受不了……眼前全白了……魔王大人，抓紧我……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「啊、啊啊……脑袋嗡的一下全白了……什么都看不清了……」`);
      } else {
        await era.printAndWait(`「呜……这是什么感觉……浑身像过电一样绷紧了……好可怕又好舒服……」`);
      }
      await era.printAndWait(
        `${target_name}浑身绷紧又软下去，生平头一回被阴蒂传来的快感推上了顶峰。`,
      );
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `「咦呀……！不要、停不下来了！腰自己弓起来了……呜啊啊！」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「不、不要……那里要裂开了……要去了、真的要去了……呜啊！」`);
      } else {
        await era.printAndWait(`「呀啊……！快松手……我发抖停不下来了……唔嗯！」`);
      }
      await era.printAndWait(
        `${target_name}带着哭腔剧烈抽搐，生平头一回在阴蒂的刺激下攀上了高潮。`,
      );
    }
    // CFLAG:225  = 1（变量语义：CFLAG 族，225）
    kojo.首次C绝顶 = 1;
  }

  if ((era.get(`nowex:${target}:1`) || 0) > 0 && kojo.首次V绝顶 === 0) {
    if (era.get(`talent:${target}:76`) === 1) {
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `「哈啊……！里面被顶得发麻……小穴、小穴真的要去了……呜……${heart(1)}」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `「呀啊……！最深的地方被撞开了……对不起，我忍不住要去了……${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「不、不行……再这样顶下去，我真的会坏掉的……呜……${heart(1)}」`);
      }
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `「别停……求你再用力撞进来……把我弄坏也没关系，我已经上瘾了……${heart(1)}」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「还要更多……再深一点……把胆小的我彻底弄坏吧……${heart(1)}」`);
      } else {
        await era.printAndWait(`「还要……！别拔出去……再多顶我几下……呜……${heart(1)}」`);
      }
      if (rand_n(3) === 0) {
        await era.printAndWait(`「啊哈……唔啊啊……里面全在痉挛……不行了……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「啊……呜啊……腰自己一直在抖……彻底坏掉了……${heart(1)}」`);
      } else {
        await era.printAndWait(`「唔嗯……！脑子里什么都不剩了……只剩下被填满的感觉……」`);
      }
      await era.printAndWait(
        `头一回尝到深处高潮的滋味，${target_name}眼角挂着泪珠，脸却红扑扑地放松下来。`,
      );
    } else if (era.get(`talent:${target}:85`) === 1) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「唔啊……！里面突然热得受不了……魔王大人，这是什么……${heart(3)}」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「咦……！最里面被顶开了……浑身发软，好舒服……${heart(1)}」`);
      } else {
        await era.printAndWait(`「啊……好深……有什么热乎乎的东西要从里面涌出来了……」`);
      }
      if (rand_n(3) === 0) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「呜……太厉害了……知道这种感觉以后，我就再也离不开魔王大人了……${heart(1)}」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「这么舒服的事……一旦记住了，就再也回不去了……呜……${heart(1)}」`);
      } else {
        await era.printAndWait(`「呜……身子已经记住了……这辈子都忘不掉了……${heart(1)}」`);
      }
      await era.printAndWait(
        `头一回迎来深处高潮，${target_name}紧紧抓着身下的布单，脸上浮现出带着哭腔的满足神色。`,
      );
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `「唔啊……！不要再往里面搅了！太深了……我要坏掉了……呜啊啊！」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「呜啊……！里面被搅得乱七八糟……快停下，求你了……！」`);
      } else {
        await era.printAndWait(`「不、不行……别顶那个地方……腰没力气了……呜啊……！」`);
      }
      await era.printAndWait(
        `${target_name}头一回在剧烈抽搐中迎来深处高潮，眼泪和口水顺着下巴滴落，甩到了${player_name}冷淡的脸上。`,
      );
    }
    // CFLAG:TARGET:226  = 1（变量语义：CFLAG 族，TARGET:226）
    kojo.首次V绝顶 = 1;
  }

  if ((era.get(`nowex:${target}:2`) || 0) > 0 && kojo.首次A绝顶 === 0) {
    if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(
        `「呼啊……呜嗯……明明是后面的地方，怎么也能这么舒服……好丢脸……${heart(1)}」`,
      );
      await era.printAndWait(
        `「要去了${heart(1)}真的要去了${heart(1)}我居然用后面的小穴高潮了……呜啊……${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}浑身抽搐着，迎来了人生头一回的后庭高潮。`,
      );
    } else if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「呜、呜啊……！屁股里面好麻……我整个人都要变奇怪了！」`);
      await era.printAndWait(`「啊、呜啊……！后面、后面真的不行了……魔王大人抱紧我……${heart(1)}」`);
      await era.printAndWait(
        `${target_name}羞得涨红了脸，浑身发抖地迎来了人生头一回的后庭高潮。`,
      );
    } else {
      await era.printAndWait(`「怎么会这样……！那种脏地方，为什么会这么舒服……不要……！」`);
      await era.printAndWait(`「不、不行……！屁股要去了……快停下来……呜！」`);
      await era.printAndWait(
        `${target_name}又惊又羞地望着${player_name}，在无法抗拒的痉挛里迎来了人生头一回的后庭高潮。`,
      );
    }
    // CFLAG:227  = 1（变量语义：CFLAG 族，227）
    kojo.首次A绝顶 = 1;
  }

  if ((era.get(`nowex:${target}:3`) || 0) > 0 && kojo.首次B绝顶 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「呜啊……胸口……那里麻得像要化掉了……魔王大人，好舒服！」`);
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「呜……连胸口，也变成魔王大人的形状了吗……」`);
      await era.printAndWait(`${target_name}咬着下唇弓起脊背，头一回单凭胸口的刺激就攀上了高潮。`);
    } else {
      await era.printAndWait(`「唔啊……！胸口好麻……怎么会这样，身子变奇怪了……不要揉了！」`);
      await era.printAndWait(`${target_name}缩着肩膀发出短促的呜咽，头一回在胸口的搓揉下迎来了高潮。`);
    }
    // CFLAG:TARGET:228  = 1（变量语义：CFLAG 族，TARGET:228）
    kojo.首次B绝顶 = 1;
  }

  A =
    (era.get(`delta:${target}:11`) || 0) + (era.get(`delta:${target}:12`) || 0);
  if (game.train.处女丧失 === 1 && kojo.处女丧失 === 0) {
    if (game.train.主人导致处女丧失 === 1) {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (A < 500 || game.system.反抗刻印回避 === 1)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「呜啊……终于、终于把魔王大人的东西吃进最里面了……${heart(1)}」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「呜……痛是有点痛……可是终于被魔王大人真正抱住了……${heart(1)}」`);
        } else {
          await era.printAndWait(
            `「啊……好高兴……我这种胆小鬼，终于彻底成了魔王大人的人……${heart(1)}」`,
          );
        }
        await era.printAndWait(
          `「我、我现在已经彻底是你的女人了吧，魔王大人……请别丢下我……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}眼角带泪却主动仰起脸，紧紧抱住了${player_name}。`,
        );
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (A < 500 || game.system.反抗刻印回避 === 1)
      ) {
        await era.printAndWait(`「唔……好痛……可是我不会哭的……」`);
        await era.printAndWait(
          `「终于把第一次交给魔王大人了……${sc()}真的好开心……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}忍着疼往${player_name}怀里钻，手指死死揪着衣角不肯松开。`,
        );
      } else {
        await era.printAndWait(`「不要……好痛……别再往里顶了……呜呜，太痛了……求你拔出去……」`);
        await era.printAndWait(`${target_name}疼得浑身发抖，大颗眼泪顺着苍白的脸颊滚了下来。`);
      }
    } else {
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「呜啊……我的第一次，就这样没了……可是心里却麻酥酥的……${heart(1)}」`);
        await era.printAndWait(`「呜……虽然不是魔王大人亲手弄破的……可是、可是从今往后……」`);
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「呜……今后${sc()}的小穴就不会再痛了……请、请随便用吧……${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「魔王大人……对不起……我明明想把第一次留给你的……」`);
        await era.printAndWait(`${target_name}盯着那片刺眼的血迹，嘴唇发抖，眼泪怎么也止不住。`);
      } else {
        await era.printAndWait(`「呜呜……好痛……怎么能这样对我……好可怕……」`);
        await era.printAndWait(`${target_name}缩成一团，咬着牙流着泪忍受撕裂般的剧痛。`);
      }
    }
    // CFLAG:TARGET:229  = 1（变量语义：CFLAG 族，TARGET:229）
    kojo.处女丧失 = 1;
  }
}

// kojo_message_markcng_2
async function kojo_message_markcng_2(rand) {
  const { target, kojo } = bind_ctx(rand);

  if (era_flag.assi > 0 && era_flag.assiplay) {
    return 0;
  }

  if (era.get(`tequip:${target}:45`)) {
    return 0;
  }

  if (game.train.失神) {
    return 0;
  }

  if (era.get(`tequip:${target}:89`)) {
    return 0;
  }

  if (era.get(`tequip:${target}:90`)) {
    return 0;
  }

  if (era.get(`talent:${target}:9`) === 1) {
    return 0;
  }

  if (era.get(`tequip:${target}:55`)) {
    return 0;
  }

  if (game.system.苦痛刻印变动 === 3 && kojo.苦痛刻印Lv3 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「呀……！好痛……可是为了不惹魔王大人不高兴，我、我忍得住……」`);
    } else {
      await era.printAndWait(`「呜……太痛了……求求你，我真的受不了这种疼……」`);
    }
    // CFLAG:297  = 1（变量语义：CFLAG 族，297）
    kojo.苦痛刻印Lv3 = 1;
  }

  if (game.system.快乐刻印变动 === 3 && kojo.快乐刻印Lv3 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「呜啊……只是被魔王大人摸一下，浑身就软得站不住了……好舒服……」`);
    } else {
      await era.printAndWait(`「唔、唔嗯……停不下来……脑子热得什么都想不了了……呜……」`);
    }
    // CFLAG:298  = 1（变量语义：CFLAG 族，298）
    kojo.快乐刻印Lv3 = 1;
  }

  if (game.system.屈服刻印变动 === 3 && kojo.屈服刻印Lv3 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`（完了……只要魔王大人一开口，我连拒绝的力气都没有了……）`);
    } else {
      await era.printAndWait(`「我、我不敢反抗了……只要魔王大人吩咐，我都会照做的……」`);
    }
    // CFLAG:299  = 1（变量语义：CFLAG 族，299）
    kojo.屈服刻印Lv3 = 1;
  }

  if (game.system.反抗刻印变动 === 3 && kojo.反抗刻印Lv3 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(
        `「好恨……我明明该恨死你的……可我连手都在抖，什么都做不到……呜呜……」`,
      );
    } else {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「呜……我从来没这么恨过一个人……别、别再碰我了……」`);
    }
    // CFLAG:300  = 1（变量语义：CFLAG 族，300）
    kojo.反抗刻印Lv3 = 1;
  }
}

// self_kojo_k2
async function self_kojo_k2(rand) {
  const { target, target_name, assi_name, sc, view, kojo, rand_n } = bind_ctx(rand);
  const Q = peek_aftertrain_q();

  if (game.train.初吻与自我口上 === 1) {
    if (Q === 1) {
      if (rand_n(3) === 0) {
        await era.print(
          `「呜……还想再被${assi_name}大人碰一次……我好没出息……${assi_name}大人……${heart(1)}」`,
        );
      } else {
        await era.print(
          `「那个……${assi_name}大人的手指……好像还留在里面……呜……${heart(1)}」`,
        );
      }
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `${target_name}红着脸，用指尖轻轻沾起方才${assi_name}留下的湿润水渍。`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `${target_name}把脸埋进枕头，小声地又把那个名字念了一遍……`,
        );
      } else {
        await era.printAndWait(`${target_name}蜷着腿，指尖在那里慢慢地画着圈……`);
      }
    } else if (Q === 2) {
      if (rand_n(3) === 0) {
        await era.print(
          `「呜啊……脑子里全是野狗的那个……光靠自己的手指，已经完全不够了……${heart(1)}」`,
        );
      } else if (rand_n(2) === 0) {
        await era.print(`「下面还记得野狗撞进来的样子……手指太细了……不够、真的不够……呜……」`);
      } else {
        await era.print(`「呜……明明是野兽的……为什么记得这么清楚……不够……」`);
      }
      if (rand_n(3) === 0) {
        await era.printAndWait(`${target_name}发着抖把手指越按越深，却怎么也填不满心底的空虚。`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${target_name}的手指停不下来，眼泪先掉了下来……`);
      } else {
        await era.printAndWait(
          `${target_name}把手指抽出来看了看，又慌慌张张地塞回去……`,
        );
      }
    } else {
      if (
        era.get(`talent:${target}:76`) &&
        (kojo.调教后自慰 < 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.printAndWait(
            `「哈啊……前面和后面都还在发烫……明明怕得要死，却根本没被填够……${heart(1)}」`,
          );
        } else if (rand_n(3) === 0) {
          await era.printAndWait(
            `「还热着……里面还热着……呜……明明都已经结束了……${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「不够……都这样了……还是不够……啊哈……」`);
        } else {
          await era.printAndWait(`「小声点……不能出声……可是身体自己……啊……」`);
        }
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「呜啊${heart(1)}……手指停不下来了……要去了、自己弄也要去了……${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「好厉害……呜……脑子要化掉了……啊啊……」`);
        } else {
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「已经……停不下来了……手指……手指啊……啊啊……」`);
        }
        if (rand_n(2) === 0) {
          await era.printAndWait(`${target_name}把脸埋进被子里，只有腰还抬着……`);
        } else {
          await era.printAndWait(`${target_name}小声骂了自己一句，手却没有停……`);
        }
        // CFLAG:261  = 4（变量语义：CFLAG 族，261）
        kojo.调教后自慰 = 4;
      } else if (
        era.get(`talent:${target}:85`) &&
        (kojo.调教后自慰 < 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「魔王大人……求你快点再来抱我……一个人待着好难受……${heart(1)}」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「主人……叫出声会不会被听见……呜……${heart(1)}」`);
        } else {
          await era.printAndWait(`「想被抱着……不是手指……是主人……${heart(1)}」`);
        }
        if (rand_n(2) === 0) {
          await era.printAndWait(`「还想要更多……想被魔王大人紧紧抱着不放开……呜……」`);
        } else {
          await era.printAndWait(`「主人的……主人给的爱……还要……啊啊……」`);
        }
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `${target_name}抱着自己的手臂，像在抱别的什么……`,
          );
        } else {
          await era.printAndWait(`${target_name}把被子拉到脸上，只露出一双眼睛……`);
        }
        // CFLAG:261  = 3（变量语义：CFLAG 族，261）
        kojo.调教后自慰 = 3;
      } else if (
        (era.get(`abl:${target}:31`) || 0) >= 3 &&
        (kojo.调教后自慰 < 2 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「呜……不够、怎么还是不够……明明手指都塞进去了，里面却空得发慌……」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「塞满了……可还是空……为什么……为什么呀……」`);
        } else {
          await era.printAndWait(`「不够……哪里不够也说不清……啊啊……」`);
        }
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `${target_name}把手指按到最深，又停下来听门外的声音……`,
          );
        } else {
          await era.printAndWait(`${target_name}皱着眉头，一个人小声地喘着……`);
        }
        // CFLAG:261  = 2（变量语义：CFLAG 族，261）
        kojo.调教后自慰 = 2;
      } else if (kojo.调教后自慰 < 1 || game.kojo.口上开关 === 2) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「呜……那里还在发烫……我、我好像忍不住了……对不起……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「呜……那里……还差一点点……不敢碰……」`);
        } else {
          await era.printAndWait(`「呀……不行……不能一个人做这种事……可是……」`);
        }
        if (rand_n(2) === 0) {
          await era.printAndWait(`${target_name}把手悬在那里，停了好久才敢放下去……`);
        } else {
          await era.printAndWait(`${target_name}把膝盖并起来，又慢慢松开……`);
        }
        // CFLAG:261  = 1（变量语义：CFLAG 族，261）
        kojo.调教后自慰 = 1;
      }
    }
  }

  if (game.train.初吻与自我口上 === 2) {
    if (
      era.get(`talent:${target}:76`) &&
      (kojo.百合PLAY < 5 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「呜啊……原来女孩子之间贴在一起，也能舒服成这样……好羞人……${heart(1)}」`);
      } else {
        await era.printAndWait(`「女孩子的手……好软……好可怕……啊啊……」`);
      }
      if (rand_n(2) === 0) {
        await era.printAndWait(`「唔……拜托，再多摸摸我……这种话好丢脸，可我停不下来了……${heart(1)}」`);
      } else {
        await era.printAndWait(`「再来……请再来……这样说出来好丢脸……」`);
      }
      await era.printAndWait(`${target_name}把脸转向一旁，腿却自己张开了……`);
      // CFLAG:262  = 5（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 5;
    } else if (
      era.get(`talent:${target}:85`) &&
      (kojo.百合PLAY < 4 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「哈啊……身子越来越烫了……再这样贴着，我真的要忍不住了……」`);
      } else {
        await era.printAndWait(`「好热……身体自己热起来了……呜……」`);
      }
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「我们这样互相抱着取暖……魔王大人知道了，应该不会生气吧……」`,
        );
      } else {
        await era.printAndWait(`「不是一个人……和女孩子一起……主人会高兴吗……」`);
      }
      await era.printAndWait(`${target_name}小声念着主人的名字，手却没有停下……`);
      // CFLAG:262  = 4（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 4;
    } else if (
      (era.get(`abl:${target}:33`) || 0) >= 3 &&
      (kojo.百合PLAY < 3 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「和女孩子这样贴在一起……软软的，一点也不吓人……还能再多抱一会儿吗……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「女孩子和女孩子……这么舒服……为什么不行……」`);
      } else {
        await era.printAndWait(`「还想……还想再和女孩子……呜……」`);
      }
      // CFLAG:262  = 3（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 3;
    } else if (
      (era.get(`abl:${target}:22`) || 0) >= 3 &&
      (kojo.百合PLAY < 2 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「唔……被女孩子这样轻轻碰着，其实……真的好舒服……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「唔……女孩子的味道……好闻……」`);
      } else {
        await era.printAndWait(`「舒服……呜……明明是女孩子……」`);
      }
      // CFLAG:262  = 2（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 2;
    } else if (kojo.百合PLAY < 1 || game.kojo.口上开关 === 2) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「呜……原来女孩子之间也可以这样……好像也没那么可怕……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「呜……女孩子之间……原来也可以……」`);
      } else {
        await era.printAndWait(`「那种事……以前都不知道……呀……」`);
      }
      if (rand_n(2) === 0) {
        await era.printAndWait(`${target_name}抱着自己的肩膀，小声地笑起来……`);
      } else {
        await era.printAndWait(`${target_name}摸着自己的脸，觉得有点烫……`);
      }
      // CFLAG:262  = 1（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 1;
    }
  }

  if (game.train.初吻与自我口上 === 3) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.朝口交 < 4 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `「唔嗯${heart(1)}……咕……对不起，嘴角还沾着昨晚的精液……我舔干净……${heart(1)}」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「唔……嗯咕……还留着……早上的……${heart(1)}」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「嘴里……还有味道……呜……嗯咕……」`);
      }
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `「早、早上好，魔王大人……${heart(1)} 你这里一大早就这么硬，我、我先用嘴帮你弄软好不好……${heart(1)}」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「早上好……魔王大人……那个……又……」`);
      } else {
        await era.printAndWait(`「啊……早上……魔王大人……那个顶着我的脸……」`);
      }
      await era.printAndWait(
        `${target_name}红着脸小口吞下刚射出来的精液，又怯生生地低头重新含了上去。`,
      );
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `「唔嗯……咕……魔王大人的味道又热又浓……我、我全喝下去……${heart(1)}」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「唔嗯……呼呼……好吃……呜……」`);
      } else {
        await era.printAndWait(`「好大……嘴里……塞满了……嗯嗯……」`);
      }
      // CFLAG:263  = 4（变量语义：CFLAG 族，263）
      kojo.朝口交 = 4;
    } else if (
      era.get(`talent:${target}:85`) &&
      (kojo.朝口交 < 3 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「早、早上好，魔王大人……趁现在还没起床，请放心地射在我嘴里吧……${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「早上好……主人……今天也……请射出来吧……呜……」`);
      }
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「一大早就硬成这样，憋着会难受吧……用嘴的话，我也会努力弄干净的……」`,
        );
      } else {
        await era.printAndWait(`「这么精神……呜……从早上就……」`);
      }
      await era.printAndWait(`${target_name}耳根通红，却依然鼓起勇气继续用嘴小心翼翼地侍奉着。`);
      // CFLAG:263  = 3（变量语义：CFLAG 族，263）
      kojo.朝口交 = 3;
    } else if (
      (era.get(`abl:${target}:16`) || 0) >= 5 &&
      (kojo.朝口交 < 2 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「早、早上好……今天我也想帮你弄……想射在嘴里也可以的……」`);
      } else {
        await era.printAndWait(`「早上好……今天……想要的话……可以哦……」`);
      }
      // CFLAG:263  = 2（变量语义：CFLAG 族，263）
      kojo.朝口交 = 2;
    } else if (kojo.朝口交 < 1 || game.kojo.口上开关 === 2) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「早上好……对不起，我一睁眼就盯着那里看……真的不是故意的……」`);
      } else {
        await era.printAndWait(`「早上好……对不起……一醒来就想着那个……」`);
      }
      // CFLAG:263  = 1（变量语义：CFLAG 族，263）
      kojo.朝口交 = 1;
    }
  }

  if (game.train.初吻与自我口上 === 4) {
    if (
      (era.get(`abl:${target}:2`) || 0) >= 4 &&
      (kojo.调教后性交 < 2 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「魔王大人，快点回来抱抱我……下面空荡荡的好难受……求求你了！」`,
        );
      } else {
        await era.printAndWait(`「主人……还没回来……里面空空的……好难受……」`);
      }
      if (era.get(`talent:${target}:76`) === 1) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「呜啊……身子痒得受不了了……求你快点再插进来吧，我真的熬不住了……${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`「我这身子……又自己开始了……呜、好难受……」`);
        }
      }
      if (era.get(`talent:${target}:85`) === 1) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「啊${heart(1)} 还能这样被魔王大人抱进怀里……我、我真的好高兴……${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`「被抱着的话……就不那么难受了……${heart(1)}」`);
        }
      }
      // CFLAG:264  = 2（变量语义：CFLAG 族，264）
      kojo.调教后性交 = 2;
    } else if (kojo.调教后性交 < 1 || game.kojo.口上开关 === 2) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「呜……我、我真的忍不下去了……对不起……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「忍不下去了……对不起……呜……」`);
      } else {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「呀……已经……对不起……」`);
      }
      if (rand_n(2) === 0) {
        await era.printAndWait(`${target_name}把被角咬在嘴里，忍着不出声……`);
      } else {
        await era.printAndWait(`${target_name}一个人低着头，手指绞在一起……`);
      }
      // CFLAG:264  = 1（变量语义：CFLAG 族，264）
      kojo.调教后性交 = 1;
    }
  }

  if (game.train.初吻与自我口上 === 5) {
    if (kojo.夜袭 < 1 || game.kojo.口上开关 === 2) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「呜……偷偷钻进魔王大人的被窝了……被发现的话会挨骂吧……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「呜……明明没得到允许就溜过来了……做了坏事呢……」`);
      } else {
        await era.printAndWait(`「呜……趁夜里偷偷过来找你……心跳得好快……」`);
      }
      if (rand_n(3) === 0) {
        await era.printAndWait(`「那么黑的房间，一个人睡实在太孤单、太可怕了嘛……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「一个人睡……很寂寞吧……？」`);
      } else {
        await era.printAndWait(`「那么大的房间……一个人……会冷吧……？」`);
      }
      // CFLAG:265  = 1（变量语义：CFLAG 族，265）
      kojo.夜袭 = 1;
    }
  }

  if (game.train.初吻与自我口上 === 6) {
    if (
      era.get(`talent:${target}:85`) &&
      (era.get(`mark:${target}:3`) || 0) < 3
    ) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「为什么……为什么……我有什么不好……你……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「为什么……呜……是${sc()}哪里不好……」`);
      } else {
        await era.printAndWait(`「为什么……不说话……为什么不说话……」`);
      }
      await era.printAndWait(`魔物们架着${target_name}的胳膊，将她塞进了马车。`);
      await era.printAndWait(
        `${target_name}扒着窄小的车窗不断朝你哭喊，周围沉默的魔物却连头也不回。`,
      );
      await era.printAndWait(`马车越来越远。`);
      await era.printAndWait(
        `${target_name}透过小窗望着你的眼神成了最后的一幕。`,
      );
      await era.printAndWait(
        `可直到最后你也没说一句话，只是冷眼目送载着${target_name}的马车远去。`,
      );
    } else if ((era.get(`mark:${target}:3`) || 0) === 3) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「终于……不用再整天提心吊胆地看着你的脸了……太好了……」`);
      } else {
        await era.printAndWait(`「终于……不用再看着你了……」`);
      }
      await era.printAndWait(`${target_name}紧紧抱住自己的双臂，低着头快步钻进了马车。`);
    } else if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「呜……被魔王大人调教的日子其实好舒服……没想到就这样要分开了……${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「呜……身子明明刚记住你的样子……怎么就不要我了呢……」`);
      }
      await era.printAndWait(`你亲吻了${target_name}的脸颊作为告别。`);
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「再见……主人……请多保重……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「再见……主人……要保重……呜……」`);
      } else {
        await era.printAndWait(`「再见了……主人……对不起……谢谢……」`);
      }
    }
    if (rand_n(3) === 0) {
      await era.print(`${target_name}消失的方向，只剩车轮碾过泥土的声响……`);
    } else if (rand_n(2) === 0) {
      await era.print(`${target_name}消失的方向，只剩车轴吱呀吱呀地响……`);
    } else {
      await era.print(`${target_name}消失的方向，你一直站到听不见为止……`);
    }
    if (era.get(`talent:${target}:122`) !== 1) {
      await sell_maturo_k0(target, { rand }); // CALL SELL_MATURO_K0
    }
  }

  if (game.train.初吻与自我口上 === 11) {
    if (kojo.妊娠发觉 === 0) {
      if (era.get(`talent:${target}:9`) === 1) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `${maybe_opener('shoulder', target, 0.15)}「啊哈……骗人的吧……${sc()}肚子里怎么会有魔物的孩子……假的、一定是假的……呜啊啊！」`,
          );
        } else {
          await era.printAndWait(`「啊哈……哈哈……肚子里……有魔物的……啊啊、骗人……」`);
        }
      } else if (era.get(`talent:${target}:85`) && view.event.妊娠相手 === 1) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「呜……${sc()}真的怀上魔王大人的孩子了吗……好紧张，得快点去告诉魔王大人……」`,
          );
        } else {
          await era.printAndWait(`「魔王大人的……孩子……呜……要告诉……要怎么说……」`);
        }
      } else if (view.event.妊娠相手 === 2) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「呜……怎么会这样……身为人类的勇者，居然怀上了魔物的骨肉……」`);
        } else {
          await era.printAndWait(`「勇者的……孩子……呜……怎么会……」`);
        }
      } else if (view.event.妊娠相手 === 3) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「呜……骗人的吧……我居然要生下魔物的孩子了……」`);
        } else {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「怎么会……这样的身体……孕育魔物的……」`);
        }
      } else if (view.event.妊娠相手 === 5) {
        if (era.get(`talent:${target}:136`) === 1) {
          if (rand_n(2) === 0) {
            await era.printAndWait(`「那个……居然怀上了野狗的孩子……」`);
          } else {
            await era.printAndWait(`「野狗的……孩子……呜……那个……」`);
          }
        } else {
          if (rand_n(2) === 0) {
            await era.printAndWait(`「骗人……野狗的孩子怎么可能怀上……一定是弄错了……呜……」`);
          } else {
            await era.printAndWait(`「野狗的……假的吧……呜……骗人……」`);
          }
        }
      } else if (view.event.妊娠相手 === 7) {
        await era.printAndWait(`「为、为什么${sc()}会怀上狂王的孩子……！」`);
      } else {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「呜……真的有了……肚子里真的有宝宝了……怎么办……」`);
        } else {
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「哎呀……真的……肚子里……有了……呜……」`);
        }
      }
      // CFLAG:271  = 1（变量语义：CFLAG 族，271）
      kojo.妊娠发觉 = 1;
    } else {
      if (era.get(`talent:${target}:9`) === 1) {
        await era.printAndWait(
          `「啊哈……又有了……${sc()}又怀上魔物的孩子了……假的吧，快告诉我这是假的……呜啊！」`,
        );
      } else if (era.get(`talent:${target}:85`) && view.event.妊娠相手 === 1) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「魔王大人又要和${sc()}一起当爸爸妈妈了吗……希望他听了会高兴……」`,
          );
        } else {
          await era.printAndWait(`「上次就……已经知道了……可是还是……呜……」`);
        }
      } else if (view.event.妊娠相手 === 2) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「呜……怎么又怀上了……明明是勇者，却一再生下魔物的孩子……」`);
        } else {
          await era.printAndWait(`「还是……还是那样的……勇者的孩子……」`);
        }
      } else if (view.event.妊娠相手 === 3) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「呜……肚子里又有了魔物的种……我连哭都哭不出来了……」`);
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「勇者的……魔物的……啊啊……」`);
        }
      } else if (view.event.妊娠相手 === 5) {
        if (era.get(`talent:${target}:136`) === 1) {
          if (rand_n(2) === 0) {
            await era.printAndWait(`「那个……居然怀上了野狗的孩子……」`);
          } else {
            await era.printAndWait(`「野狗的……孩子……那个……还在……」`);
          }
        } else {
          if (rand_n(2) === 0) {
            await era.printAndWait(`「不要……怎么又怀上野狗的孩子了……一定是我听错了……」`);
          } else {
            await era.printAndWait(`「假的……说了是假的……可是肚子……」`);
          }
        }
      } else if (view.event.妊娠相手 === 7) {
        await era.printAndWait(`「为、为什么${sc()}会怀上狂王的孩子……！」`);
      } else {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「呜……又怀孕了……这次是真的……我的手都在抖……」`);
        } else {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「已经……确认过了……是真的……呜……」`);
        }
      }
      // CFLAG:271  = 1（变量语义：CFLAG 族，271）
      kojo.妊娠发觉 = 1;
    }
  }

  if (game.train.初吻与自我口上 === 12) {
    if (kojo.生产 === 0) {
      if (era.get(`talent:${target}:9`) === 1) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「哈哈……${sc()}生出来的孩子，会不会浑身长满毛、还顶着魔鬼的角呀……哈哈，好可怕呀……」`,
          );
        } else {
          await era.printAndWait(`「生下来了……魔物的……啊哈……你看……」`);
        }
      } else if (era.get(`talent:${target}:85`) && view.event.妊娠相手 === 1) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「魔王大人快看……是个好健康的小宝宝，眉眼跟你长得一模一样呢……呜，太好了……」`,
          );
        } else {
          await era.printAndWait(`「魔王大人……孩子生下来了……请抱抱看吧……呜……」`);
        }
      } else if (view.event.妊娠相手 === 2) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「呜啊……好痛……我居然真的生下来了……好可怕……」`);
        } else {
          await era.printAndWait(`「勇者的……生下来了……啊啊……」`);
        }
      } else if (view.event.妊娠相手 === 3) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「呜……浑身没力气了……真的生下来了……不敢看……」`);
        } else {
          await era.printAndWait(`「啊啊……这样的……生下来了……」`);
        }
      } else if (view.event.妊娠相手 === 5) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「不要……${sc()}的肚子里，不可以生出像狗一样的孩子……呜呜……」`,
          );
        } else {
          await era.printAndWait(`「狗的孩子……生下来了……呜……怎么办……」`);
        }
      } else if (view.event.妊娠相手 === 7) {
        await era.printAndWait(`「啊啊……生出来了……狂王大人的后代……」`);
      } else {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「呜……好小一只……这就是${sc()}生下来的孩子吗……」`);
        } else {
          await era.printAndWait(`「呜……抱起来……好轻……这是${sc()}的孩子……」`);
        }
      }
      // CFLAG:272  = 1（变量语义：CFLAG 族，272）
      kojo.生产 = 1;
    } else {
      if (era.get(`talent:${target}:9`) === 1) {
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「哈哈……又生出来了……${sc()}的孩子是不是又毛茸茸的、还长着角呀……哈哈……」`,
        );
      } else if (era.get(`talent:${target}:85`) && view.event.妊娠相手 === 1) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「快看呀魔王大人……这个孩子也健健康康的，和你一样呢……我没给你添麻烦吧……」`,
          );
        } else {
          await era.printAndWait(`「又看了一眼……还是像你……呜……」`);
        }
      } else if (view.event.妊娠相手 === 2) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「呜啊……又生了一个……好痛，我再也不想经历了……」`);
        } else {
          await era.printAndWait(`「还是……生下来了……勇者的……啊啊……」`);
        }
      } else if (view.event.妊娠相手 === 3) {
        await era.printAndWait(`「呜……生出来了……浑身都在发冷……」`);
      } else if (view.event.妊娠相手 === 5) {
        await era.printAndWait(
          `「呜呜……${sc()}的肚子为什么又生出野狗的孩子了……不要……」`,
        );
      } else if (view.event.妊娠相手 === 7) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「啊啊……生出来了……狂王大人的后代……」`);
      } else {
        await era.printAndWait(`「呜……热乎乎的……这真的是${sc()}的孩子呀……」`);
      }
      // CFLAG:272  = 1（变量语义：CFLAG 族，272）
      kojo.生产 = 1;
    }
  }

  if (game.train.初吻与自我口上 === 13) {
    if (era.get(`talent:${target}:85`) || era.get(`talent:${target}:76`)) {
      if (era.get(`talent:${target}:153`)) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「呜……有点害怕……肚子里的孩子生出来，会健康吗……」`);
        } else {
          await era.printAndWait(`「快了……再过不久……呜……会是什么样的孩子……」`);
        }
        if (rand_n(2) === 0) {
          await era.printAndWait(`${target_name}抚摸着即将临盆的腹部……`);
        } else {
          await era.printAndWait(`${target_name}把手放在肚子上一动不动……`);
        }
      } else if (era.get(`talent:${target}:154`)) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「呜，哭声这么响亮，真是个有精神的好孩子……太好了……」`);
        } else {
          await era.printAndWait(`「咿呀……好有力气……这个孩子……呜……」`);
        }
        await era.printAndWait(`${target_name}幸福地哄着孩子……`);
      } else {
        // 育儿室：既非妊娠中（153）也非育児中（154）时原本一句不说
        if (rand_n(2) === 0) {
          await era.printAndWait(`「这里……好安静……一个人……呜……」`);
        } else {
          await era.printAndWait(`「育儿室……现在只有${sc()}一个人……呀……」`);
        }
        await era.printAndWait(`${target_name}在空着的摇篮前站了一会儿……`);
      }
    }
    // CFLAG:273  = 1（变量语义：CFLAG 族，273）
    kojo.育儿室 = 1;
  }

  if (game.train.初吻与自我口上 === 14) {
    if (era.get(`talent:${target}:85`) || era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「呜呜……怎么会……${sc()}的孩子……」`);
      } else {
        await era.printAndWait(`「孩子……不在了……呜呜……${sc()}的……」`);
      }
    }
    // CFLAG:274  = 1（变量语义：CFLAG 族，274）
    kojo.亲离 = 1;
  }

  // 寿命延长（TFLAG:13 = 15）：唯一的真调用点 page-shop-labo.js:1550
  // （买寿命后 CALL SELF_KOJO），此前 22 份**全都没有接**，K2 也静默。
  if (game.train.初吻与自我口上 === 15) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「寿命……被延长了……呜……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「这样……${sc()}还能活很久……很久……啊啊……」`);
    } else {
      await era.printAndWait(`「勋章……用掉了……为了${sc()}这种人……呀……」`);
    }
    if (rand_n(3) === 0) {
      await era.printAndWait(`「活那么久……一个人……会不会……呜……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`${target_name}摸了摸自己的手臂，像在确认还活着……`);
    } else {
      await era.printAndWait(
        `${target_name}低头站了很久，才想起来要道谢……`,
      );
    }
  }

  if (game.train.初吻与自我口上 === 999) {
    if (era.get(`talent:${target}:85`)) {
      await era.printAndWait(`${target_name}死亡了。被埋葬在迷宫内。`);
      await era.print(`葬礼很简单，只有几个部下到场……`);
      await era.printAndWait(
        `部下在整理${target_name}的房间时将${sc()}的遗物送了过来，你在其中发现了一本日记。`,
      );
      await era.printAndWait(`……`);
      await era.printAndWait(`……`);
      await era.printAndWait(`…`);
      await era.printAndWait(
        `${target_name}从故乡出发之后的事被事无巨细地记录下来。`,
      );
      await era.printAndWait(`被你抓住之后，每天接受调教的经过都记得格外详细。`);
      await era.printAndWait(
        `日记的最后一页，用发抖的字迹写着「能遇见魔王大人真是太好了」「明天也要紧紧拉着衣角不分开」。`,
      );
      await era.printAndWait(`从此写日记变成了你每天重要的工作之一……`);
    } else {
      await era.printAndWait(`${target_name}死亡了。被埋葬在迷宫内。`);
    }
  }

  if (game.train.初吻与自我口上 === 998) {
    if (era.get(`talent:${target}:85`)) {
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `「魔王大人……如果、如果还有下辈子……${sc()}还想再遇见你……${heart(1)}」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「如果有来生……${sc()}还想……再见你一面……${heart(1)}」`);
      } else {
        await era.printAndWait(`「下辈子……也让${sc()}缩在魔王大人身后，一直跟着你吧……${heart(1)}」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「……呜……${sc()}这种人、能活到现在……已经很奢侈了……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「……呜……${sc()}这种人……本来就不该活这么久……」`);
      } else {
        await era.printAndWait(`「……呜……这样就……结束了……也好……」`);
      }
    }
  }

  // TFLAG:13 = 0（变量语义：TFLAG 族，13）
  game.train.初吻与自我口上 = 0;

  return 0;
}

// dungeon_ryouzyoku_k2
async function dungeon_ryouzyoku_k2(rand) {
  const { target, sc } = bind_ctx(rand);

  if (era.get(`talent:${target}:0`) === 1) {
    // eslint-disable-next-line no-irregular-whitespace
    await era.printAndWait(`「不要……呀啊！${sc()}的第一次……住手，求你们住手！」`);

    if (
      era.get(`talent:${target}:21`) === 1 ||
      era.get(`talent:${target}:22`) === 1
    ) {
      await era.printAndWait(`「不要……」`);
      return 0;
    } else if (
      era.get(`talent:${target}:17`) === 1 ||
      era.get(`talent:${target}:31`) === 1 ||
      era.get(`talent:${target}:36`) === 1
    ) {
      await era.printAndWait(
        `「对不起！对不起！只要别伤害我，要我做什么都可以！求求你们放过我吧……」`,
      );

      if (
        era.get(`talent:${target}:106`) === 1 ||
        era.get(`exp:${target}:1`) > 0
      ) {
        await era.printAndWait(
          `「后面……用后面也可以！虽然很脏、很可怕，可我会咬牙忍住的，求你们别碰前面……」`,
        );
      }

      if (era.get(`exp:${target}:22`) > 0) {
        await era.printAndWait(`「我、我用嘴也会拼命舔的！所以求求你们放过我吧……」`);
      }
    } else if (
      era.get(`talent:${target}:11`) === 1 ||
      era.get(`talent:${target}:12`) === 1 ||
      era.get(`talent:${target}:15`) === 1 ||
      era.get(`talent:${target}:30`) === 1 ||
      era.get(`talent:${target}:34`) === 1
    ) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「别、别过来……我才不怕你们呢……呜，腿别抖啊……」`);
    } else if (
      era.get(`talent:${target}:10`) === 1 ||
      era.get(`talent:${target}:26`) === 1
    ) {
      await era.printAndWait(`「不要……被魔物按在身下侵犯了……完了，全完了……」`);
    } else {
      await era.printAndWait(`「求求你们放过我！要我做什么都行，别这样对我！」`);
    }
  } else {
    await era.printAndWait(`「呜……骗人的吧……又要被魔物按住侵犯了……不要……」`);

    if (
      era.get(`talent:${target}:21`) === 1 ||
      era.get(`talent:${target}:22`) === 1
    ) {
      await era.printAndWait(`「嘘……」`);
      return 0;
    } else if (
      era.get(`talent:${target}:17`) === 1 ||
      era.get(`talent:${target}:31`) === 1 ||
      era.get(`talent:${target}:36`) === 1
    ) {
      await era.printAndWait(
        `「别、别杀我！我什么都听你们的！我只是迷路闯进来的，求求你们放我走吧！」`,
      );

      if (
        era.get(`talent:${target}:106`) === 1 ||
        era.get(`exp:${target}:1`) > 0
      ) {
        await era.printAndWait(
          // eslint-disable-next-line no-irregular-whitespace
          `「用后面也可以！${sc()}会乖乖忍着的……所以求你们轻一点……」`,
        );
      }

      if (era.get(`exp:${target}:22`) > 0) {
        await era.printAndWait(
          `「我会拼命用嘴帮你们舔干净的……求求你们，饶了我吧……」`,
        );
      }
    } else if (
      era.get(`talent:${target}:11`) === 1 ||
      era.get(`talent:${target}:12`) === 1 ||
      era.get(`talent:${target}:15`) === 1 ||
      era.get(`talent:${target}:30`) === 1 ||
      era.get(`talent:${target}:34`) === 1
    ) {
      await era.printAndWait(`「不能怕……不能哭……${sc()}才不会向你们认输……」`);
    } else if (
      era.get(`talent:${target}:10`) === 1 ||
      era.get(`talent:${target}:26`) === 1
    ) {
      await era.printAndWait(`「呜……果然像${sc()}这种胆小鬼，只能落得这个下场吗……」`);
    } else {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「对不起……拜托了，放过我吧……」`);
    }
  }

  return 0;
}

// dungeon_ryouzyoku_after_k2
async function dungeon_ryouzyoku_after_k2(rand) {
  const { target } = bind_ctx(rand);

  if (era.get(`talent:${target}:0`) === 1) {
    await era.printAndWait(`「呜……前面保住了……还好、还好没被弄破……」`);

    if (
      era.get(`talent:${target}:21`) === 1 ||
      era.get(`talent:${target}:22`) === 1
    ) {
      await era.printAndWait(`「呜呜……」`);
      return 0;
    }

    if (era.get(`exp:${target}:1`) > 20) {
      await era.printAndWait(`「呜呜……太粗暴了……后面被撞得又红又肿，快要坏掉了……」`);
    }

    if (era.get(`exp:${target}:22`) > 20) {
      await era.printAndWait(`「呜……腮帮子好酸，我真的不想再含了……」`);
    }

    if (era.get(`exp:${target}:20`) > 20) {
      await era.printAndWait(`「呜……嘴里和肚子里全被灌满了……咽不下去了……」`);
    }
  } else {
    await era.printAndWait(`「呜……随便你们怎么弄吧……我已经没力气躲了……」`);

    if (
      era.get(`talent:${target}:21`) === 1 ||
      era.get(`talent:${target}:22`) === 1
    ) {
      await era.printAndWait(`「讨厌……」`);
      return 0;
    }

    if (era.get(`exp:${target}:0`) > 20) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「呜……下面湿答答的，全被弄得乱七八糟了……」`);
    }

    if (era.get(`exp:${target}:1`) > 20) {
      await era.printAndWait(`「呜……后面火辣辣地疼，感觉合不拢了……」`);
    }

    if (era.get(`exp:${target}:22`) > 20) {
      await era.printAndWait(`「呜……嘴里全是怪味，我真的舔不动了……」`);
    }

    if (era.get(`exp:${target}:20`) > 20) {
      await era.printAndWait(`「连吐出来都不让吗……呜，太欺负人了……」`);
    }
  }
}

// benki_koujo_k2
async function benki_koujo_k2(rand) {
  const { rand_n, target, sc } = bind_ctx(rand);

  if (game.train.肉便器行动 === 0) {
    if (game.dungeon.肉便器常识改写 === 1) {
      await era.printAndWait(
        `「『施舍』什么的……${sc()}的这份『工作』，听起来好脏啊……」`,
      );
      await era.printAndWait(
        // eslint-disable-next-line no-irregular-whitespace
        `「不过既然被下了命令，也没办法呢……来，请把东西掏出来吧，我会乖乖侍奉的……」`,
      );
    } else if (era.get(`talent:${target}:76`) === 1) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「唔、别挤在一起呀……请按顺序排好队，一个个来……」`);
      } else {
        await era.printAndWait(`「呜、一下来这么多人我会怕的……请按顺序来，${sc()}会一个一个数着的……」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呜……我会乖乖张开腿的，请大家排好队，别吓我……」`);
    } else if ((era.get(`abl:${target}:16`) || 0) >= 5) {
      await era.printAndWait(`「呜……知道了，我照做就是了……」`);
    } else {
      await era.printAndWait(`「这样的工作……真讨厌」`);
    }
  } else if (game.train.肉便器行动 === 1) {
    if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「啊哈……被女人夹在中间……${sc()}的身体、已经变得好奇怪了……${heart(1)}」`);
    } else if (era.get(`talent:${target}:85`)) {
      await era.printAndWait(`「呜……被女人这样摸……魔王大人、请不要看……${heart(1)}」`);
    } else if ((era.get(`abl:${target}:16`) || 0) >= 5) {
      await era.printAndWait(`「……是、是的……${sc()}会好好侍奉的……」`);
    } else {
      await era.printAndWait(`「呜……女孩子……也、也要对${sc()}做这种事吗……」`);
    }
  } else if (game.train.肉便器行动 === 2) {
    if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「啊哈……野狗的、那个又热又粗……${sc()}的小穴、已经记住了……${heart(1)}」`);
    } else if (era.get(`talent:${target}:85`)) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呜……野狗的味道……对不起魔王大人……${sc()}的身体、自己就动起来了……」`);
    } else if ((era.get(`abl:${target}:16`) || 0) >= 5) {
      await era.printAndWait(`「野狗的肉棒……${sc()}会、会好好接住的……」`);
    } else {
      await era.printAndWait(`「呜……不、不要……${sc()}不要被野狗……呜……」`);
    }
  } else if (game.train.肉便器行动 === 3) {
    if (game.dungeon.肉便器常识改写 === 1) {
      await era.printAndWait(
        `「乱交吗，到处都是男人的大肉棒……这些全都、要靠${sc()}的肉穴来解决啊」`,
      );
      await era.printAndWait(
        // eslint-disable-next-line no-irregular-whitespace
        `「呜……${sc()}会努力全部吃下去的！毕竟人家是大家的肉便器嘛……」`,
      );
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(
        `「呀……四面八方全是硬邦邦的肉棒……${sc()}的小穴这么小，真的塞得下吗……」`,
      );
    } else if (era.get(`talent:${target}:85`)) {
      await era.printAndWait(
        // eslint-disable-next-line no-irregular-whitespace
        `「好多人，我有点发抖……魔王大人会在旁边看着吗？那、那${sc()}会咬牙撑住的！」`,
      );
    } else if ((era.get(`abl:${target}:16`) || 0) >= 5) {
      await era.printAndWait(`「……会努力的」`);
    } else {
      await era.printAndWait(`「噫、这些全部都要……？！」`);
    }
  } else if (game.train.肉便器行动 === 4) {
    if (era.get(`talent:${target}:76`) === 1) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「啊哈……小穴里满满的都是……${sc()}、已经离不开这个味道了……${heart(1)}」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「啊哈……里面……已经满满的了……${sc()}……好奇怪……${heart(1)}」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      await era.printAndWait(`「呜……魔王大人……${sc()}的小穴明明只想着你……可是、可是身子忍不住……${heart(1)}」`);
    } else if ((era.get(`abl:${target}:16`) || 0) >= 5) {
      await era.printAndWait(`「……请、请用${sc()}的小穴……」`);
    } else {
      await era.printAndWait(`「呜……太、太深了……${sc()}、会坏掉的……」`);
    }
  } else if (game.train.肉便器行动 === 5) {
    if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「啊哈……屁股已经被弄得软掉了……${sc()}、好丢脸……${heart(1)}」`);
    } else if (era.get(`talent:${target}:85`)) {
      await era.printAndWait(`「呜……后面也被用成这样……魔王大人、对不起……${heart(1)}」`);
    } else if ((era.get(`abl:${target}:16`) || 0) >= 5) {
      await era.printAndWait(`「……屁股的话……${sc()}、会忍耐的……」`);
    } else {
      await era.printAndWait(`「呜……后面……好痛……${sc()}、真的不行……」`);
    }
  }

  return 0;
}

// dungeon_victory_k2
async function dungeon_victory_k2(rand) {
  const { rand_n, target } = bind_ctx(rand);

  await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「呼……吓死我了，差一点就撑不住了……」`);

  if (
    era.get(`talent:${target}:21`) === 1 ||
    era.get(`talent:${target}:22`) === 1
  ) {
    await era.printAndWait(`「……呼，总算结束了……」`);

    return 0;
  } else if (
    era.get(`talent:${target}:11`) === 1 ||
    era.get(`talent:${target}:12`) === 1 ||
    era.get(`talent:${target}:15`) === 1 ||
    era.get(`talent:${target}:30`) === 1 ||
    era.get(`talent:${target}:34`) === 1
  ) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「呼、呼……我才不会在这里倒下呢……真的不会……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「手还在抖……可这种程度，我是不会输的……」`);
    } else {
      await era.printAndWait(`「哈啊……赢、赢下来了……太好了……」`);
    }
  } else if (
    era.get(`talent:${target}:10`) === 1 ||
    era.get(`talent:${target}:26`) === 1
  ) {
    await era.printAndWait(`「呜……一个人好吓人，要不要回去再找些帮手呢……」`);

    return 0;
  } else {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「……呼，腿软了，总算平安度过了……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「呜……这迷宫黑漆漆的，到底还要走多久啊……」`);
    } else {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「没、没事……这种程度，我还能撑得住……」`);
    }
  }

  if (
    (era.get(`base:${target}:0`) * 100) / ((era.get(`maxbase:${target}:0`) || 0) < 50) ||
    (era.get(`base:${target}:1`) * 100) / ((era.get(`maxbase:${target}:1`) || 0) < 50)
  ) {
    await era.printAndWait(`（呜……刚才真的差一点就死了，心跳得好快……）`);
  } else {
    await era.printAndWait(`「……好，深呼吸，继续往前走吧……」`);
  }

  return 0;
}

// dungeon_attack_k2
async function dungeon_attack_k2(rand) {
  const { rand_n, target, sc, view } = bind_ctx(rand);

  if (view.invasion.状态 === 2) {
    if (
      era.get(`talent:${target}:21`) === 1 ||
      era.get(`talent:${target}:22`) === 1
    ) {
      await era.printAndWait(`「……呜，别靠过来……」`);

      return 0;
    } else if (
      era.get(`talent:${target}:11`) === 1 ||
      era.get(`talent:${target}:12`) === 1 ||
      era.get(`talent:${target}:15`) === 1 ||
      era.get(`talent:${target}:30`) === 1 ||
      era.get(`talent:${target}:34`) === 1
    ) {
      if (era.get(`talent:${target}:276`)) {
        await era.printAndWait(`「别、别过来……吃${sc()}一记连发冰晶术！」`);
      } else if (rand_n(3) === 0) {
        await era.printAndWait(`「我、我绝对不会输的！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「${sc()}现在……还撑得住，别怕！」`);
      } else {
        await era.printAndWait(`「虽然很害怕……可${sc()}也要战斗！」`);
      }
    } else if (
      era.get(`talent:${target}:10`) === 1 ||
      era.get(`talent:${target}:26`) === 1
    ) {
      if (era.get(`talent:${target}:250`)) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「噫、忍法……替身之术」`);
      } else {
        await era.printAndWait(`「呜……打打杀杀的好可怕，真想快点结束啊……」`);
      }

      return 0;
    } else {
      if (era.get(`talent:${target}:314`) === 10) {
        await era.printAndWait(`「虽然是小不点……但${sc()}会努力的！」`);
      } else if (rand_n(3) === 0) {
        await era.printAndWait(`「${sc()}也……！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「呼……这、这种对手，我应该对付得了！」`);
      } else {
        await era.printAndWait(`「呀……！拼了！」`);
      }
    }
  } else {
    if (
      era.get(`talent:${target}:21`) === 1 ||
      era.get(`talent:${target}:22`) === 1
    ) {
      await era.printAndWait(`「……唔，身体变热了……」`);

      return 0;
    } else if (
      era.get(`talent:${target}:11`) === 1 ||
      era.get(`talent:${target}:12`) === 1 ||
      era.get(`talent:${target}:15`) === 1 ||
      era.get(`talent:${target}:30`) === 1 ||
      era.get(`talent:${target}:34`) === 1
    ) {
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「魔力一直往外涌……${sc()}感觉浑身都有使不完的劲儿了！」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「对、对手好像变弱了……我有机会！」`);
      } else {
        await era.printAndWait(`「手不抖了……这就是变强的感觉吗！」`);
      }
    } else if (
      era.get(`talent:${target}:10`) === 1 ||
      era.get(`talent:${target}:26`) === 1
    ) {
      await era.printAndWait(`「呜……好像、比刚才厉害了一点点……」`);

      return 0;
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「今天的${sc()}比昨天厉害多了……应该没问题了！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「好吓人的力量……简直跟魔王大人一样……」`);
      } else {
        await era.printAndWait(`「这真的是胆小的${sc()}使出来的力量吗……！？」`);
      }
    }
  }

  return 0;
}

// colosseum_kojo_2
async function colosseum_kojo_2(rand) {
  const { target, assi, target_name, assi_name, master_name, sc, scf } =
    bind_ctx(rand);
  // 死斗场 SC31/21/27 三处同型的武器名：TALENT:ASSI:121/122 有则「阴茎」，
  // 否则持假阳具时补「假阳具」，两段都不出时为空串。
  // ITEM:PBAND 是内建非角色变量（4 号 = 假阳具），不再改写（#552）
  const assi_has_penis =
    (era.get(`talent:${assi}:121`) || 0) === 1 ||
    (era.get(`talent:${assi}:122`) || 0) === 1;
  const assi_has_toy = (era.get('item:4') || 0) === 1;

  if (era_flag.selectcom == 55 || era_flag.selectcom == 200) {
    if (era.get(`base:${target}:1`) <= 0) {
      await era.printAndWait(`${target_name}似乎连站起来的力气都没有了……`);
    } else {
      await era.printAndWait(
        `${target_name}听着死斗场震耳的哄闹声，看着迎面走来的对手，吓得止不住直打哆嗦。`,
      );
    }
    return 0;
  }

  if (era_flag.selectcom == 56 || (era_flag.selectcom >= 201 && era_flag.selectcom <= 207)) {
    if (era.get(`base:${target}:1`) <= 0) {
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呜呜……我就知道会变成这样……我最怕打架了……」`);
        await era.printAndWait(
          `${target_name}四肢摊开瘫软在死斗场地上，声音发颤地小声呜咽着。`,
        );
      } else {
        await era.printAndWait(`「啊啊……啊啊啊啊……啊啊……${sc()}……已经……」`);
        await era.printAndWait(
          `${target_name}浑身脱力地瘫倒在沙地上，小声抽泣着。`,
        );
      }
    } else {
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        await era.printAndWait(`「呜……被${assi_name}那样盯着还要上场打架，我腿都软了……」`);
        await era.printAndWait(
          `${target_name}遵照${master_name}的命令穿好装备踏入死斗场，刚对上${assi_name}冷冰冰的眼神，浑身那点力气就散得一干二净。`,
        );
      } else {
        await era.printAndWait(
          `「呜……要和这种怪物打架吗……${scf()}、${sc()}真的会死在这里的……！」`,
        );
        await era.printAndWait(`${target_name}盯着眼前的对手，吓得脸色惨白、连连后退。`);
      }
    }
    return 0;
  }

  if (era_flag.selectcom === 31) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(`「呜……在大家面前不可以……唔、唔嗯！」`);
      // 同一行输出：无后缀 PRINTFORM/PRINT 连续
      // 不换行，末行 PRINTFORMW 才收行。两条 SIF 互斥——条件提到
      // 语句外当取值（assi_has_penis/assi_has_toy），文本留在输出语句里（#625）
      await era.printAndWait(
        `${assi_name}把` +
          (assi_has_penis ? '阴茎' : assi_has_toy ? '假阳具' : '') +
          `塞进${target_name}嘴里，她含着泪却不敢抗拒，只能小口小口地吞吐起来。`,
      );
    } else {
      await era.printAndWait(`「呜……好呛人、臭臭的……唔唔……别按我的头……」`);
      await era.printAndWait(
        `${target_name}强忍着反胃，发着抖用舌头讨好地舔弄着面前腥臭的阴茎。`,
      );
    }
    return 0;
  }

  if (era_flag.selectcom === 5) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(`「${assi_name}……别、别捏那么重……呜啊……好麻！」`);
      await era.printAndWait(`${target_name}眼角泛红，身子软成一团任由揉弄。`);
    } else {
      await era.printAndWait(`「呜啊……胸口好痛……快松手，要捏碎了……」`);
      await era.printAndWait(
        `${target_name}的胸部被用力地搓揉着，发出了痛苦的呻吟……`,
      );
    }
    return 0;
  }

  if (era_flag.selectcom === 21) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(`「对不起、对不起……我不敢反抗了，别再撞得那么重了……呜啊！」`);
      // 同组的一整行（#625）
      await era.printAndWait(
        `${assi_name}仔细聆听传来的悲鸣，用` +
          (assi_has_penis ? '阴茎' : assi_has_toy ? '假阳具' : '') +
          `将${target_name}的小穴无情地蹂躏着……`,
      );
    } else if (game.train.死斗场敌种 === 206) {
      await era.printAndWait(`「唔啊……要坏掉了……不可以……不可以啊……」`);
      await era.printAndWait(
        `无助的${target_name}像破布娃娃般被粗壮的巨魔压在身下肆意玩弄……`,
      );
    } else {
      await era.printAndWait(`「快停下……唔啊……这样不可以啊啊啊！」`);
      await era.printAndWait(`${target_name}尖叫着反抗魔物的侵犯……`);
    }
    return 0;
  }

  if (era_flag.selectcom === 27) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(
        `「对不起、对不起……我真的没力气反抗了……呜啊，后面要被顶坏了！」`,
      );
      // 同组的一整行（#625）
      await era.printAndWait(
        `${assi_name}仔细聆听传来的悲鸣，用` +
          (assi_has_penis ? '阴茎' : assi_has_toy ? '假阳具' : '') +
          `将${target_name}的肛门无情地蹂躏着……`,
      );
    } else if (game.train.死斗场敌种 === 206) {
      await era.printAndWait(`「唔啊……要坏掉了……不可以……不可以啊……」`);
      await era.printAndWait(
        `无助的${target_name}像破布娃娃般被粗壮的巨魔压在身下肆意玩弄……`,
      );
    } else {
      await era.printAndWait(`「快停下……唔啊……这样不可以啊啊啊！」`);
      await era.printAndWait(`${target_name}尖叫着反抗魔物的侵犯……`);
    }
    return 0;
  }

  if (era_flag.selectcom === 51) {
    await era.printAndWait(`「呜……怎么回事，身子突然烧得厉害……！」`);
    return 0;
  }

  return 0;
}

// ntr_koujo_k2
async function ntr_koujo_k2(rand, p = 0) {
  const { rand_n, target, target_name, sc, view, kojo } = bind_ctx(rand);

  if (kojo.NTR再捕获 === 0) {
    // CFLAG:650  = 1（变量语义：CFLAG 族，650）
    kojo.NTR再捕获 = 1;
  }

  if (p === 1) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「不要……呜啊！这里明明是要留给魔王大人的……求你停下来！」`);
      } else {
        await era.printAndWait(`「呜……不要……那是……那是要献给主人的……啊啊啊！」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「咿呀……！好痛，我明明那么讨厌的……放开我……呜啊！」`);
      } else {
        await era.printAndWait(`「呜呜……不要……这么痛的事情……啊啊啊啊……」`);
      }
    }
    // CFLAG:651  = 1（变量语义：CFLAG 族，651）
    kojo.NTR_651 = 1;
  } else if (p === 2) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「呜啊……骗人的吧……连屁股后面都被侵犯了……对不起，魔王大人……」`);
      } else {
        await era.printAndWait(`「啊啊……呜……屁股里面……好奇怪的感觉……呜……」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「对不起、对不起……狂王大人，求你饶了我吧，太痛了……」`);
      } else {
        await era.printAndWait(`「对不起……对不起……请原谅${sc()}吧……啊啊……」`);
      }
    }
    // CFLAG:652  = 1（变量语义：CFLAG 族，652）
    kojo.NTR_652 = 1;
  } else if (p === 3) {
    if (era.get(`talent:${target}:136`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「呜……好过分！被狗狗按着做这种事……别看这边，求你们别看！」`);
      } else {
        await era.printAndWait(`「呜……被狗狗……不要……不要看${sc()}啊……呜……」`);
      }
    } else if (
      era.get(`talent:${target}:76`) ||
      era.get(`talent:${target}:85`)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「不要……这么多人围着看，我却被野狗压在身下……好丢脸……呜啊！」`,
        );
      } else {
        await era.printAndWait(`「不要……这么多人……${sc()}……${sc()}好怕……啊啊啊……」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「求求你饶了我吧！跟野狗做这种事太可怕了……呜啊！」`);
      } else {
        await era.printAndWait(`「呜……狗狗……不要……不要那样动……啊啊啊……」`);
      }
    }
    // CFLAG:653  = 1（变量语义：CFLAG 族，653）
    kojo.NTR_653 = 1;
  } else if (p === 4) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「呜啊……对不起……身子自己贴上去了……我、我已经更喜欢狂王大人了……${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「呜……嗯……${sc()}……好像……变得奇怪了……${heart(1)}」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「呜啊……再深一点也没关系……能被狂王大人这样抱着，我不敢奢求别的了……」`,
        );
      } else {
        await era.printAndWait(`「啊啊……这么深……${sc()}……要、要坏掉了……」`);
      }
    }
    // CFLAG:654  = 1（变量语义：CFLAG 族，654）
    kojo.NTR_654 = 1;
  } else if (p === 5) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      await era.printAndWait(
        `「呜啊……这么多人一起抱过来，好像也没那么可怕了……以后请好好相处吧……${heart(1)}」`,
      );
    } else {
      await era.printAndWait(
        `「别、别停下来……连后面也一起顶进来吧……两边都被填满的话，我就不怕了……！」`,
      );
    }
    // CFLAG:655  = 1（变量语义：CFLAG 族，655）
    kojo.NTR_655 = 1;
  } else if (p === 6) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「呜……做了坏事的${target_name}活该受罚……请用那里狠狠惩罚我吧……${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「呜……${sc()}会、会听话的……所以请温柔一点……${heart(1)}」`);
      }
    } else {
      await era.printAndWait(
        `「呜……${sc()}已经彻底成了大家泄欲的便器……只要乖乖接住精液，就不会挨打了吧……」`,
      );
    }
    // CFLAG:656  = 1（变量语义：CFLAG 族，656）
    kojo.NTR_656 = 1;
  } else if (p === 7) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      await era.printAndWait(
        `${maybe_opener('profile', target, 0.15)}「呜……被狂王大人那样疼爱过之后，${sc()}的身子就忘不掉了……${heart(1)}」`,
      );
      await era.printAndWait(
        `「比起魔王……待在狂王大人身边侍奉，好像更让我安心呢……${heart(1)}」`,
      );
      await era.printAndWait(`${target_name}小声说完，又红着脸怯生生地贴过去继续讨好狂王。`);
    } else {
      await era.printAndWait(`「${sc()}……已经是属于狂王大人的了……」`);
    }
    // CFLAG:657  = 1（变量语义：CFLAG 族，657）
    kojo.NTR_657 = 1;
  } else if (p === 20) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (view.event.妊娠相手 === 1) {
        await era.printAndWait(
          `「还给我……求求你把孩子还给我……那是${sc()}和魔王大人的宝宝啊……呜呜……」`,
        );
      } else {
        await era.printAndWait(`「把${sc()}的孩子还给我……啊啊……唔呀……」`);
      }
    } else {
      await era.printAndWait(
        `「呜……连肚子里最深的地方，以后也只属于狂王殿下了吗……」`,
      );
    }
  }

  return 0;
}

// exucution_koujo_k2
async function exucution_koujo_k2(rand) {
  // 处刑四档各补两层：A 同处多变体（原句固定第 1 支）；B 关系追加。原句未动。
  const { sc, rand_n, target } = bind_ctx(rand);
  const mark2 = era.get(`mark:${target}:2`) || 0;

  if (game.event.犬射精或处刑口上 === 4) {
    // A：肉便器刑
    if (rand_n(4) === 0) {
      await era.printAndWait(`「肉便器……${sc()}已经成为奴隶的玩物了吗……」`);
    } else if (rand_n(3) === 0) {
      await era.printAndWait(`「呜……那种事……${sc()}不要……对不起……对不起……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「${sc()}……要被关在那种地方……一直……一直……」`);
    } else {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「如果能被原谅的话……${sc()}什么都愿意做……呜……」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「魔王大人……${sc()}会听话的……所以……请不要讨厌${sc()}……」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「呜……身体……已经有感觉了……${sc()}好脏……对不起……」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……${sc()}……不挣扎了……呜……」`);
    } else {
      await era.printAndWait(`「呜呜……为什么……${sc()}明明什么都没做错……」`);
    }
  } else if (game.event.犬射精或处刑口上 === 5) {
    // A：士兵化
    if (rand_n(4) === 0) {
      await era.printAndWait(`「${sc()}的意志已经……消失……了……」`);
    } else if (rand_n(3) === 0) {
      await era.printAndWait(`「不要……脑子里……${sc()}的东西……在一点点变淡……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「${sc()}……还是${sc()}吗……呜……回答不了……」`);
    } else {
      await era.printAndWait(`「谁来……告诉${sc()}……该怎么办才好……」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「魔王大人……趁${sc()}还记得……请让${sc()}最后再叫你一声……」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(
        `「命令……请给${sc()}命令……${sc()}已经不会自己想了……」`,
      );
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……是……${sc()}照做……照做就是了……呜……」`);
    } else {
      await era.printAndWait(`「呜……呜……${sc()}的脑袋……要坏掉了……」`);
    }
  } else if (game.event.犬射精或处刑口上 === 6) {
    // A：示众
    if (rand_n(4) === 0) {
      await era.printAndWait(`「呜呜……为什么……为什么要对我做这么残忍的事……」`);
    } else if (rand_n(3) === 0) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「大家都在看……${sc()}……${sc()}好想躲起来……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「对不起……对不起……${sc()}不该活着的……」`);
    } else {
      await era.printAndWait(`「请……请不要笑${sc()}……呜呜……」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「魔王大人……也在看吗……呜……那、${sc()}会努力的……」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「被看着……${sc()}的身体……呜呜……不要……」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……${sc()}、不躲了……呜……」`);
    } else {
      await era.printAndWait(`「别看我……求求你们……别看我……」`);
    }
  } else if (game.event.犬射精或处刑口上 === 7) {
    // A：消去记忆后释放
    if (rand_n(4) === 0) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「诶……？${sc()}……是谁……？呜……对不起……连名字都想不起来了……」`);
    } else if (rand_n(3) === 0) {
      await era.printAndWait(`「忘掉……？那样……${sc()}会连痛都记不得了吧……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「呜……可是……忘了的话……就不用再害怕了……」`);
    } else {
      await era.printAndWait(`「请……请至少……留下一点点什么……」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「如果忘了……${sc()}下次……还能再遇见魔王大人吗……」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「忘了之后……身体还会记得吗……呜……」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……忘了吧……${sc()}……不哭了……」`);
    } else {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「${sc()}……什么都……想不起来了……呜……」`);
    }
  }
}

// museum_koujo_k2
async function museum_koujo_k2(rand) {
  const { rand_n, sc } = bind_ctx(rand);

  if (game.event.博物馆口上 === 0) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「${sc()}石化了……？收藏品……？那是……什……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「石头……${sc()}变成石头了……手指、一根也动不了……呜……」`);
    } else {
      await era.printAndWait(`「大家都在看……${sc()}、连眼睛都闭不上……呜……」`);
    }
  } else if (game.event.博物馆口上 === 1) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「标本……${sc()}，明明还活着……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「被剖开的时候……${sc()}还活着……却要一直这样挂着……」`);
    } else {
      await era.printAndWait(`「不要用那种眼神看……${sc()}、会害羞得想死的……呜……」`);
    }
  } else if (game.event.博物馆口上 === 2) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「蜡……蜡像……被这样倒下来的话……${sc()}、会不能呼吸的……呜……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「蜡好烫……然后就一点都不烫了……${sc()}是不是已经……呜……」`);
    } else {
      await era.printAndWait(`「表情被定住了……${sc()}想哭、可是哭不出来……」`);
    }
  } else if (game.event.博物馆口上 === 3) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「那、那个……我已经照魔王大人吩咐的摆好了……接下来要做什么呀……？」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「不要摆成那种姿势……${sc()}的腰、被掰得好奇怪……呜……」`);
    } else {
      await era.printAndWait(`「大家都说${sc()}这样好看……可${sc()}、已经不能动了啊……」`);
    }
  } else if (game.event.博物馆口上 === 4) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「${sc()}的身体……不要……这样的……请变回去、变……回……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「关节……咔哒、咔哒的……${sc()}的手脚都被换掉了……呜……」`);
    } else {
      await era.printAndWait(`「被摆成什么样子、${sc()}都不知道……好可怕……」`);
    }
  } else if (game.event.博物馆口上 === 5) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「金属……${sc()}、要变成摆设了吗……好冷……呜……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「好冷……${sc()}的身体、冷得像铁一样……呜……」`);
    } else {
      await era.printAndWait(`「他们敲${sc()}的时候……${sc()}还听得见……好难为情……」`);
    }
  } else if (game.event.博物馆口上 === 6) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「好、好冷……${sc()}动不了了……魔王大人……好冷啊……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「里面好冷……${sc()}看得见外面……可是没人看得见${sc()}的脸……」`);
    } else {
      await era.printAndWait(`「玻璃上结霜了……${sc()}把脸贴上去取暖……呜……」`);
    }
  } else if (game.event.博物馆口上 === 7) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「闪闪的……${sc()}变成装饰品了……可是心里空空的……呜……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「这么亮……${sc()}连藏的地方都没有了……」`);
    } else {
      await era.printAndWait(`「摆在中间……${sc()}是不是很贵……会不会被卖掉……呜……」`);
    }
  } else if (game.event.博物馆口上 === 8) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「椅子……？${sc()}、要被人坐了吗……呜……请不要弄脏${sc()}……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「每天都有人坐上来……${sc()}、连对方是谁都不知道……」`);
    } else {
      await era.printAndWait(`「每天坐的人都不一样……${sc()}连对方是谁都不能问……」`);
    }
  } else if (game.event.博物馆口上 === 9) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「画……画像……${sc()}被挂在墙上了……呜……至少、别把脸画歪……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「画师让${sc()}别动……可是${sc()}早就动不了了……」`);
    } else {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「挂在墙上……往后大家只记得${sc()}这个表情了……」`);
    }
  }
}

// banishment_koujo_k2
async function banishment_koujo_k2(rand) {
  const { rand_n, target, target_name, sc } = bind_ctx(rand);

  // 【D 批】流放口上：76 淫乱 / 85 爱慕 / 兜底 三档，各档内 2-3 支变体，
  // 原句固定在兜底支的第一支。腔调不变：先发抖、再讨饶、最后一句是真的。

  if (game.event.流放口上 === 0) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「呜呜……没有力量了……那就只能靠这副身子，让魔王大人满意了吧……？」`);
      } else {
        await era.printAndWait(`「力量没了……可是${sc()}的身体还是热的……求你，继续用我吧……」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「全被夺走了……${sc()}的一切都没了……连能为魔王大人做的事也没有了……」`);
      } else {
        await era.printAndWait(`「没有力量的话……${sc()}就没有资格待在你身边了吧……呜……」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「那种……力量被夺走的话……${sc()}该如何继续生存下去……啊啊……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「啊……啊……${sc()}的膝盖……在抖……站不住了……」`);
      } else {
        await era.printAndWait(`「不要……不要拿走……${sc()}只剩这个了……呜呜……」`);
      }
    }
    await era.printAndWait(`封印刚一落下，${target_name}便腿软跪坐在地，两只手死死撑着地面才没栽倒。`);
  } else if (game.event.流放口上 === 1) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「男人的身体……呜……那样的话，${sc()}就能更用力地抱住魔王大人了吧……？」`);
      } else {
        await era.printAndWait(`「就算变成男人……${sc()}还是会想要你的……呜……这样是不是很奇怪……」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「不要……那样${sc()}就再也不能怀上你的孩子了啊……呜……」`);
      } else {
        await era.printAndWait(`「${sc()}只想做女人……只想做魔王大人的女人啊……呜呜……」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「男人……？${sc()}、要变成男人了……？呜……那样的话、魔王大人就……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「胸……在变硬……呜……不要……不要碰那里……」`);
      } else {
        await era.printAndWait(`「声音……变了……${sc()}的声音……不是${sc()}的了……」`);
      }
    }
    await era.printAndWait(`${target_name}抱着自己的肩膀，缩成了一团。`);
  } else if (game.event.流放口上 === 2) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「忘掉也好……呜……那到时候，请魔王大人再手把手教${sc()}一遍吧……」`);
      } else {
        await era.printAndWait(`「记忆没了……身体还记得……${sc()}的腰，记得你的形状……」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「不要拿走……${sc()}脑子里记得的只有你了啊……呜……」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「忘了的话……${sc()}就什么都没有了……求求你……」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「记忆……？${sc()}的记忆……呜……那样的话、连魔王大人都会忘掉的……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「${sc()}的名字……至少名字……让${sc()}记住吧……」`);
      } else {
        await era.printAndWait(`「啊啊……在消失……${sc()}的记忆……在变白……」`);
      }
    }
    await era.printAndWait(`她的眼神空了一下，像被人从里面吹灭了一盏灯。`);
  } else if (game.event.流放口上 === 3) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「变成小猫的话……呜……${sc()}就能一直蹭在你脚边撒娇了……」`);
      } else {
        await era.printAndWait(`「变成猫……那${sc()}就一直叫着，求魔王大人抱抱我……喵……」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「不要……${sc()}还想用人的声音，小声叫你的名字……」`);
      } else {
        await era.printAndWait(`「变成动物的话……${sc()}就再也不能说对不起了……呜……」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「猫……？${sc()}、要变成猫了……呜……那样连道歉都说不出来了……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「手……变成爪子了……呜……${sc()}的指甲……」`);
      } else {
        await era.printAndWait(`「${sc()}的耳朵……动了……不要看……好羞……」`);
      }
    }
    await era.printAndWait(`她缩到了地上，最后抬头看了一眼，眼睛里已经有点不像人了。`);
  } else if (game.event.流放口上 === 4) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「要回去的话……呜……${sc()}也只能带着这副早就属于你的身子回去了……」`);
      } else {
        await era.printAndWait(`「以前的家里……呜……应该也有留给魔王大人的位置……吧……」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「不要……${sc()}不想回去……回去了就再也见不到你了……！」`);
      } else {
        await era.printAndWait(`「那种日子……${sc()}已经不会过了……也不会想过了……」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「回到……以前的家……？呜……${sc()}、已经回不去了……那种日子、回不去了……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「那个家……呜……${sc()}走的时候……还说过一定会回去的……」`);
      } else {
        await era.printAndWait(`「对不起……${sc()}要回去了……魔王大人，你要保重啊……呜呜……」`);
      }
    }
    await era.printAndWait(`她一边哭一边往外走，走到门口还是停了一下。`);
  }
}

// public_exucution_koujo_k2
async function public_exucution_koujo_k2(rand) {
  bind_ctx(rand);

  if (game.event.公开处刑口上 === 0) {
    await era.printAndWait(
      `「好多人围着……救命、要死掉了……呜啊，小穴被这么多人轮流顶，真的要坏掉了！」`,
    );
  } else if (game.event.公开处刑口上 === 1) {
    await era.printAndWait(`「呜……比起现在这样当众受辱，早知道当初还不如死在战场上呢……」`);
  } else if (game.event.公开处刑口上 === 2) {
    await era.printAndWait(`「连、连灵魂都要被捏碎……呜……到最后、连一点碎片都不剩了……」`);
  }
}

// grotesque_koujo_k2
async function grotesque_koujo_k2(rand) {
  bind_ctx(rand);

  if (game.event.猎奇处刑口上 === 0) {
    await era.printAndWait('');
  } else if (game.event.猎奇处刑口上 === 1) {
    await era.printAndWait('');
  } else if (game.event.猎奇处刑口上 === 2) {
    await era.printAndWait('');
  } else if (game.event.猎奇处刑口上 === 3) {
    await era.printAndWait('');
  } else if (game.event.猎奇处刑口上 === 4) {
    await era.printAndWait('');
  } else if (game.event.猎奇处刑口上 === 5) {
    await era.printAndWait('');
  } else if (game.event.猎奇处刑口上 === 6) {
    await era.printAndWait('');
  }
}

// enterenemy_koujo_k2
async function enterenemy_koujo_k2(rand) {
  const { target, sc } = bind_ctx(rand);

  if (
    era.get(`talent:${target}:21`) === 1 ||
    era.get(`talent:${target}:22`) === 1
  ) {
    await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……呜，里面黑漆漆的，我不太想进去……」`);
  } else if (
    era.get(`talent:${target}:11`) === 1 ||
    era.get(`talent:${target}:12`) === 1 ||
    era.get(`talent:${target}:15`) === 1 ||
    era.get(`talent:${target}:30`) === 1 ||
    era.get(`talent:${target}:34`) === 1
  ) {
    await era.printAndWait(`「别抖、别抖……${sc()}一定会没事的……」`);
  } else if (
    era.get(`talent:${target}:10`) === 1 ||
    era.get(`talent:${target}:26`) === 1
  ) {
    await era.printAndWait(`「好可怕……${sc()}真的非进去不可吗……」`);
  } else {
    await era.printAndWait(`「呼……没关系的，${sc()}一定会平安回来的……！」`);
  }
}

// gohoubi_request_koujo_k2
async function gohoubi_request_koujo_k2(rand) {
  const { target, sc } = bind_ctx(rand);

  if (era.get(`cflag:${target}:504`) === 0) {
    await era.printAndWait(`「那、那个……如果能平安回来，给我一点零花钱就好了……」`);
  } else if (
    era.get(`cflag:${target}:504`) === 1 ||
    era.get(`cflag:${target}:504`) === 2 ||
    era.get(`cflag:${target}:504`) === 3
  ) {
    // 同一行输出：无后缀 PRINTFORM/PRINT 连续
    // 不换行，末行 PRINTFORMW 才收行。兽名三档的条件提到
    // 语句外当取值、文本留在输出语句里（#625）
    const beast_word =
      era.get(`cflag:${target}:504`) === 1
        ? '狗'
        : era.get(`cflag:${target}:504`) === 2
          ? '猪'
          : '马';
    await era.printAndWait(
      `「那、那个……赢了回来的话……能让` + beast_word + `来陪我……做那种事吗……好丢脸……」`,
    );
  } else if (era.get(`cflag:${target}:504`) === 4) {
    await era.printAndWait(`「如果我活着赢回来了……魔王大人可以亲亲我吗……一下就好……」`);
  } else if (era.get(`cflag:${target}:504`) === 5) {
    await era.printAndWait(`「如果赢回来了……魔王大人要好好抱紧${sc()}，和我做一次哦……」`);
  } else if (era.get(`cflag:${target}:504`) === 6) {
    await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「那、那个……作为奖赏……请射很多很多精液喂饱我吧……呜……」`);
  } else if (era.get(`cflag:${target}:504`) === 7) {
    await era.printAndWait(`「赢了的话……我、我想试试被好多人一起围着欺负……对不起，说出这么羞的话……」`);
  } else if (era.get(`cflag:${target}:504`) === 8) {
    await era.printAndWait(`「只要能喝到魔王大人的尿……胆小的${sc()}也会拼命赢回来的！」`);
  } else if (era.get(`cflag:${target}:504`) === 9) {
    await era.printAndWait(`「那、那个……奖赏的话……能不能让我去欺负一下新来的孩子……」`);
  }
}

// gohoubi_after_koujo_k2
async function gohoubi_after_koujo_k2(cid, choice, rand) {
  const { sc } = bind_ctx(rand);

  if (choice === 0) {
    await era.printAndWait(`「呜……对不起，我知道了……」`);
    return 0;
  } else if (choice === 1) {
    await era.printAndWait(`「谢、谢谢魔王大人……那我就不客气地收下了……」`);
    return 0;
  } else if (choice === 2) {
    if (era.get(`cflag:${cid}:504`) === 0) {
      await era.printAndWait(`「哇……给我这么多吗？谢、谢谢魔王大人！」`);
    } else if (era.get(`cflag:${cid}:504`) === 1) {
      if (era.get(`talent:${cid}:0`) === 1) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「呜啊……好羞人……可是被狗狗顶在后面，真的好舒服……对不起……」`);
      } else {
        await era.printAndWait(`「呜啊……狗狗又热又粗……我居然越来越喜欢这个了……好丢脸……」`);
      }
    } else if (era.get(`cflag:${cid}:504`) === 2) {
      if (era.get(`talent:${cid}:0`) === 1) {
        await era.printAndWait(`「呜啊……猪的味道好冲，后面撑得满满的……可是好舒服，停不下来……」`);
      } else {
        await era.printAndWait(`「呜啊……被猪压着顶得喘不过气……我这种人居然觉得好舒服……」`);
      }
    } else if (era.get(`cflag:${cid}:504`) === 3) {
      if (era.get(`talent:${cid}:0`) === 1) {
        await era.printAndWait(`「呜啊……那么粗的东西顶进后面……快撑坏了，却舒服得直发抖……」`);
      } else {
        await era.printAndWait(`「呜啊……肚子里全被马的东西顶满了……好吓人又好舒服……」`);
      }
    } else if (era.get(`cflag:${cid}:504`) === 4) {
      await era.printAndWait(`「唔嗯……嘴唇软软的……魔王大人，还能再多亲我几下吗……${heart(1)}」`);
    } else if (era.get(`cflag:${cid}:504`) === 5) {
      if (era.get(`abl:${cid}:2`) > era.get(`abl:${cid}:3`)) {
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「魔王大人……求你快点插进${sc()}的小穴吧，把我弄得哭出来也没关系……」`,
        );
      } else {
        await era.printAndWait(
          `「魔王大人……求你快点顶进${sc()}的后面吧，就算痛到哭我也会乖乖夹紧的……」`,
        );
      }
    } else if (era.get(`cflag:${cid}:504`) === 6) {
      await era.printAndWait(`「唔咕……又热又浓的精液……魔王大人，求你再多射一点给我……」`);
    } else if (era.get(`cflag:${cid}:504`) === 7) {
      if (era.get(`talent:${cid}:0`) === 1) {
        await era.printAndWait(`「呜啊……被这么多人围着填满……好羞人，可身子软得停不下来……${heart(1)}」`);
      } else {
        await era.printAndWait(`「呜啊……前面后面全被塞满了……这么不知羞耻的我，已经回不去了……${heart(1)}」`);
      }
    } else if (era.get(`cflag:${cid}:504`) === 8) {
      await era.printAndWait(`「唔咕……魔王大人的尿又烫又腥……我全喝下去了，好开心……」`);
    } else if (era.get(`cflag:${cid}:504`) === 9) {
      if (era.get(`abl:${cid}:2`) > era.get(`abl:${cid}:3`)) {
        await era.printAndWait(`「呜……吓、吓到你了吗？对不起……可是欺负别人的感觉，原来这么让人心跳加速啊……」`);
      } else {
        await era.printAndWait(`「呜……${sc()}其实早就馋得不行了……别怕，我会尽量轻一点的……」`);
      }
    } else {
      // 空 ELSE（无台词）
    }
  }
}

// osioski_koujo_k2
async function osioki_koujo_k2(cid, choice, rand) {
  const { sc } = bind_ctx(rand);

  if (choice === 0) {
    await era.printAndWait(`「谢、谢谢魔王大人饶过我……下次我一定不敢了……」`);
  } else if (choice === 1) {
    if (era.get(`abl:${cid}:21`) >= 3) {
      await era.printAndWait(`「呜啊……！麻麻的好可怕，可我居然觉得好舒服……别停，再电我一下！」`);
    } else {
      await era.printAndWait(`「呀啊……！好痛、浑身发麻……对不起，别再电我了！」`);
    }
  } else if (choice === 2) {
    if (era.get(`abl:${cid}:17`) >= 4) {
      await era.printAndWait(
        `「呜……被这么多人光着身子盯着看，羞得腿都在抖${heart(1)}可下面却湿得一塌糊涂……${heart(1)}」`,
      );
    } else {
      await era.printAndWait(`「呜呜……不要看……求求你们别盯着我看了，好丢脸……」`);
    }
  } else if (choice === 3) {
    if (era.get(`abl:${cid}:17`) >= 6) {
      await era.printAndWait(
        `「呜啊……在受罚的时候还忍不住自己摸下面，我果然是个没救的大变态……好羞人……${heart(1)}」`,
      );
    } else {
      await era.printAndWait(`「呜呜……${sc()}才不是变态……别逼我在这里摸那里，我做不到……」`);
    }
  } else if (choice === 4) {
    if (era.get(`abl:${cid}:21`) >= 3) {
      await era.printAndWait(`「呜啊……！又痛又烫……魔王大人，求你再狠狠抽我几鞭子吧！」`);
    } else {
      await era.printAndWait(`「对不起！我错了！好痛，别再打了！」`);
    }
  } else if (choice === 5) {
    if (
      era.get(`talent:${cid}:88`) === 1 ||
      era.get(`talent:${cid}:76`) === 1
    ) {
      await era.printAndWait(`「唔咕……明明是惩罚，可魔王大人的尿喝下去身子好热……我全吞掉了……」`);
    } else {
      await era.printAndWait(`「呜呕……好苦好呛人……别捏我的鼻子……呜呜……」`);
    }
  } else if (choice === 6) {
    await era.printAndWait(`「呜……又要我去扫厕所吗……我会乖乖擦干净的……」`);
  } else if (choice === 7) {
    await era.printAndWait(`「呜……肚子饿得咕咕叫……今天真的没有饭吃了吗……」`);
  } else if (choice === 8) {
    await era.printAndWait(
      `${maybe_opener('lashes', target, 0.15)}「魔王大人……不管多过分的惩罚我都认！求你别冷落我，快来狠狠侵犯我吧！」`,
    );
  } else if (choice === 9) {
    await era.printAndWait(`「呜……对不起，这次真的是我做错了……」`);
  }
}

// gobi_koujo_k2（ARG:0）
function gobi_koujo_k2(arg_0, rand) {
  const { rand_n } = bind_ctx(rand);

  if (arg_0 === 1) {
    return `呜……`;
  } else if (arg_0 === 2) {
    return `呀……！`;
  } else if (arg_0 === 3) {
    return `啊……`;
  } else if (arg_0 === 4) {
    return `呜啊……`;
  } else if (arg_0 === 5) {
    return `呼……唔。`;
  } else {
    if (rand_n(3) === 0) {
      return `唔……`;
    } else if (rand_n(2) === 0) {
      return `那个……`;
    } else {
      return `对不起……`;
    }
  }
}

on('EVENTTRAIN', eventtrain_k2);
on('EVENTEND', eventend_k2);

// 口上族接入：本文件每个**有分发路径**的真身都要在下面登记一处；漏一处 =
// 玩家侧看到占位行或不响。文件内直调的真身不在此列（COLOSSEUM_KOJO_2 由 COM
// 头部检查直调；DOG_KOJO_2 有真身但检查静默跳过，见文件头）。范围与接入由
// test/kojo-register-coverage.test.js 的「有本体必有 register」契约锁守。
kojo_message_com_family.register(2, kojo_message_com_2);
kojo_append_after_family.register(2, kojo_append_after_2);
kojo_message_palamcng_family.register(2, kojo_message_palamcng_2);
kojo_message_markcng_family.register(2, kojo_message_markcng_2);
self_kojo_family.register(2, self_kojo_k2);
gohoubi_after_koujo_family.register(2, gohoubi_after_koujo_k2);
osioski_koujo_family.register(2, osioki_koujo_k2);
ryouzyoku_kojo_family.register(2, dungeon_ryouzyoku_k2);
ryouzyoku_after_kojo_family.register(2, dungeon_ryouzyoku_after_k2);
benki_koujo_family.register(2, benki_koujo_k2);
dungeon_victory_family.register(2, dungeon_victory_k2);
dungeon_attack_family.register(2, dungeon_attack_k2);
ntr_koujo_family.register(2, ntr_koujo_k2);
museum_koujo_family.register(2, museum_koujo_k2);
exucution_koujo_family.register(2, exucution_koujo_k2);
banishment_koujo_family.register(2, banishment_koujo_k2);
public_exucution_koujo_family.register(2, public_exucution_koujo_k2);
grotesque_koujo_family.register(2, grotesque_koujo_k2);
enterenemy_koujo_family.register(2, enterenemy_koujo_k2);
gohoubi_request_koujo_family.register(2, gohoubi_request_koujo_k2);
gobi_koujo_family.register(2, gobi_koujo_k2);

module.exports = {
  kojo_message_com_2,
  dog_kojo_2,
  colosseum_kojo_2,
  k2_kojo2,
  self_kojo_k2,
  kojo_message_palamcng_2,
  kojo_message_markcng_2,
  benki_koujo_k2,
  dungeon_ryouzyoku_k2,
  dungeon_ryouzyoku_after_k2,
  dungeon_victory_k2,
  dungeon_attack_k2,
  ntr_koujo_k2,
  exucution_koujo_k2,
  museum_koujo_k2,
  banishment_koujo_k2,
  public_exucution_koujo_k2,
  grotesque_koujo_k2,
  enterenemy_koujo_k2,
  gohoubi_request_koujo_k2,
  gohoubi_after_koujo_k2,
  osioki_koujo_k2,
  gobi_koujo_k2,
};
