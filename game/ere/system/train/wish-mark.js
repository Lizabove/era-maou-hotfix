/**
 * @file 淫纹（操作者 2026-10-16 修订决策②：这项要做）。
 *
 * == 来源（AM 原文）==
 * - **等级**：`MARK:淫紋` 1-5。`EVENT_WISH.ERB:961-963`：
 *     `MARK:淫紋 = MEMO_淫紋LV` → `MARK:淫紋 = MAX(MARK:淫紋 + 1, 2)`
 *   ⇒ **首次刻上去给的是 Lv2**（Lv1 是「淫紋贴纸」，见 `:956`）。
 *   上限 5（`:1045 IF MARK:淫紋 <= 4` 才允许再加）。
 * - **计时器**：每次刻绘 `MARK:淫紋時計 = 7`（`:909` / `:945`）。
 *   `SYSTEM.ERB:538-553` 每回合递减：
 *     `SELECTCASE MARK:淫紋時計` → `CASE 1:` 递减后来一句「已经定型了。」/（贴纸则失效）
 *                                 → `CASEELSE:` 只递减
 *   ⇒ **7 天倒数到 0 即「定型」＝永久**；`EVENT_WISH.ERB:138` 的
 *     `IF MARK:淫紋時計 == 0` 是「还可以再刻」的条件 ⇒ 定型后才允许继续加级。
 * - **按等级发素质**：`EVENT_WISH.ERB:992-1042`（见下面 grant_by_level 的逐条注释）。
 * - **附带**：`体力+200 / 精力+5`（`:1007-1012`），以及 `CEQUIP("淫紋")` 的
 *   **装备/露出层**与专属口上。
 *
 * == 本作实现口径（依据 `_codex_audit/audit/DECISIONS.md` 总纲「数值忠实 AM、机制倾向魔王」）==
 * **做**：刻印等级 + 计时器 + 定型 + 按等级发 6 项素质 + 体力/精力加成。
 * **不做（② 未纳入的部分，逐条记档）**：
 *   1. AM 的**授予源是它独有的「愿望系统」**（`EVENT_WISH`，要花「願望」点数）。
 *      本作没有愿望系统 ⇒ 按「机制倾向魔王」改由**商店道具**授予
 *      （`well_used_talents` 那种「买了立刻用」的持有型/使用型道具，见 `page-item-shop.js`
 *      的 `USE_ITEMS` 家族）—— 一次购买加一级。
 *   2. **淫纹的装备位 / 露出判定**（`CEQUIP("淫紋")`、`CHECK_CLO("淫紋露出")`）——
 *      那是 AM 的服装子系统，本作 `cflag:40/41/42` 的服装模型里没有对应位，且篇幅独立。
 *   3. **专属口上**（`KOJO_WISH`）与刻绘动画（`ANIME_LEVELUP_淫紋`）。
 *   4. **淫紋贴纸**（`CFLAG:淫紋贴纸`）那一支 —— 它是「时效性贴纸」，靠道具；
 *      本作只做「刻上去 → 7 天后定型」的永久线。
 *
 * == 槽位 ==
 *   `mark:5`  淫紋等级（0-5，`yml/Mark.yml`）—— 给具名表/情报界面读
 *   `portcflag:{cid}:淫纹等级` —— 本模块直连读写的同义字段（两者由 set_level 同步写）
 *   `portcflag:{cid}:淫纹时计` —— 淫纹時計（每回合递减，0 = 已定型/可再刻）
 *
 * ⚠ 槽位选择踩过一次坑，记档：最初用 `tflag:901`，但本作 `yml/TFlag.yml` 头注写明
 *   「调教中的临时旗标（**一维，非按角色**）」⇒ 全局槽，而淫纹時計**必须按角色**。
 *   改 `cflag:900` 也不对：本项目明文规矩是 **ADR-0001「新字段落在自造扩展表」**，
 *   `yml/PortCFlag.yml` 头注：「二次开发新增的按角色字段**一律落此，不占既有表的空闲区段
 *   （空闲区段不可信）**」。⇒ 最终落 `portcflag`（`yml/PortCFlag.yml` 已登记 3 个字段）。
 */

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { chara_callname } = require('#/utils/callname-utils');

