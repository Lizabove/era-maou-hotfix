/* eslint-disable no-irregular-whitespace, no-dupe-else-if */
/**
 * @file 知的（博士型）口上 K12：存在标志一对 + EVENTTRAIN 主体 + k12_kojo2 +
 *       EVENTEND（issue #243，J33）。
 *
 * == 头部检查（KOJO_MESSAGE_COM_12，与 K3/K10 顺序不同） ==
 *
 * 助手跳过检查整行被注释（`;SIF ASSI > 0 && ASSIPLAY`），按原样不启用——
 * 与 K10 的 ASSI 检查不同，K12 助手调教不跳过、出台词。
 * 实际生效检查：① TEQUIP:45 口塞（SELECTCOM!=45）→ 跳过；
 * ② TFLAG:899 失神 → 跳过；③ TEQUIP:89 → DOG_KOJO_12 真身；④ TEQUIP:55
 * → COLOSSEUM_KOJO_12 真身。DOG_KOJO_12/COLOSSEUM_KOJO_12 是本文件内
 * 本地函数（K3 dog_kojo_3/colosseum_kojo_3 同构先例），不进 family。
 * 无 TALENT:9 崩坏检查、无 TEQUIP:90 检查（实测如此）。
 *
 * == 状态机（CFLAG:301 起，K3/K10 同款惯例） ==
 *
 * 每条指令一个 CFLAG 计数器状态机，FLAG:7 == 2（默认）时上限旁路、每次
 * 都出声；FLAG:7 == 1 时逐阶段推进。14-18 号指令有整段模板残骸
 * （全注释），属未填写的模板骨架、非活代码，不实现（K11
 * SELECTCOM 17 同款判定）。爱抚等带怀孕分支（TALENT:153 && CFLAG:111==0）
 * 的指令保留怀孕分支判断。
 *
 * == 空台词槽 ==
 *
 * MUSEUM_KOUJO_K12（TFLAG:500 分档）、GROTESQUE_KOUJO_K12（TFLAG:530
 * 分档）等空 PRINTFORMW 台词槽未填写，保持空输出；死斗场
 * COLOSSEUM_KOJO_12 同构保留空档。
 *
 * == 跨文件调用 ==
 *
 * SELL_MATURO_K0（成熟出售口上，随 #338 接通真身，K1/K3/K4/K6/
 * K9/K10 同款）直接调用；BENKI_PLAYER_NAME（四处，真身
 * ere/system/train/benki.js 的 benki_player_name()，延迟 require 防
 * 顶层漏装遮蔽，K3 的延迟 require 同款先例）。四处的前缀行是 PRINTFORMW
 * （自带换行与等待），名字与后文属新的一行，故拆成两条输出（#599）。
 */
'use strict';
const { maybe_opener } = require('#/kojo/openers');
const target = { lazy: true };

const era = require('#/era-electron');
const { is_assiplay, player_rod_mode, target_is_male } = require('#/kojo/player-anatomy');
const { sell_maturo_k0 } = require('#/system/stronghold/sell-maturo');
const { on, TIER } = require('#/system/event/registry');
const era_flag = require('#/era-utils/era-flag');
const { PALAMLV } = require('#/era-utils/palam-level');
const { heart, self_call, allow_legacy_resist_first, mark_first_played, has_body_gap } = require('#/kojo/kojo-text');
// 本项目新增 play（COM136–159）的 K12（智慧）专属口上。见该模块文件头。
const { kojo_newplay_12 } = require('#/kojo/kojo-newplay-k12');
const { kojo_thicken_12, kojo_append_after_12 } = require('#/kojo/kojo-k12-thicken');
const { piercing_state } = require('#/system/train/piercing-state');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const { chara_callname } = require('#/utils/callname-utils');
const {
  kojo_message_com_family,
  kojo_append_after_family,
  kojo_message_palamcng_family,
  kojo_message_markcng_family,
  self_kojo_family,
  dungeon_victory_family,
  dungeon_attack_family,
  exucution_koujo_family,
  museum_koujo_family,
  banishment_koujo_family,
  public_exucution_koujo_family,
  grotesque_koujo_family,
  enterenemy_koujo_family,
  gobi_koujo_family,
  ntr_koujo_family,
  benki_koujo_family,
} = require('#/kojo/kojo-system');
const {
  ryouzyoku_kojo_family,
  ryouzyoku_after_kojo_family,
} = require('#/kojo/kojo-dungeon-ravish');
const {
  gohoubi_after_koujo_family,
  osioski_koujo_family,
  gohoubi_request_koujo_family,
} = require('#/kojo/kojo-dungeon-after');

// EVENTTRAIN #PRI 档：存在标志 + 总开关补 0
on(
  'EVENTTRAIN',
  () => {
    game.kojo.口上存在_12 = 1; // FLAG:112 = 1（K12 口上存在标志）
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
    game.kojo.口上存在_12 = 0;
  },
  TIER.LATER,
);
/**
 * EVENTTRAIN NORMAL 档：调教开始时的口上。头部检查：
 * FLAG:7 <= 0 跳过、TALENT:172 != 1 跳过；此后按 CFLAG:201 状态机推进：
 * 初调教（0，人狼分档）→ NTR 再捕获（>=1 && CFLAG:650==1）→ 屈服刻印
 * Lv1/2/3（各一次）→ 淫乱 → 爱慕 → 助手分支（ASSI<0 或无专属口上 →
 * CALL K12_KOJO2，真身 k12_kojo2）。
 */
on('EVENTTRAIN', async () => {
  const target = era_flag.target;
  if ((era.get(`ex_talent:${target}:2`) || 0) !== 0) return 0;
  if (((era.get(`talent:${target}:220`) || 0) !== 0 || (target >= 201 && target <= 210) || target === 100) && (era.get(`ex_talent:${target}:2`) || 0) === 0) return 0;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%

  if (game.kojo.口上开关 <= 0) {
    return 0;
  }
  if (era.get(`talent:${target}:172`) != 1) {
    return 0;
  }

  if ((era.get(`cflag:${target}:9387`) || 0) > 0) {
    if (chara(target).kojo.初调教 == 0) chara(target).kojo.初调教 = 1;
    return 0;
  }
  if (chara(target).kojo.初调教 == 0) {
    era.drawLine();

    if (era.get(`talent:${target}:种族`) == 2) {
      // 人狼
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「就破例夸你一句吧。这股力量确实超出了${sc()}的预估。」`);
      await era.printAndWait(
        `「不过还是白费力气哦。${sc()}身为高傲的人狼，论头脑也是顶尖的……」`,
      );
      await era.printAndWait(
        `${target_name}扬着下巴摆出游刃有余的架势，毛茸茸的耳朵却因为紧张而耷拉了下来。`,
      );
    } else {
      await era.printAndWait(`「看来单论身手，你确实比${sc()}强上一截呢。」`);
      await era.printAndWait(
        `「可惜${sc()}受过专门的抗审讯训练。不管你使出什么花招，对我都没用。」`,
      );
      await era.printAndWait(`${target_name}故意板起脸端着架子，尾音却还是忍不住发虚。`);
    }
    // CFLAG:201 = 1
    chara(target).kojo.初调教 = 1;
    return 1;
  } else if (
    chara(target).kojo.初调教 >= 1 &&
    chara(target).kojo.NTR再捕获 == 1
  ) {
    if (era.get(`talent:${target}:85`) || era.get(`talent:${target}:76`)) {
      era.drawLine();
      await era.printAndWait(
        `「好吧，是我不对……确实和别的男人做过活塞运动，这点我认账。」`,
      );
      await era.printAndWait(
        `「不过从生物学角度讲这根本算不上大事，纯粹是情绪问题而已。你就大人有大量，原谅我嘛。」`,
      );
      await era.printAndWait(`${target_name}缩着脖子低声狡辩，还不忘偷偷瞄你的脸色。`);
      // NTRスイッチ解除
      chara(target).kojo.NTR再捕获 = 0;
    } else {
      era.drawLine();
      await era.printAndWait(`「又栽在你手里了……${sc()}最近的运气可真够背的。」`);
      await era.printAndWait(
        `「打算接着拿我做调教实验，还是干脆当肉便器打发？随你便吧。」`,
      );
      await era.printAndWait(`${target_name}抱起手臂，眼神发冷地盯着你。`);
      // NTRスイッチ解除
      chara(target).kojo.NTR再捕获 = 0;
    }
    return 1;
  } else if (
    chara(target).kojo.初调教 < 2 &&
    era.get(`mark:${target}:2`) == 1
  ) {
    era.drawLine();
    await era.printAndWait(`「怪了……你的实操水准，好像比文献记载的还要高出不少嘛。」`);
    // CFLAG:201 = 2
    chara(target).kojo.初调教 = 2;
    return 1;
  } else if (
    chara(target).kojo.初调教 < 3 &&
    era.get(`mark:${target}:2`) == 2
  ) {
    era.drawLine();
    await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「你究竟是什么来头……竟然能把${sc()}逼到这个份上……」`);
    // CFLAG:201 = 3
    chara(target).kojo.初调教 = 3;
    return 1;
  } else if (
    chara(target).kojo.初调教 < 4 &&
    era.get(`mark:${target}:2`) == 3 &&
    ((era.get(`talent:${target}:85`) || 0) == 0)
  ) {
    era.drawLine();
    await era.printAndWait(
      `「怎么可能……这种生理反应，不管翻哪本资料还是实验记录都没见过啊！」`,
    );
    // CFLAG:201 = 4
    chara(target).kojo.初调教 = 4;
    return 1;
  } else if (
    chara(target).kojo.初调教 < 5 &&
    era.get(`talent:${target}:76`) == 1 &&
    ((era.get(`talent:${target}:85`) || 0) == 0)
  ) {
    era.drawLine();
    await era.printAndWait(
      `「世上居然还有这么迷人的未知领域……拜托你了，让${sc()}继续深入研究下去吧！」`,
    );
    await era.printAndWait(
      `「${sc()}这具身体到底能被开发到多淫荡的程度，光是想想就兴奋得睡不着觉了！」`,
    );
    await era.printAndWait(`${target_name}嘴角挂着晶亮的涎水，迫不及待地扭着腰蹭上你的腿侧。`);
    await era.printAndWait(`她满脑子都装满了对淫魔学说的执念，只想着立刻投入实战开发。`);
    // CFLAG:201 = 5
    chara(target).kojo.初调教 = 5;
    return 1;
  } else if (
    chara(target).kojo.初调教 < 6 &&
    era.get(`talent:${target}:85`) == 1
  ) {
    era.drawLine();
    await era.printAndWait(
      `「原来魔界藏着这么多惊人的未知领域……拜托了！让我留在你身边一起做研究吧！」`,
    );
    await era.printAndWait(
      `「魔界的动植物、禁忌魔法，还有你身上的一切……全都是书本里找不到的宝藏啊。」`,
    );
    await era.printAndWait(
      `一进房间，${target_name}便埋头在随身笔记上奋笔疾书。`,
    );
    await era.printAndWait(`她显然已经彻底迷上了魔界禁忌学问，连眼睛都在发亮。`);
    // CFLAG:201 = 6
    chara(target).kojo.初调教 = 6;
    return 1;
  } else if (era_flag.assi < 0) {
    await k12_kojo2(); // CALL K12_KOJO2
  } else {
    await k12_kojo2(); // CALL K12_KOJO2（无专属助手口上，二回目以降）
  }
});

/**
 * k12_kojo2：二回目以降的调教开始口上。按反抗刻印 Lv3 /
 * 屈服刻印 Lv0-3（爱/淫乱无）/ 淫乱 / 爱慕（淫乱与爱慕各含 RAND 三选一
 * + 人狼分档）取首个命中。
 * @param {(n: number) => number} [rand] RAND:N 的随机源（缺省均匀随机）
 * @returns {Promise<number>} 0/1（调用方不读返回值，K3/K10 同款）
 */
async function k12_kojo2(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%

  if (era.get(`mark:${target}:3`) == 3 && game.kojo.口上开关 == 2) {
    era.drawLine();
    await era.printAndWait(`「别在我眼前晃来晃去……看见你就烦。」`);
    return 1;
  } else if (era.get(`mark:${target}:2`) == 0 && game.kojo.口上开关 == 2) {
    era.drawLine();
    await era.printAndWait(
      `「按${sc()}的推算，就算凭你的本事，也不可能让${sc()}低头的。」`,
    );
    return 1;
  } else if (era.get(`mark:${target}:2`) == 1 && game.kojo.口上开关 == 2) {
    era.drawLine();
    await era.printAndWait(`「不管你准备了什么手段，全都在我的计算之内！」`);
    return 1;
  } else if (era.get(`mark:${target}:2`) == 2 && game.kojo.口上开关 == 2) {
    era.drawLine();
    await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔、太卑鄙了吧……居然拿这种招数对付${sc()}……」`);
    return 1;
  } else if (
    era.get(`mark:${target}:2`) == 3 &&
    ((era.get(`talent:${target}:85`) || 0) == 0) &&
    ((era.get(`talent:${target}:76`) || 0) == 0) &&
    game.kojo.口上开关 == 2
  ) {
    era.drawLine();
    await era.printAndWait(`「行了行了，我按你说的做就是……这次算${sc()}输了。」`);
    return 1;
  } else if (era.get(`talent:${target}:76`) == 1 && game.kojo.口上开关 == 2) {
    era.drawLine();

    if (rand_n(3) == 0) {
      await era.printAndWait(`「今天打算验证哪种玩法？快开始吧，我都等不及了♪」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「再好好开发一下${sc()}的身体嘛，目前的样本量还远远不够呢。」`);
    } else {
      await era.printAndWait(
        `「一想到今天又能做敏感度开发实验，我就按捺不住了，真想把阈值再往上推一截啊。」`,
      );
    }
    if (era.get(`talent:${target}:种族`) == 2) {
      // 人狼
      await era.printAndWait(
        `${target_name}像条热坏了的猎犬一样吐着舌头，呼吸急促地迎了上来。`,
      );
    } else {
      await era.printAndWait(
        `${target_name}利落地放下手里的资料，从书桌旁起身迎了过来。`,
      );
    }
    return 1;
  } else if (era.get(`talent:${target}:85`) == 1 && game.kojo.口上开关 == 2) {
    era.drawLine();

    if (rand_n(3) == 0) {
      await era.printAndWait(
        `「呵，你来得正好……我刚钻研禁忌典籍钻研得有点头晕呢。」`,
      );
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「今天的研究进度超前了不少哦。不打算夸夸我吗？」`);
    } else {
      await era.printAndWait(
        `「哎呀，已经到中场休息时间了？饶了我吧，跟你待一块儿明明比做实验还耗体力。」`,
      );
    }
    if (era.get(`talent:${target}:种族`) == 2) {
      // 人狼
      await era.printAndWait(
        `${target_name}身后毛茸茸的尾巴快摇出了残影，欢快地迎上前去。`,
      );
    } else {
      await era.printAndWait(
        `${target_name}利落地放下手里的资料，从书桌旁起身迎了过来。`,
      );
    }
    return 1;
  }
  return 0;
}

/**
 * EVENTEND NORMAL 档：调教结束时的口上。死亡跳过（BASE:0<=0），
 * 随后按反抗刻印 Lv3 / 屈服刻印 Lv0-3（爱无）/ 淫乱（体力 500 上下）/
 * 爱慕（体力 500 上下）取首个命中。
 */
