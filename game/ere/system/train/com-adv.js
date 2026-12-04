/**
 * @file 高级 COM 升格分发：get_adv_com 的骨架与升格机制（issue #213——
 * 各族的升格规则随族工单注册，本工单只立分发面）。
 *
 * == 升格机制：前两回合序列 → 高级 COM ==
 *
 * get_adv_com(id) 按当前指令号查升格规则：规则读 PREVCOM（上回合指令）、
 * TFLAG:59（上上回合指令，由回合循环推进）、TFLAG:50（上回合调教者是否
 * 助手）、ASSIPLAY、ABL:PLAYER:12（调教者技巧）与 PALAM:5（欲情）等，
 * 命中则 CALL COM_ABLE<目标> 复核后 RETURN 高级号（不可用则落空），
 * 不命中落到函数尾 RETURN ARG——**原样返回当前指令号**。
 *
 * 两个调用面（ere 侧同一族供给）：
 *   - 渲染侧：指令菜单界面逐格调用 get_adv_com（传入玩家可直选的 L_I），
 *     方格标签取 %TRAIN_NAME:RESULT%——名字用升格后的号、编号用升格前的
 *     位次（#211 实证：8 号格标签已是「刺激Ｇ点」＝COM84 而编号仍是 8）；
 *   - 执行侧：各指令真身头部先以当前号调用 get_adv_com，返回号与当前号
 *     不同即跳转执行升格后的指令（21 个调用点）——玩家选了 n、实际执行
 *     升格后的号。JUMPFORM 的目标集静态可枚举（#7 的六族之一），ere 侧
 *     由族工单在 com-<族>.js 里以 com_family.call(升格号) 同位实现。
 *
 * == 升格规则的副作用（留在规则体内，随族工单） ==
 *
 * CASE 20-34 的体位族升格会写 FLAG:71（体位连续记录，1120/1121/2120…），
 * CASE 20/21/26/27/31/80 的 3P 升格写 TFLAG:42 = 1（3P 连续旗标）并先清
 * TFLAG:42 = 0——渲染侧逐格调用时这些写入照常发生（指令菜单渲染的
 * 逐格调用同样带副作用）。
 *
 * == 规则挂点与缺失语义 ==
 *
 * 规则挂在**可直选空间**（DECLARED_TRAIN_IDS 101 个号）：指令菜单界面与
 * 指令真身头部传入的都是玩家可直选的 L_I。21 个 CASE ⊂ 101（135 在
 * 指令表有效行内）。空间内未注册 = 该指令无升格规则 = 原样返回
 * 语义归调用点，本族不硬编码）；空间外 = 拼写错误，启动/调用即抛错。
 *
 * @param 随机源以参数注入（RAND:N → (n) => [0, n) 整数；缺省均匀随机），
 *   kojo_message_com 同款先例——CASE 31 的 RAND:11 深喉/真空分流等规则
 *   体经它取随机，测试注入定值序固定分支。
 */

const { DispatchFamily } = require('#/system/dispatch/dispatch-family');
const { DECLARED_TRAIN_IDS } = require('#/system/train/com-family');
// 【清账 2026-10-17 · (b)】升格复核的过滤器检查（AM 的过滤器在 `@COMABLE_DEF` 里）
const { genre_filter_blocks } = require('#/system/train/filter-genre');

/**
 * get_adv_com 的升格规则族。规则签名（#213 定死，族工单照此写）：
 *   async (rand) => number——返回升格后的 COM 号；不升级返回当前号。
 * rand 是 RAND:N 的随机源（[0, n) 整数）。
 */
const adv_com_family = new DispatchFamily('GET_ADV_COM', DECLARED_TRAIN_IDS);

/**
 * get_adv_com：升格分发入口。
 *
 * 这张工单（#213）零规则注册：未注册的号原样返回（RETURN ARG）。族工单
 * （J9-J20）把各 CASE 的升格规则注册进 adv_com_family。
 *
 * @param {number} id 当前指令号（可直选空间内；玩家所选的 L_I）
 * @param {(n: number) => number} [rand] RAND:N 随机源（缺省均匀随机）
 * @returns {Promise<number>} 升格后的 COM 号（无规则/未命中时 = id）
 * @throws {Error} id 不在可直选空间内（拼写错误）
 */
async function get_adv_com(id, rand) {
  const has_custom_rand = typeof rand === 'function';
  const rule_rand = has_custom_rand
    ? rand
    : (n) => Math.floor(Math.random() * n);
  const adv = await adv_com_family.call(id, {
    whenMissing: id,
    args: [rule_rand, has_custom_rand],
  });
  // 【清账 2026-10-17 · (b) 升格路径过过滤器】AM 的升格规则体会
  //   `CALL COM_ABLE<目标> 复核`（见本文件头注），而 AM 的**过滤器**
  //   （`COMABLE_DEF.ERB:30-53` 的 `CONFIG("Ｖ調教フィルタ")` 等）**就在 `@COMABLE_DEF` 里**
  //   ⇒ 过滤器对**升格路径同样生效**。本作的过滤门原先只挂在菜单扫描层
  //   （`train-loop.js` 的 `scan_usable_commands`）⇒ 高级 COM 经升格到达时**绕过了它**。
  //   这里补上：升格命中后若被该档过滤器挡住，则**不升格**（返回原号）。
  //   （代价说明：`genre_filter_blocks` 只读 `FLAG:25`，无副作用；菜单扫描遍历的是
  //     `DECLARED_TRAIN_IDS`（不含高级号）⇒ 本检查不影响那条路径。）
  if (adv !== id && genre_filter_blocks(adv)) return id;
  return adv;
}

module.exports = { adv_com_family, get_adv_com };
