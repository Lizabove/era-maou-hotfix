/**
 * @file 调教指令 80–90「重度调教」族：拳交系、G点刺激、放尿、穿环、使役魔兽
 * PLAY、兽奸 PLAY、乳内插入的 com、com_able、train_message_a/b 分支，以及
 * get_adv_com 的 80 号规则（强制口交 → 3P）与 equip_com89（兽奸 PLAY 中
 * 持续效果）。
 *
 * J16（issue #226）。族编号 80-99，本工单落 80–85、87、88、89、90 十条；86（饮尿）
 * 在 TrainCommand.yml 被注释、TRAINNAME 恒空，其检查第 4 行即返回 0（后续判定
 * 全死码）——com-family.js 头注已定为「死段不进 DECLARED_TRAIN_IDS」，本工单
 * 不建 86 号实现/检查壳。84（G 点刺激）是高级 COM，只能经 8 号规则（COM8 →
 * 84，已由 com-caress.js 的 adv_rule_8 注册）升格抵达，无对应可用性检查——
 * 「未定义即视为可执行」（com-family.js 头注 #213 结论），本工单同样不建
 * 84 号检查壳。
 *
 * **88（使役魔兽PLAY）是本移植在空号上新增的指令，原版没有**：
 * 原版 `CSV\Train.csv` 的号段是 …85, 87, **89**, 90（跳过 88），
 * `SYSTEM_SOURCE.ERB:60-123` 的 `EQUIP_COM` 分派链也没有 88，
 * 全树搜 `COM88`/`EQUIP_COM88` 零命中。填充动机是
 * `CFLAG:570 従属モンスター`（原版已有：`DUNGEON_BATLLE2.ERB:382-387`
 * 与 `フラグまとめ.txt:281`）在调教侧没有对应的玩法指令。
 * 因此 `equip_com88`（每回合持续效果）**没有原作可抄、数值是本移植的设计**，
 * 轴与量级依据见该函数头注。
 *
 * （本条原先写的是「equip_com88 是死代码，不移植……使役魔兽 PLAY 有约 350 行的
 * 完整持续效果实现」——与事实不符：88 在原件中**根本不存在**，谈不上"移植"
 * 或"死代码"，也没有那 350 行。但同一段里「TEQUIP:88 这个旗标本身是活的
 * （数十处可用性检查用它互斥其他指令）」**属实**，已核实 50+ 处消费者。）
 *
 * **COM80 的「実行できるかの判定」整段是死码**：整段 `IF
 * TALENT:151` 直到尾部 `ENDIF` 才闭合（IF/ENDIF 计数验证：全文件 32 对，
 * 恰好平衡），把 COM_ORDER 调用、全部 ABL/MARK/PALAM/TALENT 加成、汚れ（Y）
 * 计算、`実行値` 判定与 WAIT、`実行できない RETURN 0` 通通包在里面。而
 * com_able80 已经在 `TALENT:151` 为真时返回 0——COM80 能被执行时
 * TALENT:151 恒为 0，这段判定从未运行过。连带地，段内计算的 Y（汚れ权重）
 * 也从未被赋新值；后面 `SOURCE:8 = Y*40 + 100` 读到的是这个从未刷新的 Y。
 * ere 侧不镜像这整段判定（无 WAIT、无失败返回 0，直接执行），Y 按其唯一
 * 可能取值 0 代入（`Y*40+100` = 100）。
 *
 * TRAIN_MESSAGE_A/B 只随本工单登记本族 ID 显式出现的 SELECTCOM 分支
 * （com-sex.js/com-caress.js 同款先例）：90 的乳内射精文案（CFLAG:113==1 &&
 * TFLAG:2==1/2）虽然外层不是按 SELECTCOM 分流，但 CFLAG:113 全库仅由 COM90
 * 置 1，故在 SELECTCOM===90 的注册点内直接判它是安全且完整的。80 的口内
 * 射精文案与 124（追加与高级族的后续工单）共享同一段文本，本工单
 * 只注册 80；81-85/87-89 在 A/B 文里都没有专属分支，登记
 * 空操作占位（本身无文案，不是本工单遗漏）。
 *
 * COM87（穿环）的部位位域 P 跨 train_message_b 存活（单字母全局
 * 变量）；ere 侧用模块级 piercing_state 承载（com-caress.js 的
 * order_state 同款先例，单线程回合制下安全）。
 */

const era = require('#/era-electron');
const passout_state = require('#/system/train/passout-state');
// 【#801】可用性检查的否决理由通道（灰按钮点开显示「不能实行的理由」）
const { deny } = require('#/system/train/able-reason');
const era_flag = require('#/era-utils/era-flag');
const {
  piercing_state,
  count_worn_piercings,
} = require('#/system/train/piercing-state');
const {
  no_new_wife, no_outdoor, need_bath, has_play_mat,
} = require('#/system/train/play-limit');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const { PALAMLV } = require('#/era-utils/palam-level');
const { EXPLV } = require('#/era-utils/exp-level');
const {
  com_able_family,
  com_family,
  equip_com_family,
} = require('#/system/train/com-family');
// 【0.5.0 需求 4 补丁 2026-10-25】升格跳转的探测守卫（见 exec-gate.js）
const exec_gate = require('#/system/train/exec-gate');
const { adv_com_family, get_adv_com } = require('#/system/train/com-adv');
const {
  train_message_a_family,
  train_message_b,
  train_message_b_family,
} = require('#/system/train/train-message');
const { com_order } = require('#/system/train/com-order');
// 插入类「液体追加」共用尾巴（2026-10-22 拍板 A）
const {
  add_a_liquid,
  add_v_liquid,
} = require('#/system/train/insertion-liquid');
// ⚠ 2026-10-18 补（拍板乙B）：AM `@COM_ORDER_COM140`（= 本作 80 强制口交）的**实行值门**。
//   本文件原先没有这个 require，`able80` 也没接门 ⇒ 这道门从未生效过（见 able80 末段）。
const { com_order_com_ok } = require('#/system/train/com-order-com');
const { settle_ejaculation_gauge } = require('#/system/train/calc-ejaculation');
const { confirm_condom } = require('#/system/train/com-condom');
const {
  com_ejac_player_sex,
  com_ejac_player_milk,
  com_after_extra_sex,
} = require('#/system/train/com-vaginasex');
const { soiling_cloth_no1 } = require('#/system/train/cloth');
const { monster_name, monster_data, e_get } = require('#/dungeon/monster-data');
const { MONSTER_DATABASE } = require('#/data/monster-database');
const { karma } = require('#/dungeon/dungeon');
const { chara_callname } = require('#/utils/callname-utils');
const {
  clothtype_main2_text,
  clothtype_special_text,
} = require('#/page/page-clothtype');

// —— 共享读取助手（#13：未声明下标读值得 undefined，一律 || 0 取默认值） ——
const tal = (id, i) => era.get(`talent:${id}:${i}`) || 0;
const abl = (id, i) => Math.floor(era.get(`abl:${id}:${i}`) || 0);
const tequip = (id, i) => era.get(`tequip:${id}:${i}`) || 0;
const palam = (id, i) => era.get(`palam:${id}:${i}`) || 0;
const exp = (id, i) => era.get(`exp:${id}:${i}`) || 0;

/** 名字表读取（ablname/talentname/expname…，#13 空值取默认值） */
const name_of = (table, id) => era.get(`${table}:${id}`) ?? '';

/** 判定行助手：把「= A … 实行值 V」的收尾段拼进 parts（com-caress.js 同款） */
function push_judge_tail(parts, a, v) {
  parts.push(` = ${a}`);
  parts.push(a < v ? ' < ' : a === v ? ' = ' : ' > ');
  parts.push(`实行值${v}`);
}

/** 目标角色的 SOURCE 读写 */
function make_src_helpers(cid) {
  return {
    src: (idx) => era.get(`source:${cid}:${idx}`) || 0,
    set: (idx, v) => era.set(`source:${cid}:${idx}`, v),
  };
}

/** LOSEBASE:0/1 → deltabase 负向累加（引擎 base += deltabase 并钳位） */
const lose = (cid, i, v) => era.add(`deltabase:${cid}:${i}`, -v);

/**
 * ⚠ 2026-10-18 补（AM 对照核对）：AM `SOURCE_SMPLAY` 的 **`"拳交"` 支**
 * （`COMF130_スパンキング.ERB:94-99`，与 `"浣腸" / "让对方浴尿" / "尿道导管"` 同格）：
 *
 *   `SIF ABL:受虐属性 <= 2 → RETURN 0`  ← 受虐不够则**这一支整条不算**
 *                                          （只是这一支；`SOURCE_INSERTION` 那一半照旧）
 *   `充足 = 情愛 = MULTIPLY(ABL:受虐属性 * 400, 100 + ABL:PLAYER:施虐属性 * 20)`
 *
 * 调用点：AM `COMF141_フィストファック.ERB:22` 与 `COMF142_アナルフィスト.ERB:22`
 * 两条拳交**都调它** ⇒ 本作 com81/com82 原先**根本没有这一块账**。
 *
 * 轴映射（与 `com-bath.js` 的 `source149` 处理**同一个 helper** 的
 * `"让对方浴尿"` 支**逐字同款**，不自创标定）：
 *   `充足` → 本作 `src:5 达成感`；`情愛` → `src:3 情爱`；
 *   `ABL:受虐属性` → `abl:21 抖M气质`；`ABL:PLAYER:施虐属性` → `abl(player,20) 抖S气质`。
 * ⚠ 阈值换算：AM 的 `<= 2`（0-10 尺度）按本作 0-5 尺度取 **`< 2`** —— 与
 *   `com-bath.js` 的 `able149` 对同一句门的既有换算**逐字一致**。
 *
 * @param {number} cid 目标
 * @param {(idx: number, v: number) => void} set 该命令的 source 写点
 * @param {boolean} write_love com81 **两槽都写**（原作两槽皆无）；
 *   com82 的 `src:3 情愛` 已是魔王原作数值（`MW-ORIG/ERB/COMF82_アナルフィスト.ERB:24-44`
 *   的 10/30/100/200/450/750）⇒ 按 2026-10-18 拍板**不动**，只写达成感。
 */
function apply_smplay_fist(cid, set, write_love) {
  if (abl(cid, 21) < 2) return; // AM `:95-96`
  const v = Math.floor(
    (abl(cid, 21) * 400 * (100 + abl(era_flag.player, 20) * 20)) / 100,
  );
  set(5, v); // 充足（AM）→ 本作 達成感
  if (write_love) set(3, v); // 情愛（AM）→ 本作 情愛
}

/** 汚れ双向移动：a |= b 后 b |= a（com-caress.js 的 stain_exchange 同款） */
function stain_exchange(cid_a, idx_a, cid_b, idx_b) {
  const merged =
    (era.get(`stain:${cid_a}:${idx_a}`) || 0) |
    (era.get(`stain:${cid_b}:${idx_b}`) || 0);
  era.set(`stain:${cid_a}:${idx_a}`, merged);
  era.set(`stain:${cid_b}:${idx_b}`, merged);
}

/** 持有检查（COMABLE 各段的「ITEM:x == 0 && NOITEM == 0」共形） */
const has_item = (i) =>
  (era.get(`item:${i}`) || 0) > 0 || (era.get('noitem:0') || 0) !== 0;

/** ズーコの着ぐるみ判定（CFLAG:42==11 && (CFLAG:40&64) && FLAG:37，多处共形） */
const zooko_worn = (cid) =>
  (era.get(`cflag:${cid}:42`) || 0) === 11 &&
  ((era.get(`cflag:${cid}:40`) || 0) & 64) !== 0 &&
  (era.get('flag:37') || 0) !== 0;

/** PBAND（ITEM:4 的内建常量赋值） */
const PBAND = 4;

/**
 * 升格直跳：升格目标已全部注册进 com_family（升格表能返回的每个号都有
 * 真身），直调目标号并透传返回值；whenMissing 1 即「目标缺失时返回 1」
 * （本不该发生，防御语义）。
 * @param {number} id 升格后的 COM 号
 * @returns {Promise<number>}
 */
async function jump_to_advanced(id) {
  // 【0.5.0 需求 4 补丁 2026-10-25】静默探测中不跑没有判定段的升格目标
  //   （会有真结算；见 exec-gate.js 的 jump_allowed）。返回 0 = 本回合不算成功。
  if (!exec_gate.jump_allowed(id)) return 0;
  return com_family.call(id, { whenMissing: 1 });
}

// ============================================================
// com_able_family 的 80–90 号可用性检查（84/86 死段不建壳）
// ============================================================

