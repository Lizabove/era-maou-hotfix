/**
 * @file 战果口上的分发层（issue #179，阶段 3 H10）：奖赏口上与惩罚口上。
 *
 * 调用点：ere/dungeon/dungeon-after.js 的 gohoubi_after_koujo / osioski_koujo（这张工单接入）；
 * GOHOUBI_REQUEST_KOUJO 的调用方是商店侧 ere/system/stronghold/
 * gohoubi-request.js（#397）。
 *
 * == GOHOUBI_REQUEST 族只此一个实例（#403 实测的缺陷与修改） ==
 *
 * 本族的同名族曾在 kojo-system.js 里有**第二份 `new DispatchFamily`
 * （同一族名两个实例）**：K1/K6/K12/K14/K19/K904 从 kojo-system 取族注册、
 * 而分发侧（本文件与商店路径）用的是本文件的实例，于是那六个性格的
 * GOHOUBI_REQUEST_KOUJO 注册**永远不被分发到**（玩家侧表现为静默失声），
 * 而 DispatchFamily 的重复注册检查只挡同一实例内的重号，跨实例看不见。
 * #403 把第二份删掉、六个模块改从本文件取族——族名的唯一性由
 * test/event-k-dispatch.test.js 的族名唯一锁守着（全库扫 `new DispatchFamily`）。
 *
 * 与 kojo-system.js（#46）同构：口上的分发层在 ere 侧是两个
 * DispatchFamily（#7 决议），per-角色实现（GOHOUBI_AFTER_KOUJO_K19 等）
 * 随各自的口上票 register——空间内缺失合法
 * （TRYCALL 落空语义，未移植的性格不发一言）。
 *
 * 编号空间与 KOJO_MESSAGE_COM 族一致（kojo-system.js 的依据在此不复述）：
 * 普通口上 0-39（性格素质 160-179 → LOCAL 100-119）、EX 口上 901-1600
 * （EX 半边未移植，LOCAL > 1000 检查恒不达，窗口保留）。
 *
 * 移植说明（有意偏离，均注明依据）：
 *   - SWAP LOCAL:2, TARGET → 暂存/置/还原 era_flag.target（#5 决议第六条
 *     的等价改写：角色经 TARGET 隐式传给口上实现，ere 侧 target 照置、
 *     cid 另以参数显式传入——口上实现两者都可用）；
 *   - **奖惩选择序号改经 choice 参数传递**（这张工单的决定，引擎实测依据）：
 *     TFLAG:18 是双语义槽——调教期是足コキ / SYSTEM_SOURCE 的指令 flag
 *     （桶由 beginTrain 建、写读合法），调教外是本链的奖惩选择序号。ere
 *     引擎的 tflag 桶 beginTrain 建 / endTrain 删（夹具 TRAIN_ONLY_TABLES
 *     同款镜像），EVENTTURNEND 里向 tflag 的 18 号槽写入会落进缺省分支
 *     era.error「key error in getter/setter」且写入丢失（engine-bundle
 *     驱动 setVar 的两情形探针：桶未建 → era.error + 不落盘；桶预建 →
 *     正常落）。调教期读不到奖惩残留靠「TRAIN 开始清零」，ere
 *     侧靠「endTrain 删表」，两者等价；被替换的只是 ere 引擎里本就不
 *     存在的「调教外写 tflag」通道。口上实现移植时读 choice 参数、不读
 *     tflag:18。**#508 补记**：本链的调用点
 *     （dungeon-after.js 的 gohoubi / osioski）自 #508 起落在回合结算的
 *     调教窗口内——「EVENTTURNEND 里没有 tflag 桶」这一条现状不再成立，
 *     参数链仍保持（值同、读者同，见 dungeon-after.js 文件头的补记）；
 *     2026-10-23：K4/K14/K19/K904 仍读旧槽，分发期间同步本次 choice，
 *     并在 finally 还原，避免授勋/处罚串到默认0号分支；不改口上正文；
 *   - 存在判定（SIF FLAG:LOCAL == 0 → RETURN 0）本就注释掉，
 *     不移植；GET_KOJO_NUM 的 EX 半边同 kojo-system 的
 *     待办说明。
 */

'use strict';

const era_flag = require('#/era-utils/era-flag');
const era = require('#/era-electron');
const {
  get_kojo_num,
  in_kojo_window,
  try_kojo,
} = require('#/kojo/kojo-system');
const { DispatchFamily } = require('#/system/dispatch/dispatch-family');

// 声明的编号空间：分发检查（LOCAL >= 100 && LOCAL < 140 ||
// LOCAL > 1000；ere 侧 = in_kojo_window）能拼出的全部
// GOHOUBI_AFTER_KOUJO_K{N} / OSIOKI_KOUJO_K{N}
// 名（kojo-system.js 的 DECLARED_KOJO_COM_IDS 同款）
const DECLARED_KOJO_IDS = [
  ...Array.from({ length: 40 }, (_, i) => i),
  ...Array.from({ length: 700 }, (_, i) => i + 901),
];

