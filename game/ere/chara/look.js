/**
 * @file 外观描述（issue #389，N5）：设定、清空与信息显示五函数。
 *
 * 调用面：#389 起 look_set 由 ere/chara/chara-make.js 的 cm_look 调用；
 * look_info 的两个调用点在 ere/page/page-chara-info-show.js（#390 起为可
 * 调用的形状，`await look_info(cid)` 走 era.print 逐行输出）；
 * look_info_love 由 look_info 尾段无条件调用。
 *
 * 实现说明（有意偏离既有写法，均注明依据）：
 *   - **目标角色显式传参**（#5 决议第六条）：一律以 cid 形参传递目标
 *     角色，与 chara-make.js 同款。
 *   - **一人称与语尾口上走真身**：self_call 用 ere/kojo/kojo-text.js 的
 *     真身，gobi_koujo 用 ere/kojo/kojo-system.js 的真身（语尾口上族，
 *     未实现的分支打占位行——那是另一张工单的欠账，不在 #389）。
 *   - **恋人名的 14 格填充改读 LOVER_NAMES 表**（与 ere/page/
 *     page-chara-info.js:201 同款做法）：按同一张登记表取裸文本 + 同一
 *     填充宽度。
 *   - **彩色字符保留为彩色片段**（`{content,color}` 数组，page-dungeon-info2.js
 *     先例）——look_info 的两态（`FLAG:5 & 2048` 的「口上视角」与默认的
 *     「方括号视角」）都按此实现。
 *   - **连续输出合流**：引擎每次 era.print 即一行，不换行的连续输出合成
 *     一条字符串后一次输出（page-shop-trap.js 先例）。
 *
 * == 三处恒真/恒假条件 ==
 *
 *   - race_set 的兽/马分支：旧条件 `TALENT:319 == 10 || 12` 里 `|| 12`
 *     恒真，该分支等价于 ELSE；写法上收成裸 else，语义不变（见该处注释）。
 *   - reason_set 的 `q > 103 && ex_t(cid, 2)`：q 只可能是 1-20 或 90-93，
 *     该判定恒假；保留条件原形（改写成常量会让它的变异失去意义）。
 *   - 头发修剪方式的前一支吞掉了后两支（2 齐剪 / 3 层剪不可达）；按
 *     page-chara-info.js 先例**精简为可达形状**，结论写在此。
 */

'use strict';

const era = require('#/era-electron');
const { chara_callname } = require('#/utils/callname-utils');
const { karma } = require('#/chara/chara-stats');
const { family_print_info } = require('#/chara/chara-family');
const { get_look_info, KIND } = require('#/chara/look-info');
const { heart, pick_tier, self_call } = require('#/kojo/kojo-text');
const { chara } = require('#/facade/chara');
const { get_exclusive_profile, is_inner_circle } = require('#/chara/chara-category');

const default_rand = (n) => Math.floor(Math.random() * n);

/** 素质下标（yml/Talent.yml；与 ere/chara/look-info.js 的同名常量各写一份，两边都只服务本文件） */
const T_处女 = 0;
const T_童贞 = 1;
const T_魁梧 = 99;
const T_娇小 = 100;
const T_贫乳 = 109;
const T_巨乳 = 110;
const T_爆乳 = 114;
const T_绝壁 = 116;
const T_超乳 = 119;
const T_扶她 = 121;
const T_男人 = 122;
const T_动物耳朵 = 124;
const T_幼稚 = 132;
const T_早泄 = 133;
const T_未熟 = 135;
const T_牝犬 = 136;
const T_兽类 = 137;
const T_人妻 = 157;
const T_金红桃 = 167;
const T_精英 = 220;
const T_战术 = 240;
const T_恶魔肌肤 = 244;
const T_恶魔翅膀 = 245;
const T_恶魔尾巴 = 246;
const T_恶魔眼睛 = 247;
const T_褐色肌肤 = 253;
const T_白皙 = 255;
const T_俊足 = 258;
const T_史莱姆 = 261;
const T_触手 = 262;
const T_小人体型 = 263;
const T_角 = 264;
const T_私处封印 = 273;
const T_光之能力者 = 278;
const T_暗之能力者 = 279;
const T_头发颜色 = 300;
const T_头发状态 = 301;
const T_头发长度 = 302;
const T_头发修剪方式 = 303;
const T_发型 = 304;
const T_目 = 305;
const T_瞳色 = 306;
const T_唇 = 307;
const T_体型 = 308;
const T_乳头 = 309;
const T_阴毛状态 = 310;
const T_阴毛生长极限 = 311;
const T_魅力点 = 312;
const T_癖 = 313;
const T_种族 = 314;
const T_成为勇者前的生活 = 315;
const T_成为勇者的契机 = 316;
const T_喜欢的东西 = 317;
const T_阴茎的状态 = 318;
const T_种族2 = 319;
const T_家族构成 = 320;

/** 素质下标 → 值（目标角色一律显式传 cid） */
function t(cid, idx) {
  return era.get(`talent:${cid}:${idx}`) || 0;
}

/** 写素质（域内下标；跨域的在调用点走门面） */
function set_t(cid, idx, value) {
  era.set(`talent:${cid}:${idx}`, value);
}

/** EX 素质（`EX_TALENT:2` 后代标记；#138 的 ex_talent 表） */
function ex_t(cid, idx) {
  return era.get(`ex_talent:${cid}:${idx}`) || 0;
}

/**
 * 刺青候选表（10 项）。掷 rand(8) + 10 作下标 → 取前 8 项。
 */
const TATTOO_NAMES = [
  '淫乱',
  '母猪',
  '蛇',
  '蜘蛛女郎',
  '蔷薇',
  '肉便器',
  '便女',
  '阴茎图画',
  '性器标志',
  '骷髅',
];

/**
 * 外观掷表（2026-10-27 合并自云补丁的「外观词条扩容」）：
 * 修剪方式 1..7、发型的短/中/长三档候选、唇 1..8。表里写的是**素质值**，
 * 文案在 look-info.js 的 HAIR_CUT_MAP / HAIR_STYLE_MAP / LIPS_MAP。
 */
const CUT_TABLE = [4, 4, 1, 2, 3, 1, 5, 6, 7, 2];
const STYLE_SHORT = [1, 2, 3, 17, 20];
const STYLE_MID = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 13, 15, 16, 19, 20];
const STYLE_LONG_COUNT = 20;
const LIP_TABLE = [1, 2, 3, 4, 4, 4, 5, 6, 7, 8];

/**
 * look_set：按种族设定掷出全部外貌素质。
 *
 * 设定面（全部写 TALENT:x:300-320 与 ABL/EXP 的少数档）：
 *   头发颜色/状态/长度/修剪/发型、目、瞳色、唇、体型、乳头、阴毛、阴茎、
 *   魅力点、癖、种族、成为勇者前的生活、成为勇者的契机、喜欢的东西、
 *   家族构成。
 *
 * 已设定则保留：头发颜色在 `TALENT:300 > 0` 时整段跳过。
 *
 * @param {number} cid 角色 ID
 * @param {number} arg 种族设定（0 随机、-1 人类、10/11 指定、其余按码）
 * @param {(n: number) => number} [rand] RAND:N 随机源（缺省均匀随机）
 * @returns {number} 恒 1
 */
function look_set(cid, arg, rand = default_rand) {
  const rand_n = rand;

  // —— 头发颜色 ——
  if (t(cid, T_头发颜色) > 0) {
    // 設定済み（不再按 rand 重掷）
  } else {
    rand_n(100); // 先消耗一次 RAND:100、结果弃用：保持后续掷骰的取值序与既定序列对齐
    // 0-4 粉髪 5% / 5-14 紫髪 10% / 15-20 白发 6% / 21-30 青髪 10%
    //        31-40 緑髪 10% / 41-50 栗毛 10% / 51-60 金色 10% / 61-79 黒髪 19%
    //        80-89 赤毛 10% / 90-94 暗金色 5% / 95-99 銀髪 5%
    const q_color = rand_n(100);
    set_t(
      cid,
      T_头发颜色,
      q_color <= 3
        ? 11 // 粉发
        : q_color <= 11
          ? 8 // 紫发
          : q_color <= 16
            ? 9 // 白发
            : q_color <= 24
              ? 6 // 蓝发
              : q_color <= 31
                ? 7 // 绿发
                : q_color <= 40
                  ? 2 // 栗发
                  : q_color <= 50
                    ? 1 // 金发
                    : q_color <= 65
                      ? 3 // 黑发
                      : q_color <= 73
                        ? 4 // 红发
                        : q_color <= 78
                          ? 10 // 暗金发
                          : q_color <= 83
                            ? 5 // 银发
                            : q_color <= 87
                              ? 12 // 亚麻发
                              : q_color <= 91
                                ? 13 // 水蓝发
                                : q_color <= 94
                                  ? 14 // 薰衣草紫发
                                  : q_color <= 97
                                    ? 15 // 酒红发
                                    : 16, // 翡翠绿发
    );
  }

  // —— 头发状态 ——
  const q_state = rand_n(12); // Q = RAND:12
  set_t(
    cid,
    T_头发状态,
    q_state <= 6
      ? 1 // 直毛
      : q_state === 7
        ? 2 // カール
        : q_state === 8
          ? 3 // 内カール
          : q_state === 9
            ? 4 // 外カール
            : q_state === 10
              ? 5 // 癖毛
              : 6, // ウェーブ
  );

  // —— 头发长度：ボーイッシュ（未熟 135）なら常にショート ——
  const q_hair_len = rand_n(6);
  set_t(
    cid,
    T_头发长度,
    q_hair_len <= 1 || t(cid, T_未熟)
      ? 1 // ショート
      : q_hair_len === 4
        ? 101 // セミロング
        : 201, // ロング
  );

  // —— 头发修剪方式（1..7；修齐剪/层剪原先不可达，改查表后 2/3 可达） ——
  const q_cut = rand_n(CUT_TABLE.length);
  set_t(cid, T_头发修剪方式, CUT_TABLE[q_cut] || 1);

  // —— 髪型：长度决定可掷范围（short 只掷短发系、long 全档） ——
  const hair_len = t(cid, T_头发长度);
  let style_val;
  if (hair_len >= 1 && hair_len <= 100) {
    style_val = STYLE_SHORT[rand_n(STYLE_SHORT.length)];
  } else if (hair_len >= 101 && hair_len <= 200) {
    style_val = STYLE_MID[rand_n(STYLE_MID.length)];
  } else {
    style_val = rand_n(STYLE_LONG_COUNT) + 1;
  }
  set_t(cid, T_发型, style_val);

  // —— 目（1..14） ——
  const q_eye = rand_n(130);
  set_t(
    cid,
    T_目,
    q_eye <= 10
      ? 1 // 切れ長 11%
      : q_eye <= 20
        ? 2 // 大きい 10%
        : q_eye <= 25
          ? 3 // 神秘的 5%
          : q_eye <= 35
            ? 4 // 釣り目 5%
            : q_eye <= 40
              ? 5 // 潤み目 5%
              : q_eye <= 45
                ? 8 // たれ目 5%
                : q_eye <= 48
                  ? 7 // 三白眼 3%
                  : q_eye <= 99
                    ? 6 // 標準
                    : 9 + Math.min(5, Math.trunc((q_eye - 100) / 5)), // 9..14 扩展眼型
  );

  // —— 瞳色（2026-10-26 拍板 4A：扩至 14 种，含紫晶/翠绿/琥珀/桃粉/银白/深青/金银异色/红蓝异色） ——
  const q_eye_color = rand_n(100);
  set_t(
    cid,
    T_瞳色,
    q_eye_color <= 22
      ? 1 // 蓝色
      : q_eye_color <= 40
        ? 2 // 棕色
        : q_eye_color <= 56
          ? 6 // 黑色
          : q_eye_color <= 66
            ? 3 // 灰色
            : q_eye_color <= 72
              ? 4 // 金色
              : q_eye_color <= 78
                ? 5 // 红色
                : q_eye_color <= 83
                  ? 7 // 紫晶色
                  : q_eye_color <= 88
                    ? 8 // 翠绿色
                    : q_eye_color <= 92
                      ? 9 // 琥珀色
                      : q_eye_color <= 94
                        ? 10 // 桃粉色
                        : q_eye_color <= 96
                          ? 11 // 银白色
                          : q_eye_color <= 97
                            ? 12 // 深青色
                            : q_eye_color === 98
                              ? 13 // 金银异色
                              : 14, // 红蓝异色
  );

  // —— 唇（1..8） ——
  const q_lip = rand_n(LIP_TABLE.length);
  set_t(cid, T_唇, LIP_TABLE[q_lip] || 4);

  // —— 体型 ——
  const q_body = rand_n(3);
  set_t(
    cid,
    T_体型,
    q_body === 0
      ? 300 // 丰满
      : q_body === 1
        ? 1 // 骨感
        : 150, // 標準
  );

  // —— 乳头 ——
  const q_nipple = rand_n(6);
  set_t(
    cid,
    T_乳头,
    q_nipple === 0
      ? 1 // ピンク
      : q_nipple === 1
        ? 2 // 褐色
        : q_nipple === 2
          ? 4 // 陥没
          : 3, // 標準
  );

  // —— 陰毛 ——
  const q_pubic = rand_n(150);
  set_t(
    cid,
    T_阴毛生长极限,
    q_pubic <= 20
      ? 1 // 無
      : q_pubic <= 45
        ? 20 // 産毛
        : q_pubic <= 70
          ? 50 // 薄い
          : q_pubic <= 100
            ? 100 // 標準
            : q_pubic <= 130
              ? 150 // 濃い
              : 201, // 剛毛
  );
  set_t(cid, T_阴毛状态, t(cid, T_阴毛生长极限));

  // —— ペニス：有無にかかわらず設定は入れておく ——
  const q_penis = rand_n(150);
  const boyish = t(cid, T_未熟);
  set_t(
    cid,
    T_阴茎的状态,
    q_penis <= 50
      ? 0 // 普通
      : q_penis <= 100 || (boyish && q_penis <= 50)
        ? 3 // 包茎
        : q_penis <= 130 || (boyish && q_penis <= 100)
          ? 2 // 短小包茎
          : 1, // 巨根
  );
  // 包茎・短小包茎は早漏を得ることがあるように
  const penis_state = t(cid, T_阴茎的状态);
  if ((penis_state === 2 || penis_state === 3) && rand_n(10) === 0) {
    set_t(cid, T_早泄, 1);
  }

  // —— 魅力点：循环重掷（扩至 50 项 DND/奇幻特征） ——
  let charm;
  for (;;) {
    charm = rand_n(50) + 1;
    // 贫乳は美乳/傲人胸脯になれない
    if (t(cid, T_贫乳) && (charm === 12 || charm === 41)) {
      continue;
    }
    // 尾巴/恶魔角仅限有对应特征或魔族/兽耳
    if ((charm === 30 || charm === 42) && t(cid, T_种族) !== 9 && !t(cid, T_恶魔尾巴) && !t(cid, T_角)) {
      charm = 12;
      if (t(cid, T_贫乳)) charm = 6;
    }
    // 自前のペニス持ちなら追加のふたなり獲得チャンス
    if (charm === 24) {
      if (rand_n(40) === 0 && t(cid, T_男人) === 0) {
        set_t(cid, T_扶她, 1);
      }
      if (t(cid, T_扶她) === 0 && t(cid, T_男人) === 0) {
        continue;
      }
    }
    break;
  }
  set_t(cid, T_魅力点, charm);

  // —— 癖：说话不能时重掷（扩至 56 项 DND 人物微动作） ——
  let habit;
  for (;;) {
    habit = rand_n(56) + 1;
    if (t(cid, T_金红桃) && (habit === 25 || habit === 41 || habit === 48)) {
      continue;
    }
    if (habit === 35 && !t(cid, T_恶魔尾巴) && t(cid, T_种族) !== 9 && t(cid, T_种族) !== 2) {
      habit = 37;
    }
    break;
  }
  set_t(cid, T_癖, habit);

  race_set(cid, arg, rand_n);
  born_set(cid, rand_n);
  reason_set(cid, rand_n);
  love_set(cid, rand_n);
  family_set(cid, rand_n);

  return 1;
}

