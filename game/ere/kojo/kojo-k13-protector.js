/* eslint-disable no-irregular-whitespace, no-dupe-else-if */
/**
 * @file 庇护者性格口上 K13：EVENTTRAIN 存在标志 + 主体（issue #244）。
 *
 * == 头部检查（KOJO_MESSAGE_COM_13，与模板七条不同） ==
 *
 * ①TEQUIP:45 && SELECTCOM!=45 → return 0；②TFLAG:899（失神）→ return 0；
 * ③TEQUIP:89 → CALL DOG_KOJO_13, return 0；④TEQUIP:55 → CALL
 * COLOSSEUM_KOJO_13, return 0。ASSI 检查未实现（助手调教时照常出声）；
 * TALENT:9 与 TEQUIP:90 本函数不读。
 *
 * == 混写条件的读法（运算符序列同层不交叉） ==
 *
 * EVENTTRAIN 屈服Lv2/Lv3/淫乱的 `TALENT:157 && TALENT:110 || TALENT:114 ||
 * TALENT:119`：旧引擎的 && 与 || 同优先级、左结合，读作
 * `((TALENT:157 && TALENT:110) || TALENT:114) || TALENT:119`。该层的运算符序列
 * 是「`&&` … `||` … `||`」，`||` 之后没有 `&&`，左折叠与 C 式分组得到同一棵树
 * ——两种读法在一切取值上同值，故采用当前分组写法。
 *
 * == EVENTEND 淫乱体力>=500 分支的返回值 ==
 *
 * 该分支出完台词后没有单独 return 1，落到函数末尾的 return 0。事件分发的
 * emit() 不读处理器返回值，返回 0 与返回 1 在游戏内不可区分，故不补
 * return 1。
 *
 * SELL_MATURO_K0 成熟出售真身已随 #338 接通。
 */

'use strict';
const { maybe_opener } = require('#/kojo/openers');
const target = { lazy: true };

const era = require('#/era-electron');
const { sell_maturo_k0 } = require('#/system/stronghold/sell-maturo');
const { on, TIER } = require('#/system/event/registry');
const era_flag = require('#/era-utils/era-flag');
const { PALAMLV } = require('#/era-utils/palam-level');
const {
  kojo_message_com_family,
  kojo_append_after_family,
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
const { heart, self_call, allow_legacy_resist_first, mark_first_played } = require('#/kojo/kojo-text');
// 本项目新增 play（COM136–159）的 K13（庇护者）专属口上。见该模块文件头。
const { kojo_newplay_13 } = require('#/kojo/kojo-newplay-k13');
const {
  kojo_thicken_13,
  kojo_append_after_13,
} = require('#/kojo/kojo-k13-thicken');
const { get_look_info } = require('#/chara/look-info');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const { chara_callname, chara_name } = require('#/utils/callname-utils');
const {
  peek_aftertrain_q,
  peek_aftertrain_s,
} = require('#/event/event-aftertrain');
const {
  gohoubi_after_koujo_family,
  osioski_koujo_family,
  gohoubi_request_koujo_family,
} = require('#/kojo/kojo-dungeon-after');
const {
  ryouzyoku_kojo_family,
  ryouzyoku_after_kojo_family,
} = require('#/kojo/kojo-dungeon-ravish');

/** 读未声明的序号返回 undefined 而非 0（#13），口上条件一律 || 0 作缺省处理 */
const era0 = (k) => era.get(k) || 0;

function bind_ctx(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const assi = era_flag.assi;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const player_name = chara_callname(era_flag.player); // %SAVESTR:PLAYER%
  const assi_name = assi >= 0 ? chara_callname(assi) : ''; // %SAVESTR:ASSI%
  const master_name = chara_name(0); // %NAME:MASTER%
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  const kojo = chara(target).kojo;
  return {
    rand_n,
    target,
    assi,
    target_name,
    player_name,
    assi_name,
    master_name,
    sc,
    kojo,
  };
}

// EVENTTRAIN #PRI 档：存在标志 + 总开关补 0
on(
  'EVENTTRAIN',
  () => {
    game.kojo.口上存在_13 = 1; // FLAG:113 = 1（K13 口上存在标志）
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
    game.kojo.口上存在_13 = 0;
  },
  TIER.LATER,
);

// eventtrain_k13：EVENTTRAIN NORMAL 档
async function eventtrain_k13(rand) {
  const _t220 = era_flag.target;
  if ((era.get(`ex_talent:${_t220}:2`) || 0) !== 0) return 0;
  if (((era.get(`talent:${_t220}:220`) || 0) !== 0 || (_t220 >= 201 && _t220 <= 210) || _t220 === 100) && (era.get(`ex_talent:${_t220}:2`) || 0) === 0) return 0;

  const { rand_n, target, target_name, master_name, sc, kojo } = bind_ctx(rand);
  if (game.kojo.口上开关 <= 0) {
    return 0;
  }
  if (era0(`talent:${target}:173`) != 1) {
    return 0;
  }

  if ((era.get(`cflag:${target}:9387`) || 0) > 0) {
    if (kojo.初调教 == 0) kojo.初调教 = 1;
    return 0;
  }
  if (kojo.初调教 == 0) {
    era.drawLine();

    if (rand_n(2) == 0 && era0(`talent:${target}:157`)) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「哎呀哎呀，这可真叫人伤脑筋呢。」`);

      if (
        era0(`talent:${target}:200`) == 1 ||
        era0(`talent:${target}:205`) == 1
      ) {
        await era.printAndWait(`「既然连武器都被收走了，那也没办法了呢。」`);
      } else if (
        era0(`talent:${target}:201`) == 1 ||
        era0(`talent:${target}:206`) == 1
      ) {
        await era.printAndWait(`「没想到连${sc()}都被你捉住了，真有几分本事呢。」`);
      } else if (
        era0(`talent:${target}:202`) == 1 ||
        era0(`talent:${target}:207`) == 1
      ) {
        await era.printAndWait(`「这可真是遇上大麻烦了呢。」`);
      } else if (
        era0(`talent:${target}:203`) == 1 ||
        era0(`talent:${target}:208`) == 1
      ) {
        await era.printAndWait(`「可以网开一面，放过${sc()}吗？」`);
      }

      if (rand_n(2) == 0) {
        await era.printAndWait(
          `沦为阶下囚的${target_name}轻轻歪了歪头，神色依旧从容沉静。`,
        );
      } else {
        await era.printAndWait(`${target_name}单手托着下巴，神态悠然得像在自家客厅小坐。`);
      }
    } else {
      await era.printAndWait(`「哎呀哎呀，${sc()}到底还是落到你手里了呢。」`);
      await era.printAndWait(
        `「要是敢对${sc()}做那些过分的事，${sc()}可不会轻易饶了你哦。」`,
      );
      await era.printAndWait(`「现在收手还来得及，再好好想想吧。」`);
      if (era0(`talent:${target}:157`)) {
        await era.printAndWait(`（亲爱的……无论如何，我都一定要平安回到你身边。）`);
      }
    }
    // CFLAG:201  = 1（变量语义：CFLAG 族，201）
    kojo.初调教 = 1;
    return 1;
  } else if (kojo.初调教 >= 1 && kojo.NTR再捕获 == 1) {
    if (era0(`talent:${target}:85`) || era0(`talent:${target}:76`)) {
      era.drawLine();
      await era.printAndWait(`${target_name}低垂着眼帘，指尖紧紧绞在一起。「请原谅我……${sc()}先前糊涂，辜负了您。」`);
      await era.printAndWait(`「过去那桩错事，求您宽宏大量，就让它揭过去吧……」`);
      await era.printAndWait(`「往后${sc()}定会安安分分，全心全意伺候您的。」`);

      // CFLAG:650  = 0（变量语义：CFLAG 族，650）
      kojo.NTR再捕获 = 0;
    } else {
      era.drawLine();
      await era.printAndWait(`${target_name}垂下眼睫，轻声叹了口气。「对不起……请原谅${sc()}吧……」`);
      await era.printAndWait(`「往后${sc()}定会安安分分，全心全意伺候您的。」`);
      if (era0(`talent:${target}:157`)) {
        await era.printAndWait(`（亲爱的……就算再难，我也一定要回到你身边。）`);
      }

      // CFLAG:650  = 0（变量语义：CFLAG 族，650）
      kojo.NTR再捕获 = 0;
    }
    return 1;
  } else if (kojo.初调教 < 2 && era0(`mark:${target}:2`) == 1) {
    era.drawLine();
    if (era0(`talent:${target}:157`)) {
      await era.printAndWait(
        `「哎呀哎呀，想靠这种粗暴的法子让${sc()}屈服吗？」`,
      );
      await era.printAndWait(`「这点手段，可动摇不了${sc()}的心意哦。」`);
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「况且……${sc()}的身心，早就托付给那个人了。」`);

      if (
        era0(`talent:${target}:110`) ||
        era0(`talent:${target}:114`) ||
        era0(`talent:${target}:119`)
      ) {
        await era.printAndWait(
          `${target_name}神色从容地挺直脊背，胸前丰盈随呼吸轻轻起伏，`,
        );
      } else {
        await era.printAndWait(
          `${target_name}神色从容地抚过自己单薄的胸口，`,
        );
      }
      await era.printAndWait(`唇边噙着温润的笑意，指腹缓缓摩挲过无名指上的婚戒。`);
    } else {
      await era.printAndWait(`「比起折腾这些无谓的事，不如做点更有意思的，如何？」`);
    }
    // CFLAG:201  = 2（变量语义：CFLAG 族，201）
    kojo.初调教 = 2;
    return 1;
  } else if (kojo.初调教 < 3 && era0(`mark:${target}:2`) == 2) {
    era.drawLine();
    if (
      (era0(`talent:${target}:157`) && era0(`talent:${target}:110`)) ||
      era0(`talent:${target}:114`) ||
      era0(`talent:${target}:119`)
    ) {
      await era.printAndWait(
        `「哎呀……好吧，${sc()}承认这阵子心绪确实有点乱了。」`,
      );
      await era.printAndWait(
        `「可即便困住了身子，你也夺不走${target_name}的心哦。」`,
      );
      await era.printAndWait(
        `「不如就此罢手吧，这对你和${target_name}都好。」`,
      );
      await era.printAndWait(
        `${target_name}像安抚任性的孩子般，温声注视着${master_name}的双眼。`,
      );
    } else {
      await era.printAndWait(`「${sc()}才不会……任由你摆布呢。」`);
      await era.printAndWait(`「无论如何，${sc()}都不会轻易认输的。」`);
      await era.printAndWait(`「再这么耗下去也没什么意义，你明白了吗？」`);
      await era.printAndWait(`${target_name}收起往日那份随和，定定地望过来，语气里透着不容退让的倔强。`);
      if (era0(`talent:${target}:157`)) {
        await era.printAndWait(`（这可如何是好……亲爱的，快点来救救${sc()}吧……）`);
      }
    }
    // CFLAG:201  = 3（变量语义：CFLAG 族，201）
    kojo.初调教 = 3;
    return 1;
  } else if (
    kojo.初调教 < 4 &&
    era0(`mark:${target}:2`) == 3 &&
    era0(`talent:${target}:85`) == 0
  ) {
    era.drawLine();
    if (
      (era0(`talent:${target}:157`) && era0(`talent:${target}:110`)) ||
      era0(`talent:${target}:114`) ||
      era0(`talent:${target}:119`)
    ) {
      await era.printAndWait(`「哎呀哎呀……今天也过来了呀。」`);
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「你这么热切的话，${sc()}也……」`);
      await era.printAndWait(`「没什么，呵……那么，今天也要开始了吗？」`);
      await era.printAndWait(`${sc()}唇角泛起一缕柔软的笑意，神情早已没了初见时的戒备，`);
      await era.printAndWait(`顺从地舒展身姿，将自己交到了${master_name}手中。`);
    } else {
      await era.printAndWait(`「您才是主人……${sc()}已经认输了。」`);
      await era.printAndWait(`「所以，${sc()}不会再徒劳挣扎了……」`);
      await era.printAndWait(`「只要您开口，${sc()}什么都会听从的。」`);
      if (era0(`talent:${target}:157`)) {
        await era.printAndWait(`（对不起，亲爱的……${sc()}实在撑不住了……）`);
      }
    }
    // CFLAG:201  = 4（变量语义：CFLAG 族，201）
    kojo.初调教 = 4;
    return 1;
  } else if (
    kojo.初调教 < 5 &&
    era0(`talent:${target}:76`) == 1 &&
    era0(`talent:${target}:85`) == 0
  ) {
    era.drawLine();
    if (
      (era0(`talent:${target}:157`) && era0(`talent:${target}:110`)) ||
      era0(`talent:${target}:114`) ||
      era0(`talent:${target}:119`)
    ) {
      await era.printAndWait(`「哎呀，可算等到您了${heart(1)}」`);
      await era.printAndWait(`「把${sc()}这副身子，从里到外都染上您的味道吧。」`);
      await era.printAndWait(
        `「平日里再怎么端庄体面，终究还是个女人呢……这副身子，如今彻底尝到欢愉的滋味了。」`,
      );
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「那么，今天打算怎么疼爱${sc()}呢，主人${heart(3)}」`);
    } else {
      await era.printAndWait(`「把${sc()}调教得这么不知羞耻……真该好好谢谢您呢。」`);
      await era.printAndWait(
        `「作为一个女人……不，作为您亲手养熟的母狗，总算明白自己有多贪欢了。」`,
      );
      await era.printAndWait(`「往后也请您多费心，好好疼爱这条听话的母狗哦♪」`);
      if (era0(`talent:${target}:157`)) {
        await era.printAndWait(
          `「那个人的事，早就无所谓啦……眼下我只想要您那根滚烫的大肉棒呢♪」`,
        );
      }
    }
    // CFLAG:201  = 5（变量语义：CFLAG 族，201）
    kojo.初调教 = 5;
    return 1;
  } else if (kojo.初调教 < 6 && era0(`talent:${target}:85`) == 1) {
    era.drawLine();

    await era.printAndWait(
      `「呵……${sc()}想，自己终于找到真正想守在身边的人了。谢谢您。」`,
    );
    await era.printAndWait(
      `「活了这么久，${sc()}差点都忘了，心里装满一个人原来是这么暖和的滋味。」`,
    );
    await era.printAndWait(`「往后，可要好好疼爱${sc()}哦♪」`);

    // CFLAG:201  = 6（变量语义：CFLAG 族，201）
    kojo.初调教 = 6;
    return 1;
  } else if (era_flag.assi < 0) {
    await k13_kojo2(rand); // CALL K13_KOJO2
  } else {
    await k13_kojo2(rand); // CALL K13_KOJO2
  }
}

// k13_kojo2
async function k13_kojo2(rand) {
  const { rand_n, target, sc } = bind_ctx(rand);

  if (era0(`mark:${target}:3`) == 3 && game.kojo.口上开关 == 2) {
    era.drawLine();
    await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「哎呀，请把视线移开好吗？看着你，${sc()}心里实在发寒。」`);
    await era.printAndWait(`「如果可以的话，请你立刻从${sc()}眼前消失吧。」`);
    await era.printAndWait(`「多看你一眼，${sc()}连晚饭都要咽不下了。」`);
    if (era0(`talent:${target}:157`)) {
      await era.printAndWait(`（亲爱的……${sc()}绝不会忘记你，请再等我一阵子。）`);
    }
    return 1;
  } else if (era0(`mark:${target}:2`) == 0 && game.kojo.口上开关 == 2) {
    era.drawLine();
    if (rand_n(2) == 0) {
      await era.print(`「哎呀，今天又打算折腾些什么呢？」`);
      await era.print(`「无论对${sc()}做什么，结果都是一样的哦。」`);
      await era.printAndWait(`「听${sc()}一句劝，早点死了这条心吧。」`);
    } else {
      await era.printAndWait(`「怎么站在那儿不说话，是有什么想对${sc()}讲的吗？」`);
      await era.printAndWait(`「不管你费多少心思，对${sc()}来说都只是白费工夫哦。」`);
      await era.printAndWait(`「所以呀，还是趁早罢手吧。」`);
    }
    if (era0(`talent:${target}:157`)) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`（亲爱的……放心吧，${sc()}绝不会向这种人低头的。）`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`（亲爱的……即便相隔这么远，${sc()}也会咬牙撑下去的。）`);
      } else {
        await era.printAndWait(`（亲爱的还在家里等着${sc()}回去呢……绝不能在这里倒下。）`);
      }
    }
    return 1;
  } else if (era0(`mark:${target}:2`) == 1 && game.kojo.口上开关 == 2) {
    era.drawLine();
    if (rand_n(2) == 0) {
      await era.print(`「哎呀，你还是不肯死心呢。」`);
      await era.print(`「${sc()}早就说过，自己是不会轻易屈服的哦。」`);
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「算了，你想怎么做就随你便吧。」`);
    } else {
      await era.printAndWait(`「哎呀，今天又按时过来了呢……真拿你没办法。」`);
      await era.printAndWait(
        `「不管对${sc()}做什么都白费力气，这话不是早就告诉过你吗？」`,
      );
      await era.printAndWait(`「无论来多少次，${sc()}都不会低头的。」`);
    }
    if (era0(`talent:${target}:157`)) {
      await era.printAndWait(`（亲爱的……请借给${sc()}一点勇气吧……）`);
    }
    return 1;
  } else if (era0(`mark:${target}:2`) == 2 && game.kojo.口上开关 == 2) {
    era.drawLine();
    await era.printAndWait(`「难道说……${sc()}就要一直这样下去了吗……」`);
    await era.printAndWait(`「${sc()}快要……不，没什么，只是走神了。」`);
    await era.printAndWait(
      `「就算再难熬，${sc()}也不能就这样放弃呀……」`,
    );
    if (era0(`talent:${target}:157`)) {
      await era.printAndWait(`（亲爱的……${sc()}快撑不住了，请再给我一点力气吧……）`);
    }
    return 1;
  } else if (
    era0(`mark:${target}:2`) == 3 &&
    era0(`talent:${target}:85`) == 0 &&
    era0(`talent:${target}:76`) == 0 &&
    game.kojo.口上开关 == 2
  ) {
    era.drawLine();
    await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「不行了……真的到极限了……」`);
    await era.printAndWait(`「是${sc()}先前太天真，小看了您的手段呢。」`);
    await era.printAndWait(`「所以求您……别再对${sc()}做更过分的事了，好吗？」`);
    if (era0(`talent:${target}:157`)) {
      await era.printAndWait(`（亲爱的……对不起，${sc()}已经……实在抗拒不了了……）`);
    }
    return 1;
  } else if (era0(`talent:${target}:76`) == 1 && game.kojo.口上开关 == 2) {
    era.drawLine();

    if (rand_n(3) == 0) {
      await era.printAndWait(`「哎呀，可算把您盼来了……今天也会好好疼爱${sc()}吧？」`);
      await era.printAndWait(
        `「才刚听见您的脚步声，${sc()}下面就已经湿得一塌糊涂了呢。」`,
      );
      await era.printAndWait(`「请您再多费些心，把${sc()}调教得更贪欢些吧♪」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「哎呀，您来了呢……${sc()}可一直盼着这一刻呢。」`);
      await era.printAndWait(
        `${maybe_opener('breath', target, 0.15)}「一想到待会儿您要给${sc()}的赏赐，浑身就先烧起来了呢。」`,
      );
      await era.printAndWait(`「来吧，请您慢慢品尝${sc()}这副身子哦♪」`);
    } else {
      await era.printAndWait(`「欢迎回来……${sc()}盼着今天的赏赐，身子早就软得发烫了。」`);
      await era.printAndWait(
        `「一个人等在房里的时候，满脑子都是您，浑身燥得坐立难安呢。」`,
      );
      await era.printAndWait(
        `「快过来吧，请您狠狠浇透${sc()}这股压不住的燥热♪」`,
      );
    }
    return 1;
  } else if (era0(`talent:${target}:85`) == 1 && game.kojo.口上开关 == 2) {
    era.drawLine();

    if (rand_n(3) == 0) {
      await era.printAndWait(`「您回来啦……今天手头的事都忙完了吗？」`);
      await era.printAndWait(`「${sc()}一直守在这儿等您呢。」`);
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「来吧，先到${sc()}怀里来，我们好好亲热一会儿……」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(
        `「今天也准时回来了呢……看您眉眼间带着倦色，忙坏了吧？」`,
      );
      await era.printAndWait(`「${sc()}一整天都在惦记着您呢。」`);
      await era.printAndWait(`「来吧，把身子交给我，让${sc()}好好抱抱您。」`);
    } else {
      await era.printAndWait(`「辛苦啦，今天也忙到这时候才得空吧？」`);
      await era.printAndWait(`「${sc()}一整天都在惦记着您呢。」`);
      await era.printAndWait(`「别拘束了，快躺下来，让${sc()}好好帮您解解乏吧♪」`);
    }
    return 1;
  }
  return 0;
}

// eventend_k13：EVENTEND NORMAL 档
async function eventend_k13(rand) {
  const _t220 = era_flag.target;
  if ((era.get(`ex_talent:${_t220}:2`) || 0) !== 0) return 0;
  if (((era.get(`talent:${_t220}:220`) || 0) !== 0 || (_t220 >= 201 && _t220 <= 210) || _t220 === 100) && (era.get(`ex_talent:${_t220}:2`) || 0) === 0) return 0;

  const { rand_n, target, target_name, sc, kojo } = bind_ctx(rand);
  if (game.kojo.口上开关 <= 0) {
    return 0;
  }
  if (era0(`talent:${target}:173`) != 1) {
    return 0;
  }

  if (era0(`base:${target}:0`) <= 0) {
    return 0;
  }

  if (era0(`mark:${target}:3`) == 3 && era0(`talent:${target}:85`) == 0) {
    era.drawLine();
    await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「哎呀……真是叫人彻底寒心的行径呢。」`);
    await era.printAndWait(`「连呼吸同一屋的空气，都让${sc()}胃里发凉。」`);
    await era.printAndWait(`「真的受够了……请你出去吧。」`);
    if (era0(`talent:${target}:157`)) {
      await era.printAndWait(`（亲爱的……${sc()}绝不会忘记你，请再等我一阵子。）`);
    }
    return 1;
  } else if (
    era0(`mark:${target}:2`) <= 1 &&
    era0(`talent:${target}:85`) == 0
  ) {
    era.drawLine();
    if (rand_n(3) == 0) {
      await era.print(`「哎呀，今天就到此为止了吗？」`);
      await era.printAndWait(`「再怎么反复折腾，也不过是白费力气罢了。」`);
    } else if (rand_n(2) == 0) {
      await era.print(`「总算安静下来了呢……」`);
      await era.printAndWait(`「你还是不打算就此收手吗？」`);
    } else {
      await era.printAndWait(`「结束了呢。」`);
      await era.printAndWait(`「无论对${sc()}做什么，都是徒劳哦。」`);
      await era.printAndWait(`「听句劝，趁早别再做这些无谓的事了吧。」`);
    }
    if (era0(`talent:${target}:157`)) {
      await era.printAndWait(`（亲爱的……哪怕身在异处，${sc()}也在为你守着底线呢。）`);
    }
    return 1;
  } else if (
    era0(`mark:${target}:2`) == 2 &&
    era0(`talent:${target}:85`) == 0
  ) {
    era.drawLine();
    if (kojo.初调教 < 3 && era0(`mark:${target}:2`) == 2) {
      await era.print(`「才没有动摇呢……绝对没有的事……」`);
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「${sc()}绝不会轻易如你所愿的。」`);
      await era.printAndWait(`${target_name}转过身背对着你，指尖略微发颤地扣起衣襟。`);
    } else {
      await era.print(`「总算结束了吗……」`);
      await era.print(`「早就说过，无论对${sc()}做什么都一样没用……」`);
      await era.printAndWait(`「${sc()}还撑得住，还没打算认输呢……」`);
    }
    if (era0(`talent:${target}:157`)) {
      await era.printAndWait(`（亲爱的……请再多给${sc()}一点勇气吧……）`);
    }
    return 1;
  } else if (
    era0(`mark:${target}:2`) == 3 &&
    era0(`talent:${target}:85`) == 0
  ) {
    era.drawLine();
    await era.printAndWait(`「呼……浑身都使不上劲了……」`);
    await era.printAndWait(`「是${sc()}先前太天真，小看了您的手段呢。」`);
    await era.printAndWait(`「所以求您……别再对${sc()}做更过分的事了，好吗？」`);
    if (era0(`talent:${target}:157`)) {
      await era.printAndWait(`（亲爱的……对不起，${sc()}快守不住了……）`);
    }
    return 1;
  } else if (
    era0(`talent:${target}:76`) == 1 &&
    era0(`base:${target}:0`) >= 500
  ) {
    era.drawLine();
    await era.printAndWait(`「哎呀，这就结束啦？明儿也请您多来疼爱${sc()}哦♪」`);
    await era.printAndWait(`「${sc()}会乖乖洗净身子等您过来的♪」`);
  } else if (
    era0(`talent:${target}:76`) == 1 &&
    era0(`base:${target}:0`) <= 500
  ) {
    era.drawLine();
    await era.printAndWait(`「今天真叫人痛快……${sc()}心里满得快要溢出来了♪」`);
    await era.printAndWait(`「明天也要养足精神再来找${sc()}亲热哦，我等着您♪」`);
    return 1;
  } else if (
    era0(`talent:${target}:85`) == 1 &&
    era0(`base:${target}:0`) >= 500
  ) {
    era.drawLine();
    await era.printAndWait(`「今天也辛苦您了，谢谢您肯留下来陪着${sc()}♪」`);
    await era.printAndWait(`「下次得空了，也要早点来看${sc()}哦♪」`);
    return 1;
  } else if (
    era0(`talent:${target}:85`) == 1 &&
    era0(`base:${target}:0`) <= 500
  ) {
    era.drawLine();
    await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「今天真是热烈呢……${sc()}被您抱得浑身都暖洋洋的♪」`);
    await era.printAndWait(`「累坏了吧？先好好歇着，想撒娇了随时过来找${sc()}哦♪」`);
    return 1;
  }
  return 0;
}

/**
 * **COM122（阴茎互捅）、COM135（自助舔舐）与 COM150（`<癖好名>调教`）的 K13 正文** —— 本文件自带的
 * 一层，由 `kojo_message_com_13` 头部调用（接线方式同 `kojo_newplay_13` /
 * `kojo_thicken_13`）。
 *
 * == 为什么不写进 `kojo_message_com_13` 的 `selectcom` 链 ==
 *
 * K13 有 `APPEND` 叠加层（`kojo-k13-thicken.js`），而探针
 * `_audit/probes/kojo-k13-append-probe.cjs` 钉着一条不变量：
 * **「`kojo_message_com_13` 里有 `selectcom` 分支的号」==「`APPEND` 的键」**
 * （基干＋添笔成对，防「正文不出声还被添一句」）。122/135/150 此前是空缺、不在
 * `APPEND` 里，分支直接写进那条链就会让不变量失衡（实测 FAIL 1486/1487）。
 * 它们的文案本来就是整段六档、不是一句添笔，也用不上叠加层 ⇒ 独立成一层、
 * 头部调用，与 newplay / thicken 同一分工。
 *
 * == 三个号（先读实现）==
 *
 * - **122 阴茎互捅**：`system/train/com-advanced.js` 的 `com122` / `message_b122`。
 *   调教者与对象**各用自己的阴茎相互摩擦**（对等摩擦、不是插入）；门 `able122`
 *   （同文件 :167）要求 `TALENT:121 男人` 或 `TALENT:122 扶她` ⇒ 对象必有阴茎，
 *   旁白照此写。（与 109 触手凌辱阴茎 / 31 口交的**单向**不同，这一号是对等。）
 * - **135 自助舔舐**：`system/train/com-advanced.js` 的 `com135` / `message_b135`。
 *   门 `able135`（同文件 :339）只在 **`TALENT:314 == 4`（无头骑士）** 成立，
 *   正文写的是「**拿下自己的头**、放到阴部处舔舐」⇒ 摘头是这一号的**前提**，
 *   旁白照此写（不是弯腰那种柔韧系）。
 * - **150 `<癖好名>调教`**：`system/train/com-tentacle.js` 的 `com150`。印出的
 *   名字是 `${fetish(target)}调教`（`cstr:<cid>:7`），结算按 `ABL:4 局部感觉`
 *   分档、再乘 `ABL:40 局部中毒`。⇒ 反应的「对象」是**她自己的癖好**、不是某个
 *   写死的部位：名字一律从 `cstr:7` 取，取不到时退回「那里」。
 *
 * == 计数器 / 档位 ==
 *
 * `cflag:319`（122）/ `cflag:410`（135）/ `cflag:419`（150）—— 口上私有槽，与各 K 主文件**同号
 * 约定**（一个角色只挂一个 K 层）。取号经 `_audit/probes/_slot-registry.cjs
 * --claim 319 410 419` 复核为净空。
 * 档位与同文件 `selectcom == 0` 那支同一把尺：淫乱 6 / 爱慕 5 / 屈服刻印Lv3 4 /
 * Lv2 3 / 其余 2。低两档**不预设亲昵**，也不称「您」（4 档起才称「您」，与正文
 * `mark:2 == 3` 支一致）。同一档只有一条（照主文件既有分支的写法，不建随机池）。
 *
 * @param {(n: number) => number} [rand] 随机源（本层不用，仅为与其余层同形）
 * @returns {Promise<number>} 1 = 本层出词（调用方 `return 0`）；0 = 不是这三号
 */
async function kojo_free_13(rand) {
  const { target, target_name, sc } = bind_ctx(rand);

  // —— 自助舔舐（COM135）——
  if (era_flag.selectcom == 135) {
    const c135 = era0(`cflag:${target}:410`);
    if (c135 == 0) {
      if (era0(`mark:${target}:2`) >= 2) {
        await era.printAndWait(`「哎呀，要我自己动手吗？真是个偷懒的坏孩子呢。」`);
      } else {
        await era.printAndWait(`「要自己舔自己……哎呀，你的兴致还真是让人摸不着头脑呢。」`);
      }
      await era.printAndWait(
        `${target_name}轻叹一声，双手托住脸颊把头从颈间摘下，动作稳当得像在收拾日常琐事。`,
      );
      // CFLAG:410  = 1（变量语义：CFLAG 族，410 —— 自助舔舐口上计数器）
      era.set(`cflag:${target}:410`, 1);
      return 1;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (c135 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「哎呀，您可要看仔细了♪ 哪儿最怕痒，${sc()}自己心里最清楚呢♪」`,
        );
        await era.printAndWait(
          `${target_name}轻轻调整了两回托着头的角度，挑出最顺手的位置，舌尖一下也没停。`,
        );
        // CFLAG:410  = 6（变量语义：CFLAG 族，410）
        era.set(`cflag:${target}:410`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (c135 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「您想看的话，那就……嗯，让您好好看个够吧♪」`);
        // CFLAG:410  = 5（变量语义：CFLAG 族，410）
        era.set(`cflag:${target}:410`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (c135 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「好吧，照您说的做就是了……真拿您没办法呢。」`);
        await era.printAndWait(
          `${target_name}一板一眼地照着吩咐去做，只在舌尖探进深处时轻不可闻地屏了口气。`,
        );
        // CFLAG:410  = 4（变量语义：CFLAG 族，410）
        era.set(`cflag:${target}:410`, 4);
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (c135 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「嗯……才没有舒服呢，只是腰不小心晃了一下而已……」`);
        // CFLAG:410  = 3（变量语义：CFLAG 族，410）
        era.set(`cflag:${target}:410`, 3);
      } else if (c135 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「哎呀……要我自己做这么难为情的事，你也太会刁难人了。」`);
        // CFLAG:410  = 2（变量语义：CFLAG 族，410）
        era.set(`cflag:${target}:410`, 2);
      }
      return 1;
    }
  }

  // —— 自由局部调教（COM150，指令名随时取 `cstr:7` 的 <癖好名>）——
  if (era_flag.selectcom == 150) {
    const c150 = era0(`cflag:${target}:419`);
    const fetish = era.get(`cstr:${target}:7`) || '那里';
    if (c150 == 0) {
      if (era0(`mark:${target}:2`) >= 2) {
        await era.printAndWait(
          `「针对${fetish}的调教呀……哎呀，连我的这点小习惯都记得这么牢，真是有心呢。」`,
        );
      } else {
        await era.printAndWait(
          `「拿${fetish}来捉弄我吗？哎呀，挑这种弱点下手，可不太厚道哦。」`,
        );
      }
      await era.printAndWait(
        `${target_name}下意识掩了掩那处，又无奈地慢慢松开手，目光静静跟着探过来的指尖。`,
      );
      // CFLAG:419  = 1（变量语义：CFLAG 族，419 —— 自由局部调教口上计数器）
      era.set(`cflag:${target}:419`, 1);
      return 1;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (c150 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「哎呀，对，就是那儿♪ 既然都摸清我的弱点了，就别再吊着${sc()}的胃口啦♪」`,
        );
        await era.printAndWait(
          `${target_name}主动把那一处往你指尖贴了贴，眼波流转间带着几分娇嗔的催促。`,
        );
        // CFLAG:419  = 6（变量语义：CFLAG 族，419）
        era.set(`cflag:${target}:419`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (c150 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哎呀……您连这种细枝末节都记在心里……嗯，那就别停手呀♪」`);
        // CFLAG:419  = 5（变量语义：CFLAG 族，419）
        era.set(`cflag:${target}:419`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (c150 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「随您怎么摆弄吧……反正${sc()}也不会拒绝您的。」`);
        await era.printAndWait(
          `${target_name}顺从地舒展开身子任你施为，只在指腹按中那一处时悄然并紧了膝盖。`,
        );
        // CFLAG:419  = 4（变量语义：CFLAG 族，419）
        era.set(`cflag:${target}:419`, 4);
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (c150 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……别老盯着那儿碰呀，那才不算什么奇怪的癖好呢。」`);
        // CFLAG:419  = 3（变量语义：CFLAG 族，419）
        era.set(`cflag:${target}:419`, 3);
      } else if (c150 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「净挑人怕痒的地方欺负，你这法子未免太坏心眼了些。」`);
        // CFLAG:419  = 2（变量语义：CFLAG 族，419）
        era.set(`cflag:${target}:419`, 2);
      }
      return 1;
    }
  }

  // —— 阴茎互捅（COM122）—— 扶她向 ——
  //
  // 引擎正文（`system/train/com-advanced.js` 的 `com122` / `message_b122`）：
  // 调教者与对象**各用自己的阴茎相互摩擦**（对等摩擦、不是插入）；门 `able122`
  // （同文件 :167）要求 `TALENT:121 男人` 或 `TALENT:122 扶她` ⇒ 对象必有阴茎。
  // 计数器 CFLAG:319 —— 口上私有槽（同各 K 主文件的 301-390 那批共用号），取号经
  // `_audit/probes/_slot-registry.cjs --claim 319` 复核为净空。低两档不预设亲昵，
  // 也不称「您」（4 档起才称「您」，与正文 `mark:2 == 3` 支一致）。
  if (era_flag.selectcom == 122) {
    const c122 = era0(`cflag:${target}:319`);
    if (c122 == 0) {
      if (era0(`mark:${target}:2`) >= 2) {
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「要把那里贴在一起磨吗？哎呀，您的主意还真是花样百出呢。」`,
        );
      } else {
        await era.printAndWait(`「拿那东西直接往我身上蹭……哎呀，你也太不懂分寸了。」`);
      }
      await era.printAndWait(
        `${target_name}嘴上虽说着不要，腰肢却还是顺从地往前送了半寸，刚一相抵便红着耳根别开了脸。`,
      );
      // CFLAG:319  = 1（变量语义：CFLAG 族，319 —— 阴茎互捅口上计数器）
      era.set(`cflag:${target}:319`, 1);
      return 1;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (c122 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「哎呀，对，就是这样♪ 两根凑在一块儿磨，谁先软了腿可还不好说呢，${sc()}不会先认输哦♪」`,
        );
        await era.printAndWait(
          `${target_name}自己轻巧地调着腰身的角度，蹭到敏感处时悄悄抿住唇，反倒嫌你动得太慢。`,
        );
        // CFLAG:319  = 6（变量语义：CFLAG 族，319）
        era.set(`cflag:${target}:319`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (c122 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「您想贴在一起磨的话，那就由着您吧♪ 嗯……贴上来好烫呢……」`);
        // CFLAG:319  = 5（变量语义：CFLAG 族，319）
        era.set(`cflag:${target}:319`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (c122 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「好啦，我知道了……您既然想做，那便来吧。」`);
        await era.printAndWait(
          `${target_name}缓缓沉下腰迎合上来，动作虽还生涩，却一次也没有躲闪。`,
        );
        // CFLAG:319  = 4（变量语义：CFLAG 族，319）
        era.set(`cflag:${target}:319`, 4);
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (c122 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……只是不小心蹭到一下，才没有什么感觉呢……」`);
        // CFLAG:319  = 3（变量语义：CFLAG 族，319）
        era.set(`cflag:${target}:319`, 3);
      } else if (c122 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「哎呀，贴得这么紧真叫人不自在……请你别乱动好吗？」`);
        // CFLAG:319  = 2（变量语义：CFLAG 族，319）
        era.set(`cflag:${target}:319`, 2);
      }
      return 1;
    }
  }

  return 0;
}