on('EVENTEND', async () => {
  const target = era_flag.target;
  if ((era.get(`ex_talent:${target}:2`) || 0) !== 0) return 0;
  if (((era.get(`talent:${target}:220`) || 0) !== 0 || (target >= 201 && target <= 210) || target === 100) && (era.get(`ex_talent:${target}:2`) || 0) === 0) return 0;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%

  if (game.kojo.口上开关 <= 0) {
    return 0;
  }
  if (era.get(`talent:${target}:172`) != 1) {
    return 0;
  }

  if (era.get(`base:${target}:0`) <= 0) {
    return 0;
  }

  if (era.get(`mark:${target}:3`) == 3 && ((era.get(`talent:${target}:85`) || 0) == 0)) {
    era.drawLine();
    await era.printAndWait(`「真是浪费时间的无聊把戏。」`);
    return 1;
  } else if (
    ((era.get(`mark:${target}:2`) || 0) <= 1) &&
    ((era.get(`talent:${target}:85`) || 0) == 0)
  ) {
    era.drawLine();
    await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「这就收工了？这种程度的刺激，完全在我的预料之内嘛。」`);
    return 1;
  } else if (
    era.get(`mark:${target}:2`) == 2 &&
    ((era.get(`talent:${target}:85`) || 0) == 0)
  ) {
    era.drawLine();
    await era.printAndWait(`「原来如此，反应曲线确实和资料里写的一样……不过还真是累人啊。」`);
    return 1;
  } else if (
    era.get(`mark:${target}:2`) == 3 &&
    ((era.get(`talent:${target}:85`) || 0) == 0)
  ) {
    era.drawLine();
    await era.printAndWait(`「终于结束了……你的精力还真是充沛得吓人。」`);
    return 1;
  } else if (
    era.get(`talent:${target}:76`) == 1 &&
    era.get(`base:${target}:0`) >= 500
  ) {
    era.drawLine();
    await era.printAndWait(`「怎么才到这儿就停手了？快再多开发开发${sc()}这具淫乱的身体嘛。」`);
    if (era.get(`talent:${target}:种族`) == 2) {
      // 人狼
      await era.printAndWait(
        `${target_name}毛茸茸的耳朵不满地竖了起来，一脸没吃饱的委屈模样。`,
      );
    } else {
      await era.printAndWait(`${target_name}鼓起腮帮子，满脸写着意犹未尽。`);
    }
    return 1;
  } else if (
    era.get(`talent:${target}:76`) == 1 &&
    ((era.get(`base:${target}:0`) || 0) <= 500)
  ) {
    era.drawLine();
    await era.printAndWait(
      `「${sc()}这具身体的耐久极限……差不多就在这里了吧。呼、呼……实验数据很充实呢。」`,
    );
    if (era.get(`talent:${target}:种族`) == 2) {
      // 人狼
      await era.printAndWait(`${target_name}像条跑累了的犬科动物一样吐出舌头，胸口剧烈起伏地喘着气。`);
    } else {
      await era.printAndWait(`${target_name}大字型摊倒在床上，胸口起伏不定，大口大口地喘着粗气。`);
    }
    return 1;
  } else if (
    era.get(`talent:${target}:85`) == 1 &&
    era.get(`base:${target}:0`) >= 500
  ) {
    era.drawLine();
    await era.printAndWait(`「哎呀，今天的课题就到这里吧。跟你偷闲幽会的感觉，比我想的还要痛快呢。」`);
    if (era.get(`talent:${target}:种族`) == 2) {
      // 人狼
      await era.printAndWait(
        `转过身去的${target_name}嘴上淡定，毛茸茸的尾巴却愉悦地左右晃个不停。`,
      );
    } else {
      await era.printAndWait(
        `${target_name}连衣服都懒得整理，就这么衣衫不整地坐回书桌前，继续翻起魔界典籍。`,
      );
    }
    return 1;
  } else if (
    era.get(`talent:${target}:85`) == 1 &&
    ((era.get(`base:${target}:0`) || 0) <= 500)
  ) {
    era.drawLine();
    await era.printAndWait(
      `「果然，这种强度的体力消耗，对后续的禁忌研究还是有点吃不消啊……」`,
    );
    if (era.get(`talent:${target}:种族`) == 2) {
      // 人狼
      await era.printAndWait(
        `${target_name}打了个大大的哈欠，像只困倦的犬科动物般蜷缩成一团打起了瞌睡。`,
      );
    } else {
      await era.printAndWait(
        `${target_name}连衣服都懒得整理，就这么衣衫不整地坐回书桌前，继续翻起魔界典籍。`,
      );
    }
    return 1;
  }
  return 0;
});

/**
 * kojo_message_com_12（指令口上状态机）：SELECTCOM 指令台词，
 * CFLAG:301 起的计数器（kojo.<字段>）。头部检查（与 K3/K10 顺序
 * 不同）：助手跳过检查整行被注释（按原样不启用，K12 助手调教不跳过）；
 * 实际生效：① TEQUIP:45 口塞（SELECTCOM!=45）→ 跳过；② TFLAG:899
 * 失神 → 跳过；③ TEQUIP:89 → DOG_KOJO_12 真身；④ TEQUIP:55 →
 * COLOSSEUM_KOJO_12 真身。无崩坏/触手检查（实测如此）。
 *
 * @param {(n: number) => number} [rand] RAND:N 的随机源（缺省均匀随机）
 * @returns {Promise<number>} 0（TRYCALLFORM 不读返回值）
 */
async function kojo_message_com_12(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const player = era_flag.player;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const kojo = chara(target).kojo;
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  const mark = (i) => era.get(`mark:${target}:${i}`) || 0;
  // %阴核(TARGET)%：TALENT:122 则「阴茎」否则「阴核」
  const clitoris_word = (cid) =>
    (era.get(`talent:${cid}:122`) || 0) !== 0 ? '阴茎' : '阴核';

  // 助手跳过检查整行注释（按原样不启用）
  if (era.get(`tequip:${target}:45`) && era_flag.selectcom != 45) {
    return 0;
  }

  if (game.train.失神) {
    return 0;
  }

  if (era.get(`tequip:${target}:89`) && (typeof selectcom !== "undefined" ? selectcom : era_flag.selectcom) != 89) {
    await dog_kojo_12(rand_n); // CALL DOG_KOJO_12（真身）
    return 0;
  }

  if (era.get(`tequip:${target}:55`)) {
    await colosseum_kojo_12(rand_n); // CALL COLOSSEUM_KOJO_12（真身）
    return 0;
  }

  // —— 本项目新增 play（COM136–159）的 K12 专属口上 ——
  if (await kojo_newplay_12(rand_n)) {
    return 0;
  }

  // —— 原版/AM 移植指令的口上加厚层（K12 智慧版），真身见 kojo-k12-thicken.js ——
  if (await kojo_thicken_12(rand_n)) {
    return 0;
  }

  if (era_flag.selectcom == 0) {
    if (kojo.爱抚 == 0 && allow_legacy_resist_first(target)) {
      if (mark(2) >= 2) {
        await era.printAndWait(
          `「这步我懂哦，按照两性生理学，前戏确实得先从爱抚体表皮肤开始嘛。」`,
        );
      } else {
        await era.printAndWait(`「切，真没新意。照着教科书一板一眼照搬的步骤罢了。」`);
      }
      // CFLAG:301 = 1
      kojo.爱抚 = 1;
      return 0;
    } else if (
      era.get(`talent:${target}:153`) &&
      chara(target).event.孩子父亲 == 0
    ) {
      // 怀孕（主人之子，CFLAG:111==0）特例
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.爱抚 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「肚子里的宝宝正听着动静呢，下手记得温柔一点哦。」`);
        if (era.get(`talent:${target}:种族`) == 2) {
          // 人狼
          await era.printAndWait(
            `「要是能生出像${sc()}一样机灵又活泼的孩子就好了♪」`,
          );
        }
        // CFLAG:301 = 6
        kojo.爱抚 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.爱抚 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「胎动又明显了不少呢，真想快点把魔王的孩子生下来看看♪」`);
        if (era.get(`talent:${target}:种族`) == 2) {
          // 人狼
          await era.printAndWait(
            `「嗯……就这样多摸摸${sc()}的头，顺便夸一句『怀上宝宝辛苦啦』嘛。」`,
          );
        } else {
          await era.printAndWait(
            `「嗯……能帮${sc()}多按按小腿吗？怀着你的孩子可沉了，脚都有点发酸呢。」`,
          );
        }
        // CFLAG:301 = 5
        kojo.爱抚 = 5;
      } else if (mark(2) == 3 && (kojo.爱抚 <= 3 || game.kojo.口上开关 == 2)) {
        await era.printAndWait(
          `「老是用这种粗鲁手法乱摸，受罪的可是你自己的孩子啊。就不能稍微讲究点分寸吗？」`,
        );
        // CFLAG:301 = 4
        kojo.爱抚 = 4;
      } else if (mark(2) == 2 && (kojo.爱抚 <= 2 || game.kojo.口上开关 == 2)) {
        await era.printAndWait(`「唔、咕……别、别再乱摸了啦……」`);
        // CFLAG:301 = 3
        kojo.爱抚 = 3;
      } else if (mark(2) <= 1 && (kojo.爱抚 <= 1 || game.kojo.口上开关 == 2)) {
        await era.printAndWait(`「就算怀上了你的种……也别指望${sc()}会乖乖动心。」`);
        // CFLAG:301 = 2
        kojo.爱抚 = 2;
      }
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.爱抚 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「别光在表面吊胃口了……你明明知道，单靠这种程度的刺激早就喂不饱我了。」`,
        );
        if (era.get(`talent:${target}:种族`) == 2) {
          // 人狼
          await era.printAndWait(
            `${maybe_opener('profile', target, 0.15)}「想知道${sc()}最舒服的开关在哪儿吗？顺着喉咙往下挠最管用了♪」`,
          );
        }
        // CFLAG:301 = 6
        kojo.爱抚 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.爱抚 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「最近熬夜翻资料累得够呛，正好让你给我按按肩。」`);
        if (era.get(`talent:${target}:种族`) == 2) {
          // 人狼
          await era.printAndWait(
            `「嗯……多帮${sc()}揉揉小腿吧，刚才在外面溜达得有点累。」`,
          );
        } else {
          await era.printAndWait(
            `「嗯……帮${sc()}多按按后腰吧，在书桌前坐久了腰都僵了。」`,
          );
        }
        // CFLAG:301 = 5
        kojo.爱抚 = 5;
      } else if (mark(2) == 3 && (kojo.爱抚 <= 3 || game.kojo.口上开关 == 2)) {
        await era.printAndWait(
          `「光是让你这么摸着，身体就想往你怀里倒……看来${sc()}之前的抗性估算全算岔了。」`,
        );
        // CFLAG:301 = 4
        kojo.爱抚 = 4;
      } else if (mark(2) == 2 && (kojo.爱抚 <= 2 || game.kojo.口上开关 == 2)) {
        await era.printAndWait(`「唔、嗯……别停，再、再摸一会儿……」`);
        // CFLAG:301 = 3
        kojo.爱抚 = 3;
      } else if (mark(2) <= 1 && (kojo.爱抚 <= 1 || game.kojo.口上开关 == 2)) {
        await era.printAndWait(
          `「这种程度的体表刺激全在预估范围内，${sc()}的心神可不会因此动摇。」`,
        );
        // CFLAG:301 = 2
        kojo.爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 1) {
    if (kojo.舔阴 == 0 && allow_legacy_resist_first(target)) {
      if (era.get(`talent:${target}:0`) == 1) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「哼，我的性器还没被男人碰过，真是让你见笑了……」`);
      } else {
        await era.printAndWait(
          `「喂、别拿舌头往性器上凑啊！那儿再怎么说也是排泄器官相邻的部位！」`,
        );
      }
      // CFLAG:302 = 1
      kojo.舔阴 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.舔阴 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「再用力吸吸阴核嘛……呵，感觉到它在你嘴里充血勃起了吧？」`);
        // CFLAG:302 = 5
        kojo.舔阴 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.舔阴 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「你忙你的，我能顺手翻两页书吗？分散点注意力会轻松不少……」`);
        // CFLAG:302 = 4
        kojo.舔阴 = 4;
      } else if (mark(2) == 3 && (kojo.舔阴 <= 2 || game.kojo.口上开关 == 2)) {
        await era.printAndWait(
          `「你喜欢就随便舔吧。反正${sc()}也没力气再反抗了……」`,
        );
        // CFLAG:302 = 3
        kojo.舔阴 = 3;
      } else if (kojo.舔阴 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「住、住手！那里的黏膜神经分布太密集了，别乱舔啊！」`);
        // CFLAG:302 = 2
        kojo.舔阴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 2) {
    if (kojo.肛门爱抚 == 0) {
      mark_first_played();
      const k12_m3 = era.get(`mark:${target}:3`) || 0;
      const k12_m2 = era.get(`mark:${target}:2`) || 0;
      const k12_married =
        (era.get(`cflag:${target}:609`) || 0) !== 0 ||
        (era.get(`talent:${target}:157`) || 0) !== 0;
      if (era.get(`talent:${target}:76`) == 1 && k12_m3 < 2) {
        await era.printAndWait(
          `「前面已经被你开发得七七八八了，现在终于打算把肛门也纳入实测课题了？直接伸进来吧，我也挺好奇这里的耐受上限呢♪」`,
        );
        await era.printAndWait(
          `${target_name}干脆利落地塌下腰，放缓呼吸，主动迎向你贴近肛门的手指。`,
        );
      } else if (
        (era.get(`talent:${target}:85`) == 1 || k12_married) &&
        k12_m3 < 2
      ) {
        await era.printAndWait(
          `「按解剖学常识，这里压根没有生殖功能……不过既然是你想试，${sc()}就把这里的初体验也交给你吧。」`,
        );
        await era.printAndWait(
          `${target_name}耳尖迅速烧红，手指轻轻扣住你的手腕，却一点没有往后缩的意思。`,
        );
        await era.printAndWait(
          `「先放慢点速度，让我适应一下你的指腹……只要对象是你，我倒也不排斥做这个实验。」`,
        );
      } else if (k12_m2 >= 2 && k12_m3 < 2) {
        await era.printAndWait(
          `「连这里都要动手了吗……从生理结构来看，没充分扩张就硬往里探很不科学，你轻着点。」`,
        );
        await era.printAndWait(
          `${target_name}嘴上还在讲着医学常识，绷紧的臀肉被指腹碰上时还是忍不住一抖，终究没躲开。`,
        );
      } else if (has_body_gap(target, 2)) {
        await era.printAndWait(
          `「别处已经被你折腾得神经发紧了，连从未碰过的肛门也要顺手试探吗……你这实验进度推进得也太失控了吧！」`,
        );
        await era.printAndWait(
          `${target_name}原本就因先前的刺激而呼吸发急，指腹一擦过陌生的褶皱，原本利落的声线立刻乱了半拍。`,
        );
      } else {
        await era.printAndWait(`「这是在给肛交做前置润滑吗？真是个不折不扣的变态。」`);
      }
      // CFLAG:TARGET:303 = 1
      kojo.肛门爱抚 = 1;
      return 0;
    } else {
      const P =
        (era.get(`palam:${target}:3`) || 0) +
        (era.get(`delta:${target}:3`) || 0); // PALAM:3 + UP:3

      if (
        era.get(`talent:${target}:76`) == 1 &&
        P >= PALAMLV[2] &&
        (kojo.肛门爱抚 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「啊、哈，已经完全做好肛交准备了哦！什么排泄器官……这里早就变成我的第二性器啦♪」`,
        );
        // CFLAG:303 = 7
        kojo.肛门爱抚 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        P < PALAMLV[2] &&
        (kojo.肛门爱抚 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「抱歉，现在还太紧了……得先多涂点润滑，再扩张一下才行呢。」`);
        // CFLAG:303 = 6
        kojo.肛门爱抚 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        P >= PALAMLV[2] &&
        (kojo.肛门爱抚 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「怎么样，${sc()}的第二性器……松软到这种程度，随时都能做肛交实验了吧♪」`,
        );
        // CFLAG:303 = 5
        kojo.肛门爱抚 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        P < PALAMLV[2] &&
        (kojo.肛门爱抚 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「那个，能再帮我弄湿一点吗……括约肌里面还没完全松开呢。」`);
        // CFLAG:303 = 4
        kojo.肛门爱抚 = 4;
      } else if (
        P >= PALAMLV[2] &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.肛门爱抚 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「唔、不行啊……再这么湿漉漉地抠弄下去，肛门真的要被改造成性器了……」`,
        );
        // CFLAG:303 = 3
        kojo.肛门爱抚 = 3;
      } else if (kojo.首次耻情Lv2 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「不管你怎么折腾排泄器官，按理说都不该产生性快感的。」`,
        );
        // CFLAG:303 = 2
        kojo.肛门爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 3) {
    if (kojo.自慰 == 0 && allow_legacy_resist_first(target)) {
      await era.printAndWait(`「自慰这事儿谁没干过啊。等等，你是要${sc()}现在当着你的面演示一遍？」`);
      // CFLAG:TARGET:304  = 1（变量语义：CFLAG 族，TARGET:304）
      kojo.自慰 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`talent:${target}:0`) == 1 &&
        (kojo.自慰 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「还没被男人插过的阴道胀得发疼，这也是正常的生理反应……你要是想收走，随时都可以哦。」`,
        );
        // CFLAG:304  = 9（变量语义：CFLAG 族，304）
        kojo.自慰 = 9;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:31`) >= 3 &&
        (kojo.自慰 <= 7 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(
            `「${sc()}现在这副痴态，你没顺手记下来吗？回头我还想拿来复盘，优化下次自慰的手法呢。」`,
          );
        } else if (rand_n(3) == 0) {
          await era.printAndWait(
            `「大脑……大脑皮层要被快感冲垮了！光靠自己揉搓就能这么舒服，我快退化成只顾着发情的低等动物了！」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「你看好了……这就是${sc()}像发情期的灵长类一样，死命揉搓自己${clitoris_word(target)}的样本实况！」`,
          );
        } else {
          await era.printAndWait(
            `「啊、哈啊，要去了、要去了！手根本停不下来，光靠搓弄性器就被快感冲得要高潮了！」`,
          );
        }
        // CFLAG:304  = 8（变量语义：CFLAG 族，304）
        kojo.自慰 = 8;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        ((era.get(`abl:${target}:31`) || 0) < 3) &&
        (kojo.自慰 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「论自慰的实操技巧，${sc()}现在已经练得相当纯熟了！」`);
        } else {
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「这具身体的敏感带分布，我差不多已经摸透了呢。」`);
        }
        // CFLAG:304  = 7（变量语义：CFLAG 族，304）
        kojo.自慰 = 7;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`talent:${target}:0`) == 1 &&
        (kojo.自慰 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「你看嘛，这处等着吞下你阴茎的阴道，已经躁动得压不住了呢。」`);
        // CFLAG:304  = 6（变量语义：CFLAG 族，304）
        kojo.自慰 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:31`) >= 3 &&
        (kojo.自慰 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「过来嘛……拜托你了，我都一边自慰一边这么求你了，快给我吧。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「实在太想你了，搓得${clitoris_word(target)}都快充血发肿了呢。」`,
          );
        } else {
          await era.printAndWait(
            `「已经彻底习惯你的频率了，你看，${clitoris_word(target)}精神十足地勃起着呢。」`,
          );
        }
        // CFLAG:304  = 5（变量语义：CFLAG 族，304）
        kojo.自慰 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        ((era.get(`abl:${target}:31`) || 0) < 3) &&
        (kojo.自慰 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「自慰本来就是正常的减压手段嘛，我平时翻文献的间隙也会自己来一次哦。」`,
          );
        } else {
          await era.printAndWait(`「哦豁，没想到你还有在一旁做临床观察的癖好啊。」`);
        }
        // CFLAG:304  = 4（变量语义：CFLAG 族，304）
        kojo.自慰 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        era.get(`abl:${target}:31`) >= 1 &&
        (kojo.自慰 <= 2 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「唔、哈啊……怎么自己揉起来，比书上描述的还要舒服十倍啊……」`);
        } else {
          await era.printAndWait(
            `${maybe_opener('profile', target, 0.15)}「按医学资料说，过度刺激的话，${clitoris_word(target)}可是会肥大化的……」`,
          );
        }
        // CFLAG:304  = 3（变量语义：CFLAG 族，304）
        kojo.自慰 = 3;
      } else if (kojo.自慰 <= 1 || game.kojo.口上开关 == 2) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「毫无建设性的体力消耗……纯属浪费脑细胞。」`);
        } else {
          await era.printAndWait(`「零产出、无收益的行为，我可没兴趣陪你演这出。」`);
        }
        // CFLAG:304  = 2（变量语义：CFLAG 族，304）
        kojo.自慰 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 5) {
    if (kojo.胸爱抚 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「这么迷恋胸部……你该不会还没断奶吧？」`);
      } else {
        await era.printAndWait(`「从解剖学上讲，乳头在绝大多数情况下并不算核心性感带哦。」`);
      }
      // CFLAG:TARGET:306  = 1（变量语义：CFLAG 族，TARGET:306）
      kojo.胸爱抚 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.胸爱抚 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「连胸部都被你开发成第二性器了，你打算怎么负责嘛♪」`);
        } else {
          await era.printAndWait(`「呵，莫非这是心理学上说的幼儿退行现象……？」`);
        }
        // CFLAG:306  = 5（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.胸爱抚 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「胸部已经彻底被你改造成敏感带了呢。全都是你的错哦。」`);
        } else {
          await era.printAndWait(`「胸口胀胀的……莫非这就是传说中母性萌发的生理前兆？」`);
        }
        // CFLAG:306  = 4（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 4;
      } else if (
        era.get(`abl:${target}:1`) >= 3 &&
        (kojo.胸爱抚 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「胸口……不对，乳头怎么传过来这么强的快感啊！」`);
        // CFLAG:306  = 3（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 3;
      } else if (kojo.胸爱抚 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「果然如我所料，揉胸根本产生不了多少快感。」`);
        // CFLAG:306  = 2（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 6) {
    if (kojo.接吻 == 0 && game.train.初吻与自我口上) {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era_flag.assiplay == 0 &&
        ((era.get(`tequip:${target}:89`) || 0) == 0) &&
        ((era.get(`tequip:${target}:90`) || 0) == 0)
      ) {
        await era.printAndWait(
          `「对初吻抱有廉价的感伤毫无意义……不过，你的吻技倒还不赖。」`,
        );
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era_flag.assiplay == 0 &&
        ((era.get(`tequip:${target}:89`) || 0) == 0) &&
        ((era.get(`tequip:${target}:90`) || 0) == 0)
      ) {
        await era.printAndWait(`「记住今天这个日期吧，这可是我和你的纪念日哦♪」`);
      } else if (has_body_gap(target, 6)) {
        await era.printAndWait(
          `「身体已经被你折腾成这副样子，连我一直留着的初吻也要顺手收走吗……别凑这么近啊！」`,
        );
        await era.printAndWait(
          `${target_name}还想维持平时的干脆劲儿，抵在你胸前的手指却先软了下来，到底没能把你推开。`,
        );
      } else {
        await era.printAndWait(`「初吻不过是口腔黏膜接触罢了，往上面附加情绪毫无意义。」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      kojo.接吻 = 1;
      return 0;
    } else if (kojo.接吻 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「靠交换唾液来检测双方的性契合度……恭喜，你顺利过关了♪」`,
        );
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「终于轮到和你做唾液交换实验了呢♪」`);
      } else if (has_body_gap(target, 6)) {
        await era.printAndWait(
          `「全身上下早就被你摸了个遍，现在才想起来接吻未免太晚了吧……别这么盯着我看，你的呼吸太近了。」`,
        );
        await era.printAndWait(
          `${target_name}下意识偏过半张脸，语速比平时快了一截，眼底藏不住那点骤然涌上的慌乱。`,
        );
      } else {
        await era.printAndWait(`「既没前戏铺垫又没舌技章法……我给零分。」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      kojo.接吻 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.接吻 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「再多交换点唾液吧……你的体液，我还想要更多。」`);
        if (era.get(`talent:${target}:种族`) == 2) {
          await era.printAndWait(
            `${target_name}虽然紧闭着双眼，头顶的耳朵却竖得笔直，止不住地一跳一跳。`,
          );
        }
        // CFLAG:307  = 5（变量语义：CFLAG 族，307）
        kojo.接吻 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.接吻 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「把你的呼吸和体液……全部分给${sc()}吧。」`);
        if (era.get(`talent:${target}:种族`) == 2) {
          await era.printAndWait(
            `${target_name}虽然紧闭着双眼，头顶的耳朵却竖得笔直，止不住地一跳一跳。`,
          );
        }
        // CFLAG:307  = 4（变量语义：CFLAG 族，307）
        kojo.接吻 = 4;
      } else if (
        era.get(`abl:${target}:10`) >= 2 &&
        (kojo.接吻 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「好吧，只是交换唾液这种程度的接触，我还能接受。」`);
        // CFLAG:307  = 3（变量语义：CFLAG 族，307）
        kojo.接吻 = 3;
      } else if (kojo.接吻 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……你牙齿磕到我了，你在磨牙吗？」`);
        // CFLAG:307  = 2（变量语义：CFLAG 族，307）
        kojo.接吻 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 7) {
    if (kojo.自己扒开 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「${sc()}这处最拿得出手的性器，真想让你凑近点看个够呢♪」`,
        );
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「要不要顺便给${sc()}的性器画张解剖素描留档？」`);
      } else {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「唔，竟然要我亲手摆出这么丢人的姿势……」`);
      }
      // CFLAG:TARGET:308  = 1（变量语义：CFLAG 族，TARGET:308）
      kojo.自己扒开 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.自己扒开 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「怎么样，${sc()}的性器开发进度还满意吗♪你打算把阴核养到多大呀？」`,
        );
        // CFLAG:308  = 5（变量语义：CFLAG 族，308）
        kojo.自己扒开 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.自己扒开 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「今天的观察记录我也准备好了。来，给你验收一下${sc()}的性器又有了什么变化。」`,
        );
        // CFLAG:308  = 4（变量语义：CFLAG 族，308）
        kojo.自己扒开 = 4;
      } else if (
        era.get(`abl:${target}:17`) >= 3 &&
        (kojo.自己扒开 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……搞什么啊，连我这点羞耻心都被你彻底勾出来了……」`);
        // CFLAG:308  = 3（变量语义：CFLAG 族，308）
        kojo.自己扒开 = 3;
      } else if (kojo.自己扒开 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(
          `「被迫摆出这种毫无尊严的姿势……可${sc()}现在也没办法违抗你。」`,
        );
        // CFLAG:308  = 2（变量语义：CFLAG 族，308）
        kojo.自己扒开 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 169（自己扒开后穴，CFLAG:340）
  // 【2026-10-22】169 自己扒开后穴（AM `COMF14_Ａくぱぁさせる` 的移植指令）。
  // 结构照本文件 selectcom == 7（自己扒开）那支：首次单写计数器、复述接计数器分档；
  // 语感照本文件正文（冷静、爱用「　」隔句、自称 `${sc()}`、句尾有时带 ♪、称「你」）。
  if (era_flag.selectcom == 169) {
    if (kojo.自己扒开后穴 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「连后穴的内部构造也要一并建档观察吗？那你可要睁大眼睛看到最后哦♪」`,
        );
        await era.printAndWait(
          `${target_name}大方地抬高腰身，用指尖把肛门向两侧撑了开来。`,
        );
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「连这种隐蔽部位都被你盯上了……既然要看，过后可要负起责任来。」`,
        );
        await era.printAndWait(
          `${target_name}红着耳根别过脸，手指却听话地把肛门掰开给你看。`,
        );
      } else if (has_body_gap(target, 169)) {
        await era.printAndWait(
          `「前面早就被你看个精光了，现在还要我亲手掰开从未示人的肛门吗……你分明是在刻意测试我的羞耻底线吧！」`,
        );
        await era.printAndWait(
          `${target_name}耳根烧得通红，指尖在臀瓣边僵了两秒，才咬着下唇勉强往外撑开一点。`,
        );
      } else {
        await era.printAndWait(
          `「原来如此……专门收集肛门的观察样本，你的趣味还真是低俗透顶。」`,
        );
        await era.printAndWait(
          `${target_name}嘴上讽刺个不停，手指还是慢吞吞地把肛门掰了开来。`,
        );
      }
      // CFLAG:TARGET:340（槽位见 `facade/chara-kojo.js` 的 自己扒开后穴）
      kojo.自己扒开后穴 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.自己扒开后穴 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「又是后穴观察课吗？你看，${sc()}的肛门已经学会自己张开迎客了♪」`,
        );
        await era.printAndWait(
          `${target_name}大咧咧张开双腿，把肛门掰到最大，还故意轻轻晃了晃腰。`,
        );
        kojo.自己扒开后穴 = 5;
      } else if (kojo.自己扒开后穴 <= 3 || game.kojo.口上开关 == 2) {
        if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「要看就仔细看个明白。我这具身子的每一寸变化，可全记在你账上了。」`,
          );
          await era.printAndWait(
            `${target_name}垂着眼帘把肛门掰开，指尖因为紧张而轻轻打着颤。`,
          );
        } else {
          await era.printAndWait(
            `「你对观察排泄器官的执念，还真是一如既往地扭曲啊。」`,
          );
          await era.printAndWait(
            `${target_name}长叹一口气，认命般把手伸到身后掰了开来。`,
          );
        }
        kojo.自己扒开后穴 = 5;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 8) {
    if (kojo.插入手指 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「你的指法究竟有几分火候？我可相当期待呢。」`);
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        era.get(`talent:${target}:85`) == 1
      ) {
        await era.printAndWait(`「正好，借你的手指帮我把里面彻底放松一下吧。」`);
      } else {
        await era.printAndWait(`「把手指往阴道里乱捅……除了觉得恶心，根本没别的感想。」`);
      }
      // CFLAG:TARGET:309  = 1（变量语义：CFLAG 族，TARGET:309）
      kojo.插入手指 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.插入手指 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「里面还想被你搅得更深一点……嗯、哈，这角度找得真准呢。」`,
        );
        // CFLAG:309  = 5（变量语义：CFLAG 族，309）
        kojo.插入手指 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.插入手指 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「你的手指好会挑地方……一直精准地往${sc()}最敏感的那一点蹭呢♪」`,
        );
        // CFLAG:309  = 4（变量语义：CFLAG 族，309）
        kojo.插入手指 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.插入手指 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……糟糕，阴道自己开始起反应了……」`);
        // CFLAG:309  = 3（变量语义：CFLAG 族，309）
        kojo.插入手指 = 3;
      } else if (kojo.插入手指 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「啧……异物感真让人恶心……」`);
        // CFLAG:309  = 2（变量语义：CFLAG 族，309）
        kojo.插入手指 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 9) {
    if (kojo.舔肛 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「居然直接拿舌头去舔排泄器官……你这变态程度还真让人佩服♪」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「那个部位的菌群数量可不少哦……你真不介意直接下嘴吗？」`);
      } else {
        await era.printAndWait(`「呀啊、住手！别往那种地方伸舌头啊！」`);
      }
      // CFLAG:TARGET:310  = 1（变量语义：CFLAG 族，TARGET:310）
      kojo.舔肛 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.舔肛 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「${sc()}的肛门，被你的舌尖顶开了呢……快再多舔舔里面嘛♪」`,
        );
        // CFLAG:310  = 5（变量语义：CFLAG 族，310）
        kojo.舔肛 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.舔肛 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「被你这么细致地舔着排泄器官……居然觉得还不坏呢♪」`);
        // CFLAG:310  = 4（变量语义：CFLAG 族，310）
        kojo.舔肛 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.舔肛 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔、随你折腾吧……想舔排泄器官就舔个够……嗯啊！」`);
        // CFLAG:310  = 3（变量语义：CFLAG 族，310）
        kojo.舔肛 = 3;
      } else if (kojo.舔肛 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「净干些不讲卫生的蠢事……唔！」`);
        // CFLAG:310  = 2（变量语义：CFLAG 族，310）
        kojo.舔肛 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 10) {
    if (kojo.振动宝石 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「构造挺精巧的道具嘛，快点开机试试效果吧♪」`);
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        era.get(`talent:${target}:85`) == 1
      ) {
        await era.printAndWait(`「这件道具的原理还挺有意思的……真想拆开看看内部结构呢。」`);
      } else {
        await era.printAndWait(`「这、这玩意儿嗡嗡震个不停，到底是什么魔导器具啊？！」`);
      }
      // CFLAG:TARGET:311  = 1（变量语义：CFLAG 族，TARGET:311）
      kojo.振动宝石 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.振动宝石 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「啊啊……阴核震得全麻了！这频率调得真够劲儿，我喜欢♪」`);
        // CFLAG:311  = 5（变量语义：CFLAG 族，311）
        kojo.振动宝石 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.振动宝石 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「呼、唔……高频震动一贴上来，全身的劲儿都松掉了呢。」`);
        // CFLAG:311  = 4（变量语义：CFLAG 族，311）
        kojo.振动宝石 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.振动宝石 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「这道具的性能参数我已经摸清了……能不能别一直死按在阴核上啊？」`,
        );
        // CFLAG:311  = 3（变量语义：CFLAG 族，311）
        kojo.振动宝石 = 3;
      } else if (kojo.振动宝石 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(
          `「还是老样子嗡嗡震个没完……真想见识一下设计这玩意儿的怪人长什么样。」`,
        );
        // CFLAG:311  = 2（变量语义：CFLAG 族，311）
        kojo.振动宝石 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 11 && era.get(`tequip:${target}:11`)) {
    if (kojo.壶虫 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) == 1) {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「原来如此，把魔界寄生虫驯化成淫具吗？有意思……拿它来收走我的处女，倒是个难得的实验样本♪」`,
          );
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「比起这种寄生虫变异体，我还是更想把处女直接交给你啊。」`,
          );
        } else {
          await era.printAndWait(
            `「唔、寄生虫的变异体吗……哼，我才不在乎什么处女膜呢……」`,
          );
          await era.printAndWait(
            `嘴上硬撑着，${target_name}的腰肢却止不住地剧烈发抖。`,
          );
        }
      } else {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「原来如此，把寄生虫驯化成活体道具吗？有意思……真想快点放进阴道里实测一下触感♪」`,
          );
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「魔界寄生虫的变异体吗？行，交给我吧，用${sc()}的阴道来做个活体测试。」`,
          );
        } else {
          await era.printAndWait(`「唔、居然拿寄生虫变异体往人身体里塞……简直无耻！」`);
        }
      }
      // CFLAG:312  = 1（变量语义：CFLAG 族，312）
      kojo.壶虫 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.壶虫 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (era.get(`talent:${target}:190`) == 1) {
          await era.printAndWait(
            `「这就是壶虫的完全寄生状态吗……嗯、每次产卵都会刮擦阴道内壁，真是让人上瘾的刺激♪」`,
          );
        } else {
          await era.printAndWait(
            `「确认壶虫已经钻进深处……嗯，触须一直在摩擦阴道壁，好舒服♪」`,
          );
        }
        // CFLAG:312  = 5（变量语义：CFLAG 族，312）
        kojo.壶虫 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.壶虫 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (era.get(`talent:${target}:190`) == 1) {
          await era.printAndWait(
            `「看来壶虫寄生确实会显著拉高敏感度……唔，真是有价值的临床现象。」`,
          );
        } else {
          await era.printAndWait(`「壶虫的触手……居然已经探到子宫口了……唔！」`);
        }
        // CFLAG:312  = 4（变量语义：CFLAG 族，312）
        kojo.壶虫 = 4;
      } else if (
        era.get(`abl:${target}:2`) >= 3 &&
        (kojo.壶虫 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「区区低等寄生生物，${sc()}怎么可能败给这种东西……别乱钻啊！」`,
        );
        // CFLAG:312  = 3（变量语义：CFLAG 族，312）
        kojo.壶虫 = 3;
      } else if (kojo.壶虫 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「离了这种低等寄生生物的帮忙，你就没辙了吗？」`);
        // CFLAG:312  = 2（变量语义：CFLAG 族，312）
        kojo.壶虫 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 11 && ((era.get(`tequip:${target}:11`) || 0) == 0)) {
    if (
      era.get(`talent:${target}:76`) == 1 &&
      (kojo.壶虫着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「观测实验这就结束了？再多放里面折腾一会儿我也完全没问题哦。」`);
      // CFLAG:372  = 3（变量语义：CFLAG 族，372）
      kojo.壶虫着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) == 1 &&
      (kojo.壶虫着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「……确实是很有意思的活体样本。下次找机会再继续研究吧。」`);
      // CFLAG:372  = 2（变量语义：CFLAG 族，372）
      kojo.壶虫着脱 = 2;
    } else if (kojo.壶虫着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「……赶紧把这恶心的寄生虫丢回培养槽里去！」`);
      // CFLAG:372  = 1（变量语义：CFLAG 族，372）
      kojo.壶虫着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 12) {
    if (kojo.振动杖 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「挺带劲的魔导道具嘛！输出功率有多大？」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「这玩意儿是干嘛用的？难不成……是专门用来调教的淫具？」`);
      } else {
        await era.printAndWait(`「哼，拎着这么一根怪模怪样的杖子，你想干什么？」`);
      }
      // CFLAG:313  = 1（变量语义：CFLAG 族，313）
      kojo.振动杖 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.振动杖 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「啊啊……太带劲了，腿都要发麻了！下次也借我研究研究吧♪」`);
        // CFLAG:313  = 5（变量语义：CFLAG 族，313）
        kojo.振动杖 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.振动杖 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「做完研究腰酸背痛的时候拿来用用……保健放松的效果居然意外不错呢。」`);
        // CFLAG:313  = 4（变量语义：CFLAG 族，313）
        kojo.振动杖 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.振动杖 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔、机械震动直接顺着尾椎传进腰骨里了……嗯！」`);
        // CFLAG:313  = 3（变量语义：CFLAG 族，313）
        kojo.振动杖 = 3;
      } else if (kojo.振动杖 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(
          `「光靠这种程度的刺激就想诱导多巴胺分泌……对我可不管用……唔。」`,
        );
        // CFLAG:313  = 2（变量语义：CFLAG 族，313）
        kojo.振动杖 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 13 && era.get(`tequip:${target}:13`)) {
    if (kojo.肛门虫 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「好大一条寄生虫呢……莫非要直接塞进后面？真让人期待它的活性啊♪」`,
        );
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「能在肠道内寄生的魔界生物吗……生态习性挺有研究价值的。」`);
      } else {
        await era.printAndWait(
          `「原始寄生虫吗……哼，文献里提过它的体液带催淫成分呢……」`,
        );
      }
      // CFLAG:TARGET:314  = 1（变量语义：CFLAG 族，TARGET:314）
      kojo.肛门虫 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.肛门虫 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「唔啊、直肠里面被它钻得满满当当的！停、根本停不下来了♪」`,
        );
        // CFLAG:314  = 6（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 6;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.肛门虫 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「它在直肠里爬来爬去的……听说体液有催淫效果，快点发作起来吧。」`,
        );
        // CFLAG:314  = 6（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.肛门虫 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「居然被这种低等生物钻着直肠还能产生快感……唔，真是丢脸的生理反射♪」`,
        );
        // CFLAG:314  = 5（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.肛门虫 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('shoulder', target, 0.15)}「靠这个倒不算多舒服……不过听说适量肠道寄生虫能调节免疫，就当做实验了。」`,
        );
        // CFLAG:314  = 4（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.肛门虫 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「这、这种低等寄生生物……别在里面乱拱啊……唔！」`);
        // CFLAG:314  = 3（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 3;
      } else if (kojo.肛门虫 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「真是条让人反胃的寄生虫……跟你简直一个德行。」`);
        // CFLAG:314  = 2（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 13 && ((era.get(`tequip:${target}:13`) || 0) == 0)) {
    if (
      era.get(`talent:${target}:76`) == 1 &&
      (kojo.肛门虫着脱 < 4 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(
        `「肛门括约筋彻底被撑松了呢♪趁热打铁，再多开发一下吧。」`,
      );
      // CFLAG:374  = 4（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 4;
    } else if (
      era.get(`talent:${target}:85`) == 1 &&
      (kojo.肛门虫着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「体内的异物感一消失，反倒觉得有点空落落的呢。」`);
      // CFLAG:374  = 3（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 3;
    } else if (
      era.get(`abl:${target}:3`) >= 3 &&
      (kojo.肛门虫着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「唔、肛门括约筋还在发麻……抽出来那一下也太刺激了。」`);
      // CFLAG:374  = 2（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 2;
    } else if (kojo.肛门虫着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「哈啊，总算把这恶心的玩意儿弄出去了……」`);
      // CFLAG:374  = 1（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 19 && era.get(`tequip:${target}:19`)) {
    if (kojo.肛珠 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「要把这一整串全塞进去吗？好啊，我倒想试试能吞下几颗。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「记得一颗一颗慢慢推进去哦，别太急了。」`);
      } else {
        await era.printAndWait(`「连成一串的变态器具……真搞不懂发明者的脑回路。」`);
      }
      // CFLAG:TARGET:320  = 1（变量语义：CFLAG 族，TARGET:320）
      kojo.肛珠 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.肛珠 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「嗯，一颗接一颗全滑进去了呢……我已经开始期待一口气拔出来时的快感了♪」`,
        );
        if (era.get(`talent:${target}:种族`) == 2) {
          await era.printAndWait(
            `${target_name}的臀缝后面，多出了一条下流晃动的第二条尾巴。`,
          );
        }
        // CFLAG:320  = 7（变量语义：CFLAG 族，320）
        kojo.肛珠 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.肛珠 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「这器具的设计还真有点意思……小腹里面被撑得满满当当的呢。」`,
        );
        // CFLAG:320  = 6（变量语义：CFLAG 族，320）
        kojo.肛珠 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.肛珠 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「呼、哈啊……全、全部塞进去了吧？待会儿记得一口气帮我拉出来哦。」`,
        );
        if (era.get(`talent:${target}:种族`) == 2) {
          await era.printAndWait(
            `${target_name}的臀缝后面，多出了一条下流晃动的第二条尾巴。`,
          );
        }
        // CFLAG:320  = 5（变量语义：CFLAG 族，320）
        kojo.肛珠 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.肛珠 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「我想让你亲手一颗一颗地推进来呢。」`);
        // CFLAG:320  = 4（变量语义：CFLAG 族，320）
        kojo.肛珠 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.肛珠 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯、唔……哈啊，肛、肛门被撑得合不拢了……」`);
        // CFLAG:320  = 3（变量语义：CFLAG 族，320）
        kojo.肛珠 = 3;
      } else if (kojo.肛珠 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「要我对这种粗暴器具提起兴致……实在办不到呢。」`);
        // CFLAG:320  = 2（变量语义：CFLAG 族，320）
        kojo.肛珠 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 19 && ((era.get(`tequip:${target}:19`) || 0) == 0)) {
    if (
      era.get(`talent:${target}:76`) == 1 &&
      (kojo.肛珠着脱 < 4 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(
        `「嗯哈啊♪这个太妙了……一颗接一颗滑溜溜地抽出来，腰都要软了♪」`,
      );
      // CFLAG:379  = 4（变量语义：CFLAG 族，379）
      kojo.肛珠着脱 = 4;
    } else if (
      era.get(`talent:${target}:85`) == 1 &&
      (kojo.肛珠着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「全拔出来了……这种排空感，总觉得有点像在产卵一样。」`);
      // CFLAG:379  = 3（变量语义：CFLAG 族，379）
      kojo.肛珠着脱 = 3;
    } else if (
      era.get(`abl:${target}:3`) >= 3 &&
      (kojo.肛珠着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「唔、嗯……哈啊，喘不过气了……」`);
      // CFLAG:379  = 2（变量语义：CFLAG 族，379）
      kojo.肛珠着脱 = 2;
    } else if (kojo.肛珠着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「总算拔完了吗？除了胀痛难受，毫无快感可言。」`);
      // CFLAG:379  = 1（变量语义：CFLAG 族，379）
      kojo.肛珠着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 20) {
    if (kojo.正常位 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) == 1) {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「这个体位我认得，教科书里叫深度授精式吧？那就麻烦你赐予我第一次受精吧。」`,
          );
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          era.get(`abl:${target}:10`) >= 5
        ) {
          await era.printAndWait(`「能把初夜交给你，对${sc()}来说也是莫大的荣幸呢。」`);
        } else if (has_body_gap(target, 20)) {
          await era.printAndWait(
            `「别处都已经被你折腾得没剩多少力气了，现在才来要我的第一次吗？你打从一开始就算准了我反抗不了吧。」`,
          );
          await era.printAndWait(
            `${target_name}攥紧身侧的床单，嘴上还想冷静分析现状，尾音却在你俯身贴近时发了抖。`,
          );
        } else {
          await era.printAndWait(
            `「不过是处女膜这种结缔组织破裂而已……在生物学意义上，根本算不上什么质变！」`,
          );
        }
      } else {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「这个角度我知道，淫魔典籍里叫深层授精位对吧？来吧，直接射进来验证效果！」`,
          );
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「怀上魔王的孩子后，母体究竟会产生怎样的魔力变化……好想亲身记录一遍啊。」`);
        } else if (has_body_gap(target, 20)) {
          await era.printAndWait(
            `「身体明明已经被你弄得这么敏感了，阴道这边却还是头一回正面接纳你……慢点，我还没调好呼吸呢。」`,
          );
          await era.printAndWait(
            `${target_name}抬手虚抵在你肩前，脑子里还在拼命计算风险，双腿却已经因先前的刺激发了软。`,
          );
        } else {
          await era.printAndWait(`「只有怀孕……只有怀孕绝对不行啊！」`);
        }
      }
      // CFLAG:321  = 1（变量语义：CFLAG 族，321）
      kojo.正常位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.正常位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「好想被你灌满受精啊……子宫收缩得厉害，书上说的发情反应果然是真的！」`);
        // CFLAG:321  = 6（变量语义：CFLAG 族，321）
        kojo.正常位 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.正常位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「我想怀上你的孩子……把你的精液全部射到子宫深处吧，我想亲眼见证这份血脉结晶！」`);
        // CFLAG:321  = 5（变量语义：CFLAG 族，321）
        kojo.正常位 = 5;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (kojo.正常位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「有、有感觉了……子宫居然在主动渴望受精？这完全不合常理啊……」`,
        );
        // CFLAG:321  = 4（变量语义：CFLAG 族，321）
        kojo.正常位 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.正常位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「行吧，我知道了……${sc()}的身体，随你拿去做实验好了。」`);
        // CFLAG:321  = 3（变量语义：CFLAG 族，321）
        kojo.正常位 = 3;
      } else if (kojo.正常位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(
          `「住、住手！要是敢在${sc()}体内射精，我可绝对饶不了你！」`,
        );
        // CFLAG:321  = 2（变量语义：CFLAG 族，321）
        kojo.正常位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 21) {
    if (kojo.背后位 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) == 1) {
        if (era.get(`talent:${target}:76`) == 1) {
          if (era.get(`talent:${target}:种族`) == 2) {
            await era.printAndWait(
              `「这可是最契合兽类解剖结构的交配体位呢，你居然拿来当第一次，未免太讲究实证了吧？」`,
            );
          } else {
            await era.printAndWait(
              `「简直像野生动物交尾一样……第一次就选这种体位，你的趣味还真够直白的啊？」`,
            );
          }
        } else if (era.get(`talent:${target}:85`) == 1) {
          if (era.get(`talent:${target}:种族`) == 2) {
            await era.printAndWait(
              `「最适合兽类受孕的后入角度呢……那就趁着第一次，干脆地让我怀上你的孩子吧♪」`,
            );
          } else {
            await era.printAndWait(
              `「第一次就用这么粗暴的后入体位吗？不过这个角度确实容易直达宫口……就这样让我怀孕吧♪」`,
            );
          }
        } else if (has_body_gap(target, 21)) {
          await era.printAndWait(
            `「让我背对着你交出第一次，连前面都看不见了吗？别处明明已经够敏锐了，你还偏要挑这种全无死角的角度！」`,
          );
          await era.printAndWait(
            `${target_name}双肘撑在床面上，看不清你的动作让她肩背绷得死紧，连呼吸都乱了拍子。`,
          );
        } else {
          await era.printAndWait(`「真是奇耻大辱……唔，简直是奇耻大辱！」`);
        }
      } else {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「像野兽交配一样的体位呢，从淫魔学来说确实容易刺激深处，你就这么喜欢这套？」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「从解剖角度看，后入位最利于精液滞留宫颈附近，确实是很适合受孕的体位呢。」`);
        } else if (has_body_gap(target, 21)) {
          await era.printAndWait(
            `「其他部位早被你试探了个遍，现在又改从背后直接进入吗？看不见你的动作，我根本没法预判深浅啊。」`,
          );
          await era.printAndWait(
            `${target_name}回头瞪了你一眼，可腰胯刚被稳稳扣住，强装的镇定便彻底破了功。`,
          );
        } else {
          await era.printAndWait(`「真够野蛮的……倒也挺配你这副德行。」`);
        }
      }
      // CFLAG:322  = 1（变量语义：CFLAG 族，322）
      kojo.背后位 = 1;
      return 0;
    } else if (era.get(`talent:${target}:153`) == 1) {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.背后位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「对着已孕雌性还继续授精的雄性，居然真有啊，这样本可太少见了♪」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「连孕妇都不放过，这种完全违背生殖效率的行为，难道是你的特殊嗜好？哈啊，太棒了♪」`,
          );
        } else {
          await era.printAndWait(
            `「再重一点撞进来啊！让肚子里的孩子，也一起感受下这股冲击吧♪」`,
          );
        }
        if (era.get(`talent:${target}:种族`) == 2) {
          await era.printAndWait(
            `${target_name}早已抛开狼人的自尊，彻底成了一头沉溺交合的母兽。`,
          );
        }
        // CFLAG:322  = 6（变量语义：CFLAG 族，322）
        kojo.背后位 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.背后位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「用这么像野兽的姿势交合，就算怀上了你的孩子也完全顺理成章呢♪」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「把你的精液……全射到里面来……浇在肚子里的孩子身上吧！」`,
          );
        } else {
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「这么色情的后入体位，可真不好意思让孩子提前见识呢♪」`,
          );
        }
        if (era.get(`talent:${target}:种族`) == 2) {
          await era.printAndWait(
            `${target_name}顾不上狼人的骄傲，化作一头只渴求交配的发情母兽。`,
          );
        }
        // CFLAG:322  = 5（变量语义：CFLAG 族，322）
        kojo.背后位 = 5;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (kojo.背后位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔、呜啊……阴道深处被阴茎顶得乱撞……脑子要空白了！」`);
        // CFLAG:322  = 4（变量语义：CFLAG 族，322）
        kojo.背后位 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.背后位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「太丢人了……连起身反抗的力气都提不起来……」`);
        // CFLAG:322  = 3（变量语义：CFLAG 族，322）
        kojo.背后位 = 3;
      } else if (kojo.背后位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「可恶……居然被迫摆出这么野蛮下流的姿势……」`);

        // CFLAG:322  = 2（变量语义：CFLAG 族，322）
        kojo.背后位 = 2;
      }
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.背后位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「现在这时候，理性什么的早就退场了，只剩下雄性和雌性的本能呢♪」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「这种像野生动物似的体位，原来正中你的好球区吗？摩擦点确实准得惊人……好舒服♪」`,
          );
        } else {
          await era.printAndWait(`「再使劲撞我的腰吧！看清楚，连臀肉都在跟着震动呢♪」`);
        }
        if (era.get(`talent:${target}:种族`) == 2) {
          await era.printAndWait(
            `${target_name}早已放下了人狼的骄傲，完全成了一头渴求交合的雌兽。`,
          );
        }
        // CFLAG:322  = 6（变量语义：CFLAG 族，322）
        kojo.背后位 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.背后位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「像动物一样从背后被狠狠贯通……这么深的话，绝对会怀上你的孩子的♪」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「让我稳稳受孕吧！把你的精液全部灌进子宫里来！」`);
        } else {
          await era.printAndWait(`「就用这个最直白也最有效的体位，让我怀上你的血脉吧♪」`);
        }
        if (era.get(`talent:${target}:种族`) == 2) {
          await era.printAndWait(
            `${target_name}丢开了人狼的矜持，成了一头为了怀胎而发情的雌兽。`,
          );
        }
        // CFLAG:322  = 5（变量语义：CFLAG 族，322）
        kojo.背后位 = 5;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (kojo.背后位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔啊！阴茎在阴道里横冲直撞……摩擦得太狠了，嗯啊！」`);
        // CFLAG:322  = 4（变量语义：CFLAG 族，322）
        kojo.背后位 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.背后位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「真是屈辱……连一点反击的余地都没有……」`);
        // CFLAG:322  = 3（变量语义：CFLAG 族，322）
        kojo.背后位 = 3;
      } else if (kojo.背后位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「可恶……竟然被用这种粗野的体位按着来……」`);

        // CFLAG:322  = 2（变量语义：CFLAG 族，322）
        kojo.背后位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 22) {
    if (kojo.对面座位 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) == 1) {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「先亲一个吧？好歹是初夜，留个完整的仪式感记录也好♪」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「就要真正变成女人了呢……抱着我吧，别松手，我想贴得更近些。」`);
        } else {
          await era.printAndWait(`「唔……处女膜破了而已，本来就只是层薄膜，我才没什么多余的感想呢！」`);
        }
      } else {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「一边接吻一边紧密结合，感官输入全集中在正面……这体位设计得真不错。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「真想把受精那一刻${sc()}的表情记录下来啊，肯定比任何文献插图都有趣。」`);
        } else {
          await era.printAndWait(`「唔……别抱得这么紧啊，胸口都快喘不上气了！」`);
        }
      }
      // CFLAG:323  = 1（变量语义：CFLAG 族，323）
      kojo.对面座位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.对面座位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「缩在你怀里被顶着的感觉……老实说，还真不坏呢。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「你看清楚了吗？被你顶到高潮时，${sc()}这副完全藏不住的表情。」`,
          );
        } else {
          await era.printAndWait(`「嗯、哈啊！再深一点，把阴茎整个顶到最里面来♪」`);
        }
        // CFLAG:323  = 6（变量语义：CFLAG 族，323）
        kojo.对面座位 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.对面座位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「要受精了……哈啊，被你紧紧抱着，感觉马上就要怀上你的孩子了！」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「子宫好像都沉下来了……一抽一抽地缩着，全是在渴求你的精液呢。」`,
          );
        } else {
          await era.printAndWait(
            `「求你了，射进来吧！就在${sc()}身体最深处，把精液全部交给我！」`,
          );
        }
        // CFLAG:323  = 5（变量语义：CFLAG 族，323）
        kojo.对面座位 = 5;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (kojo.对面座位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……不对，这种从里到外发麻的感觉……超出预期了……」`);
        // CFLAG:323  = 4（变量语义：CFLAG 族，323）
        kojo.对面座位 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.对面座位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「服了你了……连子宫都开始乖乖听你使唤了。」`);
        // CFLAG:323  = 3（变量语义：CFLAG 族，323）
        kojo.对面座位 = 3;
      } else if (kojo.对面座位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「唔……这种姿势我根本没感觉！才不是心动，只是汗粘在一起太难受了！」`,
        );
        // CFLAG:323  = 2（变量语义：CFLAG 族，323）
        kojo.对面座位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 23) {
    if (kojo.背面座位 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) == 1) {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「要是有面镜子就好了……好想亲眼观察一下，${sc()}失去处女时到底是什么模样。」`,
          );
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「喂，这样背靠着可看不见你的脸啊……别怪我待会儿没忍住哭出来。」`,
          );
        } else {
          await era.printAndWait(
            `「唔……处女膜就这样没了啊，不过是正常生理现象，我才不会动摇呢！」`,
          );
        }
      } else {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「从背后整个抱在怀里吗？感觉像被当成小孩子哄一样……倒也不讨厌。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「被你从背后稳稳抱住了呢……等下受精的时候，你可要好好托住我啊。」`,
          );
        } else {
          await era.printAndWait(`「唔……别凑在我耳边吹气说话啊，耳朵发痒了！」`);
        }
      }
      // CFLAG:324  = 1（变量语义：CFLAG 族，324）
      kojo.背面座位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.背面座位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「感觉到了……你胸口的起伏和呼吸，隔着脊背全都传过来了。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「嗯、哈啊！好深……连你阴茎在里面搏动的幅度，我都摸得一清二楚！」`,
          );
        } else {
          await era.printAndWait(
            `「你这人体座椅的承托感可真上乘啊……嗯，坐上去的实操体验满分！」`,
          );
        }
        // CFLAG:324  = 6（变量语义：CFLAG 族，324）
        kojo.背面座位 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.背面座位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「嗯啊啊啊！顶得这么深，这下绝对会受精的♪」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「要、要坏掉了……你动得也太猛了吧！」`);
        } else {
          await era.printAndWait(
            `「好深……就抵在这个深度射出来吧，让我怀上你的孩子好不好……」`,
          );
        }
        // CFLAG:324  = 5（变量语义：CFLAG 族，324）
        kojo.背面座位 = 5;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (kojo.背面座位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「嗯、嗯啊！真、真的有感觉了……这股滚烫的躁动到底是怎么回事！」`,
        );
        // CFLAG:324  = 4（变量语义：CFLAG 族，324）
        kojo.背面座位 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.背面座位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「身体归你摆布也就算了，怎么连心也跟着乱了……嗯！」`);
        // CFLAG:324  = 3（变量语义：CFLAG 族，324）
        kojo.背面座位 = 3;
      } else if (kojo.背面座位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(
          `${maybe_opener('shoulder', target, 0.15)}「这样磨来磨去根本不算什么……不过是黏膜之间的机械摩擦罢了！」`,
        );
        // CFLAG:324  = 2（变量语义：CFLAG 族，324）
        kojo.背面座位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 26) {
    if (kojo.正常位肛交 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「快插进来吧！我已经把后庭的括约肌放松到位了，正好检验一下书上的开发理论。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「老实说，为了早点怀上你的孩子，我其实更想让你插前面呢……」`);
      } else if (has_body_gap(target, 26)) {
        await era.printAndWait(
          `「别处都已经被你折腾得毫无招架之力了，现在居然还想强闯未开发的肛门吗？从生理结构来看，这也太鲁莽了！」`,
        );
        await era.printAndWait(
          `${target_name}紧盯着你逼近的动作，向来条理分明的语调头一回乱了阵脚，语速快得发急。`,
        );
      } else {
        await era.printAndWait(`「这、这种违背解剖常识的粗暴行径……我绝饶不了你！」`);
      }
      // CFLAG:TARGET:327  = 1（变量语义：CFLAG 族，TARGET:327）
      kojo.正常位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.正常位肛交 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「啊啊！肛、肛门彻底变成第二性器了！神经反馈怎么会这么强烈！」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「肛、肛门里面麻麻胀胀的……居然真的这么舒服……」`);
        } else {
          await era.printAndWait(
            `「整根吞下去了……${sc()}的肛门，把你的阴茎完完整整地含进去了！」`,
          );
        }
        // CFLAG:327  = 7（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.正常位肛交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「还、还想再多收集点实感数据……肛门还想再好好感受你的阴茎！」`,
        );
        // CFLAG:327  = 6（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.正常位肛交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「让${sc()}的肛门，再好好跟你的阴茎切磋一下吧？」`,
          );
        } else {
          await era.printAndWait(
            `「肛门……${sc()}的肛门变得好奇怪，空落落的，好想要你的阴茎填进来！」`,
          );
        }
        // CFLAG:327  = 5（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.正常位肛交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「还、还没完全适应……括约肌的延展度看来还不够呢。」`);
        // CFLAG:327  = 4（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.正常位肛交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔！肛、肛门深处的感觉怎么变味了，这不科学啊！」`);
        // CFLAG:327  = 3（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 3;
      } else if (kojo.正常位肛交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「好痛！呀啊，真的太撑了，好痛！」`);
        // CFLAG:327  = 2（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 27) {
    if (kojo.背后位肛交 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「等你好久了！这种把后庭完全敞开的下流体位，实操起来果然带劲！」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「润滑和放松我都提前准备好了，随时可以插进来哦。」`);
      } else if (has_body_gap(target, 27)) {
        await era.printAndWait(
          `「其他部位明明已经敏感得藏不住反应了，你偏要挑我看不见的角度对后庭下手吗？先停下，这里根本还没做好准备！」`,
        );
        await era.printAndWait(
          `${target_name}指尖攥皱了身下的床单，热度骤然压近，背对着你的脊背绷得笔直。`,
        );
      } else {
        await era.printAndWait(`「唔……屁股翘这么高，实在太羞耻了！」`);
      }
      // CFLAG:TARGET:328  = 1（变量语义：CFLAG 族，TARGET:328）
      kojo.背后位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「这、这样太棒了！粗野的、反文明的、毫无保留的后入姿势……就这样狠狠贯通我的肛门吧！」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `${maybe_opener('lashes', target, 0.15)}「脑子都快被顶得发傻了……肛门热得像要融化一样，${sc()}简直要变笨蛋了！」`,
          );
        } else {
          await era.printAndWait(
            `「再往深处顶进来！${sc()}现在彻底爱上肛门被贯通的充实感了……」`,
          );
        }
        // CFLAG:328  = 7（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.背后位肛交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「还、还不太习惯这个角度呢……看来有必要制定一套系统的开发计划了。」`);
        // CFLAG:328  = 6（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「${sc()}的肛门被你开发得完全变样了……你可得对我负起全责哦。」`,
          );
        } else {
          await era.printAndWait(
            `「连你阴茎的尺寸和弧度都记得清清楚楚了……${sc()}的肛门真是太听话了呢。」`,
          );
        }
        // CFLAG:328  = 5（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.背后位肛交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……还是有点撑得发痛呢……」`);
        // CFLAG:328  = 4（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……糟糕，肛门的括约肌居然越撑越松了……」`);
        // CFLAG:328  = 3（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 3;
      } else if (kojo.背后位肛交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「好痛！肛门快要撕裂了……别这么粗暴地往里挤啊！」`);
        // CFLAG:328  = 2（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 28) {
    if (kojo.对面座位肛交 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `${maybe_opener('shoulder', target, 0.15)}「居然能面对面做肛门性交，还能近距离观察彼此的表情……简直像做梦一样。」`,
        );
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「先亲一下吧？当然，肛门这边也拜托你好好顶热乎些。」`,
        );
      } else if (has_body_gap(target, 28)) {
        await era.printAndWait(
          `「面对面看着你强行闯进后庭，连脸上一点狼狈都藏不住……别处已经被你折腾得够乱了，何必非要这样羞辱我！」`,
        );
        await era.printAndWait(
          `${target_name}被迫跨坐在你膝上，扶着你肩头的双手不停发抖，慌乱地别开目光不敢看你。`,
        );
      } else {
        await era.printAndWait(`「这种……这种交合方式完全违背生理常理！」`);
      }
      // CFLAG:TARGET:329  = 1（变量语义：CFLAG 族，TARGET:329）
      kojo.对面座位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.对面座位肛交 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「${sc()}现在这副沉溺其中的脸，真想照照镜子看看啊……因为肛交而满足的表情，肯定很有研究价值。」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「嗯、好深！顶得太深了，肛门都要变得下流起来了！」`,
          );
        } else {
          await era.printAndWait(`「就喜欢这样贴着你……肛门里面热得快融化了……」`);
        }
        // CFLAG:329  = 7（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.对面座位肛交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「不好好把肛门开发透可不行呢……为了精进实操，${sc()}会加倍努力的！」`,
        );
        // CFLAG:329  = 6（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.对面座位肛交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「肛、肛门已经彻底记住你的形状了哦♪」`);
        } else {
          await era.printAndWait(
            `${maybe_opener('profile', target, 0.15)}「哈啊、呼呜……感、感觉太强烈了，肛门变得越来越贪心了……」`,
          );
        }
        // CFLAG:329  = 5（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.对面座位肛交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「只要方法得当，原来身体任何部位都能被调教出快感吗？这课题真得好好研究一番呢。」`,
        );
        // CFLAG:329  = 4（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.对面座位肛交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「不行、不行了！怎么会有这么强烈的感觉啊！肛门、肛门已经不像排泄器官了！」`,
        );
        // CFLAG:329  = 3（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 3;
      } else if (kojo.对面座位肛交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「噫！好痛、太痛了，快停下来啊！」`);
        // CFLAG:329  = 2（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 29) {
    if (kojo.背面座位肛交 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「肛门被填满的感觉真棒啊！顺便把前面的乳头也一起照顾一下吧。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「呼出的热气全喷在脖颈上了……唔嗯，痒得人直缩脖子呢。」`);
      } else if (has_body_gap(target, 29)) {
        await era.printAndWait(
          `「前面本就被你弄得一碰就发抖，现在还要承受未开发的后庭侵入吗？这种双重感官过载，我根本扛不住！」`,
        );
        await era.printAndWait(
          `${target_name}整个人被迫靠进你怀里，强撑起来的冷静在前后夹击下摇摇欲坠。`,
        );
      } else {
        await era.printAndWait(`「唔……别一边顶着后面一边乱捏乳头啊！」`);
      }
      // CFLAG:TARGET:330  = 1（变量语义：CFLAG 族，TARGET:330）
      kojo.背面座位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背面座位肛交 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「身体自己弹起来了！${sc()}的肛门被一路贯通，神经全跟着跳起来了！」`,
          );
        } else {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「你发现了吗？光是被肛交刺激，连乳头都跟着硬挺起来了呢♪」`,
          );
        }
        // CFLAG:330  = 7（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.背面座位肛交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${sc()}的肛门看来还欠火候呢，延展度和敏感度都得再练练。」`);
        // CFLAG:330  = 6（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背面座位肛交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「哈啊、呼呜，有、有感觉了！再重一点，把肛门和乳头一起玩弄吧！」`,
          );
        } else {
          await era.printAndWait(`「糟糕……${sc()}感觉连肛门都要被你顶得怀上孩子了！」`);
        }
        // CFLAG:330  = 5（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.背面座位肛交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「还是挺痛的呢……为了跟上你，${sc()}得再加把劲适应才行。」`);
        // CFLAG:330  = 4（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背面座位肛交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「肛门怎么变得越来越像真正的性器了……好、好有感觉……」`);
        // CFLAG:330  = 3（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 3;
      } else if (kojo.背面座位肛交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「疼、好疼啊……唔！」`);
        // CFLAG:330  = 2（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 30) {
    const rod_mode = player_rod_mode();
    if (rod_mode === 'female') {
      if (kojo.手淫 == 0) {
        mark_first_played();
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「怎么拖到现在才肯让我亲手触碰啊？我还以为要等多久呢。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「交给我吧，用${sc()}的手指帮你充分舒展湿润。」`);
        } else if (era.get(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`「让我用手帮你揉弄敏感处就行了对吧？明白了，我按标准手法来。」`);
        } else {
          await era.printAndWait(
            `「不要、绝对不要！${sc()}才不干这种下流事呢！」`,
          );
        }
        kojo.手淫 = 1;
        return 0;
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.手淫 <= 5 || game.kojo.口上开关 == 2)
        ) {
          if (rand_n(2) == 0) {
            await era.printAndWait(
              `「啊哈，一副憋坏了的模样，指尖才贴上去就湿透了呢……行吧，我这就加速帮你揉弄！」`,
            );
          } else {
            await era.printAndWait(
              `「透明粘稠的爱液已经渗出来了哦。前庭大腺分泌物，没记错吧？啊哈，反应真明显。」`,
            );
          }
          kojo.手淫 = 6;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          era.get(`abl:${target}:16`) >= 5 &&
          (kojo.手淫 <= 4 || game.kojo.口上开关 == 2)
        ) {
          if (rand_n(2) == 0) {
            await era.printAndWait(
              `${maybe_opener('lashes', target, 0.15)}「可不许光靠手指就泄了气哦，${sc()}还想陪你试更多贴合方式呢……」`,
            );
          } else {
            await era.printAndWait(
              `「就不能再多忍一会儿吗？看你腿根发颤的频次，已经快要攀上顶点了吧？」`,
            );
          }
          kojo.手淫 = 5;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.手淫 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「秘处颤得好剧烈啊……快到阈值了吧？憋不住的话就直说嘛。」`);
          kojo.手淫 = 4;
        } else if (
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.手淫 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「了解了，用手辅助你完成快感释放就行了吧？包在我身上。」`);
          kojo.手淫 = 3;
        } else if (kojo.手淫 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「唔、湿漉漉又发烫……手指沾满爱液的手感真让人发毛……」`);
          kojo.手淫 = 2;
        }
        return 0;
      }
    }
    if (rod_mode === 'dildo') {
      if (kojo.手淫 == 0) {
        mark_first_played();
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「绑着假阳具还拖到现在才肯让我亲手触碰？我还以为要等多久呢。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「交给我吧，用${sc()}的手借这件器具帮你找准最敏感的角度。」`);
        } else if (era.get(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`「让我用手帮你推弄这根假阳具就行了对吧？明白了，我按标准手法来。」`);
        } else {
          await era.printAndWait(
            `「不要、绝对不要！要${sc()}去搓一根假道具，这也太荒唐了！」`,
          );
        }
        kojo.手淫 = 1;
        return 0;
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.手淫 <= 5 || game.kojo.口上开关 == 2)
        ) {
          if (rand_n(2) == 0) {
            await era.printAndWait(
              `「啊哈，明明握着的只是假阳具，借着绑带传过去你就绷成这样了……行吧，我这就加速帮你推弄！」`,
            );
          } else {
            await era.printAndWait(
              `「这件道具表面光滑得不带一丝体温，可你腰胯的反应倒是一点没打折，真有意思。」`,
            );
          }
          kojo.手淫 = 6;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          era.get(`abl:${target}:16`) >= 5 &&
          (kojo.手淫 <= 4 || game.kojo.口上开关 == 2)
        ) {
          if (rand_n(2) == 0) {
            await era.printAndWait(
              `${maybe_opener('lashes', target, 0.15)}「可不许隔着道具就先泄了气哦，${sc()}还等着看你接下来怎么用它呢……」`,
            );
          } else {
            await era.printAndWait(
              `「就不能再多忍一会儿吗？看绑带被你扯得直晃，已经快要攀上顶点了吧？」`,
            );
          }
          kojo.手淫 = 5;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.手淫 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「借着道具基座传过去的震颤好剧烈啊……快到阈值了吧？憋不住的话就直说嘛。」`);
          kojo.手淫 = 4;
        } else if (
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.手淫 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「了解了，用手顺着假阳具的力学传导帮你释放就行了吧？包在我身上。」`);
          kojo.手淫 = 3;
        } else if (kojo.手淫 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「唔、硬邦邦又微凉的器具……这样干搓的手感真古怪……」`);
          kojo.手淫 = 2;
        }
        return 0;
      }
    }
    if (kojo.手淫 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「怎么拖到现在才肯让我亲手触碰啊？我还以为要等多久呢。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「交给我吧，用${sc()}的手来帮你充分充血勃起。」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「让我用手帮你搓弄就行了对吧？明白了，我按标准手法来。」`);
      } else {
        await era.printAndWait(
          `「不要、绝对不要！${sc()}才不干这种下流事呢！」`,
        );
      }
      // CFLAG:TARGET:331  = 1（变量语义：CFLAG 族，TARGET:331）
      kojo.手淫 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「啊哈，一副憋坏了的模样，在手里一跳一跳的呢……行吧，我这就加速帮你撸动！」`,
          );
        } else {
          await era.printAndWait(
            `「透明粘稠的分泌物已经渗出来了哦。尿道球腺液，没记错吧？啊哈，反应真明显。」`,
          );
        }
        // CFLAG:331  = 6（变量语义：CFLAG 族，331）
        kojo.手淫 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.手淫 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (era.get(`talent:${player}:318`) == 1) {
          await era.printAndWait(
            `「你这远超常规统计均值的阴茎……啊哈，一只手根本握不过来啊${heart(1)}」`,
          );
        } else if (era.get(`talent:${player}:318`) == 2) {
          await era.printAndWait(
            `「喂，你都不脸红的吗？这尺寸可有点偏离平均值啊${heart(1)}算了，就老实把精液射在我手里吧${heart(1)}」`,
          );
        } else if (era.get(`talent:${player}:318`) == 3) {
          await era.printAndWait(
            `「包皮褶皱里的分泌物全挤出来了哦${heart(1)}啊哈，这股气味还真够冲的${heart(1)}」`,
          );
        } else if (era.get(`talent:${player}:318`) == 4) {
          await era.printAndWait(
            `「这都什么规格啊，早就超出人类解剖学范畴了吧？啊哈，我这就给你好好按摩一下${heart(1)}」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `${maybe_opener('lashes', target, 0.15)}「可不许现在就射在手里哦，我可是想让你把精液全射进${sc()}体内的……」`,
          );
        } else {
          await era.printAndWait(
            `「就不能再多忍一会儿吗？看这脉动频率，已经快要忍不住射精了吧？」`,
          );
        }
        // CFLAG:331  = 5（变量语义：CFLAG 族，331）
        kojo.手淫 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「搏动得好剧烈啊……快射了吧？憋不住的话就直说嘛。」`);
        // CFLAG:331  = 4（变量语义：CFLAG 族，331）
        kojo.手淫 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「了解了，用手辅助你完成射精反射就行了吧？包在我身上。」`);
        // CFLAG:331  = 3（变量语义：CFLAG 族，331）
        kojo.手淫 = 3;
      } else if (kojo.手淫 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔、烫呼呼的还在跳……手感真让人发毛……」`);
        // CFLAG:331  = 2（变量语义：CFLAG 族，331）
        kojo.手淫 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 31) {
    const rod_mode = player_rod_mode();
    if (rod_mode === 'female') {
      if (kojo.口交_奴 == 0) {
        mark_first_played();
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「${sc()}的口腔侍奉技巧，你还没亲自验收过吧？正好试试舔舐的效果！」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「直接用嘴贴上去舔吗？那渗出来的爱液，我也一并舔干净好了。」`);
        } else if (era.get(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「明白了，用舌尖侍奉秘处就行了对吧？我尽量控制好轻重。」`);
        } else if (has_body_gap(target, 31)) {
          await era.printAndWait(
            `「身体都已经被你摆弄成那样了还不够，现在还要我亲口给你舔舐吗？别以为我顺从了一处，就会连尊严也一并交出去。」`,
          );
          await era.printAndWait(
            `${target_name}抿紧双唇盯着眼前的湿热，耳根却早已悄悄泛红，声调比平时压低了半分。`,
          );
        } else {
          await era.printAndWait(`「居然让我用嘴去舔那种私密部位……唔！」`);
        }
        kojo.口交_奴 = 1;
        return 0;
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          era.get(`abl:${target}:16`) >= 5 &&
          (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.print(`「唔啾、滋噜、滋啾……噗哈！花核的敏感点位置全掌握到位了！」`);
          await era.printAndWait(`${target_name}发出暧昧的吮吸声，极其投入地舔舐着你的秘处。`);
          kojo.口交_奴 = 6;
        } else if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「我还得多练练舌技才行，早晚要掌握淫魔典籍里记载的高阶舔舐手法！」`);
          kojo.口交_奴 = 5;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          era.get(`abl:${target}:16`) >= 5 &&
          (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.print(`「哈啊，这里刚才也湿得直往外渗爱液呢……神经反应真灵敏。」`);
          await era.printAndWait(`${target_name}喉间溢出一声满足的轻哼，带着研究者的热忱细细舔吮你的秘处。`);
          kojo.口交_奴 = 4;
        } else if (
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.口交_奴 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.print(`「看来我的舔舐技巧进步很明显嘛，你的轻颤就是最好的数据。」`);
          await era.printAndWait(`${target_name}一边得意地念叨，一边灵巧地用嘴唇贴住了你的敏感处。`);
          kojo.口交_奴 = 3;
        } else if (kojo.口交_奴 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(
            `「唔……怎么越舔越湿滑？这种黏膜反应还真是让人无所适从……」`,
          );
          kojo.口交_奴 = 2;
        }
        return 0;
      }
    }
    if (rod_mode === 'dildo') {
      if (kojo.口交_奴 == 0) {
        mark_first_played();
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「哪怕对象是假阳具，${sc()}的口腔侍奉技巧也照样够格，正好让你验收看看！」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「直接用嘴含住这件器具吗？好吧，我会替你把它舔得温热湿润的。」`);
        } else if (era.get(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「明白了，含弄这根假阳具就行了对吧？我尽量避开牙齿磕碰。」`);
        } else if (has_body_gap(target, 31)) {
          await era.printAndWait(
            `「身体都已经被你摆弄成那样了还不够，现在还要我亲口含住一根假道具吗？别以为我顺从了一处，就会连尊严也一并交出去。」`,
          );
          await era.printAndWait(
            `${target_name}抿紧双唇盯着眼前的假阳具，耳根却早已悄悄泛红，声调比平时压低了半分。`,
          );
        } else {
          await era.printAndWait(`「居然让我用嘴去含一根假道具……唔呕！」`);
        }
        kojo.口交_奴 = 1;
        return 0;
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          era.get(`abl:${target}:16`) >= 5 &&
          (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.print(`「唔啾、滋噜、滋啾……噗哈！连假阳具的吞吐角度和唾液润滑都掌握到位了！」`);
          await era.printAndWait(`${target_name}发出暧昧的吮吸声，极其投入地含弄着你腰间的假阳具。`);
          kojo.口交_奴 = 6;
        } else if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「拿假阳具练嘴上功夫也挺方便，早晚要掌握淫魔典籍里记载的高阶口技！」`);
          kojo.口交_奴 = 5;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          era.get(`abl:${target}:16`) >= 5 &&
          (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.print(`「哈啊，明明是冰凉的器具，被我含了一会儿连你腰胯都跟着发烫了呢……真有意思。」`);
          await era.printAndWait(`${target_name}喉间溢出一声满足的轻哼，带着研究者的热忱含住你腰间的假阳具。`);
          kojo.口交_奴 = 4;
        } else if (
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.口交_奴 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.print(`「看来我借器具侍奉的技巧进步很明显嘛，你的呼吸变化就是最好的数据。」`);
          await era.printAndWait(`${target_name}一边得意地念叨，一边灵巧地用嘴唇含住了假阳具。`);
          kojo.口交_奴 = 3;
        } else if (kojo.口交_奴 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(
            `「唔呕……硬邦邦的器具顶在嘴里完全不会变形，这设计还真是诡异……」`,
          );
          kojo.口交_奴 = 2;
        }
        return 0;
      }
    }
    if (kojo.口交_奴 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「${sc()}的口腔侍奉技巧，你还没亲自验收过吧？正好试试看！」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「直接用嘴接住吗？那待会儿的精液，我也一并喝下去好了。」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「明白了，做口交就行了对吧？我尽量控制好牙齿。」`);
      } else if (has_body_gap(target, 31)) {
        await era.printAndWait(
          `「身体都已经被你摆弄成那样了还不够，现在还要我亲口给你侍奉吗？别以为我顺从了一处，就会连尊严也一并交出去。」`,
        );
        await era.printAndWait(
          `${target_name}抿紧双唇盯着眼前的灼热，耳根却早已悄悄泛红，声调比平时压低了半分。`,
        );
      } else {
        await era.printAndWait(`「居然让我用嘴去舔这种东西……唔呕！」`);
      }
      // CFLAG:TARGET:332  = 1（变量语义：CFLAG 族，TARGET:332）
      kojo.口交_奴 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.print(`「唔啾、滋噜、滋啾……噗哈！口感和温度都掌握到位了！」`);
        await era.printAndWait(`${target_name}发出暧昧的吮吸声，极其投入地含弄着你的阴茎。`);
        // CFLAG:332  = 6（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 6;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「我还得多练练口交才行，早晚要掌握淫魔典籍里记载的高阶口技！」`);
        // CFLAG:332  = 5（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.print(`「哈啊，这根阴茎刚才也憋得直冒先走汁呢……真有活力。」`);
        await era.printAndWait(`${target_name}喉间溢出一声满足的轻哼，带着研究者的热忱含住你的阴茎。`);
        // CFLAG:332  = 4（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.口交_奴 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.print(`「看来我的口交技巧进步很明显嘛，你的反应就是最好的数据。」`);
        await era.printAndWait(`${target_name}一边得意地念叨，一边灵巧地用嘴唇含住了阴茎。`);
        // CFLAG:332  = 3（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 3;
      } else if (kojo.口交_奴 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(
          `「唔呕……怎么会在嘴里一跳一跳的？这团海绵体组织还真是诡异……」`,
        );
        // CFLAG:332  = 2（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 32) {
    const rod_mode = player_rod_mode();
    if (rod_mode === 'female') {
      if (kojo.乳交 == 0) {
        mark_first_played();
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「怎么样，${sc()}的乳房贴合磨蹭的柔软度还挺够用的吧？」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「要是觉得用乳房贴着秘处磨舒服，${sc()}就放开手脚使劲帮你蹭个够咯！」`);
        } else if (era.get(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`「用乳房贴住腿间摩擦啊……从受力面积来看，应该还算有效吧。」`);
        } else {
          await era.printAndWait(`「用、用胸部贴着你下面蹭？！你这彻底是个变态吧！」`);
        }
        kojo.乳交 = 1;
        return 0;
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          era.get(`abl:${target}:16`) >= 5 &&
          (kojo.乳交 <= 5 || game.kojo.口上开关 == 2)
        ) {
          if (rand_n(2) == 0) {
            await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「像这样向中间收紧贴磨，感觉够舒服吗？」`);
          } else {
            await era.printAndWait(`「快看快看，你的秘处已经被${sc()}的乳房严严实实裹住了哦！」`);
          }
          kojo.乳交 = 6;
        } else if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.乳交 <= 4 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「这动作对臂力和角度要求好高啊……你真的觉得舒服吗？」`);
          kojo.乳交 = 5;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          era.get(`abl:${target}:16`) >= 5 &&
          (kojo.乳交 <= 3 || game.kojo.口上开关 == 2)
        ) {
          if (rand_n(2) == 0) {
            await era.printAndWait(
              `「放心吧，我会用${sc()}柔软的乳房全力贴紧侍奉你的！」`,
            );
          } else {
            await era.printAndWait(`「忍不住的话，直接在我胸口上发颤攀上顶点也行哦？」`);
          }
          kojo.乳交 = 4;
        } else if (
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.乳交 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「你、你真的有快感吗？有效就好，没白费我力气……」`);
          kojo.乳交 = 3;
        } else if (kojo.乳交 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「唔……拿胸部蹭来蹭去，到底有什么值得这么高兴的嘛……」`);
          kojo.乳交 = 2;
        }
        return 0;
      }
    }
    if (rod_mode === 'dildo') {
      if (kojo.乳交 == 0) {
        mark_first_played();
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「怎么样，${sc()}的乳房把这根假阳具包紧的摩擦力还挺够用的吧？」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「要是觉得用乳房夹着假阳具蹭舒服，${sc()}就放开手脚使劲帮你磨个够咯！」`);
        } else if (era.get(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`「用乳房夹住假阳具摩擦啊……借着绑带传导压力，应该还算有效吧。」`);
        } else {
          await era.printAndWait(`「用、用胸部来夹一根假道具？！你这彻底是个变态吧！」`);
        }
        kojo.乳交 = 1;
        return 0;
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          era.get(`abl:${target}:16`) >= 5 &&
          (kojo.乳交 <= 5 || game.kojo.口上开关 == 2)
        ) {
          if (rand_n(2) == 0) {
            await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「像这样向中间收紧施压夹住器具，感觉够舒服吗？」`);
          } else {
            await era.printAndWait(`「快看快看，你腰间这根假阳具已经被${sc()}的乳房完全吞没了哦！」`);
          }
          kojo.乳交 = 6;
        } else if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.乳交 <= 4 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「夹着硬邦邦的器具上下推对臂力要求好高啊……你真的觉得舒服吗？」`);
          kojo.乳交 = 5;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          era.get(`abl:${target}:16`) >= 5 &&
          (kojo.乳交 <= 3 || game.kojo.口上开关 == 2)
        ) {
          if (rand_n(2) == 0) {
            await era.printAndWait(
              `「放心吧，我会用${sc()}柔软的乳房把这件器具夹稳，全力侍奉你的！」`,
            );
          } else {
            await era.printAndWait(`「忍不住的话，只管挺腰借着器具在胸口磨到顶点也行哦？」`);
          }
          kojo.乳交 = 4;
        } else if (
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.乳交 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「隔着道具你真的有快感吗？有效就好，没白费我力气……」`);
          kojo.乳交 = 3;
        } else if (kojo.乳交 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「唔……拿胸部夹着一根假阳具蹭来蹭去，到底有什么值得这么高兴的嘛……」`);
          kojo.乳交 = 2;
        }
        return 0;
      }
    }
    if (kojo.乳交 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「怎么样，${sc()}的乳房包裹感还挺够用的吧？」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「要是觉得用乳房夹着舒服，${sc()}就放开手脚使劲帮你蹭个够咯！」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「用乳房夹住摩擦啊……从受力面积来看，应该还算有效吧。」`);
      } else {
        await era.printAndWait(`「用、用胸部来干这个？！你这彻底是个变态吧！」`);
      }
      // CFLAG:TARGET:333  = 1（变量语义：CFLAG 族，TARGET:333）
      kojo.乳交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.乳交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「像这样向中间收紧施压，感觉够舒服吗？」`);
        } else {
          await era.printAndWait(`「快看快看，你的阴茎已经被${sc()}的乳房完全吞没了哦！」`);
        }
        // CFLAG:333  = 6（变量语义：CFLAG 族，333）
        kojo.乳交 = 6;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.乳交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「这动作对臂力和角度要求好高啊……你真的觉得舒服吗？」`);
        // CFLAG:333  = 5（变量语义：CFLAG 族，333）
        kojo.乳交 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.乳交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「放心吧，我会用${sc()}柔软的乳房全力侍奉你的！」`,
          );
        } else {
          await era.printAndWait(`「忍不住的话，直接一口气射在胸口上也行哦？」`);
        }
        // CFLAG:333  = 4（变量语义：CFLAG 族，333）
        kojo.乳交 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.乳交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「你、你真的有快感吗？有效就好，没白费我力气……」`);
        // CFLAG:333  = 3（变量语义：CFLAG 族，333）
        kojo.乳交 = 3;
      } else if (kojo.乳交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……拿胸部蹭来蹭去，到底有什么值得这么高兴的嘛……」`);
        // CFLAG:333  = 2（变量语义：CFLAG 族，333）
        kojo.乳交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 33) {
    const rod_mode = player_rod_mode();
    if (rod_mode === 'female') {
      if (kojo.股间性交 == 0) {
        mark_first_played();
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「快看快看，两处敏感部位紧贴在腿根滑来滑去的，摩擦系数意外地低呢♪」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「腿根严丝合缝贴在一起摩擦吗……心跳和体温全都直接传过来了呢。」`);
        } else {
          await era.printAndWait(`「光是在大腿缝里这样蹭来蹭去，到底有什么乐子可言……」`);
        }
        kojo.股间性交 = 1;
        return 0;
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          era.get(`talent:${target}:0`) == 1 &&
          (kojo.股间性交 <= 5 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(
            `「喂，光靠股间表层摩擦真的能让你满足吗？${sc()}对非侵入式刺激的实感还不太了解呢。」`,
          );
          kojo.股间性交 = 6;
        } else if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.股间性交 <= 4 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(
            `「喂，只在外面贴合摩擦你真的就够了吗？${sc()}总觉得还可以再进一步呢。」`,
          );
          kojo.股间性交 = 5;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          era.get(`talent:${target}:0`) == 1 &&
          (kojo.股间性交 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(
            `「${sc()}已经憋到极限了！腿根贴得这么烫，干脆再靠紧一点互相摩擦吧！」`,
          );
          kojo.股间性交 = 4;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          (kojo.股间性交 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(
            `「两处湿热越蹭越滑，要是动作再大一点彻底纠缠在一块儿……那该怎么办呢？啊哈哈♪」`,
          );
          kojo.股间性交 = 3;
        } else if (kojo.股间性交 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「看你的表情，光是这样隔着腿根贴合摩擦就挺受用嘛……」`);
          kojo.股间性交 = 2;
        }
        return 0;
      }
    }
    if (rod_mode === 'dildo') {
      if (kojo.股间性交 == 0) {
        mark_first_played();
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「快看快看，假阳具的前端已经滑到${sc()}的腿根缝隙边上了哦，真不打算直接推进来？」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「只用假阳具在股间表面摩擦吗……我都做好迎接它进入的准备了呢。」`);
        } else {
          await era.printAndWait(`「拿一根假道具在大腿缝里这样蹭来蹭去，到底有什么乐子可言……」`);
        }
        kojo.股间性交 = 1;
        return 0;
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          era.get(`talent:${target}:0`) == 1 &&
          (kojo.股间性交 <= 5 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(
            `「喂，光拿器具在表面摩擦真的能让你满足吗？${sc()}对这种非插入式刺激的实感还不太了解呢。」`,
          );
          kojo.股间性交 = 6;
        } else if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.股间性交 <= 4 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(
            `「喂，只在外面拿假阳具摩擦你真的就够了吗？${sc()}总觉得差了最关键的一步，有点遗憾呢。」`,
          );
          kojo.股间性交 = 5;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          era.get(`talent:${target}:0`) == 1 &&
          (kojo.股间性交 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(
            `「${sc()}已经憋到极限了！这件器具一直在外侧蹭着，干脆直接送进来吧！」`,
          );
          kojo.股间性交 = 4;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          (kojo.股间性交 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(
            `「要是你一不小心滑手，把这根假阳具顺势推进${sc()}体内了……那该怎么办呢？啊哈哈♪」`,
          );
          kojo.股间性交 = 3;
        } else if (kojo.股间性交 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「看你的表情，光是这样拿假阳具隔着腿根摩擦就挺受用嘛……」`);
          kojo.股间性交 = 2;
        }
        return 0;
      }
    }
    if (kojo.股间性交 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「快看快看，龟头已经滑到${sc()}的阴道口边上了哦，真不打算直接进来？」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「只在股间表面摩擦吗……我都做好受孕的觉悟了，好想让你直接插进里面啊。」`);
      } else {
        await era.printAndWait(`「光是在大腿缝里这样蹭来蹭去，到底有什么乐子可言……」`);
      }
      // CFLAG:TARGET:334  = 1（变量语义：CFLAG 族，TARGET:334）
      kojo.股间性交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`talent:${target}:0`) == 1 &&
        (kojo.股间性交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「喂，光在表面摩擦真的能让你满足吗？${sc()}对非插入式刺激的实感还不太了解呢。」`,
        );
        // CFLAG:334  = 6（变量语义：CFLAG 族，334）
        kojo.股间性交 = 6;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.股间性交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「喂，只在外面摩擦你真的就够了吗？${sc()}总觉得差了最关键的一步，有点遗憾呢。」`,
        );
        // CFLAG:334  = 5（变量语义：CFLAG 族，334）
        kojo.股间性交 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`talent:${target}:0`) == 1 &&
        (kojo.股间性交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「${sc()}已经憋到极限了！明明这么想让你插进阴道深处，明明这么想真正结合啊！」`,
        );
        // CFLAG:334  = 4（变量语义：CFLAG 族，334）
        kojo.股间性交 = 4;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.股间性交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「要是你一不小心手滑，把阴茎顺势捅进${sc()}的阴道里了……那该怎么办呢？啊哈哈♪」`,
        );
        // CFLAG:334  = 3（变量语义：CFLAG 族，334）
        kojo.股间性交 = 3;
      } else if (kojo.股间性交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「看你的表情，光是这样隔着腿根摩擦就挺受用嘛……」`);
        // CFLAG:334  = 2（变量语义：CFLAG 族，334）
        kojo.股间性交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 34) {
    if (kojo.骑乘位 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) == 1) {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「这一天我期待好久了！主导权和你的阴茎，现在都归我来掌控吧！」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「终于轮到${sc()}主动跨上来怀你的孩子了吗？太好了，我等不及了！」`,
          );
        } else if (has_body_gap(target, 34)) {
          await era.printAndWait(
            `「别处早被你折腾得站都站不稳了，居然还要我自己跨坐上去交出第一次吗？你这是存心逼着我自己迈过底线！」`,
          );
          await era.printAndWait(
            `${target_name}双膝跪在你身侧，满脸不甘，发软的腰肢却在你注视下悬在半空。`,
          );
        } else {
          await era.printAndWait(`「居然让我自己坐上去动……你这人实在太无耻了！」`);
        }
      } else {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「嘿，你就这么想让${sc()}在上面主导进度啊？」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「自己掌控深浅、把阴茎整个吃到底的感觉……老实说，我一点也不讨厌哦。」`);
        } else if (has_body_gap(target, 34)) {
          await era.printAndWait(
            `「明知道我别处已经敏感得藏不住反应了，还偏要让我自己掌握深浅……你的恶趣味真是精准得让人火大！」`,
          );
          await era.printAndWait(
            `${target_name}撑在你胸前的手掌骤然收紧，极力想稳住呼吸，耳垂却早已红得透亮。`,
          );
        } else {
          await era.printAndWait(`「还要我自己动腰……可恶！」`);
        }
      }
      // CFLAG:TARGET:335  = 1（变量语义：CFLAG 族，TARGET:335）
      kojo.骑乘位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.骑乘位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「来吧来吧，光靠我动还不够，你也从下面用力往上顶${sc()}啊！」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「${sc()}卖力扭腰的实操演示，你可得睁大眼睛好好看清楚哦！」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「腰完全停不下来了！你也快用阴茎从下面狠狠顶我吧！」`);
        } else {
          await era.printAndWait(`「哈啊！就是这个角度，从下面狠狠往上贯通我吧♪」`);
        }
        // CFLAG:335  = 6（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.骑乘位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「可别想留手哦，我要把你的精液一滴不剩地全榨进子宫里♪」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「快看快看，阴茎胀得这么紧，精液马上就要射出来了吧！」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「还不够还不够，好想被你的阴茎更深更猛地贯通啊，啊哈哈♪」`);
        } else {
          await era.printAndWait(
            `「要射了！把你的精液再多射一些到最深处来！啊啊啊♪」`,
          );
        }
        // CFLAG:335  = 5（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 5;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (kojo.骑乘位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「糟了……${sc()}的腰根本不听大脑指挥，自己动起来了！」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「居然逼着${sc()}自己跨上来动……可恶，这感觉怎么……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「哈啊、哈啊……唔嗯！顶得太深了♪」`);
        } else {
          await era.printAndWait(`「不行啊！你别趁我往下坐的时候突然往上顶！」`);
        }
        // CFLAG:335  = 4（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.骑乘位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔，知道了知道了。跨在你身上自己动就行了吧？」`);
        // CFLAG:335  = 3（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 3;
      } else if (kojo.骑乘位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「居然让${sc()}自己做这种下流动作……太屈辱了！」`);
        // CFLAG:335  = 2（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 35) {
    if (kojo.全身擦洗 == 0 && allow_legacy_resist_first(target)) {
      if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「喂，你平时就喜欢去这种泡泡浴风俗店吗？」`);
      } else {
        await era.printAndWait(`「感觉简直跟风俗按摩女似的……呃。」`);
      }
      // CFLAG:TARGET:336  = 1（变量语义：CFLAG 族，TARGET:336）
      kojo.全身擦洗 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.全身擦洗 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「快看快看，用${sc()}滑溜溜的肌肤贴着你全身摩擦，感觉怎么样？很舒服吧♪」`,
        );
        // CFLAG:336  = 5（变量语义：CFLAG 族，336）
        kojo.全身擦洗 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.全身擦洗 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「这具身体现在可是只属于你的哦……抹满泡沫之后，滑嫩得刚刚好呢。」`);
        // CFLAG:336  = 4（变量语义：CFLAG 族，336）
        kojo.全身擦洗 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.全身擦洗 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「浑身都裹满泡沫了呢……这种全身接触的侍奉，你还满意吗？」`);
        // CFLAG:336  = 3（变量语义：CFLAG 族，336）
        kojo.全身擦洗 = 3;
      } else if (kojo.全身擦洗 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「喂，搓到这种程度总该合格了吧？真是麻烦死了。」`);
        // CFLAG:336  = 2（变量语义：CFLAG 族，336）
        kojo.全身擦洗 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 36) {
    if (kojo.骑乘位肛交 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「能像这样自己跨坐上去吞下阴茎，亲手控制肛交的深度……简直像做梦一样！」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「唔嗯，用肛门稳稳含住了呢……连心跳都传上来了♪」`);
      } else {
        await era.printAndWait(`「要我自己坐上去做肛交……这么离谱的屈辱还是头一遭！」`);
      }
      // CFLAG:TARGET:337  = 1（变量语义：CFLAG 族，TARGET:337）
      kojo.骑乘位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.骑乘位肛交 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「不行了！${sc()}的肛门热得像要融化了！」`);
        } else {
          await era.printAndWait(
            `「${sc()}每次往下一坐，快感就从肛门顺着脊髓直冲大脑了！」`,
          );
        }
        // CFLAG:337  = 7（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.骑乘位肛交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${sc()}刚一扭腰，你就眼睛都不眨地盯着结合处看呢♪」`);
        // CFLAG:337  = 6（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.骑乘位肛交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「啊啊，难以置信！肛门里面又烫又麻，简直要融化了♪」`);
        } else {
          await era.printAndWait(`「肛、肛门要失控了！不行，刺激太强了，好有感觉♪」`);
        }
        // CFLAG:337  = 5（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.骑乘位肛交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「看仔细了哦，${sc()}的肛门是怎么把你的阴茎一点点吞进去的。」`);
        // CFLAG:337  = 4（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.骑乘位肛交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「唔……既然你非要看这种肛交，那${sc()}奉陪到底就是了！」`,
        );
        // CFLAG:337  = 3（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 3;
      } else if (kojo.骑乘位肛交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「痛、好痛啊！太撑了，${sc()}真的受不了了！」`);
        // CFLAG:337  = 2（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 37) {
    if (kojo.肛门侍奉 == 0 && allow_legacy_resist_first(target)) {
      if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「居然让我用舌头去舔排泄口……你的嗜好还真够猎奇的啊。」`);
      } else {
        await era.printAndWait(`「不、不要！怎么能让我去舔那种地方啊，呜呜！」`);
      }
      // CFLAG:TARGET:338  = 1（变量语义：CFLAG 族，TARGET:338）
      kojo.肛门侍奉 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.肛门侍奉 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「像这样把舌尖探进肛门褶皱里打转，你很受用吧？」`);
        // CFLAG:338  = 5（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.肛门侍奉 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.print(`「你的肛门，已经被${sc()}舔得干干净净了哦♪」`);
        // CFLAG:338  = 4（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.肛门侍奉 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「行吧，舔一舔就行了对吧？事先确认一下，你刚才有彻底洗干净吗？」`);
        // CFLAG:338  = 3（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 3;
      } else if (kojo.肛门侍奉 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「呜呜……唔、呜呜，真是受够了……」`);
        // CFLAG:338  = 2（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 40) {
    if (kojo.打屁股 == 0 && allow_legacy_resist_first(target)) {
      await era.printAndWait(`「呀啊！好痛、住手！快饶了${sc()}吧！」`);
      // CFLAG:TARGET:341  = 1（变量语义：CFLAG 族，TARGET:341）
      kojo.打屁股 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.打屁股 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「啊啊，再多打几下吧♪痛觉信号转成快感的阈值就在这儿，快继续鞭策我吧♪」`,
        );
        // CFLAG:TARGET:341  = 5（变量语义：CFLAG 族，TARGET:341）
        kojo.打屁股 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.打屁股 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「啊啊，请再用力一点打！${target_name}的臀部已经发烫了，快再多惩罚我一下吧♪」`,
        );
        // CFLAG:TARGET:341  = 4（变量语义：CFLAG 族，TARGET:341）
        kojo.打屁股 = 4;
        return 0;
      } else if (
        era.get(`mark:${target}:0`) == 3 &&
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.打屁股 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「啊啊、咿啊！好烫、唔啊！」`);
        // CFLAG:TARGET:341  = 3（变量语义：CFLAG 族，TARGET:341）
        kojo.打屁股 = 3;
        return 0;
      } else if (kojo.打屁股 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「痛、好痛啊！${sc()}明明什么错事也没干，干嘛打人啊！」`);
        // CFLAG:TARGET:341  = 2（变量语义：CFLAG 族，TARGET:341）
        kojo.打屁股 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 41) {
    if (kojo.鞭 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「咿呀啊啊！这一鞭的痛觉传导居然这么直接！」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「咿呀啊、唔啊！好辣！」`);
      } else {
        await era.printAndWait(`「住手、快住……呜啊啊！」`);
      }
      // CFLAG:TARGET:342  = 1（变量语义：CFLAG 族，TARGET:342）
      kojo.鞭 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.鞭 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「咿呀啊啊！再来，再用力抽吧♪痛感直接冲进脑髓变成快感了，太奇妙了♪」`,
        );
        // CFLAG:TARGET:342  = 9（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 9;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.鞭 <= 7 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「咿呀啊啊！再来、再用力点♪居然真的越抽越有感觉了♪」`,
        );
        // CFLAG:TARGET:342  = 8（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 8;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.鞭 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「咿呀啊啊！痛、这也太痛了吧！」`);
        // CFLAG:TARGET:342  = 7（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 7;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.鞭 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「咿呀啊！再来、再用力一点！狠狠管教不听话的${target_name}吧♪」`,
        );
        // CFLAG:TARGET:342  = 6（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.鞭 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「咿呀啊！再来、再用力点，再多管教我几下！」`,
        );
        // CFLAG:TARGET:342  = 5（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.鞭 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「咿呀啊！好痛、火辣辣的……」`);
        // CFLAG:TARGET:342  = 4（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 4;
      } else if (
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.鞭 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「再来！再用力抽吧，把这套痛觉开发进行到底！」`);
        // CFLAG:TARGET:342  = 3（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 3;
      } else if (kojo.骑乘位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「住手！痛、好痛啊！」`);
        // CFLAG:TARGET:342  = 2（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 42) {
    if (kojo.针 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「打算扎在哪个穴位或者敏感带上呢？嗯，选好了吗？」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「一想到细针噗哧刺破皮肤的感觉，浑身神经居然都跟着兴奋起来了呢。」`,
        );
      } else {
        await era.printAndWait(`「哈哈，区区针刺而已，平时做抽血实验我早就习以为常了！」`);
      }
      // CFLAG:TARGET:343  = 1（变量语义：CFLAG 族，TARGET:343）
      kojo.针 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.针 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「扎进去之后再轻轻捻动针尾……这种尖锐的麻痒感，${sc()}最喜欢了♪」`,
        );
        // CFLAG:TARGET:343  = 9（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 9;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.针 <= 7 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔、呜呜！一下子就刺进皮下了！」`);
        // CFLAG:TARGET:343  = 8（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 8;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.针 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「呜、唔呜，看来${sc()}的痛觉神经阈值还需要进一步开发呢……」`,
        );
        // CFLAG:TARGET:343  = 7（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 7;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.针 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「有、有感觉了♪冰凉的金属细针正一点点刺进${sc()}的皮肤里♪」`,
        );
        // CFLAG:TARGET:343  = 6（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.针 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……啊，针尖进去了！」`);
        // CFLAG:TARGET:343  = 5（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.针 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「呜、好痛啊！别乱晃手！」`);
        // CFLAG:TARGET:343  = 4（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 4;
      } else if (
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.针 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「不行啊……再这样扎下去，${sc()}的痛觉和快感回路要彻底混在一起了！」`,
        );
        // CFLAG:TARGET:343  = 3（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 3;
      } else if (kojo.针 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「咿呀啊啊！停下、好痛啊！」`);
        // CFLAG:TARGET:343  = 2（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 43 && era.get(`tequip:${target}:43`)) {
    if (kojo.眼罩 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「蒙上眼睛切断视觉输入，剩下的感官变量就只剩触觉和听觉了？有意思，正好当成感官剥夺实验！」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「就算把眼睛蒙起来也没用哦，凭你的脚步声和体温，我照样算得出你在哪儿。」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「喂，不过是块遮光布而已，别以为蒙住眼睛我就摸不清你的动向了！」`);
      }
      // CFLAG:TARGET:344  = 1（变量语义：CFLAG 族，TARGET:344）
      kojo.眼罩 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.眼罩 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「接下来想碰我哪里，要不要干脆让我来报坐标？我猜得可准了，来吧♪」`);
        // CFLAG:TARGET:344  = 9（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 9;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 7 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「看不见的时候，靠听觉和气流就能定位，误差绝对在半寸以内……喂，别故意放轻脚步耍赖啊！」`);
        // CFLAG:TARGET:344  = 8（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 8;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.眼罩 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「蒙上眼罩之后，连你呼吸的轻重快慢都听得一清二楚，触觉也跟着敏锐了好几倍呢。」`);
        // CFLAG:TARGET:344  = 7（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 7;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.眼罩 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「看不见也没关系啊，你的手只要稍微一顿，我就知道你下一步想碰哪儿了。」`);
        // CFLAG:TARGET:344  = 6（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「都到这种默契程度了，遮不遮眼睛对我的反应根本没差嘛。」`);
        // CFLAG:TARGET:344  = 5（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.眼罩 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「黑布顶多遮住我的眼睛，可遮不住你靠过来时那股熟悉的热度。」`);
        // CFLAG:TARGET:344  = 4（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 4;
      } else if (
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「视觉一被剥夺，皮肤的敏感度就直线上升……这倒是很典型的感官代偿现象呢。」`);
        // CFLAG:TARGET:344  = 3（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 3;
      } else if (kojo.眼罩 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「我才不是在害怕！只是突然被切断视觉情报，大脑一时还没适应罢了！」`);
        // CFLAG:TARGET:344  = 2（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 43 && ((era.get(`tequip:${target}:43`) || 0) == 0)) {
    if (
      era.get(`talent:${target}:76`) == 1 &&
      (kojo.眼罩着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「啊，把眼罩摘掉了？光一下子照进来还有点刺眼呢，正好对照一下恢复视觉后的感官差。」`);
      // CFLAG:380  = 3（变量语义：CFLAG 族，380）
      kojo.眼罩着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) == 1 &&
      (kojo.眼罩着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「摘下来吧，刚才在黑暗里待久了，现在重新看见你的脸还挺安心的。」`);
      // CFLAG:380  = 2（变量语义：CFLAG 族，380）
      kojo.眼罩着脱 = 2;
    } else if (kojo.眼罩着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「总算肯拿下来了啊？眼前一黑的感觉可真让人烦躁。」`);
      // CFLAG:380  = 1（变量语义：CFLAG 族，380）
      kojo.眼罩着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 44 && era.get(`tequip:${target}:44`)) {
    if (kojo.绳子 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「尽管绑紧一点吧！勒痕、压迫感和动弹不得的拘束感，全都是绝佳的感官刺激呢♪」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「我喜欢你绑得紧实一点，绳结勒进皮肤的时候，反而特别有归属感呢。」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「嗯……打算先把我的双手绑起来吗？手法倒挺利落。」`);
      }
      // CFLAG:TARGET:345  = 1（变量语义：CFLAG 族，TARGET:345）
      kojo.绳子 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.绳子 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「哈啊，面对完全动弹不得的${sc()}，你接下来打算怎么处置呢？我可是很期待的哦♪」`,
        );
        // CFLAG:TARGET:345  = 9（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 9;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.绳子 <= 7 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「呵呵，浑身都被捆得动弹不得了呢……神经像过电一样酥麻，这种拘束快感真叫人上瘾啊。」`,
        );
        // CFLAG:TARGET:345  = 8（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 8;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.绳子 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯，${sc()}的课题还没拓展到束缚学领域……抱歉，这方面暂时给不出好数据。」`);
        // CFLAG:TARGET:345  = 7（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 7;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.绳子 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「这下彻底动弹不得了……行吧，既然都捆成这样了，${sc()}就乖乖当你的专属俘虏吧♪」`,
        );
        // CFLAG:TARGET:345  = 6（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.绳子 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「哈，全身都被绑死了呢。真是拿你没办法，偏偏就吃你这一套。」`,
        );
        // CFLAG:TARGET:345  = 5（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.绳子 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「虽然麻绳捆绑在解剖学上没什么效率可言，不过只要对手是你，怎么绑都挺舒服的。」`,
        );
        // CFLAG:TARGET:345  = 4（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 4;
      } else if (
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.绳子 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「呵，四肢完全受限了呢……嘴上说着真伤脑筋，身体倒挺配合的吧？」`);
        // CFLAG:TARGET:345  = 3（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 3;
      } else if (kojo.绳子 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「只是限制物理行动而已，这种拘束程度，${sc()}早就习惯了。」`);
        // CFLAG:TARGET:345  = 2（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 44 && ((era.get(`tequip:${target}:44`) || 0) == 0)) {
    if (
      era.get(`talent:${target}:76`) == 1 &&
      (kojo.绳子着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「这就解开了？我还以为你要把束缚耐受实验做到最后呢♪」`);
      // CFLAG:385  = 2（变量语义：CFLAG 族，385）
      kojo.绳子着脱 = 2;
    } else if (
      era.get(`talent:${target}:85`) == 1 &&
      (kojo.绳子着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「其实一直绑到结束也无所谓啊，被你彻底锁死的感觉还不赖。」`);
      // CFLAG:385  = 2（变量语义：CFLAG 族，385）
      kojo.绳子着脱 = 2;
    } else if (kojo.绳子着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「松绑了？看来这轮采集已经够数了吧。」`);
      // CFLAG:385  = 1（变量语义：CFLAG 族，385）
      kojo.绳子着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 45 && era.get(`tequip:${target}:45`)) {
    if (kojo.口塞 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「唔咕……呼呜、呜嗯♪」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「呜嘎、唔咕……呼嗯♪」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔咕！呼嘎、唔嗯！」`);
      }
      // CFLAG:TARGET:346  = 1（变量语义：CFLAG 族，TARGET:346）
      kojo.口塞 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.口塞 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔呼♪呜咕……呼嗯、唔呼♪」`);
        await era.printAndWait(`${target_name}眼尾泛红，口涎顺着口塞边缘滑落，鼻翼翕动着发出急促的闷哼。`);
        // CFLAG:TARGET:346  = 9（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 9;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.口塞 <= 7 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔咕、呼呜……呜嗯、唔呼♪」`);
        await era.printAndWait(`${target_name}咬着硅胶球剧烈喘息，眼底却透出近乎亢奋的专注。`);
        // CFLAG:TARGET:346  = 8（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 8;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.口塞 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔咕♪呼呜、呜嗯♪」`);
        // CFLAG:TARGET:346  = 7（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 7;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.口塞 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哈呼♪唔咕……呼呜、哈呼♪」`);
        await era.printAndWait(`${target_name}隔着口塞发出短促闷哼，湿润的眼眸直勾勾盯着你，呼吸越来越急。`);
        // CFLAG:TARGET:346  = 6（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.口塞 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哈呼、唔呜……呼嗯、哈咕♪」`);
        await era.printAndWait(`${target_name}发不出完整的音节，只轻晃着脑袋，喉间滚出愉悦的鼻音。`);
        // CFLAG:TARGET:346  = 5（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.口塞 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔嘎、呜咕……呼嗯♪」`);
        // CFLAG:TARGET:346  = 4（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 4;
      } else if (
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.口塞 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔嘎、呼咕……呜嗯♪」`);
        // CFLAG:TARGET:346  = 3（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 3;
      } else if (kojo.口塞 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔咕！呼呜……呜嘎！」`);
        // CFLAG:TARGET:346  = 2（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 45 && ((era.get(`tequip:${target}:45`) || 0) == 0)) {
    if (
      era.get(`talent:${target}:76`) == 1 &&
      (kojo.口塞着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「噗哈……终、终于拿下来了？刚想记下口腔失声时的神经亢奋度，结果一个字都念不出来。」`);
      // CFLAG:386  = 3（变量语义：CFLAG 族，386）
      kojo.口塞着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) == 1 &&
      (kojo.口塞着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「哈呼……下颌关节都酸了。不过看你这么开心，这点代价也算值吧。」`);
      // CFLAG:386  = 2（变量语义：CFLAG 族，386）
      kojo.口塞着脱 = 2;
    } else if (kojo.口塞着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「哈啊、哈啊……剥夺发声能力可真够屈辱的，你这恶趣味真该写进案例集。」`);
      // CFLAG:386  = 1（变量语义：CFLAG 族，386）
      kojo.口塞着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 46 && era.get(`tequip:${target}:46`)) {
    if (kojo.灌肠肛塞 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「先说好，灌肠在淫魔学文献里属于肠道预处理工序，可不算正式性行为……不过流速和胀感数据我还是会记的。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「用接近体温的温水就够了，别乱调浓度，乖乖按标准数值来。」`);
      } else {
        await era.printAndWait(`「既然是既定流程，那就随你吧。别指望肠道黏膜能给出什么像样的快感反馈。」`);
      }
      // CFLAG:TARGET:347  = 1（变量语义：CFLAG 族，TARGET:347）
      kojo.灌肠肛塞 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.灌肠肛塞 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「今天也走这套标准工序吗？注液量和括约肌耐受阈值，${sc()}都已经背得滚瓜烂熟了。」`);
        // CFLAG:347  = 7（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.灌肠肛塞 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「液体灌进去以后，肠道自己就开始蠕动收缩了……这可是平滑肌自主反射，不是${sc()}在主动迎合。」`);
        // CFLAG:347  = 6（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.灌肠肛塞 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「再往里灌也没用，直肠扩张带来的只是内压刺激，才不是什么快感……唔，稍微慢一点。」`);
        // CFLAG:347  = 5（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.灌肠肛塞 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「注液量由你定吧，剩下的排泄反射和腹压，我自己想办法扛住。」`);
        // CFLAG:347  = 4（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.灌肠肛塞 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「肠壁在发紧……这是典型的迷走神经蠕动反射，和我的主观意志无关。」`);
        // CFLAG:347  = 3（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 3;
      } else if (kojo.灌肠肛塞 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「只是腹腔发胀而已，别一直盯着我的表情看，怪别扭的。」`);
        // CFLAG:347  = 2（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 55) {
    if (kojo.放置PLAY == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「要把我晾在一边吗？行啊，趁你没空搭理我，我正好把魔界孕育学那篇论文在脑子里过一遍。」`);
      } else {
        await era.printAndWait(`「就这样原地待命就行了吧？正好让我静下来整理思路。」`);
      }
      // CFLAG:356  = 1（变量语义：CFLAG 族，356）
      kojo.放置PLAY = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`palam:${target}:5`) >= PALAMLV[3] &&
        (kojo.放置PLAY <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「别说，被你冷落一会儿反而更有观测价值。心跳和分泌物的变化，我都默默记在心里了。」`);
        // CFLAG:356  = 4（变量语义：CFLAG 族，356）
        kojo.放置PLAY = 4;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.放置PLAY <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「你离开的这段时间，我把空白间隔一秒一秒都数清楚了……下次别让我等太久。」`);
        // CFLAG:356  = 3（变量语义：CFLAG 族，356）
        kojo.放置PLAY = 3;
      } else if (kojo.放置PLAY <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「反正空着也是空着，我自己找点实验假设推演一下。」`);
        // CFLAG:356  = 2（变量语义：CFLAG 族，356）
        kojo.放置PLAY = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 56) {
    if (kojo.交谈 == 0) {
      mark_first_played();
      if (era.get(`tequip:${target}:53`)) {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「初次见面，各位观众，我是前勇者${target_name}，感谢大家准时收看本期实证影像。」`,
          );
          await era.printAndWait(
            `「${sc()}现在对拯救世界、讨伐魔王那些陈词滥调已经彻底没兴趣了。」`,
          );
          await era.printAndWait(
            `「目前${sc()}专攻的唯一课题，就是淫魔学说里追求极致快感的做爱技法。」`,
          );
          await era.printAndWait(
            `「这具身体接下来会产生怎样的淫乱蜕变，请各位睁大眼睛，好好见证第一手实验样本吧♪」`,
          );
          await era.printAndWait(
            `${target_name}一边对着镜头侃侃而谈，一边刻意舒展身躯，毫不遮掩地展露身体曲线……`,
          );
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「初次见面，我是前勇者${target_name}。感谢各位今天前来旁听这场特别发布。」`,
          );
          await era.printAndWait(
            `「${sc()}早就把拯救世界、对抗邪恶那套无聊剧本扔进废纸堆了。」`,
          );
          await era.printAndWait(
            `「眼下${sc()}最热衷的研究课题，就是如何用这具身体怀上魔王的孩子。」`,
          );
          await era.printAndWait(
            `${maybe_opener('profile', target, 0.15)}「这个身体一步步孕育魔界结晶的过程，各位就好好看着、别眨眼吧。」`,
          );
          await era.printAndWait(
            `${target_name}说着便向镜头大方舒展身体，眉眼间满是毫不掩饰的得意……`,
          );
        } else {
          await era.printAndWait(`「对着镜头表演这种环节，我的台词就免了吧，怪蠢的。」`);
        }
      } else {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「顺便聊聊吧。淫魔文献里对快感阈值的记载太笼统了，还是拿你做对照实验更有意思。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「难得停下来聊两句？正好，我刚整理出几条关于魔族受孕周期的新假说，你听听看。」`);
        } else {
          await era.printAndWait(`「与其闲聊浪费时间，不如直接核对上一轮的生理数据来得干脆。」`);
        }
      }
      // CFLAG:357  = 1（变量语义：CFLAG 族，357）
      kojo.交谈 = 1;
      return 0;
    } else {
      if (era.get(`tequip:${target}:53`)) {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.交谈 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(
            `「又见面了，各位。我是沉迷淫魔学说的肉奴隶${target_name}，承蒙一直以来的关注。」`,
          );
          await era.printAndWait(
            `「${sc()}这具活体样本最近开发得越来越顺手，淫乱度简直直线上升呢。」`,
          );
          await era.printAndWait(
            `「能够诱发最高等级快感的魔界性爱，今天也要继续展开深度实测了哦♪」`,
          );
          await era.printAndWait(
            `${maybe_opener('profile', target, 0.15)}「身体还会出现什么意想不到的敏感反应，大家就从头到尾看仔细吧。」`,
          );
          await era.printAndWait(
            `${target_name}神色自若地对着镜头舒展四肢，语气像在主持一场得意洋洋的学术发表……`,
          );
          // CFLAG:357  = 4（变量语义：CFLAG 族，357）
          kojo.交谈 = 4;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          (kojo.交谈 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(
            `「又见面了，我是魔王专属的爱奴隶${target_name}。多谢各位长期捧场。」`,
          );
          await era.printAndWait(
            `「为了达成最完美的受孕条件，今天也要为了怀上孩子而认真交合呢……对吧？」`,
          );
          await era.printAndWait(
            `「光是在脑海里模拟自己怀上魔王之子的画面……哈啊，骨盆深处就已经热得快要高潮了。」`,
          );
          await era.printAndWait(
            `「亲眼看着这具身体孕育出魔王的血脉吧，这可是最棒的魔界恶研究成果。」`,
          );
          await era.printAndWait(
            `${target_name}一边笑着对镜头宣告，一边轻抚小腹，肆意舒展着身体……`,
          );
          // CFLAG:357  = 3（变量语义：CFLAG 族，357）
          kojo.交谈 = 3;
        } else if (kojo.交谈 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「这种离谱的拍摄布置，事前可没写进实验大纲里。」`);
          // CFLAG:357  = 2（变量语义：CFLAG 族，357）
          kojo.交谈 = 2;
        }
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.交谈 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「别光顾着聊天啊，刚才那套刺激手法的原理我还没问清楚呢。」`);
          // CFLAG:357  = 4（变量语义：CFLAG 族，357）
          kojo.交谈 = 4;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          (kojo.交谈 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「跟你说话的时候我老爱走神，满脑子都在盘算下次怎么才能更快怀上你的孩子。」`);
          // CFLAG:357  = 3（变量语义：CFLAG 族，357）
          kojo.交谈 = 3;
        } else if (kojo.交谈 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「聊什么都无所谓，反正最后都会被你绕回实验本身吧。」`);
          // CFLAG:357  = 2（变量语义：CFLAG 族，357）
          kojo.交谈 = 2;
        }
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 123) {
    const rod_mode = player_rod_mode();
    if (rod_mode === 'female') {
      if (kojo.乳夹口交 == 0) {
        mark_first_played();
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「乳头夹和舔舐侍奉同时上？行，但我先提醒一句，痛觉信号太强的话，我可没法保证舌尖不走神。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「乳头在解剖学上本来就不是拿来夹的，一边挨夹一边给你舔，疼起来我可不会硬装没事。」`);
        } else if (era.get(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`「痛觉神经和快感通路是分开传导的，别指望夹着胸口再让我舔你就能把两者混为一谈。」`);
        } else {
          await era.printAndWait(`「两头同时施加刺激，就算身体有反应，我也只承认那不过是神经反射。」`);
        }
        kojo.乳夹口交 = 1;
        return 0;
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.乳夹口交 <= 4 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「左边松两档，右边再拧紧一格，具体参数由我来报，主人只管敞开双腿配合就行♪」`);
          kojo.乳夹口交 = 5;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          (kojo.乳夹口交 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「夹子的咬合点让我自己挑吧，那里最贴近肋间神经末梢，舔起来也更专注。」`);
          kojo.乳夹口交 = 4;
        } else if (
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.乳夹口交 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「痛感越过阈值后转化成麻痒……唔，这只是中枢神经的交叉串扰，才不是喜欢。」`);
          kojo.乳夹口交 = 3;
        } else if (kojo.乳夹口交 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「痛度还在可记录的误差范围内，你继续，舔舐我不会停的。」`);
          kojo.乳夹口交 = 2;
        }
        return 0;
      }
    }
    if (rod_mode === 'dildo') {
      if (kojo.乳夹口交 == 0) {
        mark_first_played();
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「乳头夹和含弄假阳具同时上？行，但我先提醒一句，痛觉信号太强的话，我可没法保证嘴上不走神。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「乳头在解剖学上本来就不是拿来夹的，一边挨夹一边含器具，疼起来我可不会硬装没事。」`);
        } else if (era.get(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`「痛觉神经和快感通路是分开传导的，别指望用夹子配合一根假道具就能把两者混为一谈。」`);
        } else {
          await era.printAndWait(`「胸口夹着铁片还要含假阳具，就算身体有反应，我也只承认那不过是神经反射。」`);
        }
        kojo.乳夹口交 = 1;
        return 0;
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.乳夹口交 <= 4 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「左边松两档，右边再拧紧一格，具体参数由我来报，主人扶稳腰间器具配合就行♪」`);
          kojo.乳夹口交 = 5;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          (kojo.乳夹口交 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「夹子的咬合点让我自己挑吧，那里最贴近肋间神经末梢，侍奉道具时传导最干脆。」`);
          kojo.乳夹口交 = 4;
        } else if (
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.乳夹口交 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「痛感越过阈值后转化成麻痒……唔，这只是中枢神经的交叉串扰，才不是喜欢。」`);
          kojo.乳夹口交 = 3;
        } else if (kojo.乳夹口交 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「痛度还在可记录的误差范围内，你继续，含弄道具我不会停的。」`);
          kojo.乳夹口交 = 2;
        }
        return 0;
      }
    }
    if (kojo.乳夹口交 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「乳头夹和口腔侍奉同时上？行，但我先提醒一句，痛觉信号太强的话，我可没法保证嘴上不走神。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「乳头在解剖学上本来就不是拿来夹的，疼起来我可不会硬装没事。」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「痛觉神经和快感通路是分开传导的，别指望用夹子就能把两者混为一谈。」`);
      } else {
        await era.printAndWait(`「两头同时施加刺激，就算身体有反应，我也只承认那不过是神经反射。」`);
      }
      // CFLAG:TARGET:360  = 1（变量语义：CFLAG 族，TARGET:360）
      kojo.乳夹口交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.乳夹口交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「左边松两档，右边再拧紧一格，具体参数由我来报，主人只管配合就行♪」`);
        // CFLAG:360  = 5（变量语义：CFLAG 族，360）
        kojo.乳夹口交 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.乳夹口交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「夹子的咬合点让我自己挑吧，那里最贴近肋间神经末梢，刺激传导最干脆。」`);
        // CFLAG:360  = 4（变量语义：CFLAG 族，360）
        kojo.乳夹口交 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.乳夹口交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「痛感越过阈值后转化成麻痒……唔，这只是中枢神经的交叉串扰，才不是喜欢。」`);
        // CFLAG:360  = 3（变量语义：CFLAG 族，360）
        kojo.乳夹口交 = 3;
      } else if (kojo.乳夹口交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「痛度还在可记录的误差范围内，你继续，嘴上我不会停的。」`);
        // CFLAG:360  = 2（变量语义：CFLAG 族，360）
        kojo.乳夹口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 125) {
    const rod_mode = player_rod_mode();
    if (rod_mode === 'female') {
      if (kojo.口交时自慰 == 0) {
        mark_first_played();
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「嘴上细细舔着你的秘处，手上还得兼顾自己的性器？这种多线程实操效率倒挺高。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「要我自己动手也行，反正手是我的，怎么揉弄我比你清楚。」`);
        } else if (era.get(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`「舔舐侍奉叠加自主自慰……好，这个复合刺激组合我记进样本表了。」`);
        } else {
          await era.printAndWait(`「让我一个人同时处理两套工序，你这要求也太会压榨人了吧。」`);
        }
        kojo.口交时自慰 = 1;
        return 0;
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.口交时自慰 <= 4 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「下面那只手的频率归我控，什么时候停下来等你攀上顶点，也得由我说了算，主人♪」`);
          kojo.口交时自慰 = 5;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          (kojo.口交时自慰 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「手上的节拍我已经定好了，舌尖照着同一拍子跟进就行。」`);
          kojo.口交时自慰 = 4;
        } else if (
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.口交时自慰 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「手上先起头，嘴上再顺势舔吮，多线程作业最讲究先后顺序。」`);
          kojo.口交时自慰 = 3;
        } else if (kojo.口交时自慰 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「真要同时兼顾太勉强了，错开拍子轮流来行不行？」`);
          kojo.口交时自慰 = 2;
        }
        return 0;
      }
    }
    if (rod_mode === 'dildo') {
      if (kojo.口交时自慰 == 0) {
        mark_first_played();
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「嘴里含着你的假阳具，手上还得兼顾自己的性器？这种多线程实操效率倒挺高。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「要我自己动手也行，反正手是我的，怎么揉弄我比你清楚。」`);
        } else if (era.get(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`「侍奉器具叠加自主自慰……好，这个复合刺激组合我记进样本表了。」`);
        } else {
          await era.printAndWait(`「让我一个人同时伺候假阳具又顾自己，你这要求也太会压榨人了吧。」`);
        }
        kojo.口交时自慰 = 1;
        return 0;
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.口交时自慰 <= 4 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「下面那只手的频率归我控，什么时候停下来等你借器具攀上顶点，也得由我说了算，主人♪」`);
          kojo.口交时自慰 = 5;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          (kojo.口交时自慰 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「手上的节拍我已经定好了，含弄假阳具也照着同一拍子跟进就行。」`);
          kojo.口交时自慰 = 4;
        } else if (
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.口交时自慰 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「手上先起头，嘴里再顺势含吮器具，多线程作业最讲究先后顺序。」`);
          kojo.口交时自慰 = 3;
        } else if (kojo.口交时自慰 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「真要同时兼顾太勉强了，错开拍子轮流来行不行？」`);
          kojo.口交时自慰 = 2;
        }
        return 0;
      }
    }
    if (kojo.口交时自慰 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「嘴里含着你的阴茎，手上还得兼顾自己的性器？这种多线程实操效率倒挺高。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「要我自己动手也行，反正手是我的，怎么揉弄我比你清楚。」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「口腔侍奉叠加自主自慰……好，这个复合刺激组合我记进样本表了。」`);
      } else {
        await era.printAndWait(`「让我一个人同时处理两套工序，你这要求也太会压榨人了吧。」`);
      }
      // CFLAG:TARGET:361  = 1（变量语义：CFLAG 族，TARGET:361）
      kojo.口交时自慰 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.口交时自慰 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「下面那只手的频率归我控，什么时候停下来等你射精，也得由我说了算，主人♪」`);
        // CFLAG:361  = 5（变量语义：CFLAG 族，361）
        kojo.口交时自慰 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.口交时自慰 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「手上的节拍我已经定好了，嘴上照着同一拍子跟进就行。」`);
        // CFLAG:361  = 4（变量语义：CFLAG 族，361）
        kojo.口交时自慰 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.口交时自慰 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「手上先起头，嘴里再顺势吞吐，多线程作业最讲究先后顺序。」`);
        // CFLAG:361  = 3（变量语义：CFLAG 族，361）
        kojo.口交时自慰 = 3;
      } else if (kojo.口交时自慰 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「真要同时兼顾太勉强了，错开拍子轮流来行不行？」`);
        // CFLAG:361  = 2（变量语义：CFLAG 族，361）
        kojo.口交时自慰 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 126) {
    const rod_mode = player_rod_mode();
    if (rod_mode === 'female') {
      if (kojo.手搓口交 == 0) {
        mark_first_played();
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「手指只是辅助揉弄，主体还是唇舌对花核的刺激，主次关系可得分清楚。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「中途换手容易打乱频率，我尽量帮你把指尖揉按的拍子保持一致。」`);
        } else if (era.get(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`「手指轻轻拨开外侧、舌尖专攻敏感核心，这样协作稳定性高得多。」`);
        } else {
          await era.printAndWait(`「这种手口并用的手法书上没画过图解，我就按自己的理解直接来了。」`);
        }
        kojo.手搓口交 = 1;
        return 0;
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.手搓口交 <= 4 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「指压与舔舐速度由我来微调，你只要如实汇报快感到了哪一阶段就行，主人♪」`);
          kojo.手搓口交 = 5;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          (kojo.手搓口交 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「你秘处最敏感的按压点和舔舐角度我都记牢了，不用再重复一遍。」`);
          kojo.手搓口交 = 4;
        } else if (
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.手搓口交 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「指腹温热和唾液润滑系数我都算进去了，这下刺激应该够均匀了吧？」`);
          kojo.手搓口交 = 3;
        } else if (kojo.手搓口交 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「用手配合唇舌侍奉确实更省力，这一点我承认。」`);
          kojo.手搓口交 = 2;
        }
        return 0;
      }
    }
    if (rod_mode === 'dildo') {
      if (kojo.手搓口交 == 0) {
        mark_first_played();
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「手掌扶稳假阳具只是辅助，主体还是口腔与舌面，主次关系可得分清楚。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「中途换手容易让器具偏位，我尽量帮你把推弄的拍子保持一致。」`);
        } else if (era.get(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`「两只手分工协作，一只稳住绑带基座、一只上下摩擦假阳具，这样稳定性高得多。」`);
        } else {
          await era.printAndWait(`「拿手口并用去伺候假道具，书上没画过图解，我就按自己的理解直接来了。」`);
        }
        kojo.手搓口交 = 1;
        return 0;
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.手搓口交 <= 4 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「推压器具的轻重与速度由我来微调，你只要如实汇报快感到了哪一阶段就行，主人♪」`);
          kojo.手搓口交 = 5;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          (kojo.手搓口交 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「这件假阳具往哪个方向施力最能牵动你的敏感点我都记牢了，不用再重复一遍。」`);
          kojo.手搓口交 = 4;
        } else if (
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.手搓口交 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「掌心摩擦和唾液润滑系数我都算进去了，这件器具滑起来应该够顺畅了吧？」`);
          kojo.手搓口交 = 3;
        } else if (kojo.手搓口交 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「用手扶稳假阳具配合口腔侍奉确实更省力，这一点我承认。」`);
          kojo.手搓口交 = 2;
        }
        return 0;
      }
    }
    if (kojo.手搓口交 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「手掌只是辅助套弄，主体还是口腔与舌面，主次关系可得分清楚。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「中途换手容易打乱频率，我尽量帮你把套弄的拍子保持一致。」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「两只手分工协作，一只握稳根部、一只上下撸动，这样稳定性高得多。」`);
      } else {
        await era.printAndWait(`「这种手口并用的手法书上没画过图解，我就按自己的理解直接来了。」`);
      }
      // CFLAG:TARGET:362  = 1（变量语义：CFLAG 族，TARGET:362）
      kojo.手搓口交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.手搓口交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「握力与摩擦速度由我来微调，你只要如实汇报快感到了哪一阶段就行，主人♪」`);
        // CFLAG:362  = 5（变量语义：CFLAG 族，362）
        kojo.手搓口交 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.手搓口交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「你阴茎最敏感的握法和压迫点我都记牢了，不用再重复一遍。」`);
        // CFLAG:362  = 4（变量语义：CFLAG 族，362）
        kojo.手搓口交 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.手搓口交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「掌心温度和唾液润滑系数我都算进去了，这下触感应该够均匀了吧？」`);
        // CFLAG:362  = 3（变量语义：CFLAG 族，362）
        kojo.手搓口交 = 3;
      } else if (kojo.手搓口交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「用手配合口腔侍奉确实更省力，这一点我承认。」`);
        // CFLAG:362  = 2（变量语义：CFLAG 族，362）
        kojo.手搓口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 127) {
    const rod_mode = player_rod_mode();
    if (rod_mode === 'female') {
      if (kojo.真空口交 == 0) {
        mark_first_played();
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「所谓真空吸吮，原理就是口腔负压差。只要唇部密闭抽够气压，吸吮花核我照样能复现。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「用双唇贴紧秘处把空气抽空而已，原理很简单，看我试一次。」`);
        } else if (era.get(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`「放心，牙齿绝对不会磕到敏感处，唇形密闭我早就私下练熟了。」`);
        } else {
          await era.printAndWait(`「像这样死死吸住，连你也没法随便乱动了吧？」`);
        }
        kojo.真空口交 = 1;
        return 0;
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.真空口交 <= 4 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「舌面紧紧抵着花核，我保持负压不动，你只管顺势发颤就好，主人♪」`);
          kojo.真空口交 = 5;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          (kojo.真空口交 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「一直维持口腔负压吸吮，脸颊和舌根都很酸，换气的间隔得由我来定。」`);
          kojo.真空口交 = 4;
        } else if (
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.真空口交 <= 2 || game.kojo.口上开关 == 2)
        ) {
          kojo.真空口交 = 3;
        } else if (kojo.真空口交 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「抽成真空之后松开，气压差会带来明显的吸附水声……唔，声音真响。」`);
          kojo.真空口交 = 2;
        }
        return 0;
      }
    }
    if (rod_mode === 'dildo') {
      if (kojo.真空口交 == 0) {
        mark_first_played();
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「所谓真空吸吮，原理就是口腔负压差。就算对象是光滑的假阳具，只要气压抽够我照样能复现。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「把口腔里的空气抽空贴紧这件假阳具而已，原理很简单，看我试一次。」`);
        } else if (era.get(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`「放心，牙齿不会刮到器具表面，唇形包裹我早就私下练熟了。」`);
        } else {
          await era.printAndWait(`「像这样死死吸住道具往外拉，连绑带都绷紧了吧？」`);
        }
        kojo.真空口交 = 1;
        return 0;
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.真空口交 <= 4 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「舌面紧紧贴着假阳具前端，等你自己往深处送，我保持负压不动，主人♪」`);
          kojo.真空口交 = 5;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          (kojo.真空口交 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「一直维持口腔负压吸着器具，脸颊和舌根都很酸，换气的间隔得由我来定。」`);
          kojo.真空口交 = 4;
        } else if (
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.真空口交 <= 2 || game.kojo.口上开关 == 2)
        ) {
          kojo.真空口交 = 3;
        } else if (kojo.真空口交 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「对着光滑器具抽成真空再往外退，气压差会带来明显的吸附阻力……唔，声音真响。」`);
          kojo.真空口交 = 2;
        }
        return 0;
      }
    }
    if (kojo.真空口交 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「所谓真空吸吮，原理就是口腔负压差。只要把气压抽够，这种技巧我照样能复现。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「把口腔里的空气抽空贴紧阴茎而已，原理很简单，看我试一次。」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「放心，牙齿绝对不会磕到，唇形包裹我早就私下练熟了。」`);
      } else {
        await era.printAndWait(`「像这样死死吸住，连你也没法随便乱动了吧？」`);
      }
      // CFLAG:TARGET:363  = 1（变量语义：CFLAG 族，TARGET:363）
      kojo.真空口交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.真空口交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「舌面紧紧贴着龟头，等你自己往深处顶，我保持负压不动，主人♪」`);
        // CFLAG:363  = 5（变量语义：CFLAG 族，363）
        kojo.真空口交 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.真空口交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「一直维持口腔负压，脸颊和舌根都很酸，换气的间隔得由我来定。」`);
        // CFLAG:363  = 4（变量语义：CFLAG 族，363）
        kojo.真空口交 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.真空口交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        // CFLAG:363  = 3（变量语义：CFLAG 族，363）
        kojo.真空口交 = 3;
      } else if (kojo.真空口交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「抽成真空之后往外退，气压差会带来明显的吸附阻力……唔，声音真响。」`);
        // CFLAG:363  = 2（变量语义：CFLAG 族，363）
        kojo.真空口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 69) {
    if (kojo.六九式 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「互相用嘴侍奉对方的性器，从博弈论看倒挺公平。我这边也会同步记录你的反应数据。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「六九式要一边吞吐一边承受舌尖刺激，大脑同时处理两路信号还真有点吃紧。」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「比谁先忍不住停下来？这种幼稚的胜负规则未免太无聊了吧。」`);
      } else {
        await era.printAndWait(`「你从上面压下来，重心不好平衡，害我差点咬到自己。」`);
      }
      // CFLAG:TARGET:364  = 1（变量语义：CFLAG 族，TARGET:364）
      kojo.六九式 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.六九式 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「你停我也停，这叫双向同步反馈，可不是什么心有灵犀，主人♪」`);
        // CFLAG:364  = 5（变量语义：CFLAG 族，364）
        kojo.六九式 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.六九式 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          target_is_male()
            ? `「这一轮换个顺序，你先用嘴伺候我下面，我再跟着伺候你。」`
            : `「这一轮换个顺序，你先舔我的阴蒂，我再跟着伺候你。」`,
        );
        // CFLAG:364  = 4（变量语义：CFLAG 族，364）
        kojo.六九式 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.六九式 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「维持这个倒扣姿势腿有点发麻，撑不了太久啊。」`);
        // CFLAG:364  = 3（变量语义：CFLAG 族，364）
        kojo.六九式 = 3;
      } else if (kojo.六九式 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「上下位置倒过来也行，我不挑体位，只要方便发挥就行。」`);
        // CFLAG:364  = 2（变量语义：CFLAG 族，364）
        kojo.六九式 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 124) {
    const rod_mode = player_rod_mode();
    if (rod_mode === 'female') {
      if (kojo.深喉 == 0) {
        mark_first_played();
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「要我把整个舌面尽可能往最深处探入舔舐吗？行，我会严格按解剖角度发力。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「脸压得太紧导致换气困难纯粹是空间受限，可别误会成我在讨厌你。」`);
        } else if (era.get(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`「长时间深舔的舌根耐力其实能靠训练提上去，相关技巧我在典籍上读到过。」`);
        } else {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「贴紧压下来以后我会在心里默数三秒，到点就松开让我换气，别硬压。」`);
        }
        kojo.深喉 = 1;
        return 0;
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.真空口交 <= 4 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「舌尖探多深由我来报数，主人只要按我给的节拍压稳腰身就行♪」`);
          kojo.深喉 = 5;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          (kojo.真空口交 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「快喘不过气的时候，我会自己调整鼻息压下去，不用你替我操心。」`);
          kojo.深喉 = 4;
        } else if (
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.真空口交 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「舌尖探到这个深度就已经够刺激了，再把我的脸往里压根本没有解剖学意义。」`);
          kojo.深喉 = 3;
        } else if (kojo.真空口交 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「虽然被你压得有点闷，但鼻腔通道还畅通着，这点我心里有数。」`);
          kojo.深喉 = 2;
        }
        return 0;
      }
    }
    if (rod_mode === 'dildo') {
      if (kojo.深喉 == 0) {
        mark_first_played();
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「咽喉本来是呼吸和进食通道，把硬质假阳具顶进来会触发会厌软骨闭合，这是生理反射。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「器具顶得太深引发干呕纯粹是解剖结构限制，可别误会成我在讨厌你。」`);
        } else if (era.get(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`「咽反射其实能靠脱敏训练压下去，拿假阳具做适应训练的案例我在书上读到过。」`);
        } else {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「这件器具顶到喉口以后我会在心里默数三秒，到点就退，别硬压。」`);
        }
        kojo.深喉 = 1;
        return 0;
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.真空口交 <= 4 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「这根假阳具能吞多深由我来报数，主人只要严格按我给的刻度推进就行♪」`);
          kojo.深喉 = 5;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          (kojo.真空口交 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「器具抵住喉口涌起咽反射时，我会自己调整呼吸压下去，不用你替我操心。」`);
          kojo.深喉 = 4;
        } else if (
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.真空口交 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「假阳具顶到舌根深处就已经够了，再硬往食道口塞根本没有解剖学意义。」`);
          kojo.深喉 = 3;
        } else if (kojo.真空口交 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「硬质器具顶得人直发呕，不过胃里空着也吐不出什么，这点我心里有数。」`);
          kojo.深喉 = 2;
        }
        return 0;
      }
    }
    if (kojo.深喉 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「咽喉本来是呼吸和进食通道，会厌软骨遇到异物会自动闭合，这是生理反射。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「顶得太深引发干呕纯粹是解剖结构限制，可别误会成我在讨厌你。」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「咽反射其实能靠脱敏训练压下去，相关技巧我在医书上读到过。」`);
      } else {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「顶到喉口以后我会在心里默数三秒，到点就退，别硬压。」`);
      }
      // CFLAG:TARGET:365  = 1（变量语义：CFLAG 族，TARGET:365）
      kojo.深喉 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.真空口交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「能吞多深由我来报数，主人只要严格按我给的刻度推进就行♪」`);
        // CFLAG:365  = 5（变量语义：CFLAG 族，365）
        kojo.深喉 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.真空口交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「咽反射涌上来的时候，我会自己调整呼吸压下去，不用你替我操心。」`);
        // CFLAG:365  = 4（变量语义：CFLAG 族，365）
        kojo.深喉 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.真空口交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「顶到舌根深处就已经够刺激了，再硬往食道口塞根本没有解剖学意义。」`);
        // CFLAG:365  = 3（变量语义：CFLAG 族，365）
        kojo.深喉 = 3;
      } else if (kojo.真空口交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「虽然会忍不住干呕，但胃里空着也吐不出什么，这点我心里有数。」`);
        // CFLAG:365  = 2（变量语义：CFLAG 族，365）
        kojo.深喉 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 80) {
    const rod_mode = player_rod_mode();
    if (rod_mode === 'female') {
      if (kojo.强制口交 == 0) {
        mark_first_played();
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「按着我的后脑勺往腿间压也改变不了事实，口腔本来就不是专门拿来干这个的。」`);
        } else if (era.get(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`「想按住我就尽管按，我不会下意识咬伤你的敏感处，这点起码的自控力我还是有的。」`);
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「就算走强制舔舐流程也行，我会把这种粗暴变量的反应原样记进日志。」`);
        }
        kojo.强制口交 = 1;
        return 0;
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.强制口交 <= 4 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「脑袋归你按着，但嘴唇怎么贴合、舌头怎么绕花核，顺序还是由我来定，主人♪」`);
          kojo.强制口交 = 5;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          era.get(`abl:${target}:16`) >= 5 &&
          (kojo.强制口交 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「快憋不住要换气时，我会拍一下你的大腿，到时候记得立刻松手。」`);
          kojo.强制口交 = 4;
        } else if (
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.强制口交 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「往深处按紧也没问题，怎么留出换气缝隙不闷着，我早就摸出门道了。」`);
          kojo.强制口交 = 3;
        } else if (kojo.强制口交 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「这种单方面被按头贴着舔舐的习惯周期，比我原先预估的要长不少啊。」`);
          kojo.强制口交 = 2;
        }
        return 0;
      }
    }
    if (rod_mode === 'dildo') {
      if (kojo.强制口交 == 0) {
        mark_first_played();
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「按着我的后脑勺拿假阳具往里顶也改变不了事实，口腔本来就不是拿来塞道具的。」`);
        } else if (era.get(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`「想按住我就尽管按，我不会拿牙齿硬啃这根假阳具，这点起码的自控力我还是有的。」`);
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「就算走强制道具侍奉流程也行，我会把这种粗暴变量的反应原样记进日志。」`);
        }
        kojo.强制口交 = 1;
        return 0;
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.强制口交 <= 4 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「脑袋归你按着，但嘴里怎么包裹这件器具、舌头怎么绕，顺序还是由我来定，主人♪」`);
          kojo.强制口交 = 5;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          era.get(`abl:${target}:16`) >= 5 &&
          (kojo.强制口交 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「快憋不住要换气时，我会拍一下你的大腿，到时候记得立刻把器具退出来。」`);
          kojo.强制口交 = 4;
        } else if (
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.强制口交 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「拿假阳具往深处按也没问题，怎么避开气管不呛到，我早就摸出门道了。」`);
          kojo.强制口交 = 3;
        } else if (kojo.强制口交 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「这种单方面被按头含弄假阳具的习惯周期，比我原先预估的要长不少啊。」`);
          kojo.强制口交 = 2;
        }
        return 0;
      }
    }
    if (kojo.强制口交 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「按着我的后脑勺往里捅也改变不了事实，口腔本来就不是生殖器官。」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「想按住我就尽管按，我不会下意识咬伤你的，这点起码的自控力我还是有的。」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「就算走强制流程也行，我会把这种粗暴变量的反应原样记进日志。」`);
      }
      // CFLAG:TARGET:381  = 1（变量语义：CFLAG 族，TARGET:381）
      kojo.强制口交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.强制口交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「脑袋归你按着，但嘴里怎么包裹、舌头怎么绕，顺序还是由我来定，主人♪」`);
        // CFLAG:381  = 5（变量语义：CFLAG 族，381）
        kojo.强制口交 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.强制口交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「快憋不住要换气时，我会拍一下你的大腿，到时候记得立刻松手。」`);
        // CFLAG:381  = 4（变量语义：CFLAG 族，381）
        kojo.强制口交 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.强制口交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「往深处按也没问题，怎么避开气管不呛到，我早就摸出门道了。」`);
        // CFLAG:381  = 3（变量语义：CFLAG 族，381）
        kojo.强制口交 = 3;
      } else if (kojo.强制口交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「这种单方面被按头吞吐的习惯周期，比我原先预估的要长不少啊。」`);
        // CFLAG:381  = 2（变量语义：CFLAG 族，381）
        kojo.强制口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 87) {
    const p = piercing_state.p; // 跨 CALL TRAIN_MESSAGE_B 存活的全局单字母变量 p（com87() 写入，见 piercing-state.js）

    if (kojo.穿环 == 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(`「助手还站在旁边围观呢？那关于穿刺痛感的细节我就少说两句吧。」`);
      } else if (era.get(`talent:${target}:76`) == 1) {
        if (chara(target).train.穿环状态 & p) {
          await era.printAndWait(`「刚穿完孔的地方还热辣辣的，金属环已经卡进去了呢。」`);

          if (p == 1) {
            await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「${sc()}的乳头戴上金属环以后，视觉反差倒挺漂亮的嘛♪」`);
          } else if (p == 2) {
            await era.printAndWait(`「${sc()}的肚脐添了个环，线条看着顺眼多了呢。」`);
          } else if (p == 4) {
            await era.printAndWait(`「${sc()}的阴唇穿环以后，光是走路都会摩擦敏感带……这设计挺淫靡的♪」`);
          } else if (p == 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(`「${sc()}的阴茎挂上金属环，在光下还闪闪发亮呢……」`);
            } else {
              await era.printAndWait(`「${sc()}的阴蒂穿了环以后，看着下流得不行，敏感度怕是要爆表了♪」`);
            }
          } else if (p == 16) {
            await era.printAndWait(`「真奇妙的异物感……含在嘴里凉丝丝的，说话都有点大舌头了。」`);
          } else if (p == 32) {
            await era.printAndWait(`「肚脐下方这枚环，迈步时总带着一点微妙的牵扯感。」`);
          } else if (p == 64) {
            await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「锁骨下方也穿了一枚吗？这个位置的痛感神经分布倒挺有意思。」`);
          }
        } else {
          await era.printAndWait(`「这个部位今天没穿环？行，那就留到下回再说。」`);
        }
      } else if (era.get(`talent:${target}:85`) == 1) {
        if (chara(target).train.穿环状态 & p) {
          await era.printAndWait(`「当着你的面换上新穿环，这次的日期和部位我都记在心里了。」`);

          if (p == 1) {
            await era.printAndWait(`「${sc()}的乳头挂上你挑的环，看着真不错，摸起来也会更敏感吧？」`);
          } else if (p == 2) {
            await era.printAndWait(`「${sc()}的肚脐戴上环，就像打上了你的专属标记一样。」`);
          } else if (p == 4) {
            await era.printAndWait(`「${sc()}的阴唇穿了环，以后每次和你交合，摩擦感都会加倍呢。」`);
          } else if (p == 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(`「${sc()}的阴茎挂着你亲手穿的环，亮晶晶的……」`);
            } else {
              await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「${sc()}的阴蒂戴上环以后，变得好下流……不过是你喜欢的样子吧？」`);
            }
          } else if (p == 16) {
            await era.printAndWait(`「嘴里多了一截金属，感觉怪怪的……接吻时会磕到你吗？」`);
          } else if (p == 32) {
            await era.printAndWait(`「大腿内侧这枚环，坐下来的时候总会被肉顶到。」`);
          } else if (p == 64) {
            await era.printAndWait(`「藏在隐秘内侧的这枚，只有你和我才知道它的存在。」`);
          }
        } else {
          await era.printAndWait(`「这次没轮到那个位置啊，我还以为你要一口气全穿满呢。」`);
        }
      } else {
        if (chara(target).train.穿环状态 & p) {
          await era.printAndWait(`「又新加了一个穿环？具体穿在哪个解剖点上，我还没来得及确认。」`);

          if (p == 1) {
            await era.printAndWait(`「乳头上多出这枚金属环，布料稍微蹭过就会发麻，想忽略都难。」`);
          } else if (p == 2) {
            await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「肚脐周围这是第二个穿孔了，你的收集癖真重。」`);
          } else if (p == 4) {
            await era.printAndWait(`「阴部下面那个我自己低头看不见，只能靠牵扯感确认位置。」`);
          } else if (p == 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(`「阴茎穿环居然还能起到物理增敏作用？这点之前的文献里可没细写。」`);
            } else {
              await era.printAndWait(`「阴蒂上被硬穿了个金属环而已，别指望我夸它好看。」`);
            }
          } else if (p == 16) {
            await era.printAndWait(`「口腔里也要穿环？这种折腾法子你大概也是头一回实操吧。」`);
          } else if (p == 32) {
            await era.printAndWait(`「舌头上多了一块冰凉的金属，吞咽都有点别扭。」`);
          } else if (p == 64) {
            await era.printAndWait(`「最后一个放在最不起眼的部位，倒是省得引人注目。」`);
          }
        } else {
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「确认过了，这次身上没多出新孔，算你手下留情。」`);
        }
      }
      // CFLAG:TARGET:348  = 1（变量语义：CFLAG 族，TARGET:348）
      kojo.穿环 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(`「先让助手回避一下吧，身体穿刺这种精细活不适合外人围观。」`);
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.穿环 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (chara(target).train.穿环状态 & p) {
          if (p == 1) {
            await era.printAndWait(`「${sc()}的乳头挂着这枚环，越看越顺眼，轻拉一下就发麻♪」`);
          } else if (p == 2) {
            await era.printAndWait(`「${sc()}的肚脐穿环已经完全长稳了，看着真漂亮。」`);
          } else if (p == 4) {
            await era.printAndWait(`「${sc()}的阴唇穿环把敏感度拉高了一大截，淫魔学说果然诚不欺我♪」`);
          } else if (p == 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(`「${sc()}的阴茎挂着金属环，光影下亮得晃眼……」`);
            } else {
              await era.printAndWait(`「${sc()}的阴蒂加上这枚环，看着下流又带感，快摸摸看♪」`);
            }
          } else if (p == 16) {
            await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「嘴里含着金属环的感觉真怪……不过用来侍奉你，刺激度应该会翻倍吧？」`);
          } else if (p == 32) {
            await era.printAndWait(`「新穿的那个孔还没彻底消肿，你下手摸的时候轻着点。」`);
          } else if (p == 64) {
            await era.printAndWait(`「下面也加了新环，待会儿动作记得比上次放轻些。」`);
          }
        } else {
          await era.printAndWait(`「这次没加新环？那就按现有配置照常实验吧。」`);
        }
        // CFLAG:348  = 4（变量语义：CFLAG 族，348）
        kojo.穿环 = 4;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.穿环 <= 2 || game.kojo.口上开关 == 2)
      ) {
        if (chara(target).train.穿环状态 & p) {
          if (p == 1) {
            await era.printAndWait(`「${sc()}的乳头挂着你的环，光是看着就觉得很漂亮。」`);
          } else if (p == 2) {
            await era.printAndWait(`「${sc()}的肚脐有了这枚环，感觉整个人都彻底归你管了。」`);
          } else if (p == 4) {
            await era.printAndWait(`「${sc()}的阴唇戴上环以后，只属于你一个人看，也挺不错的。」`);
          } else if (p == 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「${sc()}的阴茎挂着这枚环，在灯下闪闪发亮呢……」`);
            } else {
              await era.printAndWait(`「${sc()}的阴蒂穿环后变得这么下流，全是你的杰作啊。」`);
            }
          } else if (p == 16) {
            await era.printAndWait(`「嘴里多了一截环，感觉好奇怪……不过为了你，习惯一下也行。」`);
          } else if (p == 32) {
            await era.printAndWait(`「身上每一枚环的坐标，你都已经烂熟于心了吧？」`);
          } else if (p == 64) {
            await era.printAndWait(`「这个隐秘位置，除了你以外，谁都没资格看见。」`);
          }
        } else {
          await era.printAndWait(`「没穿环的空位，你心里还惦记着下次补上吗？」`);
        }
        // CFLAG:348  = 3（变量语义：CFLAG 族，348）
        kojo.穿环 = 3;
      } else if (kojo.穿环 <= 1 || game.kojo.口上开关 == 2) {
        if (chara(target).train.穿环状态 & p) {
          if (p == 1) {
            await era.printAndWait(`「乳头上的环只要一被蹭到，就会提醒我这是你干的好事。」`);
          } else if (p == 2) {
            await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「肚脐上这枚，我一低头就能看见，想忘都忘不掉。」`);
          } else if (p == 4) {
            await era.printAndWait(`「阴部下面那个，洗澡清洁的时候每次都得小心绕开。」`);
          } else if (p == 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(`「阴茎穿上环之后，触觉反馈和以前完全不一样了。」`);
            } else {
              await era.printAndWait(`「阴蒂上多了一枚环，稍微碰一下就麻得发颤。」`);
            }
          } else if (p == 16) {
            await era.printAndWait(`「嘴里那枚环，每次开口说话都能清楚感觉到它在抵着齿背。」`);
          } else if (p == 32) {
            await era.printAndWait(`「舌头上这枚环，连正常进食都会硌到，真是麻烦。」`);
          } else if (p == 64) {
            await era.printAndWait(`「这枚藏在衣物底下，旁人根本察觉不到，倒也省心。」`);
          }
        } else {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「身上光洁无物，不戴这些累赘也挺好。」`);
        }
        // CFLAG:348  = 2（变量语义：CFLAG 族，348）
        kojo.穿环 = 2;
      }
    }
    return 0;
  }
}

// dog_kojo_12：兽奸专用口上（TEQUIP:89 时由 kojo_message_com_12
// 检查岔来）。与主状态机共用 CFLAG:301-400 计数器（kojo 门面），但只覆盖兽奸
// 语境下可用的指令（爱抚/舔阴/胸爱抚/接吻/舔肛/背后位/背后位肛交/肛珠/眼罩/
// 口交/手淫/骑乘位/肛门侍奉/交谈等）。本地函数，不进 family 分发。
//
// == 兽奸层基调（操作者 2026-10-15 拍板，与 K5 的 DOG 表同规格）==
// **抗拒 → 认命 → 麻木 → 反过来迎合**，比普通调教**更沉**。
// 六档仍用本函数既有的判据（talent:136 最沉 / 76 淫乱 / 85 爱慕 /
// mark:2 阶梯 / 其余最低档），每档含义与普通调教不同：
//   talent:136 → **反过来迎合**（她开始**排程**）；76 → 接受并沉溺；
//   85 → 只肯在你面前承认「依赖」；mark:2==3 → 麻木；==2 → 认命；其余 → 抗拒。
//
// == K12 独有落法（**不许串到别性格**）==
//   · 她**不承认快感、只承认生理现象/反射** ——「这不受我控制」「这是反射」
//     （正文先例：selectcom 17「只是粘膜被弄破了而已……在生物学意义上」）；
//   · 「认命」= 用**术语**把失守合理化（「在生理上没有分别」「这是可预期的」）；
//   · 最高档的「迎合」**不是变热情**，是她开始排程：定角度/节拍/顺序/许可，
//     腔调不变 —— 还是陈述句（全角空格 `　` 分小句、几乎无感叹号、自称 `sc()`、
//     称你「你」、talent:136 起才叫「主人」）。
async function dog_kojo_12(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const kojo = chara(target).kojo;
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%

  if (era_flag.selectcom == 0) {
    if (kojo.爱抚 == 0) {
      if (era.get(`mark:${target}:2`) >= 2) {
        await era.printAndWait(`「唔……我明白了，只是犬科动物的舔舐接触而已，我会配合完成记录。」`);
      } else {
        await era.printAndWait(`「住手！让畜生舔人算什么实验，快把它拉开！」`);
      }
      // CFLAG:301  = 1（变量语义：CFLAG 族，301）
      kojo.爱抚 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) == 1 &&
        (kojo.爱抚 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${sc()}的皮肤对犬舌倒刺的敏感度又提高了……不够，再让它把全身每一寸都舔一遍吧，样本还没采满。」`);
        // CFLAG:301  = 7（变量语义：CFLAG 族，301）
        kojo.爱抚 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.爱抚 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「犬科的嗅觉偏好高脂气味，在皮肤上涂点黄油，它舔起来会更卖力吧。」`);
        // CFLAG:301  = 6（变量语义：CFLAG 族，301）
        kojo.爱抚 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.爱抚 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「既然是你下令要看它舔我……涂点黄油引诱它，是不是就能早点结束？」`);
        // CFLAG:301  = 5（变量语义：CFLAG 族，301）
        kojo.爱抚 = 5;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.爱抚 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「我知道了，我会保持静止不挣扎……不过是皮肤沾上唾液而已。」`);
        // CFLAG:301  = 4（变量语义：CFLAG 族，301）
        kojo.爱抚 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 2 &&
        (kojo.爱抚 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「别、别让它凑过来……嘴里的腥味太重了，停下。」`);
        // CFLAG:301  = 3（变量语义：CFLAG 族，301）
        kojo.爱抚 = 3;
      } else if (
        ((era.get(`mark:${target}:2`) || 0) <= 1) &&
        (kojo.爱抚 <= 1 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「不要！把这只狗弄走，别让它的舌头碰我！」`);
        // CFLAG:301  = 2（变量语义：CFLAG 族，301）
        kojo.爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 1) {
    if (kojo.舔阴 == 0) {
      if (era.get(`talent:${target}:0`) == 1) {
        await era.printAndWait(`「唔……居然让狗去舔尚未经历过交合的性器，你连起码的卫生标准都不要了吗！」`);
      } else {
        await era.printAndWait(`「唔……阴蒂和黏膜这么敏感的部位，让畜生用粗糙的舌头舔，太离谱了……」`);
      }
      // CFLAG:302  = 1（变量语义：CFLAG 族，302）
      kojo.舔阴 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) == 1 &&
        (kojo.舔阴 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${sc()}的阴部分泌物对犬类这么有吸引力吗？呵呵，舌面摩擦的频率正合适，尽管舔吧。」`);
        // CFLAG:302  = 6（变量语义：CFLAG 族，302）
        kojo.舔阴 = 6;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.舔阴 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「连外阴和阴蒂也要涂黄油吗？倒确实能测出它的最高舔舐频率。」`);
        // CFLAG:302  = 5（变量语义：CFLAG 族，302）
        kojo.舔阴 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.舔阴 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「这个部位也要按你的要求涂上黄油吗？……真是恶劣的指令。」`);
        // CFLAG:302  = 4（变量语义：CFLAG 族，302）
        kojo.舔阴 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.舔阴 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「遵命……涂上黄油让它舔干净就行了吧。只要当成纯粹的物理摩擦就好。」`);
        // CFLAG:302  = 3（变量语义：CFLAG 族，302）
        kojo.舔阴 = 3;
      } else if (kojo.舔阴 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔，太恶心了……让犬只舔舐人类性器，这严重违背生物伦理啊！」`);
        // CFLAG:302  = 2（变量语义：CFLAG 族，302）
        kojo.舔阴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 5) {
    if (kojo.胸爱抚 == 0) {
      if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「别让它的牙碰到胸部！快把它叫停！」`);
      } else {
        await era.printAndWait(`「唔……湿热又粗糙的舌面刮过乳头，真让人不舒服。」`);
      }
      // CFLAG:TARGET:306  = 1（变量语义：CFLAG 族，TARGET:306）
      kojo.胸爱抚 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) == 1 &&
        (kojo.胸爱抚 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「犬齿轻嗑在乳头上，酥麻得像过电一样……哈啊，痛觉和快感的临界点全乱套了♪」`);
        // CFLAG:306  = 6（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 6;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.胸爱抚 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哈啊，犬类居然也会吮吸人类乳头……这种跨物种吸吮反射还真挺带感。」`);
        // CFLAG:306  = 5（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.胸爱抚 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哈啊……既然你爱看，就让它继续吸吮胸部吧，反正很快就会麻木。」`);
        // CFLAG:306  = 4（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 4;
      } else if (
        era.get(`abl:${target}:1`) >= 3 &&
        (kojo.胸爱抚 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「咕……乳头居然对狗的舌头起了勃起反应……这只是机械刺激，不是我的意愿……」`);
        // CFLAG:306  = 3（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 3;
      } else if (kojo.胸爱抚 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「太卑劣了……被野兽啃咬胸部，除了厌恶什么感觉都没有。」`);
        // CFLAG:306  = 2（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 6) {
    if (kojo.接吻 == 0 && game.train.初吻与自我口上) {
      if (era.get(`talent:${target}:136`) == 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「等等，居然要我和犬只做口腔黏膜直接接触……这连基础检疫都过不了吧？」`);
      } else if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「初吻居然要交代给一只跨物种实验体……算了，就当补全异常样本吧。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「先记一笔，我的初吻竟然是以这种方式被你剥夺的……」`);
      } else {
        await era.printAndWait(`「跨物种口腔接触，这一项耻辱记录我会一字不差记进日志里。」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      kojo.接吻 = 1;
      return 0;
    } else if (kojo.接吻 == 0) {
      if (era.get(`talent:${target}:136`) == 1) {
        await era.printAndWait(`「与犬类的口腔接触数据，我照例记进日志，别打断我。」`);
      } else if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「跨物种唾液交换的耐受实验，我之前倒是在禁书里读到过类似记载。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「连让狗舔嘴这种指令我都照办了，这下算通过你的测试了吧？」`);
      } else {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「犬舌与唇部黏膜的接触面积，我会冷静估算出来的。」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      kojo.接吻 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) == 1 &&
        (kojo.接吻 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「这只狗的口腔气味我都认熟了，舌头伸进来的时候竟然不觉得排斥……记录已经彻底失控了。」`);
        // CFLAG:307  = 6（变量语义：CFLAG 族，307）
        kojo.接吻 = 6;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.接吻 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「再让它深舔一次口腔吧，就当补充跨物种唾液相容性数据。」`);
        // CFLAG:307  = 5（变量语义：CFLAG 族，307）
        kojo.接吻 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.接吻 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「说到底，接吻和黏膜接触在生理上并没有本质区别……我这么告诉自己。」`);
        // CFLAG:307  = 4（变量语义：CFLAG 族，307）
        kojo.接吻 = 4;
      } else if (
        era.get(`abl:${target}:10`) >= 2 &&
        (kojo.接吻 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「狗舌头直接钻进嘴里，这种失控变量完全在我的计算之外。」`);
        // CFLAG:307  = 3（变量语义：CFLAG 族，307）
        kojo.接吻 = 3;
      } else if (kojo.接吻 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「别让它的嘴凑过来！这种无意义的卫生风险不在研究范围里！」`);
        // CFLAG:307  = 2（变量语义：CFLAG 族，307）
        kojo.接吻 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 9) {
    if (kojo.舔肛 == 0) {
      if (era.get(`talent:${target}:136`) == 1) {
        await era.printAndWait(`「先声明清楚，肛门是排泄器官，让犬类舔舐这里毫无学术价值……唔，舌头贴上来了。」`);
      } else if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「犬类口腔菌群加上肠道菌群，交叉感染的风险你考虑过吗？」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「既然是你安排的，别一直盯着我被狗舔肛门时的表情看。」`);
      } else {
        await era.printAndWait(`「随便你折腾吧，反正肛门周围不会产生什么性快感。」`);
      }
      // CFLAG:TARGET:310  = 1（变量语义：CFLAG 族，TARGET:310）
      kojo.舔肛 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) == 1 &&
        (kojo.舔肛 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「肛门褶皱已经被它的舌头舔得彻底发软了……别停，按现在的频率继续，我要记完这组峰值数据。」`);
        // CFLAG:310  = 6（变量语义：CFLAG 族，310）
        kojo.舔肛 = 6;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.舔肛 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「再让它舔下去，肠液和分泌物会比刚才渗得更快，这倒在淫魔学说的预料之中。」`);
        // CFLAG:310  = 5（变量语义：CFLAG 族，310）
        kojo.舔肛 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.舔肛 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「它的舌尖顶进来了……括约肌自己松开了，这不是我允许它松的！」`);
        // CFLAG:310  = 4（变量语义：CFLAG 族，310）
        kojo.舔肛 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.舔肛 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「肛门收缩只是纯粹的局部神经反射，不代表任何主观意愿。」`);
        // CFLAG:310  = 3（变量语义：CFLAG 族，310）
        kojo.舔肛 = 3;
      } else if (kojo.舔肛 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「让狗滚开！那里是排泄器官，别让它乱舔！」`);
        // CFLAG:310  = 2（变量语义：CFLAG 族，310）
        kojo.舔肛 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 21) {
    if (kojo.背后位 == 0) {
      if (era.get(`talent:${target}:0`) == 1) {
        if (era.get(`talent:${target}:136`) == 1) {
          await era.printAndWait(
            target_is_male()
              ? `${maybe_opener('cheek', target, 0.15)}「哈啊……初次后庭侵入居然要由犬科样本来完成？荒谬透了，可${sc()}的脉搏为什么飙得这么快！」`
              : `${maybe_opener('cheek', target, 0.15)}「哈啊……处女膜居然要由犬科阴茎来物理突破？荒谬透了，可${sc()}的脉搏为什么飙得这么快！」`,
          );
        } else if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「以未交合样本进行跨物种交配实测吗……嘴上说违背伦理，好奇心倒确实被勾起来了♪」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「等一下，跨物种存在严格的生殖隔离，理论上根本不可能受孕……你该不会真想看我怀上魔兽的种吧？」`);
        } else {
          await era.printAndWait(
            target_is_male()
              ? `「住手！物种隔离摆在这里，让狗从背后侵犯人类后穴太反常了！」`
              : `「住手！物种隔离摆在这里，让狗从背后插入人类阴道太反常了！」`,
          );
        }
      } else {
        if (era.get(`talent:${target}:136`) == 1) {
          await era.printAndWait(
            target_is_male()
              ? `「犬科特有的充血球状膨大正在抵住后穴入口……哈啊，理性记录已经撑不住了，${sc()}居然在期待异种交尾！」`
              : `「犬科特有的充血球状膨大正在抵住阴道口……哈啊，理性记录已经撑不住了，${sc()}居然在期待异种交尾！」`,
          );
        } else if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「嗯，跨物种交配实测正式开始吗？为了采集完整数据，${sc()}会配合摆好体位的。」`,
          );
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「按照魔界遗传学，魔力干涉下说不定真会打破生殖隔离……我明明只想怀上你的孩子啊……」`);
        } else {
          await era.printAndWait(`「咕呜！别让它压在我背上……已经够了，快停下来！」`);
        }
      }
      // CFLAG:322  = 1（变量语义：CFLAG 族，322）
      kojo.背后位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) == 1 &&
        (kojo.背后位 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            target_is_male()
              ? `${maybe_opener('cheek', target, 0.15)}「哈啊、呜！犬科阴茎的球结卡死在后穴深处了……数据全乱了，${sc()}的理智彻底崩盘！」`
              : `${maybe_opener('cheek', target, 0.15)}「哈啊、呜！犬科阴茎的球结卡死在阴道深处了……数据全乱了，${sc()}的理智彻底崩盘，居然还想记录受精成功率！」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            target_is_male()
              ? `「嗯啊、不行了……肠壁自己绞紧了野兽的性器，学术观测彻底失守，${sc()}快要变成只懂承欢的实验品了♪」`
              : `「嗯啊、不行了……阴道壁自己绞紧了野兽的性器，学术观测彻底失守，${sc()}快要变成只懂交尾的实验品了♪」`,
          );
        } else {
          await era.printAndWait(`「正在进行异种交配呢……犬只的体温、抽插频率、深处成结的胀痛，${sc()}全都在一边颤抖一边记进脑子里♪」`);
        }
        // CFLAG:322  = 7（变量语义：CFLAG 族，322）
        kojo.背后位 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.背后位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「哦，今天也安排了跨物种交配实验吗？正好对比一下淫魔学说里的异种刺激曲线，我来配合吧。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「随时都能继续下一组采样哦？这台犬科样本的体力可比预期持久多了。」`);
        } else {
          await era.printAndWait(`「明白了，维持四肢着地的受孕体位对吧？交给我来配合。」`);
        }
        // CFLAG:322  = 6（变量语义：CFLAG 族，322）
        kojo.背后位 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.背后位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「等等，要是真因为魔力变异怀上了，那可不是你的孩子啊……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「照染色体配对规律看，应该不会受孕吧……偏偏心里还是发慌。」`);
        } else {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「比起羞耻，我现在更担心人畜共患病，万一影响以后怀你的孩子怎么办？」`);
        }
        // CFLAG:322  = 5（变量语义：CFLAG 族，322）
        kojo.背后位 = 5;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (kojo.背后位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「咕呜……阴道壁居然对狗的抽插起了反应……不行，这只是黏膜充血反射……」`);
        // CFLAG:322  = 4（变量语义：CFLAG 族，322）
        kojo.背后位 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.背后位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「又是跨物种交配测试吗？……我知道了，我会照流程趴好的。」`);
        // CFLAG:322  = 3（变量语义：CFLAG 族，322）
        kojo.背后位 = 3;
      } else if (kojo.背后位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「呜咕……受够了！让野兽在背后这样顶弄，这根本不是正常实验！」`);

        // CFLAG:322  = 2（变量语义：CFLAG 族，322）
        kojo.背后位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 27) {
    if (kojo.背后位肛交 == 0) {
      if (era.get(`talent:${target}:136`) == 1) {
        await era.printAndWait(`「先搞清楚解剖结构，直肠不是交配腔，让狗往这里硬挤会撕裂黏膜的！」`);
      } else if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「肠壁比阴道薄得多，犬科性器一旦充血膨胀，损伤可是不可逆的。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「我拒绝！让狗从后面顶进肛门，这一项根本不在我同意的实验范围里！」`);
      } else {
        await era.printAndWait(`「这一条可没写进同意书里，快把狗拉走！」`);
      }
      // CFLAG:TARGET:328  = 1（变量语义：CFLAG 族，TARGET:328）
      kojo.背后位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「后穴已经完全适应犬科性器的尺寸了……别乱动，让我把臀部角度调准再让它进。」`);
        } else {
          await era.printAndWait(`「这次的润滑剂用量由我来定，按这个比例涂抹，就算它在肠道里膨胀也不会撕裂，主人。」`);
        }
        // CFLAG:328  = 7（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「直肠肌肉已经记住犬类阴茎的形状了，今天不用涂那么多润滑剂也吞得进去。」`);
        } else {
          await era.printAndWait(`「要把肛门当成跨物种交配的第二回路来测试吗？我可以配合，主人。」`);
        }
        // CFLAG:328  = 6（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「润滑再多补一点吧，我可不想因为这只狗把肠壁弄伤。」`);
        } else {
          await era.printAndWait(`「按住它慢一点！直肠本来就不是为了容纳野兽性器长的！」`);
        }
        // CFLAG:328  = 5（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.背后位肛交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「它顶进来的时候我会自己数拍子调整呼吸，别催我。」`);
        // CFLAG:328  = 4（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「直肠的痛觉和快感本是两条神经通路，现在两边同时在发烫……这不受我控制。」`);
        // CFLAG:328  = 3（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 3;
      } else if (kojo.背后位肛交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「括约肌是我主动放松防止撕裂的，仅此一项是我允许的，别曲解成配合。」`);
        // CFLAG:328  = 2（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 30) {
    if (kojo.手淫 == 0) {
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「连人工采精这种活都要我亲手给狗做吗？」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「手是我的，握着狗的性器上下套弄也是我做的……你到底想收集什么数据？」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「给犬只刺激勃起这种事，不能用采精器械代替吗？」`);
      } else {
        await era.printAndWait(`「好吧，就当是兽医学人工采精实操，仅此一次。」`);
      }
      // CFLAG:TARGET:331  = 1（变量语义：CFLAG 族，TARGET:331）
      kojo.手淫 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) == 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「犬科阴茎的充血点在根部球结，握法我来调整，主人站着看就行。」`);
        } else {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「今天由我来主导采精频率，你只管在旁边记录射精潜伏期数据。」`);
        }
        // CFLAG:331  = 7（变量语义：CFLAG 族，331）
        kojo.手淫 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「它的射精前兆由我来报，主人别急着插手打乱变量。」`);
        } else {
          await era.printAndWait(`「我会在它射精前故意停顿两秒，这是为了测试犬类的刺激耐受阈值。」`);
        }
        // CFLAG:331  = 6（变量语义：CFLAG 族，331）
        kojo.手淫 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.手淫 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「今天给它撸出来的次数我记着呢，多一次我都不干，主人。」`);
        } else {
          await era.printAndWait(`「精液射在培养皿还是哪里由我决定，别让它乱甩到我身上。」`);
        }
        // CFLAG:331  = 5（变量语义：CFLAG 族，331）
        kojo.手淫 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「你要我怎么握、快到什么程度，把指令说清楚一点。」`);
        // CFLAG:331  = 4（变量语义：CFLAG 族，331）
        kojo.手淫 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「这个套弄力度够不够刺激它勃起？不行的话你直说。」`);
        // CFLAG:331  = 3（变量语义：CFLAG 族，331）
        kojo.手淫 = 3;
      } else if (kojo.手淫 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「手全沾上狗的分泌物了，脏死了……下不为例。」`);
        // CFLAG:331  = 2（变量语义：CFLAG 族，331）
        kojo.手淫 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 31) {
    if (kojo.口交_奴 == 0) {
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「跪下来张嘴含住犬只的性器……按你说的姿势摆好了，可以了吧？」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「给野兽做口腔侍奉，这种毫无下限的事为什么偏偏要我去干？」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「口腔不是性器官，更不是给犬类泄欲的容器，这是最基本的常识。」`);
      } else {
        await era.printAndWait(`「我懂了，你就是想把我当成连畜生都能用的肉便器来测试底线吧。」`);
      }
      // CFLAG:TARGET:332  = 1（变量语义：CFLAG 族，TARGET:332）
      kojo.口交_奴 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.口交_奴 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「这只狗何时射精由我判断，咽喉吞入的深度也由我来定，主人只管看结果。」`);
        // CFLAG:332  = 7（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.口交_奴 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「侍奉顺序我已经排好了，先用舌面裹住尖端，再含到喉口，你只管等着看它射出来。」`);
        // CFLAG:332  = 6（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 6;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.口交_奴 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「今天按我定好的频率吞吐，就算它突然往前顶，我也不会呛到。」`);
        // CFLAG:332  = 5（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.print(`「含到哪个刻度为止，得由我说了算，主人。」`);
        await era.printAndWait(`「换气的间隙也归我排程，别硬按着我的头往野兽胯下塞。」`);
        // CFLAG:332  = 4（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.口交_奴 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.print(`「这只狗胯下的腥气我已经记住了，和上次采样时一模一样。」`);
        await era.printAndWait(`「顶到喉口时我会主动放松咽肌，这样至少不会当场干呕。」`);
        // CFLAG:332  = 3（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 3;
      } else if (kojo.口交_奴 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「看在你的份上，这种离谱要求我也照办了……但只限今天。」`);
        // CFLAG:332  = 2（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 34) {
    if (kojo.骑乘位 == 0) {
      if (era.get(`talent:${target}:0`) == 1) {
        if (era.get(`talent:${target}:136`) == 1) {
          await era.printAndWait(`「骑在犬只身上自己动？第一次交合就要用这么屈辱的体位吗？」`);
        } else if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「腰是我自己抬起来对准的，这一点我比谁都清楚……真荒唐。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「什么学者体面，事到如今早就无所谓了吧。」`);
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「按住狗让它别乱扑腾就行，剩下的我自己来。」`);
        }
      } else {
        if (era.get(`talent:${target}:136`) == 1) {
          await era.printAndWait(`「用性学分类来说这叫上位骑乘……拿来对付一只狗，可真够讽刺的。」`);
        } else if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「表面上是我骑在上面主导，实际上不过是在配合你的跨物种测试。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「头一回和狗用这个体位，倒也方便我自己控制插入深度。」`);
        } else {
          await era.printAndWait(`「我坐下去把它的性器吞进来，仅此而已。」`);
        }
      }
      // CFLAG:TARGET:335  = 1（变量语义：CFLAG 族，TARGET:335）
      kojo.骑乘位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) == 1 &&
        (kojo.骑乘位 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「插入角度和上下拍子都由我定，主人只要稳住这只狗别让它乱拱就行。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「深度由我亲自报数，自己控腰的话，刺激定位的误差会小很多。」`);
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「今天的排程重复一遍：先慢速适应，再坐到底压住球结，最后停顿两秒，主人。」`);
        }
        // CFLAG:335  = 7（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.骑乘位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「我自己会摆腰吞吐，你在旁边看着数据记录就好。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「这个上下频率是我照犬类兴奋曲线算出来的，效率高得很。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「身体前倾压下去会顶得更深，直抵宫颈口……这一点我知道。」`);
        } else {
          await era.printAndWait(`「今天也交给我自己动吧，省得它乱冲乱撞。」`);
        }
        // CFLAG:335  = 6（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.骑乘位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.print(`「像这样骑在它身上动行了吧？不满意就直说。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「我的腰早就没什么力气了，你搭把手扶一下行不行？」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「犬科的骨盆角度跟我不一样，我调不好，你过来帮我扶稳。」`);
        } else {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「再这么骑着它动下去，身体怕是真要记住这种古怪的体感了……」`);
        }
        // CFLAG:335  = 5（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 5;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (kojo.骑乘位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「腰在自己晃动，只是为了尽快让它射精结束流程，没什么别的意思。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「重力向下压迫会让阴道壁刺激传导路径缩短，这纯粹是解剖学事实。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「又顶到最深处了……这不过是体位造成的物理结果。」`);
        } else {
          await era.printAndWait(`「我绝不承认有快感，但爱液分泌量激增确实是另一回事。」`);
        }
        // CFLAG:335  = 4（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.骑乘位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.print(`「是我自己坐下去动的，仅此而已。」`);
        await era.printAndWait(`「摆动方向由我来控，至少比被它硬压着省力。」`);
        // CFLAG:335  = 3（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 3;
      } else if (kojo.骑乘位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「怎么可能做得下去！让我自己骑在狗身上动什么的，太离谱了！」`);
        // CFLAG:335  = 2（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 37) {
    if (kojo.肛门侍奉 == 0) {
      if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「后穴的扩张准备也交给我吧，你按住这只狗，别让它急着往前撞。」`);
      } else {
        await era.printAndWait(`「先把括约肌扩开一点……手指再往里探一节才够安全。」`);
      }
      // CFLAG:TARGET:338  = 1（变量语义：CFLAG 族，TARGET:338）
      kojo.肛门侍奉 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.肛门侍奉 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「后穴的扩张程度我自己摸得清清楚楚，迎合的角度不用你操心。」`);
        // CFLAG:338  = 6（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 6;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.肛门侍奉 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「连给跨物种肛交做前期扩张，我居然也熟练得面不改色了。」`);
        // CFLAG:338  = 5（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.肛门侍奉 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.print(`「明明每次都要自己扩张，可这触感还是让人习惯不了。」`);
        // CFLAG:338  = 4（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.肛门侍奉 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「手指伸进直肠里撑开括约肌……这是我自己的手指，我很清楚自己在做什么。」`);
        // CFLAG:338  = 3（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 3;
      } else if (kojo.肛门侍奉 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「住手！为什么要我自己动手扩开肛门去迎合一只狗！」`);
        // CFLAG:338  = 2（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 43 && era.get(`tequip:${target}:43`)) {
    if (kojo.眼罩 == 0) {
      if (era.get(`talent:${target}:136`) == 1) {
        await era.printAndWait(`「视觉输入被切断后，听觉和触觉会代偿性敏锐起来，这是神经学常识。」`);
      } else if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「蒙上眼睛以后，根本判断不出这只狗下一秒会舔哪里，挺刺激的嘛。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「无所谓，反正看不见它的样子，心里反而好受一点。」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「只是物理遮光而已，光凭喘息和爪子声我照样能推算方位。」`);
      }
      // CFLAG:TARGET:344  = 1（变量语义：CFLAG 族，TARGET:344）
      kojo.眼罩 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) == 1 &&
        (kojo.眼罩 <= 9 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「看不见反而更好，触觉分辨度会大幅提高。就算蒙着眼，这只狗的动作我也能排程，主人。」`);
        // CFLAG:TARGET:344  = 10（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 10;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.眼罩 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「先让它舔哪里、持续几秒，由我口头报给你听，蒙着眼一点不影响采样。」`);
        // CFLAG:TARGET:344  = 9（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 9;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 7 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「凭你和犬只的体味差异，我闭着眼也能分清谁在哪边，误差极小。」`);
        // CFLAG:TARGET:344  = 8（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 8;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.眼罩 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「就算戴着眼罩，光听鼻息我也能算出它离我多远，不信你试试。」`);
        // CFLAG:TARGET:344  = 7（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 7;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.眼罩 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「触觉已经完成代偿了，我现在对它靠近的预判，比睁着眼时还要准。」`);
        // CFLAG:TARGET:344  = 6（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「在狗扑上来之前，我早就听见它的动静了。」`);
        // CFLAG:TARGET:344  = 5（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.眼罩 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「现在的我就算摸黑，也一清二楚你正在指挥它干什么。」`);
        // CFLAG:TARGET:344  = 4（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 4;
      } else if (
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「视觉关掉之后，湿热的吐息和粗糙的舌感反而更清晰了。」`);
        // CFLAG:TARGET:344  = 3（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 3;
      } else if (kojo.眼罩 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「我才不是在害怕，只是感官输入通道突然变了，需要重新校准。」`);
        // CFLAG:TARGET:344  = 2（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 43 && ((era.get(`tequip:${target}:43`) || 0) == 0)) {
    if (
      era.get(`talent:${target}:136`) == 1 &&
      (kojo.肛门侍奉 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「把眼罩摘了吧，蒙着布没法直接观测犬只的反应细节，我不喜欢这样。」`);
      // CFLAG:444  = 4（变量语义：CFLAG 族，444）
      kojo.兽奸眼罩 = 4;
    } else if (
      era.get(`talent:${target}:76`) == 1 &&
      (kojo.肛门侍奉 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「摘掉干嘛？刚才连狗的蠢样子都看不见，倒还省事。」`);
      // CFLAG:444  = 3（变量语义：CFLAG 族，444）
      kojo.兽奸眼罩 = 3;
    } else if (
      era.get(`talent:${target}:85`) == 1 &&
      (kojo.肛门侍奉 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「不用遮我也只想看着你，旁边那只畜生我压根懒得瞧。」`);
      // CFLAG:444  = 2（变量语义：CFLAG 族，444）
      kojo.兽奸眼罩 = 2;
    } else if (kojo.兽奸眼罩 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「其实早就不用多此一举蒙眼罩了。」`);
      // CFLAG:444  = 1（变量语义：CFLAG 族，444）
      kojo.兽奸眼罩 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 56) {
    if (kojo.交谈 == 0) {
      if (era.get(`tequip:${target}:53`)) {
        if (era.get(`talent:${target}:136`) == 1) {
          await era.printAndWait(
            `${maybe_opener('lashes', target, 0.15)}「初次见面，各位观众，我是前勇者${target_name}，欢迎收看本期跨物种性爱特别观测。」`,
          );
          await era.printAndWait(`「${sc()}目前正全身心投入超越物种界限的交配机制研究呢。」`);
          await era.printAndWait(
            `「与犬科活体的实操交合、突破生殖隔离的受孕验证……哈啊，想采集的样本简直堆成山了。」`,
          );
          await era.printAndWait(
            `「${sc()}亲身实证的研究成果，请各位从现在起睁大眼睛看清楚吧♪」`,
          );
          await era.printAndWait(
            `${target_name}一边对着镜头条理清晰地播报，一边却毫无廉耻地晃动腰肢迎合身后的犬只……`,
          );
        } else if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「嗯，今天录制的课题是与犬类的跨物种交配耐受测试。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「影像记录还在继续吗？刚才我说到哪一组变量来着……」`);
        } else {
          await era.printAndWait(`「实验数据正在按计划推进，具体惨状你也亲眼看到了。」`);
        }
      }
      // CFLAG:357  = 1（变量语义：CFLAG 族，357）
      kojo.交谈 = 1;
      return 0;
    } else {
      if (era.get(`tequip:${target}:53`)) {
        if (
          era.get(`talent:${target}:136`) == 1 &&
          (kojo.交谈 <= 4 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(
            `「又见面了，我是专攻异种交配样本的家畜研究员${target_name}，承蒙各位长期关注。」`,
          );
          await era.printAndWait(
            `${maybe_opener('lashes', target, 0.15)}「${sc()}的跨物种性爱课题最近取得了突破性进展，连神经反射都快和野兽同步了呢。」`,
          );
          await era.printAndWait(
            `「犬科交配实测、异种受孕可能性的边界验证……哈啊，数据永远不够，还想继续测下去啊♪」`,
          );
          await era.printAndWait(
            `「${sc()}拿身体换来的第一手成果，请大家千万别移开目光，好好看着吧。」`,
          );
          await era.printAndWait(
            `${target_name}说着便神色亢奋地摆动腰胯，把学术播报彻底变成了荒唐的现场演示……`,
          );
          // CFLAG:357  = 5（变量语义：CFLAG 族，357）
          kojo.交谈 = 5;
        } else if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.交谈 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「关于犬科交配的基础生理数据，我已经采集得差不多了。」`);
          // CFLAG:357  = 4（变量语义：CFLAG 族，357）
          kojo.交谈 = 4;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          (kojo.交谈 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「这轮跨物种拍摄还剩多少组样本没录完，你心里算过没有？」`);
          // CFLAG:357  = 3（变量语义：CFLAG 族，357）
          kojo.交谈 = 3;
        } else if (kojo.交谈 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「现在这种状态，我一个字也不想对着镜头说。」`);
          // CFLAG:357  = 2（变量语义：CFLAG 族，357）
          kojo.交谈 = 2;
        }
      }
      return 0;
    }
  }

  return 0;
}

