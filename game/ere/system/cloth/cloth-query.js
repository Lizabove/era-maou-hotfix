/**
 * @file 服装的**统一查询与就地脱衣**（服装系统三期改造 · Phase 1）。
 *
 * 拍板与边界见 `_port/decisions.json`「服装系统改造-2026-10-21」：
 *   - 逻辑权威仍是 `cflag:40/41/42`，本文件不新增字段；
 *   - 露出**只接经验**（`exp:110` 露出经验 / `exp:111` Ｖ露出经验），
 *     **不接** SOURCE 源值系数（那是 Phase 3 的事，且要另拍板）；
 *   - 已就地脱掉的衣物由调教结束的 `re_clothed` 自动穿回
 *     （`event-end.js:93`），因此**不需要**在这里记「暂时脱掉」。
 *
 * == 为什么要这一层（论据在代码里）==
 *
 * 改造前同一条「衣服挡着」被复制成五份、口径还不完全一致：
 *   `com-sex.js:2210 clothing_guard` / `com-advanced.js:60` /
 *   `com-caress.js:3629 cloth_blocked` / `com-service.js` 的 `costume_blocked` /
 *   `com-sex.js` 的 `zuko_guard/diaper_guard/belt_guard`。
 * 其中**最要紧的一处偏差**：本作把 `裙`（位 8）一起算进 `bits & 17`，
 * 而 AM 的 `CHECK_CLO("Ｖ露出可")` 对裙完全不做检查（裙能掀）。
 * 于是「穿着裙子、没穿内裤」在本作被拒、在 AM 可做 —— 这条本次对齐。
 *
 * == 能到达（can_reach）与就地脱衣（expose）的分工 ==
 *
 *   can_reach：**纯判定**。可用性检查（able）只许调它，绝不许改状态
 *              （`gateprobe --gates` 会把 160 条门全求值一遍，able 里写状态＝灾难）。
 *   expose   ：**只许在指令主体里调**。它清「内裤」位并按需打印一句，
 *              返回是否真的改变了状态（用来决定给不给露出经验）。
 */

'use strict';

const era = require('#/era-electron');
const { derive, read_state, type_kind } = require('#/system/cloth/cloth-tags');
const { add_state, has_state } = require('#/system/cloth/cloth-condition');
const { clothtype_main2_text } = require('#/page/page-clothtype');
const { chara_callname } = require('#/utils/callname-utils');

/** 露出经验的两个号（本作空号，AM `TRAIN/SETFLAG_EXP.ERB` 的对应物） */
const EXP_EXPOSURE = 110; // 露出经验
const EXP_EXPOSURE_V = 111; // Ｖ露出经验

/**
 * check_clo：AM `CHECK_CLO(键)` 的等价物。
 *
 * 键见 `cloth-tags.js` 的 `derive`。**不存在的键返回 false**
 * （不是抛错——口上脚本会按角色写很多可选键，硬抛会让一条口上带崩整屏）。
 *
 * @param {number} cid 角色 ID
 * @param {string} key 标签键
 * @returns {boolean}
 */
function check_clo(cid, key) {
  const tags = derive(cid);
  return tags[key] === true;
}

/**
 * 私处/后穴能不能碰 —— 与 AM `CHECK_CLO("Ｖ露出可"/"Ａ露出可")` 同口径。
 *
 * 裁决表（自上而下，命中即返回）：
 *   1. 着衣系统关 → 可（本作关掉 `flag:37` 等于全裸，见 `clothtype_text`）；
 *   2. 玩偶装（42=11 且位 64）→ 不可：包着全身；
 *   3. 尿布（42=69 且位 64）→ 不可：Phase 2 的槽层做「拨到一边」之前不放行；
 *   4. 贞操带（42=79 且位 64）→ **Ｖ不可 / Ａ可**（贞操带只锁前面，AM 同）；
 *   5. 连体衣装（41 ≥ 201 且上装在身）→ 不可：本作没有拉链/开洞；
 *   6. 裤型下装（101-200 且位 16）→ 不可：裤不能掀；
 *   7. 其余 → 可（裙可掀、内裤可褪、特别服装不挡）。
 *
 * @param {number} cid 角色 ID
 * @param {'V'|'A'} kind 前 / 后
 * @returns {{ok: boolean, reason: string|null}}
 */