/** `mark:5` 淫纹等级（给具名表/情报界面读的那份） */
const M_YIN = 5;
/** `portcflag:{cid}:淫纹等级` —— 本模块直连读写的同义字段 */
const PF_YIN_LEVEL = '淫纹等级';
/** `portcflag:{cid}:淫纹时计`（AM `MARK:淫紋時計`） */
const PF_YIN_TIMER = '淫纹时计';
/** `portcflag:{cid}:淫纹部位·躯干`（sites 0..6，每部位 3 bit） */
const PF_YIN_SITES_LO = '淫纹部位·躯干';
/** `portcflag:{cid}:淫纹部位·肢颜`（sites 7..12，每部位 3 bit） */
const PF_YIN_SITES_HI = '淫纹部位·肢颜';

/** 单部位最大刻绘阶段 */
const MAX_SITE_STAGE = 4;

/** 阶段色值（由浅粉渐变至深渊艳粉） */
const YIN_STAGE_COLORS = ['', '#f4a6c8', '#f07ab0', '#ee4d9b', '#ff2e93'];

/** 阶段名称 */
const YIN_STAGE_LABELS = ['', '初刻', '绽放', '侵蚀', '深渊'];

/** 13 个可刻绘部位与 4 阶段纯 Unicode 纹样（无生僻私用区，兼顾 EraMono SC / MS Mincho） */
const YIN_SITES = [
  { id: 0, key: 'lower_abdomen', label: '下腹部', patterns: ['', '~ε♡з~', '❦~ε♡з~❧', '❦✦ε♥з✦❧', '❖❦✧ε♥з✧❧❖'] },
  { id: 1, key: 'abdomen', label: '腹部', patterns: ['', '·ε♡з·', '❧·ε♡з·❦', '❧✧ε♥з✧❦', '✦❧✧ε♥з✧❦✦'] },
  { id: 2, key: 'left_breast', label: '左乳房', patterns: ['', '·з♡ε·', '❦·з♥ε·✦', '❦~з♥ε·✧❧', '❖❦~з♥ε·✧❧❖'] },
  { id: 3, key: 'right_breast', label: '右乳房', patterns: ['', '·ε♡з·', '✦·ε♥з·❧', '❦✧·ε♥з~❧', '❖❦✧·ε♥з~❧❖'] },
  { id: 4, key: 'left_hip', label: '左臀部', patterns: ['', '~з♡ε~', '❧~з♡ε~❦', '❧✦з♥ε✦❦', '✦❧✦з♥ε✦❦✦'] },
  { id: 5, key: 'right_hip', label: '右臀部', patterns: ['', '~ε♡з~', '❦~ε♡з~❧', '❦✦ε♥з✦❧', '✦❦✦ε♥з✦❧✦'] },
  { id: 6, key: 'back', label: '后背', patterns: ['', '∫ ·♡· ∫', '∫~·ღ♡ღ·~∫', '∫☽✦ε♥з✦☾∫', '∫☽❦✧ε♥з✧❧☾∫'] },
  { id: 7, key: 'throat', label: '喉下部', patterns: ['', '(♡)', '☾♡☽', '☾ღ♥ღ☽', '✧☾❦♥❧☽✧'] },
  { id: 8, key: 'forehead', label: '额头', patterns: ['', '·◇·', '✧◇✧', '✦☾◈☽✦', '❖✧☾♥☽✧❖'] },
  { id: 9, key: 'left_cheek', label: '左颊', patterns: ['', '♡·◇', '♥·❖', '♥✧❖·✦', '♥✦❖✧❧'] },
  { id: 10, key: 'right_cheek', label: '右颊', patterns: ['', '◇·♡', '❖·♥', '✦·❖✧♥', '❦✧❖✦♥'] },
  { id: 11, key: 'left_thigh', label: '左内股', patterns: ['', '│♡▲', '│∫♥▲', '│∫✧♥▲', '║∫❦♥✧▲'] },
  { id: 12, key: 'right_thigh', label: '右内股', patterns: ['', '▲♡│', '▲♥∫│', '▲♥✧∫│', '▲✧♥❦∫║'] },
];

/** 每次刻绘把定型倒计时重置为 3 天（适配本作 100 日主线节奏） */
const TIMER_ON_ENGRAVE = 3;