// kojo_message_palamcng_12：参数变动口上（PALAM 首超 Lv2/首绝顶）
// 家族分发：kojo_message_palamcng_family.register(12, …)
// C 类加厚（2026-10-17）：9 块台词各「1 → 4 选 1」（原文为第一选 + 3 条同腔调变体，
// 本函数 120 条）；轴/等级/阈值/「首次」槽/置位语义一字未动（`_c-palamcng-verify.cjs` 钉住）。
async function kojo_message_palamcng_12(rand) {
  const target = era_flag.target;
  const kojo = chara(target).kojo;
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  if (era.get(`tequip:${target}:45`)) {
    return 0;
  }

  if (game.train.失神) {
    return 0;
  }

  // PALAM:3 + UP:3
  const P1 =
    (era.get(`palam:${target}:3`) || 0) + (era.get(`delta:${target}:3`) || 0);
  if (P1 > PALAMLV[2] && kojo.首次润滑Lv2 == 0) {
    if (era.get(`talent:${target}:85`) == 1) {
      if (era_flag.selectcom == 50) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「用这种粘液涂在${sc()}身上吗？……好啊，正好拿你手上的做对照。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「这种粘液的成分分析过吗？涂在${sc()}身上，待会儿受孕环境会不会变好呢。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「啊，黏糊糊的……滑成这样，待会儿做研究可方便多了，得记进日志才行。」`);
        } else {
          await era.printAndWait(`「抹这么多润滑液，是打算直接进入正题吗？……哦，${sc()}可没有拒绝哦。」`);
        }
      } else if (era.get(`talent:${target}:122`)) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「从${sc()}的阴茎里……分泌出这么多腺液了？你看，样本都溢出来了。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「阴茎的腺液量直接翻倍了？……对着你就会这样，这可是魔界生理学的新发现呢！」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「等一下，${sc()}的阴茎什么时候变得这么容易分泌了？……全是你调教出来的变量吧。」`);
        } else {
          await era.printAndWait(`「腺液停不下来了……看来${sc()}关于你的专属解剖学笔记，今晚又得加写两页。」`);
        }
      } else {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「从${sc()}的阴道里……自己分泌出这么多爱液了？你看，已经做好受精准备了哦。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「阴道里的分泌量比上次多了三成，这个数值必须记下来，随时可以让你进来了呢。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「哦，自己就湿透了……别误会，这是${sc()}的身体主动在催你播种哦。」`);
        } else {
          await era.printAndWait(`「分泌量、时间点、刺激强度，三个变量全记下了，接下来就差你的精液样本了。」`);
        }
      }
    } else {
      if (era_flag.selectcom == 50) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「用这种不明粘液……涂在${sc()}的身体上吗？」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「这种粘液的成分分析过吗？涂在${sc()}身上会起什么反应啊！」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「啊，黏糊糊的……这种触感真让人不习惯，但还是先记进日志吧。」`);
        } else {
          await era.printAndWait(`「倒这么多在身上有点浪费吧……哦，我不是嫌不够的意思！」`);
        }
      } else if (era.get(`talent:${target}:122`)) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「从${sc()}的阴茎里……分泌出粘液了？！」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「阴茎的腺液……怎么流了这么多？这超出书本上的平均值了吧！」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「等一下，${sc()}的身体什么时候变成这种构造了？！」`);
        } else {
          await era.printAndWait(`「只是这样就分泌腺液……${sc()}的解剖学笔记要重写了。」`);
        }
      } else {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「从${sc()}的阴道里……分泌出这么多粘液了？！」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「阴道里的分泌量比上次多了不少，不行，这个数值要记下来。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「唔，自己就湿了……这只是生理反射，可不是${sc()}的意志哦！」`);
        } else {
          await era.printAndWait(`「分泌量、时间点、刺激强度，三个变量都记下了，先别动，让我核对一下！」`);
        }
      }
    }
    // CFLAG:TARGET:221  = 1（变量语义：CFLAG 族，TARGET:221）
    kojo.首次润滑Lv2 = 1;
  }

  // PALAM:5 + UP:5
  const P2 =
    (era.get(`palam:${target}:5`) || 0) + (era.get(`delta:${target}:5`) || 0);
  if (P2 > PALAMLV[2] && kojo.首次欲情Lv2 == 0) {
    if (era.get(`talent:${target}:85`) == 1) {
      if (era_flag.selectcom == 51) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「竟然给我用这种药物……${sc()}的思考乱成一团了，正好，今晚就陪你做个痛快吧。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「加了药物变量，实验数据就不干净了啊……不过，如果是你想看${sc()}发情的样子，倒也能算特例。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「效力、半衰期、代谢路径，全都想在你怀里测一遍呢！」`);
        } else {
          await era.printAndWait(`「浓度、剂量、生效时间全没报给我，这实验太粗糙了……下次记得让我来配药哦。」`);
        }
      } else {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「脑内分泌的兴奋物质……已经压不住了，快点，趁现在把${sc()}填满吧。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「脑内麻药这种说法听着挺浪漫，不过数据更直接，${sc()}现在只想和你交配哦。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「停不下来的是化学反应，也是${sc()}对你的执念，这点我分得很清呢。」`);
        } else {
          await era.printAndWait(`「这种发情时的体液，要不要趁热采一份样本？连同你待会儿射进来的那份一起。」`);
        }
      }
    } else {
      if (era_flag.selectcom == 51) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「竟敢用……这样的药物……${sc()}的思考乱成一团了！」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「药物……把这种变量加进来，实验结果就不干净了啊！」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「效力、半衰期、代谢路径，全都想测一遍，可现在脑子根本转不动了！」`);
        } else {
          await era.printAndWait(`「浓度、剂量、生效时间……全都不知道，你这实验设计得太粗糙了吧！」`);
        }
      } else {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「脑内的兴奋物质在狂飙吗……可恶，完全停不下来……」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「脑内麻药这种说法有点浪漫，不过数据不支持，我只是体温升高了而已！」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「停不下来的是化学反应，不是${sc()}，这点你可要分清！」`);
        } else {
          await era.printAndWait(`「这种分泌状态要是能采一份样本就好了……不对，现在不是说这个的时候！」`);
        }
      }
    }
    // CFLAG:222  = 1（变量语义：CFLAG 族，222）
    kojo.首次欲情Lv2 = 1;
  }

  // PALAM:8 + UP:8
  const P3 =
    (era.get(`palam:${target}:8`) || 0) + (era.get(`delta:${target}:8`) || 0);
  if (P3 > PALAMLV[2] && kojo.首次耻情Lv2 == 0) {
    if (era.get(`talent:${target}:85`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「别这样盯着看啊，这么羞耻的事……${sc()}要变得奇怪了，你负责吗？」`,
        );
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「这么羞耻的样子要是记进魔界档案就完了……啊，你已经记在眼里了吗？」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「别一直看${sc()}的脸啊，现在肯定红得很没出息，都怪你。」`);
      } else {
        await era.printAndWait(`「羞耻这种感情，${sc()}一直以为能从外部观测，轮到对着你才发现根本藏不住。」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(
          `「停手吧，这么羞耻的事情……${sc()}要变得奇怪了！」`,
        );
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「这么羞耻的事情要是被记录下来就完了……啊，你已经在记录了吗？！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「别看${sc()}的脸！现在肯定红得很没出息吧！」`);
      } else {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「羞耻这种感情，${sc()}一直以为可以从外部冷静观测的……」`);
      }
    }
    // CFLAG:223  = 1（变量语义：CFLAG 族，223）
    kojo.首次耻情Lv2 = 1;
  }

  // PALAM:10 + UP:10
  const P4 =
    (era.get(`palam:${target}:10`) || 0) + (era.get(`delta:${target}:10`) || 0);
  if (P4 > PALAMLV[2] && kojo.首次恐怖Lv2 == 0) {
    if (era.get(`talent:${target}:85`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「呀啊，等一下，这样有点太可怕了……你轻一点啊！」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「好可怕……就算是陪你做危险实验，这种恐惧${sc()}也没预料到啊！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「呀啊，不要……身体发抖只是本能反应，${sc()}没有要逃跑的意思哦。」`);
      } else {
        await era.printAndWait(`「怕、怕……糟了，这个词在脑子里循环起来了，快抱一下${sc()}稳住数据啊！」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「呀啊啊，快住手，好可怕！」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「好可怕……这种感情，${sc()}还没有合适的词汇来形容！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「呀啊，不要……这是本能的反应，不是${sc()}的理性判断！」`);
      } else {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「怕、怕、怕……糟糕，这个词在脑子里循环起来了！」`);
      }
    }
    // CFLAG:224  = 1（变量语义：CFLAG 族，224）
    kojo.首次恐怖Lv2 = 1;
  }

  if (era.get(`nowex:${target}:0`) || (0 > 0 && kojo.首次C绝顶 == 0)) {
    if (era.get(`talent:${target}:85`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「啊啊，不行了，${sc()}的阴核……要被你弄高潮了！」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「去了去了去了……！这个高潮波形必须记进我们的共同日志里！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「啊，思考回路被烧断了……你弄出来的快感，比魔界文献里写得还凶呢……」`);
      } else {
        await era.printAndWait(`「啊，这下${sc()}之前的假设全被你推翻了♪」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「啊啊，不行了，${sc()}要高潮了！」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「去了去了去了……！这个波形要记住才行！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「啊，思考回路被烧断了……」`);
      } else {
        await era.printAndWait(`「啊，这下${sc()}的假设全被推翻了！」`);
      }
    }
    // CFLAG:225  = 1（变量语义：CFLAG 族，225）
    kojo.首次C绝顶 = 1;
  }

  if (era.get(`nowex:${target}:1`) || (0 > 0 && kojo.首次V绝顶 == 0)) {
    if (era.get(`talent:${target}:76`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(
          `「啊啊，不行了，${sc()}的阴道痉挛得停不下来了！这就是淫魔学说里写的高潮吗！」`,
        );
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「阴道在剧烈收缩……这种频率算得出来吗？算不出来了，太爽了！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「啊啊，停不下来……淫魔文献果然没骗人，${sc()}的观测记录全变成乱码了♪」`);
      } else {
        await era.printAndWait(`「这种收缩一秒几次？${sc()}数不清了，快再多刺激一点！」`);
      }
    } else if (era.get(`talent:${target}:85`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(
          `「啊啊，不行了，${sc()}的阴道痉挛得停不下来了！快趁现在射进来吧！」`,
        );
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「阴道在紧紧吸住你……这种收缩频率，肯定能把你的精液全吸进子宫里！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「啊啊，停不下来……为了怀上你的孩子，${sc()}的身体比脑子还积极呢！」`);
      } else {
        await era.printAndWait(`「子宫口都在跟着一跳一跳的……${sc()}数不清几次了，快给我吧！」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(
          `「啊啊，不行了，${sc()}的阴道痉挛得停不下来了！」`,
        );
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「阴道在自己收缩……这种频率算得出来吗？算不出来了！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「啊啊，停不下来……${sc()}的观测记录要变成乱码了！」`);
      } else {
        await era.printAndWait(`「这种收缩一秒几次？${sc()}根本数不清了！」`);
      }
    }
    // CFLAG:TARGET:226  = 1（变量语义：CFLAG 族，TARGET:226）
    kojo.首次V绝顶 = 1;
  }

  if (era.get(`nowex:${target}:2`) || (0 > 0 && kojo.首次A绝顶 == 0)) {
    if (era.get(`talent:${target}:76`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(
          `「不行，不要啊！${sc()}的肛门、肛门竟然高潮了！淫魔书上说的都是真的！」`,
        );
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「用肛门高潮……这要是能量化计数，${sc()}一定要写进淫魔学论文里！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「不行，不行了……！直肠壁的神经比书上画的密得多啊！」`);
      } else {
        await era.printAndWait(`「肛门和阴道同时高潮的数据谁采过？今晚就拿${sc()}来实测吧！」`);
      }
    } else if (era.get(`talent:${target}:85`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(
          `「不行，不要啊！${sc()}的肛门被你弄得高潮了！这下连后面都是你的样本了！」`,
        );
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「用肛门也能高潮……你到底把${sc()}改造成什么样了啊！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「不行，不行了……！后面这么舒服的话，待会儿前面也会忍不住想要你的！」`);
      } else {
        await era.printAndWait(`「连排泄器官都被你开发成快感回路了……魔界研究真是深不可测呢！」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(
          `「不行，不要啊！${sc()}的肛门要、肛门要高潮了！」`,
        );
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「肛门的高潮……这种事怎么可能成立，${sc()}的理论全乱了！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「不行，不行了……！这里的神经怎么比解剖图里密这么多！」`);
      } else {
        await era.printAndWait(`「肛门也能高潮？这完全违背${sc()}的生理学常识了！」`);
      }
    }
    // CFLAG:227  = 1（变量语义：CFLAG 族，227）
    kojo.首次A绝顶 = 1;
  }

  if (era.get(`nowex:${target}:3`) || (0 > 0 && kojo.首次B绝顶 == 0)) {
    if (era.get(`talent:${target}:85`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「这不可能，胸部、胸部被你弄高潮了！……待会儿生了孩子，母乳分泌肯定也很可观吧！」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「胸部也能高潮……这超出${sc()}的理论范围了，你手指上涂了魔药吗？」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「乳房只是被你揉弄就……这种快感路径，是专属于我们的新发现呢。」`);
      } else {
        await era.printAndWait(`「乳房也能高潮……这条得加进你的专属调教档案里♪」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「这不可能，胸部、胸部也要高潮了啊！」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「胸部也能高潮……这超出${sc()}的理论范围了！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「乳房……只是被摸就……这种快感路径是新发现啊！」`);
      } else {
        await era.printAndWait(`「乳房也能高潮……这条得补进教科书才行……」`);
      }
    }
    // CFLAG:TARGET:228  = 1（变量语义：CFLAG 族，TARGET:228）
    kojo.首次B绝顶 = 1;
  }

  // UP:11 + UP:12
  const A =
    (era.get(`delta:${target}:11`) || 0) + (era.get(`delta:${target}:12`) || 0); // A = UP:11 + UP:12
  if (game.train.处女丧失 == 1 && kojo.处女丧失 == 0) {
    // tflag:3 处女丧失事件

    if (game.train.主人导致处女丧失 == 1) {
      // tflag:20

      if (
        era.get(`talent:${target}:76`) == 1 &&
        (A < 500 || game.system.反抗刻印回避 == 1) // tflag:150
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「${sc()}终于成为大人了呢……淫魔学说的第一课，总算亲身验证了！」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「${sc()}的第一次交出去了……破膜的痛感和快感比例，我会好好记录下来的。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「成为大人了……嗯，从生理数据上看确实迈出第一步了呢♪」`);
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「第一次实操……嗯，记在淫魔研究日志的最上面一行吧。」`);
        }
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (A < 500 || game.system.反抗刻印回避 == 1) // tflag:150
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「尽情地……为了怀上你的孩子而做爱吧！」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「为了怀上你的孩子……嗯，那这次实验的唯一目标就定下来了哦！」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「受孕率要现在算一下吗？${sc()}算得很快的，不够的话就多射几次吧！」`);
        } else {
          await era.printAndWait(`「把${sc()}的第一次交给你，顺便把你的因子留在子宫里……这个课题太棒了。」`);
        }
      } else {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「咿呀，咿呀啊！好痛！」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「咿呀，不要啊，${sc()}还没做好心理准备！」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「咿、咿呀啊！这种展开完全不在预想之内啊！」`);
        } else {
          await era.printAndWait(`「咿呀啊，那种地方${sc()}还没来得及做笔记！」`);
        }
      }
    } else {
      if (era.get(`talent:${target}:76`) == 1) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「${sc()}终于成为大人了呢……不管是谁，总算亲身拿到初体验样本了！」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「${sc()}的第一次交出去了……这份初交数据，我会好好记录下来的。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「成为大人了……嗯，数据上确实完成了首次插入呢♪」`);
        } else {
          await era.printAndWait(`「第一次……嗯，记在研究日志的最上面一行吧。」`);
        }
      } else if (era.get(`talent:${target}:85`) == 1) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「讨厌，${sc()}才不想怀上你的孩子！」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「和你生孩子？这种事${sc()}的课题里绝对没有！」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「讨厌……才不要和你生孩子，这是${sc()}的最终结论！」`);
        } else {
          await era.printAndWait(`「${sc()}只想要那个人的孩子，才不想和你生呢！」`);
        }
      } else {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「咿呀，咿呀啊！」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「咿呀，不要啊，${sc()}还没准备好！」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「咿、咿呀啊！这种展开不在预想之内啊！」`);
        } else {
          await era.printAndWait(`「咿呀啊，那种地方${sc()}还没做过笔记！」`);
        }
      }
    }
    // CFLAG:TARGET:229  = 1（变量语义：CFLAG 族，TARGET:229）
    kojo.处女丧失 = 1;
  }
}

