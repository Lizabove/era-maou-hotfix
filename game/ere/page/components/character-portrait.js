/**
 * @file 角色立绘与表情（profile 页全身立绘 + 调教页表情框）。
 *
 * == 三层资源，两种用法 ==
 *
 * | 用途 | 走哪个图层 | 用哪类资源 | 画布 |
 * |---|---|---|---|
 * | **profile 页（角色信息页）** | body 走 setBack，表情走 setOverlay | `_BODY` + `_FACE_<FACE>` | 1024×1536（2:3） |
 * | **调教页** | 只走 setOverlay | `_AVATAR_<FACE>`（**只有右上角 200×200 表情框**） | **1920×1080（16:9）** |
 *
 * ⚠ 调教页只放一个表情框，**没有全身立绘**（2026-10-19 操作者拍板：
 * 「把现在接入调教页的全身像删了……把头像往下移动一点，再往右移动一点，
 * 不要盖住标题跟其他的 GUI」）。全身立绘只存在于 profile 页。
 *
 * 为什么调教页画布必须是 16:9（逐版试出来的）：
 *   `fit:'contain'` 是相对**整个窗口**的 object-fit —— 2:3 的图画进来永远被撑成
 *   720×1080（高度撑满），**没法让它变小**。想在小尺寸下精确落位，画布必须与
 *   窗口同比例（16:9），这样 contain 后是 1:1 铺满，内容落在原像素位置。
 *
 * 调教页的占用区（真机截图实测，逻辑 1920×1080；y 0..52 是窗口标题栏、画布外）：
 *   标题文字         x  29..256    y 120..180
 *   体力/气力条+数值  x  28..1383   y 180..260（缩到 13 格后条右界 ≈1070、数值 ≈1180）
 *   心理状态条+数值   x 950..1560   y 280..510
 *   指令按钮到 x1402 · 底部按钮到 x1473 · 输入框 y 992..1031
 *   ⇒ **表情框 200×200 落 (1620, 150)**，在三个占用区之外，不压任何 UI。
 *     （候选 (1450,100) 与 (1520,250) 都会压到心理状态数值列 x≤1560，已否决）
 *
 * == 图层选择（两条都不能省） ==
 *   1. `setBack` 是**单槽**，已被场景底图占用（`scene-background.js:45`）
 *      ⇒ profile 立绘接管它，退出时必须 `restore_scene()` 还回去，否则气氛底图永久丢失。
 *   2. `setOverlay` 是**独立的第二层** ⇒ 表情 / 调教页表情框走它，不和场景底图抢槽。
 *      ⚠ 注意：`setBack` 与 `setOverlay` **都会置 `allowWait = true`**
 *      （从 `resources/app.asar` 抽 `background.js` 实证：两者都有 `this.allowWait=!0`）。
 *      所以「走 overlay 就不会有等待点」这个说法是**错的**；
 *      表情该走 overlay 的理由只有一条：它不抢 setBack 那个槽。
 *      换表情的调用频率因此要自己控制（每回合一次，不要挂到每句台词上）。
 *
 * == 表情七档（日系命名） ==
 *   normal / akagao / aegao / ikigao / torokeru / kyo / nakigao
 *   与 `_audit/archive/portrait-pipeline/placeholders/` 的占位图同名，
 *   也与 `composite-face.py` 的 `EXPRESSION_RECIPES` 同名。
 *
 * == 几何（改素材时必须同步，探针守着） ==
 *   两套画布，不要混：
 *     body / face   1024×1536 透明 PNG（同画布）
 *       body   整张人
 *       face   只有脸区 `(320, 0) - (700, 320)` 有像素 —— 与 body 同 fit/position 即自动对齐
 *     avatar        1920×1080 透明 PNG（= 窗口比例，contain 后 1:1）
 *       **只有表情框 200×200 落 `(1620, 150)` 有像素**，其余全透明
 *       position 写 `center`（铺满时 position 不起作用，靠画布里的像素位置定位）
 *   推导见 `docs/08-立绘-接口审核与美术需求.md` §6.4 / §8.3 / §9.7。
 *
 * == 降级（硬要求，主线不接受「没图就崩」） ==
 *   没有 body      ⇒ 整个立绘不显示（返回 false），游戏退回纯文本
 *   有 body 没差分 ⇒ 只显示 body，表情层清空
 *   没 avatar      ⇒ 调教页不显示表情框，其余照常
 */

const era = require('#/era-electron');
const { game } = require('#/facade/game');
const { pick_tier } = require('#/kojo/kojo-text');
const { restore_scene } = require('#/page/components/scene-background');

