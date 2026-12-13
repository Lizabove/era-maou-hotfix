/**
 * @file 妊娠判定与妊娠确定（issue #401：妊娠判定一族 31 个函数全量；
 * issue #333 先落其中三个）。
 *
 * **12 组是维度型分支，不是 12 段逻辑。** 每组的 `IN_VAGINA_<源>_TO_<目标>`
 * 与同名 `CONCEPTION_CHECK_` 只差四个维度：受检主体（TARGET / ASSI /
 * MASTER / 全角色）、妊娠相手码（CFLAG:102，亦即 nakadashi_check 的
 * ARG:1）、IN_VAGINA 侧是否另查 TALENT:158（同族不育）、确定时写的
 * CFLAG:111（孩子父亲）。四个维度全在下方 `PAIRS` 表里，函数体共用
 * `run_in_vagina` / `run_conception` 两条形状。
 *
 * 三处一眼看不出的细节，逐条照写：
 *
 *   - **T_TO_A 两侧的存在性检查不对称**：`IN_VAGINA_T_TO_A` 只查
 *     `ASSI >= 1`，而 `CONCEPTION_CHECK_T_TO_A` 另查 `TARGET >= 1`
 *     （因为确定时要写 `CSTR:ASSI:2 = %SAVESTR:TARGET%`）。故表里
 *     `iv`/`cc` 两列分开写，不共用一个「主体在场」条件。
 *   - **`MASTER == 0` 是三处恒真式**，
 *     保留为表里的空检查（`iv: []`），不折叠掉——折叠会让「改坏它无差异」
 *     看起来像覆盖到了。
 *   - **NTR 兽奸秀（NTRD_TO_T）的妊娠相手码是 5（野狗）不是 6**：
 *     它成立的条件是 SHOW 里放了狗，故走 `CFLAG:106` 犬精液池。
 *
 * 不实现的一处：`GET_CHILD` 没有调用者，
 * 且函数体是五道「不满足则 RETURN 0」的检查、
 * 末尾同样 RETURN 0——没有任何可观察效果，实现只会得到一批改了也不红
 * 的死代码，判死不实现。
 *
 * 随机源一律经末位形参注入（缺省 Math.random）；EVENTTURNEND 链上没有
 * 参数通道，由夹具的 override_math_random 接住（#120）。
 */

const era = require('#/era-electron');
const { nid } = require('#/chara/chara-family');
const { char_body_generate_wapped } = require('#/chara/chara-body');
const { self_kojo } = require('#/kojo/kojo-system');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const era_flag = require('#/era-utils/era-flag');
const { chara_callname } = require('#/utils/callname-utils');

/**
 * 主人角色号。旧引擎里 MASTER 是内建量（当前主人所指的角色号），本作恒 0
 * （chara-pregnancy.js 文件头同款；ere 侧没有 MASTER 表）。
 */
const MASTER = 0;

function default_rand(n) {
  return Math.floor(Math.random() * n);
}

/**
 * 12 组的维度表。**只剩数据**：字段含义见下方每条的注释。
 *
 *   name    函数名后缀（IN_VAGINA_<name> / CONCEPTION_CHECK_<name>）
 *   kind    NAKADASHI_CHECK 的 ARG:1，亦即妊娠相手码 CFLAG:102 的目标值
 *   subject 受检主体：'target' / 'assi' / 'master' / 'each'（REPEAT
 *           CHARANUM，含角色 0）
 *   iv      IN_VAGINA 侧的最外层存在性检查
 *   cc      CONCEPTION_CHECK 侧的存在性检查
 *   kin     IN_VAGINA 侧是否另查 TALENT:158（同族不育）
 *   father  CONCEPTION 落定时的 CFLAG:111：数字直写；角色号表示
 *           NID(该角色)+1，并同步写 CSTR:2 = 该角色名
 */
