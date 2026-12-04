/**
 * @file 「使い込まれ素質の自動取得」——操作者决策⑥要搬的那段。
 *
 * == 来源 ==
 * AM `TRAIN/AFTERTRA.ERB:474-504`（整段挂在 `CONFIG("被烂熟使用素质的自動獲得")` 下）：
 *
 *   :476-482  膣口弛緩    EXP:Ｖ経験 >= 300+RAND:100 && EXP:Ｖ拡張経験 >= 20+RAND:30 && ABL:Ｖ拡張 >= SIZE("極太")+RAND:2
 *   :483-489  子宮口弛緩  EXP:子宮口経験 >= 50+RAND:50 && EXP:子宮姦経験 >= 10+RAND:10 && (TALENT:淫壷 || EXP:出産経験 || MARK:淫紋 || EXP:子宮姦経験 >= 20)
 *   :491-496  縦深菊穴    EXP:Ａ経験 >= 300+RAND:100 && EXP:Ａ拡張経験 >= 20+RAND:30 && ABL:Ａ拡張 >= SIZE("極太")+RAND:2
 *   :497-503  尿道口弛緩  EXP:尿道経験 >= 300+RAND:100 && EXP:尿道拡張経験 >= 20+RAND:30 && ABL:尿道拡張 >= SIZE("短小")+RAND:2
 *
 * 每项都是「尚未持有 ⇒ 三条都过 ⇒ 印两句 + 授予」。
 *
 * == 移植口径（依据 `_codex_audit/audit/DECISIONS.md`）==
 * ⑥「要搬，这块是代入感蛮重要的部分」；⑦「**数值忠实 AM、机制倾向魔王**」。
 *
 * 轴对照（**本作号段与 AM 不同**，逐条核过 `yml/Exp.yml` `yml/Abl.yml`）：
 *   AM EXP:Ｖ経験(11?)        → 本作 `exp:0 私处经验`
 *   AM EXP:Ｖ拡張経験         → 本作 `exp:52 私处扩张经验`
 *   AM EXP:Ａ経験             → 本作 `exp:1 肛门经验`
 *   AM EXP:Ａ拡張経験         → 本作 `exp:53 肛门扩张经验`
 *   AM EXP:尿道経験           → 本作 `exp:67 尿道经验`
 *   AM EXP:尿道拡張経験       → 本作 `exp:59 尿道扩张经验`
 *   AM ABL:尿道拡張           → 本作 `abl:18 尿道扩张`（**有**）
 *   AM ABL:Ｖ拡張 / Ａ拡張    → **本作没有这两条轴**（`yml/Abl.yml` 只有尿道扩张 18/19）
 *
 * ⚠ **因此两处按 ⑦「机制倾向魔王」做了取舍，在此明记**：
 *   1. **膣口弛緩 / 縦深菊穴 的第三条 `ABL:Ｖ拡張/Ａ拡張 >= SIZE("極太")+RAND:2` 无法表达** ——
 *      本作没有这两条等级轴（扩张只以「经验」形式存在）。⇒ 该条**略去**，只保留两条经验门。
 *      代价：会比 AM **稍微容易**获得这两项（少了「扩张等级够粗」这道）。
 *   2. **子宮口弛緩 已启用**（【审计修正 2026-10-17】）—— 原注释说「两条经验
 *      `子宮口経験` / `子宮姦経験` 在本作不存在、`淫紋` 不搬 ⇒ 条件恒假」✗，该前提
 *      **已过时**：两条轴由 C3 落地为 **`exp:134 / exp:136`**（§62/§63），淫紋由
 *      `wish-mark.js` 落地为 **`mark:5`**（决策②），`出産経験` = `exp:60 生育经验`。
 *      ⇒ 授予闸照 AM 的四选一**真实判定**（见主函数 ② 段）。
 *
 * == 调用点 ==
 * `system/train/train-loop.js` 的 `run_aftertrain()`：`emit('EVENTEND')` **之后**、`era.endTrain()` **之前**
 * —— 与 AM 把这段放在 AFTERTRA 的位置一致（都要求调教域表还在，读的是 train/扩张经验）。
 */

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
// ⚠ `chara_callname` **不是全局**（`node --check` 不会报，运行时才炸）——
//   必须先 require。全库同款用法见 `chara/chara-custom.js:60` 等。
const { chara_callname } = require('#/utils/callname-utils');

/** 本作 talent 号（`yml/Talent.yml`） */
const T_PUSSY_LOOSE = 345; // 膣口弛缓（本次新建）
const T_WOMB_LOOSE = 346; // 子宫口弛缓（本次新建；2026-10-17 起条件已启用）
const T_DEEP_ANUS = 347; // 縦深菊穴（本次新建）
const T_URETHRA_LOOSE = 331; // 尿道口弛缓（既有）

/** 本作 exp 号 */
const E_V = 0; // 私处经验 ← AM Ｖ経験
const E_V_DILATE = 52; // 私处扩张经验 ← AM Ｖ拡張経験
const E_A = 1; // 肛门经验 ← AM Ａ経験
const E_A_DILATE = 53; // 肛门扩张经验 ← AM Ａ拡張経験
const E_URETHRA = 67; // 尿道经验
const E_URETHRA_DILATE = 59; // 尿道扩张经验
// 【审计修正 2026-10-17】子宮口弛緩 授予闸用（C3 落地的两条轴 + 既有的出産経験/淫壶/淫纹）
const E_WOMB_MOUTH = 134; // 子宮口経験 ← AM `EXP:子宮口経験`（C3 166/167 落地）
const E_WOMB_SEX = 136; // 子宮姦経験 ← AM `EXP:子宮姦経験`（同上）
const E_BIRTH = 60; // 出産経験 ← 本作 `exp:60 生育经验`
const T_INFULL = 232; // `TALENT:淫壷` → 本作 `talent:232 淫壶`
const MARK_YIN = 5; // `MARK:淫紋` → 本作 `mark:5`（wish-mark.js）