async function able80() {
  // [play-limit] COM80 —— 魔王原作 COMABLE.ERB 的逐指令 PLAY 限制
  if (no_new_wife()) return deny('新妻调教中不能做'); // 魔王 COMABLE.ERB:2997「新妻PLAY中はダメ」
  const target = era_flag.target;
  const player = era_flag.player;
  // 本文件内就地定义的 `has_pband`（口径与 `com-advanced.js:62` / `com-assistant.js:89` 逐字相同）。
  // ⚠ 必须**定义在使用之前** —— `const` 会进 TDZ，写在后面会直接报错 ✗。
  const has_pband = () => (era.get('item:4') || 0) !== 0;
  if (!tal(player, 121) && !tal(player, 122) && !has_pband()) return deny('调教者得是男性或有假阳具');
  // ↑ 【D1/C3-15，操作者 2026-10-16 拍板】AM `COMABLE_130_169_ハードコマンド.ERB:134-136`：
  //   `;調教者が男性か扶她or假阳具がないとダメ`
  //   `SIF PENIS(PLAYER) == 0 && COND("假阳具", PLAYER) == 0 → RETURN 0`
  //   本作原先只写了「调教者需男人/扶她」✗，**少了「或持有假阳具」这一项** ✓
  //   （审计 `C3-15` 正是这么记的：「移植侧少 `假阳具` 的或项」）。
  //   `COND("假阳具", PLAYER)` → 本作 `item:4 假阳具`（`has_pband()` 的既有口径 ✓）。
  //   ⚠ `has_pband` **不在本文件的作用域里** ✗（它定义在 `com-advanced.js:62` 与
  //     `com-assistant.js:89`）⇒ 已在**上面**就地定义一份（口径逐字相同）——
  //     这正是我记过的那个坑：跨模块调 helper 前先确认它在**本文件**里 ✓。
  if (tequip(target, 45)) return deny('对方嘴上戴着口枷'); // 口枷使用中（AM `:137-139` 的 `TEQUIP:口枷 == 1`）
  if (tal(target, 151)) return deny('对方绝对不肯侍奉'); // 绝不侍奉
  // AM `:140-142`：`ABL:信頼 + ABL:欲望 < 6 && TEQUIP:口枷 != 2 && CHECK("喉姦") == 0 → 拒`
  //   ⚠ 本作**没有 `ABL:信頼`**（A 类决策④）✗ ⇒ 用 `abl:10` 代替（既有口径 ✓）；
  //     `TEQUIP:口枷 != 2`（環形口枷）与 `CHECK("喉姦")`（按指令历史）本作都**没有** ✗ ⇒ 记档。
  if (abl(target, 10) + abl(target, 11) < 6) return deny('顺从和欲望都还不够'); // 顺从+欲望<6
  if (tequip(target, 90)) return deny('触手调教还没结束'); // 触手调教中
  if (tequip(target, 89)) return deny('兽奸调教还在进行'); // 兽奸PLAY中
  if (tequip(target, 88)) return deny('使役调教还在进行'); // 使役PLAY中
  if (tequip(target, 55)) return deny('决斗还没打完，不行'); // 决斗中
  if (tequip(target, 59)) return deny('新妻调教还在进行'); // 新妻PLAY中
  if (zooko_worn(target)) return deny('穿着玩偶装，先脱掉'); // 穿着zooko的着ぐるみ
  // ⚠ 2026-10-18 补（拍板乙B）：AM `@COM_ABLE140`（`COMABLE_130_169_ハードコマンド.ERB:130-145`）
  //   末段的**实行值门** —— `:144 CALL COM_ORDER_COM140, 1` + `:145 RETURN LIMIT(RESULT, 0, 1)`，
  //   阈值 **50**（`COMF140_イラマチオ.ERB:449`）。本作 80 = AM 140（号对照见
  //   `filter-genre.js:146`「AM 140 イラマチオ → 本作 80 强制口交」✓）。
  //   ⚠ 原先**整道门缺失** ✗：`com-order-com.js` 的 `COM_ORDER_GATES` 里没有 140 键、
  //     本文件也没接门 ⇒ 玩家在实行值不够时照样能点它（同族 65/75/104/120/121/125/126/
  //     147/149/151/152 都接了门）。本次两处一起补（表 + 调用）。
  //   逐值与缺轴记档见 `com-order-com.js` 的 `140:` 条目头注（`ABL:阴茎中毒` / `Ｍ性向` /
  //   `COND("嘔吐確率")` / `COND("開口口枷")` / 污渍 `Ｐ→Ｍ` 五项本作无对位 ⇒ 不落）。
  //   【2026-10-23 操作者口径】这道门的**判定挪到执行前**（`exec-value-extra.js` 的 `80: 140`）：
  //     菜单不再灰，点下去先打完整算式再加取消，免得「实行值不足」四个字看不出差多少。
  return 1;
}

function able81() {
  // [play-limit] COM81 —— 魔王原作 COMABLE.ERB 的逐指令 PLAY 限制
  if (no_new_wife()) return deny('新妻调教中不能做'); // 魔王 COMABLE.ERB:3049「新妻PLAY中はダメ」
  const target = era_flag.target;
  if ((era.get('flag:25') || 0) & 16) return deny('虐系玩法已被关掉'); // SM系滤镜
  if (exp(target, 0) < 75) return deny('私处经验还差得远'); // 私处经验不足
  if (tequip(target, 11)) return deny('还塞着震动器，做不了'); // 震动器使用中
  if (tal(target, 122)) return deny('对方是男人，做不了'); // 男人
  if (tal(target, 135) && !tal(era_flag.player, 83)) return deny('对方未熟，调教者不够狠'); // 未熟&&非施虐狂调教者
  if (era_flag.assiplay) {
    const assi = era_flag.assi;
    if (abl(assi, 10) < 4 && !tal(assi, 83)) return deny('帮手不够顺服，不肯动手');
  }
  if (tal(target, 100) && (abl(target, 10) <= 3 || abl(target, 21) <= 3))
    return deny('娇小体型要求顺从与受虐都到四'); // 娇小需顺从4+抖M4+
  if (tequip(target, 90)) return deny('触手调教还没结束');
  if (tequip(target, 89)) return deny('兽奸调教还在进行');
  if (tequip(target, 88)) return deny('使役调教还在进行');
  if (tequip(target, 55)) return deny('决斗还没打完，不行');
  if (tequip(target, 18)) return deny('正在淋浴，等一下'); // 淋浴中
  if (tequip(target, 58) && !has_play_mat()) return deny('浴室里没垫子，不行'); // 浴室PLAY无地垫
  if (tequip(target, 59)) return deny('新妻调教还在进行');
  if (
    ((era.get(`cflag:${target}:40`) || 0) & 17) !== 0 &&
    (era.get('flag:37') || 0)
  )
    return deny('内裤挡着，先脱掉'); // 穿内裤/裤子类
  if (
    (era.get(`cflag:${target}:42`) || 0) === 69 &&
    ((era.get(`cflag:${target}:40`) || 0) & 64) !== 0 &&
    (era.get('flag:37') || 0)
  )
    return deny('还兜着尿布，先换掉'); // 尿布
  if (
    (era.get(`cflag:${target}:42`) || 0) === 79 &&
    ((era.get(`cflag:${target}:40`) || 0) & 64) !== 0 &&
    (era.get('flag:37') || 0)
  )
    return deny('锁着贞操带，打不开'); // 贞操带
  if (tal(target, 273)) return deny('贞操被魔法封住了'); // 贞操封印
  if (zooko_worn(target)) return deny('穿着玩偶装，先脱掉');
  return 1;
}

function able82() {
  // [play-limit] COM82 —— 魔王原作 COMABLE.ERB 的逐指令 PLAY 限制
  if (no_new_wife()) return deny('新妻调教中不能做'); // 魔王 COMABLE.ERB:3119「新妻PLAY中はダメ」
  const target = era_flag.target;
  if ((era.get('flag:25') || 0) & 16) return deny('虐系玩法已被关掉');
  if (tal(target, 135) && !tal(era_flag.player, 83)) return deny('对方未熟，调教者不够狠');
  if (tequip(target, 13)) return deny('后穴里还塞着振动器'); // 肛门震动器
  if (exp(target, 1) < 75) return deny('肛门经验还差得远'); // 肛门经验不足
  if (tequip(target, 46)) return deny('还在灌肠，做不了'); // 灌肠+肛塞
  if (era_flag.assiplay) {
    const assi = era_flag.assi;
    if (abl(assi, 10) < 4 && !tal(assi, 83)) return deny('帮手不够顺服，不肯动手');
  }
  if (tal(target, 100) && (abl(target, 10) <= 3 || abl(target, 21) <= 3))
    return deny('娇小体型要求顺从与受虐都到四');
  if (tequip(target, 90)) return deny('触手调教还没结束');
  if (tequip(target, 89)) return deny('兽奸调教还在进行');
  if (tequip(target, 88)) return deny('使役调教还在进行');
  if (tequip(target, 55)) return deny('决斗还没打完，不行');
  if (tequip(target, 19)) return deny('后穴里还塞着肛珠'); // 肛珠
  if (tequip(target, 49)) return deny('还通着电极，做不了'); // 电极
  // ⚠ 2026-10-18 补（拍板乙B）：`@USE_A` 的**对外互斥**。AM `COMABLE_DEF.ERB:232-237`
  //   （`CASE 142` Ａ拳交 = 本作 82）的 `:233 SIF USE_A() == 0 → RETURNF 1`；
  //   `@USE_A`（`TRAIN/FUNCTION_COM.ERB:4209-4213`）在**装着肛用振动棒 / 肛塞**时对
  //   非自身的调用返回 0 ⇒ 装着期间本条（Ａ拳交）被拒。同款已落在 `com-caress.js:3837`
  //   舐肛 9、`com-sm.js:1802` 浣腸 46。83 同属拳交族（AM 143），一并补。
  if (tequip(target, 164) || tequip(target, 165)) return deny('里面塞着肛用玩具'); // USE_A：装着 A 系道具时其它 A 系指令全拒
  if (tequip(target, 18)) return deny('正在淋浴，等一下');
  if (tequip(target, 58) && !has_play_mat()) return deny('浴室里没垫子，不行');
  if (tequip(target, 59)) return deny('新妻调教还在进行');
  if (
    ((era.get(`cflag:${target}:40`) || 0) & 17) !== 0 &&
    (era.get('flag:37') || 0)
  )
    return deny('内裤挡着，先脱掉');
  if (
    (era.get(`cflag:${target}:42`) || 0) === 69 &&
    ((era.get(`cflag:${target}:40`) || 0) & 64) !== 0 &&
    (era.get('flag:37') || 0)
  )
    return deny('还兜着尿布，先换掉');
  if (zooko_worn(target)) return deny('穿着玩偶装，先脱掉');
  return 1;
}

function able83() {
  // [play-limit] COM83 —— 魔王原作 COMABLE.ERB 的逐指令 PLAY 限制
  if (no_new_wife()) return deny('新妻调教中不能做'); // 魔王 COMABLE.ERB:3183「新妻PLAY中はダメ」
  const target = era_flag.target;
  if ((era.get('flag:25') || 0) & 16) return deny('虐系玩法已被关掉');
  if (tal(target, 135) && !tal(era_flag.player, 83)) return deny('对方未熟，调教者不够狠');
  if (tequip(target, 11)) return deny('还塞着震动器，做不了');
  if (tequip(target, 13)) return deny('后穴里还塞着振动器');
  if (tequip(target, 46)) return deny('还在灌肠，做不了');
  if (tal(target, 122)) return deny('对方是男人，做不了');
  if (exp(target, 0) < 150 || exp(target, 1) < 150) return deny('前后两处经验都不够');
  if (era_flag.assiplay) {
    const assi = era_flag.assi;
    if (abl(assi, 10) < 4 && !tal(assi, 83)) return deny('帮手不够顺服，不肯动手');
  }
  if (
    tal(target, 100) &&
    (abl(target, 10) <= 3 || abl(target, 21) <= 3 || exp(target, 53) < 5)
  )
    return deny('娇小体型还得多练练'); // 娇小需顺从4+抖M4+肛门扩张经验5+
  if (tequip(target, 90)) return deny('触手调教还没结束');
  if (tequip(target, 89)) return deny('兽奸调教还在进行');
  if (tequip(target, 88)) return deny('使役调教还在进行');
  if (tequip(target, 55)) return deny('决斗还没打完，不行');
  // ⚠ 2026-10-18 补（拍板乙B）：`@USE_A` 对外互斥。AM `COMABLE_DEF.ERB:238-248`
  //   （`CASE 143` 両穴拳交 = 本作 83）的 `:243 SIF USE_A() == 0 → RETURNF 1`；
  //   `@USE_A`（`FUNCTION_COM.ERB:4209-4213`）装着 164/165 时对非自身调用返回 0。
  //   解释与 AM 出处同 `able82` 的那一段注释。
  if (tequip(target, 164) || tequip(target, 165)) return deny('里面塞着肛用玩具'); // USE_A：装着 A 系道具时其它 A 系指令全拒
  if (tequip(target, 18)) return deny('正在淋浴，等一下');
  if (tequip(target, 58) && !has_play_mat()) return deny('浴室里没垫子，不行');
  if (tequip(target, 59)) return deny('新妻调教还在进行');
  if (
    ((era.get(`cflag:${target}:40`) || 0) & 17) !== 0 &&
    (era.get('flag:37') || 0)
  )
    return deny('内裤挡着，先脱掉');
  if (
    (era.get(`cflag:${target}:42`) || 0) === 69 &&
    ((era.get(`cflag:${target}:40`) || 0) & 64) !== 0 &&
    (era.get('flag:37') || 0)
  )
    return deny('还兜着尿布，先换掉');
  if (
    (era.get(`cflag:${target}:42`) || 0) === 79 &&
    ((era.get(`cflag:${target}:40`) || 0) & 64) !== 0 &&
    (era.get('flag:37') || 0)
  )
    return deny('锁着贞操带，打不开');
  if (tal(target, 273)) return deny('贞操被魔法封住了');
  if (zooko_worn(target)) return deny('穿着玩偶装，先脱掉');
  return 1;
}

function able85() {
  // 【2026-10-22 操作者口径】**四道里只撤掉「利尿剂/漏尿癖」，其余加回来**
  //
  // 魔王原版 `@COM_ABLE85`（`COMABLE.ERB:3206-3221`）：
  //   ① `FLAG:25 & 16`　ＳＭ系过滤开着 → 拒　　　　　　　　　　← 保留
  //   ② `TFLAG:899 > 0`　失神中 → 拒　　　　　　　　　　　　　 ← 保留
  //   ③ `TEQUIP:22 == 0 && TALENT:57 == 0`　无利尿剂也无漏尿癖 → 拒　← **撤掉**
  //   ④ `TEQUIP:58 == 0 && ABL:10 <= 2`　不在浴室且顺从 ≤2 → 拒　← 保留
  // 实行值门：`exec-value-extra.js` 的 `85: { am: 144, threshold: 50 }`（阈值按口径取 50）。
  const target = era_flag.target;
  if ((era.get('flag:25') || 0) & 16) return deny('虐系玩法已被关掉');
  if ((passout_state.get() || 0) > 0) return deny('对方已经昏过去了'); // 失神中
  if (!tequip(target, 58) && abl(target, 10) <= 2) return deny('顺从心还不到三级'); // 顺从3+（浴室例外）
  if (tequip(target, 148)) return deny('尿道里还插着振动棒，没法放尿');
  const t_urine = era.get(`base:${target}:11`) || 0;
  if (t_urine < 5000 && !tal(target, 57) && !tequip(target, 22)) {
    return deny('对方尿意不足且没有漏尿癖（需尿意≥5000或漏尿癖）');
  }
  return 1;
}

