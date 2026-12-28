/**
 * @file 调教文本的公共头与分发族：train_message_b（指令情景描写，前）与
 * train_message_a（参数上升反应，后）（issue #213 立分发表——爱抚 0-9
 * 分支随 #219 归 com-caress.js，其余指令号分支随各自指令工单在
 * com-<族>.js 注册）。
 *
 * B 在前、A 在后；ere 侧同为两次直调：B 由各调教指令模块调
 * （com-<族>.js），A 由来源检查调用（ere/event/source-check.js）。
 *
 * == 分发表（#209 决定 6 / #213 立面） ==
 *
 * 平铺大文件只留公共头做骨架，各族的段跟族工单。ere 侧按族建模块
 * （com-<族>.js）：族工单把该族的 TRAIN_MESSAGE 分支注册进
 * train_message_b_family / train_message_a_family——声明空间 = 121 段
 * 分发空间（指令号经升格可取高级号，高级号的分支同样在这两张
 * 表里）。空间外 → 显式抛错（指令号只会是 121 之一，越界即引擎对接
 * bug，不静默回落）；空间内的缺号 #45 起先落占位行，#402 收尾后全数
 * 有主，#565 起缺号语义归为零输出（无分支的号什么都不打印）。
 * **两张表同住本文件**：A 与 B 是同一套指令号分发的两半，分发骨架、公共头
 * 与公共段都在一处，不另立第二份分发逻辑。
 *
 * **没有**对应分支的指令号（B 55/110/111、A 43-49/110/111）在文件末尾
 * 显式注册空 handler：它们本来就没有台词（零输出），落占位行反而是错的
 * （同款先例：com-caress.js 的 A 4/6/7/8/9、com-toy.js 的 A 15-19）。
 *
 * == 公共段（#402） ==
 *
 * A 的公共段不按指令号分发，而是在分发之前无条件跑：
 * 股间射精（TFLAG:9）→ 触手（TFLAG:15）→ 狗（TFLAG:16）→ 助手（TFLAG:7）
 * → **射精链**（TFLAG:0/1/18 六档 + 放置 PLAY 末支，一条先后链）
 * → 绝顶（TFLAG:29）→ 性交射精（TFLAG:2，含 CFLAG:113 乳内）。**执行顺序
 * 即输出顺序**，一律按上列次序排。
 *
 * 排版近似：era 的 `print` 一次调用即一行、没有续写同一行的等价物，
 * 故本文件把同一显示行的片段先拼成字符串再一次输出；条件链缺分支导致
 * 的断句（如股间射精 0 分支的色名链无 ELSE）落成一行残缺文本——行数
 * 写法差见各段注释。
 *
 * == handler 签名（#219 起，族工单照此写）：async (rand) => 0 ==
 *
 * rand 是随机源（[0, n) 整数，缺省均匀随机，由本文件的两次
 * dispatch 注入——kojo_message_com / get_adv_com 同款先例）。B 分支 3/4
 * 的文案分流经它取随机，测试注入定值序固定分支。
 *
 * 占位面：本文件自身无占位——A/B 两个函数的全部指令号分支与公共段
 * 都已落真身（#402），缺号语义由文件末尾的空 handler 与族注册表共同保证。
 */

const era = require('#/era-electron');
const passout_state = require('#/system/train/passout-state');
const era_flag = require('#/era-utils/era-flag');
const { DispatchFamily } = require('#/system/dispatch/dispatch-family');
const { DECLARED_COM_IDS } = require('#/system/train/com-family');
const { PALAMLV } = require('#/era-utils/palam-level');
const { chara_callname } = require('#/utils/callname-utils');
const {
  clothtype_main2_text,
  clothtype_special_text,
} = require('#/page/page-clothtype');
const { game } = require('#/facade/game');
// 【#802】地文/口上逐行着色（族内的 print 不各自带色，由打印层统一兜底）
const { with_style } = require('#/utils/text-style');
const {
  TFLAG_INCONT_GRADE,
  TFLAG_INCONT_REASON,
  COM_URINE_BONUS,
  eval_incontinence,
} = require('#/system/train/urine-state');

/**
 * train_message_b 的分支族（指令号 → 情景描写）。族工单在 com-<族>.js
 * 注册：`train_message_b_family.register(<n>, async () => { … })`。
 */
const train_message_b_family = new DispatchFamily(
  'TRAIN_MESSAGE_B',
  DECLARED_COM_IDS,
);

/**
 * train_message_a 的分支族（指令号 → 参数上升反应）。
 */
const train_message_a_family = new DispatchFamily(
  'TRAIN_MESSAGE_A',
  DECLARED_COM_IDS,
);

// 分支缺失的哨兵：#45 起缺号走占位行；#402 收尾后空间全数有主，缺号语义
// 归为零输出（#565 删占位回落），哨兵随之退役。

/** 随机源（[0, n) 整数，缺省均匀随机；get_adv_com 同款注入形状，#219 起） */
const rand_source = () => (n) => Math.floor(Math.random() * n);

// —— 公共段的读数缺省处理（未声明下标返回 undefined，#13） ——

const tal = (cid, i) => era.get(`talent:${cid}:${i}`) || 0;
const abl = (cid, i) => era.get(`abl:${cid}:${i}`) || 0;
const palam = (cid, i) => era.get(`palam:${cid}:${i}`) || 0;
const exp = (cid, i) => era.get(`exp:${cid}:${i}`) || 0;
const tq = (cid, i) => era.get(`tequip:${cid}:${i}`) || 0;
const tflag = (i) => era.get(`tflag:${i}`) || 0;

/**
 * 地文与口上共享的轻量情绪守卫（零额外模块依赖，避免环引用）：
 * 未陷落（非爱慕 85 且非淫乱 76）且带有强反抗刻印（mark:3 >= 2）或屈服刻印为 0（mark:2 === 0）时，
 * 判定为「仍在抗拒态」，防止地文提前写出「享受被摆布 / 主动舌吻 / 十分享受扭腰」与口上打架。
 */
function is_resisting(cid = era_flag.target) {
  const id = cid > 0 ? cid : era_flag.target || 0;
  if (id <= 0) return false;
  if (tal(id, 85) || tal(id, 76)) return false;
  const m3 = era.get(`mark:${id}:3`) || 0;
  const m2 = era.get(`mark:${id}:2`) || 0;
  return m3 >= 2 || m2 === 0;
}

/**
 * 肌肤色素质 → 文案里的色名。按 255 → 253 的顺序取首个命中
 * （yml/Talent.yml：255 白皙 / 253 褐色肌肤）。
 * 2026-11-05 本地订正：v0.8.3 已把 244「恶魔肌肤」改名中性化的「魔族肌肤」
 * （Talent.yml:405）并删除它的 `'蓝色'` 分支——244 不再决定肤色，
 * 因此本函数不再读 244；旧注释「244 → 253 → 255 顺序、返回 '蓝色'」已作废。
 * @param {number} cid
 * @returns {string|undefined} '白皙' / '褐色'；两者皆无时 undefined
 */