// kojo_message_com_13
async function kojo_message_com_13(rand) {
  const { rand_n, target, target_name, sc, kojo } = bind_ctx(rand);

  const clitoris_word = (cid) =>
    era0(`talent:${cid}:122`) !== 0 ? '阴茎' : '阴核';
  let P = 0;

  if (era0(`tequip:${target}:45`) && era_flag.selectcom != 45) {
    return 0;
  }

  if (game.train.失神) {
    return 0;
  }

  if (era0(`tequip:${target}:89`) && (typeof selectcom !== "undefined" ? selectcom : era_flag.selectcom) != 89) {
    await dog_kojo_13(rand_n); // CALL DOG_KOJO_13
    return 0;
  }

  if (era0(`tequip:${target}:55`)) {
    await colosseum_kojo_13(rand_n); // CALL COLOSSEUM_KOJO_13
    return 0;
  }

  // —— 本项目新增 play（COM136–159）的 K13 专属口上 ——
  if (await kojo_newplay_13(rand_n)) {
    return 0;
  }
  if (await kojo_thicken_13(rand_n)) return 0; // 加厚层：正文无专属分支的指令（见 kojo-k13-thicken.js）
  if (await kojo_free_13(rand_n)) return 0; // 阴茎互捅 122 / 自助舔舐 135 / 自由局部调教 150（见 kojo_free_13 文件内注释）

  if (era_flag.selectcom == 0) {
    if (kojo.爱抚 == 0) {
      mark_first_played();
      if (era0(`mark:${target}:2`) >= 2) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呀……再这么细细地摸下去，${sc()}可要受不了了……」`);
        if (era0(`talent:${target}:157`)) {
          await era.printAndWait(`（那个人从来没这样缠着我抚弄过……真是的，心都要乱了。）`);
        }
      } else {
        await era.printAndWait(`「光这么来回揉弄，${sc()}可没什么感觉哦。」`);
        if (era0(`talent:${target}:157`)) {
          await era.printAndWait(`（那个人从来没这样缠着我抚弄过……真是的，心都要乱了。）`);
        }
      }
      // CFLAG:301  = 1（变量语义：CFLAG 族，301）
      kojo.爱抚 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.爱抚 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……再多摸摸${sc()}吧，快把这副身子彻底哄热起来♪」`);
        // CFLAG:301  = 6（变量语义：CFLAG 族，301）
        kojo.爱抚 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.爱抚 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「请再重一点抚弄${sc()}……嗯，还想要更多呢♪」`);

        // CFLAG:301  = 5（变量语义：CFLAG 族，301）
        kojo.爱抚 = 5;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.爱抚 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「呀……明明只是被您这么摸着，腰怎么就软了……」`);
        if (era0(`talent:${target}:157`)) {
          await era.printAndWait(
            `（这么汹涌的快感……再这样下去，连那个人的脸都要记不清了……）`,
          );
        }
        // CFLAG:301  = 4（变量语义：CFLAG 族，301）
        kojo.爱抚 = 4;
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (kojo.爱抚 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哎呀……你的手法，倒是比我想的还细致呢。」`);
        // CFLAG:301  = 3（变量语义：CFLAG 族，301）
        kojo.爱抚 = 3;
      } else if (
        era0(`mark:${target}:2`) <= 1 &&
        (kojo.爱抚 <= 1 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「哎呀，手法这么生疏，怕是没怎么好好哄过女孩子吧？」`,
        );
        // CFLAG:301  = 2（变量语义：CFLAG 族，301）
        kojo.爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 1) {
    if (kojo.舔阴 == 0 && allow_legacy_resist_first(target)) {
      if (era0(`talent:${target}:0`) == 1) {
        await era.printAndWait(`「哎呀，那种地方怎么能用嘴碰呢……请别舔呀。」`);
      } else {
        await era.printAndWait(`「哎呀！你突然把脸凑到那儿做什么呀……」`);
      }
      // CFLAG:302  = 1（变量语义：CFLAG 族，302）
      kojo.舔阴 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.舔阴 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「像只撒娇的小狗呢……呵呵，慢慢舔着，倒真挺舒服的♪」`);
        // CFLAG:302  = 5（变量语义：CFLAG 族，302）
        kojo.舔阴 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.舔阴 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「还想要更多呢……呀，舌尖都钻进来了♪」`);
        // CFLAG:302  = 4（变量语义：CFLAG 族，302）
        kojo.舔阴 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.舔阴 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……那种地方被您这么舔着，身子都要发麻了……」`);
        // CFLAG:302  = 3（变量语义：CFLAG 族，302）
        kojo.舔阴 = 3;
      } else if (kojo.舔阴 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「不行呀，别舔那里……真的太难为情了……」`);
        if (era0(`talent:${target}:157`)) {
          await era.printAndWait(`（那种私密的地方被人用舌头侍弄……那个人从没对我做过这种事……）`);
        }
        // CFLAG:302  = 2（变量语义：CFLAG 族，302）
        kojo.舔阴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 2) {
    if (kojo.肛门爱抚 == 0 && allow_legacy_resist_first(target)) {
      await era.printAndWait(`「哎呀，你怎么摸到后面去了？再这样${sc()}可要生气了哦。」`);
      // CFLAG:TARGET:303  = 1（变量语义：CFLAG 族，TARGET:303）
      kojo.肛门爱抚 = 1;
      return 0;
    } else {
      P = era0(`palam:${target}:3`) + era0(`delta:${target}:3`);

      if (
        era0(`talent:${target}:76`) == 1 &&
        P >= PALAMLV[2] &&
        (kojo.肛门爱抚 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哈啊……不行，连后面都被您弄得发软了……好奇怪的滋味♪」`);
        // CFLAG:303  = 7（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        P < PALAMLV[2] &&
        (kojo.肛门爱抚 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「再多往里揉几下吧……后面都已经润开了呢♪」`);
        // CFLAG:303  = 6（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        P >= PALAMLV[2] &&
        (kojo.肛门爱抚 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「把${sc()}连后面都调教得这么敏感，您可得负起责任来哦♪」`,
        );
        // CFLAG:303  = 5（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        P < PALAMLV[2] &&
        (kojo.肛门爱抚 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……再多逗弄一会儿，里面痒得受不住了……」`);
        // CFLAG:303  = 4（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 4;
      } else if (
        P >= PALAMLV[2] &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.肛门爱抚 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「怎么会……那种地方居然有了感觉，明明不可以这样的……」`,
        );
        // CFLAG:303  = 3（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 3;
      } else if (kojo.首次耻情Lv2 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(
          `「请快点停手吧……后面真的很不舒服，我真要动气了哦。」`,
        );
        // CFLAG:303  = 2（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 3) {
    if (kojo.自慰 == 0 && allow_legacy_resist_first(target)) {
      await era.printAndWait(`「居然叫${sc()}当着你的面自己动手……你也太会欺负人了。」`);
      // CFLAG:TARGET:304  = 1（变量语义：CFLAG 族，TARGET:304）
      kojo.自慰 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`talent:${target}:0`) == 1 &&
        (kojo.自慰 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「光靠自己根本解不了馋呢……${sc()}想要更痛快的欢愉呀。」`);
        // CFLAG:304  = 9（变量语义：CFLAG 族，304）
        kojo.自慰 = 9;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:31`) >= 3 &&
        (kojo.自慰 <= 7 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「哎呀……${sc()}好像真的迷上被您看着自慰的滋味了呢。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「才刚想到您，手指就自己滑下去了……真是习惯成自然了呢。」`);
        } else {
          await era.printAndWait(
            `「呵……您瞧，${clitoris_word(target)}早就肿得发硬了，明白${sc()}想要什么了吗？」`,
          );
        }
        // CFLAG:304  = 8（变量语义：CFLAG 族，304）
        kojo.自慰 = 8;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:31`) < 3 &&
        (kojo.自慰 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「总让${sc()}一个人摸多寂寞呀，您不来搭把手吗♪」`);
        } else {
          await era.printAndWait(`「${sc()}下面早就湿答答的了……要凑近些瞧瞧吗♪」`);
        }
        // CFLAG:304  = 7（变量语义：CFLAG 族，304）
        kojo.自慰 = 7;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`talent:${target}:0`) == 1 &&
        (kojo.自慰 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「光用手指哪够呀……${sc()}想要您的肉棒呢。」`);
        // CFLAG:304  = 6（变量语义：CFLAG 族，304）
        kojo.自慰 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:31`) >= 3 &&
        (kojo.自慰 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「再不来抱抱${sc()}的话，${sc()}可就要只顾着自己玩弄身子了哦♪」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「嗯……当着您的面自己抚弄，竟然这么让人发颤……」`);
        } else {
          await era.printAndWait(`「手指根本停不下来了……您快帮帮${sc()}吧……」`);
        }
        // CFLAG:304  = 5（变量语义：CFLAG 族，304）
        kojo.自慰 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:31`) < 3 &&
        (kojo.自慰 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「原来您这么喜欢看${sc()}自己动手呀？呵呵，真坏呢。」`);
        } else {
          await era.printAndWait(`「您可要看仔细了，${sc()}这贪吃的小穴正为您张着呢。」`);
        }
        // CFLAG:304  = 4（变量语义：CFLAG 族，304）
        kojo.自慰 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:31`) >= 1 &&
        (kojo.自慰 <= 2 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「明明想停的……手指却不听使唤，自己越揉越快了……」`);
        } else {
          await era.printAndWait(
            `「都是您害的……${sc()}好像真的迷上这种羞人的事了……」`,
          );
        }
        // CFLAG:304  = 3（变量语义：CFLAG 族，304）
        kojo.自慰 = 3;
      } else if (kojo.自慰 <= 1 || game.kojo.口上开关 == 2) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「别一直盯着看呀……真叫人抬不起头来。」`);
        } else {
          await era.printAndWait(`「别逼着${sc()}做这么难为情的事了，好吗？」`);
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
      if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「哎呀，您就这么喜欢${sc()}的胸口吗？」`);
      } else {
        await era.printAndWait(`「哎呀，老盯着胸口揉，跟个爱撒娇的小孩子一样呢。」`);
      }
      // CFLAG:TARGET:306  = 1（变量语义：CFLAG 族，TARGET:306）
      kojo.胸爱抚 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.胸爱抚 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……别老捻着尖儿揉呀，乳头都硬得发挺了……」`);
        // CFLAG:306  = 5（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.胸爱抚 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「只要您喜欢，想怎么揉都随您哦。」`);
        // CFLAG:306  = 4（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 4;
      } else if (
        era0(`abl:${target}:1`) >= 3 &&
        (kojo.胸爱抚 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「呀……乳头那里太敏感了，轻一点呀……」`);
        // CFLAG:306  = 3（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 3;
      } else if (kojo.胸爱抚 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「真像个没长大的孩子呢，就这么爱抓着胸口不放。」`);
        // CFLAG:306  = 2（变量语义：CFLAG 族，306）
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
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「哎呀……还是头一回，被人吻得这么热烈呢。」`);
        if (era0(`talent:${target}:157`)) {
          await era.printAndWait(
            `「${sc()}真是头一回尝到这种吻呢……当初那个人，从来没这样缠着我亲过。」`,
          );
        }
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era_flag.assiplay == 0 &&
        era0(`tequip:${target}:89`) == 0 &&
        era0(`tequip:${target}:90`) == 0
      ) {
        await era.printAndWait(`「嗯……能这样和您接吻，${sc()}心里甜得都要化开了。」`);
        if (era0(`talent:${target}:157`)) {
          await era.printAndWait(`（亲爱的，对不起……${sc()}的初吻，终究还是被别人夺走了。）`);
        }
      } else {
        await era.printAndWait(`「这可是人家的初吻呢，能不能温柔一点呀……」`);
        if (era0(`talent:${target}:157`)) {
          await era.printAndWait(`（亲爱的，对不起……${sc()}连初吻都没能守住。）`);
        }
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      kojo.接吻 = 1;
      return 0;
    } else if (kojo.接吻 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「哎呀，您可算舍得吻${sc()}了呢♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「呵呵，您的嘴唇，${sc()}可是惦记好久了呢。」`);
      } else {
        await era.printAndWait(`「不过是偷了个吻罢了，可别太得意哦。」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      kojo.接吻 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.接吻 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「还想把舌头探进来缠着玩吗？呵呵，那就随您心意吧♪」`);
        // CFLAG:307  = 5（变量语义：CFLAG 族，307）
        kojo.接吻 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.接吻 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「哪止是夺走了唇瓣……连${sc()}这颗心，都一并被您拿去了呢。」`);
        // CFLAG:307  = 4（变量语义：CFLAG 族，307）
        kojo.接吻 = 4;
      } else if (
        era0(`abl:${target}:10`) >= 2 &&
        (kojo.接吻 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「怎么样，和${sc()}接吻的滋味还合心意吗？」`);
        // CFLAG:307  = 3（变量语义：CFLAG 族，307）
        kojo.接吻 = 3;
      } else if (kojo.接吻 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……别突然压过来呀……」`);
        // CFLAG:307  = 2（变量语义：CFLAG 族，307）
        kojo.接吻 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 7) {
    if (kojo.自己扒开 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「看得清楚吗？${sc()}这处贪欢的花穴，正为您敞着呢♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「您凑近些仔细看看吧……能瞧见${sc()}最里面吗♪」`);
      } else {
        await era.printAndWait(`「哎呀……要自己把这里掰开给人看，实在太羞人了。」`);
      }
      // CFLAG:TARGET:308  = 1（变量语义：CFLAG 族，TARGET:308）
      kojo.自己扒开 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.自己扒开 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「好看吗？${sc()}这里早就为您润透了哦♪」`);
        // CFLAG:306  = 5（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.自己扒开 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「好看吗……这么私密的地方，${sc()}可只给您一个人看呢♪」`);
        // CFLAG:306  = 4（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 4;
      } else if (
        era0(`abl:${target}:17`) >= 3 &&
        (kojo.自己扒开 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「您看清了吗……${sc()}这最难为情的地方……」`);
        // CFLAG:306  = 3（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 3;
      } else if (kojo.胸爱抚 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「真拿你没办法……偏要叫人做这么难为情的事。」`);
        // CFLAG:306  = 2（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 169（自己扒开后穴，CFLAG:340）
  // 【2026-10-22】169 自己扒开后穴（AM `COMF14_Ａくぱぁさせる` 的移植指令）。
  // 结构照本文件 selectcom == 7（自己扒开）那支：首次单写计数器、复述接计数器分档；
  // 语感照本文件正文（嘴上不饶人、自称 `${sc()}`、对话一律「」、
  // 低两档不称「您」——同 `kojo_free_13` 的文件内约定）。
  if (era_flag.selectcom == 169) {
    if (kojo.自己扒开后穴 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「哎呀，连后面都想瞧个仔细吗？真拿您没办法，那便让您看个够吧♪」`,
        );
        await era.printAndWait(
          `${target_name}从容地抬起腰，双手轻轻分开臀瓣，回眸冲你弯起眼角。`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「连后面也要看呀……真是的，既然您想瞧，那就看吧。」`,
        );
        await era.printAndWait(
          `${target_name}轻声嗔怪了一句，还是耳根泛红地顺从分开臀瓣，把后穴露了出来。`,
        );
      } else {
        await era.printAndWait(
          `「要自己把后面掰开给人看……哎呀，你的兴致还真是让人伤脑筋呢。」`,
        );
        await era.printAndWait(
          `${target_name}无奈地轻叹一声，迟疑片刻，到底还是把手绕到身后轻轻分开。`,
        );
      }
      // CFLAG:TARGET:340（槽位见 `facade/chara-kojo.js` 的 自己扒开后穴）
      kojo.自己扒开后穴 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.自己扒开后穴 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「哎呀，又想看啦？好啦好啦，给您撑到最开，这下称心如意了吧♪」`,
        );
        await era.printAndWait(
          `${target_name}用指尖把褶皱撑开，还体贴地把腰肢往你眼前送近了些。`,
        );
        kojo.自己扒开后穴 = 5;
      } else if (kojo.自己扒开后穴 <= 3 || game.kojo.口上开关 == 2) {
        if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「看清楚了吗？${sc()}的后面，如今也只为您一个人敞着呢。」`,
          );
          await era.printAndWait(
            `${target_name}分开臀瓣的手没松开，望向你的眼神早已变得柔和顺从。`,
          );
        } else {
          await era.printAndWait(
            `「盯得这么专注……哎呀，你是真中意瞧这种地方呀。」`,
          );
          await era.printAndWait(
            `${target_name}垂下眼帘把手绕到身后，指尖刚用力分开，腰肢还是轻颤着缩了一下。`,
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
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「一根哪够呢……您要不要再多伸几根手指进来呀？」`);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`talent:${target}:85`) == 1
      ) {
        await era.printAndWait(`「您的手指又细又长，每次一勾，里面都麻酥酥的♪」`);
      } else {
        await era.printAndWait(`「哎呀……手指突然顶进来，里面胀得好难受……」`);
      }
      // CFLAG:TARGET:309  = 1（变量语义：CFLAG 族，TARGET:309）
      kojo.插入手指 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.插入手指 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……再往深处搅一搅吧，${sc()}居然盼着被您顶到底呢♪」`);
        // CFLAG:309  = 5（变量语义：CFLAG 族，309）
        kojo.插入手指 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`mark:${target}:2`) == 3 &&
        (kojo.插入手指 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「呀……您手指勾得太准了，腰都自己跟着晃起来了……」`);
        // CFLAG:309  = 4（变量语义：CFLAG 族，309）
        kojo.插入手指 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.插入手指 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「别在里面搅出那种水声呀……太羞人了……」`);
        // CFLAG:309  = 3（变量语义：CFLAG 族，309）
        kojo.插入手指 = 3;
      } else if (kojo.插入手指 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「里面撑得好难受……请你先停手好吗？」`);
        // CFLAG:309  = 2（变量语义：CFLAG 族，309）
        kojo.插入手指 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 9) {
    if (kojo.舔肛 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「哎呀，后面被您舔得滑溜溜的，真舒服呢。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「哎呀，那么脏的地方怎么能用嘴亲呢……真是的♪」`);
      } else {
        await era.printAndWait(`「快停下呀……那儿脏，怎么能用舌头碰呢……」`);
      }
      // CFLAG:TARGET:310  = 1（变量语义：CFLAG 族，TARGET:310）
      kojo.舔肛 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.舔肛 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哎呀……后面被您舔得暖烘烘的，好像自己松开了呢……」`);
        // CFLAG:310  = 5（变量语义：CFLAG 族，310）
        kojo.舔肛 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.舔肛 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「连这么私密的地方您都肯细细疼爱……${sc()}真不知该怎么谢您才好。」`);
        // CFLAG:310  = 4（变量语义：CFLAG 族，310）
        kojo.舔肛 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.舔肛 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「后面被舔得湿漉漉的……身子都要发软了……」`);
        // CFLAG:310  = 3（变量语义：CFLAG 族，310）
        kojo.舔肛 = 3;
      } else if (kojo.舔肛 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「你在想些什么呀……舔那种地方，你不嫌脏吗？」`);
        // CFLAG:310  = 2（变量语义：CFLAG 族，310）
        kojo.舔肛 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 10) {
    if (kojo.振动宝石 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「呀……这么密密麻麻地震上来，马上就要受不了了……」`);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`talent:${target}:85`) == 1
      ) {
        await era.printAndWait(`「这小东西震得人骨头都酥了，用多了真会上瘾呢……」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「哎呀，拿这么不知羞耻的小玩意儿抵上来，真拿你没办法……」`);
      }
      // CFLAG:TARGET:311  = 1（变量语义：CFLAG 族，TARGET:311）
      kojo.振动宝石 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.振动宝石 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哈啊……下面被震得麻成一片，都快分不清东南西北了……」`);
        // CFLAG:311  = 5（变量语义：CFLAG 族，311）
        kojo.振动宝石 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`mark:${target}:2`) == 3 &&
        (kojo.振动宝石 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……麻麻痒痒的挺舒服，请您继续按在那儿吧……」`);
        // CFLAG:311  = 4（变量语义：CFLAG 族，311）
        kojo.振动宝石 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.振动宝石 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……腰腿都在发麻，身子轻飘飘的快撑不住了……」`);
        // CFLAG:311  = 3（变量语义：CFLAG 族，311）
        kojo.振动宝石 = 3;
      } else if (kojo.振动宝石 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「哎呀，别一直死按着那里震呀……」`);
        // CFLAG:311  = 2（变量语义：CFLAG 族，311）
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
            `「居然让这种滑腻的小虫子拿走${sc()}的头一回……您可真是个坏心眼的人呢。」`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「您真舍得把${sc()}的第一次交给这种东西吗？事后可别后悔哦。」`,
          );
        } else {
          await era.printAndWait(`「住手呀……怎么能拿这种活物往里面塞呢……」`);
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「哎呀，模样长得怪渗人的……可钻进来怎么这么痒呢♪」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「哎呀，您怎么还养着这么稀奇古怪的小东西呢。」`);
        } else {
          await era.printAndWait(`「这滑溜溜的是什么东西……请拿远一点好吗？」`);
        }
      }
      // CFLAG:312  = 1（变量语义：CFLAG 族，312）
      kojo.壶虫 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.壶虫 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哈啊……它在最里面扭来扭去地蹭着，痒得心尖都在发颤呢♪」`);
        // CFLAG:312  = 5（变量语义：CFLAG 族，312）
        kojo.壶虫 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.壶虫 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……一想到这是您亲手放进来的，连这股蠕动都让人发软了……」`);
        // CFLAG:312  = 4（变量语义：CFLAG 族，312）
        kojo.壶虫 = 4;
      } else if (
        era0(`abl:${target}:2`) >= 3 &&
        (kojo.壶虫 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「它在里面不停地钻来钻去……求您快点取出来吧……」`);
        // CFLAG:312  = 3（变量语义：CFLAG 族，312）
        kojo.壶虫 = 3;
      } else if (kojo.壶虫 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「太叫人发毛了……你非要塞这种东西进来，到底图什么呢？」`);
        // CFLAG:312  = 2（变量语义：CFLAG 族，312）
        kojo.壶虫 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 11 && era0(`tequip:${target}:11`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (kojo.壶虫着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呵……取出来了呀，接下来该换您亲自来疼爱${sc()}了吧？」`);
      // CFLAG:372  = 3（变量语义：CFLAG 族，372）
      kojo.壶虫着脱 = 3;
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (kojo.壶虫着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「嘶……拉出来时刮得有点疼呢，请轻一点呀。」`);
      // CFLAG:372  = 2（变量语义：CFLAG 族，372）
      kojo.壶虫着脱 = 2;
    } else if (kojo.壶虫着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`${target_name}长长舒出一口气，双腿仍有些发软。「总算取出来了……」`);
      // CFLAG:372  = 1（变量语义：CFLAG 族，372）
      kojo.壶虫着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 12) {
    if (kojo.振动杖 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「哎呀，您藏着这么厉害的好东西，怎么早不拿出来给${sc()}试试呢？」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「您要是早些拿出这宝贝，${sc()}说不定都要顾不上理您了呢，呵呵。」`,
        );
      } else {
        await era.printAndWait(`「哎呀……这东西嗡嗡地震得也太厉害了……」`);
      }
      // CFLAG:313  = 1（变量语义：CFLAG 族，313）
      kojo.振动杖 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.振动杖 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「这股震劲儿直往骨头缝里钻，真叫人上瘾……好想就这么一直沉在里面♪」`,
        );
        // CFLAG:313  = 5（变量语义：CFLAG 族，313）
        kojo.振动杖 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.振动杖 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「这小道具真要命……嗯，贴在上面酥得腿都合不拢了♪」`);
        // CFLAG:313  = 4（变量语义：CFLAG 族，313）
        kojo.振动杖 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.振动杖 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「用这么霸道的道具欺负人，实在太犯规了……」`);
        // CFLAG:313  = 3（变量语义：CFLAG 族，313）
        kojo.振动杖 = 3;
      } else if (kojo.振动杖 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「哎呀……震得腰都发麻了，快拿开呀……」`);
        // CFLAG:313  = 2（变量语义：CFLAG 族，313）
        kojo.振动杖 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 13 && era0(`tequip:${target}:13`)) {
    if (kojo.肛门虫 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「哎呀，这小家伙钻到后面去，滋味怕是妙得很呢……」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「真是奇特的小活物呢……您打算把它放进${sc()}后面吗？」`);
      } else {
        await era.printAndWait(`「别往那儿塞呀……又湿又滑的，实在太难受了……」`);
      }
      // CFLAG:TARGET:314  = 1（变量语义：CFLAG 族，TARGET:314）
      kojo.肛门虫 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.肛门虫 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「后穴里面好痒♪ 被它拱得腿都软了，快站不住啦……」`);
        // CFLAG:314  = 6（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 6;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.肛门虫 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「顺着后面自己钻进去了呢……麻麻痒痒的，倒挺新奇的。」`);
        // CFLAG:314  = 6（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.肛门虫 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「后面被它搅得一塌糊涂，腰都忍不住跟着扭起来了♪」`);
        // CFLAG:314  = 5（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.肛门虫 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「后面深处麻酥酥的……整个人都变得好奇怪呢。」`);
        // CFLAG:314  = 4（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 4;
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.肛门虫 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「不行呀……后面要被它拱得受不了了，快帮帮${sc()}吧……」`);
        // CFLAG:314  = 3（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 3;
      } else if (kojo.肛门虫 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「请快点拿出去吧……那种地方塞活物实在受不了……」`);
        // CFLAG:314  = 2（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 13 && era0(`tequip:${target}:13`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (kojo.肛门虫着脱 < 4 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「别磨蹭啦，干脆一口气扯出来吧♪」`);
      // CFLAG:374  = 4（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 4;
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (kojo.肛门虫着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「呵……这就取出来啦？里面忽然空落落的呢。」`);
      // CFLAG:374  = 3（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 3;
    } else if (
      era0(`abl:${target}:3`) >= 3 &&
      (kojo.肛门虫着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「慢点呀……这么往外拽，后面都要跟着翻出来了……」`);
      // CFLAG:374  = 2（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 2;
    } else if (kojo.肛门虫着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「哎呀……拽出来的时候，能不能稍微轻缓些呀……」`);
      // CFLAG:374  = 1（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 19 && era0(`tequip:${target}:19`)) {
    if (kojo.肛珠 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「哎呀，这么垂在后面，倒像长了根小尾巴似的♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「一颗接一颗的，后面都被您塞得满满当当了呢……」`);
      } else {
        await era.printAndWait(`「哎呀，你拿那串珠子想往哪儿放呀……后面可不行哦。」`);
      }
      // CFLAG:TARGET:320  = 1（变量语义：CFLAG 族，TARGET:320）
      kojo.肛珠 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.肛珠 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「呼……总算一颗不剩全吞进去了，您不夸夸${sc()}吗♪」`);
        // CFLAG:320  = 7（变量语义：CFLAG 族，320）
        kojo.肛珠 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.肛珠 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……塞这么深，果然还是有点撑得慌呢。」`);
        // CFLAG:320  = 6（变量语义：CFLAG 族，320）
        kojo.肛珠 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.肛珠 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哎呀……居然真的整串都吃进去了，肚子里面沉甸甸的。」`);
        // CFLAG:320  = 5（变量语义：CFLAG 族，320）
        kojo.肛珠 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.肛珠 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「慢一点呀……再往里推，后面实在撑不下了……」`);
        // CFLAG:320  = 4（变量语义：CFLAG 族，320）
        kojo.肛珠 = 4;
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.肛珠 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「够了够了……别再一颗颗往里塞了……」`);
        // CFLAG:320  = 3（变量语义：CFLAG 族，320）
        kojo.肛珠 = 3;
      } else if (kojo.肛珠 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「不行呀……怎么能把整串珠子都塞进后面呢……」`);
        // CFLAG:320  = 2（变量语义：CFLAG 族，320）
        kojo.肛珠 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 19 && era0(`tequip:${target}:19`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (kojo.肛珠着脱 < 4 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「来吧，干脆利落地一口气全抽出来吧♪」`);
      // CFLAG:379  = 4（变量语义：CFLAG 族，379）
      kojo.肛珠着脱 = 4;
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (kojo.肛珠着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「您想一口气拉出来也没关系哦，${sc()}受得住的♪」`);
      // CFLAG:379  = 3（变量语义：CFLAG 族，379）
      kojo.肛珠着脱 = 3;
    } else if (
      era0(`abl:${target}:3`) >= 3 &&
      (kojo.肛珠着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「快点取出来吧……一颗颗卡在里面太折磨人了……」`);
      // CFLAG:379  = 2（变量语义：CFLAG 族，379）
      kojo.肛珠着脱 = 2;
    } else if (kojo.肛珠着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「嘶……慢点拽呀，刮得后面好疼……」`);
      // CFLAG:379  = 1（变量语义：CFLAG 族，379）
      kojo.肛珠着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 20) {
    if (kojo.正常位 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「能把这珍贵的头一回交给您，${sc()}真是求之不得呢♪」`);
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          era0(`abl:${target}:10`) >= 5
        ) {
          await era.printAndWait(`「这是${sc()}的第一次……别客气，请再往深处顶进来吧。」`);
        } else {
          await era.printAndWait(`${target_name}轻轻闭上眼，睫毛微不可察地轻颤。「${sc()}的第一次……就这样被你拿走了呢。」`);
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「来吧，${sc()}已经准备好了，请慢慢进来吧。」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「再抱紧${sc()}一点……顶得这么深，心里好踏实呢。」`);
        } else {
          await era.printAndWait(`${target_name}抿紧唇瓣，指尖抓紧了身下的床单。「进来了呢……」`);
        }
      }
      // CFLAG:321  = 1（变量语义：CFLAG 族，321）
      kojo.正常位 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.正常位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「对，就是那儿……再往最深处顶一顶，舒服得心都要化了♪」`);
        // CFLAG:321  = 6（变量语义：CFLAG 族，321）
        kojo.正常位 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.正常位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……被您整个人这么压在怀里，满满当当的好安心呢。」`);
        // CFLAG:321  = 5（变量语义：CFLAG 族，321）
        kojo.正常位 = 5;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (kojo.正常位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (era0(`talent:${target}:157`)) {
          if (rand_n(3) == 0) {
            await era.printAndWait(`「又粗又烫，把里面撑得好满……太舒服了${heart(3)}」`);
          } else if (rand_n(2) == 0) {
            await era.print(`「别这么顶呀……」`);
            await era.print(`「哎呀……那里太深了……」`);
            await era.print(`「又大又硬，顶得人家魂都要散了${heart(3)}」`);
            await era.printAndWait(`（家里那位的那根……跟主人比起来，根本就不是一个分量啊……）`);
          } else {
            // 同一行输出：无后缀 PRINT 连续
            // 不换行，末行 PRINTFORMW 才收行。三档 RAND 互斥——写成取值表达式
            // （惰性求值，抽签顺序与次数不变），文本留在输出语句里（#625）
            await era.printAndWait(
              `「亲爱的，对不起……` +
                (rand_n(3) == 0
                  ? `哈啊，顶到花心了……`
                  : rand_n(2) == 0
                    ? `腰都软了，不行了……`
                    : `呀，那里太深了……`) +
                `${heart(3)}」`,
            );
          }
        } else {
          await era.printAndWait(`「嗯……明明不想承认的，里面怎么还是发烫了……」`);
        }
        // CFLAG:321  = 4（变量语义：CFLAG 族，321）
        kojo.正常位 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.正常位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「才没有舒服呢……你别得意得太早了……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「能不能……稍微温柔一点呀……」`);
        } else {
          await era.printAndWait(`「嗯……怎么会，身子居然跟着起反应了……」`);
        }
        // CFLAG:321  = 3（变量语义：CFLAG 族，321）
        kojo.正常位 = 3;
      } else if (kojo.正常位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`${target_name}偏过头避开视线，眉心轻蹙。「请快点停下来好吗……」`);
        // CFLAG:321  = 2（变量语义：CFLAG 族，321）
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
            `「头一回就用这么羞人的姿势要了${sc()}……真叫人高兴呢♪」`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「终于能把这头一回完完整整地交给您了♪」`);
        } else {
          await era.printAndWait(`「哎呀……偏要叫人趴成这副模样，真够欺负人的。」`);
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「哎呀，可算等到您了……终于肯从后面好好疼爱${sc()}了呢♪」`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「从后面顶进来好深呀♪ 嗯，腰都要软掉了♪」`);
        } else {
          await era.printAndWait(`「非要从背后这样压着……真让人难堪呢。」`);
        }
      }
      // CFLAG:322  = 1（变量语义：CFLAG 族，322）
      kojo.背后位 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.背后位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「从后面这么一下下撞进来，实在太舒服了♪」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「来呀……再往最深处送进来一点嘛。」`);
        } else {
          await era.printAndWait(`「再快一点也没关系哦，${sc()}全都接得住♪」`);
        }
        // CFLAG:322  = 6（变量语义：CFLAG 族，322）
        kojo.背后位 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.背后位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「哈啊……您顶得这么深，每一寸都清清楚楚呢……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「扶着${sc()}的腰臀，再多揉一揉好吗？」`);
        } else {
          await era.printAndWait(`「嗯，就是这个角度……太舒服了♪」`);
        }
        // CFLAG:322  = 5（变量语义：CFLAG 族，322）
        kojo.背后位 = 5;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (kojo.背后位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (era0(`talent:${target}:157`)) {
          if (rand_n(2) == 0) {
            // `PRINT 「请您` 是下面各支共同的前缀行（无后缀不换行），
            // 与动作、心形、以及各自的收行尾段同属一行。
            // 前缀与各支的长片段提到语句外当局部量，收行行只按自己那一支的行号作基准；
            // 归给普查那一组的那一支把区间内的字面量留在语句里
            // （#625，同 k7 的 talk_front 写法）
            const moan_front = `「请您`;
            const act_is_insert = rand_n(2) == 0; // 动作抽签（顺序第 2）
            const moan_act = act_is_insert
              ? `从后面顶弄${sc()}的时候`
              : `狠狠占有${sc()}的时候`;
            const moan_pat = `${heart(1)}`;
            const moan_hot = `再重一点撞进来……`;
            if (rand_n(3) == 0) {
              await era.print(moan_front + moan_act + moan_pat + `」`);
            } else if (rand_n(2) == 0) {
              if (rand_n(2) == 0) {
                await era.printAndWait(
                  `「请您` +
                    (act_is_insert
                      ? `从后面顶弄${sc()}的时候`
                      : `狠狠占有${sc()}的时候`) +
                    `${heart(1)}` +
                    `……` +
                    `再重一点撞进来……` +
                    `才痛快呢${heart(3)}」`,
                );
              } else {
                await era.printAndWait(
                  moan_front +
                    moan_act +
                    moan_pat +
                    `……` +
                    moan_hot +
                    `最合${sc()}心意了${heart(3)}」`,
                );
              }
            } else {
              // 同属上一行的另一支（#625）
              await era.printAndWait(
                moan_front +
                  moan_act +
                  moan_pat +
                  `……` +
                  `把${sc()}` +
                  (rand_n(2) == 0 ? `彻底揉碎在怀里` : `顶得浑身发软再也起不来`) +
                  `${heart(3)}」`,
              );
            }
          } else if (rand_n(2) == 0) {
            await era.print(`「别这么撞呀……」`);
            await era.print(`「哎呀……花心都在发麻了……」`);
            await era.print(`「又粗又硬，把人家填得好满${heart(3)}」`);
            await era.printAndWait(`（家里那位根本比不上主人呢……这种直冲头顶的滋味……）`);
          } else {
            // 同组的一整行（#625）
            await era.printAndWait(
              `「亲爱的，原谅我……` +
                (rand_n(3) == 0
                  ? `哈啊，里面全被填满了`
                  : rand_n(2) == 0
                    ? `实在撑不住了`
                    : `呀，又顶到最深处了`) +
                `${heart(3)}」`,
            );
          }
        } else {
          await era.printAndWait(`「明明趴成这样很丢人……可身子却还是发热了……」`);
        }
        // CFLAG:322  = 4（变量语义：CFLAG 族，322）
        kojo.背后位 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.背后位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「真像一只乖乖伏着的小狗呢……」`);
        } else if (rand_n(2) == 0) {
          // `PRINT 「有感觉了什么的……` 是三条互斥 PRINTW 终点共同的
          // 前缀行（无后缀不换行）：前缀提到语句外当局部量，各支只按自己那一支
          // 的行号作基准；前缀行归第一支的拼接基准（普查的「前缀 + 文本序第一支」组要能
          // 清）（#625）
          const moan_front_1709 = `「说我有感觉什么的……`;
          if (rand_n(3) == 0) {
            await era.printAndWait(`「说我有感觉什么的……怎么会呢。」`);
          } else if (rand_n(2) == 0) {
            await era.printAndWait(moan_front_1709 + `绝不可能的……」`);
          } else {
            await era.printAndWait(moan_front_1709 + `呀，别再顶那儿了${heart(1)}」`);
          }
        } else {
          // 是两条互斥的前缀行，与正文和两条
          // 互斥收行尾段同属一行。两处抽签按先后一次抽完，
          // 前缀与尾段提到语句外当局部量，整行归普查那一组的
          // 拼接基准，字面量留在输出语句里（#625）
          const shame_if = rand_n(3) == 0; // 头部抽签
          const shame_heart = rand_n(3) == 0; // 收尾抽签
          await era.printAndWait(
            (shame_if ? `「摆出这副模样……` : `「`) +
              `实在太难为情了……` +
              (shame_heart ? `嗯${heart(3)}」` : `」`),
          );
        }
        // CFLAG:322  = 3（变量语义：CFLAG 族，322）
        kojo.背后位 = 3;
      } else if (kojo.背后位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`${target_name}双肘撑着床褥，低着头勉强稳住呼吸。「慢一点……别这么急……」`);

        // CFLAG:322  = 2（变量语义：CFLAG 族，322）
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
          await era.printAndWait(`「头一回就用这样面对面相拥的姿势……${sc()}这副模样，全被您看光了呢♪」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「能面对着您交付『第一次』，${sc()}心里真的很高兴呢。」`);
        } else {
          await era.printAndWait(`「这样脸对着脸实在太难为情了……别一直盯着${sc()}看呀。」`);
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「来吧，让${sc()}好好看着您的眉眼，咱们尽情亲热个痛快♪」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「这样面对面依偎着，您脸上的每一点神情，${sc()}都看得清清楚楚呢。」`);
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「凑得这么近看着${sc()}……你心里到底在打什么主意呢？」`);
        }
      }
      // CFLAG:323  = 1（变量语义：CFLAG 族，323）
      kojo.对面座位 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.对面座位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「这姿势贴得这么近，${sc()}动情时的模样可全落进您眼里啦♪」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「哎呀，${sc()}的腰怎么自己就跟着扭起来了呢♪」`);
        } else {
          await era.printAndWait(`「再托着${sc()}往下按一点吧，直接顶进最深处♪」`);
        }
        // CFLAG:323  = 6（变量语义：CFLAG 族，323）
        kojo.对面座位 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.对面座位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「别松手哦，就这么紧紧抱着${sc()}吧。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「一看着您的眼睛，${sc()}心里就满得快要溢出来了呢。」`);
        } else {
          await era.printAndWait(`「求您，就这么一直看着${sc()}好吗？」`);
        }
        // CFLAG:323  = 5（变量语义：CFLAG 族，323）
        kojo.对面座位 = 5;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (kojo.对面座位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「这么坐下去实在太深了，${sc()}脑子都要发晕了……」`);
        // CFLAG:323  = 4（变量语义：CFLAG 族，323）
        kojo.对面座位 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.对面座位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「偏要${sc()}面对着您摆出这种姿势……真是羞死人了。」`);
        // CFLAG:323  = 3（变量语义：CFLAG 族，323）
        kojo.对面座位 = 3;
      } else if (kojo.对面座位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「贴得这么近还连脸都藏不住……真叫人难堪。」`);
        // CFLAG:323  = 2（变量语义：CFLAG 族，323）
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
          await era.printAndWait(`「头一回就让您从背后这么圈在怀里……${sc()}真开心呢♪」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「靠在您怀里把『第一次』交给您……${sc()}真的可以这样依赖您吗？」`);
        } else {
          await era.printAndWait(`「别从背后这么抱着呀……也别凑到耳边来看${sc()}的脸……」`);
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「从背后把${sc()}抱得再紧些吧，什么都看不见，反倒更让人心跳呢♪」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「背靠在您胸口上，${sc()}反倒觉得踏实了许多呢。」`);
        } else {
          await era.printAndWait(`「背对着也好……至少不用直面你的眼睛。」`);
        }
      }
      // CFLAG:324  = 1（变量语义：CFLAG 族，324）
      kojo.背面座位 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.背面座位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「从背后把${sc()}整个揽住吧，这副身子全都交给您了♪」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「被您贴在背后蹭得心里发痒……快点进来吧♪」`);
        } else {
          await era.printAndWait(`「背对着看不见您的脸，${sc()}心里还有点小寂寞呢♪」`);
        }
        // CFLAG:324  = 6（变量语义：CFLAG 族，324）
        kojo.背面座位 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.背面座位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「就这样安稳地靠在您怀里，${sc()}觉得好安心呢。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「请从背后把${sc()}抱紧些，不要松手哦。」`);
        } else {
          await era.printAndWait(`「这么严严实实被您圈在怀里，${sc()}整个人都是您的了呢。」`);
        }
        // CFLAG:324  = 5（变量语义：CFLAG 族，324）
        kojo.背面座位 = 5;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (kojo.背面座位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「靠在您怀里被一下下顶到深处……${sc()}快撑不住了……」`);
        // CFLAG:324  = 4（变量语义：CFLAG 族，324）
        kojo.背面座位 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.背面座位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「看不见您在背后做什么，只能由着身子被摆弄……太难为情了。」`);
        // CFLAG:324  = 3（变量语义：CFLAG 族，324）
        kojo.背面座位 = 3;
      } else if (kojo.背面座位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「从背后这样扣着人不放……你可真坏心眼呢。」`);
        // CFLAG:324  = 2（变量语义：CFLAG 族，324）
        kojo.背面座位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 26) {
    if (kojo.正常位肛交 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「快来呀……后面早就松软地等着您了呢，呵呵♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「别顾忌呀，${sc()}受得住，您还可以再往深处送一点哦。」`);
      } else {
        await era.printAndWait(`「等一下呀……后面怎么能放得下呢……」`);
      }
      // CFLAG:TARGET:327  = 1（变量语义：CFLAG 族，TARGET:327）
      kojo.正常位肛交 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.正常位肛交 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「快进来吧……后穴都痒得缩紧了，实在等不及啦♪」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「虽然还有点胀疼，可舒服得根本舍不得让您停下来呢♪」`);
        } else {
          await era.printAndWait(`「呀……光是被后面顶着，竟然也要去了♪」`);
        }
        // CFLAG:327  = 7（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.正常位肛交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「后面还紧着呢，请您先温柔一点哦。」`);
        // CFLAG:327  = 6（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.正常位肛交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「后面夹着您还舒服吗？想射的时候随时都可以哦♪」`);
        } else {
          await era.printAndWait(`「呵呵……被后面裹得这么紧，您也快忍耐不住了吧？」`);
        }
        // CFLAG:327  = 5（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.正常位肛交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「后面还紧着呢，请您先温柔一点哦。」`);
        // CFLAG:327  = 4（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 4;
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.正常位肛交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……进到最里面了，好胀……」`);
        // CFLAG:327  = 3（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 3;
      } else if (kojo.正常位肛交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「好疼呀……快停下来，后面要裂开了……」`);
        // CFLAG:327  = 2（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 27) {
    if (kojo.背后位肛交 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「来吧，从后面直接顶进来……${sc()}已经等不及了呢。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「只要是和您在一起，用后面亲热也一样让人开心呢♪」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呀……后面不可以，别硬往里挤呀……」`);
      }
      // CFLAG:TARGET:328  = 1（变量语义：CFLAG 族，TARGET:328）
      kojo.背后位肛交 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「后面被您顶得又深又满，整个人都要散架了……去了♪」`);
        } else {
          await era.printAndWait(`「腰自己就往回迎上去了……实在停不下来呢♪」`);
        }
        // CFLAG:328  = 5（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.背后位肛交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「后面是不是比前面裹得更紧更深呀♪」`);
        // CFLAG:328  = 4（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 4;
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「后面被您这么撑开顶弄，麻酥酥的变得好奇怪……」`);
        // CFLAG:328  = 3（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 3;
      } else if (kojo.背后位肛交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`${target_name}指尖攥紧床单，眉头紧蹙。「疼……请慢一点……」`);
        // CFLAG:328  = 2（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 28) {
    if (kojo.对面座位肛交 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「不论前面还是后面，${sc()}整个人都交给您了哦♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「面对着面用后面……哎呀，不许一直盯着${sc()}的脸瞧啦。」`);
      } else {
        await era.printAndWait(`「用那种地方还要脸对着脸……别这样呀，太难为情了。」`);
      }
      // CFLAG:TARGET:329  = 1（变量语义：CFLAG 族，TARGET:329）
      kojo.对面座位肛交 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.对面座位肛交 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「怀里抱着您，后面又被您顶得这么满……${sc()}头都要晕了♪」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「后面这边，您也要像疼爱前面那样温柔待它哦♪」`);
        } else {
          await era.printAndWait(`「看着您的眼睛，后面又被这样慢慢顶着……${sc()}快要去了♪」`);
        }
        // CFLAG:329  = 7（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.对面座位肛交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「就这么面对着您，连最隐秘的后面也全交给您了♪」`);
        // CFLAG:329  = 6（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.对面座位肛交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「就这么看着您……${sc()}愿把身上每一处都托付给您。」`);
        } else {
          await era.printAndWait(`「视线正对着您，后面却被撑得这么满……实在太难为情了。」`);
        }
        // CFLAG:329  = 5（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.对面座位肛交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「四目相对着，后面却含着您……${sc()}脸都要烧起来了。」`);
        // CFLAG:329  = 4（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 4;
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.对面座位肛交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「面对着您被顶弄后面……${sc()}浑身发麻，变得好奇怪……」`);
        // CFLAG:329  = 3（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 3;
      } else if (kojo.对面座位肛交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「别这样呀……连脸都没处躲藏，实在太折磨人了。」`);
        // CFLAG:329  = 2（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 29) {
    if (kojo.背面座位肛交 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「从背后圈着${sc()}占有后面……我可盼这一刻好久了♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「靠在您怀里，连后面都完完整整交出去了……${sc()}彻底是您的人了。」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「从背后顶到后面去……不可以呀，快放开……」`);
      }
      // CFLAG:TARGET:330  = 1（变量语义：CFLAG 族，TARGET:330）
      kojo.背面座位肛交 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.背面座位肛交 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「靠在您怀里什么都看不见，只觉得后面又烫又满……要去了♪」`);
        } else {
          await era.printAndWait(`「越是看不见您的脸，后面那股胀满就越清晰……${sc()}快受不住了♪」`);
        }
        // CFLAG:330  = 7（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.背面座位肛交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「让您从背后这么抱着疼爱后面，${sc()}最喜欢了♪」`);
        // CFLAG:330  = 6（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.背面座位肛交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「背靠在您胸口把身子交出去，${sc()}心里真是说不出的满足。」`);
        } else {
          await era.printAndWait(`「从背后顶得太深了……嗯，请您再温柔一点呀……」`);
        }
        // CFLAG:330  = 5（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.背面座位肛交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「靠在您身上，后面被撑得暖烘烘的……好热呢。」`);
        // CFLAG:330  = 4（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 4;
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.背面座位肛交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「看不见的后面被一点点撑开……${sc()}身子都跟着发软了。」`);
        // CFLAG:330  = 3（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 3;
      } else if (kojo.背面座位肛交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「别从背后往那儿挤呀……后面真的不行……」`);
        // CFLAG:330  = 2（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 30) {
    if (kojo.手淫 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「像这样用手伺候您，应该不会讨厌吧……？呵呵，放松些就好」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「以后每天都让${sc()}这样照顾您，好不好呀？♪」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「好呀，${sc()}明白了。那就慢慢来，请放心交给${sc()}吧」`);
      } else {
        await era.printAndWait(`「哎呀……居然要${sc()}亲手握着这里帮您弄，真让人害羞呢……」`);
      }
      // CFLAG:TARGET:331  = 1（变量语义：CFLAG 族，TARGET:331）
      kojo.手淫 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「好啦，不用客气哦？想出来的话，随时射在${sc()}手里都可以呢」`);
        } else {
          await era.printAndWait(`「您看，像这样一上一下地揉着……是不是越来越舒服了呢？」`);
        }
        // CFLAG:331  = 6（变量语义：CFLAG 族，331）
        kojo.手淫 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (kojo.手淫 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「哎呀，都忍了这么久啦……不用那么勉强自己，放出来也没关系哦？」`,
          );
        } else {
          await era.printAndWait(`「还在硬撑着不肯出来呀？真是的，怎么像个爱逞强的孩子一样呢」`);
        }
        // CFLAG:331  = 5（变量语义：CFLAG 族，331）
        kojo.手淫 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「手心里已经沾得滑溜溜的了……哎呀，弄出好多水声呢」`);
        // CFLAG:331  = 4（变量语义：CFLAG 族，331）
        kojo.手淫 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「这样握着舒服吗？要是太轻太重，都可以告诉${sc()}哦」`);
        // CFLAG:331  = 3（变量语义：CFLAG 族，331）
        kojo.手淫 = 3;
      } else if (kojo.手淫 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「呀……怎么突然跳了一下，可把${sc()}吓了一跳呢……」`);
        // CFLAG:331  = 2（变量语义：CFLAG 族，331）
        kojo.手淫 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 31) {
    if (kojo.口交_奴 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「哎呀，其实${sc()}早就想含进嘴里尝尝了……您真是坏心眼呢♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「就算您不特意叮嘱，${sc()}也不会舍得咬疼您的啦……放宽心吧♪」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「请别紧张，${sc()}会小心含着的，绝对不会咬到您哦……」`);
      } else {
        await era.printAndWait(`（呜……这股味道好重，真叫人为难呢……）`);
      }
      // CFLAG:TARGET:332  = 1（变量语义：CFLAG 族，TARGET:332）
      kojo.口交_奴 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`（哈啊……闻着这股味道就静不下心来……好想赶紧含进嘴里好好品尝呢……）`);
        // CFLAG:332  = 6（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 6;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`（呵呵……看起来真诱人呢，那${sc()}就不客气地开动了哦……♪）`);
        // CFLAG:332  = 5（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「呵呵，您就安安心心靠着吧，${sc()}会用嘴好好疼爱您的♪」`);
        // CFLAG:332  = 4（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.口交_奴 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${sc()}知道了，请稍等一下，${sc()}这就用嘴来伺候您」`);
        // CFLAG:332  = 3（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 3;
      } else if (kojo.口交_奴 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`（呜……凑这么近，味道实在太浓了……）`);
        // CFLAG:332  = 2（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 32) {
    if (kojo.乳交 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「您看，软乎乎的胸口正等着呢，要不要埋进来试试呀？」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「呵呵，全都乖乖包进来了呢，好暖和呀」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「怎么样呀……用${sc()}的胸口夹着，会不会舒服一些？」`);
      } else {
        await era.printAndWait(`「哎呀，要用胸口来弄吗……您不是在开玩笑吧？」`);
      }
      // CFLAG:TARGET:333  = 1（变量语义：CFLAG 族，TARGET:333）
      kojo.乳交 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (kojo.口交_奴 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「怎么样，舒服吗？被软软的胸口裹着，是不是快要忍不住了呢♪」`);
        } else {
          await era.printAndWait(`「来吧，不用憋着了，全都射在${sc()}的胸口上也没关系哦♪」`);
        }
        // CFLAG:333  = 6（变量语义：CFLAG 族，333）
        kojo.乳交 = 6;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.口交_奴 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「这样夹紧了上下蹭着，软不软呀？」`);
        // CFLAG:333  = 5（变量语义：CFLAG 族，333）
        kojo.乳交 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (kojo.乳交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「怎么样……埋在${sc()}胸口里，有让您觉得安心又舒服吗♪」`);
        } else {
          await era.printAndWait(`「舒服的话就不用忍啦，想出来就全都交给${sc()}吧♪」`);
        }
        // CFLAG:333  = 4（变量语义：CFLAG 族，333）
        kojo.乳交 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.乳交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「${sc()}的胸口……夹得还算合您的意吗？」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「像这样慢慢拢着蹭，还可以吗？」`);
        } else {
          await era.printAndWait(`「请闭上眼睛，安安心心地舒服起来吧${heart(1)}」`);
        }
        // CFLAG:333  = 3（变量语义：CFLAG 族，333）
        kojo.乳交 = 3;
      } else if (kojo.乳交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「只要像这样用胸口夹住就可以了吗……真让人不好意思呢……」`);
        // CFLAG:333  = 2（变量语义：CFLAG 族，333）
        kojo.乳交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 33) {
    if (kojo.股间性交 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「哎呀，抵在腿根上跳得这么欢，是急着想进去了吗？♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「在大腿之间磨得湿滑滑的了呢……再稍微忍耐一会儿，好不好呀？♪」`);
      } else {
        await era.printAndWait(`「只要夹在大腿之间轻轻摩擦就可以了吗……？」`);
      }
      // CFLAG:TARGET:334  = 1（变量语义：CFLAG 族，TARGET:334）
      kojo.股间性交 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`talent:${target}:0`) == 1 &&
        (kojo.股间性交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(
          `「已经急得受不了了吗？呵呵，其实${sc()}里面也空得发痒了呢♪」`,
        );
        // CFLAG:334  = 6（变量语义：CFLAG 族，334）
        kojo.股间性交 = 6;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.股间性交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「隔着一点距离蹭来蹭去，您这里都急得直发抖了呢♪」`);
        // CFLAG:334  = 5（变量语义：CFLAG 族，334）
        kojo.股间性交 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`talent:${target}:0`) == 1 &&
        (kojo.股间性交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「只是这样贴在外面轻轻蹭着，您真的能忍得住吗？」`);
        // CFLAG:334  = 4（变量语义：CFLAG 族，334）
        kojo.股间性交 = 4;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.股间性交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「为了能让您更舒服，${sc()}会夹紧大腿好好磨着的，再忍一下哦♪」`);
        // CFLAG:334  = 3（变量语义：CFLAG 族，334）
        kojo.股间性交 = 3;
      } else if (kojo.股间性交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「像这样合拢双腿慢慢磨着……这样就行了吗？」`);
        // CFLAG:334  = 2（变量语义：CFLAG 族，334）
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
          await era.printAndWait(`「第一次就要${sc()}自己在上面动呀……呵呵，那${sc()}可得好好负起责任才行呢♪」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「把『第一次』交给${sc()}来主导……真叫人紧张呢，那${sc()}就慢慢坐下去了哦……」`);
        } else {
          await era.printAndWait(`「第一次居然还要${sc()}自己动腰……哎呀，这也太让人难为情了……」`);
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「今天呀，就让${sc()}在上面慢慢伺候您吧，您歇着就好♪」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「要${sc()}骑在您上面呀……那、那请您好好看着${sc()}哦……」`);
        } else {
          await era.printAndWait(`「要跨到您上面自己动……哎呀，这种姿势真是让人招架不住呢……」`);
        }
      }
      // CFLAG:TARGET:335  = 1（变量语义：CFLAG 族，TARGET:335）
      kojo.骑乘位 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.骑乘位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「${sc()}会自己好好动起来的……您就躺着，舒舒服服地享受吧♪」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「从上面看着您的脸，${sc()}的腰就怎么也停不下来了呢♪」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「哎呀，这个角度顶得好深呀……里面都满满的了♪」`);
        } else {
          await era.printAndWait(`「好啦，今天就乖乖交给${sc()}，让${sc()}把您彻底榨干吧♪」`);
        }
        // CFLAG:335  = 6（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.骑乘位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.print('');
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「那就请容${sc()}失礼了，在您身上慢慢动起来吧……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「自己沉下腰来……啊，不只是下面，连心里都被您填得满满的了……」`);
        } else {
          await era.printAndWait(`「只要看着您的脸，${sc()}就忍不住想更贴近您一点……」`);
        }
        // CFLAG:335  = 5（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 5;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (kojo.骑乘位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「这个姿势……不知不觉间，${sc()}自己就会去蹭最舒服的地方呢……」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「像这样自己摇着腰……哎呀，${sc()}都快不认识这样的自己了……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「不行呀……在您上面自己动来动去的，实在太羞人了……」`);
        } else {
          await era.printAndWait(`「明明觉得难为情，可腰却怎么也停不下来呢……」`);
        }
        // CFLAG:335  = 4（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.骑乘位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.print('');
        await era.printAndWait(`「非要${sc()}自己动起来才肯罢休……您真是坏心眼呢……」`);
        // CFLAG:335  = 3（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 3;
      } else if (kojo.骑乘位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「要${sc()}跨上去自己动……请别开玩笑了，这种事做不到的……」`);
        // CFLAG:335  = 2（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 35) {
    if (kojo.全身擦洗 == 0 && allow_legacy_resist_first(target)) {
      if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「这次就交给${sc()}吧，${sc()}会用身子仔仔细细帮您洗干净的」`);
      } else {
        await era.printAndWait(`「要让${sc()}用身子帮您擦洗……哎呀，为什么非得用这种法子不可呢……」`);
      }
      // CFLAG:TARGET:336  = 1（变量语义：CFLAG 族，TARGET:336）
      kojo.全身擦洗 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (kojo.全身擦洗 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「不只是背和胸口，${sc()}会把您身上每一寸都贴着擦干净哦♪」`);
        // CFLAG:336  = 5（变量语义：CFLAG 族，336）
        kojo.全身擦洗 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (kojo.全身擦洗 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「请把身子放心交给${sc()}吧……${sc()}会认认真真把您洗得干干净净的……」`);
        // CFLAG:336  = 4（变量语义：CFLAG 族，336）
        kojo.全身擦洗 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.全身擦洗 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「由${sc()}来帮您擦洗……这样贴着，您觉得舒服吗？」`);
        // CFLAG:336  = 3（变量语义：CFLAG 族，336）
        kojo.全身擦洗 = 3;
      } else if (kojo.全身擦洗 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「居然让人用身子这样蹭着洗……真是拿您没办法呢……」`);
        // CFLAG:336  = 2（变量语义：CFLAG 族，336）
        kojo.全身擦洗 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 36) {
    if (kojo.骑乘位肛交 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「要让${sc()}自己用后面吃进去呀……呵呵，您已经等不及了吧♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「从上面慢慢把后面交给您……可以吗？请您轻一点扶着${sc()}哦……」`);
      } else {
        await era.printAndWait(`「还要${sc()}自己坐下去、用后面含住……不、不要，这种事太乱来了……」`);
      }
      // CFLAG:TARGET:337  = 1（变量语义：CFLAG 族，TARGET:337）
      kojo.骑乘位肛交 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.骑乘位肛交 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「用后面自己动起来的话……哎呀，竟然顶得这么深呢♪」`);
        } else {
          await era.printAndWait(`「不管是前面还是后面，今天都交给${sc()}来伺候您吧♪」`);
        }
        // CFLAG:337  = 7（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.骑乘位肛交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「由${sc()}自己来摆动后面的话，您觉得舒服吗？♪」`);
        // CFLAG:337  = 6（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.骑乘位肛交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「既然要让${sc()}自己动……那请您好好扶着${sc()}的腰，看着${sc()}哦……」`);
        } else {
          await era.printAndWait(`「慢慢沉下腰把后面献给您……啊，顶得好深呀……」`);
        }
        // CFLAG:337  = 5（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.骑乘位肛交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「像这样用后面迎合着您……嗯，实在太让人害羞了……」`);
        // CFLAG:337  = 4（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 4;
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.骑乘位肛交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「明明是自己动着，后面却越来越热……啊，真奇怪呢……」`);
        // CFLAG:337  = 3（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 3;
      } else if (kojo.骑乘位肛交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「要${sc()}自己用后面坐下去……请饶了${sc()}吧，真的不行……」`);
        // CFLAG:337  = 2（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 37) {
    if (kojo.肛门侍奉 == 0 && allow_legacy_resist_first(target)) {
      if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「呵呵，不用不好意思哦，${sc()}会用舌头好好伺候您后面的」`);
      } else {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「哎呀，那种地方也要${sc()}来舔吗……真是让人为难呢……」`);
      }
      // CFLAG:TARGET:338  = 1（变量语义：CFLAG 族，TARGET:338）
      kojo.肛门侍奉 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (kojo.肛门侍奉 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${sc()}的舌头慢慢舔进去，您后面是不是都舒服得发抖了呢？♪」`);
        // CFLAG:338  = 5（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (kojo.肛门侍奉 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.print('');
        // CFLAG:338  = 4（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.肛门侍奉 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${sc()}这就慢慢给您舔干净……这样轻柔一些，可以吗……」`);
        // CFLAG:338  = 3（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 3;
      } else if (kojo.肛门侍奉 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「让人去舔那种地方……您怎么会想出这种主意呀……」`);
        // CFLAG:338  = 2（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 40) {
    if (kojo.打屁股 == 0 && allow_legacy_resist_first(target)) {
      await era.printAndWait(`「呀……请停下吧，这样打会很疼的呀……」`);
      // CFLAG:TARGET:341  = 1（变量语义：CFLAG 族，TARGET:341）
      kojo.打屁股 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.打屁股 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哎呀，屁股被您拍得啪啪作响，火辣辣的……反而要去了呢♪」`);
        // CFLAG:TARGET:341  = 5（变量语义：CFLAG 族，TARGET:341）
        kojo.打屁股 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.打屁股 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「要是您觉得${sc()}做错了，那就再重一点惩罚${sc()}吧……啊」`);
        // CFLAG:TARGET:341  = 4（变量语义：CFLAG 族，TARGET:341）
        kojo.打屁股 = 4;
        return 0;
      } else if (
        era0(`mark:${target}:0`) == 3 &&
        era0(`mark:${target}:2`) == 3 &&
        (kojo.打屁股 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「啊、呜……明明被打得火辣辣地疼，可身子却热起来了……哈啊♪」`);
        // CFLAG:TARGET:341  = 3（变量语义：CFLAG 族，TARGET:341）
        kojo.打屁股 = 3;
        return 0;
      } else if (kojo.打屁股 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「疼……请别再打了，真的好痛呀……」`);
        // CFLAG:TARGET:341  = 2（变量语义：CFLAG 族，TARGET:341）
        kojo.打屁股 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 41) {
    if (kojo.鞭 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「哎呀，您拿出了鞭子呢……呵呵，${sc()}已经准备好挨打了哦♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「要用鞭子打${sc()}吗……那、那请您稍微手下留情一点哦……」`);
      } else {
        await era.printAndWait(`「等一下，您怎么拿出鞭子来了……请别闹了，那会受伤的呀！」`);
      }
      // CFLAG:TARGET:342  = 1（变量语义：CFLAG 族，TARGET:342）
      kojo.鞭 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (kojo.鞭 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「再用力抽下来也没关系哦……每落一下，${sc()}就舒服得直发软呢♪」`);
        // CFLAG:TARGET:342  = 9（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 9;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.鞭 <= 7 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「啪地抽在身上，${sc()}浑身麻酥酥的，一直窜到小腹里了呢♪」`);
        // CFLAG:TARGET:342  = 8（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 8;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.鞭 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「请往${sc()}身上打吧……只要是您给的疼，${sc()}还想要更多呢♪」`);
        // CFLAG:TARGET:342  = 7（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 7;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (kojo.鞭 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「好疼呀……可、可是心里又有点舍不得您停下，再一下就好……啊」`);
        // CFLAG:TARGET:342  = 6（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.鞭 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「啊……您要是想打${sc()}，请稍微轻一点好不好……」`);
        // CFLAG:TARGET:342  = 5（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.鞭 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「呜……请不要抽得太重，${sc()}怕自己忍不住哭出来呢……」`);
        // CFLAG:TARGET:342  = 4（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 4;
      } else if (
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.鞭 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「明明疼得眼眶都湿了……身子怎么反而在发烫呀……」`);
        // CFLAG:TARGET:342  = 3（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 3;
      } else if (kojo.骑乘位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「请住手吧……真的太疼了，求您别再抽了……」`);
        // CFLAG:TARGET:342  = 2（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 42) {
    if (kojo.针 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「哎呀，是银针呀……呵呵，您放心，${sc()}会乖乖一动不动的♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「请、请别扎得太深哦……${sc()}会乖乖忍着的……」`);
      } else {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「针……您不是认真的吧？请快收起来呀……」`);
      }
      // CFLAG:TARGET:343  = 1（变量语义：CFLAG 族，TARGET:343）
      kojo.针 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (kojo.针 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「针尖一点点扎进来的刺痛……哎呀，${sc()}好像有点迷上这种滋味了呢♪」`);
        // CFLAG:TARGET:343  = 9（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 9;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.针 <= 7 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「请再多扎几针吧……刺得酥麻麻的，${sc()}还想要呢♪」`);
        // CFLAG:TARGET:343  = 8（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 8;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.针 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「刺进来吧……${sc()}的身子正乖乖等着您呢♪」`);
        // CFLAG:TARGET:343  = 7（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 7;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (kojo.针 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……只是扎几针而已，${sc()}忍得住的……」`);
        // CFLAG:TARGET:343  = 6（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.针 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「虽然有点刺痛……但只要您想继续，${sc()}没关系的……」`);
        // CFLAG:TARGET:343  = 5（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.针 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「针尖扎进${sc()}皮肤里的时候……呜，还是好疼呀……」`);
        // CFLAG:TARGET:343  = 4（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 4;
      } else if (
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.针 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「请别这样……拿针扎人，实在太吓人了……」`);
        // CFLAG:TARGET:343  = 3（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 3;
      } else if (kojo.针 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「呜……求您把针收起来吧，您是要弄伤${sc()}吗……」`);
        // CFLAG:TARGET:343  = 2（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 43 && era0(`tequip:${target}:43`)) {
    if (kojo.眼罩 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「眼前什么都看不见了呢……呵呵，接下来${sc()}会变得多敏感呀？♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「蒙上眼睛以后黑漆漆的……${sc()}反倒更能专心感受您在身边呢……」`);
      } else {
        await era.printAndWait(`「哎呀，一下子什么都看不见了……您、您打算做什么呀？」`);
      }
      // CFLAG:TARGET:344  = 1（变量语义：CFLAG 族，TARGET:344）
      kojo.眼罩 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (kojo.眼罩 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「眼睛被蒙着什么也瞧不见……${sc()}浑身上下都在乖乖等着您的手呢♪」`);
        // CFLAG:TARGET:344  = 9（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 9;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 7 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「看不见以后，耳朵和身子都变得好敏感……啊，${sc()}要受不了了呢♪」`);
        // CFLAG:TARGET:344  = 8（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 8;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.眼罩 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「黑漆漆的什么都猜不到……可${sc()}偏偏舒服得不得了呢♪」`);
        // CFLAG:TARGET:344  = 7（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 7;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (kojo.眼罩 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「看不见您的脸，只能感觉到您的手贴在身上……好清晰呀……」`);
        // CFLAG:TARGET:344  = 6（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「眼前一片漆黑……请您别趁机欺负${sc()}哦……」`);
        // CFLAG:TARGET:344  = 5（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.眼罩 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「什么都看不见……说实话，${sc()}心里还是有点发慌呢……」`);
        // CFLAG:TARGET:344  = 4（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 4;
      } else if (
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「被蒙上眼睛以后，总觉得您的手到处都在碰着${sc()}……」`);
        // CFLAG:TARGET:344  = 3（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 3;
      } else if (kojo.眼罩 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「看不见实在太让人不安了……您到底想对${sc()}做什么呀……」`);
        // CFLAG:TARGET:344  = 2（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 43 && era0(`tequip:${target}:43`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (kojo.眼罩着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「哎呀，这么快就要摘掉了吗？${sc()}还想再多享受一会儿漆黑里的滋味呢♪」`);
      // CFLAG:380  = 3（变量语义：CFLAG 族，380）
      kojo.眼罩着脱 = 3;
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (kojo.眼罩着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「摘下来了呀……光线一下子照进来，眼睛还有点花呢……」`);
      // CFLAG:380  = 2（变量语义：CFLAG 族，380）
      kojo.眼罩着脱 = 2;
    } else if (kojo.眼罩着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「呼……总算能重新看见东西了，刚才可真吓人呢……」`);
      // CFLAG:380  = 1（变量语义：CFLAG 族，380）
      kojo.眼罩着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 44 && era0(`tequip:${target}:44`)) {
    if (kojo.绳子 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「哎呀，要把${sc()}绑起来吗？呵呵，那就绑得严严实实的，让${sc()}动弹不得吧♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「要把${sc()}绑起来呀……那请您绑得稍微松一点，别勒得太疼哦……」`);
      } else {
        await era.printAndWait(`「等一下，怎么拿绳子过来了……请不要把${sc()}绑起来呀！」`);
      }
      // CFLAG:TARGET:345  = 1（变量语义：CFLAG 族，TARGET:345）
      kojo.绳子 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (kojo.绳子 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「被绳子绑得一点也动不了……哎呀，${sc()}心里反而越来越躁动了呢♪」`);
        // CFLAG:TARGET:345  = 9（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 9;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.绳子 <= 7 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「麻绳勒进肉里的感觉，酥酥麻麻的……${sc()}觉得好舒服呀♪」`);
        // CFLAG:TARGET:345  = 8（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 8;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.绳子 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「再多绕几圈、绑紧一点也没关系哦？反正${sc()}已经任您摆布了呢♪」`);
        // CFLAG:TARGET:345  = 7（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 7;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (kojo.绳子 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「手脚都被绑住了……好吧，现在${sc()}整个人都交给您照顾了哦……」`);
        // CFLAG:TARGET:345  = 6（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.绳子 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「绳子勒得好紧呀……啊，${sc()}一动就会磨到呢……」`);
        // CFLAG:TARGET:345  = 5（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.绳子 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「被您绑成这样……${sc()}真的一点也动不了啦……」`);
        // CFLAG:TARGET:345  = 4（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 4;
      } else if (
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.绳子 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「绳子嵌进${sc()}皮肤里了……呜，手腕勒得好疼呀……」`);
        // CFLAG:TARGET:345  = 3（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 3;
      } else if (kojo.绳子 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「被绳子绑住实在太难受了……请您快帮${sc()}解开吧……」`);
        // CFLAG:TARGET:345  = 2（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 44 && era0(`tequip:${target}:44`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (kojo.绳子着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「哎呀，这就解开了吗？${sc()}还想再被您多绑一会儿呢♪」`);
      // CFLAG:385  = 2（变量语义：CFLAG 族，385）
      kojo.绳子着脱 = 2;
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (kojo.绳子着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「绳子松开了呀……怎么${sc()}突然觉得身上空落落的，有点舍不得呢……」`);
      // CFLAG:385  = 2（变量语义：CFLAG 族，385）
      kojo.绳子着脱 = 2;
    } else if (kojo.绳子着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「呼……总算解开了，手腕上都勒出红印子了呢……」`);
      // CFLAG:385  = 1（变量语义：CFLAG 族，385）
      kojo.绳子着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 45 && era0(`tequip:${target}:45`)) {
    if (kojo.口塞 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「唔……嗯呜……」她咬着口塞，眼尾弯出纵容的笑意，顺从地仰起脸。`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「呜……唔嗯……」口塞撑开了唇角，她眨了眨湿润的眼，轻轻点了点头。`);
      } else {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「唔、唔唔……！」她睁圆了眼，慌乱地轻轻摇头，肩头缩成一团。`);
      }
      // CFLAG:TARGET:346  = 1（变量语义：CFLAG 族，TARGET:346）
      kojo.口塞 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (kojo.口塞 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「呜嗯……嗯唔……♪」口角淌下一缕银丝，她非但没有躲闪，反倒眯起眼露出一副舒坦神色。`);
        // CFLAG:TARGET:346  = 9（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 9;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.口塞 <= 7 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔呜……呼、嗯……♪」嘴里被塞得发不出整句，她的膝盖却自己并拢轻蹭，眼波水润发软。`);
        // CFLAG:TARGET:346  = 8（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 8;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.口塞 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……唔唔……♪」她含着口塞轻哼两声，眼梢带笑，慢悠悠地晃了晃肩头。`);
        // CFLAG:TARGET:346  = 7（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 7;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (kojo.口塞 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「呜……唔嗯……」发不出清楚的话音，她便温柔地望过来，脸颊泛起羞红。`);
        // CFLAG:TARGET:346  = 6（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.口塞 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔、呜嗯……」她皱着眉轻轻摇头，眼眶泛湿，无声地投来恳求的目光。`);
        // CFLAG:TARGET:346  = 5（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.口塞 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……呼呜……」嘴角被系带勒得发紧，她小幅度地喘着，肩头轻轻发颤。`);
        // CFLAG:TARGET:346  = 4（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 4;
      } else if (
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.口塞 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔唔……呜……」话全堵在喉间，她紧蹙着眉头，眼角渗出几点泪花。`);
        // CFLAG:TARGET:346  = 3（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 3;
      } else if (kojo.口塞 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「呜、唔唔……！」她挣动着想偏开脸，指尖无力地揪紧了身下的床单。`);
        // CFLAG:TARGET:346  = 2（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 45 && era0(`tequip:${target}:45`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (kojo.口塞着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「呼……总算能好好出声了呢。其实呀，${sc()}还想再被您多堵一会儿呢♪」`);
      // CFLAG:386  = 3（变量语义：CFLAG 族，386）
      kojo.口塞着脱 = 3;
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (kojo.口塞着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「哈啊……总算能顺顺当当地喘口气了，下巴都有点发酸呢……」`);
      // CFLAG:386  = 2（变量语义：CFLAG 族，386）
      kojo.口塞着脱 = 2;
    } else if (kojo.口塞着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「咳、咳咳……哎呀，终于能说话了，嘴角都勒红了吧……」`);
      // CFLAG:386  = 1（变量语义：CFLAG 族，386）
      kojo.口塞着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 46 && era0(`tequip:${target}:46`)) {
    if (kojo.灌肠肛塞 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「哎呀，要用这个呀……呵呵，${sc()}的肚子待会儿会变成什么样呢♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「往${sc()}肚子里灌进去……请、请稍微慢一点好不好，${sc()}有点怕……」`);
      } else {
        await era.printAndWait(`「等一下，那是灌肠器吧……请别闹了，这种事怎么能做呀！」`);
      }
      // CFLAG:TARGET:347  = 1（变量语义：CFLAG 族，TARGET:347）
      kojo.灌肠肛塞 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.灌肠肛塞 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「肚子里咕噜咕噜响个不停……${sc()}被撑得满满的，可偏偏全身发软呢♪」`);
        // CFLAG:347  = 7（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.灌肠肛塞 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「再多灌进来一点也没关系哦……${sc()}的小腹都快要兜不住了呢♪」`);
        // CFLAG:347  = 6（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.灌肠肛塞 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「肚子里面沉甸甸地胀满了……啊，${sc()}都快站不稳了……」`);
        // CFLAG:347  = 5（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.灌肠肛塞 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「好胀呀……${sc()}的肚子真的装不下了，请先停一下好吗……」`);
        // CFLAG:347  = 4（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 4;
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.灌肠肛塞 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「肚子里一直在咕噜咕噜响……好难受，连腰都直不起来了……」`);
        // CFLAG:347  = 3（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 3;
      } else if (kojo.灌肠肛塞 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「请不要这样……往${sc()}肚子里灌这些东西，实在太难受了……」`);
        // CFLAG:347  = 2（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 2;
      }
      return 0;
    }
  }

  // ============================================================
  // 触手系（本层补写：SELECTCOM 102-110）
  //
  // 九条都是「触手调教中」专属指令（TEQUIP:90 开启时才可选）。实现见
  // ere/system/train/com-tentacle.js：102/103/104/105/106/107/109 分别
  // JUMP 到 13/14/15/16/44/46/17，并**翻转同一个 TEQUIP 位**；JUMP 不改写
  // SELECTCOM，所以口上仍走 102-109 号。108 是自成一体的口辱（翻
  // TEQUIP:98）；110 在 com-cloth.js，是穿脱子菜单、没有 TEQUIP 位。
  // （本函数不读 TEQUIP:90——文件头的四条检查里没有那条，触手指令本来就
  //   走得进来，不需要豁免。）
  //
  // 分档沿用本文件同源条目的**同一枚 CFLAG、同一套阈值与写值**
  // （102↔13 = 314/374、106↔44 = 345/385、107↔46 = 347（着脱用空位 387）；
  //   103/104/105/109 本文件没有 14/15/16/17 号条目，315/375、316/376、
  //   317/377、318/378 都是空位，按同一套阶梯写；
  //   108 没有对应设备条目，用口腔系的 305）。
  // 两条指令本来就翻同一位、折腾的是同一具身体，共用一个阶段计数器，
  // 写值全落在各自阶梯已有的值域内，不会互相踩 `(CFLAG <= n)` 门槛。
  // ============================================================

  // SELECTCOM 102（肛交触手 / TEQUIP:13，与 13 同位同计数器）
  if (era_flag.selectcom == 102 && era0(`tequip:${target}:13`)) {
    if (kojo.肛门虫 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「哎呀，又粗又长的触手滑进${sc()}后面了……还在里面慢慢扭着呢♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「魔王大人……这么粗的东西要进到后面去呀……${sc()}会乖乖忍着的……」`);
      } else if (era0(`abl:${target}:3`) >= 3) {
        await era.printAndWait(`「哎呀，怎么会这样……这么奇怪的东西，居然一下子就滑进去了……」`);
      } else {
        await era.printAndWait(`「不要呀……那种滑腻腻的东西怎么能塞进后面，请快拿出去吧……」`);
      }
      // CFLAG:TARGET:314  = 1（变量语义：CFLAG 族，TARGET:314）
      kojo.肛门虫 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.肛门虫 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「再往里顶深一点吧……里面每一处都被搅得发痒呢，啊，好舒服♪」`);
        // CFLAG:314  = 6（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 6;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.肛门虫 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哎呀，明明是这种冰凉滑溜的东西，可${sc()}的后面却越缠越舒坦呢♪」`);
        // CFLAG:314  = 6（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.肛门虫 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「魔王大人……后面被撑得好开，里面好涨呀……啊……」`);
        // CFLAG:314  = 5（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.肛门虫 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「小腹里面烫烘烘的……${sc()}连完整的话都快说不出来了……」`);
        // CFLAG:314  = 4（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 4;
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.肛门虫 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「呜……才没过多久，后面居然就吞得这么顺畅了……真是的……」`);
        // CFLAG:314  = 3（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 3;
      } else if (kojo.肛门虫 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「请快拔出去吧……里面被搅得好难受，求您饶了${sc()}吧……」`);
        // CFLAG:314  = 2（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 102 && era0(`tequip:${target}:13`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (kojo.肛门虫着脱 < 4 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「拔出去的时候还在慢慢磨着里面……哎呀，这么快就要结束了吗？还想要呢♪」`);
      // CFLAG:374  = 4（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 4;
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (kojo.肛门虫着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「呼……魔王大人，已经结束了吗？里面空落落的呢……」`);
      // CFLAG:374  = 3（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 3;
    } else if (
      era0(`abl:${target}:3`) >= 3 &&
      (kojo.肛门虫着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「哈啊……后面好像一下子合不拢了，真叫人害羞呢……」`);
      // CFLAG:374  = 2（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 2;
    } else if (kojo.肛门虫着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「呼……总算拔出去了，刚才可真把${sc()}折腾坏了……」`);
      // CFLAG:374  = 1（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 1;
    }
    return 0;
  }

  // SELECTCOM 103（触手凌辱阴蒂 / TEQUIP:14；本文件无 14 号条目，315/375 是空位）
  if (era_flag.selectcom == 103 && era0(`tequip:${target}:14`)) {
    if (kojo.阴蒂夹 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「哎呀，细细的触须全都缠上来了……您明知道那里最怕痒的嘛♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「唔……魔王大人，那里太敏感了，请别一直逗弄嘛……」`);
      } else {
        await era.printAndWait(`「呀，那里真的不行呀……请快把这些东西拿开好不好……」`);
      }
      // CFLAG:TARGET:315  = 1（变量语义：CFLAG 族，TARGET:315）
      kojo.阴蒂夹 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.阴蒂夹 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「再快一点也没关系哦……细须一直轻轻挠着，${sc()}、要受不了了♪」`);
        // CFLAG:315  = 4（变量语义：CFLAG 族，315）
        kojo.阴蒂夹 = 4;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.阴蒂夹 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人……再这样缠下去，${sc()}真的快要忍不住了……」`);
        // CFLAG:315  = 3（变量语义：CFLAG 族，315）
        kojo.阴蒂夹 = 3;
      } else if (kojo.阴蒂夹 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「请别再碰那里了……${sc()}腰都麻软了，求您停下吧……」`);
        // CFLAG:315  = 2（变量语义：CFLAG 族，315）
        kojo.阴蒂夹 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 103 && era0(`tequip:${target}:14`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (kojo.阴蒂夹着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「哎呀，这就松开了吗？${sc()}心里还痒痒的，没过瘾呢♪」`);
      // CFLAG:375  = 3（变量语义：CFLAG 族，375）
      kojo.阴蒂夹着脱 = 3;
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (kojo.阴蒂夹着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「哈啊……魔王大人，这样就结束了吗？那里还在发麻呢……」`);
      // CFLAG:375  = 2（变量语义：CFLAG 族，375）
      kojo.阴蒂夹着脱 = 2;
    } else if (kojo.阴蒂夹着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「呼……总算拿开了，腿都差点发软站不住呢……」`);
      // CFLAG:375  = 1（变量语义：CFLAG 族，375）
      kojo.阴蒂夹着脱 = 1;
    }
    return 0;
  }

  // SELECTCOM 104（触手凌辱乳头 / TEQUIP:15；本文件无 15 号条目，316/376 是空位）
  if (era_flag.selectcom == 104 && era0(`tequip:${target}:15`)) {
    if (kojo.乳头夹 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「呵呵，连胸前这两点都被触手乖乖缠住了呢……酥酥麻麻的好舒服♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「被细小的吸盘轻轻含着吸……魔王大人，胸口开始发烫了呢♪」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呀……请别让这种滑溜溜的东西缠上${sc()}的胸口呀……」`);
      }
      // CFLAG:TARGET:316  = 1（变量语义：CFLAG 族，TARGET:316）
      kojo.乳头夹 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.乳头夹 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「两边一起被轻轻扯着吸……哎呀，胸口胀得好厉害，真舒服呢♪」`);
        // CFLAG:316  = 4（变量语义：CFLAG 族，316）
        kojo.乳头夹 = 4;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.乳头夹 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……魔王大人您一直这样盯着看，${sc()}的胸口会变得更敏感的……」`);
        // CFLAG:316  = 3（变量语义：CFLAG 族，316）
        kojo.乳头夹 = 3;
      } else if (kojo.乳头夹 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「请别再扯那里了……又凉又麻的，${sc()}实在太害羞了……」`);
        // CFLAG:316  = 2（变量语义：CFLAG 族，316）
        kojo.乳头夹 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 104 && era0(`tequip:${target}:15`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (kojo.乳头夹着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「松开了还一直挺着不肯下去呢……哎呀，真是拿这身子没办法♪」`);
      // CFLAG:376  = 3（变量语义：CFLAG 族，376）
      kojo.乳头夹着脱 = 3;
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (kojo.乳头夹着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「哈啊……魔王大人，下次换您亲手来摸，好不好呀……」`);
      // CFLAG:376  = 2（变量语义：CFLAG 族，376）
      kojo.乳头夹着脱 = 2;
    } else if (kojo.乳头夹着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「呼……总算是松开了，胸口凉飕飕的呢……」`);
      // CFLAG:376  = 1（变量语义：CFLAG 族，376）
      kojo.乳头夹着脱 = 1;
    }
    return 0;
  }

  // SELECTCOM 105（触手榨乳 / TEQUIP:16；本文件无 16 号条目，317/377 是空位）
  if (era_flag.selectcom == 105 && era0(`tequip:${target}:16`)) {
    if (kojo.榨乳器 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「吸吧吸吧，全都吸出来也没关系哦……${sc()}的母乳被这样吸走，好舒畅呢♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「真不好意思……被吸盘这样一抽一吸的，胸口竟然起了感觉呢……」`);
      } else {
        await era.printAndWait(`「呀……${sc()}的母乳怎么被吸出来了……请快停下呀！」`);
      }
      // CFLAG:TARGET:317  = 1（变量语义：CFLAG 族，TARGET:317）
      kojo.榨乳器 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.榨乳器 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「再多吸一些吧……吸盘贴得好紧，胸口又胀又酥，又要流出来了呢♪」`);
        // CFLAG:317  = 4（变量语义：CFLAG 族，317）
        kojo.榨乳器 = 4;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.榨乳器 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「母乳又顺着流出来了……啊，被这样吸空的感觉好舒服呀♪」`);
        // CFLAG:317  = 3（变量语义：CFLAG 族，317）
        kojo.榨乳器 = 3;
      } else if (kojo.榨乳器 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「${sc()}的母乳一直被往外吸……胸口酸软软的，真让人难为情……」`);
        // CFLAG:317  = 2（变量语义：CFLAG 族，317）
        kojo.榨乳器 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 105 && era0(`tequip:${target}:16`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (kojo.榨乳器着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「呵呵，吸出来这么多新鲜的母乳，连${sc()}自己都有点想尝一口呢♪」`);
      // CFLAG:377  = 3（变量语义：CFLAG 族，377）
      kojo.榨乳器着脱 = 3;
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (kojo.榨乳器着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「哈啊……明明已经拿开了，胸口还是酥酥软软的呢……」`);
      // CFLAG:377  = 2（变量语义：CFLAG 族，377）
      kojo.榨乳器着脱 = 2;
    } else if (kojo.榨乳器着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「被吸走了这么多……哎呀，怎么会变成这样呢……」`);
      // CFLAG:377  = 1（变量语义：CFLAG 族，377）
      kojo.榨乳器着脱 = 1;
    }
    return 0;
  }

  // SELECTCOM 106（触手紧缚 / TEQUIP:44，与 44 同位同计数器）
  if (era_flag.selectcom == 106 && era0(`tequip:${target}:44`)) {
    if (kojo.绳子 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「哎呀，浑身都被缠得严严实实的了……这样一来，${sc()}可就什么也反抗不了咯♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「魔王大人……不只是身子，干脆连${sc()}的心也一起绑在您身边吧……」`);
      } else if (era0(`abl:${target}:21`) >= 3) {
        await era.printAndWait(`「唔……手脚全被缠住动不了了呢……不过，倒也没想象中那么可怕……」`);
      } else {
        await era.printAndWait(`「呜……滑腻腻的东西全都缠上来了，好难受……请快放开${sc()}吧……」`);
      }
      // CFLAG:TARGET:345  = 1（变量语义：CFLAG 族，TARGET:345）
      kojo.绳子 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.绳子 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「再缠紧一点也没关系哦……被这样悬在半空托着，${sc()}快要飘起来了呢♪」`);
        // CFLAG:345  = 7（变量语义：CFLAG 族，345）
        kojo.绳子 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.绳子 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「呵呵，想怎么绑就怎么绑吧……反正${sc()}也没打算挣开呢♪」`);
        // CFLAG:345  = 6（变量语义：CFLAG 族，345）
        kojo.绳子 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.绳子 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人……被这样稳稳缠住，倒像是您一直抱着${sc()}一样呢♪」`);
        // CFLAG:345  = 5（变量语义：CFLAG 族，345）
        kojo.绳子 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.绳子 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……被缠得动弹不得，心里反而奇异地安稳下来了呢……」`);
        // CFLAG:345  = 4（变量语义：CFLAG 族，345）
        kojo.绳子 = 4;
      } else if (
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.绳子 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「被这样吊在半空，手脚一点力气都使不出来呢……」`);
        // CFLAG:345  = 3（变量语义：CFLAG 族，345）
        kojo.绳子 = 3;
      } else if (kojo.绳子 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「呜……快放${sc()}下来吧，这样吊着实在太叫人不安了……」`);
        // CFLAG:345  = 2（变量语义：CFLAG 族，345）
        kojo.绳子 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 106 && era0(`tequip:${target}:44`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (kojo.绳子着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「哎呀，这就放下来了吗？其实呀，被那样裹着还挺舒服的呢……」`);
      // CFLAG:385  = 2（变量语义：CFLAG 族，385）
      kojo.绳子着脱 = 2;
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (kojo.绳子着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「松开了呀……怎么${sc()}突然觉得有点舍不得呢……」`);
      // CFLAG:385  = 2（变量语义：CFLAG 族，385）
      kojo.绳子着脱 = 2;
    } else if (kojo.绳子着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「呼……总算落地了，手腕和脚踝都发酸呢……」`);
      // CFLAG:385  = 1（变量语义：CFLAG 族，385）
      kojo.绳子着脱 = 1;
    }
    return 0;
  }

  // SELECTCOM 107（触手灌肠 / TEQUIP:46，与 46 同位同计数器／着脱用空位 387）
  if (era_flag.selectcom == 107 && era0(`tequip:${target}:46`)) {
    if (kojo.灌肠肛塞 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「肚子里热烘烘的，一直在响呢……再多灌进来一点也没关系哦♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「呜……魔王大人，请别一直盯着看呀……实在太让人害羞了……」`);
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        era0(`abl:${target}:21`) >= 3
      ) {
        await era.printAndWait(`「嗯……肚子里又烫又胀，明明很难受，可身子却发软了呢……」`);
      } else {
        await era.printAndWait(`「哎呀，请不要这样……只有这个真的受不了，求您停下吧……」`);
      }
      // CFLAG:TARGET:347  = 1（变量语义：CFLAG 族，TARGET:347）
      kojo.灌肠肛塞 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.灌肠肛塞 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「肚子里咕噜咕噜响着，又烫又胀……可偏偏舒服得让人直发抖呢♪」`);
        // CFLAG:347  = 7（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.灌肠肛塞 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「好烫呀……小腹被灌得鼓鼓囊囊的，全都装满了呢♪」`);
        // CFLAG:347  = 6（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.灌肠肛塞 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「肚子里全都是触手灌进来的液体……呜，沉甸甸的……」`);
        // CFLAG:347  = 5（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.灌肠肛塞 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「呜……请别看这边，在您面前变成这样实在太难为情了……」`);
        // CFLAG:347  = 4（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 4;
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.灌肠肛塞 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「肚子里胀得发慌……可腰肢却自己软下来发着抖呢……」`);
        // CFLAG:347  = 3（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 3;
      } else if (kojo.灌肠肛塞 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「请不要这样……往${sc()}肚子里灌这些东西，真的受不了呀……」`);
        // CFLAG:347  = 2（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 107 && era0(`tequip:${target}:46`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (kojo.灌肠肛塞着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「拔出去的时候肚子里还在轻轻抽动呢……哎呀，怎么又有点想要了呀♪」`);
      // CFLAG:387  = 3（变量语义：CFLAG 族，387）
      kojo.灌肠肛塞着脱 = 3;
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (kojo.灌肠肛塞着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「哈啊……魔王大人，${sc()}的肚子到现在还在咕噜咕噜叫呢……」`);
      // CFLAG:387  = 2（变量语义：CFLAG 族，387）
      kojo.灌肠肛塞着脱 = 2;
    } else if (kojo.灌肠肛塞着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「呼……总算拔出去了，刚才差点以为要撑坏了呢……」`);
      // CFLAG:387  = 1（变量语义：CFLAG 族，387）
      kojo.灌肠肛塞着脱 = 1;
    }
    return 0;
  }

  // SELECTCOM 108（触手口辱 / TEQUIP:98；无对应设备条目，用口腔系 CFLAG:305）
  if (era_flag.selectcom == 108 && era0(`tequip:${target}:98`)) {
    if (kojo.口交_主 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「唔嗯……咕呜……♪」触手滑进喉间，她眼波软软地弯起，温顺地放软了脖颈。`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「唔……嗯呜……」她含住滑入唇间的触手，眼角泛起水光，却还是乖乖没有偏头。`);
      } else {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「唔、唔唔……！」她急促地摇着头，双手抵在胸前无力地推拒着。`);
      }
      // CFLAG:TARGET:305  = 1（变量语义：CFLAG 族，TARGET:305）
      kojo.口交_主 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.口交_主 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯咕……唔嗯……♪」喉间随着吞咽上下起伏，她顺从地眯起眼，嘴角溢出一缕透明的涎水。`);
        // CFLAG:305  = 5（变量语义：CFLAG 族，305）
        kojo.口交_主 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.口交_主 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……呜嗯……」她垂下眼睫，努力放缓呼吸去迎合口中的异物，肩头轻颤。`);
        // CFLAG:305  = 4（变量语义：CFLAG 族，305）
        kojo.口交_主 = 4;
      } else if (
        era0(`abl:${target}:10`) >= 3 &&
        (kojo.口交_主 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……咕嗯……」喉咙渐渐适应了撑开的感觉，她只轻轻皱着眉，不再挣扎。`);
        // CFLAG:305  = 3（变量语义：CFLAG 族，305）
        kojo.口交_主 = 3;
      } else if (kojo.口交_主 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔唔……咳唔！」口中被顶得满满当当，她眼眶发红，连半句求饶都漏不出来。`);
        // CFLAG:305  = 2（变量语义：CFLAG 族，305）
        kojo.口交_主 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 108 && era0(`tequip:${target}:98`) == 0) {
    // 口腔没有着脱计数器（CFLAG:305 只有主计数器），照本文件 44 着脱段做法：
    // 只按素质分档、不写 CFLAG。
    if (era0(`talent:${target}:76`) == 1) {
      await era.printAndWait(`「哈啊……嘴里还留着那股奇特的味道呢……真让人回味呀」`);
    } else if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(`「呼……咳……魔王大人，请别担心，${sc()}没事的……」`);
    } else {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「咳、咳咳……总算抽出来了，喉咙里还有点发干呢……」`);
    }
    return 0;
  }

  // SELECTCOM 109（触手凌辱阴茎 / TEQUIP:17，扶她向；本文件无 17 号条目，318/378 是空位）
  if (era_flag.selectcom == 109 && era0(`tequip:${target}:17`)) {
    if (kojo.飞机杯 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「哎呀，连这里都被细细地裹紧了……那些小肉瘤蹭着真舒服呢♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「唔……魔王大人，那里被缠成这样，请您别一直盯着看呀……」`);
      } else {
        await era.printAndWait(`「请别碰那里……这种胡闹的事，${sc()}可从来没答应过呀！」`);
      }
      // CFLAG:TARGET:318  = 1（变量语义：CFLAG 族，TARGET:318）
      kojo.飞机杯 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.飞机杯 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「来吧，想吸就全都吸走好了……啊，${sc()}快要忍不住出来了♪」`);
        // CFLAG:318  = 4（变量语义：CFLAG 族，318）
        kojo.飞机杯 = 4;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.飞机杯 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「呜……魔王大人，缠得太紧了……${sc()}快要到极限了……」`);
        // CFLAG:318  = 3（变量语义：CFLAG 族，318）
        kojo.飞机杯 = 3;
      } else if (kojo.飞机杯 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「等、等一下，别再蠕动了……那种滑腻腻的东西裹在上面，实在受不了呀……」`);
        // CFLAG:318  = 2（变量语义：CFLAG 族，318）
        kojo.飞机杯 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 109 && era0(`tequip:${target}:17`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (kojo.飞机杯着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「哎呀，这就放开啦？明明还差一点点，再来一次好不好呀♪」`);
      // CFLAG:378  = 3（变量语义：CFLAG 族，378）
      kojo.飞机杯着脱 = 3;
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (kojo.飞机杯着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「哈啊……魔王大人，这样就结束了吗？下面还热腾腾的呢……」`);
      // CFLAG:378  = 2（变量语义：CFLAG 族，378）
      kojo.飞机杯着脱 = 2;
    } else if (kojo.飞机杯着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呼……总算肯放开${sc()}了，刚才可真吓人呢……」`);
      // CFLAG:378  = 1（变量语义：CFLAG 族，378）
      kojo.飞机杯着脱 = 1;
    }
    return 0;
  }

  // SELECTCOM 110（穿脱衣服）——无 TEQUIP 位、无既有计数器，按素质直判。
  // ⚠ 该指令是穿脱子菜单、全部出口 return 0（ere/system/train/com-cloth.js:12-13
  //   文件头「子菜单不消耗调教回合」）⇒ 回合取消、不触发 SOURCE_CHECK，
  //   本段在流程里调不到；留着是为了与其余性格层的 110 分支结构对齐。
  if (era_flag.selectcom == 110) {
    if (era0(`talent:${target}:76`) == 1) {
      await era.printAndWait(`「哎呀，想让${sc()}自己脱吗？好啦好啦，反正迟早都要给您看个够的♪」`);
    } else if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(`「魔王大人……${sc()}这就自己慢慢脱下来，请您别一直目不转睛地盯着看呀……」`);
    } else {
      await era.printAndWait(`「要${sc()}自己把衣服脱掉……？哎呀，这种事怎么好意思做呀……」`);
    }
    return 0;
  }

  if (era_flag.selectcom == 55) {
    if (kojo.放置PLAY == 0) {
      mark_first_played();
      if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「要把${sc()}一个人留在这里吗……好吧，那您忙完了要早点回来哦，${sc()}会乖乖等您的……」`);
      } else {
        await era.printAndWait(`「就这样把${sc()}晾在这里不管吗……哎呀，您到底在打什么主意呀……」`);
      }
      // CFLAG:356  = 1（变量语义：CFLAG 族，356）
      kojo.放置PLAY = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`palam:${target}:5`) >= PALAMLV[3] &&
        (kojo.放置PLAY <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「请别丢下${sc()}一个人走掉呀……求您了，快回到${sc()}身边来吧……」`);
        // CFLAG:356  = 4（变量语义：CFLAG 族，356）
        kojo.放置PLAY = 4;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.放置PLAY <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「屋子里只剩${sc()}一个人，冷清得心里发慌……请快回来好不好……」`);
        // CFLAG:356  = 3（变量语义：CFLAG 族，356）
        kojo.放置PLAY = 3;
      } else if (kojo.放置PLAY <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「把${sc()}独自留在这里这么久……真是的，您这也太爱捉弄人了吧……」`);
        // CFLAG:356  = 2（变量语义：CFLAG 族，356）
        kojo.放置PLAY = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 56) {
    if (kojo.交谈 == 0) {
      mark_first_played();
      if (era0(`tequip:${target}:53`)) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「初次见面，大家好呀。${sc()}是原${get_look_info(target, '成为勇者前的生活')}的${target_name}哦」`,
          );
          await era.printAndWait(
            `「现在的${sc()}啊，从身到心都彻底迷上了魔王大人，心甘情愿做您的专属奴隶了呢♪」`,
          );
          if (era0(`talent:${target}:157`)) {
            await era.printAndWait(
              `「远在故乡的夫君，真对不起呀……现在的${sc()}，已经没法被你那样温吞的疼爱满足了呢」`,
            );
            await era.printAndWait(
              `「满脑子装的都是魔王大人炙热的宠爱，${sc()}已经彻底变成只听您话的坏女人了呢」`,
            );
          } else {
            await era.printAndWait(
              `「故乡的各位，真对不起呀。从前的那个${sc()}，到这里就已经画上句号了呢」`,
            );
            await era.printAndWait(
              `「从今往后，${sc()}就要作为魔王军专属的玩物，开启一段崭新的生活咯」`,
            );
          }
          await era.printAndWait(
            `「听说这段影像还会送到附近的村子里给大家看呢……哎呀，一想到这儿，心口就扑通扑通跳个不停呀」`,
          );
          if (era0(`talent:${target}:157`)) {
            await era.printAndWait(
              `${maybe_opener('breath', target, 0.15)}「亲爱的，你要好好看着镜头里${sc()}这副不知羞耻的模样，自己慢慢慰藉自己哦♪」`,
            );
          } else {
            await era.printAndWait(
              `「故乡的各位也是，请看着${sc()}这副沉醉其中的模样，尽情地自己动手吧♪」`,
            );
          }
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「初次见面。${sc()}是原${get_look_info(target, '成为勇者前的生活')}的${target_name}」`,
          );
          await era.printAndWait(
            `「如今${sc()}的身心都已经全都托付给了魔王大人，甘愿做您身边满怀爱意的侍从♪」`,
          );
          if (era0(`talent:${target}:157`)) {
            await era.printAndWait(
              `「故乡的夫君，真的很抱歉……其实直到现在，${sc()}心里还是挂念着你的」`,
            );
          } else {
            await era.printAndWait(
              `「故乡的各位，对不起。${sc()}在这里，已经找到了真正想守护的归宿」`,
            );
            await era.printAndWait(
              `「从今往后，${sc()}会作为魔王军的一员，陪在您身边走下去的」`,
            );
          }
          await era.printAndWait(
            `「听说这段影像会寄去附近的村子……一想到乡亲们会看见，心里就七上八下的呢……」`,
          );
          if (era0(`talent:${target}:157`)) {
            await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「亲爱的，${sc()}永远不会忘记和你一起度过的那些温柔日子……」`);
            await era.printAndWait(
              `「只是呀，希望远在故乡的你能早日遇到新的幸福，慢慢把${sc()}忘掉吧」`,
            );
          } else {
            await era.printAndWait(
              `「各位要是看见${sc()}现在这副受尽宠爱的模样，可别太嫉妒哦♪」`,
            );
          }
        } else {
          await era.printAndWait(`「初次见面……${sc()}叫${target_name}。除了这个，实在没什么可说的了」`);
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「哎呀，想和${sc()}聊聊天吗？呵呵，好呀，您想说什么都可以哦♪」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「您愿意抽空多和${sc()}说说话呀……真是太让人开心了……」`);
        } else {
          await era.printAndWait(`「……您突然凑过来，是有什么话想对${sc()}说吗？」`);
        }
      }
      // CFLAG:357  = 1（变量语义：CFLAG 族，357）
      kojo.交谈 = 1;
      return 0;
    } else {
      if (era0(`tequip:${target}:53`)) {
        if (
          era0(`talent:${target}:76`) == 1 &&
          (kojo.交谈 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「您这是要录下来留着慢慢看吗？呵呵，那${sc()}可得好好表现才行呢♪」`);
          // CFLAG:357  = 4（变量语义：CFLAG 族，357）
          kojo.交谈 = 4;
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          (kojo.交谈 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「要把${sc()}现在的样子录下来呀……真让人害羞，那请您一定要好好珍藏哦……」`);
          // CFLAG:357  = 3（变量语义：CFLAG 族，357）
          kojo.交谈 = 3;
        } else if (kojo.交谈 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「哎呀，怎么还对着${sc()}录起来了……请、请先把那个收起来好不好……」`);
          // CFLAG:357  = 2（变量语义：CFLAG 族，357）
          kojo.交谈 = 2;
        }
      } else {
        if (
          era0(`talent:${target}:76`) == 1 &&
          (kojo.交谈 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「还想听${sc()}多说几句呀？呵呵，只要您不嫌腻，陪您聊到天亮都可以哦♪」`);
          // CFLAG:357  = 4（变量语义：CFLAG 族，357）
          kojo.交谈 = 4;
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          (kojo.交谈 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「能像这样安安静静陪您说话的时光，${sc()}一直都最珍惜了呢……」`);
          // CFLAG:357  = 3（变量语义：CFLAG 族，357）
          kojo.交谈 = 3;
        } else if (kojo.交谈 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「该说的话都说完了……请问现在，可以让${sc()}回去歇一会儿了吗……」`);
          // CFLAG:357  = 2（变量语义：CFLAG 族，357）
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
        await era.printAndWait(`「哎呀，胸前夹着小夹子，嘴里还要侍奉您……${sc()}真是陪您玩得越来越大胆了呢♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「乳头被夹着又麻又胀，还要${sc()}用嘴伺候您……真叫人不好意思呢……」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「好吧，请让${sc()}来伺候您……只是胸前夹得稍微有点疼呢……」`);
      } else {
        await era.printAndWait(`「胸口夹着东西，还要让${sc()}用嘴……您这也太欺负人了吧……」`);
      }
      // CFLAG:TARGET:360  = 1（变量语义：CFLAG 族，TARGET:360）
      kojo.乳夹口交 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.乳夹口交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「胸前夹得发疼，可${sc()}的嘴却舍不得松开呢……真是拿自己没办法♪」`);
        // CFLAG:360  = 5（变量语义：CFLAG 族，360）
        kojo.乳夹口交 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.乳夹口交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「好疼呀……可一边隐隐作痛，一边含着您，${sc()}却又觉得身子发软……啊……」`);
        // CFLAG:360  = 4（变量语义：CFLAG 族，360）
        kojo.乳夹口交 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.乳夹口交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「胸前被夹得发胀，嘴里又含得满满的……${sc()}脑子都晕乎乎的了……」`);
        // CFLAG:360  = 3（变量语义：CFLAG 族，360）
        kojo.乳夹口交 = 3;
      } else if (kojo.乳夹口交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「请别这样……乳夹和嘴一起折腾，实在太让人招架不住了……」`);
        // CFLAG:360  = 2（变量语义：CFLAG 族，360）
        kojo.乳夹口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 125) {
    if (kojo.口交时自慰 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「嘴里正忙着伺候您呢，可${sc()}下面的手怎么也停不下来了呀♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「一边乖乖含着您，${sc()}的手指却还在下面自己动……实在太害羞了呢……」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「${sc()}会一边含着、一边照您的吩咐动的……所以请您别一直盯着下面看呀……」`);
      } else {
        await era.printAndWait(`「要${sc()}一边用嘴侍奉，一边自己摸下面……您真是坏心眼呢……」`);
      }
      // CFLAG:TARGET:361  = 1（变量语义：CFLAG 族，TARGET:361）
      kojo.口交时自慰 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.口交时自慰 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嘴里含得满满的，手指在下面又蹭得好快……啊，${sc()}快要去了呢♪」`);
        // CFLAG:361  = 5（变量语义：CFLAG 族，361）
        kojo.口交时自慰 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.口交时自慰 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「一边用嘴服侍您，脑海里还全都是您的样子……啊，${sc()}快撑不住了……」`);
        // CFLAG:361  = 4（变量语义：CFLAG 族，361）
        kojo.口交时自慰 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.口交时自慰 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「下面自己揉得发烫，嘴上又不敢停下来……嗯、唔……」`);
        // CFLAG:361  = 3（变量语义：CFLAG 族，361）
        kojo.口交时自慰 = 3;
      } else if (kojo.口交时自慰 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「请饶了${sc()}吧……一边用嘴，一边还要自己做那种事，实在太羞人了……」`);
        // CFLAG:361  = 2（变量语义：CFLAG 族，361）
        kojo.口交时自慰 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 126) {
    if (kojo.手搓口交 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「用手心握着，再用嘴唇轻轻含住……${sc()}会把您上上下下都照顾周到的♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「手和嘴一起伺候您……只要能让您舒坦，${sc()}会用心服侍好的……」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「用${sc()}的手轻轻套弄，再用嘴尖细细舔着……您看，这样还可以吗？」`);
      } else {
        await era.printAndWait(`「又是用手又是用嘴的……您到底想让${sc()}做到什么程度才满意呀……」`);
      }
      // CFLAG:TARGET:362  = 1（变量语义：CFLAG 族，TARGET:362）
      kojo.手搓口交 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.手搓口交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${sc()}的手和舌头一起侍奉着，有没有让您舒服得腰都软下来了呀？♪」`);
        // CFLAG:362  = 5（变量语义：CFLAG 族，362）
        kojo.手搓口交 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.手搓口交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「手心里、嘴唇间……现在${sc()}满心满眼都在专心伺候您呢……」`);
        // CFLAG:362  = 4（变量语义：CFLAG 族，362）
        kojo.手搓口交 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.手搓口交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「又要揉着又要含着……哎呀，${sc()}的手腕和下巴都有点酸软了呢……」`);
        // CFLAG:362  = 3（变量语义：CFLAG 族，362）
        kojo.手搓口交 = 3;
      } else if (kojo.手搓口交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「请别这样……手和嘴一起上，实在太让人手忙脚乱了……」`);
        // CFLAG:362  = 2（变量语义：CFLAG 族，362）
        kojo.手搓口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 127) {
    if (kojo.真空口交 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「您可要站稳咯？${sc()}这就鼓起腮帮子，把您整个都用力吸进去呢♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「用力吸着的话，您会更舒服一些吗……好呀，那${sc()}试试看吧……」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「像这样瘪着脸颊使劲吸着……脸一定不好看吧，请您别盯着${sc()}看哦……」`);
      } else {
        await era.printAndWait(`「要${sc()}把嘴贴紧了那样用力吸……哎呀，这也太难为人了吧！」`);
      }
      // CFLAG:TARGET:363  = 1（变量语义：CFLAG 族，TARGET:363）
      kojo.真空口交 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.真空口交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「使劲往里一吸，您都快直接滑进${sc()}喉咙深处了呢……好烫呀♪」`);
        // CFLAG:363  = 5（变量语义：CFLAG 族，363）
        kojo.真空口交 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.真空口交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「吸得两颊都发酸了……${sc()}现在的样子，肯定显得很笨拙吧……」`);
        // CFLAG:363  = 4（变量语义：CFLAG 族，363）
        kojo.真空口交 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.真空口交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        // CFLAG:363  = 3（变量语义：CFLAG 族，363）
        kojo.真空口交 = 3;
      } else if (kojo.真空口交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「请不要勉强${sc()}呀……那样拼命去吸，实在做不来的……」`);
        // CFLAG:363  = 2（变量语义：CFLAG 族，363）
        kojo.真空口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 69) {
    if (kojo.六九式 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「哎呀，要面对面互相伺候吗？呵呵，那${sc()}的舌头可得和您比比看咯♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「一边被您舔着，一边替您含着……${sc()}和您这样紧紧贴在一起，心里暖洋洋的呢……」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「两头一起进行的话，${sc()}怕自己顾不过来……请您稍微温柔一点哦……」`);
      } else {
        await era.printAndWait(`「居然要让${sc()}摆出这种互相贴在一起的姿势……哎呀，实在太让人不好意思了！」`);
      }
      // CFLAG:TARGET:364  = 1（变量语义：CFLAG 族，TARGET:364）
      kojo.六九式 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.六九式 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「一边专心伺候您，下面一边又被您舔得直发颤……${sc()}都快分不清哪边更舒服了♪」`);
        // CFLAG:364  = 5（变量语义：CFLAG 族，364）
        kojo.六九式 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.六九式 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「您一舔那里，${sc()}就忍不住想更卖力地用舌头回敬您呢……」`);
        // CFLAG:364  = 4（变量语义：CFLAG 族，364）
        kojo.六九式 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.六九式 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「上面下面同时都在发烫……呼，${sc()}快要喘不过气来了……」`);
        // CFLAG:364  = 3（变量语义：CFLAG 族，364）
        kojo.六九式 = 3;
      } else if (kojo.六九式 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「请别这样……互相做这种事，实在太叫人害羞了……」`);
        // CFLAG:364  = 2（变量语义：CFLAG 族，364）
        kojo.六九式 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 124) {
    if (kojo.深喉 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「想直接顶到最深处吗？呵呵，没关系哦，${sc()}的喉咙也随时为您敞开着呢♪」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「要一路含到最底呀……${sc()}会尽量放松喉咙忍着的，请您慢一点哦……」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「含到喉咙深处吗……好吧，${sc()}试着忍忍看……唔」`);
      } else {
        await era.printAndWait(`「直接顶进喉咙里什么的……太胡闹了，会呛着的呀！」`);
      }
      // CFLAG:TARGET:365  = 1（变量语义：CFLAG 族，TARGET:365）
      kojo.深喉 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.真空口交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「顶到${sc()}喉咙最里面了……满得连吞咽都变得好舒服呢♪」`);
        // CFLAG:365  = 5（变量语义：CFLAG 族，365）
        kojo.深喉 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.真空口交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「喉咙被撑得满满当当的……呜，${sc()}的眼泪都不自觉涌出来了……」`);
        // CFLAG:365  = 4（变量语义：CFLAG 族，365）
        kojo.深喉 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.真空口交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「顶得太深了……唔咕……${sc()}快喘不上气了……」`);
        // CFLAG:365  = 3（变量语义：CFLAG 族，365）
        kojo.深喉 = 3;
      } else if (kojo.真空口交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「请别再往里顶了……真的到头了，会难受的呀……」`);
        // CFLAG:365  = 2（变量语义：CFLAG 族，365）
        kojo.深喉 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 80) {
    if (kojo.强制口交 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「哎呀，想按着${sc()}的头随心所欲地用吗？呵呵，那就请您别客气吧♪」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「请放心交给${sc()}来伺候吧……只是，能不能请您稍微温柔一点点呢……」`);
      } else {
        await era.printAndWait(`「等一下，别按着${sc()}的头强塞进来呀……请住手好不好！」`);
      }
      // CFLAG:TARGET:381  = 1（变量语义：CFLAG 族，TARGET:381）
      kojo.强制口交 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.强制口交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「被您按住后脑勺这么摆布着……啊，${sc()}的嘴随您怎么用都可以哦♪」`);
        // CFLAG:381  = 5（变量语义：CFLAG 族，381）
        kojo.强制口交 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (kojo.强制口交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${sc()}的嘴本来就是属于您的……请按您喜欢的步调尽情享用吧……」`);
        // CFLAG:381  = 4（变量语义：CFLAG 族，381）
        kojo.强制口交 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.强制口交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「被您按着头动弹不得……唔，${sc()}有点喘不过气了……」`);
        // CFLAG:381  = 3（变量语义：CFLAG 族，381）
        kojo.强制口交 = 3;
      } else if (kojo.强制口交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「请快松手吧……这样硬按着实在太粗暴了呀！」`);
        // CFLAG:381  = 2（变量语义：CFLAG 族，381）
        kojo.强制口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 87) {
    if (kojo.穿环 == 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(`「哎呀，旁边还有助手在看着呢……这种私密的事，${sc()}就不多嘴了哦」`);
      } else if (era0(`talent:${target}:76`) == 1) {
        if (chara(target).train.穿环状态 & P) {
          await era.printAndWait(`「刚刚穿好环的地方还留着一点酥热的感觉呢……真像您留下的专属印记呀♪」`);

          if (P == 1) {
            await era.printAndWait(`「您看，${sc()}的乳头戴上这枚小环，是不是变得更俏丽诱人了呀？♪」`);
          } else if (P == 2) {
            await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「哎呀，${sc()}的小腹和肚脐闪闪发亮的，真像件精致的小首饰呢♪」`);
          } else if (P == 4) {
            await era.printAndWait(`「${sc()}下面戴上银环以后，走路都会轻轻晃动呢……哎呀，真像个坏女人的模样♪」`);
          } else if (P == 8) {
            if (era0(`talent:${target}:121`) || era0(`talent:${target}:122`)) {
              await era.printAndWait(`「您瞧，${sc()}的这里也跟着闪闪发光起来了呢……」`);
            } else {
              await era.printAndWait(`「连${sc()}最敏感的豆豆上都穿了环……只要轻轻一碰就发麻，真是太色情了呢♪」`);
            }
          } else if (P == 16) {
            await era.printAndWait(`「舌头里面多了一枚小圆环……说话时抵在齿间，感觉好奇妙呀♪」`);
          } else if (P == 32) {
            await era.printAndWait(`「嘴唇边也戴上了小环呢……待会儿亲吻您的时候，可会轻轻硌到您哦♪」`);
          } else if (P == 64) {
            await era.printAndWait(`「连鼻子上也穿了环呀……呵呵，您是把${sc()}当成听话的小奶牛了吗？♪」`);
          }
        } else {
          await era.printAndWait(`「哎呀，这次没选好位置穿上吗？没关系哦，那就留到下次再慢慢挑吧♪」`);
        }
      } else if (era0(`talent:${target}:85`) == 1) {
        if (chara(target).train.穿环状态 & P) {
          await era.printAndWait(`「这枚小环是在您眼前亲手穿上的……${sc()}会一直好好记在心里的……」`);

          if (P == 1) {
            await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「${sc()}的乳头戴上这枚环，您觉得好看吗……？」`);
          } else if (P == 2) {
            await era.printAndWait(`「${sc()}的肚脐上多了这枚闪亮的小环，低头看见就会想起您呢……」`);
          } else if (P == 4) {
            await era.printAndWait(`「在${sc()}下面这么隐秘的地方戴上了环……虽然很害羞，但只要您喜欢就好……」`);
          } else if (P == 8) {
            if (era0(`talent:${target}:121`) || era0(`talent:${target}:122`)) {
              await era.printAndWait(`「${sc()}这里戴上环以后，在光下轻轻闪着亮呢……」`);
            } else {
              await era.printAndWait(`「连${sc()}的阴蒂上都穿了环……稍微一动就麻酥酥的，真叫人害羞呢……」`);
            }
          } else if (P == 16) {
            await era.printAndWait(`「舌头里多了一点凉凉的金属感……这种体验真不可思议呀……」`);
          } else if (P == 32) {
            await era.printAndWait(`「嘴唇上的这枚小环，只有和您亲吻的时候才会悄悄碰在一起呢……」`);
          } else if (P == 64) {
            await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「穿在鼻子上的环，怎么藏也藏不住了呢……大家一眼就会瞧见吧……」`);
          }
        } else {
          await era.printAndWait(`「这次没有新添的地方呀……稍微松了口气呢……」`);
        }
      } else {
        if (chara(target).train.穿环状态 & P) {
          await era.printAndWait(`「又在${sc()}身上多穿了一枚环吗……具体在哪儿，${sc()}还没敢低头看呢」`);

          if (P == 1) {
            await era.printAndWait(`「乳头上的这枚小环，衣服稍微一蹭就提醒着${sc()}它的存在……」`);
          } else if (P == 2) {
            await era.printAndWait(`「肚脐上也穿了环……穿衣服的时候总怕勾到呢」`);
          } else if (P == 4) {
            await era.printAndWait(`「下面那个环，${sc()}自己看不见，只能觉得走路时隐隐发坠……」`);
          } else if (P == 8) {
            if (era0(`talent:${target}:121`) || era0(`talent:${target}:122`)) {
              await era.printAndWait(`「这个位置居然也能穿环……${sc()}以前真是连想都不敢想呢」`);
            } else {
              await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「那里被穿了一枚环……哎呀，真是拿您没办法呢」`);
            }
          } else if (P == 16) {
            await era.printAndWait(`「嘴里居然也穿了环……说出去恐怕谁都不会信吧」`);
          } else if (P == 32) {
            await era.printAndWait(`「舌头上多了这么个小东西，说话都有点不利索了……」`);
          } else if (P == 64) {
            await era.printAndWait(`「好在最后一个藏在不显眼的地方，平常不会被人瞧见呢」`);
          }
        } else {
          await era.printAndWait(`「这次没有再多加新的环……${sc()}确认过了，真是太好了呢」`);
        }
      }
      // CFLAG:TARGET:348  = 1（变量语义：CFLAG 族，TARGET:348）
      kojo.穿环 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(`「哎呀，能不能请助手先回避一下呢？这种事被旁人围观，还是有点不好意思呀」`);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.穿环 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (chara(target).train.穿环状态 & P) {
          if (P == 1) {
            await era.printAndWait(`「您瞧，${sc()}的乳头戴着小环，是不是越看越迷人了呀？♪」`);
          } else if (P == 2) {
            await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「${sc()}肚脐上的小环一闪一闪的，您喜欢吗？♪」`);
          } else if (P == 4) {
            await era.printAndWait(`「${sc()}下面戴着银环，连走路都在悄悄磨着呢……真是太下流了呀♪」`);
          } else if (P == 8) {
            if (era0(`talent:${target}:121`) || era0(`talent:${target}:122`)) {
              await era.printAndWait(`「${sc()}的这里戴着小环，在灯光下闪闪发亮呢……」`);
            } else {
              await era.printAndWait(`「${sc()}阴蒂上的小环轻轻一碰就发颤，真是色情得不得了呢♪」`);
            }
          } else if (P == 16) {
            await era.printAndWait(`「嘴里的环抵着上颚，痒痒的，越含越觉得奇妙呢♪」`);
          } else if (P == 32) {
            await era.printAndWait(`「嘴唇上这枚小环，亲吻的时候可要小心别硌疼您哦♪」`);
          } else if (P == 64) {
            await era.printAndWait(`「鼻子上也添了小环呀……呵呵，只要您高兴，${sc()}一点也不介意呢♪」`);
          }
        } else {
          await era.printAndWait(`「这次没有添新花样吗？呵呵，那就先保持现在的样子吧♪」`);
        }
        // CFLAG:348  = 4（变量语义：CFLAG 族，348）
        kojo.穿环 = 4;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.穿环 <= 2 || game.kojo.口上开关 == 2)
      ) {
        if (chara(target).train.穿环状态 & P) {
          if (P == 1) {
            await era.printAndWait(`「${sc()}的乳头上戴着您送的环，每次照镜子都会心里一暖呢……」`);
          } else if (P == 2) {
            await era.printAndWait(`「肚脐上的小环亮晶晶的，${sc()}其实挺喜欢的呢……」`);
          } else if (P == 4) {
            await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「${sc()}下面这枚小环，是专属于您的秘密记号呢……」`);
          } else if (P == 8) {
            if (era0(`talent:${target}:121`) || era0(`talent:${target}:122`)) {
              await era.printAndWait(`「${sc()}这里的小环闪着细碎的光，看着就让人脸红呢……」`);
            } else {
              await era.printAndWait(`「${sc()}阴蒂上的环只要轻轻一晃就发麻……实在太羞人了……」`);
            }
          } else if (P == 16) {
            await era.printAndWait(`「嘴里含着这枚小环，总有种说不出的奇妙感觉呢……」`);
          } else if (P == 32) {
            await era.printAndWait(`「这些小环分别穿在什么地方，您肯定早就记得一清二楚了吧……」`);
          } else if (P == 64) {
            await era.printAndWait(`「藏在这里的小环，往后也只给您一个人看哦……」`);
          }
        } else {
          await era.printAndWait(`「还没穿环的空位……您心里是不是还在悄悄惦记着呀？」`);
        }
        // CFLAG:348  = 3（变量语义：CFLAG 族，348）
        kojo.穿环 = 3;
      } else if (kojo.穿环 <= 1 || game.kojo.口上开关 == 2) {
        if (chara(target).train.穿环状态 & P) {
          if (P == 1) {
            await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「乳头上的环只要被衣料蹭到，就会让${sc()}想起是您亲手穿的……」`);
          } else if (P == 2) {
            await era.printAndWait(`「肚脐上的这枚环，${sc()}每次低头换衣服都能瞧见呢」`);
          } else if (P == 4) {
            await era.printAndWait(`「下面那个环……洗澡擦身子的时候总得小心绕开才行」`);
          } else if (P == 8) {
            if (era0(`talent:${target}:121`) || era0(`talent:${target}:122`)) {
              await era.printAndWait(`「这里戴上环以后，感觉和从前完全不一样了呢……」`);
            } else {
              await era.printAndWait(`「那里多了一枚小环，不小心碰到就会酥麻一下……」`);
            }
          } else if (P == 16) {
            await era.printAndWait(`「嘴里这个小环，每次开口说话都能清清楚楚地感觉到呢」`);
          } else if (P == 32) {
            await era.printAndWait(`「舌头上的环，吃饭喝水的时候总觉得有点硌人呢」`);
          } else if (P == 64) {
            await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「好在穿在衣服遮得住的地方，外人瞧不见呢」`);
          }
        } else {
          await era.printAndWait(`「这次身上没有再多添新环……这样安安稳稳的也挺好呢」`);
        }
        // CFLAG:348  = 2（变量语义：CFLAG 族，348）
        kojo.穿环 = 2;
      }
    }
    return 0;
  }

}

