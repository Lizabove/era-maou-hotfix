/* eslint-disable no-irregular-whitespace */
/**
 * @file 菲娅（K904 / EX 角色层 · 変）**加厚层** —— 场面上 / 训练指令口上。
 *
 * ⚠ **本文件整层复用 K19 的表与驱动**（`kojo-k19-thicken.js`）。K904 与 K19 是
 * 同一个角色的两个版本（`ex_talent_names` 的 104 与 19 都指向菲娅；两文件正文
 * 同源），先例见 `kojo-newplay-k904.js` 的文件头。
 *
 * == 为什么**整层**都能复用（实读结论，不是省事）==
 *
 * `kojo-k19-thicken.js` 的驱动层**没有任何角色标志引用** —— 既没有 K19 的
 * `FLAG:119` / `口上存在_19` / `talent:179`，也没有 K904 的 `EX_FLAG:104` /
 * `era_exflag.set(104,…)` / `ex_talent:104`。全部经 `era_flag.target` 取值：
 *
 *   - 素质：`talent:${target}:76 / :85`、`mark:${target}:2`；
 *   - 槽位：`cflag:${target}:N` —— **逐角色隔离**。
 *
 * | 版本 | `era_flag.target` | 槽位命名空间 |
 * |---|---|---|
 * | K19 | 19 | `cflag:19:N` |
 * | K904 | 104 | `cflag:104:N` |
 *
 * 于是同一个 `kojo_thicken_19(rand)` 在 K904 场景下自动读 104 的素质与槽位，
 * 与 K19 那份互不干扰 —— **无需复制表，也无需改驱动**（`开发交接.md` §11.17）。
 *
 * == 所以本文件是「别名层」==
 *
 * 把 K19 的表 / 槽 / 驱动以 `_904` 名义导出，让宿主（`kojo-k904-fia.js`）的接线
 * 读起来与本布局的其它角色一致（`kojo_newplay_904` / `kojo_dog_904` …），也给
 * 日后「真要分家」留位：若 K904 要写成「変」之后的差异，把 K19 的表复制进本
 * 文件再改即可，接入方式不变（同 `kojo-newplay-k904.js` 的注）。
 *
 * == 与 K19 的**单独接线 / 单独验证** ==
 *
 * 复用表不等于共用接线：宿主 `kojo-k904-fia.js` 的 30 个调用点仍要**逐条接**
 * （见 §11.17 的实测清单），并由 `kojo-k904-thicken-probe.cjs` **单独验证**。
 */

'use strict';

const k19 = require('#/kojo/kojo-k19-thicken');

module.exports = {
  // —— 表与槽 / 码（与 K19 同一份；供探针与审计）——
  MISC: k19.MISC,
  OSIOKI: k19.OSIOKI,
  GOHOUBI: k19.GOHOUBI,
  VARIANTS: k19.VARIANTS,
  PLAY: k19.PLAY,
  APPEND: k19.APPEND,
  DOG: k19.DOG,
  SLOT: k19.SLOT,
  PLAY_LAST_SLOT: k19.PLAY_LAST_SLOT,
  APPEND_SLOT: k19.APPEND_SLOT,
  LAST_APPEND_SLOT: k19.LAST_APPEND_SLOT,
  DOG_SLOT: k19.DOG_SLOT,
  DOG_LAST_SLOT: k19.DOG_LAST_SLOT,
  MISC_CODE: k19.MISC_CODE,
  VARIANTS_CODE: k19.VARIANTS_CODE,
  // —— 驱动（别名：同一具真身，见文件头）——
  fill: k19.fill,
  ctx: k19.ctx,
  kojo_misc_904: k19.kojo_misc_19,
  kojo_osioki_904: k19.kojo_osioki_19,
  kojo_gohoubi_904: k19.kojo_gohoubi_19,
  kojo_variants_904: k19.kojo_variants_19,
  kojo_thicken_904: k19.kojo_thicken_19,
  kojo_dog_904: k19.kojo_dog_19,
  // 收尾添笔（`APPEND`）—— 与 K19 同一具真身
  kojo_append_904: k19.kojo_append_19,
  kojo_append_after_904: k19.kojo_append_after_19,
  emit_fia_urine_palamcng_line: k19.emit_fia_urine_palamcng_line,
};
