const { maybe_opener } = require('#/kojo/openers');
const { dog_ref } = require('#/kojo/dog-ref');
const { is_assiplay, player_rod_mode, target_is_male } = require('#/kojo/player-anatomy');
const target = { lazy: true };
/* eslint-disable no-irregular-whitespace, no-dupe-else-if */
/**
 * @file 冷徹性格口上 K4：指令口上全量 + 非调教口上（issue #235 全量复核）。
 *
 * == 头部检查（K4 与 K3/K5 不同，逐文件不同） ==
 *
 * kojo_message_com_4 的检查（实测）：
 *   1. TEQUIP:45 && SELECTCOM != 45（口塞）→ 跳过；
 *   2. TFLAG:899（失神）→ 跳过；
 *   3. TEQUIP:89（兽奸）→ **岔去本文件真身 dog_kojo_4**；
 *   4. TEQUIP:90（触手）→ 跳过；
 *   5. TEQUIP:55（死斗场）→ **岔去本文件真身 colosseum_kojo_4**。
 * K4 没有 ASSI 检查（整行注释）与 TALENT:9 检查（该素质只在
 * self_kojo_k4 的妊娠/出产分支读）——契约测试按角色检查集逐条驱动。
 *
 * == 状态机（CFLAG:301-400） ==
 *
 * 指令口上按 SELECTCOM 平铺、每指令一对 CFLAG 计数器（301 爱抚 / 302 舔阴 /
 * 303 肛门爱抚 / 304 自慰 / 306 胸爱抚 / 307 接吻 / 308 自己扒开 / 309 插入
 * 手指 / 310 舔肛 / 311 振动宝石 / 312 壶虫 / 313 振动杖 / 314 肛门虫 /
 * 315 阴蒂夹 / 316 乳头夹 / 317 榨乳器 / 320 肛珠 / 321 正常位 / 322 背后位 /
 * 323 对面座位 / 324 背面座位 / 327-330 肛交四式 / 331 手淫 / 332 口交 /
 * 333 乳交 / 334 股间性交 / 335 骑乘位 / 336 全身擦洗 / 337 骑乘位肛交 /
 * 338 肛门侍奉 / 341 打屁股 / 342 鞭 / 343 针 / 344 眼罩 / 345 绳子 /
 * 346 口塞 / 347 灌肠肛塞 / 356 放置 / 357 交谈 / 381 强制口交）。
 * 各支「初回 → 1；二回目以降按素质/刻印分档取首个命中」写入逐档值
 * （FLAG:7 == 2 时上限旁路、同支每次出声；== 1 时逐阶段只出一次）。
 *
 * == 非调教口上（#209 结论 2：这张工单连带） ==
 *
 * dog_kojo_4（兽奸）与 colosseum_kojo_4（死斗场）由头部检查直调（真身
 * 在本文件，不经分发族）；benki_koujo_k4 / ntr_koujo_k4 / exucution_koujo_k4 /
 * museum_koujo_k4 / banishment_koujo_k4 / public_exucution_koujo_k4 /
 * grotesque_koujo_k4 / enterenemy_koujo_k4 / gohoubi_request_koujo_k4 /
 * gohoubi_after_koujo_k4 / osioski_koujo_k4 / gobi_koujo_k4 /
 * dungeon_ryouzyoku_k4 / dungeon_ryouzyoku_after_k4 / dungeon_victory_k4 /
 * dungeon_attack_k4 以 module 导出，并在文件末尾统一注册进各自的分发族
 * （self_kojo_k4 进 self_kojo_family；#514 把此前漏掉的 12 处一并补齐）。
 */

const era = require('#/era-electron');
const { sell_maturo_k0 } = require('#/system/stronghold/sell-maturo');
const { on, TIER } = require('#/system/event/registry');
const era_flag = require('#/era-utils/era-flag');
const { PALAMLV } = require('#/era-utils/palam-level');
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
const { heart, allow_legacy_resist_first, mark_first_played, has_body_gap } = require('#/kojo/kojo-text');
// 本项目新增 play（COM136–159）的 K4（冷静）专属口上。见该模块文件头。
const { kojo_newplay_4 } = require('#/kojo/kojo-newplay-k4');
const {
  kojo_thicken_4,
  kojo_append_after_4,
} = require('#/kojo/kojo-k4-thicken');
const { game } = require('#/facade/game');
const { chara } = require('#/facade/chara');
const { chara_callname, chara_name } = require('#/utils/callname-utils');

/** 读未声明的序号返回 undefined 而非 0（#13），口上条件一律 || 0 保底处理 */
const era0 = (k) => era.get(k) || 0;

// EVENTTRAIN #PRI 档：存在标志 + 总开关补 0
on(
  'EVENTTRAIN',
  () => {
    game.kojo.口上存在_4 = 1; // FLAG:104 = 1（K4 口上存在标志）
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
    game.kojo.口上存在_4 = 0;
  },
  TIER.LATER,
);

/**
 * EVENTTRAIN NORMAL 档：调教开始时的口上。
 *
 * 检查：FLAG:7 <= 0 跳过、TALENT:164 != 1 跳过；此后按
 * CFLAG:201 状态机推进：初调教（0）→ NTR 再捕获（>=1 && CFLAG:650 == 1）→
 * 屈服刻印Lv2/3（各一次）→ 淫乱（一次）→ 爱慕（一次）→ 助手分支
 * （ASSI < 0 或无名助手 → K4_KOJO2；助手口上模板未填写）。
 */
on(
  'EVENTTRAIN',
  async () => {
    const target = era_flag.target;
  if ((era.get(`ex_talent:${target}:2`) || 0) !== 0) return 0;
  if (((era.get(`talent:${target}:220`) || 0) !== 0 || (target >= 201 && target <= 210) || target === 100) && (era.get(`ex_talent:${target}:2`) || 0) === 0) return 0;
    const target_name = chara_callname(target); // %SAVESTR:TARGET%
    const player_name = chara_callname(era_flag.player); // %SAVESTR:PLAYER%
    const master_name = chara_name(0); // %CALLNAME:MASTER%（MASTER 恒角色 0）
    if (era0('flag:7') <= 0) {
      return 0;
    }
    if (era0(`talent:${target}:164`) != 1) {
      return 0;
    }
    if ((era.get(`cflag:${target}:9387`) || 0) > 0) {
      if (chara(target).kojo.初调教 == 0) chara(target).kojo.初调教 = 1;
      return 0;
    }

    if (era0(`cflag:${target}:201`) == 0) {
      era.drawLine();
      if (era0(`talent:${target}:314`) == 3) {
        await era.printAndWait(
          `${maybe_opener('shoulder', target, 0.15)}「若把我和那些在魔界堕落的同胞混为一谈，你的判断从一开始就错了。」`,
        );
        await era.printAndWait(`「我体内流淌的高贵血脉，绝不可能被你玷污。」`);
      } else if (era0(`talent:${target}:314`) == 4) {
        await era.printAndWait(`「身为精灵勇者，我绝不会向黑暗低头。」`);
        await era.printAndWait(`「即便同伴都在淫威下折服，我也不会步她们的后尘。」`);
      } else {
        await era.printAndWait(`「……原来如此，用这座牢狱来封锁我的力量么。」`);
        await era.printAndWait(
          `「卑鄙的手段。可惜全是徒劳，你休想让我屈服。」`,
        );
      }

      if (era0(`cflag:${target}:42`) == 83) {
        await era.printAndWait(`话音未落，${target_name}面无表情地推了推眼镜。`);
      }
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      era.set(`cflag:${target}:201`, 1);
      return 1;
    } else if (
      era0(`cflag:${target}:201`) >= 1 &&
      era0(`cflag:${target}:650`) == 1
    ) {
      if (era0(`talent:${target}:85`) || era0(`talent:${target}:76`)) {
        era.drawLine();
        await era.printAndWait(
          `将看过水晶球的事告知${target_name}后，她的血色霎时褪尽。`,
        );
        await era.printAndWait(
          `「……你已经看见了么。事到如今，我也没有辩解的余地。」`,
        );
        await era.printAndWait(
          `「在狂王身下失去理智、被快感彻底击溃……那副丑态，竟然毫无保留地落在了你眼里……」`,
        );
        await era.printAndWait(
          `${target_name}咬紧下唇，眼眶泛红却仍勉力挺直脊背。背叛${player_name}的悔恨，与身体在狂王手下溃败的耻辱，正同时撕扯着她的理智。`,
        );

        // CFLAG:650  = 0（变量语义：CFLAG 族，650）
        era.set(`cflag:${target}:650`, 0);
      } else {
        era.drawLine();
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「背叛过一次的棋子，本就没有资格再留在魔王身边。」`,
        );
        await era.printAndWait(`「我已是战败之身，要杀要剐，随你处置。」`);

        // CFLAG:650  = 0（变量语义：CFLAG 族，650）
        era.set(`cflag:${target}:650`, 0);
      }
      return 1;
    } else if (
      era0(`cflag:${target}:201`) < 2 &&
      era0(`mark:${target}:2`) == 1
    ) {
      era.drawLine();
      await era.printAndWait(`「手段还算棘手，但想靠这种程度动摇我，未免太天真了。」`);
      // CFLAG:201  = 2（变量语义：CFLAG 族，201）
      era.set(`cflag:${target}:201`, 2);
      return 1;
    } else if (
      era0(`cflag:${target}:201`) < 3 &&
      era0(`mark:${target}:2`) == 2
    ) {
      era.drawLine();
      await era.printAndWait(
        `「呼吸和脉搏都在紊乱……不对，只是暂时的失调。我还是我，绝不会就此屈服。」`,
      );
      // CFLAG:201  = 3（变量语义：CFLAG 族，201）
      era.set(`cflag:${target}:201`, 3);
      return 1;
    } else if (
      era0(`cflag:${target}:201`) < 4 &&
      era0(`mark:${target}:2`) == 3 &&
      era0(`talent:${target}:85`) == 0
    ) {
      era.drawLine();
      await era.printAndWait(
        `「……理智压不住身体的反应了。承认吧，这一局是我输了。真是彻底的屈辱。」`,
      );
      // CFLAG:201  = 4（变量语义：CFLAG 族，201）
      era.set(`cflag:${target}:201`, 4);
      return 1;
    } else if (
      era0(`cflag:${target}:201`) < 5 &&
      era0(`talent:${target}:76`) == 1 &&
      era0(`talent:${target}:85`) == 0
    ) {
      era.drawLine();
      await era.printAndWait(`${target_name}平日里滴水不漏的冷静已彻底崩解。`);
      await era.printAndWait(`引以为傲的理性被快感重写，只余下对交合赤裸而精准的执念。`);
      await era.printAndWait(
        `她伏低身躯，主动塌下腰肢，抬起眼直直望向${master_name}。`,
      );
      await era.printAndWait(
        `「身体已经完全被改写了……靠我自己根本压不下去。别再浪费时间，给我肉棒，现在就要。」`,
      );
      // CFLAG:201  = 5（变量语义：CFLAG 族，201）
      era.set(`cflag:${target}:201`, 5);
      return 1;
    } else if (
      era0(`cflag:${target}:201`) < 6 &&
      era0(`talent:${target}:85`) == 1
    ) {
      era.drawLine();
      await era.printAndWait(`${target_name}沉静地注视着${master_name}，罕见地放缓了语速。`);
      await era.printAndWait(
        `「我观察了你很久。无论手腕还是器量，魔王大人都远胜我过去效忠过的一切对象……不必露出意外的神情，这是我深思熟虑后的结论。」`,
      );
      await era.printAndWait(
        `${target_name}略微垂眸，耳根泛起薄红，却仍吐字清晰地说道：「魔王大人，今后请让我留在你身侧，将一切托付于你。」`,
      );
      await era.printAndWait(`${target_name}单膝点地，执起你的手，在手背印下一记克制而郑重的吻。`);
      // CFLAG:201  = 6（变量语义：CFLAG 族，201）
      era.set(`cflag:${target}:201`, 6);
      return 1;
    } else if (era_flag.assi < 0) {
      await k4_kojo2(); // CALL K4_KOJO2
    } else {
      await k4_kojo2(); // CALL K4_KOJO2
    }
  },
  TIER.NORMAL,
);

/**
 * k4_kojo2：调教开始口上的二回目以降（助手无口上时）。
 * 按「反抗刻印Lv3 → 屈服刻印Lv0/1/2/3 → 淫乱 → 爱慕」取首个命中。
 */
async function k4_kojo2() {
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const rand_n = (n) => Math.floor(Math.random() * n);

  if (era0(`mark:${target}:3`) == 3 && era0('flag:7') == 2) {
    era.drawLine();
    await era.printAndWait(`「卑劣而愚蠢的生物……」`);
    // 同一行输出：无后缀 PRINTFORM 连续不换行，末行
    // PRINTFORMW 才收行。SIF CFLAG:42 == 83 只护住前段——
    // 条件提到语句外当取值，文本留在输出语句里（#625）
    const glasses = era0(`cflag:${target}:42`) == 83; // 眼鏡
    await era.printAndWait(
      `${target_name}` + (glasses ? '眼镜下' : '') + `的目光异常冰冷……`,
    );
    return 1;
  } else if (era0(`mark:${target}:2`) == 0 && era0('flag:7') == 2) {
    era.drawLine();
    if (
      era0(`talent:${target}:11`) ||
      era0(`talent:${target}:12`) ||
      era0(`talent:${target}:16`)
    ) {
      await era.printAndWait(`「省省力气吧。凭你这点伎俩，休想撼动我的意志。」`);
    } else if (era0(`talent:${target}:13`) || era0(`talent:${target}:14`)) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「你究竟打算做到什么地步……就算继续下去，结果也不会改变。」`);
    } else {
      await era.printAndWait(`「我看不出你有任何胜算。」`);
    }
    return 1;
  } else if (era0(`mark:${target}:2`) == 1 && era0('flag:7') == 2) {
    era.drawLine();

    if (
      era0(`talent:${target}:11`) ||
      era0(`talent:${target}:12`) ||
      era0(`talent:${target}:16`)
    ) {
      await era.printAndWait(`「少得意忘形了。我绝不可能输给你这种对手。」`);
    } else if (era0(`talent:${target}:13`) || era0(`talent:${target}:14`)) {
      await era.printAndWait(`「还在可控范围内……撑得住，这点刺激算不了什么。」`);
    } else {
      await era.printAndWait(`「这次又打算用什么手段……冷静，别被他牵着走。」`);
    }

    return 1;
  } else if (era0(`mark:${target}:2`) == 2 && era0('flag:7') == 2) {
    era.drawLine();

    if (
      era0(`talent:${target}:11`) ||
      era0(`talent:${target}:12`) ||
      era0(`talent:${target}:16`)
    ) {
      await era.printAndWait(`「失算了……身体怎么会自己迎合……不，必须立刻切断这种反应。」`);
    } else if (era0(`talent:${target}:13`) || era0(`talent:${target}:14`)) {
      await era.printAndWait(`「……如果只是为了效率，至少别用无意义的暴力弄伤我。」`);
    } else {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「荒谬……我的判断力不该被这种快感干扰……」`);
    }

    return 1;
  } else if (
    era0(`mark:${target}:2`) == 3 &&
    era0(`talent:${target}:85`) == 0 &&
    era0(`talent:${target}:76`) == 0 &&
    era0('flag:7') == 2
  ) {
    era.drawLine();

    if (
      era0(`talent:${target}:11`) ||
      era0(`talent:${target}:12`) ||
      era0(`talent:${target}:16`)
    ) {
      await era.printAndWait(`「哼……既然局面已定，你想怎么做，随你便。」`);
    } else if (era0(`talent:${target}:13`) || era0(`talent:${target}:14`)) {
      await era.printAndWait(`「……抵抗已经失去意义了么。」`);
    } else {
      await era.printAndWait(`「这场较量……看来是我彻底败了。」`);
    }

    return 1;
  } else if (era0(`talent:${target}:76`) == 1 && era0('flag:7') == 2) {
    era.drawLine();

    if (era0(`talent:${target}:314`) == 3) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「对精液与交合的渴求，早就压过对鲜血的本能了……别让我空等。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「直接用你的东西把我灌满吧，这是眼下唯一能让身体安静下来的解法。」`);
      } else {
        await era.printAndWait(`「这具承袭高贵血脉的躯体，已经彻底归属魔王大人了。尽情使用吧。」`);
      }
    } else {
      if (rand_n(3) == 0) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「别再拖延了。我的身体已经彻底准备就绪，用肉棒狠狠贯穿这里吧。」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「终于来了……光凭理智已经压不住腹下的燥热了。」`);
      } else {
        await era.printAndWait(
          `「从清晨开始，小腹深处就一直在发空发胀。现在，立刻用你的肉棒填满它。」`,
        );
      }
    }

    if (era0(`talent:${target}:74`)) {
      await era.printAndWait(`「今天也打算先看我自慰么。好，那就睁大眼睛看清楚。」`);
    } else if (era0(`talent:${target}:74`)) {
      await era.printAndWait(`「子宫深处抽痛得厉害，已经顾不上体面了，快给我。」`);
    } else if (era0(`talent:${target}:77`)) {
      await era.printAndWait(`「后面已经彻底松软湿润了。今天也请从后穴狠狠操进去吧。」`);
    } else if (era0(`talent:${target}:78`)) {
      await era.printAndWait(`「乳头早就硬得发疼，只要稍微摩擦就会发麻。别冷落它们。」`);
    }

    if (era0(`talent:${target}:83`)) {
      await era.printAndWait(`「今天换我来主导如何？我会精准拿捏力道，把你逼到求饶。」`);
    } else if (era0(`talent:${target}:88`)) {
      await era.printAndWait(`「把我当成发泄工具狠狠凌虐吧。越是粗暴，我的身体就越清醒、越兴奋。」`);
    }

    if (era0(`talent:${target}:83`)) {
      await era.printAndWait(`「室内已经不够刺激了。既然要玩，不如早点带我去外面。」`);
    }

    if (era0(`talent:${target}:136`)) {
      await era.printAndWait(`「理智早就退场了……现在的我，只是渴望交配的雌兽罢了。」`);
    }

    if (era0(`talent:${target}:204`)) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「作为你的专属肉便器，我已经摆好姿势了。想怎么排泄都随你。」`);
    }

    if (era0(`cflag:${target}:42`) == 83) {
      await era.printAndWait(
        `${target_name}镜片后的双眸早已被炽烈的情欲占据。`,
      );
    }

    return 1;
  } else if (era0(`talent:${target}:85`) == 1 && era0('flag:7') == 2) {
    era.drawLine();

    if (era0(`talent:${target}:314`) == 4) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「身为堕入暗夜的勇者，我会寸步不离地守在你身侧。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「你的愉悦，便是我的归宿。」`);
      } else {
        await era.printAndWait(`「下令吧。只要是你的要求，我都会毫不犹豫地执行。」`);
      }
    } else {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「你来了。我已经调整好状态，今天也请尽情享用我吧。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「只要想到能被你拥入怀中，连心跳都快得压不下去……过来吧。」`);
      } else {
        await era.printAndWait(
          `「今天也拜托你了，魔王大人。无论你想做什么，我都已经做好准备。」`,
        );
      }
    }

    if (era0(`talent:${target}:74`)) {
      await era.printAndWait(`「看着我……这副只为你展露的失态模样。」`);
    } else if (era0(`talent:${target}:74`)) {
      await era.printAndWait(`「既然彼此都已交付身心，就来一场彻底交融的欢爱吧。」`);
    } else if (era0(`talent:${target}:77`)) {
      await era.printAndWait(`「后穴已经渴求你的触碰渴求到发紧了……别让我等太久。」`);
    } else if (era0(`talent:${target}:78`)) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「胸部已经完全敏感起来了，请按你喜欢的方式尽情揉弄吧。」`);
    }

    if (era0(`talent:${target}:83`)) {
      await era.printAndWait(`「今天就由我来制定规则，来一场毫不留情的调教吧。」`);
    } else if (era0(`talent:${target}:88`)) {
      await era.printAndWait(`「既然将身心交给了你，便请赐予我最严厉的管教与恩惠。」`);
    }

    if (era0(`talent:${target}:83`)) {
      await era.printAndWait(`「今天打算带我去哪里？只要是你选的地方，我都奉陪。」`);
    }

    if (era0(`cflag:${target}:42`) == 83) {
      await era.printAndWait(`${target_name}镜片后的眼眸凝满克制而炽热的爱意。`);
    }

    return 1;
  }
  return 0;
}

/**
 * EVENTEND NORMAL 档：调教结束时的口上。
 * 检查：FLAG:7、TALENT:164、BASE:0（死亡跳过）。
 */
on(
  'EVENTEND',
  async () => {
    const target = era_flag.target;
  if ((era.get(`ex_talent:${target}:2`) || 0) !== 0) return 0;
  if (((era.get(`talent:${target}:220`) || 0) !== 0 || (target >= 201 && target <= 210) || target === 100) && (era.get(`ex_talent:${target}:2`) || 0) === 0) return 0;
    if (era0('flag:7') <= 0) {
      return 0;
    }
    if (era0(`talent:${target}:164`) != 1) {
      return 0;
    }

    if (era0(`base:${target}:0`) <= 0) {
      return 0;
    }

    if (era0(`mark:${target}:3`) == 3 && era0(`talent:${target}:85`) == 0) {
      era.drawLine();
      await era.printAndWait(`「……这笔账，我记下了。」`);
      return 1;
    } else if (
      era0(`mark:${target}:2`) <= 1 &&
      era0(`talent:${target}:85`) == 0
    ) {
      era.drawLine();
      await era.printAndWait(`「结束了？就这点程度，还远不足以击垮我。」`);
      return 1;
    } else if (
      era0(`mark:${target}:2`) == 2 &&
      era0(`talent:${target}:85`) == 0
    ) {
      era.drawLine();
      await era.printAndWait(`「呼……不能松懈。我绝不会就此屈服。」`);
      return 1;
    } else if (
      era0(`mark:${target}:2`) == 3 &&
      era0(`talent:${target}:85`) == 0
    ) {
      era.drawLine();
      await era.printAndWait(`「……身体已经记住了这种感觉。我恐怕再也回不去了。」`);
      return 1;
    } else if (
      era0(`talent:${target}:76`) == 1 &&
      era0(`base:${target}:0`) >= 500
    ) {
      era.drawLine();
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「这就停手了？体力还绰绰有余……再用肉棒彻底贯穿我吧。」`);
      return 1;
    } else if (
      era0(`talent:${target}:76`) == 1 &&
      era0(`base:${target}:0`) <= 500
    ) {
      era.drawLine();
      await era.printAndWait(`「意识快断了……体力彻底透支，却还想要更多……」`);
      return 1;
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      era0(`base:${target}:0`) >= 500
    ) {
      era.drawLine();
      await era.printAndWait(`「这次配合得无可挑剔。若你还有余兴，我随时可以继续。」`);
      return 1;
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      era0(`base:${target}:0`) <= 500
    ) {
      era.drawLine();
      await era.printAndWait(`「……力道未免太重了，连站起身的力气都被你榨干了。不过，我很满足。」`);
      return 1;
    }
    return 0;
  },
  TIER.NORMAL,
);

/**
 * kojo_message_com_4：指令执行时的口上。
 *
 * 五道头部检查（见文件头）之后按 SELECTCOM 平铺。其他口上
 * 的 ASSI（助手调教跳过）与 TALENT:9（崩坏）两道检查在 K4 模板从未
 * 成文，不补写：助手调教中与崩坏时口上照常播放。
 *
 * @param {(n: number) => number} [rand] RAND:N 随机源（[0, n) 整数；缺省
 *   均匀随机，测试注入定值序——分支序恒按 RAND:N 从大到小）
 * @returns {Promise<number>} 0（RETURN 0；TRYCALLFORM 不读返回值）
 */

// === Wave 3A: 女魔王三态体格分流表（female / dildo；penis 保持原分支不变） ===
const ROD_CFLAG_SLOT_K4 = {
  30: 331, 31: 332, 32: 333, 33: 334,
  69: 364, 80: 381,
  123: 360, 124: 365, 125: 361, 126: 362, 127: 363,
};

const ROD_BRANCH_K4 = {
  "30": {
    "female": {
      "first": {
        "lewd": [
          "「想要我用手解决么。原来你也是女性。好，别乱动，把主导权交给我。」",
          "{T}神色沉静，指腹精准探入{P}湿润的花唇，稳稳按上花核轻揉。"
        ],
        "love": [
          "「交给我吧，魔王大人。你的秘处很敏感，我会精准拿捏分寸的。」",
          "{T}放缓冷峻的眉眼，指尖细致而稳定地摩挲着{P}的花唇。"
        ],
        "warm": [
          "「用手侍奉么。行，我来动手。若觉得重了就出声。」",
          "{T}没有多言，修长手指稳稳贴上{P}湿软的秘处缓缓打转。"
        ],
        "resist": [
          "「让我亲手碰另一个女人的那里，真是无聊的指令。别指望我会温柔。」",
          "{T}面无表情地伸手轻触，指尖微微发僵。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「呼吸乱得很快。花核已经充血发硬了，别藏着，让我看你失控。」",
            "{T}冷静地观察着{P}的反应，指腹加快速度精准揉捻。"
          ],
          [
            "「湿得比刚才更快。看来这个按压角度正好命中弱点。」"
          ]
        ],
        "love": [
          [
            "「这个速度和轻重，还合你心意么，魔王大人。放心交给我便是。」"
          ]
        ],
        "warm": [
          [
            "「腰线绷紧了。我维持现在这个手法，你调整好呼吸。」"
          ]
        ],
        "resist": [
          [
            "「只是机械地揉动而已，早点结束吧。」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「腰上绑着假阳具，却要我用手搓弄么。有意思，借底座传递刺激对吧。别乱动。」",
          "{T}目光迅速扫过绑带结构，握住光滑假具利落地上下推拉，精准压向底座。"
        ],
        "love": [
          "「虽然只是冰凉的假具，但牵动底座照样能让你舒服。交给我吧，魔王大人。」",
          "{T}稳稳拢住假具根部，顺着光滑表面匀速套弄。"
        ],
        "warm": [
          "「对着一根假具上下摩擦……原理倒是简单。行，我来动手。」",
          "{T}面色平静地握紧假具，试探着调整按压角度。"
        ],
        "resist": [
          "「腰间绑着一根硬邦邦的假物还要我用手搓。真是毫无意义的恶趣味。」",
          "{T}冷冷瞥了一眼，僵硬地握住假具推拉了两下。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「每回按到底座，你腰间的肌肉就会收紧一次。弱点很明显，继续撑住吧。」",
            "{T}加快手腕动作，借光滑假具稳稳震动着{P}腰间绑带。"
          ],
          [
            "「表面润滑足够了，推拉起来毫无阻力。呼吸再急促点也无妨。」"
          ]
        ],
        "love": [
          [
            "「绑带没有勒伤你吧，魔王大人。我再稳稳按深几分。」"
          ]
        ],
        "warm": [
          [
            "「角度调整后，你的反应明显清晰多了。就照这样继续。」"
          ]
        ],
        "resist": [
          [
            "「对着一根假物反复推拉，差不多该够了吧。」"
          ]
        ]
      }
    }
  },
  "33": {
    "female": {
      "first": {
        "lewd": [
          "「直接用腿心贴着你的秘处研磨么。省去了多余步骤，很直接。躺好别动。」",
          "{T}冷静跨坐贴近，将自己湿润的秘处精准抵住{P}的花唇前后磨蹭。"
        ],
        "love": [
          "「这样毫无间隔地贴紧……比我想象中更让人安心，魔王大人。我会配合你的。」",
          "{T}轻按住{P}的肩，放缓动作稳稳摆动腰肢。"
        ],
        "warm": [
          "「两个人的腿心直接贴在一起摩擦么……姿势有点古怪，动作慢些。」",
          "{T}别开目光，压下戒备让腿根贴合着轻缓移动。"
        ],
        "resist": [
          "「两个女人腿绞在一起厮磨，能有什么结果。真是无聊。」",
          "{T}紧抿着唇，扭动躲避间反而让两处花唇蹭得更紧。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「两处花核同时受压，摩擦效率确实高。别松劲，今天由我来主导。」",
            "{T}目光锁在{P}脸上，研磨得又慢又准，蜜液在腿间拉出细丝。"
          ],
          [
            "「我们两个都已经湿透了。声音不用憋着，继续。」"
          ]
        ],
        "love": [
          [
            "「你的和我的紧贴在一起，连心跳都传过来了，魔王大人。」"
          ]
        ],
        "warm": [
          [
            "「腿根太滑了，我稳住腰胯，你别突然乱顶。」"
          ]
        ],
        "resist": [
          [
            "「别把腿压得这么紧，蹭得腿心发麻了。」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「不放入，只用腿缝夹住这根假阳具磨蹭么。既能摩擦花核又能牵动你的底座，算盘打得不错。」",
          "{T}从容并拢双腿，将光滑假具稳稳夹在湿润腿缝中前后滑动。"
        ],
        "love": [
          "「硬质的假具夹在腿心来回滑过，连我都有些发麻了，魔王大人。这样松紧合适么。」",
          "{T}轻扶{P}腰侧，顺着假具流畅地摆动腰胯。"
        ],
        "warm": [
          "「只在腿间夹着假具摩擦，比直接进入可控得多。行，我来配合。」",
          "{T}并紧双腿夹住冰凉假具，匀速前后磨蹭。"
        ],
        "resist": [
          "「拿硬邦邦的假阳具在腿心来回刮蹭，真够麻烦的。」",
          "{T}皱起眉，僵硬地合拢双腿挪动。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「圆润顶端每次滑过花核，你的绑带都在跟着拉紧。节奏已经完全被我掌控了。」",
            "{T}加速摆腰，湿滑的腿缝将假具紧裹其中反复穿梭。"
          ],
          [
            "「沾满蜜液之后滑得惊人。别分心，跟上我的动作。」"
          ]
        ],
        "love": [
          [
            "「用腿心把假具裹紧了，魔王大人。底座传回去的感觉够清楚么。」"
          ]
        ],
        "warm": [
          [
            "「表面太滑了，我加大一点腿力稳住它。」"
          ]
        ],
        "resist": [
          [
            "「硬物老是顶在腿根，差不多该停了吧。」"
          ]
        ]
      }
    }
  }
};