function able87() {
  const target = era_flag.target;
  if ((era.get('flag:25') || 0) & 16) return deny('虐系玩法已被关掉');
  const worn = era.get(`cflag:${target}:7`) || 0;
  if (
    !has_item(34) &&
    (worn & 1) === 0 &&
    (worn & 2) === 0 &&
    (worn & 4) === 0 &&
    (worn & 8) === 0 &&
    (worn & 16) === 0 &&
    (worn & 32) === 0 &&
    (worn & 64) === 0
  )
    return deny('没有穿孔工具也没打环'); // 无穿孔工具且未穿任何环
  if (tequip(target, 89)) return deny('兽奸调教还在进行');
  if (tequip(target, 88)) return deny('使役调教还在进行');
  if (tequip(target, 90)) return deny('触手调教还没结束');
  if (tequip(target, 55)) return deny('决斗还没打完，不行');
  if (abl(target, 10) < 3) return deny('顺从心还不到三级');
  if (tequip(target, 11)) return deny('还塞着震动器，做不了');
  if (tequip(target, 14)) return deny('阴蒂上还夹着夹子'); // 阴蒂夹
  if (tequip(target, 15)) return deny('乳头上还盖着帽子'); // 乳头帽
  if (tequip(target, 16)) return deny('还挂着挤奶器，不行'); // 搾乳器
  if (zooko_worn(target)) return deny('穿着玩偶装，先脱掉');
  return 1;
}

function able88() {
  const target = era_flag.target;
  if ((era.get(`cflag:${target}:570`) || 0) <= 0) return deny('还没有从属的怪物'); // 未设定从属怪物
  if (
    !tequip(target, 89) &&
    (tequip(target, 11) ||
      tequip(target, 13) ||
      tequip(target, 14) ||
      tequip(target, 15) ||
      tequip(target, 16) ||
      tequip(target, 17) ||
      tequip(target, 19) ||
      tequip(target, 44) ||
      tequip(target, 46) ||
      tequip(target, 49) ||
      tequip(target, 90))
  )
    return deny('身上还戴着道具呢'); // 道具使用中（野外PLAY除外）
  if (tequip(target, 58)) return deny('浴室调教还没结束'); // 浴室PLAY中
  if (tequip(target, 59)) return deny('新妻调教还在进行');
  if (tequip(target, 55)) return deny('决斗还没打完，不行');
  if (tequip(target, 89)) return deny('兽奸调教还在进行'); // 兽奸PLAY中
  if (tequip(target, 90)) return deny('触手调教还没结束');
  return 1;
}

function able89() {
  // [play-limit] COM89 —— 魔王原作 COMABLE.ERB 的逐指令 PLAY 限制
  if (no_new_wife()) return deny('新妻调教中不能做'); // 魔王 COMABLE.ERB:3296「新妻PLAY中はダメ」
  const target = era_flag.target;
  if (!has_item(22)) return deny('手头还没有阴茎袋'); // 阴茎袋
  if (
    !tequip(target, 89) &&
    (tequip(target, 11) ||
      tequip(target, 13) ||
      tequip(target, 14) ||
      tequip(target, 15) ||
      tequip(target, 16) ||
      tequip(target, 17) ||
      tequip(target, 19) ||
      tequip(target, 44) ||
      tequip(target, 46) ||
      tequip(target, 49) ||
      tequip(target, 90))
  )
    return deny('身上还戴着道具呢');
  if (tequip(target, 58)) return deny('浴室调教还没结束');
  if (tequip(target, 59)) return deny('新妻调教还在进行');
  if (tequip(target, 55)) return deny('决斗还没打完，不行');
  if (tequip(target, 88)) return deny('使役调教还在进行'); // 使役PLAY中
  return 1;
}

function able90() {
  // 已与 COM138（乳头奸）二合一：保留号位兼容旧存档与 164 指令槽位门禁，但不再在调教菜单展示
  return 0;
  // eslint-disable-next-line no-unreachable
  const target = era_flag.target;
  const player = era_flag.player;
  if ((era.get('flag:25') || 0) & 1) return deny('爱抚系玩法已被关掉'); // 爱抚系滤镜
  if (tequip(target, 55)) return deny('决斗还没打完，不行');
  if (tequip(target, 88)) return deny('使役调教还在进行');
  if (
    !tal(player, 121) &&
    !tal(player, 122) &&
    (era.get(`item:${PBAND}`) || 0) === 0
  )
    return deny('调教者得是男性或有假阳具'); // 需男人/扶她/PBAND
  if (
    ((era.get(`cflag:${target}:40`) || 0) & 6) !== 0 &&
    (era.get('flag:37') || 0)
  )
    return deny('衣服挡着，先脱掉'); // 穿胸罩或上装
  if (zooko_worn(target)) return deny('穿着玩偶装，先脱掉');
  if (!tal(target, 119)) return deny('对方胸部还不够大'); // 需超乳
  return 1;
}

// ============================================================
// com80–com90 指令实现
// ============================================================

/**
 * com80：强制口交。
 * 「実行できるかの判定」整段是死码（文件头注已说明），不镜像。
 * @returns {Promise<number>} 返回 1
 */
async function com80() {
  const target = era_flag.target;
  const player = era_flag.player;

  // 头部升格检查（80 → 3P，见 adv_com_family.register(80)）
  const upgraded = await get_adv_com(80);
  if (upgraded !== 80) {
    return jump_to_advanced(upgraded);
  }

  era.print('强制口交');
  await train_message_b();

  // 射精ゲージチェック（B = 蓄积量）
  let b =
    abl(target, 12) === 0
      ? 1200
      : abl(target, 12) === 1
        ? 1700
        : abl(target, 12) === 2
          ? 2300
          : abl(target, 12) === 3
            ? 3000
            : abl(target, 12) === 4
              ? 3600
              : 4200;
  b *=
    abl(target, 10) === 0
      ? 0.8
      : abl(target, 10) === 1
        ? 0.9
        : abl(target, 10) === 2
          ? 1.0
          : abl(target, 10) === 3
            ? 1.1
            : abl(target, 10) === 4
              ? 1.2
              : 1.3;
  b *=
    abl(target, 16) === 0
      ? 0.5
      : abl(target, 16) === 1
        ? 0.8
        : abl(target, 16) === 2
          ? 1.2
          : abl(target, 16) === 3
            ? 1.5
            : abl(target, 16) === 4
              ? 1.8
              : 2.4;
  b *=
    abl(target, 32) === 0
      ? 1.0
      : abl(target, 32) === 1
        ? 1.2
        : abl(target, 32) === 2
          ? 1.3
          : abl(target, 32) === 3
            ? 1.5
            : abl(target, 32) === 4
              ? 1.7
              : 2.0;
  if (tal(target, 52)) b *= 2.0; // 擅用舌头
  b *=
    abl(player, 0) === 0
      ? 1.0
      : abl(player, 0) === 1
        ? 1.5
        : abl(player, 0) === 2
          ? 2.0
          : abl(player, 0) === 3
            ? 2.5
            : abl(player, 0) === 4
              ? 3.5
              : 5.0;
  const e = settle_ejaculation_gauge(
    player,
    tal(player, 121) || tal(player, 122) ? b : 0,
  );

  // ソースの計算
  const { src, set } = make_src_helpers(target);
  if (tal(target, 47)) {
    lose(target, 0, 100);
    lose(target, 1, 70);
  } else {
    lose(target, 0, 200);
    lose(target, 1, 150);
  }
  set(6, 200);
  set(13, 1500);
  set(14, 500);
  set(16, 500);
  // 汚れデータ（Y*40+100）：Y 的计算段在死码内从未刷新，恒为其唯一
  // 可能取值 0（见文件头注）
  set(8, 100);
  if (abl(target, 16) === 0) {
    set(4, 420);
    set(5, 150);
    set(8, src(8) * 4.0);
  } else if (abl(target, 16) === 1) {
    set(4, 500);
    set(5, 300);
    set(8, src(8) * 2.5);
  } else if (abl(target, 16) === 2) {
    set(4, 580);
    set(5, 600);
    set(8, src(8) * 1.5);
  } else if (abl(target, 16) === 3) {
    set(4, 660);
    set(5, 900);
    set(8, src(8) * 1.0);
  } else if (abl(target, 16) === 4) {
    set(4, 740);
    set(5, 1500);
    set(8, src(8) * 0.5);
  } else {
    set(4, 820);
    set(5, 2200);
    set(8, src(8) * 0.1);
  }
  if (abl(target, 12) === 0) {
    set(4, src(4) * 0.5);
    set(5, src(5) * 0.5);
  } else if (abl(target, 12) === 1) {
    set(4, src(4) * 0.8);
    set(5, src(5) * 0.8);
  } else if (abl(target, 12) === 2) {
    set(4, src(4) * 1.0);
    set(5, src(5) * 1.0);
  } else if (abl(target, 12) === 3) {
    set(4, src(4) * 1.2);
    set(5, src(5) * 1.2);
  } else if (abl(target, 12) === 4) {
    set(4, src(4) * 1.5);
    set(5, src(5) * 1.5);
  } else {
    set(4, src(4) * 2.0);
    set(5, src(5) * 2.0);
  }

  // 射精チェック
  if (e) {
    set(4, src(4) * 3.0);
    if (abl(target, 32) === 0) {
      set(7, 0);
      set(5, src(5) * 2.0);
      set(13, src(13) * 4.0);
    } else if (abl(target, 32) === 1) {
      set(7, 500);
      set(5, src(5) * 3.0);
      set(13, src(13) * 3.0);
    } else if (abl(target, 32) === 2) {
      set(7, 1200);
      set(5, src(5) * 4.0);
      set(13, src(13) * 2.5);
    } else if (abl(target, 32) === 3) {
      set(7, 3000);
      set(5, src(5) * 6.0);
      set(13, src(13) * 2.0);
    } else if (abl(target, 32) === 4) {
      set(7, 6000);
      set(5, src(5) * 9.0);
      set(13, src(13) * 1.5);
    } else {
      set(7, 12000);
      set(5, src(5) * 15.0);
      set(13, src(13) * 1.0);
    }
  }

  // 大量射精 / 通常射精
  if (e === 2) {
    era.add(`source:${target}:7`, 0); // 无操作（对齐后续 times 读点，占位）
    set(7, src(7) * 2.0);
    set(5, src(5) * 1.5);
    era.add(`exp:${player}:3`, 2);
    chara(target).dungeon.精液经验 = chara(target).dungeon.精液经验 + 9;
    era.print('大量射精');
    era.print('精液经验+9');
    era.set(`stain:${player}:2`, (era.get(`stain:${player}:2`) || 0) | 4);
    era.set('tflag:0', 2); // 口で射精させたフラグ
    if (Math.floor(Math.random() * 5) === 0 && tal(target, 340)) {
      era.set(`cflag:${target}:113`, 4); // 口内挿入フラグ
    }
  } else if (e === 1) {
    set(7, src(7));
    era.add(`exp:${player}:3`, 1);
    chara(target).dungeon.精液经验 = chara(target).dungeon.精液经验 + 3;
    era.print('射精');
    era.print('精液经验+3');
    era.set(`stain:${player}:2`, (era.get(`stain:${player}:2`) || 0) | 4);
    era.set('tflag:0', 1);
    if (Math.floor(Math.random() * 10) === 0 && tal(target, 340)) {
      era.set(`cflag:${target}:113`, 4);
    }
  }

  era.print(`${name_of('expname', 22)}+1`);
  chara(target).dungeon.口交经验 += 1;

  // 奴隷の口⇔調教者のＰの汚れが移动
  stain_exchange(target, 0, player, 2);

  // 侍奉精神Lv2+&&技巧Lv2+ → なめ取る
  if (abl(target, 16) >= 2 && abl(target, 12) >= 2) {
    era.set(`stain:${player}:2`, 2);
    if (e >= 1) {
      era.set('tflag:8', 1);
    }
  }

  await com_ejac_player_milk(b);

  // 初吻（TARGET 侧的第一次口内経験记录，与 com-caress.js 的
  // record_player_first_kiss（CFLAG:PLAYER:16）方向相反、槽位相同）
  if ((era.get(`cflag:${target}:16`) || 0) === -1) {
    era.set(`cflag:${target}:16`, 201);
    era.set('tflag:13', 1);
    era.set(`cstr:${target}:4`, chara_callname(player));
  }

  if (!tal(target, 122) && !tal(player, 122)) {
    era.print(`${name_of('expname', 40)}+7`);
    era.add(`exp:${target}:40`, 7);
  } else if (tal(target, 122) && tal(player, 122)) {
    era.print(`${name_of('expname', 41)}+7`);
    era.add(`exp:${target}:41`, 7);
  }

  if (!era_flag.assiplay && exp(target, 0) >= EXPLV[3]) {
    era.add('tflag:30', 1);
  }

  if (tal(player, 121)) {
    era.set(`source:${target}:13`, (era.get(`source:${target}:13`) || 0) / 2);
  }

  // 【2026-10-22 拍板 A】AM `COMF60_インサート総合.ERB:1666/1708` 的
  //   `Ｖ液体追加 += 100 * MIN(PALAM_LV(疼痛), 5)`（双頭振動棒PLAY 那一档）。
  add_v_liquid(target);

  era.set('tflag:100', 1);
  era.set('tflag:200', 2); // 屈服刻印２に相当

  return 1;
}

/** com81：拳交。 */
async function com81() {
  const target = era_flag.target;
  const player = era_flag.player;
  era.print('拳交');
  await train_message_b();

  era.set('tflag:19', 1); // 私处经验を伴うコマンドのフラグ

  lose(target, 0, 600);
  lose(target, 1, 300);
  const { src, set } = make_src_helpers(target);
  set(6, 1200);
  set(12, 1200);
  set(13, 1200);
  set(14, 1200);
  set(16, 1200);

  if (abl(target, 2) === 0) set(1, 2000);
  else if (abl(target, 2) === 1) set(1, 2500);
  else if (abl(target, 2) === 2) set(1, 3000);
  else if (abl(target, 2) === 3) set(1, 3300);
  else if (abl(target, 2) === 4) set(1, 3600);
  else set(1, 3800);

  if (tal(target, 99)) set(6, src(6) * 0.8); // 魁梧
  if (tal(target, 100)) set(6, src(6) * 2.0); // 小柄体形
  if (tal(target, 135)) set(6, src(6) * 4.0); // 未熟

  // ⚠ 2026-10-18 补（AM 对照核对）：AM `COMF141:22` 的 `SOURCE_SMPLAY, "拳交"`
  //   那一块账（達成感 / 情愛）本作整块没写 —— 魔王原作 `COMF81` 两槽皆无。
  apply_smplay_fist(target, set, true);

  if (!tal(target, 122) && !tal(player, 122)) {
    era.print(`${name_of('expname', 40)}+1`);
    era.add(`exp:${target}:40`, 1);
  } else if (tal(target, 122) && tal(player, 122)) {
    era.print(`${name_of('expname', 41)}+1`);
    era.add(`exp:${target}:41`, 1);
  }

  chara(target).dungeon.私处经验 += 25;
  era.print('私处经验+25');

  if (exp(target, 52) === 0) {
    chara(target).dungeon.异常经验 += 1;
    era.print('异常经验+1');
  }
  chara(target).dungeon.私处扩张经验 += 1;
  era.print('私处扩张经验+1');

  // 【2026-10-22 拍板 A】AM `COMF60:1708` 的 `Ｖ液体追加 += 100 * MIN(PALAM_LV(疼痛), 5)`
  //   （Ｖ拳交那一档）。
  add_v_liquid(target);

  return 1;
}

