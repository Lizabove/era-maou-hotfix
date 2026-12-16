/**
 * @file run_endcheck 主线剧情监测全链（issue #116：S4「可空转」实现）。
 *
 * 调用关系（全库唯一调用点，已查实）：ere/event/event-nextday.js 的
 * run_event_newday 尾部（「主线剧情监测」，每日一次）。
 *
 * 本工单边界（#112 父票定「可空转」）：
 *   - 真做：endreset 十一角清场、endcheck_main 五条线、endcheck_chara 的
 *     七条素质定线与四条子判定**调用**、END 族分派循环。这些是纯 flag
 *     读写，无演出，是后续阶段的挂接面。
 *   - 四条角色线推进判定（endcheck_spade / endcheck_square /
 *     endcheck_godness / endcheck_godness_sky_temple / endcheck_princess）
 *     自 #404（N20）起为真身（见下方各函数）；ending_n 演出同一工单实现
 *     （ere/event/event-ending.js）。
 *
 * 说明：
 *   - GETCHARA(n) 按登记号寻址；ere 侧登记号已扁平化为角色号
 *     （#21，addCharacter(17) 后 cid=17），在场判定即列表包含。
 *   - EX_FLAG:2801-2815 读写一律走包装层（era-exflag.js，#113 落表）；
 *     葵希罗线的定线与清场落 FLAG 侧（era-flag.js 的 route_34，读写同侧
 *     自洽；族 15 无脚本、不进分派，该线值无消费者）。反叛结局的
 *     FLAG:2816 写入同样无消费点（死写入，保留）。
 *   - cflag/talent 的读是跨域读，放行（ADR-0002「跨域读放行」），直读
 *     + || 0 缺省处理（#13：未声明下标读得 undefined）。
 *   - 四条线状态机里的 `SIF` **只护住紧接的下一行**（该语法忽略缩进，
 *     条件语句不形成块）：endcheck_square 里 30-40 档的计数器清零在
 *     分支内无条件执行，不是书写错误，按现状保留，见该函数内注释。
 *     同理 endcheck_godness 各档里的 `SIF DAY:1 …` 只护住跳档那一行。
 */

// 【悬赏 2026-10-24 P1】事件上报
const { quest_report, quest_state_daily } = require('#/system/quest-bus');
// 【实绩 2026-10-24 P2】每日批量判定
const { check_achievements } = require('#/system/achievement-bus');
const { era_day_limit, is_sandbox_mode } = require('#/system/merit-rules');
const { on, TIER } = require('#/system/event/registry');
const {
  closed_ending, heaven_access, heaven_final_done, mark_ending, normal_already_paid,
} = require('#/event/ending-state');
const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { END_FAMILY } = require('#/event/ending-family');
const { ending_heaven_final, ending_n, ending_input, heaven_rescue } = require('#/event/event-ending');
// 狂王线（2026-10-23）：四门全破 + 金红桃审问 / 狂王城 / END15
const {
  kyouou_daily,
  kyouou_double_daily,
} = require('#/event/event-kyouou');
// 葵希罗余波/妊娠/生产（K34 第三批）
const { k34_daily } = require('#/event/event-k34');

/**
 * RAND:N（0..N-1）的缺省实现（dungeon-lvup.js 同款）。四条线状态机
 * 只有两处随机（银黑桃 151 档以上的乳业收入 RAND:200、黑方片 300 档的
 * RAND:5），均由调用点可注入的随机源承担——测试给确定性源（#344）。
 */
function default_rand(n) {
  return Math.floor(Math.random() * n);
}

/** 二维表读点：未声明下标读得 undefined（#13），包装层同款 || 0 缺省处理 */
function get(name) {
  return era.get(name) || 0;
}

/** GETCHARA(n) 的等价物：在场返回角色号（= cid，#21 扁平化），不在场 -1 */
function get_chara(no) {
  if (!era.getAddedCharacters().includes(no)) return -1;
  const st = era.get(`cflag:${no}:1`) || 0;
  if (st === 2 || st === -1) return -1;
  return no;
}

/**
 * 每日清场。剧情角色不在场则清对应线 flag；**银黑桃/黑方片/嘉德有段位
 * 检查**——推进到离队死亡段（300/500+）后不归零重走。
 *
 * 黑方片的 `< 300` 豁免是本移植补的（原版 `@ENDRESET` 对 2811 无豁免），
 * 与 `endcheck_square` 的调用守卫成对，理由见该函数头注。
 */
function endreset() {
  // 玛奥（角色号 17）
  if (get_chara(17) < 0) {
    era_exflag.route_17 = 0;
  }
  // 金红桃（20）
  if (get_chara(20) < 0) {
    era_exflag.route_20 = 0;
  }
  // 银黑桃（21）——段位 >= 300（放走/死亡段）不清
  if (get_chara(21) < 0 && era_exflag.route_21 < 300) {
    era_exflag.route_21 = 0;
  }
  // 黑方片（22）——段位 >= 300（放走/死亡段）不清，同银黑桃
  if (get_chara(22) < 0 && era_exflag.route_22 < 300) {
    era_exflag.route_22 = 0;
  }
  // 白梅花（23）
  if (get_chara(23) < 0) {
    era_exflag.route_23 = 0;
  }
  // 莉莉（24）
  if (get_chara(24) < 0) {
    era_exflag.route_24 = 0;
  }
  // 琼（31）
  if (get_chara(31) < 0) {
    era_exflag.route_31 = 0;
  }
  // 普林希斯（32）
  if (get_chara(32) < 0) {
    era_exflag.route_32 = 0;
  }
  // 嘉德（33）——清场检查读自家线值 2810：写入侧是 2810，若误读银黑桃的
  // 2814，则 2814 < 500 恒真、检查形同虚设，嘉德离队后会每天清 2810——
  // #649 改正为读 2810，与写入同侧
  if (get_chara(33) < 0 && era_exflag.route_33 < 500) {
    era_exflag.route_33 = 0;
  }
  // 狂王线（route_34 / flag:2815）为战役结局线（END15_1 胜 / END15_2 败 / END15_3 反叛），不由 34 号是否在场清零
  // 菲娅（35）
  if (get_chara(35) < 0) {
    era_exflag.route_35 = 0;
  }
  // 露露姆（37）
  if (get_chara(37) < 0) {
    era_exflag.route_37 = 0;
  }
}

