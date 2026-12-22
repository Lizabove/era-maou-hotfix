/**
 * @file 体位互斥（操作者 2026-10-16 修订决策②：**这项要做**）。
 *
 * == 来源（AM 原文，逐字）==
 * `COMF/COMABLE_DEF.ERB:78-89`：
 *
 *     ;禁止体位など
 *     CASE 60, 70, 83
 *         SIF INSERT("背面座位")
 *             RETURNF 1          （拒）
 *     CASE 61, 71, 84
 *         SIF INSERT("対面座位")
 *             RETURNF 1
 *     CASE 63, 73, 86
 *         SIF INSERT("後背位") || INSERT("背面座位")
 *             RETURNF 1
 *     CASE 64, 74, 85
 *         SIF INSERT("正常位") || INSERT("対面座位")
 *             RETURNF 1
 *
 * ⇒ **是「部分互斥」**：不是「任意换位都禁」，而是**每一组各被特定的一两组挡**。
 *   AM 的本意是「正插在某个体位里时，这几组要先拆了才能换过去」——
 *   玩家因此需要**先换到一个不被挡的体位**再换目标体位（两步），而不是一步直切。
 *
 * == ⚠⚠ 一处**重要的层级事实**（2026-10-16 补记，来自 `DEF-2A3` 的验证者订正）==
 * 上面这四组 **不是无条件生效的** ✗ —— 它在 `COMABLE_DEF.ERB` 里的真实层级是：
 *
 *     :55  IF CONFIG("立位")
 *     :56      SIF TRAIN_GENRE("立位可能", ARG) == 0 → RETURNF 1
 *     :58-63   IF TRAIN_GENRE("火车便当位挿入", ARG) → 阴茎尺寸 / 娇小 / 大力士 三道
 *     :64-65   SIF TRAIN_GENRE("尿道挿入", ARG) && PENIS(TARGET) → RETURNF 1
 *     :67      SELECTCASE ARG
 *     :70-76   CASE 自慰 / CASE 肛門愛撫·胸愛撫·阴部愛撫·指挿入·尿道指挿入（火车便当位专用）
 *     :78-89   ← **本文件实现的那四组**
 *     :90      ENDSELECT
 *     :91  ENDIF
 *
 * ⇒ **整块（含这四组）都在 `IF CONFIG("立位")` 里** —— 只有开了「立位」这个**配置项**
 *   才生效。验证者原话：「fix 提议『在 able20/21/… 加互斥』会**在立位关闭（＝移植侧恒态）时
 *   引入 AM 根本没有的限制**，属于把 AM 的条件门扩大成无条件门。」
 *
 * ⇒ **本实现是无条件的**，与 AM 原文**有这一层差异**。理由与处置见下：
 *   - 操作者 2026-10-16 明确拍板「体位互斥**要做**」（原话：「② 里面我觉得体位互斥、
 *     3P互斥跟淫纹确实可以做一下」）⇒ 这个行为是**要的**。
 *   - 但移植侧**没有 `CONFIG("立位")` 这个配置项**（全库 grep「立位」零命中），
 *     也没有 `INSERT()` / `火车便当位` / `TALENT:大力士` 那一整套前提
 *     ⇒ **无法照 AM 做「开关打开才生效」**。
 *   - 故当前取**无条件生效**，并把这一处**记为与 AM 的已知差异**（属**新的口径分歧**，
 *     已在 §11.31 第三十四节报给操作者）。若日后加「立位」配置项，
 *     把本文件的 `position_blocks()` 挂上该开关即可 1:1。
 *
 * == 号对照（AM → 本作；依据 `restraint.js` 的对照表与本作 `yml/TrainCommand.yml`）==
 *   60→20 正常位 ／ 70→26 正常位肛交 ／ 83→140 尿道正常位
 *   61→21 背后位 ／ 71→27 背后位肛交 ／ 84→141 尿道后背位
 *   63→22 对面座位 ／ 73→28 对面座位肛交 ／ 86→143 尿道对面座位
 *   64→23 背面座位 ／ 74→29 背面座位肛交 ／ 85→144 尿道背面座位
 *
 * == 实现口径（操作者决策⑦：数值忠实 AM、机制倾向魔王）==
 * AM 用 `TEQUIP:体位` 的**位掩码**（0-9bit 体位 / 10bit Ｖ性交 / 11bit Ａ性交 / 12bit 尿道性交 /
 * 20bit 立位，见 `FUNCTION_COM.ERB:928-929`）来记体位。
 * 本作没有这条槽 ⇒ 按「机制倾向魔王」用**一个普通数值存组号**（不做位掩码），
 * 语义等价、改动面最小。
 *
 * ⚠ **槽位选择与旧存档双轨容错（0.8.5 修正）**：
 *   - 新存档登记在 `portcflag:{cid}:体位组` / `portcflag:{cid}:插入孔`（`yml/PortCFlag.yml`）；
 *   - 但旧存档或未初始化 `data.portcflag[cid]` 的角色在引擎 `era.set('portcflag:...')` 时会因
 *     `data.portcflag[cid]` 为 `undefined` 而静默失败，退化为只依赖单回合的 `tflag:60` + `prevcom`，
 *     导致插入中一旦执行「接吻(6) / 爱抚(0) / 胸爱抚(5)」等非体位动作就会立刻丢失 `[插入中]` 状态！
 *   - 故本模块采用 **`cflag:{cid}:1897`（体位组）+ `cflag:{cid}:1898`（插入孔）与 `portcflag` 双轨同步读写**：
 *     内置 `cflag` 表对所有新旧存档 100% 存在，彻底杜绝旧档掉状态；同时从 `128`（正常位・接吻）起补齐全部高级体位映射。
 */

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { log_caught_error } = require('#/utils/safe-catch');