function can_reach(cid, kind) {
  const { bits, type, flag37 } = read_state(cid);
  const tags = derive(cid);
  if (!flag37) {
    return { ok: true, reason: null };
  }
  if (tags.着ぐるみ) {
    return { ok: false, reason: '穿着玩偶装，先脱掉' };
  }
  if (tags.尿布) {
    return { ok: false, reason: '还兜着尿布，先换掉' };
  }
  if (tags.贞操带 && kind === 'V') {
    return { ok: false, reason: '锁着贞操带，打不开' };
  }
  if (tags.连体) {
    return { ok: false, reason: '衣服全身包着，先脱掉' };
  }
  if (type_kind(type) === 'pants' && (bits & 16) !== 0) {
    return { ok: false, reason: '裤子挡着，先脱掉' };
  }
  return { ok: true, reason: null };
}

/**
 * 就地脱衣：把挡住的那一层处理掉，并打印一句。
 *
 * 当前能处理的两层：
 *   - 裙（位 8）：**只掀、不改位**（AM 的裙也是这么处理的，掀起来不算脱）；
 *   - 内裤（位 1）：清位（调教结束后 `re_clothed` 会按顺从+露出<3 穿回）。
 *
 * 返回 `changed` 用于给露出经验：只有**真的把内裤褪下来**才算一次「露出达成」，
 * 光掀裙不重复给（否则每回合刷一次经验）。
 *
 * @param {number} cid 角色 ID
 * @param {'V'|'A'} kind 前 / 后
 * @returns {{changed: boolean, lines: string[]}}
 */
function expose(cid, kind) {
  const { bits, flag37 } = read_state(cid);
  const lines = [];
  if (!flag37) {
    return { changed: false, lines };
  }
  const name = chara_callname(cid);
  const cloth = clothtype_main2_text(cid);
  if ((bits & 8) !== 0) {
    // 【Phase 3b】裙掀起来是个**状态**，不是一次性描写：第二次碰就不再
    //   「被掀了起来」，而是「还翻着」——这正是槽里存 `掀起` 的意义。
    const flipped = has_state(cid, 'lower', '掀起');
    if (flipped) {
      lines.push(
        kind === 'A'
          ? `${name}的${cloth}后摆还翻着。`
          : `${name}的${cloth}下摆还翻着。`,
      );
    } else {
      lines.push(
        kind === 'A'
          ? `${name}的${cloth}后摆被掀了起来。`
          : `${name}的${cloth}下摆被掀了起来。`,
      );
      add_state(cid, 'lower', '掀起');
    }
  }
  let changed = false;
  if ((bits & 1) !== 0) {
    era.set(`cflag:${cid}:40`, bits - 1);
    lines.push(`${name}的内裤被褪到了膝弯。`);
    // 状态落槽（Phase 3a）：内裤还挂在腿上，显示成「内裤·褪下」。
    // 结算后 `re_clothed` 穿回时由 `wearing_cloth_all` 的 clear_all 清掉。
    add_state(cid, 'panty', '褪下');
    changed = true;
  }
  for (const line of lines) {
    era.print(line);
  }
  if (changed) {
    grant_exposure_exp(cid);
  }
  return { changed, lines };
}

/**
 * 露出经验：AM `SETFLAG_EXP.ERB` 的「露出経験 +1 / 非男性再 +1 Ｖ露出経験」。
 *
 * 只在**就地脱衣真的发生**时给一次（见 expose 的返回）。数值口径最小化：
 * 只加经验，不碰任何 SOURCE/PALAM。
 *
 * @param {number} cid 角色 ID
 */
function grant_exposure_exp(cid) {
  era.add(`exp:${cid}:${EXP_EXPOSURE}`, 1);
  if (!era.get(`talent:${cid}:122`)) {
    era.add(`exp:${cid}:${EXP_EXPOSURE_V}`, 1);
  }
}

module.exports = {
  EXP_EXPOSURE,
  EXP_EXPOSURE_V,
  can_reach,
  check_clo,
  expose,
  grant_exposure_exp,
};