const PAIRS = [
  // 主人 → 奴隶
  {
    name: 'm_to_t',
    kind: 1,
    subject: 'target',
    iv: ['target'],
    cc: ['target'],
    kin: true,
    father: 0,
  },
  // 主人 → 助手
  {
    name: 'm_to_a',
    kind: 1,
    subject: 'assi',
    iv: ['assi'],
    cc: ['assi'],
    kin: true,
    father: 0,
  },
  // 奴隶 → 主人（MASTER == 0 恒真）
  {
    name: 't_to_m',
    kind: 3,
    subject: 'master',
    iv: [],
    cc: [],
    kin: true,
    father: 'target',
  },
  // 助手 → 奴隶
  {
    name: 'a_to_t',
    kind: 2,
    subject: 'target',
    iv: ['assi', 'target'],
    cc: ['assi', 'target'],
    kin: true,
    father: 'assi',
  },
  // 奴隶 → 助手（两侧检查不对称，见文件头）
  {
    name: 't_to_a',
    kind: 3,
    subject: 'assi',
    iv: ['assi'],
    cc: ['assi', 'target'],
    kin: true,
    father: 'target',
  },
  // 野狗 → 奴隶
  {
    name: 'd_to_t',
    kind: 5,
    subject: 'target',
    iv: ['target'],
    cc: ['target'],
    kin: false,
    father: -2,
  },
  // 怪物・触手 → 奴隶
  {
    name: 'syoku_to_t',
    kind: 6,
    subject: 'target',
    iv: ['target'],
    cc: ['target'],
    kin: false,
    father: -3,
  },
  // 怪物・触手 → 主人
  {
    name: 'syoku_to_m',
    kind: 6,
    subject: 'master',
    iv: [],
    cc: [],
    kin: false,
    father: -3,
  },
  // 狂王 → 主人
  {
    name: 'kyouou_to_m',
    kind: 7,
    subject: 'master',
    iv: [],
    cc: [],
    kin: true,
    father: -4,
  },
  // 狂王 → 奴隶（REPEAT CHARANUM）
  {
    name: 'kyouou_to_t',
    kind: 7,
    subject: 'each',
    iv: [],
    cc: [],
    kin: true,
    father: -4,
  },
  // 兽奸秀 → 奴隶（相手码 5 = 野狗，见文件头）
  {
    name: 'ntrd_to_t',
    kind: 5,
    subject: 'each',
    iv: [],
    cc: [],
    kin: false,
    father: -2,
  },
  // 卖春 → 奴隶（REPEAT CHARANUM）
  {
    name: 'extra',
    kind: 4,
    subject: 'each',
    iv: [],
    cc: [],
    kin: true,
    father: -1,
  },
];

/** 12 组的两侧宿主：`in_vagina_<name>` / `conception_check_<name>` */
const IN_VAGINA = {};
const CONCEPTION_CHECK = {};

/**
 * 角色是否在场。存在性检查有三种写法：`TARGET >= 1` / `ASSI >= 1` / 指针
 * 越界（`TARGET >= CHARANUM` 一类）三种写法；后一种在 ere 侧不可按原样保留——
 * #21 扁平化下角色号 = 预设号且**稀疏**（0 主人 / 1-16 勇者位 / 17-40 特殊
 * 位 / 1000+ 生产的子代），「个数」条件不成立。等价条件是出场名单包含
 * （chara-make.js 的 `GETCHARA(CHARA, 0) == -1` 同款处置）。
 */
function is_present(cid) {
  return era.getAddedCharacters().includes(cid);
}

/** 「TARGET 不是已加入角色」的越界检查 */
function target_out_of_range() {
  return !is_present(era_flag.target);
}

/**
 * 「ASSI 越界」检查：**`ASSI = -1` 不在拦截范围内**
 * ——-1 不是「越界」是「没有助手」，放行之后由各组的 `ASSI >= 1` 检查
 * 逐组拦下。区别是可观察的：ASSI 越界时连 TARGET 那几组也不跑。
 */
function assi_out_of_range() {
  const assi = era_flag.assi;
  return assi !== -1 && !is_present(assi);
}

/**
 * 检查求值：`['target']` = TARGET >= 1，`['assi']` = ASSI >= 1，空表恒真
 * （`MASTER == 0` 恒真式与 REPEAT 组都落在这里）。
 */