// kojo_message_markcng_12：刻印取得后口上（苦痛/快乐/屈服/反抗 Lv3 首次取得）
// 家族分发：kojo_message_palamcng_family.register(12, …)
async function kojo_message_markcng_12(rand) {
  const target = era_flag.target;
  const kojo = chara(target).kojo;
  void rand;
  if (era.get(`tequip:${target}:45`)) {
    return 0;
  }

  if (game.system.苦痛刻印变动 == 3 && kojo.苦痛刻印Lv3 == 0) {
    if (era.get(`talent:${target}:85`) == 1) {
      await era.printAndWait(`「啊嘎、啊嘎啊，好痛……就算是你，这个痛觉阈值也超标了啊！」`);
    } else {
      await era.printAndWait(`「啊嘎嘎、啊嘎啊，好痛！」`);
    }
    // CFLAG:297  = 1（变量语义：CFLAG 族，297）
    kojo.苦痛刻印Lv3 = 1;
  }

  if (game.system.快乐刻印变动 == 3 && kojo.快乐刻印Lv3 == 0) {
    if (era.get(`talent:${target}:85`) == 1) {
      await era.printAndWait(`「不行、不行了，好有感觉啊！快感把脑子全占满了！」`);
    } else {
      await era.printAndWait(`「不行、不行了，好、好有感觉啊！」`);
    }
    // CFLAG:298  = 1（变量语义：CFLAG 族，298）
    kojo.快乐刻印Lv3 = 1;
  }

  if (game.system.屈服刻印变动 == 3 && kojo.屈服刻印Lv3 == 0) {
    if (era.get(`talent:${target}:85`) == 1) {
      await era.printAndWait(`「再、再也不会反抗你了……以后我的研究和身体，都听你安排……」`);
    } else {
      await era.printAndWait(`「再、再也不会反抗你了……」`);
    }
    // CFLAG:299  = 1（变量语义：CFLAG 族，299）
    kojo.屈服刻印Lv3 = 1;
  }

  if (game.system.反抗刻印变动 == 3 && kojo.反抗刻印Lv3 == 0) {
    if (era.get(`talent:${target}:85`) == 1) {
      await era.printAndWait(`「你这家伙……去死吧……」`);
    } else {
      await era.printAndWait(`「去死吧……」`);
    }
    // CFLAG:300  = 1（变量语义：CFLAG 族，300）
    kojo.反抗刻印Lv3 = 1;
  }
}