/** GOHOUBI_AFTER_KOUJO_K{N} 族：奖赏口上（这张工单只建族，实现随口上票） */
const gohoubi_after_koujo_family = new DispatchFamily(
  'GOHOUBI_AFTER_KOUJO',
  DECLARED_KOJO_IDS,
);

/** OSIOKI_KOUJO_K{N} 族：惩罚口上（同上） */
const osioski_koujo_family = new DispatchFamily(
  'OSIOKI_KOUJO',
  DECLARED_KOJO_IDS,
);

/** GOHOUBI_REQUEST_KOUJO_K{N} 族：奖赏请求口上 */
const gohoubi_request_koujo_family = new DispatchFamily(
  'GOHOUBI_REQUEST_KOUJO',
  DECLARED_KOJO_IDS,
);
/**
 * gohoubi_after_koujo：奖赏结算后的口上入口。
 *
 * @param {number} cid 角色 ID（奖惩结算对象）
 * @param {number} choice 奖赏选择序号（经参数链传递，理由见文件头）
 * @returns {Promise<number>} TRYCALL 落空时的 RESULT 0（调用方不读）
 */
async function gohoubi_after_koujo(cid, choice) {
  const target_pool = era_flag.target; // SWAP LOCAL:2, TARGET
  const choice_pool = era.get('tflag:18') || 0;
  era_flag.target = cid; // TARGET = A
  era.set('tflag:18', choice);
  try {
    const local = get_kojo_num(cid); // GET_KOJO_NUM()（此刻 TARGET = A）
    // 不做存在判定；キャラ別
    if (in_kojo_window(local)) {
      await gohoubi_after_koujo_family.call(local - 100, {
        whenMissing: 0,
        args: [cid, choice],
      });
    }
  } finally {
    era.set('tflag:18', choice_pool);
    era_flag.target = target_pool; // SWAP 还原
  }
  return 0;
}

/**
 * gohoubi_request_koujo：商店奖赏请求口上的入口。
 *
 * **签名与参数形状由 #397（N13）定死，函数体随 #403（N19）实现**——#403 只
 * 换函数体，签名一字未动：
 *
 *   - 形参只有 `cid`（派遣对象，调用方在调用前写好）。定义本是零参
 *     （`SWAP LOCAL:2, TARGET; TARGET = A`），ere 侧按 #5 决议的等价改写
 *     显式传参（本文件的 gohoubi_after_koujo/osioski_koujo 同款）；
 *   - 奖赏种类不入参：K 侧实现一律读 `CFLAG:cid:504`（0-9），调用方
 *     （ere/system/stronghold/gohoubi-request.js）写的就是它。
 *
 * #403 实现的函数体：SWAP/TARGET = A → GET_KOJO_NUM → 分发检查
 * → TRYCALLFORM GOHOUBI_REQUEST_KOUJO_K{LOCAL - 100} → SWAP 还原。
 *
 * **族内实参 = `[cid]`**：K 侧签名逐条核过（#403）——K1/K5/K6/K7 的
 * handler 直接取用 cid（K7 的 `chara_callname(cid)` 与 `CFLAG:cid:504`
 * 没有回落），其余 `(rand)` 签名的实现一律 `void rand`、改读
 * `era_flag.target`（本入口已置好），所以 cid 恒作首参安全。
 *
 * 缺席语义 = 静默（#565 返工第 4 条起，TRYCALLFORM 落空语义）：无性格
 * 编号（键 -1）或该性格未注册 handler 时返回 0，不打占位行——与
 * kojo-system.js 的 try_kojo 同一条缺席策略。
 *
 * @param {number} cid 派遣对象
 * @returns {Promise<number>} 0（调用方不读）
 */
async function gohoubi_request_koujo(cid) {
  const target_pool = era_flag.target; // SWAP LOCAL:2, TARGET
  era_flag.target = cid; // TARGET = A
  await try_kojo(gohoubi_request_koujo_family, cid, [cid]);
  era_flag.target = target_pool; // SWAP 还原
  return 0;
}

/**
 * osioski_koujo：惩罚结算后的口上入口。
 *
 * @param {number} cid 角色 ID（惩罚结算对象）
 * @param {number} choice 处罚选择序号（经参数链传递，理由见文件头）
 * @returns {Promise<number>} TRYCALL 落空时的 RESULT 0（调用方不读）
 */
async function osioski_koujo(cid, choice) {
  const target_pool = era_flag.target; // SWAP LOCAL:2, TARGET
  const choice_pool = era.get('tflag:18') || 0;
  era_flag.target = cid; // TARGET = A
  era.set('tflag:18', choice);
  try {
    const local = get_kojo_num(cid);
    if (in_kojo_window(local)) {
      await osioski_koujo_family.call(local - 100, {
        whenMissing: 0,
        args: [cid, choice],
      });
    }
  } finally {
    era.set('tflag:18', choice_pool);
    era_flag.target = target_pool; // SWAP 还原
  }
  return 0;
}

module.exports = {
  gohoubi_after_koujo,
  osioski_koujo,
  gohoubi_request_koujo,
  gohoubi_after_koujo_family,
  osioski_koujo_family,
  gohoubi_request_koujo_family,
};