// dog_kojo_13
async function dog_kojo_13(rand) {
  const { rand_n, target, sc, kojo } = bind_ctx(rand);

  if (era_flag.selectcom == 0) {
    if (kojo.爱抚 == 0) {
      if (era0(`mark:${target}:2`) >= 2) {
        await era.printAndWait(`「好吧，${sc()}明白了……居然要和这只大狗贴在一起，呜，真叫人为难呢……」`);
      } else {
        await era.printAndWait(`「呀……这、这孩子怎么突然凑过来了呀？」`);
      }
      // CFLAG:301  = 1（变量语义：CFLAG 族，301）
      kojo.爱抚 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (kojo.爱抚 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「啊，再多舔一舔也没关系哦……乖孩子，${sc()}最喜欢这样黏人的孩子了呢♪」`);
        // CFLAG:301  = 7（变量语义：CFLAG 族，301）
        kojo.爱抚 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.爱抚 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哎呀，毛茸茸的脑袋蹭在身上，还有湿热的舌头……真是奇妙又让人发软的感觉呢」`);
        // CFLAG:301  = 6（变量语义：CFLAG 族，301）
        kojo.爱抚 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.爱抚 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「湿润的鼻尖和温热的舌头一直蹭着……嗯，怎么心里痒痒的呢……」`);
        // CFLAG:301  = 5（变量语义：CFLAG 族，301）
        kojo.爱抚 = 5;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.爱抚 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「呜……${sc()}听话就是了，不会再躲开了……」`);
        // CFLAG:301  = 4（变量语义：CFLAG 族，301）
        kojo.爱抚 = 4;
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (kojo.爱抚 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……小家伙，别拱得这么急呀，慢一点好不好……」`);
        // CFLAG:301  = 3（变量语义：CFLAG 族，301）
        kojo.爱抚 = 3;
      } else if (
        era0(`mark:${target}:2`) <= 1 &&
        (kojo.爱抚 <= 1 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「呜……好重，别往${sc()}身上扑呀……」`);
        // CFLAG:301  = 2（变量语义：CFLAG 族，301）
        kojo.爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 1) {
    if (kojo.舔阴 == 0) {
      if (era0(`talent:${target}:0`) == 1) {
        await era.printAndWait(`「呀……那里真的不行呀，请别让这孩子舔那里好不好……」`);
      } else {
        await era.printAndWait(`「呜……那种地方怎么能让小家伙凑过去舔呢，太羞人了……」`);
      }
      // CFLAG:302  = 1（变量语义：CFLAG 族，302）
      kojo.舔阴 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (kojo.舔阴 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯啊……这孩子舔得又稳又卖力呢……乖，就这样继续别停哦♪」`);
        // CFLAG:302  = 6（变量语义：CFLAG 族，302）
        kojo.舔阴 = 6;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.舔阴 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「呜……温热的舌头顺着缝隙往里钻……再深一点也没关系哦……」`);
        // CFLAG:302  = 5（变量语义：CFLAG 族，302）
        kojo.舔阴 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.舔阴 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「既然是您吩咐的……那就请让这孩子慢一点舔吧……」`);
        // CFLAG:302  = 4（变量语义：CFLAG 族，302）
        kojo.舔阴 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.舔阴 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`她本想忍住不发出声音，腰肢却自己软了一下，只好红着脸悄悄别过头去。`);
        // CFLAG:302  = 3（变量语义：CFLAG 族，302）
        kojo.舔阴 = 3;
      } else if (kojo.舔阴 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「呜……好痒又好羞人，快把这孩子唤开吧……」`);
        // CFLAG:302  = 2（变量语义：CFLAG 族，302）
        kojo.舔阴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 5) {
    if (kojo.胸爱抚 == 0) {
      if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「哎呀……连胸口也要凑过来蹭吗？真是拿这孩子没办法呢……」`);
      } else {
        await era.printAndWait(`「呀……别用鼻尖一直顶着${sc()}的胸口呀……」`);
      }
      // CFLAG:TARGET:306  = 1（变量语义：CFLAG 族，TARGET:306）
      kojo.胸爱抚 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (kojo.胸爱抚 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「好啦好啦，别急着拱嘛……胸口全都让这孩子舔个够，乖哦♪」`);
        // CFLAG:306  = 6（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 6;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.胸爱抚 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……湿漉漉的舌头一圈圈舔在胸前，热烘烘的好舒服呢……」`);
        // CFLAG:306  = 5（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.胸爱抚 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${sc()}不躲就是了……只是被这样嗅来嗅去的，实在太不好意思了……」`);
        // CFLAG:306  = 4（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 4;
      } else if (
        era0(`abl:${target}:1`) >= 3 &&
        (kojo.胸爱抚 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯呜……胸口被舔得又湿又麻呢……」`);
        // CFLAG:306  = 3（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 3;
      } else if (kojo.胸爱抚 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「呜……${sc()}想抬起胳膊护着胸口，可身子却一点力气也使不上……」`);
        // CFLAG:306  = 2（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 6) {
    if (kojo.接吻 == 0 && game.train.初吻与自我口上) {
      if (era0(`talent:${target}:136`) == 1) {
        await era.printAndWait(`「好啦，把脑袋凑过来吧……乖孩子，${sc()}这就亲亲你哦♪」`);
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「唔……只是碰一下嘴唇的话，那就顺着这孩子吧……」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「呜……可以亲一下，不过可不许像咬骨头那样咬疼${sc()}哦……」`);
      } else {
        await era.printAndWait(`「呀……怎么直接舔到嘴唇上来了，呜……！」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      kojo.接吻 = 1;
      return 0;
    } else if (kojo.接吻 == 0) {
      if (era0(`talent:${target}:136`) == 1) {
        await era.printAndWait(`「哎呀，这孩子又仰起头讨亲亲啦？呵呵，好呀，来吧♪」`);
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「嗯……既然这孩子这么想要，那${sc()}就弯下腰陪它亲一会儿吧……」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「唔……请慢一点，让这孩子温柔些好不好……」`);
      } else {
        await era.printAndWait(`「呜……湿漉漉的舌头凑过来了，请别这样呀……」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      kojo.接吻 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (kojo.接吻 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「呵呵，小家伙舔得这么起劲呀……好啦好啦，这次由${sc()}回个吻吧♪」`);
        // CFLAG:307  = 6（变量语义：CFLAG 族，307）
        kojo.接吻 = 6;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.接吻 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……嘴唇被舔得湿润润的，再多亲一下也没关系哦……」`);
        // CFLAG:307  = 5（变量语义：CFLAG 族，307）
        kojo.接吻 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.接吻 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔嗯……嘴角全被这孩子蹭湿了，真拿它没办法呢……」`);
        // CFLAG:307  = 4（变量语义：CFLAG 族，307）
        kojo.接吻 = 4;
      } else if (
        era0(`abl:${target}:10`) >= 2 &&
        (kojo.接吻 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`唇齿间还留着犬只温热的湿意，她轻轻抿了抿嘴，安静地垂下眼睫。`);
        // CFLAG:307  = 3（变量语义：CFLAG 族，307）
        kojo.接吻 = 3;
      } else if (kojo.接吻 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「呜……请别让它一直往嘴里舔呀……」`);
        // CFLAG:307  = 2（变量语义：CFLAG 族，307）
        kojo.接吻 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 9) {
    if (kojo.舔肛 == 0) {
      if (era0(`talent:${target}:136`) == 1) {
        await era.printAndWait(`「哎呀，这孩子连后面都凑过来嗅了呀？呵呵，真是个贪心的小家伙呢♪」`);
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「……好吧，既然它这么喜欢舔后面，${sc()}就不出声忍着吧……」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「请、请别让这孩子舔那种地方呀，实在太难为情了……」`);
      } else {
        await era.printAndWait(`「不要呀……后面那么隐秘的地方，怎么能让狗去舔呢……」`);
      }
      // CFLAG:TARGET:310  = 1（变量语义：CFLAG 族，TARGET:310）
      kojo.舔肛 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (kojo.舔肛 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「乖孩子，别跑开呀……就这样贴着后面，继续慢慢舔吧♪」`);
        // CFLAG:310  = 6（变量语义：CFLAG 族，310）
        kojo.舔肛 = 6;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.舔肛 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯啊……粗糙又湿热的舌头一直在后面打转，烫得腰都软了呢……」`);
        // CFLAG:310  = 5（变量语义：CFLAG 族，310）
        kojo.舔肛 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.舔肛 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「呜……后面麻酥酥的，${sc()}连往旁边挪开的力气都没有了……」`);
        // CFLAG:310  = 4（变量语义：CFLAG 族，310）
        kojo.舔肛 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.舔肛 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯呜……这孩子怎么老是盯着后面不放呀……」`);
        // CFLAG:310  = 3（变量语义：CFLAG 族，310）
        kojo.舔肛 = 3;
      } else if (kojo.舔肛 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「不行了，再这样被舔下去实在受不了……${sc()}想往前躲一躲呀……」`);
        // CFLAG:310  = 2（变量语义：CFLAG 族，310）
        kojo.舔肛 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 21) {
    if (kojo.背后位 == 0) {
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:136`) == 1) {
          await era.printAndWait(`「哎呀，${sc()}的第一次居然要交给这孩子呀……呵呵，那可要温柔地好好疼爱${sc()}哦♪」`);
        } else if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「${sc()}的第一次……要和这只小家伙一起度过吗？心里跳得好快呢……」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「${sc()}的第一次……真的要交给这孩子吗？如果您希望如此，${sc()}会乖乖听话的……」`);
        } else {
          await era.printAndWait(
            `「呜……${sc()}明明还是第一次，居然要被这只大狗从后面……请别这样呀……」`,
          );
        }
      } else {
        if (era0(`talent:${target}:136`) == 1) {
          await era.printAndWait(`「好啦好啦，这孩子等得都快按捺不住了呢……来吧，${sc()}这就乖乖趴好咯♪」`);
        } else if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「哎呀，您想看${sc()}和这孩子从后面贴在一起吗？真拿您没办法呢……」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「要让这孩子从背后压上来吗……好吧，${sc()}会乖乖扶稳身子的……」`);
        } else {
          await era.printAndWait(`「要和一只大狗做这种事……哎呀，实在太让人难为情了……」`);
        }
      }
      // CFLAG:322  = 1（变量语义：CFLAG 族，322）
      kojo.背后位 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (kojo.背后位 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「被这孩子从背后牢牢压着撞进来，里面被撑得满满当当的……真是太幸福了呢♪」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「来吧，乖孩子，想怎么动就怎么动哦……${sc()}会稳稳接住你的♪」`);
        } else {
          await era.printAndWait(`「呵呵，这孩子喘着粗气贴在背上，一副急不可耐的模样呢……好可爱呀♪」`);
        }
        // CFLAG:322  = 7（变量语义：CFLAG 族，322）
        kojo.背后位 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.背后位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「您就这么喜欢看这孩子在${sc()}身后忙活的样子吗？呵呵，真是坏心眼呢」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「哎呀，这孩子撞得好用力，连${sc()}的身子都跟着一晃一晃的了呢……」`);
        } else {
          await era.printAndWait(`「滚烫的东西一下下顶在最深处……呜，这孩子比想象中还要卖力呢……」`);
        }
        // CFLAG:322  = 6（变量语义：CFLAG 族，322）
        kojo.背后位 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.背后位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「要让这孩子从背后进来吗……那请您在一旁看着${sc()}，别走开好不好……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「既然您吩咐了，${sc()}就乖乖跪好让这孩子上来吧……虽然还是很害羞呢……」`);
        } else {
          await era.printAndWait(`「被毛茸茸的前爪搭在腰侧……呜，只要您开心，${sc()}忍得住的……」`);
        }
        // CFLAG:322  = 5（变量语义：CFLAG 族，322）
        kojo.背后位 = 5;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (kojo.背后位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「要乖乖趴下来迎合这孩子对吧……好，${sc()}明白了，会配合好的……」`);
        // CFLAG:322  = 4（变量语义：CFLAG 族，322）
        kojo.背后位 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.背后位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「要和这只大狗从后面交合是吗……${sc()}知道了，不会乱动的……」`);
        // CFLAG:322  = 3（变量语义：CFLAG 族，322）
        kojo.背后位 = 3;
      } else if (kojo.背后位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「怎么能和狗做这种事呢……请别勉强${sc()}呀……」`);

        // CFLAG:322  = 2（变量语义：CFLAG 族，322）
        kojo.背后位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 27) {
    if (kojo.背后位肛交 == 0) {
      if (era0(`talent:${target}:136`) == 1) {
        await era.printAndWait(`「哎呀，这孩子连后面也想试一试吗？呵呵，那就慢慢来，别太急哦♪」`);
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「好吧……这回${sc()}不会再乱躲乱叫了，就由着它来吧……」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「呜……后面本来就紧，请让这孩子稍微慢一点进来好不好……」`);
      } else {
        await era.printAndWait(`「呀……后面真的不行呀，快让这孩子停下来！」`);
      }
      // CFLAG:TARGET:328  = 1（变量语义：CFLAG 族，TARGET:328）
      kojo.背后位肛交 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「乖孩子，别太着急乱撞呀……${sc()}自己慢慢往后贴上去迎合你哦♪」`);
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「您就在旁边歇着看吧，剩下的就交给${sc()}和这孩子慢慢来咯♪」`);
        }
        // CFLAG:328  = 7（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「嗯啊……后面被这孩子顶得又热又胀，还想要更多呢……」`);
        } else {
          await era.printAndWait(`「啊……这孩子撞得正好蹭在发痒的地方，请别让它停下来呀……」`);
        }
        // CFLAG:328  = 6（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「呜……后面撑得好紧，小家伙，能不能稍微放慢一点呀……」`);
        } else {
          await era.printAndWait(`「${sc()}不往前躲了……所以，别那么用力按着${sc()}的腰嘛……」`);
        }
        // CFLAG:328  = 5（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.背后位肛交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔嗯……后面被撑得好满，连呼吸都变得断断续续的了……」`);
        // CFLAG:328  = 4（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 4;
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`她没有再往前挪动，只是轻轻叹了口气，顺从地把腰塌了下去。`);
        // CFLAG:328  = 3（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 3;
      } else if (kojo.背后位肛交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「不要呀……用后面接住这孩子，真的太疼了！」`);
        // CFLAG:328  = 2（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 30) {
    if (kojo.手淫 == 0) {
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「哎呀，还要${sc()}亲手替这孩子揉一揉吗？呵呵，真是娇气的小家伙呢」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「好吧，既然您吩咐了，${sc()}这就慢慢帮这孩子弄……」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「${sc()}会乖乖照做的……只是您别一直笑话${sc()}哦……」`);
      } else {
        await era.printAndWait(`「呜……要握着这孩子的那里，${sc()}的手都紧张得直发抖呢……」`);
      }
      // CFLAG:TARGET:331  = 1（变量语义：CFLAG 族，TARGET:331）
      kojo.手淫 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「乖孩子，老老实实趴好哦……今天就让${sc()}用手好好疼爱你吧♪」`);
        } else {
          await era.printAndWait(`「好啦别急着拱嘛，${sc()}知道轻轻揉哪里会让你最舒坦的哦♪」`);
        }
        // CFLAG:331  = 7（变量语义：CFLAG 族，331）
        kojo.手淫 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「嗯……像这样一上一下轻轻揉着，这孩子好像很享受呢……」`);
        } else {
          await era.printAndWait(`「热烘烘的，还在手心里直跳呢……您看，${sc()}做得还可以吗？」`);
        }
        // CFLAG:331  = 6（变量语义：CFLAG 族，331）
        kojo.手淫 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (kojo.手淫 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呜……${sc()}会放轻手脚慢慢帮这孩子揉的，您别催嘛……」`);
        } else {
          await era.printAndWait(`「哎呀，${sc()}手笨得很，生怕不小心弄疼了这孩子呢……」`);
        }
        // CFLAG:331  = 5（变量语义：CFLAG 族，331）
        kojo.手淫 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……${sc()}会认认真真帮它弄舒服的，请放心吧……」`);
        // CFLAG:331  = 4（变量语义：CFLAG 族，331）
        kojo.手淫 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「呜……帮这孩子做这种事，请您别一直盯着${sc()}的手看呀……」`);
        // CFLAG:331  = 3（变量语义：CFLAG 族，331）
        kojo.手淫 = 3;
      } else if (kojo.手淫 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「${sc()}实在不太会弄这个……手都不知道该往哪儿放了……」`);
        // CFLAG:331  = 2（变量语义：CFLAG 族，331）
        kojo.手淫 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 31) {
    if (kojo.口交_奴 == 0) {
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「哎呀，还要用嘴来安抚这孩子呀？呵呵，那${sc()}就轻轻含住了哦」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「嗯……交给我吧，${sc()}会小心翼翼帮这孩子舔干净的……」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「${sc()}会照您的吩咐去含的……请先安抚住这孩子，别让它乱动哦」`);
      } else {
        await era.printAndWait(`「呜……请别按着${sc()}的头往那边凑呀，实在太吓人了……」`);
      }
      // CFLAG:TARGET:332  = 1（变量语义：CFLAG 族，TARGET:332）
      kojo.口交_奴 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (kojo.口交_奴 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「呵呵，小家伙急得直喘气呢……好啦，乖乖让${sc()}含到最里面来吧♪」`);
        // CFLAG:332  = 7（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (kojo.口交_奴 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「不用使劲按着${sc()}的脑袋哦，${sc()}自己会乖乖含到最深处的呢♪」`);
        // CFLAG:332  = 6（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 6;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.口交_奴 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……嘴里都沾满了呢，这孩子还想要${sc()}多舔一会儿吗？」`);
        // CFLAG:332  = 5（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.print(`「${sc()}乖乖含着不松口就是了……请别让它顶得太急呀……」`);
        await era.printAndWait(`「唔……嗯咕……嘴里好热呀……」`);
        // CFLAG:332  = 4（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.口交_奴 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.print(`「呜……虽然气味很重，但${sc()}会坚持做完的……」`);
        await era.printAndWait(`「小家伙乖一点，别乱晃呀，会磕疼${sc()}的……」`);
        // CFLAG:332  = 3（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 3;
      } else if (kojo.口交_奴 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「呜……这么粗热的东西凑在唇边，${sc()}怕自己紧张得咬到它呀……」`);
        // CFLAG:332  = 2（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 34) {
    if (kojo.骑乘位 == 0) {
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:136`) == 1) {
          await era.printAndWait(`「哎呀，第一次就要${sc()}自己跨到这孩子身上吗……腿都有点发软呢……」`);
        } else if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「呜……第一次做这种姿势，请您稍微扶着${sc()}一点好不好……」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「您别急……让${sc()}先稳稳呼吸，自己慢慢坐下去吧……」`);
        } else {
          await era.printAndWait(`「呜……第一次怎么能跨到这孩子身上呢，${sc()}真的做不到呀……」`);
        }
      } else {
        if (era0(`talent:${target}:136`) == 1) {
          await era.printAndWait(`「好啦，乖孩子躺着别乱动哦……${sc()}这就慢慢坐上来了♪」`);
        } else if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「哎呀，要${sc()}在上面自己动吗？好吧，${sc()}明白了……」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「让这孩子乖乖仰着就好，剩下的由${sc()}自己慢慢来吧……」`);
        } else {
          await era.printAndWait(`「呜……要跨坐上去实在太害羞了，能不能让${sc()}动作慢一点呀……」`);
        }
      }
      // CFLAG:TARGET:335  = 1（变量语义：CFLAG 族，TARGET:335）
      kojo.骑乘位 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (kojo.骑乘位 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「乖孩子，老老实实躺好哦……今天由${sc()}在上面好好伺候你♪」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「别急着乱顶嘛，快慢都由${sc()}来掌握，乖乖听话才舒服哦♪」`);
        } else {
          await era.printAndWait(`「您就安安心心在旁边看着吧，${sc()}会把这孩子照顾得服服帖帖的♪」`);
        }
        // CFLAG:335  = 7（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 7;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.骑乘位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「嗯……不用催，${sc()}自己会慢慢摆动腰肢迎合这孩子的……」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「啊……再往里坐深一点的话，顶得好扎实呀……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「您瞧，${sc()}的腰都跟着这孩子一起晃起来了呢……」`);
        } else {
          await era.printAndWait(`「哎呀，请别一直从旁边盯着${sc()}的腰看呀，怪让人脸红的……」`);
        }
        // CFLAG:335  = 6（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.骑乘位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.print(`「呜……在上面做这种羞人的动作，请您稍微别开一点视线好不好……」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「这样撑着膝盖自己动，${sc()}的腿很快就会发软撑不住的……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「像这样慢慢起落着……您看，这样还可以吗？」`);
        } else {
          await era.printAndWait(`「嗯啊……里面被顶得满满的，好热呀……」`);
        }
        // CFLAG:335  = 5（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 5;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (kojo.骑乘位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「呜……请让这孩子先别乱动，让${sc()}稍微缓一口气……」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「腿根都在轻轻打颤了，差点就坐不稳了呢……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「${sc()}会乖乖待在上面不下来的……请别生气哦……」`);
        } else {
          await era.printAndWait(`「嗯……唔，里面好胀……」`);
        }
        // CFLAG:335  = 4（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 4;
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (kojo.骑乘位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.print(`「呜……让这孩子别突然往上顶呀，吓了${sc()}一跳……」`);
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「好吧……${sc()}认输了，照您说的自己动就是了……」`);
        // CFLAG:335  = 3（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 3;
      } else if (kojo.骑乘位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「要${sc()}自己跨上去摇腰……实在太羞人了，${sc()}做不来呀……」`);
        // CFLAG:335  = 2（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 37) {
    if (kojo.肛门侍奉 == 0) {
      if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「哎呀，居然要${sc()}去舔这孩子的后面吗……真是出人意料的主意呢」`);
      } else {
        await era.printAndWait(`「呜……那种地方实在太难为情了，${sc()}怎么下得去口呀……」`);
      }
      // CFLAG:TARGET:338  = 1（变量语义：CFLAG 族，TARGET:338）
      kojo.肛门侍奉 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (kojo.肛门侍奉 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「乖孩子，别乱扭屁股哦……${sc()}这就用舌头帮忙清理干净呢♪」`);
        // CFLAG:338  = 6（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 6;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (kojo.肛门侍奉 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……像这样轻轻舔着，这孩子好像很受用呢……」`);
        // CFLAG:338  = 5（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (kojo.肛门侍奉 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.print(`「${sc()}会尽量放慢动作好好侍奉的……请别催${sc()}哦……」`);
        // CFLAG:338  = 4（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 4;
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (kojo.肛门侍奉 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「呜……实在太让人害羞了，下回能不能别再让${sc()}做这个了呀……」`);
        // CFLAG:338  = 3（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 3;
      } else if (kojo.肛门侍奉 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「不要呀……怎么能让${sc()}去舔这孩子的后面呢，求您放过${sc()}吧……」`);
        // CFLAG:338  = 2（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 43 && era0(`tequip:${target}:43`)) {
    if (kojo.眼罩 == 0) {
      if (era0(`talent:${target}:136`) == 1) {
        await era.printAndWait(`「哎呀，眼前一下子黑漆漆的了呢……只能听见这孩子凑过来的脚步声了♪」`);
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「好呀，既然您想给${sc()}戴上眼罩，那${sc()}就乖乖不摘下来哦」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「看不见了呢……您还在旁边陪着${sc()}，没有走远吧？」`);
      } else {
        await era.printAndWait(`「呜……黑漆漆的还有狗在身边转悠，请您牵着${sc()}的手好不好……」`);
      }
      // CFLAG:TARGET:344  = 1（变量语义：CFLAG 族，TARGET:344）
      kojo.眼罩 = 1;
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (kojo.眼罩 <= 9 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「呵呵，小家伙悄悄凑过来了呢……就算看不见，${sc()}也能听见它呼呼的喘气声哦♪」`);
        // CFLAG:TARGET:344  = 10（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 10;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (kojo.眼罩 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……虽然看不见，但您和这孩子的动静，${sc()}都听得清清楚楚呢」`);
        // CFLAG:TARGET:344  = 9（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 9;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 7 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「哎呀，手一伸就摸到毛茸茸的脑袋了……这孩子离得好近呀」`);
        // CFLAG:TARGET:344  = 8（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 8;
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (kojo.眼罩 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「嗯……蒙着眼睛听着这孩子在身边转来转去，倒也渐渐习惯了呢」`);
        // CFLAG:TARGET:344  = 7（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 7;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (kojo.眼罩 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「看不见周围，被这孩子一蹭就差点站不稳呢……」`);
        // CFLAG:TARGET:344  = 6（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 6;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「请稍微牵着${sc()}的手吧……不然心里实在空落落的……」`);
        // CFLAG:TARGET:344  = 5（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 5;
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (kojo.眼罩 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`她没有伸手去摘眼罩，只是安安静静地把双手叠在膝上，听着身旁细碎的脚步声。`);
        // CFLAG:TARGET:344  = 4（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 4;
      } else if (
        era0(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「呜……看不见实在太让人发慌了，能不能把眼罩摘下来呀……」`);
        // CFLAG:TARGET:344  = 3（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 3;
      } else if (kojo.眼罩 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「眼前一片漆黑，耳边全是狗的喘息声……${sc()}心里好怕呀……」`);
        // CFLAG:TARGET:344  = 2（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 43 && era0(`tequip:${target}:43`) == 0) {
    if (
      era0(`talent:${target}:136`) == 1 &&
      (kojo.肛门侍奉 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「哎呀，这就摘下来了吗？其实蒙着眼睛陪这孩子玩，还挺有意思的呢♪」`);
      // CFLAG:444  = 4（变量语义：CFLAG 族，444）
      kojo.兽奸眼罩 = 4;
    } else if (
      era0(`talent:${target}:76`) == 1 &&
      (kojo.肛门侍奉 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「摘下来了呀……总算能看清这孩子毛茸茸的脸了呢」`);
      // CFLAG:444  = 3（变量语义：CFLAG 族，444）
      kojo.兽奸眼罩 = 3;
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (kojo.肛门侍奉 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「呼……能重新看见光亮，心里踏实多了呢……」`);
      // CFLAG:444  = 2（变量语义：CFLAG 族，444）
      kojo.兽奸眼罩 = 2;
    } else if (kojo.兽奸眼罩 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「呜……刚才黑漆漆的什么也瞧不见，可真把${sc()}吓坏了……」`);
      // CFLAG:444  = 1（变量语义：CFLAG 族，444）
      kojo.兽奸眼罩 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 56) {
    if (kojo.交谈 == 0) {
      if (era0(`tequip:${target}:53`)) {
        if (era0(`talent:${target}:136`) == 1) {
          await era.printAndWait(`「哎呀，您想一边录着，一边听${sc()}说说这孩子有多乖巧吗？好呀，${sc()}全讲给您听♪」`);
        } else if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「嗯？您是在对着这边和${sc()}说话吗？呵呵，那${sc()}可得认真听好呢」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「嗯，${sc()}在好好听着呢……您有什么想说的，慢慢讲就好」`);
        } else {
          await era.printAndWait(`「呜……刚才折腾得嗓子都有点哑了，现在实在说不出什么话来……」`);
        }
      }
      // CFLAG:357  = 1（变量语义：CFLAG 族，357）
      kojo.交谈 = 1;
      return 0;
    } else {
      if (era0(`tequip:${target}:53`)) {
        if (
          era0(`talent:${target}:136`) == 1 &&
          (kojo.交谈 <= 4 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「您说吧，${sc()}都乖乖记在心里了，不会忘的哦♪」`);
          // CFLAG:357  = 5（变量语义：CFLAG 族，357）
          kojo.交谈 = 5;
        } else if (
          era0(`talent:${target}:76`) == 1 &&
          (kojo.交谈 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`她没有躲开，只把双手规规矩矩地叠在膝头，温顺地听完了每一句话。`);
          // CFLAG:357  = 4（变量语义：CFLAG 族，357）
          kojo.交谈 = 4;
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          (kojo.交谈 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「……嗯，${sc()}明白了，谢谢您愿意陪${sc()}说说话」`);
          // CFLAG:357  = 3（变量语义：CFLAG 族，357）
          kojo.交谈 = 3;
        } else if (kojo.交谈 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「刚才实在太累了……能不能让${sc()}一个人安静歇一会儿呢？」`);
          // CFLAG:357  = 2（变量语义：CFLAG 族，357）
          kojo.交谈 = 2;
        }
      }
      return 0;
    }
  }

  return 0;
}