function skin_color(cid) {
  if (tal(cid, 255)) {
    return '白皙';
  }
  if (tal(cid, 253)) {
    return '褐色';
  }
  return undefined;
}

/**
 * 公共段「股间性交射精」。外三层按 TFLAG:9 分支（0 = 对象
 * 射精、1 = 主人射精、2 = 主人大量射精），分支内按指令号分派（122 阴茎
 * 互捅 / 33 股间性交 / 62 双人股间），色名取对象的肌肤素质。
 *
 * 两处写法有意保留、不补字：
 *   - **0 分支的 62 支没有自己的开头**（33/62 同走一支，但前缀只补在
 *     33 上），拼出来是「〈对象〉射精出的白皙肌肤弄脏了…」；
 *   - **0 分支的色名链没有 ELSE**，无肌肤素质时整行断在
 *     「〈对象〉射精出的精液、把〈主人〉的」——1 分支与 2 分支的色名链
 *     在无素质时仍出「…的肌肤弄脏了…」，两分支写法不同，照原样保留。
 */
/**
 * 根据调教者的五档特征状态（talent:player:318）返回射精时的阴茎修饰词。
 * 0 普通返回 '阴茎'（保持旧单测基线逐字一致），1..4 返回对应五档名。
 */
function player_ejac_organ_label(heavy = false) {
  const player = era_flag.player;
  const shape = era.get(`talent:${player}:318`) || 0;
  if (shape === 1) return heavy ? '怒张着、手臂般粗的巨根' : '粗硕的巨根';
  if (shape === 2) return heavy ? '急促痉挛着的小巧阴茎' : '小巧的阴茎';
  if (shape === 3) return heavy ? '冠首完全翻出、剧烈脉动的包茎阴茎' : '翻出冠首的包茎阴茎';
  if (shape === 4) return heavy ? '猛烈搏动、规格外的马阴茎' : '魔物级的马阴茎';
  return '阴茎';
}

function emit_intercrural_ejaculation() {
  const target = era_flag.target;
  const player = era_flag.player;
  const selectcom = era_flag.selectcom;
  const tflag9 = tflag(9);
  const tflag10 = tflag(10);
  const target_name = chara_callname(target);

  if (tflag9 === 0) {
    // 对象射精：只在 122/33/62 三支上有输出，且需 TFLAG:10 ≥ 1
    if (tflag10 < 1) {
      return;
    }
    const head = `${target_name}射精出的${tflag10 >= 2 ? '大量' : ''}`;
    if (selectcom === 122) {
      era.print(
        `${head}精液、将${chara_callname(player)}的阴茎用精液一吐为快了……`,
      );
      return;
    }
    if (selectcom === 33 || selectcom === 62) {
      // 33 支补「精液、把〈主人〉的」；62 支没有这句
      const line =
        selectcom === 33 ? `${head}精液、把${chara_callname(player)}的` : head;
      const color = skin_color(target);
      if (color === undefined) {
        era.print(line); // 断句残留：色名链无 ELSE
      } else {
        era.print(`${line}${color}肌肤弄脏了……`);
      }
      if (selectcom === 62) {
        era.print('射出的精液、把两人的身体都弄脏了……');
      }
    }
    return;
  }

  if (tflag9 !== 1 && tflag9 !== 2) {
    return;
  }
  const heavy = tflag9 === 2; // 2 分支 = 大量射精，文案逐字不同

  if (selectcom === 122) {
    // 1/2 分支：主人与对象同为扶她且对象也射了 → 同时射精
    const both = tflag10 >= 1 && (tal(player, 122) || tal(player, 121));
    if (both) {
      era.print(
        heavy
          ? '两人同时射精、对彼此的阴茎用大量的精液一吐为快……'
          : '两人同时射精、对彼此的阴茎用精液一吐为快了……',
      );
    } else {
      era.print(
        heavy
          ? `${chara_callname(player)}射出大量的精液、把${target_name}的阴茎搞得黏黏糊糊……`
          : `射出的精液、把${target_name}的阴茎弄脏了……`,
      );
    }
    return;
  }

  // 1/2 分支股间性交：33 与 62 各一句，互不排斥
  if (selectcom === 33) {
    const color = skin_color(target) ?? ''; // 色名链无 ELSE，缺色即空串
    era.print(
      heavy
        ? `${target_name}的${color}肌肤被射出的大量精液沾满了……`
        : `射出的精液、把${target_name}的${color}肌肤弄脏了……`,
    );
  }
  if (selectcom === 62) {
    era.print(
      heavy
        ? '两人的身体被射出的大量精液沾满了……'
        : '射出的精液、把两人的身体都弄脏了……',
    );
  }
}

/**
 * 公共段「狗射精」：TFLAG:16 > 0 时按指令号报灌精部位。
 * 四支互斥（21/34 私处、27 直肠、31 嘴、30 手——手上的收尾句与其余三支
 * 不同），其余指令整段静默。本段只读 TFLAG:16；写入在指令与处刑流程
 * （本段之外）。
 */
function emit_dog_ejaculation() {
  if (tflag(16) <= 0) {
    return;
  }
  const target_name = chara_callname(era_flag.target);
  const selectcom = era_flag.selectcom;
  if (selectcom === 21 || selectcom === 34) {
    era.print(`${target_name}的私处里、被狗灌入了那又臭又热的精液……`);
  } else if (selectcom === 27) {
    era.print(`${target_name}的直肠里、被狗灌入了那又臭又热的精液……`);
  } else if (selectcom === 31) {
    era.print(`${target_name}的嘴里、被狗灌入了那又臭又热的精液……`);
  } else if (selectcom === 30) {
    era.print(`${target_name}的手上、沾满了狗那又臭又热的精液……`);
  }
}

/**
 * 公共段「当着对象的面侵犯助手」：TFLAG:7 > 0 时落句。
 * 三句都是独立条件（1 支与 2 支互斥，羡慕句与前两句并存）。
 *
 * 羡慕句的检查是 (ABL:11 > 3 || ABL:32 > 2) && TFLAG:899 <= 1——两项
 * 素质任一满足且未失神才落句（同款条件见 com-sm.js 的 A 40-42 三指令
 * 共吃失神检查）。
 */
function emit_assistant_ejaculation() {
  const flag = tflag(7);
  if (flag <= 0) {
    return;
  }
  const target_name = chara_callname(era_flag.target);
  const assi_name = chara_callname(era_flag.assi);
  if (flag === 1) {
    era.print(`当着${target_name}的面、在${assi_name}的体内深处射出了精液……`);
  }
  if (flag === 2) {
    era.print(
      `当着${target_name}的面、在${assi_name}的体内深处射满了精液、溢出来了……`,
    );
  }
  if (
    (abl(era_flag.target, 11) > 3 || abl(era_flag.target, 32) > 2) &&
    passout_state.get() <= 1
  ) {
    era.print(`${target_name}用羡慕的眼光凝视着${assi_name}被内射的样子……`);
  }
}

