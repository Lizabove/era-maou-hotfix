/**
 * @file 指令编号的两套空间之间的映射层：玩家可见的紧凑序号 L_IDX ↔
 * 指令表编号 L_I（issue #213，证据 #211 第二段的三条实机实证）。
 *
 * == 为什么必须有这层（#211 的实机事实） ==
 *
 * 玩家看到并输入的指令编号（L_IDX）≠ 指令表编号（L_I）。两套编号
 * 只在最前面一段重合；打屁股 L_I 40 ↔ 旧 L_IDX 39、交谈 56 ↔ 55、
 * 穿脱衣服 110 ↔ 89（train-natural-log:211 玩家按 89 跑出 com110「全部扒光」）。
 *
 * 两个方向：
 *   - 渲染侧 L_I → L_IDX：按钮上印什么数（page-usercom.js）；
 *   - 输入侧 L_IDX → L_I：SELECTCOM 取什么值（train-loop.js 的输入检查
 *     先过本层，再判可用性）。
 *
 * == #805 起：L_IDX 不再等于「声明空间里的升序下标」 ==
 *
 * 原来 `L_IDX = DECLARED_TRAIN_IDS 的升序下标`，导致追加进来的新指令全按
 * **指令编号**排在旧指令后面、类别混杂（开着「打开全部指令」时尤其乱）。
 * #805 把两件事拆开：
 *
 *   - **声明空间** `DECLARED_TRAIN_IDS`（com-family.js）：引擎注册校验用，
 *     保持升序、不随菜单变化；
 *   - **菜单顺序** `TRAIN_MENU_ORDER`（train-menu-order.js）：分类分段、
 *     段内由易到难，**下标即 L_IDX**。
 *
 * 保存/读档不受影响：存档里存的是指令 **id**（PREVCOM / SELECTCOM /
 * CFLAG 槽），不是 L_IDX；L_IDX 只是**这一版 UI 的编号**。
 *
 * == 一致性校验（启动期炸，不静默） ==
 *
 * 菜单顺序必须是声明空间的一个**排列**（同集合、无重复）；否则映射会
 * 出现「某条指令没有号」或「两个号指同一条」。下面在模块加载期全等校验，
 * 不满足直接 `throw` —— 让问题停在启动期，而不是让玩家点到错指令。
 */

const { DECLARED_TRAIN_IDS } = require('#/system/train/com-family');
const { TRAIN_MENU_ORDER } = require('#/system/train/train-menu-order');

/** 菜单顺序（下标 = L_IDX）；`com-index` 的唯一真源 */
const ORDERED_TRAIN_IDS = [...TRAIN_MENU_ORDER];

if (new Set(ORDERED_TRAIN_IDS).size !== ORDERED_TRAIN_IDS.length) {
  throw new Error('TRAIN_MENU_ORDER 含重复编号（L_IDX 映射无法建立）');
}
if (ORDERED_TRAIN_IDS.length !== DECLARED_TRAIN_IDS.length) {
  throw new Error(
    `TRAIN_MENU_ORDER 条数 ${ORDERED_TRAIN_IDS.length} ≠ 声明空间 ${DECLARED_TRAIN_IDS.length}（菜单会缺号）`,
  );
}
for (const id of DECLARED_TRAIN_IDS) {
  if (!ORDERED_TRAIN_IDS.includes(id)) {
    throw new Error(`TRAIN_MENU_ORDER 缺少指令 ${id}（菜单会点不到它）`);
  }
}
for (const id of ORDERED_TRAIN_IDS) {
  if (!DECLARED_TRAIN_IDS.includes(id)) {
    throw new Error(`TRAIN_MENU_ORDER 多出未声明指令 ${id}（引擎不接受）`);
  }
}

/**
 * 渲染侧：指令表编号（L_I）→ 玩家可见序号（L_IDX）。
 * @param {number} id 指令表指令编号（不在可直选空间的高级 COM 无位次）
 * @returns {number|undefined} L_IDX；id 不在可直选空间内 → undefined
 */
function com_index(id) {
  const idx = ORDERED_TRAIN_IDS.indexOf(id);
  return idx === -1 ? undefined : idx;
}

/**
 * 输入侧：玩家输入的序号（L_IDX）→ 指令表编号（L_I）。
 * train-loop 的输入检查先过本层：undefined = 不是指令编号（含 999 出口、
 * 子菜单号、任意键盘数字），交给 usercom 界面分发。
 *
 * @param {number} idx 玩家输入（L_IDX）
 * @returns {number|undefined} L_I；越界 → undefined
 */
function com_id(idx) {
  if (!Number.isInteger(idx) || idx < 0 || idx >= ORDERED_TRAIN_IDS.length) {
    return undefined;
  }
  return ORDERED_TRAIN_IDS[idx];
}

/** @returns {number[]} 菜单顺序（副本；渲染层遍历用） */
function com_menu_order() {
  return ORDERED_TRAIN_IDS.slice();
}

module.exports = { com_id, com_index, com_menu_order };
