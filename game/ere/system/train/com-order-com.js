/**
 * @file 指令实行值门（AM `@COM_ORDER_COM###`）的数据表与通用求值器。
 *
 * == 为什么有这个文件 ==
 *
 * AM 的 `@COM_ABLE###` 里若出现
 * ```erb
 * CALL COM_ORDER_COM{L}, 1
 * RETURN LIMIT(RESULT, 0, 1)
 * ```
 * 就意味着**这条指令的实行值必须达线才可执行**；线是 `@COM_ORDER_COM{L}`
 * 末尾 `CALL PRINT_COM_ORDER_COM, LOCALS, ARG, LOCAL, N` 里的 **N**。
 *
 * 移植侧**早先把这一整类读错了** —— 只看名字 `COM_ORDER` 就判成「与其它指令
 * 的先后限制、属指令顺序系统」而跳过。实际点进去看，它是**每条指令自己的
 * 实行值门**：`CALL COM_ORDER, ARG` 取共通基座，再叠一串 ABL/TALENT/TEQUIP
 * 增减，最后比阈值。带这道门的 11 条里当时只做了 2 条（176/177），
 * 于是 153 之类在「初始没亲密度」时照常可执行、很出戏。
 *
 * 教训已写进 `开发交接.md` §6 第 8 条与 §9.5b。
 *
 * == 形状 ==
 *
 * 每条的项都是三型之一：
 *   `{ abl: 号, cap: 上限, mul: 系数 }`   → `+= MIN(ABL:号, cap) * mul`
 *   `{ tal: 号, d: 增量 }`                → `+= d`
 *   `{ teq: 号, d: 增量 }`                → `+= d`（TEQUIP 为真时）
 * 外加可选的 `special`（先行特判）与 `threshold`。
 *
 * == 号映射的依据（**这是本文件最需要小心的地方**）==
 *
 * ABL / TALENT 号取自移植侧 `yml/Abl.yml` / `yml/Talent.yml`，逐名核对；
 * TEQUIP **两作编号不同**（AM 有具名表 `TEQUIP.csv`，魔王原作没有名字表、
 * 全数字下标），所以**一律按名映射**，核不准的**不搬并注明**
 * ——不得按号硬套（那正是「栽在这里」的坑）。
 *
 * 已核实的 TEQUIP 对应：
 *   媚薬(AM 51) → 51 ✓（`source-check.js:1817` 有先例）
 *   野外PLAY(AM 54) → 54 ✓（`chara-train.js:454`）
 *   拘束(AM 44) → 47「拘束衣」（`com-pushdown.js:52/170`、`com-sm.js:11`）
 * 魔王**没有**的装备位（不移植，见各表内 `NOTE`）：
 *   室内露出PLAY(AM 35，魔王 35 是避孕套)
 * 魔王**有**的：**攝像機 ↔ `tequip:53` 水晶球**（原先误判为「无摄影装备位」，已订正）
 *
 * == 一眼看出哪些项没搬 ==
 *
 * 全文件搜 `未移植` 即可。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { com_order } = require('#/system/train/com-order');
// 【B6】AM `STAIN.ERB:345-487` 的 `@COM_ORDER_STAIN` 对位物（污渍 → 实行值扣分）
const { com_order_stain } = require('#/system/train/com-order-stain');
// 【⑦ A2-ABLE65-01】AM 的 `EXPLV:2` 门槛（`COMF65:236`）用本表，不写死字面量
const { EXPLV } = require('#/era-utils/exp-level');
const { log_caught_error } = require('#/utils/safe-catch');

/**
 * 「实行值加成」—— AM `TFLAG:実行値BOUNS`（`TRAIN/USERCOM.ERB:113-119`）的对应物。
 *
 * AM 的用法（**二次判定**）：菜单扫描时若某指令第一次判为不可执行，
 * 且 `CONFIG("実行判定过滤器")` 开着，就置 `TFLAG:実行値BOUNS = 1000`
 * **再判一次** —— 于是「只被实行值门挡住」的指令仍会显示在菜单里
 * （加成 1000 足以越过任何阈值）。
 *
 * 移植侧由 `train-loop.js` 的 `scan_usable_commands` 驱动同一个两遍流程，
 * 开关落在 `FLAG:25` 位 5（见 `page-config.js`）。
 */
let exec_bonus = 0;

/** 设/清实行值加成（第二遍扫描前置 1000、扫完清零）。 */
function set_exec_bonus(v) {
  exec_bonus = v | 0;
}

/** 当前加成（供调试与探针）。 */
function get_exec_bonus() {
  return exec_bonus;
}

const get = (k) => era.get(k) || 0;
const tal = (cid, i) => get(`talent:${cid}:${i}`);
const abl = (cid, i) => Math.floor(get(`abl:${cid}:${i}`));
const teq = (cid, i) => get(`tequip:${cid}:${i}`);