/**
 * 公共段「口で射精／口で大量射精」：TFLAG:0 == 1（普通）与 == 2（大量）
 * 共用同一张指令号分派——31/125 口交、32 乳交、68 双人口交、69 六九式、
 * 80/124 强制口交、123 乳夹口交、126 手搓口交、127 真空口交。
 * 两分支台词各一套、无归约规律，逐句各写；支内检查 = ABL:32 ≥ 3（精液
 * 中毒）、ABL:16 ≥ 3（侍奉精神）、TFLAG:899 ≥ 2（口中失神）、
 * TALENT:110/114（豪乳）、TALENT:109（贫乳）、TALENT:PLAYER:121/122（主人
 * 是否扶她）。乳交支的肌肤色链**无 ELSE**：缺色时连「的」都不落。
 *
 * @param {boolean} heavy true = TFLAG:0 == 2（大量射精分支）
 */
function emit_mouth_ejaculation(heavy) {
  const target = era_flag.target;
  const selectcom = era_flag.selectcom;
  const name = chara_callname(target);
  const player_name = chara_callname(era_flag.player);
  const assi_name = chara_callname(era_flag.assi);
  const addicted = abl(target, 32) >= 3; // 精液中毒
  const devoted = abl(target, 16) >= 3; // 侍奉精神

  if (selectcom === 31 || selectcom === 125) {
    if (addicted) {
      era.print(
        heavy
          ? `${name}带着恍惚的表情、把口中的精液喝光了……`
          : `${name}带着恍惚的表情、把注入口中的精液喝光了……`,
      );
    } else if (devoted) {
      era.print(
        heavy
          ? `没喝完的精液、从${name}的嘴里溢出来了……`
          : `${name}喉咙发出模糊不清的声音，把注入口中的精液喝光了……`,
      );
    } else {
      era.print(
        heavy
          ? `满满的精液、把${name}的喉咙叩开了……`
          : `精液注入到${name}的嘴里了……`,
      );
    }
    return;
  }

  if (selectcom === 32) {
    const skin = skin_color(target);
    const tint = skin === undefined ? '' : `${skin}的`; // 色名链无 ELSE
    if (heavy) {
      era.print(`大量的精液飞散而出、${name}${tint}胸部和脸之间、全被射满了……`);
    } else if (tal(target, 110) || tal(target, 114)) {
      era.print(`${name}${tint}圆润挺拔的诱惑豪乳之间、积存着精液……`);
    } else {
      era.print(`${name}${tint}胸口到脸之间、精液四处飞散着……`);
    }
    return;
  }

  if (selectcom === 68) {
    era.print(
      heavy
        ? `大量的精液倾泻在${name}和${assi_name}的脸上……`
        : `${name}和${assi_name}用嘴接住精液……`,
    );
    return;
  }

  if (selectcom === 69) {
    era.print(
      heavy
        ? `${name}因阴部的刺激全身颤抖着，然后把精液喝下去了……`
        : `${name}身体颤抖着，承受来自阴部的刺激、同时把精液咽下……`,
    );
    return;
  }

  if (selectcom === 80 || selectcom === 124) {
    // ：失神 ≥ 2 只吃「抓头深喉」句，与中毒/侍奉两类分开
    if (passout_state.get() >= 2) {
      era.print(
        heavy
          ? `紧紧抓住${name}的头、在她喉咙深处放开精关……`
          : `紧紧抓住${name}的头、在她喉咙深处射出……`,
      );
    } else if (addicted) {
      era.print(
        heavy
          ? `${name}带着恍惚的表情、把直接灌入喉咙的精液喝光了……`
          : `${name}带着恍惚的表情、把强行灌入喉咙的精液喝光了……`,
      );
    } else if (devoted) {
      era.print(
        heavy
          ? `${name}被呛到、一边忍住不把喉咙里的精液咳出来、一边把它喝光了……`
          : `${name}喝掉了直接叩开喉咙强行灌进来的精液……`,
      );
    } else {
      era.print(
        heavy
          ? `在${name}喉咙深处射出的精液、从口中溢出来了……`
          : `紧紧抓住${name}的头、在她喉咙深处射出……`,
      );
    }
    return;
  }

  if (selectcom === 123) {
    if (tal(target, 109)) {
      era.print(
        heavy
          ? `${player_name}的${player_ejac_organ_label(true)}、一边享受胸部的按摩、一边在${name}的嘴里倾泻了大量精液……`
          : `${player_name}的${player_ejac_organ_label(false)}、一边享受胸部的按摩、一边在${name}的嘴里倾泻精液……`,
      );
    } else {
      era.print(
        heavy
          ? `${player_name}的阴茎、一边被胸部紧紧夹住、一边在${name}的嘴里倾泻了大量精液……`
          : `${player_name}的阴茎、一边被胸部紧紧夹住、一边在${name}的嘴里倾泻精液……`,
      );
    }
    if (heavy) {
      era.print('从嘴里溢出来的精液，把阴茎和胸部都染成白色了……');
    }
    return;
  }

  if (selectcom === 126) {
    if (devoted) {
      era.print(
        heavy
          ? `没喝完的精液、从${name}的嘴里溢出了……`
          : `${name}喉咙发出模糊不清的声音，把注入口中的精液喝光了……`,
      );
    } else {
      era.print(
        heavy
          ? `满满的精液、把${name}的喉咙叩开了……`
          : `精液注入到${name}的口中了……`,
      );
    }
    // 两句条件相互独立：主人是男人（122）与主人是扶她（121）各一句，可同落
    if (addicted && tal(era_flag.player, 122)) {
      era.print(
        heavy
          ? `满溢的精液、将${name}的嘴边搞得一塌糊涂。揉着阴囊、撸着棒身、嘴唇轻轻地含着龟头，在马眼处吸吮着精液。`
          : `${name}揉着阴囊、撸着棒身、嘴唇轻轻地含着龟头，在马眼处吸吮着精液。`,
      );
    }
    if (addicted && tal(era_flag.player, 121)) {
      era.print(
        heavy
          ? `满溢的精液、将${name}的嘴边搞得一塌糊涂。撸着棒身、嘴唇轻轻地含着龟头，在马眼处吸吮着精液。`
          : `${name}撸着棒身、嘴唇轻轻地含着龟头，在马眼处吸吮着精液。`,
      );
    }
    return;
  }

  if (selectcom === 127) {
    if (devoted) {
      era.print(
        heavy
          ? `${name}淫秽地吸啜着阴茎、在她嘴里、大量的精液喷涌而出……`
          : `${name}淫秽地吸啜着阴茎、在她口中开射出……`,
      );
    } else {
      era.print(
        heavy
          ? `${name}吸啜着阴茎、在她嘴里、大量的精液喷涌而出……`
          : `${name}吸啜着阴茎、在她口中开放了精关……`,
      );
    }
    if (addicted) {
      era.print(
        heavy
          ? `精液从嘴里溢出、${name}带着恍惚的表情、把阴茎上的精液吸吮干净……`
          : `${name}带着恍惚的表情、把阴茎上的精液吸吮干净了。`,
      );
    }
  }
}

