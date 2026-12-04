/**
 * @file 调教收尾协调（STATE.AFTERTRAIN 处理器）——**移植自官方 0.1.5 的同名模块**，
 * 承载 issue #782 的修复。
 *
 * == 为什么要有这个模块（#782 的崩溃）==
 *
 * 官方的根因（`train-end.js` 文件头，0.1.5）：死亡目标若在 `era.endTrain()` **之前**
 * 被 `removeCharacter` 除名，引擎收尾要遍历**调教列**结算珠 ⇒ 访问已删除角色的珠表 ⇒ 崩。
 * 我们的旧写法正是那样：`event/event-end.js` 的死亡分支当场
 * `era.removeCharacter(target)` + `name_reset()`，随后 `run_aftertrain` 才 `endTrain()`。
 *
 * ⇒ 改成两段式：EVENTEND 链里只**登记**（`defer_train_death`），引擎收尾之后
 * 再**冲账**（`settle_train_death`）。
 *
 * == 三条顺序约束（动之前先核）==
 *
 *   1. **`endTrain` 在 EVENTEND 链后**：链里的 `JUEL_CHECK` 要读 palam / gotjuel，
 *      表先于结算删除会静默丢失。
 *   2. **除名在 `endTrain` 后**：见上，死亡目标仍在引擎调教列表里。
 *   3. **死亡指针当场清**：`TARGET/ASSI/FLAG:1` 是死亡的结果状态（进存档、被 TURNEND
 *      及后续读取），不能再按已死目标寻址。
 *
 * == 与官方版的差异（本作移植时保留的两处）==
 *
 *   - 官方 `run_aftertrain` 只做 `emit('EVENTEND')` → `endTrain()` → `settle`；
 *     本作多一步 **`well_used_talents()`**（决策⑥：AM `TRAIN/AFTERTRA.ERB:474-504`
 *     的「使い込まれ素質の自動取得」），且**必须排在 `endTrain()` 之前**——
 *     它要读调教域里的扩张经验，`endTrain` 会删表。
 *   - 官方清「死亡目标不获珠」用 `era.get('palamkeys')`；本作参数表的元数据键名
 *     未见使用先例，改成 `paramkeys → palamkeys → []` 三级回退，取不到就跳过
 *     （核心修复是除名时机，清珠只是让引擎收尾的加算变无操作）。
 */

const era = require('#/era-electron');
const { detach_overlay } = require('#/page/components/character-portrait');
const { name_reset } = require('#/chara/char-make');
const { template_no_of } = require('#/chara/chara-pregnancy');
const { emit } = require('#/system/event/registry');
// 【#802】调教结束事件走叙述着色
const { with_style } = require('#/utils/text-style');
const { party_char_del } = require('#/dungeon/dungeon-party');
const era_flag = require('#/era-utils/era-flag');
const { well_used_talents } = require('#/system/train/well-used-talents');

/**
 * 待除名目标：EVENTEND 链内登记、引擎收尾后冲账。
 * `-1` = 无登记（与 `era_flag.target` 的「未选中」同款约定；0 是魔王，不作哨兵）。
 * 生命周期不超出单次 `run_aftertrain`，**不进存档**。
 */
const pending_removals = new Set();

/**
 * 登记一个死于本场调教的目标（EVENTEND 死亡分支调用）。
 *
 * 立即完成：除名标记、死亡指针清空、队伍移除、待结算珠清零；
 * 实际除名延迟到引擎收尾之后（`settle_train_death` 冲账）。
 *
 * @param {number} cid 死亡的调教目标（正数角色号；0 是魔王、负数是「未选中」，
 *   都不是死亡删除对象 —— 谁死了由 `event-end.js` 判定，本函数只做簿记，
 *   收到不可能的编号即契约破裂，当场抛错而不是静默半执行）
 */
function defer_train_death(cid) {
  if (cid <= 0) {
    throw new TypeError(`死亡登记收到非正角色号： ${cid}`);
  }
  // 【2026-10-25】对象交代后同一场可能有两个人倒下（AM 的 AFTERTRAIN 双结算）；
  // 原先是单槽，第二个人会覆盖第一个人 ⇒ 改成集合，收尾时逐个冲账。
  pending_removals.add(cid);
  // FLAG:200–299 的除名标记（普通勇者）；后代与范围外模板不落标记
  era_flag.mark_hero_removed(template_no_of(cid));
  // 死亡指针当场清（死亡的结果状态，进存档）
  era_flag.target = -1;
  era.set('flag:1', -1); // FLAG:1 前回调教目标
  era_flag.assi = -1;
  party_char_del(cid);
  // 死亡目标不获珠：清零令引擎 endTrain 的调教列加算成为无操作。
  // 键名三级回退；取不到就跳过（不影响除名时机这条核心修复）
  const keys = era.get('paramkeys') || era.get('palamkeys') || [];
  for (const key of keys) {
    era.set(`gotjuel:${cid}:${key}`, 0);
  }
}

/**
 * 冲账死亡登记（引擎收尾后调用，一次性消费）：除名 + 称呼重建。
 *
 * `name_reset` 必须在除名之后——它按现存角色重建称呼字串，被删角色的行随重建消失。
 * 无登记时是空操作。
 *
 * @returns {Promise<void>}
 */
async function settle_train_death() {
  if (pending_removals.size === 0) {
    return;
  }
  const doomed = [...pending_removals];
  pending_removals.clear();
  for (const cid of doomed) {
    era.removeCharacter(cid);
  }
  await name_reset();
}

/**
 * STATE.AFTERTRAIN 处理器（纯编排）。
 *
 * @returns {Promise<string>} 下一游戏状态（EVENTEND 链的暂存转场目标）
 */
async function run_aftertrain() {
  // 进结算先把调教页的表情框撤掉（#P1）。overlay 那一层不归 setBack 管，
  // 不主动清就会一直浮在结算画面上——实测「进结算还浮着」就是这个。
  detach_overlay();
  // 【v0.6.3】标记本半日确实执行了正式调教（供 turnend-settle 的恶堕阶职调教宝珠加成判定，杜绝休息/侵略挂机刷珠；独立槽 9465 避开恶堕路线 9321）
  era.set('cflag:0:9465', 1);
  // 【#802】调教结束事件（EVENTEND，含 AFTER_AFTERTRAIN 口上）走 narrative：
  //   引号行=口上橙、其余=地文蓝；结算数字仍按白/青绿
  const pending = await with_style('narrative', () => emit('EVENTEND'));
  // 【决策⑥】AM `TRAIN/AFTERTRA.ERB:474-504`：必须在 endTrain 之前（要读调教域）
  await well_used_talents();
  era.endTrain();
  // #782：除名只能排在引擎收尾之后
  await settle_train_death();
  return pending;
}

module.exports = {
  defer_train_death,
  settle_train_death,
  run_aftertrain,
};