/** 移植侧的号（逐名核对过 `yml/Abl.yml` / `yml/Talent.yml`） */
const A = {
  侍奉精神: 16,
  露出癖: 17,
  抖S气质: 20,
  抖M气质: 21, // AM `受虐属性`
  精液中毒: 32,
};
const T = {
  高姿态: 15, // AM `強気`
  保守的: 24,
  看重贞操: 30, // AM `贞操重视`
  看轻贞操: 31, // AM `不在乎貞操`
  害羞: 35,
  不知羞耻: 36, // AM `不知羞恥`
  接受快感: 70,
  否定快感: 71,
  弄乳狂: 78, // AM `Ｂ性向`
  // 【B3】AM `Ｖ性向` / `Ａ性向`（`CSV/TALENT.csv:230` / `:235`）
  //   —— 本作新加的两条（`yml/Talent.yml`）；AM 的 230 在本作被 `淫核` 占用，
  //      故 Ｖ性向 取空号 234、Ａ性向 保留 AM 原号 235。见 开发交接.md §52。
  Ｖ性向: 234,
  Ａ性向: 235,
  倒错的: 80, // AM `倒錯的`
  小恶魔: 87, // AM `小悪魔`
  冷静: 164,
  尿道性感: 332,
};
const Q = {
  水晶球: 53, // AM `攝像機`（魔王世界观：水晶球。`facade/chara-train.js` 的「录像摄影」）
  媚药: 51, // AM `媚薬`
  拘束衣: 47, // AM `拘束`
  野外PLAY: 54, // AM `野外PLAY`
};

/**
 * 各指令的实行值门。
 *
 * 每条上方注明 AM 出处（文件名 + 行号），便于日后复核。
 * `NOTE 未移植` 的项是**魔王无对应素质/装备位**、或**名号核不准**，一律不猜。
 */