function gate_ok(gate) {
  for (const who of gate) {
    if (who === 'target' && era_flag.target < 1) return false;
    if (who === 'assi' && era_flag.assi < 1) return false;
  }
  return true;
}

/**
 * 受检角色列表。'each' 从 COUNT = 0 起——**角色 0
 * （主人）也在受检之列**，这是条件本身的行为，不是笔误。
 */
function subjects_of(subject) {
  if (subject === 'target') return [era_flag.target];
  if (subject === 'assi') return [era_flag.assi];
  if (subject === 'master') return [MASTER];
  return era.getAddedCharacters();
}

// 同一回合可能反复扫描助手与全名册。每人只报一次，以实际初判结果为准。
function report_check(cid, message, notices, priority = 0) {
  if (notices && notices.get(cid)?.priority >= priority) return;
  const line = `【受孕】${chara_callname(cid)}：${message}`;
  if (notices) notices.set(cid, { line, priority });
  else era.print(line);
}

// 以下条件不清除累积量，保持原判定的提前返回顺序。
function initial_limit(view, kind) {
  if (view.chara.男人) return '男性角色不参与普通受孕判定';
  if (view.train.未熟) return '具有【未熟】素质，不能参与初判';
  if (kind === 5 && !view.chara.动物耳朵) return '此来源要求【动物耳朵】';
  return '';
}

function confirmation_limit(view) {
  if (view.stronghold.异常妊娠体质) return '';
  if (view.chara.男人) return '男性角色不符合普通确认条件';
  if (view.chara.私处封印) return '仍有【私处封印】';
  if (view.chara.处女) return '仍有【处女】素质';
  return '';
}

/** 档案只读取当前状态，不调用判定、不生成数据、不消耗随机数。 */
function pregnancy_status(cid) {
  const view = chara(cid);
  const active = ((era.get('flag:5') || 0) & 4) !== 0;
  const drug = view.stronghold.排卵诱发剂 ? '药效持续至本次换日判定结束' : '未使用排卵诱发剂';
  const source = view.event.妊娠相手;
  const pending = source >= 1 && source <= 7;
  let status;
  if (view.chara.妊娠) status = '已怀孕，不再初判';
  else if (view.chara.育儿中) status = '育儿中，不再初判';
  else if (!active) status = '功能已关闭，可在设置 [2] 开启「怀孕分娩功能」';
  else if (pending) {
    const reason = confirmation_limit(view);
    if (!view.event.预产日) status = '已有初判记录，尚未排定确认';
    else if (reason) status = `暂缓确认：${reason}`;
    else if (
      view.stronghold.异常妊娠体质 && view.train.异常妊娠部位 === 2 &&
      !era.get(`talent:${cid}:121`) && !view.chara.男人
    ) {
      status = '暂缓确认：身体条件与记录的部位不符';
    } else status = '初判通过，待换日确认';
  } else {
    const limit = initial_limit(view, 1) ||
      (view.event.同族不育 ? '【同族不育】限制同族来源' : '');
    const hold = confirmation_limit(view);
    const recorded = [1, 2, 3, 4, 5, 6, 7].some((kind) => pool_of(cid, kind) > 0);
    status = limit || (recorded ? '已有记录，等待初判' : '暂无有效记录，安全套拦截的那次不计入');
    if (!limit && hold) status += `；普通确认受限：${hold}`;
  }
  return `【受孕条件】${status}　｜　${drug}`;
}

/**
 * 受胎概率检查（nakadashi_check）。
 *
 * 中出量分六档、排卵诱发剂与体型（TALENT:100 娇小）共同决定掷骰上界；
 * 命中把来源写进 CFLAG:102（妊娠相手），随后**无论命中与否都清池**——
 * 但三处提前返回（男性/未熟、兽奸非兽耳、池为空）**不清池**，那是旧引擎的
 * 写法（池留给下一回合）。
 *
 * @param {number} cid 受检角色号
 * @param {number} kind 妊娠相手码（CFLAG:102 的目标值，亦即精液池的下标来源）
 * @param {(n: number) => number} [rand] 随机源
 * @param {Map} [notices] 本轮按角色归并的提示，直接调用时立即显示
 * @returns {number} 恒 0
 */