async function speak_rod_branch_K4(com, rod, target, target_name, player_name, rand_n, mark_first_played) {
  const entry = ROD_BRANCH_K4[com] && ROD_BRANCH_K4[com][rod];
  if (!entry) return 0;
  const slot = ROD_CFLAG_SLOT_K4[com];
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

async function kojo_message_com_4(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const player_name = chara_callname(era_flag.player); // %SAVESTR:PLAYER%
  const player = era_flag.player; // TALENT:PLAYER:318（手淫的调教者体型分档）
  const palam = (i) => era0(`palam:${target}:${i}`) || 0;
  const delta = (i) => era0(`delta:${target}:${i}`) || 0;

  if (era0(`tequip:${target}:45`) && era_flag.selectcom != 45) {
    return 0;
  }

  if (game.train.失神) {
    return 0;
  }

  if (era0(`tequip:${target}:89`) && (typeof selectcom !== "undefined" ? selectcom : era_flag.selectcom) != 89) {
    await dog_kojo_4(); // CALL DOG_KOJO_4
    return 0;
  }

  // 【2026-10-17 热修】触手系（101-109）只在 tequip:90 生效时才走得到；若在此早退，
  // 加厚层对这 9 条永远够不着（约 130 句白写）。故放行它们。
  if (era0(`tequip:${target}:90`) && !((era_flag.selectcom >= 100 && era_flag.selectcom <= 109) || era_flag.selectcom == 208)) {
    return 0;
  }

  if (era0(`tequip:${target}:55`)) {
    await colosseum_kojo_4(); // CALL COLOSSEUM_KOJO_4
    return 0;
  }

  // —— 本项目新增 play（COM136–159）的 K4 专属口上 ——
  if (await kojo_newplay_4(rand_n)) {
    return 0;
  }

  // —— 原版指令的口上加厚层（K4 正文没有分支的指令；命中即接管）——
  if (await kojo_thicken_4(rand_n)) return 0;

  if (era_flag.selectcom == 0) {
    if (era0(`cflag:${target}:301`) == 0) {
      mark_first_played();
      if (era0(`mark:${target}:2`) >= 2) {
        await era.printAndWait(`「唔……别在那种地方打转。……我可没有主动配合你的意思。」`);
      } else {
        await era.printAndWait(`「拿开你的手。靠这种拙劣的触碰就想让我失态，太可笑了。」`);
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
          `「唔……别停，力道再重一点……胸部、下腹，还有臀部，全部都要狠狠揉透。」`,
        );
        // CFLAG:301  = 6（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:301`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「手法这么精准又克制……呼吸完全被你带乱了。魔王大人，再多碰我一会儿。」`,
        );
        // CFLAG:301  = 5（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:301`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……那里不行……身体自己发软了……」`);
        // CFLAG:301  = 4（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 4);
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (era0(`cflag:${target}:301`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「住手……再继续按压那些敏感点，我的理智会撑不住的。」`);
        // CFLAG:301  = 3（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 3);
      } else if (
        era0(`mark:${target}:2`) <= 1 &&
        (era0(`cflag:${target}:301`) <= 1 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「无聊的把戏。毫无效果，把你的脏手拿开。」`);
        // CFLAG:301  = 2（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 1) {
    if (era0(`cflag:${target}:302`) == 0 && allow_legacy_resist_first(target)) {
      if (era0(`talent:${target}:0`) == 1) {
        await era.printAndWait(`「住手！竟然直接用嘴碰那里……简直毫无底线！」`);
      } else {
        await era.printAndWait(`「连那种地方都要用舌头去舔，你真是个不知廉耻的疯子。」`);
      }
      // CFLAG:302  = 1（变量语义：CFLAG 族，302）
      era.set(`cflag:${target}:302`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:302`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「唔……就是那里！舌尖再压重一点吸吮……爱液根本止不住了，全都舔干净吧。」`,
        );
        // CFLAG:302  = 5（变量语义：CFLAG 族，302）
        era.set(`cflag:${target}:302`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:302`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「唔……太敏感了，魔王大人……舌头再这样细细研磨，我很快就会在你嘴下失控的。」`,
        );
        // CFLAG:302  = 4（变量语义：CFLAG 族，302）
        era.set(`cflag:${target}:302`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:302`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「随你便吧……唔，舌尖别顶着那里不放，理智要断了……」`);
        // CFLAG:302  = 3（变量语义：CFLAG 族，302）
        era.set(`cflag:${target}:302`, 3);
      } else if (era0(`cflag:${target}:302`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「那种地方脏得很，立刻把你的嘴移开！」`);
        // CFLAG:302  = 2（变量语义：CFLAG 族，302）
        era.set(`cflag:${target}:302`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 2) {
    if (era0(`cflag:${target}:303`) == 0) {
      mark_first_played();
      const k4_m3 = era0(`mark:${target}:3`);
      const k4_m2 = era0(`mark:${target}:2`);
      const k4_married = era0(`cflag:${target}:609`) !== 0 || era0(`talent:${target}:157`) !== 0;
      if (era0(`talent:${target}:76`) == 1 && k4_m3 < 2) {
        await era.printAndWait(
          `「前面已经满足不了你了么。也罢，既然打算连后面也一并开发，就别在入口处犹豫，直接探进来吧。」`,
        );
        await era.printAndWait(
          `${target_name}神色依旧沉静，却主动松开紧绷的腰线，任由你的指尖抵上那处隐秘褶皱。`,
        );
      } else if ((era0(`talent:${target}:85`) == 1 || k4_married) && k4_m3 < 2) {
        await era.printAndWait(
          `「……后面还从未被人碰过。按理说我不该答应，可既然开口的是你，我也不打算躲。」`,
        );
        await era.printAndWait(
          `${target_name}垂下眼睑，指尖轻轻搭在你的手腕上，冷静的语调里藏着几分压不住的轻颤。`,
        );
        await era.printAndWait(
          `「动作放慢些，别太急……我会试着配合你的。」`,
        );
      } else if (k4_m2 >= 2 && k4_m3 < 2) {
        await era.printAndWait(
          `「别往那边探……那种地方根本不该用来做这种事。……慢一点，别突然用力。」`,
        );
        await era.printAndWait(
          `${target_name}嘴上仍在维持分寸，僵硬的肩背却没有真正推开你的手。`,
        );
      } else if (has_body_gap(target, 2)) {
        await era.printAndWait(
          `「其他地方被你碰成那样也就罢了，后面我从来没习惯过……别趁着我松懈就得寸进尺。」`,
        );
        await era.printAndWait(
          `${target_name}原本因先前刺激而略显松弛的呼吸骤然一顿，在陌生的触碰下立刻重新绷直了脊背。`,
        );
      } else {
        await era.printAndWait(`「你疯了么？竟然把手伸向那种地方……立刻停手！」`);
      }
      // CFLAG:TARGET:303  = 1（变量语义：CFLAG 族，TARGET:303）
      era.set(`cflag:${target}:303`, 1);
      return 0;
    } else {
      // 赋值 P = PALAM:3 + UP:3
      const P = palam(3) + delta(3);

      if (
        era0(`talent:${target}:76`) == 1 &&
        P >= PALAMLV[2] &&
        (era0(`cflag:${target}:303`) <= 6 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「唔……后穴完全松软发烫了，快感直冲脊背……别只用手指试探，快点给我更重的。」`,
        );
        // CFLAG:303  = 7（变量语义：CFLAG 族，303）
        era.set(`cflag:${target}:303`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        P < PALAMLV[2] &&
        (era0(`cflag:${target}:303`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「唔……摩擦感太强了。再多涂些润滑，或者先把里面弄湿，效果会好得多。」`,
        );
        // CFLAG:303  = 6（变量语义：CFLAG 族，303）
        era.set(`cflag:${target}:303`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        P >= PALAMLV[2] &&
        (era0(`cflag:${target}:303`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「唔……魔王大人，后面被你揉得彻底发软了。再这样下去，我连维持坐姿的力气都要没了。」`,
        );
        // CFLAG:303  = 5（变量语义：CFLAG 族，303）
        era.set(`cflag:${target}:303`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        P < PALAMLV[2] &&
        (era0(`cflag:${target}:303`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……还不够湿润，稍微有点刺痛。请先放缓动作，帮我把里面润开吧。」`);
        // CFLAG:303  = 4（变量语义：CFLAG 族，303）
        era.set(`cflag:${target}:303`, 4);
      } else if (
        P >= PALAMLV[2] &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:303`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「不对……后穴怎么会涌出这种快感……腰完全使不上力了……」`,
        );
        // CFLAG:303  = 3（变量语义：CFLAG 族，303）
        era.set(`cflag:${target}:303`, 3);
      } else if (era0(`cflag:${target}:223`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「荒唐！立刻把手指抽出去，我叫你停手！」`);
        // CFLAG:303  = 2（变量语义：CFLAG 族，303）
        era.set(`cflag:${target}:303`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 3) {
    if (era0(`cflag:${target}:304`) == 0 && allow_legacy_resist_first(target)) {
      await era.printAndWait(`「命令我在你面前做这种事……你的恶趣味还真是毫无下限。」`);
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
          `「唔……明明连男人的滋味都未曾尝过，身体却已经淫乱到这种地步。真是讽刺。」`,
        );
        // CFLAG:304  = 9（变量语义：CFLAG 族，304）
        era.set(`cflag:${target}:304`, 9);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:31`) >= 3 &&
        (era0(`cflag:${target}:304`) <= 7 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「唔……手指根本停不下来……快感一直在叠高……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「哈……越是自己拨弄，里面就越空虚……唔！」`);
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……就是这个位置……再快一点就能到了……」`);
        }
        // CFLAG:304  = 8（变量语义：CFLAG 族，304）
        era.set(`cflag:${target}:304`, 8);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:31`) < 3 &&
        (era0(`cflag:${target}:304`) <= 6 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「光靠自己的手指远远不够。比起这种权宜之计，我更想要你的肉棒。」`);
        } else {
          await era.printAndWait(`「把我晾在一边只许我独自慰藉……你倒是很会折磨人。」`);
        }
        // CFLAG:304  = 7（变量语义：CFLAG 族，304）
        era.set(`cflag:${target}:304`, 7);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`talent:${target}:0`) == 1 &&
        (era0(`cflag:${target}:304`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「要我看着魔王大人独自抚慰自己么……既然如此，不如早点由你亲手贯穿这里。」`,
        );
        // CFLAG:304  = 6（变量语义：CFLAG 族，304）
        era.set(`cflag:${target}:304`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:31`) >= 3 &&
        (era0(`cflag:${target}:304`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「唔……在你注视下，指尖比平时敏感得多……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「哈……呼吸压不住了……魔王大人，请一直看着我……」`);
        } else {
          await era.printAndWait(`「唔……快到了，身体完全听从你的命令在发烫……」`);
        }
        // CFLAG:304  = 5（变量语义：CFLAG 族，304）
        era.set(`cflag:${target}:304`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:31`) < 3 &&
        (era0(`cflag:${target}:304`) <= 3 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「魔王大人，比起让我一个人动手，我更希望被你直接抱住。」`);
        } else {
          await era.printAndWait(`「被你盯着独自做这种事……哪怕是我，也觉得有些难堪。」`);
        }
        // CFLAG:304  = 4（变量语义：CFLAG 族，304）
        era.set(`cflag:${target}:304`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:31`) >= 1 &&
        (era0(`cflag:${target}:304`) <= 2 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`（不对……只是自己的手指，怎么会这么有感觉……）`);
        } else {
          await era.printAndWait(`（理智明明在抗拒，手却停不下来……我到底变成什么样了……）`);
        }
        // CFLAG:304  = 3（变量语义：CFLAG 族，304）
        era.set(`cflag:${target}:304`, 3);
      } else if (era0(`cflag:${target}:304`) <= 1 || era0('flag:7') == 2) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「要我当众做这种丑态……真是低劣的羞辱。」`);
        } else {
          await era.printAndWait(`「简直奇耻大辱……别以为这样就能折断我的尊严。」`);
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
      if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「想碰我的胸么？如果是你，随时都可以。」`,
        );
      } else {
        await era.printAndWait(`「放肆！把你按在我胸口的手立刻拿开。」`);
      }
      // CFLAG:TARGET:306  = 1（变量语义：CFLAG 族，TARGET:306）
      era.set(`cflag:${target}:306`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:306`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「哈……胸口又胀又烫，快感顺着脊椎往下窜……再狠狠揉捏吧。」`);
        // CFLAG:306  = 5（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:306`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「我的胸部随魔王大人处置……唔，指尖再轻半分就不够了，请继续。」`,
        );
        await era.printAndWait(
          `${target_name}合上双眼，主动挺起胸膛迎合你的掌心，向来平直的声线里逸出克制不住的轻喘。`,
        );
        // CFLAG:306  = 4（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 4);
      } else if (
        era0(`abl:${target}:1`) >= 3 &&
        (era0(`cflag:${target}:306`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「唔……仅仅是揉捏胸部，竟然已经产生这种反应了么……」`);
        // CFLAG:306  = 3（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 3);
      } else if (era0(`cflag:${target}:306`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「无谓的举动。光靠揉胸，不可能让我动摇分毫。」`);
        // CFLAG:306  = 2（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 6) {
    if (era0(`cflag:${target}:307`) == 0 && game.train.初吻与自我口上) {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era_flag.assiplay == 0 &&
        era0(`tequip:${target}:89`) == 0 &&
        era0(`tequip:${target}:90`) == 0
      ) {
        await era.printAndWait(
          `「我的初吻竟然交给了魔王大人。挺好，既然开了头，就吻得更深一点吧。」`,
        );
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era_flag.assiplay == 0 &&
        era0(`tequip:${target}:89`) == 0 &&
        era0(`tequip:${target}:90`) == 0
      ) {
        await era.printAndWait(
          `「魔王大人……能把初吻托付给你，对我而言已是莫大的幸事。」`,
        );
      } else if (has_body_gap(target, 6)) {
        await era.printAndWait(
          `「停下……身体被你摆弄到这种地步还不够，连我留到今天的初吻也要顺手夺走么。」`,
        );
        await era.printAndWait(
          `${target_name}抬手抵住你的肩，眼神依旧冷峻，指节却因先前的消耗而有些发软，终究没能把你推开。`,
        );
      } else {
        await era.printAndWait(`「……那是我的初吻。竟然被你用这种强硬的方式夺走，真是屈辱。」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      era.set(`cflag:${target}:307`, 1);
      return 0;
    } else if (era0(`cflag:${target}:307`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「想接吻么？可以。别只是轻碰嘴唇，把舌头也伸进来吧。」`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「魔王大人……你的吻让我很安心，再多亲我一会儿吧。」`);
      } else if (has_body_gap(target, 6)) {
        await era.printAndWait(
          `「身体早就按你的意思折腾过了，现在忽然要接吻，你到底在打什么算盘……别靠得太近。」`,
        );
        await era.printAndWait(
          `${target_name}偏过半寸脸试图避开，却在唇瓣相近时骤然屏住呼吸，一贯冷淡的克制裂开了缝隙。`,
        );
      } else {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「就算强吻我的嘴唇，也改变不了任何局势。」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      era.set(`cflag:${target}:307`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:307`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……舌头缠得再紧一些，把唾液也一并渡进来吧。」`);
        // CFLAG:307  = 5（变量语义：CFLAG 族，307）
        era.set(`cflag:${target}:307`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:307`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……魔王大人的吻，比任何安抚都更能让我沉静下来……」`);
        // CFLAG:307  = 4（变量语义：CFLAG 族，307）
        era.set(`cflag:${target}:307`, 4);
      } else if (
        era0(`abl:${target}:10`) >= 2 &&
        (era0(`cflag:${target}:307`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……如果只是接吻，倒也不是不能容忍。」`);
        // CFLAG:307  = 3（变量语义：CFLAG 族，307）
        era.set(`cflag:${target}:307`, 3);
      } else if (era0(`cflag:${target}:307`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「啧，令人作呕的触碰。」`);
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
        await era.printAndWait(`「被你这样盯着里面看，反而更兴奋了……尽管仔仔细细地视奸吧。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「……只有你，才被允许看到我这副模样。」`);
      } else {
        await era.printAndWait(`「要我自己掰开私处给你看……简直荒谬绝伦。」`);
      }
      // CFLAG:TARGET:308  = 1（变量语义：CFLAG 族，TARGET:308）
      era.set(`cflag:${target}:308`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:308`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「再凑近些看吧。看看这具已经彻底为你湿透的肉穴，究竟变成什么样了。」`,
        );
        // CFLAG:306  = 5（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:308`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「这里只为你一个人敞开，魔王大人。你想看多久都可以。」`);
        // CFLAG:306  = 4（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 4);
      } else if (
        era0(`abl:${target}:17`) >= 3 &&
        (era0(`cflag:${target}:308`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……被你一览无余地盯着，小腹竟然发烫了……真糟糕。」`);
        // CFLAG:306  = 3（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 3);
      } else if (era0(`cflag:${target}:306`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「偏爱欣赏这种屈辱的画面……你的品位真是低劣透顶。」`);
        // CFLAG:306  = 2（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 2);
      }
      return 0;
    }
  }

  // 【2026-10-22】169 自己扒开后穴（AM `COMF14_Ａくぱぁさせる` 的移植指令）
  // 槽位 CFLAG:340，访问器见 `facade/chara-kojo.js` 的 自己扒开后穴。
  // 语感按本文件既有台词（7 自己扒开 / 8 插入手指 支）：短句、多「！！」「～」，
  // 爱慕档才叫「魔王大人」、偶尔用「人家」；本文件基本不用心形，故只用记号。
  if (era_flag.selectcom == 169) {
    const kojo = chara(target).kojo;
    if (kojo.自己扒开后穴 == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「想看后面么？那就看个够。连这里都已经被你调教得如此坦诚了。」`,
        );
        await era.printAndWait(
          `${target_name}神色冷峻，双指却毫不迟疑地将后穴向两侧掰开，大腿绷得笔直。`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「魔王大人……连后面也要只展示给你一人看么。既然是你的要求，我照做便是。」`,
        );
        await era.printAndWait(
          `${target_name}耳根泛红，偏过头压下羞赧，依然依言将后穴掰开呈现在你眼前。`,
        );
      } else if (has_body_gap(target, 169)) {
        await era.printAndWait(
          `「前面已经被你看得一清二楚，现在还要我亲手把从未开发过的后面展示给你看……真是够无聊的执念。」`,
        );
        await era.printAndWait(
          `${target_name}沉默地别开目光，指尖停顿片刻，还是压着羞耻按你的要求缓缓分开臀瓣。`,
        );
      } else {
        await era.printAndWait(`「让我自己把后穴掰开……这种毫无底线的命令，我绝不接受。」`);
        await era.printAndWait(
          `${target_name}僵着身子冷冷瞪了你片刻，在无声的对峙后，终究还是沉着脸掰开了后穴。`,
        );
      }
      // CFLAG:TARGET:340  = 1（变量语义：CFLAG 族，TARGET:340）
      kojo.自己扒开后穴 = 1;
      return 0;
    }
    if (kojo.自己扒开后穴 <= 4 || game.kojo.口上开关 === 2) {
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「看清楚了么？凑近些看，看看这里是怎么为你一张一合的。」`);
        await era.printAndWait(
          `${target_name}将后穴撑到极限，腰肢却不受控制地主动轻晃起来。`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「魔王大人……这个角度，你能看清吗？」`);
        await era.printAndWait(
          `${target_name}垂着头撑开后穴，绯红一路从耳根蔓延至颈侧。`,
        );
      } else {
        // 【2026-10-23 补】普通状态复述分支（R01）。语感照首次普通支：
        //   「做不到啊！！」式的直球抗拒 + 最后还是照做。
        await era.printAndWait(
          `「又来这套毫无意义的羞辱……罢了，反抗只会浪费体力，看吧。」`,
        );
        await era.printAndWait(
          `${target_name}冷着脸吐出这句话，手指却已利落地探到身后掰开了后穴。`,
        );
      }
      // CFLAG:TARGET:340  = 5（变量语义：CFLAG 族，TARGET:340）
      kojo.自己扒开后穴 = 5;
    }
    return 0;
  }

  if (era_flag.selectcom == 8) {
    if (era0(`cflag:${target}:309`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「唔……手指直接顶进来了。别停在浅处，再往深处抠挖吧。」`);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`talent:${target}:85`) == 1
      ) {
        await era.printAndWait(`「唔……魔王大人的手指进来了。动作很稳，我能承受。」`);
      } else {
        await era.printAndWait(`「唔……竟然把手指硬塞进来，真是不知分寸。」`);
      }
      // CFLAG:TARGET:309  = 1（变量语义：CFLAG 族，TARGET:309）
      era.set(`cflag:${target}:309`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:309`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……就是那个凸起。别停，继续用指腹狠狠搅动那里。」`);
        // CFLAG:309  = 5（变量语义：CFLAG 族，309）
        era.set(`cflag:${target}:309`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:309`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……魔王大人的指法太精准了，全身的力气都在往下泄……」`);
        await era.printAndWait(
          `${target_name}浑身发烫，双腿直抖，软倒在你的怀里。`,
        );
        // CFLAG:309  = 4（变量语义：CFLAG 族，309）
        era.set(`cflag:${target}:309`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:309`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……明明只是手指，怎么会激起这么强烈的快感……」`);
        // CFLAG:309  = 3（变量语义：CFLAG 族，309）
        era.set(`cflag:${target}:309`, 3);
      } else if (era0(`cflag:${target}:309`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「停下！把你那只令人作呕的手指抽出去！」`);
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
        await era.printAndWait(`「唔……又湿又滑的舌触，意外地让人上瘾。继续舔吧。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「等一下，魔王大人……那种地方太脏了，你没必要亲自用嘴去舔。」`);
      } else {
        await era.printAndWait(`「你在做什么？竟然用舌头去碰那种地方……住手！」`);
      }
      // CFLAG:TARGET:310  = 1（变量语义：CFLAG 族，TARGET:310）
      era.set(`cflag:${target}:310`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:310`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……别只在边缘打转，把舌尖直接顶进后穴深处搅动吧。」`);
        // CFLAG:310  = 5（变量语义：CFLAG 族，310）
        era.set(`cflag:${target}:310`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:310`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「被你这样细致地舔舐后面……哪怕拼命克制，我也快撑不住了。」`);
        // CFLAG:310  = 4（变量语义：CFLAG 族，310）
        era.set(`cflag:${target}:310`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:310`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……既然你执意如此，想舔就随你便吧。」`);
        // CFLAG:310  = 3（变量语义：CFLAG 族，310）
        era.set(`cflag:${target}:310`, 3);
      } else if (era0(`cflag:${target}:310`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「不知羞耻！立刻把你的舌头从那种地方挪开！」`);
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
        await era.printAndWait(`「唔……高频震动直接穿透了表皮，真是高效的刑具。再压重一点。」`);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`talent:${target}:85`) == 1
      ) {
        await era.printAndWait(`「唔……下半身快麻痹了，魔王大人，这股震动太直接了。」`);
      } else {
        await era.printAndWait(`「这块震动的石头是什么鬼东西？别把它按在我身上！」`);
      }
      // CFLAG:TARGET:311  = 1（变量语义：CFLAG 族，TARGET:311）
      era.set(`cflag:${target}:311`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:311`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……快感密得喘不过气了，再用力把宝石按死在那里！」`);
        // CFLAG:311  = 5（变量语义：CFLAG 族，311）
        era.set(`cflag:${target}:311`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:311`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「竟然被一颗道具逼到这种地步……魔王大人，你真是摸透了我的弱点。」`);
        // CFLAG:311  = 4（变量语义：CFLAG 族，311）
        era.set(`cflag:${target}:311`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:311`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「可恶……区区一颗会震动的石头，竟然让我有了反应……」`);
        // CFLAG:311  = 3（变量语义：CFLAG 族，311）
        era.set(`cflag:${target}:311`, 3);
      } else if (era0(`cflag:${target}:311`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「停下！别把这种低俗的道具强加在我身上！」`);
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
          await era.printAndWait(`「呵……我的第一次竟然交给了这条蠕虫么。也罢，只要能带来足够强烈的快感，是谁都无所谓。」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「唔……如果是魔王大人亲自来夺走我的第一次，该有多好。」`);
        } else {
          await era.printAndWait(
            `「那是什么令人作呕的异形生物……慢着，你打算用它夺走我的初次？简直丧心病狂！」`,
          );
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「真是丑陋又下流的活体道具。来吧，让我亲自评估一下它的本事。」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「令人反感的生物……但既然是魔王大人的安排，我不会拒绝。」`);
        } else {
          await era.printAndWait(
            `「别把那种恶心的蠕虫拿近我！立刻拿走！」`,
          );
        }
      }
      // CFLAG:312  = 1（变量语义：CFLAG 族，312）
      era.set(`cflag:${target}:312`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:312`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「拿过来吧。趁它黏液充沛，直接塞进我体内让它钻动。」`);
        // CFLAG:312  = 5（变量语义：CFLAG 族，312）
        era.set(`cflag:${target}:312`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:312`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「要放进来了么？我这边已经调整好呼吸，可以开始了。」`);
        // CFLAG:312  = 4（变量语义：CFLAG 族，312）
        era.set(`cflag:${target}:312`, 4);
      } else if (
        era0(`abl:${target}:2`) >= 3 &&
        (era0(`cflag:${target}:312`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「唔……真讽刺，我竟然会被这种恶心的生物激出快感……」`,
        );
        // CFLAG:312  = 3（变量语义：CFLAG 族，312）
        era.set(`cflag:${target}:312`, 3);
      } else if (era0(`cflag:${target}:312`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「住手！绝不许把这种卑劣的虫子塞进我身体里！」`,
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
      await era.printAndWait(`「抽出来了么……里面一下子空荡得让人烦躁。」`);
      // CFLAG:372  = 3（变量语义：CFLAG 族，372）
      era.set(`cflag:${target}:372`, 3);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:372`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「终于取出来了……魔王大人，接下来能换你亲自来吗？」`);
      // CFLAG:372  = 2（变量语义：CFLAG 族，372）
      era.set(`cflag:${target}:372`, 2);
    } else if (era0(`cflag:${target}:372`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(`「呼……总算把那东西弄出去了。」`);
      // CFLAG:372  = 1（变量语义：CFLAG 族，372）
      era.set(`cflag:${target}:372`, 1);
    }
    return 0;
  }

  if (era_flag.selectcom == 12) {
    if (era0(`cflag:${target}:313`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「这是什么型号的魔导杖？看这震动幅度，应该能带来不错的刺激。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「这是……按摩器具么？正好，连日征战确实有些肩颈僵硬。」`);
      } else {
        await era.printAndWait(
          `「这么粗大一根震动器具……别拿它靠近我！」`,
        );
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
          `「唔……这股贯穿骨髓的麻痹感……根本压不住，把输出调到最大吧！」`,
        );
        // CFLAG:313  = 5（变量语义：CFLAG 族，313）
        era.set(`cflag:${target}:313`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:313`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……被这根杖顶着震动，连腿都快站不稳了……魔王大人，太强烈了。」`);
        // CFLAG:313  = 4（变量语义：CFLAG 族，313）
        era.set(`cflag:${target}:313`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:313`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……这种强度的震动，理智快被震散了……」`);
        // CFLAG:313  = 3（变量语义：CFLAG 族，313）
        era.set(`cflag:${target}:313`, 3);
      } else if (era0(`cflag:${target}:313`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「住手……别把这东西死死抵在那里……该死，身体发麻了！」`,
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
        await era.printAndWait(`「活力倒是很足的生物。别耽搁，直接放进后穴让我见识一下吧。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「模样倒是丑陋。不过既然是魔王大人选的工具，我就接受吧。」`);
      } else {
        await era.printAndWait(`「那是什么恶心的东西？休想把它塞进后面！」`);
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
          `「唔……它在肠壁里不停扭动钻营……快感一层压过一层，彻底失控了！」`,
        );
        await era.printAndWait(
          `${target_name}在肛门虫的持续蠕动下彻底卸下克制，仰起脖颈发出低沉而失控的喘息。`,
        );
        // CFLAG:314  = 6（变量语义：CFLAG 族，314）
        era.set(`cflag:${target}:314`, 6);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:314`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「尽管往更深处塞吧。让它在后穴里尽情翻搅，给我更强烈的刺激。」`,
        );
        // CFLAG:314  = 6（变量语义：CFLAG 族，314）
        era.set(`cflag:${target}:314`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:314`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「唔……后穴里被它填满搅动，热得发慌……魔王大人，我快承受不住这股快感了。」`,
        );
        await era.printAndWait(
          `${target_name}被肛门虫在体内肆意翻搅，冷峻的眉眼彻底融化在翻涌的快意之中。`,
        );
        // CFLAG:314  = 5（变量语义：CFLAG 族，314）
        era.set(`cflag:${target}:314`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:314`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「又要放进后面么……明白了，我已经放松下来了，请放进来吧。」`);
        // CFLAG:314  = 4（变量语义：CFLAG 族，314）
        era.set(`cflag:${target}:314`, 4);
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:314`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……可恶，竟然被这种卑劣的生物在后面挑起了快感……」`);
        // CFLAG:314  = 3（变量语义：CFLAG 族，314）
        era.set(`cflag:${target}:314`, 3);
      } else if (era0(`cflag:${target}:314`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「拿走！别把这种低贱的虫子靠近我！」`);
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
      await era.printAndWait(`「哈……拔出来时连肠肉都跟着吸紧了，余韵真够烈。」`);
      // CFLAG:374  = 4（变量语义：CFLAG 族，374）
      era.set(`cflag:${target}:374`, 4);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:374`) < 3 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「总算从后面取出来了……里面还留着它蠕动过的热意。」`);
      // CFLAG:374  = 3（变量语义：CFLAG 族，374）
      era.set(`cflag:${target}:374`, 3);
    } else if (
      era0(`abl:${target}:3`) >= 3 &&
      (era0(`cflag:${target}:374`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「呼……拔出时动作放慢一点，里面太敏感了……」`);
      // CFLAG:374  = 2（变量语义：CFLAG 族，374）
      era.set(`cflag:${target}:374`, 2);
    } else if (era0(`cflag:${target}:374`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(`「哈……终于结束了。真是令人作呕的体验。」`);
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
          `「居然还准备了这种定向加压的夹具。魔王大人，你的花样倒是层出不穷。」`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「夹口贴合得这么紧……连带着震动一起传过来，这就是魔王大人的心意么。」`);
      } else {
        await era.printAndWait(`「把那种夹子夹在阴蒂上肯定会剧痛无比。放开我！」`);
      }
      // CFLAG:315  = 1（变量语义：CFLAG 族，315）
      era.set(`cflag:${target}:315`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:315`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「就是这个夹子……快点，狠狠夹紧我的阴蒂，把痛感和快感一起推到极限！」`,
        );
        // CFLAG:315  = 4（变量语义：CFLAG 族，315）
        era.set(`cflag:${target}:315`, 4);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:315`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「你看，那里早就为你充血硬挺了。只要能令魔王大人满意，想怎么夹我都随你。」`,
        );
        // CFLAG:315  = 3（变量语义：CFLAG 族，315）
        era.set(`cflag:${target}:315`, 3);
      } else if (era0(`cflag:${target}:315`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「唔……这夹子的咬合力太重了……」`);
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
      await era.printAndWait(
        `「唔……阴蒂已经充血肿胀得一碰就发麻。别就此结束，继续蹂躏它！」`,
      );
      // CFLAG:375  = 3（变量语义：CFLAG 族，375）
      era.set(`cflag:${target}:375`, 3);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:375`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「唔……血液一下子回涌上来了。魔王大人，刚才的反应还令你满意吗？」`);
      // CFLAG:375  = 2（变量语义：CFLAG 族，375）
      era.set(`cflag:${target}:375`, 2);
    } else if (era0(`cflag:${target}:375`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(`「唔……松开的刹那反而更刺痛了……」`);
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
          `「连乳头专用的夹具都备好了么。魔王大人，你的手段还真是周全得过分。」`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「这具身体早已完全交付给魔王大人。想用什么道具折腾我的胸部，请自便。」`,
        );
      } else {
        await era.printAndWait(`「连乳头也要用夹子夹住？这种纯粹的酷刑，立刻停手！」`);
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
          `「乳头已经彻底硬挺发烫了。快点狠狠夹紧，把它们彻底玩坏吧！」`,
        );
        // CFLAG:316  = 4（变量语义：CFLAG 族，316）
        era.set(`cflag:${target}:316`, 4);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:316`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「乳头这么快就挺立起来，是因为面对的是魔王大人。我早已是你最忠实的所属，请尽情摆布吧。」`,
        );
        // CFLAG:316  = 3（变量语义：CFLAG 族，316）
        era.set(`cflag:${target}:316`, 3);
      } else if (era0(`cflag:${target}:316`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「唔……用夹子死死咬住乳头……痛得呼吸都滞住了……」`);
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
      await era.printAndWait(
        `「乳头被夹得又麻又涨，连空气擦过都在发烫……这种余痛真让人欲罢不能。」`,
      );
      // CFLAG:376  = 3（变量语义：CFLAG 族，376）
      era.set(`cflag:${target}:376`, 3);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:376`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        `「唔……松开后的酥麻感更清晰了。我的身体，已经彻底记住了魔王大人的印记。」`,
      );
      // CFLAG:376  = 2（变量语义：CFLAG 族，376）
      era.set(`cflag:${target}:376`, 2);
    } else if (era0(`cflag:${target}:376`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(`「唔……乳头麻木得像是脱离了控制一样……」`);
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
          `「唔……这股负压吸力太猛了，连深处的乳腺都在发麻……再强一点！」`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「唔……酥麻的吸吮感顺着胸口蔓延……若真能为魔王大人孕育子嗣，恐怕也是这般滋味吧。」`,
        );
      } else {
        await era.printAndWait(
          `「用这种机器强行榨取母乳，简直荒谬！立刻把它拆下来！」`,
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
          `「唔……太强烈了，快感直接从乳尖炸开。别调低档位，继续用力吸！」`,
        );
        // CFLAG:317  = 4（变量语义：CFLAG 族，317）
        era.set(`cflag:${target}:317`, 4);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:317`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「唔……感觉胸腔里积攒的所有念想，都要连同乳汁一起被你抽干了……魔王大人。」`,
        );
        // CFLAG:317  = 3（变量语义：CFLAG 族，317）
        era.set(`cflag:${target}:317`, 3);
      } else if (era0(`cflag:${target}:317`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「唔……这种本该用来哺育的部位，竟然被套上这种机器……」`);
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
      await era.printAndWait(`「榨出这么多么……我倒想亲自尝尝，被你催出来的乳汁是什么味道。」`);
      // CFLAG:377  = 3（变量语义：CFLAG 族，377）
      era.set(`cflag:${target}:377`, 3);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:377`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        `「这些乳汁……只为魔王大人而分泌，也只属于你一人。」`,
      );
      // CFLAG:377  = 2（变量语义：CFLAG 族，377）
      era.set(`cflag:${target}:377`, 2);
    } else if (era0(`cflag:${target}:377`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(`「呼……吸力太强了，胸口还在隐隐作痛。」`);
      // CFLAG:377  = 1（变量语义：CFLAG 族，377）
      era.set(`cflag:${target}:377`, 1);
    }
    return 0;
  }

  if (era_flag.selectcom == 19 && era0(`tequip:${target}:19`)) {
    if (era0(`cflag:${target}:320`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「串珠式的扩张道具么？魔王大人，你倒是总能拿出新鲜玩意。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「要把这一整串塞进后面么……只要这是你的意愿，我会配合到底。」`,
        );
      } else {
        await era.printAndWait(
          `「这串珠子是什么？别告诉我你打算把它塞进后面……荒唐！」`,
        );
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
          `「唔……一颗接一颗滑进去，后穴被撑得满满当当。确认一下，全部塞进去了吗？」`,
        );
        // CFLAG:320  = 7（变量语义：CFLAG 族，320）
        era.set(`cflag:${target}:320`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:320`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……撑胀感强得发痛，却又让人兴奋得发抖。魔王大人，我快压不住了。」`);
        // CFLAG:320  = 6（变量语义：CFLAG 族，320）
        era.set(`cflag:${target}:320`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:320`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「后穴烫得厉害，每一颗经过都在牵动神经……别停，继续往里推吧。」`);
        // CFLAG:320  = 5（变量语义：CFLAG 族，320）
        era.set(`cflag:${target}:320`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:320`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「唔……胀痛感很明显……没关系，我撑得住，请继续推到底吧。」`,
        );
        // CFLAG:320  = 4（变量语义：CFLAG 族，320）
        era.set(`cflag:${target}:320`, 4);
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:320`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「可恶……明明只是冰冷的珠子，塞进后穴竟然会有这种快感……」`);
        // CFLAG:320  = 3（变量语义：CFLAG 族，320）
        era.set(`cflag:${target}:320`, 3);
      } else if (era0(`cflag:${target}:320`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「痛！太勉强了！立刻停手，不准再往里塞！」`,
        );
        // CFLAG:320  = 2（变量语义：CFLAG 族，320）
        era.set(`cflag:${target}:320`, 2);
      }
      return 0;
    }
  } else if (era_flag.selectcom == 19 && era0(`tequip:${target}:19`) == 0) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (era0(`cflag:${target}:379`) < 4 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「别拖泥带水，干脆一口气拔出来。」`);
      // CFLAG:379  = 4（变量语义：CFLAG 族，379）
      era.set(`cflag:${target}:379`, 4);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:379`) < 3 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        `「动作放慢些，魔王大人。我要清楚记住抽离时的每一寸触感。」`,
      );
      // CFLAG:379  = 3（变量语义：CFLAG 族，379）
      era.set(`cflag:${target}:379`, 3);
    } else if (
      era0(`abl:${target}:3`) >= 3 &&
      (era0(`cflag:${target}:379`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「唔……拔出来时的摩擦，比预想的更刺激。」`);
      // CFLAG:379  = 2（变量语义：CFLAG 族，379）
      era.set(`cflag:${target}:379`, 2);
    } else if (era0(`cflag:${target}:379`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(`「太粗暴了……放慢速度，别硬扯。」`);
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
          await era.printAndWait(`「别停在外面试探了。要夺走我的第一次，就直接贯进来。」`);
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          era0(`abl:${target}:10`) >= 5
        ) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「终于到这一步了。魔王大人，进来吧。」`);
        } else if (has_body_gap(target, 20)) {
          await era.printAndWait(
            `「外围被你弄得发软是一回事，真正跨过最后这道界线是另一回事……别以为我会顺从地把第一次交出去。」`,
          );
          await era.printAndWait(
            `${target_name}死死攥紧身侧床单，理智仍强撑着冷静，腿根却在陌生的抵入下止不住地发颤。`,
          );
        } else {
          await era.printAndWait(`「唔……初次交合的痛感，就这种程度么。」`);
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「正面压制么。也好，省得猜你的动作，来吧。」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「魔王大人，压下来吧。这个距离我看得最清楚。」`);
        } else if (has_body_gap(target, 20)) {
          await era.printAndWait(
            `「别的部位已经被你挑得没了分寸，如今正面压过来，倒是挑得好时机……别盯着我的脸看。」`,
          );
          await era.printAndWait(
            `${target_name}偏过脸试图维持平时的镇定，呼吸却在缓慢沉入时漏出半分凌乱。`,
          );
        } else {
          await era.printAndWait(`「哼，不过是正面挺进。随你折腾。」`);
        }
      }
      // CFLAG:321  = 1（变量语义：CFLAG 族，321）
      era.set(`cflag:${target}:321`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:321`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「不够。速度再快一点，力道再重一点，彻底压进来。」`);
        // CFLAG:321  = 6（变量语义：CFLAG 族，321）
        era.set(`cflag:${target}:321`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:321`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「直接贯穿到底吧，魔王大人。别给我留喘息的余地，让我的脑子里只剩你的存在。」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「唔……从你进来的那一刻起，肌肉就不再听我使唤了。这具身体，已经彻底归属魔王大人了。」`,
          );
        } else {
          await era.printAndWait(
            `「魔王大人，再用力些。判断力已经彻底溃散了，干脆把我折腾到底吧。」`,
          );
        }
        await era.printAndWait(`「嗯……这个深度正中要害。别减速，继续。」`);
        // CFLAG:321  = 5（变量语义：CFLAG 族，321）
        era.set(`cflag:${target}:321`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (era0(`cflag:${target}:321`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……可恶，神经开始对这种抽插产生反应了。」`);
        // CFLAG:321  = 4（变量语义：CFLAG 族，321）
        era.set(`cflag:${target}:321`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:321`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「反抗也没意义。随你的便。」`);
        // CFLAG:321  = 3（变量语义：CFLAG 族，321）
        era.set(`cflag:${target}:321`, 3);
      } else if (era0(`cflag:${target}:321`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「滚开。别用这种拙劣的方式压制我。」`);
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
            `「从背后夺走第一次么。别磨蹭了，直接顶进来。」`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「我已经做好觉悟了，魔王大人。从背后进来吧。」`);
        } else if (has_body_gap(target, 21)) {
          await era.printAndWait(
            `「趁着我其他地方还没缓过神，就打算从背后拿走我的第一次么……算计得真够彻底。」`,
          );
          await era.printAndWait(
            `${target_name}撑在床面的手臂绷得笔直，极力压住喉间的颤意，却无法阻止腰肢在紧绷中逐渐发软。`,
          );
        } else {
          await era.printAndWait(`「居然选在背后夺走我的第一次……手段还真是下作。」`);
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「别停在外面。用你的东西，从后面狠狠贯进来。」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「我准备好了，魔王大人。按住我的腰进来吧。」`);
        } else if (has_body_gap(target, 21)) {
          await era.printAndWait(
            `「别处已经被你折腾得够敏感了，如今还要按着我摆出这种看不见身后的姿势……放手。」`,
          );
          await era.printAndWait(
            `${target_name}冷声抗议着，被扣住的腰际却在抵近的压迫下泛起一阵难以压制的轻颤。`,
          );
        } else {
          await era.printAndWait(`「把后背暴露给对手的屈辱姿势……令人作呕。」`);
        }
      }
      // CFLAG:322  = 1（变量语义：CFLAG 族，322）
      era.set(`cflag:${target}:322`, 1);
      return 0;
    } else if (era0(`talent:${target}:153`)) {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:322`) <= 5 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「就算怀着身孕也没打算收敛么。那就顶到最深处，连同里面一起浇透吧。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「连孕妇都不放过，彻底抛弃克制了么。正合我意。」`);
        } else {
          await era.printAndWait(`「唔……太深了！这个角度直接撞在最里面了！」`);
        }
        // CFLAG:322  = 6（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:322`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「魔王大人……这种深度，连腹中的孩子都能清楚感受到你的存在。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「腹内发烫了……魔王大人，我和孩子都在承接你的力道。」`);
        } else {
          await era.printAndWait(`「再深一点也无妨，魔王大人。把你的气息完整刻进这里吧。」`);
        }
        // CFLAG:322  = 5（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (era0(`cflag:${target}:322`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「唔……明知怀着身孕，身体居然还在回应这种从后压制的交合……」`,
        );
        // CFLAG:322  = 4（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:322`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「随你处置。反正我眼下也拦不住你。」`);
        // CFLAG:322  = 3（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 3);
      } else if (era0(`cflag:${target}:322`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「对怀有身孕的俘虏动粗，你的底线果然低得可笑。」`);

        // CFLAG:322  = 2（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 2);
      }
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:322`) <= 5 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「力道还不够。抓住我的髋骨，从后面狠狠撞进来。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「像驯服牲畜一样从背后压制我……可恶，偏偏这种支配感最让我兴奋。」`);
        } else {
          await era.printAndWait(`「唔……啊！这个角度的冲击，根本压不住声音！」`);
        }
        // CFLAG:322  = 6（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:322`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「唔……刺激太强烈了。魔王大人，别顾忌我的体面，像对待专属的牝兽一样贯穿我吧。」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「虽然是毫无尊严的后背位，但只要是魔王大人的要求，我照单全收。」`,
          );
        } else {
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「再深一点，魔王大人。我已经是你的私有物了，尽管按你的方式彻底占有我。」`,
          );
        }
        // CFLAG:322  = 5（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (era0(`cflag:${target}:322`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……这种野兽般的体位，偏偏精准撞在敏感点上……」`);
        // CFLAG:322  = 4（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:322`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「如果你执意选这个角度……我也只能配合。」`);
        // CFLAG:322  = 3（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 3);
      } else if (era0(`cflag:${target}:322`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「四肢着地任人摆布……别以为我会习惯这种屈辱。」`);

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
          await era.printAndWait(`「扣紧我的腰，看着我的眼睛。现在就把我的第一次拿走。」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「魔王大人，这是我的第一次。动作稳一点，抱紧我。」`);
        } else {
          await era.printAndWait(`「面对面强行夺走第一次……你很想看我失态的表情么。」`);
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「贴得这么紧，连你每一次搏动都一清二楚。继续。」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「这个距离很好，魔王大人。连呼吸都完全重叠在一起了。」`);
        } else {
          await era.printAndWait(`「贴得太近了。收起你那副居高临下的嘴脸。」`);
        }
      }
      // CFLAG:323  = 1（变量语义：CFLAG 族，323）
      era.set(`cflag:${target}:323`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:323`) <= 5 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「别光顾着下面，吻下来。唔……坐到底后，顶得比站着还要深。」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「手臂再收紧些，把我按死在你身上。对，就这样顶进最深处。」`,
          );
        } else {
          await era.printAndWait(
            `「面对面的好处，就是能亲眼看着你也被快感拖入失控。继续动。」`,
          );
        }
        // CFLAG:323  = 6（变量语义：CFLAG 族，323）
        era.set(`cflag:${target}:323`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:323`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「近距离盯着你，身体反而彻底松懈下来了。魔王大人，我已经完全属于你了。」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「再抱紧一点，魔王大人。被你彻底圈在怀里时，连戒心都自然放下了。」`,
          );
        } else {
          await era.printAndWait(
            `「吻我吧，魔王大人。连着身体一起交付给你，我不曾后悔过。」`,
          );
        }
        // CFLAG:323  = 5（变量语义：CFLAG 族，323）
        era.set(`cflag:${target}:323`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (era0(`cflag:${target}:323`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「唔……贴得这么近，下面还被顶得发麻……呼吸要乱了。」`);
        // CFLAG:323  = 4（变量语义：CFLAG 族，323）
        era.set(`cflag:${target}:323`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:323`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「唔……既然都贴成这样了，想吻就吻吧，我不会躲。」`,
        );
        // CFLAG:323  = 3（变量语义：CFLAG 族，323）
        era.set(`cflag:${target}:323`, 3);
      } else if (era0(`cflag:${target}:323`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「松手。别用这种亲昵的姿势恶心我。」`);
        // CFLAG:323  = 2（变量语义：CFLAG 族，323）
        era.set(`cflag:${target}:323`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 23) {
    if (era0(`cflag:${target}:324`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:0`) == 1) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「第一次就选从背后圈住的坐姿么。控制欲够强，我奉陪。」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「从背后托住我完成第一次么。魔王大人，我把后背交给你了。」`);
        } else {
          await era.printAndWait(`「连初次交合都要从背后制住我……真是令人不快的掌控欲。」`);
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「从背后锁死动作再顶进来么。不错的压制手法，继续。」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「从背后环住我吧，魔王大人。这样我更容易借力。」`);
        } else {
          await era.printAndWait(`「把我的退路封死在怀里……真是烦人的姿势。」`);
        }
      }
      // CFLAG:324  = 1（变量语义：CFLAG 族，324）
      era.set(`cflag:${target}:324`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:324`) <= 5 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「手别闲着，顺便揉弄我的胸口。从下面狠狠顶上来。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「唔……这个角度重心全压在结合处。别停，继续往上撞！」`,
          );
        } else {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「唔……后背紧贴着你，深处又被反复碾压……刺激太密集了！」`);
        }
        // CFLAG:324  = 6（变量语义：CFLAG 族，324）
        era.set(`cflag:${target}:324`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:324`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(
            `「从后面抱紧我，魔王大人。唔……顶得好深，我彻底归你所有了。」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「被你从背后牢牢掌控的感觉太让人安心了。魔王大人，我已经离不开你了。」`,
          );
        } else {
          await era.printAndWait(
            `「看不到你的脸有些遗憾，但你温热的呼吸喷在颈侧，已经足够让我全身发软了。」`,
          );
        }
        // CFLAG:324  = 5（变量语义：CFLAG 族，324）
        era.set(`cflag:${target}:324`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (era0(`cflag:${target}:324`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……！别顶那么深，重心已经稳不住了！」`);
        // CFLAG:324  = 4（变量语义：CFLAG 族，324）
        era.set(`cflag:${target}:324`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:324`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「离我耳边远一点。你的呼吸太烫了。」`);
        // CFLAG:324  = 3（变量语义：CFLAG 族，324）
        era.set(`cflag:${target}:324`, 3);
      } else if (era0(`cflag:${target}:324`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「放开。别从背后锁住我的动作。」`);
        // CFLAG:324  = 2（变量语义：CFLAG 族，324）
        era.set(`cflag:${target}:324`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 26) {
    if (era0(`cflag:${target}:327`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「正面攻入后庭么。真是恶劣的嗜好，不过我接下了。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「竟然对这种部位感兴趣，魔王大人还真是百无禁忌。」`);
      } else if (has_body_gap(target, 26)) {
        await era.printAndWait(
          `「前面已经被你折腾得够久了，现在竟打算直接强闯从未开垦过的后面……你连基本分寸都不顾了么。」`,
        );
        await era.printAndWait(
          `${target_name}冷冷盯着你，脚踝却在陌生的紧绷压迫下不自觉收紧。`,
        );
      } else {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「住手。那里不是用来承接这种东西的地方。」`);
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
          await era.printAndWait(`「唔……后庭的紧缚感与快感同时炸开，神经完全过载了。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「连排泄用的狭窄通道都被你开发成敏感带了。再往深处顶。」`);
        } else {
          await era.printAndWait(`「唔……后面的收缩根本停不下来，继续抽插！」`);
        }
        // CFLAG:327  = 7（变量语义：CFLAG 族，327）
        era.set(`cflag:${target}:327`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:327`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「嘶……撑开时的撕裂感很重。别停，等肌肉适应了就能彻底吃进去。」`,
        );
        // CFLAG:327  = 6（变量语义：CFLAG 族，327）
        era.set(`cflag:${target}:327`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:327`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「后庭在发烫……魔王大人，连这里都彻底记住你的形状了。」`);
        } else {
          await era.printAndWait(`「后面烫得惊人……魔王大人，再多摩擦几下里面。」`);
        }
        // CFLAG:327  = 5（变量语义：CFLAG 族，327）
        era.set(`cflag:${target}:327`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:327`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「嘶……还是有些胀痛。不过既然是魔王大人的要求，我会尽快让这里适应下来。」`,
        );
        // CFLAG:327  = 4（变量语义：CFLAG 族，327）
        era.set(`cflag:${target}:327`, 4);
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:327`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……荒谬。被侵犯后庭，身体居然会产生快感。」`);
        // CFLAG:327  = 3（变量语义：CFLAG 族，327）
        era.set(`cflag:${target}:327`, 3);
      } else if (era0(`cflag:${target}:327`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「连这种地方都要强行侵入么……疯子。」`);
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
        await era.printAndWait(`「终于轮到用真家伙贯穿后面了么。我已经等得够久了，进来吧。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「那里本来就不洁净，魔王大人，真的不介意弄脏自己么。」`);
      } else if (has_body_gap(target, 27)) {
        await era.printAndWait(
          `「趁我其他地方还在发麻，就想从背后直接攻进后面……退开，那里根本承受不住。」`,
        );
        await era.printAndWait(
          `${target_name}回眸瞥你一眼，声线压得很低，扶住床沿的手指却悄然泛白。`,
        );
      } else {
        await era.printAndWait(
          `「从背后强闯这种地方……你的脑子里到底装了什么。」`,
        );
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
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「唔……！力道再重些，从背后把我的后庭彻底捣开！」`,
          );
        } else {
          await era.printAndWait(
            `「光是贯入就让脊椎发麻……我这处后庭，彻底沦为你的专用玩具了。」`,
          );
        }
        // CFLAG:328  = 7（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:328`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……胀痛里混着热意。别停，继续推进。」`);
        // CFLAG:328  = 6（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:328`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `「唔……魔王大人，你就这么偏爱从背后征服我的后庭么。尽管用吧。」`,
          );
        } else {
          await era.printAndWait(`「后面太敏锐了……魔王大人，我已经回不到正常的身体状态了。」`);
        }
        // CFLAG:328  = 5（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:328`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「摆出这种姿势还被贯入后庭，简直像彻底失格的野兽一样……」`);
        // CFLAG:328  = 4（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 4);
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:328`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「可恶……明明是排泄口，为什么会传来这种令人失控的快感……」`);
        // CFLAG:328  = 3（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 3);
      } else if (era0(`cflag:${target}:328`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「停下。那种地方不该被这样对待。」`);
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
        await era.printAndWait(`「面对面盯着我，还要从下面贯入后庭么。好，那就看清楚我的反应。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「选这种面对面的姿势侵犯后面，魔王大人还真是会挑难关。」`);
      } else if (has_body_gap(target, 28)) {
        await era.printAndWait(
          `「别处已经被你撩拨得失了冷静，偏偏选在这种面对面的姿势强闯后面……你是故意想看我失态么。」`,
        );
        await era.printAndWait(
          `${target_name}强迫自己直视你的眼睛，搭在你肩上的双手却泄露出无法掩饰的僵硬。`,
        );
      } else {
        await era.printAndWait(`「把你的脸移开。连这种屈辱都要逼我直视么。」`);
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
        if (rand_n(3) == 0) {
          await era.printAndWait(`「唔……后庭深处全烧起来了。抱紧我，再往下按。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「盯紧我。看看你亲手调教出来的、沉溺在后庭快感里的表情。」`);
        } else {
          await era.printAndWait(`「后庭的括约肌已经完全合不拢了……这种彻底失控的快感，实在致命。」`);
        }
        // CFLAG:329  = 7（变量语义：CFLAG 族，329）
        era.set(`cflag:${target}:329`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:329`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「不错，角度很准。后庭的敏锐度正在迅速攀升。」`);
        // CFLAG:329  = 6（变量语义：CFLAG 族，329）
        era.set(`cflag:${target}:329`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:329`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「唔……魔王大人，坐下去后顶得更深了。」`);
        } else {
          await era.printAndWait(`「别停，继续深入后庭。我想更清楚地感受你。」`);
        }
        // CFLAG:329  = 5（变量语义：CFLAG 族，329）
        era.set(`cflag:${target}:329`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:329`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「我会配合调整呼吸的。既然魔王大人喜欢这里，我就让它变得更顺从。」`,
        );
        // CFLAG:329  = 4（变量语义：CFLAG 族，329）
        era.set(`cflag:${target}:329`, 4);
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:329`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……身体居然开始顺应后庭的抽插，真是糟糕的适应力。」`);
        // CFLAG:329  = 3（变量语义：CFLAG 族，329）
        era.set(`cflag:${target}:329`, 3);
      } else if (era0(`cflag:${target}:329`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「嘶……只有钝痛而已。停下这种毫无意义的折磨。」`);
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
        await era.printAndWait(`「从背后托住我，再填满后面么。来吧，别浪费时间。」`);
        await era.printAndWait(`${target_name}主动沉下腰肢，将后庭对准你的前端。`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「魔王大人，从后面进来吧。这个姿势我能更稳地承接你。」`);
      } else if (has_body_gap(target, 29)) {
        await era.printAndWait(
          `「从背后圈住我，再拿从未适应过的后庭下手……别以为身体别处发软，我就会任你摆布。」`,
        );
        await era.printAndWait(
          `${target_name}背靠着你绷紧肩线，语气依旧冷硬，吐息却已不复平稳。`,
        );
      } else {
        await era.printAndWait(`「趁着从背后钳制我，居然直接对后庭下手……卑鄙。」`);
      }
      // CFLAG:TARGET:330  = 1（变量语义：CFLAG 族，TARGET:330）
      era.set(`cflag:${target}:330`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:330`) <= 6 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「唔……整个人被你从背后托着，后庭被一寸寸贯满的感觉太清晰了。」`);
        } else {
          await era.printAndWait(`「排泄用的器官被开发成这样……继续往上顶，别停。」`);
        }
        // CFLAG:330  = 7（变量语义：CFLAG 族，330）
        era.set(`cflag:${target}:330`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:330`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「不得不承认，后庭的紧致感带来的刺激确实别具一格。」`);
        // CFLAG:330  = 6（变量语义：CFLAG 族，330）
        era.set(`cflag:${target}:330`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:330`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「唔……明知是用后面承接，快感却顺着尾椎一路冲上来了。」`);
        } else {
          await era.printAndWait(
            `「为了回应魔王大人，我连最隐秘的后庭都彻底敞开了。」`,
          );
        }
        // CFLAG:330  = 5（变量语义：CFLAG 族，330）
        era.set(`cflag:${target}:330`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:330`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「还有些发胀和刺痛……没关系，给我几息时间就能适应。」`);
        // CFLAG:330  = 4（变量语义：CFLAG 族，330）
        era.set(`cflag:${target}:330`, 4);
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:330`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……后庭的神经竟然被你强行驯出快感了。」`);
        // CFLAG:330  = 3（变量语义：CFLAG 族，330）
        era.set(`cflag:${target}:330`, 3);
      } else if (era0(`cflag:${target}:330`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「嘶……除了撕裂般的痛感什么都没有。快退出来。」`);
        // CFLAG:330  = 2（变量语义：CFLAG 族，330）
        era.set(`cflag:${target}:330`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 30) {
    const _rod_30 = player_rod_mode();
    if (_rod_30 !== 'penis') {
      return await speak_rod_branch_K4(30, _rod_30, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (era0(`cflag:${target}:331`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「想要我用手解决么。好，那就别乱动，把主导权交给我。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「交给我吧，魔王大人。我会精准拿捏力道的。」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「用手侍奉么。行，我来动手。」`);
      } else {
        await era.printAndWait(`「光是触碰这东西都让我反胃。别指望我会温柔。」`);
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
        if (era0(`talent:${player}:318`) == 1) {
          await era.printAndWait(`「尺寸倒是惊人，双手合握都勉强包住。看来得加大握力。」`);
        } else if (era0(`talent:${player}:318`) == 2) {
          await era.printAndWait(
            `「就这点规模么。别松懈，让我看看它还能胀硬到什么程度。」`,
          );
        } else if (era0(`talent:${player}:318`) == 3) {
          await era.printAndWait(
            `「前端还裹着皮么。站稳了，我帮你一点点褪开清理。」`,
          );
        } else if (era0(`talent:${player}:318`) == 4) {
          await era.printAndWait(`「简直像畜生的尺寸。不过照样有弱点，试试这个握法如何。」`);
        }
        if (rand_n(2) == 0) {
          await era.printAndWait(`「脉搏跳得越来越快了。快忍不住了么，别藏着。」`);
        } else {
          await era.printAndWait(`「在掌心里不停跳动，滚烫得惊人。再坚持一下，让我看你失控。」`);
        }
        // CFLAG:331  = 6（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:331`) <= 4 || era0('flag:7') == 2)
      ) {
        if (era0(`talent:${player}:318`) == 1) {
          await era.printAndWait(`「真是惊人的尺寸，魔王大人。看来需要双手并用才能照顾周全。」`);
        } else if (era0(`talent:${player}:318`) == 2) {
          await era.printAndWait(
            `「小巧了些，但敏感度应该不差。魔王大人，我会用指腹细细摩挲的。」`,
          );
        } else if (era0(`talent:${player}:318`) == 3) {
          await era.printAndWait(
            `「我轻一点把前端褪开，魔王大人。若觉得刺痛就直说。」`,
          );
        } else if (era0(`talent:${player}:318`) == 4) {
          await era.printAndWait(`「规模确实异于常人，魔王大人。我换个握法，这样力道合适么。」`);
        }
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「放心交给我吧，魔王大人。才动了几下，就已经硬成这样了。」`,
          );
        } else {
          await era.printAndWait(`「这个力道和速度，还合你心意么，魔王大人。」`);
        }
        // CFLAG:331  = 5（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:331`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「如何，掌心的力道够不够。」`);
        // CFLAG:331  = 4（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 4);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:331`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「知道了。既然你要求，我就替你握住它。」`);
        // CFLAG:331  = 3（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 3);
      } else if (era0(`cflag:${target}:331`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「真是下流的要求。别指望我会认真敷衍你。」`);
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
        await era.printAndWait(`「现在才轮到用嘴么。站稳了，别被我几下就弄得缴械。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「早就做好准备了。魔王大人，让我用嘴来侍奉你。」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「只是用舌头侍奉的话……我可以照做。」`);
      } else if (has_body_gap(target, 31)) {
        await era.printAndWait(
          `「身体被你折腾成那样还不够，现在还要我俯下身用嘴侍奉你……别太得寸进尺了。」`,
        );
        await era.printAndWait(
          `${target_name}冷眼盯着眼前之物，眉心微蹙，终究没有彻底退开，只是抿紧双唇僵持片刻。`,
        );
      } else {
        await era.printAndWait(`「要我用嘴含住这种东西？少痴心妄想了。」`);
      }
      // CFLAG:TARGET:332  = 1（变量语义：CFLAG 族，TARGET:332）
      era.set(`cflag:${target}:332`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:332`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「别忍了，全射进我嘴里。口腔的吸力我已经调到最大了……唔。」`,
        );
        await era.print(`${target_name}用舌头舔舐着阴茎，时而含入嘴里。`);
        // CFLAG:332  = 6（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 6);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:332`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「才舔了几下就胀得这么硬。你的耐力比我想象的还弱。」`);
        // CFLAG:332  = 5（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:332`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「魔王大人，不必克制。想射的时候直接交出来，我会一滴不漏地咽下去。」`,
        );
        await era.print(
          `${target_name}神色沉静地将阴茎含入嘴里，沉稳地上下吞吐起来。`,
        );
        // CFLAG:332  = 4（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 4);
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:332`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「明白了。只按你的指示用舌头舔拭。」`);
        // CFLAG:332  = 3（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 3);
      } else if (era0(`cflag:${target}:332`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「气味太冲了……真是令人反感的差事。」`);
        // CFLAG:332  = 2（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 32) {
    if (era0(`cflag:${target}:333`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「偏爱胸部的压迫感么。行，我来夹紧它，别太早投降。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「稳住呼吸，魔王大人。我用胸口替你包覆起来了。」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「按你说的夹住了。这样够了么。」`);
      } else {
        await era.printAndWait(`「要我用胸口侍奉你那东西？荒唐。」`);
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
            `「如何，这样够用力么？连我的胸口都被你烫得发红了。」`,
          );
        } else {
          await era.printAndWait(`「这种柔软的包裹感，让你丧失判断力了么。」`);
        }
        // CFLAG:333  = 6（变量语义：CFLAG 族，333）
        era.set(`cflag:${target}:333`, 6);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:332`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「果然对胸部的刺激毫无抵抗力。那我就再收紧几分。」`);
        // CFLAG:333  = 5（变量语义：CFLAG 族，333）
        era.set(`cflag:${target}:333`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:333`) <= 3 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「不必强撑，魔王大人。想释放的时候直接说，我会用嘴替你承接干净。」`,
          );
        } else {
          await era.printAndWait(
            `「魔王大人，这个力道舒服么。这副身体，本就是为了侍奉你而存在的。」`,
          );
        }
        // CFLAG:333  = 4（变量语义：CFLAG 族，333）
        era.set(`cflag:${target}:333`, 4);
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:333`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「只要夹紧上下摩擦即可吧。明白了。」`);
        // CFLAG:333  = 3（变量语义：CFLAG 族，333）
        era.set(`cflag:${target}:333`, 3);
      } else if (era0(`cflag:${target}:333`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「拿胸口当发泄工具……低劣至极。」`);
        // CFLAG:333  = 2（变量语义：CFLAG 族，333）
        era.set(`cflag:${target}:333`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 33) {
    const _rod_33 = player_rod_mode();
    if (_rod_33 !== 'penis') {
      return await speak_rod_branch_K4(33, _rod_33, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (era0(`cflag:${target}:334`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「不直接贯入，只用股间摩擦么。倒是种折磨耐心的手段。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「用股间夹着摩擦么。有趣，魔王大人，我来配合你的动作。」`);
      } else {
        await era.printAndWait(`「别突然贴上来。这算什么无聊的把戏。」`);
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
          `「只在外侧摩擦就满足了么。既然都贴得这么近了，直接破开我的处子之身岂不更痛快。」`,
        );
        // CFLAG:334  = 6（变量语义：CFLAG 族，334）
        era.set(`cflag:${target}:334`, 6);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:334`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「紧贴着敏感处来回研磨……这种焦灼的刺激，倒挺有效。」`);
        // CFLAG:334  = 5（变量语义：CFLAG 族，334）
        era.set(`cflag:${target}:334`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`talent:${target}:0`) == 1 &&
        (era0(`cflag:${target}:334`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「魔王大人，如果想直接进来，不必克制。我的第一次，本就只留给你。」`,
        );
        // CFLAG:334  = 4（变量语义：CFLAG 族，334）
        era.set(`cflag:${target}:334`, 4);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:334`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「在股间胀得这么硬……魔王大人，这种摩擦很合你心意吧。」`);
        // CFLAG:334  = 3（变量语义：CFLAG 族，334）
        era.set(`cflag:${target}:334`, 3);
      } else if (era0(`cflag:${target}:334`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「保持这个幅度摩擦就行了吧。别突然动。」`);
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
          await era.printAndWait(`「由我亲手跨坐下来终结处子之身么。也好，主动权总归在我手里。」`);
          await era.printAndWait(`「已经硬成这样了。躺好别动，我坐下来了。」`);
          await era.printAndWait(
            `${target_name}果断沉下了腰，眉宇间掠过几分痛色，却没有停顿，径直一坐到底。`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「既然要将初次交给你，由我亲自沉下身去承接，也算死心塌地了。」`,
          );
          await era.printAndWait(
            `「魔王大人，看着我。现在，我要亲自吞下你了。」`,
          );
          await era.printAndWait(
            `${target_name}神色笃定，缓缓沉腰将${player_name}的阴茎纳入体内。`,
          );
        } else if (has_body_gap(target, 34)) {
          await era.printAndWait(
            `「其他地方被你挑得双腿发软，还要我自己坐下去交出第一次……你的恶趣味还真是毫无底线。」`,
          );
          await era.printAndWait(
            `${target_name}撑着你的肩稳住重心，冷着脸缓缓沉下腰身，指节却止不住地发颤。`,
          );
        } else {
          await era.printAndWait(`「被迫自己坐下去交出第一次……这笔账我记下了。」`);
          await era.printAndWait(
            `和言语相反地，${target_name}遵从着命令，将${player_name}的阴茎吞入了。`,
          );
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「状态不错。躺好，接下来由我接管主导权。」`);
          await era.printAndWait(`${target_name}利落地跨坐上去，径直沉下了腰。`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「偏爱由我在上面主导么。好，魔王大人，交给我吧。」`);
          await era.printAndWait(
            `${target_name}稳住重心，缓缓沉腰将${player_name}的阴茎纳入体内。`,
          );
        } else if (has_body_gap(target, 34)) {
          await era.printAndWait(
            `「趁着我别处敏感、站都站不稳的时候让我自己主导……别指望我会顺你的意讨好你。」`,
          );
          await era.printAndWait(
            `${target_name}绷着神色扶住你的胸口，在略显生涩的停顿后缓缓沉下腰去。`,
          );
        } else {
          await era.printAndWait(`「要我自己动腰来取悦你么……真是恶劣的命令。」`);
          await era.printAndWait(
            `和言语相反地，${target_name}遵从着命令，将${player_name}的阴茎吞入了。`,
          );
        }
      }
      // CFLAG:TARGET:335  = 1（变量语义：CFLAG 族，TARGET:335）
      era.set(`cflag:${target}:335`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:335`) <= 5 || era0('flag:7') == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「你就打算这么躺着坐享其成么。也好，省得你碍事。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「睁大眼睛看清楚。你的东西，正在被我一寸寸彻底吞没。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「忍住别太快缴械。现在开始，由我来决定你的频率。」`);
        } else {
          await era.printAndWait(`「已经蓄势待发了么。那就别废话，开始吧。」`);
        }
        await era.printAndWait(`${target_name}分开双腿，慢慢地坐了下来。`);
        // CFLAG:335  = 6（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:335`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.print(
            `「躺好别动，魔王大人，这次由我来主导侍奉。唔……沉到底后，实在太满了。」`,
          );
        } else if (rand_n(3) == 0) {
          await era.printAndWait(
            `「魔王大人，从下面配合着往上顶。这具身体，本就是为了承接你而存在的。」`,
          );
        } else if (rand_n(2) == 0) {
          await era.printAndWait(
            `「唔……我的体重压下去后，你顶到了最深处。魔王大人，无论是理智还是躯体，我都彻底交给你了。」`,
          );
        } else {
          await era.printAndWait(
            `「内部被彻底搅开了……魔王大人，只要你需要，我会一直像这样服侍你。」`,
          );
        }
          await era.printAndWait(
            `${target_name}精准控制着腰臀的起伏，在${player_name}身上沉稳而利落地套弄起来。`,
          );
        // CFLAG:335  = 5（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (era0(`cflag:${target}:335`) <= 3 || era0('flag:7') == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「唔……可恶，腰部不受控制地自己摆动起来了。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「快感直冲天灵盖……判断力要断线了。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「唔……重压之下，前端直接抵在最深处了。」`);
        } else {
          await era.printAndWait(`「停下……你从下面这么顶上来，我根本稳不住重心！」`);
        }
        // CFLAG:335  = 4（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:335`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.print(
          `${target_name}遵从着命令，跨坐在${player_name}的身上，把阴茎吞入体内了。`,
        );
        await era.printAndWait(
          `「按你的命令跨坐上来了。这种屈辱的姿势，足够你满意了吧。」`,
        );
        // CFLAG:335  = 3（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 3);
      } else if (era0(`cflag:${target}:335`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「强迫俘虏自己主动配合……这笔屈辱，我迟早连本带利讨回来。」`);
        // CFLAG:335  = 2（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 35) {
    if (era0(`cflag:${target}:336`) == 0 && allow_legacy_resist_first(target)) {
      if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「只是替你清理身体吧。别趁机动手动脚。」`);
      } else {
        await era.printAndWait(`「连洗澡都要别人代劳么。站着别动。」`);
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
          `「难得换我掌握主动权，把你全身上下摸个彻底。站稳了，别躲。」`,
        );
        // CFLAG:336  = 5（变量语义：CFLAG 族，336）
        era.set(`cflag:${target}:336`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:336`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「魔王大人的身躯结实得惊人……光是贴着清理，呼吸就不由自主地乱了。失态了，我会专心替你洗净每一处。」`,
        );
        // CFLAG:336  = 4（变量语义：CFLAG 族，336）
        era.set(`cflag:${target}:336`, 4);
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:336`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「连基本的清洁都做不好么。转过身去，我替你冲干净。」`);
        // CFLAG:336  = 3（变量语义：CFLAG 族，336）
        era.set(`cflag:${target}:336`, 3);
      } else if (era0(`cflag:${target}:336`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「堂堂魔王，连自己擦洗身体都要假手于人么。」`);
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
          await era.printAndWait(`「躺平别动。这次由我亲自用后庭吞下去。」`);
          await era.printAndWait(
            `「看好了。你的东西，正在被我的后庭一点点绞进去。」`,
          );
          await era.printAndWait(`${target_name}毫不迟疑地沉下腰，用后庭将其彻底吞没。`);
      } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「躺好吧，魔王大人。我会用后庭的紧致度，让你彻底满意的。」`,
          );
          await era.printAndWait(
            `「从这个角度，我用后面接纳你的全过程，魔王大人应该看得一清二楚吧。」`,
          );
          await era.printAndWait(
            `${target_name}调整呼吸，缓缓沉腰将${player_name}的阴茎纳入后庭。`,
          );
      } else {
          await era.printAndWait(`「不仅要我自己动腰，还要用后面承接……真是彻头彻尾的羞辱。」`);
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
        if (rand_n(2) == 0) {
          await era.printAndWait(`「整根都吃进去了。后庭的紧缚感，可比前面凶得多。」`);
          await era.printAndWait(`「唔……在肠壁深处剧烈跳动着，根本压不住反应。」`);
        } else {
          await era.printAndWait(`「连排泄口都被我主动用来榨取快感了……真是彻底坏掉了。」`);
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「还没满足么。好，那就把腰速再提一档。」`);
        }
          await era.printAndWait(
            `后庭紧咬着阴茎不放，${target_name}跨坐在${player_name}身上，利落地上下起伏榨取。`,
          );
        // CFLAG:337  = 7（变量语义：CFLAG 族，337）
        era.set(`cflag:${target}:337`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:337`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……后庭深处烫得惊人，摩擦感越来越清晰了。」`);
        await era.printAndWait(
          `后庭持续收紧包覆着阴茎，${target_name}沉稳地上下起伏着腰身。`,
        );
        // CFLAG:337  = 6（变量语义：CFLAG 族，337）
        era.set(`cflag:${target}:337`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:337`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「魔王大人，我后庭的收缩力道，还合你心意么。」`);
          await era.printAndWait(`「你的东西又硬又烫，把我的后面撑得发麻，快感止不住了。」`);
        } else {
          await era.printAndWait(`「魔王大人，我用后面侍奉得如何。还满意么。」`);
          await era.printAndWait(`「唔……下面别停，配合我的动作往上顶！」`);
        }
          await era.printAndWait(
            `后庭紧咬着阴茎，${target_name}跨坐在${player_name}身上，收紧括约肌持续上下套弄。`,
          );
        // CFLAG:337  = 5（变量语义：CFLAG 族，337）
        era.set(`cflag:${target}:337`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:337`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「再收紧几分效果会更好吧。唔……肠壁深处全软下来了。」`);
        await era.printAndWait(
          `后庭持续包覆着阴茎，${target_name}按稳定的频率起伏着腰身。`,
        );
        // CFLAG:337  = 4（变量语义：CFLAG 族，337）
        era.set(`cflag:${target}:337`, 4);
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:337`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……既烫又硬，每沉下一寸都像在灼烧肠壁。」`);
        await era.printAndWait(
          `后庭紧缠着阴茎，${target_name}克制不住地摆动腰身，索求更深的刺激。`,
        );
        // CFLAG:337  = 3（变量语义：CFLAG 族，337）
        era.set(`cflag:${target}:337`, 3);
      } else if (era0(`cflag:${target}:337`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「强迫我用后面自己动……这笔账，我记死了。」`);
        // CFLAG:337  = 2（变量语义：CFLAG 族，337）
        era.set(`cflag:${target}:337`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 37) {
    if (era0(`cflag:${target}:338`) == 0 && allow_legacy_resist_first(target)) {
      if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「要我用舌头侍奉后庭么……知道了，我照做。」`);
      } else {
        await era.printAndWait(`「要我舔那种地方？别拿这种侮辱性的命令试探我的底线。」`);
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
          `「肌肉绷紧了。别躲，接下来我会把舌尖直接探进去。」`,
        );
        // CFLAG:338  = 5（变量语义：CFLAG 族，338）
        era.set(`cflag:${target}:338`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:338`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.print(`「别动，魔王大人。我会用舌头替你彻底舔拭干净……唔。」`);
        // CFLAG:338  = 4（变量语义：CFLAG 族，338）
        era.set(`cflag:${target}:338`, 4);
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:338`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「明白了，我照做。只是这种部位，确实需要一点心理建设。」`);
        // CFLAG:338  = 3（变量语义：CFLAG 族，338）
        era.set(`cflag:${target}:338`, 3);
      } else if (era0(`cflag:${target}:338`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「这种毫无意义的羞辱，省省吧。」`);
        // CFLAG:338  = 2（变量语义：CFLAG 族，338）
        era.set(`cflag:${target}:338`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 40) {
    if (era0(`cflag:${target}:341`) == 0 && allow_legacy_resist_first(target)) {
      await era.printAndWait(`「住手。拿掌掴臀部这种手段羞辱人，真是低劣。」`);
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
          `「唔……！痛感直接烧进下腹了。力道不够，再重一点打下来！」`,
        );
        await era.printAndWait(
          `${target_name}呼吸急促，泛红的臀瓣在掌风下不自觉地抬高迎合。`,
        );
        // CFLAG:TARGET:341  = 5（变量语义：CFLAG 族，TARGET:341）
        era.set(`cflag:${target}:341`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:341`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「继续惩罚我吧，魔王大人。这副渴望痛楚的身体，正需要你的管教。」`,
        );
        await era.printAndWait(
          `${target_name}双颊泛红，主动塌下腰身，迎合着下一次落掌。`,
        );
        // CFLAG:TARGET:341  = 4（变量语义：CFLAG 族，TARGET:341）
        era.set(`cflag:${target}:341`, 4);
        return 0;
      } else if (
        era0(`mark:${target}:0`) == 3 &&
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:341`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……这种程度的痛击，还在承受阈值之内。」`);
        // CFLAG:TARGET:341  = 3（变量语义：CFLAG 族，TARGET:341）
        era.set(`cflag:${target}:341`, 3);
        return 0;
      } else if (era0(`cflag:${target}:341`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「区区掌掴就想让我屈服？你的算盘打得太天真了。」`);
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
        await era.printAndWait(`「终于动用皮鞭了么。来吧，让我看看你的挥鞭准头。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「若是我哪里违背了魔王大人的指令，直接指出便是。这一鞭，我受着。」`,
        );
      } else {
        await era.printAndWait(`「动用皮鞭么。别以为靠暴力就能撬开我的防备。」`);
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
        await era.printAndWait(`「嘶……痛楚和快感同时炸开了！别留手，挥重一点！」`);
        // CFLAG:TARGET:342  = 9（变量语义：CFLAG 族，TARGET:342）
        era.set(`cflag:${target}:342`, 9);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:342`) <= 7 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「唔……！这种灼痛才够劲。背部和臀部，都尽管抽上来！」`,
        );
        // CFLAG:TARGET:342  = 8（变量语义：CFLAG 族，TARGET:342）
        era.set(`cflag:${target}:342`, 8);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:342`) <= 6 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「嘶……皮开肉绽般的痛感。你的力道，还真是不留余地。」`);
        // CFLAG:TARGET:342  = 7（变量语义：CFLAG 族，TARGET:342）
        era.set(`cflag:${target}:342`, 7);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (era0(`cflag:${target}:342`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「唔……！痛感越烈，头脑反而越清醒。魔王大人，把鞭痕刻满我的身体，让我时刻记住归属。」`,
        );
        // CFLAG:TARGET:342  = 6（变量语义：CFLAG 族，TARGET:342）
        era.set(`cflag:${target}:342`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:342`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「唔……可恶，我的神经彻底错乱了。明明痛得发麻，身体却在渴求下一鞭……」`,
        );
        // CFLAG:TARGET:342  = 5（变量语义：CFLAG 族，TARGET:342）
        era.set(`cflag:${target}:342`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:342`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「嘶……既然是魔王大人的惩戒，我会咬牙忍到底。」`);
        // CFLAG:TARGET:342  = 4（变量语义：CFLAG 族，TARGET:342）
        era.set(`cflag:${target}:342`, 4);
      } else if (
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:342`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……被皮鞭抽打成这样，小腹深处居然在发烫……」`);
        // CFLAG:TARGET:342  = 3（变量语义：CFLAG 族，TARGET:342）
        era.set(`cflag:${target}:342`, 3);
      } else if (era0(`cflag:${target}:335`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「就这点力道么……嘶！区区皮外伤，还折不断我的脊梁。」`,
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
        await era.printAndWait(`「拿细针来做刑具么。手法够阴狠，我倒要看看你能刺到哪一步。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「嘶……冷静下来，这是魔王大人的试炼……我撑得住。」`,
        );
      } else {
        await era.printAndWait(`「连针刑都用上了么。这笔血债，我一定会清算。」`);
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
          `「唔……尖锐的刺痛精准扎进神经，反而激起了异常的快感。再扎深一点！」`,
        );
        // CFLAG:TARGET:343  = 9（变量语义：CFLAG 族，TARGET:343）
        era.set(`cflag:${target}:343`, 9);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:343`) <= 7 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「嘶……针孔密布在皮肤上，痛觉阈值已经被彻底改写了。」`,
        );
        // CFLAG:TARGET:343  = 8（变量语义：CFLAG 族，TARGET:343）
        era.set(`cflag:${target}:343`, 8);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:343`) <= 6 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「这种精密的痛楚……来吧，让我见识一下极限在哪里。」`);
        // CFLAG:TARGET:343  = 7（变量语义：CFLAG 族，TARGET:343）
        era.set(`cflag:${target}:343`, 7);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (era0(`cflag:${target}:343`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「唔……痛与快感已经彻底混作一团了。魔王大人，再刺深些，把我彻底打上你的烙印吧！」`,
        );
        // CFLAG:TARGET:343  = 6（变量语义：CFLAG 族，TARGET:343）
        era.set(`cflag:${target}:343`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:343`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「每一针都像直接钉进骨髓里……魔王大人，今后每次看到这些针痕，我都会想起此刻的悸动。」`,
        );
        // CFLAG:TARGET:343  = 5（变量语义：CFLAG 族，TARGET:343）
        era.set(`cflag:${target}:343`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:343`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「嘶……不能退缩。这是魔王大人赐予的印记，我必须全盘接下。」`,
        );
        // CFLAG:TARGET:343  = 4（变量语义：CFLAG 族，TARGET:343）
        era.set(`cflag:${target}:343`, 4);
      } else if (
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:343`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「荒谬……明明疼得冷汗直冒，身体却在期待下一针落下来……」`,
        );
        // CFLAG:TARGET:343  = 3（变量语义：CFLAG 族，TARGET:343）
        era.set(`cflag:${target}:343`, 3);
      } else if (era0(`cflag:${target}:343`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「用这种阴损的刑具折磨俘虏……你终究会付出代价。」`);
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
          `「剥夺视觉，强迫其余感官成倍放大么。精准的战术，我接受。」`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「既然是魔王大人的安排，蒙上眼睛也无妨。」`);
      } else {
        await era.printAndWait(`「不过是剥夺视觉而已。别以为这样就能动摇我的判断。」`);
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
        await era.printAndWait(`「唔……失去视觉后，皮肤的触觉放大得太离谱，全身都成了弱点。」`);
        // CFLAG:TARGET:344  = 9（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 9);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:344`) <= 7 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「皮肤紧绷得过分，连你抬手带起的微风都能清晰捕捉到。」`);
        // CFLAG:TARGET:344  = 8（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 8);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:344`) <= 6 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「蒙住我的眼睛，接下来打算从哪个死角下手。」`);
        // CFLAG:TARGET:344  = 7（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 7);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (era0(`cflag:${target}:344`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「不用藏了，魔王大人，光凭呼吸与气味我就知道你在身侧。别让我干等，动手吧。」`,
        );
        // CFLAG:TARGET:344  = 6（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:344`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「魔王大人，你在哪一侧。我已经放空防备了，随时可以开始。」`,
        );
        // CFLAG:TARGET:344  = 5（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:344`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「魔王大人……你还在附近么。出个声，让我确认你的位置。」`);
        // CFLAG:TARGET:344  = 4（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 4);
      } else if (
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:344`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……看不见下一次触碰会落在哪里，神经绷得太紧，反而更敏感了。」`);
        // CFLAG:TARGET:344  = 3（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 3);
      } else if (era0(`cflag:${target}:344`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「连正面交锋都不敢，只能靠蒙住对手双眼来占便宜么。」`);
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
      await era.printAndWait(`「这就摘下来了么。感官被放大的余韵，我还没体验够。」`);
      // CFLAG:380  = 3（变量语义：CFLAG 族，380）
      era.set(`cflag:${target}:380`, 3);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:380`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「光线刺眼了些……不过能重新看清魔王大人的脸，倒也不坏。」`);
      // CFLAG:380  = 2（变量语义：CFLAG 族，380）
      era.set(`cflag:${target}:380`, 2);
    } else if (era0(`cflag:${target}:380`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(`「区区蒙眼，不过是徒劳的小伎俩。」`);
      // CFLAG:380  = 1（变量语义：CFLAG 族，380）
      era.set(`cflag:${target}:380`, 1);
    }
    return 0;
  }

  if (era_flag.selectcom == 44 && era0(`tequip:${target}:44`)) {
    if (era0(`cflag:${target}:345`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「打算彻底锁死我的行动能力么。绑紧点，松垮的绳结可困不住我。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「既然魔王大人偏爱拘束，那就绑吧。我不会挣扎。」`,
        );
      } else {
        await era.printAndWait(
          `「用这种麻绳捆绑我……若非力量受制，我一秒就能挣断。」`,
        );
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
          `「行动彻底被剥夺，反而让血液全涌向小腹了……绳结勒得越死越亢奋，尽管按你的方式蹂躏我吧。」`,
        );
        // CFLAG:TARGET:345  = 9（变量语义：CFLAG 族，TARGET:345）
        era.set(`cflag:${target}:345`, 9);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:345`) <= 7 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「唔……被绳索彻底捆死、无处可逃的感觉，让小腹深处一阵阵发烫。」`,
        );
        // CFLAG:TARGET:345  = 8（变量语义：CFLAG 族，TARGET:345）
        era.set(`cflag:${target}:345`, 8);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:345`) <= 6 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「完全交出行动自由的束缚感……偶尔体验一次倒也不错。」`);
        // CFLAG:TARGET:345  = 7（变量语义：CFLAG 族，TARGET:345）
        era.set(`cflag:${target}:345`, 7);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (era0(`cflag:${target}:345`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「我已经是被魔王大人彻底驯服的私有物了。捆紧我，继续你的调教吧。」`,
        );
        // CFLAG:TARGET:345  = 6（变量语义：CFLAG 族，TARGET:345）
        era.set(`cflag:${target}:345`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:345`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……麻绳深深勒进肌肤的压迫感，反倒让我彻底沉溺下来了。」`);
        // CFLAG:TARGET:345  = 5（变量语义：CFLAG 族，TARGET:345）
        era.set(`cflag:${target}:345`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:345`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「就算不用绳索拘束，我也不会离开魔王大人半步。」`);
        // CFLAG:TARGET:345  = 4（变量语义：CFLAG 族，TARGET:345）
        era.set(`cflag:${target}:345`, 4);
      } else if (
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:345`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「唔……被捆成这副毫无尊严的模样，身体居然在发烫……真是失态。」`,
        );
        // CFLAG:TARGET:345  = 3（变量语义：CFLAG 族，TARGET:345）
        era.set(`cflag:${target}:345`, 3);
      } else if (era0(`cflag:${target}:345`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「少得意忘形。若不是力量被封印，这种绳索根本困不住我。」`);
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
      await era.printAndWait(`「解开了？继续绑着也无妨，绳结的勒痕反而能让头脑更清醒。」`);
      // CFLAG:385  = 2（变量语义：CFLAG 族，385）
      era.set(`cflag:${target}:385`, 2);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:385`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「魔王大人的缚法很精准。绳结一松，双腿反而站不稳了。」`);
      // CFLAG:385  = 2（变量语义：CFLAG 族，385）
      era.set(`cflag:${target}:385`, 2);
    } else if (era0(`cflag:${target}:385`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(`「解开了。靠这种绳索就想磨掉我的意志，未免太天真了。」`);
      // CFLAG:385  = 1（变量语义：CFLAG 族，385）
      era.set(`cflag:${target}:385`, 1);
    }
    return 0;
  }

  if (era_flag.selectcom == 45 && era0(`tequip:${target}:45`)) {
    if (era0(`cflag:${target}:346`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「堵住嘴？唾液控制不住……唔……唔唔……」`,
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「戴上这个就无法回话了……魔王大人，唔……唔……」`,
        );
      } else {
        await era.printAndWait(`「口塞？封住我的嘴就能让你安心了么……唔！」`);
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
          `「主动张嘴就行了吧。省得你费力……唔……唔唔。」`,
        );
        // CFLAG:TARGET:346  = 9（变量语义：CFLAG 族，TARGET:346）
        era.set(`cflag:${target}:346`, 9);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:346`) <= 7 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「还没扣紧，唾液腺就已经开始分泌了。条件反射真是麻烦……唔。」`);
        // CFLAG:TARGET:346  = 8（变量语义：CFLAG 族，TARGET:346）
        era.set(`cflag:${target}:346`, 8);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:346`) <= 6 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「扣带再收紧一格也没关系。反正接下来不用开口……唔……唔。」`,
        );
        // CFLAG:TARGET:346  = 7（变量语义：CFLAG 族，TARGET:346）
        era.set(`cflag:${target}:346`, 7);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (era0(`cflag:${target}:346`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「在扣上之前先说清楚。我属于魔王大人，这点无需再确认。」`,
        );
        await era.printAndWait(
          `「接下来无论怎么处置，我都不会反抗。动手吧……唔……唔。」`,
        );
        // CFLAG:TARGET:346  = 6（变量语义：CFLAG 族，TARGET:346）
        era.set(`cflag:${target}:346`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:346`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「被剥夺发声权竟然会感到安心。魔王大人，这副样子全是你的杰作……唔。」`,
        );
        // CFLAG:TARGET:346  = 5（变量语义：CFLAG 族，TARGET:346）
        era.set(`cflag:${target}:346`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:346`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「又要堵住嘴了。摘下来以后，魔王大人记得补偿我……唔……唔。」`,
        );
        // CFLAG:TARGET:346  = 4（变量语义：CFLAG 族，TARGET:346）
        era.set(`cflag:${target}:346`, 4);
      } else if (
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:346`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「真是讽刺。输给你的手段，还是输给这具身体的顺从，已经分不清了……唔。」`,
        );
        // CFLAG:TARGET:346  = 3（变量语义：CFLAG 族，TARGET:346）
        era.set(`cflag:${target}:346`, 3);
      } else if (era0(`cflag:${target}:346`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「别碰我的下巴……唔！咳……咯……唔唔！」`,
        );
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
      await era.printAndWait(`「咳……吞咽机能差点失控。再多戴几分钟，下颌就要脱臼了。」`);
      // CFLAG:386  = 3（变量语义：CFLAG 族，386）
      era.set(`cflag:${target}:386`, 3);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:386`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「嘴角全是涎水，真是不体面。魔王大人看够了没有。」`);
      // CFLAG:386  = 2（变量语义：CFLAG 族，386）
      era.set(`cflag:${target}:386`, 2);
    } else if (era0(`cflag:${target}:386`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(`「咳……下颌发僵。用这种低劣的刑具堵嘴，你也只剩这点本事了。」`);
      // CFLAG:386  = 1（变量语义：CFLAG 族，386）
      era.set(`cflag:${target}:386`, 1);
    }
    return 0;
  }

  if (era_flag.selectcom == 46 && era0(`tequip:${target}:46`)) {
    if (era0(`cflag:${target}:347`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「灌肠器……这种程度的折辱，确实超出常规预案了。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「魔王大人，这种器具未免太极端了。你当真要在这里用？」`);
      } else {
        await era.printAndWait(
          `「住手！用这种东西侮辱俘虏，你连最基本的底线都没有吗！」`,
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
          `${maybe_opener('breath', target, 0.15)}「冰凉的液体灌满肠壁了。腹压升得很快，接下来的展开你应该很期待吧。」`,
        );
        // CFLAG:347  = 7（变量语义：CFLAG 族，347）
        era.set(`cflag:${target}:347`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:347`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……肠胃在剧烈蠕动。这种胀满感，居然压过了羞耻。」`);
        // CFLAG:347  = 6（变量语义：CFLAG 族，347）
        era.set(`cflag:${target}:347`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:347`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「唔……很凉，也很胀。如果是魔王大人的命令，我会忍住不泄出来。」`,
        );
        // CFLAG:347  = 5（变量语义：CFLAG 族，347）
        era.set(`cflag:${target}:347`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:347`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「灌完了吗……魔王大人，你的手段还真是毫不留情。」`);
        // CFLAG:347  = 4（变量语义：CFLAG 族，347）
        era.set(`cflag:${target}:347`, 4);
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:347`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……腹内绞痛和快感混在一起了。再这样下去，理智会撑不住的。」`);
        // CFLAG:347  = 3（变量语义：CFLAG 族，347）
        era.set(`cflag:${target}:347`, 3);
      } else if (era0(`cflag:${target}:347`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「唔……好胀，喘不过气了……快把管子拔出去！」`);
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
        await era.printAndWait(`「魔王大人一言不发地盯着我看，是在盘算下一步的手段吗。」`);
      } else {
        await era.printAndWait(`「停手了？是在体力不支，还是在试探我的破绽。」`);
      }
      // CFLAG:356  = 1（变量语义：CFLAG 族，356）
      era.set(`cflag:${target}:356`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`palam:${target}:5`) >= PALAMLV[3] &&
        (era0(`cflag:${target}:356`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「魔王大人，别只是站在那里看。身体已经发热了，过来碰我。」`,
        );
        // CFLAG:356  = 4（变量语义：CFLAG 族，356）
        era.set(`cflag:${target}:356`, 4);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:356`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「魔王大人，沉默是什么意思。我刚才的表现，没能让你满意吗。」`,
        );
        // CFLAG:356  = 3（变量语义：CFLAG 族，356）
        era.set(`cflag:${target}:356`, 3);
      } else if (era0(`cflag:${target}:356`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「打算用沉默消耗我的耐心？省省吧，我比你更能等。」`);
        // CFLAG:356  = 2（变量语义：CFLAG 族，356）
        era.set(`cflag:${target}:356`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 56) {
    if (era0(`cflag:${target}:357`) == 0) {
      mark_first_played();
      if (era0(`tequip:${target}:53`)) {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「我是${target_name}，曾以讨伐魔王为职志。现在我已放弃旧有立场，沦为沉溺肉欲的俘虏。」`,
          );
          await era.printAndWait(
            `${target_name}面无表情地报出履历，腰肢却迎着水晶球缓慢摆动。`,
          );
          await era.printAndWait(
            `「镜头对准了么。记录我的堕落过程，倒也算一份详实的战果报告。」`,
          );
          await era.printAndWait(
            `「台词念完了。闲话到此为止，直接进入正题吧。」`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「我是${target_name}，曾经是讨伐军的一员。」`,
          );
          await era.printAndWait(
            `${target_name}压低声线，目光却不由自主地避开水晶球的光斑。`,
          );
          await era.printAndWait(
            `「在讨伐途中战败被俘，如今身心都已归属魔王大人。」`,
          );
          await era.printAndWait(
            `「……这份供词够详细了吧。魔王大人，可以关掉水晶球了。」`,
          );
        } else {
          await era.printAndWait(`「把那颗水晶球撤走。想留存影像来羞辱我，休想。」`);
        }
      } else {
        if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「挑动情欲时偏要停下来闲谈，魔王大人还真是擅长掌控局势。」`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「不必多问。能留在魔王大人身边，我早已接受这个结果。」`,
          );
        } else {
          await era.printAndWait(`「审讯的话免了。你想听什么，直接开口。」`);
        }
      }
      // CFLAG:357  = 1（变量语义：CFLAG 族，357）
      era.set(`cflag:${target}:357`, 1);
      return 0;
    } else {
      if (era0(`tequip:${target}:53`)) {
        if (
          era0(`talent:${target}:85`) == 1 &&
          (era0(`cflag:${target}:357`) <= 3 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(
            `「我是${target_name}，曾是讨伐魔王的战士。如今彻底臣服于魔王大人的调教。」`,
          );
          await era.printAndWait(
            `${target_name}神色平静地对着水晶球挺起腰身，毫不遮掩湿润的下身。`,
          );
          await era.printAndWait(
            `「若是有人看到这段影像，不妨看清楚败者的下场……唔，里面又开始收缩了。」`,
          );
          await era.printAndWait(
            `「记录足够清晰了。魔王大人，接下来请尽情使用我吧。」`,
          );
          // CFLAG:357  = 4（变量语义：CFLAG 族，357）
          era.set(`cflag:${target}:357`, 4);
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          (era0(`cflag:${target}:357`) <= 2 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(
            `「我是${target_name}。没能完成讨伐任务，是我技不如人。」`,
          );
          await era.printAndWait(
            `${target_name}直视着水晶球，唇角浮起极淡的弧度。`,
          );
          await era.printAndWait(
            `「但我并不后悔。魔王大人教会了我战场之外的另一种极致。」`,
          );
          await era.printAndWait(
            `「如今我奉命录下这段供词。看好了，这就是我现在的样子。」`,
          );
          // CFLAG:357  = 3（变量语义：CFLAG 族，357）
          era.set(`cflag:${target}:357`, 3);
        } else if (era0(`cflag:${target}:357`) <= 1 || era0('flag:7') == 2) {
          await era.printAndWait(`「我叫${target_name}……记住这个名字。这笔账，我迟早会讨回来。」`);
          // CFLAG:357  = 2（变量语义：CFLAG 族，357）
          era.set(`cflag:${target}:357`, 2);
        }
      } else {
        if (
          era0(`talent:${target}:85`) == 1 &&
          (era0(`cflag:${target}:357`) <= 3 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「问我上回重不重么……确实刚好压在承受极限上。下次不必手软，可以再重一点。」`,
          );
          // CFLAG:357  = 4（变量语义：CFLAG 族，357）
          era.set(`cflag:${target}:357`, 4);
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          (era0(`cflag:${target}:357`) <= 2 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(
            `「魔王大人，容我确认一件事。你对我，究竟抱有几分真心。」`,
          );
          await era.printAndWait(
            `${target_name}垂下眼帘，耳根泛红，声线却依然克制得近乎平稳。`,
          );
          // CFLAG:357  = 3（变量语义：CFLAG 族，357）
          era.set(`cflag:${target}:357`, 3);
        } else if (era0(`cflag:${target}:357`) <= 1 || era0('flag:7') == 2) {
          await era.printAndWait(`「既为阶下囚，任你处置便是。不必假惺惺地找我攀谈。」`);
          // CFLAG:357  = 2（变量语义：CFLAG 族，357）
          era.set(`cflag:${target}:357`, 2);
        }
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 80) {
    if (era0(`cflag:${target}:381`) == 0) {
      mark_first_played();
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          `「咳……咳……直接顶进咽喉深处。魔王大人下手还真是不留余地……唔！」`,
        );
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `「咳……慢一点。换气的空隙太短，会触发呕吐反射……唔！」`,
        );
      } else {
        await era.printAndWait(
          `「咳……唔！气管被堵死了……你想窒息审讯吗……咳！」`,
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
        await era.printAndWait(
          `「咳……唔……喉管已经适应这个深度了。再往里顶也撑得住……唔！」`,
        );
        // CFLAG:381  = 5（变量语义：CFLAG 族，381）
        era.set(`cflag:${target}:381`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:381`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「咳……唔……我已经学会控制呼吸了。魔王大人，直接顶到喉咙深处吧……唔！」`,
        );
        // CFLAG:381  = 4（变量语义：CFLAG 族，381）
        era.set(`cflag:${target}:381`, 4);
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:381`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「咳……唾液来不及下咽，差点呛进气管。换个角度会更顺畅……唔！」`,
        );
        // CFLAG:381  = 3（变量语义：CFLAG 族，381）
        era.set(`cflag:${target}:381`, 3);
      } else if (era0(`cflag:${target}:381`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          `「咳……放开！呼吸跟不上了……唔！咳……」`,
        );
        // CFLAG:381  = 2（变量语义：CFLAG 族，381）
        era.set(`cflag:${target}:381`, 2);
      }
      return 0;
    }
  }
}

/**
 * dog_kojo_4：兽奸 PLAY 的专用口上（头部检查 TEQUIP:89 岔入）。
 * 与主 COM_4 同构：SELECTCOM 0/1/5/6/9/21/27/30/31/34/37/43/56 各支 +
 * 牝犬（TALENT:136）分档。
 *
 * @param {(n: number) => number} [rand] RAND:N 随机源
 * @returns {Promise<number>} 0
 */
async function dog_kojo_4(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%

  if (era_flag.selectcom == 0) {
    if (era0(`cflag:${target}:301`) == 0) {
      if (era0(`mark:${target}:2`) >= 2) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「只是让它舔舐皮肤的话……还能忍受。」`);
      } else {
        await era.printAndWait(`「把那条畜生牵开！别让它的舌头碰我！」`);
      }
      // CFLAG:301  = 1（变量语义：CFLAG 族，301）
      era.set(`cflag:${target}:301`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (era0(`cflag:${target}:301`) <= 6 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「唔……倒刺刮过皮肤的触感很直接。继续舔，别停。」`,
        );
        // CFLAG:301  = 7（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:301`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「${dog_ref(target)}的舌头比预想中更有用。这种刺激，倒也不坏。」`);
        // CFLAG:301  = 6（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:301`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「魔王大人，靠一条狗可没法让我彻底满足。」`);
        // CFLAG:301  = 5（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:301`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……呼吸乱了。只是条畜生而已。」`);
        // CFLAG:301  = 4（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 4);
      } else if (
        era0(`mark:${target}:2`) == 2 &&
        (era0(`cflag:${target}:301`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「看够了吗。这种羞辱毫无意义。」`);
        // CFLAG:301  = 3（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 3);
      } else if (
        era0(`mark:${target}:2`) <= 1 &&
        (era0(`cflag:${target}:301`) <= 1 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「滚开！满嘴腥臭，别靠过来！」`);
        // CFLAG:301  = 2（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 1) {
    if (era0(`cflag:${target}:302`) == 0) {
      if (era0(`talent:${target}:0`) == 1) {
        await era.printAndWait(`「滚开！别让它碰那里！」`);
      } else {
        await era.printAndWait(`「住手！立刻把狗拉走！」`);
      }
      // CFLAG:302  = 1（变量语义：CFLAG 族，302）
      era.set(`cflag:${target}:302`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (era0(`cflag:${target}:302`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「唔……舌头舔得够深。乖，继续照顾那里，不要停。」`,
        );
        // CFLAG:302  = 6（变量语义：CFLAG 族，302）
        era.set(`cflag:${target}:302`, 6);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:302`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……被畜生舔舐阴核，身体竟然这么快就有反应了。」`);
        // CFLAG:302  = 5（变量语义：CFLAG 族，302）
        era.set(`cflag:${target}:302`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:302`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「魔王大人，它弄得太粗糙了……远不如你亲自来得舒服。」`,
        );
        // CFLAG:302  = 4（变量语义：CFLAG 族，302）
        era.set(`cflag:${target}:302`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:302`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……别出声，忍过去就行……」`);
        // CFLAG:302  = 3（变量语义：CFLAG 族，302）
        era.set(`cflag:${target}:302`, 3);
      } else if (era0(`cflag:${target}:302`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「放开！别让狗的嘴凑到那里！」`);
        // CFLAG:302  = 2（变量语义：CFLAG 族，302）
        era.set(`cflag:${target}:302`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 5) {
    if (era0(`cflag:${target}:306`) == 0) {
      if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「唔……连胸口也要交给狗来舔吗，魔王大人。」`);
      } else {
        await era.printAndWait(`「放肆！竟敢让畜生啃咬我的胸口！」`);
      }
      // CFLAG:TARGET:306  = 1（变量语义：CFLAG 族，TARGET:306）
      era.set(`cflag:${target}:306`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (era0(`cflag:${target}:306`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.print(`「乳头已经硬了。舔吧，不必客气。」`);
        await era.printAndWait(
          `${target_name}神色平静地按住狗的后颈，任由它反复舔舐胸口。`,
        );
        // CFLAG:306  = 6（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 6);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:306`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「粗糙的舌苔磨得乳尖发麻……继续，力道刚好。」`);
        // CFLAG:306  = 5（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:306`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「魔王大人，让畜生这么舔着，感觉实在太违和了。」`);
        // CFLAG:306  = 4（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 4);
      } else if (
        era0(`abl:${target}:1`) >= 3 &&
        (era0(`cflag:${target}:306`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……胸口发烫只是生理反射，我并没有动摇。」`);
        // CFLAG:306  = 3（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 3);
      } else if (era0(`cflag:${target}:306`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「竟然被这种畜生亵渎……简直荒谬。」`);
        // CFLAG:306  = 2（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 6) {
    if (era0(`cflag:${target}:307`) == 0 && game.train.初吻与自我口上) {
      if (era0(`talent:${target}:136`) == 1) {
        await era.printAndWait(`「初吻交给了一条狗。既然已成兽奴，这倒也合乎身份。」`);
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「初吻给了狗么。无所谓，反正那点执念早就不值一提了。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「……我本打算把初吻留给魔王大人的。」`);
      } else {
        await era.printAndWait(
          `「滚开！我的初吻……你竟敢用畜生来糟蹋我！」`,
        );
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      era.set(`cflag:${target}:307`, 1);
      return 0;
    } else if (era0(`cflag:${target}:307`) == 0) {
      if (era0(`talent:${target}:136`) == 1) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「初吻交给了一条狗。既然已成兽奴，这倒也合乎身份。」`);
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「初吻给了狗么。无所谓，反正那点执念早就不值一提了。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「……我本打算把初吻留给魔王大人的。」`);
      } else {
        await era.printAndWait(
          `「滚开！我的初吻……你竟敢用畜生来糟蹋我！」`,
        );
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      era.set(`cflag:${target}:307`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (era0(`cflag:${target}:307`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.print(`${target_name}冷静地迎合着野狗，舌尖与犬舌交缠在一起。`);
        await era.printAndWait(`「唔……浓重的兽腥味，现在闻起来竟然觉得很顺口。」`);
        // CFLAG:307  = 6（变量语义：CFLAG 族，307）
        era.set(`cflag:${target}:307`, 6);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:307`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「让我和狗接吻，魔王大人的恶趣味还真是登峰造极。」`,
        );
        // CFLAG:307  = 5（变量语义：CFLAG 族，307）
        era.set(`cflag:${target}:307`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:307`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「魔王大人，这条命令我当作没听见。换个要求吧。」`);
        // CFLAG:307  = 4（变量语义：CFLAG 族，307）
        era.set(`cflag:${target}:307`, 4);
      } else if (
        era0(`abl:${target}:10`) >= 2 &&
        (era0(`cflag:${target}:307`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……我知道了。只是碰一下嘴唇而已。」`);
        // CFLAG:307  = 3（变量语义：CFLAG 族，307）
        era.set(`cflag:${target}:307`, 3);
      } else if (era0(`cflag:${target}:307`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「恶臭难闻！把它的嘴移开！」`);
        // CFLAG:307  = 2（变量语义：CFLAG 族，307）
        era.set(`cflag:${target}:307`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 9) {
    if (era0(`cflag:${target}:310`) == 0) {
      if (era0(`talent:${target}:136`) == 1) {
        await era.printAndWait(`「连后穴也要交给它来清理了。过来吧，把舌头伸进去。」`);
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「唔……这种位置，居然连狗的舌头都能带来刺激。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「魔王大人，让狗舔那种地方，未免太失分寸了。」`);
      } else {
        await era.printAndWait(`「住手！别让那条畜生舔那里！」`);
      }
      // CFLAG:TARGET:310  = 1（变量语义：CFLAG 族，TARGET:310）
      era.set(`cflag:${target}:310`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (era0(`cflag:${target}:310`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.print(`${target_name}双手分开臀瓣，坦然迎受狗舌的舔舐。`);
        await era.printAndWait(`「唔……再深一点。后穴已经软开了。」`);
        // CFLAG:310  = 6（变量语义：CFLAG 族，310）
        era.set(`cflag:${target}:310`, 6);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:310`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「被狗这么舔着后穴，神经反应竟然这么清晰。」`);
        // CFLAG:310  = 5（变量语义：CFLAG 族，310）
        era.set(`cflag:${target}:310`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:310`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「魔王大人，把我逼到这种地步，你到底想确认什么。」`);
        // CFLAG:310  = 4（变量语义：CFLAG 族，310）
        era.set(`cflag:${target}:310`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:310`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……随你。反正反抗也没有意义。」`);
        // CFLAG:310  = 3（变量语义：CFLAG 族，310）
        era.set(`cflag:${target}:310`, 3);
      } else if (era0(`cflag:${target}:310`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「别碰那里！快把这畜生拉走！」`);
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
          await era.print(
            `${target_name}彻底褪去人类的矜持，俯身抬臀，冷静地等待野狗跨上。`,
          );
          await era.print(
            (target_is_male() ? `「我的第一次就交给你了。这具身体已是狗大人的专用器皿，直接进来吧。」` : `「我的处女就交给你了。这具身体已是狗大人的专用器皿，直接进来打种吧。」`),
          );
          await era.printAndWait(
            `${target_name}直白地宣告着，身体因交配的冲动而止不住发抖，涎水顺着嘴角滑落。`,
          );
        } else if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「第一次的交配对象是狗么。也好，省去了无谓的幻想。」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「……我的第一次，原本是打算留给魔王大人的。」`);
        } else {
          await era.printAndWait(`「放开我！滚开！绝不许让畜生碰我！」`);
        }
      } else {
        if (era0(`talent:${target}:136`) == 1) {
          await era.print(
            `${target_name}彻底褪去人类的矜持，俯身抬臀，主动迎向野狗。`,
          );
          await era.print(
            `「这具身体已是狗大人的专用交配穴。用力干进来，把种留在里面。」`,
          );
          await era.printAndWait(
            `${target_name}直白地宣告着，身体因交配的冲动而止不住发抖，涎水顺着嘴角滑落。`,
          );
        } else if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「和狗交配么……既然能带来快感，我也没理由拒绝。」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「魔王大人……你就这么不愿亲自碰我吗。」`);
        } else {
          await era.printAndWait(`「滚开！谁来杀了我……绝不许让畜生进来！」`);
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
          await era.print(`${target_name}伏地摆出犬姿，沉稳地承受着来自后方的冲撞。`);
          await era.print(
            `「正在和狗交配……我已不再是人，只是一条供它发泄的母狗。唔……顶到底了。」`,
          );
          await era.printAndWait(`两具躯体在兽欲中紧密交叠，理智已被彻底碾碎。`);
        } else if (rand_n(2) == 0) {
          await era.print(`${target_name}彻底放开克制，在野狗的抽插中发出低沉的喘息。`);
          await era.print(
            `「唔……力道够狠！别停，继续往深处撞！」`,
          );
          await era.printAndWait(
            `${target_name}已然舍弃了人类的尊严，彻底沦为发情的母兽。`,
          );
        } else {
          await era.print(`${target_name}主动抬高腰臀，调整角度迎合着野狗。`);
          await era.print(
            `「进来吧。这里已经是狗大人的专用肉穴了，把精液全部灌进来。」`,
          );
          await era.printAndWait(
            `那副沉溺交配的神态，早已看不出昔日冷峻战士的半点影子。`,
          );
        }
        // CFLAG:322  = 7（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:322`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「连与狗交配的经验也积累下来了。身体的适应力还真是可怕。」`);
        // CFLAG:322  = 6（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:322`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「既然是魔王大人的命令……哪怕对象是狗，我也照做。」`);
        // CFLAG:322  = 5（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (era0(`cflag:${target}:322`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「荒谬……我竟然真的在和一条狗交配，而且身体还在配合。」`);
        // CFLAG:322  = 4（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:322`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「唔……连这种屈辱都必须吞下去吗……」`);
        // CFLAG:322  = 3（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 3);
      } else if (era0(`cflag:${target}:322`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「住手！让畜生做这种事，你简直丧心病狂！」`);

        // CFLAG:322  = 2（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 27) {
    if (era0(`cflag:${target}:328`) == 0) {
      if (era0(`talent:${target}:136`) == 1) {
        await era.print(
          `${target_name}彻底褪去矜持，伏低身子分开臀瓣，引诱野狗凑近。`,
        );
        await era.printAndWait(`「后面的穴已经准备好了。别客气，直接顶进来吧。」`);
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「让狗从后面进入么……倒是个新鲜的测试。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「魔王大人，连后穴也要交给狗来用吗。」`);
      } else {
        await era.printAndWait(`「你疯了吗……让狗从后面进来，绝不可能！」`);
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
          await era.print(`${target_name}的后穴在野狗的冲撞下逐渐软化，彻底失守。`);
          await era.print(`「唔……狗大人的性器把后穴撑得满满的，肠壁一直在痉挛。」`);
          await era.printAndWait(
            `沦落至此，${target_name}早已断绝了回头的可能。`,
          );
        } else {
          await era.print(`${target_name}冷静地扒开自己的臀瓣，将后穴完全暴露在野狗面前。`);
          await era.print(`「狗大人，既然喜欢这里，就尽情使用我这下贱的后穴吧。」`);
          await era.printAndWait(
            `向野狗低头献媚的${target_name}，此刻已彻底沦为畜生以下的玩物。`,
          );
        }
        // CFLAG:328  = 7（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:328`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「被狗撑开后穴的异物感，意外地让人上瘾。」`);
        // CFLAG:328  = 6（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:328`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「若是魔王大人亲自进来，我还能承受得更好。」`);
        // CFLAG:328  = 5（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:328`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「魔王大人，做到这个份上，究竟是出于什么目的。」`);
        // CFLAG:328  = 4（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 4);
      } else if (
        era0(`abl:${target}:3`) >= 3 &&
        (era0(`cflag:${target}:328`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「后穴竟然在迎合一条狗……理智彻底失效了。」`);
        // CFLAG:328  = 3（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 3);
      } else if (era0(`cflag:${target}:328`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「你这疯子！立刻停手！」`);
        // CFLAG:328  = 2（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 30) {
    if (era0(`cflag:${target}:331`) == 0) {
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「构造和人类截然不同。这就是犬类的生殖器么。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「唔……刚一握住，它就已经充血胀大了。」`);
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「掌心全是狗的腥气……既然是命令，尽快解决吧。」`);
      } else {
        await era.printAndWait(`「恶心透顶……别逼我碰这种脏东西！」`);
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
          await era.printAndWait(`「很舒服吧。掌心里的脉动越来越快了。」`);
        } else {
          await era.printAndWait(
            `「兽腥味越来越浓了。来吧，直接射在我手上。」`,
          );
        }
        // CFLAG:331  = 7（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:331`) <= 5 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「低吠声越来越急促了。畜生的反应倒是很直白。」`);
        } else {
          await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「有反应了么。果然在这件事上，狗和人类也没什么区别。」`);
        }
        // CFLAG:331  = 6（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:331`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「这股野兽的腥气，比预想中更有冲击力。」`);
        } else {
          await era.printAndWait(`「真是蛮横的尺寸……握在手里沉甸甸的。」`);
        }
        // CFLAG:331  = 5（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:331`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「脉动加快了。看来这个手法正合它意。」`);
        // CFLAG:331  = 4（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 4);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:331`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「对象是狗的话，应该很快就能让它射出来。」`);
        // CFLAG:331  = 3（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 3);
      } else if (era0(`cflag:${target}:331`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「满手腥臭……这种脏东西，多碰一秒都让人作呕。」`);
        // CFLAG:331  = 2（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 31) {
    if (era0(`cflag:${target}:332`) == 0) {
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「原来如此，犬类的气味和温度是这种感觉。比想象中还要浓烈。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          `「我并不想含这种东西。但如果这是魔王大人的癖好，我照办。」`,
        );
      } else if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「知道了。只是用嘴侍奉而已，速战速决。」`);
      } else {
        await era.printAndWait(
          `「休想！别把畜生的脏东西往我嘴里塞！」`,
        );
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
        await era.print(
          `「唔……滑腻又滚烫……狗大人的性器，把口腔塞满了……」`,
        );
        await era.printAndWait(
          `${target_name}呼吸急促，抛下一切理智，专注地吸啜着野狗的阴茎。`,
        );
        // CFLAG:332  = 7（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:332`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「哪怕对象是狗，单凭口技我也一样能让它缴械。」`);
        // CFLAG:332  = 6（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 6);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:332`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「腥气很重。不过，倒也不是无法忍受。」`);
        // CFLAG:332  = 5（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:332`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「既然是魔王大人的命令，无论对象是人是兽，我都会彻底服侍到底。」`,
        );
        // CFLAG:332  = 4（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 4);
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:332`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(
          `「明白了……偶尔侍奉人类以外的对象，也算份内之事。」`,
        );
        // CFLAG:332  = 3（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 3);
      } else if (era0(`cflag:${target}:332`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「呕……臭死了！把这畜生从我面前挪开！」`);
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
          await era.printAndWait(`「……第一次。……我自己放进去。」`);
        } else if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「……第一次是狗啊。……那就这样。」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「……本来想留给你的。……算了。」`);
        } else {
          await era.printAndWait(`「……不要。……我不做这种事。」`);
        }
      } else {
        if (era0(`talent:${target}:136`) == 1) {
          await era.printAndWait(`「……我来动。……你看着就好。」`);
        } else if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「……狗也可以。……我已经不在意了。」`);
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「……你的命令。……那就这样。」`);
        } else {
          await era.printAndWait(`「……我拒绝。……随你处置。」`);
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
          await era.printAndWait(`「……松开手。……我自己来动。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「……这个角度。……我记住了。」`);
        } else {
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「……手放着别动。……我自己找。」`);
        }
        // CFLAG:335  = 7（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 7);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:335`) <= 5 || era0('flag:7') == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「……和狗。……也不是不行。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「……腰自己在动。……算了。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「……比人好用。……就这个。」`);
        } else {
          await era.printAndWait(`「……不用催。……我知道怎么弄。」`);
        }
        // CFLAG:335  = 6（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:335`) <= 4 || era0('flag:7') == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.print(`「……湿了。……是狗弄的。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「……如果是你想要的。……那就行。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「……我骑得不好。……别一直看。」`);
        } else {
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「……你看着的话，我会乱。」`);
        }
        // CFLAG:335  = 5（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 5);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        era0(`abl:${target}:2`) >= 3 &&
        (era0(`cflag:${target}:335`) <= 3 || era0('flag:7') == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「……里面在动。……和我无关。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「……是身体自己。……不是我要的。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「……别说话。……就这样。」`);
        } else {
          await era.printAndWait(`「……比上次快。……真难看。」`);
        }
        // CFLAG:335  = 4（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 4);
      } else if (
        era0(`mark:${target}:2`) == 3 &&
        (era0(`cflag:${target}:335`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.print(`「……随你。」`);
        await era.printAndWait(`「……我自己会坐上去。」`);
        // CFLAG:335  = 3（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 3);
      } else if (era0(`cflag:${target}:335`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「……不要。……把狗牵走。」`);
        // CFLAG:335  = 2（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 37) {
    if (era0(`cflag:${target}:338`) == 0) {
      if (era0(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「……真会差遣人。……好吧。」`);
      } else {
        await era.printAndWait(`「……不要。……那里绝对不行。」`);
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
        await era.printAndWait(`「……交给我。……狗大人趴着就好。」`);
        // CFLAG:338  = 6（变量语义：CFLAG 族，338）
        era.set(`cflag:${target}:338`, 6);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:338`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……臭。……不过，还行。」`);
        // CFLAG:338  = 5（变量语义：CFLAG 族，338）
        era.set(`cflag:${target}:338`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:16`) >= 5 &&
        (era0(`cflag:${target}:338`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.print(`「……做就是了。……为了魔王大人。」`);
        // CFLAG:338  = 4（变量语义：CFLAG 族，338）
        era.set(`cflag:${target}:338`, 4);
      } else if (
        era0(`abl:${target}:16`) >= 3 &&
        (era0(`cflag:${target}:338`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……知道了。……我做。」`);
        // CFLAG:338  = 3（变量语义：CFLAG 族，338）
        era.set(`cflag:${target}:338`, 3);
      } else if (era0(`cflag:${target}:338`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「……不做。……别碰我。」`);
        // CFLAG:338  = 2（变量语义：CFLAG 族，338）
        era.set(`cflag:${target}:338`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 43 && era0(`tequip:${target}:43`)) {
    if (era0(`cflag:${target}:344`) == 0) {
      if (era0(`talent:${target}:136`) == 1) {
        await era.printAndWait(`「……黑了。……狗的声音，听得到。」`);
      } else if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「……看不见。……随便吧。」`);
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「……看不见。……你在的吧。」`);
      } else {
        await era.printAndWait(`「……做什么。……放开。」`);
      }
      // CFLAG:TARGET:344  = 1（变量语义：CFLAG 族，TARGET:344）
      era.set(`cflag:${target}:344`, 1);
      return 0;
    } else {
      if (
        era0(`talent:${target}:136`) == 1 &&
        (era0(`cflag:${target}:344`) <= 9 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……不用看也知道。……狗大人在这里。」`);
        // CFLAG:TARGET:344  = 10（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 10);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (era0(`cflag:${target}:344`) <= 8 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……闻得到。……谁在，我都知道。」`);
        // CFLAG:TARGET:344  = 9（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 9);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:344`) <= 7 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……看不见的时候。……反而更清楚。」`);
        // CFLAG:TARGET:344  = 8（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 8);
      } else if (
        era0(`talent:${target}:76`) == 1 &&
        (era0(`cflag:${target}:344`) <= 6 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……黑一点。……也不错。」`);
        // CFLAG:TARGET:344  = 7（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 7);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 5 &&
        (era0(`cflag:${target}:344`) <= 5 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……看不见的话。……就当是你。」`);
        // CFLAG:TARGET:344  = 6（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 6);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:344`) <= 4 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……手。……牵一下。」`);
        // CFLAG:TARGET:344  = 5（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 5);
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (era0(`cflag:${target}:344`) <= 3 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……你在附近吧。……我知道。」`);
        // CFLAG:TARGET:344  = 4（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 4);
      } else if (
        era0(`abl:${target}:21`) >= 3 &&
        (era0(`cflag:${target}:344`) <= 2 || era0('flag:7') == 2)
      ) {
        await era.printAndWait(`「……黑暗里。……身体自己更清楚。」`);
        // CFLAG:TARGET:344  = 3（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 3);
      } else if (era0(`cflag:${target}:344`) <= 1 || era0('flag:7') == 2) {
        await era.printAndWait(`「……摘掉。……不然我不动。」`);
        // CFLAG:TARGET:344  = 2（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 2);
      }
      return 0;
    }
  } else if (era_flag.selectcom == 43 && era0(`tequip:${target}:43`) == 0) {
    if (
      era0(`talent:${target}:136`) == 1 &&
      (era0(`cflag:${target}:380`) < 3 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「……看见了。……狗大人在等我。」`);
      // CFLAG:380  = 4（变量语义：CFLAG 族，380）
      era.set(`cflag:${target}:380`, 4);
    } else if (
      era0(`talent:${target}:76`) == 1 &&
      (era0(`cflag:${target}:380`) < 3 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`「……亮回来了。……继续吧。」`);
      // CFLAG:380  = 3（变量语义：CFLAG 族，380）
      era.set(`cflag:${target}:380`, 3);
    } else if (
      era0(`talent:${target}:85`) == 1 &&
      (era0(`cflag:${target}:380`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「……终于看得见你了。」`);
      // CFLAG:380  = 2（变量语义：CFLAG 族，380）
      era.set(`cflag:${target}:380`, 2);
    } else if (era0(`cflag:${target}:380`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(`「……终于。……看得见了。」`);
      // CFLAG:380  = 1（变量语义：CFLAG 族，380）
      era.set(`cflag:${target}:380`, 1);
    }
    return 0;
  }

  if (era_flag.selectcom == 56) {
    if (era0(`cflag:${target}:357`) == 0) {
      if (era0(`tequip:${target}:53`)) {
        if (era0(`talent:${target}:136`) == 1) {
          await era.printAndWait(
            `「我是${target_name}，曾是讨伐军的一员。如今我已弃剑归顺，成为魔王大人豢养的牝犬。」`,
          );
          await era.printAndWait(
            `${target_name}神色平静地对着水晶球陈述，双臂却顺从地环住身旁的野狗。`,
          );
          await era.printAndWait(
            `「自那以后，我奉命与狗大人反复交配，彻底体会到了身为家畜的快感。」`,
          );
          await era.printAndWait(
            `「开场白结束了。接下来，就在镜头前记录我们交配的全过程吧。」`,
          );
        } else if (era0(`talent:${target}:76`) == 1) {
          await era.printAndWait(
            `「我是${target_name}，曾以讨伐魔王为己任。现在我已是魔王大人的肉奴。」`,
          );
          await era.printAndWait(
            `${target_name}语气平淡地报出名号，腰臀却迎着水晶球缓慢摆动。`,
          );
          await era.printAndWait(
            `「奉命与狗交配也是日常课题之一。看到这段影像的人，尽可随意鄙夷。」`,
          );
          await era.printAndWait(
            `「说明完毕。可以开始拍摄交配环节了。」`,
          );
        } else if (era0(`talent:${target}:85`) == 1) {
          await era.printAndWait(
            `「我是${target_name}，昔日的讨伐者。如今已彻底沦为魔王大人的奴隶。」`,
          );
          await era.printAndWait(
            `${target_name}面色沉静地对着水晶球分开双腿，毫不抗拒。`,
          );
          await era.printAndWait(
            `「只要是魔王大人的命令，即便是与狗交配我也会执行。看清楚我现在的样子吧。」`,
          );
          await era.printAndWait(
            `「……台词已经念完。接下来请按流程开始吧。」`,
          );
        } else {
          await era.printAndWait(
            `「任何看到这段影像的人，记住这里发生了什么。若我没能活着出去，替我讨回这笔血债！」`,
          );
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
          await era.printAndWait(
            `「我是${target_name}。上一卷记录的影像，各位还满意吗。」`,
          );
          await era.printAndWait(
            `${target_name}对着水晶球说完，自然地将身旁的野狗揽入怀中。`,
          );
          await era.printAndWait(
            `「本次依旧奉主人之命与狗大人交配。沦为家畜后的日子，倒比想象中干脆。」`,
          );
          await era.printAndWait(
            `「废话不多说。镜头对准了，现在就开始交配吧。」`,
          );
          // CFLAG:357  = 5（变量语义：CFLAG 族，357）
          era.set(`cflag:${target}:357`, 5);
        } else if (
          era0(`talent:${target}:76`) == 1 &&
          (era0(`cflag:${target}:357`) <= 3 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(
            `「我是${target_name}。上一部兽奸影像的反馈如何。」`,
          );
          await era.printAndWait(
            `${target_name}目光冷静地注视水晶球，腰胯顺从地扭动起来。`,
          );
          await era.printAndWait(
            `「今天同样奉命与狗交配。若觉得下贱，尽管盯着看便是。」`,
          );
          await era.printAndWait(
            `「例行宣告到此为止。开始吧。」`,
          );
          // CFLAG:357  = 4（变量语义：CFLAG 族，357）
          era.set(`cflag:${target}:357`, 4);
        } else if (
          era0(`talent:${target}:85`) == 1 &&
          (era0(`cflag:${target}:357`) <= 2 || era0('flag:7') == 2)
        ) {
          await era.printAndWait(
            `「我是${target_name}。上一次的交配记录，已经足够清晰了吧。」`,
          );
          await era.printAndWait(
            `${target_name}迎着水晶球分开双腿，神情克制而顺从。`,
          );
          await era.printAndWait(
            `「这一次依旧遵从魔王大人的指示与狗交配。不必替我惋惜。」`,
          );
          await era.printAndWait(
            `「准备就绪了。可以开始拍摄了。」`,
          );
          // CFLAG:357  = 3（变量语义：CFLAG 族，357）
          era.set(`cflag:${target}:357`, 3);
        } else if (era0(`cflag:${target}:357`) <= 1 || era0('flag:7') == 2) {
          await era.printAndWait(`「……没有人来。……就这样吧。」`);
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
 * kojo_message_palamcng_4：参数变动触发的口上（FLAG:7 > 0 才达）。
 * 检查：口塞、失神、死斗场。P = PALAM:n + UP:n 的
 * 局部在每支内计算。
 *
 * 两条加厚路都走了（操作者 2026-10-17 拍板：A 打底、B 补层次）：
 *   A「同处多变体」—— 每处 `printAndWait` 是「变体池 + 随机挑一条」（`rand_n`），
 *     不是整段全播 ⇒ 同一条参数首次突破，几次调教下来不会一字不差。
 *   B「LV3 补层」—— if 链末尾追加 4 个与 Lv2 **同形状**的块，阈值换 `PALAMLV[3]`
 *     （3000），「首次」槽 CFLAG:251-254。
 * 覆盖的轴仍是原来那 9 块（润滑 3 / 欲情 5 / 耻情 8 / 恐怖 10 首超 Lv2、
 * nowex 0-3 首次绝顶、处女丧失），**没有新增 palam 轴**。
 *
 * LV3 的两条约束（都由 `_c_smoke_palam.cjs` 钉住）：
 *   ① `lv2_seen` 是**函数入口的只读快照** ⇒ 同一轮里 Lv2 刚亮时不会连报 Lv3；
 *   ② 槽位 251-254：取号前现扫全库（`_c_free_slots.cjs`），231-250 已被同批
 *      其它份的 Lv3 补层占走，259-260 留白。
 *
 * @param {(n: number) => number} [rand] 随机源（分发族已按 `[rand]` 注入；
 *   缺省回落 `Math.random`，与 `kojo_message_com_4` 同款）
 */
async function kojo_message_palamcng_4(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  // LV3 补层用的只读快照：Lv2 是否**在本轮之前**就已置位。
  // 取在入口 ⇒ 同一轮里刚把 Lv2 置位时，Lv3 那一块不会跟着一起响（防「同轮连报」）。
  const lv2_seen = {
    润滑: era0(`cflag:${target}:221`) == 1,
    欲情: era0(`cflag:${target}:222`) == 1,
    耻情: era0(`cflag:${target}:223`) == 1,
    恐怖: era0(`cflag:${target}:224`) == 1,
  };

  if (era0(`tequip:${target}:45`)) {
    return 0;
  }

  if (game.train.失神) {
    return 0;
  }

  if (era0(`tequip:${target}:55`)) {
    return 0;
  }

  // 赋值 P = PALAM:3 + UP:3
  let P = (era0(`palam:${target}:3`) || 0) + (era0(`delta:${target}:3`) || 0); // PALAM:3 + UP:3
  if (P > PALAMLV[2] && era0(`cflag:${target}:221`) == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      if (era_flag.selectcom == 50) {
        // 同处多变体：动作/反应同一拍，措辞每次随机（只挑一条）
        await era.printAndWait(
          [
            `「黏腻的润滑液裹满了大腿内侧。既然抹匀了，就靠过来吧，魔王大人。」`,
            `「底下已经彻底湿透了。魔王大人，检查一下够不够顺滑。」`,
            `「倒得这么多……魔王大人，你的手一碰上来，里面就开始抽动了。」`,
            `「已经滑得毫无阻力了。魔王大人，现在随时可以进来。」`,
          ][rand_n(4)],
        );
        await era.printAndWait(
          [
            `「特意向我涂润滑液，是为了减轻撕裂痛么。魔王大人，这份考量我领情了。」`,
            `「没想到魔王大人还顾及这点分寸。连这种细节都照料到了。」`,
            `「涂得这么充分，反而把焦躁勾起来了。魔王大人，别再拖延了。」`,
          ][rand_n(3)],
        );
      } else {
        await era.printAndWait(
          [
            `「魔王大人，你自己看吧。还没用润滑液，爱液就已经溢出来了。」`,
            `「光是看着魔王大人，下身就湿成这样。理智已经压不住身体了。」`,
            `「指尖刚一触碰就滑得一塌糊涂。这具身体，还真是对你毫无抵抗力。」`,
            `「全湿透了，魔王大人。这样的生理反应，符合你的预期吗。」`,
          ][rand_n(4)],
        );
      }
    } else {
      if (era_flag.selectcom == 50) {
        await era.printAndWait(
          [
            `「润滑液？黏糊糊的，徒增恶寒。」`,
            `「冰凉又粘腻……往身上涂这种东西，真是低劣的手段。」`,
            `「弄得满腿都是，滑得让人站不稳。别白费力气了。」`,
            `「连这种辅助药剂都用上了么。真是毫无体面可言。」`,
          ][rand_n(4)],
        );
        await era.printAndWait(
          [
            `「是不想让我疼得晕过去么。算你还有点基本分寸。」`,
            `「……姑且领你这点情。但也仅此而已，别妄想我会顺从。」`,
            `「倒是细致。不过，别以为这点小恩小惠就能瓦解我的意志。」`,
            `「……唔。这笔账我记下了，仅此一次。」`,
          ][rand_n(4)],
        );
      } else {
        await era.printAndWait(
          [
            `「怎么可能……仅仅是这种刺激，下身竟然湿成这样。一定是哪里出错了。」`,
            `「唔……体液分泌完全不受控。大脑明明在排斥，身体却在配合。」`,
            `「别盯着看！这种不受控制的生理反应，绝不代表我屈服了。」`,
            `「住手……那里一被触碰就涌出液体。我绝不允许身体背叛意志。」`,
          ][rand_n(4)],
        );
      }
    }
    // CFLAG:TARGET:221  = 1（变量语义：CFLAG 族，TARGET:221）
    era.set(`cflag:${target}:221`, 1);
  }

  // 赋值 P = PALAM:5 + UP:5
  P = (era0(`palam:${target}:5`) || 0) + (era0(`delta:${target}:5`) || 0); // PALAM:5 + UP:5
  if (P > PALAMLV[2] && era0(`cflag:${target}:222`) == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      if (era_flag.selectcom == 51) {
        await era.printAndWait(
          [
            `「视野开始晃动了。药效起得很快，身体发烫得厉害。」`,
            `「浑身燥热得压不住了……魔王大人，过来抱紧我。」`,
            `「眼前的光斑在打转，思考变迟钝了。可这股躁动，却异常清晰。」`,
            `「理智正在被药性融化。魔王大人，别让我一个人撑着。」`,
          ][rand_n(4)],
        );
      } else {
        await era.printAndWait(
          [
            `「魔王大人，我早已是你的人了。既然如此，就彻底占有我吧。」`,
            `「心跳和呼吸都失衡了。魔王大人，胸口发闷，快碰我。」`,
            `「已经到了忍耐的临界点。魔王大人，不要再让我等了。」`,
            `「仅仅是想着你，身体就热得发颤。我的自制力，在你面前已经失效了。」`,
          ][rand_n(4)],
        );
      }
    } else {
      if (era_flag.selectcom == 51) {
        await era.printAndWait(
          [
            `「卑鄙……竟然动用媚药这种下作手段。」`,
            `「可恶……心率骤升，体温失控。靠药物强行撬开身体，这就是你的本事么。」`,
            `「用这种歪门邪道算计俘虏，我绝不会饶你。」`,
            `「不对……这股燥热不正常。你下了药……可恶！」`,
          ][rand_n(4)],
        );
      } else {
        await era.printAndWait(
          [
            `「荒谬……在这种屈辱的境地下，我竟然产生了快感？」`,
            `「唔……小腹深处一直在发烫。神经信号完全乱套了。」`,
            `「别靠过来……身体在发软，我必须立刻夺回控制权。」`,
            `「我根本没有动情。只是体温升高而已，别自作多情。」`,
          ][rand_n(4)],
        );
      }
    }
    // CFLAG:222  = 1（变量语义：CFLAG 族，222）
    era.set(`cflag:${target}:222`, 1);
  }

  // 赋值 P = PALAM:8 + UP:8
  P = (era0(`palam:${target}:8`) || 0) + (era0(`delta:${target}:8`) || 0); // PALAM:8 + UP:8
  if (P > PALAMLV[2] && era0(`cflag:${target}:223`) == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        [
          `「魔王大人，故意让我摆出这种姿态，你很得意吗。」`,
          `「被你这么直白地审视，连耳根都烧起来了。」`,
          `「这副毫无防备的模样全被魔王大人看在眼里……真是彻底没了退路。」`,
          `「确实耻辱。可偏偏是被你看着，心底竟然生出几分隐秘的满足。」`,
        ][rand_n(4)],
      );
    } else {
      await era.printAndWait(
        [
          `「闭嘴……这种屈辱的姿态，我绝不承认。」`,
          `「别看！把目光移开，少拿这种眼神打量我！」`,
          `「竟会在你面前露出这副狼狈相……真是奇耻大辱。」`,
          `「看够了没有。转过脸去，别逼我彻底失态。」`,
        ][rand_n(4)],
      );
    }
    // CFLAG:223  = 1（变量语义：CFLAG 族，223）
    era.set(`cflag:${target}:223`, 1);
  }

  // 赋值 P = PALAM:10 + UP:10
  P = (era0(`palam:${target}:10`) || 0) + (era0(`delta:${target}:10`) || 0); // PALAM:10 + UP:10
  if (P > PALAMLV[2] && era0(`cflag:${target}:224`) == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        [
          `「魔王大人……你刚才那股压迫感，确实让人脊背发凉。」`,
          `「被魔王大人那样盯着，连呼吸都本能地停滞了。」`,
          `「刚才那一下，心脏几乎漏跳了一拍。魔王大人，别用那种眼神试探我。」`,
          `「我没在求饶。只是身体比脑子先一步察觉到了危险。」`,
        ][rand_n(4)],
      );
    } else {
      await era.printAndWait(
        [
          `「唔……这股杀气……我终于明白你为何能坐上魔王之位了。」`,
          `「那种眼神……只要稍有差池，真的会被直接抹杀。」`,
          `「别过来！双腿竟然在发软……本能正在发出警报。」`,
          `「你这家伙根本不是人类……我的手竟然不受控制地在抖。」`,
        ][rand_n(4)],
      );
    }
    // CFLAG:224  = 1（变量语义：CFLAG 族，224）
    era.set(`cflag:${target}:224`, 1);
  }

  if (era0(`nowex:${target}:0`) > 0 && era0(`cflag:${target}:225`) == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        [
          `「魔王大人……临界点到了。允许我高潮吗……唔，去了！」`,
          `「唔……阴核的刺激过载了。魔王大人，请准许我释放……唔！${heart(1)}」`,
          `「压不住了……单靠这里就被推上了顶峰。魔王大人，彻底交给你了。」`,
          `「要去了……可以吗。……多谢魔王大人准许，唔！${heart(1)}」`,
        ][rand_n(4)],
      );
    } else {
      await era.printAndWait(
        [
          `「不对……有什么东西在体内炸开了！压不住了……唔！」`,
          `「这是什么感觉……神经彻底过载了，停不下来……唔！」`,
          `「住手！我绝不能在这里高潮……身体不听使唤了……唔！」`,
          `「唔！腰自己弓起来了……理智要断了……唔！」`,
        ][rand_n(4)],
      );
    }
    // CFLAG:225  = 1（变量语义：CFLAG 族，225）
    era.set(`cflag:${target}:225`, 1);
  }

  if (era0(`nowex:${target}:1`) > 0 && era0(`cflag:${target}:226`) == 0) {
    if (era0(`talent:${target}:76`) == 1) {
      await era.printAndWait(
        [
          `「唔！阴道深处彻底痉挛了……这种快感，一旦尝过就再也戒不掉了。」`,
          `「里面在剧烈收缩！脑海一片空白，快感直接贯穿了脊椎。」`,
          `「腔壁彻底失控了……这种彻底崩溃的滋味，我还想再来一次。${heart(1)}」`,
          `「撑不住了……深处被彻底击穿，高潮涌上来了！」`,
        ][rand_n(4)],
      );
    } else if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        [
          `「唔！最深处被直接顶开了……意识要散了……唔！」`,
          `「魔王大人……里面被抵到了极点。我要去了……接住我！」`,
          `「太深了……这具身体已经彻底记住你的形状了……唔！${heart(1)}」`,
          `「里面麻得失去知觉了……魔王大人，我去了！」`,
        ][rand_n(4)],
      );
    } else {
      await era.printAndWait(
        [
          `「住手！别顶那里……身体撑不住了……唔！」`,
          `「不行！再撞那个位置的话，我就要彻底失守了……唔！」`,
          `「停下！我绝不承认这种高潮……意识在发白……唔！」`,
          `「荒谬……我竟然被强行推上了高潮……身体彻底背叛我了！」`,
        ][rand_n(4)],
      );
    }
    // CFLAG:TARGET:226  = 1（变量语义：CFLAG 族，TARGET:226）
    era.set(`cflag:${target}:226`, 1);
  }

  if (era0(`nowex:${target}:2`) > 0 && era0(`cflag:${target}:227`) == 0) {
    if (era0(`talent:${target}:76`) == 1) {
      await era.printAndWait(
        [
          `「唔！第一次靠后穴达到高潮……肠壁的痉挛竟如此强烈。」`,
          `「后穴彻底高潮了。原来排泄器官也能开发到这种地步。」`,
          `「后面被彻底开发开了……这种违背常理的快感，我记住了。${heart(1)}」`,
          `「肠壁在剧烈抽搐……后穴的快感竟然丝毫不逊于前面。」`,
        ][rand_n(4)],
      );
    } else if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        [
          `「难以置信……我的后穴，竟然真的被改造成了性器官。」`,
          `「魔王大人……连后穴都被你调教成这样，高潮根本停不下来。」`,
          `「不对……明明是后面，怎么会涌出这么强烈的快感……魔王大人！」`,
          `「后穴自己绞紧了……我在你面前，彻底失去了最后的体面。」`,
        ][rand_n(4)],
      );
    } else {
      await era.printAndWait(
        [
          `「错了！那里根本不是用来承受这种事的地方！停下……唔！」`,
          `「别碰后面！怎么可能从那里高潮……绝不！」`,
          `「住手！立刻拔出去！我绝不能在这种地方失态……唔！」`,
          `「唔……这种地方竟然产生了快感……给我停下！」`,
        ][rand_n(4)],
      );
    }
    // CFLAG:227  = 1（变量语义：CFLAG 族，227）
    era.set(`cflag:${target}:227`, 1);
  }

  if (era0(`nowex:${target}:3`) > 0 && era0(`cflag:${target}:228`) == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        [
          `「胸口传来的快感直冲大脑……魔王大人，我要去了。」`,
          `「唔！仅凭胸部的刺激就到顶峰了……魔王大人，力道再重一点。」`,
          `「连胸口都被你开发得如此敏感。这具身体，已经完全按你的意志在运转了。」`,
          `「乳尖被捏住就彻底崩了……魔王大人，我去了！${heart(1)}」`,
        ][rand_n(4)],
      );
    } else {
      await era.printAndWait(
        [
          `「唔！只是揉捏胸口而已……怎么会引发高潮……！」`,
          `「荒谬！单凭胸部的刺激就让身体失控……我不接受！」`,
          `「骗人的吧……这种地方怎么可能高潮……唔！」`,
          `「松手！别再捏乳尖了……理智压不住了……唔！」`,
        ][rand_n(4)],
      );
    }
    // CFLAG:TARGET:228  = 1（变量语义：CFLAG 族，TARGET:228）
    era.set(`cflag:${target}:228`, 1);
  }

  // 赋值 A = UP:11 + UP:12
  const A =
    (era0(`delta:${target}:11`) || 0) + (era0(`delta:${target}:12`) || 0);
  if (era0('tflag:3') == 1 && era0(`cflag:${target}:229`) == 0) {
    if (era0('tflag:20') == 1) {
      if (
        era0(`talent:${target}:76`) == 1 &&
        (A < 500 || era0('tflag:150') == 1)
      ) {
        await era.printAndWait(
          [
            `「撕裂痛比预估的更锐利。不过，从此我也算真正跨过这道门槛了。」`,
            `「唔……原来破瓜是这种痛感。别担心，这点疼痛我完全扛得住。」`,
            `「看清楚了吗。旧的身份已经彻底死去，现在我是真正的女人了。」`,
          ][rand_n(3)],
        );
      } else if (
        era0(`talent:${target}:85`) == 1 &&
        (A < 500 || era0('tflag:150') == 1)
      ) {
        await era.printAndWait(
          [
            `「终于交给你了，魔王大人。很痛……动作能不能稍微放缓一点。」`,
            `「唔……疼痛很清晰，但交给魔王大人，我并无悔意。」`,
            `「落红流出来了。魔王大人，从这一刻起，我彻底归你所有。」`,
          ][rand_n(3)],
        );
      } else {
        await era.printAndWait(
          [
            `「这就是……被夺走纯洁的痛感么。」`,
            `「原来如此……撕裂的感觉很真实。我已经记下这笔账了。」`,
            `「……很痛。但既然已经发生，多说无益。」`,
          ][rand_n(3)],
        );
      }
    } else {
      if (era0(`talent:${target}:76`) == 1) {
        await era.printAndWait(
          [
            `「终于破开了。从此往后，再无任何顾忌。」`,
            `「唔……痛得够呛。既然枷锁已经碎了，接下来尽管放手来吧。」`,
            `「虽然痛得发白，但从今天起，这具身体再也没有退路了。」`,
          ][rand_n(3)],
        );
      } else if (era0(`talent:${target}:85`) == 1) {
        await era.printAndWait(
          [
            `「……我的第一次，原本是打算留给魔王大人的。」`,
            `「怎么会落到这种地步……我本该把初夜献给魔王大人的。」`,
            `「落红流出来了……夺走我第一次的竟然不是你，真是不甘心。」`,
          ][rand_n(3)],
        );
      } else {
        await era.printAndWait(
          [
            `「这就是……纯洁被碾碎的感觉么。」`,
            `「……好痛。连最后的底线也被撕开了。」`,
            `「……唔。看来，我是彻底回不去了。」`,
          ][rand_n(3)],
        );
      }
    }
    // CFLAG:TARGET:229  = 1（变量语义：CFLAG 族，TARGET:229）
    era.set(`cflag:${target}:229`, 1);
  }

  // ══════════ LV3 补层（首次越过 PALAMLV[3] ＝ 3000）══════════
  //
  // 与上面 4 个 Lv2 块**同形状**，只换阈值与「首次」槽：
  //   CFLAG 251 润滑Lv3 / 252 欲情Lv3 / 253 耻情Lv3 / 254 恐怖Lv3。
  // 取号依据（`_c_free_slots.cjs` 现扫）：231-238 归 K9/K10、239-250 归 K12/K14
  // 的 Lv3 补层 ⇒ K4 用 251-254，259-260 留白。
  // `lv2_seen` 是入口快照：同一轮里 Lv2 刚亮时不会连报 Lv3。
  P = (era0(`palam:${target}:3`) || 0) + (era0(`delta:${target}:3`) || 0); // PALAM:3 + UP:3
  if (P > PALAMLV[3] && lv2_seen.润滑 && era0(`cflag:${target}:251`) == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        `「已经彻底湿透，连腿根都在往下滴水。魔王大人，我的身体已经停不下来了。」`,
      );
    } else {
      await era.printAndWait(
        `「分泌量完全失控了……连重心都稳不住，这具身体究竟怎么回事。」`,
      );
    }
    // CFLAG:TARGET:251  = 1（变量语义：CFLAG 族，TARGET:251）
    era.set(`cflag:${target}:251`, 1);
  }

  P = (era0(`palam:${target}:5`) || 0) + (era0(`delta:${target}:5`) || 0); // PALAM:5 + UP:5
  if (P > PALAMLV[3] && lv2_seen.欲情 && era0(`cflag:${target}:252`) == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        `「体温已经烧过头了，魔王大人。光是站着，小腹就在发紧。」`,
      );
    } else {
      await era.printAndWait(
        `「不对……这股燥热已经盖过了理智。我绝不承认自己在渴求这种事。」`,
      );
    }
    // CFLAG:TARGET:252  = 1（变量语义：CFLAG 族，TARGET:252）
    era.set(`cflag:${target}:252`, 1);
  }

  P = (era0(`palam:${target}:8`) || 0) + (era0(`delta:${target}:8`) || 0); // PALAM:8 + UP:8
  if (P > PALAMLV[3] && lv2_seen.耻情 && era0(`cflag:${target}:253`) == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        `「羞耻感已经麻木，反倒转化成了快感。魔王大人，我算是彻底没救了。」`,
      );
    } else {
      await era.printAndWait(
        `「够了……连维持体面的力气都被抽空了。这种狼狈相，真是彻底败了。」`,
      );
    }
    // CFLAG:TARGET:253  = 1（变量语义：CFLAG 族，TARGET:253）
    era.set(`cflag:${target}:253`, 1);
  }

  P = (era0(`palam:${target}:10`) || 0) + (era0(`delta:${target}:10`) || 0); // PALAM:10 + UP:10
  if (P > PALAMLV[3] && lv2_seen.恐怖 && era0(`cflag:${target}:254`) == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        `「魔王大人，本能在疯狂催我逃跑，可我的双腿却一步也不愿挪开。」`,
      );
    } else {
      await era.printAndWait(
        `「我承认……我怕了。别再用那种看待死物的眼神盯着我了。」`,
      );
    }
    // CFLAG:TARGET:254  = 1（变量语义：CFLAG 族，TARGET:254）
    era.set(`cflag:${target}:254`, 1);
  }
}

/**
 * kojo_message_markcng_4：刻印变动触发的口上。
 * 检查：口塞。TFLAG:22-24 与 21 为 3 时各支发声一次（CFLAG:297-300）。
 */
async function kojo_message_markcng_4() {
  const target = era_flag.target;

  if (era0(`tequip:${target}:45`)) {
    return 0;
  }

  if (era0('tflag:22') == 3 && era0(`cflag:${target}:297`) == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(`「这种程度的痛觉已经超过常规阈值……原来如此，这就是你刻下印记的手段。」`);
    } else {
      await era.printAndWait(`「痛觉回路过载了……判断失误。我暂时听从你的指示，停手吧。」`);
    }
    // CFLAG:297  = 1（变量语义：CFLAG 族，297）
    era.set(`cflag:${target}:297`, 1);
  }

  if (era0('tflag:23') == 3 && era0(`cflag:${target}:298`) == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        `「神经反馈彻底失控了……魔王大人，你的手法精准得令人发指……我记住了。」`,
      );
    } else {
      await era.printAndWait(`「快感信号压过了理智判断……不可思议，身体竟然先一步做出了反应。」`);
    }
    // CFLAG:298  = 1（变量语义：CFLAG 族，298）
    era.set(`cflag:${target}:298`, 1);
  }

  if (era0('tflag:24') == 3 && era0(`cflag:${target}:299`) == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(
        `「胜负已分。从现在起我听凭魔王大人差遣，无需再多费手段。」`,
      );
    } else {
      await era.printAndWait(`「算力与体力都已见底……我认输，按你说的做就是了。」`);
    }
    // CFLAG:299  = 1（变量语义：CFLAG 族，299）
    era.set(`cflag:${target}:299`, 1);
  }

  if (era0('tflag:21') == 3 && era0(`cflag:${target}:300`) == 0) {
    if (era0(`talent:${target}:85`) == 1) {
      await era.printAndWait(`「魔王大人……这一步你越界了。别以为我会毫无底线地配合。」`);
    } else {
      await era.printAndWait(
        `「你这家伙，越界了。从现在起，别指望我会再退让半步。」`,
      );
    }
    // CFLAG:300  = 1（变量语义：CFLAG 族，300）
    era.set(`cflag:${target}:300`, 1);
  }
}

/**
 * self_kojo_k4：调教后事件口上（TFLAG:13 分派）。
 * 1 自慰 / 2 百合 / 3 朝口交 / 4 调教后性交 / 5 夜袭 / 6 卖却 / 11 妊娠发觉 /
 * 12 生产 / 13 育儿室 / 14 亲离 / 999 死亡 / 998 寿命；末行 TFLAG:13 = 0。
 * 卖却分支的 PRINTFORMW 模板未填写（空串），保持空输出不补写。
 *
 * == 加厚层（操作者 2026-10-17 拍板：A 打底、B 补层次） ==
 *
 * A「同处多变体」：每一处输出都是「变体池 + 随机挑一条」（`rand_n`，
 *   随机源由 `SELF_KOJO_K4` 分发族以 `args: [rand, q]` 注入；缺省回落
 *   `Math.random`，与 `kojo_message_palamcng_4` 同款）。原有的每一条台词
 *   **永远留在池内第 1 位**，措辞不改；同一条台词第二次演到不会一字不差。
 *
 * B「补未覆盖的状态」：k5 的 self_kojo 覆盖、本份原先没有的状态，按
 *   **同形状**补在各自 if 链的尾部（妊娠/出产两支是补在兜底 `else` 之前，
 *   兜底仍兜底；其余是链后独立块，不改既有分档顺序）。首次槽一律新开号，
 *   全部落在 **583-595** - 取号走统一派号表
 *   `_codex_audit/incomplete/_slot-registry.cjs --free`（净空段 583-595 共 13 个，
 *   已排除保留集/动态区间/已登记层的 `SLOT` 与字面 `cflag:`）：
 *     583 尻穴狂（TALENT:77）自慰后      584 处女（TALENT:0）自慰后
 *     585 自慰妄想对象 = 助手（q===1）    586 自慰妄想对象 = 野狗（q===2）
 *     587 快乐刻印变动 == 3 的百合        588 屈服刻印（MARK:2）== 3 的百合
 *     589 处女 朝口交                     590 牝犬（TALENT:136）朝口交
 *     591 处女 初夜                       592 初次夜袭（MARK:2 <= 1）
 *     593 男人（TALENT:122）卖却           594 牝犬 育儿室
 *     595 崩坏（TALENT:9）亲离
 *   既有槽 261-274 的置位语义**一处未动**（值、阈值、判定顺序都不碰）。
 *
 * @param {(n: number) => number} [rand] RAND:N 的随机源（分发族注入）
 * @param {number} [q] 自慰妄想对象（0 主人 / 1 助手 / 2 野狗）
 */
async function self_kojo_k4(rand, q) {
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));

  if (game.train.初吻与自我口上 == 1) {
    if (
      era0(`talent:${target}:76`) &&
      (era0(`cflag:${target}:261`) < 4 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        [
          `「啊……我是多么下流的女人啊……这么……这么自慰……根本停不下来……」`,
          `「魔王大人离开得太早了……体内残留的躁动还没消退，手指完全停不下来。」`,
          `「既然四下无人，就自己把这股余热处理掉吧……效率优先。」`,
          `「下腹还残留着魔王大人的气味……光是嗅到，心率就开始异常上升了。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「唔……呼吸乱了……频率降不下来……」`,
          `「小声点……小声点啊……走廊上会听见的……」`,
          `「哈啊……呼……不行了……腰，腰自己在动……」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「刚才那只手……要是现在还留在这里的话……」`,
          `「魔王大人的手指……比我的……要粗得多啊……」`,
          `「明天还会继续那种调教吗……光是推演过程，体温就已经升高了。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……好。……今天就到这里。」`,
          `「擦干净……不就没人知道了么。」`,
          `「……真难看。……可是，真舒服。」`,
        ][rand_n(3)],
      );
      // CFLAG:261  = 4（变量语义：CFLAG 族，261）
      era.set(`cflag:${target}:261`, 4);
    } else if (
      era0(`talent:${target}:85`) &&
      (era0(`cflag:${target}:261`) < 3 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        [
          `「魔王大人……光是念出这个名字，神经末梢就在发烫……唔！」`,
          `「魔王大人……我在这里……我，一个人在这里啊……」`,
          `「唔……呼……魔王大人，那只手好像还留在我腰上……」`,
          `「明明才刚分开，理智却一直在回放刚才的触感……魔王大人，你到底对我做了什么。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「……魔王大人。……魔王大人。」`,
          `「叫几声，也还是没有人应。……我知道的。」`,
          `「哼……像这样独自发泄，简直像个失去控制的新兵。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `${target_name}把被子抱在怀里，慢慢地磨着膝盖。`,
          `她的手指在褥子上抓了一下，又抓了一下。`,
          `房间里只有她自己的呼吸声，一声比一声乱。`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「今天的手段确实过火……但客观来说，我并不排斥。」`,
          `「我是，从什么时候起，变得会期待这件事的……」`,
          `「不……不是变了。只是，知道了而已。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「该休息了。明天还要面对你，必须保存体力。」`,
          `「……晚安。……虽然，没有人听。」`,
          `「把被子……拉上来一点吧。……唔，晚安。」`,
        ][rand_n(3)],
      );
      // CFLAG:261  = 3（变量语义：CFLAG 族，261）
      era.set(`cflag:${target}:261`, 3);
    } else if (
      era0(`abl:${target}:31`) >= 3 &&
      (era0(`cflag:${target}:261`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        [
          `「停不下来……生理反射已经压过意志了，真是麻烦。」`,
          `「又来了……刚才那一下的余震还留在腰际……唔！」`,
          `「一躺下就进入这种状态……我的身体，什么时候变得这么容易被触发了。」`,
          `「不行……才碰了一下就……啊！……啊！」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「唔……那个敏感点，一碰就发麻……」`,
          `「慢一点……不，频率太低反而更折磨人……我在分析什么蠢话。」`,
          `「呼……呼……停，停一下……再这样下去……唔！」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她翻了个身，脸压进枕头，肩头一颤一颤。`,
          `被单被她夹在两腿之间，早就湿了一片。`,
          `${target_name}仰着头，喉咙里漏出压不住的气音。`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……哈。……哈啊。……过去了。」`,
          `「手上一股味道……算了，不洗了。」`,
          `「……这种事，跟谁都不能说。……谁也不会问。」`,
        ][rand_n(3)],
      );
      // CFLAG:261  = 2（变量语义：CFLAG 族，261）
      era.set(`cflag:${target}:261`, 2);
    } else if (era0(`cflag:${target}:261`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(
        [
          `「唔……呃……快感峰值要到了……！」`,
          `「不……不行……就算是我，也会……呃……啊！」`,
          `「已经够了……明明已经达到阈值，为什么手还是不肯停下。」`,
          `「可恶……我这身子，什么时候肯听我的话了……」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「这不是我的意思。……只是身体自己……」`,
          `「被调教成那样……会变成这样，也是没办法的。」`,
          `「我不是荡妇。……不是。……至少，昨天还不是。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她把手抽出来，看了很久，又慢慢放了回去。`,
          `${target_name}把头扭向墙那边，牙关咬得紧紧的。`,
          `屋里一片漆黑。她一个人躺了很久，才敢再动一下。`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……魔王大人那种人。……那种人……」`,
          `「恨他就好了。恨他，就不用想别的了。」`,
          `「……恨不起来。这才是最糟的。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「睡。……明天还有仗要打。」`,
          `「再不睡，天就要亮了……呵。」`,
          `「……这种事，做一次和做十次，有区别吗。」`,
        ][rand_n(3)],
      );
      // CFLAG:261  = 1（变量语义：CFLAG 族，261）
      era.set(`cflag:${target}:261`, 1);
    }

    // - 追加（B 类）：尻穴狂（TALENT:77）的自慰后 / 首次槽 CFLAG:583 -
    if (
      era0(`talent:${target}:77`) &&
      (era0(`cflag:${target}:583`) < 1 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        [
          `「后面……后面也想被碰……唔，不行，那里是……」`,
          `「手指滑到后穴去了……不是有意为之，纯属肌肉记忆……唔。」`,
          `「菊穴，痒起来了……被调教之后，一直是这样……」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她的腰抬了起来，手指绕到身后，动作熟得让她自己都愣住。`,
          `${target_name}把脸压在枕上，从鼻子里漏出细细的哼声。`,
          `被单上留下了一道水痕，从身前一直拖到身后。`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「这里……被弄开过以后，就回不去了……」`,
          `「奇怪……明明是那种部位，神经敏感度居然提到了这种地步。」`,
          `「还会想要……我，真的完了……」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……明天，还想被碰那里。」`,
          `「不……不行，这种话，说不出口……」`,
          `「……唔。……就这样睡吧。」`,
        ][rand_n(3)],
      );
      // CFLAG:583  = 1（变量语义：CFLAG 族，583 / 尻穴狂自慰后首见）
      era.set(`cflag:${target}:583`, 1);
    }

    // - 追加（B 类）：还是处女（TALENT:0）的自慰后 / 首次槽 CFLAG:584 -
    if (
      era0(`talent:${target}:0`) == 1 &&
      (era0(`cflag:${target}:584`) < 1 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        [
          `「只是外面……只是外面的话……嗯……应该没关系吧……」`,
          `「不行，不能弄破……我还，我还留着……」`,
          `「只是摸几下而已……只要不进去……」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她并紧腿，手指只敢在最外面绕，绕到手腕发酸。`,
          `${target_name}一直盯着裙摆，像是在确认它会不会自己散开。`,
          `她把膝盖并起来，又忍不住一点一点松开。`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……这样，也算不上是女人吧。……算什么啊。」`,
          `「留着的这层东西，到底是为谁留的。」`,
          `「……不管了。……今晚，就到外面为止。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……只要不破，就还是干净的。」`,
          `「这样想着，也过了好几年了。」`,
          `「……唔。……睡吧。」`,
        ][rand_n(3)],
      );
      // CFLAG:584  = 1（变量语义：CFLAG 族，584 / 处女自慰后首见）
      era.set(`cflag:${target}:584`, 1);
    }

    // - 追加（B 类）：自慰妄想对象（q）- k5 按下 q 分派，本份原先没有 -
    if (q === 1 && (era0(`cflag:${target}:585`) < 1 || era0('flag:7') == 2)) {
      await era.printAndWait(
        [
          `「……刚才，是助手的脸。……为什么是助手。」`,
          `「不想的。……可一想起来，就更快了……唔。」`,
          `「唔……她的喘息声离耳朵太近了……干扰判断。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她用力闭上眼，想把那张脸赶出去，却越赶越清楚。`,
          `${target_name}低声骂了一句，手却一点没慢下来。`,
          `她把脸埋进枕头的褶子里，肩膀一下一下地耸。`,
        ][rand_n(3)],
      );
      // CFLAG:585  = 1（变量语义：CFLAG 族，585 / 妄想对象=助手首见）
      era.set(`cflag:${target}:585`, 1);
    } else if (
      q === 2 &&
      (era0(`cflag:${target}:586`) < 1 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        [
          `「狗……我在想狗……我到底堕落成什么样了……」`,
          `「被那样弄过一次之后……就再也忘不掉了……呜。」`,
          `「皮毛的摩擦和体温……贴在皮肤上，反应停不下来……」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她的呼吸变粗，腰跟着某种看不见的节拍动起来。`,
          `${target_name}咬住自己的手臂，把呜咽吞了回去。`,
          `手指陷进去的时候，她整个人都弓了起来。`,
        ][rand_n(3)],
      );
      // CFLAG:586  = 1（变量语义：CFLAG 族，586 / 妄想对象=野狗首见）
      era.set(`cflag:${target}:586`, 1);
    }
  }

  if (game.train.初吻与自我口上 == 2) {
    if (
      era0(`talent:${target}:76`) &&
      (era0(`cflag:${target}:262`) < 5 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        [
          `「女人的身体果然敏锐……唔，再粗暴一点也无妨，直接来吧。」`,
          `「女人的体香和体温……唔，还不够，阈值还没到顶。」`,
          `「哼……被这样纠缠着，差点连自己的立场都忘了。」`,
          `「再来一次……既然已经开了头，就不必半途而废。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「刚才那位……叫什么名字来着。」`,
          `「名字不重要。……手，很重要。」`,
          `「唔……大腿内侧，现在还烫着……」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `${target_name}把枕头夹在两腿间，慢慢地蹭。`,
          `她翻了个身，指尖在被单上划着，像在描谁的身体。`,
          `夜色里，她轻轻吐出一口气，那口气带着笑。`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……睡吧。……明天再找个女人。」`,
          `「说得这么熟练……我果然是完了。」`,
          `「呵……晚安。」`,
        ][rand_n(3)],
      );
      // CFLAG:262  = 5（变量语义：CFLAG 族，262）
      era.set(`cflag:${target}:262`, 5);
    } else if (
      era0(`talent:${target}:85`) &&
      (era0(`cflag:${target}:262`) < 4 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        [
          `「女人的身体确实顺手……哼，再用力抱紧一点也行。」`,
          `「哼……被她抱着的时候，脑子里浮现的竟然是魔王大人。」`,
          `「明明触碰我的是女人的手，为什么神经会误判成魔王大人。」`,
          `「唔……要是被魔王大人知道这副模样，恐怕会被他记上一笔。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「女人也好，男人也好……我现在，连自己都分不清了。」`,
          `「不，分得清。……只是谁来都行，这才是最糟的。」`,
          `「……好想被人抱着啊。谁都可以。……不，不行。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她把脸埋进枕头，肩膀轻轻地抖了两下。`,
          `${target_name}伸出手，在空中停了一会儿，又收回来。`,
          `屋里安静得能听见心跳。`,
        ][rand_n(3)],
      );
      // CFLAG:262  = 4（变量语义：CFLAG 族，262）
      era.set(`cflag:${target}:262`, 4);
    } else if (
      era0(`abl:${target}:33`) >= 3 &&
      (era0(`cflag:${target}:262`) < 3 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        [
          `「没有百合的话……我可能活不下去了……」`,
          `「……明天，还能见到她吗。……见不到的话。」`,
          `「哼……我这算什么，简直像染上了戒不掉的习惯。」`,
          `「不行……没人触碰的话，这股燥热根本压不下去。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「女人的，软软的……唔，一想起就……」`,
          `「我的身体大概已经彻底改写了……可这种失控的快感，确实不坏。」`,
          `「……再来。……下一次，我要主动。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `${target_name}在黑暗里把手指凑到鼻尖，闻了一下。`,
          `她翻来覆去，被单被绞成一团。`,
          `窗外的风响了一声，她抖了一下，随即笑出声。`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……算了。……想也没用。」`,
          `「睡。……梦里大概还会梦到。」`,
          `「……真没出息。」`,
        ][rand_n(3)],
      );
      // CFLAG:262  = 3（变量语义：CFLAG 族，262）
      era.set(`cflag:${target}:262`, 3);
    } else if (
      era0(`abl:${target}:22`) >= 3 &&
      (era0(`cflag:${target}:262`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        [
          `「对象明明是女人……可快感强度完全不输平时。」`,
          `「女人的……手指……怎么会，比男人的还……」`,
          `「我只是被摸了几下而已……唔，就这样了。」`,
          `「……不排斥。一点都不排斥，这才是真正危险的信号。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「我原本，是喜欢男人的。……原本。」`,
          `「现在说这种话，也没人会信了吧。」`,
          `「……算了。舒服就是舒服。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她把手放在小腹上，慢慢按了一下，又拿开。`,
          `${target_name}盯着天花板，眼神有点散。`,
          `被子滑到腰上，她也没有去拉。`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……忘了。……就当是做梦。」`,
          `「明天碰面时，该用什么表情面对她才不算失态。」`,
          `「……真麻烦。」`,
        ][rand_n(3)],
      );
      // CFLAG:262  = 2（变量语义：CFLAG 族，262）
      era.set(`cflag:${target}:262`, 2);
    } else if (era0(`cflag:${target}:262`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(
        [
          `「我居然……对……女人……」`,
          `「不……不对……我，我对女人……不可能……」`,
          `「呜……刚才那样，到底算什么啊……」`,
          `「……别想了。……想下去就完了。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「那女人的手，为什么那么熟练……」`,
          `「是她先动的手。……对，是她先。」`,
          `「……我在找什么借口啊。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她坐起来，把衣服一件一件穿回去，扣子扣错了两次。`,
          `${target_name}走到门口，又停住，没有回头。`,
          `灯灭了很久，她还睁着眼。`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……这种事，一次就够了。」`,
          `「不会再有第二次。……不会。」`,
          `「……可恶。」`,
        ][rand_n(3)],
      );
      // CFLAG:262  = 1（变量语义：CFLAG 族，262）
      era.set(`cflag:${target}:262`, 1);
    }

    // - 追加（B 类）：快乐刻印变动 == 3（身体先认）/ 首次槽 CFLAG:587 -
    if (
      game.system.快乐刻印变动 == 3 &&
      (era0(`cflag:${target}:587`) < 1 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        [
          `「身体先动了……明明心里还在抗拒，身体却……」`,
          `「不要……别这样……我，我还没有答应啊……」`,
          `「唔……为什么，为什么会自己迎上去……」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她的腰在对方的手指下自己抬起来，抬得她满脸通红。`,
          `${target_name}一边摇头，一边把腿分得更开。`,
          `「不是的……不是我想的……是身体，身体它……」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「刻印……是刻印的关系。……不是我自己。」`,
          `「这样想着，就能好受一点。……真的。」`,
          `「……这种借口，连我自己都骗不过。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……这种事，会记在身体里的。」`,
          `「记在身体里，就改不掉了。」`,
          `「……我知道的。」`,
        ][rand_n(3)],
      );
      // CFLAG:587  = 1（变量语义：CFLAG 族，587 / 快乐刻印变动==3 首见）
      era.set(`cflag:${target}:587`, 1);
    }

    // - 追加（B 类）：屈服刻印（MARK:2）== 3 的百合 / 首次槽 CFLAG:588 -
    if (
      era0(`mark:${target}:2`) == 3 &&
      era0(`talent:${target}:76`) != 1 &&
      (era0(`cflag:${target}:588`) < 1 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        [
          `「身子先认了……这种事，居然真的会发生。」`,
          `「我明明还不认的。……可是这里，已经……」`,
          `「……别得意。……只是身体而已。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她把指尖含在嘴里，目光移向房间的暗处。`,
          `${target_name}慢慢屈起一条腿，另一条还留在原处。`,
          `屋里只有布料摩擦的细响。`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……说谎说得越来越顺了。」`,
          `「认了吧。……反正也没人听。」`,
          `「……唔。……认了。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……名字，叫不出口。」`,
          `「叫出口的话，就什么都不剩了。」`,
          `「……唔。……随你怎么想。」`,
        ][rand_n(3)],
      );
      // CFLAG:588  = 1（变量语义：CFLAG 族，588 / 屈服刻印Lv3 百合首见）
      era.set(`cflag:${target}:588`, 1);
    }
  }

  if (game.train.初吻与自我口上 == 3) {
    if (
      era0(`talent:${target}:76`) == 1 &&
      (era0(`cflag:${target}:263`) < 3 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        [
          `「唔……吸力再加大一点……吞进去了……」`,
          `「唔……咽下去了……喉咙里全是浓稠的触感……」`,
          `「吸……吸……好浓……一大早就这么浓……」`,
          `「唔……连鼻尖都抵上去了，气息完全躲不开。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「果然，早晨的精液浓度是最高的。」`,
          `「昨晚积攒的分量，看来全都在这里了。」`,
          `「一滴都不会浪费……唔，已经全部咽下。」`,
          `「早晨的份，也要我收下吗？……当然要。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `${target_name}伸出舌头，把嘴里滴落的精液舔干净了。`,
          `${target_name}跪在床边，用手背擦了擦嘴角，又低下头去。`,
          `她抬眼看了看还没醒的主人，动作放轻了一些。`,
          `${target_name}含着不肯松口，喉咙动了一下。`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「……早上好。……今天也要，好好干活。」`,
          `「头发……乱了。……算了。」`,
          `「唔……口腔里残留的气味，看来不到正午是散不掉了。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她站起来，膝盖有点软，扶着床沿才站稳。`,
          `${target_name}最后看了一眼那东西，才推开门出去。`,
          `门外的光很亮，她眯了眯眼睛。`,
        ][rand_n(3)],
      );
      // CFLAG:263  = 3（变量语义：CFLAG 族，263）
      era.set(`cflag:${target}:263`, 3);
    } else if (
      era0(`talent:${target}:85`) &&
      (era0(`cflag:${target}:263`) < 3 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        [
          `「醒了？时机刚好。」`,
          `「醒了？天已经大亮了。」`,
          `「睡得真沉……既然如此，就由我来叫醒你吧。」`,
          `「早安，魔王大人。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `${target_name}甜甜地笑着，用心地侍奉着你的阴茎。`,
          `${target_name}把脸贴在主人的腰侧，慢慢地磨。`,
          `她把头发拨到耳后，低下头去，动作很轻。`,
          `${target_name}眯着眼笑，嘴唇贴着那东西说话。`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「早上的生理反应很直接。魔王大人，今天也由我先替你处理掉吧。」`,
          `「昨晚辛苦了，所以今早由我来负责唤醒。」`,
          `「你看，已经硬成这样了……明明才刚天亮。」`,
          `「昨晚一直在复盘你的手段……所以天一亮我就过来了。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `${target_name}这么说着，柔情无限地看着你。突然，往你阴茎上亲了一口。`,
          `${target_name}亲了一下，又亲了一下，笑着退开半步。`,
          `她仰起脸，眼睛亮亮的，等你夸她。`,
          `${target_name}把额头抵在你的手背上，蹭了蹭。`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「……那我，先去了。……晚上见。」`,
          `「哼……看来今天一整天，嘴里都会留着刚才的味道。」`,
          `「被子我叠好了。……那，我走了。」`,
        ][rand_n(3)],
      );
      // CFLAG:263  = 3（变量语义：CFLAG 族，263）
      era.set(`cflag:${target}:263`, 3);
    } else if (
      era0(`abl:${target}:16`) >= 5 &&
      (era0(`cflag:${target}:263`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        [
          `「魔王大人，日上三竿了，该起床了。」`,
          `「魔王大人，该起身了，时间已经不早。」`,
          `「再不醒来，我就自己开始动作了。」`,
          `「唔……我等很久了……」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「……早上，会很想要……这算是习惯了吧……」`,
          `「都说早晨的男人最硬……原来是真的……」`,
          `「唔……含在嘴里的时候，腰就软了……」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她跪坐了很久，膝盖都麻了，也没有起来。`,
          `${target_name}把散下来的头发拨开，重新低下头。`,
          `窗外传来早市的声音，她像没听见。`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……好了。……这样就行了吧。」`,
          `「喉咙……有点疼。……不碍事。」`,
          `「……下次，我会更快一点的。」`,
        ][rand_n(3)],
      );
      // CFLAG:263  = 2（变量语义：CFLAG 族，263）
      era.set(`cflag:${target}:263`, 2);
    } else if (era0(`cflag:${target}:263`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(
        [
          `「早安。」`,
          `「……早。……我自己来就行。」`,
          `「唔……别乱动……咬到了怎么办……」`,
          `「早上了。……快点结束吧。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「这种时候……他连眼睛都不睁。」`,
          `「我就这么……一个人在这里忙。」`,
          `「……算了。本来就是我要做的。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她抬眼看了看那张还在睡的脸，又低下去。`,
          `${target_name}的动作很熟练，熟练得让她自己都皱眉。`,
          `房间里只有吞咽的声音。`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……完了。……那我走了。」`,
          `「嘴里全是这股气味……真是令人不快。」`,
          `「……下次，不会再这么早了。」`,
        ][rand_n(3)],
      );
      // CFLAG:263  = 1（变量语义：CFLAG 族，263）
      era.set(`cflag:${target}:263`, 1);
    }

    // - 追加（B 类）：处女（TALENT:0）的朝口交 / 首次槽 CFLAG:589 -
    if (
      era0(`talent:${target}:0`) == 1 &&
      (era0(`cflag:${target}:589`) < 1 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        [
          `「第一次……是早上……我记住了。」`,
          `「呜……我，我做这种事……真的好吗……」`,
          `「不许笑……我，我只是在学……」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她闭上眼睛，睫毛一直在抖。`,
          `${target_name}鼓着腮，脸颊红到耳根。`,
          `做完之后，她咳了两声，又急忙用手捂住嘴。`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……这样，算是侍奉了吧。」`,
          `「我什么都不会。……可是，我可以学。」`,
          `「……明天，还会来。」`,
        ][rand_n(3)],
      );
      // CFLAG:589  = 1（变量语义：CFLAG 族，589 / 处女朝口交首见）
      era.set(`cflag:${target}:589`, 1);
    }

    // - 追加（B 类）：牝犬（TALENT:136）的朝口交 / 首次槽 CFLAG:590 -
    if (
      era0(`talent:${target}:136`) &&
      (era0(`cflag:${target}:590`) < 1 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        [
          `「汪汪……这样，就是好孩子了吧……」`,
          `「哼……既然被当成母犬，早晨替主人清理也是分内之事。」`,
          `「呜……尾巴，尾巴自己在摇……」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她趴在床边，头低低的，偶尔抬眼看一下。`,
          `${target_name}的呼吸很急，像小动物一样。`,
          `被摸到头顶的时候，她整个人都软了一下。`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……我，是狗。……这样就好。」`,
          `「不需要名字。……狗不要名字。」`,
          `「……唔。……汪汪。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……尾巴，藏不住的。」`,
          `「汪汪。……这样就够了。」`,
          `「……唔嗯。」`,
        ][rand_n(3)],
      );
      // CFLAG:590  = 1（变量语义：CFLAG 族，590 / 牝犬朝口交首见）
      era.set(`cflag:${target}:590`, 1);
    }
  }

  if (game.train.初吻与自我口上 == 4) {
    if (
      era0(`abl:${target}:2`) >= 4 &&
      (era0(`cflag:${target}:264`) < 2 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        [
          `「唔……太深了……快感信号直接冲顶了……啊！」`,
          `「啊……就是那里……不要停，继续保持这个力度！」`,
          `「唔……腰部彻底脱力了……理智快要融化了！」`,
          `「太深了……抵到最里面了……唔！」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「……刚才的声音，是我发出来的吗。」`,
          `「唔……腰还在抖……停不下来……」`,
          `「哼……照这种强度下去，我的身体迟早会被你彻底拆解。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她把腿放下来，试了两次才放平。`,
          `${target_name}躺在床上，胸口起伏得厉害。`,
          `被单湿了一大片，她看了一会儿，才慢慢拉过去盖住。`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……还要。……我还想要。」`,
          `「不……不行，这种话，怎么能说出口……」`,
          `「……明天。……明天还要。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……睡了。……累死了。」`,
          `「唔……身体还在发热……」`,
          `「……晚安。……魔王大人。」`,
        ][rand_n(3)],
      );
      // CFLAG:264  = 2（变量语义：CFLAG 族，264）
      era.set(`cflag:${target}:264`, 2);
    } else if (era0(`cflag:${target}:264`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(
        [
          `「再来！魔王大人那根滚烫的东西，再给我更多！」`,
          `「唔……！……别，别停啊……！」`,
          `「……可恶……！这算什么……这么舒服，算什么啊……」`,
          `「不……不许走……我，我没说什么。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「……说出口了。……我真的说出口了。」`,
          `「那句话，是从哪里冒出来的。」`,
          `「……脸好烫。……没人看见吧。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她捂住自己的嘴，像是想把刚才那句话塞回去。`,
          `${target_name}翻了个身，把脸埋进枕头。`,
          `过了很久，她才小声地补了一句。`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……再来一次。」`,
          `「不。……当我没说。」`,
          `「……唔。……就一次。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……睡吧。……别再想了。」`,
          `「身体……还留着感觉……」`,
          `「……明天，我要装作什么都没说。」`,
        ][rand_n(3)],
      );
      // CFLAG:264  = 1（变量语义：CFLAG 族，264）
      era.set(`cflag:${target}:264`, 1);
    }

    // - 追加（B 类）：处女（TALENT:0）的初夜 / 首次槽 CFLAG:591 -
    if (
      era0(`talent:${target}:0`) == 1 &&
      (era0(`cflag:${target}:591`) < 1 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        [
          `「第一次……就，就这样没了……」`,
          `「呜……好疼……可是，也有点……」`,
          (target_is_male() ? `「我，我已经不是……不是童贞了……」` : `「我，我已经不是……不是处女了……」`),
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她低头看着褥子上的一点红，看了很久。`,
          `${target_name}没有哭，只是一直攥着被角。`,
          `「……这样，就行了。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……这样，就算是女人了吧。」`,
          `「魔王大人……你会记住今晚吗。」`,
          `「……我会记得。……一辈子。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她把腿并起来，又慢慢松开，像是在确认什么。`,
          `${target_name}把手放在小腹上，那里还热着。`,
          `「……以后，就不会疼了吧。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……很痛。不过，并不排斥。」`,
          `「明天，还会疼吗。」`,
          `「……魔王大人。……晚安。」`,
        ][rand_n(3)],
      );
      // CFLAG:591  = 1（变量语义：CFLAG 族，591 / 初夜首见）
      era.set(`cflag:${target}:591`, 1);
    }
  }

  if (game.train.初吻与自我口上 == 5) {
    if (era0(`cflag:${target}:265`) < 1 || era0('flag:7') == 2) {
      await era.printAndWait(
        [
          `「再用力抱紧我……这股空虚感痛得受不了，我需要你的体温。」`,
          `「抱我……！就这样，别放开……」`,
          `「唔……一个人睡不着……所以，就来了……」`,
          `「……不许赶我走。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「白天……我会装作没事的。」`,
          `「现在，只有现在……让我任性一下。」`,
          `「……我很清楚自己在做什么。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她钻进被子里，动作很急，急得有点不像她。`,
          `${target_name}把脸贴在主人的胸口，一动不动。`,
          `「……心跳，好吵。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「唔……不说话了。……就这样。」`,
          `「手……放这里。……嗯。」`,
          `「……别动。……就这样待着。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……明天，我什么都不会提。」`,
          `「今晚的事，就当没发生过。」`,
          `「……晚安。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `灯灭了。她很久都没有动，呼吸也压得很轻。`,
          `${target_name}在黑暗里睁着眼睛。`,
          `「……谢谢。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她的呼吸慢慢匀了下来，手指还抓着袖子不放。`,
          `${target_name}往这边靠了一点，又靠了一点。`,
          `窗外的月亮移过去了，屋里只剩呼吸声。`,
        ][rand_n(3)],
      );
      // CFLAG:265  = 1（变量语义：CFLAG 族，265）
      era.set(`cflag:${target}:265`, 1);
    }

    // - 追加（B 类）：还没认的初次夜袭（MARK:2 <= 1）/ 首次槽 CFLAG:592 -
    if (
      era0(`mark:${target}:2`) <= 1 &&
      (era0(`cflag:${target}:592`) < 1 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        [
          `「……我在做什么。……半夜跑来这种地方。」`,
          `「回去。……回不去。」`,
          `「……只是冷而已。……对，只是冷。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她站在门口，手还搭在门把上，没敢推。`,
          `${target_name}最后还是进来了，脚步很轻。`,
          `「……借个地方睡。……就这样。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「别误会。……我没有别的意思。」`,
          `「……你要是敢笑，我就走。」`,
          `「……唔。……借一半被子。」`,
        ][rand_n(3)],
      );
      // CFLAG:592  = 1（变量语义：CFLAG 族，592 / 未屈服者夜袭首见）
      era.set(`cflag:${target}:592`, 1);
    }
  }

  if (game.train.初吻与自我口上 == 6) {
    if (era0(`talent:${target}:85`) && era0(`mark:${target}:3`) < 3) {
      await era.printAndWait(
        [
          `「……再见。……我要走了。」`,
          `「……不哭。……我不哭。」`,
          `「……这个价钱，也算体面了。」`,
          `「……最后看我一眼吧。……不看也行。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `她背对着门口站着，行李只有一个很小的包。`,
          `${target_name}回头看了一眼这间屋子，没有多停。`,
          `「……走了。」`,
        ][rand_n(3)],
      );
    } else if (era0(`mark:${target}:3`) == 3) {
      await era.printAndWait(
        [
          `「……我早就该走了。现在也一样。」`,
          `「……这一天，我早就想过了。」`,
          `「……奇怪，居然没什么感觉。」`,
          `「……走吧。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `她把门带上，没有回头。`,
          `${target_name}的脚步声在走廊里越来越远。`,
          `「……总算，结束了。」`,
        ][rand_n(3)],
      );
    } else if (era0(`talent:${target}:76`)) {
      await era.printAndWait(
        [
          `「……被卖掉。……原来是这种感觉。」`,
          `「……买下我的下家，打算怎么使用这副躯体。」`,
          `「……反正，都一样。」`,
          `「哼……换个战场，也一样要活下去。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `她把手放在胸口，那里空空的。`,
          `${target_name}轻轻笑了一声，笑得很短。`,
          `「……那就，随他们吧。」`,
        ][rand_n(3)],
      );
    } else {
      await era.printAndWait(
        [
          `「……原来是这样。……那就这样吧。」`,
          `「……我没有什么要带的。」`,
          `「……连恨都懒得恨了。」`,
          `「……就到这儿吧。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `她站着没动，等那些人把绳子解开。`,
          `${target_name}活动了一下手腕，抬脚往外走。`,
          `「……别送了。」`,
        ][rand_n(3)],
      );
    }
    await era.print(`你连最后一句都不打算听。`);

    // - 追加（B 类）：男人（TALENT:122）被卖 / 首次槽 CFLAG:593 -
    if (
      era0(`talent:${target}:122`) == 1 &&
      (era0(`cflag:${target}:593`) < 1 || era0('flag:7') == 2)
    ) {
      await era.printAndWait(
        [
          `「……男人，也能被卖掉啊。」`,
          `「……去哪里，都一样是被人用。」`,
          `「……不用替我难过。……我早就不值钱了。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `他把行李往肩上一甩，站得很直。`,
          `${target_name}看了一眼这间屋子，什么都没说。`,
          `「……走了啊。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……魔王大人。……这一回，算我欠你的。」`,
          `「……下一回见，就不是这样了。」`,
          `「……保重。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……别了。」`,
          `「……活下去。」`,
          `「……唔。……去吧。」`,
        ][rand_n(3)],
      );
      // CFLAG:593  = 1（变量语义：CFLAG 族，593 / 男人卖却首见）
      era.set(`cflag:${target}:593`, 1);
    }

    if (era0(`talent:${target}:122`) != 1) {
      await sell_maturo_k0(target); // CALL SELL_MATURO_K0（源行 4305）
    }
  }

  if (game.train.初吻与自我口上 == 11) {
    if (era0(`cflag:${target}:271`) >= 1) {
      return 0;
    }

    if (era0(`talent:${target}:9`) == 1) {
      await era.printAndWait(
        [
          `「……肚子里有东西在动。……我不管了。」`,
          `「……又踢了一下。……随便踢吧。」`,
          `「……反正我也记不清，那天到底有几个人。」`,
          `「……生下来，也认不出是谁的吧。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「……通知魔王。……就这样。」`,
          `「……哼。我肚子里，多了个新生命。」`,
          `「……不要碰。……它动的时候，我会笑。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她把掌心贴在腹上，很久，才像嫌脏似的挪开。`,
          `${target_name}没有哭。她只是把衣服拉好，扣上。`,
          `嘴里一直在念着什么，听不清。`,
        ][rand_n(3)],
      );
    } else if (
      era0(`talent:${target}:85`) &&
      era0(`cflag:${target}:102`) == 1
    ) {
      await era.printAndWait(
        [
          `「……魔王大人。……是你的。……我只说这一次。」`,
          `「……你的。……我再说一次，只说这一次。」`,
          `「……别问我高不高兴。……我不会答的。」`,
          `「……你要是想留，就留。……不想，就当我没说。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「……我算过了日子。……是你的。」`,
          `「……说出来，我就等于把自己交出去了。」`,
          `「……交就交吧。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她低着头，指尖抵着自己的小腹，抵到那里略微发硬。`,
          `${target_name}的声音比平时更低，低到快要听不见。`,
          `说完她就转过身，肩膀一直没有放松。`,
        ][rand_n(3)],
      );
    } else if (era0(`cflag:${target}:102`) == 2) {
      await era.printAndWait(
        [
          `「……不是你的。……我不辩解。」`,
          `「……我知道你在想什么。……随你想。」`,
          `「……我也没有别的解释。」`,
          `「……要杀要剐，随你。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「……是助手大人的种。……就这样。」`,
          `「……我不求什么。……只求别牵连她。」`,
          `「……她说对不起。……该说对不起的是我。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她把手放在肚子上，像是在量它有多大。`,
          `${target_name}站得笔直，眼睛却一直看着地面。`,
          `屋里谁都没有先开口。`,
        ][rand_n(3)],
      );
    } else if (era0(`cflag:${target}:102`) == 3) {
      await era.printAndWait(
        [
          `「……父亲是谁。……说了也没用。」`,
          `「……是谁的种，反正也是奴隶的种。」`,
          `「……生下来，也是给人使唤的。」`,
          `「……我无所谓。……真的。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「……别问了。……问出来，谁也不好看。」`,
          `「……那种日子，我连日子都记不住。」`,
          `「……肚子里的这个，总归是我的。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她笑了一下，那个笑很短，短到几乎不算笑。`,
          `${target_name}把手缩进袖子里，指尖掐着自己的手臂。`,
          `她低头看了看自己的肚子，像在看别人的。`,
        ][rand_n(3)],
      );
    } else if (era0(`cflag:${target}:102`) == 5) {
      await era.printAndWait(
        [
          `「……是狗的。……我连这个都认了。」`,
          `「……那次，是四只。」`,
          `「……我不知道是哪一只。」`,
          `「……生下来大概会长毛吧。……我居然在想这个。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「……魔王大人。……我这样，还算人吗。」`,
          `「……别那样看着我。……我受不住。」`,
          `「……它动的时候，我居然有点高兴。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她低头闻了闻自己的袖子，皱起鼻子，又放下。`,
          `${target_name}慢慢蹲下去，把额头抵在膝盖上。`,
          `院子里有狗在叫，她抖了一下。`,
        ][rand_n(3)],
      );
    } else if (era0(`cflag:${target}:102`) == 7) {
      await era.printAndWait(
        [
          `「……狂王大人的。……这样也好。」`,
          `「……狂王大人，一次都没有叫过我的名字。」`,
          `「……这样也好。……至少，不欠谁的。」`,
          `「……生下来。……我自己养。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「……这件事，就到这里。」`,
          `「……我不会拿它去换什么。」`,
          `「……他若来要，我便给。……不来的话，就是我的。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她说这话的时候，声音很平静，平静得像在讲别人的事。`,
          `${target_name}把手按在胸口，好像在确认那里还在跳。`,
          `窗外很吵，她却一动不动。`,
        ][rand_n(3)],
      );
    } else if (era0(`cflag:${target}:102`) == 4) {
      // 补（B 类）：妊娠相手 = 客（CFLAG:102 == 4）- 原先落兜底，无专支
      await era.printAndWait(
        [
          `「……是客人的。……一连好几夜，我都没数。」`,
          `「……那种人，我连脸都记不住。」`,
          `「……生下来。……反正是我的。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她把手放在肚子上，很轻，像怕碰坏了什么。`,
          `${target_name}看着地板，没有抬头。`,
          `「……别问了。……我不想再说。」`,
        ][rand_n(3)],
      );
    } else if (era0(`cflag:${target}:102`) == 6) {
      // 补（B 类）：妊娠相手 = 魔物/触手（CFLAG:102 == 6）- 原先落兜底
      await era.printAndWait(
        [
          `「……是那种东西的。……我不知道它会长成什么。」`,
          `「……它动得和别的孩子不一样。」`,
          `「……生下来，你来看一眼吧。……可能不忍心。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她隔着衣服按着肚子，按到里面顶了一下。`,
          `${target_name}的手僵在那里，很久没有动。`,
          `「……它认得我。」`,
        ][rand_n(3)],
      );
    } else {
      await era.printAndWait(
        [
          `「……怀孕了。……生不生，随你。」`,
          `「……说不清。……那就当说不清吧。」`,
          `「……总有一个人得认。……那就我来。」`,
          `「……别摆那副脸。……我还没哭。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「……生。……我自己决定。」`,
          `「……你要是不要，我就自己带。」`,
          `「……我说完了。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她把手放在肚子上，很轻，像怕弄坏什么。`,
          `${target_name}看着窗外，看了很久。`,
          `风把窗帘吹起来一角，又落下去。`,
        ][rand_n(3)],
      );
    }
    // CFLAG:271  = 1（变量语义：CFLAG 族，271）
    era.set(`cflag:${target}:271`, 1);
  }

  if (game.train.初吻与自我口上 == 12) {
    if (era0(`cflag:${target}:272`) >= 1) {
      return 0;
    }

    if (era0(`talent:${target}:9`) == 1) {
      await era.printAndWait(
        [
          `「……生下来了。……我没看它。」`,
          `「……听说是个活的。……听说。」`,
          `「……哭得很响。……跟我没关系。」`,
          `「……抱走吧。……我不想听。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「……血还没擦干净。……别进来。」`,
          `「……哼。生下来了。」`,
          `「……不要把它放在我旁边。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她把脸转向墙，肩膀一动不动。`,
          `${target_name}的手在被单上攥紧，又慢慢松开。`,
          `屋里全是血腥味，她像闻不到。`,
        ][rand_n(3)],
      );
    } else if (
      era0(`talent:${target}:85`) &&
      era0(`cflag:${target}:102`) == 1
    ) {
      await era.printAndWait(
        [
          `「……你的孩子。……我生下来了。」`,
          `「……很重。……生的时候，我以为我要死了。」`,
          `「……你要看看吗。……不看也行。」`,
          `「……像你。……眉毛像。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「……名字，你取吧。」`,
          `「……我抱得不好。……它太软了。」`,
          `「……我是它的母亲了。……真奇怪。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她靠在床头，脸色白得像纸，眼睛却很亮。`,
          `${target_name}把孩子往怀里拢了拢，动作生涩。`,
          `「……魔王大人。……谢谢你。」`,
        ][rand_n(3)],
      );
    } else if (era0(`cflag:${target}:102`) == 2) {
      await era.printAndWait(
        [
          `「……生下来了。……脸不像你。」`,
          `「……不像你。……这句是实话。」`,
          `「……要验，就验吧。」`,
          `「……反正我跑不掉。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「……是助手大人的孩子。」`,
          `「……我不指望你认它。」`,
          `「……让我抱着，就一会儿。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她把孩子放在床边，自己撑着坐直。`,
          `${target_name}的脸色很难看，眼神却很稳。`,
          `「……要处置谁，先想清楚。」`,
        ][rand_n(3)],
      );
    } else if (era0(`cflag:${target}:102`) == 3) {
      await era.printAndWait(
        [
          `「……生下来了。……别让魔王大人看见。」`,
          `「……别让他看见。……求你了。」`,
          `「……我抱着它，手一直在抖。」`,
          `「……它也是活的。……它什么都不知道。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「……让我养。……我自己养。」`,
          `「……我不会让它走我的路。」`,
          `「……就这一件事，求你。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她把孩子裹好，往怀里紧了紧。`,
          `${target_name}的眼睛红着，声音却压得很低。`,
          `门外的脚步声来了又去。`,
        ][rand_n(3)],
      );
    } else if (era0(`cflag:${target}:102`) == 5) {
      await era.printAndWait(
        [
          `「……生下来了。……毛是湿的。」`,
          `「……它一生下来就会爬。……我吓了一跳。」`,
          `「……四只，只有一只是活的。」`,
          `「……我不知道该哭还是该笑。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「……魔王大人。……这算不算我的孩子。」`,
          `「……它闻我的时候，会摇尾巴。」`,
          `「……我竟然会觉得这小东西顺眼。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她把那团小东西搂在胸口，像搂着一只幼犬。`,
          `${target_name}低头看着它，看了很久，才伸手碰了一下。`,
          `「……就叫它，随便什么名字吧。」`,
        ][rand_n(3)],
      );
    } else if (era0(`cflag:${target}:102`) == 7) {
      await era.printAndWait(
        [
          `「……狂王大人的孩子。……我抱着它。」`,
          `「……眼睛是金色的。……跟他一样。」`,
          `「……我抱着它的时候，手不抖了。」`,
          `「……这个孩子，谁也别想拿走。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「……要拿走它，先杀了我。」`,
          `「……我不欠狂王什么了。」`,
          `「……这个，是我的。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她坐得很直，怀里抱着那个小小的东西。`,
          `${target_name}的声音第一次有了力气。`,
          `「……魔王大人。……我不再求什么了。」`,
        ][rand_n(3)],
      );
    } else if (era0(`cflag:${target}:102`) == 4) {
      // 补（B 类）：妊娠相手 = 客（CFLAG:102 == 4）- 原先落兜底，无专支
      await era.printAndWait(
        [
          `「……客人的孩子。……生下来了。」`,
          `「……长得像谁，我不知道。」`,
          `「……但它知道我是谁。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她把孩子举起来看了一眼，又放回怀里。`,
          `${target_name}没有笑，也没有哭。`,
          `「……总要养大的。」`,
        ][rand_n(3)],
      );
    } else if (era0(`cflag:${target}:102`) == 6) {
      // 补（B 类）：妊娠相手 = 魔物/触手（CFLAG:102 == 6）- 原先落兜底
      await era.printAndWait(
        [
          `「……那种东西的孩子。……生下来了。」`,
          `「……我不知道该拿它怎么办。」`,
          `「……它看着我的时候，我不怕。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她用布把孩子裹了三层，才敢抱起来。`,
          `${target_name}盯着那张小脸，看了很久。`,
          `「……魔王大人。……它的手，有五根。」`,
        ][rand_n(3)],
      );
    } else {
      await era.printAndWait(
        [
          `「……生下来了。……你来看一眼吧。」`,
          `「……生下来了。……就这样。」`,
          `「……我累了。……让我睡一会儿。」`,
          `「……别急着走。……看一眼再走。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `「……它抓我的手指了。」`,
          `「……我不知道该说什么。」`,
          `「……都出去吧。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她把孩子放在身侧，闭上眼睛喘了很久。`,
          `${target_name}的手指还搭在孩子的手上，没有收回去。`,
          `窗外的天色，一点一点亮起来。`,
        ][rand_n(3)],
      );
    }
    // CFLAG:272  = 1（变量语义：CFLAG 族，272）
    era.set(`cflag:${target}:272`, 1);
  }

  if (game.train.初吻与自我口上 == 13) {
    if (era0(`talent:${target}:85`) || era0(`talent:${target}:76`)) {
      if (era0(`talent:${target}:153`)) {
        await era.printAndWait(
          [
            `「……快了。……我等着。」`,
            `「……再过些日子，就能走了吧。」`,
            `「……跟我没关系。……我这么告诉自己。」`,
            `「……它今天，抓住我的手指了。」`,
          ][rand_n(4)],
        );
        await era.printAndWait(
          [
            `「……名字。……还没有取。」`,
            `「……取了名字，就放不下了。」`,
            `「……不许笑。……我什么也没说。」`,
          ][rand_n(3)],
        );
        await era.printAndWait(
          [
            `她站在栏杆外，看了一会儿，又走开。`,
            `${target_name}回头看了一眼，那眼神很复杂。`,
            `「……别告诉别人我来看过。」`,
          ][rand_n(3)],
        );
      } else if (era0(`talent:${target}:154`)) {
        await era.printAndWait(
          [
            `「……会叫人了。……随你。」`,
            `「……叫了。……叫的是我。」`,
            `「……我不知道该应不该应。」`,
            `「……第二声的时候，我应了。」`,
          ][rand_n(4)],
        );
        await era.printAndWait(
          [
            `「……再叫一次。」`,
            `「……算了。……够了。」`,
            `「……过来一点。」`,
          ][rand_n(3)],
        );
        await era.printAndWait(
          [
            `她蹲下来，和那孩子对视了很久。`,
            `${target_name}伸出一根手指，被小小的手攥住了。`,
            `她没有抽回来。`,
          ][rand_n(3)],
        );
      }
    } else if (era0(`talent:${target}:136`)) {
      // 补（B 类）：牝犬（TALENT:136）的育儿室 / 首次槽 CFLAG:594
      if (era0(`cflag:${target}:594`) < 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          [
            `「……它睡了。……睡得很沉。」`,
            `「呜……它咬我的手指……不疼……」`,
            `「……狗的孩子，也是我的孩子。」`,
          ][rand_n(3)],
        );
        await era.printAndWait(
          [
            `她趴在床边，鼻子一抽一抽地闻。`,
            `${target_name}把孩子往怀里护了护，像护着骨头。`,
            `「……谁也别碰。」`,
          ][rand_n(3)],
        );
        await era.printAndWait(
          [
            `「……名字。……就叫它……」`,
            `「……算了。……就叫小狗吧。」`,
            `「哼……我竟然会笑。」`,
          ][rand_n(3)],
        );
        await era.printAndWait(
          [
            `「……它今天，没有哭。」`,
            `「乖。」`,
            `「……我居然在夸它。」`,
          ][rand_n(3)],
        );
        // CFLAG:594  = 1（变量语义：CFLAG 族，594 / 牝犬育儿室首见）
        era.set(`cflag:${target}:594`, 1);
      }
    }
    // CFLAG:273  = 1（变量语义：CFLAG 族，273）
    era.set(`cflag:${target}:273`, 1);
  }

  if (game.train.初吻与自我口上 == 14) {
    if (era0(`talent:${target}:85`) || era0(`talent:${target}:76`)) {
      await era.printAndWait(
        [
          `「……走了。……别送。」`,
          `「……走就走吧。……我本来也没拦。」`,
          `「……门在那边。」`,
          `「……走了，就别回来。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `她站在走廊尽头，看着那扇门关上。`,
          `${target_name}一直没有动，直到脚步声完全听不见。`,
          `然后她转身，回去继续做事。`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……这样也好。」`,
          `「……反正，迟早的事。」`,
          `「……我早就准备好了。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……晚饭，做多了。」`,
          `「……扔掉吧。」`,
          `「……不。……放着。」`,
        ][rand_n(3)],
      );
    } else if (era0(`talent:${target}:9`) == 1) {
      // 补（B 类）：崩坏（TALENT:9）者的亲离 / 首次槽 CFLAG:595
      if (era0(`cflag:${target}:595`) < 1 || era0('flag:7') == 2) {
        await era.printAndWait(
          [
            `「……走了啊。……都走了。」`,
            `「……看不见了。……眼前，有点黑。」`,
            `「……哼。这样也好。」`,
          ][rand_n(3)],
        );
        await era.printAndWait(
          [
            `她坐在原地，手里还攥着什么，松不开。`,
            `${target_name}笑了一会儿，忽然又不笑了。`,
            `「……谁。……刚才谁在说话。」`,
          ][rand_n(3)],
        );
        // CFLAG:595  = 1（变量语义：CFLAG 族，595 / 崩坏者亲离首见）
        era.set(`cflag:${target}:595`, 1);
      }
    }
    // CFLAG:274  = 1（变量语义：CFLAG 族，274）
    era.set(`cflag:${target}:274`, 1);
  }

  if (game.train.初吻与自我口上 == 999) {
    if (era0(`talent:${target}:85`)) {
      await era.printAndWait(
        [
          `「……孩子。……我看着。」`,
          `「……我看着。一直在看着。」`,
          `「……不要哭。……你哭，我就走不成了。」`,
          `「……手，好冷。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `她的目光越过床边的人，落在很远的地方。`,
          `${target_name}的嘴唇动了动，没有发出声音。`,
          `「……魔王大人。……我这一生，也不坏。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……多谢。」`,
          `「……到最后，我也算是你的女人。」`,
          `「……别难过。」`,
        ][rand_n(3)],
      );
    } else if (era0(`talent:${target}:0`) == 1) {
      // 补（B 类）：处女（TALENT:0）的死亡 / 原先与「85」共用兜底
      await era.printAndWait(
        [
          `「……到最后。……谁也没碰过我。」`,
          `「……这样也好。……干净。」`,
          `「……我不后悔。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她把被子拉到下巴，闭上眼睛。`,
          `${target_name}到最后都守着自己。`,
          `「……嗯。……这样就好。」`,
        ][rand_n(3)],
      );
    } else {
      await era.printAndWait(
        [
          `「……谁都不许碰。」`,
          `「……别碰。……我说了别碰。」`,
          `「……我一个人，能行。」`,
          `「……滚开。……让我安静点。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `她把身体蜷起来，像要把自己收好。`,
          `${target_name}到最后都没有让人靠近。`,
          `「……不要看。……这个样子，不要看。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……这样就好。」`,
          `「……谁都不欠谁的。」`,
          `「……把门关上。」`,
        ][rand_n(3)],
      );
    }
  }

  if (game.train.初吻与自我口上 == 998) {
    if (era0(`talent:${target}:85`)) {
      await era.printAndWait(
        [
          `「……走吧。……我不会留你。」`,
          `「……你要走，就走。……我不会求。」`,
          `「……留一句吧。……就一句。」`,
          `「……算了。……走吧。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `她背对着门，肩膀绷得很紧。`,
          `${target_name}听见脚步远去，才慢慢呼出一口气。`,
          `「……好。……这样好。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……我记着你了。」`,
          `「……下辈子，别当魔王。」`,
          `「……慢走。」`,
        ][rand_n(3)],
      );
    } else if (era0(`mark:${target}:2`) <= 1) {
      // 补（B 类）：到最后都没屈服（MARK:2 <= 1）/ 原先与兜底同支
      await era.printAndWait(
        [
          `「……到最后，我也没有认。」`,
          `「……认了的话，就能留下来了么。」`,
          `「……算了。……都过去了。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `她站在门口，把外套的扣子一颗一颗扣好。`,
          `${target_name}回头看了一眼，眼神很淡。`,
          `「……我走了。」`,
        ][rand_n(3)],
      );
    } else {
      await era.printAndWait(
        [
          `「……门开着。……就到这里。」`,
          `「……时间到了。……我知道。」`,
          `「……剩下的日子，我自己过。」`,
          `「……不用你陪。」`,
        ][rand_n(4)],
      );
      await era.printAndWait(
        [
          `她把窗推开，外面的风一下子涌进来。`,
          `${target_name}站在窗边，头发被吹得乱七八糟。`,
          `「……都走吧。……我一个人，习惯了。」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        [
          `「……到这里就好。」`,
          `「……再往下，就难看了。」`,
          `「……保重。……这话，我说不惯。」`,
        ][rand_n(3)],
      );
    }
  }

  // TFLAG:13  = 0（变量语义：TFLAG 族，13；跨域写走门面 #71）
  game.train.初吻与自我口上 = 0;

  return 0;
}
/**
 * dungeon_ryouzyoku_k4：迷宫凌辱前的口上（H13 分派，TARGET = ARG）。
 * 处女/非处女 × 性格分档（冷漠/低姿态/反抗/胆怯/其他）。
 */
async function dungeon_ryouzyoku_k4() {
  const target = era_flag.target;

  if (era0(`talent:${target}:0`) == 1) {
    await era.printAndWait(`「这种蠢事……我还是第一次……」`);

    if (era0(`talent:${target}:21`) == 1 || era0(`talent:${target}:22`) == 1) {
      await era.printAndWait(`「可恶！」`);

      return 0;
    } else if (
      era0(`talent:${target}:17`) == 1 ||
      era0(`talent:${target}:31`) == 1 ||
      era0(`talent:${target}:36`) == 1
    ) {
      await era.printAndWait(
        `「求你们！放过我……这种事，要和喜欢的人做……」`,
      );

      if (era0(`talent:${target}:106`) == 1 || era0(`exp:${target}:1`) > 0) {
        await era.printAndWait(
          `「用……用后面吧！虽然有点脏……不过我不介意的……」`,
        );
      }

      if (era0(`exp:${target}:22`) > 0) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「唔……我用嘴解决。用嘴可以吧？」`);
      }
    } else if (
      era0(`talent:${target}:11`) == 1 ||
      era0(`talent:${target}:12`) == 1 ||
      era0(`talent:${target}:15`) == 1 ||
      era0(`talent:${target}:30`) == 1 ||
      era0(`talent:${target}:34`) == 1
    ) {
      await era.printAndWait(`「开什么玩笑！我绝不承认！……绝不屈服！」`);
    } else if (
      era0(`talent:${target}:10`) == 1 ||
      era0(`talent:${target}:26`) == 1
    ) {
      await era.printAndWait(`「这……莫非就是我的命运……」`);
    } else {
      await era.printAndWait(`「这种屈辱……我绝不屈服！……」`);
    }
  } else {
    if (!era0(`talent:${target}:122`)) {
      await era.printAndWait(`（她早就把处女用掉了！）`);
    }

    if (era0(`talent:${target}:21`) == 1 || era0(`talent:${target}:22`) == 1) {
      await era.printAndWait(`「唉……」`);

      return 0;
    } else if (
      era0(`talent:${target}:17`) == 1 ||
      era0(`talent:${target}:31`) == 1 ||
      era0(`talent:${target}:36`) == 1
    ) {
      await era.printAndWait(`「把我救出去吧？我再好好地报答你们？」`);

      if (era0(`talent:${target}:106`) == 1 || era0(`exp:${target}:1`) > 0) {
        await era.printAndWait(`「用后面……用后面的话……就随你们弄……」`);
      }

      if (era0(`exp:${target}:22`) > 0) {
        await era.printAndWait(
          `「其它放过我！我用嘴！我用嘴尽力地满足你们？……」`,
        );
      }
    } else if (
      era0(`talent:${target}:11`) == 1 ||
      era0(`talent:${target}:12`) == 1 ||
      era0(`talent:${target}:15`) == 1 ||
      era0(`talent:${target}:30`) == 1 ||
      era0(`talent:${target}:34`) == 1
    ) {
      await era.printAndWait(
        `${maybe_opener('profile', target, 0.15)}「你们也许可以摆布我的身体！但我的内心绝不屈服！」`,
      );
    } else if (
      era0(`talent:${target}:10`) == 1 ||
      era0(`talent:${target}:26`) == 1
    ) {
      await era.printAndWait(`「我……要完蛋了吗……」`);
    } else {
      await era.printAndWait(`「我不会屈服！绝对……」`);
    }
  }

  return 0;
}

