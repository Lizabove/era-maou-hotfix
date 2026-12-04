/**
 * @file 莉莉（cid 24）角色线每日推进，结局族 6。
 *
 * 线值：`EX_FLAG:2806`，即 `era_exflag.route_24`（era-utils/era-exflag.js 的
 * route_24 访问器）。尺度照稿第五节：恋慕 10 到 90（小节 1 到 9）、淫乱 110
 * 到 200（小节 11 到 20）、淫乱终段 220（小节 22）。她走完终段后线值抬 1
 * 停在个位非零上，分派循环（个位为零才演）因此不再回头。
 *
 * **登场门槛在上游，本文件不再判**：`event/enter-enemy.js:291` 的
 * `era_flag.day_count < 200` 早退，让莉莉最早第 201 日才可能进队；线内若
 * 再判一次，等于把门槛挪了个地方，将来改上游会对不上。
 *
 * 边界（C 区六线并行，越界即撞车）：
 *   - 只写 `route_24`、`portcflag:24` 的三格（土气／归乡念／姐姐当时）与
 *     `cflag:24:*` 里既有的那几位（好感、初调教、影像四件、两项熟练度）；
 *   - 玛奥（17）的线值槽属族 5，**只读不写**；她的角色字段同样只读一处
 *     （粉丝信计数，姐妹共演的门，见 step_lust）；
 *   - 离队走拍板 A1：演出收尾后自然消失，段里不写 `['leave', 24]`。
 *     她离队后 endreset 把 2806 归零，本函数因不在场直接退出。
 *
 * 三档值（稿第四节原定的 760／761／762，2026-10-24 裁决改落 portcflag，
 * 统一 ADR-0001 口径。引擎按中文显示名解析这张扩展表，名字错一个字读写就
 * 静默失效，故名字只在本文件顶部定义一次，注释里标出与稿的对应）：
 *   760 土气值 → `莉莉·土气`（id 43）　0 到 100。起手 100，每天最多掉两点
 *       （书库熟练度到 20 掉一点、粉丝信到 20 掉一点）。她越是被认字与被看，
 *       土气掉得越快。**稿第五节的字面是「100 减两项」，那样永远到不了 0、
 *       50 档以上的门槛全部锁死；这里按稿第四节表格「100 到 0，每日至多减二」
 *       实现成每日递减。**
 *   761 归乡念 → `莉莉·归乡念`（id 44）　0 到 100，只涨不跌。公开许可开着
 *       每天 +2，玛奥离队每天 +1。两条线的分岔点就在这：开过公开许可就回不到
 *       恋慕 80 档，没开过就到不了淫乱 200 档。这是拍板 B1 的「自然关门」。
 *   762 召来时的玛奥线 → `莉莉·姐姐当时`（id 45）　0 未记／1 玛奥在淫乱
 *       （线值 110 以上）／2 玛奥在恋慕（线值 10 到 90）。惰性快照，写一次后
 *       不再改：玛奥一离队她的线值就被清场，活读会把「她姐姐曾经是什么样」
 *       也一起抹掉。
 *
 * 计数器（`yml/PortCFlag.yml` 登记名）：
 *   `莉莉·相处天数`（id 37）　线值非零的每一天 +1，也是土气值起手「只此一次」的凭据。
 *   `莉莉·卖身`（id 38）　　　公开许可开着的每一天 +1。
 *
 * 两处取舍（2026-10-24 第二轮裁决保留，别当 bug 改掉）：
 *   1. 线值 20 转 110 要过 `好感 >= 2000` 的门，**不立即转**。稿第五节原话
 *      是「立即转 110（cflag:24:2 >= 2000）」，这里取括号里的门槛、不取「立即」。
 *      代价是淫乱角色会在 20 停几天，而 20 与恋慕线的小节 2 同号，停着的那
 *      几天会先演「姐姐的交换」，好感够了再改道 110。理由：好感 2000 是这段
 *      关系的起手条件，跳过它等于淫乱支开场即挂牌。
 *   2. 土气值按每日递减实现（见上「三档值」里 760 那一条），不按稿第五节
 *      的字面绝对值算。
 */
