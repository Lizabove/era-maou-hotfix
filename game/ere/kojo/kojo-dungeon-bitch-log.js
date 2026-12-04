/**
 * @file 地下城卖春日志与文本函数（issue #185，H16）：卖春记录与日志
 * 分支十一个函数的移植。卖春主流程（ere/kojo/kojo-dungeon-bitch.js，#184）的
 *
 * DUNGEON_SEX_LOG / DUNGEON_ANAL_LOG / DUNGEON_LES_LOG 三个客台词函数
 * 没有任何活调用方（唯一调用点所在的分支自身不可达），不移植。
 * == 文本 ==
 *
 * 口上正文统一为简体（issue #60 的归一表决定），新增文本受
 * tools/lang-check.js 检查。
 *
 * 一行输出的拼接：旧引擎的无后缀 PRINTFORM/PRINT 不换行，连续多段输出
 * 拼成一条显示行，末段带 W/L 的语句才收行。本文件把同一显示行的多段
 * 合成一条输出语句，函数内的注释只标「拼成一行：…」的段落构成。
 *
 * == GET_LOOK_INFO ==
 *
 * `%GET_LOOK_INFO(ARG, "头发颜色")%` 是旧引擎 LOOK 的式中函数。本文件
 * 的 FS_BITCH "LOOKS" 用到其中 7 个 kind。**#389 起该函数的真身在
 * ere/chara/look-info.js（整函数迁入），本文件改为 require**——#185 时期
 * 那份 11 个 kind 的子集实现已随 #389 搬走，全项目只剩一份（调用面不留
 * 两份，见该文件头）。
 *
 * == 随机源 ==
 *
 * 与 kojo-dungeon-bitch.js 同款：每个函数接受可选的 rand 参数（[0, n)
 * 整数，缺省均匀随机），测试注入定值序固定随机分支。PRINTDATAL 随机选一
 * 即 `cands[rand(cands.length)]`。
 */

const era = require('#/era-electron');
const { get_look_info } = require('#/chara/look-info'); // #389 起真身（本文件曾是它的子集实现）
const { chara_callname } = require('#/utils/callname-utils');

/** 默认随机源（[0, n) 整数）；测试注入定值序 */
const default_rand = (n) => Math.floor(Math.random() * n);

/** 角色的显示名（%SAVESTR:ARG% 的等价物） */
const name_of = (cid) => chara_callname(cid);

/**
 * 经验名（%EXPNAME:idx% 的等价物；引擎静态表 exp 的列名）。
 * width 对齐源 %EXPNAME:LCOUNT, 16, RIGHT%（宽度对齐参数，见 page-info-exp
 * 的 SUBSTRING 处理；本文件不参与对齐）。
 * @param {number} idx 经验下标
 * @returns {string}
 */
function expname(idx) {
  return era.get(`expname:${idx}`) ?? '';
}

/**
 * 点数名（%PALAMNAME:idx% 的等价物；引擎静态表 palam 的列名）。
 * @param {number} idx 点数下标
 * @returns {string}
 */
function palamname(idx) {
  return era.get(`palamname:${idx}`) ?? '';
}

/**
 * FS_BITCH（#FUNCTIONS 返回字符串）：卖春用各种文字列取得函数。
 *
 * 分档：
 *   "PLAY"     玩法内容（1-7 → HAND/ORAL/LES/ANAL/SEX/ANIMAL/SELF）
 *   "PLAYNAME" 玩法显示名（1-7 → 手淫奉侍/…）
 *   "TOWN_MAN"/"TOWN_GIRL"  街中客名（1-5）
 *   "DUNGEON_MAN"/"DUNGEON_GIRL" 地下城客名（1-5）
 *   "LOOKS"    本人描写（随机覆盖式外貌/性格串，DICE = 2）
 *
 * @param {string} type 分档名
 * @param {number} arg 角色 ID（LOOKS 用）或序号（其余分档）
 * @param {(n: number) => number} [rand] RAND 随机源
 * @returns {string}
 */
function fs_bitch(type, arg, rand = default_rand) {
  const rand_n = rand;
  switch (type) {
    case 'PLAY': {
      // 数値→プレイ内容変換
      const map = {
        1: 'HAND',
        2: 'ORAL',
        3: 'LES',
        4: 'ANAL',
        5: 'SEX',
        6: 'ANIMAL',
        7: 'SELF',
      };
      const v = map[arg];
      if (!v) {
        throw new Error(`未知参数{${arg}}`); // THROW 未知参数{ARG}
      }
      return v;
    }
    case 'PLAYNAME': {
      // 表示用
      const map = {
        1: '手淫奉侍',
        2: '口交奉侍',
        3: '百合奉侍',
        4: '肛交奉侍',
        5: '性交奉侍',
        6: '兽交奉侍',
      };
      const v = map[arg];
      if (!v) {
        throw new Error('未知参数'); // GOTO ERROR_ARG → THROW
      }
      return v;
    }
    case 'TOWN_MAN': {
      const map = {
        1: '村民',
        2: '冒险者',
        3: '村里少年',
        4: '街边暴发户',
        5: '奸商',
      };
      const v = map[arg];
      if (!v) {
        throw new Error('未知参数');
      }
      return v;
    }
    case 'TOWN_GIRL': {
      const map = {
        1: '主妇',
        2: '女冒险者',
        3: '女乞丐',
        4: '隐藏身份的贵妇',
        5: '艺伎',
      };
      const v = map[arg];
      if (!v) {
        throw new Error('未知参数');
      }
      return v;
    }
    case 'DUNGEON_MAN': {
      const map = {
        1: '兽人',
        2: '魔族男人',
        3: '魔族少年',
        4: '魔族暴发户',
        5: '妖精商人',
      };
      const v = map[arg];
      if (!v) {
        throw new Error('未知参数');
      }
      return v;
    }
    case 'DUNGEON_GIRL': {
      const map = {
        1: '淫魔',
        2: '魔族女人',
        3: '妖精的女乞丐',
        4: '魔族的贵妇人',
        5: '魔族的女祭司',
      };
      const v = map[arg];
      if (!v) {
        throw new Error('未知参数');
      }
      return v;
    }
    case 'LOOKS': {
      // 本人の描写。DICE = 2，随机覆盖式：每个 SIF 以 RAND:DICE == 0
      // 的概率把 LOCALS 换成候选串（一次都没覆盖则保留初始头发颜色串）。
      let locals = `${get_look_info(arg, '头发颜色')}的`;
      const overwrite = (cond, text) => {
        if (cond && rand_n(2) === 0) {
          locals = text;
        }
      };
      overwrite(t(arg, 253), '小麦色的');
      overwrite(t(arg, 255), '白皙的');
      overwrite(t(arg, 310) === 1, '白虎的');
      overwrite(t(arg, 310) > 150, '阴毛浓密的');
      overwrite(t(arg, 313) === 7, '毛躁的');
      overwrite(t(arg, 313) === 9, '翻白眼');
      overwrite(t(arg, 313) === 10, '歪头');
      overwrite(t(arg, 313) === 11, '忧郁的样子');
      overwrite(t(arg, 313) === 14, '鼓腮的');
      overwrite(t(arg, 313) === 18, '慵懒的');
      overwrite(t(arg, 313) === 19, '不高兴的');
      overwrite(t(arg, 305) === 7, '严厉的眼神');
      overwrite(t(arg, 312) === 10, '手指漂亮的');
      overwrite(t(arg, 312) === 13, '腰身纤细的');
      overwrite(t(arg, 312) === 14, '臀部美形的');
      overwrite(t(arg, 312) === 15, '双腿修长的');
      overwrite(t(arg, 312) === 22, '艳丽头发的');
      overwrite(t(arg, 312) === 23, '臀部丰满的');
      overwrite(t(arg, 312) === 25, '虎牙可爱的');
      overwrite(t(arg, 315) === 8, '元贵族');
      overwrite(t(arg, 315) === 12, '元圣女');
      overwrite(t(arg, 204), '肉便器');
      overwrite(t(arg, 99), '高大的');
      overwrite(t(arg, 100), '矮小的');
      overwrite(t(arg, 256), '脸色不好的');
      overwrite(t(arg, 21) || t(arg, 22), '假正经的');
      overwrite(t(arg, 35), '害羞的');
      overwrite(t(arg, 15) || t(arg, 16), '任性的');
      overwrite(t(arg, 17), '笑容卑屈的');
      overwrite(t(arg, 12), '笑容灿烂的');
      overwrite(t(arg, 10) || t(arg, 26), '要哭了似的');
      overwrite(t(arg, 23) || t(arg, 25), '开朗的');
      overwrite(t(arg, 73), '水性杨花的');
      // `SIF CFLAG:ARG:509 == 1`——**CFLAG 不是 TALENT**。#389 返工勘误：
      // 这里原先读 `t(arg, 509)`（talent），而 509 在 yml/Talent.yml 里不存在、
      // 全库无人写，这一行因此永不触发；真身是 dungeon-room.js 写入的
      // 「迷惑状態」（下轮 WALK 归零）
      overwrite((era.get(`cflag:${arg}:509`) || 0) === 1, '迷路的');
      // INRANGE(ABL:ARG:37, 1, 3)
      overwrite(
        (era.get(`abl:${arg}:37`) || 0) >= 1 &&
          (era.get(`abl:${arg}:37`) || 0) <= 3,
        '卖身寻欢的',
      );
      overwrite(
        (era.get(`abl:${arg}:30`) || 0) === 10,
        '无法想象没有肉棒的生活的',
      );
      overwrite(
        (era.get(`abl:${arg}:31`) || 0) === 10,
        '一有空就不自觉地自慰的',
      );
      overwrite(
        (era.get(`abl:${arg}:32`) || 0) === 10,
        '变得非常喜欢腥臭精液的',
      );
      overwrite((era.get(`abl:${arg}:33`) || 0) === 10, '渴望侵犯女性的');
      overwrite(
        (era.get(`abl:${arg}:37`) || 0) === 10,
        '随时随地的渴望着Sexy，变成了欲望的俘虏',
      );
      // 陥落済みである
      if (t(arg, 76)) {
        locals += '好色的';
      } else if (t(arg, 85)) {
        locals += '背叛的';
      }
      // %GET_LOOK_INFO(ARG, "种族")%的%SAVESTR:ARG%
      locals += `${get_look_info(arg, '种族')}的${name_of(arg)}`;
      return locals;
    }
    default:
      throw new Error(`未知的TYPE${type}`); // THROW 未知的TYPE%TYPE%
  }
}

