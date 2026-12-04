/**
 * @file 服装标签层的**派生视图**：把 `cflag:40/41/42` 翻译成 AM 式的标签集
 * （服装系统三期改造 · Phase 1；拍板见 `_port/decisions.json`
 * 「服装系统改造-2026-10-21」）。
 *
 * == 只读，不写存档 ==
 *
 * 逻辑权威**仍然是** `cflag:40`（位域）/`41`（上衣类型）/`42`（特别服装类型）。
 * 本文件不新增存档字段、不改任何一位：它只是把同一份状态**换一种问法**，
 * 让下面的四个消费方不必各自复制 `(bits & 17) && flag:37` 这类表达式：
 *
 *   1. `cloth-query.js` 的门（can_reach / 统一 guard）；
 *   2. 指令内的「就地脱衣」（掀裙 / 褪内裤）；
 *   3. 外观行与口上（问「是不是裙」「是不是学生服」）；
 *   4. Phase 2 的 12 槽（`cloth-slots.js`，只用于显示与逐件状态）。
 *
 * == 与 AM 的对应关系（只搬语义，不搬件数）==
 *
 * AM 用一条标签串表达每件衣服（`白色/水手服/半脱的/`），本作用**型号号 + 位**
 * 现算。能算出来的键见 `KEYS`；算不出来的（開洞 / 拉链打開 / 湿的 / 闷热的 /
 * 半脱的）本作没有对应存储，**不伪造**——一律走 Phase 2 的槽层，
 * 不在这张表里假装存在。
 *
 * == 覆盖口径 ==
 *
 * 「裙不挡私处」是本次改造有意对齐 AM 的一条：AM `CHECK_CLO("Ｖ露出可")`
 * 对 `裙` 完全不做检查（裙可以掀），只在 `下身衣装`（裤）/`贴身制服`（连体）
 * 上卡。本作原先把 `裙`（位 8）也算进 `(bits & 17)`，比 AM 严一档
 * ⇒ 本文件把「裙」与「裤」拆开（`裙` / `裤` / `连体`）。
 */

'use strict';

const era = require('#/era-electron');

/** CFLAG:40 的位（与 com-cloth.js / cloth.js 同一套编号） */
const BIT = {
  内裤: 1,
  胸罩: 2,
  上装: 4,
  裙: 8,
  裤: 16,
  特别服装: 64,
};

/**
 * Phase 2 的 12 个槽（`cstr:cid:180-191`）。
 *
 * `catalog: true` 的槽在本期接**商店目录**（名字可从 41/42 派生）；
 * `catalog: false` 的是**预留槽**：槽位已开、串可读写，但本作没有对应的
 * 型号表（袜子/鞋/手套/头饰/项饰），写空串，等有了目录再填。
 */
const SLOTS = [
  { i: 180, key: 'panty', name: '内裤', catalog: false },
  { i: 181, key: 'bra', name: '胸罩', catalog: false },
  { i: 182, key: 'outer', name: '上装', catalog: true },
  { i: 183, key: 'lower', name: '下装', catalog: true },
  { i: 184, key: 'special', name: '特别服装', catalog: true },
  { i: 185, key: 'socks', name: '袜子', catalog: false },
  { i: 186, key: 'shoes', name: '鞋', catalog: false },
  { i: 187, key: 'gloves', name: '手套', catalog: false },
  { i: 188, key: 'glasses', name: '眼镜', catalog: false },
  { i: 189, key: 'head', name: '头饰', catalog: false },
  { i: 190, key: 'neck', name: '项饰', catalog: false },
  { i: 191, key: 'other', name: '其他', catalog: false },
];

/** 槽下标 → 编号（给 cloth-slots 用） */
const SLOT_INDEX = Object.fromEntries(SLOTS.map((s) => [s.key, s.i]));

/** 学生服（高中/初中/水手/贵族学院/学院针织百褶裙）——AM `CHECK_CLO("学生服姿")` 的对应物 */
const TYPE_SCHOOL = new Set([17, 18, 19, 20, 38]);
/** 泳装类（含比基尼铠甲/梦魔比基尼/深蓝紧身泳衣/竞技高叉死库水/学校泳装/连身泳装） */
const TYPE_SWIM = new Set([191, 193, 195, 196, 229, 242, 291, 295]);

/**
 * 11 类主装主题归类（覆盖全部旧主装 + 8 件新主装）。
 * 主题值：armor / school / uniform / swim / holy / maid / dress / sexy / bondage / casual / naked
 */