/** com82：肛门拳交。 */
async function com82() {
  const target = era_flag.target;
  era.print('肛门拳交');
  await train_message_b();

  const { src, set } = make_src_helpers(target);
  lose(target, 0, 600);
  lose(target, 1, 300);
  set(6, 1200);
  set(12, 1200);
  set(13, 1200);
  set(14, 1200);
  set(16, 1200);

  if (abl(target, 3) === 0) {
    set(2, 10);
    set(3, 10);
    set(13, 100);
  } else if (abl(target, 3) === 1) {
    set(2, 30);
    set(3, 30);
    set(13, 700);
  } else if (abl(target, 3) === 2) {
    set(2, 500);
    set(3, 100);
    set(13, 1500);
  } else if (abl(target, 3) === 3) {
    set(2, 1000);
    set(3, 200);
    set(13, 3000);
  } else if (abl(target, 3) === 4) {
    set(2, 1700);
    set(3, 450);
    set(13, 5000);
  } else {
    set(2, 2200);
    set(3, 750);
    set(13, 8000);
  }

  if (exp(target, 1) < EXPLV[1]) {
    set(2, src(2) * 0.1);
    set(6, 20000);
  } else if (exp(target, 1) < EXPLV[2]) {
    set(2, src(2) * 0.3);
    set(6, 12000);
  } else if (exp(target, 1) < EXPLV[3]) {
    set(2, src(2) * 0.5);
    set(6, 5000);
  } else if (exp(target, 1) < EXPLV[4]) {
    set(2, src(2) * 1.0);
    set(6, 1800);
  } else if (exp(target, 1) < EXPLV[5]) {
    set(2, src(2) * 1.4);
    set(6, 1000);
  } else {
    set(2, src(2) * 1.6);
    set(6, 600);
  }

  if (palam(target, 3) < PALAMLV[1]) {
    set(2, src(2) * 0.4);
    set(6, src(6) + 10000);
  } else if (palam(target, 3) < PALAMLV[2]) {
    set(2, src(2) * 0.8);
    set(6, src(6) + 3600);
  } else if (palam(target, 3) < PALAMLV[3]) {
    set(2, src(2) * 1.0);
    set(6, src(6) + 1200);
  } else if (palam(target, 3) < PALAMLV[4]) {
    set(2, src(2) * 1.4);
    set(6, src(6) + 200);
  } else {
    set(2, src(2) * 1.8);
    set(6, src(6) + 100);
  }

  if (palam(target, 5) < PALAMLV[1]) {
    set(2, src(2) * 0.6);
    set(13, src(13) * 0.6);
  } else if (palam(target, 5) < PALAMLV[2]) {
    set(2, src(2) * 0.8);
    set(13, src(13) * 0.8);
  } else if (palam(target, 5) < PALAMLV[3]) {
    set(2, src(2) * 1.0);
    set(13, src(13) * 1.0);
  } else if (palam(target, 5) < PALAMLV[4]) {
    set(2, src(2) * 1.2);
    set(13, src(13) * 1.2);
  } else {
    set(2, src(2) * 1.4);
    set(13, src(13) * 1.4);
  }

  if (tal(target, 99)) set(6, src(6) * 0.8);
  if (tal(target, 100)) set(6, src(6) * 2.0);
  if (tal(target, 135)) set(6, src(6) * 4.0);

  if (tal(target, 105)) {
    set(6, src(6) * 1.5);
    set(13, src(13) * 1.5);
    set(14, src(14) * 1.5);
  } else if (tal(target, 106)) {
    set(6, src(6) * 0.6);
    set(13, src(13) * 0.6);
    set(14, src(14) * 0.6);
  }

  if (exp(target, 0) === 0 && tal(target, 30)) {
    set(13, src(13) / 3);
  }

  // ⚠ 2026-10-18 补（AM 对照核对）：AM `COMF142:22` 的 `SOURCE_SMPLAY, "拳交"`
  //   那一块账里的 **達成感** 本作整块没写（魔王原作 `COMF82` 无 `SOURCE:5`）。
  //   情愛那一半是魔王原作数值（10/30/100/200/450/750）⇒ 按 2026-10-18 拍板不动，
  //   故 `write_love = false`。
  apply_smplay_fist(target, set, false);

  chara(target).dungeon.肛门经验 += 25;
  era.print('肛门经验+25');

  if (exp(target, 53) === 0) {
    chara(target).dungeon.异常经验 += 1;
    era.print('异常经验+1');
  }
  chara(target).dungeon.肛门扩张经验 += 1;
  era.print('肛门扩张经验+1');

  // 【2026-10-22 拍板 A】AM `COMF60:1747` 的
  //   `Ａ液体追加 += MAX((GET_PALAMLV(疼痛) + SIZE) * 100, 100)`（Ａ拳交；SIZE 取拳 = 3）。
  add_a_liquid(target, 3);

  return 1;
}

/** com83：两穴拳交。 */
async function com83() {
  const target = era_flag.target;
  era.print('双穴拳交');
  await train_message_b();

  era.set('tflag:19', 1);

  const { src, set } = make_src_helpers(target);
  lose(target, 0, 800);
  lose(target, 1, 500);
  set(6, 1800);
  set(10, 2800);
  set(11, 1500);
  set(12, 2500);
  set(13, 2500);
  set(14, 2500);
  set(16, 2500);

  if (abl(target, 2) === 0) {
    set(1, 40);
    set(3, 50);
  } else if (abl(target, 2) === 1) {
    set(1, 150);
    set(3, 150);
  } else if (abl(target, 2) === 2) {
    set(1, 400);
    set(3, 250);
  } else if (abl(target, 2) === 3) {
    set(1, 1000);
    set(3, 350);
  } else if (abl(target, 2) === 4) {
    set(1, 1700);
    set(3, 600);
  } else {
    set(1, 2200);
    set(3, 850);
  }

  if (abl(target, 3) === 0) {
    set(2, 10);
    set(3, 10);
    set(13, 100);
  } else if (abl(target, 3) === 1) {
    set(2, 30);
    set(13, 700);
  } else if (abl(target, 3) === 2) {
    set(2, 500);
    set(13, 1500);
  } else if (abl(target, 3) === 3) {
    set(2, 1000);
    set(13, 3000);
  } else if (abl(target, 3) === 4) {
    set(2, 1700);
    set(13, 5000);
  } else {
    set(2, 2200);
    set(13, 8000);
  }

  if (exp(target, 0) < EXPLV[1]) {
    set(1, src(1) * 0.2);
    set(6, src(6) + 20000);
    set(11, src(11) + 2000);
    if (!tal(era_flag.player, 122)) {
      chara(target).dungeon.异常经验 += 1;
      era.print(`${name_of('expname', 50)}+1`);
    }
  } else if (exp(target, 0) < EXPLV[2]) {
    set(1, src(1) * 0.6);
    set(6, src(6) + 300);
  } else if (exp(target, 0) < EXPLV[3]) {
    set(1, src(1) * 1.0);
    set(6, src(6) + 50);
  } else if (exp(target, 0) < EXPLV[4]) {
    set(1, src(1) * 1.2);
    set(6, src(6) + 10);
  } else if (exp(target, 0) < EXPLV[5]) {
    set(1, src(1) * 1.4);
    set(6, src(6) + 0);
  } else {
    set(1, src(1) * 1.6);
    set(6, 0);
  }

  if (exp(target, 1) < EXPLV[1]) {
    set(2, src(2) * 0.1);
    set(6, src(6) + 5000);
    set(11, src(11) + 1000);
  } else if (exp(target, 1) < EXPLV[2]) {
    set(2, src(2) * 0.3);
    set(6, src(6) + 2000);
    set(11, src(11) + 1000);
  } else if (exp(target, 1) < EXPLV[3]) {
    set(2, src(2) * 0.5);
    set(6, src(6) + 2000);
    set(11, src(11) + 1000);
  } else if (exp(target, 1) < EXPLV[4]) {
    set(2, src(2) * 1.0);
    set(6, src(6) + 2000);
    set(11, src(11) + 1000);
  } else if (exp(target, 1) < EXPLV[5]) {
    set(2, src(2) * 1.4);
    set(6, src(6) + 1000);
    set(11, src(11) + 200);
  } else {
    set(1, src(1) * 1.6);
    set(6, src(6) + 600);
  }

  if (palam(target, 3) < PALAMLV[1]) {
    set(1, src(1) * 0.2);
    set(2, src(2) * 0.2);
    set(11, src(11) + 1000);
    set(6, src(6) + 1900);
    set(6, src(6) * 9.0);
  } else if (palam(target, 3) < PALAMLV[2]) {
    set(1, src(1) * 0.6);
    set(2, src(2) * 0.4);
    set(11, src(11) + 800);
    set(6, src(6) + 1250);
    set(6, src(6) * 3.0);
  } else if (palam(target, 3) < PALAMLV[3]) {
    set(1, src(1) * 1.0);
    set(2, src(2) * 0.6);
    set(11, src(11) + 600);
    set(6, src(6) + 1000);
    set(6, src(6) * 1.5);
  } else if (palam(target, 3) < PALAMLV[4]) {
    set(1, src(1) * 1.3);
    set(2, src(2) * 1.0);
    set(11, src(11) + 200);
    set(6, src(6) + 200);
    set(6, src(6) * 0.3);
  } else {
    set(1, src(1) * 1.6);
    set(2, src(2) * 1.3);
    set(6, src(6) * 0.1);
  }

  if (palam(target, 5) < PALAMLV[1]) {
    set(1, src(1) * 0.6);
    set(2, src(2) * 0.6);
    set(13, src(13) * 0.6);
  } else if (palam(target, 5) < PALAMLV[2]) {
    set(1, src(1) * 0.8);
    set(2, src(2) * 0.8);
    set(13, src(13) * 0.8);
  } else if (palam(target, 5) < PALAMLV[3]) {
    set(1, src(1) * 1.0);
    set(2, src(2) * 1.0);
    set(13, src(13) * 1.0);
  } else if (palam(target, 5) < PALAMLV[4]) {
    set(1, src(1) * 1.2);
    set(2, src(2) * 1.2);
    set(13, src(13) * 1.2);
  } else {
    set(1, src(1) * 1.4);
    set(2, src(2) * 1.4);
    set(13, src(13) * 1.4);
  }

  if (abl(target, 10) === 0) {
    set(1, src(1) * 0.5);
    set(2, src(2) * 0.7);
    set(3, src(3) * 0.6);
    set(11, src(11) * 2.0);
  } else if (abl(target, 10) === 1) {
    set(1, src(1) * 0.8);
    set(2, src(2) * 0.9);
    set(3, src(3) * 0.8);
    set(11, src(11) * 1.2);
  } else if (abl(target, 10) === 2) {
    set(1, src(1) * 1.0);
    set(2, src(2) * 1.0);
    set(3, src(3) * 1.0);
    set(11, src(11) * 1.0);
  } else if (abl(target, 10) === 3) {
    set(1, src(1) * 1.2);
    set(2, src(2) * 1.1);
    set(3, src(3) * 1.2);
    set(11, src(11) * 0.6);
  } else if (abl(target, 10) === 4) {
    set(1, src(1) * 1.4);
    set(2, src(2) * 1.2);
    set(3, src(3) * 1.4);
    set(11, src(11) * 0.3);
  } else {
    set(1, src(1) * 1.7);
    set(2, src(2) * 1.3);
    set(3, src(3) * 1.6);
    set(11, src(11) * 0.1);
  }

  if (tal(target, 99)) set(6, src(6) * 0.8);
  if (tal(target, 100)) set(6, src(6) * 3.0);
  if (tal(target, 135)) set(6, src(6) * 4.0);

  if (tal(target, 105)) {
    set(6, src(6) * 1.5);
    set(11, src(11) * 1.5);
    set(13, src(13) * 1.5);
    set(14, src(14) * 1.5);
  } else if (tal(target, 106)) {
    set(6, src(6) * 0.6);
    set(11, src(11) * 0.6);
    set(13, src(13) * 0.6);
    set(14, src(14) * 0.6);
  }

  chara(target).dungeon.肛门经验 += 25;
  era.print('肛门经验+25');

  if (tal(target, 30)) {
    if (exp(target, 0) === 0) {
      set(3, src(3) * 0.6);
      set(11, src(11) * 5.0);
    } else {
      set(3, src(3) * 0.6);
      set(11, src(11) * 1.8);
    }
  } else if (tal(target, 31)) {
    if (exp(target, 0) === 0) {
      set(11, src(11) * 0.5);
    } else {
      set(11, src(11) * 0.3);
    }
  }

  chara(target).dungeon.私处经验 += 25;
  era.print('私处经验+25');

  if (exp(target, 52) === 0) {
    chara(target).dungeon.异常经验 += 1;
    era.print('异常经验+1');
  }
  chara(target).dungeon.私处扩张经验 += 1;
  era.print('私处扩张经验+1');

  if (exp(target, 53) === 0) {
    chara(target).dungeon.异常经验 += 1;
    era.print('异常经验+1');
  }
  chara(target).dungeon.肛门扩张经验 += 3;
  era.print('肛门扩张经验+3');

  // 【2026-10-22 拍板 A】两穴拳交：V 与 A 两条一起补
  //   （AM `:1666`/`:1708` 的 V 段 + `:1747` 的 A 段，拳 SIZE = 3）。
  add_v_liquid(target);
  add_a_liquid(target, 3);

  return 1;
}