kojo_message_com_family.register(12, kojo_message_com_12);
// 收尾钩子：`APPEND` 添笔落在正文**之后**（见 `kojo-k12-thicken.js` 的
// `kojo_append_after_12` 与 `kojo-k19-thicken.js` 的同款分工）。
kojo_append_after_family.register(12, kojo_append_after_12);
kojo_message_palamcng_family.register(12, kojo_message_palamcng_12);
kojo_message_markcng_family.register(12, kojo_message_markcng_12);
self_kojo_family.register(12, self_kojo_k12);
gohoubi_after_koujo_family.register(12, (cid, choice) =>
  gohoubi_after_koujo_k12(undefined, cid, choice),
);
osioski_koujo_family.register(12, (cid, choice) =>
  osioki_koujo_k12(undefined, cid, choice),
);
gobi_koujo_family.register(12, gobi_koujo_k12);
ntr_koujo_family.register(12, ntr_koujo_k12);
benki_koujo_family.register(12, benki_koujo_k12);
exucution_koujo_family.register(12, exucution_koujo_k12);
museum_koujo_family.register(12, museum_koujo_k12);
banishment_koujo_family.register(12, banishment_koujo_k12);
public_exucution_koujo_family.register(12, public_exucution_koujo_k12);
grotesque_koujo_family.register(12, grotesque_koujo_k12);
enterenemy_koujo_family.register(12, enterenemy_koujo_k12);
gohoubi_request_koujo_family.register(12, gohoubi_request_koujo_k12);
ryouzyoku_kojo_family.register(12, dungeon_ryouzyoku_k12);
ryouzyoku_after_kojo_family.register(12, dungeon_ryouzyoku_after_k12);
dungeon_victory_family.register(12, dungeon_victory_k12);
dungeon_attack_family.register(12, dungeon_attack_k12);