/**
 * 公共段「手で射精／手で大量射精」：TFLAG:1 == 1/2 两分支，
 * 前缀两句是独立条件（EXP:20 == 0 初次精液经验 / ABL:32 > 2 精液中毒），
 * 各带 `TFLAG:899 <= 1` 的检查——失神中前缀不落、收尾句照落。
 *
 * @param {boolean} heavy true = TFLAG:1 == 2（大量射精分支）
 */
function emit_hand_ejaculation(heavy) {
  const target = era_flag.target;
  const name = chara_callname(target);
  let line = '';
  if (exp(target, 20) === 0 && passout_state.get() <= 1) {
    line += '带着惊讶的神情、';
  }
  if (abl(target, 32) > 2 && passout_state.get() <= 1) {
    line += '带着恍惚的表情、';
  }
  line += heavy
    ? `${name}的脸上、手上、沾满了大量的精液……`
    : `精液射到${name}的身上了……`;
  era.print(line);
}

/**
 * 公共段「足で射精／足で大量射精」：TFLAG:18 == 1/2 两分支，
 * 「带着轻蔑的眼神、」的检查 `(TALENT:83 || ABL:20 > 2) && TALENT:85 == 0`
 * ——施虐狂或抖 S 强、且不爱慕。本段只读 TFLAG:18（写入在本段之外）。
 *
 * @param {boolean} heavy true = TFLAG:18 == 2（大量射精分支）
 */
function emit_foot_ejaculation(heavy) {
  const target = era_flag.target;
  const name = chara_callname(target);
  let line = name;
  if ((tal(target, 83) || abl(target, 20) > 2) && tal(target, 85) === 0) {
    line += '带着轻蔑的眼神、';
  }
  line += heavy
    ? '看着你将大量热乎乎的精液射到她的脚上了……'
    : '看着你将热乎乎的精液射到她的脚上了……';
  era.print(line);
}

/**
 * 放置 PLAY（射精链的末支）：PALAM:5 ≥ PALAMLV:3 才开口，
 * 三个条件各追加半句后收尾。
 *
 * **本支的实现位置是 #402 挪的**：它在射精链里位于绝顶段之前；#402 之前
 * 落在 com-special.js 的 A 分发族里——族分发在绝顶段之后执行，同回合既落
 * 「放置 PLAY」又落绝顶段时两处行序会颠倒（实机可见）。com-special.js 的
 * A55 注册随之改为显式无操作，注册保留（占位行语义）。
 */
function emit_idle_play() {
  const target = era_flag.target;
  if (palam(target, 5) < PALAMLV[3]) {
    return;
  }
  const name = chara_callname(target);
  let line = `${name}急促的呼吸着`;
  if (palam(target, 5) >= PALAMLV[5]) {
    line += '、用炽热地目光看向你';
  }
  if (palam(target, 5) >= PALAMLV[3] && tq(target, 21)) {
    line += '、身体不断地颤抖着';
  }
  if (palam(target, 5) >= PALAMLV[4]) {
    line += '、紧蹙摩擦的双腿已经捂不住流淌出的粘液了';
  }
  era.print(`${line}……`);
}

/**
 * 公共段「射精链」：一条先后链按 TFLAG:0 → TFLAG:1 → TFLAG:18 的顺序吃
 * 六种射精旗标（口／手／足各普通与大量两档），末尾一支是指令号 55 的
 * 放置 PLAY。**链语义 = 先命中先落、其余整支跳过**，所以不能拆成互不相干
 * 的段（同回合同时置「口射精」与「手射精」时只有前者说话；再如口分支对
 * 当前指令没有台词时，手分支一样不出声——链已被口分支吃掉）。
 */
function emit_ejaculation_chain() {
  if (tflag(0) === 1 || tflag(0) === 2) {
    emit_mouth_ejaculation(tflag(0) === 2);
    return;
  }
  if (tflag(1) === 1 || tflag(1) === 2) {
    emit_hand_ejaculation(tflag(1) === 2);
    return;
  }
  if (tflag(18) === 1 || tflag(18) === 2) {
    emit_foot_ejaculation(tflag(18) === 2);
    return;
  }
  if (era_flag.selectcom === 55 && passout_state.get() <= 1) {
    emit_idle_play();
  }
}

/**
 * 公共段「性交射精」：一条先后链——
 *   1. `CFLAG:113 == 1 && TFLAG:2 == 1 && selectcom == 90` → 乳内射精（普通）；
 *   2. `TFLAG:2 == 1` → 普通档的抽出／插着两分支；
 *   3. `CFLAG:113 == 1 && TFLAG:2 == 2` → 乳内射精（大量，**无指令检查**）；
 *   4. `TFLAG:2 == 2` → 大量档的两分支；
 *   5. `TFLAG:2` 非 1/2 → 绝顶余韵（TFLAG:29 五档）。
 *
 * 两分支的分界是 `PALAM:5 < PALAMLV:4 || TFLAG:31`：命中 = **抽出**分支
 * （讲拔出之后的场面，并写回 `TFLAG:31 = 0` / `TFLAG:60 = 0`），否则 =
 * **插着**分支（讲还插在里面时对象的反应，只读不写）。
 *
 * 写法有意保留：插着分支普通档把 `selectcom == 27` 写了两遍（于逻辑
 * 无影响）；抽出分支的 34（骑乘位）前缀是「阴茎拔出后、」而 20/22 是
 * 「阴茎拔出后、阴部处、」，两支不同样，照原样保留。
 */