/** com84：刺激G点。高级 COM，只经 8 号规则升格抵达。 */
async function com84() {
  const target = era_flag.target;
  const player = era_flag.player;

  era.print('刺激G点');
  era_flag.selectcom = 84; // 升格抵达时回填号位
  await train_message_b();

  const { src, set } = make_src_helpers(target);
  lose(target, 0, 50);
  lose(target, 1, 180);
  set(3, 300);
  set(7, 200);
  set(10, 500);
  set(12, 300);
  set(14, 400);
  set(15, 50);

  if (abl(target, 2) === 0) {
    set(1, 10);
    set(13, 20);
  } else if (abl(target, 2) === 1) {
    set(1, 150);
    set(13, 120);
  } else if (abl(target, 2) === 2) {
    set(1, 600);
    set(13, 500);
  } else if (abl(target, 2) === 3) {
    set(1, 1800);
    set(13, 1200);
  } else if (abl(target, 2) === 4) {
    set(1, 2400);
    set(13, 1800);
  } else {
    set(1, 3200);
    set(13, 2400);
  }

  if (exp(target, 0) < EXPLV[1]) {
    set(1, src(1) * 0.2);
    set(13, src(13) * 0.2);
    set(6, 150);
  } else if (exp(target, 0) < EXPLV[2]) {
    set(1, src(1) * 0.5);
    set(13, src(13) * 0.5);
    set(6, 80);
  } else if (exp(target, 0) < EXPLV[3]) {
    set(1, src(1) * 1.0);
    set(13, src(13) * 0.8);
    set(6, 80);
  } else if (exp(target, 0) < EXPLV[4]) {
    set(1, src(1) * 1.2);
    set(13, src(13) * 1.0);
    set(6, 0);
  } else if (exp(target, 0) < EXPLV[5]) {
    set(1, src(1) * 1.6);
    set(13, src(13) * 1.2);
    set(6, 0);
  } else {
    set(1, src(1) * 1.8);
    set(13, src(13) * 1.5);
    set(6, 0);
  }

  if (tal(target, 263)) set(1, src(1) * 1.5); // 小人体型

  if (palam(target, 3) < PALAMLV[1]) {
    set(1, src(1) * 0.1);
    set(6, src(6) + 2000);
    set(6, src(6) * 3.0);
  } else if (palam(target, 3) < PALAMLV[2]) {
    set(1, src(1) * 0.2);
    set(6, src(6) + 800);
    set(6, src(6) * 1.0);
  } else if (palam(target, 3) < PALAMLV[3]) {
    set(1, src(1) * 0.6);
    set(6, src(6) * 0.8);
  } else if (palam(target, 3) < PALAMLV[4]) {
    set(1, src(1) * 1.0);
    set(6, src(6) * 0.5);
  } else {
    set(1, src(1) * 2.0);
    set(6, src(6) * 0.1);
  }

  if (palam(target, 5) < PALAMLV[1]) {
    set(1, src(1) * 1.5);
    set(7, src(7) * 0.9);
    set(10, src(10) * 0.9);
  } else if (palam(target, 5) < PALAMLV[2]) {
    set(1, src(1) * 1.8);
    set(7, src(7) * 1.0);
    set(10, src(10) * 1.0);
  } else if (palam(target, 5) < PALAMLV[3]) {
    set(1, src(1) * 2.1);
    set(7, src(7) * 1.1);
    set(10, src(10) * 1.1);
  } else if (palam(target, 5) < PALAMLV[4]) {
    set(1, src(1) * 3.2);
    set(7, src(7) * 1.2);
    set(10, src(10) * 1.2);
  } else {
    set(1, src(1) * 4.3);
    set(7, src(7) * 1.3);
    set(10, src(10) * 1.3);
  }

  if (tal(target, 103)) {
    set(6, src(6) * 1.5);
    set(13, src(13) * 1.5);
    set(14, src(14) * 1.5);
  } else if (tal(target, 104)) {
    set(6, src(6) * 0.6);
    set(13, src(13) * 0.6);
    set(14, src(14) * 0.6);
  }

  if (exp(target, 0) === 0 && tal(target, 30)) {
    set(13, src(13) * 2.0);
  }

  chara(target).dungeon.私处经验 += 1;
  era.print('私处经验+1');

  if (!tal(target, 122) && !tal(player, 122)) {
    era.print(`${name_of('expname', 40)}+3`);
    era.add(`exp:${target}:40`, 3);
  } else if (tal(target, 122) && tal(player, 122)) {
    era.print(`${name_of('expname', 41)}+1`);
    era.add(`exp:${target}:41`, 1);
  }

  return 1;
}

/** com85：放尿。 */
async function com85() {
  const target = era_flag.target;
  const player = era_flag.player;

  let title = '';
  if (tequip(target, 53)) title += '公开';
  if (tequip(target, 54)) title += '野外';
  era.print(`${title}放尿`);
  await train_message_b();

  const { src, set } = make_src_helpers(target);
  lose(target, 0, 10);
  lose(target, 1, 200);
  set(14, 5000);
  set(5, 3000);

  if (palam(target, 5) < PALAMLV[1]) set(12, 1800);
  else if (palam(target, 5) < PALAMLV[2]) set(12, 1900);
  else if (palam(target, 5) < PALAMLV[3]) set(12, 2000);
  else if (palam(target, 5) < PALAMLV[4]) set(12, 2100);
  else set(12, 2200);

  if (abl(target, 17) === 0) {
    set(7, 0);
    set(13, 6000);
  } else if (abl(target, 17) === 1) {
    set(7, 30);
    set(13, 5000);
  } else if (abl(target, 17) === 2) {
    set(7, 100);
    set(13, 4000);
  } else if (abl(target, 17) === 3) {
    set(7, 300);
    set(13, 3000);
  } else if (abl(target, 17) === 4) {
    set(7, 500);
    set(13, 2000);
  } else {
    set(7, 1000);
    set(13, 1000);
  }

  if (abl(target, 21) === 0) {
    set(7, src(7) * 0.8);
    set(12, src(12) * 0.8);
    set(10, 100);
    set(11, 100);
  } else if (abl(target, 21) === 1) {
    set(7, src(7) * 1.0);
    set(12, src(12) * 1.0);
    set(10, 200);
    set(11, 300);
  } else if (abl(target, 21) === 2) {
    set(7, src(7) * 1.3);
    set(12, src(12) * 1.2);
    set(10, 400);
    set(11, 700);
  } else if (abl(target, 21) === 3) {
    set(7, src(7) * 1.4);
    set(12, src(12) * 1.4);
    set(10, 700);
    set(11, 1200);
  } else if (abl(target, 21) === 4) {
    set(7, src(7) * 1.7);
    set(12, src(12) * 1.5);
    set(10, 1100);
    set(11, 1800);
  } else {
    set(7, src(7) * 2.0);
    set(12, src(12) * 1.7);
    set(10, 1500);
    set(11, 2500);
  }

  if (tequip(target, 54)) {
    set(12, src(12) * 2.5);
    set(14, src(14) * 2.5);
  } else if (tequip(target, 57)) {
    set(12, src(12) * 1.5);
    set(14, src(14) * 1.5);
  } else if (tequip(target, 58)) {
    set(12, src(12) * 0.5);
    set(14, src(14) * 0.5);
  }

  let a = 100;
  if (exp(target, 31) < EXPLV[1]) a *= 3.0;
  else if (exp(target, 31) < EXPLV[2]) a *= 2.5;
  else if (exp(target, 31) < EXPLV[3]) a *= 2.0;
  else if (exp(target, 31) < EXPLV[4]) a *= 1.0;
  else if (exp(target, 31) < EXPLV[5]) a *= 0.8;
  else a *= 0.6;

  if (tal(target, 10)) a *= 1.2; // 胆怯
  if (tal(target, 11)) a *= 2.0; // 反抗心
  if (tal(target, 15)) a *= 2.0; // 高姿态
  if (tal(target, 17)) a *= 0.8; // 低姿态
  if (tal(target, 20)) a *= 1.5; // 克制
  if (tal(target, 22)) a *= 0.6; // 感情淡薄
  if (tal(target, 28)) a *= 0.8; // 爱表现
  if (tal(target, 32)) a *= 3.0; // 压抑
  if (tal(target, 34)) a *= 3.0; // 抵抗
  if (tal(target, 35)) a *= 3.5; // 害羞
  if (tal(target, 36)) a *= 0.5; // 不知羞耻

  if (tal(target, 89)) {
    // 露出狂
    set(7, src(7) + 500);
    set(12, src(12) * 1.5);
  }

  set(14, src(14) + a * 5);

  era.print(`${name_of('expname', 31)}+2`);
  chara(target).system.放尿经验 += 2;

  // 【2026-10-19 拍板 C3 甲】AM 的「放尿」还带两条**露出经验**
  //   （`TRAIN/SETFLAG_EXP.ERB:526-530`）：`EXP:露出経験 += 1` ·
  //   `SIF TALENT:男性 == 0 → EXP:Ｖ露出経験 += 1`
  //   ⇒ 本作沿用 AM 原号（本作空号）：露出经验 **110** / Ｖ露出经验 **111**（见 `yml/Exp.yml`）。
  //   ⚠ 上面那行 `放尿经验 += 2` 是**魔王原作数值**（`MW-ORIG/COMF85:177`）⇒ 按铁律 17 **不动**
  //     （工单 AM144 那条的「AM +1 / 本作 +2」属口径差异，不是缺件）。
  era.add(`exp:${target}:110`, 1);
  if (!tal(target, 122)) era.add(`exp:${target}:111`, 1);
  // 【2026-10-19 拍板 C3 甲】尿意清零（AM `COMF144_放尿.ERB:42` 的 `BASE:尿意 = 0`）。
  era.set(`base:${target}:11`, 0);

  era.set(`stain:${target}:2`, (era.get(`stain:${target}:2`) || 0) | 32);
  era.set(`stain:${target}:3`, (era.get(`stain:${target}:3`) || 0) | 32);

  era.set('tflag:200', 2); // 屈服刻印２に相当

  if (!tal(target, 122) && !tal(player, 122)) {
    era.print(`${name_of('expname', 40)}+1`);
    era.add(`exp:${target}:40`, 1);
  } else if (tal(target, 122) && tal(player, 122)) {
    era.print(`${name_of('expname', 41)}+1`);
    era.add(`exp:${target}:41`, 1);
  }

  if (tequip(target, 90)) {
    era.add('t:0', 1);
  }

  await soiling_cloth_no1(target);

  if (tequip(target, 22)) {
    chara(target).system.利尿剂 = 0;
  }

  return 1;
}

/** com87：穿环。跨 train_message_b 存活的部位
 * 位域 P（com-caress.js order_state 同款存活态；模块抽出见 piercing-state.js）。 */

const PIERCING_BITS = [1, 2, 4, 8, 16, 32, 64];
const PIERCING_INSTALL_V = {
  1: 36,
  2: 30,
  4: 40,
  8: 44,
  16: 36,
  32: 34,
  64: 32,
};

function piercing_status_line(target) {
  const worn = era.get(`cflag:${target}:7`) || 0;
  let line = `${chara_callname(target)}现在，`;
  if (worn & 1) line += '乳头';
  if (worn & 2) line += '肚脐 ';
  if (worn & 4) line += '左右阴唇 ';
  if (worn & 8)
    line += tal(target, 121) || tal(target, 122) ? '阴茎 ' : '阴蒂 ';
  if (worn & 16) line += '舌头 ';
  if (worn & 32) line += '嘴唇';
  if (worn & 64) line += '鼻子';
  era.print(line);
  era.print(worn === 0 ? '没有被装环。' : '被装上了环。');
  const stock = era.get('item:34') || 0;
  era.print(stock ? `手上有${stock}个环。` : '手上没有环。');
}

/** com87 判定段：装/取选择后返回 P（0 = 玩家取消） */
async function piercing_choose_part() {
  const target = era_flag.target;
  for (;;) {
    piercing_status_line(target);
    const worn = era.get(`cflag:${target}:7`) || 0;
    const stock = era.get('item:34') || 0;
    if (stock && PIERCING_BITS.some((bit) => (worn & bit) === 0)) {
      era.printButton('- 装上环', 0);
    }
    if (PIERCING_BITS.some((bit) => (worn & bit) !== 0)) {
      era.printButton('- 取下环', 1);
    }
    era.printButton('- 放弃', 10);
    const choice = await era.input();
    if (choice === 0 && stock) {
      era.print('在哪里装上环？');
      if ((worn & 1) === 0 && stock >= 2) {
        era.printButton('- 乳头(2个消费)', 0);
      }
      if ((worn & 2) === 0) era.printButton('- 肚脐', 1);
      if ((worn & 4) === 0 && !tal(target, 122) && stock >= 2) {
        era.printButton('- 左右阴唇(2个消费)', 2);
      }
      if ((worn & 8) === 0) {
        era.printButton(
          tal(target, 121) || tal(target, 122) ? '- 阴茎' : '- 阴蒂',
          3,
        );
      }
      if ((worn & 16) === 0) era.printButton('- 舌头', 4);
      if ((worn & 32) === 0) era.printButton('- 嘴唇', 5);
      if ((worn & 64) === 0) era.printButton('- 鼻子', 6);
      era.printButton('- 算了', 10);
      const sub = await era.input();
      if (sub === 10) return 0;
      if ((sub === 0 || sub === 2) && stock < 2) continue;
      if (sub < 0 || sub > 6) continue;
      if (sub === 2 && tal(target, 122)) continue;
      return [1, 2, 4, 8, 16, 32, 64][sub];
    }
    if (choice === 1 && worn !== 0) {
      era.print('要拿下哪里的环？');
      if (worn & 1) era.printButton('- 乳头', 0);
      if (worn & 2) era.printButton('- 肚脐', 1);
      if (worn & 4 && !tal(target, 122)) era.printButton('- 左右阴唇', 2);
      if (worn & 8) {
        era.printButton(
          tal(target, 121) || tal(target, 122) ? '- 阴茎' : '- 阴蒂',
          3,
        );
      }
      if (worn & 16) era.printButton('- 舌头', 4);
      if (worn & 32) era.printButton('- 嘴唇', 5);
      if (worn & 64) era.printButton('- 鼻子', 6);
      era.printButton('- 算了', 10);
      const sub = await era.input();
      if (sub === 10) return 0;
      if (sub < 0 || sub > 6) continue;
      if (sub === 2 && tal(target, 122)) continue;
      return [1, 2, 4, 8, 16, 32, 64][sub];
    }
    if (choice === 10) return 0;
  }
}