const COM_ORDER_GATES = {
  // AM `COMF88_尿道騎乗位.ERB:174-237`，阈值 40（`:235`）
  // AM 注：`;一定の尿道経験か尿道感覚が必要`
  88: {
    threshold: 40,
    special: [
      {
        // `:185-192`：EXP:尿道経験 < 100 && ABL:尿道感覚 < 3 → −30（带明细）
        need: (cid) => get(`exp:${cid}:59`) < 100 && abl(cid, 5) < 3,
        d: -30,
        label: '尿道经验/感觉不足',
      },
    ],
    terms: [
      { abl: A.侍奉精神, cap: 10, mul: 2 },
      { abl: A.精液中毒, cap: 5, mul: 3 },
      // NOTE 未移植：AM `:204-207` 的 `ABL:阴茎中毒`（×3 上限 5）
      //   —— 移植侧 `yml/Abl.yml` 无该能力位（全 33 项已逐个核）。
      { tal: T.高姿态, d: 10 },
      { tal: T.害羞, d: -10 },
      { tal: T.否定快感, d: -1 },
      { tal: T.尿道性感, d: 10 },
      { teq: Q.媚药, d: 6 },
    ],
  },

  // AM `COMF104_ぱふぱふ.ERB:196-230`，阈值 40（`:228`）
  104: {
    threshold: 40,
    terms: [
      { abl: A.侍奉精神, cap: 10, mul: 2 },
      { tal: T.害羞, d: -3 },
      // NOTE 未移植：AM `:216-219` 的 `TALENT:性臭鈍感`（+1）
      //   —— 移植侧无该素质位。注意 **不要**拿 `62 反感污臭` 顶替：
      //   那是「对污臭反感」（`汚臭に反感`），语义相反。
      { tal: T.弄乳狂, d: 10 },
    ],
  },

  // AM `COMF125_Ａ正常位奉仕.ERB:177-232`，阈值 60（`:230`）
  125: {
    threshold: 60,
    special: [
      {
        // `:187-190` `IF PENIS(TARGET) → LOCAL += 25`（「阴茎有些」）
        // 【2026-10-23 操作者口径】**戴假阳具也算**——AM 的 `PENIS()` 只认天赋（男/扶她），
        //   于是一条「女×女 + 穿戴式假阴茎」的正当路线永远拿不到这 25 分：
        //   实测「顺从5 + 看轻贞操 + 接受快感」只有 27，加 25 才 52，仍差 8
        //   ⇒ 没有刻印的档位根本点不动（操作者报的就是这条）。
        //   本作把 `item:4 假阳具`（与门 80 / 160-162 同一口径 `has_pband`）一并算进来。
        need: (cid) =>
          get(`talent:${cid}:121`) ||
          get(`talent:${cid}:122`) ||
          (era.get('item:4') || 0) !== 0,
        d: 25,
        label: '阴茎有些',
      },
      {
        // `:211-215`：`EXP:PLAYER:Ｖ経験 == 0 && TALENT:PLAYER:男性 == 0 && PLAYER != MASTER`
        need: () =>
          get(`exp:${era_flag.player}:2`) === 0 &&
          !tal(era_flag.player, 122) &&
          era_flag.player !== 0,
        d: -15,
        label: '调教者是处女',
      },
    ],
    terms: [
      { tal: T.看重贞操, d: -10 },
      { tal: T.看轻贞操, d: 5 },
      { tal: T.接受快感, d: 2 },
      { tal: T.否定快感, d: -1 },
      // AM `:217-227`：`IF COM_ORDER_STAIN("Ａ","Ｐ")/2 → LOCAL -= …`
      //   ⚠ 2026-10-16 补（操作者拍板 B6）—— 原先这里是 `NOTE 未移植`，
      //     现已由 `com-order-stain.js` 落地；`local` 的扣减在
      //     `com_order_com_value` 里按 `stain` 字段统一处理。
      //     部位 `Ａ`(本作 `stain:4`)、場所 `Ｐ`、AM 的 `/2` ⇒ `div: 2`。
    ],
    stain: { place: 'Ａ', context: 'Ｐ', div: 2 },
  },

  // AM `COMF126_Ａ後背位奉仕.ERB:204-262`，阈值 60（与 125 同式）
  126: {
    threshold: 60,
    special: [
      // 同 125：戴假阳具也算「阴茎有些」（2026-10-23 操作者口径）
      {
        need: (cid) =>
          get(`talent:${cid}:121`) ||
          get(`talent:${cid}:122`) ||
          (era.get('item:4') || 0) !== 0,
        d: 25,
        label: '阴茎有些',
      },
      {
        need: () =>
          get(`exp:${era_flag.player}:2`) === 0 &&
          !tal(era_flag.player, 122) &&
          era_flag.player !== 0,
        d: -15,
        label: '调教者是处女',
      },
    ],
    terms: [
      { tal: T.看重贞操, d: -10 },
      { tal: T.看轻贞操, d: 5 },
      { tal: T.接受快感, d: 2 },
      { tal: T.否定快感, d: -1 },
    ],
    // AM `COMF126_Ａ後背位奉仕.ERB:245-246`：`IF COM_ORDER_STAIN("Ａ","Ｐ")/2 → LOCAL -= …`
    //   ⚠ 2026-10-16 补（操作者拍板 B6）：本作原先**没有**这一项（也没写 NOTE）✗ ——
    //     是这次把 AM 侧所有 `LOCAL -= COM_ORDER_STAIN` 逐条列出来才发现的
    //     （见 `开发交接.md` §11.31 第五十一节）。与门 125 同式（`/2`）。
    stain: { place: 'Ａ', context: 'Ｐ', div: 2 },
  },

  // AM `COMF147_ゴム精飲.ERB:128-162`，阈值 50
  147: {
    threshold: 50,
    terms: [
      { abl: A.侍奉精神, cap: 10, mul: 2 },
      { abl: A.精液中毒, cap: 5, mul: 5 },
      { tal: T.害羞, d: -3 },
      { tal: T.否定快感, d: -1 },
    ],
  },

  // AM `COMF149_尿道カテーテル.ERB:195-281`，阈值 **45**（`:279` 的实参；
  // 同文件 `:278` 那句注释写「70以上」是 AM 自己的陈旧注释，以实参为准）
  149: {
    threshold: 45,
    terms: [
      { abl: A.露出癖, cap: 10, mul: 3 },
      { abl: A.抖M气质, cap: 5, mul: 3 },
      { tal: T.冷静, d: -5 },
      { tal: T.害羞, d: -15 },
      { tal: T.不知羞耻, d: 2 },
      // NOTE 未移植：AM `:230-234` 的 `TALENT:清楚`（−10）
      //   —— 移植侧 `yml/Talent.yml` 无「清楚」对应位（逐项核过 250 项）。
      { tal: T.接受快感, d: 5 },
      { tal: T.否定快感, d: -5 },
      { tal: T.倒错的, d: 10 },
      { teq: Q.拘束衣, d: 30 },
      { teq: Q.媚药, d: 2 },
      { tal: T.尿道性感, d: 10 },
      { teq: Q.野外PLAY, d: -10 },
      // NOTE 未移植：AM `:273-276` 的 `ELSEIF TEQUIP:室内露出PLAY`（−10）
      //   —— 魔王无该装备位（魔王 `TEQUIP:35` 是避孕套，不是这个）。
    // AM `COMF149_尿道カテーテル.ERB:265-267`：`IF TEQUIP:攝像機` → `LOCAL -= 20`。
      // 移植侧对应位 = `tequip:{cid}:53`（魔王世界观里是**水晶球**）。
      { teq: Q.水晶球, d: -20 },
    ],
  },

  // AM `COMF151_尿道ブジー.ERB:236-322`，阈值 50（与 149 同式）
  151: {
    threshold: 50,
    terms: [
      { abl: A.露出癖, cap: 10, mul: 3 },
      { abl: A.抖M气质, cap: 5, mul: 3 },
      { tal: T.冷静, d: -5 },
      { tal: T.害羞, d: -15 },
      { tal: T.不知羞耻, d: 2 },
      { tal: T.接受快感, d: 5 },
      { tal: T.否定快感, d: -5 },
      { tal: T.倒错的, d: 10 },
      { teq: Q.拘束衣, d: 30 },
      { teq: Q.媚药, d: 2 },
      { tal: T.尿道性感, d: 10 },
      { teq: Q.野外PLAY, d: -10 },
    // AM `COMF151_尿道ブジー.ERB:306-308`：`IF TEQUIP:攝像機` → `LOCAL -= 20`。
      // 移植侧对应位 = `tequip:{cid}:53`（魔王世界观里是**水晶球**）。
      { teq: Q.水晶球, d: -20 },
    ],
  },

  // AM `COMF152_尿道バイブ.ERB:373-449`，阈值 **55**
  152: {
    threshold: 55,
    terms: [
      { abl: A.露出癖, cap: 10, mul: 3 },
      { abl: A.抖M气质, cap: 5, mul: 3 },
      { tal: T.害羞, d: -15 },
      { tal: T.不知羞耻, d: 2 },
      { tal: T.接受快感, d: 5 },
      { tal: T.否定快感, d: -5 },
    // AM `COMF152_尿道バイブ.ERB:433-435`：`IF TEQUIP:攝像機` → `LOCAL -= 20`。
      // 移植侧对应位 = `tequip:{cid}:53`（魔王世界观里是**水晶球**）。
      { teq: Q.水晶球, d: -20 },
    ],
  },

  // AM `COMF65_騎乗位.ERB:180-262`（`@COM_ORDER_COM65`），阈值 **24**（`:260`）
  //   对应本作 **34 骑乘位**（`com-service.js` 的 able34 已接 `com_order_com_ok(65)`）。
  //   基座 `CALL COM_ORDER, ARG` → 本作的 `com_order()`（`com_order_com_value` 里已调）。
  //   ⚠ `SYSFLAG("調教中")` 那层未写：本门的调用点**只在调教中**，恒真（见下方注明）。
  65: {
    threshold: 24,
    special: [
      {
        // `:204-210`：`IF SYSFLAG("調教中") { IF PALAM:Ｖ潤 < PALAMLV:3 → −5 }`
        //   `PALAM:Ｖ潤` → 本作 **`palam:20 Ｖ潤`**（B2 2026-10-16 落地的按孔润泽轴）。
        //   ⚠ `PALAMLV:3` = **3000**（不是 500 ✗）：引擎级表见
        //   `era-utils/palam-level.js:11` `PALAMLV = [0,100,500,3000,…]`，下标 3 即 3000；
        //   AM 同文件 `COMF65:169` 自写 `PALAM:Ｖ潤 >= 3000` 可互证。
        //   【审计修正 2026-10-17】原写 `< 500`（把 `PALAMLV[2]=500` 当成了 `:3`）
        //   ⇒ 阈值小 6 倍、这道扣分几乎不触发。
        need: (cid) => get(`palam:${cid}:20`) < 3000,
        d: -5,
        label: 'V润不足',
      },
      {
        // `:232-236`：`IF TALENT:処女 → −20`
        //   `TALENT:処女` → 本作 `talent:0 处女`。
        need: (cid) => tal(cid, 0),
        d: -20,
        label: '处女',
      },
      {
        // `:236-239`：`ELSEIF EXP:Ｖ経験 < EXPLV:2 → −5`
        //   `EXP:Ｖ経験` → 本作 `exp:0 私处经验`；`EXPLV:2` 直接读本作的 `EXPLV` 表
        //   （`#/era-utils/exp-level`，`EXPLV[2] = 4`），不写死字面量。
        need: (cid) => !tal(cid, 0) && get(`exp:${cid}:0`) < EXPLV[2],
        d: -5,
        label: '私处经验不足',
      },
    ],
    terms: [
      { abl: A.侍奉精神, cap: 10, mul: 2 }, // `:191-194`
      { abl: A.精液中毒, cap: 5, mul: 3 }, // `:195-199`
      // NOTE 未移植：AM `:200-203` 的 `ABL:阴茎中毒`（×3 上限 5）
      //   —— 与 88 号同因：本作 `yml/Abl.yml` 无该能力位。
      { tal: T.高姿态, d: 10 }, // `:213-216` `強気`
      { tal: T.害羞, d: -10 }, // `:218-221`
      { tal: T.否定快感, d: -1 }, // `:223-226`
      // AM `:228-231`：`IF TALENT:Ｖ性向 → LOCAL += 10`
      //   ⚠ 2026-10-16 补（操作者拍板 B3）—— 原先这里是 `NOTE 未移植`；
      //     现已把 `Ｖ性向` 加进本作 `yml/Talent.yml`（**空号 234**，AM 原号 230 被本作 `淫核` 占用）。
      { tal: T.Ｖ性向, d: 10 },
      { teq: Q.媚药, d: 6 }, // `:242-245`
      // AM `:248-257`：`IF COM_ORDER_STAIN("Ｐ","Ｖ") → LOCAL -= …`（无除数）
      //   ⚠ 2026-10-16 补（操作者拍板 B6）—— 原先是 `NOTE 未移植`，现由
      //     `com-order-stain.js` 落地。部位 `Ｐ`(本作 `stain:2`)、場所 `Ｖ`、`div: 1`。
    ],
    stain: { place: 'Ｐ', context: 'Ｖ', div: 1 },
  },

  // AM `COMF75_アナル騎乗位.ERB:150-224`（`@COM_ORDER_COM75`），阈值 **40**（`:223`）
  //   对应本作 **36 骑乘位肛交**（`com-service.js` 的 able36 已接 `com_order_com_ok(75)`）。
  75: {
    threshold: 40,
    special: [
      {
        // `:160-168`：`IF EXP:Ａ経験 < 100 && ABL:Ａ感覚 < 3 → −30`
        //   `EXP:Ａ経験` → 本作 `exp:1 肛门经验`；`ABL:Ａ感覚` → 本作 `abl:3 肛门感觉`。
        need: (cid) => get(`exp:${cid}:1`) < 100 && abl(cid, 3) < 3,
        d: -30,
        label: '肛门经验/肛门感觉不足',
      },
      {
        // `:184-194`：`IF SYSFLAG("調教中")` → `PALAM:Ａ潤 < 3000 → −20` ／ `< 10000 → −5`
        //   （`SELECTCASE` 两档）。`PALAM:Ａ潤` → 本作 `palam:3 润滑`（同 65 的说明）。
        // 【B2 2026-10-16】改读按孔润泽轴 `palam:21 Ａ潤` ✓（原读 `palam:3 润滑`）
        need: (cid) => get(`palam:${cid}:21`) < 3000,
        d: -20,
        label: 'A润不足',
      },
      {
        need: (cid) => {
          const v = get(`palam:${cid}:21`); // 【B2】Ａ潤（原读 `palam:3 润滑`）
          return v >= 3000 && v < 10000;
        },
        d: -5,
        label: 'A润不足',
      },
    ],
    terms: [
      { abl: A.侍奉精神, cap: 10, mul: 2 }, // `:171-174`
      { abl: A.精液中毒, cap: 5, mul: 3 }, // `:175-179`
      // NOTE 未移植：AM `:180-183` 的 `ABL:阴茎中毒`（×3 上限 5）—— 同上。
      { tal: T.高姿态, d: 10 }, // `:197-200` `強気`
      { tal: T.害羞, d: -10 }, // `:202-205`
      { tal: T.否定快感, d: -1 }, // `:207-210`
      // AM `:212-215`：`IF TALENT:Ａ性向 → LOCAL += 10`
      //   ⚠ 2026-10-16 补（操作者拍板 B3）—— 原先这里是 `NOTE 未移植`；
      //     现已把 `Ａ性向` 加进本作 `yml/Talent.yml`（**空号 235** = AM 的原号 ✓）。
      { tal: T.Ａ性向, d: 10 },
      { teq: Q.媚药, d: 6 }, // `:217-220`
    ],
  },
  // 【清账 2026-10-17】AM `@COM_ORDER_COM120`（`COMF120_正常位奉仕.ERB:302-357`）
  //   与 `@COM_ORDER_COM121`（`COMF121_後背位奉仕.ERB:95-151`）—— **两条逐值相同**，
  //   阈值都是 `CALL PRINT_COM_ORDER_COM, LOCALS, ARG, LOCAL, 45`（`:355` / `:149`）。
  //   调用点：`COMABLE_120_129_逆セックス.ERB:29-30` / `:53-54`（`CALL COM_ORDER_COM12x, 1`
  //   + `RETURN LIMIT(RESULT, 0, 1)`）⇒ 本作 160/161/162 的 able 里调 `com_order_com_ok`。
  //   ⚠ **缺件（清账时核过）**：AM `:316-335` 的四条素质
  //   （`貞操観念` −10 / `貞操無頓着` +5 / `快感に素直` +2 / `快感の否定` −1）
  //   —— 本作 `yml/Talent.yml` **没有**这四条；本作的 `71 否定快感` 是 65/88 已在用的
  //     另一条（与 AM 的 `快感の否定` 不同源），不硬套。
  120: {
    threshold: 45,
    special: [
      { need: (cid) => tal(cid, 121) || tal(cid, 122), d: 25, label: '具现化/扶她' }, // `:312-315`
      // `:336-340` `IF EXP:PLAYER:Ｖ経験 == 0 && PLAYER != MASTER → −15`
      //   本作无 PLAYER 処女位 ⇒ 用 `exp:${player}:0 === 0` 等价（同 160 推倒支的既有标定）；
      //   `MASTER` = 角色 0（全库一致，见 `com-pushdown.js:92`）。
      {
        need: () =>
          (get(`exp:${era_flag.player}:0`) || 0) === 0 && era_flag.player !== 0,
        d: -15,
        label: '调教者处女',
      },
    ],
    terms: [],
    stain: { place: 'Ｖ', context: 'Ｐ', div: 2 }, // `:342-345`（含 `/2`）
  },
  121: {
    threshold: 45,
    special: [
      { need: (cid) => tal(cid, 121) || tal(cid, 122), d: 25, label: '具现化/扶她' },
      {
        need: () =>
          (get(`exp:${era_flag.player}:0`) || 0) === 0 && era_flag.player !== 0,
        d: -15,
        label: '调教者处女',
      },
    ],
    terms: [],
    stain: { place: 'Ｖ', context: 'Ｐ', div: 2 },
  },
  // ⚠ 2026-10-18 补（拍板乙B）：AM COMF140_イラマチオ.ERB:369-451（`@COM_ORDER_COM140`），
  //   阈值 `:449 CALL PRINT_COM_ORDER_COM, LOCALS, ARG, LOCAL, 50` ⇒ **50**。
  //   调用点：`COMABLE_130_169_ハードコマンド.ERB:144`（`@COM_ABLE140` 末段
  //   `CALL COM_ORDER_COM140, 1` + `:145 RETURN LIMIT(RESULT, 0, 1)`）
  //   → 本作 **80 强制口交**（`filter-genre.js:146` 的号对照「AM 140 イラマチオ → 本作 80」✓）。
  //   ⚠ 本表原先**没有 140 键**，而 `able80` 也没接门 ⇒ 这道门对 80 从来没生效过，
  //     玩家能在实行值不够时用它（同族 65/75/104/120/121/125/126/147/149/151/152 都接了）。
  //   逐值（`:381-421`）：
  //     奉仕精神 `MIN(,10)*2` / 受虐属性 `MIN(,5)*3` / 精液中毒 `MIN(,5)*3` /
  //     害羞 −5 / 否定快感 −1 / Ｍ性向 +10 / `TEQUIP:拘束` +30
  //   ⚠ 缺轴记档（本表惯例：核不准的不搬）：
  //     `ABL:阴茎中毒`（`:393-396`，×3 上限 5）—— 本作无该能力位（同 88 的 NOTE）；
  //     `TALENT:Ｍ性向`（`:406-409`，+10）—— 本作 `yml/Talent.yml` 只有 `Ｖ性向`(234) /
  //       `Ａ性向`(235)，**没有 Ｍ性向** ⇒ 不硬套 `78 弄乳狂`（那是 AM `Ｂ性向`，语义不同）；
  //     `COND("嘔吐確率")`（`:410-413`，−15）—— 本作无此 COND；
  //     `COND("開口口枷")`（`:418-421`，+30）—— 本作口塞只有 `tequip:45` 一档、
  //       **无「環形口枷（口枷 == 2）」的分档**（同 `com-hardcore.js:211` 的记档）⇒ 不落；
  //     污渍 `COM_ORDER_STAIN("Ｐ","Ｍ")`（`:423-445`，含施虐 ≥3 时 ÷3、以及
  //       `掃除中毒` +15 / `合意：お掃除` +10 两条清扫支）—— **部位 `Ｍ` 本作无 stain 位**
  //       （`com-order-stain.js:51` 的缺件表明记）⇒ 整条不落。
  140: {
    threshold: 50,
    special: [],
    terms: [
      { abl: A.侍奉精神, cap: 10, mul: 2 }, // `:381-384`
      { abl: A.抖M气质, cap: 5, mul: 3 }, // `:385-388`（AM `受虐属性`）
      { abl: A.精液中毒, cap: 5, mul: 3 }, // `:389-392`
      // NOTE 未移植：AM `:393-396` 的 `ABL:阴茎中毒`（×3 上限 5）—— 本作无该能力位。
      { tal: T.害羞, d: -5 }, // `:398-401`
      { tal: T.否定快感, d: -1 }, // `:402-405`
      { tal: 238, d: 10 }, // AM `:406-409` TALENT:Ｍ性向 (+10)
      // NOTE 未移植：AM `:410-413` 的 `COND("嘔吐確率")`（−15）—— 本作无此 COND。
      { teq: Q.拘束衣, d: 30 }, // `:414-417`（AM `TEQUIP:拘束` → 本作 `tequip:47 拘束衣`）
      // NOTE 未移植：AM `:418-421` 的 `COND("開口口枷")`（+30）—— 本作无環形口枷分档。
    ],
    // NOTE 未移植：AM `:423-445` 的污渍 `COM_ORDER_STAIN("Ｐ","Ｍ")` —— 部位 `Ｍ` 无 stain 位。
  },

  // ==========================================================================
  // 【2026-10-22 A1 批 2】只有两条：AM 那批剩下的 10 条（14 Ａくぱぁ / 94 泡踊り /
  // 96 アナル奉仕 / 105 オナホコキ / 106 逆バイブ / 107 逆Ａバイブ / 145 剃毛 /
  // 146 身嗜み管理 / 150 ディープスロート / 263 絆創膏）在本作**没有对应指令**
  // （`yml/TrainCommand.yml` 里无名或已被别的号占用）⇒ 不建门、不硬套。
  // ==========================================================================
  150: {
    // AM `COMF150_ディープスロート.ERB:175`（阈值 60）→ 本作 124 深喉
    threshold: 60,
    terms: [
      { abl: A.侍奉精神, cap: 10, mul: 2 },
      { abl: A.抖M气质, cap: 5, mul: 3 },
      { abl: A.精液中毒, cap: 5, mul: 3 },
      { tal: T.害羞, d: -1 },
      { tal: T.否定快感, d: -1 },
      { tal: 238, d: 10 }, // AM TALENT:Ｍ性向 (+10)
    ],
    // NOTE 未移植：ABL:阴茎中毒
  },
  90: {
    // AM `COMF90_手淫.ERB:365`（阈值 14）→ 本作 30 手淫
    threshold: 14,
    terms: [
      { abl: A.侍奉精神, cap: 10, mul: 2 },
      { abl: A.精液中毒, cap: 5, mul: 2 },
      { tal: T.高姿态, d: 10 },
      { tal: T.害羞, d: -3 },
      { tal: T.否定快感, d: -1 },
    ],
    // NOTE 未移植：ABL:阴茎中毒
  },
  144: {
    // AM `COMF144_放尿.ERB:369`（阈值 65）→ 本作 85 放尿
    threshold: 65,
    terms: [
      { abl: A.露出癖, cap: 10, mul: 3 },
      { abl: A.抖M气质, cap: 5, mul: 3 },
      { tal: T.冷静, d: -5 },
      { tal: T.害羞, d: -15 },
      { tal: T.不知羞耻, d: 2 },
    ],
    // NOTE 未移植：推倒中的施虐/受虐 +30、`ABL:受虐属性 == 0` −20（本作无「推倒中」倍率位）、TALENT:清楚
  },

  // ==========================================================================
  // 【2026-10-22 操作者口径 A1：按 AM 补门（批 1）】
  // 下面 14 条是 AM 全树 `@COM_ORDER_COM###` 里原本就有的门，本作原先**一个都没落**。
  // 阈值与逐项系数由 AM 源码自动抽取后人工复核（`scripts` 一次性脚本，见 CHANGELOG）。
  // 键是 **AM 号**（本表惯例），调用点见 `system/train/exec-value-extra.js` 的号对照表。
  // 一律沿用本表既有口径：`未移植` 的轴不硬套（本作没有的素质/装备位直接略过）。
  // ==========================================================================
  6: {
    // AM `COMF6_キスする.ERB:243`（阈值 15）
    threshold: 15,
    terms: [
      { abl: A.侍奉精神, cap: 10, mul: 2 },
      { tal: T.看轻贞操, d: 20 },
      { tal: T.害羞, d: -3 },
      { tal: T.否定快感, d: -1 },
      { tal: 85, d: 5 }, // AM `恋慕` → 本作 85
      { tal: 238, d: 10 }, // AM TALENT:Ｍ性向 (+10)
    ],
  },
  3: {
    // AM `COMF3_自慰.ERB:848`（阈值 33）
    threshold: 33,
    terms: [
      { abl: A.露出癖, cap: 10, mul: 3 },
      { abl: 31, cap: 5, mul: 3 }, // AM `自慰中毒` → 本作 31
      { tal: T.高姿态, d: -5 },
      { tal: T.冷静, d: -5 },
      { tal: T.害羞, d: -15 },
      { tal: T.不知羞耻, d: 2 },
      { tal: T.接受快感, d: 5 },
      { tal: T.否定快感, d: -5 },
    ],
    // NOTE 未移植：TEQUIP 六九式/媚药/振动棒/肛用振动棒/摄像机/野外PLAY（本作无同名位或另有映射）
  },
  13: {
    // AM `COMF13_くぱぁさせる.ERB:908`（阈值 30）
    threshold: 30,
    terms: [
      { abl: A.侍奉精神, cap: 10, mul: 2 },
      { abl: A.露出癖, cap: 10, mul: 3 },
      { abl: A.抖M气质, cap: 5, mul: 3 },
      { tal: T.冷静, d: -5 },
      { tal: T.害羞, d: -15 },
      { tal: T.不知羞耻, d: 2 },
      { tal: T.否定快感, d: -5 },
    ],
    // NOTE 未移植：TALENT:清楚 / TEQUIP 媚药・摄像机・野外PLAY
  },
  91: {
    // AM `COMF91_フェラチオ.ERB:629`（阈值 34）→ 本作 31 口交(奴)
    threshold: 34,
    terms: [
      { abl: A.侍奉精神, cap: 10, mul: 2 },
      { abl: A.精液中毒, cap: 5, mul: 3 },
      { tal: T.害羞, d: -5 },
      { tal: T.否定快感, d: -1 },
      { tal: 238, d: 10 }, // AM TALENT:Ｍ性向 (+10)
    ],
    // NOTE 未移植：ABL:阴茎中毒 / TALENT:男性・掃除中毒
  },
  92: {
    // AM `COMF92_パイズリ.ERB:351`（阈值 30）→ 本作 32 乳交
    threshold: 30,
    terms: [
      { abl: A.侍奉精神, cap: 10, mul: 2 },
      { abl: A.精液中毒, cap: 5, mul: 3 },
      { tal: T.害羞, d: -3 },
      { tal: T.否定快感, d: -1 },
      { tal: T.弄乳狂, d: 10 }, // AM `Ｂ性向`
    ],
    // NOTE 未移植：ABL:阴茎中毒 / TALENT:男性
  },
  93: {
    // AM `COMF93_素股.ERB:161`（阈值 20）→ 本作 33 股间性交
    threshold: 20,
    terms: [
      { abl: A.侍奉精神, cap: 10, mul: 2 },
      { abl: A.精液中毒, cap: 5, mul: 3 },
      { tal: T.害羞, d: -3 },
      { tal: T.否定快感, d: -1 },
    ],
    // NOTE 未移植：ABL:阴茎中毒 / TEQUIP:媚药
  },
  95: {
    // AM `COMF95_足コキ.ERB:265`（阈值 30）→ 本作 38 足交
    threshold: 30,
    terms: [
      { abl: A.抖S气质, cap: 5, mul: 5 },
      { abl: A.侍奉精神, cap: 10, mul: 2 },
      { abl: A.精液中毒, cap: 5, mul: 3 },
      { tal: T.高姿态, d: 10 },
      { tal: T.害羞, d: -5 },
      { tal: T.否定快感, d: -1 },
    ],
    // NOTE 未移植：ABL:阴茎中毒
  },
  97: {
    // AM `COMF97_ぱんつコキ.ERB:223`（阈值 20）→ 本作 212 内褲冲
    threshold: 20,
    terms: [
      { abl: A.侍奉精神, cap: 10, mul: 2 },
      { abl: A.精液中毒, cap: 5, mul: 2 },
      { tal: T.害羞, d: -3 },
      { tal: T.否定快感, d: -1 },
    ],
    // NOTE 未移植：ABL:阴茎中毒
  },
  98: {
    // AM `COMF98_奉仕クンニ.ERB:177`（阈值 30）→ 本作 213 奉仕舐陰
    threshold: 30,
    terms: [
      { abl: A.侍奉精神, cap: 10, mul: 2 },
      { tal: T.害羞, d: -3 },
      { tal: T.否定快感, d: -1 },
    ],
    // NOTE 未移植：TALENT:掃除中毒・男性
  },
  99: {
    // AM `COMF99_シックスナイン.ERB:520`（阈值 43）→ 本作 69 六九式
    threshold: 43,
    terms: [
      { abl: A.侍奉精神, cap: 10, mul: 2 },
      { tal: T.害羞, d: -10 },
      { tal: T.接受快感, d: 3 },
      { tal: T.否定快感, d: -1 },
    ],
    // NOTE 未移植：ABL:阴茎中毒 / TEQUIP:媚药
  },
  101: {
    // AM `COMF101_尻コキ.ERB:129`（阈值 20）→ 本作 214 尻素股
    threshold: 20,
    terms: [
      { abl: A.侍奉精神, cap: 10, mul: 2 },
      { abl: A.精液中毒, cap: 5, mul: 3 },
      { tal: T.害羞, d: -3 },
      { tal: T.否定快感, d: -1 },
    ],
    // NOTE 未移植：ABL:阴茎中毒 / TEQUIP:媚药
  },
  102: {
    // AM `COMF102_胸愛撫させる.ERB:145`（阈值 10）→ 本作 153 胸爱抚奉侍
    threshold: 10,
    terms: [
      { abl: A.侍奉精神, cap: 10, mul: 2 },
      { abl: A.抖S气质, cap: 10, mul: 2 },
      { tal: T.保守的, d: -10 },
      { tal: T.害羞, d: -4 },
      { tal: T.小恶魔, d: 3 },
      { tal: T.否定快感, d: -1 },
    ],
  },
  176: {
    // AM `COMF176_押し倒される.ERB:78`（阈值 24）→ 本作 158 被逆推
    threshold: 24,
    terms: [
      { abl: A.侍奉精神, cap: 10, mul: 2 },
      { abl: A.抖S气质, cap: 5, mul: 3 },
      { tal: T.高姿态, d: 10 },
      { tal: T.害羞, d: -5 },
      { tal: T.否定快感, d: -1 },
    ],
    // NOTE 未移植：TALENT:処女・受け身 / TEQUIP:媚药
  },
  177: {
    // AM `COMF177_二人に押し倒される.ERB:185`（阈值 70）→ 本作 159 被两人逆推
    threshold: 70,
    terms: [
      { abl: A.侍奉精神, cap: 10, mul: 2 },
      { abl: A.抖S气质, cap: 5, mul: 3 },
      { tal: T.高姿态, d: 10 },
      { tal: T.害羞, d: -10 },
      { tal: T.否定快感, d: -5 },
    ],
    // NOTE 未移植：TALENT:処女・受け身 / TEQUIP:媚药
  },
};