// kojo_message_palamcng_13
// C 类加厚（2026-10-17）：9 块台词各「1 → 4 选 1」（原文为第一选 + 3 条同腔调变体，
// 本函数 112 条）；轴/等级/阈值/「首次」槽/置位语义一字未动（`_c-palamcng-verify.cjs` 钉住）。
async function kojo_message_palamcng_13(rand) {
  const { target, sc, kojo, rand_n } = bind_ctx(rand);
  const clitoris_word = (cid) =>
    era0(`talent:${cid}:122`) !== 0 ? '阴茎' : '阴核';
  void rand;
  let P = 0;
  let A = 0;

  if (era0(`tequip:${target}:45`)) {
    return 0;
  }

  if (game.train.失神) {
    return 0;
  }

  P = era0(`palam:${target}:3`) + era0(`delta:${target}:3`);
  if (P > PALAMLV[2] && kojo.首次润滑Lv2 == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      if (era_flag.selectcom == 50) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「哎呀……涂得黏糊糊的呢……」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「嗯呼呼，滑溜溜的……您这样细心抹着，${sc()}都不好意思了呢」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「哎呀哎呀……弄得这么湿润，是怕${sc()}疼吗？真是温柔呢♪」`);
        } else {
          await era.printAndWait(`「嗯呼呼，凉凉滑滑的……等会儿可要轻一点哦」`);
        }
      } else {
        if (rand_n(4) == 0) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「哎呀……好像，已经湿了呢……」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「嗯呼呼……被您这么哄着，身子自己就软下来了呢」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「真是的……才刚碰了一会儿，${sc()}就已经湿成这样了呢」`);
        } else {
          await era.printAndWait(`「哎呀哎呀……都湿透了，您可别笑话${sc()}呀」`);
        }
      }
    } else {
      if (era_flag.selectcom == 50) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「哎呀……涂得黏糊糊的，好不习惯呢……」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「请、请别抹这么多……滑溜溜的怪难受的……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「呜……凉冰冰的，弄得${sc()}身上黏糊糊的……」`);
        } else {
          await era.printAndWait(`「真是的……擦也擦不掉，怎么能这样呢……」`);
        }
      } else {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「呜……怎么回事，下面竟然自己湿了……」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「啊、不……${sc()}不是故意的，怎么会湿成这样……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「讨厌……明明不想这样的，身子却不听话了……」`);
        } else {
          await era.printAndWait(`「哎呀……别看那边，${sc()}真是羞死人了……」`);
        }
      }
    }
    // CFLAG:TARGET:221  = 1（变量语义：CFLAG 族，TARGET:221）
    kojo.首次润滑Lv2 = 1;
  }

  P = era0(`palam:${target}:5`) + era0(`delta:${target}:5`);
  if (P > PALAMLV[2] && kojo.首次欲情Lv2 == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      if (era_flag.selectcom == 51) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「哎呀……您还特地准备了这种药呀……」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「嗯呼呼，身子一下子热起来了……您还真是性急呢」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「不用这种药，${sc()}也会好好听您的话呀……真是的」`);
        } else {
          await era.printAndWait(`「哎呀哎呀……头都有点晕乎乎的了，您可得负起责任来哦♪」`);
        }
      } else {
        if (rand_n(4) == 0) {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「哈啊……还、还想要您多碰碰……」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「唔……身子里面热热的，好像有点停不下来了呢……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「哎呀……${sc()}现在的样子，一定很不像话吧……」`);
        } else {
          await era.printAndWait(`「嗯呼呼……心里痒痒的，再多抱抱${sc()}好不好？」`);
        }
      }
    } else {
      if (era_flag.selectcom == 51) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「不行……身子好热……一定是刚才那药发作了吧……」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「呜……脑子昏沉沉的……怎么会、这么想要人碰呢……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「好难受……都是这药害的，${sc()}平时绝不会这样的……」`);
        } else {
          await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「请、请别再逗${sc()}了……药效上来，已经快忍耐不住了……」`);
        }
      } else {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「呜呜……求您停下来吧……身子热得好奇怪……」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「不行……再这样下去，${sc()}真的要守不住自己了……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「哈啊……为什么浑身都在发烫……真是羞死人了……」`);
        } else {
          await era.printAndWait(`「呜……明明该拒绝的，身体却越来越软了……」`);
        }
      }
    }
    // CFLAG:222  = 1（变量语义：CFLAG 族，222）
    kojo.首次欲情Lv2 = 1;
  }

  P = era0(`palam:${target}:8`) + era0(`delta:${target}:8`);
  if (P > PALAMLV[2] && kojo.首次耻情Lv2 == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「哎呀……这样子被您盯着看，好害羞的……」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「真是的……您别一直看着${sc()}呀，脸都要烧起来了」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「嗯呼呼……就算您再怎么喜欢看，这样也太让人不好意思了呢」`);
      } else {
        await era.printAndWait(`「呜……被您看得浑身都不自在了，先移开一下视线好不好？」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「不要……请别这样盯着${sc()}看，太害羞了……」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「呜……这种样子被人瞧见，真想找个地缝钻进去……」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「请、请转过脸去吧……这样实在太难为情了……」`);
      } else {
        await era.printAndWait(`「好丢人……连耳朵都烫得受不了了……」`);
      }
    }
    // CFLAG:223  = 1（变量语义：CFLAG 族，223）
    kojo.首次耻情Lv2 = 1;
  }

  P = era0(`palam:${target}:10`) + era0(`delta:${target}:10`);
  if (P > PALAMLV[2] && kojo.首次恐怖Lv2 == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「呜……对不起，您别这样……${sc()}真的有点害怕了……」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「请、请轻一点好不好……您这样，${sc()}手脚都在发凉呢……」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「哎呀……是${sc()}哪里做得不好吗？请别吓唬${sc()}呀……」`);
      } else {
        await era.printAndWait(`「求您了……像平时那样温柔一点，好不好……」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「不要……求求你饶了${sc()}吧……」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「好可怕……请、请别再靠过来了……」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「呜呜……${sc()}什么都听你的，别这样吓人好不好……」`);
      } else {
        await era.printAndWait(`「住手……求你了，放过${sc()}这一次吧……」`);
      }
    }
    // CFLAG:224  = 1（变量语义：CFLAG 族，224）
    kojo.首次恐怖Lv2 = 1;
  }

  if (era0(`nowex:${target}:0`) > 0 && kojo.首次C绝顶 == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「啊、${clitoris_word(target)}……不行，要去了呢……！」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「哎呀……${clitoris_word(target)}麻麻的，要忍不住了……啊！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「嗯啊……您弄得太舒服了，${sc()}要去了……！」`);
      } else {
        await era.printAndWait(`「${clitoris_word(target)}……啊啊，在您面前去了，真不好意思呢……」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「啊、${clitoris_word(target)}……怎么回事，要去了……！」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「不要……${clitoris_word(target)}受不了了……呜啊！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「停下……那里太敏感了，${sc()}要撑不住了……！」`);
      } else {
        await era.printAndWait(`「呜啊……${clitoris_word(target)}竟然被弄到去了……好羞人……」`);
      }
    }
    // CFLAG:225  = 1（变量语义：CFLAG 族，225）
    kojo.首次C绝顶 = 1;
  }

  if (era0(`nowex:${target}:1`) > 0 && kojo.首次V绝顶 == 0) {
    if (era0(`talent:${target}:76`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「不行了，里面要去了……啊啊，好舒服呢♪」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「嗯啊……最深处被顶到了，${sc()}要去了……！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「哎呀哎呀……里面绞得停不下来，要去了呢……啊！」`);
      } else {
        await era.printAndWait(`「${sc()}的里面一直在发抖……再来、再多给${sc()}一点吧♪」`);
      }
    } else if (era0(`talent:${target}:85`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「里面……被您填得好满，好舒服呀……」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「啊、不行……您这样磨着里面，${sc()}要忍不住了……」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「嗯啊……肚子里又酸又暖，要跟着您一起去了呢……」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「哎呀……里面软得一塌糊涂，${sc()}要去了……！」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「不、不行……里面好奇怪，要去了……」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「呜啊……别、别再往深处顶了，要坏掉了……」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「啊……怎么会、在里面去了……好丢人……」`);
      } else {
        await era.printAndWait(`「呜呜……竟然叫得这么大声，真是没脸见人了……」`);
      }
    }
    // CFLAG:TARGET:226  = 1（变量语义：CFLAG 族，TARGET:226）
    kojo.首次V绝顶 = 1;
  }

  if (era0(`nowex:${target}:2`) > 0 && kojo.首次A绝顶 == 0) {
    if (era0(`talent:${target}:76`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「啊、啊……后面居然这么舒服，真是不得了呢♪」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「哎呀哎呀……连后面都这么敏感，${sc()}要去了呢♪」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「嗯呼呼……后面被撑开的感觉，让人上瘾了呀……」`);
      } else {
        await era.printAndWait(`「啊、不行……后面绞得好紧，要飞起来了呢♪」`);
      }
    } else if (era0(`talent:${target}:85`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「哎呀……明明是后面，怎么会这么舒服呀……」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呜……被您弄着后面去了，${sc()}都要不好意思了呢……」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「嗯啊……连那里都被您宠坏了，真是拿您没办法呢♪」`);
      } else {
        await era.printAndWait(`「后面热烘烘的……原来这种地方，也能让人这么开心呀……」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「啊、不行……后面……怎么会要去了……」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「不要……那里不是用来做这种事的……呜啊！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「用后面去了什么的……求你了，千万别告诉别人……」`);
      } else {
        await era.printAndWait(`「呜呜……屁股发麻了，已经撑不住了……！」`);
      }
    }
    // CFLAG:227  = 1（变量语义：CFLAG 族，227）
    kojo.首次A绝顶 = 1;
  }

  if (era0(`nowex:${target}:3`) > 0 && kojo.首次B绝顶 == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「啊……胸口酥酥麻麻的，要去了呢……」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「哎呀……光是被您揉着胸，${sc()}就忍不住了呢」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「嗯呼呼……您这么喜欢这里，弄得${sc()}胸口都去了呀♪」`);
      } else {
        await era.printAndWait(`「呜啊……连胸口都这么听您的话，脸都要红透了呢」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「啊、胸口……怎么会光是被摸着就去了……」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「不要……胸前麻得好厉害，已经受不了了……」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「呜……明明只是碰了上面，怎么会这样……」`);
      } else {
        await era.printAndWait(`「好羞人……连这种地方都变得这么敏感了……」`);
      }
    }
    // CFLAG:TARGET:228  = 1（变量语义：CFLAG 族，TARGET:228）
    kojo.首次B绝顶 = 1;
  }

  A = era0(`delta:${target}:11`) + era0(`delta:${target}:12`);
  if (game.train.处女丧失 == 1 && kojo.处女丧失 == 0) {
    if (game.train.主人导致处女丧失 == 1) {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (A < 500 || game.system.反抗刻印回避 == 1)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「第一次能交给主人大人……${sc()}真的很幸福呢♪」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「嗯呼呼，终于把第一次献给主人大人了……往后请多疼爱${sc()}哦♪」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「哎呀哎呀，虽然有点疼，但对象是您的话，心里反倒暖暖的呢♪」`);
        } else {
          await era.printAndWait(`「第一次给了您，${sc()}就再也没有遗憾了呢♪」`);
        }
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (A < 500 || game.system.反抗刻印回避 == 1)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「第一次是您……${sc()}心里真的很开心呢……」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「唔……稍微有点疼，不过能交给您，${sc()}觉得很安心呀」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「哎呀……终于变成您的人了呢，往后也请多多关照${sc()}哦」`);
        } else {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「一直留着的第一次……能送给您，真是太好了呢」`);
        }
      } else {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「……第一次，就这样被夺走了……」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「好疼……一直珍惜着的东西，就这么没了……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「呜……明明还想留给重要的人的……」`);
        } else {
          await era.printAndWait(`「怎么会变成这样……眼泪都止不住了……」`);
        }
      }
    } else {
      if (era0(`talent:${target}:76`) == 1) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「哎呀哎呀……第一次被别人夺走了呢，真没办法呀♪」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「嗯呼呼，虽然不是主人大人……不过这种体验也挺新鲜的呢♪」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「第一次就这么送出去了……您可别吃醋哦♪」`);
        } else {
          await era.printAndWait(`「真是粗暴的孩子呢……把${sc()}的第一次弄得乱七八糟的♪」`);
        }
      } else if (era0(`talent:${target}:85`) == 1) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「第一次……没能留给您……对不起，真的对不起……」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「明明想第一个交给您的……${sc()}真是没用呀……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「呜……好不甘心……为什么不是您呢……」`);
        } else {
          await era.printAndWait(`「对不起……没能把完完整整的自己留到最后……」`);
        }
      } else {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「第一次……竟然被这样的人夺走了……」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「好疼……怎么会落到这种地步……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「呜呜……谁来救救${sc()}……」`);
        } else {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「不要……一直守着的东西，全毁了……」`);
        }
      }
    }
    // CFLAG:TARGET:229  = 1（变量语义：CFLAG 族，TARGET:229）
    kojo.处女丧失 = 1;
  }
}

// kojo_message_syasei_13
async function kojo_message_syasei_13(rand) {
  const { rand_n, target, sc } = bind_ctx(rand);

  if (era0(`tequip:${target}:45`)) {
    return 0;
  }

  if (
    game.train.性交射精 == 1 &&
    (era0(`cflag:${target}:113`) || 0) <= 0 &&
    ![26, 27, 28, 29, 36, 90, 138, 152].includes(sc)
  ) {
    if (era0(`talent:${target}:76`) == 1) {
      if (era0(`talent:${target}:157`)) {
        await era.print(`「嗯呼呼${heart(1)}」`);
        await era.printAndWait(`「出来了好多呢，很舒服吧？${heart(3)}」`);
      } else {
        await era.print(`「嗯呼呼${heart(1)}……」`);
        await era.printAndWait(`「请再多注入一些进来吧${heart(3)}」`);
      }
    } else if (era0(`talent:${target}:85`)) {
      if (rand_n(2) == 0) {
        await era.print(`「哎呀哎呀${heart(1)}……」`);
        await era.printAndWait(`「射了这么多进来……会怀上宝宝的呀${heart(1)}」`);
      } else {
        await era.print(`「嗯呼呼${heart(1)}……」`);
        await era.printAndWait(`「请一直注入到怀上孩子为止吧${heart(1)}」`);
      }
      if (era0(`talent:${target}:157`)) {
        await era.printAndWait(`「难得有这么好的事，回去也跟那个人说说好了${heart(3)}」`);
      }
    } else {
      if (era0(`talent:${target}:157`) && rand_n(3) == 0) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「请原谅${sc()}……老公……」`);
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「对不起……老公，${sc()}没能守住……」`);
        }
      } else {
        await era.printAndWait(`「不可以射在里面的呀……」`);
      }
    }
  }
}

// kojo_message_markcng_13
async function kojo_message_markcng_13(rand) {
  const { target, sc, kojo } = bind_ctx(rand);
  void rand;

  if (era0(`tequip:${target}:45`)) {
    return 0;
  }

  if (game.system.苦痛刻印变动 == 3 && kojo.苦痛刻印Lv3 == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(`「好疼……可为什么，心里却有点暖洋洋的呢……」`);
    } else {
      await era.printAndWait(`「好疼……呜呜，请轻一点吧……」`);
    }
    // CFLAG:297  = 1（变量语义：CFLAG 族，297）
    kojo.苦痛刻印Lv3 = 1;
  }

  if (game.system.快乐刻印变动 == 3 && kojo.快乐刻印Lv3 == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(`「哎呀……${sc()}的身子，好像变得好奇怪呢……」`);
    } else {
      await era.printAndWait(`「不行……头晕乎乎的，${sc()}怎么变成这样了……」`);
    }
    // CFLAG:298  = 1（变量语义：CFLAG 族，298）
    kojo.快乐刻印Lv3 = 1;
  }

  if (game.system.屈服刻印变动 == 3 && kojo.屈服刻印Lv3 == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        `「已经撑不住了……${sc()}都听您的，求您温柔一点吧……」`,
      );
    } else {
      await era.printAndWait(
        `「已经不行了……请饶了${sc()}吧，${sc()}都听您的……」`,
      );
    }
    // CFLAG:299  = 1（变量语义：CFLAG 族，299）
    kojo.屈服刻印Lv3 = 1;
  }

  if (game.system.反抗刻印变动 == 3 && kojo.反抗刻印Lv3 == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「就算对象是您……这件事，${sc()}也实在原谅不了呢……」`);
    } else {
      await era.printAndWait(`「太过分了……这件事，${sc()}绝对不会原谅你的……」`);
    }
    // CFLAG:300  = 1（变量语义：CFLAG 族，300）
    kojo.反抗刻印Lv3 = 1;
  }
}