/** FS_BITCH 里 LOOKS 用的素质读取助手（带 || 0 缺省处理） */
function t(cid, idx) {
  return era.get(`talent:${cid}:${idx}`) || 0;
}

/**
 * FS_LOG_BITCH（#FUNCTIONS 返回字符串）：卖春ログ表示文字列。
 *
 * 把客数/次数按序号拼成「N人的%FS_BITCH(TYPE, N)%」串，逗号分隔。
 *
 * @param {string} type 分档（客种类或 "PLAYNAME"）
 * @param {...number} counts 各序号的出现次数（ARG:1..ARG:5）
 * @returns {string}
 */
function fs_log_bitch(type, ...counts) {
  let locals = '';
  const name_fn =
    type === 'PLAYNAME'
      ? (n) => fs_bitch('PLAYNAME', n)
      : (n) => fs_bitch(type, n);
  for (let lcount = 1; lcount <= 5; lcount += 1) {
    const count = counts[lcount - 1];
    if (!count) {
      continue; // CONTINUE
    }
    if (locals.length > 0) {
      locals += '、';
    }
    locals += `${count}人的${name_fn(lcount)}`;
  }
  return locals;
}

/**
 * GETBIT 等价物（CHECK 位测试）。
 * @param {number} bits 位集合
 * @param {number} n 位号
 * @returns {number} 0/1
 */
function getbit(bits, n) {
  return (bits >> n) & 1;
}

/**
 * LOG_TRY_BITCH：卖春直前の文章（还没开始、正否回数不明）。
 *
 * 整个函数的输出**是一整行**（#600）：首段是 %FS_BITCH("LOOKS", ARG)%（本人描写），
 * 中段按场所（DUNGEON/其他=TOWN）与角色状态拼「无法压抑自己的性欲，」等片段，
 * 末段「考虑着出卖肉体的事。」是 PRINTFORMW（换行等待）——所以整函数只输出
 * 一条 `printAndWait`，片段由分支取值表达式在两段之间拼出。
 *
 * 注意与 H15 的 FI_TRY_BITCH（玩法抽选，返回玩法号）**不同函数**：
 * 本函数只输出文本、不改状态、无返回值；FI_TRY_BITCH 只返回玩法号、
 * 不输出（测试区分两者，见 test/kojo-dungeon-bitch-log.test.js）。
 *
 * @param {number} arg 角色 ID
 * @param {string} place "DUNGEON" | "TOWN"（源参数 PLACE）
 * @returns {Promise<void>}
 */
async function log_try_bitch(arg, place) {
  // 拼成一行：无后缀 PRINTFORM 连续不换行，末行 PRINTFORMW 才收行。
  // 各分支都是这一行上的片段——DUNGEON 的侵入中链（侵攻中的勇者、
  // 卖春指示）与 TOWN 的卖淫中毒か淫乱——条件提到语句外当取值、
  // 片段文本留在输出语句里。
  const cflag1 = era.get(`cflag:${arg}:1`) || 0;
  const horny =
    (era.get(`abl:${arg}:37`) || 0) >= 1 ||
    (era.get(`talent:${arg}:76`) || 0) !== 0;
  const in_debt =
    (era.get(`cflag:${arg}:580`) || 0) +
      (era.get(`cflag:${arg}:581`) || 0) +
      (era.get(`cflag:${arg}:582`) || 0) <
    -5000;
  const sneaking = cflag1 === 3 && (era.get(`cflag:${arg}:533`) || 0) > 1;
  const ordered = (era.get(`cflag:${arg}:500`) || 0) === 1;
  const in_dungeon = place === 'DUNGEON';
  const forced =
    (era.get(`talent:${arg}:85`) || 0) !== 0 &&
    !(era.get(`talent:${arg}:180`) || era.get(`talent:${arg}:181`));
  await era.printAndWait(
    `${fs_bitch('LOOKS', arg)}` +
      (in_dungeon
        ? cflag1 === 2
          ? horny
            ? '无法压抑自己的性欲，'
            : in_debt
              ? '对于借款只减少了一点点感到不满，'
              : '在空闲的时间，'
          : sneaking
            ? '瞒着同伴偷偷的'
            : ordered
              ? (forced ? '被强迫' : '') + '遵照命令，'
              : '无法压抑自己的性欲，'
        : horny
          ? '无法压抑自己的性欲，'
          : in_debt
            ? '由于高额的债务，不由得开始'
            : '冒险资金花光了，') +
      '考虑着出卖肉体的事。',
  );
}