// self_kojo_k12：事件口上（self_kojo family）。TFLAG:13 事件
// 类型分档：1 调教后自慰 / 2 百合PLAY / 3 朝口交 / 4 调教后性交 / 5 夜袭 /
// 6 成熟出售（SELL_MATURO_K0，#338 接通）/ 9-10 妊娠发觉前段 / 11 妊娠发觉 /
// 12 生产 / 13 育儿室 / 14 亲离 / 999-998 终局两支。q 为自慰妄想对象
// （kojo-system.self_kojo 传）。
// 空 PRINTFORMW 台词槽未填写，保持空输出。
//
// == B 类加厚（2026-10-17，self_kojo 200 条档）==
// ① **同处多变体**：本函数原先每个状态只有一句，现按本文件既有随机写法
//    （`rand_n(4) == 0` → `rand_n(3) == 0` → `rand_n(2) == 0` → `else`，
//    见 `:5000` 与 `:5125` 的同款四选一）改成 4 条一池。**原句永远留在池内
//    第 1 位**（`rand_n(4) == 0` 那一支），一个字都没改。
// ② **补未覆盖的状态分支**：
//    · 261 档（调教后自慰）在 K5 分「处女 / 非处女」，本份原先不分 —— 现在
//      76／85／31 三档与最低档各补一条处女追加句（`talent:0`，**追加、不替换**：
//      非处女走原样，处女多一句）；
//    · 4 档（调教后性交）补崩坏（`talent:9`）追加句；
//    · 6 档（成熟出售）补一条交付后的续句；
//    · 13 育儿室（`cflag:273`）/ 14 亲离（`cflag:274`）两支本份没有，按 K5
//      `:11419` / `:11437` 的同形补上（`talent:153` 临月 / `154` 育儿中分档）。
//      本移植里 `tflag:13` 只会被写成 1/2/4/999（`com-caress.js:1611` /
//      `event-aftertrain.js:344,237`），故这两支属**前向兼容**、不改变现有输出。
// ③ 不删改既有台词、不动分支顺序、不动阈值、不动置位语义；置位语句仍在原
//    位置（池之后、处女追加句之后照旧）。
// ④ 语感照本文件正文：术语／统计／日志口吻、全角空格断句、`sc()` 自称、
//    称「你」，呢／哦／♪／～／！按档位放（`talent:136` 起才叫「主人」）。
async function self_kojo_k12(rand, q) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const kojo = chara(target).kojo;
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  void q;

  if (game.train.初吻与自我口上 == 1) {
    if (era.get(`talent:${target}:9`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「啊哈、啊哈哈、啊哈哈哈……」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「啊哈、啊哈哈、啊哈哈哈，日志写不下去了呢。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `「笑、停不下来了呢……啊哈，这算什么生理现象啊♪」`,
        );
      } else {
        await era.printAndWait(`「啊哈、啊哈哈……糟糕，连观测记录都在发抖呢。」`);
      }
    } else if (q == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(
          `「${sc()}……一想到女孩子的裸体，就忍不住自慰起来了呢……」`,
        );
      } else if (rand_n(3) == 0) {
        await era.printAndWait(
          `「${sc()}……助手那具身体的数据，${sc()}好像已经全背下来了哦……」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `「女孩子的裸体一在脑子里回放，手就自己动起来了呢。」`,
        );
      } else {
        await era.printAndWait(
          `「这是条件反射，和${sc()}的意志没关系……嗯，大概没关系吧。」`,
        );
      }
    } else if (q == 2) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「${sc()}……果然对和异种交配很有兴趣呢。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(
          `「狗的和人的到底差在哪一项呢……只是想想而已哦。」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `「异种交配的资料，${sc()}手上也不多呢，正好补一格。」`,
        );
      } else {
        await era.printAndWait(`「兴趣……不，是研究欲哦，这点要记清楚呢。」`);
      }
    } else {
      if (
        era.get(`talent:${target}:76`) &&
        (kojo.调教后自慰 < 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「不行了，手指根本停不下来了！」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「停不下来这句话，今天必须写进淫魔研究日志呢。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「第三次高潮了哦，快感变量这一栏已经压不住了♪」`);
        } else {
          await era.printAndWait(
            `「手指自己就加速了呢……哦，这算身体的自动运行哦。」`,
          );
        }
        // 处女追加句（K5 的 261=5／6 档同形分维；追加、不替换）
        if (era.get(`talent:${target}:0`) == 1) {
          if (rand_n(4) == 0) {
            await era.printAndWait(`「处女膜还没破，所以这一档不算数……数据上不算。」`);
          } else if (rand_n(3) == 0) {
            await era.printAndWait(`「还是处女的身子，却配着这种自慰频率，得记一笔呢。」`);
          } else if (rand_n(2) == 0) {
            await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「里面守住了，外面倒是很老实呢……」`);
          } else {
            await era.printAndWait(`「顶着处女之身连着高潮三次，变量表都写成矛盾了呢。」`);
          }
        }
        // CFLAG:261  = 4（变量语义：CFLAG 族，261）
        kojo.调教后自慰 = 4;
      } else if (
        era.get(`talent:${target}:85`) &&
        (kojo.调教后自慰 < 3 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「啊啊，停不下来了！满脑子都是你，发情得像野兽一样了！」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(
            `「发情到停不下来这句该怎么归档啊……啊，又来了♪」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「爱慕那一栏早就被你改写了哦……完全超出数据之外呢。」`,
          );
        } else {
          await era.printAndWait(`「停不下来、停不下来，手指比脑子动得还快呢！」`);
        }
        // 处女追加句（同形分维；追加、不替换）
        if (era.get(`talent:${target}:0`) == 1) {
          if (rand_n(4) == 0) {
            await era.printAndWait(`「还是处女哦，所以这只是留给你的预习呢……」`);
          } else if (rand_n(3) == 0) {
            await era.printAndWait(`「处女膜还在，${sc()}却先记住了想你的这个频率哦。」`);
          } else if (rand_n(2) == 0) {
            await era.printAndWait(
              `「处女和爱慕两个变量写在一起，结论会变得很麻烦呢。」`,
            );
          } else {
            await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「没让你碰的地方，${sc()}自己先碰了哦……♪」`);
          }
        }
        // CFLAG:261  = 3（变量语义：CFLAG 族，261）
        kojo.调教后自慰 = 3;
      } else if (
        era.get(`abl:${target}:31`) >= 3 &&
        (kojo.调教后自慰 < 2 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「这样自慰下去的话……脑子要变成白痴了……」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(
            `「白痴化这个假设，${sc()}正在自己身上亲自验证呢……」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「阈值早就过了，记录上写得明明白白呢。」`);
        } else {
          await era.printAndWait(`「脑子在发糊，手却不听使唤，这算哪门子对照组啊……」`);
        }
        // 处女追加句（同形分维；追加、不替换）
        if (era.get(`talent:${target}:0`) == 1) {
          if (rand_n(4) == 0) {
            await era.printAndWait(`「还是处女却飙到这个数值，逻辑上不该成立啊……」`);
          } else if (rand_n(3) == 0) {
            await era.printAndWait(
              `「膜还在，脑子却快溶了，这两项放在一起真不体面。」`,
            );
          } else if (rand_n(2) == 0) {
            await era.printAndWait(
              `「没破膜却自慰到这个地步，这个样本得单独标出来呢。」`,
            );
          } else {
            await era.printAndWait(
              `${maybe_opener('breath', target, 0.15)}「在变笨的路上，${sc()}居然还带着一张处女证明呢……」`,
            );
          }
        }
        // CFLAG:261  = 2（变量语义：CFLAG 族，261）
        kojo.调教后自慰 = 2;
      } else if (kojo.调教后自慰 < 1 || game.kojo.口上开关 == 2) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「嗯、咕呜……呜嗯……」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「嗯……咕呜……这一门课，${sc()}还没预习过呢。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「呜嗯……第一次发出的声音，和预想的不一样啊……」`);
        } else {
          await era.printAndWait(`「小声一点，不然记录要被人听见了……」`);
        }
        // 处女追加句（同形分维；追加、不替换）
        if (era.get(`talent:${target}:0`) == 1) {
          if (rand_n(4) == 0) {
            await era.printAndWait(`「第一次自己动手，心得只有一句：还不太懂呢。」`);
          } else if (rand_n(3) == 0) {
            await era.printAndWait(`「处女自己碰阴核也算实验吗……算吧，嗯。」`);
          } else if (rand_n(2) == 0) {
            await era.printAndWait(
              `${maybe_opener('breath', target, 0.15)}「指头刚探进去一点点就停住了……记录到此为止。」`,
            );
          } else {
            await era.printAndWait(`「嗯……这里${sc()}还没做过对照呢……」`);
          }
        }
        // CFLAG:261  = 1（变量语义：CFLAG 族，261）
        kojo.调教后自慰 = 1;
      }
    }
  }

  if (game.train.初吻与自我口上 == 2) {
    if (
      era.get(`talent:${target}:76`) &&
      (kojo.百合PLAY < 5 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「对象是女的也一样，流程我熟得很。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「对象是女的也一样，流程我熟，快感变量也一样呢。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「女孩子的舌头更灵活一点，从数据上看反而更有利呢。」`);
      } else {
        await era.printAndWait(
          `「流程我熟，熟到可以反过来教她了呢……哦，这算自负吗？」`,
        );
      }
      // CFLAG:262  = 5（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 5;
    } else if (
      era.get(`talent:${target}:85`) &&
      (kojo.百合PLAY < 4 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「她碰我和我碰她，在解剖学上没有差别。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(
          `「她碰我和我碰她，在解剖上没有差别，在心跳数上倒是有哦。」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「解剖上没有差别，这话其实是说给我自己听的……」`);
      } else {
        await era.printAndWait(`「她的手指比你的细，可最终的快感结论是一样的呢。」`);
      }
      // CFLAG:262  = 4（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 4;
    } else if (
      era.get(`abl:${target}:33`) >= 3 &&
      (kojo.百合PLAY < 3 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「换成同性，生理数据也不会差太多。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「换成同性，生理数据不会差太多，情绪波动倒差了不少呢……」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「同性这一组，快感的分布比预想的还要宽呢。」`);
      } else {
        await era.printAndWait(
          `「样本换成女的，结论照样成立，这点多少有点不甘心呢。」`,
        );
      }
      // CFLAG:262  = 3（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 3;
    } else if (
      era.get(`abl:${target}:22`) >= 3 &&
      (kojo.百合PLAY < 2 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「对方的手比你的细，这点我注意到了。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「对方的手比你的细，触感这一栏，${sc()}记了满分哦。」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「你的手和她的差两公分，给人的感觉却差了一整格呢。」`);
      } else {
        await era.printAndWait(`「更细的手指能探得更细致，这条要补进笔记里。」`);
      }
      // CFLAG:262  = 2（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 2;
    } else if (kojo.百合PLAY < 1 || game.kojo.口上开关 == 2) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「两个人合作也算一个项目，那就做吧。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「两个人也算一个项目，不过样本量只有二，够不够呢……」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「一个项目，两个变量，各自测量，互不干扰哦。」`);
      } else {
        await era.printAndWait(`「那就做吧，做完了${sc()}要写两页观察报告呢。」`);
      }
      // 处女追加句（两支都是初次；追加、不替换）
      if (era.get(`talent:${target}:0`) == 1) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「双方都是处女，这个组合意外地没人写过论文呢。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「膜都还在，所以只停留在外部接触，这也算有效实验哦。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「她也是第一次，两个第一次凑一块儿，误差会很大呢。」`);
        } else {
          await era.printAndWait(`「处女对处女，结论只能靠推演，可${sc()}很想亲自试试哦♪」`);
        }
      }
      // CFLAG:262  = 1（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 1;
    }
  }

  if (game.train.初吻与自我口上 == 3) {
    if (
      era.get(`talent:${target}:76`) == 1 &&
      (kojo.朝口交 < 3 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「早上好。啊啊，晨间生理现象……就交给${sc()}来采集吧♪」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「早上好。啊啊，生理现象……每天早上的数据都准时得很呢♪」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「早上好。晨间排精那一栏，今天就由${sc()}来负责处理哦。」`);
      } else {
        await era.printAndWait(`「早上好。同一时间，同一现象，这叫完美的可复现性呢♪」`);
      }
      // CFLAG:263  = 3（变量语义：CFLAG 族，263）
      kojo.朝口交 = 3;
    } else if (
      era.get(`talent:${target}:85`) &&
      (kojo.朝口交 < 3 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(4) == 0) {
        await era.printAndWait(
          `「早上好。虽然早了点，开始研究吧。早上的话，脑细胞会活性化哟。」`,
        );
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「早上好。趁脑子最清醒，先把你这一项晨间采集做完哦。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「早上好。清晨的精液样本最新鲜，这句要写进报告里呢♪」`);
      } else {
        await era.printAndWait(`「早上好。早上的敏感度反应会快三成哦，这个数据要记下来。」`);
      }
      // CFLAG:263  = 3（变量语义：CFLAG 族，263）
      kojo.朝口交 = 3;
    } else if (
      era.get(`abl:${target}:16`) >= 5 &&
      (kojo.朝口交 < 2 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「嗯，算${sc()}的好意。你就躺着不用动了。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「嗯，算${sc()}的好意。你只要乖乖交出数据就好哦。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `「好意这个词用在这种地方，${sc()}自己都觉得妙呢。」`,
        );
      } else {
        await era.printAndWait(`「你就不用动了，动的是${sc()}，记好这一句哦♪」`);
      }
      // CFLAG:263  = 2（变量语义：CFLAG 族，263）
      kojo.朝口交 = 2;
    } else if (kojo.朝口交 < 1 || game.kojo.口上开关 == 2) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「别在意，只是我一时兴起。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「别在意，只是我一时兴起……就是兴起的次数有点多呢。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「一时兴起这一项，统计学上叫偶发事件哦……」`);
      } else {
        await era.printAndWait(`「别在意，反正明早大概也会一样呢♪」`);
      }
      // 处女追加句（只是晨间口部，膜未动；追加、不替换）
      if (era.get(`talent:${target}:0`) == 1) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「第一次做晨间奉仕，${sc()}却还留着处女膜，有点矛盾呢。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「处女、早晨、口腔奉仕，这一项只停留在外面呢……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「膜还在，所以早安仪式只练了一半哦。」`);
        } else {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「第一次的早晨，记录簿上的字写得有点抖呢。」`);
        }
      }
      // CFLAG:263  = 1（变量语义：CFLAG 族，263）
      kojo.朝口交 = 1;
    }
  }

  if (game.train.初吻与自我口上 == 4) {
    if (
      era.get(`abl:${target}:2`) >= 4 &&
      (kojo.调教后性交 < 2 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「事后的整理也归我管吗？」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「事后的整理也归我管吗？统计上这算附带作业呢。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `「整理也归我？那${sc()}顺便把今晚的数据也一并整理了哦。」`,
        );
      } else {
        await era.printAndWait(`「事后体温和心率全部记完再睡呢……」`);
      }
      // CFLAG:264  = 2（变量语义：CFLAG 族，264）
      kojo.调教后性交 = 2;
    } else if (kojo.调教后性交 < 1 || game.kojo.口上开关 == 2) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「做完就走吧，剩下的我自己处理。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「做完就走，剩下的我自己处理，这话听上去倒挺熟练的呢。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「你先走吧，${sc()}还要把今晚的数值再抄一遍呢……」`);
      } else {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「剩下的我自己处理，包括这点不甘心呢。」`);
      }
      // 崩坏追加句（同形分维；追加、不替换）
      if (era.get(`talent:${target}:9`) == 1) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「啊哈，做完就走……${sc()}连生气都忘了呢。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「事后整理？啊哈，手在抖，字都写不成行了呢。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「数据、数据……啊哈，全糊在一起了呢……」`);
        } else {
          await era.printAndWait(`「做完就走，${sc()}居然还在笑，这点得记下来哦。」`);
        }
      }
      // CFLAG:264  = 1（变量语义：CFLAG 族，264）
      kojo.调教后性交 = 1;
    }
  }

  if (game.train.初吻与自我口上 == 5) {
    if (kojo.夜袭 < 1 || game.kojo.口上开关 == 2) {
      if (rand_n(4) == 0) {
        await era.printAndWait(
          `「呵呵，能陪我加一下班吗？只有你和${sc()}的……淫乱实验♪」`,
        );
      } else if (rand_n(3) == 0) {
        await era.printAndWait(
          `「呵呵，能陪我加一下班吗？今夜这一组样本，还是我们两个♪」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「呵呵，夜里安静，最适合做那种私密实验了呢。」`);
      } else {
        await era.printAndWait(`「呵呵，加班费就由${sc()}用身体来付哦……」`);
      }
      // CFLAG:265  = 1（变量语义：CFLAG 族，265）
      kojo.夜袭 = 1;
    }
  }

  if (game.train.初吻与自我口上 == 6) {
    if (era.get(`talent:${target}:85`) && ((era.get(`mark:${target}:3`) || 0) < 3)) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「轮到我了吧？按规矩来就行。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(
          `「轮到我了吧？按规矩来，规矩这一栏${sc()}背得比谁都熟呢。」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「轮到我了吧？顺序和价位都是公开数据哦。」`);
      } else {
        await era.printAndWait(`「按规矩来吧，${sc()}会乖乖站着，只是会把账记下来呢。」`);
      }
    } else if (era.get(`mark:${target}:3`) == 3) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「标记是三个，我不用再确认了。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「标记是三个，我不用再确认了，第三下的时候${sc()}一直数着呢。」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「三个标记，三个买主，这笔账很清楚了哦。」`);
      } else {
        await era.printAndWait(`「标记全了，再确认一遍也只是研究者改不掉的习惯呢……」`);
      }
    } else if (era.get(`talent:${target}:76`)) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「这种场合，我会照惯例配合。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「这种场合我会照惯例做，惯例以外的部分就不记了呢。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「照惯例来吧，流程跑完就结束咯。」`);
      } else {
        await era.printAndWait(`「惯例之所以叫惯例，是因为结果完全可预测呢。」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「反正迟早会被卖掉，那就卖吧。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「反正会被卖掉，那就卖吧，价钱记得谈高一点哦。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「卖掉也是一种资源分配，统计表上总有这一格呢。」`);
      } else {
        await era.printAndWait(`「那就卖吧，只是别让${sc()}看见账本就好……」`);
      }
    }
    // 交付后的续句（补：原先四句之后就断在这里；追加、不替换）
    if (rand_n(4) == 0) {
      await era.printAndWait(`「卖出去的时候，记得把${sc()}的笔记一起留下哦。」`);
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`「这一栏的样本，换手之后就彻底断了吧……」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「卖掉之后，${sc()}的观测数据还会还给${sc()}吗？姑且问一下。」`);
    } else {
      await era.printAndWait(`「标价、换算、交付，这三步${sc()}都记熟了呢。」`);
    }
    if (era.get(`talent:${target}:122`) != 1) {
      await sell_maturo_k0(target, { rand }); // CALL SELL_MATURO_K0
    }
  }

  if (game.train.初吻与自我口上 == 9) {
    era.drawLine();
    if (rand_n(4) == 0) {
      await era.printAndWait(`「月经停了一阵，这一项我得记下来。」`);
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「月经停了一阵，周期这个词，今天起要改成待定了。」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「停经的天数，${sc()}是一笔一笔数过来的呢……」`);
    } else {
      await era.printAndWait(`「这一项得记下来，只是写完的时候，手有点发抖。」`);
    }
    era.drawLine();
  }

  if (game.train.初吻与自我口上 == 10) {
    era.drawLine();
    if (rand_n(4) == 0) {
      await era.printAndWait(`「体温比平时高，这算早期生理数据。」`);
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`「基础体温比平时高了零点四度，这算典型的早期数据哦。」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「早起量的，连续三天都偏高，曲线已经在说话了……」`);
    } else {
      await era.printAndWait(`「这算早期数据，先别急着下结论，写出来反而会紧张呢。」`);
    }
    era.drawLine();
  }

  if (game.train.初吻与自我口上 == 11) {
    if (kojo.妊娠发觉 >= 1) {
      return 0;
    }

    if (era.get(`talent:${target}:9`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「现在是研究的紧要时期，别的都不重要。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「现在是研究的时期，别的都不重要……啊哈，真的不重要呢。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「研究、研究……肚子里这个也算研究材料吗？……啊哈。」`);
      } else {
        await era.printAndWait(`「别的都不重要，所以这一项先放着不管吧。」`);
      }
      if (rand_n(4) == 0) {
        await era.printAndWait(`「不研究、不研究的话……」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「不研究、不研究的话，脑子会空出来去想别的呢……」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「不研究的话，手就会不自觉摸到肚子上去哦……」`);
      } else {
        await era.printAndWait(`「不研究、不研究……啊哈，这句话怎么停不下来了呢。」`);
      }
    } else if (
      era.get(`talent:${target}:85`) &&
      chara(target).event.妊娠相手 == 1
    ) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「来摸一下肚子吧……这是我和你的爱的结晶哦……♪」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「来摸一下肚子……里面这一项，${sc()}已经反复核验了三遍呢……♪」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「和你爱的结晶，这种煽情的词虽然不能写进报告，但我现在好想说给你听呢♪」`);
      } else {
        await era.printAndWait(`「摸一下这里，里面正流着你的魔族因子呢……♪」`);
      }
    } else if (
      era.get(`talent:${target}:136`) &&
      chara(target).event.妊娠相手 == 5
    ) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「终于……作为交尾的结果，怀上狗的孩子了……♪」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「终于……狗的那一栏，受孕结果正式出来了……♪」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「交尾的结果写在表格里，看着确实有点不可思议呢……♪」`);
      } else {
        await era.printAndWait(
          `「怀上狗的孩子……主人，这一项要怎么归档呢……♪」`,
        );
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「原来如此，怀上孩子了啊……」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「原来如此，怀上孩子了啊。原因那一栏，倒不用再推演了呢……」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「数据说怀孕了，${sc()}还在核对，可身体早就先认账了。」`);
      } else {
        await era.printAndWait(`「怀上了啊……那接下来几个月的观测日记，得另起一册了。」`);
      }
    }
    // CFLAG:271  = 1（变量语义：CFLAG 族，271）
    kojo.妊娠发觉 = 1;
  }

  if (game.train.初吻与自我口上 == 12) {
    if (kojo.生产 >= 1) {
      return 0;
    }

    if (era.get(`talent:${target}:9`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「产程我不熟，请照数据来。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「产程我不熟，请照数据来……啊哈，数据好像也不熟呢。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「痛觉这个变量，${sc()}从没设过这么高的上限啊……」`);
      } else {
        await era.printAndWait(`「照数据来……可这组数据到底是谁写的呢？……啊哈。」`);
      }
    } else if (
      era.get(`talent:${target}:85`) &&
      chara(target).event.妊娠相手 == 1
    ) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「你的孩子，我会好好生下来的。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「你的孩子，我会好好生下来，然后亲自记下第一笔成长数据哦。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「生下来以后，要第一个抱给你看呢……」`);
      } else {
        await era.printAndWait(`「你的孩子，我来生，你来数，分工很清楚哦♪」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「生下来之后的名字，我还没想好。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「生下来之后的名字还没想好，先按编号叫吧……」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「起名字还是编样本号，哪个更实用呢？现在没力气想了。」`);
      } else {
        await era.printAndWait(`「还没想好名字，不过性别、体重、时辰都提前留好格子了。」`);
      }
    }
    // CFLAG:272  = 1（变量语义：CFLAG 族，272）
    kojo.生产 = 1;
  }

  if (game.train.初吻与自我口上 == 999) {
    if (era.get(`talent:${target}:85`)) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「这里的孩子，我一个都不会漏看。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「这里的孩子我一个都不会漏看，每一个都要认真登记呢。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「漏看这个词，可不在${sc()}的字典里哦。」`);
      } else {
        await era.printAndWait(`「一个一个数过去，数到最后一个安稳睡着，我才去睡呢……」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「育儿室的灯，我留一盏。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「育儿室的灯我留一盏，亮着方便核对人数。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「留一盏灯，夜里起来正好顺手把记录补完。」`);
      } else {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「灯留着，${sc()}就不算一个人待着了……」`);
      }
    }
  }

  if (game.train.初吻与自我口上 == 998) {
    if (era.get(`talent:${target}:85`)) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「等孩子长大一点，再让你见吧。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「等长大一点再让你见，在那之前，成长数据都由我来守着呢。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「长大一点这个词，大概需要几个月的观察样本呢……」`);
      } else {
        await era.printAndWait(`「再让你见的时候，${sc()}会把厚厚的记录一起拿给你看哦。」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「不用常来，我会记着的。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「不用常来，我会记着。记着本身，也是一种在场呢。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「不用常来，来了反而不好做日常统计呢……」`);
      } else {
        await era.printAndWait(`「我会记着，记在纸上的东西不会自己走掉。」`);
      }
    }
  }

  // —— B 类补支：13 育儿室（K5 `:11419` 同形；cflag:273）——
  if (game.train.初吻与自我口上 == 13) {
    if (era.get(`talent:${target}:85`) || era.get(`talent:${target}:76`)) {
      if (era.get(`talent:${target}:153`)) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「快临月了，肚子的尺寸每天都要量一次哦。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「肚子里的孩子，再过几天就要出来了呢……♪」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「量到最后一格，${sc()}才算把这门课修完哦。」`);
        } else {
          await era.printAndWait(`「临月这个词写进日志的今天，终于有点实感了呢。」`);
        }
      } else if (era.get(`talent:${target}:154`)) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「你看，这孩子的手比数据里写的还要小一圈呢。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「育儿中这一栏，${sc()}从今天起要天天填满哦♪」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「他哭闹的规律，${sc()}已经能背下来了哦。」`);
        } else {
          await era.printAndWait(`「抱起来的重量和体温，我每天都记下来了呢。」`);
        }
      } else {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「育儿室这一栏，${sc()}先替自己占着哦。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「还没轮到${sc()}，不过记录表格早就准备好了呢。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「空着的格子，${sc()}会一直留给我们的孩子哦。」`);
        } else {
          await era.printAndWait(`「这一层安静得刚刚好，最适合静下心写记录呢。」`);
        }
      }
    }
    // CFLAG:273  = 1（变量语义：CFLAG 族，273）
    kojo.育儿室 = 1;
  }

  // —— B 类补支：14 亲离（K5 `:11437` 同形；cflag:274）——
  if (game.train.初吻与自我口上 == 14) {
    if (era.get(`talent:${target}:85`) || era.get(`talent:${target}:76`)) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「那孩子要走了，${sc()}在门口站着，最后还是没挥手。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「离巢这个词，原来落笔的时候这么难写啊……」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「走了也好，观察记录本来就该在某一页停笔的。」`);
      } else {
        await era.printAndWait(`「送走一个，表格上就又空出一行来了呢……」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「要走的就让他走吧，${sc()}不记这一笔了。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「亲离这一栏，${sc()}翻过去了。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「不送也不写，这样比较省事……」`);
      } else {
        await era.printAndWait(`「离开的人和留下的人，本来就属于不同类别。」`);
      }
    }
    // CFLAG:274  = 1（变量语义：CFLAG 族，274）
    kojo.亲离 = 1;
  }

  // TFLAG:13  = 0（变量语义：TFLAG 族，13）
  game.train.初吻与自我口上 = 0;

  return 0;
}

// dungeon_ryouzyoku_k12：迷宫凌辱前口上（ryouzyoku family）。处女/非处女 × 性格素质分档（冷漠/低姿态/刚强/胆怯等），含 A敏感/口交经验追加句。
async function dungeon_ryouzyoku_k12() {
  const target = era_flag.target;
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  if (era.get(`talent:${target}:0`) == 1) {
    await era.printAndWait(`「噫！请你们冷、冷静一点……」`);

    if (
      era.get(`talent:${target}:21`) == 1 ||
      era.get(`talent:${target}:22`) == 1
    ) {
      await era.printAndWait(`「救命啊……」`);

      return 0;
    } else if (
      era.get(`talent:${target}:17`) == 1 ||
      era.get(`talent:${target}:31`) == 1 ||
      era.get(`talent:${target}:36`) == 1
    ) {
      await era.printAndWait(
        `「你、你们快看，我还是处女哦。所以，请至少饶我一命……」`,
      );

      if (
        era.get(`talent:${target}:106`) == 1 ||
        era.get(`exp:${target}:1`) > 0
      ) {
        await era.printAndWait(`「不、不管怎么用我的肛门都可以哦……」`);
      }

      if (era.get(`exp:${target}:22`) > 0) {
        await era.printAndWait(`「口交的经验我有，一定、一定能满足你们的！」`);
      }
    } else if (
      era.get(`talent:${target}:11`) == 1 ||
      era.get(`talent:${target}:12`) == 1 ||
      era.get(`talent:${target}:15`) == 1 ||
      era.get(`talent:${target}:30`) == 1 ||
      era.get(`talent:${target}:34`) == 1
    ) {
      await era.printAndWait(
        `「怎、怎么能认输啊！区区凌辱，${sc()}是绝对不会认输的！」`,
      );
    } else if (
      era.get(`talent:${target}:10`) == 1 ||
      era.get(`talent:${target}:26`) == 1
    ) {
      await era.printAndWait(`「已、已经完蛋了……」`);
    } else {
      await era.printAndWait(`「你、你们……能商量一下吗？如果听得懂人话的话……」`);
    }
  } else {
    await era.printAndWait(`「不、不好意思，能请你们冷、冷静一下吗……」`);

    if (
      era.get(`talent:${target}:21`) == 1 ||
      era.get(`talent:${target}:22`) == 1
    ) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「拜托了……」`);

      return 0;
    } else if (
      era.get(`talent:${target}:17`) == 1 ||
      era.get(`talent:${target}:31`) == 1 ||
      era.get(`talent:${target}:36`) == 1
    ) {
      await era.printAndWait(
        `「做、做爱的经验我有哦，一定能满足你们的。所以，请至少饶我一命……」`,
      );

      if (
        era.get(`talent:${target}:106`) == 1 ||
        era.get(`exp:${target}:1`) > 0
      ) {
        await era.printAndWait(`「肛、肛门的话随便怎么用都可以……所以饶了我吧……」`);
      }

      if (era.get(`exp:${target}:22`) > 0) {
        await era.printAndWait(`「口交的经验我有，一定、一定能满足你们的！」`);
      }
    } else if (
      era.get(`talent:${target}:11`) == 1 ||
      era.get(`talent:${target}:12`) == 1 ||
      era.get(`talent:${target}:15`) == 1 ||
      era.get(`talent:${target}:30`) == 1 ||
      era.get(`talent:${target}:34`) == 1
    ) {
      await era.printAndWait(
        `「怎、怎么能认输啊！区区凌辱，${sc()}是绝对不会认输的！」`,
      );
    } else if (
      era.get(`talent:${target}:10`) == 1 ||
      era.get(`talent:${target}:26`) == 1
    ) {
      await era.printAndWait(`「已、已经完蛋了……」`);
    } else {
      await era.printAndWait(`「你、你们……能商量一下吗？如果听得懂人话的话……」`);
    }
  }

  return 0;
}

