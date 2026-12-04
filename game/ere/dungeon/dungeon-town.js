/**
 * @file 城镇事件（issue #178，阶段 3 H9）：全量 15 函数。
 *
 * 勇者资产完整流程（简报第 5 条）：CFLAG:580 所持金（dungeon 门面「所持金」）、
 * CFLAG:582 借款（patch 门面「借款」，#176 建）、CFLAG:581 战利品换金
 * 槽（dungeon 属主域内裸寻址）。担保人债务与借款利息同走 582。
 *
 * 说明（有意偏离，均注明依据）：
 *   - **角色变量省略角色号 = TARGET**（省略角色号寻址，TARGET 换手后
 *     CFLAG:16 与 CFLAG:TARGET:9 同指）。本文件三处依赖它，且不设
 *     TARGET 就读（残留值）：fi_funding 的素质/善恶/等级补正、town_hensai
 *     的还款比例分档（SELECTCASE CFLAG:151）、town_pt_party 的预算收集
 *     （CFLAG:580）——全部读 era_flag.target 的当前值（flag:10005，可
 *     预置可断言）。保留的怪异行为：援助金按 TARGET 的出身算而不是
 *     每个成员自己的、预算收集对每人都读同一个人的钱袋；
 *   - town_pt_dayevent / town_pt_party 演出段显式 `TARGET = PM:LCOUNT`
 *     ——镜像为 era_flag.target 写（#5 决议第六条）；
 *   - %SAVESTR:PM% = SAVESTR:(PM:0)（数组名省略下标即取第 0 元）——队长名，
 *     name_of(pm[0])；名字承载一律 callname（#5 决议）；
 *   - 整数除法向零截断：`CFLAG:582 / 10`（负数）、`LOCAL /= 100`
 *     均 Math.trunc（-1234/10 = -123，不是 floor 的 -124）；
 *   - LIMIT(X, min, max) = MIN(MAX(X, min), max)——town_hensai 的
 *     LIMIT(LOCAL, 100, 580/2) 在所持金 < 200 时 min > max，结果取 max
 *     （580/2，可 < 100）：先 MAX 后 MIN 的求值序；
 *   - ere 无全局 RAND 序列（#117），掷点经注入 rand（缺省 Math.random）；
 *   - PRINT/PRINTFORM 不换行与 PRINTL/PRINTFORML 换行的行拼接归并（引擎
 *     print 每调用一行，dungeon.js 文件头先例）——本文件 SETCOLORBYNAME
 *     的彩色数值段按「行文本 + 数值 + 行尾」拼为一次 print，配色不做；
 *   - 逐段注释保留原样（日文分支标记不译），行号引用已删除。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { chara } = require('#/facade/chara');
// H10（#179）真身：lvup（CALL lvup, PM:LOCAL）
const { lvup } = require('#/dungeon/dungeon-lvup');
// H15（#184）真身：heroine_bitch（城镇侧卖春入口；log_try_bitch 的
// 'TOWN' 档随 H16 #185 齐备）。经模块对象引用，测试可替换导出。
const bitch_mod = require('#/kojo/kojo-dungeon-bitch');
// 这张工单（#178）真身：set_quest（受注，必须在 PLANNING 之后——读
// CFLAG:520 目标阶层）
const quest_mod = require('#/dungeon/dungeon-quest');
// L10（#341）真身：dungeon_town_lover（城镇日常恋人事件）。
const lovers_mod = require('#/dungeon/dungeon-lovers');
// L13（#344）真身：sell_ex_item / add_ex_item。
const ex_item_mod = require('#/dungeon/ex-item');

/** 名字承载（#5 决议；savestr 通道不存在，dungeon.js 先例） */
function name_of(cid) {
  return era.get(`callname:${cid}:-1`) ?? '';
}

/** RAND:N（0..N-1）的缺省实现 */
function default_rand(n) {
  return Math.floor(Math.random() * n);
}

/** 队伍编成（PM:0 队长 / PM:1 仲間A CFLAG:531 / PM:2 仲間B CFLAG:532） */
function party_of(arg) {
  return [
    arg,
    era.get(`cflag:${arg}:531`) || 0,
    era.get(`cflag:${arg}:532`) || 0,
  ];
}

// —— 城镇主流程与各段（#500 起本文件无域内存根）——

/**
 * dungeon_town：勇者撤到迷宫外时的城镇事件主流程。
 *
 * 顺序：再起点恢复 → 全员升级 → 资金调达 → 日常 → 采购
 * → 冒险计划 → 任务受注 → 分隔线 → 9/10 概率散会（RAND:10 > 0 即返），
 * 否则宴会。三处 `A = ARG:0` 的全局 A 换手在 ere 侧由 dungeon.js 的局部
 * 变量承载（调用点 a 已是队长，无副作用——注释留痕）。
 *
 * @param {number} arg0 队长
 * @param {(n: number) => number} [rand] RAND:N 随机源（缺省均匀随机）
 * @returns {Promise<number>} 恒 return 0
 */