const MAIN_THEME_GROUPS = {
  naked: [0],
  armor: [2, 3, 4, 5, 6, 7, 8, 9, 105, 108, 111, 116, 236, 251, 252, 253, 292],
  school: [17, 18, 19, 20, 33, 38, 109, 221],
  uniform: [21, 24, 25, 26, 27, 28, 34, 35, 106, 110, 112, 115, 132, 232],
  swim: [191, 193, 195, 196, 229, 242, 291, 295],
  holy: [37, 102, 104, 114, 206, 207, 211, 213, 226, 238, 239],
  maid: [209, 225],
  dress: [23, 30, 32, 36, 201, 202, 204, 208, 214, 217, 222, 227, 234, 235, 240],
  sexy: [-1, 113, 192, 194, 203, 210, 212, 228, 230, 233, 254, 293, 294],
  bondage: [231, 241, 243],
  casual: [1, 22, 29, 31, 101, 103, 120, 122, 131, 205],
};

/** 主装编号 → 主题名 */
const MAIN_THEME_BY_ID = Object.freeze(
  Object.fromEntries(
    Object.entries(MAIN_THEME_GROUPS).flatMap(([theme, ids]) =>
      ids.map((id) => [id, theme]),
    ),
  ),
);

/**
 * 4 类特别配饰归类（覆盖全部 46 旧配饰 + 4 新配饰）。
 * 大类值：restraint / outer / ornament / special
 */
const SPECIAL_CAT_GROUPS = {
  restraint: [71, 72, 73, 74, 75, 76, 79, 80, 98, 99, 102, 104],
  outer: [1, 2, 3, 4, 10, 12, 13],
  ornament: [
    51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 81, 82, 83, 84, 85, 86, 87,
    88, 89, 90, 91, 92, 101, 103, 105,
  ],
  special: [11, 69, 77, 78],
};

/** 特别服装编号 → 配饰大类名 */
const SPECIAL_CAT_BY_ID = Object.freeze(
  Object.fromEntries(
    Object.entries(SPECIAL_CAT_GROUPS).flatMap(([cat, ids]) =>
      ids.map((id) => [id, cat]),
    ),
  ),
);

/**
 * 按主装编号查 11 主题之一（未知编号兜底 casual）。
 * @param {number} type CFLAG:41
 * @returns {'armor'|'school'|'uniform'|'swim'|'holy'|'maid'|'dress'|'sexy'|'bondage'|'casual'|'naked'}
 */
function get_cloth_theme_by_id(type) {
  if (!type) return 'naked';
  return MAIN_THEME_BY_ID[type] ?? 'casual';
}

/**
 * 按特别配饰编号查 4 大类之一（0 或未知返回空串）。
 * @param {number} special CFLAG:42
 * @returns {'restraint'|'outer'|'ornament'|'special'|''}
 */
function get_special_category_by_id(special) {
  if (!special) return '';
  return SPECIAL_CAT_BY_ID[special] ?? 'ornament';
}

/**
 * 读一次状态（四个读数集中在一处，避免调用方各写一遍 `|| 0`）。
 * @param {number} cid 角色 ID
 * @returns {{bits:number,type:number,special:number,flag37:number}}
 */
function read_state(cid) {
  return {
    bits: era.get(`cflag:${cid}:40`) || 0,
    type: era.get(`cflag:${cid}:41`) || 0,
    special: era.get(`cflag:${cid}:42`) || 0,
    flag37: era.get('flag:37') || 0,
  };
}

/**
 * 获取角色当前在身主装的 11 主题归类。
 * 着衣关闭或身上无衣时返回 'naked'；仅余内衣时返回 'sexy'。
 * @param {number} cid 角色 ID
 * @returns {'armor'|'school'|'uniform'|'swim'|'holy'|'maid'|'dress'|'sexy'|'bondage'|'casual'|'naked'}
 */
function get_cloth_theme(cid) {
  const { bits, type, flag37 } = read_state(cid);
  if (!flag37 || bits === 0) return 'naked';
  if ((bits & 28) === 0) {
    return (bits & 3) !== 0 ? 'sexy' : 'naked';
  }
  return get_cloth_theme_by_id(type);
}

/**
 * 获取角色当前佩戴特别配饰的 4 大类归类（未穿戴或无配饰返回空串）。
 * @param {number} cid 角色 ID
 * @returns {'restraint'|'outer'|'ornament'|'special'|''}
 */