function emit_sex_ejaculation() {
  const target = era_flag.target;
  const player = era_flag.player;
  const selectcom = era_flag.selectcom;
  const name = chara_callname(target);
  const player_name = chara_callname(player);
  const level = tflag(2);
  const milk_inside = (era.get(`cflag:${target}:113`) || 0) === 1; // CFLAG:113 乳内

  if (level === 1 && milk_inside && (selectcom === 90 || selectcom === 138)) {
    era.print(
      `${player_name}的肉棒在${name}的乳房里激烈地颤抖着，在乳头肉穴的深处释放了精液……`,
    );
    return;
  }
  if (level === 2 && milk_inside) {
    era.print(
      `${player_name}的肉棒在乳房里射入了大量的精液，从乳头仅存的缝隙间，精液和母乳一齐喷了出来……`,
    );
    return;
  }
  if (level !== 1 && level !== 2) {
    emit_sex_orgasm_afterglow();
    return;
  }

  const heavy = level === 2;
  const blood = tflag(31); // 本次调教处女丧失（落红）

  if (palam(target, 5) < PALAMLV[4] || blood) {
    // —— 抽出分支 ——
    const with_blood = (text) =>
      blood ? `${text}渗出了处女的落红、混合着` : text;
    if (selectcom === 20 || selectcom === 22) {
      era.print(
        heavy
          ? `阴茎拔出后、阴部处、${blood ? '处女的落红混合着' : ''}大量的精液渗出来了……`
          : `${with_blood('阴茎拔出后、阴部处')}精液渗出来了……`,
      );
    } else if (selectcom === 21 || selectcom === 23) {
      era.print(
        heavy
          ? `阴茎拔出后、阴部处、${blood ? '处女的落红混合着' : ''}大量的精液滴出来了……`
          : `${with_blood('阴茎拔出后、阴部处')}精液滴出来了……`,
      );
    } else if (
      selectcom === 26 ||
      selectcom === 27 ||
      selectcom === 28 ||
      selectcom === 29 ||
      selectcom === 36
    ) {
      era.print(
        heavy
          ? '从肛门里漏出大量的精液沿着股沟向下流……'
          : '从肛门里漏出来的精液沿着股沟向下流……',
      );
    } else if (selectcom === 25) {
      era.print(
        heavy
          ? `${player_name}射出的精液、把两人的身体都弄得粘稠不堪……`
          : `${player_name}射出的精液、把两人的身体都弄脏了……`,
      );
    } else if (selectcom === 34) {
      era.print(
        heavy
          ? `阴茎拔出后、${blood ? '处女的落红混合着' : ''}大量的精液渗出来了……`
          : `${with_blood('阴茎拔出后、阴部处')}精液渗出来了……`,
      );
    } else if (selectcom === 24) {
      era.print(
        heavy
          ? `阴茎拔出后、${blood ? '渗出了处女的落红、混合着' : ''}大量的精液渗出来了……`
          : `${player_name}射出的精液、把两人的身体都弄脏了……`,
      );
      if (heavy) {
        era.print(`${player_name}射出的精液、把两人的身体都弄得粘稠不堪……`);
      }
    } else if (selectcom === 121 || selectcom === 130 || selectcom === 134) {
      era.print(
        heavy
          ? `直接对${name}的子宫、注入了大量热乎乎的精液……`
          : `直接对${name}的子宫、注入了热乎乎的精液……`,
      );
    } else if (selectcom === 120) {
      era.print(
        heavy
          ? `对准${name}私处内那最敏感的那一点、${player_name}射出了大量的精液……`
          : `对准${name}私处内那最敏感的那一点、${player_name}射出了精液……`,
      );
    }
    // 抽出分支的写回归一（两处跨域写都经 event 域门面：
    // TFLAG:31 = game.event.本次调教处女丧失、TFLAG:60 = game.event.插着不拔，
    // 后者与 train_message_b 的尾部同一变量）
    game.event.本次调教处女丧失 = 0;
    game.event.插着不拔 = 0;
    return;
  }

  // —— 插着分支 ——
  if (selectcom === 27 && tq(target, 55)) {
    era.print(
      heavy
        ? '直肠将溢出的大量精液一饮而尽，妖媚而淫荡地蠕动着，把插入的阴茎紧紧夹住了……'
        : '精液溢出的直肠、细微地颤抖着，把插入的阴茎紧紧夹住了……',
    );
  } else if (
    selectcom === 26 ||
    selectcom === 27 ||
    selectcom === 28 ||
    selectcom === 29 ||
    selectcom === 36
  ) {
    era.print(
      heavy
        ? `直肠将溢出的大量精液一饮而尽，妖媚而淫荡地蠕动着，把${player_name}的阴茎紧紧夹住了……`
        : `精液溢出的直肠、细微地颤抖着，把${player_name}的阴茎紧紧夹住了……`,
    );
  } else if (selectcom === 25) {
    era.print(
      heavy
        ? `直肠将溢出的大量精液一饮而尽，妖媚而淫荡地蠕动着，把${name}的阴茎紧紧夹住了……`
        : `精液溢出的直肠、细微地颤抖着，把${name}的阴茎紧紧夹住了……`,
    );
  } else if (selectcom === 121 || selectcom === 130 || selectcom === 134) {
    era.print(
      heavy
        ? `直接对${name}快乐到生疼的子宫、注入了大量热乎乎的精液……`
        : `直接对${name}的子宫、注入了热乎乎的精液……`,
    );
  } else if (selectcom === 120) {
    era.print(
      heavy
        ? `对准${name}私处内那最敏感的那一点、${player_name}射出了大量的精液……`
        : `对准${name}私处内那最敏感的那一点、${player_name}射出了精液……`,
    );
  } else if (selectcom === 24) {
    era.print(
      heavy
        ? `${player_name}的子宫贪婪地吸啜着灌满膣内的大量精液，私处妖媚而淫荡地蠕动着，把${name}的阴茎紧紧夹住了……`
        : `${player_name}被精液灌满的私处、轻轻蠕动着，把${name}的阴茎紧紧缠住了……`,
    );
  } else {
    era.print(
      heavy
        ? `${name}的子宫贪婪地吸啜着灌满膣内的大量精液，私处妖媚而淫荡地蠕动着，把${player_name}的${player_ejac_organ_label(true)}紧紧夹住了……`
        : `${name}被精液灌满的私处、轻轻蠕动着，把${player_name}的${player_ejac_organ_label(false)}紧紧缠住了……`,
    );
  }
}

/**
 * 性交射精链的其余分支：绝顶余韵。`TFLAG:899 <= 1` 才开口，
 * 内层五档先看「私处滴液」的两支（要求 TFLAG:19 且（蠕虫或插着）且**未
 * 穿衣**——CFLAG:40 的 16（服）与 1（内裤）位都为 0），再看 TFLAG:29 的
 * 9/5/3 三档；同一 TFLAG:29 值下「滴液」支优先，穿衣时回落到普通句。
 */
function emit_sex_orgasm_afterglow() {
  if (passout_state.get() > 1) {
    return;
  }
  const target = era_flag.target;
  const orgasms = tflag(29);
  const cflag40 = era.get(`cflag:${target}:40`) || 0;
  const uncovered = (cflag40 & 16) === 0 && (cflag40 & 1) === 0;
  const dripping = tflag(19) && (tq(target, 11) || tflag(60)) && uncovered;
  const name = chara_callname(target);
  if (orgasms >= 9 && dripping) {
    era.print(`${name}的私处滴出了粘稠的液体，阴户一开一合不停持续着……`);
  } else if (orgasms >= 5 && dripping) {
    era.print(`${name}的私处滴出了粘稠的液体、剧烈地不停喘息着……`);
  } else if (orgasms >= 9) {
    era.print(`${name}断断续续地不停高潮、身体不断抽搐、反复扭动着……`);
  } else if (orgasms >= 5) {
    era.print(`${name}断断续续地不停高潮、四肢无力、筋疲力尽了……`);
  } else if (orgasms >= 3) {
    era.print(`${name}气息慌乱、沉浸在绝顶高潮的余韵之中……`);
  }
}