/** 支持的差分（七档）。缺图自动退到 normal，再缺就清掉表情层。 */
const FACES = Object.freeze([
  'normal',
  'akagao',
  'aegao',
  'ikigao',
  'torokeru',
  'kyo',
  'nakigao',
]);

/** 当前显示状态。 */
let shown_cid; // 当前显示的角色
let shown_face; // 当前已落地的表情
let override_face; // 本回合的显式覆盖
let avatar_mode = false; // true = 调教页立绘模式（只占 overlay，不占 setBack）

const body_name = (cid) => `PORTRAIT_${cid}_BODY`;
const face_name = (cid, face) => `PORTRAIT_${cid}_FACE_${face.toUpperCase()}`;
const avatar_name = (cid, face) => `PORTRAIT_${cid}_AVATAR_${face.toUpperCase()}`;

/**
 * 是否处于失神中（TFLAG:899）。
 *
 * ⚠ **两个坑叠在一起，所以这里既 try/catch、又要求调用方传 in_train**：
 *
 * 1. `TFlag.yml` 是**故意留空的空表**（文件头注释：为了让引擎不走启动循环）。
 *    引擎有个怪癖——**表没被 `era.set` 建起来之前，`era.get` 会打
 *    `key error in getter/setter` 的 error 日志**（不是抛异常，所以 try/catch
 *    挡不住日志）。真机实测（`drive.cjs selftest`）：profile 页调 `derive_face`
 *    时炸在这里，整条回归 `FAIL 11/11`。
 * 2. 失神状态（原 TFLAG:899 语义）自 2026-11-06 起改落 `tcvar:<cid>:899`
 *    （见 `system/train/passout-state.js`：本引擎的 `tflag` 是扁平表，直写会
 *    跨角色串号），由 facade `game.train.失神` 统一读写；`tcvar` 由
 *    `beginTrain/addCharacterForTrain` 按角色建表，同样只在调教期存在。
 *
 * 所以：**只有调教页才读失神**（那里 `passout.js` 会写 899，表已建）；
 * profile 页根本用不上这个状态（她没在调教中），直接返回 false。
 *
 * @param {boolean} in_train 是否处于调教页
 * @returns {boolean}
 */
function is_fainted(in_train) {
  if (!in_train) {
    return false;
  }
  try {
    return !!game.train.失神;
  } catch {
    return false;
  }
}

/**
 * 由角色状态推导默认表情（纯函数，便于探针单测）。
 *
 * 判据与口上的六档同源（`kojo/kojo-text.js` 的 `pick_tier`），只是把
 * 「六档 tier」映射成「七档表情」。映射表见 docs/08 §5.3。
 *
 * 变量序号出处：`event/event-execution.js:37` 的注释
 *   `TALENT:9/76/85 = 崩坏/淫乱/爱慕`。
 *
 * @param {number} cid 角色 ID
 * @returns {string} 表情名（FACES 之一）
 */
function derive_face(cid, in_train = false) {
  // 崩坏（TALENT:9）—— 先判，崩坏优先于一切
  if (era.get(`talent:${cid}:9`) === 1) {
    return 'kyo';
  }
  // 失神中（TFLAG:899，由 facade/game 的 getter 读；调教外会抛错，已包住）
  if (is_fainted(in_train)) {
    return 'ikigao';
  }
  const tier = pick_tier(
    era.get(`talent:${cid}:76`) === 1, // 淫乱
    era.get(`talent:${cid}:85`) === 1, // 爱慕
    era.get(`mark:${cid}:2`) || 0, // 屈服刻印 0-3
  );
  if (tier === 7) return 'torokeru'; // 彻底堕落
  if (tier === 6) return 'aegao'; // 主动求
  if (tier === 5) return 'akagao'; // 动情
  if (tier === 4) return 'akagao'; // 服了（嘴上还硬，脸先红）
  if (tier === 2) return 'kyo'; // 抗拒（嫌恶/不情愿）
  return 'normal'; // tier 3 身子先认
}

/**
 * 换表情 / 调教页立绘。**只动 overlay 层**，不碰 setBack。
 *
 * @param {number} cid 角色 ID
 * @param {string} [face] 不传则用 derive_face 的结果
 * @param {boolean} [sticky] true = 之后仍保持（默认只覆盖本回合）
 * @returns {boolean} 是否真的画上了一张图（false = 退到无图，但不算错）
 */