/**
 * race_set：种族与种族特性。
 *
 * @param {number} cid 角色 ID
 * @param {number} arg 种族设定
 * @param {(n: number) => number} rand_n RAND:N 随机源
 */
function race_set(cid, arg, rand_n) {
  // 精英は种族随机作成を行わないように修正
  if (t(cid, T_精英) !== 1) {
    const q = rand_n(200);
    // 人間 50%（ARG == -1 强制人类）
    if ((arg === 0 && q <= 99) || arg === -1) {
      set_t(cid, T_种族, 0);
    } else if ((arg === 0 && q <= 119) || arg === 10) {
      // ホビット
      set_t(cid, T_种族, 10);
      set_t(cid, T_娇小, 1);
      if (t(cid, T_男人) === 0) {
        set_t(cid, T_贫乳, 1);
      }
      // ドワーフとホビットには巨乳と大柄は付かない（絶壁と爆乳、超乳も付かない）
      set_t(cid, T_绝壁, 0);
      set_t(cid, T_爆乳, 0);
      set_t(cid, T_超乳, 0);
      set_t(cid, T_巨乳, 0);
      set_t(cid, T_魁梧, 0);
      // ホビットは陰毛が無毛になりやすい
      if (rand_n(10) <= 3) {
        set_t(cid, T_阴毛生长极限, 1);
        set_t(cid, T_阴毛状态, 1);
      }
    } else if ((arg === 0 && q <= 139) || arg === 11) {
      // ドワーフ
      set_t(cid, T_种族, 11);
      set_t(cid, T_娇小, 1);
      if (t(cid, T_男人) === 0) {
        set_t(cid, T_贫乳, 1);
      }
      set_t(cid, T_绝壁, 0);
      set_t(cid, T_爆乳, 0);
      set_t(cid, T_超乳, 0);
      set_t(cid, T_巨乳, 0);
      set_t(cid, T_魁梧, 0);
      // ドワーフは陰毛が剛毛になりやすい
      if (rand_n(10) <= 3) {
        set_t(cid, T_阴毛生长极限, 201);
        set_t(cid, T_阴毛状态, 201);
      }
    } else if ((arg === 0 && q <= 159) || arg === 1) {
      // エルフ（善恶值が高い）
      set_t(cid, T_种族, 1);
      karma(cid, 20);
    } else if ((arg === 0 && q <= 169) || arg === 2) {
      // 人狼（善恶值が低い）
      set_t(cid, T_种族, 2);
      set_t(cid, T_动物耳朵, 1);
      karma(cid, -20);
    } else if ((arg === 0 && q <= 179) || arg === 3) {
      // 吸血鬼
      set_t(cid, T_种族, 3);
      karma(cid, -40);
    } else if ((arg === 0 && q <= 189) || arg === 4) {
      // 无头骑士
      set_t(cid, T_种族, 4);
      if (rand_n(40) === 0) {
        set_t(cid, T_暗之能力者, 1);
      }
      karma(cid, -40);
    } else if ((arg === 0 && q <= 197) || arg === 5) {
      // ドラゴン（角）
      set_t(cid, T_种族, 5);
      set_t(cid, T_角, 1);
    } else if (arg) {
      // その他指定の種族
      set_t(cid, T_种族, arg);
    } else {
      // 天使（光之能力者，善恶值が高い）
      set_t(cid, T_种族, 6);
      if (rand_n(40) === 0) {
        set_t(cid, T_光之能力者, 1);
      }
      karma(cid, 40);
    }
    return;
  }

  // 精英の場合はこちら（种族 9 + 种族2 的特性，必得对应魔物种族天赋技能 471~485）
  set_t(cid, T_种族, 9);
  const race2 = t(cid, T_种族2);
  if (race2 === 1) {
    // 亜人（必带落穴捕获 472）
    set_t(cid, 472, 1); // 落穴捕获
    // 亜人は陰毛が剛毛になりやすい
    if (rand_n(10) <= 3) {
      set_t(cid, T_阴毛生长极限, 201);
      set_t(cid, T_阴毛状态, 201);
    }
  } else if (race2 === 2) {
    // 史莱姆（無毛 + 必带粘液捕获 471）
    set_t(cid, T_史莱姆, 1);
    set_t(cid, 471, 1); // 粘液捕获
    set_t(cid, T_阴毛生长极限, 1);
    set_t(cid, T_阴毛状态, 1);
  } else if (race2 === 3) {
    // 昆虫（战术 + 必带铠破坏 474）
    set_t(cid, T_战术, 1);
    set_t(cid, 474, 1); // 铠破坏
  } else if (race2 === 4) {
    // 植物（必带藤蔓捕获 473，偶带触手）
    if (rand_n(4) === 0) {
      set_t(cid, T_触手, 1);
    }
    set_t(cid, 473, 1); // 藤蔓捕获
  } else if (race2 === 5 || race2 === 11) {
    // 触手＆脑奸（必带触手 + 再生 476）
    set_t(cid, T_触手, 1);
    set_t(cid, 476, 1); // 再生
  } else if (race2 === 6) {
    // 妖精（小人体型 + 必带迷惑 478）
    set_t(cid, T_小人体型, 1);
    set_t(cid, T_魁梧, 0);
    set_t(cid, T_娇小, 0);
    set_t(cid, 478, 1); // 迷惑
    if (rand_n(4) !== 0) {
      set_t(cid, T_幼稚, 1);
    }
    if (rand_n(10) <= 3) {
      set_t(cid, T_阴毛生长极限, 1);
      set_t(cid, T_阴毛状态, 1);
    }
  } else if (race2 === 7) {
    // 巨人（必带肌肉型 248 + 铁壁 249）
    set_t(cid, 248, 1);
    set_t(cid, 249, 1);
  } else if (race2 === 8 || race2 === 9) {
    // 男＆女魔族（恶魔三件套 + 必带魔力吸取 485 或 诱惑 481）
    set_t(cid, T_恶魔翅膀, 1);
    set_t(cid, T_恶魔尾巴, 1);
    set_t(cid, T_恶魔眼睛, 1);
    if (race2 === 8) {
      set_t(cid, 485, 1); // 魔力吸取
    } else {
      set_t(cid, 481, 1); // 诱惑
      if (rand_n(2) === 0) set_t(cid, 485, 1);
    }
  } else {
    // 獣＆馬（兽类 + 俊足 + 动物耳朵 + 必带吐息 479）
    set_t(cid, T_恶魔肌肤, 0);
    set_t(cid, T_褐色肌肤, 0);
    set_t(cid, T_白皙, 0);
    set_t(cid, T_兽类, 1);
    set_t(cid, T_俊足, 1);
    set_t(cid, T_动物耳朵, 1);
    set_t(cid, 479, 1); // 吐息
  }
}

/**
 * born_set：成为勇者前的生活 + 对应的经验与善恶值。
 *
 * @param {number} cid 角色 ID
 * @param {(n: number) => number} rand_n RAND:N 随机源
 */