/**
 * 全局判定：五条线。2802/2803/2804 原本的消费者是 debug_check（event-turnend.js
 * 的「失控事件」）；该事件已于 2026-10-22 整段封存，2802 随反作弊资金判定
 * 一并删除、2803/2804 的写点也已删除（见函数体内的封存注）。
 */
function endcheck_main() {
  // 大限当天且主线空闲（2801 == 0 未起步，或 >= 90 真结局收尾中）→ 置 99。
  // 只作主线进度记录，不是天界结局或继承资格凭证。
  if (
    era_flag.day_count === era_day_limit() &&
    (era_exflag.first_run_deadline === 0 || era_exflag.first_run_deadline >= 90)
  ) {
    era_exflag.first_run_deadline = 99;
  }

  // —— 资金异常判定已按操作者要求**删除**（反作弊移除）——
  // 原先这里：`if (era_flag.money > legit_money + 8766) money_cheat_ending = 10;`
  // → 分派循环会拼出 `END2_1`（无定义、静默；反作弊计数器与剧情 flag 区间
  // 的碰撞，见 docs/research/ending-paths.md 第一节）。
  // 删因同 `event-turnend.js`：该判定是 MOD 追加的，正常游玩会误伤。
  // `legit_money` 本身仍各处成对维护（此处不再消费）。

  // —— 奴隶魔力过载（EX_FLAG:2803）与魔王自爆（EX_FLAG:2804）两段判定
  //    已随「失控事件」整体封存（2026-10-22，操作者要求；原实现与删因见
  //    event/event-turnend.js 的「封存记录」注释块）。此处不再置位：
  //    2803/2804 现在是**只有声明、没有写点也没有读者**的存档字段，
  //    保留是为了旧存档仍能正常读写。

  // 反叛判定：威望（EX_FLAG:99）耗尽 → FLAG 侧 2816 置 10。
  // 2026-10-23 狂王线：同时把狂王线值推到 30（END15_3 反叛结局）；
  // 已经定过线（10/20 及之后）的不覆盖。
  if (era_exflag.prestige <= 0) {
    era_flag.rebellion_ending = 10;
    if ((era_flag.route_34 || 0) < 10) {
      era_flag.route_34 = 30;
    }
  }
}

/**
 * 七角素质定线表。结构：角色在场 && 线 flag == 0 → TALENT:85 恋慕置 10 /
 * TALENT:76 淫乱置 20。no = 角色号；holder/name = 线 flag 所在的包装层对象
 * 与访问器名（葵希罗线在 FLAG 侧，见文件头）。
 */
const LINE_STARTERS = [
  { no: 17, holder: era_exflag, name: 'route_17' }, // 玛奥
  { no: 20, holder: era_exflag, name: 'route_20' }, // 金红桃
  { no: 23, holder: era_exflag, name: 'route_23' }, // 白梅花
  { no: 24, holder: era_exflag, name: 'route_24' }, // 莉莉
  { no: 31, holder: era_exflag, name: 'route_31' }, // 琼
  { no: 32, holder: era_exflag, name: 'route_32' }, // 普林希斯
  { no: 37, holder: era_exflag, name: 'route_37' }, // 露露姆（族 21）
];

/**
 * C 区六条角色线（2026-10-24 落地的空白角色线）+ 露露姆线（2026-10-25 拍板 3A）的每日推进模块表。
 * 键 = 角色号，值 = `event/line-<名>.js` 的模块名。
 * 形状与要求见 `_dev/C区-角色线/02-落地技术约定.md` 第三节：
 * 每条线导出 `{ daily, CID }`，`daily()` 自判在场 / 自判终止。
 *
 * **按名加载、缺文件跳过**：六个文件由六个并行任务落地，谁先写完与
 * 本文件无关；这里宁可当月少推一条线，也不能因为一次 require 失败把
 * 整条每日链（endcheck → 分派 → 实绩）打断。
 * 表驱动而不是六段 `if`：加线只改这张表。
 */
const LINE_DAILY = [
  { cid: 17, name: 'mao' }, // 玛奥（族 5）
  { cid: 20, name: 'heart' }, // 金红桃（族 13）
  { cid: 23, name: 'club' }, // 白梅花（族 12）
  { cid: 24, name: 'lily' }, // 莉莉（族 6）
  { cid: 31, name: 'qiong' }, // 琼（族 8）
  { cid: 32, name: 'princeth' }, // 普林希斯（族 9）
  { cid: 37, name: 'lulum' }, // 露露姆（族 21）
];

/**
 * 模块名 → 加载器。require 的实参必须是**字面量**（引擎的 `#/` 别名按
 * 静态路径解析），所以不能写成 `require(\`#/event/line-${name}\`)`；
 * 表驱动就落在这个字典上。
 */
const LINE_REQUIRE = {
  mao: () => require('#/event/line-mao'),
  heart: () => require('#/event/line-heart'),
  club: () => require('#/event/line-club'),
  lily: () => require('#/event/line-lily'),
  qiong: () => require('#/event/line-qiong'),
  princeth: () => require('#/event/line-princeth'),
  lulum: () => require('#/event/line-lulum'),
};

/**
 * 角色线推进：七条素质定线真做；四个推进状态机（好感/阶段计数器逐级爬段）
 * 自 #404 起为真身，见下方各 endcheck_* 函数。
 */