function get_special_category(cid) {
  const { bits, special, flag37 } = read_state(cid);
  if (!flag37 || !special || (bits & BIT.特别服装) === 0) return '';
  return get_special_category_by_id(special);
}

/**
 * 型号 → 衣型档（决定「裙/裤/连体」三分类；0 = 无基本服装）。
 *
 * 号段划分沿用 `wearing_cloth_all`（`cloth.js:121-142`）：
 * 1-100 裙型两截 / 101-200 裤型两截 / 201-250 裙型连体 / 251-300 裤型连体。
 *
 * @param {number} type CFLAG:41
 * @returns {'none'|'skirt'|'pants'|'dress_skirt'|'dress_pants'}
 */
function type_kind(type) {
  if (type >= 1 && type <= 100) return 'skirt';
  if (type >= 101 && type <= 200) return 'pants';
  if (type >= 201 && type <= 250) return 'dress_skirt';
  if (type >= 251 && type <= 300) return 'dress_pants';
  return 'none';
}

/**
 * derive：状态 → 标签集（纯函数式，无副作用）。
 *
 * 键全部为布尔；命名照 AM 的中文键，能一一对应的用同名，
 * 本作做不到的键**不出现**（不是 false，是不存在——调用方用 `check_clo`
 * 问不存在的键会得到 false 并在探针里被点名）。
 *
 * @param {number} cid 角色 ID
 * @returns {Record<string, boolean>}
 */
function derive(cid) {
  const { bits, type, special, flag37 } = read_state(cid);
  const kind = type_kind(type);
  const worn = Boolean(bits);
  const 特别 = (bits & BIT.特别服装) !== 0;
  return {
    // —— 总状态 ——
    着衣系统: Boolean(flag37),
    穿着任何衣物: worn,
    裸体: Boolean(flag37) && bits === 0,
    全裸: Boolean(flag37) && bits === 0,
    内衣姿: Boolean(flag37) && (bits & 28) === 0 && (bits & 3) !== 0,
    // —— 逐部位 ——
    内裤: (bits & BIT.内裤) !== 0,
    胸罩: (bits & BIT.胸罩) !== 0,
    上装: (bits & BIT.上装) !== 0,
    裙: kind === 'skirt' && (bits & BIT.裙) !== 0,
    裤: kind === 'pants' && (bits & BIT.裤) !== 0,
    连体裙: kind === 'dress_skirt' && (bits & BIT.上装) !== 0,
    连体裤: kind === 'dress_pants' && (bits & BIT.上装) !== 0,
    // ⚠ 2026-10-22 修：原来写成 `kind === 'dress_skirt' || kind === 'dress_pants'`，
    //   **没查穿着位**。`cflag:41`（衣型）在脱掉后**不会被清零**（魔王原版
    //   `COMF110_服の着脱.ERB` 全程不写 `CFLAG:41 = 0`，只用 `CFLAG:40` 的位判穿着），
    //   于是「脱下连体衣」之后这个标签仍为真 ⇒ `can_reach` 一直回
    //   「衣服全身包着，先脱掉」，本作多族指令（2/7/9/26-29/137/169…）被永久锁死。
    //   与同组的 `连体裙` / `连体裤` 以及 `cloth-query.js:64` 的注释口径
    //   （「41 ≥ 201 **且上装在身**」）对齐：必须真的穿着上装位。
    连体:
      (kind === 'dress_skirt' || kind === 'dress_pants') && (bits & BIT.上装) !== 0,
    // —— 特别服装的三把锁（AM 里是 42 的 11/69/79）——
    特别服装: 特别,
    着ぐるみ: special === 11 && 特别,
    尿布: special === 69 && 特别,
    贞操带: special === 79 && 特别,
    // —— 场景识别（AM 有同名键）——
    学生服: TYPE_SCHOOL.has(type),
    泳装: TYPE_SWIM.has(type),
    和服: type === 202,
    // 眼镜（42 的 83 普通 / 84 太阳镜）——口上按「戴没戴眼镜」分支，原先有人读成 41
    眼镜: special === 83 || special === 84,
  };
}

module.exports = {
  BIT,
  MAIN_THEME_BY_ID,
  SLOTS,
  SLOT_INDEX,
  SPECIAL_CAT_BY_ID,
  TYPE_SCHOOL,
  TYPE_SWIM,
  derive,
  get_cloth_theme,
  get_cloth_theme_by_id,
  get_special_category,
  get_special_category_by_id,
  read_state,
  type_kind,
};