function born_set(cid, rand_n) {
  let q;
  for (;;) {
    q = rand_n(60) + 1;
    // 配下の場合、特別な元職業（后代从 90-94 抽取；95 为露露姆专属，精英从 96-100 抽取）
    if (ex_t(cid, 2)) {
      q = 90 + rand_n(5);
    } else if (t(cid, T_精英) === 1) {
      q = 96 + rand_n(5);
    }
    // 法術を知らない場合修道女にはなれない
    if (q === 2 && t(cid, T_法术) === 0) {
      continue;
    }
    break;
  }

  // 具名专属角色（17..37 及位面首领）拥有独立固定身世，跳过随机娼妇/乞丐/非处女经验污染
  const is_unique_heroine =
    [17, 20, 21, 22, 23, 24, 31, 32, 33, 34, 35, 37].includes(cid) ||
    (era.get(`cflag:${cid}:420`) || 0) === 1 ||
    (era.get(`cflag:${cid}:9387`) || 0) > 0;
  if (is_unique_heroine && (q === 5 || q === 7 || q === 20 || q === 22)) {
    q = 30;
  }

  // 持有私处封印(273)的处女勇者不抽取妓女/乞丐/奴隶出身，避免刚生成就附带大量性交/卖淫/肛门经验
  if (t(cid, T_私处封印) === 1 && (q === 5 || q === 7 || q === 20)) {
    q = 30;
  }

  // 妓女・物乞い・奴隷の場合、経験がつく
  // （EXP:0/1/5/74 属 dungeon 域 → 走 chara(cid).dungeon 门面，#71）
  if (q === 5 || q === 7 || q === 20) {
    if (t(cid, T_男人) && t(cid, T_童贞)) {
      // 童貞オトコの場合
      const local = rand_n(20) + 1;
      chara(cid).dungeon.肛门经验 += local;
      chara(cid).dungeon.性交经验 += local;
      if (q !== 20) {
        chara(cid).dungeon.卖淫经验 += local;
      }
    } else if (t(cid, T_男人)) {
      // オトコの場合
      const local = rand_n(40) + 1;
      chara(cid).dungeon.肛门经验 += local;
      chara(cid).dungeon.性交经验 += local;
      if (q !== 20) {
        chara(cid).dungeon.卖淫经验 += local;
      }
    } else if (t(cid, T_处女) === 1) {
      // 处女の場合
      const local = rand_n(40) + 1;
      chara(cid).dungeon.肛门经验 += local;
      chara(cid).dungeon.性交经验 += local;
      if (q !== 20) {
        chara(cid).dungeon.卖淫经验 += local;
      }
    } else if (rand_n(5) === 0) {
      // 非处女でアナルも使用している
      const local0 = rand_n(40) + 1;
      const local1 = rand_n(40) + 1;
      chara(cid).dungeon.私处经验 += local0;
      chara(cid).dungeon.肛门经验 += local1;
      const sum5 = chara(cid).dungeon.私处经验 + chara(cid).dungeon.肛门经验;
      chara(cid).dungeon.性交经验 += sum5;
      if (q !== 20) {
        chara(cid).dungeon.卖淫经验 += sum5;
      }
    } else {
      // 非处女でVのみ
      const local = rand_n(40) + 1;
      chara(cid).dungeon.私处经验 += local;
      chara(cid).dungeon.性交经验 += local;
      if (q !== 20) {
        chara(cid).dungeon.卖淫经验 += local;
      }
    }

    // 妓女と奴隷は、刺青を入れられていることがある
    if (rand_n(15) === 0 && q !== 7 && t(cid, T_男人) === 0) {
      const local = rand_n(8) + 10;
      // 刺青候选表（TATTOO_NAMES）按 local 取项，写入 CSTR:local
      era.set(`cstr:${cid}:${local}`, TATTOO_NAMES[local - 10]);
    }

    // 非处女の場合、生育经验がつくことがある（EXP:60 属主 chara）
    if (t(cid, T_处女) === 0 && rand_n(15) === 0 && t(cid, T_男人) === 0) {
      chara(cid).chara.生育经验 += rand_n(3);
    }
    // そして善恶值が低い
    karma(cid, -30);
  } else if (q === 2 || q === 8 || q === 11 || q === 12 || q === 13) {
    // 修道女・貴族・巫女・聖女・予言者は善恶值が高い
    karma(cid, 30);
    // 光之能力者になるチャンス
    if (rand_n(40) === 0) {
      set_t(cid, T_光之能力者, 1);
    }
  } else if (q === 6) {
    // 盗人は善恶值が低い
    karma(cid, -40);
  } else if (q === 21 && t(cid, T_男人) === 0) {
    // 主婦は経験がつく + 確定で子持ち
    const local0 = rand_n(20) + 10;
    chara(cid).dungeon.私处经验 += local0;
    chara(cid).dungeon.性交经验 += local0;
    set_t(cid, T_处女, 0); // 处女を失う
    set_t(cid, T_私处封印, 0); // 私处封印も失う
    set_t(cid, T_人妻, 1); // 必ず人妻がつく
  } else if (q === 23 || q === 37 || q === 44 || q === 46) {
    // 【2026-10-26 3A 联动】魔导优等生/奥术抄写员/龙裔术士/古语学者 → 魔术或快速学习
    set_t(cid, 241, 1);
    if (rand_n(2) === 0) set_t(cid, 50, 1);
  } else if (q === 24 || q === 25 || q === 30 || q === 36 || q === 48 || q === 59) {
    // 佣兵剑士/禁卫见习/剑斗士/边疆少女/死囚先锋/领主侍卫 → 基础攻防补强
    era.add(`cflag:${cid}:11`, 3);
    era.add(`cflag:${cid}:12`, 3);
    era.add(`cflag:${cid}:13`, 3);
    era.add(`cflag:${cid}:14`, 3);
  } else if (q === 28 || q === 29 || q === 51) {
    // 孤儿院养女/巡礼圣武士/唱诗班歌女 → 善恶值高 + 法术
    karma(cid, 30);
    set_t(cid, T_法术, 1);
  } else if (q === 31 || q === 38 || q === 41 || q === 54 || q === 58) {
    // 审判局密探/逃亡卓尔/盗贼开锁匠/哨塔斥候/遗迹掘宝 → 奇袭或先制
    set_t(cid, rand_n(2) === 0 ? 243 : 252, 1);
  } else if (q === 32 || q === 47) {
    // 酒馆看板娘/酒庄酿酒师 → 料理经验
    era.add(`exp:${cid}:61`, 15);
  } else if (q === 34) {
    // 破产抵债女仆 → 侍奉快乐经验
    era.add(`exp:${cid}:21`, 15);
  } else if (q === 35 || q === 45 || q === 55) {
    // 野魔女/献祭幸存者/堕落神官 → 咒术 + 混沌倾向
    karma(cid, -30);
    set_t(cid, T_咒术, 1);
  } else if (q === 26 || q === 56 || q === 60) {
    // 吟游诗人/歌剧舞娘/占星舞女 → 歌唱经验
    era.add(`exp:${cid}:71`, 15);
  }
  set_t(cid, T_成为勇者前的生活, q);
}

/**
 * reason_set：成为勇者的理由（2026-10-26 拍板 3A 扩至 60 项 DND 冒险动机）。
 *
 * @param {number} cid 角色 ID
 * @param {(n: number) => number} rand_n RAND:N 随机源
 */
function reason_set(cid, rand_n) {
  let q = rand_n(60) + 1;
  // 配下の場合、特別な理由（95 为露露姆专属「信守四百九十八年的旧约」，精英从 96-100 抽取）
  if (ex_t(cid, 2)) {
    q = 90 + rand_n(5);
  } else if (t(cid, T_精英) === 1) {
    q = 96 + rand_n(5);
  }
  if (q > 103 && ex_t(cid, 2)) {
    q = 93;
  }
  if ([1, 3, 4, 7, 16, 17, 23, 26, 33, 43, 45, 58].includes(q)) {
    // 命运·启示·使命·故乡·和平·正义·拔古剑·救亲人·护孤儿·护圣物·赎同伴·先祖托付 → 善良倾向
    karma(cid, 20);
  } else if ([2, 11, 13, 29, 36, 37, 39, 41].includes(q)) {
    // 金·自暴自弃·命令·贪赏金·魔鬼契约·邪神低语·死灵通缉·赌输路费 → 混沌/邪恶倾向
    karma(cid, -20);
  }
  set_t(cid, T_成为勇者的契机, q);
}

/**
 * love_set：喜欢的东西（2026-10-26 拍板 3A 扩至 45 项奇幻喜好）。
 *
 * @param {number} cid 角色 ID
 * @param {(n: number) => number} rand_n RAND:N 随机源
 */
function love_set(cid, rand_n) {
  const q = rand_n(45) + 1;
  if ([4, 8, 9, 10, 11, 29, 30, 38].includes(q)) {
    karma(cid, 20);
  } else if ([5, 13, 14, 21, 28, 34].includes(q)) {
    karma(cid, -20);
  }
  set_t(cid, T_喜欢的东西, q);
}

/**
 * family_set：家族构成码（TALENT:320）的生成。
 *
 * @param {number} cid 角色 ID
 * @param {(n: number) => number} rand_n RAND:N 随机源
 */
function family_set(cid, rand_n) {
  // 非精英（TALENT:220 == 0）は家族構成設定あり＝個位 1 から始める
  if (t(cid, T_精英) === 0) {
    set_t(cid, T_家族构成, 1);
  }

  let local = 0;
  let marry = 0;

  // 結婚相手の設定
  if (t(cid, T_人妻) === 1) {
    // 人妻：バツ2 / バツ1 / 初婚
    if (rand_n(20) === 0) {
      local += 30;
    } else if (rand_n(10) === 0) {
      local += 20;
    } else {
      local += 10;
    }
    local += 10000; // 現在の状況…結婚
    marry = 1;
  } else if (rand_n(20) === 0 && ex_t(cid, 2) === 0) {
    // 離婚または未亡人
    if (rand_n(10) === 0) {
      local += 20; // バツ2
    } else {
      local += 10; // バツ1
    }
    if (rand_n(2) === 0) {
      local += 20000; // 離婚
    } else {
      local += 50000; // 死別（未亡人）
    }
    marry = 1;
  }

  // 子供の設定（非処女限定）
  if (t(cid, T_成为勇者前的生活) === 21 && t(cid, T_处女) === 0) {
    // 主婦：最大 4 人（ループ抜けの位置が違うので、一人は確定する）
    for (let i = 0; i < 4; i += 1) {
      local += rand_n(2) === 0 ? 100 : 1000; // 娘 / 息子
      if (rand_n(2) === 0) {
        break;
      }
    }
  } else if (local >= 10 && t(cid, T_处女) === 0) {
    // 結婚経験がある
    for (let i = 0; i < 4; i += 1) {
      if (rand_n(2) === 0) {
        break;
      }
      local += rand_n(2) === 0 ? 100 : 1000;
    }
  } else if (rand_n(20) === 0 && t(cid, T_处女) === 0) {
    // 未婚の母：最大 2 人（娼婦は 4 人もいる可能性）
    let limit = 2; // LOCAL:2 = 2
    if (t(cid, T_成为勇者前的生活) === 5) {
      limit += 2;
    }
    for (let i = 0; i < limit; i += 1) {
      if (rand_n(2) === 0) {
        break;
      }
      local += rand_n(2) === 0 ? 100 : 1000;
    }
  }

  // 兄弟姉妹の設定（最大 4 人）
  for (let i = 0; i < 4; i += 1) {
    if (rand_n(2) === 0) {
      break;
    }
    if (rand_n(4) === 0) {
      local += 100000; // 姉
    } else if (rand_n(3) === 0) {
      local += 1000000; // 兄
    } else if (rand_n(2) === 0) {
      local += 10000000; // 妹
    } else {
      local += 100000000; // 弟
    }
  }

  // 性別の設定（人妻の場合）
  if (t(cid, T_男人) === 1 && marry === 1) {
    // オトコ
    if (rand_n(20) === 0) {
      local += 8000000000; // 男男カップル
      chara(cid).system.断背气质 = 3; // BLっ気補正
    } else if (rand_n(8) === 0) {
      local += 7000000000; // 男ふたカップル
    } else {
      local += 6000000000; // 男女カップル
    }
  } else if (t(cid, T_扶她) === 1 && marry === 1) {
    // ふたなり
    if (rand_n(10) === 0) {
      local += 5000000000; // 希少なふたなりのカップル
      chara(cid).chara.百合气质 = 3; // 百合气质補正
    } else if (rand_n(2) === 0) {
      local += 4000000000; // ふた男カップル
    } else {
      local += 3000000000; // ふた女カップル
      chara(cid).chara.百合气质 = 3;
    }
  } else if (marry === 1) {
    // 女
    if (rand_n(20) === 0) {
      local += 2000000000; // 女女カップル
      chara(cid).chara.百合气质 = 3;
    } else if (rand_n(8) === 0) {
      local += 1000000000; // 女ふたカップル
      chara(cid).chara.百合气质 = 3;
    }
  }

  // データ反映
  era.add(`talent:${cid}:${T_家族构成}`, local);
}

/**
 * look_clear：把 TALENT:300 起的全部外貌素质清零。
 *
 * 实际只清 300..313：300 单独写一次，301-313 逐项写；无随机性与副作用。
 *
 * @param {number} cid 角色 ID
 */
function look_clear(cid) {
  set_t(cid, 300, 0);
  for (let count = 301; count <= 313; count += 1) {
    set_t(cid, count, 0);
  }
}

/**
 * love_like_base：TALENT:317 的字面档 → 文本。
 *
 * 「查表」与「打印」拆开：返回 `{printed, matched}`，打印时机由调用方
 *（look_info_love）决定——它需要的是「有没有命中」与「输出什么串」，
 * 未命中即跳过该项。
 *
 * @param {number} cid 角色 ID
 * @returns {{printed: string, matched: boolean}} 命中的文本与命中标志
 */
function love_like_base(cid) {
  const v = t(cid, T_喜欢的东西); // TALENT:317
  const zero_cflag0 = (era.get(`cflag:${cid}:0`) || 0) === 0; // 命中档共用的 `&& CFLAG:0 == 0`（未陷落）
  const table = [
    [1, true, '甜食'],
    [2, true, '蜜烤龙肉干'], // 2026-10-26 拍板 3A：替换出戏的「辣条」
    [3, true, '唱歌'],
    [4, zero_cflag0, '故乡的恋人'],
    [5, true, '钱'],
    [6, true, '跳舞'],
    [7, true, '绘画'],
    [8, zero_cflag0, '家族'],
    [9, zero_cflag0, '使命'],
    [10, zero_cflag0, '故乡'],
    [11, zero_cflag0, '憧憬的那个人'],
    [12, true, '可爱的动物'],
    [13, true, '美丽的饰品'],
    [14, true, '宝石'],
    [15, true, '点心'],
    [16, true, '喝茶'],
    [17, true, '睡觉'],
    [18, true, '小说'],
    [19, true, '开怀大笑'],
    [20, true, '游泳'],
    // ── 2026-10-26 拍板 3A：新增 25 项 DND/奇幻风味喜好（21-45）──
    [21, true, '收集亮晶晶的魔石'],
    [22, true, '泡露天温泉'],
    [23, true, '梳理长发'],
    [24, true, '占星与夜空'],
    [25, true, '烘焙麦香面包'],
    [26, true, '擦拭随身爱剑'],
    [27, true, '听着雨声午睡'],
    [28, true, '收集异位面古董'],
    [29, true, '逗弄小使魔'],
    [30, true, '打理温室花草'],
    [31, true, '浪漫的骑士小说'],
    [32, true, '温热的甜牛奶与蜂蜜'],
    [33, true, '抄录古老魔法卷轴'],
    [34, true, '清点金库里的金币'],
    [35, true, '调制发光的炼金药水'],
    [36, true, '在篝火旁听吟游诗'],
    [37, true, '研究魔物生态图鉴'],
    [38, true, '摩挲圣徽静心祈祷'],
    [39, true, '品尝陈年精灵果酒'],
    [40, true, '给坐骑与魔兽梳毛'],
    [41, true, '刺绣与缝制蕾丝'],
    [42, true, '收集稀有的羽毛笔'],
    [43, true, '在月光下的露台散步'],
    [44, true, '下精灵象棋'],
    [45, true, '收集各地的奇特香料'],
  ];
  for (const [code, ok, text] of table) {
    if (v === code && ok) {
      return { printed: text, matched: true };
    }
  }
  return { printed: '', matched: false };
}

/** 全篇高亮文字的颜色（LightSalmon） */
const LIGHT_SALMON = 'LightSalmon';
/** 借金行的颜色（LightGreen） */
const LIGHT_GREEN = 'LightGreen';