/** 素质号（`yml/Talent.yml`）—— 已有 42/43/346，本次新建 348-351 */
const T_EASY_WET = 42; // 容易湿（有等级）
const T_HARD_WET = 43; // 不易湿
const T_WOMB_LOOSE = 346; // 子宫口弛缓（决策⑥新建）
const T_SEMEN_ABSORB = 348; // 吸精体质（本次新建）
const T_WOMB_SENS = 349; // 子宫性感（本次新建）
const T_ESTRUS = 350; // 发情体质（本次新建）
const T_EJAC_UP = 351; // 射精量强化（本次新建）

/** 吸精体质的等级上限：AM 用 `CSVTALENT` 表查上限（`:1014`），本作无该表 ⇒ 取一个保守值并记档。 */
const SEMEN_ABSORB_MAX = 5;

const get = (k) => era.get(k) || 0;
const mark = (cid, i) => get(`mark:${cid}:${i}`);
const pf = (cid, field) => get(`portcflag:${cid}:${field}`);
const tal = (cid, i) => get(`talent:${cid}:${i}`);

/**
 * 淫纹等级（0 = 无）。**以 `portcflag:淫纹等级` 为准**（本模块唯一的真相源），
 * 只在为空而 `mark:5` 有值（老档/外部写入）时回落它，并把两端拉平。
 */
function yin_level(cid) {
  const v = pf(cid, PF_YIN_LEVEL);
  if (v) return v;
  const m = mark(cid, M_YIN);
  if (m) era.set(`portcflag:${cid}:${PF_YIN_LEVEL}`, m); // 拉平
  return m;
}

/** 写等级：**两份都写**（`portcflag` 给本模块、`mark:5` 给具名表/情报界面）。 */
function set_level(cid, lv) {
  era.set(`portcflag:${cid}:${PF_YIN_LEVEL}`, lv);
  era.set(`mark:${cid}:${M_YIN}`, lv);
}

/** 時計剩余（0 = 已定型或从未刻）。按角色，走 `portcflag`。 */
function yin_timer(cid = era_flag.target) {
  return pf(cid, PF_YIN_TIMER);
}

/** 是否已定型（刻过且時計已归 0） */
function yin_fixed(cid) {
  return yin_level(cid) > 0 && yin_timer(cid) === 0;
}

/** 读取位打包原始阶段（0..4） */
function raw_site_stage(cid, site_id) {
  if (!Number.isInteger(site_id) || site_id < 0 || site_id >= YIN_SITES.length) return 0;
  const field = site_id < 7 ? PF_YIN_SITES_LO : PF_YIN_SITES_HI;
  const shift = site_id < 7 ? site_id * 3 : (site_id - 7) * 3;
  const v = (pf(cid, field) >>> shift) & 7;
  return Math.min(MAX_SITE_STAGE, Math.max(0, v));
}

/** 写入位打包阶段（0..4） */
function write_site_stage(cid, site_id, stage) {
  if (!Number.isInteger(site_id) || site_id < 0 || site_id >= YIN_SITES.length) return;
  const field = site_id < 7 ? PF_YIN_SITES_LO : PF_YIN_SITES_HI;
  const shift = site_id < 7 ? site_id * 3 : (site_id - 7) * 3;
  const clamped = Math.min(MAX_SITE_STAGE, Math.max(0, Math.trunc(stage)));
  const cur = pf(cid, field) | 0;
  const next = (cur & ~(7 << shift)) | ((clamped & 7) << shift);
  era.set(`portcflag:${cid}:${field}`, next);
}

/** 是否已存在显式部位记录（区分老档仅存 mark:5 的情况） */
function has_explicit_sites(cid) {
  return (pf(cid, PF_YIN_SITES_LO) || 0) !== 0 || (pf(cid, PF_YIN_SITES_HI) || 0) !== 0;
}

/** 老档仅有总等级（mark:5 = 2..5）而无部位位图时，默认映射到下腹部阶段 1..4 */
function legacy_abdomen_stage(cid) {
  if (has_explicit_sites(cid)) return 0;
  const lv = yin_level(cid);
  return lv > 0 ? Math.min(MAX_SITE_STAGE, Math.max(1, lv - 1)) : 0;
}

/** 获取指定部位的当前阶段（0..4），兼容老档 */
function get_site_stage(cid, site_id) {
  if (!Number.isInteger(site_id) || site_id < 0 || site_id >= YIN_SITES.length) return 0;
  if (site_id === 0 && !has_explicit_sites(cid)) return legacy_abdomen_stage(cid);
  return raw_site_stage(cid, site_id);
}

