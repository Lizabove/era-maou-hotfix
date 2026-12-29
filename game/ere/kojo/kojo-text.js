/**
 * @file 口上文本的插值助手：%记号% 插值的 JS 等价物。
 *
 * %SELF_CALL% 的求值语义：CSTR:x:60 非空串则取它、否则回落「我」。
 * **写入侧已实现**：chara/chara-self-call.js 的 `random_self_call`（随机选定
 * ＋ MODE 1 的交互输入）自 #383 起为真身、#546 起为 async，落
 * `cstr:${cid}:60`；调用点 chara-make.js:181 / chara-init.js:72 /
 * chara-custom2.js:1091 / chara-name-edit.js:137,169。
 * （原注释写「随机选定含交互输入分支，未移植——CSTR:60 无人写入，自称恒
 * 「我」」，与现况不符，本条订正。）
 * 已标注废弃的 ARG:1 形参不建模，%SELF_CALL(TARGET, 1)% 与
 * %SELF_CALL(TARGET)% 同值。
 *
 * 这是全部 22 个口上文件共用的词汇表——本模块只放「跨文件复用」的件，
 * 单文件特有的插值留在各自模块内（决议 #8 的规模化形状）。
 */

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');

/**
 * %UNICODE(0x2661) *N%：心形字符重复 N 次。
 * @param {number} n 次数（正文只见 1 与 3）
 * @returns {string}
 */
function heart(n) {
  return '♡'.repeat(n);
}

/**
 * %UNICODE(0x2764) *N%：实心心形（排泄等支）。与 heart() 的 ♡ 不同字。
 * @param {number} n 次数
 * @returns {string}
 */
function black_heart(n) {
  return '❤'.repeat(n);
}

/**
 * %UNICODE(0x2665) *N%：黑心（实心黑桃心，K0 慈爱口上专用字——与
 * black_heart 的 U+2764 不同码位，两个记号不混用）。
 * @param {number} n 次数
 * @returns {string}
 */
function heart_black(n) {
  return '♥'.repeat(n);
}

/**
 * %SELF_CALL(x)%：角色的自称（CSTR:60 非空取值，否则「我」）。
 * @param {number} cid 角色 ID
 * @returns {string}
 */
function self_call(cid) {
  return era.get(`cstr:${cid}:60`) || '我';
}

/**
 * %SELF_CALL_FIRST(x)%：自称的首字（SUBSTRINGU(LOCALS,0,1)，Unicode 感知）。
 * @param {number} cid 角色 ID
 * @returns {string}
 */
function self_call_first(cid) {
  return Array.from(self_call(cid))[0];
}

/**
 * 从「变体池」里**随机挑一条**，并尽量不挑到上一次挑过的那条。
 *
 * == 为什么要它（操作者 2026-10-15）==
 *
 * 「养成周期比较长，几次调教下来刻印并不会有太大的变化……我不想**重复地机械劳动**，
 * 就是两次调教比如就差个上午下午，手法也差不多，但是同一个指令呈现的口上**会随机**？」
 *
 * 所以各层写口上时，**同一档的池子应当被当作「变体集」**（每次挑一条），
 * 而不是「一段完整反应」（整段全播）—— 后者反复做同一指令会一模一样。
 * 本函数是**跨文件复用**的件，放这里（见文件头决议）。
 *
 * **不是纯随机**：纯随机仍有 1/N 的概率连着给同一条，那正是「机械重复」。
 * 撞上上次那条就在**剩下的**里再挑一次。
 *
 * @param {string[]} lines 变体池
 * @param {(n: number) => number} rand 随机源（各层由调用方注入，与 K5 正文同源）
 * @param {number} last 上次挑中的下标（**1-based**；0 = 没有记录）
 * @returns {{lines: string[], index: number}} 挑中的那一条 + 它的 1-based 下标
 */
const { adapt_female_maou_string } = require('#/utils/text-style');

function resolve_fetish_placeholder(line, cid = era_flag.target) {
  if (!line || !line.includes('{FETISH}')) return line;
  const id = typeof cid === 'number' && Number.isFinite(cid) && cid > 0 ? cid : era_flag.target;
  let name = '';
  try {
    name = id > 0 ? String(era.get(`cstr:${id}:7`) || '').trim() : '';
  } catch (_) {
    name = '';
  }
  return line.replace(/\{FETISH\}/g, name || '那里');
}