/**
 * dungeon_ryouzyoku_after_k4：迷宫凌辱后的口上（H13 分派）。
 * 处女/非处女 × 经验门槛（EXP:0/1/20/22 > 20）分档。
 */
async function dungeon_ryouzyoku_after_k4() {
  const target = era_flag.target;

  if (era0(`talent:${target}:0`) == 1) {
    await era.printAndWait(`「呼……我……的……纯洁……平安无恙……」`);

    if (era0(`talent:${target}:21`) == 1 || era0(`talent:${target}:22`) == 1) {
      await era.printAndWait(`「哼！」`);

      return 0;
    }

    if (era0(`exp:${target}:1`) > 20) {
      await era.printAndWait(`「屁股……好痛苦……」`);
      await era.printAndWait(`「如此的……粗暴……」`);
    }

    if (era0(`exp:${target}:22`) > 20) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「这么舔……还是……第一次……」`);
    }

    if (era0(`exp:${target}:20`) > 20) {
      await era.printAndWait(`「射了……好多……」`);
    }
  } else {
    await era.printAndWait(`「终于……结束了吗……？」`);

    if (era0(`talent:${target}:21`) == 1 || era0(`talent:${target}:22`) == 1) {
      await era.printAndWait(`「……结束了。统计一下损伤。」`);

      return 0;
    }

    if (era0(`exp:${target}:0`) > 20) {
      await era.printAndWait(`「内部已经彻底充血肿胀了……这帮家伙毫无节制。」`);
      await era.printAndWait(`「好过分……」`);
    }

    if (era0(`exp:${target}:1`) > 20) {
      await era.printAndWait(`「屁股……已经没有感觉了……」`);
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「真糟糕……」`);
    }

    if (era0(`exp:${target}:22`) > 20) {
      await era.printAndWait(`「舔得我都快吐了……」`);
    }

    if (era0(`exp:${target}:20`) > 20) {
      await era.printAndWait(`「射了……好多……」`);
    }
  }

  return 0;
}