/**
 * 公共段「失禁与放尿」：一条先后链。
 *   1. 失神中的两档（TFLAG:899 ≥ 2 × TFLAG:29 ≥ 3 / ≥ 1 × 有用尿具）；
 *   2. 四组衣着状态各两支（放尿 / 失禁）——尿布（CFLAG:42 == 69，且需
 *      CFLAG:40 & 64 的着ぐるみ位）、着ぐるみ（42 == 11，同需 64 位）、
 *      服（& 16，句里嵌 clothtype_main2_text）、内裤（& 1）；
 *   3. 裸身十档：TFLAG:29 ≥ 7/5/3/1 × 尿具三态（两个都有 / 只利尿剂 /
 *      只漏尿癖）。
 *
 * 尿具 = TEQUIP:22（利尿剂）或 TALENT:57（漏尿癖）。**「放尿」支与「失禁」支
 * 的尿具条件不同**（放尿 = 「29 ≥ 5 且有利尿剂」或「29 ≥ 3 且利尿剂＋漏尿
 * 癖」；失禁 = 「29 ≥ 3 且漏尿癖」或「29 ≥ 1 且利尿剂」），四组衣着共用同一
 * 对条件，照原样保留。着ぐるみ两处嵌 clothtype_special_text、服支嵌
 * clothtype_main2_text——取该模块的返回串再拼接（返回值约定见
 * page-clothtype.js 头注）。
 */
function emit_incontinence() {
  const target = era_flag.target;
  const name = chara_callname(target);
  const incontinent = tal(target, 57); // 漏尿癖
  const urine = era.get(`base:${target}:11`) || 0;
  const cflag40 = era.get(`cflag:${target}:40`) || 0;
  const cflag42 = era.get(`cflag:${target}:42`) || 0;

  let grade = tflag(TFLAG_INCONT_GRADE);
  let reason = tflag(TFLAG_INCONT_REASON);
  if (grade <= 0 && reason <= 0) {
    const ev = eval_incontinence(target);
    grade = ev.grade;
    reason = ev.reason;
  }

  if (grade <= 0) {
    if (
      passout_state.get() < 2 &&
      era_flag.selectcom !== 85 &&
      !tq(target, 146) &&
      urine >= 7500 &&
      ((COM_URINE_BONUS[era_flag.selectcom] || 0) >= 250 || incontinent)
    ) {
      era.print(
        urine >= 9000
          ? `小腹已被急迫的尿意撑得微微发硬，${name}死死夹紧发抖的膝盖，连换一口气都透着快要关不住的惶恐……`
          : `急涌上来的尿意顶得小腹阵阵发酸，${name}腿根绷得发紧，努力压住随时可能松开的颤意……`,
      );
    }
    return;
  }

  if (passout_state.get() >= 2) {
    era.print(
      grade >= 3
        ? `失去意识的${name}双腿无力敞开，滚烫的尿液毫无遮拦地倾泻而出，迅速浸湿了身下一大片……`
        : `失神瘫软的${name}腿心一松，一缕温热清亮的尿液顺着腿缝悄无声息地渗了出来……`,
    );
    return;
  }

  // 衣着四组（burst = 2档及以上失禁倾泻 / leak = 1档微量渗漏）
  const burst = grade >= 2;
  const leak = grade === 1;
  const doll_bit = (cflag40 & 64) !== 0; // 着ぐるみ位

  if (cflag42 === 69 && doll_bit && burst) {
    era.print(`滚烫的尿液毫无节制地灌满尿布，${name}股间迅速鼓胀沉重，清晰温热的尿气散了开来……`);
    return;
  }
  if (cflag42 === 69 && doll_bit && leak) {
    era.print(`${name}的尿布里渗进一股滚烫湿意，很快腾起细微热气，飘来清晰的尿味……`);
    return;
  }
  if (cflag42 === 11 && doll_bit && burst) {
    era.print(
      `${name}身上穿着的${clothtype_special_text(target)}猛地一僵，紧接着温热的尿臭味从缝隙里清晰散出，看来已在里面彻底失禁……`,
    );
    return;
  }
  if (cflag42 === 11 && doll_bit && leak) {
    era.print(
      `刚才还在发抖的${clothtype_special_text(target)}骤然僵住，股间缓缓洇出一团温热湿气，里面已悄然尿湿……`,
    );
    return;
  }
  if (cflag40 & 16 && burst) {
    era.print(
      `再也撑不住骤然涌来的冲击，${name}腿心一松，滚烫的尿液直接冲透${clothtype_main2_text(target)}淅淅沥沥地淌了下来……`,
    );
    return;
  }
  if (cflag40 & 16 && leak) {
    era.print(
      `${clothtype_main2_text(target)}的股间迅速洇开一片深色水迹，温热的尿气顺着布料微微散开……`,
    );
    return;
  }
  if (cflag40 & 1 && burst) {
    era.print(`${name}彻底绷不住括约肌，滚烫的水流冲破内裤淅淅沥沥地淌了下来，顺着发抖的大腿内侧流成细股……`);
    return;
  }
  if (cflag40 & 1 && leak) {
    era.print(`${name}紧夹的腿间猛地渗出一股温热，内裤裆部迅速洇开一片深色水渍，腾起细微热气……`);
    return;
  }

  // 裸身（reason === 2 憋胀压迫溢漏 vs reason === 1 绝顶失禁 × 5 档）
  if (reason === 2) {
    era.print(
      grade === 1
        ? `紧绷到极限的小腹终于没能守住，${name}双腿剧烈一颤，几股滚烫的尿液顺着紧夹的腿缝不受控制地挤了出来……`
        : `再也压不住蓄满的尿意，${name}浑身猛地一僵，滚烫清亮的水流冲开合不拢的窄口哗地涌了出来，溅湿了身下床褥……`,
    );
    return;
  }

  if (grade === 1) {
    era.print(`在高潮抽搐的余波里，${name}微颤的尿口没能咬紧，几滴滚烫的尿液混着爱液顺着腿根悄然滑落……`);
  } else if (grade === 2) {
    era.print(`绝顶瞬间浑身泄力，${name}紧夹的腿心骤然一松，一股温热尿液断断续续地淌下来，在身下洇开一小片湿洼……`);
  } else if (grade === 3) {
    era.print(`剧烈痉挛中再也关不住闸门，${name}敞开的腿间猛地飙出一道细亮滚烫的水弧，哗啦啦地洒落在褥面上……`);
  } else if (grade === 4) {
    era.print(`接连不断的高潮彻底冲垮了括约肌，筋疲力尽的${name}像决堤般喷出大片滚烫尿柱，伴着清脆水声湿透了腿根与床单……`);
  } else {
    era.print(`灭顶的绝顶与失禁彻底拧成一团，${name}弓起腰肢剧烈抽搐着，任由滚烫的尿液如喷泉般失控狂涌，在极致的羞耻痉挛里甚至再次攀上快感……`);
  }
}

/**
 * 近亲称谓表（五档 × 主人是否男人：TALENT:PLAYER:122）。
 * 键 = TFLAG:14；值 = [主人是男人时的称谓, 主人不是男人时的称谓]。
 * 没有 5 档（表亲系只列了 6），落空档时前半句整个不落。
 */