/** 存组号的槽（`portcflag:{cid}:体位组`，见 `yml/PortCFlag.yml`） */
const PF_POSITION = '体位组';
/** 存「插的是哪个孔」的槽（`portcflag:{cid}:插入孔`，2026-10-23 新增） */
const PF_HOLE = '插入孔';
/** 内置 cflag 镜像槽（1897=体位组, 1898=插入孔，旧档 100% 兼容） */
const CFLAG_POSITION = 1897;
const CFLAG_HOLE = 1898;

/** 孔号 */
const HOLE_V = 1;
const HOLE_A = 2;
const HOLE_URETHRA = 3;

/** 组号 */
const G_NORMAL = 1; // 正常位系
const G_BACK = 2; // 後背位系
const G_FACE = 3; // 対面座位系
const G_REAR = 4; // 背面座位系

/** 指令号 → 组号（AM `COMABLE_DEF:78-89` 四组的本作对位 + 衍生体位） */
const POSITION_GROUP = Object.freeze({
  20: G_NORMAL, 26: G_NORMAL, 140: G_NORMAL,
  128: G_NORMAL, 129: G_NORMAL, 130: G_NORMAL,
  // 【2026-10-17 修】136「开脚屈曲位」也归正常位系。
  136: G_NORMAL,
  21: G_BACK, 27: G_BACK, 141: G_BACK,
  131: G_BACK, 132: G_BACK, 133: G_BACK, 134: G_BACK,
  22: G_FACE, 28: G_FACE, 143: G_FACE,
  23: G_REAR, 29: G_REAR, 144: G_REAR,
});

/**
 * 「插入中、但**不参加四组互斥**」的指令 → 哨兵组号 `G_INSERT_ONLY`。
 */
const G_INSERT_ONLY = 9;
const INSERT_ONLY_GROUP = Object.freeze({
  34: G_INSERT_ONLY, // 骑乘位（Ｖ）
  36: G_INSERT_ONLY, // 骑乘位肛交（Ａ）
  137: G_INSERT_ONLY, // 开脚屈曲位肛交（Ａ；136 的肛交版）
  // 只补成功后「插入中」状态，不给这两条新增四组互斥限制。
  142: G_INSERT_ONLY, // 尿道屈曲位
  145: G_INSERT_ONLY, // 尿道骑乘位
});