async function com87() {
  const target = era_flag.target;
  const player = era_flag.player;
  era.print('穿环');

  const p = await piercing_choose_part();
  if (p === 0) return 0;

  const worn = era.get(`cflag:${target}:7`) || 0;
  const auto_success = tequip(target, 44) || (worn & p) !== 0; // 绳子/取下即自動成功

  if (!auto_success) {
    let a = 0;
    let s = 0;
    const { a: order_a, s: order_s, parts } = await com_order(0, 0);
    a = order_a;
    s = order_s;
    const plus = () => {
      if (s) parts.push(' + ');
    };
    const minus = () => parts.push(' - ');

    if (abl(target, 11)) {
      plus();
      a += abl(target, 11) * 3;
      parts.push(
        `${name_of('ablname', 11)}LV${abl(target, 11)}(${abl(target, 11) * 3})`,
      );
      s = 1;
    }
    if (abl(target, 21)) {
      plus();
      a += abl(target, 21) * 4;
      parts.push(
        `${name_of('ablname', 21)}LV${abl(target, 21)}(${abl(target, 21) * 4})`,
      );
      s = 1;
    }
    if ((era.get(`mark:${target}:1`) || 0) > 0) {
      const mark1 = era.get(`mark:${target}:1`) || 0;
      plus();
      a += mark1 * 3;
      parts.push(`${name_of('markname', 1)}LV${mark1}(${mark1 * 3})`);
      s = 1;
    }
    const l =
      palam(target, 5) < PALAMLV[1]
        ? 0
        : palam(target, 5) < PALAMLV[2]
          ? 1
          : palam(target, 5) < PALAMLV[3]
            ? 2
            : palam(target, 5) < PALAMLV[4]
              ? 3
              : palam(target, 5) < PALAMLV[5]
                ? 4
                : 5;
    if (l) {
      plus();
      a += l * 3;
      parts.push(`${name_of('palamname', 5)}LV${l}(${l * 3})`);
      s = 1;
    }
    if (tal(target, 23)) {
      minus();
      a -= 3;
      parts.push(`${name_of('talentname', 23)}(3)`);
      s = 1;
    }
    if (tal(target, 24)) {
      minus();
      a -= 3;
      parts.push(`${name_of('talentname', 24)}(3)`);
      s = 1;
    }
    if (tal(target, 40)) {
      minus();
      a -= 3;
      parts.push(`${name_of('talentname', 40)}(3)`);
      s = 1;
    }
    if (tal(target, 41)) {
      plus();
      a += 3;
      parts.push(`${name_of('talentname', 41)}(3)`);
      s = 1;
    }
    if (tal(target, 85) && !era_flag.assiplay) {
      plus();
      a += 5;
      parts.push(`${name_of('talentname', 85)}(5)`);
      s = 1;
    }
    if (tequip(target, 21)) {
      plus();
      a += 8;
      parts.push(`${name_of('itemname', 26)}(8)`);
      s = 1;
    }
    if (tal(target, 88)) {
      plus();
      a += 10;
      parts.push(`${name_of('talentname', 89)}(10)`);
      s = 1;
    }

    const v = PIERCING_INSTALL_V[p];
    push_judge_tail(parts, a, v);
    era.print(parts.join(''));
    await era.waitAnyKey();
    if (a < v) {
      era.print('激烈的抵抗，没能装上。');
      await era.waitAnyKey();
      return 0;
    }
  }

  const before7 = era.get(`cflag:${target}:7`) || 0;
  piercing_state.p = p;
  piercing_state.cid = target;
  piercing_state.removing = (before7 & p) !== 0;
  piercing_state.reinsert = !piercing_state.removing && (before7 & (p * 128)) !== 0;
  piercing_state.wornCount = count_worn_piercings(target);
  await train_message_b();

  const { src, set } = make_src_helpers(target);
  lose(target, 0, 50);
  lose(target, 1, 100);

  if (p === 1) stain_exchange(target, 5, player, 1);
  else if (p === 4) stain_exchange(target, 3, player, 1);
  else if (p === 8) stain_exchange(target, 3, player, 1);
  else if (p === 16) stain_exchange(target, 0, player, 1);
  else if (p === 32) stain_exchange(target, 0, player, 1);

  set(6, 3000);
  set(13, 1000);
  set(14, 3000);

  if (p === 1) {
    lose(target, 0, 50);
    set(6, src(6) + 4000);
    set(13, src(13) + 9000);
    set(14, src(14) + 12000);
  } else if (p === 4) {
    lose(target, 0, 50);
    lose(target, 1, 50);
    set(6, src(6) + 2000);
    set(13, src(13) + 9000);
    set(14, src(14) + 12000);
  } else if (p === 8) {
    lose(target, 0, 50);
    lose(target, 1, 50);
    set(6, src(6) + 6000);
    set(13, src(13) + 9000);
    set(14, src(14) + 17000);
  } else if (p === 16) {
    lose(target, 0, 50);
    set(6, src(6) + 4000);
    set(13, src(13) + 2000);
  } else if (p === 32) {
    lose(target, 0, 40);
    set(6, src(6) + 3000);
    set(13, src(13) + 1500);
  } else if (p === 64) {
    lose(target, 0, 20);
  }

  if (abl(target, 21) === 0) {
    set(13, src(13) * 1.0);
    set(14, src(14) * 1.0);
  } else if (abl(target, 21) === 1) {
    set(13, src(13) * 1.2);
    set(14, src(14) * 0.9);
  } else if (abl(target, 21) === 2) {
    set(13, src(13) * 1.4);
    set(14, src(14) * 0.8);
  } else if (abl(target, 21) === 3) {
    set(13, src(13) * 1.6);
    set(14, src(14) * 0.5);
  } else if (abl(target, 21) === 4) {
    set(13, src(13) * 1.8);
    set(14, src(14) * 0.3);
  } else {
    set(13, src(13) * 2.0);
    set(14, src(14) * 0.1);
  }

  if (abl(target, 17) === 2) set(14, src(14) * 0.9);
  else if (abl(target, 17) === 3) set(14, src(14) * 0.8);
  else if (abl(target, 17) === 4) set(14, src(14) * 0.7);
  else if (abl(target, 17) >= 5) set(14, src(14) * 0.6);

  if (tequip(target, 21)) set(6, src(6) * 0.05); // 幸福草
  if (tequip(target, 53)) {
    set(13, src(13) * 1.5);
    set(14, src(14) * 1.5);
  }

  const cflag7 = era.get(`cflag:${target}:7`) || 0;
  if (cflag7 & (p * 128)) {
    // 过去装着经验：痛み減
    set(6, src(6) * 0.3);
    set(13, src(13) * 0.2);
    set(14, src(14) * 0.5);
  }

  if (cflag7 & p) {
    // 外す際にはダメージもパラメータ増減も無
    lose(target, 0, -(era.get(`deltabase:${target}:0`) || 0)); // 归零（去掉上面已累计的负值）
    era.set(`deltabase:${target}:0`, 0);
    era.set(`deltabase:${target}:1`, 0);
    set(6, 0);
    set(13, 0);
    set(14, 0);
  }

  if (cflag7 === 0 && p !== 2) {
    chara(target).dungeon.异常经验 += 1;
    era.print('异常经验+1');
  }

  if (cflag7 & p) {
    era.set(`cflag:${target}:7`, cflag7 - p);
  } else {
    era.set(`cflag:${target}:7`, cflag7 | p | (p * 128));
    era.add('item:34', -1);
    if (p === 1 || p === 4) {
      era.add('item:34', -1);
    }
  }
  piercing_state.wornCount = count_worn_piercings(target);

  return 1;
}

/** com88：使役魔兽 PLAY 开关。*/
async function com88() {
  const target = era_flag.target;
  era.print('驱使魔兽PLAY');
  const inum = era.get(`cflag:${target}:570`) || 0;
  monster_data(inum, 3, target, -1);
  await train_message_b();

  if (tequip(target, 88)) {
    era.set(`tequip:${target}:88`, 0);
  } else {
    era.set(`tequip:${target}:88`, 1);
  }
  era.set('t:0', 0);
  return 1;
}

/** com89：兽奸 PLAY 开关。 */
async function com89() {
  era.print('兽奸PLAY');
  await train_message_b();

  const target = era_flag.target;
  if (tequip(target, 89)) {
    era.set(`tequip:${target}:89`, 0);
  } else {
    era.set(`tequip:${target}:89`, 1);
  }
  era.set('t:0', 0);
  return 1;
}

/**
 * equip_com88：使役魔兽 PLAY 中的持续效果。
 *
 * EQUIP_COM_CHAIN 的 `[88, 88]` 消费点（source-check 结算的 SIF 链）。
 *
 * **没有原作可抄。** 原版号段跳过 88、`EQUIP_COM` 分派链无 88、全树
 * `COM88`/`EQUIP_COM88` 零命中 —— 88（使役魔兽PLAY）是本移植在空号上
 * 新增的指令（`yml/TrainCommand.yml:154`）。本函数的**数值是移植侧的设计**，
 * 不是对原版的转写；轴与量级依据如下。
 *
 * == 设计轴：从属怪物自身的等级 ==
 *
 * 取 `MONSTER_DATABASE[CFLAG:570].等级`（该表 59 个条目的等级实测 1–30，
 * 1–9 密集、15 与 30 稀有）。选它是因为**使役的本质是「你的怪物替你上场」**
 * ——培养出更强的从属怪物就该有更强的效果，这条上升曲线正是该机制的回报。
 * 这与 `equip_com89` 的轴**有意相反**：89 按对象自身的兽奸经验（EXP:56）
 * 缩放，且越熟练单次冲击越小（400→10）。
 *
 * == 量级对齐 equip_com89，避免两个魔物玩法失衡 ==
 *
 *   本函数  A ∈ [90, 620]   B ∈ [350, 2800]
 *   89      A ∈ [2, 600]    B ∈ [10, 3000]   （A/B 基准 × ABL:39 倍率 0.2–1.5）
 *
 * == 与 89 的关系 ==
 *
 * 两者互斥（`able88` 挡 89、`able89` 挡 88），所以 `EQUIP_COM_CHAIN` 里
 * 谁在前不影响交互；本函数排在 89 前只为归组。经验轴共用 EXP:56
 * （同属魔物玩法），注意 89 的 A/B 随 EXP:56 上升而**下降**，故刷 88
 * 不会让 89 变强，不构成叠加收益。
 *
 * 有意不做的两件（本函数只做"持续增益"这一层）：
 *   - **不写 `t:0`**：89 用 `t:0` 承载经验累加基数 T，但 `t:0` 同时是
 *     `seiin.js` 的「口内射精次数」承载位，语义重叠有风险；这里直接
 *     `EXP:56 += 1`，绕开该槽。
 *   - **不做射精/污垢结算**：89 有一大段 `BASE:MASTER:4` 射精检查与按
 *     SELECTCOM 的 STAIN 位；88 没有原作依据可抄，不臆造，留给后续需要时再加。
 *
 * @returns {Promise<number>} 恒 1
 */
async function equip_com88() {
  const target = era_flag.target;
  era.print('<使役魔兽PLAY中>');

  // 从属怪物等级 → (气力消耗 A, 不洁/逃离增益 B)
  const inum = era.get(`cflag:${target}:570`) || 0;
  const row = MONSTER_DATABASE[inum];
  const mlv = row && typeof row.等级 === 'number' ? row.等级 : 0;

  let a;
  let b;
  if (mlv <= 2) {
    a = 90;
    b = 350;
  } else if (mlv <= 4) {
    a = 150;
    b = 650;
  } else if (mlv <= 6) {
    a = 230;
    b = 1050;
  } else if (mlv <= 8) {
    a = 330;
    b = 1500;
  } else if (mlv <= 14) {
    a = 460;
    b = 2100;
  } else {
    a = 620;
    b = 2800;
  }

  // 对象的顺从（ABL:10）：越顺从越能接受魔物 → 增益放大；成瘾追加按同档给。
  // 倍率一律走**整数分子 / 1000**（而非 0.4 / 1.4 这类浮点）——否则
  // 350 × 1.4 = 489.9999… 会被 floor 成 489 的漂移。
  const jun = abl(target, 10);
  let num = 1000;
  if (jun === 0) num = 400;
  else if (jun === 1) num = 600;
  else if (jun === 2) num = 800;
  else if (jun === 4) num = 1200;
  else if (jun >= 5) num = 1400;

  let addict = 0;
  if (jun === 1) addict = 100;
  else if (jun === 2) addict = 400;
  else if (jun === 3) addict = 1200;
  else if (jun === 4) addict = 3000;
  else if (jun >= 5) addict = 5000;

  // 素质修正：22 与 equip_com89 同向；124/136 是使役特有的方向。
  // 逐项乘进同一个整数分子，最后一次性 floor
  if (tal(target, 22)) num = (num * 600) / 1000; // 感情淡薄 ×0.6
  if (tal(target, 124)) num = (num * 1200) / 1000; // 动物耳朵 ×1.2（89 在增益段是减半，方向相反）
  if (tal(target, 136)) num = (num * 1500) / 1000; // 牝犬 ×1.5
  b = Math.floor((b * num) / 1000);

  // 屈从（SOURCE:13）是被魔物役使的核心快感；牝犬再放大
  const docility = tal(target, 136) ? 3.0 : 2.0;

  const { src, set } = make_src_helpers(target);
  lose(target, 1, Math.floor(a)); // 气力
  set(8, src(8) + Math.floor(b)); // 不洁
  set(14, src(14) + Math.floor(b)); // 逃离
  if (addict) set(7, src(7) + addict); // 成瘾追加
  set(13, Math.floor(src(13) * docility)); // 屈从
  set(0, Math.floor((src(0) * 12) / 10)); // 阴核快感 ×1.2
  set(2, Math.floor((src(2) * 12) / 10)); // 肛门快感 ×1.2
  set(17, Math.floor((src(17) * 12) / 10)); // 乳房快感 ×1.2

  // 经验：与 89 共用兽奸经验轴（同属魔物玩法），平给 1（无原作可按动作分档）
  era.print('兽奸经验+1');
  era.add(`exp:${target}:56`, 1);

  return 1;
}

/**
 * equip_com89：兽奸 PLAY 中的持续效果。
 * EQUIP_COM_CHAIN 的 [89, 89] 消费点（source-check 结算的 SIF 链），本族工单实现。
 */