/**
 * benki_koujo_k4：肉便器口上（benki_koujo_family 分派，TARGET = A）。
 * FLAG:62 行动 0-5 × FLAG:63 常识改写/素质分档。
 */
async function benki_koujo_k4(rand) {
  const a = era_flag.target; // A：benki_koujo_family 分派前置 TARGET = A
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));

  if (era0('flag:62') == 0) {
    if (era0('flag:63') == 1) {
      await era.printAndWait(
        `「唔嗯、了解了。作为肉便器来服务他们就可以了是吧？」`,
      );
      await era.printAndWait(`「没问题。既然常识已经被改写成无视污秽，那就按流程执行。」`);
      await era.printAndWait(
        `「来吧，把你们这群家伙的肉棒都掏出来。会把你们榨个干净的」`,
      );
    } else if (era0(`talent:${a}:76`) == 1) {
      if (rand_n(2) == 0) {
        await era.print(`「呵……你们这群家伙应该感到荣幸。人称冷澈勇者的我」`);
        await era.printAndWait(`「现在由我来作为肉便器处理你们的需求。」`);
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「怎么了？不直接挑衅就硬不起来吗？」`);
        await era.printAndWait(`「哼，还算配合……尺寸倒是勉强合格。」`);
      } else {
        await era.printAndWait(
          `「哼……满是污垢的东西。那就由我来替你们清理干净吧。」`,
        );
      }
    } else if (era0(`talent:${a}:85`)) {
      await era.printAndWait(`「这也是……为了那个人……」`);
    } else if (era0(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「请让我……好好地侍奉吧……」`);
    } else {
      await era.printAndWait(`「令人作呕……这种下等货色也配碰我。」`);
    }
  } else if (era0('flag:62') == 1) {
    if (era0(`talent:${a}:76`) == 1) {
      await era.printAndWait(
        `「我是个男女均可的变态……！再弄我！再弄我吧！……」`,
      );
    } else if (era0(`talent:${a}:85`)) {
      await era.printAndWait(`「女人的气味……好舒心……」`);
    } else if (era0(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「好的……现在就来舔小穴……」`);
    } else {
      await era.printAndWait(`「女人什么的……」`);
    }
  } else if (era0('flag:62') == 2) {
    if (era0('flag:63') == 1) {
      await era.printAndWait(
        `「哼，兽奸吗……我还以为是什么更高明的催眠手段，真是无趣。」`,
      );
      await era.printAndWait(
        `「既然已经被设定成会对野兽发情，照做就是理所当然的事。哼，让我看看效果吧。」`,
      );
      await era.printAndWait(
        `「先让这畜生兴奋起来吧。反正按指令，我也该像发情的母兽一样叫出来了。」`,
      );
    } else if (era0(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「看清楚了！我已经彻底变成连野兽都能接受的肉便器了！」`);
    } else if (era0(`talent:${a}:85`)) {
      await era.printAndWait(`「唔……这股野兽的腥臊味，竟然直接刺激到了神经。」`);
    } else if (era0(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「好……好的……现在去抱动物……」`);
    } else {
      await era.printAndWait(`「再……再来……」`);
    }
  } else if (era0('flag:62') == 3) {
    if (era0('flag:63') == 1) {
      await era.printAndWait(
        `${maybe_opener('profile', target, 0.15)}「明白了。把菊穴和肉穴都掰开来做『肉便器服务』就好了是吧？」`,
      );
      await era.printAndWait(
        `「我也是见过风浪的人。这种程度的『肉便器服务』怎么可能会犹豫呢」`,
      );
      await era.printAndWait(
        `「来吧，小子们！肉棒硬了的家伙就放马过来吧！」`,
      );
    } else if (era0(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「前面也好，后面也好……全都塞满吧，别留空隙！」`);
    } else if (era0(`talent:${a}:85`)) {
      await era.printAndWait(`「前面和后穴同时被顶开了……唔，快感过载了！」`);
    } else if (era0(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「请，请用光我所有的穴吧……」`);
    } else {
      await era.printAndWait(`「双管齐下什么的……！」`);
    }
  } else if (era0('flag:62') == 4) {
    if (era0(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「我的穴道够紧吗？随你们怎么使用都行。」`);
    } else if (era0(`talent:${a}:85`)) {
      await era.printAndWait(`「把安全套拿走吧！」`);
    } else if (era0(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「请……随意使用我的小穴……」`);
    } else {
      await era.printAndWait(`「那里……啊！」`);
    }
  } else if (era0('flag:62') == 5) {
    if (era0(`talent:${a}:76`) == 1) {
      await era.printAndWait(
        `「啊……连后穴都彻底开发完毕了！再来，不要停！」`,
      );
    } else if (era0(`talent:${a}:85`)) {
      await era.printAndWait(`「后穴被撑到极限了……唔，停不下来！」`);
    } else if (era0(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「后穴……已经完全适应了……」`);
    } else {
      await era.printAndWait(`「啊！那里是后穴……！」`);
    }
  }

  return 0;
}