/** 获取指定部位与阶段对应的纯文本纹样 */
function get_site_pattern(site_id, stage) {
  const site = YIN_SITES[site_id];
  if (!site) return '';
  const s = Math.min(MAX_SITE_STAGE, Math.max(0, Math.trunc(stage)));
  return site.patterns[s] || '';
}

/** 返回角色全部已刻绘部位条目（按 YIN_SITES 顺序） */
function get_engraved_sites(cid) {
  const out = [];
  for (const site of YIN_SITES) {
    const stage = get_site_stage(cid, site.id);
    if (stage <= 0) continue;
    out.push({
      id: site.id,
      key: site.key,
      label: site.label,
      stage,
      stageLabel: YIN_STAGE_LABELS[stage] || '',
      pattern: site.patterns[stage] || '',
      color: YIN_STAGE_COLORS[stage] || '#f07ab0',
    });
  }
  return out;
}

/** 是否仍有可继续刻绘或深化的部位 */
function has_upgradable_site(cid) {
  return YIN_SITES.some((s) => get_site_stage(cid, s.id) < MAX_SITE_STAGE);
}

/** 现在能不能刻（定型倒计时归 0，且总等级未满 5 或仍有部位未满阶） */
function can_engrave(cid) {
  return yin_timer(cid) === 0 && (yin_level(cid) < 5 || has_upgradable_site(cid));
}

const msg = (s) => era.printAndWait(s);

/**
 * 该角色是否「有阴茎」（男 TALENT:121 / 扶她 TALENT:122）。
 * 淫纹的几项素质里只有「射精量强化」是**必须有阴茎才有意义**的（它管射精量），
 * AM 的授予段（`EVENT_WISH.ERB:1041-1049`）没有性别门 ⇒ 女性刻纹也会拿到，
 * 情报页就会出现「玛奥（女）· 射精量强化 · 射出来的量比常人多」（玩家 2026-10-29 报）。
 * 处理：授予层加门（本函数），显示层同门（`page/components/chara-talents.js`），
 * 老存档里已经挂上的由 `purge_penis_only_talents()` 在下一次淫纹计时里清掉。
 * @param {number} cid
 * @returns {boolean}
 */
function has_penis(cid) {
  return tal(cid, 121) !== 0 || tal(cid, 122) !== 0;
}

/**
 * 清理「无阴茎却挂着射精量强化」的历史数据（本作 0.6.8 之前刻过淫纹的女性会有）。
 * 幂等、静默：只在真的需要清时写一次，不打印（进回合循环不打扰玩家）。
 * @returns {number} 本次清掉的角色数
 */
function purge_penis_only_talents() {
  const targets = era.getAddedCharacters ? era.getAddedCharacters() : [];
  let cleaned = 0;
  for (const cid of targets) {
    if (cid > 0 && !has_penis(cid) && tal(cid, T_EJAC_UP)) {
      era.set(`talent:${cid}:${T_EJAC_UP}`, 0);
      cleaned += 1;
    }
  }
  return cleaned;
}

/**
 * 按等级发放素质（AM `EVENT_WISH.ERB:992-1042` 逐条）。
 * 只在「购买者本人即目标」时执行 —— 商店道具版恒成立（AM 的 `TARGET_WISH == TARGET`）。
 * @param {number} cid 目标
 */