async function equip_com89() {
  const target = era_flag.target;
  era.print('<兽奸PLAY中>');
  era.set('t:0', 1); // T = 1（本轮兽奸经验累加起点，随后 T+=N 累加、EXP:56 += T 收尾）

  let a;
  let b;
  if (exp(target, 56) < EXPLV[1]) {
    a = 400;
    b = 2000;
  } else if (exp(target, 56) < EXPLV[2]) {
    a = 200;
    b = 1000;
  } else if (exp(target, 56) < EXPLV[3]) {
    a = 100;
    b = 500;
  } else if (exp(target, 56) < EXPLV[4]) {
    a = 50;
    b = 200;
  } else if (exp(target, 56) < EXPLV[5]) {
    a = 20;
    b = 100;
  } else {
    a = 10;
    b = 50;
  }

  const { src, set } = make_src_helpers(target);
  if (abl(target, 39) === 0) {
    a *= 1.5;
    b *= 1.5;
  } else if (abl(target, 39) === 1) {
    set(7, src(7) + 100);
  } else if (abl(target, 39) === 2) {
    a *= 0.8;
    b *= 0.8;
    set(7, src(7) + 400);
  } else if (abl(target, 39) === 3) {
    a *= 0.6;
    b *= 0.6;
    set(7, src(7) + 1200);
  } else if (abl(target, 39) === 4) {
    a *= 0.4;
    b *= 0.4;
    set(7, src(7) + 3000);
  } else {
    a *= 0.2;
    b *= 0.2;
    set(7, src(7) + 5000);
  }

  if (tal(target, 22)) b *= 0.6; // 感情淡薄
  if (tal(target, 124)) b *= 0.5; // 动物耳朵
  if (tal(target, 136)) {
    a *= 0.2;
    b *= 0.2;
  } // 牝犬

  lose(target, 1, a);
  set(8, src(8) + b);
  set(14, src(14) + b);
  set(10, src(10) + 200);
  set(0, src(0) * 1.5);
  set(2, src(2) * 1.5);
  set(17, src(17) * 1.5);
  set(6, src(6) * 1.5);
  set(13, src(13) * 3.0);

  if (tal(target, 124)) {
    set(13, src(13) / 2);
  }
  if (tal(target, 136)) {
    set(3, src(3) * 1.2);
    set(4, src(4) * 1.2);
    set(5, src(5) * 1.2);
    set(7, src(7) * 2.0);
    set(10, src(10) * 3.0);
  }

  const com = era_flag.selectcom;
  if (com === 21 || com === 27 || com === 37) {
    set(14, src(14) * 2.0);
  }

  if (exp(target, 56) === 0) {
    chara(target).dungeon.异常经验 += 1;
    era.print('异常经验+1');
  }

  // —— 射精チェック ——
  const player_master = 0; // MASTER 恒为 0（CONTEXT.md）
  // GOTO END_EJAC 命中时 E 无新赋值（读到从未刷新的全局）；ere 侧按其
  // 唯一可合理代入的默认值 0（COM80 头注同类处理），下方汚れ/TFLAG:16 与
  // T 收尾在两条路径都执行（$END_EJAC 之后是共同尾段，挪到 if 外）
  let e = 0;
  if ((era.get(`maxbase:${player_master}:4`) || 0) !== 0) {
    let ejacb = 0;
    if (abl(target, 12) === 0) ejacb = 450;
    else if (abl(target, 12) === 1) ejacb = 1000;
    else if (abl(target, 12) === 2) ejacb = 1600;
    else if (abl(target, 12) === 3) ejacb = 2200;
    else if (abl(target, 12) === 4) ejacb = 2700;
    else ejacb = 3200;

    if (abl(target, 10) === 0) ejacb *= 0.3;
    else if (abl(target, 10) === 1) ejacb *= 0.5;
    else if (abl(target, 10) === 2) ejacb *= 0.7;
    else if (abl(target, 10) === 3) ejacb *= 1.0;
    else if (abl(target, 10) === 4) ejacb *= 1.2;
    else ejacb *= 1.3;

    if (abl(target, 39) === 0) ejacb *= 1.0;
    else if (abl(target, 39) === 1) ejacb *= 1.2;
    else if (abl(target, 39) === 2) ejacb *= 1.8;
    else if (abl(target, 39) === 3) ejacb *= 2.6;
    else if (abl(target, 39) === 4) ejacb *= 4.0;
    else ejacb *= 5.0;

    if (palam(target, 5) < PALAMLV[1]) ejacb *= 1.0;
    else if (palam(target, 5) < PALAMLV[2]) ejacb *= 1.1;
    else if (palam(target, 5) < PALAMLV[3]) ejacb *= 1.2;
    else if (palam(target, 5) < PALAMLV[4]) ejacb *= 1.3;
    else if (palam(target, 5) < PALAMLV[5]) ejacb *= 1.4;
    else ejacb *= 1.5;

    if (tal(target, 124)) ejacb *= 1.2;
    if (tal(target, 136)) ejacb *= 2.0;

    if (com === 6) {
      ejacb = 0;
      era.add('t:0', 2);
    } else if (com === 21) {
      ejacb *= 1.0;
      era.add('t:0', 2);
    } else if (com === 27) {
      ejacb *= 1.5;
      era.add('t:0', 2);
    } else if (com === 30) {
      ejacb *= 0.8;
      era.add('t:0', 1);
    } else if (com === 31) {
      ejacb *= 1.2;
      era.add('t:0', 2);
    } else if (com === 34) {
      ejacb *= 1.5;
      era.add('t:0', 3);
    } else {
      ejacb = 0;
    }

    e = settle_ejaculation_gauge(player_master, ejacb, 4);

    if (e) {
      set(4, src(4) * 3.0);
      if (abl(target, 32) === 0) {
        set(7, 0);
        set(5, src(5) * 2.0);
        set(13, src(13) * 2.0);
      } else if (abl(target, 32) === 1) {
        set(7, 200);
        set(5, src(5) * 2.5);
        set(13, src(13) * 1.6);
      } else if (abl(target, 32) === 2) {
        set(7, 500);
        set(5, src(5) * 3.0);
        set(13, src(13) * 1.0);
      } else if (abl(target, 32) === 3) {
        set(7, 1200);
        set(5, src(5) * 4.5);
        set(13, src(13) * 0.7);
      } else if (abl(target, 32) === 4) {
        set(7, 2500);
        set(5, src(5) * 6.0);
        set(13, src(13) * 0.4);
      } else {
        set(7, 5000);
        set(5, src(5) * 8.0);
        set(13, src(13) * 0.1);
      }
    }

    if (e === 2) {
      chara(target).dungeon.精液经验 += 3;
      era.print('兽奸大量射精');
      era.print('精液经验+3');
      era.add('t:0', 5);
      if (com === 21 || com === 34) era.set('tflag:38', 2);
    } else if (e === 1) {
      chara(target).dungeon.精液经验 += 1;
      era.print('兽奸射精');
      era.print('精液经验+1');
      era.add('t:0', 2);
      if (com === 21 || com === 34) era.set('tflag:38', 1);
    }

    if (e) {
      era.print('（善恶值减少：-1）');
      await era.waitAnyKey();
      karma(target, -1);
    }
  }

  // —— 汚れ与 T 收尾（$END_EJAC 之后的共同尾段，GOTO 命中时也执行）——
  if (com === 21)
    era.set(`stain:${target}:3`, (era.get(`stain:${target}:3`) || 0) | 2);
  if (com === 27)
    era.set(`stain:${target}:4`, (era.get(`stain:${target}:4`) || 0) | 2);
  if (com === 30)
    era.set(`stain:${target}:1`, (era.get(`stain:${target}:1`) || 0) | 2);
  if (com === 31)
    era.set(`stain:${target}:0`, (era.get(`stain:${target}:0`) || 0) | 2);
  if (com === 37)
    era.set(`stain:${target}:0`, (era.get(`stain:${target}:0`) || 0) | 8);
  if (com === 21 && e > 0)
    era.set(`stain:${target}:3`, (era.get(`stain:${target}:3`) || 0) | 4);
  if (com === 27 && e > 0)
    era.set(`stain:${target}:4`, (era.get(`stain:${target}:4`) || 0) | 4);
  if (com === 30 && e > 0)
    era.set(`stain:${target}:1`, (era.get(`stain:${target}:1`) || 0) | 4);
  if (com === 31 && e > 0)
    era.set(`stain:${target}:0`, (era.get(`stain:${target}:0`) || 0) | 4);

  game.event.犬射精或处刑口上 = e;
  const t_final = era.get('t:0') || 0;
  era.print(`兽奸经验+${t_final}`);
  chara(target).dungeon.兽奸经验 += t_final;
  era.set('t:0', 0);

  if (tal(target, 0) && (era.get('tflag:19') || 0) && !tal(target, 124)) {
    chara(target).dungeon.异常经验 += 2;
    era.print('异常经验+2');
  }

  if (com === 30) {
    era.set('tflag:200', 2);
  } else if ([31, 21, 27, 34, 37].includes(com)) {
    era.set('tflag:200', 3);
  }

  return 1;
}

/** com90：乳内插入。 */
async function com90() {
  const target = era_flag.target;
  if (!(await confirm_condom())) return 0;

  era.print('乳房插入');
  await train_message_b(); // 无 SELECTCOM==90 分支，真实无输出

  era.set(`cflag:${target}:113`, 1); // 乳房挿入フラグ
  await com_ejac_player_sex();

  const { src, set } = make_src_helpers(target);
  lose(target, 0, 50);
  lose(target, 1, 100);
  set(12, 400);

  if (abl(target, 1) === 0) {
    set(17, 40);
    set(3, 150);
  } else if (abl(target, 1) === 1) {
    set(17, 150);
    set(3, 250);
  } else if (abl(target, 1) === 2) {
    set(17, 400);
    set(3, 350);
  } else if (abl(target, 1) === 3) {
    set(17, 1000);
    set(3, 500);
  } else if (abl(target, 1) === 4) {
    set(17, 1700);
    set(3, 700);
  } else {
    set(17, 2200);
    set(3, 1000);
  }

  if (exp(target, 35) < EXPLV[1]) {
    set(17, src(17) * 0.2);
    set(6, 5500);
  } else if (exp(target, 35) < EXPLV[2]) {
    set(17, src(17) * 0.6);
    set(6, 300);
  } else if (exp(target, 35) < EXPLV[3]) {
    set(17, src(17) * 1.0);
    set(6, 50);
  } else if (exp(target, 35) < EXPLV[4]) {
    set(17, src(17) * 1.2);
    set(6, 10);
  } else if (exp(target, 35) < EXPLV[5]) {
    set(17, src(17) * 1.3);
    set(6, 0);
  } else {
    set(17, src(17) * 1.8);
    set(6, 0);
  }

  if (palam(target, 3) < PALAMLV[1]) {
    set(17, src(17) * 0.1);
    set(6, src(6) + 1000);
    set(6, src(6) * 3.0);
  } else if (palam(target, 3) < PALAMLV[2]) {
    set(17, src(17) * 0.4);
    set(6, src(6) + 300);
    set(6, src(6) * 1.0);
  } else if (palam(target, 3) < PALAMLV[3]) {
    set(17, src(17) * 1.0);
    set(6, src(6) * 0.5);
  } else if (palam(target, 3) < PALAMLV[4]) {
    set(17, src(17) * 1.4);
    set(6, src(6) * 0.2);
  } else {
    set(17, src(17) * 1.8);
    set(6, src(6) * 0.1);
  }

  if (era_flag.assiplay && tal(era_flag.assi, 121)) {
    set(17, src(17) * 2.5);
  }

  if (tal(target, 99)) set(6, src(6) * 0.8); // 大柄
  if (tal(target, 100)) set(6, src(6) * 2.0); // 小柄体形
  if (tal(target, 135)) set(6, src(6) * 4.0); // 未熟

  if (palam(target, 5) < PALAMLV[1]) {
    set(17, src(17) * 0.6);
    set(3, src(3) * 0.3);
  } else if (palam(target, 5) < PALAMLV[2]) {
    set(17, src(17) * 0.8);
    set(3, src(3) * 0.6);
  } else if (palam(target, 5) < PALAMLV[3]) {
    set(17, src(17) * 1.0);
    set(3, src(3) * 1.0);
  } else if (palam(target, 5) < PALAMLV[4]) {
    set(17, src(17) * 1.2);
    set(3, src(3) * 1.5);
  } else {
    set(17, src(17) * 1.5);
    set(3, src(3) * 1.8);
  }

  if (abl(target, 10) === 0) {
    set(17, src(17) * 0.5);
    set(3, src(3) * 0.6);
    set(15, src(15) * 2.0);
  } else if (abl(target, 10) === 1) {
    set(17, src(17) * 0.8);
    set(3, src(3) * 0.8);
    set(15, src(15) * 1.5);
  } else if (abl(target, 10) === 2) {
    set(17, src(17) * 1.0);
    set(3, src(3) * 1.0);
    set(15, src(15) * 1.0);
  } else if (abl(target, 10) === 3) {
    set(17, src(17) * 1.3);
    set(3, src(3) * 1.2);
    set(15, src(15) * 0.8);
  } else if (abl(target, 10) === 4) {
    set(17, src(17) * 1.6);
    set(3, src(3) * 1.4);
    set(15, src(15) * 0.6);
  } else {
    set(17, src(17) * 2.0);
    set(3, src(3) * 1.6);
    set(15, src(15) * 0.3);
  }

  await com_after_extra_sex();

  return 1;
}

// ============================================================
// get_adv_com 的 80 号升格规则
// ============================================================

/**
 * 80 号规则：强制口交 → 3P（64，J15 助手族）。TFLAG:42 先清 0，
 * 命中「上回合是 3P」或「调教者切换 && 上回合是正常/背后/背后肛交/3P」时
 * 升格。**64 号可用性检查已实现**（`able64`，com-assistant.js:753，注册于
 * 同文件 :2610）——此处的 `whenMissing: 0` 现在只是防御性兜底，不再承担
 * 「64 未实现」的语义。（原注释写「64 号可用性检查未实现时按缺失语义处理」，
 * 已过期，本条订正。）
 */
adv_com_family.register(80, async () => {
  era.set('tflag:42', 0);
  const prev = era_flag.prevcom;
  if (prev === 64) {
    if ((await com_able_family.call(64, { whenMissing: 0 })) === 1) {
      era.set('tflag:42', 1);
      return 64;
    }
    return 80;
  }
  // 调教者从上回合切换（助手↔主人）
  const t50 = era.get('tflag:50') || 0;
  const trainer_switched = era_flag.assiplay ? t50 === 0 : t50 !== 0;
  if (trainer_switched && [20, 21, 27, 64].includes(prev)) {
    if ((await com_able_family.call(64, { whenMissing: 0 })) === 1) {
      return 64;
    }
  }
  return 80;
});

// ============================================================
// train_message_b（SELECTCOM 80-89；90 无分支，真实无输出）
// ============================================================