/**
 * 指令号 → 插的**哪个孔**（1 Ｖ / 2 Ａ / 3 尿道）。
 */
const INSERT_HOLE = Object.freeze({
  20: HOLE_V, 21: HOLE_V, 22: HOLE_V, 23: HOLE_V, 34: HOLE_V, 136: HOLE_V,
  120: HOLE_V, 121: HOLE_V, 128: HOLE_V, 129: HOLE_V, 130: HOLE_V,
  131: HOLE_V, 132: HOLE_V, 133: HOLE_V, 134: HOLE_V, 166: HOLE_V, 167: HOLE_V,
  26: HOLE_A, 27: HOLE_A, 28: HOLE_A, 29: HOLE_A, 36: HOLE_A, 137: HOLE_A,
  140: HOLE_URETHRA, 141: HOLE_URETHRA, 142: HOLE_URETHRA, 143: HOLE_URETHRA,
  144: HOLE_URETHRA, 145: HOLE_URETHRA,
});

/**
 * 每「组」被哪些组挡住（AM 原文逐条转写）。
 * `1:[4]` = 想插正常位系时，若当前正插在背面座位系则拒，其余不禁。
 */
const BLOCKED_BY = Object.freeze({
  [G_NORMAL]: [G_REAR], // AM :78-80  SIF INSERT("背面座位")
  [G_BACK]: [G_FACE], // AM :81-83  SIF INSERT("対面座位")
  [G_FACE]: [G_BACK, G_REAR], // AM :84-86  INSERT("後背位") || INSERT("背面座位")
  [G_REAR]: [G_NORMAL, G_FACE], // AM :87-89  INSERT("正常位") || INSERT("対面座位")
});

function read_slot(cid, pf_name, cflag_idx) {
  const cf = era.get(`cflag:${cid}:${cflag_idx}`) || 0;
  if (cf > 0) return cf;
  try {
    const pf = era.get(`portcflag:${cid}:${pf_name}`) || 0;
    if (pf > 0) return pf;
  } catch (_) {
    log_caught_error('system/train/position-state:read_slot', _);
  }
  return 0;
}

function write_slot(cid, pf_name, cflag_idx, val) {
  era.set(`cflag:${cid}:${cflag_idx}`, val);
  try {
    era.set(`portcflag:${cid}:${pf_name}`, val);
  } catch (_) {
    log_caught_error('system/train/position-state:write_slot', _);
  }
}

/** 记下当前插入的最后一条指令号（用于拔出来 COM 74 回溯余韵） */
const _last_insert_com = new Map();
/** 当回合显式拔出来（COM 74）时的瞬态记录（clear_group 不清，由 train-loop 回合起止清） */
let _pulled_out = { cid: -1, com: 0, baseCom: 0 };

/** 该指令是否属于插入系（四组体位 / 只算插入中 / 任一插入孔指令）。 */
function is_insertion_com(id) {
  return Boolean(POSITION_GROUP[id] || INSERT_ONLY_GROUP[id] || INSERT_HOLE[id]);
}

/** (体位组, 插入孔) → 基础插入指令号（进阶/衍生体位无专属 APPEND 时回落用）。 */
function base_com_for(group, hole) {
  if (hole === HOLE_V) {
    if (group === G_NORMAL) return 20;
    if (group === G_BACK) return 21;
    if (group === G_FACE) return 22;
    if (group === G_REAR) return 23;
    if (group === G_INSERT_ONLY) return 34;
    return 0;
  }
  if (hole === HOLE_A) {
    if (group === G_NORMAL) return 26;
    if (group === G_BACK) return 27;
    if (group === G_FACE) return 28;
    if (group === G_REAR) return 29;
    if (group === G_INSERT_ONLY) return 36;
    return 0;
  }
  if (hole === HOLE_URETHRA) {
    if (group === G_NORMAL) return 140;
    if (group === G_BACK) return 141;
    if (group === G_FACE) return 143;
    if (group === G_REAR) return 144;
    if (group === G_INSERT_ONLY) return 145;
    return 0;
  }
  return 0;
}