const era = require('#/era-electron');
const era_exflag = require('#/era-utils/era-exflag');
const L = require('#/event/line-common');

const CID = 24;
/** 玛奥。只读三处：线值槽、公开演出计数、是否还在队里。 */
const MAO = 17;

/* 三档值（稿第四节的 760-762，改落 portcflag 名；名字必须与 yml 逐字一致） */
const P_CLUMSY = '莉莉/土气';
const P_HOMESICK = '莉莉/归乡念';
const P_MAO_SNAP = '莉莉/姐姐当时';

/* 复用既有 cflag，一个都不新开 */
const C_AFFECTION = 2; // 好感
const C_FIRST_TRAIN = 201; // 初调教状态机
const C_MANIA = 494; // 狂热度
const C_VIEWS = 495; // 浏览数
const C_FANMAIL = 496; // 粉丝信
const C_PUBLIC = 497; // 公开许可（写点在 END6_11 的段尾）
const C_BIZ = 1700; // 风俗熟练度（职种 400）
const C_LIB = 1707; // 图书管理员熟练度（职种 407）

/**
 * 恋慕阶梯（小节 1 到 9）。一次只跳一档，条件不够就停在原档。
 * 档名与门槛照稿第五节的原表，没有加码也没有放宽。
 *
 * @param {number} stage 当前线值
 * @param {number} clumsy 土气值（`莉莉·土气`）
 * @param {number} homesick 归乡念（`莉莉·归乡念`）
 * @returns {number} 跳档后的线值（不跳时原样返回）
 */
function step_love(stage, clumsy, homesick) {
  // 10 姐姐的交换：好感 2000 且初调教已过
  if (stage >= 10 && stage < 20) {
    if (L.cflag(CID, C_AFFECTION) >= 2000 && L.cflag(CID, C_FIRST_TRAIN) >= 1) {
      return 20;
    }
    return stage;
  }
  // 20 嘴硬
  if (stage >= 20 && stage < 30) {
    if (L.cflag(CID, C_AFFECTION) >= 5000) {
      return 30;
    }
    return stage;
  }
  // 30 认命
  if (stage >= 30 && stage < 40) {
    if (L.cflag(CID, C_AFFECTION) >= 10000) {
      return 40;
    }
    return stage;
  }
  // 40 换下的旧剑：土气掉了三成，且有一道屈服刻印
  if (stage >= 40 && stage < 50) {
    if (clumsy <= 70 && L.mark(CID, 2) >= 1) {
      return 50;
    }
    return stage;
  }
  // 50 学说话：土气掉到一半以下，两项能力合计到八
  if (stage >= 50 && stage < 60) {
    if (clumsy <= 55 && L.abl(CID, 10) + L.abl(CID, 16) >= 8) {
      return 60;
    }
    return stage;
  }
  // 60 姐姐的工：书库做到二十或顺从侍奉达标
  if (stage >= 60 && stage < 70) {
    if (clumsy <= 40 && (L.cflag(CID, C_LIB) >= 20 || L.abl(CID, 13) >= 4 || L.abl(CID, 15) >= 4)) {
      return 70;
    }
    return stage;
  }
  // 70 姐妹对照：土气剩四分之一，且没被挂出去卖过
  if (stage >= 70 && stage < 80) {
    if (clumsy <= 25 && homesick <= 20) {
      return 80;
    }
    return stage;
  }
  // 80 敢站在这里的女人：土气归零，顺从或话术到八（2026-10-25 拍板 2A 从 10 降为 8）
  if (stage >= 80 && stage < 90) {
    if (clumsy === 0 && (L.abl(CID, 10) >= 8 || L.abl(CID, 15) >= 8)) {
      return 90;
    }
    return stage;
  }
  return stage;
}