/**
 * look_info 族的输出片段缓冲：定色区间之间的文字是一个彩色片段
 * （page-shop-trap.js / page-dungeon-info2.js 的 `{content,color}` 数组
 * 先例）。一次 era.print 一行。
 *
 * **一处有意偏离（行合并）**：「头发颜色と性質」与「头发长度・カット・
 * 髪型」两块按块各出一行，不并作一行。理由有二：引擎每次 era.print 即
 * 一行（page-shop-trap.js 头注的同一约束），而两块之间在口上视角还夹着
 * 语尾口上 gobi_koujo（异步整行输出），引擎的行模型下「插入后再续写」
 * 没有对应写法。
 * 位置不同。
 */
class Spans {
  constructor() {
    this.parts = [];
  }

  /** 普通片段 */
  add(text) {
    if (text !== '') this.parts.push({ content: text });
    return this;
  }

  /** 语尾口上拼接：当原分句已含句末语气词、心形符号或标点时跳过口癖后缀拼接 */
  addGobi(gobi) {
    if (!gobi) return this;
    const last = this.parts.length > 0 ? this.parts[this.parts.length - 1].content : '';
    if (/[吧呢哦噢啦呀嘛了吗着！？。…♪♡❤~～♥]$/.test(last)) {
      return this;
    }
    if (last.endsWith('的')) {
      return this;
    }
    const full = this.parts.map((p) => p.content).join('');
    if (/式的[^，。！？…]{1,4}$/.test(full) && gobi.startsWith('的')) {
      return this;
    }
    this.parts.push({ content: gobi });
    return this;
  }

  /** 高亮片段（LightSalmon） */
  hl(text) {
    if (text !== '') this.parts.push({ content: text, color: LIGHT_SALMON });
    return this;
  }

  /** 指定色的片段 */
  color(text, color) {
    if (text !== '') this.parts.push({ content: text, color });
    return this;
  }

  /** 取走当前片段并清空（一次 print 一行） */
  take() {
    const parts = this.parts;
    this.parts = [];
    return parts;
  }

  /** 当前是否已有内容 */
  get filled() {
    return this.parts.length > 0;
  }
}

/** 素质下标（look_info / look_info_love 专用的一批；与文件上半同名的各自定义） */
const T_服从 = 85; // 爱慕
const T_淫乱_T = 76;
const T_低姿态 = 17;
const T_冒渎者 = 282;
const T_法术 = 242; // 法术（born_set 的修道女判定与 race_set 之外都读它）
const T_咒术 = 250;
const T_原种族_T = 321;
const T_现种族_T = 322;
const T_妊娠适性 = 158;
const T_好奇心 = 23;
const T_保守的 = 24;
const T_看重贞操 = 30;
const T_看轻贞操 = 31;
const T_害羞 = 35;
const T_不知羞耻 = 36;
const T_害怕疼痛 = 40;
const T_喜欢精液 = 47;
const T_漏尿癖 = 57;
const T_容易自慰 = 60;
const T_自慰狂 = 74;
const T_性爱狂 = 75;
const T_尻穴狂 = 77;
const T_弄乳狂 = 78;
const T_倒错的 = 80;
const T_双性恋 = 81;
const T_施虐狂 = 83;
const T_受虐狂 = 88;
const T_露出狂 = 89;
const T_阴蒂钝感 = 101;
const T_阴蒂敏感 = 102;
const T_私处钝感 = 103;
const T_私处敏感 = 104;
const T_肛门钝感 = 105;
const T_肛门敏感 = 106;
const T_乳房钝感 = 107;
const T_乳房敏感 = 108;
const T_母乳体质 = 130;
const T_恋母情结 = 140;
const T_恋父情结 = 141;
const T_萝莉控 = 142;
const T_正太控 = 143;
const T_从不自慰 = 150;
const T_绝不侍奉 = 151;
const T_妓女 = 180;
const T_倾城 = 181;
const T_肉便器 = 204;
const T_淫核 = 230;
const T_淫乳 = 231;
const T_淫壶 = 232;
const T_淫肛 = 233;
const T_狂王俘虏 = 280;

/** 经验下标（按 yml/Exp.yml 的 id） */
const E_精饮绝顶经验 = 8;
const E_侍奉快乐经验 = 21;
const E_爱情经验 = 23;
const E_被虐快乐经验 = 30;
const E_肛门快乐经验 = 32;
const E_施虐快乐经验 = 33;
const E_营业爱情经验 = 75;

/** 刻印下标（MARK:cid:n） */
const M_屈服刻印 = 2;
const M_快乐刻印 = 1;
const M_反抗刻印 = 3;

/** 种族（TALENT:314）里「高洁」「恶」「堕落」三组 */
const RACES_NOBLE = [1, 6];
const RACES_EVIL = [3, 4];
const RACES_FALLEN = [7, 8, 9];

/** 喜欢的东西的档位（LOVE_ID → MAIN_LOVE 下标） */
const LOVE = {
  喜欢的东西: 0,
  你: 1,
  世界: 2,
  肉棒: 3,
  自ペニス: 4,
  C性感: 10,
  V性感: 11,
  A性感: 12,
  B性感: 13,
  自慰: 20,
  性交: 21,
  卖淫: 22,
  奉仕: 30,
  精液: 31,
  同性愛: 32,
  受虐: 33,
  施虐: 34,
  露出: 35,
  夫: 40,
  新夫: 41,
  恋人: 42,
  コンプレックス: 50,
  母: 51,
  父: 52,
  少女: 53,
  少年: 54,
  野良犬: 60,
  獣姦: 61,
  狂王: 62,
};

/** LOVE_SORT 的长度（排序与显示两处循环都以 30 为界） */
const LOVE_SORT_MAX = 30;
/** 显示门槛（分值 <= 3 不显示） */
const LOVE_SHOW_MIN = 3;
/** 心形上限 */
const LOVE_HEART_MAX = 6;
/** 每行几个 */
const LOVE_PER_ROW = 6;

/** ABL 读数 */
const abl_of = (cid, idx) => era.get(`abl:${cid}:${idx}`) || 0;
/** EXP 读数 */
const exp_of = (cid, idx) => era.get(`exp:${cid}:${idx}`) || 0;
/** MARK 读数 */
const mark_of = (cid, idx) => era.get(`mark:${cid}:${idx}`) || 0;
/** CFLAG 读数 */
const cflag_of = (cid, idx) => era.get(`cflag:${cid}:${idx}`) || 0;

/** FLAG:5 位 11（2048）=「口上视角」 */
function kojo_view() {
  return ((era.get('flag:5') || 0) & 2048) !== 0;
}

/**
 * 自我介绍页（口上视角）的六档心理阶梯（2026-10-27 合并自云补丁）：
 *   2 = 未陷落·抗拒/戒备
 *   3 = 屈服刻印 Lv2·动摇/羞怯
 *   4 = 屈服刻印 Lv3·认命/顺从汇报
 *   5 = 爱慕（talent:85）·深情/欢喜依赖
 *   6 = 淫乱（talent:76）·魅惑/主动展示
 *   7 = 淫乱 + 屈服刻印 Lv3·彻底沉沦
 * 档位判据复用 `#/kojo/kojo-text` 的 `pick_tier`（与口上正文同一套规则），
 * 不另立第二份阈值。
 * @param {number} cid 角色 ID
 * @returns {number} 2..7
 */
function intro_tier(cid) {
  if (cid === 0) return 4;
  return pick_tier(
    t(cid, T_淫乱_T) === 1,
    t(cid, T_服从) === 1,
    mark_of(cid, M_屈服刻印),
    era.get(`abl:${cid}:11`) || 0,
  );
}

/**
 * gobi_koujo（语尾口上）：返回语尾文字，由调用方拼进当前行——不换行、
 * 接在前后文字之间（#570）。真身在 kojo-system，未实现的性格返回空串。
 *
 * @param {number} arg0 情绪档位
 * @returns {Promise<string>} 语尾文字（空串 = 落空）
 */
async function gobi_koujo(arg0) {
  return require('#/kojo/kojo-system').gobi_koujo(arg0);
}

/** 角色预设的「名前」（callname -1 槽，chara-name.js 先例） */
const csv_name = (cid) => {
  const tpl = cid >= 100000 ? Math.trunc((cid - 100000) / 100) + 1 : cid;
  const preset = era.get(`chara:${tpl}`);
  return String(preset?.name ?? era.get(`callname:${cid}:-1`) ?? '');
};

/**
 * look_info：角色外观与来历的整屏描述。
 *
 * 两个视角同函数内分叉（`FLAG:5 & 2048`）：口上视角用「」引号 +
 * LightSalmon 高亮 + 语尾口上（gobi_koujo）；默认视角用 [] 分节。
 * 每个「块」一次 era.print（见 Spans 头注的行合并说明）。
 *
 * @param {number} cid 角色 ID
 * @returns {Promise<number>} 恒 1（尾段先跑 look_info_love）
 */