/**
 * log_after_bitch：卖春描写函数呼出函数。
 *
 * 卖春全部结束后（CHECK 位记录玩法与客种类）挑一种玩法与一个客，按
 * CHECK bit0 的场所调 LOG_BITCH_%PLAY%(ARG, DUNGEON/TOWN, KYAKU)。
 *
 * 玩法挑选（DO..LOOP 1 恒真循环 = do-while 抽到命中）：
 *   - CHECK bit6（ANIMAL）→ PLAY = 6（兽）
 *   - CHECK bit3（LES）且 RAND:10 < 5 → 抽女性客（KYAKU+20 位命中），PLAY = 3
 *   - 否则：bit3 命中 → 同抽女性客，PLAY = 3；
 *     否则抽男性客（KYAKU+10 位命中）＋ 抽玩法（1-6，跳过 3，直到 PLAY 位命中）
 *
 * @param {number} arg 角色 ID
 * @param {number} check CHECK 位集合
 * @param {(n: number) => number} [rand] RAND 随机源
 * @returns {Promise<void>}
 */
async function log_after_bitch(arg, check, rand = default_rand) {
  const rand_n = rand;
  let kyaku = 0;
  let play = 0;

  if (getbit(check, 6)) {
    play = 6;
  } else if (getbit(check, 3) && rand_n(10) < 5) {
    // 女性客抽选（bit3 LES）
    do {
      kyaku = 1 + rand_n(6 - 1); // RAND(1, 6)
    } while (!getbit(check, kyaku + 20)); // SIF GETBIT(CHECK, KYAKU+20) BREAK
    play = 3;
  } else {
    if (getbit(check, 3)) {
      // 女性客抽选
      do {
        kyaku = 1 + rand_n(6 - 1);
      } while (!getbit(check, kyaku + 20));
      play = 3;
    } else {
      // 男性客抽选
      do {
        kyaku = 1 + rand_n(6 - 1);
      } while (!getbit(check, kyaku + 10));
      // 玩法抽选（1-6，跳过 3，直到 PLAY 位命中）
      do {
        play = 1 + rand_n(6 - 1); // PLAY = RAND(1, 6)
        if (play === 3) {
          continue; // SIF PLAY == 3 CONTINUE
        }
      } while (!getbit(check, play)); // SIF GETBIT(CHECK, PLAY) BREAK
    }
  }

  // %FS_BITCH("PLAY", PLAY)% —— CALLFORM LOG_BITCH_%LOCALS%(ARG, …)
  // 动态函数名分派：按玩法号调对应描写函数
  const play_fn = {
    HAND: log_bitch_hand,
    ORAL: log_bitch_oral,
    LES: log_bitch_les,
    ANAL: log_bitch_anal,
    SEX: log_bitch_sex,
    ANIMAL: log_bitch_animal,
  }[fs_bitch('PLAY', play)];
  if (getbit(check, 0)) {
    // CALLFORM LOG_BITCH_%LOCALS%(ARG, "DUNGEON", KYAKU)
    await play_fn(arg, 'DUNGEON', kyaku, rand);
  } else {
    // CALLFORM LOG_BITCH_%LOCALS%(ARG, "TOWN", KYAKU)
    await play_fn(arg, 'TOWN', kyaku, rand);
  }
  await era.waitAnyKey(); // WAIT
}

/**
 * log_bitch_hand：手交卖春描写。
 *
 * 按 ABL:13（手淫经验）分档前缀 → 「进行着手交卖春...」→ 场所/客种类
 * 分档（客名 + PRINTDATAL 随机一条客人台词）→ 两行固定地の文。
 *
 * @param {number} arg 角色 ID
 * @param {string} place "DUNGEON" | "TOWN"
 * @param {number} kyaku 客种类（1-5）
 * @param {(n: number) => number} [rand] RAND 随机源
 * @returns {Promise<void>}
 */
async function log_bitch_hand(arg, place, kyaku, rand = default_rand) {
  const rand_n = rand;
  // 拼成一行：开场的 `%SAVESTR:ARG%` 与手淫经验分档文案
  // （SELECTCASE + 无后缀 PRINTFORM）
  // 都不换行，到末段的 PRINTFORMW 才收行。档位条件提到语句外当取值、
  // 片段文本留在输出语句里。
  const abl13 = era.get(`abl:${arg}:13`) || 0;
  await era.printAndWait(
    `${name_of(arg)}` +
      (abl13 === 0
        ? '公式般地揉搓着肉棒，一脸厌恶地'
        : abl13 === 1
          ? '面对眼前的肉棒，垂下了双眼害羞地'
          : abl13 === 2
            ? '看着客人的肉棒，一脸不开心的'
            : abl13 === 3 || abl13 === 4
              ? '一边看着客人的反应，一边'
              : abl13 === 5 || abl13 === 6
                ? '看着客人勃起时的反应，很高兴的'
                : abl13 === 7 || abl13 === 8
                  ? '不时微笑着'
                  : abl13 === 9 || abl13 === 10
                    ? '娴熟的说着隐晦的淫词'
                    : '') +
      '进行着手交卖春……',
  );

  if (place === 'DUNGEON') {
    // 地下城客
    const locals = fs_bitch('DUNGEON_MAN', kyaku); // 客名
    era.print(`客：${locals}`);
    const picks = {
      1: [
        '「哇哦……射了出来了抱歉啊」',
        '兽人肚子上的赘肉摇晃着，似乎十分满意……',
        '「三发了，停不下来」',
      ],
      2: [
        '「手上活不错嘛……很有性奴隶的才能嘛」',
        '「对谁都会做这种事么？」',
        '魔族男人双交叉，不可一世的向下看着……',
      ],
      3: [
        '「呜哇……太色情了……」',
        '「被这样服务，好爽啊……」',
        '魔族少年似乎想要马上射出来的样子……',
      ],
      4: [
        '「呵呵……真是下贱的娼妓」',
        '「这个浪货……」',
        '「还能做的更熟练的吧」',
        '「要对得起我出的价让我爽一爽啊」',
      ],
      5: null,
    };
    if (kyaku === 5) {
      // 妖精商人按性格分档
      const t = (i) => era.get(`talent:${arg}:${i}`) || 0;
      const lines = t(160)
        ? ['「这是一双温婉的手……」']
        : t(161)
          ? ['「表情不错啊」']
          : t(162)
            ? ['「握得用力点啊」']
            : t(163)
              ? ['「小姐你很熟练嘛」']
              : t(164)
                ? ['「表情好恐怖哦」']
                : t(166)
                  ? ['「要仔细闻哦……」']
                  : ['「睾丸也要弄哦」'];
      await era.print(lines[rand_n(lines.length)]); // PRINTDATAL
    } else {
      await era.print(picks[kyaku][rand_n(picks[kyaku].length)]); // PRINTDATAL
    }
  } else {
    // 街中客
    const locals = fs_bitch('TOWN_MAN', kyaku); // 客名
    era.print(`客：${locals}`);
    const picks = {
      1: ['「呵呵……谢啦……」', `男村民笑着调戏${name_of(arg)}。`],
      2: [
        '「完全成了婊子了啊」',
        `男冒险者把钱塞进了${name_of(arg)}的内衣里。`,
      ],
      3: [
        '「好棒哦，真是个，淫乱的大姐姐……」',
        '双手握住了之后，少年的腰轻轻地颤动着。',
      ],
      4: [
        '「臭婊子！」',
        '「母猪！」',
        '「射了以后要用头发给我擦干净哦」',
        '「嘛，手活做得挺不错的嘛」',
      ],
      5: null,
    };
    if (kyaku === 5) {
      const t = (i) => era.get(`talent:${arg}:${i}`) || 0;
      const lines = t(160)
        ? ['「嘿嘿……好温柔啊」']
        : t(161)
          ? ['「握紧点啊」']
          : t(162)
            ? ['「那眼神啥意思啊」']
            : t(163)
              ? ['「一副大小姐模样……还挺行的嘛」']
              : t(164)
                ? ['「还会抵触嘛」']
                : t(166)
                  ? ['「好好看着肉棒啊」']
                  : ['「不错不错」'];
      await era.print(lines[rand_n(lines.length)]); // PRINTDATAL
    } else {
      await era.print(picks[kyaku][rand_n(picks[kyaku].length)]); // PRINTDATAL
    }
  }
  // 固定地の文
  await era.printAndWait(
    `${name_of(arg)}跪在地上一边套动着阴茎一边看向客人的脸，时不时伸出舌头舔向马眼，笑嘻嘻的看着客人在快感中颤抖的样子。`,
  );
  await era.printAndWait(
    `在一阵无可忍耐的射精之后，${name_of(arg)}一边舔着被弄脏的手一边不屑，看着气喘吁吁的客人，随后媚笑着开始下一次服务。`,
  );
}