// self_kojo_k13
//
// == 加厚记录（B 类 · self_kojo）==
//
// 改前 35 条（每支恰一句台词，播到第二次就一模一样）。本轮按**同处多变体**
// 加厚：每支改成**变体池**，`rand_n(N) == 0` 链（与正文 `:802`、`:866`
// 等处同一写法，各条等概率），**原句一律留在池内第 1 位、一字未改**；
// 另补两支原本缺失的状态（13 育儿室 / 14 亲离，见下）。
//
// 语感基准 = 本文件正文（与 `kojo-k13-thicken.js` 文件头「语感」一节同源）：
//   - 高声慢语 + 毒舌 + 淫乱；「呵呵」是她的笑法、「♪」按档分配
//     （冷场少、动情/淫乱多）、「垃圾／没水准」当面就用；
//   - 称玩家：爱慕/淫乱/屈服刻印 Lv3 起「您」，另有「主人」「魔王大人」；
//     冷场多**不称呼**（正文冷场本来就少提对方），要提时用「你」——见 Q==1 支。
//   - 自称照正文写「我」（`cstr:60` 缺省值）；
//   - **不写畏缩词**（正文「缩」0、「别开脸」0）—— 独处时也是嘴上不饶人，
//     最多自嘲一句，不写发抖求饶；
//   - 心形本层**未用**：独白句里她连「♪」都吝着用，加心形反而失真；
//     真要加，用 `heart(1)`（= ♡ U+2661，与正文 `heart()` 同一个字，
//     字面 ❤/♥ 在正文里 0 处 —— 别直接敲字符）；
//   - 旁白不进本函数（正文这一函数本来也全是台词）。
//
// 状态分支（TFLAG:13 事件码，`event-aftertrain.js` / `event-pregnancy.js` /
// `chara-pregnancy.js` / `sale.js` / `event-nextday.js` 各方分派）：
//   1 调教后自慰 / 2 百合PLAY / 3 朝口交 / 4 调教后性交 / 5 夜袭 / 6 卖却 /
//   9 收拾 / 10 闭门 / 11 妊娠发觉 / 12 生产 / **13 育儿室（新增）** /
//   **14 亲离（新增）** / 999 死亡 / 998 寿命。
//
// ⚠ 分支顺序、阈值、`kojo.*` 置位语义全部保持原样；新增两支只占 13/14 两个
// **原本没人写的空号**（grep 全库确认：k13 此前无 `== 13` / `== 14`），
// 置位槽用门面里**已声明、本份从未写过**的 `cflag:273`（育儿室）/
// `cflag:274`（亲离）—— 与 K5/K8 同一对槽，逐角色隔离，不撞任何共享槽。
async function self_kojo_k13(rand) {
  const { rand_n, target, kojo } = bind_ctx(rand);

  const Q = peek_aftertrain_q();
  const S = peek_aftertrain_s();
  void S;

  if (game.train.初吻与自我口上 == 1) {
    if (era0(`talent:${target}:9`) == 1) {
      // 处女：只被摸过、没做到最后 —— 毒舌掩住那点失望
      if (rand_n(5) == 0) {
        await era.printAndWait('「……呼。真是的，心里还静不下来呢。」');
      } else if (rand_n(4) == 0) {
        await era.printAndWait('「哎呀……只是被碰了那么几下，怎么就睡不着了呢。」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「指尖还热热的……我怎么变得这么贪心了呀。」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「明明还没做到最后，身子却自己软成这样……真拿自己没办法呢。」');
      } else {
        await era.printAndWait('「一个人待在屋子里，反倒更想念方才的安抚了呢。」');
      }
    } else if (Q == 1) {
      // 想着助手（女性）自慰过 —— 这一支必不带爱慕
      if (rand_n(5) == 0) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「哎呀……又湿了呢。明明没人在身边，怎么还这样呀。」`);
      } else if (rand_n(4) == 0) {
        await era.printAndWait('「她碰过的地方还热烘烘的……真是让人静不下心来呢。」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「明明是同为女孩子，我怎么老想着她温柔的手呀……」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「被那个孩子哄成这样……要是让她知道了，肯定要笑话我吧。」');
      } else {
        await era.printAndWait('「她凑近时软软的嗓音……现在想起来，心口还是痒痒的呢。」');
      }
    } else if (Q == 2) {
      // 妄想着与野狗交配 —— 自己都被自己恶心到
      if (rand_n(5) == 0) {
        await era.printAndWait('「……哎呀，我怎么会想到那种事，可千万不能被人察觉呢。」');
      } else if (rand_n(4) == 0) {
        await era.printAndWait('「真是的……脑子里怎么会浮现出那种画面呀，快静一静吧。」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呜……连自己都觉得害臊，怎么会拿那种东西慰藉自己呢。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「真是太不像话了……深呼吸，慢慢把这些乱七八糟的念头忘掉吧。」');
      } else {
        await era.printAndWait('「不可以再想了哦……再这样下去，真的会坏掉的。」');
      }
    } else {
      if (
        era0(`talent:${target}:76`) &&
        (kojo.调教后自慰 < 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(6) == 0) {
          await era.printAndWait('「主人大人的手……好像还留在身上呢♪」');
        } else if (rand_n(5) == 0) {
          await era.printAndWait('「哎呀哎呀……您才刚走，我就又想您了呢♪」');
        } else if (rand_n(4) == 0) {
          await era.printAndWait('「被褥里还留着您的味道呢……嗯呼呼，真让人安心呀♪」');
        } else if (rand_n(3) == 0) {
          await era.printAndWait('「要是您能再多留一会儿就好了……不过，您一定也有忙不完的事吧。」');
        } else if (rand_n(2) == 0) {
          await era.printAndWait('「手指停不下来了呢……都是您把人家宠坏了呀♪」');
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「嗯呼呼……一边想着您，一边自己安慰自己，也别有一番滋味呢♪」`);
        }
        // CFLAG:261  = 4（变量语义：CFLAG 族，261）
        kojo.调教后自慰 = 4;
      } else if (
        era0(`talent:${target}:85`) &&
        (kojo.调教后自慰 < 3 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(6) == 0) {
          await era.printAndWait('「好想……再让您多抱一会儿呀……」');
        } else if (rand_n(5) == 0) {
          await era.printAndWait('「您一走，屋子里一下子就冷清下来了呢。」');
        } else if (rand_n(4) == 0) {
          await era.printAndWait('「刚才是不是忘了跟您说一声辛苦了……下次一定要记得呢。」');
        } else if (rand_n(3) == 0) {
          await era.printAndWait('「明天……您还会抽空来看看我吧。」');
        } else if (rand_n(2) == 0) {
          await era.printAndWait('「一个人的时候，才敢这么放纵地想着您呢……真是的。」');
        } else {
          await era.printAndWait('「下一次，要是能多陪我待一会儿就好了呢♪」');
        }
        // CFLAG:261  = 3（变量语义：CFLAG 族，261）
        kojo.调教后自慰 = 3;
      } else if (
        era0(`abl:${target}:31`) >= 3 &&
        (kojo.调教后自慰 < 2 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(5) == 0) {
          await era.printAndWait('「……还不够呢，身子还是空落落的。」');
        } else if (rand_n(4) == 0) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「哎呀……自己的手指，怎么越来越知道该按哪里了呢。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait('「总是这样自己偷偷舒服……以后可怎么办才好呀。」');
        } else if (rand_n(2) == 0) {
          await era.printAndWait('「反正屋里没人……就再纵容自己一小会儿吧。」');
        } else {
          await era.printAndWait('「呼……明明已经做过一次了，怎么还是不满足呢。」');
        }
        // CFLAG:261  = 2（变量语义：CFLAG 族，261）
        kojo.调教后自慰 = 2;
      } else if (kojo.调教后自慰 < 1 || game.kojo.口上开关 == 2) {
        if (rand_n(5) == 0) {
          await era.printAndWait('「……手怎么停不下来呀。」');
        } else if (rand_n(4) == 0) {
          await era.printAndWait('「只是轻轻碰了一下而已……为什么身子就这么烫呢。」');
        } else if (rand_n(3) == 0) {
          await era.printAndWait('「这副样子要是被人撞见……哎呀，光想想就脸红了。」');
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「我平时明明不是这样的……今天是怎么了呢。」`);
        } else {
          await era.printAndWait('「就这一次……平复下来就赶紧睡吧。」');
        }
        // CFLAG:261  = 1（变量语义：CFLAG 族，261）
        kojo.调教后自慰 = 1;
      }
    }
  }

  if (game.train.初吻与自我口上 == 2) {
    if (
      era0(`talent:${target}:76`) &&
      (kojo.百合PLAY < 5 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(5) == 0) {
        await era.printAndWait('「哎呀，那孩子累得睡着了呢……帮她盖好被子吧。」');
      } else if (rand_n(4) == 0) {
        await era.printAndWait('「嗯呼呼，女孩子之间软软的拥抱，原来这么舒服呢♪」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「那孩子侍奉起来真卖力呀，软乎乎的让人舍不得松手呢♪」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「……还有点意犹未尽呢，等她醒了再抱抱她好不好呀♪」');
      } else {
        await era.printAndWait('「下次换我来好好疼爱她吧，嗯呼呼♪」');
      }
      // CFLAG:262  = 5（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 5;
    } else if (
      era0(`talent:${target}:85`) &&
      (kojo.百合PLAY < 4 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(4) == 0) {
        await era.printAndWait('「她的动作很轻柔……不过，我还是更习惯您的手呢。」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「……对不起呀，刚才闭上眼睛的时候，心里想的其实是您呢。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「和女孩子亲近着，脑子里却全是您的影子……真是拿自己没办法呢。」');
      } else {
        await era.printAndWait('「您要是在旁边看着，我肯定会害羞得动不了吧。」');
      }
      // CFLAG:262  = 4（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 4;
    } else if (
      era0(`abl:${target}:33`) >= 3 &&
      (kojo.百合PLAY < 3 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(4) == 0) {
        await era.printAndWait('「原来和女孩子互相依偎，是这么安心的感觉呀。」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「哎呀……腰还软软的，都快站不起来了呢。」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「那孩子比我想的还要细心呢，弄得我都招架不住了。」');
      } else {
        await era.printAndWait('「下次要是她还想撒娇的话……我也好好回抱她吧。」');
      }
      // CFLAG:262  = 3（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 3;
    } else if (
      era0(`abl:${target}:22`) >= 3 &&
      (kojo.百合PLAY < 2 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「……身子还暖烘烘的，真是不可思议呢。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「被女孩子的手哄成这样……说出去怪不好意思的。」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「她轻轻吻过的地方，现在还留着麻酥酥的感觉呢。」');
      } else {
        await era.printAndWait('「真是的，那孩子也太会粘人了……不过也不算讨厌就是了。」');
      }
      // CFLAG:262  = 2（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 2;
    } else if (kojo.百合PLAY < 1 || game.kojo.口上开关 == 2) {
      if (rand_n(4) == 0) {
        await era.printAndWait('「……明明怪难为情的，心里却莫名有点在意呢。」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「两个女孩子还能这样亲近……以前真是想都没想过呀。」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「这种事，偶尔一次也就罢了……大概吧。」');
      } else {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「哎呀……脸还是烫的，我得先去洗把冷水脸才行。」`);
      }
      // CFLAG:262  = 1（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 1;
    }
  }

  if (game.train.初吻与自我口上 == 3) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (kojo.朝口交 < 3 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(5) == 0) {
        await era.printAndWait('「嗯呼呼……早上好呀，睡得还安稳吗？」');
      } else if (rand_n(4) == 0) {
        await era.printAndWait('「一大早就这么精神呢，您可真是有活力呀♪」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「喉咙里还留着您的味道呢……嗯呼呼，这就去给您沏茶吧♪」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「时间还早呢，要是您还没尽兴，再侍奉一次也可以哦♪」');
      } else {
        await era.printAndWait('「哎呀，您别那么盯着我看呀，帮您舒缓一下也是应该的呢♪」');
      }
      // CFLAG:263  = 3（变量语义：CFLAG 族，263）
      kojo.朝口交 = 3;
    } else if (
      era0(`talent:${target}:85`) &&
      (kojo.朝口交 < 3 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(4) == 0) {
        await era.printAndWait('「您的东西……我已经仔细收拾干净了哦。」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「看您睡得那么香，我实在舍不得吵醒您呢。」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「早上好呀……看您精神这么好，我也放心了呢。」`);
      } else {
        await era.printAndWait('「一大早就这么黏人，真是拿您没办法呢。」');
      }
      // CFLAG:263  = 3（变量语义：CFLAG 族，263）
      kojo.朝口交 = 3;
    } else if (
      era0(`abl:${target}:16`) >= 5 &&
      (kojo.朝口交 < 2 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(4) == 0) {
        await era.printAndWait('「……嘴里的味道，好像还散不掉呢。」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「漱过口了也还是有点涩……真是的，下次轻一点呀。」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「不知不觉间，连早上用嘴侍奉都习惯下来了呢。」');
      } else {
        await era.printAndWait('「……先喝杯温水润润嗓子吧。」');
      }
      // CFLAG:263  = 2（变量语义：CFLAG 族，263）
      kojo.朝口交 = 2;
    } else if (kojo.朝口交 < 1 || game.kojo.口上开关 == 2) {
      if (rand_n(4) == 0) {
        await era.printAndWait('「早上好……我去端盆温水来，您先洗把脸吧。」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「天亮了呢……刚才的事，就当是早起的迷糊吧。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「我先起身收拾了，您要是还困就再多睡一会儿吧。」');
      } else {
        await era.printAndWait('「哎呀，一大早就做这种事，真是太让人难为情了……」');
      }
      // CFLAG:263  = 1（变量语义：CFLAG 族，263）
      kojo.朝口交 = 1;
    }
  }

  if (game.train.初吻与自我口上 == 4) {
    if (
      era0(`abl:${target}:2`) >= 4 &&
      (kojo.调教后性交 < 2 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(8) == 0) {
        await era.printAndWait('「哎呀……刚才好像叫得太大声了，真不好意思呢。」');
      } else if (rand_n(7) == 0) {
        await era.printAndWait('「您可真是有精神呢，陪着您折腾到现在，我都快散架啦。」');
      } else if (rand_n(6) == 0) {
        await era.printAndWait('「……腰软得都快抬不起来了，待会儿还得歇一歇才行呢。」');
      } else if (rand_n(5) == 0) {
        await era.printAndWait('「里面还暖融融的……您的东西，还满满地留在里面呢♪」');
      } else if (rand_n(4) == 0) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「发出那么娇羞的声音……您可不许笑话我哦。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「和您在一起，一次比一次更让人沉迷呢……真是的。」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「……刚才那样实在太舒服了，脑子都变得空白了呢。」');
      } else {
        await era.printAndWait('「哎呀，都数不清刚才去了几次了……真是拿您没办法呢。」');
      }
      // CFLAG:264  = 2（变量语义：CFLAG 族，264）
      kojo.调教后性交 = 2;
    } else if (kojo.调教后性交 < 1 || game.kojo.口上开关 == 2) {
      if (rand_n(8) == 0) {
        await era.printAndWait('「您……有空的时候，还会再来看我吧。」');
      } else if (rand_n(7) == 0) {
        await era.printAndWait('「陪您做完这一场，屋子里总算暖和了些呢。」');
      } else if (rand_n(6) == 0) {
        await era.printAndWait('「……身上沾了好多您的味道，得去好好洗一洗才行。」');
      } else if (rand_n(5) == 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「下一次，稍微慢一点好不好呀。」`);
      } else if (rand_n(4) == 0) {
        await era.printAndWait('「这边由我来收拾就好，您累了就早些回去歇息吧。」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「……原来被这样拥抱着，是这种感觉呀。」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「被单都弄湿了呢……明天一早得拿去洗晒才行。」');
      } else {
        await era.printAndWait('「夜深了，您也早点安歇吧。」');
      }
      // CFLAG:264  = 1（变量语义：CFLAG 族，264）
      kojo.调教后性交 = 1;
    }
  }

  if (game.train.初吻与自我口上 == 5) {
    if (kojo.夜袭 < 1 || game.kojo.口上开关 == 2) {
      if (rand_n(10) == 0) {
        await era.printAndWait('「……今晚有些睡不着，去看看您吧。」');
      } else if (rand_n(9) == 0) {
        await era.printAndWait('「不知道您歇下了没有……门若是没锁，就悄悄进去吧。」');
      } else if (rand_n(8) == 0) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「今晚不想一个人守着空被窝呢……去您那边讨个拥抱吧。」`);
      } else if (rand_n(7) == 0) {
        await era.printAndWait('「……您的床那么宽，分我一个小角落，应该不碍事吧。」');
      } else if (rand_n(6) == 0) {
        await era.printAndWait('「要是您已经睡着了，我就悄悄在旁边陪您一会儿吧♪」');
      } else if (rand_n(5) == 0) {
        await era.printAndWait('「哎呀，主动往您屋里跑什么的……我真是越来越粘人了呢。」');
      } else if (rand_n(4) == 0) {
        await era.printAndWait('「……只待一小会儿，确认您睡得安稳就回来。」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「走廊里的路我都记熟了，轻手轻脚的，不会吵醒别人。」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「万一在路上撞见别人……就说去给您送杯热茶吧，嗯呼呼。」');
      } else {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「这就过去找您了哦……不知道您还在不在等我呢。」`);
      }
      // CFLAG:265  = 1（变量语义：CFLAG 族，265）
      kojo.夜袭 = 1;
    }
  }

  if (game.train.初吻与自我口上 == 6) {
    if (era0(`talent:${target}:85`) && era0(`mark:${target}:3`) < 3) {
      if (rand_n(5) == 0) {
        await era.printAndWait('「今后我不在身边了……请您一定要好好保重身体呀。」');
      } else if (rand_n(4) == 0) {
        await era.printAndWait('「天凉了记得多保暖，也别总忙到深夜不吃饭哦。」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「哎呀……都要走了，还忍不住啰嗦这么多，真是的。」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「最后一次了……让我再好好记住您的样子吧。」');
      } else {
        await era.printAndWait('「谢谢您这段日子的照顾……我走了哦。」');
      }
    } else if (era0(`mark:${target}:3`) == 3) {
      if (rand_n(5) == 0) {
        await era.printAndWait('「……这段日子发生的一切，我一辈子都不会忘记的。」');
      } else if (rand_n(4) == 0) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「留在这副身子上的印记，怕是走到哪儿都洗不掉了呢。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「您加诸在我身上的种种，我都记在心里了。」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「……以后，大概再也不会有相见的日子了吧。」');
      } else {
        await era.printAndWait('「总算到头了……这样也好。」');
      }
    } else if (era0(`talent:${target}:76`)) {
      if (rand_n(5) == 0) {
        await era.printAndWait('「哎呀，要把我送去别人家了吗……您安排的，我都听您的呢。」');
      } else if (rand_n(4) == 0) {
        await era.printAndWait('「嗯呼呼，卖了个好价钱的话，也算帮上您的忙了呢♪」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「新主人要是像您一样会疼人就好了呢♪」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「哎呀呀……真有点舍不得这里呢，有空记得来看看我哦。」`);
      } else {
        await era.printAndWait('「……既然您决定了，那我就乖乖听话吧。」');
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait('「那么……我就先告辞了。」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「缘分就到这儿了呢……也好。」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「不必远送，我自己跟他们走就是了。」');
      } else {
        await era.printAndWait('「……不知道下一个地方，会不会好过一点呢。」');
      }
    }
    if (era0(`talent:${target}:122`) != 1) {
      await sell_maturo_k0(target, { rand }); // CALL SELL_MATURO_K0
    }
  }

  if (game.train.初吻与自我口上 == 9) {
    era.drawLine();
    if (rand_n(6) == 0) {
      await era.printAndWait('「……这里由我来收拾就好，您先回房歇息吧。」');
    } else if (rand_n(5) == 0) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「哎呀，弄得这么乱，我来慢慢理整齐吧。」`);
    } else if (rand_n(4) == 0) {
      await era.printAndWait('「您别站着沾了灰，快去洗把热水脸吧。」');
    } else if (rand_n(3) == 0) {
      await era.printAndWait('「床单也该换套干净的了……顺便开窗透透气吧。」');
    } else if (rand_n(2) == 0) {
      await era.printAndWait('「下次记得先垫条软巾呢，这样收拾起来也省心些。」');
    } else {
      await era.printAndWait('「……我很快就能理好，您先去睡吧。」');
    }
    era.drawLine();
  }

  if (game.train.初吻与自我口上 == 10) {
    era.drawLine();
    if (rand_n(6) == 0) {
      await era.printAndWait('「门已经好好插上了……今天就早些歇下吧。」');
    } else if (rand_n(5) == 0) {
      await era.printAndWait('「夜深了，大家都该好好休息了呢。」');
    } else if (rand_n(4) == 0) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……呼，总算能安安静静地喘口气了。」`);
    } else if (rand_n(3) == 0) {
      await era.printAndWait('「今晚就不见客了，我想一个人静静待一会儿。」');
    } else if (rand_n(2) == 0) {
      await era.printAndWait('「泡杯热茶，好好养养精神吧。」');
    } else {
      await era.printAndWait('「有什么事都留到明天再说吧，今天真的累了呢。」');
    }
    era.drawLine();
  }

  if (game.train.初吻与自我口上 == 11) {
    if (kojo.妊娠发觉 >= 1) {
      return 0;
    }

    if (era0(`talent:${target}:9`) == 1) {
      if (rand_n(5) == 0) {
        await era.printAndWait('「肚子里……竟然孕育了一个小生命呢。既然来了，我就会好好护着他的。」');
      } else if (rand_n(4) == 0) {
        await era.printAndWait('「哎呀……没想到事情会变成这样，可摸着肚子，心里反倒静下来了。」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「真是不可思议呢……往后我就不是一个人了呀。」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「……放心吧，不管外面怎么样，我都会保护好这孩子的。」`);
      } else {
        await era.printAndWait('「就算只有我一个人，也会把这孩子平平安安生下来的。」');
      }
    } else if (
      era0(`talent:${target}:85`) &&
      chara(target).event.妊娠相手 == 1
    ) {
      if (rand_n(5) == 0) {
        await era.printAndWait('「魔王大人……请您轻轻把手放这里，我们的孩子在里面呢。」');
      } else if (rand_n(4) == 0) {
        await era.printAndWait('「嗯呼呼……怀上您的骨肉了呢，您高兴吗？」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「能为您生下孩子，我心里觉得好踏实、好幸福呀。」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「哎呀，我现在得开始多注意饮食和作息了呢，不能让宝宝受委屈呀。」');
      } else {
        await era.printAndWait('「您听见了吗？我觉得这孩子以后一定很像您呢♪」');
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「……哎呀，没想到真的怀上了呢。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「呼……孩子是无辜的，既然来了，就好好照顾他吧。」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「……不管将来会怎样，眼下还是先把身子养好要紧。」');
      } else {
        await era.printAndWait('「没关系的……深呼吸，我一定能撑过去的。」');
      }
    }
    // CFLAG:271  = 1（变量语义：CFLAG 族，271）
    kojo.妊娠发觉 = 1;
  }

  if (game.train.初吻与自我口上 == 12) {
    if (kojo.生产 >= 1) {
      return 0;
    }

    if (era0(`talent:${target}:9`) == 1) {
      if (rand_n(5) == 0) {
        await era.printAndWait('「……平安生下来了呢。好小、好软的一个孩子呀。」');
      } else if (rand_n(4) == 0) {
        await era.printAndWait('「呼……方才真是疼得要命，可听见这声啼哭，什么苦都值了呢。」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「来，别怕……以后有我陪着你呢。」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「……这孩子眉眼生得真俊呢，以后一定是个好孩子。」`);
      } else {
        await era.printAndWait('「好累呀……不过看到他平平安安的，心里就踏实了。」');
      }
    } else if (
      era0(`talent:${target}:85`) &&
      chara(target).event.妊娠相手 == 1
    ) {
      if (rand_n(5) == 0) {
        await era.printAndWait('「您快来看一眼……这是我们两个人的孩子呢。」');
      } else if (rand_n(4) == 0) {
        await era.printAndWait('「魔王大人……要不要抱抱他？来，手托稳小脖子哦。」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「我平安把孩子生下来了呢……往后我们一家人要好好过日子呀。」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「您看，哭得多精神呀……嗯呼呼，真可爱呢♪」');
      } else {
        await era.printAndWait('「这孩子的名字，就请您来取一个好听的吧。」');
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait('「平安生下来了……名字的事，就请您定夺吧。」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「……母子平安就好。请让我稍微歇一会儿吧。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「总算平平安安撑过来了……这孩子哭声真响亮呢。」');
      } else {
        await era.printAndWait('「……浑身都没力气了，等我睡醒了再好好抱抱他吧。」');
      }
    }
    // CFLAG:272  = 1（变量语义：CFLAG 族，272）
    kojo.生产 = 1;
  }

  // 育儿室：TFLAG:13 = 13（`event-pregnancy.js:485` 的育儿调用点）
  // 本份原先**没有这一支** —— 那一支原来会把事件码吞掉、一句不出。
  // 形状照 K5/K8 的同名支（`talent:153` 妊娠中 / `talent:154` 育儿中），
  // 置位槽 `cflag:273` 与它们同一对、本份从未写过（`_slot-registry.cjs` 逐号核过）。
  if (game.train.初吻与自我口上 == 13) {
    if (era0(`talent:${target}:85`) || era0(`talent:${target}:76`)) {
      if (era0(`talent:${target}:153`)) {
        // 妊娠中
        if (rand_n(4) == 0) {
          await era.printAndWait('「哎呀，快到日子了呢……这孩子刚才又轻轻踢我啦。」');
        } else if (rand_n(3) == 0) {
          await era.printAndWait('「魔王大人，您来摸摸看呀，小家伙可活泼了呢。」');
        } else if (rand_n(2) == 0) {
          await era.printAndWait('「肚子越来越圆了，行动都变得慢吞吞的了呢♪」');
        } else {
          await era.printAndWait('「闲下来时摸着肚子跟他说说话，时间过得真快呀。」');
        }
      } else if (era0(`talent:${target}:154`)) {
        // 育儿中
        if (rand_n(4) == 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「嘘，稍微小声一点哦……小家伙才刚睡着呢。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait('「您特地来看孩子了吗？嗯呼呼，他刚喝完奶，睡得正香呢。」');
        } else if (rand_n(2) == 0) {
          await era.printAndWait('「要抱一会儿吗？别紧张呀，像这样轻轻托着就好。」');
        } else {
          await era.printAndWait('「这孩子攥着我手指的劲儿可大了，真精神呢♪」');
        }
      } else {
        if (rand_n(3) == 0) {
          await era.printAndWait('「屋子里多了个小家伙，一下子就热闹起来了呢。」');
        } else if (rand_n(2) == 0) {
          await era.printAndWait('「昨晚哄他哄到后半夜，虽然困，心里却甜滋滋的。」');
        } else {
          await era.printAndWait('「看着他一天天长大，就觉得什么辛苦都算不上什么呢。」');
        }
      }
    }
    // CFLAG:273  = 1（变量语义：CFLAG 族，273）
    kojo.育儿室 = 1;
  }

  // 亲离：TFLAG:13 = 14（`chara-pregnancy.js:758` 的孩子离巢调用点）
  // 同上，本份原先没有这一支。置位槽 `cflag:274`，K5/K8 同一对、本份从未写过。
  if (game.train.初吻与自我口上 == 14) {
    if (era0(`talent:${target}:85`)) {
      if (rand_n(5) == 0) {
        await era.printAndWait('「已经走远了呢……真是个有主见的孩子呀。」');
      } else if (rand_n(4) == 0) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「魔王大人，您看那孩子走得多稳当，已经能独当一面了呢。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「我没事的，别担心……孩子长大了，总要出去闯一闯的。」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「……屋子里一下子安静了这么多，还真有点不习惯呢。」');
      } else {
        await era.printAndWait('「嗯呼呼，那孩子一定会过得很好的，我们就在家里等他的好消息吧♪」');
      }
    } else if (era0(`talent:${target}:76`)) {
      if (rand_n(4) == 0) {
        await era.printAndWait('「哎呀，孩子总算独立出门了呢……家里一下子清净不少呀。」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「嗯呼呼，雏鸟长硬了翅膀总要飞的，往后我又能专心陪着您了呢♪」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「我们的孩子这么机灵，走到哪儿都不会吃亏的。」');
      } else {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「空出来的房间，以后就拿来给您和我独处吧，嗯呼呼♪」`);
      }
    } else {
      if (rand_n(3) == 0) {
        await era.printAndWait('「已经走了呢……愿他一路顺风吧。」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「……在外面要照顾好自己呀，孩子。」');
      } else {
        await era.printAndWait('「看着他背影消失在路口，心里又酸又暖呢。」');
      }
    }
    // CFLAG:274  = 1（变量语义：CFLAG 族，274）
    kojo.亲离 = 1;
  }

  if (game.train.初吻与自我口上 == 999) {
    if (era0(`talent:${target}:85`)) {
      if (rand_n(6) == 0) {
        await era.printAndWait('「魔王大人……最后还能待在您身边，真是太好了呢。」');
      } else if (rand_n(5) == 0) {
        await era.printAndWait('「哎呀，您别皱着眉头呀……笑一笑好不好？」');
      } else if (rand_n(4) == 0) {
        await era.printAndWait('「……能陪您走过这一程，我心里已经很知足了呢。」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「您的手……再让我握一会儿吧，真暖和呀。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「这一辈子能遇上您，真是赚到了呢♪」');
      } else {
        await era.printAndWait('「……谢谢您一直以来的照拂。往后，您也要好好保重哦。」');
      }
    } else {
      if (rand_n(6) == 0) {
        await era.printAndWait('「……走到这里，也差不多该歇歇了呢。」');
      } else if (rand_n(5) == 0) {
        await era.printAndWait('「呼……总算不用再觉得累了呀。」');
      } else if (rand_n(4) == 0) {
        await era.printAndWait('「您别看着我了……临走前，总想留个好看点的印象呢。」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「哎呀……眼皮好沉，好像要睡过去了呢。」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「这一生跌跌撞撞的，也总算走到尽头了呀。」');
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……不怪谁了。就这样安安静静地睡吧。」`);
      }
    }
  }

  if (game.train.初吻与自我口上 == 998) {
    if (era0(`talent:${target}:85`)) {
      if (rand_n(5) == 0) {
        await era.printAndWait('「……还有好多体己话没跟您说完呢，我可得好好等着您回来呀。」');
      } else if (rand_n(4) == 0) {
        await era.printAndWait('「我还没陪够您呢……所以，一定会好好撑下去的。」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「您不在的时候，我会乖乖养好身子的，您别挂心。」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait('「……早点回来哦，我一直在家等您呢。」');
      } else {
        await era.printAndWait('「等您回来了，可得好好听我撒一回娇呢♪」');
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait('「……剩下的话，就留到下次见面再说吧。」');
      } else if (rand_n(3) == 0) {
        await era.printAndWait('「呼……看来还没到彻底歇下的时候呢。」');
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……话到嘴边，还是先咽回去吧，免得添乱。」`);
      } else {
        await era.printAndWait('「没关系的，我还能再多撑一阵子呢。」');
      }
    }
  }

  // TFLAG:13  = 0（变量语义：TFLAG 族，13）
  game.train.初吻与自我口上 = 0;

  return 0;
}

// dungeon_ryouzyoku_k13
async function dungeon_ryouzyoku_k13(rand) {
  const { target, sc } = bind_ctx(rand);

  void rand;

  if (era0(`talent:${target}:0`) == 1) {
    await era.printAndWait(`「怎么会这样……${sc()}的第一次，难道要在这里……」`);

    if (era0(`talent:${target}:21`) == 1 || era0(`talent:${target}:22`) == 1) {
      await era.printAndWait(`她垂下眼帘，没有求饶，只轻轻抿紧了双唇。`);

      return 0;
    } else if (
      era0(`talent:${target}:17`) == 1 ||
      era0(`talent:${target}:31`) == 1 ||
      era0(`talent:${target}:36`) == 1
    ) {
      await era.printAndWait(
        `「那个……性命只有一次，你们要是想的话，${sc()}的身子就随你们用吧……」`,
      );

      if (era0(`talent:${target}:106`) == 1 || era0(`exp:${target}:1`) > 0) {
        await era.printAndWait(
          `「是、是的，后面也可以……就算要用${sc()}的屁股，也没关系的……」`,
        );
      }

      if (era0(`exp:${target}:22`) > 0) {
        await era.printAndWait(`「用嘴来侍奉也可以的……只要饶${sc()}一命就好……」`);
      }
    } else if (
      era0(`talent:${target}:11`) == 1 ||
      era0(`talent:${target}:12`) == 1 ||
      era0(`talent:${target}:15`) == 1 ||
      era0(`talent:${target}:30`) == 1 ||
      era0(`talent:${target}:34`) == 1
    ) {
      await era.printAndWait(
        `${maybe_opener('shoulder', target, 0.15)}「就算你们糟蹋了${sc()}的身子，${sc()}的心也绝不会向你们屈服的！」`,
      );
    } else if (
      era0(`talent:${target}:10`) == 1 ||
      era0(`talent:${target}:26`) == 1
    ) {
      await era.printAndWait(`「住手……别碰${sc()}，滚开啊……」`);
    } else {
      await era.printAndWait(`「早知道会落到这步田地……就不该贸然闯进来的……」`);
    }
  } else {
    await era.printAndWait(`「求、求求你们……放过${sc()}吧……」`);

    if (era0(`talent:${target}:21`) == 1 || era0(`talent:${target}:22`) == 1) {
      await era.printAndWait(`她闭上眼睛，呼吸放得很轻，任由黑暗将自己裹住。`);

      return 0;
    } else if (
      era0(`talent:${target}:17`) == 1 ||
      era0(`talent:${target}:31`) == 1 ||
      era0(`talent:${target}:36`) == 1
    ) {
      await era.printAndWait(
        `「${sc()}懂得怎么照料男人的……一定会让各位满意，求你们饶${sc()}一命吧……」`,
      );

      if (era0(`talent:${target}:106`) == 1 || era0(`exp:${target}:1`) > 0) {
        await era.printAndWait(`「后面的话也可以的……只要能活下来，怎么样都行……」`);
      }

      if (era0(`exp:${target}:22`) > 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「用嘴来侍奉也可以……不管射多少，${sc()}都会咽下去的……」`);
      }
    } else if (
      era0(`talent:${target}:11`) == 1 ||
      era0(`talent:${target}:12`) == 1 ||
      era0(`talent:${target}:15`) == 1 ||
      era0(`talent:${target}:30`) == 1 ||
      era0(`talent:${target}:34`) == 1
    ) {
      await era.printAndWait(
        `「${sc()}绝对不会屈服于你们这些人的！」`,
      );
    } else if (
      era0(`talent:${target}:10`) == 1 ||
      era0(`talent:${target}:26`) == 1
    ) {
      await era.printAndWait(`「与其受这种折辱……不如干脆杀了${sc()}吧……」`);
    } else {
      await era.printAndWait(`「怎么会变成这样……谁来帮帮${sc()}……」`);
    }
  }

  return 0;
}