function resolve_piercing_placeholder(line, cid = era_flag.target) {
  if (!line || !line.includes('{PIERCING}')) return line;
  const id = typeof cid === 'number' && Number.isFinite(cid) && cid > 0 ? cid : era_flag.target;
  try {
    const {
      piercing_state,
      get_piercing_part_label,
    } = require('#/system/train/piercing-state');
    return line.replace(/\{PIERCING\}/g, get_piercing_part_label(piercing_state.p, id));
  } catch (_) {
    return line.replace(/\{PIERCING\}/g, '穿孔处');
  }
}

function pick_variant(lines, rand, last) {
  if (!lines || lines.length === 0) return { lines: [], index: 0 };
  if (lines.length === 1) {
    return {
      lines: [resolve_piercing_placeholder(resolve_fetish_placeholder(adapt_female_maou_string(lines[0])))],
      index: 1,
    };
  }
  let i = rand(lines.length) + 1; // 1-based，与槽里的记录对齐
  if (i === last) {
    const others = lines.length - 1;
    let j = rand(others) + 1;
    if (j >= i) j += 1; // 跳过被排除的那个
    i = j;
  }
  return {
    lines: [resolve_piercing_placeholder(resolve_fetish_placeholder(adapt_female_maou_string(lines[i - 1])))],
    index: i,
  };
}

/**
 * **六档判据**：由角色状态决定这一条指令现在说到哪一档。
 *
 * | tier | 判据 | 含义 |
 * |---|---|---|
 * | 2 | 其余 | **抗拒** |
 * | 3 | `mark:2 >= 2` | **身子先认**（屈服刻印 Lv2） |
 * | 4 | `mark:2 >= 3` | **服了**（屈服刻印Lv3） |
 * | 5 | `talent:85 爱慕` | **动情** |
 * | 6 | `talent:76 淫乱` | **主动求** |
 * | 7 | `淫乱` **且** `mark:2 >= 3` | **彻底堕落** |
 *
 * **档位值保持既有含义不变**（4=刻印Lv3 / 5=爱慕 / 6=淫乱），只**插入 3 与 7**
 * —— 这样与各层 `state >= tier` 的比较**向后兼容**。
 *
 * == 为什么放在本模块（跨文件复用）==
 *
 * 原先定义在 `kojo-k5-thicken.js`，但它是**每一层都要用的**件
 * （thicken 的 PLAY/APPEND/DOG/BENKI/NTR/GOHOUBI/FUKU/MISC，以及
 * `kojo-newplay-k{N}.js`），不是 K5 专有 —— 按本模块文件头的「只放跨文件复用的件」，
 * 它跟 `pick_variant` 一起挪到这里（`pick_variant` 是 §9.14 挪的，同一理由）。
 *
 * @param {boolean} kurui  `talent:76 淫乱`
 * @param {boolean} aibo   `talent:85 爱慕`
 * @param {number} mark2   `mark:2`（屈服刻印等级 0-3）
 * @returns {number} 2 / 3 / 4 / 5 / 6 / 7
 */
function pick_tier(kurui, aibo, mark2, desire_lv, mark3_opt) {
  const tid = era_flag.target || era.get('flag:1') || 0;
  const m3 =
    typeof mark3_opt === 'number'
      ? mark3_opt
      : tid > 0
        ? Number(era.get(`mark:${tid}:3`) || 0)
        : 0;
  const has_mark2_lv3 = Number(mark2) >= 3;
  let base = 2;
  if (kurui && has_mark2_lv3) {
    if (typeof desire_lv === 'number') {
      base = desire_lv >= 5 ? 7 : 6;
    } else if (tid > 0 && (era.get(`talent:${tid}:76`) || 0) !== 0) {
      const d = era.get(`abl:${tid}:11`) || 0;
      base = d > 0 && d < 5 ? 6 : 7;
    } else {
      base = 7;
    }
  } else if (kurui) {
    base = 6;
  } else if (aibo) {
    base = 5;
  } else if (has_mark2_lv3) {
    base = 4;
  } else if (Number(mark2) >= 2) {
    base = 3;
  }
  // 反抗刻印（mark:3）统一降档：
  // - 未陷落：mark:3 >= 2 强制封顶 2 档（抗拒）；mark:3 === 1 降 1 档（下限 2）
  // - 已陷落但仍带残余 mark:3 >= 2：封顶 4 档（口嫌/克制），避免蹦出无条件甜蜜台词
  if (!kurui && !aibo) {
    if (m3 >= 2) return 2;
    if (m3 === 1) return Math.max(2, base - 1);
  } else if (m3 >= 2) {
    return Math.min(base, 4);
  }
  return base;
}

/**
 * 便捷封装：直接按角色 ID 计算当前有效档位（自动读取 76/85/mark:2/abl:11/mark:3）。
 * @param {number} [cid]
 * @returns {number} 2..7
 */