async function dungeon_town(arg0, rand = default_rand) {
  const rand_n = rand;
  const pm = party_of(arg0); // PM:0 队长 / PM:1 / PM:2

  // リーダー以外の帰還フラグが初期化されてなかったので全員分初期化
  for (let lcount = 0; lcount < 3; lcount += 1) {
    if (pm[lcount] <= 0) {
      continue;
    }
    chara(pm[lcount]).invasion.回城标志 = 0; // CFLAG:507 = 0
  }

  // 再起ポイントを消費して回復（队长位的 CFLAG:508 > 0 时）
  if (chara(pm[0]).dungeon.再起点 > 0) {
    await town_pt_rest(pm[0], pm[1], pm[2], rand_n);
  }

  // レベルアップ（全员 CALL lvup——#179 真身）
  for (let local = 0; local < 3; local += 1) {
    if (pm[local] > 0) {
      await lvup(pm[local], rand_n);
    }
  }

  // 資金調達フェイズ
  await town_pt_funding(pm[0], pm[1], pm[2], rand_n);
  // 日常フェイズ
  await town_pt_dayevent(pm[0], pm[1], pm[2]);
  // アイテムの購入
  await town_pt_shopping(pm[0], pm[1], pm[2], rand_n);
  // 冒険の計画
  await town_pt_planning(pm[0], pm[1], pm[2], rand_n);
  // クエスト受注（set_quest 必须在 PLANNING 之后，读 CFLAG:520）
  await quest_mod.set_quest(pm[0], rand_n);

  era.print(
    '------------------------------------------------------------------------------------',
  ); // PRINTFORML 分隔线

  // IF RAND:10 > 0 → A = ARG:0; RETURN 0（9/10 直接散会）
  if (rand_n(10) > 0) {
    return 0; // A = ARG:0（换手无副作用，文件头）
  }

  // 宴会
  await town_pt_party(pm[0], pm[1], pm[2], rand_n);
  // 今後宴会以降の処理が実装される可能性があるのでいちおう中断判定
  // （RESULT == 0 = 宴会流局——读取 CALL 的 RESULT；ere 侧经返回值。
  //   流局时 A = ARG:0; RETURN 0，与走到尾等价，仅注释留痕）
  return 0; // A = ARG:0; RETURN 0
}

/**
 * town_pt_rest：宿屋。消耗队长的再起点（CFLAG:508--），全队
 * HP/气力恢复到上限。
 * @param {number} pm0 队长 @param {number} pm1 仲間A @param {number} pm2 仲間B
 * @param {(n: number) => number} rand_n 随机源（未用，签名对齐）
 * @returns {Promise<void>} 无显式返回
 */
async function town_pt_rest(pm0, pm1, pm2, rand_n) {
  void rand_n;
  const pm = [pm0, pm1, pm2];
  if ((era.get('flag:5') || 0) & 32) {
    era.print(
      `${name_of(pm[0])}的队伍在旅馆里进行了修整，恢复着冒险的疲惫……（HP、气力全恢复）`,
    ); // （%SAVESTR:PM% = 队长名）
  }
  chara(pm[0]).dungeon.再起点 -= 1; // CFLAG:PM:508--（PM 省略下标 = PM:0）
  // 全回復。仲間も回復（BASE:0 体力 / BASE:1 气力 → MAXBASE）
  for (let lcount = 0; lcount < 3; lcount += 1) {
    if (pm[lcount] <= 0) {
      continue;
    }
    era.set(`base:${pm[lcount]}:0`, era.get(`maxbase:${pm[lcount]}:0`) || 0);
    era.set(`base:${pm[lcount]}:1`, era.get(`maxbase:${pm[lcount]}:1`) || 0);
  }
}

/**
 * town_pt_funding：资金调达段。援助金（队伍合算）发给每个
 * 成员，随后各自：EX 道具出售 → 战利品换金 → 担保人借债 → 还债 →
 * （所持金 < 10000 时）借款 → 城镇侧卖春（heroine_bitch）。
 * @param {number} pm0 队长 @param {number} pm1 仲間A @param {number} pm2 仲間B
 * @param {(n: number) => number} rand_n 随机源
 * @returns {Promise<void>} 无显式返回
 */
async function town_pt_funding(pm0, pm1, pm2, rand_n) {
  const pm = [pm0, pm1, pm2];
  // 仕送り（援助金合算）
  const local = fi_pt_funding(pm[0], pm[1], pm[2]);
  if ((era.get('flag:5') || 0) & 32) {
    // PRINTFORM…PRINTV…PRINTFORML 三段拼一行（文件头：彩色数值段归并）
    era.print(
      `${name_of(pm[0])}的队伍接受了故乡的支持者的援助，每人获得了${local}点资金。`,
    );
  }

  // 各自資金繰りを行う（足りない場合は借金等をする）
  for (let lcount = 0; lcount < 3; lcount += 1) {
    if (pm[lcount] <= 0) {
      continue;
    }
    const cid = pm[lcount];
    chara(cid).dungeon.所持金 += local; // CFLAG:580 += LOCAL
    ex_item_mod.sell_ex_item(cid, rand_n); // CALL sell_ex_item
    town_sell(cid); // CALL town_sell
    await town_hoshounin(cid); // CALL town_hoshounin
    await town_hensai(cid); // CALL town_hensai
    // 手持ちが少ないと借金する
    if (chara(cid).dungeon.所持金 < 10000) {
      await town_loan(cid, rand_n);
    }
    // ダンジョン外売春（#184 真身；log_try_bitch 的 'TOWN' 档
    // 随 #185 已齐备）
    await bitch_mod.heroine_bitch(cid, rand_n);
  }
}