// dungeon_ryouzyoku_after_k12：迷宫凌辱后口上。处女/非处女 × EXP 经验分档感想。
async function dungeon_ryouzyoku_after_k12() {
  const target = era_flag.target;
  if (era.get(`talent:${target}:0`) == 1) {
    await era.printAndWait(`（得救了……连贞洁也守住了吗……）`);

    if (
      era.get(`talent:${target}:21`) == 1 ||
      era.get(`talent:${target}:22`) == 1
    ) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……还好，算捡回一条命。」`);

      return 0;
    }

    if (era.get(`exp:${target}:1`) > 20) {
      await era.printAndWait(`「肛门……咿呀！」`);
      await era.printAndWait(`「已经破破烂烂的了……」`);
    }

    if (era.get(`exp:${target}:22`) > 20) {
      await era.printAndWait(`「啊，下巴好酸……」`);
    }

    if (era.get(`exp:${target}:20`) > 20) {
      await era.printAndWait(`「呜欸……这就是精液的味道吗……」`);
    }
  } else {
    await era.printAndWait(`（好歹小命保住了，算是得救了吗……）`);

    if (
      era.get(`talent:${target}:21`) == 1 ||
      era.get(`talent:${target}:22`) == 1
    ) {
      await era.printAndWait(`「……先活下来再说。」`);

      return 0;
    }

    if (era.get(`exp:${target}:0`) > 20) {
      await era.printAndWait(`「阴道……已经恢复不了原状了……」`);
    }

    if (era.get(`exp:${target}:1`) > 20) {
      await era.printAndWait(`「肛门……咿呀！」`);
      await era.printAndWait(`「已经破破烂烂的了……」`);
    }

    if (era.get(`exp:${target}:22`) > 20) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「啊，下巴快脱臼了……」`);
    }

    if (era.get(`exp:${target}:20`) > 20) {
      await era.printAndWait(`「呜欸……这就是精液的味道吗……」`);
    }
  }

  return 0;
}

// dungeon_victory_k12：迷宫胜利口上（victory family）。
async function dungeon_victory_k12(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const a = era_flag.target; // A（迷宫胜利时目标角色，K10 dungeon_victory_k10 同款）
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  await era.printAndWait(`「${sc()}的胜率达到了95%哦。」`);

  if (
    era.get(`talent:${target}:21`) == 1 ||
    era.get(`talent:${target}:22`) == 1
  ) {
    await era.printAndWait(`「这是毋庸置疑的结果。」`);

    return 0;
  } else if (
    era.get(`talent:${target}:11`) == 1 ||
    era.get(`talent:${target}:12`) == 1 ||
    era.get(`talent:${target}:15`) == 1 ||
    era.get(`talent:${target}:30`) == 1 ||
    era.get(`talent:${target}:34`) == 1
  ) {
    if (rand_n(3) == 0) {
      await era.printAndWait(`「你们最好再多动动脑筋呢。」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「${sc()}的计算是无懈可击的。」`);
    } else {
      await era.printAndWait(`「不管模拟几次，结果都是一样的。」`);
    }
  } else if (
    era.get(`talent:${target}:10`) == 1 ||
    era.get(`talent:${target}:26`) == 1
  ) {
    await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「应该没问题吧……嗯，没问题……」`);

    return 0;
  } else {
    if (rand_n(3) == 0) {
      await era.printAndWait(`「${sc()}没有输的理由。」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「下次模拟一下新战术试试吧。」`);
    } else {
      await era.printAndWait(`「${sc()}每次战斗后都会有进步呢。」`);
    }
  }

  if (
    (era.get(`base:${a}:0`) * 100) / ((era.get(`maxbase:${a}:0`) || 0) < 50) ||
    (era.get(`base:${a}:1`) * 100) / ((era.get(`maxbase:${a}:1`) || 0) < 50)
  ) {
    await era.printAndWait(
      `「……不过，刚才那是预料外的攻击，得修正一下计算公式才行。」`,
    );
  } else {
    await era.printAndWait(`「这种程度的攻击，完全在预料范围内。」`);
  }

  return 0;
}

// dungeon_attack_k12：迷宫袭击口上（attack family）。
async function dungeon_attack_k12(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  if (chara(target).invasion.状态 == 2) {
    // CFLAG:1 角色状态（2 = 侵攻中）

    if (
      era.get(`talent:${target}:21`) == 1 ||
      era.get(`talent:${target}:22`) == 1
    ) {
      await era.printAndWait(`「……我要上了」`);

      return 0;
    } else if (
      era.get(`talent:${target}:11`) == 1 ||
      era.get(`talent:${target}:12`) == 1 ||
      era.get(`talent:${target}:15`) == 1 ||
      era.get(`talent:${target}:30`) == 1 ||
      era.get(`talent:${target}:34`) == 1
    ) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「虽然只是推算，但这一击应该是无法闪避的！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「来吧，还要攻击几次才会死呢？」`);
      } else {
        await era.printAndWait(`「${sc()}是绝对不会输的哦！证明给你看！」`);
      }
    } else if (
      era.get(`talent:${target}:10`) == 1 ||
      era.get(`talent:${target}:26`) == 1
    ) {
      await era.printAndWait(`「这种程度，也在预料范围内哦！」`);

      return 0;
    } else {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「你的胜率连万分之一也没有哦！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「躲躲看吧！试着超越${sc()}的计算吧！」`);
      } else {
        await era.printAndWait(`「${sc()}是……绝对无法战胜的！」`);
      }
    }
  } else {
    if (
      era.get(`talent:${target}:21`) == 1 ||
      era.get(`talent:${target}:22`) == 1
    ) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「……我要上了」`);

      return 0;
    } else if (
      era.get(`talent:${target}:11`) == 1 ||
      era.get(`talent:${target}:12`) == 1 ||
      era.get(`talent:${target}:15`) == 1 ||
      era.get(`talent:${target}:30`) == 1 ||
      era.get(`talent:${target}:34`) == 1
    ) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「要我来帮你算一算失败的几率吗？」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `「真想好好教育一下无知的你呢，用这门美妙的学问！」`,
        );
      } else {
        await era.printAndWait(
          `「你是绝对胜不了的……让${sc()}来证明这一点吧！」`,
        );
      }
    } else if (
      era.get(`talent:${target}:10`) == 1 ||
      era.get(`talent:${target}:26`) == 1
    ) {
      await era.printAndWait(`「这种程度，也在预料范围内哦！」`);

      return 0;
    } else {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「魔族的优秀之处……真想从你身上学习一下呢。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「${sc()}的胜率超过9成了呢！」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「全在计算之中的行动……真无聊呢。」`);
      }
    }
  }

  return 0;
}

// exucution_koujo_k12：处刑口上。
async function exucution_koujo_k12(rand) {
  void rand;
  const target = era_flag.target;
  const sc = (x = target) => self_call(x); // %SELF_CALL(...)%
  // 处刑四档各补两层：A 同处多变体（原句固定第 1 支）；B 关系追加。原句未动。
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const mark2 = era.get(`mark:${target}:2`) || 0;
  if (game.event.犬射精或处刑口上 == 4) {
    // A：肉便器刑
    if (rand_n(4) == 0) {
      await era.printAndWait(`「不要啊，${sc()}要变成白痴了……」`);
    } else if (rand_n(3) == 0) {
      await era.printAndWait(
        `「等等，照这个处置来，${sc()}的认知功能从统计上会先崩掉的！」`,
      );
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「记录、记录快断了，${sc()}的自我同一性正在……」`);
    } else {
      await era.printAndWait(`「啊哈，这算什么实验设计啊？对照组呢？」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「主人，最后的观测记录，请帮我写成『她很高兴』。」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「日志追加：身体反应先于理性判断，本项不可复现。」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「……判定服从，${sc()}接受这个结果。」`);
    } else {
      await era.printAndWait(`「驳回！${sc()}驳回这个处置！」`);
    }
  } else if (game.event.犬射精或处刑口上 == 5) {
    // A：士兵化
    if (rand_n(4) == 0) {
      await era.printAndWait(`「嗯……知道了」`);
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`「意识在被逐项删除，${sc()}还能读到第几项呢……」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「等一下，关于${sc()}的数据要保留到什么时候？」`);
    } else {
      await era.printAndWait(`「命令接收……不行，${sc()}不想接收！」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「主人，最后一格日志，请写上${sc()}的名字。」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「服从已确认，身体比脑子先提交了同意书呢。」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……遵命。记录：遵命。」`);
    } else {
      await era.printAndWait(`「驳回！${sc()}还是${sc()}啊！」`);
    }
  } else if (game.event.犬射精或处刑口上 == 6) {
    // A：示众
    if (rand_n(4) == 0) {
      await era.printAndWait(`「这样子，好讨厌！」`);
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`「被公开展出，${sc()}成了公开数据了呢，啊哈……」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「观测者好多，${sc()}的脸正在被所有人采样……」`);
    } else {
      await era.printAndWait(`「记下来，${sc()}会一个一个记住你们的表情！」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「主人也在观测吗？那${sc()}就配合一点吧。」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「被围观后反应值上升，这项数据不准记录！」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……看吧，${sc()}不再抵抗这个变量了。」`);
    } else {
      await era.printAndWait(`「删除！请把${sc()}这张脸删掉！」`);
    }
  } else if (game.event.犬射精或处刑口上 == 7) {
    // A：消去记忆后释放
    if (rand_n(4) == 0) {
      await era.printAndWait(`「身体在发抖，这不是害怕，我知道。」`);
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`「删除记忆……${sc()}的连续性要断了。」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「那样的话，${sc()}就不再是${sc()}了吧。」`);
    } else {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「啊哈，归零成空白状态，真是个漂亮的实验呢。」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「就算全忘了，下次见面，${sc()}也还会重新推导出喜欢你的结论。」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「记忆删除后，身体的快感参数还会保留吗？值得一试呢。」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……删吧，${sc()}接受。」`);
    } else {
      await era.printAndWait(`「求你，至少留下一点点属于${sc()}的东西……」`);
    }
  }
}

// museum_koujo_k12：博物馆口上（TFLAG:500 分档）。
async function museum_koujo_k12(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));

  if (game.event.博物馆口上 == 0) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「不要啊，变成石头什么的……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「石化的推进速度……先是脚，然后是腰，这得记下来……」`);
    } else {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「不要……话说回来，这种收藏手法，学界有先例吗？」`);
    }
  } else if (game.event.博物馆口上 == 1) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「救命！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「救命……不对，这种场合该喊什么？冷静，先观察自己……」`);
    } else {
      await era.printAndWait(`「被剖开的那一刻……痛觉的曲线，应该画得出来吧……」`);
    }
  } else if (game.event.博物馆口上 == 2) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「咕、咕欸……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「蜡液在降温，痛觉与温觉的阈值也在跟着变……」`);
    } else {
      await era.printAndWait(`「表情固定下来了……那我现在脸上是什么形状？」`);
    }
  } else if (game.event.博物馆口上 == 3) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「真是被要求摆出了耻辱的姿势呢……这样就行了吧？」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「耻辱的姿势……唔，这确实相当耻辱，不过关节可动域倒是变宽了。」`);
    } else {
      await era.printAndWait(`「这样就行了吧？……不对，我还在被人围观，这是多大的信息量啊。」`);
    }
  } else if (game.event.博物馆口上 == 4) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「身、身体的结构被改变的感觉……真是稀奇的……体……验……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「身体的结构被改写了……感觉偏了，坐标系也偏了。」`);
    } else {
      await era.printAndWait(`「关节变成了球形，自由度上升，代价是我自己。」`);
    }
  } else if (game.event.博物馆口上 == 5) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「变成石头之后，观察者就换成你们了。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「石化的过程从脚往上蔓延，有非常明确的推进速度。」`);
    } else {
      await era.printAndWait(`「不能动的话，就能把每一张脸都记下来，这算某种补偿吧。」`);
    }
  } else if (game.event.博物馆口上 == 6) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「彻底硬化以后，时间对我来说就不再是变量了。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「呼吸停了，心跳停了，思考却还在跑，这不合理。」`);
    } else {
      await era.printAndWait(`「硬化以后，痛觉输入变成了常数，可我却感觉到了别的东西。」`);
    }
  } else if (game.event.博物馆口上 == 7) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「请不要乱摸，石头的表面是有记录的。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「一块会记事的石头，对研究来说太危险了。」`);
    } else {
      await era.printAndWait(`「请不要碰我，我的表面在不断累积触感，迟早会被读出来的。」`);
    }
  } else if (game.event.博物馆口上 == 8) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「现在我是标本，标本不需要表情。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「被做成剥制标本以后，我终于能被准确地测量了。」`);
    } else {
      await era.printAndWait(`「标本不需要表情……那我脸上留着的这个是什么？」`);
    }
  } else if (game.event.博物馆口上 == 9) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「我的研究到这里为止，剩下的交给后来人吧。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「画我的人，请把比例画准，这是我最后的请求。」`);
    } else {
      await era.printAndWait(`「被挂在墙上以后，观察者与被观察者终于彻底分开了。」`);
    }
  }
}