function pick_tier_of(cid = era_flag.target) {
  const id = cid > 0 ? cid : era_flag.target || 0;
  if (id <= 0) return 2;
  const kurui = (era.get(`talent:${id}:76`) || 0) !== 0;
  const aibo = (era.get(`talent:${id}:85`) || 0) !== 0;
  const mark2 = era.get(`mark:${id}:2`) || 0;
  const desire = era.get(`abl:${id}:11`) || 0;
  const mark3 = era.get(`mark:${id}:3`) || 0;
  // 针对旧存档中已册封但未落盘顺从/屈服刻印的皇女（非贬奴），按路线兜底有效屈服档位
  let effective_mark2 = mark2;
  if (
    mark3 < 2 &&
    (era.get(`ex_talent:${id}:2`) || 0) !== 0 &&
    (era.get(`cflag:${id}:9355`) || 0) === 0
  ) {
    const child_path = era.get(`cflag:${id}:9352`) || 0;
    if (child_path === 3) effective_mark2 = Math.max(effective_mark2, 3);
    else if (child_path === 1 || child_path === 2) effective_mark2 = Math.max(effective_mark2, 2);
  }
  return pick_tier(kurui, aibo, effective_mark2, desire, mark3);
}

/**
 * 部位标签与 abl 编号映射（来自 game/yml/Abl.yml：0阴蒂 1乳房 2私处 3肛门 5尿道 6口部）。
 */
const ZONE_ABL = { C: 0, B: 1, V: 2, A: 3, U: 5, M: 6 };

/**
 * 常用指令 → 主要刺激部位静态映射表，用于判定「他处已熟、此地尚生（body_gap）」初回反差。
 */
const COM_ZONE = {};
for (const c of [0, 1, 3, 10, 11, 14, 15, 61, 63, 103, 109]) COM_ZONE[c] = 'C';
for (const c of [5, 16, 17, 32, 71, 90, 104, 105, 123, 129, 131, 138]) COM_ZONE[c] = 'B';
for (const c of [7, 8, 12, 20, 21, 22, 23, 24, 34, 64, 65, 81, 83, 101, 128, 130, 132, 133, 134, 136]) COM_ZONE[c] = 'V';
for (const c of [2, 9, 13, 19, 25, 26, 27, 28, 29, 46, 49, 82, 102, 107, 137, 169]) COM_ZONE[c] = 'A';
for (const c of [139, 140, 141, 142, 143, 144, 145, 146, 147, 148, 168]) COM_ZONE[c] = 'U';
for (const c of [4, 6, 31, 60, 66, 68, 69, 108, 120, 121, 124, 142]) COM_ZONE[c] = 'M';

const DUAL_HOLE_V_COMS = new Set([8, 11, 12, 20, 21, 22, 23, 34, 81, 101, 120, 121, 128, 129, 130, 131, 132, 133, 134, 136, 166, 167]);
const DUAL_HOLE_A_COMS = new Set([2, 13, 19, 26, 27, 28, 29, 36, 82, 102, 137]);
const DUAL_HOLE_A_TEQUIPS = [13, 19, 46, 49, 164, 165];
const DUAL_HOLE_V_TEQUIPS = [11, 12];

/**
 * 判定当前回合是否确实处于前后双穴同时受刺激状态（供 talent:375 双穴狂口上守卫使用）。
 * 单穴插入且另一穴未佩戴器具时返回 false，避免前穴插入蹦出双穴/后庭台词。
 * @param {number} cid 角色 ID
 * @param {number} com 当前指令号
 * @returns {boolean}
 */
function is_dual_hole_active(cid, com) {
  if (com === 83 || com === 64) return true;
  if (!cid || cid <= 0) return false;
  if (DUAL_HOLE_V_COMS.has(com)) {
    return DUAL_HOLE_A_TEQUIPS.some((slot) => (era.get(`tequip:${cid}:${slot}`) || 0) > 0);
  }
  if (DUAL_HOLE_A_COMS.has(com)) {
    return DUAL_HOLE_V_TEQUIPS.some((slot) => (era.get(`tequip:${cid}:${slot}`) || 0) > 0);
  }
  return false;
}

/**
 * 判断是否存在「他处已熟、此地尚生、顺从一般」的部位开发落差（body_gap）：
 *   - 未陷落且顺从一般（abl:10 <= 2）
 *   - 当前指令部位生疏（abl:当前 <= 1；A 系另要求 A性交经验 exp:6 === 0）
 *   - 其他任一部位已开发（abl >= 3）或绝顶经验 exp:2 >= 5
 */