async function grant_by_level(cid) {
  const lv = yin_level(cid);
  const who = chara_callname(cid);
  const is_male = tal(cid, 122) !== 0; // TALENT:122 男人

  // :992-1003 —— 女性：容易湿（先去掉不易湿）；Lv5 时若 <=2 再 +1
  if (!is_male) {
    if (tal(cid, T_HARD_WET)) {
      era.set(`talent:${cid}:${T_HARD_WET}`, 0);
      await msg(`＜${who}失去了[不易湿]>`);
    } else if (!tal(cid, T_EASY_WET)) {
      era.set(`talent:${cid}:${T_EASY_WET}`, 1);
      await msg(`＜${who}获得了[容易湿]>`);
    } else if (lv === 5 && tal(cid, T_EASY_WET) <= 2) {
      era.set(`talent:${cid}:${T_EASY_WET}`, tal(cid, T_EASY_WET) + 1);
      await msg(`＜${who}的[容易湿]上升为LV${tal(cid, T_EASY_WET)}＞`);
    }
  }

  // :1014-1017 —— 吸精体質（LV>=3，未达上限则 +1）
  if (lv >= 3 && tal(cid, T_SEMEN_ABSORB) < SEMEN_ABSORB_MAX) {
    era.set(`talent:${cid}:${T_SEMEN_ABSORB}`, tal(cid, T_SEMEN_ABSORB) + 1);
    await msg(`＜${who}的吸精体质上升为LV${tal(cid, T_SEMEN_ABSORB)}＞`);
  }

  // :1019-1022 —— 子宮性感（LV>=3 且女性）
  if (lv >= 3 && !is_male && !tal(cid, T_WOMB_SENS)) {
    era.set(`talent:${cid}:${T_WOMB_SENS}`, 1);
    await msg(`＜${who}获得了[子宫性感]>`);
  }

  // :1024-1027 —— 発情体質（LV>=4）
  if (lv >= 4 && !tal(cid, T_ESTRUS)) {
    era.set(`talent:${cid}:${T_ESTRUS}`, 1);
    await msg(`＜${who}获得了[发情体质]>`);
  }

  // :1029-1032 —— 子宮口弛緩（LV>=5 且女性）
  if (lv >= 5 && !is_male && !tal(cid, T_WOMB_LOOSE)) {
    era.set(`talent:${cid}:${T_WOMB_LOOSE}`, 1);
    await msg(`＜${who}的子宫口柔软性上升、获得了[子宫口弛缓]>`);
  }

  // :1034-1042 —— 射精量強化：LV>=4 给 2；LV<=3 给 1（原本 <2 / ==0 才动）
  // ⚠ 本作加门：**没有阴茎的（纯女性）不给** —— AM 原文（`EVENT_WISH.ERB:1041-1049`）
  //   没有性别门，于是女性刻淫纹也会拿到「射出来的量比常人多」，玩家报过。
  if (has_penis(cid)) {
    if (lv >= 4 && tal(cid, T_EJAC_UP) < 2) {
      era.set(`talent:${cid}:${T_EJAC_UP}`, 2);
      await msg(`＜${who}获得了[射精量强化]>`);
    } else if (lv <= 3 && !tal(cid, T_EJAC_UP)) {
      era.set(`talent:${cid}:${T_EJAC_UP}`, 1);
      await msg(`＜${who}获得了[射精量强化]>`);
    }
  }
}

/**
 * 互动选择要刻绘或深化的淫纹部位。
 * @param {number} cid 目标角色
 * @returns {Promise<number>} 选中的部位 ID（0..12），取消返回 -1
 */
async function choose_yin_site(cid) {
  const who = chara_callname(cid);
  while (true) {
    const engraved_count = get_engraved_sites(cid).length;
    era.drawLine();
    era.print(
      `请选择要为 ${who} 刻绘或深化淫纹的部位（单部位上限阶段 ${MAX_SITE_STAGE}，当前总等级 Lv.${yin_level(cid)}，已刻 ${engraved_count}/${YIN_SITES.length} 处）：`,
    );
    for (const site of YIN_SITES) {
      const stage = get_site_stage(cid, site.id);
      let desc;
      if (stage === 0) {
        desc = `${site.label}　未刻绘 → 初刻 ${site.patterns[1]}`;
      } else if (stage < MAX_SITE_STAGE) {
        desc = `${site.label}　阶段${stage}→${stage + 1} ${site.patterns[stage + 1]}`;
      } else {
        desc = `${site.label}　已满阶 ${site.patterns[MAX_SITE_STAGE]}`;
      }
      era.printButton(desc, site.id, { disabled: stage >= MAX_SITE_STAGE });
    }
    era.drawLine();
    era.printButton('取消返回', 999);
    const pick = await era.input();
    if (pick === 999) return -1;
    if (
      Number.isInteger(pick) &&
      pick >= 0 &&
      pick < YIN_SITES.length &&
      get_site_stage(cid, pick) < MAX_SITE_STAGE
    ) {
      return pick;
    }
  }
}