async function look_info(cid) {
  // LOCALS / LOCALS:1..3（LOCALS 是函数局部，天然为空）
  const loc0 = get_look_info(cid, '种族');
  let loc1 = '';
  let loc2 = '';
  let loc3 = '';
  if (t(cid, T_精英)) {
    // 精英は2つ目の素質を持つ
    const race2 = t(cid, T_种族2);
    if (race2 !== 8 && race2 !== 9) {
      loc1 = get_look_info(cid, '种族2');
    }
    loc2 = csv_name(cid);
  } else if (t(cid, T_种族) === 9) {
    // 魔族化済みで现种族が設定されていない場合設定しておく
    const now = t(cid, T_现种族_T);
    if (!(now >= 100 && now <= 220)) {
      set_t(cid, T_现种族_T, 132); // インプ
    }
    loc2 = era.get(`itemname:${t(cid, T_现种族_T)}`) ?? '';
    loc3 = get_look_info(cid, '原种族');
    if (t(cid, T_原种族_T) === 9 && t(cid, T_种族) !== 9) {
      loc3 = '不明';
    }
  }

  const mark_rank = mark_of(cid, M_屈服刻印); // MARK:屈服刻印
  const gobi_mark = mark_rank >= 3 ? 0 : 4; // (MARK:屈服刻印 >= 3) ? 0 # 4
  const kojo = kojo_view();
  const raw_tier = intro_tier(cid);
  const tier = is_inner_circle(cid) && raw_tier < 4 ? ((cflag_of(cid, 2) >= 300) ? 5 : 4) : raw_tier;
  const excl_prof = get_exclusive_profile(cid);
  const is_invading = cid !== 0 && cflag_of(cid, 1) === 2;
  const inv_floor = cflag_of(cid, 501) || 1;
  const is_fresh_invader = is_invading && cflag_of(cid, 10) === 0 && tier === 2;

  if (kojo) {
    // 口上视角
    const s = new Spans();
    s.add('「');
    if (cid === 0) s.add('拥有');
    s.hl(loc0);
    if (loc1.length > 0) s.add(`·${loc1}`);
    if (loc2.length > 0) s.add(`·${loc2}`);
    if (cid === 0) s.add('肉体');
    s.add(`的${chara_callname(cid)}`);
    s.addGobi(await gobi_koujo(gobi_mark));
    s.add('」');
    era.print(s.take());

    if (loc3.length > 0) {
      const t3 = new Spans();
      t3.add('「成为魔族前的种族：');
      if (t(cid, T_原种族_T) === 9 && t(cid, T_种族) !== 9) {
        t3.add('不明');
        t3.add(await gobi_koujo(t(cid, T_服从) || t(cid, T_淫乱_T) ? 0 : 3));
      } else {
        t3.hl(loc3);
        t3.addGobi(await gobi_koujo(mark_rank >= 3 ? 0 : 2));
      }
      t3.add('」');
      era.print(t3.take());
    }
    // 专属心境独白统一在页尾【专属心境独白】输出，避免同页重复打印两次
    // 收尾换行（口上视角才有；默认视角没有）
    era.println();
  } else {
    // 默认视角
    const s = new Spans();
    s.add(`[${loc0}`);
    if (loc1.length > 0) s.add(`·${loc1}`);
    if (loc2.length > 0) s.add(`：${loc2}`);
    s.add(']');
    era.print(s.take());
    if (loc3.length > 0) {
      era.print(`[原种族：${loc3}]`);
    }
  }

  // 头发颜色と性質（口上视角按六档心理阶梯换口吻；cid === 0 走魔王本人威严口吻）
  if ((t(cid, T_头发颜色) && t(cid, T_头发状态)) || cid === 0) {
    const s = new Spans();
    if (kojo) {
      if (cid === 0) {
        s.add('「一头').hl(get_look_info(cid, '头发颜色')).add('的');
        s.hl(get_look_info(cid, '头发状态')).add('，随深渊魔力涌动而猎猎作响」');
      } else {
        if (tier === 2) {
          const is_timid_girl = cid === 35 || t(cid, 10) === 1 || t(cid, 17) === 1;
          if (is_fresh_invader) {
            s.add('「头发是').hl(get_look_info(cid, '头发颜色')).add('的');
            s.hl(get_look_info(cid, '头发状态')).add('，出发讨伐前特意打理过，绝不能在魔物面前失了仪态');
          } else if (is_timid_girl) {
            s.add('「呜……头发是').hl(get_look_info(cid, '头发颜色')).add('的');
            s.hl(get_look_info(cid, '头发状态')).add('，请、请不要用力拽我的头发');
          } else {
            s.add('「别随便拿手碰……头发是').hl(get_look_info(cid, '头发颜色')).add('的');
            s.hl(get_look_info(cid, '头发状态')).add('，看一眼就够了吧');
          }
        } else if (tier === 3) {
          s.add('「您又在打量我的头发吗……是').hl(get_look_info(cid, '头发颜色')).add('的');
          s.hl(get_look_info(cid, '头发状态'));
        } else if (tier === 4) {
          s.add('「回禀您，头发是').hl(get_look_info(cid, '头发颜色')).add('的');
          s.hl(get_look_info(cid, '头发状态')).add('，随时听凭您发落');
        } else if (tier === 5) {
          s.add('「这头').hl(get_look_info(cid, '头发颜色')).add('的');
          s.hl(get_look_info(cid, '头发状态')).add('，每次被您的手掌抚摸都会觉得很安心呢');
        } else {
          s.add('「这头').hl(get_look_info(cid, '头发颜色')).add('的');
          s.hl(get_look_info(cid, '头发状态')).add('，最喜欢在您手里被揉乱或是轻轻拽住了');
        }
        s.addGobi(await gobi_koujo(tier >= 5 ? 1 : tier === 2 ? 2 : 0));
        s.add('」');
      }
    } else {
      s.add(`[发色：${get_look_info(cid, '头发颜色')}`);
      s.add(`][头发状态：${get_look_info(cid, '头发状态')}`);
      s.add(']');
    }
    era.print(s.take());
  }

  // 头发长度・カット・髪型
  if ((t(cid, T_头发长度) && t(cid, T_头发修剪方式) && t(cid, T_发型)) || cid === 0) {
    const s = new Spans();
    const male = t(cid, T_男人) !== 0;
    if (kojo) {
      if (cid === 0) {
        const cut = get_look_info(cid, '头发修剪方式');
        s.add('「平时留着').hl(get_look_info(cid, '头发长度')).add('发，');
        if (cut === '自然披散') {
          s.hl(cut).add('着');
        } else {
          s.hl(cut).add('的修剪造型');
        }
        if (!male) {
          const hs = get_look_info(cid, '发型');
          if (hs === '自然') {
            s.add('，任其').hl('自然披散');
          } else {
            s.add('，打理成').hl(hs);
          }
        }
        s.add('，尽显魔界霸主的威仪」');
      } else {
        s.add('「平时留着').hl(get_look_info(cid, '头发长度')).add('头发，');
        s.hl(get_look_info(cid, '头发修剪方式')).add('式的');
        // 男性去除髮型顯示（口上视角同样只跳过名字本身）
        if (!male) {
          const hs = get_look_info(cid, '发型');
          s.hl(hs === '自然' ? '自然披散' : hs);
        }
        if (tier === 5) {
          s.add('……都是按您喜欢的样子精心打理的哦');
        } else if (tier >= 6) {
          s.add('……哪怕在榻上散乱开来也全凭您处置');
        }
        s.addGobi(await gobi_koujo(0));
        s.add('」');
      }
    } else {
      s.add(`[头发长度：${get_look_info(cid, '头发长度')}`);
      s.add(`][修剪：${get_look_info(cid, '头发修剪方式')}`);
      if (!male) {
        s.add(`][发型：${get_look_info(cid, '发型')}`);
      }
      s.add(']');
    }
    era.print(s.take());
  }

  // その他の外見（目・瞳色・唇）
  if ((t(cid, T_目) && t(cid, T_瞳色) && t(cid, T_唇)) || cid === 0) {
    const s = new Spans();
    if (kojo) {
      if (cid === 0) {
        const lip = get_look_info(cid, '唇');
        const lip_desc = lip === '标准' ? '标准的' : lip;
        s.add('「一双').hl(get_look_info(cid, '目')).add('中映着');
        s.hl(get_look_info(cid, '瞳色')).add('的魔光，');
        s.hl(lip_desc).add('唇边常挂着俯瞰众生的冷笑」');
      } else {
        s.add('「我的').hl(get_look_info(cid, '目')).add('是');
        s.hl(get_look_info(cid, '瞳色')).add('的，嘴唇是');
        s.hl(get_look_info(cid, '唇'));
        if (tier === 2) {
          const is_timid_girl = cid === 35 || t(cid, 10) === 1 || t(cid, 17) === 1;
          s.add(
            is_fresh_invader
              ? '……正锐利地扫视着迷宫暗处的魔物与陷阱'
              : is_timid_girl
                ? '……被您这样盯着看的话，会害怕得发抖的'
                : '……就算被您盯着，我也不会移开视线的',
          );
        } else if (tier === 3) {
          s.add('……被您盯得眼睫毛都在抖了');
        } else if (tier === 5) {
          s.add('……现在这双眼睛里只映着您一个人的身影');
        } else if (tier >= 6) {
          s.add('……不管是眼神还是这双嘴唇，都随时渴望着您的亲吻与临幸');
        }
        s.addGobi(await gobi_koujo(tier >= 5 ? 1 : tier === 3 ? 4 : 0));
        s.add('」');
      }
    } else {
      s.add(`[眼形：${get_look_info(cid, '目')}`);
      s.add(`][瞳色：${get_look_info(cid, '瞳色')}`);
      s.add(`][唇：${get_look_info(cid, '唇')}`);
      s.add(']');
    }
    era.print(s.take());
  }

  // 体型・乳头・阴毛・阴茎
  if ((t(cid, T_体型) && t(cid, T_乳头) && t(cid, T_阴毛状态)) || cid === 0) {
    const s = new Spans();
    if (kojo) {
      if (cid === 0) {
        s.add('「').hl(get_look_info(cid, '体型')).add('的魔躯内蕴藏着不死之力');
        if (t(cid, T_扶她) || t(cid, T_男人)) {
          s.add('，胯下').hl(get_look_info(cid, '阴茎的状态')).add('的魔根足以贯穿并征服一切阶下囚');
        }
        s.add('」');
      } else {
        s.add('「').hl(get_look_info(cid, '体型')).add('的体型……');
        s.add('乳头嘛……').hl(get_look_info(cid, '乳头'));
        s.addGobi(await gobi_koujo(0));
        s.add('，下面的毛毛……').hl(get_look_info(cid, '阴毛状态'));
        s.addGobi(await gobi_koujo(4));
        if (t(cid, T_扶她) || t(cid, T_男人)) {
          // ペニス（扶她・男人のみ）
          s.add('，小鸡鸡是……').hl(get_look_info(cid, '阴茎的状态'));
          s.addGobi(await gobi_koujo(2));
        }
        s.add('」');
      }
    } else {
      s.add(`[体型：${get_look_info(cid, '体型')}`);
      s.add(`][乳头：${get_look_info(cid, '乳头')}`);
      s.add(`][阴毛：${get_look_info(cid, '阴毛状态')}`);
      if (t(cid, T_扶她) || t(cid, T_男人)) {
        s.add(`][阴茎：${get_look_info(cid, '阴茎的状态')}`);
      }
      s.add(']');
    }
    era.print(s.take());
  }

  // 魅力点・癖
  if ((t(cid, T_魅力点) && t(cid, T_癖)) || cid === 0) {
    const s = new Spans();
    if (kojo) {
      if (cid === 0) {
        s.add('「令众生战栗的魅力特征自然是').hl(get_look_info(cid, '魅力点'));
        s.add('，平日里有').hl(get_look_info(cid, '癖')).add('的霸主习惯」');
      } else {
        if (tier === 2) {
          const is_timid_girl = cid === 35 || t(cid, 10) === 1 || t(cid, 17) === 1;
          s.add('「硬要问的话，').hl(get_look_info(cid, '魅力点')).add('算是我的魅力点');
          s.addGobi(await gobi_koujo(2));
          s.add('平时有').hl(get_look_info(cid, '癖')).add(
            is_fresh_invader
              ? '的习惯，哪怕在迷宫探索时也改不掉'
              : is_timid_girl
                ? '的习惯……呜，请不要笑话我'
                : '的习惯，不许拿这个取笑我',
          );
        } else if (tier === 3 || tier === 4) {
          s.add('「').hl(get_look_info(cid, '魅力点')).add('是我的魅力点');
          s.addGobi(await gobi_koujo(4));
          s.add('还有……').hl(get_look_info(cid, '癖')).add('的习惯也全被您看穿了');
        } else if (tier === 5) {
          s.add('「您也觉得').hl(get_look_info(cid, '魅力点')).add('是我的魅力点吗');
          s.addGobi(await gobi_koujo(1));
          s.add('在您面前总会忍不住露出').hl(get_look_info(cid, '癖')).add('的小习惯呢');
        } else {
          s.add('「最想让您尽情把玩的魅力点就是').hl(get_look_info(cid, '魅力点'));
          s.addGobi(await gobi_koujo(1));
          s.add('只要一被您注视，就会露出').hl(get_look_info(cid, '癖')).add('的身体反应');
        }
        s.addGobi(await gobi_koujo(0));
        s.add('」');
      }
    } else {
      s.add(`[魅力点：${get_look_info(cid, '魅力点')}`);
      s.add(`][癖好：${get_look_info(cid, '癖')}`);
      s.add(']');
    }
    era.print(s.take());
  }

  family_print_info(cid);

  // 成为勇者之前 / 原本身份（2026-10-26 拍板 1A：智能区分露露姆/原生魔族、专属女主与普通勇者）
  const is_native_demon =
    cid === 37 || (t(cid, T_种族) === 9 && t(cid, T_原种族_T) === 9 && cid >= 30);
  const is_story_cast = [17, 20, 21, 22, 23, 24, 31, 32, 33, 34, 35].includes(cid) || ((era.get(`cflag:${cid}:9387`) || 0) >= 1 && (era.get(`cflag:${cid}:9387`) || 0) <= 10);
  await look_info_block(
    cid,
    kojo,
    is_native_demon
      ? ['侍奉魔王大人之前我是', '[原本的身份：']
      : is_story_cast
        ? [is_fresh_invader ? '闯入地下城之前我是' : '被带进据点之前我是', '[过去的身份：']
        : (t(cid, T_精英) === 1 || (cid >= 200 && cid !== 222)) && !ex_t(cid, 2)
          ? ['来据点之前我是', '[来到据点之前：']
          : cid !== 0 && ex_t(cid, 2)
            ? ['我是', '[出生是因为：']
            : cid !== 0 && t(cid, T_男人) === 0
              ? ['做勇者之前我是', '[成为勇者之前：']
              : cid !== 0 && t(cid, T_男人)
                ? ['做冒险者之前我是', '[成为冒险者之前：']
                : ['成为魔王之前我是', '[成为魔王之前：'],
    get_look_info(cid, '成为勇者前的生活'),
    look_info_job_gobi(t(cid, T_成为勇者前的生活)),
  );

  // 成为勇者的契机 / 侍奉魔王的契机
  await look_info_block(
    cid,
    kojo,
    is_native_demon
      ? ['留在魔王城是因为', '[侍奉魔王的契机：']
      : is_story_cast
        ? [is_fresh_invader ? '闯入地下城是因为' : '落入魔王城是因为', '[命运转折的契机：']
        : (t(cid, T_精英) === 1 || (cid >= 200 && cid !== 222)) && !ex_t(cid, 2)
          ? ['回应召唤是因为', '[回应召唤的理由：']
          : cid !== 0 && ex_t(cid, 2)
            ? ['选择留下是因为', '[选择留下的理由：']
            : cid !== 0 && t(cid, T_男人) === 0
              ? ['成为勇者是因为', '[成为勇者的契机：']
              : cid !== 0 && t(cid, T_男人)
                ? ['成为冒险者是因为', '[成为冒险者的契机：']
                : ['成为魔王是因为', '[成为魔王的契机：'],
    get_look_info(cid, '成为勇者的契机'),
    look_info_reason_gobi(t(cid, T_成为勇者的契机)),
  );

  // 【2026-10-26 拍板 3A】DND 人物卡风味侧写/冒险者传闻（含魔王本人霸主侧写）
  {
    const rumor = build_dnd_rumor_line(cid);
    if (rumor) {
      const rs = new Spans();
      if (cid === 0) {
        if (kojo) {
          rs.add('「四界流传着关于本王的传说……').hl(rumor).add('」');
        } else {
          rs.add('[霸主侧写：').hl(rumor).add(']');
        }
      } else if (kojo) {
        rs.add('「外头关于我的传闻是……').hl(rumor).add('」');
      } else {
        rs.add('[人物侧写：').hl(rumor).add(']');
      }
      era.print(rs.take());
    }
  }

  // 信仰（修女・巫女・聖女・聖武士・審判密探・法術・咒术持ち、且非魔王）
  const prev_job_val = t(cid, T_成为勇者前的生活);
  if (
    (t(cid, T_法术) === 1 ||
      t(cid, T_咒术) === 1 ||
      prev_job_val === 2 ||
      prev_job_val === 11 ||
      prev_job_val === 12 ||
      prev_job_val === 29 ||
      prev_job_val === 31) &&
    cid !== 0
  ) {
    const faith = cflag_of(cid, 152); // CFLAG:152 信仰値
    if (faith >= 10) {
      const s = new Spans();
      s.add(kojo ? '「信仰着' : '[信仰：');
      let god = '';
      if (t(cid, T_服从) === 1) {
        let maou_faith_label = '魔王大人';
        try {
          maou_faith_label = require('#/system/stronghold/maou-cult').get_cult_display_faith_title();
        } catch (_) {}
        god = `${maou_faith_label}${heart(3)}`;
      } else if (t(cid, T_淫乱_T) === 1) {
        god = `无名的淫荡女神${heart(3)}`;
      } else if (t(cid, T_种族) === 9) {
        god = '混沌的魔界女神'; // 魔族（不再借用「助手资格/可交易」的 CFLAG:0 判陷落）
      } else if (t(cid, T_精英) === 1) {
        god = '混沌的魔界女神'; // 魔物用の信仰
      } else if (t(cid, T_咒术) === 1) {
        god = '潜藏地底的死亡女神'; // 咒术
      } else if (t(cid, T_法术) === 1) {
        god = '纯洁的神圣女神'; // 法术
      } else if (prev_job_val === 11) {
        god = '丰饶的大地女神'; // 巫女
      } else if (prev_job_val === 12) {
        god = '包容一切的大海女神'; // 聖女
      } else if (prev_job_val === 2) {
        god = '慈悲与救赎的圣母女神'; // 修女（修士/修女）
      } else if (prev_job_val === 29 || prev_job_val === 31) {
        god = '裁决与荣光的秩序之神'; // 苦行巡礼的圣武士 / 异端审判局的密探
      }
      // 信仰动摇度（2026-10-27 合并自云补丁）：只做显示档，不改任何判定
      const faith_state =
        faith >= 80 ? '虔诚坚定' : faith >= 50 ? '暗生迷茫' : faith >= 25 ? '濒临动摇' : '徒留空壳';
      s.hl(god);
      if (kojo) {
        s.addGobi(await gobi_koujo(1));
        s.add(`（信仰值：${faith}｜${faith_state}）」`);
      } else {
        s.add(`（信仰值：${faith}｜${faith_state}）]`);
      }
      era.print(s.take());

      // 堕落した場合、以前の信仰を冒涜する（プライド低い・冒涜者のみ）
      if (
        (t(cid, T_服从) === 1 || t(cid, T_淫乱_T) === 1) &&
        t(cid, T_种族) !== 9 &&
        (t(cid, T_低姿态) || t(cid, T_冒渎者))
      ) {
        const b = new Spans();
        b.add(kojo ? '「' : '[弃教：');
        let blasphemy = '';
        if (t(cid, T_咒术) === 1) {
          blasphemy = '潜藏地底的死亡女神是生性阴暗的变态母猪！'; // 呪術
        } else if (t(cid, T_法术) === 1) {
          blasphemy = '纯洁的神圣女神是骚浪贱婊子肉便器！'; // 法術
        } else if (t(cid, T_成为勇者前的生活) === 11) {
          blasphemy = '丰饶的大地女神是是用乳头自慰的母牛！'; // 巫女
        } else if (t(cid, T_成为勇者前的生活) === 12) {
          blasphemy = '包容一切的大海女神是把正太信者榨个干净的色情狂！'; // 聖女
        }
        b.hl(blasphemy);
        if (kojo) {
          b.addGobi(await gobi_koujo(1));
          b.add('」');
        } else {
          b.add('是这样吧]');
        }
        era.print(b.take());
      }
    }
  }

  // 妊娠适性（同族不育）
  if (t(cid, T_妊娠适性)) {
    const s = new Spans();
    if (kojo) {
      s.add(`「${self_call(cid)}`).hl('不能正常的怀孕');
      s.addGobi(await gobi_koujo(5));
      s.add('」');
    } else {
      s.add('[妊娠适性：').hl('只能异种族').add(']');
    }
    era.print(s.take());
  }

  // 所持金・借金（魔王 cid === 0 显示魔城金库 flag:10004）
  if (cid === 0) {
    const treasury = era.get('flag:10004') || 0;
    const prestige = era.get('exflag:99') || 0;
    const s = new Spans();
    if (kojo) {
      s.add('「魔城金库的储备么……');
      s.hl(
        treasury > 0
          ? `已有 ${treasury} G（魔界威望：${prestige}），足够扩建迷宫与打造刑具了`
          : `眼下尚且空虚（0 G|魔界威望：${prestige}），是时候派魔物与阶下囚去搜刮财宝了`,
      );
      s.add('」');
    } else {
      s.add(`[魔城金库：${treasury > 0 ? `${treasury} G` : '0 G（待敛财）'}][魔界威望：${prestige}]`);
    }
    era.print(s.take());
  } else {
    const money = cflag_of(cid, 580); // CFLAG:580 所持金
    const debt = cflag_of(cid, 582); // CFLAG:582 借金（负值）
    const s = new Spans();
    s.add(kojo ? '「身上的钱么……' : '[所持金：');
    if (money <= 0) {
      s.add('身无分文');
      if (kojo) s.addGobi(await gobi_koujo(5));
    } else {
      s.add(String(money));
      if (kojo) s.addGobi(await gobi_koujo(0));
    }
    if (debt < 0) {
      s.add(kojo ? '欠债……' : '][借金：');
      s.color(String(0 - debt), LIGHT_GREEN);
      if (kojo) s.addGobi(await gobi_koujo(5));
    }
    s.add(kojo ? '」' : ']');
    era.print(s.take());
  }

  // 常识改变系
  if (t(cid, 281) > 0 || t(cid, 283) > 0) {
    const s = new Spans();
    s.add(kojo ? '「肉便器经过洗脑之后、' : '[常识改变：');
    let flag = 0; // 跨战斗/日常两段连续使用的局部标志
    if (t(cid, 281) > 0) {
      s.add(kojo ? '战斗' : '【战斗】 ');
      s.hl(get_look_info(cid, KIND.COMMON_SENSE_BATTLE));
      flag = 1;
    }
    if (t(cid, 283) > 0) {
      if (kojo && flag > 0) {
        s.add('、');
      } else if (flag > 0) {
        s.add(' ');
      }
      s.add(kojo ? '日常' : '【日常】 ');
      s.hl(get_look_info(cid, KIND.COMMON_SENSE_DAILY));
      flag = 1;
    }
    if (kojo) {
      s.add(`方面完全被改变了，真是可怜的${self_call(cid)}`);
      s.addGobi(await gobi_koujo(1));
      s.add('」');
    } else {
      s.add(']');
    }
    era.print(s.take());
  }

  // 口上视角专属：按当前六档心理状态与好感度输出一句【当前心境自白】
  // （2026-10-27 合并自云补丁；只在口上视角打印，客观档案视角零输出）
  if (kojo && cid === 0) {
    const m = new Spans();
    m.add('【魔王霸业自白】').hl(
      '「漫长的封印不过是一场小憩。凡踏入这座地下城的勇者、圣女与宿敌，无论是肉体还是灵魂，终将成为本王霸业与后宫的基石。」',
    );
    era.print(m.take());
  } else if (kojo && cid !== 0) {
    const m = new Spans();
    if (excl_prof && excl_prof.self_intro && !is_fresh_invader) {
      // 专属角色与魔界眷属：输出贴合各自口癖与人设的独立心境独白
      m.add('【专属心境独白】').hl(excl_prof.self_intro[raw_tier] || excl_prof.self_intro[2]);
      era.print(m.take());
    } else if (excl_prof && excl_prof.self_intro && is_fresh_invader && cid === 24) {
      m.add('【专属心境独白】').hl(
        `「玛奥一定就被关在这座地下城深处……目前正在第 ${inv_floor} 层搜寻，不管挡路的是什么魔物，姐姐都绝对会把妹妹救回村子的！」`,
      );
      era.print(m.take());
    } else {
      // 原版随机勇者（及处于初次侵攻态的角色）：区分地下城侵攻讨伐态（state===2）与城内阶下囚态
      const fav = cflag_of(cid, 2);
      const trained = cflag_of(cid, 10);
      m.add('「现在的心境么……');
      if (is_invading) {
        if (tier === 2 && trained === 0) {
          m.hl(`正在地下城第 ${inv_floor} 层稳步推进，不将魔王讨伐绝不罢休`);
          m.addGobi(await gobi_koujo(2));
        } else if (tier <= 3) {
          m.hl(`既然再次杀进了地下城第 ${inv_floor} 层，这次绝不会再失手沦为阶下囚了`);
          m.addGobi(await gobi_koujo(2));
        } else {
          m.hl(`明明是以讨伐之名进入第 ${inv_floor} 层，心跳却一直在期待着与您重逢${heart(1)}`);
          m.addGobi(await gobi_koujo(1));
        }
      } else if (tier === 2) {
        m.hl(
          trained > 0
            ? '就算身体被您折腾了这么多次，我的心也绝不会向魔王屈服'
            : '哪怕身陷这座魔王城，我也绝不会忘记自己身为勇者的矜持',
        );
        m.addGobi(await gobi_koujo(2));
      } else if (tier === 3) {
        m.hl('明明告诉自己必须咬牙忍耐，可每次听见您的脚步声，心跳都会不受控制地乱掉');
        m.addGobi(await gobi_koujo(4));
      } else if (tier === 4) {
        m.hl('反抗的念头已经彻底消散了，如今只想乖乖听从您的每一道吩咐');
        m.addGobi(await gobi_koujo(0));
      } else if (tier === 5) {
        m.hl(
          fav >= 5000
            ? `能够留在魔王城陪伴在您身边，就是${self_call(cid)}此生最大的幸福${heart(1)}`
            : `不知不觉间，满脑子都装满了您的身影，再也离不开您了${heart(1)}`,
        );
        m.addGobi(await gobi_koujo(1));
      } else if (tier === 6) {
        m.hl(`这具身体早已被您开发得熟透，无时无刻不在渴求着您更激烈、更滚烫的疼爱${heart(1)}`);
        m.addGobi(await gobi_koujo(1));
      } else {
        m.hl(`从灵魂到每一寸肌肤都已是您的专属玩物，请永远尽情地支配${self_call(cid)}吧${heart(3)}`);
        m.addGobi(await gobi_koujo(1));
      }
      m.add('」');
      era.print(m.take());
    }
  }

  await look_info_love(cid);

  return 1;
}