/**
 * dungeon_victory_k4：战斗胜利口上（dungeon_victory_family 分派，TARGET = A）。
 * 决め台词 + 性格分档 + 残血判定（BASE:A:0/1 对 MAXBASE < 50%）。
 */
async function dungeon_victory_k4(rand) {
  const target = era_flag.target;
  const a = era_flag.target; // A：dungeon_victory_family 分派前置 TARGET = A
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));

  await era.printAndWait(`「哼……一群乌合之众。」`);

  if (era0(`talent:${target}:21`) == 1 || era0(`talent:${target}:22`) == 1) {
    await era.printAndWait(`「目标已清除。下一个。」`);

    return 0;
  } else if (
    era0(`talent:${target}:11`) == 1 ||
    era0(`talent:${target}:12`) == 1 ||
    era0(`talent:${target}:15`) == 1 ||
    era0(`talent:${target}:30`) == 1 ||
    era0(`talent:${target}:34`) == 1
  ) {
    if (rand_n(3) == 0) {
      await era.printAndWait(`「别做无谓的挣扎了。」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「就这水平……」`);
    } else {
      await era.printAndWait(`「真难看啊……」`);
    }
  } else if (
    era0(`talent:${target}:10`) == 1 ||
    era0(`talent:${target}:26`) == 1
  ) {
    await era.printAndWait(`「呼……真惊险……哈哈！」`);

    return 0;
  } else {
    if (rand_n(3) == 0) {
      await era.printAndWait(`「好！赢了！」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「胜负已定。」`);
    } else {
      await era.printAndWait(`「嗯……」`);
    }
  }

  if (
    (era0(`base:${a}:0`) * 100) / era0(`maxbase:${a}:0`) < 50 ||
    (era0(`base:${a}:1`) * 100) / era0(`maxbase:${a}:1`) < 50
  ) {
    await era.printAndWait(`「呜……太轻敌了吗……」`);
  } else {
    await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「给魔王带话，让他带更厉害的家伙来见我！」`);
  }

  return 0;
}

/**
 * dungeon_attack_k4：战斗攻击口上（dungeon_attack_family 分派，TARGET = A）。
 * CFLAG:1 == 2（侵攻中）与其余（迎击中）各按性格分档。
 */
async function dungeon_attack_k4(rand) {
  const target = era_flag.target;
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));

  if (era0(`cflag:${target}:1`) == 2) {
    if (era0(`talent:${target}:21`) == 1 || era0(`talent:${target}:22`) == 1) {
      await era.printAndWait(`「锁定目标。开始清理。」`);

      return 0;
    } else if (
      era0(`talent:${target}:11`) == 1 ||
      era0(`talent:${target}:12`) == 1 ||
      era0(`talent:${target}:15`) == 1 ||
      era0(`talent:${target}:30`) == 1 ||
      era0(`talent:${target}:34`) == 1
    ) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「渣滓！消失吧！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「踢飞你们！」`);
      } else {
        await era.printAndWait(`「到此为止了！」`);
      }
    } else if (
      era0(`talent:${target}:10`) == 1 ||
      era0(`talent:${target}:26`) == 1
    ) {
      await era.printAndWait(`「呜……要一直战斗下去么……？」`);

      return 0;
    } else {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「让我来教你们什么是战斗。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「哼……就这程度」`);
      } else {
        await era.printAndWait(`「喂……已经断气了吗？」`);
      }
    }
  } else {
    if (era0(`talent:${target}:21`) == 1 || era0(`talent:${target}:22`) == 1) {
      await era.printAndWait(`「执行指令。抹除敌方。」`);

      return 0;
    } else if (
      era0(`talent:${target}:11`) == 1 ||
      era0(`talent:${target}:12`) == 1 ||
      era0(`talent:${target}:15`) == 1 ||
      era0(`talent:${target}:30`) == 1 ||
      era0(`talent:${target}:34`) == 1
    ) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「哼……这股甜美而危险的力量，你也亲自领教一下吧。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「哼……这股新力量，输出效率高得惊人。」`);
      } else {
        await era.printAndWait(
          `「想体验极致的愉悦吗？地下室里的手段多的是。」`,
        );
      }
    } else if (
      era0(`talent:${target}:10`) == 1 ||
      era0(`talent:${target}:26`) == 1
    ) {
      await era.printAndWait(`「再……再给我力量……！」`);

      return 0;
    } else {
      if (rand_n(3) == 0) {
        await era.printAndWait(
          `${maybe_opener('gaze', target, 0.15)}「从魔王大人处获得的力量……就让你见识一下吧！」`,
        );
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「过来这边吧……你也就明白了……」`);
      } else {
        await era.printAndWait(`「哼，天真的家伙，你对真正的力量一无所知。」`);
      }
    }
  }

  return 0;
}

/**
 * colosseum_kojo_4：死斗场专用口上（头部检查 TEQUIP:55 岔入）。
 * SELECTCOM 55/56/31/5/21/27/51 各支（助手调教/巨魔 TFLAG:400 == 206 分档）。
 */
async function colosseum_kojo_4() {
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const assi_name = chara_callname(era_flag.assi); // %SAVESTR:ASSI%
  const master_name = chara_name(0); // %NAME:MASTER%
  const assi = era_flag.assi;
  // 死斗场 SC31/21/27 三处同型的武器名：TALENT:ASSI:121/122 有则「阴茎」，
  // 否则持假阳具时补「假阳具」，两段都不出时为空串。
  // ITEM:PBAND 是内建非角色变量（4 号 = 假阳具），不再改写（#552）
  const assi_has_penis =
    era0(`talent:${assi}:121`) == 1 || era0(`talent:${assi}:122`) == 1;
  const assi_has_toy = era0('item:4') == 1;

  if (era_flag.selectcom == 55 || era_flag.selectcom == 200) {
    if (era0(`base:${target}:1`) <= 0) {
      await era.printAndWait(`${target_name}连站都站不稳了……`);
    } else {
      await era.printAndWait(
        `${target_name}在死斗场的热情及对方凌厉的眼神中哆嗦着。`,
      );
    }
    return 0;
  }

  if (era_flag.selectcom == 56 || (era_flag.selectcom >= 201 && era_flag.selectcom <= 207)) {
    if (era0(`base:${target}:1`) <= 0) {
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        await era.printAndWait(`「绝不会……输给${assi_name}这种货色！」`);
        await era.printAndWait(`筋疲力尽的${target_name}屁股向后跌坐在地上……`);
      } else {
        await era.printAndWait(
          `「啊……啊……不……不要……才不要被这种怪物侵犯！……不要！不要！……」`,
        );
        await era.printAndWait(
          `筋疲力尽的${target_name}连滚带爬地企图逃离死斗场。`,
        );
      }
    } else {
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        await era.printAndWait(`「难……难道……要和${assi_name}做对手么……」`);
        await era.printAndWait(
          `${target_name}皱着眉头，看着在${master_name}命令之下武装起来的${assi_name}……`,
        );
      } else {
        await era.printAndWait(`「呕……这……这么恶心的怪物……」`);
        await era.printAndWait(
          `${target_name}看着对面丑陋的怪物，表情都扭曲了。`,
        );
      }
    }
    return 0;
  }

  if (era_flag.selectcom == 31) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(`「啊……唔……唔唔……就……就在这里吗？……咳……！」`);
      // 同一行输出：无后缀 PRINTFORM/PRINT 连续
      // 不换行，末行 PRINTFORMW 才收行。两条 SIF 互斥-条件提到
      // 语句外当取值（assi_has_penis/assi_has_toy），文本留在输出语句里（#625）
      await era.printAndWait(
        `${assi_name}把` +
          (assi_has_penis ? '阴茎' : assi_has_toy ? '假阳具' : '') +
          `粗暴地塞入${target_name}的嘴里，露出了心满意足的神情……`,
      );
    } else {
      await era.printAndWait(
        `「唔……我按你的要求舔就是了……别再加码了……咳……」`,
      );
      await era.printAndWait(`${target_name}舔啜着带着令人作呕的气味的阴茎……`);
    }
    return 0;
  }

  if (era_flag.selectcom == 5) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(`「${assi_name}……住手……别碰那里！」`);
      await era.printAndWait(
        `${target_name}无力反抗……任由${assi_name}肆意地玩弄着她的胸部……`,
      );
    } else {
      await era.printAndWait(`「可恶……为什么会落到这种境地……！」`);
      await era.printAndWait(
        `${target_name}的胸部被粗鲁地揉捏着，发出了痛苦的呻吟……`,
      );
    }
    return 0;
  }

  if (era_flag.selectcom == 21) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(`「唔……太深了！顶到最里面了……！」`);
      // 同组的一整行（#625）
      await era.printAndWait(
        `${assi_name}听到悲鸣，更加兴奋了，继续用` +
          (assi_has_penis ? '阴茎' : assi_has_toy ? '假阳具' : '') +
          `毫不留情地蹂躏着${target_name}的私处……`,
      );
    } else if (era0('tflag:400') == 206) {
      await era.printAndWait(`「死……死……要……死掉了……」`);
      await era.printAndWait(
        `可怜的${target_name}断断续续地发出崩溃的声音，承受着巨魔的糟蹋。`,
      );
    } else {
      await era.printAndWait(`「被这种下等怪物按住……唔……可恶！」`);
      await era.printAndWait(`${target_name}被怪物尽情侵犯着……`);
    }
    return 0;
  }

  if (era_flag.selectcom == 27) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(`「唔！后穴……要被撑裂了！」`);
      // 同组的一整行（#625）
      await era.printAndWait(
        `${assi_name}听到悲鸣，更加兴奋了，继续用` +
          (assi_has_penis ? '阴茎' : assi_has_toy ? '假阳具' : '') +
          `毫不留情地蹂躏着${target_name}的肛门……`,
      );
    } else if (era0('tflag:400') == 206) {
      await era.printAndWait(`「死……死……要……死掉了……」`);
      await era.printAndWait(
        `可怜的${target_name}断断续续地发出崩溃的声音，承受着巨魔的糟蹋。`,
      );
    } else {
      await era.printAndWait(
        `「被这种怪物侵犯后穴……唔！要被彻底撑坏了！」`,
      );
      await era.printAndWait(`${target_name}被怪物尽情地侵犯着肛门……`);
    }
    return 0;
  }

  if (era_flag.selectcom == 51) {
    await era.printAndWait(`「这药的成分不对……体温和神经全乱了……唔啊！」`);
    return 0;
  }

  return 0;
}

/**
 * ntr_koujo_k4：NTR 口上（ntr_koujo_family 分派，P 由调用方传入）。
 * P == 1-7/20 各支（处女丧失/处女肛交/兽奸秀/V 交/VA 乱交/公厕/狂王处理/
 * NTR 公开出产）。P 按 #5 决议从全局单字母变量改为显式形参。
 */
async function ntr_koujo_k4(p) {
  const target = era_flag.target;

  // D 类加厚（ntr / colosseum / benki）：同处变体池的随机源，原句固定在池内第 1 支
  const rand_n = (n) => Math.floor(Math.random() * n);
  if (era0(`cflag:${target}:650`) == 0) {
    // CFLAG:650  = 1（变量语义：CFLAG 族，650）
    era.set(`cflag:${target}:650`, 1);
  }

  if (p == 1) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「停……停手……啊……我……我……是你的了……呜……！」`);
      } else {
        await era.printAndWait(`「唔……不要……啊……我、我……已经……不行了……唔……！」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「唔……失算了……彻底败在你手里了……」`);
      } else {
        await era.printAndWait(`「啊啊……我……输了……就这样……唔……唔唔……！」`);
      }
    }
    // CFLAG:651  = 1（变量语义：CFLAG 族，651）
    era.set(`cflag:${target}:651`, 1);
  } else if (p == 2) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `${maybe_opener('shoulder', target, 0.15)}「唔……停下……后穴已经承受不住这种冲击了……！」`,
        );
      } else {
        await era.printAndWait(`「唔……那里不行……后穴快要失去知觉了！」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「你这疯子……别再往里顶了……唔！」`,
        );
      } else {
        await era.printAndWait(`「可恶……这种屈辱的玩法……给我停下……唔！」`);
      }
    }
    // CFLAG:652  = 1（变量语义：CFLAG 族，652）
    era.set(`cflag:${target}:652`, 1);
  } else if (p == 3) {
    if (era0(`talent:${target}:136`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「唔……理智崩断了……竟然要被野狗彻底玩坏了……${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「唔……停不下来……野狗的肉棒还在往里撞……${heart(1)}」`);
      }
    } else if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「别看……被围观着侵犯的耻辱感……唔……身体却在发烫！」`,
        );
      } else {
        await era.printAndWait(`「不……不要看……我……被这样……看着……唔……啊啊啊啊！」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「可恶……这么做的话……以后给我记住！……呜……唔……啊啊！」`);
      } else {
        await era.printAndWait(`「可恶……这笔账……我记住了……唔……唔……啊啊！」`);
      }
    }
    // CFLAG:653  = 1（变量语义：CFLAG 族，653）
    era.set(`cflag:${target}:653`, 1);
  } else if (p == 4) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「唔……我已经彻底归属狂王大人了……再来，继续贯穿我吧！${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「唔……狂王大人……这副身体已经是你的所有物了……！${heart(1)}」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「唔……太深了！直接顶到子宫口了……要去了！」`,
        );
      } else {
        await era.printAndWait(`「唔……太深了……快感压垮了所有抵抗……要去了！」`);
      }
    }
    // CFLAG:654  = 1（变量语义：CFLAG 族，654）
    era.set(`cflag:${target}:654`, 1);
  } else if (p == 5) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「看清楚了，前面和后穴都已经塞满了你们的肉棒。${heart(1)} 同时贯穿的冲击力确实致命！${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「看吧……小穴也好……后穴也好……全都……插满了……${heart(1)}」`);
      }
    } else {
      await era.printAndWait(`「哼……再粗暴一点也无妨，直接把我彻底碾碎吧。」`);
    }
    // CFLAG:655  = 1（变量语义：CFLAG 族，655）
    era.set(`cflag:${target}:655`, 1);
  } else if (p == 6) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「再来……继续狠狠贯穿我……我已经回不去魔王大人身边了……干脆把我彻底用坏吧！${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「不要停……继续用力……反正已经没有退路了，干脆用坏我吧！${heart(1)}」`);
      }
    } else {
      await era.printAndWait(
        `「败者失去一切……这是铁律。抱歉，我会彻底履行侍奉的义务……唔！」`,
      );
    }
    // CFLAG:656  = 1（变量语义：CFLAG 族，656）
    era.set(`cflag:${target}:656`, 1);
  } else if (p == 7) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「狂王大人……啊啊……好舒服……请……请继续……使用我吧……」`);
      } else {
        await era.printAndWait(`「狂王大人……啊啊……还要……请……请继续……用我……」`);
      }
    } else {
      await era.printAndWait(`「唔……我会继续服从，继续侍奉你……」`);
    }
    // CFLAG:657  = 1（变量语义：CFLAG 族，657）
    era.set(`cflag:${target}:657`, 1);
  } else if (p == 20) {
    if (era0(`talent:${target}:76`) || era0(`talent:${target}:85`)) {
      if (era0(`cflag:${target}:102`) == 1) {
        await era.printAndWait(
          `${maybe_opener('shoulder', target, 0.15)}「还……还给我！……那……那是……我和魔王大人的孩子啊！……」`,
        );
      } else {
        await era.printAndWait(
          `「没错……我的子宫，现在已经是狂王大人的战利品了。${heart(1)}」`,
        );
      }
    } else {
      await era.printAndWait(`「唔……这副身体，已经彻底渴求着再次受孕了。」`);
    }
  }
  return 0;
}