/**
 * fi_pt_funding：援助金计算（合算，#FUNCTION）。三人合计，
 * 下限 1（MAX(LOCAL, 1)——全空队伍也发 1）。
 * @param {number} pm0 队长 @param {number} pm1 仲間A @param {number} pm2 仲間B
 * @returns {number} 援助金
 */
function fi_pt_funding(pm0, pm1, pm2) {
  const pm = [pm0, pm1, pm2];
  let local = 0; // VARSET LOCAL
  for (let lcount = 0; lcount < 3; lcount += 1) {
    local += fi_funding(pm[lcount]);
  }
  return Math.max(local, 1); // LOCAL = MAX(LOCAL, 1)
}

/**
 * fi_funding：援助金计算（个人，#FUNCTION）。
 *
 * **ARG 只用于空位检查**（ARG <= 0 返 0）；全部补正读的是省略角色号的
 * TALENT/CFLAG → TARGET 残留（文件头结论）——有意保留：队伍每人的援助
 * 额实际都按 TARGET 一人的出身/善恶/等级计算（enter-enemy.js 的初期
 * 金钱七条修正与之同构、彼处读生成者本人）。
 * @param {number} arg 成员位
 * @returns {number} 援助金
 */
function fi_funding(arg) {
  if (arg <= 0) {
    return 0;
  }
  let local = 0; // VARSET LOCAL
  // 故郷や家族からの補助金（以下全读 TARGET，文件头）
  const t = era_flag.target;
  const tv = (n) => era.get(`talent:${t}:${n}`) || 0;

  // 素質補正——高人气ボーナス（TALENT:高人气 名字寻址 →
  // id 126，yml/Talent.yml；ere 侧数字下标 + 注释，门面生成物同惯例）
  if (tv(126) !== 0) {
    local += 1000;
  }
  // 物乞い・貧民は援助が少ない（出身 TALENT:315 的值 7/9）
  if (tv(315) === 7 || tv(315) === 9) {
    local -= 500;
  }
  // 貴族・聖女・軍人は多い（8/12/19）
  if (tv(315) === 8 || tv(315) === 12 || tv(315) === 19) {
    local += 1500;
  }
  // 金のため・自暴自棄は援助が少ない（契机 TALENT:316 的 2/11）
  if (tv(316) === 2 || tv(316) === 11) {
    local -= 1000;
  }
  // 国に命じられて・命令されては多い（9/13）
  if (tv(316) === 9 || tv(316) === 13) {
    local += 500;
  }

  // カルマ補正（善恶值 > 0 时每点 +10）
  if ((era.get(`cflag:${t}:151`) || 0) > 0) {
    local += (era.get(`cflag:${t}:151`) || 0) * 10;
  }

  // レベル補正
  local += (era.get(`cflag:${t}:9`) || 0) * 8;

  return local;
}

/**
 * town_sell：战利品换金。CFLAG:581（换金槽）> 0 时并入所持金
 * 并清零（581 由 get_junk_item / 陷阱等累积，dungeon 属主域内裸寻址）。
 * @param {number} arg 角色
 * @returns {void} 无显式返回
 */
function town_sell(arg) {
  if (arg <= 0) {
    return;
  }
  const loot = era.get(`cflag:${arg}:581`) || 0;
  if (!loot) {
    return;
  }
  if ((era.get('flag:5') || 0) & 32) {
    era.print(`${name_of(arg)}把战利品换成了钱，获得了${loot}点资金。`);
  }
  chara(arg).dungeon.所持金 += loot; // CFLAG:580 += CFLAG:581
  era.set(`cflag:${arg}:581`, 0);
}

/**
 * town_hoshounin：担保人事件。有「担保人」素质（TALENT:209）
 * 的角色每次回城，债务按**魔王等级**（CFLAG:0:9 × 8 + 500）增加——担保
 * 人替魔王背债的设定。
 * @param {number} arg 角色
 * @returns {Promise<void>} 无显式返回
 */
async function town_hoshounin(arg) {
  // SIF ARG <= 0 / SIF !TALENT:ARG:担保人 RETURN——TALENT:209
  // 担保人（yml 列名寻址，era 侧数字下标 + 注释）
  if (arg <= 0 || !(era.get(`talent:${arg}:209`) || 0)) {
    return;
  }
  const local = (era.get('cflag:0:9') || 0) * 8 + 500; // （CFLAG:0:9 = 魔王等级）
  if ((era.get('flag:5') || 0) & 32) {
    era.print(`作为担保人的${name_of(arg)}又去借钱了，债务增加了${local}点……`);
  }
  chara(arg).patch.借款 -= local; // CFLAG:582 -= LOCAL（patch 门面）
}

/**
 * town_hensai：还债。
 *
 * 三段：① 有债务（582 ≠ 0）先加高利贷利息（债务 / 10 向零截断）；② 债务
 * < -500 时还款额按 **TARGET 的善恶值**分档（负债 1/2 ～ 1/9，省略角色号
 * 写法——文件头结论），-500 ～ -1 之间固定还 500，无债直接返回；③ 还款
 * 额取整到百（下限 100、上限所持金半额——所持金 < 200 时上限 < 下限，
 * LIMIT 先 MAX 后 MIN，结果取上限），且不超过债务与所持金半额。
 *
 * 边界（验收「还不起时的分支」）：所持金 < 200 时还款额 = 580/2 取整百
 * （可能为 0），MIN 再钳——最多把一半现金还进去；债务 < 500 时还款额
 * ≤ |582|，债务清零。
 *
 * @param {number} arg 角色
 * @returns {Promise<void>} 无显式返回
 */