async function endcheck_chara() {
  for (const starter of LINE_STARTERS) {
    if (get_chara(starter.no) > 0) {
      // 线 flag 未起步才定线
      if (starter.holder[starter.name] === 0) {
        // TALENT:85 恋慕 / TALENT:76 淫乱（素质定线，直读子表）
        if (era.get(`talent:${starter.no}:85`) || 0) {
          starter.holder[starter.name] = 10;
        } else if (era.get(`talent:${starter.no}:76`) || 0) {
          starter.holder[starter.name] = 20;
        }
      }
    }
  }

  // 银黑桃（21）：在场且段位 < 300 才判定（300+ 是放走/死亡段）
  if (get_chara(21) > 0 && era_exflag.route_21 < 300) {
    await endcheck_spade();
  }
  // 黑方片（22）：在场即判定；**离队后停在 300 档也继续判定**（见下）
  if (get_chara(22) > 0 || era_exflag.route_22 >= 300) {
    endcheck_square();
  }
  // 嘉德（33）：< 500 段在场判定；>= 500 段离队后转天神宫线
  if (
    (get_chara(33) > 0 && era_exflag.route_33 < 500) ||
    era_exflag.route_33 >= 500
  ) {
    if (get_chara(33) > 0) {
      endcheck_godness();
    } else {
      endcheck_godness_sky_temple();
    }
  }
  // 菲娅（35）：判定状态机含线起步（2807 = 10 初次会面）
  if (get_chara(35) > 0) {
    endcheck_princess();
  }

  // —— C 区六条角色线的每日推进机（2026-10-24）——
  // 六条线各自的推进住在 event/line-<名>.js，形状照
  // `_dev/C区-角色线/02-落地技术约定.md` 第三节：`module.exports = { daily, CID }`。
  // 这里只管「在场就调一次 daily()」；各线自己判终止、自己写线值。
  // 在场判定用本文件已有的 get_chara()（:65-67），不另写一份。
  //
  // 装载：**每个都 try/catch**——六条线是六个并行任务，文件可能还没落地。
  // 缺文件只跳过（那条线当日不推进），不能让整条每日链一起断。
  // 用字面量 require：`#/` 是引擎的别名，路径必须写成静态可解析的形状。
  for (const line of LINE_DAILY) {
    if (get_chara(line.cid) <= 0) {
      continue;
    }
    let mod = null;
    try {
      mod = LINE_REQUIRE[line.name]();
    } catch (_) {
      // 该线模块还没落地：跳过（见上）。文件到位后下一次日常即生效。
      mod = null;
    }
    if (mod && typeof mod.daily === 'function') {
      await mod.daily();
    }
  }
}

/**
 * endcheck_square：黑方片线（角色 22）的每日推进。
 *
 * 线值 EX_FLAG:2811：10-90 是恋慕线的逐档推进，110-200 是淫乱线，300-310
 * 是「放走/死亡」段（爱慕淫乱互换重置与 300 档）。计数器
 * CFLAG:22:515 承担「材料累积到阈值才跳档」。
 *
 * **300 档的可达性（与调用点上方的守卫、endreset 的段位豁免成对，
 * 改一处必须改另两处）**：原版靠「场上同时存在第二个 NO=22 角色」让
 * `@ENDRESET`（`ENDINGDATA.ERB:12-14`，对 2811 **无**段位豁免）的清场
 * 不成立，从而保住 300 并每日掷骰到 310 ——第二个 NO=22 来自侵略模块
 * 东堡垒的 `ADDCHARA 22`（`侵略\ARCANA_FORT.ERB:393-398`，胜利分支
 * 保留该骑士；原版允许同番号多角色）。本移植是扁平化模型
 * （角色号 = 预设号，#21）**无法存在同号角色**，故改用
 * 「`route_22 >= 300` 即继续判定」代替「存在同号角色」，
 * 净效果对齐原版可达性（黑方片离队 → 300 → 每日 1/5 → 310 → END11_31）。
 * **副作用：比原版略易达**（不需真去东堡垒留一个同号骑士）。
 *
 * 离队后以 `cid = -1` 调用是安全的：300 档只读 `route_22` 并掷骰，
 * 上方两个重置块都被 `talent()` 门挡住（-1 槽读 0，不写角色）。
 *
 * @param {(n: number) => number} [rand] RAND:5 的随机源（300 档掷骰）
 */