const KIN_TITLES = {
  1: ['父亲', '母亲'],
  2: ['儿子', '女儿'],
  3: ['哥哥', '姐姐'],
  4: ['弟弟', '妹妹'],
  6: ['表弟', '表妹'],
};

/**
 * 公共段「处女丧失与口交清洁」：三处独立条件（触手夺处、无射精
 * 夺处、野狗夺处）＋一条近亲链（TFLAG:14 × 主人是否男人）＋口交射精后的
 * 清洁段（TFLAG:8）。五段互不排斥，按上列顺序落。
 *
 * 写法有意保留：近亲链的称谓条件链**没有 ELSE**，TFLAG:14 落空档时前半句
 * 断路、只剩「〈主人〉夺取了她的处女。」；清洁段里 `TFLAG:8 == 3` 的
 * 追加句在「双人口交」与「普通」两分支**之外**，两分支都会追加那句。
 */
function emit_virginity_and_cleanup() {
  const target = era_flag.target;
  const name = chara_callname(target);
  const player_name = chara_callname(era_flag.player);
  const virgin = tflag(3);

  if (tflag(15) === 1 && virgin) {
    era.print(`${name}的阴部上、处女落红和污液沿着丑陋的触手滴下来了……`);
  }
  if (tflag(2) === 0 && tflag(15) === 0 && virgin) {
    era.print(`${name}的阴部上、滴出了处女才有的落红……`);
  }
  if (
    virgin &&
    tflag(14) > 0 &&
    tflag(15) === 0 &&
    tq(target, 89) === 0 &&
    tq(target, 90) === 0 &&
    passout_state.get() <= 1
  ) {
    const titles = KIN_TITLES[tflag(14)] ?? ['', ''];
    const kin = tal(era_flag.player, 122) ? titles[0] : titles[1];
    era.print(`${name}被${kin}${player_name}夺取了她的处女。`);
  }
  if (virgin && tq(target, 89) && passout_state.get() <= 1) {
    era.print(`${name}把处女奉献给野狗了。`);
  }

  // 口交射精后的清洁（TFLAG:8 == 1/2/3）
  const fellatio = tflag(8);
  if (fellatio <= 0 || passout_state.get() !== 0) {
    return;
  }
  if (tflag(0) && tflag(6)) {
    era.print(
      `之后、${name}交替舔着${player_name}和${chara_callname(era_flag.assi)}的阴茎、清洁着上面的污垢……`,
    );
  } else {
    let line = '之后、';
    if (fellatio >= 2) {
      line += `${chara_callname(era_flag.assi)}和`;
    }
    line += `${name}把`;
    if (abl(target, 10) >= 3) {
      line += '剩下的精液都舔干净、';
    }
    line += '阴茎里的污垢也漂亮地清洁了……';
    era.print(line);
  }
  if (fellatio === 3) {
    era.print('两人好像还不满足、意犹未尽地吸啜着彼此口中的积存精液……');
  }
}

/**
 * train_message_b。公共头（省略设定 + 点线）后按指令号分发；
 * 缺失分支零输出（无分支的号什么都不打印），空间外显式抛错（见文件头「分发表」）。
 *
 * @returns {Promise<void>}
 */
async function train_message_b() {
  // 調教テキスト省略設定（FLAG:6 & 1）→ 直接返回
  if ((era.get('flag:6') || 0) & 1) {
    return;
  }
  // 点线分隔 ‥ —— ere 的 drawLine 是实线分隔（'‥' 点线是排版
  // 近似，写法差见 issue #45）
  era.drawLine();

  // #402 收尾后声明空间全数有主（实现或显式无操作），族内缺失不再可能
  // 发生；即使发生，无分支的号也是零输出，这里不落占位行（#565）。
  // 【#802】地文上下文：族内各条 print 由 text-style 逐行判定——不以引号
  //   开头的行染地文蓝，引号开头（台詞/呻吟）染口上橙，两类不再混成一个色
  await with_style('narrative', async () => {
    await train_message_b_family.call(era_flag.selectcom, {
      args: [rand_source()],
    });
    require('#/system/train/continuous-kiss').maybe_print_kiss_narration(
      era_flag.selectcom,
    );
  });
  // TFLAG:31 = 本次调教处女丧失：连续插入分支临时置 2，公共尾部归一回
  // 1；其余遗留值清零。FLAG:6 的早退在函数开头，不能越过它执行本段。
  const virgin_blood = game.event.本次调教处女丧失;
  game.event.本次调教处女丧失 = virgin_blood === 2 ? 1 : 0;
}

/**
 * train_message_a。公共头（省略设定 + 点线）后先跑**公共段**
 * （见文件头），再按指令号分发；空间外显式抛错。
 *
 * @returns {Promise<void>}
 */