async function town_hensai(arg) {
  if (arg <= 0) {
    return;
  }
  const loan = chara(arg).patch.借款; // CFLAG:582（负数为债务）

  // 借金加上高利貸利率（利息段打印无 FLAG:5&32 检查——总可见）
  if (loan !== 0) {
    const interest = Math.trunc(loan / 10); // 利率 = CFLAG:582 / 10（截断）
    chara(arg).patch.借款 += interest;
    era.print(
      `${name_of(arg)}回城后，查看了自己的债务，加了利息之后，债务变成了${chara(arg).patch.借款}点……`,
    );
  }

  // 返済額決定
  let local;
  if (chara(arg).patch.借款 < -500) {
    // 返済額をカルマ依存で変動（負債的 1/2～1/9；1/4 相当于
    // カルマ 130～81——**SELECTCASE CFLAG:151 省略角色号 → TARGET**）
    const karma_v = era.get(`cflag:${era_flag.target}:151`) || 0;
    let div;
    if (karma_v > 180) {
      div = 2;
    } else if (karma_v > 130) {
      div = 3;
    } else if (karma_v > 80) {
      div = 4;
    } else if (karma_v > 30) {
      div = 5;
    } else if (karma_v > -20) {
      div = 6;
    } else if (karma_v > -70) {
      div = 7;
    } else if (karma_v > -120) {
      div = 8;
    } else {
      div = 9;
    }
    local = Math.trunc(Math.abs(chara(arg).patch.借款) / div);
  } else if (chara(arg).patch.借款 < 0) {
    local = 500; // 小额债务固定还 500
  } else {
    return; // 借金なし
  }

  // 上限下限処理（上限 = 手持ち的 1/2；返却意志ありなら最低 100
  // 保証；小銭は変なので 100 単位に切り詰め）
  const cash = chara(arg).dungeon.所持金; // CFLAG:580
  local = Math.min(Math.max(local, 100), Math.trunc(cash / 2)); // LIMIT
  local = Math.trunc(local / 100) * 100; // /= 100; *= 100

  // 借金の金額は越えないように
  local = Math.min(
    local,
    Math.abs(chara(arg).patch.借款),
    Math.trunc(cash / 2),
  );

  if ((era.get('flag:5') || 0) & 32) {
    era.print(
      `${name_of(arg)}将总计${chara(arg).patch.借款}的债务归还了${local}点。`,
    );
  }
  chara(arg).patch.借款 += local; // CFLAG:582 += LOCAL（趋近 0）
  chara(arg).dungeon.所持金 -= local; // CFLAG:580 -= LOCAL
}

/**
 * town_loan：借款。债务超过 -50000 再也没人肯借；否则
 * （260 + 善恶值）面骰 < 50 时借入 1000（善恶越低越难借——下限 160 面）。
 * @param {number} arg 角色
 * @param {(n: number) => number} rand_n 随机源
 * @returns {Promise<void>} 无显式返回
 */
async function town_loan(arg, rand_n) {
  if (arg <= 0) {
    return;
  }
  if (chara(arg).patch.借款 < -50000) {
    // 负债累累（打印有 FLAG:5&32 检查，数值分支无检查）
    if ((era.get('flag:5') || 0) & 32) {
      era.print(`${name_of(arg)}负债累累，再也没人愿意借钱给她了……`);
    }
    return;
  }
  // 借款判定（RAND:(260 + CFLAG:151) < 50——此处善恶值显式带 ARG）
  if (rand_n(260 + (era.get(`cflag:${arg}:151`) || 0)) < 50) {
    if ((era.get('flag:5') || 0) & 32) {
      era.print(`${name_of(arg)}借了1000点资金。`);
    }
    chara(arg).patch.借款 -= 1000; // CFLAG:582 -= 1000
    chara(arg).dungeon.所持金 += 1000; // CFLAG:580 += 1000
  }
}

/**
 * town_pt_shopping：采购段。每人 town_shopping，末尾 WAIT。
 * @param {number} pm0 队长 @param {number} pm1 仲間A @param {number} pm2 仲間B
 * @param {(n: number) => number} rand_n RAND:N 随机源
 * @returns {Promise<void>} 无显式返回
 */
async function town_pt_shopping(pm0, pm1, pm2, rand_n = default_rand) {
  const pm = [pm0, pm1, pm2];
  if ((era.get('flag:5') || 0) & 32) {
    era.print(`${name_of(pm[0])}的队伍在道具店进行了攻略的准备工作……`);
  }
  for (let lcount = 0; lcount < 3; lcount += 1) {
    if (pm[lcount] <= 0) {
      continue;
    }
    await town_shopping(pm[lcount], rand_n);
  }
  await era.waitAnyKey(); // WAIT
}

/**
 * town_shopping：个人采购。所持金 ≥ 3000 才买（add_ex_item
 * -3 补给购买），RESULT 非 0（买到）时扣 500。
 * @param {number} arg 角色
 * @param {(n: number) => number} rand_n RAND:N 随机源
 * @returns {Promise<number>} 恒 return 0
 */
