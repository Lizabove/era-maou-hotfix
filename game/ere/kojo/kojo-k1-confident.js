const { maybe_opener } = require('#/kojo/openers');
const { is_assiplay, player_rod_mode, target_is_male } = require('#/kojo/player-anatomy');
const { dog_ref } = require('#/kojo/dog-ref');
const target = { lazy: true };
/**
 * @file 自信家性格口上 K1：指令口上全部分支与非调教函数（issue #232，J22）。
 *
 * == 状态机（CFLAG:301～400，个位数推进） ==
 *
 * 与 K5 同构：初回 → 1；二回目以降按素质/刻印取首个命中，FLAG:7 == 2（默认）
 * 时上限被旁路、同支每次出声；FLAG:7 == 1 时逐阶段各出一次声。
 *
 * SELL_MATURO_K0 成熟出售真身已随 #338 接通。
 */

/* eslint-disable no-irregular-whitespace -- 台词含全角空格（U+3000），按原样保留 */

const era = require('#/era-electron');
const text_style = require('#/utils/text-style');
const { sell_maturo_k0 } = require('#/system/stronghold/sell-maturo');
const { on, TIER } = require('#/system/event/registry');
const era_flag = require('#/era-utils/era-flag');
const { PALAMLV } = require('#/era-utils/palam-level');
const {
  kojo_append_after_family,
  kojo_message_com_family,
  kojo_message_palamcng_family,
  kojo_message_markcng_family,
  self_kojo_family,
  dog_kojo_family,
  colosseum_kojo_family,
  benki_koujo_family,
  dungeon_victory_family,
  dungeon_attack_family,
  ntr_koujo_family,
  exucution_koujo_family,
  museum_koujo_family,
  banishment_koujo_family,
  public_exucution_koujo_family,
  grotesque_koujo_family,
  enterenemy_koujo_family,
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
const { heart, self_call, self_call_first, allow_legacy_resist_first, mark_first_played, has_body_gap } = require('#/kojo/kojo-text');
// 本项目新增 play（COM136–159）的 K1（自信）专属口上。见该模块文件头。
const { kojo_newplay_1 } = require('#/kojo/kojo-newplay-k1');
const {
  kojo_thicken_1,
  kojo_append_after_1,
} = require('#/kojo/kojo-k1-thicken');
const { get_look_info } = require('#/chara/look-info');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const { piercing_state } = require('#/system/train/piercing-state');
const { chara_callname, chara_name } = require('#/utils/callname-utils');

const MASTER = 0;

// EVENTTRAIN #PRI 档
on(
  'EVENTTRAIN',
  () => {
    // #PRI（事件优先级修饰符，JS 侧用 on() 的 TIER 表达）
    // FLAG:101  = 1（变量语义：FLAG 族，101）
    game.kojo.口上存在_1 = 1;
    if (game.kojo.口上开关 === 0) {
      // FLAG:7  = 2（变量语义：FLAG 族，7）
      game.kojo.口上开关 = 2;
    }
  },
  TIER.PRI,
);

// EVENTEND #LATER 档
on(
  'EVENTEND',
  () => {
    // #LATER（事件优先级修饰符，JS 侧用 on() 的 TIER 表达）
    // FLAG:101  = 0（变量语义：FLAG 族，101）
    game.kojo.口上存在_1 = 0;
  },
  TIER.LATER,
);

// EVENTTRAIN NORMAL 档
on(
  'EVENTTRAIN',
  async (rand) => {
    const target = era_flag.target;
  if ((era.get(`ex_talent:${target}:2`) || 0) !== 0) return 0;
  if (((era.get(`talent:${target}:220`) || 0) !== 0 || (target >= 201 && target <= 210) || target === 100) && (era.get(`ex_talent:${target}:2`) || 0) === 0) return 0;
    const assi = era_flag.assi;
    const target_name = chara_callname(target);
    const assi_name = chara_callname(assi);
    const master_name = chara_name(MASTER);
    const sc = () => self_call(target);
    const scf = () => self_call_first(target);

    if (game.kojo.口上开关 <= 0) {
      return 0;
    }
    if (era.get(`talent:${target}:161`) !== 1) {
      return 0;
    }

    if ((era.get(`cflag:${target}:9387`) || 0) > 0) {
      if (chara(target).kojo.初调教 === 0) chara(target).kojo.初调教 = 1;
      return 0;
    }
    if (chara(target).kojo.初调教 === 0) {
      era.drawLine();

      if (era.get(`talent:${target}:314`) === 1) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「你、你居然敢对${sc()}干这种事……开什么玩笑！」`);
        await era.printAndWait(`${target_name}梗着脖子，凭着最后一口倔劲狠狠瞪着你。`);
        // CFLAG:201  = 1（变量语义：CFLAG 族，201）
        chara(target).kojo.初调教 = 1;
      } else if (era.get(`talent:${target}:314`) === 2) {
        await era.printAndWait(`「等满月之夜，看我怎么把你撕碎！咱们走着瞧！」`);
        await era.printAndWait(`${target_name}双目圆睁，像被激怒的野兽一样死死盯住你。`);
        // CFLAG:201  = 1（变量语义：CFLAG 族，201）
        chara(target).kojo.初调教 = 1;
      } else if (era.get(`talent:${target}:314`) === 3) {
        await era.printAndWait(
          `「别做白日梦了，高贵的血族${sc()}怎么可能向你的调教低头！」`,
        );
        await era.printAndWait(`「敢招惹我，你这是在玩火自焚！」`);
        await era.printAndWait(
          `身为血族，${target_name}仰起下巴，赌上自己的尊严放出了狠话。`,
        );
        // CFLAG:201  = 1（变量语义：CFLAG 族，201）
        chara(target).kojo.初调教 = 1;
      } else if (era.get(`talent:${target}:314`) === 4) {
        await era.printAndWait(`「呵，原来这就是传说中的调教室啊，也不过如此嘛。」`);
        await era.printAndWait(
          `「怎么，大名鼎鼎的魔王大人，对${sc()}就只有这点打算？」`,
        );
        await era.printAndWait(
          `无头骑士${target_name}挺直腰板，硬撑着最后几分倔强不肯示弱。`,
        );
        // CFLAG:201  = 1（变量语义：CFLAG 族，201）
        chara(target).kojo.初调教 = 1;
      } else if (era.get(`talent:${target}:314`) === 5) {
        await era.printAndWait(`「有点意思，居然能封住我的行动……可那又怎样？」`);
        await era.printAndWait(`「魔王大人，你该不会真以为凭这点手段就能让${sc()}屈服吧？」`);
        await era.printAndWait(`这是龙族${target_name}刻在骨子里的傲气，绝不肯轻易低头。`);
        // CFLAG:201  = 1（变量语义：CFLAG 族，201）
        chara(target).kojo.初调教 = 1;
      } else if (era.get(`talent:${target}:314`) === 6) {
        await era.printAndWait(
          `「连你的脏手碰到${sc()}一根头发，都是天大的亵渎！」`,
        );
        await era.printAndWait(`「狂妄的魔王，你迟早会遭报应的！」`);
        await era.printAndWait(
          `哪怕心里已经隐约猜到接下来的下场，${target_name}嘴上依然硬气得很。`,
        );
        // CFLAG:201  = 1（变量语义：CFLAG 族，201）
        chara(target).kojo.初调教 = 1;
      } else if (era.get(`talent:${target}:314`) === 9) {
        await era.printAndWait(`「可恶的恶魔，少在这儿得意忘形，给我下地狱去吧！」`);
        await era.printAndWait(`${target_name}咬牙切齿，眼里烧着怒火狠狠瞪向你。`);
        await era.printAndWait(`这也难怪，如今的她早已是堕入黑暗的魔族一员。`);
        await era.printAndWait(`可无论这女人心里有多痛恨魔族的身份，`);
        await era.printAndWait(
          `她体内那股必须臣服于魔族之王的本能，已经开始蠢蠢欲动了。`,
        );
        // CFLAG:201  = 1（变量语义：CFLAG 族，201）
        chara(target).kojo.初调教 = 1;

        // CFLAG:370  = 1（变量语义：CFLAG 族，370）
        chara(target).kojo.魔族化 = 1;
      } else if (era.get(`talent:${target}:314`) === 10) {
        await era.printAndWait(`「少开玩笑了！把我关在这种地方算怎么回事……」`);
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「听好了，至少每天得给我端上来五份饭才行！」`);
        await era.printAndWait(
          `${target_name}八成是会错了意，居然理直气壮地朝你谈起了伙食待遇。`,
        );
        await era.printAndWait(`这副浑然不觉、还妄想讨价还价的模样，等希望一点点崩塌时一定很有意思。`);
        // CFLAG:201  = 1（变量语义：CFLAG 族，201）
        chara(target).kojo.初调教 = 1;
      } else if (era.get(`talent:${target}:314`) === 11) {
        await era.printAndWait(`「活腻了吗？信不信我拎起心爱的战斧把你劈成两半！」`);
        await era.printAndWait(
          `${target_name}个头虽比你矮上一截，却毫不怯场，气势汹汹地瞪着你。`,
        );
        await era.printAndWait(`只可惜，她这副威风凛凛的架势可撑不了多久了。`);
        // CFLAG:201  = 1（变量语义：CFLAG 族，201）
        chara(target).kojo.初调教 = 1;
      } else {
        await era.printAndWait(`「别开玩笑了！就凭你也想摆布我？」`);
        await era.printAndWait(`${target_name}昂着头，毫不退缩地迎上你的目光。`);
        await era.printAndWait(`只可惜，这份嘴硬的骨气很快就会被彻底敲碎。`);
        // CFLAG:201  = 1（变量语义：CFLAG 族，201）
        chara(target).kojo.初调教 = 1;
        return 1;
      }
    } else if (
      chara(target).kojo.初调教 < 5 &&
      chara(target).kojo.魔族化 === 0 &&
      era.get(`talent:${target}:314`) === 9 &&
      ((era.get(`talent:${target}:85`) || 0) === 0) &&
      ((era.get(`talent:${target}:76`) || 0) === 0)
    ) {
      await era.printAndWait(
        `「怎么会……身体变成这副鬼样子……我、我已经回不去故乡了……」`,
      );
      await era.printAndWait(
        `经过接二连三的改造，${target_name}的身体已经彻底化作魔族。她再也撑不住那股狠劲，泪水夺眶而出，双肩不住地发抖。`,
      );
      await era.printAndWait(`哪怕心里悲痛万分、哭得满脸是泪，可身为魔族，`);
      await era.printAndWait(
        `她体内那股必须臣服于魔族之王的本能，已经无可抗拒地苏醒了。`,
      );

      // CFLAG:370  = 2（变量语义：CFLAG 族，370）
      chara(target).kojo.魔族化 = 2;
      return 1;
    } else if (
      chara(target).kojo.初调教 >= 1 &&
      chara(target).kojo.NTR再捕获 === 1
    ) {
      if (era.get(`talent:${target}:85`) || era.get(`talent:${target}:76`)) {
        era.drawLine();
        await era.printAndWait(
          `看清那颗水晶球里的画面后，${target_name}的脸色唰地惨白如纸。`,
        );
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(
          `「这、这全是假的！那根本不是${sc()}的本意……${sc()}怎么可能背叛你！」`,
        );
        await era.printAndWait(
          `「对、对了！是那个卑鄙的狂王给我下了药！一定是药的缘故……求求你相信我，原谅我吧……」`,
        );
        text_style.pop_manual();
        await era.printAndWait(
          `${target_name}那副淫靡失态的模样，究竟是中了药还是身体贪图快感，${master_name}一眼就看穿了。瞧着她手忙脚乱极力遮掩的样子，${master_name}心头的妒火几乎烧得人发狂。`,
        );

        // CFLAG:650  = 0（变量语义：CFLAG 族，650）
        chara(target).kojo.NTR再捕获 = 0;
      } else {
        era.drawLine();
        await era.printAndWait(
          `「哈……到头来还是输了啊。什么天下无双的勇者自信，早就碎得连渣都不剩了。」`,
        );
        await era.printAndWait(
          `「反正你也打算狠狠侵犯我吧？来啊，像狂王大人那样，把我都玩坏算了。」`,
        );
        await era.printAndWait(
          `${target_name}冷笑一声，索性摊开双臂，连最后那点挣扎都懒得装了。`,
        );

        // CFLAG:650  = 0（变量语义：CFLAG 族，650）
        chara(target).kojo.NTR再捕获 = 0;
      }
      return 1;
    } else if (
      chara(target).kojo.初调教 < 2 &&
      era.get(`mark:${target}:2`) === 1 &&
      ((era.get(`talent:${target}:85`) || 0) === 0) &&
      ((era.get(`talent:${target}:76`) || 0) === 0)
    ) {
      era.drawLine();
      await era.printAndWait(`「唔……别、别再弄那种花样了……」`);
      await era.printAndWait(
        `${target_name}在你面前下意识抱紧双臂，把自己缩成一团护住身子。`,
      );
      await era.printAndWait(`「哼，这、这点阵仗有什么好怕的！我可没在抖！」`);
      // CFLAG:201  = 2（变量语义：CFLAG 族，201）
      chara(target).kojo.初调教 = 2;
      return 1;
    } else if (
      chara(target).kojo.初调教 < 3 &&
      era.get(`mark:${target}:2`) === 2 &&
      ((era.get(`talent:${target}:85`) || 0) === 0) &&
      ((era.get(`talent:${target}:76`) || 0) === 0)
    ) {
      era.drawLine();
      await era.printAndWait(`「不对……事情不该变成这样……可我……」`);
      await era.printAndWait(`${target_name}站在你面前，嘴唇动了动，满脸不安地摇起头来。`);
      // CFLAG:201  = 3（变量语义：CFLAG 族，201）
      chara(target).kojo.初调教 = 3;
      return 1;
    } else if (
      chara(target).kojo.初调教 < 4 &&
      era.get(`mark:${target}:2`) === 3 &&
      ((era.get(`talent:${target}:85`) || 0) === 0) &&
      ((era.get(`talent:${target}:76`) || 0) === 0)
    ) {
      era.drawLine();
      await era.printAndWait(`「看来……我是真的回不去从前了啊。」`);
      await era.printAndWait(`${target_name}抬眼望向你，眼底藏着掩不住的期待。`);
      await era.printAndWait(`「啊，魔王大人……你今天看着倒是挺温和的嘛。」`);
      // CFLAG:201  = 4（变量语义：CFLAG 族，201）
      chara(target).kojo.初调教 = 4;
      return 1;
    } else if (
      chara(target).kojo.初调教 < 5 &&
      ((era.get(`talent:${target}:85`) || 0) === 0) &&
      era.get(`talent:${target}:76`) === 1 &&
      era.get(`talent:${target}:314`) !== 9
    ) {
      era.drawLine();
      text_style.push_manual(text_style.COLORS.memory);
      await era.printAndWait(`「明白，主人！交给我吧……${heart(1)}」`);
      text_style.pop_manual();
      await era.printAndWait(
        `${target_name}眼波流转，满眼春意，迫不及待地盯着你。`,
      );
      text_style.push_manual(text_style.COLORS.memory);
      await era.printAndWait(
        `「今天的主人状态真棒！我准备了好多绝活，保证把你伺候得舒舒服服的${heart(1)}」`,
      );
      await era.printAndWait(
        `「论让主人痛快，${sc()}绝对是头一号！可不许看别人，花心是犯规的哦。」`,
      );
      text_style.pop_manual();
      await era.printAndWait(
        `为了蹭上你的肉棒，${target_name}主动贴了上来，紧紧抱住你的身子。`,
      );
      text_style.push_manual(text_style.COLORS.memory);
      await era.printAndWait(
        `「哈啊……要问${sc()}什么感觉？当然是跟主人在一起最带劲了，谁都比不上咱们这一对${heart(3)}」`,
      );
      text_style.pop_manual();
      await era.printAndWait(
        `${target_name}用甜腻张扬的嗓音不住讨好，脑子里早就塞满了荒唐快活的念头。`,
      );
      // CFLAG:201  = 5（变量语义：CFLAG 族，201）
      chara(target).kojo.初调教 = 5;
      return 1;
    } else if (
      era.get(`talent:${target}:314`) === 9 &&
      chara(target).kojo.初调教 < 6 &&
      ((era.get(`talent:${target}:85`) || 0) === 0) &&
      era.get(`talent:${target}:76`) === 1
    ) {
      era.drawLine();

      if (chara(target).kojo.魔族化 === 1) {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「遵命，主人……${heart(1)}」`);
        text_style.pop_manual();
        await era.printAndWait(
          `${target_name}眼底翻涌着从前想都不敢想的发情热意，直勾勾地锁住你。`,
        );
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(
          `「不行了，彻底忍不住了！这副子宫早就记住那种销魂滋味了……快给我，把主人的精液全灌进来吧${heart(1)}」`,
        );
        if (era.get(`talent:${target}:0`) === 1) {
          text_style.push_manual(text_style.COLORS.memory);
        }
        await era.printAndWait(
          `「处女膜？那种东西早就献给主人啦${heart(1)} 这可是主人专属的小穴，尽管拿去用吧${heart(1)}」`,
        );
        text_style.pop_manual();
        if (era.get(`talent:${target}:0`) === 1) {
          await era.printAndWait(
            `${target_name}伸出双手，大大方方扒开沾满爱液的阴唇，亮给${master_name}看。`,
          );
        }
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(
          `「啊哈……我这身子，就是为了把主人伺候到极致才长成这样的${heart(1)}」`,
        );
        await era.printAndWait(
          `「看我全力侍奉的本事吧${heart(1)} 满满当当的，简直爽翻了${heart(1)}」`,
        );
        text_style.pop_manual();
        await era.printAndWait(
          `${target_name}脸上绽出能把人融化似的灿烂笑容，一把紧紧抱住${master_name}。`,
        );
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「养成这么色情的身体，居然这么痛快、这么幸福啊${heart(1)}」`);
        text_style.pop_manual();
        await era.printAndWait(
          `反复调教的成果彻底显现，${target_name}已经完全被情欲掌控。`,
        );
        await era.printAndWait(`调教前的魔族改造，果然朝着最理想的方向开花结果了。`);
        text_style.pop_manual();
        // CFLAG:201  = 6（变量语义：CFLAG 族，201）
        chara(target).kojo.初调教 = 6;
        return 1;
      } else if (chara(target).kojo.魔族化 === 2) {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「遵命，主人尽管吩咐吧${heart(1)}」`);
        text_style.pop_manual();
        await era.printAndWait(
          `可她今天的架势明显变了，${target_name}正用彻底发情的眼神直勾勾盯着${master_name}。`,
        );
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(
          `「想要主人的精液${heart(1)} 给我吧，我现在就想要得受不了了${heart(1)}」`,
        );
        text_style.pop_manual();
        if (era.get(`talent:${target}:0`) === 1) {
          text_style.push_manual(text_style.COLORS.memory);
        }
        await era.printAndWait(
          `「小穴已经饿坏了${heart(1)} 这是主人专用的蜜穴，快插进来填满我吧${heart(1)}」`,
        );
        text_style.pop_manual();
        if (era.get(`talent:${target}:0`) === 1) {
          await era.printAndWait(
            `${target_name}伸出双手，大大方方扒开沾满爱液的阴唇，亮给${master_name}看。`,
          );
        }
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(
          `「我终于想通了！${sc()}这副身子，生来就是为了把主人伺候得舒舒服服的${heart(1)}」`,
        );
        await era.printAndWait(
          `「主人这么厉害，怎么玩我都不会腻！我要拿出第一名的本事好好侍奉你，快把那些烫乎乎的东西全灌进来吧${heart(1)}」`,
        );
        text_style.pop_manual();
        await era.printAndWait(
          `${target_name}脸上绽出能把人融化似的灿烂笑容，张开双臂紧紧搂住${master_name}。`,
        );
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「能变成魔族，真是太赚了${heart(1)}」`);
        text_style.pop_manual();
        await era.printAndWait(
          `反复调教的成果彻底显现，${target_name}已经完全被情欲掌控。`,
        );
        await era.printAndWait(`魔族改造的成效，果然朝着最理想的方向发展了。`);
        // CFLAG:201  = 6（变量语义：CFLAG 族，201）
        chara(target).kojo.初调教 = 6;
        return 1;
      } else {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「主人${heart(1)} 真的太谢谢你啦${heart(1)}」`);
        text_style.pop_manual();
        await era.printAndWait(
          `你刚一推门进屋，${target_name}就欢呼着扑上你的后背，看来她早就守在门口翘首以盼了。`,
        );
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(
          `「多亏成了魔族，以后就能一直、一直给主人献上天下第一的侍奉了${heart(1)}」`,
        );
        await era.printAndWait(
          `「嘻嘻${heart(1)} 谢谢主人${heart(1)} 真是太谢谢你了${heart(1)}」`,
        );
        await era.printAndWait(
          `「魔族的胸部、魔族的小穴、还有魔族的后庭，全身上下全是用来伺候主人的极品宝贝${heart(1)}」`,
        );
        await era.printAndWait(
          `「快点、快点抱紧我啊！我已经忍到极限了，咱们这就来做最痛快的事吧！${heart(1)}」`,
        );
        text_style.pop_manual();
        await era.printAndWait(
          `${target_name}满身的亢奋早就压抑不住，一双魔眼正亮得惊人。`,
        );
        // CFLAG:201  = 6（变量语义：CFLAG 族，201）
        chara(target).kojo.初调教 = 6;
        return 1;
      }
    } else if (
      chara(target).kojo.初调教 < 7 &&
      era.get(`talent:${target}:85`) === 1 &&
      era.get(`talent:${target}:314`) !== 9
    ) {
      era.drawLine();
      text_style.push_manual(text_style.COLORS.memory);
      await era.printAndWait(`「哟，你来啦，主人！」`);
      text_style.pop_manual();
      await era.printAndWait(`${target_name}今天的精气神，看着跟往常不太一样。`);
      text_style.push_manual(text_style.COLORS.memory);
      await era.printAndWait(`「${scf()}、${sc()}有件天大的事要告诉你，你可得听好了！」`);
      text_style.pop_manual();
      await era.printAndWait(
        `${target_name}像一对早就定情的恋人似的，毫不见外地一把抱住你。`,
      );
      text_style.push_manual(text_style.COLORS.memory);
      await era.printAndWait(
        `「那个……${sc()}想来想去，果然还是最喜欢主人了！我爱你，谁也比不上我对你的心意！」`,
      );
      await era.printAndWait(`「我对${sc()}这份感情，可半点掺不了假……你肯定也最宠我吧？」`);
      text_style.pop_manual();
      await era.printAndWait(
        `${target_name}说着又把你搂得更紧，得意洋洋地把脸颊贴上来撒娇。`,
      );
      // CFLAG:201  = 7（变量语义：CFLAG 族，201）
      chara(target).kojo.初调教 = 7;
      return 1;
    } else if (
      era.get(`talent:${target}:314`) === 9 &&
      chara(target).kojo.初调教 < 8 &&
      era.get(`talent:${target}:85`) === 1 &&
      ((era.get(`talent:${target}:76`) || 0) === 0)
    ) {
      era.drawLine();

      if (chara(target).kojo.魔族化 === 1) {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(
          `「怎么会这样……心里居然冒出这种念头……我真讨厌这样吗？不对，我根本不讨厌啊……」`,
        );
        text_style.pop_manual();
        await era.printAndWait(`${target_name}今天的模样明显和平时不同。`);
        await era.printAndWait(
          `一察觉到${master_name}走了进来，她像是终于下定了决心，深吸一口气开了口。`,
        );
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(
          `「${scf()}、${sc()}……那、那个，主人……我好像、真的喜欢上你了！」`,
        );
        text_style.pop_manual();
        await era.printAndWait(
          `这话一出口，连${target_name}自己都吓了一跳，耳根刷地红透了。`,
        );
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「呜……事到如今藏也没用！我就是超级喜欢你，爱惨你了！」`);
        await era.printAndWait(
          `「只要能一直留在你身边，哪怕当只只听你话的宠物，我也认了……反正我肯定是你的头一号！」`,
        );
        text_style.pop_manual();
        await era.printAndWait(
          `满腔情绪再也关不住，${target_name}眼眶一热，泪水滚落下来。`,
        );
        await era.printAndWait(
          `日复一日的调教加上魔族的本能，让${target_name}彻底爱上了${master_name}。`,
        );
        // CFLAG:201  = 8（变量语义：CFLAG 族，201）
        chara(target).kojo.初调教 = 8;
        text_style.pop_manual();
        return 1;
      } else if (chara(target).kojo.魔族化 === 2) {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「回不去故乡也无所谓了……我早就彻底死心啦。」`);
        text_style.pop_manual();
        await era.printAndWait(`${target_name}今天的模样和从前大不一样。`);
        await era.printAndWait(
          `一察觉到${master_name}走了进来，她像是终于拿定了主意，迎着你开了口。`,
        );
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(
          `「我总算搞明白了，${sc()}真正的归宿压根不在别处，就在这里、就在你身边啊。」`,
        );
        text_style.pop_manual();
        await era.printAndWait(
          `${target_name}大步走到${master_name}身前，满眼爱意地把手按在你胸口上。`,
        );
        await era.printAndWait(`她指尖还在不停发抖，看得出来是鼓足了多大勇气才迈出这一步。`);
        await era.printAndWait(
          `真想立刻把这姑娘揽进怀里啊。可她却强忍着扑上来的冲动，自顾自说了下去。`,
        );
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(
          `「现在的主人，就是${sc()}活下去的全部动力${heart(1)}」`,
        );
        await era.printAndWait(
          `「我最喜欢的主人，有我这么卖力侍奉你，你肯定也离不开我了吧？对不对？」`,
        );
        text_style.pop_manual();
        await era.printAndWait(
          `日复一日的调教加上魔族的本能，让${target_name}彻底爱上了${master_name}。`,
        );
        // CFLAG:201  = 8（变量语义：CFLAG 族，201）
        chara(target).kojo.初调教 = 8;
        text_style.pop_manual();
        return 1;
      } else {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(
          `「哈哈……${sc()}真的彻彻底底变成魔族了，这下再也回不了头啦${heart(1)}」`,
        );
        text_style.pop_manual();
        await era.printAndWait(`${target_name}高兴得连眼泪都笑出来了。`);
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「不过这样才好嘛，这样${sc()}就永远不会离开你了！」`);
        text_style.pop_manual();
        await era.printAndWait(`${target_name}难得有些不好意思地笑了笑，干脆利落地扑进了你怀里。`);
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「哼哼，既然都是你的人了，以后我可得更卖力才行……亲爱的${heart(1)}」`);
        text_style.pop_manual();
        // CFLAG:201  = 8（变量语义：CFLAG 族，201）
        chara(target).kojo.初调教 = 8;
        text_style.pop_manual();
        return 1;
      }
    } else if (
      era.get(`talent:${target}:9`) === 1 &&
      chara(target).kojo.初调教 < 9
    ) {
      era.drawLine();
      await era.printAndWait(
        `${target_name}脸上挂着古怪的笑，嘴里颠三倒四地嘀咕着该怎么办才好。`,
      );
      await era.printAndWait(
        `一看见${master_name}推门进来，她整张脸猛地僵死，温热的尿液不受控制地顺着腿根淌了出来。`,
      );
      await era.printAndWait(`${target_name}彻底崩坏的神智，恐怕再也恢复不了了。`);
      // CFLAG:201  = 9（变量语义：CFLAG 族，201）
      chara(target).kojo.初调教 = 9;
      return 1;
    } else if (era_flag.assi < 0) {
      await k1_kojo2(rand); // CALL K1_KOJO2
    } else if (assi === 17) {
      era.drawLine();
      if (era.get(`talent:${assi}:165`)) {
        if (chara(target).kojo.简易助手_0 === 0) {
          if (era.get(`talent:${target}:9`) === 1) {
            await era.printAndWait(`『……主人，这家伙已经彻底玩坏了呢。』`);
          } else if (
            era.get(`talent:${target}:76`) === 1 &&
            chara(target).kojo.初调教 >= 5
          ) {
            text_style.push_manual(text_style.COLORS.memory);
            await era.printAndWait(
              `「哟？今天主人还带了个帮手一起上阵啊？」`,
            );
            text_style.pop_manual();
            await era.printAndWait(
              `${target_name}打量着头一次见面的少女，兴致勃勃地舔了舔嘴唇。${master_name}简单向她介绍了助手${assi_name}。`,
            );
            text_style.push_manual(text_style.COLORS.memory);
            await era.printAndWait(`「哈哈，就凭这个小丫头片子，也想来调教${sc()}？」`);
            text_style.pop_manual();
            await era.printAndWait(
              `她这一笑，${assi_name}立刻不痛快地皱起眉头。`,
            );
            await era.printAndWait(
              `『别看你手脚被绑得动弹不得，嘴倒是挺硬。今天就让你好好见识见识谁在上面吧，原勇者姐姐。${heart(1)}』`,
            );
            if (era.get(`talent:${assi}:76`) === 1) {
              await era.printAndWait(
                `亢奋过头的${assi_name}已经开始忍不住夹紧双腿摩擦。${master_name}按住她的脑袋，示意她先别急着抢跑。`,
              );
            }
          } else if (
            era.get(`talent:${target}:85`) === 1 &&
            chara(target).kojo.初调教 >= 7
          ) {
            await era.printAndWait(
              `一见${master_name}身旁跟着个陌生少女，${target_name}当场就炸了毛，大声喝问起来。`,
            );
            text_style.push_manual(text_style.COLORS.memory);
            await era.printAndWait(`「喂、喂！这丫头是谁啊！你怎么把她带来了！」`);
            text_style.pop_manual();
            await era.printAndWait(
              `${target_name}斜着眼打量过去，摆出一副正宫审视新人的架子。${assi_name}冷哼一声，不满地上前一步。`,
            );
            await era.printAndWait(
              `『摆什么架子呢姐姐，咱们不都是主人的奴隶吗？你在这儿神气给谁看呀？』`,
            );
            text_style.push_manual(text_style.COLORS.memory);
            await era.printAndWait(
              `「话、话是这么说没错……可就凭你这毛丫头，怎么能跟主人的头号宠儿……唔，那个……」`,
            );
            text_style.pop_manual();
            await era.printAndWait(
              `猛然想起自己如今也是奴隶的身份，${target_name}气势一矮，顿时卡了壳。`,
            );
            await era.printAndWait(`『哦呀，我懂了。姐姐这是吃醋了呀。』`);

            if (era.get(`talent:${assi}:85`) === 1) {
              await era.printAndWait(
                `『姐姐应该也爱惨了主人吧？既然如此，不如跟我联手，一起把主人伺候痛快呗${heart(1)}』`,
              );
              await era.printAndWait(
                `${assi_name}话音未落，舔了舔嘴唇，直接把${target_name}按倒在身下。`,
              );
              text_style.push_manual(text_style.COLORS.memory);
              await era.printAndWait(`「喂、别乱摸！放开我！主人还在看着呢，快住手啊！」`);
              text_style.pop_manual();
              await era.printAndWait(
                `『我可爱的好姐姐，别害羞嘛。我会好好调教你的，不过在主人面前，咱们可得公平竞争哦。${heart(1)}』`,
              );
            } else {
              text_style.push_manual(text_style.COLORS.memory);
              await era.printAndWait(
                `「胡、胡说八道！${scf()}、${sc()}才没有吃醋！我堂堂勇者怎么会跟小丫头计较！」`,
              );
              text_style.pop_manual();
              await era.printAndWait(
                `『我可爱的好姐姐，嘴硬可不好哦。我会好好调教你的，不过在主人面前，咱们可得公平竞争哦。${heart(1)}』`,
              );
              await era.printAndWait(
                `${assi_name}说着，伸出舌尖舔了舔唇角，坏笑着把${target_name}推倒在地。`,
              );
            }
          } else {
            await era.printAndWait(
              `今天${master_name}牵着助手${assi_name}一同走了进来。`,
            );
            text_style.push_manual(text_style.COLORS.memory);
            await era.printAndWait(
              `「等一下……这孩子不是附近村里失踪的女孩吗！她姐姐当初还哭着求我帮她找人呢！」`,
            );
            text_style.pop_manual();
            await era.printAndWait(`『哦，原来是那事儿啊……我早就把姐姐忘得一干二净了。』`);
            await era.printAndWait(
              `${assi_name}略微仰起脸，像是在说别人的闲事般轻描淡写。`,
            );
            await era.printAndWait(
              `『反正我压根不想回那个破村子。再说了，今天我可是作为主人的助手，专程来调教「原」勇者大人的哦。』`,
            );
            await era.printAndWait(
              `${assi_name}一把捏住${target_name}的乳房，毫不留情地用力拧转起来。`,
            );
            text_style.push_manual(text_style.COLORS.memory);
            await era.printAndWait(`「唔、呃……混蛋……放手……啊啊啊！」`);
            text_style.pop_manual();
            await era.printAndWait(
              `听着${target_name}痛得变了调的惨叫，${assi_name}得意地勾起嘴角。`,
            );
            await era.printAndWait(
              `瞧着眼前这出好戏，${master_name}满意地笑了起来。`,
            );
          }
          // CFLAG:202  = 1（变量语义：CFLAG 族，202）
          chara(target).kojo.简易助手_0 = 1;
          return 1;
        } else if (
          chara(target).kojo.简易助手_0 === 1 &&
          game.kojo.口上开关 === 2
        ) {
          if (era.get(`talent:${target}:9`) === 1) {
            await era.printAndWait(
              `『主人，这件彻底坏掉的玩具，就这么放着不管也没关系吗？』`,
            );
          } else if (era.get(`talent:${target}:85`) === 1) {
            await era.printAndWait(
              `今天${master_name}又牵着助手${assi_name}走了进来。`,
            );
            text_style.push_manual(text_style.COLORS.memory);
            await era.printAndWait(`「呜……你怎么又把这难缠的小丫头带过来了啊……」`);
            text_style.pop_manual();
            await era.printAndWait(`${target_name}一脸头疼，干脆闭上眼睛眼不见为净。`);
            await era.printAndWait(
              `『别闭眼躲着我呀，我可是最喜欢欺负可爱的好姐姐了${heart(1)}』`,
            );
            text_style.push_manual(text_style.COLORS.memory);
            await era.printAndWait(`「喂！别乱碰那里！快、快住手啊！」`);
            text_style.pop_manual();
            await era.printAndWait(
              `${target_name}当着${master_name}的面，被少女毫不客气地百般戏弄。`,
            );

            if (era.get(`abl:${target}:17`) >= 3) {
              await era.printAndWait(
                `『瞧啊姐姐，咱们亲爱的主人，好像特别想看我们把最见不得人的地方亮出来呢。』`,
              );
              await era.printAndWait(
                `${assi_name}凑到${target_name}耳边，压低声音坏笑着挑唆。`,
              );
              await era.printAndWait(
                `${target_name}涨红了脸坐到地上，双腿大张摆出M字，还故意挺起腰肢向${master_name}炫耀邀宠。`,
              );
              text_style.push_manual(text_style.COLORS.memory);
              await era.printAndWait(
                `「看、看好了主人！${sc()}这里才不是输给这丫头，只是被主人盯着看，就已经湿得一塌糊涂了啊……」`,
              );
              text_style.pop_manual();
              await era.printAndWait(
                `『噗嗤，姐姐这副模样真够可爱的，太棒了${heart(1)}』`,
              );
            } else if (era.get(`abl:${target}:17`) >= 1) {
              await era.printAndWait(
                `『瞧啊姐姐，主人正等着看你最害羞的地方呢${heart(1)}』`,
              );
              await era.printAndWait(
                `${assi_name}从背后抱住${target_name}，双手从下方托起她饱满的胸乳，故意挺到${master_name}眼前。`,
              );
              text_style.push_manual(text_style.COLORS.memory);
              await era.printAndWait(
                `「唔啊……啊啊啊！别托这么高……全被主人看光啦！${heart(1)}」`,
              );
              text_style.pop_manual();
              await era.printAndWait(`『嘻嘻，姐姐脸红的样子真可爱呀${heart(1)}』`);
            } else {
              await era.printAndWait(
                `『瞧啊姐姐，咱们该给主人展示最害羞的地方了${heart(1)}』`,
              );
              await era.printAndWait(
                `${assi_name}从背后扣住${target_name}，强行把她的双腿掰开，摆出彻底敞露给${master_name}看的姿势。`,
              );
              text_style.push_manual(text_style.COLORS.memory);
              await era.printAndWait(`「唔啊……不行！快放开我，别让主人看这种地方！」`);
              text_style.pop_manual();
              await era.printAndWait(`『啧，还这么放不开呀？看来姐姐欠的调教还多着呢。』`);
            }
          } else if (era.get(`talent:${target}:76`) === 1) {
            await era.printAndWait(
              `今天${master_name}又牵着助手${assi_name}走了进来。`,
            );
            text_style.push_manual(text_style.COLORS.memory);
            await era.printAndWait(
              `「哈哈，${assi_name}小妹妹，今天也来陪我较量啦？${heart(1)}」`,
            );
            text_style.pop_manual();
            await era.printAndWait(
              `${target_name}轻咬下唇，眼角眉梢尽是按捺不住的浪荡笑意。`,
            );
            if (era.get(`talent:${assi}:76`) === 1) {
              await era.printAndWait(
                `『那是当然，今天也要好好「玩」一场，不爽到骨头酥掉可不算完哦${heart(1)}』`,
              );
            }
            text_style.push_manual(text_style.COLORS.memory);
            await era.printAndWait(
              `「求之不得！来啊，${assi_name}尽管放马过来，看谁先把主人伺候服帖了${heart(1)}」`,
            );
            text_style.pop_manual();
            await era.printAndWait(
              `瞧着${target_name}一见少女便热情张开双臂索欢的架势，${master_name}对即将上演的好戏期待不已。`,
            );
          } else {
            await era.printAndWait(
              `今天${master_name}又牵着助手${assi_name}走了进来。`,
            );
            text_style.push_manual(text_style.COLORS.memory);
            await era.printAndWait(
              `「居然又把这小丫头带来助阵……哼，堂堂魔王，还真是不知羞耻！」`,
            );
            text_style.pop_manual();
            await era.printAndWait(
              `在少女面前，${target_name}死活不肯丢了勇者的硬气架子，冲${master_name}扯出个逞强的冷笑。`,
            );
            await era.printAndWait(`『哎呀，勇者姐姐该不会一直在盼着我来吧？』`);
            await era.printAndWait(
              `${assi_name}挂着促狭的好色笑容，把脸凑到了${target_name}跟前。`,
            );
            text_style.push_manual(text_style.COLORS.memory);
            await era.printAndWait(`「胡、胡扯什么！谁会盼着见你啊……」`);
            text_style.pop_manual();

            if (era.get(`abl:${target}:33`) >= 3) {
              await era.printAndWait(
                `${target_name}嘴上矢口否认，眼眶却泛起水光，露出了掩不住的眼馋神色。`,
              );
              await era.printAndWait(
                `『啊哈哈，勇者大人居然摆出这种表情呀${heart(1)} 好吧，今天就让我把你喂个饱！』`,
              );
              await era.printAndWait(
                `${target_name}被少女扑倒在地，喉咙里竟溢出几声畅快的轻叹。`,
              );
            } else if (era.get(`abl:${target}:22`) >= 1) {
              await era.printAndWait(
                `${target_name}嘴上硬撑着，身子却扭扭捏捏的，眼神不自觉飘向了自己的脚尖。`,
              );
              await era.printAndWait(`『勇者大人嘴上可真不老实呢。』`);
              await era.printAndWait(
                `${target_name}半推半就地被少女压倒，喉间挤出羞恼难耐的喘息。`,
              );
            } else {
              await era.printAndWait(
                `${target_name}拼命别过脸去，死活不肯正眼看${assi_name}。`,
              );
              await era.printAndWait(`『别躲嘛，很快就会让你痛快起来的${heart(1)}』`);
              await era.printAndWait(
                `${target_name}被少女压在身下，死死咬紧下唇硬扛着。`,
              );
            }
          }
          return 1;
        }
      } else {
        await k1_kojo2(rand); // CALL K1_KOJO2
      }
    } else {
      await k1_kojo2(rand); // CALL K1_KOJO2
    }
  },
  TIER.NORMAL,
);

// k1_kojo2
async function k1_kojo2(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const target_name = chara_callname(target);
  const sc = () => self_call(target);
  const scf = () => self_call_first(target);

  if (era.get(`talent:${target}:9`) === 1 && game.kojo.口上开关 === 2) {
    era.drawLine();
    await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「咿……咿呀……不要过来……咿啊……咿！」`);
    await era.printAndWait(
      `神智已经彻底崩溃的${target_name}，显然不可能再给出什么正常的反应了。`,
    );
    return 1;
  } else if (era.get(`mark:${target}:3`) === 3 && game.kojo.口上开关 === 2) {
    era.drawLine();
    await era.printAndWait(`「迟早有一天，我绝对会亲手宰了你！」`);
    await era.printAndWait(`${target_name}双眼喷火，满眼都是毫不掩饰的杀气。`);
    return 1;
  } else if (
    ((era.get(`mark:${target}:2`) || 0) === 0) &&
    game.kojo.口上开关 === 2 &&
    ((era.get(`talent:${target}:85`) || 0) === 0) &&
    ((era.get(`talent:${target}:76`) || 0) === 0)
  ) {
    era.drawLine();
    if (era.get(`talent:${target}:11`)) {
      await era.printAndWait(`「真是下作透顶！离我远点，别再凑过来了！」`);
      await era.printAndWait(`${target_name}昂首挺胸，毫不畏惧地瞪着你。`);
    } else if (era.get(`talent:${target}:13`)) {
      await era.printAndWait(`「切，阴魂不散，又跑来找虐了吗？」`);
      await era.printAndWait(`${target_name}皱起眉，一脸遇上烦人苍蝇的表情和你对峙着。`);
    } else {
      await era.printAndWait(`「哼，省省力气吧，你那些花招对我压根没用。」`);
      await era.printAndWait(`${target_name}摆出纹丝不动的架势，底气十足地和你对峙着。`);
    }
    return 1;
  } else if (
    era.get(`mark:${target}:2`) === 1 &&
    game.kojo.口上开关 === 2 &&
    ((era.get(`talent:${target}:85`) || 0) === 0) &&
    ((era.get(`talent:${target}:76`) || 0) === 0)
  ) {
    era.drawLine();
    if (era.get(`talent:${target}:11`)) {
      await era.printAndWait(`「少开玩笑了！这种无聊把戏你到底要玩到什么时候！」`);
      await era.printAndWait(
        `可与硬气的狠话相反，${target_name}却心虚地挪开了目光。`,
      );
    } else if (era.get(`talent:${target}:13`)) {
      await era.printAndWait(`「差不多行了吧……你也该知难而退了，再折腾下去也没意思吧？」`);
      await era.printAndWait(`${target_name}呼吸乱了拍子，身子也跟着僵硬起来。`);
      await era.printAndWait(`紧接着她双腿止不住地打颤，连站都快站不稳了。`);
    } else {
      await era.printAndWait(`「每次都来这一套……你也差不多该收手了吧。」`);
      await era.printAndWait(`${target_name}盯着你的眼睛，底气不足地嘀咕了一句。`);
    }
    return 1;
  } else if (
    era.get(`mark:${target}:2`) === 2 &&
    game.kojo.口上开关 === 2 &&
    ((era.get(`talent:${target}:85`) || 0) === 0) &&
    ((era.get(`talent:${target}:76`) || 0) === 0)
  ) {
    era.drawLine();
    await era.printAndWait(`「……行了，我认栽。照你说的摆好姿势就行了吧？」`);
    await era.printAndWait(`${target_name}像是懒得再做无用功，干脆把身子彻底敞露在你眼前。`);
    return 1;
  } else if (
    era.get(`mark:${target}:2`) === 3 &&
    ((era.get(`talent:${target}:85`) || 0) === 0) &&
    game.kojo.口上开关 === 2 &&
    ((era.get(`talent:${target}:76`) || 0) === 0)
  ) {
    era.drawLine();
    await era.printAndWait(`「……我知道了，主人。」`);
    if (era.get(`talent:${target}:77`) === 1) {
      await era.printAndWait(
        `「${scf()}、${sc()}这条不争气的色情后庭……居然这么盼着被你狠狠侵犯……」`,
      );
    }
    switch (era.get(`talent:${target}:300`)) {
      case 1: {
        await era.printAndWait(
          `${target_name}红着脸，指尖轻轻卷弄着自己金色的发梢。`,
        );
        break;
      }
      case 2: {
        await era.printAndWait(
          `${target_name}红着脸，指尖轻轻卷弄着自己栗色的发梢。`,
        );
        break;
      }
      case 3: {
        await era.printAndWait(
          `${target_name}红着脸，指尖轻轻卷弄着自己黑色的发梢。`,
        );
        break;
      }
      case 4: {
        await era.printAndWait(
          `${target_name}红着脸，指尖轻轻卷弄着自己赤色的发梢。`,
        );
        break;
      }
      case 5: {
        await era.printAndWait(
          `${target_name}红着脸，指尖轻轻卷弄着自己银色的发梢。`,
        );
        break;
      }
      case 6: {
        await era.printAndWait(
          `${target_name}红着脸，指尖轻轻卷弄着自己青色的发梢。`,
        );
        break;
      }
      case 7: {
        await era.printAndWait(
          `${target_name}红着脸，指尖轻轻卷弄着自己绿色的发梢。`,
        );
        break;
      }
    }
    return 1;
  } else if (era.get(`talent:${target}:76`) === 1 && game.kojo.口上开关 === 2) {
    era.drawLine();

    if (era.get(`talent:${target}:314`) === 9) {
      if (rand_n(3) === 0) {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「哈啊${heart(1)} 主人，你可算来了！我都等急了${heart(1)}」`);
        text_style.pop_manual();
        await era.printAndWait(`${target_name}双眸亮得惊人，眼里满是跃跃欲试的亢奋。`);
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(
          `「侍奉时间到${heart(1)} 今天也要拿出第一名的劲头${heart(1)} 把主人从头到脚伺候爽${heart(1)}」`,
        );
        if (era.get(`talent:${target}:77`) === 1) {
          text_style.push_manual(text_style.COLORS.memory);
        }
        await era.printAndWait(
          `「喂${heart(1)} 别磨蹭了，快来验验${sc()}这条魔族淫臀的侍奉绝活吧${heart(1)}」`,
        );
        text_style.pop_manual();
        text_style.pop_manual();
      } else if (rand_n(2) === 0) {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「喂喂，主人，往上看呀${heart(1)}」`);
        text_style.pop_manual();
        await era.printAndWait(
          `${target_name}得意地扑扇着翅膀，呼呼地浮在半空等着你。`,
        );
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(
          `「咱们就在半空中来一发怎么样？绝对刺激又带劲！诶，嫌太累不想试？切，真扫兴啊。」`,
        );
        text_style.pop_manual();
      } else {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(
          `「啊，主人来啦${heart(1)} 快让我好好伺候你吧${heart(1)}」`,
        );
        text_style.pop_manual();
        await era.printAndWait(
          `${target_name}像条热情过头的小狗似的凑上来，伸长舌头绕着你的脸舔个不停。`,
        );
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(
          `「呼……这股味道，主人你也早就起兴致了吧${heart(1)} 看来我今天的侍奉稳赢了${heart(1)}」`,
        );
        text_style.pop_manual();
      }
    } else {
      if (rand_n(3) === 0) {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「主人，快让我多伺候你几回吧！我今天状态好着呢${heart(1)}」`);
        text_style.pop_manual();
        await era.printAndWait(`${target_name}一把抱住你，带着几分炫耀似的甜腻嗓音在你耳边吹气。`);
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(
          `「嘴巴、胸口、下面，想用哪儿都随你挑，保证哪一项都是头等手艺${heart(1)}」`,
        );
        if (era.get(`talent:${target}:77`) === 1) {
          text_style.push_manual(text_style.COLORS.memory);
        }
        await era.printAndWait(
          `「啊哈${heart(1)} 尤其是${sc()}这条骚浪的后庭，夹起来绝对让你爽上天${heart(1)}」`,
        );
        text_style.pop_manual();
        text_style.pop_manual();
      } else if (rand_n(2) === 0) {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「太好了！主人今天果然来了${heart(1)}」`);
        text_style.pop_manual();
        await era.printAndWait(
          `刚一听见你进门的动静，${target_name}立刻风风火火地迎了上来。`,
        );
        await era.printAndWait(
          `看来她早就憋得发情了，床单上还能清楚看见她刚才偷偷自慰留下的湿痕。`,
        );
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(
          `「哈啊${heart(1)} 快摸摸${sc()}这里，我早就热身完毕，随时等着你大干一场呢！」`,
        );
        text_style.pop_manual();
      } else {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(
          `「唔……真是拿你没办法，主人，没有你喂饱，${sc()}这股火气压根消不下去啊${heart(1)}」`,
        );
        text_style.pop_manual();
        await era.printAndWait(`${target_name}眉飞色舞地凑到你跟前，一副任君采撷的得意模样。`);
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「看好了，今天绝对给你献上满满当当的头牌侍奉${heart(1)}」`);
        text_style.pop_manual();
      }
    }
    return 1;
  } else if (era.get(`talent:${target}:85`) === 1 && game.kojo.口上开关 === 2) {
    era.drawLine();

    if (era.get(`talent:${target}:314`) === 9) {
      if (rand_n(3) === 0) {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「哼哼，小穴早就做好准备等你大驾光临啦${heart(1)}」`);
        text_style.pop_manual();
        await era.printAndWait(`${target_name}嘴上逞强，脸颊却红透了，扭着腰怎么也安分不下来。`);
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「今天也要多做点色色的事才行，听见没有？喂，别光笑不说话啊！」`);
        text_style.pop_manual();
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${target_name}张开双臂，夸张地朝你飞扑了过来。`);
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(
          `「我已经忍到极限了！等不及啦，浑身烫得要命♪」`,
        );
        if (era.get(`talent:${target}:77`) === 1) {
          await era.printAndWait(
            `「呜啊……糟糕，光是闻到你的味道，我的后庭就痒得受不了……快、快点来欺负我吧${heart(1)}」`,
          );
        }
        await era.printAndWait(
          `「哈……哈啊……真的撑不住了，主人快抱紧我${heart(1)}」`,
        );
        text_style.pop_manual();
      } else {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「哼哼，我今天可是乖乖待在屋里等你的，够听话吧！」`);
        text_style.pop_manual();
        await era.printAndWait(
          `${target_name}涨红着脸，两条大腿忍不住互相磨蹭起来。`,
        );
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「既然我表现这么拿第一，你是不是该多给点奖励啊？快点嘛！」`);
        text_style.pop_manual();
      }
    } else {
      if (rand_n(3) === 0) {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「你可算来了，再晚一步我都要等不及自己动手了！」`);
        text_style.pop_manual();
        await era.printAndWait(
          `${target_name}半开玩笑地扑哧一笑，大大方方把身子靠进了你怀里。`,
        );
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「行了别愣着，快多疼疼我、做点舒服的事吧，嗯？」`);
        text_style.pop_manual();
      } else if (rand_n(2) === 0) {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「今天也要把我当头号宝贝好好疼爱哦，主人！」`);
        text_style.pop_manual();
        await era.printAndWait(`${target_name}像个得意洋洋的恋人似的凑近你，亮晶晶地望着你。`);
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「哇……才刚贴上来就硬成这样啦？看来主人果然最迷我了${heart(1)}」`);
        text_style.pop_manual();
      } else {
        await era.printAndWait(`${target_name}一把抱住你，理直气壮地蹭上来撒娇。`);
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「再抱紧点嘛，快亲我一下！」`);
        if (era.get(`talent:${target}:77`) === 1) {
          await era.printAndWait(
            `「呜……${sc()}的后面……后庭痒得发慌，快受不了了${heart(1)}」`,
          );
        }
        await era.printAndWait(`「${sc()}已经彻底忍不住啦，快点嘛♪」`);
        text_style.pop_manual();
      }
      text_style.pop_manual();
    }
    return 1;
  }
  return 0;
}

// EVENTEND NORMAL 档
on(
  'EVENTEND',
  async () => {
    const target = era_flag.target;
  if ((era.get(`ex_talent:${target}:2`) || 0) !== 0) return 0;
  if (((era.get(`talent:${target}:220`) || 0) !== 0 || (target >= 201 && target <= 210) || target === 100) && (era.get(`ex_talent:${target}:2`) || 0) === 0) return 0;
    const target_name = chara_callname(target);
    const master_name = chara_name(MASTER);

    if (game.kojo.口上开关 <= 0) {
      return 0;
    }
    if (era.get(`talent:${target}:161`) !== 1) {
      return 0;
    }

    if (era.get(`base:${target}:0`) <= 0) {
      return 0;
    }

    if (era.get(`talent:${target}:9`) === 1) {
      era.drawLine();
      await era.printAndWait(`「嘻嘻……嘻嘻嘻！啊、呜……咕咿……」`);
      await era.printAndWait(
        `${target_name}浑身上下沾满了污秽，${master_name}只得叫来女仆收拾屋子，顺便替她擦洗身子。`,
      );
      return 1;
    } else if (
      era.get(`mark:${target}:3`) === 3 &&
      ((era.get(`talent:${target}:85`) || 0) === 0) &&
      ((era.get(`talent:${target}:76`) || 0) === 0)
    ) {
      era.drawLine();
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「切，就这点花样？无聊透顶。」`);
      return 1;
    } else if (
      ((era.get(`mark:${target}:2`) || 0) <= 1) &&
      ((era.get(`talent:${target}:85`) || 0) === 0) &&
      ((era.get(`talent:${target}:76`) || 0) === 0)
    ) {
      era.drawLine();
      await era.printAndWait(`「怎么，这就收手了？我还以为魔王有多厉害呢。」`);
      return 1;
    } else if (
      era.get(`mark:${target}:2`) === 2 &&
      ((era.get(`talent:${target}:85`) || 0) === 0) &&
      ((era.get(`talent:${target}:76`) || 0) === 0)
    ) {
      era.drawLine();
      await era.printAndWait(`「……手艺倒还算凑合。不过想让我服软，你还早一百年呢！」`);
      return 1;
    } else if (
      era.get(`mark:${target}:2`) === 3 &&
      ((era.get(`talent:${target}:85`) || 0) === 0) &&
      ((era.get(`talent:${target}:76`) || 0) === 0)
    ) {
      era.drawLine();
      await era.printAndWait(`「呼……总算肯放过我了……不过我可没算输给你啊。」`);
      return 1;
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      era.get(`base:${target}:0`) >= 500
    ) {
      era.drawLine();

      if (era.get(`talent:${target}:314`) === 9) {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「唔，这就结束了？我浑身还烫着呢，快感压根没过够瘾啊！」`);
        text_style.pop_manual();
      } else {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(
          `「喂喂，这点分量可远远不够！我的侍奉才刚热身呢，再来几轮换着花样玩吧${heart(1)}」`,
        );
        text_style.pop_manual();
      }
      return 1;
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      ((era.get(`base:${target}:0`) || 0) <= 500)
    ) {
      era.drawLine();

      if (era.get(`talent:${target}:314`) === 9) {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「哈啊……彻底爽透了……这局算咱们打成平手${heart(1)}」`);
        text_style.pop_manual();
      } else {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「呼……哈……看你这副表情，肯定被我伺候得心满意足了吧${heart(1)}」`);
        text_style.pop_manual();
      }
      return 1;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      era.get(`base:${target}:0`) >= 500
    ) {
      era.drawLine();

      if (era.get(`talent:${target}:314`) === 9) {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「唔，怎么这就停了？我还精神着呢，再多陪我折腾一会儿嘛！」`);
        text_style.pop_manual();
      } else {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「再激烈点我也能轻松接住哦？唔呼呼，毕竟我可是你最宠的头一号嘛！」`);
        text_style.pop_manual();
      }
      return 1;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      ((era.get(`base:${target}:0`) || 0) <= 500)
    ) {
      era.drawLine();

      if (era.get(`talent:${target}:314`) === 9) {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(
          `「哈……啊……脑子里早就乱成一团浆糊了……呜啊……${heart(1)}」`,
        );
        text_style.pop_manual();
      } else {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`「呼……我、我才没累趴下呢……只要主人想，随时还能再来一轮${heart(1)}」`);
        text_style.pop_manual();
      }
      return 1;
    }
    return 0;
  },
  TIER.NORMAL,
);

// kojo_message_com_1

// === Wave 3A: 女魔王三态体格分流表（female / dildo；penis 保持原分支不变） ===
const ROD_CFLAG_SLOT_K1 = {
  30: 331, 31: 332, 32: 333, 33: 334,
  69: 364, 80: 381,
  123: 360, 124: 365, 125: 361, 126: 362, 127: 363,
};

const ROD_BRANCH_K1 = {
  "30": {
    "female": {
      "first": {
        "lewd": [
          "「哼哼，原来你也是女孩子呀？正好，让你见识见识什么叫第一名的指上功夫♡」",
          "{T}挑眉坏笑，修长灵活的指腹精准按上{P}湿润的花核轻轻揉转。"
        ],
        "love": [
          "「别看我平时拿剑，手上的巧劲可一点不差，保准把你伺候得舒舒服服的♡」",
          "{T}带着几分小得意弯起眼角，指尖温柔又准确地摩挲着{P}的花唇。"
        ],
        "warm": [
          "「先说好，只是顺着你的意思轻轻揉两下……咦，怎么一下子就湿成这样了？」",
          "{T}嘴上硬撑，手指却不由自主放轻了分寸，专注地打转抚弄。"
        ],
        "resist": [
          "「哈？让我亲手摸另一个女人的那里……别开玩笑了！喂，别突然发抖啊！」",
          "{T}耳根微红，手下僵硬地碰了碰{P}湿润的秘处。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「哈，才揉两下腰就绷紧了，看来我这双手的本事又见长了嘛♡」",
            "{T}得意地舔了舔唇角，指腹加快速度在花核周围打转。"
          ],
          [
            "「别躲呀，往哪儿缩呢？今天非用这双手把你弄得服服帖帖不可♡」"
          ]
        ],
        "love": [
          [
            "「怎么样，比你自己弄舒服多了吧？想让我按重一点还是轻一点，直说就是♡」"
          ]
        ],
        "warm": [
          [
            "「嘴上装镇定，底下水都快顺着我指缝流出来了……我手艺还不赖吧？」"
          ]
        ],
        "resist": [
          [
            "「真是麻烦，自己动手不就完了，非要拉着我帮你揉……」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「哟，腰上还绑了根假阳具？行啊，看我怎么用手把这玩意儿玩出花样来♡」",
          "{T}兴致勃勃地握住{P}腰间的光滑假具，利落地上下搓动，带得绑带一紧一松。"
        ],
        "love": [
          "「虽然是根冰凉的假具，可只要我手劲拿捏得准，照样能通过底座让你飘飘欲仙♡」",
          "{T}自信一笑，五指稳稳拢住假具，顺着光滑表面熟练推拉。"
        ],
        "warm": [
          "「对着一根假具上下撸动……真亏你想得出来，不过底座传过去的动静好像挺管用？」",
          "{T}观察着{P}的神色，手腕灵活地调整着按压角度。"
        ],
        "resist": [
          "「腰间绑着根硬邦邦的假物还要我用手搓……你脑子里整天都在想什么啊！」",
          "{T}翻了个白眼，没好气地握住假具生硬地推了几下。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「哼哼，别看它是根假具，被我这么一压一拉，你腰杆都软了吧♡」",
            "{T}坏笑着加快手速，刻意让假具底座紧贴着{P}的秘处反复碾压。"
          ],
          [
            "「光滑表面全沾满水渍了，抓着越来越顺手呢♡可别这么快就求饶哦。」"
          ]
        ],
        "love": [
          [
            "「绑带没勒疼你吧？看我这手法，保准比真家伙还让你受用♡」"
          ]
        ],
        "warm": [
          [
            "「手腕这么一转，你的呼吸就乱了一拍……看来我找准门道了。」"
          ]
        ],
        "resist": [
          [
            "「搓一根冰凉假物有什么意思，差不多就得了，我手都酸了。」"
          ]
        ]
      }
    }
  },
  "32": {
    "female": {
      "first": {
        "lewd": [
          "「想用我的双乳蹭你下面？哼哼，我这副好身材可不是白长的，好好享受吧♡」",
          "{T}得意地俯低身子，将饱满柔软的双乳贴紧{P}湿润的秘处上下揉磨。"
        ],
        "love": [
          "「用胸口贴着你最敏感的地方慢慢蹭……怎么样，是不是软得让你舍不得推开♡」",
          "{T}笑意明朗，双手托起双乳细细包覆住{P}的花唇轻压。"
        ],
        "warm": [
          "「拿胸口去蹭那里实在太乱来了……好啦好啦，我动作轻点就是。」",
          "{T}红着脸压低上身，试探着用双乳蹭过{P}的大腿根。"
        ],
        "resist": [
          "「哈？让我拿胸口往你下面贴？少得意忘形了！……喂，别乱动腰啊！」",
          "{T}咬牙瞪了一眼，极其不情愿地让双乳贴上{P}的秘处。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「哈哈，蜜液都顺着我的乳沟流下来了！被我用胸口夹磨的滋味很过瘾吧♡」",
            "{T}神采飞扬地加速起伏，双乳把{P}的花核压得阵阵发软。"
          ]
        ],
        "love": [
          [
            "「胸口紧贴着你的地方一起发热，这种感觉还不赖嘛♡再多蹭一会儿？」"
          ]
        ],
        "warm": [
          [
            "「看你眼睛都眯起来了，看来我这对胸口还真挺合你胃口。」"
          ]
        ],
        "resist": [
          [
            "「胸口全被你弄得湿答答的，真是吃大亏了……」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「要把腰间这根假阳具夹进我胸口里？哼哼，看我怎么用这对柔软把它彻底吞没♡」",
          "{T}自信满满地拢紧双乳，将光滑坚硬的假具牢牢夹在深沟中上下滑动。"
        ],
        "love": [
          "「假具凉丝丝的，夹在我胸口里很快就能暖和起来♡放心，包在我身上！」",
          "{T}弯起眼角，双手托着双乳利落地顺着假具上下挤压。"
        ],
        "warm": [
          "「夹着一根硬质假具上下磨蹭……倒也不算太难，你腰稳住别乱晃。」",
          "{T}抿唇找准角度，合拢胸口顺着光滑表面滑动。"
        ],
        "resist": [
          "「拿硬邦邦的假物往我胸口里顶，硌得生疼！快拿开点！」",
          "{T}蹙眉抱怨，勉强托住双乳夹着假具蹭了几下。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「哼哼，假具在我乳沟里进进出出的，底座跟着一震一震，你早就受不了了吧♡」",
            "{T}得意地加快胸口起伏，滑腻的假具在双乳间畅通无阻。"
          ]
        ],
        "love": [
          [
            "「怎么样，被我胸口夹着假具伺候，是不是比单靠自己爽快多了♡」"
          ]
        ],
        "warm": [
          [
            "「抹匀润滑之后顺滑多了，你看，我学得很快吧？」"
          ]
        ],
        "resist": [
          [
            "「这假具又硬又滑，蹭得胸口发红，差不多该收手了吧。」"
          ]
        ]
      }
    }
  },
  "33": {
    "female": {
      "first": {
        "lewd": [
          "「腿心贴着腿心互相研磨吗？哼哼，要比谁先软倒的话，我可不会输给你哦♡」",
          "{T}兴致高昂地跨坐贴近，将自己湿软的秘处牢牢抵住{P}的花唇前后蹭动。"
        ],
        "love": [
          "「咱们两个这样毫无缝隙地贴在一起摩擦，心跳都快合拍了呢♡」",
          "{T}笑着扶住{P}的肩，腰肢轻快而有力地上下研磨。"
        ],
        "warm": [
          "「把秘处直接贴在一起蹭……喂，才碰上怎么就滑成这样了，慢一点！」",
          "{T}颊边飞红，嘴上提醒着，腰胯却配合地贴紧移动。"
        ],
        "resist": [
          "「两个女人腿绞在一起像什么样子！快松开……唔，蹭到奇怪的地方了！」",
          "{T}满脸不服，扭动间反而让两处花唇磨得更紧。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「哈啊♡花核撞在一起的感觉太带劲了！别松劲，咱们看谁先撑不住♡」",
            "{T}眼波发亮，贴紧{P}加快腰胯摆动，蜜液在腿间越磨越多。"
          ]
        ],
        "love": [
          [
            "「这样抱着你互相取暖磨蹭，比我想象中还要舒服百倍呢♡」"
          ]
        ],
        "warm": [
          [
            "「腿根都滑得快贴不住了……喂，你别故意往我最敏感的地方顶啊。」"
          ]
        ],
        "resist": [
          [
            "「唔……可恶，怎么越躲蹭得越厉害，别得意啊你！」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「让我用大腿夹住这根假阳具磨蹭？哼哼，就凭我这腿力，保准夹得你腰都直不起来♡」",
          "{T}自信地并拢修长双腿，将光滑假具严实夹在腿缝中前后滑动。"
        ],
        "love": [
          "「硬硬的假具夹在腿心来回滑过，连我都跟着心痒痒的♡你觉得这松紧正好吗？」",
          "{T}唇角含笑，收紧大腿内侧顺着假具流畅摆腰。"
        ],
        "warm": [
          "「不放进去，只在腿缝里夹着磨吗……好吧，这样我还能应付得来。」",
          "{T}夹紧腿根，试探着前后滑动磨蹭冰凉的假具。"
        ],
        "resist": [
          "「把一根硬假具夹在腿间蹭来蹭去，真亏你想得出这种折腾人的玩法！」",
          "{T}咬牙夹紧双腿，僵硬地前后挪动。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「哼哼，假具圆头每滑过我腿心一次，你绑带那边就跟着猛颤一下呢♡谁先认输还不一定哦！」",
            "{T}大笑着加快摆腰，湿滑的腿缝将假具裹得严严实实。"
          ]
        ],
        "love": [
          [
            "「被我的蜜液润湿之后，假具滑得飞快呢♡底座蹭得舒服吧？」"
          ]
        ],
        "warm": [
          [
            "「这假具太滑了，我得多用点腿力才夹得稳……你别突然挺腰啊。」"
          ]
        ],
        "resist": [
          [
            "「唔……硬邦邦的圆头老是刮到腿心，别顶得那么起劲！」"
          ]
        ]
      }
    }
  },
  "69": {
    "female": {
      "first": {
        "lewd": [
          "「互相舔对方的秘处？正合我意，今天咱们就比比谁的唇舌本事更强♡」",
          "{T}毫不示弱地伏低身子，一边迎受腿间舔舐，一边灵巧地吻上{P}的花核。"
        ],
        "love": [
          "「一边被你舔着，一边亲口侍奉你……哼哼，可别被我先弄得讨饶哦♡」",
          "{T}眼角含笑，舌尖精准地拨开{P}湿润的花唇细细舔弄。"
        ],
        "warm": [
          "「互相用嘴什么的……呀！你先别舔得那么急，我都快分心了！」",
          "{T}腰肢一颤，赶忙稳住心神低头回敬起{P}。"
        ],
        "resist": [
          "「这种互相把脸埋进腿间的姿势太丢人了！喂，别突然伸舌头啊！」",
          "{T}涨红了脸，手忙脚乱地凑近{P}的秘处笨拙轻舔。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡你下面舔得不错嘛，不过我这边也不会留手的！接招吧♡」",
            "{T}在快意中不服输地加快舌尖打转，引得{P}连连轻颤。"
          ]
        ],
        "love": [
          [
            "「唔……两个人一起颤抖着互相伺候，这种滋味真让人上瘾呢♡」"
          ]
        ],
        "warm": [
          [
            "「哈啊……你别专挑我弱点舔呀，我这边的舌头都快跟不上了。」"
          ]
        ],
        "resist": [
          [
            "「唔呜……卑鄙，趁我顾着伺候你的时候偷袭下面！」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「一边舔我下面，一边把假阳具塞进我嘴里？哼哼，这点挑战可难不倒我♡」",
          "{T}神气地启唇含住光滑假具，迎着腿间的湿润舔舐卖力吞吐。"
        ],
        "love": [
          "「唔嗯……下面被你舔得直发麻，嘴里含着假具我也照样能伺候好你♡」",
          "{T}弯眼含笑，唇舌灵巧地绕着假具前端打转。"
        ],
        "warm": [
          "「下面好痒，嘴里还要含着这根硬假具……喂，你舔慢点，我差点咬到了！」",
          "{T}手扶床沿稳住身子，努力张口吞吐冰凉的假物。"
        ],
        "resist": [
          "「唔！一边弄我下面一边拿假具堵我嘴，你存心不让我开口反驳吧！」",
          "{T}气恼地瞪了瞪眼，含着假具含糊抗议。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡别以为舔软我下面就能占上风，看我把这根假具含得水滑透亮♡」",
            "{T}越战越勇，边受着腿间快意边大幅度吞吐假具。"
          ]
        ],
        "love": [
          [
            "「唔……你下面舔得太舒服了，害我嘴里吞吐假具都跟着加速了呢♡」"
          ]
        ],
        "warm": [
          [
            "「哈啊……再舔下去我可真要含不住假具了，稍微手下留情点！」"
          ]
        ],
        "resist": [
          [
            "「唔咳……别在下面故意挠痒痒，假具顶到喉咙了啦！」"
          ]
        ]
      }
    }
  },
  "80": {
    "female": {
      "first": {
        "lewd": [
          "「按着我的头强迫我把脸埋进你腿间？哼哼，真霸道呀，那我就更卖力舔给你看♡」",
          "{T}毫不退缩地迎着压迫张口，舌尖直接精准挑上{P}的花核。"
        ],
        "love": [
          "「想让我服侍直接说一声就好，这么按着我后脑，看来你是急坏了吧♡」",
          "{T}笑着任由{P}压低自己的头，唇舌热切地侍奉着湿润秘处。"
        ],
        "warm": [
          "「唔……别按得这么死，留点空隙让我换气呀，我又不会逃跑。」",
          "{T}手撑着{P}的大腿，乖顺地探出舌尖细细舔舐。"
        ],
        "resist": [
          "「唔！突然扣着我后脑往那种地方按，你这家伙也太蛮横了！」",
          "{T}奋力抵着{P}的大腿，被压得满脸通红，气息紊乱。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡按得这么紧，是怕我偷懒吗？放心，我保证用舌头把你舔到腿软♡」",
            "{T}逆着压迫愈发卖力地舔吮，蜜液涂满唇周。"
          ]
        ],
        "love": [
          [
            "「唔……听你上面喘得这么急，就算被按着头也觉得挺有成就感呢♡」"
          ]
        ],
        "warm": [
          [
            "「咳……力气稍微松一点点，我这样才好把舌头伸得更灵活呀。」"
          ]
        ],
        "resist": [
          [
            "「唔呜……放手！差点闷死我了，别仗着力气大就乱来！」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「扣着我的头拿假阳具往喉咙里送？哼哼，别小看我的耐力，尽管动腰吧♡」",
          "{T}昂起眼波，放松喉咙迎向强硬顶入的假具，毫不示弱地全数接下。"
        ],
        "love": [
          "「唔……虽然假具硬邦邦的，可既然你想这么霸道一回，我就陪你玩到底♡」",
          "{T}扶住{P}腰侧，配合着对方扣紧后脑的动作稳稳吞吐。"
        ],
        "warm": [
          "「唔咳……喂，这假具太硬了，别按着我的头猛往里顶，快喘不过气了！」",
          "{T}眼角泛起生理性泪光，却仍咬牙撑着没有退开。"
        ],
        "resist": [
          "「唔！咳咳……拿一根硬假具往我嘴里硬捅，快松开我的头发！」",
          "{T}用力抓紧{P}手腕，被粗暴的抽送顶得连连呛咳。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡撞到喉口也没什么大不了的！看我边含着假具边把你伺候得腰软♡」",
            "{T}眼角带泪却笑意傲然，任由{P}抓着发丝大力抽动假具。"
          ]
        ],
        "love": [
          [
            "「唔……看你神情这么投入，我多忍一会儿喉咙发酸也值了♡」"
          ]
        ],
        "warm": [
          [
            "「咳嗯……我摸清你的频率了，换气的时候记得给我留半秒啊。」"
          ]
        ],
        "resist": [
          [
            "「唔呜……嘴角都快磨破了，仗着一根假具就这么欺负人！」"
          ]
        ]
      }
    }
  },
  "123": {
    "female": {
      "first": {
        "lewd": [
          "「胸口蹭着腿心，舌尖再去挑逗花核？哼哼，这种高难度伺候最适合展示我的本事了♡」",
          "{T}自信一笑，双乳紧压住{P}腿根，微微探首用舌尖轻快拨弄花核。"
        ],
        "love": [
          "「双乳加唇舌的双重攻势，你可要稳住别一下子软倒在我怀里哦♡」",
          "{T}眉眼弯弯，胸口柔和挤压的同时，舌尖细腻地舔吻着秘处。"
        ],
        "warm": [
          "「又要拿胸口贴着，又要低头舔……姿势有点刁钻，不过难不倒我。」",
          "{T}调整好重心，红着脸将双乳与唇舌一同贴了上去。"
        ],
        "resist": [
          "「胸口和嘴一起上阵，你提的要求还真是一个比一个过分！」",
          "{T}小声嘟囔着，略显别扭地伏低身子照办。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「哈哈，胸口一挤、舌尖一勾，你整个人都在抖呢！我这招够绝吧♡」",
            "{T}得意洋洋地加快手口与胸部的配合，引来阵阵轻颤。"
          ]
        ],
        "love": [
          [
            "「胸口和嘴唇都被你的蜜液润湿了，这样贴在一起还真让人开心♡」"
          ]
        ],
        "warm": [
          [
            "「配合得越来越顺手了呢，你腰放松点，交给我来就行。」"
          ]
        ],
        "resist": [
          [
            "「唔……腰和脖子都累死了，差不多该放我起来了吧。」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「双乳夹紧假阳具，再低头舔弄圆润的顶端？小菜一碟，看好了♡」",
          "{T}托起饱满双乳裹紧光滑假具，微低头颅，灵巧的舌尖直接绕着圆头舔转。"
        ],
        "love": [
          "「胸口夹着假具上下滑动，嘴里再把圆头舔得湿亮，保准底座传过去的快感翻倍♡」",
          "{T}笑吟吟地加快胸口推拉，红唇时不时轻啄假具顶端。"
        ],
        "warm": [
          "「夹着假具还要低头舔前端……嗯，角度找准了倒也顺手。」",
          "{T}托稳双乳夹紧假具，探出舌尖细细涂抹津液。"
        ],
        "resist": [
          "「夹着根假具就已经够滑稽了，还要我低头去舔它的圆头……」",
          "{T}皱起眉头，极其勉强地伸舌碰了碰假具顶端。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「哼哼，津液顺着假具圆头流进乳沟，滑得飞起呢♡你腰间的绑带都快拉紧了吧？」",
            "{T}神气地加快起伏，舌尖与双乳无缝衔接。"
          ]
        ],
        "love": [
          [
            "「看你一脸享受的样子，就知道我这手艺绝对满分♡再来几下！」"
          ]
        ],
        "warm": [
          [
            "「顺滑多了，我照这样继续夹着舔，你稳住腰就行。」"
          ]
        ],
        "resist": [
          [
            "「硬邦邦的假物夹在胸口里还得舔，真是够折腾人的。」"
          ]
        ]
      }
    }
  },
  "124": {
    "female": {
      "first": {
        "lewd": [
          "「要我把舌头探进你最里面？哼哼，别到时候爽得抓紧我头发不肯放哦♡」",
          "{T}双手稳稳扣住{P}臀侧，双唇紧贴花唇，竭力将舌尖送入湿热深处搅动。"
        ],
        "love": [
          "「连最深处都肯放心交给我来探索，那我一定用舌尖把你伺候到位♡」",
          "{T}神情专注而热切，唇舌深埋在{P}腿间细细探索。"
        ],
        "warm": [
          "「要舔得这么深啊……行，我憋一口气试试，你别夹得太死。」",
          "{T}吸了口气埋下脸，试探着将舌尖往深处探进。"
        ],
        "resist": [
          "「把我的脸按得这么死，连鼻子都埋进去了！唔……松一点！」",
          "{T}面红耳赤，被按在腿间只得艰难地伸舌应付。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡里面收缩得好紧，紧紧咬着我的舌尖呢……看我把你彻底舔化♡」",
            "{T}不服输地往更深处钻探，引得{P}双腿一阵阵轻颤。"
          ]
        ],
        "love": [
          [
            "「唔……听到你在上面压抑不住的喘息，我可比赢了比试还要痛快♡」"
          ]
        ],
        "warm": [
          [
            "「哈啊……稍微让我换口气，下一轮我一定舔得更稳。」"
          ]
        ],
        "resist": [
          [
            "「咳……差点憋过气去，你这姿势也太霸道了！」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「把整根假阳具一口气吞到喉咙底？哼哼，瞧好了，这点深度可吓不倒我♡」",
          "{T}扬起眉梢，深吸一口气将光滑假具稳稳咽至深处，鼻尖直抵绑带。"
        ],
        "love": [
          "「虽然假具硬邦邦的顶得喉咙发紧，但为了让你尽兴，我可不会半途而废♡」",
          "{T}眼中带着倔强与笑意，缓缓吞下整根假具并轻摇头部。"
        ],
        "warm": [
          "「吞到喉咙最里面吗……这假具一点不打弯，稍微慢点让我适应。」",
          "{T}微蹙眉头，忍住异物感一点点把假具含深。"
        ],
        "resist": [
          "「唔咳！拿这么硬的假阳具硬塞进喉咙，你想呛死我吗！」",
          "{T}猛地咳嗽一声，眼尾泛红地推着{P}腰侧。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡整根假具都吞到底了！怎么样，是不是比你预想的厉害多了♡」",
            "{T}含着假具发出得意的闷哼，喉壁紧裹着光滑表面微微收放。"
          ]
        ],
        "love": [
          [
            "「咳嗯……已经完全掌握窍门了，只要你顺着我的呼吸来，多深都没问题♡」"
          ]
        ],
        "warm": [
          [
            "「唔……喉咙深处压得真满，停一拍让我喘口气再继续。」"
          ]
        ],
        "resist": [
          [
            "「咳咳……硬假具顶得喉咙直发疼，别老是往最底处撞！」"
          ]
        ]
      }
    }
  },
  "125": {
    "female": {
      "first": {
        "lewd": [
          "「一边舔你下面，一边自己摸自己？哼哼，早就湿得发痒了，正好一起解决♡」",
          "{T}大大方方探手滑进自己腿间揉弄，同时俯身用舌尖轻快地舔上{P}的花唇。"
        ],
        "love": [
          "「听着你的喘息，我这边也按捺不住了呢♡看着我一边伺候你一边抚慰自己吧。」",
          "{T}眼里满是炽热，舌尖勤快侍奉，指尖也在自己秘处熟练打转。"
        ],
        "warm": [
          "「还要当着你的面自己摸下面……怪不好意思的，不过既然你开口了。」",
          "{T}脸颊微红，一边轻舔{P}的秘处，一边试探着触碰自己。"
        ],
        "resist": [
          "「伺候你还不算完，居然还要我自己动手摸下面给你看……真恶趣味！」",
          "{T}咬紧下唇，羞恼地把手指探进自己腿间。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡手下越揉越爽，嘴里舔得也越来越起劲了！咱们一起冲上去吧♡」",
            "{T}呼吸滚烫，手口同步提速，眼底闪烁着毫不掩饰的亢奋。"
          ]
        ],
        "love": [
          [
            "「一边听你娇喘一边自己揉弄，这种双倍的酥麻简直停不下来呢♡」"
          ]
        ],
        "warm": [
          [
            "「啊……自己碰得太准了，舌尖都跟着哆嗦了一下，别笑话我！」"
          ]
        ],
        "resist": [
          [
            "「喂，别一直盯着我下面的手看啊，专心感受你那边行不行！」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「嘴里含着假阳具，手里再自己揉下面？哼哼，一心二用可是我的强项♡」",
          "{T}利落地含住光滑假具吞吐，另一只手探入自己腿间肆意揉搓。"
        ],
        "love": [
          "「含着你的假具时浑身都在发热，手指都忍不住自己动起来了呢♡」",
          "{T}含情脉脉地抬眼望来，边舔吮假具边轻快地抚慰着自己。"
        ],
        "warm": [
          "「一边吞吐假具一边自慰……感觉脑子都快忙不过来了。」",
          "{T}红着脸含住假具，手下略显生涩地揉着自己发烫的花唇。"
        ],
        "resist": [
          "「嘴里塞着根假物还要自己摸下面表演给你看，你也太会折腾人了！」",
          "{T}满脸不情愿，含着假具僵硬地动了动手指。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡嘴里吞吐得越快，下面水流得越多！怎么样，这场面够赏心悦目吧♡」",
            "{T}毫不怯场地加快动作，水声与吸吮声交织不断。"
          ]
        ],
        "love": [
          [
            "「含着你的假具自己弄，心里满脑子都是你的影子呢♡」"
          ]
        ],
        "warm": [
          [
            "「唔……手下不小心太用力，差点把假具滑出来，我稳住啦。」"
          ]
        ],
        "resist": [
          [
            "「别一直盯着看呀，嘴里含着假物已经够丢脸了！」"
          ]
        ]
      }
    }
  },
  "126": {
    "female": {
      "first": {
        "lewd": [
          "「手指和舌头一起上？哼哼，这下你可别想撑过三分钟了♡」",
          "{T}自信满满地用指腹揉开{P}湿润的花唇，舌尖顺势探上去轻舔花核。"
        ],
        "love": [
          "「手口并用伺候你，每一处敏感点我都不会放过的，安心交给我吧♡」",
          "{T}神情专注，手指轻柔按压与舌尖打转配合得天衣无缝。"
        ],
        "warm": [
          "「手和嘴一起配合吗……行，我放轻指力，不会弄疼你的。」",
          "{T}抿唇俯身，手指与舌尖交替触碰着{P}的秘处。"
        ],
        "resist": [
          "「又要用手又要动嘴，你可真会支使人……行吧，别乱动！」",
          "{T}撇撇嘴，略显僵硬地伸手配合着低头轻舔。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「哈，手指一揉、舌尖一吮，你腰都软成水了！看来还是我更胜一筹♡」",
            "{T}笑意得意，手口配合愈发熟练。"
          ]
        ],
        "love": [
          [
            "「手心和嘴唇都沾满你的蜜液了，舒服的话就直说出来嘛♡」"
          ]
        ],
        "warm": [
          [
            "「这样手口交替着来，是不是比单用手更带劲？」"
          ]
        ],
        "resist": [
          [
            "「手都湿透了，这样认真伺候你总该满意了吧。」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「手握着假阳具上下套弄，嘴里再含住圆头舔吮？看我给你来套连招♡」",
          "{T}五指利落地拢住假具下半截滑动，红唇顺势裹住圆润顶端细细舔弄。"
        ],
        "love": [
          "「手口并用伺候这根假具，底座传过去的震动肯定更强烈吧？好好感受哦♡」",
          "{T}自信地笑着，手腕灵活推拉，舌尖沿着圆头灵巧打转。"
        ],
        "warm": [
          "「用手稳住假具再舔顶端，嗯，这样确实好发力多了。」",
          "{T}稳稳握住假具根部上下滑动，同时低头用舌面润湿圆头。"
        ],
        "resist": [
          "「对着一根假阳具还要手口并用，真服了你的讲究……」",
          "{T}叹了口气，握住光滑假具勉强低头舔了几下。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「哼哼，手往下按、嘴往上吸，底座是不是正好磨在你最痒的地方♡」",
            "{T}手口衔接行云流水，把光滑假具伺候得水亮发滑。"
          ]
        ],
        "love": [
          [
            "「看你眼角都红了，就知道我这套手口配合正中红心♡」"
          ]
        ],
        "warm": [
          [
            "「稳住底座慢慢来，你的呼吸越来越急了呢。」"
          ]
        ],
        "resist": [
          [
            "「手酸死了，这假具又滑溜溜的，别老催着我加快。」"
          ]
        ]
      }
    }
  },
  "127": {
    "female": {
      "first": {
        "lewd": [
          "「让我双唇紧贴着用力吮吸？哼哼，抓紧床单吧，可别一下子软倒哦♡」",
          "{T}坏笑着将双唇严密贴合在{P}花核上，凹陷双颊发出清脆水声，猛力吸吮。"
        ],
        "love": [
          "「看我用这股吸力把你所有的甜美都吮出来♡舒服就喊出声来！」",
          "{T}俯身吻紧{P}秘处，双唇带着绵长而强劲的吸力细细吮动。"
        ],
        "warm": [
          "「吸得这么重不会太刺激吗？……好吧，既然你要求了，我加把劲试试。」",
          "{T}深吸一口气，双唇紧贴花唇用力往里吮吸。"
        ],
        "resist": [
          "「发出这么响的吸吮声也太难为情了吧！……行，就吸两下！」",
          "{T}脸颊通红，勉强收紧双颊贴着秘处吸了一口。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡每用力吸一口，你大腿就猛夹一次呢！这招果然百试百灵♡」",
            "{T}眼底闪烁着得意，双颊微陷地持续发力吮吸。"
          ]
        ],
        "love": [
          [
            "「唔……吸得你浑身发颤的样子真可爱，再让我多吮几口嘛♡」"
          ]
        ],
        "warm": [
          [
            "「吸得这么猛，你还能撑得住吗？要不要稍微放慢一点？」"
          ]
        ],
        "resist": [
          [
            "「唔……嘴唇都吸麻了，差不多该放过我了吧。」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「对着假阳具双颊深陷地用力吮吸？哼哼，看我连腰间绑带都给你吸得发紧♡」",
          "{T}含紧光滑假具，猛地吸气收紧双颊往外一拉，借力让底座重重抵住{P}的秘处。"
        ],
        "love": [
          "「别看它只是根假具，被我这么用力一吸一放，底座传递的酥麻可一点不差♡」",
          "{T}自信满满地裹紧假具，发出清晰而响亮的吸吮声。"
        ],
        "warm": [
          "「对着假具拼命吸气……腮帮子有点酸，不过看你表情好像挺管用。」",
          "{T}紧抿双唇含住假具，用力往外吮拉牵动底座。"
        ],
        "resist": [
          "「拿嘴去猛吸一根冰凉假物，腮帮子都快抽筋了，你真会折腾人！」",
          "{T}翻了个白眼，勉强含紧假具用力吸了两下。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡用力吸紧再猛地滑出，底座一下下撞在你腿心，爽快吧♡」",
            "{T}越吸越有干劲，把光滑假具吮得啧啧作响。"
          ]
        ],
        "love": [
          [
            "「看你腰都跟着我吸吮的劲儿晃起来了，我这肺活量不错吧♡」"
          ]
        ],
        "warm": [
          [
            "「唔……腮帮子都吸酸了，你那边感觉够强烈了吧？」"
          ]
        ],
        "resist": [
          [
            "「咳……对着一根假阳具吸成这样，差不多也该结束了！」"
          ]
        ]
      }
    }
  }
};

async function speak_rod_branch_K1(com, rod, target, target_name, player_name, rand_n, mark_first_played) {
  const entry = ROD_BRANCH_K1[com] && ROD_BRANCH_K1[com][rod];
  if (!entry) return 0;
  const slot = ROD_CFLAG_SLOT_K1[com];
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

async function kojo_message_com_1(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const assi = era_flag.assi;
  const player = era_flag.player;
  const target_name = chara_callname(target);
  const player_name = chara_callname(player);
  const assi_name = chara_callname(assi);
  const master_name = chara_name(MASTER);
  const sc = () => self_call(target);
  const scf = () => self_call_first(target);

  if (era.get(`tequip:${target}:55`)) {
    await colosseum_kojo_1(rand); // CALL COLOSSEUM_KOJO_1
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
    await dog_kojo_1(rand); // CALL DOG_KOJO_1
    return 0;
  }

  // 【放行触手系 101-109】照 K4 的热修同款（`kojo-k4-stoic.js:568-570`）：
  // 触手系只在 TEQUIP:90 生效时才点得到（`com-tentacle.js` 的 able101-109 全判
  // `tequip:90`），若在此一律早退，正文里的 102-109 分支永远够不着。
  // 【2026-10-20 放行 COM100】召唤/解除触手本体会置/清 `tequip:90`
  // （`com-tentacle.js:267-289` 的 `com100`）⇒ **召唤成功那一次** `tequip:90`
  // 已经置位，若这里从 101 才放行，`kojo_newplay_1` 里 COM100 那支
  // （台词写的是「缠上脚踝的触手」＝刚召唤）永远够不着。
  // 100 在正文**无** `selectcom` 分支（全文件 0 处）⇒ 放行不会重复出词。
  if (
    era.get(`tequip:${target}:90`) &&
    !((era_flag.selectcom >= 100 && era_flag.selectcom <= 109) || era_flag.selectcom == 208)
  ) {
    return 0;
  }

  // —— 本项目新增 play（COM136–159）的 K1 专属口上 ——
  // 在头部检查之后、各指令分支之前。命中即出词并返回；不命中流程继续。
  if (await kojo_newplay_1(rand_n)) {
    return 0;
  }

  // —— 原版指令的口上加厚层（K1 正文与 newplay 均未覆盖的指令；命中即接管）——
  if (await kojo_thicken_1(rand_n)) {
    return 0;
  }

  if (era_flag.selectcom === 0) {
    if (chara(target).kojo.爱抚 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(`${target_name}撇过头，不服气地瞪着${assi_name}。`);
      } else if (era.get(`mark:${target}:2`) >= 2) {
        await era.printAndWait(`「切，区区抚摸我怎么可能忍不住……喂、等等，别往那儿按啊！」`);
      } else {
        await era.printAndWait(`「拿开你的脏手！就这点三脚猫功夫还想让我屈服……唔！」`);
      }
      // CFLAG:301  = 1（变量语义：CFLAG 族，301）
      chara(target).kojo.爱抚 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(
          `${target_name}在${assi_name}的抚摸下咬紧牙关，呼吸却越来越急促。`,
        );
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.爱抚 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……才这点力度可不够我热身，再狠一点，把你的印记全留在我身上吧${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}得意地扬起下巴，主动迎着你的手掌扭动起腰身。`);
        // CFLAG:301  = 6（变量语义：CFLAG 族，301）
        chara(target).kojo.爱抚 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.爱抚 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「嗯……就算再激烈一点我也完全扛得住，别把我当成娇滴滴的普通人啊♪」`);
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「主人，既然最中意我，那就别藏着掖着，再多摸摸我嘛！」`);
        // CFLAG:301  = 5（变量语义：CFLAG 族，301）
        chara(target).kojo.爱抚 = 5;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (chara(target).kojo.爱抚 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哈啊……手法勉强算你及格吧，再多来两下我也不是不能奉陪……」`);
        await era.printAndWait(`「哼，能让我身体热起来，算你还有点本事……」`);
        // CFLAG:301  = 4（变量语义：CFLAG 族，301）
        chara(target).kojo.爱抚 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 2 &&
        (chara(target).kojo.爱抚 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……少自以为是了，谁会对这种下流手段有感觉……咕！」`);
        await era.printAndWait(`「嘁、我只是怕痒而已，才不是舒服！」`);
        // CFLAG:301  = 3（变量语义：CFLAG 族，301）
        chara(target).kojo.爱抚 = 3;
      } else if (
        (era.get(`mark:${target}:2`) || 0) <= 1 &&
        (chara(target).kojo.爱抚 <= 1 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哼，就这点花招也想让我求饶？做梦……唔！」`);
        // CFLAG:301  = 2（变量语义：CFLAG 族，301）
        chara(target).kojo.爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 1) {
    if (chara(target).kojo.舔阴 === 0 && allow_legacy_resist_first(target)) {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(`${target_name}憋红了脸，从喉咙里挤出一声压抑的惊呼。`);
      } else if (era.get(`talent:${target}:0`) === 1) {
        await era.printAndWait(
          `「喂，你这家伙发什么疯！把嘴凑到那种地方，堂堂魔王就这点品味吗！」`,
        );
        await era.printAndWait(`「别、别用舌头乱舔啊！我还没……咿！」`);
      } else {
        await era.printAndWait(
          `「慢着！往哪儿亲呢！堂堂魔王居然干这种下流勾当，真是个彻头彻尾的变态！」`,
        );
      }
      // CFLAG:302  = 1（变量语义：CFLAG 族，302）
      chara(target).kojo.舔阴 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(`${target_name}被${assi_name}俯身舔弄着私处，涨红了脸却无处可躲。`);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.舔阴 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊${heart(1)} 这招不错嘛！舌头再往深处钻一点，让我看看你的真本事${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}毫不扭捏地大张双腿，得意地把花瓣迎向你的舌尖。`);
        // CFLAG:302  = 5（变量语义：CFLAG 族，302）
        chara(target).kojo.舔阴 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.舔阴 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嗯啊……没错，就是那里！主人这么卖力地伺候我，果然最宠的还是我吧${heart(1)}」`,
        );
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「咿呀！主人，慢、慢点舔，腰要软掉了！」`);
        await era.printAndWait(`${target_name}满脸得意地眯起眼，舒舒服服地享受着你的舔舐。`);
        // CFLAG:302  = 4（变量语义：CFLAG 族，302）
        chara(target).kojo.舔阴 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (chara(target).kojo.舔阴 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……哼，既然你这么想讨好我，那就再认真多舔一会儿吧……」`);
        await era.printAndWait(`「舌头别光在外面打转……往深处去点……咿！」`);
        // CFLAG:302  = 3（变量语义：CFLAG 族，302）
        chara(target).kojo.舔阴 = 3;
      } else if (chara(target).kojo.舔阴 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「切，湿答答的烦死了，赶紧把你的脑袋挪开！」`);
        // CFLAG:302  = 2（变量语义：CFLAG 族，302）
        chara(target).kojo.舔阴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 2) {
    if (chara(target).kojo.肛门爱抚 === 0) {
      mark_first_played();
      const k1_m3 = era.get(`mark:${target}:3`) || 0;
      const k1_m2 = era.get(`mark:${target}:2`) || 0;
      const k1_married =
        (era.get(`cflag:${target}:609`) || 0) !== 0 ||
        (era.get(`talent:${target}:157`) || 0) !== 0;
      if (era.get(`talent:${target}:76`) === 1 && k1_m3 < 2) {
        await era.printAndWait(
          `「前面都快被你折腾透了，现在终于轮到后面了？行啊，放马过来，我倒要看看你有多大本事♡」`,
        );
        await era.printAndWait(
          `${target_name}眉梢一挑，反倒主动塌下腰，把紧致的后庭迎向你的指尖。`,
        );
      } else if ((era.get(`talent:${target}:85`) === 1 || k1_married) && k1_m3 < 2) {
        await era.printAndWait(
          `「喂、等一下，往哪儿摸呢……前面随你怎么样都好，后面我可真是头一回！」`,
        );
        await era.printAndWait(
          `${target_name}耳根红得厉害，嘴上还在硬撑，身子却一点没往后躲，只轻轻回握住你的手背。`,
        );
        await era.printAndWait(
          `「……算了，谁让我信得过你呢。手脚放轻点，敢弄疼我，回头可没你好果子吃♡」`,
        );
      } else if (k1_m2 >= 2 && k1_m3 < 2) {
        await era.printAndWait(
          `「别、别突然往后面按啊……那种地方我还没做好准备，你动作慢一点！」`,
        );
        await era.printAndWait(
          `${target_name}绷着下巴死撑体面，腰线却在指腹贴上来时止不住地发颤，终究没有把你的手推开。`,
        );
      } else if (has_body_gap(target, 2)) {
        await era.printAndWait(
          `「少得寸进尺了！前面被你摆弄得发软就算了，连我从没让人碰过的后面你也敢下手？」`,
        );
        await era.printAndWait(
          `${target_name}眼角还挂着先前泛起的薄红，指尖刚抵上陌生的后庭，脊背立刻像拉满的弓一样绷直。`,
        );
      } else {
        await era.printAndWait(`「慢着！往哪儿戳呢！后面那种地方怎么能随便碰……停、停手啊！」`);
      }
      // CFLAG:TARGET:303  = 1（变量语义：CFLAG 族，TARGET:303）
      chara(target).kojo.肛门爱抚 = 1;
      return 0;
    } else {
      const P =
        (era.get(`palam:${target}:3`) || 0) +
        (era.get(`delta:${target}:3`) || 0);

      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`talent:${target}:77`) === 1 &&
        P >= PALAMLV[2] &&
        (chara(target).kojo.肛门爱抚 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊${heart(1)} 后面、后面太敏感了${heart(1)} 别以为这样就能让我认输……啊啊要去了${heart(1)}」`,
        );
        await era.printAndWait(
          `「手指顶到最里面了……受不了了，后穴完全被你拿捏住了${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}嘴上还想逞强，后庭传来的快感却彻底冲垮了她的架子，漏出一连串高亢的娇吟。`,
        );
        // CFLAG:303  = 9（变量语义：CFLAG 族，303）
        chara(target).kojo.肛门爱抚 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        P >= PALAMLV[2] &&
        (chara(target).kojo.肛门爱抚 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「喂、专攻我弱点算什么本事！${heart(1)} 嗯啊……手指顶到最里面了${heart(1)}」`,
        );
        await era.printAndWait(
          `「行吧，${sc()}后面本来就是头号绝活，有本事就再狠狠玩弄几下${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}被后庭涌上的快感冲得双腿发软，再也绷不住平时张扬的嗓音。`,
        );
        // CFLAG:303  = 8（变量语义：CFLAG 族，303）
        chara(target).kojo.肛门爱抚 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        P < PALAMLV[2] &&
        (chara(target).kojo.肛门爱抚 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔嗯……还没润透就急着往里顶，不过就算这样我也能接住……哈啊${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}不甘心地扭了扭腰，喉间滚出焦躁又渴求的喘息。`);
        // CFLAG:303  = 7（变量语义：CFLAG 族，303）
        chara(target).kojo.肛门爱抚 = 7;
      } else if (
        era.get(`talent:${target}:77`) === 1 &&
        P >= PALAMLV[2] &&
        (chara(target).kojo.肛门爱抚 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呀啊！别停啊……后面这点刺激我早就练出来了，再粗暴点也行${heart(1)}」`,
        );
        await era.printAndWait(`「哼，${sc()}的后穴可是全天下最敏感的，随便摸两下就能冲上顶峰……」`);
        await era.printAndWait(
          `「别客气，再使点劲戳进来，让我见识见识你的真本事${heart(1)}」`,
        );
        // CFLAG:303  = 6（变量语义：CFLAG 族，303）
        chara(target).kojo.肛门爱抚 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        P >= PALAMLV[2] &&
        (chara(target).kojo.肛门爱抚 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔啊……手指全钻进后穴里了……明明是弱点，被你碰着怎么反而这么舒服${heart(1)}」`,
        );
        await era.printAndWait(`「算你厉害……既然是主人，再多往里搅一搅我也准了！」`);
        // CFLAG:303  = 5（变量语义：CFLAG 族，303）
        chara(target).kojo.肛门爱抚 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        P < PALAMLV[2] &&
        (chara(target).kojo.肛门爱抚 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……别硬往里挤啊，后面紧得很……脑袋都发晕了……咕呜！」`,
        );
        await era.printAndWait(`「主人，轻点嘛……你最疼的不就是我吗，温柔点再多摸摸${heart(1)}」`);
        // CFLAG:303  = 4（变量语义：CFLAG 族，303）
        chara(target).kojo.肛门爱抚 = 4;
      } else if (
        P >= PALAMLV[2] &&
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.肛门爱抚 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「咿！别、别乱抠后面啊！我才不觉得舒服……手指怎么滑进去了……呀！」`);
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「切、少得意了！这只是生理反射，我根本没感觉……啊啊！」`);
        // CFLAG:303  = 3（变量语义：CFLAG 族，303）
        chara(target).kojo.肛门爱抚 = 3;
      } else if (chara(target).kojo.肛门爱抚 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「疼死了，别乱捅后面！赶紧把手指给我抽出去！」`);
        // CFLAG:303  = 2（变量语义：CFLAG 族，303）
        chara(target).kojo.肛门爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 3) {
    if (chara(target).kojo.自慰 === 0 && allow_legacy_resist_first(target)) {
      await era.printAndWait(
        `「开什么玩笑！让${sc()}当着你的面做这种丢人现眼的事……切，看就看，谁怕谁啊！」`,
      );
      // CFLAG:TARGET:304  = 1（变量语义：CFLAG 族，TARGET:304）
      chara(target).kojo.自慰 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(
          `${target_name}耳根通红，却还是硬撑着架子，在${assi_name}与${master_name}面前动起了手指。`,
        );
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`talent:${target}:0`) === 1 &&
        (chara(target).kojo.自慰 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……看看吧，${sc()}这副身子可是被主人一手调教成头号极品的${heart(1)}」`,
        );
        await era.printAndWait(
          `「哪怕我还是处女之身，光靠自己就能爽成这样，够让你大开眼界吧${heart(1)}」`,
        );
        await era.printAndWait(
          `「啊呀……再这么搓下去，${sc()}这层处女膜都快守不住了……哈啊！」`,
        );
        // CFLAG:304  = 9（变量语义：CFLAG 族，304）
        chara(target).kojo.自慰 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:31`) >= 3 &&
        (chara(target).kojo.自慰 <= 7 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「哈啊……看仔细了，${sc()}可从来不怯场${heart(1)}」`,
          );
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「这些花样全是为了让主人移不开眼才专门练的，怎么样，够专业吧${heart(1)}」`,
          );
          await era.printAndWait(
            `「胸口也好，后面也好，前面也好，哪一处我都伺候得明明白白……啊、光靠自己都要爽飞了${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「切，就算你不下令，论自慰的耐力我也能连着来上一整天不带停的${heart(1)}」`,
          );
          await era.printAndWait(
            `「自己最懂哪里敏感，想怎么爽就怎么爽，简直太痛快了${heart(1)}」`,
          );
          await era.printAndWait(`「嗯啊……指腹按着花核来回揉搓……快感直接窜上脑门了${heart(1)}」`);
        } else {
          await era.printAndWait(
            `「哈啊${heart(1)} 手速越搓越快，根本停不下来啊${heart(1)}」`,
          );
          await era.printAndWait(
            `「睁大眼睛瞧好了！主人，我这就当着你的面冲上顶峰给你看！」`,
          );
          await era.printAndWait(`${target_name}高高弓起脊背，手指反而动得愈发急促。`);
        }
        // CFLAG:304  = 8（变量语义：CFLAG 族，304）
        chara(target).kojo.自慰 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        ((era.get(`abl:${target}:31`) || 0) < 3) &&
        (chara(target).kojo.自慰 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `${maybe_opener('shoulder', target, 0.15)}「别光站着不动啊，快瞧瞧我这副模样，是不是比谁都诱人${heart(1)}」`,
          );
          await era.printAndWait(`${target_name}大大方方地立起单膝，敞开双腿展示给你看。`);
          await era.printAndWait(
            `「光看怎么够，主人快亲自上手啊${heart(1)} 我保证接住你所有的招数${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「就是这个手感……手指根本停不住，爱液顺着指缝直往下淌呢${heart(1)}」`,
          );
          await era.printAndWait(`${target_name}左右开弓，熟练地抚慰着自己发烫的身体。`);
        }
        // CFLAG:304  = 7（变量语义：CFLAG 族，304）
        chara(target).kojo.自慰 = 7;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`talent:${target}:0`) === 1 &&
        (chara(target).kojo.自慰 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「主人，别眨眼啊，好好欣赏${sc()}专门为你表演的自慰吧${heart(1)}」`,
        );
        await era.printAndWait(
          `「${sc()}这副完好无损的处女之身，可是只留给主人一个人的头等奖品哦${heart(1)}」`,
        );
        // CFLAG:304  = 6（变量语义：CFLAG 族，304）
        chara(target).kojo.自慰 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:31`) >= 3 &&
        (chara(target).kojo.自慰 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「主人，看这边，${sc()}可是最听你话的……」`);
          await era.printAndWait(
            `「被主人这么直勾勾盯着，浑身都热起来了，手指根本停不下来${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「既然是主人点名要看，我当然要拿出最高水准来表现啦${heart(1)}」`);
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「嗯啊！太、太投入了，下面烫得发麻！」`);
        } else {
          await era.printAndWait(`「哈啊……明明是自己动手，怎么比平时还要敏感……」`);
          await era.printAndWait(
            `「主人可别移开眼啊，${sc()}这副模样只给你一个人看个够${heart(1)}」`,
          );
        }
        // CFLAG:304  = 5（变量语义：CFLAG 族，304）
        chara(target).kojo.自慰 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        ((era.get(`abl:${target}:31`) || 0) < 3) &&
        (chara(target).kojo.自慰 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「主人，看仔细了，${sc()}可是为了你才豁出去演这一出的${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「自己揉弄原来也能这么舒服……主人，你可要夸夸我表现得好哦${heart(1)}」`,
          );
        }
        // CFLAG:304  = 4（变量语义：CFLAG 族，304）
        chara(target).kojo.自慰 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        era.get(`abl:${target}:31`) >= 1 &&
        (chara(target).kojo.自慰 <= 2 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「哼，既然你下令了我就勉强照办……才不是我自己觉得舒服呢♪」`);
        } else {
          await era.printAndWait(`「想看就看个够吧，反正我可不会因为这点事就认输……哈啊♪」`);
        }
        // CFLAG:304  = 3（变量语义：CFLAG 族，304）
        chara(target).kojo.自慰 = 3;
      } else if (chara(target).kojo.自慰 <= 1 || game.kojo.口上开关 === 2) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「可恶，居然逼我做这么丢脸的事……我绝不会屈服的……唔！」`,
          );
        } else {
          await era.printAndWait(`「哈……手、手指怎么不听使唤自己动起来了……才不是我想摸的！」`);
        }
        // CFLAG:304  = 2（变量语义：CFLAG 族，304）
        chara(target).kojo.自慰 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 5) {
    if (chara(target).kojo.胸爱抚 === 0) {
      mark_first_played();
      if (
        era.get(`talent:${target}:130`) === 1 &&
        era.get(`palam:${target}:5`) > PALAMLV[3] &&
        ((era.get(`tequip:${target}:16`) || 0) === 0) &&
        ((era.get(`tequip:${target}:15`) || 0) === 0)
      ) {
        if (era_flag.assi > 0 && era_flag.assiplay) {
          await era.printAndWait(
            `${target_name}被${assi_name}含住乳尖用力吮吸，顿时涨红了脸叫出声。`,
          );
          await era.printAndWait(
            `「慢着！别、别这么吸啊！乳汁全被吸出来了……住口啊！」`,
          );
        } else if (
          era.get(`talent:${target}:85`) === 1 ||
          era.get(`talent:${target}:76`) === 1
        ) {
          await era.printAndWait(
            `「哈啊${heart(1)} 被吸得浑身发麻……主人，我的奶水味道一定是最棒的吧，再多喝点${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「喂、别盯着看啊！堂堂勇者怎么会被吸出奶水来……呀啊！」`);
        }
      } else {
        if (era_flag.assi > 0 && era_flag.assiplay) {
          await era.printAndWait(`${target_name}被${assi_name}反复揉捏着胸口，眉头拧成一团。`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「嗯……这点力气我完全受得住，主人想再粗暴点揉也没关系哦♪」`);
        } else {
          await era.printAndWait(`「喂，往哪儿乱摸呢！赶紧把你的咸猪手给我拿开！」`);
        }
      }
      // CFLAG:TARGET:306  = 1（变量语义：CFLAG 族，TARGET:306）
      chara(target).kojo.胸爱抚 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:130`) === 1 &&
        era.get(`palam:${target}:5`) > PALAMLV[3] &&
        ((era.get(`tequip:${target}:16`) || 0) === 0) &&
        ((era.get(`tequip:${target}:15`) || 0) === 0)
      ) {
        if (era_flag.assi > 0 && era_flag.assiplay) {
          await era.printAndWait(
            `${target_name}被${assi_name}含住乳尖用力吮吸，顿时涨红了脸叫出声。`,
          );
          await era.printAndWait(
            `「住、住嘴！吸得太用力了……这种丢人的声音才不是我发出来的！」`,
          );
          await era.printAndWait(
            `${assi_name}一脸满足地咽下了吸出来的乳汁。`,
          );
        } else if (
          era.get(`talent:${target}:76`) === 1 &&
          (chara(target).kojo.胸爱抚 <= 4 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(
            `「哈哈，接好了！这股奶水我可是直接灌进主人嘴里了哦${heart(1)}」`,
          );
          if (
            era.get(`talent:${target}:110`) === 1 ||
            era.get(`talent:${target}:114`) === 1 ||
            era.get(`talent:${target}:119`) === 1
          ) {
            await era.printAndWait(
              `「哼哼，${sc()}这对丰满的豪乳分量十足吧？尽管使劲挤，绝对管够${heart(1)}」`,
            );
          }
          await era.printAndWait(
            `「就这样含紧了别松口，把我的乳汁一滴不剩全喝下去吧，主人${heart(1)}」`,
          );
          // CFLAG:306  = 5（变量语义：CFLAG 族，306）
          chara(target).kojo.胸爱抚 = 5;
        } else if (
          era.get(`talent:${target}:85`) === 1 &&
          (chara(target).kojo.胸爱抚 <= 3 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(
            `「哈啊${heart(1)} 主人吸得这么起劲，果然只有我的奶水最合你胃口吧${heart(1)}」`,
          );
          if (
            era.get(`talent:${target}:110`) === 1 ||
            era.get(`talent:${target}:114`) === 1 ||
            era.get(`talent:${target}:119`) === 1
          ) {
            await era.printAndWait(
              `「嗯啊……${sc()}这么丰满的胸部可全都是主人的专属粮仓，尽管多喝点${heart(1)}」`,
            );
          }
          await era.printAndWait(
            `「光听你吮吸的声响，我浑身都酥透了……${scf()}、${sc()}能被主人这么宠着，真叫人得意啊${heart(1)}」`,
          );
          // CFLAG:306  = 4（变量语义：CFLAG 族，306）
          chara(target).kojo.胸爱抚 = 4;
        } else if (
          era.get(`abl:${target}:1`) >= 3 &&
          (chara(target).kojo.胸爱抚 <= 2 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……奶水被吸出来怎么这么麻……才、才不是我贪图舒服呢！」`);
          // CFLAG:306  = 3（变量语义：CFLAG 族，306）
          chara(target).kojo.胸爱抚 = 3;
        } else if (chara(target).kojo.胸爱抚 <= 1 || game.kojo.口上开关 === 2) {
          await era.printAndWait(`「可恶……怎么像奶牛一样被吸个不停……别闹了，呀啊！」`);
          // CFLAG:306  = 2（变量语义：CFLAG 族，306）
          chara(target).kojo.胸爱抚 = 2;
        }
      } else {
        if (era_flag.assi > 0 && era_flag.assiplay) {
          await era.printAndWait(
            `${target_name}被${assi_name}揉弄着胸脯，咬着唇还是漏出一声羞恼的轻哼。`,
          );
        } else if (
          era.get(`talent:${target}:76`) === 1 &&
          (chara(target).kojo.胸爱抚 <= 4 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(
            `「哈啊……手法不错嘛，胸口被你揉得热乎乎的，再来劲一点${heart(1)}」`,
          );
          if (
            era.get(`talent:${target}:110`) === 1 ||
            era.get(`talent:${target}:114`) === 1 ||
            era.get(`talent:${target}:119`) === 1
          ) {
            await era.printAndWait(
              `「哈哈${heart(1)} 瞧瞧${sc()}这对傲人的双峰，手感绝对是头一号的吧，尽管揉个痛快${heart(1)}」`,
            );
          }
          await era.printAndWait(
            `「没错，再揉重一点${heart(1)} 我最喜欢看你对我胸口爱不释手的模样了${heart(1)}」`,
          );
          // CFLAG:306  = 5（变量语义：CFLAG 族，306）
          chara(target).kojo.胸爱抚 = 5;
        } else if (
          era.get(`talent:${target}:85`) === 1 &&
          (chara(target).kojo.胸爱抚 <= 3 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(
            `「哼哼，${sc()}引以为傲的胸部手感不错吧？主人想多摸一会儿我也准了${heart(1)}」`,
          );
          if (
            era.get(`talent:${target}:110`) === 1 ||
            era.get(`talent:${target}:114`) === 1 ||
            era.get(`talent:${target}:119`) === 1
          ) {
            await era.printAndWait(
              `「那当然，长这么丰满本来就是为了讨主人欢心的，别人想碰都没门儿${heart(1)}」`,
            );
          }
          await era.printAndWait(
            `「嗯啊……主人摸得我心痒痒的，${sc()}今天状态好极了♪」`,
          );
          // CFLAG:306  = 4（变量语义：CFLAG 族，306）
          chara(target).kojo.胸爱抚 = 4;
        } else if (
          era.get(`abl:${target}:1`) >= 3 &&
          (chara(target).kojo.胸爱抚 <= 2 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(
            `「哈啊……只是被揉了两下而已，怎么胸口发烫得这么厉害……可恶……」`,
          );
          // CFLAG:306  = 3（变量语义：CFLAG 族，306）
          chara(target).kojo.胸爱抚 = 3;
        } else if (chara(target).kojo.胸爱抚 <= 1 || game.kojo.口上开关 === 2) {
          await era.printAndWait(`「喂，别老往胸口抓啊！放手……呜！」`);
          // CFLAG:306  = 2（变量语义：CFLAG 族，306）
          chara(target).kojo.胸爱抚 = 2;
        }
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 6) {
    if (chara(target).kojo.接吻 === 0 && game.train.初吻与自我口上) {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(
          `${target_name}被${player_name}强行夺走初吻，不甘心地咬住嘴唇，眼眶还是红了一圈。`,
        );
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era_flag.assiplay === 0 &&
        ((era.get(`tequip:${target}:89`) || 0) === 0) &&
        ((era.get(`tequip:${target}:90`) || 0) === 0)
      ) {
        await era.printAndWait(
          `「唔……嗯……哈啊……原来接吻这么带劲啊${heart(1)}」`,
        );
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「哈啊……我早就等着和主人比一场吻技了呢……」`);
        await era.printAndWait(
          `「哼哼，说起来这还是我的初吻呢，能拿到我的头一回你赚大了，再来多亲几口${heart(1)} 嗯……${heart(1)}」`,
        );
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era_flag.assiplay === 0 &&
        ((era.get(`tequip:${target}:89`) || 0) === 0) &&
        ((era.get(`tequip:${target}:90`) || 0) === 0)
      ) {
        await era.printAndWait(
          `「嗯……唔……哈啊……没想到把初吻交给魔王大人……不、交给主人会这么让人心跳加速，好想一直这么贴着${heart(1)}」`,
        );
        await era.printAndWait(
          `「哈啊……别光亲一下就停呀，主人，既然我把第一次都给你了，再来亲个够吧${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}满足地长舒一口气，嘴角忍不住翘了起来。`);
      } else if (has_body_gap(target, 6)) {
        mark_first_played();
        await era.printAndWait(
          `「慢着……！身子被你占去便宜还不够，连我一直守着的初吻都要趁这时候抢走吗！」`,
        );
        await era.printAndWait(
          `${target_name}瞪圆双眼想把你推开，抵在你胸口的手却因先前的余劲发软，半寸也没能挪动你。`,
        );
      } else {
        await era.printAndWait(`「唔……松口！我的初吻怎么能被你这种家伙抢走……可恶……」`);
        await era.printAndWait(
          `一向嘴硬的${target_name}这回也被气得眼眶泛红，不甘心地撇开了脸。`,
        );
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      chara(target).kojo.接吻 = 1;
      return 0;
    } else if (chara(target).kojo.接吻 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(
          `被${master_name}在一旁看着接吻，${target_name}耳根一热，别扭地偏过了头。`,
        );
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「嗯……哈啊……接吻原来这么让人上头，我可不会输给你的舌头${heart(1)}」`,
        );
        await era.printAndWait(`「唇舌缠得这么紧，脑袋都快热化了${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「嗯……哈啊……和主人接吻的感觉果然是天下第一，我就知道我们最般配了${heart(1)}」`,
        );
        await era.printAndWait(`「别停呀，再多亲我一会儿嘛♪」`);
      } else if (has_body_gap(target, 6)) {
        await era.printAndWait(
          `「别以为下面把人弄软了，嘴上就能随便你占便宜……松口，听见没有！」`,
        );
        await era.printAndWait(
          `${target_name}偏过头想避开你的唇，发烫的耳尖却早已出卖了她强撑的镇定。`,
        );
      } else {
        await era.printAndWait(`「唔……滚开！少拿你的嘴往我脸上凑……唔嗯！」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      chara(target).kojo.接吻 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(
          `${target_name}正和${player_name}吻得忘情，一回神才发现${master_name}正盯着自己，顿时僵住了脸。`,
        );
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.接吻 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「嗯……哈……别光顾着进攻啊，这回轮到我反客为主了${heart(1)}」`);
        await era.printAndWait(
          `${target_name}不服输地贴上双唇，温热的舌尖主动探进你的口中纠缠起来。`,
        );
        await era.printAndWait(
          `「嗯啊${heart(1)} 哈……被你吻得腰都发软了……还不算完，再来一局！」`,
        );
        // CFLAG:307  = 5（变量语义：CFLAG 族，307）
        chara(target).kojo.接吻 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.接吻 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「嗯……呼呼，主人的吻果然还是最甜的，再多亲亲我嘛♪」`);
        await era.printAndWait(`「${sc()}现在可是彻底迷上和主人接吻了，你得负全责哦${heart(1)}」`);
        // CFLAG:307  = 4（变量语义：CFLAG 族，307）
        chara(target).kojo.接吻 = 4;
      } else if (
        era.get(`abl:${target}:10`) >= 2 &&
        (chara(target).kojo.接吻 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哼，看在你吻技还算过关的份上，再多亲两口我也不是不能答应……」`);
        // CFLAG:307  = 3（变量语义：CFLAG 族，307）
        chara(target).kojo.接吻 = 3;
      } else if (chara(target).kojo.接吻 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……别把舌头往里伸！咳、哈……你这家伙没完没了了是吧！」`);
        // CFLAG:307  = 2（变量语义：CFLAG 族，307）
        chara(target).kojo.接吻 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 169（自己扒开后穴，CFLAG:340）
  if (era_flag.selectcom === 169) {
    if (chara(target).kojo.自己扒开后穴 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(
          `${target_name}的后穴暴露在两道目光下，被仔仔细细地打量了个遍。`,
        );
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「哈哈，连后面也要验货吗？行啊，主人想看，我就给你掰到最开瞧个够${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}得意地翘起腰，双手利落地掰开臀瓣，将敏感的后穴展露在你眼前。`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「主人，盯着后面看什么的真是太让人害臊了……不过既然是你，我就破例准你看一会儿吧。」`,
        );
        await era.printAndWait(
          `${target_name}逞强地扬起下巴，耳根通红地伸手将后穴掰了开来。`,
        );
      } else if (has_body_gap(target, 169)) {
        await era.printAndWait(
          `「前面已经被你看光了还不知足，现在连后面也要我自己撑开给你瞧？真够恶趣味的！」`,
        );
        await era.printAndWait(
          `${target_name}涨红了脸咬紧牙关，指尖发抖地抵在臀瓣旁，硬着头皮才勉强掰开一点。`,
        );
      } else {
        await era.printAndWait(`「哈？后面那种地方有什么好看的！你这魔王脑子里装的都是什么下流玩意儿！」`);
        await era.printAndWait(
          `${target_name}嘴上骂个不停，手指却还是僵硬地扒开了臀瓣。`,
        );
      }
      // CFLAG:TARGET:340（槽位见 `facade/chara-kojo.js` 的 自己扒开后穴）
      chara(target).kojo.自己扒开后穴 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.自己扒开后穴 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……被主人这么直勾勾地盯着后面，光是看我这弱点都要发痒了${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}把后穴掰得更开，故意晃了晃腰身向你挑衅。`,
        );
        chara(target).kojo.自己扒开后穴 = 5;
      } else if (
        chara(target).kojo.自己扒开后穴 <= 3 ||
        game.kojo.口上开关 === 2
      ) {
        if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「看好了，${sc()}最隐秘的后穴可是只给主人一个人欣赏的头等特权哦♪」`,
          );
          await era.printAndWait(
            `${target_name}挺起腰把后穴往你面前凑了凑，亮晶晶的眼神直勾勾黏在你身上。`,
          );
        } else {
          await era.printAndWait(
            `「唔……别凑那么近看啊！后面本来就敏感，被你盯得浑身不自在……变态！」`,
          );
          await era.printAndWait(
            `${target_name}涨红了脸掰开后穴，嘴上依旧不肯服软。`,
          );
        }
        chara(target).kojo.自己扒开后穴 = 5;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 7) {
    if (chara(target).kojo.自己扒开 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(
          `${target_name}私处最深处的褶皱在两人眼前一览无余，被仔仔细细地看了个透。`,
        );
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「哈哈，只要想到主人的那根东西，我这里自己就湿漉漉地张开了呢${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「主人，最里面全被你看光了啦……不过看在你最宠我的份上，今天让你看个够好了。」`);
      } else {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「喂、看什么看！别以为让我自己掰开就能占到便宜！」`);
      }
      // CFLAG:TARGET:308  = 1（变量语义：CFLAG 族，TARGET:308）
      chara(target).kojo.自己扒开 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(
          `${target_name}私处最深处的褶皱在两人眼前一览无余，被仔仔细细地看了个透。`,
        );
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.自己扒开 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哈啊……被你这么盯着，我浑身都燃起来了${heart(1)}」`);
        await era.printAndWait(
          `「光看有什么意思？我里面早就湿透了，快把你的肉棒狠狠捅进来塞满，让我爽到顶峰吧${heart(1)}」`,
        );
        if (era.get(`talent:${target}:0`) === 1) {
          await era.printAndWait(
            `「别看我还是处女之身，紧致度绝对是天下第一，包你满意${heart(1)}」`,
          );
        }
        if (era.get(`talent:${target}:0`) === 1) {
          await era.printAndWait(`${target_name}不甘心地哼了一声，手指却更用力地撑开了自己的花瓣。`);
        }
        // CFLAG:306  = 5（变量语义：CFLAG 族，306）
        chara(target).kojo.胸爱抚 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.自己扒开 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「主人，快好好欣赏一下，${sc()}这里每天都有认真打理，漂不漂亮？」`,
        );
        await era.printAndWait(
          `「你看，尤其是这颗敏感的小豆豆，我一直替主人留着呢，一碰就有反应哦♪」`,
        );
        // CFLAG:306  = 4（变量语义：CFLAG 族，306）
        chara(target).kojo.胸爱抚 = 4;
      } else if (
        era.get(`abl:${target}:17`) >= 3 &&
        (chara(target).kojo.自己扒开 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哼，想看就往最里面看个清楚吧，我才不会害羞呢♪」`);
        await era.printAndWait(
          `「连最深处都让你盯得一清二楚……光是被你看着，下面居然就发烫了♪」`,
        );
        // CFLAG:306  = 3（变量语义：CFLAG 族，306）
        chara(target).kojo.胸爱抚 = 3;
      } else if (chara(target).kojo.胸爱抚 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「少拿那种下流眼神往我下面瞅！堂堂魔王居然有这种癖好，真是变态！」`);
        await era.printAndWait(
          `「我只是照你说的掰开而已，才没有半点感觉……唔！」`,
        );
        // CFLAG:306  = 2（变量语义：CFLAG 族，306）
        chara(target).kojo.胸爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 8) {
    if (chara(target).kojo.插入手指 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「哈啊${heart(1)} 别光在外面蹭呀，手指直接往最里面捅进来，别跟我客气${heart(1)}」`,
        );
        await era.printAndWait(`「尽管使出浑身解数来折腾我吧，看我能不能全都接住${heart(1)}」`);
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        era.get(`talent:${target}:85`) === 1
      ) {
        await era.printAndWait(
          `「主人的手指滑进来了……果然还是你的手最合拍，再往里探深一点嘛♪」`,
        );
      } else {
        await era.printAndWait(`「嘶……喂，你这家伙下手没轻没重的！弄疼我了，轻一点！」`);
      }
      // CFLAG:TARGET:309  = 1（变量语义：CFLAG 族，TARGET:309）
      chara(target).kojo.插入手指 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.插入手指 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「嗯啊……手指顶到最深处了，搅得水声直响……真带劲${heart(1)}」`);
        await era.printAndWait(
          `「别停下！再加根手指进来，看我这里能不能把你夹得服服帖帖${heart(1)}」`,
        );
        // CFLAG:309  = 5（变量语义：CFLAG 族，309）
        chara(target).kojo.插入手指 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`mark:${target}:2`) === 3 &&
        (chara(target).kojo.插入手指 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「嗯……手指全被我吃进去了，主人这副专注的样子真让我开心♪」`);
        await era.printAndWait(`「${sc()}这里随时欢迎主人检阅，想怎么用手指欺负都随你♪」`);
        // CFLAG:309  = 4（变量语义：CFLAG 族，309）
        chara(target).kojo.插入手指 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (chara(target).kojo.插入手指 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……手指怎么插得这么深……小腹热得发慌，不对劲……」`,
        );
        await era.printAndWait(
          `${target_name}嘴上不服，腰肢却不知不觉随着你手指的抽送摆动起来。`,
        );
        // CFLAG:309  = 3（变量语义：CFLAG 族，309）
        chara(target).kojo.插入手指 = 3;
      } else if (chara(target).kojo.插入手指 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「喂、慢着！手指搅得太快了……别以为这样就能让我认输……啊！」`);
        // CFLAG:309  = 2（变量语义：CFLAG 族，309）
        chara(target).kojo.插入手指 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 9) {
    if (chara(target).kojo.舔肛 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「哈啊${heart(1)} 居然连后面都肯下嘴，算你识货${heart(1)} 再往里舔深一点，我保证让你见识什么叫极致反应${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「主、主人！别突然舔后面呀！那里本来就最敏感，被你含着实在太羞人了……嗯啊！」`);
      } else {
        await era.printAndWait(
          `「喂！你疯了吗，怎么往后面下嘴！快住口……别、别舔那里，腰要没力气了！」`,
        );
      }
      // CFLAG:TARGET:310  = 1（变量语义：CFLAG 族，TARGET:310）
      chara(target).kojo.舔肛 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`talent:${target}:77`) === 1 &&
        (chara(target).kojo.舔肛 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呀啊${heart(1)} 舌尖别往皱褶里钻啊……后穴一下子就酥透了！」`);
        await era.printAndWait(`「哈啊……后面本来就是我的死穴，被你这么又舔又吸，整条腰都快化掉了！」`);
        await era.printAndWait(`「别停！既然摸准了我的弱点，就给我舔个痛快，看谁先撑不住${heart(1)}」`);
        await era.printAndWait(`${target_name}的后庭被舌尖反复挑逗，平日的嚣张气焰荡然无存，只剩下甜腻发颤的喘息。`);
        // CFLAG:310  = 7（变量语义：CFLAG 族，310）
        chara(target).kojo.舔肛 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.舔肛 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「哈啊……嗯${heart(1)} 舌头竟然直接顶进后穴最深处了……太犯规了吧${heart(1)}」`,
        );
        await era.printAndWait(
          `「越来越带劲了${heart(1)} 再来点更过火的！${sc()}的后穴可是连舌头都能绞紧的头号名器！」`,
        );
        // CFLAG:310  = 6（变量语义：CFLAG 族，310）
        chara(target).kojo.舔肛 = 6;
      } else if (
        era.get(`talent:${target}:77`) === 1 &&
        (chara(target).kojo.舔肛 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哈啊……别客气，再用力舔后面${heart(1)}」`);
        await era.printAndWait(`「连后穴最深处都被你舔得舒舒服服……哼，我就承认你舌功不错吧。」`);
        await era.printAndWait(`「太棒了……干脆顺着后面把我整个人都吃干抹净好了♪」`);
        // CFLAG:310  = 5（变量语义：CFLAG 族，310）
        chara(target).kojo.舔肛 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.舔肛 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「咿嗯……明明被舔后面超丢人的，怎么会舒服成这样……」`);
        await era.printAndWait(
          `「呀啊……主人使诈！舌头怎么突然钻进最里面去了${heart(1)}」`,
        );
        // CFLAG:310  = 4（变量语义：CFLAG 族，310）
        chara(target).kojo.舔肛 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (chara(target).kojo.舔肛 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「唔……后穴被舌头舔着，麻酥酥的根本绷不住……我、我才没觉得舒服呢！」`);
        // CFLAG:310  = 3（变量语义：CFLAG 族，310）
        chara(target).kojo.舔肛 = 3;
      } else if (chara(target).kojo.舔肛 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「可恶……后面黏糊糊的难受死了……别以为舔几下就能让我破防……呜！」`,
        );
        // CFLAG:310  = 2（变量语义：CFLAG 族，310）
        chara(target).kojo.舔肛 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 10) {
    if (chara(target).kojo.振动宝石 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「哈啊……这玩意儿震得还挺带劲，还有什么厉害道具尽管拿出来，我照单全收${heart(1)}」`);
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        era.get(`talent:${target}:85`) === 1
      ) {
        await era.printAndWait(
          `「喂，那是什么魔族的新鲜玩意儿？哇、怎么一贴上来就嗡嗡震个不停……主人使诈啊！」`,
        );
      } else {
        await era.printAndWait(
          `「切，区区一颗破石头也想放倒${sc()}？少看扁人了……呀嗯！」`,
        );
      }
      // CFLAG:TARGET:311  = 1（变量语义：CFLAG 族，TARGET:311）
      chara(target).kojo.振动宝石 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.振动宝石 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……震得小豆豆都发烫了！再按紧一点，我的爱液都快把这颗宝石淹没了${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}被花核处传来的高频震动冲得仰起脖颈，忍不住放声娇吟。`,
        );
        // CFLAG:311  = 5（变量语义：CFLAG 族，311）
        chara(target).kojo.振动宝石 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`mark:${target}:2`) === 3 &&
        (chara(target).kojo.振动宝石 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嗯啊……主人，这点震动${sc()}撑得住，你尽管调高档位，我绝不叫停${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}在花核持续的震颤中扬起声调，脸颊泛起满足的红晕。`,
        );
        // CFLAG:311  = 4（变量语义：CFLAG 族，311）
        chara(target).kojo.振动宝石 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (chara(target).kojo.振动宝石 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呀啊……拿这种赖皮道具一直抵着，${sc()}怎么可能不……嗯♪」`);
        // CFLAG:311  = 3（变量语义：CFLAG 族，311）
        chara(target).kojo.振动宝石 = 3;
      } else if (chara(target).kojo.振动宝石 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「喂、关掉！震得我腿都麻了，靠道具赢算什么本事……咿！」`);
        // CFLAG:311  = 2（变量语义：CFLAG 族，311）
        chara(target).kojo.振动宝石 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 11 && era.get(`tequip:${target}:11`)) {
    if (chara(target).kojo.壶虫 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) === 1) {
        if (era_flag.assi > 0 && era_flag.assiplay) {
          await era.printAndWait(`${target_name}紧锁眉头，从齿缝间挤出一声压抑的痛哼。`);
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「哈啊……主人，睁大眼睛看好了，别漏掉任何一个细节${heart(1)}」`,
          );
          await era.printAndWait(
            `「${sc()}这里从今天起就是主人手下的头号专属名器了……唔啊，好涨${heart(1)}」`,
          );
          await era.printAndWait(`${target_name}强忍着破瓜的尖锐痛楚，脊背猛地弓了起来。`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「主人真坏心眼，居然用道具来拿走${sc()}最珍贵的第一次……唔，不过既然是你，我认了！」`,
          );
          await era.printAndWait(`${target_name}死死咬住下唇，硬撑着熬过破处那一阵剧痛。`);
        } else {
          await era.printAndWait(`「可恶……居然拿这种恶心的虫子夺走${sc()}的处女之身……这笔账我记下了！」`);
        }
      } else {
        if (era_flag.assi > 0 && era_flag.assiplay) {
          await era.printAndWait(`${target_name}被体内蠕动的异物感顶得直皱眉头。`);
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「哈啊${heart(1)} 这条蠕虫一气钻到最深处了，分量够足的嘛${heart(1)}」`,
          );
          await era.printAndWait(
            `「唔啊……还在肚子里扭来扭去地蹭，真会挑地方磨人${heart(1)}」`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「嗯啊……整条都吞进最深处了……主人，${sc()}被撑得满满的，脑袋都晕乎乎了……」`,
          );
        } else {
          await era.printAndWait(`「喂！这玩意儿太粗了，别硬往里塞啊！你懂不懂轻重！」`);
        }
      }
      // CFLAG:312  = 1（变量语义：CFLAG 族，312）
      chara(target).kojo.壶虫 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(
          `${player_name}勾起嘴角，毫不留情地将蠕虫一路顶进了${target_name}花径的最深处。`,
        );
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.壶虫 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呀啊${heart(1)} 直接顶到花心了！看我把这条虫子绞得死死的……哈啊要去了${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}的花心被蠕虫反复顶撞，浑身爽得不住发抖。`,
        );
        // CFLAG:312  = 5（变量语义：CFLAG 族，312）
        chara(target).kojo.壶虫 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.壶虫 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……明明只是替身道具，却被撑得这么舒服……不过下次还是得主人亲自上才够味哦。」`,
        );
        await era.printAndWait(`${target_name}眼里泛着水光，得意地摆动腰肢迎合着体内的蠕动。`);
        // CFLAG:312  = 4（变量语义：CFLAG 族，312）
        chara(target).kojo.壶虫 = 4;
      } else if (
        era.get(`abl:${target}:2`) >= 3 &&
        (chara(target).kojo.壶虫 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……腰怎么自己扭起来了……我才不是输给了区区一条虫子呢♪」`);
        // CFLAG:312  = 3（变量语义：CFLAG 族，312）
        chara(target).kojo.壶虫 = 3;
      } else if (chara(target).kojo.壶虫 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「唔……这也太粗了，撑得难受死了……赶紧给我拿出去！」`);
        // CFLAG:312  = 2（变量语义：CFLAG 族，312）
        chara(target).kojo.壶虫 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 11 &&
    ((era.get(`tequip:${target}:11`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (chara(target).kojo.壶虫着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「哈啊……这就抽出来啦？我才刚热完身，正打算连着再吃几条呢！」`);
      // CFLAG:372  = 3（变量语义：CFLAG 族，372）
      chara(target).kojo.壶虫着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (chara(target).kojo.壶虫着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「唔啊……猛地抽出来，里面空落落的，主人快拿你自己填满嘛♪」`);
      // CFLAG:372  = 2（变量语义：CFLAG 族，372）
      chara(target).kojo.壶虫着脱 = 2;
    } else if (chara(target).kojo.壶虫着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「呼……哈……终于把这恶心玩意儿弄出去了……哼，我还撑得住！」`);
      // CFLAG:372  = 1（变量语义：CFLAG 族，372）
      chara(target).kojo.壶虫着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 12) {
    if (chara(target).kojo.振动杖 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「呀啊……这震动直接往骨头里钻${heart(1)} 别停啊，我看我能硬扛到第几档${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「哼，这魔族法杖花样还挺多♪ 慢、慢着，怎么开这么强……呀啊！」`,
        );
      } else {
        await era.printAndWait(`「拿根破杖子抵着我就想让我求饶？少做梦了……呀、怎么震得这么猛！」`);
      }
      // CFLAG:313  = 1（变量语义：CFLAG 族，313）
      chara(target).kojo.振动杖 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.振动杖 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……这股猛震直接把腰都震酥了${heart(1)} 再开大一档，我绝不认输${heart(1)}」`,
        );
        // CFLAG:313  = 5（变量语义：CFLAG 族，313）
        chara(target).kojo.振动杖 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.振动杖 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嗯啊……主人尽管再压紧一点，别人早就哭着喊停了，也就我能陪你玩到底♪」`,
        );
        // CFLAG:313  = 4（变量语义：CFLAG 族，313）
        chara(target).kojo.振动杖 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (chara(target).kojo.振动杖 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……别、别老按着同一个地方震啊……魔王大人，算你这招够狠♪」`);
        // CFLAG:313  = 3（变量语义：CFLAG 族，313）
        chara(target).kojo.振动杖 = 3;
      } else if (chara(target).kojo.振动杖 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「切……这点震动对我来说根本小菜一碟……呀啊！」`);
        // CFLAG:313  = 2（变量语义：CFLAG 族，313）
        chara(target).kojo.振动杖 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 13 && era.get(`tequip:${target}:13`)) {
    if (chara(target).kojo.肛门虫 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「呀啊……后面本来就是我的死穴，一塞进这种会扭的玩意儿，整条腰直接软掉了${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「咿！整条都滑进后穴里了……又涨又麻，不过既然是主人给的考验，我咬牙也扛得住！」`,
        );
      } else {
        await era.printAndWait(`「喂！把这种活物往我后面塞，你有没有底线啊！快给我扯出去！」`);
      }
      // CFLAG:TARGET:314  = 1（变量语义：CFLAG 族，TARGET:314）
      chara(target).kojo.肛门虫 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`talent:${target}:77`) === 1 &&
        (chara(target).kojo.肛门虫 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……后穴被顶得爽透了${heart(1)} 瞧瞧${sc()}这副吞吐自如的架势，谁能比得过我${heart(1)}」`,
        );
        await era.printAndWait(
          `「太带劲了……${sc()}的后庭一碰就高潮迭起，论后面能有多敏感，全城我排第一${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}被后庭汹涌的快感冲得眼神迷离，嘴角挂着晶亮水丝，声调越扬越高。`,
        );
        // CFLAG:314  = 9（变量语义：CFLAG 族，314）
        chara(target).kojo.肛门虫 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.肛门虫 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊${heart(1)} 后面麻得快扛不住了！不行，我还没把主人伺候服气呢，怎么能先倒下${heart(1)}」`,
        );
        await era.printAndWait(
          `「唔啊……里面被撑得发酸，合都快合不拢了……后穴要被你彻底玩坏啦${heart(1)}」`,
        );
        await era.printAndWait(
          `蠕虫在肠壁里每扭动一下，${target_name}便绷不住架子，从唇边漏出一声短促的惊喘。`,
        );
        // CFLAG:314  = 8（变量语义：CFLAG 族，314）
        chara(target).kojo.肛门虫 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.肛门虫 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔啊……后面一抽一缩的，明明是弱点却爽得让人停不下来${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}的后庭本就敏感得要命，蠕虫稍一挪动便激得她脊背发紧。`);
        // CFLAG:314  = 7（变量语义：CFLAG 族，314）
        chara(target).kojo.肛门虫 = 7;
      } else if (
        era.get(`talent:${target}:77`) === 1 &&
        (chara(target).kojo.肛门虫 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呀啊！别客气，让它在后面尽管往深处钻，我倒要看看它能有多大能耐${heart(1)}」`,
        );
        await era.printAndWait(
          `「哼，连这种怪物塞进后面都能轻松驾驭，${sc()}的耐力可是独一份的♪」`,
        );
        await era.printAndWait(`「主人，快看仔细了，${sc()}这处最敏感的后庭是不是特别争气♪」`);
        // CFLAG:314  = 6（变量语义：CFLAG 族，314）
        chara(target).kojo.肛门虫 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.肛门虫 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嗯啊……主人使坏，明知道我后面最怕碰……里面又热又麻，完全绷不住了${heart(1)}」`,
        );
        await era.printAndWait(`蠕虫每次在后穴里轻轻一顶，${target_name}便忍不住低哼一声。`);
        // CFLAG:314  = 5（变量语义：CFLAG 族，314）
        chara(target).kojo.肛门虫 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.肛门虫 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人，别光看着笑呀……后面被搅得浑身发软，快拉我一把嘛……嗯啊♪」`);
        await era.printAndWait(`${target_name}的后庭本就敏感得要命，蠕虫稍一挪动便激得她脊背发紧。`);
        // CFLAG:314  = 4（变量语义：CFLAG 族，314）
        chara(target).kojo.肛门虫 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.肛门虫 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……才、才不对！我后穴根本没觉得舒服，只是这玩意儿太会钻空子了……啊♪」`,
        );
        // CFLAG:314  = 3（变量语义：CFLAG 族，314）
        chara(target).kojo.肛门虫 = 3;
      } else if (chara(target).kojo.肛门虫 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……可恶，后面怎么越来越烫……别胡思乱想，快给我顶住！」`);
        // CFLAG:314  = 2（变量语义：CFLAG 族，314）
        chara(target).kojo.肛门虫 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 13 &&
    ((era.get(`tequip:${target}:13`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:77`) === 1 &&
      era.get(`talent:${target}:76`) === 1 &&
      (chara(target).kojo.肛门虫着脱 < 6 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「哈啊……怎么才这么一会儿就拔出来？我后面还没吃够呢，再多塞点进来！」`);
      // CFLAG:374  = 6（变量语义：CFLAG 族，374）
      chara(target).kojo.肛门虫着脱 = 6;
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (chara(target).kojo.肛门虫着脱 < 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「咿呀……猛地抽出来，后穴还大张着合不上，风一吹都发痒${heart(1)}」`);
      // CFLAG:374  = 5（变量语义：CFLAG 族，374）
      chara(target).kojo.肛门虫着脱 = 5;
    } else if (
      era.get(`talent:${target}:77`) === 1 &&
      (chara(target).kojo.肛门虫着脱 < 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「喂，谁准你拔出去的！我后面正上头呢，赶紧给我塞回去！」`);
      // CFLAG:374  = 4（变量语义：CFLAG 族，374）
      chara(target).kojo.肛门虫着脱 = 4;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (chara(target).kojo.肛门虫着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「哈……哈……后面被撑得合不拢了，主人，你可得好好安抚我才行……」`);
      // CFLAG:374  = 3（变量语义：CFLAG 族，374）
      chara(target).kojo.肛门虫着脱 = 3;
    } else if (
      era.get(`abl:${target}:3`) >= 3 &&
      (chara(target).kojo.肛门虫着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「唔嗯♪ 拔出来那一下怎么反而更麻了……才不是舍不得呢！」`);
      // CFLAG:374  = 2（变量语义：CFLAG 族，374）
      chara(target).kojo.肛门虫着脱 = 2;
    } else if (chara(target).kojo.肛门虫着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「呼……哈……总算弄出去了……哼，我就说这点把戏奈何不了我！」`);
      // CFLAG:374  = 1（变量语义：CFLAG 族，374）
      chara(target).kojo.肛门虫着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 14 && era.get(`tequip:${target}:14`)) {
    if (chara(target).kojo.阴蒂夹 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「哈啊……这夹子咬得够紧的嘛！来吧，把压箱底的玩具全招呼上来，我绝不皱眉头${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「主人，${sc()}没那么娇气，尽管按你的兴致夹紧一点，我扛得住……嗯啊♪」`,
        );
      } else {
        await era.printAndWait(`「慢着！往哪儿夹呢！那种地方怎么能上夹子……疼死啦，快松开！」`);
      }
      // CFLAG:315  = 1（变量语义：CFLAG 族，315）
      chara(target).kojo.阴蒂夹 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.阴蒂夹 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……这力道夹得我浑身发麻，差点连侍奉的手脚都乱了，再来更狠的${heart(1)}」`,
        );
        // CFLAG:315  = 4（变量语义：CFLAG 族，315）
        chara(target).kojo.阴蒂夹 = 4;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.阴蒂夹 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嗯啊……小豆豆又涨又麻，主人，你看我忍耐力是不是头一号的${heart(1)}」`,
        );
        // CFLAG:315  = 3（变量语义：CFLAG 族，315）
        chara(target).kojo.阴蒂夹 = 3;
      } else if (chara(target).kojo.阴蒂夹 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……太紧了，下面麻得要命……快点把这鬼东西摘下来！」`);
        // CFLAG:315  = 2（变量语义：CFLAG 族，315）
        chara(target).kojo.阴蒂夹 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 14 &&
    ((era.get(`tequip:${target}:14`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (chara(target).kojo.阴蒂夹着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「哈啊……松开那一下爽劲直冲天灵盖，再来一轮我也奉陪${heart(1)}」`);
      // CFLAG:375  = 3（变量语义：CFLAG 族，375）
      chara(target).kojo.阴蒂夹着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (chara(target).kojo.阴蒂夹着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「哈啊……刚才可真是过瘾，主人下次还给我戴上吧♪」`);
      // CFLAG:375  = 2（变量语义：CFLAG 族，375）
      chara(target).kojo.阴蒂夹着脱 = 2;
    } else if (chara(target).kojo.阴蒂夹着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「呼……摘了半天下面还麻酥酥的……哼，下次可别指望靠这种小道具赢我！」`);
      // CFLAG:375  = 1（变量语义：CFLAG 族，375）
      chara(target).kojo.阴蒂夹着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 15 && era.get(`tequip:${target}:15`)) {
    if (chara(target).kojo.乳头夹 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「哈啊……乳尖被咬得又紧又麻，这股刺激感正合我胃口${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「主人，胸口被夹得一跳一跳的……不过看在你喜欢看我这样，我才不会喊停呢！」`);
      } else {
        await era.printAndWait(
          `「你敢把那种夹子往${sc()}胸口上挂……呀！怎么一下子全麻掉了！」`,
        );
      }
      // CFLAG:316  = 1（变量语义：CFLAG 族，316）
      chara(target).kojo.乳头夹 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.乳头夹 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈哈……乳头麻得发烫，连带着小腹都热起来了，这感觉够劲${heart(1)}」`,
        );
        // CFLAG:316  = 4（变量语义：CFLAG 族，316）
        chara(target).kojo.乳头夹 = 4;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.乳头夹 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呼……胸口酥酥麻麻的，主人果然最懂怎么让我舒服了♪」`);
        // CFLAG:316  = 3（变量语义：CFLAG 族，316）
        chara(target).kojo.乳头夹 = 3;
      } else if (chara(target).kojo.乳头夹 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「唔……胸口又痛又麻，赶紧给我摘了！算我今天大意了！」`);
        // CFLAG:316  = 2（变量语义：CFLAG 族，316）
        chara(target).kojo.乳头夹 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 15 &&
    ((era.get(`tequip:${target}:15`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (chara(target).kojo.乳头夹着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「哈啊……刚一松开，胸口反而更敏感了，真想再玩一次${heart(1)}」`);
      // CFLAG:376  = 3（变量语义：CFLAG 族，376）
      chara(target).kojo.乳头夹着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (chara(target).kojo.乳头夹着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「唔……你看，乳头都肿得硬邦邦的了，主人快帮我揉揉嘛${heart(1)}」`);
      // CFLAG:376  = 2（变量语义：CFLAG 族，376）
      chara(target).kojo.乳头夹着脱 = 2;
    } else if (chara(target).kojo.乳头夹着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「嘶……都夹红肿了……你这家伙下手真黑！」`);
      // CFLAG:376  = 1（变量语义：CFLAG 族，376）
      chara(target).kojo.乳头夹着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 16 && era.get(`tequip:${target}:16`)) {
    if (chara(target).kojo.榨乳器 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「哈啊……一吸就飙出来这么多，论产量我绝对也是头一名${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「呀啊……主人别跟宝宝抢奶喝呀，不过你要真这么想喝，分你一点也不是不行${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「喂，你拿这种畜牧用的玩意儿往我胸口扣，到底想干什么！」`);
      }
      // CFLAG:317  = 1（变量语义：CFLAG 族，317）
      chara(target).kojo.榨乳器 = 1;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.榨乳器 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈哈……被这么一抽一吸的，胸口酥麻得停不下来，看我一口气给你灌满一瓶${heart(1)}」`,
        );
        // CFLAG:317  = 4（变量语义：CFLAG 族，317）
        chara(target).kojo.榨乳器 = 4;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.榨乳器 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('shoulder', target, 0.15)}「嗯啊……主人，吸力调得太大了啦……胸口都被抽得发软了${heart(1)}」`,
        );
        // CFLAG:317  = 3（变量语义：CFLAG 族，317）
        chara(target).kojo.榨乳器 = 3;
      } else if (chara(target).kojo.榨乳器 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「可恶……跟挤牛奶一样没完没了的，赶紧把这鬼机器关掉！」`);
        // CFLAG:317  = 2（变量语义：CFLAG 族，317）
        chara(target).kojo.榨乳器 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 16 &&
    ((era.get(`tequip:${target}:16`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (chara(target).kojo.榨乳器着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「哈……这就收工了？才挤这么点，我可还能再装满好几罐呢！」`);
      // CFLAG:377  = 3（变量语义：CFLAG 族，377）
      chara(target).kojo.榨乳器着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (chara(target).kojo.榨乳器着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呼……满满当当一大罐呢，主人，我是不是特别能干，快夸夸我${heart(1)}」`);
      // CFLAG:377  = 2（变量语义：CFLAG 族，377）
      chara(target).kojo.榨乳器着脱 = 2;
    } else if (chara(target).kojo.榨乳器着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「哈……胸口都被吸空了，酸胀得要命……你这家伙真够折腾人的！」`);
      // CFLAG:377  = 1（变量语义：CFLAG 族，377）
      chara(target).kojo.榨乳器着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 19 && era.get(`tequip:${target}:19`)) {
    if (chara(target).kojo.肛珠 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「哈啊……一整串珠子全吞进后穴里了！怎么样，我后面的吞吐量够惊人吧${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「唔……这么大一串珠子，主人真会挑花样……行吧，谁让我最惯着你呢，按你喜欢的来吧。」`,
        );
      } else {
        await era.printAndWait(
          `「慢着！你手里拎着那一长串珠子想往哪儿塞？！绝、绝对不行！别碰${sc()}的后面！」`,
        );
      }
      // CFLAG:TARGET:320  = 1（变量语义：CFLAG 族，TARGET:320）
      chara(target).kojo.肛珠 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`talent:${target}:77`) === 1 &&
        (chara(target).kojo.肛珠 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「哈啊……才这几颗哪够塞牙缝的！尽管往${sc()}后穴里再塞几颗，我全吞得下${heart(1)}」`,
        );
        await era.printAndWait(
          `「后穴一空下来就痒得心慌，塞得满满当当才最痛快${heart(1)}」`,
        );
        await era.printAndWait(
          `「呼……一整串全部通关♪ 珠子在${sc()}腹腔深处一滚一顶，爽得浑身发麻${heart(1)}」`,
        );
        // CFLAG:320  = 8（变量语义：CFLAG 族，320）
        chara(target).kojo.肛珠 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.肛珠 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……后穴深处全被珠子塞满，一动就互相挤着磨肠壁……太刺激了${heart(1)}」`,
        );
        await era.printAndWait(
          `「呀啊${heart(1)} 后面太敏感了，嘴上想硬撑都撑不住啦${heart(1)}」`,
        );
        // CFLAG:320  = 8（变量语义：CFLAG 族，320）
        chara(target).kojo.肛珠 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.肛珠 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……后面塞得满满当当，每动一下都麻进骨头里，真带劲${heart(1)}」`,
        );
        await era.printAndWait(`「唔……腿都发软了，不过我可不会认输，照样能把你伺候好${heart(1)}」`);
        // CFLAG:320  = 7（变量语义：CFLAG 族，320）
        chara(target).kojo.肛珠 = 7;
      } else if (
        era.get(`talent:${target}:77`) === 1 &&
        (chara(target).kojo.肛珠 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「一颗、两颗、三颗……哈哈，听见没，整串珠子全被${sc()}的后穴一口气吃下去了♪」`,
        );
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「瞧好了，塞这么多颗进去，${sc()}的后庭照样游刃有余，服气了吧？」`,
        );
        await era.printAndWait(`「主人，别客气，尽管再狠狠欺负${sc()}最敏感的后面吧♪」`);
        // CFLAG:320  = 6（变量语义：CFLAG 族，320）
        chara(target).kojo.肛珠 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.肛珠 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嗯啊……居然真的一颗不剩全吃进去了！主人快夸夸我，${sc()}后面是不是超厉害${heart(1)}」`,
        );
        await era.printAndWait(`「哼哼，在主人的调教下，${sc()}的后庭现在可是越来越能干了哦♪」`);
        // CFLAG:320  = 5（变量语义：CFLAG 族，320）
        chara(target).kojo.肛珠 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.肛珠 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「整串都吞进后面了……小腹涨鼓鼓的又热又麻，主人，这感觉太犯规了……」`,
        );
        // CFLAG:320  = 4（变量语义：CFLAG 族，320）
        chara(target).kojo.肛珠 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.肛珠 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「咿！后面被顶得发麻……可恶，塞这种东西进来怎么会觉得舒服……绝对是错觉！」`,
        );
        // CFLAG:320  = 3（变量语义：CFLAG 族，320）
        chara(target).kojo.肛珠 = 3;
      } else if (chara(target).kojo.肛珠 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「涨死了！把那串鬼珠子从我后面扯出去……听见没有！」`);
        // CFLAG:320  = 2（变量语义：CFLAG 族，320）
        chara(target).kojo.肛珠 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 19 &&
    ((era.get(`tequip:${target}:19`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:77`) === 1 &&
      era.get(`talent:${target}:76`) === 1 &&
      (chara(target).kojo.肛珠着脱 < 6 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「呀啊……一颗接一颗猛地扯出来，后穴直接炸开烟花，脑子全白了${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}空虚的后穴像是意犹未尽，一抽一缩地翕动着。`,
      );
      // CFLAG:379  = 6（变量语义：CFLAG 族，379）
      chara(target).kojo.肛珠着脱 = 6;
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (chara(target).kojo.肛珠着脱 < 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `${maybe_opener('shoulder', target, 0.15)}「哈啊……后穴一下子空了，痒得难受死了，快再塞点更厉害的进来${heart(1)}」`,
      );
      // CFLAG:379  = 5（变量语义：CFLAG 族，379）
      chara(target).kojo.肛珠着脱 = 5;
    } else if (
      era.get(`talent:${target}:77`) === 1 &&
      (chara(target).kojo.肛珠着脱 <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「呀啊♪ 算我服了……${sc()}这处后庭彻底被你惯坏了，不塞满就浑身不自在……」`,
      );
      await era.printAndWait(
        `${target_name}空虚的后穴像是意犹未尽，一抽一缩地翕动着。`,
      );
      // CFLAG:379  = 4（变量语义：CFLAG 族，379）
      chara(target).kojo.肛珠着脱 = 4;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (chara(target).kojo.肛珠着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「唔啊……连个招呼都不打就一口气扯出来，主人太坏心眼啦……」`);
      // CFLAG:379  = 3（变量语义：CFLAG 族，379）
      chara(target).kojo.肛珠着脱 = 3;
    } else if (
      era.get(`abl:${target}:3`) >= 3 &&
      (chara(target).kojo.肛珠着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「唔……才、才刚拔完而已，我根本没腿软，少小看人了！」`);
      // CFLAG:379  = 2（变量语义：CFLAG 族，379）
      chara(target).kojo.肛珠着脱 = 2;
    } else if (chara(target).kojo.肛珠着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「呼……哈……后面火辣辣的还在一跳一跳……可恶，这笔账早晚讨回来！」`);
      // CFLAG:379  = 1（变量语义：CFLAG 族，379）
      chara(target).kojo.肛珠着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 20) {
    if (chara(target).kojo.正常位 === 0) {
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:76`) === 1) {
          if (era_flag.assi > 0 && era_flag.assiplay) {
            await era.printAndWait(
              `${master_name}下令让${target_name}就这么大大张开双腿……`,
            );
            await era.printAndWait(
              `「哈……主人这么想亲眼看${sc()}破处啊？行啊，睁大眼睛看清楚，我可不会输给区区疼痛的♪」`,
            );
            if (
              era.get(`talent:${target}:110`) === 1 ||
              era.get(`talent:${target}:114`) === 1 ||
              era.get(`talent:${target}:119`) === 1
            ) {
              await era.printAndWait(
                `${assi_name}毫不客气地伸手揉捏起${target_name}丰满的胸脯……`,
              );
            }
            if (
              era.get(`talent:${target}:110`) === 1 ||
              era.get(`talent:${target}:114`) === 1 ||
              era.get(`talent:${target}:119`) === 1
            ) {
              await era.printAndWait(
                `「唔、喂！手劲轻点啊，揉得胸口又麻又痛……${heart(1)}」`,
              );
            }
            await era.printAndWait(
              `${assi_name}勾起坏笑，毫不留情地挺腰一顶，滚烫的肉棒一口气贯穿了最深处……`,
            );
            await era.printAndWait(
              `「唔啊！好深……破开了……主人你快看，连第一次我也能稳稳吃下去……${heart(1)}」`,
            );
          } else if (era.get(`talent:${target}:314`) === 9) {
            await era.printAndWait(
              `「哈啊${heart(1)}……一下就顶到最里面了……好烫、好胀${heart(1)}」`,
            );
            await era.printAndWait(
              `「这副变成魔族的身子，第一次本来就该献给主人……能被你亲手开苞，我才是赢家吧♪」`,
            );
            await era.printAndWait(`${target_name}笑得眉眼飞扬，十指紧扣着握住了你的双手……`);
            await era.printAndWait(
              `「嗯哈${heart(1)}……主人的肉棒这么烫，小穴里全被撑满了……我的侍奉肯定是最棒的吧${heart(1)}」`,
            );
            await era.printAndWait(
              `${maybe_opener('cheek', target, 0.15)}「再来、再用力点！让${sc()}爽到顶，我也绝对会让你舒服到挪不开身${heart(1)}」`,
            );
          } else {
            await era.printAndWait(
              `「嗯哈${heart(1)}……早就等不及把第一次交出去了，可别小看我的本事${heart(1)}」`,
            );
            await era.printAndWait(`「唔……这点撕裂的痛算什么，我连眉头都不会皱一下……嗯！」`);
            await era.printAndWait(
              `${target_name}咬牙忍过初次的刺痛，手臂和双腿主动缠紧了你的身子……`,
            );
            await era.printAndWait(
              `「哈啊……这下总算轮到我的小穴大显身手了，好好享受主人的专属第一名吧${heart(1)}」`,
            );
          }
        } else if (era.get(`talent:${target}:85`) === 1) {
          if (era_flag.assi > 0 && era_flag.assiplay) {
            await era.printAndWait(
              `${master_name}下令让${target_name}就这么大大张开双腿……`,
            );
            await era.printAndWait(
              `「既然是主人的命令……我撑得住，绝对不丢人！可、可是主人你别一直盯着看啊……唔！」`,
            );
            if (
              era.get(`talent:${target}:110`) === 1 ||
              era.get(`talent:${target}:114`) === 1 ||
              era.get(`talent:${target}:119`) === 1
            ) {
              await era.printAndWait(
                `${assi_name}毫不客气地伸手揉捏起${target_name}丰满的胸脯……`,
              );
            }
            if (
              era.get(`talent:${target}:110`) === 1 ||
              era.get(`talent:${target}:114`) === 1 ||
              era.get(`talent:${target}:119`) === 1
            ) {
              await era.printAndWait(`「唔！手拿开啦，别那么用力捏胸口！」`);
            }
            await era.printAndWait(
              `${assi_name}被${target_name}嘴硬的模样勾起了捉弄的心思，腰身一沉，肉棒强硬地撞进了最深处……`,
            );
            await era.printAndWait(
              `「呜啊！好痛……不、别看过来……主人，这种狼狈样子不准看啊！」`,
            );
          } else if (era.get(`talent:${target}:314`) === 9) {
            await era.printAndWait(
              `「哈啊……把${sc()}变成魔族，本来就是为了这一刻吧……我可一点都不后悔${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}在肉棒缓缓推入时轻哼一声，双臂紧紧环住了你的脖颈。`,
            );
            await era.printAndWait(
              `「像恋人一样面对面抱着……主人果然最疼我了，别人肯定没这待遇吧${heart(3)}」`,
            );
            await era.printAndWait(`${target_name}眼角带着藏不住的得意，往你怀里亲昵地蹭了蹭……`);
            await era.printAndWait(
              `「没关系，我撑得住……按主人喜欢的来动吧，我会好好接住你的${heart(1)}」`,
            );
          } else {
            await era.printAndWait(
              `「哈……主人，把${sc()}最珍贵的第一次交给你，我可是打从心底得意着呢${heart(1)}」`,
            );
            await era.printAndWait(
              `「这点痛根本不算什么，主人尽管动吧……我才不会喊疼呢，嗯！」`,
            );
            await era.printAndWait(
              `「才、才不是哭了！只是眼角被逼出一点生理泪水而已……唔、好深！」`,
            );
            await era.printAndWait(
              `随着${master_name}放缓动作轻轻往上顶，${target_name}嘴上硬撑着，泪珠却还是顺着眼角滚落下来。`,
            );
          }
        } else {
          if (era_flag.assi > 0 && era_flag.assiplay) {
            await era.printAndWait(
              `${master_name}下令让${assi_name}按住${target_name}，将肉棒强行顶进了紧窄的秘裂中……`,
            );
            await era.printAndWait(
              `「放开我！你明明也是勇者，干嘛乖乖听那家伙的摆布……唔啊！」`,
            );
            await era.printAndWait(
              `${assi_name}听见${target_name}的质问只嗤笑一声，毫不留情地贯穿了她的贞操……`,
            );
            await era.printAndWait(
              `向来嘴硬不肯服输的${target_name}，也在撕裂般的剧痛与屈辱下红了眼眶，忍不住哭出声来。`,
            );
            await era.printAndWait(
              `「混蛋……快抽出去！区区这种折辱，我绝不会……呜、好痛！」`,
            );
          } else {
            await era.printAndWait(
              `${maybe_opener('gaze', target, 0.15)}「唔……才、才不痛呢！已经进到底了吧，快点结束……喂，怎么还在动！？」`,
            );
            await era.printAndWait(
              `向来嘴硬不肯服输的${target_name}，也在抽送的剧痛与屈辱下红了眼眶，忍不住哭出声来。`,
            );
            await era.printAndWait(
              `「停下……混蛋！别以为这样就能让我认输……呜、好痛！」`,
            );

            if (era.get(`talent:${target}:317`) === 4) {
              await era.printAndWait(
                `「呜……要是第一次是交给他、在他的怀里该多好……混蛋！」`,
              );
              await era.printAndWait(
                `${target_name}脑海里闪过故乡恋人的模样，咬着嘴唇在屈辱中承受着侵犯……`,
              );
            }
          }
        }
      } else {
        if (era_flag.assi > 0 && era_flag.assiplay) {
          if (era.get(`talent:${target}:76`) === 1) {
            await era.printAndWait(`「嗯哈……这根东西也挺有劲的嘛${heart(1)}」`);
            if (
              era.get(`talent:${target}:110`) === 1 ||
              era.get(`talent:${target}:114`) === 1 ||
              era.get(`talent:${target}:119`) === 1
            ) {
              await era.printAndWait(
                `${assi_name}毫不客气地揉捏起${target_name}丰满的胸脯……`,
              );
              await era.printAndWait(
                `「哈啊……喂，揉得这么重，胸口都发麻了啦${heart(1)}」`,
              );
            }
            await era.printAndWait(
              `${assi_name}一路顶进${target_name}小穴的最深处，贴在${target_name}耳边低声挑逗起来……`,
            );
            await era.printAndWait(
              `「哼、承认就承认！${sc()}在主人眼皮底下被干，照样爽得发抖……看好了主人${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}脸上挂着又羞又狂的笑意，迎着${assi_name}的撞击扭起了腰……`,
            );
          } else if (era.get(`talent:${target}:85`) === 1) {
            await era.printAndWait(
              `${assi_name}下令让${target_name}就这么大大张开双腿……`,
            );
            await era.printAndWait(
              `「主人的命令我当然会听……可别以为我会输给你！主人、求你别一直盯着看啊……唔！」`,
            );
            if (
              era.get(`talent:${target}:110`) === 1 ||
              era.get(`talent:${target}:114`) === 1 ||
              era.get(`talent:${target}:119`) === 1
            ) {
              await era.printAndWait(
                `${assi_name}毫不客气地揉捏起${target_name}丰满的胸脯……`,
              );
              await era.printAndWait(`「唔！这点力道才不痛……别乱摸了！」`);
            }
            await era.printAndWait(`${assi_name}抿嘴坏笑，故意沉腰狠狠往里一捅……`);
            await era.printAndWait(
              `「呜啊${heart(1)} 别顶那里${heart(1)}……要去了、不行，主人别看我这副样子啊！」`,
            );
            await era.printAndWait(
              `「不行了……明明只想给主人看的……别在主人面前弄成这样啊${heart(1)}」`,
            );
          } else {
            await era.printAndWait(`「唔……休想听我求饶……哼！」`);
            await era.printAndWait(
              `${target_name}死死咬着牙关，硬撑着承受${assi_name}的凌辱。`,
            );
            await era.printAndWait(
              `${assi_name}露出捉弄般的笑意，刻意放慢又重重顶弄着折腾${target_name}……`,
            );
          }
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「哈啊……让我抱紧点嘛${heart(1)} 来吧，看你能不能把我干服气${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}双臂主动缠上${master_name}的脖颈，腰肢已经迫不及待地贴了上来……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「嗯……这样面对面被主人抱着，我就知道主人最偏心我了……」`);
          await era.printAndWait(`${target_name}眉眼弯弯，满怀爱意地往你怀里撒娇……`);
        } else if (has_body_gap(target, 20)) {
          mark_first_played();
          await era.printAndWait(
            `「别笑得那么得意！外面被你弄得发软是一回事，真要进来我可不会就此认输……你、你慢一点！」`,
          );
          await era.printAndWait(
            `${target_name}扬起下巴死死撑着不肯露怯，双腿却在陌生的侵入下止不住地发抖。`,
          );
        } else {
          await era.printAndWait(
            `「哈……快点住手！别以为做这种事就能让${sc()}低头……唔！」`,
          );
        }
      }
      // CFLAG:321  = 1（变量语义：CFLAG 族，321）
      chara(target).kojo.正常位 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「嗯哈${heart(1)}……好深、再撞重点${heart(1)}」`);
          if (
            era.get(`talent:${target}:110`) === 1 ||
            era.get(`talent:${target}:114`) === 1 ||
            era.get(`talent:${target}:119`) === 1
          ) {
            await era.printAndWait(
              `${assi_name}毫不客气地揉捏起${target_name}丰满的胸脯……`,
            );
            await era.printAndWait(
              `「哈啊……别光顾着使蛮力，揉得再巧一点嘛${heart(1)}」`,
            );
          }
          await era.printAndWait(
            `${assi_name}一路顶进${target_name}小穴的最深处，贴在${target_name}耳边低声挑逗起来……`,
          );
          await era.printAndWait(
            `「那当然！${sc()}在主人面前被这样干，照样爽得要飞起来……主人你可得看仔细了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}脸上挂着又羞又狂的笑意，迎着${assi_name}的撞击扭起了腰……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「哈啊……这么快就顶到最里面了……唔${heart(1)}」`,
          );
          if (
            era.get(`talent:${target}:110`) === 1 ||
            era.get(`talent:${target}:114`) === 1 ||
            era.get(`talent:${target}:119`) === 1
          ) {
            await era.printAndWait(
              `${assi_name}毫不客气地揉捏起${target_name}丰满的胸脯……`,
            );
            await era.printAndWait(`「唔！这点力道才不痛……手别乱捏！」`);
          }
          await era.printAndWait(`${assi_name}抿嘴坏笑，故意沉腰狠狠往里一捅……`);
          await era.printAndWait(
            `「呜啊${heart(1)} 别顶那里${heart(1)}……主人别看过来、我才不想被看见这副样子！」`,
          );
          await era.printAndWait(`「不行了……在主人面前要忍不住了……快停下啊${heart(1)}」`);
        } else {
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「唔……少得意了……这点程度休想让我服软！」`);
          await era.printAndWait(
            `${target_name}死死咬着牙关，硬撑着承受${assi_name}的凌辱。`,
          );
          await era.printAndWait(
            `${assi_name}露出捉弄般的笑意，刻意折腾着嘴硬的${target_name}……`,
          );
        }
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.正常位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「哈啊……没错，我就是爱死被肉棒狠狠贯穿的痛快劲了${heart(1)}」`,
          );
          await era.printAndWait(
            `「抱紧我，今天可别想轻易抽身……干到你彻底服气为止吧${heart(1)}」`,
          );
          await era.printAndWait(`${target_name}爽得眼角泛红，整个人几乎要化在炽热的快感里……`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「嗯哈……腿我都自己掰到最开了，直接顶到最深处来啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}说着便把双腿大张到极限，得意地将整根肉棒吞了进去。`,
          );
          await era.printAndWait(
            `「哈啊${heart(1)}……别客气，使出全力把我的小穴干到发软吧${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「嗯哈${heart(1)}……怎么样${heart(1)} 我的小穴夹得最紧、侍奉得最棒吧${heart(1)}」`,
          );
          await era.printAndWait(
            `「唔、明明是我要占上风好好侍奉你的……怎么${sc()}反倒爽得腰都软了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被${player_name}顶得连连讨饶，甜腻的喘息声越拔越高……`,
          );
        }
        // CFLAG:321  = 6（变量语义：CFLAG 族，321）
        chara(target).kojo.正常位 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.正常位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「嗯哈${heart(1)}……顶到最里面了，主人果然最懂我想要哪儿${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被顶到小穴最深处，忍不住扬起下巴发出一声甜喘。`,
          );
          await era.printAndWait(
            `「哈啊……${sc()}的小穴被主人磨得越来越敏感了，这可是只给你一个人的特权哦${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「再来……再往里顶一点嘛，主人${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}双腿一收，得意地勾紧了${player_name}的腰身。`,
          );
          await era.printAndWait(
            `「嗯哈${heart(1)}……太棒了……主人就这么深深埋进来，谁也别想抢走我第一名的位置${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`「嗯……主人，老实说，${sc()}的小穴是不是比谁都舒服？」`);
          await era.printAndWait(
            `${maybe_opener('lashes', target, 0.15)}「哈啊${heart(1)}……我就知道……主人再多夸夸我、再多疼我一点嘛${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}凑在${player_name}耳边，吐气如兰地撒起娇来……`,
          );
        }
        // CFLAG:321  = 5（变量语义：CFLAG 族，321）
        chara(target).kojo.正常位 = 5;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (chara(target).kojo.正常位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……才不是认输了……只是、只是里面太舒服，嘴上实在顶不住了啦……」`,
        );
        await era.printAndWait(
          `${target_name}嘴上还在找补，每次被${player_name}顶到最深处，喉间都会漏出藏不住的甜喘……`,
        );
        // CFLAG:321  = 4（变量语义：CFLAG 族，321）
        chara(target).kojo.正常位 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (chara(target).kojo.正常位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈……这种程度${sc()}忍一忍就过去了，才不会……嗯、啊、慢点顶啊♪」`,
        );
        await era.printAndWait(`${target_name}咬着唇强撑镇定，可尾音里已经泄出了一点藏不住的甜意……`);
        // CFLAG:321  = 3（变量语义：CFLAG 族，321）
        chara(target).kojo.正常位 = 3;
      } else if (chara(target).kojo.正常位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……别想让我叫出声……区区肉棒而已……」`);
        await era.printAndWait(
          `${target_name}绷紧下巴，装作毫无快感似的拼命忍住喉间的呻吟……`,
        );
        // CFLAG:321  = 2（变量语义：CFLAG 族，321）
        chara(target).kojo.正常位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 21) {
    if (chara(target).kojo.背后位 === 0) {
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:76`) === 1) {
          if (era_flag.assi > 0 && era_flag.assiplay) {
            await era.printAndWait(
              `${target_name}奉命四肢着地，像炫耀似的把翘臀高高抬起，在${assi_name}身前摆好了架势。`,
            );
            await era.printAndWait(
              `「哈啊……在主人眼皮底下${heart(1)}……用这种羞耻的姿势${heart(1)}……把第一次交出去真带劲啊${heart(1)}」`,
            );
            await era.printAndWait(
              `「别磨蹭了，${assi_name}的肉棒快捅进来吧${heart(1)} 我可等不及了${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}嘴上张扬得没边，迎着${assi_name}毫不客气的抽插，任由秘裂被狠狠贯穿……`,
            );
          } else if (era.get(`talent:${target}:314`) === 9) {
            await era.printAndWait(
              `「哈啊……用这么野性的姿势把第一次献给主人，才够劲嘛${heart(1)}」`,
            );
            await era.printAndWait(
              `「既然成了主人的魔族，${sc()}当然要当最放得开的那一个${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}兴奋地四肢伏在床面，喘着热气把腰肢塌得更低，臀部翘得高高的。`,
            );
            await era.printAndWait(
              `「来吧${heart(1)} 别客气，把${sc()}这副魔族处女之身彻底干透吧${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}回头催促着，主动迎合你挺进的肉棒，任由贞操在剧烈的抽送中绽开……`,
            );
            await era.printAndWait(
              `「哈啊${heart(1)}……肉棒顶到最里面了${heart(1)}……太带劲了，主人的大家伙果然厉害${heart(1)}」`,
            );
          } else {
            await era.printAndWait(
              `「嗯哈${heart(1)}……从后面来啊？像野兽似的交配，听着挺刺激的嘛……」`,
            );
            await era.printAndWait(
              `「姿势是丢人了点……可顶得这么深，爽得我腰都麻了${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}咬牙忍过破瓜的刺痛，还不忘回头逞强地甩出一句俏皮话。`,
            );
            await era.printAndWait(
              `「唔……根本不痛！来吧，把${sc()}的处女小穴彻底灌满，让我见识见识你的真本事${heart(1)}」`,
            );
          }
        } else if (era.get(`talent:${target}:85`) === 1) {
          if (era_flag.assi > 0 && era_flag.assiplay) {
            await era.printAndWait(
              `${target_name}奉命四肢着地，被迫在${assi_name}身前高高抬起腰臀。`,
            );
            await era.printAndWait(
              `「唔……哼！」${target_name}凭着最后那点不服输的自尊，死死咬住嘴唇不肯示弱。`,
            );
            await era.printAndWait(
              `${assi_name}嗤笑一声，毫不留情地挺腰贯穿了${target_name}的贞操……`,
            );
            await era.printAndWait(`「呜啊！好痛……混蛋、快住手！」`);
            await era.printAndWait(
              `看着${target_name}在屈辱与破瓜的剧痛中终于绷不住哭出声，${master_name}露出了愉悦的笑容……`,
            );
          } else if (era.get(`talent:${target}:314`) === 9) {
            await era.printAndWait(
              `「嗯哈……${sc()}的屁股摸起来手感这么好吧${heart(1)}……别光顾着温柔地揉啊${heart(1)}」`,
            );
            await era.printAndWait(
              `臀肉被温柔地抚弄亲吻，${target_name}忍不住压低嗓音发出一声难耐的轻哼。`,
            );
            await era.printAndWait(
              `「变成魔族以后，连皮肤都变得这么敏感……嗯哈${heart(1)} 别再逗我了啦${heart(1)}」`,
            );
            await era.printAndWait(
              `「主人，快进来吧……把${sc()}的第一次彻底变成你的东西${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}再也按捺不住，回头催促着。你顺势扶住${target_name}的腰，将肉棒深深送进了她的秘裂……`,
            );
            await era.printAndWait(
              `「唔啊……一下就顶到底了……主人，我彻底是你的人了${heart(1)}」`,
            );
          } else {
            await era.printAndWait(
              `「哈……像这样从后面被主人占有，${sc()}才不会觉得丢脸呢${heart(1)}」`,
            );
            await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「只要对象是主人，不管什么姿势我都能接得住……」`);
            await era.printAndWait(`「来吧，把我的第一次全部收下……嗯啊${heart(1)}」`);
            await era.printAndWait(`${target_name}轻颤着肩头，坦然把自己的贞操献给了你……`);
          }
        } else {
          if (era_flag.assi > 0 && era_flag.assiplay) {
            await era.printAndWait(
              `${master_name}下令让${assi_name}就这么从背后强行进入${target_name}……`,
            );
            await era.printAndWait(
              `「住手！滚开啊！你明明也是勇者，为什么要帮魔王干这种下作事！？」`,
            );
            await era.printAndWait(
              `${assi_name}对${target_name}的怒斥不屑一顾，冷笑一声，毫不留情地夺走了她的贞操……`,
            );
            await era.printAndWait(
              `「呜啊！放开我……这种野兽一样的姿势……混蛋！」`,
            );
            await era.printAndWait(`${target_name}紧咬牙关，死撑着忍耐破瓜的剧痛……`);
          } else {
            await era.printAndWait(
              `「让我摆出这种野兽一样的姿势……少看不起人了，${sc()}可是勇者！」`,
            );
            await era.printAndWait(`${target_name}紧咬牙关，死撑着忍耐破瓜的剧痛……`);

            if (era.get(`talent:${target}:317`) === 4) {
              await era.printAndWait(
                `「呜……早知道会落到这种地步，当初把身子交给他该多好……可恶……」`,
              );
              await era.printAndWait(
                `${target_name}想起故乡的恋人，不甘的泪水终于顺着脸颊滑落……`,
              );
            }
          }
        }
      } else {
        if (era_flag.assi > 0 && era_flag.assiplay) {
          if (era.get(`talent:${target}:76`) === 1) {
            await era.printAndWait(
              `${target_name}被${assi_name}从背后一口气贯穿，扬起脖颈发出一声浪叫。`,
            );
            await era.printAndWait(`「再用力点顶啊，光这点力气可满足不了我${heart(1)}」`);
            await era.printAndWait(`「主人你看着吧，不管是谁的肉棒我都吃得死死的${heart(1)}」`);
            await era.printAndWait(
              `${assi_name}被${target_name}这副好胜又放荡的劲头弄得一愣，随即加快了身后的抽插……`,
            );
          } else if (era.get(`talent:${target}:85`) === 1) {
            await era.printAndWait(
              `「住手……明明只有主人能碰我……怎么能被别人从后面顶进来！」`,
            );
            await era.printAndWait(
              `${assi_name}扣紧${target_name}的腰身，从背后一下下重重顶弄……`,
            );
            await era.printAndWait(`「别碰我了……主人、求你叫停吧……我只想被主人抱啊！」`);
          } else {
            await era.printAndWait(
              `「放手！摆这种姿势从后面偷袭算什么本事……唔！」`,
            );
            await era.printAndWait(
              `${assi_name}牢牢按住${target_name}的腰肢，毫不留情地从背后凌辱着……`,
            );
          }
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「哈啊${heart(1)} 既然主人喜欢从后面来，${sc()}就当一只最会夹的发情母狗给你看${heart(1)}」`,
          );
          await era.printAndWait(`「使出浑身解数，把滚烫的精液全灌进来吧${heart(1)}」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「从后面顶进来……居然这么深、这么有感觉${heart(1)}」`);
          await era.printAndWait(
            `「真是的，比面对面还让人腿软${heart(1)}……主人把${sc()}调教得太坏了啦${heart(1)}」`,
          );
        } else if (has_body_gap(target, 21)) {
          mark_first_played();
          await era.printAndWait(
            `「喂、从背后按着算什么本事！前面才刚被你挑得浑身发软，现在又来这一套……别压那么重！」`,
          );
          await era.printAndWait(
            `${target_name}回头狠狠瞪了你一眼，撑在床面上的双臂却止不住地轻颤。`,
          );
        } else {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「可恶……把我当成野兽一样从后面按着……」`);
          await era.printAndWait(
            `${target_name}在背后的撞击中死死咬唇，满脸不甘地低下了头……`,
          );
        }
      }
      // CFLAG:322  = 1（变量语义：CFLAG 族，322）
      chara(target).kojo.背后位 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `${target_name}被${assi_name}从背后一口气贯穿，扬起脖颈发出一声浪叫。`,
          );
          await era.printAndWait(
            `「再来！再用力撞我的小穴啊${heart(1)} 主人看着呢，可别让我输掉兴致${heart(1)}」`,
          );
          await era.printAndWait(
            `听着${target_name}张扬又放荡的叫声，一旁观战的${master_name}忍不住大笑起来。`,
          );
          await era.printAndWait(
            `「顶到最深处了${heart(1)} 好爽${heart(1)} 就这样狠狠干我啊${heart(1)}」`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「别这样……除了主人以外的人……怎么能从后面撞进来！」`,
          );
          await era.printAndWait(
            `${assi_name}扣紧${target_name}的腰身，从背后一下下重重顶弄……`,
          );
          await era.printAndWait(
            `「唔啊${heart(1)} ${sc()}的小穴明明只属于主人一个人……怎么会${heart(1)}」`,
          );
          await era.printAndWait(`「别再顶了……身体不听话了……要顶不住了啦${heart(1)}」`);
          await era.printAndWait(
            `在${assi_name}刻意的磨蹭逗弄下，${target_name}嘴里渐渐泄出了甜腻的喘息……`,
          );
        } else {
          await era.printAndWait(`「放开我！从后面按着算什么能耐……唔！」`);
          await era.printAndWait(
            `${assi_name}牢牢按住${target_name}的腰肢，毫不留情地从背后抽插着。`,
          );
          await era.printAndWait(
            `察觉到${master_name}正盯着自己看，${target_name}又羞又急，嗓音里带上了哀求……`,
          );
          await era.printAndWait(`「别看过来……混蛋，把眼挪开啊……唔！」`);
        }
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.背后位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「哈啊${heart(1)} 看看${target_name}有多会吃，再用力干这只发情的小穴吧${heart(1)}」`,
          );
          await era.printAndWait(
            `「啊哈${heart(1)} ${sc()}就算趴着当母狗，也是最爽最会夹的那一只${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}吐着滚烫的热气，学着小狗似的急促喘息，主动往后迎撞着肉棒……`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「嗯哈……四肢趴着被从后面顶到最深处，爽得骨头都要酥了${heart(1)}」`,
          );
          await era.printAndWait(
            `「哈啊${heart(1)} 顶得这么狠，换别人早哭了，偏偏我就爱吃这一套${heart(1)}」`,
          );
          await era.printAndWait(`${target_name}十指死死攥紧床单，脸上却挂着痛快极了的笑意……`);
        } else {
          await era.printAndWait(
            `「哈啊${heart(1)} 别客气，把滚烫的种全灌进最里面来${heart(1)}」`,
          );
          await era.printAndWait(
            `「${sc()}、${sc()}的小穴都吸得这么紧了，干脆就在这儿把我干怀孕吧${heart(1)}」`,
          );
          await era.printAndWait(
            `「啊哈${heart(1)} ${sc()}体力可是顶尖的，就算怀上十个八个也照样生给你看${heart(1)}」`,
          );
        }
        // CFLAG:322  = 6（变量语义：CFLAG 族，322）
        chara(target).kojo.背后位 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.背后位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「嗯哈……主人，再快一点、再给我多一点嘛${heart(1)}」`);
          await era.printAndWait(`「被主人按着从后面疼爱，${sc()}简直像只只认主人的小母兽一样！」`);
          await era.printAndWait(`${target_name}每次被撞进深处，都会忍不住扬起嗓音甜声轻喘……`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「哈啊……好深、好舒服，被主人从后面抱紧顶弄最棒了${heart(1)}」`,
          );
          await era.printAndWait(
            `${maybe_opener('profile', target, 0.15)}「${sc()}整个人都是主人的专属宝贝……被你填满的感觉太踏实了！」`,
          );
          await era.printAndWait(`${target_name}露出陶醉又得意的神情，顺从地迎合着身后的肉棒……`);
        } else {
          await era.printAndWait(
            `「主人……再狠点、把${sc()}彻底占为己有吧！」`,
          );
          await era.printAndWait(
            `「呀哈${heart(1)} 屁股都被撞得发红发烫了……别停，继续疼爱我嘛${heart(1)}」`,
          );
          await era.printAndWait(`${target_name}眼眶泛红，欢喜得滴下了几滴晶莹的泪珠……`);
        }
        // CFLAG:322  = 5（变量语义：CFLAG 族，322）
        chara(target).kojo.背后位 = 5;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (chara(target).kojo.背后位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……哈啊……慢点撞！里面麻得脑子都转不动了，这不算我输……」`,
        );
        await era.printAndWait(`「可恶……从后面顶进来怎么会这么舒服啊……」`);
        // CFLAG:322  = 4（变量语义：CFLAG 族，322）
        chara(target).kojo.背后位 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (chara(target).kojo.背后位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「别、别顶那么深！我只是腰软了而已，才不是……哈啊♪」`,
        );
        // CFLAG:322  = 3（变量语义：CFLAG 族，322）
        chara(target).kojo.背后位 = 3;
      } else if (chara(target).kojo.背后位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……别想听我求饶……区区这种姿势……」`);
        await era.printAndWait(
          `${target_name}在背后的抽送中咬紧牙关，满脸懊恼地垂下了头……`,
        );
        // CFLAG:322  = 2（变量语义：CFLAG 族，322）
        chara(target).kojo.背后位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 22) {
    if (chara(target).kojo.对面座位 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「哈……面对面坐着自己往下吞啊？这姿势够狂，我的第一次就由我自己来掌握主动权！」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「面对面把第一次交给主人……睁大眼睛看好了，我可是鼓足了全部勇气的！」`,
          );
          await era.printAndWait(`${target_name}眼角含着欢喜的泪光，主动沉下腰接纳了你。`);
        } else {
          await era.printAndWait(`「唔、太过分了！居然逼我自己坐下去吞进来……好痛！」`);
        }
      } else {
        if (era_flag.assi > 0 && era_flag.assiplay) {
          if (era.get(`talent:${target}:76`) === 1) {
            await era.printAndWait(
              `${target_name}与${assi_name}唇舌交缠着深吻，同时沉下腰用小穴最深处吞下了肉棒。`,
            );
            await era.printAndWait(
              `「唔哈……再往上顶重点啊${heart(1)} 主人快看，我把那根东西全吞进去了${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}挑衅似的转眼望向你，喉间的喘息故意拔得更响……`,
            );
          } else if (era.get(`talent:${target}:85`) === 1) {
            await era.printAndWait(
              `${target_name}被${assi_name}堵住双唇吻着，身下被迫吞吐着肉棒。`,
            );
            await era.printAndWait(
              `「唔……主人，别看这边……我不想被你看见和别人亲热的样子啊${heart(1)}」`,
            );
            await era.printAndWait(
              `察觉到你正目不转睛地盯着自己，${target_name}羞恼得嗓音发颤，反倒愈发娇媚……`,
            );
          } else {
            await era.printAndWait(
              `${target_name}被${assi_name}死死按着腰侵犯，喉间挤出断断续续的闷哼……`,
            );
            await era.printAndWait(`「唔……松手！别按着我的腰往下压……混蛋！」`);
          }
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `${maybe_opener('shoulder', target, 0.15)}「主人，光坐着可不够劲，腰再用力往上顶啊${heart(1)}」`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「唔……面对面贴得这么近，连心跳都听得一清二楚，怪让人害羞的……」`);
          await era.printAndWait(
            `「简直就像热恋里的情侣一样……主人可不许对别人也这样哦${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`「别、别从下面突然往上顶啊！这姿势根本没地方躲！」`);
        }
      }
      // CFLAG:323  = 1（变量语义：CFLAG 族，323）
      chara(target).kojo.对面座位 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `${target_name}与${assi_name}唇舌交缠着深吻，同时沉下腰用小穴最深处吞下了肉棒。`,
          );
          await era.printAndWait(
            `「唔哈……再往上顶重点啊${heart(1)} 主人快看，我把那根东西全吞进去了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}挑衅似的转眼望向你，喉间的喘息故意拔得更响……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `${target_name}被${assi_name}堵住双唇吻着，身下被迫吞吐着肉棒。`,
          );
          await era.printAndWait(
            `「唔……主人，别看这边……我不想被你看见和别人亲热的样子啊${heart(1)}」`,
          );
          await era.printAndWait(
            `察觉到你正目不转睛地盯着自己，${target_name}羞恼得嗓音发颤，反倒愈发娇媚……`,
          );
        } else {
          await era.printAndWait(
            `${target_name}被${assi_name}死死按着腰侵犯，喉间挤出断断续续的闷哼……`,
          );
          await era.printAndWait(`「唔……松手！别按着我的腰往下压……混蛋！」`);
        }
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.对面座位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「哈啊……干嘛离这么近盯着我的脸看啦，怪让人发烫的${heart(1)}」`,
          );
          await era.printAndWait(
            `「别笑得那么坏！再敢一边盯着我一边往上猛顶，我可要夹死你了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}嘴上放着狠话，脸上却早已写满了沉醉的愉悦……`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「啊哈${heart(1)} 滚烫的肉棒一口气顶到底了，就是这股劲儿${heart(1)}」`,
          );
          await era.printAndWait(
            `「嗯哈${heart(1)} 怎么样，我主动扭腰侍奉的功夫是不是天下第一${heart(1)}」`,
          );
          await era.printAndWait(
            `「太爽了……别忍着，把滚烫的精液全射进最深处来吧${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「哈啊${heart(1)} 听见没，结合处磨得全是黏腻的水声${heart(1)}」`,
          );
          await era.printAndWait(
            `「好丢人${heart(1)} 明明害羞得要命${heart(1)}……可我的腰就是忍不住自己往下压${heart(1)}」`,
          );
          await era.printAndWait(
            `「快射进来吧……不把${sc()}灌满，我这腰可停不下来${heart(1)}」`,
          );
        }
        // CFLAG:323  = 6（变量语义：CFLAG 族，323）
        chara(target).kojo.对面座位 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.对面座位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「嗯哈……主人，再抱紧我一点，别留半点缝隙……」`);
          await era.printAndWait(`「绝对不许松手……我们要一直这么贴在一起${heart(1)}」`);
          await era.printAndWait(`${target_name}双臂紧紧环住你的背，脸颊贴在你的肩窝里……`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「你看我们现在这样贴着抱在一起，是不是比谁都像真正的情侣？」`);
          await era.printAndWait(`「主人眼里只看着我一个人，我心里可甜得要冒泡泡了${heart(1)}」`);
          await era.printAndWait(`${target_name}扬起脸，欢喜地迎上了${master_name}落下的吻……`);
        } else {
          await era.printAndWait(`「主人……再用力顶上来，${sc()}舒服得都要化掉了！」`);
          await era.printAndWait(
            `「好厉害……从最深处把我们俩牢牢连在一起了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}满脸得意，贪恋着快感主动摇晃起腰肢……`,
          );
        }
        // CFLAG:323  = 5（变量语义：CFLAG 族，323）
        chara(target).kojo.对面座位 = 5;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (chara(target).kojo.对面座位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「唔……才不是舍不得离开魔王大人……只是、只是被抱得太紧挣不开而已……」`);
        await era.printAndWait(`「腰根本使不上力……可恶，小穴怎么自己吸得这么紧啊……」`);
        // CFLAG:323  = 4（变量语义：CFLAG 族，323）
        chara(target).kojo.对面座位 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (chara(target).kojo.对面座位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「明明应该推开魔王大人的……怎么偏偏抬不起腰来……唔！」`);
        // CFLAG:323  = 3（变量语义：CFLAG 族，323）
        chara(target).kojo.对面座位 = 3;
      } else if (chara(target).kojo.对面座位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「哈……放开我！我想撑起身子……腰怎么发软了……」`);
        // CFLAG:323  = 2（变量语义：CFLAG 族，323）
        chara(target).kojo.对面座位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 23) {
    if (chara(target).kojo.背面座位 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「主人，让我背靠着你坐着扭腰破处啊？行，看我怎么把你伺候得舒舒服服的！」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「主人……从后面牢牢抱紧我，我的第一次就放心交给你了！」`);
          await era.printAndWait(`${target_name}眼角泛起欢喜的泪光，背靠着你的胸膛接纳了你。`);
        } else {
          await era.printAndWait(`「唔！从下面直接顶进来……太深了、好痛！」`);
          await era.printAndWait(`${target_name}咬着唇忍耐破处的剧痛，眼眶还是忍不住湿润了……`);
        }
      } else {
        if (era_flag.assi > 0 && era_flag.assiplay) {
          if (era.get(`talent:${target}:76`) === 1) {
            await era.printAndWait(
              `${target_name}被${assi_name}从背后高高托起腰身狠狠顶弄，顿时扬声浪叫起来。`,
            );
            await era.printAndWait(
              `「再来、再用力点${heart(1)} 胸口也被揉得又胀又麻，太带劲了${heart(1)}」`,
            );
            await era.printAndWait(
              `「主人你快看，${assi_name}正把我从里到外填得满满的呢，我厉害吧${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}放声娇喘着，像是故意炫耀似的猛烈摇晃起腰肢……`,
            );
          } else if (era.get(`talent:${target}:85`) === 1) {
            await era.printAndWait(
              `「不行……主人你别看过来啊${heart(1)} ${assi_name}、快住手，别再欺负我了……」`,
            );
            await era.printAndWait(
              `${target_name}被${assi_name}从背后牢牢扣在怀里，只能无力地承受着抽插。`,
            );
            await era.printAndWait(
              `『把双腿乖乖张大点。』${assi_name}贴在耳后轻声下令，${target_name}咬着唇还是顺从地照做了。`,
            );
            await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「唔……糟了……明明不想在主人面前出丑，身体却还是有感觉了${heart(1)}」`);
          } else {
            await era.printAndWait(
              `${target_name}被${assi_name}从背后重重顶起，喉间压抑不住地漏出痛哼。`,
            );
            await era.printAndWait(
              `「放开我！别从后面扣着我乱顶……快停下！」`,
            );
          }
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「哈啊……尽管揉${sc()}的胸口吧，我的小穴可会死死夹住你不放的${heart(1)}」`,
          );
          await era.printAndWait(
            `胸前的敏感处被揉捏玩弄，${target_name}仰起头吐出滚烫的喘息……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「有主人从后面这么稳稳抱着，我可一点都不带怕的……嗯哈♪」`,
          );
          await era.printAndWait(
            `${target_name}像在炫耀受宠似的，往你怀里撒娇地扭起了腰……`,
          );
        } else {
          await era.printAndWait(
            `「唔……这种被整个人兜住的感觉怪别扭的……怎么插得这么深啊……」`,
          );
        }
      }
      // CFLAG:324  = 1（变量语义：CFLAG 族，324）
      chara(target).kojo.背面座位 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `${target_name}被${assi_name}从背后高高托起腰身狠狠顶弄，顿时扬声浪叫起来。`,
          );
          await era.printAndWait(
            `「再来、再用力点${heart(1)} 胸口也被揉得又胀又麻，太带劲了${heart(1)}」`,
          );
          await era.printAndWait(
            `「主人你快看，${assi_name}正把我从里到外填得满满的呢，我厉害吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}放声娇喘着，像是故意炫耀似的猛烈摇晃起腰肢……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「不行……主人你别看过来啊${heart(1)} ${assi_name}、快住手，别再欺负我了……」`,
          );
          await era.printAndWait(
            `${target_name}被${assi_name}从背后牢牢扣在怀里，只能无力地承受着抽插。`,
          );
          await era.printAndWait(
            `『把双腿乖乖张大点。』${assi_name}贴在耳后轻声下令，${target_name}咬着唇还是顺从地照做了。`,
          );
          await era.printAndWait(`「唔……糟了……明明不想在主人面前出丑，身体却还是有感觉了${heart(1)}」`);
        } else {
          await era.printAndWait(
            `${target_name}被${assi_name}从背后强行顶入，发出一声压抑的痛哼。`,
          );
          await era.printAndWait(
            `「放开我！别从后面扣着我乱顶……快停下！」`,
          );
        }
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.背面座位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「哈啊……从下面这么顶进来，每一下都正中红心${heart(1)}」`);
          await era.printAndWait(
            `「嗯哈${heart(1)} 爽得双腿自己就大张开了，再来猛一点啊${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「嗯啊${heart(1)} 全身上下都被你摸遍了，哪里都烫得要命${heart(1)}」`,
          );
          await era.printAndWait(
            `「哈啊${heart(1)} 别留力啊，给我更多、把我彻底填满${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `${maybe_opener('lashes', target, 0.15)}「主人，再快点扭腰顶上来嘛，我可不会轻易认输的${heart(1)}」`,
          );
        }
        // CFLAG:324  = 6（变量语义：CFLAG 族，324）
        chara(target).kojo.背面座位 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.背面座位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「哈啊……主人，再多摸摸我嘛……从胸口到小穴，全都只给你一个人疼爱……」`,
          );
          await era.printAndWait(
            `「嗯……就是那里最舒服了，主人尽管随心所欲地揉弄吧${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「被主人从后面整个人抱在怀里，简直像你最心爱的专属宝贝一样……」`);
          await era.printAndWait(`「这种被彻底独占的感觉，真是太让人得意了${heart(1)}」`);
        } else {
          await era.printAndWait(
            `「主人，还不够呢……再多给我一点嘛${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}扬着得意的笑，放浪地扭动腰肢，嘴里不断漏出甜腻的娇喘……`,
          );
        }
        // CFLAG:324  = 5（变量语义：CFLAG 族，324）
        chara(target).kojo.背面座位 = 5;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (chara(target).kojo.背面座位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……别顶那么深！才不是我主动贴上去的，是腰自己停不下来了啦……」`,
        );
        // CFLAG:324  = 4（变量语义：CFLAG 族，324）
        chara(target).kojo.背面座位 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (chara(target).kojo.背面座位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「哈……被插得这么深，背又贴着你根本躲不开……别得意太早啊！」`,
        );
        // CFLAG:324  = 3（变量语义：CFLAG 族，324）
        chara(target).kojo.背面座位 = 3;
      } else if (chara(target).kojo.背面座位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「唔……快松手！谁要被你这么扣着折腾……放开我！」`,
        );
        // CFLAG:324  = 2（变量语义：CFLAG 族，324）
        chara(target).kojo.背面座位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 26) {
    if (chara(target).kojo.正常位肛交 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「哈啊……当着主人的面，连我最怕的后庭都被撑开了……好带劲${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被${assi_name}顶进敏感的后庭，脊背弓起，喉间溢出又羞又爽的娇吟。`,
          );
          await era.printAndWait(`「哈……再快点、里面咕啾咕啾地响起来了，别停啊${heart(1)}」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「唔、不对！走错地方了……怎么全顶进后面去了，太敏感了啦${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被${assi_name}顶进敏感的后庭，脊背弓起，喉间压不住地溢出一声娇吟。`,
          );
          await era.printAndWait(
            `「不行……那里是我最怕的地方，怎么偏偏这么有感觉啊${heart(1)}」`,
          );
          await era.printAndWait(
            `「主人你别看过来……这副破防的样子才不想给你看见啊${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`「住手！你疯了吗，那里绝对不能插进去……呜！」`);
          await era.printAndWait(
            `${target_name}的后庭被${assi_name}强行撑开，平日里的嘴硬当场破了功，忍不住发出一声痛呼……`,
          );
        }
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「哈啊……滚烫的肉棒直接顶进我最敏感的后庭，这刺激可真要命${heart(1)}」`,
        );
        await era.printAndWait(`「肠壁全缠上去了，才不要停呢，看谁先撑不住${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「主人……后、后面本来就是我最怕的地方，真要放进来吗……」`);
        await era.printAndWait(`「可、可是感受到主人滚烫的肉棒抵在里面，心跳又快得停不下来了……嗯♪」`);
      } else if (has_body_gap(target, 26)) {
        await era.printAndWait(
          `「你疯了吗！前面被你折腾得够呛就算了，居然还想直接往我后面硬闯……快退开！」`,
        );
        await era.printAndWait(
          `${target_name}腿根原本还发软，一察觉抵在后庭的热度，立刻绷紧腰身死死盯住你。`,
        );
      } else {
        await era.printAndWait(
          `「等、等等！饶了我吧，那里是我绝对碰不得的弱点……别往里挤啊！」`,
        );
      }
      // CFLAG:TARGET:327  = 1（变量语义：CFLAG 族，TARGET:327）
      chara(target).kojo.正常位肛交 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        if (
          era.get(`talent:${target}:76`) === 1 &&
          era.get(`talent:${target}:77`) === 1
        ) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「哈啊……谢谢主人赏我这么痛快的后庭调教${heart(1)}」`,
          );
          await era.printAndWait(
            `「没错，${target_name}就是最耐操、最会吸的尻穴狂，主人的命令我照单全收${heart(1)}」`,
          );
          await era.printAndWait(
            `「后面爽得像要烧起来了，脑子里什么都顾不上了啦${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}彻底沉溺在后庭被贯通的极乐里，连${master_name}和${assi_name}在说什么都快听不清了……`,
          );
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「哈啊……在主人眼皮底下被干后庭，刺激得浑身发麻${heart(1)}」`);
          await era.printAndWait(
            `${target_name}被${assi_name}狠狠顶弄着后庭，喉间不断滚出放浪的娇吟。`,
          );
          await era.printAndWait(`「别手软啊，听这黏腻的水声，再用力撞进来${heart(1)}」`);
        } else if (era.get(`talent:${target}:77`) === 1) {
          await era.printAndWait(
            `「嗯哈${heart(1)}……就是那里，我的后庭被顶到最深处了${heart(1)}」`,
          );
          await era.printAndWait(
            `「脑子都快被爽空了……${assi_name}别停下，快再狠狠干我的后庭吧${heart(1)}」`,
          );
          await era.printAndWait(`${target_name}彻底丢开了平日的骄傲，反手抱紧${assi_name}央求起来……`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「唔、不对！后面太敏感了……怎么整根都埋进去了啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被${assi_name}狠狠顶弄着后庭，喉间压不住地溢出甜腻的娇吟。`,
          );
          await era.printAndWait(
            `「可恶……明明只想给主人一个人碰的地方，怎么偏偏这么有感觉${heart(1)}」`,
          );
          await era.printAndWait(
            `「主人别盯着看啦……被看穿弱点的样子丢死人了${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`「不行、快拔出去！那里根本受不了这种事……住手！」`);
          await era.printAndWait(
            `${target_name}被${assi_name}强行顶开后庭，强撑的面子彻底绷不住，发出凄厉的痛呼……`,
          );
        }
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`talent:${target}:77`) === 1 &&
        (chara(target).kojo.正常位肛交 <= 8 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「哈啊……不行了${heart(1)} 后庭被顶得又酸又麻，爽得太犯规了${heart(1)}」`,
          );
          await era.printAndWait(
            `「明明以前最怕被碰后面，现在光是被你这么干后庭，我就快爽疯了啦${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}在后庭涌来的剧烈快感中眼角失神，平日那股嘴硬劲儿全化成了痴迷的喘息……`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「啊哈${heart(1)} 后庭都被你捣得发出咕啾咕啾的水声了，听见没${heart(1)}」`,
          );
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「脑子一片空白……除了后庭传来的爽劲，我什么都想不起来了${heart(1)}」`,
          );
          await era.printAndWait(`「唔、哈啊……别停！再撞深一点，我还能吃得下、要去了！」`);
        } else {
          await era.printAndWait(
            `「别这么猛地捣后面啦……${sc()}、${sc()}真的要被你干到直接去了${heart(1)}」`,
          );
          await era.printAndWait(
            `「叫你轻一点……唔！坏心眼，明知道我后面最怕顶，还故意撞得更重${heart(1)}」`,
          );
          await era.printAndWait(
            `「不行了、真的顶不住了……只要主人干我的后庭，我什么都认了啦${heart(1)}」`,
          );
        }
        // CFLAG:327  = 9（变量语义：CFLAG 族，327）
        chara(target).kojo.正常位肛交 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.正常位肛交 <= 7 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「啊哈……以前嘴硬说受不了，现在才发现${sc()}的后庭根本就是为你长的${heart(1)}」`,
          );
          await era.printAndWait(`「听见没，肠壁都乖乖张开把你咬死了，再来猛一点啊${heart(1)}」`);
        } else {
          await era.printAndWait(
            `「哈啊${heart(1)}……后面被顶得整个人都要化掉了${heart(1)}」`,
          );
          await era.printAndWait(`「腰以下全麻透了，可我才不会轻易求饶呢${heart(1)}」`);
        }
        // CFLAG:327  = 8（变量语义：CFLAG 族，327）
        chara(target).kojo.正常位肛交 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.正常位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「啊哈……没想到吧，连${sc()}最敏感的后庭也能把你伺候得舒舒服服的${heart(1)}」`,
        );
        // CFLAG:327  = 7（变量语义：CFLAG 族，327）
        chara(target).kojo.正常位肛交 = 7;
      } else if (
        era.get(`talent:${target}:77`) === 1 &&
        (chara(target).kojo.正常位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哈啊……后庭被你顶得直冒水声，太带劲了♪」`);
        await era.printAndWait(`「哼，承认就承认！${sc()}现在最迷的就是被主人干后庭了！」`);
        await era.printAndWait(
          `「滚烫的肉棒在后面一路磨到底，爽得我骨头都酥透了，再快点！」`,
        );
        // CFLAG:327  = 6（变量语义：CFLAG 族，327）
        chara(target).kojo.正常位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.正常位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「嗯哈……后面的褶皱被你一根根磨开，麻得腰都直不起来了${heart(1)}」`);
          await era.printAndWait(`「可恶，最弱的地方全被主人摸透了……舒服得要忍不住了啦！」`);
        } else {
          await era.printAndWait(
            `「也就只有主人……能让我乖乖把最怕人的后庭交出来哦${heart(1)}」`,
          );
          await era.printAndWait(
            `${maybe_opener('profile', target, 0.15)}「嗯啊……主人太坏了，把我后面弄得又软又烫，连嘴硬的力气都没了……」`,
          );
        }
        // CFLAG:327  = 5（变量语义：CFLAG 族，327）
        chara(target).kojo.正常位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.正常位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……明明还是有点怕，可被主人顶进后面，怎么偏偏这么舒服啊……」`);
        // CFLAG:327  = 4（变量语义：CFLAG 族，327）
        chara(target).kojo.正常位肛交 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.正常位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈……别误会！后面发麻只是因为我天生敏感，才不是被你干舒服了……唔！」`,
        );
        // CFLAG:327  = 3（变量语义：CFLAG 族，327）
        chara(target).kojo.正常位肛交 = 3;
      } else if (
        chara(target).kojo.正常位肛交 <= 1 ||
        game.kojo.口上开关 === 2
      ) {
        await era.printAndWait(`「唔……住手！那里根本不能插……别再往里顶了！」`);
        // CFLAG:327  = 2（变量语义：CFLAG 族，327）
        chara(target).kojo.正常位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 27) {
    if (chara(target).kojo.背后位肛交 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「哈啊……从后面被顶进后庭了${heart(1)} 主人看着呢${heart(1)} 这根肉棒顶得好深${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被${assi_name}从背后一口气贯穿了后庭，${target_name}压不住喉间的颤音，连声娇吟起来。`,
          );
          await era.printAndWait(
            `「看清楚了，${target_name}连后庭都能爽成这样，绝对是最放得开的母狗吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${assi_name}看着${target_name}明明发软还要嘴硬炫耀的凌乱模样，苦笑着加快了身后的抽插……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「求你别这样……后面本来就最怕人碰，快停下啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${assi_name}扣紧抽泣着的${target_name}的腰肢，愈发兴奋地挺腰撞击着紧致的后庭。`,
          );
          await era.printAndWait(
            `「唔……别看啊主人！被别人从后面干后庭的样子，绝对不要看啊${heart(1)}」`,
          );
          await era.printAndWait(
            `在后庭被强行贯穿的剧烈刺激下，${target_name}渐渐压不住喉间的喘息……`,
          );
        } else {
          await era.printAndWait(
            `${target_name}被${assi_name}从背后死死按住腰身，强行撑开了紧闭的后庭……`,
          );
          await era.printAndWait(`「住手！滚开啊……后面绝对不行，快拔出去！」`);
        }
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「哈啊……后庭被整根撑开了，又胀又麻，刺激得要命${heart(1)}」`,
        );
        await era.printAndWait(`「从后面干后庭原来这么爽，主人你可得拿出真本事啊${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「行啊……既然主人喜欢，就把${sc()}当成专属小母兽，连后面一起疼爱吧……」`);
        await era.printAndWait(
          `「嗯哈……后面被顶得这么深，我真要被主人弄成离不开你的小兽了${heart(1)}」`,
        );
      } else if (has_body_gap(target, 27)) {
        await era.printAndWait(
          `「别趁我转过身就乱来！前面才刚被你弄得使不上劲，后面我可一次都没习惯过……停手！」`,
        );
        await era.printAndWait(
          `${target_name}攥紧手下的布料，强装镇定地回过头，眼底却藏不住骤然涌上的慌乱。`,
        );
      } else {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「摆出这种姿势还往后面凑……你到底想干嘛……唔！」`);
      }
      // CFLAG:TARGET:328  = 1（变量语义：CFLAG 族，TARGET:328）
      chara(target).kojo.背后位肛交 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        if (
          era.get(`talent:${target}:76`) === 1 &&
          era.get(`talent:${target}:77`) === 1
        ) {
          await era.printAndWait(
            `「嗯哈${heart(1)} 顶得再狠点，我这贪吃的后庭全吃得下${heart(1)}」`,
          );
          await era.printAndWait(
            `「主人${heart(1)} 快看我像发情母狗一样被干后庭的模样，谁能比我更带劲${heart(1)}」`,
          );
          await era.printAndWait(
            `${assi_name}有些愕然地看着${target_name}彻底融化在后庭快感里的痴态，手下不停地从背后猛力抽送。`,
          );
          await era.printAndWait(
            `「好深${heart(1)} 再快点${heart(1)} 后庭要被干坏了${heart(1)} 爽得停不下来啦${heart(1)}」`,
          );
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「哈啊……后庭被贯穿了${heart(1)} 当着主人的面被从后面干${heart(1)} 全顶进来了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被${assi_name}从背后狠狠贯穿了后庭，${target_name}扬声发出高亢的娇吟。`,
          );
          await era.printAndWait(
            `「后庭这么有感觉……${target_name}可是最淫乱的头号母狗，主人多看几眼嘛${heart(1)}」`,
          );
          await era.printAndWait(
            `${assi_name}对${target_name}这副凌乱却仍要抢风头的模样一阵苦笑，继续大力侵犯她的后庭……`,
          );
        } else if (era.get(`talent:${target}:77`) === 1) {
          await era.printAndWait(
            `「哈啊……再狠点折腾我嘛${heart(1)} 别客气，尽管干${sc()}这贪吃的后庭${heart(1)}」`,
          );
          await era.printAndWait(
            `「没错，${sc()}就是彻底迷上后庭的变态母狗${heart(1)} 快用肉棒把我塞满吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${assi_name}饶有兴致地扣住${target_name}的腰身，一下下重重顶进敏感的后庭……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「求你别再折磨我了……后面真的受不了了啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${assi_name}扣紧抽泣着的${target_name}的腰肢，愈发兴奋地挺腰撞击着紧致的后庭。`,
          );
          await era.printAndWait(
            `「唔……主人别看过来啊！被别人弄破防的样子我最讨厌了${heart(1)}」`,
          );
          await era.printAndWait(
            `在后庭被不断侵犯的强烈快感下，${target_name}喉间渐渐泄出压抑不住的娇喘……`,
          );
        } else {
          await era.printAndWait(
            `${target_name}被${assi_name}从背后死死按住腰身，强行侵犯着后庭……`,
          );
          await era.printAndWait(`「放开我！停手啊……那里真的受不了！」`);
        }
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`talent:${target}:77`) === 1 &&
        (chara(target).kojo.背后位肛交 <= 8 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「呜啊……好深、好烫！从后面被干后庭简直爽到骨头里了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}只要后庭被肉棒顶入便浑身发软，嘴角甚至控制不住地滴下了银丝。`,
          );
          await era.printAndWait(
            `「${scf()}……${sc()}什么面子都不要了，只要主人肯一直干我的后庭就够了${heart(1)}」`,
          );
          await era.printAndWait(
            `「太棒了……滚烫的肉棒把后庭塞得满满当当，我爽得要飞起来了${heart(3)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「哈啊……再快点、就是这个角度，太要命了${heart(1)}」`,
          );
          await era.printAndWait(
            `「后庭自己张开咬住你了${heart(1)} 好深${heart(1)} 再用力撞到底啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${maybe_opener('profile', target, 0.15)}「后庭实在太爽了……只要能被你这么干，${sc()}什么条件都答应你${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}嘴里喊着放浪至极的求欢，从后庭到天灵盖都被炽热的快感彻底淹没……`,
          );
        } else {
          await era.printAndWait(
            `「哈啊${heart(1)}……好烫${heart(1)} 整根肉棒全埋进后庭最深处了${heart(1)}」`,
          );
          await era.printAndWait(
            `「被肉棒在后庭里捣出黏腻水声的感觉简直是人间极乐${heart(1)} 连前面都快顾不上了${heart(1)}」`,
          );
          await era.printAndWait(
            `「就这样一直干我的后庭吧，能天天享受这种滋味，我才算彻底赢了呢${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}彻底败给了后庭的弱点快感，甘之如饴地沉沦其中……`,
          );
        }
        // CFLAG:328  = 9（变量语义：CFLAG 族，328）
        chara(target).kojo.背后位肛交 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.背后位肛交 <= 7 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「哈啊……滚烫的肉棒${heart(1)} 从后面顶进后庭的滋味太让人上瘾了${heart(1)}」`,
          );
          await era.printAndWait(
            `「别停啊……我还撑得住，再用力撞我的后庭吧${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「唔哈……后庭都被你撑得合不拢了${heart(1)} 里面又热又紧吧${heart(1)}」`,
          );
          await era.printAndWait(`「哈啊……后面都要被你干化了，可我才不会先喊停呢${heart(1)}」`);
        }
        // CFLAG:328  = 8（变量语义：CFLAG 族，328）
        chara(target).kojo.背后位肛交 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.背后位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「哈啊……后庭都被你撑得合不拢了${heart(1)} 怎么样，我这里够紧吧${heart(1)}」`,
        );
        // CFLAG:328  = 7（变量语义：CFLAG 族，328）
        chara(target).kojo.背后位肛交 = 7;
      } else if (
        era.get(`talent:${target}:77`) === 1 &&
        (chara(target).kojo.背后位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「再来！再快点抽插我的后庭，光这样可不够！」`);
        await era.printAndWait(`「主人的肉棒在里面每磨一下，我都爽得头皮发麻！」`);
        await era.printAndWait(`「哈……主人，${sc()}这副贪吃的后庭正等着你狠狠宠幸呢……」`);
        // CFLAG:328  = 6（变量语义：CFLAG 族，328）
        chara(target).kojo.背后位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.背后位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「嗯哈……从后面顶进我的后庭，主人果然最会拿捏我的弱点${heart(1)}」`,
          );
          await era.printAndWait(
            `「主人，老实告诉我，${sc()}的后庭是不是夹得最舒服的？……嗯♪」`,
          );
        } else {
          await era.printAndWait(
            `「哈啊……后面好烫、好爽，被主人这么宠幸太让人得意了♪」`,
          );
          await era.printAndWait(`「再多疼爱我一点……像只只认主人的小母兽一样，连后面都交给你了！」`);
        }
        // CFLAG:328  = 5（变量语义：CFLAG 族，328）
        chara(target).kojo.背后位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.背后位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……明明后庭是我最怕的地方，怎么偏偏喜欢上被主人顶进来了……真是拿你没办法${heart(1)}」`,
        );
        // CFLAG:328  = 4（变量语义：CFLAG 族，328）
        chara(target).kojo.背后位肛交 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.背后位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……后、后面被撑开了……才不是舒服，只是太敏感了而已……♪」`);
        // CFLAG:328  = 3（变量语义：CFLAG 族，328）
        chara(target).kojo.背后位肛交 = 3;
      } else if (
        chara(target).kojo.背后位肛交 <= 1 ||
        game.kojo.口上开关 === 2
      ) {
        await era.printAndWait(`「唔……别按着我的腰……那里真的不行，快住手！」`);
        // CFLAG:328  = 2（变量语义：CFLAG 族，328）
        chara(target).kojo.背后位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 28) {
    if (chara(target).kojo.对面座位肛交 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `${maybe_opener('lashes', target, 0.15)}「哈啊……整根埋进后庭最深处了${heart(1)} 主人快看，我们贴在一起的样子够刺激吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}与${assi_name}舌尖纠缠着深吻，腰肢主动上下起伏，贪婪地吞吐着后庭里的肉棒。`,
          );
          await era.printAndWait(`「哈啊……后庭爽得要飞起来了，果然还是我最放得开${heart(1)}」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `${target_name}被${assi_name}吻住双唇，身下的后庭同时被迫吞入炽热的肉棒。`,
          );
          await era.printAndWait(
            `「唔……一下就顶到后庭最深处了……被彻底撑开了啊${heart(1)}」`,
          );
          await era.printAndWait(
            `敏感的后庭被强行撑开，${target_name}压抑不住涌上的快感，发出一声颤抖的喘息……`,
          );
        } else {
          await era.printAndWait(`「住手！面对面这样坐着，后庭全被看光了……混蛋！」`);
          await era.printAndWait(
            `${target_name}死死咬着嘴唇，一言不发地硬撑着${assi_name}从下往上的顶弄。`,
          );
          await era.printAndWait(
            `${target_name}被肉棒撑得外翻的后庭结合处，在${master_name}面前一览无余……`,
          );
        }
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「哈啊${heart(1)} 面对面坐着干后庭真够狂的，再往深处顶啊${heart(1)}」`);
        await era.printAndWait(`「别客气，用你的肉棒狠狠欺负我最敏感的地方吧${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「主人就算选了后面，我也一样喜欢……${sc()}现在可是越来越迷恋你了${heart(1)}」`,
        );
        await era.printAndWait(`「面对面贴着，连最深处都牢牢连在一起了呢……♪」`);
      } else if (has_body_gap(target, 28)) {
        await era.printAndWait(
          `「面对面抱着还要往后面顶进来……你存心想看我出丑对吧？别、别按我的腰往下压！」`,
        );
        await era.printAndWait(
          `${target_name}双臂抵在你肩头硬撑着不肯贴近，发软的腰肢却在僵持中一点点泄了力。`,
        );
      } else {
        await era.printAndWait(
          `「唔……这样坐着下面全被你看光了！居然还往后面顶……别盯着看啊！」`,
        );
      }
      // CFLAG:TARGET:329  = 1（变量语义：CFLAG 族，TARGET:329）
      chara(target).kojo.对面座位肛交 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        if (
          era.get(`talent:${target}:76`) === 1 &&
          era.get(`talent:${target}:77`) === 1
        ) {
          await era.printAndWait(
            `「哈啊${heart(1)} 别想停下……没经过我同意${heart(1)} 不把我后庭干到高潮，谁也别想走${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}反手抱紧${assi_name}，为了榨取更多快感而激烈地摇晃起腰肢。`,
          );
          await era.printAndWait(
            `后庭的结合处传出淫靡黏腻的水声，肠液顺着滚烫的肉棒不断溢出……`,
          );
          await era.printAndWait(
            `「太棒了${heart(1)} 就是这里${heart(1)} 再狠狠折腾我最敏感的后庭吧${heart(1)}」`,
          );
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「哈啊……整根埋进后庭最深处了${heart(1)} 主人快看，我们贴在一起的样子够刺激吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}与${assi_name}舌尖纠缠着深吻，腰肢主动上下起伏，贪婪地吞吐着后庭里的肉棒。`,
          );
          await era.printAndWait(`「哈啊……后庭爽得要飞起来了，果然还是我最放得开${heart(1)}」`);
        } else if (era.get(`talent:${target}:77`) === 1) {
          await era.printAndWait(
            `「再来、再用力往上顶啊${heart(1)} 我的后庭都为你完全张开了${heart(1)}」`,
          );
          await era.printAndWait(
            `「后庭爽得腰都直不起来了${heart(1)} 别停、快再干深一点${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}抱紧${assi_name}的脖颈，贪婪而激烈地扭动起腰肢……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `${target_name}被${assi_name}吻住双唇，身下的后庭同时被迫吞入炽热的肉棒。`,
          );
          await era.printAndWait(
            `「唔……一下就顶到后庭最深处了……被彻底撑开了啊${heart(1)}」`,
          );
          await era.printAndWait(
            `敏感的后庭被强行撑开，${target_name}压抑不住涌上的快感，发出一声颤抖的喘息……`,
          );
        } else {
          await era.printAndWait(`「住手！面对面这样坐着，后庭全被看光了……混蛋！」`);
          await era.printAndWait(
            `${target_name}死死咬着嘴唇，一言不发地硬撑着${assi_name}从下往上的顶弄。`,
          );
          await era.printAndWait(
            `${target_name}被肉棒撑得外翻的后庭结合处，在${master_name}面前一览无余……`,
          );
        }
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`talent:${target}:77`) === 1 &&
        (chara(target).kojo.对面座位肛交 <= 8 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `${target_name}紧致的后庭一寸不剩地将${master_name}的肉棒整根吞了进去。`,
          );
          await era.printAndWait(
            `「等、等一下别乱动……刚全吞进去，里面胀得又紧又爽啦${heart(1)}」`,
          );
          await era.printAndWait(
            `后庭轻颤着，努力稳住气息晃动臀部的${target_name}，此刻与其说放浪，倒透着几分倔强的可爱。`,
          );
          await era.printAndWait(
            `「哈啊！动起来吧、我扛得住！谁让我现在就是最贪吃的尻穴狂呢，再来啊！」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「嗯哈${heart(1)} 再往深处顶啊！就算把后庭干坏了我也要赢过你${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}主动摇晃起腰肢，紧致的肠壁死死吸附着肉棒，磨出淫靡的声响。`,
          );
          await era.printAndWait(
            `「里面全湿透了……泥泞得一塌糊涂，快再狠狠撞我啊${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「哈啊……不行了、腰根本停不下来，干脆直接把后庭干到高潮吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}喉间溢出一声走投无路似的甜喘，双臂死死抱紧了${master_name}。`,
          );
          await era.printAndWait(
            `「啊哈！已经彻底回不去了，${sc()}的后庭早就是专吃你肉棒的绝佳名器了${heart(1)}」`,
          );
        }
        // CFLAG:329  = 9（变量语义：CFLAG 族，329）
        chara(target).kojo.对面座位肛交 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.对面座位肛交 <= 7 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「啊哈${heart(1)} 面对面顶进后庭的滋味太绝了${heart(1)}」`,
          );
          await era.printAndWait(`${target_name}眼波流转，贪婪地自己摇晃起腰肢……`);
          await era.printAndWait(`「别偷懒，用你的肉棒不停往上撞进来啊${heart(1)}」`);
        } else {
          await era.printAndWait(`「嗯哈……后庭被撑开的感觉爽得让人上瘾${heart(1)}」`);
          await era.printAndWait(`「脑子里全被快感搅成一团浆糊了，可我才不认输呢${heart(1)}」`);
        }
        // CFLAG:329  = 8（变量语义：CFLAG 族，329）
        chara(target).kojo.对面座位肛交 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.对面座位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……整根全埋进去了${heart(1)} 后庭这种又酸又麻的爽劲，真让人停不下来……」`,
        );
        // CFLAG:329  = 7（变量语义：CFLAG 族，329）
        chara(target).kojo.对面座位肛交 = 7;
      } else if (
        era.get(`talent:${target}:77`) === 1 &&
        (chara(target).kojo.对面座位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人……我的后庭真的爽得受不了了！」`);
        await era.printAndWait(
          `「滚烫的肉棒一路顶到最深处，美妙得要命♪快再多干我几下吧！」`,
        );
        await era.printAndWait(
          `${target_name}嘴角挂着晶莹的口水，忘情地扭动着腰肢，贪婪地索取后庭的快感……`,
        );
        // CFLAG:329  = 6（变量语义：CFLAG 族，329）
        chara(target).kojo.对面座位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.对面座位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「嗯……哈啊……主人的肉棒在后庭里磨得这么深，太犯规了啦……」`,
          );
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「再来……再多疼爱我一点嘛♪」`);
        } else {
          await era.printAndWait(
            `「${sc()}的后庭要被你顶到高潮了……主人睁大眼睛好好看着我哦……」`,
          );
        }
        // CFLAG:329  = 5（变量语义：CFLAG 族，329）
        chara(target).kojo.对面座位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.对面座位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……只要是主人，连最敏感的后庭也全给你……快让我更舒服吧♪」`,
        );
        // CFLAG:329  = 4（变量语义：CFLAG 族，329）
        chara(target).kojo.对面座位肛交 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.对面座位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔、不对！后面明明不能有感觉的……怎么偏偏舒服成这样啊♪」`,
        );
        // CFLAG:329  = 3（变量语义：CFLAG 族，329）
        chara(target).kojo.对面座位肛交 = 3;
      } else if (
        chara(target).kojo.对面座位肛交 <= 1 ||
        game.kojo.口上开关 === 2
      ) {
        await era.printAndWait(`「唔……放开我！快点结束吧，别再往后面顶了……」`);
        // CFLAG:329  = 2（变量语义：CFLAG 族，329）
        chara(target).kojo.对面座位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 29) {
    if (chara(target).kojo.背面座位肛交 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `${target_name}像是故意要炫耀给${master_name}看似的，大大张开双腿，任由${assi_name}从背后贯穿后庭。`,
          );
          await era.printAndWait(
            `「哈啊${heart(1)}……好深${heart(1)}……快看啊主人${heart(1)} 后面被干得满满的，连前面都跟着湿透了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}每被${assi_name}顶进后庭深处都会扬声娇喘，还不忘紧盯着${master_name}的表情炫耀……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「唔……太羞耻了！被兜着双腿从后面干后庭，怎么能这样啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}羞得耳根通红，却还是被迫大大张开双腿，将正被贯穿的后庭暴露在眼前。`,
          );
          await era.printAndWait(
            `「不行……明明最怕后面被碰，怎么还是止不住有感觉啊${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `${target_name}被${assi_name}从背后强行顶入后庭，喉间挤出一声压抑的痛呼。`,
          );
          await era.printAndWait(`「唔……太深了！快停下，那里真的要裂开了！」`);
        }
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「哈啊……背靠着你被把后庭一点点撑开，刺激得浑身发麻${heart(1)}」`);
        await era.printAndWait(`「扩张得这么痛快，光这样可不够，再往深处顶啊${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「背靠着主人，连后庭都被你完完全全掌控住了呢……」`);
        await era.printAndWait(`「别光顾着逗我，快好好疼爱我嘛……我早就准备好了♪」`);
      } else if (has_body_gap(target, 29)) {
        await era.printAndWait(
          `「放手！把我整个人扣在怀里，还专门挑后面下手……先前那些把戏还没玩够吗！」`,
        );
        await era.printAndWait(
          `${target_name}背靠着你无处借力，咬紧嘴唇不肯示弱，耳根却已悄悄烧得通红。`,
        );
      } else {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「唔……这种姿势根本躲不开！住手，那里绝对不能撑开！」`);
      }
      // CFLAG:TARGET:330  = 1（变量语义：CFLAG 族，TARGET:330）
      chara(target).kojo.背面座位肛交 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        if (
          era.get(`talent:${target}:76`) === 1 &&
          era.get(`talent:${target}:77`) === 1
        ) {
          await era.printAndWait(
            `「哈啊……爽得腰都要化掉了，后庭里全是黏腻的水声${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}在${assi_name}持续的抽送中仰起头，发出放浪而高亢的叫声。`,
          );
          await era.printAndWait(
            `「再用力捣啊，主人你可得看仔细了，我这副调教完毕的后庭是不是天下第一${heart(1)}」`,
          );
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `${target_name}像是故意要炫耀给${master_name}看似的，大大张开双腿，任由${assi_name}从背后贯穿后庭。`,
          );
          await era.printAndWait(
            `「哈啊${heart(1)}……好深${heart(1)}……快看啊主人${heart(1)} 后面被干得满满的，连前面都跟着湿透了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}每被${assi_name}顶进后庭深处都会扬声娇喘，还不忘紧盯着${master_name}的表情炫耀……`,
          );
        } else if (era.get(`talent:${target}:77`) === 1) {
          await era.printAndWait(
            `「哈啊……主人你仔细看好了，${sc()}这副贪吃的后庭正把肉棒咬得死死的呢${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}沉醉在炽热的快感中大大张开双腿，毫不掩饰地展示着早已化作性器的后庭……`,
          );
          await era.printAndWait(
            `「后庭里又热又麻……快再猛力顶进来，我还要爽到最顶点啊${heart(1)}」`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「唔……太羞耻了！被兜着双腿从后面干后庭，怎么能这样啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}羞得满脸通红，却还是被迫张开双腿，将正被${assi_name}贯穿的后庭展露在${master_name}面前。`,
          );
          await era.printAndWait(
            `「不行……明明最怕后面被碰，怎么还是止不住有感觉啊${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `${target_name}被${assi_name}从背后强行顶入后庭，喉间挤出一声压抑的痛呼。`,
          );
          await era.printAndWait(`「唔……太深了！快停下，那里真的要裂开了！」`);
        }
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`talent:${target}:77`) === 1 &&
        (chara(target).kojo.背面座位肛交 <= 8 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「嗯哈……黏腻的抽插声听得我耳朵发烫，腰以下全都要爽化了${heart(1)}」`,
          );
          await era.printAndWait(
            `「看我把你夹紧了！别留情，使出全力干透我的后庭吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}早已抛开了勇者的矜持，彻底沉溺在后庭带来的炽热快感里……`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `${target_name}用紧致的后庭将${master_name}的肉棒整根吞没，仰头漏出一声动情的甜喘。`,
          );
          await era.printAndWait(
            `「哈啊……只要主人肯一直干我的后庭，不管提什么要求我都奉陪到底${heart(1)}」`,
          );
          await era.printAndWait(
            `后庭涌来的快感让${target_name}眼波迷离，理智早已被冲得七零八落。`,
          );
          await era.printAndWait(
            `「我说真的，哪怕被当成最放荡的玩物也无所谓${heart(1)} 只要能赢过所有人，我什么都听你的${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「还不够呢${heart(1)} ${sc()}的后庭要是没了主人滚烫的肉棒，可就彻底闲不住了${heart(1)}」`,
          );
          await era.printAndWait(
            `「啊哈${heart(1)} 看我用后庭把主人的肉棒伺候得服服帖帖的${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}嘴角滑落银丝，得意地收缩起紧致的肠壁死死套弄着你……`,
          );
        }
        // CFLAG:330  = 9（变量语义：CFLAG 族，330）
        chara(target).kojo.背面座位肛交 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.背面座位肛交 <= 7 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「嗯哈……后庭被主人这么宠幸，爽得简直要上天了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}满脸沉醉，细细品尝着后庭深处不断传来的麻痒快感……`,
          );
        } else {
          await era.printAndWait(
            `「啊哈${heart(1)} 别磨蹭了，直接把肉棒一顶到底就行${heart(1)}」`,
          );
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「${sc()}的后庭早就彻底变成主人的专属名器了呢${heart(1)}」`,
          );
        }
        // CFLAG:330  = 8（变量语义：CFLAG 族，330）
        chara(target).kojo.背面座位肛交 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.背面座位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嗯哈${heart(1)} 看见没，我的后庭已经乖乖张开，就等着吞下主人的肉棒呢${heart(1)}」`,
        );
        // CFLAG:330  = 7（变量语义：CFLAG 族，330）
        chara(target).kojo.背面座位肛交 = 7;
      } else if (
        era.get(`talent:${target}:77`) === 1 &&
        (chara(target).kojo.背面座位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人……再快点、再往深处顶进来吧！」`);
        await era.printAndWait(
          `「哈……我算是彻底明白了，${sc()}这副后庭生来就是为了给你爽的，比谁都厉害吧♪」`,
        );
        await era.printAndWait(
          `${target_name}嘴角溢出银丝，沉醉地迎合着${master_name}在后庭里的抽送……`,
        );
        // CFLAG:330  = 6（变量语义：CFLAG 族，330）
        chara(target).kojo.背面座位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.背面座位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「嗯……哈啊……主人别停，再多往里面顶一顶嘛！」`);
          await era.printAndWait(`${target_name}背靠着你的胸膛，满脸欢喜地承受着后庭里的疼爱……`);
        } else {
          await era.printAndWait(
            `「哈啊……后面太舒服了，最喜欢被主人这么从里到外宠爱了♪」`,
          );
          await era.printAndWait(
            `${target_name}忍不住伸手扶住臀瓣，主动迎合着后庭传来的炽热快感……`,
          );
        }
        // CFLAG:330  = 5（变量语义：CFLAG 族，330）
        chara(target).kojo.背面座位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.背面座位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……后面被撑得好满、好烫……主人你动作温柔一点啦！」`);
        // CFLAG:330  = 4（变量语义：CFLAG 族，330）
        chara(target).kojo.背面座位肛交 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.背面座位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……不对劲！后庭怎么会这么有感觉……绝对是你的错觉，别得意！」`,
        );
        // CFLAG:330  = 3（变量语义：CFLAG 族，330）
        chara(target).kojo.背面座位肛交 = 3;
      } else if (
        chara(target).kojo.背面座位肛交 <= 1 ||
        game.kojo.口上开关 === 2
      ) {
        await era.printAndWait(`「唔……混蛋！不准再往上顶了，快把那东西拔出去！」`);
        // CFLAG:330  = 2（变量语义：CFLAG 族，330）
        chara(target).kojo.背面座位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 30) {
    const _rod_30 = player_rod_mode();
    if (_rod_30 !== 'penis') {
      return await speak_rod_branch_K1(30, _rod_30, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (chara(target).kojo.手淫 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「哼哼，这就烫成这样了？真不经逗呀${heart(1)} 才刚握上去就一跳一跳的，待会儿可别太快缴械哦${heart(1)}」`,
        );
        await era.printAndWait(`「放心吧，包在我身上，让你见识见识什么叫第一名的手活！」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「别看${sc()}平时拿剑，手上的巧劲可一点不差，保准让你舒服得合不拢嘴${heart(1)}」`);
        await era.printAndWait(
          `${target_name}带着点小得意弯起眼角，五指利落地拢住了那根滚烫的肉棒……`,
        );
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `「呼……先说好，只是顺着你的意思轻轻撸动而已……唔，怎么这么烫手……」`,
        );
        await era.printAndWait(`${target_name}嘴上硬撑，指尖却不知不觉放轻了力气，专注地摩挲着肉棒……`);
      } else {
        await era.printAndWait(`「哈？让我亲手摸这种东西……休想！呀，怎么热成这样，别往我手里顶啊！」`);
      }
      // CFLAG:TARGET:331  = 1（变量语义：CFLAG 族，TARGET:331）
      chara(target).kojo.手淫 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        (chara(target).kojo.手淫 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `${target_name}扬起自信满满的坏笑，指腹精准地绕着${player_name}的龟头打转套弄起来。`,
          );
          await era.printAndWait(
            `「哈，看你腰都绷紧了，这招对付你果然百试百灵${heart(1)}」`,
          );
          await era.printAndWait(`「哼哼，后面还有更绝的呢，可要好好撑住别眨眼哦${heart(1)}」`);
        } else {
          await era.printAndWait(`「哟，才握两下就硬成铁棍了，看来${sc()}的本事又见长了嘛${heart(1)}」`);
          await era.printAndWait(
            `「别躲呀，往哪儿缩呢？今天非用这双手把你侍奉得服服帖帖不可${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}舔了舔唇角，手腕加快，肆意地上下撸动着肉棒……`,
          );
        }
        // CFLAG:331  = 7（变量语义：CFLAG 族，331）
        chara(target).kojo.手淫 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.手淫 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊，滚烫得直往手心里跳呢，嘴上不说，身子倒是挺受用嘛……再来快点，看你能忍到几时${heart(1)}」`,
        );
        // CFLAG:331  = 6（变量语义：CFLAG 族，331）
        chara(target).kojo.手淫 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (chara(target).kojo.手淫 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「喂，主人，${sc()}这手侍奉的功夫能打几分？满分以外我可不认哦？」`,
          );
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「哼哼，你哪儿最受不了、轻重该怎么拿捏，${sc()}早就摸得一清二楚啦♪」`);
        } else {
          await era.printAndWait(
            `「主人的这里又热又硬，握在手里一跳一跳的，还挺乖巧嘛……」`,
          );
          await era.printAndWait(`「看我抹点黏液顺着铃口再加把劲，舒服得说不出话了吧♪」`);
        }
        // CFLAG:331  = 5（变量语义：CFLAG 族，331）
        chara(target).kojo.手淫 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        (chara(target).kojo.手淫 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈……热乎乎地在掌心里发涨呢，交给${sc()}吧，保准把你伺候得舒舒服服的……」`,
        );
        // CFLAG:331  = 4（变量语义：CFLAG 族，331）
        chara(target).kojo.手淫 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (chara(target).kojo.手淫 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……别误会，我只是不想输给这种小差事才认真撸的……嗯，怎么越摸越起劲了……」`,
        );
        // CFLAG:331  = 3（变量语义：CFLAG 族，331）
        chara(target).kojo.手淫 = 3;
      } else if (chara(target).kojo.手淫 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「啧，谁要替你干这种下流活……绝不！呀啊！别把那种东西硬塞进我手里！」`,
        );
        // CFLAG:331  = 2（变量语义：CFLAG 族，331）
        chara(target).kojo.手淫 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 31) {
    if (chara(target).kojo.口交_奴 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(
          `${target_name}眉梢一挑，露出一副兴致勃勃的笑，干脆利落地张口含住了${assi_name}的肉棒……`,
        );
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「啊哈，轮到用嘴伺候啦？瞧好吧，看${sc()}怎么一口把你吃得死死的${heart(1)} 唔……嗯${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}眼里闪着好胜的浪荡笑意，张开红唇大口含住了肉棒……`,
        );
        await era.printAndWait(`「唔嗯……啾噜……滋溜……啾啪……嗯哼${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「好、好吧……既然是主人开口，那我就拿出真本事好好用嘴伺候你${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}深吸一口气，毫不怯场地低头含住了肉棒……`);
        await era.printAndWait(`「呜嗯……啾啪……啾……啾噜……哈啊……嗯唔……呼呜！」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「用、用嘴含住就行了吧……这点事难不倒我……唔……嗯……」`);
        await era.printAndWait(
          `${target_name}动作虽还有些生涩，却铆足了劲卖力地用唇舌伺候起肉棒……`,
        );
      } else if (has_body_gap(target, 31)) {
        await era.printAndWait(
          `「身子被你占了便宜还不够，现在还想让我亲口伺候你？别太得意忘形了！」`,
        );
        await era.printAndWait(
          `${target_name}偏过脸紧抿着唇，双颊绯红未退，倔强地抬着下巴不肯轻易低头。`,
        );
      } else {
        await era.printAndWait(`「唔……开什么玩笑，让我含这种东西……休想……呜咕……嗯！」`);
      }
      // CFLAG:TARGET:332  = 1（变量语义：CFLAG 族，TARGET:332）
      chara(target).kojo.口交_奴 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(
          `${target_name}唇角带笑，毫不客气地张嘴含住了${assi_name}的肉棒。`,
        );
        await era.printAndWait(
          `${master_name}虽看不清${target_name}此刻的神情，耳边却清晰地响起一阵阵卖力吮吸的水声……`,
        );
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.口交_奴 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「啊嗯……哈呜……啾啾……嗯唔……滋溜溜${heart(1)}」`,
          );
          await era.printAndWait(
            `话音刚落，${target_name}就抢先凑上前去，迫不及待地张嘴含住肉棒卖力吞吐起来。`,
          );
          await era.printAndWait(
            `「嗯嗯……啾噜……哈啊……憋不住就全射进来，看${sc()}能不能滴水不漏地吞下去${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `${target_name}得意地冲你眨眨眼，先拿唇瓣细细吻过龟头，随即张大嘴一口将整根肉棒吞到喉底……`,
          );
          await era.printAndWait(
            `「啾……啵……怎么样，论口活谁能比得过${sc()}？主人可不许偏心哦${heart(1)} 啾啾${heart(1)}」`,
          );
          await era.printAndWait(
            `「哈啊……嗯唔……啾啪啾噜${heart(1)} 放心，我喉咙撑得住，尽管往里射个痛快吧${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「嗯唔……啾……滋溜${heart(1)} 哟，龟头都沾得黏糊糊的了${heart(1)}」`,
          );
          await era.printAndWait(
            `「交给${sc()}吧，保准给你舔得干干净净，顺便让你知道谁才是口舌侍奉的第一名${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}伸出湿软的舌头从根部一路舔舐到顶端，卷走每一滴浊液，眼神亮得惊人……`,
          );
        }
        // CFLAG:332  = 5（变量语义：CFLAG 族，332）
        chara(target).kojo.口交_奴 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.口交_奴 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「交给我吧，我会把力道放轻，好好用嘴伺候主人的${heart(1)}」`);
          await era.printAndWait(
            `「嗯……要是舒服得受不了，就直接射在${sc()}嘴里吧，我不会躲开的${heart(1)}」`,
          );
          await era.printAndWait(`${target_name}眉眼弯弯，全神贯注地继续吞吐侍奉……`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「哈啊……越含越停不下来了，主人的味道好上头……${heart(1)}」`);
          await era.printAndWait(
            `${target_name}眼角泛着泪花，却丝毫没有放慢动作，卖力地用唇舌侍奉着。`,
          );
          await era.printAndWait(`「呜嗯……嗯噗……啾噜……嗯唔……呼啊${heart(1)}」`);
        } else {
          await era.printAndWait(
            `「咕……噗……啾……主人别急，让我多含一会儿，还能更舒服的……」`,
          );
          await era.printAndWait(
            `「哈啊……好烫好有劲……再多让我舔几下嘛${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}连嘴角滑落的涎水都顾不上擦，只顾着埋头卖力吮吸……`,
          );
        }
        // CFLAG:332  = 4（变量语义：CFLAG 族，332）
        chara(target).kojo.口交_奴 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (chara(target).kojo.口交_奴 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.print(`「嗯……哈啊……替主人用嘴伺候，好像也没那么讨厌……反倒挺有成就感的……」`);
        await era.printAndWait(
          `「呜嗯……怎么搞的，越舔越顺手了……啾啪……滋溜……呼呜♪」`,
        );
        // CFLAG:332  = 3（变量语义：CFLAG 族，332）
        chara(target).kojo.口交_奴 = 3;
      } else if (chara(target).kojo.口交_奴 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「哈……呜……非要含这么深不可吗……咳、呜嗯！」`);
        // CFLAG:332  = 2（变量语义：CFLAG 族，332）
        chara(target).kojo.口交_奴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 32) {
    const _rod_32 = player_rod_mode();
    if (_rod_32 !== 'penis') {
      return await speak_rod_branch_K1(32, _rod_32, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (chara(target).kojo.乳交 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「哼哼，拿胸口夹住肉棒呀？瞧你那根烫东西被我裹得死死的，怪招人疼的嘛${heart(1)}」`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(`「啊哈，天生这对大胸脯，夹起来就是占便宜，爽得你直抽气了吧${heart(1)}」`);
        }
        await era.printAndWait(`「嗯哼，怎么样？被${sc()}夹着舒服吗？」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「啊哈，用胸口伺候主人？没问题，看我的${heart(1)}」`);
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(`「哼哼，${sc()}这对胸脯这么有分量，夹起来肯定比谁都舒服吧？」`);
        }
        await era.printAndWait(
          `「呼啊……你这根东西热得跟炭火似的，夹得我胸口都发烫了${heart(1)}」`,
        );
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「居然拿${sc()}最引以为傲的胸脯来替你摩擦肉棒……」`);
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「唔……啊哈……怎么擦着擦着，我自己胸口也发麻了……」`);
      } else {
        await era.printAndWait(`「呜哇！别拿那根烫东西往我胸口蹭啊……可恶，热死了！」`);
      }
      // CFLAG:TARGET:333  = 1（变量语义：CFLAG 族，TARGET:333）
      chara(target).kojo.乳交 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (chara(target).kojo.口交_奴 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「啊哈！滚烫的肉棒在胸口里直往里钻，乳沟都要被你顶化了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}托起双乳紧紧包住肉棒，得意地上下揉搓挤压……`,
          );
          if (
            era.get(`talent:${target}:110`) === 1 ||
            era.get(`talent:${target}:114`) === 1 ||
            era.get(`talent:${target}:119`) === 1
          ) {
            await era.printAndWait(
              `「尽管用力顶吧！${sc()}这对傲人的大胸脯，本来就是为了把你夹到投降才长这么大的！」`,
            );
          }
          await era.printAndWait(
            `「啊嗯，真带劲，你那根东西在${sc()}胸口里越跳越欢了呢${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`「呀呼！拿胸口伺候人居然也能这么爽${heart(1)}」`);
          await era.printAndWait(
            `${target_name}眼波流转，托起饱满的双乳紧贴着肉棒反复上下摩擦……`,
          );
          if (
            era.get(`talent:${target}:110`) === 1 ||
            era.get(`talent:${target}:114`) === 1 ||
            era.get(`talent:${target}:119`) === 1
          ) {
            await era.printAndWait(
              `「${sc()}这对大胸脯，放眼全魔王城也是头一号的侍奉利器吧……」`,
            );
          }
          await era.printAndWait(
            `「哈啊……越蹭越上瘾，脑子都要跟着化掉了${heart(3)}」`,
          );
        }
        // CFLAG:333  = 7（变量语义：CFLAG 族，333）
        chara(target).kojo.乳交 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.口交_奴 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啊哈，拿胸口给你侍奉真是越玩越顺手了${heart(1)}」`);
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「瞧啊，整根肉棒都被我这对胸脯吞得严严实实，怎么样，服不服气？」`,
          );
        }
        await era.printAndWait(
          `「嗯啊……胸口全沾上你的味道和热度了，舒服得真想一直夹着不放${heart(1)}」`,
        );
        // CFLAG:333  = 6（变量语义：CFLAG 族，333）
        chara(target).kojo.乳交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (chara(target).kojo.乳交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「哈，才夹了几下就抖成这样，看来${sc()}的胸口把你伺候得很满意嘛♪」`,
          );
          if (
            era.get(`talent:${target}:110`) === 1 ||
            era.get(`talent:${target}:114`) === 1 ||
            era.get(`talent:${target}:119`) === 1
          ) {
            await era.printAndWait(
              `「整根都埋进胸口里看不见啦，厉害吧${heart(1)}」`,
            );
          }
          await era.printAndWait(
            `「哼哼，既然这么受用，那我再加把劲，保准让你舒服得更彻底♪」`,
          );
        } else {
          await era.printAndWait(`「用${sc()}的胸口这么替主人侍奉……」`);
          if (
            era.get(`talent:${target}:110`) === 1 ||
            era.get(`talent:${target}:114`) === 1 ||
            era.get(`talent:${target}:119`) === 1
          ) {
            await era.printAndWait(
              `「以前挥剑时总嫌这对大胸脯碍事，现在倒觉得长得好值呢……啊嗯${heart(1)}」`,
            );
          }
          await era.printAndWait(
            `「能让你露出这么享受的表情，${sc()}也很得意哦，再夹紧点吧♪」`,
          );
        }
        // CFLAG:333  = 4（变量语义：CFLAG 族，333）
        chara(target).kojo.乳交 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (chara(target).kojo.乳交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「啊嗯……你那根东西在${sc()}胸口里乱拱什么呢♪」`);
        await era.printAndWait(`「喂、别蹭着乳尖顶啊……不行，啊、啊嗯♪」`);
        // CFLAG:333  = 3（变量语义：CFLAG 族，333）
        chara(target).kojo.乳交 = 3;
      } else if (chara(target).kojo.乳交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「呜啊！拿开！你这个大变态……唔！」`);
        // CFLAG:333  = 2（变量语义：CFLAG 族，333）
        chara(target).kojo.乳交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 33) {
    const _rod_33 = player_rod_mode();
    if (_rod_33 !== 'penis') {
      return await speak_rod_branch_K1(33, _rod_33, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (chara(target).kojo.股间性交 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「哈啊，肉棒热得直烫大腿根${heart(1)} 光在外面蹭哪够过瘾，下面早就馋得不行了！」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「呜嗯……啊……没插进去光拿腿夹着，居然也有股说不出的酥麻劲……」`);
        await era.printAndWait(
          `「哈啊……原来这样蹭着你也会舒服啊，那我可得更卖力些了${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「行、行吧，只要不插进来，拿腿夹着蹭几下总还能应付……唔！」`);
      }
      // CFLAG:TARGET:334  = 1（变量语义：CFLAG 族，TARGET:334）
      chara(target).kojo.股间性交 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(`${target_name}被${assi_name}压着大腿动弹不得，腰肢却自己跟着抖了起来……`);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`talent:${target}:0`) === 1 &&
        (chara(target).kojo.股间性交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「真坏心眼！${sc()}明明恨不得早点真刀真枪地伺候你，你偏要吊着我！」`,
        );
        await era.printAndWait(
          `「哈啊……主人，光在门口磨蹭多不过瘾，直接捅进里面肯定爽上十倍吧${heart(1)}」`,
        );
        await era.printAndWait(
          `「嗯唔${heart(1)} 我保证好好伺候你……快点，干脆点把${sc()}的第一次拿走吧！」`,
        );
        // CFLAG:334  = 6（变量语义：CFLAG 族，334）
        chara(target).kojo.股间性交 = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.股间性交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……看我夹得这么卖力，你也别光享受，快点给点真正的赏赐呀……啊嗯${heart(1)}」`,
        );
        await era.printAndWait(`「呼呜……再蹭快点，腿根都烧起来了${heart(1)}」`);
        // CFLAG:334  = 5（变量语义：CFLAG 族，334）
        chara(target).kojo.股间性交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`talent:${target}:0`) === 1 &&
        (chara(target).kojo.股间性交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜啊……主人，都贴到这儿了，你明明知道人家在等什么，还不肯进来吗？」`,
        );
        await era.printAndWait(
          `「啊嗯……再这么湿答答地蹭下去，说不定一打滑就自己滑进去了哦……咿嗯♪」`,
        );
        // CFLAG:334  = 4（变量语义：CFLAG 族，334）
        chara(target).kojo.股间性交 = 4;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.股间性交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「啊嗯……肉棒烫得我大腿都在发软，怎么还只在外面磨蹭呀……」`,
        );
        await era.printAndWait(`「主人，别逗我了……下面热得受不了，好想要……啊嗯！」`);
        // CFLAG:334  = 3（变量语义：CFLAG 族，334）
        chara(target).kojo.股间性交 = 3;
      } else if (chara(target).kojo.股间性交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……别乱顶啊，烫死了……腿根都要被你蹭红了……」`);
        // CFLAG:334  = 2（变量语义：CFLAG 族，334）
        chara(target).kojo.股间性交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 34) {
    if (chara(target).kojo.骑乘位 === 0) {
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:76`) === 1) {
          if (era_flag.assi > 0 && era_flag.assiplay) {
            await era.printAndWait(
              `${master_name}下令让${target_name}直接跨坐到${assi_name}身上。`,
            );
            await era.printAndWait(
              `「哼哼，多多关照啦，${assi_name}小姐${heart(1)} ${sc()}的第一次可不是谁都消受得起的，好好品尝吧♪」${target_name}说着冲对方俏皮地眨了眨眼。`,
            );
            await era.printAndWait(
              `${assi_name}闻言不由苦笑，${target_name}已经利落地扶着肉棒缓缓沉下了腰。`,
            );
            await era.printAndWait(
              `「唔……啊！进来了……撑得好满……呼啊，啊啊嗯！」`,
            );
          } else if (era.get(`talent:${target}:314`) === 9) {
            await era.printAndWait(
              `「啊嗯${heart(1)} 让我自己坐上去献出第一次？这命令可太合${sc()}的胃口了♪」`,
            );
            await era.printAndWait(
              `${target_name}神色张扬地扶住肉棒，对准自己的花穴。`,
            );
            await era.printAndWait(
              `「睁大眼睛瞧好喽，${sc()}这副魔族的身子，现在就彻底刻上主人的印记……呜嗯！」`,
            );
            await era.printAndWait(
              `${target_name}咬牙忍过破瓜的刺痛，一口气将肉棒吞到了最深处。`,
            );
            await era.printAndWait(`「哈啊……疼归疼，可胀满的滋味真带劲……还不够呢♪」`);
            await era.printAndWait(
              `「接下来换我主攻，让你好好尝尝这副崭新小穴的厉害${heart(1)}」`,
            );
          } else {
            await era.printAndWait(
              `「啊哈，让我亲手把处女身交给你？行啊，睁大眼睛看仔细了${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}露出一副既大胆又带着几分挑衅的笑，扶着肉棒抵住入口。`,
            );
            await era.printAndWait(
              `「哼哼，这可是${sc()}的头一回，给我记一辈子哦${heart(1)}」`,
            );
            await era.printAndWait(
              `「唔……啊！好紧……撕开了……呼啊，啊啊啊！」`,
            );
            await era.printAndWait(
              `破瓜的剧痛袭来，${target_name}忍不住仰头痛呼出声。`,
            );
            await era.printAndWait(
              `「呼……哈哈，忍过来了！来吧，现在该见识${sc()}用小穴侍奉的本事了${heart(1)}」`,
            );
          }
        } else if (era.get(`talent:${target}:85`) === 1) {
          if (era_flag.assi > 0 && era_flag.assiplay) {
            await era.printAndWait(
              `${master_name}命令${target_name}跨坐到${assi_name}的腰上。`,
            );
            await era.printAndWait(`「等、等一下……主人，我的第一次明明想……呀嗯？！」`);
            await era.printAndWait(
              `${master_name}扣住${target_name}的腰肢往下一按，强行让${assi_name}的肉棒贯了进去。`,
            );
            await era.printAndWait(`「唔……啊！${sc()}的……第一次……怎么会这样……！」`);
          } else if (era.get(`talent:${target}:314`) === 9) {
            await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「变成这副身子之后，我可是盼这一天盼了好久呢♪」`);
            await era.printAndWait(
              `「由我自己坐上去把第一次交给你，才最配得上${sc()}的作风嘛${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}笑着抬起臀部，满怀期待地扶着肉棒对准花穴。`,
            );
            await era.printAndWait(
              `「呜嗯……啊！进来了……好烫，里面被撑得满满当当的${heart(1)}」`,
            );
            await era.printAndWait(
              `「主人的热度直往肚子里钻呢……哈啊，真切地感受到了${heart(1)}」`,
            );
            await era.printAndWait(
              `许是情绪高涨，${target_name}身后的翅膀也跟着舒展开来……`,
            );
          } else {
            await era.printAndWait(
              `「哼哼，总算等到这一天了……把第一次亲手交给主人，${sc()}可一点不亏${heart(1)}」`,
            );
            await era.printAndWait(`「没事的，别小看我的耐力……主人，我坐下来了哦……」`);
            await era.printAndWait(
              `${target_name}嘴上逞强，手却有些发颤地扶住肉棒，慢慢对准自己的秘处。`,
            );
            await era.printAndWait(
              `「唔……痛……咿、啊！主人的……顶到最里面了……全吃进去了……」`,
            );
            await era.printAndWait(
              `破瓜的胀痛让${target_name}眼眶泛红，差点掉下泪来。`,
            );
            await era.printAndWait(
              `「嘿嘿……这下${sc()}就彻底是你的人了，以后可得对我负全责哦……」`,
            );
            await era.printAndWait(
              `${target_name}红着脸勉强笑开，强忍着初次的痛意，一点点试着扭动起腰肢……`,
            );
          }
        } else {
          if (era_flag.assi > 0 && era_flag.assiplay) {
            await era.printAndWait(
              `${target_name}被迫照着${master_name}的命令，跨坐到了${assi_name}的腰上。`,
            );
            await era.printAndWait(
              `「住手……别开玩笑了！我的第一次绝不能交代在这种地方……快放开我！」`,
            );
            await era.printAndWait(
              `${assi_name}嗤笑一声扣住${target_name}的腰肢猛地往下一压，肉棒硬生生捅进了最深处。`,
            );
            await era.printAndWait(
              `「啊！滚开！别插进来！……痛、好痛啊！」`,
            );
          } else {
            await era.printAndWait(`「休、休想让我自己坐上去！你这混蛋……唔！」`);
            await era.printAndWait(
              `${player_name}扣住${target_name}的腰肢往下一按，强行将肉棒整根贯进了深处。`,
            );
            await era.printAndWait(
              `「啊啊啊！住手！快拔出去！……痛、撕裂了……好痛！」`,
            );

            if (era.get(`talent:${target}:317`) === 4) {
              await era.printAndWait(
                `「哈……真讽刺……如果此刻身下的人是那家伙该多好……呜……」`,
              );
              await era.printAndWait(
                `${target_name}想起故乡的恋人，倔强的眼泪终于滚落下来……`,
              );
            }
          }
        }
      } else {
        if (era_flag.assi > 0 && era_flag.assiplay) {
          if (era.get(`talent:${target}:76`) === 1) {
            await era.printAndWait(
              `「啊嗯${heart(1)} 哈，整根都吃进去了，丝毫不费劲嘛${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}轻笑一声，神态自若地开始扭动起腰肢。`,
            );
            await era.printAndWait(
              `「可要好好配合我哦，免得让旁边看着的主人觉得无聊${heart(1)} 啊嗯${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}兴致盎然地在${assi_name}腰上起伏扭动……`,
            );
          } else if (era.get(`talent:${target}:85`) === 1) {
            await era.printAndWait(`「既然是主人的命令……唔……啊……呜嗯……」`);
            await era.printAndWait(
              `${target_name}跨坐在${assi_name}身上，迟疑着慢慢沉腰，将肉棒纳进了深处。`,
            );
            await era.printAndWait(
              `「哈……不、不行……明明不想在别人身上有感觉的……怎么还是……啊嗯${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}满脸懊恼，喉间却压不住秘处涌上来的快感呻吟……`,
            );
          } else {
            await era.printAndWait(
              `${master_name}命令${target_name}跨坐到${assi_name}的腰上。`,
            );
            await era.printAndWait(`「可恶……凭什么要我主动坐上去……唔……咿呜！」`);
            await era.printAndWait(
              `${target_name}羞愤得满脸通红，咬着牙坐下去，任由${assi_name}的肉棒顶进最深处……`,
            );
          }
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「哈啊，骑在你身上居高临下的感觉真带劲，又下流又痛快${heart(1)}」`,
          );
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「坐稳了别乱动，看${sc()}怎么把你榨干吧♪」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「啊……由我跨坐在主人身上动吗……喂、别老盯着下面看啊，会让人害羞的……」`,
          );
          await era.printAndWait(`「嗯……哈啊……顶得好深，主人就在里面呢♪」`);
        } else if (has_body_gap(target, 34)) {
          mark_first_played();
          await era.printAndWait(
            `「想让我自己坐上去？哼，别看我腿还有点软，真要比谁占上风，你可未必讨得到好！」`,
          );
          await era.printAndWait(
            `${target_name}嘴上不肯认输，双手撑住你的胸口缓缓沉腰，眉梢却悄悄蹙紧。`,
          );
        } else {
          await era.printAndWait(`「唔……顶到最里面了……好撑……可恶，别趁机往上顶！」`);
        }
      }
      // CFLAG:TARGET:335  = 1（变量语义：CFLAG 族，TARGET:335）
      chara(target).kojo.骑乘位 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「啊嗯${heart(1)} 哈，连根吞进去的感觉真痛快${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}轻笑着扬起下巴，游刃有余地扭动起腰肢。`,
          );
          await era.printAndWait(
            `「可别光躺着不动呀，拿点干劲出来，免得主人看着没兴致${heart(1)} 啊嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}兴高采烈地在${assi_name}腰上大开大合地起伏着……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「主人的命令……我照做就是……唔、呜嗯……」`);
          await era.printAndWait(
            `${target_name}跨坐在${assi_name}身上，一边暗自咬牙一边将肉棒吞到了最深处。`,
          );
          await era.printAndWait(
            `「哈啊……讨厌，身子怎么自己有感觉了……明明只想给主人看的……啊嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}神情窘迫，却挡不住秘处传来的阵阵酥麻，断续漏出娇吟……`,
          );
        } else {
          await era.printAndWait(`「啧……这种屈辱姿势……唔、咿嗯！」`);
          await era.printAndWait(
            `${target_name}羞愤地红着脸，僵硬地在${assi_name}腰上上下起伏……`,
          );
        }
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.骑乘位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.printAndWait(
            `${target_name}长长吁出一口气，居高临下地冲${player_name}露出得意又冶艳的笑。`,
          );
          await era.printAndWait(
            `「像这样把你牢牢含在里面，掌握主动权的感觉真是爽翻了${heart(1)}」`,
          );
          await era.printAndWait(
            `「别挣扎啦，乖乖把一切都交给${sc()}来摆布吧${heart(1)} 啊嗯！」`,
          );
        } else if (rand_n(3) === 0) {
          await era.printAndWait(
            `「呀嗯……好爽、太带劲了${heart(1)} 怎么样，我这招扭腰把你伺候得舒坦吧？」`,
          );
          await era.printAndWait(`${target_name}得意地笑出声，腰肢摆动得越发大胆奔放。`);
          await era.printAndWait(
            `「再来快点！里面磨得又热又麻，满脑子都装满你这根肉棒了${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「呀啊！喂、不是说好让我主导吗，你突然往上顶什么呀……咿啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${maybe_opener('gaze', target, 0.15)}「呜哦……不行，花心被顶得咕叽咕叽响${heart(1)} 犯规啦，那里太敏感了……啊呀啊啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}嘴上喊着犯规，腰却顺着${player_name}的顶弄放声浪叫起来……`,
          );
        } else {
          await era.printAndWait(
            `「哈啊……嗯${heart(1)} 咕啾咕啾的水声听得清清楚楚，真带劲${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}前后晃动腰肢，毫不掩饰地贪图着肉棒带来的欢愉。`,
          );
          await era.printAndWait(`「今天谁也别想先下床，让我骑个够${heart(1)} 啊啊啊！」`);
        }
        // CFLAG:335  = 6（变量语义：CFLAG 族，335）
        chara(target).kojo.骑乘位 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.骑乘位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.printAndWait(`「哈啊……主人，我最喜欢你了……」`);
          await era.printAndWait(`「主人的这里顶得我好舒服……啊嗯♪」`);
          await era.printAndWait(`${target_name}带着几分撒娇意味，前后轻轻研磨着腰肢……`);
        } else if (rand_n(3) === 0) {
          await era.printAndWait(`「啊……哈啊，怎么样，我这么扭腰还不错吧？」`);
          await era.printAndWait(`「哼哼，看主人爽得眉心都皱起来了，${sc()}早就摸透你的喜好啦♪」`);
          await era.printAndWait(
            `${target_name}得意地晃着腰，喉间却压不住甜腻的娇吟……`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「呀嗯！主人先别乱顶呀……啊嗯啊啊！」`);
          await era.printAndWait(
            `「等等、不行了！照${sc()}的步调来才最舒服嘛！呀嗯嗯！」`,
          );
          await era.printAndWait(
            `${target_name}顺着肉棒的撞击仰起脖颈，发出软糯的呻吟……`,
          );
        } else {
          await era.printAndWait(`「呼啊……就这么把主人整根含在最里面……」`);
          await era.printAndWait(
            `「心里胀得满满的，好幸福……呀嗯，忍不住了，我要动得更大力些哦……啊嗯！」`,
          );
        }
        // CFLAG:335  = 5（变量语义：CFLAG 族，335）
        chara(target).kojo.骑乘位 = 5;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (chara(target).kojo.骑乘位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.printAndWait(
            `「唔……别得意，我只是照命令自己动罢了，才不是乐意……啊啊！」`,
          );
          await era.printAndWait(
            `「哈呜……不对劲，腰怎么自己停不下来了……啊啊啊！」`,
          );
        } else if (rand_n(3) === 0) {
          await era.printAndWait(`「啊……不行，里面磨得太舒服了……脑子发白了……」`);
          await era.printAndWait(`「管不了那么多了……腰自己动起来了，啊嗯♪」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「唔啊……哈……别再往深处顶了……」`);
          await era.printAndWait(
            `${player_name}笑着戳穿明明是${target_name}自己在拼命扭腰……`,
          );
          await era.printAndWait(
            `「胡、胡说！才没有！${sc()}才不会主动迎合你……呀啊！」`,
          );
        } else {
          await era.printAndWait(
            `「明明只是奉命动两下而已……怎么偏偏舒服成这样……啊啊！」`,
          );
        }
        // CFLAG:335  = 4（变量语义：CFLAG 族，335）
        chara(target).kojo.骑乘位 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (chara(target).kojo.骑乘位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「照你说的自己动就是了……这下满意了吧……呼啊！啊嗯！」`);
        // CFLAG:335  = 3（变量语义：CFLAG 族，335）
        chara(target).kojo.骑乘位 = 3;
      } else if (chara(target).kojo.骑乘位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……好难受……腰都快断了……混蛋……」`);
        // CFLAG:335  = 2（变量语义：CFLAG 族，335）
        chara(target).kojo.骑乘位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 35) {
    if (chara(target).kojo.全身擦洗 === 0 && allow_legacy_resist_first(target)) {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「喂、别乱动呀，好好站稳……哈啊，嗯♪」`);
        await era.printAndWait(`「看${sc()}拿身子给你从头到脚擦洗一遍……呀！」`);
      } else {
        await era.printAndWait(`「知、知道了啦！用${sc()}的身子给你全身擦洗总行了吧！」`);
        await era.printAndWait(
          `「呜哇，泡沫打得滑溜溜的根本抓不住……这种侍奉我还是头一回干呢……」`,
        );
      }
      // CFLAG:TARGET:336  = 1（变量语义：CFLAG 族，TARGET:336）
      chara(target).kojo.全身擦洗 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (chara(target).kojo.全身擦洗 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「啊嗯，既然要洗就得洗得彻彻底底……哼哼，特别是这块最顽固的地方，可别想偷懒哦${heart(1)}」`,
        );
        await era.printAndWait(
          `「别躲呀，往哪儿退呢？今天非用这身子把你搓洗得服服帖帖不可……啊嗯${heart(1)}」`,
        );
        // CFLAG:336  = 5（变量语义：CFLAG 族，336）
        chara(target).kojo.全身擦洗 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (chara(target).kojo.全身擦洗 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「哈啊，主人，还有哪儿觉得痒、需要我多蹭几下的吗？」`);
        await era.printAndWait(`「哼哼，别光顾着享受呀，这么贴着蹭来蹭去，我都跟着浑身发烫了……」`);
        // CFLAG:336  = 4（变量语义：CFLAG 族，336）
        chara(target).kojo.全身擦洗 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (chara(target).kojo.全身擦洗 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「怎、怎么样？我这手法比刚才顺溜多了吧……？」`);
        // CFLAG:336  = 3（变量语义：CFLAG 族，336）
        chara(target).kojo.全身擦洗 = 3;
      } else if (chara(target).kojo.全身擦洗 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「咳咳、呜哇！满身都是热乎乎的泡沫，差点连气都喘不过来了！」`,
        );
        // CFLAG:336  = 2（变量语义：CFLAG 族，336）
        chara(target).kojo.全身擦洗 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 36) {
    if (chara(target).kojo.骑乘位肛交 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「啊哈！连后面都能直接坐上去整根吃掉，怎么样，够厉害吧${heart(1)}」`);
          await era.printAndWait(
            `${target_name}跨坐在${assi_name}腰上，虽还有点生疏，却迫不及待地摆动起臀部。`,
          );
          await era.printAndWait(
            `「别客气呀，尽管用力往上顶！看${sc()}这后庭能不能把你夹得求饶${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}脸上漾着浪荡又得意的笑，尽情贪图着后庭被贯穿的快感……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「唔、明明不该有感觉的……怎么后面被顶到这么麻……啊嗯${heart(1)} 主人别盯着那里看呀${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}被${assi_name}从后庭贯穿，每被顶到深处一次便忍不住漏出甜腻的娇喘。`,
          );
          await era.printAndWait(
            `「呜……连后面都这么敏感，被主人看光了……真是丢死人了${heart(1)}」`,
          );
          await era.printAndWait(
            `一想到${master_name}正看着自己，羞耻感反而让${target_name}的身子更加敏感紧绷……`,
          );
        } else {
          await era.printAndWait(
            `「胡闹！连那种地方都要我主动坐上去……住手！别看这边啊！」`,
          );
          await era.printAndWait(
            `${target_name}的后庭被${assi_name}猛地顶进深处，当场发出一声凄厉的痛呼……`,
          );
        }
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「哈啊……嗯唔！区区后庭而已，照样一口给你全吞进去${heart(1)}」`,
        );
        await era.printAndWait(`「哼哼，别乱动呀，下面全交给我来摆布♪」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「啊嗯……全、全进到后面去了……好胀${heart(1)}」`);
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「别小看${sc()}的适应力，头一回用后面坐上来也能伺候好你……啊♪啊♪」`);
      } else {
        await era.printAndWait(`「唔……可恶！后面怎么撑得这么开……快停下，要裂开了！」`);
      }
      // CFLAG:TARGET:337  = 1（变量语义：CFLAG 族，TARGET:337）
      chara(target).kojo.骑乘位肛交 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        if (
          era.get(`talent:${target}:76`) === 1 &&
          era.get(`talent:${target}:77`) === 1
        ) {
          await era.printAndWait(
            `「啊哈${heart(1)} 后面被整根贯穿的滋味真是绝了${heart(1)} 不管是谁的肉棒，我都照吞不误，爽翻啦${heart(1)}」`,
          );
          await era.printAndWait(
            `「主人快看呀！${sc()}的屁股小穴被调教得比前面还贪吃呢${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}放声浪叫着，在${assi_name}腰上肆无忌惮地大幅度摇摆起来。`,
          );
          await era.printAndWait(
            `「咿啊${heart(1)} 根本停不下来，光用后面就能爽到飞上天啦${heart(1)}」`,
          );
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「啊哈，后面又被捅得满满当当啦${heart(1)}」`);
          await era.printAndWait(
            `${target_name}利落地跨坐到${assi_name}身上，一口气将整根肉棒吞进后庭。`,
          );
          await era.printAndWait(
            `「尽管用力往上撞吧！让你见识见识${sc()}这后庭有多能夹${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}神色浪荡，肆意享受着后庭传来的强烈快感……`,
          );
        } else if (era.get(`talent:${target}:77`) === 1) {
          await era.printAndWait(
            `「啊嗯${heart(1)} 顶到最里面了……咿啊${heart(1)} 对、就是那里，再用力捅我后面吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}浑身发抖，脸上满是沉醉，主动在${assi_name}腰上卖力扭动起来。`,
          );
          await era.printAndWait(
            `「咿啊啊……后庭太爽了，被肉棒撑满搅动的感觉根本戒不掉${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}每被${assi_name}往上顶弄一下，娇喘声便拔高一截……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「唔……明明不该有感觉的……怎么后面还是酥成这样……啊嗯${heart(1)} 别看那边呀${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}在${assi_name}腰上起伏，每回被顶到后庭敏感处都忍不住发出甜腻的呻吟。`,
          );
          await era.printAndWait(
            `「是、是我输了……后面居然这么敏感${heart(1)} 真是丢死人了……」`,
          );
          await era.printAndWait(
            `被${master_name}在一旁看着，强烈的羞耻反而让${target_name}的反应越发敏感……`,
          );
        } else {
          await era.printAndWait(
            `「滚开！别往我后面顶……混蛋，不许看过来啊！」`,
          );
          await era.printAndWait(
            `${target_name}被${assi_name}狠狠顶进后庭，痛得发出一声压抑不住的惨叫……`,
          );
        }
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`talent:${target}:77`) === 1 &&
        (chara(target).kojo.骑乘位肛交 <= 7 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「啊嗯，整根肉棒全被我后面吸进去了，连根毛都没剩哦……呀嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `「哼哼，隔着肠壁往里面咕叽咕叽地碾，这种犯规的爽感谁顶得住呀……啊嗯${heart(1)}」`,
          );
          await era.printAndWait(
            `「哈啊……前面都跟着湿透了，脑子彻底烧成一团浆糊啦${heart(3)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「啊哈……咿呀${heart(1)} 后面缩得死紧，你逃都逃不掉啦${heart(1)}」`,
          );
          await era.printAndWait(`${target_name}放浪地扭动臀部，像炫耀战利品般上下起伏。`);
          await era.printAndWait(
            `「啊嗯♪ 等、先别乱顶，${sc()}要把你从头到尾全榨干！」`,
          );
          await era.printAndWait(
            `「太爽啦${heart(1)} ${sc()}的屁股小穴又要被你顶高潮了${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「咕啾${heart(1)} 瞧好了，${sc()}这后庭可是专为你的肉棒准备的王牌${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}喘着粗气，毫不顾忌羞耻地大开大合上下套弄着。`,
          );
          await era.printAndWait(
            `「哈啊……这副紧致又贪吃的屁股小穴，放眼天下也就我独一份，好好享用吧${heart(1)}」`,
          );
        }
        // CFLAG:337  = 8（变量语义：CFLAG 族，337）
        chara(target).kojo.骑乘位肛交 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.骑乘位肛交 <= 7 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「咿啊……可恶，后面爽得腰根本停不下来，我也不想停了啦${heart(1)}」`,
          );
          await era.printAndWait(
            `「不行了不行了，明明说好要摆出第一名的架势好好侍奉你的${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}嘴上懊恼，脸颊却烧得通红，彻底沉醉在后庭涌上的快感里……`,
          );
        } else {
          await era.printAndWait(`「啊嗯……后面太敏感了，腿都发软使不上劲了${heart(1)}」`);
          await era.printAndWait(
            `「呀啊！又顶到那个点上了……再这么撞下去我都要顾不上侍奉你了${heart(1)}」`,
          );
          await era.printAndWait(
            `「真是败给你了……拿后面玩成这样，我也太不像话了啦……啊嗯${heart(1)}」`,
          );
        }
        // CFLAG:337  = 8（变量语义：CFLAG 族，337）
        chara(target).kojo.骑乘位肛交 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.骑乘位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「啊哈……嗯啊${heart(1)} 这回换我用后面来主导，你可老实躺着别乱动哦！」`,
        );
        // CFLAG:337  = 7（变量语义：CFLAG 族，337）
        chara(target).kojo.骑乘位肛交 = 7;
      } else if (
        era.get(`talent:${target}:77`) === 1 &&
        (chara(target).kojo.骑乘位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呼啊！后面被撑满的感觉真是爽到骨子里了！」`);
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「主人别动！交给我，${sc()}自己来把你夹到投降！」`);
        await era.printAndWait(`${target_name}嘴角挂着涎水，像发情的母兽般拼命摇晃着腰臀。`);
        await era.printAndWait(`「咿嗯、咿啊！屁股小穴太舒服了！再来深点！」`);
        // CFLAG:337  = 6（变量语义：CFLAG 族，337）
        chara(target).kojo.骑乘位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.骑乘位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「哈啊……主人的肉棒整根顶进后面最深处了，撑得满满的却意外地舒服♪」`,
          );
          await era.printAndWait(`${target_name}带着几分害羞又得意的神情，顺着快感轻轻扭起腰……`);
        } else {
          await era.printAndWait(
            `「看吧，连后面我都学会自己动了……啊嗯，怎么比想象中还要酥麻呀♪」`,
          );
          await era.printAndWait(`${target_name}眉眼舒展，一脸陶醉地沉浸在后庭传来的欢愉中……`);
        }
        // CFLAG:337  = 5（变量语义：CFLAG 族，337）
        chara(target).kojo.骑乘位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.骑乘位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呼啊……后面被主人撑得好满……嗯、慢一点，我能适应的♪」`);
        // CFLAG:337  = 4（变量语义：CFLAG 族，337）
        chara(target).kojo.骑乘位肛交 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.骑乘位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呼啊啊……可恶，明明被撑得那么开，为什么还会这么舒服……啊！」`);
        // CFLAG:337  = 3（变量语义：CFLAG 族，337）
        chara(target).kojo.骑乘位肛交 = 3;
      } else if (
        chara(target).kojo.骑乘位肛交 <= 1 ||
        game.kojo.口上开关 === 2
      ) {
        await era.printAndWait(`「唔、好撑……痛死了！快让我起来啊！」`);
        // CFLAG:337  = 2（变量语义：CFLAG 族，337）
        chara(target).kojo.骑乘位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 37) {
    if (chara(target).kojo.肛门侍奉 === 0 && allow_legacy_resist_first(target)) {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(`「呜嗯……可恶，怎么偏偏轮到我干这种差事……！」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「哈……居然要${sc()}拿舌头舔后面那种地方……」`);
        await era.printAndWait(`「唔、既然接了招就不能半途而废……嗯、啾、啾噜……」`);
      } else {
        await era.printAndWait(`「开什么玩笑！让堂堂勇者${sc()}舔那种地方……呜、咳……」`);
      }
      // CFLAG:TARGET:338  = 1（变量语义：CFLAG 族，TARGET:338）
      chara(target).kojo.肛门侍奉 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(`「唔咕……别按我的头……饶、饶了我吧……嗯！」`);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (chara(target).kojo.肛门侍奉 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「啊哈${heart(1)} 别害羞呀主人，连这里我也能伺候得让你直打哆嗦哦${heart(1)}」`,
        );
        await era.printAndWait(
          `「嗯哼，每一道褶皱都不会放过……看你缩成一团直抽气，爽得受不了了吧${heart(1)}」`,
        );
        await era.printAndWait(
          `「这才叫全能侍奉第一名嘛！啾啪、滋溜，再让我多舔一会儿吧${heart(1)}」`,
        );
        // CFLAG:338  = 5（变量语义：CFLAG 族，338）
        chara(target).kojo.肛门侍奉 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (chara(target).kojo.肛门侍奉 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.print(`「嗯……啾噜……哈啊，主人要是喜欢，我就多舔几下${heart(1)}」`);
        await era.print(`「放松点嘛，交给我保准让你更舒服♪」`);
        await era.print(`${target_name}试探着将湿软的舌尖探进了后庭深处……`);
        // CFLAG:338  = 4（变量语义：CFLAG 族，338）
        chara(target).kojo.肛门侍奉 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (chara(target).kojo.肛门侍奉 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嗯……啾噜……真是的，明明羞得要命，舌头怎么反倒越舔越停不下来了……」`,
        );
        // CFLAG:338  = 3（变量语义：CFLAG 族，338）
        chara(target).kojo.肛门侍奉 = 3;
      } else if (chara(target).kojo.肛门侍奉 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「呜……唔……啾……真受不了……」`);
        // CFLAG:338  = 2（变量语义：CFLAG 族，338）
        chara(target).kojo.肛门侍奉 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 40) {
    if (chara(target).kojo.打屁股 === 0 && allow_legacy_resist_first(target)) {
      await era.printAndWait(`「呀呜？！喂！你当我是小孩子吗，别随便打人屁股啊！」`);
      // CFLAG:TARGET:341  = 1（变量语义：CFLAG 族，TARGET:341）
      chara(target).kojo.打屁股 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (chara(target).kojo.打屁股 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈嗯！就这点巴掌印也想让我服软？反而把下面抽得越来越烫了呢……啊呀啊啊！」`,
        );
        await era.printAndWait(`每挨一记清脆的巴掌，${target_name}便仰起脖颈发出一声浪荡的娇吟……`);
        // CFLAG:TARGET:341  = 5（变量语义：CFLAG 族，TARGET:341）
        chara(target).kojo.打屁股 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (chara(target).kojo.打屁股 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啊嗯……呀嗯……主人，这点力气可不够，再多打我几下嘛♪」`);
        await era.printAndWait(`「谁让我就爱吃你这套惩罚呢……」`);
        await era.printAndWait(
          `${target_name}故意左右晃着泛红发烫的臀肉，主动挑衅着${player_name}……`,
        );
        // CFLAG:TARGET:341  = 4（变量语义：CFLAG 族，TARGET:341）
        chara(target).kojo.打屁股 = 4;
        return 0;
      } else if (
        era.get(`mark:${target}:0`) === 3 &&
        era.get(`mark:${target}:2`) === 3 &&
        (chara(target).kojo.打屁股 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔嗯……才、才不痛……呀嗯！怎么越打越发麻了……！」`);
        // CFLAG:TARGET:341  = 3（变量语义：CFLAG 族，TARGET:341）
        chara(target).kojo.打屁股 = 3;
        return 0;
      } else if (chara(target).kojo.打屁股 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「痛死了！都说别打了，你这混蛋手劲怎么这么大！」`);
        // CFLAG:TARGET:341  = 2（变量语义：CFLAG 族，TARGET:341）
        chara(target).kojo.打屁股 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 41) {
    if (chara(target).kojo.鞭 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(`「啊！停手……别拿鞭子抽我……咿咕！」`);
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「哈啊……想拿鞭子教训我这个狂妄的变态？来呀，尽管抽下来试试……啊嗯！」`,
        );
        await era.printAndWait(
          `「哼哼，不过先说好，这点鞭子可治不好我的坏毛病，只会越抽越兴奋哦${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「呀啊！主人，拿鞭子抽也太狠了吧，会留印子的啦！」`);
      } else {
        await era.printAndWait(`「哼，区区一条皮鞭就想吓倒${sc()}？尽管放马过来……唔！」`);
      }
      // CFLAG:TARGET:342  = 1（变量语义：CFLAG 族，TARGET:342）
      chara(target).kojo.鞭 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(`「啧……居然沦落到被你拿鞭子抽……咿咕！」`);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (chara(target).kojo.鞭 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「啊哈${heart(1)} 抽得真狠……火辣辣地痛，可下面却跟着咕啾咕啾直流水呢${heart(1)}」`,
        );
        await era.printAndWait(
          `「别留手呀！看是你的鞭子先抽累，还是我先爽晕过去${heart(1)}」`,
        );
        await era.printAndWait(
          `鞭梢一次次落向${target_name}的肌肤，她的秘裂却随之不断渗出晶亮的爱液……`,
        );
        // CFLAG:TARGET:342  = 9（变量语义：CFLAG 族，TARGET:342）
        chara(target).kojo.鞭 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (chara(target).kojo.鞭 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呀哈……呼啊${heart(1)} 抽得肉皮发烫，偏偏痛过之后酥得要命，还想要……」`,
        );
        await era.printAndWait(`「啊嗯……再来一下……咿啊！」`);
        await era.printAndWait(`每挨一鞭，${target_name}便发出一声痛楚与欢愉交织的叫喊……`);
        // CFLAG:TARGET:342  = 8（变量语义：CFLAG 族，TARGET:342）
        chara(target).kojo.鞭 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.鞭 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呀啊！喂、下手太重了吧……痛、真的好痛啊！」`);
        // CFLAG:TARGET:342  = 7（变量语义：CFLAG 族，TARGET:342）
        chara(target).kojo.鞭 = 7;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (chara(target).kojo.鞭 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜啊……嗯！主人，别停，我撑得住，再多抽我几下……」`);
        await era.printAndWait(`「又痛又发麻……被主人这样管教，居然莫名其妙挺带劲的♪」`);
        // CFLAG:TARGET:342  = 6（变量语义：CFLAG 族，TARGET:342）
        chara(target).kojo.鞭 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (chara(target).kojo.鞭 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔嗯……明明抽得火辣辣地痛，怎么心里反倒跟着发痒呢……」`);
        // CFLAG:TARGET:342  = 5（变量语义：CFLAG 族，TARGET:342）
        chara(target).kojo.鞭 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.鞭 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「啊……主人，我都已经乖乖听话不反抗了，就别拿鞭子抽我了嘛……」`,
        );
        // CFLAG:TARGET:342  = 4（变量语义：CFLAG 族，TARGET:342）
        chara(target).kojo.鞭 = 4;
      } else if (
        era.get(`abl:${target}:21`) >= 3 &&
        (chara(target).kojo.鞭 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哈嗯……可恶，明明最讨厌挨打的，身子怎么反倒热起来了……」`);
        // CFLAG:TARGET:342  = 3（变量语义：CFLAG 族，TARGET:342）
        chara(target).kojo.鞭 = 3;
      } else if (chara(target).kojo.骑乘位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔啊！这点痛……我才不会求饶……咕！」`);
        // CFLAG:TARGET:342  = 2（变量语义：CFLAG 族，TARGET:342）
        chara(target).kojo.鞭 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 42) {
    if (chara(target).kojo.针 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「啊……喂、真拿针扎下来呀？嘶……不行，刺得太深了……啊啊！」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「等、等等！拿银针出来是开玩笑的吧……呀啊！真扎啊！」`);
      } else {
        await era.printAndWait(`「咿咕！疯子！别拿那种尖玩意儿往我肉里扎！停手！」`);
      }
      // CFLAG:TARGET:343  = 1（变量语义：CFLAG 族，TARGET:343）
      chara(target).kojo.针 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (chara(target).kojo.针 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「啊哈……再多扎几针也无所谓，把我当针插玩个痛快吧……呜哦${heart(1)}」`,
        );
        await era.printAndWait(`每当银针刺入肌肤，${target_name}便仰起脸发出一声近乎狂喜的喘息……`);
        // CFLAG:TARGET:343  = 9（变量语义：CFLAG 族，TARGET:343）
        chara(target).kojo.针 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (chara(target).kojo.针 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嘶……啊！针尖扎进肉里又痛又烫，怎么顺着血管一路发麻起来了……怪、怪上头的……」`,
        );
        await era.printAndWait(`${target_name}对这股出乎意料的酥麻刺痛显得既惊奇又手足无措……`);
        // CFLAG:TARGET:343  = 8（变量语义：CFLAG 族，TARGET:343）
        chara(target).kojo.针 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.针 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呼嗯……轻、轻点扎呀！真要扎透了……啊、不行了！」`,
        );
        // CFLAG:TARGET:343  = 7（变量语义：CFLAG 族，TARGET:343）
        chara(target).kojo.针 = 7;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (chara(target).kojo.针 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「嘶……哈啊！我撑得住，主人尽管继续扎下来吧……嗯♪」`);
        await era.printAndWait(`「这点疼算什么，只要是主人的要求，再来几针都没问题♪」`);
        // CFLAG:TARGET:343  = 6（变量语义：CFLAG 族，TARGET:343）
        chara(target).kojo.针 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (chara(target).kojo.针 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啊……只要主人慢慢扎，我还是能扛住的……♪」`);
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呼嗯……针尖一捻，浑身都麻得受不了了……」`);
        // CFLAG:TARGET:343  = 5（变量语义：CFLAG 族，TARGET:343）
        chara(target).kojo.针 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.针 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「我都说不会反抗了……绝对乖乖听话，太痛了快拔出去吧！」`,
        );
        // CFLAG:TARGET:343  = 4（变量语义：CFLAG 族，TARGET:343）
        chara(target).kojo.针 = 4;
      } else if (
        era.get(`abl:${target}:21`) >= 3 &&
        (chara(target).kojo.针 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哈咕……扎进去了……明明该痛得叫出来的，怎么反倒发痒……嗯！」`);
        // CFLAG:TARGET:343  = 3（变量语义：CFLAG 族，TARGET:343）
        chara(target).kojo.针 = 3;
      } else if (chara(target).kojo.针 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「痛！好痛……受不了了，快停手吧……」`);
        // CFLAG:TARGET:343  = 2（变量语义：CFLAG 族，TARGET:343）
        chara(target).kojo.针 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 43 && era.get(`tequip:${target}:43`)) {
    if (chara(target).kojo.眼罩 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「啊哈，蒙上眼睛玩盲猜呀？正合我意，尽管放马过来，看我猜不猜得中你的花招${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「喂、主人……蒙住眼睛什么都看不见，心里怪没底的，你可别走远了啊……」`);
      } else {
        await era.printAndWait(`「哼，蒙个眼睛就想吓唬我？这点小把戏，我连眉头都不会皱一下！」`);
      }
      // CFLAG:TARGET:344  = 1（变量语义：CFLAG 族，TARGET:344）
      chara(target).kojo.眼罩 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (chara(target).kojo.眼罩 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊，眼前一黑，浑身上下反而敏感到发烫……来呀，趁我看不见尽管使出最过分的招数吧${heart(1)}」`,
        );
        // CFLAG:TARGET:344  = 9（变量语义：CFLAG 族，TARGET:344）
        chara(target).kojo.眼罩 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (chara(target).kojo.眼罩 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('gaze', target, 0.15)}「哼哼，看不见你在哪儿动手，光听脚步声就让人心痒难耐呢……快点碰我呀${heart(1)}」`,
        );
        // CFLAG:TARGET:344  = 8（变量语义：CFLAG 族，TARGET:344）
        chara(target).kojo.眼罩 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.眼罩 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哟，又把眼罩戴上啦？打算趁我看不见做点什么坏事呀，我可拭目以待哦${heart(1)}」`,
        );
        // CFLAG:TARGET:344  = 7（变量语义：CFLAG 族，TARGET:344）
        chara(target).kojo.眼罩 = 7;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (chara(target).kojo.眼罩 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「虽然眼前漆黑一片，可只要知道主人在身边，心跳反倒越来越快了……尽管欺负我吧♪」`);
        // CFLAG:TARGET:344  = 6（变量语义：CFLAG 族，TARGET:344）
        chara(target).kojo.眼罩 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (chara(target).kojo.眼罩 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人，戴着眼罩什么都看不清，你靠过来的时候记得出个声呀……呼啊，怎么有点紧张起来了……」`);
        // CFLAG:TARGET:344  = 5（变量语义：CFLAG 族，TARGET:344）
        chara(target).kojo.眼罩 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.眼罩 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主、主人……看不到你的脸还是有点不安，别丢下我不管哦……」`);
        // CFLAG:TARGET:344  = 4（变量语义：CFLAG 族，TARGET:344）
        chara(target).kojo.眼罩 = 4;
      } else if (
        era.get(`abl:${target}:21`) >= 3 &&
        (chara(target).kojo.眼罩 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呼呜……看不见反倒让人耳朵直发烫，心跳咚咚响个不停……」`);
        // CFLAG:TARGET:344  = 3（变量语义：CFLAG 族，TARGET:344）
        chara(target).kojo.眼罩 = 3;
      } else if (chara(target).kojo.眼罩 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「啧，漆黑一片有什么好怕的……喂，你不许搞偷袭啊！」`);
        // CFLAG:TARGET:344  = 2（变量语义：CFLAG 族，TARGET:344）
        chara(target).kojo.眼罩 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 43 &&
    ((era.get(`tequip:${target}:43`) || 0) === 0)
  ) {
    if (era_flag.assi > 0 && era_flag.assiplay) {
      await era.print('');
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (chara(target).kojo.眼罩着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「啊哈${heart(1)} 总算肯摘下来啦？是不是迫不及待想看我这副发浪的脸了？」`);
      // CFLAG:380  = 3（变量语义：CFLAG 族，380）
      chara(target).kojo.眼罩着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (chara(target).kojo.眼罩着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呼……总算又能看清主人的脸了，还是面对面最踏实♪」`);
      // CFLAG:380  = 2（变量语义：CFLAG 族，380）
      chara(target).kojo.眼罩着脱 = 2;
    } else if (chara(target).kojo.眼罩着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「哼，我早就说了吧，区区眼罩我才不会怕呢！」`);
      // CFLAG:380  = 1（变量语义：CFLAG 族，380）
      chara(target).kojo.眼罩着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 44 && era.get(`tequip:${target}:44`)) {
    if (chara(target).kojo.绳子 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「啊哈，拿麻绳捆人呀？要绑就绑得好看点，把${sc()}的身段全勒出来才带劲呢${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「唔……勒得比想象中还紧呢，动弹不得的感觉怪让人心慌的……哼哼」`);
      } else {
        await era.printAndWait(`「切，拿几根破绳子捆住我算什么本事？${sc()}才不会服软……唔！」`);
      }
      // CFLAG:TARGET:345  = 1（变量语义：CFLAG 族，TARGET:345）
      chara(target).kojo.绳子 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (chara(target).kojo.绳子 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「啊哈！捆得越紧越带劲，绳结勒进肉里的滋味简直爽翻了${heart(1)}」`,
        );
        await era.printAndWait(
          `${maybe_opener('gaze', target, 0.15)}「反正手脚都被你绑死了，接下来打算怎么折腾我呀？尽管放马过来吧${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}被麻绳五花大绑，胸口剧烈起伏，反倒兴奋地喘起粗气……`,
        );
        // CFLAG:TARGET:345  = 9（变量语义：CFLAG 族，TARGET:345）
        chara(target).kojo.绳子 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (chara(target).kojo.绳子 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「啊嗯……麻绳勒得浑身发麻，居然连下面都自己湿透了${heart(1)} 真拿这副身子没办法${heart(1)}」`,
        );
        await era.printAndWait(
          `麻绳紧紧嵌进${target_name}的肌肤，她仰着脖颈吐出一口灼热的喘息……`,
        );
        // CFLAG:TARGET:345  = 8（变量语义：CFLAG 族，TARGET:345）
        chara(target).kojo.绳子 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.绳子 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……麻绳勒得肉皮生疼，可一想到动弹不得，心里反倒痒痒的……」`);
        // CFLAG:TARGET:345  = 7（变量语义：CFLAG 族，TARGET:345）
        chara(target).kojo.绳子 = 7;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (chara(target).kojo.绳子 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哈啊……绳子越勒越紧，浑身发麻得快站不住了……主人再拉紧一点也没关系哦……」`);
        // CFLAG:TARGET:345  = 6（变量语义：CFLAG 族，TARGET:345）
        chara(target).kojo.绳子 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (chara(target).kojo.绳子 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啊嗯……粗糙的绳子磨着皮肤，酥酥麻麻的怪让人脸红呢♪」`);
        // CFLAG:TARGET:345  = 5（变量语义：CFLAG 族，TARGET:345）
        chara(target).kojo.绳子 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.绳子 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「真是的，就算不用绳子捆着，${sc()}也不会从主人身边逃跑呀……」`);
        // CFLAG:TARGET:345  = 4（变量语义：CFLAG 族，TARGET:345）
        chara(target).kojo.绳子 = 4;
      } else if (
        era.get(`abl:${target}:21`) >= 3 &&
        (chara(target).kojo.绳子 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「可恶，明明只是被绳子捆住了，心跳怎么加速得这么厉害……」`);
        // CFLAG:TARGET:345  = 3（变量语义：CFLAG 族，TARGET:345）
        chara(target).kojo.绳子 = 3;
      } else if (chara(target).kojo.绳子 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……绑这么死干嘛，勒得手腕都发红了！」`);
        // CFLAG:TARGET:345  = 2（变量语义：CFLAG 族，TARGET:345）
        chara(target).kojo.绳子 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 44 &&
    ((era.get(`tequip:${target}:44`) || 0) === 0)
  ) {
    if (era_flag.assi > 0 && era_flag.assiplay) {
      await era.print('');
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (chara(target).kojo.绳子着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「哈啊……这就松绑啦？我还意犹未尽呢，身上的绳印看着挺色情吧${heart(1)}」`);
      // CFLAG:385  = 3（变量语义：CFLAG 族，385）
      chara(target).kojo.绳子着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (chara(target).kojo.绳子着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呼……手腕总算能活动了，不过被主人紧紧束缚着的感觉也不坏呢♪」`);
      // CFLAG:385  = 2（变量语义：CFLAG 族，385）
      chara(target).kojo.绳子着脱 = 2;
    } else if (chara(target).kojo.绳子着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「哈……哈……手腕都勒出红印了，你等着瞧！」`);
      // CFLAG:385  = 1（变量语义：CFLAG 族，385）
      chara(target).kojo.绳子着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 45 && era.get(`tequip:${target}:45`)) {
    if (chara(target).kojo.口塞 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「唔嗯……嗯哼……咕唔${heart(1)}」${target_name}含着球塞弯起眼角，舌尖抵着胶球顶了顶，冲你递来挑衅般的眼神。`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「呜嗯……呼唔……嗯……」${target_name}乖乖张嘴咬住口塞，两颊涨得微红，抬眼望向你确认松紧。`);
      } else {
        await era.printAndWait(`「呜唔！唔咕……呼、呼！」${target_name}被撑开牙关勒紧皮带，气急败坏地鼓着腮帮子瞪圆了眼。`);
      }
      // CFLAG:TARGET:346  = 1（变量语义：CFLAG 族，TARGET:346）
      chara(target).kojo.口塞 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (chara(target).kojo.口塞 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「嗯咕……哈呜……唔嗯嗯${heart(1)}」${target_name}主动把下颌凑过来咬紧口塞，喉间滚出兴奋的闷哼，涎水顺着嘴角挂成银线。`);
        // CFLAG:TARGET:346  = 9（变量语义：CFLAG 族，TARGET:346）
        chara(target).kojo.口塞 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (chara(target).kojo.口塞 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呜嗯……呼哈……嗯唔${heart(1)}」${target_name}鼻息灼热，一边用舌面来回舔舐球塞，一边扬起下巴示意皮带还能再扣紧一格。`);
        // CFLAG:TARGET:346  = 8（变量语义：CFLAG 族，TARGET:346）
        chara(target).kojo.口塞 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.口塞 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔哼……嗯咕……呜啊${heart(1)}」${target_name}含着球塞从鼻腔里哼出得意又含糊的笑音，眼波直勾勾地挑逗着你。`);
        // CFLAG:TARGET:346  = 7（变量语义：CFLAG 族，TARGET:346）
        chara(target).kojo.口塞 = 7;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (chara(target).kojo.口塞 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呼嗯……呜嗯……嗯啊……」${target_name}温顺地任由皮带扣在脑后，眼尾泛起潮红，嗓子里漏出甘之如饴的轻哼。`);
        // CFLAG:TARGET:346  = 6（变量语义：CFLAG 族，TARGET:346）
        chara(target).kojo.口塞 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (chara(target).kojo.口塞 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜咕……嗯……呼呜……」${target_name}腮帮子被撑得发酸，却仍强忍着不偏开脸，只用湿润的眸子紧盯着你。`);
        // CFLAG:TARGET:346  = 5（变量语义：CFLAG 族，TARGET:346）
        chara(target).kojo.口塞 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.口塞 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「嗯呜……呜……呼……」${target_name}有些别扭地抿紧被撑开的唇角，闷闷哼了两声，耳根悄悄红透。`);
        // CFLAG:TARGET:346  = 4（变量语义：CFLAG 族，TARGET:346）
        chara(target).kojo.口塞 = 4;
      } else if (
        era.get(`abl:${target}:21`) >= 3 &&
        (chara(target).kojo.口塞 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔咕……呼嗯……呜……」${target_name}本想拧着眉抗拒，喘息却越发急促，嘴角控制不住地溢出一缕清亮口水。`);
        // CFLAG:TARGET:346  = 3（变量语义：CFLAG 族，TARGET:346）
        chara(target).kojo.口塞 = 3;
      } else if (chara(target).kojo.口塞 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「呜呜！唔咕……呼！」${target_name}死死咬着橡胶球，使劲晃着脑袋想把皮带甩开，喉间挤出不甘的闷吼。`);
        // CFLAG:TARGET:346  = 2（变量语义：CFLAG 族，TARGET:346）
        chara(target).kojo.口塞 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 45 &&
    ((era.get(`tequip:${target}:45`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (chara(target).kojo.口塞着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「噗哈……哈啊……口水拉丝的样子是不是很色呀？下回塞更久我也撑得住哦${heart(1)}」`);
      // CFLAG:386  = 3（变量语义：CFLAG 族，386）
      chara(target).kojo.口塞着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (chara(target).kojo.口塞着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「噗哈……哈、哈……下巴都酸了啦，主人快替我揉揉嘛……」`);
      // CFLAG:386  = 2（变量语义：CFLAG 族，386）
      chara(target).kojo.口塞着脱 = 2;
    } else if (chara(target).kojo.口塞着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「咳咳、噗哈！……堵住我的嘴算什么好汉，有本事堂堂正正听我骂完！」`);
      // CFLAG:386  = 1（变量语义：CFLAG 族，386）
      chara(target).kojo.口塞着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 46 && era.get(`tequip:${target}:46`)) {
    if (chara(target).kojo.灌肠肛塞 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「哈啊……冰凉的液体灌进去，肚子里反倒越涨越烫呢……哼，这点程度我忍得住！」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「唔……肚子里咕噜咕噜直翻腾，又胀又怪异……主人，这回饶了我吧……」`);
      } else {
        await era.printAndWait(`「呜啊！往后面灌这种东西太下作了……肚子里好难受，快把塞子拔掉啊！」`);
      }
      // CFLAG:TARGET:347  = 1（变量语义：CFLAG 族，TARGET:347）
      chara(target).kojo.灌肠肛塞 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (chara(target).kojo.灌肠肛塞 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「啊哈${heart(1)} 再多灌一点进来呀，肚子鼓得热烘烘的，憋胀感简直让人发狂${heart(1)}」`,
        );
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「放心，我可是忍耐力第一名，一定会死死憋到极限，再一口气畅快泄给你看${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}主动高高翘起臀部，满脸期待地催促${player_name}注入更多灌肠液……`,
        );
        // CFLAG:347  = 7（变量语义：CFLAG 族，347）
        chara(target).kojo.灌肠肛塞 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.灌肠肛塞 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜啊……不行了、嘴硬不起来了……肚子里烧得快炸开了，求你快放我出来……」`,
        );
        await era.printAndWait(`${target_name}捂着鼓胀的小腹痛苦呻吟，眼泪止不住地往下掉……`);
        // CFLAG:347  = 6（变量语义：CFLAG 族，347）
        chara(target).kojo.灌肠肛塞 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (chara(target).kojo.灌肠肛塞 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呼啊……主人，再多灌一点让肚子鼓得圆圆的也没关系哦♪」`);
        await era.printAndWait(`「嘿嘿，摸上去鼓鼓囊囊的，活像怀了主人的孩子一样呢……」`);
        // CFLAG:347  = 5（变量语义：CFLAG 族，347）
        chara(target).kojo.灌肠肛塞 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.灌肠肛塞 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「咿嗯……我能忍住！在主人开口允许之前，一滴都不会漏出来的……♪」`,
        );
        // CFLAG:347  = 4（变量语义：CFLAG 族，347）
        chara(target).kojo.灌肠肛塞 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (chara(target).kojo.灌肠肛塞 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……肚子涨得难受死了，可后面又热又麻，怎么夹杂着一股怪异的快感……♪」`,
        );
        // CFLAG:347  = 3（变量语义：CFLAG 族，347）
        chara(target).kojo.灌肠肛塞 = 3;
      } else if (chara(target).kojo.灌肠肛塞 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不行了……饶了我吧，真的憋不住了！」`);
        // CFLAG:347  = 2（变量语义：CFLAG 族，347）
        chara(target).kojo.灌肠肛塞 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 55) {
    if (chara(target).kojo.放置PLAY === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(`${target_name}狐疑地朝这边投来探询的目光……`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「喂、主人？怎么突然不理我了呀……？」`);
        await era.printAndWait(`${target_name}满眼期盼地望着你，明显不甘心被冷落……`);
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「哈哈，怎么，累了想中场休息呀？我可还没玩够呢……」`);
        await era.printAndWait(`${target_name}嘴上逞强，心里却空落落的……`);
      } else {
        await era.printAndWait(`「喂，把我晾在一边算怎么回事？别小看人啊！」`);
        await era.printAndWait(`${target_name}不服气地扬起下巴，朝这边投来审视的目光……`);
      }
      await era.print('');

      if (era.get(`tequip:${target}:11`)) {
        await era.printAndWait(
          `蠕虫钻在${target_name}的秘裂里不断扭动，毫不留情地搅弄着花穴深处。`,
        );
      }

      if (era.get(`tequip:${target}:13`)) {
        await era.printAndWait(
          `蠕虫盘踞在${target_name}的后庭里肆意蠕动，持续蹂躏着敏感的肠壁。`,
        );
      }

      if (era.get(`tequip:${target}:19`)) {
        await era.printAndWait(
          `一串肛门拉珠嵌在${target_name}的后庭里，沉甸甸地往外拉扯着穴口。`,
        );
      }

      if (era.get(`tequip:${target}:14`)) {
        await era.printAndWait(
          `电动阴蒂夹死死咬住${target_name}的阴蒂，嗡嗡震动着送去源源不断的刺激。`,
        );
      }

      if (era.get(`tequip:${target}:15`)) {
        await era.printAndWait(
          `乳头夹牢牢夹着${target_name}的乳尖剧烈震颤，一刻不停地折磨着胸口。`,
        );
      }

      if (era.get(`tequip:${target}:16`)) {
        await era.print(`榨乳器紧扣在${target_name}的胸前，正有规律地抽吸榨取着乳汁。`);
      }

      if (era.get(`tequip:${target}:17`)) {
        await era.printAndWait(
          `飞机杯套在${target_name}的肉棒上不停套弄，即便逼近射精也丝毫没有松开的意思。`,
        );
      }

      if (era.get(`tequip:${target}:43`)) {
        await era.printAndWait(`${target_name}双眼被眼罩遮得严严实实。`);
      }

      if (era.get(`tequip:${target}:44`)) {
        await era.printAndWait(`${target_name}浑身缠满麻绳，被牢牢束缚在原地。`);
      }

      if (era.get(`tequip:${target}:46`)) {
        await era.printAndWait(
          `灌肠液在${target_name}腹中咕噜作响，只等肛塞一拔便会倾泻而出。`,
        );
      }

      if (era.get(`tequip:${target}:49`)) {
        await era.printAndWait(
          `电极深埋在${target_name}的后庭中，每过一阵微弱电流，括约肌便随之抽搐痉挛。`,
        );
      }

      if (era.get(`tequip:${target}:53`)) {
        await era.printAndWait(
          `而${target_name}这副模样，正一五一十地被水晶球完整录了下来……`,
        );
      }
      // CFLAG:356  = 1（变量语义：CFLAG 族，356）
      chara(target).kojo.放置PLAY = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(`${target_name}按捺不住好奇，时不时偷瞄这边一眼……`);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`palam:${target}:5`) >= PALAMLV[3] &&
        (chara(target).kojo.放置PLAY <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「喂、快点过来嘛！把我晾着干嘛，人家想做更色情的事了啦！」`);
        await era.printAndWait(`实在憋不住的${target_name}主动蹭到你身旁，眼巴巴地贴了上来……`);
        // CFLAG:356  = 6（变量语义：CFLAG 族，356）
        chara(target).kojo.放置PLAY = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.放置PLAY <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「切，${sc()}的体力可好着呢，根本不需要休息好不好……」`);
        await era.printAndWait(`${target_name}嘴上嘟囔，心里却觉得空荡荡的……`);
        // CFLAG:356  = 5（变量语义：CFLAG 族，356）
        chara(target).kojo.放置PLAY = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`palam:${target}:5`) >= PALAMLV[3] &&
        (chara(target).kojo.放置PLAY <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人……晾我晾得也差不多了吧，快过来理理我嘛……」`);
        await era.printAndWait(`${target_name}坐立难安，两条修长的腿忍不住来回摩挲……`);
        // CFLAG:356  = 4（变量语义：CFLAG 族，356）
        chara(target).kojo.放置PLAY = 4;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.放置PLAY <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「那、那个，主人……？」`);
        await era.printAndWait(`${target_name}满脸殷切，目光黏在你身上怎么也移不开……`);
        // CFLAG:356  = 3（变量语义：CFLAG 族，356）
        chara(target).kojo.放置PLAY = 3;
      } else if (chara(target).kojo.放置PLAY <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「喂，为什么连看都不看我一眼……」`);
        await era.printAndWait(`${target_name}颇觉受了冷落，不甘心地朝这边探过头来……`);
        // CFLAG:356  = 2（变量语义：CFLAG 族，356）
        chara(target).kojo.放置PLAY = 2;
      }
      await era.print('');

      if (era.get(`tequip:${target}:11`)) {
        await era.printAndWait(
          `蠕虫钻在${target_name}的秘裂里不断扭动，毫不留情地搅弄着花穴深处。`,
        );
      }

      if (era.get(`tequip:${target}:13`)) {
        await era.printAndWait(
          `蠕虫盘踞在${target_name}的后庭里肆意蠕动，持续蹂躏着敏感的肠壁。`,
        );
      }

      if (era.get(`tequip:${target}:19`)) {
        await era.printAndWait(
          `一串肛门拉珠嵌在${target_name}的后庭里，沉甸甸地往外拉扯着穴口。`,
        );
      }

      if (era.get(`tequip:${target}:14`)) {
        await era.printAndWait(
          `电动阴蒂夹死死咬住${target_name}的阴蒂，嗡嗡震动着送去源源不断的刺激。`,
        );
      }

      if (era.get(`tequip:${target}:15`)) {
        await era.printAndWait(
          `乳头夹牢牢夹着${target_name}的乳尖剧烈震颤，一刻不停地折磨着胸口。`,
        );
      }

      if (era.get(`tequip:${target}:16`)) {
        await era.print(`榨乳器紧扣在${target_name}的胸前，正有规律地抽吸榨取着乳汁。`);
      }

      if (era.get(`tequip:${target}:17`)) {
        await era.printAndWait(
          `飞机杯套在${target_name}的肉棒上不停套弄，即便逼近射精也丝毫没有松开的意思。`,
        );
      }

      if (era.get(`tequip:${target}:43`)) {
        await era.printAndWait(`${target_name}双眼被眼罩遮得严严实实。`);
      }

      if (era.get(`tequip:${target}:44`)) {
        await era.printAndWait(`${target_name}浑身缠满麻绳，被牢牢束缚在原地。`);
      }

      if (era.get(`tequip:${target}:46`)) {
        await era.printAndWait(
          `灌肠液在${target_name}腹中咕噜作响，只等肛塞一拔便会倾泻而出。`,
        );
      }

      if (era.get(`tequip:${target}:49`)) {
        await era.printAndWait(
          `电极深埋在${target_name}的后庭中，每过一阵微弱电流，括约肌便随之抽搐痉挛。`,
        );
      }

      if (era.get(`tequip:${target}:53`)) {
        await era.printAndWait(
          `而${target_name}这副模样，正一五一十地被水晶球完整录了下来……`,
        );
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 56) {
    if (chara(target).kojo.交谈 === 0) {
      if (era.get(`tequip:${target}:53`) === 1) {
        if (era_flag.assi > 0 && era_flag.assiplay) {
          await era.printAndWait(`${assi_name}催促${target_name}对着水晶球做个自我介绍。`);
        } else {
          await era.print(`${master_name}催促${target_name}对着水晶球做个自我介绍。`);
          if (
            rand_n(3) === 0 &&
            (era.get(`talent:${target}:89`) || era.get(`abl:${target}:17`) >= 5)
          ) {
            // 同一行输出：无后缀 PRINTFORM + SIF 的 PRINTFORM
            // + 收行的 PRINTFORML（#622）。SIF 条件提到语句外当条件、文本留在语句里
            const masturbation = era.get(`abl:${target}:31`) >= 3;
            await era.print(
              `于是${target_name}将自己的本名、至今为止的性体验` +
                (masturbation ? `以及自慰时幻想的露骨画面` : '') +
                `滔滔不绝地抖落了出来……`,
            );
            await era.print(
              `光是想象这枚水晶球在故乡公开放映的场面，${target_name}的腿间便已悄悄湿透……`,
            );
            // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
            game.kojo.录像内容 |= 2;
          } else if (era.get(`talent:${target}:76`) === 1) {
            await era.print(
              `${target_name}迎着水晶球，一边扭腰承欢一边兴致勃勃地做起下流的自我介绍。`,
            );
            await era.printAndWait(
              `「哈啊，大家好呀，${sc()}就是大名鼎鼎的前勇者${target_name}${heart(1)}」`,
            );
            await era.printAndWait(
              `「当初自负逞强，结果栽在魔物手里被抓进了魔王城……」`,
            );
            await era.printAndWait(
              `「然后嘛，就被魔王大人调教得彻彻底底，爽到再也不想回去了${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}像水蛇般扭动腰肢，大大方方地朝水晶球敞开双腿……`,
            );
            await era.printAndWait(
              `「瞧好了，${sc()}这副身子从头到脚，早就没有哪一寸是魔王大人没开发过的${heart(1)}」`,
            );
            await era.printAndWait(
              `「现在我最迷恋被魔王大人狠狠欺负、肆意贯穿的滋味……快睁大眼睛看清楚吧${heart(1)}」`,
            );
            await era.printAndWait(
              `${maybe_opener('breath', target, 0.15)}「要是能让你们见识到${sc()}现在有多快活，我可太得意啦${heart(3)}」`,
            );
            // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
            game.kojo.录像内容 |= 2;
          } else if (era.get(`talent:${target}:85`) === 1) {
            await era.printAndWait(
              `${target_name}红着脸扭动身子，兴头上来竟浑然忘了水晶球已经开始录制……`,
            );
            await era.printAndWait(
              `「真是的，要让我当众告白也太让人害羞了吧……」`,
            );
            await era.printAndWait(
              `「外头把魔王大人传得那么可怕，其实私底下对我可温柔体贴了${heart(1)}」`,
            );
            await era.printAndWait(
              `「每次替大人做各种侍奉的时候……呀啊，怎么光回想一下下面就已经湿了呀${heart(1)}」`,
            );
            await era.printAndWait(
              `「诶？！刚才那些全录进去了？喂、犯规啦，快把水晶球关掉呀！」`,
            );
            // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
            game.kojo.录像内容 |= 2;
          } else if (
            era.get(`palam:${target}:5`) >= PALAMLV[4] &&
            (era.get(`talent:${target}:76`) || era.get(`abl:${target}:11`) >= 5)
          ) {
            await era.print(`${target_name}对着水晶球吐出一连串露骨的骚话。`);
            // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
            game.kojo.录像内容 |= 2;
          } else if (
            era.get(`abl:${target}:10`) >= 3 ||
            era.get(`abl:${target}:11`) >= 4 ||
            era.get(`abl:${target}:17`) >= 2
          ) {
            await era.print(`${target_name}对着水晶球报出了自己的名号。`);
            // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
            game.kojo.录像内容 |= 2;
          } else {
            await era.printAndWait(
              `原本紧闭着嘴的${target_name}一听水晶球要送回故乡，脸色当场刷地发青。`,
            );
            await era.printAndWait(`「什、什么？！要把这东西寄回我老家？！」`);
            await era.printAndWait(
              `「别开这种恶劣的玩笑！唯独这件事绝不行……饶了我吧！」`,
            );
          }
        }
      } else {
        if (era_flag.assi > 0 && era_flag.assiplay) {
          await era.printAndWait(`${target_name}被${assi_name}搭着话，有一句没一句地应着……`);
        } else {
          // 无后缀 PRINTFORM 前缀（%SAVESTR:PLAYER%），与 IF 链首支的收行
          // 同属一行（#622）。各支自带收行，前缀在分支外取值；首支那句把整行写在
          // 一起（拼接基准的槽位序要含 %SAVESTR:PLAYER%）
          const chat_prefix = `一边和${player_name}`;
          // 快感装备（11/13/14/15/16/17 任一）→「快乐的」、痛苦装备（44/49）
          const equip_pleasure =
            era.get(`tequip:${target}:11`) ||
            era.get(`tequip:${target}:13`) ||
            era.get(`tequip:${target}:14`) ||
            era.get(`tequip:${target}:15`) ||
            era.get(`tequip:${target}:16`) ||
            era.get(`tequip:${target}:17`);
          const equip_pain =
            era.get(`tequip:${target}:44`) || era.get(`tequip:${target}:49`);
          if (
            era.get(`palam:${target}:5`) >= PALAMLV[4] &&
            (era.get(`talent:${target}:85`) ||
              era.get(`abl:${target}:10`) >= 5) &&
            game.event.插着不拔
          ) {
            await era.print(
              `一边和${player_name}说着黏人的情话，${target_name}一边放肆地扭动腰肢。`,
            );
          } else if (
            era.get(`palam:${target}:5`) >= PALAMLV[4] &&
            (era.get(`talent:${target}:76`) ||
              era.get(`abl:${target}:11`) >= 5) &&
            game.event.插着不拔
          ) {
            await era.print(
              chat_prefix + `互飙露骨的骚话，${target_name}一边把腰扭得更加起劲。`,
            );
          } else if (
            (era.get(`palam:${target}:4`) >= PALAMLV[4] ||
              era.get(`abl:${target}:10`) >= 5 ||
              era.get(`talent:${target}:85`) ||
              era.get(`talent:${target}:76`)) &&
            era.get(`palam:${target}:5`) >= PALAMLV[4]
          ) {
            // 同一行输出：无后缀 PRINTFORM + IF/ELSEIF 的
            // PRINT（互斥两支）+ 收行的 PRINTFORML（#622）
            await era.print(
              chat_prefix +
                `搭话，${target_name}一边漏出` +
                (equip_pleasure ? `快活的` : equip_pain ? `吃痛的` : '') +
                `喘息，一边硬撑着回应${player_name}。`,
            );
          } else if (era.get(`talent:${target}:76`) === 1) {
            await era.print(
              chat_prefix +
                `闲聊，${target_name}一边扬着下巴主动贴了过来，眼角带着挑衅的笑意。`,
            );
            await era.printAndWait(`「哈啊，光干巴巴地聊天多没劲，来点带颜色的话题嘛？」`);
          } else if (
            era.get(`palam:${target}:4`) >= PALAMLV[4] ||
            era.get(`talent:${target}:85`) ||
            era.get(`abl:${target}:10`) >= 5
          ) {
            await era.print(
              chat_prefix +
                `聊着天，${target_name}难得卸下防备，语气松快了不少。`,
            );
            await era.printAndWait(`「像这样心平气和地聊几句，好像还是被抓进来后的头一回呢……」`);
          } else if (
            era.get(`palam:${target}:4`) >= PALAMLV[2] ||
            era.get(`abl:${target}:10`) >= 3
          ) {
            await era.print(
              chat_prefix + `说着话，${target_name}嘴上老实应承，神情却还带着点拘谨。`,
            );
            await era.printAndWait(`「是、是，我听明白了……」`);
          } else {
            await era.print(
              chat_prefix + `对上话，${target_name}只是抱起胳膊闷头听着，神情紧绷……`,
            );
          }
        }
      }
      // CFLAG:357  = 1（变量语义：CFLAG 族，357）
      chara(target).kojo.交谈 = 1;
      return 0;
    } else {
      if (era.get(`tequip:${target}:53`) === 1) {
        if (era_flag.assi > 0 && era_flag.assiplay) {
          await era.printAndWait(`${assi_name}让${target_name}对着水晶球再报一次名号……`);
        } else {
          await era.print(`${master_name}催促${target_name}对着水晶球做个自我介绍。`);
          if (
            era.get(`palam:${target}:5`) >= PALAMLV[4] &&
            (era.get(`talent:${target}:85`) ||
              era.get(`abl:${target}:10`) >= 5) &&
            game.event.插着不拔
          ) {
            await era.print(
              `${target_name}一边扭动腰肢，一边冲着水晶球说起腻人的情话。`,
            );
            // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
            game.kojo.录像内容 |= 2;
          } else if (
            era.get(`palam:${target}:5`) >= PALAMLV[4] &&
            (era.get(`talent:${target}:76`) ||
              era.get(`abl:${target}:11`) >= 5) &&
            game.event.插着不拔
          ) {
            await era.print(
              `${target_name}一边卖力扭腰，一边对着水晶球放声喊出露骨的骚话。`,
            );
            // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
            game.kojo.录像内容 |= 2;
          } else if (
            rand_n(3) === 0 &&
            (era.get(`talent:${target}:89`) || era.get(`abl:${target}:17`) >= 5)
          ) {
            // 与上一段同型（#622）
            const masturbation = era.get(`abl:${target}:31`) >= 3;
            await era.print(
              `于是${target_name}将自己的本名、至今为止的性体验` +
                (masturbation ? `以及自慰时幻想的露骨画面` : '') +
                `滔滔不绝地抖落了出来……`,
            );
            await era.print(
              `光是想象这枚水晶球在故乡公开放映的场面，${target_name}的腿间便已悄悄湿透……`,
            );
            // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
            game.kojo.录像内容 |= 2;
          } else if (era.get(`talent:${target}:76`) === 1) {
            await era.print(
              `${target_name}迎着水晶球，一边承欢一边大方地做起下流的自我介绍。`,
            );
            await era.printAndWait(
              `「哈啊，大家好呀，${sc()}就是大名鼎鼎的前勇者${target_name}${heart(1)}」`,
            );
            await era.printAndWait(
              `${maybe_opener('shoulder', target, 0.15)}「当初自负逞强，结果栽在魔物手里被抓进了魔王城……」`,
            );
            await era.printAndWait(
              `「然后嘛，就被魔王大人调教得彻彻底底，爽到再也不想回去了${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}像水蛇般扭动腰肢，大大方方地朝水晶球敞开双腿……`,
            );
            await era.printAndWait(
              `「瞧好了，${sc()}这副身子从头到脚，早就没有哪一寸是魔王大人没开发过的${heart(1)}」`,
            );
            await era.printAndWait(
              `「现在我最迷恋被魔王大人狠狠欺负、肆意贯穿的滋味……快睁大眼睛看清楚吧${heart(1)}」`,
            );
            await era.printAndWait(
              `「要是能让你们见识到${sc()}现在有多快活，我可太得意啦${heart(3)}」`,
            );
            // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
            game.kojo.录像内容 |= 2;
          } else if (era.get(`talent:${target}:85`) === 1) {
            await era.printAndWait(
              `${target_name}红着脸扭动身子，兴头上来竟浑然忘了水晶球已经开始录制……`,
            );
            await era.printAndWait(
              `「真是的，要让我当众告白也太让人害羞了吧……」`,
            );
            await era.printAndWait(
              `「外头把魔王大人传得那么可怕，其实私底下对我可温柔体贴了${heart(1)}」`,
            );
            await era.printAndWait(
              `「每次替大人做各种侍奉的时候……呀啊，怎么光回想一下下面就已经湿了呀${heart(1)}」`,
            );
            await era.printAndWait(
              `「诶？！刚才那些全录进去了？喂、犯规啦，快把水晶球关掉呀！」`,
            );
            // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
            game.kojo.录像内容 |= 2;
          } else if (
            era.get(`palam:${target}:5`) >= PALAMLV[4] &&
            (era.get(`talent:${target}:76`) || era.get(`abl:${target}:11`) >= 5)
          ) {
            await era.print(`${target_name}对着水晶球肆无忌惮地吐出下流话语。`);
            // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
            game.kojo.录像内容 |= 2;
          } else if (
            era.get(`abl:${target}:10`) >= 3 ||
            era.get(`abl:${target}:11`) >= 4 ||
            era.get(`abl:${target}:17`) >= 2
          ) {
            await era.print(`${target_name}对着水晶球做着自我介绍。`);
            // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
            game.kojo.录像内容 |= 2;
          } else {
            await era.printAndWait(
              `在一旁一言不发的${target_name}听闻水晶球要送回故乡，脸色当场变得铁青。`,
            );
            await era.printAndWait(`「什、什么？！要把这东西寄回我老家？！」`);
            await era.printAndWait(
              `「别开这种恶劣的玩笑！唯独这件事绝不行……饶了我吧！」`,
            );
          }
        }
      } else {
        if (era_flag.assi > 0 && era_flag.assiplay) {
          await era.printAndWait(`${target_name}被${assi_name}拉着说话，只是敷衍地点着头……`);
        } else {
          // 与上一段同型（#622）：无后缀 PRINTFORM 前缀与 IF 链首支
          // 的收行同属一行，各支自带收行、前缀在分支外取值
          const chat_prefix = `${player_name}让`;
          // 快感装备（11/13/14/15/16/17 任一）→「快乐的」、痛苦装备（44/49）
          const equip_pleasure =
            era.get(`tequip:${target}:11`) ||
            era.get(`tequip:${target}:13`) ||
            era.get(`tequip:${target}:14`) ||
            era.get(`tequip:${target}:15`) ||
            era.get(`tequip:${target}:16`) ||
            era.get(`tequip:${target}:17`);
          const equip_pain =
            era.get(`tequip:${target}:44`) || era.get(`tequip:${target}:49`);
          if (
            era.get(`palam:${target}:5`) >= PALAMLV[4] &&
            (era.get(`talent:${target}:85`) ||
              era.get(`abl:${target}:10`) >= 5) &&
            game.event.插着不拔
          ) {
            await era.print(
              `${player_name}让${target_name}一边扭动腰肢，一边同${player_name}说着甜腻的情话。`,
            );
          } else if (
            era.get(`palam:${target}:5`) >= PALAMLV[4] &&
            (era.get(`talent:${target}:76`) ||
              era.get(`abl:${target}:11`) >= 5) &&
            game.event.插着不拔
          ) {
            await era.print(
              chat_prefix +
                `${target_name}一边扭动腰肢，一边同${player_name}喊着露骨的骚话。`,
            );
          } else if (
            (era.get(`palam:${target}:4`) >= PALAMLV[4] ||
              era.get(`abl:${target}:10`) >= 5 ||
              era.get(`talent:${target}:85`) ||
              era.get(`talent:${target}:76`)) &&
            era.get(`palam:${target}:5`) >= PALAMLV[4]
          ) {
            // 同一行输出（#622）
            await era.print(
              chat_prefix +
                `${target_name}一边漏出` +
                (equip_pleasure ? `快活的` : equip_pain ? `吃痛的` : '') +
                `声气，一边硬着头皮回应${player_name}。`,
            );
          } else if (era.get(`talent:${target}:76`) === 1) {
            await era.print(
              chat_prefix +
                `${target_name}开口闲聊，她反倒顺势贴近${player_name}，眼角挂着挑衅的笑。`,
            );
            await era.printAndWait(
              `${maybe_opener('breath', target, 0.15)}「哈啊，明明只是聊些寻常话，怎么跟你凑这么近反倒让人心里发痒呢……」`,
            );
          } else if (
            era.get(`palam:${target}:4`) >= PALAMLV[4] ||
            era.get(`talent:${target}:85`) ||
            era.get(`abl:${target}:10`) >= 5
          ) {
            await era.print(
              chat_prefix +
                `${target_name}随便聊点什么，她放松下来，同${player_name}聊得颇为投机。`,
            );
            await era.printAndWait(`「哼哼，难得这么轻松，想聊什么我都可以陪你唠个够哦！」`);
          } else if (
            era.get(`palam:${target}:4`) >= PALAMLV[2] ||
            era.get(`abl:${target}:10`) >= 3
          ) {
            await era.print(
              chat_prefix + `${target_name}回话，她虽仍有些拘谨，还是顺从地点头应着${player_name}。`,
            );
            await era.printAndWait(`「是、是的……」`);
          } else {
            await era.print(
              chat_prefix + `${target_name}听着，她只是抿嘴盯着${player_name}，一声不吭……`,
            );
          }
        }
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 123) {
    const _rod_123 = player_rod_mode();
    if (_rod_123 !== 'penis') {
      return await speak_rod_branch_K1(123, _rod_123, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (chara(target).kojo.乳夹口交 === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(`「唔……哈啊……喂、别光顾着看，这下夹得够紧了吧……！」`);
        await era.printAndWait(
          `${target_name}用双乳夹紧${player_name}的肉棒，卖力地上下搓磨着……`,
        );
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${target_name}用双乳牢牢夹住${player_name}的肉棒，唇舌灵巧地含吮着从乳沟里探出的龟头。`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(
            `「哼哼，胸大夹起来就是不一样吧？这一局可是我赢了${heart(1)}」`,
          );
        }
        await era.printAndWait(
          `「啾……滋溜……看好了，单论乳交加口交的本事，没人能比得过我${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${target_name}用双乳温柔地夹住${player_name}的肉棒，低头轻吻着从乳沟间探出的龟头。`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(
            `「嗯哼，有这对胸帮忙是不是更舒服${heart(1)} 我就知道你会喜欢${heart(1)}」`,
          );
        }
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「啾……哈啊……你这根还挺精神嘛。交给我吧，保证让你舒服得挪不开眼${heart(1)}」`,
        );
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `${target_name}用双乳夹住${player_name}的肉棒，探出舌尖舔弄着从乳沟里露出的龟头。`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(
            `「嘁……都这么硬邦邦的了，硬往${sc()}的胸里顶……真是拿你没办法。」`,
          );
        }
        await era.printAndWait(`「嗯唔……啾……滋溜……别小看人，这点夹舔配合我还是拿得下的……哈啊……」`);
      } else {
        await era.printAndWait(
          `${target_name}笨拙地用双乳夹住${player_name}的肉棒，僵硬地凑上去吻了吻露出的龟头。`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(`「唔……别得意，不过是拿${sc()}的胸蹭两下罢了……！」`);
        }
        await era.printAndWait(`「唔……啾……啧，干嘛非要连嘴一起用啊……！」`);
      }
      // CFLAG:TARGET:360  = 1（变量语义：CFLAG 族，TARGET:360）
      chara(target).kojo.乳夹口交 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(`「哈啊……嗯唔……夹得这么紧，你也别想装作没感觉……！」`);
        await era.printAndWait(
          `${target_name}用双乳夹紧${player_name}的肉棒，一下接一下地加紧磨蹭……`,
        );
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.乳夹口交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}熟练地用双乳裹住${player_name}的肉棒，一边上下推挤，一边缠住露出的龟头细细吮吸。`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(
            `「怎么样，被这对大家伙夹得动弹不得了吧？舒服就直说嘛${heart(1)}」`,
          );
        }
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「啾噜……哈啊……别忍了，今天非用这张嘴和一对胸把你伺候服气不可${heart(1)}」`,
        );
        // CFLAG:360  = 5（变量语义：CFLAG 族，360）
        chara(target).kojo.乳夹口交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.乳夹口交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}用双乳紧贴着夹住${player_name}的肉棒，一边晃动胸口，一边频频亲吻露出的龟头。`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(
            `「胸口磨得越热越有劲呢${heart(1)} 别分神，好好享受我的拿手绝活吧${heart(1)}」`,
          );
        }
        await era.printAndWait(
          `「啾啪……哈啊……看你抖成这样，我可算没白练这一手${heart(1)}」`,
        );
        // CFLAG:360  = 4（变量语义：CFLAG 族，360）
        chara(target).kojo.乳夹口交 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (chara(target).kojo.乳夹口交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}用双乳夹住${player_name}的肉棒，舌尖沿着乳沟探出的龟头灵活地打着圈。`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(
            `「喂、又涨大了一圈……顶得${sc()}胸口都发烫了，你可别先缴械啊……」`,
          );
        }
        await era.printAndWait(`「啾噜……嗯……哈啊……怎么样，比刚才顺手多了吧……」`);
        // CFLAG:360  = 3（变量语义：CFLAG 族，360）
        chara(target).kojo.乳夹口交 = 3;
      } else if (chara(target).kojo.乳夹口交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `${target_name}不情不愿地用双乳夹住${player_name}的肉棒，嘴唇贴上露出的龟头胡乱吮了几下。`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(`「可恶……拿${sc()}的胸当成什么了……我才不会认输呢……」`);
        }
        await era.printAndWait(`「嗯唔……啾……少在上面摆出那副得意脸……！」`);
        // CFLAG:360  = 2（变量语义：CFLAG 族，360）
        chara(target).kojo.乳夹口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 125) {
    const _rod_125 = player_rod_mode();
    if (_rod_125 !== 'penis') {
      return await speak_rod_branch_K1(125, _rod_125, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (chara(target).kojo.口交时自慰 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${target_name}一只手牢牢握住${player_name}的肉棒含进口中，另一只手干脆利落地探向腿间自慰起来。`,
        );
        await era.printAndWait(
          `「嗯哈……一边把你伺候得舒舒服服，一边自己爽个够，这双线操作够厉害吧${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${target_name}听从${player_name}的吩咐，将手指探向秘裂，一边自慰一边含住肉棒侍奉起来。`,
        );
        await era.printAndWait(
          `「唔……虽然嘴上不服气，不过一边含着你一边摸自己……好像还真不赖${heart(1)}」`,
        );
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `${target_name}按${player_name}的命令，一边含着肉棒吞吐，一边把手指按上了自己的腿间。`,
        );
        await era.printAndWait(`「嗯唔……啾啪……别以为这样就能难倒我……啊嗯${heart(1)}」`);
      } else {
        await era.printAndWait(
          `${target_name}被${player_name}催促了好几次，这才咬着牙一边含住肉棒，一边犹豫地动起手指。`,
        );
        await era.printAndWait(
          `「唔……这么丢人的玩法……哈啊、我才不会因为这点事就慌了阵脚……！」`,
        );
      }
      // CFLAG:TARGET:361  = 1（变量语义：CFLAG 族，TARGET:361）
      chara(target).kojo.口交时自慰 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.口交时自慰 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}紧握着${player_name}的肉棒吞吐，同时加快了腿间自慰的手指。`,
        );
        await era.printAndWait(
          `「啾噜……哈啊……嘴上不落下风，下面照样能把自己弄到发烫，看我厉害吧${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}一口气把肉棒含进喉咙深处，腿间的手指丝毫没慢下来……`,
        );
        // CFLAG:361  = 5（变量语义：CFLAG 族，361）
        chara(target).kojo.口交时自慰 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.口交时自慰 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}在${player_name}的注视下大方地把手指伸向秘裂，一边抚弄自己一边侍奉着肉棒。`,
        );
        await era.printAndWait(
          `「哈啊……看吧，一心二用我也照样能让你舒服，别小看我啊${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}的眼眸渐渐染上水光，嘴里的吮吸却越发卖力……`,
        );
        // CFLAG:361  = 4（变量语义：CFLAG 族，361）
        chara(target).kojo.口交时自慰 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (chara(target).kojo.口交时自慰 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}照着${player_name}的指示，一边口交一边加快了腿间揉弄的动作。`,
        );
        await era.printAndWait(`「啾……哈啊……手和嘴同时开工也没乱套，算你挑对了对手吧${heart(1)}」`);
        // CFLAG:361  = 3（变量语义：CFLAG 族，361）
        chara(target).kojo.口交时自慰 = 3;
      } else if (
        chara(target).kojo.口交时自慰 <= 1 ||
        game.kojo.口上开关 === 2
      ) {
        await era.printAndWait(
          `${target_name}在${player_name}的连番催促下涨红了脸，嘴里含着肉棒，手却硬着头皮摸向腿间。`,
        );
        await era.printAndWait(
          `「嗯唔……少得意了……这种羞耻的命令，我照样咬牙扛得住……！」`,
        );
        // CFLAG:361  = 2（变量语义：CFLAG 族，361）
        chara(target).kojo.口交时自慰 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 126) {
    const _rod_126 = player_rod_mode();
    if (_rod_126 !== 'penis') {
      return await speak_rod_branch_K1(126, _rod_126, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (chara(target).kojo.手搓口交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${maybe_opener('gaze', target, 0.15)}「哈，光用手撸就这么带劲了？那我顺便把顶端也含进去舔一舔，看你能撑几秒？」`,
        );
        await era.printAndWait(
          `${target_name}扬起得意的笑，手指紧握住${player_name}的肉棒猛力套弄，嘴唇同时包住了龟头……`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${target_name}眼波流转地仰望着${player_name}，双手握住肉棒上下套弄，嘴唇一并含住了龟头。`,
        );
        await era.printAndWait(`「哼哼，这手口并用的招数可是专门为你练的，好好享受吧${heart(1)}」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `${target_name}用嘴含住${player_name}的龟头吮吸，双手同时握住肉棒套弄起来。`,
        );
        await era.printAndWait(
          `「啾噜……哈啊……手和嘴一起上，效果果然翻倍了嘛${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `${target_name}含住${player_name}的龟头，双手笨拙却较劲地套弄起肉棒。`,
        );
        await era.printAndWait(`「唔……手心里一跳一跳的……别以为我会被这阵仗吓住……！」`);
      }
      // CFLAG:TARGET:362  = 1（变量语义：CFLAG 族，TARGET:362）
      chara(target).kojo.手搓口交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.手搓口交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「手口并用才是真本事！这下前后夹击，看你还能嘴硬到什么时候？」`,
        );
        await era.printAndWait(
          `${target_name}眉飞色舞地攥住${player_name}的肉棒急速套弄，唇舌配合着在龟头上反复舔吮。`,
        );
        await era.printAndWait(
          `「啊哈，顶端已经在手里一跳一跳的了，真好懂啊${heart(1)} 来，再吃我几口啾噜${heart(1)}」`,
        );
        // CFLAG:362  = 5（变量语义：CFLAG 族，362）
        chara(target).kojo.手搓口交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.手搓口交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}眉眼含笑地仰望${player_name}，双手稳稳套弄着肉棒，嘴里不紧不慢地含吮着龟头。`,
        );
        await era.printAndWait(`「舒服就尽管出声，我可不会在这儿收手${heart(1)}」`);
        await era.printAndWait(
          `「手心和嘴里都烫得厉害……连我自己脑袋都要被你烫迷糊了${heart(1)}」`,
        );
        // CFLAG:362  = 4（变量语义：CFLAG 族，362）
        chara(target).kojo.手搓口交 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (chara(target).kojo.手搓口交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}一边吮吸着${player_name}的龟头，一边利落地用双手套弄起整根肉棒。`,
        );
        await era.printAndWait(
          `「滋溜……哈啊……看你这反应，我这手法进步够快的吧${heart(1)}」`,
        );
        // CFLAG:362  = 3（变量语义：CFLAG 族，362）
        chara(target).kojo.手搓口交 = 3;
      } else if (chara(target).kojo.手搓口交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `${target_name}一边吸吮着${player_name}的龟头，一边抓着肉棒胡乱加快了手上的动作。`,
        );
        await era.printAndWait(`「哈啊……啾……只要动作够快就能早点结束了吧……嗯唔${heart(1)}」`);
        // CFLAG:362  = 2（变量语义：CFLAG 族，362）
        chara(target).kojo.手搓口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 127) {
    const _rod_127 = player_rod_mode();
    if (_rod_127 !== 'penis') {
      return await speak_rod_branch_K1(127, _rod_127, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (chara(target).kojo.真空口交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${target_name}干劲十足地叼住${player_name}的肉棒，收紧双颊发出响亮的水声，狠狠吸吮起来。`,
        );
        await era.printAndWait(
          `「嗯唔……啾噜、滋溜……怎么样，我这口吸力谁能扛得住${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${target_name}眯起眼含紧${player_name}的肉棒，腮帮一收，发出响亮的吮吸声用力吸了起来。`,
        );
        await era.printAndWait(
          `「嗯咕……啾噜、啾啪……不把你吸得脚软，我可不罢休${heart(1)}」`,
        );
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `${target_name}用双唇紧紧箍住${player_name}的肉棒，发出一连串水声用力吸了起来。`,
        );
        await era.printAndWait(`「啾噜……嗯……比拼肺活量和吸力的话，我也不会输的……」`);
      } else {
        await era.printAndWait(
          `${target_name}眼眶泛泪却仍不服输地咬紧嘴唇，含住${player_name}的肉棒闷头吸了起来。`,
        );
        await era.printAndWait(`「呜咕……嗯咕……不过是用力吸罢了，谁怕谁啊……」`);
      }
      // CFLAG:TARGET:363  = 1（变量语义：CFLAG 族，TARGET:363）
      chara(target).kojo.真空口交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.真空口交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}兴致高昂地含紧${player_name}的肉棒，两颊深深凹陷下去，发出下流的吸吮声。`,
        );
        await era.printAndWait(
          `「滋溜……啾啪、啾噜……再多憋一会儿试试看啊，我非把你吸干不可${heart(1)}」`,
        );
        await era.printAndWait(
          `「噗哈……哈哈，连最后一点都要榨进${sc()}嘴里，才算赢得漂亮嘛${heart(1)}」`,
        );
        // CFLAG:363  = 5（变量语义：CFLAG 族，363）
        chara(target).kojo.真空口交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.真空口交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}眯着眼紧裹住${player_name}的肉棒，毫不留力地大力吸吮起来。`,
        );
        await era.printAndWait(
          `「啾噜……嗯唔、啾啪……感受到了吧，我可是使出全力了${heart(1)}」`,
        );
        await era.printAndWait(
          `「噗哈……不管是先走汁还是精液，${sc()}全都能替你吃得干干净净${heart(1)}」`,
        );
        // CFLAG:363  = 4（变量语义：CFLAG 族，363）
        chara(target).kojo.真空口交 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (chara(target).kojo.真空口交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}收紧嘴唇牢牢裹住${player_name}的肉棒，铆足劲吸吮着。`,
        );
        await era.printAndWait(`「滋溜……啾……哼，看你腰都绷紧了，有效果了吧……」`);
        // CFLAG:363  = 3（变量语义：CFLAG 族，363）
        chara(target).kojo.真空口交 = 3;
      } else if (chara(target).kojo.真空口交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `${target_name}噙着泪花含住${player_name}的肉棒，腮帮绷紧，拼命吸吮着。`,
        );
        await era.printAndWait(`「嗯咕……啾噜……咳、才不会让你看笑话呢……」`);
        // CFLAG:363  = 2（变量语义：CFLAG 族，363）
        chara(target).kojo.真空口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 69) {
    const _rod_69 = player_rod_mode();
    if (_rod_69 !== 'penis') {
      return await speak_rod_branch_K1(69, _rod_69, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (chara(target).kojo.六九式 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${target_name}的秘裂每逢快感袭来便下意识一躲，双唇却反而把肉棒咬得更紧。`,
        );
        await era.printAndWait(
          `「呼……喂、别光顾着逗我呀，害我都快分心了……啊嗯！看我反击回去${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${target_name}一边忍着秘裂传来的酥麻快感，一边不服输地吮吸着肉棒。`,
        );
        await era.printAndWait(
          `「啊哈……嗯呼……坏心眼，偏挑我含着的时候舔那里${heart(1)} 我可不会输给你${heart(1)}」`,
        );
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `${target_name}与${player_name}互相埋首在彼此腿间，${target_name}被秘裂的快感激得逸出娇喘。`,
        );
        await era.printAndWait(
          `「呀啊……喂、不许偷袭那里……再舔的话嘴上要乱了……啊嗯！」`,
        );
      } else {
        await era.printAndWait(
          `${target_name}和${player_name}互相含弄着彼此的私处，${target_name}忍着秘裂的刺激，屁股忍不住左右躲闪。`,
        );
        await era.printAndWait(`「咕呼……别、别舔那里……！这姿势太犯规了吧……咿啊！」`);
      }
      // CFLAG:TARGET:364  = 1（变量语义：CFLAG 族，TARGET:364）
      chara(target).kojo.六九式 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.六九式 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}的秘裂被舔得频频轻颤，双唇却不甘示弱地紧紧含住肉棒回敬。`,
        );
        await era.printAndWait(
          `「呼、想靠舔下面让我先投降？门儿都没有……啊嗯、别停啊${heart(1)}」`,
        );
        await era.printAndWait(
          `「这下轮到我加倍奉还了！啾噜……滋溜……看咱俩谁先缴械${heart(1)}」`,
        );
        // CFLAG:364  = 5（变量语义：CFLAG 族，364）
        chara(target).kojo.六九式 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.六九式 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}一边承受着秘裂传来的快感，一边更加卖力地含吮着肉棒。`,
        );
        await era.printAndWait(
          `「啊嗯……你这家伙太狡猾了${heart(1)} 故意跟我较劲是不是${heart(1)}」`,
        );
        await era.printAndWait(`「既然这样，我也得把这根吸得更狠才公平嘛……啊哈嗯${heart(1)}」`);
        // CFLAG:364  = 4（变量语义：CFLAG 族，364）
        chara(target).kojo.六九式 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (chara(target).kojo.六九式 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}与${player_name}彼此交缠着侍奉对方，${target_name}的腰肢在秘裂快感下止不住地轻晃。`,
        );
        await era.printAndWait(
          `「哈啊……不、不行，你再这么舔下去……我也加把劲了啊……！」`,
        );
        // CFLAG:364  = 3（变量语义：CFLAG 族，364）
        chara(target).kojo.六九式 = 3;
      } else if (chara(target).kojo.六九式 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `${target_name}与${player_name}互相埋首舔弄着彼此的私处，${target_name}忍着秘裂传来的快感，屁股不停扭动。`,
        );
        await era.printAndWait(`「呜嗯……停、停手啊……我才不会在这种姿势下先认输……咿！」`);
        // CFLAG:364  = 2（变量语义：CFLAG 族，364）
        chara(target).kojo.六九式 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 124) {
    const _rod_124 = player_rod_mode();
    if (_rod_124 !== 'penis') {
      return await speak_rod_branch_K1(124, _rod_124, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (chara(target).kojo.深喉 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${target_name}一口气将${player_name}的肉棒吞进喉咙最深处，双唇紧紧抵住了根部。`,
        );
        await era.printAndWait(`「嗯唔……咕啾……瞧见没，一整根全吞下去了${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${target_name}将${player_name}的肉棒吞入喉咙深处，紧贴着肉棒灵巧地动起舌头。`,
        );
        await era.printAndWait(
          `「呜咕……啾噜${heart(1)} 嗯哦……咕啾、咕啾……${heart(1)}」`,
        );
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `${target_name}勉强把${player_name}的肉棒吞到喉咙深处，强忍着窒息感继续口腔侍奉。`,
        );
        await era.printAndWait(`「呜咕……嗯咕……这点深度……我咽得下去……唔！」`);
      } else {
        await era.printAndWait(
          `${target_name}勉强将${player_name}的肉棒吞入喉咙深处，险些喘不过气却仍硬撑着吞吐。`,
        );
        await era.printAndWait(`「呜咕……咳……太深了……唔嗯？！」`);
      }
      // CFLAG:TARGET:365  = 1（变量语义：CFLAG 族，TARGET:365）
      chara(target).kojo.深喉 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.真空口交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}毫不费力地把${player_name}的肉棒深吞进咽喉，嘴唇严丝合缝地贴紧根部。`,
        );
        await era.printAndWait(`「嗯唔……啾噜……咕啾……连最深处都能游刃有余地吃下哦${heart(1)}」`);
        await era.printAndWait(
          `（${sc()}这副喉咙，早就练成专属于这根肉棒的冠军套筒了嘛${heart(1)}）`,
        );
        // CFLAG:365  = 5（变量语义：CFLAG 族，365）
        chara(target).kojo.深喉 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.真空口交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}主动把${player_name}的肉棒吞到喉底，舌面紧贴着下方卖力摩擦。`,
        );
        await era.printAndWait(
          `「嗯咕……啾噜${heart(1)} 咕啾……我能接得住的，别客气${heart(1)}」`,
        );
        await era.printAndWait(`（就这样直接射进喉咙最深处也没关系，我可不会呛到……${heart(1)}）`);
        // CFLAG:365  = 4（变量语义：CFLAG 族，365）
        chara(target).kojo.深喉 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (chara(target).kojo.真空口交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}硬是把${player_name}的肉棒含进了喉咙最深处，憋红了脸仍不肯松口。`,
        );
        await era.printAndWait(`「呜咕……咳嗯……我还能再撑一会儿……嗯呜！」`);
        // CFLAG:365  = 3（变量语义：CFLAG 族，365）
        chara(target).kojo.深喉 = 3;
      } else if (chara(target).kojo.真空口交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `${target_name}被${player_name}的肉棒顶到喉咙最深处，憋得眼角泛红却还在顽强地咬牙硬扛。`,
        );
        await era.printAndWait(
          `「呜咕？！嗯……噗……想呛哭我……门儿都没有……嗯呜？！」`,
        );
        // CFLAG:365  = 2（变量语义：CFLAG 族，365）
        chara(target).kojo.深喉 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 80) {
    const _rod_80 = player_rod_mode();
    if (_rod_80 !== 'penis') {
      return await speak_rod_branch_K1(80, _rod_80, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (chara(target).kojo.强制口交 === 0 && allow_legacy_resist_first(target)) {
      if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「唔嗯……哼、就算你硬捅进来，我也接得住♪」`);
        await era.printAndWait(
          `${target_name}毫不示弱地用喉咙深处接纳了${player_name}的肉棒……`,
        );
      } else {
        await era.printAndWait(`「咕……嗯咕……别、别胡乱往里顶……！呜嗯！」`);
        await era.printAndWait(
          `每次被${player_name}顶进喉咙最深处都像要断气，${target_name}却仍死死瞪着眼硬扛……`,
        );
      }
      // CFLAG:TARGET:381  = 1（变量语义：CFLAG 族，TARGET:381）
      chara(target).kojo.强制口交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.强制口交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嗯哦……呜咕……啊哈、对，就是这个劲儿，再狠一点也没关系${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}在被激烈顶撞喉咙深处的同时，反倒兴奋地迎合上去。`,
        );
        await era.printAndWait(
          `「哈啊……${sc()}的喉咙早就练得收放自如了，尽管拿来用个痛快吧${heart(1)}……嗯咕、嗯嗯${heart(1)}」`,
        );
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (chara(target).kojo.强制口交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啊哈……嗯咕♪……再深一点我也吃得消♪」`);
        await era.printAndWait(
          `被${player_name}的肉棒顶到喉咙最深处时，${target_name}喉间竟溢出带着得意与喜悦的闷哼……`,
        );
        // CFLAG:381  = 4（变量语义：CFLAG 族，381）
        chara(target).kojo.强制口交 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (chara(target).kojo.强制口交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「嗯唔……哈啊……咿咕♪……别小看我的舌头啊♪」`);
        await era.printAndWait(
          `${target_name}一边任由${player_name}顶撞喉咙深处，一边熟练地收起牙齿，用舌尖缠着肉棒舔弄……`,
        );
        // CFLAG:381  = 3（变量语义：CFLAG 族，381）
        chara(target).kojo.强制口交 = 3;
      } else if (chara(target).kojo.强制口交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「嗯……呜咿……咕……咳、别按着我的头……呜呜！」`);
        await era.printAndWait(
          `${target_name}强忍着反胃，硬是用喉咙深处扛下了${player_name}的抽送……`,
        );
        // CFLAG:381  = 2（变量语义：CFLAG 族，381）
        chara(target).kojo.强制口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 87) {
    const P = piercing_state.p;

    if (chara(target).kojo.穿环 === 0) {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (era.get(`talent:${target}:76`) === 1) {
        if (chara(target).train.穿环状态 & P) {
          await era.printAndWait(
            `穿刺针头扎进肌肤的痛感传来，${target_name}不禁皱紧了眉头。`,
          );

          if (P === 1) {
            await era.printAndWait(
              `「嘶……哈哈，痛是痛了点，可乳头戴上这对环还真够显眼的，漂亮吧${heart(1)}」`,
            );
            await era.printAndWait(
              `这点穿孔的刺痛很快被抛在脑后，${target_name}得意地低头打量起胸前那对亮闪闪的乳环……`,
            );
          } else if (P === 2) {
            await era.printAndWait(
              `「啊哈，肚脐上嵌着这个环，看着还真够时髦的，挺衬我嘛${heart(1)}」`,
            );
            await era.printAndWait(
              `比起穿刺的疼痛，${target_name}显然更满意肚脐上多出的这枚耀眼装饰……`,
            );
          } else if (P === 4) {
            await era.printAndWait(
              `「哈啊……连下面都给扣上环了啊，这下不管走到哪儿都带着主人的专属印记了${heart(1)}」`,
            );
            await era.printAndWait(
              `疼痛尚未散去，${target_name}眼中却已泛起得意的光彩，似乎很受用阴唇上的这枚印记……`,
            );
          } else if (P === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(
                `「哈啊……戴上环以后胀得更厉害了，看着都比平时威风一圈呢${heart(1)}」`,
              );
              await era.printAndWait(
                `比起穿孔的剧痛，${target_name}更因肉棒挂上金属环而兴奋不已……`,
              );
            } else {
              await era.printAndWait(
                `「嗯哈……把环穿在这种要命的地方，每动一下都带劲得要命${heart(1)}」`,
              );
              await era.printAndWait(
                `穿孔的痛楚很快化作了躁动的快感，${target_name}为阴蒂上多出的这枚环兴奋不已……`,
              );
            }
          } else if (P === 16) {
            await era.printAndWait(
              `「嘶……挺好，戴着这枚舌环给你口交，保证让你爽到喊停${heart(1)}」`,
            );
            await era.printAndWait(
              `比起舌尖传来的刺痛，${target_name}更迫不及待地想试试这枚舌环的新花样……`,
            );
          } else if (P === 32) {
            await era.printAndWait(`「嗯哼……戴着唇环接吻是什么滋味，要不要现在就尝尝？」`);
            await era.printAndWait(
              `${target_name}伸出舌尖拨弄着嘴唇上的金属环，饶有兴致地确认着位置……`,
            );
          } else if (P === 64) {
            await era.printAndWait(`「啊哈，连鼻环都给${sc()}戴上了？行啊，就算当家畜我也是最扎眼的那一头！」`);
            await era.printAndWait(`${target_name}抬手反复摩挲着鼻尖垂下的金属环，眉梢扬起张扬的笑意……`);
          }
        } else {
          await era.printAndWait(`${target_name}抬手揉了揉拆环后留下的空洞，嘴角略带惋惜地撇了撇……`);
        }
      } else if (era.get(`talent:${target}:85`) === 1) {
        if (chara(target).train.穿环状态 & P) {
          await era.printAndWait(
            `针尖穿透皮肉的剧痛袭来，${target_name}忍不住短促地痛呼了一声。`,
          );

          if (P === 1) {
            await era.printAndWait(
              `「嘶……好痛！不过这点痛我扛得住，只要主人喜欢就行${heart(1)}」`,
            );
            await era.printAndWait(`两枚银亮的乳环稳稳扣在${target_name}胸前，在泛红的肌肤上格外显眼……`);
          } else if (P === 2) {
            await era.printAndWait(`「哼哼，别说，戴在肚脐上还真挺好看的嘛♪」`);
            await era.printAndWait(`${target_name}指尖绕着肚脐环轻轻摩挲，脸上藏不住几分得意……`);
          } else if (P === 4) {
            await era.printAndWait(
              `「哈啊……真敢往这种地方穿啊……这下我可彻底跑不掉了……！」`,
            );
            await era.printAndWait(
              `${target_name}面颊泛红，对阴唇上多出的那枚金属环显得既羞赧又兴奋……`,
            );
          } else if (P === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(`「唔……戴上这玩意儿以后，下面一直硬邦邦的消不下去啊……」`);
              await era.printAndWait(
                `${target_name}喘着粗气，戴上金属环的肉棒反倒高高翘起，跳动个不停……`,
              );
            } else {
              await era.printAndWait(
                `「嘶……痛是真痛，可戴在这种私密的地方，倒挺像专属印记的♪」`,
              );
              await era.printAndWait(`${target_name}涨红了脸，眼底却亮晶晶的满是雀跃……`);
            }
          } else if (P === 16) {
            await era.printAndWait(`「哈啊……舌头有点发麻，不过这样接吻肯定很特别吧♪」`);
            await era.printAndWait(
              `${target_name}俏皮地吐出带着银环的舌尖，朝${player_name}晃了晃……`,
            );
          } else if (P === 32) {
            await era.printAndWait(`「啊哈，稳稳扣在嘴唇上了呢，挺酷的吧♪」`);
            await era.printAndWait(
              `${target_name}用舌尖顶了顶唇上的金属环，仔细确认着是否牢固……`,
            );
          } else if (P === 64) {
            await era.printAndWait(`「喂、这戴上去活像家畜一样啊……不过既然是你挑的，我就勉强认了♪」`);
            await era.printAndWait(
              `${target_name}嘴上逞强，还是不好意思让你直盯着鼻环，下意识别过了脸……`,
            );
          }
        } else {
          await era.printAndWait(
            `${target_name}轻轻揉着拆环后空落落的穿孔处，神情透着几分失落……`,
          );
        }
      } else {
        if (chara(target).train.穿环状态 & P) {
          await era.printAndWait(
            `穿刺的剧痛猛地扎进皮肤，${target_name}咬着牙发出一声痛呼。`,
          );

          if (P === 1) {
            await era.printAndWait(`「嘶……好痛！居然往胸口打洞……你这家伙太卑鄙了！」`);
            await era.printAndWait(
              `乳头传来的尖锐痛楚让${target_name}红了眼眶，屈辱的泪水顺着脸颊滑落……`,
            );
          } else if (P === 2) {
            await era.printAndWait(`「唔……疼死了……别以为打个肚脐环就能让我服软……！」`);
            await era.printAndWait(
              `肚脐被刺穿的痛感一阵阵袭来，${target_name}疼得眼泪直打转……`,
            );
          } else if (P === 4) {
            await era.printAndWait(`「住手……往这种地方穿环，你让我以后怎么见人啊……！」`);
            await era.printAndWait(
              `阴唇被强行穿环的剧痛与羞辱交织，${target_name}咬紧下唇，滚下不甘的泪水……`,
            );
          } else if (P === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(`「唔嗯……那里又烫又痛……快、快给我取下来……！」`);
              await era.printAndWait(
                `要害被刺穿的剧痛袭来，${target_name}疼得浑身发抖，眼角渗出泪光……`,
              );
            } else {
              await era.printAndWait(
                `「疼、疼死了……算你狠，快把这个鬼环给我摘掉……！」`,
              );
              await era.printAndWait(
                `阴蒂传来的剧痛令${target_name}缩成一团，眼泪止不住地往下掉……`,
              );
            }
          } else if (P === 16) {
            await era.printAndWait(`「嘶……哈……舌头都被穿通了……唔、说话都大舌头了……」`);
            await era.printAndWait(
              `舌尖的疼痛和异物感让${target_name}一时连完整的话都骂不出口……`,
            );
          } else if (P === 32) {
            await era.printAndWait(`「唔……嘴唇都肿起来了……你给我记着……！」`);
            await era.printAndWait(
              `嘴唇被强行穿环的刺痛让${target_name}气得发抖，眼里涌出屈辱的泪花……`,
            );
          } else if (P === 64) {
            await era.printAndWait(
              `「给${sc()}戴鼻环……你当我是家畜吗？！可恶……！」`,
            );
            await era.printAndWait(
              `${target_name}恼羞成怒地猛然别过脸，不愿让你瞧见鼻尖的金属环，眼眶却还是红了……`,
            );
          }
        } else {
          await era.printAndWait(`${target_name}用力揉着拆环后的痕迹，长长吐出一口郁气……`);
        }
      }
      // CFLAG:TARGET:348  = 1（变量语义：CFLAG 族，TARGET:348）
      chara(target).kojo.穿环 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.print('');
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.穿环 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (chara(target).train.穿环状态 & P) {
          if (P === 1) {
            await era.printAndWait(
              `「嗯哈……这对乳环扣得真带劲，光蹭着衣服就酥得不行了${heart(1)}」`,
            );
            await era.printAndWait(
              `比起穿刺的痛感，${target_name}更得意于胸前多了这对挑衅般闪烁的乳环……`,
            );
          } else if (P === 2) {
            await era.printAndWait(
              `「啊哈，肚脐戴上这枚环，腰身都显得更勾人了吧？有眼光${heart(1)}」`,
            );
            await era.printAndWait(
              `穿刺的疼痛转眼就忘，${target_name}挺起腰肢炫耀似地亮出肚脐环……`,
            );
          } else if (P === 4) {
            await era.printAndWait(
              `「哈啊……下面扣上这枚环，每走一步都像在提醒我属于主人呢${heart(1)}」`,
            );
            await era.printAndWait(
              `疼痛早已被兴奋盖过，${target_name}对阴唇上这枚专属印记颇为自得……`,
            );
          } else if (P === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(
                `「哈啊……金属环一扣上去，下面涨得比平时还要威风呢${heart(1)}」`,
              );
              await era.printAndWait(
                `比起穿孔的刺痛，${target_name}更迷恋肉棒戴环后沉甸甸的兴奋感……`,
              );
            } else {
              await era.printAndWait(
                `「嗯哈……这枚环一碰就麻到骨头里，刺激得太痛快了${heart(1)}」`,
              );
              await era.printAndWait(
                `比起穿刺的痛，${target_name}满心都是阴蒂戴环后翻倍的快感……`,
              );
            }
          } else if (P === 16) {
            await era.printAndWait(
              `「哼哼，这枚舌环可是我的秘密武器，等会儿用嘴给你好好开开眼${heart(1)}」`,
            );
            await era.printAndWait(
              `这点刺痛完全不在话下，${target_name}兴冲冲地舔了舔舌尖的金属环……`,
            );
          } else if (P === 32) {
            await era.printAndWait(`「嗯哼……戴上唇环才够味，来，先吻个够再说！」`);
            await era.printAndWait(
              `${target_name}用舌尖轻抵嘴唇上的环，满意地翘起了嘴角……`,
            );
          } else if (P === 64) {
            await era.printAndWait(`「啊哈，戴上鼻环也挺拉风嘛，${sc()}可不会因为这点装饰就低头哦！」`);
            await era.printAndWait(`${target_name}饶有兴致地轻拨着鼻环，神情里透着几分张扬的炫耀……`);
          }
        } else {
          await era.printAndWait(`${target_name}摩挲着环被取下后的空位，似乎还意犹未尽……`);
        }
        // CFLAG:348  = 4（变量语义：CFLAG 族，348）
        chara(target).kojo.穿环 = 4;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.穿环 <= 2 || game.kojo.口上开关 === 2)
      ) {
        if (chara(target).train.穿环状态 & P) {
          if (P === 1) {
            await era.printAndWait(
              `${maybe_opener('cheek', target, 0.15)}「嘶……还是有点痛，不过既然是主人亲手戴的，我可不会喊疼${heart(1)}」`,
            );
            await era.printAndWait(`一对银环稳稳嵌在${target_name}的乳头上，随呼吸轻轻晃动……`);
          } else if (P === 2) {
            await era.printAndWait(`「哼哼，这枚肚脐环果然很配我吧♪」`);
            await era.printAndWait(`${target_name}绕着肚脐环轻轻抚摸，眼神里带着藏不住的得意……`);
          } else if (P === 4) {
            await era.printAndWait(
              `「哈啊……每次把环扣在这里，心里就扑通扑通跳个不停……！」`,
            );
            await era.printAndWait(
              `${target_name}脸颊发烫，对阴唇上重新扣好的金属环显得相当兴奋……`,
            );
          } else if (P === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(`「唔……戴上环以后，下面马上就精神得压不住了啊……」`);
              await era.printAndWait(
                `${target_name}呼吸急促，戴着金属环的肉棒兴奋地高高昂起……`,
              );
            } else {
              await era.printAndWait(
                `「嗯……扣在这种地方，总觉得像是被你专门盖了章一样……」`,
              );
              await era.printAndWait(`${target_name}脸颊泛红，嘴角却忍不住往上扬……`);
            }
          } else if (P === 16) {
            await era.printAndWait(`「哈啊……这枚舌环戴稳了，快凑过来亲一下试试看♪」`);
            await era.printAndWait(
              `${target_name}大方地伸出戴环的舌尖，朝${player_name}挑衅似地勾了勾……`,
            );
          } else if (P === 32) {
            await era.printAndWait(`「啊哈，稳稳扣住了，看着挺飒的吧♪」`);
            await era.printAndWait(
              `${target_name}用舌尖舔了舔唇环，满意地点了点头……`,
            );
          } else if (P === 64) {
            await era.printAndWait(`「戴着鼻环总觉得像家畜……不过只有你一个人看的话，倒也不是不行♪」`);
            await era.printAndWait(
              `${target_name}耳根通红，不好意思地把脸稍稍偏向一侧……`,
            );
          }
        } else {
          await era.printAndWait(
            `${target_name}指尖恋恋不舍地揉着拆环后留下的痕迹……`,
          );
        }
        // CFLAG:348  = 3（变量语义：CFLAG 族，348）
        chara(target).kojo.穿环 = 3;
      } else if (chara(target).kojo.穿环 <= 1 || game.kojo.口上开关 === 2) {
        if (chara(target).train.穿环状态 & P) {
          if (P === 1) {
            await era.printAndWait(`「嘶……又往胸口穿！疼死人了，你没完没了是吧……！」`);
            await era.printAndWait(
              `乳头再次被穿环的刺痛袭来，${target_name}咬着牙，眼角还是渗出了不甘的泪水……`,
            );
          } else if (P === 2) {
            await era.printAndWait(`「唔……疼……区区一个肚脐环，别指望我向你低头……！」`);
            await era.printAndWait(
              `肚脐传来的阵阵痛楚让${target_name}额角冒汗，眼泪止不住地滚落……`,
            );
          } else if (P === 4) {
            await era.printAndWait(`「混蛋……又往这种地方穿环，你存心要让我没脸见人吗……！」`);
            await era.printAndWait(
              `阴唇被穿环的痛楚与羞辱涌上心头，${target_name}死死咬住唇瓣，滑下屈辱的泪珠……`,
            );
          } else if (P === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(`「唔嗯……又胀又痛……你这家伙下手就不能轻点吗……！」`);
              await era.printAndWait(
                `肉棒被穿环的剧痛让${target_name}倒吸一口凉气，眼眶泛起泪光……`,
              );
            } else {
              await era.printAndWait(
                `「疼……快把这个鬼东西摘下来！算你狠行了吧……！」`,
              );
              await era.printAndWait(
                `阴蒂传来的锐痛令${target_name}浑身紧绷，眼泪直往下淌……`,
              );
            }
          } else if (P === 16) {
            await era.printAndWait(`「嘶……又穿舌头……唔、连骂你都咬字不清了……」`);
            await era.printAndWait(
              `舌尖发麻作痛，${target_name}瞪着眼却一时说不利索话……`,
            );
          } else if (P === 32) {
            await era.printAndWait(`「唔……嘴唇又被扎穿了……这笔账我记下了……！」`);
            await era.printAndWait(
              `唇上的刺痛让${target_name}憋屈得眼眶发红，滚下不甘的泪水……`,
            );
          } else if (P === 64) {
            await era.printAndWait(
              `「又给${sc()}戴鼻环……少把人当家畜耍了……可恶……」`,
            );
            await era.printAndWait(
              `${target_name}气急败坏地扭过头去，不肯让你看清鼻环，眼里却忍不住掉了泪……`,
            );
          }
        } else {
          await era.printAndWait(`${target_name}狠狠揉了揉拆环后留下的痕迹，一脸如释重负……`);
        }
        // CFLAG:348  = 2（变量语义：CFLAG 族，348）
        chara(target).kojo.穿环 = 2;
      }
    }
    return 0;
  }

  // ============================================================
  // 触手系（COM102-110）——K1 正文原先一条分支都没有（整族缺格）。
  //
  // == 方向（读实现定，不猜）==
  //   102-107 与 109 走 JUMP 到各自的「器具」真身，**不改写 SELECTCOM**
  //   （`com-tentacle.js:294-311` 的 `jump_com` 默认不 rewrite），所以分支键
  //   仍是 102-109；108 由本族真身 `com108` 自处理（`com-tentacle.js:313`）。
  //   触手是**玩家操控的一方**（`player_name()` 操控异形触手，B 文本见
  //   `com-tentacle.js:578-624` 的 B_TOGGLE 表），动作全落在目标身上。
  //
  // == 着脱判定 ==
  //   照 43/44/45 的既有写法：`tequip:N` 为 1 = 这一下是「装上」，0 = 「解开」
  //   （`com-toy.js` 的 set_tq 逐条取反；`com-sm.js:786` 的 46 同）。
  //
  // == 计数槽 ==
  //   CFLAG:132-140（本体）/ 141-149（着脱）：一个指令一槽、按指令号升序一一
  //   对应（102→132 … 110→140）。`_slot-registry.cjs --claim 132…149` 核为
  //   净空；K0-K3 共用同一组号（同 CFLAG:301 的先例）。
  //
  // == 语感（只取本文件正文）==
  //   嘴硬 + 张扬：身体先认、嘴上还要顶一句；句尾常带 ♪ / ～ / ♡。
  //   高档不是「求」而是「准了、你看着」——但**低档不许预设亲昵**：初回一律
  //   陌生/抗拒/不知所措（对手是第一次见的异形）。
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
  if (era_flag.selectcom === 102) {
    if (era.get(`tequip:${target}:13`)) {
      if (t_kojo(0) === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「哈啊……后面被撑得这么满……哼，倒还挺有分量嘛……！」`);
          await era.printAndWait(
            `${target_name}的后穴被又长又粗的触手撑开，嘴上逞强，腰却先自己塌了下去……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「唔……进来了……哼，这点粗细我还是受得住的……」`);
          await era.printAndWait(`${target_name}咬着牙，逞强地把脸别向一旁……`);
        } else {
          await era.printAndWait(
            `「喂、等一下！那种怪东西怎么可能塞得进去啊……？！」`,
          );
          await era.printAndWait(
            `${target_name}手脚并用地想往前挣脱，却被触手卷住腰一把拖了回来……`,
          );
        }
        t_set(0, 1);
        return 0;
      }
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (t_kojo(0) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啊哈……够深够劲！来吧，再往里顶，我准了哦♪」`);
        await era.printAndWait(
          `「看清楚没，连这么粗的触手，我后面照样能咬得死紧呢……」`,
        );
        t_set(0, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (t_kojo(0) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哈啊……撑得这么满……不过这感觉倒还真不赖嘛……」`);
        t_set(0, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (t_kojo(0) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人……里面烫得厉害……别光塞着，再动快点吧♪」`);
        t_set(0, 4);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (t_kojo(0) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……真够粗的……不过区区这点程度，我还扛得住……！」`);
        t_set(0, 3);
      } else if (t_kojo(0) <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「唔……！痛死了……可谁、谁要向这种东西认输啊……！」`);
        t_set(0, 2);
      }
      return 0;
    }
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(0) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呼……总算拔出去了……哼，我还以为能有多难缠呢……」`);
      d_set(0, 2);
    } else if (d_kojo(0) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「哈啊……哈啊……终于结束了……下回看我不拆了它……」`);
      d_set(0, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 103（触手凌辱阴蒂／TEQUIP:14；CFLAG:133）
  if (era_flag.selectcom === 103) {
    if (era.get(`tequip:${target}:14`)) {
      if (t_kojo(1) === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「啊哈……！居然一上来就直奔那里……！」`);
          await era.printAndWait(
            `${target_name}的阴蒂被细长的触手缠住，整个人猛地弹了一下……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「唔……你、你居然让触手直攻那里，太狡猾了吧……」`);
          await era.printAndWait(`${target_name}下意识并紧膝盖，耳根红得透亮……`);
        } else {
          await era.printAndWait(`「呀啊？！不许碰那里……快拿开……！」`);
          await era.printAndWait(
            `${target_name}慌忙伸手去挡，手腕却反被触手牢牢缠住……`,
          );
        }
        t_set(1, 1);
        return 0;
      }
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:0`) >= 3 &&
        (t_kojo(1) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啊哈……对，就照那里猛磨！别停，看我接得住♪」`);
        t_set(1, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (t_kojo(1) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「嗯啊……又往那里蹭……哼，别以为这样就能让我先求饶……！」`);
        t_set(1, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:0`) >= 3 &&
        (t_kojo(1) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人……让它磨慢一点嘛，太快了我可要忍不住叫出声了♪」`);
        t_set(1, 4);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (t_kojo(1) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「唔……那里最敏感了……你是故意挑那儿下手的吧……！」`);
        t_set(1, 3);
      } else if (t_kojo(1) <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「咿……！住手，专攻弱点算什么本事……！」`);
        t_set(1, 2);
      }
      return 0;
    }
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(1) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呼……总算松开了……哼、腿有点打颤而已，我可没站不稳……」`);
      d_set(1, 2);
    } else if (d_kojo(1) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「哈……哈……总算停了……下次休想再得逞……」`);
      d_set(1, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 104（触手凌辱乳头／TEQUIP:15；CFLAG:134）
  if (era_flag.selectcom === 104) {
    if (era.get(`tequip:${target}:15`)) {
      if (t_kojo(2) === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「啊哈……胸口被缠了个严实啊……」`);
          await era.printAndWait(`「哼，还挺会找地方挑衅的嘛，尽管来试试看！」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「唔……乳头被这么又缠又拧的，谁受得了啊……」`);
          await era.printAndWait(`${target_name}低下头，难为情地环抱住自己的双臂……`);
        } else {
          await era.printAndWait(`「咿……！喂、往哪儿缠呢！快把这玩意儿弄走……！」`);
          await era.printAndWait(
            `${target_name}横臂护在胸前，却还是被滑溜溜的触手钻了空子……`,
          );
        }
        t_set(2, 1);
        return 0;
      }
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:1`) >= 3 &&
        (t_kojo(2) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啊哈……再拧重一点！瞧见没，胸口早就精神得翘起来了♪」`);
        t_set(2, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (t_kojo(2) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哈啊……又缠上来了……挺怪的，不过我还真不讨厌这劲儿……」`);
        t_set(2, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:1`) >= 3 &&
        (t_kojo(2) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人……再这么搓弄胸口，我腿都要发软站不稳了♪」`);
        t_set(2, 4);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (t_kojo(2) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……下手轻点嘛，那里本来就敏锐得很……」`);
        t_set(2, 3);
      } else if (t_kojo(2) <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「咿……！松手，不许拿那种东西捏我胸口……！」`);
        t_set(2, 2);
      }
      return 0;
    }
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(2) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「嗯……总算松开了……啧，怎么还硬邦邦地立着……」`);
      d_set(2, 2);
    } else if (d_kojo(2) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「唔……终于肯放开了……手腕都酸了……」`);
      d_set(2, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 105（触手榨乳／TEQUIP:16；CFLAG:135）
  if (era_flag.selectcom === 105) {
    if (era.get(`tequip:${target}:16`)) {
      if (t_kojo(3) === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「啊哈……吸盘一口咬上来了……」`);
          await era.printAndWait(`「哼，吸得还真带劲嘛，不过这点力气可吸不垮我！」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「唔……喂、那里怎么能随便拿来吸啊……」`);
          await era.printAndWait(`${target_name}缩起肩膀，下意识想把胸口遮挡起来……`);
        } else {
          await era.printAndWait(`「咿……！快拔掉！这种被死死吸住的感觉太诡异了……！」`);
          await era.printAndWait(
            `${target_name}死死攥住床单硬扛，倔强的眼眶却还是逼出了泪水……`,
          );
        }
        t_set(3, 1);
        return 0;
      }
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:1`) >= 3 &&
        (t_kojo(3) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啊哈……吸吧吸吧，有多少尽管吸走，我可经得起榨♪」`);
        await era.printAndWait(
          `${target_name}的胸口被吸盘吮得发红，腰肢止不住地跟着打颤……`,
        );
        t_set(3, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (t_kojo(3) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「哈啊……又来猛吸……真要把我胸口榨干才罢休啊……」`);
        t_set(3, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:1`) >= 3 &&
        (t_kojo(3) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人……被它吸得这么凶……我、我要扛不住了……啊嗯！」`);
        t_set(3, 4);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (t_kojo(3) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……这副样子太难为情了……少盯着看啊……」`);
        t_set(3, 3);
      } else if (t_kojo(3) <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……！别吸了，又痛又麻……快把它弄下来……！」`);
        t_set(3, 2);
      }
      return 0;
    }
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(3) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呼……总算拔掉了……胸口到现在还一阵阵发胀发麻呢……」`);
      d_set(3, 2);
    } else if (d_kojo(3) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「哈啊……总算摆脱那东西了……」`);
      d_set(3, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 106（触手紧缚／TEQUIP:44；CFLAG:136）
  if (era_flag.selectcom === 106) {
    if (era.get(`tequip:${target}:44`)) {
      if (t_kojo(4) === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「啊哈，捆得结结实实嘛……不过既然是主人的触手，我就大方配合一下吧♪」`,
          );
          await era.printAndWait(
            `滑腻的触手很快将${target_name}全身层层缠了个结实……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「唔……勒得好紧……下手稍微留点余地啊……」`);
          await era.printAndWait(
            `${target_name}的手腕被反拧到背后缠紧，肩膀绷得发颤……`,
          );
        } else {
          await era.printAndWait(`「可恶……！放开我，用触手捆人算什么好汉……！」`);
          await era.printAndWait(
            `${target_name}用力挣扎了两下，反倒把缠在身上的触手越扯越紧……`,
          );
        }
        t_set(4, 1);
        return 0;
      }
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (t_kojo(4) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「啊哈……再勒紧点也没关系，捆成这样我反倒浑身发热呢♪」`);
        t_set(4, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (t_kojo(4) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哈啊……彻底动弹不得了……怪了，被你这么捆着竟然还挺带劲的……」`);
        t_set(4, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (t_kojo(4) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人，我又不会逃跑，想绑多紧尽管绑就是了♪」`);
        t_set(4, 4);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (t_kojo(4) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……看在是你动手的份上，我就姑且忍这一回吧……」`);
        t_set(4, 3);
      } else if (t_kojo(4) <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……！勒得喘不过气了……快给我解开……！」`);
        t_set(4, 2);
      }
      return 0;
    }
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(4) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呼……总算松绑了……身上全是被勒出来的印子，真够狠的……」`);
      d_set(4, 2);
    } else if (d_kojo(4) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「唔……终于肯放开了……活动一下手腕先……」`);
      d_set(4, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 107（触手灌肠／TEQUIP:46；CFLAG:137）
  if (era_flag.selectcom === 107) {
    if (era.get(`tequip:${target}:46`)) {
      if (t_kojo(5) === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「哈啊……热乎乎的液体全灌进来了……」`);
          await era.printAndWait(`「哼，灌这么猛是想看我出丑吗？我偏要稳稳忍给你看！」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「唔……肚子涨得难受……你这也灌太多了吧……」`);
          await era.printAndWait(`${target_name}按住发胀的小腹，咬紧牙关大口喘气……`);
        } else {
          await era.printAndWait(`「喂、住手！别往里面灌那种东西……肚子要撑爆了……！」`);
          await era.printAndWait(
            `${target_name}的小腹里一阵咕噜作响，气恼又不甘的泪水直往眼眶里涌……`,
          );
        }
        t_set(5, 1);
        return 0;
      }
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (t_kojo(5) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啊哈……就这点量？再多灌点我也兜得住，看我能忍多久♪」`);
        t_set(5, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (t_kojo(5) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哈啊……又往里灌了……肚子都在咕噜咕噜抗议了呢……」`);
        t_set(5, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (t_kojo(5) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人，瞪大眼睛看着吧，我一定替你稳稳忍到极限♪」`);
        t_set(5, 4);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (t_kojo(5) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……胀得慌……不过既然是你要求的，我就咬牙忍这一遭……」`);
        t_set(5, 3);
      } else if (t_kojo(5) <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……！再灌就要兜不住了……快给我停下……！」`);
        t_set(5, 2);
      }
      return 0;
    }
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(5) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呼……总算拔出去了……喂、里面的东西压不住了……啊嗯……」`);
      d_set(5, 2);
    } else if (d_kojo(5) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「唔……终于结束了……真是丢死人了……」`);
      d_set(5, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 108（触手口辱／TEQUIP:98；CFLAG:138）
  // 嘴巴被塞住 ⇒ 台词走「唔…」+ 括弧里的心声（口塞系同款处理）。
  if (era_flag.selectcom === 108) {
    if (era.get(`tequip:${target}:98`)) {
      if (t_kojo(6) === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「唔……嗯……塞进来了……」`);
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「唔嗯……（哼，还挺粗的嘛，看我照样含得下……）」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「唔……呜……（喂、别硬往嘴里塞啊……）」`);
          await era.printAndWait(`${target_name}咬紧牙关闭上眼，双肩却止不住地发抖……`);
        } else {
          await era.printAndWait(`「唔！唔唔……！（放开……快把这东西拔出去……！）」`);
          await era.printAndWait(
            `${target_name}抬手去推嘴边的触手，手腕却立刻被缠住死死按了下来……`,
          );
        }
        t_set(6, 1);
        return 0;
      }
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        (t_kojo(6) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……嗯咕……♪」`);
        await era.printAndWait(`「唔嗯……（看好了，连触手我都能伺候得服服帖帖……）」`);
        t_set(6, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (t_kojo(6) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……唔唔……（真够粗的……差点喘不过气，可我才不会吐出来……）」`);
        t_set(6, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        (t_kojo(6) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……嗯……（既然是主人塞进来的，我一定稳稳含住给你看……）」`);
        t_set(6, 4);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (t_kojo(6) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……呜……（喂、别顶那么深，慢一点啦……）」`);
        t_set(6, 3);
      } else if (t_kojo(6) <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔唔……！唔……！（快拔出去……！别堵着我说话……！）」`);
        t_set(6, 2);
      }
      return 0;
    }
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(6) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「噗哈……哈啊……嘴角沾得一塌糊涂，不过我可没呛着……」`);
      d_set(6, 2);
    } else if (d_kojo(6) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「咳咳……唔……差点憋死我了……你这家伙……」`);
      d_set(6, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 109（触手凌辱阴茎／TEQUIP:17；CFLAG:139）
  // ABLE 判 `TALENT:121 扶她 || 122 男人` ⇒ 对象必有阴茎。
  if (era_flag.selectcom === 109) {
    if (era.get(`tequip:${target}:17`)) {
      if (t_kojo(7) === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「啊哈……下面被缠个正着嘛……」`);
          await era.printAndWait(`「哼，连这里都要拿触手伺候？行啊，看它本事如何！」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「唔……别让那种黏糊糊的东西缠在那里啊……」`);
          await era.printAndWait(`${target_name}弓起身子，下意识伸手想挡住要害……`);
        } else {
          await era.printAndWait(`「咿……！住手，别拿怪东西缠我下面……！」`);
          await era.printAndWait(
            `${target_name}死命夹紧双腿，却还是被触手从腿缝硬撬了进去……`,
          );
        }
        t_set(7, 1);
        return 0;
      }
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:0`) >= 3 &&
        (t_kojo(7) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啊哈……就这速度？再撸快点，看能不能把我榨出来♪」`);
        t_set(7, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (t_kojo(7) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哈啊……又缠上来猛撸……挺爽的，但我可不会轻易认输哦……」`);
        t_set(7, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:0`) >= 3 &&
        (t_kojo(7) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人，好好看着吧……就算被触手套成这样，我也照样硬得精神呢……」`);
        t_set(7, 4);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (t_kojo(7) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……别老盯着下面看啊，太丢人了……」`);
        t_set(7, 3);
      } else if (t_kojo(7) <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「唔……！停下……被这种东西弄出来也太丢脸了……！」`);
        t_set(7, 2);
      }
      return 0;
    }
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(7) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呼……松开了……啧，还硬邦邦地翘着，真不争气……」`);
      d_set(7, 2);
    } else if (d_kojo(7) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「哈啊……总算把那玩意儿甩开了……」`);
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
        await era.printAndWait(`「要换衣服？哼，行吧，先转过去等我换好再惊艳你……」`);
      } else if (era.get(`abl:${target}:17`) >= 3) {
        await era.printAndWait(`「嗯……非要当着你的面换吗……行、行吧，谁怕谁啊……」`);
        await era.printAndWait(`${target_name}的手指搭在衣襟上停顿了好一会儿，才咬牙解开扣子……`);
      } else {
        await era.printAndWait(`「喂、就在这儿换啊？！快转过身去，不许偷看！」`);
        await era.printAndWait(
          `${target_name}一把抱起衣服，飞快躲到了屏风后头……`,
        );
      }
      t_set(8, 1);
      return 0;
    }
    if (
      era.get(`talent:${target}:76`) === 1 &&
      era.get(`abl:${target}:17`) >= 3 &&
      (t_kojo(8) <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「这件布料也太少了吧？不过穿在我身上肯定最出彩，看着吧♪」`);
      t_set(8, 6);
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (t_kojo(8) <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「哈啊……光天化日被你盯着换衣服，竟然还怪让人心跳加快的……」`);
      t_set(8, 5);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      era.get(`abl:${target}:17`) >= 3 &&
      (t_kojo(8) <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人挑的这身我可全换上了，怎么样，够合身吧？」`);
      t_set(8, 4);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (t_kojo(8) <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「唔……换个衣服而已，别一直目不转睛地盯着啊……」`);
      t_set(8, 3);
    } else if (t_kojo(8) <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「唔……磨磨蹭蹭的太尴尬了，赶紧换完算了……」`);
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
  // **低档一律不预设想腻、不称「主人」**。
  if (era_flag.selectcom === 122) {
    const mark2 = era.get(`mark:${target}:2`) || 0;
    if (f122() === 0) {
      await era.printAndWait(`「要${sc()}跟你这样贴着对磨？嘁，花样倒是挺多，比比谁先扛不住吧。」`);
      await era.printAndWait(
        `${target_name}嘴上吐槽着，手却利落地把自己那根扶稳，抬眼挑衅似地等着你的反应……`,
      );
      // CFLAG:213  = 1（变量语义：CFLAG 族，213）
      f122_set(1);
      return 0;
    }
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (f122() <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「啊哈，贴在一起互相磨原来这么带劲♪ 那就别怪${sc()}抢先发力了${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}索性双手齐上，磨得又快又准，偏还要抬眼紧盯着你的表情……`,
      );
      // CFLAG:213  = 6（变量语义：CFLAG 族，213）
      f122_set(6);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f122() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人，别动，就这样紧紧贴着，让${sc()}磨到你服气为止♪」`);
      await era.printAndWait(
        `${target_name}把额头抵在你肩头，腰肢丝毫未停，一下比一下贴得更紧……`,
      );
      // CFLAG:213  = 5（变量语义：CFLAG 族，213）
      f122_set(5);
    } else if (mark2 === 3 && (f122() <= 3 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「别乱晃……！快慢全交给${sc()}来掌控，跟上就行！」`);
      await era.printAndWait(
        `${target_name}按住你的腰自己把控起快慢，眉眼间满是占了上风的得意……`,
      );
      // CFLAG:213  = 4（变量语义：CFLAG 族，213）
      f122_set(4);
    } else if (mark2 === 2 && (f122() <= 2 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「哼……区区这点摩擦，还不算什么呢……」`);
      await era.printAndWait(
        `${target_name}咬着牙默数拍子硬撑，磨到一半呼吸却自己先乱了套……`,
      );
      // CFLAG:213  = 3（变量语义：CFLAG 族，213）
      f122_set(3);
    } else if (f122() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「行了行了，贴着蹭两下就够交差了吧……！」`);
      await era.printAndWait(`${target_name}满脸不情愿地贴上来，胡乱磨蹭了几下就想蒙混过关……`);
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
        await era.printAndWait(`「要我把脑袋摘下来含自己下面？嘁，亏你想得出来。」`);
        await era.printAndWait(
          `${target_name}嘴上拒得干脆，手却已经搭在脖颈边僵持了半天……`,
        );
      } else {
        await era.printAndWait(`「让我摘下头来自己舔自己？开什么国际玩笑！」`);
        await era.printAndWait(
          `${target_name}气呼呼地把脸别到一边，手指抠紧床单，压根不肯碰自己脖颈一下……`,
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
      await era.printAndWait(
        f135_penis
          ? `「啊哈……原来自己伺候自己这么顺手，论嘴上功夫果然还是我自己最懂自己♪」`
          : `「啊哈……自己舔自己居然这么带劲，谁都比不上我自己的舌头嘛♪」`,
      );
      await era.printAndWait(
        `${target_name}利落地把脑袋摘下来稳稳捧在掌心，娴熟得就像早就演练过无数遍……`,
      );
      f135_set(6);
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (f135() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「嗯哼，这角度挑得真准，果然还是我自己最拿手♪」`);
      await era.printAndWait(
        `${target_name}一边卖力舔弄，一边得意地斜睨过来，摆明了在等你的夸奖……`,
      );
      f135_set(5);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      era.get(`abl:${target}:31`) >= 3 &&
      (f135() <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人，睁大眼看好了，这一手我保准做得漂漂亮亮♪」`);
      await era.printAndWait(
        `${target_name}故意把脑袋捧高了些，动作里透着一股不服输的逞强……`,
      );
      f135_set(4);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f135() <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「既然是主人的命令，我就照做一次。但别指望我会叫出声来。」`);
      await era.printAndWait(
        `${target_name}咬着牙摘头照做，喉间却还是不争气地漏出了一点轻喘……`,
      );
      f135_set(3);
    } else if (f135() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「少开玩笑了！这么丢人的把戏，我才不演给你看……！」`);
      await era.printAndWait(`${target_name}抱紧膝盖坐在原地，硬邦邦地一步也不肯让步……`);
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
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「${f150_name}？嘁，你还真敢拿捏我的软肋啊。」`);
      await era.printAndWait(
        `被戳中隐秘软肋的${target_name}把脸绷得死紧，手指却先不自觉攥住了衣角……`,
      );
      f150_set(1);
      return 0;
    }
    if (
      era.get(`talent:${target}:76`) === 1 &&
      era.get(`abl:${target}:40`) >= 5 &&
      (f150() <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「啊哈……算你狠，被按着${f150_name}伺候确实爽翻了，我认账♪」`);
      await era.printAndWait(
        `${target_name}干脆利落地把${f150_name}迎了上去，刚才端着的架子早被抛到了九霄云外……`,
      );
      f150_set(6);
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (f150() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「嗯哼，碰${f150_name}的手感不错嘛……继续，可别停在这种不上不下的地方♪」`);
      await era.printAndWait(
        `${target_name}的呼吸骤然急促起来，嘴上却仍摆出一副游刃有余的架势……`,
      );
      f150_set(5);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      era.get(`abl:${target}:40`) >= 3 &&
      (f150() <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人……只、只准这一次，照着您的心意弄${f150_name}吧……」`);
      await era.printAndWait(`话一出口，${target_name}自己倒先别开了脸，耳尖红得发烫……`);
      f150_set(4);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f150() <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「既然连${f150_name}都被主人看穿了，那我也只能大方认栽了。」`);
      await era.printAndWait(
        `${target_name}任由你摆布，手指却仍不服输似地揪着你的袖口不放……`,
      );
      f150_set(3);
    } else if (f150() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「你从哪儿打听来的${f150_name}……！少拿这个得意，别碰我！」`);
      await era.printAndWait(
        `被顺着${f150_name}伺候的${target_name}身体反应比谁都诚恳，嘴上却比谁都硬气……`,
      );
      f150_set(2);
    }
    return 0;
  }

  // ============================================================
  // COM18 / 47 / 48 / 49 —— K1 原先一条分支都没有（覆盖矩阵实测缺格）。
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
          await era.printAndWait(`「啊哈，这水温调得挺像样嘛，就照这个力度冲吧♪」`);
          await era.printAndWait(
            `${target_name}仰起脸迎上温热的水流，湿发贴在颈侧，嘴上挑三拣四，身子却自觉往水柱底下凑……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「嗯，水温刚刚好，算你有两下子，那就交给你冲吧♪」`);
          await era.printAndWait(
            `${target_name}原本站得笔直，被热水一淋才舒展开肩膀，亮晶晶的眼睛始终盯着你……`,
          );
        } else {
          await era.printAndWait(`「谁准你直接开水的……！我自己长了手，会自己洗！」`);
          await era.printAndWait(
            `${target_name}抬手想挡，却被水流淋得睁不开眼，最终还是被按进了水柱底下……`,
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
        await era.printAndWait(`「嗯哼，再往下冲一点嘛，那儿我自己懒得动手，刚好交给你♪」`);
        await era.printAndWait(
          `${target_name}挺着腰主动往前凑了凑，任由温水冲刷脊背，喉间逸出惬意的轻喘……`,
        );
        // CFLAG:215  = 6（变量语义：CFLAG 族，215）
        f18_set(6);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (f18() <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哼，被你亲手伺候洗澡这种事，我可不会到处显摆的♪」`);
        await era.printAndWait(
          `${target_name}紧盯着你的手，被水汽熏得泛红的脸颊却始终没移开……`,
        );
        // CFLAG:215  = 5（变量语义：CFLAG 族，215）
        f18_set(5);
      } else if (mark2 === 3 && (f18() <= 3 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(`「哼，爱怎么冲随你便，权当白赚一回免费搓澡好了……」`);
        await era.printAndWait(
          `${target_name}别过脸摆出高傲架势，热水冲过肩头时才悄悄松下了劲……`,
        );
        // CFLAG:215  = 4（变量语义：CFLAG 族，215）
        f18_set(4);
      } else if (mark2 === 2 && (f18() <= 2 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(`「唔……！水这么烫，你是故意整我的吧……！」`);
        await era.printAndWait(
          `${target_name}缩了缩脖子，皮肤被冲得一片泛红，却偏要倔强地站在原地没退半步……`,
        );
        // CFLAG:215  = 3（变量语义：CFLAG 族，215）
        f18_set(3);
      } else if (f18() <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「别拿花洒对着我乱冲啊……！」`);
        await era.printAndWait(
          `${target_name}偏开头硬挨着水流，一被你的手碰到便整个人警觉地绷紧……`,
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
      await era.printAndWait(`「这就关水了？我还没冲够呢，真小气♪」`);
      await era.printAndWait(
        `${target_name}站在朦胧水汽里浑身滴水，回头瞧你时眼底满是意犹未尽……`,
      );
      // CFLAG:215  = 6（变量语义：CFLAG 族，215）
      f18_set(6);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f18() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「这就洗完啦？身上还哗啦啦滴水呢，接下来该你帮我擦干了吧♪」`);
      await era.printAndWait(
        `${target_name}抱起双臂立在水汽中，湿漉漉的发梢正一滴滴往下落水……`,
      );
      // CFLAG:215  = 5（变量语义：CFLAG 族，215）
      f18_set(5);
    } else if (mark2 === 3 && (f18() <= 3 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「关了就关了呗……哼，正好省得烦心……」`);
      await era.printAndWait(`${target_name}潇洒地甩了甩滴水的发梢，偏过头没再瞧你……`);
      // CFLAG:215  = 4（变量语义：CFLAG 族，215）
      f18_set(4);
    } else if (mark2 === 2 && (f18() <= 2 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「哈……总算消停了，差点被你冲成落汤鸡……」`);
      await era.printAndWait(
        `${target_name}长吁一口气，浑身湿淋淋地站着，耳根却红得透亮……`,
      );
      // CFLAG:215  = 3（变量语义：CFLAG 族，215）
      f18_set(3);
    } else if (f18() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「啧……全湿透了，真麻烦……」`);
      await era.printAndWait(
        `${target_name}把湿透的衣料胡乱拢了拢，冷哼一声别过头去……`,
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
          await era.printAndWait(`「呵，拿这身拘束衣来锁我？绑紧点嘛，我可没打算逃♪」`);
          await era.printAndWait(
            `${target_name}干脆地把双臂伸进长袖，还回头催促了一声，半点慌乱也没有……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「这下双手彻底被封死了呢……接下来想怎么玩，我奉陪到底♪」`);
          await era.printAndWait(
            `${target_name}爽快地举起双臂配合，等长袖紧紧裹住身子时，脸颊还是倏地红了……`,
          );
        } else {
          await era.printAndWait(`「放开！用拘束衣捆人算什么本事，有种解开跟我单挑……！」`);
          await era.printAndWait(
            `${target_name}剧烈挣扎了两下，最终还是被强行把双臂塞进了长袖里……`,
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
        await era.printAndWait(`「再拉紧点！皮带紧紧箍在身上的感觉，我挺受用的♪」`);
        await era.printAndWait(
          `${target_name}在袖筒里活动了下指尖，随着束带猛地收紧，喉间立刻逸出一声兴奋的闷哼……`,
        );
        // CFLAG:216  = 6（变量语义：CFLAG 族，216）
        f47_set(6);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (f47() <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「手臂全被反扣到背后去了呢……这下只能乖乖听你发落啦♪」`);
        await era.printAndWait(
          `${target_name}试探着挣了挣，见束袖纹丝不动，只好红着脸低下头……`,
        );
        // CFLAG:216  = 5（变量语义：CFLAG 族，216）
        f47_set(5);
      } else if (mark2 === 3 && (f47() <= 3 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「哼，爱怎么捆随你便，反正靠蛮力我也扯不开这玩意儿……」`);
        await era.printAndWait(
          `${target_name}不再白费力气，抬着下巴站在原地，嘴硬归嘴硬，身子倒是老实认了……`,
        );
        // CFLAG:216  = 4（变量语义：CFLAG 族，216）
        f47_set(4);
      } else if (mark2 === 2 && (f47() <= 2 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(`「唔……！这袖子太结实了……胳膊完全动弹不得……！」`);
        await era.printAndWait(
          `${target_name}拧着肩膀连续试了好几次，可越是使劲挣扎，束带反倒勒得越紧……`,
        );
        // CFLAG:216  = 3（变量语义：CFLAG 族，216）
        f47_set(3);
      } else if (f47() <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「快给我松开……！」`);
        await era.printAndWait(
          `${target_name}被死死裹在拘束衣里，气得连踢了两脚，眼眶也急红了……`,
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
      await era.printAndWait(`「这就解开了？我还觉得被捆着挺刺激的呢♪」`);
      await era.printAndWait(
        `${target_name}揉着被勒红的手腕，语气里透着明晃晃的意犹未尽……`,
      );
      // CFLAG:216  = 6（变量语义：CFLAG 族，216）
      f47_set(6);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f47() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「这就过关啦？我还以为你会多绑一会儿呢♪」`);
      await era.printAndWait(
        `${target_name}放下双臂活动着肩膀，轻松之余又隐约带着点失落……`,
      );
      // CFLAG:216  = 5（变量语义：CFLAG 族，216）
      f47_set(5);
    } else if (mark2 === 3 && (f47() <= 3 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「总算解开了……哼，我可没求过你……」`);
      await era.printAndWait(
        `${target_name}甩了甩发酸的手臂，特意别过脸没让你瞧清表情……`,
      );
      // CFLAG:216  = 4（变量语义：CFLAG 族，216）
      f47_set(4);
    } else if (mark2 === 2 && (f47() <= 2 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「嘶……胳膊都勒麻了，真够狠的……」`);
      await era.printAndWait(
        `${target_name}垂着手臂缓了好一会儿，才慢慢把僵硬的手指舒展开……`,
      );
      // CFLAG:216  = 3（变量语义：CFLAG 族，216）
      f47_set(3);
    } else if (f47() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「总算挣脱这身破衣服了……！」`);
      await era.printAndWait(
        `${target_name}一把甩开长袖，警觉地倒退两步，胸口剧烈起伏着……`,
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
        await era.printAndWait(`「尽管踩吧，用力碾下来！瞧见没，我这根早就硬得等你踩了♪」`);
        await era.printAndWait(
          `${target_name}主动把腰往你脚底顶上去，仰头喘息着，脸上全是挑衅般的兴奋……`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「居然直接拿脚踩我那里啊……行，既然是你，我接招就是了♪」`);
        await era.printAndWait(
          `${target_name}盯着落下的鞋底一动未躲，深吸一口气，闭上眼稳稳迎了上去……`,
        );
      } else {
        await era.printAndWait(`「喂、你疯了吗？！不许拿脚踩我下面，快拿开！」`);
        await era.printAndWait(
          `${target_name}猛地往后缩，脚踝却被死死按住，鞋底压上的刹那整个人都僵住了……`,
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
      await era.printAndWait(`「哈啊……就这点重量？再踩重一点，碾狠一点我也扛得住♪」`);
      await era.printAndWait(
        `${target_name}自己挺起腰迎合着脚底的碾压，爽得语不成句，眼角泛起水光……`,
      );
      // CFLAG:217  = 6（变量语义：CFLAG 族，217）
      f48_set(6);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f48() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「被你踩成这样居然还越踩越硬……算我彻底栽在你手里了♪」`);
      await era.printAndWait(
        `${target_name}用手背遮住发烫的脸，腰胯却紧贴着鞋底一寸也没挪开……`,
      );
      // CFLAG:217  = 5（变量语义：CFLAG 族，217）
      f48_set(5);
    } else if (mark2 === 3 && (f48() <= 3 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「哼，爱怎么踩随你便……这点痛我还不放在眼里……」`);
      await era.printAndWait(`${target_name}死死咬着牙硬撑不肯出声，双膝却已控制不住地发抖……`);
      // CFLAG:217  = 4（变量语义：CFLAG 族，217）
      f48_set(4);
    } else if (mark2 === 2 && (f48() <= 2 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「唔……！别拿脚尖瞎碾啊……疼死了……！」`);
      await era.printAndWait(`${target_name}的腰猛地往上一弹，随即又被强行按回了原地……`);
      // CFLAG:217  = 3（变量语义：CFLAG 族，217）
      f48_set(3);
    } else if (f48() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「拿开你的臭脚！别往我身上踩！」`);
      await era.printAndWait(
        `${target_name}拼命扭身想躲，鞋底一落下来便疼得脸色煞白……`,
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
          await era.printAndWait(`「尽管插进来通电吧，我后面早就准备好看你出招了♪」`);
          await era.printAndWait(
            `${target_name}主动抬高腰臀，冰凉的电极刚一滑入，喉间便滚出一声发颤的轻哼……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「居然要把通电的玩意儿塞进来……行吧，我可不会临阵退缩♪」`);
          await era.printAndWait(
            `${target_name}身子一缩，还是咬牙把腰沉了下来，十指死死抠着床沿……`,
          );
        } else {
          await era.printAndWait(`「住手！拿带电的铁疙瘩往后面捅，你是想电熟我吗？！」`);
          await era.printAndWait(
            `${target_name}拼命夹紧臀瓣反抗，被强行掰开塞入时，气急的泪水先掉了下来……`,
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
        await era.printAndWait(`「啊哈……电流再调大一档！麻得整条脊骨都在跳，太痛快了♪」`);
        await era.printAndWait(
          `${target_name}的腰肢不受控地高频抽搐，嗓音都变了调，嘴上还在叫嚣着要更强……`,
        );
        // CFLAG:218  = 6（变量语义：CFLAG 族，218）
        f49_set(6);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (f49() <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔嗯……里面一跳一跳地发麻……真是拿你没办法♪」`);
        await era.printAndWait(
          `${target_name}把发烫的脸埋进臂弯，腰肢却悄悄朝你的方向抬高了些……`,
        );
        // CFLAG:218  = 5（变量语义：CFLAG 族，218）
        f49_set(5);
      } else if (mark2 === 3 && (f49() <= 3 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(`「哼，区区这点电流，我咬咬牙照样扛得住……」`);
        await era.printAndWait(
          `${target_name}把牙关咬得咯吱作响，指尖将身下的布料攥出了深深的褶皱……`,
        );
        // CFLAG:218  = 4（变量语义：CFLAG 族，218）
        f49_set(4);
      } else if (mark2 === 2 && (f49() <= 2 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(`「唔……！里面一阵阵发麻……快把开关关掉……！」`);
        await era.printAndWait(
          `${target_name}的腰肢受惊似地一缩，被按住后才慢慢卸下力道……`,
        );
        // CFLAG:218  = 3（变量语义：CFLAG 族，218）
        f49_set(3);
      } else if (f49() <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「快给我拔出去……！」`);
        await era.printAndWait(
          `${target_name}死命夹紧双腿想把电极挤出去，却被牢牢按住腰动弹不得……`,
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
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「这就拔出来啦？我才刚习惯那股麻劲儿呢♪」`);
      await era.printAndWait(
        `${target_name}的腰还半悬在空中，后穴骤然一空，反倒不甘心似地轻扭了一下……`,
      );
      // CFLAG:218  = 6（变量语义：CFLAG 族，218）
      f49_set(6);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f49() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「这就结束啦？怎么样，我刚才扛得还算漂亮吧♪」`);
      await era.printAndWait(`${target_name}慢慢把身子放平，胸口起伏着，呼吸还没彻底平复……`);
      // CFLAG:218  = 5（变量语义：CFLAG 族，218）
      f49_set(5);
    } else if (mark2 === 3 && (f49() <= 3 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「总算拔出去了……哼，也就这点威力嘛……」`);
      await era.printAndWait(
        `${target_name}喘匀了气才并拢双腿，撇了撇嘴没再多话……`,
      );
      // CFLAG:218  = 4（变量语义：CFLAG 族，218）
      f49_set(4);
    } else if (mark2 === 2 && (f49() <= 2 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「哈啊……总算把那鬼东西拔出来了……」`);
      await era.printAndWait(
        `${target_name}整个人脱力地塌了下去，腰臀间仍余麻未消地一阵阵轻颤……`,
      );
      // CFLAG:218  = 3（变量语义：CFLAG 族，218）
      f49_set(3);
    } else if (f49() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「总算……熬过去了……」`);
      await era.printAndWait(
        `${target_name}赌气似地侧过身把脸藏进臂弯，半天没再理你……`,
      );
      // CFLAG:218  = 2（变量语义：CFLAG 族，218）
      f49_set(2);
    }
    return 0;
  }

  return 0;
}

/**
 * dog_kojo_1：兽奸 PLAY 的专用口上（`TEQUIP:89` 生效时由
 * `kojo_message_com_1` 头部检查岔入，见 `:1321-1324`）。
 *
 * 与 `kojo_message_com_1` 同构：SELECTCOM
 * 0/1/5/6/9/21/27/30/31/34/37/43/56 各支 + 牝犬（`TALENT:136`）分档，
 * CFLAG 计数器与主 COM_1 对应指令**共用同一存储**（301=爱抚、302=舔阴、
 * 306=胸爱抚、307=接吻、310=舔肛、322=背后位、328=背后位肛交、331=手淫、
 * 332=口交_奴、335=骑乘位、338=肛门侍奉、344=眼罩、357=交谈，
 * 兽奸眼罩取下时另写 444）。
 *
 * == 原状与本次（操作者 2026-10-15 / 本批 dog_kojo 补全）==
 *
 * 原版 `EVENT_K1_自信家.ERB` 的 `@DOG_KOJO_1`（:5583-6470）**大面积留白**
 * —— `PRINTFORMW` / `PRINTFORML` 只有关键字、后面一个字都没有（79 处），
 * 移植时按原样落成了**空串的输出调用**。本次按 K5 `DOG` 层
 * （`kojo-k5-thicken.js:1798-1817`）定下的同一套规格把这 **79 处空串补齐**
 * （原版有词的那 98 处**一字未动**），只改字面量。
 *
 * == 基调（操作者拍板，同 `DOG` 表）==
 *
 * 比普通调教**更沉**：**抗拒 → 认命 → 麻木 → 反过来迎合**。
 * 六档判据照原分支（`talent:136` 最沉 / `76 淫乱` / `85 爱慕` /
 * `mark:2`（或 `ABL`）阶梯 / 其余最低档），低档是「还在求人把这只畜生拉开」，
 * 最沉档是「反过来迎合」。
 *
 * == 语感（K1 自信家；取自本文件 `kojo_message_com_1` 正文与
 * `self_kojo_k1`，与 `kojo-newplay-k1.js:8-14` 的语感注释同源）==
 *
 * 自称 **我**、称调教者 **主人**（`talent:85/76/136` 侧的位阶）/ **你**（低档）；
 * **张扬爱表现、有话直说**，句尾多 **♪ / ～ / ♡**，全角空格 `　` 分小句。
 * **不是** K5 玛奥那种乡下腔（`呐`/`啦`）、不是 K10 的旁白分析腔（`人家`）、
 * 也不带 K0 的柔顺「请…就好」—— **不与别的性格串词**。
 *
 * **K1 独有的落法**（这一层与别家差最多的就是它）：
 *
 *   - **连失守都要嘴硬**：身体先认了、嘴上还咬着「谁、谁要承认啊…！」
 *     「…不、不是我动的…是腰自己…」——是**不服气的嘴硬**，不是别家的怯或憨。
 *   - **「认命」= 不服气地认**：「…唔、随你吧。这种时候还讲什么先来后到…」。
 *   - **最高档（`talent:136`）不是求、是她接管并表现**：开始指挥、点评、
 *     炫耀自己受得住（「看好了♪　这个角度最舒服…我一边动一边教给你哟～」
 *     「别动、看我表现♪」）—— **高亢张扬的掌控**，不是安静下达、也不是妖艳。
 *
 * 补全台账：`_codex_audit/incomplete/_k1_dog_fill.cjs`（逐行号锚定）；
 * 空串扫描 `_k1-dog-scan.cjs`；批次验收 `dog-kojo-audit.cjs`。
 *
 * @param {(n: number) => number} [rand] RAND:N 随机源（骑乘位 / 背后位等分支用）
 * @returns {Promise<number>} 0
 */
async function dog_kojo_1(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const target_name = chara_callname(target);
  const master_name = chara_name(MASTER);
  const sc = () => self_call(target);

  if (era_flag.selectcom === 0) {
    if (chara(target).kojo.爱抚 === 0) {
      if (era.get(`mark:${target}:2`) >= 2) {
        await era.printAndWait(`「喂、拿开啊……狗的舌头凑过来干嘛……」`);
      } else {
        await era.printAndWait(`「滚开！别往我身上凑！」`);
      }
      // CFLAG:301  = 1（变量语义：CFLAG 族，301）
      chara(target).kojo.爱抚 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        (chara(target).kojo.爱抚 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哈、挺会舔的嘛${heart(1)}再来，照着这里多舔几下！」`);
        // CFLAG:301  = 7（变量语义：CFLAG 族，301）
        chara(target).kojo.爱抚 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.爱抚 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啧……粗糙的舌头这么一舔，感觉还怪上头的……」`);
        // CFLAG:301  = 6（变量语义：CFLAG 族，301）
        chara(target).kojo.爱抚 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.爱抚 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜……被它舔着，怎么总觉得心里发痒……」`);
        // CFLAG:301  = 5（变量语义：CFLAG 族，301）
        chara(target).kojo.爱抚 = 5;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (chara(target).kojo.爱抚 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……皮肤怎么越来越敏锐了，风一吹都受不了……」`);
        // CFLAG:301  = 4（变量语义：CFLAG 族，301）
        chara(target).kojo.爱抚 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 2 &&
        (chara(target).kojo.爱抚 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呜、别乱蹭啊！」`);
        // CFLAG:301  = 3（变量语义：CFLAG 族，301）
        chara(target).kojo.爱抚 = 3;
      } else if (
        ((era.get(`mark:${target}:2`) || 0) <= 1) &&
        (chara(target).kojo.爱抚 <= 1 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「开什么玩笑……谁来把这家伙拉开啊……」`);
        // CFLAG:301  = 2（变量语义：CFLAG 族，301）
        chara(target).kojo.爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 1) {
    if (chara(target).kojo.舔阴 === 0) {
      if (era.get(`talent:${target}:0`) === 1) {
        await era.printAndWait(`「初、初次就要用嘴……？喂、那里可是处女啊……！谁、谁要答应这种事……！」`);
      } else {
        await era.printAndWait(`「讨厌啦……！它才消停一会儿，怎么又来舔……是想让我连羞耻都忘掉吗……！」`);
      }
      // CFLAG:302  = 1（变量语义：CFLAG 族，302）
      chara(target).kojo.舔阴 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        (chara(target).kojo.舔阴 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「再深一点♪对、就是那里！哪里最舒服，我一边被舔一边报给你听${heart(1)}」`);
        // CFLAG:302  = 6（变量语义：CFLAG 族，302）
        chara(target).kojo.舔阴 = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.舔阴 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啊啊……舌头好烫……它还没闹够吗……那我就叫、叫到它停下为止♪」`);
        // CFLAG:302  = 5（变量语义：CFLAG 族，302）
        chara(target).kojo.舔阴 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.舔阴 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「……只有主人的舌头碰的时候，我才觉得自己还是个人……再、再多一会儿……」`);
        // CFLAG:302  = 4（变量语义：CFLAG 族，302）
        chara(target).kojo.舔阴 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (chara(target).kojo.舔阴 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「……呜、为什么……明明是被狗弄过的地方，舌头一碰腰就自己抬起来了……」`);
        // CFLAG:302  = 3（变量语义：CFLAG 族，302）
        chara(target).kojo.舔阴 = 3;
      } else if (chara(target).kojo.舔阴 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不要……！别用嘴碰那里……！我、我自己都不敢看啊……！」`);
        // CFLAG:302  = 2（变量语义：CFLAG 族，302）
        chara(target).kojo.舔阴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 5) {
    if (chara(target).kojo.胸爱抚 === 0) {
      if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「主人……要摸就摸吧……反正这胸口、早就被它蹭得没感觉了……」`);
      } else {
        await era.printAndWait(`「别碰……！那种地方、刚刚还被那条狗的鼻子顶过……！脏啊……！」`);
      }
      // CFLAG:TARGET:306  = 1（变量语义：CFLAG 族，TARGET:306）
      chara(target).kojo.胸爱抚 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        (chara(target).kojo.胸爱抚 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「摸吧摸吧♪就用手心这么揉……对、就是这样！我很清楚哪里最经不起揉${heart(1)}」`);
        // CFLAG:306  = 6（变量语义：CFLAG 族，306）
        chara(target).kojo.胸爱抚 = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.胸爱抚 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啊啊……好舒服……再多揉一点、捏着揉也行……我还要♪」`);
        // CFLAG:306  = 5（变量语义：CFLAG 族，306）
        chara(target).kojo.胸爱抚 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.胸爱抚 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「……主人的手……只有这样揉的时候，这里才不像一块肉……再多一会儿……」`);
        // CFLAG:306  = 4（变量语义：CFLAG 族，306）
        chara(target).kojo.胸爱抚 = 4;
      } else if (
        era.get(`abl:${target}:1`) >= 3 &&
        (chara(target).kojo.胸爱抚 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「……呜、被它弄的时候都没这样……你手一放上来、乳头就自己硬了……」`);
        // CFLAG:306  = 3（变量语义：CFLAG 族，306）
        chara(target).kojo.胸爱抚 = 3;
      } else if (chara(target).kojo.胸爱抚 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不要……！别碰我的胸口……！我才不要在这种时候被摸……！」`);
        // CFLAG:306  = 2（变量语义：CFLAG 族，306）
        chara(target).kojo.胸爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 6) {
    if (chara(target).kojo.接吻 === 0 && game.train.初吻与自我口上) {
      if (era.get(`talent:${target}:136`) === 1) {
        await era.printAndWait(`「初吻……？哈，用这种刚被它舔过的嘴吗♪主人，这也算数吗！」`);
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「唔……嘴里还留着它的味道……就这样亲过来、你也真是够可以的♪」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……第一次的吻、是这个味道啊……主人、你别露出那种表情……」`);
      } else {
        await era.printAndWait(`「唔……！不要……！嘴里、嘴里还留着狗的味道……！别亲……！」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      chara(target).kojo.接吻 = 1;
      return 0;
    } else if (chara(target).kojo.接吻 === 0) {
      if (era.get(`talent:${target}:136`) === 1) {
        await era.printAndWait(`「亲吧♪反正这张嘴现在什么都能吞下去……主人的舌头，我等着呢！」`);
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「唔……嗯……再深一点……嘴里被搅得、连刚才的事都想不起来了♪」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「……唔、是主人的味道……嘴里那么脏、你也亲得下去……」`);
      } else {
        await era.printAndWait(`「唔……！不行……！刚被它弄过的嘴、怎么能接吻……！放开……！」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      chara(target).kojo.接吻 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        (chara(target).kojo.接吻 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「来吧主人♪今天换我亲到你站不稳！看好了，别躲哟♪」`);
        // CFLAG:307  = 6（变量语义：CFLAG 族，307）
        chara(target).kojo.接吻 = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.接吻 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……嗯……还要……舌头再进来一点、我还没够♪」`);
        // CFLAG:307  = 5（变量语义：CFLAG 族，307）
        chara(target).kojo.接吻 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.接吻 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「……唔、只有和主人接吻的时候……我才觉得自己是在被人疼着……」`);
        // CFLAG:307  = 4（变量语义：CFLAG 族，307）
        chara(target).kojo.接吻 = 4;
      } else if (
        era.get(`abl:${target}:10`) >= 2 &&
        (chara(target).kojo.接吻 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「……唔、随你吧。这种时候还讲什么先来后到……」`);
        // CFLAG:307  = 3（变量语义：CFLAG 族，307）
        chara(target).kojo.接吻 = 3;
      } else if (chara(target).kojo.接吻 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「不要……！我嘴里还全是它的味道……！这种时候接吻、我才不要……！」`);
        // CFLAG:307  = 2（变量语义：CFLAG 族，307）
        chara(target).kojo.接吻 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 9) {
    if (chara(target).kojo.舔肛 === 0) {
      if (era.get(`talent:${target}:136`) === 1) {
        await era.printAndWait(`「舔那里……？好啊♪反正后面早就被它开了，主人随便舔！」`);
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「唔……那里也要舔吗……这条狗还真不挑地方……」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「……主人、那里……刚被它弄完……脏的……别舔……」`);
      } else {
        await era.printAndWait(`「不要……！那里、那里是狗用过的地方……！绝对不行……！」`);
      }
      // CFLAG:TARGET:310  = 1（变量语义：CFLAG 族，TARGET:310）
      chara(target).kojo.舔肛 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        (chara(target).kojo.舔肛 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「往里面一点♪就是那里！被舔得腰都在抖，你也看见了吧${heart(1)}」`);
        // CFLAG:310  = 6（变量语义：CFLAG 族，310）
        chara(target).kojo.舔肛 = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.舔肛 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啊啊……舌头钻进来了……好奇怪……可是、还想要♪」`);
        // CFLAG:310  = 5（变量语义：CFLAG 族，310）
        chara(target).kojo.舔肛 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.舔肛 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「……主人……为什么连这种地方都……呜、别让我叫出声……」`);
        // CFLAG:310  = 4（变量语义：CFLAG 族，310）
        chara(target).kojo.舔肛 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (chara(target).kojo.舔肛 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「……呜、明明是狗用过的地方……舌头一碰、后面就自己缩起来了……」`);
        // CFLAG:310  = 3（变量语义：CFLAG 族，310）
        chara(target).kojo.舔肛 = 3;
      } else if (chara(target).kojo.舔肛 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「不要……！住手……！那里刚被狗弄过，你还……！」`);
        // CFLAG:310  = 2（变量语义：CFLAG 族，310）
        chara(target).kojo.舔肛 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 21) {
    if (chara(target).kojo.背后位 === 0) {
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(
            `「来吧！趴成母狗的样子，这才是正经交尾！${sc()}的第一次就赏给它了！」`,
          );
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「${sc()}现在这副样子，活脱脱就是个变态吧……」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「主人……让人干这种变态事，你也真下得去手……」`);
        } else {
          await era.printAndWait(`「住手！滚开啊！别拿那种东西往里顶！」`);
        }
      } else {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(
            `「哈、交尾了！趴着像母狗一样真干起来了！汪！汪汪！」`,
          );
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「狗的东西……形状和人的完全不一样，顶得里面发胀……」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「狗的肉棒滚烫又粗糙……塞进来感觉怪透了……」`);
        } else {
          await era.printAndWait(`「不要！快停下！叫这畜生从我背上滚下去！」`);
        }
      }
      // CFLAG:322  = 1（变量语义：CFLAG 族，322）
      chara(target).kojo.背后位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        (chara(target).kojo.背后位 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「哈、交尾了！趴着像母狗一样真干起来了！汪！汪汪！」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「连人都不当了！${sc()}现在就是条彻头彻尾的母狗！」`,
          );
        } else {
          await era.printAndWait(
            `「最喜欢野兽的肉棒了……当母狗以后，没它插进来根本受不了啊……」`,
          );
        }
        // CFLAG:322  = 7（变量语义：CFLAG 族，322）
        chara(target).kojo.背后位 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.背后位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「狗的肉棒顶到最深处了……喂，这玩意儿卡进去不会拔不出来吧……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「哈啊……这根野兽肉棒又粗又烫，把里面撑得满满的……居然还挺带劲！」`);
        } else {
          await era.printAndWait(`「唔……别撞那么狠！狗的东西胀得这么厉害，腰都要被顶散架了……」`);
        }
        // CFLAG:322  = 6（变量语义：CFLAG 族，322）
        chara(target).kojo.背后位 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.背后位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「被狗从后面顶着……主人还在旁边看着，我真是没脸见人了……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「呜……明明只想让主人碰的……为什么偏偏是条狗插进来……」`);
        } else {
          await era.printAndWait(`「狗的东西在里面一跳一跳的……主人，你真打算把我彻底交给它吗……」`);
        }
        // CFLAG:322  = 5（变量语义：CFLAG 族，322）
        chara(target).kojo.背后位 = 5;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (chara(target).kojo.背后位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……可恶，明明是条畜生，里面怎么自己缩着迎上去了……」`);
        // CFLAG:322  = 4（变量语义：CFLAG 族，322）
        chara(target).kojo.背后位 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (chara(target).kojo.背后位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「痛痛痛！这畜生的爪子按得背都快破皮了！」`);
        // CFLAG:322  = 3（变量语义：CFLAG 族，322）
        chara(target).kojo.背后位 = 3;
      } else if (chara(target).kojo.背后位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「滚开！别压上来！谁要被狗从后面弄啊！」`);

        // CFLAG:322  = 2（变量语义：CFLAG 族，322）
        chara(target).kojo.背后位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 27) {
    if (chara(target).kojo.背后位肛交 === 0) {
      if (era.get(`talent:${target}:136`) === 1) {
        await era.printAndWait(`「走后面吗？行啊，早就张开等着了♪」`);
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「行吧……用后面伺候它就行了对吧？看我怎么夹住它！」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「……知道了。既然主人要看，用后面接住就是了……」`);
      } else {
        await era.printAndWait(`「喂、等等！搞错了吧！快看那畜生往哪儿顶呢！」`);
      }
      // CFLAG:TARGET:328  = 1（变量语义：CFLAG 族，TARGET:328）
      chara(target).kojo.背后位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.背后位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「唔嗯……后面都要被撑成畜生肉棒的形状了……干脆就当狗专用的洞好了♪」`,
          );
        } else {
          await era.printAndWait(`「嗯啊……后面被狗肉棒撞得发麻……要、要去了♪」`);
        }
        // CFLAG:328  = 7（变量语义：CFLAG 族，328）
        chara(target).kojo.背后位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.背后位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「可恶……被狗捅着后面居然有感觉了……腰发软了……」`);
        } else {
          await era.printAndWait(`「住手！别再往里顶了……再这么捅下去我真要变成变态了！」`);
        }
        // CFLAG:328  = 6（变量语义：CFLAG 族，328）
        chara(target).kojo.背后位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.背后位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「后面又胀又烫……主人，我这里到底怎么回事啊……」`);
        } else {
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「居然被条狗弄得浑身发软……别看啊，主人……」`);
        }
        // CFLAG:328  = 5（变量语义：CFLAG 族，328）
        chara(target).kojo.背后位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.背后位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「不行……再被它这么顶下去，后面真要被弄坏了……」`);
        // CFLAG:328  = 4（变量语义：CFLAG 族，328）
        chara(target).kojo.背后位肛交 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (chara(target).kojo.背后位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔啊……别再让这畜生折腾${sc()}的后面了……太变态了……」`,
        );
        // CFLAG:328  = 3（变量语义：CFLAG 族，328）
        chara(target).kojo.背后位肛交 = 3;
      } else if (
        chara(target).kojo.背后位肛交 <= 1 ||
        game.kojo.口上开关 === 2
      ) {
        await era.printAndWait(`「痛死了……撑得喘不过气……快拔出去……」`);
        // CFLAG:328  = 2（变量语义：CFLAG 族，328）
        chara(target).kojo.背后位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 30) {
    if (chara(target).kojo.手淫 === 0) {
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「哇……手刚握上去，这玩意儿就在掌心里一跳一跳的！」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「唔……烫得要命，还在手里一抽一抽的……主人你非要我看这个吗……」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「行行行，帮它撸出来就行了吧……真是的……」`);
      } else {
        await era.printAndWait(`「呕……又黏又臭，脏死了！谁要摸这种东西啊！」`);
      }
      // CFLAG:TARGET:331  = 1（变量语义：CFLAG 族，TARGET:331）
      chara(target).kojo.手淫 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        (chara(target).kojo.手淫 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「哈啊……这股野兽的腥臊味直往脑子里钻，闻得人发晕呢♪」`);
        } else {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「舒服吧？看好了，接下来手速还要加快哟♪」`);
        }
        // CFLAG:331  = 7（变量语义：CFLAG 族，331）
        chara(target).kojo.手淫 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        (chara(target).kojo.手淫 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「手心里滑腻腻又滚烫……居然有点上瘾是怎么回事……」`);
        } else {
          await era.printAndWait(`「哼，伺候畜生我也能拿第一！你看它这不是立刻就翘起来了嘛！」`);
        }
        // CFLAG:331  = 6（变量语义：CFLAG 族，331）
        chara(target).kojo.手淫 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (chara(target).kojo.手淫 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「明明是狗的东西，撸着撸着我自己反而发热了……主人别笑啊……」`);
        } else {
          await era.printAndWait(`「手都酸了它还这么硬……主人，你平时也这样看我伺候吗……」`);
        }
        // CFLAG:331  = 5（变量语义：CFLAG 族，331）
        chara(target).kojo.手淫 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        (chara(target).kojo.手淫 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「握着这东西的手心直发烫……真是怪透了……」`);
        // CFLAG:331  = 4（变量语义：CFLAG 族，331）
        chara(target).kojo.手淫 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (chara(target).kojo.手淫 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「我撸、我撸就是了！别拿那种眼神催我！」`);
        // CFLAG:331  = 3（变量语义：CFLAG 族，331）
        chara(target).kojo.手淫 = 3;
      } else if (chara(target).kojo.手淫 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「呕……黏糊糊的，脏死了！」`);
        // CFLAG:331  = 2（变量语义：CFLAG 族，331）
        chara(target).kojo.手淫 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 31) {
    if (chara(target).kojo.口交_奴 === 0) {
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「不就是用嘴嘛……哼，区区一条狗，我还怕它不成！」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「主人发话了……好吧，拿出勇者的骨气，张嘴就是了……」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「别开玩笑了……把这玩意儿放嘴里，我可干不来！」`);
      } else {
        await era.printAndWait(`「滚开！别往我嘴边凑！」`);
      }
      // CFLAG:TARGET:332  = 1（变量语义：CFLAG 族，TARGET:332）
      chara(target).kojo.口交_奴 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (chara(target).kojo.口交_奴 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「狗大人的肉棒好够味♪这股野兽的腥热，舔得停不下来♪」`,
        );
        // CFLAG:332  = 7（变量语义：CFLAG 族，332）
        chara(target).kojo.口交_奴 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (chara(target).kojo.口交_奴 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔咕……吸得这么卖力，连畜生都扛不住了吧……啾噜……」`);
        // CFLAG:332  = 6（变量语义：CFLAG 族，332）
        chara(target).kojo.口交_奴 = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.口交_奴 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「唔嗯……腥得要命，可舌头偏偏卷得越来越顺手了……啾……」`);
        // CFLAG:332  = 5（变量语义：CFLAG 族，332）
        chara(target).kojo.口交_奴 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (chara(target).kojo.口交_奴 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔咕……主人看着呢，可不能在这儿露怯……啾唔……」`);
        // CFLAG:332  = 4（变量语义：CFLAG 族，332）
        chara(target).kojo.口交_奴 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (chara(target).kojo.口交_奴 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「不行、真含不进去……腥得我都快吐了！」`);
        // CFLAG:332  = 3（变量语义：CFLAG 族，332）
        chara(target).kojo.口交_奴 = 3;
      } else if (chara(target).kojo.口交_奴 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「呕……别往喉咙里顶啊……」`);
        // CFLAG:332  = 2（变量语义：CFLAG 族，332）
        chara(target).kojo.口交_奴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 34) {
    if (chara(target).kojo.骑乘位 === 0) {
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(`「母狗骑乘位……？好啊♪处女就处女，我自己坐上去！你可别眨眼哟♪」`);
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「要我自己……？这、这种事……反正是狗的形状了，谁上来不都一样……」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「……处女……要我自己动……主人、你真会挑时候……」`);
        } else {
          await era.printAndWait(`「不、不是吧……！第一次就要我……！而且那种东西……！不要啊……！」`);
        }
      } else {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(`「骑就骑♪母狗当到这份上，姿势我可熟得很！乖点，看我表现♪」`);
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「……好吧。反正已经变成这样了，我自己来……你只要看着就行……」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「……要我自己坐上去……呜、主人、你别一直盯着看……」`);
        } else {
          await era.printAndWait(`「不要……！凭什么要我自己……！这种事、我才不做……！」`);
        }
      }
      // CFLAG:TARGET:335  = 1（变量语义：CFLAG 族，TARGET:335）
      chara(target).kojo.骑乘位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        (chara(target).kojo.骑乘位 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
           await era.printAndWait(`「今天换我来伺候${dog_ref(target, 'haughty')}♪躺着别动，我叫${dog_ref(target, 'haughty')}看看什么叫受得住${heart(1)}」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「看好了♪这个角度最舒服……我一边动一边教给你！」`);
        } else {
          await era.printAndWait(`「哈……怎么样、主人？被母狗骑着的滋味……还要不要再来一次♪」`);
        }
        // CFLAG:335  = 7（变量语义：CFLAG 族，335）
        chara(target).kojo.骑乘位 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.骑乘位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.printAndWait(`「啊啊……自己动的感觉……好深……比被它压着的时候还要深♪」`);
        } else if (rand_n(3) === 0) {
          await era.printAndWait(`「唔……还要……我自己来、你别动……再深一点♪」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「腰停不下来……啊啊、这样下去我会先去的♪」`);
        } else {
          await era.printAndWait(`「哈……哈……在主人身上……它留下的味道还在里面……好舒服♪」`);
        }
        // CFLAG:335  = 6（变量语义：CFLAG 族，335）
        chara(target).kojo.骑乘位 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.骑乘位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.print(`「……呜、只要是主人、我就算自己动也愿意……」`);
        } else if (rand_n(3) === 0) {
          await era.printAndWait(`「……呜、只有这样的时候……我才觉得里面还是我自己的……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「主人……别、别看我动起来的样子……呜……」`);
        } else {
          await era.printAndWait(`「这样……可以吗……？我、我做得不好也别说出来……」`);
        }
        // CFLAG:335  = 5（变量语义：CFLAG 族，335）
        chara(target).kojo.骑乘位 = 5;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (chara(target).kojo.骑乘位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.printAndWait(`「……呜、腰自己动了……被狗弄坏了吧，一定是……」`);
        } else if (rand_n(3) === 0) {
          await era.printAndWait(`「啊啊……为什么……明明是狗留下的形状，我却自己动得更起劲……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「……不、不是我动的……是腰自己……呜……」`);
        } else {
          await era.printAndWait(`「……哈啊、又要去了……这种时候还去、我会讨厌死自己的……」`);
        }
        // CFLAG:335  = 4（变量语义：CFLAG 族，335）
        chara(target).kojo.骑乘位 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (chara(target).kojo.骑乘位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.print(`被狗用过的里面、还留着它的味道……`);
        await era.printAndWait(`「……呜、明知道是这样，为什么还要我自己动……！」`);
        // CFLAG:335  = 3（变量语义：CFLAG 族，335）
        chara(target).kojo.骑乘位 = 3;
      } else if (chara(target).kojo.骑乘位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不要……！凭什么是我……！这种事、让狗来做不就好了……！」`);
        // CFLAG:335  = 2（变量语义：CFLAG 族，335）
        chara(target).kojo.骑乘位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 37) {
    if (chara(target).kojo.肛门侍奉 === 0) {
      if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「知道啦……唔，可真要让我舔狗的后面吗？」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「喂、不是吧？你认真的？让我舔畜生的屁股？！」`);
      }
      // CFLAG:TARGET:338  = 1（变量语义：CFLAG 族，TARGET:338）
      chara(target).kojo.肛门侍奉 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (chara(target).kojo.肛门侍奉 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「来，赏它一口亲亲……才怪，直接舔上去咯！啾♪」`);
        // CFLAG:338  = 6（变量语义：CFLAG 族，338）
        chara(target).kojo.肛门侍奉 = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (chara(target).kojo.肛门侍奉 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哼，不就是舔后面嘛，看我舔得让它直哼哼！」`);
        // CFLAG:338  = 5（变量语义：CFLAG 族，338）
        chara(target).kojo.肛门侍奉 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (chara(target).kojo.肛门侍奉 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.print(`「……知道了，主人。就算对着畜生，我也会认真伺候完的……」`);
        // CFLAG:338  = 4（变量语义：CFLAG 族，338）
        chara(target).kojo.肛门侍奉 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (chara(target).kojo.肛门侍奉 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「连这种地方都要舔……这也算侍奉的一环吗……」`);
        // CFLAG:338  = 3（变量语义：CFLAG 族，338）
        chara(target).kojo.肛门侍奉 = 3;
      } else if (chara(target).kojo.肛门侍奉 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「开什么玩笑……谁要拿嘴碰那种地方啊！」`);
        // CFLAG:338  = 2（变量语义：CFLAG 族，338）
        chara(target).kojo.肛门侍奉 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 43 && era.get(`tequip:${target}:43`)) {
    if (chara(target).kojo.眼罩 === 0) {
      if (era.get(`talent:${target}:136`) === 1) {
        await era.printAndWait(`「蒙上就蒙上♪反正看不见，我也知道该怎么受着！来吧♪」`);
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「唔……看不见它在哪里……哈、这样反而更清楚里面的感觉♪」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「……看不见的话……主人、你就得一直抓着我……」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「不要……！看不见的话、我连它什么时候进来都不知道……！别蒙……！」`);
      }
      // CFLAG:TARGET:344  = 1（变量语义：CFLAG 族，TARGET:344）
      chara(target).kojo.眼罩 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        (chara(target).kojo.眼罩 <= 9 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「蒙着正好♪看不见反而更清楚被顶到哪了……主人，你看着就好${heart(1)}」`);
        // CFLAG:TARGET:344  = 10（变量语义：CFLAG 族，TARGET:344）
        chara(target).kojo.眼罩 = 10;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (chara(target).kojo.眼罩 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哈啊……看不见、又被这样弄……再来、再用力一点♪」`);
        // CFLAG:TARGET:344  = 9（变量语义：CFLAG 族，TARGET:344）
        chara(target).kojo.眼罩 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (chara(target).kojo.眼罩 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……黑漆漆的……可是身体自己知道该往哪边迎……好奇怪♪」`);
        // CFLAG:TARGET:344  = 8（变量语义：CFLAG 族，TARGET:344）
        chara(target).kojo.眼罩 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (chara(target).kojo.眼罩 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「看不见……但听得见它喘气……哈、这种时候还能有感觉、我真是……♪」`);
        // CFLAG:TARGET:344  = 7（变量语义：CFLAG 族，TARGET:344）
        chara(target).kojo.眼罩 = 7;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (chara(target).kojo.眼罩 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「……呜、主人……抓着我的手……看不见的话、我撑不了多久……」`);
        // CFLAG:TARGET:344  = 6（变量语义：CFLAG 族，TARGET:344）
        chara(target).kojo.眼罩 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (chara(target).kojo.眼罩 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「……别放开……至少别在这种时候放开我……」`);
        // CFLAG:TARGET:344  = 5（变量语义：CFLAG 族，TARGET:344）
        chara(target).kojo.眼罩 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (chara(target).kojo.眼罩 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「……看不见的话、就更分不清是它还是主人了……呜……」`);
        // CFLAG:TARGET:344  = 4（变量语义：CFLAG 族，TARGET:344）
        chara(target).kojo.眼罩 = 4;
      } else if (
        era.get(`abl:${target}:21`) >= 3 &&
        (chara(target).kojo.眼罩 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「……呜、蒙着眼……只能凭感觉猜下一个进来的是什么……」`);
        // CFLAG:TARGET:344  = 3（变量语义：CFLAG 族，TARGET:344）
        chara(target).kojo.眼罩 = 3;
      } else if (chara(target).kojo.眼罩 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不要……！我看不见……！放开、把眼罩拿掉……！」`);
        // CFLAG:TARGET:344  = 2（变量语义：CFLAG 族，TARGET:344）
        chara(target).kojo.眼罩 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 43 &&
    ((era.get(`tequip:${target}:43`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:136`) === 1 &&
      (chara(target).kojo.肛门侍奉 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「哈、看吧♪取下来正好，让你好好看看我被弄成什么样了！」`);
      // CFLAG:444  = 4（变量语义：CFLAG 族，444）
      chara(target).kojo.兽奸眼罩 = 4;
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (chara(target).kojo.肛门侍奉 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「……唔、终于看得见了……刚才那副样子，你就当没看见吧♪」`);
      // CFLAG:444  = 3（变量语义：CFLAG 族，444）
      chara(target).kojo.兽奸眼罩 = 3;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (chara(target).kojo.肛门侍奉 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「……呜、别看我……刚才的样子，我自己都不敢想……」`);
      // CFLAG:444  = 2（变量语义：CFLAG 族，444）
      chara(target).kojo.兽奸眼罩 = 2;
    } else if (chara(target).kojo.兽奸眼罩 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……呜、看、看得见了……别看我……！别看我这个样子……！」`);
      // CFLAG:444  = 1（变量语义：CFLAG 族，444）
      chara(target).kojo.兽奸眼罩 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 56) {
    if (chara(target).kojo.交谈 === 0) {
      if (era.get(`tequip:${target}:53`)) {
        await era.print(`${master_name}催着${target_name}对着水晶球做自我介绍，`);
        if (era.get(`talent:${target}:136`) === 1) {
          await era.print(
            `${target_name}对着水晶球趴成讨食母狗般的下流姿势，大咧咧地自我介绍起来。`,
          );
          await era.printAndWait(
            `「初次见面，多关照啦！我叫${target_name}，已经不当${get_look_info(target, '种族')}了！」`,
          );
          // 同一行输出：无后缀 PRINTFORM + IF/ELSE 的
          // PRINT（互斥两支）+ 收行的 PRINTFORMW（#622）
          await era.printAndWait(
            `「现在是优秀的` +
              (chara(target).chara.结婚对象 === 900 ? `狗的妻子` : `母狗`) +
              `！每天当家畜过得可舒坦了${heart(1)}」`,
          );
          await era.printAndWait(
            `「摆出这么下流的交尾姿势真是不好意思啦，不过${sc()}现在过得可美着呢！」`,
          );
          await era.printAndWait(
            `「看好了，${sc()}真要交尾咯！让狗肉棒在里面狠狠搅起来吧${heart(1)}」`,
          );
          // 同一行输出：无后缀
          // PRINTFORM + IF/ELSEIF 的 PRINT（互斥六支）+ 收行的 PRINTFORMW（#622）。
          // 条件提到语句外当条件、文本留在输出语句里
          const former_life = era.get(`talent:${target}:成为勇者前的生活`);
          await era.printAndWait(
            `「在最后` +
              (former_life === 1
                ? `同班同学的大家`
                : former_life === 2
                  ? `修道院的大家`
                  : former_life === 15 || former_life === 18
                    ? `在${sc()}的店里消费过的客人`
                    : former_life === 19
                      ? `部下的大家`
                      : former_life === 21
                        ? `最重要的你`
                        : `爸爸、妈妈`) +
              `，我变成了这么下流的母狗……真对不住啦${heart(1)}」`,
          );
        } else if (era.get(`talent:${target}:76`) === 1) {
          // 同一行输出：无后缀 PRINTFORM + SIF 的 PRINTFORM
          // + 收行的 PRINTFORML（#622）。SIF 条件提到语句外当条件、文本留在语句里
          const masturbation = era.get(`abl:${target}:31`) >= 3;
          await era.print(
            `${target_name}说出了自己的本名和至今为止关于性的体验` +
              (masturbation ? `、更说出了在自慰的时候意淫的内容、` : '') +
              `兴致勃勃地吹嘘了起来……`,
          );
          await era.print(
            `光是一想到这颗水晶球在故乡公开放映的场面，她腿间就忍不住湿了……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          // 与上一段同型（#622）
          const masturbation = era.get(`abl:${target}:31`) >= 3;
          await era.print(
            `${target_name}说出了自己的本名和至今为止关于性的体验` +
              (masturbation ? `、更说出了在自慰的时候意淫的内容、` : '') +
              `眉飞色舞地讲了起来……`,
          );
          await era.print(
            `光是一想到这颗水晶球在故乡公开放映的场面，她腿间就忍不住湿了……`,
          );
        } else {
          await era.printAndWait(
            `${target_name}本来铁了心闭口不言，可一听说这颗水晶球要寄回故乡，顿时吓得脸色发青。`,
          );
          await era.printAndWait(`「要……要把录像送回故乡……？」`);
          await era.printAndWait(
            `「别开玩笑了！唯独这件事绝对不行！快把录像停下！」`,
          );
        }
      }
      // CFLAG:357  = 1（变量语义：CFLAG 族，357）
      chara(target).kojo.交谈 = 1;
      return 0;
    } else {
      if (era.get(`tequip:${target}:53`)) {
        if (
          era.get(`talent:${target}:136`) === 1 &&
          (chara(target).kojo.交谈 <= 4 || game.kojo.口上开关 === 2)
        ) {
          await era.print(
            `${target_name}对着水晶球趴成讨食母狗般的下流姿势，大咧咧地自我介绍起来。`,
          );
          await era.printAndWait(
            `「大家好啊！我是${target_name}，早就不当${get_look_info(target, '种族')}了！」`,
          );
          // 与上一段同型（#622）
          await era.printAndWait(
            `「现在是优秀的` +
              (chara(target).chara.结婚对象 === 900 ? `狗的妻子` : `母狗`) +
              `，每天当家畜过得可舒坦了${heart(1)}」`,
          );
          await era.printAndWait(
            `「摆出这么下流的交尾姿势真是不好意思啦，不过${sc()}现在过得可美着呢！」`,
          );
          await era.printAndWait(
            `「看好了，${sc()}真要交尾咯！让狗肉棒在里面狠狠搅起来吧${heart(1)}」`,
          );
          // 与
          // 同型（#622）
          const former_life = era.get(`talent:${target}:成为勇者前的生活`);
          await era.printAndWait(
            `「在最后` +
              (former_life === 1
                ? `同班同学的大家`
                : former_life === 2
                  ? `修道院的大家`
                  : former_life === 15 || former_life === 18
                    ? `在${sc()}的店里消费过的客人`
                    : former_life === 19
                      ? `部下的大家`
                      : former_life === 21
                        ? `最重要的你`
                        : `爸爸、妈妈`) +
              `，我变成了这么下流的母狗……真对不住啦${heart(1)}」`,
          );
          // CFLAG:357  = 5（变量语义：CFLAG 族，357）
          chara(target).kojo.交谈 = 5;
        } else if (
          era.get(`talent:${target}:76`) === 1 &&
          (chara(target).kojo.交谈 <= 3 || game.kojo.口上开关 === 2)
        ) {
          // 与上一段同型（#622）
          const masturbation = era.get(`abl:${target}:31`) >= 3;
          await era.print(
            `${target_name}说出了自己的本名和至今为止关于性的体验` +
              (masturbation ? `、更说出了在自慰的时候意淫的内容、` : '') +
              `兴致勃勃地吹嘘了起来……`,
          );
          await era.print(
            `光是一想到这颗水晶球在故乡公开放映的场面，她腿间就忍不住湿了……`,
          );
          // CFLAG:357  = 4（变量语义：CFLAG 族，357）
          chara(target).kojo.交谈 = 4;
        } else if (
          era.get(`talent:${target}:85`) === 1 &&
          (chara(target).kojo.交谈 <= 2 || game.kojo.口上开关 === 2)
        ) {
          // 与上一段同型（#622）
          const masturbation = era.get(`abl:${target}:31`) >= 3;
          await era.print(
            `${target_name}说出了自己的本名和至今为止关于性的体验` +
              (masturbation ? `、更说出了在自慰的时候意淫的内容、` : '') +
              `眉飞色舞地讲了起来……`,
          );
          await era.print(
            `光是一想到这颗水晶球在故乡公开放映的场面，她腿间就忍不住湿了……`,
          );
          // CFLAG:357  = 3（变量语义：CFLAG 族，357）
          chara(target).kojo.交谈 = 3;
        } else if (chara(target).kojo.交谈 <= 1 || game.kojo.口上开关 === 2) {
          await era.printAndWait(
            `${target_name}本来铁了心闭口不言，可一听说这颗水晶球要寄回故乡，顿时吓得脸色发青。`,
          );
          await era.printAndWait(`「要……要把录像送回故乡……？」`);
          await era.printAndWait(
            `「别开玩笑了！唯独这件事绝对不行！快把录像停下！」`,
          );
          // CFLAG:357  = 2（变量语义：CFLAG 族，357）
          chara(target).kojo.交谈 = 2;
        }
      }
      return 0;
    }
  }

  return 0;
}

// kojo_message_palamcng_1
// 首次反应每处三选一随机（rand_n 链，与同文件其它口上同一写法）：原句留作
// 第一变体，里程碑句（―――…）与 chara(target).kojo.首次XXX 的置位都在链外。
async function kojo_message_palamcng_1(rand) {
  const target = era_flag.target;
  const player = era_flag.player;
  const target_name = chara_callname(target);
  const player_name = chara_callname(player);
  const sc = () => self_call(target);
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  let P = 0;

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
  if (P > PALAMLV[2] && chara(target).kojo.首次润滑Lv2 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      if (era_flag.selectcom === 50) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「呜哇……滑成这样，这也太夸张了吧……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「哇……好滑……这、这种程度的……！」`);
        } else {
          await era.printAndWait(`「呜……黏糊糊的……不过……也、也不坏……」`);
        }
        await era.printAndWait(`——润滑度初次超过LV2了。`);
      } else {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「啊……别看啊……${sc()}怎么兴奋成这样了……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「哈……身体……自己就……湿成这样……！」`);
        } else {
          await era.printAndWait(`「等、等一下……这种……不是${sc()}的错……！」`);
        }
        await era.printAndWait(`——润滑度初次超过LV2了。`);
      }
    } else {
      if (era_flag.selectcom === 50) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「呜哇……太滑了……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「哇？！……这、这是什么啊……！」`);
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「不……这么滑……站都站不稳……！」`);
        }
        await era.printAndWait(`——润滑度初次超过LV2了。`);
      } else {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「咿嗯……咿、不、不一样的……这、这是……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「咿……！不、不是的……这是……汗……是汗……！」`);
        } else {
          await era.printAndWait(`「啊……为什么会……湿成这样……！」`);
        }
        await era.printAndWait(`——润滑度初次超过LV2了。`);
      }
    }
    // CFLAG:TARGET:221  = 1（变量语义：CFLAG 族，TARGET:221）
    chara(target).kojo.首次润滑Lv2 = 1;
  }

  P = (era.get(`palam:${target}:5`) || 0) + (era.get(`delta:${target}:5`) || 0);
  if (P > PALAMLV[2] && chara(target).kojo.首次欲情Lv2 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      if (era_flag.selectcom === 51) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「咿……身体……咿……好热……这样的……啊啊啊」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「啊……主人……药……身体烧起来了……！」`);
        } else {
          await era.printAndWait(`「呜……这、这种药……太狡猾了……啊……！」`);
        }
        await era.printAndWait(`——欲情初次超过LV2了。`);
      } else {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「哈……哈……${sc()}、${sc()}……哦嗯！」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「呼……呼……主人……${sc()}……好想……！」`);
        } else {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「啊……这样的……明明不甘心……身体却……！」`);
        }
        await era.printAndWait(`——欲情初次超过LV2了。`);
      }
    } else {
      if (era_flag.selectcom === 51) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「这、这不对劲……身子怎么烧得怪怪的……不对、我才没想要……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「药……？！咕……这种……这种东西……啊……！」`);
        } else {
          await era.printAndWait(`「咿……身、身体……不听指挥了……！」`);
        }
        await era.printAndWait(`——欲情初次超过LV2了。`);
      } else {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「哈……啊啊……啊啊……想要……好想要……啊……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「哈……！怎么会……这样的……好热……！」`);
        } else {
          await era.printAndWait(`「啊……什、什么……身体……好奇怪……！」`);
        }
        await era.printAndWait(`——欲情初次超过LV2了。`);
      }
    }
    // CFLAG:222  = 1（变量语义：CFLAG 族，222）
    chara(target).kojo.首次欲情Lv2 = 1;
  }

  P = (era.get(`palam:${target}:8`) || 0) + (era.get(`delta:${target}:8`) || 0);
  if (P > PALAMLV[2] && chara(target).kojo.首次耻情Lv2 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「不行了……不要看……求你不要看啊……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「真、真是的……不要看啊……！」`);
      } else {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「啊……这种样子……不要留在记忆里……！」`);
      }
      await era.printAndWait(`——耻情初次超过LV2了。`);
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「啊啊啊……羞死了……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「咿……这种……这种样子……！」`);
      } else {
        await era.printAndWait(`「不、不许看……！闭眼……！」`);
      }
      await era.printAndWait(`——耻情初次超过LV2了。`);
    }
    // CFLAG:223  = 1（变量语义：CFLAG 族，223）
    chara(target).kojo.首次耻情Lv2 = 1;
  }

  P =
    (era.get(`palam:${target}:10`) || 0) + (era.get(`delta:${target}:10`) || 0);
  if (P > PALAMLV[2] && chara(target).kojo.首次恐怖Lv2 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「求你了……停下吧……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「啊……主人……这、这个……太过了……！」`);
      } else {
        await era.printAndWait(`「不要……真的……好可怕……！」`);
      }
      await era.printAndWait(`——恐怖初次超过LV2了。`);
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「咿……咿嗯！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「咿……！不、不行的……！」`);
      } else {
        await era.printAndWait(`「啊……！救、救命……！」`);
      }
      await era.printAndWait(`——恐怖初次超过LV2了。`);
    }
    // CFLAG:224  = 1（变量语义：CFLAG 族，224）
    chara(target).kojo.首次恐怖Lv2 = 1;
  }

  if (
    (era.get(`nowex:${target}:0`) || 0) > 0 &&
    chara(target).kojo.首次C绝顶 === 0
  ) {
    if (era.get(`talent:${target}:85`) === 1) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「咿呀啊！……再这么欺负那里要受不了了！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「啊！……等、等一下……那里……！」`);
      } else {
        await era.printAndWait(`「咿呀……！不、不要一直……！」`);
      }
      await era.printAndWait(`看样子，${target_name}还是头一回被玩弄阴蒂送上绝顶。`);
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「咕……咿咿？！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「啊……？！什么……！」`);
      } else {
        await era.printAndWait(`「咿……！那里……！」`);
      }
      await era.printAndWait(`看样子，${target_name}还是头一回被玩弄阴蒂送上绝顶。`);
    }
    // CFLAG:225  = 1（变量语义：CFLAG 族，225）
    chara(target).kojo.首次C绝顶 = 1;
  }

  if (
    (era.get(`nowex:${target}:1`) || 0) > 0 &&
    chara(target).kojo.首次V绝顶 === 0
  ) {
    if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(
        `「啊啊……小穴要来了……真的来了！你到底对我做了什么啊！」`,
      );
      await era.printAndWait(
        `${maybe_opener('cheek', target, 0.15)}「呜咿……啊啊啊啊啊、不行了、要去了啊！」`,
      );
      if (rand_n(3) === 0) {
        await era.printAndWait(`${target_name}头一回用阴道高潮，脸颊泛起满足的潮红……`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${target_name}第一次被小穴送上绝顶，高兴得眼角都弯了起来……`);
      } else {
        await era.printAndWait(`${target_name}第一次小穴高潮、自己主动摆起了腰……`);
      }
    } else if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「不行了不行了！不要再这么欺负小穴了！」`);
      await era.printAndWait(`「啊呀！别、别顶那里……啊啊啊、要去了！」`);
      if (rand_n(3) === 0) {
        await era.printAndWait(`${target_name}的阴道头一回迎来绝顶，她紧闭双眼，像在硬撑什么似的浑身发抖……`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${target_name}第一次用阴道绝顶、咬着牙却没能忍住声音……`);
      } else {
        await era.printAndWait(
          `${target_name}初次的小穴绝顶、手指紧紧抓着${player_name}的肩膀……`,
        );
      }
    } else {
      await era.printAndWait(`「小穴……要被弄坏了……真的要坏掉了……快、饶了我吧……咿啊！」`);
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `${target_name}的阴道头一回迎来绝顶，发软的身子彻底倒向了${player_name}……`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${target_name}第一次用阴道绝顶、逞强地瞪着${player_name}……`);
      } else {
        await era.printAndWait(`${target_name}初次小穴绝顶、把脸别到一边藏起了表情……`);
      }
    }
    // CFLAG:TARGET:226  = 1（变量语义：CFLAG 族，TARGET:226）
    chara(target).kojo.首次V绝顶 = 1;
  }

  if (
    (era.get(`nowex:${target}:2`) || 0) > 0 &&
    chara(target).kojo.首次A绝顶 === 0
  ) {
    if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「哦哦……后面好烫……整个人都要化了${heart(1)}」`);
      await era.printAndWait(`「啊呀啊啊……后面真要变成小穴了！」`);
      if (rand_n(3) === 0) {
        await era.printAndWait(`${target_name}头一回用后庭绝顶，这股快感恐怕再也忘不掉了……`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${target_name}第一次用屁股绝顶、发出了连自己都吃惊的声音……`);
      } else {
        await era.printAndWait(`${target_name}初次肛门绝顶、立刻又求着要更多……`);
      }
    } else if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「啊啊啊……别再折腾后面了！」`);
      await era.printAndWait(`「咿嗯！后面热得都要化开了！」`);
      if (rand_n(3) === 0) {
        await era.printAndWait(`${target_name}头一回用后庭绝顶，羞得浑身发抖……`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${target_name}第一次用屁股绝顶、脸红到耳根还在嘴硬……`);
      } else {
        await era.printAndWait(`${target_name}初次肛门绝顶、整个人都软了下去……`);
      }
    } else {
      await era.printAndWait(`「求你了……不行了……再被欺负的话……啊啊啊！」`);
      await era.printAndWait(`「后面……要被捅傻了呜呜！」`);
      if (rand_n(3) === 0) {
        await era.printAndWait(`${target_name}头一回用后庭绝顶，嘴角溢出口水，露出了狼狈不堪的模样……`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${target_name}第一次用屁股绝顶、悔恨地闭上了眼睛……`);
      } else {
        await era.printAndWait(`${target_name}初次肛门绝顶、眼泪在眼眶里打转却不肯承认……`);
      }
    }
    // CFLAG:227  = 1（变量语义：CFLAG 族，227）
    chara(target).kojo.首次A绝顶 = 1;
  }

  if (
    (era.get(`nowex:${target}:3`) || 0) > 0 &&
    chara(target).kojo.首次B绝顶 === 0
  ) {
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(
        `「啊……嗯咕……胸口、胸口太舒服了……再来、还要更多♪」`,
      );
      await era.printAndWait(`「啊啊啊♪……太爽了……胸口热得都要化了……」`);
      if (rand_n(3) === 0) {
        await era.printAndWait(`${target_name}在乳房的刺激下第一次绝顶了……`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${target_name}第一次被玩弄胸部就绝顶了，发出声音后又慌忙捂住嘴……`);
      } else {
        await era.printAndWait(`${target_name}在胸部的刺激下初次绝顶、身子止不住地发颤……`);
      }
    } else {
      await era.printAndWait(
        `「咿、这样不行！光揉胸口怎么就……啊、要去了！」`,
      );
      if (rand_n(3) === 0) {
        await era.printAndWait(`${target_name}在乳房的刺激下第一次绝顶了……`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${target_name}第一次因为胸部绝顶、羞得把头低了下去……`);
      } else {
        await era.printAndWait(`${target_name}被胸部送上绝顶、一面嘴硬一面偷偷发抖……`);
      }
    }
    // CFLAG:TARGET:228  = 1（变量语义：CFLAG 族，TARGET:228）
    chara(target).kojo.首次B绝顶 = 1;
  }

  const A =
    (era.get(`delta:${target}:11`) || 0) + (era.get(`delta:${target}:12`) || 0);
  if (game.train.处女丧失 === 1 && chara(target).kojo.处女丧失 === 0) {
    if (game.train.主人导致处女丧失 === 1) {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (A < 500 || game.system.反抗刻印回避 === 1)
      ) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「啊哈……我的第一次，终于交给主人了呢${heart(1)}」`);
        await era.printAndWait(
          `「往后啊……这里就照着最狠的法子，好好调教我吧${heart(1)}」`,
        );
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (A < 500 || game.system.反抗刻印回避 === 1)
      ) {
        await era.printAndWait(`「哼哼……前任勇者的第一次，尝起来滋味如何呀？」`);
        await era.printAndWait(`「这样${sc()}就是……主人的东西了……♪」`);
      } else {
        await era.printAndWait(`「哈……咕……好痛……喂、快停下……别往里顶了……」`);
        if (rand_n(3) === 0) {
          await era.printAndWait(`一向要强的${target_name}，也被破瓜的剧痛逼出了眼泪……`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`${target_name}被破瓜的疼痛逼出了眼泪，却还是咬着牙撑住了……`);
        } else {
          await era.printAndWait(`${target_name}疼得绷紧了身体、只有眼泪停不下来……`);
        }
      }
    } else {
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「啊……终于破身了啊……哼哼，不过那种事早就无所谓了……」`,
        );
        await era.printAndWait(
          `「${sc()}这淫乱的小穴还远远不够……再多调教我，让我堕落得更彻底吧${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「啊啊……我的第一次，明明是留着给主人夺走的啊……」`,
        );
        await era.printAndWait(`${target_name}满脸惋惜地低声嘀咕着……`);
      } else {
        await era.printAndWait(`「啊……啊啊啊……痛……好痛啊……」`);
        await era.printAndWait(`一向要强的${target_name}，也被破瓜的剧痛逼出了眼泪……`);
      }
    }
    // CFLAG:TARGET:229  = 1（变量语义：CFLAG 族，TARGET:229）
    chara(target).kojo.处女丧失 = 1;
  }
}

// kojo_message_markcng_1
async function kojo_message_markcng_1() {
  const target = era_flag.target;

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

  if (game.system.苦痛刻印变动 === 3 && chara(target).kojo.苦痛刻印Lv3 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「咕……这点痛……才、才不算什么呢……唔……」`);
    } else {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「啊啊啊……住手……痛死了……！」`);
    }
    // CFLAG:297  = 1（变量语义：CFLAG 族，297）
    chara(target).kojo.苦痛刻印Lv3 = 1;
  }

  if (game.system.快乐刻印变动 === 3 && chara(target).kojo.快乐刻印Lv3 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「嗯……呼……主人……舒服得连手指都抬不起来了……」`);
    } else {
      await era.printAndWait(`「咿……别碰了！太舒服了、脑子都要炸了！」`);
    }
    // CFLAG:298  = 1（变量语义：CFLAG 族，298）
    chara(target).kojo.快乐刻印Lv3 = 1;
  }

  if (game.system.屈服刻印变动 === 3 && chara(target).kojo.屈服刻印Lv3 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「主人……我发誓，以后只听你一个人的话……」`);
    } else {
      await era.printAndWait(`「已、已经违抗不了了……彻底输给你了啊……」`);
    }
    // CFLAG:299  = 1（变量语义：CFLAG 族，299）
    chara(target).kojo.屈服刻印Lv3 = 1;
  }

  if (game.system.反抗刻印变动 === 3 && chara(target).kojo.反抗刻印Lv3 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「咕……你为什么要干这种事……就算是你，我也绝不原谅！」`);
    } else {
      await era.printAndWait(`「呸……给我等着……我早晚亲手宰了你！」`);
    }
    // CFLAG:300  = 1（变量语义：CFLAG 族，300）
    chara(target).kojo.反抗刻印Lv3 = 1;
  }
}

// self_kojo_k1
/**
 * 加厚（B 类，2026-10-17）：152 → 200 条，**全是变体池与补支**。
 *
 *   A. 32 处单句 → `rand_n` 级联池（原句固定第 1 支；3 条 = `rand_n(3)`/
 *      `rand_n(2)`/else，2 条 = `rand_n(2)`/else，照本函数既有写法）。
 *      `kojo.* = N` 的置位行留在池外，位置与置位值未动。
 *   B. 补 `初吻与自我口上 === 15`（寿命延长）：唯一真调用点
 *      `page-shop-labo.js:1550` 的 `given_human_life`（花勋章续命），
 *      22 份全缺、K2 已补，本份此前静默；按 t76 / t85 / 兜底三档各 2 条。
 *
 * 既有台词一字未删、分支顺序未动、阈值未改；**零新增 CFLAG 槽**
 * （15 支只走 TFLAG:13，函数末尾照旧归 0，无需首次计数器）。
 *
 * 施工：`_codex_audit/incomplete/_k1_self_thicken.cjs`（逐句锚定）；
 * 冒烟：`_codex_audit/incomplete/_k1_self_smoke.cjs`。
 */
async function self_kojo_k1(rand, q) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const assi = era_flag.assi;
  const master = MASTER;
  const target_name = chara_callname(target);
  const assi_name = chara_callname(assi);
  const master_name = chara_name(MASTER);
  const sc = () => self_call(target);
  const scf = () => self_call_first(target);
  // \@ 三元（TALENT:76 淫乱）：玩家可见的是展开后的一侧，不是 \@ 字面
  const master_or_you =
    era.get(`talent:${target}:76`) === 1 ? '主人大人' : '你';
  const master_suffix = era.get(`talent:${target}:76`) === 1 ? '大人' : '';
  const master_or_woman =
    era.get(`talent:${target}:76`) === 1 ? '主人大人' : '女';
  if (game.train.初吻与自我口上 === 1) {
    if (era.get(`talent:${target}:9`) === 1) {
      await era.printAndWait(`${target_name}像失了魂的破玩具似的，疯了一般自慰着……`);
    } else if (q === 1) {
      if (rand_n(3) === 0) {
        await era.print(`「啊哈……那孩子的手指……太棒了……${heart(1)}」`);
      } else if (rand_n(2) === 0) {
        await era.print(`「……才、才不是在想她呢……只是手指有点舒服而已……${heart(1)}」`);
      } else {
        await era.print(`「真是的……那个人碰过的地方……到现在还在发烫……${heart(1)}」`);
      }
      await era.printAndWait(
        `${target_name}就像在追寻着${assi_name}的痕迹一样用手指抚摸着秘处……`,
      );
    } else if (q === 2) {
      if (rand_n(3) === 0) {
        await era.print(`「嗯……呜嗯……好像要狗狗的……${heart(1)}」`);
      } else if (rand_n(2) === 0) {
        await era.print(`「……谁、谁要${dog_ref(target)}的东西啊……只是觉得里面空空的……${heart(1)}」`);
      } else {
        await era.print(`「唔……别乱想……我可不是在等那条狗……${heart(1)}」`);
      }
      await era.printAndWait(`${target_name}用自己的手指自慰似乎完全不够……`);
    } else {
      if (
        era.get(`talent:${target}:76`) &&
        (chara(target).kojo.调教后自慰 < 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「啊啊……身子烧得受不了……才不是忍不住……${sc()}就是最喜欢自己弄了……啊啊${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`「哈啊……手指停不下来……不、不是我停不下来……是身体自己……${heart(1)}」`);
        }
        await era.printAndWait(`「哇……嗯嗯……啊啊啊……手指……不够么……${heart(1)}」`);
        // CFLAG:261  = 4（变量语义：CFLAG 族，261）
        chara(target).kojo.调教后自慰 = 4;
      } else if (
        era.get(`talent:${target}:85`) &&
        (chara(target).kojo.调教后自慰 < 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「嗯……哈……哈……主人啊……还想要更多更多……${heart(1)}」`);
        } else {
          await era.printAndWait(`「主人……主人啊……哈……明明才刚刚结束的……${heart(1)}」`);
        }
        await era.printAndWait(`「啊……嗯……不够……不够哟……」`);
        // CFLAG:261  = 3（变量语义：CFLAG 族，261）
        chara(target).kojo.调教后自慰 = 3;
      } else if (
        era.get(`abl:${target}:31`) >= 3 &&
        (chara(target).kojo.调教后自慰 < 2 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「啊啊……不行了、手停不下来……咕啾咕啾的，怎么会这么舒服啊！」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「哈……什么嘛，这算什么……咕啾咕啾的……谁准你这么舒服了……！」`);
        } else {
          await era.printAndWait(`「等、等一下……我还没说可以……啊……手、手自己动了……！」`);
        }
        // CFLAG:261  = 2（变量语义：CFLAG 族，261）
        chara(target).kojo.调教后自慰 = 2;
      } else if (
        chara(target).kojo.调教后自慰 < 1 ||
        game.kojo.口上开关 === 2
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「啊……身体好痛……无法忍受啊……这全部都……是魔王的错啊……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「哼……这点程度……才、才不算什么……只是有点痛而已啊……」`);
        } else {
          await era.printAndWait(`「……真是的……连一个人待着的时候都……那个混蛋魔王……」`);
        }
        // CFLAG:261  = 1（变量语义：CFLAG 族，261）
        chara(target).kojo.调教后自慰 = 1;
      }
    }
  }

  if (game.train.初吻与自我口上 === 2) {
    if (era.get(`talent:${target}:9`) === 1) {
      await era.printAndWait(
        `${assi_name}和坏掉的${target_name}痴缠在一起，沉溺于女同欢爱……`,
      );
    } else if (
      era.get(`talent:${target}:76`) &&
      (chara(target).kojo.百合PLAY < 5 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「哈……女孩们互相慰藉吧……${heart(1)}」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「呼呼……女人之间……也没什么不好的吧？${heart(1)}」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「来啊……手伸过来……我教你怎么弄才舒服……${heart(1)}」`);
      }
      await era.printAndWait(`「我会把你疼爱到脑子一片空白为止的${heart(1)}」`);
      // CFLAG:262  = 5（变量语义：CFLAG 族，262）
      chara(target).kojo.百合PLAY = 5;
    } else if (
      era.get(`talent:${target}:85`) &&
      (chara(target).kojo.百合PLAY < 4 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「哼哼……不好意思啦，今天由我来替主人伺候你……」`);
      } else {
        await era.printAndWait(`「……唔、今天主人不在……也没办法嘛……」`);
      }
      await era.printAndWait(`「啊啊啊……不过和你的话……也不错……♪」`);
      // CFLAG:262  = 4（变量语义：CFLAG 族，262）
      chara(target).kojo.百合PLAY = 4;
    } else if (
      era.get(`abl:${target}:33`) >= 3 &&
      (chara(target).kojo.百合PLAY < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「啊啊啊……女孩子之间这样也不错啊……！」`);
      await era.printAndWait(`「更多更多！一起融化吧！」`);
      // CFLAG:262  = 3（变量语义：CFLAG 族，262）
      chara(target).kojo.百合PLAY = 3;
    } else if (
      era.get(`abl:${target}:22`) >= 3 &&
      (chara(target).kojo.百合PLAY < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「唔呼呼……女孩之间这么舒服……」`);
      // CFLAG:262  = 2（变量语义：CFLAG 族，262）
      chara(target).kojo.百合PLAY = 2;
    } else if (chara(target).kojo.百合PLAY < 1 || game.kojo.口上开关 === 2) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「啊……嗯……哎呀……女孩之间什么的……咿！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「唔……才、才不觉得舒服……只是有点奇怪而已……咿！」`);
      } else {
        await era.printAndWait(`「等……那种地方……女孩子之间不该碰的吧……啊……」`);
      }
      // CFLAG:262  = 1（变量语义：CFLAG 族，262）
      chara(target).kojo.百合PLAY = 1;
    }
  }

  if (game.train.初吻与自我口上 === 3) {
    if (era.get(`talent:${target}:9`) === 1) {
      await era.printAndWait(`「呼……早安咕……早起要喝热牛奶……♪」`);
      await era.printAndWait(
        `${target_name}一副痴呆的表情舔着小鸡鸡寻找着精液……`,
      );
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (chara(target).kojo.朝口交 < 4 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「呜咕……嗯噗……呜啾啾噜${heart(1)} 啾啪……咕噜……呜咕嗯嗯${heart(1)}」`);
      } else {
        await era.printAndWait(`「呜咕……啾噜……哈啊……它、它自己顶进来了……咕……${heart(1)}」`);
      }
      await era.printAndWait(
        `${target_name}一门心思地吞吐着肉棒，连你醒了都没察觉……`,
      );
      await era.printAndWait(
        `「嗯嗯……咕啊咿……啊啊、从早上开始就这么精神${heart(1)}……嗯嗯${heart(1)} 啾啾${heart(1)}」`,
      );
      await era.printAndWait(
        `「啊啊……连早上都这么精神……直接硬上也行……啊、主人，早、早安……」`,
      );
      // CFLAG:263  = 4（变量语义：CFLAG 族，263）
      chara(target).kojo.朝口交 = 4;
    } else if (
      era.get(`talent:${target}:85`) &&
      (chara(target).kojo.朝口交 < 3 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「嘛啾啾……咕噜……嗯哦……啊……主人早上好♪」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「嗯啾……咕……看到了吧……我这样侍奉的样子……♪」`);
      } else {
        await era.printAndWait(`「哈……早上了呢……那就先用嘴巴道个早安吧……♪」`);
      }
      await era.printAndWait(
        `「${sc()}的口腔侍奉怎么样……？嘛啾……啾……啾啾……嗯哦……」`,
      );
      await era.printAndWait(
        `「要是舒服了，别客气，直接射进${sc()}嘴里就好♪」`,
      );
      // CFLAG:263  = 3（变量语义：CFLAG 族，263）
      chara(target).kojo.朝口交 = 3;
    } else if (
      era.get(`abl:${target}:16`) >= 5 &&
      (chara(target).kojo.朝口交 < 2 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「啊哈……大清早就缠上来，你可别怪我哟♪」`);
      } else {
        await era.printAndWait(`「唔……早上就这样……也算是我的工作吧……♪」`);
      }
      await era.printAndWait(`「看它这么精神，一早就忍不住想好好伺候了♪」`);
      await era.printAndWait(`「哈啊……大清早就得打起精神来，接着让我伺候吧！」`);
      // CFLAG:263  = 2（变量语义：CFLAG 族，263）
      chara(target).kojo.朝口交 = 2;
    } else if (chara(target).kojo.朝口交 < 1 || game.kojo.口上开关 === 2) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「肉棒……好香……嗯、嗯……一大早就这么美味呀……」`);
      } else {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「……谁、谁说我想吃了……只是嘴巴自己凑过来的……嗯……」`);
      }
      // CFLAG:263  = 1（变量语义：CFLAG 族，263）
      chara(target).kojo.朝口交 = 1;
    }
  }

  if (game.train.初吻与自我口上 === 4) {
    if (
      era.get(`talent:${target}:9`) === 1 &&
      (chara(target).kojo.调教后性交 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`坏掉了的${target_name}无法忘记性交的快乐……`);
      // CFLAG:264  = 3（变量语义：CFLAG 族，264）
      chara(target).kojo.调教后性交 = 3;
    } else if (
      era.get(`abl:${target}:2`) >= 4 &&
      (chara(target).kojo.调教后性交 < 2 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「这样一来……小穴变得更馋你的东西了……」`);
      } else {
        await era.printAndWait(`「……唔、承认就不行吗……变得喜欢了……又怎么样……」`);
      }
      await era.printAndWait(`「嗯……啊啊……再来、再狠一点，让我彻底迷上这种滋味吧！」`);
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「全射进来吧！把这淫乱的小穴灌满，灌到溢出来为止${heart(1)}」`,
        );
      }
      if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「啊啊啊……如果这么温柔……嗯……呜嗯${heart(1)}」`);
      }
      // CFLAG:264  = 2（变量语义：CFLAG 族，264）
      chara(target).kojo.调教后性交 = 2;
    } else if (chara(target).kojo.调教后性交 < 1 || game.kojo.口上开关 === 2) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「啊咿……这么兴奋了啊……好羞耻……」`);
      } else {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「……不、不是我兴奋……是身体自己……啊咿……」`);
      }
      // CFLAG:264  = 1（变量语义：CFLAG 族，264）
      chara(target).kojo.调教后性交 = 1;
    }
  }

  if (game.train.初吻与自我口上 === 5) {
    if (
      era.get(`talent:${target}:9`) === 1 &&
      (chara(target).kojo.夜袭 < 2 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「咿……啊啊……咿呜……可、可以吗……」`);
      } else {
        await era.printAndWait(`「……谁、谁会去求他啊……咿……只是脚自己走过来了……」`);
      }
      await era.printAndWait(
        `坏掉的${target_name}紧抱着${master_name}不放，哀求着要进房间……`,
      );
      // CFLAG:265  = 2（变量语义：CFLAG 族，265）
      chara(target).kojo.夜袭 = 2;
    } else if (chara(target).kojo.夜袭 < 1 || game.kojo.口上开关 === 2) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「唔呼呼……来幽会喽……」`);
      } else {
        await era.printAndWait(`「哼……才不是想见他……只是今晚睡不着而已……」`);
      }
      await era.printAndWait(`「不会这样把${sc()}赶走的……对吧？」`);
      // CFLAG:265  = 1（变量语义：CFLAG 族，265）
      chara(target).kojo.夜袭 = 1;
    }
  }

  if (game.train.初吻与自我口上 === 6) {
    if (era.get(`talent:${target}:9`) === 1) {
      await era.printAndWait(`「咿……嗯、再见啦大人……咿啊……」`);
      await era.printAndWait(
        `神智坏掉的${target_name}，隐约还能听懂自己要被卖掉了……`,
      );
    } else if (
      era.get(`talent:${target}:85`) &&
      ((era.get(`mark:${target}:3`) || 0) < 3)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「哎、呜、骗人的吧……」`);
      } else {
        await era.printAndWait(`「……哈？这算什么啊……别开玩笑了……！」`);
      }
      await era.printAndWait(`${target_name}一副目瞪口呆的表情凝视着你。`);
      await era.printAndWait(
        `「${scf()}、${sc()}……明明为了你，一直那么拼命的……」`,
      );
      await era.printAndWait(`你用手示意怪物们抓住了${target_name}的双手。`);
      await era.printAndWait(
        `「喂……快停下！停下来啊……只要是为了你，${sc()}什么都愿意做！」`,
      );
      await era.printAndWait(
        `${target_name}哭出了声，可魔物们一言不发，熟门熟路地反剪起${target_name}的双臂。`,
      );
      await era.printAndWait(`「求你了……我不想离开你……别把我送走啊……」`);
      await era.print('');
      await era.printAndWait(`你一言不发地在奴隶买卖契约书上签了字。`);
    } else if (era.get(`mark:${target}:3`) === 3) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「${sc()}的力量被封住了……你总有一天会后悔的……魔王！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「……封印？哼、随你封……我可不会就这么算了……魔王！」`);
      } else {
        await era.printAndWait(`「力量被夺走了……不过记住我这句话……你会后悔的……！」`);
      }
    } else if (
      era.get(`talent:${target}:136`) === 1 &&
      chara(target).chara.结婚对象 === 900 &&
      ((era.get(`talent:${master}:122`) || 0) === 0) &&
      chara(master).chara.结婚对象 === 900 &&
      chara(master).chara.结婚爱情 > 40
    ) {
      await era.printAndWait(`「我好像成了电灯泡了是吗？是这样么？」`);
      if (rand_n(2) === 0) {
        await era.printAndWait(`「不过……呵呵……」`);
      } else {
        await era.printAndWait(`「不过……他挑人的眼光……真是不怎么样呢……」`);
      }
      await era.printAndWait(
        `「${master_or_you}的身体怎么可能满足得了他（它）呢」`,
      );
      await era.printAndWait(`「没错吧？」`);

      if (
        era.get(`talent:${target}:153`) === 1 &&
        chara(target).event.妊娠相手 === 5
      ) {
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「什么嘛${master_or_you}、连老公的孩子都没怀上啊、怎么能和我争呢」`,
        );
      }

      if (chara(target).chara.结婚爱情 < chara(master).chara.结婚爱情) {
        await era.print(
          `「……快老实承认了吧！老实说『是在下输了』吧，魔王${master_suffix}！！」`,
        );
        await era.printAndWait(
          `「明明……是我更被他宠爱着……对吧……没错吧？是这样吧？！」`,
        );
        if (era.get(`talent:${target}:84`) === 1) {
          await era.printAndWait(
            `「更何况……我爱他，比他爱我还要深得多啊……」`,
          );
        }
        await era.printAndWait(`「……求……求求你……不要……把我卖掉……」`);
        await era.printAndWait(`「求你了……我不想……我不想这么走了啊……呜」`);
        await era.print('');
        await era.printAndWait(`你一言不发地在奴隶买卖契约书上签了字。`);
      } else if (chara(target).chara.结婚爱情 > chara(master).chara.结婚爱情) {
        await era.printAndWait(
          `明明马上就要被卖掉了、${target_name}却还对自己的胜利沾沾自喜。`,
        );
        if (
          era_flag.assi > 0 &&
          era.get(`talent:${assi}:153`) === 1 &&
          chara(assi).event.妊娠相手 === 5
        ) {
          await era.printAndWait(
            `「小心咯、${assi_name}。下一个说不定就是你咯」`,
          );
        }
        await era.printAndWait(`就这样一只牝犬被卖掉了。`);
      } else {
        await era.print(`「用这种难分高下的方式收场，真是太可惜了。」`);
        await era.printAndWait(
          `「明明不可能会输给把他称作野狗的${master_or_woman}才对的」`,
        );
        await era.printAndWait(`「诶……真是太可惜了」`);
      }
    } else if (era.get(`talent:${target}:76`)) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「哈……这次对方会是什么样的主人呢……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「哼……下一个买主……最好是跟得上我的那种……」`);
      } else {
        await era.printAndWait(`「啊啊……随便谁都好……只要能让我忘了现在……」`);
      }
      await era.printAndWait(`「啊啊……身子怎么又发烫发疼了……」`);
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「早晚有一天，我要亲自找你算这笔账……哼哼，等着瞧吧！」`);
      } else {
        await era.printAndWait(`「记住我今天说的话……我会回来的……绝对会……」`);
      }
    }
    await era.print('');
    if (era.get(`talent:${target}:122`) !== 1) {
      await sell_maturo_k0(target, { rand }); // CALL SELL_MATURO_K0
    }
  }

  if (game.train.初吻与自我口上 === 11) {
    if (chara(target).kojo.妊娠发觉 === 0) {
      if (era.get(`talent:${target}:9`) === 1) {
        await era.printAndWait(
          `「啊……哈……${sc()}怀上孩子啦……会是什么样呢……一定像王子一样英俊吧……哈哈哈哈！」`,
        );
      } else if (chara(target).event.妊娠相手 === 6) {
        if (
          chara(target).chara.结婚对象 === 110 &&
          era.get(`talent:${target}:314`) === 1 &&
          chara(target).chara.结婚爱情 > 40
        ) {
          await era.printAndWait(
            `${maybe_opener('lashes', target, 0.15)}「怀上了……？啊哈${heart(1)}，${sc()}这是彻底败给兽人肉棒了呢${heart(1)}」`,
          );
          await era.printAndWait(
            `「${sc()}好开心${heart(1)}强壮兽人滚烫浓厚的精液，把精灵的子宫彻底征服了呢${heart(1)}」`,
          );
        } else if (chara(target).chara.结婚爱情 > 40) {
          await era.printAndWait(
            `「${sc()}好开心${heart(1)}子宫彻底投降了${heart(1)}完全败给强壮老公的浓厚精液了呢${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`「怎么会……有了怪物的孩子……？」`);
        }
      } else if (
        era.get(`talent:${target}:85`) &&
        chara(target).event.妊娠相手 === 1
      ) {
        await era.printAndWait(
          `「居然怀了魔族的孩子……哼哼，不过心里倒一点不讨厌……真是怪事……」`,
        );
      } else if (chara(target).event.妊娠相手 === 2) {
        await era.printAndWait(`「诶……${assi_name}的孩子……？唔、虽说是事实……不过这种事、谁会承认啊……！」`);
      } else if (chara(target).event.妊娠相手 === 3) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「……奴隶的孩子……？哼、无所谓啦……反正是${sc()}生下来的、一定很了不起……♪」`,
          );
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……奴隶的种啊……唔、不过我的孩子嘛……应该差不到哪里去……」`);
        }
      } else if (
        era.get(`talent:${target}:136`) === 1 &&
        chara(target).event.妊娠相手 === 5 &&
        chara(target).chara.结婚对象 === 90
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「这可是我和老公的孩子，一定会生下皮毛可爱的孩子来的」`,
          );
        } else {
          // 无后缀 PRINTFORM 前缀，与下面 IF 链首支的收行同属一行（#622）。
          // 各支自带收行，前缀在分支外取值；首支那句把整行写在一起
          const dog_name_prefix = `「竟然会……和狗生下孩子什么的……唔噗噗……名字叫什么好呢……`;
          if (rand_n(9) === 0) {
            await era.printAndWait(
              `「竟然会……和狗生下孩子什么的……唔噗噗……名字叫什么好呢……波奇？」`,
            );
          } else if (rand_n(8) === 0) {
            await era.printAndWait(dog_name_prefix + `哈娜？」`);
          } else if (rand_n(7) === 0) {
            await era.printAndWait(dog_name_prefix + `小白？」`);
          } else if (rand_n(6) === 0) {
            await era.printAndWait(dog_name_prefix + `贝鲁卡？」`);
          } else if (rand_n(5) === 0) {
            await era.printAndWait(dog_name_prefix + `普朗卡？」`);
          } else if (rand_n(4) === 0) {
            await era.printAndWait(dog_name_prefix + `戴比尔？」`);
          } else if (rand_n(3) === 0) {
            await era.printAndWait(dog_name_prefix + `小狼？」`);
          } else if (rand_n(2) === 0) {
            await era.printAndWait(dog_name_prefix + `博斯？」`);
          } else {
            await era.printAndWait(dog_name_prefix + `米凯？」`);
          }
        }
      } else if (chara(target).event.妊娠相手 === 5) {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(`「有了个可爱的宝宝……♪」`);
        } else {
          await era.printAndWait(
            `「骗、骗人的吧……为什么怀孕的是那个狗的孩子……？！」`,
          );
        }
      } else if (chara(target).event.妊娠相手 === 7) {
        await era.printAndWait(`「呜呼呜……难、难道……这是狂王大人的孩子……？」`);
      } else {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「咕呜……咕呜……吔……难、难道、这是……骗人……吧……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……哈……哈哈……有、有什么好怕的……又不是第一次了……」`);
        } else {
          await era.printAndWait(`「唔……谁的孩子都好……反正……唔唔……」`);
        }
      }
      // CFLAG:271  = 1（变量语义：CFLAG 族，271）
      chara(target).kojo.妊娠发觉 = 1;
    } else {
      if (era.get(`talent:${target}:9`) === 1) {
        await era.printAndWait(
          `「啊……哈……${sc()}怀上孩子啦……会是什么样呢……一定像王子一样英俊吧……哈哈哈哈！」`,
        );
      } else if (chara(target).event.妊娠相手 === 6) {
        if (
          chara(target).chara.结婚对象 === 110 &&
          era.get(`talent:${target}:314`) === 1 &&
          chara(target).chara.结婚爱情 > 40
        ) {
          await era.printAndWait(
            `「怀上了……？啊哈${heart(1)}，${sc()}这是彻底败给兽人肉棒了呢${heart(1)}」`,
          );
          await era.printAndWait(
            `「${sc()}好开心${heart(1)}强壮兽人滚烫浓厚的精液，把精灵的子宫彻底征服了呢${heart(1)}」`,
          );
        } else if (chara(target).chara.结婚爱情 > 40) {
          await era.printAndWait(
            `「${sc()}好开心${heart(1)}子宫彻底投降了${heart(1)}完全败给强壮老公的浓厚精液了呢${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`「怎么会……有了怪物的孩子……？」`);
        }
      } else if (
        era.get(`talent:${target}:85`) &&
        chara(target).event.妊娠相手 === 1
      ) {
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「居然又怀了魔族的孩子……哼哼，不过心里倒一点不讨厌……真是怪事……」`,
        );
      } else if (chara(target).event.妊娠相手 === 2) {
        await era.printAndWait(`「……又是${assi_name}的孩子啊……唔、${sc()}已经习惯了呢……」`);
      } else if (chara(target).event.妊娠相手 === 3) {
        await era.printAndWait(`「……这次是奴隶的孩子……哼、${sc()}的肚子还真是来者不拒啊……！」`);
      } else if (
        era.get(`talent:${target}:136`) === 1 &&
        chara(target).event.妊娠相手 === 5 &&
        chara(target).chara.结婚对象 === 90
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「这可是我和老公的孩子，一定会生下皮毛可爱的孩子来的」`,
          );
        } else {
          // 无后缀 PRINTFORM 前缀，与上一段同型（#622）
          const dog_name_prefix = `「竟然会……和狗生下孩子什么的……唔噗噗……名字叫什么好呢……`;
          if (rand_n(9) === 0) {
            await era.printAndWait(
              `「竟然会……和狗生下孩子什么的……唔噗噗……名字叫什么好呢……波奇？」`,
            );
          } else if (rand_n(8) === 0) {
            await era.printAndWait(dog_name_prefix + `哈娜？」`);
          } else if (rand_n(7) === 0) {
            await era.printAndWait(dog_name_prefix + `小白？」`);
          } else if (rand_n(6) === 0) {
            await era.printAndWait(dog_name_prefix + `贝鲁卡？」`);
          } else if (rand_n(5) === 0) {
            await era.printAndWait(dog_name_prefix + `普朗卡？」`);
          } else if (rand_n(4) === 0) {
            await era.printAndWait(dog_name_prefix + `戴比尔？」`);
          } else if (rand_n(3) === 0) {
            await era.printAndWait(dog_name_prefix + `小狼？」`);
          } else if (rand_n(2) === 0) {
            await era.printAndWait(dog_name_prefix + `博斯？」`);
          } else {
            await era.printAndWait(dog_name_prefix + `米凯？」`);
          }
        }
      } else if (chara(target).event.妊娠相手 === 5) {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(`「有了个可爱的宝宝……♪」`);
        } else {
          await era.printAndWait(
            `「骗、骗人的吧……为什么怀孕的是那个狗的孩子……？！」`,
          );
        }
      } else if (chara(target).event.妊娠相手 === 7) {
        await era.printAndWait(`「呜呼呜……难、难道……这是狂王大人的孩子……？」`);
      } else {
        if (rand_n(2) === 0) {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「咕呜……咕呜……吔……又、又怀孕了……？」`);
        } else {
          await era.printAndWait(`「……唔、又来……真是的……我的肚子到底算什么啊……」`);
        }
      }
      // CFLAG:271  = 1（变量语义：CFLAG 族，271）
      chara(target).kojo.妊娠发觉 = 1;
    }
  }

  if (game.train.初吻与自我口上 === 12) {
    if (chara(target).kojo.生产 === 0) {
      if (era.get(`talent:${target}:9`) === 1) {
        await era.printAndWait(
          `「啊哇哈哈……你的角长出来啦？真可爱呀！呜噗唔呼呼呼……」`,
        );
      } else if (chara(target).event.妊娠相手 === 6) {
        if (
          chara(target).chara.结婚对象 === 110 &&
          era.get(`talent:${target}:314`) === 1 &&
          chara(target).chara.结婚爱情 > 40
        ) {
          await era.printAndWait(
            `「生、生下来啦${heart(1)}从被兽人肉棒征服的精灵肚子里${heart(1)}生出来啦${heart(1)}」`,
          );
        } else if (chara(target).chara.结婚爱情 > 40) {
          await era.printAndWait(`「生、生下来了……可爱的孩子……！」`);
        } else {
          await era.printAndWait(`「生、生下来了……怪物的孩子……！」`);
        }
      } else if (
        era.get(`talent:${target}:85`) &&
        chara(target).event.妊娠相手 === 1
      ) {
        await era.printAndWait(
          `「这孩子一生下来，我就真离不开你了啊……哼哼，最喜欢你了！」`,
        );
      } else if (chara(target).event.妊娠相手 === 2) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「生下来了……${assi_name}的孩子……唔、脸倒是挺可爱的嘛……♪」`);
        } else {
          await era.printAndWait(`「……生了啊……${assi_name}的孩子……哼、抱起来倒是挺轻的……」`);
        }
      } else if (chara(target).event.妊娠相手 === 3) {
        await era.printAndWait(`「是奴隶的孩子……哼、${sc()}的孩子、将来一定会很强的……」`);
      } else if (chara(target).event.妊娠相手 === 5) {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(`「生下来了？是一窝健健康康的狗宝宝吗？」`);
        } else {
          await era.printAndWait(`「骗人吧……为什么是狗的孩子……啊！」`);
        }
      } else if (chara(target).event.妊娠相手 === 7) {
        await era.printAndWait(`「哈哈……生下狂王大人的孩子什么的……」`);
      } else {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「哈……哈……哈……这样的孩子出生了什么的……」`);
        } else {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「……唔、总算生下来了……谁、谁说我不行的……」`);
        }
      }
      // CFLAG:272  = 1（变量语义：CFLAG 族，272）
      chara(target).kojo.生产 = 1;
    } else {
      if (era.get(`talent:${target}:9`) === 1) {
        await era.printAndWait(
          `「啊哇哈哈……你的角长出来啦？真可爱呀！呜噗唔呼呼呼……」`,
        );
      } else if (chara(target).event.妊娠相手 === 6) {
        if (
          chara(target).chara.结婚对象 === 110 &&
          era.get(`talent:${target}:314`) === 1 &&
          chara(target).chara.结婚爱情 > 40
        ) {
          await era.printAndWait(
            `「生、生下来啦${heart(1)}从被兽人肉棒征服的精灵肚子里${heart(1)}生出来啦${heart(1)}」`,
          );
        } else if (chara(target).chara.结婚爱情 > 40) {
          await era.printAndWait(`「生、生下来了……可爱的孩子……！」`);
        } else {
          await era.printAndWait(`「生、生下来了……怪物的孩子……！」`);
        }
      } else if (
        era.get(`talent:${target}:85`) &&
        chara(target).event.妊娠相手 === 1
      ) {
        await era.printAndWait(
          `「这孩子一生下来，我就真离不开你了啊……哼哼，最喜欢你了！」`,
        );
      } else if (chara(target).event.妊娠相手 === 2) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「又、又生了一个……${assi_name}的孩子啊……唔……」`);
        } else {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「……唔、这次也是${assi_name}的孩子……真是的……」`);
        }
      } else if (chara(target).event.妊娠相手 === 3) {
        await era.printAndWait(`「……奴隶的孩子也好好地生下来了……${sc()}还真是能干呢……」`);
      } else if (chara(target).event.妊娠相手 === 5) {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(`「生下来了？是一窝健健康康的狗宝宝吗？」`);
        } else {
          await era.printAndWait(`「骗人吧……为什么是狗的孩子……啊！」`);
        }
      } else if (chara(target).event.妊娠相手 === 7) {
        await era.printAndWait(`「哈哈……生下狂王大人的孩子什么的……」`);
      } else {
        await era.printAndWait(`「哈……哈……哈……这样的孩子出生了什么的……」`);
      }
      // CFLAG:272  = 1（变量语义：CFLAG 族，272）
      chara(target).kojo.生产 = 1;
    }
  }

  if (game.train.初吻与自我口上 === 13) {
    if (era.get(`talent:${target}:85`) || era.get(`talent:${target}:76`)) {
      if (era.get(`talent:${target}:153`)) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「喂，你该不会真在担心我吧？」`);
        } else {
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「……唔、别一直盯着我的肚子看啊……」`);
        }
        await era.printAndWait(`${target_name}抚摸着迎来了产期的大肚子……`);
      } else if (era.get(`talent:${target}:154`)) {
        await era.printAndWait(`「哼哼，这小家伙可真能折腾人啊♪」`);
        await era.printAndWait(`${target_name}哄着孩子……`);
      }
    }
    // CFLAG:273  = 1（变量语义：CFLAG 族，273）
    chara(target).kojo.育儿室 = 1;
  }

  if (game.train.初吻与自我口上 === 14) {
    if (era.get(`talent:${target}:85`) || era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「啊啊、${sc()}可爱的孩子要走了……」`);
      } else {
        await era.printAndWait(`「……唔、走吧……别回头……我也不会哭的……」`);
      }
    }
    // CFLAG:274  = 1（变量语义：CFLAG 族，274）
    chara(target).kojo.亲离 = 1;
  }

  // 寿命延长（TFLAG:13 = 15）：唯一真调用点 page-shop-labo.js:1550
  // （given_human_life 花掉勋章续命后 CALL SELF_KOJO）。全库 22 份皆缺，
  // K2 已补、本份同为静默；按 t76 / t85 / 兜底三档各 2 条。
  if (game.train.初吻与自我口上 === 15) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「……勋章、就那么用掉了……为了我这种人……哈……${heart(1)}」`);
      } else {
        await era.printAndWait(`「呵呵……这样就能一直……一直陪在主人身边了吧……${heart(1)}」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「……笨蛋……那种东西、用在别人身上不就好了……」`);
      } else {
        await era.printAndWait(`「……唔、谢……也没什么……我会活很久的……在主人身边……」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……哼、谁要你多管闲事……我本来就没打算死啊……」`);
      } else {
        await era.printAndWait(`「……不过，既然都续上了……那就再陪你一阵子吧……」`);
      }
    }
  }

  if (game.train.初吻与自我口上 === 999) {
    if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「……啊哈……${sc()}居然会死……不过，最后是在${master_or_you}身边……也不算太差……」`,
        );
      } else {
        await era.printAndWait(`「……哈……这种时候……真不像我啊……」`);
      }
    } else {
      await era.printAndWait(`「……谁、谁要死在这种地方啊……${sc()}还没有输呢……！」`);
    }
  }

  if (game.train.初吻与自我口上 === 998) {
    if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「……到头了啊……${sc()}这一辈子、在${master_or_you}身边过得还不赖……♪」`);
      } else {
        await era.printAndWait(`「……哈、只是老了而已……别用那种眼神看我啊……」`);
      }
    } else {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「……哼……只是老了而已……${sc()}可没有输给任何人啊……」`);
    }
  }

  // TFLAG:13  = 0（变量语义：TFLAG 族，13）
  game.train.初吻与自我口上 = 0;

  return 0;
}

// dungeon_ryouzyoku_k1
async function dungeon_ryouzyoku_k1() {
  const target = era_flag.target;
  const sc = () => self_call(target);

  if (era.get(`talent:${target}:0`) === 1) {
    await era.printAndWait(`「别、别开玩笑了！${sc()}的第一次不会给你的……」`);

    if (
      era.get(`talent:${target}:21`) === 1 ||
      era.get(`talent:${target}:22`) === 1
    ) {
      await era.printAndWait(`（……唔……反正、抵抗也是白费……）`);
      return 0;
    } else if (
      era.get(`talent:${target}:17`) === 1 ||
      era.get(`talent:${target}:31`) === 1 ||
      era.get(`talent:${target}:36`) === 1
    ) {
      await era.printAndWait(
        `「什么都行！再脏的活我都干……求你们，别夺走我的第一次和性命！」`,
      );

      if (
        era.get(`talent:${target}:106`) === 1 ||
        era.get(`exp:${target}:1`) > 0
      ) {
        await era.printAndWait(
          `「用屁股吧！喂、用后面行不行？前面绝对不行，但后面随便你们怎么用都行！」`,
        );
      }

      if (era.get(`exp:${target}:22`) > 0) {
        await era.printAndWait(
          `「用嘴行吗？什么我都替你们舔，只要饶我一条命……」`,
        );
      }
    } else if (
      era.get(`talent:${target}:11`) === 1 ||
      era.get(`talent:${target}:12`) === 1 ||
      era.get(`talent:${target}:15`) === 1 ||
      era.get(`talent:${target}:30`) === 1 ||
      era.get(`talent:${target}:34`) === 1
    ) {
      await era.printAndWait(
        `「休想！绝不原谅你们！敢碰我一下试试，我就当场咬舌自尽！」`,
      );
    } else if (
      era.get(`talent:${target}:10`) === 1 ||
      era.get(`talent:${target}:26`) === 1
    ) {
      await era.printAndWait(`「真讨厌……已经……呀啊！」`);
    } else {
      await era.printAndWait(`「你们……差劲的人渣！」`);
    }
  } else {
    await era.printAndWait(`「有种就放马过来！就算被你们按住，我也绝不会屈服！」`);

    if (
      era.get(`talent:${target}:21`) === 1 ||
      era.get(`talent:${target}:22`) === 1
    ) {
      await era.printAndWait(`（……反正……马上要结束了……）`);
      return 0;
    } else if (
      era.get(`talent:${target}:17`) === 1 ||
      era.get(`talent:${target}:31`) === 1 ||
      era.get(`talent:${target}:36`) === 1
    ) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「前面随便你们用……求你们了，留我一条命就行……」`);

      if (
        era.get(`talent:${target}:106`) === 1 ||
        era.get(`exp:${target}:1`) > 0
      ) {
        await era.printAndWait(
          `「用后面也行……嫌脏的话，灌、灌肠也随你们……」`,
        );
      }

      if (era.get(`exp:${target}:22`) > 0) {
        await era.printAndWait(
          `「要我用嘴舔干净吗……？不洗也行……只要让我活着……」`,
        );
      }
    } else if (
      era.get(`talent:${target}:11`) === 1 ||
      era.get(`talent:${target}:12`) === 1 ||
      era.get(`talent:${target}:15`) === 1 ||
      era.get(`talent:${target}:30`) === 1 ||
      era.get(`talent:${target}:34`) === 1
    ) {
      await era.printAndWait(
        `「${sc()}绝不认输！就算身子被你们糟蹋了，心也绝不会屈服！」`,
      );
    } else if (
      era.get(`talent:${target}:10`) === 1 ||
      era.get(`talent:${target}:26`) === 1
    ) {
      await era.printAndWait(`「反正已经是奴隶了……挨上这种事，也是${sc()}的活儿吧……」`);
    } else {
      await era.printAndWait(`「随你们折腾吧，反正我早就麻木了。」`);
    }
  }

  return 0;
}

// dungeon_ryouzyoku_after_k1
async function dungeon_ryouzyoku_after_k1() {
  const target = era_flag.target;

  if (era.get(`talent:${target}:0`) === 1) {
    await era.printAndWait(`「哈哈……太好了……第一次总算保住了……」`);

    if (
      era.get(`talent:${target}:21`) === 1 ||
      era.get(`talent:${target}:22`) === 1
    ) {
      await era.printAndWait(`（……已经、想睡觉了……）`);
      return 0;
    }

    if (era.get(`exp:${target}:1`) > 20) {
      await era.printAndWait(`「后面合不拢了……要漏出来了……呜咕……」`);
    }

    if (era.get(`exp:${target}:22`) > 20) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「嘴里全是那股腥臊味……呕……」`);
    }

    if (era.get(`exp:${target}:20`) > 20) {
      await era.printAndWait(`「以后……真要拿这东西当水喝吗……」`);
    }
  } else {
    await era.printAndWait(`「没、没什么大不了的……总算结束了……」`);

    if (
      era.get(`talent:${target}:21`) === 1 ||
      era.get(`talent:${target}:22`) === 1
    ) {
      await era.printAndWait(`（……把心封死，就不会觉得痛了。）`);
      return 0;
    }

    if (era.get(`exp:${target}:0`) > 20) {
      await era.printAndWait(`「下面……被撑得松垮垮的，都合不拢了……」`);
    }

    if (era.get(`exp:${target}:1`) > 20) {
      await era.printAndWait(
        `「难道后面彻底坏了，以后要一直失禁吗……？不要……快帮我治好啊！」`,
      );
    }

    if (era.get(`exp:${target}:22`) > 20) {
      await era.printAndWait(`「下巴……快脱臼了……」`);
    }

    if (era.get(`exp:${target}:20`) > 20) {
      await era.printAndWait(`「逼我灌下这种东西……再这么下去非疯不可……」`);
    }
  }
}

// benki_koujo_k1
async function benki_koujo_k1() {
  const target = era_flag.target;
  const a = target;
  const target_name = chara_callname(target);
  const sc = () => self_call(target);

  if (game.train.肉便器行动 === 0) {
    if (game.dungeon.肉便器常识改写 === 1) {
      await era.printAndWait(
        `${maybe_opener('lashes', target, 0.15)}「向污秽的你们『布施』本来就是${self_call(a)}的『工作』，用不着这么感恩戴德的！」`,
      );
    } else if (era.get(`talent:${a}:76`) === 1) {
      await era.printAndWait(`「按顺序站好了！会帮你们一个个脱下来的……喏♪」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「按顺序排好队啦！」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「会好好服侍的、请排好队……」`);
    } else {
      await era.printAndWait(`「噫、好脏……」`);
    }
  } else if (game.train.肉便器行动 === 1) {
    if (era.get(`talent:${a}:76`) === 1) {
      await era.printAndWait(`「啊哈……女孩子的手可真会欺负人……嗯、那里……再多弄一点啦♪」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「……就算被女人弄……${sc()}的心里也只有主人啊……可是、为什么会这么舒服……」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「请、请再多教教${sc()}……女孩子的身体该怎么用才好……」`);
    } else {
      await era.printAndWait(`「咿……女人之间什么的……别、别碰那种地方啊……！」`);
    }
  } else if (game.train.肉便器行动 === 2) {
    if (game.dungeon.肉便器常识改写 === 1) {
      await era.printAndWait(`「把我催眠成兽奸便器……这手段还真够缺德的……」`);
      await era.printAndWait(
        `「算了，懒得再反抗了。被折腾成这副德行，人生也算彻底完蛋啦♪」`,
      );
    } else if (era.get(`talent:${a}:136`)) {
      await era.printAndWait(`「被狗上了啊……哇哦……爽爆了♪」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「这就前来服侍……」`);
    } else {
      await era.printAndWait(`「噫！滚开、不要！」`);
    }
  } else if (game.train.肉便器行动 === 3) {
    if (game.dungeon.肉便器常识改写 === 1) {
      await era.printAndWait(
        `「好嘞，尽管使劲侵犯吧！谁让这就是${self_call(a)}的『工作』呢，真拿你们没办法♪」`,
      );
    } else if (era.get(`talent:${a}:76`) === 1) {
      await era.printAndWait(`「两边的穴好像要连到一起了啊……♪」`);
    } else {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔咕……要、要去了……噗呜！」`);
    }
  } else if (game.train.肉便器行动 === 4) {
    if (era.get(`talent:${a}:76`) === 1) {
      await era.printAndWait(`「小穴里塞得满满的……啊哈、还把${sc()}当成便器……真是太过分了♪」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「……这种地方……明明只想让主人一个人用的……啊……好热……」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「请随意使用${sc()}的小穴……会好好侍奉的……」`);
    } else {
      await era.printAndWait(`「咿……不要……那里、那里不行啊……！」`);
    }
  } else if (game.train.肉便器行动 === 5) {
    if (era.get(`talent:${a}:76`) === 1) {
      await era.printAndWait(`「肛门也早就是便器了哟♪要进来就别磨蹭了啦♪」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「……后面什么的……才不会觉得舒服……啊……骗人……」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「肛门的话……请、请慢慢地……会用菊穴好好服侍的……」`);
    } else {
      await era.printAndWait(`「噫呜……那儿、那儿不是用来做这种事的……！」`);
    }
  } else if (game.train.肉便器行动 === 7) {
    if (game.dungeon.肉便器常识改写 === 1) {
      await era.printAndWait(
        `「啊哈，${sc()}就是兽奸便器${target_name}哟${heart(1)}」`,
      );
      await era.printAndWait(
        `「被魔王大人下了超强催眠，眼下正在挑战公开变态交尾呢${heart(1)}」`,
      );
      await era.printAndWait(
        `「看着催眠肉便器这副惨样，你们可要好好撸起来哟${heart(1)}」`,
      );
    } else if (era.get(`talent:${a}:136`)) {
      await era.printAndWait(
        `「兽奸便器${target_name}登场啦${heart(1)}难得一见的真人交尾大戏，可千万别眨眼哟${heart(1)}」`,
      );
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「这就前来服侍……」`);
    } else {
      await era.printAndWait(`「噫咦！不要过来！」`);
    }
  }

  return 0;
}

// dungeon_victory_k1
async function dungeon_victory_k1(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const a = target;
  const sc = () => self_call(target);

  await era.printAndWait(`「想赢${sc()}？下辈子吧！」`);

  if (
    era.get(`talent:${target}:21`) === 1 ||
    era.get(`talent:${target}:22`) === 1
  ) {
    await era.printAndWait(`「……结束了。」`);

    return 0;
  } else if (
    era.get(`talent:${target}:11`) === 1 ||
    era.get(`talent:${target}:12`) === 1 ||
    era.get(`talent:${target}:15`) === 1 ||
    era.get(`talent:${target}:30`) === 1 ||
    era.get(`talent:${target}:34`) === 1
  ) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「当然！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「就这点本事，也敢来拦路！」`);
    } else {
      await era.printAndWait(`「区区这种货色！」`);
    }
  } else if (
    era.get(`talent:${target}:10`) === 1 ||
    era.get(`talent:${target}:26`) === 1
  ) {
    await era.printAndWait(`「真是好险……」`);

    return 0;
  } else {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「${sc()}可是天才啊！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「呼呜……」`);
    } else {
      await era.printAndWait(`「这就是${sc()}的实力！」`);
    }
  }

  if (
    (era.get(`base:${a}:0`) * 100) / ((era.get(`maxbase:${a}:0`) || 0) < 50) ||
    (era.get(`base:${a}:1`) * 100) / ((era.get(`maxbase:${a}:1`) || 0) < 50)
  ) {
    await era.printAndWait(`（啧……体力好像有点撑不住了……）`);
  } else {
    await era.printAndWait(`「绝对不会输！」`);
  }

  return 0;
}

// dungeon_attack_k1
async function dungeon_attack_k1(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const sc = () => self_call(target);

  if (chara(target).invasion.状态 === 2) {
    if (
      era.get(`talent:${target}:21`) === 1 ||
      era.get(`talent:${target}:22`) === 1
    ) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「……碍事。」`);

      return 0;
    } else if (
      era.get(`talent:${target}:11`) === 1 ||
      era.get(`talent:${target}:12`) === 1 ||
      era.get(`talent:${target}:15`) === 1 ||
      era.get(`talent:${target}:30`) === 1 ||
      era.get(`talent:${target}:34`) === 1
    ) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「怪物！死吧！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「以为能打赢${sc()}吗？喝啊！」`);
      } else {
        await era.printAndWait(`「放马过来，看我把你们全揍趴下！」`);
      }
    } else if (
      era.get(`talent:${target}:10`) === 1 ||
      era.get(`talent:${target}:26`) === 1
    ) {
      await era.printAndWait(`「呜、什么啊这帮家伙！」`);

      return 0;
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「明明是怪物！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「魔王的爪牙没什么了不起的！」`);
      } else {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「看招！接下这一击吧！」`);
      }
    }
  } else {
    if (
      era.get(`talent:${target}:21`) === 1 ||
      era.get(`talent:${target}:22`) === 1
    ) {
      await era.printAndWait(`「……挡路了。」`);

      return 0;
    } else if (
      era.get(`talent:${target}:11`) === 1 ||
      era.get(`talent:${target}:12`) === 1 ||
      era.get(`talent:${target}:15`) === 1 ||
      era.get(`talent:${target}:30`) === 1 ||
      era.get(`talent:${target}:34`) === 1
    ) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「哼，什么都不懂的蠢货！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「蠢货，根本不懂魔王大人的伟大！」`);
      } else {
        await era.printAndWait(`「你马上就知道了」`);
      }
    } else if (
      era.get(`talent:${target}:10`) === 1 ||
      era.get(`talent:${target}:26`) === 1
    ) {
      await era.printAndWait(`「魔王军……不会输的！」`);

      return 0;
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「这是魔王大人赐给我的力量……！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「想赢？」`);
      } else {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「${sc()}获得了新生！」`);
      }
    }
  }

  return 0;
}

// colosseum_kojo_1
async function colosseum_kojo_1() {
  const target = era_flag.target;
  const assi = era_flag.assi;
  const target_name = chara_callname(target);
  const assi_name = chara_callname(assi);
  const master_name = chara_name(MASTER);
  const sc = () => self_call(target);

  if (era_flag.selectcom == 55 || era_flag.selectcom == 200) {
    if (era.get(`base:${target}:1`) <= 0) {
      await era.printAndWait(`${target_name}好像没有力气站起来了……`);
    } else {
      await era.printAndWait(
        `${target_name}感受着死斗场翻涌的热浪，望着即将登场的对手，忍不住打了个寒颤……`,
      );
    }
    return 0;
  }

  if (era_flag.selectcom == 56 || (era_flag.selectcom >= 201 && era_flag.selectcom <= 207)) {
    if (era.get(`base:${target}:1`) <= 0) {
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        await era.printAndWait(`「哇……你、你做了什么……」`);
        await era.printAndWait(`${target_name}武器脱手，双膝重重跪倒在地……`);
      } else {
        await era.printAndWait(`「哈……哈……这样的事……${sc()}……」`);
        await era.printAndWait(`${target_name}武器脱手，双膝重重跪倒在地……`);
      }
    } else {
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        await era.printAndWait(`「对、对手居然是你……开什么玩笑……」`);
        await era.printAndWait(
          `${target_name}看着奉${master_name}之命全副武装的${assi_name}，不由得咬紧了牙关……`,
        );
      } else {
        await era.printAndWait(`「嗯嗯……那种家伙……如果是平时的${sc()}……！」`);
        await era.printAndWait(
          `力量遭封的${target_name}看清眼下的战局，神色顿时焦躁起来……`,
        );
      }
    }
    return 0;
  }

  if (era_flag.selectcom === 31) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(`「啊呜……呜嗯……嗯咕……嗯……呼啊……」`);
      // 同一行输出：无后缀 PRINTFORM + 两条 SIF 的 PRINT
      // + 收行的 PRINTFORMW（#622）。SIF 条件提到语句外当条件、文本留在输出语句里
      const assi_has_penis =
        era.get(`talent:${assi}:121`) === 1 ||
        era.get(`talent:${assi}:122`) === 1;
      const assi_has_strap =
        era.get(`talent:${assi}:121`) !== 1 &&
        era.get(`talent:${assi}:122`) !== 1 &&
        era.get('item:4') === 1; // ITEM:PBAND 是内建非角色变量（4 号 = 假阳具），不再改写（#552）
      await era.printAndWait(
        `${assi_name}因为` +
          (assi_has_penis ? `真正的小鸡鸡` : '') +
          (assi_has_strap ? `假阳具` : '') +
          `被${target_name}含进嘴里，脸上露出无比舒畅的神情……`,
      );
    } else {
      await era.printAndWait(`「咕……这样的……明明不想舔……呜咕……嗯……嗯咕……」`);
      await era.printAndWait(
        `${target_name}被迫吸吮舔舐着散发恶臭的肉棒……`,
      );
    }
    return 0;
  }

  if (era_flag.selectcom === 5) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(`「${assi_name}……你、你不也是勇者吗，怎么能干这种事……啊呜！」`);
      await era.printAndWait(
        `${target_name}拼命想把${assi_name}的手从自己胸口推开……`,
      );
    } else {
      await era.printAndWait(`「啊啊啊……说、说了很痛啊！」`);
      await era.printAndWait(
        `${target_name}的乳房被粗暴地用力揉捏，痛得叫出了声……`,
      );
    }
    return 0;
  }

  if (era_flag.selectcom === 21) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(`「啊啊啊……啊！这、这样不行了、要坏掉了！」`);
      // 与上一段同型（#622）
      const assi_has_penis =
        era.get(`talent:${assi}:121`) === 1 ||
        era.get(`talent:${assi}:122`) === 1;
      const assi_has_strap =
        era.get(`talent:${assi}:121`) !== 1 &&
        era.get(`talent:${assi}:122`) !== 1 &&
        era.get('item:4') === 1; // ITEM:PBAND 是内建非角色变量（4 号 = 假阳具），不再改写（#552）
      await era.printAndWait(
        `${assi_name}一边听着悲鸣一边用` +
          (assi_has_penis ? `真正的小鸡鸡` : '') +
          (assi_has_strap ? `假阳具` : '') +
          `毫不留情地继续蹂躏着${target_name}的阴道……`,
      );
    } else if (game.train.死斗场敌种 === 206) {
      await era.printAndWait(`「嘎……嘎哈……咕嘿……呜哎哎……」`);
      await era.printAndWait(
        `可怜的${target_name}像被压扁的青蛙似的发出凄惨怪叫，整个人被死死架在半空蹂躏……`,
      );
    } else {
      await era.printAndWait(`「啊呜！别、别随心所欲地乱顶……${sc()}的里面……啊呜！」`);
      await era.printAndWait(`${target_name}就这样被怪物侵犯了下去……`);
    }
    return 0;
  }

  if (era_flag.selectcom === 27) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(
        `「啊啊啊……啊！屁、屁股要坏掉了……不行了、快停下！」`,
      );
      // 与上一段同型（#622）
      const assi_has_penis =
        era.get(`talent:${assi}:121`) === 1 ||
        era.get(`talent:${assi}:122`) === 1;
      const assi_has_strap =
        era.get(`talent:${assi}:121`) !== 1 &&
        era.get(`talent:${assi}:122`) !== 1 &&
        era.get('item:4') === 1; // ITEM:PBAND 是内建非角色变量（4 号 = 假阳具），不再改写（#552）
      await era.printAndWait(
        `${assi_name}一边听着悲鸣一边用` +
          (assi_has_penis ? `真正的小鸡鸡` : '') +
          (assi_has_strap ? `假阳具` : '') +
          `毫不留情地继续蹂躏着${target_name}的肛门……`,
      );
    } else if (game.train.死斗场敌种 === 206) {
      await era.printAndWait(`「嘎……嘎哈……咕嘿……呜哎哎……」`);
      await era.printAndWait(
        `可怜的${target_name}像被压扁的青蛙似的发出凄惨怪叫，整个人被死死架在半空蹂躏……`,
      );
    } else {
      await era.printAndWait(
        `「啊呜！……${sc()}这么……啊咕！屁、屁股要坏掉了……啊！」`,
      );
      await era.printAndWait(`${target_name}就这样被怪物侵犯了下去……`);
    }
    return 0;
  }

  if (era_flag.selectcom === 51) {
    await era.printAndWait(`「啊啊啊……媚药啊……啊啊啊……！」`);
    return 0;
  }

  return 0;
}

// ntr_koujo_k1
async function ntr_koujo_k1(rand, P) {
  const target = era_flag.target;
  const target_name = chara_callname(target);
  const sc = () => self_call(target);
  P = P ?? 0;

  // D 类加厚（ntr / colosseum / benki）：同处变体池的随机源，原句固定在池内第 1 支
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  if (chara(target).kojo.NTR再捕获 === 0) {
    // CFLAG:650  = 1（变量语义：CFLAG 族，650）
    chara(target).kojo.NTR再捕获 = 1;
  }

  if (P === 1) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「啊……咿……快拔出去！${sc()}可是魔王大人的东西……啊啊……别动啊！」`,
        );
      } else {
        await era.printAndWait(`「啊……不要……${sc()}是……不、不是你的东西啊……啊啊啊……快拔出去！」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「啊啊啊……为什么……这样……啊嗯！不行了……这样弄不行了啊！」`,
        );
      } else {
        await era.printAndWait(`「咿啊！……为什么……为什么会这样……啊嗯……住手啊你这家伙！」`);
      }
    }
    // CFLAG:651  = 1（变量语义：CFLAG 族，651）
    chara(target).kojo.NTR_651 = 1;
  } else if (P === 2) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「啊啊啊！再深一点！对、顶到底！啊……那里不行……${sc()}的后面……咿嗯${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「啊啊啊！……笨蛋……不要那么深……那里……那里是肛门啊……咿咿嗯${heart(1)}」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「啊啊啊……你这个变态……${sc()}的……肛门……你这笨蛋……啊……啊啊嗯！」`,
        );
      } else {
        await era.printAndWait(`「啊……啊……你、你这混蛋……不要弄那里……啊……啊啊嗯！」`);
      }
    }
    // CFLAG:652  = 1（变量语义：CFLAG 族，652）
    chara(target).kojo.NTR_652 = 1;
  } else if (P === 3) {
    if (era.get(`talent:${target}:136`)) {
      await era.printAndWait(
        `「啊嗯……狗狗的小鸡鸡好舒服啊……咿咿……天啊${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}一边被四周的观众嘲笑，一边沉浸在被狗侵犯的快感里……`,
      );
    } else if (
      era.get(`talent:${target}:76`) ||
      era.get(`talent:${target}:85`)
    ) {
      await era.printAndWait(
        `「啊啊啊……快住手！你们知道${sc()}是谁吗……啊哼……不要啊！」`,
      );
      await era.printAndWait(
        `四周的围观者冲着${target_name}大骂「叛徒」「魔女」，而她只能在骂声中被狗不断侵犯……`,
      );
    } else {
      await era.printAndWait(
        `「咿嗯……你们干的事跟魔王有什么两样！快停下……住手啊……咿啊啊！」`,
      );
    }
    // CFLAG:653  = 1（变量语义：CFLAG 族，653）
    chara(target).kojo.NTR_653 = 1;
  } else if (P === 4) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「哈……啊啊啊！太棒了……狂王大人，再狠狠侵犯${sc()}的小穴吧${heart(1)}爽得脑子都要坏掉了${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「哈……啊……不行……明明很讨厌……身体却……啊啊啊……好舒服${heart(1)}」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「咿咿……嗯啊……狂王大人的怀抱……好暖、好幸福啊……啊咕♪」`,
        );
      } else {
        await era.printAndWait(`「咿咿……咿嗯……明明不应该是这样的……啊……啊咕♪」`);
      }
    }
    // CFLAG:654  = 1（变量语义：CFLAG 族，654）
    chara(target).kojo.NTR_654 = 1;
  } else if (P === 5) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「啊嗯……大伙儿别客气，${sc()}的前面和后面随便你们用吧${heart(1)}咿嗯……两个洞一起被塞满了${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「啊嗯……${sc()}的两个穴……都、都给你们用……咿嗯……好舒服啊${heart(1)}」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「啊啊啊……居然被轮奸……咿嗯……不行了、别两个洞一起往里塞啊！啊啊！」`,
        );
      } else {
        await era.printAndWait(`「啊啊啊……笨蛋……笨蛋……不要一起……一个一个来啊……啊啊啊！」`);
      }
    }
    // CFLAG:655  = 1（变量语义：CFLAG 族，655）
    chara(target).kojo.NTR_655 = 1;
  } else if (P === 6) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      await era.printAndWait(
        `「喂……快点换下一个上啊……先交钱！嗯啊……别磨蹭了……啊啊♪」`,
      );
    } else {
      await era.printAndWait(
        `${maybe_opener('profile', target, 0.15)}「啊啊啊……${sc()}明明是勇者……怎么能有这种感觉……绝不行啊……咿啊啊！」`,
      );
    }
    // CFLAG:656  = 1（变量语义：CFLAG 族，656）
    chara(target).kojo.NTR_656 = 1;
  } else if (P === 7) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      await era.printAndWait(`「魔王大人……对不起……${sc()}……被狂王大人……玩坏了……」`);
      await era.printAndWait(
        `「能像这样侍奉狂王大人……比什么都让人快活啊……啊啊！」`,
      );
    } else {
      await era.printAndWait(`「狂王大人的……好美味……啊哎……呜咕……咕嘟……」`);
      await era.printAndWait(
        `${target_name}把灌进嘴里的浓液一口咽下，脸上露出了心满意足的笑……`,
      );
    }
    // CFLAG:657  = 1（变量语义：CFLAG 族，657）
    chara(target).kojo.NTR_657 = 1;
  } else if (P === 20) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (chara(target).event.妊娠相手 === 1) {
        await era.printAndWait(`「停下吧！魔王大人……不要拿走${sc()}的宝宝！」`);
      } else {
        await era.printAndWait(`「啊啊啊……${sc()}宝宝……讨厌、讨厌啊！」`);
      }
    } else {
      await era.printAndWait(`「嗯嗯……咕……真是过分……啊啊啊……」`);
    }
  }

  return 0;
}

// exucution_koujo_k1
async function exucution_koujo_k1() {
  // 处刑四档各补两层：A 同处多变体（原句固定第 1 支，rand_n 级联随机）；
  // B 关系追加（爱慕 85 / 淫乱 76 / 屈服刻印Lv3 / 兜底）。原句未动。
  const target = era_flag.target;
  const sc = () => self_call(target);
  const rand_n = (n) => Math.floor(Math.random() * n);
  const mark2 = era.get(`mark:${target}:2`) || 0;

  if (game.event.犬射精或处刑口上 === 4) {
    // A：肉便器刑
    if (rand_n(4) === 0) {
      await era.printAndWait(`「真是太好了……只要活着……就好了……」`);
    } else if (rand_n(3) === 0) {
      await era.printAndWait(
        `${maybe_opener('breath', target, 0.15)}「肉便器……？哼、那种东西、${sc()}才不会被弄坏呢……！」`,
      );
    } else if (rand_n(2) === 0) {
      await era.printAndWait(
        `「只要还活着……总会有办法的……${sc()}是这么决定的啊……！」`,
      );
    } else {
      await era.printAndWait(
        `「别用那种可怜的眼神看${sc()}……！${sc()}还没输呢……！」`,
      );
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「主人……看着吧。${sc()}会好好地活着回来的……！」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(
        `「哈……身体已经在期待了……这种事、${sc()}才不会承认呢……！」`,
      );
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……唔……身体、先认输了……不过心还没有……！」`);
    } else {
      await era.printAndWait(`「可恶……可恶啊……！${sc()}明明、还什么都没做……！」`);
    }
  } else if (game.event.犬射精或处刑口上 === 5) {
    // A：士兵化（意识抹除）
    if (rand_n(4) === 0) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「${sc()}、${sc()}的意识正在一点点散掉……啊……啊啊……」`);
    } else if (rand_n(3) === 0) {
      await era.printAndWait(
        `「意识……被涂掉了……${sc()}的……${sc()}的……啊啊……」`,
      );
    } else if (rand_n(2) === 0) {
      await era.printAndWait(
        `「住手……！${sc()}的脑袋……不是给你们玩的……！」`,
      );
    } else {
      await era.printAndWait(`「命令……？别开玩笑了……${sc()}不会听的……」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「主人……${sc()}的最后……还留着一句……喜欢……」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(
        `「哈……服从……服从……${sc()}的身体、已经知道该怎么做了……」`,
      );
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……遵命……${sc()}……遵命……啊啊……」`);
    } else {
      await era.printAndWait(`「不要……！${sc()}还是${sc()}啊……！」`);
    }
  } else if (game.event.犬射精或处刑口上 === 6) {
    // A：示众
    if (rand_n(4) === 0) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「好恨啊……！」`);
    } else if (rand_n(3) === 0) {
      await era.printAndWait(
        `「看啊、看啊！${sc()}的脸、就那么好玩吗……！」`,
      );
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「记住今天……${sc()}总有一天要你们加倍还回来……！」`);
    } else {
      await era.printAndWait(`「……哼。至少别让${sc()}低头啊……」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(
        `「主人……就算被这样看着……${sc()}也不会说后悔……！」`,
      );
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「被看着……被看着……身体居然……啊啊、可恶……！」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……随你们看吧……${sc()}已经、不想挣了……」`);
    } else {
      await era.printAndWait(`「畜生……！畜生畜生……！」`);
    }
  } else if (game.event.犬射精或处刑口上 === 7) {
    // A：消去记忆后释放
    if (rand_n(4) === 0) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「诶……？${sc()}……是谁来着……？啊哈、连自己的名字都想不起来、真奇怪啊……」`);
    } else if (rand_n(3) === 0) {
      await era.printAndWait(
        `「忘了……？${sc()}……${sc()}的名字……连这个也要拿走吗……」`,
      );
    } else if (rand_n(2) === 0) {
      await era.printAndWait(
        `「啊哈……真方便啊……全都擦干净就当没发生过……！」`,
      );
    } else {
      await era.printAndWait(
        `「……那就忘吧。不过，别指望${sc()}再当同一头蠢货……」`,
      );
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(
        `「就算忘了……再见到主人的时候……${sc()}一定还会喜欢上的……」`,
      );
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「忘掉之后再被抱一次……也不错呢……啊哈……」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……忘了吧……${sc()}已经不会再反抗了……」`);
    } else {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「呜……脑袋里、空空的……好奇怪啊……」`);
    }
  }
}

// museum_koujo_k1
async function museum_koujo_k1(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));

  if (game.event.博物馆口上 === 0) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「我才不要这么死啊！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「喂、谁准你们碰的！……啊、手……手抬不起来了……」`);
    } else {
      await era.printAndWait(`「石化魔法是吧……行、等我出来、第一个找你们算账！」`);
    }
  } else if (game.event.博物馆口上 === 1) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「我不要变成这种玩具啊！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「把活着的我做标本……你们是想看我怎么死吗！」`);
    } else {
      await era.printAndWait(`「玻璃擦那么亮干什么，我还没打算让你们看个够！」`);
    }
  } else if (game.event.博物馆口上 === 2) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「蜡……蜡像什么的、别开玩笑了！谁要被做成那种便宜货啊……！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「便宜货？便宜货能做得这么像我吗……我自己都吓一跳！」`);
    } else {
      await era.printAndWait(`「表情定住了……那就让我这么瞪着，正好！」`);
    }
  } else if (game.event.博物馆口上 === 3) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`（咕……如果力量没被封印的话、这、这种打扮……！）`);
      await era.printAndWait(`「这、这样摆就行了吧？要拍就赶紧弄完！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「姿势是谁想的主意？……我记下了，不会忘的！」`);
    } else {
      await era.printAndWait(`「衣服就这一件？这种程度也想拿来摆着看！」`);
    }
  } else if (game.event.博物馆口上 === 4) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「身、身体……不再是人了……不、不要！谁来救救我……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「咔哒咔哒……吵死了！不许再摆弄我的手臂！」`);
    } else {
      await era.printAndWait(`「关节做成这样……是在替我做决定吧，可恶……」`);
    }
  } else if (game.event.博物馆口上 === 5) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「金属……？哼、倒是挺相配的……不过，可别想着冻在里面……！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「金属啊……凉是凉、可这身子总算硬气起来了！」`);
    } else {
      await era.printAndWait(`「敲吧敲吧，反正我现在连脸红都做不到了！」`);
    }
  } else if (game.event.博物馆口上 === 6) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「冰……好冷……为什么非得是这样……呀、好冷啊……！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「冷……冷死了……谁、谁把我的血也冻住了……！」`);
    } else {
      await era.printAndWait(`「外面看得一清二楚……喂、不许笑！」`);
    }
  } else if (game.event.博物馆口上 === 7) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「宝石……？唔、闪闪发亮倒是不赖……不过，可不想被摆在台子上啊……！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「宝石？……照得这么亮、连我不想被人看见的地方都亮着！」`);
    } else {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「摆在中间……等着，等我哪天能动了，先砸了这展台！」`);
    }
  } else if (game.event.博物馆口上 === 8) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「家、家具……？！居然要变成椅子什么的……开什么玩笑啊！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「椅子？！让我当椅子……谁坐上来我就把谁掀下去！」`);
    } else {
      await era.printAndWait(`「这个位置……每天都要看你们的背影吗，开什么玩笑！」`);
    }
  } else if (game.event.博物馆口上 === 9) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「画……画像……？哼、至少要画得漂亮一点啊……！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「画师呢？让他来、我要亲眼看看他把我画成什么样！」`);
    } else {
      await era.printAndWait(`「挂在墙上……哼、至少这副样子比石像好看……」`);
    }
  }
}

// banishment_koujo_k1
async function banishment_koujo_k1(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%

  // 【D 批】流放口上：76 淫乱 / 85 爱慕 / 兜底 三档，各档内 2-3 支变体，
  // 原句固定在兜底支的第一支（逞强腔调不变：先否认、再嘴硬、最后漏一句真心）。

  if (game.event.流放口上 === 0) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「封印就封印吧……反正${sc()}这副身子，早就被你调教得服服帖帖了啊！」`);
      } else {
        await era.printAndWait(`「啊哈……没了力量的话，那就只能靠这副身子把主人伺候到服气为止了吧！」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「力量没了，${sc()}就再也保护不了你了……这种事，绝对不要啊……」`);
      } else {
        await era.printAndWait(`「别拿走啊……${sc()}还想多站在主人身边一会儿呢！」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「骗、骗人吧……${sc()}的力量该不会被封印了吧……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「手……举不起来……连剑都握不住了……骗人的吧……」`);
      } else {
        await era.printAndWait(`「啊……啊啊……${sc()}、${sc()}居然在发抖……真是丢脸啊……！」`);
      }
    }
    await era.printAndWait(`咒印刚一亮起，${target_name}握剑的手就再也抬不起来了。`);
  } else if (game.event.流放口上 === 1) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「男人的身子……啊哈，那${sc()}不就能更用力地抱紧主人了吗！」`);
      } else {
        await era.printAndWait(`「变成男人？行啊，那${sc()}就用这副身子，把你弄到求饶为止！」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「不要……变成那样，${sc()}就不能再被主人抱在怀里了啊！」`);
      } else {
        await era.printAndWait(`「${sc()}这副身子可是你亲手调教出来的……别把我改成别的样子啊……」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「男、男性化……？${sc()}要变成男人……？开什么玩笑、那种东西……！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「胸……在变平……声音……也变粗了……不要啊……！」`);
      } else {
        await era.printAndWait(`「这种事……${sc()}绝对不承认……绝对不承认啊……！」`);
      }
    }
    await era.printAndWait(`骨骼咯吱作响，${target_name}咬着牙，一声都没喊出来。`);
  } else if (game.event.流放口上 === 2) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「忘掉的话，那就麻烦主人再教我一遍咯！${sc()}这副身子学得可快了！」`);
      } else {
        await era.printAndWait(`「记忆没了也没关系……${sc()}的身子还记得怎么伺候你呢！」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「别的都可以拿走……唯独关于你的记忆，求你给我留下来吧！」`);
      } else {
        await era.printAndWait(`「忘了主人的话……${sc()}就不再是${sc()}了啊！」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「记忆……？${sc()}的记忆、你要随便抹掉吗……！那种事……绝对不要啊……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「那些日子……那些被你抱在怀里的日子，全都要抹成白纸吗！」`);
      } else {
        await era.printAndWait(`「不要……${sc()}在忘……已经在忘了……啊啊……！」`);
      }
    }
    await era.printAndWait(`${target_name}抓着自己的头发，像是想把什么按住。`);
  } else if (game.event.流放口上 === 3) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「变成猫的话，${sc()}就能整天赖在主人腿上了嘛……啊哈，这也不赖！」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「当猫也行啊，那${sc()}就用叫声伺候你……喵……听得见吧！」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「不要……${sc()}还想亲口喊你的名字啊！」`);
      } else {
        await era.printAndWait(`「变成那样，${sc()}就再也没法亲口对你说喜欢了……不要啊……」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「小、小动物……？${sc()}要变成猫什么的……？不要啊、那样连话都说不了了啊……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「手……在缩小……指甲……变成爪子了……！」`);
      } else {
        await era.printAndWait(`「${sc()}的耳朵……在动……不要看……不要看啊……！」`);
      }
    }
    await era.printAndWait(`她的耳朵先动了一下，然后整个人都缩了下去。`);
  } else if (game.event.流放口上 === 4) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「回去也行啊……那${sc()}就带着这副被你调教透了的身子回去咯！哈哈！」`);
      } else {
        await era.printAndWait(`「回到从前？${sc()}这副身子可回不去了……主人你得负责啊！」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「回去的话，就再也见不到主人了……那种事，绝对不要！」`);
      } else {
        await era.printAndWait(`「${sc()}早就回不去了……从遇见你的那天起，就再也回不去了……」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「回到……成为勇者之前……？${sc()}的、那个家……不、不要！只有这个不行啊……！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「那个家……${sc()}明明发过誓不回去的……」`);
      } else {
        await era.printAndWait(`「勇者……${sc()}早就不是了啊……现在让${sc()}回去又能怎样……！」`);
      }
    }
    await era.printAndWait(`说到最后${target_name}的声音低了下去，像是自己也不信这份逞强。`);
  }
}

// public_exucution_koujo_k1
async function public_exucution_koujo_k1() {
  if (game.event.公开处刑口上 === 0) {
    await era.printAndWait(`「不要啊……咿啊！再弄下去真的要坏掉了！」`);
  } else if (game.event.公开处刑口上 === 1) {
    await era.printAndWait(`「畜生……畜生畜生……！」`);
  } else if (game.event.公开处刑口上 === 2) {
    await era.printAndWait(`「……啊哈……连魂魄都要被捏碎啊……不过，就算消失了也绝对不会承认输了的……！」`);
  }
}

// grotesque_koujo_k1
async function grotesque_koujo_k1() {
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

// enterenemy_koujo_k1
async function enterenemy_koujo_k1() {
  const target = era_flag.target;
  const a = target;

  if (era.get(`talent:${a}:21`) === 1 || era.get(`talent:${a}:22`) === 1) {
    await era.printAndWait(`「……${self_call(a)}会打倒魔王的」`);
  } else if (
    era.get(`talent:${a}:11`) === 1 ||
    era.get(`talent:${a}:12`) === 1 ||
    era.get(`talent:${a}:15`) === 1 ||
    era.get(`talent:${a}:30`) === 1 ||
    era.get(`talent:${a}:34`) === 1
  ) {
    await era.printAndWait(`「区区魔王，吃我一击就够呛了！」`);
  } else if (
    era.get(`talent:${a}:10`) === 1 ||
    era.get(`talent:${a}:26`) === 1
  ) {
    await era.printAndWait(
      `${maybe_opener('cheek', target, 0.15)}「${self_call(a)}真能打倒魔王吗……不对，一定打得倒！」`,
    );
  } else {
    await era.printAndWait(`「管你魔王有多大本事，乖乖受死吧！」`);
  }
}

// gohoubi_request_koujo_k1
async function gohoubi_request_koujo_k1(cid) {
  const target = era_flag.target;
  const a = cid ?? target;

  if (chara(a).stronghold.要求奖赏 === 0) {
    await era.printAndWait(`「报酬嘛，直接给钱就行！多谢关照啦！」`);
  } else if (
    chara(a).stronghold.要求奖赏 === 1 ||
    chara(a).stronghold.要求奖赏 === 2 ||
    chara(a).stronghold.要求奖赏 === 3
  ) {
    // 同一行输出：无后缀 PRINTFORM + IF/ELSEIF 的
    // PRINT（互斥三支）+ 收行的 PRINTFORMW（#622）。条件提到语句外、文本留在语句里
    const reward = chara(a).stronghold.要求奖赏;
    await era.printAndWait(
      `「打赢回来之后，奖赏我要和` +
        (reward === 1 ? `狗` : reward === 2 ? `猪` : reward === 3 ? `马` : '') +
        `交尾！」`,
    );
  } else if (chara(a).stronghold.要求奖赏 === 4) {
    await era.printAndWait(`「嘿、等我凯旋回来，可得先赏我一个吻哟！」`);
  } else if (chara(a).stronghold.要求奖赏 === 5) {
    await era.printAndWait(`「喂，要是我把勇者放倒了……奖赏就跟我做爱吧！」`);
  } else if (chara(a).stronghold.要求奖赏 === 6) {
    await era.printAndWait(`「等我赢了回来，那白色的东西……能让我喝个够吧？」`);
  } else if (chara(a).stronghold.要求奖赏 === 7) {
    await era.printAndWait(`「打赢了就当庆功，开一场性爱派对吧！」`);
  } else if (chara(a).stronghold.要求奖赏 === 8) {
    await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「魔王大人……赢了回来，能赏我喝尿吗……？」`);
  } else if (chara(a).stronghold.要求奖赏 === 9) {
    await era.printAndWait(
      `「打赢了勇者的话，我想拿小穴好好夹一夹包茎处男那根小肉棒呢！」`,
    );
  }
}

// gohoubi_after_koujo_k1
async function gohoubi_after_koujo_k1(cid, choice) {
  const target = era_flag.target;
  const a = cid ?? target;

  if (choice === 0) {
    await era.printAndWait(`「切，难得我拼了把命呢……！」`);
  } else if (choice === 1) {
    await era.printAndWait(`「哼哼，这种勋章，我要攒得比谁都多！」`);
  } else if (choice === 2) {
    if (chara(a).stronghold.要求奖赏 === 0) {
      await era.printAndWait(`「谢啦！这下又能痛痛快快去扫货咯！嘻嘻！」`);
    } else if (chara(a).stronghold.要求奖赏 === 1) {
      if (era.get(`talent:${a}:0`) === 1) {
        await era.printAndWait(`「啊啊啊！用后面和狗交尾！太棒了、爽翻啦！」`);
      } else {
        await era.printAndWait(`「啊啊啊！和狗交尾！太棒了、爽翻啦！」`);
      }
    } else if (chara(a).stronghold.要求奖赏 === 2) {
      if (era.get(`talent:${a}:0`) === 1) {
        await era.printAndWait(`「啊啊啊！用后面和猪交尾！太棒了、爽翻啦！」`);
      } else {
        await era.printAndWait(`「啊啊啊！和猪交尾！太棒了、爽翻啦！」`);
      }
    } else if (chara(a).stronghold.要求奖赏 === 3) {
      if (era.get(`talent:${a}:0`) === 1) {
        await era.printAndWait(`「啊啊啊！用后面和马交尾！太棒了、爽翻啦！」`);
      } else {
        await era.printAndWait(`「啊啊啊！和马交尾！太棒了、爽翻啦！」`);
      }
    } else if (chara(a).stronghold.要求奖赏 === 4) {
      await era.printAndWait(`「嗯、唔嗯……啾……接吻太美妙了……${heart(1)}」`);
    } else if (chara(a).stronghold.要求奖赏 === 5) {
      if (era.get(`abl:${a}:2`) > era.get(`abl:${a}:3`)) {
        await era.printAndWait(`「拿性交当奖赏！简直太棒了、最爽不过啦${heart(1)}」`);
      } else {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「后面太爽了！爽透了……啊啊啊还要更多${heart(1)}」`,
        );
      }
    } else if (chara(a).stronghold.要求奖赏 === 6) {
      await era.printAndWait(
        `「好喝……魔王大人的精液太美味了……我还想要更多，行不行？」`,
      );
    } else if (chara(a).stronghold.要求奖赏 === 7) {
      if (era.get(`talent:${a}:0`) === 1) {
        await era.printAndWait(
          `「啊啊啊……果然还是性爱派对最痛快！再来一场${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「啊啊啊……果然还是性爱派对最痛快！再来一场${heart(1)}」`,
        );
      }
    } else if (chara(a).stronghold.要求奖赏 === 8) {
      await era.printAndWait(`「尿液……真好喝，魔王大人♪」`);
    } else if (chara(a).stronghold.要求奖赏 === 9) {
      if (era.get(`abl:${a}:2`) > era.get(`abl:${a}:3`)) {
        await era.printAndWait(`「看吧，这下你也算尝到当男子汉的滋味了吧？」`);
      } else {
        await era.printAndWait(`「虽然走的是后面，不过我这里的紧致程度也不赖吧？」`);
      }
    }
  }
}

// osioski_koujo_k1
async function osioski_koujo_k1(cid, choice) {
  const target = era_flag.target;
  const a = cid ?? target;

  if (choice === 0) {
    await era.printAndWait(`「得、得救了……」`);
  } else if (choice === 1) {
    if (era.get(`abl:${a}:21`) >= 3) {
      await era.printAndWait(`「啊啊啊！电击惩罚太带劲了！」`);
    } else {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「别、别电了！饶了我这一次吧！咿啊！」`);
    }
  } else if (choice === 2) {
    if (era.get(`abl:${a}:17`) >= 4) {
      await era.printAndWait(
        `「看好了！魔王大人的专属奴隶${self_call(a)}当众自慰的样子，都睁大眼睛瞧仔细了！」`,
      );
    } else {
      await era.printAndWait(
        `「啊啊……${self_call(a)}怎么会起反应……别、别看了，全被看光了啊！」`,
      );
    }
  } else if (choice === 3) {
    if (era.get(`abl:${a}:17`) >= 6) {
      await era.printAndWait(`「像这样一边排泄一边自慰……太刺激了${heart(1)}」`);
    } else {
      await era.printAndWait(`「嗯嗯……为什么会这样……讨厌、讨厌啊……！」`);
    }
  } else if (choice === 4) {
    if (era.get(`abl:${a}:21`) >= 3) {
      await era.printAndWait(
        `「啊啊嗯！再来、再狠一点！最喜欢主人的鞭子了！」`,
      );
    } else {
      await era.printAndWait(`「我错了！下次一定赢回来，别打了！」`);
    }
  } else if (choice === 5) {
    if (era.get(`talent:${a}:88`) === 1 || era.get(`talent:${a}:76`) === 1) {
      await era.printAndWait(
        `「对准${self_call(a)}的脸滋过来吧……呜咕噗……嗯哈，尿液真好喝${heart(1)}」`,
      );
    } else {
      await era.printAndWait(`「呕……别再往我脸上弄了……」`);
    }
  } else if (choice === 6) {
    await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「……唔。别指望这点惩罚就能让我低头。」`);
  } else if (choice === 7) {
    await era.printAndWait(`「咕……肚子都饿扁了……」`);
  } else if (choice === 8) {
    await era.printAndWait(
      `「实在憋不住了！再不和主人做爱真要疯了！求你了，快把${self_call(a)}按倒狠狠干吧！」`,
    );
  } else if (choice === 9) {
    await era.printAndWait(`「咕噜咕噜……噗哈、咳咳！」`);
  }
}

// gobi_koujo_k1（ARG:0）
function gobi_koujo_k1(arg0, rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));

  if (arg0 === 1) {
    return `哎哟♪`;
  } else if (arg0 === 2) {
    return `哎呦！`;
  } else if (arg0 === 3) {
    return `哎……`;
  } else if (arg0 === 4) {
    return `哎哟……什么、不好？！`;
  } else if (arg0 === 5) {
    return `这样的事……`;
  } else {
    if (rand_n(3) === 0) {
      return `哈。`;
    } else if (rand_n(2) === 0) {
      return `哎呦。`;
    } else {
      return `的啦。`;
    }
  }
}

kojo_message_com_family.register(1, kojo_message_com_1);
kojo_append_after_family.register(1, kojo_append_after_1);
dog_kojo_family.register(1, dog_kojo_1);
colosseum_kojo_family.register(1, colosseum_kojo_1);
kojo_message_palamcng_family.register(1, kojo_message_palamcng_1);
kojo_message_markcng_family.register(1, kojo_message_markcng_1);
self_kojo_family.register(1, self_kojo_k1);
ryouzyoku_kojo_family.register(1, dungeon_ryouzyoku_k1);
ryouzyoku_after_kojo_family.register(1, dungeon_ryouzyoku_after_k1);
benki_koujo_family.register(1, benki_koujo_k1);
dungeon_victory_family.register(1, dungeon_victory_k1);
dungeon_attack_family.register(1, dungeon_attack_k1);
ntr_koujo_family.register(1, ntr_koujo_k1);
exucution_koujo_family.register(1, exucution_koujo_k1);
museum_koujo_family.register(1, museum_koujo_k1);
banishment_koujo_family.register(1, banishment_koujo_k1);
public_exucution_koujo_family.register(1, public_exucution_koujo_k1);
grotesque_koujo_family.register(1, grotesque_koujo_k1);
enterenemy_koujo_family.register(1, enterenemy_koujo_k1);
gohoubi_request_koujo_family.register(1, gohoubi_request_koujo_k1);
gohoubi_after_koujo_family.register(1, gohoubi_after_koujo_k1);
osioski_koujo_family.register(1, osioski_koujo_k1);
gobi_koujo_family.register(1, gobi_koujo_k1);

module.exports = { kojo_message_com_1 };