/**
 * look_info 两段「来历」块的共用形状：前缀 + 取值 + 语尾口上 + 收尾符，
 * 落在同一条输出行上。
 * @param {number} cid 角色 ID
 * @param {boolean} kojo 是否口上视角
 * @param {[string, string]} prefix [口上视角前缀, 默认视角前缀]
 * @param {string} value 取到的文本（get_look_info）
 * @param {number} gobi 口上视角的 gobi_koujo 档位
 * @returns {Promise<void>}
 */
async function look_info_block(cid, kojo, prefix, value, gobi) {
  const s = new Spans();
  if (kojo) {
    s.add(`「${prefix[0]}`);
    s.hl(value);
    s.addGobi(await gobi_koujo(gobi));
    s.add('」');
  } else {
    s.add(prefix[1]);
    s.hl(value);
    s.add(']');
  }
  era.print(s.take());
}

/**
 * 前职业（TALENT:315）决定的口上档位。
 * @param {number} value TALENT:315
 * @returns {number} gobi_koujo 档位
 */
function look_info_job_gobi(value) {
  if (value === 8 || value === 12 || value === 19) return 1; // 貴族・聖女・軍人は誇らしい
  if (value === 5 || value === 20) return 4; // 妓女・奴隷は恥ずかしい
  if (value === 6) return 2; // 盗人は逆切れ
  if (value === 7 || value === 9) return 5; // 物乞い・貧民は情けなくなる
  return 0;
}

/**
 * 成为勇者的契机（TALENT:316）决定的口上档位。
 * @param {number} value TALENT:316
 * @returns {number} gobi_koujo 档位
 */
function look_info_reason_gobi(value) {
  if (value === 3 || value === 7 || value === 16 || value === 17) return 1; // 啓示・故郷・平和・正義
  if (value === 10 || value === 14) return 4; // 罪・仕方なく
  if (value === 8) return 2; // 復讐
  if (value === 2 || value === 13) return 5; // 金のため・命令
  return 0;
}

/**
 * 【2026-10-26 拍板 3A】DND 人物卡风格的【人物侧写/冒险者传闻】（纯代入感明文，不改存档与数值）。
 * 对 12 位专属女主提供贴合设定的专属传闻，对随机勇者/魔物/后代按种族+职阶+出身确定性拼装。
 * @param {number} cid 角色 ID
 * @returns {string}
 */