async function town_shopping(arg, rand_n = default_rand) {
  if (arg <= 0) {
    return 0;
  }
  // お金に余裕が無いと買えない
  if (chara(arg).dungeon.所持金 < 3000) {
    return 0;
  }
  const bought = await ex_item_mod.add_ex_item(-3, arg, 1, rand_n); // CALL add_ex_item
  // 代金を支払う（RESULT 非 0 才扣款）
  if (bought) {
    chara(arg).dungeon.所持金 -= 500;
  }
  return 0;
}

/**
 * town_pt_planning：冒险计划。定目标阶层（GOAL）与出发阶层
 * （START_FLOOR），按目标阶层向每人借入必要资金（COST）。
 *
 * 分支（按队伍最深到达/平均善恶/负债加权）：英雄类素质（自信家 161 /
 * 高贵 163 / 冷静 164 / 恶女 166）直奔 8 层；重度借债（LOAN_MIN ≤ 档 0
 * 或人均收支 ≤ 档 1）直奔深潜（GOAL = FLOOR_MAX + 1，与 1/4 掷点的
 * INTO_DEEPER 同目标；同检查的 ELSEIF 分支恒不达，不实现）；
 * 中度借债走浅层（FLOOR_PT/2 与 FLOOR_MIN 取小、至少 1）；无债或各档
 * 掷中（1/4、1/3、1/2）时 INTO_DEEPER（FLOOR_MAX + 1）；其余慎重层
 * （FLOOR_MAX/2 与 FLOOR_PT 取大、至少 1）。
 *
 * @param {number} pm0 队长 @param {number} pm1 仲間A @param {number} pm2 仲間B
 * @param {(n: number) => number} rand_n 随机源
 * @returns {Promise<number>} 恒 return 0（英雄类早退同 0）
 */
async function town_pt_planning(pm0, pm1, pm2, rand_n) {
  const pm = [pm0, pm1, pm2];
  // 新探索模式——TALENT:161 自信家/163 高贵/164 冷静/166 恶女
  // 直奔最深处（CFLAG:520 = 8）。首行的 GETBIT(FLAG:5,33) 检查被注释。
  const hero_or_die =
    era.get(`talent:${pm[0]}:161`) ||
    era.get(`talent:${pm[0]}:163`) ||
    era.get(`talent:${pm[0]}:164`) ||
    era.get(`talent:${pm[0]}:166`);
  if (hero_or_die) {
    if ((era.get('flag:5') || 0) & 32) {
      era.print(`满腔热血的${name_of(pm[0])}的队伍决定向地下城的最深处进发。`);
    }
    for (const cid of pm) {
      if (cid > 0) {
        era.set(`cflag:${cid}:520`, 8);
      }
    }
    return 0; // A = PM:0; RETURN 0
  }

  if ((era.get('flag:5') || 0) & 32) {
    era.print(`${name_of(pm[0])}的队伍制定了新的冒险计划。`);
  }

  // —— 情報取得 ——
  let num_pm = 0;
  const karma = [0, 0, 0];
  const floor_arr = [0, 0, 0];
  const loan_arr = [0, 0, 0];
  const balance = [0, 0, 0];
  let floor_min = 0; // FLOOR_MIN
  let floor_max = 0; // FLOOR_MAX
  let loan_min = 0; // LOAN_MIN（负数——MIN 是最大借金）
  let loan_max = 0; // LOAN_MAX
  for (let lcount = 0; lcount < 3; lcount += 1) {
    if (pm[lcount] <= 0) {
      continue;
    }
    const cid = pm[lcount];
    num_pm += 1; // NUM_PM++
    karma[lcount] = era.get(`cflag:${cid}:151`) || 0; // KARMA:LCOUNT
    floor_arr[lcount] = era.get(`cflag:${cid}:520`) || 0; // FLOOR:LCOUNT
    floor_min = Math.min(floor_min, floor_arr[lcount]);
    floor_max = Math.max(floor_max, floor_arr[lcount]);
    loan_arr[lcount] = chara(cid).patch.借款; // LOAN:LCOUNT（CFLAG:582）
    loan_min = Math.min(loan_min, loan_arr[lcount]);
    loan_max = Math.max(loan_max, loan_arr[lcount]);
    balance[lcount] = chara(cid).dungeon.所持金 + chara(cid).patch.借款; // 個人予算収支
  }

  const sum = (arr) => arr.reduce((a, b) => a + b, 0);
  const karma_pt = Math.trunc(sum(karma) / num_pm); // KARMA_PT
  const floor_pt = Math.trunc(sum(floor_arr) / num_pm); // FLOOR_PT
  const loan_pt = Math.trunc(sum(loan_arr) / num_pm); // LOAN_PT
  // ふつー黒字収支を心がける…どうも借金＞収入になるので頭割り
  const balance_pt = Math.trunc(sum(balance) / num_pm); // BALANCE_PT

  // —— LOAN_LIMIT 三档（SELECTCASE KARMA_PT 八档）——
  // ここらへんは適当に決めた判定（カルマ高いと慎重派）
  let loan_limit;
  if (karma_pt > 180) {
    loan_limit = [-7000, -5500, -3000];
  } else if (karma_pt > 130) {
    loan_limit = [-8000, -6500, -4000];
  } else if (karma_pt > 80) {
    loan_limit = [-9000, -7500, -5000];
  } else if (karma_pt > 30) {
    loan_limit = [-10000, -8500, -6000];
  } else if (karma_pt > -20) {
    loan_limit = [-11000, -9500, -7000];
  } else if (karma_pt > -70) {
    loan_limit = [-12000, -10500, -8000];
  } else if (karma_pt > -120) {
    loan_limit = [-13000, -11500, -9000];
  } else {
    loan_limit = [-14000, -12500, -10000];
  }

  // —— 進行処理（GOTO INTO_DEEPER 经闭包实现）——
  const show = ((era.get('flag:5') || 0) & 32) !== 0;
  let goal = 0; // GOAL（#DIM 初值 0）
  let start_floor = 0; // START_FLOOR
  const into_deeper = () => {
    // $INTO_DEEPER——以比上次更深层为目标
    if (show) {
      era.print('以比上次更深层为目标。');
    }
    goal = floor_max + 1; // 前回到達した階層+1階層を目指す
    start_floor = floor_max + 1; // 前回到達した階層からスタート
  };

  if (loan_min <= loan_limit[0] || balance_pt <= loan_limit[1]) {
    // 借金がすごいパーティ
    if (rand_n(4) === 0) {
      into_deeper();
    } else {
      if (show) {
        era.print(
          '因为欠债实在太多了，抱着一获千金的目的向着比之前更深的阶层前进。',
        );
      }
      goal = floor_max + 1;
      start_floor = floor_max + 1;
      // ELSEIF FLAG:5 & 32 && (TALENT:172 智慧 || TALENT:164 冷静 ||
      // CFLAG:151 >= 100)——与 IF 同检查恒不达，不实现
    }
  } else if (loan_min <= loan_limit[1] || balance_pt <= loan_limit[2]) {
    // 借金そこそこ
    if (rand_n(3) === 0) {
      into_deeper();
    } else {
      if (show) {
        era.print('好像决定在浅层探索一下。');
      }
      goal = Math.min(Math.trunc(floor_pt / 2), floor_min);
      if (!goal) {
        goal = 1;
      }
      start_floor = 1;
    }
  } else if (loan_pt > loan_limit[2]) {
    // 借金がぜんぜん無い（INTO_DEEPER 标签本体所在分支）
    into_deeper();
  } else {
    // その他
    if (rand_n(2) === 0) {
      into_deeper();
    } else {
      if (show) {
        era.print('慎重地继续探索。');
      }
      goal = Math.max(Math.trunc(floor_max / 2), floor_pt, 1);
      start_floor = goal;
    }
  }

  // 9階層までしかないので、最大値は8、最小値は0
  goal = Math.min(Math.max(goal, 0), 8);
  start_floor = Math.min(Math.max(start_floor, 1), 7);

  // 階層踏破のための必要資金（ダンジョンレベル = 魔王等级）
  const cost = goal * Math.min(500 + (era.get('cflag:0:9') || 0) * 4, 900);

  // 计划打印
  if (goal && show) {
    era.print(`每人借了${cost}点资金，计划到达第${goal + 1}阶层！`);
  } else if (show) {
    era.print('决定不花钱就在第一层闲逛一下。');
  }

  // 支払い（借入必要资金、写目标阶层与出发阶层）
  for (let lcount = 0; lcount < 3; lcount += 1) {
    if (pm[lcount] <= 0) {
      continue;
    }
    const cid = pm[lcount];
    chara(cid).patch.借款 -= cost; // CFLAG:582 -= COST
    era.set(`cflag:${cid}:520`, goal); // CFLAG:520 = GOAL（目标阶层）
    chara(cid).dungeon.侵攻阶层 = start_floor; // CFLAG:501 = START_FLOOR
  }
  await era.waitAnyKey(); // WAIT

  return 0;
}