/**
 * log_bitch_oral：口交卖春描写。
 *
 * 按 ABL:32（口交经验）分档前缀 → 「进行着收费口交...」→ 场所/客种类
 * 分档（客名 + PRINTDATAL 随机一条客人台词）→ 三行固定地の文。
 *
 * @param {number} arg 角色 ID
 * @param {string} place "DUNGEON" | "TOWN"
 * @param {number} kyaku 客种类（1-5）
 * @param {(n: number) => number} [rand] RAND 随机源
 * @returns {Promise<void>}
 */
async function log_bitch_oral(arg, place, kyaku, rand = default_rand) {
  const rand_n = rand;
  // 拼成一行：开场的 `%SAVESTR:ARG%` 与口交经验分档文案
  // 都不换行，到末段的 PRINTFORMW 才收行。
  const abl32 = era.get(`abl:${arg}:32`) || 0;
  await era.printAndWait(
    `${name_of(arg)}` +
      (abl32 === 0
        ? '看着顶到鼻尖的肉棒，脸色发青的'
        : abl32 === 1 || abl32 === 2
          ? '艰难的适应着肉棒的气味和味道'
          : abl32 === 3 || abl32 === 4
            ? '发出「呷浦呷浦」的下流声音'
            : abl32 === 5 || abl32 === 6
              ? '愉悦的享受着肉棒的味道'
              : abl32 === 7 || abl32 === 8
                ? '带着轻松愉快的表情'
                : abl32 === 9 || abl32 === 10
                  ? '用积极又不太过冒犯的态度'
                  : '') +
      '进行着收费口交……',
  );
  await era.printAndWait(
    `${name_of(arg)}跪在地上将客人的阳具吞入口中，用舌头仔细地舔舐着。`,
  );

  if (place === 'DUNGEON') {
    // 地下城客
    const locals = fs_bitch('DUNGEON_MAN', kyaku); // 客名
    era.print(`客：${locals}`);
    const picks = {
      1: ['「哇哈哈……给我好好舔」', '「呜哇，舌头舔着好爽啊」'],
      2: ['「后面的屁眼也要替我舔哦」', '「没错，喉咙也要用上！」'],
      3: ['「出来了……有什么要出来了」', '「这个姿势好色情啊！」'],
      4: [
        '「怎么样，味道不错吧？」',
        '「味道如何啊？」',
        '「说好吃看看啊，婊子！」',
        '「真变态啊……」',
      ],
      5: null,
    };
    if (kyaku === 5) {
      const t = (i) => era.get(`talent:${arg}:${i}`) || 0;
      const lines = t(160)
        ? ['「舌头用得真温柔啊……嘿嘿」']
        : t(161)
          ? ['「好好看这边啊」']
          : t(162)
            ? ['「不敢直视的样子也很可爱呢」']
            : t(163)
              ? ['「真是一张，可以回味一辈子的脸呢」']
              : t(164)
                ? ['「眼神不错呢」']
                : t(166)
                  ? ['「别用上牙来咬啊」']
                  : ['「哦哦……感觉不错呢」'];
      await era.print(lines[rand_n(lines.length)]); // PRINTDATAL
    } else {
      await era.print(picks[kyaku][rand_n(picks[kyaku].length)]); // PRINTDATAL
    }
  } else {
    // 街中客
    const locals = fs_bitch('TOWN_MAN', kyaku); // 客名
    era.print(`客：${locals}`);
    const picks = {
      1: ['「哈哈……挺熟练的嘛……」', '「真拿你没办法，就让你舔吧～」'],
      2: ['「最近都没有洗啊……好好弄干净啊」', '「就那么缺钱吗？」'],
      3: [
        '「啊啊～……好棒～……」',
        '少年在她嘴里一泄如注，似乎不到干涸不会停下来。',
      ],
      4: [
        '「就用这下等的嘴巴爽爽好了」',
        '「真是符合母猪的工作呢」',
        '「不用谢～」',
        '「认真地舔啊！」',
      ],
      5: null,
    };
    if (kyaku === 5) {
      const t = (i) => era.get(`talent:${arg}:${i}`) || 0;
      const lines = t(160)
        ? ['「眼神看起来很温柔嘛」']
        : t(161)
          ? ['「吸得很带劲啊……」']
          : t(162)
            ? ['「别这么害怕嘛」']
            : t(163)
              ? ['「摆出一幅高贵的姿态做这种事什么的……」']
              : t(164)
                ? ['「还摆着一副冰冷的模样呢」']
                : t(166)
                  ? ['「哦吼，好怕怕哦」']
                  : ['「这不是很熟练么」'];
      await era.print(lines[rand_n(lines.length)]); // PRINTDATAL
    } else {
      await era.print(picks[kyaku][rand_n(picks[kyaku].length)]); // PRINTDATAL
    }
  }
  // 固定地の文
  await era.printAndWait('头突然被用手紧紧的按住，随后腥臭的精液在口中爆发了');
  await era.printAndWait(
    `还没等其缓过神来，客人就将阳具继续插入喉咙，按着${name_of(arg)}的头前后摇晃着套弄起来`,
  );
  await era.printAndWait(
    `在粗重的喘息声中，${name_of(arg)}的脸和乳房都沾满了白浊腥臭的精液，更多的精液沿着${name_of(arg)}的嘴角垂流而下`,
  );
}

/**
 * log_bitch_les：百合卖春描写。
 *
 * 按 ABL:33（百合经验）分档前缀 → 「进行着百合卖春...」→ 场所/客种类
 * 分档（女性客 + PRINTDATAL 随机一条客人台词）→ 两行固定地の文。
 *
 * @param {number} arg 角色 ID
 * @param {string} place "DUNGEON" | "TOWN"
 * @param {number} kyaku 客种类（1-5）
 * @param {(n: number) => number} [rand] RAND 随机源
 * @returns {Promise<void>}
 */