function build_dnd_rumor_line(cid) {
  const EXCLUSIVE_RUMORS = {
    0: '曾获不死之力而君临天下的古老魔王，在漫长封印破碎后重掌地下城与万魔军势，誓要将一切来犯的宿敌与圣女尽数折服于王座之下。',
    17: '来自地下城周边村落的红发少女，即便身处幽暗地牢也一直记挂着村里的亲姐姐。',
    20: '圣灵骑士团北之要塞的统领『红桃A』，对狂王一往情深，却不知自己只是一枚弃子。',
    21: '圣灵骑士团南之要塞的统领『黑桃A』，剑术凌厉、寡言少语，丰满的胸甲下藏着笨拙的温柔。',
    22: '圣灵骑士团东之要塞的统领『方片A』，出身富商名门的红发大小姐，自尊心极强、嘴硬心软。',
    23: '圣灵骑士团西之要塞的统领『梅花A』，博学多才的学者型骑士，随身带着一本从不离手的手记。',
    24: '为了寻找失踪的妹妹玛奥，独自提着旧剑与提灯闯入魔王地下城的淳朴农家姐姐。',
    31: '侍奉精灵古树的秘藏圣女，性情温婉虔诚，哪怕沦为阶下囚仍在暗自为族人祈祷。',
    32: '流淌着最古老纯正龙血的龙族皇女，身姿修长高挑却脾气火爆，习惯把每一笔恩怨都记在心里。',
    33: '被天界诸神选为下一任主神候补的高傲大天使，视下界生灵为蝼蚁，骨子里却极度渴求强者的征服。',
    34: '由狂王亲手培养的蓝发红眼影武者，长期作为他人的影子活着，几乎没有属于自己的主见。',
    35: '人间界王都备受宠爱的年幼公主，天真烂漫、不谙世事，哪怕身处魔界也把每天当成新奇的游戏。',
    37: '守候空旷魔王城四百九十八年的纯血上位魅魔女仆长，将城内一切事务打理得井井有条，实战经验却是一张白纸。',
  };
  if (EXCLUSIVE_RUMORS[cid]) return EXCLUSIVE_RUMORS[cid];
  const excl_prof = get_exclusive_profile(cid);
  if (excl_prof && excl_prof.rumor) return excl_prof.rumor;

  const race = get_look_info(cid, '种族12');
  const job = get_look_info(cid, '职业');
  const prev = get_look_info(cid, '成为勇者前的生活');
  const pers = get_look_info(cid, '性格');
  const FLAVORS = [
    `曾是${prev}的${race}${job}，以${pers}的作风在边境酒馆的冒险者名册上留有记录`,
    `出身于${prev}的${race}${job}，行囊里总是收着旧日旅途留下的纪念信物`,
    `在魔界边境活动的${pers}${race}${job}，据说踏上旅途前曾有过一段${prev}的经历`,
    `活跃于地城周边的${race}${job}，熟识她的人都知道她曾是位性情${pers}的${prev}`,
  ];
  return FLAVORS[cid % FLAVORS.length];
}

/**
 * look_info_love 的评分半：① 素质/能力/经验/刻印逐项给 MAIN_LOVE 打分；
 * ② 相互作用修正先落在 LOVE_POOL、再统一加上。
 *
 * **拆成两半是有意的（#389）**：旧写法把评分与显示写进同一个函数、返回值
 * 是常量 1，分值表在函数外无法观测，显示侧只暴露两个高度饱和的投影
 *（「>3 才显示」与「心形数 = 分值/5-1 封顶 6」）。散在上千行里的加減倍率
 * 若只能经这两个投影断言，改变 1-4 分的扰动全部不可见——把评分拆成一个
 * 纯函数、显示留给 look_info_love，是为了让每一条字面量都有直接的红线
 *（本文件所有其它函数同理：可测性优先于逐字搬移函数边界）。
 *
 * @param {number} cid 角色 ID
 * @returns {number[]} MAIN_LOVE:0..99（修正值适用后的分值表）
 */
function love_score(cid) {
  const like = t(cid, T_喜欢的东西); // TALENT:317
  const main = new Array(100).fill(0); // MAIN_LOVE
  const pool = new Array(100).fill(0); // LOVE_POOL

  main[LOVE.喜欢的东西] = 15; // 初期値（最初から好き）

  const race = t(cid, T_种族);
  const job = t(cid, T_成为勇者前的生活);
  const reason = t(cid, T_成为勇者的契机);
  // 陷落度只看爱慕(85)/淫乱(76)；CFLAG:0 是出售/助手资格，不能当陷落用
  const fall = t(cid, T_淫乱_T) ? 2 : t(cid, T_服从) ? 1 : 0;

  // 种族補正
  if (RACES_NOBLE.includes(race)) {
    main[LOVE.世界] += 1;
    main[LOVE.性交] -= 1;
    main[LOVE.卖淫] -= 1;
    main[LOVE.夫] += 1;
    main[LOVE.恋人] += 1;
    main[LOVE.獣姦] -= 1;
  } else if (RACES_EVIL.includes(race)) {
    main[LOVE.世界] -= 1;
    main[LOVE.性交] += 1;
    main[LOVE.卖淫] += 1;
    main[LOVE.夫] -= 1;
    main[LOVE.恋人] -= 1;
  } else if (race === 2) {
    main[LOVE.世界] -= 1;
    main[LOVE.夫] += 1;
    main[LOVE.恋人] += 1;
    main[LOVE.新夫] += 1;
    main[LOVE.野良犬] += 1;
    main[LOVE.獣姦] += 1;
  } else if (RACES_FALLEN.includes(race)) {
    main[LOVE.世界] -= 2;
    main[LOVE.性交] += 2;
    main[LOVE.卖淫] += 2;
    main[LOVE.夫] -= 2;
    main[LOVE.恋人] -= 1;
  }

  // 元の職業補正
  if (job === 2 || job === 12) {
    main[LOVE.世界] += 3;
    main[LOVE.自慰] -= 1;
    main[LOVE.性交] -= 1;
    main[LOVE.卖淫] -= 1;
    main[LOVE.奉仕] += 1;
  } else if (job === 5) {
    main[LOVE.性交] += 2;
    main[LOVE.卖淫] += 2;
  } else if (job === 6) {
    main[LOVE.世界] -= 2;
    main[LOVE.奉仕] -= 1;
  } else if (job === 7 || job === 9) {
    main[LOVE.世界] += 1;
  } else if (job === 8) {
    main[LOVE.性交] -= 1;
    main[LOVE.卖淫] -= 1;
    main[LOVE.コンプレックス] += 1;
  } else if (job === 11) {
    main[LOVE.性交] -= 2;
  } else if (job === 21) {
    main[LOVE.性交] += 1;
    main[LOVE.卖淫] -= 1;
    main[LOVE.夫] += 2;
  }

  // 理由補正
  if (reason === 2 || reason === 11) {
    main[LOVE.世界] -= 1;
    main[LOVE.卖淫] += 1;
  } else if (reason === 16 || reason === 17) {
    main[LOVE.世界] += 3;
    main[LOVE.奉仕] += 1;
  }

  // 喜欢的东西補正
  if (like === 4) {
    main[LOVE.恋人] += 3;
  } else if (like === 5) {
    main[LOVE.世界] -= 1;
    main[LOVE.卖淫] += 1;
  } else if (like === 8 && t(cid, T_人妻)) {
    main[LOVE.夫] += 3;
  } else if (like === 8 && t(cid, T_恋母情结)) {
    main[LOVE.母] += 3;
  } else if (like === 8 && t(cid, T_恋父情结)) {
    main[LOVE.父] += 3;
  } else if (like === 9 || like === 10) {
    main[LOVE.世界] += 1;
  } else if (like === 12) {
    main[LOVE.野良犬] += 1;
    main[LOVE.獣姦] += 1;
  }

  // 陥落度合い
  if (fall === 1) {
    main[LOVE.你] += 1;
    main[LOVE.世界] -= 1;
    main[LOVE.コンプレックス] += 1;
  } else if (fall === 2) {
    main[LOVE.你] += 2;
    main[LOVE.世界] -= 2;
    main[LOVE.コンプレックス] += 2;
  } else {
    main[LOVE.你] -= 1;
    main[LOVE.世界] += 1;
    main[LOVE.コンプレックス] -= 1;
  }

  // 素質による補正（各素質が独立に効く）
  if (t(cid, T_淫乱_T)) {
    main[LOVE.你] -= 1;
    main[LOVE.世界] -= 5;
    main[LOVE.コンプレックス] += 5;
  }
  if (t(cid, T_服从)) {
    main[LOVE.你] += 10;
    main[LOVE.世界] -= 5;
  }
  if (t(cid, T_处女)) main[LOVE.V性感] -= 60;
  if (t(cid, T_童贞)) {
    main[LOVE.自ペニス] -= 1;
    main[LOVE.自慰] += 1;
  }
  if (t(cid, 9)) {
    // 崩坏
    main[LOVE.你] -= 3;
    main[LOVE.世界] -= 60;
    main[LOVE.自慰] += 3;
    main[LOVE.性交] += 3;
    main[LOVE.卖淫] += 3;
    main[LOVE.精液] += 3;
    main[LOVE.露出] += 3;
    main[LOVE.夫] += 3;
    main[LOVE.恋人] += 3;
    main[LOVE.新夫] += 3;
    main[LOVE.コンプレックス] += 3;
    main[LOVE.野良犬] += 1;
    main[LOVE.獣姦] += 1;
  }
  if (t(cid, T_好奇心)) main[LOVE.コンプレックス] += 1;
  if (t(cid, T_保守的)) {
    main[LOVE.卖淫] -= 1;
    main[LOVE.コンプレックス] -= 1;
  }
  if (t(cid, T_看重贞操)) {
    main[LOVE.性交] -= 1;
    main[LOVE.卖淫] -= 1;
    main[LOVE.コンプレックス] -= 1;
  }
  if (t(cid, T_看轻贞操)) {
    main[LOVE.性交] += 1;
    main[LOVE.卖淫] += 1;
    main[LOVE.コンプレックス] += 1;
  }
  if (t(cid, T_害羞)) main[LOVE.露出] += 1;
  if (t(cid, T_不知羞耻)) main[LOVE.露出] -= 1;
  if (t(cid, T_害怕疼痛)) main[LOVE.受虐] += 1;
  if (t(cid, T_喜欢精液)) main[LOVE.精液] += 10;
  if (t(cid, T_漏尿癖)) main[LOVE.露出] += 1;
  if (t(cid, T_容易自慰)) main[LOVE.自慰] += 1;
  if (t(cid, T_自慰狂)) {
    main[LOVE.C性感] += 3;
    main[LOVE.自慰] += 3;
  }
  if (t(cid, T_性爱狂)) {
    main[LOVE.V性感] += 3;
    main[LOVE.性交] += 3;
  }
  if (t(cid, T_尻穴狂)) {
    main[LOVE.A性感] += 3;
    main[LOVE.自慰] += 1;
    main[LOVE.性交] += 1;
  }
  if (t(cid, T_弄乳狂)) {
    main[LOVE.B性感] += 3;
    main[LOVE.自慰] += 3;
  }
  if (t(cid, T_倒错的)) {
    main[LOVE.同性愛] += 1;
    main[LOVE.受虐] += 1;
    main[LOVE.施虐] += 1;
    main[LOVE.露出] += 1;
    main[LOVE.コンプレックス] += 1;
    main[LOVE.野良犬] += 1;
    main[LOVE.獣姦] += 1;
  }
  // 双性恋
  if (t(cid, T_双性恋)) {
    main[LOVE.同性愛] += 1;
  }
  if (t(cid, T_施虐狂)) main[LOVE.施虐] += 10;
  if (
    t(cid, T_受虐狂) &&
    ((era.get(`exp:${cid}:59`) || 0) > 0 ||
      t(cid, T_服从) !== 0 ||
      t(cid, T_淫乱_T) !== 0 ||
      abl_of(cid, 21) >= 2)
  ) {
    main[LOVE.受虐] += 10;
  }
  if (t(cid, T_露出狂)) main[LOVE.露出] += 10;
  if (t(cid, T_阴蒂钝感)) main[LOVE.C性感] -= 1;
  if (t(cid, T_阴蒂敏感)) main[LOVE.C性感] += 1;
  if (t(cid, T_私处钝感)) main[LOVE.V性感] -= 1;
  if (t(cid, T_私处敏感)) main[LOVE.V性感] += 1;
  if (t(cid, T_肛门钝感)) main[LOVE.A性感] -= 1;
  if (t(cid, T_肛门敏感)) main[LOVE.A性感] += 1;
  if (t(cid, T_乳房钝感)) main[LOVE.B性感] -= 1;
  if (t(cid, T_乳房敏感)) main[LOVE.B性感] += 1;
  if (t(cid, T_扶她) || t(cid, T_男人)) main[LOVE.自ペニス] += 1;
  if (t(cid, T_动物耳朵)) main[LOVE.獣姦] += 1;
  if (t(cid, T_母乳体质)) main[LOVE.B性感] += 1;
  if (t(cid, T_早泄) && (t(cid, T_扶她) || t(cid, T_男人))) {
    main[LOVE.自ペニス] -= 1;
  }
  // 牝犬
  if (t(cid, T_牝犬)) {
    main[LOVE.野良犬] += 3;
    main[LOVE.獣姦] += 3;
  }
  if (t(cid, T_恋母情结)) main[LOVE.母] += 10;
  if (t(cid, T_恋父情结)) main[LOVE.父] += 10;
  if (t(cid, T_萝莉控)) main[LOVE.少女] += 10;
  if (t(cid, T_正太控)) main[LOVE.少年] += 10;
  if (t(cid, T_从不自慰)) main[LOVE.自慰] -= 60;
  if (t(cid, T_绝不侍奉)) main[LOVE.奉仕] -= 60;
  if (t(cid, T_人妻)) main[LOVE.夫] += 3;
  if (t(cid, T_妓女)) main[LOVE.卖淫] += 1;
  if (t(cid, T_倾城)) main[LOVE.卖淫] += 2;
  if (t(cid, T_肉便器)) {
    main[LOVE.世界] -= 1;
    main[LOVE.性交] += 1;
    main[LOVE.卖淫] += 1;
    main[LOVE.夫] -= 1;
    main[LOVE.恋人] -= 1;
  }
  if (t(cid, T_淫核)) main[LOVE.C性感] += 3;
  if (t(cid, T_淫壶)) main[LOVE.V性感] += 3;
  if (t(cid, T_淫肛)) main[LOVE.A性感] += 3;
  if (t(cid, T_淫乳)) main[LOVE.B性感] += 3;
  if (t(cid, T_私处封印)) main[LOVE.V性感] -= 3;
  if (t(cid, T_狂王俘虏)) {
    main[LOVE.你] -= 10;
    main[LOVE.狂王] += 30;
  }

  // 能力による補正（前半四行は無条件）
  main[LOVE.C性感] += abl_of(cid, 0);
  main[LOVE.B性感] += abl_of(cid, 1);
  main[LOVE.V性感] += abl_of(cid, 2);
  main[LOVE.A性感] += abl_of(cid, 3);
  if (t(cid, T_服从) && !t(cid, T_狂王俘虏)) {
    // 顺从（愛の場合）
    main[LOVE.你] += abl_of(cid, 10) * 3;
  }
  if (t(cid, T_淫乱_T)) {
    // 欲望（淫乱の場合）
    main[LOVE.コンプレックス] += abl_of(cid, 11) * 3;
  }
  if (abl_of(cid, 13)) main[LOVE.奉仕] += abl_of(cid, 13) + abl_of(cid, 12);
  if (abl_of(cid, 14)) main[LOVE.性交] += abl_of(cid, 14) + abl_of(cid, 12);
  main[LOVE.奉仕] += abl_of(cid, 16);
  main[LOVE.露出] += abl_of(cid, 17);
  main[LOVE.施虐] += abl_of(cid, 20);
  main[LOVE.受虐] += abl_of(cid, 21);
  main[LOVE.同性愛] += abl_of(cid, 22);
  main[LOVE.同性愛] += abl_of(cid, 23);
  main[LOVE.性交] += abl_of(cid, 30) * 3;
  main[LOVE.自慰] += abl_of(cid, 31) * 3;
  main[LOVE.精液] += abl_of(cid, 32) * 3;
  main[LOVE.同性愛] += abl_of(cid, 33) * 3;
  main[LOVE.卖淫] += abl_of(cid, 37) * 3;
  main[LOVE.獣姦] += abl_of(cid, 39) * 3;

  // 経験補正：每组自带两个档位（第 3/4 列），>0 → +1 七组共用。
  // 肛门快乐经验单独用 >200 / >80，其余六组用 >100 / >30——逐组写死，
  // 不是一处常量。
  for (const [exp_idx, target, hi, mid] of [
    [E_精饮绝顶经验, LOVE.精液, 100, 30],
    [E_侍奉快乐经验, LOVE.奉仕, 100, 30],
    [E_爱情经验, LOVE.你, 100, 30],
    [E_被虐快乐经验, LOVE.受虐, 100, 30],
    [E_肛门快乐经验, LOVE.A性感, 200, 80],
    [E_施虐快乐经验, LOVE.施虐, 100, 30],
    [E_营业爱情经验, LOVE.卖淫, 100, 30],
  ]) {
    const v = exp_of(cid, exp_idx);
    if (v > hi) main[target] += 3;
    else if (v > mid) main[target] += 2;
    else if (v > 0) main[target] += 1;
  }

  // 新しい夫ボーナス / 恋人ボーナス
  main[LOVE.新夫] += Math.trunc(cflag_of(cid, 602) / 3);
  main[LOVE.恋人] += Math.trunc(cflag_of(cid, 607) / 3);

  // 刻印
  main[LOVE.コンプレックス] += mark_of(cid, M_快乐刻印) * 3;
  main[LOVE.你] -= mark_of(cid, M_反抗刻印) * 5;

  // 相互作用
  if (main[LOVE.母]) pool[LOVE.母] += main[LOVE.コンプレックス];
  if (main[LOVE.父]) pool[LOVE.父] += main[LOVE.コンプレックス];
  if (main[LOVE.少女]) pool[LOVE.少女] += main[LOVE.コンプレックス];
  if (main[LOVE.少年]) pool[LOVE.少年] += main[LOVE.コンプレックス];
  if (like === 12) {
    // 可愛い動物好きなボーナス（野良犬・獣姦が加算）
    pool[LOVE.喜欢的东西] += Math.trunc(main[LOVE.野良犬] / 3);
    pool[LOVE.喜欢的东西] += Math.trunc(main[LOVE.獣姦] / 3);
  }
  pool[LOVE.野良犬] += Math.trunc(main[LOVE.獣姦] / 2); // 獣姦好きは野良犬も好き
  pool[LOVE.夫] -= Math.trunc(main[LOVE.新夫] / 3); // 新しい夫の方がいいの…

  for (let i = 0; i < 100; i += 1) main[i] += pool[i]; // 修正値適用

  return main;
}