function has_body_gap(cid, com_id) {
  if (!cid || cid <= 0) return false;
  if ((era.get(`talent:${cid}:76`) || 0) !== 0 || (era.get(`talent:${cid}:85`) || 0) !== 0) {
    return false;
  }
  if ((era.get(`abl:${cid}:10`) || 0) > 2) return false;
  const zone = COM_ZONE[com_id];
  if (!zone) return false;
  const cur_abl_id = ZONE_ABL[zone];
  if ((era.get(`abl:${cid}:${cur_abl_id}`) || 0) > 1) return false;
  if (zone === 'A' && (era.get(`exp:${cid}:6`) || 0) > 0) return false;
  if ((era.get(`exp:${cid}:2`) || 0) >= 5) return true;
  for (const [z, aid] of Object.entries(ZONE_ABL)) {
    if (z === zone) continue;
    if ((era.get(`abl:${cid}:${aid}`) || 0) >= 3) return true;
  }
  return false;
}

/**
 * 标记本回合主口上已播放初回分支（通知后置 APPEND 与新素质反应层本回合让路）。
 */
function mark_first_played() {
  try {
    era.set('tflag:9386', 1);
  } catch (_) {
    /* 调教外测试环境容错 */
  }
}

/**
 * 多态分态初回解析器（100% 兼容旧 `first: string[]` 数组与新五态对象）：
 *   first = string[] | { resist?, body_gap?, warm?, love?, lewd? }
 * 规则：
 *   - 只要命中并返回非空池，自动置位 tflag:9386 = 1（通知后置 APPEND 本回合避让）
 *   - 未命中（如高档位未写 love/lewd/warm）返回 null，调用方直接走常规档位池，绝不倒退回惊慌抗拒
 *
 * @param {string[]|Record<string, string[]>|null|undefined} first
 * @param {number} cid
 * @param {number} com_id
 * @param {number} [tier_opt]
 * @returns {string[]|null}
 */
function resolve_first_pool(first, cid, com_id, tier_opt) {
  if (!first) return null;
  const id = cid > 0 ? cid : era_flag.target || 0;
  // COM6（接吻）与 COM128（正常位・接吻）的初回池包含「初吻」专用台词：
  // 若初吻早已在别处（如肛门/阴茎/秘处/怪物/野狗/触手等）失去（tflag:13 未置位且 cflag:16 !== -1），
  // 直接返回 null 回落常规接吻档位池，避免初吻已失仍播「初吻」口上。
  if ((com_id === 6 || com_id === 128) && id > 0) {
    const firstKissTriggered = Boolean(era.get('tflag:13'));
    const kissCode = era.get(`cflag:${id}:16`);
    if (!firstKissTriggered && kissCode !== -1) {
      return null;
    }
  }
  const tier = typeof tier_opt === 'number' ? tier_opt : pick_tier_of(id);
  const pick = (pool) => {
    if (Array.isArray(pool) && pool.length > 0) {
      mark_first_played();
      return pool;
    }
    return null;
  };
  // 兼容旧数组：仅在有效档位 <= 2 时播放惊慌初回；屈服 Lv2(tier===3)及以上直接跳过
  if (Array.isArray(first)) {
    return tier <= 2 ? pick(first) : null;
  }
  if (typeof first !== 'object') return null;

  const kurui = id > 0 && (era.get(`talent:${id}:76`) || 0) !== 0;
  const aibo = id > 0 && (era.get(`talent:${id}:85`) || 0) !== 0;
  const married =
    id > 0 &&
    ((era.get(`cflag:${id}:609`) || 0) !== 0 || (era.get(`talent:${id}:157`) || 0) !== 0);
  const m3 = id > 0 ? Number(era.get(`mark:${id}:3`) || 0) : 0;

  if (kurui && m3 < 2) {
    return pick(first.lewd) || pick(first.love) || null;
  }
  if ((aibo || married) && m3 < 2) {
    return pick(first.love) || null;
  }
  if (tier === 3 || tier === 4) {
    return pick(first.warm) || null;
  }
  if (tier <= 2) {
    if (has_body_gap(id, com_id)) {
      return pick(first.body_gap) || pick(first.resist) || null;
    }
    return pick(first.resist) || null;
  }
  return null;
}

/**
 * 老架构主口上（LEGACY_IF）零状态写死抗拒初回的统一守卫：
 * - tier >= 3（屈服 Lv2+ / 爱慕 / 淫乱且未被 mark:3 强压）时返回 false，跳过死抗拒初回直走常规分支；
 * - tier <= 2 时置位 tflag:9386 = 1 并返回 true，正常播初回且通知后置 APPEND 让路。
 */
