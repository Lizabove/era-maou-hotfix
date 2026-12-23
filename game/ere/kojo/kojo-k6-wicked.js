const { maybe_opener } = require('#/kojo/openers');
const { is_assiplay, player_rod_mode, target_is_male } = require('#/kojo/player-anatomy');
const { dog_ref } = require('#/kojo/dog-ref');
const target = { lazy: true };
/* eslint-disable no-irregular-whitespace, no-dupe-else-if, no-unused-vars */
/**
 * @file 悪女性格口上 K6（issue #237）。
 *
 * 转译初稿 products/kojo/kojo-k6-wicked.js（#107）经逐段复核后移入。
 *
 * == 头部检查（K6 与 K2/K5 不同，逐文件不同） ==
 *
 * kojo_message_com_6 的检查（实测）：
 *   1. ASSI > 0 && ASSIPLAY（助手调教）→ 跳过；
 *   2. TEQUIP:45 && SELECTCOM != 45（口塞）→ 跳过；
 *   3. TFLAG:899（失神）→ 跳过；
 *   4. TALENT:9（崩坏）→ 跳过；
 *   5. TEQUIP:89（兽奸）→ **岔去本文件真身 dog_kojo_6**；
 *   6. TEQUIP:55（死斗场）→ **岔去本文件真身 colosseum_kojo_6**。
 * **无 TEQUIP:90 头部检查**（触手只在 COM 6 内部出现）。
 *
 * == 状态机（CFLAG:301～400，个位数推进） ==
 *
 * 各 SELECTCOM 分支按「初めて → 淫乱(76) → 爱慕(85) → 刻印/顺从分档 →
 * それ以外」取首个命中；FLAG:7 == 2（默认）时 CFLAG 上限被旁路、同支
 * 每次出声；FLAG:7 == 1 时逐阶段各出一次声。
 *
 * SELL_MATURO_K0 成熟出售真身已随 #338 接通。
 *
 * == self_kojo_k6（调教后独处独白）加厚（2026-10-17，B 类） ==
 *
 * 143 → **200** 条，只做两件事，**没动任何逻辑**（判据 / 阈值 / 置位值原样）：
 *   ① 同处多变体：原单句 → `rand_n(N) === 0` 级联（本文件 dungeon_victory /
 *      benki 的自有写法），**原句固定留在第 1 支**，后面 1-2 条是新的；
 *      多句支只把台词 / 旁白各自成池，原句一条不删。
 *   ② 补未覆盖状态：妊娠发觉（11）/ 生产（12）缺的 `妊娠相手 === 4`（迷宫客）
 *      与 `=== 6`（怪物）、`talent:85` 在 `=== 4`（调教后性交）/ `=== 5`（夜袭）
 *      的兜底缺口、`=== 13` 无 153/154 的兜底，以及**全库 22 份都缺**的
 *      `=== 15`（寿命延长；唯一真调用点 page-shop-labo.js:1550，买寿命后
 *      `with_self_kojo(15, SELF_KOJO)`），按 talent:85 / 76 / 兜底分档。
 *
 * 逐支条数（1/2/3/4/5/6/11/12/13/14/15/999/998）：
 *   13/14/14/6/5/12/34/36/4/1/—/2/2
 *   → 21/19/18/12/9/16/38/40/9/3/6/5/4（合 200）。
 */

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
// 本项目新增 play（COM136–159）的 K6（恶女）专属口上。见该模块文件头。
const { kojo_newplay_6 } = require('#/kojo/kojo-newplay-k6');
const {
  kojo_thicken_6,
  kojo_append_after_6,
} = require('#/kojo/kojo-k6-thicken');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const {
  peek_aftertrain_q,
  peek_aftertrain_s,
} = require('#/event/event-aftertrain');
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
    scf,
    view,
    kojo,
  };
}

// EVENTTRAIN #PRI 档：存在标志 + 总开关补 0
on(
  'EVENTTRAIN',
  () => {
    game.kojo.口上存在_6 = 1; // FLAG:106 = 1（K6 口上存在标志）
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
    game.kojo.口上存在_6 = 0;
  },
  TIER.LATER,
);

async function eventtrain_k6(rand) {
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
    master_name,
    sc,
    scf,
    view,
    kojo,
  } = bind_ctx(rand);
  if (game.kojo.口上开关 <= 0) {
    return 0;
  }
  if ((era.get(`talent:${target}:166`) || 0) !== 1) {
    return 0;
  }

  if ((era.get(`cflag:${target}:9387`) || 0) > 0) {
    if (kojo.初调教 === 0) kojo.初调教 = 1;
    return 0;
  }
  if (kojo.初调教 === 0) {
    era.drawLine();

    if ((era.get(`talent:${target}:314`) || 0) === 1) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「看什么看？没见过落单的精灵，还是眼珠子长歪了？」`);
      await era.printAndWait(
        `${target_name}冷眼打量着${player_name}，眉梢挑起，半点没有寻常精灵的温顺。`,
      );
      await era.printAndWait(`这种眼神带刺的货色，怕是没那么容易低头。`);
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
    } else if ((era.get(`talent:${target}:314`) || 0) === 2) {
      await era.printAndWait(`「再往前凑半步试试？信不信我先咬断你的咽喉再谈价码。」`);
      await era.printAndWait(
        `${target_name}压低重心，盯着${player_name}的喉结冷笑了一声。`,
      );
      await era.printAndWait(`这头牙尖嘴利的狼，想要驯服得费点手段。`);
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
    } else if ((era.get(`talent:${target}:314`) || 0) === 3) {
      await era.printAndWait(
        `「不如把你这身魔王权能过户给我，你去城里刷一辈子马桶，这笔买卖挺划算吧？」`,
      );
      await era.printAndWait(
        `${target_name}抱起双臂，用审视待宰肥羊的眼神冷冷睨着${player_name}。`,
      );
      await era.printAndWait(`这只傲慢的吸血鬼骨头硬得很，看来得好好磨一磨。`);
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
    } else if ((era.get(`talent:${target}:314`) || 0) === 4) {
      await era.printAndWait(
        `「你就是那位大名鼎鼎的魔王？哈，这副寒酸卖相，传出去也不怕让人笑掉大牙。」`,
      );
      await era.printAndWait(
        `${target_name}嗤笑一声，眼底满是轻蔑，直勾勾盯着${player_name}。`,
      );
      await era.printAndWait(
        `稍一分神，身为无头骑士的她便直接把头颅甩了过来，险些撞个正着。`,
      );
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
    } else if ((era.get(`talent:${target}:314`) || 0) === 5) {
      await era.printAndWait(
        `「就凭你这点成色，要不是${sc()}先折在那些废物手里，哪轮得到你捡便宜！」`,
      );
      await era.printAndWait(`${target_name}咬紧牙关，眼里翻涌着不甘与算计。`);
      await era.printAndWait(`能把这么一头桀骜的龙人折服在身下，想必会相当有意思。`);
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
    } else if ((era.get(`talent:${target}:314`) || 0) === 6) {
      await era.printAndWait(
        `「反正天界那帮老顽固容不下我，你这边开价够高的话，勉强跟着混也不是不行。」`,
      );
      await era.printAndWait(
        `顶着天使的皮囊，${target_name}说起叛逃的话来却面不改色，活像在谈一桩生意。`,
      );
      await era.printAndWait(
        `如此嚣张跋扈的天使，必须从身到心彻底压服才行。`,
      );
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
    } else if ((era.get(`talent:${target}:314`) || 0) === 9) {
      await era.printAndWait(
        `${target_name}是被强行改造成魔族的。见${player_name}这个始作俑者走近，她脸色骤冷，眼神像刀子一样刮了过来。`,
      );
      await era.printAndWait(
        `「变成魔族倒是无所谓，至少比以前耐折腾。不过，先把我身上这些碍事的破玩意儿解开！」`,
      );
      await era.printAndWait(
        `「要是${sc()}把你掀翻了，这魔王位子是不是就归我坐？哈，听着挺合算嘛。」`,
      );
      await era.printAndWait(
        `可刻进血脉的魔族本能压制住了她的反抗，面对魔族之王，她连抬手的力气都被死死锁住。`,
      );
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;

      // CFLAG:370  = 1（变量语义：CFLAG 族，370）
      kojo.魔族化 = 1;
    } else if ((era.get(`talent:${target}:314`) || 0) === 10) {
      await era.printAndWait(
        `「行吧，落你手里认栽。只要每天管饱且不克扣伙食，我就先老实配合一阵，成交？」`,
      );
      await era.printAndWait(`${target_name}眼珠一转，竟直接跟${player_name}谈起了待遇条件。`);
      await era.printAndWait(`霍比特人这副精打细算的务实劲头，倒让人有些哭笑不得。`);
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
    } else if ((era.get(`talent:${target}:314`) || 0) === 11) {
      await era.printAndWait(`「放我走，拿我名下的矿脉抵账！这买卖你怎么算都不亏！」`);
      await era.printAndWait(
        `身为矮人的${target_name}张口就拿金矿开价，可${player_name}根本没把这种空头支票当回事。`,
      );
      await era.printAndWait(`比起虚无缥缈的矿山，眼前这个矮人的身体才更值钱。`);
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
    } else {
      if (rand_n(10) === 0) {
        await era.printAndWait(
          `「喂！你想干什么！眼睛怎么发沉……放手！你这下作东西，${sc()}绝不会任你摆布！」`,
        );
      } else {
        await era.printAndWait(
          `「喂！你想干什么！眼睛怎么发沉……放开我，你这无耻之徒！」`,
        );
      }
      await era.printAndWait(
        `${target_name}满嘴粗鄙算计，半点没有世人口中勇者的体面，要彻底驯服怕是不易。`,
      );
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
      return 1;
    }
  } else if (
    kojo.初调教 < 5 &&
    kojo.魔族化 === 0 &&
    (era.get(`talent:${target}:314`) || 0) === 9 &&
    (era.get(`talent:${target}:85`) || 0) === 0 &&
    (era.get(`talent:${target}:76`) || 0) === 0
  ) {
    await era.printAndWait(
      `历经反复改造才沦为魔族的${target_name}，一见${player_name}进门，嘴角便绷成一条冷硬的直线。`,
    );
    await era.printAndWait(
      `「该死……全拜你所赐，我才落到这副田地！」`,
    );
    await era.printAndWait(
      `「少得意，早晚找个空子把你拉下来自己坐这把交椅！现在，给我滚出去！」`,
    );
    await era.printAndWait(
      `嘴上叫嚣得凶狠，身体却在本能地向魔族之王臣服，连挪动半步都做不到。`,
    );

    // CFLAG:370  = 2（变量语义：CFLAG 族，370）
    kojo.魔族化 = 2;
    return 1;
  } else if (kojo.初调教 >= 1 && kojo.NTR再捕获 === 1) {
    if (
      era.get(`talent:${target}:85`) ||
      0 ||
      era.get(`talent:${target}:76`) ||
      0
    ) {
      era.drawLine();
      await era.printAndWait(
        `「咳，我回来了。别摆那张臭脸，${sc()}不过是在外头转了一圈，又没少块肉，大惊小怪什么？」`,
      );
      await era.printAndWait(
        `${target_name}满不在乎地挑起眉梢，那副理直气壮的架势活像夜不归宿还倒打一耙的恶妻。`,
      );
      await era.printAndWait(
        `「喏，狂王托我带回来的水晶球。里头全是那家伙胡说八道，赶紧砸了，别当真！」`,
      );

      // CFLAG:650  = 0（变量语义：CFLAG 族，650）
      kojo.NTR再捕获 = 0;
    } else {
      era.drawLine();
      await era.printAndWait(
        `「兜了一圈还是回来了。狂王那头规矩太多，细算下来，还是你这儿待着更合算。」`,
      );
      await era.printAndWait(`${target_name}回想起背叛的始末，非但没有半分愧疚，反而勾起嘴角冷笑起来。`);

      // CFLAG:650  = 0（变量语义：CFLAG 族，650）
      kojo.NTR再捕获 = 0;
    }
    return 1;
  } else if (kojo.初调教 < 2 && (era.get(`mark:${target}:2`) || 0) === 1) {
    era.drawLine();
    await era.printAndWait(
      `「硬碰硬占不到便宜……逃不掉的话，先顺着这家伙的意思糊弄过去再找机会。」`,
    );
    await era.printAndWait(
      `${target_name}垂下眼帘飞快盘算着，再抬头看向${player_name}时，锋芒已收敛了不少。`,
    );
    // CFLAG:201  = 2（变量语义：CFLAG 族，201）
    kojo.初调教 = 2;
    return 1;
  } else if (kojo.初调教 < 3 && (era.get(`mark:${target}:2`) || 0) === 2) {
    era.drawLine();
    await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「啧，明明是个讨厌鬼，怎么腿脚反倒不听使唤了……${sc()}真是疯了……」`);
    await era.printAndWait(
      `${player_name}缓步逼近，${target_name}嘴上硬撑，脚下却一步步往后退去。`,
    );
    await era.printAndWait(`「别过来……别再靠近了！我可没打算……没打算盼着你碰我……」`);
    await era.printAndWait(
      `后背抵上冰冷的墙壁，退无可退的${target_name}指尖发紧，肩膀止不住地轻颤。`,
    );
    // CFLAG:201  = 3（变量语义：CFLAG 族，201）
    kojo.初调教 = 3;
    return 1;
  } else if (
    kojo.初调教 < 4 &&
    (era.get(`mark:${target}:2`) || 0) === 3 &&
    (era.get(`talent:${target}:85`) || 0) === 0
  ) {
    era.drawLine();
    await era.printAndWait(`「哈……行了，算你赢。再犟下去也没意思，我认栽了。」`);
    await era.printAndWait(
      `${target_name}走到${player_name}身前，干脆利落地屈膝跪下。`,
    );
    await era.printAndWait(
      `「以前那些硬话就当没说过……从今往后，你说了算，总行了吧？」`,
    );
    await era.printAndWait(
      `眼角泛着不甘却彻底服软的泪光，${target_name}低下头，将额头几乎贴到了${player_name}的脚背上。`,
    );
    // CFLAG:201  = 4（变量语义：CFLAG 族，201）
    kojo.初调教 = 4;
    return 1;
  } else if (
    kojo.初调教 < 5 &&
    (era.get(`talent:${target}:85`) || 0) === 0 &&
    (era.get(`talent:${target}:76`) || 0) === 1 &&
    (era.get(`talent:${target}:314`) || 0) !== 9
  ) {
    era.drawLine();
    await era.printAndWait(`${target_name}大大方方地敞开双腿，斜睨着你，嘴角挂着挑衅的笑。`);
    await era.printAndWait(
      `「别光站着看啊，${sc()}都摆好架势了。有本事就过来，狠狠把人干服气了再说！」`,
    );
    await era.printAndWait(`滚烫的舌尖舔过唇角，吐出的字句直白又露骨。`);
    await era.printAndWait(`昔日那股高傲拒人的刺头劲儿，如今全化作了赤裸裸的索求。`);
    // CFLAG:201  = 5（变量语义：CFLAG 族，201）
    kojo.初调教 = 5;
    return 1;
  } else if (
    (era.get(`talent:${target}:314`) || 0) === 9 &&
    kojo.初调教 < 6 &&
    (era.get(`talent:${target}:85`) || 0) === 0 &&
    (era.get(`talent:${target}:76`) || 0) === 1
  ) {
    era.drawLine();

    if (kojo.魔族化 === 1) {
      await era.printAndWait(
        `被改造成魔族又历经反复调教，${target_name}早已彻底放开了矜持。`,
      );
      await era.printAndWait(
        `魔族特有的瞳孔里泛着贪婪的水光，光盯着你的裤裆，腿间就已湿滑不堪，双腿不安分地互相摩挲。`,
      );
      await era.printAndWait(`「别磨蹭了，赶紧掏出来！再憋下去我可要自己动手抢了！」`);

      if ((era.get(`talent:${target}:0`) || 0) === 1) {
        await era.printAndWait(
          `「来啊，把${sc()}这层碍事的膜直接捅穿！管他什么章法，先喂饱${sc()}下面这张嘴再说！」`,
        );
        await era.printAndWait(`${target_name}眼尾泛红，克制不住涌上来的情欲，声音里带着焦躁的渴求。`);
      }
      await era.printAndWait(
        `${target_name}直接扑进${player_name}怀里，伸出湿热的舌尖肆无忌惮地舔过脸颊。`,
      );
      await era.printAndWait(
        `「受不了了……这股味儿真要命……魔王大人的汗，比什么春药都烈，脑子全烧空了！${heart(1)}」`,
      );
      await era.printAndWait(
        `「你这根大家伙，越看越让人眼馋……乖乖坐好，让我好好伺候你一回！${heart(3)}」`,
      );
      await era.printAndWait(`从前那副不可一世的嘴硬模样，此刻已荡然无存。`);
      // CFLAG:201  = 6（变量语义：CFLAG 族，201）
      kojo.初调教 = 6;
      return 1;
    } else if (kojo.魔族化 === 2) {
      await era.printAndWait(
        `彻底适应魔族之躯后，${target_name}在反复调教下已完全沉溺于情欲之中。`,
      );
      await era.printAndWait(
        `她那双魔族眼眸亮得骇人，视线锁死在你两腿之间，大腿内侧泛着湿意，焦躁地互相磨蹭。`,
      );
      await era.printAndWait(`「还愣着干嘛？赶紧拿出来喂我，难不成要我跪着求你？」`);

      if ((era.get(`talent:${target}:0`) || 0) === 1) {
        await era.printAndWait(
          `「趁现在把${sc()}的处女膜一并捅破吧！留着又不能换钱，不如痛快把${sc()}干爽了！」`,
        );
        await era.printAndWait(`${target_name}眼角挤出几滴生理性的泪水，喘着粗气催促不停。`);
      }
      await era.printAndWait(
        `${target_name}愈发按捺不住，一把箍住${player_name}的脖颈，舌头滚烫地顺着下颌舔舐上去。`,
      );
      await era.printAndWait(
        `「糟了……这味道太上头……魔王大人身上的味儿一闻就腿软，根本停不下来！${heart(1)}」`,
      );
      await era.printAndWait(
        `「这根硬邦邦的家伙，我可要独吞了……别乱动，看我怎么榨干你！${heart(3)}」`,
      );
      await era.printAndWait(`昔日盛气凌人的戒备早已烟消云散，只剩贪婪的享乐。`);
      // CFLAG:201  = 6（变量语义：CFLAG 族，201）
      kojo.初调教 = 6;
      return 1;
    } else {
      await era.printAndWait(
        `「哈啊……魔王大人，光站你边上，浑身就像灌满了魔力一样发烫……真带劲！${heart(1)}」`,
      );
      await era.printAndWait(
        `化为魔族的${target_name}在屋里烦躁地踱着步，受魔王魔力牵引，脚边竟滴落了一串亮晶晶的水渍。`,
      );
      await era.printAndWait(
        `察觉到她的异样，${player_name}故意逸散出一缕魔力，看着${target_name}咬唇强撑着将其尽数吞下。`,
      );
      await era.printAndWait(
        `「这具新身体简直太合算了！${heart(3)} 干脆把${sc()}彻底收作私产吧，这笔账怎么算都是我赚！」`,
      );
      await era.printAndWait(
        `${target_name}舔了舔嘴唇，对成为魔族后的快感显得格外满意。`,
      );

      if ((era.get(`talent:${target}:0`) || 0) === 0) {
        await era.printAndWait(
          `话音未落，${target_name}便勾唇一笑，大大方方地敞开双腿，双手托住腿弯朝${player_name}挑衅般展示。`,
        );
        await era.printAndWait(
          `「跟脱胎换骨一样痛快……别客气，把魔王大人那股浓东西全灌进魔族的${sc()}里吧！${heart(1)}」`,
        );
      }
      // CFLAG:201  = 6（变量语义：CFLAG 族，201）
      kojo.初调教 = 6;
      return 1;
    }
  } else if (
    kojo.初调教 < 7 &&
    (era.get(`talent:${target}:85`) || 0) === 1 &&
    (era.get(`talent:${target}:314`) || 0) !== 9
  ) {
    era.drawLine();
    await era.printAndWait(`${target_name}熟稔地靠进你怀里，指尖卷着衣襟，语气没了往日的尖锐。`);
    await era.printAndWait(
      `「以前是我眼瞎，没看清你这尊真佛。行了，以后${sc()}站你这边，你说往东我绝不往西。」`,
    );
    await era.printAndWait(`她眼眶泛红，偏偏嘴角还挂着带刺的弧度，倒显得格外动人。`);
    await era.printAndWait(`曾经那股尖刻拒人的劲儿，如今已化作了心甘情愿的亲近。`);
    // CFLAG:201  = 7（变量语义：CFLAG 族，201）
    kojo.初调教 = 7;
    return 1;
  } else if (
    (era.get(`talent:${target}:314`) || 0) === 9 &&
    kojo.初调教 < 8 &&
    (era.get(`talent:${target}:85`) || 0) === 1 &&
    (era.get(`talent:${target}:76`) || 0) === 0
  ) {
    era.drawLine();

    if (kojo.魔族化 === 1) {
      await era.printAndWait(
        `化作魔族并历经调教后，${target_name}彻底收起了浑身的尖刺。`,
      );
      await era.printAndWait(
        `「跟了你这尊大靠山，${sc()}可不打算再挪窝了。往后魔王大人身边的位置，得给我留一个！${heart(1)}」`,
      );
      await era.printAndWait(
        `她干脆利落地屈膝俯身，红唇印在身为魔王的${player_name}脚背上，落下一记郑重的誓约之吻。`,
      );
      await era.printAndWait(`「啧，心跳快得不像话……被你吃得死死的，真不甘心啊！${heart(1)}」`);

      if ((era.get(`talent:${target}:0`) || 0) === 1) {
        await era.printAndWait(
          `「把${sc()}留到今天的头一回送给你当见面礼。收了这份厚礼，以后可不许亏待我！♪」`,
        );
        await era.printAndWait(`${target_name}伏在${player_name}脚边，仰起脸，眼底带着明目张胆的讨赏意味。`);
      }
      // CFLAG:201  = 8（变量语义：CFLAG 族，201）
      kojo.初调教 = 8;
      return 1;
    } else if (kojo.魔族化 === 2) {
      await era.printAndWait(
        `接受魔族之躯后，${target_name}早已彻底倒向了魔王这一边。`,
      );
      await era.printAndWait(
        `「算${sc()}栽在你手里了，魔王大人。从今往后我替你办事，你也得把我留在身边宠着！${heart(1)}」`,
      );
      await era.printAndWait(
        `她利落地跪下身，低头亲吻了魔王${player_name}的脚背，以魔族之礼定下效忠之约。`,
      );
      await era.printAndWait(`「心跳这么吵，真是丢人……全赖你本事太大！${heart(1)}」`);

      if ((era.get(`talent:${target}:0`) || 0) === 1) {
        await era.printAndWait(
          `「${sc()}攒了这么久的初次就归你了。拿了这么贵重的礼，回头可得加倍疼我！♪」`,
        );
        await era.printAndWait(`${target_name}单膝伏在${player_name}身前，仰头催促，眼神亮得惊人。`);
      }
      // CFLAG:201  = 8（变量语义：CFLAG 族，201）
      kojo.初调教 = 8;
      return 1;
    } else {
      await era.printAndWait(
        `「切……当初明明是冲着要魔王大人的命来的，结果反倒把自己搭进去了，真是赔本买卖。」`,
      );
      await era.printAndWait(
        `已是魔族之身的${target_name}坐在床沿，晃着小腿，神情似叹非叹。`,
      );
      await era.printAndWait(
        `「不过嘛，细算下来也不亏。反正现在，我也离不开魔王大人了。♪」`,
      );
      await era.printAndWait(`${target_name}忽然起身勾住${player_name}的脖颈，主动送上了一个绵长热烈的吻。`);

      if ((era.get(`talent:${target}:0`) || 0) === 1) {
        await era.printAndWait(
          `「喂，择日不如撞日，把我的初次也一并收了吧！省得我整天惦记着这茬！」`,
        );
        await era.printAndWait(
          `${target_name}眼波一转，笑盈盈地贴近，双腿很快便与${player_name}的腿和尾巴缠在了一处。`,
        );
      }
      // CFLAG:201  = 8（变量语义：CFLAG 族，201）
      kojo.初调教 = 8;
      return 1;
    }
  } else if ((era.get(`talent:${target}:9`) || 0) === 1 && kojo.初调教 < 9) {
    era.drawLine();
    await era.printAndWait(
      `${target_name}眼神涣散，指尖无意识地反复刮擦着冰冷的墙面。`,
    );
    await era.printAndWait(`「放我出去……我要出去……快放我出去啊……呜……」`);
    await era.printAndWait(`${target_name}的精神已彻底失常，短时间内怕是难以复原。`);
    // CFLAG:201  = 9（变量语义：CFLAG 族，201）
    kojo.初调教 = 9;
    return 1;
  } else if (era_flag.assi < 0) {
    await k6_kojo2(rand_n); // CALL K6_KOJO2
  } else if (assi === 17) {
    era.drawLine();
    if (era.get(`talent:${assi}:165`) || 0) {
      if (kojo.简易助手_0 === 0) {
        if ((era.get(`talent:${target}:9`) || 0) === 1) {
          text_style.push_manual(text_style.COLORS.memory); // SETCOLOR 255,204,255
          await era.printAndWait(
            `『咦？主人，这人看起来已经被彻底玩坏了呢。』`,
          );
          text_style.pop_manual(); // RESETCOLOR
          await era.printAndWait(
            `确实如此，${target_name}眼神空洞，只呆呆盯着${assi_name}，毫无反应。`,
          );
        } else if (
          (era.get(`talent:${target}:76`) || 0) === 1 &&
          kojo.初调教 >= 5
        ) {
          await era.printAndWait(
            `${player_name}领着${assi_name}来看${target_name}，两人居高临下地打量着${target_name}，肆意品评。`,
          );
          await era.printAndWait(
            `「呵，原来你好这口？眼光挺刁钻嘛，不过看着倒也不让人讨厌。♪」`,
          );
          await era.printAndWait(
            `${target_name}还以为今天是让自己欺负${assi_name}，${player_name}却笑着点破：今天由${assi_name}来调教她。`,
          );
          await era.printAndWait(
            `「哈？让这小鬼来调教${sc()}？别开玩笑了，喂，你别过来！」`,
          );
          await era.printAndWait(
            `${assi_name}趁她愣神，飞快欺身而上，一把将${target_name}扑倒在地。`,
          );
          text_style.push_manual(text_style.COLORS.memory); // SETCOLOR 255,204,255
          await era.printAndWait(
            `『嘻嘻♪……就是这样哦，主人亲自下的令。姐姐难不成还想反抗我吗？』`,
          );
          text_style.pop_manual(); // RESETCOLOR
          await era.printAndWait(
            `房间里很快响起了${target_name}半是惊慌半是兴奋的叫喊声。`,
          );
        } else if (
          (era.get(`talent:${target}:85`) || 0) === 1 &&
          kojo.初调教 >= 7
        ) {
          await era.printAndWait(
            `${player_name}带着${assi_name}一同来到${target_name}面前。`,
          );
          await era.printAndWait(
            `「啧，居然还带了帮手来？魔王大人，你可别顾着新鲜就冷落了${sc()}啊。」`,
          );
          await era.printAndWait(
            `${target_name}轻哼一声，锐利的目光在${player_name}与${assi_name}之间来回逡巡。`,
          );
          await era.printAndWait(`「话先说在前头，你原来喜欢这种类型的小鬼？」`);
          if (
            (era.get(`talent:${assi}:85`) || 0) === 1 ||
            (era.get(`talent:${assi}:76`) || 0) === 1
          ) {
            text_style.push_manual(text_style.COLORS.memory); // SETCOLOR 255,204,255
            await era.printAndWait(
              `『别吃醋嘛，我和姐姐一样都受主人疼爱哦。今天主人可是吩咐由我来伺候姐姐的！』`,
            );
            text_style.pop_manual(); // RESETCOLOR
            await era.printAndWait(
              `${assi_name}笑嘻嘻地说着，趁${target_name}分神之际猛地将她推倒。`,
            );
          } else {
            text_style.push_manual(text_style.COLORS.memory); // SETCOLOR 255,204,255
            await era.printAndWait(
              `『放心啦，大家都是主人一手调教出来的。主人说了，今天把你当成给我的奖品呢！』`,
            );
            text_style.pop_manual(); // RESETCOLOR
            await era.printAndWait(
              `${assi_name}话音未落，便利落地将${target_name}按倒在地上。`,
            );
          }
        } else {
          await era.printAndWait(
            `见${player_name}带着${assi_name}进门，${target_name}冷哼一声，直接扭开了脸。`,
          );
          await era.printAndWait(
            `「带这么个小鬼过来凑什么热闹？${sc()}可没闲工夫陪小孩子过家家！」`,
          );
          await era.printAndWait(
            `${assi_name}毫不客气地掰过${target_name}的脸，反手就是一记响亮的耳光。`,
          );
          await era.printAndWait(`「嘶……好痛！你这小疯子，凭什么动${sc()}……」`);
          await era.printAndWait(
            `${assi_name}一把捏住${target_name}的下巴，凑近她耳边笑眯眯地开口。`,
          );
          text_style.push_manual(text_style.COLORS.memory); // SETCOLOR 255,204,255
          await era.printAndWait(
            `『喂喂，尊贵的勇者大人♪ 主人准许我今天随便调教你哦，你要是不老实，我可要下重手了！♪』`,
          );
          text_style.pop_manual(); // RESETCOLOR
        }
        // CFLAG:202  = 1（变量语义：CFLAG 族，202）
        kojo.简易助手_0 = 1;
        return 1;
      } else if (kojo.简易助手_0 === 1 && game.kojo.口上开关 === 2) {
        if ((era.get(`talent:${target}:9`) || 0) === 1) {
          text_style.push_manual(text_style.COLORS.memory); // SETCOLOR 255,204,255
          await era.printAndWait(`『彻底坏掉的玩具，真是半点意思也没有啊。』`);
          text_style.pop_manual(); // RESETCOLOR
          await era.printAndWait(
            `${assi_name}撇撇嘴，揪住${target_name}的头发往上一提，似乎正盘算着怎么找乐子。`,
          );
        } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
          await era.printAndWait(
            `「又是你这小鬼……今天又想折腾${sc()}什么花样……」`,
          );
          await era.printAndWait(
            `${target_name}想起上次被${assi_name}「温柔」折磨的经历，耳根立刻烧得通红。`,
          );
          text_style.push_manual(text_style.COLORS.memory); // SETCOLOR 255,204,255
          await era.printAndWait(
            `『猜对啦，姐姐今天的反应还是这么好玩！♪』`,
          );
          text_style.pop_manual(); // RESETCOLOR
          await era.printAndWait(
            `${assi_name}露出与其外表极不相称的妖冶笑容，指尖慢悠悠地抚过${target_name}的发丝。`,
          );
          await era.printAndWait(`「${scf()}，${sc()}才没有……别乱摸……唔！」`);
          await era.printAndWait(`${target_name}嘴上硬撑，身子却诚实地抖了起来。`);
        } else if ((era.get(`talent:${target}:76`) || 0) === 1) {
          await era.printAndWait(
            `「啧，怎么又来了……这次还想对${sc()}用上次那套吗？」`,
          );
          await era.printAndWait(
            `${target_name}回想起上次被${assi_name}「激烈」折腾的滋味，脸颊立刻染上一层潮红。`,
          );
          text_style.push_manual(text_style.COLORS.memory); // SETCOLOR 255,204,255
          await era.printAndWait(
            `『没错哦，就想再听听姐姐叫得那么好听才过来的！♪』`,
          );
          text_style.pop_manual(); // RESETCOLOR
          await era.printAndWait(
            `${assi_name}按住${target_name}的肩膀，探出舌尖细细舔过她的唇瓣。`,
          );
          text_style.push_manual(text_style.COLORS.memory); // SETCOLOR 255,204,255
          await era.printAndWait(
            `『哈哈，趁主人还没动手，先送姐姐一份大礼吧！♪』`,
          );
          text_style.pop_manual(); // RESETCOLOR
          await era.printAndWait(`话音刚落，${target_name}便被一把推倒在地。`);
          await era.printAndWait(
            `「拿这小鬼真没办法……${scf()}，${sc()}要扛不住了……${heart(1)}」`,
          );
          await era.printAndWait(
            `就在${player_name}眼皮底下，${target_name}与${assi_name}很快纠缠成了一团。`,
          );
        } else {
          await era.printAndWait(`「该死……怎么又是你这小混蛋！快滚开！」`);
          await era.printAndWait(
            `${target_name}想起上次与${assi_name}交合的屈辱，咬牙切齿地咒骂起来。`,
          );
          text_style.push_manual(text_style.COLORS.memory); // SETCOLOR 255,204,255
          await era.printAndWait(
            `『哈哈，别装凶啦姐姐！今天我也来好好满足你，保证把你灌得满满当当！♪』`,
          );
          text_style.pop_manual(); // RESETCOLOR
          await era.printAndWait(
            `${target_name}还没来得及还手，就被${assi_name}干脆利落地扑倒在地。`,
          );
        }
        return 1;
      }
    }
  } else {
    await k6_kojo2(rand_n); // CALL K6_KOJO2
  }
}

// k6_kojo2

async function k6_kojo2(rand) {
  const {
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
  } = bind_ctx(rand);

  if ((era.get(`talent:${target}:9`) || 0) === 1 && game.kojo.口上开关 === 2) {
    era.drawLine();
    await era.printAndWait(`「……别碰……别过来……」`);
    await era.printAndWait(
      `神志已经失常的${target_name}眼神涣散，指望她给出像样的反应是不可能了。`,
    );
    return 1;
  } else if (
    (era.get(`mark:${target}:3`) || 0) === 3 &&
    game.kojo.口上开关 === 2
  ) {
    if (
      (era.get(`mark:${target}:2`) || 0) === 3 &&
      (era.get(`mark:${target}:3`) || 0) === 3 &&
      (era.get(`talent:${target}:85`) || 0) === 0 &&
      (era.get(`talent:${target}:76`) || 0) === 0
    ) {
      era.drawLine();
      await era.printAndWait(`「哼，想上就赶紧上吧！省得摆那副假惺惺的架势让人倒胃口！」`);
      await era.printAndWait(`${target_name}大咧咧地仰面摊在床上，满脸不屑地挑衅道。`);
    } else {
      era.drawLine();
      await era.printAndWait(`「有种就现在杀了我，少在这儿装模作样。」`);
      await era.printAndWait(
        `${target_name}眯起双眼，像盯着仇敌一样冷冷刮了${player_name}一眼。`,
      );
    }
    return 1;
  } else if (
    (era.get(`mark:${target}:2`) || 0) === 0 &&
    game.kojo.口上开关 === 2
  ) {
    era.drawLine();
    await era.printAndWait(`「少拿你那套来糊弄人，废物东西。」`);
    await era.printAndWait(`${target_name}不耐烦地啧了一声，冷眼睨着${player_name}。`);
    return 1;
  } else if (
    (era.get(`mark:${target}:2`) || 0) === 1 &&
    game.kojo.口上开关 === 2
  ) {
    era.drawLine();
    await era.printAndWait(`「嘁，听不懂人话么？再怎么折腾，我也不会照你说的办！」`);
    await era.printAndWait(`${target_name}嘴上硬撑，攥紧床单的指节却透出几分露怯。`);
    return 1;
  } else if (
    (era.get(`mark:${target}:2`) || 0) === 2 &&
    game.kojo.口上开关 === 2
  ) {
    era.drawLine();
    await era.printAndWait(`「就到这儿为止吧……再得寸进尺，我可不会乖乖买账。」`);
    await era.printAndWait(`${target_name}抱紧双臂，眉头紧锁，语气里已带了几分讨价还价的松动。`);
    return 1;
  } else if (
    (era.get(`mark:${target}:2`) || 0) === 3 &&
    (era.get(`talent:${target}:85`) || 0) === 0 &&
    (era.get(`talent:${target}:76`) || 0) === 0 &&
    game.kojo.口上开关 === 2
  ) {
    era.drawLine();
    await era.printAndWait(`「要开始了？行吧，随你折腾。」`);
    await era.printAndWait(
      `${target_name}权衡了半秒，干脆利落地环住${player_name}，摆出了配合的姿态。`,
    );
    return 1;
  } else if (
    (era.get(`talent:${target}:76`) || 0) === 1 &&
    game.kojo.口上开关 === 2
  ) {
    era.drawLine();

    if (rand_n(3) === 0) {
      await era.printAndWait(`${target_name}干脆地趴伏在床榻上，故意朝你翘高臀部。`);
      await era.printAndWait(`「别磨蹭了，赶紧过来……下面早憋不住了！」`);
      await era.printAndWait(`你轻踢了一下她的臀侧，随即展开了今天的调教。`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`${target_name}一见你进门，便利落地滑跪到脚边。`);
      await era.printAndWait(`「看你的兴致咯……今天打算怎么赏${sc()}，还是狠狠罚一顿？」`);
      await era.printAndWait(`她仰起脸，眼底毫不掩饰地翻涌着贪婪的欲色。`);
    } else {
      await era.printAndWait(`${target_name}干脆利落地掰开双臀，大大方方地亮出湿润的私处。`);
      await era.printAndWait(
        `「${sc()}也就这点出息了，躺你身下连算盘都打不动……记着，玩爽了你可得兜底！♪」`,
      );
      await era.printAndWait(`那副直白放荡的笑意里，早已寻不见半点当初的尖刻敌意。`);
    }
    return 1;
  } else if (
    (era.get(`talent:${target}:85`) || 0) === 1 &&
    game.kojo.口上开关 === 2
  ) {
    era.drawLine();

    if (rand_n(3) === 0) {
      await era.printAndWait(`「今天又攒了什么新鲜花样来折腾${sc()}？♪」`);
      await era.printAndWait(`${target_name}眼波一转，熟门熟路地自己做好了迎合的准备。`);
      await era.printAndWait(
        `「${sc()}浑身上下早刻满魔王大人的记号了，跑都跑不掉咯。${heart(1)}」`,
      );
    } else if (rand_n(2) === 0) {
      await era.printAndWait(
        `「迟到了哦，魔王大人……不过看在你平时手艺不错的份上，这次就先不跟你算账了。」`,
      );
      await era.printAndWait(`${target_name}轻撇嘴角，眼底却亮晶晶的，满是藏不住的期待。`);
      await era.printAndWait(
        `「别光站着呀，快开始吧……${sc()}的肚子里面早就馋得直跳了。${heart(1)}」`,
      );
    } else {
      await era.printAndWait(`「来得正好，魔王大人！♪」`);
      await era.printAndWait(`${target_name}笑盈盈地拨开鬓边碎发，自来熟地迎了上来。`);
      await era.printAndWait(
        `「一想到今天又能从魔王大人这儿讨到甜头，${sc()}心情就好得不得了。♪」`,
      );
    }
    return 1;
  }
  return 0;
}

// eventend_k6：EVENTEND NORMAL 档

async function eventend_k6(rand) {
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
    master_name,
    sc,
    scf,
    view,
    kojo,
  } = bind_ctx(rand);
  if (game.kojo.口上开关 <= 0) {
    return 0;
  }
  if ((era.get(`talent:${target}:166`) || 0) !== 1) {
    return 0;
  }

  if ((era.get(`base:${target}:0`) || 0) <= 0) {
    return 0;
  }

  if ((era.get(`talent:${target}:9`) || 0) === 1) {
    era.drawLine();
    await era.printAndWait(`「……停下……别再碰了……」`);
    await era.printAndWait(
      `${target_name}彻底神志恍惚，再折腾下去也榨不出乐子，姑且先停手吧。`,
    );
    return 1;
  } else if (
    (era.get(`mark:${target}:3`) || 0) === 3 &&
    (era.get(`mark:${target}:2`) || 0) === 0 &&
    (era.get(`talent:${target}:85`) || 0) === 0 &&
    (era.get(`talent:${target}:76`) || 0) === 0
  ) {
    era.drawLine();
    await era.printAndWait(`「滚去喂狗吧，混账！」`);
    if ((era.get(`base:${target}:0`) || 0) <= 500) {
      await era.printAndWait(
        `哪怕已经筋疲力尽，${target_name}瞪过来的眼神依旧像淬了毒一样冷。`,
      );
    }
    await era.printAndWait(
      `${player_name}听着${target_name}咬牙切齿的咒骂，不置可否地耸了耸肩。`,
    );
    return 1;
  } else if (
    (era.get(`mark:${target}:2`) || 0) <= 1 &&
    (era.get(`talent:${target}:85`) || 0) === 0 &&
    (era.get(`talent:${target}:76`) || 0) === 0
  ) {
    era.drawLine();
    await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「下贱胚子，也就这点本事了！」`);
    await era.printAndWait(`还有中气破口大骂，看来今天的份量还是轻了点。`);
    return 1;
  } else if (
    (era.get(`mark:${target}:2`) || 0) === 2 &&
    (era.get(`talent:${target}:85`) || 0) === 0 &&
    (era.get(`talent:${target}:76`) || 0) === 0
  ) {
    era.drawLine();
    await era.printAndWait(`「你、你这阴沟里的臭虫……给我等着！」`);
    await era.printAndWait(`嘴上还在放狠话，看来还得再多花点功夫磨掉她的锐气。`);
    return 1;
  } else if (
    (era.get(`mark:${target}:2`) || 0) === 3 &&
    (era.get(`talent:${target}:85`) || 0) === 0 &&
    (era.get(`talent:${target}:76`) || 0) === 0
  ) {
    era.drawLine();
    await era.printAndWait(`「哈……总算完事了么……」`);
    if ((era.get(`base:${target}:0`) || 0) <= 500) {
      await era.printAndWait(`${target_name}胸口剧烈起伏，四肢发软，彻底脱了力。`);
    }
    await era.printAndWait(`调教的成效已经显现，这匹爱尥蹶子的烈马总算肯低头了。`);
    return 1;
  } else if (
    (era.get(`mark:${target}:2`) || 0) === 3 &&
    (era.get(`mark:${target}:3`) || 0) === 3 &&
    (era.get(`talent:${target}:85`) || 0) === 0 &&
    (era.get(`talent:${target}:76`) || 0) === 0
  ) {
    era.drawLine();
    await era.printAndWait(`「还有完没完……唔，别碰了，放手！」`);
    if ((era.get(`base:${target}:0`) || 0) <= 500) {
      await era.printAndWait(
        `尽管累得连指尖都在打颤，${target_name}眼底仍留着几分不服输的倔强。`,
      );
    }
    await era.printAndWait(
      `${player_name}看着${target_name}狼狈喘息的模样笑出声来，气得${target_name}眼眶发红，硬生生挤出了不甘的泪水。`,
    );
    return 1;
  } else if (
    (era.get(`talent:${target}:76`) || 0) === 1 &&
    (era.get(`base:${target}:0`) || 0) >= 500
  ) {
    era.drawLine();
    await era.printAndWait(`「才这点份量就收手？下次可给我再狠一点啊！♪」`);
    await era.printAndWait(`${target_name}满脸意犹未尽，伸指在床单上划拉着挑衅的字眼。`);
    return 1;
  } else if (
    (era.get(`talent:${target}:76`) || 0) === 1 &&
    (era.get(`base:${target}:0`) || 0) <= 500
  ) {
    era.drawLine();
    await era.printAndWait(`「哈啊，这顿喂得真够饱的！♪」`);
    await era.printAndWait(`${target_name}心满意足地呈大字摊在地上，眼角还带着享乐后的潮红。`);
    return 1;
  } else if (
    (era.get(`talent:${target}:85`) || 0) === 1 &&
    (era.get(`base:${target}:0`) || 0) >= 500
  ) {
    era.drawLine();
    await era.printAndWait(`「下次可不许敷衍了事，记得下狠点手哦。♪」`);
    await era.printAndWait(
      `${target_name}懒洋洋地伏在${player_name}肩头，语气熟稔地预约起了下回的调教。`,
    );
    return 1;
  } else if (
    (era.get(`talent:${target}:85`) || 0) === 1 &&
    (era.get(`base:${target}:0`) || 0) <= 500
  ) {
    era.drawLine();
    await era.printAndWait(`「喂喂，浇得也太多了吧……算你大方。${heart(1)}」`);
    await era.printAndWait(`${target_name}长舒一口气，舒坦地大字仰躺在地上，嘴角挂着满足的笑。`);
    return 1;
  }
  return 0;
}

// kojo_message_com_6


// === Wave 3A: 女魔王三态体格分流表（female / dildo；penis 保持原分支不变） ===
const ROD_CFLAG_SLOT_K6 = {
  30: 331, 31: 332, 32: 333, 33: 334,
  69: 364, 80: 381,
  123: 360, 124: 365, 125: 361, 126: 362, 127: 363,
};

const ROD_BRANCH_K6 = {
  "30": {
    "female": {
      "first": {
        "lewd": [
          "「让我用手伺候女魔王的这里？呵，换作别人找我干这活可得付高价，魔王大人的话就算你免单吧♡」",
          "{T}眼珠一转，指尖利落地探上{P}湿润的花唇，熟练地揉弄起花核。"
        ],
        "love": [
          "「魔王大人这里又软又湿，光用手摸，我都有点手痒了呢♡」",
          "{T}眼睛发亮地盯着{P}泛红的神色，指腹轻巧地画圈抚弄。"
        ],
        "warm": [
          "「行吧，知道了……魔族是不是一天离了这种事都不行？」",
          "{T}嘴角挂着几分调侃，手下倒还算老实地揉搓起湿软花唇。"
        ],
        "resist": [
          "「居然拿我的手去摸另一个女人的下流地方……变态，早晚剁了你的爪子！」",
          "{T}嘴上骂得毫不客气，手指却不得不僵硬地碰了碰{P}的秘处。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「我亲自给魔王大人用手伺候，够给面子了吧♡怎么，水都流成这样了还装镇定？」",
            "{T}呼吸渐重，指尖丝毫不停，熟练地加快揉捻花核。"
          ],
          [
            "「换了外人可买不起这手艺……魔王大人的话，尽管拿去用就是了♡」"
          ]
        ],
        "love": [
          [
            "「才揉两下就抖成这样，魔王大人其实挺不经逗的嘛♡要我再重一点吗？」"
          ]
        ],
        "warm": [
          [
            "「真是欠了你的，手都湿透了，这笔账回头可得连本带利算清楚。」"
          ]
        ],
        "resist": [
          [
            "「喂，别一直往我手指上蹭啊，恶心死了！」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「哟，腰上绑了根假阳具还要我用手搓？呵，换别人我早收双倍价钱了，魔王大人就破例免单吧♡」",
          "{T}眼珠一转，手下利落地拢住光滑假具上下套弄，刻意扯动腰间绑带。"
        ],
        "love": [
          "「虽然是根冰凉的假具，可只要我手腕稍微加点巧劲，底座照样能把魔王大人磨得腿软吧♡」",
          "{T}唇角勾起坏笑，五指收拢顺着假具流畅推拉。"
        ],
        "warm": [
          "「对着一根假阳具上下搓……魔族的消遣还真是花样百出。」",
          "{T}嘴角挂着调侃，手下倒还算认真地摩擦着光滑假具。"
        ],
        "resist": [
          "「拿一根硬邦邦的假物逼我用手伺候……变态，早晚把你这玩意儿拆了！」",
          "{T}骂得毫不客气，手指僵硬地抓着假具推了几下。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「别看它是根假阳具，我每往下按一下，魔王大人腰间就会抽一下呢♡这笔账算得够准吧？」",
            "{T}舔了舔嘴唇，手腕丝毫不停地加速套弄光滑假具。"
          ],
          [
            "「换了外人可享受不到我亲自伺候假具的待遇♡魔王大人可得好好记住这份人情。」"
          ]
        ],
        "love": [
          [
            "「绑带拉得这么紧，看来我这手法正合魔王大人心意嘛♡再加快一点？」"
          ]
        ],
        "warm": [
          [
            "「假具抹得滑溜溜的，手都快抓不住了，你腰稍微稳一点行不行？」"
          ]
        ],
        "resist": [
          [
            "「搓一根冰凉假物手都酸了，差不多得了，少得寸进尺！」"
          ]
        ]
      }
    }
  },
  "32": {
    "female": {
      "first": {
        "lewd": [
          "「想拿我的胸口蹭你下面？呵，这么极品的双乳贴上去，魔王大人可得记一笔大账哦♡」",
          "{T}笑得狡黠，俯身将饱满双乳严严实实贴上{P}湿润的花唇上下磨蹭。"
        ],
        "love": [
          "「用胸口贴着魔王大人最敏感的地方慢慢揉……怎么样，比金银财宝还让人心动吧♡」",
          "{T}眼波带笑，柔软乳峰紧包着{P}腿心轻压。"
        ],
        "warm": [
          "「行行行，用胸口贴着蹭是吧……魔族的癖好真是越来越刁钻了。」",
          "{T}撇撇嘴，俯低身子让双乳贴上{P}缓缓晃动。"
        ],
        "resist": [
          "「让我拿胸口往你下面那种湿漉漉的地方蹭？做梦！……喂，别按我肩膀！」",
          "{T}气得咬牙，被迫低身让双乳蹭过{P}的大腿根。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「蜜液全沾满我的乳沟了，这清洗费可不便宜哦魔王大人♡不过看你这么受用，先记账吧！」",
            "{T}得意地加速胸口起伏，把{P}的花核压得阵阵发软。"
          ]
        ],
        "love": [
          [
            "「胸口贴着你一起发烫，看来这笔买卖咱们俩都不亏嘛♡」"
          ]
        ],
        "warm": [
          [
            "「行了，眼睛都眯起来了，看来我这对胸口还挺合你胃口。」"
          ]
        ],
        "resist": [
          [
            "「胸口全被你弄脏了，这笔账我迟早讨回来！」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「要把腰间这根假阳具夹进我胸口里磨？呵，算你识货，这可是顶级的享受♡」",
          "{T}眼珠一转，托起饱满双乳合拢，将光滑假具牢牢夹在深沟中滑动。"
        ],
        "love": [
          "「假具冰冰凉凉的，夹进我胸口里捂暖，魔王大人可要连本带利回报我哦♡」",
          "{T}狡黠一笑，双手托着双乳利落地顺着假具上下推拉。"
        ],
        "warm": [
          "「用胸口夹一根硬质假具上下磨蹭……行吧，总比别的花样省心点。」",
          "{T}嘴角挑起一丝调侃，合拢胸口顺着光滑表面滑动。"
        ],
        "resist": [
          "「拿根硬邦邦的假物往我胸口缝里硬塞，硌死人了！快拿开！」",
          "{T}骂骂咧咧地皱起眉，勉强托住双乳夹着假具蹭了几下。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「假具在我乳沟里进进出出，底座震得魔王大人腰都软了吧♡这手艺够值回票价吗？」",
            "{T}笑意放肆地加快起伏，光滑假具在双乳间畅行无阻。"
          ]
        ],
        "love": [
          [
            "「润滑抹匀了滑溜溜的，看着假具陷进我胸口里，魔王大人很得意吧♡」"
          ]
        ],
        "warm": [
          [
            "「这假具又硬又滑，我夹得这么卖力，回头可得给我加点好处。」"
          ]
        ],
        "resist": [
          [
            "「胸口都被你这破假具蹭红了，差不多该收手了吧！」"
          ]
        ]
      }
    }
  },
  "33": {
    "female": {
      "first": {
        "lewd": [
          "「腿心贴着腿心互相研磨？呵，反正我也不吃亏，那就看看谁先把谁磨软吧♡」",
          "{T}兴致勃勃地跨坐上来，将湿润秘处紧贴住{P}的花唇前后磨蹭。"
        ],
        "love": [
          "「和魔王大人这样毫无隔阂地贴紧，彼此都沾了便宜，这买卖划算得很♡」",
          "{T}弯起眼角扶住{P}的肩，腰肢灵活地上下研磨。"
        ],
        "warm": [
          "「两个女人腿心贴在一起蹭……行吧，你别压得太死就行。」",
          "{T}唇角微翘，调整好姿势配合着前后轻蹭。"
        ],
        "resist": [
          "「两个女人腿绞在一起像什么话！滚开……唔，别故意蹭那里！」",
          "{T}嘴上骂着，扭动间反而让两处花唇磨得更紧。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「哈啊♡花核撞在一起的感觉还真不赖！魔王大人别松劲，我可还没赚够本呢♡」",
            "{T}眼波发亮，贴紧{P}加快腰胯摆动，蜜液拉出细丝。"
          ]
        ],
        "love": [
          [
            "「咱们俩的水全混成一片了♡就这样贴着不放，魔王大人也舍不得推开吧？」"
          ]
        ],
        "warm": [
          [
            "「滑得快稳不住腰了……喂，你别专挑我敏感的地方蹭啊。」"
          ]
        ],
        "resist": [
          [
            "「可恶，越躲蹭得越厉害，你存心的吧！」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「不放进去，只让我用大腿夹着假阳具磨蹭？呵，魔王大人还挺会吊人胃口嘛♡」",
          "{T}坏笑着并拢修长双腿，将光滑假具紧夹在湿滑腿缝中前后滑动。"
        ],
        "love": [
          "「硬硬的假具贴在腿心滑过，连我都觉得心痒难耐了♡底座蹭得舒服吧？」",
          "{T}眼波狡黠，收紧大腿内侧顺着假具流畅摆腰。"
        ],
        "warm": [
          "「只在腿缝里夹着这根假具蹭……行，至少不用担心吃亏。」",
          "{T}合拢双腿，试探着前后摩擦冰凉假具。"
        ],
        "resist": [
          "「拿根硬假阳具在腿心磨来磨去，你脑子里装的都是些什么下流玩意儿！」",
          "{T}瞪了一眼，僵硬地夹紧腿根挪动。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「假具圆头每滑过我花核一次，你绑带那边就跟着猛颤一下呢♡这笔账算得可真划算！」",
            "{T}放声轻笑，加快摆腰把光滑假具裹得严严实实。"
          ]
        ],
        "love": [
          [
            "「被我的蜜液浸湿之后滑得飞快♡魔王大人脸都红了呢。」"
          ]
        ],
        "warm": [
          [
            "「这玩意儿滑溜溜的，我得费劲夹紧才行，你别瞎晃腰。」"
          ]
        ],
        "resist": [
          [
            "「硬圆头一直刮着腿心，又酸又麻的，快停下！」"
          ]
        ]
      }
    }
  },
  "69": {
    "female": {
      "first": {
        "lewd": [
          "「互相用唇舌伺候彼此？呵，这才叫公平交易嘛，我可不会白白便宜了魔王大人♡」",
          "{T}毫不示弱地伏低身子，一边受着腿间舔舐，一边灵巧吻上{P}的花核。"
        ],
        "love": [
          "「一边被魔王大人舔着，一边亲口回敬你，这笔买卖稳赚不赔♡」",
          "{T}眼角含笑，舌尖精准拨开湿润花唇细细舔弄。"
        ],
        "warm": [
          "「互相用嘴什么的……唔，你下面舔慢点，别趁机占我便宜！」",
          "{T}腰肢一颤，赶忙稳住心神低头回敬。"
        ],
        "resist": [
          "「这种互相埋进腿间的下流姿势……喂，谁准你突然伸舌头的！」",
          "{T}羞恼地红了脸，手忙脚乱地凑近{P}秘处轻舔。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡你下面舔得这么卖力，我这边自然也得加倍奉还才公平♡」",
            "{T}在双重快意中不服输地加快舌尖打转。"
          ]
        ],
        "love": [
          [
            "「唔……两个人一起抖着互相伺候，真让人舍不得结束呢♡」"
          ]
        ],
        "warm": [
          [
            "「哈啊……别专挑我弱点下嘴，我这边差点跟不上了。」"
          ]
        ],
        "resist": [
          [
            "「卑鄙！趁我顾着伺候你的时候偷袭下面！」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「一边舔我下面，一边把假阳具送到我嘴边？呵，算盘打得真精，那我也接招了♡」",
          "{T}狡黠地启唇含住光滑假具，迎着腿间舔舐卖力吞吐。"
        ],
        "love": [
          "「唔嗯……下面被魔王大人舔得好舒服，嘴里含着假具我也照样伺候到位♡」",
          "{T}弯眼含笑，唇舌灵巧绕着假具前端打转。"
        ],
        "warm": [
          "「下面好痒，嘴里还得含着这根硬假具……你舔慢点，别害我咬到了。」",
          "{T}手扶床沿稳住身子，张口吞吐冰凉假物。"
        ],
        "resist": [
          "「唔！一边弄我下面一边拿假具堵我嘴，存心不让我骂你是吧！」",
          "{T}气恼地瞪眼，含着假具含糊抗议。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡别以为舔软我下面就能占上风，看我把这根假具含得水亮发滑♡」",
            "{T}越战越勇，边受腿间快意边大幅度吞吐假具。"
          ]
        ],
        "love": [
          [
            "「唔……下面舔得太准了，害我嘴里吞吐假具都跟着加速呢♡」"
          ]
        ],
        "warm": [
          [
            "「哈啊……再舔下去真含不住假具了，稍微收着点！」"
          ]
        ],
        "resist": [
          [
            "「唔咳……别在下面故意捣乱，假具顶到喉咙了！」"
          ]
        ]
      }
    }
  },
  "80": {
    "female": {
      "first": {
        "lewd": [
          "「按着我的头把脸埋进秘处？呵，魔王大人霸道起来还挺带劲的，那我就不客气了♡」",
          "{T}毫不怯场地迎着压迫张口，舌尖精准挑上{P}的花核。"
        ],
        "love": [
          "「这么急着按我的头，看来魔王大人早就忍耐不住了吧♡乖乖享受就是。」",
          "{T}笑着任由{P}压低自己的头，唇舌热切侍奉着湿润秘处。"
        ],
        "warm": [
          "「唔……别按得这么死，留点空隙让我换气，憋坏了我谁伺候你？」",
          "{T}手撑{P}大腿，乖顺地探舌细舔。"
        ],
        "resist": [
          "「唔！竟敢扣着我后脑往那种地方压……放手！变态！」",
          "{T}奋力抵着{P}大腿，被压得满脸通红。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡按得这么紧，是怕我偷工减料吗？放心，保证舔到你腿软求饶♡」",
            "{T}逆着压迫愈发卖力地舔吮，蜜液涂满唇周。"
          ]
        ],
        "love": [
          [
            "「唔……听你上面喘得这么急，这点压迫倒也值回票价了♡」"
          ]
        ],
        "warm": [
          [
            "「咳……力气松一点点，我才好把舌头用得更灵活嘛。」"
          ]
        ],
        "resist": [
          [
            "「唔呜……放开！差点闷死我了，早晚找你算账！」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「抓着我的头发拿假阳具往喉咙里送？呵，真会玩呢魔王大人，尽管动腰吧♡」",
          "{T}眼波流转，从容放松喉口，迎受着强硬顶入的假具。"
        ],
        "love": [
          "「唔……假具硬邦邦的，不过既然魔王大人想这么霸道一回，我就陪你玩个够♡」",
          "{T}扶住{P}腰侧，配合着对方扣紧后脑的动作稳稳吞吐。"
        ],
        "warm": [
          "「唔咳……这假具太硬了，别按着我的头猛顶，快呛到了！」",
          "{T}眼角沁出泪光，仍咬牙没有推开。"
        ],
        "resist": [
          "「唔！咳咳……拿一根硬假具往我嘴里硬捅，快松开我的头发，疯子！」",
          "{T}抓紧{P}手腕，被粗暴抽送顶得连连呛咳。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡撞到喉口也没什么好怕的！看我含着假具照样把你逗得腰软♡」",
            "{T}眼角带泪却笑得促狭，任由{P}大力抽动假具。"
          ]
        ],
        "love": [
          [
            "「唔……看你神情这么投入，喉咙酸一点就当给你打折了♡」"
          ]
        ],
        "warm": [
          [
            "「咳嗯……我摸清节奏了，换气时记得给我留半秒。」"
          ]
        ],
        "resist": [
          [
            "「唔呜……嘴角都快磨破了，仗着一根假具就这么撒野！」"
          ]
        ]
      }
    }
  },
  "123": {
    "female": {
      "first": {
        "lewd": [
          "「胸口蹭着腿心，舌尖再去挑花核？呵，这可是双倍服务，魔王大人可得记好账♡」",
          "{T}坏笑着将双乳抵紧{P}大腿内侧，低头用舌尖轻快拨弄花核。"
        ],
        "love": [
          "「双乳加唇舌一起伺候，保准魔王大人舒坦得舍不得放我走♡」",
          "{T}眉眼弯弯，胸口柔和挤压的同时舌尖细腻舔吻。"
        ],
        "warm": [
          "「又要拿胸口贴着，又要低头舔……要求真够多的，行吧。」",
          "{T}调整好重心，将双乳与唇舌一同贴上去。"
        ],
        "resist": [
          "「胸口和嘴一起上阵，你怎么不干脆把我也拆成两半用！」",
          "{T}小声骂着，别扭地伏低身子照办。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「呵，胸口一挤、舌尖一勾，魔王大人腰都软透了吧♡这手艺绝无仅有！」",
            "{T}得意地加快配合，引来阵阵轻颤。"
          ]
        ],
        "love": [
          [
            "「胸口和嘴唇都沾满你的蜜液了，这买卖真是越来越甜♡」"
          ]
        ],
        "warm": [
          [
            "「配合得还算顺手吧？你腰放松点，别跟我较劲。」"
          ]
        ],
        "resist": [
          [
            "「唔……腰和脖子都累死了，差不多该放我起来了吧！」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「双乳夹紧假阳具，再低头舔弄圆头？呵，这种花活对我来说手到擒来♡」",
          "{T}托起饱满双乳裹紧光滑假具，微低头颅，舌尖绕着圆头灵巧打转。"
        ],
        "love": [
          "「胸口夹着假具上下滑，嘴里再把圆头舔亮，底座传过去的快感肯定翻倍♡」",
          "{T}笑吟吟地加快胸口推拉，红唇时不时轻啄顶端。"
        ],
        "warm": [
          "「夹着假具还要低头舔前端……行，角度找准了倒也顺手。」",
          "{T}托稳双乳夹紧假具，探舌细细涂抹津液。"
        ],
        "resist": [
          "「夹着根假具就已经够滑稽了，还要低头舔圆头，真够无聊的！」",
          "{T}皱起眉头，极其勉强地伸舌碰了碰假具顶端。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「津液顺着圆头流进乳沟，滑得飞起呢♡魔王大人腰间绑带都拉紧了吧？」",
            "{T}神气地加快起伏，舌尖与双乳无缝衔接。"
          ]
        ],
        "love": [
          [
            "「看你一脸享受的模样，就知道这双倍服务物超所值♡」"
          ]
        ],
        "warm": [
          [
            "「顺滑多了，我照这样继续夹着舔，你腰稳住。」"
          ]
        ],
        "resist": [
          [
            "「硬邦邦的假物夹在胸口里还得舔，真会折腾人！」"
          ]
        ]
      }
    }
  },
  "124": {
    "female": {
      "first": {
        "lewd": [
          "「要我把舌头探进魔王大人最深处？呵，到时候爽得抓紧我头发可别赖账哦♡」",
          "{T}双手稳稳扣住{P}臀侧，双唇紧贴花唇，竭力将舌尖送入湿热深处搅动。"
        ],
        "love": [
          "「连最深处都肯敞开给我，那我一定用舌尖把魔王大人伺候得明明白白♡」",
          "{T}神情专注而热切，唇舌深埋腿间细细探索。"
        ],
        "warm": [
          "「要舔得这么深啊……行，我憋口气试试，你别夹得太死。」",
          "{T}吸了口气埋下脸，试探着将舌尖往深处探进。"
        ],
        "resist": [
          "「把我的脸按得这么死，连鼻子都埋进去了！唔……快松点劲！」",
          "{T}面红耳赤，被按在腿间只得艰难伸舌应付。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡里面收缩得好紧，咬着我的舌尖不放呢……看来我赢定了♡」",
            "{T}愈发大胆地往深处钻探，引得{P}双腿微颤。"
          ]
        ],
        "love": [
          [
            "「唔……听见魔王大人在上面压不住的喘息，可比捡到金币还痛快♡」"
          ]
        ],
        "warm": [
          [
            "「哈啊……稍微让我换口气，下一轮继续。」"
          ]
        ],
        "resist": [
          [
            "「咳……差点憋过气去，你也太霸道了！」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「把整根假阳具一口气吞到喉咙底？呵，瞧好了魔王大人，这点深度算什么♡」",
          "{T}挑眉一笑，深吸一口气将光滑假具稳稳咽至深处，鼻尖直抵绑带。"
        ],
        "love": [
          "「虽然假具硬得顶喉咙，但为了看魔王大人失态，我可不会半途而废♡」",
          "{T}眼含笑意，缓缓吞下整根假具并轻摇头部。"
        ],
        "warm": [
          "「吞到喉咙最里面吗……这假具一点不打弯，慢点让我适应。」",
          "{T}微蹙眉头，忍住异物感一点点含深。"
        ],
        "resist": [
          "「唔咳！拿这么硬的假阳具硬塞进喉咙，想呛死我直说！」",
          "{T}猛咳一声，眼尾泛红地推着{P}腰侧。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡整根假具都吞到底了！怎么样，够不够给魔王大人长脸♡」",
            "{T}含着假具发出得意闷哼，喉壁紧裹光滑表面收放。"
          ]
        ],
        "love": [
          [
            "「咳嗯……完全摸透窍门了，只要顺着呼吸来，多深都难不倒我♡」"
          ]
        ],
        "warm": [
          [
            "「唔……喉咙里压得真满，停一拍让我换口气。」"
          ]
        ],
        "resist": [
          [
            "「咳咳……硬假具顶得喉咙发疼，别老往最底撞！」"
          ]
        ]
      }
    }
  },
  "125": {
    "female": {
      "first": {
        "lewd": [
          "「一边舔你下面，一边自己摸自己？呵，反正我也早就湿得发痒了，顺便一起爽吧♡」",
          "{T}毫不扭捏地探手滑进自己腿间揉弄，同时俯身用舌尖舔上{P}花唇。"
        ],
        "love": [
          "「听着魔王大人的喘息，我这边也按捺不住了呢♡看着我一边伺候你一边揉自己吧。」",
          "{T}眼波炽热，舌尖勤快侍奉，指尖在自己秘处熟练打转。"
        ],
        "warm": [
          "「还要当着你的面自己摸下面……行吧，免费加演一场，你赚大了。」",
          "{T}脸颊微红，一边轻舔{P}秘处，一边试探着触碰自己。"
        ],
        "resist": [
          "「伺候你还不算，居然还要我自己摸下面给你看……真够下流的！」",
          "{T}咬紧下唇，羞恼地把手指探进自己腿间。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡手下越揉越爽，嘴里舔得也越起劲！魔王大人可别比我先缴械哦♡」",
            "{T}呼吸滚烫，手口同步提速。"
          ]
        ],
        "love": [
          [
            "「一边听你娇喘一边自己揉弄，这双倍快感真是上瘾呢♡」"
          ]
        ],
        "warm": [
          [
            "「啊……自己碰得太准，舌尖都跟着抖了一下，不许笑话我！」"
          ]
        ],
        "resist": [
          [
            "「喂，少盯着我下面的手看，专心感受你那边！」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「嘴里含着假阳具，手里再自己揉下面？呵，一心二用我最拿手了，看好了♡」",
          "{T}利落含住光滑假具吞吐，另一手探入自己腿间肆意揉搓。"
        ],
        "love": [
          "「含着魔王大人的假具时浑身发烫，手指都忍不住自己动起来了呢♡」",
          "{T}眼波含情地抬眼望来，边舔吮假具边抚慰自己。"
        ],
        "warm": [
          "「一边吞吐假具一边自慰……行吧，就当顺手帮自己解馋。」",
          "{T}红着脸含住假具，手下生涩地揉着自己。"
        ],
        "resist": [
          "「嘴里塞着假物还要自己摸下面表演给你看，你这恶趣味没救了！」",
          "{T}满脸不情愿，含着假具僵硬地动了动手指。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡嘴里吞吐越快，下面水流得越多！这场面够赏心悦目吧魔王大人♡」",
            "{T}毫不怯场地加快动作，水声与吸吮声交织。"
          ]
        ],
        "love": [
          [
            "「含着你的假具自己弄，满脑子都是魔王大人呢♡」"
          ]
        ],
        "warm": [
          [
            "「唔……手下不小心太用力，差点把假具滑出来。」"
          ]
        ],
        "resist": [
          [
            "「别一直盯着看！嘴里含着假物已经够丢人了！」"
          ]
        ]
      }
    }
  },
  "126": {
    "female": {
      "first": {
        "lewd": [
          "「手指和舌头一起上？呵，这下魔王大人可别想撑过三分钟了♡」",
          "{T}坏笑着以指腹揉开湿润花唇，舌尖顺势探上去轻舔花核。"
        ],
        "love": [
          "「手口并用伺候魔王大人，每一处弱点我都不会放过的♡」",
          "{T}神情专注，手指轻压与舌尖打转配合得天衣无缝。"
        ],
        "warm": [
          "「手和嘴一起配合吗……行，我把指力放轻点就是。」",
          "{T}抿唇俯身，手指与舌尖交替触碰{P}秘处。"
        ],
        "resist": [
          "「又要用手又要动嘴，你可真会支使人……别乱动！」",
          "{T}撇撇嘴，略显僵硬地伸手配合着低头轻舔。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「呵，手指一揉、舌尖一吮，腰都软成水了！看来还是我技高一筹♡」",
            "{T}笑意得意，手口配合愈发熟练。"
          ]
        ],
        "love": [
          [
            "「手心和嘴唇都沾满你的蜜液了，舒服就直说嘛魔王大人♡」"
          ]
        ],
        "warm": [
          [
            "「这样手口交替着来，是不是比单用手带劲多了？」"
          ]
        ],
        "resist": [
          [
            "「手都湿透了，这么认真伺候你总该知足了吧。」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「手握着假阳具上下套弄，嘴里再含住圆头舔吮？看我给你露一手绝活♡」",
          "{T}五指利落拢住假具下半截滑动，红唇裹住圆润顶端细舔。"
        ],
        "love": [
          "「手口并用伺候这根假具，底座传过去的酥麻肯定加倍吧？好好感受哦♡」",
          "{T}狡黠地笑着，手腕灵活推拉，舌尖绕着圆头打转。"
        ],
        "warm": [
          "「用手稳住假具再舔顶端，嗯，这样确实省力多了。」",
          "{T}稳稳握住假具根部滑动，低头用舌面润湿圆头。"
        ],
        "resist": [
          "「对着一根假阳具还要手口并用，真服了你的讲究……」",
          "{T}叹了口气，握住光滑假具勉强低头舔了几下。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「手往下按、嘴往上吸，底座是不是正好磨在你最痒的地方♡这手艺可不便宜哦！」",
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
            "「稳住底座慢慢来，你的呼吸越来越急了嘛。」"
          ]
        ],
        "resist": [
          [
            "「手酸死了，这假具又滑溜溜的，别老催着我加快！」"
          ]
        ]
      }
    }
  },
  "127": {
    "female": {
      "first": {
        "lewd": [
          "「让我双唇贴紧了用力吮吸？呵，抓稳床单吧魔王大人，别一下子软倒哦♡」",
          "{T}坏笑着将双唇严密贴合花核，凹陷双颊发出清脆水声，猛力吸吮。"
        ],
        "love": [
          "「看我用这股吸力把魔王大人的甜美全数吮出来♡舒服就喊出声来！」",
          "{T}俯身吻紧秘处，双唇带着绵长吸力细细吮动。"
        ],
        "warm": [
          "「吸得这么重不会太刺激吗？行吧，既然你要求了，我加把劲。」",
          "{T}深吸一口气，双唇紧贴花唇用力往里吮吸。"
        ],
        "resist": [
          "「发出这么响的吸吮声也太下流了吧！……行，就吸两下！」",
          "{T}脸颊通红，勉强收紧双颊贴着秘处吸了一口。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡每用力吸一口，大腿就猛夹一次呢！这招对魔王大人果然百试百灵♡」",
            "{T}眼底闪烁着得意，双颊微陷地持续发力吮吸。"
          ]
        ],
        "love": [
          [
            "「唔……吸得你浑身发颤的样子真好看，再让我多吮几口嘛♡」"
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
          "「对着假阳具双颊深陷地用力吮吸？呵，看我连你腰间绑带都吸得绷紧♡」",
          "{T}含紧光滑假具，猛地吸气收紧双颊往外一拉，借力让底座重重抵住{P}秘处。"
        ],
        "love": [
          "「别看它只是根假具，被我用力一吸一放，底座传递的酥麻可一点不差♡」",
          "{T}自信满满地裹紧假具，发出清晰响亮的吸吮声。"
        ],
        "warm": [
          "「对着假具拼命吸气……腮帮子有点酸，不过看你表情好像挺管用。」",
          "{T}紧抿双唇含住假具，用力往外吮拉牵动底座。"
        ],
        "resist": [
          "「拿嘴猛吸一根冰凉假物，腮帮子都快抽筋了，真会折腾人！」",
          "{T}翻了个白眼，勉强含紧假具用力吸了两下。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡用力吸紧再猛地滑出，底座一下下撞在你腿心，够爽快吧♡」",
            "{T}越吸越有干劲，把光滑假具吮得啧啧作响。"
          ]
        ],
        "love": [
          [
            "「看你腰都跟着我吸吮的劲儿晃起来了，这肺活量够格吧♡」"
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

async function speak_rod_branch_K6(com, rod, target, target_name, player_name, rand_n, mark_first_played) {
  const entry = ROD_BRANCH_K6[com] && ROD_BRANCH_K6[com][rod];
  if (!entry) return 0;
  const slot = ROD_CFLAG_SLOT_K6[com];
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

async function kojo_message_com_6(rand) {
  const {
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
  } = bind_ctx(rand);
  const { piercing_state } = require('#/system/train/com-hardcore');
  let P = piercing_state.p;

  // 助手が調教した時に口上をスキップする
  // 【2026-10-19 放行 COM47】拘束衣「穿上」路径的门要助手在场
  // （`com-sm.js:1819-1837`：`assiplay !== 0 && assi >= 1`），若在此一律早退，
  // 本函数 47 分支的「刚穿上」一支永远够不着。只对 47 放行，其余指令照旧静默。
  // （同款热修参 `kojo-k4-stoic.js:568-572`。）
  // 【2026-10-20 放行 COM60/65/66/68/71】这五条由**助手本人**执行：它们的 able
  // 全部要求 `player === assi`（`com-assistant.js` 的 able60:780 / able65:923 /
  // able66:943 / able68:958 / able71:1013）⇒ 执行时 ASSIPLAY **恒为 1**，
  // 若在此一律早退，`kojo_newplay_6` 给它们写的专属口上永远够不着 ，
  // 那五条的台词本身就写着「…和她接吻？」「面前的两个男人」（`kojo-newplay-k6.js` 的
  // PLAY 段 COM60:1275 / COM65:1450 / COM66:1485），是照「助手在场」写的，放行才播得出来。
  // 正文**没有**这五条的 `selectcom` 分支（全文件 0 处，见 `_audit` 的覆盖矩阵），
  // 且 `kojo_newplay_6` 命中即 `return 1` ⇒ 放行不会让正文再出一遍。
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

  if ((era.get(`talent:${target}:9`) || 0) === 1) {
    return 0;
  }

  if (era.get(`tequip:${target}:89`) && (typeof selectcom !== "undefined" ? selectcom : era_flag.selectcom) != 89) {
    await dog_kojo_6(rand_n); // CALL DOG_KOJO_6
    return 0;
  }

  if (era.get(`tequip:${target}:55`)) {
    await colosseum_kojo_6(rand_n); // CALL COLOSSEUM_KOJO_6
    return 0;
  }

  // ， 本项目新增 play（COM136–159）的 K6 专属口上 ，
  if (await kojo_newplay_6(rand_n)) {
    return 0;
  }

  // ， 原版指令的口上加厚层（K6 正文与 newplay 均未覆盖的指令；命中即接管），
  if (await kojo_thicken_6(rand_n)) {
    return 0;
  }

  // ============================================================
  // ， 触手族（COM102–110）2026-10-19 补口上 ，
  //
  // **方向以实现为准**（`system/train/com-tentacle.js`）：触手是**调教者召唤并
  // 操控**的（B 正文 `${player_name()}操控着异形的触手`），被侵犯的一律是
  // `target`（B 正文「触手…钻入了${target_name}的肛门里」）⇒ 台词一侧永远是被
  // 摆布的那一边，不写「她去弄触手」。
  //
  // 触手系 101–109 的尾 JUMP（13/14/15/16/17/44/46）**不改写 SELECTCOM**
  // （`com-tentacle.js:6-16`「JUMP 语义」）⇒ 本组 `selectcom === 102…` 与既有
  // `selectcom === 13`（肛门虫玩具）**互不相干**，两边都不会被抢。
  //
  // **ON / OFF 语义**：口上跑在指令之后（`event/source-check.js:3537` 的
  // SOURCE_CHECK）⇒ `tequip` 对应位**已置位 = 刚插进去**、**未置位 = 刚拔出来**。
  // 这些位在 `tequip:90` 生效期内由触手族独占（`com100` 进出场整批清位、
  // `able100` 在未开时拒绝进入）⇒ 不存在与玩具共用同一状态的歧义。
  //
  // **槽位**（`_audit/probes/_slot-registry.cjs --claim` 全绿；全库统一号，
  // 兄弟层共用同一语义）：102→472/473、103→474/475、104→476/477、
  // 105→478/479、106→480/481、107→482/483、108→484/485、109→486/487、
  // 110→488。前一个是「插入/穿上」状态机，后一个是「拔出/脱下」状态机。
  //
  // **阶梯与本体同构**：0 未做 → 1 初回 → 2 抗拒（mark:2 ≤ 1）→ 3 身子先认
  // （mark:2 == 2）→ 4 屈服刻印Lv3（mark:2 == 3）→ 5 爱慕(85) → 6 淫乱(76)；
  // `口上开关 === 2` 时旁路上限、每次出声。**低档不预设亲昵**，2/3 档只到
  // 「身体先有反应、嘴上不认」，称呼停在「你」/「这东西」，**不出现
  // 「魔王大人」，也不出现任何亲热词**（那两档只有 5/6 档才配）。
  // 骂人话按 K6 的既有词表取（「蛆虫」「垃圾」「畜生」「下作」）。
  // ============================================================

  // ， 肛交触手（COM102）→ JUMP COM13，tequip:13 ，
  if (era_flag.selectcom === 102 && era.get(`tequip:${target}:13`)) {
    if ((era.get(`cflag:${target}:472`) || 0) === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`「呵，一上来就拿这么粗的家伙塞后头……胃口不小嘛！♪」`);
        await era.printAndWait(
          `${target_name}将那根又长又粗的触手整根吃进后穴，腰肢随之一软，眼底却闪着兴奋的光。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「魔王大人……连后面都要用这玩意儿吗……唔啊！」`);
        await era.printAndWait(
          `触手毫不留情地顶到最深处，逼得${target_name}咬紧下唇，指尖扣住了床单。`,
        );
      } else {
        await era.printAndWait(`「喂、等等！那根恶心的东西要往哪儿塞……滚开，你这蛆虫！」`);
        await era.printAndWait(
          `${target_name}被死死按住后腰动弹不得，只能徒劳地拿脚尖在地面刨出几道划痕。`,
        );
      }
      // CFLAG:472  = 1（变量语义：CFLAG 族，472；COM102 初回）
      era.set(`cflag:${target}:472`, 1);
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        ((era.get(`cflag:${target}:472`) || 0) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「磨蹭什么呢，再往里顶啊……深处还空着呢！♪」`);
        await era.printAndWait(
          `${target_name}主动把腰往后一送，将触手吞得更深，肠壁贪婪地一缩一紧。`,
        );
        // CFLAG:472  = 6（变量语义：CFLAG 族，472）
        era.set(`cflag:${target}:472`, 6);
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        ((era.get(`cflag:${target}:472`) || 0) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「魔王大人……顶得太深了……${sc()}的后穴被撑得满满当当……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}反手攥紧${player_name}的手腕，指节发白，半点没有松开的意思。`,
        );
        // CFLAG:472  = 5（变量语义：CFLAG 族，472）
        era.set(`cflag:${target}:472`, 5);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        ((era.get(`cflag:${target}:472`) || 0) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「爱塞就塞吧……反正${sc()}现在也拦不住你！」`);
        await era.printAndWait(
          `${target_name}硬邦邦地把脸扭向一边，肩膀却随着触手的抽插止不住地轻颤。`,
        );
        // CFLAG:472  = 4（变量语义：CFLAG 族，472）
        era.set(`cflag:${target}:472`, 4);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 2 &&
        ((era.get(`cflag:${target}:472`) || 0) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「别搅……别在里头乱钻啊，混账！」`);
        await era.printAndWait(
          `${target_name}五指死抠住地面，指甲在地板上刮出几道刺眼的白痕。`,
        );
        // CFLAG:472  = 3（变量语义：CFLAG 族，472）
        era.set(`cflag:${target}:472`, 3);
      } else if (
        (era.get(`mark:${target}:2`) || 0) <= 1 &&
        ((era.get(`cflag:${target}:472`) || 0) <= 1 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「真亏你想得出这种下三滥的招数……呸！」`);
        await era.printAndWait(
          `${target_name}眼眶发酸泛起水光，却死咬牙关硬是没哼出声。`,
        );
        // CFLAG:472  = 2（变量语义：CFLAG 族，472）
        era.set(`cflag:${target}:472`, 2);
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 102 &&
    ((era.get(`tequip:${target}:13`) || 0) === 0)
  ) {
    if (
      (era.get(`talent:${target}:76`) || 0) === 1 &&
      ((era.get(`cflag:${target}:473`) || 0) <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「怎么这就拔了？我这边可还没过瘾呢！♪」`);
      await era.printAndWait(
        `${target_name}一时合不拢的后穴仍在细细抽动，显得格外贪婪。`,
      );
      // CFLAG:473  = 3（变量语义：CFLAG 族，473）
      era.set(`cflag:${target}:473`, 3);
    } else if (
      (era.get(`talent:${target}:85`) || 0) === 1 &&
      ((era.get(`cflag:${target}:473`) || 0) <= 1 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「抽出去一下子空落落的……魔王大人真会吊人胃口。」`);
      await era.printAndWait(
        `${target_name}下意识往后蹭了半寸，似乎还惦记着方才被填满的充实感。`,
      );
      // CFLAG:473  = 2（变量语义：CFLAG 族，473）
      era.set(`cflag:${target}:473`, 2);
    } else if (
      (era.get(`cflag:${target}:473`) || 0) === 0 ||
      game.kojo.口上开关 === 2
    ) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「差点要了${sc()}半条命……赶紧把那恶心的玩意儿收走！」`);
      await era.printAndWait(`${target_name}瘫软在地上大口喘气，连骂人的气力都散了大半。`);
      // CFLAG:473  = 1（变量语义：CFLAG 族，473）
      era.set(`cflag:${target}:473`, 1);
    }
    return 0;
  }

  // ， 触手凌辱阴蒂（COM103）→ JUMP COM14，tequip:14 ，
  if (era_flag.selectcom === 103 && era.get(`tequip:${target}:14`)) {
    if ((era.get(`cflag:${target}:474`) || 0) === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`「啧，这么细的触手专门往敏感处钻，真够阴损的……但我喜欢！♪」`);
        await era.printAndWait(
          `分叉的触手尖反复拨弄着${target_name}的阴蒂，激得她腰身不受控地向上挺起。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「魔王大人……别让这玩意儿光盯着那儿欺负……唔！」`);
        await era.printAndWait(
          `${target_name}本能地想并拢双腿，膝盖却早被粗壮的触手牢牢撑开。`,
        );
      } else {
        await era.printAndWait(`「什、什么东西……别碰那儿！拿开，你这下作蛆虫！」`);
        await era.printAndWait(
          `${target_name}被绑得纹丝不动，只能涨红着脸咬牙痛骂。`,
        );
      }
      // CFLAG:474  = 1（变量语义：CFLAG 族，474；COM103 初回）
      era.set(`cflag:${target}:474`, 1);
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        ((era.get(`cflag:${target}:474`) || 0) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「再快点啊！就用那几根小分叉使劲挠……别偷懒！♪」`);
        await era.printAndWait(
          `${target_name}干脆追着触手的动向，主动挺起腰肢往上蹭去。`,
        );
        // CFLAG:474  = 6（变量语义：CFLAG 族，474）
        era.set(`cflag:${target}:474`, 6);
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        ((era.get(`cflag:${target}:474`) || 0) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「魔王大人……瞧瞧……${sc()}下面都被它撩成这样了……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}的大腿内侧很快便泛起一片水亮，连缠绕的触手都滑腻起来。`,
        );
        // CFLAG:474  = 5（变量语义：CFLAG 族，474）
        era.set(`cflag:${target}:474`, 5);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        ((era.get(`cflag:${target}:474`) || 0) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「别、别盯着下面看啊！烦死了！」`);
        await era.printAndWait(
          `${target_name}把脸埋进臂弯里躲避视线，腰臀却诚实地跟着颤动。`,
        );
        // CFLAG:474  = 4（变量语义：CFLAG 族，474）
        era.set(`cflag:${target}:474`, 4);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 2 &&
        ((era.get(`cflag:${target}:474`) || 0) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「住手……别总刮那一点，浑身都发麻了！」`);
        await era.printAndWait(
          `${target_name}脚趾死死蜷起，牙关紧咬，硬撑着不肯泄出娇喘。`,
        );
        // CFLAG:474  = 3（变量语义：CFLAG 族，474）
        era.set(`cflag:${target}:474`, 3);
      } else if (
        (era.get(`mark:${target}:2`) || 0) <= 1 &&
        ((era.get(`cflag:${target}:474`) || 0) <= 1 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「无聊透顶！拿这种下作玩意儿充数，算什么本事！」`);
        await era.printAndWait(
          `${target_name}怒目圆睁地瞪过来，可触手一扫而过，身子还是诚实地猛颤了一下。`,
        );
        // CFLAG:474  = 2（变量语义：CFLAG 族，474）
        era.set(`cflag:${target}:474`, 2);
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 103 &&
    ((era.get(`tequip:${target}:14`) || 0) === 0)
  ) {
    if (
      (era.get(`talent:${target}:76`) || 0) === 1 &&
      ((era.get(`cflag:${target}:475`) || 0) <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「这就撤了？才刚起劲呢，再来一轮嘛！♪」`);
      await era.printAndWait(`${target_name}满脸不甘心地扭了扭腰，斜眼催促着。`);
      // CFLAG:475  = 3（变量语义：CFLAG 族，475）
      era.set(`cflag:${target}:475`, 3);
    } else if (
      (era.get(`talent:${target}:85`) || 0) === 1 &&
      ((era.get(`cflag:${target}:475`) || 0) <= 1 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「这就完事了……真扫兴。」`);
      await era.printAndWait(`${target_name}缓缓合拢双腿，眼底闪过几分未尽兴的空落。`);
      // CFLAG:475  = 2（变量语义：CFLAG 族，475）
      era.set(`cflag:${target}:475`, 2);
    } else if (
      (era.get(`cflag:${target}:475`) || 0) === 0 ||
      game.kojo.口上开关 === 2
    ) {
      await era.printAndWait(`「总算撤下去了……快把这堆滑溜溜的玩意儿清干净！」`);
      await era.printAndWait(`${target_name}急促地喘着气，好不容易才把发软的双腿重新并拢。`);
      // CFLAG:475  = 1（变量语义：CFLAG 族，475）
      era.set(`cflag:${target}:475`, 1);
    }
    return 0;
  }

  // ， 触手凌辱乳头（COM104）→ JUMP COM15，tequip:15 ，
  if (era_flag.selectcom === 104 && era.get(`tequip:${target}:15`)) {
    if ((era.get(`cflag:${target}:476`) || 0) === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`「呵，连乳尖都不肯放过……真够贪心的嘛！♪」`);
        await era.printAndWait(
          `细长柔软的触手刚缠上乳头，${target_name}胸前那两点便立刻挺立了起来。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「魔王大人……专门挑胸前欺负，可不地道啊……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}缩了缩肩膀，触手每拨弄一下，她便轻颤一回。`,
        );
      } else {
        await era.printAndWait(`「你这变态……手脚往哪儿放呢，滚开！」`);
        await era.printAndWait(
          `${target_name}猛力一挣，缠绕的触手反倒像绳索般收得更紧。`,
        );
      }
      // CFLAG:476  = 1（变量语义：CFLAG 族，476；COM104 初回）
      era.set(`cflag:${target}:476`, 1);
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        ((era.get(`cflag:${target}:476`) || 0) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「再掐重一点啊！光这么蹭有什么意思，使劲捏！♪」`);
        await era.printAndWait(
          `${target_name}干脆挺高胸膛，主动把发硬的乳尖往触手尖上送。`,
        );
        // CFLAG:476  = 6（变量语义：CFLAG 族，476）
        era.set(`cflag:${target}:476`, 6);
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        ((era.get(`cflag:${target}:476`) || 0) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「魔王大人……${sc()}的胸口被撩得发烫，都快站不稳了……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}的呼吸越发急促短浅，双肩止不住地发抖。`,
        );
        // CFLAG:476  = 5（变量语义：CFLAG 族，476）
        era.set(`cflag:${target}:476`, 5);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        ((era.get(`cflag:${target}:476`) || 0) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……拿这玩意儿磨胸口，算你狠……」`);
        await era.printAndWait(
          `${target_name}死死咬住下唇，把快要溢出喉咙的轻哼硬吞了回去。`,
        );
        // CFLAG:476  = 4（变量语义：CFLAG 族，476）
        era.set(`cflag:${target}:476`, 4);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 2 &&
        ((era.get(`cflag:${target}:476`) || 0) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「别扯……再这么拉扯下去要肿了，混账！」`);
        await era.printAndWait(
          `${target_name}抬手想去拨开，手腕却在半空被另一根触手稳稳按回。`,
        );
        // CFLAG:476  = 3（变量语义：CFLAG 族，476）
        era.set(`cflag:${target}:476`, 3);
      } else if (
        (era.get(`mark:${target}:2`) || 0) <= 1 &&
        ((era.get(`cflag:${target}:476`) || 0) <= 1 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「差不多行了……快让它停下！」`);
        await era.printAndWait(
          `${target_name}绷紧下颌强装镇定，耳根却早已烧得通红。`,
        );
        // CFLAG:476  = 2（变量语义：CFLAG 族，476）
        era.set(`cflag:${target}:476`, 2);
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 104 &&
    ((era.get(`tequip:${target}:15`) || 0) === 0)
  ) {
    if (
      (era.get(`talent:${target}:76`) || 0) === 1 &&
      ((era.get(`cflag:${target}:477`) || 0) <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「这就松开了？多缠一会儿又不会掉块肉，真小气！♪」`);
      await era.printAndWait(
        `触手退去后，${target_name}挺立充血的乳尖毫无遮掩地暴露在空气里。`,
      );
      // CFLAG:477  = 3（变量语义：CFLAG 族，477）
      era.set(`cflag:${target}:477`, 3);
    } else if (
      (era.get(`talent:${target}:85`) || 0) === 1 &&
      ((era.get(`cflag:${target}:477`) || 0) <= 1 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「魔王大人……松开了还是麻麻的，你得负责揉揉才行。」`);
      await era.printAndWait(
        `${target_name}用手虚按着胸口，紧绷的神色总算缓和了下来。`,
      );
      // CFLAG:477  = 2（变量语义：CFLAG 族，477）
      era.set(`cflag:${target}:477`, 2);
    } else if (
      (era.get(`cflag:${target}:477`) || 0) === 0 ||
      game.kojo.口上开关 === 2
    ) {
      await era.printAndWait(`「总算撒手了……真是个麻烦玩意儿。」`);
      await era.printAndWait(
        `${target_name}揉着被勒出红印的胸口，冷冷瞪了过来。`,
      );
      // CFLAG:477  = 1（变量语义：CFLAG 族，477）
      era.set(`cflag:${target}:477`, 1);
    }
    return 0;
  }

  // ， 触手榨乳（COM105）→ JUMP COM16，tequip:16 ，
  if (era_flag.selectcom === 105 && era.get(`tequip:${target}:16`)) {
    if ((era.get(`cflag:${target}:478`) || 0) === 0 && allow_legacy_resist_first(target)) {
      if ((era.get(`abl:${target}:1`) || 0) >= 3) {
        await era.printAndWait(`「嘶……这吸盘劲儿也太大了点吧……！」`);
        await era.printAndWait(
          `吸盘刚扣上胸前，${target_name}腰际便猛地一软，差点没站稳。`,
        );
      } else {
        await era.printAndWait(`「喂、别乱吸啊！又挤不出东西，折腾什么！」`);
        await era.printAndWait(
          `${target_name}弓背想往后躲，可那只吸盘死死贴在胸前，半寸也不肯松。`,
        );
      }
      // CFLAG:478  = 1（变量语义：CFLAG 族，478；COM105 初回）
      era.set(`cflag:${target}:478`, 1);
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        ((era.get(`cflag:${target}:478`) || 0) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「使劲吸啊！有本事就全都给我榨干净！♪」`);
        await era.printAndWait(
          `${target_name}主动把胸往前压进吸盘里，乳尖很快被吮得通红发亮。`,
        );
        // CFLAG:478  = 6（变量语义：CFLAG 族，478）
        era.set(`cflag:${target}:478`, 6);
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        ((era.get(`cflag:${target}:478`) || 0) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「魔王大人……${sc()}的胸被吸得又胀又麻，简直要命……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}抬手按住胸侧，指尖不知不觉陷进了温热的软肉里。`,
        );
        // CFLAG:478  = 5（变量语义：CFLAG 族，478）
        era.set(`cflag:${target}:478`, 5);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        ((era.get(`cflag:${target}:478`) || 0) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「别再吸了……那边已经受不住了……」`);
        await era.printAndWait(
          `${target_name}耳根通红地别过脸，胸前高耸充血的模样却半分骗不了人。`,
        );
        // CFLAG:478  = 4（变量语义：CFLAG 族，478）
        era.set(`cflag:${target}:478`, 4);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 2 &&
        ((era.get(`cflag:${target}:478`) || 0) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「痛死了！吸这么狠，你想扯掉一块肉吗！」`);
        await era.printAndWait(
          `${target_name}拼命扭动上身，想把那只死咬不放的吸盘从胸前甩开。`,
        );
        // CFLAG:478  = 3（变量语义：CFLAG 族，478）
        era.set(`cflag:${target}:478`, 3);
      } else if (
        (era.get(`mark:${target}:2`) || 0) <= 1 &&
        ((era.get(`cflag:${target}:478`) || 0) <= 1 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「你把${sc()}当什么使唤了？待宰的牲口吗！」`);
        await era.printAndWait(
          `${target_name}咬碎了银牙，眼里燃着被人当畜生对待的屈辱与怒火。`,
        );
        // CFLAG:478  = 2（变量语义：CFLAG 族，478）
        era.set(`cflag:${target}:478`, 2);
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 105 &&
    ((era.get(`tequip:${target}:16`) || 0) === 0)
  ) {
    if (
      (era.get(`talent:${target}:76`) || 0) === 1 &&
      ((era.get(`cflag:${target}:479`) || 0) <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「怎么停了？我胸口还胀得难受呢，别半途而废啊！♪」`);
      await era.printAndWait(
        `${target_name}双手托起胸脯，故意朝${player_name}的方向晃了晃。`,
      );
      // CFLAG:479  = 3（变量语义：CFLAG 族，479）
      era.set(`cflag:${target}:479`, 3);
    } else if (
      (era.get(`talent:${target}:85`) || 0) === 1 &&
      ((era.get(`cflag:${target}:479`) || 0) <= 1 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「魔王大人……吸完了就这么晾着，也太狠心了吧。」`);
      await era.printAndWait(
        `${target_name}捂着发烫的胸口，呼吸半晌才平复下来。`,
      );
      // CFLAG:479  = 2（变量语义：CFLAG 族，479）
      era.set(`cflag:${target}:479`, 2);
    } else if (
      (era.get(`cflag:${target}:479`) || 0) === 0 ||
      game.kojo.口上开关 === 2
    ) {
      await era.printAndWait(`「痛死人了……全都被吸肿了，晦气！」`);
      await era.printAndWait(
        `${target_name}低头打量着胸前刺眼的红印，沉着脸半天没吭声。`,
      );
      // CFLAG:479  = 1（变量语义：CFLAG 族，479）
      era.set(`cflag:${target}:479`, 1);
    }
    return 0;
  }

  // ， 触手紧缚（COM106）→ JUMP COM44，tequip:44 ，
  if (era_flag.selectcom === 106 && era.get(`tequip:${target}:44`)) {
    if ((era.get(`cflag:${target}:480`) || 0) === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`「动弹不得的感觉真不赖……这姿势挺带劲的嘛！♪」`);
        await era.printAndWait(
          `${target_name}被触手高高吊起，脚尖离地不过寸许，整个人悬在半空。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「魔王大人……勒得这么紧，是生怕我跑了不成？」`);
        await era.printAndWait(
          `${target_name}试着挣动了一下，缠身的触手反倒贴得更严实了。`,
        );
      } else {
        await era.printAndWait(`「快放开${sc()}！绑成这样算什么本事！」`);
        await era.printAndWait(
          `${target_name}挣扎得满脸涨红，可身上的触手却纹丝不动。`,
        );
      }
      // CFLAG:480  = 1（变量语义：CFLAG 族，480；COM106 初回）
      era.set(`cflag:${target}:480`, 1);
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        ((era.get(`cflag:${target}:480`) || 0) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「再勒紧一点嘛！我就喜欢被捆得死死的滋味！♪」`);
        await era.printAndWait(
          `${target_name}在束缚间刻意调整着腰胯的角度，主动摆出更挑逗的姿态。`,
        );
        // CFLAG:480  = 6（变量语义：CFLAG 族，480）
        era.set(`cflag:${target}:480`, 6);
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        ((era.get(`cflag:${target}:480`) || 0) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「魔王大人……绑成这样，${sc()}可真成你的囊中之物咯。」`);
        await era.printAndWait(
          `${target_name}抬眼迎上${player_name}的目光，眼底非但没有求饶，反倒透着几分挑衅。`,
        );
        // CFLAG:480  = 5（变量语义：CFLAG 族，480）
        era.set(`cflag:${target}:480`, 5);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        ((era.get(`cflag:${target}:480`) || 0) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「爱绑就绑着吧……反正我也挣不开。」`);
        await era.printAndWait(
          `${target_name}索性泄了力气不再白费劲，只冷着脸把头转向一边。`,
        );
        // CFLAG:480  = 4（变量语义：CFLAG 族，480）
        era.set(`cflag:${target}:480`, 4);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 2 &&
        ((era.get(`cflag:${target}:480`) || 0) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「勒得慌！痛死了……快给我松开一点！」`);
        await era.printAndWait(
          `${target_name}焦躁地扭动着身体，苍白的皮肤上很快勒出一道道深红的印子。`,
        );
        // CFLAG:480  = 3（变量语义：CFLAG 族，480）
        era.set(`cflag:${target}:480`, 3);
      } else if (
        (era.get(`mark:${target}:2`) || 0) <= 1 &&
        ((era.get(`cflag:${target}:480`) || 0) <= 1 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「净使这种下三滥的捆人手段，真够寒酸的！」`);
        await era.printAndWait(
          `${target_name}偏过头去，连放狠话的嗓音都止不住发颤。`,
        );
        // CFLAG:480  = 2（变量语义：CFLAG 族，480）
        era.set(`cflag:${target}:480`, 2);
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 106 &&
    ((era.get(`tequip:${target}:44`) || 0) === 0)
  ) {
    if (
      (era.get(`talent:${target}:76`) || 0) === 1 &&
      ((era.get(`cflag:${target}:481`) || 0) <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「这就松绑了？真可惜，下回记得多吊我一会儿啊！♪」`);
      await era.printAndWait(
        `${target_name}慢条斯理地揉着发红的手腕，嘴角噙着意犹未尽的笑。`,
      );
      // CFLAG:481  = 3（变量语义：CFLAG 族，481）
      era.set(`cflag:${target}:481`, 3);
    } else if (
      (era.get(`talent:${target}:85`) || 0) === 1 &&
      ((era.get(`cflag:${target}:481`) || 0) <= 1 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「瞧瞧，浑身上下全是勒痕……回头你得赔我点甜头。」`);
      await era.printAndWait(
        `${target_name}抚摸着手臂上的红印，双腿发软，一时还站不太稳。`,
      );
      // CFLAG:481  = 2（变量语义：CFLAG 族，481）
      era.set(`cflag:${target}:481`, 2);
    } else if (
      (era.get(`cflag:${target}:481`) || 0) === 0 ||
      game.kojo.口上开关 === 2
    ) {
      await era.printAndWait(`「总算解开了……浑身骨头都快散架了。」`);
      await era.printAndWait(
        `${target_name}双脚一沾地便腿软蹲下，肩膀仍在剧烈起伏。`,
      );
      // CFLAG:481  = 1（变量语义：CFLAG 族，481）
      era.set(`cflag:${target}:481`, 1);
    }
    return 0;
  }

  // ， 触手灌肠（COM107）→ JUMP COM46，tequip:46 ，
  if (era_flag.selectcom === 107 && era.get(`tequip:${target}:46`)) {
    if ((era.get(`cflag:${target}:482`) || 0) === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`「哈啊，灌进来了……肚子里滚烫发胀的，真刺激！♪」`);
        await era.printAndWait(
          `${target_name}的小腹明显鼓起了一块，随着液体涌入还在细细抽动。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「魔王大人……肚子里胀得发慌，快要撑不住了……」`);
        await era.printAndWait(
          `${target_name}双手死死按住鼓胀的小腹，双膝抖得几乎站不住脚。`,
        );
      } else {
        await era.printAndWait(`「慢、慢着！那么粗的玩意儿硬塞进来，会裂开的！」`);
        await era.printAndWait(
          `${target_name}被压得动弹不得，只能眼睁睁看着那根粗触手长驱直入。`,
        );
      }
      // CFLAG:482  = 1（变量语义：CFLAG 族，482；COM107 初回）
      era.set(`cflag:${target}:482`, 1);
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        ((era.get(`cflag:${target}:482`) || 0) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「继续灌啊！别停，把里面全都给我塞满！♪」`);
        await era.printAndWait(
          `${target_name}主动挺腰将粗触手往深处吞去，小腹随之又鼓起一圈。`,
        );
        // CFLAG:482  = 6（变量语义：CFLAG 族，482）
        era.set(`cflag:${target}:482`, 6);
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        ((era.get(`cflag:${target}:482`) || 0) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「魔王大人……再灌下去，${sc()}真的要憋不住了……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}死死夹紧双腿，从脸颊到脖颈全都红透了。`,
        );
        // CFLAG:482  = 5（变量语义：CFLAG 族，482）
        era.set(`cflag:${target}:482`, 5);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        ((era.get(`cflag:${target}:482`) || 0) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「咕……够了，别再往里灌了，混账……」`);
        await era.printAndWait(
          `${target_name}捂着发胀的小腹，腰肢却已不受控地剧烈颤抖。`,
        );
        // CFLAG:482  = 4（变量语义：CFLAG 族，482）
        era.set(`cflag:${target}:482`, 4);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 2 &&
        ((era.get(`cflag:${target}:482`) || 0) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「好胀……快停手，肚皮都要撑爆了！」`);
        await era.printAndWait(
          `${target_name}咬紧牙关死命强忍，额角很快渗出细密的冷汗。`,
        );
        // CFLAG:482  = 3（变量语义：CFLAG 族，482）
        era.set(`cflag:${target}:482`, 3);
      } else if (
        (era.get(`mark:${target}:2`) || 0) <= 1 &&
        ((era.get(`cflag:${target}:482`) || 0) <= 1 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「你把${sc()}当什么器皿使唤了？滚开，你这人渣！」`);
        await era.printAndWait(
          `${target_name}咬破了唇角，羞愤交加，整个人气得发抖。`,
        );
        // CFLAG:482  = 2（变量语义：CFLAG 族，482）
        era.set(`cflag:${target}:482`, 2);
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 107 &&
    ((era.get(`tequip:${target}:46`) || 0) === 0)
  ) {
    if (
      (era.get(`talent:${target}:76`) || 0) === 1 &&
      ((era.get(`cflag:${target}:483`) || 0) <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「哈啊……一口气全排出来，简直爽透了！♪」`);
      await era.printAndWait(
        `${target_name}彻底瘫软在地上，胸口急促起伏，脸上满是释放后的畅快。`,
      );
      // CFLAG:483  = 3（变量语义：CFLAG 族，483）
      era.set(`cflag:${target}:483`, 3);
    } else if (
      (era.get(`talent:${target}:85`) || 0) === 1 &&
      ((era.get(`cflag:${target}:483`) || 0) <= 1 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「别盯着看啊……转过头去，丢死人了！」`);
      await era.printAndWait(
        `${target_name}拼命拿手臂挡住脸，连耳垂都红得快滴出血来。`,
      );
      // CFLAG:483  = 2（变量语义：CFLAG 族，483）
      era.set(`cflag:${target}:483`, 2);
    } else if (
      (era.get(`cflag:${target}:483`) || 0) === 0 ||
      game.kojo.口上开关 === 2
    ) {
      await era.printAndWait(`「滚出去……谁准你一直盯着看的！」`);
      await era.printAndWait(
        `${target_name}狼狈地缩成一团，羞耻得连抬头的力气都没了。`,
      );
      // CFLAG:483  = 1（变量语义：CFLAG 族，483）
      era.set(`cflag:${target}:483`, 1);
    }
    return 0;
  }

  // ， 触手口辱（COM108）→ 真身，tequip:98 ，
  // 嘴里堵着东西 ⇒ 台词只留喉音与断句，不做长句。
  if (era_flag.selectcom === 108 && era.get(`tequip:${target}:98`)) {
    if ((era.get(`cflag:${target}:484`) || 0) === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`「唔嗯……深处……全吞进去了……真带劲！♪」`);
        await era.printAndWait(
          `${target_name}主动卷起舌尖缠住触手，喉头一收一放地卖力吞吐着。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「唔……魔王大人……顶到喉咙眼了……慢点……」`);
        await era.printAndWait(
          `${target_name}含着触手仰眼望向${player_name}，眼角已逼出了一层水光。`,
        );
      } else {
        await era.printAndWait(`「唔呜……滚开……混账东西……！」`);
        await era.printAndWait(
          `${target_name}的嘴被撑得合不拢，抬手想推开触手，却只狼狈地按在了自己脸上。`,
        );
      }
      // CFLAG:484  = 1（变量语义：CFLAG 族，484；COM108 初回）
      era.set(`cflag:${target}:484`, 1);
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        ((era.get(`cflag:${target}:484`) || 0) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「唔嗯……还要更深……别客气！♪」`);
        await era.printAndWait(
          `${target_name}干脆自己把脸往前送，喉咙深处发出一声沉闷的吞咽声。`,
        );
        // CFLAG:484  = 6（变量语义：CFLAG 族，484）
        era.set(`cflag:${target}:484`, 6);
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        ((era.get(`cflag:${target}:484`) || 0) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……塞得太满了……咽不下去……」`);
        await era.printAndWait(
          `${target_name}嘴里被堵得严严实实，生理性的泪水顺着眼角滑落下来。`,
        );
        // CFLAG:484  = 5（变量语义：CFLAG 族，484）
        era.set(`cflag:${target}:484`, 5);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        ((era.get(`cflag:${target}:484`) || 0) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「咕唔……行了……别再往里顶了……」`);
        await era.printAndWait(
          `${target_name}闭上眼睛，紧绷的肩膀渐渐垮下来，干脆认了命。`,
        );
        // CFLAG:484  = 4（变量语义：CFLAG 族，484）
        era.set(`cflag:${target}:484`, 4);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 2 &&
        ((era.get(`cflag:${target}:484`) || 0) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔呜……松口……要喘不过气了！」`);
        await era.printAndWait(
          `${target_name}五指猛地收紧，指甲狠狠掐进了${player_name}的小臂里。`,
        );
        // CFLAG:484  = 3（变量语义：CFLAG 族，484）
        era.set(`cflag:${target}:484`, 3);
      } else if (
        (era.get(`mark:${target}:2`) || 0) <= 1 &&
        ((era.get(`cflag:${target}:484`) || 0) <= 1 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「咳唔……拿出去……你这下作东西！」`);
        await era.printAndWait(
          `${target_name}被呛得眼泪直流，喉间满是压不住的干呕与呜咽。`,
        );
        // CFLAG:484  = 2（变量语义：CFLAG 族，484）
        era.set(`cflag:${target}:484`, 2);
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 108 &&
    ((era.get(`tequip:${target}:98`) || 0) === 0)
  ) {
    if (
      (era.get(`talent:${target}:76`) || 0) === 1 &&
      ((era.get(`cflag:${target}:485`) || 0) <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「怎么这就拔出去了？再喂我吞几下嘛！♪」`);
      await era.printAndWait(
        `${target_name}随手抹掉嘴角的银丝，眼神火热地往${player_name}手边凑去。`,
      );
      // CFLAG:485  = 3（变量语义：CFLAG 族，485）
      era.set(`cflag:${target}:485`, 3);
    } else if (
      (era.get(`talent:${target}:85`) || 0) === 1 &&
      ((era.get(`cflag:${target}:485`) || 0) <= 1 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「咳、咳……魔王大人，差点把人呛背过气去……」`);
      await era.printAndWait(
        `${target_name}低头扶着喉咙，嗓音沙哑得不成样子。`,
      );
      // CFLAG:485  = 2（变量语义：CFLAG 族，485）
      era.set(`cflag:${target}:485`, 2);
    } else if (
      (era.get(`cflag:${target}:485`) || 0) === 0 ||
      game.kojo.口上开关 === 2
    ) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「咳！咳咳……哈……你这混账，想呛死我么！」`);
      await era.printAndWait(
        `${target_name}痛苦地弯下腰，连着干呕了好几声才勉强缓过气来。`,
      );
      // CFLAG:485  = 1（变量语义：CFLAG 族，485）
      era.set(`cflag:${target}:485`, 1);
    }
    return 0;
  }

  // ， 触手凌辱阴茎（COM109）→ JUMP COM17，tequip:17 ，
  // 可用条件（`com-tentacle.js:234-239`）要求 TALENT:121（扶她）或 122（男）
  // ⇒ 这一支**只会落在有阴茎的对象身上**，分两句写：男身 / 扶她身。
  if (era_flag.selectcom === 109 && era.get(`tequip:${target}:17`)) {
    if ((era.get(`cflag:${target}:486`) || 0) === 0 && allow_legacy_resist_first(target)) {
      if ((era.get(`talent:${target}:122`) || 0) === 1) {
        await era.printAndWait(`「拿开那玩意儿！别往那儿缠，混账！」`);
        await era.printAndWait(
          `布满肉瘤的触手刚一卷上阴茎，${target_name}整个人便猛地弓起背来。`,
        );
      } else {
        await era.printAndWait(`「别碰那儿！${sc()}怎么会长出这种碍事东西……滚开！」`);
        await era.printAndWait(
          `${target_name}腿间多出的那根被触手紧紧缠住，根部早已渗出一片湿亮。`,
        );
      }
      // CFLAG:486  = 1（变量语义：CFLAG 族，486；COM109 初回）
      era.set(`cflag:${target}:486`, 1);
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        ((era.get(`cflag:${target}:486`) || 0) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「别磨蹭，使劲套弄啊！快点，别停下来！♪」`);
        await era.printAndWait(
          `${target_name}干脆自己挺起腰胯，主动往那一圈圈起伏的肉瘤里送去。`,
        );
        // CFLAG:486  = 6（变量语义：CFLAG 族，486）
        era.set(`cflag:${target}:486`, 6);
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        ((era.get(`cflag:${target}:486`) || 0) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「魔王大人……套得太紧了……${sc()}要兜不住了……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}反手攥紧${player_name}的手腕，双膝止不住地打颤。`,
        );
        // CFLAG:486  = 5（变量语义：CFLAG 族，486）
        era.set(`cflag:${target}:486`, 5);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        ((era.get(`cflag:${target}:486`) || 0) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「够了……别再套弄那儿了……」`);
        await era.printAndWait(
          `${target_name}别开脸强装镇定，腰胯却诚实地朝那根触手贴了过去。`,
        );
        // CFLAG:486  = 4（变量语义：CFLAG 族，486）
        era.set(`cflag:${target}:486`, 4);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 2 &&
        ((era.get(`cflag:${target}:486`) || 0) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「住手！谁准你拿那种恶心玩意儿碰那里的！」`);
        await era.printAndWait(
          `${target_name}拼命想合拢双腿，反倒被粗壮的触手撑得更开。`,
        );
        // CFLAG:486  = 3（变量语义：CFLAG 族，486）
        era.set(`cflag:${target}:486`, 3);
      } else if (
        (era.get(`mark:${target}:2`) || 0) <= 1 &&
        ((era.get(`cflag:${target}:486`) || 0) <= 1 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「下作畜生……你到底想折腾到什么时候！」`);
        await era.printAndWait(
          `${target_name}咬紧后槽牙，脖颈上的青筋都气得绷了起来。`,
        );
        // CFLAG:486  = 2（变量语义：CFLAG 族，486）
        era.set(`cflag:${target}:486`, 2);
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 109 &&
    ((era.get(`tequip:${target}:17`) || 0) === 0)
  ) {
    if (
      (era.get(`talent:${target}:76`) || 0) === 1 &&
      ((era.get(`cflag:${target}:487`) || 0) <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「怎么突然停了？我都还没泄出来呢，别扫兴啊！♪」`);
      await era.printAndWait(
        `${target_name}干脆自己伸手握住那根，目光直勾勾锁在${player_name}脸上。`,
      );
      // CFLAG:487  = 3（变量语义：CFLAG 族，487）
      era.set(`cflag:${target}:487`, 3);
    } else if (
      (era.get(`talent:${target}:85`) || 0) === 1 &&
      ((era.get(`cflag:${target}:487`) || 0) <= 1 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「魔王大人……偏偏挑这时候撒手，真够阴损的。」`);
      await era.printAndWait(
        `${target_name}胸口起伏着喘息，双腿仍在细细打颤。`,
      );
      // CFLAG:487  = 2（变量语义：CFLAG 族，487）
      era.set(`cflag:${target}:487`, 2);
    } else if (
      (era.get(`cflag:${target}:487`) || 0) === 0 ||
      game.kojo.口上开关 === 2
    ) {
      await era.printAndWait(`「哈……总算停手了……你这混账……」`);
      await era.printAndWait(
        `${target_name}单膝跪在地上，缓了好半天才把急促的呼吸压下去。`,
      );
      // CFLAG:487  = 1（变量语义：CFLAG 族，487）
      era.set(`cflag:${target}:487`, 1);
    }
    return 0;
  }

  // ， 穿脱衣服（COM110）→ 真身 `system/train/com-cloth.js:498` ，
  // 这一条与触手族**互斥**（`com_able110` 见到 tequip:90 就拒绝），
  // 语义是「调教者动手给她换/脱」，不是她自己换。
  if (era_flag.selectcom === 110) {
    if ((era.get(`cflag:${target}:488`) || 0) === 0 && allow_legacy_resist_first(target)) {
      await era.printAndWait(`「干嘛……这就打算扒衣服了？」`);
      await era.printAndWait(
        `${player_name}的指尖刚碰到衣襟，${target_name}的肩膀便骤然僵硬起来。`,
      );
      // CFLAG:488  = 1（变量语义：CFLAG 族，488；COM110 初回）
      era.set(`cflag:${target}:488`, 1);
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        ((era.get(`cflag:${target}:488`) || 0) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「想扒就直说嘛，反正你早就眼馋了吧？♪」`);
        await era.printAndWait(
          `${target_name}利落地自己褪下肩带，动作熟稔得根本用不着人催。`,
        );
        // CFLAG:488  = 6（变量语义：CFLAG 族，488）
        era.set(`cflag:${target}:488`, 6);
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        ((era.get(`cflag:${target}:488`) || 0) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「魔王大人想看的话，${sc()}自己来脱便是，省得你扯坏料子。」`);
        await era.printAndWait(
          `${target_name}垂下眼帘去解衣扣，指尖却有些发抖，试了好几下才解开。`,
        );
        // CFLAG:488  = 5（变量语义：CFLAG 族，488）
        era.set(`cflag:${target}:488`, 5);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        ((era.get(`cflag:${target}:488`) || 0) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「别一直盯着看……烦死了。」`);
        await era.printAndWait(
          `${target_name}下意识拿手遮挡了一下，脚下却终究没往后退。`,
        );
        // CFLAG:488  = 4（变量语义：CFLAG 族，488）
        era.set(`cflag:${target}:488`, 4);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 2 &&
        ((era.get(`cflag:${target}:488`) || 0) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「喂，手脚老实点，别乱扯衣服！」`);
        await era.printAndWait(
          `${target_name}往后退了半步，嘴上喝斥着，视线却不敢直视过来。`,
        );
        // CFLAG:488  = 3（变量语义：CFLAG 族，488）
        era.set(`cflag:${target}:488`, 3);
      } else if (
        (era.get(`mark:${target}:2`) || 0) <= 1 &&
        ((era.get(`cflag:${target}:488`) || 0) <= 1 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「动手动脚的干什么？把你的脏手拿开！」`);
        await era.printAndWait(
          `${target_name}抬手狠狠拍开${player_name}的手腕，到底还是没能拦住。`,
        );
        // CFLAG:488  = 2（变量语义：CFLAG 族，488）
        era.set(`cflag:${target}:488`, 2);
      }
      return 0;
    }
  }

  // ============================================================
  // ， 自助舔舐（COM135）/ 自由局部调教（COM150）2026-10-19 补口上 ，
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
  // ⚠ **不许写死任何一种癖好** ， `cstr:7` 是玩家在工房自由输入的字符串
  // （`page-shop-labo.js:2393-2394`），插进台词会出病句 ⇒ 只写「被照着自己
  // 那处癖好对待」的通用反应。
  //
  // **本组没有 ON / OFF 两套**（这两条不是「插着 / 拔掉」类指令，无 tequip
  // 状态机），只按对象状态分档；阶梯与本文件其余分支同构
  // （0 未做 → 1 初回 → 2 抗拒（mark:2 ≤ 1）→ 3 身子先认（mark:2 == 2）→
  // 4 屈服刻印Lv3（mark:2 == 3）→ 5 爱慕(85) → 6 淫乱(76)）；
  // `口上开关 === 2` 时旁路上限、每次出声。
  // **低档不预设亲昵**：2/3 档只到「你」，**不出现「魔王大人」、不带任何
  // 亲热词**（与触手族同一把尺）；骂人话按本文件既有词表取
  // （「蛆虫」「垃圾」「畜生」「下作」）。
  //
  // **槽位**（`_audit/probes/_slot-registry.cjs --claim 442 443 445 446 447 448`
  // 全绿，均为净空段）：K6 135→442、150→443；K7 135→445、150→446；
  // K8 135→447、150→448（三份正文各占一段，性格改写时不会读到别人的进度）。
  // 这两个号在 `facade/chara-kojo.js` 里**没有对应 getter**（门面是生成物，
  // 本工单只许改本文件）⇒ 一律 `era.get` / `era.set` 直读直写；
  // **不要**改写成 `kojo.xxx = v` ， 那只挂在实例上、不进 CFLAG，
  // 每次都会重播初回（与触手族同一教训）。
  // ============================================================

  // ， 自助舔舐（COM135），
  if (era_flag.selectcom === 135) {
    if ((era.get(`cflag:${target}:442`) || 0) === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `「哼，睁大眼看好了！${heart(1)} 自己哪儿最敏感，${sc()}可比谁都门儿清！${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}熟门熟路地将脑袋从颈间摘下捧在掌心，舌尖顺着自己腿间一路游走，半点不露怯。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(
          `「魔王大人……居然要${sc()}自己伺候自己，真够会折腾人的……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}耳根泛红，将脑袋取下捧到腿间，迟疑半秒后还是伸出了湿热的舌尖。`,
        );
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(`「不就是自己舔么……这点花样，吓唬谁呢……」`);
        await era.printAndWait(
          `${target_name}摘下脑袋时指尖还带着几分迟滞，嘴上嫌弃，舌尖却已老老实实贴了上去。`,
        );
      } else {
        await era.printAndWait(
          `「开什么玩笑！让${sc()}自己舔那种地方？你这下作畜生，滚远点！」`,
        );
        await era.printAndWait(
          `${target_name}僵着身子不肯配合，直到被按住后颈才咬着牙把脑袋摘下，眼角早已气得发红。`,
        );
      }
      // CFLAG:442  = 1（变量语义：CFLAG 族，442；COM135 初回）
      era.set(`cflag:${target}:442`, 1);
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        ((era.get(`cflag:${target}:442`) || 0) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……再深一点……${sc()}自己都快停不住了！${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}用不着吩咐便自行摘下脑袋捧紧，舌尖死死追着敏感处舔弄，喉间满是黏腻的水声。`,
        );
        // CFLAG:442  = 6（变量语义：CFLAG 族，442）
        era.set(`cflag:${target}:442`, 6);
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        ((era.get(`cflag:${target}:442`) || 0) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「魔王大人……${sc()}的舌头好像不听使唤了，越舔越上瘾……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}直勾勾盯着${player_name}，一边卖力舔舐自己，一边故意将捧着的头颅微抬方便观赏。`,
        );
        // CFLAG:442  = 5（变量语义：CFLAG 族，442）
        era.set(`cflag:${target}:442`, 5);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        ((era.get(`cflag:${target}:442`) || 0) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「爱看就看吧……反正${sc()}犟也犟不过你！」`);
        await era.printAndWait(
          `${target_name}冷着脸把头颅摘下，动作却比头一回利索了许多。`,
        );
        // CFLAG:442  = 4（变量语义：CFLAG 族，442）
        era.set(`cflag:${target}:442`, 4);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 2 &&
        ((era.get(`cflag:${target}:442`) || 0) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「少拿那种眼神盯着看！只是手滑把脑袋摘下来了而已！」`,
        );
        await era.printAndWait(
          `${target_name}嘴上硬撑，腰肢却在不自觉间轻轻抬起，舔舐的动作也随之慢了半拍。`,
        );
        // CFLAG:442  = 3（变量语义：CFLAG 族，442）
        era.set(`cflag:${target}:442`, 3);
      } else if (
        (era.get(`mark:${target}:2`) || 0) <= 1 &&
        ((era.get(`cflag:${target}:442`) || 0) <= 1 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呸……看什么看，眼珠子不想要了么，垃圾！」`);
        await era.printAndWait(
          `${target_name}勉强摘下脑袋，舌尖刚一碰触便像被烫到般弹开，眼眶里满是憋屈的泪光。`,
        );
        // CFLAG:442  = 2（变量语义：CFLAG 族，442）
        era.set(`cflag:${target}:442`, 2);
      }
      return 0;
    }
  }

  // ， 自由局部调教（COM150），
  // 指令名由实现印（`${fetish}调教`）；动态读取 `cstr:<cid>:7`（空值回落「那里」）。
  if (era_flag.selectcom === 150) {
    const fetish = String(era.get(`cstr:${target}:7`) || '').trim() || '那里';
    if ((era.get(`cflag:${target}:443`) || 0) === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「对，就是${fetish}……算你眼神毒，一下就摸准了${sc()}的命门！${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}不等开口便主动把${fetish}凑到${player_name}手边，要碰哪儿便送哪儿，配合得干脆利落。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(
          `「魔王大人……专挑${fetish}下手，${sc()}可招架不住啊……${heart(1)}」`,
        );
        await era.printAndWait(
          `刚被碰触到${fetish}，${target_name}肩膀立刻一缩，手却老老实实地没有拍开。`,
        );
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(`「随你折腾${fetish}……反正${sc()}绝不会开口求饶。」`);
        await era.printAndWait(
          `${target_name}平躺着绷紧身子，唯独被碰到${fetish}时，脚趾藏不住地蜷缩了一下。`,
        );
      } else {
        await era.printAndWait(`「你的手往哪儿摸呢！谁准你碰${fetish}的，下作蛆虫！」`);
        await era.printAndWait(
          `${target_name}把双腿并得死紧，直到被强行按开膝盖，才惊觉对方打算从${fetish}下手。`,
        );
      }
      // CFLAG:443  = 1（变量语义：CFLAG 族，443；COM150 初回）
      era.set(`cflag:${target}:443`, 1);
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        ((era.get(`cflag:${target}:443`) || 0) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「这点劲儿哪够啊，再重一点！${sc()}的${fetish}早被你调教得离不得手了！${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}一把抓住${player_name}的手腕往${fetish}按，自己先顺势迎合着动了起来。`,
        );
        // CFLAG:443  = 6（变量语义：CFLAG 族，443）
        era.set(`cflag:${target}:443`, 6);
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        ((era.get(`cflag:${target}:443`) || 0) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「魔王大人……被你这么摆弄${fetish}，${sc()}脑子都快发懵了……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}低声嘀咕完便把脸转向墙侧，腰身却悄悄朝${player_name}挪近了半寸。`,
        );
        // CFLAG:443  = 5（变量语义：CFLAG 族，443）
        era.set(`cflag:${target}:443`, 5);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        ((era.get(`cflag:${target}:443`) || 0) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哼，想碰${fetish}就碰吧……反正${sc()}也拦不住你的手。」`);
        await era.printAndWait(
          `${target_name}不再死死夹紧双腿，被碰到${fetish}时只紧咬下唇，硬是没泄出声响。`,
        );
        // CFLAG:443  = 4（变量语义：CFLAG 族，443）
        era.set(`cflag:${target}:443`, 4);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 2 &&
        ((era.get(`cflag:${target}:443`) || 0) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「别碰${fetish}！那里跟别处没什么两样，少自作聪明！」`);
        await era.printAndWait(
          `${target_name}嘴上撇得干干净净，指尖刚落上去，那片皮肤却先起了一阵细密的战栗。`,
        );
        // CFLAG:443  = 3（变量语义：CFLAG 族，443）
        era.set(`cflag:${target}:443`, 3);
      } else if (
        (era.get(`mark:${target}:2`) || 0) <= 1 &&
        ((era.get(`cflag:${target}:443`) || 0) <= 1 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「滚开！谁准你碰${fetish}的……你这畜生！」`,
        );
        await era.printAndWait(
          `${target_name}猛地缩成一团，被触及${fetish}时，整副身子立时绷得像块铁板。`,
        );
        // CFLAG:443  = 2（变量语义：CFLAG 族，443）
        era.set(`cflag:${target}:443`, 2);
      }
      return 0;
    }
  }

  // ============================================================
  // ， 阴茎互捅（COM122）2026-10-19 补口上 ，
  //
  // **方向以实现为准**：122（`system/train/com-advanced.js:1206 com122`、
  // `:1193 message_b122`）是**调教者与对象各自用阴茎相互摩擦**
  // （正文「用勃起的阴茎相互摩擦着…」；对象 PALAM:3 过 Lv 时
  // 「用已经湿掉的阴茎摩擦着自己的阴茎…」）， **对等摩擦，不是插入**，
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
  // `口上开关 === 2` 时旁路上限、每次出声。
  // **语感按本文件正文**（铁律 7）：自称 `${sc()}`、写死「魔王大人」、
  // 最高档用字面 ♥、其余档用 `${heart(1)}`；嘴上是骂人话（畜生 / 垃圾）
  // 底下却先起反应。**低档不预设亲昵** ， 2/3 档只到 `${sc()}` 与「你」，
  // 不出现「魔王大人」、不带任何亲热词。
  //
  // **槽位**（`_audit/probes/_slot-registry.cjs --claim 449 489 516` 全绿，
  // 均为净空段）：K6 122→**449**、K7 122→489、K8 122→516（三份正文各占一段，
  // 性格改写时不会读到别人的进度）。该号在 `facade/chara-kojo.js` 里
  // **没有对应 getter**（门面是生成物，本工单只许改本文件）⇒ 一律
  // `era.get()` / `era.set()` 直读直写；**不要**改写成 `kojo.xxx = v` ，
  // 那只挂在实例上、不进 CFLAG，每次都会重播初回（与触手族同一教训）。
  // ============================================================

  // ， 阴茎互捅（COM122），
  if (era_flag.selectcom === 122) {
    if ((era.get(`cflag:${target}:449`) || 0) === 0 && allow_legacy_resist_first(target)) {
      if ((era.get(`talent:${target}:122`) || 0) === 1) {
        // 男身
        await era.printAndWait(
          `「呸，让${sc()}拿这根跟你互相蹭？真亏你想得出这么下作的玩法！」`,
        );
        await era.printAndWait(
          `${target_name}嘴上骂得刻薄，胯下那根却早已诚实地抬起了头；两根刚一贴合，呼吸立时乱了一拍。`,
        );
      } else {
        // 扶她身
        await era.printAndWait(
          `「${sc()}怎么会长出这种鬼东西……别拿你的往这边贴，下作混账！」`,
        );
        await era.printAndWait(
          `${target_name}腿间多出的那根暴露在外，刚与你的贴到一处磨蹭，嗓音便骤然变了调。`,
        );
      }
      // CFLAG:449  = 1（变量语义：CFLAG 族，449；COM122 初回）
      era.set(`cflag:${target}:449`, 1);
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        ((era.get(`cflag:${target}:449`) || 0) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「魔王大人的烫得吓人……${sc()}的也硬成这样了，别停，再用力蹭啊♥」`,
        );
        await era.printAndWait(
          `${target_name}主动把腰往前一顶，让两根紧紧贴合摩擦，根本不用人带。`,
        );
        // CFLAG:449  = 6（变量语义：CFLAG 族，449）
        era.set(`cflag:${target}:449`, 6);
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        ((era.get(`cflag:${target}:449`) || 0) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「魔王大人……${sc()}的和你的贴在一块蹭……又烫又麻的，太要命了……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}低头看着两根紧贴磨蹭的模样，脸颊烧红了一片，却始终没伸手阻拦。`,
        );
        // CFLAG:449  = 5（变量语义：CFLAG 族，449）
        era.set(`cflag:${target}:449`, 5);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        ((era.get(`cflag:${target}:449`) || 0) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哼，爱怎么蹭就怎么蹭……反正${sc()}不会服软。」`);
        await era.printAndWait(
          `${target_name}硬着脖子扭开脸，腰肢却顺着${player_name}摩擦的快慢暗暗摆动，比嘴诚实得多。`,
        );
        // CFLAG:449  = 4（变量语义：CFLAG 族，449）
        era.set(`cflag:${target}:449`, 4);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 2 &&
        ((era.get(`cflag:${target}:449`) || 0) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「别贴过来……拿那根蹭来蹭去能有什么用，无聊透顶！」`,
        );
        await era.printAndWait(
          `${target_name}嘴上嫌弃得厉害，两根刚一相碰，大腿根却立刻绷得死紧。`,
        );
        // CFLAG:449  = 3（变量语义：CFLAG 族，449）
        era.set(`cflag:${target}:449`, 3);
      } else if (
        (era.get(`mark:${target}:2`) || 0) <= 1 &&
        ((era.get(`cflag:${target}:449`) || 0) <= 1 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「滚远点！谁准你拿那玩意儿贴着${sc()}蹭的……垃圾！」`,
        );
        await era.printAndWait(
          `${target_name}拼命把腰往旁边拧，被追着贴上来磨蹭时，喉间还是漏出了一记没压住的喘息。`,
        );
        // CFLAG:449  = 2（变量语义：CFLAG 族，449）
        era.set(`cflag:${target}:449`, 2);
      }
      return 0;
    }
  }

  // ============================================================
  // ， 淋浴（COM18）/ 拘束衣穿着（COM47）/ 践踏（COM48）/
  //    肛门电极（COM49）2026-10-19 补口上 ，
  //
  // **方向与状态机一律以实现为准**：
  //    18（`system/train/com-toy.js:518 com18`；`:547`
  //     `set_tq(target, 18, 1 - tq(target, 18))`）， **两态开关**。
  //     `message_b`（`:1498-1515`）印在**取反之前**；口上跑在指令**之后**
  //     ⇒ `tequip:18` 已置＝**刚开**、已清＝**刚关**。
  //    47（`system/train/com-sm.js:888 com47`；`:896` 脱下 / `:906` 穿上）
  //     ， **两态**，方向是**调教者给对象套上束缚衣**（被绑的是对象这边，
  //     `com47` 把 `tequip:47` 装在 TARGET 身上）。
  //    48（`com-sm.js:930 com48`）， **一次性**，方向是**调教者用脚踩对象**：
  //     `message_b48`（`com-sm.js:2089-2093`）逐字是
  //     「${player_name}把${tname}的…阴茎、用脚踩着…」
  //     ⇒ 台词一侧永远是**被踩**的那一边，**不写「她去踩谁」**。
  //     ⚠ 同一族里的 `event_seitsu_ashikoki`（`:975-1010`）那句
  //     「${player}的阴茎被践踏着」与 `message_b48` **方向相反**（实现内部
  //     不一致，见交付回报「不确定处」）；本层以每次都会印的 `message_b48`
  //     为准，不跟那句走。
  //    49（`com-sm.js:1034 com49`；`:1116` toggle）， **两态**，肛门电极
  //     的插入 / 拔出；`tequip:49` 已置＝刚插入、已清＝刚拔出。
  //
  // 档位梯子照本文件那把尺（`talent:76`→6 / `talent:85`→5 /
  // `mark:2==3`→4 / `mark:2==2`→3 / 其余→2，初回 `counter==0` 写 1）；
  // `口上开关 === 2` 时旁路上限、每次出声。
  // **语感按本文件正文**（铁律 7）：自称 `${sc()}`、最高档带 `${heart(1)}`、
  // 嘴上是骂人话（畜生 / 垃圾 / 蛆虫 / 下作），高档次称「魔王大人」。
  // **低档不预设亲昵** ， 2/3 档只到 `${sc()}` 与「你」，不出现「魔王大人」、
  // 不带任何亲热词。
  //
  // **槽位**（`_audit/probes/_slot-registry.cjs --claim 132 133 134 135`
  // 全绿，均在净空段 132-150 内）：K6 18→132、47→133、48→134、49→135。
  // 这几个号在 `facade/chara-kojo.js` 里**没有对应 getter**（门面是生成物，
  // 本工单只许改本文件）⇒ 一律 `era.get()` / `era.set()` 直读直写；
  // **不要**改写成 `kojo.xxx = v` ， 那只挂在实例上、不进 CFLAG，
  // 每次都会重播初回（与触手族同一教训）。
  // ============================================================

  // ， 淋浴（COM18，两态），
  if (era_flag.selectcom === 18) {
    if (era.get(`tequip:${target}:18`)) {
      // ， 刚开（`tequip:18` 已置），
      if ((era.get(`cflag:${target}:132`) || 0) === 0) {
        if ((era.get(`talent:${target}:76`) || 0) === 1) {
          await era.printAndWait(
            `「水温倒调得顺手，既然要洗，就别偷懒，把${sc()}从头到脚伺候透了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}仰起下巴迎着热流，眼角带笑地扫了${player_name}一眼，腰肢已经先一步往水柱底下送。`,
          );
        } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
          await era.printAndWait(
            `「难得魔王大人肯亲自动手，这水温算过关了，省得${sc()}事后再挑毛病${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}嘴角噙着一点算计的笑站在水下，紧绷的肩线在水浇下来后才悄悄松了半寸。`,
          );
        } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
          await era.printAndWait(`「省了${sc()}自己动手的工夫，动作利索点，别磨蹭。」`);
          await era.printAndWait(
            `${target_name}权衡了一秒便闭上眼任水浇透，下巴仍抬着，只把沾湿的碎发拨到耳后。`,
          );
        } else {
          await era.printAndWait(
            `「少拿水龙头糊弄${sc()}，手放老实点，趁机占便宜算什么本事！」`,
          );
          await era.printAndWait(
            `${target_name}抬臂格开水柱，冷笑着骂出声，终究拗不过手劲被按回了淋浴底下。`,
          );
        }
        // CFLAG:132  = 1（变量语义：CFLAG 族，132；COM18 初回）
        era.set(`cflag:${target}:132`, 1);
        return 0;
      } else {
        if (
          (era.get(`talent:${target}:76`) || 0) === 1 &&
          ((era.get(`cflag:${target}:132`) || 0) <= 5 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(
            `「光冲背有什么意思，手往底下走啊，${sc()}够不着的地方正等着呢${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}毫不客气地把腰往水柱和掌心顶去，喉咙里滚出一声带钩的闷哼。`,
          );
          // CFLAG:132  = 6（变量语义：CFLAG 族，132）
          era.set(`cflag:${target}:132`, 6);
        } else if (
          (era.get(`talent:${target}:85`) || 0) === 1 &&
          ((era.get(`cflag:${target}:132`) || 0) <= 4 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「魔王大人亲自替${sc()}冲澡，这待遇说出去可够让人眼红的${heart(1)}」`);
          await era.printAndWait(
            `${target_name}斜睨着${player_name}落下的手，被水汽蒸红的脸颊没躲，反而凑近了些。`,
          );
          // CFLAG:132  = 5（变量语义：CFLAG 族，132）
          era.set(`cflag:${target}:132`, 5);
        } else if (
          (era.get(`mark:${target}:2`) || 0) === 3 &&
          ((era.get(`cflag:${target}:132`) || 0) <= 3 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(`「随你折腾，反正这笔账${sc()}先记着，洗干净了才好算。」`);
          await era.printAndWait(
            `${target_name}偏过脸避开水花，热水漫过肩窝时，挺直的背脊到底矮了半分。`,
          );
          // CFLAG:132  = 4（变量语义：CFLAG 族，132）
          era.set(`cflag:${target}:132`, 4);
        } else if (
          (era.get(`mark:${target}:2`) || 0) === 2 &&
          ((era.get(`cflag:${target}:132`) || 0) <= 2 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(`「水这么烫，你是故意想烫熟${sc()}还是手滑了？」`);
          await era.printAndWait(
            `${target_name}缩了下颈子，皮肤被热水激得泛红，脚下却衡量着没敢退开半步。`,
          );
          // CFLAG:132  = 3（变量语义：CFLAG 族，132）
          era.set(`cflag:${target}:132`, 3);
        } else if (
          (era.get(`mark:${target}:2`) || 0) <= 1 &&
          ((era.get(`cflag:${target}:132`) || 0) <= 1 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(`「把脏手拿开，${sc()}用不着你这种货色假惺惺地伺候。」`);
          await era.printAndWait(
            `${target_name}死盯着墙壁任冷水砸在肩头，掌心一贴上来，整条脊背就绷得像拉满的弓。`,
          );
          // CFLAG:132  = 2（变量语义：CFLAG 族，132）
          era.set(`cflag:${target}:132`, 2);
        }
        return 0;
      }
    } else {
      // ， 刚关（`tequip:18` 已清），
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        ((era.get(`cflag:${target}:132`) || 0) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「这就关水了？${sc()}身上还热着呢，可别虎头蛇尾${heart(1)}」`);
        await era.printAndWait(
          `${target_name}浑身滴着水转过身，目光直勾勾地锁在${player_name}身上，明摆着还没尽兴。`,
        );
        // CFLAG:132  = 6（变量语义：CFLAG 族，132）
        era.set(`cflag:${target}:132`, 6);
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        ((era.get(`cflag:${target}:132`) || 0) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「魔王大人这就收手啦？${sc()}身上还湿漉漉的，不顺便帮着擦干点赏头吗${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}抱起手臂靠在雾气里，眼神却挑衅似的往${player_name}胸口瞟，发梢的水珠啪嗒砸在地上。`,
        );
        // CFLAG:132  = 5（变量语义：CFLAG 族，132）
        era.set(`cflag:${target}:132`, 5);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        ((era.get(`cflag:${target}:132`) || 0) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「停得倒快，哼，省得${sc()}站着发冷。」`);
        await era.printAndWait(
          `${target_name}利落地甩了甩湿发，偏开视线，没让${player_name}瞧见眼底的松动。`,
        );
        // CFLAG:132  = 4（变量语义：CFLAG 族，132）
        era.set(`cflag:${target}:132`, 4);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 2 &&
        ((era.get(`cflag:${target}:132`) || 0) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「总算肯停手了，你那点花样也就这样。」`);
        await era.printAndWait(
          `${target_name}暗自吐出半口气，湿透的身子僵在原地，耳根却烧得藏不住。`,
        );
        // CFLAG:132  = 3（变量语义：CFLAG 族，132）
        era.set(`cflag:${target}:132`, 3);
      } else if (
        (era.get(`mark:${target}:2`) || 0) <= 1 &&
        ((era.get(`cflag:${target}:132`) || 0) <= 1 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啧，弄得一身狼狈，你这种垃圾就靠这点下三滥手段找痛快？」`);
        await era.printAndWait(
          `${target_name}冷着脸攥紧湿透的布料，侧过肩不肯再给半个正眼。`,
        );
        // CFLAG:132  = 2（变量语义：CFLAG 族，132）
        era.set(`cflag:${target}:132`, 2);
      }
      return 0;
    }
  }

  // ， 拘束衣穿着（COM47，两态），
  if (era_flag.selectcom === 47) {
    if (era.get(`tequip:${target}:47`)) {
      // ， 刚穿上（`tequip:47` 已置），
      if ((era.get(`cflag:${target}:133`) || 0) === 0) {
        if ((era.get(`talent:${target}:76`) || 0) === 1) {
          await era.printAndWait(
            `「呵，挺会找乐子嘛，带子再勒紧些，省得${sc()}等会儿不够带劲${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}干脆地把双臂伸进长袖，回头冲${player_name}挑了挑眉，半点慌乱都看不见。`,
          );
        } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
          await era.printAndWait(
            `「魔王大人把${sc()}捆成这样，待会儿要是伺候不好，可全算在你头上${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}配合地抬起手腕任束带收紧，嘴角挂着带刺的笑，耳垂却先悄悄红了。`,
          );
        } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
          await era.printAndWait(`「捆吧，反正拼蛮力${sc()}也不占便宜，省点力气划算。」`);
          await era.printAndWait(
            `${target_name}打量过束带便把双手背到身后，皮革一圈圈勒上肩胛时，只轻轻咬了下唇。`,
          );
        } else {
          await era.printAndWait(
            `「松手！拿这种下作玩意套在${sc()}身上，你是怕正面赢不了吗！」`,
          );
          await era.printAndWait(
            `${target_name}狠狠扭腕挣了两下，终究被反剪着双臂强行塞进了拘束袖。`,
          );
        }
        // CFLAG:133  = 1（变量语义：CFLAG 族，133；COM47 初回）
        era.set(`cflag:${target}:133`, 1);
        return 0;
      } else {
        if (
          (era.get(`talent:${target}:76`) || 0) === 1 &&
          ((era.get(`cflag:${target}:133`) || 0) <= 5 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(`「扣子拉到底啊，贴着皮肉勒紧才够味，${sc()}就吃这一套${heart(1)}」`);
          await era.printAndWait(
            `${target_name}在紧绷的袖筒里故意顶了顶肩，带子收死的那一刻，喉间立刻逸出一声低笑。`,
          );
          // CFLAG:133  = 6（变量语义：CFLAG 族，133）
          era.set(`cflag:${target}:133`, 6);
        } else if (
          (era.get(`talent:${target}:85`) || 0) === 1 &&
          ((era.get(`cflag:${target}:133`) || 0) <= 4 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(`「魔王大人又玩这招，把${sc()}的手绑死，是打算独吞还是另有安排${heart(1)}」`);
          await era.printAndWait(
            `${target_name}试探着扯了扯背后的束带，见纹丝不动，便顺势低头贴近了${player_name}的肩窝。`,
          );
          // CFLAG:133  = 5（变量语义：CFLAG 族，133）
          era.set(`cflag:${target}:133`, 5);
        } else if (
          (era.get(`mark:${target}:2`) || 0) === 3 &&
          ((era.get(`cflag:${target}:133`) || 0) <= 3 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(`「哼，爱怎么捆随你便，反正${sc()}也没打算白费劲挣。」`);
          await era.printAndWait(
            `${target_name}收起挣扎垂下眼睫，干脆站稳了任皮带扣紧，摆出认账的架势。`,
          );
          // CFLAG:133  = 4（变量语义：CFLAG 族，133）
          era.set(`cflag:${target}:133`, 4);
        } else if (
          (era.get(`mark:${target}:2`) || 0) === 2 &&
          ((era.get(`cflag:${target}:133`) || 0) <= 2 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(`「喂，扣太紧了！袖子卡得${sc()}胳膊都要动不了了！」`);
          await era.printAndWait(
            `${target_name}拧着肩膀一连试探了好几次，越想找空档松脱，皮带反而咬得越死。`,
          );
          // CFLAG:133  = 3（变量语义：CFLAG 族，133）
          era.set(`cflag:${target}:133`, 3);
        } else if (
          (era.get(`mark:${target}:2`) || 0) <= 1 &&
          ((era.get(`cflag:${target}:133`) || 0) <= 1 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「滚开！拿条破带子捆住${sc()}就算你赢了？少做梦！」`);
          await era.printAndWait(
            `${target_name}被裹在厚重袖筒里狠踢了两脚，眼眶气得发红，嘴上仍不肯饶人。`,
          );
          // CFLAG:133  = 2（变量语义：CFLAG 族，133）
          era.set(`cflag:${target}:133`, 2);
        }
        return 0;
      }
    } else {
      // ， 刚脱下（`tequip:47` 已清），
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        ((era.get(`cflag:${target}:133`) || 0) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「这么早解开干嘛？${sc()}才刚尝出甜头，你这就没兴致了${heart(1)}」`);
        await era.printAndWait(
          `${target_name}慢条斯理地揉着勒出红印的手腕，斜眼瞥来，满脸写着嫌弃不够尽兴。`,
        );
        // CFLAG:133  = 6（变量语义：CFLAG 族，133）
        era.set(`cflag:${target}:133`, 6);
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        ((era.get(`cflag:${target}:133`) || 0) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「魔王大人这就放${sc()}自由了？那接下来是不是该换${sc()}讨点回礼${heart(1)}」`);
        await era.printAndWait(
          `${target_name}放下发酸的手臂活动了几下肩头，眼底闪过一点意犹未尽的亮色。`,
        );
        // CFLAG:133  = 5（变量语义：CFLAG 族，133）
        era.set(`cflag:${target}:133`, 5);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        ((era.get(`cflag:${target}:133`) || 0) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「终于肯松绑了？哼，算你还懂分寸。」`);
        await era.printAndWait(
          `${target_name}甩了甩僵硬的胳膊，别过脸去揉手腕，没让${player_name}看清神色。`,
        );
        // CFLAG:133  = 4（变量语义：CFLAG 族，133）
        era.set(`cflag:${target}:133`, 4);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 2 &&
        ((era.get(`cflag:${target}:133`) || 0) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啧，胳膊都勒麻了……你下手就没个轻重？」`);
        await era.printAndWait(
          `${target_name}垂着双臂缓了好一会儿，才皱着眉把发僵的五指一点点抻开。`,
        );
        // CFLAG:133  = 3（变量语义：CFLAG 族，133）
        era.set(`cflag:${target}:133`, 3);
      } else if (
        (era.get(`mark:${target}:2`) || 0) <= 1 &&
        ((era.get(`cflag:${target}:133`) || 0) <= 1 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「总算解开了！这笔账${sc()}可不会就这么算了！」`);
        await era.printAndWait(
          `${target_name}一把甩开拘束衣退开两步，胸口剧烈起伏，眼神冷得像刀子。`,
        );
        // CFLAG:133  = 2（变量语义：CFLAG 族，133）
        era.set(`cflag:${target}:133`, 2);
      }
      return 0;
    }
  }

  // ， 践踏（COM48，一次性），
  // 方向：`message_b48` 逐字是「${player_name}把${tname}的…阴茎、用脚踩着…」
  // ⇒ 调教者踩对象，对象是被踩的一边。
  if (era_flag.selectcom === 48) {
    if ((era.get(`cflag:${target}:134`) || 0) === 0) {
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`「愣着干嘛，踩下来啊，${sc()}这根早就硬得发胀了，别客气${heart(1)}」`);
        await era.printAndWait(
          `${target_name}大剌剌地把腰往${player_name}鞋底送去，仰着颈子发笑，半点被强迫的模样都没有。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「魔王大人居然要用脚踩${sc()}那里……行啊，既然是你，踩坏了可得负责到底${heart(1)}」`);
        await era.printAndWait(
          `${target_name}冷眼看着落下来的鞋底，没躲也没求饶，只轻轻闭上了眼。`,
        );
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(`「要踩就干脆点，别指望${sc()}会像软骨头那样开口讨饶。」`);
        await era.printAndWait(
          `${target_name}仰面躺平不动，鞋底重重压下来时，十根脚趾倏地蜷紧。`,
        );
      } else {
        await era.printAndWait(
          `「你疯了吗！拿臭脚踩${sc()}那里？少拿这种下三滥的把戏羞辱人！」`,
        );
        await era.printAndWait(
          `${target_name}猛地往后缩腿，脚踝却被死死摁住，鞋底碾下来时整条脊背都僵成了铁板。`,
        );
      }
      // CFLAG:134  = 1（变量语义：CFLAG 族，134；COM48 初回）
      era.set(`cflag:${target}:134`, 1);
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        ((era.get(`cflag:${target}:134`) || 0) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「就这点分量？再用点劲碾下来啊，别给${sc()}挠痒痒${heart(1)}」`);
        await era.printAndWait(
          `${target_name}反客为主地挺腰迎着鞋底蹭去，喘得不成整句，眼尾却闪着挑衅的水光。`,
        );
        // CFLAG:134  = 6（变量语义：CFLAG 族，134）
        era.set(`cflag:${target}:134`, 6);
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        ((era.get(`cflag:${target}:134`) || 0) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「被魔王大人踩在脚底下还能硬成这样……这笔买卖，${sc()}怕是赚大了${heart(1)}」`);
        await era.printAndWait(
          `${target_name}抬起手背遮住半张脸，腰胯却诚实地贴着鞋底，连半寸都没挪开。`,
        );
        // CFLAG:134  = 5（变量语义：CFLAG 族，134）
        era.set(`cflag:${target}:134`, 5);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        ((era.get(`cflag:${target}:134`) || 0) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哼，随你踩个够，反正赢家说了算，${sc()}认栽就是。」`);
        await era.printAndWait(
          `${target_name}死咬着后槽牙不肯哼声，两只膝盖却止不住地往里打颤。`,
        );
        // CFLAG:134  = 4（变量语义：CFLAG 族，134）
        era.set(`cflag:${target}:134`, 4);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 2 &&
        ((era.get(`cflag:${target}:134`) || 0) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「喂、别用鞋尖死碾那里！你是想把它踩废吗！」`);
        await era.printAndWait(
          `${target_name}的腰猛地向上弹起，下一秒又被更重的一脚稳稳按回原处。`,
        );
        // CFLAG:134  = 3（变量语义：CFLAG 族，134）
        era.set(`cflag:${target}:134`, 3);
      } else if (
        (era.get(`mark:${target}:2`) || 0) <= 1 &&
        ((era.get(`cflag:${target}:134`) || 0) <= 1 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「把你的脏脚从${sc()}身上挪开！除了踩人你这废物就没别的招数了吗！」`);
        await era.printAndWait(
          `${target_name}拼命扭胯躲闪，鞋底一压实，嘴唇立刻失了血色。`,
        );
        // CFLAG:134  = 2（变量语义：CFLAG 族，134）
        era.set(`cflag:${target}:134`, 2);
      }
      return 0;
    }
  }

  // ， 肛门电极（COM49，两态），
  if (era_flag.selectcom === 49) {
    if (era.get(`tequip:${target}:49`)) {
      // ， 刚插入（`tequip:49` 已置），
      if ((era.get(`cflag:${target}:135`) || 0) === 0) {
        if ((era.get(`talent:${target}:76`) || 0) === 1) {
          await era.printAndWait(
            `「别磨叽了，塞进来吧，${sc()}后面早就空着等你通电了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}主动把腰抬高迎上去，冰凉的电极一没入，喉间便滚出一声挑逗的低喘。`,
          );
        } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
          await era.printAndWait(
            `「魔王大人连这种稀罕玩意都搬出来了？行吧，${sc()}倒要看看你能玩出什么花样${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}身子微缩了一下，还是利落地把腰沉了下去，手指却悄悄扣紧了床沿。`,
          );
        } else if ((era.get(`abl:${target}:3`) || 0) >= 3) {
          await era.printAndWait(`「塞就塞吧，不过先说好，别指望${sc()}会被这点电流吓得乱叫。」`);
          await era.printAndWait(
            `${target_name}冷眼扫过电极棒，深吸一口气，硬生生把冲到嘴边的闷哼咽了回去。`,
          );
        } else {
          await era.printAndWait(
            `「住手！拿这种鬼东西往${sc()}后面捅？你这脑子长蛆的变态！」`,
          );
          await era.printAndWait(
            `${target_name}死命夹紧双腿抗拒，被强行掰开塞入时，生理性的泪花终究涌上了眼眶。`,
          );
        }
        // CFLAG:135  = 1（变量语义：CFLAG 族，135；COM49 初回）
        era.set(`cflag:${target}:135`, 1);
        return 0;
      } else {
        if (
          (era.get(`talent:${target}:76`) || 0) === 1 &&
          ((era.get(`cflag:${target}:135`) || 0) <= 5 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(`「电流再拧大两格啊，${sc()}里面麻得正上头，别小家子气${heart(1)}」`);
          await era.printAndWait(
            `${target_name}的腰胯不受控地跟着电流乱颤，声线早已劈叉，嘴里却还在催着加码。`,
          );
          // CFLAG:135  = 6（变量语义：CFLAG 族，135）
          era.set(`cflag:${target}:135`, 6);
        } else if (
          (era.get(`talent:${target}:85`) || 0) === 1 &&
          ((era.get(`cflag:${target}:135`) || 0) <= 4 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「魔王大人，开关在你手里……里面跳成这样，你可真会折腾${sc()}${heart(1)}」`);
          await era.printAndWait(
            `${target_name}把发烫的脸埋进臂弯，臀瓣却诚实地朝${player_name}的方向抬高了几分。`,
          );
          // CFLAG:135  = 5（变量语义：CFLAG 族，135）
          era.set(`cflag:${target}:135`, 5);
        } else if (
          (era.get(`mark:${target}:2`) || 0) === 3 &&
          ((era.get(`cflag:${target}:135`) || 0) <= 3 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(`「哼，爱通多少电随你，这点酥麻${sc()}还扛得住。」`);
          await era.printAndWait(
            `${target_name}咬紧牙关绷直小腿，指尖却把身下的床单攥出几道死褶。`,
          );
          // CFLAG:135  = 4（变量语义：CFLAG 族，135）
          era.set(`cflag:${target}:135`, 4);
        } else if (
          (era.get(`mark:${target}:2`) || 0) === 2 &&
          ((era.get(`cflag:${target}:135`) || 0) <= 2 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(`「等等、这东西在里面乱跳……！你把档位调太高了吧！」`);
          await era.printAndWait(
            `${target_name}的腰猛地往里一缩，被掌心摁住后又不得不慢慢松开僵硬的腿根。`,
          );
          // CFLAG:135  = 3（变量语义：CFLAG 族，135）
          era.set(`cflag:${target}:135`, 3);
        } else if (
          (era.get(`mark:${target}:2`) || 0) <= 1 &&
          ((era.get(`cflag:${target}:135`) || 0) <= 1 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(`「快给${sc()}拔出去！靠电击找乐子，你也就这点出息！」`);
          await era.printAndWait(
            `${target_name}拼命并拢双腿想把异物挤出来，却被按死腰窝动弹不得。`,
          );
          // CFLAG:135  = 2（变量语义：CFLAG 族，135）
          era.set(`cflag:${target}:135`, 2);
        }
        return 0;
      }
    } else {
      // ， 刚拔出（`tequip:49` 已清），
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        ((era.get(`cflag:${target}:135`) || 0) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「这就抽出来了？${sc()}里面还酥着呢，你可真扫兴${heart(1)}」`);
        await era.printAndWait(
          `${target_name}的腰仍悬在半空，后穴一空，反而耐不住似的故意扭了两下。`,
        );
        // CFLAG:135  = 6（变量语义：CFLAG 族，135）
        era.set(`cflag:${target}:135`, 6);
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        ((era.get(`cflag:${target}:135`) || 0) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「魔王大人这么快就收工了？${sc()}后面还空落落的，不打算换点更实在的填上${heart(1)}」`);
        await era.printAndWait(
          `${target_name}慢悠悠把身子放平，胸口还急促地起伏着，眼神却已经黏了回来。`,
        );
        // CFLAG:135  = 5（变量语义：CFLAG 族，135）
        era.set(`cflag:${target}:135`, 5);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        ((era.get(`cflag:${target}:135`) || 0) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「拔出来了？哼，总算消停。」`);
        await era.printAndWait(
          `${target_name}缓过那阵酥麻才并拢双腿，冷着脸把视线移向别处。`,
        );
        // CFLAG:135  = 4（变量语义：CFLAG 族，135）
        era.set(`cflag:${target}:135`, 4);
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 2 &&
        ((era.get(`cflag:${target}:135`) || 0) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「总算肯拿出来了……你这手脚可真够黑的。」`);
        await era.printAndWait(
          `${target_name}整个人泄了劲似的塌回床面，腰臀间还藏不住地一阵阵抽搐。`,
        );
        // CFLAG:135  = 3（变量语义：CFLAG 族，135）
        era.set(`cflag:${target}:135`, 3);
      } else if (
        (era.get(`mark:${target}:2`) || 0) <= 1 &&
        ((era.get(`cflag:${target}:135`) || 0) <= 1 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「终于滚出去了！少拿那破铁棒在${sc()}眼前晃！」`);
        await era.printAndWait(
          `${target_name}立刻翻身缩到床角，眼尾气得发红，看都不愿再看那根电极一眼。`,
        );
        // CFLAG:135  = 2（变量语义：CFLAG 族，135）
        era.set(`cflag:${target}:135`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 0) {
    if (kojo.爱抚 === 0) {
      mark_first_played();
      if ((era.get(`mark:${target}:2`) || 0) >= 2) {
        await era.printAndWait(`「啧……手往哪儿摸呢，别专挑敏感的地方蹭……唔！」`);
        await era.printAndWait(`${target_name}嘴上骂得利落，被指腹刮过腰侧时，身子却诚实地抖了一下。`);
      } else {
        await era.printAndWait(`「嘁，就这点本事也敢往${sc()}身上招呼？摸够了就滚！」`);
        await era.printAndWait(`${target_name}冷笑着偏开肩膀，厌恶地扭身躲避落下来的手掌。`);
      }
      // CFLAG:301  = 1（变量语义：CFLAG 族，301）
      kojo.爱抚 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.爱抚 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「光在外面不痛不痒地摸有什么用？往要紧处招呼啊，笨手笨脚的${heart(1)}」`);
        await era.printAndWait(
          `${target_name}一把攥住${player_name}的手腕，毫不客气地按向自己最敏锐的软肉。`,
        );
        // CFLAG:301  = 6（变量语义：CFLAG 族，301）
        kojo.爱抚 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.爱抚 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人的手倒是挺暖和……摸得这么仔细，是打算把${sc()}从里到外都算成你的私产吗${heart(1)}」`);
        await era.printAndWait(
          `${target_name}非但没躲，反而顺着掌心把身子靠实了些，喉咙里漏出几声满意的轻哼。`,
        );
        // CFLAG:301  = 5（变量语义：CFLAG 族，301）
        kojo.爱抚 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.爱抚 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「喂、别总往那儿揉……哈啊……算你手快……」`);
        await era.printAndWait(`${target_name}想拍开那只不老实的手，指尖刚抬到一半就软绵绵地垂了下去。`);
        // CFLAG:301  = 4（变量语义：CFLAG 族，301）
        kojo.爱抚 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 2 &&
        (kojo.爱抚 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「真是……拿你没辙，摸就摸吧，别太得寸进尺。」`);
        await era.printAndWait(`${target_name}嘴上嫌弃着，却干脆放松了肩膀，任由${player_name}的手指在皮肤上游走。`);
        // CFLAG:301  = 3（变量语义：CFLAG 族，301）
        kojo.爱抚 = 3;
      } else if (
        (era.get(`mark:${target}:2`) || 0) <= 1 &&
        (kojo.爱抚 <= 1 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「把脏手拿开！${sc()}的身子也是你这种垃圾配碰的？」`);
        await era.printAndWait(`${target_name}冷眼盯着落下的手掌，厌恶地扭动腰身想要甩脱。`);
        // CFLAG:301  = 2（变量语义：CFLAG 族，301）
        kojo.爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 1) {
    if (kojo.舔阴 === 0 && allow_legacy_resist_first(target)) {
      if ((era.get(`talent:${target}:0`) || 0) === 1) {
        await era.printAndWait(`「喂、别把脸埋那里！你脑子坏掉了还是好这一口脏事！」`);
        await era.printAndWait(
          `${player_name}不理会那张利嘴，径直俯身舔弄起${target_name}未经人事的秘缝。`,
        );
      } else {
        await era.printAndWait(`「你是认真的？堂堂强者居然趴在${sc()}腿间舔，传出去可笑掉大牙了！」`);
        await era.printAndWait(
          `${player_name}稳稳扣住${target_name}的大腿根，直接把那片柔软含进了唇间。`,
        );
      }
      // CFLAG:302  = 1（变量语义：CFLAG 族，302）
      kojo.舔阴 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.舔阴 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「舌头再卖力点啊，光蹭边角算什么本事……哈啊，对，就那里！」`);
        await era.printAndWait(
          `${target_name}反手用双腿夹紧${player_name}的头颅，得意又带刺地喘出声来。`,
        );
        // CFLAG:302  = 5（变量语义：CFLAG 族，302）
        kojo.舔阴 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.舔阴 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「看你伺候得这么卖力，${sc()}就大发慈悲多赏你舔一会儿……哈啊${heart(1)}」`);
        await era.printAndWait(
          `${target_name}大方地敞开双腿，眼尾带着几分算计得逞的笑意，坦然受用着${player_name}的舌尖。`,
        );
        // CFLAG:302  = 4（变量语义：CFLAG 族，302）
        kojo.舔阴 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.舔阴 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「行吧……这手艺倒还不赖……唔、别舔那么重……哈啊……」`);
        await era.printAndWait(
          `${target_name}权衡了片刻便顺势分开双腿，任由${player_name}的唇舌在腿间肆意游走。`,
        );
        // CFLAG:302  = 3（变量语义：CFLAG 族，302）
        kojo.舔阴 = 3;
      } else if (kojo.舔阴 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「死变态！离${sc()}下面远点！再敢舔一口我踹烂你的嘴！」`);
        await era.printAndWait(
          `${player_name}一把按住还在尖声痛骂的${target_name}的大腿，毫不在意地含住了那片湿热的软肉。`,
        );
        // CFLAG:302  = 2（变量语义：CFLAG 族，302）
        kojo.舔阴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 2) {
    if (kojo.肛门爱抚 === 0) {
      mark_first_played();
      const k6_m3 = era.get(`mark:${target}:3`) || 0;
      const k6_m2 = era.get(`mark:${target}:2`) || 0;
      const k6_married =
        (era.get(`cflag:${target}:609`) || 0) !== 0 ||
        (era.get(`talent:${target}:157`) || 0) !== 0;
      if ((era.get(`talent:${target}:76`) || 0) === 1 && k6_m3 < 2) {
        await era.printAndWait(
          `「前面都喂不饱你的胃口，这回改打后面主意了？行啊，伸进来试试，手生的话${sc()}可要笑话你${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}斜睨一眼，嘴角勾着挑衅的笑塌下腰去，主动把从未启封的后庭迎向指尖。`,
        );
      } else if (
        ((era.get(`talent:${target}:85`) || 0) === 1 || k6_married) &&
        k6_m3 < 2
      ) {
        await era.printAndWait(
          `「慢着，手伸得倒快……那里连${sc()}自己都没碰过，你胆子可真不小。」`,
        );
        await era.printAndWait(
          `${target_name}耳尖悄悄泛红，嘴上毫不客气地数落着，腰胯却没躲开半寸，反手勾住了指节。`,
        );
        await era.printAndWait(
          `「换别人早挨巴掌了。看在是你的份上，轻点试探，弄伤了${sc()}可要加倍讨回来${heart(1)}」`,
        );
      } else if (k6_m2 >= 2 && k6_m3 < 2) {
        await era.printAndWait(
          `「喂，手指往哪儿钻呢……后面这种地方也要占便宜，你胃口未免太大了……慢点！」`,
        );
        await era.printAndWait(
          `${target_name}嘴上带刺地拦着，绷紧的臀肉却在指腹揉按里发颤，终究没拍开那只手。`,
        );
      } else if (has_body_gap(target, 2)) {
        await era.printAndWait(
          `「别处占完便宜还不算，连${sc()}没设防的后面都要趁火打劫？你可真会挑软肋！」`,
        );
        await era.printAndWait(
          `${target_name}本就被先前折腾得喘匀不了，指尖一抵上紧涩的后口，唇边惯常的冷笑顿时一僵。`,
        );
      } else {
        if ((era.get(`abl:${target}:3`) || 0) >= 3) {
          await era.printAndWait(`「就这点本事？再往里点……唔、哈啊！」`);
          await era.printAndWait(
            `${target_name}的后穴在${player_name}指尖拨弄下阵阵收缩，嘴上不饶人，身子却诚实地迎了上去。`,
          );
        } else {
          await era.printAndWait(`「把手指从后面拿开！恶心透了！」`);
          await era.printAndWait(
            `${target_name}冷着脸猛甩腰胯，试图甩开${player_name}探过来的手指。`,
          );
        }
      }
      // CFLAG:TARGET:303  = 1（变量语义：CFLAG 族，TARGET:303）
      kojo.肛门爱抚 = 1;
      return 0;
    } else {
      P =
        (era.get(`palam:${target}:3`) || 0) +
        (era.get(`delta:${target}:3`) || 0); // PALAM:3 + UP:3

      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`talent:${target}:77`) || 0) === 1 &&
        P >= PALAMLV[2] &&
        (kojo.肛门爱抚 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「后面都让你搅得稀软了……手再快点，别偷懒${heart(1)}」`);
        await era.printAndWait(
          `${target_name}的后穴紧咬着${player_name}的手指阵阵发颤，眼底烧着毫不掩饰的贪婪。`,
        );
        // CFLAG:303  = 9（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 9;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        P >= PALAMLV[2] &&
        (kojo.肛门爱抚 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「不够，手指再往里顶啊！就这点劲可打发不了${sc()}！」`);
        await era.printAndWait(
          `${target_name}的后穴死死箍住${player_name}的手指主动吞吐，半点矜持都不剩。`,
        );
        // CFLAG:303  = 8（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 8;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        P < PALAMLV[2] &&
        (kojo.肛门爱抚 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「蠢货，润都没润透就硬往里捅，想白费劲吗……」`);
        await era.printAndWait(
          `${target_name}皱紧眉头忍着涩痛，紧绷的后穴还没彻底化开，指尖一进便发出干涩的阻力。`,
        );
        // CFLAG:303  = 7（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 7;
      } else if (
        (era.get(`talent:${target}:77`) || 0) === 1 &&
        P >= PALAMLV[2] &&
        (kojo.肛门爱抚 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「后面……哈啊……别专抠那一点，要被你弄疯了${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}的后穴死死咬住${player_name}的手指不放，连抽动都带着黏稠的吸力。`,
        );
        // CFLAG:303  = 6（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        P >= PALAMLV[2] &&
        (kojo.肛门爱抚 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「没想到后面也能这么带劲……哈啊，既然是你开的头，就别停，多给${sc()}点甜头！」`);
        await era.printAndWait(
          `${target_name}的后穴顺从地裹紧${player_name}的手指，随着抽送一缩一紧地讨赏。`,
        );
        // CFLAG:303  = 5（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        P < PALAMLV[2] &&
        (kojo.肛门爱抚 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「太干了……魔王大人好歹多涂点润滑再动手，弄疼了可划不来。」`);
        await era.printAndWait(
          `${target_name}的后穴还带着涩意，被指节撑开时忍不住蹙紧眉尖，却也没躲。`,
        );
        // CFLAG:303  = 4（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 4;
      } else if (
        P >= PALAMLV[2] &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.肛门爱抚 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「开什么玩笑……后面居然也能舒服成这样……唔！」`);
        await era.printAndWait(
          `${target_name}嘴上满是错愕，后穴却不听使唤地夹紧了${player_name}的手指。`,
        );
        // CFLAG:303  = 3（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 3;
      } else if (kojo.首次耻情Lv2 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「滚开！拿脏手捅${sc()}后面，你这下作的蠢货！」`);
        await era.printAndWait(
          `${target_name}狠命扭动腰胯，满脸厌恶地挣扎着想摆脱${player_name}的手指。`,
        );
        // CFLAG:303  = 2（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 3) {
    if (kojo.自慰 === 0 && allow_legacy_resist_first(target)) {
      await era.printAndWait(`「嘁，让${sc()}自己动手给你看？你的恶趣味还真是低级。」`);
      // CFLAG:TARGET:304  = 1（变量语义：CFLAG 族，TARGET:304）
      kojo.自慰 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`talent:${target}:0`) || 0) === 1 &&
        (kojo.自慰 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「${sc()}这里可还没开过荤呢，光看着多可惜，你就不馋吗？」`);
        await era.printAndWait(`${target_name}一边加快指下动作，一边冲${player_name}抛去一个挑衅又放肆的笑。`);
        await era.printAndWait(
          `「喂，再不动手，${sc()}干脆自己把这层膜捅破算了，到时魔王大人亏了本可别怪我${heart(1)}」`,
        );
        await era.printAndWait(
          `越玩越上头的${target_name}彻底抛开顾忌，指尖在腿间抽动得又急又狠。`,
        );
        // CFLAG:304  = 9（变量语义：CFLAG 族，304）
        kojo.自慰 = 9;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:31`) || 0) >= 3 &&
        (kojo.自慰 <= 7 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「干看着有什么意思……光靠${sc()}自己的手指早就不顶用了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}唇角挂着晶亮的水渍，双指毫不遮掩地在腿间剧烈揉弄。`,
          );
          await era.printAndWait(
            `「停不下来了……哈啊……都怪你把${sc()}撩成这样……唔、啊啊${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「哈啊……自己揉得手腕都酸了，大活人就站在眼前干看，你可真会偷懒${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}一边自渎一边斜眼勾着${player_name}，潮红的眼底明晃晃写着邀战。`,
          );
          await era.printAndWait(
            `「别光站着看戏，给我啊……哈啊${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `${maybe_opener('lashes', target, 0.15)}「手都酸死了……唔、哈啊……再这样下去${sc()}真要被自己玩坏了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}嘴上抱怨个不停，腿间的手指却越搓越疯，半点停手的意思都没有。`,
          );
          await era.printAndWait(
            `「看清楚了没，底下全湿透了，全都是拜你所赐${heart(1)}」`,
          );
        }
        // CFLAG:304  = 8（变量语义：CFLAG 族，304）
        kojo.自慰 = 8;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:31`) || 0) < 3 &&
        (kojo.自慰 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「哈啊……挺舒服是没错，可自己干活太累人了，你站那儿白看戏不给点报酬${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}边挑刺边继续揉弄，指缝间牵出几缕黏滑的晶亮水丝。`,
          );
          await era.printAndWait(`「唔、别光盯着看啊${heart(1)}」`);
        } else {
          await era.printAndWait(
            `「手都揉僵了……唔、哈啊……怎么越搓越痒！」`,
          );
          await era.printAndWait(`${target_name}眉眼发潮，指下的动作反而越发急促粗暴。`);
          await era.printAndWait(
            `「等不及了……光靠手指根本解不了渴……哈啊${heart(1)}」`,
          );
        }
        // CFLAG:304  = 7（变量语义：CFLAG 族，304）
        kojo.自慰 = 7;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`talent:${target}:0`) || 0) === 1 &&
        (kojo.自慰 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「照你的吩咐做了，可先说好，只准看到这里，再得寸进尺${sc()}可要翻脸了！」`,
        );
        await era.printAndWait(`${target_name}嘴上立着规矩，眼角却已泛起媚红，指尖在腿间打着圈停不下来。`);
        await era.printAndWait(
          `「哈啊${heart(1)} 不行了，忍到头了……魔王大人要是不打算动手，${sc()}可就自己把这层膜破了！」`,
        );
        // CFLAG:304  = 6（变量语义：CFLAG 族，304）
        kojo.自慰 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:31`) || 0) >= 3 &&
        (kojo.自慰 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「堂堂魔王大人居然好这口，专爱看${sc()}自己动手……哈啊${heart(1)} 既然爱看${sc()}失态，就睁大眼睛看个够吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}说着便顾不上${player_name}的视线，仰起颈子只顾着加快指下的揉搓。`,
          );
          await era.printAndWait(`「糟了……手根本停不下来了！」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「自己动手哪有魔王大人亲自来得痛快？${sc()}想要的是你的手指，还有那根大家伙！」`,
          );
          await era.printAndWait(
            `${target_name}一边直白地讨要，一边沉在指尖掀起的快意里急促喘息。`,
          );
          await era.printAndWait(
            `「别光笑啊……不行，停不住了……哈啊${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「自己弄自己算什么便宜买卖，别指望${sc()}事后还会谢你！」`,
          );
          await era.printAndWait(
            `${target_name}嘴硬地顶了一句，潮红却已爬满双颊，腿间的手指压根没舍得慢下半拍。`,
          );
          await era.printAndWait(
            `「哈啊……再看下去，这笔账你可得用身子来还！」`,
          );
        }
        // CFLAG:304  = 5（变量语义：CFLAG 族，304）
        kojo.自慰 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:31`) || 0) < 3 &&
        (kojo.自慰 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「非要看${sc()}自己摸自己才满意？魔王大人可真会占便宜……哈啊${heart(1)} 把${sc()}看够了没有${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}眼角带钩地瞥向${player_name}，指尖故意放慢又加重，像是在等对方亲自接手。`,
          );
        } else {
          await era.printAndWait(
            `「与其让${sc()}白费力气自个儿摸，不如魔王大人干脆点，把手指和那根东西一起给过来！」`,
          );
          await era.printAndWait(
            `${target_name}话音未落，自己倒先被指尖的刺激带偏了声调，揉弄得越发投入。`,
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
          await era.printAndWait(`「唔、别出声……！」`);
          await era.printAndWait(
            `${target_name}死咬着下唇继续拨弄，喉咙里仍管不住地漏出几声发烫的闷哼。`,
          );
        } else {
          await era.printAndWait(
            `「瞪着眼看什么看，死变态！占尽便宜还不够……唔、哈啊！」`,
          );
          await era.printAndWait(
            `${target_name}一边尖着嗓子痛骂看得起劲的${player_name}，腿间的手指却不敢停下。`,
          );
        }
        // CFLAG:304  = 3（变量语义：CFLAG 族，304）
        kojo.自慰 = 3;
      } else if (kojo.自慰 <= 1 || game.kojo.口上开关 === 2) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「让${sc()}当着你的面干这种下作事……把眼睛闭上，不准看！」`,
          );
          await era.printAndWait(`${target_name}涨红着脸咬牙抽动手指，屈辱得指节都在发抖。`);
        } else {
          await era.printAndWait(
            `「连这种羞辱人的活都要${sc()}自己做……唔、少得意忘形……！」`,
          );
          await era.printAndWait(
            `${target_name}像是被逼上梁山般僵硬地加快指速，眼神却恨不得把人剜下一块肉来。`,
          );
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
        (era.get(`talent:${target}:130`) || 0) === 1 &&
        era.get(`palam:${target}:5`) > PALAMLV[3] &&
        ((era.get(`tequip:${target}:16`) || 0) === 0) &&
        ((era.get(`tequip:${target}:15`) || 0) === 0)
      ) {
        if (
          (era.get(`talent:${target}:85`) || 0) === 1 ||
          (era.get(`talent:${target}:76`) || 0) === 1
        ) {
          if (
            (era.get(`talent:${target}:110`) || 0) === 1 ||
            (era.get(`talent:${target}:114`) || 0) === 1 ||
            (era.get(`talent:${target}:119`) || 0) === 1
          ) {
            await era.printAndWait(
              `「你这么个揉法，把奶汁全挤出来弄脏衣服，可别怪${sc()}没提醒你。」`,
            );
            await era.printAndWait(
              `${target_name}胸前沉甸甸的软肉被揉得溢出一股股白浊乳汁，顺着唇角涌进${player_name}喉间。`,
            );
          } else {
            await era.printAndWait(
              `「再这么用力吸，待会儿把${sc()}的奶水喷你一脸，可别嫌狼狈。」`,
            );
            await era.printAndWait(
              `${target_name}嘴上打趣着，手指却自然地穿过${player_name}的发丝按住后脑，发出一声慵懒的轻叹。`,
            );
          }
        } else {
          if (
            (era.get(`talent:${target}:110`) || 0) === 1 ||
            (era.get(`talent:${target}:114`) || 0) === 1 ||
            (era.get(`talent:${target}:119`) || 0) === 1
          ) {
            await era.printAndWait(`「喂、快松口！奶水都被你吸出来了，别跟饿死鬼似的缠着不放！」`);
            await era.printAndWait(
              `甘甜的母乳从${target_name}饱满的胸乳间不断涌出，直直滋润了${player_name}的喉咙。`,
            );
          } else {
            await era.printAndWait(`「多大的人了还像没断奶的崽子一样猛吸……唔！」`);
            await era.printAndWait(
              `${target_name}胸口又胀又痛，皱紧眉头想推开那颗埋在怀里的脑袋。`,
            );
          }
        }
      } else {
        if (
          (era.get(`talent:${target}:85`) || 0) === 1 ||
          (era.get(`talent:${target}:76`) || 0) === 1
        ) {
          if (
            (era.get(`talent:${target}:110`) || 0) === 1 ||
            (era.get(`talent:${target}:114`) || 0) === 1 ||
            (era.get(`talent:${target}:119`) || 0) === 1
          ) {
            await era.printAndWait(
              `「既然主人这么稀罕，${sc()}这对胸就赏你揉个够，旁人可连边都摸不着${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}胸前饱满的软肉被揉得变形，嘴上得意，喉间却漏出几声压不住的轻喘。`,
            );
          } else {
            await era.printAndWait(`「手法倒还算讲究，没白费${sc()}让你碰这一回。」`);
            await era.printAndWait(
              `${target_name}斜眼打量着揉捏胸口的手掌，紧绷的肩头渐渐松垮，溢出一声发软的轻哼。`,
            );
          }
        } else {
          if (
            (era.get(`talent:${target}:110`) || 0) === 1 ||
            (era.get(`talent:${target}:114`) || 0) === 1 ||
            (era.get(`talent:${target}:119`) || 0) === 1
          ) {
            await era.printAndWait(
              `「嘁，凭你这种货色也配碰${sc()}的胸？把爪子给我拿开！」`,
            );
            await era.printAndWait(
              `${target_name}饱满的胸乳被肆意揉搓，气得冷笑连连，拼命扭肩躲避。`,
            );
          } else {
            await era.printAndWait(
              `「抓着胸口就不肯松手，你这家伙还没断奶吗……唔！别拿牙咬！」`,
            );
            await era.printAndWait(
              `${target_name}咬牙切齿地骂着，胸前却被毫不客气地反复揉弄。`,
            );
          }
        }
      }
      // CFLAG:TARGET:306  = 1（变量语义：CFLAG 族，TARGET:306）
      kojo.胸爱抚 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:130`) || 0) === 1 &&
        era.get(`palam:${target}:5`) > PALAMLV[3] &&
        ((era.get(`tequip:${target}:16`) || 0) === 0) &&
        ((era.get(`tequip:${target}:15`) || 0) === 0)
      ) {
        if (
          (era.get(`talent:${target}:76`) || 0) === 1 &&
          (kojo.胸爱抚 <= 4 || game.kojo.口上开关 === 2)
        ) {
          if (
            (era.get(`talent:${target}:110`) || 0) === 1 ||
            (era.get(`talent:${target}:114`) || 0) === 1 ||
            (era.get(`talent:${target}:119`) || 0) === 1
          ) {
            await era.printAndWait(
              `「用力吸啊！把${sc()}的奶水全喝干才够本……哈啊、不行了，胸口要去了${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}眉眼放浪地双手捧起饱满的胸乳往前送，挤出大股母乳喂进${player_name}嘴里。`,
            );
          } else {
            await era.printAndWait(
              `「疯了……${sc()}被人这么猛吸居然爽到骨头都麻了${heart(1)} 别停，继续吸啊${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}的乳尖被吮吸得通红挺立，快意一波波冲上头顶，整个人跟着打起颤来。`,
            );
          }
          // CFLAG:306  = 5（变量语义：CFLAG 族，306）
          kojo.胸爱抚 = 5;
        } else if (
          (era.get(`talent:${target}:85`) || 0) === 1 &&
          (kojo.胸爱抚 <= 3 || game.kojo.口上开关 === 2)
        ) {
          if (
            (era.get(`talent:${target}:110`) || 0) === 1 ||
            (era.get(`talent:${target}:114`) || 0) === 1 ||
            (era.get(`talent:${target}:119`) || 0) === 1
          ) {
            await era.printAndWait(
              `「${sc()}连奶水都只为你一个人淌，魔王大人这笔买卖可算赚翻了，快喝吧${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}顺手抚上${player_name}埋在胸前的后脑，嘴角挂着得意又纵容的笑。`,
            );
            await era.printAndWait(
              `${target_name}托起沉甸甸的胸乳往唇边凑去，乳汁顺着吮吸不断涌入${player_name}喉间。`,
            );
          } else {
            await era.printAndWait(
              `「魔王大人要是嘴馋，${sc()}随时管够，可比外头那些货色鲜美多了${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}轻轻环住吮吸胸口的${player_name}，指腹摩挲着对方的耳后，发出一声满足的轻叹。`,
            );
          }
          // CFLAG:306  = 4（变量语义：CFLAG 族，306）
          kojo.胸爱抚 = 4;
        } else if (
          (era.get(`abl:${target}:1`) || 0) >= 3 &&
          (kojo.胸爱抚 <= 2 || game.kojo.口上开关 === 2)
        ) {
          if (
            (era.get(`talent:${target}:110`) || 0) === 1 ||
            (era.get(`talent:${target}:114`) || 0) === 1 ||
            (era.get(`talent:${target}:119`) || 0) === 1
          ) {
            await era.printAndWait(
              `「不过是让你吸两口奶……怎么腿都跟着发软了……慢、慢点吸！」`,
            );
            await era.printAndWait(
              `${target_name}饱满的胸乳随着吮吸一阵阵轻颤，连耳根都烧得通红。`,
            );
          } else {
            await era.printAndWait(
              `「你属奶娃的吗，吸得这么死……哈啊、唔……别拿舌头顶！」`,
            );
            await era.printAndWait(
              `${target_name}被吸得脊背绷直，细密的战栗刚窜过腰际，乳汁便不受控地喷了出来。`,
            );
          }
          // CFLAG:306  = 3（变量语义：CFLAG 族，306）
          kojo.胸爱抚 = 3;
        } else if (kojo.胸爱抚 <= 1 || game.kojo.口上开关 === 2) {
          if (
            (era.get(`talent:${target}:110`) || 0) === 1 ||
            (era.get(`talent:${target}:114`) || 0) === 1 ||
            (era.get(`talent:${target}:119`) || 0) === 1
          ) {
            await era.printAndWait(`「快给${sc()}松口！把胸口当什么了，再吸我可不客气了！」`);
            await era.printAndWait(
              `乳汁仍止不住地从${target_name}饱满的胸乳间溢出来，全数落进${player_name}嘴里。`,
            );
          } else {
            await era.printAndWait(`「像个没断奶的蠢货一样死咬着不放……唔、痛死了！」`);
            await era.printAndWait(
              `${target_name}忍着胸前被吮吸的刺痛，死死瞪着怀里的脑袋。`,
            );
          }
          // CFLAG:306  = 2（变量语义：CFLAG 族，306）
          kojo.胸爱抚 = 2;
        }
      } else {
        if (
          (era.get(`talent:${target}:76`) || 0) === 1 &&
          (kojo.胸爱抚 <= 4 || game.kojo.口上开关 === 2)
        ) {
          if (
            (era.get(`talent:${target}:110`) || 0) === 1 ||
            (era.get(`talent:${target}:114`) || 0) === 1 ||
            (era.get(`talent:${target}:119`) || 0) === 1
          ) {
            await era.printAndWait(
              `${maybe_opener('breath', target, 0.15)}「等得我都急了，快狠狠揉烂${sc()}这对胸吧！唔啊，对，就照这个劲头来${heart(1)}」`,
            );
            await era.printAndWait(
              `${player_name}双手用力揉搓着${target_name}饱满的胸乳，${target_name}干脆仰起颈子，带着几分亢奋硬吃下这股酸麻快意。`,
            );
          } else {
            await era.printAndWait(
              `「${sc()}的胸口都被你揉得发烫发麻了${heart(1)} 再重一点啊，别留情${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}完全沉进胸前传来的刺激里，反倒挺起腰身索要更粗暴的揉弄。`,
            );
          }
          // CFLAG:306  = 5（变量语义：CFLAG 族，306）
          kojo.胸爱抚 = 5;
        } else if (
          (era.get(`talent:${target}:85`) || 0) === 1 &&
          (kojo.胸爱抚 <= 3 || game.kojo.口上开关 === 2)
        ) {
          if (
            (era.get(`talent:${target}:110`) || 0) === 1 ||
            (era.get(`talent:${target}:114`) || 0) === 1 ||
            (era.get(`talent:${target}:119`) || 0) === 1
          ) {
            await era.printAndWait(
              `「手别停啊，${sc()}的胸早就认准魔王大人的手劲了${heart(1)} 揉够了记得给点别的赏头！」`,
            );
            await era.printAndWait(
              `${target_name}任由饱满的胸乳在掌心变换形状，眉梢挑着得意，喉间溢出舒坦的轻哼。`,
            );
          } else {
            await era.printAndWait(
              `「想揉就用力揉吧，反正${sc()}的胸早就是你的了，省得假惺惺装客气${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}眼波带笑地迎上${player_name}的视线，大方地挺起胸口任凭揉弄。`,
            );
          }
          // CFLAG:306  = 4（变量语义：CFLAG 族，306）
          kojo.胸爱抚 = 4;
        } else if (
          (era.get(`abl:${target}:1`) || 0) >= 3 &&
          (kojo.胸爱抚 <= 2 || game.kojo.口上开关 === 2)
        ) {
          if (
            (era.get(`talent:${target}:110`) || 0) === 1 ||
            (era.get(`talent:${target}:114`) || 0) === 1 ||
            (era.get(`talent:${target}:119`) || 0) === 1
          ) {
            await era.printAndWait(
              `「见鬼……揉${sc()}的胸而已，怎么麻得人站都站不稳……唔、哈啊！」`,
            );
            await era.printAndWait(
              `${target_name}饱满的胸乳被揉得泛起艳红，咬紧的唇缝里到底泄出几声发甜的喘息。`,
            );
          } else {
            await era.printAndWait(
              `「你们这群男人是不是全都有恋母癖……唔、别捏尖端……哈啊！」`,
            );
            await era.printAndWait(
              `${target_name}嘴上嘲讽着，脸颊却早已在${player_name}的揉弄下烧成一片绯红。`,
            );
          }
          // CFLAG:306  = 3（变量语义：CFLAG 族，306）
          kojo.胸爱抚 = 3;
        } else if (kojo.胸爱抚 <= 1 || game.kojo.口上开关 === 2) {
          if (
            (era.get(`talent:${target}:110`) || 0) === 1 ||
            (era.get(`talent:${target}:114`) || 0) === 1 ||
            (era.get(`talent:${target}:119`) || 0) === 1
          ) {
            await era.printAndWait(`「该死……拿开你的咸猪手！盯着胸不放的蠢货！」`);
            await era.printAndWait(
              `${target_name}满脸嫌恶地扭开身子，试图把胸前那双讨厌的手甩掉。`,
            );
          } else {
            await era.printAndWait(
              `「没断奶的变态！别拿你的脏爪子揉${sc()}的胸……唔、住手！」`,
            );
            await era.printAndWait(
              `${target_name}死咬牙关硬扛着胸口的揉捏，眼神冷得几乎要冒出火来。`,
            );
          }
          // CFLAG:306  = 2（变量语义：CFLAG 族，306）
          kojo.胸爱抚 = 2;
        }
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 6) {
    if (kojo.接吻 === 0 && game.train.初吻与自我口上) {
      mark_first_played();
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        era_flag.assiplay === 0 &&
        ((era.get(`tequip:${target}:89`) || 0) === 0) &&
        ((era.get(`tequip:${target}:90`) || 0) === 0)
      ) {
        await era.printAndWait(`「唔……哈啊……舌头别躲啊！」`);
        await era.printAndWait(`${target_name}主动勾住${player_name}的舌尖缠磨了许久，直到喘不过气才笑着松口。`);
        await era.printAndWait(
          `「${sc()}的初吻滋味够不够劲？魔王大人这回可赚大了${heart(1)}」`,
        );
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        era_flag.assiplay === 0 &&
        ((era.get(`tequip:${target}:89`) || 0) === 0) &&
        ((era.get(`tequip:${target}:90`) || 0) === 0)
      ) {
        await era.printAndWait(`「唔……哈啊……」`);
        await era.printAndWait(
          `双唇分开后，${target_name}擦过唇角的水光，直直盯进${player_name}眼底。`,
        );
        await era.printAndWait(
          `「听好了，${sc()}的初吻可是头一回交出去，记牢这笔人情债，别想赖账${heart(1)}」`,
        );
      } else if (has_body_gap(target, 6)) {
        await era.printAndWait(
          `「等等……浑身上下占尽便宜还不算，连${sc()}留着压箱底的初吻都要抢？你胃口未免太大了！」`,
        );
        await era.printAndWait(
          `${target_name}嘴上气势汹汹地瞪过来，抵在胸前的手却软得使不出半分劲，耳根悄悄烧红。`,
        );
      } else {
        await era.printAndWait(`「喂、别拿你的脏嘴凑过来……唔！」`);
        await era.printAndWait(
          `${target_name}唇瓣被强行撬开蹂躏，刚一得空便冷着脸狠狠抹了好几把嘴角。`,
        );
        await era.printAndWait(`「${scf()}、${sc()}的初吻居然被你这种货色糟蹋了……！」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      kojo.接吻 = 1;
      return 0;
    } else if (kojo.接吻 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「就亲这么两下？敷衍谁呢……唔、再深点${heart(1)}」`);
        await era.printAndWait(
          `${target_name}反手扣住${player_name}的后颈，主动把舌头探进去纠缠不放。`,
        );
        await era.printAndWait(`「连唾液都这么勾人，看来这笔买卖不亏${heart(1)}」`);
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(
          `「还愣着干嘛……唔、哈啊……被魔王大人吻着，感觉倒不算坏${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}嘴角弯起一点得逞的弧度，细细把温热的舌尖探入${player_name}唇齿间品尝。`,
        );
        await era.printAndWait(`「别停，再来一次${heart(1)}」`);
      } else if (has_body_gap(target, 6)) {
        await era.printAndWait(
          `「把${sc()}别处撩得没力气了，这会儿才想起堵嘴？你倒是打得一手好算盘……」`,
        );
        await era.printAndWait(
          `${target_name}本想扯出几声冷笑，唇瓣刚被覆上，呼吸便不自觉顿住了半拍。`,
        );
      } else {
        await era.printAndWait(
          `「少往${sc()}嘴里钻……唔……够了没有，恶心的家伙！」`,
        );
        await era.printAndWait(`${target_name}眼眶气得发红，恨恨瞪着近在咫尺的${player_name}。`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      kojo.接吻 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.接吻 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「舌头再搅深一点啊……亲得${sc()}脑子都快发懵了${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}光是一个深吻就已眼波迷离，反客为主地追着舌尖吮吸。`,
        );
        await era.printAndWait(
          `「不够，${sc()}还要更多……唔嗯${heart(1)}」`,
        );
        // CFLAG:307  = 5（变量语义：CFLAG 族，307）
        kojo.接吻 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.接吻 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「喂、亲这么久你是想把${sc()}闷死吗……唔、哈啊……算你厉害${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}嘴上挑着刺，舌尖却乖顺地迎了上来，喘息越发急促。`,
        );
        await era.printAndWait(
          `「别光亲嘴角啊，魔王大人，再来深一点的${heart(1)}」`,
        );
        // CFLAG:307  = 4（变量语义：CFLAG 族，307）
        kojo.接吻 = 4;
      } else if (
        (era.get(`abl:${target}:10`) || 0) >= 2 &&
        (kojo.接吻 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「别乱啃……唔、哈啊……行了，随你亲个够……」`);
        await era.printAndWait(`${target_name}干脆放弃了抵抗，微仰起下巴任由唇舌被彻底掠夺。`);
        // CFLAG:307  = 3（变量语义：CFLAG 族，307）
        kojo.接吻 = 3;
      } else if (kojo.接吻 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「亲够了没有……唔！放开${sc()}的嘴，你这臭流氓！」`);
        await era.printAndWait(
          `${target_name}被${player_name}死死捏住下颌动弹不得，只能眼睁睁任对方攻城略地。`,
        );
        // CFLAG:307  = 2（变量语义：CFLAG 族，307）
        kojo.接吻 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 7) {
    if (kojo.自己扒开 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `「魔王大人盯得眼睛都直了嘛，光看外头哪够，再凑近点瞧清楚！」`,
        );
        await era.printAndWait(
          `${target_name}脸上泛起躁热，冲${player_name}勾起挑衅的笑，两指干脆地将秘缝撑开。`,
        );
        if ((era.get(`talent:${target}:0`) || 0) === 1) {
          await era.printAndWait(`「睁大眼看好了，连这层膜都给你看得一清二楚！」`);
        }
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(
          `「既然魔王大人这么想看，${sc()}就破例赏你瞧瞧，可别白看完了不认账${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}双颊烧得发烫，嘴上仍端着架子，指尖却已利落地分开了花唇。`,
        );
        if ((era.get(`talent:${target}:0`) || 0) === 1) {
          await era.printAndWait(`「啧，连里面那层膜都让你看光了……」`);
        }
      } else {
        await era.printAndWait(`「下流胚子！看不够还要${sc()}自己掰开？你趁早去死吧！」`);
        await era.printAndWait(
          `${target_name}对着${player_name}骂得毒辣，终究拗不过命令，手指发颤地撑开了腿间软肉。`,
        );
      }
      // CFLAG:TARGET:308  = 1（变量语义：CFLAG 族，TARGET:308）
      kojo.自己扒开 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.自己扒开 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「怎么，${sc()}里面就这么好看${heart(1)} 看得眼睛都舍不得眨了？」`,
        );
        await era.printAndWait(
          `${target_name}舔了舔红唇，满脸得意地将双腿再敞开三分，双手把秘缝掰到最大。`,
        );
        await era.printAndWait(
          `「从里到外全给你看透了${heart(1)} 看完了总该拿出点诚意吧${heart(1)}」`,
        );
        if ((era.get(`talent:${target}:0`) || 0) === 1) {
          await era.printAndWait(
            `「连处女膜都亮给你看了，你打算干瞪眼到什么时候才肯动手？」`,
          );
        }
        // CFLAG:306  = 5（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.自己扒开 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「对${sc()}的那里百看不厌这种肉麻话也亏你说得出口……真是的，${sc()}算是看透了，魔王大人就是个色鬼！」`,
        );
        await era.printAndWait(
          `${target_name}嘴上嫌弃着，脸上发红，指尖却悄悄把花唇拉得更开。`,
        );
        await era.printAndWait(`「喂，视线收敛点！再这么死盯着看，${sc()}可要收门票钱了！」`);
        if ((era.get(`talent:${target}:0`) || 0) === 1) {
          await era.printAndWait(
            `「看清楚了吗？${scf()}、${sc()}这里可还留着头一回呢，你可得掂量清楚价值${heart(1)}」`,
          );
        }
        // CFLAG:306  = 4（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 4;
      } else if (
        (era.get(`abl:${target}:17`) || 0) >= 3 &&
        (kojo.自己扒开 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「死变态，爱看就看个够吧，反正你也就好这一口下流戏码！」`,
        );
        await era.printAndWait(`${target_name}冷哼一声舔过嘴角，索性敞开大腿把私处大剌剌亮了出来。`);
        await era.printAndWait(
          `「看清楚了没！这就是你费尽心思想要的吧……唔、哈啊！」`,
        );
        // CFLAG:306  = 3（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 3;
      } else if (kojo.胸爱抚 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「光偷看还不够，居然逼${sc()}自己扒开给你瞧……眼珠子往哪儿盯呢，变态！」`,
        );
        await era.printAndWait(
          `${target_name}咬牙切齿地骂个不停，手指却不得不慢吞吞地撑开了秘缝。`,
        );
        // CFLAG:306  = 2（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 2;
      }
      return 0;
    }
  }

  // 【2026-10-22】169 自己扒开后穴（AM `COMF14_Ａくぱぁさせる` 的移植指令）
  // 槽位 CFLAG:340，访问器见 `facade/chara-kojo.js` 的 自己扒开后穴。
  // 语感按本文件既有台词（7 自己扒开 / 2 肛门爱抚 支）：自称 `${sc()}`、叫「魔王大人」、
  // 骂人用「变态～死吧」，省略号密、心形 `${heart(1)}` 少放。
  if (era_flag.selectcom === 169) {
    if (kojo.自己扒开后穴 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `「魔王大人连后面都不放过？行啊，看就看吧，反正${sc()}也没什么藏着掖着的${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}舔了舔嘴唇，大方地把臀瓣掰开，还故意晃了晃腰炫耀般亮出后口。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(
          `「既然是魔王大人点名要看，${sc()}总不能驳你面子，就赏你瞧一眼吧${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}嘴上故意摆出吃亏的腔调，双手却干脆利落地把后穴撑了开来。`,
        );
      } else if (has_body_gap(target, 169)) {
        await era.printAndWait(
          `「前面被你看个底掉就算了，现在还要${sc()}亲手把从没示人的后面掰开？你的恶趣味还真没底线！」`,
        );
        await era.printAndWait(
          `${target_name}耳根烧得通红，惯常挂在脸上的从容彻底失守，指尖发抖着才勉强分开臀肉。`,
        );
      } else {
        await era.printAndWait(`「疯子！变态！让${sc()}自己掰开后面给你看？你怎么不干脆去死！」`);
        await era.printAndWait(
          `${target_name}破口大骂着，却在威压下不得不伸出颤抖的手指掰开了后穴。`,
        );
      }
      // CFLAG:TARGET:340  = 1（变量语义：CFLAG 族，TARGET:340）
      kojo.自己扒开后穴 = 1;
      return 0;
    }
    if (kojo.自己扒开后穴 <= 4 || game.kojo.口上开关 === 2) {
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`「又馋后面了？哈，魔王大人的胃口真是越来越刁了${heart(1)}」`);
        await era.printAndWait(
          `${target_name}毫不客气地把后穴掰到最大，甚至故意挺了挺腰把里头亮得更清楚。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「看吧看吧，这就是你心心念念的风景，看够了可别忘了给${sc()}讨赏${heart(1)}」`);
        await era.printAndWait(
          `${target_name}涨红着脸掰开臀瓣，眼波却毫不避讳地锁在${player_name}脸上不肯移开。`,
        );
      } else {
        // 【2026-10-23 补】普通状态复述分支（R01）。语感照首次普通支：骂「变态」、
        //   省略号密、自称 `${sc()}`、几乎不用心形。
        await era.printAndWait(
          `「又来这套！死变态，盯着${sc()}的屁股看就这么让你痛快？滚远点！」`,
        );
        await era.printAndWait(
          `${target_name}嘴上仍骂得凶狠，双手却早已顺从习惯伸到身后把臀肉分了开来。`,
        );
      }
      // CFLAG:TARGET:340  = 5（变量语义：CFLAG 族，TARGET:340）
      kojo.自己扒开后穴 = 5;
    }
    return 0;
  }

  if (era_flag.selectcom === 8) {
    if (kojo.插入手指 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`「手指倒挺粗的嘛……别光在门口蹭，往里捅啊！」`);
        await era.printAndWait(
          `${target_name}嘴角挑起放肆的笑，腰胯主动迎着${player_name}探入的手指压了上去。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「慢、慢点往里顶……手指进来得太深了……唔！」`);
        await era.printAndWait(
          `${target_name}被撑开的异物感逼得蹙紧眉尖，下意识咬住了下唇。`,
        );
      } else {
        await era.printAndWait(`「住手！拿你的脏手指往${sc()}里面捅什么！快抽出去！」`);
        await era.printAndWait(`${target_name}被突如其来的侵入刺得脸色一变，尖着嗓子痛骂出声。`);
      }
      // CFLAG:TARGET:309  = 1（变量语义：CFLAG 族，TARGET:309）
      kojo.插入手指 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.插入手指 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('gaze', target, 0.15)}「手指再搅狠一点啊，把${sc()}里面搅烂了才够本……哈啊${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}彻底放开了架子，主动摆动腰肢迎合在体内翻搅的指节。`,
        );
        await era.printAndWait(`「别停啊，魔王大人，再往深处抠${heart(1)}」`);
        // CFLAG:309  = 6（变量语义：CFLAG 族，309）
        kojo.插入手指 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.插入手指 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「你这手法也太坏了……专挑${sc()}最受不了的地方抠……唔、哈啊！」`,
        );
        await era.printAndWait(`${target_name}被搅得说不出整句，皱着眉想摇头躲开，腰却越沉越低。`);
        await era.printAndWait(
          `「别光笑话${sc()}失态……哈啊，都怪你的手指太不老实${heart(1)}」`,
        );
        // CFLAG:309  = 5（变量语义：CFLAG 族，309）
        kojo.插入手指 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.插入手指 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「指节太粗了……撑得里面发胀……唔、慢点动！」`);
        await era.printAndWait(
          `${target_name}蹙紧眉头适应着体内的撑胀感，贝齿紧紧咬住唇瓣。`,
        );
        // CFLAG:309  = 4（变量语义：CFLAG 族，309）
        kojo.插入手指 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.插入手指 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「随、随你便吧……手指想怎么动都行……唔、哈啊！」`);
        await era.printAndWait(`${target_name}干脆不再硬扛，顺着指尖抽插的动作轻轻起伏着腰身。`);
        // CFLAG:309  = 3（变量语义：CFLAG 族，309）
        kojo.插入手指 = 3;
      } else if (kojo.插入手指 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「嘁，拿手指在里面乱捅有什么好玩的……变态色狼，快给${sc()}停手……唔！」`,
        );
        await era.printAndWait(
          `${target_name}边骂边拼命扭胯，想把探进体内的手指甩出去。`,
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
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`「舌头倒是挺灵活的嘛，别停，再往里舔深点！」`);
        await era.printAndWait(`${target_name}冷笑一声，紧绷的括约肌在湿热舔弄下彻底松懈开来。`);
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(
          `「脏死了，堂堂魔王大人居然舔这种地方${heart(1)} 变态${heart(1)} 真够下流的${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}嘴上嫌弃得厉害，眼角却藏不住笑意，后口被舔得泛起阵阵酥麻，到底漏出一声轻喘。`,
        );
      } else {
        await era.printAndWait(`「变态！人渣！你的嘴就这么贱吗！」`);
        await era.printAndWait(
          `${target_name}对着${player_name}骂得咬牙切齿，腰腿却被按死在原地动弹不得。`,
        );
      }
      // CFLAG:TARGET:310  = 1（变量语义：CFLAG 族，TARGET:310）
      kojo.舔肛 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`talent:${target}:77`) || 0) === 1 &&
        (kojo.舔肛 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「光靠一条舌头就能把${sc()}后面舔成这样……唔、哈啊，真够下作的${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}仰起头放任快意窜上脊椎，喉间滚出放肆又带喘的笑声。`,
        );
        // CFLAG:310  = 7（变量语义：CFLAG 族，310）
        kojo.舔肛 = 7;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.舔肛 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「后面快被你的舌头舔化了……再往里钻啊，别偷懒！」`);
        await era.printAndWait(
          `${target_name}被舔得浑身发软，眼尾染着潮红，明摆着舒坦到了骨子里。`,
        );
        // CFLAG:310  = 6（变量语义：CFLAG 族，310）
        kojo.舔肛 = 6;
      } else if (
        (era.get(`talent:${target}:77`) || 0) === 1 &&
        (kojo.舔肛 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「还不够深……舌头再顶进来点${heart(1)} 用力舔啊${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}仅凭后庭的舔舐就被撩拨得双腿发颤，反过来催促个不停。`);
        // CFLAG:310  = 5（变量语义：CFLAG 族，310）
        kojo.舔肛 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.舔肛 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「行了行了，算你嘴上功夫过关……唔，就照这样继续舔吧！」`);
        await era.printAndWait(
          `${target_name}嘴上勉强给了个夸奖，在${player_name}细细舔弄下，后口却藏不住地一阵阵收缩。`,
        );
        // CFLAG:310  = 4（变量语义：CFLAG 族，310）
        kojo.舔肛 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.舔肛 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「见鬼……舔那种地方怎么会这么麻……唔、${sc()}才没有舒服！」`);
        await era.printAndWait(`${target_name}被舔得面红耳赤，懊恼地死死咬住下唇不肯认账。`);
        // CFLAG:310  = 3（变量语义：CFLAG 族，310）
        kojo.舔肛 = 3;
      } else if (kojo.舔肛 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「喂！死变态！居然拿舌头舔${sc()}的屁股……恶心透顶，滚开！」`,
        );
        await era.printAndWait(
          `${target_name}满心厌恶地咒骂着，后口泛起的异样麻痒却让她腰背猛地一僵。`,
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
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`「呵，还会挑道具嘛……这玩意震得挺够劲，算你有眼光。」`);
        await era.printAndWait(
          `${target_name}喘着气勾起唇角，毫不客气地迎着振动宝石送上了腰。`,
        );
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (era.get(`talent:${target}:85`) || 0) === 1
      ) {
        await era.printAndWait(`「哼，有手有脚的干嘛偏要用道具糊弄${sc()}？偷懒可不算本事。」`);
        await era.printAndWait(
          `${target_name}斜眼瞥过那枚嗡嗡作响的宝石，眉梢一挑，神色里透出几分不痛快。`,
        );
      } else {
        await era.printAndWait(`「等等、你把那嗡嗡响的玩意往哪儿按呢……唔啊！」`);
        await era.printAndWait(
          `${target_name}猛地摇头抗拒，紧绷着腿根硬扛那股陌生又剧烈的震麻。`,
        );
      }
      // CFLAG:TARGET:311  = 1（变量语义：CFLAG 族，TARGET:311）
      kojo.振动宝石 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.振动宝石 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「阴蒂被震得直发颤呢……再按紧点，别滑开了！」`);
        await era.printAndWait(
          `${target_name}唇角溢着水光，完全沉进高频震动带来的剧烈快意里。`,
        );
        await era.printAndWait(
          `「就抵在阴蒂上别挪窝${heart(1)} 爽得骨头都要酥了${heart(1)}」`,
        );
        // CFLAG:311  = 5（变量语义：CFLAG 族，311）
        kojo.振动宝石 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.振动宝石 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「行吧，既然魔王大人想看，${sc()}就配合到底。」`);
        await era.printAndWait(
          `${target_name}嘴上干脆，宝石刚贴上敏感处便忍不住仰头漏出一声发甜的喘息。`,
        );
        await era.printAndWait(
          `「哈啊……再震下去，阴蒂真要麻得没知觉了${heart(1)}」`,
        );
        // CFLAG:311  = 4（变量语义：CFLAG 族，311）
        kojo.振动宝石 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.振动宝石 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「喂、发麻了……再按着不放${sc()}腿都要软了！」`);
        await era.printAndWait(
          `${target_name}嘴上抱怨着，腰胯却被震得不由自主地左右扭动。`,
        );
        // CFLAG:311  = 3（变量语义：CFLAG 族，311）
        kojo.振动宝石 = 3;
      } else if (kojo.振动宝石 <= 1 || game.kojo.口上开关 === 2) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「死变态！快把那破石头拿开……唔、啊啊！」`);
          await era.printAndWait(
            `${target_name}骂得声嘶力竭，腿根却在剧烈震颤里止不住地打摆子。`,
          );
        } else {
          await era.printAndWait(`「麻死了……拿这种下作道具折腾人算什么本事！」`);
          await era.printAndWait(
            `${target_name}死命摇头咬紧牙关，竭力对抗从腿间炸开的麻痒。`,
          );
        }
        // CFLAG:311  = 2（变量语义：CFLAG 族，311）
        kojo.振动宝石 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 11 && era.get(`tequip:${target}:11`)) {
    if (kojo.壶虫 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:0`) || 0) === 1) {
        if ((era.get(`talent:${target}:76`) || 0) === 1) {
          await era.printAndWait(
            `「拿虫子破${sc()}的头一回？呵，你这恶趣味倒是够狠，不过这股蠕动劲儿还挺带感！」`,
          );
          await era.printAndWait(
            `${target_name}任由蠕虫钻入最深处顶破膜障，眼底闪着疯癫的兴奋，腰肢跟着扭动起来。`,
          );
        } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
          await era.printAndWait(`「喂……${sc()}的头一回明明留着等魔王大人亲自来拿的……唔啊！」`);
          await era.printAndWait(
            `${target_name}眼底掠过几分真切的失落，随着蠕虫强行顶入，终究忍痛逸出一声闷叫。`,
          );
        } else {
          await era.printAndWait(`「开什么玩笑……你敢把那种东西塞进来……」`);
          await era.printAndWait(
            `${target_name}死死盯着钻进私处的滑腻蠕虫，脸色惨白得几乎不敢相信眼前一幕。`,
          );
          await era.printAndWait(
            `「住手！这么恶心的虫子……别碰${sc()}的清白身子……啊啊啊！」`,
          );
        }
      } else {
        if ((era.get(`talent:${target}:76`) || 0) === 1) {
          await era.printAndWait(`「尺寸倒不小嘛……在里头一拱一拱的，比想象中带劲多了${heart(1)}」`);
          await era.printAndWait(
            `${target_name}感受着体内不断扭钻的蠕虫，毫不掩饰地笑喘出声。`,
          );
        } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
          await era.printAndWait(`「喂、这活物怎么还在里头乱钻……魔王大人你可真够狠的……唔啊！」`);
          await era.printAndWait(
            `${target_name}被阴道里横冲直撞的蠕虫逼得失了章法，忍不住高声叫了出来。`,
          );
        } else {
          await era.printAndWait(
            `「滚出去！恶心死了！让这鬼虫子别动了！」`,
          );
          await era.printAndWait(
            `${target_name}被体内越来越剧烈的蠕动吓得魂飞魄散，翻着白眼差点直接背过气去。`,
          );
        }
      }
      // CFLAG:312  = 1（变量语义：CFLAG 族，312）
      kojo.壶虫 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.壶虫 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啧，真要命，${sc()}怕是彻底吃上这口瘾了！」`);
        await era.printAndWait(
          `${target_name}任由蠕虫在体内疯狂翻搅，反而放荡地晃动腰肢冲${player_name}挑衅一笑。`,
        );
        await era.printAndWait(
          `「还在往里拱呢${heart(1)} 把${sc()}里面蹭得又热又软，腰都自己扭起来了${heart(1)}」`,
        );
        // CFLAG:312  = 5（变量语义：CFLAG 族，312）
        kojo.壶虫 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.壶虫 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「里头被撑得满满的……一动一动直往心口钻……唔！」`);
        await era.printAndWait(`${target_name}随着蠕虫的扭动小幅晃着腰，眼神却一直钩在${player_name}身上。`);
        await era.printAndWait(
          `「算你赢了，${scf()}、${sc()}这会儿确实舒坦得很${heart(1)}」`,
        );
        // CFLAG:312  = 4（变量语义：CFLAG 族，312）
        kojo.壶虫 = 4;
      } else if (
        (era.get(`abl:${target}:2`) || 0) >= 3 &&
        (kojo.壶虫 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「少胡说八道，谁、谁有感觉了……${scf()}、${sc()}才不会栽在一条虫子手里……唔！」`,
        );
        await era.printAndWait(
          `${target_name}身体早已诚实地吃惯了体内蠕动的刺激，嘴上却死鸭子嘴硬不肯松口。`,
        );
        // CFLAG:312  = 3（变量语义：CFLAG 族，312）
        kojo.壶虫 = 3;
      } else if (kojo.壶虫 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「被这种低等蛆虫钻进身体……滚出去！滚啊！」`);
        await era.printAndWait(`${target_name}忍受着体内滑腻异物的乱拱，屈辱得嗓音都劈了叉。`);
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
      (era.get(`talent:${target}:76`) || 0) === 1 &&
      (kojo.壶虫着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「这就扯出来啦？里面正痒得要命呢，你可真会吊人胃口！」`);
      await era.printAndWait(`${target_name}斜着眼发出一声不满的抗议，腰肢仍恋恋不舍地往上挺了挺。`);
      // CFLAG:372  = 3（变量语义：CFLAG 族，372）
      kojo.壶虫着脱 = 3;
    } else if (
      (era.get(`talent:${target}:85`) || 0) === 1 &&
      (kojo.壶虫着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「拿出来倒是干脆，下次可得换魔王大人亲自填满才算公道。」`);
      await era.printAndWait(
        `${target_name}腿间一空，眉尖微不可察地蹙了一下，眼底闪过几分空落。`,
      );
      // CFLAG:372  = 2（变量语义：CFLAG 族，372）
      kojo.壶虫着脱 = 2;
    } else if (kojo.壶虫着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「总算……把那鬼东西扯出去了……哈啊……」`);
      await era.printAndWait(
        `滑落的蠕虫身上裹满了黏稠爱液，亮晶晶的痕迹让${target_name}脸色一阵青一阵白。`,
      );
      // CFLAG:372  = 1（变量语义：CFLAG 族，372）
      kojo.壶虫着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 12) {
    if (kojo.振动杖 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`「好家伙，这震劲真够猛的……别挪开，继续抵着${heart(1)}」`);
        await era.printAndWait(
          `${target_name}头一回领教振动杖的威力，爽得腰杆彻底塌了下去。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(
          `「魔界净出些这种专门折腾人的稀罕货……唔、麻得骨头都软了${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}嘴上数落着，身子却在陌生的高频震动里止不住地轻颤。`,
        );
      } else {
        await era.printAndWait(
          `「你想干嘛！别拿那种嗡嗡响的破棍子往${sc()}身上戳！滚开！」`,
        );
        await era.printAndWait(
          `${target_name}破口大骂着想躲，却在杖头压实的刹那被震得双腿发僵。`,
        );
      }
      // CFLAG:313  = 1（变量语义：CFLAG 族，313）
      kojo.振动杖 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.振动杖 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「别客气，再往死里压紧点啊，${sc()}受得住${heart(1)}」`);
        await era.printAndWait(
          `${target_name}主动把下身往振动杖上死命凑去，摆明了要榨干每一分刺激。`,
        );
        // CFLAG:313  = 5（变量语义：CFLAG 族，313）
        kojo.振动杖 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.振动杖 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「喂、再震下去要麻穿了……哈啊……魔王大人你故意的吧${heart(1)}」`);
        await era.printAndWait(
          `${target_name}迎着${player_name}玩味的目光，腰肢被震得直颤，喘息里全是藏不住的愉悦。`,
        );
        // CFLAG:313  = 4（变量语义：CFLAG 族，313）
        kojo.振动杖 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.振动杖 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啧……震得连骂人的力气都没了……随你按吧……」`);
        await era.printAndWait(`${target_name}干脆闭上眼放弃了嘴硬，顺从地吃下振动杖传来的阵阵麻痒。`);
        // CFLAG:313  = 3（变量语义：CFLAG 族，313）
        kojo.振动杖 = 3;
      } else if (kojo.振动杖 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「快把这鬼棍子拿走！靠破铁棒折腾人，你这废物也就这点出息……唔！」`);
        await era.printAndWait(
          `${target_name}被振动杖死死抵在敏感处，气得破口大骂却根本挣不脱。`,
        );
        // CFLAG:313  = 2（变量语义：CFLAG 族，313）
        kojo.振动杖 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 13 && era.get(`tequip:${target}:13`)) {
    if (kojo.肛门虫 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `「搞这种黏糊糊的活物塞后面，你可真会玩……哈啊，整条都钻进来了${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}仰头长长呼出一口热气，眼尾泛红地吞下后穴传来的阵阵酥麻。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(
          `「喂、这东西在屁股里乱拱呢……哈啊……怎么，觉得${sc()}里面很合它胃口？」`,
        );
        await era.printAndWait(
          `${target_name}眼角逼出几点生理泪光，身子却在后庭翻涌的快意里止不住地发颤。`,
        );
      } else {
        await era.printAndWait(
          `「疯了吧你！把这种恶心活物往${sc()}后面塞，你是想让它把我咬穿吗！」`,
        );
        await era.printAndWait(
          `${target_name}被后穴里横冲直撞的蠕动吓得花容失色，尖声咒骂着挣扎起来。`,
        );
      }
      // CFLAG:TARGET:314  = 1（变量语义：CFLAG 族，TARGET:314）
      kojo.肛门虫 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`talent:${target}:77`) || 0) === 1 &&
        (kojo.肛门虫 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「后面一口气全吞进去了！这股钻劲儿真够带感，再来一条我都吃得下！」`,
        );
        await era.printAndWait(
          `${target_name}早已彻底松软的后穴贪婪一吸，竟将整条肛门虫尽数吞没。`,
        );
        await era.printAndWait(
          `「里头全被搅得湿滑泥泞了，快来看你的杰作啊${heart(3)}」`,
        );
        await era.printAndWait(`${target_name}仰着颈子眼波涣散，彻底沉在后庭掀起的狂浪里笑喘不止。`);
        // CFLAG:314  = 9（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 9;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.肛门虫 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「怎么，打算把${sc()}的后面当成它的暖窝来养吗？」`);
        await era.printAndWait(
          `${target_name}冲${player_name}抛去一个放肆又带挑衅的笑，索性主动疯狂扭起臀来。`,
        );
        // CFLAG:314  = 8（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 8;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.肛门虫 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔啊……它在里头一拱一拱的，专门往敏感处蹭呢！」`);
        await era.printAndWait(
          `${target_name}在体内蠕动的刺激下彻底丢开矜持，眉眼间全是藏不住的躁热。`,
        );
        // CFLAG:314  = 7（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 7;
      } else if (
        (era.get(`talent:${target}:77`) || 0) === 1 &&
        (kojo.肛门虫 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「连后面都交给这种虫子折腾，真够下作的……偏偏爽得要命${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}嘴上嘲弄着自己，后穴被蠕虫反复搅弄时，喉间却滚出无比愉悦的浪叫。`,
        );
        await era.printAndWait(
          `「哈啊……不行了……${scf()}、${sc()}后面快被这东西拱到高潮了${heart(1)}」`,
        );
        // CFLAG:314  = 6（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.肛门虫 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「后面又热又麻，烧得骨头都发软了……魔王大人你可真够狠的……哈啊${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}的后穴在蠕虫反复翻搅下早已泛起层层快意，腰肢不受控地跟着轻晃。`,
        );
        // CFLAG:314  = 5（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.肛门虫 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「怪、怪得很……里面又涨又痒……唔、别光站着笑啊！」`);
        await era.printAndWait(
          `${target_name}咬着牙硬扛后庭里传来的异样翻搅，耳根却烧得通红。`,
        );
        // CFLAG:314  = 4（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 4;
      } else if (
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.肛门虫 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「里头被搅得乱七八糟……哈啊……算你这招厉害……」`);
        await era.printAndWait(
          `${target_name}干脆不再硬撑，眉梢舒展开来，顺从地吃下后穴传来的阵阵刺激。`,
        );
        // CFLAG:314  = 3（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 3;
      } else if (kojo.肛门虫 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「开什么玩笑！${scf()}、${sc()}的后面凭什么任这些恶心虫子撒野！」`,
        );
        await era.printAndWait(
          `${target_name}冷着脸咬牙切齿，对在后穴内胡乱蠕动的异物厌恶到了极点。`,
        );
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
      (era.get(`talent:${target}:77`) || 0) === 1 &&
      (era.get(`talent:${target}:76`) || 0) === 1 &&
      (kojo.肛门虫着脱 < 6 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「这就扯出来了？不够，远远不够，${sc()}后面已经被折腾得停不下来了！」`,
      );
      // CFLAG:374  = 6（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 6;
    } else if (
      (era.get(`talent:${target}:76`) || 0) === 1 &&
      (kojo.肛门虫着脱 < 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「拔出来弄得后面黏糊糊的……你可真会给人添乱。」`);
      // CFLAG:374  = 5（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 5;
    } else if (
      (era.get(`talent:${target}:77`) || 0) === 1 &&
      (kojo.肛门虫着脱 < 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `${maybe_opener('lashes', target, 0.15)}「虫子倒是拔走了，可后面空得发慌，主人不打算亲自拿真家伙顶上？」`,
      );
      // CFLAG:374  = 4（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 4;
    } else if (
      (era.get(`talent:${target}:85`) || 0) === 1 &&
      (kojo.肛门虫着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「拿走了反而空落落的……魔王大人，换你亲自来欺负${sc()}才算公道。」`);
      // CFLAG:374  = 3（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 3;
    } else if (
      (era.get(`abl:${target}:3`) || 0) >= 3 &&
      (kojo.肛门虫着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「啧……真邪门，后面居然还挺受用这股刺激……」`);
      // CFLAG:374  = 2（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 2;
    } else if (kojo.肛门虫着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「总算把那鬼东西弄出去了……真是晦气！」`);
      // CFLAG:374  = 1（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 14 && era.get(`tequip:${target}:14`)) {
    if (kojo.阴蒂夹 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`「上面早就硬得发痒了，别磨蹭，快给${sc()}夹紧点！」`);
        await era.printAndWait(
          `${target_name}眼皮都不眨一下，干脆利落地把嗡嗡作响的阴蒂夹扣了上去。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(
          `「好家伙……这小玩意夹上去震得人骨头都麻了……哈啊${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}任由阴蒂夹咬住最敏感的一点，眼底很快染上藏不住的媚色。`,
        );
      } else {
        await era.printAndWait(
          `「疯子！把这鬼夹子给${sc()}摘下来！夹死人了！」`,
        );
        await era.printAndWait(`${target_name}随着夹子震动骤然加剧，骂声立刻变成了压不住的痛呼。`);
      }
      // CFLAG:315  = 1（变量语义：CFLAG 族，315）
      kojo.阴蒂夹 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.阴蒂夹 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「底下快被震得没知觉了${heart(1)} 再调强一档啊，别小气${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}被高频震动逼得仰起下巴，干脆放开嗓子痛快地浪喘出声。`,
        );
        // CFLAG:315  = 5（变量语义：CFLAG 族，315）
        kojo.阴蒂夹 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.阴蒂夹 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「喂、这档位也太狠了吧……哈啊！震得${sc()}站都站不稳了${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}在嗡嗡震鸣里嘴上数落着，喉间溢出的却全是愉悦发甜的呻吟。`,
        );
        // CFLAG:315  = 4（变量语义：CFLAG 族，315）
        kojo.阴蒂夹 = 4;
      } else if (
        (era.get(`abl:${target}:0`) || 0) >= 3 &&
        (kojo.阴蒂夹 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「再夹下去真要顶不住了……哈啊……要去了！」`,
        );
        await era.printAndWait(
          `${target_name}死咬着下唇拼命压低喘息，强装镇定的神情反倒更显勾人。`,
        );
        // CFLAG:315  = 3（变量语义：CFLAG 族，315）
        kojo.阴蒂夹 = 3;
      } else if (kojo.阴蒂夹 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「拿这种下作夹子折腾人……混蛋，有种松开手单挑……唔啊！」`,
        );
        await era.printAndWait(
          `${target_name}骂得咬牙切齿，手却根本够不到腿间的夹子，只能在震颤里连声痛哼。`,
        );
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
      (era.get(`talent:${target}:76`) || 0) === 1 &&
      (kojo.阴蒂夹着脱 < 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「这就摘了？我还觉得夹着更带劲呢，你可真扫兴。」`);
      // CFLAG:375  = 4（变量语义：CFLAG 族，375）
      kojo.阴蒂夹着脱 = 4;
    } else if (
      (era.get(`talent:${target}:85`) || 0) === 1 &&
      (kojo.阴蒂夹着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「总算肯松口了……再晚一步，${sc()}真要跟你算总账。」`);
      // CFLAG:375  = 3（变量语义：CFLAG 族，375）
      kojo.阴蒂夹着脱 = 3;
    } else if (
      (era.get(`abl:${target}:0`) || 0) >= 3 &&
      (kojo.阴蒂夹着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「唔……总算不震了，腿都麻透了……」`);
      // CFLAG:375  = 2（变量语义：CFLAG 族，375）
      kojo.阴蒂夹着脱 = 2;
    } else if (kojo.阴蒂夹着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「总算摘下来了！磨磨蹭蹭的，你这废物就不能动作快点！」`);
      // CFLAG:375  = 1（变量语义：CFLAG 族，375）
      kojo.阴蒂夹着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 15 && era.get(`tequip:${target}:15`)) {
    if (kojo.乳头夹 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `「呵，这小夹子倒挺合心意……乳头被震得发烫发麻，够带劲${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}胸前两点在高频震颤里挺立发红，呼吸很快粗重起来。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「就这点小把戏……还算过得去吧，别得意太早${heart(1)}」`);
        await era.printAndWait(
          `${target_name}嘴上端着架子点评，眉眼却随着胸口传来的酥麻悄然软了下去。`,
        );
      } else {
        await era.printAndWait(
          `「拿破夹子夹胸口算什么本事……嘁！${sc()}才不会……唔啊！」`,
        );
        await era.printAndWait(
          `${target_name}的乳尖被持续震咬，疼麻交加之下，冷硬的脸色终于扭曲了几分。`,
        );
      }
      // CFLAG:316  = 1（变量语义：CFLAG 族，316）
      kojo.乳头夹 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.乳头夹 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「偶尔换这种玩法倒也不亏……${sc()}的乳头快被震化了${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}胸口持续吃着震动，喘息越发滚烫，反倒挺起胸膛迎合。`,
        );
        // CFLAG:316  = 5（变量语义：CFLAG 族，316）
        kojo.乳头夹 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.乳头夹 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「行了行了，再专盯着${scf()}、${sc()}的乳头折腾，待会儿可得双倍补偿${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}嘴上讨价还价，随着胸前夹子一阵阵震颤，眼波早已彻底泛潮。`,
        );
        // CFLAG:316  = 4（变量语义：CFLAG 族，316）
        kojo.乳头夹 = 4;
      } else if (
        (era.get(`abl:${target}:1`) || 0) >= 3 &&
        (kojo.乳头夹 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「就这点程度……哈啊……才吓不倒${sc()}……唔、别越震越快！」`,
        );
        await era.printAndWait(
          `${target_name}的乳尖早已硬挺发红，被夹子死死咬住不断送来刺麻快意。`,
        );
        // CFLAG:316  = 3（变量语义：CFLAG 族，316）
        kojo.乳头夹 = 3;
      } else if (kojo.乳头夹 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「少白费心机了，这点破玩意对${sc()}根本不管用！」`,
        );
        await era.printAndWait(
          `${target_name}嘴硬地冷哼，胸前不断加重的夹痛却让她眉心越拧越紧。`,
        );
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
      (era.get(`talent:${target}:76`) || 0) === 1 &&
      (kojo.乳头夹着脱 < 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「夹了这么久，乳头现在碰一下都发烫，你可真会挑逗人。」`);
      // CFLAG:376  = 4（变量语义：CFLAG 族，376）
      kojo.乳头夹着脱 = 4;
    } else if (
      (era.get(`talent:${target}:85`) || 0) === 1 &&
      (kojo.乳头夹着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「总算肯放过${sc()}了？再欺负下去，我可要记仇的。」`);
      // CFLAG:376  = 3（变量语义：CFLAG 族，376）
      kojo.乳头夹着脱 = 3;
    } else if (
      (era.get(`abl:${target}:1`) || 0) >= 3 &&
      (kojo.乳头夹着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「哼，一点感觉都没有……哈啊，少拿这种破烂在${sc()}面前显摆……唔！」`,
      );
      // CFLAG:376  = 2（变量语义：CFLAG 族，376）
      kojo.乳头夹着脱 = 2;
    } else if (kojo.乳头夹着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「啧，胸口都夹麻木了……下手真黑。」`);
      // CFLAG:376  = 1（变量语义：CFLAG 族，376）
      kojo.乳头夹着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 16 && era.get(`tequip:${target}:16`)) {
    if (kojo.榨乳器 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `「${sc()}喷出来了！吸得这么狠${heart(1)} 这股拉扯劲儿真够刺激${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}看着奶水被强行抽吸出来，非但不恼，反倒扬起头痛快地呻吟出声。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(
          `「真邪门，${sc()}胸口居然被这玩意吸出奶水了……你可真会折腾人${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}盯着玻璃罩里不断涌出的白浊乳汁，眼底闪过几分惊奇与躁热。`,
        );
      } else {
        await era.printAndWait(
          `「住手！${scf()}、${sc()}又不是奶牛，拿这破机器往胸上套什么！」`,
        );
        await era.printAndWait(`${target_name}被榨乳器粗暴的吸力扯得脸色一白，屈辱地痛呼出声。`);
      }
      // CFLAG:317  = 1（变量语义：CFLAG 族，317）
      kojo.榨乳器 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.榨乳器 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「疯了……光靠吸胸口就能把${sc()}吸得浑身发软……唔、要去了！」`,
        );
        await era.printAndWait(
          `榨乳器才刚一启动，${target_name}胸前的乳汁便迫不及待地被大股抽吸出来。`,
        );
        await era.printAndWait(
          `「吸得这么凶，奶水都快止不住了……你打算把${sc()}榨干吗${heart(1)}」`,
        );
        // CFLAG:317  = 4（变量语义：CFLAG 族，317）
        kojo.榨乳器 = 4;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.榨乳器 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「奶水全被抽出来了……哈啊，魔王大人要是眼馋，这批新鲜货就全归你了！」`,
        );
        await era.printAndWait(
          `榨乳器毫不留情地吸出${target_name}的母乳，胸口传来的酥麻让她忍不住放声轻吟。`,
        );
        await era.printAndWait(
          `「${sc()}快被吸得骨头都酥了……连${sc()}的脑子都跟着发烫……哈啊${heart(1)}」`,
        );
        // CFLAG:317  = 3（变量语义：CFLAG 族，317）
        kojo.榨乳器 = 3;
      } else if (kojo.榨乳器 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「${scf()}、${sc()}的奶水凭什么便宜你这种货色！快把机器关了！」`,
        );
        await era.printAndWait(
          `榨乳器轰鸣着强行拉扯${target_name}的胸口，乳汁却并未如愿涌出，只留下一阵干涩的胀痛。`,
        );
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
      (era.get(`talent:${target}:76`) || 0) === 1 &&
      (kojo.榨乳器着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「罐子都装满了……呵，看来${sc()}的产奶量还挺可观嘛${heart(1)}」`,
      );
      // CFLAG:377  = 3（变量语义：CFLAG 族，377）
      kojo.榨乳器着脱 = 3;
    } else if (
      (era.get(`talent:${target}:85`) || 0) === 1 &&
      (kojo.榨乳器着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「拆下来倒轻松了，胸口没被你弄坏，算你手下留情${heart(1)}」`,
      );
      // CFLAG:377  = 2（变量语义：CFLAG 族，377）
      kojo.榨乳器着脱 = 2;
    } else if (kojo.榨乳器着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(
        `${maybe_opener('cheek', target, 0.15)}「竟敢拿机器硬榨${sc()}的奶水……这笔账我记下了！」`,
      );
      // CFLAG:377  = 1（变量语义：CFLAG 族，377）
      kojo.榨乳器着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 17 && era.get(`tequip:${target}:17`)) {
    if (kojo.飞机杯 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`「呵，里面纹路倒是咬得挺紧……磨起来比想象中带劲多了。」`);
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(
          `「整根都被紧紧裹住了……哈啊，这小玩意吸得还真刁钻！」`,
        );
      } else {
        await era.printAndWait(`「嘁，拿这种廉价套子往${sc()}身上套，你就这点花样？」`);
      }
      // CFLAG:318  = 1（变量语义：CFLAG 族，318）
      kojo.飞机杯 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.飞机杯 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「紧得要命，磨得太爽了！这破套子还真让人停不下来！」`);
        await era.printAndWait(
          `${target_name}咬着牙强忍射精的冲动，腰胯却越抽越狠，丝毫不肯慢下来。`,
        );
        // CFLAG:318  = 4（变量语义：CFLAG 族，318）
        kojo.飞机杯 = 4;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.飞机杯 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「被死死裹着来回摩擦……唔、魔王大人从哪儿弄来这么坏的玩意……」`,
        );
        await era.printAndWait(`${target_name}盯着腿间套着的飞机杯，嘴上嫌弃，眼底却已满是沉醉。`);
        // CFLAG:318  = 3（变量语义：CFLAG 族，318）
        kojo.飞机杯 = 3;
      } else if (kojo.飞机杯 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「非要逼${sc()}套上这种丢人现眼的玩意……你这恶趣味真是没救了！」`);
        await era.printAndWait(
          `${target_name}看着套在腿间的器具，羞恼得耳根发红，偏偏又挣脱不开。`,
        );
        // CFLAG:318  = 2（变量语义：CFLAG 族，318）
        kojo.飞机杯 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 17 &&
    ((era.get(`tequip:${target}:17`) || 0) === 0)
  ) {
    if (
      (era.get(`talent:${target}:76`) || 0) === 1 &&
      (kojo.飞机杯着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「这就拔掉了？才刚上头呢，放回去让${sc()}射个痛快啊${heart(1)}」`,
      );
      // CFLAG:378  = 3（变量语义：CFLAG 族，378）
      kojo.飞机杯着脱 = 3;
    } else if (
      (era.get(`talent:${target}:85`) || 0) === 1 &&
      (kojo.飞机杯着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「拔得倒干脆，害${sc()}卡在半道上怪难受的……」`);
      // CFLAG:378  = 2（变量语义：CFLAG 族，378）
      kojo.飞机杯着脱 = 2;
    } else if (kojo.飞机杯着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「总算拿走了……真是丢尽脸面。」`);
      // CFLAG:378  = 1（变量语义：CFLAG 族，378）
      kojo.飞机杯着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 19 && era.get(`tequip:${target}:19`)) {
    if (kojo.肛珠 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `「别停啊，把整串珠子一颗不落全塞进${sc()}后面来${heart(1)}」`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「慢、慢点往里推！撑得太满了我可要翻脸了……唔啊！」`);
      } else {
        await era.printAndWait(
          `「住手！你这脑子发昏的混蛋，往后面塞一串珠子算怎么回事！」`,
        );
      }
      // CFLAG:TARGET:320  = 1（变量语义：CFLAG 族，TARGET:320）
      kojo.肛珠 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`talent:${target}:77`) || 0) === 1 &&
        (kojo.肛珠 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「才塞这么几颗哪够？再用点劲全顶进${sc()}后面去啊${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}的后穴贪婪地一张一合，明摆着还想吞进更多珠子。`,
        );
        // CFLAG:320  = 9（变量语义：CFLAG 族，320）
        kojo.肛珠 = 9;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.肛珠 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「一颗接一颗滑进来……${sc()}后面被塞得满满当当，这股充实感真不赖${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}感受着串珠逐一没入体内，嘴角弯起满意的弧度，毫不吝啬地夸了一句。`,
        );
        // CFLAG:320  = 8（变量语义：CFLAG 族，320）
        kojo.肛珠 = 8;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.肛珠 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「后面早就空得发痒了，少磨蹭，把珠子一口气全塞进来${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}大方地敞开双腿方便推入，待最后一颗没入后，长长舒出一口畅快的浊气。`,
        );
        // CFLAG:320  = 7（变量语义：CFLAG 族，320）
        kojo.肛珠 = 7;
      } else if (
        (era.get(`talent:${target}:77`) || 0) === 1 &&
        (kojo.肛珠 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「后面要被撑坏了……哈啊……可越满越爽，再往里顶啊${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}的后穴早已软熟，毫不费力地将一颗颗圆珠接连吞吃进去。`,
        );
        // CFLAG:320  = 6（变量语义：CFLAG 族，320）
        kojo.肛珠 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.肛珠 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「把${sc()}后面当成穿珠子的架子玩……魔王大人你可真够坏的……唔啊${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}每被推入一颗肛珠便抑不住地轻哼一声，眼尾却一直勾着对方。`,
        );
        // CFLAG:320  = 5（变量语义：CFLAG 族，320）
        kojo.肛珠 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.肛珠 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「喂、塞得太急了，有点撑痛……唔、手轻点！」`);
        await era.printAndWait(`${target_name}随着肛珠强行撑开后口，忍不住蹙眉漏出一声痛哼。`);
        // CFLAG:320  = 4（变量语义：CFLAG 族，320）
        kojo.肛珠 = 4;
      } else if (
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.肛珠 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「别得意，${sc()}后面才不会任你当玩具摆弄……唔、哈啊！」`,
        );
        await era.printAndWait(
          `${target_name}嘴上仍不肯服软，呼吸却随着珠子一颗颗顶入变得越来越粗重。`,
        );
        // CFLAG:320  = 3（变量语义：CFLAG 族，320）
        kojo.肛珠 = 3;
      } else if (kojo.肛珠 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「混蛋，快停手！拿这种鬼串珠往后面捅，你疯了吗！」`,
        );
        await era.printAndWait(
          `待整串肛珠被一口气全数顶入后，${target_name}僵在原地喘着粗气，总算暂时消停下来。`,
        );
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
      (era.get(`talent:${target}:76`) || 0) === 1 &&
      (kojo.肛珠着脱 < 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「一颗颗扯出来，里面被刮得乱成一团了……哈啊${heart(1)}」`);
      await era.printAndWait(
        `${target_name}在串珠接连滑出的剧烈摩擦里仰起头，喉间滚出压不住的浪哼。`,
      );
      // CFLAG:379  = 4（变量语义：CFLAG 族，379）
      kojo.肛珠着脱 = 4;
    } else if (
      (era.get(`talent:${target}:85`) || 0) === 1 &&
      (kojo.肛珠着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「连拔出来都要折腾得${sc()}腿软……魔王大人这笔账可算大了${heart(1)}」`,
      );
      await era.printAndWait(`${target_name}眼波流转地斜睨过来，神色间藏着几分意犹未尽的遗憾。`);
      // CFLAG:379  = 3（变量语义：CFLAG 族，379）
      kojo.肛珠着脱 = 3;
    } else if (
      (era.get(`abl:${target}:3`) || 0) >= 3 &&
      (kojo.肛珠着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「全、全扯出来了……唔，里头一下空得发慌……」`);
      await era.printAndWait(
        `${target_name}随着后口一松，眼神迷离地盯着半空缓了好一会儿才回过神。`,
      );
      // CFLAG:379  = 2（变量语义：CFLAG 族，379）
      kojo.肛珠着脱 = 2;
    } else if (kojo.肛珠着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「停下！别一口气往外拽……呜啊……混蛋！」`);
      await era.printAndWait(
        `${target_name}被串珠强行扯出的剧烈异物感冲击得浑身一僵，好半天说不出话来。`,
      );
      // CFLAG:379  = 1（变量语义：CFLAG 族，379）
      kojo.肛珠着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 20) {
    if (kojo.正常位 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:0`) || 0) === 1) {
        if ((era.get(`talent:${target}:76`) || 0) === 1) {
          if ((era.get(`talent:${target}:314`) || 0) === 9) {
            await era.printAndWait(
              `「啧，真够急的……既然是魔王大人的东西${heart(1)}，${sc()}这层膜就干脆让你一口气捅穿好了${heart(1)}。」`,
            );
            await era.printAndWait(
              `${target_name}脸颊泛红，反手勾住${player_name}的后颈，贴在耳边压低声音挑衅。`,
            );
            await era.printAndWait(
              `「别光顾着看，尽管往里顶啊，${sc()}这里可早就准备好了${heart(1)}……魔王大人${heart(1)}。」`,
            );
            await era.printAndWait(
              `「哼，越往里越带劲呢${heart(1)}……别藏着掖着，让魔王大人那根好好伺候个够${heart(1)}。」`,
            );
          } else {
            await era.printAndWait(`「总算把${sc()}这笔处女账结清了，倒也不亏。」`);
            await era.printAndWait(
              `${target_name}把破处的痛意直接抛在脑后，眼尾上挑，脸上满是占了便宜的畅快笑意。`,
            );
            await era.printAndWait(
              `「真没想到第一次会交代在这种地方……算了，对象是魔王大人的话，这买卖值了${heart(1)}。」`,
            );
            await era.printAndWait(
              `${target_name}还想再嘴硬两句，${player_name}已经扣住她的腰，沉身开始了冲撞。`,
            );
          }
        } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
          if ((era.get(`talent:${target}:314`) || 0) === 9) {
            await era.printAndWait(
              `${maybe_opener('shoulder', target, 0.15)}「${scf()}……${sc()}的头一回都交出去了，魔王大人可得记好这笔账${heart(1)}。」`,
            );
            await era.printAndWait(
              `${target_name}被顶到最深处，咬牙咽下骤来的痛意，仍凑在魔王耳边低声讨价还价。`,
            );
            await era.printAndWait(
              `「喂，先说好，${sc()}要排在最前头……唔，你点头了可别赖账……慢点，别这么猛地顶进来！」`,
            );
            await era.printAndWait(
              `嘴上已经认了魔族这边的规矩，${target_name}却还盘算着占上风，看来还得再好好压一压她的气焰。`,
            );
          } else {
            await era.printAndWait(
              `「行吧，${scf()}、${sc()}的第一次归你了……算我押对宝了${heart(1)}。」`,
            );
            await era.printAndWait(
              `${target_name}伸手环住${player_name}的脖子，生涩的深处被长驱直入，整个人猛地一绷。`,
            );
            await era.printAndWait(
              `「既然都已经破了，也就没什么好端着的……别磨蹭，动起来吧${heart(1)}。」`,
            );
            await era.printAndWait(
              `${target_name}嘴角勾起挑衅的弧度，${player_name}顺势加快了腰间的抽送。`,
            );
          }
        } else {
          await era.printAndWait(
            `「混账……${sc()}的第一次，居然要折在你这种人手里……滚开！」`,
          );
          await era.printAndWait(
            `${player_name}无视${target_name}冷厉的喝骂，扣紧她的腰身，毫不留情地继续挺进。`,
          );
        }
      } else {
        if ((era.get(`talent:${target}:76`) || 0) === 1) {
          await era.printAndWait(`「愣着干什么，抱紧点。」`);
          await era.printAndWait(
            `${target_name}主动扣住${player_name}的手掌，把身子贴得严严实实。`,
          );
          await era.printAndWait(
            `「${sc()}下面早就湿透了，别摆架子，尽管狠狠干吧${heart(1)}。」`,
          );
        } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
          await era.printAndWait(`「哼，倒还算合我心意。」`);
          await era.printAndWait(
            `${target_name}干脆地抬高双腿摆好角度，鼻腔里漏出一声短促的轻喘。`,
          );
          await era.printAndWait(`「这种贴紧了顶进来的感觉，我可不讨厌${heart(1)}。」`);
        } else if (has_body_gap(target, 20)) {
          await era.printAndWait(
            `「外边被你蹭软是一码事，真要正面迈出这一步，别指望我乖乖认栽……慢着，别压这么死！」`,
          );
          await era.printAndWait(
            `${target_name}冷着脸扬起下巴想撑住气势，腿根却在陌生的顶入里发紧打颤，眼神也慌得移开了。`,
          );
        } else {
          await era.printAndWait(`「哼，你高兴就好……色胚。」`);
          await era.printAndWait(
            `${target_name}嘴上装作满不在乎，随着下身的抽送却泄出一声不甘的低哼。`,
          );
        }
      }
      // CFLAG:321  = 1（变量语义：CFLAG 族，321）
      kojo.正常位 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.正常位 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「对，就是这股狠劲！别偷懒，再用力点。」`);
          await era.printAndWait(
            `${target_name}在剧烈冲撞里溅出大片爱液，眉眼放浪，全然丢开了往日的矜持。`,
          );
          await era.printAndWait(
            `「别停下……里面${heart(1)}，都要被这根${heart(1)}彻底顶穿了${heart(1)}！」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「行吧，${sc()}认栽，早就被魔王大人这根喂刁了……哈啊，别吊胃口，快赏给我${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}的下身与${player_name}的胯间贴合得密不透风。`,
          );
          await era.printAndWait(
            `「别松手，就要这根${heart(1)}……敢中途停下来我可不饶你${heart(1)}。」`,
          );
        } else {
          await era.printAndWait(
            `「就这点本事？再狠一点，往死里折腾我啊！」`,
          );
          await era.printAndWait(
            `${target_name}仰起脸直视${player_name}，带着挑衅催促着下一轮冲刺。`,
          );
          await era.printAndWait(
            `「被顶得要到了${heart(1)}……别收手，直接送我上去${heart(1)}！」`,
          );
        }
        // CFLAG:321  = 7（变量语义：CFLAG 族，321）
        kojo.正常位 = 7;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.正常位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「抱紧点，这笔债你得一直贴着我还，少敷衍我。」`);
          await era.printAndWait(
            `${target_name}喘着气勾住你的肩，偏头凑到耳边轻笑，丝毫不掩饰${target_name}此刻的得意。`,
          );
          await era.printAndWait(
            `「跟了强者果然划算……被魔王大人这样抱着干，别的我可全看不上了${heart(1)}。」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「再深一点……魔王大人这根，直接顶到${scf()}、${sc()}最里头来……哈啊！」`,
          );
          await era.printAndWait(
            `${target_name}顺势摆起腰，凑在${player_name}耳边低声催促。`,
          );
          await era.printAndWait(
            `「对，就这样……顺便亲下来，手也别闲着，往我胸口放${heart(1)}。」`,
          );
        } else {
          await era.printAndWait(
            `「能被魔王大人做到这个份上，这笔交易我算赚翻了${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}显然很受用${player_name}的冲撞，嘴角挂着得意又放肆的笑。`,
          );
          await era.printAndWait(
            `「${sc()}……${sc()}快撑不住了……要去了，别停${heart(1)}！」`,
          );
        }
        // CFLAG:321  = 6（变量语义：CFLAG 族，321）
        kojo.正常位 = 6;
      } else if (
        (era.get(`mark:${target}:2`) || 0) >= 2 &&
        (era.get(`mark:${target}:3`) || 0) === 3 &&
        (era.get(`talent:${target}:85`) || 0) === 0 &&
        (era.get(`talent:${target}:76`) || 0) === 0 &&
        (era.get(`abl:${target}:2`) || 0) >= 3 &&
        (kojo.正常位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「嘁……别得意，这种粗鲁活计根本算不上舒服……少往脸上贴金！」`,
          );
          await era.printAndWait(
            `${target_name}死咬牙关硬扛着${player_name}的侵犯，下身却诚实得要命，紧紧绞着不放。`,
          );
          await era.printAndWait(
            `「我才没……哈啊……滚开，给我把那东西拔出去！」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `${target_name}咬紧下唇极力咽住声音，腿间却早已湿滑一片，顺从地迎接着每次顶入。`,
          );
          await era.printAndWait(
            `「怎么会……连嫌弃都硬气不起来了……可恶！」`,
          );
          await era.printAndWait(
            `${target_name}被涌上来的快感冲散了嘴硬，尾音抖得不成样子。`,
          );
        } else {
          await era.printAndWait(
            `「干这种下作勾当……你这满脑子精虫的家伙，早晚要你好看！」`,
          );
          await era.printAndWait(
            `${target_name}嘴上骂得刻薄，腰臀却已经找准了省力又舒服的角度迎合${player_name}。`,
          );
          await era.printAndWait(
            `「给我适可而止……拔出去……唔，顶太深了！」`,
          );
        }
        // CFLAG:321  = 5（变量语义：CFLAG 族，321）
        kojo.正常位 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (era.get(`abl:${target}:2`) || 0) >= 3 &&
        (kojo.正常位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「这样就够……${sc()}受不住了……哈啊，慢点！」`,
        );
        await era.printAndWait(
          `${target_name}毫不掩饰的喘息反倒把${player_name}激得更硬了。`,
        );
        await era.printAndWait(
          `「怎么又胀大了……你这家伙没完没了是吧……唔！」`,
        );
        // CFLAG:321  = 4（变量语义：CFLAG 族，321）
        kojo.正常位 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.正常位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「行了行了，${sc()}服软总行了吧……别顶那么死！」`);
        await era.printAndWait(
          `${target_name}认清了强弱差距，干脆放软身子任由${player_name}长驱直入。`,
        );
        // CFLAG:321  = 3（变量语义：CFLAG 族，321）
        kojo.正常位 = 3;
      } else if (kojo.正常位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「被你搞成这副德行……要是走漏半点风声，我绝不放过你！」`,
        );
        await era.printAndWait(
          `${target_name}的下身还没适应这般剧烈的抽插，随着${player_name}的撞击，${target_name}漏出压抑的痛哼。`,
        );
        // CFLAG:321  = 2（变量语义：CFLAG 族，321）
        kojo.正常位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 21) {
    if (kojo.背后位 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:0`) || 0) === 1) {
        if ((era.get(`talent:${target}:76`) || 0) === 1) {
          if ((era.get(`talent:${target}:314`) || 0) === 9) {
            await era.printAndWait(
              `${target_name}被阴茎分开臀肉直刺深处，喉间溢出一声短促的低吟。`,
            );
            await era.printAndWait(
              `「够狠的……别停${heart(1)}，${sc()}这层处女膜既然破了，就干脆撞个痛快${heart(1)}！」`,
            );
            await era.printAndWait(
              `${target_name}身为魔族的尾巴紧紧缠上${player_name}的腰，摆明了要引着身后人再狠一些。`,
            );
            await era.printAndWait(
              `「${sc()}、哈${heart(1)}……这点痛算什么${heart(1)}，尽管干，魔王大人那根才够劲${heart(3)}！」`,
            );
          } else {
            await era.printAndWait(`「第一次就从后面来？呵，倒挺合我胃口的。」`);
            await era.printAndWait(
              `${target_name}干脆俯下身抬高腰臀，主动把${player_name}的阴茎往最深处引。`,
            );
            await era.printAndWait(
              `「头一回就尝到魔王大人这么凶的货色，${sc()}这波不亏${heart(1)}。」`,
            );
            await era.printAndWait(
              `${target_name}刚被破开的深处紧紧收缩，毫不客气地向${player_name}索求更多。`,
            );
          }
        } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
          if ((era.get(`talent:${target}:314`) || 0) === 9) {
            await era.printAndWait(
              `${player_name}一挺腰捅破${target_name}的处女膜直抵深处，她身后的魔族尾巴猛地绷直。`,
            );
            await era.printAndWait(
              `「魔王大人，别顾着客气……直接来就是了${heart(1)}。」`,
            );
            await era.printAndWait(
              `${target_name}指尖扣紧地面撑住身子，任由${player_name}从身后接连抽插。`,
            );
            await era.printAndWait(
              `「说好了，对象是魔王大人的话，${sc()}这身子你想怎么折腾都行${heart(1)}。」`,
            );
          } else {
            await era.printAndWait(
              `「这姿势简直像野兽配种……唔，你倒真挑得出来！」`,
            );
            await era.printAndWait(
              `${target_name}顺从地翘起臀部，${player_name}毫不客气地收下这份投诚，夺走了${target_name}的初夜。`,
            );
            await era.printAndWait(
              `「好歹是${scf()}、${sc()}的头一回，下手稍微有点分寸……唔，别顶那么死！」`,
            );
            await era.printAndWait(
              `${target_name}的讨价还价没起半点作用，${player_name}照旧狠狠冲撞着紧致的处女穴。`,
            );
          }
        } else {
          await era.printAndWait(
            `${player_name}毫不手软地挺腰直入，轻易捅破了最后的阻隔。`,
          );
          await era.printAndWait(
            `「混账……用这种像畜生一样的姿势夺走${sc()}的第一次……你给我记住！」`,
          );
          await era.printAndWait(
            `${target_name}又怒又痛的叫骂反而激起了${player_name}的兴致，他扣紧她的腰猛烈冲刺起来。`,
          );
        }
      } else {
        if ((era.get(`talent:${target}:76`) || 0) === 1) {
          await era.printAndWait(
            `「从后面顶进来？呵，这角度够深${heart(1)}……再快点${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}立刻晃起腰臀，主动迎合${player_name}每一次撞击。`,
          );
          await era.printAndWait(`「嗯……够劲，别收着，往里撞${heart(1)}！」`);
        } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
          await era.printAndWait(`「真像野兽一样……行吧，随你高兴。」`);
          await era.printAndWait(
            `为了把这股野性贯彻到底，让${target_name}记牢教训，${player_name}故意加重了撞击的势头。`,
          );
          await era.printAndWait(
            `「唔……太深了，顶到头了${heart(1)}！」`,
          );
        } else if (has_body_gap(target, 21)) {
          await era.printAndWait(
            `「别处被你折腾软了还不够，趁机从背后按着往里闯……喂，连个照面都不打，算什么本事！」`,
          );
          await era.printAndWait(
            `${target_name}撑在身前的指节攥得发白，平日最利落的嘴硬此刻全卡了壳，腰窝在陌生顶入下紧绷发颤。`,
          );
        } else {
          await era.printAndWait(
            `${target_name}被迫俯在身前，${player_name}毫不客气地扣住她的腰肆意撞击。`,
          );
          await era.printAndWait(
            `「靠这种下作招数取乐……混蛋，别光顾着自己爽！」`,
          );
          await era.printAndWait(
            `${target_name}到这地步嘴上还带着刺，反倒让人更想把她彻底压服。`,
          );
        }
      }
      // CFLAG:322  = 1（变量语义：CFLAG 族，322）
      kojo.背后位 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.背后位 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「别磨蹭，往狠里干！哈啊……就是这股冲劲才带感${heart(1)}！」`,
          );
          await era.printAndWait(
            `为了满足她的胃口，${target_name}的腰被死死扣住，阴茎狠狠抽插，带出清脆粘腻的水声。`,
          );
          await era.printAndWait(
            `「行了，${sc()}认输，早就被魔王大人这根彻底驯服了！」`,
          );
          await era.printAndWait(`${target_name}放开了嗓子，浪叫声一声高过一声。`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「怎么，真把我当小狗使唤？呵，那你可得喂饱我才行${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}回头睨来的挑衅眼神立刻勾起了更猛烈的冲动。`,
          );
          await era.printAndWait(
            `「${sc()}就喜欢这样像野兽一样被从后面按着干${heart(1)}。」`,
          );
          await era.printAndWait(`${target_name}向后仰起脊背，毫不掩饰地扬声索求。`);
        } else {
          await era.printAndWait(`「从后面来最省事了，别停，再快点！」`);
          await era.printAndWait(
            `${target_name}翘起臀部，轻车熟路地将${player_name}的肉棒整根吞进深处。`,
          );
          await era.printAndWait(
            `「被这根狠狠顶穿的感觉太棒了……别拔出去，继续干${heart(1)}！」`,
          );
          await era.printAndWait(
            `${target_name}此刻眼里只剩眼前的享乐，顺着冲撞不断晃腰。`,
          );
        }
        // CFLAG:322  = 7（变量语义：CFLAG 族，322）
        kojo.背后位 = 7;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.背后位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `${maybe_opener('gaze', target, 0.15)}「从后面来也别太敷衍……哈啊，对，就照这个角度顶${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}难得软下来的嗓音带着几分讨好，${player_name}顺势加快了抽送。`,
          );
          await era.printAndWait(
            `「哼${heart(1)}，专挑那种地方撞${heart(1)}……唔${heart(1)}，魔王大人可真够损的${heart(1)}。」`,
          );
          await era.printAndWait(
            `伏低身子的${target_name}回头睨了一眼，喉间漏出细碎的喘息。`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「行啊，尽管惩罚我好了${heart(1)}……唔，太深了${heart(1)}！」`,
          );
          await era.printAndWait(
            `${target_name}的臀瓣在${player_name}接连拍打下泛起大片红痕。`,
          );
          await era.printAndWait(
            `「魔王大人这根塞得够满……呵，果然还是这根最合胃口${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}为了榨出${player_name}的精液，刻意收紧内壁卖力吸吮着。`,
          );
        } else {
          await era.printAndWait(
            `「快点……唔${heart(1)}，别吊着我，整根塞进来${heart(1)}！」`,
          );
          await era.printAndWait(
            `${target_name}轻车熟路地摆好姿势，将${player_name}的阴茎稳稳吞入。`,
          );
          await era.printAndWait(
            `「还不够，再多给点……${sc()}这副样子，跟发情的母狗也没差了吧${heart(1)}。」`,
          );
          await era.printAndWait(
            `面对${player_name}毫不留情的驱使，${target_name}反而笑得愈发兴奋，主动迎上每一次撞击。`,
          );
        }
        // CFLAG:322  = 6（变量语义：CFLAG 族，322）
        kojo.背后位 = 6;
      } else if (
        (era.get(`mark:${target}:2`) || 0) >= 2 &&
        (era.get(`mark:${target}:3`) || 0) === 3 &&
        (era.get(`talent:${target}:85`) || 0) === 0 &&
        (era.get(`talent:${target}:76`) || 0) === 0 &&
        (era.get(`abl:${target}:2`) || 0) >= 3 &&
        (kojo.背后位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「低劣的手段……这种事除了让人恼火，哪有什么舒服……唔，慢着！」`,
          );
          await era.printAndWait(
            `或许是顶得太狠，才搅动几下，${target_name}冷硬的嗓音里就漏出了藏不住的甜喘。`,
          );
          await era.printAndWait(
            `「你这种渣滓……少指望我会低头……唔，别顶那里！」`,
          );
          await era.printAndWait(
            `就算${target_name}的下身早已被调教得异常敏感，她嘴上仍死撑着不肯认账。`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `${target_name}伸手向后推拒着身后人的冲撞，内壁却诚实地绞紧了阴茎。`,
          );
          await era.printAndWait(
            `「${scf()}、${sc()}才不是因为你这破玩意才发抖的……少自作多情了！」`,
          );
          await era.printAndWait(
            `不管${target_name}嘴上怎么撇清，${target_name}湿热的小穴还是死死缠着阴茎不肯松口。`,
          );
        } else {
          await era.printAndWait(
            `「被折腾这么多次，身体记住动作又怎样……嘁，这点甜头就想买通我？做梦！」`,
          );
          await era.printAndWait(
            `${player_name}为了不让${target_name}乱躲，扣死她的腰用力抽插，她懊恼的骂声里已经带上了明显的快感。`,
          );
          await era.printAndWait(
            `「像蛆虫一样烦人的混蛋……哈啊，别碰${sc()}的腰！」`,
          );
        }
        // CFLAG:322  = 5（变量语义：CFLAG 族，322）
        kojo.背后位 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (era.get(`abl:${target}:2`) || 0) >= 3 &&
        (kojo.背后位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「再狠一点也行……反正躲不开，干脆痛快点！」`,
        );
        await era.printAndWait(`${target_name}干脆放开了拘束，索求与喘息一同泄了出来。`);
        await era.printAndWait(
          `「别慢吞吞的……要干就干得彻底点，哈啊！」`,
        );
        // CFLAG:322  = 4（变量语义：CFLAG 族，322）
        kojo.背后位 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.背后位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}识趣地俯低身子，把臀部老实摆在${player_name}面前。`,
        );
        await era.printAndWait(
          `「喂，差不多得了……太深了，顶到肚子了！」`,
        );
        await era.printAndWait(
          `看着${target_name}被顶得连声喘气、眼眶发红的模样，阴茎反而胀得更硬了。`,
        );
        // CFLAG:322  = 3（变量语义：CFLAG 族，322）
        kojo.背后位 = 3;
      } else if (kojo.背后位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「你这家伙……连点分寸都没有吗……痛死了，轻点！」`,
        );
        await era.printAndWait(`${target_name}咬牙切齿地低骂，却根本拦不住身后的动作。`);
        // CFLAG:322  = 2（变量语义：CFLAG 族，322）
        kojo.背后位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 22) {
    if (kojo.对面座位 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:0`) || 0) === 1) {
        if ((era.get(`talent:${target}:76`) || 0) === 1) {
          await era.printAndWait(`「魔王大人可是头一个被我用这里夹住的人……这份便宜，你可得记牢了。」`);
        } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
          await era.printAndWait(`「感觉到了吧？现在你跑不掉了……我这身子都押上去了，以后别想赖账。」`);
        } else {
          await era.printAndWait(`「别动……！这地方居然被你这畜生捅穿……痛死了，给我停下！」`);
        }
      } else {
        if ((era.get(`talent:${target}:76`) || 0) === 1) {
          await era.printAndWait(
            `「真烫……魔王大人贴上来还真够热的${heart(1)}。」`,
          );
          await era.printAndWait(`${target_name}晃动腰身，用内壁把阴茎紧紧缠住。`);
          await era.printAndWait(
            `「对，就喜欢这样面对面被按着干……哈啊，别停${heart(1)}。」`,
          );
        } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
          await era.printAndWait(`「哟，难得见你这么体贴${heart(1)}。」`);
          await era.printAndWait(
            `${target_name}顺势把脸靠在${player_name}肩窝，嘴角带着点坏笑低语。`,
          );
          await era.printAndWait(
            `「${sc()}还头一回被人这么慢悠悠地抱着做，倒也不坏${heart(1)}。」`,
          );
        } else {
          await era.printAndWait(
            `「少摆出这副像恋人一样的姿势……恶心死了，放手！」`,
          );
          await era.printAndWait(
            `${player_name}把${target_name}牢牢按在怀里不让她退开，缓缓晃起了腰。`,
          );
        }
      }
      // CFLAG:323  = 1（变量语义：CFLAG 族，323）
      kojo.对面座位 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.对面座位 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「${sc()}就吃这一套，面对面干才够味${heart(1)}。」`);
          await era.printAndWait(
            `${target_name}被塞得满满当当，盯着${player_name}的脸，忽然凑上去伸舌舔了一下。`,
          );
          await era.printAndWait(
            `「不行了……${sc()}快到顶了，别松手，直接顶上来${heart(1)}！」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `${target_name}的下身贪婪地绞紧${player_name}的阴茎，恨不得整根吞进去。`,
          );
          await era.printAndWait(
            `「越夹越上瘾……魔王大人这根真是怎么要都不够${heart(1)}。」`,
          );
          await era.printAndWait(
            `她主动摆起腰臀，毫不客气地品尝着${player_name}肉棒的滋味。`,
          );
        } else {
          await era.printAndWait(
            `「烫死了……魔王大人身上这股热劲真让人上头${heart(1)}。」`,
          );
          await era.printAndWait(`${target_name}贴紧身子，熟练地扭腰缠住肉棒。`);
          await era.printAndWait(
            `「别温柔了，粗暴点干进来……我要的就是这股狠劲${heart(1)}！」`,
          );
        }
        // CFLAG:323  = 7（变量语义：CFLAG 族，323）
        kojo.对面座位 = 7;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.对面座位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「行吧，我承认……${sc()}确实迷上魔王大人下面这东西了${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}主动仰头索吻，同时${target_name}的下身把你夹得更紧。`,
          );
          await era.printAndWait(
            `「跟你做这种事，倒是比什么消遣都上头${heart(1)}。」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `${target_name}双臂收紧抱住${player_name}，偏头轻咬住${player_name}的肩头。`,
          );
          await era.printAndWait(
            `「太深了……直接顶到最里头了${heart(1)}。」`,
          );
          await era.printAndWait(
            `${player_name}虽顾及着${target_name}放缓了几分动作，腰间的抽插却丝毫没停。`,
          );
        } else {
          await era.printAndWait(
            `${target_name}把下巴搁在${player_name}肩上，声音放软了半截。`,
          );
          await era.printAndWait(
            `「${sc()}可不是好打发的，不过被你这样抱着做，勉强算过关吧${heart(1)}。」`,
          );
          await era.printAndWait(`${target_name}嘴上挑剔，腰臀却已经顺从地摆动起来迎合着。`);
        }
        // CFLAG:323  = 6（变量语义：CFLAG 族，323）
        kojo.对面座位 = 6;
      } else if (
        (era.get(`mark:${target}:2`) || 0) >= 2 &&
        (era.get(`mark:${target}:3`) || 0) === 3 &&
        (era.get(`talent:${target}:85`) || 0) === 0 &&
        (era.get(`talent:${target}:76`) || 0) === 0 &&
        (era.get(`abl:${target}:2`) || 0) >= 3 &&
        (kojo.对面座位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(5) === 0) {
          await era.printAndWait(
            `尽管${target_name}死命想从${player_name}怀里挣开，${player_name}还是扣死她的腰，边抚摸边沉腰顶了上去。`,
          );
          await era.printAndWait(
            `「甩不开这双手了吗……嘁，${sc()}只是被那东西卡住了而已……唔！」`,
          );
          await era.printAndWait(
            `被开发透的身体反应诚实得很，她的双手只能在${player_name}背上徒劳抓挠。`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「别抱着我，烦人的家伙……腰也别乱顶，停下！」`,
          );
          await era.printAndWait(
            `${target_name}的挣扎和喝骂全被无视，阳具照旧在她体内缓缓搅动。`,
          );
          await era.printAndWait(
            `「被你摆弄成这样……${sc()}才不会……唔，别顶那一点！」`,
          );
        } else {
          await era.printAndWait(
            `「卑鄙的家伙……趁人之危算什么本事，给我放开${sc()}！」`,
          );
          await era.printAndWait(
            `在${target_name}的冷骂声中，${player_name}扣住她的腰稳稳顶送，任她怎么扭动都无济于事。`,
          );
          await era.printAndWait(
            `「谁稀罕你这套……我根本没感觉……哈，住手！」`,
          );
          await era.printAndWait(
            `嘴上硬撑着不认账，下身却紧紧吸着不放的${target_name}，倒显得格外滑稽又诱人。`,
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
          `「对，就这个角度……唔！喂，用力过头了！」`,
        );
        await era.printAndWait(
          `${target_name}被身下人一顶，顺势晃起腰，喉间漏出甜腻的喘息。`,
        );
        // CFLAG:323  = 4（变量语义：CFLAG 族，323）
        kojo.对面座位 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.对面座位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「这种程度我还能应付……别催，我自己来！」`,
        );
        await era.printAndWait(
          `${target_name}认清局势后干脆自己摆起腰，反倒让${player_name}舒服得很。`,
        );
        // CFLAG:323  = 3（变量语义：CFLAG 族，323）
        kojo.对面座位 = 3;
      } else if (kojo.对面座位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「混蛋……居然真敢干出这种事……放手！」`);
        await era.printAndWait(
          `${target_name}想往后退，却被双臂死死箍住，根本挣脱不开。`,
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
      if ((era.get(`talent:${target}:0`) || 0) === 1) {
        if ((era.get(`talent:${target}:76`) || 0) === 1) {
          await era.printAndWait(`「从背后被抱着捅穿处女膜……这笔亏空，魔王大人可得用你的腰连本带利还清。」`);
        } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
          await era.printAndWait(`「看见没……被魔王大人从背后锁在怀里，腰都自己动起来了……这位置别人可抢不走。」`);
        } else {
          await era.printAndWait(`「从背后……谁准你这样抱着我做的，畜生！快放手！」`);
        }
      } else {
        if ((era.get(`talent:${target}:76`) || 0) === 1) {
          await era.printAndWait(
            `${maybe_opener('lashes', target, 0.15)}「进进出出的地方全被看光了，这下你满意了吧${heart(1)}？」`,
          );
          await era.printAndWait(`${target_name}索性自己分开双腿，主动晃起腰来。`);
        } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
          await era.printAndWait(
            `「从后面这么紧地抱着我……呵，魔王大人倒挺粘人啊${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}反手向后摸上${player_name}的腰侧，喉间漏出一声低喘。`,
          );
        } else {
          await era.printAndWait(
            `「住手，脏死了！把你的手从我身上拿开！」`,
          );
        }
      }
      // CFLAG:324  = 1（变量语义：CFLAG 族，324）
      kojo.背面座位 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.背面座位 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「能享用到这等货色${heart(1)}，管它什么姿势我都照单全收${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}手掌抚过小腹，臀部左右摇摆着把阴茎吞得更深。`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「抱紧点，中途松手我可不答应${heart(1)}。」`);
          await era.printAndWait(
            `顺着${target_name}的要求，${player_name}从背后收紧双臂，在湿滑的小穴里狠狠抽插起来。`,
          );
        } else {
          await era.printAndWait(
            `「再深一点！哈啊……这顿大餐我可就不客气了${heart(1)}。」`,
          );
          await era.printAndWait(
            `如${target_name}所愿顶进最深处，她久经调教的腰臀熟练摆动，反过来讨好着身后的${player_name}。`,
          );
          await era.printAndWait(
            `「别停，还不够……我要整根都吃进去${heart(1)}！」`,
          );
        }
        // CFLAG:324  = 7（变量语义：CFLAG 族，324）
        kojo.背面座位 = 7;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.背面座位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「啧，下面早被你搅得一团糟了，你倒好意思装没事人${heart(1)}。」`,
          );
          await era.printAndWait(
            `靠在怀里的${target_name}声音压得又低又软，尾音带着勾人的笑意。`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「慢点，都要被你顶去了……我还想多享受一会儿呢${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}自己捧住胸口，腰臀默契地配合着身后的顶送。`,
          );
        } else {
          await era.printAndWait(
            `「从背后抱着倒是挺会挑地方撞……脑子都要被你搅糊涂了${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}被顶得眼角泛红，连喘息都带着藏不住的腻意。`,
          );
        }
        // CFLAG:324  = 6（变量语义：CFLAG 族，324）
        kojo.背面座位 = 6;
      } else if (
        (era.get(`mark:${target}:2`) || 0) >= 2 &&
        (era.get(`mark:${target}:3`) || 0) === 3 &&
        (era.get(`talent:${target}:85`) || 0) === 0 &&
        (era.get(`talent:${target}:76`) || 0) === 0 &&
        (era.get(`abl:${target}:2`) || 0) >= 3 &&
        (kojo.背面座位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「脖子痒死了，别乱啃……唔，下面也别动！」`,
          );
          await era.printAndWait(
            `${player_name}低头吻过${target_name}的颈侧，下身缓缓开始了抽送。`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「下作的魔族……再敢这么羞辱${sc()}，迟早让你付出代价……够了！」`,
          );
          await era.printAndWait(
            `${target_name}在${player_name}接连的抽插下压不住声音，咬牙低喊。`,
          );
          await era.printAndWait(`女人偏过头，满脸嫌弃地睨着玩弄自己身体的「对手」。`);
        } else {
          await era.printAndWait(
            `「别得意忘形……这笔账我记着呢……唔！」`,
          );
          await era.printAndWait(
            `${target_name}在${player_name}怀里冷声咒骂，下身却紧致湿热得让人爱不释手。`,
          );
          await era.printAndWait(`不知何时，她的腰已经跟着动了起来，唇间漏出压抑的快感低吟。`);
        }
        // CFLAG:324  = 5（变量语义：CFLAG 族，324）
        kojo.背面座位 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (era.get(`abl:${target}:2`) || 0) >= 3 &&
        (kojo.背面座位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「顶到最里面了……哈啊，你存心的吧！」`,
        );
        await era.printAndWait(
          `${target_name}弓起脊背，滚烫的小穴紧裹着${player_name}的阴茎，源源不断送出快感。`,
        );
        // CFLAG:324  = 4（变量语义：CFLAG 族，324）
        kojo.背面座位 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.背面座位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「喂，胸口抓那么紧干什么，想揉碎吗！」`);
        await era.printAndWait(
          `${target_name}的胸口被大肆揉搓，下身也随之迎来更凶猛的冲撞。`,
        );
        // CFLAG:324  = 3（变量语义：CFLAG 族，324）
        kojo.背面座位 = 3;
      } else if (kojo.背面座位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「滚开，松手！不管你耍什么花样，我都只觉得恶心……停手！」`,
        );
        await era.printAndWait(
          `${target_name}的私处被${player_name}强行顶开，阴茎毫不客气地挤了进去。`,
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
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `「慢着，那里是后……哈啊，怎么连后穴都这么带劲${heart(1)}。」`,
        );
        await era.printAndWait(
          `${target_name}的后穴被一口气顶进深处，${target_name}反手在${player_name}背上抓出几道红痕。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(
          `「行吧，既然是魔王大人要，${sc()}连后头也豁出去了……唔，轻点！」`,
        );
        await era.printAndWait(
          `${target_name}的后穴被一口气贯穿，痛得倒抽冷气，死死咬住了下唇。`,
        );
      } else if (has_body_gap(target, 26)) {
        await era.printAndWait(
          `「喂，前面被你搅软也就罢了，怎么还真往没开过的后头硬闯？退回去，那地方可不归你玩！」`,
        );
        await era.printAndWait(
          `${target_name}脸色骤冷，惯常的从容彻底挂不住了，抬手死死抵住你的小腹想拦住这越界的一步。`,
        );
      } else {
        await era.printAndWait(
          `「住手，你这变态牲口！那根本不是插进去的地方，给我滚出去！」`,
        );
      }
      // CFLAG:TARGET:327  = 1（变量语义：CFLAG 族，TARGET:327）
      kojo.正常位肛交 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.正常位肛交 <= 7 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「哈啊……后头被撑满的感觉，简直比前面还上头${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}在后穴被反复冲撞下彻底丢了体面，眼尾发红，连声喘息。`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.printAndWait(
              `「${sc()}干脆跟这根签卖身契算了${heart(1)}，后头爽得都要飞起来了${heart(1)}！」`,
            );
          }
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「魔王大人这根真够凶的……别停，继续往后穴里撞${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}半张着嘴，毫不遮掩地享受着${player_name}对后穴的抽插。`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.printAndWait(
              `「撑不住了${heart(1)}，脑子都要炸了${heart(1)}……${sc()}在后头这事上彻底栽在你手里了${heart(1)}。」`,
            );
          }
        } else {
          await era.printAndWait(
            `「连后穴都被你撑成这样了……啧，真够带劲的${heart(1)}！」`,
          );
          await era.printAndWait(
            `${target_name}久经调教的后穴熟练地绞紧了${player_name}的肉棒。`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.printAndWait(
              `「别拔出去，再干一会儿……后穴早就记住这根的滋味了${heart(1)}。」`,
            );
          }
        }
        // CFLAG:327  = 8（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 8;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.正常位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「魔王大人……再狠一点也无所谓，这点痛我扛得住！」`,
        );
        await era.printAndWait(`${target_name}开发不足的后穴仍有些紧绷，眉心拧起，带着几分痛意。`);
        // CFLAG:327  = 7（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 7;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.正常位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「啧，居然连后头都变得这么舒服……你这手艺倒真不赖${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}的后穴被接连顶入，不仅没露痛色，反倒顺着腰臀涌出成片快感。`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.printAndWait(
              `「还要！别停下！${sc()}后头快要被你顶去了${heart(1)}！」`,
            );
          }
        } else {
          await era.printAndWait(
            `「${scf()}、${sc()}的后穴被你调教得这么敏感……魔王大人可得负责到底${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}的后穴在${player_name}的抽插下连连收紧，快感一波接一波。`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.printAndWait(
              `「后头烫得要命……主人的东西${heart(1)}太狠了${heart(1)}，别停${heart(1)}！」`,
            );
          }
        }
        // CFLAG:327  = 6（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.正常位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「魔王大人……好歹顾及一下，后头还没完全适应呢，轻点！」`);
        await era.printAndWait(`${target_name}开发不足的后穴还是有些吃力，眼角挤出几点痛意。`);
        // CFLAG:327  = 5（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) >= 2 &&
        (era.get(`mark:${target}:3`) || 0) === 3 &&
        (era.get(`talent:${target}:85`) || 0) === 0 &&
        (era.get(`talent:${target}:76`) || 0) === 0 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.正常位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「混蛋，快拔出去！会坏掉的……${sc()}的后穴怎么可能自己张开！」`,
          );
          await era.printAndWait(
            `${target_name}冷着脸死死瞪着你，对后穴被侵犯满眼嫌恶。`,
          );
          await era.printAndWait(`「该死的蛆虫，少得意，快把那东西给我抽出去！」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「别顶了……唔！你这下作无耻的混蛋，少往里钻！」`,
          );
          await era.printAndWait(
            `${target_name}被开发过的后穴随着阴茎进出，诚实地涌出阵阵快感。`,
          );
          await era.printAndWait(
            `「做到这步也该够了吧……到此为止，停手！」`,
          );
        } else {
          await era.printAndWait(
            `「渣滓……专挑这种地方折腾，你到底图什么……唔！」`,
          );
          await era.printAndWait(`${target_name}趁着喘息的空当，嘴上照旧冷嘲热骂个不停。`);
          await era.printAndWait(
            `「废物！混账！给我停下，别再往里顶了！」`,
          );
        }
        // CFLAG:327  = 4（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 4;
      } else if (
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.正常位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「慢点，要受不住了……后头快要到了！」`);
        await era.printAndWait(
          `${target_name}的后穴显然已经习惯了这种折腾，随着抽插漏出低沉的喘息。`,
        );
        // CFLAG:327  = 3（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 3;
      } else if (kojo.正常位肛交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「喂，住手！给我滚开，别拿那东西往后头挤！」`);
        await era.printAndWait(
          `在压抑的痛哼声里，${target_name}紧闭的后穴被${player_name}强行顶开。`,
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
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`「后穴被顶得这么满，就差把里面灌满了……呵，真够狠的${heart(1)}。」`);
        await era.printAndWait(
          `${target_name}的后穴被从背后贯穿，尾音带着几分勾人的低吟。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「后头胀鼓鼓的，感觉怪得很……不过倒也不算坏${heart(1)}。」`);
        await era.printAndWait(
          `${target_name}的后穴被从背后顶开，呼吸明显沉重了几分。`,
        );
      } else if (has_body_gap(target, 27)) {
        await era.printAndWait(
          `「趁我浑身发软，从背后按着就往没碰过的后穴里顶……你这家伙，真够阴险的！」`,
        );
        await era.printAndWait(
          `${target_name}回头冷瞪过来的眼里头一回露了怯，嘴角笑意全无，死绷着腰背抵挡这突如其来的越界。`,
        );
      } else {
        await era.printAndWait(
          `「那里根本不能用……可恶的败类，别乱动！」`,
        );
        await era.printAndWait(`${target_name}的后穴被从身后强行侵犯，痛得连声低喊。`);
      }
      // CFLAG:TARGET:328  = 1（变量语义：CFLAG 族，TARGET:328）
      kojo.背后位肛交 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.背后位肛交 <= 7 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「从后面被按着干后穴，呵，这刺激可真够劲${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}早已开发透的后穴紧致温热，像天生就为这一刻准备着。`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.print('');
            await era.printAndWait(
              `「直接射进来算了！${scf()}、${sc()}的后穴正好缺这口热的${heart(1)}！」`,
            );
            await era.printAndWait(
              `${target_name}的后穴为了榨干${target_name}眼前的快感，紧裹着阴茎卖力蠕动起来。`,
            );
          }
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「后穴被刮得好爽${heart(1)}，你存心挑这种角度的吧${heart(1)}……别停${heart(1)}！」`,
          );
          await era.printAndWait(
            `${target_name}的腰被牢牢按住，后穴在肆意冲撞下送出成片快感。`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.print('');
            await era.printAndWait(
              `「${sc()}算是明白了，从后面干后穴才是最痛快的玩法${heart(1)}。」`,
            );
            await era.printAndWait(
              `成了尻穴狂的${target_name}早已乐在其中，半点没有退让的意思。`,
            );
          }
        } else {
          await era.printAndWait(
            `「只要把这根塞进${sc()}后头，心情立刻就痛快了${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}主动塌下腰身，贪婪地把${player_name}的阴茎整根吞进后穴。`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.print('');
            await era.printAndWait(
              `「后头这滋味，真是越干越上瘾${heart(1)}！」`,
            );
            await era.printAndWait(
              `${target_name}在阴茎接连突进下彻底放开嗓子，放浪地喘叫起来。`,
            );
          }
        }
        // CFLAG:328  = 8（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 8;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.背后位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「喂，太猛了……后头还没完全放开呢，慢点！」`,
        );
        await era.printAndWait(
          `${target_name}虽仍在低喊，后穴却已渐渐适应了这种强硬的抽插。`,
        );
        // CFLAG:328  = 7（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 7;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.背后位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「啧，我的后头居然连你这根的形状都记牢了，真拿你没办法！」`,
          );
          await era.printAndWait(
            `${target_name}在后穴被接连冲撞下再也端不住架子，发出放荡的低吟。`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.print('');
            await era.printAndWait(
              `「别吊胃口了……这不争气的后穴${heart(1)}早就等不及了${heart(1)}。」`,
            );
            await era.printAndWait(
              `身为尻穴狂的${target_name}眼尾发红、眼神涣散，快感几乎把她淹没。`,
            );
          }
        } else {
          await era.printAndWait(`「${sc()}这后穴，现在怕是比前面还称职吧？」`);
          await era.printAndWait(
            `${target_name}彻底软化的后穴紧缠着${player_name}的肉棒，快感节节攀升。`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.print('');
            await era.printAndWait(
              `「把${sc()}调教成这副德行……你可得负起责来，别停${heart(1)}！」`,
            );
            await era.printAndWait(
              `身为尻穴狂的${target_name}仰起头喘个不停，理智早已抛到九霄云外。`,
            );
          }
        }
        // CFLAG:328  = 6（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.背后位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「慢着……后头要撑坏了！唔，别顶这么快！」`,
        );
        await era.printAndWait(
          `大概是${target_name}的后穴还不太习惯，她的尾音里混着藏不住的痛楚。`,
        );
        // CFLAG:328  = 5（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) >= 2 &&
        (era.get(`mark:${target}:3`) || 0) === 3 &&
        (era.get(`talent:${target}:85`) || 0) === 0 &&
        (era.get(`talent:${target}:76`) || 0) === 0 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.背后位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「看什么看，变态！别盯着后面，给我停手！」`,
          );
          await era.printAndWait(
            `${target_name}久经开发的后穴被${player_name}顶得肠液四溅，嘴上越骂，身体却越诚实。`,
          );
          await era.printAndWait(
            `「少拿这种东西糊弄我……唔，别往深处捅！」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「只有变态才会死盯着屁股不放……混蛋，轻点！」`,
          );
          await era.printAndWait(
            `从背后被侵犯的${target_name}，那久经开发的后穴早已变得湿润柔软。`,
          );
          await era.printAndWait(
            `「见鬼，后头怎么会泛起这种感觉……要、要到了！」`,
          );
        } else {
          await era.printAndWait(
            `「${scf()}、${sc()}怎么可能因为后头被顶就发软……假的，绝对是假的！别动！」`,
          );
          await era.printAndWait(
            `${target_name}一边尖声反驳，紧窄的后穴却反倒让${player_name}愈发痛快。`,
          );
        }
        // CFLAG:328  = 4（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 4;
      } else if (
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.背后位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「够了……做到这个份上，${sc()}都要被你顶去了！」`,
        );
        await era.printAndWait(
          `后穴被不断抽插的${target_name}压不住甜腻的喘息，与${player_name}的低哼混成一片。`,
        );
        // CFLAG:328  = 3（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 3;
      } else if (kojo.背后位肛交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「别动……痛死了，你这家伙根本没轻没重！」`);
        await era.printAndWait(
          `${target_name}随着后穴里的抽送咬牙切齿地咒骂着。`,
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
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `「整根都吃进后头了……呵，这胀满的滋味倒真叫人痛快${heart(1)}。」`,
        );
        await era.printAndWait(
          `${target_name}勾起嘴角，毫不掩饰后穴被填满带来的畅快。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(
          `「喂，后头感觉怪得很……抱紧点，别让我摔下去${heart(1)}。」`,
        );
        await era.printAndWait(
          `${player_name}稳稳托住${target_name}的腰，放缓动作慢慢开始了抽插。`,
        );
      } else if (has_body_gap(target, 28)) {
        await era.printAndWait(
          `「明知道我后头根本没习惯，还面对面按着往下坐……把脸挪开，少这么近盯着我看！」`,
        );
        await era.printAndWait(
          `${target_name}被扣着腰身退无可退，平日总爱冷眼打量人的目光此刻慌乱地避了开去，耳根红得发烫。`,
        );
      } else {
        await era.printAndWait(`「住手，那是屁股！别把脸凑这么近！」`);
        await era.printAndWait(
          `${player_name}一把扣住想要逃开的${target_name}，缓缓耸动起腰身。`,
        );
      }
      // CFLAG:TARGET:329  = 1（变量语义：CFLAG 族，TARGET:329）
      kojo.对面座位肛交 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.对面座位肛交 <= 7 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「整根都吞进去了……哈啊，后头塞满的感觉真够带劲${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}挂着放浪的笑，坦然享受着后穴被不断顶入的快感。`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.print('');
            await era.printAndWait(
              `「后头被干得太爽了${heart(1)}……别抠门，多射点进来${heart(1)}！」`,
            );
            await era.printAndWait(
              `${target_name}收缩着后穴，摆明了还想榨干${player_name}更多的精液。`,
            );
          }
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「不行了，后穴快夹不住了……哈啊，再顶深一点！」`,
          );
          await era.printAndWait(
            `${target_name}抱紧${player_name}的脖颈，主动摆腰迎合着每一次抽插。`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.print('');
            await era.printAndWait(
              `「后穴被顶得太舒服了……对，就照这样来${heart(1)}。」`,
            );
            await era.printAndWait(
              `${target_name}死死扣住${player_name}的肩膀，唇角溢着水光，犹自不知足地晃动腰臀。`,
            );
          }
        } else {
          await era.printAndWait(
            `「一根不剩全吃进去了……呵，这滋味果然上头${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}眼尾上扬，对后穴被侵犯的快感丝毫不加掩饰。`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.print('');
            await era.printAndWait(
              `「后头爽得停不下来${heart(1)}……快点，把热乎的精液全灌进来${heart(1)}！」`,
            );
            await era.printAndWait(
              `${target_name}贪婪地绞紧后穴，迫不及待想迎下${player_name}的精液。`,
            );
          }
        }
        // CFLAG:329  = 8（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 8;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.对面座位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「整根都塞进来了……唔，还是有点发胀发痛啊。」`,
        );
        await era.printAndWait(
          `${target_name}轻蹙着眉，强忍着不适把${player_name}的阴茎慢慢吞进后穴。`,
        );
        // CFLAG:329  = 7（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 7;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.对面座位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「一边看着你一边被干后头，这种场面可不多见，让我多看两眼${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}稳稳坐在${player_name}怀里，熟练地晃起了腰。`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.print('');
            await era.printAndWait(
              `「先停一下，再顶下去我可要丢人了……喂，不准偷笑${heart(3)}！」`,
            );
            await era.printAndWait(
              `${target_name}紧扶着${player_name}的肩勉强稳住身形，强压着快要冲顶的快感。`,
            );
          }
        } else {
          await era.printAndWait(
            `「后头被你顶得发麻，还要盯着魔王大人这张脸……太犯规了${heart(1)}。」`,
          );
          await era.printAndWait(
            `话音未落，${target_name}便主动探出舌尖，与${player_name}纠缠在一起。`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.print('');
            await era.printAndWait(
              `「后头撑不住了……要、要被你顶去了${heart(1)}！」`,
            );
            await era.printAndWait(
              `${target_name}嗓音发哑，字里行间全是压不住的愉悦与沉溺。`,
            );
          }
        }
        // CFLAG:329  = 6（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.对面座位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「慢一点，别急着往里顶……哈啊，给我点适应的工夫${heart(1)}。」`,
        );
        await era.printAndWait(
          `${target_name}的后穴因为开发不足，仍带着明显的紧涩与痛意。`,
        );
        // CFLAG:329  = 5（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) >= 2 &&
        (era.get(`mark:${target}:3`) || 0) === 3 &&
        (era.get(`talent:${target}:85`) || 0) === 0 &&
        (era.get(`talent:${target}:76`) || 0) === 0 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.对面座位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「恶心的感觉……明明该讨厌的，为什么会这样！」`,
          );
          await era.printAndWait(
            `尽管眼角挂着不甘的泪光，${target_name}久经调教的后穴还是挡不住涌上来的快感。`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「别让我盯着你这张讨厌的脸……滚开，别顶了！」`,
          );
          await era.printAndWait(
            `${target_name}脸上硬摆出来的冷漠与嫌恶，在后穴接连受撞下彻底崩裂。`,
          );
        } else {
          await era.printAndWait(
            `「这笔屈辱……人渣，我绝不会忘……唔，停下！」`,
          );
          await era.printAndWait(
            `${target_name}在后穴被顶入时漏出一声短促痛呼，反倒让${player_name}更加兴奋。`,
          );
        }
        // CFLAG:329  = 4（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 4;
      } else if (
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.对面座位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「后头烧起来了……就照这个速度慢慢来，别乱冲。」`,
        );
        await era.printAndWait(
          `${player_name}把${target_name}稳稳抱在怀里，持续侵犯着她的后穴。`,
        );
        // CFLAG:329  = 3（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 3;
      } else if (kojo.对面座位肛交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「脏死了，给我滚开！别拿那东西往我后头蹭！」`,
        );
        await era.printAndWait(
          `${player_name}一把扣住想要逃开的${target_name}，腰部缓缓耸动起来。`,
        );
        // CFLAG:329  = 2（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 29) {
    if (kojo.背面座位肛交 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `「从背后锁在怀里干后穴？呵，你倒真会挑刁钻玩法。」`,
        );
        await era.printAndWait(
          `话音落下，对${target_name}紧致后穴的抽插便继续了下去。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「真拿你没办法，偏偏挑这种姿势${heart(1)}。」`);
        await era.printAndWait(
          `${target_name}的后穴被从后方一口气贯穿，唇间溢出一声短促的低呼。`,
        );
      } else if (has_body_gap(target, 29)) {
        await era.printAndWait(
          `「前面刚被你折腾得发烫，转眼就架在怀里往后头沉……你的手往哪儿按呢，给我停下！」`,
        );
        await era.printAndWait(
          `${target_name}被迫仰靠在你胸前，原本游刃有余的架势在后穴初次被撑开时彻底散了，指尖死死掐住你的小臂。`,
        );
      } else {
        await era.printAndWait(`「滚开，别贴过来！少干这种强买强卖的恶心事！」`);
        await era.printAndWait(`${target_name}因后穴被强行侵犯，气得眼眶发红，压抑地抽噎起来。`);
      }
      // CFLAG:TARGET:330  = 1（变量语义：CFLAG 族，TARGET:330）
      kojo.背面座位肛交 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.背面座位肛交 <= 7 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「哈啊，就该这么干${heart(1)}……别客气，把后穴再顶狠一点${heart(1)}！」`,
          );
          await era.printAndWait(
            `${target_name}左右扭动臀部，毫不客气地套弄着${player_name}的阴茎。`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.print('');
            await era.printAndWait(
              `「行了，${sc()}的后穴迟早要被你彻底玩坏……别停！」`,
            );
            await era.printAndWait(
              `${target_name}此刻满脑子都是后穴传来的快感，任由${player_name}继续肆意冲撞。`,
            );
          }
        } else {
          await era.printAndWait(
            `「${scf()}、${sc()}居然被从后面干后穴干得这么上头……啧，真够丢人的${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}的后穴紧绞着${player_name}的肉棒，丝毫没有放松的打算。`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.print('');
            await era.printAndWait(
              `「不行了，后头快要炸开了${heart(1)}……别收手，直接顶穿吧${heart(1)}！」`,
            );
            await era.printAndWait(
              `${target_name}敏感的后穴才挨了几下抽插，便已湿滑得一塌糊涂。`,
            );
          }
        }
        // CFLAG:330  = 8（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 8;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.背面座位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……虽然还有点紧，不过勉强挺得住，继续吧。」`);
        await era.printAndWait(
          `${player_name}从背后稳稳抱住${target_name}，持续抽插着紧致的后穴。`,
        );
        // CFLAG:330  = 7（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 7;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.背面座位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「这点程度可打发不了我……从后面抱紧点，再卖力些${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}久经调教的后穴彻底放松下来，迎接着阴茎大开大合的抽插。`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.print('');
            await era.printAndWait(
              `「喂，这么猛的吗……快撑不住了！」`,
            );
            await era.printAndWait(
              `${target_name}被扣紧腰身狠狠向上顶撞，压抑不住地扬声喘叫。`,
            );
          }
        } else {
          await era.printAndWait(
            `「光顾着后面干嘛，胸口也顺便摸两把啊${heart(1)}……对，就是这样${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}的胸口被从背后一把扣住，阴茎同时挤进紧窄的后穴抽动起来。`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.print('');
            await era.printAndWait(
              `「哈啊${heart(1)}，后头受不住了……要被你顶去了${heart(1)}！」`,
            );
            await era.printAndWait(
              `${target_name}一边主动摆腰，一边朝${player_name}放出痛快的喘喊。`,
            );
          }
        }
        // CFLAG:330  = 6（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.背面座位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「虽然还是有点发胀……算了，既然你喜欢，就随你吧${heart(1)}。」`,
        );
        await era.printAndWait(
          `${target_name}的后穴被从后方贯穿，唇边漏出一声轻颤的低呼。`,
        );
        // CFLAG:330  = 5（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) >= 2 &&
        (era.get(`mark:${target}:3`) || 0) === 3 &&
        (era.get(`talent:${target}:85`) || 0) === 0 &&
        (era.get(`talent:${target}:76`) || 0) === 0 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.背面座位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「连胸口都不放过吗……手拿开，变态狂！」`,
          );
          await era.printAndWait(
            `${target_name}的胸口被肆意揉搓，${player_name}对后穴的抽插也丝毫未停。`,
          );
        } else {
          await era.printAndWait(
            `「给我适可而止，混蛋！顶这么深你想干嘛！」`,
          );
          await era.printAndWait(
            `${target_name}被从背后牢牢锁住，只能硬扛着${player_name}对后穴的侵犯。`,
          );
        }
        // CFLAG:330  = 4（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 4;
      } else if (
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.背面座位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「后头……唔，怎么越来越烫了……慢点！」`,
        );
        await era.printAndWait(
          `${player_name}无视${target_name}的喘呼，继续稳稳抽插着后穴。`,
        );
        // CFLAG:330  = 3（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 3;
      } else if (kojo.背面座位肛交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「滚开，别碰我！强迫女人做这种事，真够下作的！」`);
        await era.printAndWait(
          `${target_name}的胸口被从背后钳住，后穴的胀痛逼得她眼眶泛红。`,
        );
        // CFLAG:330  = 2（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 30) {
    const _rod_30 = player_rod_mode();
    if (_rod_30 !== 'penis') {
      return await speak_rod_branch_K6(30, _rod_30, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.手淫 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `「让我用手伺候这根？呵，换作别人找${sc()}干这活可得付高价，魔王大人的话就算你免单吧${heart(1)}。」`,
        );
        await era.printAndWait(
          `${target_name}眼珠一转，不知在打什么算盘，手上却利落地套弄起${player_name}的阴茎。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(
          `「魔王大人这根分量真够足的${heart(1)}……光用手摸，${scf()}、${sc()}都有点手痒了${heart(1)}。」`,
        );
        await era.printAndWait(
          `${target_name}眼睛发亮地盯着${player_name}的肉棒，五指收拢开始上下摩擦。`,
        );
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(`「行吧，知道了……魔族是不是一天离了这种事都不行？」`);
        await era.printAndWait(`${target_name}嘴角挂着几分调侃，手下倒还算老实地摩挲起阴茎。`);
      } else {
        await era.printAndWait(
          `「居然拿${scf()}、${sc()}的手干这种下流活……变态，早晚剁了你的爪子！」`,
        );
        await era.printAndWait(`${target_name}嘴上骂得毫不客气，手指却不得不僵硬地上下搓动。`);
      }
      // CFLAG:TARGET:331  = 1（变量语义：CFLAG 族，TARGET:331）
      kojo.手淫 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.手淫 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「${sc()}亲自给魔王大人用手伺候，够给面子了吧${heart(1)}？怎么，光用手还喂不饱你？」`,
          );
          await era.printAndWait(
            `${target_name}呼吸渐重，手腕丝毫不停，熟练地加快了套弄。`,
          );
        } else {
          await era.printAndWait(
            `「换了外人可买不起这手艺……魔王大人的话，尽管拿去用就是了${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}舔了舔嘴唇，掌心贴紧阴茎熟练地撸动起来。`,
          );
        }
        // CFLAG:331  = 7（变量语义：CFLAG 族，331）
        kojo.手淫 = 7;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.手淫 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「这么大一根握在手里……哈啊，${sc()}倒是挺想看看你射满一脸的样子${heart(1)}。」`,
        );
        await era.printAndWait(
          `${target_name}一边暗自盘算着什么，手上丝毫不停地揉搓着${player_name}的阴茎。`,
        );
        // CFLAG:331  = 6（变量语义：CFLAG 族，331）
        kojo.手淫 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.手淫 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「握着这根倒还挺顺手的……呵，这就渗出汁水来了？真不经逗${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}眼底闪过得意，手上的侍奉愈发卖力。`,
          );
        } else {
          await era.printAndWait(
            `「这么精神的大东西，${sc()}当然得替你好好伺候到位了${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}唇角含笑，指腹精准地沿着冠沟反复套弄。`,
          );
        }
        // CFLAG:331  = 5（变量语义：CFLAG 族，331）
        kojo.手淫 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.手淫 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「真烫啊……握久了手心都要发红了，你这家伙火气可真旺${heart(1)}。」`,
        );
        await era.printAndWait(
          `${target_name}饶有兴致地盯着${player_name}的肉棒，手掌稳稳上下摩擦。`,
        );
        // CFLAG:331  = 4（变量语义：CFLAG 族，331）
        kojo.手淫 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.手淫 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「男人还真容易在这种小花招上缴械啊。」`);
        await era.printAndWait(`${target_name}嘴角翘着几分了然的笑，手上不紧不慢地摩挲着阴茎。`);
        // CFLAG:331  = 3（变量语义：CFLAG 族，331）
        kojo.手淫 = 3;
      } else if (kojo.手淫 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「就爱这种低级玩意……果然是没救的色鬼！」`,
        );
        await era.printAndWait(
          `嘴上冷嘲热讽个不停，${target_name}的手还是被迫笨拙地上下搓动着。`,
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
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `${maybe_opener('shoulder', target, 0.15)}「啧，你这根的分量还真够吓人的……不过我可不会退缩${heart(1)}。」`,
        );
        await era.printAndWait(
          `${target_name}张嘴含住阴茎大力吮吸，眼底带着几分炫耀般的快意。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(
          `「唔……把魔王大人这根含在嘴里当糖吃，倒真不算吃亏${heart(1)}。」`,
        );
        await era.printAndWait(
          `${target_name}毫不犹豫地俯下身，贴着${player_name}的阴茎细细舔舐起来。`,
        );
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(
          `「喂，男人的东西怎么长这么大……嘴都要撑酸了，你先别乱动！」`,
        );
        await era.printAndWait(
          `${target_name}眼里闪过几分意外，试探着用舌尖拨弄起阴茎。`,
        );
      } else if (has_body_gap(target, 31)) {
        await era.printAndWait(
          `「身子被你摆弄软了还不算完，这回竟想让我张嘴哄你？少得意忘形，我可没那么好打发！」`,
        );
        await era.printAndWait(
          `${target_name}嘴上照旧刻薄，盯着近在咫尺的滚烫却明显顿住，惯于占尽上风的她头一回在口交前露了窘色。`,
        );
      } else {
        await era.printAndWait(
          `「混蛋，谁要含这种东西……放开我的头！」`,
        );
        await era.printAndWait(
          `${target_name}满脸嫌恶，却拗不过力气，只能皱着眉用舌头舔舐${player_name}的阴茎。`,
        );
      }
      // CFLAG:TARGET:332  = 1（变量语义：CFLAG 族，TARGET:332）
      kojo.口交_奴 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.口交_奴 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「你这根不管看几次都够惊人的……怎么，等着我给你舔干净呢${heart(1)}？」`,
          );
          await era.printAndWait(
            `${target_name}主动凑上前贪婪吞吐的模样，与往日精明冷傲的架势判若两人。`,
          );
          await era.printAndWait(
            `「唔……咕啾……光靠嘴可别想打发我，等会儿可得连本带利还回来${heart(1)}。」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「${sc()}都帮你吃下这么多回了……怎么${sc()}还是越舔越上瘾呢${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}一边含糊地挑逗着，一边卖力吸吮着${player_name}的阴茎。`,
          );
          await era.printAndWait(
            `湿滑的舌头紧紧卷住阴茎，她的吞吐越来越快。`,
          );
        } else {
          await era.printAndWait(
            `「一大半都吞进去了${heart(1)}……看清楚没，我这手艺值几个钱${heart(1)}？」`,
          );
          await era.printAndWait(
            `嘴上还在讨价还价，${target_name}的唇舌却丝毫没有放开${player_name}阴茎的意思。`,
          );
          await era.printAndWait(
            `「唔……还不够硬呢，再多给我点反应啊${heart(1)}。」`,
          );
        }
        // CFLAG:332  = 6（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.口交_奴 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「唔……别按那么深，差点呛到了……不过，别停${heart(1)}。」`,
          );
          await era.printAndWait(`${target_name}喘得有些急，仍卖力地用口腔侍奉着阴茎。`);
          await era.printAndWait(
            `「${sc()}才不是天生爱舔这个${heart(1)}……也就是看在魔王大人的份上才破例${heart(1)}。」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「唔……嘴里全是你的味道，${scf()}、${sc()}怕是早被你养刁了${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}凑近嗅了嗅下体的气味，嘴角一勾，伸舌从根部向上舔去。`,
          );
          await era.printAndWait(
            `「这股雄性味儿倒挺勾人${heart(1)}……呵，看来你状态不错${heart(1)}。」`,
          );
        } else {
          await era.printAndWait(
            `「记住，${sc()}只有对着魔王大人这根才会肯张嘴${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}抬眼睨着你，含住眼前雄伟的肉棒卖力吮吸起来。`,
          );
          await era.printAndWait(`「喂，舒服就出个声……别光顾着享受啊${heart(1)}。」`);
        }
        // CFLAG:332  = 5（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) >= 2 &&
        (era.get(`mark:${target}:3`) || 0) === 3 &&
        (era.get(`talent:${target}:85`) || 0) === 0 &&
        (era.get(`talent:${target}:76`) || 0) === 0 &&
        (kojo.口交_奴 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……别给我抓到空子，否则我真敢把这玩意咬断……咳！」`,
        );
        await era.printAndWait(
          `${player_name}直接将阴茎顶进${target_name}喉口让她说不出狠话，随即命令她继续吮吸。`,
        );
        // CFLAG:332  = 4（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.口交_奴 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「能伺候到这种货色，算${sc()}没白干活吧……唔，真够硬的。」`,
        );
        await era.printAndWait(`${target_name}半眯着眼，识趣地用舌头缠着阴茎来回舔弄。`);
        // CFLAG:332  = 3（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 3;
      } else if (kojo.口交_奴 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「怎么硬得跟铁块似的……唔，下巴都要酸了！」`);
        await era.printAndWait(
          `${target_name}眼眶泛红，冷着脸勉强用舌尖应付${player_name}的阴茎。`,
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
      return await speak_rod_branch_K6(32, _rod_32, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.乳交 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `${maybe_opener('gaze', target, 0.15)}「瞧瞧，${sc()}胸口上全是你留下的印子，这账怎么算${heart(1)}？」`,
        );
        if (
          era.get(`talent:${target}:110`) ||
          0 ||
          era.get(`talent:${target}:114`) ||
          0 ||
          era.get(`talent:${target}:119`) ||
          0
        ) {
          await era.printAndWait(`「怎么样，${sc()}胸口这点本钱夹着还算顺手吧？」`);
          await era.printAndWait(
            `${target_name}得意地扬起嘴角，捧起双乳继续上下挤压。`,
          );
        }
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「用胸口夹着摩擦，倒比我想的舒服多了。」`);
        if (
          era.get(`talent:${target}:110`) ||
          0 ||
          era.get(`talent:${target}:114`) ||
          0 ||
          era.get(`talent:${target}:119`) ||
          0
        ) {
          await era.printAndWait(`${target_name}嘴角挂着几分笃定的笑，熟练地继续着乳交。`);
          await era.printAndWait(
            `「行吧，这对胸脯以后就归魔王大人独享了，你可得珍惜点${heart(1)}。」`,
          );
        }
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(
          `「让我用胸口干这种活……啧，怎么越蹭越烫了。」`,
        );
        if (
          era.get(`talent:${target}:110`) ||
          0 ||
          era.get(`talent:${target}:114`) ||
          0 ||
          era.get(`talent:${target}:119`) ||
          0
        ) {
          await era.printAndWait(
            `「拿${scf()}、${sc()}最得意的地方当垫子使……你倒真会占便宜！」`,
          );
          await era.printAndWait(
            `${target_name}的胸口依旧被${player_name}的阴茎夹在中间反复顶蹭。`,
          );
        }
      } else {
        await era.printAndWait(
          `「嘁……逼${sc()}干这种丢人现眼的活，这笔仇我记下了！」`,
        );
      }
      // CFLAG:TARGET:333  = 1（变量语义：CFLAG 族，TARGET:333）
      kojo.乳交 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.口交_奴 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「让${sc()}亲自用胸口伺候，全天下也就你独一份了${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}呼吸急促，双手拢紧胸口，卖力地上下夹弄着。`,
          );
          if (
            era.get(`talent:${target}:110`) ||
            0 ||
            era.get(`talent:${target}:114`) ||
            0 ||
            era.get(`talent:${target}:119`) ||
            0
          ) {
            await era.printAndWait(
              `「能派上这种用场倒也不亏${heart(1)}……来，把整根都埋进${sc()}胸口里吧${heart(1)}。」`,
            );
            await era.printAndWait(
              `话音未落，${player_name}昂扬的阴茎便已深深埋进${target_name}并拢的乳沟中。`,
            );
          }
        } else {
          await era.printAndWait(
            `「呵，越蹭越热……看来你比我还着急嘛${heart(1)}。」`,
          );
          await era.printAndWait(`${target_name}轻笑一声，加快了双乳挤压的速度。`);
          if (
            era.get(`talent:${target}:110`) ||
            0 ||
            era.get(`talent:${target}:114`) ||
            0 ||
            era.get(`talent:${target}:119`) ||
            0
          ) {
            await era.printAndWait(
              `「用胸口夹着摩擦，居然比预想的还要带劲${heart(1)}。」`,
            );
            await era.printAndWait(
              `${target_name}的胸口在${player_name}阴茎前后顶刺下不住晃动，泛起大片红晕。`,
            );
          }
        }
        // CFLAG:333  = 6（变量语义：CFLAG 族，333）
        kojo.乳交 = 6;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.口交_奴 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「${sc()}这胸口早被你磨出印子了，干脆多留点记号好了${heart(1)}。」`,
        );
        await era.printAndWait(
          `${target_name}嗅着近在咫尺的雄性气味，呼吸愈发急促。`,
        );
        if (
          era.get(`talent:${target}:110`) ||
          0 ||
          era.get(`talent:${target}:114`) ||
          0 ||
          era.get(`talent:${target}:119`) ||
          0
        ) {
          await era.printAndWait(
            `「${sc()}这点本钱伺候得你还满意吗？呵，看你表情就知道了${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}扬着下巴笑得得意，双乳稳稳包住阴茎上下套弄。`,
          );
        }
        // CFLAG:333  = 5（变量语义：CFLAG 族，333）
        kojo.乳交 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.乳交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「说到底，${sc()}这对胸脯也就是留着给魔王大人享用的。」`,
          );
          await era.printAndWait(
            `${target_name}眼波流转，神情自得地继续用胸口侍奉。`,
          );
          if (
            era.get(`talent:${target}:110`) ||
            0 ||
            era.get(`talent:${target}:114`) ||
            0 ||
            era.get(`talent:${target}:119`) ||
            0
          ) {
            await era.printAndWait(
              `「长这么足的分量，不拿来夹你的东西岂不是浪费了${heart(1)}？」`,
            );
            await era.printAndWait(
              `${target_name}双手往中间一合，把${player_name}的阴茎严严实实裹进胸口。`,
            );
          }
        } else {
          await era.printAndWait(
            `「越来越烫了${heart(1)}……被你这么蹭着，${sc()}自己都有点上头了。」`,
          );
          await era.printAndWait(
            `在${target_name}胸口肆意进出的${player_name}阴茎，眼看就要压不住射意。`,
          );
          if (
            era.get(`talent:${target}:110`) ||
            0 ||
            era.get(`talent:${target}:114`) ||
            0 ||
            era.get(`talent:${target}:119`) ||
            0
          ) {
            await era.printAndWait(
              `见你眼神发直，${target_name}笑得愈发得意，继续加紧了乳交。`,
            );
            await era.printAndWait(
              `「别光顾着顶，${sc()}胸口都被你蹭得发痒了${heart(1)}。」`,
            );
          }
        }
        // CFLAG:333  = 4（变量语义：CFLAG 族，333）
        kojo.乳交 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.乳交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「这样夹着总行了吧……啧，贴在皮肤上真烫。」`);
        await era.printAndWait(
          `${target_name}认命般合拢双乳，稳稳夹住了${player_name}的阴茎。`,
        );
        if (
          era.get(`talent:${target}:110`) ||
          0 ||
          era.get(`talent:${target}:114`) ||
          0 ||
          era.get(`talent:${target}:119`) ||
          0
        ) {
          await era.printAndWait(`「${sc()}这点本钱，伺候起来还算顺手吧？」`);
          await era.printAndWait(`${target_name}双手托着胸口，卖力地上下摩擦侍奉着。`);
        }
        // CFLAG:333  = 3（变量语义：CFLAG 族，333）
        kojo.乳交 = 3;
      } else if (kojo.乳交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「喂，别在我胸口胡乱乱蹭！放规矩点！」`);
        await era.printAndWait(
          `${target_name}皱紧眉头，被胸口粗暴的顶蹭折腾得满脸不甘。`,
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
      return await speak_rod_branch_K6(33, _rod_33, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.股间性交 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `「隔着腿根都烫得要命……光在外面蹭有什么意思，干脆插进来啊${heart(1)}。」`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(
          `「唔……贴着腿心磨来磨去，痒得要命${heart(1)}……你存心吊我胃口吧${heart(1)}。」`,
        );
      } else {
        await era.printAndWait(`「夹着这种东西来回蹭……简直比挨一刀还让人窝火，快结束吧！」`);
      }
      // CFLAG:TARGET:334  = 1（变量语义：CFLAG 族，TARGET:334）
      kojo.股间性交 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`talent:${target}:0`) || 0) === 1 &&
        (kojo.股间性交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「就只在腿间蹭两下？魔王大人真够克制的……其实我倒更想让你直接顶进去呢${heart(1)}。」`,
        );
        await era.printAndWait(
          `${target_name}眼角湿润，感受着腿间传来的滚烫，仍乖乖维持着处女的股间侍奉。`,
        );
        // CFLAG:334  = 6（变量语义：CFLAG 族，334）
        kojo.股间性交 = 6;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.股间性交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「烫得腿根都发软了……光蹭外面可不够，直接插进来多痛快${heart(1)}。」`,
        );
        await era.printAndWait(
          `脸上挂着挑衅的笑，${target_name}干脆夹紧双腿享受起股间摩擦。`,
        );
        // CFLAG:334  = 5（变量语义：CFLAG 族，334）
        kojo.股间性交 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`talent:${target}:0`) || 0) === 1 &&
        (kojo.股间性交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「非要搞这种不上不下的花样……行吧，${sc()}陪你就是了，只要你抱着我别松手！」`,
        );
        await era.printAndWait(
          `${target_name}眼眶微红，嘴上埋怨着，腿根却老老实实夹紧了继续摩擦。`,
        );
        // CFLAG:334  = 4（变量语义：CFLAG 族，334）
        kojo.股间性交 = 4;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.股间性交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「贴着这里磨得发麻${heart(1)}……呵，魔王大人还挺会挑逗人的${heart(1)}。」`,
        );
        await era.printAndWait(
          `${target_name}双颊泛红，显然很受用与${player_name}这番亲昵的股间摩擦。`,
        );
        // CFLAG:334  = 3（变量语义：CFLAG 族，334）
        kojo.股间性交 = 3;
      } else if (kojo.股间性交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「哼，下作的虫子，隔着腿根蹭两下就满足了？少打${sc()}里面的主意。」`,
        );
        await era.printAndWait(`${target_name}脸颊涨红，冷着眼被迫继续着股间摩擦。`);
        // CFLAG:334  = 2（变量语义：CFLAG 族，334）
        kojo.股间性交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 34) {
    if (kojo.骑乘位 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:0`) || 0) === 1) {
        if ((era.get(`talent:${target}:76`) || 0) === 1) {
          if ((era.get(`talent:${target}:314`) || 0) === 9) {
            await era.printAndWait(
              `「呵，魔王大人这么大一根，干脆就由${sc()}亲手把处女之身坐破好了${heart(1)}。」`,
            );
            await era.printAndWait(
              `${target_name}顾不上破处的痛意，干脆自己沉下腰，仔细品尝起${player_name}阴茎的滋味。`,
            );
            await era.printAndWait(
              `「${sc()}还真有点上瘾了……魔王大人这根确实够本钱${heart(1)}。」`,
            );
            await era.printAndWait(
              `${target_name}低声呢喃着，跨坐在${player_name}身上为了追逐快感而激烈摇腰。`,
            );
          } else {
            await era.printAndWait(
              `「整根都吞到底了……魔王大人的东西还真不客气${heart(1)}。」`,
            );
            await era.printAndWait(
              `${target_name}肩头因快意轻颤，直接抛开破处之痛，把阴茎往最深处吞。`,
            );
            await era.printAndWait(
              `「这下${sc()}彻底成了魔王大人的人了${heart(1)}……别光躺着，再狠一点顶上来${heart(1)}！」`,
            );
            await era.printAndWait(
              `${target_name}扬声催促着，被${player_name}一把扣紧腰身，更加猛烈地顶弄起刚破开的深处。`,
            );
          }
        } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
          if ((era.get(`talent:${target}:314`) || 0) === 9) {
            await era.printAndWait(
              `「唔……${sc()}这回可是真豁出去了${heart(1)}。」`,
            );
            await era.printAndWait(
              `${target_name}被破瓜的痛楚激得背上双翼猛地一绷，急促地喘着气。`,
            );
            await era.printAndWait(
              `「慢点，有点痛……不过能自己掌控魔王大人这根，倒也挺划算的。」`,
            );
            await era.printAndWait(
              `${target_name}带着点讨巧劲按住${player_name}的胸口，坚持由${target_name}自己来掌握起落的深浅。`,
            );
          } else {
            await era.printAndWait(
              `「${scf()}、${sc()}里面被塞得严严实实……哈啊，真够胀的${heart(1)}。」`,
            );
            await era.printAndWait(
              `${target_name}紧致的处女穴被${player_name}连连顶探深处，呼吸越来越急。`,
            );
            await era.printAndWait(
              `「拿走${sc()}的第一次，滋味如何？别光顾着享受，倒是给句准话啊！」`,
            );
            await era.printAndWait(
              `${player_name}顺势向上顶起腰身，毫不客气地品尝着${target_name}初经人事的小穴。`,
            );
          }
        } else {
          await era.printAndWait(
            `${target_name}生涩紧窄的处女穴将${player_name}的阴茎死死箍住。`,
          );
          await era.printAndWait(
            `「混蛋……我的第一次居然要自己坐上去……${sc()}绝不饶你！」`,
          );
          await era.printAndWait(
            `${player_name}直接向上一挺腰，毫不留情地享用起紧致的处女穴。`,
          );
        }
      } else {
        if ((era.get(`talent:${target}:76`) || 0) === 1) {
          await era.printAndWait(
            `「对，就这么顶！别偷懒，再狠狠干${scf()}、${sc()}啊${heart(1)}！」`,
          );
          await era.printAndWait(
            `${player_name}死死扣住${target_name}的腰，由下而上狠狠摩擦着紧致的内壁。`,
          );
          await era.printAndWait(
            `「就是这股劲${heart(1)}……够带感，魔王大人别停${heart(1)}！」`,
          );
        } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
          await era.printAndWait(`「${sc()}里面被塞得满满当当，这下你满意了吧？」`);
          await era.printAndWait(
            `${target_name}主动晃动腰臀，自己找准最舒服的角度享受着${player_name}的阴茎。`,
          );
          await era.printAndWait(
            `「魔王大人躺着就行，${sc()}自己动起来更合算${heart(1)}。」`,
          );
        } else if (has_body_gap(target, 34)) {
          await era.printAndWait(
            `「别处被你挑得腿软，还要我自己跨上来往下坐？你倒会占便宜，别指望我顺着你摆腰！」`,
          );
          await era.printAndWait(
            `${target_name}冷着脸撑住你的肩头想稳住架势，真要自己沉腰迎上这头一回时，眼底却漏出藏不住的慌张。`,
          );
        } else {
          await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「要我自己动？呵，你倒真敢开这个口……唔！」`);
          await era.printAndWait(
            `${target_name}对跨坐在你身上满心不甘，只是敷衍地撑着身子，死活不肯配合摆腰。`,
          );
          await era.printAndWait(
            `「喂，住手！谁准你从下面往上顶的，快停下来！」`,
          );
        }
      }
      // CFLAG:TARGET:335  = 1（变量语义：CFLAG 族，TARGET:335）
      kojo.骑乘位 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.骑乘位 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.printAndWait(
            `「别装死，从下面使劲往上顶！把${scf()}、${sc()}顶穿啊${heart(1)}！」`,
          );
          await era.printAndWait(
            `${player_name}牢牢按住${target_name}的腰，狠狠向上顶入，剧烈摩擦着湿热的内壁。`,
          );
          await era.printAndWait(
            `「对，就是那里${heart(1)}……魔王大人真够狠的${heart(1)}！」`,
          );
        } else if (rand_n(3) === 0) {
          await era.printAndWait(
            `「这点动静可不够看，再粗暴点折腾${sc()}吧${heart(1)}！」`,
          );
          await era.printAndWait(
            `${player_name}兴致大起，扣紧${target_name}的腰身在湿滑的穴道里猛烈冲撞。`,
          );
          await era.printAndWait(
            `「魔王大人这根真是越顶越上头，世上哪还有比这更凶的货色！」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「躺好别乱动，${sc()}自己来更痛快……哈啊，怎么样，${sc()}这套腰活儿值几个钱？」`,
          );
          await era.printAndWait(
            `${target_name}放肆地摇动腰臀，将阴茎整根吞到最深处。`,
          );
          await era.printAndWait(
            `「魔王大人只管躺着验收成果就行${heart(1)}……啧，怎么越动越舒服${heart(1)}！」`,
          );
        } else {
          await era.printAndWait(
            `「别抢着动，深浅归${sc()}管……哼，${sc()}这腰技，你可别太快缴械啊！」`,
          );
          await era.printAndWait(
            `${target_name}熟练地上下起伏，把阴茎一寸不落吞进深处反复套弄。`,
          );
          await era.printAndWait(
            `「顶得真深……魔王大人这么凶的冲撞${heart(1)}，把里面塞得太满太爽了${heart(1)}！」`,
          );
        }
        // CFLAG:335  = 7（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 7;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.骑乘位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.printAndWait(
            `「${sc()}下面全被你填满了……瞧见没，一根不剩全吃进去了，还不夸我两句？」`,
          );
          await era.printAndWait(
            `${target_name}主动摆起腰，眼里带着得意，细细品味着${player_name}阴茎的充实感。`,
          );
          await era.printAndWait(
            `「你别乱动，由${sc()}来掌控深浅才最合算${heart(1)}。」`,
          );
        } else if (rand_n(3) === 0) {
          await era.printAndWait(`「唔……别偷着往上顶，差点让我失了分寸！」`);
          await era.printAndWait(
            `${player_name}突然向上一顶，逼得${target_name}漏出一声短促低吟，呼吸立刻乱了。`,
          );
          await era.printAndWait(
            `「行吧，既然你这么心急，${sc()}就再卖力伺候你一回${heart(1)}。」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「慢着，你顶太重了……这局明明该由我主控的！」`);
          await era.printAndWait(
            `${player_name}接连向上的顶撞让${target_name}压不住喘息，肩头跟着轻颤起来。`,
          );
          await era.printAndWait(
            `「${scf()}、${sc()}撑不住了……要被你顶上去了，别停${heart(1)}，直接来吧${heart(1)}！」`,
          );
        } else {
          await era.printAndWait(
            `「能让魔王大人这根专程伺候，${sc()}也算没白跟一场${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}稳稳跨坐在${player_name}身上，熟练地扭动腰臀。`,
          );
          await era.printAndWait(
            `「${sc()}快到顶了……魔王大人先别乱动，让我自己把这口爽完${heart(1)}！」`,
          );
        }
        // CFLAG:335  = 6（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 6;
      } else if (
        (era.get(`mark:${target}:2`) || 0) >= 2 &&
        (era.get(`mark:${target}:3`) || 0) === 3 &&
        (era.get(`abl:${target}:2`) || 0) >= 3 &&
        (era.get(`talent:${target}:85`) || 0) === 0 &&
        (era.get(`talent:${target}:76`) || 0) === 0 &&
        (kojo.骑乘位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「你不怕我趁机掐断你的脖子吗……唔！混蛋，谁准你从下面往上顶的！」`,
          );
          await era.printAndWait(
            `${target_name}嘴上放着狠话，小穴却被${player_name}顶得快感连连。`,
          );
          await era.printAndWait(
            `顺着快感软化下来的内壁紧紧裹住${player_name}的阴茎，${target_name}的小穴送出令人愉悦的紧致包裹。`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「住手，你这渣滓……别趁我分神就往里撞！」`,
          );
          await era.printAndWait(
            `嘴上再怎么硬气，${target_name}久经调教的小穴还是只顾着讨好深入的阴茎。`,
          );
          await era.printAndWait(
            `「别顶了……${scf()}、${sc()}才不会在这种事上认输……唔！」`,
          );
          await era.printAndWait(
            `因不甘而眼眶发红的${target_name}，紧窄的小穴仍被${player_name}一次次顶到深处。`,
          );
        } else {
          await era.printAndWait(
            `${target_name}的私处早已被狠狠贯穿，再怎么咬牙硬撑，也拦不住快感在体内层层翻涌。`,
          );
          await era.printAndWait(
            `「总有一天我一定会亲手宰了你……停下，别再顶那里了！」`,
          );
          await era.printAndWait(
            `下身诚实配合着的${target_name}虽满眼敌意，唇边却还是漏出了压不住的快感喘息。`,
          );
        }
        // CFLAG:335  = 5（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (era.get(`abl:${target}:2`) || 0) >= 3 &&
        (kojo.骑乘位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「别笑……${sc()}只是懒得再跟你硬耗而已……唔！」`,
          );
          await era.printAndWait(
            `${target_name}的小穴被${player_name}一挺到底，整个人猛地一颤。`,
          );
          await era.printAndWait(
            `主动摆起腰的${target_name}神情彻底松懈下来，顺从地承受着${player_name}的抽插。`,
          );
        } else {
          await era.printAndWait(`「顶进最深处了……喂，稍微收点劲！」`);
          await era.printAndWait(
            `想往后退的${target_name}被${player_name}一把扣死腰身，毫不留情地迎上接连顶撞。`,
          );
          await era.printAndWait(
            `${target_name}久经调教的小穴柔软地包裹着${player_name}的阴茎，紧致得让人痛快。`,
          );
        }
        // CFLAG:335  = 4（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.骑乘位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「这么折腾我，总算填满你那点低级趣味了吧？唔……」`,
        );
        await era.printAndWait(
          `${target_name}认清局势后老老实实摆起腰，反倒让${player_name}愈发惬意。`,
        );
        // CFLAG:335  = 3（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 3;
      } else if (kojo.骑乘位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「反正让你赶紧射完我就解脱了……喂！把按在我腰上的爪子拿开！」`,
        );
        await era.printAndWait(
          `${target_name}本想敷衍着应付两下，却被${player_name}扣住腰强行按着上下套弄起来。`,
        );
        // CFLAG:335  = 2（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 35) {
    if (kojo.全身擦洗 === 0 && allow_legacy_resist_first(target)) {
      if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(`「热水一熏，倒真有点上头了。」`);
        await era.printAndWait(
          `头一回做全身擦洗，${target_name}的手贴在${player_name}身上，动作还有些生疏。`,
        );
      } else {
        await era.printAndWait(
          `「干嘛非要${sc()}亲自上手搓澡……啧，手滑了，别动！」`,
        );
        await era.printAndWait(
          `头一回做全身擦洗，${target_name}的手贴在${player_name}身上，动作还有些僵硬。`,
        );
      }
      // CFLAG:TARGET:336  = 1（变量语义：CFLAG 族，TARGET:336）
      kojo.全身擦洗 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.全身擦洗 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「${sc()}亲手替你擦洗够舒服吧？不过现在可不准射，好戏还在后头呢${heart(1)}。」`,
        );
        await era.printAndWait(
          `${target_name}嘴角挂着促狭的笑，顺手贴着${player_name}浸在水里的下身来回摩挲。`,
        );
        await era.printAndWait(
          `「贴着泡沫这么蹭，连${sc()}自己都觉得挺带劲${heart(1)}。」`,
        );
        // CFLAG:336  = 6（变量语义：CFLAG 族，336）
        kojo.全身擦洗 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.全身擦洗 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「${sc()}浑身上下早被你看个精光了……瞧好吧，哪一寸我都能替你伺候到位${heart(1)}。」`,
        );
        await era.printAndWait(
          `${target_name}借着泡沫在${player_name}身上灵巧滑过，仔仔细细地擦洗着每一处。`,
        );
        await era.printAndWait(
          `她顺势轻轻捧起${player_name}的脚，低下头将脚趾尖含进了嘴里。`,
        );
        // CFLAG:336  = 5（变量语义：CFLAG 族，336）
        kojo.全身擦洗 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) >= 2 &&
        (era.get(`mark:${target}:3`) || 0) === 3 &&
        (era.get(`talent:${target}:85`) || 0) === 0 &&
        (era.get(`talent:${target}:76`) || 0) === 0 &&
        (kojo.全身擦洗 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「${sc()}才不乐意在你这种家伙面前卖弄身子……手放老实点，别乱摸！」`,
        );
        await era.printAndWait(
          `${player_name}不紧不慢地按着${target_name}，干脆把她的身体当成毛巾一般来回摩挲。`,
        );
        // CFLAG:336  = 4（变量语义：CFLAG 族，336）
        kojo.全身擦洗 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.全身擦洗 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「难得有空泡个澡，还得顺带伺候你……算了，省得挨折腾。」`,
        );
        await era.printAndWait(
          `嘴上虽在嘀咕，${target_name}还是抹上肥皂，发出低低的喘息仔细替你擦洗起来。`,
        );
        // CFLAG:336  = 3（变量语义：CFLAG 族，336）
        kojo.全身擦洗 = 3;
      } else if (kojo.全身擦洗 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「真是奇耻大辱……${sc()}绝不给你当搓澡工，爪子拿开！」`,
        );
        await era.printAndWait(
          `${target_name}气得眼眶泛红，却只能咬着牙用自己的身体贴着${player_name}擦拭。`,
        );
        // CFLAG:336  = 2（变量语义：CFLAG 族，336）
        kojo.全身擦洗 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 36) {
    if (kojo.骑乘位肛交 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        if ((era.get(`abl:${target}:3`) || 0) >= 3) {
          await era.printAndWait(
            `「哈啊，${scf()}、${sc()}后头早就准备好了……随你用就是了${heart(1)}，别客气${heart(1)}！」`,
          );
          await era.printAndWait(
            `${target_name}舔了舔嘴角，主动摆起腰享受后穴传来的快感。`,
          );
        } else {
          await era.printAndWait(
            `「这根真够凶的……后穴都要被撑到极限了${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}缓缓放低腰身，将${player_name}的阴茎整根吞进早已开发的后穴。`,
          );
        }
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        if ((era.get(`abl:${target}:3`) || 0) >= 3) {
          await era.printAndWait(
            `「看清楚了，${sc()}的后穴把魔王大人整根都吃进去了……厉害吧${heart(1)}？」`,
          );
          await era.printAndWait(
            `${target_name}炫耀般分开双腿，上下起伏着细细体会后穴的胀满。`,
          );
        } else {
          await era.printAndWait(
            `「别这么粗暴……慢点，别一口气全塞进后头！」`,
          );
          await era.printAndWait(
            `${player_name}扣紧${target_name}的腰，将阴茎抵在后穴口强行按了进去。`,
          );
        }
      } else {
        if ((era.get(`abl:${target}:3`) || 0) >= 3) {
          await era.printAndWait(
            `「全进去了……唔，先别乱动，让我缓口气！」`,
          );
          await era.printAndWait(
            `${target_name}紧绷的后穴艰难地将${player_name}的阴茎整根吞入，死死绞住。`,
          );
        } else {
          await era.printAndWait(`「居然逼我拿后头自己坐上去……嘁，你这疯子！」`);
          await era.printAndWait(
            `${player_name}扣死${target_name}的腰，将阴茎抵住后穴强行顶了进去。`,
          );
        }
      }
      // CFLAG:TARGET:337  = 1（变量语义：CFLAG 族，TARGET:337）
      kojo.骑乘位肛交 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.骑乘位肛交 <= 7 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「哈啊，${scf()}、${sc()}这回彻底放开了……想怎么折腾后头都随你${heart(1)}！」`,
          );
          await era.printAndWait(
            `${target_name}舔了舔嘴唇，熟练地摆腰追逐起后穴的快感。`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.printAndWait(
              `「不行了，后头快要冲顶了……这样干下去后穴真要被玩坏了${heart(1)}！」`,
            );
          }
        } else {
          await era.printAndWait(
            `${target_name}的后穴紧紧绞着肉棒，带来极强的紧致快感。`,
          );
          await era.printAndWait(
            `「对，就照这个角度顶……${sc()}还想要更狠的撞击${heart(1)}！」`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.printAndWait(
              `「真够硬实的……${sc()}这后穴早就被你调教得没救了${heart(1)}。」`,
            );
          }
        }
        // CFLAG:337  = 8（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 8;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.骑乘位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「好凶的一根……唔，后穴都要被撑得合不拢了${heart(1)}。」`,
        );
        await era.printAndWait(
          `${target_name}慢慢沉下腰身，将${player_name}的阴茎整根吞入后穴。`,
        );
        await era.printAndWait(
          `「一根不剩全吞进去了……你倒挺会享福啊${heart(1)}。」`,
        );
        // CFLAG:337  = 7（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 7;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.骑乘位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「瞧见没，${sc()}的后穴把魔王大人整根都吃进去了……这本事可不是谁都有的${heart(1)}。」`,
          );
          await era.printAndWait(
            `${target_name}得意地分开双腿，上下晃腰感受着后穴被填满的刺激。`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.printAndWait(
              `「怎么样，后穴已经把你这根牢牢『吃』住了哦${heart(1)}。」`,
            );
          }
        } else {
          await era.printAndWait(
            `${maybe_opener('profile', target, 0.15)}「哈啊${heart(1)}……后头被顶得发麻，别光躺着看热闹${heart(1)}！」`,
          );
          await era.printAndWait(
            `${target_name}主动摆腰迎合，眼底满是藏不住的得意与畅快。`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.printAndWait(
              `「后头${heart(1)}烧得发烫，再顶两下我可真要缴械了${heart(1)}！」`,
            );
          }
        }
        // CFLAG:337  = 6（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.骑乘位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「别这么急着往上顶……后头还没完全松开呢，轻点！」`,
        );
        await era.printAndWait(
          `${player_name}扣住${target_name}的腰，将阴茎抵着后穴强行按了进去。`,
        );
        // CFLAG:337  = 5（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) >= 2 &&
        (era.get(`mark:${target}:3`) || 0) === 3 &&
        (era.get(`talent:${target}:85`) || 0) === 0 &&
        (era.get(`talent:${target}:76`) || 0) === 0 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.骑乘位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `${target_name}死咬牙关，满脸屈辱地被迫摇动起腰身。`,
          );
          await era.printAndWait(
            `「拿${sc()}的后穴讨好你这种废物？做梦……唔！」`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.printAndWait(
              `然而${player_name}腰间一顶，便逼得满脸嫌恶的${target_name}漏出甜腻的低吟。`,
            );
            await era.printAndWait(
              `「怎么可能……停手！后头怎么会泛起这种鬼感觉……哈啊，别动！」`,
            );
            await era.printAndWait(
              `跨坐在${player_name}身上的${target_name}明明满眼抗拒，开发透的后穴却诚实地迎合着顶撞。`,
            );
          }
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「${scf()}、${sc()}的身子怎么可能用来取悦你这种人渣……少得意忘形！」`,
          );
          await era.printAndWait(
            `${target_name}的腰却诚实地跟着摆动起来，后穴紧绞着侍奉${player_name}。`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.printAndWait(
              `${target_name}嘴上骂得越凶，腰腿却越发软得撑不住。`,
            );
            await era.printAndWait(
              `「阴沟里的臭虫！拿这种东西折腾${sc()}……我早晚宰了你！」`,
            );
            await era.printAndWait(
              `「混蛋，别顶了！再往后头撞，我真要被你顶去了……停手！」`,
            );
          }
        } else {
          await era.printAndWait(
            `${target_name}久经调教的柔软后穴被${player_name}狠狠顶入，逼出一声压抑的低呼。`,
          );
          await era.printAndWait(
            `「渣滓，给我住手……恶心的家伙，${scf()}、${sc()}才不会……」`,
          );
          if ((era.get(`talent:${target}:77`) || 0) === 1) {
            await era.printAndWait(
              `随着接连抽插，${target_name}嘴边渐渐漏出压不住的喘吟。`,
            );
            await era.printAndWait(
              `「别顶那里……停下，后头怎么变得这么怪！」`,
            );
          }
        }
        // CFLAG:337  = 4（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 4;
      } else if (
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.骑乘位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「行，就照这样继续动……我自己来稳着点。」`,
        );
        await era.printAndWait(
          `${target_name}久经开发的后穴轻松吞入${player_name}的阴茎，从容地晃起腰来。`,
        );
        // CFLAG:337  = 3（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 3;
      } else if (kojo.骑乘位肛交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「让我用后头干这种荒唐事……搞什么鬼，停下！」`,
        );
        await era.printAndWait(
          `${player_name}扣住${target_name}的腰，将阴茎抵在后穴口强行顶了进去。`,
        );
        // CFLAG:337  = 2（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 37) {
    if (kojo.肛门侍奉 === 0 && allow_legacy_resist_first(target)) {
      if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(`「唔……行吧，舔就舔，别按着我的头乱动。」`);
        await era.printAndWait(`${target_name}眼眶泛红，到底还是认命地继续用舌头侍奉起来。`);
      } else {
        await era.printAndWait(
          `「喂，你让我舔哪儿呢……停下，别把屁股往我脸上贴！」`,
        );
        await era.printAndWait(`${target_name}气得眼圈发红，却拗不过力气，只能无奈地继续侍奉。`);
      }
      // CFLAG:TARGET:338  = 1（变量语义：CFLAG 族，TARGET:338）
      kojo.肛门侍奉 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.肛门侍奉 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「魔王大人的后穴，倒也挺干净嘛${heart(1)}。」`);
        await era.printAndWait(
          `${target_name}嘴角挂着张扬又放浪的笑，伸出舌尖沿着后穴褶皱仔细舔舐。`,
        );
        // CFLAG:338  = 5（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.肛门侍奉 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「连魔王大人这种地方都肯交给我伺候，算你识货${heart(1)}。」`);
        await era.print(
          `${target_name}神情自得地细细舔舐着，让${player_name}的后穴渐渐放松下来。`,
        );
        // CFLAG:338  = 4（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) >= 2 &&
        (era.get(`mark:${target}:3`) || 0) === 3 &&
        (era.get(`talent:${target}:85`) || 0) === 0 &&
        (era.get(`talent:${target}:76`) || 0) === 0 &&
        (kojo.肛门侍奉 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「喂！让我舔你这混蛋的后头？门都没有……唔，把屁股挪开！」`,
        );
        await era.printAndWait(`${target_name}气得眼眶发红，冷着脸粗暴地敷衍着侍奉。`);
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.肛门侍奉 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「少得意……这笔账我可记着呢。」`,
        );
        await era.printAndWait(`${target_name}咬着牙咽下屈辱，眼眶微红地继续用舌头侍奉着。`);
        // CFLAG:338  = 3（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 3;
      } else if (kojo.肛门侍奉 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「喂，你疯了吧……居然让我干这种事，快拿开！」`,
        );
        await era.printAndWait(`${target_name}眼眶泛红，冷着脸被迫继续着侍奉。`);
        // CFLAG:338  = 2（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 40) {
    if (kojo.打屁股 === 0 && allow_legacy_resist_first(target)) {
      await era.printAndWait(`「啧，松手！打小孩似的糊弄谁呢……疼死了！」`);
      // CFLAG:TARGET:341  = 1（变量语义：CFLAG 族，TARGET:341）
      kojo.打屁股 = 1;
      return 0;
    } else {
      if (view.chara.特别服装类型 === 11 && view.train.着衣状态 & 64) {
        return 0;
      }

      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.打屁股 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「还不够劲呢，照这儿再狠抽几下，把${sc()}抽清醒点！」`);
        await era.printAndWait(
          `${target_name}嘴上挑衅着，臀肉挨了一巴掌后却主动往掌心凑，腿间早已湿得发滑。`,
        );
        // CFLAG:TARGET:341  = 6（变量语义：CFLAG 族，TARGET:341）
        kojo.打屁股 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.打屁股 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「行了行了，认错行了吧……唔，再打下去可要算你占便宜了！」`);
        await era.printAndWait(
          `${target_name}嘴角还挂着讨饶的假笑，嗓音却在掌风落下时泄了底，越哼越腻。`,
        );
        // CFLAG:TARGET:341  = 5（变量语义：CFLAG 族，TARGET:341）
        kojo.打屁股 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (era.get(`mark:${target}:3`) || 0) === 3 &&
        (era.get(`talent:${target}:85`) || 0) === 0 &&
        (era.get(`talent:${target}:76`) || 0) === 0 &&
        (kojo.打屁股 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「喂，长脑子没有！照着屁股猛拍算什么本事……嘶，混账东西！」`,
        );
        await era.printAndWait(
          `${player_name}把${target_name}按在膝头，一巴掌接一巴掌地落下，把她那股呛人的火气压进闷哼里。`,
        );
        // CFLAG:TARGET:341  = 4（变量语义：CFLAG 族，TARGET:341）
        kojo.打屁股 = 4;
      } else if (
        (era.get(`mark:${target}:0`) || 0) === 3 &&
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.打屁股 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「够了！停手……我认栽行了吧，别再往同一块地方抽了！」`,
        );
        await era.printAndWait(
          `${target_name}咬着牙不再乱蹬，老老实实伏在${player_name}膝上挨打，只剩肩膀跟着掌声发抖。`,
        );
        // CFLAG:TARGET:341  = 3（变量语义：CFLAG 族，TARGET:341）
        kojo.打屁股 = 3;
      } else if (kojo.打屁股 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「拿教训小鬼的招数来伺候我，你也真有出息……唔！」`,
        );
        await era.printAndWait(
          `${player_name}毫不留情地拍在${target_name}臀上，把她嘴里的冷嘲抽成一声短促的痛呼。`,
        );
        // CFLAG:TARGET:341  = 2（变量语义：CFLAG 族，TARGET:341）
        kojo.打屁股 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 41) {
    if (kojo.鞭 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `「既然拎了鞭子，就别光吓唬人，照着${sc()}抽痛快了再说${heart(1)}」`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(
          `「嘴硬欠收拾是吧？那${sc()}认罚，你下手可得对得起这根鞭子${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「住手！动真格用鞭子抽人，你这疯子下手没轻没重啊！」`);
      }
      // CFLAG:TARGET:342  = 1（变量语义：CFLAG 族，TARGET:342）
      kojo.鞭 = 1;
      return 0;
    } else {
      if (view.chara.特别服装类型 === 11 && view.train.着衣状态 & 64) {
        return 0;
      }

      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 5 &&
        (kojo.鞭 <= 9 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊！再来一鞭……对，就照这儿狠抽，让${sc()}长长记性啊！」`,
        );
        await era.printAndWait(
          `${target_name}挨了鞭子非但不躲，反倒扬起下巴冷笑，眼尾红得发亮，喘声里全是亢奋。`,
        );
        await era.printAndWait(
          `鞭梢一次次落在发红的臀肉上，${target_name}的痛呼很快变了味，变成压不住的浪叫。`,
        );
        // CFLAG:TARGET:342  = 10（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 10;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.鞭 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「就这点水准？再狠点抽啊，省得待会儿还说我不够听话！」`,
        );
        await era.printAndWait(
          `${target_name}眼眶发红地回过头，挨出红印的臀部反而晃着迎向鞭梢，像在故意叫板。`,
        );
        // CFLAG:TARGET:342  = 9（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 9;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.鞭 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「抽吧抽吧，把${sc()}当牲口使唤也行……嘶、哈啊！」`,
        );
        await era.printAndWait(
          `鞭影接连落在${target_name}身上，她那声又脆又高的叫喊让${player_name}手下更带劲。`,
        );
        // CFLAG:TARGET:342  = 8（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 8;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 5 &&
        (kojo.鞭 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「我错了行吧！${sc()}就是欠管教，满意了就再给一鞭作数吧！」`,
        );
        await era.printAndWait(
          `${target_name}脸上又疼又笑，双腿绷直了互相磨蹭，偏偏不肯向${player_name}求饶停手。`,
        );
        // CFLAG:TARGET:342  = 7（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 7;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.鞭 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「认罚认罚……嘶，你这记抽得真准，哈啊！」`);
        await era.printAndWait(
          `${target_name}在鞭声里哼得断断续续，${player_name}听着她泄出的媚音，手腕挥得更稳。`,
        );
        // CFLAG:TARGET:342  = 6（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.鞭 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「${scf()}、${sc()}最近可没少听话吧……怎么还动起鞭子了，嘶！」`);
        await era.printAndWait(
          `鞭梢抽在${target_name}背上留下一道红痕，逼出她一声尖锐的痛叫。`,
        );
        // CFLAG:TARGET:342  = 5（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (era.get(`mark:${target}:3`) || 0) === 3 &&
        (era.get(`talent:${target}:85`) || 0) === 0 &&
        (era.get(`talent:${target}:76`) || 0) === 0 &&
        (kojo.打屁股 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「拿鞭子撒气算什么强者，不过是只仗着家伙趁手的蠢货……呃、别往那儿抽！混蛋！」`,
        );
        await era.printAndWait(
          `回应${target_name}这通毒舌的是更密更狠的鞭声，直到她连骂人的气口都接不上。`,
        );
        // CFLAG:TARGET:342  = 4（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 4;
      } else if (
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.鞭 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「下手够黑的啊……嘶，可别以为光靠抽就能……呜！」`,
        );
        await era.printAndWait(
          `${target_name}嘴上硬撑着，挨鞭时漏出的尾音却带着藏不住的颤意与快感。`,
        );
        // CFLAG:TARGET:342  = 3（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 3;
      } else if (kojo.鞭 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「停下！敢拿这玩意儿招呼${sc()}，回头看我怎么……啊呜！」`,
        );
        await era.printAndWait(
          `${target_name}牙缝里挤出的狠话没逃过耳朵，下一鞭立刻紧跟着落了下来。`,
        );
        // CFLAG:TARGET:342  = 2（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 42) {
    if (kojo.针 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `「用针扎人这种脏手段你都使得出来，行啊，扎狠点让${sc()}过过瘾${heart(1)}」`,
        );
        await era.printAndWait(`银针接连刺进${target_name}皮肉，细密的血珠顺着针孔渗了出来。`);
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(
          `「行了，${sc()}哪儿惹你不顺眼直说就是，动针可太狠了点吧！」`,
        );
        await era.printAndWait(`尖锐的针尖数次扎入${target_name}皮肤，点点殷红很快冒了出来。`);
      } else {
        await era.printAndWait(
          `「喂！拿针往${sc()}身上戳，你脑子坏掉了吗？滚远点！」`,
        );
        await era.printAndWait(`冷硬的针尖扎进${target_name}身上，痛得她浑身一僵，血珠顺着皮肤滑落。`);
      }
      // CFLAG:TARGET:343  = 1（变量语义：CFLAG 族，TARGET:343）
      kojo.针 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 5 &&
        (kojo.针 <= 9 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嘶${heart(1)}……哈啊，扎进去了……又疼又麻，直往骨头里钻啊${heart(1)}」`,
        );
        await era.printAndWait(
          `细针接连刺入${target_name}皮肉，她反倒眯起眼喘得发颤，把痛哼叫成了媚声。`,
        );
        // CFLAG:TARGET:343  = 10（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 10;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.针 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「这点深度连痒都算不上，手稳着点，再往里送两分也无所谓。」`,
        );
        await era.printAndWait(
          `${target_name}盯着扎进皮肤的针身，嘴角扯出个疯劲十足的笑，喘息越来越乱。`,
        );
        // CFLAG:TARGET:343  = 9（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 9;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.针 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「越扎越清醒，越疼越想被你狠干一场，${sc()}是不是没救了${heart(1)}」`,
        );
        await era.printAndWait(`银针数次没入${target_name}身上，鲜红的血点映得她眼神愈发发亮。`);
        // CFLAG:TARGET:343  = 8（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 8;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 5 &&
        (kojo.针 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「既然都要罚${sc()}，别光挑无关紧要的地方，胸口还是下头，你挑一处扎吧${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}早已摸透了针刺的滋味，目光直勾勾往更敏感的部位示意，像在赌谁先心软。`,
        );
        // CFLAG:TARGET:343  = 7（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 7;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.针 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「别磨蹭了，照准了往里扎，${heart(1)}让我看看你到底有多狠。」`,
        );
        await era.printAndWait(`${target_name}眼神发直地盯着针尖，语气平静得反常，催着下一针落下。`);
        // CFLAG:TARGET:343  = 6（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.针 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嘶……${sc()}可没偷懒，这几针算我预支给你的账，回头可得补回来！」`,
        );
        await era.printAndWait(`针尖几次刺破${target_name}皮肤，她疼得倒抽凉气，血珠顺着针眼渗出。`);
        // CFLAG:TARGET:343  = 5（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (era.get(`mark:${target}:3`) || 0) === 3 &&
        (era.get(`talent:${target}:85`) || 0) === 0 &&
        (era.get(`talent:${target}:76`) || 0) === 0 &&
        (kojo.针 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「你这心理扭曲的变态！拿针扎女人很威风吗……呃啊！滚开，别碰那儿！」`,
        );
        await era.printAndWait(
          `${player_name}懒得理会${target_name}的咒骂，干脆利落地往她乳尖扎下一针，随即又捻起新的一根。`,
        );
        // CFLAG:TARGET:343  = 4（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 4;
      } else if (
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.针 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「晃来晃去给谁看呢，快把针扎进${sc()}身上，省得吊人胃口！」`,
        );
        await era.printAndWait(`针尖一落下，${target_name}便绷紧肩背发出短促又带颤音的惊叫。`);
        // CFLAG:TARGET:343  = 3（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 3;
      } else if (kojo.针 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「喂！拿那种细针冲着${sc()}来，真当我是任人宰割的肉块吗？住手！」`,
        );
        await era.printAndWait(`银针连刺数下，${target_name}疼得咬紧牙关，几处针口渗出鲜血。`);
        // CFLAG:TARGET:343  = 2（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 43 && era.get(`tequip:${target}:43`)) {
    if (kojo.眼罩 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `「把眼睛蒙上，是打算趁${sc()}看不见干点更下流的勾当吧${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}嘴上讽刺着，却自己抬起下巴配合着系紧眼罩，静静等着下文。`);
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「把眼睛遮起来，看不见你那张得意脸，这笔买卖可不太划算啊。」`);
        await era.printAndWait(`${target_name}撇了撇嘴，嘴上嫌弃，手却没拦着眼罩覆上眼帘。`);
      } else {
        await era.printAndWait(`「啧，蒙眼睛这种老套把戏，接下来是不是要玩什么见不得人的花样！」`);
        await era.printAndWait(
          `${target_name}偏头躲了一下，还是被硬生生套上了眼罩。`,
        );
      }
      // CFLAG:TARGET:344  = 1（变量语义：CFLAG 族，TARGET:344）
      kojo.眼罩 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 5 &&
        (kojo.眼罩 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('gaze', target, 0.15)}「蒙严实点，省得${sc()}看穿你那点心思，放手来折腾吧${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}在黑暗里勾起嘴角，顺从地挺直腰背等待下一波刺激。`);
        // CFLAG:TARGET:344  = 9（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 9;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.眼罩 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「看不见反而省心，反正${sc()}猜得到你接下来往哪儿下手${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}老实仰起脸任由眼罩扣稳，呼吸不自觉放缓了几分。`);
        // CFLAG:TARGET:344  = 8（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 8;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.眼罩 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「行啊，蒙上眼照样知道是你，想怎么对${sc()}下手都随你便${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}不再反抗，安安静静地等着黑暗里的第一下触碰。`);
        // CFLAG:TARGET:344  = 7（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 7;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 5 &&
        (kojo.眼罩 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「视野一黑，耳朵倒灵了不少……你可别趁机偷懒啊${heart(1)}」`);
        await era.printAndWait(`${target_name}舔了舔嘴角，在黑暗里偏过头捕捉动静，满脸都是等着看好戏的神气。`);
        // CFLAG:TARGET:344  = 6（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.眼罩 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「黑灯瞎火的，搞得人心痒痒的……快点动手吧${heart(1)}」`);
        await era.printAndWait(`${target_name}微吐舌尖濡湿唇瓣，歪着头耐心等下一轮摆布。`);
        // CFLAG:TARGET:344  = 5（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.眼罩 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「连你的表情都不让看，这也太抠门了吧。」`);
        await era.printAndWait(`${target_name}不满地嘟囔了一句，还是乖乖任由眼罩绑在脑后。`);
        // CFLAG:TARGET:344  = 4（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 4;
      } else if (
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.眼罩 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「又蒙眼……哼，我看你还能整出什么新鲜花样来。」`);
        await era.printAndWait(
          `${target_name}象征性地往后缩了缩脖子，很快便放弃挣扎戴好了眼罩。`,
        );
        // CFLAG:TARGET:344  = 3（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 3;
      } else if (kojo.眼罩 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「拿开！把眼罩套我头上，是心虚不敢让我盯着你看吗！」`);
        await era.printAndWait(
          `${target_name}冷着脸甩头抗拒，却仍被粗暴地按住系紧了眼罩。`,
        );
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
      (era.get(`talent:${target}:76`) || 0) === 1 &&
      (kojo.眼罩着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「这就摘了？我还以为你打算多玩一会儿呢。」`);
      // CFLAG:380  = 3（变量语义：CFLAG 族，380）
      kojo.眼罩着脱 = 3;
    } else if (
      (era.get(`talent:${target}:85`) || 0) === 1 &&
      (kojo.眼罩着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「啧，光太刺眼了……摘下来也好，总得看看你把我折腾成什么样。」`);
      // CFLAG:380  = 2（变量语义：CFLAG 族，380）
      kojo.眼罩着脱 = 2;
    } else if (kojo.眼罩着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「总算拿开了，闷得要命。」`);
      // CFLAG:380  = 1（变量语义：CFLAG 族，380）
      kojo.眼罩着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 44 && era.get(`tequip:${target}:44`)) {
    if (kojo.绳子 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `「勒得这么死，骨头都要响了……可偏偏底下湿得一塌糊涂呢${heart(1)}」`,
        );
        await era.printAndWait(`粗麻绳紧紧咬进${target_name}皮肤，勒出一道道醒目的红印。`);
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「绑得挺熟练嘛，看来你对怎么拴住人很有一套啊${heart(1)}」`);
        await era.printAndWait(`绳索一圈圈绕紧，在${target_name}身上留下交错的红痕。`);
      } else {
        await era.printAndWait(`「喂，松手！捆牲口呢这么勒，你这手劲真够粗鲁的！」`);
        await era.printAndWait(`任凭${target_name}怒骂，粗绳还是把她手脚捆了个结结实实。`);
      }
      // CFLAG:TARGET:345  = 1（变量语义：CFLAG 族，TARGET:345）
      kojo.绳子 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 5 &&
        (kojo.绳子 <= 9 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊、勒紧点！再收一寸，把${sc()}捆死在绳结里才够痛快${heart(1)}」`,
        );
        await era.printAndWait(`绳索深陷进${target_name}肌理，红痕纵横，她却在紧绷中昂起脖颈发抖。`);
        // CFLAG:TARGET:345  = 10（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 10;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.绳子 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「光是被捆住就差点去了……真丢人，可这滋味实在太冲头了${heart(1)}」`,
        );
        await era.printAndWait(`麻绳牢牢锁住${target_name}的关节，皮肤被勒得发红，她眼底却全是迷醉。`);
        // CFLAG:TARGET:345  = 9（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 9;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.绳子 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「绳子咬进肉里又痛又紧，偏偏底下越夹越湿，真邪门啊${heart(1)}」`,
        );
        await era.printAndWait(`一道道绳印在${target_name}身上泛红，她轻咬下唇，眼神反而更亮。`);
        // CFLAG:TARGET:345  = 8（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 8;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 5 &&
        (kojo.绳子 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「被你捆成这样连逃的借口都没了，反倒更容易爽到头呢${heart(1)}」`,
        );
        await era.printAndWait(`粗绳在${target_name}肩腰间勒紧发红，她顺势靠向${player_name}，半点不掩兴奋。`);
        // CFLAG:TARGET:345  = 7（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 7;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.绳子 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「绳结再拉紧些，松松垮垮的可配不上你的手段${heart(1)}」`);
        await era.printAndWait(`麻绳贴着${target_name}身躯收紧，勒出的红印随着她起伏的胸口越发清晰。`);
        // CFLAG:TARGET:345  = 6（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.绳子 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「动弹不得的感觉意外地让人上头啊${heart(1)}」`);
        await era.printAndWait(`绳索牢牢缠在${target_name}身上，勒出一片片发红的痕迹。`);
        // CFLAG:TARGET:345  = 5（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (era.get(`mark:${target}:3`) || 0) >= 2 &&
        (era.get(`talent:${target}:85`) || 0) === 0 &&
        (era.get(`talent:${target}:76`) || 0) === 0 &&
        (kojo.绳子 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「住手！拿绳子这么死命勒${sc()}，想把人捆废吗！松开！」`,
        );
        await era.printAndWait(
          `${target_name}被${player_name}强硬压住反剪双臂，麻绳一圈接一圈死死系牢。`,
        );
        // CFLAG:TARGET:345  = 4（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 4;
      } else if (
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.绳子 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「绳子都陷进肉里了……嘶，你这结打得真刁钻！」`);
        await era.printAndWait(
          `${target_name}被捆定后反倒不再挣扎，只剩胸口剧烈起伏，呼吸粗重。`,
        );
        // CFLAG:TARGET:345  = 3（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 3;
      } else if (kojo.绳子 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「喂！绑这么紧干什么，怕我跑了不成？放手！」`);
        await era.printAndWait(`${target_name}的挣扎很快被压了下去，整个人被绳索捆得严严实实。`);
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
      (era.get(`talent:${target}:76`) || 0) === 1 &&
      (kojo.绳子着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「这就松绑了？被捆着的感觉可比我想的带劲多了。」`);
      // CFLAG:385  = 2（变量语义：CFLAG 族，385）
      kojo.绳子着脱 = 2;
    } else if (
      (era.get(`talent:${target}:85`) || 0) === 1 &&
      (kojo.绳子着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「瞧瞧这一身红印，你留记号的本事倒是越来越顺手了${heart(1)}」`);
      // CFLAG:385  = 2（变量语义：CFLAG 族，385）
      kojo.绳子着脱 = 2;
    } else if (kojo.绳子着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「总算解开了，手腕都勒麻了。」`);
      // CFLAG:385  = 1（变量语义：CFLAG 族，385）
      kojo.绳子着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 45 && era.get(`tequip:${target}:45`)) {
    if (kojo.口塞 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`「唔嗯……哼，堵上嘴就以为能省事了……唔咕！」`);
        // 同一行输出：无后缀 PRINTFORM 不换行，末行
        // PRINTL 才收行；ELSE 支是同一行的另一支。前缀提到语句外
        // 共用，ELSE 那条语句只列本支，前缀留在里面会多出一段
        // 不属于本支的插值记号（#621）
        const mouth_front_3953 = `顺手咬住口塞的${target_name}眯起眼，挑衅地盯着`;
        const blindfold_3954 = era.get(`tequip:${target}:43`);
        if (blindfold_3954) {
          await era.print(`戴稳口塞的${target_name}在黑暗里晃了晃肩，鼻腔里挤出一声带笑的闷哼。`);
        } else {
          await era.print(mouth_front_3953 + `${player_name}，眼尾全是跃跃欲试的坏笑。`);
        }
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔咕……哈嗯，嘴角都要撑酸了……嗯哼${heart(1)}」`);
        // 同型（ELSE 支）
        const mouth_front_3962 = `乖乖含住口塞的${target_name}弯起眼角，挑衅地打量着`;
        const blindfold_3963 = era.get(`tequip:${target}:43`);
        if (blindfold_3963) {
          await era.print(
            `含着口塞的${target_name}轻轻歪了歪头，喉间溢出含糊的轻笑。`,
          );
        } else {
          await era.print(mouth_front_3962 + `${player_name}，像在等下一轮讨价还价的筹码。`);
        }
      } else {
        await era.printAndWait(`「唔！拿开……塞这么大块东西……唔咕、混账！」`);
        // 同型（ELSE 支）
        const mouth_front_3971 = `被硬塞进口塞的${target_name}`;
        const blindfold_3972 = era.get(`tequip:${target}:43`);
        if (blindfold_3972) {
          await era.print(`被口塞堵住嘴的${target_name}烦躁地左右甩头，喉咙里滚出压抑的怒哼。`);
        } else {
          await era.print(mouth_front_3971 + `冷冷剜了你一眼，眼底满是算账的狠劲。`);
        }
      }
      // CFLAG:TARGET:346  = 1（变量语义：CFLAG 族，TARGET:346）
      kojo.口塞 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 5 &&
        (kojo.口塞 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔嗯……哈啊……唔咕，再紧点……嗯啊！」`);
        // 同型（ELSE 支）
        const mouth_front_3985 = `咬着口塞的${target_name}鼻息又重又急，`;
        const blindfold_3986 = era.get(`tequip:${target}:43`);
        if (blindfold_3986) {
          await era.print(`戴着口塞的${target_name}喘得胸口剧烈起伏，口水顺着嘴角往下淌。`);
        } else {
          await era.print(mouth_front_3985 + `眼底烧着毫不掩饰的痛快与狂热。`);
        }
        // CFLAG:TARGET:346  = 9（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 9;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.口塞 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「嗯咕……哈、哈啊……唔嗯！」`);
        await era.printAndWait(
          `含稳口塞的${target_name}鼻腔里喘声不断，肩背绷得发紧。`,
        );
        // CFLAG:TARGET:346  = 8（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 8;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.口塞 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔哼……嗯咕，快点动手……唔！」`);
        // 同型（ELSE 支）
        const mouth_front_4000 = `主动含住口塞的${target_name}挑起眉梢，直勾勾望着`;
        const blindfold_4001 = era.get(`tequip:${target}:43`);
        if (blindfold_4001) {
          await era.print(`戴着口塞的${target_name}不耐烦地扭动肩腰，催促般从喉咙里哼出声。`);
        } else {
          await era.print(mouth_front_4000 + `${player_name}，嘴角被撑开却仍透着几分得意。`);
        }
        // CFLAG:TARGET:346  = 7（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 7;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 5 &&
        (kojo.口塞 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔嗯……哈咕……嗯、嗯啊！」`);
        await era.printAndWait(
          `含着口塞的${target_name}夹紧双腿来回磨蹭，眼尾泛红，连掩饰都懒得装了。`,
        );
        // CFLAG:TARGET:346  = 6（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.口塞 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……嗯哼，唔咕……」`);
        await era.printAndWait(`戴着口塞的${target_name}暗自并拢膝盖轻轻摩擦，呼吸越来越沉。`);
        // CFLAG:TARGET:346  = 5（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.口塞 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「唔咕……嗯、还挺合口……哈嗯${heart(1)}」`);
        await era.printAndWait(
          `含着口塞的${target_name}眼波流转地锁住${player_name}，笑意从眼底漫开。`,
        );
        // CFLAG:TARGET:346  = 4（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 4;
      } else if (
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.口塞 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔、唔咕……哼嗯……」`);
        // 同型（ELSE 支）
        const mouth_front_4025 = `早已习惯口塞的${target_name}喉间发出低闷的哼声，`;
        const blindfold_4026 = era.get(`tequip:${target}:43`);
        if (blindfold_4026) {
          await era.print(`任由口塞扣稳的${target_name}在黑暗里放缓呼吸，眼神渐渐迷离。`);
        } else {
          await era.print(mouth_front_4025 + `半眯着眼斜睨向${player_name}。`);
        }
        // CFLAG:TARGET:346  = 3（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 3;
      } else if (kojo.口塞 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔！别往里顶……嘴里发苦……唔咕！」`);
        // 同型（ELSE 支）
        const mouth_front_4035 = `被塞住嘴的${target_name}`;
        const blindfold_4036 = era.get(`tequip:${target}:43`);
        if (blindfold_4036) {
          await era.print(`嘴里被堵实的${target_name}偏头挣扎着，发出不甘心的闷哼。`);
        } else {
          await era.print(mouth_front_4035 + `咬着胶球死死瞪向你，眼神利得能割人。`);
        }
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
      (era.get(`talent:${target}:76`) || 0) === 1 &&
      (kojo.口塞着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「哈啊……总算拔出来了。怎么，听我喘得太骚，反倒想听我开口骂你了？」`);
      // CFLAG:386  = 3（变量语义：CFLAG 族，386）
      kojo.口塞着脱 = 3;
    } else if (
      (era.get(`talent:${target}:85`) || 0) === 1 &&
      (kojo.口塞着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呼……下巴都酸死了，把我的嘴堵这么久，回头可得用别的好处补回来。」`);
      // CFLAG:386  = 2（变量语义：CFLAG 族，386）
      kojo.口塞着脱 = 2;
    } else if (kojo.口塞着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「咳……呸，一股胶味。堵住嘴就以为能让我闭嘴，想得倒美。」`);
      // CFLAG:386  = 1（变量语义：CFLAG 族，386）
      kojo.口塞着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 46 && era.get(`tequip:${target}:46`)) {
    if (kojo.灌肠肛塞 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`「啧……灌得这么满，你是打算把${sc()}里里外外都翻个底朝天吗！」`);
        await era.printAndWait(
          `灌肠液的药劲冲得极猛，${target_name}捂着小腹拧起眉头，牙缝里挤出压抑的痛哼。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(
          `「${scf()}、${sc()}肚子好端端的，用得着下这么重的手吗……嘶，胀死了！」`,
        );
        await era.printAndWait(
          `高浓度的药液在肠内翻涌，${target_name}按紧发胀的小腹，额角渗出冷汗。`,
        );
      } else {
        await era.printAndWait(`「滚开！肚子里烧得慌……你这混蛋往里面灌的什么鬼东西！」`);
        await era.printAndWait(
          `药液猛烈刺激着腹腔，${target_name}弓起腰捂住肚子，痛呼里全是火气。`,
        );
      }
      // CFLAG:TARGET:347  = 1（变量语义：CFLAG 族，TARGET:347）
      kojo.灌肠肛塞 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.灌肠肛塞 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「后头胀成这样，要是从前头一并狠干进来……该有多要命啊，哈啊${heart(1)}」`,
        );
        await era.printAndWait(
          `药液在肠壁间不断冲刷翻搅，${target_name}咬着唇晃动腰臀，眼底烧着赤裸的渴求，朝${player_name}发出挑衅。`,
        );
        // CFLAG:347  = 8（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 8;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.灌肠肛塞 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「嘶……这么往里灌，待会儿真失态了可全算你头上！」`);
        await era.printAndWait(
          `灌肠液在腹内激起阵阵绞痛，${target_name}按住腹部低声喘息，脸色发白。`,
        );
        // CFLAG:347  = 7（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 7;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.灌肠肛塞 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「别光堵着不管啊……底下痒得发疯，快从前头插进来填满我${heart(1)}」`,
        );
        await era.printAndWait(
          `腹内的胀痛与燥热一齐上涌，${target_name}扭着臀部往${player_name}身前蹭，急不可耐地讨要下文。`,
        );
        // CFLAG:347  = 6（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.灌肠肛塞 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「${scf()}、${sc()}又没惹你发火，拿灌肠折腾人算什么本事……唔，肚子绞得慌！」`,
        );
        await era.printAndWait(
          `浓烈的药液不断刺激着肠道，${target_name}抱紧小腹倒抽冷气，声音发抖。`,
        );
        // CFLAG:347  = 5（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) >= 2 &&
        (era.get(`mark:${target}:3`) || 0) === 3 &&
        (era.get(`talent:${target}:85`) || 0) === 0 &&
        (era.get(`talent:${target}:76`) || 0) === 0 &&
        (kojo.灌肠肛塞 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「疼死了！混账……你故意的吧……呃啊！」`,
        );
        await era.printAndWait(
          `药液浓度逼近极限，${target_name}脸色刷白，蜷起身子发出撕裂般的痛叫。`,
        );
        // CFLAG:347  = 4（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 4;
      } else if (
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.灌肠肛塞 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「肚子里咕噜噜响个不停……嘶，又胀又麻，真要命！」`);
        await era.printAndWait(
          `灌肠液在肠内翻搅不休，${target_name}夹紧腿根，连呼吸都跟着发颤。`,
        );
        // CFLAG:347  = 3（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 3;
      } else if (kojo.灌肠肛塞 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「住手！里面又热又胀……快把它拔出去，混蛋！」`);
        await era.printAndWait(
          `猛烈的药效让${target_name}捂着肚子蜷成一团，嘴里的咒骂被痛哼碾得断成一截一截。`,
        );
        // CFLAG:347  = 2（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom === 46) {
    if (
      (era.get(`talent:${target}:76`) || 0) === 1 &&
      (era.get(`abl:${target}:3`) || 0) >= 3 &&
      (era.get(`abl:${target}:21`) || 0) >= 3 &&
      (kojo.灌肠肛塞 <= 7 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「哈啊${heart(1)}要、要全喷出来了！盯这么紧干什么……疯了，居然爽得头皮发麻${heart(1)}啊啊啊${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}嘴上还在呛声，眼神却早已失焦，在剧烈的排泄感中浑身发抖。`,
      );
      // CFLAG:347  = 8（变量语义：CFLAG 族，347）
      kojo.灌肠肛塞 = 8;
    } else if (
      (era.get(`talent:${target}:76`) || 0) === 1 &&
      (kojo.灌肠肛塞 <= 6 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「别盯着看！这种鬼样子……啧，根本憋不住了！」`);
      await era.printAndWait(
        `${target_name}满头冷汗地尖叫出声，彻底失守，浊液混着秽物喷涌而出。`,
      );
      // CFLAG:347  = 7（变量语义：CFLAG 族，347）
      kojo.灌肠肛塞 = 7;
    } else if (
      (era.get(`talent:${target}:85`) || 0) === 1 &&
      (era.get(`abl:${target}:3`) || 0) >= 3 &&
      (era.get(`abl:${target}:21`) || 0) >= 3 &&
      (kojo.灌肠肛塞 <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「唔、憋不住了${heart(1)}让${sc()}在你面前出这么大丑，这笔账我记下了……哈啊${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}嘴角还挂着勉强撑起的笑，神情却彻底恍惚，任由脏污宣泄而出。`,
      );
      // CFLAG:347  = 6（变量语义：CFLAG 族，347）
      kojo.灌肠肛塞 = 6;
    } else if (
      (era.get(`talent:${target}:85`) || 0) === 1 &&
      (kojo.灌肠肛塞 <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「转过头去啊！让${sc()}这么狼狈，你是铁了心要看我笑话吗！」`,
      );
      await era.printAndWait(
        `${target_name}浑身冒汗地高声喝斥，却再也压不住腹内翻涌，狼狈地排泄了出来。`,
      );
      // CFLAG:347  = 5（变量语义：CFLAG 族，347）
      kojo.灌肠肛塞 = 5;
    } else if (
      (era.get(`mark:${target}:2`) || 0) >= 2 &&
      (era.get(`mark:${target}:3`) || 0) === 3 &&
      (era.get(`talent:${target}:85`) || 0) === 0 &&
      (era.get(`talent:${target}:76`) || 0) === 0 &&
      (kojo.灌肠肛塞 <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「你给我记着……今天这笔羞辱我迟早加倍奉还……唔、不行了！」`,
      );
      await era.printAndWait(
        `${target_name}咬碎了牙怒瞪过来，眼角逼出屈辱的泪花，身体却不受控地剧烈排泄起来。`,
      );
      // CFLAG:347  = 4（变量语义：CFLAG 族，347）
      kojo.灌肠肛塞 = 4;
    } else if (
      (era.get(`abl:${target}:3`) || 0) >= 3 &&
      (era.get(`abl:${target}:21`) || 0) >= 3 &&
      (kojo.灌肠肛塞 <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「见鬼……连排泄这种丑事都能觉得痛快，我真是被你折腾疯了！」`,
      );
      await era.printAndWait(
        `${target_name}嘴上骂着荒唐，脸上却浮起藏不住的迷醉，在释放中长长喘息。`,
      );
      // CFLAG:347  = 3（变量语义：CFLAG 族，347）
      kojo.灌肠肛塞 = 3;
    } else if (kojo.灌肠肛塞 <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「别看！滚开啊……不要！」`);
      await era.printAndWait(`${target_name}脸色煞白地捂住脸，在众目睽睽下彻底失态地排泄出来。`);
      // CFLAG:347  = 2（变量语义：CFLAG 族，347）
      kojo.灌肠肛塞 = 2;
    }
    return 0;
  }

  if (era_flag.selectcom === 55) {
    if (kojo.放置PLAY === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「这就打算晾着我？吊人胃口也得有个限度吧${heart(1)}」`);
        await era.printAndWait(`${target_name}挑起眉梢，眼底藏着按捺不住的不甘与躁动。`);
      } else if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`「喂，把我撩到一半就撤手，你是诚心想看我发疯吗……哈啊${heart(1)}」`);
        await era.printAndWait(`${target_name}喘息粗重，眼里的渴求直白得毫不遮掩。`);
      } else {
        await era.printAndWait(`「站那么远干什么，又在盘算什么损招？」`);
        await era.printAndWait(`${target_name}眯起眼冷冷打量着你，话里带刺。`);
      }
      await era.print('');

      if (era.get(`tequip:${target}:11`)) {
        await era.printAndWait(
          `塞在${target_name}秘穴里的蠕虫仍旧疯狂扭动，毫不客气地顶撞着内壁。`,
        );
      }

      if (era.get(`tequip:${target}:13`)) {
        await era.printAndWait(
          `潜伏在${target_name}后庭的肛门虫持续蠕动，一寸寸刮擦着敏感的肠壁。`,
        );
      }

      if (era.get(`tequip:${target}:19`)) {
        await era.printAndWait(`${target_name}的后庭还嵌着串连的肛珠，括约肌被迫撑开难以合拢。`);
      }

      if (era.get(`tequip:${target}:14`)) {
        await era.printAndWait(
          `电动阴蒂夹死死咬在${target_name}花核上，高频震动一刻不停地折磨着她。`,
        );
      }

      if (era.get(`tequip:${target}:15`)) {
        await era.printAndWait(
          `乳头夹牢牢钳住${target_name}胸前两点，随着呼吸一晃一晃地牵扯出刺痛与麻痒。`,
        );
      }

      if (era.get(`tequip:${target}:16`)) {
        await era.print(`套在${target_name}胸前的榨乳器发出低沉吸吮声，乳汁顺着导管缓缓抽出。`);
      }

      if (era.get(`tequip:${target}:17`)) {
        await era.printAndWait(
          `飞机杯紧紧裹住${target_name}的肉棒不断套弄，逼得她随时都要泄出来。`,
        );
      }

      if (era.get(`tequip:${target}:43`)) {
        await era.printAndWait(`厚实的眼罩严严实实封住了${target_name}的视线。`);
      }

      if (era.get(`tequip:${target}:44`)) {
        await era.printAndWait(`粗麻绳一圈圈勒紧${target_name}的躯干与四肢，让她动弹不得。`);
      }

      if (era.get(`tequip:${target}:46`)) {
        await era.printAndWait(
          `${target_name}的小腹在灌肠液的折腾下咕噜作响，只要拔掉肛塞，积蓄的浊物便会倾泻而出。`,
        );
      }

      if (era.get(`tequip:${target}:49`)) {
        await era.printAndWait(
          `插在${target_name}后庭的电极时不时窜过电流，逼得括约肌剧烈痉挛收紧。`,
        );
      }

      if (era.get(`tequip:${target}:53`)) {
        await era.printAndWait(
          `水晶球忠实地亮着微光，把${target_name}这副模样一帧不落地录了下来。`,
        );
      }
      // CFLAG:356  = 1（变量语义：CFLAG 族，356）
      kojo.放置PLAY = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        era.get(`palam:${target}:5`) >= PALAMLV[3] &&
        (kojo.放置PLAY <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「晾着我好玩吗？快过来干我啊……哈啊${heart(1)}」`);
        await era.printAndWait(`${target_name}咬着唇喘得发急，眼神直勾勾黏在你身上。`);
        // CFLAG:356  = 7（变量语义：CFLAG 族，356）
        kojo.放置PLAY = 7;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.放置PLAY <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「故意冷落我来吊胃口？哼，这招对我可还真管用呢${heart(1)}」`);
        await era.printAndWait(`${target_name}眼波发亮，喉间溢出又低又腻的轻哼。`);
        // CFLAG:356  = 6（变量语义：CFLAG 族，356）
        kojo.放置PLAY = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        era.get(`palam:${target}:5`) >= PALAMLV[3] &&
        (kojo.放置PLAY <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「才刚热身就停手，你这服务态度可不及格啊${heart(1)}」`);
        await era.printAndWait(`${target_name}斜睨着你，嘴上挑刺，身体却诚实地透出空虚。`);
        // CFLAG:356  = 5（变量语义：CFLAG 族，356）
        kojo.放置PLAY = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.放置PLAY <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「${scf()}、${sc()}可盯着你呢，别趁我放松突然扑上来搞偷袭。」`);
        await era.printAndWait(`${target_name}半眯着眼紧锁${player_name}的动静，嘴角却暗自上扬。`);
        // CFLAG:356  = 4（变量语义：CFLAG 族，356）
        kojo.放置PLAY = 4;
      } else if (
        era.get(`palam:${target}:5`) >= PALAMLV[3] &&
        (kojo.放置PLAY <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「指望晾我一会儿就能让我求饶？省省力气吧，没门。」`);
        await era.printAndWait(`${target_name}硬邦邦地甩出这句狠话，呼吸却早已乱了拍子。`);
        // CFLAG:356  = 3（变量语义：CFLAG 族，356）
        kojo.放置PLAY = 3;
      } else if (kojo.放置PLAY <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「杵在那儿不动，又憋着什么坏水呢？」`);
        await era.printAndWait(`${target_name}冷眼扫向你，语气里满是防备与讥讽。`);
        // CFLAG:356  = 2（变量语义：CFLAG 族，356）
        kojo.放置PLAY = 2;
      }
      await era.print('');

      if (era.get(`tequip:${target}:11`)) {
        await era.printAndWait(
          `${target_name}腿间的蠕虫仍在深处钻营冲撞，半点不给她喘息的空档。`,
        );
      }

      if (era.get(`tequip:${target}:13`)) {
        await era.printAndWait(
          `后庭里的肛门虫肆无忌惮地翻滚蠕动，持续刺激着${target_name}的内壁。`,
        );
      }

      if (era.get(`tequip:${target}:19`)) {
        await era.printAndWait(`肛珠卡在${target_name}后庭口，将那处撑得合不拢嘴。`);
      }

      if (era.get(`tequip:${target}:14`)) {
        await era.printAndWait(
          `电动阴蒂夹持续震颤，把${target_name}的敏感点逼得一阵阵发麻。`,
        );
      }

      if (era.get(`tequip:${target}:15`)) {
        await era.printAndWait(
          `乳头夹紧咬着${target_name}胸前，每次细小晃动都扯出尖锐的刺激。`,
        );
      }

      if (era.get(`tequip:${target}:16`)) {
        await era.print(`榨乳器贴紧${target_name}胸口有规律地抽吸，乳汁源源不断地涌出。`);
      }

      if (era.get(`tequip:${target}:17`)) {
        await era.printAndWait(
          `套在${target_name}肉棒上的飞机杯一刻不停，将她推在射精边缘反复煎熬。`,
        );
      }

      if (era.get(`tequip:${target}:43`)) {
        await era.printAndWait(`${target_name}双眼仍被眼罩蒙得密不透风。`);
      }

      if (era.get(`tequip:${target}:44`)) {
        await era.printAndWait(`紧绷的绳索牢牢锁住${target_name}的关节，丝毫不留挣脱余地。`);
      }

      if (era.get(`tequip:${target}:46`)) {
        await era.printAndWait(
          `灌肠液在${target_name}腹中翻腾作响，全靠肛塞死死堵着才没当场泄洪。`,
        );
      }

      if (era.get(`tequip:${target}:49`)) {
        await era.printAndWait(
          `后庭电极不断放出细碎电流，激得${target_name}的括约肌一次次猛缩。`,
        );
      }

      if (era.get(`tequip:${target}:53`)) {
        await era.printAndWait(
          `水晶球静静悬浮在一旁，把${target_name}的窘态全数收进影像里。`,
        );
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 56) {
    if (kojo.交谈 === 0) {
      if (era.get(`tequip:${target}:53`) === 1) {
        await era.print(`${player_name}示意${target_name}对着水晶球做个自我介绍，`);
        if (
          rand_n(3) === 0 &&
          (era.get(`talent:${target}:89`) ||
            0 ||
            (era.get(`abl:${target}:17`) || 0) >= 5)
        ) {
          // 同一行输出：无后缀 PRINTFORM 连续不换行，末行
          // PRINTFORML 才收行；SIF ABL:31 >= 3 的条件片段提到语句外
          // 取值（#621）
          const dirty_exp = (era.get(`abl:${target}:31`) || 0) >= 3;
          await era.print(
            `笑得坦然的${target_name}不仅报上了真名，还大大方方抖落了自己的床第经历` +
              (dirty_exp ? `，连夜里自慰时脑补的龌龊画面都讲得绘声绘色` : '') +
              `。`,
          );
          await era.print(
            `一想到这颗水晶球会被送回故乡任人传看，她腿间便泛滥得一塌糊涂。`,
          );
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if ((era.get(`talent:${target}:76`) || 0) === 1) {
          await era.printAndWait(
            `${target_name}干脆大张双腿，把湿透的秘穴明晃晃亮给水晶球看。`,
          );
          await era.printAndWait(`「嗨，各位老熟人好久不见，别来无恙啊？」`);
          await era.printAndWait(
            `「省得你们瞎猜，从今往后，那个眼高于顶的${target_name}就是摇着屁股讨干的浪货了。」`,
          );
          await era.printAndWait(
            `「都睁大眼睛瞧仔细，看${sc()}怎么在这里玩得比谁都痛快吧。」`,
          );
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
          await era.printAndWait(`${target_name}挑了挑眉，兴致勃勃地对着水晶球开了口。`);
          await era.printAndWait(`「听好了，我是${target_name}，没认错人。」`);
          await era.printAndWait(
            `「以前看不上你们那些庸才的${sc()}，现在天天在魔王大人床上快活呢。」`,
          );
          await era.printAndWait(`「废话不多说，接下来好好看我们怎么干就完事了。」`);
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if (
          era.get(`palam:${target}:5`) >= PALAMLV[4] &&
          (era.get(`talent:${target}:76`) ||
            0 ||
            (era.get(`abl:${target}:11`) || 0) >= 5)
        ) {
          await era.print(`${target_name}凑近水晶球，满口下流骚话说得脸不红心不跳。`);
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if (
          era.get(`talent:${target}:85`) ||
          0 ||
          (era.get(`abl:${target}:10`) || 0) >= 3 ||
          (era.get(`abl:${target}:11`) || 0) >= 4 ||
          (era.get(`abl:${target}:17`) || 0) >= 2
        ) {
          await era.print(`${target_name}清了清嗓子，对着水晶球不紧不慢地报起家门。`);
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else {
          await era.printAndWait(`${target_name}冷哼一声扭过脸去，连半个字都懒得施舍。`);
        }
      } else {
        // 起是一整行：无后缀 PRINTFORM 不换行，各支的 PRINTL/W 才收行。
        // 前缀提到语句外共用，除了第一条合成的语句，各支自己
        // 的语句只列本支，前缀留在里面会多出一段不属于本支的插值记号（#621）
        const talk_front_4342 = `与${player_name}`;
        if (
          era.get(`palam:${target}:5`) >= PALAMLV[4] &&
          (era.get(`talent:${target}:85`) ||
            0 ||
            (era.get(`abl:${target}:10`) || 0) >= 5) &&
          game.event.插着不拔
        ) {
          await era.print(
            `与${player_name}闲谈的空档，${target_name}嗓音黏腻，字里行间全是藏不住的偏爱与亲昵。`,
          );
        } else if (
          era.get(`palam:${target}:5`) >= PALAMLV[4] &&
          (era.get(`talent:${target}:76`) ||
            0 ||
            (era.get(`abl:${target}:11`) || 0) >= 5) &&
          game.event.插着不拔
        ) {
          await era.print(
            talk_front_4342 +
              `搭话的当口，${target_name}一边暗自扭腰，一边把露骨的荤话往外甩。`,
          );
        } else if (
          (era.get(`palam:${target}:4`) >= PALAMLV[4] ||
            (era.get(`abl:${target}:10`) || 0) >= 5 ||
            era.get(`talent:${target}:85`) ||
            0 ||
            era.get(`talent:${target}:76`) ||
            0) &&
          era.get(`palam:${target}:5`) >= PALAMLV[4]
        ) {
          // 也同属一行：三条无后缀 PRINT 连续不换行，
          // 的 PRINTFORML 才收行；两档语调的条件提到语句外取值（#621）
          const excited_4349 =
            era.get(`tequip:${target}:11`) ||
            era.get(`tequip:${target}:13`) ||
            era.get(`tequip:${target}:14`) ||
            era.get(`tequip:${target}:15`) ||
            era.get(`tequip:${target}:16`) ||
            era.get(`tequip:${target}:17`);
          const painful_4351 =
            era.get(`tequip:${target}:44`) || era.get(`tequip:${target}:49`);
          await era.print(
            talk_front_4342 +
              `交谈时，${target_name}` +
              (excited_4349
                ? `嗓音发颤却透着畅快，`
                : painful_4351
                  ? `强忍痛楚地咬着牙，`
                  : '') +
              `硬是把话接了下去。`,
          );
        } else if ((era.get(`talent:${target}:76`) || 0) === 1) {
          await era.print(
            talk_front_4342 +
              `聊天时，${target_name}心思压根不在话头上，眼神直往你下半身瞟。`,
          );
          await era.printAndWait(`「光动嘴皮子有什么意思……给我肉棒才实在啊${heart(1)}」`);
        } else if (
          era.get(`palam:${target}:4`) >= PALAMLV[4] ||
          era.get(`talent:${target}:85`) ||
          0 ||
          (era.get(`abl:${target}:10`) || 0) >= 5
        ) {
          await era.print(
            talk_front_4342 +
              `闲聊间，${target_name}嘴上虽带几分机锋，气氛倒意外地融洽。`,
          );
          await era.printAndWait(`「哦？还有这种门道……倒真有点意思。」`);
        } else if (
          era.get(`palam:${target}:4`) >= PALAMLV[2] ||
          (era.get(`abl:${target}:10`) || 0) >= 3
        ) {
          await era.print(
            talk_front_4342 +
              `说话时，${target_name}偶尔冷不丁抛回一两句回应。`,
          );
          await era.printAndWait(`「哼，算你有点见识。」`);
        } else {
          await era.print(
            talk_front_4342 + `搭话时，${target_name}眼皮都懒得抬，一副敷衍了事的冷淡模样。`,
          );
        }
      }
      // CFLAG:357  = 1（变量语义：CFLAG 族，357）
      kojo.交谈 = 1;
      return 0;
    } else {
      if (era.get(`tequip:${target}:53`) === 1) {
        await era.print(`${player_name}抬手示意${target_name}对着水晶球再介绍一遍自己，`);
        if (
          era.get(`palam:${target}:5`) >= PALAMLV[4] &&
          (era.get(`talent:${target}:85`) ||
            0 ||
            (era.get(`abl:${target}:10`) || 0) >= 5) &&
          game.event.插着不拔
        ) {
          await era.print(`${target_name}款摆腰肢，对着水晶球吐出一连串甜得发腻的情话。`);
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if (
          era.get(`palam:${target}:5`) >= PALAMLV[4] &&
          (era.get(`talent:${target}:76`) ||
            0 ||
            (era.get(`abl:${target}:11`) || 0) >= 5) &&
          game.event.插着不拔
        ) {
          await era.print(`${target_name}扭动臀部，对着水晶球肆无忌惮地抛出一串露骨淫词。`);
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if (
          rand_n(3) === 0 &&
          (era.get(`talent:${target}:89`) ||
            0 ||
            (era.get(`abl:${target}:17`) || 0) >= 5)
        ) {
          // 同型：三条无后缀 PRINTFORM/PRINT 连续不换行，末行
          // PRINTFORML 才收行；SIF ABL:31 >= 3 的条件片段（#621）
          const dirty_exp_4384 = (era.get(`abl:${target}:31`) || 0) >= 3;
          await era.print(
            `${target_name}笑着把自己的本名与私密经验全盘托出` +
              (dirty_exp_4384 ? `，甚至连平时自慰时幻想的细节都毫不避讳` : '') +
              `。`,
          );
          await era.print(
            `想到这份影像会传回故乡引起轩然大波，她双腿之间便湿得发滑。`,
          );
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if ((era.get(`talent:${target}:76`) || 0) === 1) {
          await era.printAndWait(
            `${target_name}毫不扭捏地掰开双腿，把发红湿润的小穴凑向水晶球。`,
          );
          await era.printAndWait(`「又见面了，各位看得还过瘾吗？」`);
          await era.printAndWait(
            `「好好记住现在的${target_name}，什么体面自尊，哪有被狠狠操爽来得划算。」`,
          );
          await era.printAndWait(
            `「都别眨眼，看清楚${sc()}这副放浪模样是怎么爽上天的。」`,
          );
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
          await era.printAndWait(`${target_name}眼底闪着促狭的光，兴冲冲地朝水晶球扬声说道。`);
          await era.printAndWait(`「嗨，还是我，${target_name}。」`);
          await era.printAndWait(
            `${maybe_opener('profile', target, 0.15)}「以前眼皮朝天的${sc()}，如今可天天被魔王大人伺候得服服帖帖。」`,
          );
          await era.printAndWait(`「羡慕也没用，老实看着接下来的好戏吧。」`);
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if (
          era.get(`palam:${target}:5`) >= PALAMLV[4] &&
          (era.get(`talent:${target}:76`) ||
            0 ||
            (era.get(`abl:${target}:11`) || 0) >= 5)
        ) {
          await era.print(`${target_name}冲着水晶球挑衅一笑，张口就是一串露骨骚话。`);
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if (
          era.get(`talent:${target}:85`) ||
          0 ||
          (era.get(`abl:${target}:10`) || 0) >= 3 ||
          (era.get(`abl:${target}:11`) || 0) >= 4 ||
          (era.get(`abl:${target}:17`) || 0) >= 2
        ) {
          await era.print(`${target_name}对着水晶球大大方方报出了自己的来历。`);
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else {
          await era.printAndWait(`${target_name}嗤笑一声撇开头，压根不配合。`);
        }
      } else {
        // 起是一整行，同一行：前缀提到语句外共用（#621）
        const talk_front_4414 = `与${player_name}`;
        if (
          era.get(`palam:${target}:5`) >= PALAMLV[4] &&
          (era.get(`talent:${target}:85`) ||
            0 ||
            (era.get(`abl:${target}:10`) || 0) >= 5) &&
          game.event.插着不拔
        ) {
          await era.print(
            `与${player_name}交谈时，${target_name}语气放软，句句都透着黏人的亲近。`,
          );
        } else if (
          era.get(`palam:${target}:5`) >= PALAMLV[4] &&
          (era.get(`talent:${target}:76`) ||
            0 ||
            (era.get(`abl:${target}:11`) || 0) >= 5) &&
          game.event.插着不拔
        ) {
          await era.print(
            talk_front_4414 +
              `搭话期间，${target_name}故意扭着腰，嘴里蹦出的全是让人耳热的浑话。`,
          );
        } else if (
          (era.get(`palam:${target}:4`) >= PALAMLV[4] ||
            (era.get(`abl:${target}:10`) || 0) >= 5 ||
            era.get(`talent:${target}:85`) ||
            0 ||
            era.get(`talent:${target}:76`) ||
            0) &&
          era.get(`palam:${target}:5`) >= PALAMLV[4]
        ) {
          // 也同属一行；两档语调的条件提到语句外取值（#621）
          const excited_4421 =
            era.get(`tequip:${target}:11`) ||
            era.get(`tequip:${target}:13`) ||
            era.get(`tequip:${target}:14`) ||
            era.get(`tequip:${target}:15`) ||
            era.get(`tequip:${target}:16`) ||
            era.get(`tequip:${target}:17`);
          const painful_4423 =
            era.get(`tequip:${target}:44`) || era.get(`tequip:${target}:49`);
          await era.print(
            talk_front_4414 +
              `说话的过程中，${target_name}` +
              (excited_4421
                ? `喘着快意十足的尾音，`
                : painful_4423
                  ? `忍着痛闷哼着，`
                  : '') +
              `仍勉强顺着话头应答。`,
          );
        } else if ((era.get(`talent:${target}:76`) || 0) === 1) {
          await era.print(
            talk_front_4414 +
              `闲谈时，${target_name}压根没心思听，目光赤裸地催着办事。`,
          );
          await era.printAndWait(`「别废话了，把肉棒塞进来比说什么都强${heart(1)}」`);
        } else if (
          era.get(`palam:${target}:4`) >= PALAMLV[4] ||
          era.get(`talent:${target}:85`) ||
          0 ||
          (era.get(`abl:${target}:10`) || 0) >= 5
        ) {
          await era.print(
            talk_front_4414 +
              `聊天时，${target_name}你来我往地接茬，谈兴倒挺不错。`,
          );
          await era.printAndWait(`「哦？这事儿我倒头一回听说……展开讲讲？」`);
        } else if (
          era.get(`palam:${target}:4`) >= PALAMLV[2] ||
          (era.get(`abl:${target}:10`) || 0) >= 3
        ) {
          await era.print(
            talk_front_4414 +
              `交谈时，${target_name}时不时丢回一句简短的回应。`,
          );
          await era.printAndWait(`「嗯，听着还算有点道理。」`);
        } else {
          await era.print(
            talk_front_4414 + `说话时，${target_name}虽没怎么插嘴，倒也老老实实听完了。`,
          );
        }
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 123) {
    const _rod_123 = player_rod_mode();
    if (_rod_123 !== 'penis') {
      return await speak_rod_branch_K6(123, _rod_123, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.乳夹口交 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `「烫得要命啊……硬成这样，早等不及了吧${heart(1)}」`,
        );
        if (era.get(`talent:${target}:109`) || 0) {
          await era.printAndWait(
            `「别小看${sc()}胸前没几两肉，手艺可比那些光长块头的强多了……唔咕、哈啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}眼尾上挑，卖力用平薄的胸口夹蹭着肉棒前端，同时张嘴含住顶端舔弄。`,
          );
        } else if (era.get(`talent:${target}:110`) || 0) {
          await era.printAndWait(
            `「夹在${sc()}这对胸里很受用吧？硬得直跳呢……唔、咕噜${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}笑得得意，把肉棒稳稳夹进巨乳乳沟间上下揉挤，唇舌顺势吮吸龟头。`,
          );
        } else if (era.get(`talent:${target}:114`) || 0) {
          await era.printAndWait(
            `「能被${sc()}这双豪乳伺候，你可算占了大便宜${heart(1)}唔咕……哈呼……嗯啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}满脸亢奋，将肉棒整个埋进沉甸甸的豪乳间挤压，同时探出舌尖贪婪舔舐。`,
          );
        } else {
          await era.printAndWait(
            `「哼哼${heart(1)}这么伺候你的大家伙，反倒把${sc()}自己撩得发痒了${heart(1)}唔咕……嗯啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}兴致高涨，用胸口夹紧肉棒上下摩擦，唇齿交替着吞吐顶端。`,
          );
        }
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「啧，烫得发硬了……别催，这就伺候你${heart(1)}」`);
        if (era.get(`talent:${target}:109`) || 0) {
          await era.printAndWait(
            `「要是${sc()}这儿再大上一圈，准能把你夹得求饶……唔、哈啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}把泛着腥气的肉棒含进嘴里，一边用平薄胸口紧贴茎身来回蹭动。`,
          );
        } else if (era.get(`talent:${target}:110`) || 0) {
          await era.printAndWait(
            `「烫死人了，真想把${sc()}胸口烙出印子不成……唔咕、哈啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}唇角含着几分自得，把肉棒夹在巨乳之间反复推挤吮吸。`,
          );
        } else if (era.get(`talent:${target}:114`) || 0) {
          await era.printAndWait(
            `「整根都吞进去了……看这涨劲，待会儿准能射个痛快吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}扬起眉梢，自信满满地用双峰裹住肉棒来回夹弄口交。`,
          );
          await era.printAndWait(
            `「别憋着了${heart(1)}哈呜${heart(1)}干脆痛痛快快射满我胸口算账${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `${maybe_opener('shoulder', target, 0.15)}「嘴和胸一块儿伺候，这待遇也就${sc()}肯给你……唔咕、哈啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}舔去唇角水渍，将肉棒夹在胸间卖力吞吐。`,
          );
        }
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(`「唔咕……哈啊……啧，真够呛人的……嗯咕……」`);
        if (era.get(`talent:${target}:109`) || 0) {
          await era.printAndWait(
            `${target_name}绷着脸，用平薄胸口贴着茎身来回磨蹭，同时俯头吮吸起来。`,
          );
        } else if (era.get(`talent:${target}:110`) || 0) {
          await era.printAndWait(
            `「盯这么紧干什么……被你看久了，${sc()}反倒觉得胸口发痒……喂，别真移开眼啊！」`,
          );
          await era.printAndWait(
            `${target_name}嘴上抱怨着，手下却熟练地用巨乳夹紧肉棒，边揉边舔，神情颇为受用。`,
          );
        } else if (era.get(`talent:${target}:114`) || 0) {
          await era.printAndWait(
            `「男人果然都是一个德行，眼珠子黏在${sc()}胸口挪都挪不开……唔、咕噜……」`,
          );
          await era.printAndWait(
            `${target_name}嘴角挂着几分看透一切的嗤笑，将肉棒埋进豪乳间娴熟地夹弄舔舐。`,
          );
        } else {
          await era.printAndWait(
            `${target_name}动作愈发顺手，把肉棒夹在胸间不紧不慢地吞吐起来。`,
          );
        }
      } else {
        await era.printAndWait(
          `「${scf()}、${sc()}凭什么替你干这种下作活……唔！」`,
        );
        if (era.get(`talent:${target}:109`) || 0) {
          await era.printAndWait(
            `${target_name}僵着肩任肉棒在胸口蹭动，憋着气含住顶端吮吸。`,
          );
        } else if (era.get(`talent:${target}:110`) || 0) {
          await era.printAndWait(
            `「你们男人除了拿这玩意儿折腾人，脑子里就没点别的东西吗……唔咕、哈啊！」`,
          );
          await era.printAndWait(
            `${target_name}咬着牙，满脸不甘地将肉棒夹在巨乳间勉强口交。`,
          );
        } else if (era.get(`talent:${target}:114`) || 0) {
          await era.printAndWait(
            `「让${sc()}拿这对傲人的胸脯做这种低贱事，你可真敢开口……唔咕、混蛋！」`,
          );
          await era.printAndWait(
            `${target_name}眼中冒火，极不情愿地把肉棒埋进豪乳间吞吐。`,
          );
        } else {
          await era.printAndWait(
            `${target_name}冷着一张脸，满腹懊恼地把肉棒夹在胸间应付起来。`,
          );
        }
      }
      // CFLAG:TARGET:360  = 1（变量语义：CFLAG 族，TARGET:360）
      kojo.乳夹口交 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.乳夹口交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「又烫又硬……贴在胸口直跳，早就馋疯了吧${heart(1)}」`,
        );
        if (era.get(`talent:${target}:109`) || 0) {
          await era.printAndWait(
            `「别看${sc()}胸口平，嘴上功夫照样能让你缴械……唔咕、哈啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}神色亢奋，用平薄胸口贴着茎身卖力摩擦，唇舌飞快打转。`,
          );
        } else if (era.get(`talent:${target}:110`) || 0) {
          await era.printAndWait(
            `「被${sc()}夹得爽坏了吧？硬成这样还装什么镇定……哈呜、咕噜${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}眼底闪着挑衅，用一对巨乳把肉棒夹得严严实实，张嘴猛吮龟头。`,
          );
        } else if (era.get(`talent:${target}:114`) || 0) {
          await era.printAndWait(
            `「埋进${sc()}这对豪乳里，你还能撑几个回合${heart(1)}唔咕……哈呼……嗯啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}兴冲冲地把肉棒彻底埋入豪乳深处，一边挤压一边发出响亮的吮吸声。`,
          );
        } else {
          await era.printAndWait(
            `「哼哼${heart(1)}一边夹一边舔，${sc()}自己都快按捺不住了${heart(1)}唔咕……嗯啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}喘息发急，用胸口夹紧肉棒上下套弄，嘴里吞吐得愈发卖力。`,
          );
        }
        // CFLAG:360  = 5（变量语义：CFLAG 族，360）
        kojo.乳夹口交 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.乳夹口交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「一碰就烫成这样，你这火气可真够旺的${heart(1)}」`);
        if (era.get(`talent:${target}:109`) || 0) {
          await era.printAndWait(
            `「要是${sc()}胸前再丰满些，准让你连话都说不利索……唔、哈啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}含住沾着浊气的肉棒，用平薄胸口紧蹭着茎身，动作透着股不服输的劲。`,
          );
        } else if (era.get(`talent:${target}:110`) || 0) {
          await era.printAndWait(
            `「这么滚烫地顶在${sc()}胸口，是想把我烫化吗……唔咕、咕噜${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}颇为得意地扬起嘴角，用巨乳夹紧肉棒有条不紊地揉弄口交。`,
          );
        } else if (era.get(`talent:${target}:114`) || 0) {
          await era.printAndWait(
            `「整根都陷进去了……看这架势，待会儿准得射出一大滩吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}笑得自信张扬，用双峰将肉棒裹严，唇舌熟练地舔舐顶端。`,
          );
          await era.printAndWait(
            `「来啊${heart(1)}哈呜${heart(1)}憋着干什么，全射在我胸口上算了${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「胸口和嘴一块儿伺候，${sc()}包你满意……唔咕、哈啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}舔了舔嘴唇，将肉棒夹在胸间专心致志地吞吐起来。`,
          );
        }
        // CFLAG:360  = 4（变量语义：CFLAG 族，360）
        kojo.乳夹口交 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.乳夹口交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔咕……咕噜……啧，别乱顶啊……嗯呼……」`);
        if (era.get(`talent:${target}:109`) || 0) {
          await era.printAndWait(
            `${target_name}卖力用平薄胸口来回蹭着肉棒，同时低头含住顶端吮吸。`,
          );
        } else if (era.get(`talent:${target}:110`) || 0) {
          await era.printAndWait(
            `「让你盯着看反倒更来劲了……${sc()}真是越来越没节操了……唔咕、哈啊……」`,
          );
          await era.printAndWait(
            `${target_name}嘴上自嘲，手下却把肉棒夹在巨乳间搓弄得极为顺手。`,
          );
        } else if (era.get(`talent:${target}:114`) || 0) {
          await era.printAndWait(
            `「男人见了${sc()}这胸口就走不动道，你也一样……唔、咕噜……」`,
          );
          await era.printAndWait(
            `${target_name}带着几分居高临下的笑意，用豪乳夹紧肉棒熟练地吞吐。`,
          );
        } else {
          await era.printAndWait(
            `${target_name}神色松快了些，把肉棒夹在胸间有模有样地口交。`,
          );
        }
        // CFLAG:360  = 3（变量语义：CFLAG 族，360）
        kojo.乳夹口交 = 3;
      } else if (kojo.乳夹口交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「${scf()}、${sc()}还要陪你演几回这种丢人戏码……唔！」`,
        );
        if (era.get(`talent:${target}:109`) || 0) {
          await era.printAndWait(
            `${target_name}皱着眉任肉棒在胸前摩擦，勉强张嘴吮吸。`,
          );
        } else if (era.get(`talent:${target}:110`) || 0) {
          await era.printAndWait(
            `「男人就知道拿这根东西耀武扬威……唔咕、哈啊！」`,
          );
          await era.printAndWait(
            `${target_name}咬紧牙关，满脸憋屈地用巨乳夹着肉棒伺候。`,
          );
        } else if (era.get(`talent:${target}:114`) || 0) {
          await era.printAndWait(
            `「拿${sc()}的胸干这种脏活，你迟早得还这笔账……唔咕、唔！」`,
          );
          await era.printAndWait(
            `${target_name}眼神冷得像刀，极不甘心地把肉棒埋进豪乳间吞吐。`,
          );
        } else {
          await era.printAndWait(
            `${target_name}眉心紧锁，带着满肚子的不服气用胸口夹着肉棒口交。`,
          );
        }
        // CFLAG:360  = 2（变量语义：CFLAG 族，360）
        kojo.乳夹口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 125) {
    const _rod_125 = player_rod_mode();
    if (_rod_125 !== 'penis') {
      return await speak_rod_branch_K6(125, _rod_125, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.口交时自慰 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「唔咕……谁、谁喜欢干这种下流事了……哈啊${heart(1)}唔咕${heart(1)}啧，怎么这么带劲${heart(1)}」`,
        );
        // 同一行输出：无后缀 PRINTFORM 不换行，末行 PRINTL
        // 才收行；ELSEIF/ELSE 三支是同一行的另三支。前缀提到
        // 语句外共用，各支自己的语句只列本支，前缀留在里面会多出一段
        // 不属于本支的插值记号（#621）
        const mouth_front_4594 = `${target_name}含住${player_name}的肉棒喘得越发急促，`;
        if (era.get(`tequip:${target}:11`) && era.get(`tequip:${target}:13`)) {
          await era.print(
            `${target_name}含住${player_name}的肉棒喘得越发急促，另一只手干脆握住插在两穴里的蠕虫狠狠抽插起来。`,
          );
        } else if (era.get(`tequip:${target}:11`)) {
          await era.print(
            mouth_front_4594 + `手指顺势拨弄着私处里的蠕虫，发狠地往深处捅弄。`,
          );
        } else if (era.get(`tequip:${target}:13`)) {
          await era.print(
            mouth_front_4594 + `手指捉住后庭里的蠕虫来回抽插，丝毫不顾羞耻。`,
          );
        } else {
          await era.print(mouth_front_4594 + `腿间的手指越揉越快，自慰动作根本停不下来。`);
        }
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(
          `「肉棒……别拿走${heart(1)}哈啊，一边自己摸一边舔，居然能爽成这样${heart(1)}」`,
        );
        // 同型（ELSEIF/ELSE 三支）
        const tongue_front_4607 = `${target_name}用舌尖缠紧${player_name}的肉棒，`;
        if (era.get(`tequip:${target}:11`) && era.get(`tequip:${target}:13`)) {
          await era.print(
            `${target_name}用舌尖缠紧${player_name}的肉棒，任由两穴里的蠕虫疯狂钻动，手下自慰越发激烈。`,
          );
        } else if (era.get(`tequip:${target}:11`)) {
          await era.print(
            tongue_front_4607 + `小穴里的蠕虫不停顶撞，逼得她手下的自慰越来越急。`,
          );
        } else if (era.get(`tequip:${target}:13`)) {
          await era.print(
            tongue_front_4607 + `后庭里的肛门虫肆意蠕动，她咬着唇加快了手上的自慰动作。`,
          );
        } else {
          await era.print(tongue_front_4607 + `腿间的手指不停揉捻，自慰的动作丝毫未停。`);
        }
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(
          `「${scf()}、${sc()}凭什么一边自己弄……一边还得伺候你这根……唔咕、哈啊……」`,
        );
        // 同型（ELSEIF/ELSE 三支）
        const serve_front_4620 = `${target_name}被迫用嘴伺候着${player_name}的肉棒，`;
        if (era.get(`tequip:${target}:11`) && era.get(`tequip:${target}:13`)) {
          await era.print(
            `${target_name}被迫用嘴伺候着${player_name}的肉棒，两穴里的蠕虫不断钻营，手下的自慰也没法停下。`,
          );
        } else if (era.get(`tequip:${target}:11`)) {
          await era.print(
            serve_front_4620 + `私处里的蠕虫持续作祟，手上的自慰被迫继续着。`,
          );
        } else if (era.get(`tequip:${target}:13`)) {
          await era.print(
            serve_front_4620 + `后庭里的肛门虫来回翻搅，她只能咬牙继续手上的动作。`,
          );
        } else {
          await era.print(serve_front_4620 + `腿间的手被迫按着指令继续抚弄。`);
        }
      } else {
        await era.printAndWait(
          `「让${sc()}干这种丢尽颜面的蠢事……唔咕、混账……唔！」`,
        );
        // 同型（ELSEIF/ELSE 三支）
        const serve_front_4633 = `${target_name}僵着脖子含住${player_name}的肉棒，`;
        if (era.get(`tequip:${target}:11`) && era.get(`tequip:${target}:13`)) {
          await era.print(
            `${target_name}僵着脖子含住${player_name}的肉棒，两穴里的蠕虫胡乱扭动，手下仍被迫继续自慰。`,
          );
        } else if (era.get(`tequip:${target}:11`)) {
          await era.print(
            serve_front_4633 + `小穴里的蠕虫不停冲撞，她只能屈辱地继续自慰。`,
          );
        } else if (era.get(`tequip:${target}:13`)) {
          await era.print(
            serve_front_4633 + `肛门虫在后庭里钻来钻去，她硬着头皮继续手上的动作。`,
          );
        } else {
          await era.print(serve_front_4633 + `满脸不情愿地继续着腿间的自慰。`);
        }
      }
      // CFLAG:TARGET:361  = 1（变量语义：CFLAG 族，TARGET:361）
      kojo.口交时自慰 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.口交时自慰 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔咕……别得意，才不是为你才这么卖力……哈啊${heart(1)}唔咕${heart(1)}太爽了${heart(1)}」`,
        );
        // 同型（ELSEIF/ELSE 三支）
        const mouth_front_4651 = `${target_name}含着${player_name}的肉棒越发上头，`;
        if (era.get(`tequip:${target}:11`) && era.get(`tequip:${target}:13`)) {
          await era.print(
            `${target_name}含着${player_name}的肉棒越发上头，两穴里的蠕虫疯狂钻动，她手下自慰的动作更是毫不收敛。`,
          );
        } else if (era.get(`tequip:${target}:11`)) {
          await era.print(
            mouth_front_4651 + `私处里的蠕虫剧烈蠕动，刺激得她自慰的动作越来越猛。`,
          );
        } else if (era.get(`tequip:${target}:13`)) {
          await era.print(
            mouth_front_4651 + `后庭里的肛门虫持续顶撞，她彻底放开手脚激烈自慰。`,
          );
        } else {
          await era.print(mouth_front_4651 + `手指在腿间飞快揉弄，自慰越发忘我。`);
        }
        await era.printAndWait(
          `「一边自己抠弄一边含着大肉棒，这买卖可真够划算……哈啊${heart(1)}」`,
        );
        await era.printAndWait(
          `（啧，光靠手指根本解不了馋${heart(1)}真想直接把这根大家伙塞进底下狠干一顿${heart(1)}）`,
        );
        // CFLAG:361  = 5（变量语义：CFLAG 族，361）
        kojo.口交时自慰 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.口交时自慰 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「快给我舔舔……${heart(1)}哈啊，嘴里含着你、底下自己弄，爽得脑子都要化了${heart(1)}」`,
        );
        // 同型（ELSEIF/ELSE 三支）
        const tongue_front_4667 = `${target_name}灵巧的舌尖卷住${player_name}的肉棒，`;
        if (era.get(`tequip:${target}:11`) && era.get(`tequip:${target}:13`)) {
          await era.print(
            `${target_name}灵巧的舌尖卷住${player_name}的肉棒，任由两穴里的蠕虫翻涌，腰身跟着晃个不停。`,
          );
        } else if (era.get(`tequip:${target}:11`)) {
          await era.print(
            tongue_front_4667 + `任由私处里的蠕虫往深处钻，腰身不受控地前后摆动。`,
          );
        } else if (era.get(`tequip:${target}:13`)) {
          await era.print(
            tongue_front_4667 + `任由后庭里的肛门虫不断刺激，腰肢跟着一阵阵发颤。`,
          );
        } else {
          await era.print(tongue_front_4667 + `手指熟练地拨弄着湿润的花唇，一刻也没停歇。`);
        }
        await era.printAndWait(
          `「唔咕……哈啊……别忍了，快点……唔咕噜${heart(1)}」`,
        );
        await era.printAndWait(
          `（一边自慰一边品尝这根肉棒实在太上头了……${sc()}嘴里早等着你射进来了${heart(1)}）`,
        );
        // CFLAG:361  = 4（变量语义：CFLAG 族，361）
        kojo.口交时自慰 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.口交时自慰 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「${scf()}、${sc()}才不是自愿这么干的……别瞎得意……唔咕、哈啊……」`,
        );
        // 同型（ELSEIF/ELSE 三支）
        const serve_front_4683 = `${target_name}按吩咐含着${player_name}的肉棒，`;
        if (era.get(`tequip:${target}:11`) && era.get(`tequip:${target}:13`)) {
          await era.print(
            `${target_name}按吩咐含着${player_name}的肉棒，两穴里的蠕虫钻动不停，她手下的自慰反而越做越急。`,
          );
        } else if (era.get(`tequip:${target}:11`)) {
          await era.print(
            serve_front_4683 + `私处里的蠕虫持续作乱，她手下的自慰动作越来越快。`,
          );
        } else if (era.get(`tequip:${target}:13`)) {
          await era.print(
            serve_front_4683 + `后庭里的肛门虫来回翻滚，逼得她加快了自慰的手速。`,
          );
        } else {
          await era.print(serve_front_4683 + `手指在腿间打着圈，动作比嘴上诚实得多。`);
        }
        await era.printAndWait(`「唔咕……哈啊……啧，别乱顶喉咙……唔！」`);
        await era.printAndWait(`（见鬼，${sc()}怎么连这种荒唐活计都干得越来越顺手了……）`);
        // CFLAG:361  = 3（变量语义：CFLAG 族，361）
        kojo.口交时自慰 = 3;
      } else if (kojo.口交时自慰 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「逼着${sc()}干这种下流勾当，你也就这点恶趣味了……唔咕！」`,
        );
        // 同型（ELSEIF/ELSE 三支）
        const serve_front_4699 = `${target_name}冷着眼含住${player_name}的肉棒，`;
        if (era.get(`tequip:${target}:11`) && era.get(`tequip:${target}:13`)) {
          await era.print(
            `${target_name}冷着眼含住${player_name}的肉棒，两穴里的蠕虫胡乱冲撞，手上的自慰被迫越做越急。`,
          );
        } else if (era.get(`tequip:${target}:11`)) {
          await era.print(
            serve_front_4699 + `私处里的蠕虫疯狂扭动，她咬着牙继续手上的动作。`,
          );
        } else if (era.get(`tequip:${target}:13`)) {
          await era.print(
            serve_front_4699 + `后庭里的肛门虫不断钻营，她沉着脸继续自慰。`,
          );
        } else {
          await era.print(serve_front_4699 + `满腹火气地继续抚弄自己。`);
        }
        // CFLAG:361  = 2（变量语义：CFLAG 族，361）
        kojo.口交时自慰 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 126) {
    const _rod_126 = player_rod_mode();
    if (_rod_126 !== 'penis') {
      return await speak_rod_branch_K6(126, _rod_126, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.手搓口交 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `「憋着给谁看呢？别客气，干脆全射进${sc()}嘴里算了${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}说着便用舌尖勾住龟头打转，手掌则攥紧根部飞快撸动。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(
          `「溅得满手都是可太浪费了，${sc()}的嘴还空着呢，记得往里射满啊${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}用舌头紧紧卷住茎身，手掌合拢在根部来回套弄。`,
        );
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(`「嘴上含着、手下搓着，这样效率才高嘛，行了吧？」`);
        await era.printAndWait(
          `${target_name}张嘴吮住${player_name}的肉棒，同时握住根部有板有眼地套弄起来。`,
        );
      } else {
        await era.printAndWait(`「让人这么又舔又搓，你就这么点出息吗？」`);
        await era.printAndWait(
          `${target_name}冷嘲一句，还是不得不含住${player_name}的肉棒，伸手替他撸动。`,
        );
      }
      // CFLAG:TARGET:362  = 1（变量语义：CFLAG 族，TARGET:362）
      kojo.手搓口交 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.手搓口交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「快点射出来啊！全灌进${sc()}嘴里，一滴都别浪费${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}眼神发亮，舌尖灵巧地舔着马眼，手掌牢牢攥住根部猛搓。`,
        );
        await era.printAndWait(
          `「偏要憋着不射？哼，我倒要看看你能硬撑到几时${heart(1)}唔咕、哈啊${heart(1)}」`,
        );
        // CFLAG:362  = 5（变量语义：CFLAG 族，362）
        kojo.手搓口交 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.手搓口交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「光弄脏手哪够本，${sc()}嘴里也等着收货呢，别小气啊${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}舌尖缠着肉棒细细舔舐，五指贴紧根部熟练地套弄。`,
        );
        await era.printAndWait(
          `「这样伺候够卖力了吧${heart(1)}嘶……弄得${sc()}自己浑身都发烫了${heart(1)}」`,
        );
        // CFLAG:362  = 4（变量语义：CFLAG 族，362）
        kojo.手搓口交 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.手搓口交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「行了，边吸边撸，省得你嫌我偷懒。」`);
        await era.printAndWait(
          `${target_name}含住${player_name}的肉棒用力一吸，手掌顺势在根部上下搓动。`,
        );
        // CFLAG:362  = 3（变量语义：CFLAG 族，362）
        kojo.手搓口交 = 3;
      } else if (kojo.手搓口交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「折腾出这种花样，你看着就这么痛快吗！」`);
        await era.printAndWait(
          `${target_name}翻了个白眼，含着${player_name}的肉棒机械地上下撸动。`,
        );
        // CFLAG:362  = 2（变量语义：CFLAG 族，362）
        kojo.手搓口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 127) {
    const _rod_127 = player_rod_mode();
    if (_rod_127 !== 'penis') {
      return await speak_rod_branch_K6(127, _rod_127, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.真空口交 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「唔咕噜……哈啊，吸得你发抖了吧……嗯咕${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}舔了舔嘴角，猛地收紧双颊吸住${player_name}的肉棒，发出响亮而下流的水声。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(
          `「唔咕……哈啊，看你还能撑多久……嗯呜${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}眼尾带笑，含着肉棒故意弄出暧昧的吸吮声，明目张胆地撩拨着你。`,
        );
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(`「一大半都塞进来了……唔咕，别乱顶啊……哈啊……」`);
      } else {
        await era.printAndWait(`「唔咕……咳、顶到喉咙了……唔咕！」`);
      }
      // CFLAG:TARGET:363  = 1（变量语义：CFLAG 族，TARGET:363）
      kojo.真空口交 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.真空口交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「别想逃……哈啊、唔咕${heart(1)}榨干你才算数……唔咕噜${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}狠狠缩紧口腔，用真空般的吸力死死裹住${player_name}的肉棒来回吞吐。`,
        );
        await era.printAndWait(
          `「唔咕噜${heart(1)}哈啊……味道真上头${heart(1)}再来点啊${heart(1)}」`,
        );
        // CFLAG:363  = 5（变量语义：CFLAG 族，363）
        kojo.真空口交 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.真空口交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔咕噜……哈啊，舒服得腰都软了吧……嗯呜${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}像是上了瘾般紧含着肉棒不放，故意放慢又猛吸，眼神满是促狭。`,
        );
        await era.printAndWait(
          `「根本停不下来了${heart(1)}就这么吸到你交粮为止吧${heart(1)}唔咕、哈啊${heart(1)}」`,
        );
        // CFLAG:363  = 4（变量语义：CFLAG 族，363）
        kojo.真空口交 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.真空口交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「吞得这么深……唔咕，你这家伙真够不老实的……哈啊……」`);
        await era.printAndWait(
          `${target_name}的舌尖贴着肉棒来回游走，口腔里传出黏腻响亮的吸吮声。`,
        );
        // CFLAG:363  = 3（变量语义：CFLAG 族，363）
        kojo.真空口交 = 3;
      } else if (kojo.真空口交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔咕……呜、太深了……唔咕！」`);
        await era.printAndWait(
          `${target_name}眼角泛着生理性的水光，硬着头皮吸吮肉棒，嘴边溢出一连串濡湿声响。`,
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
      return await speak_rod_branch_K6(69, _rod_69, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.六九式 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `「${sc()}下头早湿透了，你这根家伙也硬得够劲嘛${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}晃着胯骨，毫不客气地把湿淋淋的小穴压上${player_name}的脸。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(
          `「啧，摆成这种下流姿势……${scf()}、${sc()}才不是为了伺候你……哈啊${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}嘴上嫌弃，胯间却老实凑到${player_name}唇边，伴着低哼俯头含住了肉棒。`,
        );
        await era.printAndWait(`「唔咕……别光顾着乱舔……嗯啊${heart(1)}」`);
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(`「行了行了，舔够本就差不多收手吧……再闹下去真忍不住了！」`);
        await era.printAndWait(
          `${target_name}被下身传来的舔弄激得背脊发颤，咬着唇俯头用舌尖卷住肉棒。`,
        );
      } else {
        await era.printAndWait(
          `「停手！舌头再乱钻，我可真往这根家伙上下嘴咬了啊！」`,
        );
        await era.printAndWait(
          `${target_name}被腿间的湿热舔得后背一绷，怒哼一声，被迫张嘴舔舐起眼前的肉棒。`,
        );
      }
      // CFLAG:TARGET:364  = 1（变量语义：CFLAG 族，TARGET:364）
      kojo.六九式 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.六九式 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「${sc()}这儿湿得直淌水，你那根也硬得发烫，刚好扯平${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}眯起眼，慢条斯理地摆动臀部，将秘穴紧贴在${player_name}口鼻间磨蹭。`,
        );
        await era.printAndWait(
          `「唔咕……下头被舔得发麻……哈啊${heart(1)}再深点，我嘴里也加把劲${heart(1)}」`,
        );
        // CFLAG:364  = 5（变量语义：CFLAG 族，364）
        kojo.六九式 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.六九式 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「喂，再这么欺负我，当心我真拿牙磕你啊……哈啊${heart(1)}唔嗯${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}嘴上放着狠话，胯下却主动贴近${player_name}的唇舌，发着软哼替他口交。`,
        );
        await era.printAndWait(
          `「别、别死盯着那一点舔啊……哈呜${heart(1)}讨厌死了，腰都软了${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}收紧唇瓣包住肉棒，故意弄出响亮的吮吸声反击。`,
        );
        // CFLAG:364  = 4（变量语义：CFLAG 族，364）
        kojo.六九式 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.六九式 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「这个火候已经够狠了……唔、别往里顶啊……哈啊！」`,
        );
        await era.printAndWait(
          `${target_name}的私处被舌尖撬开钻入，冷不防泄出一声惊喘。`,
        );
        await era.printAndWait(`「唔咕……既然都干到这份上了，干脆再狠点算了……呼啊……」`);
        // CFLAG:364  = 3（变量语义：CFLAG 族，364）
        kojo.六九式 = 3;
      } else if (kojo.六九式 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「滚开！再拿舌头胡乱招惹我，我真一口咬下去信不信！」`,
        );
        await era.printAndWait(
          `${target_name}被腿间传来的刺激弄得浑身绷紧，咬着牙勉强凑嘴舔了舔肉棒。`,
        );
        await era.printAndWait(`「唔……呸，混账东西！」`);
        // CFLAG:364  = 2（变量语义：CFLAG 族，364）
        kojo.六九式 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 124) {
    const _rod_124 = player_rod_mode();
    if (_rod_124 !== 'penis') {
      return await speak_rod_branch_K6(124, _rod_124, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.深喉 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `肉棒一路顶进${target_name}喉咙深处，她湿滑的舌头非但不退，反而死死缠住茎身来回刮擦。`,
        );
        await era.printAndWait(
          `「唔咕……顶得够深的啊${heart(1)}哈呜……再往里捅也吞得下${heart(1)}唔咕噜${heart(1)}」`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(
          `${target_name}眼尾弯着笑意，主动松开喉管，把整根肉棒一路迎进深处。`,
        );
        await era.printAndWait(
          `「唔咕……咕噜……吞到底了呢${heart(1)}舒服吧……唔咕噜${heart(1)}」`,
        );
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(`「唔咕……咕噜……啧，卡得真满……嗯咕……」`);
        await era.printAndWait(
          `${target_name}鼻息变得粗重，硬是将肉棒深吞进喉口，舌尖贴着茎身滑动。`,
        );
      } else {
        await era.printAndWait(
          `「喂，别往喉咙里硬捅……咳、唔咕！」`,
        );
        await era.printAndWait(
          `${target_name}眉心拧紧，强忍着呕意，极不情愿地把肉棒吞进咽喉。`,
        );
      }
      // CFLAG:TARGET:365  = 1（变量语义：CFLAG 族，TARGET:365）
      kojo.深喉 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.真空口交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `肉棒径直抵住${target_name}咽喉最深处，她灵巧的舌头卷着茎身疯狂舔弄。`,
        );
        await era.printAndWait(
          `「唔咕……别收手啊${heart(1)}顶进喉咙里又呛又爽${heart(1)}唔咕噜${heart(1)}」`,
        );
        await era.printAndWait(
          `（哈啊，整根吞进喉咙里才叫痛快${heart(1)}干脆连食道都一块儿操开算了${heart(1)}）`,
        );
        // CFLAG:365  = 5（变量语义：CFLAG 族，365）
        kojo.深喉 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.真空口交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}神色从容地放松咽喉，顺势将肉棒连根吞了进去。`,
        );
        await era.printAndWait(
          `「唔咕……咕噜……看我吞得多乖${heart(1)}回头可得记你一笔赏钱${heart(1)}」`,
        );
        await era.printAndWait(
          `（这根大家伙从里到外都是${sc()}的猎物，谁也别想沾边${heart(1)}）`,
        );
        // CFLAG:365  = 4（变量语义：CFLAG 族，365）
        kojo.深喉 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.真空口交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔咕……咕噜……别乱顶了……嗯呜……」`);
        await era.printAndWait(
          `${target_name}从鼻腔里喘着粗气，任由肉棒在自己喉间缓慢进出。`,
        );
        await era.printAndWait(`她几次压下翻涌的干呕感，硬撑着一口气继续吞吐伺候。`);
        // CFLAG:365  = 3（变量语义：CFLAG 族，365）
        kojo.深喉 = 3;
      } else if (kojo.真空口交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「行、行了……这种脏活我做就是，别硬按着头……唔咕！」`,
        );
        await era.printAndWait(`${target_name}冷着眼把肉棒勉强含进嘴里。`);
        // CFLAG:365  = 2（变量语义：CFLAG 族，365）
        kojo.深喉 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 80) {
    const _rod_80 = player_rod_mode();
    if (_rod_80 !== 'penis') {
      return await speak_rod_branch_K6(80, _rod_80, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.强制口交 === 0) {
      mark_first_played();
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `「下手真够野蛮的啊${heart(1)}抓头发抓得头皮都疼了……唔、哈啊！」`,
        );
        await era.printAndWait(
          `${target_name}嘴上抱怨着，眼底却亮得发邪，对${player_name}粗暴的顶撞颇为受用。`,
        );
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(
          `「拿${sc()}的嘴当泄欲工具使唤，你可真不客气啊……唔咕！」`,
        );
        await era.printAndWait(
          `${target_name}被死死扣住后脑，肉棒毫不留情地凿进咽喉，呛得她直翻眼白。`,
        );
      } else if (
        (era.get(`mark:${target}:2`) || 0) >= 2 &&
        (era.get(`mark:${target}:3`) || 0) === 3 &&
        (era.get(`talent:${target}:85`) || 0) === 0 &&
        (era.get(`talent:${target}:76`) || 0) === 0
      ) {
        await era.printAndWait(
          `「放手！敢拿这根脏玩意儿硬塞进${sc()}嘴里，我一口给你咬断……唔咕！」`,
        );
        await era.printAndWait(
          `${target_name}的脑袋被牢牢按死，肉棒在她的喉腔里蛮横地来回抽插。`,
        );
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(
          `「唔咕……咳、慢点！还打算捅几下啊……唔咕！」`,
        );
        await era.printAndWait(`肉棒直抵${target_name}喉咙深处反复撞击，逼得她肩背发抖。`);
      } else {
        await era.printAndWait(
          `「停下……喉咙要被捅穿了……唔咕、混账！」`,
        );
        await era.printAndWait(`${target_name}脸色涨红，狼狈地承受着在咽喉里横冲直撞的肉棒。`);
      }
      // CFLAG:TARGET:381  = 1（变量语义：CFLAG 族，TARGET:381）
      kojo.强制口交 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.强制口交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${player_name}一把攥住${target_name}的后脑，大开大合地挺腰，把她的口腔当成泄欲器狠狠抽插。`,
        );
        await era.printAndWait(
          `「唔咕……哈啊${heart(1)}狠点捅进来${heart(1)}唔咕噜噜${heart(1)}」`,
        );
        await era.printAndWait(
          `早尝过甜头的${target_name}眼角噙着生理泪水，唇边却勾着近乎疯狂的笑。`,
        );
        // CFLAG:381  = 6（变量语义：CFLAG 族，381）
        kojo.强制口交 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.强制口交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「喂！说动粗就动粗，也不提前打声招呼……唔咕${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}喉管被一路顶穿，眼尾泛红，目光里透出藏不住的媚意。`,
        );
        await era.printAndWait(
          `「唔咕……拿${sc()}的嘴撒火挺痛快吧${heart(1)}别停，继续……唔咕${heart(1)}」`,
        );
        // CFLAG:381  = 5（变量语义：CFLAG 族，381）
        kojo.强制口交 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) >= 2 &&
        (era.get(`mark:${target}:3`) || 0) === 3 &&
        (era.get(`talent:${target}:85`) || 0) === 0 &&
        (era.get(`talent:${target}:76`) || 0) === 0 &&
        (kojo.强制口交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔咕！松开脸……你这畜生，信不信我真下死口咬断……唔咕！」`,
        );
        await era.printAndWait(
          `${target_name}拼命甩头反抗，却被捏住鼻子强迫张嘴，只能眼睁睁忍受肉棒在口中肆虐。`,
        );
        await era.printAndWait(
          `「唔咕……咳、喘不上气了……唔啊啊！」`,
        );
        // CFLAG:381  = 4（变量语义：CFLAG 族，381）
        kojo.强制口交 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.强制口交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `粗硬的肉棒死死卡在${target_name}喉咙深处，让她连躲闪的余地都没有。`,
        );
        await era.printAndWait(
          `「再、再这么往死里捅，真要吐你一身了……唔咕！」`,
        );
        // CFLAG:381  = 3（变量语义：CFLAG 族，381）
        kojo.强制口交 = 3;
      } else if (kojo.强制口交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「我老实张嘴行了吧，快点折腾完收工……唔、唔咕！」`,
        );
        await era.printAndWait(
          `${target_name}紧皱眉头，咬牙忍耐着喉咙深处毫不留情的抽送。`,
        );
        // CFLAG:381  = 2（变量语义：CFLAG 族，381）
        kojo.强制口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 87) {
    if (kojo.穿环 === 0) {
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        if (chara(target).train.穿环状态 & P) {
          if (P === 1) {
            await era.printAndWait(
              `「乳头上多这么个亮闪闪的铁环，拉扯起来准够劲啊${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}咬牙忍过乳头穿刺的锐痛，嘴角很快扬起兴奋的弧度。`,
            );
          } else if (P === 2) {
            await era.printAndWait(
              `「哼，打个脐环倒挺时髦。怎么，往后打算让我天天穿露脐装晃悠？」`,
            );
            await era.printAndWait(
              `${target_name}眯眼忍住肚脐传来的刺痛，低头打量着金属光泽，神色颇为满意。`,
            );
          } else if (P === 4) {
            await era.printAndWait(
              `「连阴唇都穿了环……啧，${sc()}光是走两步怕是都能蹭出感觉来${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}顶着私处传来的辣痛，眼底却烧起掩不住的兴奋。`,
            );
          } else if (P === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              0 ||
              era.get(`talent:${target}:122`) ||
              0
            ) {
              await era.printAndWait(
                `「把这根大家伙用穿环装饰得这么好看，眼光倒挺毒辣，谢了啊${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}强忍着肉棒穿刺的剧痛，脸上反倒挂着挑衅般的愉悦。`,
              );
            } else {
              await era.printAndWait(
                `「这么精致的环扣在花核上……轻轻一碰就麻得要命啊${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}忍过阴蒂穿刺的刺痛，腿根暗暗发紧，神情透着亢奋。`,
              );
            }
          } else if (P === 16) {
            await era.printAndWait(
              `「哦？舌头上钉了环，回头给你口交的时候准能把你磨得叫出声来${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}忍着舌尖的痛楚卷了卷舌环，眼神满是盘算。`,
            );
          } else if (P === 32) {
            await era.printAndWait(
              `「这枚唇环跟我这张嘴还真配，看着就够带刺${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}饶有兴致地伸出舌尖，反复舔过刚穿好的唇环。`,
            );
          } else if (P === 64) {
            await era.printAndWait(`「啧，鼻子上打环……这也太像牵牲口的样式了吧。」`);
            await era.printAndWait(
              `${target_name}难得有些别扭地撇过脸，不太情愿让你盯着她鼻尖的环看。`,
            );
          }
        } else {
          await era.printAndWait(`${target_name}指尖轻叩着先前穿环的部位，神色若有所思。`);
        }
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        if (chara(target).train.穿环状态 & P) {
          if (P === 1) {
            await era.printAndWait(
              `「戴在胸口的环倒是挺亮眼……要是有朝一日换成订婚戒指，那买卖才算真划算呢${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}忍着乳头穿刺的刺痛，低头盯着反光的乳环，嘴角浮起算计又甜腻的笑。`,
            );
          } else if (P === 2) {
            await era.printAndWait(`「打在肚脐上啊……挑的款式倒还算衬我，算你有点眼光。」`);
            await era.printAndWait(`${target_name}低头用指腹摩挲着脐环边缘，眼神透着几分得意。`);
          } else if (P === 4) {
            await era.printAndWait(
              `「在那种私密地方打环，${scf()}、${sc()}回头连路都走不稳了，你可得负责！」`,
            );
            await era.printAndWait(
              `${target_name}嘴上娇嗔着找茬，身体却诚实地泛起热意。`,
            );
          } else if (P === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              0 ||
              era.get(`talent:${target}:122`) ||
              0
            ) {
              await era.printAndWait(
                `「把我的肉棒装扮得这么招摇，这份手艺我可记在账上了！」`,
              );
              await era.printAndWait(
                `${target_name}低头看着肉棒上的金属环，呼吸骤然变得滚烫急促。`,
              );
            } else {
              await era.printAndWait(
                `「连最敏感的地方都打上你的记号了……${scf()}、${sc()}这下可真赖定魔王大人了${heart(1)}」`,
              );
              await era.printAndWait(`${target_name}耳根发红，却大大方方扬起下巴笑着挑衅。`);
            }
          } else if (P === 16) {
            await era.printAndWait(
              `「喂，魔王大人，过来亲一口试试？顺便验验${sc()}这枚新舌环的成色啊。」`,
            );
            await era.printAndWait(
              `${target_name}故意探出带着金属环的舌尖，朝${player_name}勾了勾眼神。`,
            );
          } else if (P === 32) {
            await era.printAndWait(
              `「哼哼，我在外头闯荡时也见过把唇环当潮流的，戴我脸上可比她们顺眼多了。」`,
            );
            await era.printAndWait(
              `${target_name}对着空气勾起嘴角，用舌尖拨弄着新穿的唇环。`,
            );
          } else if (P === 64) {
            await era.printAndWait(`「讨厌，非要挑鼻子穿环，显得多掉价啊。」`);
            await era.printAndWait(
              `${target_name}别扭地侧过脸，故意不让你细看她鼻上的金属环。`,
            );
          }
        } else {
          await era.printAndWait(`${target_name}抬手轻轻碰了碰原本戴环的位置。`);
        }
      } else {
        if (chara(target).train.穿环状态 & P) {
          if (P === 1) {
            await era.printAndWait(
              `「疯子！拿针往${sc()}乳头上穿铁环，这笔账我记死你了！」`,
            );
            await era.printAndWait(
              `乳头穿刺的剧痛与屈辱一齐涌上来，${target_name}眼眶发红，硬是逼出了泪水。`,
            );
          } else if (P === 2) {
            await era.printAndWait(`「嘶……权当是戴了个俗气的饰品，疼死我了……」`);
            await era.printAndWait(`${target_name}捂着渗血的肚脐咬牙硬撑，眼角止不住泛起水光。`);
          } else if (P === 4) {
            await era.printAndWait(
              `「连那儿都要打环？！你这混账……${sc()}早晚要你好看！」`,
            );
            await era.printAndWait(
              `阴唇穿刺带来的剧痛让${target_name}浑身发抖，屈辱的泪水顺着脸颊滑落。`,
            );
          } else if (P === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              0 ||
              era.get(`talent:${target}:122`) ||
              0
            ) {
              await era.printAndWait(
                `「嘶……凭什么拿这种东西糟蹋我这里……」`,
              );
              await era.printAndWait(
                `肉棒被穿刺的痛楚与羞辱让${target_name}咬破了嘴唇，泪水夺眶而出。`,
              );
            } else {
              await era.printAndWait(
                `「混蛋……往这种地方钉铁环，你是存心毁了我吗！」`,
              );
              await era.printAndWait(
                `阴蒂穿刺的剧痛直冲头顶，${target_name}浑身发颤，泪水止不住地往下掉。`,
              );
            }
          } else if (P === 16) {
            await era.printAndWait(
              `「松、松手……舌头疼死了，我闭嘴还不行吗……」`,
            );
            await era.printAndWait(`${target_name}舌尖肿胀含着金属环，连骂人的话都说不利索。`);
          } else if (P === 32) {
            await era.printAndWait(`「连嘴唇都不放过，你可真够狠的……」`);
            await era.printAndWait(
              `${target_name}摸着渗血的唇环，眼中滚落不甘的泪珠。`,
            );
          } else if (P === 64) {
            await era.printAndWait(
              `「${scf()}、${sc()}又不是给你牵着走的牲口！混账！」`,
            );
            await era.printAndWait(
              `${target_name}满脸屈辱地狠狠甩开头，不肯让你看见她穿了环的鼻子，气得失声痛哭。`,
            );
          }
        } else {
          await era.printAndWait(`${target_name}面无表情地按了按原先穿环的疤口。`);
        }
      }
      // CFLAG:TARGET:348  = 1（变量语义：CFLAG 族，TARGET:348）
      kojo.穿环 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.穿环 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (chara(target).train.穿环状态 & P) {
          if (P === 1) {
            await era.printAndWait(
              `「这枚乳环越看越顺眼，待会儿记得多拽两下试试手感${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}挺起胸膛迎着穿刺的锐痛，脸上满是扭曲的得意。`,
            );
          } else if (P === 2) {
            await era.printAndWait(
              `「不错嘛，配这枚脐环，以后穿露脐装出门准能勾走不少眼珠子。」`,
            );
            await era.printAndWait(
              `${target_name}忍过肚脐穿刺的刺痛，低头端详着金属环，笑得颇为张扬。`,
            );
          } else if (P === 4) {
            await era.printAndWait(
              `「底下打满这种环，${sc()}往后怕是只能找你这种变态搭伙过日子了${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}顶着阴唇穿刺的痛楚轻笑出声，眼底满是跃跃欲试的兴奋。`,
            );
          } else if (P === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              0 ||
              era.get(`talent:${target}:122`) ||
              0
            ) {
              await era.printAndWait(
                `「把我的肉棒用穿环装饰得这么好看，算你识货，谢了啊${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}咬唇忍过穿刺的剧痛，神情却亢奋得发亮。`,
              );
            } else {
              await era.printAndWait(
                `「这么精致的小环套在阴蒂上，光听着金属轻响就让人腿软了${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}忍住花核传来的锐痛，喘息却越来越急，显然乐在其中。`,
              );
            }
          } else if (P === 16) {
            await era.printAndWait(
              `「有了这枚舌环，待会儿给你口交可得小心别泄得太快啊${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}顶着舌头的痛感，得意地晃了晃舌尖上的金属环。`,
            );
          } else if (P === 32) {
            await era.printAndWait(
              `「哼，这枚唇环跟我这张毒嘴还真般配${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}漫不经心地用舌尖拨弄着唇上的金属环。`,
            );
          } else if (P === 64) {
            await era.printAndWait(
              `「喂，鼻子上挂个环……你老实说，是不是显得我更有味道了？」`,
            );
            await era.printAndWait(`${target_name}嘴上装作无所谓，指尖却略带局促地摸了摸鼻环。`);
          }
        } else {
          await era.printAndWait(`${target_name}伸手摸了摸原先穿环的地方，神色平静。`);
        }
        // CFLAG:348  = 4（变量语义：CFLAG 族，348）
        kojo.穿环 = 4;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.穿环 <= 2 || game.kojo.口上开关 === 2)
      ) {
        if (chara(target).train.穿环状态 & P) {
          if (P === 1) {
            await era.printAndWait(
              `「魔王大人，两边都穿好了，以后想怎么捏怎么拽都随你的便${heart(1)}」`,
            );
            await era.printAndWait(`${target_name}故意挺了挺胸，让胸前两枚乳环轻轻晃动反光。`);
          } else if (P === 2) {
            await era.printAndWait(`「脐环戴起来倒挺衬肤色，算你挑东西没走眼。」`);
            await era.printAndWait(`${target_name}指尖绕着肚脐上的金属环轻轻打转，嘴角微扬。`);
          } else if (P === 4) {
            await era.printAndWait(
              `「连这儿都让你挂上专属记号了，以后除了魔王大人，谁还敢碰我呀${heart(1)}」`,
            );
            await era.printAndWait(`${target_name}低头凝视着闪亮的阴环，眼底浮起志在必得的笑意。`);
          } else if (P === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              0 ||
              era.get(`talent:${target}:122`) ||
              0
            ) {
              await era.printAndWait(
                `${maybe_opener('profile', target, 0.15)}「把我这根装点得这么显眼，谢啦，回头一定好好报答你！」`,
              );
              await era.printAndWait(
                `${target_name}看着肉棒上泛冷光的环，呼吸骤然变得灼热。`,
              );
            } else {
              await era.printAndWait(
                `「连花核都让你穿了环，魔王大人，这笔风流债你可得认账啊${heart(1)}」`,
              );
              await era.printAndWait(`${target_name}脸颊泛红，却笑得理直气壮，眼神直勾勾盯着你。`);
            }
          } else if (P === 16) {
            await era.printAndWait(
              `「魔王大人，别光看着呀，过来和${sc()}亲一口，尝尝这新舌环的滋味。」`,
            );
            await era.printAndWait(
              `${target_name}俏皮地吐出戴环的舌尖，朝${player_name}挑了挑眉。`,
            );
          } else if (P === 32) {
            await era.printAndWait(
              `「哼，我早就知道戴唇环很显气质，怎么样，是不是比平时更勾人？」`,
            );
            await era.printAndWait(
              `${target_name}唇角带笑，用舌尖轻轻顶着刚穿好的唇环。`,
            );
          } else if (P === 64) {
            await era.printAndWait(`「偏要在鼻子上打环，你这恶趣味真让人头疼。」`);
            await era.printAndWait(
              `${target_name}哼了一声扭过头，不肯让你细看她鼻尖的环。`,
            );
          }
        } else {
          await era.printAndWait(`${target_name}指腹轻轻擦过先前留下的环孔。`);
        }
        // CFLAG:348  = 3（变量语义：CFLAG 族，348）
        kojo.穿环 = 3;
      } else if (kojo.穿环 <= 1 || game.kojo.口上开关 === 2) {
        if (chara(target).train.穿环状态 & P) {
          if (P === 1) {
            await era.printAndWait(
              `「住手！敢对${sc()}乳头动这种手脚，我迟早加倍还回来！」`,
            );
            await era.printAndWait(
              `乳头穿刺的剧痛与屈辱让${target_name}眼眶通红，泪水不受控地滚落。`,
            );
          } else if (P === 2) {
            await era.printAndWait(`「嘶……不过是个肚脐环罢了，疼是真疼……」`);
            await era.printAndWait(`${target_name}咬紧牙关忍着肚脐的刺痛，眼角还是渗出了泪花。`);
          } else if (P === 4) {
            await era.printAndWait(
              `「往阴唇上穿环？！疯子……${sc()}绝对不会放过你！」`,
            );
            await era.printAndWait(
              `私处穿刺带来的剧痛和屈辱，逼得${target_name}流下愤怒的泪水。`,
            );
          } else if (P === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              0 ||
              era.get(`talent:${target}:122`) ||
              0
            ) {
              await era.printAndWait(
                `「嘶……为什么要这么折腾我这里……」`,
              );
              await era.printAndWait(
                `肉棒被硬生生穿环的剧痛让${target_name}脸色发白，屈辱地掉下泪来。`,
              );
            } else {
              await era.printAndWait(
                `「混账……把那种地方弄成这样，你安的什么心！」`,
              );
              await era.printAndWait(
                `阴蒂穿刺的剧痛让${target_name}浑身直抖，泪水顺着眼角淌下。`,
              );
            }
          } else if (P === 16) {
            await era.printAndWait(
              `「松、松手……别弄舌头了，我不顶嘴了还不行吗……」`,
            );
            await era.printAndWait(`${target_name}含着新穿的舌环，说话变得含糊不清。`);
          } else if (P === 32) {
            await era.printAndWait(`「连嘴唇都要钉上铁环，你真够绝的……」`);
            await era.printAndWait(
              `${target_name}嘴唇渗着血珠，屈辱的泪水顺着下巴滴落。`,
            );
          } else if (P === 64) {
            await era.printAndWait(
              `「${scf()}、${sc()}不是任你牵着走的牲口！放开！」`,
            );
            await era.printAndWait(
              `${target_name}满心屈辱地偏过头藏起鼻环，终于绷不住失声痛哭。`,
            );
          }
        } else {
          await era.printAndWait(`${target_name}沉默地抚摸着原先穿环的位置。`);
        }
        // CFLAG:348  = 2（变量语义：CFLAG 族，348）
        kojo.穿环 = 2;
      }
    }
    return 0;
  }
}

// dog_kojo_6

async function dog_kojo_6(rand) {
  const {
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
  } = bind_ctx(rand);

  if (era_flag.selectcom === 0) {
    if (kojo.爱抚 === 0) {
      if ((era.get(`mark:${target}:2`) || 0) >= 2) {
        await era.printAndWait(`「……放狗过来？你这算盘打得可真够下作的。」`);
      } else {
        await era.printAndWait(`「滚开！拿条畜生往我身上凑，你就这点出息？」`);
      }
      // CFLAG:301  = 1（变量语义：CFLAG 族，301）
      kojo.爱抚 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:136`) || 0) === 1 &&
        (kojo.爱抚 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「过来，乖乖把舌头伸出来。伺候好了，今天就算头功。」`);
        // CFLAG:301  = 7（变量语义：CFLAG 族，301）
        kojo.爱抚 = 7;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.爱抚 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「毛茸茸的蹭着倒挺顺手，比某些只会动嘴的家伙实在多了。」`);
        // CFLAG:301  = 6（变量语义：CFLAG 族，301）
        kojo.爱抚 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.爱抚 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「拿条狗来试探我？行啊，这笔账我替你记着。」`);
        // CFLAG:301  = 5（变量语义：CFLAG 族，301）
        kojo.爱抚 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.爱抚 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啧……别往我脸上凑，脏死了。」`);
        // CFLAG:301  = 4（变量语义：CFLAG 族，301）
        kojo.爱抚 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 2 &&
        (kojo.爱抚 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「住手！让畜生碰我，你就不怕把货弄脏了掉价？」`);
        // CFLAG:301  = 3（变量语义：CFLAG 族，301）
        kojo.爱抚 = 3;
      } else if (
        (era.get(`mark:${target}:2`) || 0) <= 1 &&
        (kojo.爱抚 <= 1 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「滚远点，蠢狗！再往前蹭我踹断你的肋骨！」`);
        // CFLAG:301  = 2（变量语义：CFLAG 族，301）
        kojo.爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 1) {
    if (kojo.舔阴 === 0) {
      if ((era.get(`talent:${target}:0`) || 0) === 1) {
        await era.printAndWait(`「别把那条脏舌头往里塞！滚开，恶心死了！」`);
      } else {
        await era.printAndWait(`「连那种地方都放狗来舔……你这癖好还真是烂到根里了！」`);
      }
      // CFLAG:302  = 1（变量语义：CFLAG 族，302）
      kojo.舔阴 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:136`) || 0) === 1 &&
        (kojo.舔阴 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「舌头倒刺刮得挺准嘛……继续，别停，谁停我踹谁。」`);
        // CFLAG:302  = 6（变量语义：CFLAG 族，302）
        kojo.舔阴 = 6;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.舔阴 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「轻飘飘的蹭什么，用点劲舔。没吃饭吗？」`);
        // CFLAG:302  = 5（变量语义：CFLAG 族，302）
        kojo.舔阴 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.舔阴 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「……你就在旁边干看着？等会儿这笔账，我得连本带利讨回来。」`);
        // CFLAG:302  = 4（变量语义：CFLAG 族，302）
        kojo.舔阴 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.舔阴 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……别舔那么深，快把它牵走……」`);
        // CFLAG:302  = 3（变量语义：CFLAG 族，302）
        kojo.舔阴 = 3;
      } else if (kojo.舔阴 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「滚开！畜生，把你那张臭嘴从我腿间拿开！」`);
        // CFLAG:302  = 2（变量语义：CFLAG 族，302）
        kojo.舔阴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 5) {
    if (kojo.胸爱抚 === 0) {
      if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「拿爪子乱抓什么！真想看我挂彩，不如你自己动手。」`);
      } else {
        await era.printAndWait(`「住手！把这畜生的爪子按住，抓破皮算谁的？」`);
      }
      // CFLAG:TARGET:306  = 1（变量语义：CFLAG 族，TARGET:306）
      kojo.胸爱抚 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:136`) || 0) === 1 &&
        (kojo.胸爱抚 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「对，就拱那儿，用点劲。能碰着${sc()}，算你这畜生撞大运了。」`);
        // CFLAG:306  = 6（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 6;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.胸爱抚 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「舔得倒挺卖力，行吧，今天便宜这家伙了。可别咬出血。」`);
        // CFLAG:306  = 5（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.胸爱抚 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哼，随它折腾吧。反正你爱看这出戏，我陪你演就是。」`);
        // CFLAG:306  = 4（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 4;
      } else if (
        (era.get(`abl:${target}:1`) || 0) >= 3 &&
        (kojo.胸爱抚 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「啧，又拱上来了。行，我不躲，省得你回头找借口加罚。」`);
        // CFLAG:306  = 3（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 3;
      } else if (kojo.胸爱抚 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「别拿狗爪子往我胸口搭！滚下去！」`);
        // CFLAG:306  = 2（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 6) {
    if (kojo.接吻 === 0 && game.train.初吻与自我口上) {
      if ((era.get(`talent:${target}:136`) || 0) === 1) {
        await era.printAndWait(`「初吻拿去喂狗？哈，够刺激，以后说出去谁敢信。」`);
      } else if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`「初吻赔给一条畜生……算了，反正留着也不能当饭吃。」`);
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「……把我的初吻拿去喂狗？你可真会糟蹋东西。」`);
      } else {
        await era.printAndWait(`「把那张臭嘴拿开！我的初吻哪轮得到一条畜生来抢！」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      kojo.接吻 = 1;
      return 0;
    } else if (kojo.接吻 === 0) {
      if ((era.get(`talent:${target}:136`) || 0) === 1) {
        await era.printAndWait(`「张嘴，舌头伸过来。对，就这么缠着，别光顾着流口水。」`);
      } else if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「满嘴腥味……算了，舌头倒是比人听话。」`);
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「让狗亲嘴？你确定不吃亏？回头我可照样拿这张嘴亲你。」`);
      } else {
        await era.printAndWait(`「跟条狗亲嘴……行，这笔羞辱我一笔一笔给你记账。」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      kojo.接吻 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:136`) || 0) === 1 &&
        (kojo.接吻 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「嗯……再往里伸点。真乖，舌头比某些人利索多了。」`);
        // CFLAG:307  = 6（变量语义：CFLAG 族，307）
        kojo.接吻 = 6;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.接吻 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「又凑过来讨亲了？行吧，反正嘴上沾点腥气又少不了块肉。」`);
        // CFLAG:307  = 5（变量语义：CFLAG 族，307）
        kojo.接吻 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.接吻 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「你非要看我跟它亲？真幼稚，看够了没？」`);
        // CFLAG:307  = 4（变量语义：CFLAG 族，307）
        kojo.接吻 = 4;
      } else if (
        (era.get(`abl:${target}:10`) || 0) >= 2 &&
        (kojo.接吻 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔、别硬撬牙关……把头偏开点……」`);
        // CFLAG:307  = 3（变量语义：CFLAG 族，307）
        kojo.接吻 = 3;
      } else if (kojo.接吻 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「做梦！宁可咬断舌头，我也绝不跟畜生接吻！」`);
        // CFLAG:307  = 2（变量语义：CFLAG 族，307）
        kojo.接吻 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 9) {
    if (kojo.舔肛 === 0) {
      if ((era.get(`talent:${target}:136`) || 0) === 1) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「后头也要舔？鼻子倒灵，想尝就凑近点。」`);
      } else if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`「连后庭都不放过？行啊，只要它受得了这味道，随便。」`);
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「……连那儿都放狗来舔？你的趣味真是越来越偏门了。」`);
      } else {
        await era.printAndWait(`「那种地方也敢凑鼻子过来？信不信我一脚踹碎你的下巴！」`);
      }
      // CFLAG:TARGET:310  = 1（变量语义：CFLAG 族，TARGET:310）
      kojo.舔肛 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:136`) || 0) === 1 &&
        (kojo.舔肛 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哈……舌尖顶进去了，还挺会找地方。再往里钻点。」`);
        // CFLAG:310  = 6（变量语义：CFLAG 族，310）
        kojo.舔肛 = 6;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.舔肛 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「热气直往里灌，痒得慌……行了，别光闻，动舌头。」`);
        // CFLAG:310  = 5（变量语义：CFLAG 族，310）
        kojo.舔肛 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.舔肛 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「嘶……这感觉怪透了。你站那儿看戏很得意是吧？」`);
        // CFLAG:310  = 4（变量语义：CFLAG 族，310）
        kojo.舔肛 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.舔肛 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「唔……别往里顶，快停下……」`);
        // CFLAG:310  = 3（变量语义：CFLAG 族，310）
        kojo.舔肛 = 3;
      } else if (kojo.舔肛 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「滚开！死畜生，谁准你把嘴往那种地方凑的！」`);
        // CFLAG:310  = 2（变量语义：CFLAG 族，310）
        kojo.舔肛 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 21) {
    if (kojo.背后位 === 0) {
      if ((era.get(`talent:${target}:0`) || 0) === 1) {
        if ((era.get(`talent:${target}:136`) || 0) === 1) {
          await era.printAndWait(`「第一次拿来跟野狗配种？哈，够疯，我倒要尝尝是什么滋味。」`);
        } else if ((era.get(`talent:${target}:76`) || 0) === 1) {
          await era.printAndWait(`「第一次就来这种硬货……行，反正早晚要破，便宜这畜生算了。」`);
        } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
          await era.printAndWait(`「连第一次都舍得丢给一条狗？行，算我看走眼了。」`);
        } else {
          await era.printAndWait(`「让条畜生破我的身？做梦！快把它从我背上拖下去！」`);
        }
      } else {
        if ((era.get(`talent:${target}:136`) || 0) === 1) {
          await era.printAndWait(`「从后面压上来了？正好，别磨蹭，直接顶进来。」`);
        } else if ((era.get(`talent:${target}:76`) || 0) === 1) {
          await era.printAndWait(`「让狗从后头干？这账算下来，总觉得吃亏的不是我呢。」`);
        } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「又放狗出来……你是不是觉得我拿你没办法？」`);
        } else {
          await era.printAndWait(`「滚下去！谁准这畜生骑到我背上的！」`);
        }
      }
      // CFLAG:322  = 1（变量语义：CFLAG 族，322）
      kojo.背后位 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:136`) || 0) === 1 &&
        (kojo.背后位 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`${target_name}反手撑稳床面，主动塌下腰迎合身后的猛烈冲撞。`);
          await era.printAndWait(
            `「哈啊……再重一点！别留着，全灌进${sc()}里面来！」`,
          );
          await era.printAndWait(`她回过头冲旁观的你扬起挑衅的冷笑，腰肢摆得更狠了。`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `${target_name}偏头含住${dog_ref(target)}凑过来的湿热舌头，同时稳稳吃下身后的每一次深顶。`,
          );
          await era.printAndWait(`「嗯哼……比人还带劲嘛，真听话。」`);
          await era.printAndWait(
            `她眯起眼享受着贯穿感，神情里半点羞耻也看不见。`,
          );
        } else {
          await era.printAndWait(`${target_name}咬着牙迎着野狗的撞击往后顶去，臀肉拍打声响成一片。`);
          await era.printAndWait(
            `「${sc()}现在就吃这一套，怎么，看傻了？快让它射进来！」`,
          );
          await era.printAndWait(
            `她眼里燃着赤裸的享乐欲，反倒像是自己在驯服身后的野兽。`,
          );
        }
        // CFLAG:322  = 7（变量语义：CFLAG 族，322）
        kojo.背后位 = 7;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.背后位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`${target_name}沉下腰身，干脆利落地把野狗一次次吃进深处。`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「随它撞吧。反正爽到的是我，脸面那玩意儿又不能当饭吃。」`);
        } else {
          await era.printAndWait(`「嘶……顶得倒挺深。畜生就是畜生，不懂什么叫留力。」`);
        }
        // CFLAG:322  = 6（变量语义：CFLAG 族，322）
        kojo.背后位 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.背后位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「看够了没有？非要盯着我被畜生顶，你这嗜好够扭曲的。」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`${target_name}抿紧下唇，侧过眼冷冷瞥了你一眼，却没躲开身后的抽送。`);
        } else {
          await era.printAndWait(`「魔王大人，这出戏你看得舒坦了，等会儿记得给我算赏钱。」`);
        }
        // CFLAG:322  = 5（变量语义：CFLAG 族，322）
        kojo.背后位 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (era.get(`abl:${target}:2`) || 0) >= 3 &&
        (kojo.背后位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「被一条畜生压在下面干……这事要是传出去，我第一个撕烂你的嘴。」`);
        // CFLAG:322  = 4（变量语义：CFLAG 族，322）
        kojo.背后位 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.背后位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……太粗了，别硬往里挤……慢一点……」`);
        // CFLAG:322  = 3（变量语义：CFLAG 族，322）
        kojo.背后位 = 3;
      } else if (kojo.背后位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「滚开！别拿那种脏东西往我身体里捅，畜生！」`);

        // CFLAG:322  = 2（变量语义：CFLAG 族，322）
        kojo.背后位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 27) {
    if (kojo.背后位肛交 === 0) {
      if ((era.get(`talent:${target}:136`) || 0) === 1) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「连后门都一块儿照顾？胃口倒不小，那就别客气，直接顶到底。」`);
      } else if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`「挑后头钻？呵，你这畜生倒挺识货，知道哪儿紧。」`);
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「后门？拿狗去捅那种地方，你是真打算把我折腾散架啊。」`);
      } else {
        await era.printAndWait(`「后面不行！你敢往那儿捅，我拼着断手也要掐死你！」`);
      }
      // CFLAG:TARGET:328  = 1（变量语义：CFLAG 族，TARGET:328）
      kojo.背后位肛交 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:136`) || 0) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.背后位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「哈啊……撑得好满，后穴都被它顶开花了……再用点劲！」`);
        } else {
          await era.printAndWait(
            `「怎么样，${sc()}的后门夹得够紧吧？别光顾着喘，快点射进来！」`,
          );
        }
        // CFLAG:328  = 7（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 7;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.背后位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「啧，后头被撑成这样居然还觉得爽，我这身子真是越来越好打发了。」`);
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「捅得这么狠……行，形状我记住了，下次可没这么便宜你。」`);
        }
        // CFLAG:328  = 6（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.背后位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「胀死了……后穴被条狗塞满，你到底想看我露出什么表情？」`);
        } else {
          await era.printAndWait(`「魔王大人，看归看，这副画面要是敢外传，我可不客气。」`);
        }
        // CFLAG:328  = 5（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.背后位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「后头被硬生生撑开……行，这笔账又厚了一层。」`);
        // CFLAG:328  = 4（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 4;
      } else if (
        (era.get(`abl:${target}:3`) || 0) >= 3 &&
        (kojo.背后位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「嘶……别乱动！后面太紧了，慢点抽……」`);
        // CFLAG:328  = 3（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 3;
      } else if (kojo.背后位肛交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不准碰后面！滚下去，你这发情的臭畜生！」`);
        // CFLAG:328  = 2（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 30) {
    if (kojo.手淫 === 0) {
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`「让我亲手给一条狗撸？呵，你可真会物尽其用。」`);
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「用手伺候一条狗？你确定不是在故意给我添堵？」`);
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「行，照做就是。别站在那儿摆出一副监工的嘴脸。」`);
      } else {
        await era.printAndWait(`「想都别想！谁要去握畜生那种黏糊糊的脏东西！」`);
      }
      // CFLAG:TARGET:331  = 1（变量语义：CFLAG 族，TARGET:331）
      kojo.手淫 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:136`) || 0) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.手淫 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「烫手得很嘛……别急着乱拱，我这就替你挤出来。」`);
        } else {
          await era.printAndWait(`「套弄两下就抖成这样？真好伺候，快点射我一手看看。」`);
        }
        // CFLAG:331  = 7（变量语义：CFLAG 族，331）
        kojo.手淫 = 7;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.手淫 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「满手都是腥臊味……行吧，总比被它硬压在下面省力气。」`);
        } else {
          await era.printAndWait(`「要射就痛快点，我可没工夫陪一条狗在这儿干耗。」`);
        }
        // CFLAG:331  = 6（变量语义：CFLAG 族，331）
        kojo.手淫 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.手淫 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「手也动了，事也办了，魔王大人这下满意了？」`);
        } else {
          await era.printAndWait(`${target_name}冷着脸偏开视线，指节却熟练地加快了套弄。`);
        }
        // CFLAG:331  = 5（变量语义：CFLAG 族，331）
        kojo.手淫 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.手淫 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「手腕都酸了，它居然还硬邦邦的……畜生的精力真够烦人。」`);
        // CFLAG:331  = 4（变量语义：CFLAG 族，331）
        kojo.手淫 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.手淫 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「我已经在撸了，少在旁边指手画脚。」`);
        // CFLAG:331  = 3（变量语义：CFLAG 族，331）
        kojo.手淫 = 3;
      } else if (kojo.手淫 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「松手！拿这种脏东西往我掌心里塞，你还要不要脸！」`);
        // CFLAG:331  = 2（变量语义：CFLAG 族，331）
        kojo.手淫 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 31) {
    if (kojo.口交_奴 === 0) {
      if ((era.get(`talent:${target}:136`) || 0) === 1) {
        await era.printAndWait(`「野兽的粗家伙……行啊，正好试试我这嘴吞不吞得下。」`);
      } else if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`「啧，一股野兽腥味……算了，闭上眼忍忍就过去了。」`);
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「一股腥臊气直冲脑门……你真忍心让我含这玩意儿？」`);
      } else if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(`「行了，用嘴伺候它就行吧？省得你又找茬。」`);
      } else {
        await era.printAndWait(`「咳、呕……拿走！那股臭味熏得我想吐！」`);
      }
      // CFLAG:TARGET:332  = 1（变量语义：CFLAG 族，TARGET:332）
      kojo.口交_奴 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:136`) || 0) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.口交_奴 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「别憋着了，直接往我喉咙里灌吧。这股浓腥味，我早就喝习惯了。」`,
        );
        // CFLAG:332  = 8（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 8;
      } else if (
        (era.get(`talent:${target}:136`) || 0) === 1 &&
        (kojo.口交_奴 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「舌头缠着根部舔，舒服得腿都软了吧？快射吧。」`);
        // CFLAG:332  = 7（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 7;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.口交_奴 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「腥是腥了点，不过粗得够实在……嗯，吞下去倒也不算亏。」`);
        // CFLAG:332  = 6（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 6;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.口交_奴 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「满嘴都是兽腥味……算了，早点让它交货早点收工。」`);
        // CFLAG:332  = 5（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.口交_奴 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「臭死了……不过既然是你吩咐的，我含到底就是，回头记得算赏。」`);
        // CFLAG:332  = 4（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.口交_奴 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「含着舔到它射就行了吧？别按我后脑勺。」`);
        // CFLAG:332  = 3（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 3;
      } else if (kojo.口交_奴 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔呕……滚开！别往我嘴里硬塞！」`);
        // CFLAG:332  = 2（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 34) {
    if (kojo.骑乘位 === 0) {
      if ((era.get(`talent:${target}:0`) || 0) === 1) {
        if ((era.get(`talent:${target}:136`) || 0) === 1) {
          await era.printAndWait(`「让我自己坐上去把第一次交了？哈，够疯，不过主动权归我倒也不错。」`);
        } else if ((era.get(`talent:${target}:76`) || 0) === 1) {
          await era.printAndWait(`「自己骑上去破身？行吧，总比被人按着头强。」`);
        } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
          await era.printAndWait(`「要我亲手坐上去？你可真会挑折磨人的法子。」`);
        } else {
          await era.printAndWait(`「做梦！想让我自己跨到畜生身上，门都没有！」`);
        }
      } else {
        if ((era.get(`talent:${target}:136`) || 0) === 1) {
          await era.printAndWait(`「自己动？求之不得，正好看看是谁把谁榨干。」`);
        } else if ((era.get(`talent:${target}:76`) || 0) === 1) {
          await era.printAndWait(`「骑上去自己扭是吧？行，省得它乱拱弄疼我。」`);
        } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
          await era.printAndWait(`「让我跨在一条狗身上摇腰……你这恶趣味什么时候才到头？」`);
        } else {
          await era.printAndWait(`「少异想天开！让我主动骑畜生，你不如直接杀了我！」`);
        }
      }
      // CFLAG:TARGET:335  = 1（变量语义：CFLAG 族，TARGET:335）
      kojo.骑乘位 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:136`) || 0) === 1 &&
        (kojo.骑乘位 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「魔王大人坐稳看着就行，今天我非把这条狗榨得一滴不剩。」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「看清楚了，这畜生有多粗，我就能吃多深，连根吞进去都面不改色。」`);
        } else {
          await era.printAndWait(`「老实躺着别乱顶，什么时候射，得由我说了算。」`);
        }
        // CFLAG:335  = 7（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 7;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.骑乘位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.printAndWait(`「自己掌握深浅倒挺省心，顶到爽处也不用等谁配合。」`);
        } else if (rand_n(3) === 0) {
          await era.printAndWait(`「要射就赶紧的，我腰酸了可不伺候。」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`${target_name}单手按住野狗宽阔的脊背，腰胯利落地上下套弄起来。`);
        } else {
          await era.printAndWait(`「自己骑在狗身上找乐子……啧，说出去真够丢人的，但确实爽。」`);
        }
        // CFLAG:335  = 6（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.骑乘位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.print(`${target_name}掌心抵着野狗脊背稳住重心，冷眼睨了你一眼，缓慢沉下腰去。`);
        } else if (rand_n(3) === 0) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「盯着看什么？我可是在替你办事，少摆出那副看戏的嘴脸。」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「魔王大人，闭嘴看着就好，敢笑出声我回头有你好受。」`);
        } else {
          await era.printAndWait(`「好烫……骑着畜生居然还起反应，真让人火大。」`);
        }
        // CFLAG:335  = 5（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 5;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (era.get(`abl:${target}:2`) || 0) >= 3 &&
        (kojo.骑乘位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.printAndWait(`「嘶……顶太深了。算了，反正撑都撑开了，早完事早解脱。」`);
        } else if (rand_n(3) === 0) {
          await era.printAndWait(`「别、别乱顶！我自己找角度……唔……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`${target_name}咬紧牙关，动作略显僵硬地上下起伏。`);
        } else {
          await era.printAndWait(`「哼，事已至此，摆谱给谁看呢。」`);
        }
        // CFLAG:335  = 4（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 4;
      } else if (
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        (kojo.骑乘位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.print(`${target_name}被强按着腰胯压了下去，`);
        await era.printAndWait(`「松手！别逼我自己动……」`);
        // CFLAG:335  = 3（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 3;
      } else if (kojo.骑乘位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「休想！让我自己摇腰伺候畜生，你做梦去吧！」`);
        // CFLAG:335  = 2（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 37) {
    if (kojo.肛门侍奉 === 0) {
      if ((era.get(`abl:${target}:16`) || 0) >= 3) {
        await era.printAndWait(`「连狗的后门都要我伺候？行，反正脏的又不是我一个人的脸。」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「开什么玩笑！谁要去碰畜生那种脏地方！」`);
      }
      // CFLAG:TARGET:338  = 1（变量语义：CFLAG 族，TARGET:338）
      kojo.肛门侍奉 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:136`) || 0) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.肛门侍奉 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「收缩得还挺紧嘛……乖乖翘高点，我手指伸进去了。」`);
        // CFLAG:338  = 6（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 6;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.肛门侍奉 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「沦落到给一条狗抠后门，这世道还真是滑稽。」`);
        // CFLAG:338  = 5（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:16`) || 0) >= 5 &&
        (kojo.肛门侍奉 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.print(`「啧，手指居然越来越顺手了，你满意了吧？」`);
        // CFLAG:338  = 4（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 4;
      } else if (
        (era.get(`abl:${target}:16`) || 0) >= 3 &&
        (kojo.肛门侍奉 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「闭嘴，我碰就是了，少在旁边催。」`);
        // CFLAG:338  = 3（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 3;
      } else if (kojo.肛门侍奉 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「别拿那种眼神逼我！死也不碰畜生那种地方！」`);
        // CFLAG:338  = 2（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 43 && era.get(`tequip:${target}:43`)) {
    if (kojo.眼罩 === 0) {
      if ((era.get(`talent:${target}:136`) || 0) === 1) {
        await era.printAndWait(`「蒙眼睛？正好，眼不见心不烦，专心享受这畜生往里顶就够了。」`);
      } else if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(`「遮住眼睛是怕我看穿你那点恶趣味，还是怕我嫌这畜生长得丑？」`);
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「什么都看不见，心里发毛……站近点，别离我太远。」`);
      } else {
        await era.printAndWait(`「拿开！蒙住我的眼，鬼知道这畜生会往哪儿下嘴！」`);
      }
      // CFLAG:TARGET:344  = 1（变量语义：CFLAG 族，TARGET:344）
      kojo.眼罩 = 1;
      return 0;
    } else {
      if (
        (era.get(`talent:${target}:136`) || 0) === 1 &&
        (kojo.眼罩 <= 9 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「黑灯瞎火的反而更刺激嘛，我倒要听听它还能喘出什么花样。」`);
        // CFLAG:TARGET:344  = 10（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 10;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 5 &&
        (kojo.眼罩 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「眼前一黑，皮肉倒敏锐得过分……啧，真让人不爽。」`);
        // CFLAG:TARGET:344  = 9（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 9;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.眼罩 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「什么也看不见，光听那畜生在耳边呼哧呼哧喘，烦透了。」`);
        // CFLAG:TARGET:344  = 8（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 8;
      } else if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (kojo.眼罩 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「蒙着就蒙着吧，反正睁开眼也没什么好风景。」`);
        // CFLAG:TARGET:344  = 7（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 7;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 5 &&
        (kojo.眼罩 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「手别松开。就这一句，听见没有。」`);
        // CFLAG:TARGET:344  = 6（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 6;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.眼罩 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「眼前一片漆黑，只剩热烘烘的兽毛蹭着皮肤……你存心吓唬我吧。」`);
        // CFLAG:TARGET:344  = 5（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 5;
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (kojo.眼罩 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「随你折腾吧，反正横竖都逃不出你手心。」`);
        // CFLAG:TARGET:344  = 4（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 4;
      } else if (
        (era.get(`abl:${target}:21`) || 0) >= 3 &&
        (kojo.眼罩 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「看不见倒省心，免得看着闹心。」`);
        // CFLAG:TARGET:344  = 3（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 3;
      } else if (kojo.眼罩 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「滚开！别拿黑布蒙我眼睛，有本事明着来！」`);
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
      (era.get(`talent:${target}:136`) || 0) === 1 &&
      (kojo.眼罩着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「终于摘了？正好，让我亲眼瞧瞧这畜生被我榨成什么熊样。」`);
      // CFLAG:380  = 4（变量语义：CFLAG 族，380）
      kojo.眼罩着脱 = 4;
    } else if (
      (era.get(`talent:${target}:76`) || 0) === 1 &&
      (kojo.眼罩着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「亮得刺眼……刚才黑漆漆一片，差点连时间都算错。」`);
      // CFLAG:380  = 3（变量语义：CFLAG 族，380）
      kojo.眼罩着脱 = 3;
    } else if (
      (era.get(`talent:${target}:85`) || 0) === 1 &&
      (kojo.眼罩着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「摘下来第一眼就看见这副狼狈场子，你还真贴心啊。」`);
      // CFLAG:380  = 2（变量语义：CFLAG 族，380）
      kojo.眼罩着脱 = 2;
    } else if (kojo.眼罩着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「早该摘了！蒙着眼跟畜生搅在一起，恶心都翻到嗓子眼了！」`);
      // CFLAG:380  = 1（变量语义：CFLAG 族，380）
      kojo.眼罩着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 56) {
    if (kojo.交谈 === 0) {
      if (era.get(`tequip:${target}:53`)) {
        if ((era.get(`talent:${target}:136`) || 0) === 1) {
          await era.printAndWait(`「镜头对准了？行，大家好，我是${target_name}。」`);
          await era.printAndWait(
            `「看清楚点，从今往后${sc()}就跟这条狗搭伙过日子，天天给你们演活春宫。」`,
          );
          await era.printAndWait(
            `「${sc()}现在可是正经签了卖身契的狗奴，比谁都玩得开，羡慕不来吧？」`,
          );
          await era.printAndWait(
            `「别一边装清高一边流口水，有本事你也来试试像${sc()}这样被畜生干穿的滋味啊。」`,
          );
        } else if ((era.get(`talent:${target}:76`) || 0) === 1) {
          await era.printAndWait(`「找我搭话？跟狗混久了，差点忘了怎么跟人打交道。」`);
        } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
          await era.printAndWait(`「还记得跟我开口啊？我还当你真把我当牲口养了呢。」`);
        } else {
          await era.printAndWait(`「有什么好聊的？看我被畜生压在下面，你很得意是不是？」`);
        }
      }
      // CFLAG:357  = 1（变量语义：CFLAG 族，357）
      kojo.交谈 = 1;
      return 0;
    } else {
      if (era.get(`tequip:${target}:53`)) {
        if (
          (era.get(`talent:${target}:136`) || 0) === 1 &&
          (kojo.交谈 <= 4 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(`「又开机了？行啊，观众们好，${target_name}又来露脸了。」`);
          await era.printAndWait(
            `「瞪大眼睛看仔细了，${sc()}可是天天跟狗滚在一起，半点不带藏着掖着的。」`,
          );
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「${sc()}现在就是条彻头彻尾的母狗，跟这畜生签死契的那种，够不够劲爆？」`,
          );

          if ((era.get(`abl:${target}:39`) || 0) >= 6) {
            await era.printAndWait(
              `「前后两张嘴早被狗肉棒调教成专属形状了，一般男人的货色还真塞不满。」`,
            );
          }

          if ((era.get(`talent:${target}:317`) || 0) === 4) {
            await era.printAndWait(
              `「恋人？哈，早翻篇了，这肚子以后怕是只认畜生的种，真抱歉啊。」`,
            );
          }
          await era.printAndWait(
            `「嫌${sc()}下贱？那你倒是把录像关了呀，口是心非的家伙。」`,
          );
          // CFLAG:357  = 5（变量语义：CFLAG 族，357）
          kojo.交谈 = 5;
        } else if (
          (era.get(`talent:${target}:76`) || 0) === 1 &&
          (kojo.交谈 <= 3 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(`「想听我聊天？行啊，魔王大人，伺候狗的心得我都能给你编本册子卖钱了。」`);
          // CFLAG:357  = 4（变量语义：CFLAG 族，357）
          kojo.交谈 = 4;
        } else if (
          (era.get(`talent:${target}:85`) || 0) === 1 &&
          (kojo.交谈 <= 2 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(`「也只有跟你斗嘴的时候，我才觉得自己还算个人。」`);
          // CFLAG:357  = 3（变量语义：CFLAG 族，357）
          kojo.交谈 = 3;
        } else if (kojo.交谈 <= 1 || game.kojo.口上开关 === 2) {
          await era.printAndWait(`「闭嘴，我现在没心情陪你废话。」`);
          // CFLAG:357  = 2（变量语义：CFLAG 族，357）
          kojo.交谈 = 2;
        }
      }
      return 0;
    }
  }

  return 0;
}

// kojo_message_palamcng_6

async function kojo_message_palamcng_6(rand) {
  const {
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
  } = bind_ctx(rand);
  let P = 0;
  let A = 0;
  // LV3 补层用的只读快照：Lv2 是否**在本轮之前**就已置位。
  // 取在入口 ⇒ 同一轮里刚把 Lv2 置位时，Lv3 那一块不会跟着一起响（防「同轮连报」）。
  const lv2_seen = {
    润滑: kojo.首次润滑Lv2 === 1,
    欲情: kojo.首次欲情Lv2 === 1,
    耻情: kojo.首次耻情Lv2 === 1,
    恐怖: kojo.首次恐怖Lv2 === 1,
  };

  if (era_flag.assi > 0 && era_flag.assiplay) {
    return 0;
  }

  if (era.get(`tequip:${target}:45`)) {
    return 0;
  }

  if ((era.get(`talent:${target}:9`) || 0) === 1) {
    return 0;
  }

  if (era.get(`tequip:${target}:55`)) {
    return 0;
  }

  if (game.train.失神) {
    return 0;
  }

  P = (era.get(`palam:${target}:3`) || 0) + (era.get(`delta:${target}:3`) || 0); // PALAM:3 + UP:3
  if (P > PALAMLV[2] && kojo.首次润滑Lv2 === 0) {
    if (
      (era.get(`talent:${target}:85`) || 0) === 1 &&
      (era.get(`talent:${target}:76`) || 0) === 1
    ) {
      if (era_flag.selectcom === 50) {
        await era.printAndWait(
          [
            `${target_name}低头打量着顺着大腿内侧滑落的润滑液，嘴角勾起玩味的弧度。`,
            `${target_name}指尖抹起一缕黏液，慢条斯理地凑到眼前审视。`,
            `${target_name}眯起眼睛，把沾满黏液的指尖直接亮到你面前。`,
          ][rand_n(3)],
        );
        await era.printAndWait(`——润滑度初次超过LV2了。`);
      } else {
        await era.printAndWait(
          `${target_name}并拢双腿轻轻摩挲，腿间已经濡湿一片。`,
        );
        await era.printAndWait(
          [
            `「${scf()}……${sc()}底下都湿成这样了，你还打算干耗着？」`,
            `「${scf()}……${sc()}的身子都备妥了，再磨蹭可就不识趣了。${heart(1)}」`,
            `「湿得直往下淌……行吧，${sc()}认栽，魔王大人赶紧上手。」`,
          ][rand_n(3)],
        );
        await era.printAndWait(`——润滑度初次超过LV2了。`);
      }
    } else {
      if (era_flag.selectcom === 50) {
        await era.printAndWait(
          `${target_name}盯着顺腿滑落的润滑液，神色冷淡地嗤笑了一声。`,
        );
        await era.printAndWait(`——润滑度初次超过LV2了。`);
      } else {
        await era.printAndWait(
          `${target_name}的腿间已经不受控制地渗出了黏滑的爱液。`,
        );
        await era.printAndWait(
          [
            `「${scf()}、${sc()}才没起兴致！少往自己脸上贴金！」`,
            `「${scf()}、${sc()}只是屋里太闷出汗罢了，别瞎得意！」`,
            `「别乱看！${sc()}才不会因为这点伎俩就动心！」`,
          ][rand_n(3)],
        );
        await era.printAndWait(`——润滑度初次超过LV2了。`);
      }
    }
    // CFLAG:TARGET:221  = 1（变量语义：CFLAG 族，TARGET:221）
    kojo.首次润滑Lv2 = 1;
  }

  P = (era.get(`palam:${target}:5`) || 0) + (era.get(`delta:${target}:5`) || 0); // PALAM:5 + UP:5
  if (P > PALAMLV[2] && kojo.首次欲情Lv2 === 0) {
    if (
      (era.get(`talent:${target}:85`) || 0) === 1 &&
      (era.get(`talent:${target}:76`) || 0) === 1
    ) {
      if (era_flag.selectcom === 51) {
        await era.print('');
        await era.printAndWait(
          `媚药药效翻涌，${target_name}唇瓣微张，连耳廓都透出灼热的潮红。`,
        );
        await era.printAndWait(
          [
            `「拿这种烈药伺候${sc()}……哈啊……脑子都烧糊了，算你狠……${heart(1)}」`,
            `「这药劲真够毒的……${sc()}满脑子都只剩魔王大人了，满意没？${heart(1)}」`,
            `「别再灌这种药了……再烧下去，${sc()}可真要什么底细都交给你了。${heart(1)}」`,
          ][rand_n(3)],
        );
        await era.printAndWait(`——欲情初次超过LV2了。`);
      } else {
        await era.print('');
        await era.printAndWait(
          `${target_name}眼底翻涌着毫不掩饰的渴求，直勾勾地锁住了${player_name}。`,
        );
        await era.printAndWait(
          [
            `「再这么吊着胃口，信不信我直接把你按倒在这儿？${heart(1)}」`,
            `「${scf()}……${sc()}可没耐心再等了，魔王大人，痛快点吧。${heart(1)}」`,
            `「浑身发烫……行，算你赢了，${sc()}现在就想被魔王大人干。${heart(1)}」`,
          ][rand_n(3)],
        );
        await era.printAndWait(`——欲情初次超过LV2了。`);
      }
    } else {
      if (era_flag.selectcom === 51) {
        await era.print('');
        await era.printAndWait(
          `媚药药劲冲头，${target_name}不得不张开嘴急促喘气，眉心紧锁。`,
        );
        await era.printAndWait(
          [
            `「下三滥的货色……竟敢拿媚药阴我……哈啊……浑身烫死了！」`,
            `「靠下药算什么本事！${scf()}、${sc()}的脑子都快被烧懵了！」`,
            `「热得发慌……别以为灌点药，${sc()}就会乖乖低头……唔！」`,
          ][rand_n(3)],
        );
        await era.printAndWait(`——欲情初次超过LV2了。`);
      } else {
        await era.print('');
        await era.printAndWait(
          `${target_name}双颊泛起潮红，紧绷的神色松动了下来。`,
        );
        await era.printAndWait(
          [
            `「${scf()}、${sc()}怎么有点发痒……啧，真让人火大……嗯啊……」`,
            `「${scf()}……${sc()}才没觉得舒服，只是身体犯贱罢了……唔！」`,
            `「把视线挪开！${sc()}这副鬼脸有什么好看的！」`,
          ][rand_n(3)],
        );
        await era.printAndWait(`——欲情初次超过LV2了。`);
      }
    }
    // CFLAG:222  = 1（变量语义：CFLAG 族，222）
    kojo.首次欲情Lv2 = 1;
  }

  P = (era.get(`palam:${target}:8`) || 0) + (era.get(`delta:${target}:8`) || 0); // PALAM:8 + UP:8
  if (P > PALAMLV[2] && kojo.首次耻情Lv2 === 0) {
    if (
      (era.get(`talent:${target}:85`) || 0) === 1 &&
      (era.get(`talent:${target}:76`) || 0) === 1
    ) {
      await era.print('');
      await era.printAndWait(
        `察觉自己方才的举动有多露骨，${target_name}连脖颈都涨红了。`,
      );
      await era.printAndWait(
        [
          `「啧……别死盯着我瞧，看够了没有！」`,
          `「把眼睛挪开！${sc()}这副出丑的德性，你很得意是不是？」`,
          `「${scf()}……${sc()}居然当着你的面做出这种事，真够丢人的……」`,
        ][rand_n(3)],
      );
      await era.printAndWait(`——耻情初次超过LV2了。`);
    } else {
      await era.print('');
      await era.printAndWait(`${target_name}羞恼地别过脸，耳根红得发烫。`);
      await era.printAndWait(
        [
          `「不准看！再看我挖了你的眼珠子！」`,
          `「${scf()}、${sc()}脸红又怎样……闭嘴，别拿那种眼神打量我！」`,
          `「丢人现眼……${sc()}这笔账迟早找你算清！」`,
        ][rand_n(3)],
      );
      await era.printAndWait(`——耻情初次超过LV2了。`);
    }
    // CFLAG:223  = 1（变量语义：CFLAG 族，223）
    kojo.首次耻情Lv2 = 1;
  }

  P =
    (era.get(`palam:${target}:10`) || 0) + (era.get(`delta:${target}:10`) || 0); // PALAM:10 + UP:10
  if (P > PALAMLV[2] && kojo.首次恐怖Lv2 === 0) {
    if (
      (era.get(`talent:${target}:85`) || 0) === 1 &&
      (era.get(`talent:${target}:76`) || 0) === 1
    ) {
      await era.print('');
      await era.printAndWait(`${target_name}没料到局势陡变，脸色霎时沉得铁青。`);
      await era.printAndWait(`——恐怖初次超过LV2了。`);
    } else {
      await era.print('');
      await era.printAndWait(
        [
          `${target_name}脸色发白，下颌死死绷紧。`,
          `${target_name}脊背僵直，喉咙发紧，一时竟吐不出半句狠话。`,
          `${target_name}下意识往后退了半寸，眼底掠过难掩的惊惶。`,
        ][rand_n(3)],
      );
      await era.printAndWait(`——恐怖初次超过LV2了。`);
    }
    // CFLAG:224  = 1（变量语义：CFLAG 族，224）
    kojo.首次恐怖Lv2 = 1;
  }

  if ((era.get(`nowex:${target}:0`) || 0) > 0 && kojo.首次C绝顶 === 0) {
    if ((era.get(`talent:${target}:85`) || 0) === 1) {
      await era.printAndWait(
        [
          `「哈啊……要到了！${sc()}真被你弄去了……唔啊！${heart(1)}」`,
          `「不行，压不住了……${sc()}、${sc()}要去了……魔王大人！${heart(1)}」`,
          `「够狠的……${sc()}要顶到头了……啊哈！${heart(3)}」`,
        ][rand_n(3)],
      );
      await era.printAndWait(`${target_name}在阴蒂的持续刺激下迎来了初次绝顶。`);
      await era.printAndWait(`她仰着头眼神涣散，嘴角滑落一缕来不及吞咽的银丝。`);
    } else {
      await era.printAndWait(
        `「别碰那儿……要冲上来了……停手！唔啊啊！」`,
      );
      await era.printAndWait(`${target_name}的阴蒂在强刺激下迎来了初次绝顶。`);

      if (
        (era.get(`mark:${target}:3`) || 0) === 3 &&
        (era.get(`talent:${target}:85`) || 0) === 0 &&
        (era.get(`talent:${target}:76`) || 0) === 0
      ) {
        await era.printAndWait(`「该死……居然在你面前露出这副丑态……」`);
      }
    }
    // CFLAG:225  = 1（变量语义：CFLAG 族，225）
    kojo.首次C绝顶 = 1;
  }

  if ((era.get(`nowex:${target}:1`) || 0) > 0 && kojo.首次V绝顶 === 0) {
    if ((era.get(`talent:${target}:76`) || 0) === 1) {
      await era.printAndWait(
        [
          `「${sc()}里面被你顶穿了……哈啊${heart(1)} 看得清清楚楚吧，满意了吗？${heart(1)}」`,
          `「${sc()}的小穴被干到高潮了……魔王大人，眼睛都看直了吧？${heart(1)}」`,
          `「去了……${sc()}真去了！这种爽劲，一次可打发不了我！${heart(1)}」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        `${target_name}初次尝到体内高潮，失控地仰颈发出高亢的浪叫。`,
      );
    } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
      await era.printAndWait(
        `「唔、里面缩紧了……${sc()}压不住了……${heart(1)} 哈啊啊啊！${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}初次迎来阴道绝顶，浑身脱力地喘着气，额头抵上了你的肩膀。`,
      );
      await era.printAndWait(`「原来里面高潮是这滋味……算你厉害……${heart(1)}」`);
    } else if (
      (era.get(`mark:${target}:3`) || 0) === 3 &&
      (era.get(`talent:${target}:85`) || 0) === 0 &&
      (era.get(`talent:${target}:76`) || 0) === 0
    ) {
      await era.printAndWait(
        `「住手……快拔出去！别再往里面捅了……啊啊！唔、可恶！」`,
      );
      await era.printAndWait(
        `${target_name}初次迎来阴道绝顶，双眼失焦地盯着天花板，嘴里含糊咒骂着。`,
      );
      await era.printAndWait(`「可恶……明明恨不得宰了你……身子怎么这么不争气……」`);
    } else {
      await era.printAndWait(
        `「怎么回事……深处麻透了……停下！唔啊啊！」`,
      );
      await era.printAndWait(
        `${target_name}初次迎来高潮，咬牙也压不住喉间冲出的短促尖叫。`,
      );
    }
    // CFLAG:TARGET:226  = 1（变量语义：CFLAG 族，TARGET:226）
    kojo.首次V绝顶 = 1;
  }

  if ((era.get(`nowex:${target}:2`) || 0) > 0 && kojo.首次A绝顶 === 0) {
    if ((era.get(`talent:${target}:76`) || 0) === 1) {
      await era.printAndWait(
        [
          `「后门……连后穴都被你干去了！哈啊${heart(1)} 这滋味邪门得很……别停！${heart(1)}」`,
          `「连后面都高潮了……${sc()}可算长见识了，你手艺够毒的啊。${heart(1)}」`,
          `「后穴在抽搐……${sc()}脑子全空了……哈啊！${heart(1)}」`,
        ][rand_n(3)],
      );
      await era.printAndWait(
        `${target_name}迎来初次肛门绝顶，双颊烧起艳丽的红晕。`,
      );
    } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
      await era.printAndWait(
        `「后、后面${heart(1)} 居然靠后穴去了……哈啊${heart(1)} 真是疯了……${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}初次体会到后庭绝顶，微张着嘴大口喘息，唾液顺着嘴角滑落。`,
      );
    } else if (
      (era.get(`mark:${target}:3`) || 0) === 3 &&
      (era.get(`talent:${target}:85`) || 0) === 0 &&
      (era.get(`talent:${target}:76`) || 0) === 0
    ) {
      await era.printAndWait(
        `「滚开！别再捅我后面了！停手……唔啊啊！」`,
      );
      await era.printAndWait(
        `${target_name}迎来初次肛门绝顶，屈辱的泪水止不住地顺着眼角滑落。`,
      );
      await era.printAndWait(`「${sc()}……连那种地方都失守了……」`);
    } else {
      await era.printAndWait(
        `「后面快撑不住了！别动……要去了……不准笑！唔啊啊！」`,
      );
      await era.printAndWait(
        `${target_name}迎来初次肛门绝顶，怔愣片刻后，不甘的泪水滑落脸颊。`,
      );
    }
    // CFLAG:227  = 1（变量语义：CFLAG 族，227）
    kojo.首次A绝顶 = 1;
  }

  if ((era.get(`nowex:${target}:3`) || 0) > 0 && kojo.首次B绝顶 === 0) {
    if ((era.get(`talent:${target}:85`) || 0) === 1) {
      await era.printAndWait(
        `「光揉胸就把我弄去了${heart(1)} 哈啊……你这双手真够要命的……${heart(1)}」`,
      );
      await era.printAndWait(`${target_name}的胸部在反复揉弄下迎来了初次绝顶。`);
    } else {
      await era.printAndWait(
        [
          `「胸部……明明只是被揉了几下……唔、怎么会这样！」`,
          `「住手！光靠玩胸就把${sc()}弄去了……开什么玩笑！」`,
          `「嘶……又痛又麻，怎么反而冲上脑门了……可恶！」`,
        ][rand_n(3)],
      );
      await era.printAndWait(`${target_name}的胸部在刺激下迎来了初次绝顶。`);

      if (
        (era.get(`mark:${target}:3`) || 0) === 3 &&
        (era.get(`talent:${target}:85`) || 0) === 0 &&
        (era.get(`talent:${target}:76`) || 0) === 0
      ) {
        await era.printAndWait(`「光被揉胸都能高潮……这身子真是贱透了……」`);
      }
    }
    // CFLAG:TARGET:228  = 1（变量语义：CFLAG 族，TARGET:228）
    kojo.首次B绝顶 = 1;
  }

  A =
    (era.get(`delta:${target}:11`) || 0) + (era.get(`delta:${target}:12`) || 0); // UP:11 + UP:12
  if (game.train.处女丧失 === 1 && kojo.处女丧失 === 0) {
    if (game.train.主人导致处女丧失 === 1) {
      if (
        (era.get(`talent:${target}:76`) || 0) === 1 &&
        (A < 500 || game.system.反抗刻印回避 === 1)
      ) {
        await era.printAndWait(
          [
            `「膜破了，以后就能放开手脚玩更狠的了吧？」`,
            `「见红了……${sc()}的处女血收好了，从今往后这笔账算在你头上。」`,
            `「嘶，疼得够利落……行，接下来可别手软啊。${heart(1)}」`,
          ][rand_n(3)],
        );
        await era.printAndWait(
          `${target_name}扯起艳丽又带刺的冷笑，对破处的疼痛浑不在意。`,
        );
        await era.printAndWait(
          `「把第一次卖给魔王大人，倒也不算亏本。往后可得拿出真本事伺候${sc()}！」`,
        );
      } else if (
        (era.get(`talent:${target}:85`) || 0) === 1 &&
        (A < 500 || game.system.反抗刻印回避 === 1)
      ) {
        await era.printAndWait(`「${scf()}……${sc()}还是头一回，很意外？」`);
        await era.printAndWait(
          `见${player_name}点头，${target_name}嗤笑一声，眼底却亮了几分。`,
        );
        await era.printAndWait(
          `「${sc()}向来只做划算的买卖……把第一次押在你身上，别让我输啊。${heart(1)}」`,
        );
      } else if (
        (era.get(`mark:${target}:2`) || 0) >= 2 &&
        (era.get(`mark:${target}:3`) || 0) === 3 &&
        (era.get(`talent:${target}:85`) || 0) === 0 &&
        (era.get(`talent:${target}:76`) || 0) === 0
      ) {
        await era.printAndWait(
          `${maybe_opener('shoulder', target, 0.15)}「可恶……我留了这么久的身子，居然毁在你这种混账手里！」`,
        );
        await era.printAndWait(
          `盯着腿间渗出的血迹，${target_name}咬着唇，不甘的泪水砸了下来。`,
        );
      } else {
        await era.printAndWait(
          `「嘶！疼死了……给我拔出去！谁准你硬闯进来的！」`,
        );
        await era.printAndWait(
          `${target_name}的处女之身被强行夺走，她在${player_name}面前死死低着头，肩膀剧烈颤抖。`,
        );
      }
    } else {
      if ((era.get(`talent:${target}:76`) || 0) === 1) {
        await era.printAndWait(
          `「哈，${sc()}这也算正式开张了呢。${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}扫了眼腿间的血痕，浑不在意地耸了耸肩。`);
        await era.printAndWait(`「行了，少磨蹭，接下来该上更狠的节目了吧？」`);
      } else if ((era.get(`talent:${target}:85`) || 0) === 1) {
        await era.printAndWait(`「流了这么多血……啧，真狼狈。」`);
        await era.printAndWait(`${target_name}垂眼看着腿间淌出的鲜血，脸色沉了下来。`);
      } else if (
        (era.get(`mark:${target}:2`) || 0) >= 2 &&
        (era.get(`mark:${target}:3`) || 0) === 3 &&
        (era.get(`talent:${target}:85`) || 0) === 0 &&
        (era.get(`talent:${target}:76`) || 0) === 0
      ) {
        await era.printAndWait(
          `「早知会落到这步田地，这层膜还不如我自己捅破算了……」`,
        );
        await era.printAndWait(
          `${target_name}盯着腿间未干的血迹，冷着脸低声自语。`,
        );
      } else {
        await era.printAndWait(
          `「疼死了……给我停下！该死……流血了……」`,
        );
        await era.printAndWait(
          `看着远超预料的出血量，${target_name}僵在原地，一时说不出话。`,
        );
      }
    }
    // CFLAG:TARGET:229  = 1（变量语义：CFLAG 族，TARGET:229）
    kojo.处女丧失 = 1;
  }

  // ══════════ LV3 补层（首次越过 PALAMLV[3] ＝ 3000）══════════
  //
  // 与上面 4 个 Lv2 块**同形状**，只换阈值与「首次」槽：
  //   CFLAG 255 润滑Lv3 / 256 欲情Lv3 / 257 耻情Lv3 / 258 恐怖Lv3。
  // 取号依据（`_c_free_slots.cjs` 现扫）：231-238 归 K9/K10、239-250 归 K12/K14
  // 的 Lv3 补层 ⇒ K6 用 255-258，259-260 留白。
  // `lv2_seen` 是入口快照：同一轮里 Lv2 刚亮时不会连报 Lv3。
  // 里程碑行照 K6 自己的 Lv2 写法（`―――润滑度初次超过LV2了。`）。
  P = (era.get(`palam:${target}:3`) || 0) + (era.get(`delta:${target}:3`) || 0); // PALAM:3 + UP:3
  if (P > PALAMLV[3] && lv2_seen.润滑 && (era.get(`cflag:${target}:255`) || 0) === 0) {
    if ((era.get(`talent:${target}:85`) || 0) === 1) {
      await era.printAndWait(
        `「湿得大腿内侧全黏一块儿了……${sc()}底下早就兜不住了，赶紧的。${heart(1)}」`,
      );
    } else {
      await era.printAndWait(
        `「这也太滑了！${sc()}腰都撑不住劲了……别趁火打劫！」`,
      );
    }
    await era.printAndWait(`——润滑度初次超过LV3了。`);
    // CFLAG:TARGET:255  = 1（变量语义：CFLAG 族，TARGET:255）
    era.set(`cflag:${target}:255`, 1);
  }

  P = (era.get(`palam:${target}:5`) || 0) + (era.get(`delta:${target}:5`) || 0); // PALAM:5 + UP:5
  if (P > PALAMLV[3] && lv2_seen.欲情 && (era.get(`cflag:${target}:256`) || 0) === 0) {
    if ((era.get(`talent:${target}:85`) || 0) === 1) {
      await era.printAndWait(
        `「${sc()}忍到头了……魔王大人，再不动手，${sc()}可就自己骑上去了。${heart(1)}」`,
      );
    } else {
      await era.printAndWait(
        `「脑子烧得发晕……${sc()}到底中了什么邪……可恶！」`,
      );
    }
    await era.printAndWait(`——欲情初次超过LV3了。`);
    // CFLAG:TARGET:256  = 1（变量语义：CFLAG 族，TARGET:256）
    era.set(`cflag:${target}:256`, 1);
  }

  P = (era.get(`palam:${target}:8`) || 0) + (era.get(`delta:${target}:8`) || 0); // PALAM:8 + UP:8
  if (P > PALAMLV[3] && lv2_seen.耻情 && (era.get(`cflag:${target}:257`) || 0) === 0) {
    if ((era.get(`talent:${target}:85`) || 0) === 1) {
      await era.printAndWait(
        `「${sc()}这张脸全丢光了……行，既然你爱看，就睁大眼看个够吧。${heart(1)}」`,
      );
    } else {
      await era.printAndWait(`「别看了！${sc()}这副狼狈样有什么好盯的……闭嘴！」`);
    }
    await era.printAndWait(`——耻情初次超过LV3了。`);
    // CFLAG:TARGET:257  = 1（变量语义：CFLAG 族，TARGET:257）
    era.set(`cflag:${target}:257`, 1);
  }

  P =
    (era.get(`palam:${target}:10`) || 0) + (era.get(`delta:${target}:10`) || 0); // PALAM:10 + UP:10
  if (P > PALAMLV[3] && lv2_seen.恐怖 && (era.get(`cflag:${target}:258`) || 0) === 0) {
    if ((era.get(`talent:${target}:85`) || 0) === 1) {
      await era.printAndWait(
        `「魔王大人这眼神真吓人……${sc()}心跳快得都要蹦出来了，算你狠。${heart(1)}」`,
      );
    } else {
      await era.printAndWait(`「${scf()}……${sc()}服软行了吧！别再逼过来了！」`);
    }
    await era.printAndWait(`——恐怖初次超过LV3了。`);
    // CFLAG:TARGET:258  = 1（变量语义：CFLAG 族，TARGET:258）
    era.set(`cflag:${target}:258`, 1);
  }
}

// kojo_message_markcng_6

async function kojo_message_markcng_6(rand) {
  const {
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
  } = bind_ctx(rand);

  if (era.get(`tequip:${target}:45`)) {
    return 0;
  }

  if ((era.get(`talent:${target}:9`) || 0) === 1) {
    return 0;
  }

  if (game.system.苦痛刻印变动 === 3 && kojo.苦痛刻印Lv3 === 0) {
    if ((era.get(`talent:${target}:85`) || 0) === 1) {
      await era.printAndWait(`「下手真够黑的……行，这痛劲我记在账上了。」`);
      await era.printAndWait(`${target_name}忍着剧痛喘息，嘴角却硬挤出带血的冷笑。`);
    } else {
      await era.printAndWait(`「停手……到极限了……${sc()}撑不住了……」`);
      await era.printAndWait(`${target_name}被逼到忍耐极限，生理泪水不受控制地涌出眼眶。`);
    }
    // CFLAG:297  = 1（变量语义：CFLAG 族，297）
    kojo.苦痛刻印Lv3 = 1;
  }

  if (game.system.快乐刻印变动 === 3 && kojo.快乐刻印Lv3 === 0) {
    if ((era.get(`talent:${target}:85`) || 0) === 1) {
      await era.printAndWait(
        `「${scf()}、${sc()}认输了……被你弄成这副爽样，脑子全废了……${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}彻底记住了这股销魂蚀骨的快感，眉眼间再无半点抗拒。`,
      );
    } else {
      await era.printAndWait(`「哈啊……爽到骨头缝里去了，算你手段高明。」`);
      await era.printAndWait(
        `${target_name}的身体已经彻底铭记了这股难以抗拒的快感。`,
      );
    }
    // CFLAG:298  = 1（变量语义：CFLAG 族，298）
    kojo.快乐刻印Lv3 = 1;
  }

  if (game.system.屈服刻印变动 === 3 && kojo.屈服刻印Lv3 === 0) {
    if ((era.get(`talent:${target}:85`) || 0) === 1) {
      await era.printAndWait(
        `「行，我服气了。从今往后随你怎么摆布，我的主人。${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}彻底认清了强弱差距，往后无论什么命令都不会再阳奉阴违。`,
      );
    } else {
      await era.printAndWait(`「我认栽了，主人……别再折腾我，以后我都照办。」`);
      await era.printAndWait(
        `${target_name}干脆地低头服了软，接下来的调教显然会顺畅许多。`,
      );
    }
    // CFLAG:299  = 1（变量语义：CFLAG 族，299）
    kojo.屈服刻印Lv3 = 1;
  }

  if (game.system.反抗刻印变动 === 3 && kojo.反抗刻印Lv3 === 0) {
    if ((era.get(`talent:${target}:85`) || 0) === 1) {
      await era.printAndWait(`「做到这份上……好，算${sc()}瞎了眼看错你！」`);
      await era.printAndWait(
        `大概是逼得太狠了，${target_name}眼底结满冷霜，恨意几乎要溢出来。`,
      );
    } else {
      await era.printAndWait(`「这笔羞辱我死也不会忘！给我等着！」`);
      await era.printAndWait(
        `大概是手段太过火了，${target_name}死死瞪着你，眼里满是毫不掩饰的杀意。`,
      );
    }
    // CFLAG:300  = 1（变量语义：CFLAG 族，300）
    kojo.反抗刻印Lv3 = 1;
  }
}

// self_kojo_k6

async function self_kojo_k6(rand) {
  const {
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
  } = bind_ctx(rand);
  const Q = peek_aftertrain_q();
  const S = peek_aftertrain_s();
  const cstr2 = era.get(`cstr:${target}:2`) || '';

  if (game.train.初吻与自我口上 === 1) {
    if ((era.get(`talent:${target}:9`) || 0) === 1) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`${target_name}眼神空洞，机械而疯狂地抠弄着下身。`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `${target_name}抽着冷气，指尖却一刻不停地折腾着自己。`,
        );
      } else {
        await era.printAndWait(
          `${target_name}喉间漏出含糊的呻吟，腰胯剧烈颤抖。`,
        );
      }
    } else if (Q === 1) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「跟${assi_name}缠在一起还真带劲……嗯啊，比男人懂地方多了。」`,
        );
      } else {
        await era.printAndWait(
          `「${assi_name}的手指真够灵巧的……唔，下回还得找她再来一回。」`,
        );
      }
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `${target_name}回味着与${assi_name}缠绵的细节，指尖越动越快。`,
        );
      } else {
        await era.printAndWait(
          `${target_name}合上眼，把和${assi_name}亲热的画面在脑海里细细过了一遍。`,
        );
      }
    } else if (Q === 2) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「不够……光靠手指哪够解馋，还是野狗那粗家伙顶得痛快！」`,
        );
      } else {
        await era.printAndWait(
          `「哈啊……想被那畜生按着干穿……光靠自己揉根本止不住痒！」`,
        );
      }
      await era.printAndWait(
        `${target_name}发出近乎失控的喘息，手下动作愈发粗暴。`,
      );
    } else {
      if (
        (era.get(`talent:${target}:76`) || 0) &&
        (kojo.调教后自慰 < 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「哈啊……不够解馋啊${heart(1)} 改天得让魔王大人上点更狠的花样才行。${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「嗯啊……${heart(1)} 魔王大人，光靠${sc()}自己揉哪够，下次可别藏着掖着。${heart(1)}」`,
          );
        }
        await era.printAndWait(
          `${target_name}脑中浮现着${master_name}的身影，在空荡的房间里放肆地自慰着。`,
        );
        // CFLAG:261  = 4（变量语义：CFLAG 族，261）
        kojo.调教后自慰 = 4;
      } else if (
        (era.get(`talent:${target}:85`) || 0) &&
        (kojo.调教后自慰 < 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「魔王大人……真烦人，满脑子都是你……${heart(1)} 嗯啊！${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「魔王大人……${sc()}这身子又犯馋了，这笔账回头找你算。${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `${maybe_opener('shoulder', target, 0.15)}「魔王大人……啧，${sc()}今天又没忍住自己动手了。${heart(1)}」`,
          );
        }
        await era.printAndWait(`${target_name}在床上拧着腰身，喘息着结束了自慰。`);
        // CFLAG:261  = 3（变量语义：CFLAG 族，261）
        kojo.调教后自慰 = 3;
      } else if (
        (era.get(`abl:${target}:31`) || 0) >= 3 &&
        (kojo.调教后自慰 < 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「停不下来……手根本不听使唤……${scf()}、${sc()}真是疯了！」`,
        );
        await era.printAndWait(
          `染上自慰瘾的${target_name}指尖飞快，一时半会儿根本停不下来。`,
        );
        // CFLAG:261  = 2（变量语义：CFLAG 族，261）
        kojo.调教后自慰 = 2;
      } else if (kojo.调教后自慰 < 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「可恶，${sc()}怎么连这点欲火都压不住……啧，丢死人了！」`,
        );
        await era.printAndWait(
          `${target_name}满脸恼火，手上的动作却反倒越来越急。`,
        );
        // CFLAG:261  = 1（变量语义：CFLAG 族，261）
        kojo.调教后自慰 = 1;
      }
    }
  }

  if (game.train.初吻与自我口上 === 2) {
    if ((era.get(`talent:${target}:9`) || 0) === 1) {
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `${assi_name}摆弄着精神失常的${target_name}，自顾自享受着扭曲的欢愉。`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `${assi_name}把失去反抗的${target_name}当成玩物，不紧不慢地揉弄着。`,
        );
      } else {
        await era.printAndWait(
          `${assi_name}轻笑着，将眼神空洞的${target_name}翻来覆去地把玩。`,
        );
      }
    } else if (
      (era.get(`talent:${target}:76`) || 0) &&
      (kojo.百合PLAY < 5 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「女人跟女人磨在一块儿居然这么带劲……别停，再用力点。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「还是女人最懂女人哪儿敏感……唔，这买卖可真划算。${heart(1)}」`,
        );
      }
      await era.printAndWait(
        `${target_name}与${assi_name}紧紧纠缠在一处，湿滑的摩擦声回荡在房中。`,
      );
      // CFLAG:262  = 5（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 5;
    } else if (
      (era.get(`talent:${target}:85`) || 0) &&
      (kojo.百合PLAY < 4 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「这事儿咱俩心里有数就行，别往外捅……嗯啊，对，就蹭那儿！${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「别拿这事去魔王那儿嚼舌根……哈啊，手指别停，继续！${heart(1)}」`,
        );
      }
      await era.printAndWait(
        `${target_name}嘴上叮嘱着保密，手却顺势探向${assi_name}的敏感处揉捏起来。`,
      );
      // 同一行输出：无后缀 PRINTFORM 不换行，末行
      // PRINTFORMW 才收行；ELSE 支是同一行的另一支，前缀提到语句外共用（#621）
      const lily_front_6516 = `${assi_name}失笑一声，顺势与${target_name}抵死缠绵起来，`;
      if (era_flag.time === 0) {
        await era.printAndWait(
          `${assi_name}失笑一声，顺势与${target_name}抵死缠绵起来，一直闹到日落黄昏。`,
        );
      } else {
        await era.printAndWait(lily_front_6516 + `一直闹到夜色深沉。`);
      }
      // CFLAG:262  = 4（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 4;
    } else if (
      (era.get(`abl:${target}:33`) || 0) >= 3 &&
      (kojo.百合PLAY < 3 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「早知道跟女人亲热这么省心又爽快，我还费劲应付臭男人干嘛？」`,
        );
      } else {
        await era.printAndWait(
          `「${sc()}总算尝出女人的好处了……别收手，再来一回。」`,
        );
      }
      // 同型（ELSE 支）
      const lily_front_6526 = `尝到甜头的${target_name}眼波流转，拉着${assi_name}纠缠不休，`;
      if (era_flag.time === 0) {
        await era.printAndWait(
          `尝到甜头的${target_name}眼波流转，拉着${assi_name}纠缠不休，直闹到暮色四合。`,
        );
      } else {
        await era.printAndWait(lily_front_6526 + `直闹到夜深人静。`);
      }
      // CFLAG:262  = 3（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 3;
    } else if (
      (era.get(`abl:${target}:22`) || 0) >= 3 &&
      (kojo.百合PLAY < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `${maybe_opener('lashes', target, 0.15)}「${sc()}才不吃女人这一套……唔，手别乱摸！……啧，别停啊。」`,
      );
      await era.printAndWait(
        `${assi_name}探出湿热的舌尖，慢悠悠地舔过${target_name}发烫的耳垂。`,
      );
      // CFLAG:262  = 2（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 2;
    } else if (kojo.百合PLAY < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(
        `「放手！${sc()}对女人没兴致……唔、别按那儿！可恶！」`,
      );
      await era.printAndWait(
        `${target_name}拧着头嘴硬抗拒，身子却还是在${assi_name}的指尖下软了下来。`,
      );
      // CFLAG:262  = 1（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 1;
    }
  }

  if (game.train.初吻与自我口上 === 3) {
    if ((era.get(`talent:${target}:9`) || 0) === 1) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「浓腥味……咽下去了……嘿嘿……」`);
      } else {
        await era.printAndWait(`「嘴里全是白浊……舔干净了……嗯……」`);
      }
      await era.printAndWait(
        `${target_name}挂着空洞痴傻的笑，一板一眼地舔舐着残液。`,
      );
    } else if (
      (era.get(`talent:${target}:76`) || 0) === 1 &&
      (kojo.朝口交 < 3 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「大清早就能喝上热乎的精液，算你识相。别动，${sc()}还没榨干净呢。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「一大早就灌满${sc()}一喉咙……行，魔王大人今天精神不错。${heart(1)}」`,
        );
      }
      await era.printAndWait(
        `${target_name}一口将整根阴茎含进嘴里舔舐干净，随即利落地翻身跨坐到你身上。`,
      );
      await era.printAndWait(
        `${master_name}顺势起身发力，干脆地把${target_name}反压回床铺。`,
      );
      await era.printAndWait(
        `「呵，这就按捺不住了？行啊，下次记得自己滚到${sc()}房里来，别让我白跑一趟。」`,
      );
      // CFLAG:263  = 3（变量语义：CFLAG 族，263）
      kojo.朝口交 = 3;
    } else if (
      (era.get(`talent:${target}:85`) || 0) &&
      (kojo.朝口交 < 3 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「醒了？早安啊，魔王大人。醒神汤我替你喝完了。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「早安，魔王大人。一大早就硬成这样，今天也别让我闲着啊。」`,
        );
      }
      await era.printAndWait(
        `${target_name}用舌尖细细卷过刚射完精的阴茎，舔得干干净净。`,
      );
      await era.printAndWait(
        `「不愧是魔王大人的货色，刚泄完就又精神了，看来${sc()}得多榨几回才够本。」`,
      );
      await era.printAndWait(`${target_name}握着掌中物，挑眉勾起得意的笑。`);
      // CFLAG:263  = 3（变量语义：CFLAG 族，263）
      kojo.朝口交 = 3;
    } else if (
      (era.get(`abl:${target}:16`) || 0) >= 5 &&
      (kojo.朝口交 < 2 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「一大早就这么精神，看来今天的调教少不了折腾了。」`,
        );
      } else {
        await era.printAndWait(
          `「大清早替你清火，${sc()}倒也顺手了。该办正事了吧？」`,
        );
      }
      await era.printAndWait(
        `${target_name}利索地把残留舔拭干净，轻嗤一声，起身走出了房间。`,
      );
      // CFLAG:263  = 2（变量语义：CFLAG 族，263）
      kojo.朝口交 = 2;
    } else if (kojo.朝口交 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(
        `「大清早精力这么旺……行了，清理完了，该去干活了吧。」`,
      );
      await era.printAndWait(`${target_name}抹去嘴角残留的精液，头也不回地离开了屋子。`);
      // CFLAG:263  = 1（变量语义：CFLAG 族，263）
      kojo.朝口交 = 1;
    }
  }

  if (game.train.初吻与自我口上 === 4) {
    if (
      (era.get(`talent:${target}:9`) || 0) === 1 &&
      (kojo.调教后性交 < 3 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `即便精神早已崩坏，${target_name}的身体依旧本能地追逐着交欢的快感。`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `神智虽已破碎，${target_name}的躯体却仍忠实地记着被贯穿的滋味。`,
        );
      } else {
        await era.printAndWait(
          `${target_name}呆滞地舔着唇角，下身自己迎合着顶了上来。`,
        );
      }
      // CFLAG:264  = 3（变量语义：CFLAG 族，264）
      kojo.调教后性交 = 3;
    } else if (
      (era.get(`abl:${target}:2`) || 0) >= 4 &&
      (kojo.调教后性交 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `早已被彻底开发的${target_name}在${player_name}的持续抽送下，很快便沉进了绵密的快感中。`,
      );
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「别松手，抱紧点……能把你绑在床上，${sc()}这买卖值了！」`,
        );
      } else {
        await era.printAndWait(
          `「继续顶，别停……${sc()}今天非榨干你不可！」`,
        );
      }
      if (S >= 3) {
        await era.printAndWait(`${target_name}一连吃下${S}发中出，这才心满意足地松开了手。`);
      }
      // CFLAG:264  = 2（变量语义：CFLAG 族，264）
      kojo.调教后性交 = 2;
    } else if (
      (era.get(`talent:${target}:85`) || 0) &&
      (kojo.调教后性交 < 1 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `${maybe_opener('cheek', target, 0.15)}「魔王大人，${sc()}这副身子早认准你的形状了，可别想赖账。${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}干脆整个人贴进你怀里，双腿缠着腰不肯松开。`,
      );
      // CFLAG:264  = 1（变量语义：CFLAG 族，264）
      kojo.调教后性交 = 1;
    } else if (kojo.调教后性交 < 1 || game.kojo.口上开关 === 2) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「用力点！别磨磨蹭蹭的，快往深处撞！」`,
        );
      } else {
        await era.printAndWait(`「干脆把${sc()}干散架算了，少留力！」`);
      }
      await era.printAndWait(
        `彻底沉溺于情欲的${target_name}死死缠住${player_name}，半步也不肯放人。`,
      );
      // CFLAG:264  = 1（变量语义：CFLAG 族，264）
      kojo.调教后性交 = 1;
    }
  }

  if (game.train.初吻与自我口上 === 5) {
    if (
      (era.get(`talent:${target}:9`) || 0) === 1 &&
      (kojo.夜袭 < 2 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「想要粗家伙……快给我……嘿嘿……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「塞进来……空得发慌……嘿嘿……」`);
      } else {
        await era.printAndWait(
          `「忍不了了……${sc()}要去找魔王大人……」`,
        );
      }
      await era.printAndWait(
        `${target_name}被情欲驱使，眼神涣散地径直推开了${master_name}的房门。`,
      );
      // CFLAG:265  = 2（变量语义：CFLAG 族，265）
      kojo.夜袭 = 2;
    } else if (
      (era.get(`talent:${target}:85`) || 0) &&
      (kojo.夜袭 < 1 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「魔王大人，大晚上一个人睡多无聊。${sc()}自带枕头上门了，收不收？${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}怀里抱着枕头堵在${master_name}门前，眼里闪着精明的光。`,
      );
      // CFLAG:265  = 1（变量语义：CFLAG 族，265）
      kojo.夜袭 = 1;
    } else if (kojo.夜袭 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「${sc()}就说嘛，牢房那把破锁压根拦不住我。」`);
      await era.printAndWait(`${target_name}一把扯住${master_name}的衣领，顺势把人拽上了床。`);
      await era.printAndWait(
        `「既然锁都撬开了，以后我随时上门讨债，你可别装睡啊。」`,
      );
      // CFLAG:265  = 1（变量语义：CFLAG 族，265）
      kojo.夜袭 = 1;
    }
  }

  if (game.train.初吻与自我口上 === 6) {
    if ((era.get(`talent:${target}:9`) || 0) === 1) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `${maybe_opener('shoulder', target, 0.15)}「哈哈……出来了！${sc()}自由了！没人管得了了！」`,
        );
      } else {
        await era.printAndWait(
          `「出来啦……${sc()}终于自由啦……哈哈哈……」`,
        );
      }
      await era.printAndWait(
        `来收货的奴隶商人见状皱起眉头，${master_name}却面不改色地签下了交割契约。`,
      );
    } else if (
      (era.get(`talent:${target}:85`) || 0) &&
      (era.get(`mark:${target}:3`) || 0) < 3
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「过河拆桥的勾当我看多了，只是没想到魔王大人也会拿我换钱。」`,
        );
      } else {
        await era.printAndWait(
          `「拿去卖钱？行啊，算我押错宝了……真够狠的。」`,
        );
      }
      await era.printAndWait(`${target_name}冷笑一声，干脆利落地登上了马车。`);
      await era.printAndWait(`她没戴镣铐，也没有回头，一言不发地随车队消失在远方。`);
    } else if ((era.get(`mark:${target}:3`) || 0) === 3) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「给我洗干净脖子等着……只要我还有一口气，迟早回来宰了你！」`,
        );
      } else {
        await era.printAndWait(
          `「记清楚${sc()}这张脸！这笔血债，总有一天让你加倍奉还！」`,
        );
      }
      await era.printAndWait(
        `骂声不止的${target_name}被五花大绑塞进了马车。`,
      );
    } else if (era.get(`talent:${target}:76`) || 0) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「玩腻了就转手变现……呵，${sc()}这身子在你眼里果然只是件耗材。」`,
        );
      } else {
        await era.printAndWait(
          `「用完就扔？行吧，${sc()}这副身子在你眼里原来就值这点价，算盘打得真精。」`,
        );
      }
      await era.printAndWait(
        `${target_name}眼眶发红却硬撑着冷笑，转身登上马车，被卖往远方。`,
      );
    } else {
      await era.printAndWait(
        `「打输了就得任人发卖？去你的规矩！松手！${sc()}绝不坐这破车！」`,
      );
      await era.printAndWait(`${target_name}破口大骂着被捆上了马车。`);
    }
    await era.print('');
    if ((era.get(`talent:${target}:122`) || 0) !== 1) {
      await sell_maturo_k0(target, { rand }); // CALL SELL_MATURO_K0
    }
  }

  if (game.train.初吻与自我口上 === 11) {
    if (kojo.妊娠发觉 === 0) {
      if ((era.get(`talent:${target}:9`) || 0) === 1) {
        await era.printAndWait(
          `「${sc()}肚子里多了团活物……哈哈，等它长大，怕是要把${sc()}从里头啃光吧！」`,
        );
        await era.printAndWait(
          `神智崩坏的${target_name}显然已无法理解怀孕意味着什么。`,
        );
      } else if (view.event.妊娠相手 === 1) {
        if (era.get(`talent:${target}:85`) || 0) {
          await era.printAndWait(
            `「魔王大人，过来摸摸看。${sc()}肚子里揣上你的种了，这筹码够不够分量？${heart(1)}」`,
          );
          await era.printAndWait(`${target_name}垂眼抚着小腹，嘴角扬起志得意满的笑。`);
        } else if (era.get(`talent:${target}:76`) || 0) {
          await era.printAndWait(
            `「怀上魔王大人的种了……啧，挺着肚子做爱，滋味一定更带劲吧？」`,
          );
          await era.printAndWait(
            `${target_name}掌心贴着下腹，舌尖慢悠悠地舔过唇角。`,
          );
        } else {
          await era.printAndWait(
            `「开什么玩笑……${sc()}肚子里居然怀了魔王的孽种……」`,
          );
          await era.printAndWait(
            `${target_name}脸色惨白，咬紧牙关却还是红了眼眶。`,
          );
        }
      } else if (view.event.妊娠相手 === 2) {
        await era.printAndWait(`「啧……居然怀上了${cstr2}的种，真麻烦。」`);
        await era.printAndWait(`突如其来的怀孕让${target_name}沉下了脸。`);
      } else if (view.event.妊娠相手 === 3) {
        await era.printAndWait(`「${cstr2}的孩子？真够扫兴的，偏偏这时候中招。」`);
        await era.printAndWait(`意外怀孕的消息让${target_name}脸色铁青。`);
      } else if (view.event.妊娠相手 === 4) {
        await era.printAndWait(
          `「迷宫里那些连名字都懒得记的嫖客……算了，管${sc()}肚子里是谁的种，生下来再说。」`,
        );
      } else if (view.event.妊娠相手 === 5) {
        if ((era.get(`talent:${target}:136`) || 0) === 1) {
          await era.printAndWait(
            `${maybe_opener('lashes', target, 0.15)}「居然真怀上了野狗的种？哈，这乐子可够大的。」`,
          );
        } else {
          await era.printAndWait(
            `「${sc()}肚子里居然怀了一条野狗的孽种……荒唐透顶！」`,
          );
          await era.printAndWait(
            `${target_name}盯着自己的小腹，懊恼与屈辱让她红了眼。`,
          );
        }
      } else if (view.event.妊娠相手 === 6) {
        await era.printAndWait(
          `「怪物的种……哈哈，${sc()}肚子里到底在养个什么玩意儿啊！」`,
        );
      } else if (view.event.妊娠相手 === 7) {
        await era.printAndWait(`「${sc()}怀了狂王殿下的孩子……这筹码可不轻啊。」`);
      } else {
        await era.printAndWait(
          `「${sc()}肚子里的种到底是谁留下的？真是笔糊涂账！」`,
        );
      }
      // CFLAG:271  = 1（变量语义：CFLAG 族，271）
      kojo.妊娠发觉 = 1;
    } else {
      if ((era.get(`talent:${target}:9`) || 0) === 1) {
        await era.printAndWait(
          `「肚子里又多了一团活物……哈哈，把${sc()}吃干抹净算了！」`,
        );
        await era.printAndWait(
          `精神失常的${target_name}根本没意识到自己又怀孕了。`,
        );
      } else if (view.event.妊娠相手 === 1) {
        if (era.get(`talent:${target}:85`) || 0) {
          await era.printAndWait(
            `「又怀上了，魔王大人。${sc()}这肚子替你开枝散叶，赏赐可别小气啊。${heart(1)}」`,
          );
          await era.printAndWait(`${target_name}轻抚小腹，冲你挑起得意的眉梢。`);
        } else if (era.get(`talent:${target}:76`) || 0) {
          await era.printAndWait(
            `「又揣上魔王大人的种了……挺着肚子折腾起来才够刺激，对吧？」`,
          );
          await era.printAndWait(
            `${target_name}摸着下腹，眼里浮起毫不掩饰的兴味。`,
          );
        } else {
          await era.printAndWait(
            `「又中招了……${sc()}难道真要一直替魔王生崽不成……」`,
          );
          await era.printAndWait(
            `${target_name}攥紧衣摆，脸色阴沉得吓人。`,
          );
        }
      } else if (view.event.妊娠相手 === 2) {
        await era.printAndWait(`「又是${cstr2}的种……真是躲都躲不掉。」`);
        await era.printAndWait(`再次意外怀孕让${target_name}的脸色十分难看。`);
      } else if (view.event.妊娠相手 === 3) {
        await era.printAndWait(`「又是${cstr2}的孩子？啧，真够添乱的。」`);
        await era.printAndWait(`得知再次怀孕，${target_name}冷着脸叹了口气。`);
      } else if (view.event.妊娠相手 === 4) {
        await era.printAndWait(
          `「又是迷宫里哪位客人的种……无所谓了，反正${sc()}也懒得查账。」`,
        );
      } else if (view.event.妊娠相手 === 5) {
        if ((era.get(`talent:${target}:136`) || 0) === 1) {
          await era.printAndWait(
            `「又怀上那畜生的崽了，看来我这身子和野狗还真是绝配。」`,
          );
        } else {
          await era.printAndWait(
            `「${sc()}居然又怀了野狗的崽……真是见鬼了！」`,
          );
          await era.printAndWait(
            `${target_name}咬着唇，懊恼地别开了视线。`,
          );
        }
      } else if (view.event.妊娠相手 === 6) {
        await era.printAndWait(
          `「又是怪物的种……哈哈，${sc()}这肚子干脆改当魔物巢穴算了！」`,
        );
      } else if (view.event.妊娠相手 === 7) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「${sc()}又怀了狂王殿下的种……这次我可得好好算算怎么用。」`);
      } else {
        await era.printAndWait(
          `「${sc()}又怀上了？连爹是谁都搞不清，真麻烦！」`,
        );
      }
      // CFLAG:271  = 1（变量语义：CFLAG 族，271）
      kojo.妊娠发觉 = 1;
    }
  }

  if (game.train.初吻与自我口上 === 12) {
    if (kojo.生产 === 0) {
      if ((era.get(`talent:${target}:9`) || 0) === 1) {
        await era.printAndWait(
          `「生下来啦……${sc()}的小怪物生下来啦……哈哈哈！」`,
        );
        await era.printAndWait(
          `分娩倒是顺利结束了，可${target_name}崩坏的心智已无可挽回。`,
        );
      } else if (view.event.妊娠相手 === 1) {
        if (era.get(`talent:${target}:85`) || 0) {
          await era.printAndWait(
            `「生下来了，魔王大人。瞧这角和尾巴，简直跟你一个模子刻出来的。${heart(1)}」`,
          );
          await era.printAndWait(`${target_name}抱着襁褓里的魔物婴儿，神色难得柔和了几分。`);
        } else if (era.get(`talent:${target}:76`) || 0) {
          await era.printAndWait(
            `「这小鬼以后怕是要跟你一样，专挑漂亮女人下手吧？${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}低头逗弄着怀里的婴儿，嘴角挂着散漫的笑。`,
          );
        } else {
          await era.printAndWait(
            `「连魔王的种都生下来了……这下是真没回头路了。」`,
          );
          await era.printAndWait(`${target_name}垂下眼皮，低声嗤笑了一句。`);
        }
      } else if (view.event.妊娠相手 === 2) {
        await era.printAndWait(
          `「${cstr2}的崽总算落地了……哭声倒挺响亮，不像个短命鬼。」`,
        );
        await era.printAndWait(`${target_name}上下打量了婴儿一眼，勉强点了点头。`);
      } else if (view.event.妊娠相手 === 3) {
        await era.printAndWait(
          `「${cstr2}的孩子生下来了，嗓门倒大得很。」`,
        );
        await era.printAndWait(`${target_name}淡淡颔首，神情平静。`);
      } else if (view.event.妊娠相手 === 4) {
        await era.printAndWait(`「生完了……折腾半天就为了这么个不知道谁的崽，真晦气。」`);
      } else if (view.event.妊娠相手 === 5) {
        if ((era.get(`talent:${target}:136`) || 0) === 1) {
          await era.printAndWait(
            `「听这嗓门多结实，就算是${sc()}跟野狗生的崽，看着也挺带劲嘛。」`,
          );
        } else {
          await era.printAndWait(
            `「听这动静就知道了……${sc()}真把野狗的崽生出来了。」`,
          );
        }
      } else if (view.event.妊娠相手 === 6) {
        await era.printAndWait(
          `「三只眼……哈哈，${sc()}肚子里竟爬出这么个怪物！」`,
        );
        await era.printAndWait(
          `${target_name}盯着襁褓里非人的幼体，忽然爆发出一阵尖锐的笑声。`,
        );
      } else if (view.event.妊娠相手 === 7) {
        await era.printAndWait(`「狂王殿下和${sc()}的孩子……这血脉倒挺值钱。」`);
      } else {
        await era.printAndWait(
          `「丑死了，看着就碍眼！赶紧给我扔出去！」`,
        );
        await era.printAndWait(
          `${target_name}厌恶地偏过头，连一眼都懒得多看那孩子。`,
        );
      }
      // CFLAG:272  = 1（变量语义：CFLAG 族，272）
      kojo.生产 = 1;
    } else {
      if ((era.get(`talent:${target}:9`) || 0) === 1) {
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「又生出来啦……${sc()}的小怪物又多了一个……哈哈哈！」`,
        );
        await era.printAndWait(
          `分娩平安落幕，但${target_name}失常的精神状态依旧毫无起色。`,
        );
      } else if (view.event.妊娠相手 === 1) {
        if (era.get(`talent:${target}:85`) || 0) {
          await era.printAndWait(
            `「又给你添了个带角带尾巴的小魔王，这回打算拿什么赏${sc()}？${heart(1)}」`,
          );
          await era.printAndWait(`${target_name}熟稔地托着怀里的魔物婴儿，眼里带着算计的笑。`);
        } else if (era.get(`talent:${target}:76`) || 0) {
          await era.printAndWait(
            `「又是个小魔王，长大了八成也跟你一样好色吧？${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}轻拍着怀中的孩子，嘴角勾着戏谑的弧度。`,
          );
        } else {
          await era.printAndWait(
            `「又生了一个魔王的种……行吧，虱子多了不痒。」`,
          );
          await era.printAndWait(`${target_name}冷淡地合上眼，不再多说。`);
        }
      } else if (view.event.妊娠相手 === 2) {
        await era.printAndWait(
          `「${cstr2}的又一个崽落地了，嗓门还是一样大。」`,
        );
        await era.printAndWait(`${target_name}瞥了婴儿一眼，随意点了点头。`);
      } else if (view.event.妊娠相手 === 3) {
        await era.printAndWait(
          `「${cstr2}的孩子又生下来了，哭得倒挺中气十足。」`,
        );
        await era.printAndWait(`${target_name}轻哼一声，收起了目光。`);
      } else if (view.event.妊娠相手 === 4) {
        await era.printAndWait(`「又卸完一趟货……痛死了，下回别让我白受罪。」`);
      } else if (view.event.妊娠相手 === 5) {
        if ((era.get(`talent:${target}:136`) || 0) === 1) {
          await era.printAndWait(
            `「听这响亮的嚎叫声，${sc()}和野狗的崽果然个顶个结实。」`,
          );
        } else {
          await era.printAndWait(
            `「听这哭声就明白……${sc()}又生了个野狗种。」`,
          );
        }
      } else if (view.event.妊娠相手 === 6) {
        await era.printAndWait(
          `「又是三只眼的怪物……哈哈，${sc()}都快生习惯了！」`,
        );
        await era.printAndWait(
          `${target_name}盯着襁褓里的怪胎，冷笑着摇了摇头。`,
        );
      } else if (view.event.妊娠相手 === 7) {
        await era.printAndWait(`「又是狂王殿下和${sc()}的种……挺好，筹码更厚了。」`);
      } else {
        await era.printAndWait(
          `「烦死了，拿远点！谁爱养谁养去！」`,
        );
        await era.printAndWait(
          `${target_name}满脸嫌弃地转过身，根本不想碰那孩子。`,
        );
      }
      // CFLAG:272  = 1（变量语义：CFLAG 族，272）
      kojo.生产 = 1;
    }
  }

  if (game.train.初吻与自我口上 === 13) {
    if (
      era.get(`talent:${target}:85`) ||
      0 ||
      era.get(`talent:${target}:76`) ||
      0
    ) {
      if (era.get(`talent:${target}:153`) || 0) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「照这么长下去，等这小鬼大了，怕是要比${sc()}还黑心呢。」`,
          );
        } else {
          await era.printAndWait(
            `「这孩子以后多半是个小恶棍，比${sc()}还难缠。」`,
          );
        }
        await era.printAndWait(
          `${target_name}单手托着临产隆起的小腹，神色散漫。`,
        );
      } else if (era.get(`talent:${target}:154`) || 0) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「看什么看，${sc()}给亲生崽喂口奶很稀奇？」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「别站那儿干瞪眼……生都生了，${sc()}总不能真饿死他吧。」`,
          );
        } else {
          await era.printAndWait(
            `「亲手奶孩子这种事轮到${sc()}头上……呵，世事真够讽刺的。」`,
          );
        }
        await era.printAndWait(`${target_name}嘴上嫌弃，抱孩子的动作却稳得很。`);
      } else {
        await era.printAndWait(
          `「育儿室里整天哭哭啼啼的，吵得人脑仁疼。」`,
        );
        await era.printAndWait(
          `${target_name}抱着孩子，脸上挂着半嫌弃半无奈的笑。`,
        );
      }
    }
    // CFLAG:273  = 1（变量语义：CFLAG 族，273）
    kojo.育儿室 = 1;
  }

  if (game.train.初吻与自我口上 === 14) {
    if (
      era.get(`talent:${target}:85`) ||
      0 ||
      era.get(`talent:${target}:76`) ||
      0
    ) {
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「走了正好，少个拖油瓶耳根清静多了……啧，沙子进眼了。」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `「翅膀硬了就飞走了啊……行吧，${sc()}本来也不是什么贤妻良母。」`,
        );
      } else {
        await era.printAndWait(
          `「终于清静了……清静点好，省得操心……可恶。」`,
        );
      }
    }
    // CFLAG:274  = 1（变量语义：CFLAG 族，274）
    kojo.亲离 = 1;
  }

  // 寿命延长（TFLAG:13 = 15）：唯一的真调用点 page-shop-labo.js:1550
  // （买寿命后 with_self_kojo(15, SELF_KOJO)）。此前 22 份**全都没有接**，
  // K6 也一直静默 ， 本份补上，按 talent:85（爱慕）/76（淫乱）/兜底分档。
  if (game.train.初吻与自我口上 === 15) {
    if (era.get(`talent:${target}:85`) || 0) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「把我的命续长了？行啊魔王大人，既买了单，往后可别想半路甩开${sc()}。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「多出来的这些年，够你慢慢折腾${sc()}了……可别让我无聊啊。${heart(1)}」`,
        );
      }
    } else if (era.get(`talent:${target}:76`) || 0) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「命变长了，意味着还能多玩好多回呢……这笔投资我认了。」`,
        );
      } else {
        await era.printAndWait(
          `「多活这么久，${sc()}这身子怕是要被你榨上千百回吧？行，来啊。」`,
        );
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「连性命都能花钱续买……呵，你这是打算把人压榨到死都不放手？」`,
        );
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「原来${sc()}这条命，在你眼里也是明码标价的买卖啊。」`);
      }
    }
  }

  if (game.train.初吻与自我口上 === 999) {
    if (era.get(`talent:${target}:85`) || 0) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「啧……明明还有几笔账没跟你算完呢……」`);
      } else {
        await era.printAndWait(`「魔王大人……${sc()}还没玩够呢，这就散场，真不划算……」`);
      }
      await era.printAndWait(
        `${target_name}的手指在床单上抓紧了一瞬，随后缓缓松开，再无声息。`,
      );
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「……行吧，折腾一辈子，总算到站了。」`);
      } else {
        await era.printAndWait(`「呵……原来收场这么利落，省事了。」`);
      }
    }
  }

  if (game.train.初吻与自我口上 === 998) {
    if (era.get(`talent:${target}:85`) || 0) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「可惜……没法陪你赢到最后了。」`);
      } else {
        await era.printAndWait(`「魔王大人……这回${sc()}先撤一步，账以后再算……」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「逃不过这一刀……行，算我技不如人。」`);
      } else {
        await era.printAndWait(`「啧……终究还是栽在这儿了……」`);
      }
    }
  }

  // TFLAG:13  = 0（变量语义：TFLAG 族，13）
  game.train.初吻与自我口上 = 0;

  return 0;
}

// dungeon_ryouzyoku_k6

async function dungeon_ryouzyoku_k6(rand) {
  const {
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
  } = bind_ctx(rand);

  if ((era.get(`talent:${target}:0`) || 0) === 1) {
    await era.printAndWait(`「开什么玩笑……${sc()}的头一回，怎么可能折在你们这群杂碎手里……」`);

    if (
      (era.get(`talent:${target}:21`) || 0) === 1 ||
      (era.get(`talent:${target}:22`) || 0) === 1
    ) {
      await era.printAndWait(`「别碰我……滚开……」`);

      return 0;
    } else if (
      (era.get(`talent:${target}:17`) || 0) === 1 ||
      (era.get(`talent:${target}:31`) || 0) === 1 ||
      (era.get(`talent:${target}:36`) || 0) === 1
    ) {
      await era.printAndWait(`「停手！放过我，条件随便你开，别毁了这笔买卖……」`);

      if (
        (era.get(`talent:${target}:106`) || 0) === 1 ||
        (era.get(`exp:${target}:1`) || 0) > 0
      ) {
        await era.printAndWait(`「要泻火用后面行不行？只要留我一条命，后面随便你折腾……」`);
      }

      if ((era.get(`exp:${target}:22`) || 0) > 0) {
        await era.printAndWait(`「用嘴伺候你也行，手艺包你满意……别动真格的……」`);
      }
    } else if (
      (era.get(`talent:${target}:11`) || 0) === 1 ||
      (era.get(`talent:${target}:12`) || 0) === 1 ||
      (era.get(`talent:${target}:15`) || 0) === 1 ||
      (era.get(`talent:${target}:30`) || 0) === 1 ||
      (era.get(`talent:${target}:34`) || 0) === 1
    ) {
      await era.printAndWait(`「记住我这张脸……只要我还喘着气，早晚连本带利剐了你！」`);
    } else if (
      (era.get(`talent:${target}:10`) || 0) === 1 ||
      (era.get(`talent:${target}:26`) || 0) === 1
    ) {
      await era.printAndWait(`「都给我去死！最好一起烂死在这鬼地方！」`);
    } else {
      await era.printAndWait(`「啧……晦气！我还没捞够本，怎么能栽在这种破地方……」`);
    }
  } else {
    await era.printAndWait(`「真够丢人的……居然被这种下等货色压在身下……」`);

    if (
      (era.get(`talent:${target}:21`) || 0) === 1 ||
      (era.get(`talent:${target}:22`) || 0) === 1
    ) {
      await era.printAndWait(`「脏死了……少拿爪子碰我……」`);

      return 0;
    } else if (
      (era.get(`talent:${target}:17`) || 0) === 1 ||
      (era.get(`talent:${target}:31`) || 0) === 1 ||
      (era.get(`talent:${target}:36`) || 0) === 1
    ) {
      await era.printAndWait(
        `「饶我一命……算我求你！放我走，${sc()}这副身子你爱怎么用都行！」`,
      );

      if (
        (era.get(`talent:${target}:106`) || 0) === 1 ||
        (era.get(`exp:${target}:1`) || 0) > 0
      ) {
        await era.printAndWait(
          `「后面早就开发熟了！你想怎么玩都成，只要别要我的命……」`,
        );
      }

      if ((era.get(`exp:${target}:22`) || 0) > 0) {
        await era.printAndWait(`「我用嘴伺候你到满意为止……放过我吧……」`);
      }
    } else if (
      (era.get(`talent:${target}:11`) || 0) === 1 ||
      (era.get(`talent:${target}:12`) || 0) === 1 ||
      (era.get(`talent:${target}:15`) || 0) === 1 ||
      (era.get(`talent:${target}:30`) || 0) === 1 ||
      (era.get(`talent:${target}:34`) || 0) === 1
    ) {
      await era.printAndWait(`「笑吧，趁现在多笑两声……哪天翻了盘，我亲手把你剁碎了喂狗！」`);
    } else if (
      (era.get(`talent:${target}:10`) || 0) === 1 ||
      (era.get(`talent:${target}:26`) || 0) === 1
    ) {
      await era.printAndWait(`「全死绝算了！你们这群畜生，一个都别想善终！」`);
    } else {
      await era.printAndWait(`「该死……血本无归了……我才不要就这么死在这儿！」`);
    }
  }

  return 0;
}

// dungeon_ryouzyoku_after_k6

async function dungeon_ryouzyoku_after_k6(rand) {
  const {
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
  } = bind_ctx(rand);

  if ((era.get(`talent:${target}:0`) || 0) === 1) {
    await era.printAndWait(`「滚开……唔，痛死了……」`);

    if (
      (era.get(`talent:${target}:21`) || 0) === 1 ||
      (era.get(`talent:${target}:22`) || 0) === 1
    ) {
      await era.printAndWait(`「啧……脏东西，总有一天连本带利讨回来。」`);

      return 0;
    }

    if ((era.get(`exp:${target}:1`) || 0) > 20) {
      await era.printAndWait(`「后面……还在发麻……」`);
      await era.printAndWait(`「真晦气……居然连那地方都被弄成这样。」`);
    }

    if ((era.get(`exp:${target}:22`) || 0) > 20) {
      await era.printAndWait(`「够了……嘴都酸了，别再往里塞了……」`);
    }

    if ((era.get(`exp:${target}:20`) || 0) > 20) {
      await era.printAndWait(`「咳……唔啊，真够呛人的……」`);
    }
  } else {
    await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「哈……真狼狈，这笔账我记下了。」`);

    if (
      (era.get(`talent:${target}:21`) || 0) === 1 ||
      (era.get(`talent:${target}:22`) || 0) === 1
    ) {
      await era.printAndWait(`「……算我倒霉，下次可没这么便宜的事。」`);

      return 0;
    }

    if ((era.get(`exp:${target}:0`) || 0) > 20) {
      await era.printAndWait(`「下手没轻没重的……一群畜生……」`);
      await era.printAndWait(`「再这么折腾下去……真要被玩坏了……」`);
    }

    if ((era.get(`exp:${target}:1`) || 0) > 20) {
      await era.printAndWait(`「后面……合不拢了……」`);
      await era.printAndWait(`「啧，居然还有点发烫……真让人火大。」`);
    }

    if ((era.get(`exp:${target}:22`) || 0) > 20) {
      await era.printAndWait(`「嘴里全是腥味……别再拿那种东西蹭过来了……」`);
    }

    if ((era.get(`exp:${target}:20`) || 0) > 20) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「咳啊……喉咙都要被顶破了……」`);
    }
  }

  return 0;
}

// benki_koujo_k6

async function benki_koujo_k6(rand) {
  const {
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
  } = bind_ctx(rand);
  const a = target;

  if (game.train.肉便器行动 === 0) {
    if (game.dungeon.肉便器常识改写 === 1) {
      await era.printAndWait(
        `「行吧，肉便器服务是吧？连你们这种看着就倒胃口的货色都要『完全服从』，放宽心，我按规矩办事。」`,
      );
      await era.printAndWait(
        `「丑话说在前头，${sc()}最烦又丑又臭的玩意儿，闻着就反胃。」`,
      );
      await era.printAndWait(
        `「不过既然『完全服从』，嘴活肯定伺候到位，连最后一滴都给你们舔干净，别磨叽了♪」`,
      );
    } else if ((era.get(`talent:${target}:76`) || 0) === 1) {
      await era.printAndWait(
        `「一群没见过世面的蠢货，能用上我这种级别的便器，算你们祖上积德！」`,
      );
    } else if (era.get(`talent:${a}:85`) || 0) {
      await era.printAndWait(`「是我伺候不周！别打了，我这就改……」`);
    } else if ((era.get(`abl:${a}:16`) || 0) >= 5) {
      await era.printAndWait(`「还不够卖力么……行，我再卖力点就是了……」`);
    } else {
      await era.printAndWait(`「别过来！滚开，谁来搭把手啊……」`);
    }
  } else if (game.train.肉便器行动 === 1) {
    if ((era.get(`talent:${a}:76`) || 0) === 1) {
      await era.printAndWait(
        `「${sc()}就是爱当肉便器的疯女人，来啊，有种就把我操到起不来♪♪」`,
      );
    } else if (era.get(`talent:${a}:85`) || 0) {
      await era.printAndWait(`「排好队，我这就一个个伺候……」`);
    } else if ((era.get(`abl:${a}:16`) || 0) >= 5) {
      await era.printAndWait(`「行了行了，我来伺候还不行么……」`);
    } else {
      await era.printAndWait(`「别围过来！放开我，救命啊……」`);
    }
  } else if (game.train.肉便器行动 === 2) {
    if ((era.get(`talent:${target}:136`) || 0) === 1) {
      await era.printAndWait(
        `「对，${sc()}就是头只配挨操的贱母猪！废话少说，赶紧往里捅啊！」`,
      );
    } else if ((era.get(`talent:${a}:76`) || 0) === 1) {
      await era.printAndWait(
        `「骂吧，${sc()}本来就是只认肉棒的母猪！有本事就让我叫出来啊！」`,
      );
    } else if (era.get(`talent:${a}:85`) || 0) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「要交配么……唔，还真够粗暴的……」`);
    } else if ((era.get(`abl:${a}:16`) || 0) >= 5) {
      await era.printAndWait(`「来吧，跟我交配……别磨蹭了……」`);
    } else {
      await era.printAndWait(`「疯了吧这群畜生……开什么国际玩笑……」`);
    }
  } else if (game.train.肉便器行动 === 3) {
    if (game.dungeon.肉便器常识改写 === 1) {
      await era.printAndWait(
        `「收到，规矩我懂${heart(1)}前后两张嘴一起伺候，赶紧操烂吧${heart(1)}」`,
      );
      await era.printAndWait(
        `「真操坏了你们可赔不起……算了，反正中了催眠也反抗不了，随你们折腾吧♪」`,
      );
      await era.printAndWait(
        `「这么乱灌下去，真怀上哪路杂种的孽种，我这辈子可就全赔进去了${heart(1)}」`,
      );
    } else if ((era.get(`talent:${target}:76`) || 0) === 1) {
      await era.printAndWait(
        `「就这点劲儿？再用力点！${sc()}这下面可不是给软脚虾准备的！」`,
      );
    } else if (era.get(`talent:${a}:85`) || 0) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「唔……撑得太狠了……好痛……」`);
    } else if ((era.get(`abl:${a}:16`) || 0) >= 5) {
      await era.printAndWait(`「前面后面都空着，爱用哪边自己挑……」`);
    } else {
      await era.printAndWait(`「放手！谁来救救我！」`);
    }
  } else if (game.train.肉便器行动 === 4) {
    if ((era.get(`talent:${a}:76`) || 0) === 1) {
      await era.printAndWait(
        `「${sc()}下面今天免费开张，有本事的就排着队来享福吧♪」`,
      );
    } else if (era.get(`talent:${a}:85`) || 0) {
      await era.printAndWait(`「别顶那里……唔啊啊，太深了……」`);
    } else if ((era.get(`abl:${a}:16`) || 0) >= 5) {
      await era.printAndWait(`「下面准备好了，快用吧……」`);
    } else {
      await era.printAndWait(`「停下！救命啊！」`);
    }
  } else if (game.train.肉便器行动 === 5) {
    if ((era.get(`talent:${a}:76`) || 0) === 1) {
      await era.printAndWait(`「后穴专场开张♪${sc()}这屁股用起来可比那些廉价货爽多了♪」`);
    } else if (era.get(`talent:${a}:85`) || 0) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「屁股里……怎么越来越热了……」`);
    } else if ((era.get(`abl:${a}:16`) || 0) >= 5) {
      await era.printAndWait(`「后面洗干净了，拿去用吧……」`);
    } else {
      await era.printAndWait(`「别碰后面！滚开！」`);
    }
  } else if (game.train.肉便器行动 === 6) {
    if ((era.get(`talent:${target}:76`) || 0) === 1) {
      await era.printAndWait(`「用嘴不收钱！趁我心情好，赶紧掏出来！」`);
    } else if (era.get(`talent:${target}:85`) || 0) {
      await era.printAndWait(`「拿来……快把肉棒塞进来……」`);
    } else if ((era.get(`abl:${target}:16`) || 0) >= 5) {
      await era.printAndWait(`「交给我吧，我用嘴伺候干净……」`);
    } else {
      await era.printAndWait(`「呕……这什么味儿……」`);
    }
  } else if (game.train.肉便器行动 === 7) {
    if ((era.get(`talent:${target}:136`) || 0) === 1) {
      await era.printAndWait(
        `「都等急了吧？家畜${target_name}上线了。今天也盯紧${sc()}怎么挨操，手别停啊♪」`,
      );
    } else if ((era.get(`talent:${target}:76`) || 0) === 1) {
      await era.printAndWait(
        `${maybe_opener('breath', target, 0.15)}「都睁大狗眼看好了，${sc()}这副丢人现眼的活春宫，错过可没重播！」`,
      );
    } else if (era.get(`talent:${target}:85`) || 0) {
      await era.printAndWait(
        `「看吧看吧，把${sc()}这副狼狈样全刻进脑子里，省得你们白花钱！」`,
      );
    } else if ((era.get(`abl:${target}:16`) || 0) >= 5) {
      await era.printAndWait(`「${sc()}都在镜头前摆好架势了……不看可亏大了。」`);
    } else {
      await era.printAndWait(`「${sc()}已经就位了，看客们别眨眼啊。」`);
    }
  } else if (game.train.肉便器行动 === 8) {
    if ((era.get(`talent:${target}:76`) || 0) === 1) {
      await era.printAndWait(
        `「多谢各位捧场♪我是${target_name}。今天${sc()}特地雇了个风尘姐妹来搭戏！」`,
      );
      await era.printAndWait(`「${sc()}们两个女人怎么缠在一起，各位可瞧仔细了♪」`);
    } else if (era.get(`talent:${target}:85`) || 0) {
      await era.printAndWait(
        `「又见面了♪${target_name}开播。今天${sc()}请了位老手姐妹来助兴！」`,
      );
      await era.printAndWait(`「${sc()}们待会儿的戏码，绝对值回票价♪」`);
    } else if ((era.get(`abl:${target}:16`) || 0) >= 5) {
      await era.printAndWait(
        `「今天找了个风尘女人来搭伙，待会儿就在屋里开干了……」`,
      );
    } else {
      await era.printAndWait(
        `${maybe_opener('lashes', target, 0.15)}「行吧，今天叫了个妓女来配戏，马上就进屋办事……」`,
      );
    }
  } else if (game.train.肉便器行动 === 9) {
    if ((era.get(`talent:${target}:76`) || 0) === 1) {
      await era.printAndWait(
        `「谢各位赏脸♪${target_name}准时开播。今天${sc()}拎着水晶球跑外头来了……」`,
      );
      await era.printAndWait(`「${sc()}这就脱光了走秀，眼神别乱飘啊♪」`);
    } else if (era.get(`talent:${target}:85`) || 0) {
      await era.printAndWait(
        `「感谢打赏♪${target_name}在这儿。今天${sc()}带水晶球出门搞点刺激的……」`,
      );
      await era.printAndWait(`「${sc()}现在全身全脱光了，看够本了没♪」`);
    } else if ((era.get(`abl:${target}:16`) || 0) >= 5) {
      await era.printAndWait(`「今天就在地下城里光着身子瞎转悠，爱看不看……」`);
    } else {
      await era.printAndWait(`「脱光了在地下城里溜达，真是够荒唐的差事……」`);
    }
  }

  return 0;
}

// dungeon_victory_k6

async function dungeon_victory_k6(rand) {
  const {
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
  } = bind_ctx(rand);
  const a = target;

  await era.printAndWait(`「啧，就这点斤两也敢在我面前叫板。」`);

  if (
    (era.get(`talent:${target}:21`) || 0) === 1 ||
    (era.get(`talent:${target}:22`) || 0) === 1
  ) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「碍事，滚吧！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「太弱了，连热身都算不上。」`);
    } else {
      await era.printAndWait(`「去死，省得占地方。」`);
    }

    return 0;
  } else if (
    (era.get(`talent:${target}:11`) || 0) === 1 ||
    (era.get(`talent:${target}:12`) || 0) === 1 ||
    (era.get(`talent:${target}:15`) || 0) === 1 ||
    (era.get(`talent:${target}:30`) || 0) === 1 ||
    (era.get(`talent:${target}:34`) || 0) === 1
  ) {
    if (rand_n(4) === 0) {
      await era.printAndWait(`「就这点本事？废物就该早点闭嘴躺平。」`);
    } else if (rand_n(3) === 0) {
      await era.printAndWait(`「长得就够倒胃口了，打起来更烂！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「没脑子的下等货，白送上门挨宰！」`);
    } else {
      await era.printAndWait(`「看清差距了吧，这就是你的下场。」`);
    }
  } else if (
    (era.get(`talent:${target}:10`) || 0) === 1 ||
    (era.get(`talent:${target}:26`) || 0) === 1
  ) {
    if (rand_n(4) === 0) {
      await era.printAndWait(`「行了，别再爬起来恶心人了……」`);
    } else if (rand_n(3) === 0) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「就这？我还以为多难啃的骨头呢……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「区区杂鱼也敢往上凑，自找苦吃……」`);
    } else {
      await era.printAndWait(`「白紧张一场，原来是个一碰就碎的草包……」`);
    }

    return 0;
  } else {
    if (rand_n(4) === 0) {
      await era.printAndWait(`「扫完这堆垃圾，空气都顺畅多了。」`);
    } else if (rand_n(3) === 0) {
      await era.printAndWait(`「没用的东西，死就死了，还把我的鞋溅脏了！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「这摊脏血看着就晦气，赶紧离远点。」`);
    } else {
      await era.printAndWait(`「又脏又蠢，简直是群一无是处的废料！」`);
    }
  }

  if (
    ((era.get(`base:${a}:0`) || 0) * 100) / ((era.get(`maxbase:${a}:0`) || 0) < 50) ||
    ((era.get(`base:${a}:1`) || 0) * 100) / ((era.get(`maxbase:${a}:1`) || 0) < 50)
  ) {
    await era.printAndWait(`（消耗比预想的大……得算好退路，别阴沟里翻船。）`);
  } else {
    await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「哈哈，这片地方已经没人能拦住${sc()}了！」`);
  }

  return 0;
}

// dungeon_attack_k6

async function dungeon_attack_k6(rand) {
  const {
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
  } = bind_ctx(rand);

  if (view.invasion.状态 === 2) {
    if (
      (era.get(`talent:${target}:21`) || 0) === 1 ||
      (era.get(`talent:${target}:22`) || 0) === 1
    ) {
      await era.printAndWait(`「别挡道，趁早滚开。」`);

      return 0;
    } else if (
      (era.get(`talent:${target}:11`) || 0) === 1 ||
      (era.get(`talent:${target}:12`) || 0) === 1 ||
      (era.get(`talent:${target}:15`) || 0) === 1 ||
      (era.get(`talent:${target}:30`) || 0) === 1 ||
      (era.get(`talent:${target}:34`) || 0) === 1
    ) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「杂碎，给我去死！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「省点力气，直接下地狱吧！」`);
      } else {
        await era.printAndWait(`「肮脏的垃圾，别脏了我的眼！」`);
      }
    } else if (
      (era.get(`talent:${target}:10`) || 0) === 1 ||
      (era.get(`talent:${target}:26`) || 0) === 1
    ) {
      await era.printAndWait(`「什么鬼东西……别靠近我，去死啊！」`);

      return 0;
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「从${sc()}眼前滚远点！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「看见我还敢愣着不跑？嫌命长是吧！」`);
      } else {
        await era.printAndWait(`「真是丑得让人想吐。」`);
      }
    }
  } else {
    if (
      (era.get(`talent:${target}:21`) || 0) === 1 ||
      (era.get(`talent:${target}:22`) || 0) === 1
    ) {
      await era.printAndWait(`「速战速决，别耽误我时间。」`);

      return 0;
    } else if (
      (era.get(`talent:${target}:11`) || 0) === 1 ||
      (era.get(`talent:${target}:12`) || 0) === 1 ||
      (era.get(`talent:${target}:15`) || 0) === 1 ||
      (era.get(`talent:${target}:30`) || 0) === 1 ||
      (era.get(`talent:${target}:34`) || 0) === 1
    ) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「到此为止，乖乖受死吧！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「胜负早就定了，识相的赶紧跪下投降！」`);
      } else {
        await era.printAndWait(`「嘁，拿你那套廉价正义当饭吃？看清实力的差距吧！」`);
      }
    } else if (
      (era.get(`talent:${target}:10`) || 0) === 1 ||
      (era.get(`talent:${target}:26`) || 0) === 1
    ) {
      await era.printAndWait(`「魔王大人给的筹码摆在这儿，我可没打算输！」`);

      return 0;
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「蠢货……乖乖躺好，我来教你怎么快活！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「看你还有点用处，赏你个机会给${sc()}当狗吧！」`);
      } else {
        await era.printAndWait(`「你这副德行，拿去当肉便器倒是挺划算！」`);
      }
    }
  }

  return 0;
}

// colosseum_kojo_6

async function colosseum_kojo_6(rand) {
  const {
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
  } = bind_ctx(rand);

  if (era_flag.selectcom == 55 || era_flag.selectcom == 200) {
    if ((era.get(`base:${target}:1`) || 0) <= 0) {
      await era.printAndWait(`${target_name}双腿发软，显然已经连站稳的力气都没剩多少。`);
    } else {
      await era.printAndWait(`${target_name}冷眼打量着对手，凛冽的杀气让对面不由得退了半步。`);
    }
    return 0;
  }

  if (era_flag.selectcom == 56 || (era_flag.selectcom >= 201 && era_flag.selectcom <= 207)) {
    if ((era.get(`base:${target}:1`) || 0) <= 0) {
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        await era.printAndWait(`「够了……${assi_name}，这回算我栽了，放过我吧……」`);
        await era.printAndWait(
          `气力见底的${target_name}死死抠住死斗场的石壁，不甘地咬紧牙关。`,
        );
      } else {
        await era.printAndWait(`「行了，要杀要剐随你便……算我倒霉……」`);
        await era.printAndWait(
          `耗尽体力的${target_name}靠着死斗场冰冷的墙面，眼底满是不甘。`,
        );
      }
    } else {
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        await era.printAndWait(
          `「哼，${assi_name}这点三脚猫功夫，我早就看透了！」`,
        );
        await era.printAndWait(`${target_name}冷笑着挑衅${assi_name}，半步不肯示弱。`);
      } else {
        await era.printAndWait(
          `「就那种蠢货怪物，${sc()}一个人能放倒十只！来啊，少废话！」`,
        );
        await era.printAndWait(
          `面对死斗场里狰狞的怪物，${target_name}嘴上依然半点不饶人。`,
        );
      }
    }
    return 0;
  }

  if (era_flag.selectcom === 31) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(
        `「停……嘴里塞不下了……会扯破的……唔、呜咕噜……！」`,
      );
      // 同一行输出：三条无后缀 PRINTFORM/PRINT 连续不换行，末行
      // PRINTFORMW 才收行。两条 SIF（助手有阴茎 / 持假阳具）的条件提到语句外取值，
      // 片段文本留在输出语句里（#621）
      const assi_has_penis_7493 =
        (era.get(`talent:${assi}:121`) || 0) === 1 ||
        (era.get(`talent:${assi}:122`) || 0) === 1;
      const assi_dildo_7495 = !assi_has_penis_7493 && era.get('item:4') === 1; // ITEM:PBAND 是内建非角色变量（4 号 = 假阳具），不再改写（#552）
      await era.printAndWait(
        `${assi_name}毫不客气地将` +
          (assi_has_penis_7493 ? `阴茎` : '') +
          (assi_dildo_7495 ? `假阳具` : '') +
          `顶进${target_name}嘴里。她被迫吞吐着，眉眼间却透出几分奇异的亢奋。`,
      );
    } else {
      await era.printAndWait(`「咳……这什么馊味儿……唔啊、呜咕噜……！」`);
      await era.printAndWait(`${target_name}皱着眉，被迫含住那根散发着恶臭的肉棒。`);
    }
    return 0;
  }

  if (era_flag.selectcom === 5) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(
        `「${assi_name}……手拿开，别乱揉${sc()}的身子……唔、啊呜！」`,
      );
      await era.printAndWait(`${target_name}被${assi_name}按住胸部反复揉弄。`);
    } else {
      await era.printAndWait(`「痛死了……你下手不会轻点啊？给我撒手！」`);
      await era.printAndWait(
        `${target_name}的乳房被粗暴地抓揉，痛得她咬牙闷哼出声。`,
      );
    }
    return 0;
  }

  if (era_flag.selectcom === 21) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(
        `「你、你这疯子……下手这么狠……啊啊啊……够了，饶了我吧！」`,
      );
      // 同型（三条无后缀连写，末行 PRINTFORMW 收行；#621）
      const assi_has_penis_7526 =
        (era.get(`talent:${assi}:121`) || 0) === 1 ||
        (era.get(`talent:${assi}:122`) || 0) === 1;
      const assi_dildo_7528 = !assi_has_penis_7526 && era.get('item:4') === 1; // ITEM:PBAND = 4 号假阳具（#552）
      await era.printAndWait(
        `${assi_name}听着她的惨叫，用` +
          (assi_has_penis_7526 ? `阴茎` : '') +
          (assi_dildo_7528 ? `假阳具` : '') +
          `凶狠地凿进${target_name}的阴道。`,
      );
    } else if (game.train.死斗场敌种 === 206) {
      await era.printAndWait(`「痛……要裂开了……呜咿、咕啊啊……」`);
      await era.printAndWait(
        `${target_name}连骂人的力气都没了，只能任由巨魔粗暴摆布。`,
      );
    } else {
      await era.printAndWait(
        `「${scf()}、${sc()}要是状态全满，你这种蠢货……唔、啊！」`,
      );
      await era.printAndWait(`${target_name}被怪物按在地上强行侵犯。`);
    }
    return 0;
  }

  if (era_flag.selectcom === 27) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(
        `「疯了吗你……别往后面硬塞……啊啊啊……屁股要被你捅烂了！」`,
      );
      // 同型（三条无后缀连写，末行 PRINTFORMW 收行；#621）
      const assi_has_penis_7550 =
        (era.get(`talent:${assi}:121`) || 0) === 1 ||
        (era.get(`talent:${assi}:122`) || 0) === 1;
      const assi_dildo_7552 = !assi_has_penis_7550 && era.get('item:4') === 1; // ITEM:PBAND = 4 号假阳具（#552）
      await era.printAndWait(
        `${assi_name}无视她的哭喊，用` +
          (assi_has_penis_7550 ? `阴茎` : '') +
          (assi_dildo_7552 ? `假阳具` : '') +
          `蛮横地贯入${target_name}的肛门。`,
      );
    } else if (game.train.死斗场敌种 === 206) {
      await era.printAndWait(`「痛死了……快拔出去……呜咿、咕啊啊……」`);
      await era.printAndWait(
        `${target_name}浑身发颤，只能在巨魔身下发出破碎的呻吟。`,
      );
    } else {
      await era.printAndWait(
        `「${scf()}、${sc()}要是还能动弹……绝不会……啊啊啊……别碰后面！」`,
      );
      await era.printAndWait(`${target_name}的肛门正被怪物们轮番蹂躏。`);
    }
    return 0;
  }

  if (era_flag.selectcom === 51) {
    await era.printAndWait(
      `「呵、这种三流货色的……春药……对我才不管用……唔、嗯啊……」`,
    );
    return 0;
  }

  return 0;
}

// ntr_koujo_k6

async function ntr_koujo_k6(rand, P) {
  const {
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
  } = bind_ctx(rand);
  P = P ?? 0;

  if (kojo.NTR再捕获 === 0) {
    // CFLAG:650  = 1（变量语义：CFLAG 族，650）
    kojo.NTR再捕获 = 1;
  }

  if (P === 1) {
    if (
      era.get(`talent:${target}:76`) ||
      0 ||
      era.get(`talent:${target}:85`) ||
      0
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「住手！${sc()}的身子……目前还只记在魔王大人账上……唔、啊啊啊！」`,
        );
      } else {
        await era.printAndWait(`「放开……${sc()}还没打算换靠山……魔王大人以外的人……唔啊、啊啊！」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「见鬼……怎么回事……${sc()}的身体怎么自己在迎合……啊！」`,
        );
      } else {
        await era.printAndWait(`「停下……${sc()}明明烦透了……为什么……啊啊、腰不听使唤了！」`);
      }
    }
    // CFLAG:651  = 1（变量语义：CFLAG 族，651）
    kojo.NTR_651 = 1;
  } else if (P === 2) {
    if (
      era.get(`talent:${target}:76`) ||
      0 ||
      era.get(`talent:${target}:85`) ||
      0
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「后面……被这么粗的东西撑开了……啊啊、不行了……哇啊${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「又顶进来了……这么大……啊啊、受不了了${heart(1)}」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「连这种戏码都让${sc()}撞上了……不过真要服软的话……唔啊、好像也不算亏本嘛♪」`,
        );
      } else {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「真要向强者低头……唔啊、仔细算算，对${sc()}来说也不算坏买卖♪」`);
      }
    }
    // CFLAG:652  = 1（变量语义：CFLAG 族，652）
    kojo.NTR_652 = 1;
  } else if (P === 3) {
    if (era.get(`talent:${target}:136`) || 0) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「当着人面被狗干……啊啊啊……${sc()}果然骨子里烂透了，居然越看越兴奋……盯着看啊！看清楚了！啊、啊啊啊${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「看啊……看看被畜生折腾成这样的${sc()}……别移开眼……啊、啊啊啊${heart(1)}」`);
      }
    } else if (
      era.get(`talent:${target}:76`) ||
      0 ||
      era.get(`talent:${target}:85`) ||
      0
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「真丢人啊……那家伙要是瞧见我这副德行，大概会气疯吧……唔、啊啊啊${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「真是奇耻大辱……要是被那家伙撞见……唔、啊啊啊！」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「滚开……别碰我……混账……啊、喂……唔啊啊啊！」`,
        );
      } else {
        await era.printAndWait(`「别摸那里……该死的……啊、唔啊啊啊！」`);
      }
    }
    // CFLAG:653  = 1（变量语义：CFLAG 族，653）
    kojo.NTR_653 = 1;
  } else if (P === 4) {
    if (
      era.get(`talent:${target}:76`) ||
      0 ||
      era.get(`talent:${target}:85`) ||
      0
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「再用力点……狂王大人……${sc()}脑子都要烧空了……要坏掉了${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「更狠一点……狂王大人……${sc()}快撑不住了……啊啊${heart(1)}」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「狂王大人的本事……确实比旧主强多了……啊啊、停不下来了♪」`,
        );
      } else {
        await era.printAndWait(`「狂王大人的腰……真够劲儿……啊啊、已经回不去了♪」`);
      }
    }
    // CFLAG:654  = 1（变量语义：CFLAG 族，654）
    kojo.NTR_654 = 1;
  } else if (P === 5) {
    if (
      era.get(`talent:${target}:76`) ||
      0 ||
      era.get(`talent:${target}:85`) ||
      0
    ) {
      await era.printAndWait(
        `「不够……还要更多大肉棒……${heart(1)} ${sc()}现在满脑子就只剩挨操了……${heart(1)}」`,
      );
    } else {
      await era.printAndWait(
        `「${sc()}前面后面早就湿透了……唔啊、停不下来……${scf()}、${sc()}就当你们大家的肉便器好了♪」`,
      );
    }
    // CFLAG:655  = 1（变量语义：CFLAG 族，655）
    kojo.NTR_655 = 1;
  } else if (P === 6) {
    if (
      era.get(`talent:${target}:76`) ||
      0 ||
      era.get(`talent:${target}:85`) ||
      0
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「旧主子算什么东西，在${sc()}眼里早就过时了……啊啊、谁能给足快感我跟谁……哇啊${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「魔王早就成过去式了……${sc()}现在只认够粗够狠的肉棒……哇啊${heart(1)}」`);
      }
    } else {
      await era.printAndWait(
        `「都过来吧……排好队……唔啊、把你们的精液全灌进我这个肉便器里吧♪」`,
      );
    }
    // CFLAG:656  = 1（变量语义：CFLAG 族，656）
    kojo.NTR_656 = 1;
  } else if (P === 7) {
    if (
      era.get(`talent:${target}:76`) ||
      0 ||
      era.get(`talent:${target}:85`) ||
      0
    ) {
      await era.printAndWait(
        `「${sc()}现在是狂王殿下的人了……那破旧窝，谁稀罕回去啊${heart(1)}」`,
      );
      await era.printAndWait(
        `「以后伺候狂王大人这门好差事，就归我包圆了${heart(1)}」`,
      );
    } else {
      await era.printAndWait(
        `「魔王大人，识时务者为俊杰……你的旧部下，已经跳槽到狂王殿下那边了♪」`,
      );
    }
    // CFLAG:657  = 1（变量语义：CFLAG 族，657）
    kojo.NTR_657 = 1;
  } else if (P === 20) {
    if (
      era.get(`talent:${target}:76`) ||
      0 ||
      era.get(`talent:${target}:85`) ||
      0
    ) {
      if (view.event.妊娠相手 === 1) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「那是${sc()}怀胎生下来的孩子……少拿去当筹码，还给我……」`,
        );
      } else {
        await era.printAndWait(
          `「事已至此，${sc()}也不打算装清高了……这孩子，就归狂王大人吧。」`,
        );
      }
    } else {
      await era.printAndWait(
        `「魔王大人，瞧见${sc()}生下的孩子了吗？眉眼倒挺精神吧？」`,
      );
      await era.printAndWait(`「顺便一提，今天下面也被狂王殿下灌得满满当当呢♪」`);
    }
  }
  return 0;
}

// exucution_koujo_k6

async function exucution_koujo_k6(rand) {
  const {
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
  } = bind_ctx(rand);
  // 处刑补层的档位判据（屈服刻印 Lv3）；A 多变体 / B 关系追加见各档注释。
  const mark2 = era.get(`mark:${target}:2`) || 0;

  if (game.event.犬射精或处刑口上 === 4) {
    // A：肉便器刑
    if (rand_n(4) === 0) {
      await era.printAndWait(
        `「换个条件行不行！要钱要命都好商量，别把我扔去给怪兽当肉便器！」`,
      );
    } else if (rand_n(3) === 0) {
      await era.printAndWait(
        `「喂……把我当成什么廉价货了！给怪物当玩具？真会开玩笑！」`,
      );
    } else if (rand_n(2) === 0) {
      await era.printAndWait(
        `「哪怕真被扔进那种烂泥坑，我死前也得先咬断谁的脖子！」`,
      );
    } else {
      await era.printAndWait(`「行啊，放马过来，至少让那群废物记住是谁咬伤了他们！」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「魔王大人……你给的这份厚礼，我可记在账上了♪」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「啧，身子居然比脑子先诚实起来了……这群畜生♪」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「浑身使不上劲……行吧，随你们怎么折腾……」`);
    } else {
      await era.printAndWait(`「可恶……我居然落魄到要给这种东西当泄欲工具！」`);
    }
  } else if (game.event.犬射精或处刑口上 === 5) {
    // A：士兵化
    if (rand_n(4) === 0) {
      await era.printAndWait(
        `「干什么！${sc()}、${sc()}才不要变成傀儡……哈啊、啊啊啊……」`,
      );
    } else if (rand_n(3) === 0) {
      await era.printAndWait(`「住手！别往我脑子里灌垃圾！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「神智在往外漏……咳、真叫人恶心……」`);
    } else {
      await era.printAndWait(`「下命令？呵……想让我跪，你还嫩了点……」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「魔王大人……趁我还没忘干净，记住我这张脸……」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「服从……哈、见鬼，膝盖自己就弯下去了……」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「遵命……哈、我……遵命……」`);
    } else {
      await era.printAndWait(`「滚开！我宁可死，也不当你们的看门狗！」`);
    }
  } else if (game.event.犬射精或处刑口上 === 6) {
    // A：示众
    if (rand_n(4) === 0) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「都给我等着！${sc()}早晚把今天这笔账翻倍讨回来！」`);
    } else if (rand_n(3) === 0) {
      await era.printAndWait(`「看够了没？这就是你们对待女武将的全部本事？」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「台下每张脸我都记牢了，将来一个都别想赖账！」`);
    } else {
      await era.printAndWait(`「哼……要看就看，至少我是站着受的！」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「魔王大人……今天这份屈辱，以后连本带利还给你♪」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「被这么多双眼睛盯着，身子居然在发热……真火大♪」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「爱怎么看就怎么看，反正我现在动弹不得……」`);
    } else {
      await era.printAndWait(`「畜生！把你们那副蠢笑收起来！」`);
    }
  } else if (game.event.犬射精或处刑口上 === 7) {
    // A：消去记忆后释放
    if (rand_n(4) === 0) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「连魔王军女武将的名号都懒得留？哈，那群蠢货记性真差……不过，连我自己都快想不起来了……」`);
    } else if (rand_n(3) === 0) {
      await era.printAndWait(`「连名字都要抹干净……呵，斩草除根倒是够利落。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「忘干净也好，省得我夜里睡不着，天天琢磨怎么宰了你们。」`);
    } else {
      await era.printAndWait(`「喂，别的随便抹，至少留个债主名字给我记着。」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(
        `「忘了又怎么样……下次碰上，我八成还是会栽在你手里吧……」`,
      );
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「脑子清空之后……这副身子还会记得那种滋味么♪」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「抹吧，我也懒得再背着这笔烂账过日子了……」`);
    } else {
      await era.printAndWait(`「等等……我是谁来着……刚才好像在跟谁算账……」`);
    }
  }
}

// museum_koujo_k6

async function museum_koujo_k6(rand) {
  const {
    rand_n,
    target,
    target_name,
    sc,
  } = bind_ctx(rand);
  const a = target; // 源 %SAVESTR:A%（分发前 TARGET=A）

  if (game.event.博物馆口上 === 0) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「谁稀罕给你当什么破石像！」`);
      await era.printAndWait(`${target_name}冷笑着竖起中指，半点不怵。`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「盯什么盯？眼珠子不想要了是吧！」`);
    } else {
      await era.printAndWait(`「就算冻成石头，我也记着你们每张脸，早晚挨个收账！」`);
    }
  } else if (game.event.博物馆口上 === 1) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「哪怕做成标本，我做鬼也要啃穿你的喉咙！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「做成标本摆着很得意？我诅咒你们一个接一个全死绝……」`);
    } else {
      await era.printAndWait(`「谁敢在我面前笑出声，我就死死记住他那张臭嘴！」`);
    }
  } else if (game.event.博物馆口上 === 2) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「浇成蜡像我也饶不了你！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「蜡像？等哪天化了，我头一个拿滚蜡浇烂你们的脸！」`);
    } else {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「脸僵住了我也不会陪笑……想看我服软？做梦！」`);
    }
  } else if (game.event.博物馆口上 === 3) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「把${sc()}扒成这样摆出来……把你们那双贼眼挪开！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「这姿势挑得真够下作……为了今天，以后我让你们挨个跪着还！」`);
    } else {
      await era.printAndWait(`「眼珠子往哪儿瞟呢！看脸……不，干脆给我滚出去！」`);
    }
  } else if (game.event.博物馆口上 === 4) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「${sc()}才不……绝不会变成……你的破……人偶……」`);
      await era.printAndWait(`直到彻底凝固，${chara_callname(a)}似乎都没察觉身上发生的异变。`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「把我的关节改成木偶？行，这笔改造费我记你账上了。」`);
    } else {
      await era.printAndWait(`「手指都动不了了……那我就先记住你们身上的臭味。」`);
    }
  } else if (game.event.博物馆口上 === 5) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「搞成这么块丑陋的铁疙瘩，品位真够差的……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「变成冷铁也好，省得被你们这群脏手摸来摸去。」`);
    } else {
      await era.printAndWait(`「再敲一下试试？等我能动弹，先拿你骨头听听响。」`);
    }
  } else if (game.event.博物馆口上 === 6) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「就这么冻成个中看不中用的摆件么……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「冻住就冻住，哼，想看我掉眼泪？门儿都没有。」`);
    } else {
      await era.printAndWait(`「隔着冰块看戏很爽吧？这笔乐子，我替你记着。」`);
    }
  } else if (game.event.博物馆口上 === 7) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「就这么被抽干活气，变成块死石头了……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「宝石像？亮得真刺眼，连我眼底的恨都照得一清二楚。」`);
    } else {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「摆在正中间供着？就不怕这石头里藏着要命的东西？」`);
    }
  } else if (game.event.博物馆口上 === 8) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「谁要给你们当家具用！滚开！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「当家具？谁敢往我身上放东西，我记住他那只手了。」`);
    } else {
      await era.printAndWait(`「坐吧，坐稳点……总有你再也站不起来的那天。」`);
    }
  } else if (game.event.博物馆口上 === 9) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「敢把我关进画框，小心我出来撕烂你的皮！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「要画就画凶点，别把我描成什么假惺惺的好人！」`);
    } else {
      await era.printAndWait(`「挂高点吧，我就待在墙上，看着你们什么时候倒大霉。」`);
    }
  }
}

// banishment_koujo_k6

async function banishment_koujo_k6(rand) {
  const { rand_n, target, target_name, sc } = bind_ctx(rand);

  // 【D 批】流放口上：76 淫乱 / 85 爱慕 / 兜底 三档，各档内 2-3 支变体，
  // 原句固定在兜底支的第一支。腔调不变：先大笑、再放狠话、最后一句破功。

  if (game.event.流放口上 === 0) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「力量全封了？哈哈，那正好，${sc()}干脆吃软饭，专心当您的玩物好了！」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「没了力气……哼，光靠这副身子，照样能把您榨到下不来床。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「别封啊……${sc()}还指望再帮您砍几个碍事的呢！」`);
      } else {
        await era.printAndWait(`「力量没了，${sc()}就没了讨价还价的本钱……您这是要弃子了？」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「开什么玩笑……${sc()}的力气全空了？这样一来，那些蠢货……真是荒唐透顶……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「手居然在抖……连剑柄都攥不紧……${sc()}还真是狼狈啊！」`);
      } else {
        await era.printAndWait(`「${sc()}、${sc()}居然会发怵……哈哈哈，真够难看的！」`);
      }
    }
    await era.printAndWait(`封印落定，${target_name}先是扯着嘴角大笑，笑到半截才僵住，低头死盯自己的手心。`);
  } else if (game.event.流放口上 === 1) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「变成男人？哈哈，那正好，以后换${sc()}来狠狠收拾您！」`);
      } else {
        await era.printAndWait(`「男人的身板……行啊，让${sc()}用这玩意儿把您弄哭一次试试。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「别闹了……变成这样，${sc()}以后还怎么让您抱啊！」`);
      } else {
        await era.printAndWait(`「您把${sc()}折腾成这副德行，往后这笔账我可只找您算！」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「把魔王军女武将改成男人？哈哈，行啊，这张脸随便你玩……别哪天自己后悔就行。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「胸口……平了？哈哈，这算哪门子恶趣味……」`);
      } else {
        await era.printAndWait(`「嗓子……全变调了……哈，${sc()}的声音……」`);
      }
    }
    await era.printAndWait(`${target_name}猛地掐住自己脖子，嚣张的笑声头一回卡死在喉咙里。`);
  } else if (game.event.流放口上 === 2) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「忘光了？那${sc()}就死皮赖脸缠着您重教，教到熟透为止。」`);
      } else {
        await era.printAndWait(`「脑子空了，身子还记得您的手劲……这事您比谁都清楚吧？」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「别的烂账全抹掉都行，唯独您……${sc()}不想忘！」`);
      } else {
        await era.printAndWait(`「全忘了的话，${sc()}以后连找谁报复都摸不着门路了啊！」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「连记忆一块儿清空？哼，真够省事的……至少把「我赢过」那几笔给我留着！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「那些打下来的地盘、攒下的账……全要抹成白纸？」`);
      } else {
        await era.printAndWait(`「住手……${sc()}想不起来了……见鬼，${sc()}真在往下忘！」`);
      }
    }
    await era.printAndWait(`${target_name}眼睛一眨不眨地盯着你，恨不得把你的脸刻进骨缝里。`);
  } else if (game.event.流放口上 === 3) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「变成猫？行啊，那${sc()}天天赖在您床上不下来，看您赶不赶得走。」`);
      } else {
        await era.printAndWait(`「变成畜生……啧，那您以后可得管${sc()}吃管住，少一顿都不行。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「不要……${sc()}还想用人话骂您、叫您呢……」`);
      } else {
        await era.printAndWait(`「变成那样，${sc()}就再也没法开口骂人……连句顺耳的话都说不出来了……」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「小动物？喂，别开这种下三滥的玩笑……连人话都说不了，我还怎么骂你这混账……唔、呜……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「手……长出肉垫和爪子了？喂、给我停下！」`);
      } else {
        await era.printAndWait(`「${sc()}的耳朵在乱晃……滚开，谁准你看我笑话了！」`);
      }
    }
    await era.printAndWait(`她骂到一半，嗓音陡然收细，彻底沦为含糊的呜咽。`);
  } else if (game.event.流放口上 === 4) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「送回去？好啊，那${sc()}就带着这副被调教熟的身子回去，把那群伪君子全搅疯！」`);
      } else {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「从前？哈哈，那会儿的${sc()}可还没尝过这些好滋味呢。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「回去了就再也见不着您……这种烂玩笑，一点都不好笑。」`);
      } else {
        await era.printAndWait(`「${sc()}早就不想回那个破地方了……打从跟了您那天起。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「送回当勇者之前？哼，合着我还得重走一遭挨打的老路……你可真是到最后都不肯干件好事。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「那个破村子……${sc()}走那会儿，好像还随口说过要衣锦还乡呢……」`);
      } else {
        await era.printAndWait(`「勇者？哈哈，${sc()}早就把那条傻路忘得一干二净了。」`);
      }
    }
    await era.printAndWait(`她冷笑着把话说完，末尾那几个字却轻得几乎散在风里。`);
  }
}

// public_exucution_koujo_k6

async function public_exucution_koujo_k6(rand) {
  const {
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
  } = bind_ctx(rand);

  if (game.event.公开处刑口上 === 0) {
    await era.printAndWait(
      `「喂、搞错了吧……让那群发情的野兽一起扑上来，${sc()}会被生生折腾死的！」`,
    );
  } else if (game.event.公开处刑口上 === 1) {
    await era.printAndWait(
      `「落网的俘虏就这么拿去杀鸡儆猴？魔王这套手段，还真是够毒辣的。」`,
    );
  } else if (game.event.公开处刑口上 === 2) {
    await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「捏碎魂魄还要全城直播？哈，真会做生意啊魔王大人……那就让整座地下城瞧瞧，我是怎么笑着断气的！」`);
  }
}

// grotesque_koujo_k6

async function grotesque_koujo_k6(rand) {
  const {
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
  } = bind_ctx(rand);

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

// enterenemy_koujo_k6

async function enterenemy_koujo_k6(rand) {
  const {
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
  } = bind_ctx(rand);
  const a = target;

  if (
    (era.get(`talent:${a}:21`) || 0) === 1 ||
    (era.get(`talent:${a}:22`) || 0) === 1
  ) {
    await era.printAndWait(`「开工了，速战速决。」`);
  } else if (
    (era.get(`talent:${a}:11`) || 0) === 1 ||
    (era.get(`talent:${a}:12`) || 0) === 1 ||
    (era.get(`talent:${a}:15`) || 0) === 1 ||
    (era.get(`talent:${a}:30`) || 0) === 1 ||
    (era.get(`talent:${a}:34`) || 0) === 1
  ) {
    await era.printAndWait(`「管你里面藏着一个魔王还是两个，我一块儿端了！」`);
  } else if (
    (era.get(`talent:${a}:10`) || 0) === 1 ||
    (era.get(`talent:${a}:26`) || 0) === 1
  ) {
    await era.printAndWait(
      `「啧，真要钻这种阴森鬼地方？谁怕了，${self_call(a)}好歹也是拿赏金的勇者……」`,
    );
  } else {
    await era.printAndWait(`「清理这窝虫子？白捡的功劳，不拿白不拿！」`);
  }
}

// gohoubi_request_koujo_k6

async function gohoubi_request_koujo_k6(cid, rand) {
  const {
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
  } = bind_ctx(rand);
  const a = cid ?? target;

  if (chara(a).stronghold.要求奖赏 === 0) {
    await era.printAndWait(`「废话少说，${self_call(a)}要钱，越多越好。」`);
  } else if (
    chara(a).stronghold.要求奖赏 === 1 ||
    chara(a).stronghold.要求奖赏 === 2 ||
    chara(a).stronghold.要求奖赏 === 3
  ) {
    await era.printAndWait(`「${self_call(a)}今天想换换口味，跟……`);
    // 同一行输出：三条无后缀 PRINT 互斥（狗/猪/马），
    // PRINTFORMW 收行（#621）
    const request_animal_7812 =
      chara(a).stronghold.要求奖赏 === 1
        ? `狗`
        : chara(a).stronghold.要求奖赏 === 2
          ? `猪`
          : `马`;
    await era.printAndWait(request_animal_7812 + `干一架♪」`);
  } else if (chara(a).stronghold.要求奖赏 === 4) {
    await era.printAndWait(`「别装傻，亲我一口……算你欠我的。」`);
  } else if (chara(a).stronghold.要求奖赏 === 5) {
    await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「等我凯旋回来，记得抱紧点，少糊弄人。」`);
  } else if (chara(a).stronghold.要求奖赏 === 6) {
    await era.printAndWait(`「裤子脱了吧，今天赏你一次顶级口活。」`);
  } else if (chara(a).stronghold.要求奖赏 === 7) {
    await era.printAndWait(`「叫上那帮人一起玩吧，人多才热闹嘛。」`);
  } else if (chara(a).stronghold.要求奖赏 === 8) {
    await era.printAndWait(`「${self_call(a)}想讨口热的……魔王大人，赏点尿吧♪」`);
  } else if (chara(a).stronghold.要求奖赏 === 9) {
    await era.printAndWait(`「挑个没开过荤的处男来，我想尝尝雏儿是什么味儿♪」`);
  }
}

// gohoubi_after_koujo_k6

async function gohoubi_after_koujo_k6(cid, choice, rand) {
  const {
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
  } = bind_ctx(rand);
  const a = cid ?? target;

  if (choice === 0) {
    await era.printAndWait(`「小恩小惠打发谁呢，这种买卖可做不长久。」`);
  } else if (choice === 1) {
    await era.printAndWait(`「还算凑合吧……${self_call(a)}勉强认账了。」`);
  } else if (choice === 2) {
    if (chara(a).stronghold.要求奖赏 === 0) {
      await era.printAndWait(`「这笔钱该怎么花才划算？照这进账速度，很快就能攒座金山了。」`);
    } else if (chara(a).stronghold.要求奖赏 === 1) {
      if ((era.get(`talent:${a}:0`) || 0) === 1) {
        await era.printAndWait(`「被狗捅后面的滋味真够野！爽透了！」`);
      } else {
        await era.printAndWait(`「跟狗交配比那些软脚虾带劲多了！太痛快了！」`);
      }
    } else if (chara(a).stronghold.要求奖赏 === 2) {
      if ((era.get(`talent:${a}:0`) || 0) === 1) {
        await era.printAndWait(`「被猪往后面猛顶的感觉真够疯！爽翻了！」`);
      } else {
        await era.printAndWait(`「跟猪滚在一起可太带感了！根本停不下来！」`);
      }
    } else if (chara(a).stronghold.要求奖赏 === 3) {
      if ((era.get(`talent:${a}:0`) || 0) === 1) {
        await era.printAndWait(`「被马那根巨物塞满后面，简直要飞上天了！」`);
      } else {
        await era.printAndWait(`「跟马交配才叫过瘾！一般的货色哪比得上！」`);
      }
    } else if (chara(a).stronghold.要求奖赏 === 4) {
      await era.printAndWait(
        `「呵，一个吻就把${self_call(a)}打发了？我什么时候变得这么廉价了♪」`,
      );
    } else if (chara(a).stronghold.要求奖赏 === 5) {
      if ((era.get(`abl:${a}:2`) || 0) > (era.get(`abl:${a}:3`) || 0)) {
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「打完勇者回来直接挨操，这才是头等快活！抱紧点，别松手！」`,
        );
      } else {
        await era.printAndWait(
          `「刚收拾完勇者就来干后面，真是上瘾！再抱紧点！」`,
        );
      }
    } else if (chara(a).stronghold.要求奖赏 === 6) {
      await era.printAndWait(
        `「这点报酬可打发不了我，${self_call(a)}还得再卖力点，把你们全榨干才算回本${heart(1)}」`,
      );
    } else if (chara(a).stronghold.要求奖赏 === 7) {
      if ((era.get(`talent:${a}:0`) || 0) === 1) {
        await era.printAndWait(`「这种程度的乱交局，对我来说早就是家常便饭了♪」`);
      } else {
        await era.printAndWait(`「这么热闹的乱交派对，玩着倒挺顺手的♪」`);
      }
    } else if (chara(a).stronghold.要求奖赏 === 8) {
      await era.printAndWait(`「再贵的名酒，也比不上你赏的这口尿够味儿♪」`);
    } else if (chara(a).stronghold.要求奖赏 === 9) {
      if ((era.get(`abl:${a}:2`) || 0) > (era.get(`abl:${a}:3`) || 0)) {
        await era.printAndWait(
          `「青涩的处男到底什么滋味，想想就让人手痒！」`,
        );
      } else {
        await era.printAndWait(
          `「拿屁股吃掉雏儿的第一次，看他慌成那样可太乐了${heart(1)}」`,
        );
      }
    }
  }
}

// osioski_koujo_k6

async function osioki_koujo_k6(cid, choice, rand) {
  const {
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
  } = bind_ctx(rand);
  const a = cid ?? target;

  if (choice === 0) {
    await era.printAndWait(
      `「行了行了，${self_call_first(a)}、${self_call(a)}这就滚回房去。」`,
    );
  } else if (choice === 1) {
    if ((era.get(`abl:${a}:21`) || 0) >= 3) {
      await era.printAndWait(`「麻透了！电得浑身发颤……哈啊、再来一下！」`);
    } else {
      await era.printAndWait(
        `「没完没了的酷刑……啧、唔啊啊啊！」`,
      );
    }
  } else if (choice === 2) {
    if ((era.get(`abl:${a}:17`) || 0) >= 4) {
      await era.printAndWait(
        `「白嫖什么呢？看我一眼收一块钱，赶紧掏钱♪」`,
      );
    } else {
      await era.printAndWait(
        `${maybe_opener('breath', target, 0.15)}「眼珠子往哪儿乱瞟！再看我挖了你……唔、嗯啊……」`,
      );
    }
  } else if (choice === 3) {
    if ((era.get(`abl:${a}:17`) || 0) >= 6) {
      await era.printAndWait(
        `「行啊，尽管凑近了看，把${self_call(a)}浑身上下瞧个明白！」`,
      );
    } else {
      await era.printAndWait(`「烦死了，少来这套！」`);
    }
  } else if (choice === 4) {
    if ((era.get(`abl:${a}:21`) || 0) >= 3) {
      await era.printAndWait(
        `「讨伐砸锅是${self_call(a)}办事不力，我就是头欠收拾的蠢猪，拿鞭子狠狠抽吧！」`,
      );
    } else {
      await era.printAndWait(
        `「别打了！我认栽！全都是${self_call(a)}的错行了吧！」`,
      );
    }
  } else if (choice === 5) {
    if (
      (era.get(`talent:${a}:88`) || 0) === 1 ||
      (era.get(`talent:${a}:76`) || 0) === 1
    ) {
      await era.printAndWait(
        `「虽然是别人的尿，咽下去居然还不赖……谢您赏的饮品了。」`,
      );
    } else {
      await era.printAndWait(`「脏死了……我要洗澡，放我去洗澡！」`);
    }
  } else if (choice === 6) {
    await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「事到如今，打扫卫生这种杂活，我认罚就是了。」`);
  } else if (choice === 7) {
    await era.printAndWait(`「饿得前胸贴后背……谁赏口饭吃都行啊……」`);
  } else if (choice === 8) {
    await era.printAndWait(
      `「给我肉棒！管他是谁，赶紧来干我！要憋疯了！当肉便器也无所谓，谁来救救我啊啊！」`,
    );
  } else if (choice === 9) {
    await era.printAndWait(`「啧……晾着我算什么本事，这笔账我记下了。」`);
  }
}

// gobi_koujo_k6（ARG:0）

function gobi_koujo_k6(arg_0, rand) {
  const { rand_n } = bind_ctx(rand);

  if (arg_0 === 1) {
    return `嘛♪`;
  } else if (arg_0 === 2) {
    return `啊！`;
  } else if (arg_0 === 3) {
    return `罢了……`;
  } else if (arg_0 === 4) {
    return `嘛……`;
  } else if (arg_0 === 5) {
    return `呢……`;
  } else {
    if (rand_n(3) === 0) {
      return `罢了。`;
    } else if (rand_n(2) === 0) {
      return `嘛。`;
    } else {
      return `呗。`;
    }
  }
}

on('EVENTTRAIN', eventtrain_k6);
on('EVENTEND', eventend_k6);

kojo_message_com_family.register(6, kojo_message_com_6);
kojo_append_after_family.register(6, kojo_append_after_6);
dog_kojo_family.register(6, dog_kojo_6);
colosseum_kojo_family.register(6, colosseum_kojo_6);
kojo_message_palamcng_family.register(6, kojo_message_palamcng_6);
kojo_message_markcng_family.register(6, kojo_message_markcng_6);
self_kojo_family.register(6, self_kojo_k6);
ryouzyoku_kojo_family.register(6, dungeon_ryouzyoku_k6);
ryouzyoku_after_kojo_family.register(6, dungeon_ryouzyoku_after_k6);
benki_koujo_family.register(6, benki_koujo_k6);
dungeon_victory_family.register(6, dungeon_victory_k6);
dungeon_attack_family.register(6, dungeon_attack_k6);
ntr_koujo_family.register(6, ntr_koujo_k6);
exucution_koujo_family.register(6, exucution_koujo_k6);
museum_koujo_family.register(6, museum_koujo_k6);
banishment_koujo_family.register(6, banishment_koujo_k6);
public_exucution_koujo_family.register(6, public_exucution_koujo_k6);
grotesque_koujo_family.register(6, grotesque_koujo_k6);
enterenemy_koujo_family.register(6, enterenemy_koujo_k6);
gohoubi_request_koujo_family.register(6, gohoubi_request_koujo_k6);
gohoubi_after_koujo_family.register(6, gohoubi_after_koujo_k6);
osioski_koujo_family.register(6, osioki_koujo_k6);
gobi_koujo_family.register(6, gobi_koujo_k6);

module.exports = {
  kojo_message_com_6,
  dog_kojo_6,
  colosseum_kojo_6,
  k6_kojo2,
  self_kojo_k6,
  kojo_message_palamcng_6,
  kojo_message_markcng_6,
  benki_koujo_k6,
  dungeon_ryouzyoku_k6,
  dungeon_ryouzyoku_after_k6,
  dungeon_victory_k6,
  dungeon_attack_k6,
  ntr_koujo_k6,
  exucution_koujo_k6,
  museum_koujo_k6,
  banishment_koujo_k6,
  public_exucution_koujo_k6,
  grotesque_koujo_k6,
  enterenemy_koujo_k6,
  gohoubi_request_koujo_k6,
  gohoubi_after_koujo_k6,
  osioki_koujo_k6,
  gobi_koujo_k6,
};
