/**
 * @file 移植角色旗标（portcflag）的读写入口（issue #67；#545 起有第二个字段）。
 *
 * portcflag 是本项目自建的二维角色扩展表（ADR-0001「新字段落在自造扩展
 * 表」的第一个实例，名字表 yml/PortCFlag.yml，登记 yml/_fixed.json），
 * 「数据版本」字段 #135 起为诊断戳；二次开发新增的按角色字段一律落此。
 *
 * 接入点：每个角色加入点在 addCharacter 之后调用 init_portcflag（角色 ID）。
 * 当前两处：标题新游戏的角色 0（page/page-title.js）、村娘分支的角色 17
 * （event/event-first.js）；随机角色生成（rand_chara_make）尚待接入，
 * 接入时同款复用。
 * 不并入 chara-ex.js 的分发：那里的分发条件（编号 ≥17 或 =0 才分发）属于
 * 既有行为，本项目自建的动作不该被这条条件筛掉。
 *
 * 字段（yml/PortCFlag.yml）：
 *   0 数据版本——加入角色时盖的移植版本戳，只有写入点；
 *   1 排序编号——名册及换号页的显示号和快捷键，默认回落角色 ID。
 * 两个字段都直接 era.get/set 具名寻址、不经域门面：portcflag 在
 * tools/facade-names.js 的 PORT_TABLE_OWNERS 里没有属主声明（该文件写明
 * 「第二个字段进来时随字段语义在此声明」，是留给日后并入门面的条件），本字段
 * 只被名册页读写、跨域写径尚未出现，与「数据版本」同款保持直连。
 */

const era = require('#/era-electron');

/**
 * 移植数据标准的当前版本（#135 起为诊断戳，ADR-0006）。预设基线 0 = 纯
 * 转换的预设（yml/Chara*.yml，不含移植侧修改）；portcflag 的语义或某个
 * 角色预设的移植侧内容变更时 +1。**它没有迁移消费者**——「移植期不保证
 * 存档兼容」决议废除了迁移路线，其剩余用途是诊断戳：读档后可辨别该角色
 * 由哪一版预设生成。这类变更（扩展表字段/预设内容）按 ADR-0006 判定表属
 * 破坏性改动，须抬 GameBase 版本废档处理，而不是据此补值。首字段进来
 * 时即 1。
 */
const PORT_DATA_VERSION = 1;

/**
 * 给刚加入的角色盖「数据版本」戳。
 *
 * // PORTCFLAG:角色:数据版本 = 该角色数据的移植版本版本
 * （底层寻址 `portcflag:${cid}:数据版本`，与序号寻址同槽）
 *
 * @param {number} cid 角色 ID
 * @returns {number} 写入后的值（era.set 的返回值）
 */
function init_portcflag(cid) {
  return era.set(`portcflag:${cid}:数据版本`, PORT_DATA_VERSION);
}

/**
 * 角色的排序编号（PORTCFLAG:角色:排序编号）。缺省 0 = 未设 → 回落角色 ID；
 * 换号也不会写 0（候选不含 0），0 可以安全地当哨兵。
 *
 * @param {number} cid 角色 ID
 * @returns {number} 排序编号（未设时为该角色的 ID）
 */
function sort_number_of(cid) {
  return era.get(`portcflag:${cid}:排序编号`) || cid;
}

// 名册、换号及各选人分页的固定操作，不可被分配的显示编号占用。
const MENU_KEYS = new Set([
  101, 102, 121, 888, 900, 990, 997, 998, 999, 1000, 1001, 1002, 1003, 1009,
  1200, 1300, 1400, 1500, 1600, 1700, 1800,
  1999, 2000, 2001, 2002, 2003, 3000, 3001, 3002, 4000, 4001,
]);

/**
 * 按全名册分配唯一的显示号，不能按筛选结果或单页分配。
 * 换号后若原槽位被释放又招入新人，优先保留换过的号，新人补空号。
 * 仅在内存中处理冲突，浏览名册不改存档。
 */
function roster_numbers() {
  const ids = era.getAddedCharacters()
    .filter((id) => id > 0)
    .sort((a, b) => a - b);
  const numbers = new Map([[0, 0]]);
  const used = new Set(MENU_KEYS);
  for (const cid of ids) {
    const n = sort_number_of(cid);
    if (n !== cid && Number.isSafeInteger(n) && n > 0 && !used.has(n)) {
      numbers.set(cid, n);
      used.add(n);
    }
  }
  for (const cid of ids) {
    if (!numbers.has(cid) && !used.has(cid)) {
      numbers.set(cid, cid);
      used.add(cid);
    }
  }
  const free = ids.filter((id) => !used.has(id)).reverse();
  let next = 1;
  for (const cid of ids) {
    if (numbers.has(cid)) continue;
    // 优先补回空出的原号。导入角色 ID 本身与菜单键冲突时另找空号。
    while (used.has(next)) next += 1;
    const n = free.pop() ?? next;
    numbers.set(cid, n);
    used.add(n);
  }
  return numbers;
}

/**
 * 交换两个角色的排序编号——**只动这一个值**：不搬任何角色数据、不改角色
 * ID（ID 即身份，issue #21）。换号的既有写法是搬移整份角色数据，ere 里
 * 换成换排列键，两种做法的可观察差异见 page-chara-number-swap.js 文件头。
 *
 * 两个值先后读出再写，不读回自己刚写的那个（先写 a 再读 a 会拿到 b 的值、
 * 把 b 写成自己的旧值）。
 * @param {number} a 角色 ID
 * @param {number} b 角色 ID
 * @param {Map<number, number>} [numbers] 当前画面实际使用的编号
 */
function swap_sort_numbers(a, b, numbers = roster_numbers()) {
  const a_number = numbers.get(a) ?? sort_number_of(a);
  const b_number = numbers.get(b) ?? sort_number_of(b);
  era.set(`portcflag:${a}:排序编号`, b_number);
  era.set(`portcflag:${b}:排序编号`, a_number);
}

/**
 * 按排序编号升序排列一份角色 ID 表（并列按 ID 升序，结果与输入顺序无关）。
 * @param {number[]} ids 角色 ID 表
 * @param {Map<number, number>} [numbers] 当前画面实际使用的编号
 * @returns {number[]} 新数组，不改入参
 */
function sort_by_number(ids, numbers = roster_numbers()) {
  const number_of = (cid) => numbers.get(cid) ?? sort_number_of(cid);
  return [...ids].sort((a, b) => number_of(a) - number_of(b) || a - b);
}

/**
 * 构建显示编号 → 真实角色 ID 的反查表（供各选人页面在 era.input() 后还原真实 cid）。
 * @param {number[]} ids 候选角色 ID 表
 * @param {Map<number, number>} [numbers] 当前画面实际使用的编号
 * @returns {Map<number, number>}
 */
function number_to_cid_map(ids, numbers = roster_numbers()) {
  const map = new Map();
  for (const cid of ids) {
    const num = numbers.get(cid) ?? sort_number_of(cid);
    map.set(num, cid);
  }
  return map;
}

module.exports = {
  PORT_DATA_VERSION,
  init_portcflag,
  sort_number_of,
  roster_numbers,
  swap_sort_numbers,
  sort_by_number,
  number_to_cid_map,
};