/**
 * town_pt_party：宴会。
 *
 * 预算收集段读的是 **TARGET 残留的 CFLAG:580**（省略角色号——文件头
 * 结论）：每人份的飲み代全按同一个人的钱袋算（支付判定曾修过的是支付段，
 * 收集段仍是 TARGET 读），支付段则显式扣本人的 580——收集与支付不对称。
 * 无预算（SUMARRAY(COST) == 0）流局：A = PM:0; RETURN 0（TARGET 未动）。
 *
 * お楽しみタイム按 TARGET（此处已显式换手为各成员）的善恶/素质走分支：
 * karma > 50 早睡；karma ≤ 50 恒进第二分支（`CFLAG:151 <= 50` 在该世界
 * 恒真）——其内层按素质走嫖妓（百合气质/扶她/男 → 自动调教三连）或
 * 少年风俗（正太控）或无输出。**祈祷分支（圣女·神官·巫女 + KARMA +1）
 * 与醉睡分支恒不达**（见函数体内注释）。末尾 TARGET 恢复暂存值。
 *
 * @param {number} pm0 队长 @param {number} pm1 仲間A @param {number} pm2 仲間B
 * @param {(n: number) => number} rand_n 随机源
 * @returns {Promise<number>} 0 = 流局 / 1 = 开宴
 */