async function log_bitch_les(arg, place, kyaku, rand = default_rand) {
  const rand_n = rand;
  // 拼成一行：开场的 `%SAVESTR:ARG%` 与百合经验分档文案
  // 都不换行，到末段的 PRINTFORMW 才收行。
  const abl33 = era.get(`abl:${arg}:33`) || 0;
  await era.printAndWait(
    `${name_of(arg)}` +
      (abl33 === 0
        ? '「明明知道不会插进来的」这样喃喃自语着'
        : abl33 === 1 || abl33 === 2
          ? '一点点兴奋了起来'
          : abl33 === 3 || abl33 === 4
            ? '用发出黏着水声的小穴'
            : abl33 === 5 || abl33 === 6
              ? '毫不掩饰自己的兴奋'
              : abl33 === 7 || abl33 === 8
                ? '呼喊着不成体统的话语'
                : abl33 === 9 || abl33 === 10
                  ? '忘记了时间，一次又一次的和客人缠绵着'
                  : '') +
      '进行着百合卖春……',
  );
  await era.printAndWait(
    `${name_of(arg)}跪在地上，用舌头仔细地舔舐着魔女的阴蒂，头突然被用手紧紧的按住，魔女按着她的头前后摇晃着摩擦起来，在高潮的尖叫中潮吹，爱液溅在${name_of(arg)}的唇舌和脸上……`,
  );
  await era.printAndWait(
    `在沉重的喘息声中，魔女将${name_of(arg)}搂在怀里，雌性发情的阴户互相摩刺激擦着，除了肉体的激烈碰撞声，随之而来的还有魔女和${name_of(arg)}的高潮绝叫……`,
  );

  if (place === 'DUNGEON') {
    // 地下城女性客
    const locals = fs_bitch('DUNGEON_GIRL', kyaku); // 客名
    era.print(`客：${locals}`);
    const picks = {
      1: [
        '「你的精气，我不客气啦♪」',
        '「你看起来很可口嘛～」',
        '「胸部也要吸哦」',
        '「谢谢款待♪」',
        '「有你来当晚餐，我真幸福呢～」',
        '「光是接吻就高潮了？」',
        '「满满的精气～吸走了哦」',
        '「我就不客气啦♪」',
      ],
      2: [
        '「小奴隶，把尿接着啊」',
        '「这幅模样，真可爱」',
        '「来，赶快开始，已经习惯了吧？」',
        '「可悲的母猪就是要挨鞭子！小奴隶……」',
        '「就这样一直抱着……」',
        '「好多爱液溢出来了哦」',
        '「就一晚，当我的恋人吧……」',
        '「告诉我，你平常都是怎么自慰的？」',
      ],
      3: [
        '「钱，带来了……」',
        '「感觉软软的，软软的……」',
        '「蹂躏我吧，什么都不要考虑……」',
        '「偶尔奢侈一下，不行吗？」',
        '「卖后穴来挣钱，然后又可以买女人回来……」',
        '「想把你买下来，然后让你跟别的男人口交来赚钱」',
        '「那么脏的我，被你的爱液洗干净了……」',
      ],
      4: [
        '「能满足我的性欲么？」',
        '「就那么想要钱么？」',
        '「呵呵，真是一只好色的小猫咪」',
        '「钱有的是，你看……」',
        '「那里，在用力点！」',
        '「啊，再多舔几下」',
        '「喂，屁股也要舔哦……」',
        '「吻我，快点」',
        '「我的鞭子，就是用调教你这样下贱的母猪」',
        '「呐，自慰给我看」',
        '「要从阴蒂舔到菊花啊」',
        '「爱抚一下我的小穴吧」',
        '「把你的腿打开，一起磨豆腐吧」',
      ],
      5: null,
    };
    if (kyaku === 5) {
      const t = (i) => era.get(`talent:${arg}:${i}`) || 0;
      const lines = t(160)
        ? [
            '「一起相爱吧」',
            '「来接吻吧，请温柔的」',
            '「好想像这样一直抱着……」',
            '「快乐就是我们的教义呢」',
          ]
        : t(161)
          ? [
              '「再来！再来！越粗暴越好！」',
              '「啊，乳头……再用力地捏……」',
              '「再打我的屁股……打得通红也可以」',
              '「堕落就是我们的教义呐」',
            ]
          : t(162)
            ? [
                '「更认真地舔吧……」',
                '「要好好舔，一直舔到屁股啊」',
                '「啊！表情不错，再呻吟得更大声吧……」',
                '「献媚就是我们的教义哦」',
              ]
            : t(163)
              ? [
                  '「结束了之后，一起去茶会吧」',
                  '「请在这张床上入眠吧」',
                  '「啊，请把尿喝光……」',
                  '「淫荡是我们的教义呢」',
                ]
              : t(164)
                ? [
                    '「若无其事的神色，真漂亮」',
                    '「比起挥剑，你还是卖淫比较有才能呢」',
                    '「啊～腋下～是弱点啦～」',
                    '「暴力是我们的教义」',
                  ]
                : t(166)
                  ? [
                      '「这次不来我们的神殿吗？」',
                      '「肌肤真不错……」',
                      '「这屁股真漂亮呢」',
                      '「放浪就是我们的教义啦」',
                    ]
                  : [
                      '「一起互相缠绕着身体吧」',
                      '「下次也要来我们的神殿哦」',
                      '「唔呼呼～还要再指名哦」',
                      '「快乐就是我们的教义」',
                    ];
      await era.print(lines[rand_n(lines.length)]); // PRINTDATAL
    } else {
      await era.print(picks[kyaku][rand_n(picks[kyaku].length)]); // PRINTDATAL
    }
  } else {
    // 街中女性客
    const locals = fs_bitch('TOWN_GIRL', kyaku); // 客名
    era.print(`客：${locals}`);
    const picks = {
      1: ['「真好啊，这柔嫩的皮肤」', '「挺年轻的嘛……做这种事」'],
      2: ['「一起抱着睡吧……」', '「呵呵，别这么害怕嘛」'],
      3: ['「这是今天挣到的钱……」', '女乞丐拼命地扭动着腰直至绝顶。'],
      4: [
        '「真是个坏孩子呢～」',
        '「挺漂亮嘛」',
        '「喝酒么？」',
        '「先去洗澡吗？」',
      ],
      5: null,
    };
    if (kyaku === 5) {
      const t = (i) => era.get(`talent:${arg}:${i}`) || 0;
      const lines = t(160)
        ? ['「真是温柔的手法呢」']
        : t(161)
          ? ['「就喜欢帅气的人」']
          : t(162)
            ? ['「我来引领你吧」']
            : t(163)
              ? ['「这么矜持却很有感觉嘛～」']
              : t(164)
                ? ['「挺顽固的嘛～」']
                : t(166)
                  ? ['「请骂我吧！」']
                  : ['「可以喜欢我吗？」'];
      await era.print(lines[rand_n(lines.length)]); // PRINTDATAL
    } else {
      await era.print(picks[kyaku][rand_n(picks[kyaku].length)]); // PRINTDATAL
    }
  }
  // 固定地の文（上文已覆盖）
}

/**
 * log_bitch_anal：肛交卖春描写。
 *
 * 按 ABL:3（肛门经验）分档前缀 → 「进行着肛交卖春...」→ 场所/客种类
 * 分档（客名 + PRINTDATAL 随机一条客人台词）→ 四行固定地の文。
 *
 * @param {number} arg 角色 ID
 * @param {string} place "DUNGEON" | "TOWN"
 * @param {number} kyaku 客种类（1-5）
 * @param {(n: number) => number} [rand] RAND 随机源
 * @returns {Promise<void>}
 */