/**
 * exucution_koujo_k4：处刑口上（TFLAG:16 分派；7 记忆消除分支模板未填写，输出空行）。
 */
async function exucution_koujo_k4() {
  // 处刑四档各补两层：A 同处多变体（原句固定第 1 支）；B 关系追加。原句未动。
  const target = era_flag.target;
  const rand_n = (n) => Math.floor(Math.random() * n);
  const mark2 = era.get(`mark:${target}:2`) || 0;

  if (era0('tflag:16') == 4) {
    // A：肉便器刑
    if (rand_n(4) == 0) {
      await era.printAndWait(`「放，放开我！我……侍奉怪物什么的……呜……呜哇哇！」`);
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`「我不干……！我、我绝不会伺候那种东西……！」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「……至少、让我站着。」`);
    } else {
      await era.printAndWait(`「……魔王大人。……你会看着吧。」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「……魔王大人，我……我会忍着的。……所以、别丢下我。」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「……哈……身体居然……不、不要看我……！」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……我知道了。……我不挣了。」`);
    } else {
      await era.printAndWait(`「……畜生。……我记住了。」`);
    }
  } else if (era0('tflag:16') == 5) {
    // A：士兵化
    if (rand_n(4) == 0) {
      await era.printAndWait(
        `「住手……我的自我意识正在被改写……绝不接受……唔！」`,
      );
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`「我的……我的意识……在退回去……！」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「……不要。……那是我最后的……」`);
    } else {
      await era.printAndWait(`「……谁在叫我……？……听不清了……」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「……魔王大人……我最后……还是叫了你的名字……」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「……唔……服从……我的嘴……自己动了……」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……命令吗。……我、接受。」`);
    } else {
      await era.printAndWait(`「……不要……我不想了……」`);
    }
  } else if (era0('tflag:16') == 6) {
    // A：示众
    if (rand_n(4) == 0) {
      await era.printAndWait(`「混蛋！给我记住！……」`);
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「……看吧。……我还没低头。」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「……这张脸，你们打算盯着看多久。」`);
    } else {
      await era.printAndWait(`「……哼。……至少让我自己站着。」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「……魔王大人。……看好了，我到最后都没哭。」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「……别看……！……唔、身体……别这样……」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……随你们。……我不说话了。」`);
    } else {
      await era.printAndWait(`「……可恶……！可恶啊……！」`);
    }
  } else if (era0('tflag:16') == 7) {
    // A：消去记忆后释放
    if (rand_n(4) == 0) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……忘掉。……那就忘掉吧。」`);
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`「……连这个也拿走吗。」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「……那样也好。……痛的地方，会少一点。」`);
    } else {
      await era.printAndWait(`「……别了。……我不会记得你。」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(
        `「……如果还记得……我一定还会再来找你。……就这样吧。」`,
      );
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「……忘了之后，身体还会不会……算了。」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……忘掉。……我没有别的话。」`);
    } else {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「……随便你们。……反正都一样。」`);
    }
  }
}

/**
 * museum_koujo_k4：博物馆口上（TFLAG:500 分派；3/4 有台词，其余分支模板未填写，各输出空行）。
 */
async function museum_koujo_k4(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));

  if (era0('tflag:500') == 0) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「……石头。……那我就不用再动了。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「……光。……然后，就变硬了。」`);
    } else {
      await era.printAndWait(`「……这样也好。……不用再回答任何人。」`);
    }
  } else if (era0('tflag:500') == 1) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「……剖开。……随便你怎么摆。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「……刀从这里进去。……我记得。」`);
    } else {
      await era.printAndWait(`「……挂在墙上。……我还是站着的样子。」`);
    }
  } else if (era0('tflag:500') == 2) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「……蜡会烫。……不过，很快就凉了。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「……先是烫。……后来只剩下重量。」`);
    } else {
      await era.printAndWait(`「……表情定住了。……省得再摆。」`);
    }
  } else if (era0('tflag:500') == 3) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「短时间内、维持这个姿势还可以做到……这样吗？」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「……姿势是他们选的。……不是我。」`);
    } else {
      await era.printAndWait(`「……塑料。……从那以后，没再出过汗。」`);
    }
  } else if (era0('tflag:500') == 4) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「怎、怎么了……？身体……动、动不……了、呃……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……关节一颗一颗地换。……我数着。」`);
    } else {
      await era.printAndWait(`「……能摆成任何角度。……我不反抗。」`);
    }
  } else if (era0('tflag:500') == 5) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「……金属。……热量被拿走了。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「……热量被拿走了。……剩下的是重。」`);
    } else {
      await era.printAndWait(`「……他们敲我。……声音传得很远。」`);
    }
  } else if (era0('tflag:500') == 6) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「……冰。……你看得见我。我也看得见你。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「……看得见。……也听得见。……只是说不出。」`);
    } else {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「……冷到不想再冷。……就到这里为止。」`);
    }
  } else if (era0('tflag:500') == 7) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「……宝石。……那我还能亮很久。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「……亮。……暗的地方也亮得久。」`);
    } else {
      await era.printAndWait(`「……里面被看穿了。……我也看着他们。」`);
    }
  } else if (era0('tflag:500') == 8) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「……家具。……坐在我身上也可以。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「……坐吧。……我不会晃。」`);
    } else {
      await era.printAndWait(`「……每天都有人坐。……我记住重量。」`);
    }
  } else if (era0('tflag:500') == 9) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……画。……别把我画成在笑。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「……看画的人换了又换。……我看的是门口。」`);
    } else {
      await era.printAndWait(`「……别把光调得太亮。……我不想显得温柔。」`);
    }
  }
}