const name_of = (table, id) => era.get(`${table}:${id}`) ?? '';

/**
 * 求出某条指令的实行值**连同明细段**（AM `@PRINT_COM_ORDER_COM` 打印的那一行）。
 *
 * 2026-10-22 补：上一版（0.3.6）各指令的门是写在函数里的，判定行带完整算式
 * （`屈服刻印Lv2(6) + 顺从Lv2(8) = 14 < 实行值15`）；0.3.7 把这批门改成
 * 「执行前统一判定」后，只剩一句「实行值 X < 实行值N（这条还做不到）」，
 * 玩家看不到加项。这里把明细一并算出来，供 `exec-value-extra.js` 还原算式。
 *
 * @param {number} id AM 号（`COM_ORDER_GATES` 的键）
 * @param {number} [cid] 目标（缺省取 era_flag.target）
 * @returns {Promise<{value: number, threshold: number, parts: string[]}|null>}
 *   没有这道门时返回 null
 */
async function com_order_com_detail(id, cid = era_flag.target) {
  const spec = COM_ORDER_GATES[id];
  if (!spec) return null;
  const saved = era_flag.target;
  era_flag.target = cid;
  let local;
  let parts;
  let s;
  try {
    const r = await com_order(0, 0);
    local = r.a;
    parts = r.parts;
    s = r.s; // 沿用 com_order 的 S（首项前不加 ' + '，负项不置 S）
  } finally {
    era_flag.target = saved;
  }
  // 明细段：正项前加 ' + '（首项不加），负项一律 ' - '（不查 S，同 com_order 口径）
  const push_term = (label, d) => {
    if (d < 0) {
      parts.push(' - ');
      parts.push(`${label}(${-d})`);
    } else {
      if (s) parts.push(' + ');
      parts.push(`${label}(${d})`);
      s = 1;
    }
  };
  local += exec_bonus; // AM `TFLAG:実行値BOUNS`（通常 0）
  for (const sp of spec.special || []) {
    try {
      if (sp.need(cid)) {
        local += sp.d;
        if (sp.d) push_term(sp.label || '特殊', sp.d);
      }
    } catch (_) {
      /* 条件读不到就算不命中 */
      log_caught_error('system/train/com-order-com:com_order_com_detail', _);
    }
  }
  for (const t of spec.terms) {
    if (t.abl !== undefined) {
      const v = abl(cid, t.abl);
      if (v) {
        const d = Math.min(v, t.cap) * t.mul;
        local += d;
        push_term(`${name_of('ablname', t.abl)}LV${v}`, d);
      }
    } else if (t.tal !== undefined) {
      if (tal(cid, t.tal)) {
        local += t.d;
        push_term(name_of('talentname', t.tal), t.d);
      }
    } else if (t.teq !== undefined) {
      if (teq(cid, t.teq)) {
        local += t.d;
        push_term(name_of('itemname', t.teq), t.d);
      }
    }
  }
  // 【B6】AM `@COM_ORDER_STAIN(部位, 場所)` 的污渍扣分
  //   ⚠ **两个角色来源，别混**：污渍表读 **PLAYER**（AM 写死 `CHECK_STAIN(ARGS,kind,PLAYER)`）、
  //     素质层读 **TARGET**（AM 的 `TALENT:汚臭無視/男性`、`ABL:受虐/施虐/Ａ感覚` 无限定符
  //     ⇒ 被调教对象，即这里的 `cid`）。
  //   除数是 AM 写死的（门 65 无除数、门 88 `/2`），ERB 的 `/` 是整数除。
  if (spec.stain) {
    const st = com_order_stain(spec.stain.place, spec.stain.context, cid, era_flag.player);
    if (st > 0) {
      const d = Math.trunc(st / (spec.stain.div || 1));
      local -= d;
      if (d) push_term('污渍', -d);
    }
  }
  return { value: local, threshold: spec.threshold, parts };
}

/**
 * 求出某条指令的实行值（AM `@COM_ORDER_COM###` 的对应物）。
 *
 * 基座 = 移植侧 `com_order`（`CALL COM_ORDER, ARG` 的对应物）。
 *
 * @param {number} id 指令号
 * @param {number} [cid] 目标（缺省取 era_flag.target）
 * @returns {Promise<number>} 实行值
 */
async function com_order_com_value(id, cid = era_flag.target) {
  const d = await com_order_com_detail(id, cid);
  return d ? d.value : 0;
}

/**
 * 该指令的实行值门是否通过（≥ 阈值）。
 * @param {number} id
 * @param {number} [cid]
 * @returns {Promise<boolean>}
 */
async function com_order_com_ok(id, cid = era_flag.target) {
  const spec = COM_ORDER_GATES[id];
  if (!spec) return true; // 没这道门的指令不受影响
  return (await com_order_com_value(id, cid)) >= spec.threshold;
}

module.exports = {
  COM_ORDER_GATES, com_order_com_value, com_order_com_detail, com_order_com_ok,
  set_exec_bonus, get_exec_bonus,
};