function allow_legacy_resist_first(cid = era_flag.target) {
  if (pick_tier_of(cid) >= 3) return false;
  mark_first_played();
  return true;
}

/**
 * 取该档的文本池；**该档没写就退回最近的更低档**。
 *
 * 这条让「渐进」可以**逐条补**而不破坏任何东西：表里先只有 `{2,4,5,6}` 时行为
 * 与改造前一致；补上 3 / 7 之后同一个角色状态就走细档。所以各层不需要
 * 「一次性把全部指令重写」。
 *
 * @param {Record<number, string[]>} tiers 该指令的档位表
 * @param {number} tier 目标档
 * @returns {string[]|null} 该档（或最近的更低档）的池；全缺则 null
 */
function pool_for(tiers, tier) {
  if (tiers[tier]) return tiers[tier];
  for (let t = tier - 1; t >= 2; t -= 1) {
    if (tiers[t]) return tiers[t];
  }
  return null;
}


/**
 * 运行期 {ADDR} / {DOG} 兽奸语境智能消歧器（解决 426 处 {ADDR} 在 tequip:89 下的指代两可问题）：
 *   1. 支持显式 {DOG} 占位符 → 实时调用 dog_ref(cid, style)；
 *   2. 常规调教（tequip:cid:89 === 0）时，{ADDR} 100% 替换为玩家称谓 addr；
 *   3. 兽奸调教中（tequip:cid:89 !== 0）时，自动按子句动作判别：
 *      - 若 {ADDR} 处于旁观/命令/求救语境（当着{ADDR}、{ADDR}注视/看着/命令/吩咐、向{ADDR}、顺从{ADDR}、令{ADDR}尽兴等），保留玩家称谓 addr；
 *      - 若 {ADDR} 处于直接交尾/舔舐/抽送肉体施动位（如 {ADDR}的舌头/东西/硬物/滚烫、被{ADDR}顶/舔/弄/撞、含住/吞下{ADDR}），运行期自动切换为 dog_ref(cid, style)。
 */
function resolve_kojo_addr(line, addr, cid = era_flag.target, style = 'neutral') {
  if (!line || (!line.includes('{ADDR}') && !line.includes('{DOG}'))) return line;
  const { dog_ref } = require('#/kojo/dog-ref');
  const id = typeof cid === 'number' && Number.isFinite(cid) ? cid : era_flag.target;
  let out = line;
  if (out.includes('{DOG}')) {
    out = out.replace(/\{DOG\}/g, () => dog_ref(id, style));
  }
  if (!out.includes('{ADDR}')) return out;
  let beastActive = false;
  try {
    beastActive = Boolean(era.get(`tequip:${id}:89`));
  } catch (_) {
    beastActive = false;
  }
  if (!beastActive) {
    return out.replace(/\{ADDR\}/g, addr);
  }
  const beastActorRe = /^(?:的(?:舌头|肉棒|东西|兽根|硬物|滚烫|前端|粗大|精液|唾液|喘息|鼻息|爪子|毛皮)|还在里面|顶进来|插进来|射进来)/;
  const beastPreRe = /(?:被|含住|吞下|吃下|夹紧|迎合|承受着)\s*$/;
  return out.replace(/\{ADDR\}/g, (match, offset, full) => {
    const before = full.slice(Math.max(0, offset - 6), offset);
    const after = full.slice(offset + match.length, offset + match.length + 8);
    if (beastActorRe.test(after) || beastPreRe.test(before)) {
      return dog_ref(id, style);
    }
    return addr;
  });
}

/**
 * 解析 COM149 浴尿变体条目：命中当前锁定的浴尿变体时返回 `entry.variants[variant]`，
 * 否则回退原 `entry`（体表淋浴默认分支）。
 * @param {number} com
 * @param {object} entry
 */
function resolve_bath_entry(com, entry) {
  if (com !== 149 || !entry || !entry.variants) return entry;
  const { call_handler } = require('#/system/event-bus-lite');
  const variant = call_handler('train:get_active_bath_variant');
  if (variant && entry.variants[variant]) {
    return entry.variants[variant];
  }
  return entry;
}

module.exports = {
  resolve_fetish_placeholder,
  resolve_piercing_placeholder,
  resolve_kojo_addr,
  heart,
  heart_black,
  black_heart,
  self_call,
  self_call_first,
  pick_variant,
  pick_tier,
  pick_tier_of,
  COM_ZONE,
  is_dual_hole_active,
  has_body_gap,
  mark_first_played,
  resolve_first_pool,
  allow_legacy_resist_first,
  pool_for,
  resolve_bath_entry,
};