/**
 * banishment_koujo_k4：追放口上（TFLAG:510 分派；0 追放有台词，其余分支模板未填写，各输出空行）。
 */
async function banishment_koujo_k4(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%

  // 【D 批】流放口上：76 淫乱 / 85 爱慕 / 兜底 三档，各档内 2-3 支变体，
  // 原句固定在兜底支的第一支。腔调不变：短句、句号多、喊的时候才拖长。

  if (era0('tflag:510') == 0) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「……身体还是热的。……那就用身体。」`);
      } else {
        await era.printAndWait(`「……没有力量了。……我还想要你。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「……被夺走了。……连同能给的东西一起。」`);
      } else {
        await era.printAndWait(`「……不要走。……我会记得这股疼。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「我的……力量……被那样地……骗人……吧……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「……手，抬不起来。……就是这样。」`);
      } else {
        await era.printAndWait(`「……啊。……喊出来了。……真难看。」`);
      }
    }
    await era.printAndWait(`封印发动的那一刻，${target_name}只是慢慢地把手放了下来。`);
  } else if (era0('tflag:510') == 1) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「……走出去。……然后每晚想你。」`);
      } else {
        await era.printAndWait(`「……路上会冷。……你来抱一下再走。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「……不带我。……好。」`);
      } else {
        await era.printAndWait(`「……门关上的声音，我记住了。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「……力量没了。……那就这样走出去。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……行李，我自己拿。」`);
      } else {
        await era.printAndWait(`「……别送了。……我会回头。」`);
      }
    }
    await era.printAndWait(`她背起那个不大的包，脚步没有迟疑。`);
  } else if (era0('tflag:510') == 2) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「……变成男人。……那就用这副身子。」`);
      } else {
        await era.printAndWait(`「……粗的腰。……也许你会喜欢。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「……变成男人。……你就不会抱我了吧。」`);
      } else {
        await era.printAndWait(`「……别改。……这副身子是你的。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「……变成男人。……那就再来一次。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「……胸没了。……凉的。」`);
      } else {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「……声音。……不是我的了。」`);
      }
    }
    await era.printAndWait(`骨节响过之后，${target_name}低头看了很久自己的手。`);
  } else if (era0('tflag:510') == 3) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「……忘了的话。……身体还记得。」`);
      } else {
        await era.printAndWait(`「……拿走。……反正梦里也会想起。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「……别的都行。……这个别拿。」`);
      } else {
        await era.printAndWait(`「……忘了你。……那我算什么。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「……记忆也拿走。……不然我会记得你。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「……啊。……在变白。」`);
      } else {
        await era.printAndWait(`「……最后一眼。……让我看着你。」`);
      }
    }
    await era.printAndWait(`她的眼睛眨了两下，然后就没有再动。`);
  } else if (era0('tflag:510') == 4) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「……做猫。……那就睡在你脚边。」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……叫不出你的名字了。……可惜。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「……不要。……我还想喊你的名字。」`);
      } else {
        await era.printAndWait(`「……变成那样。……就再也不能说喜欢了。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「……做动物。……那我就不会说人话了。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「……爪子。……出来了。」`);
      } else {
        await era.printAndWait(`「……耳朵。……别碰。」`);
      }
    }
    await era.printAndWait(`她缩下去的时候，喉咙里发出了一声很轻的、不像人的声音。`);
  }
}