async function town_pt_party(pm0, pm1, pm2, rand_n) {
  const pm = [pm0, pm1, pm2];
  const target_pool = era_flag.target; // TARGET_POOL = TARGET

  // 予算を集める（財布から2割の飲み代——读 TARGET 残留，函数头）
  const budget_target = era_flag.target;
  const cost = [0, 0, 0]; // #DIM DYNAMIC COST, 3
  for (let lcount = 0; lcount < 3; lcount += 1) {
    if (pm[lcount] <= 0) {
      continue;
    }
    const cash = era.get(`cflag:${budget_target}:580`) || 0; // CFLAG:580（TARGET）
    if (cash < 1000) {
      continue; // お金が無いとダメ
    }
    cost[lcount] = Math.trunc(cash / 5); // COST:LCOUNT = CFLAG:580 / 5
  }

  // おかねがある / お流れ
  const total = cost[0] + cost[1] + cost[2];
  if (total !== 0) {
    if ((era.get('flag:5') || 0) & 32) {
      era.print(`${name_of(pm[0])}的队伍进行了丰盛的晚宴，预祝冒险的成功……`);
    }
    for (let lcount = 0; lcount < 3; lcount += 1) {
      if (pm[lcount] <= 0) {
        continue;
      }
      chara(pm[lcount]).dungeon.所持金 -= cost[lcount]; // 显式本人
    }
    await era.waitAnyKey(); // WAIT

    // B3 宴会扩写（2026-10-24 日常剧情加厚）：原段之后按 RAND:4 追加
    // 分支小剧场。0 = 保持原样不追加；1 = 喝醉吐真言；2 = 内讧（队伍
    // 不足两人时该支落空）；3 = 讲魔王坏话被抓包。纯演出，不动钱袋、
    // 素质与 TARGET，可见性沿用本段的 FLAG:5 位 5 门。
    await town_pt_party_extra(pm, rand_n);
  } else {
    return 0; // お流れ（A = PM:0; RETURN 0——TARGET 未动）
  }

  // お楽しみタイム（TARGET 显式换手为各成员）
  for (let lcount = 0; lcount < 3; lcount += 1) {
    if (pm[lcount] <= 0) {
      continue;
    }
    const cid = pm[lcount];
    era_flag.target = cid; // TARGET = PM:LCOUNT
    const t = cid; // 以下省略角色号读写的对象
    const karma_v = era.get(`cflag:${t}:151`) || 0;
    const man = (era.get(`talent:${t}:122`) || 0) !== 0; // TALENT:122 男人
    const futanari = (era.get(`talent:${t}:121`) || 0) !== 0; // TALENT:121 扶她

    era.print(name_of(t)); // PRINTFORM %SAVESTR:TARGET%（行首，待续）

    if (karma_v > 50) {
      // カルマが高い場合
      era.print('为了备战冒险早早就寝了……');
      // ELSEIF CFLAG:151 > 80 && TALENT:122——恒不达（> 80 蕴含
      // > 50，上一分支已抓走；下文同为「早早就寝」），不镜像，注释留痕
    } else if (karma_v <= 50 || (karma_v <= 80 && man)) {
      const abl22 = era.get(`abl:${t}:22`) || 0; // 百合气质
      if (abl22 > 1 || futanari || man) {
        // レズっ気・ふたなり・オトコの場合娼婦購入
        // 行首名 + 到花街上花天酒地…同一显示行拼接（PRINT 不换行 ×2）
        let line = '到花街上花天酒地，向';
        if (era.get(`talent:${t}:142`) || 0) {
          line += '向幼齿的'; // ロリコン
        }
        if (rand_n(5) === 0) {
          line += '扶她';
        }
        era.print(name_of(t) + line + '妓女买了春……'); // PRINTL 收行
        const {
          before_autotrain,
          source_check_auto,
        } = require('#/dungeon/dungeon-battle');
        await before_autotrain();
        // 貝合わせ自動調教（扶她或非男）
        if (futanari || !man) {
          const { com63_auto } = require('#/event/event-autotrain');
          com63_auto();
        }
        // 愛撫自動調教（扶她或男——扶她两连）
        if (futanari || man) {
          const { com0_auto } = require('#/event/event-autotrain'); // CALL com0_auto
          com0_auto();
        }
        await source_check_auto();
      } else if (era.get(`talent:${t}:143`) || 0) {
        // ショタコンの場合少年風俗へ
        era.print(name_of(t) + '到以和少年做嘿嘿嘿的事为卖点的店里玩乐去了……');
        const {
          before_autotrain,
          source_check_auto,
        } = require('#/dungeon/dungeon-battle');
        await before_autotrain();
        const { com0_auto } = require('#/event/event-autotrain'); // CALL com0_auto
        com0_auto();
        await source_check_auto();
      }
      // ELSEIF TALENT:122 && ABL:23 > 1——**恒不达**（蕴含
      // TALENT:122，第一分支的 `|| TALENT:122` 已把所有男人抓走）。
      // 内层 IF TALENT:143（少年风俗）/ ELSEIF
      // ABL:20 > 2（空 PRINT）随之不可达，不镜像，注释留痕
      //
      // ELSEIF 聖女・神官・巫女（祈祷 + CALL karma, TARGET, 1）
      // 与 ELSE 醉睡——**两分支同样恒不达**：分支 1 不中即 karma ≤ 50，而分支 3
      // 的左半 `CFLAG:151 <= 50` 在该世界恒真、分支 3 恒中，分支 4/5 无世界
      // 可达（`TALENT:315 == 12 || (202 神官 &&
      // 122 男 && CFLAG:5 > 100) || (202 && (121 || !122)) || 206 巫女`
      // 的祈祷条件与「醉醺醺地睡着了」从未执行）。不镜像，注释留痕——
      // KARMA +1 的调用点随之不可达
    }
  }

  era_flag.target = target_pool; // TARGET = TARGET_POOL

  return 1;
}