function nakadashi_check(cid, kind, rand = default_rand, notices) {
  const view = chara(cid);
  const pool = pool_of(cid, kind);
  // FLAG:5 bit 2 = 启用妊娠系统：关闭时只清池（「妊娠不可でも膣射のリセット」）
  if (((era.get('flag:5') || 0) & 4) === 0) {
    if (pool > 0) report_check(cid, '怀孕分娩功能已关闭，本次不判定。', notices);
    clear_pool(cid, kind);
    return 0;
  }
  if (pool === 0) return 0;
  const limit = initial_limit(view, kind);
  if (limit) {
    report_check(cid, `${limit}。`, notices);
    return 0;
  }
  // 妊娠確定済み・妊娠中・育儿中は清池して終了
  if (view.event.预产日 > 0 || view.chara.妊娠 || view.chara.育儿中) {
    const state = view.chara.妊娠 ? '已怀孕' : view.chara.育儿中 ? '育儿中' : '已有待确认记录';
    report_check(cid, `${state}，不重复判定。`, notices);
    clear_pool(cid, kind);
    return 0;
  }

  // 旧档可能从未开启年龄与三围显示。只在有实际判定时补缺，再检查生成的状态。
  if (!view.chara.年龄) {
    char_body_generate_wapped(cid, rand);
    if (view.train.未熟) {
      report_check(cid, '具有【未熟】素质，不能参与初判。', notices);
      return 0;
    }
  }

  // 排卵剤の有無による定数設定：HAIRANZAI = 3 - CFLAG:109 * 2
  let ovulation = 3 - view.stronghold.排卵诱发剂 * 2;
  // 人狼（TALENT:314 == 2）は満月（DAY:2 14-16 日）に妊娠しやすく
  if (view.chara.种族 === 2 && era_flag.date >= 14 && era_flag.date <= 16) {
    ovulation = view.stronghold.排卵诱发剂 === 1 ? 1 : 2;
  }
  // 中出し量の六档：基底系数与阈值
  let base;
  let success;
  if (pool >= 25) [base, success] = [1, 3];
  else if (pool >= 20) [base, success] = [2, 2];
  else if (pool >= 15) [base, success] = [3, 2];
  else if (pool >= 10) [base, success] = [4, 2];
  else if (pool >= 5) [base, success] = [5, 2];
  else [base, success] = [6, 2];

  // 上界 = (系数 + TALENT:100 娇小 * 2) * HAIRANZAI
  const upper = (base + view.chara.娇小 * 2) * ovulation;
  const passed = rand(upper) <= success;
  if (passed) view.event.妊娠相手 = kind;
  const outcome = passed ? '初判通过，待换日确认。' : '初判未通过，本次随机判定未命中。';
  const drug = view.stronghold.排卵诱发剂 ? '（药效已计入）' : '';
  report_check(cid, outcome + drug, notices, passed ? 2 : 1);
  // 判定を行った膣射のリセット
  clear_pool(cid, kind);
  return 0;
}

/** 中出し量の読み出し：CFLAG:101（主人）/103-108（助手→客→犬→怪物→狂王） */
function pool_of(cid, kind) {
  const view = chara(cid);
  if (kind === 1) return view.system.主人膣内射精;
  if (kind === 2) return view.system.助手膣内射精;
  if (kind === 3) return view.system.对象膣内射精;
  if (kind === 4) return view.dungeon.客膣内射精;
  if (kind === 5) return view.dungeon.犬膣内射精;
  if (kind === 6) return view.dungeon.怪物膣内射精;
  return view.system.狂王膣内射精;
}

/** 中出し量の清零（与 pool_of 同表） */
function clear_pool(cid, kind) {
  const view = chara(cid);
  if (kind === 1) view.system.主人膣内射精 = 0;
  else if (kind === 2) view.system.助手膣内射精 = 0;
  else if (kind === 3) view.system.对象膣内射精 = 0;
  else if (kind === 4) view.dungeon.客膣内射精 = 0;
  else if (kind === 5) view.dungeon.犬膣内射精 = 0;
  else if (kind === 6) view.dungeon.怪物膣内射精 = 0;
  else view.system.狂王膣内射精 = 0;
}