/**
 * 淫乱阶梯（小节 11 到 22，终段 22 对应线值 220）。
 * 一次只跳一档；150 档的姐妹共演缺条件时停档一天，不倒退。
 *
 * @param {number} stage 当前线值
 * @param {number} clumsy 土气值（`莉莉·土气`）
 * @param {number} homesick 归乡念（`莉莉·归乡念`）
 * @returns {number} 跳档后的线值（不跳时原样返回）
 */
function step_lust(stage, clumsy, homesick) {
  // 110 第一次被看
  if (stage >= 110 && stage < 120) {
    if (L.cflag(CID, C_VIEWS) >= 1) {
      return 120;
    }
    return stage;
  }
  // 120 村女的标签
  if (stage >= 120 && stage < 130) {
    if (L.cflag(CID, C_FANMAIL) >= 3) {
      return 130;
    }
    return stage;
  }
  // 130 土气剥落：土气掉了三成，粉丝信到六
  if (stage >= 130 && stage < 140) {
    if (clumsy <= 70 && L.cflag(CID, C_FANMAIL) >= 6) {
      return 140;
    }
    return stage;
  }
  // 140 风俗的熟手：职种 400 的熟练度到十五 或 欲望>=5
  if (stage >= 140 && stage < 150) {
    if (L.cflag(CID, C_BIZ) >= 15 || L.abl(CID, 11) >= 5) {
      return 150;
    }
    return stage;
  }
  // 150 姐妹共演（2026-10-25 拍板 2A：只需玛奥在队或莉莉自己粉丝信>=12，不强制玛奥也走淫乱卖片）
  if (stage >= 150 && stage < 160) {
    if (L.present(MAO) || L.cflag(CID, C_FANMAIL) >= 12) {
      return 160;
    }
    return stage;
  }
  // 160 录像女王
  if (stage >= 160 && stage < 170) {
    if (L.cflag(CID, C_FANMAIL) >= 25 && L.cflag(CID, C_MANIA) >= 25) {
      return 170;
    }
    return stage;
  }
  // 170 村子里的名字
  if (stage >= 170 && stage < 180) {
    if (clumsy <= 30 && (L.cflag(CID, C_BIZ) >= 30 || L.abl(CID, 11) >= 6)) {
      return 180;
    }
    return stage;
  }
  // 180 彻底堕落
  if (stage >= 180 && stage < 190) {
    if (L.mark(CID, 2) >= 3 && L.cflag(CID, C_FANMAIL) >= 40) {
      return 190;
    }
    return stage;
  }
  // 190 母猪落款（2026-10-25 拍板 2A：不强制和野狗兽奸300次拿【牝犬】，卖淫/自慰中毒>=3 或 欲望>=8 同样放行）
  if (stage >= 190 && stage < 200) {
    if (
      (L.talent(CID, 136) === 1 || L.abl(CID, 37) >= 3 || L.abl(CID, 31) >= 3 || L.abl(CID, 11) >= 8) &&
      homesick >= 50
    ) {
      return 200;
    }
    return stage;
  }
  // 200 终极的快乐：粉丝信到六十，归乡念到七十五
  if (stage >= 200 && stage < 220) {
    if (L.cflag(CID, C_FANMAIL) >= 60 && homesick >= 75) {
      return 220;
    }
    return stage;
  }
  return stage;
}

/**
 * 每日推进：返回 Promise<void>。自己判在场，自己判终止。
 * 不在场或线值零时什么都不做（定线在 event-endcheck.js 的 LINE_STARTERS）。
 */