/**
 * look_info_love：喜欢的东西的评分、排序与显示。
 *
 * 评分在 love_score（见其头注）；本函数做 ③ 排序（降序取前 30、同值按
 * 添字序）与 ④ 显示（每项心形数 = 分值/5 - 1，封顶 6）。
 *
 * @param {number} cid 角色 ID
 * @returns {Promise<number>} 恒 1（计数行之后返回）
 */
async function look_info_love(cid) {
  // 魔王本人（未与勇者发生灵魂互换时）展示专属霸主嗜好与野心，避免出现「拯救万民/魔王大人/将来的老公」等奴隶词条
  if (cid === 0 && t(0, T_成为勇者前的生活) === 0) {
    const kojo = kojo_view();
    era.print(kojo ? '「本王中意的事物么……' : '[喜欢的东西]');
    const lv = cflag_of(0, 9);
    const treasury = era.get('flag:10004') || 0;
    const prestige = era.get('exflag:99') || 0;
    const tech = abl_of(0, 12);
    const sadism = abl_of(0, 20);
    const added = (era.getAddedCharacters && era.getAddedCharacters()) || [];
    const fallen_cnt = added.filter(
      (id) => id > 0 && ((era.get(`talent:${id}:85`) || 0) === 1 || (era.get(`talent:${id}:76`) || 0) === 1),
    ).length;
    const maou_likes = [
      ['调教与支配阶下囚', Math.min(6, 2 + Math.trunc(tech / 2))],
      ['征服四界与扩建迷宫', Math.min(6, 2 + Math.trunc((prestige + lv * 2) / 60))],
      ['充盈的魔城金库与秘宝', Math.min(6, 1 + Math.trunc(treasury / 10000))],
      ['折服高傲勇者与圣女', Math.min(6, 2 + Math.trunc(sadism / 2))],
      ['后宫魔妃的侍寝温存', Math.min(6, 1 + fallen_cnt)],
    ];
    const s = new Spans();
    s.add('　');
    for (const [label, h_cnt] of maou_likes) {
      s.add(label);
      if (h_cnt > 0) s.add(heart(h_cnt));
      s.add('　');
    }
    s.add(kojo ? '」 ' : ' ');
    era.print(s.take());
    era.print(`[共${maou_likes.length}个喜欢的东西]`);
    return 1;
  }
  const lover = cflag_of(cid, 606); // LOVER = CFLAG:606 的读取点移到显示侧
  const main = love_score(cid);
  const sort = new Array(100).fill(0); // LOVE_SORT

  // ソート（降順に最大 30 件。同値は添字順）
  let top = -9999; // LOCAL
  for (let i = 0; i < 100; i += 1) {
    if (top < main[i]) top = main[i];
  }
  let count = 0; // LOVE_COUNT
  let guard = 0; // LOCAL:1 無限ループ避け
  let next_top = -9999; // LOCAL:2
  while (count < LOVE_SORT_MAX) {
    for (let id = 0; id < 100; id += 1) {
      if (top === main[id]) {
        sort[count] = id; // リストにIDを記憶
        count += 1; // 順位を進める
      } else if (main[id] < top && main[id] > next_top) {
        next_top = main[id];
      }
    }
    top = next_top;
    next_top = -9999;
    guard += 1;
    if (guard > 100) break; // 防无限循环的上界
  }

  // 各種表示の前置き
  era.print(kojo_view() ? '「喜欢的东西是……' : '[喜欢的东西]'); // 两种视角的引子

  // 本体
  const s = new Spans();
  s.add('　');
  let shown = 0; // LOVE_NUM
  const lover_names = require('#/dungeon/dungeon-lovers').LOVER_NAMES;
  for (let rank = 0; rank < LOVE_SORT_MAX; rank += 1) {
    const id = sort[rank]; // LOVE_ID = LOVE_SORT:LOVE_COUNT
    if (main[id] <= LOVE_SHOW_MIN) continue;
    let text = null;
    if (id === 0) {
      const base = love_like_base(cid);
      if (!base.matched) continue; // 未命中即跳过
      text = base.printed;
    } else if (id === 1) {
      text = '魔王大人';
    } else if (id === 2) {
      text = '拯救万民';
    } else if (id === 3) {
      text = '肉棒';
    } else if (id === 4) {
      text = '勃起';
    } else if (id === 10) {
      text = t(cid, T_男人) ? '被玩弄阴茎' : '被弄阴蒂';
    } else if (id === 11) {
      if (t(cid, T_男人)) continue; // 男性无此项
      text = '被弄小穴';
    } else if (id === 12) {
      text = '被弄菊穴';
    } else if (id === 13) {
      text = '被弄乳房';
    } else if (id === 20) {
      text = '手淫';
    } else if (id === 21) {
      text = '做爱';
    } else if (id === 22) {
      text = '卖淫';
    } else if (id === 30) {
      text = '侍奉';
    } else if (id === 31) {
      text = '精液';
    } else if (id === 32) {
      text = t(cid, T_男人) ? '断背行为' : '百合行为';
    } else if (id === 33) {
      text = '被人虐待';
    } else if (id === 34) {
      text = '虐待别人';
    } else if (id === 35) {
      text = '露出身体';
    } else if (id === 40) {
      text = t(cid, T_男人) ? '伴侣' : '丈夫';
    } else if (id === 41) {
      text = t(cid, T_男人) ? '现在的伴侣' : '现在的丈夫';
    } else if (id === 42) {
      // 恋人（四支）
      if (lover === 0 && t(cid, T_男人)) {
        text = '将来的伴侣';
      } else if (lover === 0) {
        text = t(0, T_男人) ? '将来的老公' : '将来的伴侣';
      } else if (lover === 200) {
        text = '恋人';
      } else {
        const name = lover_names.get(lover) ?? '';
        text = `恋人的${name === '' ? '' : name.padEnd(14, '　')}`;
      }
    } else if (id === 50) {
      continue; // コンプレックスは強化ソースなので表示はしない
    } else if (id === 51) {
      text = main[LOVE.コンプレックス] > 6 ? '人妻' : '妈妈';
    } else if (id === 52) {
      text = main[LOVE.コンプレックス] > 6 ? '中年大叔' : '爸爸';
    } else if (id === 53) {
      text = main[LOVE.コンプレックス] > 6 ? '萝莉的小穴' : '小女孩';
    } else if (id === 54) {
      text = main[LOVE.コンプレックス] > 6 ? '正太的阴茎' : '美少年';
    } else if (id === 60) {
      text = main[LOVE.コンプレックス] > 6 ? '野狗大人' : '狗';
    } else if (id === 61) {
      text = main[LOVE.コンプレックス] > 6 ? '和野兽交配' : '可爱的东西';
    } else if (id === 62) {
      text = '狂王大人';
    } else {
      continue; // 未登记的档跳过
    }
    s.add(text);
    // 5 個ごとに金红桃が一つずつ増える（上限 6 個）
    let hearts = Math.trunc(main[id] / 5) - 1;
    if (hearts > LOVE_HEART_MAX) hearts = LOVE_HEART_MAX;
    if (hearts > 0) s.add(heart(hearts));
    s.add('　'); // 間の空白
    shown += 1; // 好きな数を増やす
    if (shown % LOVE_PER_ROW === 0) {
      // 改行：行末补一个空格后换行，新行以全角空格开头。原先写成
      // era.print(s.take()) + era.println()——era.println 是**多打一个空行**，
      // 这里只要换行（#570 返工）。
      s.add(' ');
      era.print(s.take());
      s.add('　');
    }
  }
  // 收尾：语尾与「」 」接在最后一项的同一个输出行上（#570 返工——原先
  // 单开一行，引擎实测语尾跑到物品行外；只有刚好满 6 项换行时，它才落在新行的
  // 全角空格后面，这里由 s 的当前状态自然承接）
  if (kojo_view()) {
    if (s.parts.length > 0 && shown % LOVE_PER_ROW !== 0) {
      const lastPart = s.parts[s.parts.length - 1];
      if (lastPart.content === '　') {
        s.parts.pop();
      }
    }
    s.add(`${await gobi_koujo(1)}」 `); // 喜び语尾 + PRINTL 」 同一行
  } else {
    s.add(' '); // 物品行末尾补一个空格后换行
  }
  era.print(s.take());
  era.print(`[共${shown}个喜欢的东西]`);

  return 1;
}

module.exports = {
  look_set,
  look_clear,
  look_info,
  look_info_love,
  love_score,
  love_like_base,
};

require('#/system/event-bus-lite').register_handler('chara:look_set', look_set);