// banishment_koujo_k12：流放口上（TFLAG:510）。
async function banishment_koujo_k12(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const sc = (x = target) => self_call(x); // %SELF_CALL(...)%

  // 【D 批】流放口上：76 淫乱 / 85 爱慕 / 兜底 三档，各档内 2-3 支变体，
  // 原句固定在兜底支的第一支。腔调不变：短句、全角空格断句、把一切都当记录。

  if (game.event.流放口上 == 0) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「力量没了，那就把身体当实验台吧，我很乐意。」`);
      } else {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「没有力量了，正好可以专心研究你。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「研究被迫中断了，可是关于你的那部分，我还没写完呢。」`);
      } else {
        await era.printAndWait(`「一切都被夺走了，${sc()}的记录里只剩你这一页。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「${sc()}的研究，就到此为止了吗……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「手抬不起来了……奇怪，明明没有外伤。」`);
      } else {
        await era.printAndWait(`「啊，${sc()}在发抖，记下这个生理反应。」`);
      }
    }
    await era.printAndWait(`封印落下后，${target_name}先做的事，是把手举到眼前翻过来看。`);
  } else if (game.event.流放口上 == 1) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「痕迹会留在你身上，那就是我来过的证明，记得哦。」`);
      } else {
        await era.printAndWait(`「地图上的痕迹会淡，你身上的不会。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「我走了以后，你要记得地图上我划的那一笔。」`);
      } else {
        await era.printAndWait(`「别把我从地图上擦掉，这是我唯一的要求。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「痕迹会留在地图上，那就是我来过的证明。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「名字会被擦掉，痕迹不会。」`);
      } else {
        await era.printAndWait(`「记录……我还没写够呢。」`);
      }
    }
    await era.printAndWait(`${target_name}用手指在地上划了一下，像在标一个位置。`);
  } else if (game.event.流放口上 == 2) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「没有实验台？那就拿你现场做一次吧。」`);
      } else {
        await era.printAndWait(`「在路上也能做实验，对象就是你。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「没有了实验台，我连能留下的东西都没有了。」`);
      } else {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「路很长，你会来送我吗？」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「这里没有实验台，只有路。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「前路看不见尽头，数据严重不足。」`);
      } else {
        await era.printAndWait(`「实验台被搬走了，连一张桌子都不剩。」`);
      }
    }
    await era.printAndWait(`她环视了一圈空下来的房间，只看了一眼。`);
  } else if (game.event.流放口上 == 3) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「记录留在原处了，包括你在我身上留下的那些。」`);
      } else {
        await era.printAndWait(`「我把每一次都记下来了，你要不要看？」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「记录留给你，这样你就不会忘了我。」`);
      } else {
        await era.printAndWait(`「能留下的东西，只剩这些纸了。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「走之前，我把记录都留在原处了。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「在抽屉第三格，别弄丢了。」`);
      } else {
        await era.printAndWait(`「写不下了，手在发抖，这不合逻辑。」`);
      }
    }
    await era.printAndWait(`她指了指桌角那叠纸，没有再说什么。`);
  } else if (game.event.流放口上 == 4) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「不必来追，我已经把你的数据全都背下来了。」`);
      } else {
        await era.printAndWait(`「追上来也没用，我不会跟你回去的。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「不必来追，我怕自己会忍不住停下来。」`);
      } else {
        await era.printAndWait(`「不要追了，这是${sc()}最后的体面。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「不必来追，追上也读不出来。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「前面的路没有任何标记。」`);
      } else {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「出了这扇门，数据就彻底断了。」`);
      }
    }
    await era.printAndWait(`她背对着你摆了摆手，脚步一次都没有乱。`);
  }
}

// public_exucution_koujo_k12：公开处刑口上（TFLAG:520）。
async function public_exucution_koujo_k12(rand) {
  void rand;
  if (game.event.公开处刑口上 == 0) {
    await era.printAndWait(`「咿呀啊！救命啊！」`);
  } else if (game.event.公开处刑口上 == 1) {
    await era.printAndWait(`「我不想死……谁来救救我……」`);
  } else if (game.event.公开处刑口上 == 2) {
    await era.printAndWait(`「要杀就快点动手，我在等人来收数据呢。」`);
  }
}

// grotesque_koujo_k12：猎奇处刑口上（TFLAG:530）。
async function grotesque_koujo_k12(rand) {
  void rand;
  if (game.event.猎奇处刑口上 == 0) {
    await era.printAndWait('');
  } else if (game.event.猎奇处刑口上 == 1) {
    await era.printAndWait('');
  } else if (game.event.猎奇处刑口上 == 2) {
    await era.printAndWait('');
  } else if (game.event.猎奇处刑口上 == 3) {
    await era.printAndWait('');
  } else if (game.event.猎奇处刑口上 == 4) {
    await era.printAndWait('');
  } else if (game.event.猎奇处刑口上 == 5) {
    await era.printAndWait('');
  } else if (game.event.猎奇处刑口上 == 6) {
    await era.printAndWait('');
  }
}

// enterenemy_koujo_k12：遭遇敌人口上。
async function enterenemy_koujo_k12(rand) {
  void rand;
  const target = era_flag.target;
  const a = era_flag.target; // A（目标角色）
  const sc = (x = target) => self_call(x); // %SELF_CALL(...)%
  if (era.get(`talent:${a}:21`) == 1 || era.get(`talent:${a}:22`) == 1) {
    await era.printAndWait(`「${sc(a)}的计算是不会出错的。」`);
  } else if (
    era.get(`talent:${a}:11`) == 1 ||
    era.get(`talent:${a}:12`) == 1 ||
    era.get(`talent:${a}:15`) == 1 ||
    era.get(`talent:${a}:30`) == 1 ||
    era.get(`talent:${a}:34`) == 1
  ) {
    await era.printAndWait(
      `「${sc(a)}的计算如果无误的话，魔王的失败已经确定下来了！」`,
    );
  } else if (era.get(`talent:${a}:10`) == 1 || era.get(`talent:${a}:26`) == 1) {
    await era.printAndWait(`「如果能再稍微多做点研究就好了……」`);
  } else {
    await era.printAndWait(`「${sc(a)}的胜率有98%哦。」`);
  }
}

// gohoubi_request_koujo_k12：请求褒美口上。
async function gohoubi_request_koujo_k12(rand) {
  void rand;
  const target = era_flag.target;
  const a = era_flag.target; // A（目标角色）
  const sc = (x = target) => self_call(x); // %SELF_CALL(...)%
  const is_martial_job =
    ((era.get(`talent:${a}:200`) || 0) !== 0 ||
      (era.get(`talent:${a}:203`) || 0) !== 0 ||
      (era.get(`talent:${a}:205`) || 0) !== 0 ||
      (era.get(`talent:${a}:207`) || 0) !== 0 ||
      (era.get(`talent:${a}:208`) || 0) !== 0 ||
      (era.get(`talent:${a}:210`) || 0) !== 0 ||
      (era.get(`talent:${a}:214`) || 0) !== 0 ||
      (era.get(`talent:${a}:218`) || 0) !== 0 ||
      (era.get(`talent:${a}:221`) || 0) !== 0) &&
    (era.get(`talent:${a}:201`) || 0) === 0 &&
    (era.get(`talent:${a}:216`) || 0) === 0;
  if (chara(a).stronghold.要求奖赏 == 0) {
    await era.printAndWait(`${chara_callname(a)}想要钱的样子`);
    await era.printAndWait(
      is_martial_job
        ? `「请给我保养武具与钻研武道理论的经费！」`
        : `「请给我研究资金！」`,
    );
  } else if (
    chara(a).stronghold.要求奖赏 == 1 ||
    chara(a).stronghold.要求奖赏 == 2 ||
    chara(a).stronghold.要求奖赏 == 3
  ) {
    // 同一行输出：无后缀 PRINTFORM/PRINT 连续
    // 不换行，末行 PRINTFORMW 才收行。兽名三档的条件提到
    // 语句外当取值、文本留在输出语句里（一条输出语句对应一整行台词，#625）
    const beast_word =
      chara(a).stronghold.要求奖赏 == 1
        ? '狗'
        : chara(a).stronghold.要求奖赏 == 2
          ? '猪'
          : '马';
    await era.printAndWait(
      `${chara_callname(a)}提出了与` + beast_word + `交尾的要求`,
    );
    await era.printAndWait(`「想要继续进行异种交配实验。」`);
  } else if (chara(a).stronghold.要求奖赏 == 4) {
    await era.printAndWait(`${chara_callname(a)}想要归来的吻`);
    await era.printAndWait(
      is_martial_job
        ? `「你的吻能让我的武道呼吸更加凝练。」`
        : `「你的吻对研究很有帮助呢。」`,
    );
  } else if (chara(a).stronghold.要求奖赏 == 5) {
    await era.printAndWait(`${chara_callname(a)}想要和你做爱`);
    await era.printAndWait(`「想要你的精液呢。」`);
  } else if (chara(a).stronghold.要求奖赏 == 6) {
    await era.printAndWait(`${chara_callname(a)}想要精液`);
    await era.printAndWait(`「一喝下你的精液，头脑就格外清晰呢。」`);
  } else if (chara(a).stronghold.要求奖赏 == 7) {
    await era.printAndWait(`${chara_callname(a)}想要开乱交派对`);
    await era.printAndWait(`「偶尔也想开开乱交派对试试呢。」`);
  } else if (chara(a).stronghold.要求奖赏 == 8) {
    await era.printAndWait(`${chara_callname(a)}想要你的尿液作为报酬`);
    await era.printAndWait(`「只要是你的东西，不管是什么我都会很开心呢。」`);
  } else if (chara(a).stronghold.要求奖赏 == 9) {
    await era.printAndWait(`${chara_callname(a)}想要处男作为报酬`);
    await era.printAndWait(`「对不懂性知识的家伙进行启蒙教育，是${sc(a)}的义务呢。」`);
  }
}

// gohoubi_after_koujo_k12：奖赏结算后口上（choice 参数分档，TFLAG:18 改经 choice 参数传递——kojo-dungeon-after.js 头注结论）。
async function gohoubi_after_koujo_k12(rand, cid, choice) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  void cid;
  const target = era_flag.target;
  const a = era_flag.target; // 源 A（分发方 gohoubi_after_koujo 已把 target 置为 cid）
  const sc = (x = target) => self_call(x); // %SELF_CALL(A)%
  void rand_n;
  if (choice == 0) {
    await era.printAndWait(`「诶诶，怎么能这样啊……」`);
    return 0;
  } else if (choice == 1) {
    await era.printAndWait(
      `${maybe_opener('lashes', target, 0.15)}「太棒了！下次${sc(a)}也得拿出什么像样的研究成果呢！」`,
    );
    return 0;
  } else if (choice == 2) {
    if (chara(a).stronghold.要求奖赏 == 0) {
      await era.printAndWait(`「太棒了！这样一来，研究就能更进一步了。」`);
    } else if (chara(a).stronghold.要求奖赏 == 1) {
      if (era.get(`talent:${a}:0`) == 1) {
        await era.printAndWait(`「把处女献给狗什么的，倒是个不错的纪念日呢。」`);
      } else {
        await era.printAndWait(`「太棒了！研究、研究♪」`);
      }
    } else if (chara(a).stronghold.要求奖赏 == 2) {
      if (era.get(`talent:${a}:0`) == 1) {
        await era.printAndWait(`「把处女献给猪什么的，倒是个不错的纪念日呢。」`);
      } else {
        await era.printAndWait(`「太棒了！早就想研究一下猪的生殖行为了♪」`);
      }
    } else if (chara(a).stronghold.要求奖赏 == 3) {
      if (era.get(`talent:${a}:0`) == 1) {
        await era.printAndWait(`「把处女献给马什么的，倒是个不错的纪念日呢。」`);
      } else {
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「太棒了！与马交配时阴道能不能承受得住，就让我亲自试试吧。」`,
        );
      }
    } else if (chara(a).stronghold.要求奖赏 == 4) {
      await era.printAndWait(`「亲脸蛋也行哦，啾的一下。」`);
    } else if (chara(a).stronghold.要求奖赏 == 5) {
      if (era.get(`abl:${a}:2`) > era.get(`abl:${a}:3`)) {
        await era.printAndWait(`「绝对要受精哦！好期待呢！」`);
      } else {
        await era.printAndWait(`「无论什么时候都想受精呢……这次也拜托你了。」`);
      }
    } else if (chara(a).stronghold.要求奖赏 == 6) {
      await era.printAndWait(`「这在研究里可以用来美容呢，谢谢。」`);
    } else if (chara(a).stronghold.要求奖赏 == 7) {
      if (era.get(`talent:${a}:0`) == 1) {
        await era.printAndWait(`「偶尔把研究抛在脑后，专心来做爱吧！」`);
      } else {
        await era.printAndWait(`「偶尔把研究抛在脑后，尽情来做爱吧！」`);
      }
    } else if (chara(a).stronghold.要求奖赏 == 8) {
      await era.printAndWait(`「饮尿疗法究竟效果如何，下次就好好研究看看吧。」`);
    } else if (chara(a).stronghold.要求奖赏 == 9) {
      if (era.get(`abl:${a}:2`) > era.get(`abl:${a}:3`)) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「你觉得怎样？这可是女人的阴部哦。」`);
      } else {
        await era.printAndWait(`「你觉得怎样？这可是女人的肛门哦。」`);
      }
    }
  }
}

// osioki_koujo_k12：惩罚结算后口上（choice 参数分档，同 gohoubi_after 结论）。
async function osioki_koujo_k12(rand, cid, choice) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  void cid;
  const target = era_flag.target;
  const a = era_flag.target; // 源 A（分发方 gohoubi_after_koujo 已把 target 置为 cid）
  const sc = (x = target) => self_call(x); // %SELF_CALL(A)%
  void rand_n;
  if (choice == 0) {
    await era.printAndWait(`「求你了，别吓我啊……」`);
  } else if (choice == 1) {
    if (era.get(`abl:${a}:21`) >= 3) {
      await era.printAndWait(`「痛觉转化成快感了……好有效啊♪」`);
    } else {
      await era.printAndWait(`「呀啊啊啊啊啊！」`);
    }
  } else if (choice == 2) {
    if (era.get(`abl:${a}:17`) >= 4) {
      await era.printAndWait(`「毫无知性可言、像母猪一样的自慰……好好看着吧♪」`);
    } else {
      await era.printAndWait(`「呜呜，这样一点知性都没有的行为……」`);
    }
  } else if (choice == 3) {
    if (era.get(`abl:${a}:17`) >= 6) {
      await era.printAndWait(`「在路边排泄，${sc(a)}可真是个笨蛋啊♪」`);
    } else {
      await era.printAndWait(`「呜呜，这样一点知性都没有的行为……」`);
    }
  } else if (choice == 4) {
    if (era.get(`abl:${a}:21`) >= 3) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「再多一点，更用力地鞭笞我吧♪啊呜♪」`);
    } else {
      await era.printAndWait(`「唔……天才，总要在痛苦中学习啊……」`);
    }
  } else if (choice == 5) {
    if (era.get(`talent:${a}:88`) == 1 || era.get(`talent:${a}:76`) == 1) {
      await era.printAndWait(
        `「啊啊啊，这样尿出来，要变成白痴了♪${sc(a)}要变成白痴了啊♪」`,
      );
    } else {
      await era.printAndWait(`「太不卫生了……${sc(a)}真是大失败呢。」`);
    }
  } else if (choice == 6) {
    await era.print(`「唉，要去扫厕所吗……」`);
  } else if (choice == 7) {
    await era.print(`「明明对研究来说体力是必要的……」`);
  } else if (choice == 8) {
    await era.printAndWait(`「药物的影响……也当成一种研究的话……」`);
  } else if (choice == 9) {
    await era.printAndWait(`「这一项，我绝不记进日志里。」`);
  }
}

// gobi_koujo_k12：语尾口上（gobi family，ARG:0 → arg0 参数）。
function gobi_koujo_k12(arg0, rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  if (arg0 == 1) {
    return `的哟♪`;
  } else if (arg0 == 2) {
    return `的呢！`;
  } else if (arg0 == 3) {
    return `的哟……`;
  } else if (arg0 == 4) {
    return `的样子……呢。`;
  } else if (arg0 == 5) {
    return `的哟……`;
  } else {
    if (rand_n(3) == 0) {
      return `的哟。`;
    } else if (rand_n(2) == 0) {
      return `的样子哦。`;
    } else {
      return `什么的。`;
    }
  }
}

// colosseum_kojo_12：死斗场专用口上（TEQUIP:55 时由头部检查岔来）。
// 本地函数不进 family 分发（同 dog_kojo_12）。
async function colosseum_kojo_12(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  void rand_n;
  if (era_flag.selectcom == 55 || era_flag.selectcom == 200) {
    if (era.get(`base:${target}:1`) <= 0) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「已经站不住了，胜率是零。」`);
      } else {
        await era.printAndWait(`「腿已经动不了了，算不出任何胜率。」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「体力只剩两成，但这不影响我的判断。」`);
      } else {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「还剩一点体力，判断力还没有下降。」`);
      }
    }
    return 0;
  }

  if (era_flag.selectcom == 56 || (era_flag.selectcom >= 201 && era_flag.selectcom <= 207)) {
    if (era.get(`base:${target}:1`) <= 0) {
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「已经不行了……要完了……」`);
        } else {
          await era.printAndWait(`「要完了……我算过了，没有别的解。」`);
        }
      } else {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「已经不行了……要完了……」`);
        } else {
          await era.printAndWait(`「站不起来了，这一场就到这里吧。」`);
        }
      }
    } else {
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「${sc()}是绝对……不会认输的！」`);
        } else {
          await era.printAndWait(`「${sc()}不会输，我算出的结果只有一个！」`);
        }
      } else {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「${sc()}是绝对……不会认输的！」`);
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「我不会认输，胜负还没定呢！」`);
        }
      }
    }
    return 0;
  }

  if (era_flag.selectcom == 31) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「助手在看吗？那就让她看吧。」`);
      } else {
        await era.printAndWait(`「助手在旁边看着，那就当作实验被记录下来吧。」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「舌头只是我的工具之一，仅此而已。」`);
      } else {
        await era.printAndWait(`「舌头的动作只要按步骤来，就不会出错。」`);
      }
    }
    return 0;
  }

  if (era_flag.selectcom == 5) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「张开嘴吗？这算奉仕流程，我可以做。」`);
      } else {
        await era.printAndWait(`「奉仕的流程我记住了，可以执行。」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「这种事和知识量无关，我知道该怎么做。」`);
      } else {
        await era.printAndWait(`「书本上虽然没写，但我推演得出来。」`);
      }
    }
    return 0;
  }

  if (era_flag.selectcom == 21) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「助手也在做同样的事吗？那我不必格外在意。」`);
      } else {
        await era.printAndWait(`「助手一样在做，我没有格外紧张的理由。」`);
      }
    } else if (game.train.死斗场敌种 == 206) {
      // tflag:400
      if (rand_n(2) === 0) {
        await era.printAndWait(`「对着非人的东西，我也照样能做。」`);
      } else {
        await era.printAndWait(`「对象不是人，变量反而更少。」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「交配实验的对象是异种，变量太多了。」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「异种交配的数据不够，只能边做边记了。」`);
      }
    }
    return 0;
  }

  if (era_flag.selectcom == 27) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(`「从后面进我看不见，只能靠触觉推算了。」`);
    } else if (game.train.死斗场敌种 == 206) {
      // tflag:400
      await era.printAndWait(`「异种加上后入，这个组合我记下了。」`);
    } else {
      await era.printAndWait(`「深度由对方决定，这不是我能控制的。」`);
    }
    return 0;
  }

  if (era_flag.selectcom == 51) {
    await era.printAndWait(`「要抽鞭子的话，先给我一个总数，我会自己数着。」`);
    return 0;
  }

  return 0;
}

// ntr_koujo_k12：NTR 事件口上（ntr_koujo_family）。P = NTR 事件
// 类型（1 处女献出 / 2 肛门 / 3 家畜 / 4 授精 / 5+ 绝顶等），记位 CFLAG:650-657。
async function ntr_koujo_k12(rand, P) {
  void rand;
  const target = era_flag.target;
  const kojo = chara(target).kojo;
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  P = P ?? 0;
  // D 类加厚（ntr / colosseum / benki）：同处变体池的随机源，原句固定在池内第 1 支
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  if (kojo.NTR再捕获 == 0) {
    // CFLAG:650  = 1（变量语义：CFLAG 族，650）
    kojo.NTR再捕获 = 1;
  }

  if (P == 1) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「看到了吗，魔王大人？${sc()}把处女献出去了哦。」`,
        );
      } else {
        await era.printAndWait(`「看到了吗，魔王大人？${sc()}的第一次，现在正被别人夺走哦。」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「好开心……${sc()}把处女献出去了。」`);
      } else {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「好开心……${sc()}的第一次已经交出去了……」`);
      }
    }
    // CFLAG:651  = 1（变量语义：CFLAG 族，651）
    kojo.NTR_651 = 1;
  } else if (P == 2) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「看到了吗，魔王大人？${sc()}的肛门，因为狂王大人而彻底觉醒了哦。」`,
        );
      } else {
        await era.printAndWait(`「看到了吗，魔王大人？${sc()}的肛门，已经被狂王大人打开了哦。」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「好开心……${sc()}的身体是狂王大人的东西了……」`);
      } else {
        await era.printAndWait(`「好开心……${sc()}的肛门，已经属于狂王大人了……」`);
      }
    }
    // CFLAG:652  = 1（变量语义：CFLAG 族，652）
    kojo.NTR_652 = 1;
  } else if (P == 3) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「魔王大人看到了吗？${sc()}变成狂王大人的家畜了哦……」`,
        );
      } else {
        await era.printAndWait(`「魔王大人看到了吗？${sc()}已经是被牵着走的家畜了哦……」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「${sc()}是狂王大人的……家畜哦……」`);
      } else {
        await era.printAndWait(`「${sc()}是家畜……被牵着的家畜哦……」`);
      }
    }
    // CFLAG:653  = 1（变量语义：CFLAG 族，653）
    kojo.NTR_653 = 1;
  } else if (P == 4) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「魔王大人快看吧，${sc()}正被狂王大人授精呢……」`,
        );
      } else {
        await era.printAndWait(`「魔王大人快看吧，${sc()}的子宫正被灌得满满的呢……」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「${sc()}要怀上……狂王大人的孩子了！」`);
      } else {
        await era.printAndWait(`「${sc()}的肚子里……已经有了狂王大人的种子了！」`);
      }
    }
    // CFLAG:654  = 1（变量语义：CFLAG 族，654）
    kojo.NTR_654 = 1;
  } else if (P == 5) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「好厉害啊，狂王大人，好厉害啊！」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「好厉害啊，狂王大人！${sc()}的身体还在发抖呢！」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「好厉害啊，狂王大人，好厉害啊！」`);
      } else {
        await era.printAndWait(`「好厉害啊，狂王大人……手腕还在发抖，停不下来了！」`);
      }
    }
    // CFLAG:655  = 1（变量语义：CFLAG 族，655）
    kojo.NTR_655 = 1;
  } else if (P == 6) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「好厉害啊，狂王大人，好厉害啊！」`);
      } else {
        await era.printAndWait(`「好厉害啊、好厉害……${sc()}还想再来一次！」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「好厉害啊，狂王大人，好厉害啊！」`);
      } else {
        await era.printAndWait(`「好厉害啊……啊，${sc()}的身价，涨一点也可以吧？」`);
      }
    }
    // CFLAG:656  = 1（变量语义：CFLAG 族，656）
    kojo.NTR_656 = 1;
  } else if (P == 7) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「请让我全心全意地奉仕你吧……」`);
      } else {
        await era.printAndWait(`「请让我全心全意地奉仕你吧……这是${sc()}得出的结论。」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「请让我全心全意地奉仕你吧……」`);
      } else {
        await era.printAndWait(`「请让我……全心全意地奉仕你吧……嗯……」`);
      }
    }
    // CFLAG:657  = 1（变量语义：CFLAG 族，657）
    kojo.NTR_657 = 1;
  } else if (P == 20) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「魔王大人快看吧！${sc()}正在生下狂王大人的孩子呢……」`,
        );
      } else {
        await era.printAndWait(`「魔王大人快看吧！${sc()}生下孩子的样子，全都好好看着哦。」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「能生下狂王大人的孩子真是荣幸呢……」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「能生下狂王大人的孩子……这在统计上也是莫大的光荣呢……」`);
      }
    }
  }

  return 0;
}

// benki_koujo_k12：肉便器行动口上（benki_koujo_family）。A = 目标角色
// （era_flag.target）。FLAG:62 行动类型 0-12 档 × 常识改写（FLAG:63==1）/淫乱/爱慕/
// 侍奉Lv5/それ以外 五选一。CALL BENKI_PLAYER_NAME 输出玩家称呼——真身
// ere/system/train/benki.js 的 benki_player_name() 返回字符串，调用点自行 print
// （K3 同款延迟 require）。
async function benki_koujo_k12(rand) {
  void rand;
  const target = era_flag.target;
  const a = era_flag.target; // A（肉便器行动对象）
  const target_name = chara_callname(a); // %SAVESTR:A%（初稿已展开）
  const sc = (x = target) => self_call(x); // %SELF_CALL(A)%
  const benki_player_name = () =>
    require('#/system/train/benki').benki_player_name(); // CALL BENKI_PLAYER_NAME
  if (game.train.肉便器行动 == 0) {
    if (game.dungeon.肉便器常识改写 == 1) {
      await era.printAndWait(
        `「感谢前来协助${sc(a)}的『研究』♪${sc(a)}也会更努力的，可以继续帮${sc(a)}做更多『实验』吗？拜托咯……♪」`,
      );
    } else if (era.get(`talent:${a}:76`) == 1) {
      await era.printAndWait(
        `「你们的龟头垢，一会儿能让我回收采样吗？看起来能好好研究一下呢。」`,
      );
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「喂喂，再坚持一下，再过一会儿就要射精了。」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「把精液全射出来吧……」`);
    } else {
      await era.printAndWait(`「呜呜……太不卫生了……好脏……」`);
    }
  } else if (game.train.肉便器行动 == 1) {
    if (game.dungeon.肉便器常识改写 == 1) {
      await era.printAndWait(
        `「比起雄性的阴茎，还是女孩子的身体更有趣啊……${sc(a)}能进行这项『研究』，真是太『幸福』啦♪」`,
      );
      await era.printAndWait(
        `「刚听说常识被改写的时候还有点抵触……可认真一想，『女孩子之间做快乐的事很正常』，那不是理所当然的吗♪」`,
      );
      await era.printAndWait(
        `${maybe_opener('breath', target, 0.15)}「真不知道该怎么感谢赐予了这么『美妙』催眠的魔王大人呢♪」`,
      );
    } else if (era.get(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「哈啊哈啊……再抱紧一点……」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「真是好孩子……再把我抱紧一点……」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「让我亲亲吧……」`);
    } else {
      await era.printAndWait(`「是女人吗……」`);
    }
  } else if (game.train.肉便器行动 == 2) {
    if (game.dungeon.肉便器常识改写 == 1) {
      await era.printAndWait(
        `「……从之前开始，我就作为牝犬家畜肉便器，像这样和野兽重复着『交配实验』的『研究』……」`,
      );
      await era.printAndWait(
        `「${sc(a)}对负责这项『研究』还是『十分满足』的来着……难道有什么疑虑吗？」`,
      );
      await era.printAndWait(
        `${maybe_opener('breath', target, 0.15)}「常识改写？……真搞不懂你在说什么，这可是『${sc(a)}自愿参与』的哦？」`,
      );
    } else if (era.get(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「噗唏、噗唏！噗唏，哈啊哈啊……」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「汪、汪！汪，哈啊哈啊……」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「让我蹭一蹭吧……」`);
    } else {
      await era.printAndWait(`「呜呜……动物的臭味……」`);
    }
  } else if (game.train.肉便器行动 == 3) {
    if (game.dungeon.肉便器常识改写 == 1) {
      // 前缀是 PRINTFORMW（自带换行与等待：本行到此为止），接着的 CALL
      // BENKI_PLAYER_NAME（名字）与后文落在**新的一行**——拆成两条
      // 语句按两行输出（同句式的 K0/K3 前缀是 PRINTFORM，那才是同一行）；
      // 名字按 #599 用插值接在 CALL 的位置
      await era.printAndWait(`「多亏`);
      await era.printAndWait(
        `${benki_player_name()}的帮助，同时使用肛门和性器的『交配实验』才得以进行咯♪」`,
      );
      await era.printAndWait(
        `「虽然被魔王大人做了肉便器洗脑，但委托${sc(a)}开展新『研究』的魔王大人真是太温柔了呢♪」`,
      );
      await era.printAndWait(
        `「这副身体到底能让多少雄性快活呢……每天都可以做『实验』，『实在是太爽了』啦♪」`,
      );
    } else if (era.get(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「哈啊哈啊……里面……被摩擦着呢……」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「哈啊哈啊……里面被你摩擦着，好舒服……」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「换我来吧……拜托了」`);
    } else {
      await era.printAndWait(`「呜呜……两边都被……」`);
    }
  } else if (game.train.肉便器行动 == 4) {
    if (game.dungeon.肉便器常识改写 == 1) {
      // 同型的第二处（前缀 PRINTFORMW + CALL + 后续）；名字按 #599 插值
      await era.printAndWait(`「多亏`);
      await era.printAndWait(
        `${benki_player_name()}的帮助，把性器用到松弛的『交配实验』才得以进行咯♪」`,
      );
      await era.printAndWait(
        `「虽然被魔王大人做了肉便器洗脑，但委托${sc(a)}开展新『研究』的魔王大人真是太温柔了呢♪」`,
      );
      await era.printAndWait(
        `「为了验证性器到底能让大家多舒服，干脆直接向大家『公开成果』啦……每天都能做『实验』，『实在是太爽了』♪」`,
      );
    } else if (era.get(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「阴道……被扩张了……」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「阴道……被越撑越开了……」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「后面可不行哦，把前面借你用吧……」`);
    } else {
      await era.printAndWait(`「呜呜，你的这份要求，我就照做吧……」`);
    }
  } else if (game.train.肉便器行动 == 5) {
    if (game.dungeon.肉便器常识改写 == 1) {
      // 同型的第三处（前缀 PRINTFORMW + CALL + 后续）；名字按 #599 插值
      await era.printAndWait(`「多亏`);
      await era.printAndWait(
        `${benki_player_name()}的帮助，把肛门用到松弛的『交配实验』才得以进行咯♪」`,
      );
      await era.printAndWait(
        `${maybe_opener('breath', target, 0.15)}「虽然被魔王大人做了肉便器洗脑，但委托${sc(a)}开展新『研究』的魔王大人真是太温柔了呢♪」`,
      );
      await era.printAndWait(
        `「『用肛门做爱很正常』嘛，『没什么好羞耻』的……每天都能做『实验』，『实在是太爽了』啦♪」`,
      );
    } else if (era.get(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「肛门、湿漉漉的……」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「肛门里面湿漉漉的了……」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「你要的肛交奉仕，我就照做吧……」`);
    } else {
      await era.printAndWait(`「呜呜……屁股被……」`);
    }
  } else if (game.train.肉便器行动 == 6) {
    if (game.dungeon.肉便器常识改写 == 1) {
      // 同型的第四处（前缀 PRINTFORMW + CALL + 后续）；名字按 #599 插值
      await era.printAndWait(`「多亏`);
      await era.printAndWait(
        `${benki_player_name()}的阴茎相助，几乎让下巴脱臼的『实验』才得以进行咯♪」`,
      );
      await era.printAndWait(
        `「虽然被魔王大人做了肉便器洗脑，但委托${sc(a)}开展新『研究』的魔王大人真是太温柔了呢♪」`,
      );
      await era.printAndWait(
        `${maybe_opener('cheek', target, 0.15)}「眼前的阴茎，正散发着那股『非它不可的香味』呢……每天都能做『实验』，『实在是太爽了』啦♪」`,
      );
    } else if (era.get(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「含到底的深度由我来报，你照做就行。」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「咽喉的位置我来定，到舌根为止，主人。」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「这个角度，我还可以再放松一点。」`);
    } else {
      await era.printAndWait(`「口腔虽然不是性器官，不过当作实验台倒是可以。」`);
    }
  } else if (game.train.肉便器行动 == 7) {
    if (game.dungeon.肉便器常识改写 == 1) {
      await era.printAndWait(`「大家好，前`);
      // IF/ELSEIF 的勇者/冒险者段与后文同属一行——PRINTFORM 不换行（#584）
      const hero_word =
        ((era.get(`talent:${a}:122`) || 0) == 0)
          ? '勇者'
          : era.get(`talent:${a}:122`)
            ? '冒险者'
            : '';
      await era.printAndWait(
        hero_word +
          `${target_name}哟♪」「${sc(a)}败给伟大的魔王大人之后……毫无抵抗地被洗脑成牝犬家畜肉便器啦♪」`,
      );
      await era.printAndWait(
        `「现在正作为对野兽阴茎感兴趣的大变态，在魔王大人手下做『研究』呢♪」`,
      );
      await era.printAndWait(
        `「这种『异种交配实验』绝对会成为惊人的成果……所以想让更多人看到${sc(a)}交尾的样子啊♪」`,
      );
    } else if (era.get(`talent:${a}:牝犬`)) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「狗的名字我还没记，先按编号记吧。」`);
    } else if (era.get(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「四条腿的样本，我分得出个体差异。」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「抬头看向这边，我来报个位置。」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「轮到我介绍了吗？那我照研究报告来说吧。」`);
    } else {
      await era.printAndWait(`「虽然不是家畜，但也差不了多少了。」`);
    }
  } else if (game.train.肉便器行动 == 9) {
    if (game.dungeon.肉便器常识改写 == 1) {
      await era.printAndWait(`「大家好，前`);
      // IF/ELSEIF 的勇者/冒险者段与后文同属一行——PRINTFORM 不换行（#584）
      const hero_word =
        ((era.get(`talent:${a}:122`) || 0) == 0)
          ? '勇者'
          : era.get(`talent:${a}:122`)
            ? '冒险者'
            : '';
      await era.printAndWait(
        hero_word +
          `${target_name}哟♪」「${sc(a)}败给伟大的魔王大人之后……被彻头彻尾地调教并洗脑咯♪」`,
      );
      await era.printAndWait(
        `「现在作为喜欢在野外裸体的露出狂，在魔王大人手下做『研究』呢♪」`,
      );
      await era.printAndWait(
        `「这种『野外研究』非常浅显易懂……让别人看见自己裸体的样子，真是件非常舒服的事啊♪」`,
      );
    } else if (era.get(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「被围观的时候体温会升高，这组数据可以测出来。」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「站立的位置和阳光的角度，我都提前记过了。」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「请你们不要靠太近，观看席在那边。」`);
    } else {
      await era.printAndWait(`「看的人越多，记录就越完整。」`);
    }
  } else if (game.train.肉便器行动 == 12) {
    if (game.dungeon.肉便器常识改写 == 1) {
      await era.printAndWait(`「大家好，前`);
      // IF/ELSEIF 的勇者/冒险者段与后文同属一行——PRINTFORM 不换行（#584）
      const hero_word =
        ((era.get(`talent:${a}:122`) || 0) == 0)
          ? '勇者'
          : era.get(`talent:${a}:122`)
            ? '冒险者'
            : '';
      await era.printAndWait(
        hero_word +
          `${target_name}哟♪」「${sc(a)}被伟大的魔王大人打败之后……毫无抵抗地被开发了全身上下每一处敏感点啦♪」`,
      );
      await era.printAndWait(
        `「现在成了除了自慰什么都不会思考的自慰狂，一直一个人做着『研究』哦♪」`,
      );
      await era.printAndWait(
        `「啊啊，大家正在看着${sc(a)}的『研究』呢……光这么想着，就又要绝顶了啊♪」`,
      );
    } else if (era.get(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「一只手就够了，肌肉记忆不需要视觉辅助。」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「这个频率是量出来的，不是随意的。」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「就算有人看着，手也不会停，这点我知道。」`);
    } else {
      await era.printAndWait(`「被看着的时候反而更容易集中，这算条件反射吧。」`);
    }
  }

  return 0;
}

module.exports = {
  k12_kojo2,
  kojo_message_com_12,
  kojo_message_palamcng_12,
  kojo_message_markcng_12,
  self_kojo_k12,
  dungeon_ryouzyoku_k12,
  dungeon_ryouzyoku_after_k12,
  dungeon_victory_k12,
  dungeon_attack_k12,
  exucution_koujo_k12,
  museum_koujo_k12,
  banishment_koujo_k12,
  public_exucution_koujo_k12,
  grotesque_koujo_k12,
  enterenemy_koujo_k12,
  gohoubi_request_koujo_k12,
  gohoubi_after_koujo_k12,
  osioki_koujo_k12,
  gobi_koujo_k12,
  ntr_koujo_k12,
  benki_koujo_k12,
  colosseum_kojo_12,
  dog_kojo_12,
};