/** 获取当前插入状态对应的最后一条插入指令号（0 = 无）。 */
function last_insert_com(cid = era_flag.target) {
  const stored = _last_insert_com.get(cid) || 0;
  if (stored > 0) return stored;
  const g = current_group(cid);
  if (g > 0) {
    if (cid === era_flag.target && is_insertion_com(era_flag.prevcom)) {
      return era_flag.prevcom;
    }
    return base_com_for(g, current_hole(cid));
  }
  return 0;
}

/** 在 com74 清空体位组前记录本回合的拔出瞬态。 */
function record_pull_out(cid = era_flag.target) {
  const g = current_group(cid);
  const h = current_hole(cid);
  const baseCom = base_com_for(g, h);
  const com =
    last_insert_com(cid) ||
    (cid === era_flag.target && is_insertion_com(era_flag.prevcom)
      ? era_flag.prevcom
      : baseCom);
  if (com > 0 || baseCom > 0) {
    _pulled_out = {
      cid,
      com: com || baseCom,
      baseCom: baseCom || com,
    };
  }
}

/** 读取本回合显式拔出记录（仅目标匹配且有插入指令时返回）。 */
function get_pulled_out(cid = era_flag.target) {
  return _pulled_out.cid === cid && _pulled_out.com > 0
    ? { ..._pulled_out }
    : null;
}

/** 清空本回合显式拔出瞬态（在 train-loop 回合起止调用）。 */
function clear_pulled_out() {
  _pulled_out = { cid: -1, com: 0, baseCom: 0 };
}

/** 该指令属于哪个体位组；不属于则返回 0。哨兵组（只算「插入中」）也在此返回。 */
function group_of(id) {
  return POSITION_GROUP[id] || INSERT_ONLY_GROUP[id] || 0;
}

/** 当前正插在哪个组（0 = 无）。 */
function current_group(cid = era_flag.target) {
  const stored = read_slot(cid, PF_POSITION, CFLAG_POSITION);
  if (stored > 0) return stored;
  if (cid === era_flag.target && (era.get('tflag:60') || 0) === 1) {
    const prev_g = group_of(era_flag.prevcom);
    if (prev_g > 0) return prev_g;
  }
  return 0;
}

/** 当前插的是哪个孔（1 Ｖ / 2 Ａ / 3 尿道 / 0 = 未知或没插）。 */
function current_hole(cid = era_flag.target) {
  const stored = read_slot(cid, PF_HOLE, CFLAG_HOLE);
  if (stored > 0) return stored;
  if (cid === era_flag.target && (era.get('tflag:60') || 0) === 1) {
    const prev_h = INSERT_HOLE[era_flag.prevcom] || 0;
    if (prev_h > 0) return prev_h;
  }
  return 0;
}

/** 现在是「Ｖ 插入中」吗 —— 166 子宫插入 / 167 插入子宫口玩弄 的唯一判据。 */
function is_v_inserted(cid = era_flag.target) {
  return current_hole(cid) === HOLE_V;
}

/**
 * 执行会占用调教者阴茎、同孔插入道具或彻底改变体位的指令时，自动解除当前插入状态。
 * 注意：128（正常位・接吻）属于正常位衍生体位，绝不可放入解除表！
 */