// dungeon_ryouzyoku_after_k13
async function dungeon_ryouzyoku_after_k13(rand) {
  const { target, sc } = bind_ctx(rand);

  void rand;

  if (era0(`talent:${target}:0`) == 1) {
    await era.printAndWait(`「呼……总算保住了${sc()}最珍贵的东西……」`);

    if (era0(`talent:${target}:21`) == 1 || era0(`talent:${target}:22`) == 1) {
      await era.printAndWait(`她静静整理好凌乱的发丝，低声吐出一口浊气。`);

      return 0;
    }

    if (era0(`exp:${target}:1`) > 20) {
      await era.printAndWait(`「呜呜……竟然把${sc()}的后面弄成这样……」`);
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「太过分了……」`);
    }

    if (era0(`exp:${target}:22`) > 20) {
      await era.printAndWait(`「咳、咳……哈啊……喉咙好难受……」`);
    }

    if (era0(`exp:${target}:20`) > 20) {
      await era.printAndWait(`「黏在嗓子里咽不下去……呜……」`);
    }
  } else {
    await era.printAndWait(`「总算……结束了……」`);

    if (era0(`talent:${target}:21`) == 1 || era0(`talent:${target}:22`) == 1) {
      await era.printAndWait(`她抱着膝盖靠在冰凉的墙边，眼神空落落地望向地面。`);

      return 0;
    }

    if (era0(`exp:${target}:0`) > 20) {
      await era.printAndWait(`「里面全被灌满了……万一怀上孩子可怎么办……」`);
      await era.printAndWait(`「真是太过分了……」`);
    }

    if (era0(`exp:${target}:1`) > 20) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「怎么能那样粗暴地弄……」`);
      await era.printAndWait(`「后面火辣辣的，都快坏掉了……」`);
    }

    if (era0(`exp:${target}:22`) > 20) {
      await era.printAndWait(`「咳……哈啊……嘴被塞得太深，下巴都酸麻了……」`);
    }

    if (era0(`exp:${target}:20`) > 20) {
      await era.printAndWait(`「嘴里还留着这么多……呜……」`);
    }
  }

  return 0;
}