train_message_b_family.register(80, async () => {
  const target = era_flag.target;
  const player = era_flag.player;
  let line = chara_callname(player);
  if (tal(target, 304) === 8) {
    line += `用双手紧紧拉扯着${chara_callname(target)}的双马尾、`;
  }
  line += '用阴茎粗暴地肆虐着' + chara_callname(target) + '的喉咙深处……';
  era.print(line);
  return 0;
});

train_message_b_family.register(81, async () => {
  const target = era_flag.target;
  era.print(
    `${chara_callname(target)}的私处、被${chara_callname(era_flag.player)}用拳头搅动着。`,
  );
  if ((passout_state.get() || 0) === 0) {
    if (abl(target, 2) === 2)
      era.print(`${chara_callname(target)}的私处被彻底打开了。`);
    else if (abl(target, 2) === 3)
      era.print(`${chara_callname(target)}的私处被张开、一时三刻缩不回去。`);
    else if (abl(target, 2) === 4)
      era.print(
        `${chara_callname(target)}大开的体内、肉壁和子宫口全部清晰可见。`,
      );
    else if (abl(target, 2) >= 5)
      era.print(
        `${chara_callname(target)}表情恍惚、面带痴笑、自己用手指拉开着私处口……`,
      );
  }
  return 0;
});

train_message_b_family.register(82, async () => {
  const target = era_flag.target;
  era.print(
    `${chara_callname(target)}的肛门、被${chara_callname(era_flag.player)}用拳头搅动着。`,
  );
  if ((passout_state.get() || 0) === 0) {
    if (abl(target, 3) === 2)
      era.print(`${chara_callname(target)}的肛门、被彻底打开了。`);
    else if (abl(target, 3) === 3)
      era.print(`${chara_callname(target)}的肛门被张开、一时三刻缩不回去。`);
    else if (abl(target, 3) === 4)
      era.print(`${chara_callname(target)}大开的体内、直肠肉壁清晰可见。`);
    else if (abl(target, 3) >= 5)
      era.print(
        `${chara_callname(target)}表情恍惚、面带痴笑、自己用手指拉开着肛门……`,
      );
  }
  return 0;
});

train_message_b_family.register(83, async () => {
  const target = era_flag.target;
  era.print(
    `${chara_callname(target)}的私处和肛门、被${chara_callname(era_flag.player)}用拳头搅动着。`,
  );
  if ((passout_state.get() || 0) === 0) {
    if (abl(target, 2) <= 4 || abl(target, 3) <= 4) {
      era.print(`${chara_callname(target)}双腿乱踢、筋疲力尽。`);
      era.print('被张开的私处及肛门，正飞散出大量的粘液。');
    } else if (abl(target, 2) >= 5 && abl(target, 3) >= 5) {
      era.print(`${chara_callname(target)}回味着被残忍侵犯的余韵。`);
      era.print('双手伸到完全张开的私处及肛门处、在周围不停摆弄着。');
    }
  }
  return 0;
});

train_message_b_family.register(84, async () => {
  const target = era_flag.target;
  const player = era_flag.player;
  let line = `${chara_callname(player)}往${chara_callname(target)}`;
  if ((era.get(`cflag:${target}:40`) || 0) & 8 && abl(target, 17) !== 0) {
    line += `穿着${clothtype_main2_text(target)}的裙摆下、`;
  }
  if (exp(target, 0) === 0) line += '未经人事的';
  else if (palam(target, 3) >= PALAMLV[4]) line += '湿漉漉的';
  if (tal(target, 263)) line += '非常小的';
  line += tal(target, 132) ? '幼女阴部' : '阴部';
  if (tequip(target, 11)) {
    line += '里面看去、有前后抽插着的蠕虫。';
  } else {
    line += '里，将自己的手指';
    if (
      (era_flag.prevcom === 8 || era_flag.prevcom === 84) &&
      abl(player, 12) >= 3
    ) {
      line += '温柔地插进去、轻轻地搅动着……';
    } else {
      line += '慢慢地插入去了……';
    }
  }
  era.print(line);
  if (tequip(target, 11) && abl(player, 12) >= 3) {
    era.print(`${chara_callname(player)}灵活地操纵着蠕虫、玩弄着敏感的顶点……`);
  } else if (abl(player, 12) >= 3) {
    era.print(
      `${chara_callname(player)}在${chara_callname(target)}的私处内弯曲手指、刺激着敏感的顶点……`,
    );
  }
  return 0;
});

train_message_b_family.register(85, async () => {
  const target = era_flag.target;
  const player = era_flag.player;
  const name = chara_callname(target);
  const flag40 = era.get(`cflag:${target}:40`) || 0;
  const special = era.get(`cflag:${target}:42`) || 0;
  if (tequip(target, 90)) {
    era.print(`被触手缠绕着的${name}在空中飞射着尿液……`);
  } else if (tequip(target, 44)) {
    era.print(`被五花大绑的${name}无法活动身体、就这样把尿漏出来了。`);
    if (special !== 69 || (flag40 & 64) === 0) {
      era.print('热气腾腾的尿液倒流上来、把' + name + '的身体搞脏了……');
    }
  } else if (
    special === 69 &&
    flag40 & 64 &&
    abl(target, 10) >= 3 &&
    abl(target, 17) >= 3
  ) {
    era.print(
      `在${chara_callname(player)}的命令下、${name}当场在尿布里撒尿了、`,
    );
    era.print(`${name}表情呆滞、身体颤抖着……`);
  } else if (special === 69 && flag40 & 64) {
    era.print(
      `在${chara_callname(player)}的命令下、${name}瞬间面红耳赤、当场在尿布里撒尿了……`,
    );
  } else if (
    special === 11 &&
    flag40 & 64 &&
    abl(target, 10) >= 3 &&
    abl(target, 17) >= 3
  ) {
    era.print(
      `在${chara_callname(player)}的命令下、${name}微笑着，在${clothtype_special_text(target)}里面撒尿了……`,
    );
    era.print('似乎因为被一种全新的方式欺负而愉悦着');
  } else if (special === 11 && flag40 & 64) {
    era.print(`${name}${clothtype_special_text(target)}里面撒尿了……`);
    era.print('从外边其实看不出来、但依然委屈地哭了……');
  } else if (
    flag40 & 8 &&
    abl(target, 10) >= 3 &&
    abl(target, 17) >= 3 &&
    tal(target, 28) &&
    !tequip(target, 44)
  ) {
    era.print(
      `${name}毫不犹豫、一鼓作气地在${clothtype_main2_text(target)}里面撒尿了……`,
    );
    era.print(
      `视线相交时、突然间、把${clothtype_main2_text(target)}的前面翻起来了。`,
    );
    if (flag40 & 1) era.print('内裤从里到外都尿湿了、');
    else era.print('继续滴着尿液的性器、');
    era.print('一边展示人前、一边摆着剪刀手微笑着、');
    era.print('到底在想什么啊……');
  } else if (
    (flag40 & 8 || flag40 & 16) &&
    abl(target, 10) >= 3 &&
    abl(target, 17) >= 3
  ) {
    era.print(
      `${name}毫不犹豫、一鼓作气地在${clothtype_main2_text(target)}里面撒尿了……`,
    );
  } else if (flag40 & 8 || flag40 & 16) {
    era.print(
      `${name}低下了头、默默地在${clothtype_main2_text(target)}里面撒尿了……`,
    );
  } else if (flag40 & 1 && abl(target, 10) >= 3 && abl(target, 17) >= 3) {
    era.print(`${name}表情恍惚地在内裤里撒尿了……`);
    era.print('似乎养成了一个穿着湿裤子的习惯……');
  } else if (flag40 & 1) {
    era.print(`${name}脸红耳赤地在内裤里撒尿了……`);
  } else if (
    tal(target, 57) &&
    abl(target, 10) >= 3 &&
    abl(target, 21) >= 3 &&
    tal(target, 132)
  ) {
    era.print(
      `${chara_callname(player)}把${name}的双足抱起、手指不停地拨弄着尿道口、`,
    );
    era.print(`${name}小小的身体不住颤抖，反射性地拉出尿来了……`);
  } else if (tal(target, 57) && abl(target, 10) >= 3 && abl(target, 21) >= 3) {
    era.print(`${chara_callname(player)}用指尖玩弄着${name}的尿道口、`);
    era.print(`${name}无法忍耐、反射性地拉出尿来了……`);
  } else if (
    abl(target, 10) >= 3 &&
    tal(target, 28) &&
    abl(target, 17) >= 3 &&
    tequip(target, 53)
  ) {
    era.print(`${name}被从后抱起、M字大开脚、`);
    era.print('对着摄影机、一边比划着和平手势、一边尿出来了……');
  } else if (
    abl(target, 10) >= 3 &&
    abl(target, 17) >= 3 &&
    tequip(target, 54)
  ) {
    era.print(`${name}在${chara_callname(player)}的命令下、`);
    era.print('到很多人的道路中间、双脚大开、露出阴部、');
    era.print('在路人的注视下、站着撒尿了……');
  } else if (abl(target, 10) >= 3 && abl(target, 17) >= 3) {
    let line = name;
    if (!tequip(target, 44)) line += '被从后抱起、M字大开脚、';
    line += `在${chara_callname(player)}的注视下撒尿了……`;
    era.print(line);
  } else if (tequip(target, 54)) {
    era.print(`${name}充满了羞耻和屈辱的感觉、`);
    let line = '';
    if (!tal(target, 45) && !tal(target, 310)) line += '泪眼婆娑地';
    era.print(`${line}在草丛中撒尿了……`);
  } else if (tequip(target, 57)) {
    era.print(`${name}蹲下来尿着，完全不敢看镜子里的自己……`);
  } else if (tal(target, 132)) {
    era.print(
      `${name}被${chara_callname(player)}像小孩一样提起双脚、尿出来了……`,
    );
  } else {
    era.print(`${name}羞耻得脸红耳赤、在那场合蹲下来撒尿了……`);
  }
  return 0;
});

train_message_b_family.register(87, async () => {
  const target = era_flag.target;
  const p = piercing_state.p;
  let line = `${chara_callname(era_flag.player)}将${chara_callname(target)}`;
  if (p === 1) {
    if (palam(target, 5) >= PALAMLV[4]) line += '勃起的';
    else if (abl(target, 1) >= 4) line += '敏感的';
    else if (tal(target, 132)) line += '稚嫩的';
    line += '两个乳头';
  } else if (p === 2) {
    line += '肚脐';
  } else if (p === 4) {
    if (palam(target, 5) >= PALAMLV[4]) line += '淫荡的';
    else if (abl(target, 2) >= 4) line += '敏感的';
    else if (tal(target, 132)) line += '稚嫩的';
    line += '左右阴唇';
  } else if (p === 8) {
    if (palam(target, 5) >= PALAMLV[4]) line += '勃起的';
    else if (abl(target, 0) >= 4) line += '敏感的';
    else if (tal(target, 132)) line += '小小的';
    line += tal(target, 121) || tal(target, 122) ? '阴茎' : '阴蒂';
  } else if (p === 16) {
    line += '舌尖';
  } else if (p === 32) {
    if (tal(target, 307) === 1) line += '肉感的';
    else if (tal(target, 307) === 2) line += '薄薄的';
    else if (tal(target, 307) === 3) line += '丰润的';
    line += '嘴唇';
  } else if (p === 64) {
    line += '鼻子';
  }
  era.print(line);
  const worn = era.get(`cflag:${target}:7`) || 0;
  if (worn & p) {
    await era.printAndWait('上面的环拿下来了……');
  } else {
    await era.printAndWait('上装上了环……');
  }
  return 0;
});

train_message_b_family.register(88, async () => {
  const target = era_flag.target;
  if (
    (era.get(`cflag:${target}:42`) || 0) === 11 &&
    (era.get(`cflag:${target}:40`) || 0) & 64
  ) {
    era.print(clothtype_special_text(target));
  } else {
    era.print(`${chara_callname(target)}命令`);
  }
  const beast_name = monster_name(e_get(300));
  if (tequip(target, 88)) {
    era.print(`${beast_name}退出调教……`);
  } else {
    era.print(`${beast_name}参与调教……`);
  }
  return 0;
});

train_message_b_family.register(89, async () => {
  const target = era_flag.target;
  let prefix;
  if (
    (era.get(`cflag:${target}:42`) || 0) === 11 &&
    (era.get(`cflag:${target}:40`) || 0) & 64
  ) {
    prefix = clothtype_special_text(target);
  } else {
    prefix = chara_callname(target);
  }
  if (tequip(target, 89)) {
    era.print(`${prefix}把狗叫开了……`);
  } else {
    era.print(`${prefix}把狗引过来了……`);
  }
  return 0;
});

// 90：B 文无 SELECTCOM == 90 分支，真实无输出。
train_message_b_family.register(90, async () => 0);

// ============================================================
// train_message_a（80 的口内射精文案；90 的乳内射精文案；其余无分支）
// ============================================================

// A 的射精文本属 train_message_a 的公共段（#402 合并到
// train-message.js）：本族不再另留一份拷贝——两份同时跑会把同一行打两遍。
// A 文对这些号没有专属分支，故显式无操作。
async function no_message_a() {
  return 0;
}

// A 射精文本由公共段出（#402）
train_message_a_family.register(80, no_message_a);

// A 射精文本由公共段出（#402）
train_message_a_family.register(90, no_message_a);

for (const id of [81, 82, 83, 84, 85, 87, 88, 89]) {
  train_message_a_family.register(id, async () => 0); // 无专属分支
}

// ============================================================
// 注册
// ============================================================

com_able_family.register(80, able80);
com_able_family.register(81, able81);
com_able_family.register(82, able82);
com_able_family.register(83, able83);
com_able_family.register(85, able85);
com_able_family.register(87, able87);
com_able_family.register(88, able88);
com_able_family.register(89, able89);
com_able_family.register(90, able90);

com_family.register(80, com80);
com_family.register(81, com81);
com_family.register(82, com82);
com_family.register(83, com83);
com_family.register(84, com84);
com_family.register(85, com85);
com_family.register(87, com87);
com_family.register(88, com88);
com_family.register(89, com89);
com_family.register(90, com90);

equip_com_family.register(88, equip_com88);
equip_com_family.register(89, equip_com89);

module.exports = {
  piercing_state,
  able80,
  able81,
  able82,
  able83,
  able85,
  able87,
  able88,
  able89,
  able90,
  com80,
  com81,
  com82,
  com83,
  com84,
  com85,
  com87,
  com88,
  com89,
  com90,
  equip_com88,
  equip_com89,
};
