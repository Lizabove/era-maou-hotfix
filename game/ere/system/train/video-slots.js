/**
 * @file 录像帧槽（COM53 水晶球）的**唯一号位定义**。
 *
 * == 为什么单独成文件 ==
 *
 * 录像帧槽有三个消费者 —— `system/train/com-special.js`（写 + 清）、
 * `system/stronghold/sell-video.js`（卖出时读）、以及注释里多处引用。
 * 号位一旦分散在三个文件里写死，改一处必漏两处。**这里是唯一真源。**
 *
 * == 2026-10-18 迁号（操作者拍板，列目第 8 件选 B）==
 *
 * 原落点是 `cflag:<cid>:460-489`（30 格）。问题：**460-471 同时被六份加厚层的
 * `APPEND` 槽占用**（`kojo-k4-thicken.js:3105` 起的 `APPEND_SLOT` / `LAST_APPEND_SLOT`：
 * K4 460/461 · K12 462/463 · K13 464/465 · K14 466/467 · K15 468/469 · K903 470/471）
 * ⇒ 同一角色「拍过录像」+「用过 APPEND 加厚台词」就互相覆盖，**运行时不报错**。
 *
 * 处置：**录像槽整体迁出**（操作者明确「我不在乎已经录的录像，到时候肯定是修完开新档玩」），
 * 460-489 全段交还给「加厚层 + 通用」；新落点是三段空号，合计 32 格、取前 30：
 *
 * | 段 | 格数 | 来源 |
 * |---|---|---|
 * | `231-250` | 20 | 原注释宣称「归 K9/K10/K12/K14 的 Lv3 补层」，实测**零使用** ⇒ 收回 |
 * | `259-260` | 2 | 原 `221-260「参数变动·口上域门面自留」`区间内、实测零使用 ⇒ 收窄区间后空出 |
 * | `191-200` | 10 | 本来就是空号段 |
 *
 * ⚠ **号位纪律**（AGENTS.md 铁律 13）：新号一律发到空号；发号必须连用途一起记；
 * 号段怎么分配先问操作者。本文件的三段是操作者 2026-10-18 批过的。
 *
 * == 录像的其余元数据未动 ==
 *
 * `cflag:<cid>:490/491/492/493/495/496/498`（时间/价值/浏览数/粉丝信数/属性）与
 * `tequip:<cid>:53`（录像摄影）、`tflag:32`（录像内容位图）**保持原位**，不在本次迁移范围。
 */

/** 帧槽号段（有序，按此顺序编号）。 */
const VIDEO_SLOTS = [
  [231, 250],
  [259, 260],
  [191, 200],
];

/** 录像帧上限 = 原语义 460..489 的 30 格（保持不变，不因扩到 32 格而放宽） */
const VIDEO_SLOT_COUNT = 30;

/** 展开成 30 个号的平表，下标 0 对应第 1 帧。 */
const VIDEO_SLOT_LIST = (() => {
  const out = [];
  for (const [lo, hi] of VIDEO_SLOTS) {
    for (let n = lo; n <= hi; n += 1) out.push(n);
  }
  return out.slice(0, VIDEO_SLOT_COUNT);
})();

/**
 * 第 `frame` 帧（**1 起**）的 CFLAG 下标。
 * @param {number} frame 1..30
 * @returns {number}
 * @throws {RangeError} 越界（与原 `set_video_record` 的语义一致：越界即抛，不静默丢）
 */
function video_slot(frame) {
  if (!Number.isInteger(frame) || frame < 1 || frame > VIDEO_SLOT_COUNT) {
    throw new RangeError(`录像帧槽越界：frame=${frame}（合法 1..${VIDEO_SLOT_COUNT}）`);
  }
  return VIDEO_SLOT_LIST[frame - 1];
}

module.exports = {
  VIDEO_SLOTS,
  VIDEO_SLOT_COUNT,
  VIDEO_SLOT_LIST,
  video_slot,
};