function endcheck_square(rand = default_rand) {
  const cid = get_chara(22); // GETCHARA(22)：不在场为 -1（读数全 0）
  const cflag = (idx) => get(`cflag:${cid}:${idx}`);
  const talent = (idx) => get(`talent:${cid}:${idx}`);

  // 通过实验室爱慕淫乱互换将导致剧情线重置
  if (
    talent(85) === 1 &&
    era_exflag.route_22 >= 100 &&
    era_exflag.route_22 <= 200
  ) {
    era_exflag.route_22 = 10; // 恋慕线起始 1
    era.set(`cflag:${cid}:515`, 0);
  } else if (
    talent(76) === 1 &&
    talent(85) !== 1 &&
    // 【2026-10-24 3C 修复】下界从 30 改到 20：`LINE_STARTERS`（本文件 :184-197）
    // 对【淫乱】定线写的是 **20**，而本线的淫乱入口原先只认 `>= 30`、起步口
    // 又只认 `< 10`，两头都不接 ⇒ 纯淫乱的黑方片会**永久卡在 20/21**（新六线
    // 用 `normalize_start` 绕开了，旧两线一直带着这个病）。改 20 后与
    // `line-common.normalize_start` 的语义一致；`talent(85) !== 1` 是护住
    // 恋慕线第 20 档（爱与淫同时亮时爱慕优先，与 21/22 既有的 else-if 次序同构）。
    ((era_exflag.route_22 >= 20 && era_exflag.route_22 <= 100) ||
      (era_exflag.route_22 >= 300 && era_exflag.route_22 <= 310))
  ) {
    era_exflag.route_22 = 110; // 淫乱线起始 10
    era.set(`cflag:${cid}:515`, 0);
  }

  // 恋慕线（TALENT:85）阶梯。快照 stage：ELSEIF 链内只有一支命中
  const stage = era_exflag.route_22;
  const love = talent(85) === 1;
  if (love && cflag(2) >= 2000 && stage < 10) {
    era_exflag.route_22 = 10; // 起步
  } else if (stage >= 10 && stage < 20) {
    if (love && cflag(2) >= 5000) {
      era_exflag.route_22 = 20;
    }
  } else if (stage >= 20 && stage < 30) {
    if (love && cflag(2) >= 10000) {
      era_exflag.route_22 = 30;
    }
  } else if (stage >= 30 && stage < 40) {
    // SIF 只护住本档的跳档，计数器清零在下一行、分支内
    // 无条件执行（该语法忽略缩进，本文件头注有据）——状态机的既有行为，保留不扩成 SIF 块
    if (love && get(`abl:${cid}:10`) + get(`abl:${cid}:16`) >= 14) {
      era_exflag.route_22 = 40;
    }
    era.set(`cflag:${cid}:515`, 0);
  } else if (stage >= 40 && stage < 50) {
    if (love && cflag(515) >= 3) {
      era_exflag.route_22 = 50;
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (stage >= 50 && stage < 60) {
    if (love && cflag(515) >= 7) {
      era_exflag.route_22 = 60;
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (stage >= 60 && stage < 70) {
    if (love && cflag(515) >= 12) {
      era_exflag.route_22 = 70;
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (stage >= 70 && stage < 80) {
    if (love && cflag(515) >= 18) {
      era_exflag.route_22 = 80;
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (stage >= 80 && stage < 90) {
    if (love && cflag(515) >= 25) {
      era_exflag.route_22 = 90;
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (stage === 300) {
    // 300 档：1/5 概率推进到 310（无门槛，计数器不动）。
    // 300 档以下还有一段被 `;` 注释掉的代码，不移植
    if (rand(5) === 0) {
      era_exflag.route_22 = era_exflag.route_22 + 10;
    }
  }

  // 【2026-10-25 拍板 3A】黑方片淫乱线（TALENT:76，110-200 阶梯补全）
  const lust_stage = era_exflag.route_22;
  const lust = talent(76) === 1;
  if (lust && cflag(2) >= 2000 && lust_stage < 10) {
    era_exflag.route_22 = 110;
    era.set(`cflag:${cid}:515`, 0);
  } else if (lust_stage >= 110 && lust_stage < 120) {
    if (lust && cflag(2) >= 5000) {
      era_exflag.route_22 = 120;
    }
  } else if (lust_stage >= 120 && lust_stage < 130) {
    if (cflag(515) >= 2) {
      era_exflag.route_22 = 130;
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (lust_stage >= 130 && lust_stage < 140) {
    if (lust && cflag(2) >= 10000) {
      era_exflag.route_22 = 140;
    }
  } else if (lust_stage >= 140 && lust_stage < 150) {
    if (
      lust &&
      get(`abl:${cid}:11`) >= 6 &&
      get(`abl:${cid}:17`) >= 3 &&
      get(`talent:${cid}:0`) === 0
    ) {
      era_exflag.route_22 = 150;
      era.set(`cflag:${cid}:515`, 0);
    }
  } else if (lust_stage >= 150 && lust_stage < 160) {
    if (lust && cflag(515) >= 3) {
      era_exflag.route_22 = 160;
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (lust_stage >= 160 && lust_stage < 170) {
    if (lust && cflag(515) >= 7) {
      era_exflag.route_22 = 170;
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (lust_stage >= 170 && lust_stage < 180) {
    if (lust && cflag(515) >= 12) {
      era_exflag.route_22 = 180;
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (lust_stage >= 180 && lust_stage < 190) {
    if (lust && cflag(515) >= 18) {
      era_exflag.route_22 = 190;
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (lust_stage >= 190 && lust_stage < 200) {
    if (lust && cflag(515) >= 25) {
      era_exflag.route_22 = 200;
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  }
}

/**
 * endcheck_spade：银黑桃线（角色 21）的每日推进。
 *
 * 线值 EX_FLAG:2814：30-90 恋慕 / 110-200 淫乱 / 300-310 放走段；
 * 151 档以上每日产奶收入（MONEY 与 EX_FLAG:4444 同步）。原清单里
 * `[SKIPSTART]…[SKIPEND]` 段（CFLAG:1 == 9 的离队处置）是被主动括起来的
 * 死代码，不移植。
 *
 * @param {(n: number) => number} [rand] RAND:200 的随机源（乳业收入）
 */
async function endcheck_spade(rand = default_rand) {
  const cid = get_chara(21);
  const cflag = (idx) => get(`cflag:${cid}:${idx}`);
  const talent = (idx) => get(`talent:${cid}:${idx}`);

  // 151 档以上：乳业收入 = (线值-140)/10 × (RAND:200 + 200)
  if (era_exflag.route_21 >= 151) {
    const income =
      Math.trunc((era_exflag.route_21 - 140) / 10) * (rand(200) + 200);
    era.print(`银黑桃乳业获得的收入desu，一共${income}哟～`); // PRINTFORMW
    await era.waitAnyKey();
    era_flag.money = era_flag.money + income; // MONEY +=
    era_exflag.legit_money = era_exflag.legit_money + income;
  }

  // 通过实验室爱慕淫乱互换将导致剧情线重置
  if (
    talent(85) === 1 &&
    era_exflag.route_21 >= 110 &&
    era_exflag.route_21 <= 200
  ) {
    era_exflag.route_21 = 30; // 恋慕线起始 3
    era.set(`cflag:${cid}:515`, 0);
  } else if (
    talent(76) === 1 &&
    talent(85) !== 1 &&
    // 【2026-10-24 3C 修复】同黑方片：`LINE_STARTERS` 给纯淫乱角色写 20，
    // 而本线的淫乱入口原先只认 `>= 30` ⇒ 银黑桃会卡死在 20/21 不动。
    // 下界改 20、并加 `talent(85) !== 1` 护住恋慕线第 20 档。
    era_exflag.route_21 >= 20 &&
    era_exflag.route_21 <= 100
  ) {
    era_exflag.route_21 = 110; // 淫乱线起始 11
    era.set(`cflag:${cid}:515`, 0);
  }

  // 恋慕线（TALENT:85）
  const stage = era_exflag.route_21;
  const love = talent(85) === 1;
  if (love && cflag(2) >= 2000 && stage < 10) {
    era_exflag.route_21 = 10; // 起步
  } else if (stage >= 10 && stage < 20) {
    if (love && cflag(2) >= 5000) {
      era_exflag.route_21 = 20;
    }
  } else if (stage >= 20 && stage < 30) {
    if (love && cflag(2) >= 10000) {
      era_exflag.route_21 = 30;
    }
  } else if (stage >= 30 && stage < 40) {
    // SIF 只护住跳档那一行，计数器清零在分支内无条件（同 SQUARE）
    if (love && get(`abl:${cid}:10`) + get(`abl:${cid}:16`) >= 14) {
      era_exflag.route_21 = 40;
    }
    era.set(`cflag:${cid}:515`, 0);
  } else if (stage >= 40 && stage < 50) {
    if (love && cflag(515) >= 3) {
      era_exflag.route_21 = 50;
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (stage >= 50 && stage < 60) {
    if (love && cflag(515) >= 7) {
      era_exflag.route_21 = 60;
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (stage >= 60 && stage < 70) {
    if (love && cflag(515) >= 12) {
      era_exflag.route_21 = 70;
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (stage >= 70 && stage < 80) {
    if (love && cflag(515) >= 18) {
      era_exflag.route_21 = 80;
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (stage >= 80 && stage < 90) {
    if (love && cflag(515) >= 25) {
      era_exflag.route_21 = 90;
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (stage === 300) {
    if (love && cflag(515) >= 10) {
      era_exflag.route_21 = 310;
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  }

  // 淫乱线（TALENT:76）。**重新快照**：上面那支可能刚改过线值
  const lust_stage = era_exflag.route_21;
  const lust = talent(76) === 1;
  if (lust && cflag(2) >= 2000 && lust_stage < 10) {
    era_exflag.route_21 = 110; // 起步 11
    era.set(`cflag:${cid}:515`, 0);
  } else if (lust_stage >= 110 && lust_stage < 120) {
    if (lust && cflag(2) >= 5000) {
      era_exflag.route_21 = 120;
    }
  } else if (lust_stage >= 120 && lust_stage < 130) {
    // 这一档没有素质检查（有意保留）
    if (cflag(515) >= 2) {
      era_exflag.route_21 = 130;
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (lust_stage >= 130 && lust_stage < 140) {
    if (lust && cflag(2) >= 10000) {
      era_exflag.route_21 = 140;
    }
  } else if (lust_stage >= 140 && lust_stage < 150) {
    // 【2026-10-25 拍板 2A】露出癖 === 5 改为 >= 5（防升到 6-10 级反而卡死），B感觉放宽为 >= 8
    if (
      lust &&
      get(`abl:${cid}:1`) >= 8 &&
      get(`abl:${cid}:17`) >= 5 &&
      get(`talent:${cid}:78`) === 1 &&
      get(`talent:${cid}:0`) === 0
    ) {
      era_exflag.route_21 = 150;
      era.set(`cflag:${cid}:515`, 0);
    }
  } else if (lust_stage >= 150 && lust_stage < 160) {
    if (lust && cflag(515) >= 3) {
      era_exflag.route_21 = 160;
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (lust_stage >= 160 && lust_stage < 170) {
    if (lust && cflag(515) >= 7) {
      era_exflag.route_21 = 170;
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (lust_stage >= 170 && lust_stage < 180) {
    if (lust && cflag(515) >= 12) {
      era_exflag.route_21 = 180;
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (lust_stage >= 180 && lust_stage < 190) {
    if (lust && cflag(515) >= 18) {
      era_exflag.route_21 = 190;
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (lust_stage >= 190 && lust_stage < 200) {
    if (lust && cflag(515) >= 25) {
      era_exflag.route_21 = 200;
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  }
}

/**
 * endcheck_princess：菲娅线（角色 35）的每日推进。
 *
 * 线值 EX_FLAG:2807：10（初次会面）/ -10（崩坏态 → 当天 Bad Ending 占位段）/ 30-120 恋慕 /
 * 130-220 淫乱。160-170 档是空分支（判定已移到 aftertrain），
 * 保留为空分支。
 */
function endcheck_princess() {
  const cid = get_chara(35);
  const cflag = (idx) => get(`cflag:${cid}:${idx}`);
  const talent = (idx) => get(`talent:${cid}:${idx}`);

  // 初次会面：在场且线值 0 → 10
  if (get_chara(35) > 0 && era_exflag.route_35 === 0) {
    era_exflag.route_35 = 10;
  }

  // 通过实验室爱慕淫乱互换将导致剧情线重置（双素质同亮时爱慕优先，防 30<->130 乒乓死锁）
  if (talent(85) === 1 && era_exflag.route_35 >= 130) {
    era_exflag.route_35 = 30; // 恋慕线起始 3
    era.set(`cflag:${cid}:515`, 0);
  } else if (
    talent(76) === 1 &&
    talent(85) !== 1 &&
    era_exflag.route_35 >= 30 &&
    era_exflag.route_35 < 130
  ) {
    era_exflag.route_35 = 130; // 淫乱线起始 13
    era.set(`cflag:${cid}:515`, 0);
  }

  // 阶梯
  const stage = era_exflag.route_35;
  if (stage >= 10 && stage < 20) {
    // 【2026-10-25 拍板 1A】修复「先破处再刷快乐刻印即进 Bad End」的反直觉锁死：
    //   仅当攒出反抗刻印 Lv3（mark:3 >= 3）或无爱慕无淫乱下苦痛刻印 Lv3（mark:0 >= 3）时才进 -10 崩坏 Bad End；
    //   正常调教（快乐刻印 Lv3 或 屈服刻印 Lv3 或 顺从 >= 3 或 已获爱慕/淫乱）无论是否处女均推进至 20 档。
    if (
      get(`mark:${cid}:3`) >= 3 ||
      (get(`mark:${cid}:0`) >= 3 && !talent(85) && !talent(76))
    ) {
      era_exflag.route_35 = -10; // 崩坏态：当天分派 END7_-1（Bad Ending 占位段）
    } else if (
      get(`mark:${cid}:1`) >= 3 ||
      get(`mark:${cid}:2`) >= 3 ||
      get(`abl:${cid}:10`) >= 3 ||
      talent(85) === 1 ||
      talent(76) === 1
    ) {
      era_exflag.route_35 = 20;
    }
  } else if (stage >= 20 && stage < 30) {
    // 素质定线
    if (talent(85) === 1) {
      era_exflag.route_35 = 30; // 恋慕线起始 3
    } else if (talent(76) === 1) {
      era_exflag.route_35 = 130; // 淫乱线起始 13
    }
  } else if (stage >= 30 && stage < 40) {
    if (cflag(2) >= 2000) {
      era_exflag.route_35 = 40;
    }
  } else if (stage >= 40 && stage < 50) {
    if (cflag(2) >= 5000) {
      era_exflag.route_35 = 50;
    }
  } else if (stage >= 50 && stage < 60) {
    if (cflag(2) >= 10000) {
      era_exflag.route_35 = 60;
    }
  } else if (stage >= 130 && stage < 140) {
    if (cflag(2) >= 2000) {
      era_exflag.route_35 = 140;
    }
  } else if (stage >= 140 && stage < 150) {
    if (cflag(2) >= 5000) {
      era_exflag.route_35 = 150;
    }
  } else if (stage >= 150 && stage < 160) {
    if (cflag(2) >= 10000) {
      era_exflag.route_35 = 160;
    }
  } else if (stage >= 60 && stage < 70) {
    // 婚礼门槛：CFLAG:601 == 901
    if (cflag(601) === 901) {
      era_exflag.route_35 = 70;
      era.set(`cflag:${cid}:515`, 0);
    }
  } else if (stage >= 70 && stage < 80) {
    if (cflag(515) < 3) {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    } else {
      era_exflag.route_35 = 80;
    }
  } else if (stage >= 80 && stage < 90) {
    if (cflag(515) < 7) {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    } else {
      era_exflag.route_35 = 90;
    }
  } else if (stage >= 90 && stage < 100) {
    if (cflag(515) < 12) {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    } else {
      era_exflag.route_35 = 100;
    }
  } else if (stage >= 100 && stage < 110) {
    if (cflag(515) < 18) {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    } else {
      era_exflag.route_35 = 110;
    }
  } else if (stage >= 110 && stage < 120) {
    if (cflag(515) < 25) {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    } else {
      era_exflag.route_35 = 120; // 12 为菲娅恋慕线完结
    }
  } else if (stage >= 160 && stage < 170) {
    // 160 档演出完毕（161）或 aftertrain 推进时进入 170 档并归零计数器
    if (stage >= 161) {
      era_exflag.route_35 = 170;
      era.set(`cflag:${cid}:515`, 0);
    }
  } else if (stage >= 170 && stage < 180) {
    if (cflag(515) < 3) {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    } else {
      era_exflag.route_35 = 180;
    }
  } else if (stage >= 180 && stage < 190) {
    if (cflag(515) < 7) {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    } else {
      era_exflag.route_35 = 190;
    }
  } else if (stage >= 190 && stage < 200) {
    if (cflag(515) < 12) {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    } else {
      era_exflag.route_35 = 200;
    }
  } else if (stage >= 200 && stage < 210) {
    if (cflag(515) < 18) {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    } else {
      era_exflag.route_35 = 210;
    }
  } else if (stage >= 210 && stage < 220) {
    if (cflag(515) < 25) {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    } else {
      era_exflag.route_35 = 220; // 22 为菲娅淫乱线完结
    }
  }
  // 尾部 ELSE 空分支
}

/**
 * endcheck_godness：嘉德线（角色 33）的每日推进，线值 EX_FLAG:2810。
 *
 * 两片未完成区保留原状：
 *   - 首段与重置段整段被 `;` 注释掉（含恋慕线阶梯与 CFLAG:1 == 9 的
 *     离队处置），不移植；
 *   - 各档的 `SIF DAY:1 …` 只护住跳档那一行，计数器累加
 *     在分支内无条件执行（SIF 语义同 endcheck_square）；
 *   - 150 档内的 `EX_FLAG:2810 == 560` 与档区间矛盾，恒假——死分支，
 *     与 560 转移整体的不可达（endcheck_godness_sky_temple 的检查缺陷）
 *     是同一片未完成区。
 */
function endcheck_godness() {
  const cid = get_chara(33);
  const cflag = (idx) => get(`cflag:${cid}:${idx}`);
  const talent = (idx) => get(`talent:${cid}:${idx}`);

  // 通过实验室爱慕淫乱互换将导致剧情线重置（双素质同亮时爱慕优先）
  if (
    talent(85) === 1 &&
    era_exflag.route_33 >= 110 &&
    era_exflag.route_33 <= 200
  ) {
    era_exflag.route_33 = 10; // 恋慕线起始 1
    era.set(`cflag:${cid}:515`, 0);
  } else if (
    talent(76) === 1 &&
    talent(85) !== 1 &&
    ((era_exflag.route_33 >= 10 && era_exflag.route_33 <= 100) ||
      (era_exflag.route_33 >= 300 && era_exflag.route_33 <= 310))
  ) {
    // 【2026-10-24 拍板②】下界 30 → 10：恋慕线现已有 10-100 全段阶梯，
    // 恋慕态下转淫乱时任何档位都应能跳进淫乱线（原 30-100 会漏掉 10-29）。
    era_exflag.route_33 = 110; // 淫乱线起始 11
    era.set(`cflag:${cid}:515`, 0);
  }

  const stage = era_exflag.route_33;
  const lust = talent(76) === 1;
  const love = talent(85) === 1;
  // 【2026-10-25 拍板 1A+2A】
  //   1. 修复 `era_flag.month >= 350` 恒假死锁（month 恒为 1-12，改判 `day_count >= 180 || month >= 180`）；
  //   2. 开放一周目个人线入口：天界征服入队置 501（或救援战 560）后，一旦嘉德获得【爱慕】或【淫乱】且好感>=2000，
  //      允许从 501/560 直接切入 10（恋慕）或 110（淫乱）个人线（天神宫侵略窗口由 heaven_conquered===2 独立保持）；
  //   3. 挂机计数折半（30/60/75/90/100/110/120），使一周目 500 天内自然可达。
  const day_ok = true;
  const can_start = stage < 10 || stage === 501 || stage === 560;
  if (love && cflag(2) >= 2000 && can_start) {
    era_exflag.route_33 = 10; // 恋慕起步 1（双素质同亮时爱慕优先）
    era.set(`cflag:${cid}:515`, 0);
  } else if (lust && cflag(2) >= 2000 && can_start) {
    era_exflag.route_33 = 110; // 淫乱起步 11
    era.set(`cflag:${cid}:515`, 0);
  } else if (stage >= 10 && stage < 20) {
    if (love && (cflag(515) >= 3 || cflag(2) >= 5000)) {
      era_exflag.route_33 = 20;
    }
    era.set(`cflag:${cid}:515`, cflag(515) + 1);
  } else if (stage >= 20 && stage < 30) {
    if (love && cflag(2) >= 8000) {
      era_exflag.route_33 = 30;
    }
    era.set(`cflag:${cid}:515`, cflag(515) + 1);
  } else if (stage >= 30 && stage < 40) {
    if (love && get(`abl:${cid}:10`) + get(`abl:${cid}:16`) >= 14) {
      era_exflag.route_33 = 40;
    }
    era.set(`cflag:${cid}:515`, cflag(515) + 1);
  } else if (stage >= 40 && stage < 50) {
    if (love && cflag(515) >= 6) {
      if (day_ok) {
        era_exflag.route_33 = 50;
      }
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (stage >= 50 && stage < 60) {
    if (love && cflag(515) >= 10) {
      if (day_ok && get_chara(33) > 0) {
        era_exflag.route_33 = 60;
      }
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (stage >= 60 && stage < 70) {
    if (love && cflag(515) >= 14) {
      if (day_ok && get_chara(33) > 0) {
        era_exflag.route_33 = 70;
      }
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (stage >= 70 && stage < 80) {
    if (love && cflag(515) >= 18) {
      if (day_ok && get_chara(33) > 0) {
        era_exflag.route_33 = 80;
      }
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (stage >= 80 && stage < 90) {
    if (love && cflag(515) >= 22) {
      if (day_ok && get_chara(33) > 0) {
        era_exflag.route_33 = 90;
      }
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (stage >= 90 && stage < 100) {
    if (love && cflag(515) >= 25) {
      if (day_ok && get_chara(33) > 0) {
        era_exflag.route_33 = 100;
      }
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (stage >= 110 && stage < 120) {
    if (lust && (cflag(515) >= 30 || cflag(2) >= 5000)) {
      era_exflag.route_33 = 120;
    }
    era.set(`cflag:${cid}:515`, cflag(515) + 1);
  } else if (stage >= 120 && stage < 130) {
    if (lust && (cflag(2) >= 8000 || cflag(515) >= 6)) {
      era_exflag.route_33 = 130;
    }
    era.set(`cflag:${cid}:515`, cflag(515) + 1);
  } else if (stage >= 130 && stage < 140) {
    if (lust && get(`abl:${cid}:10`) + get(`abl:${cid}:16`) >= 14) {
      era_exflag.route_33 = 140;
    }
    era.set(`cflag:${cid}:515`, cflag(515) + 1);
  } else if (stage >= 140 && stage < 150) {
    if (lust && cflag(515) >= 6) {
      if (day_ok) {
        era_exflag.route_33 = 150;
      }
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (stage >= 150 && stage < 160) {
    if (lust && cflag(515) >= 10) {
      if (day_ok && get_chara(33) > 0) {
        era_exflag.route_33 = 160;
      }
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (stage >= 160 && stage < 170) {
    if (lust && cflag(515) >= 14) {
      if (day_ok && get_chara(33) > 0) {
        era_exflag.route_33 = 170;
      }
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (stage >= 170 && stage < 180) {
    if (lust && cflag(515) >= 18) {
      if (day_ok && get_chara(33) > 0) {
        era_exflag.route_33 = 180;
      }
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (stage >= 180 && stage < 190) {
    if (lust && cflag(515) >= 22) {
      if (day_ok && get_chara(33) > 0) {
        era_exflag.route_33 = 190;
      }
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  } else if (stage === 300) {
    // （计数器 >= 35，百日周期校准，原 300 档永不可达）
    if (lust && cflag(515) >= 35) {
      era_exflag.route_33 = 310;
    } else {
      era.set(`cflag:${cid}:515`, cflag(515) + 1);
    }
  }
}

/**
 * endcheck_godness_sky_temple：嘉德离队后的天神宫线。500-510 / 520-530 /
 * 530-540 三档是空分支；540-550 档的 560 转移原是
 * `GETCHARA(33) == 0`——GETCHARA 返回列表位置（不存在为 -1），而 0 号魔王
 * 恒占位置 0，故该条件永不成立、560 不可达（未完成区域，#102）。
 *
 * **2026-10-20 订正（天界终章 · 大纲 A + 入口甲）**：改成 `> 0`，即
 * 「嘉德（角色 33）在队」。`get_chara(33)` 的返回值只可能是 33 或 -1
 * （#21 扁平化后在场即角色号），故 `> 0` 与本意等价，且 33 号不可能为 0。
 * 这条分支现在是**备用入口**：主路径由 `heaven_rescue()` 直接把线值推到
 * 560（见 event/event-ending.js），本档只在「540（嘉德暴走段）之后又走回
 * 天神宫线」时才可能命中。
 */
function endcheck_godness_sky_temple() {
  const stage = era_exflag.route_33;
  if (stage >= 500 && stage < 510) {
    // 空分支
  } else if (stage >= 520 && stage < 530) {
    // 空分支
  } else if (stage >= 530 && stage < 540) {
    // 空分支
  } else if (stage >= 540 && stage < 550) {
    // 560 转移：嘉德在队（原 `=== 0` 恒假，见函数头注）
    if (get_chara(33) > 0 && era_flag.human_realm_event_stage === 3) {
      era_exflag.route_33 = 560;
    }
  }
}

/**
 * 主线剧情监测：每日清场、全局判定、角色线推进、END 族分派与 Normal End
 * 演出。每日一次，run_event_newday 尾部调用。
 */
async function run_endcheck() {
  // 每日清场
  endreset();
  // 全局判定（五条线）
  endcheck_main();
  // 角色线推进
  await endcheck_chara();
  // 狂王线：四门全破且金红桃已爱/淫乱 → 审问戏，开狂王城
  await kyouou_daily();
  // 狂王线二期：葵希罗（替身）的相处线
  await kyouou_double_daily();
  // K34 事件：空王座独白 / 妊娠 / 生产
  await k34_daily();
  // 分派：巡有脚本的十三族（5 玛奥 / 6 莉莉 / 7 菲娅 / 8 琼 / 9 普林希斯 /
  // 10 嘉德 / 11 黑方片 / 12 白梅花 / 13 金红桃 / 14 银黑桃 / 21 露露姆；15 狂王线与
  // 16 葵希罗线在下面单独处理）。读各线 EX_FLAG，十位 = 小节、
  // 个位 = 0 才演出（防重播，演出函数尾部 += 1 置个位）。
  // 【2026-10-25 拍板 1A】取消 `first_run_deadline !== 99` 对角色线演出的封锁：
  // 玩家在终章选「继续游戏」或先完成某一条大线后，其余女主的剧情段照常可看。
  {
    for (const family of [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 21]) {
      // EX_FLAG:(2800+族号) 是动态下标（拼名寻址的读侧），直读 + || 0
      const stage = era.get(`exflag:${2800 + family}`) || 0;
      if (stage % 10 === 0) {
        // TRYCALLFORM END{族号}_{stage / 10}：整数除法向零截断
        // （Math.trunc）。小节为负合法（菲娅线崩坏态 2807 = -10 →
        // END7_-1，Bad Ending 占位段，见 ending-scripts.js）。空小节
        // whenMissing 0 = TRYCALL 落空
        // RESULT = 0 的缺省
        await END_FAMILY.call(family, {
          whenMissing: 0,
          args: [Math.trunc(stage / 10)],
        });
      }
    }
    // 狂王线（族 15）：线值在 FLAG 侧（原版的错写，读写同侧自洽）。
    // 先 +1 标记已播，再由数据表的 finish 收尾。
    const stage15 = era_flag.route_34 || 0;
    if (stage15 >= 10 && stage15 % 10 === 0) {
      era_flag.route_34 = stage15 + 1;
      await END_FAMILY.call(15, {
        whenMissing: 0,
        args: [Math.trunc(stage15 / 10)],
      });
    }
    // 葵希罗线（族 16，FLAG:226）：30 恋慕结局 / 40 淫乱结局
    const stage16 = era_flag.route_double || 0;
    if (stage16 === 30 || stage16 === 40) {
      era_flag.route_double = stage16 + 1;
      await END_FAMILY.call(16, {
        whenMissing: 0,
        args: [Math.trunc(stage16 / 10)],
      });
    }
    // 十阶远征位面首领个人双线（cflag:9387 = 1..10）
    try {
      await require('#/event/line-expedition-bosses').run_expedition_boss_routes_daily();
    } catch (_) {
      /* 保底隔离：首领个人线推进异常不阻断主日切 */
    }
  }
  // 【悬赏】状态类悬赏的每日检查（2026-10-24 P1）
  // 【2026-10-25 修】必须 await：达成时 settle_current 会 print + waitAnyKey，
  //   不等待就会和紧随其后的实绩判定/换日链抢输入——玩家侧表现就是「换日卡住」。
  await quest_state_daily();
  // 【实绩】每日批量判定（2026-10-24 P2）
  await check_achievements();

  await check_deadline();
}

// 99 号晨档写在主线检查之前。读档只补终局判定，不重跑换日、角色线、悬赏或实绩。
// 由本模块在 EVENTLOAD 迁移之后处理，避开读档页与结局演出的循环依赖。
on('EVENTLOAD', async () => {
  const slot = era_flag.last_load_no;
  if (slot < 0 || slot > 99) return;
  if (slot === 99 && normal_already_paid() && !heaven_access().deadline) mark_ending('normal');
  if (closed_ending() || (era_exflag.heaven_finale_stage === 2 && !heaven_final_done())) {
    era.print('本周目已结算。请选择下一步。');
    await ending_input(1000, slot === 98);
    return;
  }
  if (is_sandbox_mode() || era_flag.day_count < era_day_limit() || heaven_final_done()) return;
  await check_deadline(true);
}, TIER.LATER);

async function check_deadline(from_load = false) {
  // 每日兜底与决战结算保持相同的进度门槛。
  if (era_exflag.shrine_progress() >= 50000) {
    await heaven_rescue();
  }
  const limit = era_day_limit();
  if (is_sandbox_mode()) return;
  const he_qualified = heaven_access().deadline;

  if (era_flag.day_count === limit || (from_load && era_flag.day_count > limit)) {
    if (he_qualified) {
      if (era_exflag.heaven_finale_stage < 2) {
        if (era_exflag.heaven_finale_stage < 1) {
          era_exflag.heaven_finale_stage = 1;
        }
        await ending_heaven_final();
      } else {
        const { CLEAR_SLOT, CLEAR_COMMENT_PREFIX } = require('#/page/page-save-load');
        const { begin, STATE } = require('#/system/flow/begin-signal');
        const is_hardcore_clear = (era.get('exflag:9031') || 0) === 3;
        era.drawLine();
        era.print(`★ 【百日霸业圆满 / 第 ${era_flag.day_count} 日里程碑结算】`);
        if (is_hardcore_clear) {
          era.print('露露姆捧着金光熠熠的《魔王调教典》向您深深行礼：「恭喜魔王大人！在硬核百日之期内便已统御万界、铸就不朽霸业！（按硬核规则不写入 98 号二周目继承档）」');
        } else {
          era.print('露露姆捧着金光熠熠的《魔王调教典》向您深深行礼：「恭喜魔王大人！在百日之期内便已统御万界、铸就不朽霸业❤ 露露姆已为您刷新保存了最新的 98 号通关档！」');
          await era.saveData(CLEAR_SLOT, CLEAR_COMMENT_PREFIX);
        }
        await era.waitAnyKey();
        era.printButton('结束本周目', 1);
        era.printButton('继续游戏', 2);
        for (;;) {
          const r = await era.input();
          if (r === 1) {
            if (era.print && era.print._s) {
              begin(STATE.TITLE);
            } else {
              era.quit();
            }
          }
          if (r === 2) {
            era.print('魔王的传说，还将继续……此后您每天都可在 [115] 审讯/内殿 点 [8] 随时开启下一周目！');
            await era.waitAnyKey();
            break;
          }
        }
      }
    } else {
      await ending_n();
    }
  } else if (era_exflag.heaven_finale_stage === 1 && era_flag.day_count > limit) {
    await ending_heaven_final();
  }
  // 尾部无 END31 调用：EX_FLAG:2803（失控奴隶号）的消费者原是 debug_check
  // （event-turnend.js），#649 删除了全库无定义的 END31 死引用；失控事件
  // 2026-10-22 封存后连消费者也没有了，2803 只剩声明。
}

module.exports = {
  run_endcheck,
  END_FAMILY,
  endcheck_godness,
  endcheck_godness_sky_temple,
  endcheck_princess,
  endcheck_spade,
  endcheck_square,
};