async function log_bitch_anal(arg, place, kyaku, rand = default_rand) {
  const rand_n = rand;
  // 拼成一行：开场的 `%SAVESTR:ARG%` 与肛门经验分档文案
  // 都不换行，到末段的 PRINTFORMW 才收行。
  const abl3 = era.get(`abl:${arg}:3`) || 0;
  await era.printAndWait(
    `${name_of(arg)}` +
      (abl3 === 0
        ? '拼命忍耐着痛苦'
        : abl3 === 1
          ? '用经验不多的肠道'
          : abl3 === 2
            ? '因为快乐露出了破绽，依然'
            : abl3 === 3 || abl3 === 4
              ? '用充分开发后的后穴'
              : abl3 === 5 || abl3 === 6
                ? '紧锁着不知道用了多少次，已经变成了不逊于小穴的性器'
                : abl3 === 7 || abl3 === 8
                  ? '不停地摆动着屁股'
                  : abl3 === 9 || abl3 === 10
                    ? '完完全全地沉溺在了H的快感之中'
                    : '') +
      '进行着肛交卖春……',
  );
  await era.printAndWait(`${name_of(arg)}跪伏在床上，像母狗一样摇动着屁股……`);

  if (place === 'DUNGEON') {
    // 地下城客
    const locals = fs_bitch('DUNGEON_MAN', kyaku); // 客名
    era.print(`客：${locals}`);
    const picks = {
      1: [
        '「菊穴啊……凑合用吧」',
        '「这完全是性器了嘛」',
        '「又湿又软」',
        '「你是卖肛门的？」',
        '「好啊，屁股翘起来」',
        '「这么淫乱的后穴」',
        '「就这么喜欢卖菊花吗？」',
        '「唔……你的直肠很舒服」',
        '「这肛门夹得真紧」',
        '「屁股的形状也很漂亮呢」',
        '「你的后面，敏感度如何？」',
        '「屁股，都露外面了哦」',
        '「这不已经习惯用后面了嘛」',
        '「多少人用过这里了？」',
        '「真是个好后穴……」',
      ],
      2: [
        '「菊花被干也有感觉的变态！」',
        '「这菊花能干几次呢？再来一次吧！」',
        '「完完全全的吸住了呢……」',
        '「这个人，肛门完全被调教过了……」',
        '「菊花一开一合在引诱着我……」',
        '「这个变态肛穴奴隶！」',
        '「用肛门挣钱，感觉舒服吗？」',
        '「肛门越来越紧了，真是天生的尻穴狂呢！」',
      ],
      3: [
        '「这样的屁股，真棒」',
        '「哎？是用后面……？」',
        '「肛门好舒服啊」',
        '「没钱了，只能干后面么」',
        '「好厉害……完全被后穴吸住了……」',
        '「后穴……要出来了！」',
        '「这么紧凑的，也只有菊花能做到了吧。」',
        '「原来肛门里面……这样地舒服啊……」',
      ],
      4: [
        '「我知道……想要钱是吧？」',
        '「我拿着钱哦！你想要的话……」',
        '「还没满足吧，这淫乱的娼妓！」',
        '「有钱怎么干都行么？」',
        '「屁股也要舔，一直舔到肛门」',
        '「腰动起来！多扭几下。」',
        '「跪下来说你想要钱！」',
        '「说：请给我这母猪赏点钱」',
        '「为了钱，什么话都能说出来的婊子」',
        '「阴垢也漂亮地清洁了呢」',
        '「跪下来说请给我阴茎」',
        '「跪下来像狗一样地摇屁股」',
        '「在这里像狗一样地尿尿」',
        '「鸡鸡和钱，愿意为了哪个被赏耳光？」',
        '「说自己是最喜欢鸡鸡的淫乱性奴隶！」',
        '「在这里用后庭自慰！」',
        '「说自己是为了钱而卖菊的贱婊子」',
        '「跪下来说我想要鸡鸡」',
        '「再笑给我看看，要更下流的更H的」',
      ],
      5: null,
    };
    if (kyaku === 5) {
      // 妖精商人：先判娼妇のドレス，再按性格分档
      const t = (i) => era.get(`talent:${arg}:${i}`) || 0;
      if (
        (era.get(`cflag:${arg}:40`) || 0) & 28 &&
        (era.get(`cflag:${arg}:41`) || 0) === 203
      ) {
        era.print('「这么H的衣服～」');
      }
      const lines = t(160)
        ? [
            '「喜欢用肛门表达爱意？」',
            '「把整个肛塞都吞入了」',
            '「什么都可以放进肛门去是吧？」',
            '「用这种地方表达爱意吗？」',
          ]
        : t(161)
          ? [
              '「肛塞对你来说太弱了吧。」',
              '「看！又放进一个了哦！」',
              '「越是看起来强悍的人，肛门越弱。原来是真的啊！」',
              '「像要把手指吸进去一样！」',
            ]
          : t(162)
            ? [
                '「肛门里放入振动宝石……再用力拔出来」',
                '「嘴巴上说着不要，菊花却自己把它吸进去了」',
                '「肛门也一样舒服呢」',
                '「把屁股再抬高一点……全部都看见了哦！」',
              ]
            : t(163)
              ? [
                  '「哪怕摆出一幅高贵的姿态，菊花也是一样的脏啊」',
                  '「被爆菊感到羞耻了么……记住这份屈辱吧！」',
                  '「肛门张开了～」',
                  '「连振动杖都能塞入了……真是了不起的菊穴啊」',
                ]
              : t(164)
                ? [
                    '「即使是肛交也感不到羞耻么」',
                    '「菊穴真的这么好么……？你看」',
                    '「看来肛门很喜欢振动宝石嘛」',
                    '「哈哈，肛门变得黏黏糊糊的了」',
                  ]
                : t(166)
                  ? [
                      '「性格那么差的女人菊花也是一样的脏呢」',
                      '「勇者大人，菊花被干得舒服吗？」',
                      '「屁股翘起来，把后庭扒开！」',
                      '「即使性格那么差，身体还是很诚实的嘛」',
                    ]
                  : [
                      '「这个卖菊娼妓！」',
                      '「堕落为卖菊的娼妓了么？」',
                      '「在干嘛啊，快点把屁股露出来。」',
                      '「后庭在一开一合地喘息着……！」',
                    ];
      await era.print(lines[rand_n(lines.length)]); // PRINTDATAL
    } else {
      await era.print(picks[kyaku][rand_n(picks[kyaku].length)]); // PRINTDATAL
    }
  } else {
    // 街中客
    const locals = fs_bitch('TOWN_MAN', kyaku); // 客名
    era.print(`客：${locals}`);
    const picks = {
      1: ['「菊花挺柔软的嘛」', '「前面那不行吗？」'],
      2: ['「可以灌肠么？」', '「唔……在里面射了」'],
      3: ['「菊花就让我受不了了……」', '「原来用屁股也可以做啊……」'],
      4: [
        '「连菊花也卖……」',
        '「菊花啊……」',
        '「真是个贱货……」',
        '「不会觉得不幸吗？」',
      ],
      5: null,
    };
    if (kyaku === 5) {
      const t = (i) => era.get(`talent:${arg}:${i}`) || 0;
      const lines = t(160)
        ? ['「我就来施舍一下你吧！」']
        : t(161)
          ? ['「这样的家伙，菊花反而是弱点啊！」']
          : t(162)
            ? ['「再把屁股抬高点啊！」']
            : t(163)
              ? ['「就算这么高傲，果然还是用菊花来做的嘛……」']
              : t(164)
                ? ['「那种眼神……是菊花很弱的眼神啊」']
                : t(166)
                  ? ['「随便你怎么哭喊也可以哦！」']
                  : ['「哈哈，多多关照！」'];
      await era.print(lines[rand_n(lines.length)]); // PRINTDATAL
    } else {
      await era.print(picks[kyaku][rand_n(picks[kyaku].length)]); // PRINTDATAL
    }
  }
  // 固定地の文（源繁体已归一）
  await era.printAndWait(
    `无法忍耐的客人从背将${name_of(arg)}抱住像狗一样耸动着，肛门在阳具的剧烈抽送中流出了白色的浆汁……`,
  );
  await era.printAndWait(
    `四肢着地趴着的${name_of(arg)}的臀瓣每次与客人的腰肢发生撞击，都会提高的发出愉悦的呻吟声……`,
  );
  await era.printAndWait(
    `呼吸逐渐变得粗重而凌乱，客人将${name_of(arg)}的臀部像揉面一般地揉抚着，疯狂忘我地耸动着腰部……`,
  );
  await era.printAndWait(
    `随后客人躺在地上，让${name_of(arg)}坐上来自己动，${name_of(arg)}跨坐在客人腰上扭动着自己的身体感受着火热阳具的刺激，乳头也被肆意揉搓着……`,
  );
}