// benki_koujo_k13
async function benki_koujo_k13(rand) {
  const { rand_n, target, sc, kojo } = bind_ctx(rand);
  const a = era_flag.target;
  void rand;
  void target;
  void sc;
  void kojo;

  if (game.train.肉便器行动 == 0) {
    if (game.dungeon.肉便器常识改写 == 1) {
      await era.printAndWait(
        `「是要让${self_call(a)}服侍这几位客人吗？好的，交给${self_call(a)}吧${heart(1)}」`,
      );
      await era.printAndWait(
        `「原本还觉得脏兮兮的，可既然被吩咐要好好疼爱大家，那${self_call(a)}就开开心心地服侍各位咯${heart(1)}」`,
      );
    } else if (era0(`talent:${a}:76`) == 1) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「来，大家乖乖排好队哦${heart(1)}　${self_call(a)}会一个一个好好服侍的${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「排好队就快开始吧${heart(1)} ${sc()}一定会让各位舒舒服服的哦${heart(1)}」`);
      }
    } else {
      await era.printAndWait(`「好的……${sc()}会尽全力服侍各位的……」`);
    }
  } else if (game.train.肉便器行动 == 1) {
    if (era0(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「第一位客人来吧，${sc()}会温柔地含进去的哦♪」`);
    } else if (era0(`talent:${a}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「请、请交给${sc()}来服侍吧……」`);
      } else {
        await era.printAndWait(`「请放心……${sc()}会好好用嘴含住的……」`);
      }
    } else if (era0(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「${sc()}已经习惯了……请尽管使用吧」`);
    } else {
      await era.printAndWait(`「这种事……为什么偏偏要让${sc()}来做呢……」`);
    }
  } else if (game.train.肉便器行动 == 2) {
    if (era0(`talent:${a}:76`) == 1) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「哎呀，第二位客人……${sc()}的嘴里还暖烘烘的哦♪」`);
      } else {
        await era.printAndWait(`「下一位是谁呀？${sc()}还精神得很呢♪」`);
      }
    } else if (era0(`talent:${a}:85`)) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「大家别挤，一个一个来……${sc()}会好好照料各位的……」`);
    } else if (era0(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「请来吧……${sc()}还能撑得住……」`);
    } else {
      await era.printAndWait(`「还有人排在后面吗……呜，不要了……」`);
    }
  } else if (game.train.肉便器行动 == 3) {
    if (era0(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「嗯呼呼……${sc()}全身上下，都已经被各位涂满味道了呢♪」`);
    } else if (era0(`talent:${a}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「${sc()}的里面……已经胀得满满的了……」`);
      } else {
        await era.printAndWait(`「里面实在装不下了……要溢出来了呀……」`);
      }
    } else if (era0(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「唔……请、请稍微快一点结束吧……」`);
    } else {
      await era.printAndWait(`「不行了……${sc()}真的撑不住了……」`);
    }
  } else if (game.train.肉便器行动 == 4) {
    if (era0(`talent:${a}:76`) == 1) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「再来吧，再来多宠爱${sc()}一些嘛♪」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「还没尽兴吗？${sc()}随时都可以哦，再来吧♪」`);
      }
    } else if (era0(`talent:${a}:85`)) {
      await era.printAndWait(`「呜……请稍微温柔一点，别弄疼${sc()}呀……」`);
    } else if (era0(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「${sc()}已经晕乎乎的……分不清现在是谁了……」`);
    } else {
      await era.printAndWait(`「呜呜……谁来救救${sc()}……」`);
    }
  } else if (game.train.肉便器行动 == 5) {
    if (era0(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「嗯呼呼……${sc()}就是大家的专属便器哦♪想用的时候随时过来呀♪」`);
    } else if (era0(`talent:${a}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「${sc()}……已经变回不了从前的自己了呢……」`);
      } else {
        await era.printAndWait(`「回不去了……就这样一直被大家用着吧……」`);
      }
    } else if (era0(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「${sc()}的脑子里……如今只剩下被轮流使用的感觉了……」`);
    } else {
      await era.printAndWait(`「已经……什么都不敢去想了……」`);
    }
  }

  return 0;
}

// dungeon_victory_k13
async function dungeon_victory_k13(rand) {
  const { rand_n, target, sc } = bind_ctx(rand);
  const a = target;

  await era.printAndWait(`「嗯呼呼……怎么样，是${sc()}赢了呢」`);

  if (era0(`talent:${target}:21`) == 1 || era0(`talent:${target}:22`) == 1) {
    await era.printAndWait(`「……嗯，结束了。」`);

    return 0;
  } else if (
    era0(`talent:${target}:11`) == 1 ||
    era0(`talent:${target}:12`) == 1 ||
    era0(`talent:${target}:15`) == 1 ||
    era0(`talent:${target}:30`) == 1 ||
    era0(`talent:${target}:34`) == 1
  ) {
    if (rand_n(3) == 0) {
      await era.printAndWait(`「${sc()}也是很可靠的哦！」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「${sc()}会继续加油的！」`);
    } else {
      await era.printAndWait(`「哎呀哎呀，输给${sc()}也是没办法的事呢，乖乖认输吧？」`);
    }
  } else if (
    era0(`talent:${target}:10`) == 1 ||
    era0(`talent:${target}:26`) == 1
  ) {
    await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「呼……真是让人提心吊胆的地方呢……」`);

    return 0;
  } else {
    if (rand_n(3) == 0) {
      await era.printAndWait(`「拿下这一场，离平安回去又近了一步呢……」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「哎呀哎呀，可真是不堪一击呢」`);
    } else {
      await era.printAndWait(`「好啦，我们又向前迈了一步呢！」`);
    }
  }

  if (
    (era0(`base:${a}:0`) * 100) / era0(`maxbase:${a}:0`) < 50 ||
    (era0(`base:${a}:1`) * 100) / era0(`maxbase:${a}:1`) < 50
  ) {
    await era.printAndWait(`（呼……刚刚可真是惊险呢，得小心点才行……）`);
  } else {
    await era.printAndWait(`「那么，我们继续前进咯」`);
  }

  return 0;
}

// dungeon_attack_k13
async function dungeon_attack_k13(rand) {
  const { rand_n, target, sc } = bind_ctx(rand);

  if (chara(target).invasion.状态 == 2) {
    if (era0(`talent:${target}:21`) == 1 || era0(`talent:${target}:22`) == 1) {
      await era.printAndWait(`「……动手吧。」`);

      return 0;
    } else if (
      era0(`talent:${target}:11`) == 1 ||
      era0(`talent:${target}:12`) == 1 ||
      era0(`talent:${target}:15`) == 1 ||
      era0(`talent:${target}:30`) == 1 ||
      era0(`talent:${target}:34`) == 1
    ) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「哎呀哎呀，正好趁现在呢」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「打架的时候东张西望，可不行哦」`);
      } else {
        await era.printAndWait(`「尝尝这一下怎么样呀？」`);
      }
    } else if (
      era0(`talent:${target}:10`) == 1 ||
      era0(`talent:${target}:26`) == 1
    ) {
      await era.printAndWait(`「对、对不起……请快点倒下吧！」`);

      return 0;
    } else {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「要上咯！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「这里交给${sc()}吧！」`);
      } else {
        await era.printAndWait(`「那么，能躲开这一招吗？」`);
      }
    }
  } else {
    if (era0(`talent:${target}:21`) == 1 || era0(`talent:${target}:22`) == 1) {
      await era.printAndWait(`「……请接招。」`);

      return 0;
    } else if (
      era0(`talent:${target}:11`) == 1 ||
      era0(`talent:${target}:12`) == 1 ||
      era0(`talent:${target}:15`) == 1 ||
      era0(`talent:${target}:30`) == 1 ||
      era0(`talent:${target}:34`) == 1
    ) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「哎呀哎呀，还打算继续抵抗吗？」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「嗯呼呼……挣扎也是没用的哦？」`);
      } else {
        await era.printAndWait(`「嗯呼呼……拼命的样子真可爱呢♪」`);
      }
    } else if (
      era0(`talent:${target}:10`) == 1 ||
      era0(`talent:${target}:26`) == 1
    ) {
      await era.printAndWait(`「${sc()}……其实也很强的哦！」`);

      return 0;
    } else {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「嗯呼呼……要加把劲咯♪」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「请好好看着哦，主人大人♪」`);
      } else {
        await era.printAndWait(`「哎呀哎呀，接下来该怎么办好呢」`);
      }
    }
  }

  return 0;
}

// colosseum_kojo_13
async function colosseum_kojo_13(rand) {
  const { rand_n, target, sc } = bind_ctx(rand);

  void rand;

  if (era_flag.selectcom == 55 || era_flag.selectcom == 200) {
    if (era0(`base:${target}:1`) <= 0) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「在看什么呢……呜，你是打算结果了${sc()}吧……」`);
      } else {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「已经看够了吗？呜……既然赢了，就给个痛快吧……」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「哎呀，你是打算手下留情吗？」`);
      } else {
        await era.printAndWait(`「嗯呼呼……手下留情可不行哦，${sc()}可是认真的呢。」`);
      }
    }
    return 0;
  }

  if (era_flag.selectcom == 56 || (era_flag.selectcom >= 201 && era_flag.selectcom <= 207)) {
    if (era0(`base:${target}:1`) <= 0) {
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「助手……请别看着${sc()}这副狼狈的样子呀……」`);
        } else {
          await era.printAndWait(`「助手……别这样盯着${sc()}看，真让人难为情呢……」`);
        }
      } else {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「呜……${sc()}好像快撑不住了……」`);
        } else {
          await era.printAndWait(`「呼……${sc()}还没倒下呢……」`);
        }
      }
    } else {
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「助手在旁边看着呢……${sc()}得好好表现才行呀」`);
        } else {
          await era.printAndWait(`「有助手在场，${sc()}当然要赢得漂漂亮亮的呢。」`);
        }
      } else {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「嗯呼呼……再来吧，${sc()}还没认输呢」`);
        } else {
          await era.printAndWait(`「哎呀，就这点攻势吗？${sc()}还稳稳站着呢。」`);
        }
      }
    }
    return 0;
  }

  if (era_flag.selectcom == 31) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「助手也在看着呢……${sc()}还是少说两句吧」`);
      } else {
        await era.printAndWait(`「助手看着呢……唔，${sc()}乖乖闭嘴就是了……」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「唔……嘴被塞得满满的，都说不出话了……」`);
      } else {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「唔唔……真是的，连话都不让${sc()}好好说呢……」`);
      }
    }
    return 0;
  }

  if (era_flag.selectcom == 5) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「助手……求你把脸转过去吧……」`);
      } else {
        await era.printAndWait(`「助手……先别看这边好不好呀……」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「在这么多人面前揉${sc()}的胸……真是太羞人了……」`);
      } else {
        await era.printAndWait(`「当着这么多人的面做这种事……真是拿你没办法呢……」`);
      }
    }
    return 0;
  }

  if (era_flag.selectcom == 21) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「助手……求你别再看了……」`);
      } else {
        await era.printAndWait(`「助手……请闭上眼睛吧，别看${sc()}这样子……」`);
      }
    } else if (game.train.死斗场敌种 == 206) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「被魔物从背后按住……啊、不要……」`);
      } else {
        await era.printAndWait(`「竟然从背后……呜啊、快放开${sc()}……」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「摆出这种姿势……台下大家都看着呢……」`);
      } else {
        await era.printAndWait(`「这种姿势……哎呀，真是把脸都丢尽了呢……」`);
      }
    }
    return 0;
  }

  if (era_flag.selectcom == 27) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(`「助手……${sc()}实在不想让你看到这副样子呀……」`);
    } else if (game.train.死斗场敌种 == 206) {
      await era.printAndWait(`「魔物……顶进${sc()}后面了……呜呜……」`);
    } else {
      await era.printAndWait(`「被大家围着弄后面……${sc()}真是羞得想哭了……」`);
    }
    return 0;
  }

  if (era_flag.selectcom == 51) {
    await era.printAndWait(`「不行了……要在这么多人面前去了……！」`);
    return 0;
  }

  return 0;
}