/**
 * IN_VAGINA_<…> 的共同形状：受检者未妊娠（kin 组另查非同族不育）时按
 * 中出量掷受胎判定。存在性检查在最外层——**不成立时连池都不碰**。
 */
function run_in_vagina(pair, rand = default_rand, notices) {
  if (!gate_ok(pair.iv)) return 0;
  for (const cid of subjects_of(pair.subject)) {
    const view = chara(cid);
    // TALENT:153（妊娠）；kin 组另查 TALENT:158（同族不育）
    if (view.chara.妊娠 || (pair.kin && view.event.同族不育)) {
      if (pool_of(cid, pair.kind) > 0) {
        const reason = view.chara.妊娠 ? '已怀孕，不再初判。' : '【同族不育】限制了本次来源。';
        report_check(cid, reason, notices);
      }
      continue;
    }
    nakadashi_check(cid, pair.kind, rand, notices);
  }
  return 0;
}

/**
 * CONCEPTION_CHECK_<…> 的共同形状：妊娠相手（CFLAG:102）为本组来源、且
 * 尚无预产日、且未妊娠时落定出产日与孩子父亲。
 *
 * 预产日一律 `DAY + 10 + 随机数(6)`（六处「妊娠期間短い」的注释是设计
 * 意图，代码里 **12 组全是同一个 10 + rand(6)**——逐字不分辨）。差异只在
 * CFLAG:111：数字码（-1 客 / -2 犬 / -3 怪物 / -4 狂王 / 0 主人）或
 * NID(父)+1（奴隶与助手来源，同时写 CSTR:2 的父亲名字）。
 */
function run_conception(pair, rand = default_rand) {
  if (!gate_ok(pair.cc)) return 0;
  for (const cid of subjects_of(pair.subject)) {
    const view = chara(cid);
    if (view.chara.妊娠) continue;
    if (view.event.妊娠相手 !== pair.kind) continue;
    if (view.event.预产日 !== 0) continue;

    view.event.预产日 = era_flag.day_count + 10 + rand(6);
    if (typeof pair.father === 'number') {
      view.event.孩子父亲 = pair.father;
    } else {
      const parent = pair.father === 'target' ? era_flag.target : era_flag.assi;
      view.event.孩子父亲 = nid(parent) + 1;
      view.event.孩子父亲名字 = chara_callname(parent);
      require('#/chara/care-origin').remember_father(cid, parent);
    }
  }
  return 0;
}

for (const pair of PAIRS) {
  IN_VAGINA[pair.name] = (rand, notices) => run_in_vagina(pair, rand, notices);
  CONCEPTION_CHECK[pair.name] = (rand) => run_conception(pair, rand);
}

// 换日扫描时 TARGET 是临时游标。由对象发起的两组只在扫描到原对象时结算，
// 避免把魔王本人或名册第一人当成亲本。全员组仍由夜间逻辑单独处理。
function turn_pairs(source_target) {
  return PAIRS.filter((pair) => {
    if (pair.subject === 'each') return false;
    if (pair.father !== 'target') return true;
    return source_target > 0 && source_target === era_flag.target &&
      (pair.subject !== 'assi' || source_target !== era_flag.assi);
  });
}

/** in_vagina_all：九连调，先过两道指针检查 */
function in_vagina_all(rand = default_rand, source_target = era_flag.target, notices) {
  if (target_out_of_range()) return 0;
  if (assi_out_of_range()) return 0;
  for (const pair of turn_pairs(source_target)) run_in_vagina(pair, rand, notices);
  return 0;
}

/** conception_check_all：九连调，检查同 in_vagina_all */
function conception_check_all(rand = default_rand, source_target = era_flag.target) {
  if (target_out_of_range()) return 0;
  if (assi_out_of_range()) return 0;
  for (const pair of turn_pairs(source_target)) run_conception(pair, rand);
  return 0;
}

/**
 * check_able_to_child_care：角色能否被访问育儿室。
 * 返回值式中函数（`RETURNF` 收尾）。
 *
 * @param {number} arg 角色号
 * @returns {number} 0 = 可访问；1 = 你（角色 0）不在育儿室；2 = 侵攻中的
 *   勇者；3 = 该角色不在育儿室（CFLAG:1 != 10）
 */