/**
 * 刻绘一次淫纹：
 *   - 写入指定部位（默认 0 下腹部），旧档首次扩刻时自动固化原下腹部阶段；
 *   - 总等级 `MAX(旧+1, 2)`（上限 5，仅总等级提升时加体力/精力与按等级发素质）；
 *   - 每次刻绘都将定型倒计时重置为 3 天。
 * @param {number} cid 目标
 * @param {number} [site_id=0] 部位 ID（0..12）
 * @returns {Promise<number>} 新的总等级（0 = 未刻，例如计时未归 0 或该部位已满阶）
 */
async function engrave_yin(cid, site_id = 0) {
  if (!can_engrave(cid)) return 0;
  if (!Number.isInteger(site_id) || site_id < 0 || site_id >= YIN_SITES.length) return 0;
  const site = YIN_SITES[site_id];
  const cur_stage = get_site_stage(cid, site_id);
  if (cur_stage >= MAX_SITE_STAGE) return 0;

  const who = chara_callname(cid);
  const old_lv = yin_level(cid);
  if (!has_explicit_sites(cid) && old_lv > 0) {
    write_site_stage(cid, 0, legacy_abdomen_stage(cid));
  }
  const next_stage = Math.min(MAX_SITE_STAGE, cur_stage + 1);
  write_site_stage(cid, site_id, next_stage);

  const lv = old_lv < 5 ? Math.max(old_lv + 1, 2) : old_lv;
  const lv_up = lv > old_lv;
  if (lv_up) {
    set_level(cid, lv); // 两份都写（portcflag + mark:5）
    era.add(`base:${cid}:0`, 200); // BASE:体力
    era.add(`maxbase:${cid}:0`, 200); // MAXBASE:体力
    era.add(`base:${cid}:1`, 5); // BASE:精力
    era.add(`maxbase:${cid}:1`, 5); // MAXBASE:精力
  }
  era.set(`portcflag:${cid}:${PF_YIN_TIMER}`, TIMER_ON_ENGRAVE);
  const pattern = site.patterns[next_stage] || '';
  await msg(
    `＜${who}的【${site.label}】刻下了淫纹（${YIN_STAGE_LABELS[next_stage]}） ${pattern}＞`,
  );
  if (lv_up) {
    await msg(`＜${who}获得了淫纹LV${lv}＞`);
    await grant_by_level(cid);
  }
  return lv;
}

/**
 * 每回合递减一次（AM `SYSTEM.ERB:538-553`）。
 * `CASE 1` ⇒ 递减后来一句「已经定型了。」；`CASEELSE` ⇒ 只递减。
 * （AM 的「贴纸失效」那一支按文件头取舍 4 不做。）
 * @returns {Promise<boolean>} 本回合是否刚定型
 */
async function tick_yin() {
  // 按角色逐个递减（淫纹時計在 portcflag，是按角色字段）。
  // AM 的 `SYSTEM.ERB:537 FOR LCOUNT, 1, CHARANUM` 就是这个全角色循环 ⇒ 用 getAddedCharacters。
  // 顺手做一次「无阴茎却挂着射精量强化」的历史数据清洗（幂等、静默，见 purge_penis_only_talents）。
  purge_penis_only_talents();
  const targets = era.getAddedCharacters ? era.getAddedCharacters() : [];
  let just_fixed = false;
  for (const cid of targets) {
    const t = yin_timer(cid);
    if (t <= 0) continue; // 0 = 已定型或从未刻
    era.set(`portcflag:${cid}:${PF_YIN_TIMER}`, t - 1);
    if (t === 1) {
      // 归 0 —— 定型（AM `SYSTEM.ERB:548-549`「已经定型了。」）
      await msg(`${chara_callname(cid)}的淫纹已经定型了。`);
      just_fixed = true;
    }
  }
  return just_fixed;
}

module.exports = {
  M_YIN,
  PF_YIN_LEVEL,
  PF_YIN_TIMER,
  PF_YIN_SITES_LO,
  PF_YIN_SITES_HI,
  MAX_SITE_STAGE,
  YIN_SITES,
  YIN_STAGE_COLORS,
  YIN_STAGE_LABELS,
  TIMER_ON_ENGRAVE,
  has_penis,
  purge_penis_only_talents,
  yin_level,
  set_level,
  yin_timer,
  yin_fixed,
  get_site_stage,
  get_site_pattern,
  get_engraved_sites,
  has_upgradable_site,
  can_engrave,
  choose_yin_site,
  engrave_yin,
  grant_by_level,
  tick_yin,
};