const get = (k) => era.get(k) || 0;
const exp = (cid, i) => get(`exp:${cid}:${i}`);
const abl = (cid, i) => Math.floor(get(`abl:${cid}:${i}`));
const tal = (cid, i) => get(`talent:${cid}:${i}`);
// ⚠ ere 没有 `era.rand`（官方 API 文档里不存在任何随机函数，见 era-basic-dev 与
// era-engine-api 两份知识源）⇒ 原先的 `era.rand ? era.rand(n) : Math.random() * n`
// 前半段是**永远走不到的死分支**，已删。范围仍是 `0..n-1`，与 ERB `RAND:N` 一致。
const rnd = (n) => Math.floor(Math.random() * n);

/** AM `SIZE("極太")` —— 本作尺寸表里没有「極太」，取尿道族同表的「腕粗=9」为最近的大号（见 com-urethra.js 的 SIZE_TABLE）。*/
const SIZE_KYOKUTAI = 9;

/**
 * 授予一项「用过度」素质：印 AM 的两句 + 置 1。
 * @param {number} cid 目标
 * @param {number} talent_id 素质号
 * @param {string} line1 AM `:478/:485/:493/:499` 的第一句
 * @param {string} name 素质名（用于第二句）
 */
async function grant(cid, talent_id, line1, name) {
  const who = chara_callname(cid); // 全局函数（与 com-urethra.js 同源）
  if (line1) await era.printAndWait(line1.replace(/%CALLNAME:TARGET%/g, who));
  await era.printAndWait(`${who}获得了_黄色_[${name}]_。`);
  era.set(`talent:${cid}:${talent_id}`, 1);
}

/**
 * 主入口：调教结束时调用一次。
 * 逐项与 AM `AFTERTRA.ERB:474-504` 对齐；每项都先查「尚未持有」。
 * @param {number} [cid] 目标（缺省取 `era_flag.target`）
 */
async function well_used_talents(cid = era_flag.target) {
  if (cid === undefined || cid === null || cid < 0) return;

  // ① 膣口弛緩（AM :476-482）——第三条 ABL:Ｖ拡張 无法表达，略（见文件头取舍 1）
  if (!tal(cid, T_PUSSY_LOOSE)) {
    if (
      exp(cid, E_V) >= 300 + rnd(100) &&
      exp(cid, E_V_DILATE) >= 20 + rnd(30)
    ) {
      await grant(cid, T_PUSSY_LOOSE, '的膣口、似乎是使用过度了。', '膣口弛缓');
    }
  }

  // ② 子宮口弛緩（AM :483-489）
  //   【审计修正 2026-10-17】原先条件恒假（前提「两条经验轴缺 + 淫紋不搬」已过时）⇒
  //   照 AM 的四选一**真实判定**。轴对照：`EXP:子宮口経験`→`exp:134`、
  //   `EXP:子宮姦経験`→`exp:136`、`TALENT:淫壷`→`tal:338`、`EXP:出産経験`→`exp:60`、
  //   `MARK:淫紋`→`mark:5`。
  if (!tal(cid, T_WOMB_LOOSE)) {
    const has_womb_gate =
      tal(cid, T_INFULL) ||
      exp(cid, E_BIRTH) >= 1 ||
      (era.get(`mark:${cid}:${MARK_YIN}`) || 0) !== 0 ||
      exp(cid, E_WOMB_SEX) >= 20;
    if (
      exp(cid, E_WOMB_MOUTH) >= 50 + rnd(50) &&
      exp(cid, E_WOMB_SEX) >= 10 + rnd(10) &&
      has_womb_gate
    ) {
      await grant(cid, T_WOMB_LOOSE, '的子宫口、在多次地插入下感觉变松了一些。', '子宫口弛缓');
    }
  }

  // ③ 縦深菊穴（AM :491-496）——同取舍 1
  if (!tal(cid, T_DEEP_ANUS)) {
    if (
      exp(cid, E_A) >= 300 + rnd(100) &&
      exp(cid, E_A_DILATE) >= 20 + rnd(30)
    ) {
      await grant(cid, T_DEEP_ANUS, '的尻穴、由于过度的使用变成了_黄色_[纵深菊穴]_。', '纵深菊穴');
    }
  }

  // ④ 尿道口弛緩（AM :497-503）——三项轴本作齐全（exp:67 / exp:59 / abl:18），**完整照 AM**
  if (!tal(cid, T_URETHRA_LOOSE)) {
    if (
      exp(cid, E_URETHRA) >= 300 + rnd(100) &&
      exp(cid, E_URETHRA_DILATE) >= 20 + rnd(30) &&
      abl(cid, 18) >= 3 + rnd(2) // AM `SIZE("短小")` = 3
    ) {
      await grant(cid, T_URETHRA_LOOSE, '的尿道口、似乎是使用过度了。', '尿道口弛缓');
    }
  }
}

module.exports = { well_used_talents, SIZE_KYOKUTAI };