async function train_message_a() {
  // 調教テキスト省略設定（FLAG:6 & 1）→ 直接返回
  if ((era.get('flag:6') || 0) & 1) {
    return;
  }
  // 点线分隔 ‥（排版近似说明同 train_message_b）
  era.drawLine();

  // —— 公共段（按文件头所列顺序执行；指令号分发在最后）——
  emit_intercrural_ejaculation(); // 股间性交射精（TFLAG:9 三分支）

  // —— 公共头的 TFLAG:15（怪物/触手射精旗标）段 ——
  // 结构有意保留：先两道独立条件（非死斗场的触手分支），再一条先后链
  // （死斗场灌精两分支，以及非死斗场触手分支的第二份）。
  // 非死斗场因此双重打印——有意为之，不是漏去重。死斗场命中链首后
  // 触手分支不再落（指令号不在内层三支时无输出）。
  const tflag15 = era.get('tflag:15') || 0;
  const tequip55 = era.get(`tequip:${era_flag.target}:55`) || 0;
  const target_name = chara_callname(era_flag.target);
  if (tflag15 === 1 && tequip55 !== 1) {
    era.print(`${target_name}身上的触手、吐出了体液……`);
  }
  if (tflag15 === 2 && tequip55 !== 1) {
    era.print(`${target_name}全身上的触手、一起吐出了大量的体液……`);
  }
  if (tflag15 > 0 && tequip55) {
    const com_site = { 31: '嘴里', 21: '私处里', 27: '直肠里' };
    const site = com_site[era_flag.selectcom];
    if (site !== undefined) {
      era.print(
        tflag15 === 2
          ? `${target_name}的${site}、被怪物大量的粘稠精液灌满了……`
          : `${target_name}的${site}、被灌入了怪物黏黏糊糊的精液……`,
      );
    }
  } else if (tflag15 === 1) {
    era.print(`${target_name}身上的触手、吐出了体液……`);
  } else if (tflag15 === 2) {
    era.print(`${target_name}全身上的触手、一起吐出了大量的体液……`);
  }

  emit_dog_ejaculation(); // 狗灌精（TFLAG:16）
  emit_assistant_ejaculation(); // 当对象的面侵犯助手（TFLAG:7）
  emit_ejaculation_chain(); // 口/手/足射精链 + 放置 PLAY 末支

  // —— 公共绝顶反应 ——
  // 这是所有指令共用的 TFLAG:29 消费点，必须先于指令号分支输出；
  // 同一可见行的各片段在此一次性拼接成一条输出。
  const target = era_flag.target;
  const orgasms = era.get('tflag:29') || 0;
  const faint = passout_state.get() || 0;
  if (orgasms > 0 && faint <= 1) {
    const target_name = chara_callname(target);
    const ejaculates = era.get('tflag:10') || 0;
    const milk = era.get('tflag:11') || 0;
    const intersex =
      (era.get(`talent:${target}:121`) || 0) > 0 ||
      (era.get(`talent:${target}:122`) || 0) > 0;
    let line = target_name;
    if (milk === 1) {
      line += '从胸前滴落母乳';
    } else if (milk === 2) {
      line += '从胸前喷出大量香喷喷的母乳';
    }
    const has_love_fluid = !intersex && orgasms >= 5;
    if (milk > 0 && (has_love_fluid || ejaculates > 0)) {
      line += '、';
    }
    if (!intersex && orgasms >= 5 && orgasms <= 8) {
      line += '阴唇里喷出透明的爱液、';
    } else if (!intersex && orgasms >= 9) {
      line += '阴唇里喷出混合着白浊的爱液、';
    }
    if (ejaculates === 1) {
      const penis = {
        1: '手臂般粗的',
        2: '悲催的短小的',
        3: '包着皮的',
        4: '马一样的',
      }[era.get(`talent:${target}:318`) || 0];
      line += `${penis ?? ''}阴茎喷出了精液。`;
    } else if (ejaculates === 2) {
      const penis =
        {
          1: '怒张着，手臂般粗的',
          2: '颤抖着，可怜的短小的',
          3: '裸露龟头的',
          4: '跳动着，马一样的',
        }[era.get(`talent:${target}:318`) || 0] ?? '跳动着的';
      line += `${penis}阴茎中大量的精液飞散而出。`;
    }
    if (ejaculates === 0 && milk === 0 && (orgasms < 5 || intersex)) {
      line += '背脊夸张地向后仰、';
    }
    line +=
      orgasms < 12
        ? '全身哆嗦着，颤动到了极点。'
        : '露出快乐又淫媚的神色、绝顶高潮了……';
    era.print(line);

    // 射精场合的后半（逆强姦／逆肛交／口交 × 普通与大量）：与上面
    // 的绝顶行同属一个 TFLAG:29 块，先落绝顶行再落这一句。TFLAG:31 的落红
    // 前缀只挂在 24 支上；25 支的两档文案只差「大量」二字。
    const selectcom = era_flag.selectcom;
    if (ejaculates >= 1) {
      const blood = tflag(31);
      if (selectcom === 24) {
        era.print(
          `阴茎拔出后、阴部处${blood ? '渗出了处女的落红、混合着' : ''}${ejaculates === 2 ? '大量的' : ''}精液渗出来了……`,
        );
      } else if (selectcom === 25) {
        era.print(
          ejaculates === 2
            ? '阴茎从肛门里拔出后，大量漏出来的精液沿着股沟向下流……'
            : '阴茎从肛门里拔出后，漏出来的精液沿着股沟向下流……',
        );
      } else if (selectcom === 4) {
        era.print(
          ejaculates === 2
            ? `然后，满溢的精液、灌到了${chara_callname(era_flag.player)}的喉咙里了……`
            : `然后，精液流到了${chara_callname(era_flag.player)}的嘴里了……`,
        );
      }
    }
  }

  emit_sex_ejaculation(); // 性交射精链 + 绝顶余韵
  emit_incontinence(); // 失禁与放尿（TFLAG:899 / TFLAG:29 × 衣着）
  emit_virginity_and_cleanup(); // 处女丧失三处 + 近亲链 + 口交清洁

  // 同 B：#402 收尾后空间全数有主，缺失语义归为零输出（#565）
  // 【#802】A 文同样按「引号行=口上、其余=地文」逐行判色
  await with_style('narrative', () =>
    train_message_a_family.call(era_flag.selectcom, {
      args: [rand_source()],
    }),
  );
}

// —— 无对应分支的指令号：显式空 handler ——
//
// 注册它们的唯一目的是让「无分支 = 零输出」的语义对这些号保持精确
// （缺号回落自 #565 起即零输出，显式注册让「没注册」与「注册为空」可区分：
// 前者是漏接，后者是本来就没有台词）。先例见 com-caress.js 的 A 4/6/7/8/9
// 与 com-toy.js 的 A 15-19。
//   - B：55、110/111；
//   - A：43-49、110/111（同 B）。
//
// 【⚠ 2026-10-18 收空门尾巴 · 回源核定 ⇒ **两处空实现都是「有意留空」，不补旁白**】
// 空门审计把 55 / 110 记成「旁白空实现」。回源核过：**源侧本来就没有这些分支**，
// 补一句通用旁白反而是**加戏**（与 200-207 同款，见 `com-colosseum.js:1068-1071`
// 的「由子指令出词」自述）：
//   · `MW-ORIG/ERB/EVENT_TRAIN_MESSAGE_B.ERB` 的 `SELECTCOM == <n>` 全集实测 =
//     0-54 / 56-66 / 68-72 / 80-85 / 87 / 89 / 100-109 / 120-135 / 150 / 200
//     ⇒ **不含 55、110、111**（54 之后直接跳 56）。B 文本没有它们的分支。
//   · `MW-ORIG/ERB/EVENT_TRAIN_MESSAGE_A.ERB` 的 `SELECTCOM == <n>` 全集实测 =
//     … 42 / **55** / 62 / 68 / 69 / 72 / 80 / 120-127 / 130 / 134 / 150
//     ⇒ **55 在 A 侧有分支**（`MW:359-373` 的「放置PLAY」，按 PALAM:5 分档），
//       本作**已实现**（本文件 `:529` 的 `selectcom === 55 && passout_state.get() <= 1`）——
//       所以 55 **不是「点了没反应」**：A 侧照常出反应，只是 B 侧原文无词。
//     ⇒ **110 / 111 在 A 侧也没有分支**，两条路径都没有 = 原文零输出。
//   · 110（穿脱衣服）的实际反馈走它自己的实现（`com-cloth.js:965` 的 `com110`），
//     与 MW 一致（MW 的 COM110 同样不在任何 TRAIN_MESSAGE 分支里）。
for (const id of [55, 110, 111]) {
  train_message_b_family.register(id, async () => {});
}
for (const id of [43, 44, 45, 46, 47, 48, 49, 110, 111]) {
  train_message_a_family.register(id, async () => {});
}

module.exports = {
  is_resisting,
  train_message_a,
  train_message_a_family,
  train_message_b,
  train_message_b_family,
};