/**
 * town_pt_party_extra：宴会扩写小剧场（B3，2026-10-24 日常剧情加厚）。
 *
 * 由 town_pt_party 在开场段（干杯、扣飲み代、WAIT）之后调用，按 RAND:4
 * 掷分支：0 = 保持原样不追加；1 = 喝醉吐真言（某队员酒后吐出对地下城的
 * 恐惧或对故乡的想念）；2 = 内讧（两名队员为战利品或路线拌嘴，队长压下；
 * 队里不足两人时该支落空）；3 = 讲魔王坏话被抓包（纯气氛，不判定后果）。
 * 各支 3 到 6 行，收尾 waitAnyKey。可见性沿用宴开场段的 FLAG:5 位 5 门
 * （门关时开场段本就不显示，追加段随之静默）。
 *
 * 纯演出约束：不读写钱袋（580/581/582）、不读写素质与状态、不换手
 * TARGET（取名走 name_of 显式带角色号）。
 *
 * @param {number[]} pm 队伍（PM:0 队长 / PM:1 / PM:2，空位为 0）
 * @param {(n: number) => number} rand_n RAND:N 随机源
 * @returns {Promise<void>} 无显式返回
 */
async function town_pt_party_extra(pm, rand_n) {
  const show = ((era.get('flag:5') || 0) & 32) !== 0;
  const roll = rand_n(4);
  if (!show || roll === 0) {
    return;
  }
  // 成员表（保序：队长在前）；分支 1 抽人、分支 2 配对都用它
  const members = pm.filter((cid) => cid > 0);

  if (roll === 1) {
    // 喝醉吐真言：任抽一员，恐惧与乡愁二选一
    const cid = members[rand_n(members.length)];
    if (rand_n(2) === 0) {
      era.print(`酒过三巡，${name_of(cid)}的话多了起来。`);
      era.print('「你说，那些怪物挨了刀，为什么还不肯死透……」');
      era.print('「我在城里打听过了，说要进第九层的人，一个都没有回来过。」');
      era.print('没人接话，火堆哔剥响了一声。');
    } else {
      era.print(`酒过三巡，${name_of(cid)}的话多了起来。`);
      era.print('「家里这时候该收庄稼了。我出门的时候，田里的麦子还没黄。」');
      era.print('「等这单的钱结了，把债还清，我就再也不进那个地方。」');
      era.print('没人接话，火堆哔剥响了一声。');
    }
    await era.waitAnyKey();
    return;
  }

  if (roll === 2) {
    // 内讧：满编时两名仲间拌嘴、队长压下；两人队则队长与仲间拌嘴、
    // 队长自己收场。不足两人（光杆）该支落空。
    if (members.length < 2) {
      return;
    }
    if (members.length === 3) {
      era.print(
        `${name_of(members[1])}和${name_of(members[2])}为战利品的分法吵了起来，一个咬定按出力，一个咬定按人头。`,
      );
      era.print('「上回那把短剑说好了给我，现在又装糊涂。」');
      era.print('「装糊涂？明天探路还是我打头，好处倒轮得到你挑。」');
      era.print(`${name_of(members[0])}把杯子往桌上一放，两张嘴同时闭上了。`);
      era.print('「钱明天在城里当面分。今晚谁再提，就自己睡马厩。」');
    } else {
      era.print(
        `${name_of(members[0])}和${name_of(members[1])}为明天的路线吵了起来，一个要走大路，一个要抄近道。`,
      );
      era.print('「近道？上回抄近道，是谁被陷阱吊了半天。」');
      era.print('「那也是听你指挥才走的那条。」');
      era.print(
        `吵到一半，${name_of(members[0])}先反应过来自己才是队长，咳嗽一声把话头按了下去。`,
      );
      era.print('「就走大路。都去睡。」');
    }
    await era.waitAnyKey();
    return;
  }

  // 讲魔王坏话被抓包：纯气氛，不点名、不判定后果
  era.print('酒过半酣，有人压低了嗓子说魔王的坏话。');
  era.print('「听说那家伙连睡觉都睁着一只眼，城里的灯彻夜不灭……」');
  era.print('角落的阴影里传来一声很轻的笑。');
  era.print('满桌的杯子同时停在半空，再没有人接话。');
  await era.waitAnyKey();
}

/**
 * town_pt_dayevent：日常段。每人换手 TARGET 后走恋人事件
 * （dungeon_town_lover——#341 真身）。
 * @param {number} pm0 队长 @param {number} pm1 仲間A @param {number} pm2 仲間B
 * @returns {Promise<number>} 恒 return 0
 */
async function town_pt_dayevent(pm0, pm1, pm2) {
  const pm = [pm0, pm1, pm2];
  // 各自日常を送る
  for (let lcount = 0; lcount < 3; lcount += 1) {
    if (pm[lcount] <= 0) {
      continue;
    }
    era_flag.target = pm[lcount]; // TARGET = PM:LCOUNT
    await lovers_mod.dungeon_town_lover(pm[lcount]); // CALL dungeon_town_lover
  }
  return 0;
}

module.exports = {
  dungeon_town,
  town_pt_rest,
  town_pt_funding,
  fi_pt_funding,
  fi_funding,
  town_sell,
  town_hoshounin,
  town_hensai,
  town_loan,
  town_pt_shopping,
  town_shopping,
  town_pt_planning,
  town_pt_party,
  town_pt_dayevent,
  sell_ex_item: ex_item_mod.sell_ex_item,
};