// ntr_koujo_k13
async function ntr_koujo_k13(rand, P) {
  const { target, sc, kojo } = bind_ctx(rand);
  const a_name = chara_callname(era_flag.target);
  P = P ?? 0;

  if (kojo.NTR再捕获 == 0) {
    // CFLAG:650  = 1（变量语义：CFLAG 族，650）
    kojo.NTR再捕获 = 1;
  }

  if (P == 1) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      await era.print(`「${sc()}的身心，全都只属于魔王大人一个人」`);
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「不管你用什么卑劣的手段，都是没用的」`);
      if (era0(`talent:${target}:85`) && era0(`talent:${target}:157`)) {
        await era.printAndWait(`（魔王大人……救救${sc()}……老公……你在哪儿呀……）`);
      }
      await era.print(
        `被按成母犬般屈辱姿势的${sc()}仍强撑着开口拒绝服从，`,
      );
      // 同一行输出：无后缀 PRINTFORM/PRINT 连续
      // 不换行（后面的 PRINTW 才收行）。武器名两档的条件提到语句外、
      // 文本留在输出语句里（一条输出语句对应一整行台词，#600）
      const king_has_penis =
        game.system.狂王性别 == 0 || game.system.狂王性别 == 2;
      // #625：这一行有两条互斥 PRINTW 终点。前缀段归文本序第一支的
      // 拼接基准，另一支改用同一个前缀
      // 变量——非前缀行的语句里不能再写那些字面量
      const rape_prefix =
        `狂王对${sc()}的话嗤之以鼻，狞笑着将` +
        (king_has_penis ? '胯下的巨根' : '极粗的假阳具') +
        `狠狠刺穿了`;

      if (era0(`talent:${target}:157`) && era0(`exp:${target}:60`) >= 1) {
        await era.printAndWait(
          `狂王对${sc()}的话嗤之以鼻，狞笑着将` +
            (king_has_penis ? '胯下的巨根' : '极粗的假阳具') +
            `狠狠刺穿了` +
            `那层由魔王再生的处女膜。`,
        );
      } else {
        await era.printAndWait(
          rape_prefix + `那未经人事的窄穴，蛮横地顶撞起来。`,
        );
      }
      if (era0(`talent:${target}:157`)) {
        if (era0(`talent:${target}:76`)) {
          await era.print(`「救救我……老公……魔王大人……」`);
        }
        if (era0(`talent:${target}:85`)) {
          await era.print(
            `「救救我……老公、老公呀……快救救我……魔王大人……」`,
          );
        }
      } else {
        await era.print(
          `「求求你饶了${sc()}吧……魔王大人！呜、停下来呀，放过${sc()}……」`,
        );
      }
      await era.printAndWait(
        `伴着凄惨的哭喊，狂王一边嘲笑苦苦哀求的${sc()}，一边肆意侵犯着。`,
      );
      await era.printAndWait(
        `${sc()}几度昏死又被粗暴弄醒，漫长而残酷的凌辱全被水晶球如实录了下来……`,
      );
    } else {
      await era.print(`「${sc()}是……是被魔王威逼着才不得不服从的……」`);
      await era.printAndWait(`「求求您……发发慈悲饶过${sc()}吧……」`);
      await era.print(`${sc()}伏在冰冷的地面上，低声向狂王苦苦乞怜。`);
      // 同一行输出：无后缀 PRINT 连续不换行，末行
      // PRINTL 才收行。武器名两档的条件提到语句外当取值、文本留在
      // 输出语句里（#625）
      const king_has_penis =
        game.system.狂王性别 == 0 || game.system.狂王性别 == 2;
      await era.print(
        `狂王冷笑一声，粗暴地揉捏着${sc()}的臀肉，将` +
          (king_has_penis ? `胯下的巨根` : `取出的极粗假阳具`) +
          `一口气捅穿了`,
      );

      // 同一行输出：IF 两支互斥（ELSE 支），
      // 末行 PRINTL 收行——条件提到语句外当取值、文本留在输出语句里（#625）
      const regen_hymen =
        era0(`talent:${target}:157`) && era0(`exp:${target}:60`) >= 1;
      await era.print(
        (regen_hymen
          ? `那层由魔王再生的处女膜，`
          : `那尚未经人事的窄穴，蛮横地抽插起来，`) + `殷红的血迹很快染红了地板。`,
      );
      // 同一行输出：SIF TALENT:157
      // 只护住紧跟的一段，武器名两档互斥（#625）
      const has_hymen = era0(`talent:${target}:157`);
      await era.printAndWait(
        (has_hymen ? `（老公……对不起……终究还是没能守住……）` : '') +
          `狂王全然无视呜咽求饶的${sc()}，兴致勃勃地将` +
          (king_has_penis ? `挺腰侵犯` : `用极粗假阳具抽插`) +
          `${a_name}的模样尽数录进了水晶球里。`,
      );
    }
    // CFLAG:651  = 1（变量语义：CFLAG 族，651）
    kojo.NTR_651 = 1;
  } else if (P == 2) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      await era.printAndWait(`「哎呀……${sc()}已经被弄得一塌糊涂了呢……♪」`);
    } else {
      await era.printAndWait(`「呜呜……不要了，求求你停下来……」`);
    }
    // CFLAG:652  = 1（变量语义：CFLAG 族，652）
    kojo.NTR_652 = 1;
  } else if (P == 3) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      await era.print(`「嗯呼呼${heart(1)} 魔王大人，您有在好好看着吗？」`);
      await era.printAndWait(
        `「请好好瞧着${sc()}和狗狗交配的模样哦${heart(3)}」`,
      );
    } else {
      await era.printAndWait(`「呜呜……${sc()}竟然被狗这样侵犯……」`);
    }
    // CFLAG:653  = 1（变量语义：CFLAG 族，653）
    kojo.NTR_653 = 1;
  } else if (P == 4) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      // 同一行输出：无后缀 PRINTFORM 连续不换行，末行
      // PRINTFORML 才收行。SIF TALENT:157 只护住后一段——条件
      // 提到语句外当取值，文本留在输出语句里（#625）
      const has_hymen = era0(`talent:${target}:157`);
      await era.print(
        `「啊嗯${heart(1)} ` +
          (has_hymen ? `比那个人、` : '') +
          `比魔王大人还要……${heart(3)}」`,
      );
      await era.printAndWait(
        `「又粗又硬……啊啊${heart(1)} 顶得太舒服了呀${heart(3)}」`,
      );
    } else {
      await era.printAndWait(`「不要，太大了……里面会撑坏的……」`);
    }
    // CFLAG:654  = 1（变量语义：CFLAG 族，654）
    kojo.NTR_654 = 1;
  } else if (P == 5) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      await era.print(`「啊嗯${heart(1)} 请把${sc()}弄得乱七八糟吧${heart(1)}」`);
      await era.printAndWait(`「${sc()}可是您最忠实的仆人呀${heart(3)}」`);
    } else {
      await era.printAndWait(`「呜呜……${sc()}不是那样的……」`);
    }
    // CFLAG:655  = 1（变量语义：CFLAG 族，655）
    kojo.NTR_655 = 1;
  } else if (P == 6) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      await era.print(`「${sc()}是您最忠实的仆人呢」`);
      await era.printAndWait(
        `「请尽情管教${sc()}这个贪欢的坏孩子吧${heart(1)}」`,
      );
    } else {
      await era.printAndWait(`「求求你……放过${sc()}吧……」`);
    }
    // CFLAG:656  = 1（变量语义：CFLAG 族，656）
    kojo.NTR_656 = 1;
  } else if (P == 7) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      await era.printAndWait(`「哎呀……原来一直被看着呢……」`);
    } else {
      await era.printAndWait(`「不要看……求你别看${sc()}这副丢人的样子……」`);
    }
    // CFLAG:657  = 1（变量语义：CFLAG 族，657）
    kojo.NTR_657 = 1;
  } else if (P == 20) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      await era.printAndWait(`「啊、不行……要生出来了……呜啊！」`);
    } else {
      await era.printAndWait(`「呜……出、出来了……好疼……」`);
    }
  } else if (chara(target).invasion.状态 == 2) {
    await era.print(
      `「嗯呼呼${heart(1)} 魔王的首级，就交给${sc()}去取来吧${heart(1)}」`,
    );
    await era.printAndWait(
      `「等${sc()}凯旋归来，主人大人可要好好疼爱${sc()}哦${heart(1)}」`,
    );
  }

  era.setColor(''); // RESETCOLOR

  return 0;
}

// exucution_koujo_k13
async function exucution_koujo_k13(rand) {
  void rand;
  // 处刑四档各补两层：A 同处多变体（原句固定第 1 支）；B 关系追加。原句未动。
  // 同时补上本函数原来缺的 target / sc（分支 5、6 的 `${sc()}` 先前会取不到）。
  const target = era_flag.target;
  const sc = () => self_call(target);
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const mark2 = era.get(`mark:${target}:2`) || 0;

  if (game.event.犬射精或处刑口上 == 4) {
    // A：肉便器刑
    if (rand_n(4) == 0) {
      await era.printAndWait(`「呜……谁来、救救${sc()}呀……」`);
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「……要把${sc()}当成便器吗。哎呀，真是残忍的安排呢……」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「……竟然要被关在这种地方，往后可怎么熬过去呀……」`);
    } else {
      await era.printAndWait(`「……请别用那种眼光盯着${sc()}看，好不好……」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「……既然是您的意思，${sc()}会乖乖忍耐下来的。」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「……哎呀，一想到要被那么多人使用，身子竟然发软了呢。」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……已经无处可逃了呢。那便听天由命吧。」`);
    } else {
      await era.printAndWait(`「……太欺负人了，怎么能这样对待${sc()}呢……」`);
    }
  } else if (game.event.犬射精或处刑口上 == 5) {
    // A：士兵化
    if (rand_n(4) == 0) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「不、不要……${sc()}还不想就这样失去自己……」`);
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`「……头好晕，连自己的名字都快想不起来了呢……」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「……至少，让${sc()}再留住一点珍贵的回忆吧……」`);
    } else {
      await era.printAndWait(`「……遵命……呼，连拒绝的念头都提不起来了呢。」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「……您说过的那些话，${sc()}到最后都还记得清清楚楚呢。」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「……一切听凭差遣，这副身子早就只懂得顺从了呢。」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……遵命。就这样也好，省得再难过了。」`);
    } else {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「……不要呀，${sc()}还有放不下的人呢……」`);
    }
  } else if (game.event.犬射精或处刑口上 == 6) {
    // A：示众
    if (rand_n(4) == 0) {
      await era.printAndWait(`「呜呜……${sc()}好疼……求你们停下来吧……」`);
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`「……这么多双眼睛看着，真是让人无地自容呢……」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「……被当成笑柄摆在这里，还真是难熬呀……」`);
    } else {
      await era.printAndWait(`「……求你们别再围着起哄了，好不好……」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「……原来您也在看着呀。那${sc()}会尽量撑着，不让您扫兴的。」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「……被这么多人盯着，身子居然反倒发烫了呢……真是的。」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……想看就看吧，${sc()}已经没力气挣扎了。」`);
    } else {
      await era.printAndWait(`「……别笑了，实在太过分了……」`);
    }
  } else if (game.event.犬射精或处刑口上 == 7) {
    // A：消去记忆后释放
    if (rand_n(4) == 0) {
      await era.printAndWait(`「……（心里空荡荡的，什么都想不起来了呢……）」`);
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`「……把一切都忘掉吗。哎呀，或许这样反倒轻松些呢。」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「……连仅剩的记忆也要拿走吗……真让人难过呀。」`);
    } else {
      await era.printAndWait(`「……也好，忘干净了，夜里就不会再惊醒了吧。」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「……要是全都忘了，下次再见到您时，我还会不会心动呢。」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「……就算脑子忘了，这副身子大概还记得您的温柔吧。」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……忘掉吧，本来也没什么值得留恋的了。」`);
    } else {
      await era.printAndWait(`「……就这样结束吧，${sc()}实在累极了。」`);
    }
  }
}

// museum_koujo_k13
async function museum_koujo_k13(rand) {
  const { rand_n, sc } = bind_ctx(rand);

  if (game.event.博物馆口上 == 0) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「哎呀……这里是什么地方呀？」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「变成石头了……哎呀，这样${sc()}就没法护着大家了呢……」`);
    } else {
      await era.printAndWait(`「被这么多客人围着打量……${sc()}可不是摆设呀……」`);
    }
  } else if (game.event.博物馆口上 == 1) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「为什么……${sc()}会被封在这种地方呢……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「做成标本……哎呀，${sc()}明明还清醒着呢……」`);
    } else {
      await era.printAndWait(`「挂在墙上给人看……这副样子，可千万别让孩子们瞧见呀……」`);
    }
  } else if (game.event.博物馆口上 == 2) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「哎呀，是有客人来了吗？${sc()}可不是展品哦？」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「蜡液还是热热的……呜，手脚慢慢动不了了……」`);
    } else {
      await era.printAndWait(`「连表情都被定格住了……往后大家看到的，就一直是这张脸了呢……」`);
    }
  } else if (game.event.博物馆口上 == 3) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「哎呀哎呀，${sc()}这副样子被人瞧见，可真叫人困扰呢……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「摆成人偶的姿势……是要让过路的客人欣赏吗……」`);
    } else {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「关节都被改造成这样……${sc()}的手，已经不听自己使唤了……」`);
    }
  } else if (game.event.博物馆口上 == 4) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「要把${sc()}做成人偶吗……为什么要做这么残忍的事呢……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「一节一节地换掉关节……呜，意识越来越远了……」`);
    } else {
      await era.printAndWait(`「不管被摆成什么姿势，${sc()}都已经没法反抗了呢……」`);
    }
  } else if (game.event.博物馆口上 == 5) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「身子越来越沉……已经动弹不得了呢……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「金属好凉呀……${sc()}的皮肤已经感觉不到暖意了……」`);
    } else {
      await era.printAndWait(`「客人请别总敲${sc()}呀……这样对待展品可不太礼貌呢……」`);
    }
  } else if (game.event.博物馆口上 == 6) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「${sc()}的肌肤……全被封得硬邦邦的了呢……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「冰块里冷得发疼……不过，${sc()}还看得见您哦……」`);
    } else {
      await era.printAndWait(`「玻璃外面站了那么多人……${sc()}的脸，看得清吗……」`);
    }
  } else if (game.event.博物馆口上 == 7) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「连眼皮……都沉得睁不开了呢……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「宝石这么耀眼……${sc()}连躲藏的地方都没有了呀……」`);
    } else {
      await era.printAndWait(`「摆在展厅正中央……${sc()}现在成了屋里最显眼的东西呢……」`);
    }
  } else if (game.event.博物馆口上 == 8) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「（好冷呀……能听见客人们走来走去的脚步声……）」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「（变成家具了呢……以后会是谁来靠着${sc()}歇息呀……）」`);
    } else {
      await era.printAndWait(`「（每天都有人来来往往……大家应该会记住${sc()}的脸吧……）」`);
    }
  } else if (game.event.博物馆口上 == 9) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「（已经……快要连自己原本的名字都记不清了呢……）」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「（被封进画里以后……心里还会牵挂着谁呢……）」`);
    } else {
      await era.printAndWait(`「（要是${sc()}不在了……您住的那间屋子，会不会显得太安静了呢……）」`);
    }
  }
}

// banishment_koujo_k13
async function banishment_koujo_k13(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const sc = () => self_call(target);

  // 【D 批】流放口上：76 淫乱 / 85 爱慕 / 兜底 三档，各档内 2-3 支变体，
  // 原句固定在兜底支的第一支。
  // （订正：原版本函数里 1-4 号用了 `${sc()}` 却没声明 sc，运行到那几格会抛
  //   ReferenceError，此处把 target / sc 补上。）

  if (game.event.流放口上 == 0) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「再见了哦……不过哪天夜里您要是想起${sc()}了，记得派人来接呀……」`);
      } else {
        await era.printAndWait(`「临走前……能送${sc()}一样您的贴身小物留作念想吗……」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「再见了……不管走到哪儿，${sc()}都会一直记得您的……」`);
      } else {
        await era.printAndWait(`「道别的时候……请看着${sc()}的眼睛好不好呀……」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「再见了……往后大概也不会再见了吧。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「这扇大门真沉呢……${sc()}推了好两下才推开。」`);
      } else {
        await era.printAndWait(`「把道别说出口，心里反倒比想象中轻松了些呢。」`);
      }
    }
    await era.printAndWait(`${target_name}说完便转过身去，步子迈得很快，生怕多停一步就会反悔。`);
  } else if (game.event.流放口上 == 1) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「被赶出去也好……这样${sc()}就可以安安静静地想念您了呢……」`);
      } else {
        await era.printAndWait(`「被您亲手送出门……总好过被遗忘在角落里呀……」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「就这样把${sc()}赶走……您心里，真的半点也不舍不得吗……」`);
      } else {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「${sc()}不会死缠烂打的……您多保重吧……」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「就这样把${sc()}赶走……也好吧。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「随身的东西，${sc()}自己收拾妥当就好。」`);
      } else {
        await era.printAndWait(`「不必送到门口了……${sc()}怕自己忍不住回头呢。」`);
      }
    }
    await era.printAndWait(`她低头轻轻拍去身上的浮灰，动作慢悠悠的，一点不像急着赶路。`);
  } else if (game.event.流放口上 == 2) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「这份委屈……${sc()}会用身子好好记着的呢……」`);
      } else {
        await era.printAndWait(`「${sc()}记住了哦……以后夜里想您的时候，肯定还会想起来的……」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「就算受了委屈……只要您心里还肯记得${sc()}，也就够了……」`);
      } else {
        await era.printAndWait(`「${sc()}会一直记着的……记到闭眼那一天为止……」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「这份屈辱……${sc()}实在咽不下，也不会忘记的……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「当着这么多人的面把${sc()}赶出去……真是太不留情面了……」`);
      } else {
        await era.printAndWait(`「不用再说了……${sc()}都明白了。」`);
      }
    }
    await era.printAndWait(`她强撑着抬起下巴，眼圈却已经悄悄泛了红。`);
  } else if (game.event.流放口上 == 3) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「外头的风再冷……也冷不过您方才的眼神呢……」`);
      } else {
        await era.printAndWait(`「往哪儿走都行……总能找个落脚的地方吧……」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「外面好冷呀……${sc()}一个人，该往哪儿去才好呢……」`);
      } else {
        await era.printAndWait(`「天黑以后……您还会记得给${sc()}留一盏灯吗……」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「外面好冷……${sc()}接下来该去哪儿呢……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「冷风直往身上灌进来……真冻人呀……」`);
      } else {
        await era.printAndWait(`「脚都冻得发麻了……${sc()}差点站不稳呢……」`);
      }
    }
    await era.printAndWait(`她抱紧双臂，在门口静静站了许久，这才迈开步子。`);
  } else if (game.event.流放口上 == 4) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「再见……不，还是请您偶尔想起${sc()}一下吧……」`);
      } else {
        await era.printAndWait(`「再也不见说得那样干脆……可${sc()}心里实在割舍不下呀……」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「${sc()}不想说再见……真的好舍不得您呀……」`);
      } else {
        await era.printAndWait(`「要是将来还有机会重逢……请一定要认出${sc()}哦……」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「再、再见……不，还是再也不见更好吧……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「好多话涌到嘴边……最后还是咽回去了呢……」`);
      } else {
        await era.printAndWait(`「就到这里吧……${sc()}先走了。」`);
      }
    }
    await era.printAndWait(`她临行前最后回头望了一眼，那道目光比千言万语都要漫长。`);
  }
}

// public_exucution_koujo_k13
async function public_exucution_koujo_k13(rand) {
  const { sc } = bind_ctx(rand);
  void rand;

  if (game.event.公开处刑口上 == 0) {
    await era.printAndWait(`「求你……干脆给${sc()}个痛快吧……」`);
  } else if (game.event.公开处刑口上 == 1) {
    await era.printAndWait(`「不要呀……${sc()}还不想死……呜呜……」`);
  } else if (game.event.公开处刑口上 == 2) {
    await era.printAndWait(`「哎呀……${sc()}的这一生，就要在这里画上句号了呢……」`);
  }
}

// grotesque_koujo_k13
async function grotesque_koujo_k13(rand) {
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

// enterenemy_koujo_k13
async function enterenemy_koujo_k13(rand) {
  const a = era_flag.target;
  void rand;

  if (era0(`talent:${a}:21`) == 1 || era0(`talent:${a}:22`) == 1) {
    await era.printAndWait(`「……那么，要上了。」`);
  } else if (
    era0(`talent:${a}:11`) == 1 ||
    era0(`talent:${a}:12`) == 1 ||
    era0(`talent:${a}:15`) == 1 ||
    era0(`talent:${a}:30`) == 1 ||
    era0(`talent:${a}:34`) == 1
  ) {
    await era.printAndWait(`「嗯呼呼，不听话的坏孩子，可是要好好管教一下的哦？」`);
  } else if (era0(`talent:${a}:10`) == 1 || era0(`talent:${a}:26`) == 1) {
    await era.printAndWait(`「像${self_call(a)}这样的人……真的也能帮上忙吗……？」`);
  } else {
    await era.printAndWait(`「嗯呼呼，${self_call(a)}会好好努力的哦♪」`);
  }
}

// gohoubi_request_koujo_k13
async function gohoubi_request_koujo_k13(rand) {
  const a = era_flag.target;
  const a_name = chara_callname(a);
  const { sc } = bind_ctx(rand);
  void rand;

  if (chara(a).stronghold.要求奖赏 == 0) {
    await era.printAndWait(`${a_name}要求奖励金钱`);
    await era.printAndWait(`「等${sc()}攒够了钱，我们一起出门好好散散心吧♪嗯呼呼」`);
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
        ? '犬'
        : chara(a).stronghold.要求奖赏 == 2
          ? '豚'
          : '马';
    await era.printAndWait(`${a_name}要求奖励与` + beast_word + `交尾`);
    await era.printAndWait(`「嗯呼呼，野兽那根滚烫的家伙，真让人期待呀♪」`);
  } else if (chara(a).stronghold.要求奖赏 == 4) {
    await era.printAndWait(`${a_name}要求奖励接吻`);
    await era.printAndWait(`「到时候请深深地吻${sc()}吧，把我们两人的津液都融在一起呢♪」`);
  } else if (chara(a).stronghold.要求奖赏 == 5) {
    await era.printAndWait(`${a_name}要求奖励做爱`);
    await era.printAndWait(`「奖赏的话……就请比平时更用力地疼爱${sc()}吧♪」`);
  } else if (chara(a).stronghold.要求奖赏 == 6) {
    await era.printAndWait(`${a_name}要求奖励精液`);
    await era.printAndWait(
      `「不许偷偷自己解决哦？先替${sc()}好好攒着，等我回来再全部喂给${sc()}吧♪」`,
    );
  } else if (chara(a).stronghold.要求奖赏 == 7) {
    await era.printAndWait(`${a_name}要求奖励乱交派对`);
    await era.printAndWait(`「等${sc()}得胜回来，大家一起开场热闹的派对吧♪」`);
  } else if (chara(a).stronghold.要求奖赏 == 8) {
    await era.printAndWait(`${a_name}要求奖励尿液`);
    await era.printAndWait(`「只要您亲手赏赐的尿液，${sc()}就心满意足了呢♪」`);
  } else if (chara(a).stronghold.要求奖赏 == 9) {
    await era.printAndWait(`${a_name}要求奖励童贞狩猎`);
    await era.printAndWait(
      `「表现乖巧可是要有奖赏的呢，就赏给${self_call(a)}一个青涩的乖孩子吧♪」`,
    );
  }
}

// gohoubi_after_koujo_k13
async function gohoubi_after_koujo_k13(rand, cid, choice) {
  const a = cid ?? era_flag.target;
  const { sc } = bind_ctx(rand);
  void rand;

  if (choice == 0) {
    await era.printAndWait(`「哎呀，这样吗……真有点失落呢」`);
    return 0;
  } else if (choice == 1) {
    await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「嗯呼呼，这可是珍贵的宝贝呢，${sc()}会好好收起来的♪」`);
    return 0;
  } else if (choice == 2) {
    if (chara(a).stronghold.要求奖赏 == 0) {
      await era.printAndWait(`「哎呀，给了这么多呢……谢谢您呀♪」`);
    } else if (chara(a).stronghold.要求奖赏 == 1) {
      if (era0(`talent:${a}:0`) == 1) {
        await era.printAndWait(`「和狗狗这样亲密交配，真是太美妙了呢……」`);
      } else {
        await era.printAndWait(`「和狗狗一起舒服，真是让人欲罢不能呢……」`);
      }
    } else if (chara(a).stronghold.要求奖赏 == 2) {
      if (era0(`talent:${a}:0`) == 1) {
        await era.printAndWait(`「嗯呼呼……被猪这样蛮横地顶着，真是不得了呢♪」`);
      } else {
        await era.printAndWait(
          `「嗯呼呼……和猪交配什么的，真是头一回尝到的新鲜滋味呢♪」`,
        );
      }
    } else if (chara(a).stronghold.要求奖赏 == 3) {
      if (era0(`talent:${a}:0`) == 1) {
        await era.printAndWait(`「又粗又长……${sc()}快要舒服得飘起来了呀♪」`);
      } else {
        await era.printAndWait(`「好大呀……被马这样填满的感觉，太棒了呢♪」`);
      }
    } else if (chara(a).stronghold.要求奖赏 == 4) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「说好了的哦……请赐给${sc()}一个甜甜的吻吧♪」`);
    } else if (chara(a).stronghold.要求奖赏 == 5) {
      if (era0(`abl:${a}:2`) > era0(`abl:${a}:3`)) {
        await era.printAndWait(`「嗯呼呼……果然还是和魔王大人在一起最舒服了呢♪」`);
      } else {
        await era.printAndWait(`「嗯呼呼……后面也好，前面也好，只要是魔王大人就最幸福了呢♪」`);
      }
    } else if (chara(a).stronghold.要求奖赏 == 6) {
      await era.printAndWait(
        `「嗯呼呼，主人大人，提前约好的精液可以赏给${sc()}了吗……啾、咕噜……真好喝呢♪」`,
      );
    } else if (chara(a).stronghold.要求奖赏 == 7) {
      if (era0(`talent:${a}:0`) == 1) {
        await era.printAndWait(`「哎呀，这样还远远不够呢，大家再来多疼爱${sc()}一下嘛♪」`);
      } else {
        await era.printAndWait(`「再来吧，把大家的精华全都灌进${sc()}身体里吧♪」`);
      }
    } else if (chara(a).stronghold.要求奖赏 == 8) {
      await era.printAndWait(
        `「对，就是这边哦，请对准${sc()}的嘴……就把${sc()}当成专属便器尽情释放吧♪」`,
      );
    } else if (chara(a).stronghold.要求奖赏 == 9) {
      if (era0(`abl:${a}:2`) > era0(`abl:${a}:3`)) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「尝过了${sc()}的温柔，你可要一辈子记住${sc()}哦♪」`);
      } else {
        await era.printAndWait(
          `「哎呀，真是对不起呢，用后面伺候你……感觉还舒服吗？」`,
        );
      }
    }
  }
}

// osioki_koujo_k13
async function osioki_koujo_k13(rand, cid, choice) {
  const a = cid ?? era_flag.target;
  void rand;

  if (choice == 0) {
    await era.printAndWait('「……嗯，这样就好了呢。」');
  } else if (choice == 1) {
    if (era0(`abl:${a}:21`) >= 3) {
      await era.printAndWait('「哎呀……这点酥麻的感觉，倒让人有点上瘾呢♪」');
    } else {
      await era.printAndWait('「呜……好麻呀，您这次下手有点重了呢……」');
    }
  } else if (choice == 2) {
    if (era0(`abl:${a}:17`) >= 4) {
      await era.printAndWait('「嗯呼呼……您想看的话，我就好好做给您看哦♪」');
    } else {
      await era.printAndWait('「哎呀，太羞人了……请别一直盯着看呀……」');
    }
  } else if (choice == 3) {
    if (era0(`abl:${a}:17`) >= 6) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……随您怎么看都好，反正早就让您看习惯了呢♪」`);
    } else {
      await era.printAndWait('「呜……这种丢人的事，就别特地记下来了好不好……」');
    }
  } else if (choice == 4) {
    if (era0(`abl:${a}:21`) >= 3) {
      await era.printAndWait('「嗯呼呼……就保持这样，再多惩罚我一会儿也可以哦♪」');
    } else {
      await era.printAndWait('「地上好凉呀……求您快些结束吧……」');
    }
  } else if (choice == 5) {
    if (era0(`talent:${a}:88`) == 1 || era0(`talent:${a}:76`) == 1) {
      await era.printAndWait('「……嗯，您尽管淋下来吧，我会乖乖接着的♪」');
    } else {
      await era.printAndWait('「呜……请稍微帮我冲干净些吧……」');
    }
  } else if (choice == 6) {
    await era.print('「……水我来提就好，您别站在风口受了凉。」');
  } else if (choice == 7) {
    await era.print('「……我还不饿呢，您先用饭吧。」');
  } else if (choice == 8) {
    await era.printAndWait('「……这药效还真叫人难忘呢，下回可别放这么多啦。」');
  } else if (choice == 9) {
    await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……好的，我乖乖等着您哦。」`);
  }
}

// gobi_koujo_k13（ARG:0 → arg_0 参数）
function gobi_koujo_k13(arg_0, rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));

  if (arg_0 == 1) {
    return `嗯♪`;
  } else if (arg_0 == 2) {
    return `哦！`;
  } else if (arg_0 == 3) {
    return `是的……`;
  } else if (arg_0 == 4) {
    return `……。`;
  } else if (arg_0 == 5) {
    return `就是这样……`;
  } else {
    if (rand_n(3) == 0) {
      return `嗯。`;
    } else if (rand_n(2) == 0) {
      return `呢。`;
    } else {
      return `呀。`;
    }
  }
}

on('EVENTTRAIN', eventtrain_k13);
on('EVENTEND', eventend_k13);

kojo_message_com_family.register(13, kojo_message_com_13);
// 收尾钩子：`APPEND` 添笔落在正文**之后**（见 `kojo-k13-thicken.js` 的
// `kojo_append_after_13` 与 `kojo-k14-thicken.js` 的同款分工）。
kojo_append_after_family.register(13, kojo_append_after_13);
self_kojo_family.register(13, self_kojo_k13);
kojo_message_palamcng_family.register(13, kojo_message_palamcng_13);
kojo_message_markcng_family.register(13, kojo_message_markcng_13);
gohoubi_after_koujo_family.register(13, (cid, choice) =>
  gohoubi_after_koujo_k13(undefined, cid, choice),
);
osioski_koujo_family.register(13, (cid, choice) =>
  osioki_koujo_k13(undefined, cid, choice),
);
gohoubi_request_koujo_family.register(13, () => gohoubi_request_koujo_k13());
ryouzyoku_kojo_family.register(13, dungeon_ryouzyoku_k13);
ryouzyoku_after_kojo_family.register(13, dungeon_ryouzyoku_after_k13);
gobi_koujo_family.register(13, gobi_koujo_k13);
benki_koujo_family.register(13, benki_koujo_k13);
enterenemy_koujo_family.register(13, enterenemy_koujo_k13);
dungeon_victory_family.register(13, dungeon_victory_k13);
dungeon_attack_family.register(13, dungeon_attack_k13);
ntr_koujo_family.register(13, ntr_koujo_k13);
exucution_koujo_family.register(13, exucution_koujo_k13);
museum_koujo_family.register(13, museum_koujo_k13);
banishment_koujo_family.register(13, banishment_koujo_k13);
public_exucution_koujo_family.register(13, public_exucution_koujo_k13);
grotesque_koujo_family.register(13, grotesque_koujo_k13);

module.exports = {
  eventtrain_k13,
  eventend_k13,
  kojo_message_com_13,
  dog_kojo_13,
  colosseum_kojo_13,
  k13_kojo2,
  self_kojo_k13,
  kojo_message_palamcng_13,
  kojo_message_markcng_13,
  kojo_message_syasei_13,
  benki_koujo_k13,
  dungeon_ryouzyoku_k13,
  dungeon_ryouzyoku_after_k13,
  dungeon_victory_k13,
  dungeon_attack_k13,
  ntr_koujo_k13,
  exucution_koujo_k13,
  museum_koujo_k13,
  banishment_koujo_k13,
  public_exucution_koujo_k13,
  grotesque_koujo_k13,
  enterenemy_koujo_k13,
  gohoubi_request_koujo_k13,
  gohoubi_after_koujo_k13,
  osioki_koujo_k13,
  gobi_koujo_k13,
};
