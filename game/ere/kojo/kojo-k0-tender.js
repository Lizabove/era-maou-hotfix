const { maybe_opener } = require('#/kojo/openers');
const { is_assiplay, player_rod_mode, target_is_male } = require('#/kojo/player-anatomy');
const { dog_ref } = require('#/kojo/dog-ref');
const target = { lazy: true };
/**
 * @file 慈爱性格口上 K0：指令口上的爱抚 / 舔阴 / 肛门爱抚 / 自慰 / 胸爱抚 / 接吻 / 自己扒开 / 插入手指 / 舔肛 / 振动宝石 / 壶虫 / 振动杖 / 肛门虫 / 阴蒂夹 / 乳头夹 / 榨乳器 / 肛珠 / 正常位 / 背后位 / 对面座位 / 背面座位 / 正常位肛交 / 背后位肛交 / 对面座位肛交 / 背面座位肛交 / 手淫 / 口交 / 乳交 / 股间性交 / 骑乘位 / 全身擦洗 / 骑乘位肛交 / 肛门侍奉 / 打屁股 / 鞭 / 针 / 眼罩 / 绳子 / 口塞 / 灌肠+肛塞 / 放置PLAY / 交谈 / 乳夹口交 / 口交时自慰 / 手搓口交 / 真空口交 / 六九式 / 深喉 / 强制口交 / 穿环分支（issue #231）。
 *
 * == 状态机（CFLAG:301，个位数推进） ==
 *
 * 与 K5 同构：初回 → 1；二回目以降按「淫乱(76) → 爱慕(85) → 屈服刻印Lv3
 * → Lv2 → それ以外(MARK:2 <= 1)」取首个命中，各支门槛 CFLAG:301 <=
 * 5/4/3/2/1，写入 6/5/4/3/2——FLAG:7 == 2（默认）时上限被旁路、同支每次
 * 出声；FLAG:7 == 1 时逐阶段各出一次声。无随机分支。
 *
 * 自慰（CFLAG:304）二回目以降按「淫乱+处女 → 淫乱+自慰中毒Lv3 → 淫乱+中毒不足
 * → 爱慕+处女 → 爱慕+中毒Lv3 → 爱慕+中毒不足 → 屈服Lv3+中毒Lv1 → それ以外」
 * 取首个命中；中毒 Lv3 支含拍摄拼接与 RAND:3/RAND:2。
 *
 * 头部检查顺序：死斗场 → 助手调教 → 口塞 → 失神 →
 * 崩坏 → 兽奸（专用口上）→ 触手。与 K3（兽奸在崩坏前）不同，各文件保持自己的顺序。
 *
 * 非调教入口已全部实现：PALAMCNG/MARKCNG（参数/刻印变动）、SELF_KOJO_K0
 * （调教后事件）、DUNGEON_RYOUZYOKU/AFTER/VICTORY/ATTACK（迷宫）、
 * BENKI（肉便器）、GOHOUBI_REQUEST/AFTER、OSIOKI、NTR、处刑系五入口、
 * COLOSSEUM（死斗场）、DOG（兽奸）、GOBI（语尾）。
 *
 * 备注：仅 KOJO_MESSAGE_COM_0 的
 * SELECTCOM 尚未实现的其余指令分支（后续切片填文本）。其余 SELECTCOM：
 * 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 19, 20, 21, 22,
 * 23, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 40, 41, 42, 43,
 * 44, 45, 46, 55, 56（17 已注释；口系 69/80/123–127 与穿环 87 已实现）。
 */

const era = require('#/era-electron');
const text_style = require('#/utils/text-style');
const { sell_maturo_k0 } = require('#/system/stronghold/sell-maturo');

const { on, TIER } = require('#/system/event/registry');
const { search_family } = require('#/chara/chara-family');
const {
  kojo_append_after_family,
  kojo_message_com_family,
  self_kojo_family,
  kojo_message_palamcng_family,
  kojo_message_markcng_family,
  benki_koujo_family,
  gobi_koujo_family,
  enterenemy_koujo_family,
  dungeon_victory_family,
  dungeon_attack_family,
  adapt_legacy_ntr_koujo,
  ntr_koujo_family,
  exucution_koujo_family,
  museum_koujo_family,
  banishment_koujo_family,
  public_exucution_koujo_family,
  grotesque_koujo_family,
  colosseum_kojo_family,
  dog_kojo_family,
} = require('#/kojo/kojo-system');
const {
  ryouzyoku_kojo_family,
  ryouzyoku_after_kojo_family,
} = require('#/kojo/kojo-dungeon-ravish');
const {
  gohoubi_request_koujo_family,
  gohoubi_after_koujo_family,
  osioski_koujo_family,
} = require('#/kojo/kojo-dungeon-after');
const {
  heart,
  heart_black,
  self_call,
  self_call_first,
  allow_legacy_resist_first,
  mark_first_played,
  has_body_gap,
} = require('#/kojo/kojo-text');
// 本项目新增 play（COM136–159）的 K0（慈爱）专属口上。见该模块文件头。
// 文件名刻意不叫 `kojo-k0-*` —— 那个形状是「kojo-k{性格号}-{名}.js」，
// 按文件名认性格的工具会把它当成 K0 的主文件。
const { kojo_newplay_0 } = require('#/kojo/kojo-newplay-k0');
const {
  kojo_thicken_0,
  kojo_append_after_0,
} = require('#/kojo/kojo-k0-thicken');
const { chara } = require('#/facade/chara');

const { game } = require('#/facade/game');
const era_flag = require('#/era-utils/era-flag');
const { PALAMLV } = require('#/era-utils/palam-level');
const { chara_callname, chara_name } = require('#/utils/callname-utils');

// EVENTTRAIN #PRI 档：存在标志 + 总开关补 0
on(
  'EVENTTRAIN',
  () => {
    game.kojo.口上存在_0 = 1; // FLAG:100 = 1（K0 口上存在标志）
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
    game.kojo.口上存在_0 = 0;
  },
  TIER.LATER,
);

/**
 * k0_kojo2：无助手 / 非村娘助手时的二次调教开始口上。
 *
 * 崩坏 → 反抗刻印 Lv3 → 屈服 Lv0–3（均可叠故乡恋人 TALENT:317 == 4）→
 * 淫乱 RAND:3/RAND:2 → 爱慕 RAND:3/RAND:2。各支都要 FLAG:7 == 2。
 *
 * @param {function(number): number} [rand]
 * @returns {Promise<number>}
 */
async function k0_kojo2(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const target_name = chara_callname(target);
  const player_name = chara_callname(era_flag.player);
  const sc = () => self_call(target);
  const master_name = chara_name(0);

  if (era.get(`talent:${target}:9`) === 1 && game.kojo.口上开关 === 2) {
    era.drawLine();
    await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「嘻嘻……嘻……嘘，别打断我的祈祷……嘻嘻……」`);
    await era.printAndWait(
      `精神已经彻底崩坏的${target_name}眼神涣散，再也给不出什么正常反应了……`,
    );
    return 1;
  } else if (chara(target).system.反抗刻印 === 3 && game.kojo.口上开关 === 2) {
    era.drawLine();
    await era.printAndWait(`「绝不能原谅你……绝对不行……！」`);
    return 1;
  } else if (
    chara(target).system.屈服刻印 === 0 &&
    game.kojo.口上开关 === 2 &&
    era.get(`talent:${target}:85`) !== 1 &&
    era.get(`talent:${target}:76`) !== 1
  ) {
    era.drawLine();
    await era.printAndWait(`「白费力气罢了，${sc()}绝不会向你低头。」`);

    if (chara(target).chara.喜欢的东西 === 4) {
      await era.printAndWait(`（无论落到什么境地，${sc()}的心都和你在一起……）`);
      await era.printAndWait(`${target_name}合拢双手低声呢喃，像是在为故乡的恋人默默祈愿。`);
    }
    return 1;
  } else if (
    chara(target).system.屈服刻印 === 1 &&
    game.kojo.口上开关 === 2 &&
    era.get(`talent:${target}:85`) !== 1 &&
    era.get(`talent:${target}:76`) !== 1
  ) {
    era.drawLine();
    await era.printAndWait(`「……做到这样，就够了吧？」`);

    if (chara(target).chara.喜欢的东西 === 4) {
      await era.printAndWait(`「哪怕被你这样对待，${sc()}也不会轻易认输……」`);
      await era.printAndWait(`（拜托了……请借给${sc()}一点撑下去的力气……）`);
      await era.printAndWait(`${target_name}微微闭目，在心里向远方的恋人寻求慰藉。`);
    }
    return 1;
  } else if (
    chara(target).system.屈服刻印 === 2 &&
    game.kojo.口上开关 === 2 &&
    era.get(`talent:${target}:85`) !== 1 &&
    era.get(`talent:${target}:76`) !== 1
  ) {
    era.drawLine();
    await era.printAndWait(`「……这样对待别人，也算爱吗……？」`);

    if (chara(target).chara.喜欢的东西 === 4) {
      await era.printAndWait(
        `（身体被弄成这样……就算是为了活下去，也没脸再见他了……）`,
      );
      await era.printAndWait(
        `${target_name}大概又想起了故乡的恋人，眼眶微微泛红，泪水在睫毛边打转。`,
      );
    }
    return 1;
  } else if (
    chara(target).system.屈服刻印 === 3 &&
    game.kojo.口上开关 === 2 &&
    era.get(`talent:${target}:85`) !== 1 &&
    era.get(`talent:${target}:76`) !== 1
  ) {
    era.drawLine();

    if (chara(target).chara.喜欢的东西 === 4) {
      await era.printAndWait(
        `「请……稍微轻一点。我不会反抗的，所以……啊！」`,
      );
      await era.printAndWait(`（对不起……${sc()}，好像已经撑不住了……）`);
      await era.printAndWait(
        `${target_name}脑中浮现着故乡恋人的脸，双臂却不由自主地环住了${player_name}。`,
      );
    } else {
      await era.printAndWait(`「请再多……疼爱我一点吧……」`);
      if (era.get(`talent:${target}:75`) === 1) {
        await era.printAndWait(
          `「身子热得发慌，实在受不了了……求你，我什么都肯做……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}眼波迷离，此刻脑海里只剩下与你纠缠的念头。`,
        );
      }
    }
    return 1;
  } else if (era.get(`talent:${target}:76`) === 1 && game.kojo.口上开关 === 2) {
    era.drawLine();

    if (rand_n(3) === 0) {
      await era.printAndWait(
        `「啊……主人，请让我就这样好好伺候您这根炽热的大肉棒吧……${heart(1)}」`,
      );
      if ((era.get(`abl:${target}:32`) || 0) >= 3) {
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「所以……请把精液赐给我吧，我好想要，请满满地射出来……${heart(1)}」`,
        );
      }
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「啊……嗯……唔，里面好胀，好舒服……${heart(1)}」`);
      await era.printAndWait(
        `${target_name}顾不上${master_name}就在眼前，自顾自地沉溺在指尖的抚慰里。`,
      );
      if (era.get(`talent:${target}:75`) === 1) {
        await era.printAndWait(
          `「好想要肉棒……想被您那根滚烫的大肉棒深深顶进来，把里面填得满满的……${heart(1)}」`,
        );
      }
    } else {
      await era.printAndWait(
        `「快一点，快过来吧！想念主人想得浑身都在发烫了……${heart(1)}」`,
      );
      if ((era.get(`abl:${target}:32`) || 0) >= 3) {
        await era.printAndWait(
          `「精液还不够……喉咙又干又渴，实在忍不住了，请再多给我一点吧……${heart(1)}」`,
        );
      }
    }
    return 1;
  } else if (era.get(`talent:${target}:85`) === 1 && game.kojo.口上开关 === 2) {
    era.drawLine();

    if (rand_n(3) === 0) {
      await era.printAndWait(`「你给了我这么多偏爱，心里满得都快装不下了。」`);
      if ((era.get(`abl:${target}:32`) || 0) >= 3) {
        await era.printAndWait(
          `「主人的爱……还有精液，怎么都不够呢。喉咙好渴，请再给我一点吧……${heart(1)}」`,
        );
      }
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「请再多……给我一点你的爱吧……」`);
      if (era.get(`talent:${target}:75`) === 1) {
        await era.printAndWait(
          `「啊……请把主人的精液，全都满满灌进${sc()}这具早已离不开您的小穴里吧……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}唇边挂着迷乱的笑意，眼底已被浓烈的渴望占满。`,
        );
      }
    } else {
      await era.printAndWait(`「再多给我一点吧……把我彻底抱紧，做到你尽兴为止。」`);
      if (era.get(`talent:${target}:75`) === 1) {
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「一整天满脑子都是你的事，身子也跟着发烫……${heart(1)} 你可得好好负起责任呀。${heart(1)}」`,
        );
      }
    }
    return 1;
  }
  return 0;
}

// EVENTTRAIN NORMAL 档：初调教 / 魔族化 / NTR 再捕获 / 屈服刻印 /
// 淫乱 / 爱慕 / 崩坏 / 村娘助手 / 二次口上。抽成命名函数导出，测试可直调
// 单测检查（M1957：EVENTTRAIN 的 #PRI 会把 0 补成 2，事件链里 0 到不了
// NORMAL，只有直调才能隔离「总开关 == 0」这道检查）。
async function eventtrain_normal_k0(rand) {
  const target = era_flag.target;
  if ((era.get(`ex_talent:${target}:2`) || 0) !== 0) return 0;
  if (((era.get(`talent:${target}:220`) || 0) !== 0 || (target >= 201 && target <= 210) || target === 100) && (era.get(`ex_talent:${target}:2`) || 0) === 0) return 0;
  const target_name = chara_callname(target);
  const sc = () => self_call(target);
  const scf = () => self_call_first(target);
  const master_name = chara_name(0);
  const kojo = chara(target).kojo;
  const assi = era_flag.assi;
  const assi_name = assi >= 0 ? chara_callname(assi) : '';

  if (game.kojo.口上开关 <= 0) {
    return 0;
  }
  if (chara(target).chara.慈爱 !== 1) {
    return 0;
  }
  if ((era.get(`cflag:${target}:9387`) || 0) > 0) {
    if (kojo.初调教 === 0) kojo.初调教 = 1;
    return 0;
  }
  if (kojo.初调教 === 0) {
    era.drawLine();
    if (chara(target).chara.种族 === 1) {
      await era.printAndWait(`「请你立刻住手！别再做这种野蛮残暴的事了！」`);
      await era.printAndWait(
        `${target_name}即便沦为阶下囚，依旧仰着下巴对你正色规劝。`,
      );
      await era.printAndWait(`光是在脑海里盘算着该如何弄脏这位女精灵，你的下腹就一阵燥热，猛地硬了起来……`);
      kojo.初调教 = 1;
      return 1;
    } else if (chara(target).chara.种族 === 2) {
      await era.printAndWait(`「快把${sc()}放出去，别再造孽了。我这也是为你好。」`);
      await era.printAndWait(`这位女狼人明明身陷囹圄，眼里却还带着替你担忧因果报应的神色。`);
      await era.printAndWait(`看来得亲手教教她，这份多管闲事的善心在这里毫无用处……`);
      kojo.初调教 = 1;
      return 1;
    } else if (chara(target).chara.种族 === 3) {
      await era.printAndWait(
        `「接受${sc()}的「吻」，成为${sc()}的眷属吧。我会替你抚平那些痛苦与烦忧。」`,
      );
      await era.printAndWait(
        `这位吸血鬼丝毫不把被囚禁的处境放在眼里，神态间透着从容。`,
      );
      await era.printAndWait(`看她那副笃定的神情，似乎对自己的「吻」颇有几分自信。`);
      await era.printAndWait(`一股将她这份自信彻底碾碎的冲动，瞬间从你心底涌了上来……`);
      kojo.初调教 = 1;
      return 1;
    } else if (chara(target).chara.种族 === 4) {
      await era.printAndWait(`「你以为，${sc()}会乖乖顺从你的摆布吗？」`);
      await era.printAndWait(
        `身为无头骑士的${target_name}语气沉静，神态间仍留着几分游刃有余。`,
      );
      kojo.初调教 = 1;
      return 1;
    } else if (chara(target).chara.种族 === 5) {
      await era.printAndWait(`「${scf()}，${sc()}绝不会变成你想要的那副模样！」`);
      await era.printAndWait(`「要是我全力出手，区区你这种程度的魔王……」`);
      await era.printAndWait(`即便已被擒获，这名龙族少女眉宇间依旧透着不肯低头的倔强。`);
      kojo.初调教 = 1;
      return 1;
    } else if (chara(target).chara.种族 === 6) {
      await era.printAndWait(
        `「哪怕你犯下过这么多错事，只要肯停手，依然还有回头的余地。」`,
      );
      await era.printAndWait(`身为天使的${target_name}神色平和，语气里满是不忍与悲悯。`);
      await era.printAndWait(
        `那就让你亲身体会一下，活在这座地下深渊里究竟意味着什么吧……`,
      );
      kojo.初调教 = 1;
      return 1;
    } else if (chara(target).chara.种族 === 9) {
      await era.printAndWait(
        `${target_name}为自己堕落成魔族而痛哭不已，双眼早已红肿。`,
      );
      await era.printAndWait(`可察觉你走近后，她仍强撑着抬起头，直直地瞪向你。`);
      await era.printAndWait(
        `「${scf()}，${sc()}……就算被改造成了魔族，也绝不会服从你……绝对不会！」`,
      );
      await era.printAndWait(
        `然而已成魔族的她，血脉深处早已开始生出无法违抗魔族之王的本能悸动……`,
      );
      kojo.初调教 = 1;
      kojo.魔族化 = 1;
      return 1;
    } else if (chara(target).chara.种族 === 10) {
      await era.printAndWait(`「请……请你别做奇怪的事……」`);
      await era.printAndWait(
        `周围阴沉压抑的气氛震慑了${target_name}，让她失去了与生俱来的开朗。`,
      );
      kojo.初调教 = 1;
      return 1;
    } else if (chara(target).chara.种族 === 11) {
      await era.printAndWait(`「不准再对别人做这么过分的事了！」`);
      await era.printAndWait(
        `${target_name}浑然不顾自己已成俘虏，骨子里的正义感仍在熊熊燃烧。`,
      );
      await era.printAndWait(
        `光是想象该如何把这位女矮人拉下神坛，你就按捺不住地硬了起来……`,
      );
      kojo.初调教 = 1;
      return 1;
    } else {
      await era.printAndWait(
        `「你一定是被什么蒙蔽了心智……为什么要做这种伤害别人的事？」`,
      );
      await era.printAndWait(`「如果非要有人承担，就让${sc()}代大家受过吧……求你停手，好吗？」`);
      await era.printAndWait(`${target_name}望着你的眼神依旧清澈，似乎还盼着你能心生怜悯。`);
      await era.printAndWait(`一想到该如何亲手弄脏这份天真善良，你的下身就猛地胀硬起来……`);
      kojo.初调教 = 1;
      return 1;
    }
  } else if (
    kojo.初调教 < 5 &&
    kojo.魔族化 === 0 &&
    chara(target).chara.种族 === 9 &&
    era.get(`talent:${target}:85`) !== 1 &&
    era.get(`talent:${target}:76`) !== 1
  ) {
    await era.printAndWait(
      `经历多次改造后已彻底化作魔族的${target_name}蜷缩在墙角，抱着膝盖低声抽泣。`,
    );
    await era.printAndWait(
      `察觉到你的脚步声，${target_name}顾不上抹去泪痕，咬着唇瞪了过来。`,
    );
    await era.printAndWait(
      `「无论被你怎样玷污，我都不会成为你的东西……绝不会！」`,
    );
    await era.printAndWait(
      `可化作魔族的她，身体深处却已不受控制地对魔族之王生出臣服的本能……`,
    );
    kojo.魔族化 = 2;
    return 1;
  } else if (kojo.初调教 >= 1 && kojo.NTR再捕获 === 1) {
    if (era.get(`talent:${target}:85`) || era.get(`talent:${target}:76`)) {
      era.drawLine();
      await era.printAndWait(
        `一听你说起早已看过那些水晶球里的影像，${target_name}的脸色瞬间褪去了血色。`,
      );
      await era.printAndWait(
        `「魔……魔王大人……我，${sc()}……${sc()}心里对您，连一秒钟都不曾忘怀过啊！」`,
      );
      await era.printAndWait(
        `「无论什么惩罚我都甘愿受着，就算您不肯原谅我也没关系……可……可是，求您别赶走我，让我继续留在您身边吧……呜啊！」`,
      );
      await era.printAndWait(
        `看她如此惶恐卑微的模样，你愈发清楚她在狂王手里经受过怎样的折磨。${master_name}胸口燃起了一股难以遏制的妒火……`,
      );
      kojo.NTR再捕获 = 0;
    } else {
      era.drawLine();
      await era.printAndWait(`「……又落回你手里了啊。」`);
      await era.printAndWait(
        `「先是被狂王弄脏，如今又回到你这里……看来${sc()}的命数，也就到此为止了。」`,
      );
      await era.printAndWait(`${target_name}垂下眼帘，神情平静得仿佛已彻底认命。`);
      kojo.NTR再捕获 = 0;
    }
    return 1;
  } else if (
    kojo.初调教 < 2 &&
    chara(target).system.屈服刻印 === 1 &&
    era.get(`talent:${target}:85`) !== 1 &&
    era.get(`talent:${target}:76`) !== 1
  ) {
    era.drawLine();
    await era.printAndWait(`「能不能……别再让我做这些事了？我们商量一下，好不好……」`);
    await era.printAndWait(`（不行……明明知道这样不对，话到嘴边却硬气不起来……）`);
    kojo.初调教 = 2;
    return 1;
  } else if (
    kojo.初调教 < 3 &&
    chara(target).system.屈服刻印 === 2 &&
    era.get(`talent:${target}:85`) !== 1 &&
    era.get(`talent:${target}:76`) !== 1
  ) {
    era.drawLine();
    await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「这样……可以吗，${sc()}……」`);
    await era.printAndWait(`（明明应该讨厌这种事的，手却没能推开……）`);
    kojo.初调教 = 3;
    return 1;
  } else if (
    kojo.初调教 < 4 &&
    chara(target).system.屈服刻印 === 3 &&
    era.get(`talent:${target}:85`) !== 1 &&
    era.get(`talent:${target}:76`) !== 1
  ) {
    era.drawLine();
    await era.printAndWait(`「好的……我这就……准备好……」`);
    await era.printAndWait(`（已经……再也无力反抗了……）`);
    kojo.初调教 = 4;
    return 1;
  } else if (
    kojo.初调教 < 5 &&
    era.get(`talent:${target}:85`) !== 1 &&
    era.get(`talent:${target}:76`) === 1 &&
    chara(target).chara.种族 !== 9
  ) {
    era.drawLine();
    await era.printAndWait(
      `「主……主人，${sc()}是您的色情宠物，请随您心意，尽情享用${sc()}的身子吧……」`,
    );
    await era.printAndWait(
      `话音未落，${target_name}便四肢伏地，朝你高高翘起臀部，隐秘的腿间早已湿得发亮。`,
    );
    await era.printAndWait(
      `曾被人尊称为圣女的${target_name}，如今已彻底沉沦在肉欲之中。`,
    );
    kojo.初调教 = 5;
    return 1;
  } else if (
    chara(target).chara.种族 === 9 &&
    kojo.初调教 < 6 &&
    era.get(`talent:${target}:85`) !== 1 &&
    era.get(`talent:${target}:76`) === 1
  ) {
    era.drawLine();
    if (kojo.魔族化 === 1) {
      await era.printAndWait(`「啊……魔王大人……${heart(1)}」`);
      await era.printAndWait(
        `转生为魔族又历经无数次调教的${target_name}，如今已彻底沉沦。`,
      );
      await era.printAndWait(
        `她那双魔族眼眸浮着湿润的春情，仅仅看见你的身影，腿间便溢出了蜜液，忍不住害羞地轻轻并拢摩擦。`,
      );
      if (era.get(`talent:${target}:0`) === 1) {
        await era.printAndWait(
          `「魔王大人，快用您那根炽热又霸道的大肉棒，把${sc()}最后这点清纯彻底弄脏吧……${heart(1)}」`,
        );
      }
      if (era.get(`talent:${target}:0`) === 1) {
        await era.printAndWait(
          `${target_name}胸口剧烈起伏，显然已压抑不住满心的躁动。`,
        );
      }
      await era.printAndWait(`「从今往后，我也会一直乖乖侍奉魔王大人的……${heart(1)}」`);
      await era.printAndWait(
        `${target_name}紧贴着${master_name}，凑到耳畔吹出一口滚烫的吐息。那股甜腻的热风里，缠绕着足以令寻常男子瞬间缴械的魔力。`,
      );
      await era.printAndWait(
        `「啊……请快点吩咐吧，您的淫乱女仆${target_name}正等着听候差遣呢……${heart(1)}」`,
      );
      kojo.初调教 = 6;
      return 1;
    } else if (kojo.魔族化 === 2) {
      await era.printAndWait(`「啊啊……魔王大人……${heart(1)}」`);
      await era.printAndWait(
        `转生为魔族又历经无数次调教的${target_name}，如今已彻底沉沦。`,
      );
      await era.printAndWait(
        `她的魔族双眸泛着浓烈的欲色，仅仅望见你，腿间便悄然渗出爱液，忍不住局促地轻轻摩挲双腿。`,
      );
      if (era.get(`talent:${target}:0`) === 1) {
        await era.printAndWait(
          `「请魔王大人用您那根滚烫又粗暴的肉棒，快点把${sc()}最后残存的一点清纯玷污掉吧……${heart(1)}」`,
        );
      }
      if (era.get(`talent:${target}:0`) === 1) {
        await era.printAndWait(
          `${target_name}呼吸急促，眉眼间满是按捺不住的期盼。`,
        );
      }
      await era.printAndWait(`「从今往后，我也会一直……贴身侍奉魔王大人的……${heart(1)}」`);
      await era.printAndWait(
        `${target_name}依偎在${master_name}怀里，贴着${master_name}的耳根呵出滚烫热气。那吐息间暗藏着能让寻常男人瞬间失控的魔力。`,
      );
      await era.printAndWait(
        `「啊……请快点向身为魔王大人淫乱下仆的${target_name}下达命令吧……${heart(1)}」`,
      );
      kojo.初调教 = 6;
      return 1;
    } else {
      await era.printAndWait(
        `「啊……${heart(1)} 换成这副身子之后，才真切地明白过来，原来${sc()}早就被魔王大人的魔力浸透了呢……${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}唇角弯起妖冶的笑，伸出舌尖轻轻舔过下唇，露出了从前绝难想象的放荡神态。`,
      );
      await era.printAndWait(
        `「改造的时候虽然吓坏了，可现在反倒觉得浑身轻快，心里通透极了……${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}干脆坐到地板上，毫不遮掩地将双腿大大敞开。`,
      );
      await era.printAndWait(
        `「从今往后，我向魔王大人立誓永远效忠……请随您喜欢地使用我吧。${heart(1)}」`,
      );
      if (era.get(`talent:${target}:0`) !== 1) {
        await era.printAndWait(
          `「啊……实在忍不住了，请快享用${sc()}这具魔族的小穴吧。${heart(1)} 一定会让您非常舒服的……${heart(1)}」`,
        );
      }
      kojo.初调教 = 6;
      return 1;
    }
  } else if (
    kojo.初调教 < 7 &&
    era.get(`talent:${target}:85`) === 1 &&
    chara(target).chara.种族 !== 9
  ) {
    era.drawLine();
    await era.printAndWait(`（那个人……怎么会……难道我……）`);
    await era.printAndWait(
      `${target_name}这才惊觉，自己醒着睡着，满心满眼竟全都是你的影子。`,
    );
    await era.printAndWait(
      `你的声音、容貌、手腕，还有贴近时的体温……念头落定，她终于下定了决心。`,
    );
    await era.printAndWait(`……`);
    await era.printAndWait(
      `推门看见你的那一刻，调教室里的${target_name}绽开了一抹圣女般纯净柔和的微笑。`,
    );
    await era.printAndWait(`「主人……${sc()}，${sc()}已经是属于您的了。」`);
    await era.printAndWait(
      `${target_name}主动扑进你怀里，满眼依恋地用脸颊轻轻蹭着你的衣襟。`,
    );
    await era.printAndWait(`「让我一直陪在您身边……好不好？」`);
    kojo.初调教 = 7;
    return 1;
  } else if (
    chara(target).chara.种族 === 9 &&
    kojo.初调教 < 8 &&
    era.get(`talent:${target}:85`) === 1 &&
    era.get(`talent:${target}:76`) !== 1
  ) {
    era.drawLine();
    if (kojo.魔族化 === 1) {
      await era.printAndWait(`（啊……胸口满得快要溢出来了，再也藏不住了……！）`);
      await era.printAndWait(
        `历经漫长调教的${target_name}早已深陷${master_name}的魔力之中，如今这份悸动终于水到渠成。`,
      );
      await era.printAndWait(
        `「魔王大人……我爱您。${sc()}一定是命中注定要来到这里，才会变成如今的模样吧。${heart(1)}」`,
      );
      await era.printAndWait(
        `即便这份爱意源于调教与血肉的重塑，此刻也已无人能将它抹去。`,
      );
      await era.printAndWait(
        `「啊……${sc()}已经别无所求，光是待在魔王大人身边，心里就满是欢喜。${heart(1)}」`,
      );
      kojo.初调教 = 8;
      return 1;
    } else if (kojo.魔族化 === 2) {
      await era.printAndWait(`（啊……这份滚烫的心意，再也压抑不住了……！）`);
      await era.printAndWait(
        `在一次次调教后转生为魔族的${target_name}，`,
      );
      await era.printAndWait(
        `彻底被${master_name}的魔力牵引着心神，再也无法抽身。`,
      );
      await era.printAndWait(
        `「魔王大人……我爱您。${sc()}的身与心，从里到外全都属于您。${heart(1)}」`,
      );
      await era.printAndWait(
        `哪怕这份情愫是因调教与体质改变而生，如今也成了她唯一的执念。`,
      );
      await era.printAndWait(
        `「只要能一直守在魔王大人身边，${sc()}就已经觉得无比满足了。${heart(1)}」`,
      );
      kojo.初调教 = 8;
      return 1;
    } else {
      await era.printAndWait(
        `${maybe_opener('profile', target, 0.15)}「这样一来，就能永远和您在一起了！我好开心……真的好开心啊！」`,
      );
      await era.printAndWait(`${target_name}因化作魔族而喜极而泣，泪珠顺着笑意盈盈的脸颊滚落。`);
      await era.printAndWait(
        `「能比从前更清晰地感受到您的存在了……${sc()}是不是，已经变得有点奇怪了呢？${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}激动得几乎站立不稳，踉跄着扑进${master_name}怀中紧紧抱住。`,
      );
      if (era.get(`talent:${target}:0`) === 1) {
        await era.printAndWait(`「请收下${sc()}的初次吧……就在今天，好不好？」`);
      }
      if (era.get(`talent:${target}:0`) === 1) {
        await era.printAndWait(
          `「啊……居然主动说出这么羞人的话，真是失礼了……${heart(1)}」`,
        );
      }
      kojo.初调教 = 8;
      return 1;
    }
  } else if (era.get(`talent:${target}:9`) === 1 && kojo.初调教 < 9) {
    era.drawLine();
    await era.printAndWait(`${target_name}面朝墙角跪坐着，双手合十，正虔诚地向神明祈祷。`);
    await era.printAndWait(`祷告结束后，${target_name}缓缓转过脸望向你。`);
    await era.printAndWait(
      `直到这时你才看清，她刚才顶礼膜拜的，不过是墙角那只用来当便器的陶壶……`,
    );
    kojo.初调教 = 9;
    return 1;
  } else if (assi < 0) {
    await k0_kojo2(rand);
  } else if (assi === 17) {
    era.drawLine();
    if (era.get(`talent:${assi}:165`)) {
      if (kojo.简易助手_0 === 0) {
        if (era.get(`talent:${target}:9`) === 1) {
          await era.printAndWait(`『……主人，这个人已经彻底坏掉啦。』`);
        } else if (era.get(`talent:${target}:76`) === 1 && kojo.初调教 >= 5) {
          await era.printAndWait(
            `一看见${master_name}身旁的${assi_name}，${target_name}便忍不住舔了舔嘴唇。`,
          );
          await era.printAndWait(
            `「啊……看来今天是三个人一起快活呢。${heart(1)} 一定会非常美妙吧。」`,
          );
          await era.printAndWait(
            `${target_name}此刻满脑子都是与这名本该被她保护的少女一同欢爱的念头。`,
          );
          await era.printAndWait(
            `「来，过来这边吧……${heart(1)} ${self_call(assi)}会好好疼爱你的。${heart(1)}」`,
          );
          if (era.get(`talent:${assi}:76`) === 1) {
            text_style.push_manual(text_style.COLORS.memory);
          }
          await era.printAndWait(
            `『哈哈……这位姐姐做起来可真是舒服过头了啊……${heart(1)}』`,
          );
          text_style.pop_manual();
        } else if (era.get(`talent:${target}:85`) === 1 && kojo.初调教 >= 7) {
          await era.printAndWait(
            `望见${master_name}带来的${assi_name}，${target_name}不由得微微一怔。`,
          );
          await era.printAndWait(
            `「原来是在村里听说过的那孩子……这样啊，你也留在主人身边了。」`,
          );
          await era.printAndWait(
            `${target_name}轻轻叹了口气，随即带点小别扭地鼓了鼓腮帮。`,
          );
          await era.printAndWait(
            `「既然如此，就来比比看吧，你和${sc()}到底是谁更用心爱着主人。${heart(1)}」`,
          );
          if (era.get(`talent:${assi}:85`) === 1) {
            text_style.push_manual(text_style.COLORS.memory);
          }
          await era.printAndWait(
            `『虽然胜负早就一目了然……不过还是得让你亲身体会清楚呢，这位姐姐。${heart(1)}』`,
          );
          text_style.pop_manual();
        } else {
          await era.printAndWait(
            `一看到${master_name}身后的${assi_name}，${target_name}的神色瞬间僵住。`,
          );
          await era.printAndWait(
            `「那孩子是邻村的……你居然连这么小的孩子都不放过！」`,
          );
          await era.printAndWait(
            `${assi_name}盯着满脸惊怒的${target_name}，唇角勾起一抹玩味的笑。`,
          );
          text_style.push_manual(text_style.COLORS.memory);
          await era.printAndWait(`『勇者大人……来陪我玩一会儿好不好呀？』`);
          text_style.pop_manual();
        }
        kojo.简易助手_0 = 1;
        return 1;
      } else if (kojo.简易助手_0 === 1 && game.kojo.口上开关 === 2) {
        if (era.get(`talent:${target}:9`) === 1) {
          await era.printAndWait(`『反正都已经坏掉了……再多玩坏一点也没关系吧。』`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「今天也是特意来找我的吗？」`);
          await era.printAndWait(
            `早已整理好仪容的${target_name}朝${assi_name}露出一抹柔和的笑。`,
          );
          if (era.get(`talent:${assi}:85`) === 1) {
            text_style.push_manual(text_style.COLORS.memory);
          }
          await era.printAndWait(
            `『才……才不是因为想见你呢……只是想跟姐姐再比试一次而已！』`,
          );
          text_style.pop_manual();
          await era.printAndWait(
            `「那今天也请多多关照，我们一起好好伺候亲爱的主人吧。${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}面露温柔的陶醉之色，轻轻将唇贴上${assi_name}的脸颊蹭了蹭。`,
          );
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「今天又是三个人一起快活呢……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}眼波如水，微颤的嗓音里藏不住满溢的期待。`,
          );
          if (era.get(`talent:${assi}:76`) === 1) {
            text_style.push_manual(text_style.COLORS.memory);
          }
          await era.printAndWait(
            `『嗯……今天也和主人一起，把姐姐彻彻底底地弄乱吧……${heart(1)}』`,
          );
          text_style.pop_manual();
          await era.printAndWait(
            `「啊……真好呢。${sc()}还想和更多人一起缠绵……快过来吧，快一点……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}像温顺的宠物般四肢着地，高高翘起臀部，还放荡地轻轻左右摆动。`,
          );
          await era.printAndWait(
            `一想到马上就要被${master_name}和少女联手疼爱，她的腿间已悄然湿润。`,
          );
        } else {
          await era.printAndWait(
            `「快住手，别再做这种事了！我真的是为你好……！」`,
          );
          await era.printAndWait(
            `回想起先前被${assi_name}戏弄的滋味，${target_name}攥紧拳头，身子却止不住地轻颤。`,
          );
          text_style.push_manual(text_style.COLORS.memory);
          await era.printAndWait(
            `『只是陪我玩玩而已嘛……再来陪我玩一会儿吧，勇者大人……${heart(1)}』`,
          );
          text_style.pop_manual();
          await era.printAndWait(`昔日的勇者一时不知该如何对孩子动手，手足无措间便被少女扑倒在地……`);
        }
        return 1;
      }
    } else {
      await k0_kojo2(rand);
    }
  } else {
    await k0_kojo2(rand);
  }
}

// EVENTTRAIN NORMAL 档注册（直调函数上方；测试可经导出函数绕 #PRI 单测检查）
on('EVENTTRAIN', eventtrain_normal_k0);

// EVENTEND NORMAL 档：调教结束口上。死亡（BASE:0 <= 0）跳过。
on('EVENTEND', async () => {
  const target = era_flag.target;
  if ((era.get(`ex_talent:${target}:2`) || 0) !== 0) return 0;
  if (((era.get(`talent:${target}:220`) || 0) !== 0 || (target >= 201 && target <= 210) || target === 100) && (era.get(`ex_talent:${target}:2`) || 0) === 0) return 0;
  const target_name = chara_callname(target);
  const sc = () => self_call(target);
  const scf = () => self_call_first(target);
  const master_name = chara_name(0);

  if (game.kojo.口上开关 <= 0) {
    return 0;
  }
  if (chara(target).chara.慈爱 !== 1) {
    return 0;
  }

  if (chara(target).dungeon.体力 <= 0) {
    return 0;
  }

  if (era.get(`talent:${target}:9`) === 1 && game.kojo.口上开关 === 2) {
    era.drawLine();
    await era.printAndWait(
      `「啊……啊啊……没法再祈祷下去了……${scf()}，${sc()}……啊，啊啊……」`,
    );
    await era.printAndWait(`${target_name}双目空洞，嘴唇开合着，喃喃念叨着听不清的词句。`);
    return 1;
  } else if (
    chara(target).system.反抗刻印 === 3 &&
    era.get(`talent:${target}:85`) !== 1 &&
    era.get(`talent:${target}:76`) !== 1
  ) {
    era.drawLine();
    await era.printAndWait(`${target_name}别过脸去，对${master_name}视若无睹。`);
    return 1;
  } else if (
    chara(target).system.屈服刻印 <= 1 &&
    era.get(`talent:${target}:85`) !== 1 &&
    era.get(`talent:${target}:76`) !== 1
  ) {
    era.drawLine();
    await era.printAndWait(`「你真是……无可救药了。」`);
    return 1;
  } else if (
    chara(target).system.屈服刻印 === 2 &&
    era.get(`talent:${target}:85`) !== 1 &&
    era.get(`talent:${target}:76`) !== 1
  ) {
    era.drawLine();
    await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「这就是……你所谓的爱吗……？」`);
    return 1;
  } else if (
    chara(target).system.屈服刻印 === 3 &&
    era.get(`talent:${target}:85`) !== 1 &&
    era.get(`talent:${target}:76`) !== 1
  ) {
    era.drawLine();
    await era.printAndWait(`「请……再多疼爱${sc()}吧……」`);
    return 1;
  } else if (
    era.get(`talent:${target}:76`) === 1 &&
    chara(target).dungeon.体力 >= 500
  ) {
    era.drawLine();
    await era.printAndWait(
      `「再……再继续做一会儿嘛……请把我的小穴操到发疯为止吧……${heart(1)}」`,
    );
    return 1;
  } else if (
    era.get(`talent:${target}:76`) === 1 &&
    chara(target).dungeon.体力 <= 500
  ) {
    era.drawLine();
    await era.printAndWait(`「嗯……啊……里面……最舒服了……${heart(1)}」`);
    await era.printAndWait(`${target_name}双颊绯红，神情沉醉得化不开。`);
    return 1;
  } else if (
    era.get(`talent:${target}:85`) === 1 &&
    chara(target).dungeon.体力 >= 500
  ) {
    era.drawLine();
    await era.printAndWait(`「呼……真是太好了。」`);
    return 1;
  } else if (
    era.get(`talent:${target}:85`) === 1 &&
    chara(target).dungeon.体力 <= 500
  ) {
    era.drawLine();
    await era.printAndWait(`「你的爱……沉甸甸的，让人喘不过气呢。」`);
    await era.printAndWait(`${target_name}脸颊泛着红晕，满眼陶醉地静静躺在床上。`);
    return 1;
  }
  return 0;
});

/**
 * self_kojo_k0：调教后事件口上。按 TFLAG:13 分段：
 *   1 自慰（Q 1=助手/2=野狗/0=主人，CFLAG:261）、2 百合（CFLAG:262）、
 *   3 口交（CFLAG:263）、4 性交（CFLAG:264）、5 夜间（CFLAG:265）、
 *   6 卖出、998 寿命消灭（空 PRINTFORMW）。
 * 各段按素质分档、FLAG:7==2 旁路，推进 CFLAG:26x（个位数）。
 *
 * **已加厚（B 类 §self_kojo，2026-10-17）**：106 处 → 200 处，走两条路：
 *   ① **同处多变体**：单句改变体池（2–4 条），按本文件既有的 `rand_n` 阶梯
 *      （`rand_n(N) === 0` → … → `else`）随机挑一条，**原句永远留在池内第 1 位**；
 *      池大小按该状态能说出几个不同角度定，不一律铺满。
 *   ② **补未覆盖的状态分支**（K5 有、本份无），既有分支一格未动：
 *      · 自慰 q==1 助手支：爱慕（85）时独白会拐回主人 —— 原文此处沉默；
 *      · 自慰 q==2 野狗支：兽奸素质（136）—— 已把野狗当伴的那一支；
 *      · 自慰 q==0 支：淫乱（76）之下再分「尻穴狂（77）」，置位仍写 4（与原档一致）；
 *      · 育儿室（13）：153/154 都没有时原文**静默**，补一句兜底独白。
 *   其余为同处变体，未新增任何 CFLAG 槽（新分支全部复用既有置位语义）。
 *
 * 语感：本份正文（慈爱 / 温柔）—— 软、犹豫、拖音（「咿」「讨、讨厌」「啊…」），
 * 自称 `${sc()}`、称对方「主人」；独白里是「自我说服式的温柔」，不写强硬与讥讽。
 *
 * @param {function(number): number} [_rand] RAND:N 的随机源（变体池用）
 * @param {number} [q] 自慰对象（EVENT_AFTERTRAIN 的 Q：1=助手/2=野狗/0=主人）
 * @returns {Promise<number>} 0
 */
async function self_kojo_k0(_rand, q = 0) {
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const assi = era_flag.assi;
  const assi_name = assi >= 0 ? chara_callname(assi) : ''; // %SAVESTR:ASSI%
  const master_name = chara_name(0); // %CALLNAME:MASTER%
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  // %SELF_CALL_FIRST(TARGET)% 在本函数未使用，不定义 scf
  // 变体池的随机源：写法照抄本文件自有的 `rand_n` 阶梯（dungeon_victory_k0:1959-1965）。
  const rand_n = _rand ?? ((n) => Math.floor(Math.random() * n));

  if (game.train.初吻与自我口上 === 1) {
    if (q === 1) {
      if (rand_n(4) === 0) {
        era.print(
          `「哈啊……那孩子……${assi_name}小姐留下的暖意，好像还贴在皮肤上……${heart(1)}」`,
        );
      } else if (rand_n(3) === 0) {
        era.print(`「嗯……${assi_name}小姐的手好软，现在都还记得被她碰过的地方……${heart(1)}」`);
      } else if (rand_n(2) === 0) {
        era.print(`「啊……明明只是被轻轻碰了碰，身子却一直记着那种滋味……唔……」`);
      } else {
        era.print(`「${assi_name}小姐……为什么会让人那么舒服呢……」`);
      }
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `${target_name}像是要追寻${assi_name}残留的暖意，悄悄将手指探向私处。`,
        );
      } else {
        await era.printAndWait(
          `${target_name}轻轻把指尖伸向腿间，想把那一点余温再多留片刻。`,
        );
      }
      // 新增（B）：爱慕（85）的独白会拐回主人身上 —— 原文在此处沉默。
      if (era.get(`talent:${target}:85`) === 1) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「不行……${sc()}明明只该想着主人的……对不起……」`);
        } else {
          await era.printAndWait(
            `「主人，请原谅${sc()}……我不是故意的，只是那份暖意怎么也散不去……」`,
          );
        }
      }
    } else if (q === 2) {
      if (rand_n(3) === 0) {
        era.print(`「啊……狗狗大人……果然还是狗狗大人的肉棒最让人受不了！」`);
      } else if (rand_n(2) === 0) {
        era.print(`「唔……狗狗大人，${sc()}又……又想要了……」`);
      } else {
        era.print(`「嗯……狗狗大人，今天也……好厉害呢……」`);
      }
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `${target_name}脑海里浮现着那只野狗的身影，忍不住用手指抚慰起自己。`,
        );
      } else {
        await era.printAndWait(
          `${target_name}把发烫的脸埋进枕头，一边想着那只野狗，一边轻轻揉上胸口。`,
        );
      }
      if (rand_n(3) === 0) {
        await era.printAndWait(`「好想做……哈啊，好想再和狗狗大人交配……！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「狗狗大人……再来一次，好不好……唔……」`);
      } else {
        await era.printAndWait(`「不行……满脑子都是狗狗大人，手根本停不下来……」`);
      }
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `${maybe_opener('gaze', target, 0.15)}「狗狗大人滚烫的肉棒，还有粗糙的舌头……啊，我的狗狗大人……」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「那种野性的气味，还有低沉的喘息……全都记得清清楚楚……」`);
      } else {
        await era.printAndWait(`「狗狗大人的爪子压在${sc()}背上……啊，又想起来了……」`);
      }
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `幻想着野狗扑上来的模样，${target_name}一边揉捏胸口，一边用手指急促抽插，却怎么也填不满心底的空虚。`,
        );
      } else {
        await era.printAndWait(
          `脑中全是那只野狗，${target_name}的手指越动越快，可越是抚慰，身子越觉得空落落的。`,
        );
      }
      if (rand_n(2) === 0) {
        await era.printAndWait(`「唔……狗狗大人……」`);
      } else {
        await era.printAndWait(`「……狗狗大人……呜……」`);
      }
      // 新增（B）：兽奸素质（136）—— 已经把野狗当成伴的独白。
      if (era.get(`talent:${target}:136`) === 1) {
        await era.printAndWait(`「没关系的……狗狗大人一定会来接${sc()}的，一定会的……」`);
      }
    } else {
      if (
        era.get(`talent:${target}:76`) &&
        ((era.get(`cflag:${target}:261`) || 0) < 4 || game.kojo.口上开关 === 2)
      ) {
        // 新增（B）：淫乱（76）之下的亚档「尻穴狂（77）」—— 原文并到 76 一档。
        if (era.get(`talent:${target}:77`) === 1) {
          if (rand_n(2) === 0) {
            await era.printAndWait(`「啊……前面随便碰碰就好，后面……后面才痒得受不了……唔……」`);
          } else {
            await era.printAndWait(`「讨厌……手指怎么又不自觉绕到后面去了……${sc()}真是没救了……」`);
          }
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「啊……浑身都在发痒，实在忍不住了……光靠手指根本解不了渴啊……」`,
          );
        } else {
          await era.printAndWait(`「嗯……不行，手指停不下来……还想要，还想要更多啊……」`);
        }
        era.set(`cflag:${target}:261`, 4);
      } else if (
        era.get(`talent:${target}:85`) &&
        ((era.get(`cflag:${target}:261`) || 0) < 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「哈啊……不行了，心口的燥热怎么也压不下去……感觉自己快变得不正常了……」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「主人……唔，${sc()}现在满脑子都是主人……啊……」`);
        } else {
          await era.printAndWait(`「哈啊……身子一直在发烫……主人，主人，快救救${sc()}吧……」`);
        }
        era.set(`cflag:${target}:261`, 3);
      } else if (
        (era.get(`abl:${target}:31`) || 0) >= 3 &&
        ((era.get(`cflag:${target}:261`) || 0) < 2 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「嗯……唔，不行了……手停不下来，还想再被你那样欺负……」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「唔……被你欺负过的热意，好像还留在里面……嗯……」`);
        } else {
          await era.printAndWait(`「还想……再被你那样对待……啊，${sc()}真是越来越奇怪了……」`);
        }
        era.set(`cflag:${target}:261`, 2);
      } else if (
        (era.get(`cflag:${target}:261`) || 0) < 1 ||
        game.kojo.口上开关 === 2
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「啊……只是因为身子太烫了，没办法才自己碰一下的……嗯……」`,
          );
        } else {
          await era.printAndWait(
            `「嗯……只是身子发烫而已，才不是因为${sc()}变坏了……唔……」`,
          );
        }
        era.set(`cflag:${target}:261`, 1);
      }
    }
  }

  if (game.train.初吻与自我口上 === 2) {
    if (
      era.get(`talent:${target}:76`) &&
      ((era.get(`cflag:${target}:262`) || 0) < 5 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「啊哈……原来女孩子的小穴，尝起来也能这么甜美呢……唔，请让我再好好伺候你吧。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「嗯……那股甜腻的味道怎么都忘不掉……啊，还想再尝一次。${heart(1)}」`);
      }
      era.set(`cflag:${target}:262`, 5);
    } else if (
      era.get(`talent:${target}:85`) &&
      ((era.get(`cflag:${target}:262`) || 0) < 4 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `「啊……身子里的燥热压不下去，我们互相安慰彼此吧……嗯……」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「主人……唔，这样做真的可以吗？啊，身子好热……」`);
      } else {
        await era.printAndWait(`「哈啊……停不下来了……主人，请看着${sc()}吧……」`);
      }
      era.set(`cflag:${target}:262`, 4);
    } else if (
      (era.get(`abl:${target}:33`) || 0) >= 3 &&
      ((era.get(`cflag:${target}:262`) || 0) < 3 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「哈啊……女孩子之间这样贴在一起真好，让我们一起变得更舒服吧？」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「只要两个人在一起，就一点也不害怕了……啊，再贴近一点……」`);
      } else {
        await era.printAndWait(`「嗯……我们两个，好像都变得有点奇怪了呢……」`);
      }
      era.set(`cflag:${target}:262`, 3);
    } else if (
      (era.get(`abl:${target}:22`) || 0) >= 3 &&
      ((era.get(`cflag:${target}:262`) || 0) < 2 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「女孩子之间互相疼爱……原来是这么温柔美好的事呀。」`);
      } else {
        await era.printAndWait(`「唔……${sc()}好像……尝到了不该知道的甜头……」`);
      }
      era.set(`cflag:${target}:262`, 2);
    } else if (
      (era.get(`cflag:${target}:262`) || 0) < 1 ||
      game.kojo.口上开关 === 2
    ) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「啊……嗯……女孩子之间怎么会这样……哈啊……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「诶……这样贴在一起，也算吗……啊……」`);
      } else {
        await era.printAndWait(`「${sc()}这到底是在做什么呀……唔，啊……」`);
      }
      era.set(`cflag:${target}:262`, 1);
    }
  }

  if (game.train.初吻与自我口上 === 3) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      ((era.get(`cflag:${target}:263`) || 0) < 3 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「嗯……啾……好烫……含在嘴里都要化开了……${heart(1)}」`);
      } else {
        await era.printAndWait(`「唔……好浓的味道……嗯，我好喜欢……${heart(1)}」`);
      }
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「早上好，主人……唔，请把热乎乎的精液……全都赏给我吧……${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「嗯……请把全部都……射进${sc()}嘴里吧……啾……」`);
      }
      await era.printAndWait(
        `${target_name}陶醉在浓烈的精液气味里，忘情地继续着唇舌奉侍。`,
      );
      if ((era.get(`abl:${target}:32`) || 0) >= 3) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「唔……全都舔干净啦。呼……多谢主人款待。${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`「嗯……每一滴都……舔得干干净净了呢。」`);
        }
      }
      era.set(`cflag:${target}:263`, 3);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      ((era.get(`cflag:${target}:263`) || 0) < 3 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「早安，主人……一大早就这么有精神呢。」`);
      } else {
        await era.printAndWait(`「嗯……早安，主人。今天也请放心地交给${sc()}吧。」`);
      }
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「请让${sc()}用嘴好好伺候您……嗯……啾，这样舒服吗？」`,
        );
      } else {
        await era.printAndWait(
          `「${sc()}会怀着满满的心意为您做的……嗯，请好好享受吧。」`,
        );
      }
      await era.printAndWait(
        `${target_name}唇角沾着白浊，依旧满眼温柔地卖力吞吐着。`,
      );
      if ((era.get(`abl:${target}:32`) || 0) >= 3) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「一睁眼就能尝到主人的精液，${sc()}真是个幸福的奴隶呀……${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`「唔……好幸福，从清晨开始就能这样贴近您……」`);
        }
      }
      era.set(`cflag:${target}:263`, 3);
    } else if (
      (era.get(`abl:${target}:16`) || 0) >= 5 &&
      ((era.get(`cflag:${target}:263`) || 0) < 2 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「嗯……啾……请别忍着，直接射出来吧，我会一滴不剩全喝下去的……」`,
        );
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「嗯……好浓……啾，请再多给我一点……」`);
      }
      if ((era.get(`abl:${target}:32`) || 0) >= 3) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「啊……主人的精液，尝起来竟然这么美味……嗯……」`);
        } else {
          await era.printAndWait(`「唔……这股味道，已经让${sc()}彻底上瘾了呢……」`);
        }
      }
      era.set(`cflag:${target}:263`, 2);
    } else if (
      (era.get(`cflag:${target}:263`) || 0) < 1 ||
      game.kojo.口上开关 === 2
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「唔……原来用嘴伺候人，会让人浑身这么发热……嗯……」`,
        );
      } else {
        await era.printAndWait(`「唔……腮帮子都酸了，可还是想再多含一会儿……嗯……」`);
      }
      era.set(`cflag:${target}:263`, 1);
    }
  }

  if (game.train.初吻与自我口上 === 4) {
    if (
      (era.get(`abl:${target}:2`) || 0) >= 4 &&
      ((era.get(`cflag:${target}:264`) || 0) < 2 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「啊……腿间的燥热怎么也压不下去……主人，请帮帮我吧……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「嗯……里面还在发痒……主人，再抱我一下下就好……」`);
      } else {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「唔……${sc()}自己怎么都弄不好了……请帮帮${sc()}吧……」`);
      }
      if (era.get(`talent:${target}:75`) === 1) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「好舒服……被您填满的感觉最美妙了……${heart(1)}」`);
        } else {
          await era.printAndWait(`「啊……这里最舒服了……嗯……${heart(1)}」`);
        }
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「已经……没法想象没有被您填满的日子了……${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`「要是少了这份欢愉，${sc()}一定活不下去的……」`);
        }
        await era.printAndWait(
          `${target_name}神情沉醉，温顺地抱紧了${master_name}。`,
        );
      }
      era.set(`cflag:${target}:264`, 2);
    } else if (
      (era.get(`cflag:${target}:264`) || 0) < 1 ||
      game.kojo.口上开关 === 2
    ) {
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `「啊……里面好痒……唔，哈啊……」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「嗯……那里一直在发烫……怎么办才好……」`);
      } else {
        await era.printAndWait(`「唔……${sc()}好像变得好奇怪……啊……」`);
      }
      era.set(`cflag:${target}:264`, 1);
    }
  }

  if (game.train.初吻与自我口上 === 5) {
    if ((era.get(`cflag:${target}:265`) || 0) < 1 || game.kojo.口上开关 === 2) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「晚上好，主人……现在有空吗？」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「那个……主人，今晚可以留下来吗？」`);
      } else {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「主人……${sc()}现在能过去找您吗？」`);
      }
      if (rand_n(3) === 0) {
        await era.printAndWait(`「身子痒得实在熬不住了……我已经离不开主人了……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「从白天起，脑子里就一直转着主人的影子……唔……」`);
      } else {
        await era.printAndWait(`「一个人躺在床上怎么都睡不着……怀里空落落的……」`);
      }
      if (rand_n(3) === 0) {
        await era.printAndWait(`「啊……快要憋疯了，请抱抱我吧，主人……${heart(1)}」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「主人……请紧紧地抱住${sc()}吧……」`);
      } else {
        await era.printAndWait(`「唔……快一点，${sc()}等不及了……」`);
      }
      if (era.get(`talent:${target}:75`) === 1) {
        await era.printAndWait(
          `「在${sc()}彻底满足之前，可不许停下来哦……不然我真的会撒娇缠着您的。${heart(1)}」`,
        );
      }
      era.set(`cflag:${target}:265`, 1);
    }
  }

  if (game.train.初吻与自我口上 === 6) {
    if (
      era.get(`talent:${target}:85`) &&
      (era.get(`mark:${target}:3`) || 0) < 3
    ) {
      await era.printAndWait(`你把${target_name}卖掉了。`);
      if (rand_n(2) === 0) {
        await era.printAndWait(`「啊……我明明以为，您已经明白${sc()}对您的心意了……」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……为什么？是${sc()}哪里做得不够好吗……」`);
      }
      if (rand_n(2) === 0) {
        await era.printAndWait(`「难道从头到尾，一切都只是${sc()}的一厢情愿吗……」`);
      } else {
        await era.printAndWait(`「……是${sc()}会错意了吗……唔……」`);
      }
      await era.printAndWait(`${target_name}强忍着哽咽，伤心地抬手拭去眼泪。`);
      if (rand_n(2) === 0) {
        await era.printAndWait(`「真是……太遗憾了。」`);
      } else {
        await era.printAndWait(`「……明明还想再多陪您一会儿的。」`);
      }
      if (rand_n(2) === 0) {
        await era.printAndWait(`「这段日子以来……谢谢你，主人。」`);
      } else {
        await era.printAndWait(`「……谢谢您，让${sc()}做过这么温柔的一场梦。」`);
      }
      if (rand_n(2) === 0) {
        await era.printAndWait(`「……再见了，愿你平安。」`);
      } else {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「……主人，请多保重。」`);
      }
    } else if ((era.get(`mark:${target}:3`) || 0) === 3) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「永别了。我这辈子再也不想看见你的脸。」`);
      } else {
        await era.printAndWait(`「……真的，再也不想见到你了。」`);
      }
    } else if (era.get(`talent:${target}:76`)) {
      await era.printAndWait(`「要把${sc()}卖掉了吗？」`);
      await era.printAndWait(`「这样啊……明明和主人在一起做爱，是那么舒服的事呢。」`);
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「诶？下一位主人也会好好疼爱我吗？那太好了……要是做起来也能像您一样让人快活，就再好不过了。」`,
        );
      } else {
        await era.printAndWait(`「……不过，要是比不上主人的话，${sc()}可是会很失落的哦？」`);
      }
    } else {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「再见了，主人。」`);
    }
    era.print(`${target_name}就这样被买主带走了……`);
    if (era.get(`talent:${target}:122`) !== 1) {
      await sell_maturo_k0(target, { rand: _rand }); // CALL SELL_MATURO_K0
    }
  }

  if (game.train.初吻与自我口上 === 11) {
    if ((era.get(`cflag:${target}:271`) || 0) == 0) {
      if (era.get(`talent:${target}:9`) === 1) {
        await era.printAndWait(
          `「啊哈……啊哈哈……${sc()}的肚子里，到底钻进去了什么呀？一定是个了不得的小家伙吧。」`,
        );
      } else if (
        era.get(`talent:${target}:85`) &&
        (era.get(`cflag:${target}:102`) || 0) === 1
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「啊……该怎么办才好呢，难道真的要怀上主人的孩子了吗？」`,
          );
        } else {
          await era.printAndWait(`「真的吗……${sc()}的肚子里，真的孕育着主人的孩子……唔……」`);
        }
        await era.printAndWait(`${target_name}垂眸凝视小腹，满眼柔情地轻轻抚摸着。`);
      } else if ((era.get(`cflag:${target}:102`) || 0) === 2) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「怎么会……竟然怀上了其他勇者的孩子……」`,
          );
        } else {
          await era.printAndWait(`「不是主人的……而是别人的孩子？怎么会变成这样……」`);
        }
      } else if ((era.get(`cflag:${target}:102`) || 0) === 3) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「怎么会……竟然怀上了其他勇者的孩子……」`,
          );
        } else {
          await era.printAndWait(`「又是别的勇者……唔，${sc()}这副身子，到底被弄成什么样了……」`);
        }
      } else if ((era.get(`cflag:${target}:102`) || 0) === 4) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「不……不要，怀孕什么的，我还完全没有做好准备……」`);
        } else {
          await era.printAndWait(`「唔……我还没准备好，要怎么当一个母亲啊……」`);
        }
      } else if ((era.get(`cflag:${target}:102`) || 0) === 5) {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「真的怀上了吗……狗狗大人的孩子，真是太好了……」`,
          );
          await era.printAndWait(
            `${target_name}满眼柔情地轻抚小腹，脸上洋溢着发自内心的喜悦。`,
          );
          await era.printAndWait(
            `「虽然一直被灌进那么多，可真没想到竟然能怀上呢。」`,
          );
        } else {
          await era.printAndWait(`「骗人的吧……怎么会怀上野狗的种……」`);
        }
      } else if ((era.get(`cflag:${target}:102`) || 0) == 7) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「难……难道是狂王大人的孩子……」`);
        } else {
          await era.printAndWait(`「狂王大人的孩子……唔……」`);
        }
      } else {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「怎么会……难道要生下魔物的孩子了吗……我该怎么办才好……」`,
          );
        } else {
          await era.printAndWait(`「唔……里面有东西在动……魔物正在${sc()}的肚子里长大……」`);
        }
      }
      era.set(`cflag:${target}:271`, 1);
    } else {
      if (era.get(`talent:${target}:9`) === 1) {
        await era.printAndWait(
          `「啊哈……啊哈哈……${sc()}的肚子里，到底钻进去了什么呀？一定是个了不得的小家伙吧。」`,
        );
      } else if (
        era.get(`talent:${target}:85`) &&
        (era.get(`cflag:${target}:102`) || 0) === 1
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「啊……又能为您生下孩子，心里真的好开心呢。${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`「嗯……${sc()}的肚子里，真的又有小生命在慢慢长大了呢。」`);
        }
        await era.printAndWait(`${target_name}满眼柔情地轻轻抚着小腹。`);
      } else if ((era.get(`cflag:${target}:102`) || 0) === 2) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「怎么会……竟然怀上了其他勇者的孩子……」`,
          );
        } else {
          await era.printAndWait(`「……还是不敢相信，这难道不是一场噩梦吗……」`);
        }
      } else if ((era.get(`cflag:${target}:102`) || 0) === 3) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「怎么会……竟然怀上了其他勇者的孩子……」`,
          );
        } else {
          await era.printAndWait(`「……终究还是躲不掉呢……唔……」`);
        }
      } else if ((era.get(`cflag:${target}:102`) || 0) === 4) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「不……不要，怀孕什么的，我还是没有做好准备……」`);
        } else {
          await era.printAndWait(`「果然还是……接受不了肚子一天天鼓起来……」`);
        }
      } else if ((era.get(`cflag:${target}:102`) || 0) === 5) {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(
            `「这么快又怀上了呢，狗狗大人可真是精力充沛啊。」`,
          );
          await era.printAndWait(
            `${target_name}轻抚着小腹无奈地摇摇头，唇边的笑意却怎么也藏不住。`,
          );
          await era.printAndWait(`「要乖乖长大哦，平平安安地变成一个健康的小家伙。」`);
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「骗人的吧……怎么会怀上野狗的种……」`);
        }
      } else if ((era.get(`cflag:${target}:102`) || 0) == 7) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「难……难道是狂王大人的孩子……」`);
        } else {
          await era.printAndWait(`「……又是狂王大人的……唔，${sc()}……」`);
        }
      } else {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「怎么会……难道要生下魔物的孩子了吗……我该怎么办才好……」`,
          );
        } else {
          await era.printAndWait(`「唔……又在动了……${sc()}的肚子……」`);
        }
      }
    }
  }

  if (game.train.初吻与自我口上 === 12) {
    if ((era.get(`cflag:${target}:272`) || 0) == 0) {
      if (era.get(`talent:${target}:9`) === 1) {
        await era.printAndWait(
          `「喂，你说……${sc()}肚子里那个厉害的小家伙，会从哪儿钻出来呢？那样的话，${sc()}会不会坏掉呀？」`,
        );
      } else if (
        era.get(`talent:${target}:85`) &&
        (era.get(`cflag:${target}:102`) || 0) === 1
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「呼……呼……长得真像父亲，是个好可爱的孩子呢。」`,
          );
        } else {
          await era.printAndWait(`「唔……是主人和${sc()}的孩子……好小，好暖和……」`);
        }
      } else if ((era.get(`cflag:${target}:102`) || 0) === 2) {
        await era.printAndWait(`「生下来了……真的生下来了……」`);
      } else if ((era.get(`cflag:${target}:102`) || 0) === 3) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「生下来了……终于生下来了……」`);
      } else if ((era.get(`cflag:${target}:102`) || 0) === 4) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「至少……让我为这孩子送上一份祝福吧。」`);
        } else {
          await era.printAndWait(`「唔……哪怕如此，这孩子终究也是${sc()}亲手生下来的……」`);
        }
      } else if ((era.get(`cflag:${target}:102`) || 0) === 5) {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(
            `「平平安安生下来了，${sc()}和狗狗大人的孩子……能生下这么健康可爱的小狗崽，我好开心。」`,
          );
          await era.printAndWait(
            `${target_name}温柔地亲吻着熟睡的小狗崽，眉眼间满是母性的光辉。`,
          );
          await era.printAndWait(
            `「妈妈会好好把你拉扯大的，以后……还想再给你生几个弟弟妹妹呢。」`,
          );
        } else {
          await era.printAndWait(`「这样的小狗崽……才不是${sc()}的孩子……唔！」`);
        }
      } else if ((era.get(`cflag:${target}:102`) || 0) == 7) {
        await era.printAndWait(`「啊……生……生下来了……呜啊……」`);
      } else {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「啊……真的……生下来了……呜……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「唔……这就是魔物的孩子……从${sc()}肚子里生出来的……」`);
        } else {
          await era.printAndWait(`「不要……可都已经生下来了，我该怎么办才好……」`);
        }
      }
      era.set(`cflag:${target}:272`, 1);
    } else {
      if (era.get(`talent:${target}:9`) === 1) {
        await era.printAndWait(
          `「喂，你说……${sc()}肚子里那个厉害的小家伙，会从哪儿钻出来呢？那样的话，${sc()}会不会坏掉呀？」`,
        );
      } else if (
        era.get(`talent:${target}:85`) &&
        (era.get(`cflag:${target}:102`) || 0) === 1
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「呼……呼……长得真像父亲，是个好可爱的孩子呢。」`,
        );
      } else if ((era.get(`cflag:${target}:102`) || 0) === 2) {
        await era.printAndWait(`「生下来了……真的生下来了……」`);
      } else if ((era.get(`cflag:${target}:102`) || 0) === 3) {
        await era.printAndWait(`「生下来了……终于生下来了……」`);
      } else if ((era.get(`cflag:${target}:102`) || 0) === 4) {
        await era.printAndWait(`「至少……让我为这孩子送上一份祝福吧。」`);
      } else if ((era.get(`cflag:${target}:102`) || 0) === 5) {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(`「有了上回的经验，这一胎顺当多了呢。」`);
          await era.printAndWait(
            `${target_name}将刚出世的小狗崽拢进怀里，熟练地撩起衣襟给它喂奶。`,
          );
          await era.printAndWait(
            `「真是可爱的孩子，回头也抱去给狗狗大人瞧瞧吧。」`,
          );
        } else {
          await era.printAndWait(`「这样的小狗崽……才不是${sc()}的孩子……唔！」`);
        }
      } else if ((era.get(`cflag:${target}:102`) || 0) == 7) {
        await era.printAndWait(`「啊……生……生下来了……呜啊……」`);
      } else {
        if (rand_n(2) === 0) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「啊……又生下来了……」`);
        } else {
          await era.printAndWait(`「唔……又一次……${sc()}的肚子又空了……」`);
        }
      }
    }
  }

  if (game.train.初吻与自我口上 === 13) {
    if (era.get(`talent:${target}:85`) || era.get(`talent:${target}:76`)) {
      if (era.get(`talent:${target}:153`)) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「嗯，马上就要临盆了呢，请您好好期待吧。${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「快……快要出来了……主人，请一直握着我的手好吗……」`);
        } else {
          await era.printAndWait(`「唔……${sc()}其实有点怕，可我会努力撑过去的……」`);
        }
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `${target_name}轻抚着临盆在即而变得圆滚滚的大肚子。`,
          );
        } else {
          await era.printAndWait(
            `${target_name}一边放缓呼吸，一边轻柔地抚摸着沉甸甸的腹部。`,
          );
        }
      } else if (era.get(`talent:${target}:154`)) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「快看呀……爸爸来看我们了哦。」`);
        } else {
          await era.printAndWait(`「来，快瞧瞧……是谁来啦？」`);
        }
        if (rand_n(2) === 0) {
          await era.printAndWait(`「快跟爸爸打个招呼吧。」`);
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「笑一个……对，就是这样。」`);
        }
        if (rand_n(2) === 0) {
          await era.printAndWait(`${target_name}轻声哄着怀里的孩子，母子俩亲密无间。`);
        } else {
          await era.printAndWait(
            `${target_name}把孩子轻轻举高，笑得眉眼都弯了起来。`,
          );
        }
      } else {
        // 新增（B）：153/154 都没有时原文静默 —— 补一句兜底的独白。
        await era.printAndWait(`「……孩子去哪儿了呢？唔……${sc()}是不是把什么弄丢了……」`);
      }
    }
    era.set(`cflag:${target}:273`, 1);
  }

  if (game.train.初吻与自我口上 === 14) {
    if (era.get(`talent:${target}:85`) || era.get(`talent:${target}:76`)) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「啊……那孩子也要展翅离巢了，心里还真有点舍不得呢。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「……一转眼，已经长这么大了呀……唔……」`);
      } else {
        await era.printAndWait(`「别走得太远哦……妈妈会想你的。」`);
      }
    }
    era.set(`cflag:${target}:274`, 1);
  }

  if (game.train.初吻与自我口上 === 999) {
    if (era.get(`talent:${target}:85`)) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「……终于，到了要说再见的时候了呢。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「……主人，最后……能再握紧${sc()}的手吗？」`);
      } else {
        await era.printAndWait(`「……谢谢您。能陪您走这一程，${sc()}真的很幸福。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「……这样的结局，倒也不是不能接受呢。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「……到头来，还是独自一人走到最后啊。」`);
      } else {
        await era.printAndWait(`「……唔，至少……我并没有后悔过。」`);
      }
    }
  }

  if (game.train.初吻与自我口上 === 998) {
    if (era.get(`talent:${target}:85`)) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「……能一直留在主人身边，我已经很知足了。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「……哪怕容颜老去，${sc()}也依然想守在主人身旁。」`);
      } else {
        await era.printAndWait(`「……主人，${sc()}的两鬓都染上霜色了呢。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「……就这样慢慢地走下去，好像也不错吧。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……光阴过得可真快呀。」`);
      } else {
        await era.printAndWait(`「……这样也好，心里总算彻底安静下来了。」`);
      }
    }
  }

  // TFLAG:13  = 0（变量语义：TFLAG 族，13）
  game.train.初吻与自我口上 = 0; // TFLAG:13 = 0（跨域走门面）

  return 0;
}

self_kojo_family.register(0, self_kojo_k0);

/**
 * dungeon_ryouzyoku_k0：迷宫凌辱前的口上。
 *
 * 处女（TALENT:0）与非处女分支；每支按 淫乱/献身（21/22）→
 * 胆怯/淫荡/易陷落（17/31/36）→ 强气/男胜/好色（11/12/15/30/34）→
 * 恋慕/献身爱（10/26）→ それ以外 分档；处女支含 EXP:1/22 追加。
 *
 * @returns {Promise<number>} 0（RETURN 0）
 */
async function dungeon_ryouzyoku_k0() {
  /* eslint-disable no-irregular-whitespace -- 台词含全角空格（DUNGEON_RYOUZYOKU 段，多行模板内无法逐行 disable） */
  const target = era_flag.target;
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  if (era.get(`talent:${target}:0`) === 1) {
    await era.printAndWait(`「${sc()}的第一次……竟然要交给你们这些家伙……」`);

    if (
      era.get(`talent:${target}:21`) === 1 ||
      era.get(`talent:${target}:22`) === 1
    ) {
      await era.printAndWait(`「……随你们便吧，动手就是了。」`);
      return 0;
    } else if (
      era.get(`talent:${target}:17`) === 1 ||
      era.get(`talent:${target}:31`) === 1 ||
      era.get(`talent:${target}:36`) === 1
    ) {
      await era.printAndWait(
        `「求你们了……只要饶我一命……这具身子随便你们怎么糟蹋都可以！」`,
      );

      if (
        era.get(`talent:${target}:106`) === 1 ||
        era.get(`exp:${target}:1`) > 0
      ) {
        await era.printAndWait(
          `「请……请用后面吧！前面……只有前面，求你们放过我！」`,
        );
      }

      if (era.get(`exp:${target}:22`) > 0) {
        await era.printAndWait(`「用嘴也可以……我会拼命帮你们舔干净的……」`);
      }
    } else if (
      era.get(`talent:${target}:11`) === 1 ||
      era.get(`talent:${target}:12`) === 1 ||
      era.get(`talent:${target}:15`) === 1 ||
      era.get(`talent:${target}:30`) === 1 ||
      era.get(`talent:${target}:34`) === 1
    ) {
      await era.printAndWait(
        `「就算把这具身体糟蹋得再不堪，我也绝不会向你们低头！」`,
      );
    } else if (
      era.get(`talent:${target}:10`) === 1 ||
      era.get(`talent:${target}:26`) === 1
    ) {
      await era.printAndWait(`「……一直信奉着爱活到今天，最后却要落得这种下场吗……」`);
    } else {
      await era.printAndWait(`「住手……你们这样做是不对的……」`);
    }
  } else {
    await era.printAndWait(`「你们……打算对${sc()}做什么……」`);

    if (
      era.get(`talent:${target}:21`) === 1 ||
      era.get(`talent:${target}:22`) === 1
    ) {
      await era.printAndWait(`「……我已经，什么都不想再相信了。」`);
      return 0;
    } else if (
      era.get(`talent:${target}:17`) === 1 ||
      era.get(`talent:${target}:31`) === 1 ||
      era.get(`talent:${target}:36`) === 1
    ) {
      await era.printAndWait(
        `「${sc()}的身体随你们怎么用都可以……只要……留我一条命！」`,
      );

      if (
        era.get(`talent:${target}:106`) === 1 ||
        era.get(`exp:${target}:1`) > 0
      ) {
        await era.printAndWait(
          `「后面随便你们怎么弄都行……求求你们，别杀我……」`,
        );
      }

      if (era.get(`exp:${target}:22`) > 0) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「我用嘴伺候也可以……一定会尽力的，这样行吗……」`);
      }
    } else if (
      era.get(`talent:${target}:11`) === 1 ||
      era.get(`talent:${target}:12`) === 1 ||
      era.get(`talent:${target}:15`) === 1 ||
      era.get(`talent:${target}:30`) === 1 ||
      era.get(`talent:${target}:34`) === 1
    ) {
      await era.printAndWait(`「任凭你们怎么发泄兽欲，我的心也绝不会被玷污！」`);
    } else if (
      era.get(`talent:${target}:10`) === 1 ||
      era.get(`talent:${target}:26`) === 1
    ) {
      await era.printAndWait(`「我……再也见不到外面的阳光了吗……」`);
    } else {
      await era.printAndWait(`「你们心里，连一点怜悯都没有吗……」`);
    }
  }

  return 0;
}
/* eslint-enable no-irregular-whitespace */

/**
 * dungeon_ryouzyoku_after_k0：迷宫凌辱后的口上。
 *
 * 处女/非处女分支；EXP:0/1/20/22 超 20 的追加台词（肛门崩坏、
 * 吞精、喝尿等）。
 *
 * @returns {Promise<number>} 0（RETURN 0）
 */
async function dungeon_ryouzyoku_after_k0() {
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%

  if (era.get(`talent:${target}:0`) === 1) {
    await era.printAndWait(`「太好了……前面还守住了……呜……」`);

    if (
      era.get(`talent:${target}:21`) === 1 ||
      era.get(`talent:${target}:22`) === 1
    ) {
      await era.printAndWait(`（……可又能守到什么时候呢……）`);
      return 0;
    }

    if (era.get(`exp:${target}:1`) > 20) {
      await era.printAndWait(
        `${target_name}的后庭已被彻底撑坏，在恢复药起效前，浑浊的污液正止不住地往外淌。`,
      );
      await era.printAndWait(`「后面……已经坏掉了……」`);
    }

    if (era.get(`exp:${target}:22`) > 20) {
      await era.printAndWait(`「嘴里全都是那种味道……实在不想再舔了……」`);
    }

    if (era.get(`exp:${target}:20`) > 20) {
      await era.printAndWait(`「咳……这种东西，怎么咽得下去……呕……」`);
    }
  } else {
    await era.printAndWait(`「对不起……真的对不起……」`);

    if (
      era.get(`talent:${target}:21`) === 1 ||
      era.get(`talent:${target}:22`) === 1
    ) {
      await era.printAndWait(`「够了……别再碰我了……」`);
      return 0;
    }

    if (era.get(`exp:${target}:0`) > 20) {
      await era.printAndWait(
        `被不知多少根肉棒轮番贯穿后，${target_name}的秘处红肿外翻，合也合不拢。`,
      );
      await era.printAndWait(`「里面火辣辣的……好难受……」`);
    }

    if (era.get(`exp:${target}:1`) > 20) {
      await era.printAndWait(
        `${target_name}的后庭已被彻底撑坏，在恢复药起效前，浑浊的污液正止不住地往外淌。`,
      );
      await era.printAndWait(`「后面……已经合不拢了……」`);
    }

    if (era.get(`exp:${target}:22`) > 20) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「不知咽下去多少人份了……喉咙里全是腥味，实在撑不住了……」`);
    }

    if (era.get(`exp:${target}:20`) > 20) {
      await era.printAndWait(`「再这样灌下去……咳，咳咳……」`);
    }
  }
}

// 注册进分发族（TRYCALLFORM DUNGEON_RYOUZYOKU_K0 的等价物）
ryouzyoku_kojo_family.register(0, dungeon_ryouzyoku_k0);
ryouzyoku_after_kojo_family.register(0, dungeon_ryouzyoku_after_k0);
/**
 * gohoubi_request_koujo_k0：奖赏请求口上（CFLAG:504 分档 0-9）。
 *
 * @returns {Promise<number>} 0（RETURN 0）
 */
async function gohoubi_request_koujo_k0() {
  const target = era_flag.target;
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%

  if ((era.get(`cflag:${target}:504`) || 0) === 0) {
    await era.printAndWait(`「要是${sc()}打倒了勇者，能赏赐一些奖金吗？」`);
  } else if (
    (era.get(`cflag:${target}:504`) || 0) === 1 ||
    (era.get(`cflag:${target}:504`) || 0) === 2 ||
    (era.get(`cflag:${target}:504`) || 0) === 3
  ) {
    // 同一行输出：「…打倒勇者的话…」、504 的三选一
    // 与收尾都不换行。条件是纯读，提到语句外当取值（#624）
    const request_kind = era.get(`cflag:${target}:504`) || 0;
    await era.printAndWait(
      `「要是${sc()}打倒勇者回来……` +
        (request_kind === 1
          ? '能赏赐我跟猎犬'
          : request_kind === 2
            ? '能赏赐我跟公猪'
            : '能赏赐我跟骏马') +
        '交合吗……？」',
    );
  } else if ((era.get(`cflag:${target}:504`) || 0) === 4) {
    await era.printAndWait(`「如果我得胜归来……请赐给我一个凯旋的吻吧！」`);
  } else if ((era.get(`cflag:${target}:504`) || 0) === 5) {
    await era.printAndWait(`「如果我得胜归来……今晚请好好抱抱我吧♪」`);
  } else if ((era.get(`cflag:${target}:504`) || 0) === 6) {
    await era.printAndWait(`「请赐予我魔王大人的精液，当作这次的奖赏吧♪」`);
  } else if ((era.get(`cflag:${target}:504`) || 0) === 7) {
    await era.printAndWait(`「能准备一场男女混杂的乱交宴会，当作奖赏吗♪」`);
  } else if ((era.get(`cflag:${target}:504`) || 0) === 8) {
    await era.printAndWait(
      `「只要您肯赏我喝下魔王大人的圣水，我一定把勇者打倒给您看。」`,
    );
  } else if ((era.get(`cflag:${target}:504`) || 0) === 9) {
    await era.printAndWait(`「赢了的话……我想要一个还是童贞的少年。」`);
  }
}

/**
 * gohoubi_after_koujo_k0：奖赏结算后口上（choice 分档 0-9，CFLAG:504 追加）。
 *
 * @returns {Promise<number>} 0（RETURN 0）
 */
async function gohoubi_after_koujo_k0(cid, choice) {
  const target = era_flag.target;
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%

  if (choice === 0) {
    await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「……那个，不，没什么。」`);
  } else if (choice === 1) {
    await era.printAndWait(`「怎么样，穿在我身上还合身吗？」`);
  } else if (choice === 2) {
    if ((era.get(`cflag:${target}:504`) || 0) === 0) {
      await era.printAndWait(`「太好了，这下就能给受伤的魔物们买治疗药了。」`);
      await era.printAndWait(`${chara_callname(cid)}眉眼弯弯，露出了慈和的笑意。`); // %SAVESTR:A%
    } else if ((era.get(`cflag:${target}:504`) || 0) === 1) {
      if (era.get(`talent:${target}:0`) === 1) {
        await era.printAndWait(`「唔……连后庭都被猎犬抵开灌满了……好烫……♪」`);
      } else {
        await era.printAndWait(`「哈啊……被猎犬按在身下贯穿……里面被撑得好满……♪」`);
      }
    } else if ((era.get(`cflag:${target}:504`) || 0) === 2) {
      if (era.get(`talent:${target}:0`) === 1) {
        await era.printAndWait(`「嗯……公猪顶得好重，后面都发麻了……好舒服……♪」`);
      } else {
        await era.printAndWait(`「哈啊……被这头蠢笨的公猪撞得站不住了……还要……♪」`);
      }
    } else if ((era.get(`cflag:${target}:504`) || 0) === 3) {
      if (era.get(`talent:${target}:0`) === 1) {
        await era.printAndWait(`「唔啊……这么粗大，后庭要被马彻底撑坏了……却好爽……♪」`);
      } else {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「哈啊……骏马顶到最深处了……肚子都要被顶变形了……♪」`);
      }
    } else if ((era.get(`cflag:${target}:504`) || 0) === 4) {
      await era.printAndWait(`「嗯……嘴唇麻麻的，心里也暖洋洋的……${heart(1)}」`);
    } else if ((era.get(`cflag:${target}:504`) || 0) === 5) {
      if (era.get(`abl:${target}:2`) > era.get(`abl:${target}:3`)) {
        await era.printAndWait(`「嗯！再抱紧我一些……别松开！」`);
      } else {
        await era.printAndWait(`「还不够……请把后面彻底弄坏吧，继续！」`);
      }
    } else if ((era.get(`cflag:${target}:504`) || 0) === 6) {
      await era.printAndWait(`「嗯${heart(1)} 又浓又烫的精液……我还想再多喝一点♪」`);
    } else if ((era.get(`cflag:${target}:504`) || 0) === 7) {
      if (era.get(`talent:${target}:0`) === 1) {
        await era.printAndWait(`「哈啊……大家一起围上来，除了前面哪里都随便用……再来吧${heart(1)}」`);
      } else {
        await era.printAndWait(`「哈啊……前后都被填满了……别停，大家一起来吧${heart(1)}」`);
      }
    } else if ((era.get(`cflag:${target}:504`) || 0) === 8) {
      await era.printAndWait(
        `${maybe_opener('breath', target, 0.15)}「唔……魔王大人的圣水又苦又烫，咽下去却浑身发热……真好喝${heart(1)}」`,
      );
    } else if ((era.get(`cflag:${target}:504`) || 0) === 9) {
      if (era.get(`abl:${target}:2`) > era.get(`abl:${target}:3`)) {
        await era.printAndWait(
          `「别紧张，这就是女人的滋味。你的第一次能交给${sc()}，真是太好了${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「用后面收下你的初体验，感觉很新鲜吧……放松就好${heart(1)}」`,
        );
      }
    }
  }
}

/**
 * osioski_koujo_k0：惩罚口上（choice 分档 0-9，ABL 门槛分档）。
 *
 * @returns {Promise<number>} 0（RETURN 0）
 */
async function osioski_koujo_k0(cid, choice) {
  const target = era_flag.target;
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%

  if (choice === 0) {
    await era.printAndWait(`「感……感谢您的宽大处理……」`);
  } else if (choice === 1) {
    if (era.get(`abl:${target}:21`) >= 3) {
      await era.printAndWait(`「唔！电流窜遍全身，又麻又痛……反而好舒服！」`);
    } else {
      await era.printAndWait(`「啊……好痛！求您停手，饶了我吧！」`);
    }
  } else if (choice === 2) {
    if (era.get(`abl:${target}:17`) >= 4) {
      await era.printAndWait(
        `「哈啊……请大家睁大眼睛看着${heart(1)} 看着${sc()}自己抚慰，马上就要去了的样子吧${heart(1)}」`,
      );
    } else {
      await era.printAndWait(
        `「不，不行……别盯着看……${sc()}那里……求你们转过头去！」`,
      );
    }
  } else if (choice === 3) {
    if (era.get(`abl:${target}:17`) >= 6) {
      await era.printAndWait(
        `「嗯啊……♪ 被这么多人盯着做这种羞人的事，为什么反而更兴奋了呢${heart(1)}」`,
      );
    } else {
      await era.printAndWait(
        `「呜……全被看光了……求你们别看了，别再看了……」`,
      );
    }
  } else if (choice === 4) {
    if (era.get(`abl:${target}:21`) >= 3) {
      await era.printAndWait(
        `「唔啊${heart(1)} 再重一点……请更狠地责罚我吧！」`,
      );
    } else {
      await era.printAndWait(
        `「痛……别打了！求您停下……呜！」`,
      );
    }
  } else if (choice === 5) {
    if (
      era.get(`talent:${target}:88`) === 1 ||
      era.get(`talent:${target}:76`) === 1
    ) {
      await era.printAndWait(
        `「哈啊……请多淋一些在我身上吧${heart(1)} 对，就往${sc()}脸上浇……唔，咳，好烫……」`,
      );
    } else {
      await era.printAndWait(`「对不起……我错了，真的对不起……」`);
    }
  } else if (choice === 6) {
    await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「为什么${sc()}非得做这种事不可……」`);
  } else if (choice === 7) {
    await era.printAndWait(`「您……实在太狠心了……」`);
  } else if (choice === 8) {
    await era.printAndWait(
      `「受不了了……魔王大人，下面空得发疼！求求您，现在就侵犯${sc()}吧！」`,
    );
  } else if (choice === 9) {
    await era.printAndWait(`「……♪」`);
  }
}

// 注册进分发族（TRYCALLFORM GOHOUBI_REQUEST/AFTER_KOUJO_K0、OSIOKI_KOUJO_K0 的等价物）
gohoubi_request_koujo_family.register(0, gohoubi_request_koujo_k0);
gohoubi_after_koujo_family.register(0, gohoubi_after_koujo_k0);
osioski_koujo_family.register(0, osioski_koujo_k0);
/**
 * benki_koujo_k0：肉便器配信口上（FLAG:62 分档 0-10 × FLAG:63/素质）。
 *
 * 常识改写四支（FLAG:62 = 3/4/5/6）的首句由三行拼成一行输出：
 * 前三处前缀是「和…」、第四处是「给予」，
 * 对象名经 BENKI_PLAYER_NAME、
 * 收尾再换行。ere 一次 era.printAndWait 输出整行，名字按
 * ${benki_player_name()} 插进 CALL 的位置（#599；真身 ere/system/train/benki.js，
 * K12 同款延迟 require）。
 *
 * @returns {Promise<number>} 0（RETURN 0）
 */
async function benki_koujo_k0() {
  /* eslint-disable no-irregular-whitespace -- 台词含全角空格（BENKI 段，多行模板内无法逐行 disable） */
  const target = era_flag.target;
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  // benki_player_name()：对象名真身，延迟
  // require 是 K12/K3 同款（防顶层漏装遮蔽），名字表只有一份
  const benki_player_name = () =>
    require('#/system/train/benki').benki_player_name();

  if (era.get('flag:62') === 0) {
    if (era.get('flag:63') === 1) {
      await era.printAndWait(
        `「向大家献上『施舍』本来就是${sc()}的『本职』，${sc()}会好好努力的！」`,
      );
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(
        `「舒服吗？别着急，${sc()}会把爱平等地施舍给每一个人的♪」`,
      );
    } else if (era.get(`talent:${target}:85`)) {
      await era.printAndWait(`「没关系，我会施舍大家的……把这份爱分给所有人……」`);
    } else if (era.get(`abl:${target}:16`) >= 5) {
      await era.printAndWait(`「来吧，让我来施舍你们……」`);
    } else {
      await era.printAndWait(`「不要……连这些家伙，也要我施舍吗？」`);
    }
  } else if (era.get('flag:62') === 1) {
    if (era.get('flag:63') === 1) {
      await era.printAndWait(
        `「没错，${sc()}最喜欢女孩子了。一想到马上要开始『施舍』，腰就不由自主地扭起来了……♪」`,
      );
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「不论男女，都让${sc()}把爱施舍给你们吧♪」`);
    } else if (era.get(`talent:${target}:85`)) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「没关系的，${sc()}也是女人，这也是爱啊。」`);
    } else if (era.get(`abl:${target}:16`) >= 5) {
      await era.printAndWait(`「女孩子也一样，让我来施舍你吧……」`);
    } else {
      await era.printAndWait(`「不要……和素不相识的女人做这种事……」`);
    }
  } else if (era.get('flag:62') === 2) {
    if (era.get('flag:63') === 1) {
      await era.printAndWait(
        `「${sc()}本就是比家畜还低贱的母兽，做这种『施舍』才是肉便器的本分吧……很奇怪吗？」`,
      );
    } else if (era.get(`talent:${target}:136`)) {
      await era.printAndWait(`「哈啊……野兽的肉棒♪ 不，这也是爱的施舍呢……♪」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「哪怕是畜生，也要平等地施舍给它们爱……♪」`);
    } else if (era.get(`talent:${target}:85`)) {
      await era.printAndWait(`「即使是这些动物，也要把爱施舍给它们……♪」`);
    } else if (era.get(`abl:${target}:16`) >= 5) {
      await era.printAndWait(`「这也是……慈悲的施舍……」`);
    } else {
      await era.printAndWait(`「住手……别让它靠近我！」`);
    }
  } else if (era.get('flag:62') === 3) {
    if (era.get('flag:63') === 1) {
      // 「和」、对象名与收尾同属一行输出。名字按 #599 接上：
      // ${benki_player_name()} 插在名字调用的位置（拼接基准）
      await era.printAndWait(
        `「今天要和${benki_player_name()}一起，前后两个洞同时交合哦♪」`,
      );
      await era.printAndWait(
        `「这份『施舍』是${sc()}成为肉便器后的新『职责』，是能亲身体会爱的美妙奉仕呢♪」`,
      );
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「哈啊……前面和后面一起被填满，哪边都好舒服……♪」`);
    } else if (era.get(`talent:${target}:85`)) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……两边一起进来……呼吸不过来了……」`);
    } else if (era.get(`abl:${target}:16`) >= 5) {
      await era.printAndWait(`「两边都空着……请让我同时施舍你们吧……」`);
    } else {
      await era.printAndWait(`「住手！不要同时进来！」`);
    }
  } else if (era.get('flag:62') === 4) {
    if (era.get('flag:63') === 1) {
      // 「和」、对象名与收尾三行同属一行输出；名字按 #599 接上
      await era.printAndWait(
        `「要和${benki_player_name()}做到小穴水声不断，潮吹不止哦♪」`,
      );
      await era.printAndWait(
        `「这份『施舍』是${sc()}成为肉便器后的新『职责』，是能亲身体会爱的美妙奉仕呢♪」`,
      );
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「嗯啊……小穴里又热又麻，好舒服……♪」`);
    } else if (era.get(`talent:${target}:85`)) {
      await era.printAndWait(`「唔……我忍得住……只要能替您分忧……」`);
    } else if (era.get(`abl:${target}:16`) >= 5) {
      await era.printAndWait(`「请用我的前面吧……让我好好施舍你……」`);
    } else {
      await era.printAndWait(`「不要……快从我身体里出去！」`);
    }
  } else if (era.get('flag:62') === 5) {
    if (era.get('flag:63') === 1) {
      // 「和」、对象名与收尾三行同属一行输出；名字按 #599 接上
      await era.printAndWait(
        `「要和${benki_player_name()}用后庭交合，做到湿滑松软为止哦♪」`,
      );
      await era.printAndWait(
        `「这份『施舍』是${sc()}成为肉便器后的新『职责』，是能亲身体会爱的美妙奉仕呢♪」`,
      );
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「哈啊……后庭被撑得好舒服……再深一点……♪」`);
    } else if (era.get(`talent:${target}:85`)) {
      await era.printAndWait(`「唔……后面好涨……但我不会躲的……」`);
    } else if (era.get(`abl:${target}:16`) >= 5) {
      await era.printAndWait(`「后面也已经放松好了……请收下这份施舍吧……」`);
    } else {
      await era.printAndWait(`「不行！那里不能进去！」`);
    }
  } else if (era.get('flag:62') === 6) {
    if (era.get('flag:63') === 1) {
      // 「给予」、对象名与收尾三行同属一行输出；名字按 #599 接上
      await era.printAndWait(
        `「请收下献给${benki_player_name()}先生大肉棒的『施舍』哦♪」`,
      );
      await era.printAndWait(
        `「这份『施舍』是${sc()}成为肉便器后的新『职责』，是能亲身体会爱的美妙奉仕呢♪」`,
      );
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「嗯……嘴里好想要热乎乎的精液……快射进来吧♪」`);
    } else if (era.get(`talent:${target}:85`)) {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「唔……咳……我会全部咽下去的……」`);
    } else if (era.get(`abl:${target}:16`) >= 5) {
      await era.printAndWait(`「请用我的嘴吧……我会一滴不剩地服侍干净的……」`);
    } else {
      await era.printAndWait(`「咳……拿出去，别往嘴里塞！」`);
    }
  } else if (era.get('flag:62') === 7) {
    if (era.get('flag:63') === 1) {
      await era.printAndWait(`「感谢大家收看♪」`);
      await era.printAndWait(
        `「被改造成肉便器的${sc()}，现在是连野兽的肉棒都能感受到爱意的下贱女人哦♪」`,
      );
      await era.printAndWait(`「留影水晶已经传遍各地了，${sc()}这辈子算是彻底完蛋了呢♪」`);
    } else if (era.get(`talent:${target}:136`)) {
      await era.printAndWait(
        `「大家都在看吗？这是迷上兽交的堕落女人演出的交配剧哦……♪」`,
      );
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「大家都在看吗？这是向动物们施舍爱的画面哦……♪」`);
    } else if (era.get(`talent:${target}:85`)) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「大家都在看吗……这也是对生灵施舍的爱……♪」`);
    } else if (era.get(`abl:${target}:16`) >= 5) {
      await era.printAndWait(`「不要……这段影像，会被拿到什么地方去放映呢……」`);
    } else {
      await era.printAndWait(`「住手！别再拍了！」`);
    }
  } else if (era.get('flag:62') === 9) {
    if (era.get('flag:63') === 1) {
      await era.printAndWait(`「感谢大家收看♪」`);
      await era.printAndWait(
        `「被改造成肉便器的${sc()}，现在最喜欢光着身子跑到野外给人看啦♪」`,
      );
      await era.printAndWait(`「留影水晶已经传遍各地了，${sc()}这辈子算是彻底完蛋了呢♪」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(
        `「大家好，${sc()}现在正一丝不挂地站在野外呢……♪」`,
      );
    } else if (era.get(`talent:${target}:85`)) {
      await era.printAndWait(
        `${maybe_opener('profile', target, 0.15)}「大家好……${sc()}奉主人的命令，光着身子来到野外了♪」`,
      );
    } else if (era.get(`abl:${target}:16`) >= 5) {
      await era.printAndWait(`「大家好……呜，${sc()}……」`);
    } else {
      await era.printAndWait(`「住手！快把水晶移开！」`);
    }
  } else if (era.get('flag:62') === 10) {
    if (era.get('flag:63') === 1) {
      await era.printAndWait(`「感谢大家收看哦♪」`);
      await era.printAndWait(
        `「${sc()}现在正在试着当一只肉便器！毕竟『只要被命令就会发情』嘛，实在没办法呢♪」`,
      );
      await era.printAndWait(
        `「待会儿请把小便淋满${sc()}全身吧。因为是『自己心甘情愿喜欢的』，现在比刚才还要兴奋呢！」`,
      );
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(
        `「大家好，${sc()}现在正遵照主人的吩咐，乖乖当一只便器呢♪」`,
      );
    } else {
      await era.printAndWait(`「呜……被这样羞辱，我以后还怎么见人啊……」`);
    }
  }

  return 0;
}
/* eslint-enable no-irregular-whitespace */

/**
 * dungeon_victory_k0：战斗胜利口上（素质分档 + 体力比判定）。
 *
 * @returns {Promise<number>} 0（RETURN 0）
 */
async function dungeon_victory_k0(_cid, rand) {
  /* eslint-disable no-irregular-whitespace -- 台词含全角空格（VICTORY 段，多行模板内无法逐行 disable） */
  const target = era_flag.target;
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));

  await era.printAndWait(`「唯有爱能拯救这个世界！」`);

  if (
    era.get(`talent:${target}:21`) === 1 ||
    era.get(`talent:${target}:22`) === 1
  ) {
    await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……结束了。」`);

    return 0;
  } else if (
    era.get(`talent:${target}:11`) === 1 ||
    era.get(`talent:${target}:12`) === 1 ||
    era.get(`talent:${target}:15`) === 1 ||
    era.get(`talent:${target}:30`) === 1 ||
    era.get(`talent:${target}:34`) === 1
  ) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「我绝不会输给不懂得爱的家伙！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「为了还这片土地一片安宁……」`);
    } else {
      await era.printAndWait(`「我是不会倒下的！」`);
    }
  } else if (
    era.get(`talent:${target}:10`) === 1 ||
    era.get(`talent:${target}:26`) === 1
  ) {
    await era.printAndWait(`「嘴上这么说着……可我还是好怕……」`);

    return 0;
  } else {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「只要还愿意相信爱……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「一定会迎来和平的……」`);
    } else {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「没事了……已经没事了。」`);
    }
  }

  if (
    ((era.get(`base:${target}:0`) * 100) / (era.get(`maxbase:${target}:0`) || 0)) < 50 ||
    ((era.get(`base:${target}:1`) * 100) / (era.get(`maxbase:${target}:1`) || 0)) < 50
  ) {
    await era.printAndWait(`（光凭爱意，果然还是赢不了吗……）`);
  } else {
    await era.printAndWait(`「看吧，这就是爱的力量！」`);
  }

  return 0;
}

/**
 * dungeon_attack_k0：战斗攻击口上（CFLAG:1 分档 + 素质/随机）。
 *
 * @returns {Promise<number>} 0（RETURN 0）
 */
async function dungeon_attack_k0(_cid, rand) {
  /* eslint-disable no-irregular-whitespace -- 台词含全角空格（ATTACK 段，多行模板内无法逐行 disable） */
  const target = era_flag.target;
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));

  if (era.get(`cflag:${target}:1`) === 2) {
    if (
      era.get(`talent:${target}:21`) === 1 ||
      era.get(`talent:${target}:22`) === 1
    ) {
      await era.printAndWait(`「……」`);

      return 0;
    } else if (
      era.get(`talent:${target}:11`) === 1 ||
      era.get(`talent:${target}:12`) === 1 ||
      era.get(`talent:${target}:15`) === 1 ||
      era.get(`talent:${target}:30`) === 1 ||
      era.get(`talent:${target}:34`) === 1
    ) {
      if (era.get(`talent:${target}:275`)) {
        await era.printAndWait(`「就让爱之烈焰将你烧尽吧！」`);
      } else if (rand_n(3) === 0) {
        await era.printAndWait(`「接下这份爱意吧！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「不懂爱的家伙，快住手！」`);
      } else {
        await era.printAndWait(`「倒下吧！」`);
      }
    } else if (
      era.get(`talent:${target}:10`) === 1 ||
      era.get(`talent:${target}:26`) === 1
    ) {
      if (era.get(`talent:${target}:140`)) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「呜……妈妈，救救我……」`);
      } else if (era.get(`talent:${target}:141`)) {
        await era.printAndWait(`「呜……爸爸，救救我……」`);
      } else {
        await era.printAndWait(`「别过来……快倒下吧！」`);
      }

      return 0;
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「你的心里还缺少爱呢。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「对不起……！」`);
      } else {
        await era.printAndWait(`「抱歉，只能请你倒下了！」`);
      }
    }
  } else {
    if (
      era.get(`talent:${target}:21`) === 1 ||
      era.get(`talent:${target}:22`) === 1
    ) {
      await era.printAndWait(`「……这是命令。」`);

      return 0;
    } else if (
      era.get(`talent:${target}:11`) === 1 ||
      era.get(`talent:${target}:12`) === 1 ||
      era.get(`talent:${target}:15`) === 1 ||
      era.get(`talent:${target}:30`) === 1 ||
      era.get(`talent:${target}:34`) === 1
    ) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「你也来体会一下魔王大人的爱吧！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「真可怜，你还不知道真正的爱是什么滋味吧。」`);
      } else {
        await era.printAndWait(`「让我来帮你清醒一下吧。」`);
      }
    } else if (
      era.get(`talent:${target}:10`) === 1 ||
      era.get(`talent:${target}:26`) === 1
    ) {
      await era.printAndWait(`「为什么……就是不明白这份爱呢……」`);

      return 0;
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「你也该尝尝这份美妙的爱了。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「什么才是真正的美妙，让我好好教教你吧。」`);
      } else {
        await era.printAndWait(`「让我来告诉你什么是爱吧……真正的爱。」`);
      }
    }
  }

  return 0;
}
/* eslint-enable no-irregular-whitespace */

/**
 * gobi_koujo_k0：语尾口上（ARG:0 分档 0-5）。
 *
 * #570 起返回语尾文字、不打印（PRINT 不换行，由调用方拼进同一行）；
 * rand 形参对齐族实参 [arg0, rand]（默认支三选一可注入）。
 *
 * @param {number} arg_0 情绪档位
 * @param {(n: number) => number} [rand] RAND:N 随机源（缺省均匀随机）
 * @returns {string} 语尾文字
 */
function gobi_koujo_k0(arg_0, rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));

  if (arg_0 === 1) {
    return `♪`;
  } else if (arg_0 === 2) {
    return `！`;
  } else if (arg_0 === 3) {
    return `……`;
  } else if (arg_0 === 4) {
    return `……`;
  } else if (arg_0 === 5) {
    return `……呜。`;
  } else {
    if (rand_n(3) === 0) {
      return `。`;
    } else if (rand_n(2) === 0) {
      return `哦。`;
    } else {
      return `呢。`;
    }
  }
}

/**
 * enterenemy_koujo_k0：迷宫来袭口上（素质分档 + 家人检索）。
 *
 * @returns {Promise<number>} 0（RETURN 0）
 */
async function enterenemy_koujo_k0() {
  const target = era_flag.target;
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%

  if (
    era.get(`talent:${target}:21`) === 1 ||
    era.get(`talent:${target}:22`) === 1
  ) {
    await era.printAndWait(`「……我是不会输的。」`);
  } else if (
    era.get(`talent:${target}:11`) === 1 ||
    era.get(`talent:${target}:12`) === 1 ||
    era.get(`talent:${target}:15`) === 1 ||
    era.get(`talent:${target}:30`) === 1 ||
    era.get(`talent:${target}:34`) === 1
  ) {
    await era.printAndWait(`「${sc()}一定会用爱打倒魔王！」`);
  } else if (
    era.get(`talent:${target}:10`) === 1 ||
    era.get(`talent:${target}:26`) === 1
  ) {
    await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「凭${sc()}的这份爱，真的能打倒魔王吗……」`);
  } else {
    await era.printAndWait(`「${sc()}会以爱之名，还世界一份和平！」`);
  }

  // CFLAG:604 = 家族所属编号；CFLAG:605 个位 = 本人相对家人的关系。
  if (
    (era.get(`cflag:${target}:604`) || 0) > 0 &&
    (era.get(`cflag:${target}:605`) || 0) > 0
  ) {
    const relation = (era.get(`cflag:${target}:605`) || 0) % 10;
    const family_id = search_family(target);
    let line;

    switch (relation) {
      case 1:
        line = '「哥哥，撑住……等着我！」';
        break;
      case 2:
        line = '「姐姐，我来救你了！」';
        break;
      case 3:
        line =
          family_id < 0
            ? '「亲爱的弟弟，等着我！」'
            : `「${chara_callname(family_id)}，等着我！」`;
        break;
      case 4:
        line =
          family_id < 0
            ? '「亲爱的妹妹，我来救你了！」'
            : `「${chara_callname(family_id)}，我来救你了！」`;
        break;
      case 5:
        line = '「爸爸，等着我！」';
        break;
      case 6:
        line = '「妈妈，我来救你了！」';
        break;
      case 7:
        line =
          family_id < 0
            ? '「亲爱的儿子，等着我！」'
            : `「${chara_callname(family_id)}，等着我！」`;
        break;
      case 8:
        line =
          family_id < 0
            ? '「亲爱的女儿，我来救你了！」'
            : `「${chara_callname(family_id)}，我来救你了！」`;
        break;
      default:
        line = '「重要的家人，我来救你了！」';
    }
    era.print(line); // PRINTL
  }
  return 0;
}

// 注册进分发族（TRYCALLFORM BENKI/VICTORY/ATTACK/GOBI/ENTERENEMY_KOUJO_K0 的等价物）
benki_koujo_family.register(0, benki_koujo_k0);
dungeon_victory_family.register(0, dungeon_victory_k0);
dungeon_attack_family.register(0, dungeon_attack_k0);
gobi_koujo_family.register(0, gobi_koujo_k0);
enterenemy_koujo_family.register(0, enterenemy_koujo_k0);
/**
 * ntr_koujo_k0：NTR 事件口上（P 分档 1-7/20，CFLAG:650-657 记录）。
 *
 * @returns {Promise<number>} 0（RETURN 0）
 */
async function ntr_koujo_k0(p) {
  const target = era_flag.target;
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%

  // D 类加厚（ntr / colosseum / benki）：同处变体池的随机源，原句固定在池内第 1 支
  const rand_n = (n) => Math.floor(Math.random() * n);
  if (era.get(`cflag:${target}:650`) === 0) {
    // CFLAG:650  = 1（变量语义：CFLAG 族，650）
    era.set(`cflag:${target}:650`, 1);
  }

  if (p === 1) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「住手……别再继续了……唔！对不起，魔王大人……」`,
        );
      } else {
        await era.printAndWait(`「不，不要……求你停下来……别再顶进来了！」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「唔……不管怎样，求你放过我吧！」`,
        );
      } else {
        await era.printAndWait(`「救救我……谁来救救我……」`);
      }
    }
    // CFLAG:651  = 1（变量语义：CFLAG 族，651）
    era.set(`cflag:${target}:651`, 1);
  } else if (p === 2) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「唔！后庭被撑得太开了……再这样搅下去，真的要坏掉了……♪」`,
        );
      } else {
        await era.printAndWait(`「哈啊……后面顶得太深了……腰都软了……」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「不，不行……那里受不了的……求你停手！」`,
        );
      } else {
        await era.printAndWait(`「不要……别碰那里……好痛，呜……」`);
      }
    }
    // CFLAG:652  = 1（变量语义：CFLAG 族，652）
    era.set(`cflag:${target}:652`, 1);
  } else if (p === 3) {
    if (era.get(`talent:${target}:136`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「哈啊……${sc()}就是连被狗侵犯都会舒服得发抖的母狗……别停！」`,
        );
      } else {
        await era.printAndWait(`「唔……狗的东西抵得好深……${sc()}快受不了了……」`);
      }
    } else if (
      era.get(`talent:${target}:76`) ||
      era.get(`talent:${target}:85`)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「求您了……救救我……魔王大人……」`,
        );
      } else {
        await era.printAndWait(`「魔王大人……救救${sc()}吧……求求您……」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「大家别看……求你们别盯着我看……不要！」`,
        );
      } else {
        await era.printAndWait(`「不要……被这么多人围着看……快住手！」`);
      }
    }
    // CFLAG:653  = 1（变量语义：CFLAG 族，653）
    era.set(`cflag:${target}:653`, 1);
  } else if (p === 4) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「哈啊！好舒服${heart(1)} 再用力一点，狠狠贯穿我吧${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「还要……再多给我一些，${sc()}已经离不开了……」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「唔……太深了……${sc()}已经……脑子一片空白了……♪」`,
        );
      } else {
        await era.printAndWait(`「啊……撞到最里面了……停不下来……」`);
      }
    }
    // CFLAG:654  = 1（变量语义：CFLAG 族，654）
    era.set(`cflag:${target}:654`, 1);
  } else if (p === 5) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「哈啊……请更用力地侵犯我吧，请净化被魔王玷污过的${sc()}吧${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「请大家把${sc()}里里外外都洗净吧……唔……♪」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「请大家责罚屈服于魔王军的背叛者${sc()}吧……对，前面和后面都别放过……♪」`,
        );
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「${sc()}是背叛者……所以，随你们怎么用都可以……」`);
      }
    }
    // CFLAG:655  = 1（变量语义：CFLAG 族，655）
    era.set(`cflag:${target}:655`, 1);
  } else if (p === 6) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「唔……好的，请下一位。${sc()}的小穴只要10G，后面全部免费，请尽情发泄吧${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「下一位请上前……${sc()}的嘴也是免费的，请随便用吧……♪」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「再多玷污一些吧……把${sc()}这具肮脏的身子彻底弄脏……♪」`,
        );
      } else {
        await era.printAndWait(`「请再多把${sc()}弄脏一点吧……唔……」`);
      }
    }
    // CFLAG:656  = 1（变量语义：CFLAG 族，656）
    era.set(`cflag:${target}:656`, 1);
  } else if (p === 7) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「唔……狂王大人的东西真美味，好想就这样一直服侍下去${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「狂王大人的味道真浓……${sc()}还想一直含着呢……♪」`);
      }
    } else {
      await era.printAndWait(
        `「是……${sc()}是狂王大人专用的肉便器，请让我更加尽心地服侍您吧♪」`,
      );
    }
    // CFLAG:657  = 1（变量语义：CFLAG 族，657）
    era.set(`cflag:${target}:657`, 1);
  } else if (p === 20) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (era.get(`cflag:${target}:102`) === 1) {
        await era.printAndWait(
          `「呜……魔王大人和${sc()}的孩子……对不起，真的对不起！」`,
        );
      } else {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「呜……对不起，对不起……${sc()}可爱的孩子……」`,
          );
        } else {
          await era.printAndWait(`「${sc()}的孩子……求你们别……」`);
        }
      }
    } else {
      await era.printAndWait(
        `「哈啊……是，${sc()}的子宫是狂王大人专用的孕袋……」`,
      );
    }
  }
  return 0;
}

/**
 * exucution_koujo_k0：处刑口上（事件类型 4-7 分档）。
 *
 * @returns {Promise<number>} 0（RETURN 0）
 */
async function exucution_koujo_k0(event_type) {
  // 处刑四档（4 肉便器 / 5 士兵化 / 6 示众 / 7 消忆释放）各补两层：
  //   A 同处多变体——原句固定第 1 支，其余按本文件自有的 rand_n 级联随机挑；
  //   B 按关系追加——爱慕(talent:85) / 淫乱(talent:76) / 屈服刻印Lv3 / 兜底。
  // 原句一字未动，分档顺序与阈值保持原样。
  const target = era_flag.target;
  const sc = () => self_call(target);
  const rand_n = (n) => Math.floor(Math.random() * n);
  const mark2 = era.get(`mark:${target}:2`) || 0;

  if (event_type === 4) {
    // A：肉便器刑
    if (rand_n(4) === 0) {
      await era.printAndWait(
        `「不要！求您饶了我吧，别把我送去那里！」`,
      );
    } else if (rand_n(3) === 0) {
      await era.printAndWait(
        `「不要……那种地方太可怕了……主人，救救${sc()}……」`,
      );
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「呜……${sc()}要被关进那种地方了吗……」`);
    } else {
      await era.printAndWait(`「我不想去……可如果是主人的命令……」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(
        `「主人，${sc()}会乖乖撑下去的……所以，请偶尔来看看${sc()}好吗？」`,
      );
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(
        `「哈啊……被魔物们日夜不停地使用……光是想想，身子就已经发烫了。」`,
      );
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……反正已经逃不掉了，那就乖乖听话吧。」`);
    } else {
      await era.printAndWait(`「呜……${sc()}明明什么坏事都没做过啊……」`);
    }
  } else if (event_type === 5) {
    // A：士兵化（意识抹除）
    if (rand_n(4) === 0) {
      await era.printAndWait(`「唔……意识……越来越远了……」`);
    } else if (rand_n(3) === 0) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「${sc()}……要变成别的东西了吗……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(
        `「好困……脑海里的记忆，正一样接一样地散掉……」`,
      );
    } else {
      await era.printAndWait(`「主人……${sc()}的声音，您还听得见吗……」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(
        `「这样也好……${sc()}的脑海里，以后就只剩下主人一个人了。」`,
      );
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(
        `「命令……请对${sc()}下命令吧，无论什么我都会照做的。」`,
      );
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……服从……是的，${sc()}会服从的。」`);
    } else {
      await era.printAndWait(`「不要……别把${sc()}的记忆夺走啊！」`);
    }
  } else if (event_type === 6) {
    // A：示众
    if (rand_n(4) === 0) {
      await era.printAndWait(`「被拉出来示众了呢……」`);
    } else if (rand_n(3) === 0) {
      await era.printAndWait(`「所有人都在看着${sc()}这副模样……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「好丢人……可我已经连遮都遮不住了。」`);
    } else {
      await era.printAndWait(`「看吧……看个够吧，反正${sc()}已经……」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「主人也在看着吗？那就让${sc()}笑着被大家看吧。」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「被这么多人盯着，身子反而热起来了……真奇怪啊。」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……看吧，${sc()}不会躲的。」`);
    } else {
      await era.printAndWait(`「呜……别看，求你们别看${sc()}了……」`);
    }
  } else if (event_type === 7) {
    // A：消去记忆后释放
    if (rand_n(4) === 0) {
      await era.printAndWait(
        `「求您饶了我吧……${sc()}不想变成魔物们的玩物啊……」`,
      );
    } else if (rand_n(3) === 0) {
      await era.printAndWait(`「全都忘掉？连主人的脸也要忘掉吗？」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「那样的话，${sc()}就什么都不剩了啊……」`);
    } else {
      await era.printAndWait(`「呜……请把${sc()}的心，哪怕留下一星半点也好……」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(
        `${maybe_opener('profile', target, 0.15)}「就算脑子忘了，${sc()}的身体也一定还记得主人的。」`,
      );
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(
        `「忘了也好……那样一来，还能再被主人重新抱一次吧？」`,
      );
    } else if (mark2 >= 3) {
      await era.printAndWait(`「……忘掉吧，反正${sc()}已经……」`);
    } else {
      await era.printAndWait(
        `「不要……唯独关于主人的记忆，求您别从${sc()}心里拿走……」`,
      );
    }
  }
}

/**
 * museum_koujo_k0：雕像馆口上（事件类型 0-9 分档）。
 *
 * @returns {Promise<number>} 0（RETURN 0）
 */
async function museum_koujo_k0(event_type) {
  const target = era_flag.target;
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  // 本函数原先直接引用了未绑定的 %SAVESTR:PLAYER%（event_type 5 支运行到这里会
  // ReferenceError），本次补上这条局部量；台词本身未改。
  const player_name = chara_callname(era_flag.player); // %SAVESTR:PLAYER%
  // 本族 id 0 收到的是 event_type（不是随机源）；变体池随机源照抄本文件
  // self_kojo_k0:925 的兜底写法。
  const rand_n = (n) => Math.floor(Math.random() * n);

  if (event_type === 0) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「住手……求你别这样！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「不要……双脚已经动不了了……${player_name}……」`);
    } else {
      await era.printAndWait(`「被大家这样围观着……${sc()}的脸，现在还留着神情吗……」`);
    }
  } else if (event_type === 1) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「竟然要……这样死去吗……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「还活着就被剖开的话……${sc()}会一辈子记住这股痛的……」`);
    } else {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「挂在墙上以后……${player_name}还会来跟${sc()}说说话吧……」`);
    }
  } else if (event_type === 2) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「好暖和……只是，已经动弹不得了……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「蜡油浇下来了……一开始好烫，转眼就什么都感觉不到了……」`);
    } else {
      await era.printAndWait(`「神情彻底定住了……${sc()}刚才，有没有在笑呢……」`);
    }
  } else if (event_type === 3) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「${sc()}不想……变成这副模样……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「被人摆成这种姿势……${sc()}从没这样站过……」`);
    } else {
      await era.printAndWait(`「布展的人说这样好看，可${sc()}的脸已经僵得做不出表情了……」`);
    }
  } else if (event_type === 4) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「救命……脚尖已经僵住了，动不……了……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「不要……${sc()}明明还活着，还在这里啊……」`);
    } else {
      await era.printAndWait(`「${player_name}的声音，${sc()}其实还听得见……」`);
    }
  } else if (event_type === 5) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「隔着这层膜，连${player_name}的掌心都感觉不到了呢……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「外面的景象看得清清楚楚，可什么声音都传不进来……」`);
    } else {
      await era.printAndWait(`「${player_name}……${sc()}的手心，您还能感觉到吗……」`);
    }
  } else if (event_type === 6) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「关节全被换成了球形……${sc()}这样，还能算人吗……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「关节……正一颗接一颗地被拆换掉……」`);
    } else {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「任人摆弄成各种姿势，${sc()}连拒绝都做不到……」`);
    }
  } else if (event_type === 7) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「金属做的身躯好冷……连眼泪都流不出来……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「好冷……眼眶干涩得连哭都做不到了……」`);
    } else {
      await era.printAndWait(`「${player_name}，${sc()}的脸颊大概还是暖的吧……」`);
    }
  } else if (event_type === 8) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「这一刻，时间就永远停在${sc()}身上了……一直看着大家……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「只能一直看着来来往往的人……${sc()}现在也就剩这件事能做了……」`);
    } else {
      await era.printAndWait(`「${player_name}路过的时候，${sc()}就当您在跟${sc()}打招呼了……」`);
    }
  } else if (event_type === 9) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「求你们别把${sc()}画下来……这副表情，我不想被留存下来……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「画师叮嘱${sc()}别动，可${sc()}的脸早就僵得动不了了……」`);
    } else {
      await era.printAndWait(`「挂得这么高，${player_name}一抬头就能看见${sc()}了吧……」`);
    }
  }
}

/**
 * banishment_koujo_k0：追放处刑口上（事件类型 0-4 分档）。
 *
 * @returns {Promise<number>} 0（RETURN 0）
 */
async function banishment_koujo_k0(event_type) {
  const target = era_flag.target;
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const player_name = chara_callname(era_flag.player); // %SAVESTR:PLAYER%
  const rand_n = (n) => Math.floor(Math.random() * n);

  // 【D 批】流放口上：76 淫乱 / 85 爱慕 / 兜底 三档，各档内 2-3 支变体，
  // 原句固定在兜底支的第一支。K0 的分发器给的是 event_no 而不是 rand，
  // 故这里自带一个随机源（与其它函数的 `rand ?? Math.random` 同源写法）。

  if (event_type === 0) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「力量没了，可${sc()}的身子还在啊……还能继续服侍您吧${heart(1)}」`);
      } else {
        await era.printAndWait(`「${sc()}的身体里空荡荡的……那就请您把这里重新填满吧……」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「没了力量，${sc()}就帮不上您的忙了……对不起，真的对不起……」`);
      } else {
        await era.printAndWait(`「哪怕变成没用的废人，也请把${sc()}留在身边好吗……求您了……」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「就算失去力量，${sc()}也还有能做的事！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「力量被抽走的时候一点也不痛……正因如此，心里才更难受啊……」`);
      } else {
        await era.printAndWait(`「${sc()}的手一直在发抖……现在连一只水杯都端不稳了……」`);
      }
    }
    await era.printAndWait(`力量自指尖抽离的那一刻，${target_name}双膝一软，却咬牙硬撑着没有跪倒。`);
  } else if (event_type === 1) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「城外有您在的地方吗？那${sc()}就朝那边走哦${heart(1)}」`);
      } else {
        await era.printAndWait(`「被赶出去也好……那样${sc()}就能被您一个人捡回去了吧。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「这座城里有您在……${sc()}不想走，真的不想离开您啊……」`);
      } else {
        await era.printAndWait(`「出了城以后，${sc()}每天夜里都会想着您的……一定会。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「被逐出这座城后，${sc()}该往哪儿去才好呢……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「城门在身后合上的声音，震得耳膜发疼……」`);
      } else {
        await era.printAndWait(`「行囊只给了${sc()}这么一个小布包……连身换洗衣服都装不下。」`);
      }
    }
    await era.printAndWait(`城门在${target_name}身后沉沉合拢，她没有回头，只在原地静静站了许久。`);
  } else if (event_type === 2) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「${player_name}，${sc()}会永远记住您的味道的……」`);
      } else {
        await era.printAndWait(`「请多保重。要是哪天想起${sc()}了，就来街上找我吧。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「${player_name}……您也要按时吃饭，好好休息，知道吗……」`);
      } else {
        await era.printAndWait(`「明明不想道别的，可若连这句都不说，心里只会更难过……」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「请多保重……${player_name}也要好好活下去。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「临走前，能最后握一下手吗……就一下。」`);
      } else {
        await era.printAndWait(`「眼泪怎么止不住……对不起，明明是${sc()}自己想笑着告别的……」`);
      }
    }
    await era.printAndWait(`${target_name}话到一半便垂下眼帘，将后半句轻轻咽了回去。`);
  } else if (event_type === 3) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「虽说是一个人上路，可${sc()}的身子里还留着您的余温呢。」`);
      } else {
        await era.printAndWait(`「路上只要想起您，就不算孤身一人了吧。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「一个人根本迈不动步子……${sc()}已经不知道该往哪边走了……」`);
      } else {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「要是您肯送${sc()}一程……该有多好……」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「一个人走的话，这条路显得好长啊……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「晨雾这么浓，连前面的路都看不清了……」`);
      } else {
        await era.printAndWait(`「每走几步就忍不住回头张望……这样走得太慢了吧。」`);
      }
    }
    await era.printAndWait(`长路一直蜿蜒进浓雾深处，${target_name}的背影越走越远，渐渐缩成一个小点。`);
  } else if (event_type === 4) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「就算您忘了也没关系，${sc()}的身体会一辈子记住您的${heart(1)}」`);
      } else {
        await era.printAndWait(`「只要您偶尔还能想起我，${sc()}就撑得下去……」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「求您别忘了${sc()}……这是${sc()}最后一次任性了。」`);
      } else {
        await era.printAndWait(`「就算将来您身边有了别人，也请替${sc()}留一小块地方……」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「……请不要忘了${sc()}……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「至少……请把我的名字记住吧。」`);
      } else {
        await era.printAndWait(`「求您别忘掉我……可先开口提这件事的，偏偏是${sc()}自己呢。」`);
      }
    }
    await era.printAndWait(`话音未落，她便转身迈步离开，仿佛再多停半刻就会反悔。`);
  }
}

/**
 * public_exucution_koujo_k0：公开处刑口上（事件类型 0-2 分档）。
 *
 * @returns {Promise<number>} 0（RETURN 0）
 */
async function public_exucution_koujo_k0(event_type) {
  const target = era_flag.target;
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%

  if (event_type === 0) {
    await era.printAndWait(
      `「不要……为什么要这样对待${sc()}……放开我，救命啊！」`,
    );
  } else if (event_type === 1) {
    await era.printAndWait(`「绞刑……${sc()}要像罪人一样，被吊死在这里吗……」`);
  } else if (event_type === 2) {
    await era.printAndWait(`「请等一下！为什么要对${sc()}行这种刑……」`);
  }
}

/**
 * grotesque_koujo_k0：猎奇处刑口上（事件类型 0-6 分档）。
 *
 * @returns {Promise<number>} 0（RETURN 0）
 */
async function grotesque_koujo_k0(event_type) {
  if (event_type === 0) {
    await era.printAndWait('');
  } else if (event_type === 1) {
    await era.printAndWait('');
  } else if (event_type === 2) {
    await era.printAndWait('');
  } else if (event_type === 3) {
    await era.printAndWait('');
  } else if (event_type === 4) {
    await era.printAndWait('');
  } else if (event_type === 5) {
    await era.printAndWait('');
  } else if (event_type === 6) {
    await era.printAndWait('');
  }
}

/**
 * colosseum_kojo_0：死斗场口上（SELECTCOM 55/56/31/5/21/27/51 分派）。
 *
 * @returns {Promise<number>} 0（RETURN 0）
 */
async function colosseum_kojo_0() {
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const assi = era_flag.assi; // NO:ASSI（助手角色 ID）
  const assi_name = assi >= 0 ? chara_callname(assi) : ''; // %SAVESTR:ASSI%
  const master_name = chara_name(0); // %NAME:MASTER%

  if (era_flag.selectcom == 55 || era_flag.selectcom == 200) {
    if (era.get(`base:${target}:1`) <= 0) {
      await era.printAndWait(
        `${target_name}虽然勉强站着，双腿却早已没了力气。`,
      );
    } else {
      await era.printAndWait(
        `迎着斗技场滚烫的喧嚣与眼前的对手，${target_name}止不住地轻颤起来。`,
      );
    }
    return 0;
  }

  if (era_flag.selectcom == 56 || (era_flag.selectcom >= 201 && era_flag.selectcom <= 207)) {
    if (era.get(`base:${target}:1`) <= 0) {
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        await era.printAndWait(`「${assi_name}小姐……求你，放过我吧……」`);
        await era.printAndWait(`${target_name}松手丢下武器，低声乞求饶恕。`);
      } else {
        await era.printAndWait(`「不行了……我真的再也打不下去了……」`);
        await era.printAndWait(`${target_name}松手丢下武器，低声乞求饶恕。`);
      }
    } else {
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        await era.printAndWait(
          `「怎么会这样……竟然要和${assi_name}小姐拔刀相向……」`,
        );
        await era.printAndWait(
          `望着奉${master_name}之命全副武装的${assi_name}，${target_name}不由得畏缩了半步。`,
        );
      } else {
        await era.printAndWait(`「不要……我不想和那些怪物厮杀……」`);
        await era.printAndWait(
          `${target_name}早已失了勇者的气概，面对厮杀怕得浑身发抖。`,
        );
      }
    }
    return 0;
  }

  if (era_flag.selectcom === 31) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(`「唔……咳，嗯……」`);
      // 同一行输出：助手名 + 两个互斥的 SIF 分档 +
      // PRINTFORMW 收行。条件是纯读，提到语句外当取值（#624）
      const assi_has_cock =
        era.get(`talent:${assi}:121`) === 1 ||
        era.get(`talent:${assi}:122`) === 1;
      const assi_with_band = !assi_has_cock && era.get('item:4') === 1; // ITEM:PBAND（#552：内建非角色变量 = 4 号假阳具）
      await era.printAndWait(
        `${assi_name}居高临下地俯视着` +
          (assi_has_cock
            ? '含吮肉棒的'
            : assi_with_band
              ? '含吮假阳具的'
              : '') +
          `${target_name}，嘴角扬起愉悦的弧度。`,
      );
    } else {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「哈啊……唔，咳……」`);
      await era.printAndWait(
        `${target_name}强忍着令人作呕的腥臭，机械地舔舐吞咽着那根污秽的肉棒。`,
      );
    }
    return 0;
  }

  if (era_flag.selectcom === 5) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(`「请住手……${assi_name}小姐……唔！」`);
      await era.printAndWait(`${target_name}无力挣扎，任由对方在胸口肆意揉弄。`);
    } else {
      await era.printAndWait(`「唔……好痛，轻一点！」`);
      await era.printAndWait(`胸口被粗暴地抓揉挤压，${target_name}痛得闷哼出声。`);
    }
    return 0;
  }

  if (era_flag.selectcom === 21) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(
        `「唔！不要……求你停下，放过我吧！」`,
      );
      // 与上一段同型的一整行（#624）
      const assi_has_cock =
        era.get(`talent:${assi}:121`) === 1 ||
        era.get(`talent:${assi}:122`) === 1;
      const assi_with_band = !assi_has_cock && era.get('item:4') === 1; // ITEM:PBAND（#552：内建非角色变量 = 4 号假阳具）
      await era.printAndWait(
        `${assi_name}听着她破碎的悲鸣，` +
          (assi_has_cock ? '用肉棒' : assi_with_band ? '用假阳具' : '') +
          `毫不留情地反复贯穿蹂躏着${target_name}的秘处。`,
      );
    } else if (era.get('tflag:400') === 206) {
      await era.printAndWait(`「咳……呼……喘不过气了……」`);
      await era.printAndWait(
        `可怜的${target_name}在巨魔沉重的压迫下几近窒息，只能发出沙哑破碎的呛咳，任由对方粗暴侵犯。`,
      );
    } else {
      await era.printAndWait(`「不……不要这样……唔啊！」`);
      await era.printAndWait(`${target_name}被怪物死死按在沙地上肆意侵犯。`);
    }
    return 0;
  }

  if (era_flag.selectcom === 27) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(
        `「唔！后面不行……求你停手，饶了我吧！」`,
      );
      // 与上一段同型的一整行（#624）
      const assi_has_cock =
        era.get(`talent:${assi}:121`) === 1 ||
        era.get(`talent:${assi}:122`) === 1;
      const assi_with_band = !assi_has_cock && era.get('item:4') === 1; // ITEM:PBAND（#552：内建非角色变量 = 4 号假阳具）
      await era.printAndWait(
        `${assi_name}听着她破碎的悲鸣，` +
          (assi_has_cock ? '用肉棒' : assi_with_band ? '用假阳具' : '') +
          `毫不留情地反复贯穿蹂躏着${target_name}的后庭。`,
      );
    } else if (era.get('tflag:400') === 206) {
      await era.printAndWait(`「咳……呼……要被顶坏了……」`);
      await era.printAndWait(
        `可怜的${target_name}在巨魔沉重的压迫下几近窒息，只能发出沙哑破碎的呛咳，后庭被粗暴撑开侵犯。`,
      );
    } else {
      await era.printAndWait(`「不要……那里会坏掉的……唔啊！」`);
      await era.printAndWait(`${target_name}被怪物按在地上粗暴地侵犯着后庭。`);
    }
    return 0;
  }

  if (era_flag.selectcom === 51) {
    await era.printAndWait(`「唔……这是媚药吗……浑身突然烧起来了！」`);
    return 0;
  }
  return 0;
}

// 注册进分发族（TRYCALLFORM NTR/处刑系/COLOSSEUM_KOUJO_K0 的等价物）
ntr_koujo_family.register(0, adapt_legacy_ntr_koujo(ntr_koujo_k0));
exucution_koujo_family.register(0, exucution_koujo_k0);
museum_koujo_family.register(0, museum_koujo_k0);
banishment_koujo_family.register(0, banishment_koujo_k0);
public_exucution_koujo_family.register(0, public_exucution_koujo_k0);
grotesque_koujo_family.register(0, grotesque_koujo_k0);
colosseum_kojo_family.register(0, colosseum_kojo_0);

/**
 * dog_kojo_0：兽奸专用口上（SELECTCOM 0/1/5/6/9/
 * 21/27/30/31/34/37/43/56 分派，CFLAG:301-357 兽奸状态机 + RAND 随机分支）。
 *
 * 经 COM 头部检查 TEQUIP:89 岔出；与 COM 状态机同编号但兽奸场景。
 *
 * @returns {Promise<number>} 0（RETURN 0）
 */
async function dog_kojo_0(rand) {
  /* eslint-disable no-irregular-whitespace -- 台词含全角空格（DOG 段，多行模板内无法逐行 disable） */
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const player_name = chara_callname(era_flag.player); // %SAVESTR:PLAYER%
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%

  if (era_flag.selectcom === 0) {
    if ((era.get(`cflag:${target}:301`) || 0) === 0) {
      if (era.get(`mark:${target}:2`) >= 2) {
        await era.printAndWait(`「嗯……我知道了。」`);
      } else {
        await era.printAndWait(`「住手！你让它靠近过来，究竟想干什么？」`);
      }
      // CFLAG:301  = 1（变量语义：CFLAG 族，301）
      era.set(`cflag:${target}:301`, 1);
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        ((era.get(`cflag:${target}:301`) || 0) <= 6 || era.get('flag:7') === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「狗狗大人……哈啊，那个地方，再多舔一会儿……」`,
          );
          await era.printAndWait(
            `被野狗舔得浑身发软，${target_name}两腿间渗出湿热的爱液，下意识微微夹紧又磨蹭着双腿。`,
          );
          await era.printAndWait(
            `「啊……${sc()}已经受不了了……光是被${dog_ref(target, 'tender')}的舌头扫过，就已经湿得不成样子了。」`,
          );
          await era.printAndWait(
            `${target_name}彻底沉溺在野狗的舔舐里，脸上早已寻不到昔日圣女的半分端庄。`,
          );
          await era.printAndWait(`「嗯……再近一点也没关系……继续吧……」`);
          await era.printAndWait(
            `为了讨要更多宠爱，${target_name}赤裸着身子主动蹭向野狗粗糙的皮毛。`,
          );
          await era.printAndWait(`「哈……就是那里，别停下来……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `见野狗缓缓凑近，${target_name}主动贴了上去，挺起胸口将乳尖送到野狗嘴边。`,
          );
          await era.printAndWait(
            `「啊哈……狗狗大人，再多含弄一下${sc()}的胸口吧……」`,
          );
          await era.printAndWait(
            `贪恋着野狗带来的快意，${target_name}喉间的喘息越发软糯甜腻。`,
          );
          await era.printAndWait(
            `「啊……好熟练……被这样舔弄着，${sc()}已经快站不住了……」`,
          );
          await era.printAndWait(
            `${target_name}双臂环住野狗的脖颈轻轻摩擦，呼吸愈发紊乱急促。`,
          );
          await era.printAndWait(
            `「请按你喜欢的方式……再多抚弄${sc()}一些吧。」`,
          );
        } else {
          await era.printAndWait(
            `野狗在${target_name}赤裸的躯体上来回舔吮，湿亮的水渍顺着肌肤一道道滑落。`,
          );
          await era.printAndWait(`「唔……这么突然……这${dog_ref(target, 'tender')}可真是爱撒娇呢。」`);
          await era.printAndWait(
            `顺从地接纳着这番亲昵，${target_name}缓缓分开双腿，引导野狗往下探去。`,
          );
          await era.printAndWait(
            `「这里也请好好享用……哈啊，${dog_ref(target, 'tender')}的舌头真的好舒服……」`,
          );
          await era.printAndWait(
            `粗糙湿热的舌面轻车熟路地游走全身，${target_name}的娇吟声渐渐高了起来。`,
          );
        }
        // CFLAG:301  = 7（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 7);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        ((era.get(`cflag:${target}:301`) || 0) <= 5 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「啊哈，小家伙，还真会讨人欢心呢……」`);
        // CFLAG:301  = 6（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 6);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        ((era.get(`cflag:${target}:301`) || 0) <= 4 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「比起让它来……${sc()}更想要主人的手呢。」`);
        // CFLAG:301  = 5（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 5);
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        ((era.get(`cflag:${target}:301`) || 0) <= 3 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「……请便吧。」`);
        // CFLAG:301  = 4（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 4);
      } else if (
        era.get(`mark:${target}:2`) === 2 &&
        ((era.get(`cflag:${target}:301`) || 0) <= 2 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「唔……别舔那里……」`);
        // CFLAG:301  = 3（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 3);
      } else if (
        ((era.get(`mark:${target}:2`) || 0) <= 1) &&
        ((era.get(`cflag:${target}:301`) || 0) <= 1 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「住手！快把它拉走！」`);
        // CFLAG:301  = 2（变量语义：CFLAG 族，301）
        era.set(`cflag:${target}:301`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 1) {
    if ((era.get(`cflag:${target}:302`) || 0) === 0) {
      if (era.get(`talent:${target}:0`) === 1) {
        await era.printAndWait(`「怎么会……竟然让畜生碰这种地方……快住手！」`);
      } else {
        await era.printAndWait(`「不要让它舔那里……求你了，停下来！」`);
      }
      // CFLAG:302  = 1（变量语义：CFLAG 族，302）
      era.set(`cflag:${target}:302`, 1);
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        ((era.get(`cflag:${target}:302`) || 0) <= 5 || era.get('flag:7') === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「味道还不错吧？啊哈……那里好舒服……」`);
          await era.printAndWait(
            `${target_name}仰起头轻轻合上眼，任由野狗舔弄着花穴，神情彻底陶醉。`,
          );
          await era.printAndWait(`「啊……舌头伸得好深……好有感觉……」`);
          await era.printAndWait(
            `${target_name}伸手按住野狗的脑袋，顺着那条湿热长舌的进出轻轻晃起腰来。`,
          );
          await era.printAndWait(
            `「再重一点也没关系……啊，要……要去了……」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「唔……${dog_ref(target, 'tender')}的舌头，在里面搅动着……哈啊……」`);
          await era.printAndWait(
            `${target_name}主动张开双腿，花穴与阴蒂在野狗灵巧的舔弄下迅速泛起阵阵快感。`,
          );
          await era.printAndWait(
            `「虽然还是有点难为情……可是……真的太舒服了……」`,
          );
          await era.printAndWait(
            `不知是出于羞耻还是情动，${target_name}双颊涨得通红，昔日的圣女就这样彻底折服于兽爱之中。`,
          );
          await era.printAndWait(
            `「再深一点也没关系……嗯啊……就是那里！」`,
          );
          await era.printAndWait(
            `${target_name}的喘息愈发柔媚，受到鼓舞的野狗越发卖力地将舌头往深处探去。`,
          );
        } else {
          await era.printAndWait(
            `${target_name}轻按着野狗的头往下压，温顺地邀请它品尝自己的花穴。`,
          );
          await era.printAndWait(`「想尝尝看吗？来吧，我的狗狗大人♪」`);
          await era.printAndWait(
            `野狗听话地凑上前舔舐起来，${target_name}的私处很快被一层泛光的唾液浸得湿透。`,
          );
          await era.printAndWait(
            `「好舒服……${dog_ref(target, 'tender')}的舌头……请再多疼爱一下${sc()}吧……」`,
          );
          await era.printAndWait(
            `通人性的野狗用犬牙轻轻衔住阴蒂，${target_name}浑身猛地一颤，像过了电似的抖了起来。`,
          );
          await era.printAndWait(
            `「啊！用牙齿轻咬什么的……不行了……已经快撑不住了！」`,
          );
        }
        // CFLAG:302  = 6（变量语义：CFLAG 族，302）
        era.set(`cflag:${target}:302`, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        ((era.get(`cflag:${target}:302`) || 0) <= 4 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「啊哈，好痒呢……真是个心急的小家伙。」`);
        await era.printAndWait(`${target_name}似乎还不太习惯这种粗粝的舔舐，身子微微缩了缩。`);
        // CFLAG:302  = 5（变量语义：CFLAG 族，302）
        era.set(`cflag:${target}:302`, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        ((era.get(`cflag:${target}:302`) || 0) <= 3 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「不行……好痒……还是让主人来吧……」`);
        // CFLAG:302  = 4（变量语义：CFLAG 族，302）
        era.set(`cflag:${target}:302`, 4);
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        ((era.get(`cflag:${target}:302`) || 0) <= 2 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「唔……别这样……」`);
        // CFLAG:302  = 3（变量语义：CFLAG 族，302）
        era.set(`cflag:${target}:302`, 3);
      } else if (
        (era.get(`cflag:${target}:302`) || 0) <= 1 ||
        era.get('flag:7') === 2
      ) {
        await era.printAndWait(`「住手！不要让它碰那里……停下来！」`);
        // CFLAG:302  = 2（变量语义：CFLAG 族，302）
        era.set(`cflag:${target}:302`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 5) {
    if ((era.get(`cflag:${target}:306`) || 0) === 0) {
      if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「……主人，一定要让它来吗？」`);
      } else {
        await era.printAndWait(`「唔……把它的爪子挪开……」`);
      }
      // CFLAG:TARGET:306  = 1（变量语义：CFLAG 族，TARGET:306）
      era.set(`cflag:${target}:306`, 1);
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        ((era.get(`cflag:${target}:306`) || 0) <= 5 || era.get('flag:7') === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「啊哈……摸起来很软吧？唔……♪」`);
          await era.printAndWait(
            `${target_name}的胸口被野狗用前爪与舌头轮番拨弄，乳尖传来连绵的酥麻，令她止不住地轻喘。`,
          );
          await era.printAndWait(
            `「真爱撒娇呢……再踩重一点也不要紧哦……」`,
          );
          await era.printAndWait(
            `${target_name}陶醉地闭上双眼，胸脯微微挺起，柔顺地迎合着野狗的动作。`,
          );
        } else {
          await era.printAndWait(
            `「粗糙的舌头舔得好舒服……不过爪子要收好，别把指甲伸出来哦……嗯啊♪」`,
          );
          await era.printAndWait(
            `${target_name}将野狗搂在怀里，任由它对着挺立的乳尖又蹭又舔。`,
          );
          await era.printAndWait(`「没关系，再大胆地舔吧……啊……♪」`);
          await era.printAndWait(
            `被野狗这样爱抚着胸口，${target_name}露出迷醉的神色，喉间溢出一声声轻软的呻吟。`,
          );
        }
        // CFLAG:306  = 6（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        ((era.get(`cflag:${target}:306`) || 0) <= 4 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「啊哈，记得把爪子收好哦……♪」`);
        // CFLAG:306  = 5（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        ((era.get(`cflag:${target}:306`) || 0) <= 3 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「唔……别这么用力……」`);
        // CFLAG:306  = 4（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 4);
      } else if (
        era.get(`abl:${target}:1`) >= 3 &&
        ((era.get(`cflag:${target}:306`) || 0) <= 2 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「呜……连胸口都要被狗这样对待吗……」`);
        // CFLAG:306  = 3（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 3);
      } else if (
        (era.get(`cflag:${target}:306`) || 0) <= 1 ||
        era.get('flag:7') === 2
      ) {
        await era.printAndWait(`「不要……快让它下去！」`);
        // CFLAG:306  = 2（变量语义：CFLAG 族，306）
        era.set(`cflag:${target}:306`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 6) {
    if ((era.get(`cflag:${target}:307`) || 0) === 0 && era.get('tflag:13')) {
      if (era.get(`talent:${target}:136`) === 1) {
        await era.printAndWait(
          `野狗将前爪搭在${target_name}肩头半立起来，热情地舔舐着${target_name}的脸颊。`,
        );
        await era.printAndWait(`「嗯？是想要什么吗……啊，难道说……」`);
        await era.printAndWait(
          `轻按住躁动不安的野狗，${target_name}似是明白了它的意思，双颊顿时染上一层红晕。`,
        );
        await era.printAndWait(
          `「好吧……如果是狗狗大人的话，${sc()}很愿意。」`,
        );
        await era.printAndWait(
          `下定决心的${target_name}伸手搂住${dog_ref(target, 'tender')}的脖颈，微微偏过头，羞怯地探出舌尖去轻触${dog_ref(target, 'tender')}的舌头。`,
        );
        await era.printAndWait(
          `「嗯……这是${target_name}的初吻……献给心爱的狗狗大人♪」`,
        );
        await era.printAndWait(
          `得到回应的野狗顿时贪心起来，炽热的舌头卷住${target_name}的小舌来回纠缠。`,
        );
        await era.printAndWait(`「哈……嗯……好舒服……${sc()}的嘴唇，味道怎么样？」`);
        await era.printAndWait(
          `${target_name}生涩地回应着，轻轻吸吮交缠的舌头，连同彼此的唾液一并咽下。`,
        );
        await era.printAndWait(
          `「能把${sc()}的初吻献给狗狗大人，真的觉得很幸福呢……」`,
        );
        await era.printAndWait(
          `仿佛正与恋人相拥，${target_name}眼波湿润，神情温柔地与野狗唇舌相缠。`,
        );
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「初吻居然给了小家伙……真让人哭笑不得呢。」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「明明一直想把初吻留给魔王大人的……」`);
      } else {
        await era.printAndWait(`「放开！把初吻交给一只狗……这简直是噩梦！」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      era.set(`cflag:${target}:307`, 1);
      return 0;
    } else if ((era.get(`cflag:${target}:307`) || 0) === 0) {
      if (era.get(`talent:${target}:136`) === 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「嗯？狗狗大人……唔……」`);
        await era.printAndWait(
          `毫无防备地被野狗扑倒，${target_name}就这样被它直接夺去了唇舌。`,
        );
        await era.printAndWait(
          `「嗯……原来是想接吻呀……好吧，${sc()}的唇本来就是属于狗狗大人的。」`,
        );
        await era.printAndWait(
          `没有丝毫抗拒，${target_name}紧搂住野狗的身躯，热情地迎合上去。`,
        );
        await era.printAndWait(`「哈……嗯……好舒服……${sc()}的嘴唇，味道怎么样？」`);
        await era.printAndWait(
          `${target_name}熟练地回应着，轻轻吸吮交缠的舌头，连同彼此的唾液一并咽下。`,
        );
        await era.printAndWait(`「唔……狗狗大人，再吻得热烈一些好吗……」`);
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「来吧，小家伙……啾。」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「……要和狗接吻吗……」`);
      } else {
        await era.printAndWait(`「住手！和狗接吻什么的，简直是噩梦！」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      era.set(`cflag:${target}:307`, 1);
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        ((era.get(`cflag:${target}:307`) || 0) <= 5 || era.get('flag:7') === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.print(
            `「${sc()}啊，最喜欢接吻了……只要是和狗狗大人一起……唔……」`,
          );
          await era.printAndWait(
            `搂住压在身上的野狗，${target_name}热情地与它唇舌交缠。`,
          );
          await era.printAndWait(
            `「唔……舌头再伸进来一点……哈啊，光是被它这样吻着，就快受不了了……」`,
          );
          await era.printAndWait(
            `${target_name}含住${dog_ref(target, 'tender')}的舌头，像是侍奉一般细致地吸吮着。`,
          );
          await era.printAndWait(
            `「嗯……舒服吗？${dog_ref(target, 'tender')}的舌头……好让人安心……」`,
          );
        } else if (rand_n(2) === 0) {
          await era.print(
            `${target_name}轻抚着野狗的皮毛，主动偏过头向它献上了自己的双唇。`,
          );
          await era.printAndWait(
            `「来接吻吧，狗狗大人……唔……${sc()}已经离不开你了。」`,
          );
          await era.printAndWait(
            `小舌与野狗粗糙的舌头紧密纠缠，${target_name}咽下混合的唾液，低声诉说着自己的爱恋。`,
          );
          await era.printAndWait(
            `「唔……吻我吧……好喜欢，我的狗狗大人，最喜欢你了！」`,
          );
        } else {
          await era.print(`「唔……舌头伸进来了……狗狗大人，真性急呢。」`);
          await era.printAndWait(
            `被野狗粗暴地扑倒在地，${target_name}反而温柔地笑着张开唇，任由湿热的舌头长驱直入。`,
          );
          await era.print(
            `在${player_name}的注视下，得到纵容的野狗更加肆无忌惮，粗糙的舌头贪婪地扫过她口腔里的每一寸角落。`,
          );
          await era.printAndWait(
            `「嗯……好舒服……原来你这么喜欢接吻呀，多少次都可以哦……」`,
          );
          await era.print(`${target_name}双颊滚烫，彻底沉醉在这场与野兽的深吻之中。`);
          await era.printAndWait(`「${sc()}……哈啊，是只属于狗狗大人的小母狗呢……」`);
          await era.print(`在野狗的深吻下，${target_name}脸上浮现出毫无保留的幸福神情。`);
        }
        // CFLAG:307  = 6（变量语义：CFLAG 族，307）
        era.set(`cflag:${target}:307`, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        ((era.get(`cflag:${target}:307`) || 0) <= 4 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「乖孩子……啾。」`);
        // CFLAG:307  = 5（变量语义：CFLAG 族，307）
        era.set(`cflag:${target}:307`, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        ((era.get(`cflag:${target}:307`) || 0) <= 3 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「……又是和狗吗……」`);
        // CFLAG:307  = 4（变量语义：CFLAG 族，307）
        era.set(`cflag:${target}:307`, 4);
      } else if (
        era.get(`abl:${target}:10`) >= 2 &&
        ((era.get(`cflag:${target}:307`) || 0) <= 2 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「唔……好难受……」`);
        // CFLAG:307  = 3（变量语义：CFLAG 族，307）
        era.set(`cflag:${target}:307`, 3);
      } else if (
        (era.get(`cflag:${target}:307`) || 0) <= 1 ||
        era.get('flag:7') === 2
      ) {
        await era.printAndWait(`「够了！和狗接吻什么的，快停下来！」`);
        // CFLAG:307  = 2（变量语义：CFLAG 族，307）
        era.set(`cflag:${target}:307`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 9) {
    if ((era.get(`cflag:${target}:310`) || 0) === 0) {
      if (era.get(`talent:${target}:136`) === 1) {
        await era.printAndWait(`「狗狗大人……怎么在舔${sc()}那种不干净的地方……嗯啊……」`);
        await era.printAndWait(
          `后穴忽然被舔弄，${target_name}有些不安地红了脸，下意识挣了挣。`,
        );
        await era.printAndWait(
          `「不行……再这样舔下去的话，${sc()}会控制不住的……」`,
        );
        await era.printAndWait(
          `挣脱不开野狗的执着，${target_name}索性松开力气，任由自己沉入这股异样的快意里。`,
        );
        await era.printAndWait(
          `「脑子都一片空白了……舔那种地方，怎么会这么……呀！」`,
        );
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呀！好痒啊……」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「唔……别舔那里……」`);
      } else {
        await era.printAndWait(`「不要……别让它舔那种地方！」`);
      }
      // CFLAG:TARGET:310  = 1（变量语义：CFLAG 族，TARGET:310）
      era.set(`cflag:${target}:310`, 1);
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        ((era.get(`cflag:${target}:310`) || 0) <= 5 || era.get('flag:7') === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「狗狗大人……后面被舔得好舒服……嗯啊……」`);
          await era.printAndWait(
            `${target_name}轻晃着腰迎合野狗的舔舐，敏感的肠肉紧紧裹住了探入的舌尖。`,
          );
          await era.printAndWait(`「再重一点……更粗暴地欺负后面吧……啊……」`);
          await era.printAndWait(
            `「不行了……${sc()}快撑不住了……要去了！」`,
          );
        } else if (rand_n(2) === 0) {
          await era.print(`「被舔着那种地方……哈啊，竟然这么舒服……♪」`);
          await era.printAndWait(
            `彻底陷落在肉体的欢愉中，${target_name}仰起脖颈，发出一阵阵柔媚的娇喘。`,
          );
          await era.print(
            `「再往深处一点……哈啊，请继续用舌头玩弄${sc()}吧……」`,
          );
          await era.print(
            `${target_name}难耐地扭动腰肢，尽情享受着后穴被侵犯的快感。`,
          );
        } else {
          await era.print(`野狗将舌头卷紧，尽可能地往后穴更深处刺入。`);
          await era.printAndWait(
            `「唔啊……已经顶到这么深了吗……狗狗大人……哈啊♪」`,
          );
          await era.print(
            `早已习惯了后庭的欢愉，${target_name}熟练地调整姿势配合着野狗的动作。`,
          );
          await era.printAndWait(
            `「要去了……连后面的穴，也要被狗狗大人彻底驯服了……呀！」`,
          );
        }
        // CFLAG:310  = 6（变量语义：CFLAG 族，310）
        era.set(`cflag:${target}:310`, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        ((era.get(`cflag:${target}:310`) || 0) <= 4 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「呀！那里好痒呀……」`);
        // CFLAG:310  = 5（变量语义：CFLAG 族，310）
        era.set(`cflag:${target}:310`, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        ((era.get(`cflag:${target}:310`) || 0) <= 3 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「唔……好难为情……」`);
        // CFLAG:310  = 4（变量语义：CFLAG 族，310）
        era.set(`cflag:${target}:310`, 4);
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        ((era.get(`cflag:${target}:310`) || 0) <= 2 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「求求了……至少别让它舔那种地方……」`);
        // CFLAG:310  = 3（变量语义：CFLAG 族，310）
        era.set(`cflag:${target}:310`, 3);
      } else if (
        (era.get(`cflag:${target}:310`) || 0) <= 1 ||
        era.get('flag:7') === 2
      ) {
        await era.printAndWait(`「住手！快把它拉走，太恶心了！」`);
        // CFLAG:310  = 2（变量语义：CFLAG 族，310）
        era.set(`cflag:${target}:310`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 21) {
    if ((era.get(`cflag:${target}:322`) || 0) === 0) {
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(
            `「好开心……${sc()}的处子之身，终于要交给狗狗大人了。」`,
          );
          await era.printAndWait(
            `${target_name}俯身趴在地上，亲手拨开湿润的花唇，温顺地向野狗献上自己。`,
          );
          await era.printAndWait(
            `受本能驱使的野狗喘着粗气扑上${target_name}的后背，通红的兽茎一口气贯穿至最深处。`,
          );
          await era.printAndWait(`「呀！好痛……好大，顶到最里面了……啊！」`);
          await era.printAndWait(
            `根本没给${target_name}适应的余地，野狗便迫不及待地剧烈抽插起来。`,
          );
          await era.printAndWait(
            `「没关系……哈啊，狗狗大人，请尽情享用${sc()}吧……」`,
          );
          await era.printAndWait(
            `胀硬的兽茎粗暴地摩擦着稚嫩的甬道，${target_name}的痛呼里渐渐掺进了细碎的喘息。`,
          );
          await era.printAndWait(
            `「啊……动得好快……开始变得舒服起来了……哈啊♪」`,
          );
          await era.printAndWait(
            `${target_name}生涩地迎合着野狗的撞击，花穴本能地收缩绞紧，带出阵阵湿黏的水声。`,
          );
          await era.printAndWait(
            `「请射在里面吧……狗狗大人的种子，全部射进子宫里来……啊！」`,
          );
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「第一次给了小家伙吗……嗯，其实也不错呢。」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「明明一直想把第一次留给魔王大人的……」`);
        } else {
          await era.printAndWait(`「住手！不要让它进来……痛！放开我！」`);
        }
      } else {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(
            `「好开心……${sc()}终于又能和狗狗大人结合了。」`,
          );
          await era.printAndWait(
            `${target_name}俯身趴在地上，亲手拨开湿润的花唇，温顺地向野狗献上自己。`,
          );
          await era.printAndWait(
            `受本能驱使的野狗喘着粗气扑上${target_name}的后背，通红的兽茎一口气贯穿至最深处。`,
          );
          await era.printAndWait(
            `「呀！好粗大……比人类的还要炽热……顶得好深！」`,
          );
          await era.printAndWait(
            `根本没给${target_name}喘息的余地，野狗便迫不及待地剧烈抽插起来。`,
          );
          await era.printAndWait(
            `胀硬的兽茎激烈摩擦着花壁，${target_name}的惊呼很快化作缠绵的呻吟。`,
          );
          await era.printAndWait(`「啊……撞得好快……真的好舒服……哈啊……」`);
          await era.printAndWait(
            `${target_name}尽力配合着野狗的冲刺，花穴本能地收缩绞紧，带出阵阵湿黏的水声。`,
          );
          await era.printAndWait(
            `「请射在里面吧……狗狗大人的种子，全部射进子宫里来……啊！」`,
          );
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「要和小家伙一起吗……来吧，我准备好了。」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「要是魔王大人亲自来，一定会更舒服的……」`);
        } else {
          await era.printAndWait(`「不要！快把它拉开……住手啊！」`);
        }
      }
      // CFLAG:322  = 1（变量语义：CFLAG 族，322）
      era.set(`cflag:${target}:322`, 1);
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        ((era.get(`cflag:${target}:322`) || 0) <= 6 || era.get('flag:7') === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「已经忍到极限了……狗狗大人，快来把${sc()}彻底占满吧♪」`,
          );
          await era.printAndWait(
            `${target_name}高高翘起臀部等待进入，裸露的花穴早已湿得一塌糊涂。`,
          );
          await era.printAndWait(
            `受到邀请的野狗低吼一声，胀大的兽茎直抵最深处，毫不留情地猛烈抽送起来。`,
          );
          await era.printAndWait(
            `「啊……被贯穿着……${sc()}正在被野狗狠狠侵犯着……」`,
          );
          await era.printAndWait(
            `戒律与罪孽早已抛诸脑后，此刻的${target_name}只剩下被兽交填满的欢愉。`,
          );
          await era.printAndWait(
            `「哈啊……好厉害……都顶到最深处了，就这样射在里面吧……啊！」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「啊……狗狗大人，${sc()}正在和你交配呢……♪」`,
          );
          await era.printAndWait(
            `花穴紧紧绞着粗大的兽茎，${target_name}伏在野狗身下不住喘息呻吟。`,
          );
          await era.printAndWait(
            `「好棒……再深一点……最喜欢被这样填满的感觉了♪」`,
          );
          await era.print(
            `野狗喉间发出低吼，每一次抽插都带出大片爱液，溅起淫靡的水声。`,
          );
          await era.printAndWait(`「嗯……哈啊，就这样射进来……让${sc()}怀上吧♪」`);
        } else {
          await era.printAndWait(`「狗狗大人，请把精液都注进我的花穴里吧♪」`);
          await era.printAndWait(
            `渴望着被雄犬彻底填满，${target_name}主动分开双腿发出邀请。`,
          );
          await era.printAndWait(
            `野狗沉下身子，胀硬的兽茎顺滑地整根没入${target_name}的花穴。`,
          );
          await era.printAndWait(
            `「啊……好烫！${dog_ref(target, 'tender')}的东西，真是太棒了！」`,
          );
          await era.printAndWait(
            `${target_name}熟练地摆动腰肢迎合着每一次冲撞，呻吟声越发高亢。`,
          );
          await era.print(
            `「交配吧……狗狗大人，再多一点，把${sc()}的子宫也全部填满吧♪」`,
          );
        }
        // CFLAG:322  = 7（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 7);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        ((era.get(`cflag:${target}:322`) || 0) <= 5 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「和小家伙做吗……也好，反正都很舒服。」`);
        // CFLAG:322  = 6（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 6);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        ((era.get(`cflag:${target}:322`) || 0) <= 4 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「不能让魔王大人亲自来吗……？」`);
        // CFLAG:322  = 5（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 5);
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        ((era.get(`cflag:${target}:322`) || 0) <= 3 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「唔……怎么会……连被它这样撞着，身体都在发烫……」`);
        // CFLAG:322  = 4（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 4);
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        ((era.get(`cflag:${target}:322`) || 0) <= 2 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「呜……快点结束吧……」`);
        // CFLAG:322  = 3（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 3);
      } else if (
        (era.get(`cflag:${target}:322`) || 0) <= 1 ||
        era.get('flag:7') === 2
      ) {
        await era.printAndWait(`「不要！滚开……绝不能做这种事！」`);

        // CFLAG:322  = 2（变量语义：CFLAG 族，322）
        era.set(`cflag:${target}:322`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 27) {
    if ((era.get(`cflag:${target}:328`) || 0) === 0) {
      if (era.get(`talent:${target}:136`) === 1) {
        await era.printAndWait(`「诶？连后面的地方也要吗……？」`);
        await era.printAndWait(
          `察觉到野狗灼热的兽茎抵住了后穴，${target_name}顿时紧张起来，下意识扭身躲避。`,
        );
        await era.printAndWait(`「狗狗大人，那里太脏了，会弄脏你的……唔！」`);
        await era.printAndWait(
          `丝毫不顾身下人的抗拒，野狗从背后猛地贯入${target_name}的后穴，随即急促抽插起来。`,
        );
        await era.printAndWait(
          `「啊！进来了……${dog_ref(target, 'tender')}的东西，在肠子里搅得好深！」`,
        );
        await era.printAndWait(
          `伴着${target_name}压抑不住的痛呼与喘息，野狗越发凶猛地撞击起来。`,
        );
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「后穴被撑得好满，真舒服呢……小家伙♪」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「明明由魔王大人来会更温柔些……」`);
      } else {
        await era.printAndWait(`「痛！那是后面的地方……快拔出去！」`);
      }
      // CFLAG:TARGET:328  = 1（变量语义：CFLAG 族，TARGET:328）
      era.set(`cflag:${target}:328`, 1);
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        ((era.get(`cflag:${target}:328`) || 0) <= 6 || era.get('flag:7') === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「狗狗大人就这么喜欢后面吗？啊……已经顶进来了……哈啊。」`,
          );
          await era.printAndWait(
            `${target_name}高高抬起臀部，方便野狗的兽茎顺滑滑入后穴，发出一声满足的长叹。`,
          );
          await era.printAndWait(`「好大，好烫……嗯啊，腰自己就跟着动起来了♪」`);
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「让狗狗大人再重一点欺负后穴吧……${target_name}的屁股就是为了承接它而存在的呢♪」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「狗狗大人♪请尽情使用${sc()}的后穴吧。」`);
          await era.printAndWait(
            `${target_name}伸出双手将后穴轻轻掰开，受到诱惑的野狗迫不及待地挺身刺入。`,
          );
          await era.printAndWait(
            `「再激烈地抽插也没关系……呀！那里好舒服！」`,
          );
          await era.printAndWait(
            `「请射在里面吧……用滚烫的精液把${sc()}的肠道全部染白♪」`,
          );
        } else {
          await era.print(
            `野狗紧紧抱住${target_name}纤细的腰肢，从背后一口气贯穿了后穴。`,
          );
          await era.printAndWait(
            `「哈啊……明明被这样抱着，后穴却被狠狠侵犯着……狗狗大人♪」`,
          );
          await era.printAndWait(
            `${target_name}柔顺地摇摆腰肢迎合抽插，娇吟声愈发甜软高亢。`,
          );
          await era.printAndWait(
            `「嗯……啊……腰完全停不下来，脑子里一片空白了……啊！」`,
          );
        }
        // CFLAG:328  = 7（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 7);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        ((era.get(`cflag:${target}:328`) || 0) <= 5 || era.get('flag:7') === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「和小家伙一起也不错呢……啊，好深……」`);
        } else {
          await era.printAndWait(`「小家伙……温柔一点哦……」`);
        }
        // CFLAG:328  = 6（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 6);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        ((era.get(`cflag:${target}:328`) || 0) <= 4 || era.get('flag:7') === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「明明不是魔王大人……后面怎么会这么有感觉……」`);
        } else {
          await era.printAndWait(`「啊！不行了……后穴被顶得发软，根本使不上力气！」`);
        }
        // CFLAG:328  = 5（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        ((era.get(`cflag:${target}:328`) || 0) <= 3 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「还是更想让魔王大人来抱我……」`);
        // CFLAG:328  = 4（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 4);
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        ((era.get(`cflag:${target}:328`) || 0) <= 2 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「呼……唔……别顶那么深……」`);
        // CFLAG:328  = 3（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 3);
      } else if (
        (era.get(`cflag:${target}:328`) || 0) <= 1 ||
        era.get('flag:7') === 2
      ) {
        await era.printAndWait(`「住手！不要插进后面……好痛！」`);
        // CFLAG:328  = 2（变量语义：CFLAG 族，328）
        era.set(`cflag:${target}:328`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 30) {
    if ((era.get(`cflag:${target}:331`) || 0) === 0) {
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「啊哈，居然这么粗大……」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「这就是……小家伙的那里吗……」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「我知道了……我来帮它弄。」`);
      } else {
        await era.printAndWait(`「别把那种东西凑过来……太恶心了！」`);
      }
      // CFLAG:TARGET:331  = 1（变量语义：CFLAG 族，TARGET:331）
      era.set(`cflag:${target}:331`, 1);
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        ((era.get(`cflag:${target}:331`) || 0) <= 6 || era.get('flag:7') === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「狗狗大人，这样舒服吗？啊哈，已经胀得这么大了……」`,
          );
          await era.printAndWait(
            `${target_name}温柔地用手套弄着野狗的阴茎，赤裸的花穴早已泛起一层湿意。`,
          );
          await era.printAndWait(
            `「胀起来的地方好烫啊……这个不安分的家伙，还在手心里一跳一跳的呢♪」`,
          );
          await era.printAndWait(
            `${target_name}眼底彻底染上情欲的光彩，手上的动作愈发急促熟练。`,
          );
        } else {
          await era.printAndWait(`「好厉害，一直在微微发颤……看起来好美味的样子。」`);
          await era.printAndWait(
            `${target_name}双颊绯红，掌心里清晰传来野狗阴茎滚烫的跳动。`,
          );
          await era.printAndWait(
            `「${sc()}会温柔伺候好的……狗狗大人，请尽情享受吧♪」`,
          );
          await era.printAndWait(
            `毫无保留地奉献着自己，${target_name}越发卖力地替野狗手淫。`,
          );
        }
        // CFLAG:331  = 7（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 7);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        ((era.get(`cflag:${target}:331`) || 0) <= 5 || era.get('flag:7') === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「小家伙，这样握着舒服吗？你看，越来越硬了呢。」`);
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「不用忍着哦，想射在我手里也可以♪」`);
        }
        // CFLAG:331  = 6（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 6);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        ((era.get(`cflag:${target}:331`) || 0) <= 4 || era.get('flag:7') === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「主人在看着呢……乖，很快就能让你舒服起来。」`);
        } else {
          await era.printAndWait(`「这样动着可以吗……只要主人高兴，我会认真侍奉好的。」`);
        }
        // CFLAG:331  = 5（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        ((era.get(`cflag:${target}:331`) || 0) <= 3 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「……这样握着，你觉得舒服吗？」`);
        // CFLAG:331  = 4（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 4);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        ((era.get(`cflag:${target}:331`) || 0) <= 2 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「……我明白了，这就动手。」`);
        // CFLAG:331  = 3（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 3);
      } else if (
        (era.get(`cflag:${target}:331`) || 0) <= 1 ||
        era.get('flag:7') === 2
      ) {
        await era.printAndWait(`「让我用手去碰畜生……你简直不可理喻！」`);
        // CFLAG:331  = 2（变量语义：CFLAG 族，331）
        era.set(`cflag:${target}:331`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 31) {
    if ((era.get(`cflag:${target}:332`) || 0) === 0) {
      if (era.get(`talent:${target}:136`) === 1) {
        await era.printAndWait(
          `「${dog_ref(target, 'tender')}的东西……带着野兽的气味，闻起来好诱人啊♪」`,
        );
        await era.printAndWait(
          `${target_name}把脸凑到野狗下腹前，小心翼翼地轻嗅起来。`,
        );
        await era.printAndWait(`「嗯……${sc()}会用嘴好好侍奉狗狗大人的……」`);
        await era.printAndWait(
          `${target_name}认真地用唇舌包覆上去，温柔地舔弄着野狗的阴茎。`,
        );
        await era.print(`野狗低低吠了一声，顺着${target_name}的动作迅速挺腰抽插起来。`);
        await era.printAndWait(
          `「唔！怎么这么心急……想射在嘴里也没关系的……」`,
        );
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「要我用嘴含住小家伙那里吗？好呀♪」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「……一定要我用嘴伺候它吗，主人？」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「好吧……我来做就是了。」`);
      } else {
        await era.printAndWait(`「住手！让我含那种东西，绝不可能！」`);
      }
      // CFLAG:TARGET:332  = 1（变量语义：CFLAG 族，TARGET:332）
      era.set(`cflag:${target}:332`, 1);
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        ((era.get(`cflag:${target}:332`) || 0) <= 6 || era.get('flag:7') === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「哈啊……好粗大，${dog_ref(target, 'tender')}的东西……」`);
          await era.printAndWait(
            `${target_name}痴迷地吞吐着野狗的阴茎，灵巧的舌尖细细挑逗着顶端。`,
          );
          await era.printAndWait(
            `终究只是只野兽，野狗哪里抵挡得住这般侍奉，兽茎瞬间胀得更加粗硬。`,
          );
          await era.printAndWait(
            `「动得好起劲呢……唔，请直接射进${sc()}嘴里吧……」`,
          );
        } else {
          await era.print(`「狗狗大人♪${sc()}的舌头，侍奉得还舒服吗？」`);
          await era.print(`${target_name}伏身探向野狗下腹，温顺地含住了半勃起的兽茎。`);
          await era.print(`「唔……这股浓烈的兽味，真是越来越让人上瘾了……」`);
          await era.print(
            `野狗耸动腰部在${target_name}口中抽插，${target_name}则熟练地调整呼吸迎合着它的动作。`,
          );
          await era.print(
            `「好像快到极限了呢……来吧，狗狗大人♪全部射出来吧……」`,
          );
        }
        // CFLAG:332  = 7（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 7);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        ((era.get(`cflag:${target}:332`) || 0) <= 5 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「小家伙，舒服吗？来，让我多舔舔……」`);
        await era.printAndWait(`${target_name}眼波流转，带着几分媚态细细舔舐着野狗的阴茎。`);
        // CFLAG:332  = 6（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        ((era.get(`cflag:${target}:332`) || 0) <= 4 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「小家伙真是听话呢……好孩子，别急。」`);
        // CFLAG:332  = 5（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        ((era.get(`cflag:${target}:332`) || 0) <= 3 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「乖，快些结束吧……只要主人喜欢，我会好好舔的。」`);
        // CFLAG:332  = 4（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 4);
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        ((era.get(`cflag:${target}:332`) || 0) <= 2 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「我知道了，我会照做的……」`);
        // CFLAG:332  = 3（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 3);
      } else if (
        (era.get(`cflag:${target}:332`) || 0) <= 1 ||
        era.get('flag:7') === 2
      ) {
        await era.printAndWait(`「唔……拿开！别往我嘴里塞！」`);
        // CFLAG:332  = 2（变量语义：CFLAG 族，332）
        era.set(`cflag:${target}:332`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 34) {
    if ((era.get(`cflag:${target}:335`) || 0) === 0) {
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(
            `「${sc()}一直深信，这具身体是用来侍奉神明的。」`,
          );
          await era.printAndWait(
            `${target_name}轻抚着野狗袒露的肚皮，神情恍惚地低声喃喃。`,
          );
          await era.printAndWait(
            `「可是现在已经不这么想了……比起遥远的神明，${sc()}更想侍奉眼前的狗狗大人。」`,
          );
          await era.printAndWait(
            `${target_name}起身跨骑在野狗身上，握住它勃起的兽茎对准了自己的花穴。`,
          );
          await era.printAndWait(
            `「已经这么精神了呢……狗狗大人，请收下吧，这是${sc()}的处子之身……唔！」`,
          );
          await era.printAndWait(
            `湿润紧致的花穴艰难地吞下粗大的兽茎，鲜红的落红混着爱液缓缓滴落在野狗的皮毛上。`,
          );
          await era.printAndWait(
            `「啊！好痛……又粗又烫，还在里面一跳一跳的……真可爱♪」`,
          );
          await era.printAndWait(
            `${target_name}轻抚着微微顶起的小腹低声喘息，缓缓起伏身子套弄起野狗的阴茎。`,
          );
          await era.printAndWait(
            `「哈啊……腰自己就动起来了……顶得好深，连子宫口都被撞得发麻♪」`,
          );
          await era.printAndWait(
            `熬过最初的撕裂痛楚后，${target_name}开始主动摇摆腰肢，沉醉在交配的欢愉之中。`,
          );
          await era.printAndWait(
            `「啊……就算怀上也没关系哦……就这样把种子射进来吧，呀！」`,
          );
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「第一次竟然是跨在小家伙身上呢……感觉还挺新鲜的。」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「明明一直想把第一次留给主人的……」`);
        } else {
          await era.printAndWait(`「为什么……为什么非要逼我做这种事……」`);
        }
      } else {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(
            `「已经被玷污的身子，还能用来侍奉神明吗……${sc()}曾一遍遍这样问自己。」`,
          );
          await era.printAndWait(
            `${target_name}轻抚着野狗袒露的肚皮，神情恍惚地低声喃喃。`,
          );
          await era.printAndWait(
            `「不过现在都无所谓了……比起遥远的神明，${sc()}更想侍奉眼前的狗狗大人。」`,
          );
          await era.printAndWait(
            `${target_name}起身跨骑在野狗身上，握住它勃起的兽茎对准了自己的花穴。`,
          );
          await era.printAndWait(
            `「已经这么精神了呢……狗狗大人，请收下${sc()}的身子吧……唔！」`,
          );
          await era.printAndWait(
            `湿润的花穴顺滑地吞下兽茎，晶莹的爱液顺着结合处滴落在野狗的皮毛上。`,
          );
          await era.printAndWait(
            `「啊！又粗又烫，还在里面一跳一跳的……真可爱♪」`,
          );
          await era.printAndWait(
            `${target_name}轻抚着微微顶起的小腹低声喘息，缓缓起伏身子套弄起野狗的阴茎。`,
          );
          await era.printAndWait(
            `「哈啊……腰自己就动起来了……顶得好深，连子宫口都被撞得发麻♪」`,
          );
          await era.printAndWait(
            `${target_name}柔顺地摇摆腰肢，彻底沉醉在交配的欢愉之中。`,
          );
          await era.printAndWait(
            `「啊……就算怀上也没关系哦……就这样把种子射进来吧，呀！」`,
          );
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「小家伙，撑得住吗？那我要开始动咯♪」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「小家伙，这样压着你……没事吧？」`);
        } else {
          await era.printAndWait(`「唔……竟然让我自己坐上去……」`);
        }
      }
      // CFLAG:TARGET:335  = 1（变量语义：CFLAG 族，TARGET:335）
      era.set(`cflag:${target}:335`, 1);
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        ((era.get(`cflag:${target}:335`) || 0) <= 6 || era.get('flag:7') === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「${sc()}的花穴，已经是狗狗大人专用的了……这样舒服吗♪」`,
          );
          await era.printAndWait(
            `${target_name}跨骑在野狗身上，一点点将那根粗大的兽茎彻底吞入体内。`,
          );
          await era.printAndWait(`「啊……这种灼热的硬度，真是太棒了……嗯啊！」`);
          await era.printAndWait(
            `${target_name}轻舔嘴唇前后扭动着腰肢，那副放荡姿态早已寻不到半分圣女的影子。`,
          );
          await era.printAndWait(
            `「哈啊……顶到子宫口了……呀！全都进去了！」`,
          );
          await era.printAndWait(
            `随着腰身起伏响起绵密的水声，彻底熟软的花穴严丝合缝地包裹着粗大的兽茎。`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「啊，狗狗大人……${sc()}真是无可救药的母狗呢♪对不起……」`,
          );
          await era.printAndWait(
            `${target_name}骑在野狗身上贪婪地索取快感，飞溅的爱液很快打湿了它腹部的皮毛。`,
          );
          await era.printAndWait(
            `「啊……为什么会这么舒服……狗狗大人的精液，请全部射进${sc()}的子宫里吧♪」`,
          );
          await era.printAndWait(
            `仿佛要将野狗榨干一般，${target_name}格外认真地上下摆动起腰肢。`,
          );
          await era.printAndWait(
            `「哈啊……里面好舒服……最喜欢${dog_ref(target, 'tender')}的东西了！」`,
          );
        } else {
          await era.printAndWait(`「我要把狗狗大人的精液全都榨出来哦♪」`);
          await era.printAndWait(
            `${target_name}跨骑在野狗身上说出这般大胆的宣言，全无昔日圣女的端庄模样。`,
          );
          await era.printAndWait(
            `「只要觉得舒服，随时都可以射进来……让${sc()}怀上小狗吧♪」`,
          );
          await era.printAndWait(
            `她在野狗身上熟练地起伏着身子，湿热的花穴欢畅地吞吐着兽茎。`,
          );
          await era.printAndWait(
            `「哈啊……好深……连子宫口都想要了，狗狗大人，就这样顶进来吧♪」`,
          );
          await era.printAndWait(
            `「嗯啊……就这样射到最深处……来了！呀，好烫！」`,
          );
        }
        // CFLAG:335  = 7（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 7);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        ((era.get(`cflag:${target}:335`) || 0) <= 5 || era.get('flag:7') === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「小家伙，乖乖躺着就好，剩下的交给我吧♪」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「嗯……呼……小家伙顶得真准呢……」`);
        } else {
          await era.printAndWait(`「被小家伙撑得这么满……腰都快停不下来了♪」`);
        }
        // CFLAG:335  = 6（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 6);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        ((era.get(`cflag:${target}:335`) || 0) <= 4 || era.get('flag:7') === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「主人既然吩咐了……小家伙，那我坐上来了哦。」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「唔……哈啊……要是身下是主人该多好……」`);
        } else {
          await era.printAndWait(`「怎么会……连骑在它身上都这么有感觉……」`);
        }
        // CFLAG:335  = 5（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 5);
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        ((era.get(`cflag:${target}:335`) || 0) <= 3 || era.get('flag:7') === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「怎么会连被狗顶着……都控制不住发抖……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「不行……再这样动下去，呼吸都要乱了……」`);
        } else {
          await era.printAndWait(`「唔……停不下来了……怎么会变成这样……」`);
        }
        // CFLAG:335  = 4（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 4);
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        ((era.get(`cflag:${target}:335`) || 0) <= 2 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「……我知道了，我自己动就是了。」`);
        // CFLAG:335  = 3（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 3);
      } else if (
        (era.get(`cflag:${target}:335`) || 0) <= 1 ||
        era.get('flag:7') === 2
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「休想！让我自己跨上去和狗交配……绝对不要！」`);
        // CFLAG:335  = 2（变量语义：CFLAG 族，335）
        era.set(`cflag:${target}:335`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 37) {
    if ((era.get(`cflag:${target}:338`) || 0) === 0) {
      if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「什么……连小家伙的后面也要我舔吗？！」`);
      } else {
        await era.printAndWait(`「别开玩笑了……我绝不可能去舔那种地方！」`);
      }
      // CFLAG:TARGET:338  = 1（变量语义：CFLAG 族，TARGET:338）
      era.set(`cflag:${target}:338`, 1);
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        era.get(`abl:${target}:16`) === 5 &&
        ((era.get(`cflag:${target}:338`) || 0) <= 5 || era.get('flag:7') === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「狗狗大人的后面也好可爱呢……这样舔舒服吗♪」`);
          await era.printAndWait(
            `${target_name}将舌尖探入野狗的后穴，细致地舔舐搅动着。`,
          );
          await era.printAndWait(
            `「气味虽然有些奇怪……不过${sc()}会努力侍奉好的……嗯。」`,
          );
        } else {
          await era.print(`「哈啊……狗狗大人，果然很喜欢${sc()}的舌头吧♪」`);
          await era.printAndWait(
            `${target_name}用舌尖钻进野狗的后穴，仔细地爱抚着内壁的每一道褶皱。`,
          );
          await era.printAndWait(
            `「唔……里面渗出好多黏液了……被这样舔着很舒服吧？」`,
          );
          await era.printAndWait(
            `${target_name}故意发出湿濡的吸吮声，早已彻底沉浸在侍奉野狗的欢愉里。`,
          );
        }
        // CFLAG:338  = 6（变量语义：CFLAG 族，338）
        era.set(`cflag:${target}:338`, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        ((era.get(`cflag:${target}:338`) || 0) <= 4 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「来吧，把后面也舔得干干净净哦♪」`);
        await era.printAndWait(`${target_name}毫不迟疑地探出舌头，细细舔舐着野狗的后穴。`);
        // CFLAG:338  = 5（变量语义：CFLAG 族，338）
        era.set(`cflag:${target}:338`, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        ((era.get(`cflag:${target}:338`) || 0) <= 3 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「只亲一下可以吗……主人？」`);
        await era.printAndWait(`${target_name}咬了咬唇，还是俯身轻吻了野狗的后穴。`);
        // CFLAG:338  = 4（变量语义：CFLAG 族，338）
        era.set(`cflag:${target}:338`, 4);
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        ((era.get(`cflag:${target}:338`) || 0) <= 2 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「……我明白了，这就用嘴侍奉它。」`);
        // CFLAG:338  = 3（变量语义：CFLAG 族，338）
        era.set(`cflag:${target}:338`, 3);
      } else if (
        (era.get(`cflag:${target}:338`) || 0) <= 1 ||
        era.get('flag:7') === 2
      ) {
        await era.printAndWait(`「太屈辱了……竟然逼我去舔狗的后面！」`);
        // CFLAG:338  = 2（变量语义：CFLAG 族，338）
        era.set(`cflag:${target}:338`, 2);
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 43 && era.get(`tequip:${target}:43`)) {
    if ((era.get(`cflag:${target}:344`) || 0) === 0) {
      if (era.get(`talent:${target}:136`) === 1) {
        await era.printAndWait(`「蒙上眼睛……究竟要带${sc()}去哪里？」`);
        await era.printAndWait(
          `戴着眼罩的${target_name}微微绷紧了身子，话音里满是不安。`,
        );
        await era.printAndWait(`「啊……我听见狗狗大人的声音了！」`);
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「看不见了呢……接下来要玩什么花样呀？」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「主人？怎么把我的眼睛蒙上了……？」`);
      } else {
        await era.printAndWait(`「你们究竟想干什么！快把眼罩摘下来！」`);
      }
      // CFLAG:TARGET:344  = 1（变量语义：CFLAG 族，TARGET:344）
      era.set(`cflag:${target}:344`, 1);
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        ((era.get(`cflag:${target}:344`) || 0) <= 9 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「狗狗大人……会从哪一边扑过来呢？好期待呀♪」`);
        await era.printAndWait(
          `「在这样什么都看不见也没法反抗的状态下和狗狗大人交配……好刺激呢♪」`,
        );
        // CFLAG:TARGET:344  = 10（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 10);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        ((era.get(`cflag:${target}:344`) || 0) <= 8 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「啊哈……看不见的时候，和${sc()}纠缠在一起的是小家伙吧♪」`);
        // CFLAG:TARGET:344  = 9（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 9);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        ((era.get(`cflag:${target}:344`) || 0) <= 7 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「是小家伙过来了吗？呼……好痒呀。」`);
        // CFLAG:TARGET:344  = 8（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 8);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        ((era.get(`cflag:${target}:344`) || 0) <= 6 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「咦……有毛茸茸的东西凑过来了呢。」`);
        // CFLAG:TARGET:344  = 7（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 7);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        ((era.get(`cflag:${target}:344`) || 0) <= 5 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「主人……请随意享用我吧……」`);
        // CFLAG:TARGET:344  = 6（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 6);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        ((era.get(`cflag:${target}:344`) || 0) <= 4 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「湿热的呼吸凑得好近……是那只小狗吗……」`);
        // CFLAG:TARGET:344  = 5（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        ((era.get(`cflag:${target}:344`) || 0) <= 3 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「……是小家伙在旁边吗？」`);
        // CFLAG:TARGET:344  = 4（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 4);
      } else if (
        era.get(`abl:${target}:21`) >= 3 &&
        ((era.get(`cflag:${target}:344`) || 0) <= 2 || era.get('flag:7') === 2)
      ) {
        await era.printAndWait(`「……已经过来了呢，我知道的。」`);
        // CFLAG:TARGET:344  = 3（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 3);
      } else if (
        (era.get(`cflag:${target}:344`) || 0) <= 1 ||
        era.get('flag:7') === 2
      ) {
        await era.printAndWait(`「别靠近我……看不见……快停下！」`);
        // CFLAG:TARGET:344  = 2（变量语义：CFLAG 族，TARGET:344）
        era.set(`cflag:${target}:344`, 2);
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 43 &&
    ((era.get(`tequip:${target}:43`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:136`) === 1 &&
      ((era.get(`cflag:${target}:338`) || 0) < 3 || era.get('flag:7') === 2)
    ) {
      await era.printAndWait(`「狗狗大人……怎么停下来了？」`);
      await era.printAndWait(`望着即将离去的野狗，${target_name}满脸不安地低声询问。`);
      await era.printAndWait(
        `「是已经累了吗？${sc()}会一直祈祷着，能早点再见到你。」`,
      );
      await era.printAndWait(
        `满心依恋的${target_name}柔声目送着野狗离开。`,
      );
      // CFLAG:444  = 4（变量语义：CFLAG 族，444）
      era.set(`cflag:${target}:444`, 4);
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      ((era.get(`cflag:${target}:338`) || 0) < 3 || era.get('flag:7') === 2)
    ) {
      await era.printAndWait(`「小家伙喘得这么厉害……看来是尽兴了呢♪」`);
      // CFLAG:444  = 3（变量语义：CFLAG 族，444）
      era.set(`cflag:${target}:444`, 3);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      ((era.get(`cflag:${target}:338`) || 0) < 2 || era.get('flag:7') === 2)
    ) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「它已经退下了……接下来，该轮到主人疼爱我了吧？」`);
      // CFLAG:444  = 2（变量语义：CFLAG 族，444）
      era.set(`cflag:${target}:444`, 2);
    } else if (
      (era.get(`cflag:${target}:444`) || 0) < 1 ||
      era.get('flag:7') === 2
    ) {
      await era.printAndWait(`「总算结束了……被畜生这样摆弄，实在太可怕了……」`);
      // CFLAG:444  = 1（变量语义：CFLAG 族，444）
      era.set(`cflag:${target}:444`, 1);
    }
    return 0;
  }

  if (era_flag.selectcom == 56 || (era_flag.selectcom >= 201 && era_flag.selectcom <= 207)) {
    if ((era.get(`cflag:${target}:357`) || 0) === 0) {
      if (era.get(`tequip:${target}:53`)) {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(
            `「大家好，近来过得还安好吗？${sc()}已经辞去勇者的身份，成为狗狗大人专属的雌犬了♪」`,
          );
          await era.printAndWait(
            `「虽然再也不能履行勇者的职责，但作为狗狗大人的雌犬活下去，${sc()}现在感到无比幸福。」`,
          );
          await era.printAndWait(
            `「${sc()}真心深爱着狗狗大人……接下来，请大家尽情欣赏${sc()}与狗狗大人之间充满爱意的交配吧。」`,
          );
          await era.printAndWait(
            `「希望看到浑身沾满兽精的${sc()}，也能带给大家一点幸福哦♪」`,
          );
          await era.printAndWait(`「那么，我们开始吧，狗狗大人♪」`);
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「大家好呀……接下来，${sc()}要和这只小家伙当众交配了♪」`,
          );
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「虽然对象是只小狗，或许有点出格，但还是请大家好好欣赏我的丑态，尽情发泄吧♪」`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「各位……您好。这是主人的命令，${sc()}接下来要和这只小狗交配了。」`,
          );
          await era.printAndWait(
            `「虽然觉得很羞耻，但只要能让主人满意……请各位看着镜头里的我吧。」`,
          );
        } else {
          await era.printAndWait(
            `「救命……如果有人看到这段影像，请帮帮${sc()}……他们要逼我和狗……快停下！」`,
          );
        }
      }
      // CFLAG:357  = 1（变量语义：CFLAG 族，357）
      era.set(`cflag:${target}:357`, 1);
      return 0;
    } else {
      if (era.get(`tequip:${target}:53`)) {
        if (
          era.get(`talent:${target}:136`) === 1 &&
          ((era.get(`cflag:${target}:357`) || 0) <= 4 ||
            era.get('flag:7') === 2)
        ) {
          await era.printAndWait(
            `「又见面了，大家近来可好？对${sc()}上一部兽交影像还满意吗？」`,
          );
          await era.printAndWait(
            `「一定很合大家心意吧？毕竟那是${sc()}与狗狗大人相爱的见证呢♪」`,
          );
          await era.printAndWait(
            `「${sc()}依然全心全意地爱着狗狗大人……接下来，同样为大家献上${sc()}与狗狗大人的交配实况。」`,
          );
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「${dog_ref(target, 'tender')}的东西，果然是世上最棒的呢♪」`);
          await era.printAndWait(
            `「让大家好好见识一下你有多厉害吧，${sc()}最爱的狗狗大人♪」`,
          );
          // CFLAG:357  = 5（变量语义：CFLAG 族，357）
          era.set(`cflag:${target}:357`, 5);
        } else if (
          era.get(`talent:${target}:76`) === 1 &&
          ((era.get(`cflag:${target}:357`) || 0) <= 3 ||
            era.get('flag:7') === 2)
        ) {
          await era.printAndWait(
            `「大家好呀，又见面了……今天${sc()}也要和这只小家伙尽情交配哦♪」`,
          );
          await era.printAndWait(
            `「看我被小狗顶得神魂颠倒的样子，大家也会兴奋起来的吧？请别客气地享用吧♪」`,
          );
          // CFLAG:357  = 4（变量语义：CFLAG 族，357）
          era.set(`cflag:${target}:357`, 4);
        } else if (
          era.get(`talent:${target}:85`) === 1 &&
          ((era.get(`cflag:${target}:357`) || 0) <= 2 ||
            era.get('flag:7') === 2)
        ) {
          await era.printAndWait(
            `「各位好……今天也遵照主人的吩咐，由${sc()}和小狗一起进行拍摄。」`,
          );
          await era.printAndWait(
            `「哪怕被拍下这样难为情的画面，只要主人高兴就好……请大家继续看下去吧。」`,
          );
          // CFLAG:357  = 3（变量语义：CFLAG 族，357）
          era.set(`cflag:${target}:357`, 3);
        } else if (
          (era.get(`cflag:${target}:357`) || 0) <= 1 ||
          era.get('flag:7') === 2
        ) {
          await era.printAndWait(
            `「住手……别再拍了！求求看到这段影像的人救救${sc()}……我不想再被畜生玷污了！」`,
          );
          // CFLAG:357  = 2（变量语义：CFLAG 族，357）
          era.set(`cflag:${target}:357`, 2);
        }
      }
      return 0;
    }
  }

  return 0;
}

/* eslint-enable no-irregular-whitespace */

// 注册进分发族（TRYCALLFORM DOG_KOJO_0 的等价物）
dog_kojo_family.register(0, dog_kojo_0);

/**
 * kojo_message_palamcng_0：参数变动后口上。
 *
 * 六道检查：助手调教 → 口塞 → 失神 → 崩坏 → 兽奸 → 触手 → 死斗场
 * （草稿缺死斗场段，已补）。之后按 PALAM 首次超过 LV2
 * （CFLAG:221-228 记录首次）与处女丧失（
 * CFLAG:229）触发首次口上；素质 85（爱慕）/76（淫乱）分档；selectcom
 * 50/51 给药分支。
 *
 * 台词层：每处首次反应都是三选一随机（`rand_n(3)/rand_n(2)` 链，与同文件
 * 其它口上同一写法），原句留作第一变体、语气不变。里程碑句（―――…）
 * 与 `kojo.首次XXX` 的置位都在链外，一次也没动。
 *
 * @param {Function} [rand] 随机源（分发器 `kojo-system.js` 的 try_kojo 已透传）
 * @returns {Promise<number>} 0（RETURN 0）
 */
async function kojo_message_palamcng_0(rand) {
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const player_name = chara_callname(era_flag.player); // %SAVESTR:PLAYER%
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  const kojo = chara(target).kojo;
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));

  if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
    return 0;
  }

  if (era.get(`tequip:${target}:45`)) {
    return 0;
  }

  if (game.train.失神 || 0) {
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

  let p = (era.get(`palam:${target}:3`) || 0) + chara(target).train.润滑增量;
  if (p > PALAMLV[2] && (era.get(`cflag:${target}:221`) || 0) === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      if (era_flag.selectcom === 50) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「还有这种黏滑的液体呢……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「黏糊糊的，又冰凉又滑腻……真是奇妙的感觉。」`);
        } else {
          await era.printAndWait(`「诶……涂上这个，是为了让${sc()}那里变得更顺滑吗？」`);
        }
        await era.printAndWait(`——润滑度初次超过LV2了。`);
      } else {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「啊……真让人难为情，已经溢出来了……这就是你说的湿润吗？」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「唔……又流出来了，实在太害羞了……」`);
        } else {
          await era.printAndWait(`「请别一直盯着看……湿成这样，实在让人不好意思。」`);
        }
        await era.printAndWait(`——润滑度初次超过LV2了。`);
      }
    } else {
      if (era_flag.selectcom === 50) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「唔……又冰又滑的，沾在身上太难受了！」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「好凉……别往那里倒这么多！」`);
        } else {
          await era.printAndWait(`「黏糊糊的擦都擦不干净……快住手！」`);
        }
        await era.printAndWait(`——润滑度初次超过LV2了。`);
      } else {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「唔……哈啊……怎么全湿透了……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「不行……根本止不住，怎么会一直流出来……」`);
        } else {
          await era.printAndWait(`「哈啊……明明不想这样，下面却自己湿成一片了……」`);
        }
        await era.printAndWait(`——润滑度初次超过LV2了。`);
      }
    }
    // CFLAG:TARGET:221  = 1（变量语义：CFLAG 族，TARGET:221）
    kojo.首次润滑Lv2 = 1;
  }

  p = (era.get(`palam:${target}:5`) || 0) + chara(target).train.欲情增量;
  if (p > PALAMLV[2] && (era.get(`cflag:${target}:222`) || 0) === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      if (era_flag.selectcom === 51) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「哈啊……就算不用这种药，只要是主人，我也……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「啊……这药好烫，热意从小腹里烧起来了……」`);
        } else {
          await era.printAndWait(`「不必用这种药的……只要主人想要，${sc()}随时都愿意……」`);
        }
        await era.printAndWait(`——欲情初次超过LV2了。`);
      } else {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「嗯……主人，总觉得身子越来越烫，呼吸也乱了……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「啊……主人，${sc()}现在好像有点不对劲……嗯……」`);
        } else {
          await era.printAndWait(`「浑身都在发热，心跳快得压不住……这是怎么了呢……」`);
        }
        await era.printAndWait(`——欲情初次超过LV2了。`);
      }
    } else {
      if (era_flag.selectcom === 51) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「唔……你给我用了什么药……身子发烫得不对劲！」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「这药有问题……手脚都在发软，快把解药拿来！」`);
        } else {
          await era.printAndWait(`「不要再用这种下作的药物了……唔！」`);
        }
        await era.printAndWait(`——欲情初次超过LV2了。`);
      } else {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「哈啊……身子怎么这么烫，心跳根本平复不下来……」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「唔……为什么会这么燥热……怎么回事……」`);
        } else {
          await era.printAndWait(`「哈啊……浑身坐立难安，胸口闷得发慌……」`);
        }
        await era.printAndWait(`——欲情初次超过LV2了。`);
      }
    }
    // CFLAG:222  = 1（变量语义：CFLAG 族，222）
    kojo.首次欲情Lv2 = 1;
  }

  p = (era.get(`palam:${target}:8`) || 0) + chara(target).train.耻情增量;
  if (p > PALAMLV[2] && (era.get(`cflag:${target}:223`) || 0) === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「啊……请别再做这么让人害羞的事了……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「被这样直白地看着……实在太难为情了……」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「主人……请移开视线吧，太羞人了……」`);
      }
      await era.printAndWait(`——耻情初次超过LV2了。`);
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「别这样盯着看……太羞耻了，快住手！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「不许看！别用那种眼神打量我！」`);
      } else {
        await era.printAndWait(`「唔……脸颊烫得厉害，真想找个地方藏起来……」`);
      }
      await era.printAndWait(`——耻情初次超过LV2了。`);
    }
    // CFLAG:223  = 1（变量语义：CFLAG 族，223）
    kojo.首次耻情Lv2 = 1;
  }

  p = (era.get(`palam:${target}:10`) || 0) + chara(target).train.恐怖增量;
  if (p > PALAMLV[2] && (era.get(`cflag:${target}:224`) || 0) === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「唔……请别再这样了，我真的有些害怕……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「主人……${sc()}现在心里好慌，能停一下吗……」`);
      } else {
        await era.printAndWait(`「求你温柔一点吧……这样实在太吓人了……」`);
      }
      await era.printAndWait(`——恐怖初次超过LV2了。`);
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「别过来！你究竟想做到什么地步！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「唔……住手，别再逼近了！」`);
      } else {
        await era.printAndWait(`「停下……不要再做这么残忍的事了！」`);
      }
      await era.printAndWait(`——恐怖初次超过LV2了。`);
    }
    // CFLAG:224  = 1（变量语义：CFLAG 族，224）
    kojo.首次恐怖Lv2 = 1;
  }

  if (
    (era.get(`nowex:${target}:0`) || 0) > 0 &&
    (era.get(`cflag:${target}:225`) || 0) === 0
  ) {
    if (era.get(`talent:${target}:85`) === 1) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「嗯啊！……哈啊，这就是高潮的滋味吗……♪」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「啊……不行，这股酥麻感根本停不下来……♪」`);
      } else {
        await era.printAndWait(`「哈啊……好舒服，主人，${sc()}要去了……♪」`);
      }
      await era.printAndWait(
        `在阴蒂传来的剧烈刺激下，${target_name}第一次攀上了绝顶。`,
      );
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「啊！一阵热浪猛地涌上来……挡不住了……哈啊！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「呀！身子猛地一绷……这究竟是怎么回事……」`);
      } else {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「唔……别一直碰那里……要撑不住了……啊！」`);
      }
      await era.printAndWait(
        `在阴蒂传来的剧烈刺激下，${target_name}第一次攀上了绝顶。`,
      );
    }
    // CFLAG:225  = 1（变量语义：CFLAG 族，225）
    kojo.首次C绝顶 = 1;
  }

  if (
    (era.get(`nowex:${target}:1`) || 0) > 0 &&
    (era.get(`cflag:${target}:226`) || 0) === 0
  ) {
    if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(
        `「啊……深处有什么涌上来了，花穴里好烫${heart(1)}」`,
      );
      await era.printAndWait(`「再用力顶弄里面吧，别停下来${heart(1)}」`);
      await era.printAndWait(
        `「哈啊……去了！里面全在抽搐${heart(1)}」`,
      );
      if (rand_n(3) === 0) {
        await era.printAndWait(`迎来初次阴道高潮的${target_name}，脸上浮现出近乎幸福的迷醉神色。`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`第一次被花穴送上绝顶，${target_name}的腰肢仍在细细打颤。`);
      } else {
        await era.printAndWait(`${target_name}初尝花穴绝顶的滋味，连十根脚趾都紧紧蜷了起来。`);
      }
    } else if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(
        `「啊……哈啊，不行了，再这样被顶下去……」`,
      );
      await era.printAndWait(
        `「唔……要去了！里面要去了……啊！」`,
      );
      await era.printAndWait(`「哈啊……花穴真的高潮了……好烫……」`);
      if (rand_n(3) === 0) {
        await era.printAndWait(`${target_name}初次迎来阴道绝顶，紧绷的眉眼彻底松弛下来，露出一副幸福的神情。`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${target_name}在花穴中第一次登上绝顶，眼角溢出了滚烫的泪花。`);
      } else {
        await era.printAndWait(`${target_name}初次在深处迎来高潮，浑身发软地靠了过来。`);
      }
    } else {
      await era.printAndWait(
        `「啊！不行……再这样顶下去，我会控制不住的！」`,
      );
      await era.printAndWait(
        `「不要……里面怎么会……去了……唔啊${heart(1)}」`,
      );
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `初次迎来阴道绝顶的${target_name}察觉到视线，下意识将发软的身子靠向了${player_name}。`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${target_name}第一次被花穴送入高潮，慌忙抬手遮住了通红的脸。`);
      } else {
        await era.printAndWait(`初尝阴道绝顶的余震，${target_name}羞恼地偏过身去，呼吸乱作一团。`);
      }
    }
    // CFLAG:TARGET:226  = 1（变量语义：CFLAG 族，TARGET:226）
    kojo.首次V绝顶 = 1;
  }

  if (
    (era.get(`nowex:${target}:2`) || 0) > 0 &&
    (era.get(`cflag:${target}:227`) || 0) === 0
  ) {
    if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(
        `「唔……不行了，后面再被这样顶下去……」`,
      );
      await era.printAndWait(
        `「呀！去了……后穴居然真的高潮了${heart(3)}」`,
      );
      await era.printAndWait(
        `「哈啊……后庭全在发颤，酥麻得连骨头都软了${heart(5)}」`,
      );
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `初次体验到后穴绝顶的${target_name}，此后怕是会为了这份快感而甘愿付出一切吧。`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${target_name}第一次靠后庭登上了绝顶，那股陌生的快意仿佛已深深烙进身躯。`);
      } else {
        await era.printAndWait(`初次的肛门绝顶让${target_name}浑身绵软，连一句完整的话都说不出来。`);
      }
    } else if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(
        `「怎么能用这种地方高潮……不可以的……啊，要去了！」`,
      );
      await era.printAndWait(
        `「啊……唔，后面变得好奇怪……已经忍不住了……」`,
      );
      await era.printAndWait(
        `「哈啊……去了！连这里都……嗯啊♪」`,
      );
      if (rand_n(3) === 0) {
        await era.printAndWait(`${target_name}初次迎来后穴绝顶，双颊涨得通红，羞耻得浑身发颤。`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `${target_name}第一次用后穴高潮，羞窘地把滚烫的脸埋进了${player_name}的胸口。`,
        );
      } else {
        await era.printAndWait(`经历初次后穴绝顶后，${target_name}羞得连眼圈都红了。`);
      }
    } else {
      await era.printAndWait(
        `「不要……怎么能用那种肮脏的地方高潮……」`,
      );
      await era.printAndWait(
        `「住手……停下来！后面……竟然去了……唔！」`,
      );
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `${target_name}初次被后穴送上绝顶，屈辱的泪水滑落脸颊，眼底却掩不住一丝颤栗的快意。`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${target_name}第一次用后穴绝顶，死死咬住下唇才勉强咽下呜咽。`);
      } else {
        await era.printAndWait(`初次后穴高潮袭来，${target_name}再也绷不住，泪水混着破碎的喘息一同涌了出来。`);
      }
    }
    // CFLAG:227  = 1（变量语义：CFLAG 族，227）
    kojo.首次A绝顶 = 1;
  }

  if (
    (era.get(`nowex:${target}:3`) || 0) > 0 &&
    (era.get(`cflag:${target}:228`) || 0) === 0
  ) {
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「啊……好厉害，光是胸口竟然也能这么舒服……♪」`);
      if (rand_n(3) === 0) {
        await era.printAndWait(`在胸前连绵的刺激下，${target_name}迎来了第一次胸部绝顶。`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${target_name}第一次仅凭胸口就登上了绝顶，连自己都惊得微微睁大了眼。`);
      } else {
        await era.printAndWait(`${target_name}在胸前的爱抚中初次绝顶，喉间溢出甜腻的轻喘。`);
      }
    } else {
      await era.printAndWait(
        `「啊……怎么会，胸口竟然这么酥麻……要去了${heart(1)}」`,
      );
      if (rand_n(3) === 0) {
        await era.printAndWait(`在胸前连绵的刺激下，${target_name}迎来了第一次胸部绝顶。`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${target_name}第一次因胸口刺激而绝顶，羞红着脸垂下了头。`);
      } else {
        await era.printAndWait(`被胸前的快感送上绝顶，${target_name}慌忙抬手捂住了嘴。`);
      }
    }
    // CFLAG:TARGET:228  = 1（变量语义：CFLAG 族，TARGET:228）
    kojo.首次B绝顶 = 1;
  }

  let a = chara(target).train.反感增量 + chara(target).train.不快增量;
  if (
    game.train.处女丧失 === 1 &&
    (era.get(`cflag:${target}:229`) || 0) === 0
  ) {
    if (game.train.主人导致处女丧失 === 1) {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (a < 500 || game.system.反抗刻印回避 === 1)
      ) {
        await era.printAndWait(
          `「哈啊……嗯，能把第一次交给主人，我好满足呢♪」`,
        );
        await era.printAndWait(
          `「从今往后，请更尽兴地开发${sc()}的花穴吧${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}眼波流转，带着几分淫媚主动抱住了你。`);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (a < 500 || game.system.反抗刻印回避 === 1)
      ) {
        await era.printAndWait(
          `「哈啊……把最珍贵的第一次献给主人，我真的很幸福♪」`,
        );
        await era.printAndWait(
          `「从今往后，${sc()}会留在这里，全心全意地侍奉您♪」`,
        );
        await era.printAndWait(`${target_name}展露温柔的笑颜，轻轻抱住了你。`);
      } else {
        await era.printAndWait(
          `「这样一来……${sc()}守护至今的一切，就全都毁了……」`,
        );
        await era.printAndWait(`${target_name}别开视线，垂下头压抑地抽泣起来。`);
      }
    } else {
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「啊……真可惜，明明还想把第一次留给主人的呢。」`);
      } else if (!(era.get(`talent:${target}:85`) === 1)) {
        await era.printAndWait(
          `「哈啊……这下子，${sc()}再也配不上圣女之名了……」`,
        );
      }
    }
    // CFLAG:TARGET:229  = 1（变量语义：CFLAG 族，TARGET:229）
    kojo.处女丧失 = 1;
  }
}

// kojo_message_markcng_0

/**
 * kojo_message_markcng_0：刻印取得后口上。
 *
 * 六道检查：助手调教 → 口塞 → 失神 → 兽奸 → 触手 → 崩坏。
 * 按刻印变动 TFLAG:21-24 == 3（取得）触发首次口上（CFLAG:297-300 记录）。
 *
 * @returns {Promise<number>} 0（RETURN 0）
 */
async function kojo_message_markcng_0() {
  const target = era_flag.target;
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  const kojo = chara(target).kojo;

  if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
    return 0;
  }

  if (era.get(`tequip:${target}:45`)) {
    return 0;
  }

  if (game.train.失神 || 0) {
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

  if (
    game.system.苦痛刻印变动 === 3 &&
    (era.get(`cflag:${target}:297`) || 0) === 0
  ) {
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「唔……好痛……求你轻一点，主人……」`);
    } else {
      await era.printAndWait(`「好痛……别再这样折磨我了……快停手！」`);
    }
    // CFLAG:297  = 1（变量语义：CFLAG 族，297）
    kojo.苦痛刻印Lv3 = 1;
  }

  if (
    game.system.快乐刻印变动 === 3 &&
    (era.get(`cflag:${target}:298`) || 0) === 0
  ) {
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(
        `「啊……身子里面暖烘烘的，好舒服……哈啊♪」`,
      );
    } else {
      await era.printAndWait(
        `「哈啊……这究竟是怎么回事……为什么会这么舒服……」`,
      );
    }
    // CFLAG:298  = 1（变量语义：CFLAG 族，298）
    kojo.快乐刻印Lv3 = 1;
  }

  if (
    game.system.屈服刻印变动 === 3 &&
    (era.get(`cflag:${target}:299`) || 0) === 0
  ) {
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(
        `「啊……${sc()}绝不会再违抗您了，所以……请别丢下我。」`,
      );
    } else {
      await era.printAndWait(`「够了……我已经没有力气再反抗你了……」`);
    }
    // CFLAG:299  = 1（变量语义：CFLAG 族，299）
    kojo.屈服刻印Lv3 = 1;
  }

  if (
    game.system.反抗刻印变动 === 3 &&
    (era.get(`cflag:${target}:300`) || 0) === 0
  ) {
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「唔……太过分了！就算是你，也不该这样对我！」`);
    } else {
      await era.printAndWait(`「为什么要做这种残忍的事……我绝不会原谅你！」`);
    }
    // CFLAG:300  = 1（变量语义：CFLAG 族，300）
    kojo.反抗刻印Lv3 = 1;
  }
}

/**
 * kojo_message_com_0：七道跳过判定 + 爱抚 / 舔阴 / 肛门爱抚 / 自慰 / 胸爱抚 / 接吻 / 自己扒开 / 插入手指 / 舔肛 / 振动宝石 / 壶虫 / 振动杖 / 肛门虫 / 阴蒂夹 / 乳头夹 / 榨乳器 / 肛珠 / 正常位 / 背后位 / 对面座位 / 背面座位 / 正常位肛交 / 背后位肛交 / 对面座位肛交 / 背面座位肛交 / 手淫 / 口交 / 乳交 / 股间性交 / 骑乘位 / 全身擦洗 / 骑乘位肛交 / 肛门侍奉 / 打屁股 / 鞭 / 针 / 眼罩 / 绳子 / 口塞 / 灌肠+肛塞 / 放置PLAY / 交谈 / 乳夹口交 / 口交时自慰 / 手搓口交 / 真空口交 / 六九式 / 深喉 / 强制口交 / 穿环。
 *
 * 头部检查顺序：死斗场 → 助手调教 → 口塞 → 失神 →
 * 崩坏 → 兽奸（专用口上）→ 触手。
 *
 * 分发族以 args: [rand] 统一传随机源（自慰支 RAND:3 / RAND:2）。
 *
 * @returns {Promise<number>} 0（RETURN 0；TRYCALLFORM 不读返回值）
 */

// === Wave 3A: 女魔王三态体格分流表（female / dildo；penis 保持原分支不变） ===
const ROD_CFLAG_SLOT_K0 = {
  30: 331, 31: 332, 32: 333, 33: 334,
  69: 364, 80: 381,
  123: 360, 124: 365, 125: 361, 126: 362, 127: 363,
};

const ROD_BRANCH_K0 = {
  "30": {
    "female": {
      "first": {
        "lewd": [
          "「呵呵……原来主人也是女孩子呀。用指尖轻轻揉着这里，已经湿得发滑了呢♡」",
          "{T}眉眼弯弯，指腹沿着{P}湿润的花唇细细打转，动作温柔又熟稔。"
        ],
        "love": [
          "「能亲手触碰主人的秘处，我一定会轻一点，不弄疼您的♡」",
          "{T}颊边微红，带着珍视般的轻柔用指腹摩挲着{P}的花核。"
        ],
        "warm": [
          "「好柔软的地方……别紧张，我会顺着您的呼吸慢慢揉开的。」",
          "{T}放轻呼吸，修长的手指小心地贴上{P}的秘处轻轻画圈。"
        ],
        "resist": [
          "「同样身为女子，让我亲手触碰这种地方……实在太难为情了。」",
          "{T}耳根发烫，却还是压下拘谨，指尖试探着轻触过去。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「主人的这里已经完全湿透了呢♡手指一按上去就软绵绵地发颤，真可爱。」",
            "{T}含笑加快指腹揉捻，蜜液顺着指缝滴落。"
          ],
          [
            "「再往花核上轻点几下好不好？主人眼角泛红的样子，看着真让人心疼又欢喜♡」"
          ]
        ],
        "love": [
          [
            "「只要主人觉得舒坦，让我用手侍奉多久都行♡哪里最敏感，请尽管告诉我。」",
            "{T}温柔地贴近身侧，指尖细腻地安抚着每一处娇嫩褶皱。"
          ]
        ],
        "warm": [
          [
            "「这样轻揉着，您紧绷的腰线总算松下来了……再忍耐一会儿就好。」"
          ]
        ],
        "resist": [
          [
            "「真是拿你没办法……只是用手轻抚的话，别再露出那种催促的眼神了。」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「呵呵……腰间绑着这样一根冰凉的假具，主人还真是会找乐子呢♡我帮您捂暖它吧。」",
          "{T}轻笑着拢住{P}腰间的光滑假具，双手上下轻搓，连带着绑带微微拉动。"
        ],
        "love": [
          "「虽然只是绑在腰上的假阳具，可只要牵动底座就能让主人舒服吧？我会用心侍奉的♡」",
          "{T}细心地扶稳假具根部，顺着光滑表面轻柔套弄。"
        ],
        "warm": [
          "「这种冰凉坚硬的器物……握在手里倒是不烫，只要这样来回摩擦就能让您舒坦吗？」",
          "{T}抿唇确认着绑带的松紧，手下稳稳地顺着假具滑动。"
        ],
        "resist": [
          "「腰上绑着这种硬邦邦的假物还要我用手搓弄……你未免太折腾人了。」",
          "{T}轻叹一声，略显生涩地握住光滑的假具缓缓推拉。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「假具表面都被润滑弄得亮晶晶的了♡每回往下按到底座，主人腰间就会轻颤一下呢。」",
            "{T}熟练地上下撸动假具，刻意借着力道让底座压紧{P}的秘处。"
          ],
          [
            "「别看它冰凉坚硬，照样能把主人逗得眼波发湿呢♡再快一点好不好？」"
          ]
        ],
        "love": [
          [
            "「绑带勒得不紧吧？我放轻手劲慢慢抚弄这根假具，让底座正好蹭在您最舒服的地方♡」"
          ]
        ],
        "warm": [
          [
            "「顺着这根假具上下滑动时，您的呼吸明显变重了……看来力道刚刚好。」"
          ]
        ],
        "resist": [
          [
            "「对着一根假阳具反复搓弄实在古怪，罢了，你别乱晃腰就行。」"
          ]
        ]
      }
    }
  },
  "31": {
    "female": {
      "first": {
        "lewd": [
          "「呵呵……直接用唇舌伺候主人的秘处吗？那我就不客气地细细品尝了♡」",
          "{T}俯下身，温热的舌尖轻巧拨开{P}湿润的花唇，一点点舔去蜜液。"
        ],
        "love": [
          "「主人的这里又软又香……请安心靠着我，我会用舌尖温柔地服侍您的♡」",
          "{T}柔声安抚着，双唇轻贴上去，细碎地亲吻着敏感的花核。"
        ],
        "warm": [
          "「要我用嘴舔舐那里吗……好，我会尽量放轻动作，若有不适请告诉我。」",
          "{T}红着脸俯身凑近，舌面小心翼翼地扫过湿软的褶皱。"
        ],
        "resist": [
          "「竟要我把脸埋进那种私密之处用舌头伺候……实在太过分了。」",
          "{T}羞得耳垂通红，仍旧忍着窘迫伸出舌尖轻触了一下。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「蜜液越流越多了呢♡主人不用忍着声音，让我把每一滴都舔干净好不好？」",
            "{T}含住花核轻吮，舌尖灵巧地打转挑逗。"
          ],
          [
            "「主人的腰一直在轻颤呢♡被我用唇舌这样侍奉，是不是舒服得快站不住了？」"
          ]
        ],
        "love": [
          [
            "「只要主人喜欢，我随时都愿意跪在您腿间用唇舌侍奉♡别紧张，把重量交给我就好。」"
          ]
        ],
        "warm": [
          [
            "「舌尖轻扫这里的时候，您抖了一下呢……看来这里最敏感，我轻些舔吧。」"
          ]
        ],
        "resist": [
          [
            "「唔……别按着我的头，我自己会动舌头的，这样总可以了吧。」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「连绑在腰上的假阳具也要我用嘴含进去吗？呵呵，主人真是爱撒娇呢♡」",
          "{T}含笑伸出舌尖，从假具圆润的顶端一路舔到绑带根部，涂满温热唾液。"
        ],
        "love": [
          "「假具冰冰凉凉的，我先用嘴把它含暖吧♡透过底座传过去的拉扯，主人能感觉到吗？」",
          "{T}温顺地启唇含住假具前端，轻柔地前后吞吐。"
        ],
        "warm": [
          "「要把这根假具含进嘴里舔湿吗……有点硬，不过我试着配合您。」",
          "{T}小心地张口含住光滑的假物，慢慢用舌面裹住润湿。"
        ],
        "resist": [
          "「对着一根冰凉的假阳具用嘴侍奉，这算什么规矩……唔，顶到上颚了。」",
          "{T}蹙眉忍住不适，生涩地含着假具顶端轻舔。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯……嘴唇含着假具往外轻拉的时候，主人自己也在发颤吧♡再多含进去一点。」",
            "{T}眼波柔和地含深假具，借着吞吐让底座一下下磨蹭着{P}的腿心。"
          ],
          [
            "「整根假具都被我舔得湿滑透亮了♡主人的腰别躲呀，让我多伺候一会儿。」"
          ]
        ],
        "love": [
          [
            "「假具已经被我含暖了呢♡只要主人觉得舒服，我就这样慢慢吞吐下去。」"
          ]
        ],
        "warm": [
          [
            "「顺着假具表面舔舐时，底座也会跟着晃动吧……这样力气还合适吗？」"
          ]
        ],
        "resist": [
          [
            "「硬邦邦的假物塞在嘴里实在难受，你把腰稳住，别一个劲往里顶。」"
          ]
        ]
      }
    }
  },
  "32": {
    "female": {
      "first": {
        "lewd": [
          "「想用我的胸口来磨蹭主人的秘处吗？呵呵，只要您喜欢，这对柔软随时供您享用♡」",
          "{T}俯身将饱满的双乳贴紧{P}湿润的花唇，轻柔地上下挤压揉蹭。"
        ],
        "love": [
          "「把双乳贴在主人最娇嫩的地方慢慢蹭着……心跳都传到您那儿去了吧♡」",
          "{T}满眼柔情地俯低身子，用温软的乳峰细细包覆住{P}的腿心。"
        ],
        "warm": [
          "「拿胸口去贴着您的私处磨蹭……好，我把身子压低些，不会压疼您的。」",
          "{T}双颊泛红，试探着用柔软的胸脯贴紧{P}轻轻晃动。"
        ],
        "resist": [
          "「连胸口都要贴到那种湿漉漉的地方去蹭……你到底想出多少折腾人的花样。」",
          "{T}别开视线，勉强俯身让双乳蹭过{P}的大腿根部。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「蜜液都沾满我的乳沟了呢♡主人舒服的话，尽管把腰贴得更紧一些吧。」",
            "{T}含笑用双乳反复揉压{P}的花核，动作软糯又缠绵。"
          ],
          [
            "「我的乳尖蹭过花唇时，主人的呼吸一下子就乱了呢♡再来多蹭几下好不好？」"
          ]
        ],
        "love": [
          [
            "「这样胸口紧贴着您起伏，感觉整个人都被主人抱在怀里一样安心♡」"
          ]
        ],
        "warm": [
          [
            "「乳峰软软地压上去，应该不会弄疼您吧？若觉得太轻就告诉我。」"
          ]
        ],
        "resist": [
          [
            "「胸口全被您的水渍弄湿了……差不多就行了吧，别再往我身上蹭了。」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「要把这根假阳具夹在胸口之间摩挲吗？呵呵，看我把它夹得稳稳的♡」",
          "{T}含笑托起双乳合拢，将{P}腰间光滑的假具夹进深邃的乳沟中上下滑动。"
        ],
        "love": [
          "「假具凉丝丝的，夹在胸口里很快就会暖起来吧♡主人安心躺好，交给我来。」",
          "{T}温柔地拢紧双乳，借着起伏让假具底座轻轻震动。"
        ],
        "warm": [
          "「用胸口夹住这根硬邦邦的假具吗……虽然有点硌人，我会顺着它上下移动的。」",
          "{T}轻咬下唇，双手托住双乳夹紧假具缓缓磨蹭。"
        ],
        "resist": [
          "「拿冰凉的假物硬往我胸口缝里塞……实在太胡闹了。」",
          "{T}微蹙眉头，勉强合拢胸口顺着光滑的假具推拉。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「夹着假具上下滑动时，乳尖刮过圆润顶端的感觉真奇妙呢♡主人的绑带都在晃了。」",
            "{T}轻笑着加快胸口起伏，让光滑的假具在柔软乳肉间穿梭。"
          ],
          [
            "「润滑抹匀之后滑溜溜的♡主人看着假具陷进我胸口里的样子，心里很得意吧？」"
          ]
        ],
        "love": [
          [
            "「这样夹着假具磨蹭，底座传回来的感觉还舒服吗？我再替您加快一点♡」"
          ]
        ],
        "warm": [
          [
            "「硬质假具滑过胸口时有点发痒……只要您满意，我再多夹一会儿。」"
          ]
        ],
        "resist": [
          [
            "「这假具太硬了，蹭得胸口发红……你别只顾着自己挺腰呀。」"
          ]
        ]
      }
    }
  },
  "33": {
    "female": {
      "first": {
        "lewd": [
          "「呵呵……让我们两个的腿心紧紧贴在一起磨蹭吗？这可真是亲密极了呢♡」",
          "{T}柔情款款地跨坐上来，将自己湿润的秘处紧贴住{P}的花唇缓缓研磨。"
        ],
        "love": [
          "「和主人这样毫无隔阂地贴在一起，彼此的湿润都融成一片了呢♡」",
          "{T}轻拥住{P}的肩头，温柔地摆动腰肢，让两处娇嫩紧密相磨。"
        ],
        "warm": [
          "「把大腿并拢贴着您磨蹭……好，我稳住身子慢慢动，不会太急的。」",
          "{T}红着脸调整好姿势，羞怯地用腿根紧贴{P}前后轻蹭。"
        ],
        "resist": [
          "「两个女子腿心贴在一起这样厮磨……真是羞得抬不起头来。」",
          "{T}双颊滚烫，僵着腰肢被动地随对方起伏摩擦。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「啊♡两处花核撞在一起的瞬间，连我都要跟着发软了……主人一起舒服好不好？」",
            "{T}眼波含水，贴紧{P}加快腰胯研磨，蜜液在腿间拉出细丝。"
          ],
          [
            "「咱们俩的水全都混在一起，滑得根本停不下来呢♡主人再贴近我一点。」"
          ]
        ],
        "love": [
          [
            "「每次腰肢相贴，都能听见主人在我耳边轻喘♡就这样一直抱着我吧。」"
          ]
        ],
        "warm": [
          [
            "「腿根越来越滑了……慢一点蹭，不然我也要撑不住了。」"
          ]
        ],
        "resist": [
          [
            "「唔……别把腿压得这么紧，蹭得人家腿心发麻了。」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「不放进去，只想让我用湿透的大腿夹住这根假具磨蹭吗？呵呵，主人真会吊人胃口♡」",
          "{T}含笑合拢大腿，将光滑的假具紧夹在腿缝与花唇之间前后滑动。"
        ],
        "love": [
          "「硬硬的假具贴在腿心滑过，连我都觉得心痒难耐呢♡主人觉得这样夹紧舒服吗？」",
          "{T}柔声细语地夹住假具，借着自己的蜜液把光滑表面浸得湿润。"
        ],
        "warm": [
          "「用腿根夹着这根假具蹭……比真放进去安心多了，我会慢慢配合的。」",
          "{T}并拢双腿，小心地夹着假具轻缓摆腰。"
        ],
        "resist": [
          "「拿硬邦邦的假阳具在腿心来回磨蹭，就算不进去也够磨人的了。」",
          "{T}轻咬嘴唇，别开脸勉强合拢腿根夹住假具。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「假具的圆头每回滑过花核都又硬又滑♡主人腰间的绑带拉得这么紧，一定也很舒服吧？」",
            "{T}愈发大胆地加速摆腰，让假具在紧实湿滑的腿缝里反复穿梭。"
          ],
          [
            "「明明只是夹在腿间摩擦，我下面却已经湿成这样了♡主人真坏心眼。」"
          ]
        ],
        "love": [
          [
            "「我用腿心把假具裹紧了哦♡每蹭一下都能感觉到主人在轻颤，真好。」"
          ]
        ],
        "warm": [
          [
            "「假具表面全沾满蜜液，滑得快抓不住了……这样前后磨蹭还行吗？」"
          ]
        ],
        "resist": [
          [
            "「别把假具顶得太靠前，蹭着娇嫩的地方又酸又麻的……」"
          ]
        ]
      }
    }
  },
  "69": {
    "female": {
      "first": {
        "lewd": [
          "「互相用唇舌侍奉彼此的秘处吗？呵呵，那我可不能输给主人呢♡」",
          "{T}柔顺地伏在{P}身上，一边承受腿间的舔舐，一边温热地吻上{P}的花唇。"
        ],
        "love": [
          "「能一边感受主人的舌尖，一边亲口回敬您，真是世上最幸福的事了♡」",
          "{T}轻喘着低下头，仔细而温柔地舔舐起{P}湿润的秘处。"
        ],
        "warm": [
          "「两个人都互相用嘴……下面被您舔得发软，我怕自己会分心伺候不好。」",
          "{T}忍住腰间的轻颤，努力稳住唇舌贴上{P}的秘处。"
        ],
        "resist": [
          "「这种互相舔舐的羞人姿势……呜，你先停一下，我连气都喘不匀了。」",
          "{T}羞窘地闭上眼，手忙脚乱地凑近{P}的腿间轻舔。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡主人的舌头太厉害了……不行，我也要更卖力地吮吸您这里才行♡」",
            "{T}在双重快意中含糊低吟，舌尖愈发缠绵地卷住{P}的花核。"
          ],
          [
            "「咱们俩一起被彼此舔得发抖呢♡主人别停，我也绝不会松口的。」"
          ]
        ],
        "love": [
          [
            "「唔……一边被您疼爱一边侍奉您，满心都是主人的甜味呢♡」"
          ]
        ],
        "warm": [
          [
            "「啊……下面太敏感了，我舌头差点停住……对不起，我立刻继续。」"
          ]
        ],
        "resist": [
          [
            "「别、别突然舔得那么重……我都快顾不上伺候你这边了。」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「一边舔着我下面，一边把假阳具送到我嘴边吗？呵呵，主人真是贪心呢♡」",
          "{T}含笑启唇吞下光滑的假具，同时任由{P}在自己腿间细细舔弄。"
        ],
        "love": [
          "「呜嗯……下面好舒服，嘴里含着主人的假具也觉得好安心♡」",
          "{T}温顺地含住假具前后舔吮，喉间溢出压抑不住的轻喘。"
        ],
        "warm": [
          "「下面被舔得直发麻，嘴里还要含着这根假具……我尽量不咬到它。」",
          "{T}努力集中精神，张口包裹住冰凉的假具轻缓吞吐。"
        ],
        "resist": [
          "「呜……你一边弄我下面，一边拿假具塞我嘴，存心不让我好好喘气吗。」",
          "{T}眼角泛起泪光，窘迫地含着假具应付。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡被主人舔得腰都要化了，嘴里也忍不住把假具含得更深了呢♡」",
            "{T}双颊飞红，吞吐假具的动作随着腿间快意越来越急促。"
          ],
          [
            "「主人的舌头和腰间假具一起欺负我……呵呵，那我只好加倍用力吮回去了♡」"
          ]
        ],
        "love": [
          [
            "「唔……主人舔得太温柔了，我也会把这根假具含得暖暖滑滑的♡」"
          ]
        ],
        "warm": [
          [
            "「啊……下面一哆嗦，嘴里差点把假具吐出来……我马上重新含好。」"
          ]
        ],
        "resist": [
          [
            "「唔呜……嘴里塞着硬物实在说不出话，你下面轻一点舔呀。」"
          ]
        ]
      }
    }
  },
  "80": {
    "female": {
      "first": {
        "lewd": [
          "「按着我的后脑让我把脸埋进秘处吗？呵呵，主人这样霸道的时候也很迷人呢♡」",
          "{T}顺从地任由{P}扣住发丝，张开温热的唇舌深埋进湿软花唇之中。"
        ],
        "love": [
          "「主人不用这么急呀，只要您开口，我随时都会乖乖把脸贴上来侍奉您的♡」",
          "{T}丝毫不见慌乱，温柔地迎合着{P}压下来的劲头，卖力舔舐。"
        ],
        "warm": [
          "「唔……按得太紧了，鼻子都快贴住了……我会好好舔的，别这么用力呀。」",
          "{T}扶住{P}的大腿稳住呼吸，乖顺地伸出舌尖细致讨好。"
        ],
        "resist": [
          "「唔！突然按着我的头往那种地方压……放开，快喘不过气了！」",
          "{T}被强行按紧在腿间，窘迫地挣扎了两下才不得不张口喘息。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡整张脸都被主人的蜜液濡湿了呢……再压紧一点也没关系，我受得住♡」",
            "{T}闭眼沉醉地迎着压迫，舌尖拼命往湿热深处探去。"
          ],
          [
            "「被主人按在腿间强迫侍奉，心里反而涌起满满的宠溺感呢♡尽管把腰压下来吧。」"
          ]
        ],
        "love": [
          [
            "「唔……主人的腿夹得好紧，我听见您急促的呼吸了，再坚持一下就好♡」"
          ]
        ],
        "warm": [
          [
            "「咳……压得稍微有点重了，不过只要您舒服，我还能继续舔下去。」"
          ]
        ],
        "resist": [
          [
            "「唔呜……别把我的脸按得死死的，至少留出一点换气的缝隙啊。」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「抓着我的头发把假阳具往喉咙深处送吗？呵呵，主人今天格外有兴致呢♡」",
          "{T}眼波柔和，放松喉口迎合着{P}扣紧后脑的动作，吞下硬质假具。"
        ],
        "love": [
          "「唔……假具顶得好深，但既然是主人想要，我会努力放松咽喉接住的♡」",
          "{T}轻扶住{P}的腰侧，忍住酸涩乖顺地配合着深浅抽送。"
        ],
        "warm": [
          "「唔咳……硬邦邦的假具一下子顶进来太深了，请稍微慢一点，我快呛到了。」",
          "{T}眼尾沁出湿润水光，却还是强忍不适没有推开。"
        ],
        "resist": [
          "「唔！咳……别按着我的头往嘴里硬塞这根假具，太硬了，喉咙发疼！」",
          "{T}用力抓紧{P}的手腕，被强硬顶入的假具逼得眼眶通红。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡假具撞到喉口时好有存在感……主人尽管按着我的头动腰吧，别客气♡」",
            "{T}纵容地敞开喉咙，津液顺着嘴角滑落，眼神却满是温柔笑意。"
          ],
          [
            "「连泪水都流出来了，主人是不是更有成就感了？再来深一点也无妨哦♡」"
          ]
        ],
        "love": [
          [
            "「唔……虽然假具又硬又顶喉咙，可看着主人满足的神情，我就什么委屈都没了♡」"
          ]
        ],
        "warm": [
          [
            "「咳嗯……我慢慢摸清换气的空隙了，您别一下子撞到底就行。」"
          ]
        ],
        "resist": [
          [
            "「唔呜……嘴角都酸了，拿根冰凉假物这样硬捅，你也太不讲道理了。」"
          ]
        ]
      }
    }
  },
  "123": {
    "female": {
      "first": {
        "lewd": [
          "「胸口贴着磨蹭，还要同时用舌尖伺候花核吗？呵呵，交给我来安排吧♡」",
          "{T}柔情地用双乳抵住{P}大腿内侧轻压，微微低头探出舌尖精准舔上敏感一点。"
        ],
        "love": [
          "「双乳的温软加上唇舌的服侍，希望主人能觉得双倍舒坦呢♡」",
          "{T}专注而体贴地配合着胸口起伏与舌尖轻舔，眼神始终带着暖意。"
        ],
        "warm": [
          "「既要用胸口贴着蹭，又要腾出嘴来舔……好，我把脖子探低一些试试。」",
          "{T}面颊泛红，笨拙却认真地同时用乳肉和舌尖侍奉。"
        ],
        "resist": [
          "「又要胸口贴上来，又要我伸舌头舔……你可真是寸步不让。」",
          "{T}咬了咬唇，颇为吃力地伏低身子照做。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「乳峰夹磨着腿心，舌尖再顺势一勾♡主人腰都软得快滑下去了呢。」",
            "{T}唇角弯弯，胸口与舌尖默契配合，把{P}侍奉得浑身轻颤。"
          ]
        ],
        "love": [
          [
            "「唔……蜜液沾在唇边和胸口上暖暖的，主人只需要闭眼享受就好♡」"
          ]
        ],
        "warm": [
          [
            "「这样上下一起伺候着，您是不是比刚才更放松些了？」"
          ]
        ],
        "resist": [
          [
            "「唔……脖子都酸了，胸口也湿透了，这样总该满足了吧。」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「用胸口夹紧假阳具，再顺便用舌头舔弄圆润的顶端吗？呵呵，真是会享福的主人♡」",
          "{T}托起柔软双乳裹紧假具，微微垂首，舌尖沿着露出的圆头轻轻打转。"
        ],
        "love": [
          "「把假具夹在乳沟里捂暖，再用唇舌细细亲吻前端……主人看着觉得欢喜吗♡」",
          "{T}眉眼温顺，胸口上下轻揉的同时不断舔湿假具顶端。"
        ],
        "warm": [
          "「双乳夹着这根假具，低头舔顶端倒是够得着……我试试看吧。」",
          "{T}抿唇托稳胸口，探出舌尖小心地舔过光滑圆头。"
        ],
        "resist": [
          "「夹着一根假物已经够羞人了，还要我低头去舔它的顶端……」",
          "{T}耳根赤红，极其不情愿地伸出舌尖轻碰了一下。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唾液顺着假具圆头流进乳沟里，滑溜溜的好顺手呢♡主人腰间一定麻酥酥的吧。」",
            "{T}熟练地加快双乳推拉，红唇时不时含住顶端轻吮。"
          ]
        ],
        "love": [
          [
            "「这样又夹又舔，假具底座蹭在您身上一定很舒服吧？我再多侍奉一会儿♡」"
          ]
        ],
        "warm": [
          [
            "「沾了津液之后顺滑多了，我照这样继续夹着舔，您别急。」"
          ]
        ],
        "resist": [
          [
            "「硬物在胸口里滑来滑去，还得低头舔它……真是受够你的恶趣味了。」"
          ]
        ]
      }
    }
  },
  "124": {
    "female": {
      "first": {
        "lewd": [
          "「想让我把舌头探进主人最深处吗？呵呵，请彻底放松腿根，交给我吧♡」",
          "{T}温柔地托住{P}臀瓣，将唇紧紧贴合上去，竭力伸长舌尖往湿润深处钻探。"
        ],
        "love": [
          "「只要主人想要，哪怕要我把脸埋得再深、把舌尖探得再彻底，我都愿意♡」",
          "{T}满怀爱意地贴紧{P}秘处，细致而深入地舔弄着每一寸柔软内壁。"
        ],
        "warm": [
          "「要舔到那么深的地方吗……我尽量把舌头伸进去，若是换气慢了请见谅。」",
          "{T}深吸一口气，双唇紧贴花唇，试探着将舌尖往深处送去。"
        ],
        "resist": [
          "「把我的脸按得这么深，连呼吸都困难了……呜，你稍微松开一点点手。」",
          "{T}满脸通红，被压得紧紧贴住{P}秘处，只能艰难地探舌应付。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡主人的深处又软又暖，紧紧裹着我的舌尖呢……我再往里探深一点好不好？」",
            "{T}彻底沉醉地埋首其间，舌尖在深处灵巧搅动，引得{P}连连轻颤。"
          ]
        ],
        "love": [
          [
            "「能用唇舌触碰到主人最隐秘的深处，我觉得满心都是蜜一样的甜意♡」"
          ]
        ],
        "warm": [
          [
            "「唔……深处收缩得这么紧，看来您已经很有感觉了，我继续贴着舔吧。」"
          ]
        ],
        "resist": [
          [
            "「咳……脸都快埋进去了，你别一直用力往下压呀。」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「想让我把这根假阳具一口气吞到喉咙最深处吗？呵呵，看好了哦主人♡」",
          "{T}放松下颌，将光滑的假具一寸寸吞入咽喉深处，直到鼻尖贴近腰间绑带。"
        ],
        "love": [
          "「硬邦邦的假具顶进喉咙是有点难受，可只要主人开心，我愿意为您试着全吞下去♡」",
          "{T}眼中含着温柔的泪光，忍住哽咽将假具稳稳含至深处。"
        ],
        "warm": [
          "「要把整根假具吞进喉咙吗……有点太硬了，请慢一点让我适应。」",
          "{T}紧皱着眉头，小心翼翼地一点点咽下冰凉的假物。"
        ],
        "resist": [
          "「唔咳！这么硬的假阳具怎么可能全吞进喉咙……快往外退一点！」",
          "{T}被顶得干呕了一声，眼角泛红地抵住{P}腰侧。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡整根假具都乖乖藏进我喉咙里了哦……鼻尖蹭在主人绑带上，真亲密呢♡」",
            "{T}温柔地眨着湿润眼眸，任由喉壁紧裹着光滑假具缓缓抽动。"
          ]
        ],
        "love": [
          [
            "「咳嗯……已经习惯这份深度了呢，只要主人轻轻抚摸我的头，我就不觉得辛苦♡」"
          ]
        ],
        "warm": [
          [
            "「唔……咽喉深处压得好满，稍微停一拍让我换口气，我再继续含进去。」"
          ]
        ],
        "resist": [
          [
            "「咳咳……硬质假具顶得咽喉发疼，你别每次都往最底处送。」"
          ]
        ]
      }
    }
  },
  "125": {
    "female": {
      "first": {
        "lewd": [
          "「一边用嘴侍奉主人的秘处，一边自己抚慰下面吗？呵呵，光是闻到您的味道我就已经湿透了呢♡」",
          "{T}温热地舔吻着{P}的花唇，另一只手早已探进自己腿间轻柔揉弄。"
        ],
        "love": [
          "「听着主人的轻喘，我这边也忍不住发烫了……请看着我一边伺候您一边自我安抚吧♡」",
          "{T}满眼眷恋地仰望{P}，舌尖勤快侍奉的同时，指尖在自己秘处缓缓滑动。"
        ],
        "warm": [
          "「还要我当着您的面自己摸下面吗……实在羞人，可手却停不下来了。」",
          "{T}羞红着脸一边轻舔{P}的秘处，一边怯怯地用指腹安抚自己。"
        ],
        "resist": [
          "「伺候你还不算，竟然还要我自己动手摸下面给你看……真是太坏心眼了。」",
          "{T}羞愤地抿着嘴，手指僵硬地探向自己腿间。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡舔着主人的花核，我自己的指尖也越揉越快了……咱们一起攀上顶峰好不好♡」",
            "{T}呼吸滚烫，唇舌与手指同步加速，眼底满是沉溺的温柔。"
          ]
        ],
        "love": [
          [
            "「能和主人同时感受这份甜美的颤栗，哪怕再羞人我也甘之如饴♡」"
          ]
        ],
        "warm": [
          [
            "「啊……自己一揉下面，舌尖就忍不住跟着发抖……对不起，我继续好好舔。」"
          ]
        ],
        "resist": [
          [
            "「唔……别一直盯着我下面的手看，我会分心的。」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「嘴里含着主人的假阳具，手还要在自己下面自慰吗？呵呵，我早就湿得一塌糊涂了♡」",
          "{T}含住假具顶端细细吮吸，修长的手指滑进自己腿间轻快揉搓。"
        ],
        "love": [
          "「含着主人的假具时心里满满的，手也不自觉探到下面去了呢♡请好好看着我吧。」",
          "{T}眼波含情地吞吐着光滑假具，另一只手顺从地安抚着自己发烫的秘处。"
        ],
        "warm": [
          "「一边舔这根假具，一边还要自己抚弄下面……实在让人顾此失彼呢。」",
          "{T}红着脸含住假具，手下生涩地揉捏着自己敏感的花唇。"
        ],
        "resist": [
          "「嘴里塞着假物，还要我自己摸下面取悦你……你真是毫无节制。」",
          "{T}满脸窘迫，只得含着假具僵硬地动起手指。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡假具在嘴里越含越顺滑，我下面也越揉越湿了呢……主人看得还尽兴吗♡」",
            "{T}边吞吐假具边轻哼，指尖在自己腿间带出细碎水声。"
          ]
        ],
        "love": [
          [
            "「只要主人觉得高兴，我这样含着假具自我安慰给您看，也觉得很甜蜜呢♡」"
          ]
        ],
        "warm": [
          [
            "「唔……手上一用力，嘴里差点没含稳假具……我放慢一点节奏吧。」"
          ]
        ],
        "resist": [
          [
            "「别一直盯着看呀……含着这东西自己摸下面已经够丢人了。」"
          ]
        ]
      }
    }
  },
  "126": {
    "female": {
      "first": {
        "lewd": [
          "「指尖和舌尖一起侍奉主人的秘处吗？呵呵，那我一定会把每一寸都照顾周全的♡」",
          "{T}轻柔地用指腹拨开{P}湿润的花唇揉捏，温热的舌尖同时缠上花核轻舔。"
        ],
        "love": [
          "「手口并用伺候主人，只要您觉得舒坦，让我怎么侍奉都乐意♡」",
          "{T}眉眼温厚，手指细细安抚着褶皱，双唇轻含花核温柔吮吸。"
        ],
        "warm": [
          "「手和嘴一起上阵吗……好，我把手指放轻些，免得弄疼您。」",
          "{T}小心翼翼地伸手轻揉，同时俯低头用舌尖轻扫。"
        ],
        "resist": [
          "「光用嘴还不够，还要我拿手一起揉……你真是不肯轻易放过我。」",
          "{T}无奈地轻叹一声，手指与舌尖略显笨拙地凑了上去。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「指腹揉着花唇，舌尖再轻轻一挑♡主人的腰一下子就软下来了呢，真可爱。」",
            "{T}含笑加快手口配合，蜜液沾湿了她的唇角与指尖。"
          ]
        ],
        "love": [
          [
            "「手心和唇间全是主人的温热……请安心放松，一切都交给我来照料♡」"
          ]
        ],
        "warm": [
          [
            "「手和舌头这样一轻一重配合着，您觉得还舒服吗？」"
          ]
        ],
        "resist": [
          [
            "「唔……手都沾湿了，这样认真侍奉总该让你满意了吧。」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「手握着假阳具根部揉搓，嘴里再含住圆润顶端舔吮吗？呵呵，我最拿手这种细活了♡」",
          "{T}玉手轻握住假具下半段上下套弄，红唇顺势包裹住前端细细舔吻。"
        ],
        "love": [
          "「手和嘴一起侍奉这根假具，底座传给主人的酥麻一定更清晰吧♡」",
          "{T}温柔地握紧假具晃动，舌尖沿着圆头耐心地画圈。"
        ],
        "warm": [
          "「一手握着假具，嘴里再舔前端……这样倒比光用嘴省力些。」",
          "{T}稳住假具根部轻轻推拉，同时低头用舌尖润湿顶端。"
        ],
        "resist": [
          "「对着一根冰凉假具还要手口并用……罢了，早点让你满意早点结束。」",
          "{T}轻蹙眉头，握住光滑假具勉强低头舔舐。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「手掌顺着假具往下按，嘴唇再紧含住圆头往外一吮♡主人的绑带都在跟着颤呢。」",
            "{T}手口默契交替，把光滑的假具侍奉得水亮滑腻。"
          ]
        ],
        "love": [
          [
            "「这样手口并用地服侍着，主人脸颊都染上红晕了呢♡我再多坚持一会儿。」"
          ]
        ],
        "warm": [
          [
            "「手下稳住底座，嘴里顺着圆头轻舔……您呼吸变得好软呢。」"
          ]
        ],
        "resist": [
          [
            "「唔……手酸了，假具也滑溜溜的，你别再催我加快了。」"
          ]
        ]
      }
    }
  },
  "127": {
    "female": {
      "first": {
        "lewd": [
          "「让我用力把主人的花核含紧吮吸吗？呵呵，请抓稳床单，别一下子软倒了哦♡」",
          "{T}双唇严丝合缝地贴紧{P}的花唇，凹陷双颊发出细碎水声，用力吮吸起来。"
        ],
        "love": [
          "「我会把力道拿捏得恰到好处，用双唇把主人的甜美全数吸吮出来♡」",
          "{T}深情地吻住{P}秘处，紧闭双唇带着轻柔却绵长的吸力缓缓吮动。"
        ],
        "warm": [
          "「要用这么大的吸力含住那里吗……我试着吸紧些，如果太刺激请拍拍我的肩。」",
          "{T}屏住呼吸贴紧双唇，小心地加重力道吮吸花核。"
        ],
        "resist": [
          "「吸得这么用力，发出这么羞人的声音……真是太不像话了。」",
          "{T}涨红了脸，勉强收紧双颊贴着秘处吸吮了一下。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡每用力吸一口，主人腿根就猛地收紧一下呢……蜜液越来越甜了♡」",
            "{T}眼角含笑，双颊微陷地持续吮吸，把{P}逗得浑身发软。"
          ]
        ],
        "love": [
          [
            "「只要主人喜欢，我就这样紧紧贴着您吮吸，直到您彻底满足为止♡」"
          ]
        ],
        "warm": [
          [
            "「吸得您腰都弓起来了……我稍微放缓一点，让您缓口气好不好？」"
          ]
        ],
        "resist": [
          [
            "「唔……嘴唇都吸麻了，你到底还要我吸多久才肯罢休。」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「让我双颊陷下去用力吮吸这根假阳具吗？呵呵，连腰间绑带都要被我吸得紧绷起来呢♡」",
          "{T}紧含住假具，双颊深陷地用力往外吮拉，借着吸力牵动底座反复磨蹭{P}的秘处。"
        ],
        "love": [
          "「虽然假具不会流出什么，可我用力一吸，底座就会紧贴着主人吧？我会卖力吮吸的♡」",
          "{T}温柔地收紧唇肉裹住光滑假具，发出清脆的吸吮声。"
        ],
        "warm": [
          "「对着假具用力吸……脸颊好酸，不过好像真的能让底座震动起来。」",
          "{T}抿紧嘴唇裹住假具，认真地往里吸气牵动。"
        ],
        "resist": [
          "「对着一根冰凉假物拼命吸气，脸颊都快抽筋了……真是胡闹。」",
          "{T}满脸无奈，勉强紧抿双唇对着假具吮吸了两口。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡用力吸紧再缓缓拔出，底座是不是正好压在主人最敏感的地方了♡」",
            "{T}熟练地鼓起吸力吞吐假具，眼底闪着温厚又促狭的笑意。"
          ]
        ],
        "love": [
          [
            "「看主人眯起眼睛的样子，就知道我这吸力刚刚好♡再让我多伺候几下吧。」"
          ]
        ],
        "warm": [
          [
            "「唔……吸得嘴角都沾满水渍了，您觉得底座传过去的劲道够不够？」"
          ]
        ],
        "resist": [
          [
            "「咳……脸颊实在酸得厉害，对着假阳具吸成这样也该够了吧。」"
          ]
        ]
      }
    }
  }
};

async function speak_rod_branch_K0(com, rod, target, target_name, player_name, rand_n, mark_first_played) {
  const entry = ROD_BRANCH_K0[com] && ROD_BRANCH_K0[com][rod];
  if (!entry) return 0;
  const slot = ROD_CFLAG_SLOT_K0[com];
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

async function kojo_message_com_0(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));

  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const player_name = chara_callname(era_flag.player); // %SAVESTR:PLAYER%
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  const scf = () => self_call_first(target); // %SELF_CALL_FIRST(TARGET)%
  // %阴核(TARGET)%：TALENT:122 则「阴茎」否则「阴核」
  const clitoris_word = (cid) =>
    (era.get(`talent:${cid}:122`) || 0) !== 0 ? '阴茎' : '阴核';
  const master_name = chara_name(0); // %NAME:MASTER%（MASTER 恒角色 0）
  const kojo = chara(target).kojo;

  // 死斗场中は専用口上
  if (era.get(`tequip:${target}:55`)) {
    await colosseum_kojo_0(rand);
    return 0;
  }
  // 助手が調教した時に口上をスキップする
  // 【2026-10-19 放行 COM47】拘束衣「穿上」路径的门要助手在场
  // （`com-sm.js:1819-1837`：`assiplay !== 0 && assi >= 1`），若在此一律早退，
  // 本函数末尾的 47 分支永远够不着。只对 47 放行，其余指令照旧静默。
  // （同款热修参 `kojo-k4-stoic.js:568-572`。）
  // 【2026-10-20 放行 COM60/65/66/68/71】这五条由**助手本人**执行：它们的 able
  // 全部要求 `player === assi`（`com-assistant.js` 的 able60:780 / able65:923 /
  // able66:943 / able68:958 / able71:1013）⇒ 执行时 ASSIPLAY **恒为 1**，
  // 若在此一律早退，`kojo_newplay_0` 给它们写的专属口上永远够不着。
  // 正文**没有**这五条的 `selectcom` 分支（全文件 0 处），且 `kojo_newplay_0`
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
  // 口塞着用時（SELECTCOM == 45 自己说话不算）
  if (era.get(`tequip:${target}:45`) && era_flag.selectcom !== 45) {
    return 0;
  }
  // 失神時（TFLAG:899）——跨域读属主 train 的一维门面
  if (game.train.失神) {
    return 0;
  }
  // 崩坏した場合（TALENT:9）——K0 把崩坏放在兽奸前
  if (era.get(`talent:${target}:9`) === 1) {
    return 0;
  }
  // 兽奸PLAY中は専用口上
  if (era.get(`tequip:${target}:89`) && (typeof selectcom !== "undefined" ? selectcom : era_flag.selectcom) != 89) {
    await dog_kojo_0(rand);
    return 0;
  }
  // 触手調教中（TEQUIP:90）
  // 【放行触手系 101-109】照 K4 的热修同款（`kojo-k4-stoic.js:568-570`）：
  // 触手系只在 TEQUIP:90 生效时才点得到（`com-tentacle.js` 的 able101-109 全
  // 判 `tequip:90`），若在此一律早退，下面那 102-109 九条分支**永远够不着**。
  // 【2026-10-20 放行 COM100】召唤/解除触手本体会置/清 `tequip:90`
  // （`com-tentacle.js:267-289` 的 `com100`）⇒ **召唤成功那一次** `tequip:90`
  // 已经置位，若这里从 101 才放行，`kojo_newplay_0` 里 COM100 那支
  // （台词写的是「缠上脚踝的触手」＝刚召唤）永远够不着。
  // 100 在正文**无** `selectcom` 分支（全文件 0 处）⇒ 放行不会重复出词。
  if (
    era.get(`tequip:${target}:90`) &&
    !((era_flag.selectcom >= 100 && era_flag.selectcom <= 109) || era_flag.selectcom == 208)
  ) {
    return 0;
  }

  // IF SELECTCOM == 0（爱抚）。其余指令分支随后续切片

  // —— 本项目新增 play（COM136–159）的 K0 专属口上 ——
  // 放在头部检查**之后**（助手调教/口塞/失神/崩坏/兽奸/触手的跳过照旧生效）、
  // 各指令分支**之前**。命中即出词并返回；不命中返回 0，正文原样继续。
  // 真身与阶梯见 `kojo/kojo-newplay-k0.js`。
  if (await kojo_newplay_0(rand_n)) {
    return 0;
  }

  // —— 原版指令的口上加厚层（K0 正文与 newplay 均未覆盖的指令；命中即接管）——
  if (await kojo_thicken_0(rand_n)) {
    return 0;
  }

  if (era_flag.selectcom === 0) {
    const mark = (i) => era.get(`mark:${target}:${i}`) || 0;

    // 初めて（CFLAG:301 == 0）
    if (kojo.爱抚 === 0 && allow_legacy_resist_first(target)) {
      // 屈服刻印Lv2以上
      if (mark(2) >= 2) {
        await era.printAndWait('「唔……我会老实的，别这样……嗯！」');
        await era.printAndWait(`${target_name}攥紧衣角，顺从地任由你的掌心游走过全身。`);
      } else {
        await era.printAndWait('「你的爱是虚假的。」');
        await era.printAndWait(`${target_name}紧锁眉头，下意识蜷缩起身体。`);
      }
      kojo.爱抚 = 1;
      return 0;
    }

    // 二回目以降

    // 淫乱（TALENT:76）
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.爱抚 <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「嗯……再多摸摸那里，别停下来……${heart(1)}」`);
      await era.printAndWait(`你的指尖才刚拂过敏感处，${target_name}便轻颤着把身子往你掌心贴了过来。`);
      kojo.爱抚 = 6;
    } else if (
      // 爱慕（TALENT:85）
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.爱抚 <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait('「再来……请再多碰碰我吧……！」');
      await era.printAndWait(
        `${target_name}红着耳根轻蹭你的掌心，主动迎合着${player_name}的抚摸。`,
      );
      kojo.爱抚 = 5;
    } else if (
      // 屈服刻印Lv3
      mark(2) === 3 &&
      (kojo.爱抚 <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait('「哈啊……唔……别再摸那里了……」');
      await era.printAndWait(`${target_name}紧闭双眼，唇间溢出急促而滚烫的喘息。`);
      kojo.爱抚 = 4;
    } else if (
      // 屈服刻印Lv2
      mark(2) === 2 &&
      (kojo.爱抚 <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait('「才不会……觉得舒服！绝对不会！」');
      await era.printAndWait(`${target_name}咬紧嘴唇扭着身子硬撑，肩头却在你的抚摸下一点点发软。`);
      kojo.爱抚 = 3;
    } else if (
      // それ以外（MARK:2 <= 1）
      mark(2) <= 1 &&
      (kojo.爱抚 <= 1 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait('「……好恶心。」');
      await era.printAndWait(`${target_name}偏过脸，重重叹了口气。`);
      kojo.爱抚 = 2;
    }
    return 0;
  }

  // IF SELECTCOM == 1（舔阴，CFLAG:302）
  if (era_flag.selectcom === 1) {
    // 初めて（CFLAG:302 == 0）

    if (kojo.舔阴 === 0 && allow_legacy_resist_first(target)) {
      // 处女（TALENT:0）
      if (era.get(`talent:${target}:0`) === 1) {
        await era.printAndWait('「你，你在舔哪里啊！」');
        await era.printAndWait(`${target_name}的私处仍带着青涩的处女清香，在你唇舌贴近时猛地绷紧。`);
      } else {
        await era.printAndWait('「请住手……别用嘴碰那种地方！」');
      }
      kojo.舔阴 = 1;
      return 0;
    }

    // 二回目以降

    // 淫乱（TALENT:76）
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.舔阴 <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「再来……请再多舔舔那里，溢出来的全喝下去也好……${heart(1)}」`,
      );
      await era.printAndWait(`温热的蜜液从${target_name}的秘缝间不断渗出，顺着你的唇舌滑落。`);
      kojo.舔阴 = 5;
    } else if (
      // 爱慕（TALENT:85）
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.舔阴 <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait('「那里……你会喜欢吗？要是能让你开心就好……♪」');
      await era.printAndWait(`${target_name}腼腆地弯起眼角，轻轻按住你的发顶，喉间逸出柔软的轻喘。`);
      kojo.舔阴 = 4;
    } else if (
      // 屈服刻印Lv3
      (era.get(`mark:${target}:2`) || 0) === 3 &&
      (kojo.舔阴 <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait('「唔……别这样……不要……」');
      await era.printAndWait(
        `${target_name}嘴上轻声推拒，双腿却老老实实地敞开，任由你的舌尖细细勾弄。`,
      );
      kojo.舔阴 = 3;
    } else if (
      // それ以外（屈服刻印Lv3未満）
      kojo.舔阴 <= 1 ||
      game.kojo.口上开关 === 2
    ) {
      await era.printAndWait('「这么不洁的地方，你竟然也……」');
      kojo.舔阴 = 2;
    }
    return 0;
  }

  // IF SELECTCOM == 2（肛门爱抚，CFLAG:303）
  if (era_flag.selectcom === 2) {
    const train = chara(target).train;

    const a_insensible = era.get(`talent:${target}:105`);
    const a_sense = era.get(`abl:${target}:3`) || 0;

    // 初めて（CFLAG:303 == 0，WO-CF-16 补齐 5 态初回，保留原 resist）
    if (kojo.肛门爱抚 === 0) {
      mark_first_played();
      const k0_m2 = era.get(`mark:${target}:2`) || 0;
      const k0_m3 = era.get(`mark:${target}:3`) || 0;
      const k0_married =
        (era.get(`cflag:${target}:609`) || 0) !== 0 ||
        (era.get(`talent:${target}:157`) || 0) !== 0;
      if (era.get(`talent:${target}:76`) === 1 && k0_m3 < 2) {
        await era.printAndWait(
          `「魔王大人想碰后面吗？好呀，只要能让您舒心，这里我也为您放松开来${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}弯起眉眼柔顺一笑，主动伏低腰身，迎向你探去的指尖。`,
        );
      } else if ((era.get(`talent:${target}:85`) === 1 || k0_married) && k0_m3 < 2) {
        await era.printAndWait(
          `「后面还是头一回被人这样碰，说不害羞是假的……可既然是魔王大人，我愿意把这里也托付给您。」`,
        );
        await era.printAndWait(
          `${target_name}耳尖泛红，却没有躲开，只轻轻握住你的手背，柔声补了一句。`,
        );
        await era.printAndWait(
          `「请慢一点，轻一点，我会乖乖配合的${heart(1)}」`,
        );
      } else if (k0_m2 >= 2 && k0_m3 < 2) {
        await era.printAndWait(
          `「连后面也要碰吗……那里我实在没有经验，难免会紧张，能别太急吗？」`,
        );
        await era.printAndWait(
          `${target_name}抿紧唇瓣微微颤了颤，紧绷的肩头却还是顺着你的掌心一点点松了下来。`,
        );
      } else if (has_body_gap(target, 2)) {
        await era.printAndWait(
          `「别的地方都让你弄得发软了，可后面还从未被人碰过……能不能先缓一缓？」`,
        );
        await era.printAndWait(
          `${target_name}本已被先前的爱抚撩得浑身无力，指腹刚贴上陌生的后庭，脊背便猛地一僵。`,
        );
      } else {
        await era.printAndWait('「住手！真，真是难以置信！」');
      }
      kojo.肛门爱抚 = 1;
      return 0;
    }

    // 二回目以降
    // P = PALAM:3 + UP:3

    const p = train.润滑 + train.润滑增量;

    // 淫乱+润滑Lv2以上
    if (
      era.get(`talent:${target}:76`) === 1 &&
      p >= PALAMLV[2] &&
      (kojo.肛门爱抚 <= 6 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……好深！再来，再往里面抠弄吧！」`);
      // A感覚Lv3以上＋A鈍感
      if (a_sense >= 3 && a_insensible) {
        await era.printAndWait(
          `曾一度迟钝的后庭已被彻底唤醒，${target_name}顺从地放松褶皱，微微张开迎纳你的手指。`,
        );
      }
      await era.printAndWait(`${target_name}随着指尖在后穴深处的搅动，控制不住地发出甜腻的娇喘。`);
      kojo.肛门爱抚 = 7;
    } else if (
      // 淫乱+润滑Lv2未満
      era.get(`talent:${target}:76`) === 1 &&
      p < PALAMLV[2] &&
      (kojo.肛门爱抚 <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「唔……明明还不够湿润，可被你这样摩挲也好舒服${heart(1)}」`,
      );
      // A感覚Lv3以上＋A鈍感
      if (a_sense >= 3 && a_insensible) {
        await era.printAndWait(
          `${target_name}的后庭早已被开发得十分敏感，即便润滑不足，仍贪恋地咬住你的指节轻轻颤动。`,
        );
      }
      kojo.肛门爱抚 = 6;
    } else if (
      // 爱慕+润滑Lv2以上
      era.get(`talent:${target}:85`) === 1 &&
      p >= PALAMLV[2] &&
      (kojo.肛门爱抚 <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait('「请，请再多疼爱一下后面吧……！」');
      // A感覚Lv3以上＋A鈍感
      if (a_sense >= 3 && a_insensible) {
        await era.printAndWait(
          `原本迟钝的后庭如今已完全敞开，${target_name}随着你的手指进出而微微舒张。`,
        );
      }
      await era.printAndWait(
        `每当你的指尖在后穴深处轻按，${target_name}便羞怯地埋下脸，发出压抑不住的轻吟。`,
      );
      kojo.肛门爱抚 = 5;
    } else if (
      // 爱慕+润滑Lv2未満
      era.get(`talent:${target}:85`) === 1 &&
      p < PALAMLV[2] &&
      (kojo.肛门爱抚 <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait('「突，突然往那里伸进来，太让人害羞了……！」');
      // A感覚Lv3以上＋A鈍感
      if (a_sense >= 3 && a_insensible) {
        await era.printAndWait(
          `即便还不够湿润，被彻底开发过的后庭仍在你的指腹下泛起细密的酥麻，令${target_name}不由自主地轻颤。`,
        );
      }
      kojo.肛门爱抚 = 4;
    } else if (
      // 润滑Lv2以上＋A感覚Lv3以上
      p >= PALAMLV[2] &&
      a_sense >= 3 &&
      (kojo.肛门爱抚 <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「怎么会这样……${sc()}的后面居然……唔，别再按那里了！」`);
      // A感覚Lv3以上＋A鈍感
      if (a_sense >= 3 && a_insensible) {
        await era.printAndWait(
          `起初几乎毫无知觉的地方，如今竟敏感至此，在你的指尖下微微张合。`,
        );
      }
      await era.printAndWait(`${target_name}双颊潮红，在后庭传来的陌生快感里失了神。`);
      kojo.肛门爱抚 = 3;
    } else if (
      // それ以外（爱無し、润滑Lv2未満、A感覚Lv3未満）
      kojo.肛门爱抚 <= 1 ||
      game.kojo.口上开关 === 2
    ) {
      await era.printAndWait('「别碰那里……够了，快住手！」');
      // A鈍感
      if (a_insensible) {
        await era.printAndWait(`${target_name}尚且迟钝的后庭经不住反复摩擦，很快便微微发红肿胀。`);
      }
      kojo.肛门爱抚 = 2;
    }
    return 0;
  }

  // IF SELECTCOM == 3（自慰，CFLAG:304）
  if (era_flag.selectcom === 3) {
    const masturbation_addiction = era.get(`abl:${target}:31`) || 0;
    const filming = era.get(`tequip:${target}:53`);
    const has_penis =
      era.get(`talent:${target}:122`) || era.get(`talent:${target}:121`);

    // 初めて（CFLAG:304 == 0）
    if (kojo.自慰 === 0) {
      mark_first_played();
      // 爱＆淫乱
      if (
        era.get(`talent:${target}:85`) === 1 ||
        era.get(`talent:${target}:76`) === 1
      ) {
        await era.printAndWait('「嗯……既然你想看，就请好好看着我吧……♪」');
      } else {
        await era.printAndWait('「你简直……是恶魔。」');
        await era.printAndWait(`${target_name}眼眶泛红，强忍着泪水，屈辱地挪动着发颤的手指。`);
      }
      kojo.自慰 = 1;
      return 0;
    }

    // 二回目以降

    // 淫乱＋处女
    if (
      era.get(`talent:${target}:76`) === 1 &&
      era.get(`talent:${target}:0`) === 1 &&
      (kojo.自慰 <= 8 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「主人……快把${sc()}这层多余的处女膜夺走吧，求你了！」`,
      );
      await era.printAndWait(
        `「不管什么都好……请狠狠地把${sc()}里面填满吧！」`,
      );
      await era.printAndWait(
        `${target_name}脸上潮红一片，昔日圣女的清纯端庄已荡然无存。`,
      );
      kojo.自慰 = 9;
    } else if (
      // 淫乱＋自慰中毒Lv3以上
      era.get(`talent:${target}:76`) === 1 &&
      masturbation_addiction >= 3 &&
      (kojo.自慰 <= 7 || game.kojo.口上开关 === 2)
    ) {
      // 撮影中
      if (filming) {
        // 同一行输出：PRINTFORM、鸡鸡分档
        // 与收尾都不换行（#624）
        await era.printAndWait(
          // eslint-disable-next-line no-irregular-whitespace -- 台词含全角空格
          `「快看呀${heart(1)}这根鼓胀挺立的` +
            (has_penis ? '肉棒' : '假肉棒') +
            `${heart(1)}」`,
        );
        await era.printAndWait(
          `「${sc()}今天也很有精神哦，大家就一起看着我做舒服的事吧${heart(1)}」`,
        );
      } else if (rand_n(3) === 0) {
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「里面好热……唔……脑袋都要轻飘飘地飞起来了${heart(1)}」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait('「平时一个人是怎么慰藉自己的……现在就全部做给你看吧。」');
      } else {
        await era.printAndWait(
          `「唔……手指一搅进去，里面的蜜汁就止不住地往外流呢${heart(1)}」`,
        );
      }
      kojo.自慰 = 8;
    } else if (
      // 淫乱＋自慰中毒Lv3未満
      era.get(`talent:${target}:76`) === 1 &&
      masturbation_addiction < 3 &&
      (kojo.自慰 <= 6 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「明明就在主人眼前……卖力做给你看之后，能赏我你的那根吗${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          '「唔……对不起，手指根本停不下来……下面已经湿透了！」',
        );
      }
      kojo.自慰 = 7;
    } else if (
      // 爱＋处女
      era.get(`talent:${target}:85`) === 1 &&
      era.get(`talent:${target}:0`) === 1 &&
      (kojo.自慰 <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        '「请看……我在替主人照料着专属于你的地方……！」',
      );
      await era.printAndWait(
        `「唔……连深处那层薄膜，都好像在跟着一起轻轻发颤呢……${heart(1)}」`,
      );
      kojo.自慰 = 6;
    } else if (
      // 爱＋自慰中毒Lv3以上
      era.get(`talent:${target}:85`) === 1 &&
      masturbation_addiction >= 3 &&
      (kojo.自慰 <= 4 || game.kojo.口上开关 === 2)
    ) {
      // 撮影中
      if (filming) {
        // 与上一支同型：PRINTFORM + 鸡鸡分档 + PRINTFORMW 收行（#624）
        await era.printAndWait(
          // eslint-disable-next-line no-irregular-whitespace -- 台词含全角空格
          '「看见了吗？♪这根挺得满满的' +
            (has_penis ? '肉棒……' : '假肉棒') +
            '♪」',
        );
        await era.printAndWait(
          `「${sc()}啊，只要心里装着对你的爱，就算在大家面前也不觉得害羞了……♪」`,
        );
      } else if (rand_n(3) === 0) {
        await era.printAndWait('「好舒服……啊，真的太舒服了！」');
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          // eslint-disable-next-line no-irregular-whitespace -- 台词含全角空格
          `「看吧，看看这么不知廉耻的${sc()}……求你，再多看看我吧！」`,
        );
      } else {
        await era.printAndWait('「光靠自己……完全不够呢，我还是更想要你的怀抱……♪」');
      }
      kojo.自慰 = 5;
    } else if (
      // 爱＋自慰中毒Lv3未満
      era.get(`talent:${target}:85`) === 1 &&
      masturbation_addiction < 3 &&
      (kojo.自慰 <= 3 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait('「被你这样盯着看，虽然很害羞，可心里却暖融融的，好舒服！」');
      } else {
        await era.printAndWait('「哈啊……不行，被你看着，手指越来越快了……」');
      }
      kojo.自慰 = 4;
    } else if (
      // 屈服刻印Lv3+自慰中毒Lv1以上
      (era.get(`mark:${target}:2`) || 0) === 3 &&
      masturbation_addiction >= 1 &&
      (kojo.自慰 <= 2 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「如果这是你希望的……我会照做的。」`);
      } else {
        await era.printAndWait('「明白了……我照你说的做就是了。」');
      }
      kojo.自慰 = 3;
    } else if (kojo.自慰 <= 1 || game.kojo.口上开关 === 2) {
      // それ以外（爱無し、自慰中毒Lv1未満）
      if (rand_n(2) === 0) {
        await era.printAndWait('「太难为情了……」');
      } else {
        await era.printAndWait('「真讨厌……」');
      }
      kojo.自慰 = 2;
    }
    return 0;
  }

  // IF SELECTCOM == 5（胸爱抚，CFLAG:306）
  if (era_flag.selectcom === 5) {
    const milk_body =
      era.get(`talent:${target}:130`) === 1 &&
      (era.get(`palam:${target}:5`) || 0) > PALAMLV[3] &&
      !era.get(`tequip:${target}:16`) &&
      !era.get(`tequip:${target}:15`);
    const b_insensible = era.get(`talent:${target}:107`);
    const b_sense = era.get(`abl:${target}:1`) || 0;

    // 初めて（CFLAG:306 == 0）
    if (kojo.胸爱抚 === 0) {
      mark_first_played();
      // 母乳体质
      if (milk_body) {
        // 爱＆淫乱
        if (
          era.get(`talent:${target}:85`) === 1 ||
          era.get(`talent:${target}:76`) === 1
        ) {
          await era.printAndWait(
            `「请吸吧……${sc()}的胸口胀得厉害，请尽管品尝我的母乳吧${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            '「唔……别吸那里！快停下……别这样吸啊！」',
          );
          // B鈍感
          if (b_insensible) {
            await era.printAndWait(
              `${target_name}尚且迟钝的乳尖禁不住反复吮吸，很快被刺激得微微红肿。`,
            );
          }
        }
      } else if (
        // 爱＆淫乱
        era.get(`talent:${target}:85`) === 1 ||
        era.get(`talent:${target}:76`) === 1
      ) {
        await era.printAndWait('「你想怎么揉都可以，请随心所欲吧……♪」');
      } else {
        await era.printAndWait('「住手，你这个变态！」');
        // B鈍感
        if (b_insensible) {
          await era.printAndWait(
            `${target_name}迟钝的乳尖在反复吮弄下渐渐充血红肿。`,
          );
        }
      }
      kojo.胸爱抚 = 1;
      return 0;
    }

    // 二回目以降
    // 母乳体质
    if (milk_body) {
      // 淫乱
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.胸爱抚 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「主人，请再用力吸吧……胸口一被含住，全身都要酥麻得受不了了${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}浑身细细痉挛，不断向${player_name}口中涌出温热的母乳，整个人沉溺在快感里。`,
        );
        kojo.胸爱抚 = 5;
      } else if (
        // 爱慕
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.胸爱抚 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「主人，请再多喝一些吧……喝了${sc()}的奶，就能好好打起精神了${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}眉眼柔和得像位慈母，一边微笑着看${player_name}吮吸乳尖，一边轻轻抚摸你的发顶。`,
        );
        kojo.胸爱抚 = 4;
      } else if (
        // B感覚Lv3以上
        b_sense >= 3 &&
        (kojo.胸爱抚 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          '「唔……别这样一直吸啊……那，那本来是给小宝宝留着的……♪」',
        );
        await era.printAndWait(
          `每当温热的乳汁从乳尖溢出，${target_name}的呼吸便乱上一分，不由自主地沉入绵密的愉悦里。`,
        );
        kojo.胸爱抚 = 3;
      } else if (kojo.胸爱抚 <= 1 || game.kojo.口上开关 === 2) {
        // それ以外
        await era.printAndWait(
          '「饶了我吧！别再吸胸口了……奶水都要止不住了！」',
        );
        await era.printAndWait(
          `温热的母乳顺着${target_name}的乳尖不断涌出，炙热的酥麻顺着胸口蔓延开来。`,
        );
        kojo.胸爱抚 = 2;
      }
    } else if (
      // 淫乱
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.胸爱抚 <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「再来……就算有点疼，也被你揉得好舒服……${heart(1)}」`,
      );
      // B感覚Lv3以上＋B鈍感
      if (b_sense >= 3 && b_insensible) {
        await era.printAndWait(
          `${target_name}原本迟钝的乳头已被彻底开发，一含进嘴里轻舔便迅速挺立起来。`,
        );
      }
      kojo.胸爱抚 = 5;
    } else if (
      // 爱慕
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.胸爱抚 <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「你的手好暖和……这样被捧着，好舒服啊……${heart(1)}」`);
      // B感覚Lv3以上＋B鈍感
      if (b_sense >= 3 && b_insensible) {
        await era.printAndWait(
          `指腹与舌尖交替轻挑胸前红豆，${target_name}曾经迟钝的乳头早已敏锐非凡，胀鼓鼓地彻底挺立起来。`,
        );
      }
      kojo.胸爱抚 = 4;
    } else if (
      // B感覚Lv3以上
      b_sense >= 3 &&
      (kojo.胸爱抚 <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait('「那里……好有感觉，好舒服……」');
      // B感覚Lv3以上＋B鈍感
      if (b_sense >= 3 && b_insensible) {
        await era.printAndWait(
          `指尖刚夹住挺立的乳尖轻捻，${target_name}已被开发透彻的乳头便迅速充血发硬。`,
        );
      }
      kojo.胸爱抚 = 3;
    } else if (kojo.胸爱抚 <= 1 || game.kojo.口上开关 === 2) {
      // それ以外
      await era.printAndWait('「这么用力揉，很疼的……唔。」');
      // B鈍感
      if (b_insensible) {
        await era.printAndWait(`${target_name}迟钝的乳头被反复揉捏，很快泛起红肿。`);
      }
      kojo.胸爱抚 = 2;
    }
    return 0;
  }

  // IF SELECTCOM == 6（接吻，CFLAG:307）
  if (era_flag.selectcom === 6) {
    const hometown_lover = era.get(`talent:${target}:317`) === 4;
    const first_kiss = game.train.初吻与自我口上;
    const master_play =
      !era_flag.assiplay &&
      !era.get(`tequip:${target}:89`) &&
      !era.get(`tequip:${target}:90`);

    // 初吻（CFLAG:307 == 0 && TFLAG:13）
    if (kojo.接吻 === 0 && first_kiss) {
      // 淫乱かつ主人
      if (era.get(`talent:${target}:76`) === 1 && master_play) {
        await era.printAndWait(
          `「嗯……啾……哈啊……${heart(1)}」`,
        );
        await era.printAndWait(
          `明明是初吻，${target_name}却带着难以想象的热情，主动迎上${master_name}的唇舌缠绵不休。`,
        );
        await era.printAndWait(
          `「再来……早该这样了，呐，再多吻我一会儿吧${heart(1)}」`,
        );
        if (hometown_lover) {
          await era.printAndWait(
            `沉溺在吻中痴痴微笑的${target_name}，脑海里早已没有故乡恋人的影子了吧。`,
          );
        }
      } else if (era.get(`talent:${target}:85`) === 1 && master_play) {
        // 爱かつ主人
        await era.printAndWait(
          `「嗯……那，那个……这是${sc()}的初吻，所以……」`,
        );
        await era.printAndWait(`${target_name}微微低头，耳根透红，神情满是局促与羞怯。`);
        await era.printAndWait(
          `「啊哈哈……${heart(1)}……那个，你可要负起责任哦？」`,
        );
        if (hometown_lover) {
          await era.printAndWait(
            `这样温柔微笑着的${target_name}，心里恐怕早已忘了故乡的恋人吧。`,
          );
        }
      } else if (has_body_gap(target, 6)) {
        await era.printAndWait(
          `「别的地方都被你占尽了便宜，连我一直珍藏的初吻也要这样夺走吗……至少，请温柔一点。」`,
        );
        await era.printAndWait(
          `${target_name}眼眶微润，本想轻推开你，发软的指尖搭上你胸口时却失了力气，只能微颤着仰起脸。`,
        );
        if (hometown_lover) {
          await era.printAndWait('（对不起……真的对不起……）');
          await era.printAndWait(`${target_name}想起故乡的恋人，眼角悄然滑落泪水。`);
        }
      } else {
        // それ以外
        await era.printAndWait(`「唔……${sc()}的第一次……就这样被你夺走了吗！」`);
        await era.printAndWait(
          `${player_name}饶有兴味地细细品味着${target_name}微颤的双唇。`,
        );
        if (hometown_lover) {
          await era.printAndWait('（对不起……真的对不起……）');
          await era.printAndWait(`${target_name}想起故乡的恋人，眼角悄然滑落泪水。`);
        }
      }
      kojo.接吻 = 1;
      return 0;
    }

    // （調教では）初めて（CFLAG:307 == 0）
    if (kojo.接吻 === 0) {
      mark_first_played();
      // 淫乱
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「嗯……啾……哈啊，不够……我还想再多吻一会儿${heart(1)}」`,
        );
        if (hometown_lover) {
          await era.printAndWait(
            `沉醉在热吻中的${target_name}，此刻脑海里早已没有故乡恋人的位置了吧。`,
          );
        }
      } else if (era.get(`talent:${target}:85`) === 1) {
        // 爱慕
        await era.printAndWait(
          '「嗯……哈啊，能感觉到你的心意……那个，可以再来一次吗？」',
        );
        if (hometown_lover) {
          await era.printAndWait(
            `露出这般温柔笑意的${target_name}，心里早已放下了故乡的恋人吧。`,
          );
        }
      } else if (has_body_gap(target, 6)) {
        await era.printAndWait(
          `「明明别的地方都被你欺负得够呛了，连双唇也要这样毫无防备地交给你吗……」`,
        );
        await era.printAndWait(
          `${target_name}羞赧地垂下眼睫，微热的唇瓣在你的逼近下轻轻发颤，终究没有偏过头去。`,
        );
        if (hometown_lover) {
          await era.printAndWait('（对不起……真的对不起……）');
          await era.printAndWait(`${target_name}想起故乡的恋人，眼角悄然滑落泪水。`);
        }
      } else {
        // それ以外
        await era.printAndWait('「唔！放开……你太卑鄙了……」');
        if (hometown_lover) {
          await era.printAndWait('（对不起……真的对不起……）');
          await era.printAndWait(`${target_name}想起故乡的恋人，眼角悄然滑落泪水。`);
        }
      }
      kojo.接吻 = 1;
      return 0;
    }

    // 二回目以降
    // 淫乱
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.接吻 <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「嗯……啾……请再吻深一点，别松开我${heart(1)}」`,
      );
      kojo.接吻 = 5;
    } else if (
      // 爱慕
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.接吻 <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        '「哈啊……喜欢，好喜欢……不，我只是说喜欢接吻而已……♪」',
      );
      await era.printAndWait(
        `${player_name}顺着${target_name}的心意，一次次温柔地吻上她的唇。`,
      );
      kojo.接吻 = 4;
    } else if (
      // 顺从Lv2以上
      (era.get(`abl:${target}:10`) || 0) >= 2 &&
      (kojo.接吻 <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `${maybe_opener('lashes', target, 0.15)}「嗯……哈啊……这样，就可以了吗？……唔，别再探进来了！」`,
      );
      kojo.接吻 = 3;
    } else if (kojo.接吻 <= 1 || game.kojo.口上开关 === 2) {
      // それ以外
      await era.printAndWait('「唔……够了。」');
      await era.printAndWait(`${target_name}偏头避开你的唇，羞恼地躲闪着视线。`);
      kojo.接吻 = 2;
    }
    return 0;
  }

  // IF SELECTCOM == 169（自己扒开后穴，CFLAG:340）
  if (era_flag.selectcom === 169) {
    // 初めて（CFLAG:340 == 0）
    if (kojo.自己扒开后穴 === 0) {
      mark_first_played();
      // 淫乱
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「好的，后面也打开给主人看……${sc()}这里被你这样盯着，都开始发热了呢${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}主动把腰往你这边送来，用指尖缓缓将后穴掰开。`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        // 爱慕
        await era.printAndWait(
          '「既然是主人的要求……后面我也会乖乖掰开的，只是，还是好害羞……」',
        );
        await era.printAndWait(
          `${target_name}红着脸垂下目光，还是老老实实地将后穴一点点分开给你看。`,
        );
      } else if (has_body_gap(target, 169)) {
        await era.printAndWait(
          `「前面都被你看清了也就罢了，连从未示人的后面也要我亲手分开给你看吗……太让人难为情了。」`,
        );
        await era.printAndWait(
          `${target_name}双颊飞红，微颤的指尖停在臀瓣边缘犹豫片刻，终究还是顺从地轻轻撑开了一点。`,
        );
      } else {
        // それ以外（爱無し）
        await era.printAndWait('「后，后面……连那种地方也要……非看不可吗……」');
        await era.printAndWait(
          `${target_name}微微抖着肩膀，手指在后庭边缘局促地徘徊着。`,
        );
      }
      // CFLAG:TARGET:340（槽位见 `facade/chara-kojo.js` 的 自己扒开后穴）
      kojo.自己扒开后穴 = 1;
      return 0;
    }

    // 二回目以降
    // 淫乱
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.自己扒开后穴 <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「啊哈……主人真是喜欢看这里呢。那就请好好多看一会儿吧${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}大大方方地掰开后穴，腰肢还悄悄往你这边送了上来。`,
      );
      kojo.自己扒开后穴 = 5;
    } else if (kojo.自己扒开后穴 <= 3 || game.kojo.口上开关 === 2) {
      // 爱慕
      if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait('「被主人这样盯着看，后面就止不住地发抖……真是奇怪的感觉……」');
        await era.printAndWait(
          `${target_name}强忍着羞耻，红着耳根把后穴掰得更开了一些。`,
        );
      } else {
        // それ以外
        await era.printAndWait('「唔……又，又要看吗？别凑得那么近看啊……」');
        await era.printAndWait(`${target_name}屏住呼吸勉强掰开后穴，脊背已经沁出一层薄汗。`);
      }
      kojo.自己扒开后穴 = 5;
    }
    return 0;
  }

  // IF SELECTCOM == 7（自己扒开，CFLAG:308）
  if (era_flag.selectcom === 7) {
    // 初めて（CFLAG:308 == 0）
    if (kojo.自己扒开 === 0) {
      mark_first_played();
      // 淫乱
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「好的，已经张开了哦${heart(1)}……你看，${sc()}这里因为太想要主人的东西，早就湿漉漉地敞开着了${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        // 爱慕
        await era.printAndWait(
          '「虽，虽然很害羞……但既然是主人的吩咐……唔，讨厌，爱液都流出来了……」',
        );
      } else {
        // それ以外（爱無し）
        await era.printAndWait('「唔……这么做，是不对的……」');
      }
      kojo.自己扒开 = 1;
      return 0;
    }

    // 二回目以降

    // 淫乱
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.自己扒开 <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「主人，请再往里面看仔细些吧……这里早就迫不及待想被你填满了呢${heart(1)}」`,
      );
      kojo.自己扒开 = 5;
    } else if (
      // 爱慕
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.自己扒开 <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「别老是这么盯着里面看呀……一被主人注视着，${scf()}，${sc()}就控制不住地发软，整个人都要变得奇怪了……」`,
      );
      kojo.自己扒开 = 4;
    } else if (
      // 露出癖Lv3以上
      (era.get(`abl:${target}:17`) || 0) >= 3 &&
      (kojo.自己扒开 <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait('「唔……只是被你看着，那里就一阵阵发烫……」');
      kojo.自己扒开 = 3;
    } else if (kojo.自己扒开 <= 1 || game.kojo.口上开关 === 2) {
      // それ以外（爱無し、露出癖Lv3未満）
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「求你了……别再看了，不要盯着那种地方看……」`);
      kojo.自己扒开 = 2;
    }
    return 0;
  }

  // IF SELECTCOM == 8（插入手指，CFLAG:309）
  if (era_flag.selectcom === 8) {
    const v_sense = era.get(`abl:${target}:2`) || 0;
    const v_insensible = era.get(`talent:${target}:103`) === 1;

    // 初めて（CFLAG:309 == 0）
    if (kojo.插入手指 === 0) {
      mark_first_played();
      // 淫乱
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「嗯……再往里面探深一点，尽情疼爱${sc()}的深处吧${heart(1)}」`,
        );
      } else if (
        // 屈服刻印Lv3+爱
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        era.get(`talent:${target}:85`) === 1
      ) {
        await era.printAndWait('「好，好的……我会乖乖承受的，请再往里面一点……」');
        await era.printAndWait('「唔……没事的，我还撑得住……嗯……♪」');
      } else {
        // それ以外
        await era.printAndWait('「唔……住手，快把手指拿出去！」');
        // V鈍感
        if (v_insensible) {
          await era.printAndWait(
            `${target_name}的秘处本就迟钝，异物探入只带来生涩的滞痛，令她皱眉低声呻吟。`,
          );
        }
      }
      kojo.插入手指 = 1;
      return 0;
    }

    // 二回目以降
    // 淫乱
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.插入手指 <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait('「再来，再往深处搅动吧！把里面弄得湿透吧！」');
      // V感覚Lv3以上＋V鈍感
      if (v_sense >= 3 && v_insensible) {
        await era.printAndWait(
          `${target_name}轻轻一颤，往日迟钝的感觉早已褪去，贪婪地裹住${player_name}的指节迎合着每一次抽动。`,
        );
      }
      kojo.插入手指 = 5;
    } else if (
      // 爱＋屈服刻印Lv3
      era.get(`talent:${target}:85`) === 1 &&
      (era.get(`mark:${target}:2`) || 0) === 3 &&
      (kojo.插入手指 <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        '「嗯……主人的手指好温柔……呀！那里，不行！」',
      );
      await era.printAndWait('「你……你真爱欺负人……唔！」');
      // V感覚Lv3以上＋V鈍感
      if (v_sense >= 3 && v_insensible) {
        await era.printAndWait(
          `指腹紧贴着敏感的前壁来回轻刮，${target_name}早已褪去迟钝的秘穴温顺地收紧，全盘接纳了${player_name}的爱抚。`,
        );
      }
      kojo.插入手指 = 4;
    } else if (
      // 屈服刻印Lv3
      (era.get(`mark:${target}:2`) || 0) === 3 &&
      (kojo.插入手指 <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        '「我不会反抗的，所以请温柔一点……唔，别按那里！」',
      );
      // V感覚Lv3以上＋V鈍感
      if (v_sense >= 3 && v_insensible) {
        await era.printAndWait(
          `指腹顺着软肉轻轻勾弄，${target_name}被开发透彻的私处涌出热流，令她克制不住地微微挺腰。`,
        );
      }
      kojo.插入手指 = 3;
    } else if (kojo.插入手指 <= 1 || game.kojo.口上开关 === 2) {
      // それ以外
      await era.printAndWait(
        `「住手……就算你这么折磨${sc()}，我也绝不会……唔！」`,
      );
      // V鈍感
      if (v_insensible) {
        await era.printAndWait(
          `手指在湿热的秘穴内弯曲抠弄，因私处尚且迟钝，每一次摩擦都让${target_name}痛得蹙眉闷哼。`,
        );
      }
      kojo.插入手指 = 2;
    }
    return 0;
  }

  // IF SELECTCOM == 9（舔肛，CFLAG:310）
  if (era_flag.selectcom === 9) {
    const a_sense = era.get(`abl:${target}:3`) || 0;
    const a_insensible = era.get(`talent:${target}:105`) === 1;

    // 初めて（CFLAG:310 == 0）
    if (kojo.舔肛 === 0) {
      mark_first_played();
      // 淫乱
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「呀……连那种地方也被你用舌头舔了……唔，还要，请再多舔舔那里……」`,
        );
        // A感覚Lv3以上＋A鈍感
        if (a_sense >= 3 && a_insensible) {
          await era.printAndWait(
            `${target_name}被彻底开发过的后庭经不住${player_name}的舌尖挑弄，喉间逸出绵软甜腻的喘息。`,
          );
        }
      } else if (era.get(`talent:${target}:85`) === 1) {
        // 爱慕
        await era.printAndWait(
          '「那，那里太脏了……好羞人，请停下来吧……唔。」',
        );
        // A感覚Lv3以上＋A鈍感
        if (a_sense >= 3 && a_insensible) {
          await era.printAndWait(
            `你托住臀瓣将舌尖抵上后穴轻舔，被开发得敏感异常的褶皱猛地一缩，${target_name}压抑不住地轻喘出声。`,
          );
        }
      } else {
        // それ以外（爱無し）
        await era.printAndWait('「噫！那种地方怎么能用嘴碰……快停下！」');
        // A鈍感
        if (a_insensible) {
          await era.printAndWait(
            `不知是羞耻还是异样感太过强烈，被舔舐后庭的${target_name}陡然发出一声短促的惊呼。`,
          );
        }
      }
      kojo.舔肛 = 1;
      return 0;
    }

    // 二回目以降
    // 淫乱
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.舔肛 <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「嗯……主人，请再用舌尖往里面钻吧……好舒服${heart(1)}」`,
      );
      // A感覚Lv3以上＋A鈍感
      if (a_sense >= 3 && a_insensible) {
        await era.printAndWait(
          `舌尖撬开微张的后庭褶皱，${target_name}已被调教得极为敏锐的后穴紧缩颤动，引得她连连发出甜腻的娇吟。`,
        );
      }
      kojo.舔肛 = 5;
    } else if (
      // 爱慕
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.舔肛 <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        '「唔……要是能再温柔一点舔，就更让人受不了了……哈啊……♪」',
      );
      // A感覚Lv3以上＋A鈍感
      if (a_sense >= 3 && a_insensible) {
        await era.printAndWait(
          `舌尖细致地描摹着后庭边缘，被彻底唤醒的敏感处让${target_name}红着脸轻吟出声。`,
        );
      }
      kojo.舔肛 = 4;
    } else if (
      // 屈服刻印Lv3
      (era.get(`mark:${target}:2`) || 0) === 3 &&
      (kojo.舔肛 <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        '「唔……没关系的，既然你想做，就请继续舔吧……嗯！」',
      );
      // A感覚Lv3以上＋A鈍感
      if (a_sense >= 3 && a_insensible) {
        await era.printAndWait(
          `湿润的舌尖探入后穴轻搅，开发成熟的敏感褶皱让${target_name}克制不住地泄出细碎的喘息。`,
        );
      }
      kojo.舔肛 = 3;
    } else if (kojo.舔肛 <= 1 || game.kojo.口上开关 === 2) {
      // それ以外（屈服刻印Lv3未満）
      await era.printAndWait('「住手……那里那么脏，求你饶了我吧……」');
      // A鈍感
      if (a_insensible) {
        await era.printAndWait(
          `迟钝的后庭被舌尖反复舔弄，${target_name}浑身僵硬，忍不住发出委屈的呜咽。`,
        );
      }
      kojo.舔肛 = 2;
    }
    return 0;
  }

  // IF SELECTCOM == 10（振动宝石，CFLAG:311）
  if (era_flag.selectcom === 10) {
    // 初めて（CFLAG:311 == 0）
    if (kojo.振动宝石 === 0) {
      mark_first_played();
      // 淫乱
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「唔……这股震动太美妙了，再来，请一直按在那里别挪开${heart(1)}」`,
        );
      } else if (
        // 屈服刻印Lv3+爱
        (era.get(`mark:${target}:2`) || 0) === 3 &&
        era.get(`talent:${target}:85`) === 1
      ) {
        await era.printAndWait('「嗯……没事的，不用顾忌，请尽管用在我身上吧……♪」');
      } else {
        // それ以外
        await era.printAndWait('「呀！这，这到底是什么东西……怎么在震啊？！」');
      }
      kojo.振动宝石 = 1;
      return 0;
    }

    // 二回目以降
    // 淫乱
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.振动宝石 <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `${maybe_opener('profile', target, 0.15)}「嗯……唔！不够，我还要更多，再按重一点！」`,
      );
      await era.printAndWait(`${target_name}轻晃着腰身，在细密的震颤中抑制不住地轻抖。`);
      kojo.振动宝石 = 5;
    } else if (
      // 爱＋屈服刻印Lv3
      era.get(`talent:${target}:85`) === 1 &&
      (era.get(`mark:${target}:2`) || 0) === 3 &&
      (kojo.振动宝石 <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        '「唔……哈啊，请继续吧……这小东西的震动，好厉害……嗯。」',
      );
      await era.printAndWait(
        `${target_name}为了承受阴核上传来的高频震动，不由得蜷缩起双膝。`,
      );
      kojo.振动宝石 = 4;
    } else if (
      // 屈服刻印Lv3
      (era.get(`mark:${target}:2`) || 0) === 3 &&
      (kojo.振动宝石 <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        '「哈啊……怎么会这样，被抵着的地方变得好舒服……呀！」',
      );
      kojo.振动宝石 = 3;
    } else if (kojo.振动宝石 <= 1 || game.kojo.口上开关 === 2) {
      // それ以外
      await era.printAndWait(
        '「哈啊……唔……别再按那里了，再这样下去的话……」',
      );
      kojo.振动宝石 = 2;
    }
    return 0;
  }

  // IF SELECTCOM == 11 && TEQUIP:11（壶虫开始，CFLAG:312）
  if (era_flag.selectcom === 11 && era.get(`tequip:${target}:11`)) {
    const v_sense = era.get(`abl:${target}:2`) || 0;
    const v_insensible = era.get(`talent:${target}:103`) === 1;

    // 初めて（CFLAG:312 == 0）
    if (kojo.壶虫 === 0) {
      mark_first_played();
      // 处女
      if (era.get(`talent:${target}:0`) === 1) {
        // 淫乱
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait('「唔……正一点点往里面钻进去了……」');
          await era.printAndWait(
            '「明明一直都在等着主人的那根……结果，却被这种东西抢先了……」',
          );
          await era.printAndWait(`${target_name}眼底掠过一丝失落，咬唇忍耐着破瓜的锐痛。`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          // 爱慕
          await era.printAndWait(
            '「唔……没事的，这点疼我撑得住……！」',
          );
          await era.printAndWait(`${target_name}咬紧牙关，默默咽下破瓜的撕裂痛。`);
          await era.printAndWait('「哈啊……下次，请用主人自己的吧……」');
        } else {
          // それ以外
          await era.printAndWait('「哈啊……你好狠心，怎么能这样对我……唔！」');
        }
      } else if (era.get(`talent:${target}:76`) === 1) {
        // 非处女＋淫乱
        await era.printAndWait(
          '「唔！里面被撑得好满……它还在不停地蠕动……受不了了！」',
        );
        // V感覚Lv3以上＋V鈍感
        if (v_sense >= 3 && v_insensible) {
          await era.printAndWait(
            `活虫在内壁毫无章法地拱弄，${target_name}已被彻底唤醒的秘处贪婪地一缩，将整条壶虫连根吞没。`,
          );
        }
      } else if (era.get(`talent:${target}:85`) === 1) {
        // 非处女＋爱慕
        await era.printAndWait(
          `「这东西在${sc()}身体里动来动去的……好厉害，还是头一次有这种感觉……♪」`,
        );
        // V感覚Lv3以上＋V鈍感
        if (v_sense >= 3 && v_insensible) {
          await era.printAndWait(
            `壶虫在深处细密地翻拱，${target_name}早已被开发得柔软温顺的秘穴随之收紧，将它连根含了进去。`,
          );
        }
      } else {
        // 非处女＋それ以外
        await era.printAndWait(
          `「不要！它在${sc()}的身体里蠕动着……快拿出去！」`,
        );
        // V鈍感
        if (v_insensible) {
          await era.printAndWait(
            `诡异的壶虫一寸寸没入秘处，迟钝的内壁只传来强烈的异物胀痛，${target_name}蹙紧眉头压抑地呻吟着。`,
          );
        }
      }
      kojo.壶虫 = 1;
      return 0;
    }

    // 二回目以降
    // 淫乱
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.壶虫 <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「不行……明明只是条虫子，为什么会这么舒服……脑袋要晕过去了${heart(1)}」`,
      );
      // V感覚Lv3以上＋V鈍感
      if (v_sense >= 3 && v_insensible) {
        await era.printAndWait(
          `湿润的水声在腿间响起，${target_name}已被开发透彻的秘穴贪婪地绞紧，将肆意钻动的壶虫整根吞入。`,
        );
      }
      kojo.壶虫 = 5;
    } else if (
      // 爱慕
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.壶虫 <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「好吧……请把${sc()}的里面，再多弄乱一些吧……♪」`,
      );
      // V感覚Lv3以上＋V鈍感
      if (v_sense >= 3 && v_insensible) {
        await era.printAndWait(
          `${target_name}发出一声压抑的轻哼，早已变得敏感柔软的秘处毫不费力地将壶虫整根迎纳进去。`,
        );
      }
      kojo.壶虫 = 4;
    } else if (
      // V感覚Lv3以上
      v_sense >= 3 &&
      (kojo.壶虫 <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        '「不对……怎么会这么舒服……腰都软得使不上力气了，这不对啊……」',
      );
      // V感覚Lv3以上＋V鈍感
      if (v_insensible) {
        await era.printAndWait(
          `壶虫在紧致的内壁间不断拱挤，${target_name}被开发出的敏感处一阵阵发烫，竟顺从地将它全数吞了进去。`,
        );
      }
      kojo.壶虫 = 3;
    } else if (kojo.壶虫 <= 1 || game.kojo.口上开关 === 2) {
      // それ以外
      await era.printAndWait('「唔……别让它动了，不要……」');
      // V鈍感
      if (v_insensible) {
        await era.printAndWait(
          `温软蠕动的壶虫钻入深处，迟钝的私处难以化开胀痛，${target_name}紧咬下唇，喉间滚出痛苦的闷哼。`,
        );
      }
      kojo.壶虫 = 2;
    }
    return 0;
  }

  // ELSEIF SELECTCOM == 11 && TEQUIP:11 == 0（壶虫脱着，CFLAG:372）
  if (era_flag.selectcom === 11 && !era.get(`tequip:${target}:11`)) {
    // 淫乱（门槛是 < 不是 <=）
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.壶虫着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「哈啊……拔出去了呀。下一次，你打算把什么放进来呢？」`);
      kojo.壶虫着脱 = 3;
    } else if (
      // 爱慕
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.壶虫着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait('「唔……空落落的，下次想要主人的……」');
      kojo.壶虫着脱 = 2;
    } else if (kojo.壶虫着脱 < 1 || game.kojo.口上开关 === 2) {
      // それ以外
      await era.printAndWait('「哈啊……终于拔出来了……里面空荡荡的……」');
      kojo.壶虫着脱 = 1;
    }
    return 0;
  }

  // IF SELECTCOM == 12（振动杖，CFLAG:313）
  if (era_flag.selectcom === 12) {
    // 初めて（CFLAG:313 == 0）
    if (kojo.振动杖 === 0) {
      mark_first_played();
      // 淫乱
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          '「呀……啊哈！讨厌，按在那里又麻又痒！」',
        );
        await era.printAndWait(
          `振动杖每贴紧${target_name}腿间一次，强烈的麻痒便顺着小腹直冲脑门。`,
        );
        await era.printAndWait('……');
        await era.printAndWait('……');
        await era.printAndWait('……三十分钟后');
        await era.printAndWait(
          '「哈啊……够了……求你，别再继续下去了……真的受不了了！」',
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        // 爱慕
        await era.printAndWait(
          '「魔族的道具里，居然还有这种奇怪的东西吗……呀！」',
        );
        await era.printAndWait(
          '「等，等一下！这震动太厉害了……唔！」',
        );
      } else {
        // それ以外
        await era.printAndWait(
          `「无，无论你对${sc()}做什么……呀！不过是有点发痒而已……唔！」`,
        );
      }
      kojo.振动杖 = 1;
      return 0;
    }

    // 二回目以降
    // 淫乱
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.振动杖 <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「好的……可以哦，请用这根坏东西尽情欺负${sc()}吧${heart(1)}」`,
      );
      await era.printAndWait(
        `${maybe_opener('cheek', target, 0.15)}「唔……啊哈！酥酥麻麻的，整个人都要软掉了！」`,
      );
      kojo.振动杖 = 5;
    } else if (
      // 爱慕
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.振动杖 <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait('「唔……请别停下来，继续吧，主人……♪」');
      await era.printAndWait(
        `「哈啊……好舒服，真的好舒服……要撑不住了${heart(1)}」`,
      );
      kojo.振动杖 = 4;
    } else if (
      // 屈服刻印Lv3
      (era.get(`mark:${target}:2`) || 0) === 3 &&
      (kojo.振动杖 <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        '「唔……明明是被这种道具捉弄，为什么却这么舒服……！」',
      );
      kojo.振动杖 = 3;
    } else if (kojo.振动杖 <= 1 || game.kojo.口上开关 === 2) {
      // それ以外
      await era.printAndWait(
        '「唔……别再抵着那里了，再这样下去……不要啊！」',
      );
      kojo.振动杖 = 2;
    }
    return 0;
  }

  // IF SELECTCOM == 13 && TEQUIP:13（肛门虫开始，CFLAG:314）
  if (era_flag.selectcom === 13 && era.get(`tequip:${target}:13`)) {
    const a_sense = era.get(`abl:${target}:3`) || 0;
    const a_insensible = era.get(`talent:${target}:105`) === 1;
    const filming = era.get(`tequip:${target}:53`);

    // 初めて（CFLAG:314 == 0）
    if (kojo.肛门虫 === 0) {
      mark_first_played();
      // 淫乱
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          '「唔……连后面都被虫子钻进去了，里面又满又麻……真舒服。」',
        );
        await era.printAndWait(
          `昔日被敬称作圣女的${target_name}，此刻眼神迷离，满心只剩沉沦的欢愉。`,
        );
        // A感覚Lv3以上＋A鈍感
        if (a_sense >= 3 && a_insensible) {
          await era.printAndWait(
            `曾经迟钝的后庭早已被快感唤醒，肛门虫一在里面蠕动，${target_name}便逸出绵软甜腻的呻吟。`,
          );
        }
      } else if (era.get(`talent:${target}:85`) === 1) {
        // 爱慕
        await era.printAndWait(
          '「没，没事的……这种程度我还能承受得住……唔！」',
        );
        // A感覚Lv3以上＋A鈍感
        if (a_sense >= 3 && a_insensible) {
          await era.printAndWait(
            `被开发得敏感异常的后庭在虫身蠕动下微微收缩，令${target_name}忍不住轻喘出声。`,
          );
        }
      } else {
        // それ以外
        await era.printAndWait(
          '「呀！那里不能塞东西进去，快停下！」',
        );
        // A鈍感
        if (a_insensible) {
          await era.printAndWait(
            `肛门虫蠕动着挤进尚未习惯的后庭，${target_name}痛得浑身一绷，发出一声短促的惊呼。`,
          );
        }
      }
      kojo.肛门虫 = 1;
      return 0;
    }

    // 二回目以降
    // 淫乱＋A感覚Lv3以上
    if (
      era.get(`talent:${target}:76`) === 1 &&
      a_sense >= 3 &&
      (kojo.肛门虫 <= 6 || game.kojo.口上开关 === 2)
    ) {
      if (filming) {
        // 撮影中
        await era.printAndWait(
          // eslint-disable-next-line no-irregular-whitespace -- 台词含全角空格
          `「请看吧${heart(1)}这么粗的蠕虫，马上就要钻进${sc()}的后面去了哦${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}拾起那条蠕虫，红着脸轻轻舔了舔嘴唇。`);
      } else {
        await era.printAndWait(
          '「唔……后面！后面好舒服，再往深处钻吧！」',
        );
      }
      // A鈍感
      if (a_insensible) {
        await era.printAndWait(
          `后庭早已从迟钝变得敏锐不堪，随着蠕虫在直肠内不断拱动，${target_name}的喘息越发甜腻。`,
        );
      }
      kojo.肛门虫 = 6;
    } else if (
      // 淫乱
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.肛门虫 <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「虫子在里面一拱一拱的……脑子都要变得奇怪了${heart(1)}」`,
      );
      // A鈍感
      if (a_insensible) {
        await era.printAndWait(
          `即便后庭还带着几分迟钝，肛门虫刚钻进去，${target_name}便雀跃地轻晃臀瓣迎合起来。`,
        );
      }
      kojo.肛门虫 = 6;
    } else if (
      // 爱＋A感覚Lv3以上
      era.get(`talent:${target}:85`) === 1 &&
      a_sense >= 3 &&
      (kojo.肛门虫 <= 4 || game.kojo.口上开关 === 2)
    ) {
      if (filming) {
        // 撮影中
        await era.printAndWait(
          // eslint-disable-next-line no-irregular-whitespace -- 台词含全角空格
          `「请看吧♪这么粗的蠕虫，马上就要被${sc()}的后面吞下去了哦♪」`,
        );
        await era.printAndWait(
          `${target_name}捧起微微扭动的蠕虫，羞赧又依恋地朝你弯起眼角。`,
        );
      } else {
        await era.printAndWait(
          '「唔……后面又胀又麻，感觉好棒……再往里面钻一点吧！」',
        );
      }
      // A鈍感
      if (a_insensible) {
        await era.printAndWait(
          `微凉的虫躯挤开紧缩的后庭缓缓滑入，早已觉醒快感的褶皱随之颤栗，引得${target_name}轻声娇喘。`,
        );
      }
      kojo.肛门虫 = 5;
    } else if (
      // 爱慕
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.肛门虫 <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait('「后，后面好奇怪……感觉变得好奇怪……不要，真的受不了了……」');
      // A鈍感
      if (a_insensible) {
        await era.printAndWait(
          `肛门虫一钻进尚且迟钝的后庭，${target_name}便紧锁眉头，从喉间溢出一声难耐的闷哼。`,
        );
      }
      kojo.肛门虫 = 4;
    } else if (
      // A感覚Lv3以上
      a_sense >= 3 &&
      (kojo.肛门虫 <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        '「讨厌……后面怎么会这么舒服……明明不该这样的……♪」',
      );
      // A鈍感
      if (a_insensible) {
        await era.printAndWait(
          `后庭已被开发得无比敏感，虫身每一次蠕动都逼出${target_name}克制不住的轻吟。`,
        );
      }
      kojo.肛门虫 = 3;
    } else if (kojo.肛门虫 <= 1 || game.kojo.口上开关 === 2) {
      // それ以外
      await era.printAndWait('「唔……里面又胀又难受……」');
      // A鈍感
      if (a_insensible) {
        await era.printAndWait(
          `肛门虫强行挤入迟钝紧绷的后庭，${target_name}忍不住痛呼出声。`,
        );
      }
      kojo.肛门虫 = 2;
    }
    return 0;
  }

  // ELSEIF SELECTCOM == 13 && TEQUIP:13 == 0（肛门虫脱着，CFLAG:374）
  if (era_flag.selectcom === 13 && !era.get(`tequip:${target}:13`)) {
    const a_sense = era.get(`abl:${target}:3`) || 0;
    // 淫乱（门槛是 < 不是 <=）
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.肛门虫着脱 < 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「哈啊……要是能一整天都被塞得满满的就好了${heart(1)}」`,
      );
      kojo.肛门虫着脱 = 4;
    } else if (
      // 爱慕
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.肛门虫着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait('「哈啊……拔出去以后，后面总觉得空落落的，有点寂寞呢……」');
      kojo.肛门虫着脱 = 3;
    } else if (
      // A感覚Lv3以上
      a_sense >= 3 &&
      (kojo.肛门虫着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait('「唔……怎么拔出去了，后面却还隐隐发痒……♪」');
      kojo.肛门虫着脱 = 2;
    } else if (kojo.肛门虫着脱 < 1 || game.kojo.口上开关 === 2) {
      // それ以外
      await era.printAndWait('「哈啊……终于……出来了……」');
      kojo.肛门虫着脱 = 1;
    }
    return 0;
  }

  // IF SELECTCOM == 14 && TEQUIP:14（阴蒂夹开始，CFLAG:315）
  if (era_flag.selectcom === 14 && era.get(`tequip:${target}:14`)) {
    // 初めて（CFLAG:315 == 0）
    if (kojo.阴蒂夹 === 0) {
      mark_first_played();
      // 淫乱
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          '「唔……好厉害，请再夹紧一点……呀！怎么突然震起来了？！」',
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        // 爱慕
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「没关系的……再夹紧一点也行……呀！它在震！」`,
        );
      } else {
        // それ以外
        await era.printAndWait(
          `「不管用这种东西怎么折腾${sc()}，我都不会屈服……呀！别震了，快停下！」`,
        );
      }
      kojo.阴蒂夹 = 1;
      return 0;
    }

    // 二回目以降
    // 淫乱
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.阴蒂夹 <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「唔……请再开强一点，再强一点！把那里震到受不了为止吧${heart(1)}」`,
      );
      kojo.阴蒂夹 = 4;
    } else if (
      // 爱慕
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.阴蒂夹 <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        '「唔！阴蒂被震得直发颤……全身都变得好奇怪……♪」',
      );
      kojo.阴蒂夹 = 3;
    } else if (kojo.阴蒂夹 <= 1 || game.kojo.口上开关 === 2) {
      // それ以外
      await era.printAndWait(
        '「哈啊……别再震了，求你把它关掉吧！」',
      );
      kojo.阴蒂夹 = 2;
    }
    return 0;
  }

  // ELSEIF SELECTCOM == 14 && TEQUIP:14 == 0（阴蒂夹脱着，CFLAG:375）
  if (era_flag.selectcom === 14 && !era.get(`tequip:${target}:14`)) {
    // 淫乱（门槛是 < 不是 <=）
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.阴蒂夹着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「哈啊……拿掉了，那里却还在酥酥麻麻地跳呢${heart(1)}」`);
      kojo.阴蒂夹着脱 = 3;
    } else if (
      // 爱慕
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.阴蒂夹着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait('「哈啊……松开以后，反而还想再被夹着呢……」');
      kojo.阴蒂夹着脱 = 2;
    } else if (kojo.阴蒂夹着脱 < 1 || game.kojo.口上开关 === 2) {
      // それ以外
      await era.printAndWait('「哈啊……终于停下来了……」');
      kojo.阴蒂夹着脱 = 1;
    }
    return 0;
  }

  // IF SELECTCOM == 15 && TEQUIP:15（乳头夹开始，CFLAG:316）
  if (era_flag.selectcom === 15 && era.get(`tequip:${target}:15`)) {
    const b_sense = era.get(`abl:${target}:1`) || 0;
    const b_insensible = era.get(`talent:${target}:107`) === 1;

    // 初めて（CFLAG:316 == 0）
    if (kojo.乳头夹 === 0) {
      mark_first_played();
      // 淫乱
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「居然还有这么坏的道具呢……好吧，胸口就交给你随意摆弄了${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}眼神迷离，满怀期待地看着夹子咬上自己的乳尖。`,
        );
        // B感覚Lv3以上＋B鈍感
        if (b_sense >= 3 && b_insensible) {
          await era.printAndWait(
            `夹具持续牵扯着红肿的乳尖，${target_name}已被彻底开发的胸口涌起阵阵麻痒，令她脊背轻颤。`,
          );
        }
      } else if (era.get(`talent:${target}:85`) === 1) {
        // 爱慕
        await era.printAndWait(
          '「好吧……请用这个道具，再多欺负一下我的胸口吧……♪」',
        );
        await era.printAndWait(`${target_name}轻柔一笑，顺从地挺起胸口迎向你的手。`);
        // B感覚Lv3以上＋B鈍感
        if (b_sense >= 3 && b_insensible) {
          await era.printAndWait(
            `乳头夹刚一合拢，已被彻底开发的乳尖便敏感地挺立起来，细密的快感接连不断。`,
          );
        }
      } else {
        // それ以外
        await era.printAndWait(
          `「就算用这种东西，${sc()}也绝不会……唔……（好，好吓人……）」`,
        );
        // B感覚Lv3以上＋B鈍感
        if (b_sense >= 3 && b_insensible) {
          await era.printAndWait(
            `冷硬的夹子刚咬上乳尖，被开发过的敏感处便不由自主地战栗，令她压不住紊乱的呼吸。`,
          );
        }
      }
      kojo.乳头夹 = 1;
      return 0;
    }

    // 二回目以降
    // 淫乱
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.乳头夹 <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「唔……好舒服，胸口一被夹紧，整个人都要软透了${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}颊泛潮红，神情迷醉，早已寻不见昔日圣女的端庄模样。`,
      );
      // B感覚Lv3以上＋B鈍感
      if (b_sense >= 3 && b_insensible) {
        await era.printAndWait(
          `冷硬的夹片死死咬住充血的乳尖，被彻底唤醒的胸口一阵阵发麻，让${target_name}情不自禁地挺起胸膛。`,
        );
      }
      kojo.乳头夹 = 4;
    } else if (
      // 爱慕
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.乳头夹 <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait('「嗯……胸口好舒服，我还要更多……♪」');
      await era.printAndWait(
        `「只要被主人这样欺负，就觉得自己正被你好好爱着呢${heart(1)}」`,
      );
      // B感覚Lv3以上＋B鈍感
      if (b_sense >= 3 && b_insensible) {
        await era.printAndWait(
          `汗珠顺着胸口滑落，器具随呼吸轻轻拉扯着已被开发成熟的乳尖，送来绵延不绝的酥麻。`,
        );
      }
      kojo.乳头夹 = 3;
    } else if (kojo.乳头夹 <= 1 || game.kojo.口上开关 === 2) {
      // それ以外
      await era.printAndWait(
        '「唔……别夹得这么紧！再这样下去的话……！」',
      );
      // B感覚Lv3以上＋B鈍感
      if (b_sense >= 3 && b_insensible) {
        await era.printAndWait(
          `胸前的器具不断挤压着早已敏锐不堪的乳尖，一波接一波的快感逼得${target_name}呼吸凌乱。`,
        );
      }
      kojo.乳头夹 = 2;
    }
    return 0;
  }

  // ELSEIF SELECTCOM == 15 && TEQUIP:15 == 0（乳头夹脱着，CFLAG:376）
  if (era_flag.selectcom === 15 && !era.get(`tequip:${target}:15`)) {
    // 淫乱（门槛是 < 不是 <=）
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.乳头夹着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「啊……怎么取下来了，明明还想再多夹一会儿的${heart(1)}」`);
      kojo.乳头夹着脱 = 3;
    } else if (
      // 爱慕
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.乳头夹着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait('「哈啊……取掉之后，乳尖还在酥酥麻麻地发烫呢……♪」');
      kojo.乳头夹着脱 = 2;
    } else if (kojo.乳头夹着脱 < 1 || game.kojo.口上开关 === 2) {
      // それ以外
      await era.printAndWait('「唔……终于松开了……哈啊……」');
      kojo.乳头夹着脱 = 1;
    }
    return 0;
  }

  // IF SELECTCOM == 16 && TEQUIP:16（榨乳器开始，CFLAG:317）
  if (era_flag.selectcom === 16 && era.get(`tequip:${target}:16`)) {
    const b_sense = era.get(`abl:${target}:1`) || 0;
    const b_insensible = era.get(`talent:${target}:107`) === 1;

    // 初めて（CFLAG:317 == 0；旧脚本此处的 RETURN 0 被注释，JS 仍须显式返回以免落入后续分支）
    if (kojo.榨乳器 === 0) {
      mark_first_played();
      // 淫乱
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「唔……奶水就这样被吸出来了……好酥麻，好舒服${heart(1)}」`,
        );
        await era.printAndWait(
          `榨乳器每律动一次，温热的乳汁便从${target_name}挺立的乳尖淅淅沥沥地涌出。`,
        );
        // B感覚Lv3以上＋B鈍感
        if (b_sense >= 3 && b_insensible) {
          await era.printAndWait(
            `曾经迟钝的乳头早已敏锐非凡，持续不断的吸吮拉扯让${target_name}眼神涣散，彻底沉醉其中。`,
          );
        }
      } else if (era.get(`talent:${target}:85`) === 1) {
        // 爱慕
        await era.printAndWait(
          `「唔……这么多奶水，真想让小宝宝好好喝个饱呢${heart(1)}」`,
        );
        await era.printAndWait(
          `随着榨乳器规律地抽吸，乳白色的汁液不断涌入透明的罩杯。`,
        );
        // B感覚Lv3以上＋B鈍感
        if (b_sense >= 3 && b_insensible) {
          await era.printAndWait(
            `被开发得极为敏感的乳尖在吸力下微微颤动，绵密的酥麻让${target_name}双颊染满红晕。`,
          );
        }
      } else {
        // それ以外
        await era.printAndWait('「住，住手……快把它取下来！不要这样吸啊！」');
        await era.printAndWait(
          `榨乳器冷冰冰地贴紧胸口，每一次抽吸都强行逼出温热的乳汁。`,
        );
        // B感覚Lv3以上＋B鈍感
        if (b_sense >= 3 && b_insensible) {
          await era.printAndWait(
            `即便嘴上抗拒，已被彻底开发的乳尖却在规律的吸吮下阵阵发烫，逼得${target_name}呼吸越发急促。`,
          );
        }
      }
      kojo.榨乳器 = 1;
      return 0;
    }

    // 二回目以降
    // 淫乱
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.榨乳器 <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「唔……胸口酥得发慌，奶水根本止不住地往外涌呢${heart(1)}」`,
      );
      await era.printAndWait(
        `榨乳器持续不断地律动着，乳白的母乳顺着${target_name}充血的乳尖接连喷涌。`,
      );
      // B感覚Lv3以上＋B鈍感
      if (b_sense >= 3 && b_insensible) {
        await era.printAndWait(
          `早已被调教透彻的胸口在吸力下细细发颤，${target_name}微仰起脖颈，沉溺在难以自拔的快感里。`,
        );
      }
      kojo.榨乳器 = 4;
    } else if (
      // 爱慕
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.榨乳器 <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「唔……又胀又麻，好想早点让小宝宝喝到这些奶水啊……${heart(1)}」`,
      );
      await era.printAndWait(
        `随着器具轻柔而持续的吸吮，新鲜的母乳源源不断地从乳尖渗出。`,
      );
      // B感覚Lv3以上＋B鈍感
      if (b_sense >= 3 && b_insensible) {
        await era.printAndWait(
          `被唤醒的敏感乳尖经不住反复牵扯，${target_name}眼神湿润，喉间溢出一声声柔软的轻吟。`,
        );
      }
      kojo.榨乳器 = 3;
    } else if (kojo.榨乳器 <= 1 || game.kojo.口上开关 === 2) {
      // それ以外
      await era.printAndWait('「不要……别再榨了……快停下来！」');
      await era.printAndWait(
        `榨乳器毫不留情地反复抽吸，温热的乳汁随着震动不断渗进容器里。`,
      );
      // B感覚Lv3以上＋B鈍感
      if (b_sense >= 3 && b_insensible) {
        await era.printAndWait(
          `被开发过的乳头诚实地迎合着吸力，难以压抑的酥麻让${target_name}咬紧了嘴唇。`,
        );
      }
      kojo.榨乳器 = 2;
    }
    return 0;
  }

  // ELSEIF SELECTCOM == 16 && TEQUIP:16 == 0（榨乳器脱着，CFLAG:377）
  if (era_flag.selectcom === 16 && !era.get(`tequip:${target}:16`)) {
    // 淫乱（门槛是 < 不是 <=）
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.榨乳器着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait('「哎呀……这就停了吗？明明还想再多榨一点呢……♪」');
      await era.printAndWait(
        `失去束缚后，温热的乳汁仍从${target_name}微肿的乳尖滴答滑落。`,
      );
      kojo.榨乳器着脱 = 3;
    } else if (
      // 爱慕
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.榨乳器着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「啊……居然榨出这么多${sc()}的奶水……♪」`);
      await era.printAndWait(
        `细白的乳珠顺着${target_name}泛红的乳尖缓缓垂落，在胸口留下一道湿痕。`,
      );
      kojo.榨乳器着脱 = 2;
    } else if (kojo.榨乳器着脱 < 1 || game.kojo.口上开关 === 2) {
      // それ以外
      await era.printAndWait('「唔……别再流了，快停下来啊……」');
      await era.printAndWait(
        `即便取下了器具，${target_name}的乳尖仍在不受控制地渗出点点乳汁。`,
      );
      kojo.榨乳器着脱 = 1;
    }
    return 0;
  }

  // IF SELECTCOM == 19 && TEQUIP:19（肛珠开始，CFLAG:320）
  if (era_flag.selectcom === 19 && era.get(`tequip:${target}:19`)) {
    const a_sense = era.get(`abl:${target}:3`) || 0;
    const a_insensible = era.get(`talent:${target}:105`) === 1;

    // 初めて（CFLAG:320 == 0）
    if (kojo.肛珠 === 0) {
      mark_first_played();
      // 淫乱
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「哈啊……后面一颗接一颗的，被塞得满满当当了${heart(1)}」`,
        );
        // A感覚Lv3以上＋A鈍感
        if (a_sense >= 3 && a_insensible) {
          await era.printAndWait(
            `圆润的珠串一颗颗挤入后庭，早已觉醒快感的褶皱紧裹着珠体，逼出${target_name}满是愉悦的轻唤。`,
          );
        }
      } else if (era.get(`talent:${target}:85`) === 1) {
        // 爱慕
        await era.printAndWait('「没关系的……请继续，把它们全部塞进来吧……♪」');
        // A感覚Lv3以上＋A鈍感
        if (a_sense >= 3 && a_insensible) {
          await era.printAndWait(
            `冰凉的珠串撑开后庭缓缓滑入深处，开发成熟的敏感褶皱随之轻颤，${target_name}压抑不住地娇喘出声。`,
          );
        }
      } else {
        // それ以外
        await era.printAndWait(
          '「呀！不行……这么长一串，怎么可能全部塞进去啊……」',
        );
        // A鈍感
        if (a_insensible) {
          await era.printAndWait(
            `整串肛珠强行推进尚且迟钝的后庭，${target_name}痛得脊背一僵，忍不住痛呼出声。`,
          );
        }
      }
      kojo.肛珠 = 1;
      return 0;
    }

    // 二回目以降
    // 淫乱＋A感覚Lv3以上
    if (
      era.get(`talent:${target}:76`) === 1 &&
      a_sense >= 3 &&
      (kojo.肛珠 <= 6 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「啊哈……后面又撑又麻，好舒服……请再多欺负我一些吧${heart(1)}」`,
      );
      await era.printAndWait(
        `后庭涌上的强烈快感令${target_name}眼神迷离，整个人软绵绵地失了神。`,
      );
      // A鈍感
      if (a_insensible) {
        await era.printAndWait(
          `冰凉的珠串滑入深处，已被彻底唤醒的后庭贪恋着那股充实胀满，主动收紧反复摩挲着珠面。`,
        );
      }
      kojo.肛珠 = 7;
    } else if (
      // 淫乱
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.肛珠 <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「再来……请继续吧，让${sc()}的后面变得更舒服吧${heart(1)}」`,
      );
      // A鈍感
      if (a_insensible) {
        await era.printAndWait(
          `整串肛珠悉数没入尚且迟钝的后庭，${target_name}却毫不抗拒，反而欣喜地轻晃着腰臀迎合。`,
        );
      }
      kojo.肛珠 = 6;
    } else if (
      // 爱＋A感覚Lv3以上
      era.get(`talent:${target}:85`) === 1 &&
      a_sense >= 3 &&
      (kojo.肛珠 <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        '「唔……好厉害，肚子深处都在跟着一缩一缩的……呀，别突然拉呀！」',
      );
      await era.printAndWait(`${target_name}微张着唇，压抑不住地泄出断续而愉悦的呻吟。`);
      // A鈍感
      if (a_insensible) {
        await era.printAndWait(
          `连珠卡在后庭褶皱间来回摩挲，敏感的内壁被撑得发烫，引得${target_name}轻声娇喘。`,
        );
      }
      kojo.肛珠 = 5;
    } else if (
      // 爱慕
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.肛珠 <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait('「哈啊……全部塞进来以后，腰都软得直不起来了……♪」');
      // A鈍感
      if (a_insensible) {
        await era.printAndWait(
          `整串肛珠塞入迟钝的后庭，强烈的胀满感让${target_name}蹙紧眉头，发出难耐的低吟。`,
        );
      }
      kojo.肛珠 = 4;
    } else if (
      // A感覚Lv3以上
      a_sense >= 3 &&
      (kojo.肛珠 <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        '「唔……后面变得好奇怪……不行，别扯那根线啊……♪」',
      );
      await era.printAndWait(`${target_name}控制不住地微张双唇，漏出一声声黏腻的低喘。`);
      // A鈍感
      if (a_insensible) {
        await era.printAndWait(
          `细绳微微绷紧，珠串在被开发成熟的褶皱里缓慢摩擦，逼出${target_name}一阵细碎的娇喘。`,
        );
      }
      kojo.肛珠 = 3;
    } else if (kojo.肛珠 <= 1 || game.kojo.口上开关 === 2) {
      // それ以外
      await era.printAndWait(
        '「这，这么长一串全塞进去的话……呀，不要拉！」',
      );
      // A鈍感
      if (a_insensible) {
        await era.printAndWait(
          `整串肛珠被硬生生塞进迟钝的后庭，${target_name}咬不住牙关，发出一声压抑的痛呼。`,
        );
      }
      kojo.肛珠 = 2;
    }
    return 0;
  }

  // ELSEIF SELECTCOM == 19 && TEQUIP:19 == 0（肛珠脱着，CFLAG:379）
  if (era_flag.selectcom === 19 && !era.get(`tequip:${target}:19`)) {
    const a_sense = era.get(`abl:${target}:3`) || 0;
    // 淫乱（门槛是 < 不是 <=）
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.肛珠着脱 < 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「呀……一颗颗刮过褶皱的感觉太妙了，再用力一点拔出来也可以哦${heart(1)}」`,
      );
      kojo.肛珠着脱 = 4;
    } else if (
      // 爱慕
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.肛珠着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……每拉出一颗，里面都被撑得发烫呢……♪」`);
      kojo.肛珠着脱 = 3;
    } else if (
      // A感覚Lv3以上
      a_sense >= 3 &&
      (kojo.肛珠着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        '「哈啊！不行……后面被这样一颗颗刮出来，真的要撑不住了……」',
      );
      kojo.肛珠着脱 = 2;
    } else if (kojo.肛珠着脱 < 1 || game.kojo.口上开关 === 2) {
      // それ以外
      await era.printAndWait('「唔……快，快点全拔出去……」');
      kojo.肛珠着脱 = 1;
    }
    return 0;
  }

  // IF SELECTCOM == 20（正常位，CFLAG:321）
  if (era_flag.selectcom === 20) {
    const hometown_lover = era.get(`talent:${target}:317`) === 4;
    const v_sense = era.get(`abl:${target}:2`) || 0;
    const v_insensible = era.get(`talent:${target}:103`) === 1;

    if (kojo.正常位 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「主人……我真的好开心，能由你亲手替不知廉耻的${target_name}破开第一次${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}主动敞开双腿，柔顺地迎纳${player_name}炙热的肉棒缓缓挺入。`,
          );
          await era.printAndWait(
            `「唔……进来了！主人的肉棒，真的顶进最深处了！」`,
          );
          await era.printAndWait(
            `「虽然有些撕裂般的疼，可我完全忍得住……因为主人滚烫的东西在里面，实在太充实太舒服了${heart(1)}」`,
          );

          if (hometown_lover) {
            await era.printAndWait(
              `${target_name}抬起双腿紧紧盘住${player_name}的腰侧，喉间溢出一声声欢愉的娇吟。`,
            );
            await era.printAndWait(
              `比起远在故乡的恋人，此刻的${target_name}显然已彻底倒向了这份炙热的欢愉。`,
            );
            await era.printAndWait(
              `「好舒服……真的好舒服！被你填满的感觉太美妙了，我已经再也离不开了${heart(1)}」`,
            );
          } else {
            await era.printAndWait(
              `${target_name}用双腿紧紧勾住${player_name}的腰际，沉浸在破瓜后的炽热欢愉里低声吟哦。`,
            );
          }
        } else if (
          era.get(`talent:${target}:85`) === 1 &&
          era.get(`abl:${target}:10`) >= 5
        ) {
          await era.printAndWait(
            `「嗯……拜托你了，主人。请把${sc()}一直珍藏的东西，亲手拿走吧……♪」`,
          );
          await era.printAndWait(
            `${target_name}红着耳根轻轻分开双腿，温顺地迎着${player_name}缓缓沉入。`,
          );
          await era.printAndWait(
            `「唔！……哈啊，没关系的，这点疼我撑得住……别停下来！」`,
          );
          await era.printAndWait(
            `${target_name}眼眶微润地咽下破瓜的痛楚，仍伸手环住你的肩背，温柔回应着你的索求。`,
          );

          if (hometown_lover) {
            await era.printAndWait(
              `（原来……${sc()}命中注定要托付终身的人，是魔王大人啊……${heart(1)}）`,
            );
            await era.printAndWait(
              `此刻的${target_name}心里只装着眼前的你，故乡那位恋人的身影早已淡去。`,
            );
          }
        } else {
          await era.printAndWait(`「求你……至少轻一点……唔！」`);
          await era.printAndWait(
            `${target_name}被压在身下强行贯穿，骤然袭来的破瓜剧痛让她忍不住泣出声来。`,
          );

          if (hometown_lover) {
            await era.printAndWait(
              `「${sc()}明明……一直想把贞洁留给那个人的……怎么会这样！」`,
            );
            await era.printAndWait(
              `${target_name}想起故乡的恋人，压抑不住满心悲恸，泪水成串滚落。`,
            );
          }
        }
      } else {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「主人${heart(1)}，请紧紧抱住我吧……让我们一起沉溺在最极致的欢愉里吧${heart(1)}」`,
          );

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `${target_name}原本迟钝的秘处已被唤醒了敏感，温热地收缩着，欣然吞入${player_name}的肉棒。`,
            );
          }
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「这样面对面相拥着……心里扑通扑通跳个不停呢。啊，讨厌，${sc()}怎么把这种话也说出口了……」`,
          );
          await era.printAndWait(`${target_name}红透了脸颊，羞赧地将额头轻轻抵进你的胸口。`);

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `已被彻底唤醒的秘处柔软地裹住${player_name}的侵入，${target_name}仰躺着与你胸口相贴，在每一次抽送里指尖轻颤。`,
            );
          }
        } else if (has_body_gap(target, 20)) {
          await era.printAndWait(
            `「别的地方都被你弄得浑身发软，可真正要这样面对面承接你时，心里还是慌得很……能别一直盯着我看吗？」`,
          );
          await era.printAndWait(
            `${target_name}羞怯地别开视线，发软的腿根在陌生的侵入下止不住轻颤，手指无意识地攥紧了床单。`,
          );
        } else {
          await era.printAndWait(`「唔……别，别盯着我的脸看……！」`);
          await era.printAndWait(
            `被贯穿的瞬间，${target_name}紧紧闭上双眼，痛苦地咬住了嘴唇。`,
          );

          if (v_insensible) {
            await era.printAndWait(
              `面对面被彻底贯入时，${target_name}尚且迟钝的私处只感到生涩的异物胀痛，她紧锁眉头，从唇间溢出痛苦的闷哼。`,
            );
          }
        }
      }
      kojo.正常位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`talent:${target}:75`) === 1 &&
        (kojo.正常位 <= 8 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「好深，好充实${heart(1)}……真想就这样被你填满一整天啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}甜腻放浪的低吟在耳畔回响，若叫昔日敬仰她的人听见，怕是无论如何也不敢相信。`,
          );
          await era.printAndWait(
            `「再来，再用力顶进来吧${heart(1)}……把滚烫的精液全都灌进最深处吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}手脚并用地缠紧${player_name}，一边急切地索吻，一边迎合着一次次深入的撞击。`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「唔……不行了${heart(1)}，脑子一片空白……要被你顶得发疯了${heart(1)}」`,
          );
          await era.printAndWait(
            `深处被反复撞击得又酸又麻，${target_name}忍不住失声惊呼，双手死死抱紧了${player_name}。`,
          );
          await era.printAndWait(
            `「${sc()}已经……离开你的肉棒就活不下去了${heart(1)}，所以求你，请更狠更深地占有我吧${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「请再用力些，再深一些${heart(1)}……用你这根不知疲倦的肉棒，把我彻底填满吧${heart(1)}」`,
          );
          await era.printAndWait(
            `「我已经什么都顾不上了……脑子里只剩这件事，请狠狠地贯穿我吧！」`,
          );
          await era.printAndWait(
            `${target_name}双腿紧扣${player_name}的腰际，彻底抛开矜持，发出急促而放纵的喘息。`,
          );
        }
        kojo.正常位 = 9;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`talent:${target}:75`) === 1 &&
        (kojo.正常位 <= 7 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「对不起……${sc()}一被你填满，脑海里就什么也想不了了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}浑身抑制不住地细细战栗，双臂却越发用力地抱紧了${player_name}。`,
          );
          await era.printAndWait(
            `「嗯……请动起来吧，${sc()}的身体完全属于主人${heart(1)}，我想就这样一直和你融为一体${heart(1)}」`,
          );
          await era.printAndWait(
            `若昔日熟识${target_name}的人听见这番直白炽热的告白，定会惊愕不已，而她却满眼依恋地迎合着${player_name}的律动。`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「唔……我已经分不清，到底是太爱主人，还是太迷恋你填满我的感觉了${heart(1)}」`,
          );
          await era.printAndWait(
            `深处被反复顶弄得发软，${target_name}细细痉挛着，内壁却本能地绞紧了你的肉棒。`,
          );
          await era.printAndWait(
            `「还要……求你别停下来，就算弄坏也没关系……抱紧我${heart(1)}，好好爱我吧${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`「求你了……别从我身体里抽出去，就这样留在我里面吧${heart(1)}」`);
          await era.printAndWait(
            `${target_name}双臂轻柔地环住${player_name}的脖颈，眼底满是濡慕与依恋。`,
          );
          await era.printAndWait(
            `「我想永远这样感受着你的存在${heart(1)}……请把我彻底变成你的模样吧${heart(1)}」`,
          );
        }
        kojo.正常位 = 8;
      } else if (
        era.get(`talent:${target}:75`) === 1 &&
        (kojo.正常位 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「唔……别停下来，请继续侵犯我吧${heart(1)}」`,
          );
          await era.printAndWait(
            `「里面一旦空下来，就难受得快要发疯了${heart(1)}」`,
          );
          await era.printAndWait(
            `彻底沉溺在肉欲里的${target_name}用双脚死死缠住${player_name}的腰，片刻也不肯松开。`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「里面……里面还想要更多${heart(1)}」`);
          await era.printAndWait(
            `「请用你的肉棒尽情贯穿最深处吧……连子宫里面也一起用精液填满吧${heart(1)}」`,
          );
          await era.printAndWait(
            `脑海里早已容不下欢爱以外的任何念头，${target_name}唇角挂着银丝，口中不断溢出炽热的央求。`,
          );
        } else {
          await era.printAndWait(
            `「哈啊……再重一点，请继续狠狠顶进深处吧${heart(1)}」`,
          );
          await era.printAndWait(
            `「我现在满脑子只剩被你填满的快感，别的什么都不想了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}眼神涣散迷离，双颊烧得通红，脸上早已找不到半分昔日圣女的清纯。`,
          );
        }
        kojo.正常位 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.正常位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「唔……滚烫的肉棒撑在最里面了${heart(1)}，好胀，好舒服${heart(1)}」`,
          );

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `「${sc()}的里面……已经完全记住你的形状了呢${heart(1)}」`,
            );
            await era.printAndWait(
              `曾经迟钝的秘处如今敏感异常，柔软地绞紧，欣然吞下了${player_name}的肉棒。`,
            );
            await era.printAndWait(`${target_name}眼波流转，带着沉醉的笑意主动迎合着每一次挺进。`);
          } else if (v_insensible) {
            await era.printAndWait(
              `「唔……还不够，我还想再多感受一些你的炙热${heart(1)}」`,
            );
            await era.printAndWait(
              `尚带迟钝的私处起初因异物感令她微蹙眉头，可没过片刻，${target_name}便在深入的抽送里溢出娇媚的轻吟。`,
            );
          } else {
            await era.printAndWait(
              `「再来……不必客气，请像野兽一样尽情占有${sc()}吧${heart(1)}」`,
            );
            await era.printAndWait(`${target_name}唇角勾起放纵的弧度，随着你的动作轻轻摇晃腰肢。`);
          }
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「请继续侵犯我吧${heart(1)}，就算里面被你撑得合不拢也没关系${heart(1)}」`,
          );

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `「哈啊……就是这个深度，顶到最里面了……好舒服${heart(1)}」`,
            );
            await era.printAndWait(
              `被彻底开发成熟的秘穴涌出阵阵热液，顺从地裹紧了${player_name}的每一次推进。`,
            );
            await era.printAndWait(`${target_name}双颊潮红，含笑迎合着你的每一次深入。`);
          } else if (v_insensible) {
            await era.printAndWait(`「唔……顶进来了，好满${heart(1)}」`);
            await era.printAndWait(
              `迟钝的私处虽让${target_name}微微皱眉，但很快她便适应了这股充实，喉间溢出甜腻的喘息。`,
            );
          } else {
            await era.printAndWait(
              `「哈啊……顶得这么深，整个人都要酥软了${heart(1)}」`,
            );
            await era.printAndWait(`${target_name}眉眼含春，顺着你的动作主动抬高腰身。`);
          }
        } else {
          await era.printAndWait(
            `「唔……被主人这样正面抱着深入，感觉格外舒服呢${heart(1)}」`,
          );
          await era.printAndWait(
            `「早知道交合是这么美妙的事，真希望能更早一些尝到这种滋味呢${heart(1)}」`,
          );

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `昔日迟钝的私处早已被调教得敏锐温热，毫无保留地吞纳着${player_name}的肉棒。`,
            );
            await era.printAndWait(`${target_name}眼神迷离，挂着满足的笑意紧紧依偎在你怀里。`);
          } else if (v_insensible) {
            await era.printAndWait(
              `虽因私处迟钝而在初入时轻蹙眉头，可随着你缓缓抽送，${target_name}很快便泄出绵软的娇吟。`,
            );
          } else {
            await era.printAndWait(`${target_name}唇角微扬，沉浸在肉体交融的欢愉中不愿醒来。`);
          }
        }
        kojo.正常位 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.正常位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「嗯……请再多疼爱我一些吧，这样相拥着，真的好舒服${heart(1)}」`,
          );

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `曾经迟钝的秘处已在一次次亲密中被唤醒，温顺地裹住了${player_name}的侵入。`,
            );
            await era.printAndWait(
              `「主人愿意这样疼爱我，教会我这么温暖的事……我心里满是感激呢${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}惬意地微仰起下巴，唇间逸出一声轻柔的长叹。`,
            );
          } else if (v_insensible) {
            await era.printAndWait(`「唔……顶得好深，整个人都被你填满了${heart(1)}」`);
            await era.printAndWait(
              `${target_name}的私处仍有些迟钝，初入时的异物胀感令她轻轻蹙眉。`,
            );
            await era.printAndWait(
              `可比起那点生涩的不适，被${player_name}紧紧拥在怀里的安心感更让她心跳加速。`,
            );
          } else {
            await era.printAndWait(
              `「被你爱着的感觉，真是太幸福了${heart(1)}……唔，又顶得更深了${heart(1)}」`,
            );
            await era.printAndWait(
              `每当你沉腰顶入最深处，${target_name}便轻颤着溢出细碎柔软的娇喘。`,
            );
          }
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「哈啊……嗯，请再用力抱紧我一些吧${heart(1)}」`,
          );

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `早已觉醒快感的秘处温柔收紧，毫无保留地迎合着${player_name}的每一次推进。`,
            );
            await era.printAndWait(
              `「好舒服……就这样别停下来${heart(1)}，请让我更贴近你吧${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}贴在${player_name}耳畔柔声低语，温热的喘息拂过你的颈侧。`,
            );
          } else if (v_insensible) {
            await era.printAndWait(
              `「唔……慢一点，求你再温柔一点……呀！」`,
            );
            await era.printAndWait(
              `私处尚且迟钝，异物胀痛让${target_name}轻蹙眉头，随着胸口相贴的深入，她羞怯地将脸埋进枕间。`,
            );
            await era.printAndWait(
              `她仰躺着承受一下重过一下的顶弄，双腿不住轻颤，可被${player_name}紧拥入怀的悸动还是悄悄盖过了生涩的酸胀。`,
            );
          } else {
            await era.printAndWait(
              `「我还想……再多感受一些主人的怀抱，所以请别客气……嗯${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}红着脸颊腼腆一笑，试探着轻轻摆动腰肢，眼含依恋地迎合着你的律动。`,
            );
          }
        } else {
          await era.printAndWait(
            `「那，那个……其实再激烈一点，我也没关系的……呀♪」`,
          );
          await era.printAndWait(
            `${maybe_opener('gaze', target, 0.15)}「好，好吧，我会老实说出来的……其实，我还想和你一起变得更舒服呢${heart(1)}」`,
          );

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `原本迟钝的私处如今敏锐温软，随着你的律动自然收紧，将${player_name}牢牢含住。`,
            );
            await era.printAndWait(
              `${target_name}耳尖通红，轻轻环住你的背脊，不好意思地笑着主动抬腰迎合。`,
            );
          } else if (v_insensible) {
            await era.printAndWait(
              `因私处仍带迟钝，被直捣深处时的胀满让${target_name}蹙起眉头，指尖无意识地揪紧了身下的床单。`,
            );
            await era.printAndWait(
              `正面迎入滚烫的柱身时她泄出一声细弱呜咽，可紧贴着${player_name}胸膛的踏实感，仍让她满心悸动地没有推开。`,
            );
          } else {
            await era.printAndWait(
              `${target_name}羞赧地弯起眼角，主动轻晃腰肢贴近你，像个不擅撒娇的孩子般轻声讨好。`,
            );
          }
        }
        kojo.正常位 = 5;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        v_sense >= 3 &&
        (kojo.正常位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……别再顶那里了！再这样下去的话，${scf()}，${sc()}就要……」`,
        );
        await era.printAndWait(
          `「真的撑不住了……明明是被你侵犯，为什么身体却会这么热……！」`,
        );

        if (v_insensible) {
          await era.printAndWait(
            `被唤醒快感的秘穴早已不再迟钝，随着${player_name}正面深顶而温顺收紧，让${target_name}一点点卸下了防备。`,
          );
        }
        kojo.正常位 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (kojo.正常位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……没关系的，请随你的意动起来吧……嗯。」`,
        );

        if (v_insensible) {
          await era.printAndWait(
            `双腿被分开正面迎入滚烫的柱身，尚且迟钝的私处传来生涩的胀痛，${target_name}蹙紧眉头，咬牙忍着没有吭声。`,
          );
        }
        kojo.正常位 = 3;
      } else if (kojo.正常位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……快停下……好痛！」`);
        await era.printAndWait(`${target_name}死死咬住下唇，默默忍受着深处传来的钝痛。`);

        if (v_insensible) {
          await era.printAndWait(
            `正面对视着被覆身贯入，迟钝的私处化不开强行侵入的胀痛，${target_name}紧锁眉头，压抑不住地发出一声痛吟。`,
          );
        }
        kojo.正常位 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 21（背后位，CFLAG:322）
  if (era_flag.selectcom === 21) {
    const hometown_lover = era.get(`talent:${target}:317`) === 4;
    const v_sense = era.get(`abl:${target}:2`) || 0;
    const v_insensible = era.get(`talent:${target}:103`) === 1;

    if (kojo.背后位 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `${target_name}双膝跪在榻上，俯身将额头轻抵床面，主动抬高了腰臀。`,
          );
          await era.printAndWait(
            `「能把${sc()}的第一次献给您……真是太好了${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}扣住她的腰肢，毫不迟疑地将肉棒一贯到底。`,
          );
          await era.printAndWait(
            `挺入途中感到一层薄膜被轻易顶破，温热紧致的内壁随即将阳具严实裹住。`,
          );
          await era.printAndWait(
            `「嗯啊……真的破开了……被您从后面贯进来，心里竟满满都是欢喜……」`,
          );

          if (hometown_lover) {
            await era.printAndWait(
              `在故乡的恋人与眼前带来极致欢愉的肉棒之间，${target_name}似乎早已做出了选择。`,
            );
            await era.printAndWait(
              `「唔……♪……${sc()}现在心里装着的，全都是您的肉棒……再也容不下别人了${heart(1)}」`,
            );
          }
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「要从后面来吗……没关系的，我准备好了……只是，请稍微轻一点……呀啊！」`,
          );
          await era.printAndWait(
            `${player_name}扶稳她的腰际，沉腰将阳具深深送入了她的体内。`,
          );
          await era.printAndWait(
            `顶破处女膜的一瞬，${target_name}忍不住失声痛呼。`,
          );
          await era.printAndWait(
            `「啊……痛意散开之后，里面热得发麻……虽然这姿势让人害羞，可被您这样紧贴着，我好安心……♪」`,
          );

          if (hometown_lover) {
            await era.printAndWait(
              `「嗯啊……${sc()}已经是魔王大人的人了……以后绝不会离开您${heart(1)}」`,
            );
            await era.printAndWait(
              `故乡与昔日恋人的模样，似乎已在${target_name}的脑海里彻底淡去。`,
            );
          }
        } else {
          await era.printAndWait(
            `「别这样……不要用这种像畜生一样的姿势……唔……痛……住手啊！」`,
          );

          if (hometown_lover) {
            await era.printAndWait(`「对不起……我没能守住……对不起……」`);
            await era.printAndWait(
              `${target_name}想起远在故乡的恋人，眼泪顺着脸颊滑落。`,
            );
          }
        }
      } else {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「嗯……请尽管从后面进来吧${heart(1)}哈啊……被您这样彻底占有，果然最舒服了${heart(1)}」`,
          );
          await era.printAndWait(`「请再用力些……把${sc()}里面彻底搅乱吧！」`);

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `${target_name}原本迟钝的私处早已被调教得敏感起来，趴在榻上迎合着身后的撞击，湿热地将${player_name}的阳具吞没进去。`,
            );
          }
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「唔……背对着您实在有些不好意思，可是……」`);
          await era.printAndWait(
            `「啊……明明看不见您的脸，身子却热得发软……真是拿自己没办法……♪」`,
          );
          await era.printAndWait(`「请再多疼爱我一点吧……♪」`);

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `${target_name}原本迟钝的私处已被开发出敏锐的快感，顺从地将${player_name}从身后顶入的阳具紧紧含住。`,
            );
          }
        } else if (has_body_gap(target, 21)) {
          await era.printAndWait(
            `「身子其他地方已经被您逗弄得使不上力，还要我背对着您承受这样陌生的侵入……请您动作轻一些。」`,
          );
          await era.printAndWait(
            `${target_name}伏在榻上微微发抖，看不到身后动静的不安令她抿紧了唇，却连撑起身子的气力都已散尽。`,
          );
        } else {
          await era.printAndWait(
            `「别用这种羞辱人的姿势……停下来……唔啊！」`,
          );

          if (v_insensible) {
            await era.printAndWait(
              `${target_name}本就不易起感觉的私处只觉生硬的异物感直顶深处，她紧蹙眉头压低了痛哼，指节死死扣进褥面。`,
            );
          }
        }
      }
      kojo.背后位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`talent:${target}:75`) === 1 &&
        (kojo.背后位 <= 8 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「嗯哈……啊……再深一点${heart(1)}请从后面再用力顶进来${heart(1)}」`,
          );
          await era.printAndWait(
            `「还不够……还想要您的肉棒……把里面填得满满的吧${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「脑子里已经什么都想不到了……只要有您的肉棒顶进来就好${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}扣住${target_name}的腰臀，一下接一下沉重地向前撞去。`,
          );
          await era.printAndWait(
            `「啊……好深${heart(1)}对不起，明明不该这样贪心，可主人的肉棒实在太舒服了${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「嗯……唔……请不要拔出去……就一直留在里面吧……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}主动晃动着腰臀，柔顺地向${player_name}撒娇讨要。`,
          );
          await era.printAndWait(
            `「我已经……离不开这根肉棒了……唔啊……别停……再深一点${heart(1)}」`,
          );
        }
        kojo.背后位 = 9;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`talent:${target}:75`) === 1 &&
        (kojo.正常位 <= 7 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「啊……再深一点……请继续吧${heart(1)}」`);
          await era.printAndWait(
            `${target_name}一改平日的端庄，柔顺地摆动腰臀迎合着撞击。`,
          );
          await era.printAndWait(
            `「顶到最里面了……主人，请把${sc()}彻底填满吧……${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「${sc()}的身子，里里外外都是为了取悦主人而存在的……${heart(1)}」`,
          );
          await era.printAndWait(`「所以……请随您心意尽情占有吧${heart(1)}」`);
          await era.printAndWait(
            `${target_name}用柔得发颤的嗓音轻声祈求，盼着能被更深地拥入怀中。`,
          );
        } else {
          await era.printAndWait(`「请再多欺负${sc()}这里一点吧${heart(1)}」`);
          await era.printAndWait(
            `「请把主人的精液……全部种进这副只属于您的身子里${heart(1)}」`,
          );
          await era.printAndWait(
            `早已沉溺于欢爱之中的${target_name}不再掩饰羞耻，喉间溢出一声声绵软的娇吟。`,
          );
        }
        kojo.背后位 = 8;
      } else if (
        era.get(`talent:${target}:75`) === 1 &&
        (kojo.正常位 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「啊……请像对待野兽那样，再狠狠顶进来吧${heart(1)}」`,
          );
          await era.printAndWait(
            `「${scf()}……${sc()}早就是这根肉棒的俘虏了${heart(1)}」`,
          );
          await era.printAndWait(
            `每一次抽送，${target_name}的私处都会被搅出细密的白沫与爱液。`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「再……再用力些……好想被您塞得满满的${heart(1)}」`,
          );
          await era.printAndWait(`「除了被您这样贯穿，我已经什么都不想思考了……」`);
          await era.printAndWait(
            `${target_name}仿佛渴求更猛烈的侵犯般，自觉将腰臀抬得更高。`,
          );
        } else {
          await era.printAndWait(
            `「不管被您做几次都不会厌倦……没有这种快感的日子，我已经回不去了……」`,
          );
          await era.printAndWait(`「所以……请再多侵犯我一些吧${heart(1)}」`);
          await era.printAndWait(
            `${target_name}彻底卸下矜持，连深处的花心都在快感中顺从地敞开了。`,
          );
        }
        kojo.背后位 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.背后位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「哈啊……唔……好舒服！这样肆无忌惮地叫出声，真像变成了不知廉耻的野兽……」`,
          );
          await era.printAndWait(
            `「嗯啊……可是好喜欢……被您从后面这样占有，实在太舒服了！」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「啊……里面被撑得好满……请继续使用${sc()}的身子吧${heart(1)}」`,
          );
          await era.printAndWait(
            `「${target_name}就是个最喜欢被从后面狠狠贯入的堕落勇者……♪」`,
          );
        } else {
          await era.printAndWait(
            `「啊……像野兽一样被压在身下交合，竟然这么舒服……${heart(1)}」`,
          );
          await era.printAndWait(
            `「一被您这样顶进来，就觉得自己彻底沦为了您的玩物……可是好满足${heart(1)}」`,
          );
        }
        if (v_sense >= 3 && v_insensible) {
          await era.printAndWait(
            `${target_name}原本迟钝的私处已被调教得极易动情，俯身承受着后背位的撞击，湿滑地吞吐着${player_name}的阳具，爱液不断顺腿滴落。`,
          );
        } else if (v_insensible) {
          await era.printAndWait(
            `尽管${target_name}的私处仍不太敏感，她却清晰地品尝着自己正被从身后侵犯的屈辱与兴奋。`,
          );
        }
        kojo.背后位 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.背后位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「啊……好舒服……请不要停下来……」`,
          );
          await era.printAndWait(
            `「能被你这样拥抱着结合，是我最幸福的事了……嗯啊……♪」`,
          );

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `${target_name}对每一分轻重都敏锐得很，俯身承接着身后的挺进，湿热地裹住了${player_name}的阳具。`,
            );
          } else if (v_insensible) {
            await era.printAndWait(
              `${target_name}的私处本不太敏感，从身后顶入的异物感让她微微蹙起眉头。`,
            );
            await era.printAndWait(
              `可比起那点不适，被${player_name}紧紧拥在怀里的实感更令她心头悸动，她抓紧床单，安静地承受着每一次撞击。`,
            );
          }
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「${sc()}的身子，就是为了像这样承接主人而存在的吧……♪」`,
          );
          await era.printAndWait(
            `「嗯……直到主人满足为止，请把精液满满地注进来吧♪」`,
          );

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `${target_name}原本迟钝的私处已彻底觉醒了快感，伴着微乱的喘息，温顺地将身后贯入的阳具紧紧含住。`,
            );
          } else if (v_insensible) {
            await era.printAndWait(
              `因私处仍不够敏感，从背后抵进深处的异物感令${target_name}轻蹙眉头，喉间溢出一声细弱的呜咽。`,
            );
            await era.printAndWait(
              `但想到正被${player_name}如此亲密地占有，她胸口仍泛起暖意，默默迎合着身后的动作。`,
            );
          }
        } else {
          await era.printAndWait(
            `「哈啊……别把${sc()}里面顶得那么重……呀啊！」`,
          );
          await era.printAndWait(
            `${player_name}扣紧哀叫着的${target_name}的腰臀，更加粗暴地向深处挺送。`,
          );
          await era.printAndWait(`${target_name}禁不住发出一声清脆的惊呼。`);

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `「呀……啊……对不起……明明嘴上喊着不要，被您这样欺负却好舒服${heart(1)}」`,
            );
            await era.printAndWait(
              `已被彻底开发出快感的私处不再迟钝，每一次深顶都源源不断地为${target_name}送去难以招架的欢愉。`,
            );
          } else if (v_insensible) {
            await era.printAndWait(
              `虽说私处还不太容易起感觉，但被从身后紧紧扣住占有的实感仍让${target_name}微微发颤。`,
            );
          } else {
            await era.printAndWait(
              `「呀……啊……对不起……明明嘴上喊着不要，被您这样欺负却好舒服${heart(1)}」`,
            );
          }
        }
        kojo.背后位 = 5;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        v_sense >= 3 &&
        (kojo.背后位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……唔……不行……再被这样用力顶下去的话……」`,
        );
        await era.printAndWait(
          `「脑子里就真的……只剩下这根东西了……啊！」`,
        );

        if (v_insensible) {
          await era.printAndWait(
            `${target_name}敏锐地察觉到那一点变化，趴伏在榻上顺从地吞没了${player_name}从身后顶入的阳具。`,
          );
        }
        kojo.背后位 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (kojo.背后位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `（我竟然……已经能这样乖乖抬起腰承受了吗……）`,
        );
        await era.printAndWait(
          `${target_name}咬住下唇极力忍耐，每逢深处被撞击，仍止不住从齿缝漏出闷哼。`,
        );
        await era.printAndWait(
          `「唔……哈啊……别顶那么深……呜……」`,
        );

        if (v_insensible) {
          await era.printAndWait(
            `看不见身后动静的不安加上迟钝私处传来的生硬异物感，让${target_name}紧皱起眉头，忍不住低声痛呼。`,
          );
        }
        kojo.背后位 = 3;
      } else if (kojo.背后位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「这种程度……休想让我屈服！你把我当成什么了……这姿势简直像对待畜生一样！」`,
        );
        await era.printAndWait(
          `「${scf()}……${sc()}是人，不是你的玩物！这种屈辱的姿势我绝不会……唔啊！」`,
        );

        if (v_insensible) {
          await era.printAndWait(
            `${target_name}的私处本就不易起感觉，从身后强行顶入的异物感只带来阵阵钝痛，她紧锁眉头揪紧床单，从喉间挤出压抑的痛哼。`,
          );
        }
        kojo.背后位 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 22（对面座位，CFLAG:323）
  if (era_flag.selectcom === 22) {
    const v_sense = era.get(`abl:${target}:2`) || 0;
    const v_insensible = era.get(`talent:${target}:103`) === 1;

    if (kojo.对面座位 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「主人……能被您这样面对面拥在怀里，${sc()}觉得好幸福……」`);
        } else {
          await era.printAndWait(`「面对面坐着的话……连把脸藏起来都做不到呢……」`);
        }
      } else {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「嗯……唔……哈啊${heart(1)}」`);
          await era.printAndWait(
            `「一边和主人接吻，一边被这样深深贯入……实在太舒服了${heart(1)}」`,
          );

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `${target_name}原本迟钝的私处早已被调教得极易动情，随着身子沉落，温热紧致地将${player_name}的阳具彻底吞没。`,
            );
          }
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「唔……嗯啊……不行……被您这样亲着，浑身都使不上力了……♪」`,
          );
          await era.printAndWait(
            `「里面……抵得好深……啊……要招架不住了……♪」`,
          );

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `${target_name}再也找不回最初那份迟钝了，她环紧你的脖颈，在近在咫尺的起伏中弓起脊背，柔顺地含住了${player_name}的阳具。`,
            );
          }
        } else {
          await era.printAndWait(
            `「居然还能用这种姿势……唔……请稍微轻一点……」`,
          );
          await era.printAndWait(`${target_name}略显生涩地试着配合摆动腰身。`);

          if (v_insensible) {
            await era.printAndWait(
              `${target_name}的私处本就不太敏感，阳具由下顶入的异物感令她微蹙眉头，只能靠在怀里急促地喘息。`,
            );
          }
        }
      }
      kojo.对面座位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`talent:${target}:75`) === 1 &&
        (kojo.对面座位 <= 8 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「啊……主人的肉棒顶得好深${heart(1)}直抵到最里面了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}喉间溢出甜腻的喘息，坐在${master_name}腿上主动晃动起腰肢。`,
          );
          await era.printAndWait(
            `「请再让我多感受一点……把精液满满地射进深处吧${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「啊${heart(1)}主人的肉棒整根埋进来，让${sc()}舒服得发颤……主人不用动也没关系哦${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}双腿紧紧盘住${master_name}的腰际，忘情地加快了上下起伏。`,
          );
          await era.printAndWait(
            `「嗯哈${heart(1)}太舒服了……${sc()}果然已经离不开这根肉棒了${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「啊……只要肉棒一顶进来，脑子里就一片空白，什么都顾不上了……${heart(1)}」`,
          );
          await era.printAndWait(
            `随着阳具直捣花心，${target_name}眼神彻底迷离，理智早已消散殆尽。`,
          );
          await era.printAndWait(
            `「嗯……唔啊……再顶进来些……快要舒服得发疯了${heart(1)}」`,
          );
        }
        kojo.对面座位 = 9;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`talent:${target}:75`) === 1 &&
        (kojo.正常位 <= 7 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「嗯……主人歇着就好，让${sc()}自己来动吧${heart(1)}」`);
          await era.printAndWait(
            `${target_name}目光迷离而眷恋地望着你，自己缓缓摇动起腰身。`,
          );
          await era.printAndWait(
            `「现在这一刻，这根肉棒是只属于${sc()}的……${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「唔……啊……被您这样紧紧抱着结合，心里满得快要溢出来了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}紧紧搂住${master_name}，抑不住地发出一声声绵软的娇喘。`,
          );
          await era.printAndWait(
            `「${sc()}这里已经完全变成主人的形状了${heart(1)}请一直留在里面别拔出去吧${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「呀啊……最里面紧紧贴在一起了${heart(1)}请再抱紧我一点，别离开${heart(1)}」`,
          );
          await era.printAndWait(
            `如她所愿将腰身贴实后，${target_name}贴在${player_name}耳畔吐出滚烫的喘息。`,
          );
          await era.printAndWait(
            `「哈啊……请用${sc()}这副身子，尽情享受吧${heart(1)}」`,
          );
        }
        kojo.对面座位 = 8;
      } else if (
        era.get(`talent:${target}:75`) === 1 &&
        (kojo.正常位 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「啊……还不够……请再用力顶进来，狠狠欺负里面吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}搂紧${master_name}的肩颈，眉尖在绵密的快感中轻轻颤抖。`,
          );
          await era.printAndWait(`此刻的${target_name}满心满眼只剩下交欢的欢愉。`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「动……请再动起来吧${heart(1)}」`);
          await era.printAndWait(
            `${maybe_opener('lashes', target, 0.15)}「明明不该这么贪心的，可我还想要更多……对不起，实在忍不住了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}顾不得矜持，一边低声撒娇一边主动扭腰贪求着快感。`,
          );
        } else {
          await era.printAndWait(
            `「哈啊${heart(1)}好满……肉棒顶得好舒服${heart(1)}」`,
          );
          await era.printAndWait(
            `「里面已经……彻底受不了了……啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}微微仰起头，失神地大口喘息着贪求更多欢愉。`,
          );
        }
        kojo.对面座位 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.对面座位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「嗯……唔……好喜欢……不管是这样交合，还是主人，我都好喜欢……」`,
          );
          await era.printAndWait(
            `「世上竟有这么美妙的事，真感谢主人亲手教会了我${heart(1)}」`,
          );
          await era.printAndWait(`「所以……请再多陪我做一会儿吧${heart(1)}」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「唔……啊……请再用力顶进来${heart(1)}」`,
          );
          await era.printAndWait(
            `「呀……里面被塞得好紧${heart_black(3)}」`,
          );
          await era.printAndWait(
            `「请再贴紧一些……把我彻底送上云端吧${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「哈啊……好喜欢，真的好喜欢！」`,
          );
          await era.printAndWait(
            `「不要把肉棒拔出去……好想就这样一直和您连在一起！」`,
          );
        }

        if (v_sense >= 3 && v_insensible) {
          await era.printAndWait(
            `${target_name}原本迟钝的私处经由调教已敏锐非凡，源源不断地为她涌来淫靡的快感。`,
          );
        } else if (v_insensible) {
          await era.printAndWait(
            `尽管私处仍不易起感觉，正被肉棒深深占有的实感却在${target_name}脑海中不断回荡。`,
          );
        } else {
          await era.printAndWait(
            `${target_name}的私处仿佛要将${player_name}的肉棒死死留住般，在深处微微蠕动吸吮着。`,
          );
        }
        kojo.对面座位 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.对面座位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「哈啊……请再深一点吻我吧……♪」`);
          await era.printAndWait(`「像这样紧紧相拥着接吻，每次唇舌交缠都让人快要去了……♪」`);
          await era.printAndWait(
            `「唔……再这样亲下去的话……我真的要忍不住了……啊！」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「嗯……唔……哈啊」`);
          await era.printAndWait(
            `「${sc()}这副身子，就是为了与主人相拥结合才存在的吧……♪」`,
          );
          await era.printAndWait(`${target_name}目光柔和，满眼深情地凝望着你。`);
        } else {
          await era.printAndWait(`「哈啊……嗯……好深！」`);
          await era.printAndWait(
            `「别拔出去……请再抱紧我一些，就这样待一会儿吧……♪」`,
          );
        }

        if (v_sense >= 3 && v_insensible) {
          await era.printAndWait(
            `${target_name}原本迟钝的私处早已觉醒了快感，面对面相拥起伏间，甘美的浪潮不断漫上心头。`,
          );
        } else if (v_insensible) {
          await era.printAndWait(
            `虽说私处还不太容易有感觉，但被${player_name}紧紧拥在怀里的暖意已填满了${target_name}的心房。`,
          );
        } else {
          await era.printAndWait(
            `近在咫尺的呼吸交错间，${target_name}软下腰身，湿热的私处本能地绞紧了${player_name}的肉棒。`,
          );
        }
        kojo.对面座位 = 5;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        v_sense >= 3 &&
        (kojo.对面座位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……唔……不要离开……贴得这么紧，一旦分开里面就会空落落的……」`,
        );

        if (v_insensible) {
          await era.printAndWait(
            `${target_name}原本迟钝的私处已被开发得极为敏感，毫无阻滞地将${player_name}的肉棒连根含了进去。`,
          );
        }
        kojo.对面座位 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (kojo.对面座位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        if (v_insensible) {
          await era.printAndWait(
            `${target_name}的私处本就不太敏感，面对面坐实后传来的异物感令她微蹙眉头，双颊却还是泛起了红晕。`,
          );
          await era.printAndWait(`「唔……哈啊……好胀……别顶得这么重……」`);
          await era.printAndWait(`${target_name}咬唇强忍着，仍止不住漏出压抑的痛哼。`);
        } else {
          await era.printAndWait(
            `「唔……为什么不拔出来……这样面对面靠得太近了……啊！」`,
          );
        }
        kojo.对面座位 = 3;
      } else if (kojo.对面座位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「别靠这么近……放手……唔嗯！」`);

        if (v_insensible) {
          await era.printAndWait(
            `${target_name}的私处不易起感觉，由下顶入的异物感只让她紧皱起眉，在怀里发出压抑的痛哼。`,
          );
        }
        kojo.对面座位 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 23（背面座位，CFLAG:324）
  if (era_flag.selectcom === 23) {
    const v_sense = era.get(`abl:${target}:2`) || 0;
    const v_insensible = era.get(`talent:${target}:103`) === 1;

    if (kojo.背面座位 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「被您从背后整个环住……${sc()}这下真的逃不掉了呢……」`);
        } else {
          await era.printAndWait(`「看不见您的表情……心里总觉得有些不安……」`);
        }
      } else {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「呀啊……主人……请再多欺负${sc()}一点吧……${heart_black(3)}」`,
          );

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `倚在怀里任由双手游走揉弄，${target_name}原本迟钝的私处已被调教得湿热敏感，顺从地将${player_name}的阳具连根吞没。`,
            );
          }
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「被您这样从身后整个揽进怀里……总觉得格外害羞呢……呀！」`,
          );
          await era.printAndWait(
            `「真是的，明明正沉浸在您的怀抱里，您却故意使坏……嗯啊……♪」`,
          );

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `${target_name}后脑轻抵着你的肩窝，早已觉醒快感的私处将由下顶入的阳具整根含住，喉间溢出一声声细软轻吟。`,
            );
          }
        } else {
          await era.printAndWait(
            `「别这样……这种姿势顶得太深了……快停下……唔！」`,
          );

          if (v_insensible) {
            await era.printAndWait(
              `${target_name}本来就很难从中得到快感，由下顶入的异物感令她紧锁眉头，在怀里发出压抑的痛哼。`,
            );
          } else {
            await era.printAndWait(
              `阳具直抵深处的饱胀感令${target_name}呼吸急促，忍不住轻颤起来。`,
            );
          }
        }
      }
      kojo.背面座位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`talent:${target}:75`) === 1 &&
        (kojo.背面座位 <= 8 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「嗯啊……请再动快一点${heart(1)}让我再好好尝尝这滋味${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}脱口而出的话语早已淫靡露骨得令人面红耳赤。`,
          );
          await era.printAndWait(
            `「啊……肉棒在里面顶得清清楚楚……实在太舒服了${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「嗯哈……请再多欺负我一些吧${heart(1)}」`,
          );
          await era.printAndWait(
            `「胸前快被揉得发麻了，下面也被顶得又酸又胀……请尽管用力干我吧${heart(1)}」`,
          );
          await era.printAndWait(
            `沉溺在极乐中的${target_name}早已抛开一切杂念，只顾着迎合怀中的动作。`,
          );
        } else {
          await era.printAndWait(
            `「唔……不要把肉棒拔出去……请让我再多舒服一会儿吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}彻底敞开双腿，毫不掩饰贪念地上下摇晃起腰身。`,
          );
          await era.printAndWait(
            `「哈啊……好舒服……里面又热又软，整个人都要散架了${heart(1)}」`,
          );
        }
        kojo.背面座位 = 9;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`talent:${target}:75`) === 1 &&
        (kojo.正常位 <= 7 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「啊……嗯哈……顶到最深处了……${heart(1)}」`);
          await era.printAndWait(
            `阳具刚抵上花心，${target_name}便抑不住溢出甜软的娇吟。`,
          );
          await era.printAndWait(
            `「不行了……这根肉棒是${sc()}的，只属于${sc()}一个人……嗯啊${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「啊……请再多占有${sc()}这里吧${heart(1)}把里面彻底搅乱也没关系${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}大敞双腿倚在怀中，柔顺而放浪地前后摇摆着腰肢。`,
          );
          await era.printAndWait(
            `「只顾着自己贪欢真是对不起……可是${heart(1)}身子根本停不下来啊${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「请再多侵犯我吧${heart(1)}把${sc()}这副不知廉耻的身子彻底染上您的味道${heart(1)}」`,
          );
          await era.printAndWait(`${target_name}挺起腰身，声音里带着几分动情的哭腔。`);
          await era.printAndWait(
            `「请用主人的精液把里面填得满满的吧……拜托了${heart(1)}」`,
          );
        }
        kojo.背面座位 = 8;
      } else if (
        era.get(`talent:${target}:75`) === 1 &&
        (kojo.正常位 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `${maybe_opener('lashes', target, 0.15)}「啊……用这么羞耻的姿势，反而比平时还要舒服呢${heart(1)}」`,
          );
          await era.printAndWait(
            `「哈啊……${scf()}，${sc()}已经……彻底沦陷了……${heart(1)}」`,
          );
          await era.printAndWait(`${target_name}完全沉溺于情欲之中，娇喘连连。`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「好深……肉棒顶得好深……${heart(1)}」`);
          await era.printAndWait(
            `「呀啊${heart(1)}${sc()}里面不由自主地越收越紧了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的花穴仿佛痉挛般一阵阵紧紧绞缩着。`,
          );
        } else {
          await era.printAndWait(
            `「嗯哈……这滋味实在太让人上瘾了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}贪婪地上下起伏着腰肢，细细品味着${master_name}的肉棒。`,
          );
          await era.printAndWait(`「请再多欺负我一些吧${heart(1)}」`);
        }
        kojo.背面座位 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.背面座位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「哈啊${heart_black(1)}低头就能清清楚楚看见肉棒进出的模样……实在太羞人了${heart(1)}」`,
          );
          await era.printAndWait(
            `「可这样敞开着被您占有，反而让人兴奋得发抖${heart(1)}」`,
          );
          await era.printAndWait(
            `「请再多再狠一点操我吧……主人${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「哈啊……还不够……请再用力些……${heart(1)}」`,
          );
          await era.printAndWait(
            `「一边揉着胸前，一边把下面顶得这么重……唔……受不了了${heart_black(1)}」`,
          );
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「啊……又要去了${heart(1)}」`);
        } else {
          await era.printAndWait(
            `「呀啊……请再多欺负里面吧……♪」`,
          );
          await era.printAndWait(
            `「${sc()}这副身子，本就是为了取悦主人而存在的${heart_black(1)}」`,
          );
          await era.printAndWait(
            `「所以请不用客气，尽情玩弄吧${heart(1)}」`,
          );
        }

        if (v_sense >= 3 && v_insensible) {
          await era.printAndWait(
            `背靠在你胸前承受由下往上的顶弄，${target_name}原本迟钝的私处早已敏锐不堪，不断涌出淫靡的快感。`,
          );
        } else if (v_insensible) {
          await era.printAndWait(
            `虽然私处仍不太容易起感觉，但整个人被揽在怀里肆意占有的羞耻感仍在${target_name}心头翻涌。`,
          );
        } else {
          await era.printAndWait(
            `在结合处一览无余的羞耻感中，${target_name}呼吸越发急促，私处本能地绞紧了${player_name}的肉棒。`,
          );
        }
        kojo.背面座位 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.背面座位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「哈啊……唔……请再多爱我一点……」`,
          );
          await era.printAndWait(
            `「明明是这么让人害羞的姿势，只要被您从背后稳稳抱着……」`,
          );
          await era.printAndWait(
            `「心里就满是安稳和欢喜……身子也暖得发颤……嗯啊${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「主人……嗯啊……${heart(1)}」`);
          await era.printAndWait(
            `「被您这样抱在腿上摆弄，感觉自己就像成了主人专属的玩偶一样……${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}听见这番软糯的表白，握住${target_name}的腰肢轻轻晃动起来。`,
          );
          await era.printAndWait(
            `「呀啊！只要是主人的话……当个玩偶我也很欢喜！」`,
          );
        } else {
          await era.printAndWait(`「哈啊……嗯${heart(1)}好深……」`);
          await era.printAndWait(
            `「主人的怀抱好暖和……被您这样温柔地裹在怀里……${heart(1)}」`,
          );
          await era.printAndWait(
            `「光是一想到正被主人疼爱着，身子就快要受不了了……啊${heart(1)}」`,
          );
        }

        if (v_sense >= 3 && v_insensible) {
          await era.printAndWait(
            `${target_name}连呼吸都变得细碎起来，倚在怀里随抽送起伏，甘美的颤栗一阵阵漫过全身。`,
          );
        } else if (v_insensible) {
          await era.printAndWait(
            `私处虽仍不够敏感，可被${player_name}从身后稳稳拥抱占有的安心感，却让${target_name}心头满溢柔情。`,
          );
        } else {
          await era.printAndWait(
            `倚在你胸前承受由下往上的贯穿，${target_name}轻咬下唇，私处却诚实地缠紧了${player_name}的阳具。`,
          );
        }
        kojo.背面座位 = 5;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        v_sense >= 3 &&
        (kojo.背面座位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「啊……不用顶那么重……里面也已经……已经有感觉了……呜……」`,
        );

        if (v_insensible) {
          await era.printAndWait(
            `${target_name}原本迟钝的私处已被开发出快感，将${player_name}由下顶入的阳具整根吞下，忍不住偏头埋进枕间轻喘。`,
          );
        }
        kojo.背面座位 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (kojo.背面座位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「把腿……再分开一点会好受些吗……唔……好深……顶到最里面了！」`,
        );

        if (v_insensible) {
          await era.printAndWait(
            `${target_name}的私处仍不太容易起感觉，深处传来的异物感令她微蹙眉头，从喉间溢出一声难耐的闷哼。`,
          );
        }
        kojo.背面座位 = 3;
      } else if (kojo.背面座位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「别从后面压着我……这种姿势从下面顶进来太深了……唔！」`,
        );

        if (v_insensible) {
          await era.printAndWait(
            `${target_name}的私处本就不易起感觉，强行从下方贯入的异物感让她紧皱眉头，发出压抑的痛哼。`,
          );
        } else {
          await era.printAndWait(
            `阳具直捣深处带来的压迫令${target_name}面露痛苦，只能急促地喘息。`,
          );
        }
        kojo.背面座位 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 26（正常位肛交，CFLAG:327）
  if (era_flag.selectcom === 26) {
    const a_sense = era.get(`abl:${target}:3`) || 0;
    const a_insensible = era.get(`talent:${target}:105`) === 1;

    if (kojo.正常位肛交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「唔……明明那里本不该用来接纳肉棒的……」`,
        );
        await era.printAndWait(
          `「可后穴被您一点点撑开的感觉……却让人发颤得停不下来${heart(1)}」`,
        );

        if (a_sense >= 3 && a_insensible) {
          await era.printAndWait(
            `眼睁睁看着滚烫阳具正面没入后庭，${target_name}原本迟钝的后穴已被调教出快感，将肉棒连根吞入，喉间逸出淫靡的呻吟。`,
          );
        }
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「不……那里怎么能放得下您的东西……呀！」`,
        );
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「啊……竟然真的整根进去了……好胀，可心里又酥又麻……」`,
        );

        if (a_sense >= 3 && a_insensible) {
          await era.printAndWait(
            `${target_name}原本迟钝的后穴已被开发出快感，顺从地将阳具连根含住，忍不住轻声娇喘起来。`,
          );
        }
      } else if (has_body_gap(target, 26)) {
        await era.printAndWait(
          `「前面早已让您折腾得发软了，后面却连一点准备都没有……魔王大人，这种地方真的不行，请再缓一缓吧。」`,
        );
        await era.printAndWait(
          `${target_name}看着逼近的炽热，眼底满是无措与羞赧，原本松软的腰臀瞬间绷得笔直。`,
        );
      } else {
        await era.printAndWait(
          `「住手……那里绝对不行……别进来！连后面都要这样糟践吗……唔！」`,
        );

        if (a_insensible) {
          await era.printAndWait(
            `${target_name}生涩迟钝的后穴被强行连根贯入，她失声痛呼，仰躺着的十指止不住地发颤。`,
          );
        }
      }
      kojo.正常位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        a_sense >= 3 &&
        (kojo.正常位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「啊……后穴被顶得好舒服${heart(1)}」`);
          await era.printAndWait(
            `「请再用力侵犯我吧……不要停下来${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「嗯啊……不行了……${sc()}已经快要招架不住了${heart(1)}」`,
          );
          await era.printAndWait(
            `「连后穴被侵犯都能感到这么强烈的欢愉……我已经彻底堕落了啊${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「主人……请再深再用力些侵犯我的后穴吧${heart(1)}」`,
          );
          await era.printAndWait(
            `「唔……还差一点……要去了……去了${heart(1)}」`,
          );
        }

        if (a_insensible) {
          await era.printAndWait(
            `正面相望间后庭被连根填满，${target_name}原本迟钝的后穴早已被调教得极易动情，在淫靡的呻吟中彻底软下了腰身。`,
          );
        }
        kojo.正常位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.正常位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (a_insensible) {
          await era.printAndWait(
            `「主人……请再多侵犯我的后穴吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}迟钝的后穴将阳具连根吞下，她似是乐在其中地轻轻扭动起腰肢。`,
          );
        } else {
          await era.printAndWait(
            `「主人……请再多侵犯我的后穴吧${heart(1)}」`,
          );
          await era.printAndWait(
            `「唔……还差一点……要去了……去了${heart(1)}」`,
          );
        }
        kojo.正常位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        a_sense >= 3 &&
        (kojo.正常位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「啊……全都进到里面了……哈啊……♪」`,
          );
          await era.printAndWait(
            `「明明不该这样的……可后面实在太有感觉了……受不了了${heart_black(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「唔……后面怎么会这么敏感……对不起，显得太不知廉耻了……」`,
          );
          await era.printAndWait(
            `「可是……我实在忍不住了啊${heart(1)}」`,
          );
        }

        if (a_insensible) {
          await era.printAndWait(
            `看着滚烫阳具正面一点点没入后庭，${target_name}已被开发出快感的后穴紧紧含住肉棒，喉间溢出细碎的娇喘。`,
          );
        }
        kojo.正常位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.正常位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「啊……被一点点撑开了……连后面也要变成只为您敞开的地方了${heart(1)}」`,
        );

        if (a_insensible) {
          await era.printAndWait(
            `仰躺着承受肉棒挤开紧缩后庭的胀痛，${target_name}迟钝的后穴在连根吞入的一瞬，仍令她忍不住轻呼出声。`,
          );
        }
        kojo.正常位肛交 = 4;
      } else if (
        a_sense >= 3 &&
        (kojo.正常位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……不行……不能再继续了……再这样下去，身子会彻底变得奇怪的……」`,
        );

        if (a_insensible) {
          await era.printAndWait(
            `${target_name}原本迟钝的后穴已被开发出快感，将阳具连根吞下后，不由自主地溢出了愉悦的呻吟。`,
          );
        }
        kojo.正常位肛交 = 3;
      } else if (kojo.正常位肛交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「这种事是不对的……求你停下来……不要再往里面顶了……唔！」`,
        );

        if (a_insensible) {
          await era.printAndWait(
            `粗热阳具强行挤入迟钝生涩的后庭，${target_name}压抑不住痛呼，在直肠深处的抽送中浑身发软。`,
          );
        }
        kojo.正常位肛交 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 27（背后位肛门，CFLAG:328）
  if (era_flag.selectcom === 27) {
    const a_sense = era.get(`abl:${target}:3`) || 0;
    const a_insensible = era.get(`talent:${target}:105`) === 1;

    if (kojo.背后位肛交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「啊……明明连野兽都不会这样，可被您从后面顶进后穴，竟这么让人着迷${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}的后庭仿佛期待着被占有般柔顺地敞开，吞入了${player_name}的阳具，令她羞红了双颊。`,
        );

        if (a_sense >= 3 && a_insensible) {
          await era.printAndWait(
            `已被彻底开发过的后穴将从身后顶入的肉棒尽数含住，紧致地裹出令人沉醉的快感。`,
          );
        }
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「啊……那里本不该用来承受的……唔……可身子却自己软下来了……♪」`,
        );
        await era.printAndWait(
          `嘴上还带着几分羞怯，${target_name}的后穴却已诚实地将阳具缓缓吞入。`,
        );

        if (a_sense >= 3 && a_insensible) {
          await era.printAndWait(
            `经过调教的后庭顺从地含住从身后顶入的阳具，一阵阵紧致地绞动着。`,
          );
        }
      } else if (has_body_gap(target, 27)) {
        await era.printAndWait(
          `「明明别处还留着您方才留下的燥热，怎么能从背后按着我闯进从未开启的地方……请停一下，真的太勉强了。」`,
        );
        await era.printAndWait(
          `${target_name}伏在榻上轻轻打颤，陌生的压迫感抵在生涩的后庭，令她连呼吸都变得小心翼翼。`,
        );
      } else {
        await era.printAndWait(`「住手！别往那里顶……痛……快停下来！」`);
        await era.printAndWait(
          `${player_name}按住试图挣脱的${target_name}，强行侵犯着她的后庭。`,
        );

        if (a_insensible) {
          await era.printAndWait(
            `肉棒每在生涩迟钝的后穴里抽送一下，${target_name}便抑不住发出一声痛呼。`,
          );
        }
      }
      kojo.背后位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        a_sense >= 3 &&
        (kojo.背后位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「哈啊……唔……后面好舒服${heart(1)}」`);
          await era.printAndWait(
            `「请再用力些……尽情侵犯我的后穴吧${heart(1)}」`,
          );

          if (a_insensible) {
            await era.printAndWait(
              `趴伏在榻上被连根贯穿后庭，${target_name}原本迟钝的后穴早已被调教得极易动情，她在淫靡的呻吟中彻底软下了腰身。`,
            );
          }
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「啊……后穴被彻底撑开了……里面已经牢牢记住主人的形状了${heart(1)}」`,
          );
          await era.printAndWait(
            `${maybe_opener('profile', target, 0.15)}「唔……顶得太重了……不行……快要受不了了${heart(1)}」`,
          );

          if (a_insensible) {
            await era.printAndWait(
              `扶着臀瓣从身后不断深顶，${target_name}已被开发出快感的后穴湿热地迎合着抽送，喉间逸出放浪的呻吟。`,
            );
          }
        } else {
          await era.printAndWait(
            `「哈啊……不行了……再这样顶下去，我真的除了后面被您填满之外，什么都不想思考了${heart(1)}」`,
          );
          await era.printAndWait(`「嗯啊……再深一点……哈啊${heart(1)}」`);

          if (a_insensible) {
            await era.printAndWait(
              `${target_name}已经习惯了这一切，最初的麻木不觉间消散了，每一次抽送都带来绵绵不绝的欢愉。`,
            );
          }
        }
        kojo.背后位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.背后位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……不行了……再这样下去，我真的除了后面被您占有之外，什么都顾不上了……」`,
        );
        await era.printAndWait(`「嗯啊……请再用力些${heart(1)}」`);

        if (a_insensible) {
          await era.printAndWait(
            `翘高腰臀承受身后的撞击，${target_name}迟钝的后穴在将肉棒连根吞入的一瞬，仍激得她失声轻呼。`,
          );
        }
        kojo.背后位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        a_sense >= 3 &&
        (kojo.背后位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (a_insensible) {
          if (rand_n(2) === 0) {
            await era.printAndWait(
              `「啊……明明是用这么羞耻的姿势被顶进后穴，可心里却好欢喜……好舒服……♪」`,
            );
            await era.printAndWait(
              `俯身承受着身后的抽送，${target_name}已被开发出快感的后穴每次被顶入，都令她抑不住逸出柔媚的娇喘。`,
            );
          } else {
            await era.printAndWait(
              `「呀啊……唔……不行了，快感实在太强烈了……啊${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}原本迟钝的后穴早已在调教中彻底觉醒，每一次抽送都源源不断地涌来甘美的颤栗。`,
            );
          }
        } else {
          if (rand_n(2) === 0) {
            await era.printAndWait(
              `「啊……明明是用这么羞耻的姿势被顶进后穴，可心里却好欢喜……好舒服……♪」`,
            );
            await era.printAndWait(
              `${target_name}已被调教驯服的后穴顺从地吞没了${player_name}的阳具，她在身后的抽送中双腿微微打颤。`,
            );
          } else {
            await era.printAndWait(
              `「呀啊……唔……不行了，快感实在太强烈了……啊${heart(1)}」`,
            );
            await era.printAndWait(
              `被从身后侵犯着已然敏感的后庭，${target_name}抑不住发出一声声绵软的娇喘。`,
            );
          }
        }
        kojo.背后位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.背后位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「啊……全都进到里面了……虽然还有点胀，可感觉好暖……♪」`,
        );

        if (a_insensible) {
          await era.printAndWait(
            `每当肉棒在迟钝的后庭里抽送一下，${target_name}便忍不住轻呼出声。`,
          );
        }
        kojo.背后位肛交 = 4;
      } else if (
        a_sense >= 3 &&
        (kojo.背后位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        if (a_insensible) {
          await era.printAndWait(
            `「明明讨厌这种姿势……唔……可后面为什么会这么舒服……快停下……」`,
          );
          await era.printAndWait(
            `${target_name}已不像最初那样迟钝，连细微的动作都能察觉，俯身承受着身后的抽送，口中忍不住逸出破碎的娇喘。`,
          );
        } else {
          await era.printAndWait(
            `「明明讨厌这种姿势……唔……可后面为什么会这么舒服……快停下……」`,
          );
          await era.printAndWait(
            `${target_name}的后穴经由调教已变得极易动情，唇间不由自主地泄出甜腻的呻吟。`,
          );
        }
        kojo.背后位肛交 = 3;
      } else if (kojo.背后位肛交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……好胀，好难受……别再往里面顶了……」`);
        await era.printAndWait(
          `你按住试图逃离的${target_name}，毫不留情地侵犯着她的后庭。`,
        );

        if (a_insensible) {
          await era.printAndWait(
            `阳具每在生涩迟钝的后穴里抽动一下，${target_name}便抑不住发出一声痛呼。`,
          );
        }
        kojo.背后位肛交 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 28（对面座位肛交，CFLAG:329）
  if (era_flag.selectcom === 28) {
    const a_sense = era.get(`abl:${target}:3`) || 0;
    const a_insensible = era.get(`talent:${target}:105`) === 1;

    if (kojo.对面座位肛交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「啊……后穴里面变得好舒服……嘻，${sc()}也很乐在其中呢${heart(1)}」`,
        );

        if (a_sense >= 3 && a_insensible) {
          await era.printAndWait(
            `近距离相望间由下顶入后庭，${target_name}已被调教出快感的后穴将肉棒连根吞没，喉间逸出淫靡的娇喘。`,
          );
        }
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「啊……用这样面对面的姿势顶进后面……${sc()}的脑子都乱成一团了……请紧紧抱住我好吗？」`,
        );

        if (a_sense >= 3 && a_insensible) {
          await era.printAndWait(
            `${target_name}双臂环紧你的脖颈，已然觉醒快感的后穴一将肉棒连根含住，她便禁不住娇喘出声。`,
          );
        }
      } else if (has_body_gap(target, 28)) {
        await era.printAndWait(
          `「后面还一点都不习惯，您还要这样面对面抱着我往下按……靠得这么近，我连躲都没地方躲了。」`,
        );
        await era.printAndWait(
          `${target_name}无措地扶住你的肩头，滚烫的脸颊几乎贴在你颈侧，身下却因陌生撑开而微微发抖。`,
        );
      } else {
        await era.printAndWait(`「唔……真的顶进去了……后面涨得好奇怪……」`);

        if (a_insensible) {
          await era.printAndWait(
            `近距离对视中，${target_name}生涩迟钝的后穴被阳具连根贯入，她抑不住失声痛呼。`,
          );
        }
      }
      kojo.对面座位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        a_sense >= 3 &&
        (kojo.对面座位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `${maybe_opener('lashes', target, 0.15)}「啊……请再用力顶进来！${heart(1)}」`,
          );
          await era.printAndWait(
            `「呀啊……后穴被彻底撑开了……里面又热又麻，变得好奇怪${heart(1)}」`,
          );

          if (a_insensible) {
            await era.printAndWait(
              `${target_name}双臂环紧你的脖颈，已被调教出快感的后穴连根吞下阳具，紧抱着${player_name}溢出一声声淫靡的喘息。`,
            );
          } else {
            await era.printAndWait(
              `每当阳具从下方顶入后穴，${target_name}便用力抱紧${player_name}，贴在耳边娇喘连连。`,
            );
          }
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「唔啊……用后面来做好舒服……我好喜欢${heart(1)}」`,
          );
          await era.printAndWait(`「请再多再狠一点欺负我吧……♪」`);

          if (a_insensible) {
            await era.printAndWait(
              `面对面坐入怀中，${target_name}已被调教出快感的后庭缓缓吞没滚烫阳具，紧搂着${player_name}发出放浪的呻吟。`,
            );
          }
        } else {
          await era.printAndWait(
            `「呀啊……好舒服……后面里面又紧又热，快要受不了了${heart(1)}」`,
          );
          await era.printAndWait(
            `「请再多欺负我一些吧……除了您的肉棒，我已经什么都不想了${heart(1)}」`,
          );

          if (a_insensible) {
            await era.printAndWait(
              `相拥端坐着借体重沉入深处，${target_name}已被调教出快感的后穴紧紧裹住肉棒，搂着${player_name}发出了沉醉的喘息。`,
            );
          }
        }
        kojo.对面座位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.对面座位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (a_insensible) {
          await era.printAndWait(
            `「啊……再深一点……请再用力顶进来！${heart(1)}」`,
          );
          await era.printAndWait(
            `「呀啊……后穴被彻底撑开了……里面变得好奇怪${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}迟钝的后穴一将${player_name}的肉棒连根吞下，她便死死抱住${player_name}不肯松手。`,
          );
        } else {
          await era.printAndWait(
            `「啊……请再用力顶进来！${heart(1)}」`,
          );
          await era.printAndWait(
            `「呀啊……后穴被彻底撑开了……里面变得好奇怪${heart(1)}」`,
          );
          await era.printAndWait(
            `每当阳具从下方抽送后庭，${target_name}便忍不住溢出一声声娇喘。`,
          );
        }
        kojo.对面座位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        a_sense >= 3 &&
        (kojo.对面座位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「嗯……请再激烈一点吧……♪」`);
          await era.printAndWait(
            `「连这里都已经完全成了主人专属的地方……啊……请再多爱我一些！」`,
          );
        } else {
          await era.printAndWait(
            `「唔……明明被您这样粗暴地顶进后面，身子却舒服得发软……」`,
          );
          await era.printAndWait(
            `「好想一直被主人这样爱着……哈啊${heart(1)}」`,
          );
        }

        if (a_insensible) {
          await era.printAndWait(
            `近距离相拥承受由下往上的顶弄，${target_name}已觉醒快感的后穴连根吞下阳具，紧抱着${player_name}娇喘出声。`,
          );
        }
        kojo.对面座位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.对面座位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啊……请继续动吧……能这样贴着您，我好喜欢……」`);

        if (a_insensible) {
          await era.printAndWait(
            `${target_name}迟钝的后穴刚将${player_name}的肉棒连根含住，她便紧紧搂住${player_name}不愿松开。`,
          );
        }
        kojo.对面座位肛交 = 4;
      } else if (
        a_sense >= 3 &&
        (kojo.对面座位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……再这样被您抱着顶下去，${sc()}真的要沦为您的玩物了……♪」`,
        );

        if (a_insensible) {
          await era.printAndWait(
            `近距离相望间，${target_name}已被开发出快感的后穴将阳具连根含住，忍不住发出了难耐的呻吟。`,
          );
        }
        kojo.对面座位肛交 = 3;
      } else if (kojo.对面座位肛交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「别这样……好难受……再往下按真的受不了了……唔！」`,
        );

        if (a_insensible) {
          await era.printAndWait(
            `面对面承受后庭的生硬胀痛，${target_name}生涩的后穴连根吞入阳具时，她咬紧下唇发出一声痛呼。`,
          );
        }
        kojo.对面座位肛交 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 29（背面座位肛交，CFLAG:330）
  if (era_flag.selectcom === 29) {
    const a_sense = era.get(`abl:${target}:3`) || 0;
    const a_insensible = era.get(`talent:${target}:105`) === 1;

    if (kojo.背面座位肛交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「啊……后穴被这样从下面顶进来，竟然这么舒服！」`,
        );
        await era.printAndWait(
          `「请抱紧我……尽管肆意侵犯我的后穴吧${heart(1)}」`,
        );

        if (a_sense >= 3 && a_insensible) {
          await era.printAndWait(
            `双腿被向两侧捞起在怀中起伏，${target_name}已被调教出快感的后穴连根吞下阳具，喉间溢出淫靡的呻吟。`,
          );
        }
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「唔……难得被您从背后这样温柔地揽在怀里……♪」`,
        );
        await era.printAndWait(
          `「却偏偏用这姿势顶进后面……啊……哈啊${heart(1)}」`,
        );

        if (a_sense >= 3 && a_insensible) {
          await era.printAndWait(
            `背靠在你胸前承受由下往上的顶入，${target_name}已觉醒快感的后穴一将肉棒连根含住，便忍不住娇喘出声。`,
          );
        }
      } else if (has_body_gap(target, 29)) {
        await era.printAndWait(
          `「身前早被您爱抚得失了分寸，如今还被您从背后揽在怀里往生涩的后面沉下去……请慢一点，我实在跟不上。」`,
        );
        await era.printAndWait(
          `${target_name}背靠在你胸前轻颤不止，怀抱虽算安稳，身后陌生的异物感仍让她紧蹙起秀眉。`,
        );
      } else {
        await era.printAndWait(
          `「唔……撑开了……后面被撑得好痛……快停下！」`,
        );

        if (a_insensible) {
          await era.printAndWait(
            `背靠在你胸前被由下顶入直肠，${target_name}生涩迟钝的后穴刚吞入阳具便疼得她失声痛呼，指节死死揪紧了床单。`,
          );
        } else {
          await era.printAndWait(
            `${target_name}被从下方抽插着后庭，忍不住发出了痛苦的呻吟。`,
          );
        }
      }
      kojo.背面座位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        a_sense >= 3 &&
        (kojo.背面座位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「呀啊……后面好舒服……实在太舒服了……${heart(1)}」`,
          );
          await era.printAndWait(
            `「后穴已经……爽得什么都顾不上了……唔啊……受不了了${heart(1)}」`,
          );

          if (a_insensible) {
            await era.printAndWait(
              `倚在怀里低头看着后庭吞吐阳具，${target_name}已被调教出快感的后穴将肉棒连根含住，彻底卸下防备发出了淫靡的呻吟。`,
            );
          } else {
            await era.printAndWait(
              `${target_name}唇角挂着银丝，彻底沉浸在后庭传来的快感之中。`,
            );
          }
        } else {
          await era.printAndWait(
            `「唔……不行……别那样顶弄后面深处啊${heart(1)}」`,
          );
          await era.printAndWait(
            `「真是的，光顾着欺负后面……那里都变得这么舒服了${heart(1)}」`,
          );

          if (a_insensible) {
            await era.printAndWait(
              `双腿被向两侧托起在怀中起伏，${target_name}已被调教出快感的后穴贪婪地连根吞下阳具，腰肢画着圈不断扭动。`,
            );
          } else {
            await era.printAndWait(
              `${target_name}放浪地摇摆腰肢，一边收紧后穴一边细细品味着${player_name}的肉棒。`,
            );
          }
        }
        kojo.背面座位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.背面座位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……不行……别那样顶弄后面深处啊${heart(1)}」`,
        );
        await era.printAndWait(
          `「真是的，光顾着欺负后面……那里都变得这么舒服了${heart(1)}」`,
        );

        if (a_insensible) {
          await era.printAndWait(
            `${target_name}迟钝的后穴将${player_name}的肉棒连根吞下，她愉悦地画着圈扭动起腰肢。`,
          );
        } else {
          await era.printAndWait(
            `${target_name}放浪地摇摆着腰身，细细品味着你的肉棒。`,
          );
        }
        kojo.背面座位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        a_sense >= 3 &&
        (kojo.背面座位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「啊……哪怕是这么羞耻的姿势，后面还是好有感觉……请继续吧……」`,
          );
          await era.printAndWait(
            `「再来……请再多疼爱我后面一点吧……♪」`,
          );

          if (a_insensible) {
            await era.printAndWait(
              `倚在怀里看着后庭吞吐阳具，${target_name}已觉醒快感的后穴连根含住肉棒，腰肢发软地央求着更多。`,
            );
          }
        } else {
          await era.printAndWait(
            `「唔……自从体会过后面也能这么舒服之后……」`,
          );
          await era.printAndWait(
            `${maybe_opener('lashes', target, 0.15)}「就已经……再也舍不得放开这种滋味了……嗯啊……♪」`,
          );

          if (a_insensible) {
            await era.printAndWait(
              `双腿被向两侧捞起轻轻摇晃，${target_name}已觉醒快感的后穴连根吞下阳具，神情彻底沉醉在快感之中。`,
            );
          } else {
            await era.printAndWait(
              `沉醉在后庭欢愉里的${target_name}，此刻已全无往日圣女般的矜持模样。`,
            );
          }
        }
        kojo.背面座位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.背面座位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……被您这样欺负后面，竟也觉得好舒服……」`,
        );

        if (a_insensible) {
          await era.printAndWait(
            `${target_name}迟钝的后穴一将${player_name}的肉棒连根吞下，她便露出愉悦的神情。`,
          );
        }
        kojo.背面座位肛交 = 4;
      } else if (
        a_sense >= 3 &&
        (kojo.背面座位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「啊……后面竟然……也能这么舒服吗……唔……♪」`,
        );

        if (a_insensible) {
          await era.printAndWait(
            `倚在怀中承受后庭的吞吐，${target_name}已被开发出快感的后穴连根含住肉棒，激得她忍不住失声轻呼。`,
          );
        }
        kojo.背面座位肛交 = 3;
      } else if (kojo.背面座位肛交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……别从下面顶得这么深……放开我……」`);

        if (a_insensible) {
          await era.printAndWait(
            `双腿被托起承受直肠深处的贯入，${target_name}生涩迟钝的后穴刚吞入阳具，便疼得她发出压抑的痛呼。`,
          );
        } else {
          await era.printAndWait(
            `背靠在怀里一边被揉弄胸前一边承受后庭抽送，${target_name}忍不住发出痛苦的呻吟。`,
          );
        }
        kojo.背面座位肛交 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 30（手淫，CFLAG:331）
  if (era_flag.selectcom === 30) {
    const _rod_30 = player_rod_mode();
    if (_rod_30 !== 'penis') {
      return await speak_rod_branch_K0(30, _rod_30, target, target_name, player_name, rand_n, mark_first_played);
    }
    const serve = era.get(`abl:${target}:16`) || 0;
    const semen_addict = era.get(`abl:${target}:32`) || 0;
    const penis = era.get(`talent:${era_flag.player}:318`) || 0;

    if (kojo.手淫 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「呵呵……像这样握在手里上下套弄，手感真不错呢${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「能亲手触碰主人的这里……我一定会用心侍奉，让您舒服的……♪」`,
        );
      } else if (serve >= 3) {
        await era.printAndWait(`「哈啊……握在手里好烫，跳动得好厉害……」`);
      } else {
        await era.printAndWait(`「别逼我碰这种东西……唔，怎么这么烫……」`);
      }
      kojo.手淫 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        serve >= 3 &&
        (kojo.手淫 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (penis === 1) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「好雄伟的肉棒……两只手都合拢不住呢${heart(1)}」`);
        } else if (penis === 2) {
          await era.printAndWait(
            `「这么小巧却精神十足地挺立着呢${heart(1)}真可爱，想快点射出来吗${heart(1)}」`,
          );
        } else if (penis === 3) {
          await era.printAndWait(
            `「啊……${heart(1)}把包皮轻轻褪开，浓郁的雄性气味就散出来了……真让人欢喜${heart(1)}」`,
          );
        } else if (penis === 4) {
          await era.printAndWait(
            `「这样骇人的尺寸……${heart(1)}光是用手握着，脑子都要发晕了${heart(1)}」`,
          );
        }
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「啊……光是握住这根肉棒，心口就已经按捺不住了${heart(1)}」`,
          );
          await era.printAndWait(
            `「让我这样侍奉您一整天都没问题，只是……别在我掌心里跳得这么厉害嘛${heart(1)}」`,
          );
          if (semen_addict >= 3) {
            await era.printAndWait(
              `「要是快要射精了，请直接射进${sc()}嘴里吧……求您了，喉咙渴得受不了了${heart(1)}」`,
            );
          }
        } else {
          await era.printAndWait(
            `「哈啊……在掌心里越来越硬了……如果舒服的话，请随时射出来吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}仿佛由衷珍爱般，温柔而熟练地用手上下套弄着阳具。`,
          );
          await era.printAndWait(
            `「现在这根肉棒全都在${sc()}掌心里呢……真是太棒了${heart(1)}」`,
          );
          if (semen_addict >= 3) {
            await era.printAndWait(
              `「精液……请把炽热的精液赏赐给淫乱的${sc()}吧${heart(1)}」`,
            );
          }
        }
        kojo.手淫 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        serve >= 5 &&
        (kojo.手淫 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (penis === 1) {
          await era.printAndWait(`「好雄伟啊……两只手都快握不住了${heart(1)}」`);
        } else if (penis === 2) {
          await era.printAndWait(
            `「小巧却这么精神地挺着呢${heart(1)}好可爱，我会温柔地让您舒服起来的${heart(1)}」`,
          );
        } else if (penis === 3) {
          await era.printAndWait(
            `「啊……${heart(1)}轻轻褪开包皮，主人的味道就传过来了……心里好欢喜${heart(1)}」`,
          );
        } else if (penis === 4) {
          await era.printAndWait(
            `「实在太壮观了……${heart(1)}光是握着就让人心跳加速${heart(1)}」`,
          );
        }
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「唔……明明只是用手握着您又硬又烫的地方，连${sc()}自己都热起来了……」`,
          );
          await era.printAndWait(
            `曾用来疗愈他人的双手，此刻正全心全意地套弄着你的阳具。`,
          );
          await era.printAndWait(
            `「感觉怎么样……这样会舒服吗？好的，我会让您更舒服的……♪」`,
          );
          if (semen_addict >= 3) {
            await era.printAndWait(
              `「如果觉得舒服，请不用客气尽管射出来吧……我好想要您的精液${heart(1)}」`,
            );
          }
        } else {
          await era.printAndWait(
            `「啊……明明只是用手替您侍奉，我自己却也忍不住动情了呢……」`,
          );
          await era.printAndWait(
            `${target_name}目光温柔而专注，细心地用手上下抚弄着阳具。`,
          );
          await era.printAndWait(
            `「能让${sc()}心甘情愿做这种事的，世上只有主人您一个人哦……」`,
          );
          if (semen_addict >= 3) {
            await era.printAndWait(
              `「请变得更舒服吧……把精液满满地射出来吧${heart(1)}」`,
            );
          }
        }
        kojo.手淫 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        serve >= 3 &&
        (kojo.手淫 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呵呵……主人的这里在我手里乖乖听话了呢……♪」`);
        if (semen_addict >= 3) {
          await era.printAndWait(
            `「觉得舒服的话，请不用顾忌尽管射出来吧……我好想要主人的精液${heart(1)}」`,
          );
        }
        kojo.手淫 = 4;
      } else if (serve >= 3 && (kojo.手淫 <= 2 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(
          `「好像渐渐摸清能让您觉得舒服的地方了呢……♪」`,
        );
        kojo.手淫 = 3;
      } else if (kojo.手淫 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「哈啊……怎么在手里变得这么硬了……感觉真奇怪……」`,
        );
        kojo.手淫 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 31（口交，CFLAG:332）
  if (era_flag.selectcom === 31) {
    const _rod_31 = player_rod_mode();
    if (_rod_31 !== 'penis') {
      return await speak_rod_branch_K0(31, _rod_31, target, target_name, player_name, rand_n, mark_first_played);
    }
    const serve = era.get(`abl:${target}:16`) || 0;
    const semen_addict = era.get(`abl:${target}:32`) || 0;
    const penis = era.get(`talent:${era_flag.player}:318`) || 0;

    if (kojo.口交_奴 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「嗯……能用嘴侍奉主人的肉棒，真是太让人欢喜了……唔，我会好好舔干净的${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「哈啊……终于能用嘴好好侍奉您了……唔，请让我含得更深一点吧……♪」`,
        );
      } else if (serve >= 3) {
        await era.printAndWait(
          `「好……好的，我会认真侍奉的……唔……这样含着可以吗……」`,
        );
      } else if (has_body_gap(target, 31)) {
        await era.printAndWait(
          `「身子被您摆弄成那样还不够，如今连用嘴来侍奉您也要我学着做吗……我笨手笨脚的，您别嫌弃才好。」`,
        );
        await era.printAndWait(
          `${target_name}红着耳根垂下眼眸，虽满心羞怯，还是鼓起勇气慢慢凑近，小心翼翼地伸出了舌尖。`,
        );
      } else {
        await era.printAndWait(
          `「非要用嘴做这种事不可吗……唔……好咸……请别按着我的头……」`,
        );
      }
      kojo.口交_奴 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        serve >= 5 &&
        (kojo.口交_奴 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (penis === 1) {
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「啊，真是雄伟的肉棒……那我就不客气地含进去了${heart(1)}」`);
        } else if (penis === 2) {
          await era.printAndWait(
            `「小巧却精神十足地挺立着呢${heart(1)}真可爱，我会用舌尖一点点替您舔弄舒服的${heart(1)}」`,
          );
        } else if (penis === 3) {
          await era.printAndWait(
            `「轻轻褪开包皮，浓郁的雄性气味直冲鼻尖……心跳都加快了呢${heart(1)}让我好好品尝吧${heart(1)}」`,
          );
        } else if (penis === 4) {
          await era.printAndWait(
            `「这样惊人的尺寸，下巴怕是都要撑酸了吧${heart(1)}可我还是想整根含进去试试${heart(1)}」`,
          );
        }
        await era.printAndWait(
          `「唔……哈啊……您的肉棒又热又浓，在嘴里越舔越让人上瘾……${heart(1)}」`,
        );
        await era.printAndWait(
          `「唇舌都被您烫得发麻了……请再深一点抵进喉咙吧${heart(1)}」`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(
            `「请把精液全都射进我嘴里吧……喉咙渴得实在受不了了${heart(1)}」`,
          );
        }
        await era.printAndWait(
          `${target_name}将精液顺着喉头咽下，一脸陶醉地继续用唇舌侍奉着。`,
        );
        kojo.口交_奴 = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.口交_奴 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「啊……好喜欢您的肉棒……请让我再多用嘴侍奉一会儿吧${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}光是用口侍奉便已按捺不住情欲，双腿不自觉并拢摩擦着。`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(
            `「精液……请把炽热的精液满满地射进我嘴里吧${heart(1)}」`,
          );
        }
        kojo.口交_奴 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        serve >= 5 &&
        (kojo.口交_奴 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (penis === 1) {
          await era.printAndWait(`「啊……主人的这里真是雄伟得让人着迷${heart(1)}」`);
        } else if (penis === 2) {
          await era.printAndWait(
            `「小巧却这么精神地挺着呢${heart(1)}好可爱，我会用舌尖温柔地替您侍奉好的${heart(1)}」`,
          );
        } else if (penis === 3) {
          await era.printAndWait(
            `「轻轻拨开包皮，主人的味道立刻散了开来……让人忍不住心跳加速呢${heart(1)}」`,
          );
        } else if (penis === 4) {
          await era.printAndWait(
            `「这么惊人的尺寸，嘴巴都快含不下了呢${heart(1)}可我还是想努力让您舒服${heart(1)}」`,
          );
        }
        await era.printAndWait(
          `「嗯……${sc()}的这张嘴，仿佛就是为了像这样侍奉您而存在的呢……♪」`,
        );
        await era.printAndWait(
          `「已经稳稳含在深处了……所以请不用顾虑，尽管射在嘴里吧……♪」`,
        );
        await era.printAndWait(`${target_name}眉眼弯弯，带着满心欢喜继续用唇舌侍奉着。`);
        if (semen_addict >= 3) {
          await era.printAndWait(
            `「请赐给我满满的精液……把主人的爱全都留在嘴里吧${heart(1)}」`,
          );
        }
        kojo.口交_奴 = 4;
      } else if (
        serve >= 3 &&
        (kojo.口交_奴 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……哈啊……既然让我含进去了，不让我好好侍奉到最后，我可不会甘心哦……」`,
        );
        await era.printAndWait(
          `${target_name}轻轻舔过湿润的唇角，随即又低头用舌尖细细舔舐起阳具。`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(`「真是的……应该快要出来了吧……我好想要您的精液……」`);
        }
        kojo.口交_奴 = 3;
      } else if (kojo.口交_奴 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「唔……这样含着真的对吗……别顶那么深，要喘不过气了……嗯！」`,
        );
        kojo.口交_奴 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 32（乳交，CFLAG:333）
  if (era_flag.selectcom === 32) {
    const _rod_32 = player_rod_mode();
    if (_rod_32 !== 'penis') {
      return await speak_rod_branch_K0(32, _rod_32, target, target_name, player_name, rand_n, mark_first_played);
    }
    const serve = era.get(`abl:${target}:16`) || 0;
    const semen_addict = era.get(`abl:${target}:32`) || 0;

    if (kojo.乳交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「呵呵……被柔软的胸口这样夹着，舒服吗${heart(1)}请不用忍耐，尽情射出来吧${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「啊……${sc()}的胸口，就是为了像这样侍奉您而存在的呢……请再放松些享受吧……♪」`,
        );
      } else if (serve >= 3) {
        await era.printAndWait(
          `「原来胸口还能这样用来侍奉啊……呵呵，比我想象的还要让人心跳加速呢……」`,
        );
      } else {
        await era.printAndWait(
          `「唔……胸口本不该用来做这种下流事的……好烫……」`,
        );
      }
      kojo.乳交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        serve >= 5 &&
        (kojo.乳交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「嗯……哈啊……请再狠狠地把肉棒埋进胸口摩擦吧……${heart(1)}」`,
          );
          await era.printAndWait(
            `「要是快要射了，请毫不客气地全都浇在我的胸前吧${heart(1)}」`,
          );
          if (semen_addict >= 3) {
            await era.printAndWait(
              `「溅出来的精液，我会一滴不剩地全部舔干净的……${heart(1)}」`,
            );
          }
          await era.printAndWait(
            `${target_name}嘴角含着妖媚的笑意，俯身用柔软双乳紧裹着肉棒上下起伏。`,
          );
        } else {
          await era.printAndWait(`「啊……连胸口都被肉棒顶得又热又麻${heart(1)}」`);
          await era.printAndWait(
            `「请尽情射精吧……用浓郁滚烫的精液把我的双乳彻底浇满吧${heart(1)}」`,
          );
          if (semen_addict >= 3) {
            await era.printAndWait(
              `${maybe_opener('breath', target, 0.15)}「射出来的精液，我好想凑上去一口气全都吮干净呢……${heart(1)}」`,
            );
          }
          await era.printAndWait(
            `${target_name}神情沉醉，继续用丰满的双乳柔顺而放浪地侍奉着。`,
          );
        }
        kojo.乳交 = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.口交_奴 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啊……请再用力些，尽情侵犯我的双乳吧${heart(1)}」`);
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(`${target_name}不断挤压着丰满的双乳，为阳具送去绵密的刺激。`);
        }
        if (semen_addict >= 3) {
          await era.printAndWait(
            `「请把精液满满地射出来吧……全都赏赐给${sc()}吧${heart(1)}」`,
          );
        }
        kojo.乳交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        serve >= 5 &&
        (kojo.乳交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「唔……能和主人一起享受这么亲密的事，心里实在好欢喜……♪」`,
          );
          await era.printAndWait(
            `「哈啊……连${sc()}的胸口都磨得又酥又痒……请让我继续为您侍奉吧……♪」`,
          );
          await era.printAndWait(`${target_name}满足地弯起眼眸，全心投入到侍奉之中。`);
          if (semen_addict >= 3) {
            await era.printAndWait(
              `「变得越来越热了呢……请把精液射出来吧，${sc()}也好想要${heart(1)}」`,
            );
          }
        } else {
          await era.printAndWait(
            `「啊……请再多用用${sc()}的胸口，随您喜欢地摆弄吧……♪」`,
          );
          await era.printAndWait(
            `「唔……胸前被肉棒顶磨得发烫，好舒服……请再多摩擦一会儿吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}脸上浮现出圣女般柔和的微笑，手下却熟练地继续着淫靡的侍奉。`,
          );
          if (semen_addict >= 3) {
            await era.printAndWait(
              `「啊……滚烫黏稠的精液，满满地浇在${sc()}身上了……${heart(1)}」`,
            );
          }
        }
        kojo.乳交 = 4;
      } else if (serve >= 3 && (kojo.乳交 <= 2 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(
          `「哈啊……明明只是用胸口夹着摩擦而已……」`,
        );
        await era.printAndWait(
          `「为什么连我自己也觉得这么舒服……请再多磨一会儿吧……♪」`,
        );
        await era.printAndWait(`${target_name}微微眯起双眸，渐渐沉醉在侍奉之中。`);
        if (semen_addict >= 3) {
          await era.printAndWait(
            `「啊……肉棒在胸口一跳一跳的……快要射出来了吗？请不用忍耐，尽情射吧${heart(1)}」`,
          );
        }
        kojo.乳交 = 3;
      } else if (kojo.乳交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「哈啊……这样夹着动，会觉得舒服吗……？」`);
        kojo.乳交 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 33（股间性交，CFLAG:334）
  if (era_flag.selectcom === 33) {
    const _rod_33 = player_rod_mode();
    if (_rod_33 !== 'penis') {
      return await speak_rod_branch_K0(33, _rod_33, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.股间性交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「呵呵……这就是所谓的素股吧……啊，贴在腿间的肉棒烫得惊人呢……」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「不用插进来吗……？只要这样贴着磨就够了？唔……可还是好有感觉啊${heart_black(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「一定要做这种羞人的事吗……别靠这么近……唔！」`,
        );
      }
      kojo.股间性交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`talent:${target}:0`) === 1 &&
        (kojo.股间性交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……唔……主人，要是肉棒一不小心就这样滑进${sc()}里面去了，您打算怎么办呢？」`,
        );
        await era.printAndWait(
          `「呵呵……没关系的，${sc()}的清白该如何处置，全都由主人说了算……${heart_black(1)}」`,
        );
        kojo.股间性交 = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.股间性交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「啊……别再只停在外面吊我胃口了……求您了${heart_black(1)}」`,
        );
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「明明想要得受不了了，您却偏偏不肯插进来……这样不上不下的，快要被您折磨疯了${heart_black(3)}」`,
        );
        kojo.股间性交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`talent:${target}:0`) === 1 &&
        (kojo.股间性交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……哈啊……主人，光是在外面蹭着，身子反倒越发难耐了……」`,
        );
        await era.printAndWait(
          `「您的这里明明都已经这么滚烫了……」`,
        );
        await era.printAndWait(
          `${target_name}略显失落地垂下眼帘，却仍乖巧地继续用腿间侍奉着。`,
        );
        kojo.股间性交 = 4;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.股间性交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「啊……肉棒烫得让人发慌……其实我真的好想让您插进来呢……」`,
        );
        await era.printAndWait(`「好，我知道了……我会乖乖替您用腿间侍奉好的……♪」`);
        kojo.股间性交 = 3;
      } else if (kojo.股间性交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……贴在那里又烫又硬……感觉浑身都不对劲……」`);
        kojo.股间性交 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 34（骑乘位，CFLAG:335）
  if (era_flag.selectcom === 34) {
    const v_sense = era.get(`abl:${target}:2`) || 0;
    const v_insensible = era.get(`talent:${target}:103`) === 1;
    const mark = (i) => era.get(`mark:${target}:${i}`) || 0;

    if (kojo.骑乘位 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「主人，${sc()}的第一次，请您亲手收下吧${heart(1)}一想到要自己坐上去，心口就跳个不停呢……」`,
          );
          await era.printAndWait(
            `「哈啊……唔……就这样一点点坐下去……啊！」`,
          );
          await era.printAndWait(`${target_name}自己缓缓沉下腰身，亲手献出了清白。`);
          await era.printAndWait(
            `「哈啊……主人的肉棒，整根进到最里面了……好满，好烫${heart(1)}」`,
          );

          if (era.get(`talent:${target}:317`) === 4) {
            await era.printAndWait(
              `${target_name}展颜一笑，为了压过初夜的痛楚，开始缓缓摆动起腰肢。`,
            );
            await era.printAndWait(
              `「肉棒在里面顶得好舒服……只要有这份快感，其他什么都无所谓了${heart(1)}」`,
            );
            await era.printAndWait(
              `随着腰身一次次起伏，故乡恋人的记忆仿佛被潮水冲刷般从${target_name}脑海中渐渐淡去。`,
            );
            await era.printAndWait(`恐怕连那人的眉眼与神情，她都已经记不清了吧。`);
          } else {
            await era.printAndWait(
              `${target_name}展颜一笑，为了压过初夜的痛楚，开始缓缓摆动起腰肢。`,
            );
          }
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「真是的……居然要让我自己坐下去吗……」`);
          await era.printAndWait(`「好吧……${sc()}的第一次，请您好好收下吧${heart(1)}」`);
          await era.printAndWait(
            `「这可是我一直珍藏着的东西呢……唔……痛……嗯！」`,
          );

          if (era.get(`talent:${target}:317`) === 4) {
            await era.printAndWait(
              `（从今往后……${sc()}就只为您一个人而活了${heart(1)}）`,
            );
            await era.printAndWait(
              `或许是想起了远在故乡的恋人，${target_name}的眼角悄然滑落了一滴泪珠。`,
            );
          } else {
            await era.printAndWait(`${target_name}的眼角悄然滑落了一滴泪珠。`);
          }
        } else {
          await era.printAndWait(`「竟然要我自己坐上去……别开玩笑了……」`);
          await era.printAndWait(
            `「唔……别按着我的腰往下压……痛……住手啊！」`,
          );

          if (era.get(`talent:${target}:317`) === 4) {
            await era.printAndWait(
              `（${sc()}……已经再也回不了故乡了……回不去了……）`,
            );
            await era.printAndWait(
              `或许是想起了故乡的恋人，${target_name}双眸含泪，泪水止不住地滑落。`,
            );
          } else {
            await era.printAndWait(`${target_name}双眸含泪，泪水止不住地滑落。`);
          }
        }
      } else {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「啊……结合的地方被您看得一清二楚呢……唔${heart(1)}」`,
          );
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「被您这样盯着看，反而更兴奋了${heart(1)}」`);

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `跨坐在腰间俯身扶住胸前，${target_name}早已敏感起来的私处将${player_name}的阳具连根吞入，随后放浪地画着圈扭动起腰肢。`,
            );
          }
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「自己骑在主人身上……总觉得好让人害羞啊♪」`);
          await era.printAndWait(
            `「啊……坐下来之后，连结合的地方都被您看光了呢……唔！」`,
          );

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `迎着灼热的视线，${target_name}已觉醒快感的私处顺从地将${player_name}的阳具连根吞下，随即试探着上下动起了腰身。`,
            );
          }
        } else if (has_body_gap(target, 34)) {
          await era.printAndWait(
            `「其他地方早让您弄得双腿发软，还要我自己跨坐上去承接……魔王大人，这姿势实在太让人害羞了。」`,
          );
          await era.printAndWait(
            `${target_name}轻扶着你的胸口稳住重心，面颊通红地缓缓沉下腰身，眼底满是生涩与慌乱。`,
          );
        } else {
          await era.printAndWait(`「唔……全都顶进深处了……」`);

          if (v_insensible) {
            await era.printAndWait(
              `${target_name}试了几次依然找不到感觉，沉腰吞入后的生硬异物感令她忍不住发出了痛苦的闷哼。`,
            );
          } else {
            await era.printAndWait(`${target_name}紧蹙眉头，勉强忍耐着深处的胀痛。`);
          }
        }
      }
      kojo.骑乘位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`talent:${target}:75`) === 1 &&
        (kojo.骑乘位 <= 8 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.printAndWait(
            `「呀啊……腰完全停不下来……您的肉棒实在太舒服了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}放浪地扭动着腰肢，用整条花道细细品味着阳具的轮廓。`,
          );
          await era.printAndWait(
            `「求您了，快把精液射进来吧……把${sc()}淫乱的小穴里里外外都打满主人的印记吧！」`,
          );
          if (era.get(`talent:${target}:153`) !== 1) {
            await era.printAndWait(
              `「就算怀上也没关系${heart(1)}请让我生下主人的孩子吧${heart(1)}」`,
            );
          }
        } else if (rand_n(3) === 0) {
          await era.printAndWait(
            `「请再多欺负我一些吧……${sc()}这里早已湿成一片了，让我变得更舒服吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}好不容易聚起一丝残存的理智，脱口而出的却尽是直白淫靡的索求。`,
          );
          await era.printAndWait(
            `「里面又湿又烫，实在忍不住了……请狠狠顶进来吧${heart(1)}」`,
          );
          await era.printAndWait(
            `「啊……唔……顶到最里面了……受不了了${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「明明心里想着不能再这样沉沦下去……啊${heart(1)}」`,
          );
          await era.printAndWait(
            `「可里面一被搅得湿淋淋的，身子就完全管不住自己了${heart(1)}」`,
          );
          await era.printAndWait(
            `「简直像做梦一样……被您这样不断贯穿，整个人都要变得奇怪了${heart(1)}」`,
          );
          await era.printAndWait(`${target_name}为了贪求更多欢愉，越发急切地摇动起腰身。`);
        } else {
          await era.printAndWait(
            `「哈啊……再深一点……把里面搅得湿答答的，把我彻底弄坏吧！」`,
          );
          await era.printAndWait(
            `「贴得这么紧……我真的要彻底沦为主人专用的肉棒容器了${heart(1)}」`,
          );
          await era.printAndWait(`${target_name}神情陶醉，主动收紧花穴裹住了阳具。`);
        }
        kojo.骑乘位 = 9;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`talent:${target}:75`) === 1 &&
        (kojo.正常位 <= 7 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.printAndWait(
            `${target_name}缓缓沉腰将阳具吞入深处，喉间溢出一声轻颤的呻吟。`,
          );
          await era.printAndWait(`「唔啊……哈啊……太深了${heart(1)}」`);
          await era.printAndWait(
            `「刚才……不小心轻轻去了一次呢……把${sc()}变成这么不知羞耻的模样，您可得负起责任哦${heart(1)}」`,
          );
        } else if (rand_n(3) === 0) {
          await era.printAndWait(
            `${maybe_opener('lashes', target, 0.15)}「啊……被您从下面这样顶着，我快要招架不住了${heart(1)}」`,
          );
          await era.printAndWait(
            `即便承受着毫不留情的抽送，${target_name}被调教熟透的身子也只觉浪潮般的快感席卷而来。`,
          );
          await era.printAndWait(
            `沉溺在与${player_name}的欢爱之中，似乎早已成了她活下去的全部意义。`,
          );
          await era.printAndWait(
            `「马上就要去了……请先忍耐一下别射出来，再让我多舒服一会儿吧${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「主人……好喜欢您${heart(1)}真的好喜欢您，所以请再多占有${sc()}吧${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}沉醉在强烈的欢愉中，伴着细碎的哭腔不断摆动腰肢。`,
          );
          await era.printAndWait(
            `「我已经彻底离不开您了……哪怕一天不做，心里都会空得难受……我还想要！」`,
          );
        } else {
          await era.printAndWait(`「嗯……唔……哈啊……♪」`);
          await era.printAndWait(
            `「主人的精液，${sc()}全都好好收下了呢……啊${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}伏在${player_name}身上轻摇腰肢，发出一声声绵软的娇喘。`,
          );
        }
        kojo.骑乘位 = 8;
      } else if (
        era.get(`talent:${target}:75`) === 1 &&
        (kojo.正常位 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「啊……明明是这么羞耻的姿势，可里面却舒服得发抖……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}主动前后耸动着腰身贪求欢愉，平日里清纯端庄的神态早已在情欲中消散殆尽。`,
          );
          await era.printAndWait(
            `「您的肉棒实在太舒服了……好舒服${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「整根肉棒……全都埋进最深处了${heart(1)}」`);
          await era.printAndWait(
            `「明明既不是婚约对象，也不是恋人……可实在太舒服了，根本停不下来啊${heart(1)}」`,
          );
          await era.printAndWait(
            `你扣住沉溺于欢愉中的${target_name}的腰肢，每一次向上顶撞都激起她高亢的娇喘。`,
          );
        } else {
          await era.printAndWait(
            `「啊……顶得好深${heart(1)}里面全都被您的肉棒占满了${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}贪婪地上下起伏着腰身，迫切地索求着${player_name}的肉棒。`,
          );
          await era.printAndWait(
            `「请再狠狠惩罚沦为肉棒俘虏的${sc()}吧${heart(1)}」`,
          );
        }
        kojo.骑乘位 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.骑乘位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.printAndWait(
            `「呀啊……腰完全停不下来……您的肉棒实在太舒服了${heart(1)}」`,
          );

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `曾属于圣女的迟钝私处已被彻底开发，源源不断地涌出令人沉溺的快感。`,
            );
            await era.printAndWait(
              `彻底堕入淫乱的${target_name}忘情地摇晃着腰肢，细细品味着体内的阳具。`,
            );
          } else if (v_sense >= 3) {
            await era.printAndWait(
              `${target_name}放浪地摇摆着腰身，尽情品味着体内的阳具。`,
            );
          }
        } else if (rand_n(3) === 0) {
          await era.printAndWait(
            `「哈啊……唔${heart(1)}这样沉下去顶得好深啊${heart(1)}」`,
          );
          await era.printAndWait(
            `「贴得严严实实地扭动腰身……好喜欢这种被填满的感觉${heart(1)}」`,
          );

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `跨坐在腰间将阳具缓缓吞入，${target_name}原本迟钝的私处已被调教得极易动情，她在前后扭动间一次次痉挛颤栗。`,
            );
          } else if (v_sense >= 3) {
            await era.printAndWait(
              `${target_name}每扭动一下腰肢，身子便跟着一阵阵轻颤，陶醉地品尝着快感。`,
            );
          }
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「唔……啊……对不起，${scf()}${sc()}淫乱的小穴刚才擅自就高潮了${heart(1)}」`,
          );
          await era.printAndWait(
            `「可是腰还是停不下来……身子变得这么贪婪，真是对不起${heart(1)}」`,
          );
          await era.printAndWait(
            `「主人${heart(1)}请再多再狠一点欺负我吧！」`,
          );

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `${target_name}的私处早已被调教得忘却了昔日的迟钝，她神情陶醉地激烈摆动腰肢，喘息不止。`,
            );
          } else if (v_sense >= 3) {
            await era.printAndWait(
              `${target_name}一脸陶醉，激烈地摆动着腰身彻底沉浸在欢愉之中。`,
            );
          }
        } else {
          await era.printAndWait(`「唔……不要……太深了……${heart(1)}」`);
          await era.printAndWait(
            `「不行了……脑子里已经什么都装不下，只想着让您一直留在里面了……${heart(1)}」`,
          );

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `${target_name}的私处早已被开发得全无昔日迟钝，她唇角挂着晶莹的唾液，失神地贪求着快感。`,
            );
          } else if (v_sense >= 3) {
            await era.printAndWait(`${target_name}唇角挂着晶莹的唾液，失神地贪求着快感。`);
          }
        }
        kojo.骑乘位 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.骑乘位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.printAndWait(
            `「嗯……您不用动也没关系……只要能让主人舒服，我自己来就好……♪」`,
          );

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `${target_name}已渐渐尝到了其中的甜头，为了品尝这份亲密欢愉，她眉眼含笑地上下起伏着腰肢。`,
            );
          } else if (v_sense >= 3) {
            await era.printAndWait(
              `${target_name}眉眼含笑，温柔地扭动腰身品味着结合的欢愉。`,
            );
          }
        } else if (rand_n(3) === 0) {
          await era.printAndWait(
            `「啊……唔……不行，快感实在太强烈了……忍不住了……♪」`,
          );

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `双手轻撑在你胸前主动起伏，${target_name}已觉醒快感的私处将${player_name}的阳具连根吞入，喉间溢出一声声动情的呻吟。`,
            );
          } else if (v_sense >= 3) {
            await era.printAndWait(
              `${target_name}刚将你的阳具尽数吞入体内，便欢喜地轻颤起来。`,
            );
          }
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「好喜欢……真的好喜欢与主人这样结合……♪」`);
          await era.printAndWait(
            `「也希望主人能变得更舒服呢……唔……请让我好好侍奉您吧${heart(1)}」`,
          );

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `双手撑在你胸前上下吞吐，${target_name}已觉醒快感的私处带来阵阵欢愉，她双颊绯红，眉眼含情地继续侍奉着。`,
            );
          } else if (v_sense >= 3) {
            await era.printAndWait(
              `${target_name}双颊绯红，柔情似水地继续努力侍奉着${player_name}。`,
            );
          }
        } else {
          await era.printAndWait(`「啊……唔……好满……♪」`);
          await era.printAndWait(
            `「这么舒服的滋味……我已经变得彻底离不开您了……啊！」`,
          );

          if (v_sense >= 3 && v_insensible) {
            await era.printAndWait(
              `${target_name}原本迟钝的私处早已化作敏感的蜜壶，她神情陶醉地起伏着腰身，尽情品尝着欢愉。`,
            );
          } else if (v_sense >= 3) {
            await era.printAndWait(
              `${target_name}神情陶醉地摆动腰肢，温柔地引诱着${player_name}攀向顶峰。`,
            );
          }
        }
        kojo.骑乘位 = 5;
      } else if (
        mark(2) === 3 &&
        v_sense >= 3 &&
        (kojo.骑乘位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「啊……唔？！这是什么感觉……怎么突然这么麻……哈啊！」`,
          );

          if (v_insensible) {
            await era.printAndWait(
              `挺动纤腰紧紧含住阳具间，${target_name}原本迟钝的私处已觉醒了快感，她终于清晰地体会到了深处的颤栗。`,
            );
          } else {
            await era.printAndWait(
              `${target_name}被私处骤然涌出的快感弄得有些无措，呼吸明显乱了节拍。`,
            );
          }
        } else if (rand_n(3) === 0) {
          await era.printAndWait(
            `「呀……唔……总觉得好奇怪，里面怎么变得又酸又热……」`,
          );

          if (v_insensible) {
            await era.printAndWait(
              `双手撑在你胸前上下起伏，${target_name}已被开发出快感的私处不断涌出暖流，令她渐渐沉溺其中。`,
            );
          } else {
            await era.printAndWait(
              `${target_name}不由自主地渐渐沉溺在涌出的快感之中。`,
            );
          }
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「唔……怎么会……这样自己动着，竟然这么舒服……${heart(1)}」`,
          );

          if (v_insensible) {
            await era.printAndWait(
              `随着自身体重沉腰坐实，${target_name}已觉醒快感的私处一阵阵收紧，令她慢慢沉溺在溢出的欢愉里。`,
            );
          } else {
            await era.printAndWait(
              `${target_name}不由自主地渐渐沉溺在涌出的快感之中。`,
            );
          }
        } else {
          await era.printAndWait(
            `「啊……唔？！这到底是怎么回事……身子自己就软下来了……哈啊！」`,
          );

          if (v_insensible) {
            await era.printAndWait(
              `跨坐在腰间缓缓吞入阳具，${target_name}已觉醒快感的私处令她有些迷茫，腰身却仍不受控地上下起伏着。`,
            );
          } else {
            await era.printAndWait(
              `${target_name}对深处传来的快感感到困惑，却还是止不住微微轻颤。`,
            );
          }
        }
        kojo.骑乘位 = 4;
      } else if (
        mark(2) === 3 &&
        (kojo.骑乘位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……像这样自己动的话……您会觉得舒服吗……？」`);

        if (v_insensible) {
          await era.printAndWait(
            `${target_name}自己试着摆动腰身，迟钝的私处却仍难起快感，深处的异物感令她忍不住漏出低低的痛哼。`,
          );
        } else {
          await era.printAndWait(`${target_name}动作生硬地顺从着你的命令。`);
        }
        kojo.骑乘位 = 3;
      } else if (kojo.骑乘位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「唔……照你说的这样动就够了吧……别再按着我了！」`,
        );

        if (v_insensible) {
          await era.printAndWait(
            `${target_name}的私处本就不易起感觉，被强迫跨坐吞入的异物感只让她紧蹙眉头，忍不住发出压抑的痛哼。`,
          );
        } else {
          await era.printAndWait(`${target_name}紧锁眉头，咬牙忍耐着深处的异物感。`);
        }
        kojo.骑乘位 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 35（全身擦洗，CFLAG:336）
  if (era_flag.selectcom === 35) {
    const serve = era.get(`abl:${target}:16`) || 0;

    if (kojo.全身擦洗 === 0 && allow_legacy_resist_first(target)) {
      if (serve >= 3) {
        await era.printAndWait(
          `「呵……还有这种洗法啊。那${sc()}会认真替你洗干净的……♪」`,
        );
      } else {
        await era.printAndWait(
          `「诶，要直接用${sc()}的身体来帮${scf()}擦洗吗？」`,
        );
      }
      kojo.全身擦洗 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        serve >= 5 &&
        (kojo.全身擦洗 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「啊……感觉怎么样？用${sc()}的身体这样紧贴着蹭洗……嗯，连我自己都开始发烫了……♪」`,
        );
        await era.printAndWait(`${target_name}故意放慢动作，贴着肌肤逸出一声勾人的轻喘……`);
        kojo.全身擦洗 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        serve >= 5 &&
        (kojo.全身擦洗 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嗯……对不起，明明是在专心侍奉你，${sc()}自己却忍不住舒服起来了……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}腿间顺着泡沫悄悄滑落了一缕粘稠的爱液……`,
        );
        kojo.全身擦洗 = 4;
      } else if (
        serve >= 3 &&
        (kojo.全身擦洗 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嗯……这样贴着滑动，好像慢慢摸到门道了……♪」`,
        );
        kojo.全身擦洗 = 3;
      } else if (kojo.全身擦洗 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「呜……这样贴着擦就行了吗……」`);
        kojo.全身擦洗 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 36（骑乘位肛交，CFLAG:337）
  if (era_flag.selectcom === 36) {
    const a_sense = era.get(`abl:${target}:3`) || 0;
    const a_insensible = era.get(`talent:${target}:105`) === 1;

    if (kojo.骑乘位肛交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「啊……你看，整根都被${sc()}后面吞进去了……嗯，撑得好满……${heart(1)}」`,
        );

        if (a_sense >= 3 && a_insensible) {
          await era.printAndWait(
            `${target_name}原本迟钝的后穴早已被调教得敏感无比，缓缓沉腰将那根粗热连根吞下时，她咬紧下唇，喉间溢出淫靡的颤吟……`,
          );
        }
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「嗯……后面被撑得好满……先别动，让${sc()}自己来好好侍奉你吧……♪」`,
        );

        if (a_sense >= 3 && a_insensible) {
          await era.printAndWait(
            `${target_name}原本迟钝的后穴早已尝出了快感，居高临下地将那根炙热连根吞入，便忍不住仰起脖颈娇喘出声……`,
          );
        }
      } else {
        await era.printAndWait(
          `「唔……别整根顶进来！太深了……快停下！」`,
        );

        if (a_insensible) {
          await era.printAndWait(
            `原本迟钝的后穴被硬生生撑开连根吞入，${target_name}痛得脸色发白，跨坐在上方双腿不住打颤……`,
          );
        } else {
          await era.printAndWait(
            `后穴被从下方一下下顶弄，${target_name}双手撑在身前咬紧牙关，喉间挤出压抑的痛哼……`,
          );
        }
      }
      kojo.骑乘位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        a_sense >= 3 &&
        (kojo.骑乘位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「啊……不行了，后面被整根顶到最深处了……好烫……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}彻底放软腰肢，沉重地喘息着，用后穴将阴茎严丝合缝地吞入深处。`,
          );
          await era.printAndWait(
            `「哈啊……已经停不下来了……脑子都要化掉了……${heart(1)}」`,
          );

          if (a_insensible) {
            await era.printAndWait(
              `${target_name}原本迟钝的后穴已被彻底开发，连根吞入后，她便忘我地剧烈起伏起腰臀……`,
            );
          }
        } else {
          await era.printAndWait(
            `「嗯……后面好舒服，简直受不了了……${heart(1)}」`,
          );
          await era.printAndWait(
            `${maybe_opener('lashes', target, 0.15)}「太舒服了……别的什么都已经无所谓了，我只想这样一直侍奉主人……」`,
          );
          await era.printAndWait(
            `「啊……再重一点，把后面欺负得更彻底些吧……${heart(1)}」`,
          );

          if (a_insensible) {
            await era.printAndWait(
              `${target_name}原本迟钝的后穴彻底沦陷在快感里，不断上下套弄着腰身，贪婪地索求着更深的撞击……`,
            );
          }
        }
        kojo.骑乘位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.骑乘位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嗯……后面好舒服，简直受不了了……${heart(1)}」`,
        );
        await era.printAndWait(
          `「太舒服了……别的什么都已经无所谓了，我只想这样一直侍奉主人……」`,
        );
        await era.printAndWait(
          `「啊……再重一点，把后面欺负得更彻底些吧……${heart(1)}」`,
        );

        if (a_insensible) {
          await era.printAndWait(
            `虽然${target_name}迟钝的后穴还在开发途中，她却已经淫靡地摆动起腰肢，细细品味着肠道内的充实……`,
          );
        }
        kojo.骑乘位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        a_sense >= 3 &&
        (kojo.骑乘位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「啊……明明是后面，竟然会这么有感觉……」`,
          );
          await era.printAndWait(
            `「已经……再也离不开主人了……${heart(1)}」`,
          );

          if (a_insensible) {
            await era.printAndWait(
              `${target_name}原本迟钝的后穴早已被开发出快感，她一边前后摇晃着纤细的腰肢，一边沉醉地品味着深处的充实……`,
            );
          } else {
            await era.printAndWait(
              `${target_name}一边前后摇晃着纤细的腰肢，一边细细品味着后穴传来的快感……`,
            );
          }
        } else {
          await era.printAndWait(
            `「嗯……啊……太深了……♪」`,
          );
          await era.printAndWait(
            `「对不起……明明想好好侍奉你的，可后面实在太舒服了，腰根本停不下来……${heart(1)}」`,
          );

          if (a_insensible) {
            await era.printAndWait(
              `${target_name}原本迟钝的后穴已被开发得敏感无比，她按捺不住涌上的快感，腰肢的起伏彻底停不下来……`,
            );
          } else {
            await era.printAndWait(
              `${target_name}按捺不住后穴涌上的快感，腰肢不由自主地剧烈起伏起来……`,
            );
          }
        }
        kojo.骑乘位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.骑乘位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嗯……啊……太深了……♪」`,
        );
        await era.printAndWait(
          `「对不起……明明想好好侍奉你的，可后面实在太舒服了，腰根本停不下来……${heart(1)}」`,
        );

        if (a_insensible) {
          await era.printAndWait(
            `虽然${target_name}迟钝的后穴还在开发途中，但只要想到占据自己的是所爱慕的${player_name}，她便欣喜得停不下晃动腰肢……`,
          );
        } else {
          await era.printAndWait(
            `后穴被${player_name}填满，${target_name}绷紧脚背，一边欣喜地娇喘着，一边主动上下起伏起腰肢……`,
          );
        }
        kojo.骑乘位肛交 = 4;
      } else if (
        a_sense >= 3 &&
        (kojo.骑乘位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……住手！怎么会……后面竟然这么有感觉……！」`,
        );

        if (a_insensible) {
          await era.printAndWait(
            `${target_name}原本迟钝的后穴早已被开发，她嘴上还在抗拒，发软的腰肢却不受控制地上下晃动，在深顶间微微痉挛……`,
          );
        } else {
          await era.printAndWait(
            `后穴涌上的快感让${target_name}眼神渐渐迷离，她一边压抑地呻吟，一边身不由己地上下摆动起腰肢……`,
          );
        }
        kojo.骑乘位肛交 = 3;
      } else if (kojo.骑乘位肛交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「唔……别逼我再动了……后面好痛！」`,
        );

        if (a_insensible) {
          await era.printAndWait(
            `借着体重将粗热连根吞入原本迟钝的后穴，${target_name}疼得发出一声短促的痛呼，撑在身前的指尖不住发颤……`,
          );
        } else {
          await era.printAndWait(
            `跨坐在腰间缓缓沉下时，后穴又被从下方狠狠顶入，${target_name}痛苦地闷哼出声……`,
          );
        }
        kojo.骑乘位肛交 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 37（肛门侍奉，CFLAG:338）
  if (era_flag.selectcom === 37) {
    const serve = era.get(`abl:${target}:16`) || 0;

    if (kojo.肛门侍奉 === 0 && allow_legacy_resist_first(target)) {
      if (serve >= 3) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「唔……好苦……可既然是你的命令……」`);
        await era.printAndWait(
          `${target_name}暗暗下定决心，伸出舌尖舔向了${player_name}的后穴……`,
        );
      } else {
        await era.printAndWait(`「竟然要我用嘴去舔这种地方……唔，太难受了……」`);
        await era.printAndWait(
          `${target_name}强忍着眼眶里的泪水，僵硬地亲吻着${player_name}的后穴……`,
        );
      }
      kojo.肛门侍奉 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        serve >= 5 &&
        (kojo.肛门侍奉 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……主人的这里，竟然让我觉得这么美味……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}神情陶醉地将舌尖探入${player_name}的后穴深处，细致地持续侍奉着……`,
        );
        kojo.肛门侍奉 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        serve >= 5 &&
        (kojo.肛门侍奉 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「主人，舌头伸进去的时候舒服吗？嗯……我会舔得很仔细的。」`,
        );
        await era.printAndWait(
          `${target_name}满心欢喜地将舌尖探进后穴，轻柔地反复侍奉。`,
        );
        await era.printAndWait(
          `「能这样侍奉你真好……真想一直这样舔下去呢……♪」`,
        );
        await era.printAndWait(
          `一脸沉醉的${target_name}全神贯注，仿佛恨不得把这份侍奉一直继续下去……`,
        );
        kojo.肛门侍奉 = 4;
      } else if (
        serve >= 3 &&
        (kojo.肛门侍奉 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嗯……呼……这样舔，可以了吗……」`,
        );
        await era.printAndWait(`${target_name}的动作渐渐熟练起来，似乎已经习惯了这种侍奉……`);
        kojo.肛门侍奉 = 3;
      } else if (kojo.肛门侍奉 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……这种事……实在太屈辱了……」`);
        await era.printAndWait(
          `${target_name}眼角滑落泪珠，仍只能硬着头皮用舌尖舔过${player_name}的后穴……`,
        );
        kojo.肛门侍奉 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 40（打屁股，CFLAG:341）
  if (era_flag.selectcom === 40) {
    const masochism = era.get(`abl:${target}:21`) || 0;
    const mark = (i) => era.get(`mark:${target}:${i}`) || 0;

    if (kojo.打屁股 === 0 && allow_legacy_resist_first(target)) {
      await era.printAndWait(
        `「痛！……你干什么突然打人！住手！」`,
      );
      kojo.打屁股 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        masochism >= 3 &&
        (kojo.打屁股 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「啊……打在这里好烫……再用力一点吧……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}主动晃着臀部迎向掌心，每挨一下便逸出娇媚的颤吟，爱液顺着大腿内侧悄悄滑落……`,
        );
        kojo.打屁股 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        masochism >= 3 &&
        (kojo.打屁股 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嗯……虽然火辣辣的，却好舒服……请再多打我几下吧……」`,
        );
        await era.printAndWait(
          `${target_name}微微抬高腰臀迎合着，每一次拍打都换来她甜腻的轻喘……`,
        );
        kojo.打屁股 = 4;
      } else if (
        mark(0) === 3 &&
        mark(2) === 3 &&
        (kojo.打屁股 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……既然躲不掉……那就打吧……」`,
        );
        await era.printAndWait(
          `${target_name}仿佛彻底认命了一般，自己翘起臀部默默承受着拍打……`,
        );
        kojo.打屁股 = 3;
      } else if (kojo.打屁股 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「痛……别打了！快住手！」`,
        );
        await era.printAndWait(
          `${target_name}疼得眼眶通红，咬着牙喊出声，却只能硬扛着落在臀上的重击……`,
        );
        kojo.打屁股 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 41（鞭，CFLAG:342）
  if (era_flag.selectcom === 41) {
    const masochism = era.get(`abl:${target}:21`) || 0;

    if (kojo.鞭 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「啊……要用鞭子吗？既然是主人想抽，我随时可以受着……${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「${scf()}，${sc()}不会反抗的……所以能不能别用鞭子……痛！」`,
        );
      } else {
        await era.printAndWait(`「你竟然动用鞭子……痛！住手！」`);
      }
      kojo.鞭 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        masochism >= 5 &&
        (kojo.鞭 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「啊……好烫……${heart(1)}」`);
        await era.printAndWait(
          `「被这样抽打竟然会这么舒服……我已经彻底回不去了……${heart(1)}」`,
        );
        await era.printAndWait(
          `鞭梢每一次落下，${target_name}腿间便溅出几滴晶莹的爱液……`,
        );
        kojo.鞭 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        masochism >= 3 &&
        (kojo.鞭 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嗯……已经不怎么觉得痛了，反而麻酥酥的……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}每挨一鞭便发出娇艳的喘吟，反倒引来了更重的抽打……`,
        );
        kojo.鞭 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.鞭 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「痛……请多责罚${sc()}吧，把这副下贱的身子彻底教训一顿……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}每挨一鞭便蜷紧身子，痛呼里却夹杂着隐秘的颤栗……`,
        );
        kojo.鞭 = 7;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        masochism >= 5 &&
        (kojo.鞭 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「啊……哈啊……好奇怪，身体热得发慌……」`,
        );
        await era.printAndWait(
          `每次被鞭梢扫过，${target_name}便不自觉地并紧双腿轻轻摩擦，脸上泛起迷离的红晕。`,
        );
        await era.printAndWait(
          `「明明很痛，却舒服得停不下来……请再多抽我几下吧……」`,
        );
        kojo.鞭 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        masochism >= 3 &&
        (kojo.鞭 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嗯……为什么被鞭子抽到，身子却热起来了……！」`,
        );
        await era.printAndWait(
          `鞭影接连落在${target_name}身上，可比起刺痛，肌肤深处翻涌上来的却是一阵奇异的麻痒……`,
        );
        kojo.鞭 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.鞭 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「${sc()}不会反抗你的……真的不会……求你别再抽了……痛！」`,
        );
        await era.printAndWait(`${target_name}每挨一鞭便忍不住软声讨饶……`);
        kojo.鞭 = 4;
      } else if (masochism >= 3 && (kojo.鞭 <= 2 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(
          `「痛……不对，这算什么感觉……别抽了！」`,
        );
        await era.printAndWait(
          `${player_name}的鞭子在${target_name}身上一次又一次地抽打着。`,
        );
        await era.printAndWait(
          `每隔几下，${target_name}压抑的痛哼里便会不受控制地漏出一声变了调的轻喘……`,
        );
        kojo.鞭 = 3;
      } else if (kojo.鞭 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「痛……别再挥鞭子了，住手！」`);
        await era.printAndWait(`${target_name}疼得满脸是泪，却仍咬牙直视着前方恳求停手……`);
        kojo.鞭 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 42（针，CFLAG:343）
  if (era_flag.selectcom === 42) {
    const masochism = era.get(`abl:${target}:21`) || 0;

    if (kojo.针 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「啊……这次打算用针来调教${sc()}吗？好，我会乖乖忍着的……」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「别这样，${sc()}不会反抗你的……至少别用会这么痛的东西……啊！」`,
        );
      } else {
        await era.printAndWait(
          `「你拿着针想干什么……别过来，住手！」`,
        );
      }
      kojo.针 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        masochism >= 5 &&
        (kojo.针 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「啊……那里好麻，还要……请再刺深一点！」`,
        );
        await era.printAndWait(
          `细小的血珠从柔嫩的肌肤上沁出，${target_name}却仰着头发出沉醉的颤吟……`,
        );
        kojo.针 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        masochism >= 3 &&
        (kojo.针 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嗯……继续刺进来吧……浑身都麻酥酥的……♪」`,
        );
        await era.printAndWait(`${target_name}被针尖刺入时那股尖锐又酥麻的奇异感觉勾得神思迷离……`);
        kojo.针 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.针 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……果然还是好痛……可我能忍住……！」`,
        );
        await era.printAndWait(`${target_name}咬着牙，硬生生忍耐着针尖扎入皮肉的锐痛……`);
        kojo.针 = 7;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        masochism >= 5 &&
        (kojo.针 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「明明应该只有痛才对……为什么被你扎着，却这么有感觉……♪」`,
        );
        await era.printAndWait(
          `细小的血珠从柔嫩的肌肤上沁出，${target_name}却仰着头发出沉醉的颤吟……`,
        );
        kojo.针 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        masochism >= 3 &&
        (kojo.针 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嗯……明明被针扎着，为什么心里反倒发烫……！」`,
        );
        await era.printAndWait(`${target_name}被针尖刺入时那股尖锐又酥麻的奇异感觉勾得神思迷离……`);
        kojo.针 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.针 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「求你了，${sc()}不会反抗你的……别再扎我了……痛！」`,
        );
        await era.printAndWait(`每被针尖刺中一次，${target_name}便疼得浑身一颤，低声痛呼……`);
        kojo.针 = 4;
      } else if (masochism >= 3 && (kojo.针 <= 2 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(
          `「唔……这算什么，像过了电似的……别再扎了……」`,
        );
        await era.printAndWait(`${target_name}被针尖刺入时那股尖锐又酥麻的奇异感觉勾得神思迷离……`);
        kojo.针 = 3;
      } else if (kojo.针 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……住手……！」`);
        await era.printAndWait(
          `${target_name}死死咬住下唇忍耐着锐痛，喉间还是溢出了压抑不住的痛哼……`,
        );
        kojo.针 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 43 && TEQUIP:43（眼罩开始，CFLAG:344）
  if (era_flag.selectcom === 43 && era.get(`tequip:${target}:43`)) {
    const masochism = era.get(`abl:${target}:21`) || 0;

    if (kojo.眼罩 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「看不见了……不过，只要是主人给${sc()}戴上的，我就安心了。」`);
      } else {
        await era.printAndWait(`「把眼睛蒙上想干什么……别搞这种把戏。」`);
      }
      kojo.眼罩 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:85`) === 1 &&
        masochism >= 5 &&
        (kojo.眼罩 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「眼前一片漆黑，只能听见主人的声音……请多和${sc()}说说话吧……」`);
        kojo.眼罩 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        masochism >= 3 &&
        (kojo.眼罩 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「眼睛被遮住之后，主人的味道反而闻得更清楚了呢……」`);
        kojo.眼罩 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.眼罩 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「什么都看不见……请握住${sc()}的手好吗……」`);
        kojo.眼罩 = 4;
      } else if (
        masochism >= 3 &&
        (kojo.眼罩 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「眼前全黑了……不过既然是主人的意思，${sc()}会乖乖待着的。」`);
        kojo.眼罩 = 3;
      } else if (kojo.眼罩 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……别遮住${sc()}的眼睛，这样什么都看不见。」`);
        kojo.眼罩 = 2;
      }
      return 0;
    }
  }

  // ELSEIF SELECTCOM == 43 && TEQUIP:43 == 0（眼罩脱着，CFLAG:380）
  if (era_flag.selectcom === 43 && !era.get(`tequip:${target}:43`)) {
    if (
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.眼罩着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「啊，终于看得见了……刚刚看不见你，${sc()}还有点不安呢。」`);
      kojo.眼罩着脱 = 2;
    } else if (kojo.眼罩着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「呼……总算重见光明了。」`);
      kojo.眼罩着脱 = 1;
    }
    return 0;
  }

  // IF SELECTCOM == 44 && TEQUIP:44（绳子开始，CFLAG:345）
  if (era_flag.selectcom === 44 && era.get(`tequip:${target}:44`)) {
    const masochism = era.get(`abl:${target}:21`) || 0;

    if (kojo.绳子 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「啊……请再绑紧一点吧，勒进肉里的感觉才好……${heart(1)}」`);
        await era.printAndWait(
          `粗糙的麻绳紧紧勒进${target_name}柔嫩的肌肤，将她五花大绑起来……`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「这就是所谓的爱的俘虏吧……？」`);
        await era.printAndWait(
          `「其实就算不用绳子绑着，${sc()}也不会逃走的啦……♪」`,
        );
        await era.printAndWait(
          `粗糙的麻绳紧紧勒进${target_name}柔嫩的肌肤，将她五花大绑起来……`,
        );
      } else {
        await era.printAndWait(`「唔……你想把我绑起来干什么？这点绳子可折不断我的骨头……」`);
        await era.printAndWait(
          `粗糙的麻绳紧紧勒进${target_name}柔嫩的肌肤，将她五花大绑起来……`,
        );
      }
      kojo.绳子 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        masochism >= 5 &&
        (kojo.绳子 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「啊……被绳子勒得紧紧的，动弹不得……${heart(1)}」`);
        await era.printAndWait(
          `「明明被绑起来应该又痛又怕才对，可身子却热得发抖……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}被麻绳紧紧捆缚着，腿间却不停地滴落着晶莹的爱液……`,
        );
        kojo.绳子 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        masochism >= 3 &&
        (kojo.绳子 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「是啊……我早就迷上被捆绑的感觉了……${heart(1)}」`);
        await era.printAndWait(
          `「既然我这么喜欢，就请把绳子再缠紧些吧……${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}扭动着身子，眼里满是期待地望向你……`);
        kojo.绳子 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.绳子 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「嗯……绳结陷进肉里了，好舒服……${heart(1)}」`);
        await era.printAndWait(`${target_name}被粗绳紧紧捆住，脸上反倒露出愉悦的神色……`);
        kojo.绳子 = 7;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        masochism >= 5 &&
        (kojo.绳子 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「啊……这样一来，${sc()}就真真正正只属于主人了呢……♪」`,
        );
        await era.printAndWait(
          `「绳子勒得虽然有点痛，可心里满得发烫……好舒服……♪」`,
        );
        await era.printAndWait(
          `${target_name}双颊酡红，带着近乎献祭般的迷醉任由粗绳一圈圈缠紧全身……`,
        );
        kojo.绳子 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        masochism >= 3 &&
        (kojo.绳子 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「嗯……被这样缠着，身体好像变得好奇怪……♪」`);
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「请再绑紧一点吧，好让${sc()}一辈子都离不开主人……♪」`,
        );
        await era.printAndWait(`${target_name}一脸欣喜地任由粗绳将自己捆缚起来……`);
        kojo.绳子 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.绳子 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「啊……请再绑紧一点吧，这是${sc()}属于主人的证明……」`,
        );
        await era.printAndWait(`${target_name}一脸陶醉地任由粗绳将自己紧紧束缚……`);
        kojo.绳子 = 4;
      } else if (
        masochism >= 3 &&
        (kojo.绳子 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……明明被绑住了，为什么那里反倒发痒……不，我什么也没说！」`,
        );
        await era.printAndWait(
          `粗糙的麻绳紧紧勒进${target_name}柔嫩的肌肤，将她五花大绑起来……`,
        );
        kojo.绳子 = 3;
      } else if (kojo.绳子 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……绑得再紧，我也不会屈服的……」`);
        await era.printAndWait(
          `粗糙的麻绳紧紧勒进${target_name}柔嫩的肌肤，将她五花大绑起来……`,
        );
        kojo.绳子 = 2;
      }
      return 0;
    }
  }

  // ELSEIF SELECTCOM == 44 && TEQUIP:44 == 0（绳子脱着，CFLAG:385）
  if (era_flag.selectcom === 44 && !era.get(`tequip:${target}:44`)) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.绳子着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「哈啊……松开了吗？明明还可以再多绑一会儿的……${heart(1)}」`,
      );
      kojo.绳子着脱 = 2;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.绳子着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呵……下次什么时候再把我绑起来呢？」`);
      kojo.绳子着脱 = 2;
    } else if (kojo.绳子着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「呼……勒得这么紧，皮肤上肯定会留红印的。」`);
      kojo.绳子着脱 = 1;
    }
    return 0;
  }

  // IF SELECTCOM == 45 && TEQUIP:45（口塞开始，CFLAG:346）
  if (era_flag.selectcom === 45 && era.get(`tequip:${target}:45`)) {
    const masochism = era.get(`abl:${target}:21`) || 0;

    if (kojo.口塞 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「唔……嗯${heart(1)}」`);
      } else {
        await era.printAndWait(`「唔……呜呜……」`);
      }
      kojo.口塞 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:85`) === 1 &&
        masochism >= 5 &&
        (kojo.口塞 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……嗯${heart(1)}」`);
        kojo.口塞 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        masochism >= 3 &&
        (kojo.口塞 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……嗯${heart(1)}」`);
        kojo.口塞 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.口塞 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……嗯${heart(1)}」`);
        kojo.口塞 = 4;
      } else if (
        masochism >= 3 &&
        (kojo.口塞 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……呜嗯……${heart(1)}」`);
        kojo.口塞 = 3;
      } else if (kojo.口塞 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……呜呜……」`);
        kojo.口塞 = 2;
      }
      return 0;
    }
  }

  // ELSEIF SELECTCOM == 45 && TEQUIP:45 == 0（口塞脱着，CFLAG:386）
  if (era_flag.selectcom === 45 && !era.get(`tequip:${target}:45`)) {
    if (
      (era.get(`talent:${target}:85`) === 1 ||
        era.get(`talent:${target}:76`) === 1) &&
      (kojo.口塞着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「噗哈……哈啊……嘴里终于空出来了……${heart(1)}」`);
      kojo.口塞着脱 = 2;
    } else if (kojo.口塞着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「噗哈……咳咳……总算拿下来了……」`);
      kojo.口塞着脱 = 1;
    }
    return 0;
  }

  // IF SELECTCOM == 46 && TEQUIP:46（灌肠+肛塞开始，CFLAG:347）
  if (era_flag.selectcom === 46 && era.get(`tequip:${target}:46`)) {
    const a_sense = era.get(`abl:${target}:3`) || 0;
    const masochism = era.get(`abl:${target}:21`) || 0;

    if (kojo.灌肠肛塞 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「哈啊……小腹一下子鼓起来了……里面涨得发烫……嗯……」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「肚子好涨，好难受……请别再这样欺负我了……」`);
      } else {
        await era.printAndWait(
          `「住手！别往里面灌这种东西……唔，肚子好涨……」`,
        );
      }
      kojo.灌肠肛塞 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        a_sense >= 3 &&
        masochism >= 3 &&
        (kojo.灌肠肛塞 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「啊……再多灌一点吧，一直灌到再也装不下为止……！」`,
        );
        await era.printAndWait(
          `「哈啊……${sc()}的肚子，早就是主人的玩具了……♪」`,
        );
        await era.printAndWait(
          `「等会儿把里面的东西全排出来时那副丢人的模样……请一定看仔细了……${heart(1)}」`,
        );
        kojo.灌肠肛塞 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.灌肠肛塞 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「啊……灌肠液咕噜咕噜地涌进肚子里去了……♪」`,
        );
        await era.printAndWait(
          `「啊……${sc()}肚子里的东西，马上就要全排出来了……♪」`,
        );
        kojo.灌肠肛塞 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        a_sense >= 3 &&
        masochism >= 3 &&
        (kojo.灌肠肛塞 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嗯……灌肠液还在往里涌……肚子还能再装一点……啊！」`,
        );
        await era.printAndWait(
          `「被这样灌满肚子，明明该觉得羞耻……为什么${sc()}心里却发甜呢……」`,
        );
        await era.printAndWait(
          `（${sc()}这副身子，连最隐秘的生理反应都被主人攥在手里了……）`,
        );
        kojo.灌肠肛塞 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.灌肠肛塞 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「啊……再这样灌进去，很快就要忍不住排出来了……太羞人了，别欺负我……」`,
        );
        kojo.灌肠肛塞 = 4;
      } else if (
        a_sense >= 3 &&
        masochism >= 3 &&
        (kojo.灌肠肛塞 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……明明涨得这么难受，后面却热得发软……好奇怪……♪」`,
        );
        kojo.灌肠肛塞 = 3;
      } else if (kojo.灌肠肛塞 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔……肚子涨得难受死了……你怎么能这么狠心……」`);
        kojo.灌肠肛塞 = 2;
      }
      return 0;
    }
  }

  // ELSEIF SELECTCOM == 46 && TEQUIP:46 == 0（灌肠+肛塞脱着，RAND 拼句）
  if (era_flag.selectcom === 46 && !era.get(`tequip:${target}:46`)) {
    const a_sense = era.get(`abl:${target}:3`) || 0;
    const masochism = era.get(`abl:${target}:21`) || 0;

    if (era.get(`talent:${target}:76`) === 1) {
      if (a_sense >= 3 && masochism >= 3) {
        // 同一行输出：三段二选一/追加分档与 PRINTFORMW
        // 收行都不换行；三处 RAND 抽数留在语句内惰性求值（#624）
        await era.printAndWait(
          (rand_n(2) === 0
            ? '「啊……不行，'
            : '「不要看，不行，') +
            (rand_n(2) === 0 ? '出来了，' : '真的要出来了，') +
            (rand_n(3) === 0 ? '全部' : '') +
            `要排出来了${heart(3)}」`,
        );
        if (era.get(`tequip:${target}:11`)) {
          // 同一行输出：二选一与 PRINTW 收行（#624）
          await era.printAndWait(
            (rand_n(2) === 0
              ? `以M字的状态大开双腿的${target_name}那秘所之中`
              : `四肢着地的${target_name}那股间之中`) +
              '极粗的蠕虫仍在缓缓蠢动着。',
          );
        }
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `${target_name}露出欢愉又夹杂着苦痛的表情，因为排泄的快感而扭动着身体。`,
          );
        } else {
          await era.printAndWait(
            `伴随着不堪入耳的声响，污物从${target_name}的后穴喷涌而出，她却露出了恍惚失神的表情。`,
          );
        }
        if (era.get(`exp:${target}:53`) >= 5) {
          // 同一行输出：二选一与 PRINTFORMW 收行（#624）
          await era.printAndWait(
            '那扩张开来无法闭合的' +
              (rand_n(2) === 0 ? '肛门' : '肛穴') +
              '之中，可以看清那内壁正在痉挛着……',
          );
        }
      } else {
        await era.printAndWait(`「唔……肚子涨得实在撑不住了……请让${sc()}排出来吧……」`);
      }
    } else if (era.get(`talent:${target}:85`) === 1) {
      if (a_sense >= 3 && masochism >= 3) {
        // 同一行输出：前缀与三选一（条件）都不换行，到观赏支/疼爱支的
        // PRINTFORMW 才收行（#624）。前缀与中段提到语句外共用，
        // 两条收尾支各写一条「前缀 + 中段 + 收尾」、基准只写本支的收行；抽数按
        // 原序先抽（三选一 → 收尾二选一），个数与先后都不变
        const front_4475 = `「主人……${sc()}那`;
        const dump_mid =
          rand_n(3) === 0
            ? '排泄的地方也'
            : rand_n(2) === 0
              ? '肮脏的地方也'
              : '出来的地方也'; // 条件 + 三档
        if (rand_n(2) === 0) {
          await era.printAndWait(front_4475 + dump_mid + `请好好地看个够……」`);
        } else {
          await era.printAndWait(front_4475 + dump_mid + `请好好地疼爱吧……」`);
        }
      } else {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「主人……${sc()}实在忍不住了……请原谅我……」`);
      }
    } else if (a_sense >= 3 && masochism >= 3) {
      await era.printAndWait(`「已经……已经到极限了……请让${sc()}排出来吧……」`);
    } else {
      await era.printAndWait(`「唔……别一直盯着这边看……」`);
    }
    return 0;
  }

  // IF SELECTCOM == 55（放置PLAY，CFLAG:356）
  if (era_flag.selectcom == 55 || era_flag.selectcom == 200) {
    if (kojo.放置PLAY === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        await era.printAndWait(`${target_name}偷偷看着这边……`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「哈啊……哈啊……主人${heart(1)}」`);
        await era.printAndWait(`${target_name}露出苦闷的表情……`);
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「嗯……那个……请再继续调教我吧……♪」`);
        await era.printAndWait(`${target_name}眼波流转，显得很有些欲求不满……`);
      } else {
        await era.printAndWait(`「是要暂时停下来休息吗？」`);
        await era.printAndWait(`${target_name}偷偷看着这边……`);
      }
      era.print(`${target_name}就这样被留在原地，一动不动地等着……`);

      if (era.get(`tequip:${target}:11`)) {
        await era.printAndWait(
          `壶虫在${target_name}的私处里蠕动不止，毫不留情地搅动着柔嫩的内壁。`,
        );
      }

      if (era.get(`tequip:${target}:13`)) {
        await era.printAndWait(
          `肛门虫在${target_name}的后穴里蠢动不止，毫不留情地折磨着紧致的肠壁。`,
        );
      }

      if (era.get(`tequip:${target}:19`)) {
        await era.printAndWait(
          `塞在${target_name}后穴里的肛珠微微顶弄，引得穴口一颤一颤。`,
        );
      }

      if (era.get(`tequip:${target}:14`)) {
        await era.printAndWait(
          `夹在${target_name}阴蒂上的电动夹正嗡嗡震动，持续不断地刺激着敏感处。`,
        );
      }

      if (era.get(`tequip:${target}:15`)) {
        await era.printAndWait(
          `贴在${target_name}乳头上的跳蛋持续震颤，一刻不停地挑逗着双峰。`,
        );
      }

      if (era.get(`tequip:${target}:16`)) {
        era.print(`装在${target_name}胸前的榨乳器正有规律地抽吸，不断吸取着母乳。`);
      }

      if (era.get(`tequip:${target}:17`)) {
        await era.printAndWait(
          `套在${target_name}阴茎上的飞机杯此刻仍在微微颤动，仿佛随时要逼出精液。`,
        );
      }

      if (era.get(`tequip:${target}:43`)) {
        await era.printAndWait(`${target_name}被戴着眼罩。`);
      }

      if (era.get(`tequip:${target}:44`)) {
        await era.printAndWait(`${target_name}的身体被麻绳紧紧绑住，动弹不得。`);
      }

      if (era.get(`tequip:${target}:46`)) {
        await era.printAndWait(
          `${target_name}的小腹因为灌肠发出咕噜咕噜的声响，仿佛只要拔掉塞子就会立刻一泻千里。`,
        );
      }

      if (era.get(`tequip:${target}:49`)) {
        await era.printAndWait(
          `${target_name}的后穴里插着电极，每当微弱电流穿过，括约肌便会不由自主地一阵抽搐。`,
        );
      }

      if (era.get(`tequip:${target}:53`)) {
        await era.printAndWait(
          `于是，${target_name}的模样就这样继续被录了下来……`,
        );
      }
      kojo.放置PLAY = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        await era.printAndWait(`${target_name}偷偷看着这边……`);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (era.get(`palam:${target}:5`) || 0) >= PALAMLV[3] &&
        (kojo.放置PLAY <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人……求你了，别丢下我不管……嗯！」`);
        await era.printAndWait(
          `${target_name}眼角泛红，带着浓重的情欲向${player_name}撒娇……`,
        );
        kojo.放置PLAY = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.放置PLAY <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「嗯……那个……请再继续调教我吧……♪」`);
        await era.printAndWait(`${target_name}眼波流转，显得很有些欲求不满……`);
        kojo.放置PLAY = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (era.get(`palam:${target}:5`) || 0) >= PALAMLV[3] &&
        (kojo.放置PLAY <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「主人真坏……${sc()}明明这么想好好侍奉你……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}双颊泛红，目光迷离地望向${player_name}……`,
        );
        kojo.放置PLAY = 4;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.放置PLAY <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哈啊……哈啊……主人${heart(1)}」`);
        await era.printAndWait(`${target_name}露出苦闷的表情……`);
        kojo.放置PLAY = 3;
      } else if (kojo.放置PLAY <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「是要暂时停下来休息吗？」`);
        await era.printAndWait(`${target_name}偷偷看着这边……`);
        kojo.放置PLAY = 2;
      }
      era.print(`${target_name}的身体仍在一阵阵发烫，却只能这样煎熬地等下去……`);

      if (era.get(`tequip:${target}:11`)) {
        await era.printAndWait(
          `壶虫在${target_name}的私处里蠕动不止，毫不留情地搅动着柔嫩的内壁。`,
        );
      }

      if (era.get(`tequip:${target}:13`)) {
        await era.printAndWait(
          `肛门虫在${target_name}的后穴里蠢动不止，毫不留情地折磨着紧致的肠壁。`,
        );
      }

      if (era.get(`tequip:${target}:19`)) {
        await era.printAndWait(
          `塞在${target_name}后穴里的肛珠微微顶弄，引得穴口一颤一颤。`,
        );
      }

      if (era.get(`tequip:${target}:14`)) {
        await era.printAndWait(
          `夹在${target_name}阴蒂上的电动夹正嗡嗡震动，持续不断地刺激着敏感处。`,
        );
      }

      if (era.get(`tequip:${target}:15`)) {
        await era.printAndWait(
          `贴在${target_name}乳头上的跳蛋持续震颤，一刻不停地挑逗着双峰。`,
        );
      }

      if (era.get(`tequip:${target}:16`)) {
        era.print(`装在${target_name}胸前的榨乳器正有规律地抽吸，不断吸取着母乳。`);
      }

      if (era.get(`tequip:${target}:17`)) {
        await era.printAndWait(
          `套在${target_name}阴茎上的飞机杯此刻仍在微微颤动，仿佛随时要逼出精液。`,
        );
      }

      if (era.get(`tequip:${target}:43`)) {
        await era.printAndWait(`${target_name}被戴着眼罩。`);
      }

      if (era.get(`tequip:${target}:44`)) {
        await era.printAndWait(`${target_name}的身体被麻绳紧紧绑住，动弹不得。`);
      }

      if (era.get(`tequip:${target}:46`)) {
        await era.printAndWait(
          `${target_name}的小腹因为灌肠发出咕噜咕噜的声响，仿佛只要拔掉塞子就会立刻一泻千里。`,
        );
      }

      if (era.get(`tequip:${target}:49`)) {
        await era.printAndWait(
          `${target_name}的后穴里插着电极，每当微弱电流穿过，括约肌便会不由自主地一阵抽搐。`,
        );
      }

      if (era.get(`tequip:${target}:53`)) {
        await era.printAndWait(
          `于是，${target_name}的模样就这样继续被录了下来……`,
        );
      }
      return 0;
    }
  }

  // IF SELECTCOM == 56（交谈，CFLAG:357）
  if (era_flag.selectcom == 56 || (era_flag.selectcom >= 201 && era_flag.selectcom <= 207)) {
    if (kojo.交谈 === 0) {
      mark_first_played();
      if (era.get(`tequip:${target}:53`)) {
        era.print(`${master_name}让${target_name}做个自我介绍。`);
        if (
          rand_n(3) === 0 &&
          (era.get(`talent:${target}:89`) === 1 ||
            (era.get(`abl:${target}:17`) || 0) >= 5)
        ) {
          // 同一行输出：无后缀 PRINTFORM 连续不换行，
          // 末行 PRINTFORML 才收行（#600）。SIF 的条件提到语句外
          // 当条件、文本留在输出语句里
          const masturbation = (era.get(`abl:${target}:31`) || 0) >= 3;
          era.print(
            `于是${target_name}将自己的本名和至今为止的性经历` +
              (masturbation ? '，连同自慰时妄想的内容' : '') +
              `，兴高采烈地说了出来……`,
          );
          era.print(
            `单是想到这枚水晶球会传到故乡熟人手里，${target_name}双腿之间便悄悄变得湿润……`,
          );
          game.kojo.录像内容 |= 2;
        } else if (
          (era.get(`palam:${target}:5`) || 0) >= PALAMLV[4] &&
          (era.get(`talent:${target}:76`) === 1 ||
            (era.get(`abl:${target}:11`) || 0) >= 5)
        ) {
          era.print(`于是${target_name}对着水晶球，面不改色地说起了淫靡的下流话。`);
          game.kojo.录像内容 |= 2;
        } else if (
          era.get(`talent:${target}:85`) === 1 ||
          (era.get(`abl:${target}:10`) || 0) >= 3 ||
          (era.get(`abl:${target}:11`) || 0) >= 4 ||
          (era.get(`abl:${target}:17`) || 0) >= 2
        ) {
          era.print(`于是${target_name}对着水晶球，老老实实地做起了自我介绍。`);
          game.kojo.录像内容 |= 2;
        } else {
          await era.printAndWait(`但${target_name}别过脸去，紧抿双唇一言不发。`);
        }
      } else {
        if (
          (era.get(`palam:${target}:5`) || 0) >= PALAMLV[4] &&
          (era.get(`talent:${target}:85`) === 1 ||
            (era.get(`abl:${target}:10`) || 0) >= 5) &&
          game.event.插着不拔
        ) {
          era.print(`${target_name}一边扭动着腰一边与${player_name}说着情话。`);
        } else if (
          (era.get(`palam:${target}:5`) || 0) >= PALAMLV[4] &&
          (era.get(`talent:${target}:76`) === 1 ||
            (era.get(`abl:${target}:11`) || 0) >= 5) &&
          game.event.插着不拔
        ) {
          era.print(
            `${target_name}一边扭动着腰一边与${player_name}说着下流的话。`,
          );
        } else if (
          ((era.get(`palam:${target}:4`) || 0) >= PALAMLV[4] ||
            (era.get(`abl:${target}:10`) || 0) >= 5 ||
            era.get(`talent:${target}:85`) === 1 ||
            era.get(`talent:${target}:76`) === 1) &&
          (era.get(`palam:${target}:5`) || 0) >= PALAMLV[4]
        ) {
          // 同一行输出：「…一边竭力按捺住」、装备分档
          // 与收行都不换行。装备条件是纯读，提到
          // 语句外当取值（语句内再写 era.get 会引入嵌套模板的 `${target}`）（#624）
          const holding =
            era.get(`tequip:${target}:11`) ||
            era.get(`tequip:${target}:13`) ||
            era.get(`tequip:${target}:14`) ||
            era.get(`tequip:${target}:15`) ||
            era.get(`tequip:${target}:16`) ||
            era.get(`tequip:${target}:17`);
          const hurting =
            era.get(`tequip:${target}:44`) || era.get(`tequip:${target}:49`);
          await era.print(
            `${target_name}一边竭力按捺住` +
              (holding ? '快乐的' : hurting ? '痛苦的' : '自己的') +
              `声音，一边回应着${player_name}。`,
          );
        } else if (era.get(`talent:${target}:76`) === 1) {
          era.print(
            `${target_name}心不在焉地应付着，目光灼灼地黏在${player_name}身上，显然比起聊天更想直接做爱。`,
          );
          await era.printAndWait(`「聊天什么的……其实怎样都无所谓吧……」`);
        } else if (
          (era.get(`palam:${target}:4`) || 0) >= PALAMLV[4] ||
          era.get(`talent:${target}:85`) === 1 ||
          (era.get(`abl:${target}:10`) || 0) >= 5
        ) {
          era.print(`${target_name}在融洽放松的气氛里与${player_name}聊着天。`);
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「真没想到，我们还能在这么平和的气氛里说说话呢……」`);
        } else if (
          (era.get(`palam:${target}:4`) || 0) >= PALAMLV[2] ||
          (era.get(`abl:${target}:10`) || 0) >= 3
        ) {
          era.print(`面对${player_name}的搭话，${target_name}微微一怔，抬头问道：`);
          await era.printAndWait(`「你……是在和我说话吗？」`);
        } else {
          era.print(
            `虽然${player_name}开了口，${target_name}却垂着眼帘，仿佛根本没听见似的……`,
          );
        }
      }
      kojo.交谈 = 1;
      return 0;
    } else {
      if (era.get(`tequip:${target}:53`)) {
        era.print(`${master_name}让${target_name}做个自我介绍。`);
        if (
          (era.get(`palam:${target}:5`) || 0) >= PALAMLV[4] &&
          (era.get(`talent:${target}:85`) === 1 ||
            (era.get(`abl:${target}:10`) || 0) >= 5) &&
          game.event.插着不拔
        ) {
          era.print(`${target_name}一边扭动着腰一边对着水晶球说着情话。`);
          game.kojo.录像内容 |= 2;
        } else if (
          (era.get(`palam:${target}:5`) || 0) >= PALAMLV[4] &&
          (era.get(`talent:${target}:76`) === 1 ||
            (era.get(`abl:${target}:11`) || 0) >= 5) &&
          game.event.插着不拔
        ) {
          era.print(
            `${target_name}一边扭动着腰一边对着水晶球不停地说着下流的话。`,
          );
          game.kojo.录像内容 |= 2;
        } else if (
          rand_n(3) === 0 &&
          (era.get(`talent:${target}:89`) === 1 ||
            (era.get(`abl:${target}:17`) || 0) >= 5)
        ) {
          // 与上一段同型（SIF 的基准相同，#600）
          const masturbation = (era.get(`abl:${target}:31`) || 0) >= 3;
          era.print(
            `于是${target_name}将自己的本名和至今为止的性经历` +
              (masturbation ? '，连同自慰时妄想的内容' : '') +
              `，兴高采烈地说了出来……`,
          );
          era.print(
            `单是想到这枚水晶球会传到故乡熟人手里，${target_name}双腿之间便悄悄变得湿润……`,
          );
          game.kojo.录像内容 |= 2;
        } else if (
          (era.get(`palam:${target}:5`) || 0) >= PALAMLV[4] &&
          (era.get(`talent:${target}:76`) === 1 ||
            (era.get(`abl:${target}:11`) || 0) >= 5)
        ) {
          era.print(`于是${target_name}对着水晶球，面不改色地说起了淫靡的下流话。`);
          game.kojo.录像内容 |= 2;
        } else if (
          era.get(`talent:${target}:85`) === 1 ||
          (era.get(`abl:${target}:10`) || 0) >= 3 ||
          (era.get(`abl:${target}:11`) || 0) >= 4 ||
          (era.get(`abl:${target}:17`) || 0) >= 2
        ) {
          era.print(`于是${target_name}对着水晶球，老老实实地做起了自我介绍。`);
          game.kojo.录像内容 |= 2;
        } else {
          await era.printAndWait(`但${target_name}别过脸去，紧抿双唇一言不发。`);
        }
      } else {
        if (
          (era.get(`palam:${target}:5`) || 0) >= PALAMLV[4] &&
          (era.get(`talent:${target}:85`) === 1 ||
            (era.get(`abl:${target}:10`) || 0) >= 5) &&
          game.event.插着不拔
        ) {
          era.print(`${target_name}一边扭动着腰一边与${player_name}说着情话。`);
        } else if (
          (era.get(`palam:${target}:5`) || 0) >= PALAMLV[4] &&
          (era.get(`talent:${target}:76`) === 1 ||
            (era.get(`abl:${target}:11`) || 0) >= 5) &&
          game.event.插着不拔
        ) {
          era.print(
            `${target_name}一边扭动着腰一边与${player_name}说着下流的话。`,
          );
        } else if (
          ((era.get(`palam:${target}:4`) || 0) >= PALAMLV[4] ||
            (era.get(`abl:${target}:10`) || 0) >= 5 ||
            era.get(`talent:${target}:85`) === 1 ||
            era.get(`talent:${target}:76`) === 1) &&
          (era.get(`palam:${target}:5`) || 0) >= PALAMLV[4]
        ) {
          // 与上一段同型的一整行（装备条件同样提到语句外）（#624）
          const holding_b =
            era.get(`tequip:${target}:11`) ||
            era.get(`tequip:${target}:13`) ||
            era.get(`tequip:${target}:14`) ||
            era.get(`tequip:${target}:15`) ||
            era.get(`tequip:${target}:16`) ||
            era.get(`tequip:${target}:17`);
          const hurting_b =
            era.get(`tequip:${target}:44`) || era.get(`tequip:${target}:49`);
          await era.print(
            `${target_name}一边竭力按捺住` +
              (holding_b ? '快乐的' : hurting_b ? '痛苦的' : '自己的') +
              `声音，一边回应着${player_name}。`,
          );
        } else if (era.get(`talent:${target}:76`) === 1) {
          era.print(
            `${target_name}心不在焉地应付着，目光灼灼地黏在${player_name}身上，显然比起聊天更想直接做爱。`,
          );
          await era.printAndWait(`「聊天什么的……其实怎样都无所谓吧……」`);
        } else if (
          (era.get(`palam:${target}:4`) || 0) >= PALAMLV[4] ||
          era.get(`talent:${target}:85`) === 1 ||
          (era.get(`abl:${target}:10`) || 0) >= 5
        ) {
          era.print(`${target_name}在融洽放松的气氛里与${player_name}聊着天。`);
          await era.printAndWait(`「真没想到，我们还能在这么平和的气氛里说说话呢……」`);
        } else if (
          (era.get(`palam:${target}:4`) || 0) >= PALAMLV[2] ||
          (era.get(`abl:${target}:10`) || 0) >= 3
        ) {
          era.print(`面对${player_name}的搭话，${target_name}微微一怔，抬头问道：`);
          await era.printAndWait(`「你……是在和我说话吗？」`);
        } else {
          era.print(
            `虽然${player_name}开了口，${target_name}却垂着眼帘，仿佛根本没听见似的……`,
          );
        }
      }
      return 0;
    }
  }

  // IF SELECTCOM == 123（乳夹口交，CFLAG:360）
  if (era_flag.selectcom === 123) {
    const _rod_123 = player_rod_mode();
    if (_rod_123 !== 'penis') {
      return await speak_rod_branch_K0(123, _rod_123, target, target_name, player_name, rand_n, mark_first_played);
    }
    const serve = era.get(`abl:${target}:16`) || 0;
    const semen_addict = era.get(`abl:${target}:32`) || 0;

    if (kojo.乳夹口交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${target_name}用双乳紧紧夹住${master_name}的阴茎，低头含住前端细致地舔舐起来。`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(
            `「用${sc()}这对下流的胸口好好舒服一下吧……${heart(1)}」`,
          );
        }
        await era.printAndWait(
          `「好烫……在胸口和嘴里跳个不停……嗯，我会舔得更仔细的……${heart(1)}」`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「请把滚烫浓稠的精液，全部赏给${sc()}吧……${heart(1)}」`,
          );
        }
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${target_name}用双乳柔柔夹住${master_name}的阴茎，俯身温柔地亲吻着前端。`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(
            `「啊……胸口这样紧贴着包裹住你，心里涨得好满……${heart(1)}」`,
          );
        }
        await era.printAndWait(
          `「嗯……舒服吗？我会用胸口和舌头让你变得更舒服的……${heart(1)}」`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(
            `「想射的话不用忍着，尽管射出来吧……${heart(1)} 我会替你全部舔干净的${heart(1)}」`,
          );
        }
      } else if (serve >= 3) {
        await era.printAndWait(
          `${target_name}用双乳夹住${master_name}的阴茎，试探着伸舌舔舐起前端。`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(`「唔……前端从乳沟里顶出来了……」`);
        }
        await era.printAndWait(
          `「嗯……呼……这样夹着舔，会让你更舒服些吗……${heart(1)}」`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(
            `（唔……明明味道那么重，为什么闻着却心跳得好快……）`,
          );
        }
      } else {
        await era.printAndWait(
          `${target_name}僵硬地用双乳夹住${master_name}的阴茎，勉强凑近亲吻着前端。`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(`「唔……夹在胸口里烫得吓人……」`);
        }
        await era.printAndWait(
          `「唔……呼……这样侍奉，够了吗？」`,
        );
      }
      kojo.乳夹口交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.乳夹口交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}用双乳紧紧夹住${master_name}的阴茎，低头含住前端细致地舔舐起来。`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(
            `「用${sc()}这对下流的胸口好好舒服一下吧……${heart(1)}」`,
          );
        }
        await era.printAndWait(
          `「好烫……在胸口和嘴里跳个不停……嗯，我会舔得更仔细的……${heart(1)}」`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(
            `「请把滚烫浓稠的精液，全部赏给${sc()}吧……${heart(1)}」`,
          );
        }
        kojo.乳夹口交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.乳夹口交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}用双乳柔柔夹住${master_name}的阴茎，俯身温柔地亲吻着前端。`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(
            `「啊……胸口这样紧贴着包裹住你，心里涨得好满……${heart(1)}」`,
          );
        }
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「嗯……舒服吗？我会用胸口和舌头让你变得更舒服的……${heart(1)}」`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(
            `「想射的话不用忍着，尽管射出来吧……${heart(1)} 我会替你全部舔干净的${heart(1)}」`,
          );
        }
        kojo.乳夹口交 = 4;
      } else if (
        serve >= 3 &&
        (kojo.乳夹口交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}用双乳夹住${master_name}的阴茎，试探着伸舌舔舐起前端。`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(`「唔……前端从乳沟里顶出来了……」`);
        }
        await era.printAndWait(
          `「嗯……呼……这样夹着舔，会让你更舒服些吗……${heart(1)}」`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(
            `（唔……明明味道那么重，为什么闻着却心跳得好快……）`,
          );
        }
        kojo.乳夹口交 = 3;
      } else if (kojo.乳夹口交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `${target_name}僵硬地用双乳夹住${master_name}的阴茎，勉强凑近亲吻着前端。`,
        );
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(`「唔……夹在胸口里烫得吓人……」`);
        }
        await era.printAndWait(
          `「唔……呼……这样侍奉，够了吗？」`,
        );
        kojo.乳夹口交 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 125（口交时自慰，CFLAG:361）
  if (era_flag.selectcom === 125) {
    const _rod_125 = player_rod_mode();
    if (_rod_125 !== 'penis') {
      return await speak_rod_branch_K0(125, _rod_125, target, target_name, player_name, rand_n, mark_first_played);
    }
    const serve = era.get(`abl:${target}:16`) || 0;
    const semen_addict = era.get(`abl:${target}:32`) || 0;

    if (kojo.口交时自慰 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${target_name}将一只手探向自己湿热的私处，同时启唇含住阴茎，忘情地自慰起来。`,
        );
        await era.printAndWait(
          `「嗯……含着这里的同时自己摸着下面，舒服得停不下来……${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${target_name}乖乖听从吩咐，一手探向自己的私处轻轻揉弄，一边温柔地亲吻着阴茎。`,
        );
        await era.printAndWait(
          `「哈啊……一边侍奉你一边自己摸下面，虽然很不像话……可我实在忍不住……${heart(1)}」`,
        );
      } else if (serve >= 3) {
        await era.printAndWait(
          `${target_name}按着命令，一边含着阴茎口交，一边将手伸向自己的私处。`,
        );
        await era.printAndWait(
          `「唔……一边含着一边做这种事，实在太丢人了……」`,
        );
      } else {
        await era.printAndWait(
          `${target_name}按着命令，一边含着阴茎口交，一边将手伸向自己的私处。`,
        );
        await era.printAndWait(
          `「唔……一边含着一边做这种事，实在太丢人了……」`,
        );
      }
      kojo.口交时自慰 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.口交时自慰 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}将一只手探向自己湿热的私处，同时启唇含住阴茎，忘情地自慰起来。`,
        );
        await era.printAndWait(
          `「嗯……含着这里的同时自己摸着下面，舒服得停不下来……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}嘴角挂着银丝，满脸陶醉地加快指尖动作，啧啧有声地揉弄着私处……`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(
            `（啊……浑身都发烫了，要是现在能喝到主人的精液就太好了……${heart(1)}）`,
          );
        }
        kojo.口交时自慰 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.口交时自慰 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}乖乖听从吩咐，一手探向自己的私处轻轻揉弄，一边温柔地亲吻着阴茎。`,
        );
        await era.printAndWait(
          `「哈啊……一边侍奉你一边自己摸下面，虽然很不像话……可我实在忍不住……${heart(1)}」`,
        );
        await era.printAndWait(
          `「嗯……哈啊……嘴里和下面一起发烫，好舒服……${heart(1)}」`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(
            `（要是这时候嘴里再被射满精液……光是这样我就要去了……${heart(1)}）`,
          );
        }
        kojo.口交时自慰 = 4;
      } else if (
        serve >= 3 &&
        (kojo.口交时自慰 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}按着命令，一边含着阴茎口交，一边将手伸向自己的私处。`,
        );
        await era.printAndWait(
          `「唔……一边含着一边做这种事，实在太丢人了……」`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(
            `（就算被这样羞辱……为什么还是忍不住想要他的精液……）`,
          );
        }
        kojo.口交时自慰 = 3;
      } else if (kojo.口交时自慰 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `${target_name}按着命令，一边含着阴茎口交，一边将手伸向自己的私处。`,
        );
        await era.printAndWait(
          `「唔……一边含着一边做这种事，实在太丢人了……」`,
        );
        kojo.口交时自慰 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 126（手搓口交，CFLAG:362）
  if (era_flag.selectcom === 126) {
    const _rod_126 = player_rod_mode();
    if (_rod_126 !== 'penis') {
      return await speak_rod_branch_K0(126, _rod_126, target, target_name, player_name, rand_n, mark_first_played);
    }
    const serve = era.get(`abl:${target}:16`) || 0;
    const semen_addict = era.get(`abl:${target}:32`) || 0;

    if (kojo.手搓口交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${target_name}唇角弯起妖冶的笑意，伸手握住阴茎细致地套弄，同时启唇含住了龟头。`,
        );
        await era.printAndWait(
          `「我会用手和嘴一起卖力侍奉的……请把滚烫的精液赏到${sc()}嘴里吧……${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${target_name}含情脉脉地抬眼望向你，用唇含住龟头，手上柔柔地套弄起来。`,
        );
        await era.printAndWait(
          `「能这样亲手侍奉你真好……嗯，这样舔着龟头舒服吗？${heart(1)}」`,
        );
      } else if (serve >= 3) {
        await era.printAndWait(
          `${target_name}将龟头含入口中，手上配合着节奏上下套弄起来。`,
        );
        await era.printAndWait(
          `「嗯……手心和嘴里都滚烫滚烫的，像着了火一样……♪」`,
        );
      } else {
        await era.printAndWait(
          `${target_name}勉强将龟头含在嘴里，眉梢紧蹙，不情愿地用手套弄着阴茎。`,
        );
        await era.printAndWait(
          `「唔……还要用手和嘴一起……真是够了……」`,
        );
      }
      kojo.手搓口交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.手搓口交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}唇角弯起妖冶的笑意，伸手握住阴茎细致地套弄，同时启唇含住了龟头。`,
        );
        await era.printAndWait(
          `「我会用手和嘴一起卖力侍奉的……请把滚烫的精液赏到${sc()}嘴里吧……${heart(1)}」`,
        );
        await era.printAndWait(
          `「嗯……手一动起来，嘴里的肉棒就在舌尖上直跳，好可爱……${heart(1)}」`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(
            `「就这样别忍着，用浓稠的精液好好赏赐我吧……${heart(1)}」`,
          );
        }
        kojo.手搓口交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.手搓口交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}含情脉脉地抬眼望向你，用唇含住龟头，手上柔柔地套弄起来。`,
        );
        await era.printAndWait(
          `「能这样亲手侍奉你真好……嗯，这样舔着龟头舒服吗？${heart(1)}」`,
        );
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「请全部射出来吧……只要你能舒服，${sc()}就会很高兴……${heart(1)}」`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(
            `「要是射在嘴里的话……说不定我一高兴，自己也要去了呢……${heart(1)}」`,
          );
        }
        kojo.手搓口交 = 4;
      } else if (
        serve >= 3 &&
        (kojo.手搓口交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}将龟头含入口中，手上配合着节奏上下套弄起来。`,
        );
        await era.printAndWait(
          `「嗯……手心和嘴里都滚烫滚烫的，像着了火一样……♪」`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(`「唔……已经闻到精液的气味了……」`);
        }
        kojo.手搓口交 = 3;
      } else if (kojo.手搓口交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `${target_name}勉强将龟头含在嘴里，眉梢紧蹙，不情愿地用手套弄着阴茎。`,
        );
        await era.printAndWait(
          `「唔……还要用手和嘴一起……真是够了……」`,
        );
        kojo.手搓口交 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 127（真空口交，CFLAG:363）
  if (era_flag.selectcom === 127) {
    const _rod_127 = player_rod_mode();
    if (_rod_127 !== 'penis') {
      return await speak_rod_branch_K0(127, _rod_127, target, target_name, player_name, rand_n, mark_first_played);
    }
    const serve = era.get(`abl:${target}:16`) || 0;
    const semen_addict = era.get(`abl:${target}:32`) || 0;

    if (kojo.真空口交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${target_name}主动将阴茎吞入喉咙深处，收紧双颊，发出淫靡的水声用力吮吸起来。`,
        );
        await era.printAndWait(
          `「嗯……全部含进去了……我再用力吸紧一点……${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${target_name}主动将阴茎吞向喉咙深处，收拢双唇紧紧裹住，发出细碎的水声卖力吮吸。`,
        );
        await era.printAndWait(
          `「嗯……好烫……嘴里被你填得满满的，真让人安心……${heart(1)}」`,
        );
      } else if (serve >= 3) {
        await era.printAndWait(
          `${target_name}尽力将阴茎含向喉咙深处，鼓起双颊发出水声吮吸起来。`,
        );
        await era.printAndWait(
          `「唔……太深了……喘不过气了……」`,
        );
      } else {
        await era.printAndWait(
          `粗热的阳物塞满口腔，${target_name}强忍着反胃，勉强将前端含向喉间吮吸。`,
        );
        await era.printAndWait(
          `「唔……太深了……喘不过气了……」`,
        );
      }
      kojo.真空口交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.真空口交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}眼神迷离，主动将阴茎吞入喉咙深处，收紧唇舌发出淫靡的水声卖力吮吸。`,
        );
        await era.printAndWait(
          `「嗯……全部含进去了……我再用力吸紧一点……${heart(1)}」`,
        );
        await era.printAndWait(
          `「这根滚烫的肉棒，全部都是${sc()}的……${heart(1)} 请把精液满满灌进喉咙里吧${heart(1)}」`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(
            `「只要把精液赏给我，我一定会把你伺候得更舒服的……${heart(1)}」`,
          );
        }
        kojo.真空口交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.真空口交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}眼波温柔，将阴茎缓缓吞向喉咙深处，收紧双颊细细吮吸起来。`,
        );
        await era.printAndWait(
          `「嗯……含到最深处了……舒服吗？${heart(1)}」`,
        );
        await era.printAndWait(
          `「这里……全部都是${sc()}的……嗯……${heart(1)}」`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(
            `「连精液也是${sc()}的……全都归我一个人独占了……${heart(1)}」`,
          );
        }
        kojo.真空口交 = 4;
      } else if (
        serve >= 3 &&
        (kojo.真空口交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}微蹙着眉，尽力将阴茎含进喉咙深处，嘴唇紧贴着发出细碎的吮吸声。`,
        );
        await era.printAndWait(
          `「唔……太深了……喘不过气了……」`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(
            `「唔……（要是现在直接射进嘴里……脑子肯定会一片空白的……）」`,
          );
        }
        kojo.真空口交 = 3;
      } else if (kojo.真空口交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `被压迫着吞含粗热，${target_name}眼角溢出生理泪水，仍咬牙尽力含住前端吮吸。`,
        );
        await era.printAndWait(
          `「唔……太深了……喘不过气了……」`,
        );
        kojo.真空口交 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 69（六九式，CFLAG:364）
  if (era_flag.selectcom === 69) {
    const _rod_69 = player_rod_mode();
    if (_rod_69 !== 'penis') {
      return await speak_rod_branch_K0(69, _rod_69, target, target_name, player_name, rand_n, mark_first_played);
    }
    const serve = era.get(`abl:${target}:16`) || 0;
    const semen_addict = era.get(`abl:${target}:32`) || 0;

    if (kojo.六九式 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${target_name}与${player_name}紧密相贴，贪婪地互相舔舐着彼此的私处。每当腿间被舌尖勾弄，${target_name}便会更深、更用力地吞含口中的阴茎。`,
        );
        await era.printAndWait(
          `「嗯……继续欺负我吧，${sc()}也会更卖力地舔你的……${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${target_name}与${player_name}彼此贴近着腿间互相侍奉。${target_name}一边承受着私处涌上的快感，一边仍认真地舔舐着口中的阴茎。`,
        );
        await era.printAndWait(
          `「啊……下面一被你这样欺负，就快没法专心侍奉你了……${heart(1)}」`,
        );
      } else if (serve >= 3) {
        await era.printAndWait(
          `${target_name}与${player_name}互换位置贴近彼此的私处，下面传来的湿热刺激引得${target_name}压不住地轻轻颤喘。`,
        );
        await era.printAndWait(
          `「唔……下面被这样逗弄着，嘴上根本顾不过来……${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `被${player_name}摆成彼此面对私处的姿势，${target_name}忍受着腿间传来的刺激，下意识扭动腰臀想要躲开。`,
        );
        await era.printAndWait(`「唔……别舔那里！这种姿势太羞耻了……！」`);
      }
      kojo.六九式 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.六九式 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}与${player_name}紧密相贴，贪婪地互相舔舐着彼此的私处。每当腿间被舌尖勾弄，${target_name}便会更深、更用力地吞含口中的阴茎。`,
        );
        await era.printAndWait(
          `「嗯……继续欺负我吧，${sc()}也会更卖力地舔你的……${heart(1)}」`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(
            `「啊……所以等会儿一定要赏我满满的精液哦……${heart(1)}」`,
          );
        }
        kojo.六九式 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.六九式 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}与${player_name}彼此贴近着腿间互相侍奉。${target_name}一边承受着私处涌上的快感，一边仍认真地舔舐着口中的阴茎。`,
        );
        await era.printAndWait(
          `「啊……下面一被你这样欺负，就快没法专心侍奉这里了……${heart(1)}」`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(
            `（再不专心一点的话，就喝不到主人的精液了……${heart(1)}）`,
          );
        }
        kojo.六九式 = 4;
      } else if (serve >= 3 && (kojo.六九式 <= 2 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(
          `${target_name}与${player_name}互换位置贴近彼此的私处，下面传来的湿热刺激引得${target_name}压不住地轻轻颤喘。`,
        );
        await era.printAndWait(
          `「唔……下面被这样逗弄着，嘴上根本顾不过来……${heart(1)}」`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(`（可要是停下来……就喝不到那股滚烫的东西了……）`);
        }
        kojo.六九式 = 3;
      } else if (kojo.六九式 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `被${player_name}摆成彼此面对私处的姿势，${target_name}忍受着腿间传来的刺激，下意识扭动腰臀想要躲开。`,
        );
        await era.printAndWait(`「唔……别舔那里！这种姿势太羞耻了……！」`);
        kojo.六九式 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 124（深喉，CFLAG:365）
  if (era_flag.selectcom === 124) {
    const _rod_124 = player_rod_mode();
    if (_rod_124 !== 'penis') {
      return await speak_rod_branch_K0(124, _rod_124, target, target_name, player_name, rand_n, mark_first_played);
    }
    const serve = era.get(`abl:${target}:16`) || 0;
    const semen_addict = era.get(`abl:${target}:32`) || 0;

    if (kojo.深喉 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${target_name}主动迎上前，将整根阴茎一路吞入咽喉深处，双唇紧紧抵住了根部。`,
        );
        await era.printAndWait(
          `「嗯……整根都进到喉咙里了……唔，好满……${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${target_name}放松咽喉将整根阴茎缓缓吞入深处，一边用力吮吸，一边发出湿润黏腻的水声。`,
        );
        await era.printAndWait(
          `「唔……咽喉被顶得好紧……可只要你舒服就好……${heart(1)}」`,
        );
      } else if (serve >= 3) {
        await era.printAndWait(
          `${target_name}眼角溢出生理泪水，努力将阴茎含向咽喉深处，即便几乎喘不过气，仍顺从地配合着口腔侍奉。`,
        );
        await era.printAndWait(
          `「唔……咳……太深了，快喘不过气……嗯……♪」`,
        );
      } else {
        await era.printAndWait(
          `粗热直抵咽喉，${target_name}几乎无法换气，眼角泛起泪花，却只能强忍着反胃艰难地吞含。`,
        );
        await era.printAndWait(`「唔……呜咳……放开……！」`);
      }
      kojo.深喉 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.深喉 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `咽喉随着吞吐发出湿濡的闷响，${target_name}将整根阴茎吞到最深处，双唇紧紧含住根部。`,
        );
        await era.printAndWait(
          `「嗯……整根都进到喉咙里了……唔，好满……${heart(1)}」`,
        );
        await era.printAndWait(
          `（喉咙深处被滚烫的肉棒塞得满满当当，真是太幸福了……${heart(1)}）`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(
            `（就这样把滚烫的精液直接射进喉咙最深处吧……${heart(1)}）`,
          );
        }
        kojo.深喉 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.真空口交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `随着吞吐间喉头隐隐作响，${target_name}将阴茎缓缓吞入深处，一边吮吸一边发出湿软的声响。`,
        );
        await era.printAndWait(
          `「唔……咽喉被顶得好紧……可只要你舒服就好……${heart(1)}」`,
        );
        await era.printAndWait(
          `（连喉咙深处都被你完全占据了……心里扑通直跳……${heart(1)}）`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(
            `（请直接射进喉咙里面吧……光是想着那一刻，${sc()}就已经浑身发软了……${heart(1)}）`,
          );
        }
        kojo.深喉 = 4;
      } else if (
        serve >= 3 &&
        (kojo.真空口交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `龟头顶开狭小的喉口直入深处，${target_name}虽被憋得喘不过气，仍努力放松喉咙配合着侍奉。`,
        );
        await era.printAndWait(
          `「唔……咳……太深了，快喘不过气……嗯……♪」`,
        );
        await era.printAndWait(
          `（连喉咙里面都被顶穿了……明明喘不过气这么难受，身体却热起来了……${heart(1)}）`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(
            `（要是现在直接射出来，肯定会呛得喘不过气……可那股压迫感却让人发晕……）`,
          );
        }
        kojo.深喉 = 3;
      } else if (kojo.真空口交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `在几乎无法换气的压迫下，${target_name}眼角滑落生理泪水，只能紧绷着肩背艰难地承受深喉。`,
        );
        await era.printAndWait(`「唔……呜咳……放开……！」`);
        kojo.深喉 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 80（强制口交，CFLAG:381）
  if (era_flag.selectcom === 80) {
    const _rod_80 = player_rod_mode();
    if (_rod_80 !== 'penis') {
      return await speak_rod_branch_K0(80, _rod_80, target, target_name, player_name, rand_n, mark_first_played);
    }
    const serve = era.get(`abl:${target}:16`) || 0;
    const semen_addict = era.get(`abl:${target}:32`) || 0;

    if (kojo.强制口交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「唔……好深……被顶到最里面了……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}眼神彻底失焦，任由粗热的肉棒一寸寸顶入喉咙深处……`,
        );
      } else if (serve >= 3) {
        await era.printAndWait(
          `「唔……慢一点……喉咙要顶到了……嗯……♪」`,
        );
        await era.printAndWait(`${target_name}无法躲闪，只能乖乖敞开唇齿承受着口腔里的抽送……`);
      } else {
        await era.printAndWait(
          `「唔……咳！太粗暴了……喘不过气……！」`,
        );
        await era.printAndWait(
          `肉棒直抵喉咙深处，${target_name}痛得眉心紧锁，眼角渗出泪花……`,
        );
      }
      kojo.强制口交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.强制口交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……再顶深一点……喉咙里好烫……${heart(1)}」`,
        );
        await era.printAndWait(
          `「没关系……${sc()}这张嘴本就是为了侍奉主人的肉棒而生的，请尽管肆意使用吧……${heart(1)}」`,
        );
        await era.printAndWait(
          `「唔……顶到最深处了……嗯${heart_black(1)}好满……嗯${heart_black(1)}」`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(
            `（就这样把我当成专接精液的器皿，狠狠用坏吧……${heart(1)}）`,
          );
        }
        kojo.强制口交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        serve >= 5 &&
        (kojo.强制口交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……顶到最深处了……嗯${heart_black(1)}好满……嗯${heart_black(1)}」`,
        );
        await era.printAndWait(
          `「哈啊……请让我再多侍奉你一会儿……唔，这么深……♪」`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(
            `（要是就这样直接射在喉咙里，${sc()}的脑子肯定会彻底融化的……${heart(1)}）`,
          );
        }
        kojo.强制口交 = 4;
      } else if (
        serve >= 3 &&
        (kojo.强制口交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……咳咳……太急了，差点呛到……」`,
        );
        await era.printAndWait(
          `「哈啊……对不起，下次我会含得更顺的……唔？！」`,
        );
        if (semen_addict >= 3) {
          await era.printAndWait(
            `（要是现在直接射出来，嘴里肯定兜不住要溢出来的……）`,
          );
        }
        kojo.强制口交 = 3;
      } else if (kojo.强制口交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「唔……噗哈……咳咳！够了，别再往里顶了……唔！」`,
        );
        kojo.强制口交 = 2;
      }
      return 0;
    }
  }

  // IF SELECTCOM == 87（穿环，CFLAG:348；部位位域 piercing_state.p）
  if (era_flag.selectcom === 87) {
    // 延迟读取：主启动图的 COM80-90 注册仍仅由 com-hardcore 自己负责。顶层
    // require 会让 main-loop 漏装时模块仍被间接拉进来（#233/#234 先例）
    const { piercing_state } = require('#/system/train/com-hardcore');
    const assi = era_flag.assi;
    const assiplay = era_flag.assiplay;
    const p = piercing_state.p;
    const train = chara(target).train;

    if (kojo.穿环 === 0) {
      if (assi > 0 && assiplay) {
        era.print(`「唔……第一次被穿孔的地方，现在还在火辣辣地发烫……」`);
      } else if (era.get(`talent:${target}:76`) === 1) {
        if (train.穿环状态 & p) {
          await era.printAndWait(
            `肌肤头一回被生生穿孔，${target_name}痛得浑身一颤，忍不住低呼出声。`,
          );
          if (p === 1) {
            await era.printAndWait(
              `「痛……哈啊，戴上这枚环，以后就能随主人拉扯乳头了呢……请好好疼爱它吧……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}主动挺起胸口，仿佛在炫耀因刺痛而挺立的乳头与那枚冰凉的金属环……`,
            );
          } else if (p === 2) {
            await era.printAndWait(
              `「呵……光在肚脐上戴一个还不够，我还想要更多属于主人的环呢……${heart(1)}」`,
            );
            await era.printAndWait(`${target_name}说着，伸出舌尖轻轻舔过湿润的唇瓣……`);
          } else if (p === 4) {
            await era.printAndWait(
              `「啊……好敏感，只是稍微透点风，环坠着那里就一颤一颤的……${heart(1)}」`,
            );
            await era.printAndWait(
              `阴唇上新穿的金属环带来奇异的坠胀感，引得${target_name}浑身一阵轻颤……`,
            );
          } else if (p === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(
                `「啊……戴上这个实在太刺激了，下面根本软不下来……${heart(1)}」`,
              );
              await era.printAndWait(
                `阴茎上穿了环后，${target_name}腿间一直坚挺地勃起着，久久不散……`,
              );
            } else {
              await era.printAndWait(
                `「怎么样，这枚淫靡的环……正好配得上${sc()}这副下流的身子吧……${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}故意左右轻摆腰肢，仿佛在炫耀${clitoris_word(target)}上闪着冷光的金属环……`,
              );
            }
          } else if (p === 16) {
            await era.printAndWait(
              `「呵……真想立刻用这根戴着环的舌头，替主人好好舔一舔呢……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}吐出舌尖缓缓舔过嘴唇，刻意展示着那枚亮闪闪的舌环……`,
            );
          } else if (p === 32) {
            await era.printAndWait(`「呵……戴在嘴唇上，是不是挺好看的？」`);
            await era.printAndWait(
              `${target_name}用舌尖轻轻顶了顶唇上的金属环，细细感受着它的存在……`,
            );
          } else if (p === 64) {
            await era.printAndWait(
              `「啊……戴上这枚鼻环，${sc()}就是专为主人发情的下贱母猪了呢……${heart(1)}」`,
            );
            await era.printAndWait(`${target_name}不停地翕动着鼻环……`);
          }
        } else {
          await era.printAndWait(`${target_name}指尖轻抚着取下金属环后留下的小小针孔……`);
        }
      } else if (era.get(`talent:${target}:85`) === 1) {
        if (train.穿环状态 & p) {
          await era.printAndWait(
            `肌肤头一回被穿孔，${target_name}疼得眼眶一红，压低声音轻呼了一声……`,
          );
          if (p === 1) {
            await era.printAndWait(
              `「啊……戴上主人的环之后，就算脱光衣服，身上也永远留着你的印记了呢……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}挺立的双乳乳头上，两枚金属环正泛着细碎的微光……`,
            );
          } else if (p === 2) {
            await era.printAndWait(`「戴在肚脐上，原来这就是大家说的时髦呀……嗯。」`);
            await era.printAndWait(`${target_name}指尖轻轻摩挲着穿了环的肚脐周围……`);
          } else if (p === 4) {
            await era.printAndWait(
              `「啊！别这样扯那枚环……好痛！」`,
            );
            await era.printAndWait(
              `金属环被轻轻一扯，阴唇随之被拉开，引得${target_name}发出一声短促的痛呼……`,
            );
          } else if (p === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(
                `「${sc()}的这里……戴上主人的环后，变得这么耀眼了呢……${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}的肉棒因为被穿环的痛楚与兴奋而挺立起来……`,
              );
            } else {
              await era.printAndWait(
                `「啊……连这种地方都戴上了环，${sc()}以后每时每刻都会想着主人了……${heart(1)}」`,
              );
              await era.printAndWait(
                `阴蒂上新添的金属环让${target_name}脸颊潮红，难掩心中的悸动……`,
              );
            }
          } else if (p === 16) {
            await era.printAndWait(
              `「主人，快亲亲我吧……我有点担心戴着这个还能不能好好和你接吻呢……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}轻吐出戴着金属环的舌尖，眼里带着几分羞怯的期待望向你……`,
            );
          } else if (p === 32) {
            await era.printAndWait(`「主人，请亲亲我的嘴唇吧……${heart(1)}」`);
            await era.printAndWait(
              `${target_name}用舌尖轻轻顶了顶唇上的金属环，细细感受着它的存在……`,
            );
          } else if (p === 64) {
            await era.printAndWait(
              `「啊……连鼻环都戴上了，从今以后${sc()}真真正正就是主人圈养的人了呢……${heart(1)}」`,
            );
            await era.printAndWait(
              `鼻尖坠着冰凉的金属环，${target_name}双颊发烫，呼吸变得有些急促……`,
            );
          }
        } else {
          await era.printAndWait(
            `${target_name}指尖轻触取下环后留下的痕迹，神色里透出几分失落……`,
          );
        }
      } else {
        if (train.穿环状态 & p) {
          await era.printAndWait(
            `肌肤头一次被生生穿孔，${target_name}疼得闷哼出声，眼角滑落泪水。`,
          );
          if (p === 1) {
            await era.printAndWait(
              `「你竟然……这样羞辱${sc()}……唔！」`,
            );
            await era.printAndWait(
              `乳头穿孔带来的尖锐刺痛，让${target_name}含恨流下了屈辱的泪水……`,
            );
          } else if (p === 2) {
            await era.printAndWait(`「唔……好痛！你到底想干什么……」`);
            await era.printAndWait(
              `肚脐被生生穿孔，尖锐的痛楚让${target_name}疼得泪流满面……`,
            );
          } else if (p === 4) {
            await era.printAndWait(
              `「痛……快把它取下来！这种东西我受不了……！」`,
            );
            await era.printAndWait(
              `阴唇被穿孔的剧痛与屈辱，让${target_name}咬紧牙关流下了眼泪……`,
            );
          } else if (p === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(
                `「住手！别在这种地方穿环……为什么一定要做这么亵渎的事……呜！」`,
              );
              await era.printAndWait(
                `阴茎被穿孔的钻心剧痛，让${target_name}止不住地滑落泪珠……`,
              );
            } else {
              await era.printAndWait(
                `「痛……快取下来！在这种地方穿环，痛得快受不了了……！」`,
              );
              await era.printAndWait(
                `阴蒂被穿孔的尖锐剧痛，让${target_name}疼得浑身发颤，泪水直流……`,
              );
            }
          } else if (p === 16) {
            await era.printAndWait(`「唔……舌头又痛又麻，快把这枚环取下来……」`);
            await era.printAndWait(
              `舌尖被穿孔的锐痛让${target_name}疼得眼眶泛红，滑落泪水……`,
            );
          } else if (p === 32) {
            await era.printAndWait(`「够了……别再往我身上打这些洞了！」`);
            await era.printAndWait(
              `嘴唇被生生穿了环，${target_name}眼里满是屈辱的泪水……`,
            );
          } else if (p === 64) {
            await era.printAndWait(`「${sc()}才不是任你摆布的牲口……别拿这种东西羞辱我！」`);
            await era.printAndWait(
              `${target_name}不愿让人看到那枚鼻环，毅然别过脸去，强忍着滑落的泪水……`,
            );
          }
        } else {
          await era.printAndWait(`${target_name}擦拭着取下环后的伤痕……`);
        }
      }
      kojo.穿环 = 1;
      return 0;
    } else {
      if (assi > 0 && assiplay) {
        era.print(`「这次的环……${sc()}也会像上次那样，慢慢习惯的……」`);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.穿环 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (train.穿环状态 & p) {
          if (p === 1) {
            await era.printAndWait(
              `「痛……哈啊，戴上这枚环，以后就能随主人拉扯乳头了呢……请好好疼爱它吧……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}主动挺起胸口，仿佛在炫耀因刺痛而挺立的乳头与那枚冰凉的金属环……`,
            );
          } else if (p === 2) {
            await era.printAndWait(
              `「呵……光在肚脐上戴一个还不够，我还想要更多属于主人的环呢……${heart(1)}」`,
            );
            await era.printAndWait(`${target_name}说着，伸出舌尖轻轻舔过湿润的唇瓣……`);
          } else if (p === 4) {
            await era.printAndWait(
              `「啊……好敏感，只是稍微透点风，环坠着那里就一颤一颤的……${heart(1)}」`,
            );
            await era.printAndWait(
              `阴唇上新穿的金属环带来奇异的坠胀感，引得${target_name}浑身一阵轻颤……`,
            );
          } else if (p === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(
                `「啊……戴上这个实在太刺激了，下面根本软不下来……${heart(1)}」`,
              );
              await era.printAndWait(
                `阴茎上穿了环后，${target_name}腿间一直坚挺地勃起着，久久不散……`,
              );
            } else {
              await era.printAndWait(
                `「怎么样，这枚淫靡的环……正好配得上${sc()}这副下流的身子吧……${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}故意左右轻摆腰肢，仿佛在炫耀${clitoris_word(target)}上闪着冷光的金属环……`,
              );
            }
          } else if (p === 16) {
            await era.printAndWait(
              `「呵……真想立刻用这根戴着环的舌头，替主人好好舔一舔呢……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}吐出舌尖缓缓舔过嘴唇，刻意展示着那枚亮闪闪的舌环……`,
            );
          } else if (p === 32) {
            await era.printAndWait(`「呵……戴在嘴唇上，是不是挺好看的？」`);
            await era.printAndWait(
              `${target_name}用舌尖轻轻顶了顶唇上的金属环，细细感受着它的存在……`,
            );
          } else if (p === 64) {
            await era.printAndWait(
              `「啊……戴上这枚鼻环，${sc()}就是专为主人发情的下贱母猪了呢……${heart(1)}」`,
            );
            await era.printAndWait(`${target_name}不停地翕动着鼻环……`);
          }
        } else {
          await era.printAndWait(`${target_name}指尖轻抚着取下金属环后留下的小小针孔……`);
        }
        kojo.穿环 = 4;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.穿环 <= 2 || game.kojo.口上开关 === 2)
      ) {
        if (train.穿环状态 & p) {
          if (p === 1) {
            await era.printAndWait(
              `「啊……戴上主人的环之后，就算脱光衣服，身上也永远留着你的印记了呢……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}挺立的双乳乳头上，两枚金属环正泛着细碎的微光……`,
            );
          } else if (p === 2) {
            await era.printAndWait(`「呵……戴在肚脐上，看起来还挺精致的呢……♪」`);
            await era.printAndWait(`${target_name}指尖轻轻摩挲着穿了环的肚脐周围……`);
          } else if (p === 4) {
            await era.printAndWait(
              `「啊！别这样扯那枚环……好痛！」`,
            );
            await era.printAndWait(
              `金属环被轻轻一扯，阴唇随之被拉开，引得${target_name}发出一声短促的痛呼……`,
            );
          } else if (p === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(
                `${maybe_opener('breath', target, 0.15)}「${sc()}的这里……戴上主人的环后，变得这么耀眼了呢……${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}的肉棒因为被穿环的痛楚与兴奋而挺立起来……`,
              );
            } else {
              await era.printAndWait(
                `「啊……连这种地方都戴上了环，${sc()}以后每时每刻都会想着主人了……${heart(1)}」`,
              );
              await era.printAndWait(
                `阴蒂上新添的金属环让${target_name}脸颊潮红，难掩心中的悸动……`,
              );
            }
          } else if (p === 16) {
            await era.printAndWait(
              `「主人，快亲亲我吧……我有点担心戴着这个还能不能好好和你接吻呢……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}轻吐出戴着金属环的舌尖，眼里带着几分羞怯的期待望向你……`,
            );
          } else if (p === 32) {
            await era.printAndWait(`「主人，请亲亲我的嘴唇吧……${heart(1)}」`);
            await era.printAndWait(
              `${target_name}用舌尖轻轻顶了顶唇上的金属环，细细感受着它的存在……`,
            );
          } else if (p === 64) {
            await era.printAndWait(
              `「啊……连鼻环都戴上了，从今以后${sc()}真真正正就是主人圈养的人了呢……${heart(1)}」`,
            );
            await era.printAndWait(
              `鼻尖坠着冰凉的金属环，${target_name}双颊发烫，呼吸变得有些急促……`,
            );
          }
        } else {
          await era.printAndWait(
            `${target_name}指尖轻触取下环后留下的痕迹，神色里透出几分失落……`,
          );
        }
        kojo.穿环 = 3;
      } else if (kojo.穿环 <= 1 || game.kojo.口上开关 === 2) {
        if (train.穿环状态 & p) {
          if (p === 1) {
            await era.printAndWait(
              `「你竟然……这样羞辱${sc()}……唔！」`,
            );
            await era.printAndWait(
              `乳头穿孔带来的尖锐刺痛，让${target_name}含恨流下了屈辱的泪水……`,
            );
          } else if (p === 2) {
            await era.printAndWait(`「唔……好痛！你到底想干什么……」`);
            await era.printAndWait(
              `肚脐被生生穿孔，尖锐的痛楚让${target_name}疼得泪流满面……`,
            );
          } else if (p === 4) {
            await era.printAndWait(
              `「痛……快把它取下来！这种东西我受不了……！」`,
            );
            await era.printAndWait(
              `阴唇被穿孔的剧痛与屈辱，让${target_name}咬紧牙关流下了眼泪……`,
            );
          } else if (p === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(
                `「住手！别在这种地方穿环……为什么一定要做这么亵渎的事……呜！」`,
              );
              await era.printAndWait(
                `阴茎被穿孔的钻心剧痛，让${target_name}止不住地滑落泪珠……`,
              );
            } else {
              await era.printAndWait(
                `「痛……快取下来！在这种地方穿环，痛得快受不了了……！」`,
              );
              await era.printAndWait(
                `阴蒂被穿孔的尖锐剧痛，让${target_name}疼得浑身发颤，泪水直流……`,
              );
            }
          } else if (p === 16) {
            await era.printAndWait(`「唔……舌头又痛又麻，快把这枚环取下来……」`);
            await era.printAndWait(
              `舌尖被穿孔的锐痛让${target_name}疼得眼眶泛红，滑落泪水……`,
            );
          } else if (p === 32) {
            await era.printAndWait(`「够了……别再往我身上打这些洞了！」`);
            await era.printAndWait(
              `嘴唇被生生穿了环，${target_name}眼里满是屈辱的泪水……`,
            );
          } else if (p === 64) {
            await era.printAndWait(`「${sc()}才不是任你摆布的牲口……别拿这种东西羞辱我！」`);
            await era.printAndWait(
              `${target_name}不愿让人看到那枚鼻环，毅然别过脸去，强忍着滑落的泪水……`,
            );
          }
        } else {
          await era.printAndWait(`${target_name}擦拭着取下环后的伤痕……`);
        }
        kojo.穿环 = 2;
      }
    }
    return 0;
  }

  // ============================================================
  // 触手系（COM102-110）——K0 正文原先一条分支都没有（整族缺格）。
  //
  // == 方向（读实现定，不猜）==
  //   102-107 与 109 走 JUMP 到各自的「器具」真身，**不改写 SELECTCOM**
  //   （`com-tentacle.js:294-311` 的 `jump_com` 默认不 rewrite），所以分支键
  //   仍是 102-109；108 由本族真身 `com108` 自处理（`com-tentacle.js:313`）。
  //   触手是**玩家操控的一方**，动作全部落在目标身上（B 文本见
  //   `com-tentacle.js:578-624` 的 B_TOGGLE 表）。
  //
  // == 着脱判定 ==
  //   照 43/44/45 的既有写法：`tequip:N` 为 1 = 这一下是「装上」，0 = 「解开」
  //   （`com-toy.js` 的 set_tq 逐条取反；`com-sm.js:786` 的 46 同）。
  //
  // == 计数槽 ==
  //   CFLAG:132-140（本体）/ 141-149（着脱）：一个指令一槽、按指令号升序一一
  //   对应（102→132 … 110→140）。`_slot-registry.cjs --claim 132…149` 核为
  //   净空；K0-K3 共用同一组号（同 CFLAG:301 的先例）。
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
          await era.printAndWait(
            `「啊……啊啊……后面，被撑开了……好粗……好粗的……啊」`,
          );
          await era.printAndWait(
            `${target_name}的屁股被又长又粗的触手慢慢地撑了开来……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「……嗯……进来了……请，请温柔一点……」`);
          await era.printAndWait(`${target_name}咬着嘴唇，把脸埋进了枕头里……`);
        } else {
          await era.printAndWait(
            `「咿……！后，后面……不行……那种东西……进不来的……！」`,
          );
          await era.printAndWait(
            `${target_name}扭着腰想逃，却被触手按住了身子……`,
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
        await era.printAndWait(
          `「啊……好深……好深啊……里面全被搅乱了${heart(1)}」`,
        );
        await era.printAndWait(
          `「……再，再往里面一点……没关系的……${sc()}的屁股，已经记住这个形状了……」`,
        );
        t_set(0, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (t_kojo(0) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……又进来了……好胀，可是不讨厌……」`,
        );
        t_set(0, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (t_kojo(0) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「主人……里面，里面都在发烫……请，请再动一动……」`,
        );
        t_set(0, 4);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (t_kojo(0) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜……好粗……可是，是主人让触手做的……${sc()}会忍耐的……」`,
        );
        t_set(0, 3);
      } else if (t_kojo(0) <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「咿……！又，又来了……不要……后面真的不行……！」`);
        t_set(0, 2);
      }
      return 0;
    }
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(0) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「……嗯……拔出来了……可是里面，还在一跳一跳的呢……」`,
      );
      d_set(0, 2);
    } else if (d_kojo(0) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「……哈啊……终于……结束了吗……」`);
      d_set(0, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 103（触手凌辱阴蒂／TEQUIP:14；CFLAG:133）
  if (era_flag.selectcom === 103) {
    if (era.get(`tequip:${target}:14`)) {
      if (t_kojo(1) === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「啊！……那，那里……不行……细细的……好痒……啊啊」`,
          );
          await era.printAndWait(
            `${target_name}的${clitoris_word(target)}被触手末端细细的分支缠住了……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「……呜……那里，那里请不要……」`);
          await era.printAndWait(`${target_name}夹紧了腿，却没能挡住……`);
        } else {
          await era.printAndWait(`「咿呀！……不，不行……那里……！」`);
          await era.printAndWait(
            `${target_name}慌慌张张地想用手去挡，手腕却被缠住了……`,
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
        await era.printAndWait(
          `「啊……那里……那里被那样弄的话……${heart(1)}」`,
        );
        await era.printAndWait(
          `「……再，再磨一下……${sc()}的${clitoris_word(target)}……已经变得好奇怪了……」`,
        );
        t_set(1, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (t_kojo(1) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「嗯……啊……又，又是那里……好痒……好痒呢……」`);
        t_set(1, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:0`) >= 3 &&
        (t_kojo(1) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「主人……请……请让触手再……再慢一点……」`);
        await era.printAndWait(`${target_name}的腰自己抬了起来……`);
        t_set(1, 4);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (t_kojo(1) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜……那里，很敏感的……请，请轻一点……」`);
        t_set(1, 3);
      } else if (t_kojo(1) <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「咿……！不要……不要碰那里……！」`);
        t_set(1, 2);
      }
      return 0;
    }
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(1) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「……呼……终于放开了……可是下面，还有点麻麻的呢……」`,
      );
      d_set(1, 2);
    } else if (d_kojo(1) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「……哈……哈……总算……停下来了……」`);
      d_set(1, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 104（触手凌辱乳头／TEQUIP:15；CFLAG:134）
  if (era_flag.selectcom === 104) {
    if (era.get(`tequip:${target}:15`)) {
      if (t_kojo(2) === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「啊……胸口……胸口被缠住了……好痒……${heart(1)}」`);
          await era.printAndWait(
            `${target_name}的胸口被细细的触手绕了一圈又一圈……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「……嗯……乳头，被那样玩弄的话……」`);
          await era.printAndWait(`${target_name}低下头，抱住了自己的手臂……`);
        } else {
          await era.printAndWait(`「咿……！胸，胸部……不要……！」`);
          await era.printAndWait(
            `${target_name}用手臂挡着胸口，却被触手从缝里钻了进去……`,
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
        await era.printAndWait(
          `「啊……再用力一点……${sc()}的乳头，已经站起来了……${heart(1)}」`,
        );
        t_set(2, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (t_kojo(2) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哈啊……又，又被玩弄了……好奇怪……可是好舒服……」`);
        t_set(2, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:1`) >= 3 &&
        (t_kojo(2) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「主人……那里，那里被弄的话……${sc()}会变得站不直的……」`,
        );
        t_set(2, 4);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (t_kojo(2) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「呜……请，请温柔一点……乳头，还很敏感呢……」`);
        t_set(2, 3);
      } else if (t_kojo(2) <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「咿……！不行……不要捏那里……！」`);
        t_set(2, 2);
      }
      return 0;
    }
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(2) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「……嗯……松开了……可是乳头……还立着呢……」`);
      d_set(2, 2);
    } else if (d_kojo(2) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「……呜……终于……放开了……」`);
      d_set(2, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 105（触手榨乳／TEQUIP:16；CFLAG:135）
  if (era_flag.selectcom === 105) {
    if (era.get(`tequip:${target}:16`)) {
      if (t_kojo(3) === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「啊……吸，吸住了……好像有什么东西被吸出来了……啊啊」`,
          );
          await era.printAndWait(
            `${target_name}被带吸盘的触手吸着胸口，身子一颤一颤的……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「……呜……不要……那里，那里不能吸的……」`);
          await era.printAndWait(`${target_name}缩着肩膀，想把胸口藏起来……`);
        } else {
          await era.printAndWait(`「咿……！不要……好奇怪……那种感觉……！」`);
          await era.printAndWait(
            `${target_name}抓着床单，眼泪一颗一颗地掉了下来……`,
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
        await era.printAndWait(`「啊……出来了……都吸出来了……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}的胸口被吸盘吸得发红，腰不停地颤着……`,
        );
        t_set(3, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (t_kojo(3) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……又，又吸……吸得好用力……${sc()}的胸口……要空了……」`,
        );
        t_set(3, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:1`) >= 3 &&
        (t_kojo(3) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「主人……被这样吸的话……${sc()}，${sc()}会……啊啊」`,
        );
        t_set(3, 4);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (t_kojo(3) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜……好难为情……请不要一直看着……」`);
        t_set(3, 3);
      } else if (t_kojo(3) <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「呜……！不要吸……好痛……好奇怪……！」`);
        t_set(3, 2);
      }
      return 0;
    }
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(3) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「……呼……拔出来了……胸口，还在一阵一阵地疼呢……」`,
      );
      d_set(3, 2);
    } else if (d_kojo(3) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「……哈啊……总算……放开了……」`);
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
            `${maybe_opener('gaze', target, 0.15)}「啊……被绑住了……动不了……可是，是主人的触手……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}的身体被无数的触手一圈一圈地缠了起来……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「……嗯……好紧……请，请不要绑得太紧……」`);
          await era.printAndWait(
            `${target_name}的手腕被缠到了背后，肩膀微微地抖着……`,
          );
        } else {
          await era.printAndWait(`「咿……！动，动不了了……放开……放开${sc()}…！」`);
          await era.printAndWait(
            `${target_name}挣了几下，却只让触手缠得更紧了些……`,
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
        await era.printAndWait(
          `在靡丽的空气中，冰凉坚韧的触须一圈圈捆紧全身深深勒进肌肤里。「啊……再，再紧一点……被绑成这样……${sc()}反而……${heart(1)}」`,
        );
        t_set(4, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (t_kojo(4) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……动不了……这样被绑着……好奇怪……可是好安心……」`,
        );
        t_set(4, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (t_kojo(4) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「主人……${sc()}不会逃的……所以，请把${sc()}绑得再紧一点吧……」`,
        );
        t_set(4, 4);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (t_kojo(4) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「呜……可是是主人绑的……${sc()}会忍耐的……」`);
        t_set(4, 3);
      } else if (t_kojo(4) <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「呜……！好难受……请，请解开……！」`);
        t_set(4, 2);
      }
      return 0;
    }
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(4) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「……呼……松开了……身上还留着被缠过的痕迹呢……」`,
      );
      d_set(4, 2);
    } else if (d_kojo(4) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「……呜……终于，终于放开了……」`);
      d_set(4, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 107（触手灌肠／TEQUIP:46；CFLAG:137）
  if (era_flag.selectcom === 107) {
    if (era.get(`tequip:${target}:46`)) {
      if (t_kojo(5) === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `${maybe_opener('shoulder', target, 0.15)}「啊啊……流进来了……好热……肚子，肚子鼓起来了……」`,
          );
          await era.printAndWait(
            `${target_name}的肚子被极粗的触手注满了液体，微微地鼓着……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「呜……好难受……肚子好胀呢……」`);
          await era.printAndWait(`${target_name}按着自己的肚子，不停地喘着……`);
        } else {
          await era.printAndWait(
            `「咿……！不要……不要灌进来……好胀……好难受……！」`,
          );
          await era.printAndWait(
            `${target_name}的肚子里咕噜咕噜地响着，眼泪止不住地涌了出来……`,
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
        await era.printAndWait(
          `「啊……再灌……再灌多一点……肚子涨得这么厉害……${heart(1)}」`,
        );
        t_set(5, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (t_kojo(5) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「哈啊……又，又流进来了……咕噜咕噜地响着呢……」`,
        );
        t_set(5, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (t_kojo(5) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「主人……请，请看着……${sc()}会一直忍到极限的……」`,
        );
        t_set(5, 4);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (t_kojo(5) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜……好胀……可是，是主人的话……${sc()}会忍耐的……」`,
        );
        t_set(5, 3);
      } else if (t_kojo(5) <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「呜……！不行……要，要出来了……请停下来……！」`);
        t_set(5, 2);
      }
      return 0;
    }
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(5) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「……呼……拔出来了……里面的东西，要出来了……啊啊……」`,
      );
      d_set(5, 2);
    } else if (d_kojo(5) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……呜……终于，终于结束了……」`);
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
          await era.printAndWait(`「唔……嗯……进来了……嘴巴里，被塞满了……」`);
          await era.printAndWait(
            `${target_name}的嘴角被撑开，喉咙里发出细细的声音……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「……唔……呜……（请不要……）」`);
          await era.printAndWait(`${target_name}闭着眼睛，肩膀不停地发抖……`);
        } else {
          await era.printAndWait(`「唔！唔唔……！（不要……拿出去……！）」`);
          await era.printAndWait(
            `${target_name}用手推着触手，却被轻易地按住了……`,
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
        await era.printAndWait(`「唔……嗯……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}自己把脸凑了上去，喉咙一收一收地动着……`,
        );
        t_set(6, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (t_kojo(6) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……唔唔……（好粗……呼吸……呼吸不了……）」`);
        t_set(6, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        (t_kojo(6) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……嗯……（主人给的……${sc()}会好好含住的……）」`,
        );
        t_set(6, 4);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (t_kojo(6) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……呜……（请，请不要太勉强……）」`);
        t_set(6, 3);
      } else if (t_kojo(6) <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔唔……！唔……！（拔出去……！求你了……！）」`);
        t_set(6, 2);
      }
      return 0;
    }
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(6) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……呼……哈啊……嘴角都湿了……」`);
      d_set(6, 2);
    } else if (d_kojo(6) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「……咳咳……呜……好难受……」`);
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
          await era.printAndWait(`「啊……那里……被触手缠住了……啊」`);
          await era.printAndWait(
            `${target_name}的阴茎被带着肉瘤的触手一圈圈卷了起来……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「……呜……不要碰那里……好奇怪……」`);
          await era.printAndWait(`${target_name}弯下腰，想把身子藏起来……`);
        } else {
          await era.printAndWait(`「咿……！不，不行……别碰那个……！」`);
          await era.printAndWait(
            `${target_name}并起腿，却被触手从下面钻了进去……`,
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
        await era.printAndWait(
          `「啊……撸吧……再快一点……${sc()}的阴茎……已经……${heart(1)}」`,
        );
        t_set(7, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (t_kojo(7) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「哈啊……又，又来了……好舒服……可是好羞耻……」`);
        t_set(7, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:0`) >= 3 &&
        (t_kojo(7) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「主人……请，请看着……${sc()}被触手弄成这个样子……」`,
        );
        t_set(7, 4);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (t_kojo(7) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「呜……请不要看……${sc()}，${sc()}这个样子……」`,
        );
        t_set(7, 3);
      } else if (t_kojo(7) <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「呜……！不要……要，要出来了……！」`);
        t_set(7, 2);
      }
      return 0;
    }
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(7) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「……呼……放开了……可是还硬着……好羞耻呢……」`);
      d_set(7, 2);
    } else if (d_kojo(7) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「……哈啊……终于……放开了……」`);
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
        await era.printAndWait(
          `「……要换衣服了吗……那，那请快点……${sc()}自己来就好……」`,
        );
      } else if (era.get(`abl:${target}:17`) >= 3) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……嗯……在主人面前脱的话……」`);
        await era.printAndWait(`${target_name}的手指在衣襟上停了很久……`);
      } else {
        await era.printAndWait(
          `「诶……要，要在这里换吗……请，请转过去一下……」`,
        );
        await era.printAndWait(
          `${target_name}抱着衣服，缩到了屏风的后面……`,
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
      await era.printAndWait(
        `「这件也……太露了吧……不过，是主人挑的话……${heart(1)}」`,
      );
      t_set(8, 6);
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (t_kojo(8) <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「哈啊……被看着换衣服……竟然会这么难为情……」`);
      t_set(8, 5);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      era.get(`abl:${target}:17`) >= 3 &&
      (t_kojo(8) <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「主人挑的衣服……${sc()}会好好穿上的……请，请看着……」`,
      );
      t_set(8, 4);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (t_kojo(8) <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呜……请不要一直盯着看……」`);
      t_set(8, 3);
    } else if (t_kojo(8) <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「……呜……好难为情……请，请快一点……」`);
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
      await era.printAndWait(`「诶……要和${player_name}的……这样贴在一起吗……？」`);
      await era.printAndWait(
        `${target_name}低头看着贴到一起的地方，手悬在半空，半天不知道该往哪儿扶……`,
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
        `${maybe_opener('cheek', target, 0.15)}「啊……再贴紧一点……就这样一起磨……${sc()}已经停不下来了……${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}自己扶着腰，一下一下地往上蹭，贴着的地方湿得发亮……`,
      );
      // CFLAG:213  = 6（变量语义：CFLAG 族，213）
      f122_set(6);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f122() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「…${player_name}的，好烫……${sc()}的也想一起……可以吗……${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}把两根并到一处，抬头看了你一眼，才慢慢地动起来……`,
      );
      // CFLAG:213  = 5（变量语义：CFLAG 族，213）
      f122_set(5);
    } else if (mark2 === 3 && (f122() <= 3 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(
        `「……嗯……贴着的地方……好热……${player_name}的也硬起来了……」`,
      );
      await era.printAndWait(
        `${target_name}不再往后躲了，自己把腰送了上来，磨得比刚才认真……`,
      );
      // CFLAG:213  = 4（变量语义：CFLAG 族，213）
      f122_set(4);
    } else if (mark2 === 2 && (f122() <= 2 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「……要这样就够了吗……那，那${sc()}就照做……」`);
      await era.printAndWait(
        `${target_name}小心翼翼地贴上去，一点一点地挪着，连呼吸都放轻了……`,
      );
      // CFLAG:213  = 3（变量语义：CFLAG 族，213）
      f122_set(3);
    } else if (f122() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「呀……！这，这样蹭的话……会变得好奇怪的……」`);
      await era.printAndWait(
        `${target_name}红着脸想往后退，腰却被按住，只能由着两根贴着磨了一下……`,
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
        await era.printAndWait(`「诶……要${sc()}把头取下来，自己叼着吗……？」`);
        await era.printAndWait(
          `${target_name}把脑袋从颈子上摘下来捧在手里，凑到胯间把那话儿含进嘴里，舌头一时不知道该往哪儿放……`,
        );
      } else {
        await era.printAndWait(`「诶……要${sc()}自己，舔自己那里吗……？」`);
        await era.printAndWait(
          `${target_name}红着脸把脑袋摘下来捧在手里，捧到胯间试了好几次才碰到……`,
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
          ? `「嗯……吞吞吐吐的，倒也……挺舒服的呢……${heart(1)}」`
          : `「嗯……自己舔的话，反而更清楚哪里舒服呢……${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}捧着自己的头找到了最舒服的角度，一边舔一边抬眼看你，像是在讨夸奖……`,
      );
      f135_set(6);
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (f135() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「哈啊……自己来，居然也会变成这样……」`);
      await era.printAndWait(
        `${target_name}的舌头停不下来，腰也一点一点地跟着动了起来……`,
      );
      f135_set(5);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      era.get(`abl:${target}:31`) >= 3 &&
      (f135() <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人……${sc()}这样子，好看吗……？」`);
      await era.printAndWait(
        `${target_name}为了让主人看得清楚，把捧在手里的头又举高了一些……`,
      );
      f135_set(4);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f135() <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人……${sc()}，${sc()}会好好做的……」`);
      await era.printAndWait(
        `${target_name}含着羞照做了，眼睛却一直不敢往你这边看……`,
      );
      f135_set(3);
    } else if (f135() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「……不要。${sc()}才不会做这种事……！」`);
      await era.printAndWait(`${target_name}并着腿，半天都不肯动一下……`);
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
      await era.printAndWait(`「……${f150_name}……？为，为什么要碰${sc()}的${f150_name}……」`);
      await era.printAndWait(
        `${target_name}还没被碰到，呼吸就已经乱了半拍，自己不自觉地夹紧了腿……`,
      );
      f150_set(1);
      return 0;
    }
    if (
      era.get(`talent:${target}:76`) === 1 &&
      era.get(`abl:${target}:40`) >= 5 &&
      (f150() <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「啊……不行，一被弄到${f150_name}就……${heart(1)}」`);
      await era.printAndWait(
        `${target_name}自己把${f150_name}凑了上去，完全忘了刚才还要藏起来的事……`,
      );
      f150_set(6);
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (f150() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「哈啊……再，再这样多弄一会儿${f150_name}……」`);
      await era.printAndWait(
        `${target_name}被按着${f150_name}对待，腰却先一步软了下去……`,
      );
      f150_set(5);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      era.get(`abl:${target}:40`) >= 3 &&
      (f150() <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「主人……${sc()}的${f150_name}……请，请照着您喜欢的方式碰吧……」`);
      await era.printAndWait(
        `${target_name}小声地说出${f150_name}，耳根一直红到了脖子……`,
      );
      f150_set(4);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f150() <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人……只有您，知道${sc()}的${f150_name}有多敏感……」`);
      await era.printAndWait(`${target_name}没有躲，只是低着头把身子交了出去……`);
      f150_set(3);
    } else if (f150() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「……为，为什么会知道${f150_name}的事……不要……！」`);
      await era.printAndWait(
        `${target_name}被按着${f150_name}对待，嘴上不肯承认，身子却已经诚实得不行了……`,
      );
      f150_set(2);
    }
    return 0;
  }

  // ============================================================
  // COM18 / 47 / 48 / 49 —— K0 原先一条分支都没有（覆盖矩阵实测缺格）。
  //
  // == 号源（214 不可用，顺延到 215-218）==
  //   任务书原定 214-217。跑 `_audit/probes/_slot-registry.cjs --claim 214` 实测
  //   **214 不可用 ✗（保留集，全角色共享）**——214 被 `kojo-k14-nobleman.js:5165`
  //   的「首次C绝顶」占着。于是 `--claim 215 216 217 218` 复核，四个全「可用 ✓」。
  //   本层取 215(18) / 216(47) / 217(48) / 218(49)，与 211-213 同一个净空段。
  //   形制同 f135/f150/f122：初回 0 → 1，二回目以降五档。K0-K3 共用这一组号
  //   （一个角色只会命中一份 K 的口上）。
  //
  // == 两态判定（读实现定，不猜）==
  //   18：`com-toy.js:547` 的 `set_tq(target, 18, 1 - tq(target, 18))` 逐次取反。
  //   47：`com-sm.js:895-906` 已穿着 → `set_tq(target, 47, 0)` 即返回；否则
  //       `set_tq(target, 47, 1)` ⇒ 位已置 = 刚穿上、已清 = 刚脱下。
  //   49：`com-sm.js:1116` 的 `set_tq(target, 49, 1 - tq(target, 49))` 逐次取反。
  //   ⇒ 口上跑在指令**之后**（位已落定），所以「已置」＝刚打开、「已清」＝刚关掉。
  //
  // == 方向（`message_b*` 逐字核过）==
  //   18 `com-toy.js:518-549`：调教者拿水冲对象，末了 `shower_clean(target)`。
  //   47 `com-sm.js:888-909`：调教者给对象套上／解开拘束衣。
  //   48 `com-sm.js:930-972`：`message_b48` 是「${player_name}把${tname}的…阴茎、
  //      用脚踩着…」⇒ **调教者踩对象**，对象是被踩的一边（一次性、无反向）。
  //   49 `com-sm.js:1034-1120`：调教者给对象的菊花插电极／拔电极。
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
  // **低档一律不预设想腻、不称「主人」**（这条可能很晚才点）。
  if (era_flag.selectcom === 18) {
    const mark2 = era.get(`mark:${target}:2`) || 0;
    if (era.get(`tequip:${target}:18`)) {
      // —— 刚开（`tequip:18` 已置）——
      if (f18() === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「啊……水……好舒服……被这样冲着……${heart(1)}」`);
          await era.printAndWait(
            `${target_name}仰起脸迎着水流，湿透的发丝贴在颈侧，身子自己往水柱底下挪……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「主人……请，请帮${sc()}洗干净……」`);
          await era.printAndWait(
            `${target_name}低着头站在水下，肩背绷得笔直，被水一浇才慢慢松开……`,
          );
        } else {
          await era.printAndWait(`「呜……水，水有点冷……」`);
          await era.printAndWait(
            `${target_name}缩着肩膀，被水淋到脖子时抖了一下，却没有躲开……`,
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
        await era.printAndWait(`「嗯……再往下一点……那里${sc()}自己够不到……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}把腰往前送了送，水顺着脊背往下淌，喉咙里漏出一声黏的……`,
        );
        // CFLAG:215  = 6（变量语义：CFLAG 族，215）
        f18_set(6);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (f18() <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人……亲手给${sc()}洗……这种事……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}盯着你的手，被水汽熏红的脸一直没有转开……`,
        );
        // CFLAG:215  = 5（变量语义：CFLAG 族，215）
        f18_set(5);
      } else if (mark2 === 3 && (f18() <= 3 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(`「……嗯……随你洗……反正${sc()}也拦不住……」`);
        await era.printAndWait(
          `${target_name}把脸扭到一边，被水冲过肩头时，肩膀塌了一下……`,
        );
        // CFLAG:215  = 4（变量语义：CFLAG 族，215）
        f18_set(4);
      } else if (mark2 === 2 && (f18() <= 2 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(`「呜……水，水好烫……」`);
        await era.printAndWait(
          `${target_name}缩了一下脖子，皮肤被烫得发红，却也没有往后退……`,
        );
        // CFLAG:215  = 3（变量语义：CFLAG 族，215）
        f18_set(3);
      } else if (f18() <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「呜……别，别拿水冲${sc()}…」`);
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
      await era.printAndWait(`「……怎么停了……${sc()}还没洗完呢……${heart(1)}」`);
      await era.printAndWait(
        `${target_name}还站在原地滴水，回过身来时，眼神有点黏人……`,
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
      await era.printAndWait(`「……停就停了……哼……」`);
      await era.printAndWait(
        `${target_name}甩了甩湿掉的头发，没有再看你……`,
      );
      // CFLAG:215  = 4（变量语义：CFLAG 族，215）
      f18_set(4);
    } else if (mark2 === 2 && (f18() <= 2 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「……哈啊……总算停了……」`);
      await era.printAndWait(
        `${target_name}吐出一口气，湿漉漉地站在那里，脸还是红的……`,
      );
      // CFLAG:215  = 3（变量语义：CFLAG 族，215）
      f18_set(3);
    } else if (f18() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「呜……湿透了……」`);
      await era.printAndWait(
        `${target_name}把湿透的衣服拢了拢，别过头去不再说话……`,
      );
      // CFLAG:215  = 2（变量语义：CFLAG 族，215）
      f18_set(2);
    }
    return 0;
  }

  // IF SELECTCOM == 47（拘束衣穿着；CFLAG:216，两态）
  // 门 `com-sm.js:1819`：`tq(47)` 已穿着时放行（= 解除），否则要 `item:23 拘束衣`
  // ＋ 助手在场且助手 `abl:20 抖S >= 2`。口上**不写「谁穿在谁身上」的措辞**，
  // 只写对象被皮革裹住／被解开的体感（引擎叙述层 `message_b47` 用的是助手名）。
  if (era_flag.selectcom === 47) {
    const mark2 = era.get(`mark:${target}:2`) || 0;
    if (era.get(`tequip:${target}:47`)) {
      // —— 刚穿上（`tequip:47` 已置）——
      if (f47() === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「……呵……这种东西……绑紧一点……${heart(1)}」`);
          await era.printAndWait(
            `${target_name}自己把手臂伸进袖子里，带子一圈圈缠上来时，喉咙里先漏出一声……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「主人……这样的话……${sc()}就动不了了……」`);
          await era.printAndWait(
            `${target_name}乖乖把手臂举起来，被袖子裹住的时候，脸一下子红了……`,
          );
        } else {
          await era.printAndWait(`「呜……这，这是什么……别套在${sc()}身上……」`);
          await era.printAndWait(
            `${target_name}挣了两下，还是被按着把手臂塞进了袖子里……`,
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
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……再紧一点……贴着皮肉……${sc()}喜欢这样……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}在袖子里动了动手指，带子一收紧，肩膀就软了下去……`,
        );
        // CFLAG:216  = 6（变量语义：CFLAG 族，216）
        f47_set(6);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (f47() <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人……手臂……被绑到背后了……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}试着挣了一下，袖子纹丝不动，只好把脸低下去……`,
        );
        // CFLAG:216  = 5（变量语义：CFLAG 族，216）
        f47_set(5);
      } else if (mark2 === 3 && (f47() <= 3 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(`「……嗯……随你绑……反正${sc()}挣不开……」`);
        await era.printAndWait(
          `${target_name}不再挣了，垂着眼站在那里，姿势倒像是认了……`,
        );
        // CFLAG:216  = 4（变量语义：CFLAG 族，216）
        f47_set(4);
      } else if (mark2 === 2 && (f47() <= 2 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(`「呜……袖子……手臂动不了了……」`);
        await era.printAndWait(
          `${target_name}扭着肩膀试了好几次，越是挣，带子收得越紧……`,
        );
        // CFLAG:216  = 3（变量语义：CFLAG 族，216）
        f47_set(3);
      } else if (f47() <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「呜……松开……！」`);
        await era.printAndWait(
          `${target_name}被裹在袖子里踢了两下腿，眼睛已经红了……`,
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
      await era.printAndWait(`「……解开做什么……${sc()}还没绑够呢……${heart(1)}」`);
      await era.printAndWait(
        `${target_name}揉着被勒红的手腕，语气里带着明摆着的不情愿……`,
      );
      // CFLAG:216  = 6（变量语义：CFLAG 族，216）
      f47_set(6);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f47() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人……已经可以了吗……${heart(1)}」`);
      await era.printAndWait(
        `${target_name}把手放下来，肩膀像是一下子轻了，又像有点失落……`,
      );
      // CFLAG:216  = 5（变量语义：CFLAG 族，216）
      f47_set(5);
    } else if (mark2 === 3 && (f47() <= 3 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「……解开了……哼……」`);
      await era.printAndWait(
        `${target_name}活动着手臂，别开脸，没让你看到表情……`,
      );
      // CFLAG:216  = 4（变量语义：CFLAG 族，216）
      f47_set(4);
    } else if (mark2 === 2 && (f47() <= 2 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「……啊……手臂……麻了……」`);
      await era.printAndWait(
        `${target_name}垂着手臂站了一会儿，才慢慢把手指伸直……`,
      );
      // CFLAG:216  = 3（变量语义：CFLAG 族，216）
      f47_set(3);
    } else if (f47() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「呜……总算……松开了……」`);
      await era.printAndWait(
        `${target_name}把袖子甩到一边，退开两步，胸口起伏得厉害……`,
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
        await era.printAndWait(`「……踩吧……用力踩……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}自己把腰往你脚底送，仰着头喘，一点也不像是被逼的……`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「主人……用脚……踩${sc()}那里吗……」`);
        await era.printAndWait(
          `${target_name}看着落下来的鞋底，没有躲，只把眼睛闭上了……`,
        );
      } else {
        await era.printAndWait(`「呜……你，你要干什么……别用脚踩那里……！」`);
        await era.printAndWait(
          `${target_name}往后缩，脚踝却被按住，鞋底压下来的时候整个人都僵了……`,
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
      await era.printAndWait(`「……哈啊……再用力……${heart(1)}」`);
      await era.printAndWait(
        `${target_name}自己挺起腰迎上去，被踩得说不出整句，眼尾全是湿的……`,
      );
      // CFLAG:217  = 6（变量语义：CFLAG 族，217）
      f48_set(6);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f48() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「主人……被您踩着……${sc()}居然……${heart(1)}」`);
      await era.printAndWait(
        `${target_name}用手背挡住脸，腰却贴着鞋底没有挪开……`,
      );
      // CFLAG:217  = 5（变量语义：CFLAG 族，217）
      f48_set(5);
    } else if (mark2 === 3 && (f48() <= 3 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「……嗯……随你踩……反正${sc()}说不出拒绝……」`);
      await era.printAndWait(`${target_name}咬着牙不出声，膝盖却在发抖……`);
      // CFLAG:217  = 4（变量语义：CFLAG 族，217）
      f48_set(4);
    } else if (mark2 === 2 && (f48() <= 2 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「呜……别碾……那里……」`);
      await era.printAndWait(`${target_name}的腰猛地一弹，又被人按了回去……`);
      // CFLAG:217  = 3（变量语义：CFLAG 族，217）
      f48_set(3);
    } else if (f48() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「呜……别用脚碰${sc()}…」`);
      await era.printAndWait(
        `${target_name}扭着身子想躲开，鞋底一压下来就整张脸都白了……`,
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
          await era.printAndWait(`「……插进来吧……${sc()}的菊花……等着呢……${heart(1)}」`);
          await era.printAndWait(
            `${target_name}自己把腰抬起来，异物一进去，喉咙里就滚出一声黏的……`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「主人……那种东西……要放进${sc()}里面吗……」`);
          await era.printAndWait(
            `${target_name}缩了一下，还是把腰沉下去，手指抓着床沿不敢松开……`,
          );
        } else {
          await era.printAndWait(`「呜……住手……那种东西……不许插进来……！」`);
          await era.printAndWait(
            `${target_name}拼命夹紧，被掰开的时候，眼泪先掉了下来……`,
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
        await era.printAndWait(`「……电流……再强一点……${sc()}里面……麻了……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}的腰不受控地抖，声音都变了调，却还在讨更多……`,
        );
        // CFLAG:218  = 6（变量语义：CFLAG 族，218）
        f49_set(6);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (f49() <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人……里面……在跳……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}把脸埋进臂弯，腰却朝着你的方向抬了一点……`,
        );
        // CFLAG:218  = 5（变量语义：CFLAG 族，218）
        f49_set(5);
      } else if (mark2 === 3 && (f49() <= 3 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(`「……嗯……随你通电……${sc()}忍着就是了……」`);
        await era.printAndWait(
          `${target_name}把牙关咬得死紧，指尖把布料攥出了褶……`,
        );
        // CFLAG:218  = 4（变量语义：CFLAG 族，218）
        f49_set(4);
      } else if (mark2 === 2 && (f49() <= 2 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(`「呜……有东西在里面……动……」`);
        await era.printAndWait(
          `${target_name}的腰自己缩了一下，被按住以后又慢慢松开……`,
        );
        // CFLAG:218  = 3（变量语义：CFLAG 族，218）
        f49_set(3);
      } else if (f49() <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「呜……拿出去……！」`);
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
      await era.printAndWait(`「……拔出来做什么……${sc()}还没……${heart(1)}」`);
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
      await era.printAndWait(`${target_name}慢慢把身子放平，呼吸还没匀过来……`);
      // CFLAG:218  = 5（变量语义：CFLAG 族，218）
      f49_set(5);
    } else if (mark2 === 3 && (f49() <= 3 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「……拔了……嗯……」`);
      await era.printAndWait(
        `${target_name}缓了一会儿才并上腿，一句话也没多说……`,
      );
      // CFLAG:218  = 4（变量语义：CFLAG 族，218）
      f49_set(4);
    } else if (mark2 === 2 && (f49() <= 2 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「……啊……终于拿出来了……」`);
      await era.printAndWait(
        `${target_name}整个人松下去，腰臀间还一阵阵轻微痉挛着……`,
      );
      // CFLAG:218  = 3（变量语义：CFLAG 族，218）
      f49_set(3);
    } else if (f49() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「呜……总算……结束了……」`);
      await era.printAndWait(
        `${target_name}侧过身子把脸藏起来，半天都没有再动……`,
      );
      // CFLAG:218  = 2（变量语义：CFLAG 族，218）
      f49_set(2);
    }
    return 0;
  }

  // 其余（无分支的 SELECTCOM）静默返回——COM 末尾 RETURN 0
  return 0;
}

// 注册进分发族（TRYCALLFORM KOJO_MESSAGE_COM_0 的等价物；重复注册抛错）
// 注册进分发族（TRYCALLFORM KOJO_MESSAGE_PALAMCNG_0 / _MARKCNG_0 的等价物）
kojo_message_palamcng_family.register(0, kojo_message_palamcng_0);
kojo_message_markcng_family.register(0, kojo_message_markcng_0);
kojo_message_com_family.register(0, kojo_message_com_0);
kojo_append_after_family.register(0, kojo_append_after_0);

module.exports = { kojo_message_com_0, eventtrain_normal_k0 };