/**
 * public_exucution_koujo_k4：公开处刑口上（TFLAG:520 分派；2 魂粉碎模板未填写，输出空行）。
 */
async function public_exucution_koujo_k4() {
  if (era0('tflag:520') == 0) {
    await era.printAndWait(`「侵犯至死吗？哼……有意思，那就试试看谁先撑不住。」`);
  } else if (era0('tflag:520') == 1) {
    await era.printAndWait(
      `「这种……罪犯似的结局……我绝不认可！……放开我！……放开我！」`,
    );
  } else if (era0('tflag:520') == 2) {
    await era.printAndWait(`「……连魂也打碎。……那我就认不出你了。」`);
  }
}

/**
 * grotesque_koujo_k4：猎奇处刑口上（TFLAG:530 分派；全部分支模板未填写，各输出空行）。
 */
async function grotesque_koujo_k4() {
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
}

/**
 * enterenemy_koujo_k4：迷宫攻略开始口上（enterenemy_koujo_family 分派，
 * TARGET = A）。按性格分档。
 */
async function enterenemy_koujo_k4() {
  const a = era_flag.target; // A：enterenemy_koujo_family 分派前置 TARGET = A

  if (era0(`talent:${a}:21`) == 1 || era0(`talent:${a}:22`) == 1) {
    await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……呃……魔王……吗……」`);
  } else if (
    era0(`talent:${a}:11`) == 1 ||
    era0(`talent:${a}:12`) == 1 ||
    era0(`talent:${a}:15`) == 1 ||
    era0(`talent:${a}:30`) == 1 ||
    era0(`talent:${a}:34`) == 1
  ) {
    await era.printAndWait(`「就让我来干掉魔王吧！」`);
  } else if (era0(`talent:${a}:10`) == 1 || era0(`talent:${a}:26`) == 1) {
    await era.printAndWait(`「我，应该能干掉魔王吧……？」`);
  } else {
    await era.printAndWait(`「遇到魔王的话，就干掉他！」`);
  }
}

/**
 * gohoubi_request_koujo_k4：迎击时的奖赏要求口上（TARGET = A）。
 * CFLAG:504 0-9 分档。1/2/3 档共用一句兽奸台词，仅 504==1 的兽名为
 * 「狗」；504==2/3 的兽名分支本就不可达（选择变量从未赋值），已删除，
 * 两档落空串。
 */
async function gohoubi_request_koujo_k4() {
  const a = era_flag.target; // A：gohoubi_request_koujo_family 分派前置 TARGET = A

  if (era0(`cflag:${a}:504`) == 0) {
    await era.printAndWait(`「既然立了功，我要黄金。最实在的报酬。」`);
  } else if (
    era0(`cflag:${a}:504`) == 1 ||
    era0(`cflag:${a}:504`) == 2 ||
    era0(`cflag:${a}:504`) == 3
  ) {
    // 一整行结构：条件提到语句外当取值、文本留在输出语句里（#625）；
    // 兽名仅 504==1 有词（狗），504==2/3 落空串
    const beast_word = era0(`cflag:${a}:504`) == 1 ? '狗' : '';
    await era.printAndWait(`「拜托了……让我和` + beast_word + `交配吧……！」`);
  } else if (era0(`cflag:${a}:504`) == 4) {
    await era.printAndWait(`「魔王大人，作为奖励，给我一个足够长、足够深的湿吻。」`);
  } else if (era0(`cflag:${a}:504`) == 5) {
    await era.printAndWait(`「……等我凯旋回来，希望能被魔王大人安静地抱上一会儿。」`);
  } else if (era0(`cflag:${a}:504`) == 6) {
    await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「魔王大人，先把精液留着，等我回来验收。」`);
  } else if (era0(`cflag:${a}:504`) == 7) {
    await era.printAndWait(`「我想来一场足够激烈的乱交。把我调教成这样的，可是你。」`);
  } else if (era0(`cflag:${a}:504`) == 8) {
    await era.printAndWait(`「回来之后，我想直接饮下魔王大人的尿液。准许吗？」`);
  } else if (era0(`cflag:${a}:504`) == 9) {
    await era.printAndWait(`「作为战利品，我想收割一个童贞。」`);
  }
}

/**
 * gohoubi_after_koujo_k4：迎击成功后的奖赏口上（TARGET = A）。
 * TFLAG:18 0/1/2 分档；2 内再按 CFLAG:504 0-9 分档。504==5 的 ABL:2 vs
 * ABL:3 两分支同文（模板只写了一条台词，玩家不可区分）；504==9 两分支按
 * ABL 大小分用膣/肛措辞，判定有效。
 */
async function gohoubi_after_koujo_k4() {
  const a = era_flag.target; // A：gohoubi_after_koujo_family 分派前置 TARGET = A

  if (era0('tflag:18') == 0) {
    await era.printAndWait(`「是这样啊……我明白了」`);
  } else if (era0('tflag:18') == 1) {
    await era.printAndWait(`「哼，多谢赏赐。很合心意。」`);
  } else if (era0('tflag:18') == 2) {
    if (era0(`cflag:${a}:504`) == 0) {
      await era.printAndWait(`「金钱永远是最可靠的筹码。」`);
    } else if (era0(`cflag:${a}:504`) == 1) {
      if (era0(`talent:${a}:0`) == 1) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「唔……用后穴与野狗交配……这种失控的快感停不下来！」`,
        );
      } else {
        await era.printAndWait(
          `「唔……与野狗交配的快感……身体根本停不下来！」`,
        );
      }
    } else if (era0(`cflag:${a}:504`) == 2) {
      if (era0(`talent:${a}:0`) == 1) {
        await era.printAndWait(
          `「唔……用后穴承受野猪的冲撞……理智已经停不下来了！」`,
        );
      } else {
        await era.printAndWait(
          `「唔……与猪交配的刺激……身体完全停不下来！」`,
        );
      }
    } else if (era0(`cflag:${a}:504`) == 3) {
      if (era0(`talent:${a}:0`) == 1) {
        await era.printAndWait(
          `「唔……用后穴吞下马匹的巨物……快感彻底失控了！」`,
        );
      } else {
        await era.printAndWait(
          `「唔……与马交配的冲击力……身体根本停不下来！」`,
        );
      }
    } else if (era0(`cflag:${a}:504`) == 4) {
      await era.printAndWait(
        `「哼……和魔王大人接吻时，竟然想起了年少时的旧事。失言了，当没听见吧。」`,
      );
    } else if (era0(`cflag:${a}:504`) == 5) {
      if (era0(`abl:${a}:2`) > era0(`abl:${a}:3`)) {
        await era.printAndWait(
          `「唔……魔王大人，不要停，继续侵犯我吧！」`,
        );
      } else {
        await era.printAndWait(
          `「唔……魔王大人，力道再重一点，继续侵犯我！」`,
        );
      }
    } else if (era0(`cflag:${a}:504`) == 6) {
      await era.printAndWait(
        `「哼……为了喝到魔王大人的精液，我可是拼死活着回来的。」`,
      );
    } else if (era0(`cflag:${a}:504`) == 7) {
      if (era0(`talent:${a}:0`) == 1) {
        await era.printAndWait(`「第一次就这么结束了吗……余兴未尽，还想继续。」`);
      } else {
        await era.printAndWait(`「这就结束了吗……还没到极限，继续吧。」`);
      }
    } else if (era0(`cflag:${a}:504`) == 8) {
      await era.printAndWait(
        `「哼……为了饮下魔王大人的尿液，我可是活着回来了。」`,
      );
    } else if (era0(`cflag:${a}:504`) == 9) {
      if (era0(`abl:${a}:2`) > era0(`abl:${a}:3`)) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「哼，童贞的青涩反应果然很有趣。我的穴道，让你满意吗？${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「哼，童贞的紧绷感果然不一样。我的后穴，让你满意吗？${heart(1)}」`,
        );
      }
    } else {
      // CFLAG:504 超出 0–9 时无台词槽，不输出
    }
  }
}

/**
 * osioski_koujo_k4：迎击失败后的惩罚口上（TARGET = A）。
 * TFLAG:18 0-9 分档（受虐/露出/淫乱等素质分档）。
 */
async function osioski_koujo_k4() {
  const a = era_flag.target; // A：osioski_koujo_family 分派前置 TARGET = A

  if (era0('tflag:18') == 0) {
    await era.printAndWait(`「魔王大人真宽容……下次不会再失败的了！」`);
  } else if (era0('tflag:18') == 1) {
    if (era0(`abl:${a}:21`) >= 3) {
      await era.printAndWait(`「唔……电流窜过神经的刺痛……还不错。」`);
    } else {
      await era.printAndWait(`「唔！电流的麻痹感太干扰判断了……停手！」`);
    }
  } else if (era0('tflag:18') == 2) {
    if (era0(`abl:${a}:17`) >= 4) {
      await era.printAndWait(`「看仔细了……看我如何在你面前毫无保留地自慰。」`);
    } else {
      await era.printAndWait(`「好……好羞耻啊……」`);
    }
  } else if (era0('tflag:18') == 3) {
    if (era0(`abl:${a}:17`) >= 6) {
      await era.printAndWait(`「来！来看吧！……看我不知廉耻，拉屎的样子……！」`);
    } else {
      await era.printAndWait(`「唔……把脸转过去……可恶……」`);
    }
  } else if (era0('tflag:18') == 4) {
    if (era0(`abl:${a}:21`) >= 3) {
      await era.printAndWait(
        `「唔！魔王大人的鞭子力道精准……再重一点也无妨！」`,
      );
    } else {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「唔！……这一鞭的痛感，我记下了！」`);
    }
  } else if (era0('tflag:18') == 5) {
    if (era0(`talent:${a}:88`) == 1 || era0(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「果然还是魔王大人的尿味道更好啊……」`);
    } else {
      await era.printAndWait(`「这……这不是我的爱好……」`);
    }
  } else if (era0('tflag:18') == 6) {
    await era.printAndWait(`「唉……不想做这种事啊……」`);
  } else if (era0('tflag:18') == 7) {
    await era.printAndWait(`「呜……肚子饿了……」`);
  } else if (era0('tflag:18') == 8) {
    await era.printAndWait(
      `「唔……药物把理智全烧干了！魔王大人，别看着了，快点侵犯我！无论是谁、什么东西都行，快点来贯穿我！」`,
    );
  } else if (era0('tflag:18') == 9) {
    await era.printAndWait(`「……好」`);
  }
}

/**
 * gobi_koujo_k4：语尾口上。ARG:0 1-5 各支、0 随机
 * 三选一（RAND:3 → RAND:2）。
 *
 * @param {number} arg_0 语尾编号（ARG:0）
 * @param {(n: number) => number} [rand] RAND:N 随机源
 */
function gobi_koujo_k4(arg_0, rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));

  if (arg_0 == 1) {
    return `罢了。`;
  } else if (arg_0 == 2) {
    return `罢了！`;
  } else if (arg_0 == 3) {
    return `……罢了。`;
  } else if (arg_0 == 4) {
    return `……算是吧。`;
  } else if (arg_0 == 5) {
    return `……之类的。`;
  } else {
    if (rand_n(3) == 0) {
      return `。`;
    } else if (rand_n(2) == 0) {
      return `罢了。`;
    } else {
      return `而已。`;
    }
  }
}

// 口上族接入：本文件每个**有分发路径**的真身都要在下面登记一处（顺序照
// kojo-system.js 的分发表）；漏一处 = 玩家侧看到占位行或不响。文件内直调的
// 真身不在此列（dog_kojo_4 与 colosseum_kojo_4 由 COM 头部检查直调）。范围与
// 接入由 test/kojo-register-coverage.test.js 的「有本体必有 register」契约锁守。
kojo_message_com_family.register(4, kojo_message_com_4);
kojo_append_after_family.register(4, kojo_append_after_4);
kojo_message_palamcng_family.register(4, kojo_message_palamcng_4);
kojo_message_markcng_family.register(4, kojo_message_markcng_4);
self_kojo_family.register(4, self_kojo_k4);
ryouzyoku_kojo_family.register(4, dungeon_ryouzyoku_k4);
ryouzyoku_after_kojo_family.register(4, dungeon_ryouzyoku_after_k4);
benki_koujo_family.register(4, benki_koujo_k4);
dungeon_victory_family.register(4, dungeon_victory_k4);
dungeon_attack_family.register(4, dungeon_attack_k4);
ntr_koujo_family.register(4, (rand, p) => ntr_koujo_k4(p));
exucution_koujo_family.register(4, exucution_koujo_k4);
museum_koujo_family.register(4, museum_koujo_k4);
banishment_koujo_family.register(4, banishment_koujo_k4);
public_exucution_koujo_family.register(4, public_exucution_koujo_k4);
grotesque_koujo_family.register(4, grotesque_koujo_k4);
enterenemy_koujo_family.register(4, enterenemy_koujo_k4);
gohoubi_request_koujo_family.register(4, gohoubi_request_koujo_k4);
gohoubi_after_koujo_family.register(4, gohoubi_after_koujo_k4);
osioski_koujo_family.register(4, osioski_koujo_k4);
gobi_koujo_family.register(4, gobi_koujo_k4);

module.exports = {
  kojo_message_com_4,
  dog_kojo_4,
  kojo_message_palamcng_4,
  kojo_message_markcng_4,
  self_kojo_k4,
  dungeon_ryouzyoku_k4,
  dungeon_ryouzyoku_after_k4,
  benki_koujo_k4,
  dungeon_victory_k4,
  dungeon_attack_k4,
  colosseum_kojo_4,
  ntr_koujo_k4,
  exucution_koujo_k4,
  museum_koujo_k4,
  banishment_koujo_k4,
  public_exucution_koujo_k4,
  grotesque_koujo_k4,
  enterenemy_koujo_k4,
  gohoubi_request_koujo_k4,
  gohoubi_after_koujo_k4,
  osioski_koujo_k4,
  gobi_koujo_k4,
};
