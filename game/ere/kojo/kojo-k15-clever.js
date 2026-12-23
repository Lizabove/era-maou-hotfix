/* eslint-disable no-irregular-whitespace, no-dupe-else-if */
/**
 * @file 伶俐性格口上 K15：EVENTTRAIN 存在标志 + 主体（issue #246）。
 *
 * == 头部检查（K15 与模板七条不同，逐文件不同） ==
 *
 * kojo_message_com_15 的检查（实测）：
 *   1. TEQUIP:45 && SELECTCOM != 45（口塞）→ 跳过；
 *   2. TFLAG:899（失神）→ 跳过；
 *   3. TEQUIP:89（兽奸）→ 岔去本文件真身 DOG_KOJO_15；
 *   4. TEQUIP:55（死斗场）→ 岔去本文件真身 COLOSSEUM_KOJO_15。
 * ASSI/ASSIPLAY 整行注释、无 TALENT:9、无 TEQUIP:90。
 *
 * SELL_MATURO_K0 成熟出售真身已随 #338 接通。
 */

'use strict';
const { maybe_opener } = require('#/kojo/openers');
const { dog_ref } = require('#/kojo/dog-ref');
const target = { lazy: true };

const era = require('#/era-electron');
const { is_assiplay, player_rod_mode, target_is_male } = require('#/kojo/player-anatomy');
const { sell_maturo_k0 } = require('#/system/stronghold/sell-maturo');
const { on, TIER } = require('#/system/event/registry');
const era_flag = require('#/era-utils/era-flag');
const { PALAMLV } = require('#/era-utils/palam-level');
const {
  kojo_message_com_family,
  kojo_append_after_family,
  kojo_message_palamcng_family,
  kojo_message_markcng_family,
  self_kojo_family,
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
const { self_call, allow_legacy_resist_first, mark_first_played, has_body_gap } = require('#/kojo/kojo-text');
// 本项目新增 play（COM136–159）的 K15 专属口上。见该模块文件头。
const { kojo_newplay_15 } = require('#/kojo/kojo-newplay-k15');
const { kojo_thicken_15, kojo_append_after_15 } = require('#/kojo/kojo-k15-thicken');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const { chara_callname, chara_name } = require('#/utils/callname-utils');
const { peek_aftertrain_q } = require('#/event/event-aftertrain');

/** 读未声明的序号返回 undefined 而非 0（#13），口上条件一律以 || 0 作缺省处理 */
const era0 = (k) => era.get(k) || 0;

// EVENTTRAIN #PRI 档：存在标志 + 总开关补 0
on(
  'EVENTTRAIN',
  () => {
    game.kojo.口上存在_15 = 1; // FLAG:115 = 1（K15 口上存在标志）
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
    game.kojo.口上存在_15 = 0;
  },
  TIER.LATER,
);

/**
 * k15_kojo2：调教开始口上的二回目以降（助手无口上时）。
 * 按「反抗刻印Lv3 → 屈服刻印Lv0/1/2/3 → 淫乱 → 爱慕」取首个命中。
 * PRINTDATAL / RAND:2 走 Math.random（与 K4 相同，事件链无 rand 形参）。
 */
async function k15_kojo2() {
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  const rand_n = (n) => Math.floor(Math.random() * n);
  const kojo_on = game.kojo.口上开关;

  if (era0(`mark:${target}:3`) == 3 && kojo_on == 2) {
    era.drawLine();
    await era.printAndWait(
      `${maybe_opener('profile', target, 0.15)}「魔界的体面大概是按斤贱卖的吧？堂堂魔王，翻来覆去也就这点下三滥的把戏。」`,
    );
    await era.printAndWait(`${target_name}嘴角勾着冷笑，话里带刺地戳了过来。`);
    return 1;
  } else if (era0(`mark:${target}:2`) == 0 && kojo_on == 2) {
    era.drawLine();
    await era.print(
      [
        '「麻烦尊贵的魔王大人，能不能体面又安静地从这儿消失？」',
        '「说真的，换只猴子来替你当这间房的掌柜，说不定还比你懂章法。」',
      ][rand_n(2)],
    ); // PRINTDATAL
    await era.printAndWait(`${target_name}挑眉嗤笑了一声，眼神里全是不买账的挑衅。`);
    return 1;
  } else if (era0(`mark:${target}:2`) == 1 && kojo_on == 2) {
    era.drawLine();
    await era.printAndWait(`「哟，魔王殿下的政务就这么清闲？天天把工夫耗在这些没结果的把戏上。」`);
    await era.printAndWait(`${target_name}闲闲地摊开手，语气里带着几分看热闹似的讥诮。`);
    return 1;
  } else if (era0(`mark:${target}:2`) == 2 && kojo_on == 2) {
    era.drawLine();
    await era.printAndWait(`「别往自己脸上贴金了，身体只是适应了刺激而已，离让${sc()}低头还差得远呢。」`);
    await era.printAndWait(`${target_name}嘴上说得硬气，攥紧的指节却透着几分刻意绷住的劲儿。`);
    return 1;
  } else if (
    era0(`mark:${target}:2`) == 3 &&
    era0(`talent:${target}:85`) == 0 &&
    era0(`talent:${target}:76`) == 0 &&
    kojo_on == 2
  ) {
    era.drawLine();
    await era.printAndWait(
      `「行了，讲道理你又不听，挣扎又白费力气，${sc()}懒得陪你演这出戏了。」`,
    );
    await era.printAndWait(`${target_name}偏过头去，像是算清了账似的不再白费口舌，只是眼底仍憋着一口不服的气。`);
    return 1;
  } else if (era0(`talent:${target}:76`) == 1 && kojo_on == 2) {
    era.drawLine();
    if (rand_n(2)) {
      // IF RAND:2（非 0 走本分支）

      await era.printAndWait(
        `「今天打算怎么折腾？先说好，${sc()}这副身子可早就欠着账、等不及收利息了。」`,
      );
      await era.printAndWait(
        `「这个角度看得清吧？你自己瞧，这里又湿又烫，可都是魔王大人亲手教出来的好本事♡」`,
      );
      await era.printAndWait(
        `${target_name}大方地分开双腿，眉眼弯弯地反将了你一军，半分羞怯也不剩。`,
      );
    } else {
      await era.printAndWait(
        `「最近琢磨出几个新花样，光在脑子里过一遍太亏了。魔王大人，敢不敢陪${sc()}当场试几招？」`,
      );
      await era.printAndWait(
        `${target_name}眼波狡黠地一转，顺势贴近你身侧，若有似无地磨蹭着试探你的反应。`,
      );
    }
    return 1;
  } else if (era0(`talent:${target}:85`) == 1 && kojo_on == 2) {
    era.drawLine();
    if (rand_n(2)) {
      await era.printAndWait(
        `「要是魔王大人不嫌弃，就把${sc()}一直留在身边当个跑腿兼军师吧，反正别的事也全包。」`,
      );
    } else {
      await era.printAndWait(
        `「奇怪，明明以前见了你就想怼两句，现在一看到你，嘴角倒先自己弯起来了。」`,
      );
    }
    await era.printAndWait(
      `${target_name}眼尾泛着浅红，带着点藏不住的狡黠与期待望向你。`,
    );
    return 1;
  }
  return 0;
}

/**
 * EVENTTRAIN NORMAL 档：调教开始时的口上。
 *
 * 检查：FLAG:7 <= 0 跳过、TALENT:175 != 1 跳过；此后按

 * CFLAG:201 状态机推进：初调教（0，含暗器 TINPUT）→ NTR 再捕获
 * （>=1 && CFLAG:650 == 1）→ 屈服刻印Lv2/3（各一次）→ 淫乱 → 爱慕
 * → 崩坏 → 助手无 → K15_KOJO2。
 */
on('EVENTTRAIN', async () => {
  const target = era_flag.target;
  if ((era.get(`ex_talent:${target}:2`) || 0) !== 0) return 0;
  if (((era.get(`talent:${target}:220`) || 0) !== 0 || (target >= 201 && target <= 210) || target === 100) && (era.get(`ex_talent:${target}:2`) || 0) === 0) return 0;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  const kojo = chara(target).kojo;

  if ((game.kojo.口上开关 || 0) <= 0) {
    return 0;
  }
  if (era0(`talent:${target}:175`) != 1) {
    return 0;
  }

  if ((era.get(`cflag:${target}:9387`) || 0) > 0) {
    if (kojo.初调教 == 0) kojo.初调教 = 1;
    return 0;
  }
  if (kojo.初调教 == 0) {
    era.drawLine();
    if (
      !(
        era0(`talent:${target}:314`) == 9 ||
        era0(`talent:${target}:319`) == 9 ||
        era0(`talent:${target}:319`) == 8
      )
    ) {
      await era.printAndWait(
        `才刚跨进牢房，一枚裹着微弱圣光的暗器便破空直奔你的眼眸袭来！`,
      );
      await era.printAndWait(`（请选择行动！）`);
      // 两项 → 按钮：正文不写编号与键盘提示（引擎按 showAcc 拼编号），
      // 选项文字的绿色改由按钮自身的颜色承载
      era.printButton('不闪不避', 1, { color: '#98fa69' });
      era.printButton('偏头闪躲', 2, { color: '#98fa69' });
      const result0 = await era.input(); // TINPUT 1000, 1（限时由引擎侧省略，默认值测试以预置输入覆盖）
      if (result0 == 2) {
        await era.printAndWait(
          `你只是略一偏头，便让${target_name}费尽心思布下的暗器擦耳落空。`,
        );
        await era.printAndWait(
          `${target_name}眼皮一跳，显然没料到你的反应会这么快。`,
        );
        await era.printAndWait(`恭顺点数 + 50`);
        era.add(`juel:${target}:4`, 50); // JUEL:4 += 50
      } else if (result0 == 1) {
        await era.printAndWait(
          `你不闪不避，那枚费尽${target_name}心思的暗器打在你的眼皮上，只留下一道不痛不痒的浅痕。`,
        );
      }
      await era.printAndWait(
        `弯腰捡起落地的暗器一看，不过是一片把尖端磨尖了的小石片。`,
      );
      await era.printAndWait(
        `再扫一眼牢房栅栏后的阴影，几根旧麻绳和橡皮筋正拼成一张简陋的弓弦机关。`,
      );
      await era.printAndWait(
        `倒挺会就地取材的，可惜这点小伎俩，哪能伤得了魔王分毫？`,
      );
      await era.printAndWait(`你随手掂了掂那枚石片，又环顾了一圈牢房，把对方的算盘看了个通透。`);
      await era.printAndWait(
        `「……原来你就是魔王？怪不得连石片都伤不到你半分。」`,
      );
      await era.printAndWait(
        `本是留着阴小喽啰的机关，偏偏撞上了魔王亲自登门，也只能算时运不济。`,
      );
      await era.printAndWait(
        `眼看机关落空，牢里的${target_name}轻叹了口气，眉宇间掠过几分可惜。`,
      );
    }
    await era.print('');
    await era.printAndWait(`「先丑话说在前头，关得住${sc()}的人，可关不住${sc()}的脑子。」`);
    await era.printAndWait(
      `「落到魔界手里会有什么下场，${sc()}早打听清楚了。只是没想到堂堂魔王，手段居然这么没品。」`,
    );
    await era.printAndWait(
      `「调教？呵，格局就这么大点？魔界以后的日子，${sc()}可真替你们捏把汗啊。」`,
    );
    if (!(era0(`talent:${target}:10`) || era0(`talent:${target}:17`))) {
      await era.printAndWait(
        `${target_name}仰起下巴，眼神里满是不屑与挑衅。`,
      );
    } else {
      await era.printAndWait(`${target_name}暗暗攥紧拳头，努力稳住自己的神色。`);
    }
    await era.printAndWait(
      `明明已是阶下囚，${target_name}却依旧条理清晰、不疾不徐地把挑衅的话甩到了你脸上。`,
    );
    kojo.初调教 = 1; // CFLAG:201 = 1
    return 1;
  } else if (kojo.初调教 >= 1 && kojo.NTR再捕获 == 1) {
    if (era0(`talent:${target}:85`) || era0(`talent:${target}:76`)) {
      era.drawLine();
      await era.printAndWait(
        `「真不好意思啊，魔王大人……${sc()}这副被你调教坏的身子，一到外面就管不住自己了。」`,
      );
      await era.printAndWait(`${target_name}自嘲地扯了扯嘴角，眼神里既有几分尴尬，又藏着点破罐破摔的坦然。`);
      kojo.NTR再捕获 = 0;
    } else {
      era.drawLine();
      await era.printAndWait(`「哼，换个地方还不是同一套把戏？别指望${sc()}会乖乖认栽。」`);
      await era.printAndWait(`${target_name}偏过头去，脸上写满了不甘。`);
      kojo.NTR再捕获 = 0;
    }
    return 1;
  } else if (kojo.初调教 < 2 && era0(`mark:${target}:2`) == 1) {
    era.drawLine();
    await era.printAndWait(
      `「合着折腾来折腾去，魔王大人的压箱底本事也就这点皮毛？」`,
    );
    await era.printAndWait(
      `${target_name}抱臂倚着，一副漫不经心、随时等着看你下一招的模样。`,
    );
    kojo.初调教 = 2;
    return 1;
  } else if (kojo.初调教 < 3 && era0(`mark:${target}:2`) == 2) {
    era.drawLine();
    await era.printAndWait(
      `「这、这只是身体适应了而已！你别得意太早，想让${sc()}服软还早着呢！」`,
    );
    await era.printAndWait(
      `${target_name}攥紧拳头硬撑着嘴硬，可发紧的嗓音还是出卖了底气的动摇。`,
    );
    kojo.初调教 = 3;
    return 1;
  } else if (
    kojo.初调教 < 4 &&
    era0(`mark:${target}:2`) == 3 &&
    era0(`talent:${target}:85`) == 0
  ) {
    era.drawLine();
    await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「等等，${sc()}刚才居然……不对，怎么可能，一定是哪里算错了……」`);
    await era.printAndWait(
      `${target_name}低声念叨着，一贯灵光的眉眼间头一回露出藏不住的慌乱。`,
    );
    kojo.初调教 = 4;
    return 1;
  } else if (
    kojo.初调教 < 5 &&
    era0(`talent:${target}:76`) == 1 &&
    era0(`talent:${target}:85`) == 0
  ) {
    era.drawLine();
    await era.printAndWait(
      `「算来算去，还是栽在魔王大人手里最划算。早知道这种滋味这么让人上瘾，${sc()}当初何必嘴硬那么久？」`,
    );
    await era.printAndWait(
      `「从前那点死脑筋真是白费工夫。来吧，之前亏掉的快活，今天连本带利讨回来♡」`,
    );
    await era.printAndWait(
      `${target_name}眼波流转，带着几分促狭的媚笑贴上来，手指径直探向你的身下。`,
    );
    kojo.初调教 = 5;
    return 1;
  } else if (kojo.初调教 < 6 && era0(`talent:${target}:85`) == 1) {
    era.drawLine();
    await era.printAndWait(`「来啦，魔王大人。今天可比${sc()}算的时间晚了两步哦。」`);
    if (era0(`talent:${target}:122`)) {
      await era.printAndWait(
        `${target_name}一见你进门，眉梢便松快地扬了起来，眼里带着少见的温和笑意。`,
      );
    } else {
      await era.printAndWait(
        `${target_name}一见你进门，眼底立刻亮了起来，唇边弯出明快又柔软的笑意。`,
      );
    }
    await era.printAndWait(`「咳，先别忙着动手。有笔账，${sc()}想趁着脑子还清醒，先跟你说清楚。」`);
    await era.printAndWait(
      `${target_name}不自然地轻咳了一声，耳尖泛红，难得没像平时那样直勾勾地盯着你。`,
    );
    await era.printAndWait(
      `「以前死抱着那套『正义』不放，天天拿尖酸话戳你……那会儿的${sc()}，现在想起来真够傻的，你就当没听过，行不行？」`,
    );
    await era.printAndWait(
      `「明明局势早就摆在眼前，还偏要硬着头皮在你面前逞强斗嘴，真是丢人丢到家了。」`,
    );
    await era.printAndWait(`回想起自己当初那副死鸭子嘴硬的模样，${target_name}忍不住抬手捂了半张脸。`);
    await era.printAndWait(
      `缓过这阵尴尬后，${target_name}深吸一口气，重新抬眼直视你，神色少见地认真起来。`,
    );
    await era.printAndWait(
      `「跟你交手这么久，${sc()}才算彻底服了气。这世上能把${sc()}的心思全看透、又让${sc()}甘心认栽的，也就只有你一个。」`,
    );
    await era.printAndWait(
      `「所以，以后别光把${sc()}当战利品关着了，留在你身边当个贴身军师，替你出谋划策、分忧解难，这笔买卖你不亏吧？」`,
    );
    await era.printAndWait(
      `「至于${sc()}的身子和心……反正早就押在你这儿了，你想怎么用，全凭你说了算。」`,
    );
    await era.printAndWait(
      `${target_name}单膝点地凑近你身前，拉过你的手背轻轻落下一吻，抬眼时仍带着那股熟悉的机灵笑意。`,
    );
    kojo.初调教 = 6;
    return 1;
  } else if (era0(`talent:${target}:9`) == 1 && kojo.初调教 < 9) {
    era.drawLine();
    await era.printAndWait(`${target_name}面朝墙壁不停地自言自语，嘴里念叨着毫无章法的算计。`);
    await era.printAndWait(`一会儿咯咯发笑，一会儿又突然对着空气厉声反驳，甚至猛地拿额头往墙上撞去。`);
    await era.printAndWait(`看来，${target_name}那颗原本转得飞快的脑子，终究还是彻底坏掉了。`);
    kojo.初调教 = 9;
    return 1;
  } else if (era_flag.assi < 0) {
    await k15_kojo2(); // CALL K15_KOJO2
  } else {
    await k15_kojo2(); // CALL K15_KOJO2
  }
});

/**
 * EVENTEND NORMAL 档：调教结束时的口上。死亡跳过，随后按
 * 反抗刻印 Lv3、屈服刻印 Lv1 以下/2/3、淫乱/爱慕（各含体力高低分档）
 * 取首个命中。PRINTDATAL 走 Math.random。
 */
on('EVENTEND', async () => {
  const target = era_flag.target;
  if ((era.get(`ex_talent:${target}:2`) || 0) !== 0) return 0;
  if (((era.get(`talent:${target}:220`) || 0) !== 0 || (target >= 201 && target <= 210) || target === 100) && (era.get(`ex_talent:${target}:2`) || 0) === 0) return 0;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  const rand_n = (n) => Math.floor(Math.random() * n);

  if ((game.kojo.口上开关 || 0) <= 0) {
    return 0;
  }
  if (era0(`talent:${target}:175`) != 1) {
    return 0;
  }
  if (era0(`base:${target}:0`) <= 0) {
    return 0;
  }

  if (era0(`mark:${target}:3`) == 3 && era0(`talent:${target}:85`) == 0) {
    era.drawLine();
    await era.printAndWait(
      `「真是人渣……哦不对，差点忘了你本来就不是人族，叫你人渣不如才贴切！」`,
    );
    await era.printAndWait(`${target_name}冷着脸甩出这句刻薄话，眼神像刀子一样剐了过来。`);
    return 1;
  } else if (
    era0(`mark:${target}:2`) <= 1 &&
    era0(`talent:${target}:85`) == 0
  ) {
    era.drawLine();
    await era.printAndWait(`「就这点花样？白费力气罢了，想让${sc()}屈服还差得远呢。」`);
    if (era0(`talent:${target}:317`) == 4) {
      await era.printAndWait(
        `（为了那个人，${sc()}必须尽快摸清这里的破绽逃出去！）`,
      );
    }
    await era.printAndWait(
      `${target_name}皱着眉轻咬指尖，显然已经在暗自盘算脱身的对策。`,
    );
    return 1;
  } else if (
    era0(`mark:${target}:2`) == 2 &&
    era0(`talent:${target}:85`) == 0
  ) {
    era.drawLine();
    await era.printAndWait(`「呼……总算肯收手了……」`);
    if (era0(`talent:${target}:317`) == 4) {
      await era.printAndWait(
        `（就算吃过这种亏……为了那个人，${sc()}也不能在这里认输！）`,
      );
    }
    await era.printAndWait(`${target_name}长吁一口气，低头思索着什么，脸色比刚才复杂了不少。`);
    return 1;
  } else if (
    era0(`mark:${target}:2`) == 3 &&
    era0(`talent:${target}:85`) == 0
  ) {
    era.drawLine();
    await era.printAndWait(`「再这么被你折腾下去……${sc()}该不会真的连退路都没了吧……」`);
    if (era0(`talent:${target}:317`) == 4) {
      await era.printAndWait(
        `（变成这样的${sc()}……就算逃出去，还有脸回到那个人身边吗？）`,
      );
    }
    await era.printAndWait(
      `${target_name}垂着头低声呢喃，平日里的锐气几乎散了大半。`,
    );
    return 1;
  } else if (
    era0(`talent:${target}:76`) == 1 &&
    era0(`base:${target}:0`) >= 500
  ) {
    era.drawLine();
    await era.printAndWait(
      `「咦，这就收工了？魔王大人，你今天的持久力可不太够看啊。」`,
    );
    await era.printAndWait(
      `${maybe_opener('lashes', target, 0.15)}「哈哈，开个玩笑别黑脸嘛！还不是因为对手是你，${sc()}才觉得根本没玩够。」`,
    );
    await era.printAndWait(
      `精力还足得很的${target_name}舔了舔唇角，已经在琢磨等会儿该怎么打发身子里这股燥热。`,
    );
    return 1;
  } else if (
    era0(`talent:${target}:76`) == 1 &&
    era0(`base:${target}:0`) <= 500
  ) {
    era.drawLine();
    await era.print(
      [
        `「哈……也就只有魔王大人，能把${sc()}折腾得连话都快说不利索了。」`,
        `「嗯……唔……服了服了，魔王大人手下留情吧，${sc()}的腰都快散架了♡」`,
      ][rand_n(2)],
    ); // PRINTDATAL
    await era.printAndWait(
      `${target_name}眼尾泛着未褪的潮红，喘着气向你讨饶，语气里却满是意犹未尽的满足。`,
    );
    return 1;
  } else if (
    era0(`talent:${target}:85`) == 1 &&
    era0(`base:${target}:0`) >= 500
  ) {
    era.drawLine();
    await era.printAndWait(
      `「哎，这就结束了？魔王大人今天状态不太行呀，要不要${sc()}帮你补补课？」`,
    );
    await era.printAndWait(
      `「逗你的啦，别板着脸嘛。难得能跟你待在一块儿，${sc()}当然想多赖一会儿。」`,
    );
    await era.printAndWait(
      `体力还充沛的${target_name}轻轻拽住你的衣袖，眉眼弯弯地露出讨巧的笑，显然舍不得就这么放你走。`,
    );
    return 1;
  } else if (
    era0(`talent:${target}:85`) == 1 &&
    era0(`base:${target}:0`) <= 500
  ) {
    era.drawLine();
    await era.print(
      [
        `「唔……真想干脆就这样赖在你怀里，哪儿也不去了。」`,
        `「${sc()}这体力实在不争气，拖后腿了……不过魔王大人今天还算尽兴吧？」`,
      ][rand_n(2)],
    ); // PRINTDATAL
    await era.printAndWait(
      `${target_name}眼角还带着情动未退的红晕，乖巧地靠进你怀里轻声说着。`,
    );
    return 1;
  }
  return 0;
});

/**
 * dog_kojo_15：兽奸 PLAY 专用口上（TEQUIP:89 时由
 * kojo_message_com_15 头部检查岔入）。
 *
 * @param {(n: number) => number} [rand] RAND:N 随机源
 * @returns {Promise<number>} 0
 */
async function dog_kojo_15(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  const kojo = chara(target).kojo;

  if (era_flag.selectcom == 0) {
    if (kojo.爱抚 == 0) {
      if (era0(`mark:${target}:2`) >= 2) {
        await era.printAndWait(`「……行吧，先记下一笔，回头再跟你算总账。」`);
        await era.printAndWait(`${target_name}紧锁眉头，强压着火气忍受狗的磨蹭。`);
      } else {
        await era.printAndWait(`「离我远点！拿这种畜生来恶心人，魔王的格调就剩这点？」`);
        await era.printAndWait(
          `湿热的鼻尖刚蹭上裸露的皮肤，${target_name}便冷着脸厉声呵斥起来。`,
        );
      }
      kojo.爱抚 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (kojo.爱抚 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「这毛蹭在身上倒挺解痒……别光顾着这边，再往里蹭蹭看♡」`);
        await era.printAndWait(
          `${target_name}熟练得像摸清了门道似的，大方地迎着狗的动作主动贴上去磨蹭。`,
        );
        kojo.爱抚 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.爱抚 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「换条狗来伺候，手感居然也不差……魔王大人，你可别吃醋啊♡」`);
        await era.printAndWait(`${target_name}毫不避讳地和狗贴身磨蹭，还抽空朝你挑了挑眉。`);
        kojo.爱抚 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.爱抚 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (!era_flag.assiplay) {
          await era.printAndWait(`「既然魔王大人偏想看${sc()}和它亲近……那这笔人情你可得记牢了。」`);
        }
        await era.printAndWait(`${target_name}叹了口气，还是顺从地任由狗在身旁磨蹭。`);
        kojo.爱抚 = 5;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.爱抚 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……唔、别乱拱！真是的，怎么浑身都在发软……」`);
        await era.printAndWait(
          `${target_name}嘴上还在赶狗，腰肢却先一步松了劲，气得自己暗暗皱眉。`,
        );
        kojo.爱抚 = 4;
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (kojo.爱抚 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……算了，推开一次还会扑上来第二次，省点力气吧。」`);
        await era.printAndWait(
          `${target_name}盘算清楚后干脆不再白费劲挣扎，绷着脸任由狗在身上蹭来蹭去。`,
        );
        kojo.爱抚 = 3;
      } else if (
        era0(`mark:${target}:2`) <= 1 &&
        (kojo.爱抚 <= 1 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「听不懂人话吗？给${sc()}滚远点！」`);
        kojo.爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 1) {
    if (kojo.舔阴 == 0) {
      if (era0(`talent:${target}:0`) == 1) {
        await era.printAndWait(`「住手！别让它碰那里！你疯了吗！」`);
        await era.printAndWait(`${target_name}脸色骤变，少见地失了分寸大声喝止。`);
      } else {
        await era.printAndWait(`「脏死了！把这畜生从${sc()}腿间拉开！」`);
        await era.printAndWait(`${target_name}满脸嫌恶，厉声怒斥着。`);
      }
      kojo.舔阴 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (kojo.舔阴 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔、哈……舌头倒刺刮得刚好……再往深处舔，别停下♡」`);
        await era.printAndWait(
          `${target_name}一边轻颤一边主动把腰往狗嘴边送，早已顾不上平时那副精明架子。`,
        );
        kojo.舔阴 = 6;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.舔阴 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「啊……居然被狗舔得这么舒服……魔王大人，你的地位可有点危险了哦♡」`);
        await era.printAndWait(
          `${target_name}索性把腿分得更开，还嫌狗舌头探得不够深似的轻轻扭腰。`,
        );
        kojo.舔阴 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.舔阴 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……那里明明该留给魔王大人……偏偏要让它来碰……」`);
        await era.printAndWait(
          `${target_name}嘴上小声抱怨着，双腿却听话地没有合拢。`,
        );
        kojo.舔阴 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.舔阴 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……唔、别胡说，湿了只是生理反应而已……」`);
        await era.printAndWait(
          `${target_name}别过脸强行替自己找补，腿间的黏腻感却怎么也赖不掉。`,
        );
        kojo.舔阴 = 3;
      } else if (kojo.舔阴 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「恶心透了！快把它牵走！」`);
        await era.printAndWait(
          `${target_name}死死并紧双腿，一边冷声痛骂一边把脸转开。`,
        );
        kojo.舔阴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 5) {
    if (kojo.胸爱抚 == 0) {
      if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「当着魔王大人的面让狗拱胸口……你这趣味还真够刁钻的。」`);
      } else {
        await era.printAndWait(`「别拿狗爪子往那儿搭！走开！」`);
      }
      kojo.胸爱抚 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (kojo.胸爱抚 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯、哈……舌头又热又糙，舔得乳尖发麻……对，就照这样来♡」`);
        kojo.胸爱抚 = 6;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.胸爱抚 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哈……这小家伙倒挺会找敏感点，比某些人还勤快呢♡」`);
        kojo.胸爱抚 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.胸爱抚 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「唔……${sc()}的身子明明只认魔王大人……你就在旁边干看着吗？」`,
        );
        kojo.胸爱抚 = 4;
      } else if (
        era0(`abl:${target}:1`) >= 3 &&
        (kojo.胸爱抚 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「啊……不行，别专挑那一点舔……」`);
        kojo.胸爱抚 = 3;
      } else if (kojo.胸爱抚 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「脏死了，滚开！别拿嘴往这儿凑！」`);
        kojo.胸爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 6) {
    if (kojo.接吻 == 0 && game.train.初吻与自我口上) {
      if (era0(`talent:${target}:136`) == 1) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「嗯……唔、咕……别急，嘴张大点，我接着呢……」`);
        await era.printAndWait(
          `${target_name}早把初吻这回事抛到了脑后，顺着狗舌的动作自然地缠吻起来。`,
        );
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「把${sc()}的初吻安排给一条狗？魔王大人，你这恶趣味可真够狠的♡」`);
        await era.printAndWait(
          `嘴上虽然毫不留情地调侃着，${target_name}还是干脆地俯身照做了。`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「${sc()}的初吻本来是留给你的……既然魔王大人铁了心要看，行，我认了。」`,
        );
        await era.printAndWait(
          `${target_name}眼底闪过几分失落，却还是咬了咬唇，顺从地凑了上去。`,
        );
      } else {
        await era.printAndWait(`「开什么玩笑……${sc()}的初吻……居然被一条畜生……」`);
        await era.printAndWait(
          `${target_name}死命擦着嘴唇，向来冷静的眼神罕见地乱了阵脚。`,
        );
      }
      kojo.接吻 = 1;
      return 0;
    } else if (kojo.接吻 == 0) {
      if (era0(`talent:${target}:136`) == 1) {
        await era.printAndWait(`「嗯……唔、这股热气……来吧，舌头伸进来♡」`);
        await era.printAndWait(
          `${target_name}轻晃着腰肢，毫无芥蒂地与狗缠绵地交换起唾液。`,
        );
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「和狗接吻啊？行，正好长长见识……嗯、唔……」`);
        await era.printAndWait(`${target_name}兴致勃勃地照着吩咐凑了上去，半分推拒也没有。`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「反正是魔王大人的要求……就当替你试个新花样吧。」`);
        await era.printAndWait(`${target_name}轻叹一声，乖乖照着你的意思凑近了狗嘴。`);
      } else {
        await era.printAndWait(`「疯了吧你！别拿那张嘴往${sc()}脸上凑！」`);
        await era.printAndWait(
          `${target_name}嫌恶地反复擦拭着嘴唇，脸色难看得要命。`,
        );
      }
      kojo.接吻 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (kojo.接吻 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……唔、舌头又软又烫……再缠紧一点，别松口♡」`);
        await era.printAndWait(
          `${target_name}嘴角挂着来不及咽下的银丝，全然沉浸在和狗的深吻里。`,
        );
        kojo.接吻 = 6;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.接吻 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔、咕……习惯了之后，倒也不算难应付嘛♡」`);
        await era.printAndWait(
          `哪怕对象是一条狗，${target_name}也照样应付得游刃有余。`,
        );
        kojo.接吻 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.接吻 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……嗯……咕……」`);
        await era.printAndWait(`（只要能让魔王大人高兴……这点委屈，忍一忍就过去了。）`);
        await era.printAndWait(`${target_name}闭着眼配合着命令，没有半句怨言。`);
        kojo.接吻 = 4;
      } else if (
        era0(`abl:${target}:10`) >= 2 &&
        (kojo.接吻 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……别乱舔……真麻烦……」`);
        kojo.接吻 = 3;
      } else if (kojo.接吻 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「恶心死了！别碰${sc()}的嘴！」`);
        kojo.接吻 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 9) {
    if (kojo.舔肛 == 0) {
      if (era0(`talent:${target}:136`) == 1) {
        await era.printAndWait(`「哈……嗯……${dog_ref(target)}的舌头真懂门道，偏挑最要命的地方舔♡」`);
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「哟，连后面都敢下嘴？这小家伙胆子倒比我还大♡」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「唔……后面也要让它舔吗？魔王大人，你这要求可够过分的……」`);
      } else {
        await era.printAndWait(`「脏死了！别让它舔那种地方！滚开！」`);
      }
      kojo.舔肛 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (kojo.舔肛 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「啊……再往里顶一点！对，就那儿……快要被舔得站不住了♡」`);
        await era.printAndWait(
          `${target_name}自己把腰抬得更高，完全不在意身后的湿热究竟来自谁。`,
        );
        kojo.舔肛 = 6;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.舔肛 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔、哈……小看它了，这舌头功夫居然这么带劲♡」`);
        await era.printAndWait(
          `${target_name}一边享受着身后的舔舐，一边狡黠地回头打量魔王大人的脸色。`,
        );
        kojo.舔肛 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.舔肛 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……被魔王大人这么盯着看后面被舔……再厚脸皮也撑不住啊……」`);
        await era.printAndWait(
          `${target_name}红着脸把额头抵在地板上，却始终没有出声叫停。`,
        );
        kojo.舔肛 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.舔肛 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……唔、别往里钻！这声音才不是${sc()}想发出来的……」`);
        await era.printAndWait(
          `${target_name}的脚趾死死蜷起，喉咙里漏出的闷哼连自己都听得发慌。`,
        );
        kojo.舔肛 = 3;
      } else if (kojo.舔肛 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「走开！那种地方怎么能让狗碰！」`);
        await era.printAndWait(
          `${target_name}刚往前爬了半步，又被按着腰硬生生拖了回来。`,
        );
        kojo.舔肛 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 21) {
    if (kojo.背后位 == 0) {
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:136`) == 1) {
          await era.printAndWait(
            `「第一次就交给它吧，省得挑挑拣拣……快点顶进来，${sc()}早就准备好了♡」`,
          );
          await era.printAndWait(
            `${target_name}主动晃着腰身迎上去，眼底满是按捺不住的急切。`,
          );
        } else if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「早晚要跨过这一步，对象是狗反倒新鲜……来吧，别磨蹭了♡」`);
          await era.printAndWait(
            `${target_name}半分包袱也没有，大大方方地把第一次交了出去。`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「${sc()}的第一次……本来还盘算着留给魔王大人的。算了，既然你想看，我照做就是。」`,
          );
          await era.printAndWait(
            `${target_name}把后半句咽了回去，垂下眼帘乖顺地按你的吩咐伏低身子。`,
          );
        } else {
          await era.printAndWait(
            `「滚开！别碰我！……这笔血债${sc()}记死了，早晚要你们百倍偿还！」`,
          );
          await era.printAndWait(
            `初夜惨遭畜生夺走的${target_name}双目赤红，嘶哑地痛骂着。`,
          );
        }
      } else {
        if (era0(`talent:${target}:136`) == 1) {
          await era.printAndWait(
            `「终于轮到正戏了？快进来吧，${sc()}这副身子早就认准这股蛮劲了♡」`,
          );
          await era.printAndWait(
            `${target_name}兴奋地塌下腰身，熟练地摆出最方便交合的姿势。`,
          );
        } else if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「和狗真刀真枪来一回？听着挺刺激嘛，说不定比想象中还有意思♡」`,
          );
          await era.printAndWait(
            `${target_name}眼眸发亮，一副跃跃欲试要亲自验货的神情。`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「知道了……只要魔王大人想看，${sc()}陪你演完这场就是。」`);
          await era.printAndWait(`${target_name}轻轻呼出一口气，温顺地按命令俯下身去。`);
        } else {
          await era.printAndWait(
            `「滚开！别碰我！……这笔账${sc()}记死了，早晚要你们加倍奉还！」`,
          );
          await era.printAndWait(
            `遭到兽奸凌辱的${target_name}咬牙切齿，发出近乎嘶裂的怒吼。`,
          );
        }
      }
      kojo.背后位 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (kojo.背后位 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「唔、哈……顶得这么深，干脆直接灌满算了，别小气啊♡」`,
            `「啊……全都吃进去了！这股横冲直撞的蛮劲，还真让人上头♡」`,
            `「行了，${sc()}认栽，被狗干成这样居然还嫌不够……快再撞重一点♡」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.printAndWait(
          `${target_name}自己把腰塌成最省力也最吃深的弧度，还回头用眼神催促着加快动作。`,
        );
        kojo.背后位 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.背后位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「哈……进得比预想还深……魔王大人，你可别光顾着在旁边看戏啊♡」`,
            `「唔、好烫……这小家伙的本钱倒挺足的，撞得${sc()}脑子都快空了♡」`,
            `「啊、嗯……还真挺舒服的嘛，看来这趟买卖不算亏♡」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.printAndWait(
          `${target_name}主动把腰往后迎上去，还不忘回头朝魔王大人抛去一个带刺的媚眼。`,
        );
        kojo.背后位 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.背后位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「唔……别、别射在里面……那里只能留给魔王大人……」`,
            `「哈……好烫……不行，脑子里全是魔王大人，别再撞了……」`,
            `「啊……太深了……快点结束吧，魔王大人还在看着呢……」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.printAndWait(`（忍住……只要魔王大人开心，就算对象是狗，这点屈辱也能扛过去……）`);
        await era.printAndWait(
          `${target_name}死死咬着唇忍耐身后的冲撞，满脑子想的却仍是魔王大人。`,
        );
        kojo.背后位 = 5;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (kojo.背后位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「……唔、又来……怎么腰自己就跟着晃起来了……」`);
        await era.printAndWait(
          `明明被狗压在身下，${target_name}的腰肢却先一步迎合起来，气得自己偏开了脸。`,
        );
        kojo.背后位 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.背后位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……不喊了。算过了，喊破喉咙也没人会来救场。」`);
        await era.printAndWait(
          `想通了利害的${target_name}干脆把脸埋进手臂里，彻底闭紧了嘴。`,
        );
        kojo.背后位 = 3;
      } else if (kojo.背后位 <= 1 || game.kojo.口上开关 == 2) {
        await era.print(
          [
            `「这也太荒唐了吧？魔王大人，你脑子没烧坏吧？」`,
            `「开什么玩笑！这种畜生也配碰${sc()}……滚下去！」`,
            `「别碰我！${sc()}可不是为了陪狗发情才留在这儿的！」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.printAndWait(
          `被狗死死压在身下的${target_name}又惊又怒，一边痛骂一边拼命挣动。`,
        );
        kojo.背后位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 27) {
    if (kojo.背后位肛交 == 0) {
      if (era0(`talent:${target}:136`) == 1) {
        await era.printAndWait(
          `「前面玩够了换后面？行啊，后穴也给它敞开了，快进来吧♡」`,
        );
        await era.printAndWait(
          `${target_name}兴奋地翘高臀部，熟练得连半点迟疑都没有。`,
        );
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「和狗走后门啊……还没试过这套玩法，说不定意外地够劲♡」`);
        await era.printAndWait(
          `${target_name}双眼发亮，满脸好奇地等着体会这新鲜刺激。`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「欸，连后面也要……行吧，既然魔王大人想看，${sc()}忍着就是了。」`,
        );
        await era.printAndWait(`${target_name}深吸一口气，低头温顺地伏低了身子。`);
      } else {
        await era.printAndWait(
          `「别开玩笑了！后面怎么可能塞得下！滚开，去死吧！」`,
        );
        await era.printAndWait(
          `被强迫与狗肛交的${target_name}痛得浑身发僵，厉声嘶喊着。`,
        );
      }
      kojo.背后位肛交 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「哈……后面都快被撑成它的形状了……再顶深一点，别留力♡」`,
            `「嗯、啊……整根都吞进去了！这胀满的滋味真让人上瘾♡」`,
            `「干脆全射在肠子里做个记号吧，反正${sc()}也跑不掉了♡」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.printAndWait(
          `${target_name}自己把臀部翘得更高，还回头朝魔王大人挑眉，像是在问这个角度够不够好看。`,
        );
        kojo.背后位肛交 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「哈……后穴居然被狗撑得这么满……比想象中还带劲嘛♡」`,
            `「唔、好烫……撞在肠壁上麻酥酥的，这小家伙还挺有一套♡」`,
            `「啊、嗯……算它厉害，连后面都能伺候得这么舒服♡」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.printAndWait(
          `${target_name}一边跟着动作轻轻晃腰，一边小声嘀咕着这滋味比预想的还要过瘾。`,
        );
        kojo.背后位肛交 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「唔……后面好奇怪……不行，明明不是魔王大人，怎么会有感觉……」`,
            `「哈……好烫……快停下，别在魔王大人面前让我这么丢脸……」`,
            `「啊……太深了……撑不住了，魔王大人……」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.printAndWait(`（明明身后压着的是条狗……为什么身子还是忍不住发软……）`);
        await era.printAndWait(
          `${target_name}一边承受着身后的抽插，一边拼命想着魔王大人稳住心神。`,
        );
        kojo.背后位肛交 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.背后位肛交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「唔……后面胀得难受……呼……」`,
            `「嗯……进来了……忍一忍就好……」`,
            `「啊……慢一点……那里会裂开的……」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.printAndWait(`（为了魔王大人……就算对象是狗，这点苦也咽得下去……）`);
        await era.printAndWait(
          `${target_name}紧咬下唇承受着身后的侵犯，脑海里反复念着魔王大人的名字。`,
        );
        kojo.背后位肛交 = 4;
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……唔、后穴早就撑开了，不用再磨蹭。」`);
        await era.printAndWait(
          `${target_name}冷淡地丢下这么一句，便不再挣动，任由狗自己找准位置顶入。`,
        );
        kojo.背后位肛交 = 3;
      } else if (kojo.背后位肛交 <= 1 || game.kojo.口上开关 == 2) {
        await era.print(
          [
            `「那种地方也想往里塞？魔王大人，你是不是彻底疯了！」`,
            `「绝无可能！后面绝对不行……住手！」`,
            `「真恶心！${sc()}死也不会配合这种荒唐事！」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.printAndWait(
          `被强迫与狗肛交的${target_name}气得嗓音发颤，死死夹紧双腿抵抗。`,
        );
        kojo.背后位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 30) {
    if (kojo.手淫 == 0) {
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「手该怎么握、快慢怎么控，魔王大人之前不是全演示过了吗？交给${sc()}自己来就行。」`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「行吧，既然魔王大人开口了，${sc()}照做就是。」`,
        );
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `「唔……这种时候偏要${sc()}亲自动手，你还真会省力气。」`,
        );
      } else {
        await era.printAndWait(
          `「连这种差事都要推给${sc()}？算了，跟你讲理纯属浪费口舌。」`,
        );
      }
      kojo.手淫 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「今天这局归${sc()}控场。魔王大人躺稳了，咱们赌赌看你能撑过几轮♡」`,
          );
        } else {
          await era.printAndWait(
            `「该放慢还是加快，看你眉梢一挑我就猜了个八九不离十，现在嘛，偏要慢着吊你胃口♡」`,
          );
        }
        kojo.手淫 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「魔王大人别急着收场，再陪${sc()}多耗一会儿，顺便教两招新花样呗♡」`,
          );
        } else {
          await era.printAndWait(
            `「手比脑子记得还牢，魔王大人教过的门道，${sc()}可一点都没落下♡」`,
          );
        }
        kojo.手淫 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) == 5 &&
        (kojo.手淫 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「只要魔王大人舒坦了，${sc()}这点力气就不算白费。」`,
          );
        } else {
          await era.printAndWait(
            `「力道这样合适吗？哪儿不够顺手尽管直说，${sc()}随时给你调。」`,
          );
        }
        kojo.手淫 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「真是的，${sc()}这双手居然比自己以为的还要熟练……」`,
        );
        kojo.手淫 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「行了别催，手自己早记住该怎么伺候了。」`);
        kojo.手淫 = 3;
      } else if (kojo.手淫 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「这种事别指望${sc()}给你好脸色……唔，真够脏的。」`);
        kojo.手淫 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 31) {
    if (kojo.口交_奴 == 0) {
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「用嘴含住就行了吧？这点活计${sc()}拿手得很，魔王大人睁大眼看好了♡」`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「既然是为了魔王大人，嘴里沾点这种味道也算不上什么大事。」`,
        );
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `「唔……偏偏挑要用嘴的活计？知道了，别催。」`,
        );
      } else {
        await era.printAndWait(
          `「凭什么要${sc()}张嘴？光凑近闻着就够反胃了！」`,
        );
      }
      kojo.口交_奴 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (kojo.口交_奴 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「今天快慢归${sc()}说了算。魔王大人，数到十之前可别先缴械投降啊♡」`,
        );
        kojo.口交_奴 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (kojo.口交_奴 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「唔……咕……这股腥味，不知不觉倒也习惯得差不多了♡」`,
        );
        kojo.口交_奴 = 6;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.口交_奴 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「嗯……唔……魔王大人可别走神，好好验收一下${sc()}的手艺。」`,
        );
        kojo.口交_奴 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) == 5 &&
        (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          `「唔……这活儿交给${sc()}就行，魔王大人只管歇着。」`,
        );
        await era.printAndWait(
          `${target_name}说完便干脆地低下头去，动作利落得甚至带了几分从容。`,
        );
        kojo.口交_奴 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.口交_奴 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.print(`「……行吧，速战速决。」`);
        await era.printAndWait(
          `${target_name}懒得再多费口舌，闭上眼便凑了上去。`,
        );
        kojo.口交_奴 = 3;
      } else if (kojo.口交_奴 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(
          `「唔！住手！凭什么把这种东西往${sc()}嘴里塞！」`,
        );
        kojo.口交_奴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 34) {
    if (kojo.骑乘位 == 0) {
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:136`) == 1) {
          await era.printAndWait(
            `「第一次撞上这种场面也挺妙的。对象是狗也好办，${sc()}自己在上面控着就是♡」`,
          );
        } else if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `${maybe_opener('profile', target, 0.15)}「把第一次拿来跟狗练手？行吧，反正这门功课早晚都得补上。」`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「第一次……是吗。既然魔王大人想看，${sc()}就按你的意思来。」`,
          );
        } else {
          await era.printAndWait(
            `「第一次居然要${sc()}骑在狗身上？魔王大人，你是真疯了还是在试探底线？」`,
          );
        }
      } else {
        if (era0(`talent:${target}:136`) == 1) {
          await era.printAndWait(
            `「在上面该怎么借力，${sc()}早摸清门道了。魔王大人站旁边看戏就行♡」`,
          );
        } else if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「让${sc()}自己动？正合心意，顺便活动活动筋骨♡」`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「要${sc()}自己坐上去……行吧，谁让魔王大人好这一口呢。」`,
          );
        } else {
          await era.printAndWait(
            `「还想让${sc()}自己动？做梦吧你，这种荒唐事别想！」`,
          );
        }
      }
      kojo.骑乘位 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (kojo.骑乘位 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「今天归${sc()}坐庄。魔王大人老实躺着，咱们瞧瞧你几时才肯开口讨饶♡」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `${maybe_opener('profile', target, 0.15)}「腰压在这个角度最磨人吧？嗯，看你眼神我就知道猜中了♡」`,
          );
        } else {
          await era.printAndWait(
            `「狗狗也卖了不少力气，回头记得多赏它块肉骨头啊♡」`,
          );
        }
        kojo.骑乘位 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.骑乘位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(
            `「嗯……哈……自己掌控深浅的滋味，居然比躺着挨干还上头♡」`,
          );
        } else if (rand_n(3) == 0) {
          await era.printAndWait(
            `「魔王大人，给打个分呗？${sc()}现在这骑乘手艺，够格出师了吧♡」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「哈……再吃深一点……别乱插手，${sc()}自己找得到最爽的角度♡」`,
          );
        } else {
          await era.printAndWait(
            `「这姿势……身子比脑子还熟门熟路，真是拿它没办法♡」`,
          );
        }
        kojo.骑乘位 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.骑乘位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.print(
            `「魔王大人看好了，上面这部分，${sc()}肯定替你安排得妥妥帖帖。」`,
          );
        } else if (rand_n(3) == 0) {
          await era.printAndWait(
            `「唔……这样起伏合你心意吗？哪儿不对劲直接开口就是。」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「明明身子只属于魔王大人，却偏要在上面自己动……真是拿你没辙。」`,
          );
        } else {
          await era.printAndWait(
            `「只要你能尽兴，${sc()}出这点力气又算得了什么……嗯……」`,
          );
        }
        kojo.骑乘位 = 5;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (kojo.骑乘位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(
            `${maybe_opener('gaze', target, 0.15)}「……唔、腰怎么自己就开始往下坐了……」`,
          );
        } else if (rand_n(3) == 0) {
          await era.printAndWait(
            `「等等……${sc()}明明没打算扭成这样……哈……」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「……怪了，明明只是被顶着，身子怎么自己凑上去了……」`,
          );
        } else {
          await era.printAndWait(
            `「唔……不许一直盯着${sc()}的脸看！」`,
          );
        }
        kojo.骑乘位 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.骑乘位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.print(`「……行吧，算过了，死扛着只会更耗体力。」`);
        await era.printAndWait(
          `${target_name}不再白费脑筋抵抗，扶着腰自己坐了上去。`,
        );
        kojo.骑乘位 = 3;
      } else if (kojo.骑乘位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(
          `「让${sc()}自己坐上去？魔王大人，你脑子是不是哪根筋搭错了？」`,
        );
        kojo.骑乘位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 37) {
    if (kojo.肛门侍奉 == 0) {
      if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `「连后面这点活都要${sc()}包办……算了，躲也躲不掉。」`,
        );
      } else {
        await era.printAndWait(
          `「让${sc()}自己动手弄那种地方？魔王大人，你的点子是越来越离谱了。」`,
        );
      }
      kojo.肛门侍奉 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        era0(`abl:${target}:16`) == 5 &&
        (kojo.肛门侍奉 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「这儿也包在${sc()}身上。魔王大人只管躺平，保证比上回伺候得更周到♡」`,
        );
        kojo.肛门侍奉 = 6;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) == 5 &&
        (kojo.肛门侍奉 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「唔……不用摸索了，碰哪一点最带劲，${sc()}闭着眼都找得到♡」`,
        );
        kojo.肛门侍奉 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) == 5 &&
        (kojo.肛门侍奉 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          `「${sc()}会放轻手脚慢慢来的……你别一直直勾勾盯着看啊。」`,
        );
        kojo.肛门侍奉 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.肛门侍奉 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「……唔、行吧，反正手自己早记住怎么伺候了。」`,
        );
        kojo.肛门侍奉 = 3;
      } else if (kojo.肛门侍奉 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(
          `「凭什么要${sc()}碰那里？免谈，太让人反胃了。」`,
        );
        kojo.肛门侍奉 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 43 && era0(`tequip:${target}:43`)) {
    if (kojo.眼罩 == 0) {
      if (era0(`talent:${target}:136`) == 1) {
        await era.printAndWait(
          `「蒙住眼也无所谓。闭着眼睛，${sc()}照样能猜中魔王大人此刻是什么表情♡」`,
        );
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「戴眼罩啊？行啊，少了视觉分神，身上反倒更敏感呢♡」`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「看不见魔王大人的动静……总觉得心里没着没落的。」`,
        );
      } else {
        await era.printAndWait(
          `「蒙住${sc()}的眼睛？你又在暗地里打什么鬼主意？」`,
        );
      }
      kojo.眼罩 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (kojo.眼罩 <= 9 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「看不见反倒更专心了。魔王大人现在正盯着哪儿看，${sc()}心里一清二楚♡」`,
        );
        kojo.眼罩 = 10;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (kojo.眼罩 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「哈……眼睛一遮，身上每一寸都敏感得要命♡」`,
        );
        kojo.眼罩 = 9;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 7 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「唔……光听喘气和脚步声，我就摸清狗蹭到哪儿了♡」`,
        );
        kojo.眼罩 = 8;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.眼罩 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「蒙上正好，省得${sc()}还得费心装出一副勉强的样子♡」`,
        );
        kojo.眼罩 = 7;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (kojo.眼罩 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「魔王大人……出个声行不行？至少让${sc()}知道你还在旁边。」`,
        );
        kojo.眼罩 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「唔……眼前黑漆漆的……不过你放心，${sc()}不会自己扯下来的。」`,
        );
        kojo.眼罩 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.眼罩 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「既然魔王大人喜欢看这样，${sc()}乖乖戴着就是。」`,
        );
        kojo.眼罩 = 4;
      } else if (
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「……唔、在心里默数拍子，倒也没那么难熬了。」`,
        );
        kojo.眼罩 = 3;
      } else if (kojo.眼罩 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(
          `「唔……把眼睛蒙上，不就是存心让${sc()}没法防备吗……」`,
        );
        kojo.眼罩 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 43 && era0(`tequip:${target}:43`) == 0) {
    if (
      era0(`talent:${target}:136`) == 1 &&
      (kojo.兽奸眼罩 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(
        `「摘下来正合适，这下就能一边盯着魔王大人的脸色，一边好好卖力表现了♡」`,
      );
      kojo.兽奸眼罩 = 4;
    } else if (
      era0(`talent:${target}:76`) == 1 &&
      (kojo.兽奸眼罩 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(
        `「呼……总算重见天日了，原来刚才摆的是这么刺激的架势♡」`,
      );
      kojo.兽奸眼罩 = 3;
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (kojo.兽奸眼罩 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(
        `${maybe_opener('breath', target, 0.15)}「啊……终于又看见魔王大人了，心里踏实多了。」`,
      );
      kojo.兽奸眼罩 = 2;
    } else if (kojo.兽奸眼罩 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(
        `「眼罩摘了，然后呢？魔王大人接下来又想演哪一出？」`,
      );
      kojo.兽奸眼罩 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 56) {
    if (kojo.交谈 == 0) {
      if (era0(`tequip:${target}:53`)) {
        if (era0(`talent:${target}:136`) == 1) {
          await era.printAndWait(
            `「哟，终于开机了？这里早就湿透，等不及要接狗狗的精液了。」`,
          );
          await era.printAndWait(
            `「各位观众睁大眼瞧好，接下来可是${sc()}和狗狗的专场演出♡」`,
          );
          await era.printAndWait(
            `${target_name}利落地四肢着地，冲着水晶球大大方方地晃起臀部。`,
          );
        } else if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「千篇一律的男女交欢，各位看客早就看腻了吧？」`,
          );
          await era.printAndWait(
            `「今天给你们换换口味，敬请期待人狗交配的独家好戏！」`,
          );
          await era.printAndWait(
            `${target_name}眉眼带笑地舔了舔唇角，一副把场面全盘拿捏的模样。`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「只要魔王大人看得高兴……就算要对着水晶球和狗来一场，${sc()}也奉陪到底。」`,
          );
          await era.printAndWait(
            `${target_name}垂下眼睑遮住几分窘迫，还是配合着把开场台词念完了。`,
          );
        } else {
          await era.printAndWait(`「少拿那破水晶球对着${sc()}拍！变态，有本事把它砸了！」`);
          await era.printAndWait(
            `${target_name}对拍摄极度抗拒，冷着脸对着水晶球厉声痛骂。`,
          );
        }
      }
      kojo.交谈 = 1;
      return 0;
    } else {
      if (era0(`tequip:${target}:53`)) {
        if (
          era0(`talent:${target}:136`) == 1 &&
          (kojo.交谈 <= 4 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(
            `「别光羡慕啦，和狗交配的滋味可比你们想的还带劲，试过一次就戒不掉♡」`,
          );
          await era.printAndWait(
            `${target_name}眼神迷离却依旧嘴利，对着水晶球毫不掩饰地扭动腰臀。`,
          );
          kojo.交谈 = 5;
        } else if (
          era0(`talent:${target}:76`) == 1 &&
          (kojo.交谈 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(
            `「偶尔换换跨种族的花样才不无聊嘛，各位尽管看个过瘾♡」`,
          );
          await era.printAndWait(
            `「要是这期影像卖座，回头记得让魔王大人给${sc()}记一功哦。」`,
          );
          await era.printAndWait(
            `${target_name}娴熟地摆出挑逗的姿势，把推销台词说得溜圆。`,
          );
          kojo.交谈 = 4;
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          (kojo.交谈 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(
            `「魔王大人就爱看这种影像吗？行吧，既然你喜欢，${sc()}肯定好好配合。」`,
          );
          await era.printAndWait(
            `${target_name}弯起嘴角露出笑意，流畅地对着水晶球念起解说词。`,
          );
          kojo.交谈 = 3;
        } else if (kojo.交谈 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(
            `「拍这种下作东西还指望${sc()}给你念台词？麻烦你先去死一死行不行？」`,
          );
          await era.printAndWait(
            `${target_name}满腔怒火，对着水晶球毫不客气地冷嘲热讽。`,
          );
          kojo.交谈 = 2;
        }
      }
      return 0;
    }
  }

  return 0;
}

/**
 * colosseum_kojo_15：死斗场本地函数（非 family 分发，由
 * kojo_message_com_15 头部检查 TEQUIP:55 直接调用）。
 *
 * @returns {Promise<number>} 0
 */
async function colosseum_kojo_15() {
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const assi = era_flag.assi;
  const assi_name = chara_callname(assi); // %SAVESTR:ASSI%
  const sc = () => self_call(target); // %SELF_CALL(A)%：EVENT_K 分发前 TARGET=A（#233）

  if (era_flag.selectcom == 55 || era_flag.selectcom == 200) {
    if (era0(`base:${target}:1`) <= 0) {
      await era.printAndWait(
        `${target_name}脚下发虚地勉强站着，眼看随时都要撑不住倒下。`,
      );
    } else {
      await era.printAndWait(
        `${target_name}深吸一口气压下躁动，强迫自己保持清醒，不被死斗场的狂热牵着鼻子走。`,
      );
    }
    return 0;
  }

  if (era_flag.selectcom == 56 || (era_flag.selectcom >= 201 && era_flag.selectcom <= 207)) {
    if (era0(`base:${target}:1`) <= 0) {
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「${assi_name}，明知胜负已定还非要打这一场，图什么呢？」`);
        await era.printAndWait(
          `${target_name}早已筋疲力尽，扯出个无奈的苦笑。`,
        );
      } else {
        await era.printAndWait(`「开什么玩笑……撑成这样还要被那种怪物……不行，得想办法脱身！」`);
        await era.printAndWait(
          `一想到接下来会落得什么下场，精疲力竭的${target_name}咬牙挣扎着想退开。`,
        );
      }
    } else {
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        await era.printAndWait(`「${assi_name}，这回派来给${sc()}当对手的，原来是你？」`);
        await era.printAndWait(
          `${target_name}挑了挑眉，上下打量着对面的${assi_name}，迅速盘算起胜算。`,
        );
      } else {
        await era.printAndWait(`「搞错了吧？让我赤手空拳去应付这种怪物？」`);
        await era.printAndWait(
          `${target_name}盯着对面蠢蠢欲动的怪物，眉头紧锁，眼神飞快地搜寻着破绽。`,
        );
      }
    }
    return 0;
  }

  if (era_flag.selectcom == 31) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(`「唔……放手……唔唔！别往里顶……咳……」`);
      // 同一行输出：无后缀 PRINTFORM/PRINT 连续
      // 不换行，末行 PRINTFORMW 才收行。两条 SIF 互斥（TALENT:121/122 的
      // 「有」与「无」）——条件提到语句外当取值，文本留在输出语句里（#625）
      const assi_has_penis =
        era0(`talent:${assi}:121`) == 1 || era0(`talent:${assi}:122`) == 1;
      // ITEM:PBAND 是内建非角色变量（4 号 = 假阳具），不再改写（#552）
      const assi_has_toy = era0('item:4') == 1;
      await era.printAndWait(
        `${assi_name}粗暴地拉起${target_name}的头发，得意地用` +
          (assi_has_penis ? '阴茎' : assi_has_toy ? '假阳具' : '') +
          `侵犯着对方的口腔……`,
      );
    } else {
      await era.printAndWait(`「唔……滚开！唔唔……好腥……咳！」`);
      await era.printAndWait(
        `脱力到无从反抗的${target_name}，口腔正被怪物腥臭的肉棒粗暴地贯穿。`,
      );
    }
    return 0;
  }

  if (era_flag.selectcom == 5) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(`「松手！……别拿你那脏手乱揉……唔！」`);
      await era.printAndWait(
        `${assi_name}像是故意炫耀战利品一般，粗暴地揉捏着${target_name}的乳房。`,
      );
    } else {
      await era.printAndWait(`「滚开！……真是恶心透顶……唔！」`);
      await era.printAndWait(
        `无力挣扎的${target_name}，胸口正被怪物粗糙的爪子肆意揉搓变形。`,
      );
    }
    return 0;
  }

  if (era_flag.selectcom == 21) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(`「别再往里顶了！……唔、你这家伙给我适可而止！」`);
      await era.printAndWait(
        `根本不理会${target_name}的喝骂，${assi_name}冷笑着狠命挺腰抽插起来。`,
      );
    } else if (game.train.死斗场敌种 == 206) {
      await era.printAndWait(`「等等……这尺寸会撑坏的！住手……啊啊啊！」`);
      await era.printAndWait(
        `${target_name}发出凄厉的痛呼，小腹被巨人的肉棒硬生生顶出惊人的轮廓。`,
      );
    } else {
      await era.printAndWait(
        `「滚开！好痛……不许射在里面！听见没有……啊！」`,
      );
      await era.printAndWait(
        `${target_name}的蜜穴惨遭怪物凌虐，滚烫腥臭的精液一股接一股地灌进深处。`,
      );
    }
    return 0;
  }

  if (era_flag.selectcom == 27) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(`「后面会裂开的！别再插进来了……唔！」`);
      await era.printAndWait(
        `无视${target_name}的挣扎与痛骂，${assi_name}毫不留情地加速摆胯抽送。`,
      );
    } else if (game.train.死斗场敌种 == 206) {
      await era.printAndWait(`「疯了吗……后面怎么可能吃得下！要坏掉了……啊啊啊！」`);
      await era.printAndWait(
        `${target_name}发出撕裂般的惨叫，小腹竟被巨人粗大的肉棒顶得鼓胀起来。`,
      );
    } else {
      await era.printAndWait(
        `「停下！后面痛死了……别射进去……啊啊！」`,
      );
      await era.printAndWait(
        `${target_name}的后穴被怪物粗暴地贯穿，腥臭的浊液源源不断地灌满直肠深处。`,
      );
    }
    return 0;
  }

  if (era_flag.selectcom == 51) {
    await era.printAndWait(`「糟了，身子怎么突然烧起来了……下的是媚药？真够阴险的……唔！」`);
    return 0;
  }

  return 0;
}

/**
 * kojo_message_com_15：指令口上。本切片实现四道头部检查 +
 * SELECTCOM 0–87；DOG / COLOSSEUM 全量已实现。其余随后续切片。
 * @param {(n: number) => number} [rand] RAND:N 随机源
 * @returns {Promise<number>} 0
 */
async function kojo_message_com_15(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const player_name = chara_callname(era_flag.player); // %SAVESTR:PLAYER%
  const master_name = chara_name(0); // %NAME:MASTER%
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  const kojo = chara(target).kojo;

  if (era0(`tequip:${target}:45`) && era_flag.selectcom != 45) {
    return 0;
  }
  if (game.train.失神) {
    // TFLAG:899（跨域读走门面）
    return 0;
  }
  if (era0(`tequip:${target}:89`) && (typeof selectcom !== "undefined" ? selectcom : era_flag.selectcom) != 89) {
    await dog_kojo_15(rand_n); // CALL DOG_KOJO_15
    return 0;
  }
  if (era0(`tequip:${target}:55`)) {
    await colosseum_kojo_15(rand_n); // CALL COLOSSEUM_KOJO_15
    return 0;
  }

  // —— 本项目新增 play（COM136–159）的 K15 专属口上 ——
  if (await kojo_newplay_15(rand_n)) {
    return 0;
  }

  // 原版/AM 移植指令的口上加厚层（分档 + 同档随机）。真身见 `kojo/kojo-k15-thicken.js`。
  if (await kojo_thicken_15(rand_n)) return 0;

  if (era_flag.selectcom == 0) {
    if (kojo.爱抚 == 0) {
      mark_first_played();
      if (era0(`mark:${target}:2`) >= 2) {
        await era.printAndWait(`「喂、手往哪儿按呢……这种试探可不算高明……唔！」`);
        await era.printAndWait(
          `${target_name}合上眼，死死咬住牙关，硬撑着不让腰间的发软泄出半点声响。`,
        );
      } else {
        await era.printAndWait(`「光会这样乱摸一气，除了让人反胃，你还能玩出什么花样？」`);
        await era.printAndWait(
          `${target_name}斜睨着游走的手掌，唇角扯出冷嘲，一脸嫌弃地往后缩了缩肩。`,
        );
      }
      kojo.爱抚 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.爱抚 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「哈……故意挑最敏感的地方揉，算盘打得挺响啊……再这么磨蹭下去，等会儿可要连本带利讨回来♡」`,
            `「嗯啊……浑身都被你摸热了，光在表面打转可不够本，接下来打算怎么伺候${sc()}♡」`,
          ][rand_n(2)],
        ); // PRINTDATAL
        await era.printAndWait(
          `${target_name}眼尾泛着潮红，反手勾住${player_name}的腕子，主动把发烫的身子贴了上去。`,
        );
        kojo.爱抚 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.爱抚 <= 4 || game.kojo.口上开关 == 2) &&
        !era_flag.assiplay
      ) {
        await era.print(
          [
            `「魔王大人摸得这么顺手，是早就摸透${sc()}哪儿最怕痒了吧……行吧，随便你揉个够♡」`,
            `「嗯……别老在同一个地方打转呀，明知道${sc()}躲不开，存心看我脸红是不是♡」`,
          ][rand_n(2)],
        ); // PRINTDATAL
        await era.printAndWait(
          `${target_name}双颊染红，嘴上拆着台，身子却十分默契地往${player_name}怀里靠拢。`,
        );
        kojo.爱抚 = 5;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.爱抚 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「等、等一下！那块地方不算数……别顺着往下滑……唔啊！」`);
        await era.printAndWait(
          `${target_name}脸上泛起藏不住的潮红，原本利落的反驳被指腹搅得支离破碎。`,
        );
        kojo.爱抚 = 4;
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (kojo.爱抚 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「省省吧……靠这点小动作就想让${sc()}服软，门都没有……唔！」`);
        await era.printAndWait(
          `${target_name}咬紧牙关偏过脸去，可绷直的脊背在${player_name}的揉弄下已经开始发紧。`,
        );
        kojo.爱抚 = 3;
      } else if (
        era0(`mark:${target}:2`) <= 1 &&
        (kojo.爱抚 <= 1 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「住手！这种生搬硬套的摸法，连敷衍都算不上！」`,
            `「手法糙成这样，你自己就没点数吗？趁早把爪子拿开。」`,
            `「一点章法都没有，劳驾你把脏手挪远点，行不行？」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.printAndWait(`${target_name}皱紧眉头，眼底满是毫不掩饰的嫌恶。`);
        kojo.爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 1) {
    if (kojo.舔阴 == 0 && allow_legacy_resist_first(target)) {
      if (era0(`talent:${target}:0`) == 1) {
        await era.printAndWait(`「你、你脸贴哪儿呢！堂堂魔王就用这种下三滥的招数？走开！」`);
        await era.printAndWait(
          `${target_name}显然没料到对方会直接俯身凑近腿间，气得眼眶发红，连声线都扬高了几分。`,
        );
      } else {
        await era.printAndWait(`「喂！居然拿嘴往这种地方凑……连点体面都不要了吗？离${sc()}远点！」`);
        await era.printAndWait(
          `${player_name}直白的举动让${target_name}又羞又怒，双腿胡乱蹬着想把人推开。`,
        );
      }
      kojo.舔阴 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.舔阴 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「哈啊……都舔得这么湿了，还在外头打转算什么本事？舌头再往里钻点，别偷懒♡」`,
        );
        await era.printAndWait(
          `腿间传来的湿热快感让${target_name}眯起眼，脚踝反而勾住${player_name}的腰侧不肯放开。`,
        );
        kojo.舔阴 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.舔阴 <= 3 || game.kojo.口上开关 == 2) &&
        !era_flag.assiplay
      ) {
        await era.printAndWait(
          `「别这样专挑一点吮呀……水都要止不住地流出来了，魔王大人真够坏心眼的♡」`,
        );
        await era.printAndWait(
          `细密的酥麻从下身窜上腰际，${target_name}嘴上抱怨着，指尖却轻轻插进${player_name}发间。`,
        );
        kojo.舔阴 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.舔阴 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔！别、别用舌尖顶那里……脑子都要乱了……住口啊！」`);
        await era.printAndWait(
          `羞耻与陌生的快感混在一起，${target_name}满脸通红地扭着腰，怎么也躲不开紧追不舍的唇舌。`,
        );
        kojo.舔阴 = 3;
      } else if (kojo.舔阴 <= 1 || game.kojo.口上开关 == 2) {
        await era.print(
          [
            `「恶心死了！你是属狗的吗，赶紧滚开！」`,
            `「听不懂人话是不是？把你那张嘴从下面挪开！」`,
            `「真叫人反胃，这种下作把戏也就你做得出来！」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.printAndWait(`${target_name}涨红了脸，咬牙切齿地喝骂着。`);
        kojo.舔阴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 2) {
    if (kojo.肛门爱抚 == 0) {
      mark_first_played();
      const k15_m3 = era0(`mark:${target}:3`);
      const k15_m2 = era0(`mark:${target}:2`);
      const k15_married =
        era0(`cflag:${target}:609`) !== 0 || era0(`talent:${target}:157`) !== 0;
      if (era0(`talent:${target}:76`) == 1 && k15_m3 < 2) {
        await era.printAndWait(
          `「哟，前面都快被魔王大人摸熟了，这回终于打起${sc()}后门的主意啦？算盘打得挺精，来试试看呀♡」`,
        );
        await era.printAndWait(
          `${target_name}眼尾一挑，主动塌下腰身，狡黠地回头瞄着你的指尖。`,
        );
      } else if (
        (era0(`talent:${target}:85`) == 1 || k15_married) &&
        k15_m3 < 2
      ) {
        await era.printAndWait(
          `「等等，魔王大人手往哪儿滑呢？前面不是都任你摆布了吗，后面${sc()}可还是头一回。」`,
        );
        await era.printAndWait(
          `${target_name}耳尖悄悄泛红，嘴上还在讨价还价，身子却老老实实靠回你怀里，没躲开半寸。`,
        );
        await era.printAndWait(
          `「先说好，只准你一个人这样试探，要是弄疼了，这笔账可要翻倍算利息的♡」`,
        );
      } else if (k15_m2 >= 2 && k15_m3 < 2) {
        await era.printAndWait(
          `「喂，手别乱探呀，那种地方哪是随随便便能碰的。你非要摸的话，好歹轻点儿。」`,
        );
        await era.printAndWait(
          `${target_name}小声嘟囔着，紧绷的腰线在指腹轻揉下慢慢松了几分，终究没把你的手推开。`,
        );
      } else if (has_body_gap(target, 2)) {
        await era.printAndWait(
          `「别处刚被你哄得发软，这就顺手摸到${sc()}没设防的后面来了？哪有这么趁火打劫的，快把手拿开！」`,
        );
        await era.printAndWait(
          `${target_name}原本还带着几分强撑的从容，指尖一触到生涩的后庭，整个人立刻像被踩了尾巴似的绷直了背。`,
        );
      } else {
        await era.printAndWait(`「你、你在摸哪里？居然往那种地方伸手……住手！」`);
        await era.printAndWait(
          `${target_name}先是一愣，随即反应过来，羞愤地扭身喝斥。`,
        );
      }
      kojo.肛门爱抚 = 1;
      return 0;
    } else {
      const P =
        (era.get(`palam:${target}:3`) || 0) +
        (era.get(`delta:${target}:3`) || 0); // PALAM:3 + UP:3
      if (
        era0(`talent:${target}:76`) == 1 &&
        P >= PALAMLV[2] &&
        (kojo.肛门爱抚 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「哈啊……光靠手指在里头搅可不够本！既然都把后面弄湿了，干脆拿更像样的东西来喂饱${sc()}啊♡」`,
        );
        await era.printAndWait(
          `${target_name}湿润的后穴饥渴地收缩着，主动往${player_name}掌心顶蹭，眼底全是挑衅般的期待。`,
        );
        kojo.肛门爱抚 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        P < PALAMLV[2] &&
        (kojo.肛门爱抚 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯啊……还没润透就急着往里钻，手艺这么急躁可要扣分的……再多揉两下♡」`);
        await era.printAndWait(
          `即便后穴尚未完全润开，${target_name}还是哼出勾人的喘息，在指尖的逗弄下双腿发颤。`,
        );
        kojo.肛门爱抚 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        P >= PALAMLV[2] &&
        (kojo.肛门爱抚 <= 4 || game.kojo.口上开关 == 2) &&
        !era_flag.assiplay
      ) {
        await era.printAndWait(
          `「唔啊……手指在里面转得这么刁钻，魔王大人是存心看${sc()}出丑吧……别欺负得太狠了♡」`,
        );
        await era.printAndWait(
          `后孔传来的异样快感让${target_name}呼吸凌乱，嘴上数落着，腰肢却顺从地迎合着指尖。`,
        );
        kojo.肛门爱抚 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        P < PALAMLV[2] &&
        (kojo.肛门爱抚 <= 3 || game.kojo.口上开关 == 2) &&
        !era_flag.assiplay
      ) {
        await era.printAndWait(
          `「明明还没怎么湿，怎么光在入口磨蹭就发麻了……魔王大人这手也太会找窍门了♡」`,
        );
        await era.printAndWait(
          `尽管后穴还有些干涩，${target_name}却已渐渐卸下防备，耳根红透地承受着指腹的探弄。`,
        );
        kojo.肛门爱抚 = 4;
      } else if (
        P >= PALAMLV[2] &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.肛门爱抚 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「唔！别、别往里按……怎么会有这种感觉……住手！」`);
        await era.printAndWait(
          `羞耻感与陌生的酥麻一起涌上来，${target_name}面色通红地扭着腰，想找词反驳却开了口就变调。`,
        );
        kojo.肛门爱抚 = 3;
      } else if (kojo.肛门爱抚 <= 1 || game.kojo.口上开关 == 2) {
        await era.print(
          [
            `「恶心死了！这么迷恋屁股的话，不会去摸你自己的吗？」`,
            `「听不懂人话吗？快把手指从那种地方抽出去！」`,
            `「真是低级透顶，亏你想得出这种下作消遣！」`,
            `「挑这种地方下手，你的品味还真是一点下限都没有。」`,
            `「对后门这么执着，你该不会是变态里的头号种子吧？」`,
          ][rand_n(5)],
        ); // PRINTDATAL
        await era.printAndWait(`${target_name}咬牙切齿地骂着，眼底烧着羞恼的火光。`);
        kojo.肛门爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 3) {
    if (kojo.自慰 == 0 && allow_legacy_resist_first(target)) {
      await era.printAndWait(`「什么？让我当着你的面自己弄？你脑子里装的都是什么荒唐主意！」`);
      await era.printAndWait(`「看来魔界的字典里，压根就没印『羞耻』这两个字吧？」`);
      await era.printAndWait(
        `「可恶……${sc()}早晚把这笔账记在头上……唔！」`,
      );
      await era.printAndWait(
        `${target_name}别过脸，手指僵硬而笨拙地探向腿间，脸上写满了不甘与屈辱。`,
      );
      kojo.自慰 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`talent:${target}:0`) == 1 &&
        (kojo.自慰 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「瞧清楚了吗？虽然还留着处女身，下面可早就湿得不像话了……你真打算就这么干看着不动手？嗯啊♡」`,
        );
        await era.printAndWait(
          `${target_name}明明仍是处子之身，却大胆地敞开双腿，眼神狡黠地挑衅着${player_name}。`,
        );
        kojo.自慰 = 9;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:31`) >= 3 &&
        (kojo.自慰 <= 7 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2)) {
          await era.printAndWait(
            `「被你这样目不转睛地盯着自慰，居然比自己躲着玩还带劲……看够了就过来接手啊♡」`,
          );
        } else {
          await era.printAndWait(
            `「看仔细点，蜜汁都顺着指缝滴下来了……这出戏演得值不值回票价？嗯啊♡」`,
          );
        }
        await era.printAndWait(
          `${target_name}生怕${player_name}错过半点细节似的，大大方方地敞开腿根，随着指尖抽动发出勾人的喘息。`,
        );
        kojo.自慰 = 8;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:31`) < 3 &&
        (kojo.自慰 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2)) {
          await era.printAndWait(
            `「下面湿成这样你都看见了吧？光靠${sc()}自己的手指哪够解馋，快点过来帮把手啊♡」`,
          );
        } else {
          await era.printAndWait(
            `「放着现成的肉棒不用，偏要${sc()}自己动手表演……真够坏心眼的！唔、嗯啊♡」`,
          );
        }
        await era.printAndWait(
          `${target_name}嘴上挑刺嫌不够痛快，手指却听话地越揉越快，眼角泛起难耐的水光。`,
        );
        kojo.自慰 = 7;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`talent:${target}:0`) == 1 &&
        (kojo.自慰 <= 5 || game.kojo.口上开关 == 2) &&
        !era_flag.assiplay
      ) {
        await era.printAndWait(
          `「明知道${sc()}还是第一次，偏要看这么丢人的样子……既然魔王大人想看，那就只准你看个够♡」`,
        );
        await era.printAndWait(
          `${target_name}耳根通红，却仍信任地分开双腿，在${player_name}面前笨拙地抚弄起自己。`,
        );
        kojo.自慰 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:31`) >= 3 &&
        (kojo.自慰 <= 4 || game.kojo.口上开关 == 2) &&
        !era_flag.assiplay
      ) {
        if (rand_n(2)) {
          await era.printAndWait(
            `「看吧，满手都是水了……全怪魔王大人一直盯着看，弄得${sc()}比平时敏感多了……嗯啊♡」`,
          );
        } else {
          await era.printAndWait(
            `「这副发情的模样，魔王大人看满意了吗？不许光在旁边偷笑，待会儿得好好抱抱${sc()}♡」`,
          );
        }
        await era.printAndWait(
          `${target_name}急促地喘息着，眼尾含春地望向${player_name}，整个人沉溺在自慰的酥麻里。`,
        );
        kojo.自慰 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:31`) < 3 &&
        (kojo.自慰 <= 3 || game.kojo.口上开关 == 2) &&
        !era_flag.assiplay
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「魔王大人就这么爱看${sc()}脸红窘迫的样子吗？真是拿你没办法……嗯啊♡」`,
          );
        } else {
          await era.printAndWait(
            `「这样分开……能看清楚吗？别笑话我手法笨啊……唔、嗯啊♡」`,
          );
        }
        await era.printAndWait(
          `${target_name}双颊烫得厉害，却还是顺从地敞开大腿，配合着${player_name}的目光。`,
        );
        kojo.自慰 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:31`) >= 1 &&
        (kojo.自慰 <= 2 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「唔……才不是因为舒服才发抖的……别乱猜……啊！」`);
        } else {
          await era.printAndWait(`「怪了……明明是自己碰的，怎么会这么发烫……嗯啊！」`);
        }
        await era.printAndWait(
          `${target_name}显然已经尝到了快感，脸颊绯红地闭紧双眼，手指却停不下来。`,
        );
        kojo.自慰 = 3;
      } else if (kojo.自慰 <= 1 || game.kojo.口上开关 == 2) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「盯着别人自慰很有趣吗？你的癖好还真是无可救药……唔！」`);
        } else {
          await era.printAndWait(
            `${maybe_opener('shoulder', target, 0.15)}「不用劳烦你亲自动手，${sc()}自己来反倒清净得多！唔……」`,
          );
        }
        await era.printAndWait(
          `${target_name}一边嘴硬地呛声，一边满脸羞恼地拨弄着自己。`,
        );
        kojo.自慰 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 5) {
    if (kojo.胸爱抚 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:85`) == 1 && !era_flag.assiplay) {
        await era.printAndWait(
          `「上来就往胸口抓，魔王大人也太直接了吧……不过，摸得还挺舒服的，可以再轻揉两下♡」`,
        );
        await era.printAndWait(
          `${target_name}耳根微红，顺从地挺起胸口，任由${player_name}的掌心在柔软处游移。`,
        );
      } else {
        await era.printAndWait(
          `「这种市井痴汉似的手法……倒真是配得上你的名头啊……唔！」`,
        );
        await era.printAndWait(
          `${target_name}咬着牙冷嘲，只可惜断断续续的喘息早把那点威慑力泄了个干净。`,
        );
      }
      kojo.胸爱抚 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.胸爱抚 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「哈啊……手感不错吧？别光顾着轻揉，再使点劲把尖端也捏硬了才够味♡」`,
        );
        await era.printAndWait(
          `${target_name}任由双乳在掌心变形，眼波流转地催促着更重的揉捏，喘息愈发高亢。`,
        );
        kojo.胸爱抚 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.胸爱抚 <= 3 || game.kojo.口上开关 == 2) &&
        era_flag.assiplay
      ) {
        await era.printAndWait(`「唔……嗯啊……别捏那里……魔王大人还在看着呢……」`);
        await era.printAndWait(
          `${target_name}在${master_name}的注视下，被${player_name}肆意玩弄着胸口。`,
        );
        await era.printAndWait(
          `她咬紧唇想把声音吞回去，可乳尖传来的酸麻太尖锐，终究还是从齿缝里漏出了颤音。`,
        );
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.胸爱抚 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「嗯啊……魔王大人这一手越来越熟练了，专挑${sc()}没辙的地方揉……再多摸一会儿嘛♡」`,
        );
        await era.printAndWait(
          `${target_name}脸颊绯红地望着${player_name}，呼吸渐渐急促起来。`,
        );
        kojo.胸爱抚 = 4;
      } else if (
        era0(`abl:${target}:1`) >= 3 &&
        (kojo.胸爱抚 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「喂、别老捏着乳头不放！声音都要……唔、啊！」`,
            `「住手！别这么换着花样揉胸……脑子都要麻了……嗯啊！」`,
          ][rand_n(2)],
        ); // PRINTDATAL
        await era.print(
          [
            `${target_name}扭着肩想躲开那股陌生的酥麻，却越躲越往掌心里撞。`,
            `胸口传来的快感显然超出了${target_name}的预料，她咬着下唇连句整话都拼不齐。`,
          ][rand_n(2)],
        ); // PRINTDATAL
        kojo.胸爱抚 = 3;
      } else if (kojo.胸爱抚 <= 1 || game.kojo.口上开关 == 2) {
        await era.print(
          [
            `「手拿开！你是听不懂人话，还是眼里只有这点低级趣味？」`,
            `「啧，真叫人反胃，摸够了没有？」`,
            `「脏死了！别拿你那双爪子往${sc()}身上招呼！」`,
            `「住手！趁早收起你那副下流嘴脸！」`,
          ][rand_n(4)],
        ); // PRINTDATAL
        await era.printAndWait(`${target_name}涨红了脸，怒目而视地喝斥着。`);
        kojo.胸爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 6) {
    if (kojo.接吻 == 0 && game.train.初吻与自我口上) {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era_flag.assiplay == 0 &&
        era0(`tequip:${target}:89`) == 0 &&
        era0(`tequip:${target}:90`) == 0
      ) {
        await era.printAndWait(
          `「啾……哈啊，等这一口可等够久了。魔王大人吻技不赖嘛，不过光亲嘴可打发不了${sc()}♡」`,
        );
        await era.printAndWait(
          `${target_name}意犹未尽地舔了舔唇角，眼珠滴溜一转，狡黠地打量着${player_name}，显然还惦记着更出格的戏码。`,
        );
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era_flag.assiplay == 0 &&
        era0(`tequip:${target}:89`) == 0 &&
        era0(`tequip:${target}:90`) == 0
      ) {
        await era.printAndWait(
          `「啾……总算等到魔王大人亲过来了。把初吻交到你手里，这笔买卖${sc()}可一点不亏♡」`,
        );
        await era.printAndWait(
          `${target_name}满足地弯起眼角，主动把额头抵在${player_name}肩侧，笑得狡黠又安心。`,
        );
      } else if (has_body_gap(target, 6)) {
        await era.printAndWait(
          `「别处都让你占了那么多便宜，怎么连${sc()}留到今天的初吻都要顺手抢走？你这算盘打得也太贪心了吧！」`,
        );
        await era.printAndWait(
          `${target_name}瞪圆了眼想偏头躲开，可先前被折腾得发软的力气终究慢了半拍，唇瓣还是被你轻轻扣住。`,
        );
      } else {
        await era.printAndWait(`「唔！别碰……可恶……松口！」`);
        await era.printAndWait(
          `${target_name}拼命想把头撇开，下巴却被${player_name}牢牢钳住动弹不得，就这样被强行夺走了初吻。`,
        );
        await era.printAndWait(
          `「怎么，平时没人乐意跟你接吻，非得靠强按着脑袋才行？真够寒酸的！」`,
        );
        // 同一行输出：无后缀 PRINTFORM 连续不换行，末行
        // PRINTFORMW 才收行。SIF !TEQUIP:44 只护住下一段——
        // 条件提到语句外当取值，文本留在输出语句里（#625）
        const wiped = !era0(`tequip:${target}:44`);
        await era.printAndWait(
          `${target_name}` +
            (wiped
              ? '像擦掉什么脏东西似的，用手背狠狠抹过自己的嘴唇，'
              : '') +
            `眼底冒火地甩出挑衅。`,
        );
      }
      kojo.接吻 = 1;
      return 0;
    } else if (kojo.接吻 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「唔……啾……舌头缠得这么紧，是想把${sc()}的魂也一并勾走吗？再来深一点♡」`,
        );
        await era.printAndWait(
          `${target_name}放任${player_name}的舌尖在口中搅弄，主动迎合的激吻让银丝顺着唇角滑落。`,
        );
      } else if (era0(`talent:${target}:85`) == 1 && era_flag.assiplay) {
        await era.printAndWait(`「既然是魔王大人吩咐的……那就速战速决吧……唔、嗯……」`);
        await era.printAndWait(`${target_name}合上眼，克制地配合着${player_name}的亲吻。`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「嗯……啾……魔王大人亲得这么认真，搞得${sc()}都有点不好意思了♡」`);
        await era.printAndWait(
          `${target_name}双颊泛红，眼角带笑地眯起眼睛，完全沉醉在与${player_name}的亲吻里。`,
        );
      } else if (has_body_gap(target, 6)) {
        await era.printAndWait(
          `「身子被你欺负成那样就算了，怎么突然凑过来亲嘴呀……嘴唇碰上来反倒更让人心慌，快放开！」`,
        );
        await era.printAndWait(
          `${target_name}抵在你胸前的手软绵绵地使不上劲，眼底那点机灵劲儿转眼间全化成了手足无措的羞恼。`,
        );
      } else {
        await era.printAndWait(`「谁要跟你这种人接……唔！放开！」`);
        await era.printAndWait(
          `${target_name}死死别着脸，满心抗拒着${player_name}压下来的双唇。`,
        );
      }
      kojo.接吻 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.接吻 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「哈啊……啾……光这样浅尝辄止哪够，舌头再伸进来些，别让${sc()}白张嘴呀♡」`,
        );
        if (era0(`tequip:${target}:44`)) {
          await era.printAndWait(
            `${target_name}主动探出舌尖与${player_name}缠绵，贪婪地交换着彼此的唾液。`,
          );
        } else {
          await era.printAndWait(
            `${target_name}主动探出舌尖与${player_name}缠绵，双手也没闲着，沿着对方背脊胡乱游走。`,
          );
        }
        kojo.接吻 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.接吻 <= 3 || game.kojo.口上开关 == 2) &&
        era_flag.assiplay
      ) {
        await era.printAndWait(`「唔……啾……别贴这么近……嗯……」`);
        await era.printAndWait(`（这样乖乖照做……魔王大人看了会高兴吧？）`);
        await era.printAndWait(
          `${target_name}心思全挂在${master_name}身上，只能顺从地应付${player_name}的亲吻。`,
        );
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.接吻 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……啾……这招最管用了，一亲过来${sc()}什么鬼点子都想不起来了♡」`);
        await era.printAndWait(
          `${target_name}闭上眼，柔顺地承接着${player_name}的吻。`,
        );
        await era.printAndWait(
          `随即她狡黠地探出舌尖回撩过去，两人唇齿相缠，像是怎么也亲不够。`,
        );
        kojo.接吻 = 4;
      } else if (
        era0(`abl:${target}:10`) >= 2 &&
        (kojo.接吻 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……算了，懒得跟你耗力气……嗯……」`);
        await era.printAndWait(
          `${target_name}像是衡量过利弊后放弃了硬拼，皱着眉头忍受着${player_name}的亲吻。`,
        );
        kojo.接吻 = 3;
      } else if (kojo.接吻 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「又来这套？唔……别拿嘴堵过来！」`);
        await era.printAndWait(`${target_name}紧锁眉头，露出厌恶至极的神色。`);
        kojo.接吻 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 7) {
    if (kojo.自己扒开 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「哟，这么想看个明白？行啊，免费让你瞧两眼，待会儿可别赖账♡」`);
        await era.printAndWait(
          `${target_name}利落地用指尖拨开阴唇，大大方方地亮出最私密的风景。`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「真是的，这种要求也太让人难为情了……不过既然是魔王大人想看，那就破例一次吧。」`,
        );
        await era.printAndWait(
          `${target_name}耳根红透，却还是顺从地用手指分开阴唇，把私密处展露在你眼前。`,
        );
      } else {
        await era.printAndWait(`「让${sc()}自己扒开给你看？你的恶趣味还真是没完没了……可恶！」`);
        await era.printAndWait(
          `${target_name}满脸不甘，手指僵硬地探向腿间，笨拙地拨开了一点缝隙。`,
        );
      }
      kojo.自己扒开 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.自己扒开 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「看清楚没？里头都在自己一张一合地收缩了，摆明了在催你动手，还不快过来♡」`,
        );
        await era.printAndWait(
          `${target_name}刻意把阴唇撑得更开，好让${player_name}把内壁翕动的模样瞧得一清二楚。`,
        );
        kojo.自己扒开 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.自己扒开 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「魔王大人看清楚了吗？被你盯得久了，里面都自己发烫起来了……别光看着呀♡」`,
        );
        await era.printAndWait(
          `${target_name}乖乖用手指分开花唇，任由${player_name}细细打量湿润收缩的嫩肉。`,
        );
        kojo.自己扒开 = 4;
      } else if (
        era0(`abl:${target}:17`) >= 3 &&
        (kojo.自己扒开 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「喂、别盯得这么死……被你这么看着，下面怎么有点发麻……唔！」`);
        await era.printAndWait(`（不对劲……明明该觉得屈辱才对，怎么心跳反而加快了？）`);
        await era.printAndWait(
          `察觉到目光直直落在私密处，${target_name}腿根发紧，心里升起一股难以言喻的燥热。`,
        );
        kojo.自己扒开 = 3;
      } else if (kojo.自己扒开 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「看够了吧？别像没见过世面似的盯着不放！」`);
        await era.printAndWait(
          `${target_name}羞愤地撇开脸，撑开阴唇的指尖克制不住地发抖。`,
        );
        kojo.自己扒开 = 2;
      }
      return 0;
    }
  }

  // 【2026-10-22】169 自己扒开后穴（AM `COMF14_Ａくぱぁさせる` 的移植指令）。
  // 结构照本文件 selectcom==7（自己扒开）那支写：首次单写计数器、复述按
  // TALENT:76 / TALENT:85 分档；语感沿用本文件正文（伶俐→毒舌，自称 `sc()`、
  // 呼称「魔王大人」，心形用字面 ♡，旁白用 `${target_name}` / `${player_name}`）。
  if (era_flag.selectcom == 169) {
    if (kojo.自己扒开后穴 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「哼，连后面都要亲自验货？${sc()}还真摸不透你的癖好，不过想看就让你看个痛快♡」`,
        );
        await era.printAndWait(
          `${target_name}轻啧一声，自己拱起腰，示范似的把后穴掰了开来。`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「连后面也要看啊……魔王大人可真会出难题。行吧，只准看这一回，别笑话我。」`,
        );
        await era.printAndWait(
          `${target_name}红着耳根转过头，指尖略显笨拙地将后穴掰了开来。`,
        );
      } else if (has_body_gap(target, 169)) {
        await era.printAndWait(
          `「前面都被你看得一清二楚了，现在还要${sc()}亲手把从没示过人的后面掰开？魔王大人这笔买卖可太欺负人了！」`,
        );
        await era.printAndWait(
          `${target_name}耳根红得透亮，嘴上还在数落你，发软的指尖却终究抵不住羞窘，勉强往后探去撑开了一点缝隙。`,
        );
      } else {
        await era.printAndWait(
          `「让${sc()}自己扒开后穴？亏你想得出这种点子，低级得倒挺有创意。」`,
        );
        await era.printAndWait(
          `${target_name}嘴里不停挖苦，还是慢吞吞把手背到身后，勉强掰开了一点。`,
        );
      }
      kojo.自己扒开后穴 = 1;
      return 0;
    }
    if (kojo.自己扒开后穴 <= 4 || game.kojo.口上开关 == 2) {
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「又盯着这里不放，你对后穴的执念还真够专一的。好啦，给你撑到最大，看够没♡」`,
        );
        await era.printAndWait(
          `${target_name}故意把后穴掰得更开，还回头饶有兴致地瞧着${player_name}的反应。`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「魔王大人真是没完没了……算了，谁让${sc()}拿你没办法呢。」`);
        await era.printAndWait(
          `${target_name}别开脸，顺从地把后穴掰开，指尖轻轻颤抖着。`,
        );
      } else {
        // 【2026-10-23 补】普通状态复述分支（R01）。语感照首次普通支：
        //   「亏您想得出来呢」「低级得让人佩服」式毒舌、自称 `${sc()}`、句尾「……」。
        await era.printAndWait(
          `「又来？你的恶趣味倒是一贯稳定得让人佩服。算了，反正说了你也不会改。」`,
        );
        await era.printAndWait(
          `${target_name}啧了一声，慢吞吞把手伸到背后，勉强掰开了一点。`,
        );
      }
      kojo.自己扒开后穴 = 5;
    }
    return 0;
  }

  if (era_flag.selectcom == 8) {
    if (kojo.插入手指 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「先拿手指探路？行啊，我倒要看看你能摸出什么门道来♡」`);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`talent:${target}:85`) == 1
      ) {
        await era.printAndWait(`「魔王大人……手指别专往里头勾呀，${sc()}的腿都要站不稳了……」`);
      } else {
        await era.printAndWait(`「拿手指往这种地方戳？怎么，你就只有这点上不了台面的手段？」`);
      }
      kojo.插入手指 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.插入手指 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哈啊……手指在里面勾得这么准，光靠指头吊胃口可不够本，再加点料啊♡」`);
        kojo.插入手指 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`mark:${target}:2`) == 3 &&
        (kojo.插入手指 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「魔王大人的手指太刁钻了……慢、慢一点，再勾下去${sc()}要藏不住声了……」`);
        kojo.插入手指 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.插入手指 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……别往里搅！这种小把戏……${sc()}才不会承认有感觉……啊！」`);
        kojo.插入手指 = 3;
      } else if (kojo.插入手指 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「喂、手指拿出去！谁准你随便往里探的！」`);
        kojo.插入手指 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 9) {
    if (kojo.舔肛 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「哟，居然肯屈尊拿舌头伺候后面？既然开了口，就给我舔干净点♡」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「唔……那种地方多难为情呀，魔王大人就算想讨好${sc()}，也不用做到这一步吧……」`);
      } else {
        await era.printAndWait(`「拿舌头去舔那种地方？你脑子是不是彻底烧坏了！」`);
      }
      kojo.舔肛 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.舔肛 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哈啊……舌尖再往里顶一点，别只在褶皱边上敷衍，这笔账我可记着呢♡」`);
        kojo.舔肛 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.舔肛 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔、魔王大人别再往里舔了……再这样下去，${sc()}真的会叫出声的……」`);
        kojo.舔肛 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.舔肛 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「停、停嘴！别拿舌头顶那里……腰怎么自己发软了……唔！」`);
        kojo.舔肛 = 3;
      } else if (kojo.舔肛 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「滚开！拿你那张嘴离后面远点，脏死了！」`);
        kojo.舔肛 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 10) {
    if (kojo.振动宝石 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「塞进去还会震动的宝石？行啊，看着挺新鲜，让我试试值不值这个价♡」`);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`talent:${target}:85`) == 1
      ) {
        await era.printAndWait(`「唔……这玩意儿一开就嗡嗡震个不停，魔王大人存心让${sc()}连话都说不利索吧……」`);
      } else {
        await era.printAndWait(`「往人身上塞块会震的石头，怎么，离了这些花哨玩意儿你就没辙了？」`);
      }
      kojo.振动宝石 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.振动宝石 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哈啊……里面震得骨头都发麻了，不过光靠石头可赢不了我，有本事把档位再开大点♡」`);
        kojo.振动宝石 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`mark:${target}:2`) == 3 &&
        (kojo.振动宝石 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……魔王大人，商量一下，先把震动调小一档行不行……腿要合不拢了……」`);
        kojo.振动宝石 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.振动宝石 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「喂、快关掉！再震下去……${sc()}的脑子就要……唔啊！」`);
        kojo.振动宝石 = 3;
      } else if (kojo.振动宝石 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「拿出去！谁要吃这种嗡嗡乱响的破玩意儿！」`);
        kojo.振动宝石 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 11 && era0(`tequip:${target}:11`)) {
    if (kojo.壶虫 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「哈啊……居然拿活虫子帮${sc()}破处，你的恶趣味还真够绝的……不过里面被钻得这么满，倒也不亏♡」`,
          );
          await era.printAndWait(
            `${target_name}丝毫不介意初夜被壶虫夺走，反而眯起眼，随着体内蠕动发出挑衅般的喘息。`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「魔王大人宁可让这种虫子拿走${sc()}的第一次吗……算了，既然是你定下的规矩，我认就是……唔！」`,
          );
          await era.printAndWait(
            `${target_name}眼底掠过难掩的失落，却还是咬住唇，顺从地任由壶虫钻入未经人事的花穴。`,
          );
        } else {
          await era.printAndWait(
            `「你疯了不成！拿这种恶心的虫子来夺走${sc()}的第一次……滚开！别往里钻！啊！」`,
          );
          await era.printAndWait(
            `被壶虫强行破处的${target_name}睁大双眼，剧痛与屈辱让她咬破了唇角，怒骂声被痛哼劈得支离破碎。`,
          );
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「哈啊……这小东西在里面钻得挺卖力嘛，比你刚才偷懒那会儿勤快多了，再塞深点试试♡」`,
          );
          await era.printAndWait(
            `${target_name}两颊飞红，眼波狡黠地挑着眉，反倒兴致勃勃地享受起壶虫的蠕动。`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「唔……明明魔王大人自己就在旁边，偏要拿虫子来欺负${sc()}……这笔账我可记下了……嗯啊♡」`,
          );
          await era.printAndWait(
            `嘴上还在跟${player_name}计较，${target_name}紧绷的腿根却早已先一步软了下来。`,
          );
        } else {
          await era.printAndWait(
            `「拿这种黏糊糊的脏虫子往里塞，你的品味还能再低级点吗！快弄出去！唔！」`,
          );
          await era.printAndWait(
            `${target_name}瞪圆了眼死命挣动，嗓音因惊怒与不适而彻底变了调。`,
          );
        }
      }
      kojo.壶虫 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.壶虫 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「哈啊……瞧见没，整条都吞进去了。里面被它刮得又麻又痒，你真忍得住只在旁边看戏♡」`,
        );
        await era.printAndWait(
          `${target_name}喘着热气冲${player_name}勾起嘴角，腿间随着壶虫进出传出黏腻的水声。`,
        );
        kojo.壶虫 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.壶虫 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔啊……钻得太深了……魔王大人别光顾着看，好歹管管这东西呀……嗯啊♡」`);
        await era.printAndWait(
          `${target_name}满脸潮红地喘息，下身随着壶虫的蠕动不断溢出清亮的水音。`,
        );
        kojo.壶虫 = 4;
      } else if (
        era0(`abl:${target}:2`) >= 3 &&
        (kojo.壶虫 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哈啊……不对，这只是异物反射……才不是舒服……别再往里拱了！啊！」`);
        await era.printAndWait(
          `${target_name}试图用强词夺理压下涌上来的快感，扭着腰却拦不住穴口传来的淫靡水声。`,
        );
        kojo.壶虫 = 3;
      } else if (kojo.壶虫 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「别拿虫子碰${sc()}！放开！趁早把这鬼东西扯出去……唔！」`);
        await era.printAndWait(
          `尽管${target_name}拼命挣扎反抗，双腿仍被${player_name}强行掰开，眼睁睁看着壶虫钻进体内。`,
        );
        kojo.壶虫 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 11 && era0(`tequip:${target}:11`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (kojo.壶虫着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(
        `随着壶虫被抽离，透明的丝线牵连拉长，大股蜜液顺着穴口涌出打湿了腿根。`,
      );
      await era.printAndWait(
        `「嗯啊……这就拔出来了？刚把胃口吊起来就撤家伙，接下来打算拿什么填补空缺呀♡」`,
      );
      await era.printAndWait(
        `${target_name}喘息着品味穴肉抽搐的酥麻，故意敞着大腿，似笑非笑地看向${player_name}。`,
      );
      kojo.壶虫着脱 = 3;
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (kojo.壶虫着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(
        `随着壶虫被抽离，透明的丝线牵连拉长，大股蜜液顺着穴口涌出打湿了腿根。`,
      );
      await era.printAndWait(
        `「别、别误会，流这么多才不是因为喜欢虫子……是心里一直想着魔王大人，身子才不听使唤的……」`,
      );
      await era.printAndWait(
        `${target_name}耳根通红，手忙脚乱地替自己找补，眼神却带着几分委屈瞄向你。`,
      );
      kojo.壶虫着脱 = 2;
    } else if (kojo.壶虫着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「呼……总算把这鬼东西弄出去了……」`);
      await era.printAndWait(
        `${target_name}长吐出一口浊气，双腿却仍带着过度刺激后的轻颤。`,
      );
      kojo.壶虫着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 12) {
    if (kojo.振动杖 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「这根震动杖马力挺足嘛……拿来消遣倒挺够劲！嗯啊……别停，再贴紧点♡」`,
        );
        await era.printAndWait(
          `${target_name}兴味盎然地盯着${player_name}手里的道具，爽快地分开腿配合着。`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「这是什么新花样……呀！震得也太猛了吧！魔王大人存心欺负人……嗯啊♡」`,
        );
        await era.printAndWait(
          `${target_name}被突如其来的强震惊得一缩，却仍顺从地任由${player_name}抵着腿间摆弄。`,
        );
      } else {
        await era.printAndWait(
          `「哼，自己没本事就搬道具救场？拿……拿开！别往那儿按！唔啊！」`,
        );
        await era.printAndWait(
          `无视${target_name}的冷嘲与喝斥，${player_name}将剧烈振动的杖头死死压在她股间。`,
        );
      }
      kojo.振动杖 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.振动杖 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「哈啊……这股震劲直往腰眼钻，光靠这根杖子就想让我认输？有种别松手，继续加码♡」`,
        );
        kojo.振动杖 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.振动杖 <= 3 || game.kojo.口上开关 == 2) &&
        !era_flag.assiplay
      ) {
        await era.printAndWait(
          `「其实不用这些道具……只要动手的是魔王大人，${sc()}照样招架不住的……嗯啊♡」`,
        );
        kojo.振动杖 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.振动杖 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔！别死抵着那一点不放……膝盖都要软了……啊！」`);
        kojo.振动杖 = 3;
      } else if (kojo.振动杖 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「拿开！这破东西震得人发麻……快停手！」`);
        kojo.振动杖 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 13 && era0(`tequip:${target}:13`)) {
    if (kojo.肛门虫 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「连后面都要塞虫子？这花样我还没试过，行啊，放进来瞧瞧它有多大本事♡」`,
        );
        await era.printAndWait(
          `${target_name}眼里闪过狡黠的兴味，干脆利落地掰开臀瓣迎了上去。`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「非得拿虫子塞进后面吗……魔王大人偶尔也太爱折腾人了……唔、里面在动！」`,
        );
        await era.printAndWait(
          `虽然明显有些紧张，${target_name}还是咬着唇，顺从地配合着${player_name}的动作。`,
        );
      } else {
        await era.printAndWait(
          `「什么？你想把那种脏虫子塞进后面？别碰我！滚开！唔啊！」`,
        );
        await era.printAndWait(
          `尽管${target_name}剧烈挣扎反抗，还是被死死按住腰身，强行塞入了肛门虫。`,
        );
        await era.printAndWait(
          `肠壁间骤然传来的蠕动感让${target_name}脸色煞白，骂声转眼碎成压不住的惊呼。`,
        );
      }
      kojo.肛门虫 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.肛门虫 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「哈啊……这小东西钻得倒挺懂事，专往痒处拱。比起某些光看不动手的家伙，它可勤快多了♡」`,
        );
        await era.printAndWait(
          `${target_name}沉迷在后庭传来的奇异快感里，手掌轻抚臀肉，朝${player_name}投去挑衅的笑。`,
        );
        kojo.肛门虫 = 6;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.肛门虫 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「又搬这东西来折腾${sc()}？行啊，反正后面早适应了，看是你先看腻，还是我先爽够♡」`,
        );
        await era.printAndWait(
          `${target_name}熟练地分开臀瓣，主动迎着肛门虫钻入体内。`,
        );
        kojo.肛门虫 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.肛门虫 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「唔啊……别笑话我，屁股自己咬得这么紧，全怪魔王大人平时调教得太刁钻……嗯啊♡」`,
        );
        await era.printAndWait(
          `${target_name}一边想替自己找回点面子，话音却频频被肠内蠕动逼出的喘息打断。`,
        );
        kojo.肛门虫 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.肛门虫 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「比起这种冰凉的虫子……${sc()}还是更想要魔王大人亲自来呀……唔、嗯啊♡」`,
        );
        await era.printAndWait(
          `后穴正承受着异物蠕动，${target_name}却仍断断续续地向你撒着小怨气。`,
        );
        kojo.肛门虫 = 4;
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.肛门虫 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「不……别往深处钻！屁股怎么发烫了……这不算数……啊！」`);
        await era.printAndWait(
          `后穴传来的异样麻痒让${target_name}紧锁眉头，强撑着嘴硬却漏出了断续的哼声。`,
        );
        kojo.肛门虫 = 3;
      } else if (kojo.肛门虫 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「住手！别把虫子往里面推！快扯出去……唔！」`);
        await era.printAndWait(
          `陌生的异物感与蠕动让${target_name}浑身绷紧，咬着牙发出压抑的惊怒低吼。`,
        );
        kojo.肛门虫 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 13 && era0(`tequip:${target}:13`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (kojo.肛门虫着脱 < 4 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「哟，这就抽走了？我还以为你打算让它多待一会儿呢。」`);
      await era.printAndWait(`${target_name}挑了挑眉，眼底透出几分意犹未尽。`);
      kojo.肛门虫着脱 = 4;
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (kojo.肛门虫着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「啊、等等……没事，就是突然空下来有点不习惯。」`);
      await era.printAndWait(
        `看着${player_name}把肛门虫取走，${target_name}耳根微红，欲言又止地抿紧了唇。`,
      );
      kojo.肛门虫着脱 = 3;
    } else if (
      era0(`abl:${target}:3`) >= 3 &&
      (kojo.肛门虫着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「唔……总算拿走了……」`);
      await era.printAndWait(
        `肛门虫拔出后${target_name}松了口气，可后穴隐隐泛起的空虚感却让她暗自心惊。`,
      );
      kojo.肛门虫着脱 = 2;
    } else if (kojo.肛门虫着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「呼……迟早跟你算清这笔账……」`);
      await era.printAndWait(
        `摆脱了折磨人的肛门虫，${target_name}大口喘着气，指尖仍带着余悸未消的颤抖。`,
      );
      kojo.肛门虫着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 19 && era0(`tequip:${target}:19`)) {
    if (kojo.肛珠 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「一串珠子？打算一颗颗往后面塞？这主意倒挺损的，来吧，我接招了♡」`,
        );
        await era.printAndWait(
          `${target_name}饶有兴致地打量着肛珠，主动分开臀瓣等着你的动作。`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「这一串全都要塞进去啊……魔王大人手下留情点，${sc()}配合就是了。」`);
        await era.printAndWait(
          `${target_name}虽然有些发怵，还是深吸一口气，顺从地配合起${player_name}的动作。`,
        );
      } else {
        await era.printAndWait(
          `「把一串珠子往屁股里捅？你的脑子里除了这些低俗把戏就没别的东西了吗……唔！」`,
        );
        await era.printAndWait(
          `${target_name}怒声挣扎，可再怎么反抗，那串肛珠还是被一颗颗硬塞进了后穴。`,
        );
      }
      kojo.肛珠 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.肛珠 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「哈啊……塞得满满当当的，每推一颗都像敲在开关上似的。等会儿抽出来的时候，别手软啊♡」`,
        );
        await era.printAndWait(
          `${target_name}发出勾人的喘息，腰身随珠子挤入的胀满感轻轻扭动。`,
        );
        kojo.肛珠 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.肛珠 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「又拿这串珠子来试探？行啊，干脆多塞两颗进来，省得待会儿不够过瘾♡」`,
        );
        await era.printAndWait(
          `${target_name}主动掰开臀瓣，一脸从容地迎合着${player_name}的动作。`,
        );
        kojo.肛珠 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.肛珠 <= 4 || game.kojo.口上开关 == 2) &&
        !era_flag.assiplay
      ) {
        await era.printAndWait(
          `「唔啊……区区一串珠子，才比不上魔王大人呢……别扯这么急，里面都被撑开了♡」`,
        );
        await era.printAndWait(
          `嘴上还在跟道具较劲，${target_name}扭动的腰肢与急促的喘息却早已藏不住快感。`,
        );
        kojo.肛珠 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.肛珠 <= 3 || game.kojo.口上开关 == 2) &&
        !era_flag.assiplay
      ) {
        await era.printAndWait(
          `「怎么老爱拿这些小道具折腾${sc()}呢……真是拿魔王大人没办法。」`,
        );
        await era.printAndWait(
          `${target_name}嘴上嘟囔着，身子却老老实实配合着${player_name}一颗颗推入。`,
        );
        kojo.肛珠 = 4;
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.肛珠 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「谁、谁有感觉了！只是撑得难受罢了……别瞎猜……唔啊！」`);
        await era.printAndWait(
          `${target_name}嘴上死不松口，可随着珠子挤过括约肌，扭动的腰身还是出卖了她的强撑。`,
        );
        kojo.肛珠 = 3;
      } else if (kojo.肛珠 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(
          `「就算用这种下作法子折辱${sc()}，你也别想让我低头……唔！」`,
        );
        await era.printAndWait(
          `哪怕${target_name}咬牙挣扎，冰凉的肛珠依然被一颗颗推进了体内。`,
        );
        kojo.肛珠 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 19 && era0(`tequip:${target}:19`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (kojo.肛珠着脱 < 4 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(
        `肛珠一颗接一颗被扯出，${target_name}仰起脖颈，发出压抑不住的颤音。`,
      );
      await era.printAndWait(`「哈啊……这下通道可是彻底润开了，接下来换个更像样的大家伙进来吧♡」`);
      await era.printAndWait(
        `${target_name}掌心轻抚微红的臀瓣，眼波流转地朝你抛去话茬。`,
      );
      kojo.肛珠着脱 = 4;
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (kojo.肛珠着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(
        `肛珠一颗接一颗被扯出，${target_name}咬着唇泄出一串细碎的呻吟。`,
      );
      await era.printAndWait(`「呼……果然冰冰凉凉的道具，还是比不上魔王大人亲自来得暖和。」`);
      await era.printAndWait(
        `${target_name}脸颊泛红地揉着后腰，小声吐出了心里话。`,
      );
      kojo.肛珠着脱 = 3;
    } else if (
      era0(`abl:${target}:3`) >= 3 &&
      (kojo.肛珠着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「唔……终于全扯出来了……」`);
      await era.printAndWait(
        `肛珠离体让${target_name}松了口气，可后穴残留的胀麻与空虚却怎么也散不去。`,
      );
      kojo.肛珠着脱 = 2;
    } else if (kojo.肛珠着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「呼……真是够折腾人的……」`);
      await era.printAndWait(
        `${target_name}吐出一口长气，缓缓松开攥得发白的指节。`,
      );
      kojo.肛珠着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 20) {
    if (kojo.正常位 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「总算熬到摘掉处女帽子这天了？别磨磨蹭蹭的，让我验验魔王大人的真本事吧♡」`,
          );
          await era.printAndWait(
            `${target_name}迫不及待地勾住${player_name}的脖颈，主动把身子贴了上来。`,
          );
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          era0(`abl:${target}:10`) >= 5 &&
          !era_flag.assiplay
        ) {
          await era.printAndWait(
            `「把第一次交到魔王大人手里，${sc()}可是盘算了好久，一点都没觉得吃亏。」`,
          );
          await era.printAndWait(
            `「都说头一回会疼，不过既然眼前看着的是你……」`,
          );
          await era.printAndWait(
            `「那点疼算什么，待会儿多亲我几口，就算抵账啦♡」`,
          );
          await era.printAndWait(
            `${target_name}弯起眼角露出狡黠又信任的笑，伸手轻轻搂住了${player_name}的脖颈。`,
          );
        } else if (has_body_gap(target, 20)) {
          await era.printAndWait(
            `「外头被你撩得浑身发软，${sc()}还以为自己能稳住阵脚……可真到了这一步，这里还是头一回呀，慢一点行不行！」`,
          );
          await era.printAndWait(
            `${target_name}平时的机灵劲儿彻底乱了章法，指尖紧紧攥住身下床单，眼角泛起一层强忍着的薄红。`,
          );
        } else {
          await era.printAndWait(
            `「滚开！谁准你拿走${sc()}的第一次！别压过来……唔、可恶！」`,
          );
          await era.printAndWait(
            `${target_name}惊怒地拼命推拒，却终究拗不过压下来的力气，在剧痛中咬破了下唇。`,
          );
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「来吧，面对面刚好能把你的表情看得一清二楚，让我瞧瞧你有多大本事♡」`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          if (era_flag.assiplay) {
            await era.printAndWait(
              `「既然魔王大人要在一旁看……那你就快点吧，别耽误工夫。」`,
            );
            await era.printAndWait(
              `${target_name}垂下眼睫遮住情绪，克制地接纳了${player_name}的进入。`,
            );
          } else {
            await era.printAndWait(`「这个姿势刚好能盯紧魔王大人的表情，省得你偷偷藏心思。」`);
            await era.printAndWait(`「贴这么近是有点难为情……但心里踏实得很♡」`);
            await era.printAndWait(
              `${target_name}脸颊泛红，眼角带着藏不住的笑意望向你。`,
            );
          }
        } else if (has_body_gap(target, 20)) {
          await era.printAndWait(
            `「明知道${sc()}身子早被你逗得没了力气，偏偏挑这时候面对面压上来……别凑这么近看我破防的样子呀！」`,
          );
          await era.printAndWait(
            `${target_name}咬着下唇偏过头去，腿根却在陌生的侵入感下止不住地发颤，半点平时伶牙俐齿的从容都装不住了。`,
          );
        } else {
          await era.printAndWait(
            `「放开！谁要跟你面对面干这种龌龊事！给我出去……唔啊！」`,
          );
          await era.printAndWait(
            `${target_name}怒目圆睁地抵着${player_name}的胸口挣扎，却仍拦不住滚烫的侵入，双腿在顶弄间止不住发颤。`,
          );
        }
      }
      kojo.正常位 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.正常位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「哈啊……这一下顶得够准！别放慢速度，照这个劲头继续撞上来♡」`,
            `「嗯啊……正面被你按着顶到最深处，连喘气的空档都不给……够狠的，我喜欢♡」`,
            `「想射在里面就直说呀，${sc()}里面早就咬紧等着收货了，别小气♡」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.printAndWait(
          `${target_name}大胆地迎着撞击挺起腰肢，眼波迷离地催促着更猛的抽送。`,
        );
        kojo.正常位 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.正常位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (era_flag.assiplay) {
          await era.printAndWait(
            `「唔……${player_name}你顶得太深了……停一下……嗯啊！」`,
          );
          await era.printAndWait(`（明明不是魔王大人……身子怎么还是乱了分寸……）`);
          await era.printAndWait(
            `${target_name}心里全念着魔王大人，身躯却被迫与${player_name}紧密相贴。`,
          );
        } else {
          await era.print(
            [
              `「哈啊……魔王大人今天怎么这么卖力，再这样顶下去，${sc()}连一句整话都凑不齐了♡」`,
              `「要是怀上魔王大人的孩子，那这辈子可就彻底绑定了……你敢不敢射在里面呀♡」`,
              `「这里早就只认魔王大人一个人了，别客气，把你的印记全留在最深处吧♡」`,
            ][rand_n(3)],
          ); // PRINTDATAL
          await era.print(
            [
              `${target_name}窝在心爱的魔王大人怀里，嘴上打趣着，吐出的却全是直白的情话。`,
              `与心上人紧密相拥，${target_name}眼角眉梢都是藏不住的笑意。`,
              `${target_name}双臂环住${player_name}的肩背，眉眼盈满爱意地迎合着每一次深入。`,
            ][rand_n(3)],
          ); // PRINTDATAL
        }
        kojo.正常位 = 5;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (kojo.正常位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「等、等等！怎么每次撞上来都这么发麻……别用这个角度顶……啊！」`,
            `「太深了！脑子都给你顶空了……别趁机占便宜……唔啊！」`,
            `「明明心里烦透了……身子怎么自己贴上去了……可恶……啊！」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.print(
          [
            `${target_name}两颊泛起藏不住的潮红，显然已从交合中尝到了甜头。`,
            `${target_name}咬着唇想把声音咽回去，脊背却随着深顶不受控制地弓了起来。`,
            `身体的反应彻底拆穿了${target_name}的嘴硬，断断续续的呻吟接连从唇边溢了出来。`,
          ][rand_n(3)],
        ); // PRINTDATAL
        kojo.正常位 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.正常位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「停手！再这么往里撞，声音都要变调了……别得意……唔啊！」`,
            `「太深了……往后退一点！你到底听没听见……啊！」`,
            `「别老盯着我的脸看！快停下来……唔！」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        kojo.正常位 = 3;
      } else if (kojo.正常位 <= 1 || game.kojo.口上开关 == 2) {
        await era.print(
          [
            `「放开${sc()}！仗着力气大强来算什么本事？给我拔出去！唔！」`,
            `「用这种下作手段占便宜很得意吗？混账……滚开！」`,
            `「别压这么死！这笔账我记定了……唔、可恶！」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.print(
          [
            `${target_name}咬牙切齿地喝骂，可撞击带来的剧烈晃动让尾音碎成了痛哼。`,
            `推拒无果的${target_name}气得眼圈发红，却死死咬着牙不肯掉下一滴泪。`,
            `即便${target_name}拼命扭身反抗，仍旧挣不脱被死死按住侵犯的处境。`,
          ][rand_n(3)],
        ); // PRINTDATAL
        kojo.正常位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 21) {
    if (kojo.背后位 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「头一回就挑从背后下手？看不见你的脸反倒更刺激，行啊，别客气，一口气顶进来吧♡」`,
          );
          await era.printAndWait(
            `${target_name}跃跃欲试地塌下腰，主动掰开臀瓣，指尖抓紧床单等着那记贯穿。`,
          );
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          era0(`abl:${target}:10`) >= 5 &&
          !era_flag.assiplay
        ) {
          await era.printAndWait(
            `${maybe_opener('shoulder', target, 0.15)}「第一次还要${sc()}背对着你呀……魔王大人可真会挑刁钻姿势，不过既然是你，我都认了。」`,
          );
          await era.printAndWait(
            `「看不见你的脸心里怪没底的……听说头一回会疼，你待会儿可得轻点儿。」`,
          );
          await era.printAndWait(
            `「只要身后靠着的是魔王大人，就算疼一下，我也心甘情愿♡」`,
          );
          await era.printAndWait(
            `${target_name}回头露出信任的笑，脸颊泛红地分开臀瓣，乖乖迎上背后的压迫。`,
          );
        } else if (has_body_gap(target, 21)) {
          await era.printAndWait(
            `「别处都还没缓过劲来，你就把${sc()}按趴下从后面来……看不见你的表情心里更没底了，第一次别这么急行不行！」`,
          );
          await era.printAndWait(
            `${target_name}撑着床面的双臂打颤，回头想放句狠话，出口却只剩压不住的慌乱。`,
          );
        } else {
          await era.printAndWait(
            `「按着人从背后偷袭？连正面看我的胆子都没有吗！滚开……别碰${sc()}的第一次！啊！」`,
          );
          await era.printAndWait(
            `${target_name}双手死死抠住床单拼命挣扎，却仍抵不过身后的蛮力，只得在剧痛中咬紧牙关。`,
          );
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「从后面来最容易顶到要害了，你倒是挺会挑省力又讨巧的招式，快进来吧♡」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          if (era_flag.assiplay) {
            await era.printAndWait(`「背对着来吗……也好，省得大眼瞪小眼。开始吧。」`);
            await era.printAndWait(
              `（反正看不见脸……就先当成是魔王大人好了……）`,
            );
            await era.printAndWait(
              `${target_name}垂下眼睫遮住神色，双手抓紧床单，顺从地承受着${player_name}从身后的贯入。`,
            );
          } else {
            await era.printAndWait(`「这个姿势看不见魔王大人的脸，总觉得有点吃亏呢……」`);
            await era.printAndWait(
              `「不过从后面顶得特别深……偶尔换换口味也挺不错♡」`,
            );
            await era.printAndWait(
              `${target_name}脸颊泛红，回头冲你狡黠一笑，顺着身后的撞击溢出轻喘。`,
            );
          }
        } else if (has_body_gap(target, 21)) {
          await era.printAndWait(
            `「连撑起身的劲儿都被你折腾光了，还要${sc()}翘着腰从背后挨欺负……你是不是专挑我最没辙的姿势下手呀！」`,
          );
          await era.printAndWait(
            `${target_name}把脸半埋进臂弯里，发软的腰肢在背后贴近时猛地一缩，半句硬话也接不下去。`,
          );
        } else {
          await era.printAndWait(
            `「像畜生一样把人按趴下，你的手段真是越来越下作了！给我滚开……唔啊！」`,
          );
          await era.printAndWait(
            `${target_name}惊怒地蹬着腿反抗，却被死死按住腰臀强行贯入，双腿在剧烈撞击下止不住打颤。`,
          );
        }
      }
      kojo.背后位 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.背后位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「哈啊……从背后撞进来就是够深够狠！别收力，照着那个点继续往死里顶♡」`,
            `「嗯啊……按着腰这么猛冲，手臂都快撑不住了……怎么，这点力气就想把我撞服？还差得远呢♡」`,
            `「屁股都被你拍红了，干脆一鼓作气全射在最深处吧，别留着过夜♡」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.printAndWait(
          `${target_name}主动翘高臀部迎合着身后的猛烈抽送，臀肉在一次次拍击下泛起诱人的红潮。`,
        );
        kojo.背后位 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.背后位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (era_flag.assiplay) {
          await era.printAndWait(
            `「唔……从后面顶得太重了……${player_name}，慢点……嗯啊！」`,
          );
          await era.printAndWait(
            `（背后的人不是魔王大人……${sc()}不能就这么顺着他……）`,
          );
          await era.printAndWait(
            `${target_name}脑子里反复念着魔王大人，身躯却在${player_name}的撞击下不由自主地泄出呜咽。`,
          );
        } else {
          await era.print(
            [
              `「呀……看不见你什么时候发力，每次猛顶上来都吓我一跳……魔王大人真够坏的♡」`,
              `「从背后顶这么深，是打算一口气把${sc()}灌满吗？要真想要孩子，那就射进来呀♡」`,
              `「每次撞上来都专挑最敏感的地方……魔王大人早就把${sc()}摸透了对不对？嗯啊♡」`,
            ][rand_n(3)],
          ); // PRINTDATAL
          await era.print(
            [
              `${target_name}伏在榻上承受着魔王大人从身后的拥抱与深顶，嘴上嗔怪着，喘息却甜腻得藏不住。`,
              `被心上人牢牢扣住腰身贯入，${target_name}眼角泛红，回头露出了满足又狡黠的笑。`,
              `${target_name}双手抓紧床单，随着身后一下深过一下的顶弄，断断续续地诉说着爱意。`,
            ][rand_n(3)],
          ); // PRINTDATAL
        }
        kojo.背后位 = 5;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (kojo.背后位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「喂、看不见后面你别乱加力！这一下顶得腰都麻了……别再撞那儿……啊！」`,
            `「太深了！这么趴着根本没法躲……别得意，才不是舒服……唔啊！」`,
            `「像小动物一样翘着屁股已经够丢人了，别再往里顶了……声音都要……啊！」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.print(
          [
            `${target_name}脸上漫起藏不住的嫣红，咬紧下唇却拦不住腿间越来越湿的动静。`,
            `${target_name}双手紧攥床单拼命克制，脊背却随着身后的顶撞一次次弓起。`,
            `身体的快感早已拆穿了${target_name}的强撑，压抑不住的呻吟顺着喘息漏了出来。`,
          ][rand_n(3)],
        ); // PRINTDATAL
        kojo.背后位 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.背后位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「别老往同一个地方死撞！再这样动下去……膝盖要撑不住了……唔！」`,
            `「太深了……停一下！你到底有没有在听人说话……啊！」`,
            `「这种姿势羞耻死了……快点给我退出来……唔啊！」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        kojo.背后位 = 3;
      } else if (kojo.背后位 <= 1 || game.kojo.口上开关 == 2) {
        await era.print(
          [
            `「放开${sc()}！只敢躲在背后按着人欺负，你也就这点出息了！拔出去！唔！」`,
            `「把人按趴下强来很有成就感吗？混账……趁早给我滚开！」`,
            `「别抓着腰不放！这笔账我绝不会算了……唔、可恶！」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.print(
          [
            `被从身后连根顶入的剧痛让${target_name}闷哼出声，耳根气得通红。`,
            `${target_name}双手抠紧床单死撑着不肯认输，额角渗出冷汗却仍旧紧咬牙关。`,
            `哪怕${target_name}拼命挣动腰臀，还是挣不脱身后死死按住她的双掌。`,
          ][rand_n(3)],
        ); // PRINTDATAL
        kojo.背后位 = 2;
      }
      return 0;
    }
  }
  if (era_flag.selectcom == 22) {
    if (kojo.对面座位 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「面对面坐进怀里，连呼吸都躲不开，魔王大人这步棋下得够狠啊。行吧，既然第一次非得交出去，那你可得拿真本事来换，可别敷衍了事♡」`,
          );
          await era.printAndWait(
            `${target_name}眉梢一挑，干脆利落地勾住${player_name}的脖颈，主动贴近胸口，眼底满是跃跃欲试的狡黠。`,
          );
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          era0(`abl:${target}:10`) >= 5 &&
          !era_flag.assiplay
        ) {
          await era.printAndWait(
            `「挑这种面对面的姿势，分明是想把${sc()}出糗的表情看得一清二楚吧？算了，第一次交给魔王大人，${sc()}认栽就是了。」`,
          );
          await era.printAndWait(
            `「都说头一回会很痛，你手底下可得有点分寸，要是把你最机灵的军师弄哭了，这笔账${sc()}可记着呢。」`,
          );
          await era.printAndWait(
            `「不过……只要抱着${sc()}的人是你，痛完之后大概也没什么好怕的。」`,
          );
          await era.printAndWait(
            `${target_name}嘴上仍不肯饶人，双臂却信任地环上${player_name}的脖颈，缓缓沉下了腰。`,
          );
        } else {
          await era.printAndWait(
            `「面对面按在腿上算什么招数？放手！第一次居然要栽在你手里，你少做梦了……唔、别往上顶！」`,
          );
          await era.printAndWait(
            `${target_name}死死抵着${player_name}的肩头想挣脱，嘴上还在冷言顶撞，可腰身被牢牢扣住往下按落，强撑的镇定很快被痛楚与闯入感撕开缺口。`,
          );
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「贴这么近，是怕${sc()}趁机溜走，还是想近距离看${sc()}失态？行啊，那你也别指望自己能全身而退，快进来吧♡」`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          if (era_flag.assiplay) {
            await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「既然是魔王大人交代的差事，${sc()}配合就是了……不过你别凑这么近盯着看。」`);
            await era.printAndWait(
              `${target_name}侧过脸避开近在咫尺的呼吸，睫毛垂落遮住眼底的算计与别扭，硬着头皮迎合了${player_name}的进入。`,
            );
          } else {
            await era.printAndWait(
              `「面对面坐着虽然没地方藏脸，不过反过来，魔王大人脸上那点得意劲儿也全被${sc()}看光了。」`,
            );
            await era.printAndWait(`「算起来倒也不算吃亏……抱紧点吧♡」`);
            await era.printAndWait(
              `${target_name}脸颊泛红却仍带着几分促狭笑意，指尖顺势扣紧了${player_name}的肩背。`,
            );
          }
        } else {
          await era.printAndWait(
            `「松手！把我架在腿上是想炫耀力气大吗？别拿那种眼神看${sc()}……唔，滚开！」`,
          );
          await era.printAndWait(
            `${target_name}咬紧牙关用力推搡，可双腿悬空使不上劲，只能眼睁睁看着自己被${player_name}稳稳按着坐了下去。`,
          );
        }
      }
      kojo.对面座位 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.对面座位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「哈啊，这角度顶得够准啊……怎么，这就想让${sc()}求饶？再深一点，这点程度还不够本呢♡」`,
            `「贴着胸口往里撞，连心跳都乱成一团了……别光顾着笑，快点动啊，省下的力气${sc()}可要加倍讨回来的♡」`,
            `「眼睛一直盯着${sc()}看，心里打什么算盘以为${sc()}猜不到？想射在里面就直说，只要你能把${sc()}弄服气♡」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.printAndWait(
          `${target_name}双臂勾着脖颈主动摇晃腰臀，每一下沉落都精准迎合由下往上的顶弄，嘴角挂着挑衅又迷乱的笑意。`,
        );
        kojo.对面座位 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.对面座位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (era_flag.assiplay) {
          await era.printAndWait(
            `「唔、慢点……${player_name}，别顶那么深……哈啊，真是的，怎么连呼吸都稳不住了……」`,
          );
          await era.printAndWait(`（明明抱着的不是魔王大人，${sc()}怎么还会被搅得心神发乱……）`);
          await era.printAndWait(
            `${target_name}把脸埋在${player_name}颈侧不肯对视，心里满是魔王大人的影子，腰肢却仍随着由下往上的起伏不住发软。`,
          );
        } else {
          await era.print(
            [
              `「哈啊……魔王大人也太会挑地方顶了，存心让${sc()}说不出完整的话吧？别停，再抱紧点♡」`,
              `「贴得这么近，连你呼吸急了都听得一清二楚……要是真想要，射在里面也没关系，反正是你的地盘♡」`,
              `「明知道${sc()}最受不了这种眼神，还偏偏面对面顶进来……魔王大人真是坏透了，快点给我个痛快吧♡」`,
            ][rand_n(3)],
          ); // PRINTDATAL
          await era.print(
            [
              `${target_name}红着耳根把额头抵在${player_name}肩窝，嘴上还在小声打趣，脚背却早已在连绵的顶弄里绷得笔直。`,
              `面对面相拥着承接一次次深嵌，${target_name}眼底盛满藏不住的欢喜与狡黠，主动贴合着胸口晃动腰身。`,
              `${target_name}在急促的喘息间时不时抬眼瞟向${player_name}，每次对上目光都忍不住勾起唇角，任由热流把理智冲散。`,
            ][rand_n(3)],
          ); // PRINTDATAL
        }
        kojo.对面座位 = 5;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (kojo.对面座位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「喂、等一下……你故意往那个地方顶的吧？唔！别乱动，${sc()}话还没说完……啊！」`,
            `「靠这么近看什么看……才不是舒服，是这姿势太深了……唔、脚都要发软了，快停下！」`,
            `「明明打定主意不吭声的……你怎么偏挑这种躲不开的姿势……哈啊，别再往上撞了！」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.print(
          [
            `${target_name}脸颊烧得通红，原本利落的辩驳全碎成了气音，却还死撑着不肯承认自己正被快感牵着走。`,
            `随着体重压下带来的深嵌，${target_name}咬紧下唇极力压制呻吟，眼底满是清醒又无计可施的慌乱。`,
            `${target_name}抓紧${player_name}的肩膀想稳住身形，可腰臀却不受控制地顺着抽送轻颤，漏出藏不住的娇喘。`,
          ][rand_n(3)],
        ); // PRINTDATAL
        kojo.对面座位 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.对面座位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「别顶了……这姿势根本没法借力，你分明是趁人之危……唔、快停手！」`,
            `「太深了！你是算准了${sc()}躲不开才这么干的吧……啊、别再往上捅了！」`,
            `「放开腰！这样面对面被顶来顶去，连脑子都要转不动了……唔嗯！」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        kojo.对面座位 = 3;
      } else if (kojo.对面座位 <= 1 || game.kojo.口上开关 == 2) {
        await era.print(
          [
            `「放开${sc()}！仗着把人架在腿上就得意忘形了？有本事松手单挑……唔、拔出去！」`,
            `「贴这么近是想看${sc()}求饶？省省吧，这点手段还不够让${sc()}服软……啊、混账！」`,
            `「别往里顶了！你这算盘打得倒精，可惜${sc()}绝不会顺你的意……唔！」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.print(
          [
            `${target_name}瞪圆了眼睛冷言反唇，可每一次被按着沉腰都让尾音发颤，气势硬生生被撞碎了大半。`,
            `${target_name}死死抓着${player_name}的手臂想往外撑，耳根却早已羞恼得通红，只剩急促的喘息泄露窘迫。`,
            `尽管${target_name}嘴上寸步不让，双腿却在连番顶弄下渐渐发软，连挣扎的劲头都弱了下来。`,
          ][rand_n(3)],
        ); // PRINTDATAL
        kojo.对面座位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 23) {
    if (kojo.背面座位 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「从背后抱进怀里，两只手还能顺便占尽便宜，魔王大人这笔买卖算得够精啊。行吧，第一次就照你说的来，可别让我失望♡」`,
          );
          await era.printAndWait(
            `${target_name}轻笑一声，毫不怯场地靠进${player_name}怀里，甚至主动配合着分开了双腿。`,
          );
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          era0(`abl:${target}:10`) >= 5 &&
          !era_flag.assiplay
        ) {
          await era.printAndWait(
            `「背靠着你，连你此刻是什么表情都看不到，真狡猾啊魔王大人……算了，既然是第一次，把后背交给你也没什么不放心的。」`,
          );
          await era.printAndWait(
            `「双腿被架成这样实在有点羞人，你可得轻点来，要是疼得太厉害，${sc()}回头可要找机会报复的。」`,
          );
          await era.printAndWait(
            `「好了，别磨蹭了……抱着${sc()}进来吧。」`,
          );
          await era.printAndWait(
            `${target_name}耳尖发烫，却还是顺从地把重心靠进${player_name}胸前，屏息迎接着由下往上的进入。`,
          );
        } else {
          await era.printAndWait(
            `「从后面把人架起来算什么本事？连脸都不敢面对面看吗！松手，第一次休想就这么被你糊弄过去……唔！」`,
          );
          await era.printAndWait(
            `${target_name}奋力扭身想挣开背后的钳制，可双腿被向两侧架开，根本无处借力，只能咬牙承受着强硬的贯入。`,
          );
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「从背后圈着腰，进得有多深连手都摸得出来呢。怎么，还不快动？等着${sc()}亲自教你吗♡」`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          if (era_flag.assiplay) {
            await era.printAndWait(
              `「既然是魔王大人的吩咐，${sc()}照办就是……从后面来倒也好，省得大眼瞪小眼。」`,
            );
            await era.printAndWait(
              `（看不见脸的话，闭上眼睛就当背后是魔王大人好了……）`,
            );
            await era.printAndWait(
              `${target_name}暗自吐出一口气，垂下眼帘压住心头的不自在，背靠着${player_name}配合地松开了腰身。`,
            );
          } else {
            await era.printAndWait(`「背靠在魔王大人怀里倒是挺稳当，就是你这两只手未免太不老实了点。」`);
            await era.printAndWait(
              `${maybe_opener('cheek', target, 0.15)}「不过这角度确实进得特别深……行吧，今天随你折腾♡」`,
            );
            await era.printAndWait(
              `${target_name}偏头轻睨了${player_name}一眼，眼底带着默契的笑意，主动向后贴紧了怀抱。`,
            );
          }
        } else {
          await era.printAndWait(
            `「别从后面勒着${sc()}！把腿扳这么开，你倒是会挑省力的姿势……松手，别碰！」`,
          );
          await era.printAndWait(
            `${target_name}反手去掰腰间的手臂，嘴上冷嘲不断，却还是敌不过背后的压制，被强行按着吞了进去。`,
          );
        }
      }
      kojo.背面座位 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.背面座位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「哈啊，从后面顶进来果然深得离谱……手别光扶着腰啊，上面也一起照顾到才算公平♡」`,
            `「双腿敞得这么开，连进出都看得一清二楚，魔王大人就爱看这种场面吧？行啊，那你也给我用力点♡」`,
            `「后背贴着你滚烫的胸口，底下又被顶得直发麻……别藏着掖着了，想射在里面就尽管来，${sc()}全接着♡」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.printAndWait(
          `${target_name}后脑勺轻抵在${player_name}肩窝，腰臀熟练地配合着由下往上的抽送，偏头吐气时满是挑逗的得意。`,
        );
        kojo.背面座位 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.背面座位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (era_flag.assiplay) {
          await era.printAndWait(
            `「唔、从后面顶得太深了……${player_name}，稍微慢一点……哈啊！」`,
          );
          await era.printAndWait(
            `（明明不是魔王大人，这副身子怎么这么不争气，连脑子都快被顶乱了……）`,
          );
          await era.printAndWait(
            `${target_name}死死闭着眼把注意力锁在魔王大人身上，脊背却随着${player_name}的抽送一阵阵发紧。`,
          );
        } else {
          await era.print(
            [
              `「哈啊……一边从背后揉着身子一边往上顶，魔王大人你分明是故意让${sc()}分心吧？别停，再深点♡」`,
              `「靠在你怀里连站都不用自己站，结果反倒被顶得更狠了……要是真射进来，${sc()}可要赖你一辈子的♡」`,
              `「手和底下一起欺负人，哪有你这么不讲理的……算了，反正是魔王大人，想要多少都给你♡」`,
            ][rand_n(3)],
          ); // PRINTDATAL
          await era.print(
            [
              `${target_name}仰起脖颈靠在${player_name}肩头，嘴里还断断续续地嗔怪着，身子却早已软绵绵地贴紧了怀抱。`,
              `在背后环抱与由下往上的深嵌中，${target_name}眼角染上暖意与绯红，默契地随着冲撞调整着呼吸。`,
              `${target_name}反手勾住${player_name}的颈项，一边轻喘一边低声打趣，眉眼间满是对共犯般的亲昵与纵容。`,
            ][rand_n(3)],
          ); // PRINTDATAL
        }
        kojo.背面座位 = 5;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (kojo.背面座位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「喂、手别乱摸！上面下面一起动，你是存心让${sc()}顾头不顾尾吧……唔、啊！」`,
            `「太深了……这姿势根本收不住腰，再顶下去……才没有求你，就是让你慢点……哈啊！」`,
            `「双腿被架成这样全露出来了……你少得意，${sc()}只是暂时没力气反驳而已……唔嗯！」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.print(
          [
            `${target_name}脸颊泛起藏不住的红晕，想用机灵话扳回一城，却在接连的顶弄中语不成句。`,
            `后背紧贴着怀抱无处退让，${target_name}咬紧下唇试图按住喉间的呻吟，脊背却不受控制地弓了起来。`,
            `${target_name}原本绷紧的肩膀在反复冲撞中松垮下来，连带着原本犀利的眼神也蒙上了一层慌乱的水汽。`,
          ][rand_n(3)],
        ); // PRINTDATAL
        kojo.背面座位 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.背面座位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「别靠这么紧！背后热得让人发慌，底下还一个劲儿往上顶……唔、停下！」`,
            `「太深了……这姿势到底是谁想出来的，根本躲都躲不开……啊、别再动了！」`,
            `「把手拿开！一边乱摸一边顶弄，你这是耍无赖……唔嗯！」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        kojo.背面座位 = 3;
      } else if (kojo.背面座位 <= 1 || game.kojo.口上开关 == 2) {
        await era.print(
          [
            `「放开${sc()}！从背后按着人算什么英雄好汉？有种放我下来好好算账……唔、拔出去！」`,
            `「架着腿看人出丑很有成就感吗？混账……别碰腰，滚开！」`,
            `「再往里顶试试看！你以为这样就能让${sc()}低头？做梦……唔啊！」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.print(
          [
            `${target_name}气得直喘粗气，回头狠瞪的架势却因为身子不断上下颠簸而显得有些狼狈。`,
            `挣扎了半天发现完全脱不开身，${target_name}懊恼地咬紧牙关，耳根在连番顶弄下烧得发烫。`,
            `${target_name}嘴上仍在冷声斥骂，可紧绷的腿根早已发颤，连反手推拒的力气都在一点点流失。`,
          ][rand_n(3)],
        ); // PRINTDATAL
        kojo.背面座位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 26) {
    if (kojo.正常位肛交 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「正面看着脸还要往后面来？魔王大人的兴致真是越来越刁钻了。行啊，既然没试过，今天就陪你开个新局，可别弄得太敷衍♡」`,
        );
        await era.printAndWait(
          `尽管是头一回用这种姿势承受后庭的进入，${target_name}仍从容地勾起唇角，主动放松身子配合着${player_name}。`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        if (era_flag.assiplay) {
          await era.printAndWait(
            `「后面也要用吗……既然是命令，${sc()}不会推脱，不过你能不能别一直盯着${sc()}的脸看？唔……」`,
          );
          await era.printAndWait(
            `（这是魔王大人安排的，忍一忍就过去了，可不能在旁人面前丢了脸面……）`,
          );
          await era.printAndWait(
            `${target_name}偏开脸颊压下心头的羞窘，心里想着魔王大人，硬是配合着${player_name}慢慢放松了紧绷的腰臀。`,
          );
        } else {
          await era.printAndWait(
            `「正面盯着${sc()}还要欺负后面，魔王大人这恶趣味真是没救了……算了，谁让${sc()}早就归你管了，慢点进来吧♡」`,
          );
          await era.printAndWait(
            `仰躺着承受后庭被一点点撑开的胀痛，${target_name}虽忍不住皱眉吸气，眼神却仍亮晶晶地配合着${player_name}的动作。`,
          );
        }
      } else if (has_body_gap(target, 26)) {
        await era.printAndWait(
          `「前面才刚被你折腾得腿发软，你居然真敢对着${sc()}从没用过的后面硬闯？快退回去，那里根本进不去！」`,
        );
        await era.printAndWait(
          `${target_name}脸色一下子褪了从容，双手抵着${player_name}的小腹急急推拒，可发软的腰臀怎么也躲不开那股逼近的压迫。`,
        );
      } else {
        await era.printAndWait(
          `「等等，你往哪儿按呢？用后面做？你脑子坏掉了还是纯粹变态！快滚开……唔、痛死了！」`,
        );
        await era.printAndWait(
          `${target_name}惊怒交加地拼命踢打推拒，却被牢牢压住双腿动弹不得，只能咬牙忍受着后庭被强行撑开的剧痛。`,
        );
      }
      kojo.正常位肛交 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.正常位肛交 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「哈啊，后面被填得这么满，比前面还让人上头呢……怎么，看呆了？快点用力啊，别让${sc()}白等♡」`,
            `「正面看着脸被捅进后穴，魔王大人是不是特别有成就感？行啊，那就再狠一点，看今天谁先撑不住♡」`,
            `「用屁股都能爽成这样，说出去怕是要被笑话吧……管他呢，快点动，这笔快感账${sc()}要讨个痛快♡」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.printAndWait(
          `后庭传来的强烈刺激让${target_name}眼尾泛红，却仍带着几分挑衅的笑意，指尖扣紧床单主动迎合着每一次冲撞。`,
        );
        kojo.正常位肛交 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.正常位肛交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「就这么喜欢欺负后面？也对，这儿紧得很，魔王大人肯定舍不得放手……唔、轻点撞♡」`,
            `「别光顾着往深处捅啊，稍微照顾点${sc()}的步调……哈啊，胀得整个小腹都在发麻♡」`,
            `「慢点慢点，太深了……你这是打算一口气把${sc()}拆吃入腹吗？唔嗯♡」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.printAndWait(
          `虽是承受着后庭的抽插，${target_name}仍游刃有余地扭动腰身回应，在胀满感里溢出一声声轻喘。`,
        );
        kojo.正常位肛交 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.正常位肛交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (era_flag.assiplay) {
          await era.printAndWait(
            `「唔、停一下……后面这么顶会受不住的……哈啊，别再往里撞了！」`,
          );
          await era.printAndWait(`（不行，这又不是魔王大人，怎么连后穴都开始自己迎合起来了……）`);
          await era.printAndWait(
            `后庭涌上的灼热快感让${target_name}脚趾蜷紧，只得死死咬住牙关，在心里念着魔王大人勉强稳住神智。`,
          );
        } else {
          await era.print(
            [
              `「哈啊……不行了，后面被你磨得太舒服，原本想好的俏皮话全忘光了……魔王大人真讨厌♡」`,
              `「也就只有对着你，${sc()}才肯把这种地方也交出来……唔、别盯着看，再快一点吧♡」`,
              `「连后面都想要你的东西填满，${sc()}是不是变得太贪心了？都怪魔王大人惯出来的♡」`,
            ][rand_n(3)],
          ); // PRINTDATAL
          await era.print(
            [
              `来自后庭的强烈快感冲乱了${target_name}一贯清晰的思路，向来伶俐的嘴也只剩断断续续的轻喘。`,
              `${target_name}仰躺在榻上被顶得眼眶发润，嘴上小声讨饶，双腿却反倒把${player_name}的腰勾得更紧。`,
              `${target_name}原本还想好好反撩几句，可接连不断的深顶让思绪彻底发散，只顾着顺从本能迎合起来。`,
            ][rand_n(3)],
          ); // PRINTDATAL
        }
        kojo.正常位肛交 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.正常位肛交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (era_flag.assiplay) {
          await era.printAndWait(`「唔、嗯……别那么粗鲁……哈啊，快点结束吧……」`);
          await era.printAndWait(`（这副身子是替魔王大人办事的，忍过去就行了……）`);
          await era.printAndWait(
            `${target_name}紧闭双眼不再看${player_name}，克制着不适与羞耻，安静地承受着后庭的进出。`,
          );
        } else {
          await era.print(
            [
              `「魔王大人就这么中意后面？行吧，只要你别太没轻重，${sc()}陪你练顺手就是了……唔嗯♡」`,
              `「仰躺着被用这种地方，说不害羞肯定是骗人的……不过看你这么起劲，${sc()}就大发慈悲纵容你一回吧♡」`,
              `「连这儿都肯要，魔王大人的胃口还真是不挑呢……慢点动，${sc()}会配合你的♡」`,
            ][rand_n(3)],
          ); // PRINTDATAL
          await era.print(
            [
              `${target_name}强忍着后庭的异样胀感，还不忘抬眼观察${player_name}的神色，暗自调整着腰身的角度。`,
              `尽管呼吸已经发乱，${target_name}仍努力松开紧绷的身子，想让${player_name}在这一局里尽兴。`,
              `${target_name}一边轻喘一边小声提醒着深浅，眉眼间带着只有对亲近之人才会流露的体贴与狡黠。`,
            ][rand_n(3)],
          ); // PRINTDATAL
        }
        kojo.正常位肛交 = 4;
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.正常位肛交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「等、等一下……后面怎么又涨又麻的，这感觉不对劲……唔、别再往里顶了！」`,
            `「别一直盯着${sc()}的脸看！用屁股做这种事已经够离谱了……哈啊，太深了，快停手！」`,
            `「喂，放开腿……再这样撞下去，${sc()}都要分不清痛还是痒了……唔啊！」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        kojo.正常位肛交 = 3;
      } else if (kojo.正常位肛交 <= 1 || game.kojo.口上开关 == 2) {
        await era.print(
          [
            `「放开！专挑后面下手的变态，你脑子里装的都是什么东西……唔、痛死了！」`,
            `「拔出去！你听不懂人话吗？那里本来就不是干这个用的……啊、混账！」`,
            `「停下！再硬挤要撕裂了……别拿那种眼神俯视${sc()}，滚开！」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.print(
          [
            `双腿被高高架起由正面硬生生贯入后庭，${target_name}疼得倒抽冷气，嘴上仍不肯服软地咬牙怒骂。`,
            `仰躺着承受括约肌被强行撑开的钝痛，${target_name}眼角被逼出几分湿意，却硬是瞪着${player_name}不肯移开。`,
            `在正面相对的压迫下，${target_name}拼命推拒着胸口，可力气终究敌不过对方，只能发出压抑的痛哼。`,
          ][rand_n(3)],
        ); // PRINTDATAL
        kojo.正常位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 27) {
    if (kojo.背后位肛交 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「让我趴着从后面来？看不见你的表情倒挺让人手痒的，不过这姿势进得最深吧？行，那就试试看你的本事♡」`,
        );
        await era.printAndWait(
          `哪怕是第一次用背后位承接后庭的贯入，${target_name}也丝毫不见怯意，干脆地伏低身子抬高了腰臀。`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        if (era_flag.assiplay) {
          await era.printAndWait(
            `「用这姿势进后面还是头一回……罢了，既然躲不掉，你就干脆点，别磨磨蹭蹭的。唔……」`,
          );
          await era.printAndWait(
            `（趴着正好看不见对方的脸，把身后的人当成魔王大人，心里还能好受些……）`,
          );
          await era.printAndWait(
            `${target_name}把下巴搁在交叠的手臂上，强压下局促，顺从地配合着${player_name}的动作。`,
          );
        } else {
          await era.printAndWait(
            `「看不到魔王大人的脸，总觉得你会在背后使坏呢……不过既然你想试，${sc()}就陪你胡闹这一回，下手轻点啊♡」`,
          );
          await era.printAndWait(
            `${target_name}回头冲${player_name}眨了眨眼，虽有些紧张，还是乖乖伏低身子迎接着后庭的进入。`,
          );
        }
      } else if (has_body_gap(target, 27)) {
        await era.printAndWait(
          `「别处的麻意还没散呢，你倒好，直接把${sc()}按着往身后顶？这种地方怎么可能随随便便就让进来，快停手！」`,
        );
        await era.printAndWait(
          `${target_name}抓紧床单回头怒瞪，可尾音一颤，原本利落的反唇相讥顿时泄了大半气势。`,
        );
      } else {
        await era.printAndWait(
          `「把我按趴下是想干什么？等一下、你对准哪儿呢！变态，少碰后面……唔、痛！」`,
        );
        await era.printAndWait(
          `${target_name}惊怒地挣扎着想爬起来，腰胯却被${player_name}死死按住，只能咬牙承受着身后的强硬闯入。`,
        );
      }
      kojo.背后位肛交 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「哈啊，从背后把后面撑得这么满，力道真够凶的……别收着了，再狠点撞进来，${sc()}受得住♡」`,
            `「趴着挨顶虽然没法还手，可这快感真是要命……怎么，魔王大人累了吗？不够本的话${sc()}可不放人♡」`,
            `「光靠后面就快把我顶上天了，你这张牌打得可真准……再快点，把里面全填满吧♡」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.printAndWait(
          `伏在榻上承受着身后连绵的撞击，${target_name}十指深深抠进褥子，腰臀却主动往后迎合，连喘息都带着钩子。`,
        );
        kojo.背后位肛交 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.背后位肛交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「趴着被往后穴最深处一下下顶，魔王大人还真是偏爱这口呢……唔、轻点，别撞太急♡」`,
            `「从后面扶着臀瓣这么用力，是生怕${sc()}跑了吗？放心，爽成这样谁舍得走……哈啊♡」`,
            `「太深了，直肠里都要被你顶麻了……稍微缓半拍行不行？唔嗯♡」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.printAndWait(
          `即便被按着后庭不断抽送，${target_name}仍顺着冲撞扭动腰肢，漏出一串又酥又撩的闷哼。`,
        );
        kojo.背后位肛交 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (era_flag.assiplay) {
          await era.printAndWait(
            `「唔、从后面这么顶太凶了……${player_name}，停一下……不行，里面又酸又烫的……」`,
          );
          await era.printAndWait(`（明明不是魔王大人，身子却自己软成了这样，真丢人……）`);
          await era.printAndWait(
            `后庭传来的密集快感让${target_name}耳根通红，只能死死咬住手背，在心里念着魔王大人苦撑。`,
          );
        } else {
          await era.print(
            [
              `「哈啊……从背后撞得这么狠，连脑子都被你顶散了……魔王大人，稍微给${sc()}留口气行不行♡」`,
              `「翘着屁股被你一口气顶到底，丢人归丢人，可谁让对手是魔王大人呢……再深一点吧♡」`,
              `「后面也要，热腾腾的也想要……完了，${sc()}在你面前真是越来越没出息了♡」`,
            ][rand_n(3)],
          ); // PRINTDATAL
          await era.print(
            [
              `高抬的腰臀随着背后猛烈的撞击不住轻颤，${target_name}彻底没了平日的从容，只剩断断续续的轻吟。`,
              `${target_name}趴伏在榻上被顶得眼前发白，嘴上小声讨饶，臀瓣却本能地往后贴紧了${player_name}。`,
              `原本还想趁机调侃${player_name}几句，可后穴源源不断的快感让${target_name}早就把台词抛到了九霄云外。`,
            ][rand_n(3)],
          ); // PRINTDATAL
        }
        kojo.背后位肛交 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.背后位肛交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (era_flag.assiplay) {
          await era.printAndWait(`「唔、嗯……轻一点……哈啊……」`);
          await era.printAndWait(`（都是为了替魔王大人分忧，别去管身后是谁了……）`);
          await era.printAndWait(
            `${target_name}闭紧双眼把脸埋进臂弯，顺从地承受着${player_name}从背后施加的冲撞。`,
          );
        } else {
          await era.print(
            [
              `「趴着被顶进后面实在太羞人了……不过魔王大人要是喜欢，${sc()}就勉为其难让你多占点便宜吧♡」`,
              `「从背后按着腰，连${sc()}躲都没处躲……算了，只要你舒服，这点委屈回头再跟你算账♡」`,
              `「用这里伺候魔王大人，说起来还挺新鲜的……怎么样，手感还合你心意吗？唔嗯♡」`,
            ][rand_n(3)],
          ); // PRINTDATAL
          await era.print(
            [
              `${target_name}忍着后庭的胀满，还不忘偏头留意${player_name}的呼吸，细心地迎合着抽送的深浅。`,
              `尽管脸颊已经烧得通红，${target_name}仍努力摆动腰臀，想让身后的${player_name}更痛快些。`,
              `${target_name}气喘吁吁地伏在榻上，时不时回头瞄上一眼，确认${player_name}尽兴后才松了口气。`,
            ][rand_n(3)],
          ); // PRINTDATAL
        }
        kojo.背后位肛交 = 4;
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「喂、慢点……从后面顶进来怎么又痛又麻的，太奇怪了……唔、别撞那么重！」`,
            `「等一下！屁股被撑得这么开，再往深处捅……${sc()}可要喊停了……哈啊！」`,
            `「别按着腰不放！脑子都快被你从后面顶糊涂了……唔、停下来！」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        kojo.背后位肛交 = 3;
      } else if (kojo.背后位肛交 <= 1 || game.kojo.口上开关 == 2) {
        await era.print(
          [
            `「放开腰！专门欺负人后面算什么本事，变态……唔、好痛，快退出去！」`,
            `「拔出去！你力气这么大是想把人捅坏吗？混账……别再往里顶了！」`,
            `「按着人趴下就无法无天了？等${sc()}腾出手来……啊、痛死了，停手！」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.print(
          [
            `${target_name}死死抓着枕头咬紧牙关，疼得肩膀直抖，却硬是憋着不肯发出求饶的哭腔。`,
            `后庭被强行贯入的剧痛逼得${target_name}额角渗汗，只能把脸埋进臂弯，从牙缝里挤出几声怒斥。`,
            `任凭${target_name}怎么扭腰挣扎，腰胯始终被牢牢制住，连回身反击的机会都被堵得严严实实。`,
          ][rand_n(3)],
        ); // PRINTDATAL
        kojo.背后位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 28) {
    if (kojo.对面座位肛交 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「抱在怀里还要走后门，是怕${sc()}趁机溜号，还是想凑近了看${sc()}失神？放心，这么带劲的买卖，${sc()}可舍不得先撤♡」`,
        );
        await era.printAndWait(
          `${target_name}眉眼弯弯地勾住${player_name}的颈项，毫不扭捏地调整着腰臀，主动迎向身下的顶入。`,
        );
      } else if (era0(`talent:${target}:85`) == 1 && !era_flag.assiplay) {
        await era.printAndWait(
          `「面对面抱着还要欺负后面，魔王大人这小心思也太明显了……行吧，今天这笔账先记着，随你折腾就是了♡」`,
        );
        await era.printAndWait(
          `${target_name}唇角含笑，一边小声调侃一边顺从地环住${player_name}的肩膀，缓缓坐了下去。`,
        );
      } else if (has_body_gap(target, 28)) {
        await era.printAndWait(
          `「明知道${sc()}后面压根没习惯过，还把人抱在怀里面对面往下按？别盯着${sc()}的脸看，快放${sc()}下去！」`,
        );
        await era.printAndWait(
          `${target_name}双臂胡乱攀住${player_name}的肩头想撑起身，可全身早已酸软，只能羞急地把发烫的侧脸躲开。`,
        );
      } else {
        await era.printAndWait(
          `「放${sc()}下去！抱这么紧想干什么……等等，你往哪儿顶呢！变态，快住手……唔、痛！」`,
        );
        await era.printAndWait(
          `${target_name}惊怒地蹬腿挣扎，却被稳稳扣住腰臀按落下来，后庭在近距离的对视中被强行撑开。`,
        );
      }
      kojo.对面座位肛交 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.对面座位肛交 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「哈啊，搂着脖子坐到底，后面被填得严严实实的……别光顾着看戏，再往上顶狠点啊♡」`,
            `「面对面用后穴把你整根吞进去，魔王大人这下满意了？可别半路泄气，这局才刚开始呢♡」`,
            `「靠着后面就被顶得快站不住神了，你这招真够损的……快点，别停，把利息一起算清♡」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.printAndWait(
          `${target_name}双臂紧环着${player_name}的脖颈上下起伏，后庭的强烈快感让呼吸越发急促，眼底却亮得惊人。`,
        );
        kojo.对面座位肛交 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.对面座位肛交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「贴着脸还要盯着看，魔王大人就这么爱欺负后面？唔、慢点，顶得太深了♡」`,
            `「借着体重往下沉，后穴胀得直发麻……别太用力啊，留点余地给${sc()}喘气♡」`,
            `「喂、这角度太刁钻了……轻点撞行不行，再顶下去${sc()}连话都接不上了♡」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        kojo.对面座位肛交 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.对面座位肛交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (era_flag.assiplay) {
          await era.printAndWait(
            `「唔、慢点……这样抱在怀里顶后面，实在太深了……哈啊，停一下！」`,
          );
          await era.printAndWait(`（不行，抱着的又不是魔王大人，怎么连后穴都这么不听使唤……）`);
          await era.printAndWait(
            `近距离的交错呼吸让${target_name}浑身发紧，只能偏过头在心里默念魔王大人，咬牙忍住喉间溢出的呻吟。`,
          );
        } else {
          await era.print(
            [
              `「哈啊……面对面被你顶进后面，连装镇定都装不下去……魔王大人，你分明是故意的吧♡」`,
              `「近得连睫毛都在打架，底下还被填得满满的……也就只有你，能把${sc()}折腾成这样♡」`,
              `「明明知道这里最敏感，还偏要抱着${sc()}一下下往里磨……快点射进来吧，${sc()}快撑不住了♡」`,
            ][rand_n(3)],
          ); // PRINTDATAL
          await era.print(
            [
              `后庭涌来的热浪冲垮了${target_name}的强装镇定，只能把发烫的额头抵在${player_name}肩上轻喘。`,
              `${target_name}在怀中迎着由下往上的顶弄双腿打颤，嘴里碎碎念着讨饶的话，手臂却搂得越来越紧。`,
              `原本想好的几句打趣全被快感打散，${target_name}仰起脸轻呼着，任由身体顺着${player_name}的动作起伏。`,
            ][rand_n(3)],
          ); // PRINTDATAL
        }
        kojo.对面座位肛交 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.对面座位肛交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (era_flag.assiplay) {
          await era.printAndWait(`「唔、嗯……别按那么重……哈啊……」`);
          await era.printAndWait(`（既然是魔王大人的意思，忍耐一下就好……）`);
          await era.printAndWait(
            `${target_name}闭上眼睛避开对视，任由体重带着后庭一点点吃下侵入，默默忍耐着不适。`,
          );
        } else {
          await era.print(
            [
              `「坐着相拥还要用后面，魔王大人真是越来越会出难题了……行吧，你喜欢的话，${sc()}陪你就是♡」`,
              `「面对面被看光羞窘的样子实在有点吃亏……不过看在你抱得这么稳的份上，算你过关♡」`,
              `「用这种地方服侍魔王大人，倒也算${sc()}独一份的本事吧？慢点顶，别太急♡」`,
            ][rand_n(3)],
          ); // PRINTDATAL
          await era.print(
            [
              `${target_name}在相拥的间隙细心观察着${player_name}的神情，强压下后庭的胀痛，努力配合着深浅。`,
              `腰身虽然软得厉害，${target_name}仍试着自己轻轻起落，想让怀里的这一局更合${player_name}心意。`,
              `${target_name}喘着气贴近${player_name}耳畔，指尖攥紧对方的衣领，一边适应着胀满一边照顾着对方的反应。`,
            ][rand_n(3)],
          ); // PRINTDATAL
        }
        kojo.对面座位肛交 = 4;
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.对面座位肛交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「喂、别盯着看！后面胀得好奇怪，你别趁着抱着${sc()}就乱顶……唔！」`,
            `「太深了……借着体重往下压根本收不住，再这样动下去……哈啊、快停手！」`,
            `「松开腰！面对面用屁股做这种事已经够荒唐了，你怎么还越顶越起劲……唔啊！」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        kojo.对面座位肛交 = 3;
      } else if (kojo.对面座位肛交 <= 1 || game.kojo.口上开关 == 2) {
        await era.print(
          [
            `「松手！抱着人专门往后面顶，你这变态招数真够下作的……唔、痛死了！」`,
            `「放${sc()}下去！再往下按要撕裂了……别拿那种居高临下的眼神看人，混账！」`,
            `「拔出去！你以为困在怀里就能让${sc()}屈服？少做白日梦……啊！」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.print(
          [
            `近在咫尺的压迫让${target_name}无处可躲，疼得倒抽冷气，却依然梗着脖子不肯服软。`,
            `${target_name}双手死命抵着${player_name}的胸口想推开距离，可悬空的双腿根本借不上力，只气得眼圈发红。`,
            `尽管${target_name}嘴上仍在冷声反击，身体却在剧烈的胀痛与颠簸里渐渐绷不住劲。`,
          ][rand_n(3)],
        ); // PRINTDATAL
        kojo.对面座位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 29) {
    if (kojo.背面座位肛交 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「背靠着怀里玩后面？两只手还能腾出来欺负前面，魔王大人真是半点便宜都不肯放过。行啊，看你能玩出什么花样♡」`,
        );
        await era.printAndWait(
          `${target_name}唇角一勾，毫不怯场地往后靠进${player_name}怀里，主动配合着调整了坐姿。`,
        );
      } else if (era0(`talent:${target}:85`) == 1 && !era_flag.assiplay) {
        await era.printAndWait(
          `「从背后抱着往后面来吗……虽然羞人得要命，不过既然是魔王大人开口，${sc()}就破例纵容你一次♡」`,
        );
        await era.printAndWait(
          `${target_name}脸颊泛红地轻笑一声，顺从地放松腰身靠在${player_name}胸前。`,
        );
      } else if (has_body_gap(target, 29)) {
        await era.printAndWait(
          `「胸前刚被你逗得直发抖，这会儿又把${sc()}架在怀里往后头沉？你这是存心让${sc()}连躲都没地方躲吧！」`,
        );
        await era.printAndWait(
          `${target_name}被从背后圈住细腰，浑身紧绷得像张拉满的弓，偏偏脚尖悬着使不上半点力。`,
        );
      } else {
        await era.printAndWait(
          `「等一下，后面抵着的是什么……你疯了不成！放开${sc()}！别往那儿按……唔、痛！」`,
        );
        await era.printAndWait(
          `${target_name}的腰身被双臂牢牢锁在怀里，任凭怎么反手推拒，还是被强行按着吞入了后庭。`,
        );
      }
      kojo.背面座位肛交 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.背面座位肛交 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「哈啊，靠在你怀里被从下面顶进后穴最深处，连脚尖都麻透了……别停，再狠点♡」`,
            `「双腿被架得这么开，连后面吞吐的样子都一清二楚……怎么，看上瘾了？那就拿出点真力气啊♡」`,
            `「上面揉着、底下顶着，魔王大人这双管齐下的本事倒是不赖……继续，今天没爽够可不算完♡」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.printAndWait(
          `倚在${player_name}怀里低头看着自己后庭吃进滚烫柱身，${target_name}不仅没躲，反倒扬起下巴主动沉腰迎合。`,
        );
        kojo.背面座位肛交 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.背面座位肛交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「背靠着胸口往后面顶，这姿势未免太犯规了吧……唔、慢一点，胀得太满了♡」`,
            `「把腿扳得这么开，你是存心要看${sc()}出丑？行啊，那你也别指望自己能轻松过关♡」`,
            `「上面下面一起折腾，连换气的空当都不留……轻点撞啊，唔嗯♡」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        kojo.背面座位肛交 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.背面座位肛交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (era_flag.assiplay) {
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「唔、双腿被架成这样实在太羞人了……慢一点，后面受不住了……哈啊！」`,
          );
          await era.printAndWait(`（明明背后不是魔王大人，这副身子怎么还是软得一塌糊涂……）`);
          await era.printAndWait(
            `双腿被向两侧捞起悬在半空，${target_name}脸颊烧得通红，一边在心里念着魔王大人，一边咬紧牙关抵抗后庭涌上的快感。`,
          );
        } else {
          await era.print(
            [
              `「哈啊……一边从背后揉着胸口一边往上顶进后面，魔王大人你也太会挑软肋下手了……不行了♡」`,
              `「靠在你怀里用屁股承受抽送，丢脸都丢到家了……可谁让抱着${sc()}的人是你呢，再深一点吧♡」`,
              `「后穴被顶得又酸又胀，连顶嘴的力气都没了……快点给${sc()}个痛快，魔王大人♡」`,
            ][rand_n(3)],
          ); // PRINTDATAL
          await era.print(
            [
              `双腿被架在怀中上下摇晃，${target_name}原本伶俐的脑筋被后庭的快感搅成一团浆糊，只剩软绵绵的喘息。`,
              `${target_name}后背紧贴着怀抱，在前后夹击的刺激下眼尾发湿，一边轻呼一边本能地扭腰迎合。`,
              `原本还想跟${player_name}讨价还价几句，可接连不断的深顶让${target_name}早就丢了章法，彻底顺从了身体的热潮。`,
            ][rand_n(3)],
          ); // PRINTDATAL
        }
        kojo.背面座位肛交 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.背面座位肛交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (era_flag.assiplay) {
          await era.printAndWait(`「唔、嗯……手别乱动，快点完事吧……」`);
          await era.printAndWait(`（这是替魔王大人办的事，闭上眼睛忍过去就行……）`);
          await era.printAndWait(
            `背靠在${player_name}胸前承受由下往上的顶入，${target_name}紧闭双眼不去看身前的狼狈，默默忍受着侵犯。`,
          );
        } else {
          await era.print(
            [
              `「把腿架得这么开看后面吞吐，魔王大人这恶趣味可真够直白的……算了，你喜欢就多看两眼吧♡」`,
              `「靠在你胸前用这里承欢，说不害臊肯定是假的……不过能让你尽兴，${sc()}也就认了♡」`,
              `「连这种地方都要拿来折腾，魔王大人欠${sc()}的人情越积越多了……慢点动，别太急♡」`,
            ][rand_n(3)],
          ); // PRINTDATAL
          await era.print(
            [
              `${target_name}背靠在怀里强压下不适，还不忘偏头留意${player_name}的反应，细心地迎合着抽送。`,
              `尽管呼吸发促，${target_name}仍努力放松腰臀上下配合，想让身后的${player_name}舒坦些。`,
              `${target_name}一边轻喘一边反手扶住${player_name}的手臂，眉眼间带着几分无奈又纵容的笑意。`,
            ][rand_n(3)],
          ); // PRINTDATAL
        }
        kojo.背面座位肛交 = 4;
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.背面座位肛交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「喂、把腿放下来！后面被顶得又涨又麻，连站都站不稳了……唔、别再往上捅了！」`,
            `「靠在你怀里根本躲不开……太深了！你存心用这姿势让${sc()}没法反抗吧……哈啊！」`,
            `「手别乱摸胸口！上面下面一起闹腾，脑子都要转不过弯了……停下！」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        kojo.背面座位肛交 = 3;
      } else if (kojo.背面座位肛交 <= 1 || game.kojo.口上开关 == 2) {
        await era.print(
          [
            `「放开腰！从背后架着人往屁股里顶，你这手段也太下作了……唔、痛死了！」`,
            `「拔出去！你听不见吗？那里根本承受不住……再顶下去${sc()}跟你没完！」`,
            `「别按着往下压！混账……仗着力气大欺负人算什么本事……啊！」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.print(
          [
            `双腿被架在半空根本无处借力，${target_name}疼得脸色发白，却死咬着嘴唇不肯服软求饶。`,
            `低头望见自己狼狈的姿态，${target_name}羞恼得眼眶发红，反手抓着${player_name}的手腕恨不得抠进肉里。`,
            `尽管${target_name}还在拼命扭腰挣扎，可后庭被连根填满的剧痛还是让反抗渐渐弱了下去。`,
          ][rand_n(3)],
        ); // PRINTDATAL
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
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「只用手就能让你这么受用？魔王大人今天怎么这么客气，还是说……怕自己撑不到下一回合♡」`);
        } else if (era0(`talent:${target}:85`) == 1 && !era_flag.assiplay) {
          await era.printAndWait(`「用手帮你揉弄？行啊，交给我吧，轻重不合适你直接说，省得回头又嫌${sc()}手法生疏。」`);
        } else if (era0(`abl:${target}:16`) >= 3) {
          await era.printAndWait(
            `「非得让${sc()}亲自动手？算了，既然只是用手打发，速战速决就是。」`,
          );
          await era.printAndWait(
            `${target_name}挑了挑眉，漫不经心地伸手探向${player_name}的秘处轻揉起来。`,
          );
        } else {
          await era.printAndWait(
            `「要${sc()}碰你那里？你倒是挺敢把弱点露给对手，就不怕${sc()}一时手重弄疼你？」`,
          );
          await era.printAndWait(
            `${target_name}满脸嫌弃地皱起眉头，指尖僵硬又笨拙地在${player_name}腿间敷衍了两下。`,
          );
        }
        kojo.手淫 = 1;
        return 0;
      } else {
        if (
          era0(`talent:${target}:76`) == 1 &&
          era0(`abl:${target}:16`) >= 3 &&
          (kojo.手淫 <= 5 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「啧，这才揉了几下就湿成这样？别急着抖啊，接下来才是重头戏呢♡」`);
          await era.printAndWait(
            `${target_name}眼底闪着狡黠的光，手指灵巧地绕着花核与秘缝打转，故意把${player_name}撩得呼吸发沉。`,
          );
          kojo.手淫 = 6;
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          era0(`abl:${target}:16`) == 5 &&
          (kojo.手淫 <= 4 || game.kojo.口上开关 == 2) &&
          !era_flag.assiplay
        ) {
          await era.printAndWait(`「怎么样，这儿轻揉、那儿慢按，魔王大人的弱点${sc()}可全摸透了♡」`);
          await era.printAndWait(
            `${target_name}神情专注又带着几分得意，修长的手指收放自如，精准拿捏着${player_name}每一处反应。`,
          );
          kojo.手淫 = 5;
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          era0(`abl:${target}:16`) >= 3 &&
          (kojo.手淫 <= 3 || game.kojo.口上开关 == 2) &&
          !era_flag.assiplay
        ) {
          await era.printAndWait(`「替魔王大人效劳倒是小事，不过手艺这么好，待会儿可得给点赏钱吧？」`);
          await era.printAndWait(
            `${target_name}嘴角含着俏皮的笑意，手指灵活细致地抚弄着湿软之处，时不时抬眼留意${player_name}的神色。`,
          );
          kojo.手淫 = 4;
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          era0(`abl:${target}:16`) >= 3 &&
          (kojo.手淫 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「差不多就行了吧？别指望${sc()}对你也那么上心。」`);
          await era.printAndWait(
            `${target_name}眉头微蹙，像是急着交差似的，敷衍地加快了指尖的动作。`,
          );
          kojo.手淫 = 3;
        } else if (kojo.手淫 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「自己没长手吗？非要使唤${sc()}干这种无聊事。」`);
          await era.printAndWait(
            `${target_name}翻了个白眼，极不情愿地用指尖在${player_name}的敏感处草草摩挲着。`,
          );
          kojo.手淫 = 2;
        }
        return 0;
      }
    }
    if (rod_mode === 'dildo') {
      if (kojo.手淫 == 0) {
        mark_first_played();
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「绑根假阳具还要${sc()}用手伺候？魔王大人这花样倒是挺新奇，就看你能不能撑过这一回合♡」`);
        } else if (era0(`talent:${target}:85`) == 1 && !era_flag.assiplay) {
          await era.printAndWait(`「用手帮你摆弄这件器具？行啊，交给我吧，轻重不合适你直接说，省得回头又嫌${sc()}手法生疏。」`);
        } else if (era0(`abl:${target}:16`) >= 3) {
          await era.printAndWait(
            `「非得让${sc()}动手伺候一根假道具？算了，速战速决就是。」`,
          );
          await era.printAndWait(
            `${target_name}挑了挑眉，漫不经心地伸手握住${player_name}腰间的假阳具上下推弄起来。`,
          );
        } else {
          await era.printAndWait(
            `「要${sc()}碰这根硬邦邦的道具？你的恶趣味还真是花样百出啊。」`,
          );
          await era.printAndWait(
            `${target_name}满脸嫌弃地皱起眉头，指尖僵硬又笨拙地捏着${player_name}腰间的器具敷衍了两下。`,
          );
        }
        kojo.手淫 = 1;
        return 0;
      } else {
        if (
          era0(`talent:${target}:76`) == 1 &&
          era0(`abl:${target}:16`) >= 3 &&
          (kojo.手淫 <= 5 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「啧，明明只是根光滑的假阳具，才顺着绑带摇了几下，你腰怎么就软成这样♡」`);
          await era.printAndWait(
            `${target_name}眼底闪着狡黠的光，手指灵巧地顺着器具连带基座一起按揉，故意把${player_name}撩得呼吸发沉。`,
          );
          kojo.手淫 = 6;
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          era0(`abl:${target}:16`) == 5 &&
          (kojo.手淫 <= 4 || game.kojo.口上开关 == 2) &&
          !era_flag.assiplay
        ) {
          await era.printAndWait(`「怎么样，借着这件器具往哪边压最舒服，魔王大人的弱点${sc()}可全摸透了♡」`);
          await era.printAndWait(
            `${target_name}神情专注又带着几分得意，修长的手指收放自如，精准拿捏着${player_name}借器具传来的每一处反应。`,
          );
          kojo.手淫 = 5;
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          era0(`abl:${target}:16`) >= 3 &&
          (kojo.手淫 <= 3 || game.kojo.口上开关 == 2) &&
          !era_flag.assiplay
        ) {
          await era.printAndWait(`「替魔王大人效劳倒是小事，连假阳具都能伺候得这么顺手，待会儿可得给点赏钱吧？」`);
          await era.printAndWait(
            `${target_name}嘴角含着俏皮的笑意，手指灵活细致地套弄着器具，时不时抬眼留意${player_name}的神色。`,
          );
          kojo.手淫 = 4;
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          era0(`abl:${target}:16`) >= 3 &&
          (kojo.手淫 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「差不多就行了吧？别指望${sc()}伺候一根道具也那么上心。」`);
          await era.printAndWait(
            `${target_name}眉头微蹙，像是急着交差似的，敷衍地加快了手上的动作。`,
          );
          kojo.手淫 = 3;
        } else if (kojo.手淫 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「自己没长手吗？非要使唤${sc()}摆弄这种假玩意儿。」`);
          await era.printAndWait(
            `${target_name}翻了个白眼，极不情愿地握住${player_name}腰间的假阳具草草摩擦着。`,
          );
          kojo.手淫 = 2;
        }
        return 0;
      }
    }
    if (kojo.手淫 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「只用手就打发了？魔王大人今天怎么这么客气，还是说……怕自己撑不到下一回合♡」`);
      } else if (era0(`talent:${target}:85`) == 1 && !era_flag.assiplay) {
        await era.printAndWait(`「用手帮你？行啊，交给我吧，轻重不合适你直接说，省得回头又嫌${sc()}手法生疏。」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `「非得让${sc()}动手？算了，既然只是用手打发，速战速决就是。」`,
        );
        await era.printAndWait(
          `${target_name}挑了挑眉，漫不经心地伸手握住${player_name}的阴茎上下套弄起来。`,
        );
      } else {
        await era.printAndWait(
          `「要${sc()}碰这种东西？你倒是挺敢把要害交到对手手里，就不怕${sc()}一时手重折了它？」`,
        );
        await era.printAndWait(
          `${target_name}满脸嫌弃地皱起眉头，指尖僵硬又笨拙地捏着${player_name}的阴茎敷衍了两下。`,
        );
      }
      kojo.手淫 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「啧，这才摸了几下就烫成这样？快点硬透吧，接下来才是重头戏呢♡」`);
        await era.printAndWait(
          `${target_name}眼底闪着狡黠的光，手指灵巧地绕着敏感处打转，故意把${player_name}撩得呼吸发沉。`,
        );
        kojo.手淫 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) == 5 &&
        (kojo.手淫 <= 4 || game.kojo.口上开关 == 2) &&
        !era_flag.assiplay
      ) {
        await era.printAndWait(`「怎么样，这儿轻一点、那儿重一点，魔王大人的弱点${sc()}可全摸透了♡」`);
        await era.printAndWait(
          `${target_name}神情专注又带着几分得意，修长的手指收放自如，精准拿捏着${player_name}每一处反应。`,
        );
        kojo.手淫 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 3 || game.kojo.口上开关 == 2) &&
        !era_flag.assiplay
      ) {
        await era.printAndWait(`「替魔王大人效劳倒是小事，不过手艺这么好，待会儿可得给点赏钱吧？」`);
        await era.printAndWait(
          `${target_name}嘴角含着俏皮的笑意，手指灵活细致地套弄着，时不时抬眼留意${player_name}的神色。`,
        );
        kojo.手淫 = 4;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「差不多就行了吧？别指望${sc()}对你也那么上心。」`);
        await era.printAndWait(
          `${target_name}眉头微蹙，像是急着交差似的，敷衍地加快了手上的动作。`,
        );
        kojo.手淫 = 3;
      } else if (kojo.手淫 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「自己没长手吗？非要使唤${sc()}干这种无聊事。」`);
        await era.printAndWait(
          `${target_name}翻了个白眼，极不情愿地握住${player_name}的阴茎草草摩擦着。`,
        );
        kojo.手淫 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 31) {
    if (kojo.口交_奴 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「要${sc()}用嘴伺候？行啊，正好尝尝魔王大人是什么滋味，不过你可得忍住别太快交枪♡」`);
      } else if (era0(`talent:${target}:85`) == 1 && !era_flag.assiplay) {
        await era.printAndWait(`「用嘴吗……既然是魔王大人开口，${sc()}就试试看吧。要是弄疼了可别怪${sc()}手生。」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「先说好，只舔一下就行，不准整根往里塞……唔！」`);
        await era.printAndWait(
          `${target_name}皱着眉权衡了片刻，最终还是勉强凑近，伸出舌尖敷衍地舔舐着${player_name}的阴茎。`,
        );
      } else if (has_body_gap(target, 31)) {
        await era.printAndWait(
          `「身子都被你折腾得没了脾气，现在还想让${sc()}亲自用嘴侍奉？你这胃口也太大了吧，别往${sc()}唇边凑！」`,
        );
        await era.printAndWait(
          `${target_name}抿紧嘴唇往后仰起脖颈，眼底又气又窘，可发软的膝盖却让身子根本退不开半步。`,
        );
      } else {
        await era.printAndWait(`「想让${sc()}用嘴碰这种东西？你做梦……唔、别硬塞！」`);
        await era.printAndWait(
          `还不等${target_name}把嘲讽说完，${player_name}的阴茎便强硬地抵开了唇缝。`,
        );
      }
      kojo.口交_奴 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「嗯……咕啾……嘴里都快被你撑满了，还不打算射出来吗？${sc()}可等着收账呢♡」`,
        );
        kojo.口交_奴 = 6;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……咕啾……才舔两下就在嘴里跳得这么欢，魔王大人也太好拿捏了吧♡」`);
        kojo.口交_奴 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2) &&
        !era_flag.assiplay
      ) {
        await era.print(
          [
            `「唔……咕啾……这样舔着，魔王大人舒服吗？眼神都变了呢♡」`,
            `「嗯……咕啾……别光顾着压${sc()}的头，换气的空当总得给一点吧♡」`,
            `「唔……咕啾……要是忍不住了，直接射在嘴里也行，${sc()}接着就是♡」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        kojo.口交_奴 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.口交_奴 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.print(`「唔……咕啾……呼……舔这么久，差不多该够了吧……」`);
        kojo.口交_奴 = 3;
      } else if (kojo.口交_奴 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「咳！放开后脑勺……唔、别往深处捅……混账！」`);
        await era.printAndWait(
          `${target_name}气得直想咬下去，却被${player_name}死死扣住后脑勺，只能被迫含着阴茎发出含糊的抗议。`,
        );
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
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「光用胸口贴着磨就能让你喘成这样？行啊，那就看看你能在${sc()}胸前撑多久♡」`);
          await era.printAndWait(
            `${target_name}兴味十足地扬起眉梢，干脆利落地贴近过来，用柔软胸口紧贴住${player_name}的秘处。`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「为了把魔王大人伺候舒坦，这门手艺看来是躲不掉了。行吧，${sc()}现学现卖，你可得好好验收。」`,
          );
          await era.printAndWait(
            `${target_name}嘴上说得轻巧，动作却认真得很，仔细照着${player_name}的指示用胸口贴上去轻磨。`,
          );
        } else if (era0(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`「随便吧，只要你别嫌${sc()}动作敷衍就行。」`);
          await era.printAndWait(
            `${target_name}皱着眉叹了口气，略显生硬地照着${player_name}的吩咐用胸口上下摩擦起来。`,
          );
        } else {
          await era.printAndWait(`「要${sc()}拿胸口往你腿间蹭？你的恶趣味还真是花样百出啊。」`);
          await era.printAndWait(
            `${target_name}冷眼睨着${player_name}，满脸嫌弃却又不得不僵硬地照做。`,
          );
        }
        kojo.乳交 = 1;
        return 0;
      } else {
        if (
          era0(`talent:${target}:76`) == 1 &&
          era0(`abl:${target}:16`) >= 5 &&
          (kojo.乳交 <= 5 || game.kojo.口上开关 == 2)
        ) {
          await era.print(
            [
              `「哈啊，光是用胸口贴着磨，连${sc()}自己都烫得快受不了了……你怎么还在硬撑呢♡」`,
              `「越磨越湿、越贴越紧，魔王大人这架势是要把${sc()}胸前全蹭湿吧？行啊，尽管来♡」`,
              `「还不肯讨饶？再拖下去，${sc()}可要加码用舌尖一起伺候了，看你撑不撑得住♡」`,
            ][rand_n(3)],
          );
          await era.printAndWait(
            `${target_name}一边熟练地上下推磨，一边仰脸冲${player_name}抛去挑衅的眼神，连喘息都带着勾人的热意。`,
          );
          kojo.乳交 = 6;
        } else if (
          era0(`talent:${target}:76`) == 1 &&
          (kojo.乳交 <= 4 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「嗯……贴在胸口里颤得越来越急了呢，再加把劲，别让${sc()}白费功夫♡」`);
          await era.printAndWait(
            `${target_name}饶有兴致地低头打量着紧贴在胸前的湿热秘处，双手配合着将胸脯拢得更紧。`,
          );
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          (kojo.乳交 <= 3 || game.kojo.口上开关 == 2)
        ) {
          if (era_flag.assiplay) {
            await era.printAndWait(`「这样贴着磨，轻重应该够了吧？」`);
            await era.printAndWait(
              `（就当是提前练手，回头服侍魔王大人的时候才能更顺手……）`,
            );
            await era.printAndWait(
              `${target_name}暗自盘算着，神色平静地用胸口有条不紊地摩擦着${player_name}的秘处。`,
            );
          } else {
            await era.print(
              [
                `「贴在胸口又湿又烫，魔王大人这会儿怕是舒服得话都说不出了吧？唔、别乱压腰啊♡」`,
                `「怎么样，${sc()}这现学的手艺还算及格吗？看你这表情，少说也得打个满分吧♡」`,
                `「这样贴紧磨可以吗？要是快受不住了，提前打声招呼，${sc()}可不躲♡」`,
              ][rand_n(3)],
            );
            await era.printAndWait(
              `${target_name}耳根通红却笑得格外狡黠，热切又默契地用胸口贴紧${player_name}上下滑动。`,
            );
          }
          kojo.乳交 = 4;
        } else if (
          era0(`abl:${target}:16`) >= 3 &&
          (kojo.乳交 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「唔……在胸口蹭得这么湿热，你也太不客气了……」`);
          await era.printAndWait(
            `${target_name}皱着眉头咬紧嘴唇，尽量稳住呼吸用胸口摩擦着${player_name}的敏感处。`,
          );
          kojo.乳交 = 3;
        } else if (kojo.乳交 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「湿漉漉又发烫，贴在胸口真让人浑身不自在。」`);
          await era.printAndWait(
            `${target_name}嫌弃地别开脸，硬着头皮用胸口草草蹭着${player_name}的私处。`,
          );
          kojo.乳交 = 2;
        }
        return 0;
      }
    }
    if (rod_mode === 'dildo') {
      if (kojo.乳交 == 0) {
        mark_first_played();
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「光用胸口夹着这根假阳具磨就能让你腰软成这样？行啊，那就看看你能在${sc()}手里撑多久♡」`);
          await era.printAndWait(
            `${target_name}兴味十足地扬起眉梢，干脆利落地贴近过来，配合着${player_name}夹紧了胸前。`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「为了把魔王大人伺候舒坦，连伺候器具这门手艺都躲不掉了。行吧，${sc()}现学现卖，你可得好好验收。」`,
          );
          await era.printAndWait(
            `${target_name}嘴上说得轻巧，动作却认真得很，仔细照着${player_name}的指示用胸口裹住了假阳具。`,
          );
        } else if (era0(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`「随便吧，只要你别嫌${sc()}伺候道具敷衍就行。」`);
          await era.printAndWait(
            `${target_name}皱着眉叹了口气，略显生硬地照着${player_name}的吩咐用胸口上下摩擦那件器具。`,
          );
        } else {
          await era.printAndWait(`「要${sc()}用胸口夹一根假道具？你的恶趣味还真是花样百出啊。」`);
          await era.printAndWait(
            `${target_name}冷眼睨着${player_name}，满脸嫌弃却又不得不僵硬地照做。`,
          );
        }
        kojo.乳交 = 1;
        return 0;
      } else {
        if (
          era0(`talent:${target}:76`) == 1 &&
          era0(`abl:${target}:16`) >= 5 &&
          (kojo.乳交 <= 5 || game.kojo.口上开关 == 2)
        ) {
          await era.print(
            [
              `「哈啊，光是用胸口夹着这件器具磨，连${sc()}自己都烫得快受不了了……你怎么还在硬撑呢♡」`,
              `「借着绑带越磨越顺滑，魔王大人这架势是想把${sc()}胸前全磨红吧？行啊，尽管来♡」`,
              `「还不肯讨饶？再拖下去，${sc()}可要加码用舌尖一起伺候道具顶端了，看你撑不撑得住♡」`,
            ][rand_n(3)],
          );
          await era.printAndWait(
            `${target_name}一边熟练地上下揉夹器具，一边仰脸冲${player_name}抛去挑衅的眼神，连喘息都带着勾人的热意。`,
          );
          kojo.乳交 = 6;
        } else if (
          era0(`talent:${target}:76`) == 1 &&
          (kojo.乳交 <= 4 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「嗯……腰胯带动着这根假阳具晃得越来越急了呢，再加把劲，别让${sc()}白费功夫♡」`);
          await era.printAndWait(
            `${target_name}饶有兴致地低头打量着被夹在胸前的光滑器具，双手配合着收紧了压迫。`,
          );
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          (kojo.乳交 <= 3 || game.kojo.口上开关 == 2)
        ) {
          if (era_flag.assiplay) {
            await era.printAndWait(`「这样夹着道具，轻重应该够了吧？」`);
            await era.printAndWait(
              `（就当是提前练手，回头服侍魔王大人的时候才能更顺手……）`,
            );
            await era.printAndWait(
              `${target_name}暗自盘算着，神色平静地用胸口有条不紊地摩擦着${player_name}腰间的假阳具。`,
            );
          } else {
            await era.print(
              [
                `「这道具被捂得越来越热，魔王大人这会儿怕是舒服得话都说不出了吧？唔、别乱挺腰啊♡」`,
                `「怎么样，${sc()}这现学的手艺还算及格吗？看你这表情，少说也得打个满分吧♡」`,
                `「这样夹紧可以吗？要是快受不住了，提前打声招呼，${sc()}可不躲♡」`,
              ][rand_n(3)],
            );
            await era.printAndWait(
              `${target_name}耳根通红却笑得格外狡黠，热切又默契地用胸口包裹着${player_name}腰间的器具上下滑动。`,
            );
          }
          kojo.乳交 = 4;
        } else if (
          era0(`abl:${target}:16`) >= 3 &&
          (kojo.乳交 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「唔……这假阳具又硬又滑，蹭得胸口生疼，你也太不客气了……」`);
          await era.printAndWait(
            `${target_name}皱着眉头咬紧嘴唇，尽量稳住呼吸用胸口摩擦着${player_name}腰间的假阳具。`,
          );
          kojo.乳交 = 3;
        } else if (kojo.乳交 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「硬邦邦又微凉的假玩意儿，夹在胸口真让人别扭。」`);
          await era.printAndWait(
            `${target_name}嫌弃地别开脸，硬着头皮用胸口草草蹭着${player_name}腰间的假阳具。`,
          );
          kojo.乳交 = 2;
        }
        return 0;
      }
    }
    if (kojo.乳交 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「光用胸口夹着磨就能让你硬成这样？行啊，那就看看你能在${sc()}手里撑多久♡」`);
        await era.printAndWait(
          `${target_name}兴味十足地扬起眉梢，干脆利落地贴近过来，配合着${player_name}夹紧了胸前。`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「为了把魔王大人伺候舒坦，这门手艺看来是躲不掉了。行吧，${sc()}现学现卖，你可得好好验收。」`,
        );
        await era.printAndWait(
          `${target_name}嘴上说得轻巧，动作却认真得很，仔细照着${player_name}的指示用胸口裹了上去。`,
        );
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「随便吧，只要你别嫌${sc()}动作敷衍就行。」`);
        await era.printAndWait(
          `${target_name}皱着眉叹了口气，略显生硬地照着${player_name}的吩咐用胸口上下摩擦起来。`,
        );
      } else {
        await era.printAndWait(`「要${sc()}用胸口夹这种玩意儿？你的恶趣味还真是花样百出啊。」`);
        await era.printAndWait(
          `${target_name}冷眼睨着${player_name}，满脸嫌弃却又不得不僵硬地照做。`,
        );
      }
      kojo.乳交 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (kojo.乳交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「哈啊，光是用胸口夹着磨，连${sc()}自己都烫得快受不了了……你怎么还憋着不射呢♡」`,
            `「越磨越烫、越涨越大，魔王大人这架势是要把${sc()}胸前全弄脏吧？行啊，尽管来♡」`,
            `「还不肯交枪？再拖下去，${sc()}可要加码用舌尖一起伺候了，看你撑不撑得住♡」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.printAndWait(
          `${target_name}一边熟练地上下揉夹，一边仰脸冲${player_name}抛去挑衅的眼神，连喘息都带着勾人的热意。`,
        );
        kojo.乳交 = 6;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.乳交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……在胸口里越跳越急了呢，再加把劲，别让${sc()}白费功夫♡」`);
        await era.printAndWait(
          `${target_name}饶有兴致地低头打量着被夹在胸前的阴茎，手指配合着收紧了力道。`,
        );
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.乳交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (era_flag.assiplay) {
          await era.printAndWait(`「这样夹着，力道应该够了吧？」`);
          await era.printAndWait(
            `（就当是提前练手，回头服侍魔王大人的时候才能更顺手……）`,
          );
          await era.printAndWait(
            `${target_name}暗自盘算着，神色平静地用胸口有条不紊地摩擦着${player_name}的阴茎。`,
          );
        } else {
          await era.print(
            [
              `「贴在胸口烫得吓人，魔王大人这会儿怕是舒服得话都说不出了吧？唔、别乱挺腰啊♡」`,
              `「怎么样，${sc()}这现学的手艺还算及格吗？看你这表情，少说也得打个满分吧♡」`,
              `「这样夹紧可以吗？要是忍不住想射在上面，提前打声招呼，${sc()}可不躲♡」`,
            ][rand_n(3)],
          ); // PRINTDATAL
          await era.printAndWait(
            `${target_name}耳根通红却笑得格外狡黠，热切又默契地用胸口包裹着${player_name}上下滑动。`,
          );
        }
        kojo.乳交 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.乳交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……在胸口里涨得这么烫，你也太不客气了……」`);
        await era.printAndWait(
          `${target_name}皱着眉头咬紧嘴唇，尽量稳住呼吸用胸口摩擦着${player_name}的阴茎。`,
        );
        kojo.乳交 = 3;
      } else if (kojo.乳交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「黏糊糊又发烫，贴在胸口真让人反胃。」`);
        await era.printAndWait(
          `${target_name}嫌弃地别开脸，硬着头皮用胸口草草蹭着${player_name}的阴茎。`,
        );
        kojo.乳交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 33) {
    if (kojo.股间性交 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「只夹在腿间蹭？行啊，那你可别怪${sc()}夹得太紧，让你半途缴械♡」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「夹在大腿中间吗……行吧，既然魔王大人想试，轻重你可得掌握好，别磨得太急。」`);
      } else {
        await era.printAndWait(`「拿${sc()}的腿当工具使？魔王大人这下流脑筋倒是转得挺快。」`);
      }
      kojo.股间性交 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`talent:${target}:0`) == 1 &&
        (kojo.股间性交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「放心吧，${sc()}会夹得死紧的♡反正只蹭外面又不会破，你尽管使劲就是了。」`);
        kojo.股间性交 = 6;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.股间性交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哈啊，腿根都湿成一片了，你故意往最痒的地方蹭对吧？真狡猾♡」`);
        kojo.股间性交 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`talent:${target}:0`) == 1 &&
        (kojo.股间性交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人，慢一点……磨得这么急，万一滑进去了算谁的账？」`);
        await era.printAndWait(`「唔……大腿都快夹不住在打颤了，你别笑啊……」`);
        kojo.股间性交 = 4;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.股间性交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「腿内侧全被你蹭得发烫了，魔王大人还真是会占便宜。」`);
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「行了，${sc()}已经夹稳了，随你怎么动吧。」`);
        kojo.股间性交 = 3;
      } else if (kojo.股间性交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔、别往腿根深处蹭！你手脚就不能安分点吗！」`);
        kojo.股间性交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 34) {
    if (kojo.骑乘位 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「让${sc()}自己跨上去掌权？这提议正合我意。既然第一次非交不可，那主动权总得捏在${sc()}手里才不算亏♡」`,
          );
          await era.printAndWait(
            `${target_name}眼神发亮地跨坐到${player_name}身上，利落地对准位置，毫不犹豫地沉下了腰。`,
          );
        } else if (era0(`talent:${target}:85`) == 1 && !era_flag.assiplay) {
          await era.printAndWait(`「头一回就让${sc()}在上面自己来，魔王大人你倒是挺会偷懒的……不过，能把第一次交给你，${sc()}心甘情愿。」`);
          await era.printAndWait(
            `虽说毫无经验，${target_name}听见指令后还是弯起眼角，露出带着几分狡黠的笑意。`,
          );
          await era.printAndWait(
            `「先讲好，因为是新手，待会儿要是动作生疏了，魔王大人可别光躺着看戏，得好好『指教』才行♡」`,
          );
          await era.printAndWait(
            `${target_name}深吸一口气跨坐到${player_name}身上，扶稳胸口后，咬着唇缓缓坐了下去。`,
          );
        } else if (has_body_gap(target, 34)) {
          await era.printAndWait(
            `「明知道${sc()}腿都软成这样了，还要${sc()}自己跨上来交出第一次？魔王大人你这算盘打得也太省力了吧！」`,
          );
          await era.printAndWait(
            `${target_name}扶着${player_name}的肩膀深吸一口气，嘴上不饶人，缓缓沉腰时指尖却紧张得发凉。`,
          );
        } else {
          await era.printAndWait(`「要${sc()}自己坐上去动？你省省吧，这种羞辱人的鬼主意亏你想得出来！」`);
          await era.printAndWait(
            `${target_name}气得脸颊发红，连平日里最拿手的冷嘲热讽都卡了壳。`,
          );
          await era.printAndWait(
            `心里飞快盘算了一圈退路，却明白此刻硬顶只会招来更难缠的折腾。`,
          );
          await era.printAndWait(`「……算你狠，这笔账${sc()}记下了！」`);
          await era.printAndWait(
            `${target_name}咬紧牙关忍下憋屈，带着几分豁出去的架势，硬着头皮跨坐到了${player_name}身上。`,
          );
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「自己掌控深浅和快慢，这姿势${sc()}最中意了。至于技术怎么样……魔王大人躺稳了亲自验货就是♡」`,
          );
          await era.printAndWait(
            `${target_name}兴冲冲地跨坐到${player_name}身上，居高临下地勾起唇角。`,
          );
        } else if (era0(`talent:${target}:85`) == 1 && !era_flag.assiplay) {
          await era.printAndWait(
            `「魔王大人就爱躺着看${sc()}在上面忙活？行啊，谁让${sc()}惯着你呢，坐稳了。」`,
          );
          await era.printAndWait(
            `${target_name}双颊泛红却不失俏皮，顺从地跨坐到了${player_name}腰间。`,
          );
        } else if (has_body_gap(target, 34)) {
          await era.printAndWait(
            `「别处刚被你逗得站都站不稳，你倒躺得安稳，反过来叫${sc()}自己坐上去？可别指望${sc()}会乖乖讨好你！」`,
          );
          await era.printAndWait(
            `${target_name}绷着俏脸扶住${player_name}的胸口，沉下腰时眼底却藏不住那闪过的慌乱。`,
          );
        } else {
          await era.printAndWait(`「让${sc()}自己跨上去卖力，你倒躺着享清福？算盘打得真响！」`);
          await era.printAndWait(
            `${target_name}气得眉梢直跳，一时竟找不出更尖刻的话来回敬。`,
          );
          await era.printAndWait(
            `权衡利弊之后，知道眼下硬扛毫无胜算，只得先咽下这口气。`,
          );
          await era.printAndWait(`「行，这次算${sc()}吃亏……唔！」`);
          await era.printAndWait(
            `${target_name}紧抿着唇，像是赌气般跨坐到了${player_name}身上。`,
          );
        }
      }
      kojo.骑乘位 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.骑乘位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「哈啊，自己坐到底的感觉就是痛快……怎么，魔王大人撑不住了？别急，不榨干你${sc()}可不下来♡」`,
            `「顶得够深啊……连你呼吸都乱了，这局可是${sc()}占上风！快点，再往上迎合点♡」`,
            `「全吃进去了……烫得整条腰都在发麻，想射就直说，${sc()}正好连本带利一起收♡」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.printAndWait(
          `${target_name}熟练地摆动着腰肢，居高临下地盯着${player_name}，肆意主导着每一次起落与深嵌。`,
        );
        kojo.骑乘位 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.骑乘位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (era_flag.assiplay) {
          await era.print(`「唔、别从下面乱顶……${sc()}自己来就行……」`);
          await era.printAndWait(
            `（当着魔王大人的面骑在别人身上，实在太难堪了，得赶紧应付完才行……）`,
          );
          await era.printAndWait(
            `${target_name}紧闭双眼不敢去瞧${master_name}的神色，只顾着埋头在${player_name}身上机械地起伏。`,
          );
        } else {
          await era.print(
            [
              `「怎么样，魔王大人，这力道合你心意吗？要是想要再快点，开口求${sc()}一句也行啊……唔♡」`,
              `「被你躺在底下直勾勾仰视着，实在太犯规了……哈啊，别趁机往上顶，${sc()}都要坐不稳了♡」`,
              `「整根都吃到底了，真不愧是魔王大人……再这样下去，还没把你折腾服气，${sc()}自己先要软成泥了♡」`,
            ][rand_n(3)],
          ); // PRINTDATAL
          await era.printAndWait(
            `${target_name}脸颊泛红地俯身撑在${player_name}胸前，卖力扭动着腰肢，想把这一局演得既尽兴又漂亮。`,
          );
        }
        kojo.骑乘位 = 5;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (kojo.骑乘位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.print(
          [
            `「喂、说好是${sc()}自己动，你别在底下偷袭往上顶啊……唔、腿要软了！」`,
            `「跨在上面坐得太深了……才不是喜欢，是重心收不住……啊、别动！」`,
            `「再往上撞真要被你顶穿了！魔王大人你不讲规矩……哈啊、停一下！」`,
          ][rand_n(3)],
        ); // PRINTDATAL
        await era.printAndWait(
          `下身涌上的密集快感让${target_name}彻底乱了阵脚，呼吸急促得连一句完整的辩解都拼不出来。`,
        );
        kojo.骑乘位 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.骑乘位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.print(`「别胡思乱想，就当是做体能训练……唔、你别跟着往上顶啊！」`);
        await era.printAndWait(
          `${target_name}紧锁着眉头自我催眠，咬紧牙关在${player_name}身上勉强起伏着。`,
        );
        kojo.骑乘位 = 3;
      } else if (kojo.骑乘位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「不准抬头看！再从下面乱顶，信不信${sc()}现在就下去……唔！」`);
        await era.printAndWait(
          `${target_name}羞恼地偏过头抬手遮住半张脸，摇摇晃晃地在${player_name}身上硬撑着。`,
        );
        kojo.骑乘位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 35) {
    if (kojo.全身擦洗 == 0 && allow_legacy_resist_first(target)) {
      if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「擦身这种小事${sc()}自己来就行，哪敢劳烦魔王大人亲自动手？你该不会又在打什么主意吧。」`);
      } else {
        await era.printAndWait(`「慢着，被人从头到脚这么擦一遍也太别扭了……你手别乱摸！」`);
      }
      kojo.全身擦洗 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) == 5 &&
        (kojo.全身擦洗 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人这擦洗的手艺倒是越来越顺手了……光顾着擦上面多没意思，再往下点也一起照顾到吧♡」`);
        kojo.全身擦洗 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) == 5 &&
        (kojo.全身擦洗 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「既然魔王大人亲自伺候，那就擦仔细点，哪儿都别漏掉……嗯，这儿也算。」`);
        kojo.全身擦洗 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.全身擦洗 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「水明明是凉的，偏偏你的手指烫得吓人……别故意磨蹭那么久。」`);
        kojo.全身擦洗 = 3;
      } else if (kojo.全身擦洗 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔、${sc()}自己洗惯了，收起你那双不老实的手。」`);
        kojo.全身擦洗 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 36) {
    if (kojo.骑乘位肛交 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「让${sc()}自己跨上去用后面吃进来？这玩法够野的，正好合${sc()}胃口，躺稳了看招吧♡」`,
        );
        await era.printAndWait(
          `${target_name}眉眼带笑地跨坐到${player_name}身上，毫不怯场地扶稳腰身准备往下坐。`,
        );
      } else if (era0(`talent:${target}:85`) == 1 && !era_flag.assiplay) {
        await era.printAndWait(
          `「自己坐上去还非得用后面，魔王大人出的考题可真是一次比一次刁钻……算了，谁让${sc()}宠着你呢，我试试看♡」`,
        );
        await era.printAndWait(
          `尽管从未试过骑乘式肛交，${target_name}仍抿唇一笑，小心翼翼地跨坐到了${player_name}身上。`,
        );
      } else {
        await era.printAndWait(`「让我自己跨上去往后面吞？你这变态念头怎么层出不穷的！」`);
        await era.printAndWait(
          `${target_name}咬牙瞪着${player_name}，满脸不甘却又无计可施，只得硬着头皮跨坐了上去。`,
        );
      }
      kojo.骑乘位肛交 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.骑乘位肛交 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「哈啊，自己借着体重往后穴里坐到底，爽得腰都停不下来了……别躺着不动，快迎合上来啊♡」`,
          );
        } else {
          await era.printAndWait(
            `「光靠后面就要被顶上去了……魔王大人别藏私，快点射进来，这笔账${sc()}要一次结清♡」`,
          );
        }
        await era.printAndWait(
          `${target_name}彻底沉溺在后庭传来的强烈快感里，腰臀卖力起落，居高临下地催促着${player_name}。`,
        );
        kojo.骑乘位肛交 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.骑乘位肛交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「真没想到后面自己动起来居然这么带劲……魔王大人，你可别比${sc()}先认输啊♡」`,
        );
        await era.printAndWait(
          `${target_name}兴致高涨地在${player_name}身上起伏着，每一下吞吐都带着不服输的劲头。`,
        );
        kojo.骑乘位肛交 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.骑乘位肛交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (era_flag.assiplay) {
          await era.print(
            `「唔、后面这样坐下去太深了……停一下，腰要使不上劲了……哈啊！」`,
          );
          await era.printAndWait(
            `（明明底下的不是魔王大人，怎么连后穴都自己跟着发软……真不争气……）`,
          );
          await era.printAndWait(
            `后庭涌上的剧烈快感冲散了${target_name}的理智，身子不由自主地顺着刺激摆动起腰肢。`,
          );
        } else {
          await era.print(
            [
              `「哈啊……魔王大人，后面被顶得太舒服，${sc()}快压不住声音了……别笑啊♡」`,
              `「自己跨在上面用屁股吞到底，这副模样全被你看光了……快射进来吧，别再折磨人了♡」`,
              `「直肠里又酸又烫的……真不愧是魔王大人，连这种地方都被你调教得这么听话♡」`,
            ][rand_n(3)],
          ); // PRINTDATAL
          await era.printAndWait(
            `强烈的快感让${target_name}忘情地在${player_name}身上起伏，平日的精明早已散作一串急促的喘息。`,
          );
        }
        kojo.骑乘位肛交 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.骑乘位肛交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (era_flag.assiplay) {
          await era.print(`「唔、嗯……别往上顶，我自己来……」`);
          await era.printAndWait(
            `（在魔王大人眼皮底下坐到别人身上，实在太丢脸了……）`,
          );
          await era.printAndWait(
            `${target_name}紧闭双眼不敢去看${master_name}，只得硬着头皮在${player_name}身上扭摆腰肢。`,
          );
        } else {
          await era.print(
            [
              `「魔王大人感觉还行吗？要是嫌慢，${sc()}再加把劲就是……唔、好涨♡」`,
              `「在上面自己扭着屁股伺候你，说出去谁信啊……别光看着，扶我一把行不行♡」`,
              `「整根都吃进后面了，魔王大人满意了吧？接下来可不许嫌${sc()}手艺差♡」`,
            ][rand_n(3)],
          ); // PRINTDATAL
          await era.printAndWait(
            `${target_name}强忍着后庭的羞耻与胀满，认真摆动腰身取悦着底下的${player_name}。`,
          );
        }
        kojo.骑乘位肛交 = 4;
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.骑乘位肛交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔、等一下……屁股里怎么又胀又发麻，别在底下乱动啊！」`);
        await era.printAndWait(
          `从后庭传来的奇异刺激打乱了${target_name}的步调，让原本克制的呼吸漏出了几声轻哼。`,
        );
        kojo.骑乘位肛交 = 3;
      } else if (kojo.骑乘位肛交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「痛死了……你别往上顶！要被撑坏了，快停手！」`);
        await era.printAndWait(
          `${target_name}疼得紧锁眉头，双手死撑着${player_name}的胸口，艰难地控制着下沉的深浅。`,
        );
        kojo.骑乘位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 37) {
    if (kojo.肛门侍奉 == 0 && allow_legacy_resist_first(target)) {
      if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「要舔那种地方？行吧，反正脸皮早就练厚了，这差事交给${sc()}就是。」`);
      } else {
        await era.printAndWait(`「拿舌头伺候后面？你的脑子到底怎么长的，这种事${sc()}想都没想过！」`);
      }
      kojo.肛门侍奉 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) == 5 &&
        (kojo.肛门侍奉 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……咕啾……原来魔王大人这里也敏感得要命啊？呵，这下把柄可落到${sc()}手里了♡」`);
        kojo.肛门侍奉 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) == 5 &&
        (kojo.肛门侍奉 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.print(`「既然是魔王大人想要的，${sc()}就认真伺候到底……别忍着，舒服就出声啊。」`);
        kojo.肛门侍奉 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.肛门侍奉 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……舌头往那种地方钻，舔得${sc()}舌根都发麻了……差不多了吧。」`);
        kojo.肛门侍奉 = 3;
      } else if (kojo.肛门侍奉 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「凭什么非得干这种恶心事……唔、别按头！」`);
        kojo.肛门侍奉 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 40) {
    if (
      kojo.打屁股 == 0 &&
      !(era0(`talent:${target}:76`) || era0(`talent:${target}:85`))
    ) {
      await era.printAndWait(`「喂、你当我是三岁小孩吗？居然敢打屁股，松手……嘶、混账！」`);
      await era.printAndWait(
        `被当成顽劣孩童般按着拍打臀部，${target_name}又羞又恼地瞪圆了眼睛。`,
      );
      kojo.打屁股 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.打屁股 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哈啊、就这点力气也想教训人？拍得又辣又麻，再来几下才够本啊♡」`);
        await era.printAndWait(
          `清脆的拍击声接连响起，${target_name}不但没退缩，反倒在火辣的痛感里眼尾发亮，越挨打越起劲。`,
        );
        kojo.打屁股 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.打屁股 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嘶……魔王大人下手真狠，火辣辣的……可怎么越打越让人发软呢♡」`);
        await era.printAndWait(
          `伴着清脆的啪啪声，${target_name}脸颊泛起红潮，竟在痛楚与羞耻里透出几分奇异的雀跃。`,
        );
        kojo.打屁股 = 4;
        return 0;
      } else if (
        era0(`mark:${target}:0`) == 3 &&
        era0(`mark:${target}:2`) == 3 &&
        (kojo.打屁股 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……嘶……打够了没有……」`);
        await era.printAndWait(
          `${target_name}紧闭双眼咬着下唇，强忍着臀部火辣的痛感与屈辱，身子绷得发抖。`,
        );
        kojo.打屁股 = 3;
        return 0;
      } else if (kojo.打屁股 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「混账！放开${sc()}！这巴掌你给我记着……嘶！」`);
        kojo.打屁股 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 41) {
    if (kojo.鞭 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「鞭子？行啊，让${sc()}瞧瞧魔王大人这手准头，打歪了可不算数♡」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「居然把鞭子都搬出来了？行吧，先说好，打狠了${sc()}可要记账找你讨回来的。」`);
      } else {
        await era.printAndWait(`「连鞭子都用上了？怎么，嘴上占不到便宜，就只剩这招下三滥的了？」`);
      }
      kojo.鞭 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (kojo.鞭 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯啊……再狠一点嘛，这点劲儿连利息都不够，魔王大人别藏着掖着了♡」`);
        kojo.鞭 = 9;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.鞭 <= 7 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嘶……痛是真痛，可浑身发烫也是真的……魔王大人这笔买卖算得可真精♡」`);
        kojo.鞭 = 8;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.鞭 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「${sc()}帮你数着呢……一下、两下……嗯啊，这下力道正好♡」`);
        kojo.鞭 = 7;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (kojo.鞭 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人，往${sc()}自己看不见的地方抽吧……省得回头照镜子还要被你笑话。」`);
        kojo.鞭 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.鞭 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嘶……下手真不客气啊。换别人敢这么抽${sc()}早翻脸了，也就你仗着${sc()}拿你没办法。」`);
        kojo.鞭 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.鞭 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「来吧，${sc()}把背挺直了。回头擦药的活儿，魔王大人自己包圆哦。」`);
        kojo.鞭 = 4;
      } else if (
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.鞭 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……打都打了，好歹落得整齐点……别、别胡乱甩啊，嘶！」`);
        kojo.鞭 = 3;
      } else if (kojo.鞭 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「嘶！……哼，就这点本事？抽吧，${sc()}要是吭一声求饶算你赢！」`);
        kojo.鞭 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 42) {
    if (kojo.针 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「针？哟，魔王大人还会玩这种精细活？扎对了地方，${sc()}可就不客气地叫给你听咯♡」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「魔王大人，先透个底，这针打算往哪儿落？好让${sc()}提前咬紧牙呀。」`);
      } else {
        await era.printAndWait(`「拿根针就想吓唬谁？怎么，堂堂魔王就这点上不了台面的折腾法子？」`);
      }
      kojo.针 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (kojo.针 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……又尖又麻，脑子反倒更清醒了……再来一针，别让热劲儿散了♡」`);
        kojo.针 = 9;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.针 <= 7 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「挑个${sc()}够不着的地方扎吧，省得${sc()}忍不住自己去拔♡」`);
        kojo.针 = 8;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.针 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「别光举着吓唬人呀，手稳点，痛快扎下来吧♡」`);
        kojo.针 = 7;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (kojo.针 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人，慢点推进去……这样${sc()}才能把你的手劲儿记得清清楚楚。」`);
        kojo.针 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.针 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嘶……针尖挑起皮肉那下，${sc()}后背都冒冷汗了。你可别手抖啊。」`);
        kojo.针 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.针 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「行，再来一针。${sc()}一针一针给你记着数，回头每针换一个条件。」`);
        kojo.针 = 4;
      } else if (
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.针 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「唔……趁那股发麻的痛还没退……别、别磨蹭，快点！」`);
        kojo.针 = 3;
      } else if (kojo.针 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「嘶！……手放稳点行不行！拿这玩意儿乱扎，你到底懂不懂分寸！」`);
        kojo.针 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 43 && era0(`tequip:${target}:43`)) {
    if (kojo.眼罩 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「蒙上眼睛？哟，魔王大人这是打算趁黑偷袭，还是怕被${sc()}看穿脸色呀♡」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「非要蒙上不可吗？看不见你的表情，${sc()}可就没法猜你下一步要干嘛了。」`);
      } else {
        await era.printAndWait(`「遮住${sc()}的眼睛？哼，怎么，连跟${sc()}对视的胆子都没有？」`);
      }
      kojo.眼罩 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (kojo.眼罩 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「眼前一黑，耳朵和皮肤倒灵光得不行……魔王大人，下一个要碰哪儿呀♡」`);
        kojo.眼罩 = 9;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 7 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人，好歹吭一声嘛……让${sc()}听声辨位，看看你躲在哪边♡」`);
        kojo.眼罩 = 8;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.眼罩 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「看不见反而更带劲了，光听你的呼吸，${sc()}就知道你在打什么算盘♡」`);
        kojo.眼罩 = 7;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (kojo.眼罩 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人，一直跟${sc()}说话好不好？听着你的声音，${sc()}就踏实多了。」`);
        kojo.眼罩 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「别悄悄绕到后头去啊，你的脚步声${sc()}听得一清二楚。」`);
        kojo.眼罩 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.眼罩 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「蒙着倒也不坏……省得对上你的脸，${sc()}装出来的镇定一下就破功了。」`);
        kojo.眼罩 = 4;
      } else if (
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……把、把手搭在${sc()}肩上，至少让${sc()}知道你站哪儿……别装神弄鬼的。」`);
        kojo.眼罩 = 3;
      } else if (kojo.眼罩 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「切，黑着就黑着，你以为蒙住眼睛就能让${sc()}乱了阵脚？」`);
        kojo.眼罩 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 43 && era0(`tequip:${target}:43`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (kojo.眼罩着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「摘下来啦？真可惜，${sc()}正猜得起劲呢，脸红的样子全被你看见咯♡」`);
      kojo.眼罩着脱 = 3;
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (kojo.眼罩着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「终于肯摘了？光有点刺眼……嗯，还是看着魔王大人的脸更顺心。」`);
      kojo.眼罩着脱 = 2;
    } else if (kojo.眼罩着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「总算拿开了。怎么，刚才趁黑占够便宜了？」`);
      kojo.眼罩着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 44 && era0(`tequip:${target}:44`)) {
    if (kojo.绳子 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「绳子？来吧，让${sc()}见识见识魔王大人的手艺，绑松了${sc()}可要反客为主哦♡」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「魔王大人，商量个事儿，给${sc()}留一只手成不成？全绑死了待会儿连抱你都够不着。」`);
      } else {
        await era.printAndWait(`「拿绳子绑人？哼，是对自己没信心，怕不捆住${sc()}就压不住场子？」`);
      }
      kojo.绳子 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (kojo.绳子 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「这结打得真利落，专门练过吧？勒得${sc()}动弹不得，心里反倒痒得厉害♡」`);
        kojo.绳子 = 9;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.绳子 <= 7 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……绳子一收紧，连喘气都得掂量着来，魔王大人真会拿捏人♡」`);
        kojo.绳子 = 8;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.绳子 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「捆成这样，${sc()}就算想捣乱也只剩一张嘴能用了……要不你来堵堵看？♡」`);
        kojo.绳子 = 7;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (kojo.绳子 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人，胸口这道结松半指呗？勒太紧，${sc()}连叫你名字都喘不上气。」`);
        kojo.绳子 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.绳子 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……手腕磨得直发热，你绑人的手艺是越来越熟练了啊。」`);
        kojo.绳子 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.绳子 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「绑就绑吧，反正换作是你，${sc()}本来也没打算跑。」`);
        kojo.绳子 = 4;
      } else if (
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.绳子 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「唔……勒得这么死，明天肯定留印子……你就是故意的吧！」`);
        kojo.绳子 = 3;
      } else if (kojo.绳子 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「绑吧绑吧，反正你绑得住${sc()}的手脚，也绑不住${sc()}脑子转。」`);
        kojo.绳子 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 44 && era0(`tequip:${target}:44`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (kojo.绳子着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「解开啦？手腕都麻了，魔王大人得帮${sc()}揉回来才算公平♡」`);
      kojo.绳子着脱 = 2;
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (kojo.绳子着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「先松手腕那道结呀……嗯，总算活过来了，刚才可真够紧的。」`);
      kojo.绳子着脱 = 2;
    } else if (kojo.绳子着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「哼，总算肯解开了。勒出这么深的红印，这笔账${sc()}先记下。」`);
      kojo.绳子着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 45 && era0(`tequip:${target}:45`)) {
    if (kojo.口塞 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「口塞？哟，魔王大人这是怕${sc()}嘴太利索，打算先封住${sc()}的嘴再动手？行啊，看谁先忍不住♡」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「等等，先让${sc()}说完这句再塞，真堵上了，待会儿可就没人替你出馊主意咯。」`);
      } else {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「要拿这玩意儿堵${sc()}的嘴？哼，吵不过就用强，魔王大人还真是输不起啊。」`);
      }
      kojo.口塞 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (kojo.口塞 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……嗯呜……♡」`);
        await era.printAndWait(`${target_name}含紧口塞，眼尾弯出狡黠的弧度，冲着${player_name}挑了挑眉，亮晶晶的水光顺着嘴角滑过皮带。`);
        kojo.口塞 = 9;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.口塞 <= 7 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「呜……唔嗯……」`);
        await era.printAndWait(`${target_name}咽不下嘴里的津液，干脆仰起下巴顺势吞咽，眼底泛着挑衅似的笑意直勾勾盯住${player_name}。`);
        kojo.口塞 = 8;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.口塞 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯呜……唔……♡」`);
        await era.printAndWait(`${target_name}鼓了鼓腮帮子，满肚子调侃的话全被口塞堵在里头，只能朝${player_name}眨巴着眼睛哼出带笑的鼻音。`);
        kojo.口塞 = 7;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (kojo.口塞 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……嗯……」`);
        await era.printAndWait(`${target_name}乖乖含住口塞，仰起脸定定看着${player_name}，眼波里藏着促狭的笑意，用眼神示意下一步。`);
        kojo.口塞 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.口塞 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「呜唔……嗯呜……」`);
        await era.printAndWait(`${target_name}喉间滚出几声含糊闷哼，偏过头拿额角轻蹭${player_name}的手背，神色又恼又认栽。`);
        kojo.口塞 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.口塞 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……呜……」`);
        await era.printAndWait(`${target_name}抿紧唇角含着口塞，朝${player_name}递去一个无奈又带点嗔怪的眼神，呼吸慢慢匀了下来。`);
        kojo.口塞 = 4;
      } else if (
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.口塞 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔唔……呜……」`);
        await era.printAndWait(`${target_name}皱起眉抬手扯了扯脑后的绑带，眼底闪过藏不住的慌乱，喉咙里却压不住地漏出闷哼。`);
        kojo.口塞 = 3;
      } else if (kojo.口塞 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……唔呜！」`);
        await era.printAndWait(`${target_name}狠狠瞪住${player_name}，牙关咬得口塞咯吱作响，满眼都是骂不出口的火气。`);
        kojo.口塞 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 45 && era0(`tequip:${target}:45`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (kojo.口塞着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「哈啊……舌头都麻了。憋了半天没说话，魔王大人可得听${sc()}加倍补回来♡」`);
      kojo.口塞着脱 = 3;
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (kojo.口塞着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「呼……先让${sc()}喘匀这口气。刚才满脑子吐槽没处说，差点憋坏了。」`);
      kojo.口塞着脱 = 2;
    } else if (kojo.口塞着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「咳……总算拿掉了。堵得住嘴，可堵不住${sc()}心里怎么编排你。」`);
      kojo.口塞着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 46 && era0(`tequip:${target}:46`)) {
    if (kojo.灌肠肛塞 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「灌肠？哟，这花样${sc()}还真没领教过。行啊，倒要看看能折腾出什么名堂♡」`);
        await era.printAndWait(
          `面对没试过的新玩法，${target_name}眼底反而亮起兴致勃勃的光……`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「话是这么说，清理干净确实省事……可这种狼狈样，${sc()}还是不太想让你盯着看啊。」`);
        await era.printAndWait(
          `比起灌肠本身的不适，${target_name}显然更在意自己在${master_name}眼里的体面……`,
        );
      } else {
        await era.printAndWait(
          `「滚开！你脑子里除了这些下作花样就装不下别的了？……唔！混账！」`,
        );
      }
      kojo.灌肠肛塞 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.灌肠肛塞 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「哈啊……肚子里涨得满满的……明明羞得要命，偏偏舒服得停不下来♡」`,
        );
        await era.printAndWait(
          `${target_name}喘得断断续续，眼角泛红，已然沉迷在后穴被撑满的酥胀里……`,
        );
        kojo.灌肠肛塞 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.灌肠肛塞 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「哈啊……好胀……感觉下一秒就要兜不住了……魔王大人，你算准了${sc()}忍不住吧♡」`,
        );
        await era.printAndWait(
          `后穴被塞满撑开的胀意不断翻涌，${target_name}咬着唇低低喘息……`,
        );
        kojo.灌肠肛塞 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.灌肠肛塞 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「哈啊……不、不行了，连这种事都觉得舒服……魔王大人，别光看着笑啊♡」`,
        );
        await era.printAndWait(
          `胀满的刺激猛烈得压不住，${target_name}耳根通红，下意识喊出了魔王大人的名字……`,
        );
        kojo.灌肠肛塞 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.灌肠肛塞 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「哈啊……好胀……行，为了配合你，${sc()}咬牙忍着就是……唔！」`,
        );
        await era.printAndWait(
          `${target_name}额角渗出冷汗，死死咬紧牙关忍耐着翻涌的排泄感……`,
        );
        kojo.灌肠肛塞 = 4;
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.灌肠肛塞 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哈啊……别、别再往里灌了……奇怪的感觉压不住了……唔啊！」`);
        await era.printAndWait(
          `异样的鼓胀夹杂着快感袭来，${target_name}咬紧下唇勉强撑着……`,
        );
        kojo.灌肠肛塞 = 3;
      } else if (kojo.灌肠肛塞 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(
          `「这、这笔羞辱账……${sc()}迟早加倍讨回来……唔！混蛋！」`,
        );
        await era.printAndWait(
          `异样的鼓胀与剧痛同时翻涌，让${target_name}脸色发白，咬牙挤出屈辱的低骂……`,
        );
        kojo.灌肠肛塞 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 46 && era0(`tequip:${target}:46`) == 0) {
    if (era0(`talent:${target}:76`) == 1) {
      if (era0(`abl:${target}:3`) >= 3 && era0(`abl:${target}:21`) >= 3) {
        await era.printAndWait(
          `「呀啊！看清楚了没，魔王大人……全、全泄出来了……啊，太爽了♡」`,
        );
        await era.printAndWait(
          `${target_name}干脆破罐破摔，眼波流转地展示着宣泄的模样，喉间溢出放浪的喘吟……`,
        );
        if (era0(`exp:${target}:53`) >= 5) {
          await era.print(
            `从那已经彻底张开的后穴深处，甚至还能看见仍在抽搐收缩的肠壁……`,
          );
        }
      } else {
        await era.printAndWait(
          `「呜啊……全排出来了……啧，身上弄得一团糟，待会儿你得帮${sc()}洗干净♡」`,
        );
        await era.printAndWait(
          `虽然丑态毕露，${target_name}比起害臊，看起来更在意身上弄脏了……`,
        );
      }
    } else if (era0(`talent:${target}:85`) == 1) {
      if (era0(`abl:${target}:3`) >= 3 && era0(`abl:${target}:21`) >= 3) {
        await era.printAndWait(
          `「啊、出来了……真丢人，可这股松快劲儿怎么这么要命……嗯啊♡」`,
        );
        await era.printAndWait(
          `宣泄的快感冲垮了顾忌，${target_name}控制不住地低吟出声，顾不上遮掩脸红……`,
        );
      } else {
        await era.printAndWait(
          `「啊……出来了……喂，魔王大人，快把头转过去啊，这种样子不准看！」`,
        );
        await era.printAndWait(
          `在魔王大人面前失了体面，${target_name}又窘又恼，连耳尖都烧红了……`,
        );
      }
    } else if (era0(`abl:${target}:3`) >= 3 && era0(`abl:${target}:21`) >= 3) {
      await era.printAndWait(`「啊……停不下来……怎么会这么……嗯啊……」`);
      await era.printAndWait(
        `古怪的宣泄感与羞耻搅在一起，${target_name}唇间漏出含糊的喘息……`,
      );
    } else {
      await era.printAndWait(
        `「别、别看过来！……混账，居然逼人干这种事……唔啊！」`,
      );
      await era.printAndWait(
        `被迫当众排泄，${target_name}气得浑身发抖，眼底烧着藏不住的怒火……`,
      );
    }
  }

  if (era_flag.selectcom == 55 || era_flag.selectcom == 200) {
    if (kojo.放置PLAY == 0) {
      mark_first_played();
      if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「哦，故意把${sc()}晾在这儿？行啊，比耐性是吧，${sc()}可不会先开口求你。」`);
      } else {
        await era.printAndWait(`「晾着正好，耳根清净。你以为冷落两下就能拿捏${sc()}？」`);
      }
      kojo.放置PLAY = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`palam:${target}:5`) >= PALAMLV[3] &&
        (kojo.放置PLAY <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「喂，魔王大人……算你赢行了吧，快回来。屋里静得连心跳声都吵死人了。」`);
        kojo.放置PLAY = 4;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.放置PLAY <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「啧……你一走开，身上反倒烧得更厉害了，这招欲擒故纵真够损的。」`);
        kojo.放置PLAY = 3;
      } else if (kojo.放置PLAY <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「还没回来？行，${sc()}正好盘算盘算待会儿怎么找补。」`);
        kojo.放置PLAY = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 56 || (era_flag.selectcom >= 201 && era_flag.selectcom <= 207)) {
    if (kojo.交谈 == 0) {
      mark_first_played();
      if (era0(`tequip:${target}:53`)) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「正录着呢？巧了，正好替魔王大人做场免费宣传，省得外头那帮人不懂行♡」`,
          );
          await era.printAndWait(
            `${target_name}利落地换了个挑逗的姿势，冲着镜头弯起狡黠的笑眼。`,
          );
          await era.printAndWait(
            `「还在地面上苦熬的各位，能刷到这段影像算你们撞大运，这可是魔神赏的眼福。」`,
          );
          await era.printAndWait(
            `「真痛快全在魔王身边，外头吹得天花乱坠的『正义』，不过是糊弄傻子的空头支票。」`,
          );
          await era.printAndWait(
            `「${sc()}懒得废话，口说无凭，接下来就请各位睁大眼睛验货吧♡」`,
          );
          await era.printAndWait(
            `说完，${target_name}双颊泛起绯红，眼底满是对接下来戏码的跃跃欲试……`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「在录像？那正好，让${sc()}替魔王大人好好替这儿打个招牌。」`,
          );
          await era.printAndWait(
            `${target_name}煞有介事地端正坐姿，神情认真得像是要登台演说。`,
          );
          await era.printAndWait(
            `「还在地面上奔波的各位，能看见这段影像，可得好好掂量掂量里头的门道。」`,
          );
          await era.printAndWait(
            `「以前${sc()}也信过那套『正义』说辞，结果回头一看，全是拿来套牢老实人的空话。」`,
          );
          await era.printAndWait(
            `「真想活得痛快自在，跟着魔王大人才是划算买卖，早点看明白早点享福。」`,
          );
          await era.printAndWait(
            `说完，${target_name}冲镜头眨了眨眼，一脸替魔王招兵买马的得意劲儿……`,
          );
        } else {
          await era.printAndWait(
            `「有这闲工夫，怎么不去拍迷宫里魔物被勇者收拾的惨样？那可比这有看头多了。」`,
          );
          await era.printAndWait(
            `除了句句带刺的冷嘲热讽，${target_name}半句配合的意思也没有……`,
          );
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「哟，这节骨眼拉${sc()}闲聊？怎么，魔王大人是想现场考考${sc()}的骚话功底？」`,
          );
          await era.printAndWait(
            `${target_name}露出看穿一切的笑意，眼波流转地打量着${player_name}……`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          if (era_flag.assiplay) {
            await era.printAndWait(
              `「嗯？同在魔王大人手下办事，互相通个气也不赖，聊什么？」`,
            );
            await era.printAndWait(
              `${target_name}略一思索，饶有兴致地和${player_name}攀谈起来……`,
            );
          } else {
            await era.printAndWait(
              `「想聊天？行啊，你想套什么话尽管问，${sc()}看心情答你。」`,
            );
            await era.printAndWait(
              `${target_name}笑得眉眼弯弯，自然地凑到${player_name}身侧低声打趣起来……`,
            );
          }
        } else {
          await era.printAndWait(
            `「省省吧，${sc()}这脑子金贵着呢，没空拿来跟废话打交道。」`,
          );
          await era.printAndWait(
            `${target_name}偏过头去，嘴上毫不留情地泼着冷水……`,
          );
        }
      }
      kojo.交谈 = 1;
      return 0;
    } else {
      if (era0(`tequip:${target}:53`)) {
        if (
          era0(`talent:${target}:76`) == 1 &&
          (kojo.交谈 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「上回那段水晶球影像，各位看了之后身下有没有发热呀？」`,
          );
          await era.printAndWait(
            `「要是有感觉，恭喜你眼光不差，这边大门常开，随时欢迎来凑热闹♡」`,
          );
          await era.printAndWait(
            `「要是还嘴硬说没感觉，那就接着睁大眼睛看，看你能装到什么时候。」`,
          );
          await era.printAndWait(
            `${target_name}兴致勃勃地对着镜头招揽人气，活脱脱一副金牌说客的架势……`,
          );
          kojo.交谈 = 4;
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          (kojo.交谈 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(
            `「身体想什么可骗不了人，饿了找吃的，冷了烤火，天经地义。」`,
          );
          await era.printAndWait(
            `「外头那几句干巴巴的规矩，凭什么管住${sc()}们本来的天性？」`,
          );
          await era.printAndWait(
            `「别再被人当傻子糊弄了，投奔魔王大人，才是真正划算的出路。」`,
          );
          await era.printAndWait(
            `${target_name}把一张利嘴全用在了替魔王游说造势上，说得头头是道……`,
          );
          kojo.交谈 = 3;
        } else if (kojo.交谈 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(
            `「该不会是正经本事找不到人搭理，才只能靠强迫过瘾吧？啧，真够寒酸的。」`,
          );
          await era.printAndWait(
            `${target_name}语调平平，说出来的字句却句句往人肺管子上戳……`,
          );
          kojo.交谈 = 2;
        }
      } else {
        if (
          era0(`talent:${target}:76`) == 1 &&
          (kojo.交谈 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(
            `「喂，${sc()}都热成这样了还聊天？魔王大人要真闲得慌，不如干点更实在的？」`,
          );
          await era.printAndWait(
            `${target_name}慢条斯理地抚过发烫的肌肤，斜睨着${player_name}发出明晃晃的邀请……`,
          );
          kojo.交谈 = 4;
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          (kojo.交谈 <= 2 || game.kojo.口上开关 == 2)
        ) {
          if (era_flag.assiplay) {
            await era.printAndWait(
              `「行啊，正好切磋切磋怎么把魔王大人伺候得服服帖帖，别藏私哦。」`,
            );
            await era.printAndWait(
              `${target_name}琢磨着话头，兴致盎然地和${player_name}聊了起来……`,
            );
          } else {
            await era.printAndWait(
              `「聊天？好啊，轮到${sc()}盘问了，魔王大人把自己的老底多透一点呗。」`,
            );
            await era.printAndWait(
              `${target_name}眉眼弯起，熟稔地倚在${player_name}身旁轻声说笑起来……`,
            );
          }
          kojo.交谈 = 3;
        } else if (kojo.交谈 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「省点口水吧，跟这种货色搭话纯属折损${sc()}的智商。」`);
          await era.printAndWait(
            `${target_name}神色淡淡，把毒舌功夫发挥得滴水不漏……`,
          );
          kojo.交谈 = 2;
        }
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 123) {
    if (kojo.乳夹口交 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「胸口夹着东西还要${sc()}用嘴伺候？魔王大人这算盘打得真响，一份工赚两份乐子呢♡」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「魔王大人，夹子先松一格呗？扯得太紧，${sc()}待会儿含不住可别怪${sc()}。」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「唔……胸口一扯，嘴上就分神……你就是故意刁难人吧……」`);
      } else {
        await era.printAndWait(`「切，夹就夹，用嘴就用嘴，你以为这样就能让${sc()}手忙脚乱？」`);
      }
      kojo.乳夹口交 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.乳夹口交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……乳尖一晃一扯，舌头跟着就乱了……嗯啊，两边一起发麻真要命♡」`);
        kojo.乳夹口交 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.乳夹口交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人，别两头一起折腾呀……${sc()}脑子都要转不过弯了。」`);
        kojo.乳夹口交 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.乳夹口交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……嘴里含着，胸前还挂着夹子……这副模样也太丢脸了……」`);
        kojo.乳夹口交 = 3;
      } else if (kojo.乳夹口交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……少得意，不过是两头凑一起罢了……」`);
        kojo.乳夹口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 125) {
    if (kojo.口交时自慰 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「一边含着你的，一边自己动手？魔王大人真会出考题，那${sc()}可要拿个满分给你看咯♡」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「魔王大人，先容${sc()}腾出嘴行不行？两头一块儿忙活，顾此失彼可不划算。」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「唔……手上摸着自己，嘴里还得顾着你……脑子都要打结了……」`);
      } else {
        await era.printAndWait(`「哼，自己动手就自己动手，总比让你乱碰强。」`);
      }
      kojo.口交时自慰 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.口交时自慰 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……底下先软得一塌糊涂，嘴里光顾着含着不动了……魔王大人帮${sc()}一把嘛♡」`);
        kojo.口交时自慰 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.口交时自慰 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「别催别催，两头都要兼顾，${sc()}又不是三头六臂……」`);
        kojo.口交时自慰 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.口交时自慰 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……上下一起发软，连换气都乱了套……可恶……」`);
        kojo.口交时自慰 = 3;
      } else if (kojo.口交时自慰 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……别盯着${sc()}的手看！」`);
        kojo.口交时自慰 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 126) {
    if (kojo.手搓口交 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「手要搓，嘴还要含，魔王大人胃口可真不小……行，那${sc()}可要加倍收利息咯♡」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「两只手都得派上用场？魔王大人还真是不放过${sc()}一点力气啊。」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「唔……手一加快，嘴上就跟不上了……慢点动啊！」`);
      } else {
        await era.printAndWait(`「行，搓就搓，左右都是${sc()}自己的手，省得你没完没了。」`);
      }
      kojo.手搓口交 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.手搓口交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……掌心搓出来的水声，${sc()}自己听着都脸热……你腰怎么抖起来了呀♡」`);
        kojo.手搓口交 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.手搓口交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人，别顶那么急……手嘴一块儿忙，${sc()}快跟不上趟了。」`);
        kojo.手搓口交 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.手搓口交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……手嘴齐上阵，脑子里全嗡嗡响……真难缠……」`);
        kojo.手搓口交 = 3;
      } else if (kojo.手搓口交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……少催，手酸着呢……」`);
        kojo.手搓口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 127) {
    if (kojo.真空口交 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「要${sc()}往死里吸？行啊，待会儿魔王大人要是腿软，可别怪${sc()}下手太狠♡」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「吸这么狠，喘不上气的可还是${sc()}……行吧，先说好，累了要歇会儿的。」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「唔……脸颊都吸得陷进去了……这力道够不够你受的……」`);
      } else {
        await era.printAndWait(`「切，要吸就吸，早点完事早点清净。」`);
      }
      kojo.真空口交 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.真空口交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……吸得喉咙直发紧，连你抖得那几下都尝得一清二楚♡」`);
        kojo.真空口交 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.深喉 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哈……先让${sc()}换口气，紧接着再伺候你。」`);
        kojo.真空口交 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.真空口交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        kojo.真空口交 = 3;
      } else if (kojo.真空口交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……吸干抹净了，这下满意了没？」`);
        kojo.真空口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 69) {
    if (kojo.六九式 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「摆这个姿势？哟，咱们来比比谁先扛不住啊，小心${sc()}忍不住轻咬一口哦♡」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「凑这么近互相伺候，太犯规了吧……魔王大人，你不准光顾着弄${sc()}自己躲懒哦。」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「唔……上下两头都让人看个精光……这姿势也太刁钻了……」`);
      } else {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「哼，脸埋下去眼不见为净，谁怕谁啊。」`);
      }
      kojo.六九式 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.六九式 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……嘴上正占上风呢，腰下就被你搅乱了……魔王大人真赖皮♡」`);
        kojo.六九式 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.六九式 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「慢、慢点舔啊……待会儿${sc()}一哆嗦咬着你，可不赔医药费。」`);
        kojo.六九式 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.六九式 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……顾得了上头就顾不了下头……你别乱动啊！」`);
        kojo.六九式 = 3;
      } else if (kojo.六九式 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……别趁机占便宜！」`);
        kojo.六九式 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 124) {
    if (kojo.深喉 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「怕太深了？少小看人，${sc()}这嗓子眼吞得下，就怕魔王大人顶不住♡」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「魔王大人，手别死按着${sc()}后脑勺呀，猛地一顶真会呛着的。」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「唔……直接顶到嗓子眼了……眼泪止不住往下冒，真狼狈……」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「来吧，要多深随你，${sc()}要是躲一下算${sc()}输。」`);
      }
      kojo.深喉 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.深喉 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……喉咙一收紧，魔王大人那点反应全露馅了呢♡」`);
        kojo.深喉 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.真空口交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「别急，让${sc()}自己找准角度……这样才吞得顺当嘛。」`);
        kojo.深喉 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.深喉 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……整根都吞进去了……鼻尖都顶着你了……」`);
        kojo.深喉 = 3;
      } else if (kojo.深喉 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔咳……你就不能轻点？」`);
        kojo.深喉 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 80) {
    if (kojo.强制口交 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「直接按着${sc()}的头来？哟，魔王大人今天够霸道的，行，随你折腾♡」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「唔……头被死死按下去，鼻尖贴着你的小腹……一点空当都不给留……」`);
      } else {
        await era.printAndWait(`「切，按吧按吧，反正按着${sc()}也死不了人，看你能嚣张多久。」`);
      }
      kojo.强制口交 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.强制口交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……被你按着撞进来，反倒省得${sc()}自己费心思找准头了♡」`);
        kojo.强制口交 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (kojo.强制口交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「魔王大人，让${sc()}的手扶着你的膝盖呗？不然重心全被你带跑了。」`);
        kojo.强制口交 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.强制口交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……嘴被撑得满满的，连句抗议都挤不出来……」`);
        kojo.强制口交 = 3;
      } else if (kojo.强制口交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……混账，按太狠了！」`);
        kojo.强制口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 87) {
    const { piercing_state } = require('#/system/train/piercing-state');
    const P = piercing_state.p;

    if (kojo.穿环 == 0) {
      mark_first_played();
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        await era.printAndWait(`「挑着有外人在场的时候穿环？魔王大人这坏心眼，真是算计到骨子里了。」`);
      } else if (era0(`talent:${target}:76`) == 1) {
        if (chara(target).train.穿环状态 & P) {
          await era.printAndWait(`皮肤初次被刺穿，${target_name}眉尖一蹙，很快又挑起嘴角。`);

          if (P == 1) {
            await era.printAndWait(`「嘶……这里一下就敏感得不行了。魔王大人，要不要顺手拉一下试试手感？♡」`);
          } else if (P == 2) {
            await era.printAndWait(`「肚脐上嵌颗宝石？眼光倒不赖，回头照起影像来肯定够抢眼♡」`);
          } else if (P == 4) {
            await era.printAndWait(`「挂上这个，谁扫一眼都知道${sc()}被魔王大人调教成什么样了呢♡」`);
          } else if (P == 8) {
            if (era0(`talent:${target}:121`) || era0(`talent:${target}:122`)) {
              await era.printAndWait(`「嗯……连这根上面都肯下功夫挂环，魔王大人的癖好还真够刁钻♡」`);
            } else {
              await era.printAndWait(`「阴蒂上挂环……哟，魔王大人这是怕别人不知道${sc()}的归属，专门打的烙印？♡」`);
            }
          } else if (P == 16) {
            await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「怎么样，魔王大人，舌头上戴环配${sc()}这张利嘴，是不是绝配？」`);
          } else if (P == 32) {
            await era.printAndWait(`「喂，不亲自凑过来亲一口，验验这枚唇环的手感吗？♡」`);
          } else if (P == 64) {
            await era.printAndWait(`「鼻子上挂环……行啊，牵绳子的时候倒是省事多了♡」`);
          }
        } else {
          await era.printAndWait(`${target_name}皱了皱眉，咬牙忍下皮肤被刺穿的锐痛……`);
        }
      } else if (era0(`talent:${target}:85`) == 1) {
        if (chara(target).train.穿环状态 & P) {
          await era.printAndWait(`皮肤初次被刺穿，${target_name}咬紧嘴唇，硬是没哼出一声。`);

          if (P == 1) {
            await era.printAndWait(`「嘶……拿乳头收你这份礼，魔王大人可真是别出心裁♡」`);
          } else if (P == 2) {
            await era.printAndWait(`「肚脐上挂环，倒还挺时髦的。怎么样，魔王大人觉得合眼缘吗？」`);
          } else if (P == 4) {
            await era.printAndWait(`「唔……这样一来，${sc()}从里到外可就都刻上你的记号了。」`);
          } else if (P == 8) {
            if (era0(`talent:${target}:121`) || era0(`talent:${target}:122`)) {
              await era.printAndWait(`「嘶……连这种要命的地方都不放过，你这占有欲也太直白了。」`);
            } else {
              await era.printAndWait(`「行吧，这枚环就算${sc()}归你的凭据，回头可别赖账♡」`);
            }
          } else if (P == 16) {
            await era.printAndWait(`「魔王大人，舌头上多了这玩意儿，待会儿接吻的时候……会不会更带劲？」`);
          } else if (P == 32) {
            await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「嘴唇上的环，要挂就得魔王大人亲手替${sc()}扣上才算数。」`);
          } else if (P == 64) {
            await era.printAndWait(`「鼻环呀……真拿你没办法，${sc()}好好戴着就是了。」`);
          }
        } else {
          await era.printAndWait(`${target_name}攥紧掌心，硬是没让痛色在脸上露分毫……`);
        }
      } else {
        if (chara(target).train.穿环状态 & P) {
          await era.printAndWait(`皮肤初次被刺穿，${target_name}浑身一僵，随即狠狠瞪了过来。`);

          if (P == 1) {
            await era.printAndWait(`「往乳头上穿环？你的趣味还真是恶劣到家了！」`);
          } else if (P == 2) {
            await era.printAndWait(`「肚脐上打洞……哼，是故意让${sc()}连穿衣裳都硌得慌吗？」`);
          } else if (P == 4) {
            await era.printAndWait(`「阴唇上……！拿这种东西糟蹋人，你到底安的什么心！」`);
          } else if (P == 8) {
            if (era0(`talent:${target}:121`) || era0(`talent:${target}:122`)) {
              await era.printAndWait(`「唔……连这儿也穿？魔王大人是打算把${sc()}当成什么摆件来改吗！」`);
            } else {
              await era.printAndWait(`「阴蒂上穿环……你、你把${sc()}当成什么牲口了！」`);
            }
          } else if (P == 16) {
            await era.printAndWait(`「往舌头上穿环……怎么，怕${sc()}嘴太利索，故意让${sc()}话都说不利落？」`);
          } else if (P == 32) {
            await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「嘴唇上……哼，往后笑起来都硌嘴，你倒是挺会添堵。」`);
          } else if (P == 64) {
            await era.printAndWait(`「连鼻子也要挂一个？真拿${sc()}的身子当展品摆弄了。」`);
          }
        } else {
          await era.printAndWait(`${target_name}咬紧牙关，把那声痛呼硬生生咽了回去……`);
        }
      }
      kojo.穿环 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        await era.printAndWait(`「喂，让外人转过去！穿哪儿都行，别让他们站旁边当看客！」`);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.穿环 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (chara(target).train.穿环状态 & P) {
          if (P == 1) {
            await era.printAndWait(`「唔……就算有人盯着看，${sc()}照样把胸口挺过去给你穿……够大方吧♡」`);
          } else if (P == 2) {
            await era.printAndWait(`「肚脐上这颗正好露在外面，走哪儿都闪得人挪不开眼♡」`);
          } else if (P == 4) {
            await era.printAndWait(`「阴唇上的环走一步响一声，被谁听见都无所谓，反正都是魔王大人的手笔♡」`);
          } else if (P == 8) {
            if (era0(`talent:${target}:121`) || era0(`talent:${target}:122`)) {
              await era.printAndWait(`「连这儿都挂满环了，${sc()}现在活脱脱就是魔王大人摆在明处的私有物吧♡」`);
            } else {
              await era.printAndWait(`「阴蒂上再添一枚环……一碰就发麻，魔王大人可真会找地方下钩子♡」`);
            }
          } else if (P == 16) {
            await era.printAndWait(`「舌尖上的环叮当响，${sc()}开口说话的时候，魔王大人可要看仔细咯♡」`);
          } else if (P == 32) {
            await era.printAndWait(`「嘴唇上的环配${sc()}的笑，这副样子谁看了能不多瞄两眼♡」`);
          } else if (P == 64) {
            await era.printAndWait(`「鼻环也挂稳了，浑身上下叮叮当当，全写着魔王大人的名字呢♡」`);
          }
        } else {
          await era.printAndWait(`「唔……拆下来那下倒有点空落落的，下回要换更亮眼的款式哦♡」`);
        }
        kojo.穿环 = 4;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.穿环 <= 2 || game.kojo.口上开关 == 2)
      ) {
        if (chara(target).train.穿环状态 & P) {
          if (P == 1) {
            await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「魔王大人，这枚乳环挂得正点啊，省得待会儿磨得不舒服。」`);
          } else if (P == 2) {
            await era.printAndWait(`「肚脐上再添一颗？行，${sc()}替你好好收着，别弄丢了。」`);
          } else if (P == 4) {
            await era.printAndWait(`「那里呀……等一下，让${sc()}把腿再分开点，省得你下手别扭。」`);
          } else if (P == 8) {
            if (era0(`talent:${target}:121`) || era0(`talent:${target}:122`)) {
              await era.printAndWait(`「嘶……魔王大人手轻着点，这地方可经不起猛戳。」`);
            } else {
              await era.printAndWait(`「阴蒂上也来一枚……真拿你没办法，${sc()}好好戴着就是。」`);
            }
          } else if (P == 16) {
            await era.printAndWait(`「舌尖上戴着环，往后${sc()}说话你可得认真听，不准嫌大舌头。」`);
          } else if (P == 32) {
            await era.printAndWait(`「唇环挂这儿正好，凑近接吻的时候一下就能碰着。」`);
          } else if (P == 64) {
            await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「挂吧挂吧，反正脸皮早被你磨厚了，鼻环也不躲了。」`);
          }
        } else {
          await era.printAndWait(`「摘下来啦？总算能松快会儿，回头想挂再说吧。」`);
        }
        kojo.穿环 = 3;
      } else if (kojo.穿环 <= 1 || game.kojo.口上开关 == 2) {
        if (chara(target).train.穿环状态 & P) {
          if (P == 1) {
            await era.printAndWait(`「乳头上的环……走一步硌一下，你是生怕${sc()}忘了这笔账吧！」`);
          } else if (P == 2) {
            await era.printAndWait(`「肚脐上又来……行，随你折腾，看你能玩出什么花来。」`);
          } else if (P == 4) {
            await era.printAndWait(`「那种地方也要穿！……你就不能留点体面给人吗！」`);
          } else if (P == 8) {
            if (era0(`talent:${target}:121`) || era0(`talent:${target}:122`)) {
              await era.printAndWait(`「嘶……连这儿都快穿麻木了，针扎进去就剩一声闷响。」`);
            } else {
              await era.printAndWait(`「动手吧，这点疼${sc()}扛得住，别指望${sc()}求饶。」`);
            }
          } else if (P == 16) {
            await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「又要往舌头上穿？你就这么怕${sc()}把你怼得没话说！」`);
          } else if (P == 32) {
            await era.printAndWait(`「唔……唇上身上全是洞，你自己数得清挂了几个吗？」`);
          } else if (P == 64) {
            await era.printAndWait(`「连鼻子都挂满环了，你是打算把${sc()}当成什么来牵？」`);
          }
        } else {
          await era.printAndWait(`「哼，总算肯摘下来了。」`);
        }
        kojo.穿环 = 2;
      }
    }
    return 0;
  }

  return 0;
}

/**
 * kojo_message_palamcng_15：参数变动口上。ASSI/ASSIPLAY
 * 整行注释，仅 TEQUIP:45 口塞检查。P = PALAM+UP vs PALAMLV[2]。
 *
 * == C 类加厚（只走「同处多变体」）==
 * 块数、轴、阈值、分支序、置位语义一个都没动 —— 九个块仍是
 * 润滑(3)/欲情(5)/耻情(8)/恐怖(10) + 四种 nowex 绝顶 + 处女丧失。
 * 加厚只在**既有分支内部**做两件事：
 *   ① 原来只出一句的地方改成 `[原句, 变体, 变体][rand_n(3)]`
 *      （原句逐字保留在数组第 0 位，只是可能不再每次都出现）；
 *   ② 每支后面补 1-2 句旁白/后续台词，把反应写完。
 * 条数 41 → 108（`_codex_audit/incomplete/_audit-bcfd.cjs` 的 `C` 口径）。
 *
 * @param {(n: number) => number} [rand] RAND:N 随机源（缺省均匀随机；
 *   分发点以 args: [rand] 透传，见 `kojo-system.js` 的 handler 签名）
 * @returns {Promise<number>} 0
 */
async function kojo_message_palamcng_15(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  const kojo = chara(target).kojo;

  if (era0(`tequip:${target}:45`)) {
    return 0;
  }

  const P_lube =
    (era.get(`palam:${target}:3`) || 0) + (era.get(`delta:${target}:3`) || 0);
  if (P_lube > PALAMLV[2] && kojo.首次润滑Lv2 == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      if (era_flag.selectcom == 50) {
        await era.printAndWait(
          [
            `「下面湿成这样……魔王大人，你就当没看见行不行？」`,
            `「弄成这副德行，你可得负责。${sc()}还是头一回被弄湿到这种地步呢。」`,
            `「别盯着看啦。你越看，${sc()}越止不住。」`,
          ][rand_n(3)],
        );
        await era.printAndWait(
          `${target_name}说完就抿住了嘴，脚趾却在身下悄悄蜷了起来。`,
        );
        await era.printAndWait(`「……其实，倒也不讨厌。」`);
        await era.printAndWait(`「这话${sc()}只说一遍，别指望${sc()}再重复。」`);
      } else {
        await era.printAndWait(
          [
            `「唔……已经湿成这样了，真丢人……」`,
            `「才到这种程度就……${sc()}这身体也太不争气了。」`,
            `「魔王大人，你就装作没看见，好不好？」`,
          ][rand_n(3)],
        );
        await era.printAndWait(
          `${target_name}下意识并紧了膝盖，随即自己也觉得这动作根本藏不住什么。`,
        );
        await era.printAndWait(`「……算了，挡也挡不住，白费劲。」`);
      }
    } else {
      if (era_flag.selectcom == 50) {
        await era.printAndWait(
          [
            `「什么……这只是身体自己的反应，别自作多情！」`,
            `「倒这种东西，你是故意想看${sc()}出丑吧！」`,
            `「黏糊糊的……你的手可真讨厌。」`,
          ][rand_n(3)],
        );
        await era.printAndWait(`${target_name}嘴上骂着，却没有躲开那只手。`);
        await era.printAndWait(`「……擦干净。现在，立刻。」`);
      } else {
        await era.printAndWait(
          [
            `「唔……怎么会湿成这样，可恶……」`,
            `「这不对劲。${sc()}的身体肯定哪儿出毛病了。」`,
            `「别凑过来看！……叫你别看了！」`,
          ][rand_n(3)],
        );
        await era.printAndWait(
          `嘴上这么说着，${target_name}却没有把并拢的膝盖挪开半分。`,
        );
        await era.printAndWait(`「……刚才是你弄的，这笔账算你头上。」`);
        await era.printAndWait(`「负起责任来啊。……${sc()}是说，给我擦干净。」`);
      }
    }
    kojo.首次润滑Lv2 = 1;
  }

  const P_lust =
    (era.get(`palam:${target}:5`) || 0) + (era.get(`delta:${target}:5`) || 0);
  if (P_lust > PALAMLV[2] && kojo.首次欲情Lv2 == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      if (era_flag.selectcom == 51) {
        await era.printAndWait(
          [
            `「浑身发烫……魔王大人，${sc()}现在脑子里全乱了，好想要……」`,
            `「这是你下的药吧？那这笔账你得负责到底。」`,
            `「……${sc()}不怪你，只是真的忍不住了。」`,
          ][rand_n(3)],
        );
        await era.printAndWait(
          `${target_name}把滚烫的脸颊贴在魔王大人的手臂上，轻轻蹭了蹭。`,
        );
        await era.printAndWait(`「……不许推开${sc()}。」`);
      } else {
        await era.printAndWait(
          [
            `「唔……怎么会这么难熬……」`,
            `「又没吃药，身体怎么自己就烧起来了……」`,
            `「魔王大人……${sc()}现在很不对劲，你看不出来吗？」`,
          ][rand_n(3)],
        );
        await era.printAndWait(
          `${target_name}夹着腿换了个坐姿，没过两秒又不安地挪了挪。`,
        );
        await era.printAndWait(`「……你就光看着，什么都不做？」`);
        await era.printAndWait(`「要动手就快点，${sc()}等得很难受。」`);
      }
    } else {
      if (era_flag.selectcom == 51) {
        await era.printAndWait(
          [
            `「怎么回事，身体自己热起来了……不，才不是你想的那样！」`,
            `「卑鄙……靠这种下三滥的药算什么本事！」`,
            `「……你笑什么？${sc()}可什么都没认。」`,
          ][rand_n(3)],
        );
        await era.printAndWait(`她狠狠瞪了一眼，眼底却已经浮起一层水汽。`);
        await era.printAndWait(`「……你要是敢往外说半个字，${sc()}绝不饶你。」`);
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……刚才那声喘息，${sc()}自己都听见了。真丢脸。」`);
      } else {
        await era.printAndWait(
          [
            `「唔……好热，这种感觉真让人火大……」`,
            `「讨厌死了……可是又有点……不，我在胡想什么。」`,
            `「别盯着${sc()}看！再看的话，${sc()}就……」`,
          ][rand_n(3)],
        );
        await era.printAndWait(
          `${target_name}咬着嘴唇，把没说完的半句硬生生咽了回去。`,
        );
        await era.printAndWait(`「……全是你害的。」`);
      }
    }
    kojo.首次欲情Lv2 = 1;
  }

  const P_shame =
    (era.get(`palam:${target}:8`) || 0) + (era.get(`delta:${target}:8`) || 0);
  if (P_shame > PALAMLV[2] && kojo.首次耻情Lv2 == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        [
          `「明明羞得要命，可还是想让魔王大人看着……」`,
          `「……你在看吧？那就看个够好了，${sc()}不躲了。」`,
          `「羞耻得想钻地缝，可被你盯着，${sc()}居然还有点高兴♡」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        `${target_name}抬眼瞄了一下，又慌忙垂下眼帘，人却始终没有挪开。`,
      );
      await era.printAndWait(`「……看完了可得夸${sc()}一句，不许白看。」`);
    } else {
      await era.printAndWait(
        [
          `「呜……这么丢人的样子，要是传出去还得了……」`,
          `「……不许看。这种丑态，${sc()}才不要被你记住。」`,
          `「要是让别人知道${sc()}现在这副模样……可恶。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        `${target_name}把脸别向一边，耳根却红得藏不住。`,
      );
      await era.printAndWait(`「……刚才那一幕，给我忘干净。」`);
    }
    kojo.首次耻情Lv2 = 1;
  }

  const P_fear =
    (era.get(`palam:${target}:10`) || 0) + (era.get(`delta:${target}:10`) || 0);
  if (P_fear > PALAMLV[2] && kojo.首次恐怖Lv2 == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        [
          `「是有点吓人……但只要魔王大人在旁边，${sc()}就撑得住。」`,
          `「……别走。${sc()}才没承认自己在怕，可你别走。」`,
          `「魔王大人，把手借${sc()}握一下。这样脑子就能静下来了。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        `${target_name}的手在半空停了半拍，最后还是悄悄攥住了衣角。`,
      );
      await era.printAndWait(`「……是你先伸手的，别记岔了。」`);
    } else {
      await era.printAndWait(
        [
          `「唔……什么鬼地方，冷冰冰的真渗人……」`,
          `「……${sc()}才没发抖，纯粹是这里太冷了。」`,
          `「你别突然凑这么近！${sc()}还没做好准备呢……」`,
        ][rand_n(3)],
      );
      await era.printAndWait(`嘴上硬撑着，${target_name}的肩膀却已经缩成了一团。`);
      await era.printAndWait(`「……慢一点。就这一条，算${sc()}跟你商量。」`);
    }
    kojo.首次恐怖Lv2 = 1;
  }

  if (era0(`nowex:${target}:0`) > 0 && kojo.首次C绝顶 == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        [
          `「啊……去了……魔王大人，${sc()}竟然在你面前去了♡」`,
          `「别、别看了……${sc()}居然光靠你的手指就……♡」`,
          `「魔王大人，${sc()}去了……你可得把${sc()}现在的样子记牢♡」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        `${target_name}整个人软了一下，随即又咬着牙把腰重新挺直。`,
      );
      await era.printAndWait(`「……刚才那声，忘掉。忘不掉也给我装作忘掉。」`);
      await era.printAndWait(`「……喂，你的手还没拿开呢。」`);
    } else {
      if (era0(`talent:${target}:121`) || era0(`talent:${target}:122`)) {
        await era.printAndWait(
          [
            `「不、别碰！要射了……唔！啊、不行了♡」`,
            `「住手……这种事${sc()}才不需要……啊，止不住了！」`,
            `「唔……！别再蹭那里了，真的要出来了……啊♡」`,
          ][rand_n(3)],
        );
        await era.printAndWait(
          `${target_name}第一次在调教中，因为阴茎的快感太过强烈而射精了！`,
        );
        await era.printAndWait(`「……你满意了吧？看够了没有？」`);
      } else {
        await era.printAndWait(
          [
            `「不、不要！呜……要去了……唔！啊、不行了♡」`,
            `「别弄那里了……呜，${sc()}脑子一片空白……要坏掉了！」`,
            `「住手……啊、不行，真的要去了……啊♡」`,
          ][rand_n(3)],
        );
        await era.printAndWait(
          `${target_name}第一次在调教中，因为阴蒂的快感太过强烈而高潮了！`,
        );
        await era.printAndWait(`「……刚才那是意外，纯属意外。」`);
      }
      await era.printAndWait(
        `${target_name}睁大着眼睛满面红霞，不知道是因为羞愤，还是快感来得太猛。`,
      );
      await era.printAndWait(`「……少摆出一副看穿一切的脸，${sc()}自己都没搞明白。」`);
    }
    kojo.首次C绝顶 = 1;
  }

  if (era0(`nowex:${target}:1`) > 0 && kojo.首次V绝顶 == 0) {
    if (era0(`talent:${target}:76`) == 1) {
      await era.printAndWait(
        [
          `「啊、去了去了♡……太痛快了，魔王大人，${sc()}高潮了♡♡」`,
          `「还不够……再来，再让${sc()}去一次♡」`,
          `「里面记住这个感觉了♡ 这种滋味，${sc()}可忘不掉了。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        `${target_name}自己扭着腰去追那阵余波，追到一半才想起该脸红。`,
      );
      await era.printAndWait(`「……看什么看？${sc()}只是还没够本而已。」`);
      await era.printAndWait(`「再来一轮的话，${sc()}也不介意，真的。」`);
    } else if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        [
          `「啊……不行了，去了……魔王大人，${sc()}去了！♡」`,
          `「里面被你弄得……呜，${sc()}要撑不住了♡」`,
          `「快抱住${sc()}……现在${sc()}一个人根本稳不住。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        `${target_name}的指尖紧紧抓着床单，指节都泛了白。`,
      );
      await era.printAndWait(`「……刚才那些话，${sc()}只对你一个人说过。」`);
    } else {
      await era.printAndWait(
        [
          `「不、不要！呜……要去了……唔！啊、怎么会这样♡」`,
          `「骗人的吧……只是插进来而已，怎么会……」`,
          `「别动！求你先别动……再动一下${sc()}就要……」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        `${target_name}第一次在调教中，因为蜜穴的快感太过强烈而高潮了！`,
      );
      await era.printAndWait(
        `${target_name}睁大着眼睛满面红霞，不知道是因为羞愤，还是快感来得太猛。`,
      );
      await era.printAndWait(`「……这算什么啊，身体怎么会不听使唤……」`);
      await era.printAndWait(`「……你什么都没听见。听见了也给${sc()}咽回去。」`);
    }
    kojo.首次V绝顶 = 1;
  }

  if (era0(`nowex:${target}:2`) > 0 && kojo.首次A绝顶 == 0) {
    if (era0(`talent:${target}:76`) == 1) {
      await era.printAndWait(
        [
          `「嗯啊、后面去了♡……用后面高潮什么的，居然这么舒服♡♡」`,
          `「连那里都能去……${sc()}自己都没想到♡」`,
          `「别停，再多弄弄后面，让${sc()}再丢一次♡」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        `${target_name}主动伏低了腰，把最说不出口的那个地方交了出去。`,
      );
      await era.printAndWait(`「……不许停。${sc()}说了不许停。」`);
      await era.printAndWait(`「连这种话都说得这么顺口，${sc()}真是被你彻底带坏了。」`);
    } else if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        [
          `「唔……后面也高潮了……魔王大人，你看着${sc()}吧……」`,
          `「那种地方被你弄到……呜，${sc()}居然觉得舒服……」`,
          `「真没出息……${sc()}连那里都开始喜欢了。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        `${target_name}把脸埋进枕头里，肩膀轻轻发着抖。`,
      );
      await era.printAndWait(`「……不许问${sc()}现在是什么表情。」`);
    } else {
      await era.printAndWait(
        [
          `「不、不要！怎么会用那种地方……唔！啊、不行了♡」`,
          `「搞错了……一定是哪儿搞错了……呜！」`,
          `「快停下……再弄下去，${sc()}的身体会记住的！」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        `${target_name}第一次在调教中，因为肛门的快感太过强烈而高潮了！`,
      );
      await era.printAndWait(
        `${target_name}睁大着眼睛满面红霞，不知道是因为羞愤，还是快感来得太猛。`,
      );
      await era.printAndWait(`「……不许说出去。这种事，死也不许提。」`);
    }
    kojo.首次A绝顶 = 1;
  }

  if (era0(`nowex:${target}:3`) > 0 && kojo.首次B绝顶 == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        [
          `「啊……光靠胸部就去了……魔王大人，这也太羞人了♡」`,
          `「只是被你揉了几下就……${sc()}的脸烫得不行。」`,
          `「……再多揉一会儿吧，就一会儿。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        `${target_name}把胸口往那双手里送了送，又立刻后悔似地缩回来。`,
      );
      await era.printAndWait(`「……刚才是你看花眼了，什么都没发生。」`);
    } else {
      await era.printAndWait(
        [
          `「不、不要！胸部……怎么会……啊！嗯、受不了了♡」`,
          `「就只是胸而已……怎么可能……」`,
          `「别捏了……呜，${sc()}说了别捏……啊！」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        `${target_name}第一次在调教中，因为胸部的快感太过强烈而高潮了！`,
      );
      await era.printAndWait(
        `${target_name}睁大着眼睛满面红霞，不知道是因为羞愤，还是快感来得太猛。`,
      );
      await era.printAndWait(`「……笑吧，你尽管笑好了。」`);
      await era.printAndWait(`「……笑够了，就接着来。」`);
    }
    kojo.首次B绝顶 = 1;
  }

  const A =
    (era.get(`delta:${target}:11`) || 0) + (era.get(`delta:${target}:12`) || 0);
  if (game.train.处女丧失 == 1 && kojo.处女丧失 == 0) {
    if (game.train.主人导致处女丧失 == 1) {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (A < 500 || game.system.反抗刻印回避 == 1)
      ) {
        await era.printAndWait(
          `「哈，总算告别处女身份了♡ 接下来可以玩点更痛快的吧？」`,
        );
        await era.printAndWait(
          `听那跃跃欲试的语气，破处的那点疼痛早被${target_name}抛到脑后了。`,
        );
        await era.printAndWait(
          `「下一次会是什么滋味呢♡ ${sc()}已经开始盘算了。」`,
        );
        await era.printAndWait(
          `${target_name}一边说着，一边自己把腰抬了起来。`,
        );
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (A < 500 || game.system.反抗刻印回避 == 1)
      ) {
        await era.printAndWait(
          `「本来就是留给魔王大人的东西，虽然有点疼，可心里甜得很♡」`,
        );
        await era.printAndWait(`${target_name}眯起眼睛，露出满足又狡黠的微笑。`);
        await era.printAndWait(
          `「……从今天起，这副身体就归你管了，可别弄丢。」`,
        );
        await era.printAndWait(
          `说到最后，${target_name}的声音轻得像是怕被谁听见。`,
        );
      } else {
        await era.printAndWait(`「虽然${sc()}也没天真到以为能保住……可真落到这步……」`);
        await era.printAndWait(
          `${target_name}的语调听着平淡，眼底却烧着藏不住的火气。`,
        );
        await era.printAndWait(
          `「……这一笔，${sc()}记在你头上，连本带利。」`,
        );
        await era.printAndWait(
          `${target_name}说完便不再看他，只默默把凌乱的衣襟拢回原位。`,
        );
      }
    } else {
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「唔，反正迟早要破的，这下能玩的花样反而更多了♡♡」`,
        );
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……不过第一次不是给你，多少有点亏呢。」`);
        await era.printAndWait(
          `嘴上说得轻巧，${target_name}还是悄悄别开了脸。`,
        );
        await era.printAndWait(`「……下次记得加倍补给${sc()}。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「明明打算把第一次留给魔王大人的……」`);
        await era.printAndWait(
          `「……现在说这些也没用了，${sc()}拎得清。」`,
        );
        await era.printAndWait(
          `${target_name}把那点委屈咽了回去，重新抬头时已经稳住了神色。`,
        );
        await era.printAndWait(`「……别摆出那种表情，${sc()}没怪你。」`);
      } else {
        await era.printAndWait(`「果然还是躲不过……可恶……」`);
        await era.printAndWait(`「……别过来。${sc()}现在不想被任何人碰。」`);
        await era.printAndWait(
          `${target_name}背过身去，把脸埋进臂弯里。`,
        );
        await era.printAndWait(`「……这点事，${sc()}一个人也扛得住。」`);
        await era.printAndWait(`「……别站那儿当木头看戏，要么走开，要么搭把手。」`);
      }
    }
    kojo.处女丧失 = 1;
  }
}

/**
 * kojo_message_markcng_15：刻印变动口上。ASSI/ASSIPLAY
 * 整行注释，仅 TEQUIP:45 口塞检查。
 *
 * @returns {Promise<number>} 0
 */
async function kojo_message_markcng_15() {
  const target = era_flag.target;
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  const kojo = chara(target).kojo;

  if (era0(`tequip:${target}:45`)) {
    return 0;
  }

  if (game.system.苦痛刻印变动 == 3 && kojo.苦痛刻印Lv3 == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(`「好痛……但如果是你的话，${sc()}还能忍……」`);
    } else {
      await era.printAndWait(`「够了！痛死了……快停手，你真打算把${sc()}弄坏吗！」`);
    }
    kojo.苦痛刻印Lv3 = 1;
  }

  if (game.system.快乐刻印变动 == 3 && kojo.快乐刻印Lv3 == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(`「这、这是什么感觉……太舒服了，脑子都转不动了……啊♡」`);
    } else {
      await era.printAndWait(`「不行……这样太犯规了，脑子全乱了……啊♡」`);
    }
    kojo.快乐刻印Lv3 = 1;
  }

  if (game.system.屈服刻印变动 == 3 && kojo.屈服刻印Lv3 == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(`「魔王大人……${sc()}所有的鬼主意，在你面前全都派不上用场了呢。」`);
    } else {
      await era.printAndWait(`「算了……再怎么挣扎，也是稳赔不赚的买卖吧……」`);
    }
    kojo.屈服刻印Lv3 = 1;
  }

  if (game.system.反抗刻印变动 == 3 && kojo.反抗刻印Lv3 == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(`「明明已经栽在魔王大人手里了，这点较劲的脾气还真是多余呢。」`);
    } else {
      await era.printAndWait(
        `「可恶！真叫人大开眼界，这世上怎么会有你这么厚颜无耻的家伙！」`,
      );
    }
    kojo.反抗刻印Lv3 = 1;
  }
}

/**
 * self_kojo_k15：事件口上。TFLAG:13 分派调教后自慰 /
 * 百合 PLAY / 朝口交 / 调教后性交 / 夜袭 / 出售 / 妊娠发觉 / 生产 /
 * 育儿室 / 亲离 / 死亡 / 寿命。Q 走 peek_aftertrain_q()。
 *
 * @param {(n: number) => number} [rand] RAND:N 随机源
 * @returns {Promise<number>} 0
 */
async function self_kojo_k15(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const assi_name = chara_callname(era_flag.assi); // %SAVESTR:ASSI%
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  const kojo = chara(target).kojo;
  const Q = peek_aftertrain_q();

  if (game.train.初吻与自我口上 == 1) {
    if (era0(`talent:${target}:9`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(
          `${target_name}神情恍惚，一边喘息着流出了口水，一边不停用手摩擦自己的下身……`,
        );
      } else if (rand_n(3) == 0) {
        await era.printAndWait(
          `${target_name}眼神空着，口水顺着下巴滴到膝上，手指的动作却一次也没有停……`,
        );
      } else {
        await era.printAndWait(
          `${target_name}靠着墙慢慢滑坐下去，连遮掩都忘了，只是一味地磨着腿间……`,
        );
      }
    } else if (Q == 1) {
      if (rand_n(3) == 0) {
        await era.printAndWait(
          `「啊……${assi_name}，好想要……嗯啊，停不下来了♡」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「${assi_name}的指尖明明那么凉，怎么会这么舒服……嗯啊♡」`,
        );
      } else {
        await era.printAndWait(
          `「别走，${assi_name}……再碰一下，就一下……啊♡」`,
        );
      }
      if (rand_n(3) == 0) {
        await era.printAndWait(
          `${target_name}低声念着${assi_name}的名字，手指忘情地磨蹭着自己……`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `${target_name}把自己的名字和${assi_name}的名字连着念出来，后半句全碎成了喘息……`,
        );
      } else {
        await era.printAndWait(
          `${target_name}把脸埋进枕头，任由手指替她重温刚才被碰过的地方……`,
        );
      }
    } else if (Q == 2) {
      if (rand_n(3) == 0) {
        await era.printAndWait(
          `「一想到狗狗那东西……啊，糟了，手根本停不下来！嗯啊♡」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `「谁、谁在想狗狗那根东西啊……呜，手怎么自己动起来了……啊♡」`,
        );
      } else {
        await era.printAndWait(
          `「明明只是畜生，脑子里怎么全是那个形状……可恶，好热♡」`,
        );
      }
      if (rand_n(3) == 0) {
        await era.printAndWait(
          `${target_name}饥渴地摇晃着腰臀，一边自慰一边摆出宛如母狗求欢的姿势……`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `${target_name}把腰抬得高高的，回头瞄了一眼门口，又慌忙把脸埋回去……`,
        );
      } else {
        await era.printAndWait(
          `${target_name}的膝盖都蹭红了，她却像浑然不觉似地继续摇着腰……`,
        );
      }
    } else {
      if (
        era0(`talent:${target}:76`) &&
        (kojo.调教后自慰 < 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「光靠手指根本不够本♡ 想要更粗、更烫的东西塞进来♡♡」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「不够，完全不够……魔王大人，你倒是亲自来补上啊……嗯啊♡」`,
          );
        } else {
          await era.printAndWait(
            `「白天撩完就跑，全是你害的……这笔利息你得补回来……嗯啊♡」`,
          );
        }
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `${target_name}双眼泛红，像是怎么也填不满似地加快了手上的动作……`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `${target_name}的手指越动越快，最后索性把整只手都压了上去……`,
          );
        } else {
          await era.printAndWait(
            `${target_name}把腿张得很开，明明房里没人，动作却像在故意勾谁来看……`,
          );
        }
        kojo.调教后自慰 = 4;
      } else if (
        era0(`talent:${target}:85`) &&
        (kojo.调教后自慰 < 3 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.print(
            `「下面已经湿得不像话了，可心里还是空落落的，好想要……♡」`,
          );
        } else if (rand_n(2) == 0) {
          await era.print(
            `「魔王大人一不在，身体就自己闹起脾气来……真拿它没办法。」`,
          );
        } else {
          await era.print(
            `「这种样子本来不想让你知道的……可手实在停不下来♡」`,
          );
        }
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `${target_name}一边喘着气自慰，一边从喉咙里漏出细碎的呻吟……`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `${target_name}咬着下唇把声音咽回去，却在没人听见的地方轻唤了一声魔王大人……`,
          );
        } else {
          await era.printAndWait(
            `${target_name}把被角咬在嘴里，眼泪被快感逼了出来，滑到下巴才落下……`,
          );
        }
        kojo.调教后自慰 = 3;
      } else if (
        era0(`abl:${target}:31`) >= 3 &&
        (kojo.调教后自慰 < 2 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「明明打算到此为止的……呜，不行，手完全不听话！嗯啊♡」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「只是顺手而已，只是身体记住了而已……才不是喜欢……啊♡」`,
          );
        } else {
          await era.printAndWait(
            `「早知道会上瘾，当初就不该学……这双不争气的手！」`,
          );
        }
        kojo.调教后自慰 = 2;
      } else if (kojo.调教后自慰 < 1 || game.kojo.口上开关 == 2) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「不行……怎么这么热，脑子都烧糊涂了……呜……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「就一下，只碰一下降降温……这可不算认输……」`);
        } else {
          await era.printAndWait(
            `「谁要做这种蠢事……只是身体太烫，稍微缓解一下而已……」`,
          );
        }
        kojo.调教后自慰 = 1;
      } else if (
        era0(`mark:${target}:3`) >= 2 &&
        (kojo.调教后自慰 < 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「……谁准你把${sc()}弄成这副德行的。哼，这笔账${sc()}记下了。」`,
        );
        await era.printAndWait(
          `${target_name}嘴上骂着，手却没一秒离开过自己的身体，连她自己都没察觉……`,
        );
        kojo.调教后自慰 = 5;
      } else if (
        era0(`talent:${target}:0`) == 1 &&
        (kojo.调教后自慰 < 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「只要不越过那条线，就不算数……对吧？肯定不算数……」`,
        );
        await era.printAndWait(
          `${target_name}小心地绕开了那层界限，却在别处磨得更用力，呼吸乱得不像话……`,
        );
        kojo.调教后自慰 = 6;
      } else if (
        era0(`talent:${target}:106`) == 1 &&
        (kojo.调教后自慰 < 7 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「前面已经够敏了，怎么后面也跟着发痒……呜，要命！」`,
        );
        await era.printAndWait(
          `${target_name}的手指不知什么时候挪到了后面，一碰到那儿，腰就自己弹了起来……`,
        );
        kojo.调教后自慰 = 7;
      }
    }
  }

  if (game.train.初吻与自我口上 == 2) {
    if (
      era0(`talent:${target}:76`) &&
      (kojo.百合PLAY < 5 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(3) == 0) {
        await era.printAndWait(
          `「跟女孩子厮磨居然这么带劲♡ 下次可别忘了再约一回。」`,
        );
      } else {
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「魔王大人办不到的细活，女孩子倒是挺在行呢。」`,
        );
      }
      kojo.百合PLAY = 5;
    } else if (
      era0(`talent:${target}:85`) &&
      (kojo.百合PLAY < 4 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(3) == 0) {
        await era.printAndWait(
          `「唔……跟同性做这种事明明挺怪的，可脑子里偏偏全是魔王大人。」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `「真不好意思，明明抱着女孩子，满脑子想的却还是你。」`,
        );
      } else {
        await era.printAndWait(
          `「这种时候……能不能让${sc()}偷偷叫一声魔王大人？」`,
        );
      }
      kojo.百合PLAY = 4;
    } else if (
      era0(`abl:${target}:33`) >= 3 &&
      (kojo.百合PLAY < 3 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「对象是女孩子的话，倒也没那么让人排斥。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `「女孩子的身子原来这么软……咳，没什么，${sc()}随口一说。」`,
        );
      } else {
        await era.printAndWait(
          `「抗拒？干嘛要抗拒，她下手可比你温柔多了。」`,
        );
      }
      kojo.百合PLAY = 3;
    } else if (
      era0(`abl:${target}:22`) >= 3 &&
      (kojo.百合PLAY < 2 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「唔……被女人这么碰着，感觉还真有点奇妙。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「起初只当是闹着玩，现在想想……算了，不提也罢。」`);
      } else {
        await era.printAndWait(
          `「可别让魔王大人知道，这事传出去太没面子了。」`,
        );
      }
      kojo.百合PLAY = 2;
    } else if (kojo.百合PLAY < 1 || game.kojo.口上开关 == 2) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「跟女孩子做这种事……${sc()}可从来没算到这一步。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `「两个女人能折腾出什么名堂？原本是这么想的……」`,
        );
      } else {
        await era.printAndWait(`「今晚的事就当没发生过，谁也别提。」`);
      }
      kojo.百合PLAY = 1;
    } else if (
      era0(`talent:${target}:9`) == 1 &&
      (kojo.百合PLAY < 6 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(
        `「都一样，谁碰都一样……不对，好像又不太一样……」`,
      );
      await era.printAndWait(
        `${target_name}睁着眼睛被摆弄到结束，才像忽然回过神似地抖了一下……`,
      );
      kojo.百合PLAY = 6;
    } else if (
      era0(`mark:${target}:3`) >= 2 &&
      (kojo.百合PLAY < 7 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「哼，至少她不会像你那么粗鲁。」`);
      await era.printAndWait(
        `${target_name}把后半句咽了回去，反倒自己先红了耳根……`,
      );
      kojo.百合PLAY = 7;
    }
  }

  if (game.train.初吻与自我口上 == 3) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (kojo.朝口交 < 3 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(3) == 0) {
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「大清早就这么精神？行吧，让${sc()}用嘴帮你醒醒神♡」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `「早上的你可真拿它没办法呢。要不要让${sc()}顺手解决掉？」`,
        );
      } else {
        await era.printAndWait(`「一大早就硬成这样，身体比嘴巴直白多了呢♡」`);
      }
      kojo.朝口交 = 3;
    } else if (
      era0(`talent:${target}:85`) &&
      (kojo.朝口交 < 3 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(3) == 0) {
        await era.printAndWait(
          `「魔王大人，早上的这份差事，就交给${sc()}来打理吧。」`,
        );
      } else {
        await era.printAndWait(`「别急着起床，早上的分内事，${sc()}替你解决。」`);
      }
      kojo.朝口交 = 3;
    } else if (
      era0(`abl:${target}:16`) >= 5 &&
      (kojo.朝口交 < 2 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「用嘴就行了吧？交给${sc()}，包你满意。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「这种活，${sc()}干得可比你以为的利落多了。」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「不用你动手，${sc()}自己来更省事。」`);
      }
      kojo.朝口交 = 2;
    } else if (kojo.朝口交 < 1 || game.kojo.口上开关 == 2) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「大清早就折腾这个……行吧，速战速决。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「说出去真够丢人的。要做就麻利点。」`);
      } else {
        await era.printAndWait(`「你倒是一大早就精力充沛……哼。」`);
      }
      kojo.朝口交 = 1;
    } else if (
      era0(`talent:${target}:9`) == 1 &&
      (kojo.朝口交 < 4 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「嘴张着就行了吧……别的，${sc()}懒得想了。」`);
      await era.printAndWait(
        `${target_name}嘴角还挂着白浊，眼神却早就飘到别处去了……`,
      );
      kojo.朝口交 = 4;
    } else if (
      era0(`mark:${target}:3`) >= 2 &&
      (kojo.朝口交 < 5 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(
        `「一大早就逼${sc()}干这种事，你可真够无耻的……唔！」`,
      );
      await era.printAndWait(
        `${target_name}把后面的骂声吞了回去，最后还是咬牙低下了头……`,
      );
      kojo.朝口交 = 5;
    }
  }

  if (game.train.初吻与自我口上 == 4) {
    if (
      era0(`abl:${target}:2`) >= 4 &&
      (kojo.调教后性交 < 2 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(3) == 0) {
        await era.printAndWait(
          `「里面还是空荡荡的，再来一轮才够本吧！」`,
        );
      } else {
        await era.printAndWait(`「不够，远不够本。魔王大人就这点耐力吗？」`);
      }
      kojo.调教后性交 = 2;
    } else if (kojo.调教后性交 < 1 || game.kojo.口上开关 == 2) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「身子还烫着呢，就这样收尾未免太扫兴了吧？」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「……这就结束了？你也太虎头蛇尾了吧。」`);
      } else {
        await era.printAndWait(
          `「再、再来一次。别多想，纯粹是火气还没消下去。」`,
        );
      }
      kojo.调教后性交 = 1;
    } else if (
      era0(`talent:${target}:85`) &&
      (kojo.调教后性交 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(
        `「魔王大人，要不是你，${sc()}哪会变成这样……快点再来一回吧。」`,
      );
      await era.printAndWait(
        `${target_name}把手指按在大腿上，努力让自己看起来别那么急不可耐……`,
      );
      kojo.调教后性交 = 3;
    } else if (
      era0(`talent:${target}:76`) &&
      (kojo.调教后性交 < 4 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(
        `「还想要呢，魔王大人。今天就放开手脚，别算计那么多了♡」`,
      );
      await era.printAndWait(
        `${target_name}眼尾还泛着红，身子却已经先一步贴了回来……`,
      );
      kojo.调教后性交 = 4;
    } else if (
      era0(`mark:${target}:3`) >= 2 &&
      (kojo.调教后性交 < 5 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「刚才那些话，${sc()}一个字都不会认账的。」`);
      await era.printAndWait(`${target_name}把脸别开，双腿却没有并拢……`);
      kojo.调教后性交 = 5;
    } else if (
      era0(`talent:${target}:9`) == 1 &&
      (kojo.调教后性交 < 6 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(
        `「分不清了……刚才和现在，到底哪个才是真的……」`,
      );
      await era.printAndWait(
        `${target_name}没有起身，只是把身子往被褥深处又挪了挪……`,
      );
      kojo.调教后性交 = 6;
    }
  }

  if (game.train.初吻与自我口上 == 5) {
    if (kojo.夜袭 < 1 || game.kojo.口上开关 == 2) {
      if (rand_n(3) == 0) {
        await era.print(
          [
            `「夜里这么冷，分${sc()}半张床不过分吧，魔王大人？」`,
            `「挤一块睡既能取暖，还能顺便做点『运动』，一举两得，划算吧？」`,
          ][rand_n(2)],
        ); // PRINTDATAL
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `「魔王大人，被子分${sc()}三成就行……算了，还是对半分吧。」`,
        );
      } else {
        await era.printAndWait(
          `「今晚${sc()}可不是来听你讲道理的，你应该看得出来吧？」`,
        );
      }
      if (rand_n(3) == 0) {
        await era.printAndWait(
          `${target_name}抱着被子站在床边，眼睛亮晶晶地打量着你……`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `${target_name}站在床边抱紧被子，脚趾却在毯子上一点点挪了过来……`,
        );
      } else {
        await era.printAndWait(
          `${target_name}把枕头往你这边推了推，又装作只是随手放的……`,
        );
      }
      kojo.夜袭 = 1;
    } else if (kojo.夜袭 < 2 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「又来？是${sc()}自己挑的今晚，别自作多情。」`);
      await era.printAndWait(
        `${target_name}说完就钻进了被子里，只留一撮头发露在外面……`,
      );
      kojo.夜袭 = 2;
    } else if (kojo.夜袭 < 3 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「这次用不着打招呼了吧？${sc()}人已经在床上了。」`);
      await era.printAndWait(
        `${target_name}熟练地把被子分出一半，动作比嘴上痛快得多……`,
      );
      kojo.夜袭 = 3;
    }
  }

  if (game.train.初吻与自我口上 == 6) {
    if (era0(`talent:${target}:85`) && era0(`mark:${target}:3`) < 3) {
      if (rand_n(2) == 0) {
        await era.printAndWait(
          `在你打算卖掉${target_name}之前，${target_name}慌慌张张地冲到了你的面前……`,
        );
      } else {
        await era.printAndWait(
          `在你打算卖掉${target_name}之前，${target_name}已经提前站在门口等着了……`,
        );
      }
      if (rand_n(2) == 0) {
        await era.printAndWait(
          `一向注重仪表的${target_name}，发丝凌乱、双颊通红，连呼吸都没来得及喘匀。`,
        );
      } else {
        await era.printAndWait(
          `一向把衣襟理得整整齐齐的${target_name}，此刻连指尖都在发抖，攥着衣角怎么也松不开。`,
        );
      }
      if (rand_n(3) == 0) {
        await era.printAndWait(`「魔、魔王大人……你、你……」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「你真的……打算把${sc()}卖掉吗……」`);
      } else {
        await era.printAndWait(`「说句话啊……你倒是给${sc()}个准话！」`);
      }
      if (rand_n(2) == 0) {
        await era.printAndWait(
          `${target_name}情绪起伏太大，平日利落的口才此刻卡在喉咙里，连一句完整的话都拼不出来……`,
        );
      } else {
        await era.printAndWait(
          `${target_name}张了几次口，最后只挤出一点气音，手指把衣角捏得变了形……`,
        );
      }
      if (rand_n(2) == 0) {
        await era.printAndWait(
          `她似乎想对你扯出个笑，嘴角却只弯出僵硬的弧度，眼泪顺着脸颊一颗颗滚落下来……`,
        );
      } else {
        await era.printAndWait(
          `她想勉强笑一下，眼泪却先掉了下来，把嘴边那点笑意冲得一干二净……`,
        );
      }
      if (rand_n(3) == 0) {
        await era.printAndWait(`「以后……你自己多保重吧……」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「你……可要好好照顾自己……」`);
      } else {
        await era.printAndWait(`「不用送了，${sc()}认得路。」`);
      }
      if (rand_n(2) == 0) {
        await era.printAndWait(
          `${target_name}深深鞠了一躬，转身踉踉跄跄地跟着商人离去了……`,
        );
      } else {
        await era.printAndWait(
          `${target_name}低着头一路走到门口，快要看不见时才回头望了一眼……`,
        );
      }
    } else if (era0(`mark:${target}:3`) == 3) {
      if (rand_n(3) == 0) {
        await era.printAndWait(
          `「居然敢把${sc()}当成货物一样卖掉……」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「你会后悔的。${sc()}发誓，你迟早会后悔。」`);
      } else {
        await era.printAndWait(`「记牢了，你这张脸，${sc()}一辈子都不会忘。」`);
      }
      if (rand_n(2) == 0) {
        await era.printAndWait(
          `${target_name}瞪过来的眼神满是怒火与杀意，可无论怎么挣扎，最后还是被商人捆着带走了……`,
        );
      } else {
        await era.printAndWait(
          `${target_name}被按住了手臂，直到房门合上，目光都死死钉在你身上没有移开……`,
        );
      }
    } else if (era0(`talent:${target}:76`)) {
      if (rand_n(3) == 0) {
        await era.printAndWait(
          `「是有点舍不得啦，不过这副身子要是能替魔王大人换笔好价钱，倒也值了。」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `「舍不得归舍不得，能卖上高价，也算${sc()}没白受一场调教吧？」`,
        );
      } else {
        await era.printAndWait(
          `「被你调教得这么顺手，卖出去可千万别亏本啊。」`,
        );
      }
      if (rand_n(2) == 0) {
        await era.printAndWait(`${target_name}眯起眼睛，露出带刺又魅惑的笑。`);
      } else {
        await era.printAndWait(
          `${target_name}话说得轻巧，指尖却在袖口里绞得发白。`,
        );
      }
      if (rand_n(3) == 0) {
        await era.printAndWait(
          `「托你的福，${sc()}才见识到什么叫真正的『欢愉』，所以……」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `「要不是你，${sc()}到现在都不知道还有那种滋味呢。」`,
        );
      } else {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「这笔账，${sc()}会记你一辈子的。」`);
      }
      if (rand_n(3) == 0) {
        await era.printAndWait(
          `「就算换了新地方，${sc()}也会把学来的本事好好派上用场的。」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `「换个买主也照样应付得来吧？你教的本事，${sc()}不会浪费。」`,
        );
      } else {
        await era.printAndWait(
          `「新主人要是问起来，${sc()}就说是你调教有方。」`,
        );
      }
      if (rand_n(2) == 0) {
        await era.printAndWait(
          `${target_name}潇洒地挥了挥手，挽着商人的手臂转身离去……`,
        );
      } else {
        await era.printAndWait(
          `${target_name}步子迈得很轻快，快走到门口时肩膀才极短暂地塌了一下……`,
        );
      }
    } else if (era0(`talent:${target}:153`)) {
      await era.printAndWait(
        `「连肚子里的也要一起卖掉？你打的算盘可真够精的。」`,
      );
      await era.printAndWait(
        `${target_name}的手一直护在小腹前，走路时下意识地侧着身子……`,
      );
    } else if (era0(`talent:${target}:9`) == 1) {
      await era.printAndWait(`「……行。去哪儿都一样。」`);
      await era.printAndWait(
        `${target_name}没问价钱，也没回头，就那样跟着商人走了……`,
      );
    } else {
      if (rand_n(3) == 0) {
        await era.printAndWait(
          `「从一个烂摊子换到另一个烂摊子？反正横竖都差不多。」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「随你的便吧，反正到哪儿都一样。」`);
      } else {
        await era.printAndWait(`「卖了也好，省得天天对着你这张脸。」`);
      }
      if (rand_n(2) == 0) {
        await era.printAndWait(
          `${target_name}一副无所谓的样子，平淡地随着商人离去了……`,
        );
      } else {
        await era.printAndWait(
          `${target_name}连行李都没收拾，两手空空就跟人走了……`,
        );
      }
    }
    if (!era0(`talent:${target}:122`)) {
      await sell_maturo_k0(target, { rand }); // CALL SELL_MATURO_K0
    }
  }

  if (game.train.初吻与自我口上 == 11) {
    if (kojo.妊娠发觉 >= 1) {
      return 0;
    }

    if (era0(`talent:${target}:9`) == 1) {
      if (rand_n(3) == 0) {
        await era.printAndWait(
          `「肚子里好像多了个奇怪的东西……一定是生病了吧？」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「肚子里有东西在动……是虫子吗？好大一条……」`,
        );
      } else {
        await era.printAndWait(`「最近老想吐，八成是吃坏什么东西了……」`);
      }
    } else if (
      era0(`talent:${target}:85`) &&
      chara(target).event.妊娠相手 == 1
    ) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「生下来会更像谁呢？要是像${sc()}一样机灵，可就热闹了。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `「要是你的孩子，${sc()}好像也没那么慌了。」`,
        );
      } else {
        await era.printAndWait(
          `「魔王大人，这件事，先只告诉你一个人行不行？」`,
        );
      }
    } else if (chara(target).event.妊娠相手 == 5) {
      await era.printAndWait(
        `「狗的孩子？别开这种恶劣的玩笑了……怎么可能……」`,
      );
      await era.printAndWait(
        `${target_name}盯着自己的肚子，脸上的血色一点点退了下去……`,
      );
    } else if (chara(target).event.妊娠相手 == 6) {
      await era.printAndWait(
        `「那种怪物在${sc()}肚子里……呜，快弄出去！」`,
      );
      await era.printAndWait(
        `${target_name}弯下腰死死抱住腹部，像是想把里面的东西硬按回去……`,
      );
    } else if (era0(`mark:${target}:3`) >= 2) {
      await era.printAndWait(`「胡扯！${sc()}怎么可能会怀上……」`);
      await era.printAndWait(
        `${target_name}嘴上矢口否认，手却已经悄悄按在了小腹上……`,
      );
    } else {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「不……这肯定是搞错了！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「到底是谁的……${sc()}明明……」`);
      } else {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「别碰${sc()}！让${sc()}一个人静一静。」`);
      }
    }
    kojo.妊娠发觉 = 1;
  }

  if (game.train.初吻与自我口上 == 12) {
    if (kojo.生产 >= 1) {
      return 0;
    }

    if (era0(`talent:${target}:9`) == 1) {
      if (rand_n(3) == 0) {
        await era.printAndWait(
          `「有东西要从肚子里钻出来了……怪物，是怪物啊！」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「别出来……${sc()}还没准备好呢……呜！」`);
      } else {
        await era.printAndWait(`「要撑破了……肚子要被撑破了……啊啊！」`);
      }
    } else if (
      era0(`talent:${target}:85`) &&
      chara(target).event.妊娠相手 == 1
    ) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「瞧这精神劲儿，是个健康又机灵的小家伙吧？」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `「你看，${sc()}的孩子哭得多响亮，像谁不言而喻吧？」`,
        );
      } else {
        await era.printAndWait(`「魔王大人，要不要抱一下试试？」`);
      }
      if (rand_n(2) == 0) {
        await era.printAndWait(
          `${target_name}亲昵地贴了贴孩子的脸颊，眼里满是藏不住的笑意。`,
        );
      } else {
        await era.printAndWait(
          `${target_name}抱得格外小心，像是生怕手重一点就会惊着怀里的小家伙……`,
        );
      }
    } else if (chara(target).event.妊娠相手 == 5) {
      await era.printAndWait(
        `「狗的孩子……生下来原来是这副模样……」`,
      );
      await era.printAndWait(
        `${target_name}盯着襁褓里的东西，眼神里说不清是厌恶还是别的什么……`,
      );
    } else if (chara(target).event.妊娠相手 == 6) {
      await era.printAndWait(`「拿走……快把这个东西拿开！」`);
      await era.printAndWait(
        `${target_name}一直退到床边，直到后背抵住墙才停下……`,
      );
    } else {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「这就是……生下来的孩子？」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「这就是${sc()}生出来的东西吗……」`);
      } else {
        await era.printAndWait(`「先别抱过来……让${sc()}缓一缓。」`);
      }
      if (rand_n(2) == 0) {
        await era.printAndWait(
          `${target_name}双手捂住脸，竭力藏住翻涌的思绪……`,
        );
      } else {
        await era.printAndWait(
          `${target_name}背过身去，很久都没有转回来……`,
        );
      }
    }
    kojo.生产 = 1;
  }

  if (game.train.初吻与自我口上 == 13) {
    if (era0(`talent:${target}:153`)) {
      if (rand_n(3) == 0) {
        await era.printAndWait(
          `「孩子放这儿挺好，${sc()}不会赖着不走。」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「${sc()}不闹。安顿好${sc()}就走。」`);
      } else {
        await era.printAndWait(
          `「交给你看管了。${sc()}还有别的事要忙，真的。」`,
        );
      }
    } else if (era0(`talent:${target}:154`)) {
      if (rand_n(3) == 0) {
        await era.printAndWait(
          `「每天让${sc()}来看一眼，就一眼，行不行？」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(
          `「不用抱，${sc()}就在门口瞄一眼，绝不碍事。」`,
        );
      } else {
        await era.printAndWait(
          `「这两天小家伙还哭吗？咳，${sc()}就是顺嘴一问。」`,
        );
      }
    } else if (era0(`mark:${target}:3`) >= 2) {
      await era.printAndWait(
        `${maybe_opener('cheek', target, 0.15)}「谁说${sc()}舍不得了？纯粹是顺路经过。」`,
      );
      await era.printAndWait(
        `${target_name}在门口站了很久，最后什么也没说就转身走了……`,
      );
    } else {
      await era.printAndWait(`「……这里比${sc()}想的倒热闹不少。」`);
      await era.printAndWait(
        `${target_name}打量了育儿室一圈，指尖在门框上停了一下才离开……`,
      );
    }
    kojo.育儿室 = 1;
  }

  if (game.train.初吻与自我口上 == 14) {
    if (rand_n(4) == 0) {
      await era.printAndWait(
        `「连孩子也要带走吗？魔王大人，那${sc()}身边还剩得下什么呢……」`,
      );
    } else if (rand_n(3) == 0) {
      await era.printAndWait(
        `「带走就是了，反正${sc()}从来也拦不住你。」`,
      );
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「孩子迟早也会忘了${sc()}吧。那样倒也省心。」`);
    } else {
      await era.printAndWait(
        `「……至少给他留一件${sc()}亲手缝的小物件，行不行？」`,
      );
    }
    kojo.亲离 = 1;
  }

  if (game.train.初吻与自我口上 == 999) {
    if (era0(`talent:${target}:85`)) {
      if (rand_n(3) == 0) {
        await era.printAndWait(
          `「魔王大人，能死在你身边，这笔买卖${sc()}不亏……」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「最后还能看见你……这局算${sc()}赢了吧。」`);
      } else {
        await era.printAndWait(
          `「别摆出那种难看的表情，${sc()}可没说过会怕死。」`,
        );
      }
    } else if (era0(`mark:${target}:3`) >= 2) {
      await era.printAndWait(
        `${maybe_opener('profile', target, 0.15)}「……这样就算解脱了，你也别得意太早。」`,
      );
      await era.printAndWait(
        `${target_name}直到最后一刻，目光都没有低下去……`,
      );
    } else {
      if (rand_n(3) == 0) {
        await era.printAndWait(
          `「唔……真不甘心，${sc()}还没把这笔账算完呢……」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「到死都没能让你记住${sc()}的脸吗……」`);
      } else {
        await era.printAndWait(`「喂……好歹记住${sc()}的名字啊。」`);
      }
    }
  }

  if (game.train.初吻与自我口上 == 998) {
    if (era0(`talent:${target}:85`)) {
      if (rand_n(3) == 0) {
        await era.printAndWait(
          `「魔王大人，${sc()}先走一步了。来生……${sc()}还想再遇见你。」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「下辈子你可得早点找到${sc()}，别让${sc()}等太久。」`);
      } else {
        await era.printAndWait(`「这一辈子算下来，好像也没怎么吃亏呢。」`);
      }
    } else if (era0(`mark:${target}:3`) >= 2) {
      await era.printAndWait(
        `「……到最后都没让你瞧见${sc()}低头的样子，够本了。」`,
      );
      await era.printAndWait(
        `${target_name}的手在被子上抓了一下，随后慢慢松开了……`,
      );
    } else {
      if (rand_n(3) == 0) {
        await era.printAndWait(
          `「哈，临到头了，连句漂亮话都没来得及说完呢。」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……收尾收得可真够草率的。」`);
      } else {
        await era.printAndWait(`「喂，${sc()}还有话没说完呢……算了。」`);
      }
    }
  }

  game.train.初吻与自我口上 = 0;

  return 0;
}

// @dungeon_ryouzyoku_k15
async function dungeon_ryouzyoku_k15() {
  const target = era_flag.target;
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%

  if (era0(`talent:${target}:0`) == 1) {
    await era.printAndWait(
      `「可恶！滚开！${sc()}的第一次怎么能折在你们这群杂碎手里……唔！」`,
    );
    if (era0(`talent:${target}:21`) == 1 || era0(`talent:${target}:22`) == 1) {
      await era.printAndWait(`「……失算了，可恶。」`);
      return 0;
    } else if (
      era0(`talent:${target}:17`) == 1 ||
      era0(`talent:${target}:31`) == 1 ||
      era0(`talent:${target}:36`) == 1
    ) {
      await era.printAndWait(
        `「你们图的不就是泄欲吗？只要留${sc()}一条命，这副身子随便你们用……」`,
      );

      if (era0(`talent:${target}:106`) == 1 || era0(`exp:${target}:1`) > 0) {
        await era.printAndWait(
          `「放过${sc()}前面行不行？后面一样紧得很，划算多了，不试试吗？」`,
        );
      }

      if (era0(`exp:${target}:22`) > 0) {
        await era.printAndWait(`「要是偏爱用嘴，${sc()}也能帮你们舔干净……」`);
      }
    } else if (
      era0(`talent:${target}:11`) == 1 ||
      era0(`talent:${target}:12`) == 1 ||
      era0(`talent:${target}:15`) == 1 ||
      era0(`talent:${target}:30`) == 1 ||
      era0(`talent:${target}:34`) == 1
    ) {
      await era.printAndWait(
        `「滚开！敢碰${sc()}一下，回头定要你们加倍偿还！」`,
      );
    } else if (
      era0(`talent:${target}:10`) == 1 ||
      era0(`talent:${target}:26`) == 1
    ) {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「糟了……这回难道真没退路了……」`);
    } else {
      await era.printAndWait(`「仗着人多欺负人，真是一群没脑子的蠢货！」`);
    }
  } else {
    await era.printAndWait(`「唔……又是你们这帮家伙，还没折腾够吗……」`);
    if (era0(`talent:${target}:21`) == 1 || era0(`talent:${target}:22`) == 1) {
      await era.printAndWait(`「……真是麻烦，可恶。」`);
      return 0;
    } else if (
      era0(`talent:${target}:17`) == 1 ||
      era0(`talent:${target}:31`) == 1 ||
      era0(`talent:${target}:36`) == 1
    ) {
      await era.printAndWait(
        `「反正你们只图泄欲吧？只要不伤性命，这副身子随便你们折腾……」`,
      );

      if (era0(`talent:${target}:106`) == 1 || era0(`exp:${target}:1`) > 0) {
        await era.printAndWait(
          `「放过前面吧，后面照样紧得很，不换这边试试吗？」`,
        );
      }

      if (era0(`exp:${target}:22`) > 0) {
        await era.printAndWait(`「或者用嘴也行，${sc()}帮你们舔舒服就是了……」`);
      }
    } else if (
      era0(`talent:${target}:11`) == 1 ||
      era0(`talent:${target}:12`) == 1 ||
      era0(`talent:${target}:15`) == 1 ||
      era0(`talent:${target}:30`) == 1 ||
      era0(`talent:${target}:34`) == 1
    ) {
      await era.printAndWait(
        `「滚开！敢动${sc()}一根手指，${sc()}记你们一辈子！」`,
      );
    } else if (
      era0(`talent:${target}:10`) == 1 ||
      era0(`talent:${target}:26`) == 1
    ) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「不妙……这下真被堵死了……」`);
    } else {
      await era.printAndWait(`「趁人之危，真是低级得叫人反胃！」`);
    }
  }

  return 0;
}

// @dungeon_ryouzyoku_after_k15
async function dungeon_ryouzyoku_after_k15() {
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%

  if (era0(`talent:${target}:0`) == 1) {
    await era.printAndWait(
      `「好歹把处女守住了……不然这笔账，${sc()}非拿你们的命来抵！」`,
    );
    await era.printAndWait(`${target_name}咬着牙撑住身子，指节攥得发白。`);
    if (era0(`talent:${target}:21`) == 1 || era0(`talent:${target}:22`) == 1) {
      await era.printAndWait(`「唔……真是大意了。」`);
      return 0;
    }

    if (era0(`exp:${target}:1`) > 20) {
      await era.printAndWait(`「合不拢了……可恶！居然全射在里面！」`);
    }
    await era.printAndWait(
      `${target_name}被反复凌辱的后穴一时无法合拢，腥臭的白浊正顺着腿根汩汩流出……`,
    );

    if (era0(`exp:${target}:22`) > 20) {
      await era.printAndWait(`「咳咳……呕……恶心死了，满嘴都是……」`);
    }
    await era.printAndWait(
      `口腔被反复侵犯的${target_name}眼角泛着泪光，狼狈地试图把灌进去的精液呕出来……`,
    );
  } else {
    await era.printAndWait(`「够了吧……这帮畜生到底要折腾到什么时候……」`);

    if (era0(`talent:${target}:21`) == 1 || era0(`talent:${target}:22`) == 1) {
      await era.printAndWait(`「唔……真是狼狈。」`);
      return 0;
    }

    if (era0(`exp:${target}:0`) > 20) {
      await era.printAndWait(
        `「那里都麻木了……可恶，全顺着腿往下流……」`,
      );
      await era.printAndWait(
        `${target_name}的蜜穴被反复奸淫，双腿发软几乎合不拢，白浊正从股间汩汩淌下……`,
      );
    }

    if (era0(`exp:${target}:1`) > 20) {
      await era.printAndWait(`「合不拢了……混账，居然全射在里面！」`);
    }
    await era.printAndWait(
      `${target_name}被反复凌辱的后穴一时无法合拢，腥臭的白浊正顺着腿根汩汩流出……`,
    );

    if (era0(`exp:${target}:22`) > 20) {
      await era.printAndWait(`「咳咳……呕……满嘴都是腥味……」`);
    }
    await era.printAndWait(
      `口腔被反复侵犯的${target_name}眼角泛着泪光，狼狈地试图把灌进去的精液呕出来……`,
    );
  }

  return 0;
}

/**
 * benki_koujo_k15：肉便器口上。**本函数即真身**，角色即 A
 * （benki_koujo_family 分派前置 TARGET = A），故只有 era_flag.target
 * 一个别名，没有另取 sc() / target_name（K4/K7/K12 那几份的同款说明）。
 *
 * game.train.肉便器行动（FLAG:62，真身 ere/system/train/benki.js 的
 * run_benki 分派）0-5 六档：
 *   0 最下层眷属奉仕 / 1 女淫魔（レズ便器）/ 2 大型犬（兽奸便器）/
 *   3 两穴 / 4 小穴 / 5 肛门。
 * 每档四支：TALENT:76 淫乱 → TALENT:85 爱慕 → ABL:16 侍奉精神 Lv5+ → 其余。
 *
 * 语感（伶俐）落在「先想明白再反应」：最低档不是哭闹、是**算清了账再认命**，
 * 最高档是**自己伸手配合**。句尾 ～ / ……，心形取空心 ♡。
 *
 * @param {(n: number) => number} [rand] RAND:N 随机源（本函数未消费，留形参）
 * @returns {Promise<number>} 恒 0
 */
// @benki_koujo_k15
async function benki_koujo_k15(rand) {
  void rand;
  const a = era_flag.target;

  // D 类加厚（ntr / colosseum / benki）：同处变体池的随机源，原句固定在池内第 1 支
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  if (game.train.肉便器行动 == 0) {
    if (era0(`talent:${a}:76`) == 1) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「臭是臭了点，可舌头自己就停不下来。魔王大人，我大概真被你教坏了吧♡」`,
        );
      } else {
        await era.printAndWait(`「臭归臭，可我都懒得计较了♡ 魔王大人，这算不算学出师了？」`);
      }
    } else if (era0(`talent:${a}:85`)) {
      await era.printAndWait(
        `「魔王大人，这些脏活我全接下来就行，你用不着记住我现在的样子。」`,
      );
    } else if (era0(`abl:${a}:16`) >= 5) {
      await era.printAndWait(
        `「舔干净就行了吧？这种活，交给我最省心。」`,
      );
    } else {
      await era.printAndWait(
        `「想通了，硬扛只会更吃亏。既然躲不过，就当替魔王大人干点脏活吧。」`,
      );
    }
  } else if (game.train.肉便器行动 == 1) {
    if (era0(`talent:${a}:76`) == 1) {
      await era.printAndWait(
        `${maybe_opener('breath', target, 0.15)}「女孩子之间居然这么带劲♡ 魔王大人，早知道我就不端着了。」`,
      );
    } else if (era0(`talent:${a}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「被女人抱着的时候，我满脑子想的还是魔王大人。这算不算走神？」`,
        );
      } else {
        await era.printAndWait(`「被女人抱着的时候，我数了数脑子里还剩几个念头，结果全是魔王大人。」`);
      }
    } else if (era0(`abl:${a}:16`) >= 5) {
      await era.printAndWait(
        `「姐姐，慢一点别急，我会配合好的。」`,
      );
    } else {
      await era.printAndWait(
        `「对方是女人的话，反倒没那么膈应，这么算下来，我还赚了点便宜。」`,
      );
    }
  } else if (game.train.肉便器行动 == 2) {
    if (era0(`talent:${a}:76`) == 1) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「狗狗的体温比我想的高多了♡ 魔王大人，再来多一点也接得住。」`,
        );
      } else {
        await era.printAndWait(`「狗狗的热度比料想的还烫人♡ 魔王大人，这种事我上手很快的。」`);
      }
    } else if (era0(`talent:${a}:85`)) {
      await era.printAndWait(
        `「魔王大人，别看这一面……算了，还是看着我吧，不然我撑不下去。」`,
      );
    } else if (era0(`abl:${a}:16`) >= 5) {
      await era.printAndWait(
        `${maybe_opener('gaze', target, 0.15)}「乖一点，别乱拱，这样我才好配合你。」`,
      );
    } else {
      await era.printAndWait(
        `「跟狗……行吧，反正推也推不开。就当抱了个大号暖炉。」`,
      );
    }
  } else if (game.train.肉便器行动 == 3) {
    if (era0(`talent:${a}:76`) == 1) {
      await era.printAndWait(
        `「前头后头全都塞满了♡ 魔王大人，这下总算把我物尽其用了吧？」`,
      );
    } else if (era0(`talent:${a}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「魔王大人，我身上到处都是别人的味道了……真不好意思。」`,
        );
      } else {
        await era.printAndWait(`「魔王大人，两边都被灌得满满当当，这笔账我都不知道该怎么算了。」`);
      }
    } else if (era0(`abl:${a}:16`) >= 5) {
      await era.printAndWait(
        `「空着哪边都浪费，随便你们用吧。」`,
      );
    } else {
      await era.printAndWait(
        `「两边一起上？行，反正用一个是亏，用两个也没更亏。」`,
      );
    }
  } else if (game.train.肉便器行动 == 4) {
    if (era0(`talent:${a}:76`) == 1) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「顶得好深……啊♡ 魔王大人，我说过的吧，我学什么都快。」`,
        );
      } else {
        await era.printAndWait(`「学得真快啊，我♡ 魔王大人，这句算我自己夸自己。」`);
      }
    } else if (era0(`talent:${a}:85`)) {
      await era.printAndWait(
        `「这里面本来只想留给魔王大人的……现在说这些也没用了呢。」`,
      );
    } else if (era0(`abl:${a}:16`) >= 5) {
      await era.printAndWait(
        `「轻点来，我会好好含住的。」`,
      );
    } else {
      await era.printAndWait(
        `「只用这边的话，至少还给我留了点体面，该说句谢谢吗？」`,
      );
    }
  } else if (game.train.肉便器行动 == 5) {
    if (era0(`talent:${a}:76`) == 1) {
      await era.printAndWait(
        `「连后面都……嗯♡ 魔王大人，它自己就知道该怎么张开了呢。」`,
      );
    } else if (era0(`talent:${a}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「连这种地方都被用遍了……魔王大人，你还会要我吗？」`,
        );
      } else {
        await era.printAndWait(`「后面也被算进账里了……魔王大人，这样的旧账，你还肯认吗？」`);
      }
    } else if (era0(`abl:${a}:16`) >= 5) {
      await era.printAndWait(
        `${maybe_opener('cheek', target, 0.15)}「先慢一点，我尽量放松就是了。」`,
      );
    } else {
      await era.printAndWait(
        `「后面吗？行吧，反正痛过一回就麻木了。」`,
      );
    }
  }

  return 0;
}

// @dungeon_victory_k15
async function dungeon_victory_k15(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const a = target;

  await era.printAndWait(`最后一个敌人也倒了下去，战斗就在这样的寂静里结束了……`);

  if (era0(`talent:${target}:21`) == 1 || era0(`talent:${target}:22`) == 1) {
    await era.printAndWait(`「意料之中的胜局，没什么好炫耀的。」`);

    return 0;
  } else if (
    era0(`talent:${target}:11`) == 1 ||
    era0(`talent:${target}:12`) == 1 ||
    era0(`talent:${target}:15`) == 1 ||
    era0(`talent:${target}:30`) == 1 ||
    era0(`talent:${target}:34`) == 1
  ) {
    if (rand_n(3) == 0) {
      await era.printAndWait(`「下回长点脑子再来吧！」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「就这点斤两，也敢往枪口上撞？」`);
    } else {
      await era.printAndWait(`「全收拾干净了，省得碍眼。」`);
    }
  } else if (
    era0(`talent:${target}:10`) == 1 ||
    era0(`talent:${target}:26`) == 1
  ) {
    await era.printAndWait(`「呼……有惊无险，总算赢下来了。」`);

    return 0;
  } else {
    if (rand_n(3) == 0) {
      await era.printAndWait(`「跟这种杂鱼过招，从一开始就没有悬念。」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「不费吹灰之力，连热身都算不上。」`);
    } else {
      await era.printAndWait(`「嗯？这就收工了？也太不经打了吧。」`);
    }
  }

  if (
    (era0(`base:${a}:0`) * 100) / era0(`maxbase:${a}:0`) < 50 ||
    (era0(`base:${a}:1`) * 100) / era0(`maxbase:${a}:1`) < 50
  ) {
    await era.printAndWait(`「一点皮外伤，回头发点医药费就行。」`);
  } else {
    await era.printAndWait(`「对手弱得像纸糊的一样，赢得太轻松了。」`);
  }

  return 0;
}

// @dungeon_attack_k15
async function dungeon_attack_k15(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;

  if (chara(target).invasion.状态 == 2) {
    if (era0(`talent:${target}:21`) == 1 || era0(`talent:${target}:22`) == 1) {
      await era.printAndWait(`「……省点力气吧，没用的。」`);

      return 0;
    } else if (
      era0(`talent:${target}:11`) == 1 ||
      era0(`talent:${target}:12`) == 1 ||
      era0(`talent:${target}:15`) == 1 ||
      era0(`talent:${target}:30`) == 1 ||
      era0(`talent:${target}:34`) == 1
    ) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「哼，就凭这种破绽百出的招数？」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「白费力气，看穿你了！」`);
      } else {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「真碍眼，快点退场吧！」`);
      }
    } else if (
      era0(`talent:${target}:10`) == 1 ||
      era0(`talent:${target}:26`) == 1
    ) {
      await era.printAndWait(`「识相点就趁早认输吧……」`);

      return 0;
    } else {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「别做无谓的挣扎了，算算胜率吧。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「漏洞这么明显，我可不客气了！」`);
      } else {
        await era.printAndWait(`「到此为止了。」`);
      }
    }
  } else {
    if (era0(`talent:${target}:21`) == 1 || era0(`talent:${target}:22`) == 1) {
      await era.printAndWait(`「魔王大人的差事，我向来办得利落。」`);

      return 0;
    } else if (
      era0(`talent:${target}:11`) == 1 ||
      era0(`talent:${target}:12`) == 1 ||
      era0(`talent:${target}:15`) == 1 ||
      era0(`talent:${target}:30`) == 1 ||
      era0(`talent:${target}:34`) == 1
    ) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「哼，一群送上门的靶子！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「螳臂挡车，真不知天高地厚。」`);
      } else {
        await era.printAndWait(`「不自量力，接招吧！」`);
      }
    } else if (
      era0(`talent:${target}:10`) == 1 ||
      era0(`talent:${target}:26`) == 1
    ) {
      await era.printAndWait(`「为了魔王大人，这一步绝不能退！」`);

      return 0;
    } else {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「就这点本事，也敢闯进来？」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「进了这扇门，还指望全身而退吗？」`);
      } else {
        await era.printAndWait(`「看好了，这局归我！」`);
      }
    }
  }

  return 0;
}

/**
 * ntr_koujo_k15：NTR 口上（**被别人/别的东西用时**——狂王方把影像送过来）。
 * 角色即 era_flag.target。
 *
 * 两段结构（结构照抄原版，不动）：
 *   ① 头一次进入时置 CFLAG:650（NTR 再捕获）—— 上面 EVENTTRAIN 的
 *      `kojo.NTR再捕获` 分支吃这个位；
 *   ② 按阶段 P 出词、并置该阶段的 CFLAG（651-657），每阶段两支：
 *      TALENT:76 淫乱 或 TALENT:85 爱慕 → 其余。
 *
 * P 阶段（调用点 ere/system/ntr.js 的 ntr_play / ntr_child_birth）：
 *   1 处女丧失 / 2 肛门 / 3 被狗且被围观 / 4 被狂王 / 5 两穴同时 /
 *   6 性处理便器 / 7 侍奉狂王（诀别）/ 20 出产。
 *
 * 语感落法与 benki 的分界（这条最要紧）：benki 是**被当便器用**，
 * 落点是羞耻 + 「反正已经这样了」的自嘲；NTR 是**别人在用**，
 * 落点是**对魔王大人的交代 + 独占欲 + 不安**（「还剩哪一处是您的」
 * 「不是您的孩子，我一个都不会疼」）。
 *
 * @param {(n: number) => number} [rand] RAND:N 随机源（本函数未消费，留形参）
 * @param {number} [P] NTR 阶段（1-7 与 20）
 * @returns {Promise<number>} 恒 0
 */
// @ntr_koujo_k15
async function ntr_koujo_k15(rand, P) {
  void rand;
  const target = era_flag.target;
  P = P ?? 0;

  // D 类加厚（ntr / colosseum / benki）：同处变体池的随机源，原句固定在池内第 1 支
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  if (chara(target).kojo.NTR再捕获 == 0) {
    // CFLAG:650  = 1（变量语义：CFLAG 族，650）
    chara(target).kojo.NTR再捕获 = 1;
  }

  if (P == 1) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「魔王大人，我的第一次被人从你手里抢走了。这笔账我记着。」`,
        );
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「魔王大人，第一次被抢走了。这一笔，我记在账本最前头。」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「唔……魔王大人，这种事我全记下来了，一件都不会漏。」`,
        );
      } else {
        await era.printAndWait(`「唔……魔王大人，是挺疼的。但我不会哭，也不会忘。」`);
      }
    }
    // CFLAG:651  = 1（变量语义：CFLAG 族，651）
    chara(target).kojo.NTR_651 = 1;
  } else if (P == 2) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「连后面都被用过了……魔王大人，我身上还剩哪一处是你的呢？」`,
        );
      } else {
        await era.printAndWait(`「后面也被算进账里了。魔王大人，我身上还剩什么干净地方？」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「魔王大人，不是前面，偏偏挑那种地方……可恶！」`,
        );
      } else {
        await era.printAndWait(`「魔王大人，偏偏用那种地方……好，这笔账我记死。」`);
      }
    }
    // CFLAG:652  = 1（变量语义：CFLAG 族，652）
    chara(target).kojo.NTR_652 = 1;
  } else if (P == 3) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「被狗弄成这样，还被拍了下来……魔王大人，你会笑话我吗？」`,
        );
      } else {
        await era.printAndWait(`「被狗弄了，还被围着看。魔王大人，你要是敢笑，我可真会记恨你。」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「魔王大人，被狗糟蹋也就算了，还要被人围着看……这事我死也不认。」`,
        );
      } else {
        await era.printAndWait(`「魔王大人，狗也就算了，旁边看戏的一个我都不会放过。」`);
      }
    }
    // CFLAG:653  = 1（变量语义：CFLAG 族，653）
    chara(target).kojo.NTR_653 = 1;
  } else if (P == 4) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「对着镜头，我脑子里却只晃着魔王大人的脸……真没出息啊，我。」`,
        );
      } else {
        await era.printAndWait(`「镜头怼过来的时候，我满脑子居然还是魔王大人。真是丢人。」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「魔王大人，狂王……行，这张脸我记牢了，迟早连本带利讨回来。」`,
        );
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「魔王大人，狂王那张脸我刻在脑子里了。早晚讨回来。」`);
      }
    }
    // CFLAG:654  = 1（变量语义：CFLAG 族，654）
    chara(target).kojo.NTR_654 = 1;
  } else if (P == 5) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「两边都被占满了，可我心里那个位置，还是只写着魔王大人一个名字。」`,
        );
      } else {
        await era.printAndWait(`「两边都被用了。可心里留着的位置，还是只有魔王大人一个。」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「魔王大人，一起上吗？也好，正好让我看清自己在他们眼里值几个钱。」`,
        );
      } else {
        await era.printAndWait(`「一起上啊？行，我正好算清自己值几个子儿。」`);
      }
    }
    // CFLAG:655  = 1（变量语义：CFLAG 族，655）
    chara(target).kojo.NTR_655 = 1;
  } else if (P == 6) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「身上写着标价……魔王大人，我身上每一处明明都该是你的才对。」`,
        );
      } else {
        await era.printAndWait(`「身上贴了价签。魔王大人，我本来该全是你的。」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「魔王大人，便器？行啊。那就一笔一笔算，这些人欠我的，我迟早收回来。」`,
        );
      } else {
        await era.printAndWait(`「便器？好啊。欠我的账，我一笔一笔记着。」`);
      }
    }
    // CFLAG:656  = 1（变量语义：CFLAG 族，656）
    chara(target).kojo.NTR_656 = 1;
  } else if (P == 7) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「舔着别人的东西还在笑……魔王大人，干脆把我忘了吧。」`,
        );
      } else {
        await era.printAndWait(`「笑着去舔别人的东西。魔王大人，把这样的我忘干净吧。」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「魔王大人，这样就算诀别了吧。我到最后，还是没能回到你身边。」`,
        );
      } else {
        await era.printAndWait(`「魔王大人，这就当是诀别吧。我到底还是没能回去。」`);
      }
    }
    // CFLAG:657  = 1（变量语义：CFLAG 族，657）
    chara(target).kojo.NTR_657 = 1;
  } else if (P == 20) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      await era.printAndWait(
        `「孩子生下来了。魔王大人，不是你的孩子，我一个都不会疼。」`,
      );
    } else {
      await era.printAndWait(
        `${maybe_opener('shoulder', target, 0.15)}「魔王大人，生下来了啊。行，我会活下去，把今天这笔账讲给所有人听。」`,
      );
    }
  }

  return 0;
}

/**
 * exucution_koujo_k15：处刑口上（绝望、告别、对魔王大人最后的话）。
 *
 * game.event.犬射精或处刑口上（TFLAG:16）取的是 ere/event/event-execution.js
 * 处置菜单（print_methods）的编号 —— 落到本函数的只有 4-7 这四支
 * （0-3 由流放 / 公开处刑 / 博物馆 / 猎奇分别接管）：
 *   4 做成肉便器 / 5 士兵化 / 6 固定示众 / 7 消除记忆后释放。
 *
 * @param {(n: number) => number} [rand] RAND:N 随机源（本函数未消费，留形参）
 * @returns {Promise<number>} 恒 0
 */
// @exucution_koujo_k15
async function exucution_koujo_k15(rand) {
  void rand;
  // 处刑四档各补两层：A 同处多变体（原句固定第 1 支）；B 关系追加。原句未动。
  const target = era_flag.target;
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const mark2 = era.get(`mark:${target}:2`) || 0;

  if (game.event.犬射精或处刑口上 == 4) {
    // A：肉便器刑
    if (rand_n(4) == 0) {
      await era.printAndWait(
        `「做成肉便器？魔王大人，行啊，反正我早学会怎么应付这种场子了。」`,
      );
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`「肉便器？行啊，反正你们也就这点花招。」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「记住了，是我自己走进去的，不是你们拖的。」`);
    } else {
      await era.printAndWait(`「别指望我哭着求饶，那套把戏我早戒了。」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「魔王大人……你最好别来看我，看了会后悔的。」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「哈……身子倒先软下来了，真叫人火大。」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「……不挣了，反正挣了也白搭。」`);
    } else {
      await era.printAndWait(`「……开什么玩笑，我还没认输呢！」`);
    }
  } else if (game.event.犬射精或处刑口上 == 5) {
    // A：士兵化
    if (rand_n(4) == 0) {
      await era.printAndWait(
        `「抹掉我的脑子再拿我当枪使？魔王大人，你这招可真够毒的。」`,
      );
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`「抹吧，抹干净点，别留半句多余的念想。」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「……等一下，我还有一笔账没……」`);
    } else {
      await era.printAndWait(`「听令行事？我连自己的话都懒得听了。」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「魔王大人……最后这一声，我还是叫了你。」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「服从……哈，这词从我嘴里说出来可真别扭。」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……遵命。这下满意了吧。」`);
    } else {
      await era.printAndWait(`「别想得逞……我还没输！」`);
    }
  } else if (game.event.犬射精或处刑口上 == 6) {
    // A：示众
    if (rand_n(4) == 0) {
      await era.printAndWait(
        `「锁在这儿当靶子给人糟蹋？魔王大人，那我就笑着扛到底，绝不让谁看笑话。」`,
      );
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`「看吧看吧，这张脸免费看，不收门票。」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「记住，我笑可不是因为不疼。」`);
    } else {
      await era.printAndWait(`「谁先移开眼，谁就算输。」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「魔王大人，既然你在看着，我就更不能低头了。」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「被这么盯着……该死，身子居然开始发热了……」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……随你们看吧，我不动了。」`);
    } else {
      await era.printAndWait(`「……笑什么笑，都给我闭嘴。」`);
    }
  } else if (game.event.犬射精或处刑口上 == 7) {
    // A：消去记忆后释放
    if (rand_n(4) == 0) {
      await era.printAndWait(
        `「清空记忆再放我出去？那我就从头查起，早晚把魔王大人再找出来。」`,
      );
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`「抹干净点，别留半句叫人堵心的碎片。」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「……忘了也好，省得夜里翻旧账睡不着。」`);
    } else {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「行啊，反正记着也没什么好痛快的。」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「魔王大人，下回撞见，我多半还是能一眼认出你。」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「忘掉以后，身子还会不会记得……算了，不问了。」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……抹吧，我没什么好说的了。」`);
    } else {
      await era.printAndWait(`「……随便，反正横竖都一样。」`);
    }
  }
}

/**
 * museum_koujo_k15：博物馆口上（被做成展品、给人看的场合）。
 *
 * game.event.博物馆口上（TFLAG:500）取的是 ere/event/event-museum.js 的
 * 展品菜单（exhibits）：
 *   0 石像 / 1 标本 / 2 蜡像 / 3 人体模型人偶 / 4 球型关节人偶 /
 *   5 金属雕像 / 6 冰雕 / 7 宝石像 / 8 屋内家具 / 9 画像。
 *
 * 落点：**被观看的意识** —— 她第一反应是「该怎么被看」而不是挣扎。
 *
 * @param {(n: number) => number} [rand] RAND:N 随机源（本函数未消费，留形参）
 * @returns {Promise<number>} 恒 0
 */
// @museum_koujo_k15
async function museum_koujo_k15(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));

  if (game.event.博物馆口上 == 0) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「变成石头也好，魔王大人，这样既不会生病，也不会变老，挺划算。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「石头不会饿，也不会累，这么算下来还挺省事呢。」`);
    } else {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「魔王大人，摆在这儿以后，是不是就再也不用盘算明天了？」`);
    }
  } else if (game.event.博物馆口上 == 1) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「标本？原来我被划进『稀有品种』那一栏了，这算夸奖吧？」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「挂在墙上以后，总算没人挑剔我站姿不端正了。」`);
    } else {
      await era.printAndWait(`「原来我算稀有品种啊，那同排摆着的还有谁？」`);
    }
  } else if (game.event.博物馆口上 == 2) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「蜡像啊……魔王大人，表情可得挑个上镜的。你说哪一种顺眼？」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「趁现在还能动，要不要替我摆个利落点的架势？」`);
    } else {
      await era.printAndWait(`「只能留一个表情的话，魔王大人，选我笑还是选我瞪人？」`);
    }
  } else if (game.event.博物馆口上 == 3) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「摆姿势这种活交给我，学两下就能拿捏到位。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「给人瞧着也没什么大不了，我本来就不怕生。」`);
    } else {
      await era.printAndWait(`「这个角度行不行？不满意就直说，我还能微调。」`);
    }
  } else if (game.event.博物馆口上 == 4) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「关节全换过了……原来身子能被改得这么顺手。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「以后当个乖巧摆件，倒也省得费脑筋了。」`);
    } else {
      await era.printAndWait(`「关节这么听摆布，魔王大人，这算不算把我重做了一遍？」`);
    }
  } else if (game.event.博物馆口上 == 5) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「魔王大人，金属雕像凉飕飕的。不过冷峻一点，看着更有排面吧？」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「敲一下听听？我现在准能发出挺清脆的响声。」`);
    } else {
      await era.printAndWait(`「冷是冷了点，可这么立着，比谁都体面不是？」`);
    }
  } else if (game.event.博物馆口上 == 6) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「封在冰里……我看得见外头，外头也看得见我吗？」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「冷归冷，至少这下谁也猜不透我在想什么了。」`);
    } else {
      await era.printAndWait(`「外头能看清我吗？我可把外头看得一清二楚呢。」`);
    }
  } else if (game.event.博物馆口上 == 7) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「做成宝石啊……那魔王大人，我可得亮久一点，久到你把我都忘掉为止。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「摆在正中间吧，魔王大人，这位置不就是留给最值钱的藏品吗？」`);
    } else {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「我会一直这么亮着，亮到你连我原本的模样都记不清。」`);
    }
  } else if (game.event.博物馆口上 == 8) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「当家具用啊？那以后每天托着杯子的，可都是我的手了。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「坐吧坐吧，我这辈子还没被人这么依仗过呢。」`);
    } else {
      await era.printAndWait(`「往后屋里零碎东西，全往我身上搁就是了。」`);
    }
  } else if (game.event.博物馆口上 == 9) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「要入画的话，魔王大人，记得画我笑的样子，别留副哭丧脸。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「画慢一点，这张脸我就留这么一回。」`);
    } else {
      await era.printAndWait(`「魔王大人，挂在墙上的我，会一直笑着等你推门回来。」`);
    }
  }
}

/**
 * banishment_koujo_k15：流放口上（绝望、告别）。
 *
 * game.event.流放口上（TFLAG:510）取的是 ere/event/event-banishment.js 的
 * 五选一菜单：0 就这样流放掉 / 1 施予男性化的诅咒 / 2 消去之前的记忆 /
 * 3 变成小动物后放生 / 4 让她回到成为勇者前的生活。
 *
 * 全 19 性格这一格都薄（§11.26），写的是「**她这个人的反应**」——
 * 伶俐那一位连告别都要先把话说圆。
 *
 * @param {(n: number) => number} [rand] RAND:N 随机源（本函数未消费，留形参）
 * @returns {Promise<number>} 恒 0
 */
// @banishment_koujo_k15
async function banishment_koujo_k15(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%

  // 【D 批】流放口上：76 淫乱 / 85 爱慕 / 兜底 三档，各档内 2-3 支变体，
  // 原句固定在兜底支的第一支。腔调不变：带刺、反话、把「魔王大人」当刀用。

  if (game.event.流放口上 == 0) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「流放啊？那正好，我可以去外头慢慢惦记你。」`);
      } else {
        await era.printAndWait(`「懒得亲手处置，是舍不得吧？我就当是这么回事了。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「说赶就赶出去……魔王大人，你真的一点不留恋？」`);
      } else {
        await era.printAndWait(`「既然是你发话，我走就是。不过我可不会说再见。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「连亲手了结我都嫌麻烦吗？魔王大人可真是省事到底。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「连句客套话都省了，真够干脆的。」`);
      } else {
        await era.printAndWait(`「行吧，那我就姑且把这算作你的仁慈了。」`);
      }
    }
    await era.printAndWait(`${target_name}把散下来的头发挽到耳后，抬脚就走。`);
  } else if (game.event.流放口上 == 1) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「把我变成男人？那下回见面，可就换我把你按住了。」`);
      } else {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「男人的身子，你就不好奇是什么滋味？我倒是挺想拿你试试。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「变成男人，以后就不能被你像从前那样抱了，真够狠的。」`);
      } else {
        await era.printAndWait(`「把我的心留着，却把身子改头换面，你算盘打得可真绝。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「变成男人？魔王大人，那我就顶着这副身子，再来找你算账。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「胸都平下去了……魔王大人，你连一眼都懒得多瞧吗？」`);
      } else {
        await era.printAndWait(`「这算什么处置，连句解释都不给。」`);
      }
    }
    await era.printAndWait(`${target_name}低头看着自己的手，笑得有些难看。`);
  } else if (game.event.流放口上 == 2) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「脑子里的账抹掉了，身子还记得清清楚楚。这算不算作弊？」`);
      } else {
        await era.printAndWait(`「真忘了的话，回头再请魔王大人重教一遍，我学得快着呢。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「把关于你的那段留给我吧，唯独这一份，我不想丢。」`);
      } else {
        await era.printAndWait(`「连你都要抹掉的话，我宁可什么都不剩。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「要拿走记忆，就把魔王大人这一笔也一并带走，不然太不公平了。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「那些日子全要变成一张白纸了呢。」`);
      } else {
        await era.printAndWait(`「连名字都要一并收走？做事倒真是周全。」`);
      }
    }
    await era.printAndWait(`她说话的声音越来越轻，最后只剩下呼吸。`);
  } else if (game.event.流放口上 == 3) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「变成小猫？那我就天天赖在你房里，赶都赶不走。」`);
      } else {
        await era.printAndWait(`「当只小动物也不亏，至少能名正言顺蹭你摸头。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「变成那样，我就再也没法开口叫你的名字了呢。」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「别把我变成不会说话的东西……算我求你这一回。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「变成小动物？那我就跑得远远的，省得再被谁捡回笼子里。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「爪子长出来了啊……」`);
      } else {
        await era.printAndWait(`「耳朵都在乱抖了……别盯着看。」`);
      }
    }
    await era.printAndWait(`她缩下去之前，还努力把腰挺直了一下。`);
  } else if (game.event.流放口上 == 4) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「送回从前？那我就乖乖待在原地，等你哪天再来抓我一回。」`);
      } else {
        await era.printAndWait(`「那种平淡日子，夜里可没人陪着折腾，你真舍得？」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「回到从前，就再也见不到你了……这招可真够狠的。」`);
      } else {
        await era.printAndWait(`「我早忘了怎么一个人过日子了，全是你害的。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「回到遇见魔王大人之前？那种日子，我已经想不起怎么过了。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「从前那个家，门朝哪边开我都快忘了呢。」`);
      } else {
        await era.printAndWait(`「回去以后，我拿什么表情去见熟人啊。」`);
      }
    }
    await era.printAndWait(`她说得轻描淡写，转身的时候却慢了半拍。`);
  }
}

/**
 * public_exucution_koujo_k15：公开处刑口上（绝望、告别）。
 *
 * game.event.公开处刑口上（TFLAG:520）取的是
 * ere/event/event-public-execution.js 的三选一菜单：
 *   0 凌辱刑 / 1 绞刑 / 2 魂粉碎。
 *
 * 与 grotesque 的分界：`grotesque_koujo_k15` 是操作者拍板「放着」
 * 的那一支（TFLAG:530），本批**不动**。
 *
 * @param {(n: number) => number} [rand] RAND:N 随机源（本函数未消费，留形参）
 * @returns {Promise<number>} 恒 0
 */
// @public_exucution_koujo_k15
async function public_exucution_koujo_k15(rand) {
  void rand;

  if (game.event.公开处刑口上 == 0) {
    await era.printAndWait(
      `「当众用坏为止？行啊，就当最后替魔王大人演一场压轴戏。」`,
    );
  } else if (game.event.公开处刑口上 == 1) {
    await era.printAndWait(
      `「脖子会直接勒断吧？魔王大人，我到最后一秒都会睁着眼看你。」`,
    );
  } else if (game.event.公开处刑口上 == 2) {
    await era.printAndWait(
      `「连灵魂都要打碎啊……那样的话，我就真认不出魔王大人了。」`,
    );
  }
}

// @grotesque_koujo_k15
async function grotesque_koujo_k15(rand) {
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

// @enterenemy_koujo_k15
async function enterenemy_koujo_k15(rand) {
  void rand;
  const a = era_flag.target;
  const sc = () => self_call(a); // %SELF_CALL(A)%：EVENT_K 分发前 TARGET=A（#233）

  if (era0(`talent:${a}:21`) == 1 || era0(`talent:${a}:22`) == 1) {
    await era.printAndWait(`「传说中的魔王，也不过如此吧。」`);
  } else if (
    era0(`talent:${a}:11`) == 1 ||
    era0(`talent:${a}:12`) == 1 ||
    era0(`talent:${a}:15`) == 1 ||
    era0(`talent:${a}:30`) == 1 ||
    era0(`talent:${a}:34`) == 1
  ) {
    await era.printAndWait(`「就让${sc()}来探探魔王到底有几斤几两！」`);
  } else if (era0(`talent:${a}:10`) == 1 || era0(`talent:${a}:26`) == 1) {
    await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「魔王这种存在……留不得，得趁早解决。」`);
  } else {
    await era.printAndWait(`「再强的魔王，也一定藏着破绽，让${sc()}找出来看看。」`);
  }
}

// @gohoubi_request_koujo_k15
async function gohoubi_request_koujo_k15(rand) {
  void rand;
  const a = era_flag.target;
  const a_name = chara_callname(a); // %SAVESTR:A%
  const sc = () => self_call(a); // %SELF_CALL(TARGET)%：EVENT_K 分发前 TARGET=A（#233）

  if (chara(a).stronghold.要求奖赏 == 0) {
    await era.printAndWait(`「迎击成功的话，给${sc()}结一笔赏金，现钱最实在！」`);
  } else if (
    chara(a).stronghold.要求奖赏 == 1 ||
    chara(a).stronghold.要求奖赏 == 2 ||
    chara(a).stronghold.要求奖赏 == 3
  ) {
    // 同一行输出：无后缀 PRINTFORM/PRINT 连续
    // 不换行，末行 PRINTFORMW 才收行。兽名三档的条件提到
    // 语句外当取值、文本留在输出语句里（#625）
    const beast_word =
      chara(a).stronghold.要求奖赏 == 1
        ? '狗'
        : chara(a).stronghold.要求奖赏 == 2
          ? '猪'
          : '马';
    await era.printAndWait(
      `「赢了的话，让${sc()}跟` + beast_word + `痛痛快快交配一回，成交吗？」`,
    );
  } else if (chara(a).stronghold.要求奖赏 == 4) {
    await era.printAndWait(
      `「打赢了，魔王大人得赏${sc()}一个吻，这买卖挺划算吧？」`,
    );
  } else if (chara(a).stronghold.要求奖赏 == 5) {
    await era.printAndWait(
      `「迎击成功的话，魔王大人得亲自射进${sc()}里面，不许赖账！」`,
    );
  } else if (chara(a).stronghold.要求奖赏 == 6) {
    await era.printAndWait(
      `「打赢了，就把魔王大人的精液赏给${sc()}当庆功酒，行不行？」`,
    );
  } else if (chara(a).stronghold.要求奖赏 == 7) {
    await era.printAndWait(`「赢了的话，让${sc()}被一大群人轮着折腾个够，够刺激吧！」`);
  } else if (chara(a).stronghold.要求奖赏 == 8) {
    await era.printAndWait(
      `${maybe_opener('breath', target, 0.15)}「迎击成功的话，${sc()}要尝尝魔王大人的『黄金甘露』，可别小气！」`,
    );
  } else if (chara(a).stronghold.要求奖赏 == 9) {
    await era.printAndWait(`${a_name}笑着提出，想把狩猎童贞当作迎击成功的报酬。`);
  }
}

// @gohoubi_after_koujo_k15
async function gohoubi_after_koujo_k15(rand, cid, choice) {
  void rand;
  void cid;
  const a = era_flag.target;
  const target_name = chara_callname(a); // %SAVESTR:TARGET%
  const sc = () => self_call(a); // %SELF_CALL(TARGET)%

  if (choice == 0) {
    await era.printAndWait(`「……行吧，白干一趟，权当替你攒人情了。」`);
    return 0;
  } else if (choice == 1) {
    await era.printAndWait(`「能拿到魔王大人的勋章，这趟可不算白跑。」`);
    await era.printAndWait(
      `${target_name}利落地把勋章别在胸前，嘴角翘起满意的弧度。`,
    );
    return 0;
  } else if (choice == 2) {
    if (chara(a).stronghold.要求奖赏 == 0) {
      await era.printAndWait(
        `「这下有本钱替魔王大人挑份小礼物了，要不要猜猜看是什么？」`,
      );
      await era.printAndWait(
        `${target_name}笑着把食指抵在唇边，摆出一副卖关子的神情。`,
      );
    } else if (chara(a).stronghold.要求奖赏 == 1) {
      if (era0(`talent:${a}:0`) == 1) {
        await era.printAndWait(
          `「第一次直接交给野狗……啊、顶得好深，脑子都烧晕了♡」`,
        );
        await era.printAndWait(
          `${target_name}四肢着地趴在地上，大腿还挂着落红，腰臀却已经主动迎着野狗摇晃起来……`,
        );
      } else {
        await era.printAndWait(
          `「野狗这根东西……呜啊，又烫又硬♡ 要全射进来了！」`,
        );
        await era.printAndWait(
          `${target_name}四肢着地伏在地上，唇角滴着口水，像发情的母狗般主动摆腰迎合抽插……`,
        );
      }
    } else if (chara(a).stronghold.要求奖赏 == 2) {
      if (era0(`talent:${a}:0`) == 1) {
        await era.printAndWait(
          `「第一次居然交给猪……啊、顶得这么深，简直要坏掉了♡」`,
        );
        await era.printAndWait(
          `${target_name}四肢着地趴在地上，大腿还挂着落红，腰臀却像母猪般主动摇摆着……`,
        );
      } else {
        await era.printAndWait(
          `「猪的肉棒……呜啊，搅得好狠♡ 里面要被灌满了！」`,
        );
        await era.printAndWait(
          `${target_name}四肢着地伏在地上，唇角滴着口水，像发情的母猪般主动摆腰迎合抽插……`,
        );
      }
    } else if (chara(a).stronghold.要求奖赏 == 3) {
      if (era0(`talent:${a}:0`) == 1) {
        await era.printAndWait(
          `「第一次就挑了匹马……啊、撑得好满，这买卖太值了♡」`,
        );
        await era.printAndWait(
          `${target_name}四肢着地趴在地上，大腿还挂着落红，腰臀却已经迎着马匹摇摆起来……`,
        );
      } else {
        await era.printAndWait(
          `「马的肉棒……呜啊，粗得受不了♡ 别停，全射进来！」`,
        );
        await era.printAndWait(
          `${target_name}四肢着地伏在地上，唇角滴着口水，主动摇晃腰臀吞吃着巨物的抽插……`,
        );
      }
    } else if (chara(a).stronghold.要求奖赏 == 4) {
      await era.printAndWait(`「嗯……啾……这口赏赐，${sc()}收下了♡」`);
      await era.printAndWait(`${target_name}闭上眼睛，眉眼舒展，沉醉在与你的深吻里……`);
    } else if (chara(a).stronghold.要求奖赏 == 5) {
      if (era0(`abl:${a}:2`) > era0(`abl:${a}:3`)) {
        await era.printAndWait(`「嗯啊……太痛快了，魔王大人，再深一点♡」`);
        await era.printAndWait(
          `${target_name}用双腿紧紧盘住你的腰，在猛烈的抽插下很快攀上了高潮……`,
        );
      } else {
        await era.printAndWait(
          `「魔王大人，后面早就准备好了，尽管往深处顶吧♡」`,
        );
        await era.printAndWait(
          `你将整根肉棒一插到底，在${target_name}紧致饥渴的肛穴里肆意捣弄。`,
        );
        await era.printAndWait(
          `${target_name}满脸满足，从喉咙里漏出肆无忌惮的娇喘……`,
        );
      }
    } else if (chara(a).stronghold.要求奖赏 == 6) {
      await era.printAndWait(`「唔……咕噜……多谢魔王大人款待，味道不赖♡」`);
      await era.printAndWait(
        `${target_name}意犹未尽地舔去嘴角残留，眼里闪着狡黠又满足的光……`,
      );
    } else if (chara(a).stronghold.要求奖赏 == 7) {
      if (era0(`talent:${a}:0`) == 1) {
        await era.printAndWait(`「啊、又换一根进来了……这阵仗太痛快了♡」`);
        await era.printAndWait(
          `尽管${target_name}腿间还流着处女血，却游刃有余地沉醉在混战般的欢愉里……`,
        );
      } else {
        await era.printAndWait(`「啊、前头后头全都顾不过来了……再来♡」`);
        await era.printAndWait(
          `${target_name}一边承接着身下的抽插一边熟练吞吐，彻底沉醉在乱交的狂欢里……`,
        );
      }
    } else if (chara(a).stronghold.要求奖赏 == 8) {
      await era.printAndWait(`「唔……咕噜……全喝干净了，魔王大人给的赏赐真带劲♡」`);
      await era.printAndWait(
        `${target_name}意犹未尽地舔净嘴角，露出心满意足的笑……`,
      );
    } else if (chara(a).stronghold.要求奖赏 == 9) {
      if (era0(`abl:${a}:2`) > era0(`abl:${a}:3`)) {
        await era.printAndWait(
          `「这么青涩的小家伙？别紧张，让${sc()}手把手教你长见识♡」`,
        );
        await era.printAndWait(
          `${target_name}熟练地扭动腰肢，用蜜穴贪婪地榨干了那名处男的精液……`,
        );
      } else {
        await era.printAndWait(
          `「这么青涩的小家伙？别怕，让${sc()}用后面给你上第一课♡」`,
        );
        await era.printAndWait(
          `${target_name}熟练地扭动腰肢，用肛穴贪婪地榨干了那名处男的精液……`,
        );
      }
    }
  }
}

// @osioki_koujo_k15
async function osioki_koujo_k15(rand, cid, choice) {
  void rand;
  void cid;
  const a = era_flag.target;
  const target_name = chara_callname(a); // %SAVESTR:TARGET%
  const sc = () => self_call(a); // %SELF_CALL(TARGET)%

  if (choice == 0) {
    await era.printAndWait(`「这回就这么揭过了？行，下回${sc()}肯定把功补上。」`);
    if (era0(`abl:${a}:21`) >= 3) {
      await era.printAndWait(
        `明明免了惩罚，${target_name}眼底却掠过一点藏不住的失落……`,
      );
    }
  } else if (choice == 1) {
    if (era0(`abl:${a}:21`) >= 3) {
      await era.printAndWait(
        `「呀啊！这电流麻得脑子都炸开了……不行，要高潮了♡」`,
      );
      await era.printAndWait(
        `明明是电椅的惩戒，${target_name}却发出压抑不住的媚叫……`,
      );
    } else {
      await era.printAndWait(
        `「唔！停下……太狠了！魔王大人，${sc()}认栽了，快关掉！」`,
      );
      await era.printAndWait(
        `${target_name}在电椅的剧痛里咬牙撑不住，眼角闪着泪光急急服软……`,
      );
    }
  } else if (choice == 2) {
    if (era0(`abl:${a}:17`) >= 3) {
      await era.printAndWait(
        `「嗯啊！要高潮了……想看就凑近点，别装正经♡」`,
      );
    } else {
      await era.printAndWait(`「唔……滚开！看什么看，都把眼珠子转过去！」`);
    }
  } else if (choice == 3) {
    if (era0(`abl:${a}:17`) >= 6) {
      await era.printAndWait(
        `「啊、止不住了！连排泄的样子都被看光了……居然这么刺激♡」`,
      );
    } else {
      await era.printAndWait(`「唔……混账，别凑过来！不许看！」`);
    }
  } else if (choice == 4) {
    if (era0(`abl:${a}:21`) >= 3) {
      await era.printAndWait(`「痛！……唔啊，偏偏越打越来劲是怎么回事♡」`);
    } else {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「痛死了！行了行了，${sc()}认罚，轻点行不行！」`);
    }
  } else if (choice == 5) {
    if (era0(`talent:${a}:88`) == 1 || era0(`talent:${a}:76`) == 1) {
      await era.printAndWait(
        `「唔……热乎乎的，尽管浇在${target_name}身上吧，别客气♡」`,
      );
    } else {
      await era.printAndWait(`「住手！别往${sc()}身上浇这种脏东西，恶心死了！」`);
    }
  } else if (choice == 6) {
    await era.print(`「这厕所怎么能脏成这样……那帮家伙平时到底在里头干嘛啊，真是服了。」`);
  } else if (choice == 7) {
    await era.print(`「饿得前胸贴后背了……得找点事分散注意力，不然真要发疯。」`);
  } else if (choice == 8) {
    await era.printAndWait(
      `「唔、忍不下去了……谁都好，快点来把${target_name}填满啊♡」`,
    );
  } else if (choice == 9) {
    await era.printAndWait(`「哈啊……唔……嗯……♡」`);
  }
}

// @gobi_koujo_k15, ARG:0
function gobi_koujo_k15(arg0, rand) {
  void rand;

  if (arg0 == 1) {
    return `呢。`;
  } else if (arg0 == 2) {
    return `！`;
  } else if (arg0 == 3) {
    return `……。`;
  } else if (arg0 == 4) {
    return `……。`;
  } else if (arg0 == 5) {
    return `……。`;
  } else {
    return `。`;
  }
}

ryouzyoku_kojo_family.register(15, dungeon_ryouzyoku_k15);
ryouzyoku_after_kojo_family.register(15, dungeon_ryouzyoku_after_k15);
benki_koujo_family.register(15, benki_koujo_k15);
dungeon_victory_family.register(15, dungeon_victory_k15);
dungeon_attack_family.register(15, dungeon_attack_k15);
ntr_koujo_family.register(15, ntr_koujo_k15);
exucution_koujo_family.register(15, exucution_koujo_k15);
museum_koujo_family.register(15, museum_koujo_k15);
banishment_koujo_family.register(15, banishment_koujo_k15);
public_exucution_koujo_family.register(15, public_exucution_koujo_k15);
grotesque_koujo_family.register(15, grotesque_koujo_k15);
enterenemy_koujo_family.register(15, enterenemy_koujo_k15);
gohoubi_request_koujo_family.register(15, () => gohoubi_request_koujo_k15());
gohoubi_after_koujo_family.register(15, (cid, choice) =>
  gohoubi_after_koujo_k15(undefined, cid, choice),
);
osioski_koujo_family.register(15, (cid, choice) =>
  osioki_koujo_k15(undefined, cid, choice),
);
gobi_koujo_family.register(15, gobi_koujo_k15);

kojo_message_com_family.register(15, kojo_message_com_15);
// 收尾钩子：`APPEND` 添笔落在正文**之后**（见 `kojo-k15-thicken.js` 的
// `kojo_append_after_15` 与 `kojo-k14-thicken.js` 的同款分工）。
kojo_append_after_family.register(15, kojo_append_after_15);
kojo_message_palamcng_family.register(15, kojo_message_palamcng_15);
kojo_message_markcng_family.register(15, kojo_message_markcng_15);
self_kojo_family.register(15, self_kojo_k15);

module.exports = {
  kojo_message_com_15,
  k15_kojo2,
  dog_kojo_15,
  colosseum_kojo_15,
  kojo_message_palamcng_15,
  kojo_message_markcng_15,
  self_kojo_k15,
  dungeon_ryouzyoku_k15,
  dungeon_ryouzyoku_after_k15,
  benki_koujo_k15,
  dungeon_victory_k15,
  dungeon_attack_k15,
  ntr_koujo_k15,
  exucution_koujo_k15,
  museum_koujo_k15,
  banishment_koujo_k15,
  public_exucution_koujo_k15,
  grotesque_koujo_k15,
  enterenemy_koujo_k15,
  gohoubi_request_koujo_k15,
  gohoubi_after_koujo_k15,
  osioki_koujo_k15,
  gobi_koujo_k15,
};