/**
 * log_bitch_sex：性交卖春描写。
 *
 * 按 ABL:2（性交经验）分档前缀（7-8/9-10 档内 RAND:2 分支）→ 「进行着
 * 性交卖春」→ 场所/客种类分档（客名 + PRINTDATAL 随机一条客人台词）→
 * 三行固定地の文。
 *
 * @param {number} arg 角色 ID
 * @param {string} place "DUNGEON" | "TOWN"
 * @param {number} kyaku 客种类（1-5）
 * @param {(n: number) => number} [rand] RAND 随机源
 * @returns {Promise<void>}
 */
async function log_bitch_sex(arg, place, kyaku, rand = default_rand) {
  const rand_n = rand;
  // 拼成一行：开场的 `%SAVESTR:ARG%` 与性交经验分档
  // 文案（含 7-8/9-10 档内 IF/ELSE）
  // 都不换行，到末段的 PRINTFORMW 才收行。
  // 档内 IF 的 `RAND:2` 有状态、只在命中该档时才抽取，所以留在档位条件里
  // 惰性求值；ABL:14 是纯读，提到语句外当取值。
  const abl2 = era.get(`abl:${arg}:2`) || 0;
  const abl14 = era.get(`abl:${arg}:14`) || 0;
  await era.printAndWait(
    `${name_of(arg)}` +
      (abl2 === 0
        ? '拼命忍耐着痛苦'
        : abl2 === 1
          ? '用经验不多的阴道'
          : abl2 === 2
            ? '沉浸在快乐之中'
            : abl2 === 3 || abl2 === 4
              ? '用已经完完全全的开发了小穴'
              : abl2 === 5 || abl2 === 6
                ? '用饱经疼爱经验丰富的小穴'
                : abl2 === 7 || abl2 === 8
                  ? rand_n(2) === 1 && abl14 >= 3
                    ? '上下摆动着那迷人的腰'
                    : '不知道是第几次高潮了'
                  : abl2 === 9 || abl2 === 10
                    ? rand_n(2) === 1 && abl14 >= 5
                      ? '用像要扭断一样的气势挥动着腰'
                      : '比起客人那边更疯狂的高潮着'
                    : '') +
      '进行着性交卖春',
  );

  if (place === 'DUNGEON') {
    // 地下城客
    const locals = fs_bitch('DUNGEON_MAN', kyaku); // 客名
    era.print(`客：${locals}`);
    const picks = {
      1: [
        '「居然能抱着魔王大人的奴隶……」',
        '「哦！哦！好舒服的小穴！」',
        '「就这么喜欢精液吗？」',
        '「无论是谁你都能这样打开双腿吧。」',
        '「用手把小穴扒开」',
        '「做V字手！V字手！」',
        '「觉得鸡鸡舒服吗？」',
        '「啊！鸡鸡要融化了！」',
        '「真是下贱的母猪！」',
        '「抬起屁股，好好地发情吧」',
        '「真是下流的模样呢，嘿嘿」',
        '「平时也是这样分开双腿侍奉魔王军吧？」',
        '「习惯吮吸小鸡鸡了吗？」',
        '「你和精液很相称呢！」',
        '「射得你头发上都是！」',
      ],
      2: [
        '「穿成这样在这里四处转悠……真是变态啊」',
        '「你很适合精液的气味嘛～」',
        '「这是邀请我进去吗？把腰扭起来啊」',
        '「正好欲求不满的说」',
        '「这也是你的工作？」',
        '「豆豆涨起来了，还开始流出爱液……嘿嘿……」',
        '「勇者也这么堕落，这么淫乱」',
        '「手扶着墙，屁股转过来对着我」',
        '「一定要狠狠地欺负一下你才行……」',
        '「母乳吸不出来么？」',
        '「完全顺从了嘛」',
        '「一开始先来含一下吧？」',
        '「把腿分开，打开那里让我看看」',
        '「即使不当勇者了，也变得这么可爱了嘛」',
        '「已经离不开我了么」',
      ],
      3: [
        '「姐……姐姐……我带钱来了」',
        '「我……还是处男……」',
        '「大姐姐，真好色啊」',
        '「这就是……女人……」',
        '「这就是姐姐的工作吗？」',
        '「哇……厉害」',
        '「唔……我想要尿尿了！」',
        '「大姐姐，摸起来软软的……」',
        '「噗呲噗呲的」',
        '「我能揉你的胸吗？」',
        '「用力吸乳头的话，会有奶出来吗？」',
        '「好厉害……呜哇～」',
        '「大姐姐，再教我更多……」',
        '「呵呵，姐姐你真可爱」',
        '「小鸡鸡，快爆炸了！」',
      ],
      4: [
        '「我知道……想要钱是吧？」',
        '「我拿着钱哦！你想要的话……知道要怎么做吧」',
        '「还没满足吧，你这淫乱的娼妓！」',
        '「只要有钱就怎么干都行吧？」',
        '「屁股也要舔，一直舔到肛门」',
        '「让腰动起来！多扭几下。」',
        '「跪下来说你想要钱！」',
        '「说：请给我这母猪赏点钱」',
        '「为了钱，真是什么话都能说出来的婊子呢。」',
        '「阴垢也漂亮地清洁了呢」',
        '「跪下来说请给我阴茎」',
        '「跪下来像狗一样地摇屁股」',
        '「在这里像狗一样地尿尿」',
        '「鸡鸡和钱，愿意为了哪个被赏耳光？」',
        '「说自己是最喜欢鸡鸡的淫乱奴隶！」',
        '「就在这里自慰」',
        '「说自己是为了钱而卖淫的贱婊子」',
        '「跪下来说我想要鸡鸡」',
        '「再笑给我看看，更H的，更下流的」',
      ],
      5: null,
    };
    if (kyaku === 5) {
      // 妖精商人：先判娼妇のドレス，再按性格分档
      const t = (i) => era.get(`talent:${arg}:${i}`) || 0;
      if (
        (era.get(`cflag:${arg}:40`) || 0) & 28 &&
        (era.get(`cflag:${arg}:41`) || 0) === 203
      ) {
        era.print('「这么H的衣服～」');
      }
      const lines = t(160)
        ? [
            '「快来爱我啊～」',
            '「爱意满满地来侍奉吧」',
            '「让我好好地来侍奉大人您的阴茎吧！」',
            '「这样下贱的我……也能得到爱吗？」',
          ]
        : t(161)
          ? [
              '「勇者大人，变得这么温顺」',
              '「对自己的性技有自信吗？」',
              '「对这种事很擅长吧！」',
              '「淫乱地更彻底吧。」',
            ]
          : t(162)
            ? [
                '「过来，好好吸它！」',
                '「把腿打开！快点」',
                '「在做什么呢！给我吞进去！」',
                '「笨手笨脚的……把屁股抬起来就行啦！」',
              ]
            : t(163)
              ? [
                  '「习惯肉棒的味道了吗？」',
                  '「好好地侍奉吧！」',
                  '「这么温柔的手法……鸡鸡快爆炸了」',
                  '「居然还有这么淫乱的大小姐。」',
                ]
              : t(164)
                ? [
                    '「不错呢，这冰冷的眼神！」',
                    '「这也是工作吧？」',
                    '「这么冰冷的表情可赚不到钱哦！」',
                    '「完全不会笑的么？YEAH～YEAH！这样」',
                  ]
                : t(166)
                  ? [
                      '「终于在肉棒前变得温顺了吗？」',
                      '「那个性格恶劣的勇者大人已经成为肉棒的俘虏了？」',
                      '「不要说话了，快点把屁股打开啊！」',
                      '「什么嘛这眼神……可恶……」',
                    ]
                  : [
                      '「这个卖肉女！」',
                      '「堕落为出卖春女了么？」',
                      '「在干嘛啊，快把屁股露出来。」',
                      '「给我‘啊啊’地叫出来啊……！」',
                    ];
      await era.print(lines[rand_n(lines.length)]); // PRINTDATAL
    } else {
      await era.print(picks[kyaku][rand_n(picks[kyaku].length)]); // PRINTDATAL
    }
  } else {
    // 街中客
    const locals = fs_bitch('TOWN_MAN', kyaku); // 客名
    era.print(`客：${locals}`);
    const picks = {
      1: ['「这是名器啊！」', '「勇者大人也是会卖身的啊……」'],
      2: ['「居然是勇者大人啊……」', '「哦，你……很懂嘛」'],
      3: ['「我这还是第一次……」', '「我，是处男啊……」'],
      4: [
        '「卖淫女的穴也是可以用的啦」',
        '「钱的话随便给」',
        '「好好谢谢我」',
        '「好好把钱拿着啊」',
      ],
      5: null,
    };
    if (kyaku === 5) {
      const t = (i) => era.get(`talent:${arg}:${i}`) || 0;
      const lines = t(160)
        ? ['「真漂亮啊……」']
        : t(161)
          ? ['「屁股抬高点啊！」']
          : t(162)
            ? ['「喘息像在悲鸣似的」']
            : t(163)
              ? ['「好好接受下贱的种子吧！」']
              : t(164)
                ? ['「再缠得紧密点啊……」']
                : t(166)
                  ? ['「真是难以抗拒你的诱惑啊～」']
                  : ['「挣了多少钱啊？嗯？」'];
      await era.print(lines[rand_n(lines.length)]); // PRINTDATAL
    } else {
      await era.print(picks[kyaku][rand_n(picks[kyaku].length)]); // PRINTDATAL
    }
  }
  // 固定地の文（源繁体已归一）
  await era.printAndWait(
    `${name_of(arg)}仰卧着用双腿用力的夹住趴在自己身上的客人腰发出呻吟……`,
  );
  await era.printAndWait(
    `随即被翻过身来，一边被玩弄肛门一边主动用屁股套弄着巨大的阴茎……`,
  );
  await era.printAndWait(
    `随后${name_of(arg)}被客人抱了起来，双腿被架在肩上，像洋娃娃一样被猛烈插入，乳房像面团一样被跳动着变成各种淫靡的形状……`,
  );
}