async function daily() {
  // 离队后不推进：清场由 endreset 负责
  if (!L.present(CID)) {
    return;
  }

  const start = era_exflag.route_24;
  // 线值零 = 还没定线，等 LINE_STARTERS 把素质翻成 10 或 20
  if (start === 0) {
    return;
  }

  const love = L.talent(CID, 85) === 1;
  const lust = L.talent(CID, 76) === 1;
  const affection = L.cflag(CID, C_AFFECTION);

  // ==== 每日写点（稿第五节头部那四行） ====

  // 762 惰性快照，写一次后不再改
  if (L.pflag(CID, P_MAO_SNAP) === 0) {
    const mao_line = era_exflag.route_17; // 只读玛奥的槽
    if (mao_line !== 0) {
      L.set_pflag(CID, P_MAO_SNAP, mao_line >= 110 ? 1 : 2);
    }
  }

  // 760 起手 100：线值 10 或 110、`莉莉·相处天数` 还是零的那一天，只此一次
  let clumsy = L.pflag(CID, P_CLUMSY);
  if (
    (start === 10 || start === 110) &&
    L.pflag(CID, '莉莉/相处天数') === 0 &&
    clumsy === 0
  ) {
    clumsy = 100;
  }
  // 每天最多掉三点：陷落自然蜕变一点，书库认字一点，被看过一点（2026-10-25 拍板 2A 加速纯爱线土气剥落）
  const peel =
    (love || lust ? 4 : 0) +
    (L.cflag(CID, C_LIB) >= 20 ? 2 : 0) +
    (L.cflag(CID, C_FANMAIL) >= 20 ? 2 : 0);
  clumsy = Math.max(0, clumsy - peel);
  L.set_pflag(CID, P_CLUMSY, clumsy);

  // 761 归乡念：公开许可开着 +5，玛奥离队 +1，上限 100
  let homesick = L.pflag(CID, P_HOMESICK);
  if (L.cflag(CID, C_PUBLIC)) {
    homesick += 5;
    L.add_pflag(CID, '莉莉/卖身', 1);
  }
  if (!L.present(MAO)) {
    homesick += 1;
  }
  homesick = Math.min(100, homesick);
  L.set_pflag(CID, P_HOMESICK, homesick);

  // `莉莉·相处天数` 放在写点最后：起手判定靠它还认得出「第一天」
  L.add_pflag(CID, '莉莉/相处天数', 1);

  // ==== 换线（稿第七节） ====

  let stage = start;
  if (stage === 20) {
    // 20 是定线过渡值，好感过 2000 才转 110。没到的日子就停在 20：这一段
    // 与恋慕线的小节 2 同一个号，停着的那几天会先演「姐姐的交换」，
    // 好感够了再由本行改道 110（稿第五节的写法，保留）
    if (lust && !love && affection >= 2000) {
      stage = 110;
    }
  } else {
    // 纯淫乱线值一律改道 110（稿第二节「每日第一步必须过」）
    stage = L.normalize_start(stage, love, lust);
  }

  // 淫乱回恋慕：归乡念到 20 以内才许重置。归乡念只涨不跌，开过一次公开许可
  // 就回不去。这道门落在她自己签过的东西上，不靠额外的硬锁（拍板 B1）
  //
  // 只看爱慕、不看淫乱：两素质同亮时爱慕优先（同既有四线的 else-if 次序）。
  // 若这里也要求「没有淫乱」，同亮的角色会卡在 110 上，两边都不许动。
  if (love && stage >= 110 && stage <= 220 && homesick <= 20) {
    era_exflag.route_24 = 10;
    return; // 重置当天不跳档，隔天从第一段重新演
  }

  // ==== 阶梯 ====

  if (stage < 100) {
    if (love) {
      stage = step_love(stage, clumsy, homesick);
    }
  } else if (lust && !love) {
    // 两素质同亮时爱慕优先，与既有四线的 else-if 次序同构
    // （event-endcheck.js 的淫乱支都排在爱慕支之后，爱慕成立就不走淫乱）。
    stage = step_lust(stage, clumsy, homesick);
  }

  // 只进不退；换线时的倒退在上面单独写回
  era_exflag.route_24 = L.step_to(start, stage);
}

module.exports = { daily, CID };