function set_face(cid, face, sticky = false, force = false) {
  if (shown_cid !== cid) {
    return false;
  }
  const want = face || override_face || derive_face(cid, avatar_mode);
  if (sticky) {
    override_face = want;
  }
  // ⚠ 这里原来的 `if (shown_face === want) return true;` 是「只在初始摆一次」的根因：
  //   表情没变就不重发 setOverlay，于是后续重绘不再定位，位置一旦被引擎重绘冲掉就回不来。
  //   调教页每回合都要重绘，所以必须 force（见 set_character_avatar）。
  if (!force && shown_face === want) {
    return true;
  }
  // 候选顺序：想要的那档 → normal；两档都缺就清层（只留 body）
  for (const f of [want, 'normal']) {
    const name = avatar_mode ? avatar_name(cid, f) : face_name(cid, f);
    if (era.checkImage(name)) {
      era.setOverlay(name, {
        fit: 'contain',
        opacity: 1,
        position: avatar_mode ? 'center' : 'bottomright',
      });
      shown_face = want;
      return true;
    }
  }
  era.setOverlay();
  shown_face = want;
  return false;
}

/**
 * profile 页：显示某角色的立绘（body 层）。
 *
 * 与场景底图**抢同一个 setBack 槽** ⇒ 调用方退出时**必须** `clear_character_portrait()`。
 * 同角色重复调用只补表情，不重复接管背景。
 *
 * @param {number} cid 角色 ID
 * @returns {boolean} 是否成功显示
 */
function set_character_portrait(cid) {
  const name = body_name(cid);
  if (!era.checkImage(name)) {
    clear_character_portrait();
    return false;
  }
  avatar_mode = false;
  const same = shown_cid === cid && !avatar_mode;
  if (same) {
    // 同一个人：不重发 setBack（否则会在换页时闪一下），只补表情
    set_face(cid);
    return true;
  }
  era.setBack(name, {
    fit: 'contain',
    opacity: 0.92,
    position: 'bottomright',
  });
  shown_cid = cid;
  shown_face = undefined;
  set_face(cid);
  return true;
}

/**
 * 调教页：摆放表情框（只占 overlay，**不碰 setBack**）。
 *
 * 调教页每回合换屏都会 `set_scene(SCENE.TRAINING)`（`page-train.js:267`），
 * 那会把 setBack 抢回去 —— 所以调教页的立绘**不能**用 setBack。
 * 表情框走 overlay（画布 1920×1080），**每回合强制重发**以保证重绘后位置正确；
 *
 * @param {number} cid 角色 ID
 * @param {string} [face] 不传则用 derive_face 的结果
 * @returns {boolean} 是否显示了立绘
 */
function set_character_avatar(cid, face) {
  avatar_mode = true;
  if (shown_cid !== cid) {
    // 换人：上一张 overlay 先清掉，避免残留
    era.setOverlay();
    shown_cid = cid;
    shown_face = undefined;
  }
  if (face) {
    override_face = face;
  }
  // force=true：调教页每回合都重绘，必须每次都把 overlay 重新定位一次，
  // 否则「干几个指令就飘」——表情没变时不会重发，位置就停在旧的那次上。
  return set_face(cid, face, false, true);
}

/** 每回合开始清掉上一回合的显式覆盖（由调教循环在回合开头调用）。 */
function begin_turn_face() {
  override_face = undefined;
}

/** 清表情层（不动 body）。 */
function clear_face() {
  era.setOverlay();
  shown_face = undefined;
}

/**
 * 清立绘：先清 overlay，再把 setBack 还给场景底图。幂等。
 *
 * 顺序不能反：先还背景再清 overlay 的话，中间会有一瞬 overlay 还在、
 * 背景已经换掉的画面（虽然同一 tick 内看不出，但保持顺序更稳）。
 */
function clear_character_portrait() {
  if (shown_cid === undefined && !avatar_mode) {
    return;
  }
  era.setOverlay();
  if (!avatar_mode) {
    restore_scene();
  }
  shown_cid = undefined;
  shown_face = undefined;
  override_face = undefined;
  avatar_mode = false;
}

/**
 * 只清 overlay 层（调教页立绘/表情），**不动 setBack、不碰场景状态**。
 *
 * 给 `set_scene` 当钩子用：调教结束 `era.endTrain()` 之后直接回主菜单，
 * 中间没有我们的代码可以插入，而 overlay 那层不会自己消失（它不归
 * setBack 管）。主菜单每轮都会 `set_scene(SCENE.MAIN)`，在那里顺手清掉
 * 最省事，也不会误伤「立绘正在显示时换场景」的正常路径（那条路径
 * 本来就该让位给新场景）。
 */
function detach_overlay() {
  if (shown_cid === undefined && !avatar_mode) {
    return;
  }
  era.setOverlay();
  shown_cid = undefined;
  shown_face = undefined;
  override_face = undefined;
  avatar_mode = false;
}

module.exports = {
  FACES,
  begin_turn_face,
  clear_character_portrait,
  clear_face,
  derive_face,
  detach_overlay,
  set_character_avatar,
  set_character_portrait,
  set_face,
};