/**
 * log_bitch_animal：兽交卖春描写。
 *
 * 特殊处理：DUNGEON 里无金钱授受、自主进行；TOWN 里 ARG:1 无
 * 意义（公衆プレイ）。TOWN 分支有固定三行地の文；DUNGEON 分支为空。
 * 函数签名 (ARG, PLACE, ARG:1) 的第三参在本函数未使用（实际只按
 * PLACE 分）。
 *
 * @param {number} arg 角色 ID
 * @param {string} place "DUNGEON" | "TOWN"
 * @returns {Promise<void>}
 */
async function log_bitch_animal(arg, place) {
  if (place === 'TOWN') {
    // 拼成一行：PRINTFORM %SAVESTR:ARG% + PRINTFORMW（#584）
    await era.printAndWait(
      `${name_of(arg)}在大家的眼前不知羞耻的进行着兽交表演……`,
    );
    await era.printAndWait(
      `${name_of(arg)}进入了兽栏，在众人炽热的注目下像母狗一样趴在地上，扭动着身躯引诱着发情的猎犬。在野兽舌头的舔舐润滑后，令人兴奋喘息和呜咽伴随着野兽的咆哮和肉体的撞击声缭绕在兽栏内，${name_of(arg)}比真正的雌兽还要卖力的摇晃着屁股，逢迎着非人的巨大阳具的刺激。`,
    );
    await era.printAndWait(
      `随后一条猎犬躺在地上，${name_of(arg)}主动跨坐在野兽的阴茎上扭动着自己的身体，乳头也被旁边的野兽轻轻撕咬拉扯着。肛门的粗暴插入使${name_of(arg)}趴在身下的野兽毛皮上陷入了恍惚，口水不由自主的流淌出来，其后插入口腔的兽茎令${name_of(arg)}窒息，无与伦比的快感让${name_of(arg)}成为了一具供野兽发泄性欲的肉娃娃。`,
    );
    await era.printAndWait(
      `围观的观众们一边看着这场兽奸秀一边兴奋的手淫，时不时有人冲上前去向${name_of(arg)}的身上抛洒精液，而${name_of(arg)}也媚眼朦胧的感受着精液的温暖。`,
    );
  }
}

/**
 * log_bitch_self：自慰日志（口上向き——「姑且留着，但
 * 觉得是给口上向的；调用侧已带分岐描写，优先级放低」）。本函数体为空：
 * DUNGEON/TOWN × PLAY(1-5) 的所有分支都没有输出。
 *
 * @param {number} arg 角色 ID
 * @param {string} place "DUNGEON" | "TOWN"
 * @param {number} play 妄想对象档位（1-5）
 * @returns {Promise<void>}
 */
async function log_bitch_self(arg, place, play) {
  // 全部 CASE 为空（分支注记仅标注妄想对象档位，无输出）；
  // 呼出侧 self_bitch 已实现分歧描写，这里保持静默
  void arg;
  void place;
  void play;
}

module.exports = {
  expname,
  palamname,
  fs_bitch,
  fs_log_bitch,
  getbit,
  log_try_bitch,
  log_after_bitch,
  log_bitch_hand,
  log_bitch_oral,
  log_bitch_les,
  log_bitch_anal,
  log_bitch_sex,
  log_bitch_animal,
  log_bitch_self,
};