function check_able_to_child_care(arg) {
  if (arg === 0) return 1; // 你は育児室にいない
  if (chara(arg).invasion.状态 === 2) return 2; // 侵攻中の勇者だ
  if (chara(arg).invasion.状态 !== 10) return 3; // 育児室にいない
  return 0;
}

/**
 * show_button_child_care：个别信息页的「前往育儿室」
 * 按钮渲染。
 *
 * 原结构是 `IF LOCAL == 2 → RETURN 0` / `ELSEIF LOCAL != 0 → RETURN 0 →
 * SETCOLOR 0x646464`——**那条 SETCOLOR 在 RETURN 0 之后，永远不会执行**
 * （注释「奴隷で実行不可なら灰色にする」是未完成的意图）。灰色分支不实现，
 * 只留注释，函数化简为「可访问才渲染」。
 *
 * @param {number} num 按钮编号
 * @param {number} arg 角色号
 * @returns {number} 恒 0
 */
function show_button_child_care(num, arg) {
  if (check_able_to_child_care(arg) !== 0) return 0;
  // PRINTFORM [{NUM}] 前往育儿室 —— 正文不写 [编号] 前缀，按钮的
  // 快捷键前缀由引擎按 accelerator 拼（AGENTS.md「输出类 API 会二次加工
  // 参数」：手写前缀会渲染成 `[0] [0] …`，#170 的 PR #30 实录）
  era.printButton('前往育儿室', num);
  return 0;
}

/**
 * child_care_chara：访问某角色的育儿室。
 *
 * 返回 2 是防御支——侵攻中的勇者按钮根本不渲染，但直接输入
 * 编号仍会走到这里，此时把 2 上浮给调用方（页面据此忽略这次输入）。
 *
 * 两处 ere 侧的必要处置（均沿用既有结论，非这张工单新发明）：
 *
 *   - `TFLAG:13 = 13`是调教外语义：EraElectron 的 tflag 桶只存在于
 *     调教期（引擎 endTrain 删除），据点侧写它会直接崩。改走
 *     `game.train.with_self_kojo_event`（#179 结论，sale.js / chara-pregnancy.js
 *     同款），并由 `self_kojo(rand, q, true)` 的第三参声明「不在调教中」
 *     ——否则 FLAG:7 <= 0 时它会写同样只在调教期存在的 TFLAG:15。
 *   - 育儿室支尾的 `PRINT`（无实参）不实现：它既不带换行也不带内容，是空操作
 *     （`PRINTL` 才换行）。
 *
 * @param {number} arg 角色号
 * @returns {Promise<number>} 0 = 已处理；2 = 侵攻中的勇者（不可访问）
 */
async function child_care_chara(arg) {
  const able = check_able_to_child_care(arg);
  if (able !== 0) {
    if (able === 1) {
      await era.printAndWait('你不在育儿室。');
    } else if (able === 2) {
      return 2;
    } else if (able === 3) {
      await era.printAndWait('该角色不在育儿室。');
    }
    return 0;
  }

  // 你去了该角色的育儿室。
  await era.printAndWait(`你去了${chara_callname(arg)}的育儿室。`);
  era.print(''); // 空行
  era_flag.target = arg; // TARGET = ARG
  await game.train.with_self_kojo_event(13, () =>
    self_kojo(undefined, undefined, true),
  ); // 口上事件码 13 后调 SELF_KOJO
  return 0;
}

module.exports = {
  pregnancy_status,
  confirmation_limit,
  check_able_to_child_care,
  child_care_chara,
  conception_check_all,
  in_vagina_all,
  nakadashi_check,
  show_button_child_care,
  ...Object.fromEntries(
    Object.entries(IN_VAGINA).map(([name, fn]) => [`in_vagina_${name}`, fn]),
  ),
  ...Object.fromEntries(
    Object.entries(CONCEPTION_CHECK).map(([name, fn]) => [
      `conception_check_${name}`,
      fn,
    ]),
  ),
};