const INSERT_BREAK_COMS = new Set([
  3, 4, 24, 25, 30, 31, 32, 33, 35, 37, 38, 62, 63, 64, 65, 66, 68, 69, 70, 71,
  74, 80, 81, 82, 83, 89, 90, 100, 101, 102, 122, 123, 124, 125, 126, 127,
  138, 151, 152, 153, 154, 155, 156, 157, 158, 159, 160, 161, 162, 209, 210,
  211, 212, 214, 215, 216, 217,
]);
const HOLE_TOY_BREAK = Object.freeze({
  [HOLE_V]: new Set([11, 44]),
  [HOLE_A]: new Set([13, 19, 46, 49, 164, 165]),
  [HOLE_URETHRA]: new Set([146, 148]),
});

/** 记下「现在插的是这一组」；若执行互斥/占孔指令则自动解除插入状态。 */
function set_group(id, cid = era_flag.target) {
  if (id === 120 || id === 121 || id === 166 || id === 167) {
    const cur_g = current_group(cid) || G_NORMAL;
    write_slot(cid, PF_POSITION, CFLAG_POSITION, cur_g);
    write_slot(cid, PF_HOLE, CFLAG_HOLE, HOLE_V);
    _last_insert_com.set(cid, id);
    return;
  }
  const g = group_of(id);
  const h = INSERT_HOLE[id];
  if (g || h) {
    if (g) write_slot(cid, PF_POSITION, CFLAG_POSITION, g);
    if (h) write_slot(cid, PF_HOLE, CFLAG_HOLE, h);
    _last_insert_com.set(cid, id);
    return;
  }
  const cur_h = current_hole(cid);
  if (
    INSERT_BREAK_COMS.has(id) ||
    (cur_h && HOLE_TOY_BREAK[cur_h] && HOLE_TOY_BREAK[cur_h].has(id))
  ) {
    clear_group(cid);
  }
}

/** 清空（用于 com74 拔出来、调教开场初始化及执行占孔/脱离指令时）。 */
function clear_group(cid = era_flag.target) {
  write_slot(cid, PF_POSITION, CFLAG_POSITION, 0);
  write_slot(cid, PF_HOLE, CFLAG_HOLE, 0);
  _last_insert_com.delete(cid);
  if (cid === era_flag.target) {
    era.set('tflag:60', 0);
  }
}

/**
 * 判定：这条指令现在是否因**体位互斥**而不可选。
 * 不属于四组的指令恒 false（爱抚/道具/奉仕等一概不受影响）。
 */
function position_blocks(id, cid = era_flag.target) {
  const g = group_of(id);
  if (!g) return false;
  const cur = current_group(cid);
  if (!cur) return false;
  return (BLOCKED_BY[g] || []).includes(cur);
}

/** 组号 → 玩家可读名（#801 灰按钮提示用） */
const GROUP_NAME = Object.freeze({
  [G_NORMAL]: '正常位系',
  [G_BACK]: '背后位系',
  [G_FACE]: '对面座位系',
  [G_REAR]: '背面座位系',
});

/**
 * `position_blocks` 的**理由版**（#801 灰按钮提示「不能实行的理由」）。
 *
 * @param {number} id 指令号
 * @param {number} [cid]
 * @returns {string|null} 不被挡时 null
 */
function position_block_reason(id, cid = era_flag.target) {
  if (!position_blocks(id, cid)) return null;
  const cur = current_group(cid);
  return `现在正插在「${GROUP_NAME[cur] || '别的体位'}」里，和这条指令互斥`;
}

module.exports = {
  PF_POSITION,
  PF_HOLE,
  CFLAG_POSITION,
  CFLAG_HOLE,
  POSITION_GROUP,
  INSERT_HOLE,
  BLOCKED_BY,
  GROUP_NAME,
  HOLE_V,
  HOLE_A,
  HOLE_URETHRA,
  group_of,
  is_insertion_com,
  base_com_for,
  last_insert_com,
  record_pull_out,
  get_pulled_out,
  clear_pulled_out,
  current_group,
  current_hole,
  is_v_inserted,
  set_group,
  clear_group,
  position_blocks,
  position_block_reason,
};
