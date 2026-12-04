/**
 * @file 失神状态（原 TFLAG:899 语义）按角色隔离的存取层。
 *
 * 背景一（串号）：EraElectron 的 `tflag` 是**扁平表**（与 `flag` 同级，见引擎
 * `data.tflag[u] = v` 的 2 段路径实现），不像 Emuera 那样天然按调教对象分槽。
 * 移植初期把 TFLAG:899 直接写成 `era.set('tflag:899', v)`，于是同一场调教里
 * 换对象会串状态：助手把 A 训到失神后切回 B，B 也显示失神（2026-11-06 真机报告）。
 *
 * 背景二（真机崩溃，2026-11-06 22:01）：第一版修法落 `tcvar:<cid>:899` ——
 * `tcvar` 虽然按角色分槽，但它的子表**只在 `addCharacterForTrain` 里创建**，
 * 而调教页的装备行（`page/components/chara-equip-status.js` 的 `show_equip_1`）
 * 在 target 已选中、还没走完建表时就会被绘制。此时引擎的 2 段路径解析
 * `data.tcvar[cid]` 拿到 `undefined`，再取 `[899]` 直接抛
 * `TypeError: Cannot read properties of undefined (reading '899')`
 * （真机栈：`passout-state.js:31` ← `chara-equip-status.js:123` ←
 * `page-train.js:499`），整个调教页崩掉。
 *
 * 最终口径：落 **`cflag:<cid>:899`**。
 *   - `cflag` 按角色分数组，**角色一加入就存在**，不依赖是否在调教中；
 *   - 899 号在本作 cflag 号段里没有别的属主（写入点仅本模块，静态闸
 *     `_dev/probe-passout-isolation.cjs` 钉着）；
 *   - 语义与 AM 的 TFLAG:899 一致（每调教对象一个槽），且跨存档持久。
 *
 * 双保险：读写全部包 `try/catch`，把 `undefined` 子表当 0 处理 —— 即便将来
 * 有未加入的 cid（如 0 号魔王或后代）走到这里，也只是读到 0，不再炸页面。
 *
 * 兼容：`game.train.失神` 门面仍是一维读写，默认落到 `era_flag.target`；
 * 需要显式对象时传 `cid`。
 */

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { log_caught_error } = require('#/utils/safe-catch');

/** 失神槽号（沿用原 TFLAG:899 的编号，便于对照 AM） */
const PASSED_OUT = 899;

function cid_of(cid) {
  const v = cid === undefined ? era_flag.target : cid;
  return Number(v) || 0;
}

/**
 * 读失神状态：0 = 清醒，>= 1 = 失神中的指令执行回数。
 *
 * @param {number} [cid] 角色号（缺省 = 当前调教对象）
 * @returns {number}
 */
function get(cid) {
  try {
    return era.get(`cflag:${cid_of(cid)}:${PASSED_OUT}`) || 0;
  } catch (_) {
    return 0; // 未建 cflag 子表（未加入/非法 cid）：当作清醒
  }
}

/**
 * 写失神状态。
 *
 * @param {number} v 回数（0 = 清醒）
 * @param {number} [cid] 角色号（缺省 = 当前调教对象）
 * @returns {number} 写入值
 */
function set(v, cid) {
  try {
    era.set(`cflag:${cid_of(cid)}:${PASSED_OUT}`, v);
  } catch (_) {
    // 未建子表时静默跳过：失神是调教期状态，写不进去等价于「未失神」
    log_caught_error('system/train/passout-state:set', _);
  }
  return v;
}

/**
 * 累加失神回数。
 *
 * @param {number} v 增量
 * @param {number} [cid] 角色号（缺省 = 当前调教对象）
 */
function add(v, cid) {
  try {
    era.add(`cflag:${cid_of(cid)}:${PASSED_OUT}`, v);
  } catch (_) {
    // 同上
    log_caught_error('system/train/passout-state:add', _);
  }
}

/**
 * 是否失神中。
 *
 * @param {number} [cid] 角色号（缺省 = 当前调教对象）
 * @returns {boolean}
 */
function is_passed_out(cid) {
  return get(cid) >= 1;
}

module.exports = { PASSED_OUT, get, set, add, is_passed_out };
